import express from 'express';
import { PrismaClient } from '@prisma/client';
import { detectIntent } from '../services/classifier.js';
import { generalResponse } from '../services/llm.js';
import { checkHandover, shouldShowFallback } from '../services/handover.js';
import { replacePlaceholders } from '../services/placeholder.js';
import { tenantResolver } from '../middleware/tenantResolver.js';

const router = express.Router();
const prisma = new PrismaClient();

// ============ CONFIG UNTUK WIDGET ============
router.get('/config', tenantResolver, async (req, res) => {
  const t = req.tenant;
  res.json({
    slug: t.slug,
    name: t.name,
    headerTitle: t.headerTitle,
    botName: t.botName,
    botRole: t.botRole,
    botAvatar: t.botAvatar,
    botStatus: t.botStatus,
    themeColor: t.themeColor,
    greetingTemplate: t.greetingTemplate,
    labelUsername: t.labelUsername,
    formConfig: t.formConfig || {},
  });
});

// ============ KIRIM PESAN ============
router.post('/', tenantResolver, async (req, res) => {
  try {
    const { message, sessionId, visitorId, customerName, customerUsername, extraData } = req.body;
    const tenant = req.tenant;

    if (!message?.trim()) {
      return res.status(400).json({ error: 'Message required' });
    }

    let session = sessionId
      ? await prisma.chatSession.findUnique({
          where: { id: sessionId },
          include: { messages: { orderBy: { createdAt: 'desc' }, take: 10 } },
        })
      : null;

    if (session && session.status === 'closed') {
      session = null;
    }

    if (!session) {
      session = await prisma.chatSession.create({
        data: {
          tenantId: tenant.id,
          visitorId: visitorId || 'anon_' + Date.now(),
          customerName: customerName || null,
          customerUsername: customerUsername || null,
          extraData: extraData || null,
        },
        include: { messages: true },
      });
    } else if (customerName && !session.customerName) {
      session = await prisma.chatSession.update({
        where: { id: session.id },
        data: {
          customerName,
          customerUsername: customerUsername || null,
          extraData: extraData || session.extraData,
        },
        include: { messages: { orderBy: { createdAt: 'desc' }, take: 10 } },
      });
    }

    await prisma.chatMessage.create({
      data: { sessionId: session.id, sender: 'user', content: message },
    });

    // Kalau status priority/human → AI diam
    if (session.status === 'priority' || session.status === 'human') {
      return res.json({
        sessionId: session.id,
        reply: null,
        status: session.status,
      });
    }

    const { intent, method } = await detectIntent(message, tenant.intents, tenant);
    const handover = checkHandover({ message, tenant, session, intent });

    if (handover.should) {
      return await triggerHandover({ session, reason: handover.reason, res });
    }

    // Intent match → pakai multi-response + counter
    if (intent) {
      return await handleIntent({ session, intent, tenant, method, res });
    }

    // LLM general
    const aiReply = await generalResponse(message, session.messages.reverse(), tenant);

    if (!aiReply) {
      const newFailCount = session.failCount + 1;
      const showFallback = shouldShowFallback({ tenant, session });

      if (showFallback) {
        const fallbackIntent = tenant.intents.find((i) => i.tag === 'fallback');
        let fallbackText;

        if (fallbackIntent) {
          fallbackText = replacePlaceholders(fallbackIntent.response, session, tenant);
        } else {
          fallbackText = 'Halo {nama}! 👋\n\nSelamat datang di {tenant}. Ada yang bisa saya bantu?';
          fallbackText = replacePlaceholders(fallbackText, session, tenant);
        }

        await prisma.chatMessage.create({
          data: { sessionId: session.id, sender: 'ai', content: fallbackText, intentTag: 'fallback' },
        });

        await prisma.chatSession.update({
          where: { id: session.id },
          data: { lastMessageAt: new Date(), failCount: newFailCount },
        });

        return res.json({
          sessionId: session.id,
          reply: fallbackText,
          intentTag: 'fallback',
          source: 'fallback',
          status: 'ai',
          failCount: newFailCount,
          botName: tenant.botName,
          botRole: tenant.botRole,
          botAvatar: tenant.botAvatar,
        });
      }

      return await triggerHandover({ session, reason: 'failed_count', res });
    }

    const finalReply = replacePlaceholders(aiReply, session, tenant);

    await prisma.chatMessage.create({
      data: { sessionId: session.id, sender: 'ai', content: finalReply },
    });

    await prisma.chatSession.update({
      where: { id: session.id },
      data: { lastMessageAt: new Date(), failCount: 0 },
    });

    return res.json({
      sessionId: session.id,
      reply: finalReply,
      source: 'llm',
      status: 'ai',
      botName: tenant.botName,
      botRole: tenant.botRole,
      botAvatar: tenant.botAvatar,
    });

  } catch (err) {
    console.error('[chat]', err);
    res.status(500).json({ error: 'Internal error' });
  }
});

// ============ HANDLE INTENT (counter + pending + multi-response) ============
async function handleIntent({ session, intent, tenant, method, res }) {
  // Increment counter untuk topik ini
  const counters = session.topicCounters || {};
  const currentCount = (counters[intent.tag] || 0) + 1;
  counters[intent.tag] = currentCount;

  const handoverAfter = intent.handoverAfter || 3;

  // Kalau sudah mencapai threshold → handover
  if (currentCount >= handoverAfter && intent.handoverResponse) {
    const handoverText = replacePlaceholders(intent.handoverResponse, session, tenant);

    await prisma.chatMessage.create({
      data: { sessionId: session.id, sender: 'ai', content: handoverText, intentTag: intent.tag },
    });

    await prisma.chatSession.update({
      where: { id: session.id },
      data: {
        status: 'priority',
        lastMessageAt: new Date(),
        seenByAdmin: false,
        topicCounters: counters,
        failCount: 0,
      },
    });

    return res.json({
      sessionId: session.id,
      reply: handoverText,
      intentTag: intent.tag,
      status: 'priority',
      handover: 'threshold_reached',
      count: currentCount,
    });
  }

  // Pilih response sesuai hit
  let reply;
  const responses = Array.isArray(intent.responses) ? intent.responses : [];
  if (responses.length) {
    const idx = Math.min(currentCount - 1, responses.length - 1);
    reply = replacePlaceholders(responses[idx], session, tenant);
  } else {
    reply = replacePlaceholders(intent.response, session, tenant);
  }

  await prisma.chatMessage.create({
    data: { sessionId: session.id, sender: 'ai', content: reply, intentTag: intent.tag },
  });

  // Kalau mode pending → jadwalkan balasan kedua
  const updateData = {
    lastMessageAt: new Date(),
    failCount: 0,
    topicCounters: counters,
  };

  if (intent.isPending && intent.pendingResponse) {
    updateData.pendingIntent = intent.tag;
    updateData.pendingExpiry = new Date(Date.now() + 5000);
    updateData.checkingStatus = 'checking';
  }

  await prisma.chatSession.update({
    where: { id: session.id },
    data: updateData,
  });

  // Kirim balasan kedua via setTimeout kalau mode pending
  if (intent.isPending && intent.pendingResponse) {
    const sessionId = session.id;
    const pendingText = replacePlaceholders(intent.pendingResponse, session, tenant);

    setTimeout(async () => {
      try {
        await prisma.chatMessage.create({
          data: { sessionId, sender: 'ai', content: pendingText, intentTag: intent.tag + '_pending' },
        });
        await prisma.chatSession.update({
          where: { id: sessionId },
          data: {
            lastMessageAt: new Date(),
            pendingIntent: null,
            pendingExpiry: null,
            checkingStatus: null,
          },
        });
        console.log('[pending] Sent second reply for session', sessionId);
      } catch (err) {
        console.error('[pending] Error:', err);
      }
    }, 5000);
  }

  return res.json({
    sessionId: session.id,
    reply,
    intentTag: intent.tag,
    source: method,
    status: 'ai',
    count: currentCount,
    isPending: !!intent.isPending,
    botName: tenant.botName,
    botRole: tenant.botRole,
    botAvatar: tenant.botAvatar,
  });
}

// ============ HANDOVER ============
async function triggerHandover({ session, reason, res }) {
  await prisma.chatSession.update({
    where: { id: session.id },
    data: {
      status: 'priority',
      lastMessageAt: new Date(),
      seenByAdmin: false,
    },
  });

  return res.json({
    sessionId: session.id,
    reply: null,
    status: 'priority',
    handover: reason,
  });
}

// ============ POLLING MESSAGES ============
router.get('/messages', async (req, res) => {
  try {
    const { sessionId, tenant: tenantSlug, after } = req.query;
    if (!sessionId || !tenantSlug) {
      return res.status(400).json({ error: 'Required: sessionId, tenant' });
    }

    const tenant = await prisma.tenant.findUnique({ where: { slug: tenantSlug } });
    if (!tenant) return res.status(404).json({ error: 'Tenant not found' });

    const session = await prisma.chatSession.findFirst({
      where: { id: sessionId, tenantId: tenant.id },
    });
    if (!session) return res.status(404).json({ error: 'Session not found' });

    const skip = parseInt(after) || 0;

    const allMessages = await prisma.chatMessage.findMany({
      where: { sessionId },
      orderBy: { createdAt: 'asc' },
    });

    const newMessages = allMessages.slice(skip).filter(m =>
      m.sender === 'admin' || m.sender === 'ai' || m.sender === 'system'
    );

    res.json({
      messages: newMessages,
      total: allMessages.length,
      status: session.status,
      botName: tenant.botName,
      botRole: tenant.botRole,
      botAvatar: tenant.botAvatar,
    });
  } catch (err) {
    console.error('[chat/messages]', err);
    res.status(500).json({ error: 'Internal error' });
  }
});

export default router;
