import express from 'express';
import { PrismaClient } from '@prisma/client';
import { requireAuth, requireTenant } from '../middleware/auth.js';

const router = express.Router();
const prisma = new PrismaClient();

router.use(requireAuth, requireTenant);

// ============ INFO TENANT ============
router.get('/me', async (req, res) => {
  const tenant = await prisma.tenant.findUnique({
    where: { id: req.tenantId },
    include: { intents: { orderBy: { priority: 'desc' } }, rules: true },
  });
  res.json(tenant);
});

// ============ INTENTS ============
router.get('/intents', async (req, res) => {
  const intents = await prisma.intent.findMany({
    where: { tenantId: req.tenantId },
    orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
  });
  res.json(intents);
});

router.post('/intents', async (req, res) => {
  try {
    const {
      tag, keywords, response, priority,
      responses, handoverAfter, handoverResponse,
      isPending, pendingResponse,
    } = req.body;

    if (!tag || !response) {
      return res.status(400).json({ error: 'Tag & response required' });
    }

    const intent = await prisma.intent.create({
      data: {
        tenantId: req.tenantId,
        tag,
        keywords: keywords || [],
        response,
        priority: priority || 0,
        responses: responses || null,
        handoverAfter: handoverAfter || 3,
        handoverResponse: handoverResponse || null,
        isPending: isPending === true || isPending === 'true',
        pendingResponse: pendingResponse || null,
      },
    });
    res.json(intent);
  } catch (err) {
    if (err.code === 'P2002') return res.status(400).json({ error: 'Tag sudah ada' });
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

router.put('/intents/:id', async (req, res) => {
  try {
    const {
      tag, keywords, response, priority, isActive,
      responses, handoverAfter, handoverResponse,
      isPending, pendingResponse,
    } = req.body;

    const existing = await prisma.intent.findFirst({
      where: { id: req.params.id, tenantId: req.tenantId },
    });
    if (!existing) return res.status(404).json({ error: 'Not found' });

    const data = {};
    if (tag !== undefined) data.tag = tag;
    if (keywords !== undefined) data.keywords = keywords;
    if (response !== undefined) data.response = response;
    if (priority !== undefined) data.priority = priority;
    if (isActive !== undefined) data.isActive = isActive;
    if (responses !== undefined) data.responses = responses;
    if (handoverAfter !== undefined) data.handoverAfter = handoverAfter;
    if (handoverResponse !== undefined) data.handoverResponse = handoverResponse;
    if (isPending !== undefined) data.isPending = isPending === true || isPending === 'true';
    if (pendingResponse !== undefined) data.pendingResponse = pendingResponse;

    const intent = await prisma.intent.update({
      where: { id: req.params.id },
      data,
    });
    res.json(intent);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

router.delete('/intents/:id', async (req, res) => {
  try {
    const existing = await prisma.intent.findFirst({
      where: { id: req.params.id, tenantId: req.tenantId },
    });
    if (!existing) return res.status(404).json({ error: 'Not found' });
    await prisma.intent.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

// ============ SETTINGS ============
router.put('/settings', async (req, res) => {
  try {
    const {
      name, greeting, themeColor, waNumber, tgChatId,
      headerTitle, botName, botRole, botAvatar, botStatus,
      labelUsername, greetingTemplate,
      formConfig,
    } = req.body;

    const data = {};
    if (name !== undefined) data.name = name;
    if (greeting !== undefined) data.greeting = greeting;
    if (themeColor !== undefined) data.themeColor = themeColor;
    if (waNumber !== undefined) data.waNumber = waNumber;
    if (tgChatId !== undefined) data.tgChatId = tgChatId;
    if (headerTitle !== undefined) data.headerTitle = headerTitle;
    if (botName !== undefined) data.botName = botName;
    if (botRole !== undefined) data.botRole = botRole;
    if (botAvatar !== undefined) data.botAvatar = botAvatar;
    if (botStatus !== undefined) data.botStatus = botStatus;
    if (labelUsername !== undefined) data.labelUsername = labelUsername;
    if (greetingTemplate !== undefined) data.greetingTemplate = greetingTemplate;
    if (formConfig !== undefined) data.formConfig = formConfig;

    const tenant = await prisma.tenant.update({
      where: { id: req.tenantId },
      data,
    });
    res.json(tenant);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

// ============ AI SETTINGS ============
router.get('/ai-settings', async (req, res) => {
  try {
    const tenant = await prisma.tenant.findUnique({
      where: { id: req.tenantId },
      select: {
        aiEnabled: true, aiProvider: true, aiModel: true,
        aiTemperature: true, aiMaxTokens: true, aiSystemPrompt: true,
        aiApiKey: true,
      },
    });

    if (tenant.aiApiKey) {
      tenant.aiApiKey = tenant.aiApiKey.slice(0, 10) + '...' + tenant.aiApiKey.slice(-4);
    }

    res.json(tenant);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

router.put('/ai-settings', async (req, res) => {
  try {
    const {
      aiEnabled, aiProvider, aiApiKey, aiModel,
      aiTemperature, aiMaxTokens, aiSystemPrompt,
    } = req.body;

    const data = {};
    if (aiEnabled !== undefined) data.aiEnabled = aiEnabled === true || aiEnabled === 'true';
    if (aiProvider !== undefined) data.aiProvider = aiProvider;
    if (aiApiKey !== undefined && aiApiKey && !aiApiKey.includes('...')) data.aiApiKey = aiApiKey;
    if (aiModel !== undefined) data.aiModel = aiModel;
    if (aiTemperature !== undefined) data.aiTemperature = parseFloat(aiTemperature);
    if (aiMaxTokens !== undefined) data.aiMaxTokens = parseInt(aiMaxTokens);
    if (aiSystemPrompt !== undefined) data.aiSystemPrompt = aiSystemPrompt;

    const tenant = await prisma.tenant.update({
      where: { id: req.tenantId },
      data,
      select: {
        aiEnabled: true, aiProvider: true, aiModel: true,
        aiTemperature: true, aiMaxTokens: true, aiSystemPrompt: true,
        aiApiKey: true,
      },
    });

    if (tenant.aiApiKey) {
      tenant.aiApiKey = tenant.aiApiKey.slice(0, 10) + '...' + tenant.aiApiKey.slice(-4);
    }

    res.json(tenant);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

router.post('/ai-test', async (req, res) => {
  try {
    const { provider, apiKey, model } = req.body;
    if (!apiKey) return res.status(400).json({ error: 'API key required' });

    if (provider === 'openai' || !provider) {
      const testRes = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + apiKey,
        },
        body: JSON.stringify({
          model: model || 'gpt-4o-mini',
          messages: [{ role: 'user', content: 'Test' }],
          max_tokens: 5,
        }),
      });
      if (!testRes.ok) {
        const err = await testRes.json();
        return res.status(400).json({ error: err.error?.message || 'API error' });
      }
      return res.json({ ok: true, message: 'API key valid ✅' });
    }

    res.json({ ok: true, message: 'Provider belum didukung test' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Test gagal: ' + err.message });
  }
});

// ============ UPLOAD AVATAR ============
router.post('/upload-avatar', async (req, res) => {
  try {
    const { base64, mimeType } = req.body;
    if (!base64 || !mimeType) {
      return res.status(400).json({ error: 'base64 & mimeType required' });
    }

    const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'];
    if (!allowed.includes(mimeType)) {
      return res.status(400).json({ error: 'Format tidak didukung' });
    }

    const fs = await import('fs/promises');
    const path = await import('path');
    const { randomUUID } = await import('crypto');

    const ext = mimeType.split('/')[1].replace('jpeg', 'jpg');
    const filename = 'avatar_' + req.tenantId + '_' + randomUUID() + '.' + ext;
    const uploadDir = '/var/www/livechat/uploads/avatars';
    const filepath = path.join(uploadDir, filename);

    await fs.mkdir(uploadDir, { recursive: true });

    const buffer = Buffer.from(base64.split(',')[1] || base64, 'base64');
    if (buffer.length > 2 * 1024 * 1024) {
      return res.status(400).json({ error: 'Maksimal 2 MB' });
    }

    await fs.writeFile(filepath, buffer);

    const url = 'https://chat.domain.com/uploads/avatars/' + filename;

    await prisma.tenant.update({
      where: { id: req.tenantId },
      data: { botAvatar: url },
    });

    res.json({ url });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Upload gagal' });
  }
});

// ============ RETENSI ============
router.put('/retention', async (req, res) => {
  try {
    const { retentionDays, retentionEnabled } = req.body;
    const tenant = await prisma.tenant.update({
      where: { id: req.tenantId },
      data: {
        retentionDays: parseInt(retentionDays) || 1,
        retentionEnabled: retentionEnabled === true || retentionEnabled === 'true',
      },
    });
    res.json({
      retentionDays: tenant.retentionDays,
      retentionEnabled: tenant.retentionEnabled,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

// ============ STATS ============
router.get('/stats', async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const [totalSessions, totalMessages, byStatus, tenant] = await Promise.all([
      prisma.chatSession.count({ where: { tenantId } }),
      prisma.chatMessage.count({ where: { session: { tenantId } } }),
      prisma.chatSession.groupBy({ by: ['status'], where: { tenantId }, _count: true }),
      prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { retentionDays: true, retentionEnabled: true },
      }),
    ]);

    res.json({
      totalSessions,
      totalMessages,
      byStatus: byStatus.reduce((acc, s) => ({ ...acc, [s.status]: s._count }), {}),
      retentionDays: tenant.retentionDays,
      retentionEnabled: tenant.retentionEnabled,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

// ============ PRIORITY COUNT ============
router.get('/priority-count', async (req, res) => {
  try {
    const count = await prisma.chatSession.count({
      where: { tenantId: req.tenantId, status: 'priority' },
    });
    res.json({ count });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

// ============ MARK SEEN ============
router.post('/sessions/:id/seen', async (req, res) => {
  try {
    await prisma.chatSession.updateMany({
      where: { id: req.params.id, tenantId: req.tenantId },
      data: { seenByAdmin: true },
    });
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

// ============ HANDOVER RULES ============
router.get('/handover-rules', async (req, res) => {
  const rules = await prisma.handoverRule.findMany({
    where: { tenantId: req.tenantId },
    orderBy: { createdAt: 'asc' },
  });
  res.json(rules);
});

router.post('/handover-rules', async (req, res) => {
  try {
    const { ruleType, config } = req.body;
    const rule = await prisma.handoverRule.create({
      data: { tenantId: req.tenantId, ruleType, config },
    });
    res.json(rule);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

router.put('/handover-rules/:id', async (req, res) => {
  try {
    const { config, isActive } = req.body;
    const existing = await prisma.handoverRule.findFirst({
      where: { id: req.params.id, tenantId: req.tenantId },
    });
    if (!existing) return res.status(404).json({ error: 'Not found' });
    const rule = await prisma.handoverRule.update({
      where: { id: req.params.id },
      data: { config, isActive },
    });
    res.json(rule);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

router.delete('/handover-rules/:id', async (req, res) => {
  try {
    const rule = await prisma.handoverRule.findFirst({
      where: { id: req.params.id, tenantId: req.tenantId },
    });
    if (!rule) return res.status(404).json({ error: 'Not found' });

    if (rule.ruleType === 'explicit_request' || rule.ruleType === 'failed_count') {
      return res.status(400).json({
        error: 'Rule ini wajib dan tidak bisa dihapus.',
      });
    }

    await prisma.handoverRule.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

router.patch('/handover-rules/:id/toggle', async (req, res) => {
  try {
    const rule = await prisma.handoverRule.findFirst({
      where: { id: req.params.id, tenantId: req.tenantId },
    });
    if (!rule) return res.status(404).json({ error: 'Not found' });

    const updated = await prisma.handoverRule.update({
      where: { id: req.params.id },
      data: { isActive: !rule.isActive },
    });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

// ============ SESSIONS ============
router.get('/sessions', async (req, res) => {
  const { status } = req.query;
  const where = { tenantId: req.tenantId };
  if (status) where.status = status;

  const sessions = await prisma.chatSession.findMany({
    where,
    orderBy: { lastMessageAt: 'desc' },
    take: 100,
    include: {
      _count: { select: { messages: true } },
      messages: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { content: true, sender: true, createdAt: true },
      },
    },
  });
  res.json(sessions);
});

router.get('/sessions/:id', async (req, res) => {
  const session = await prisma.chatSession.findFirst({
    where: { id: req.params.id, tenantId: req.tenantId },
    include: { messages: { orderBy: { createdAt: 'asc' } } },
  });
  if (!session) return res.status(404).json({ error: 'Not found' });

  if (!session.seenByAdmin) {
    await prisma.chatSession.update({
      where: { id: session.id },
      data: { seenByAdmin: true },
    });
  }

  res.json(session);
});

router.post('/sessions/:id/reply', async (req, res) => {
  try {
    const { content } = req.body;
    const session = await prisma.chatSession.findFirst({
      where: { id: req.params.id, tenantId: req.tenantId },
    });
    if (!session) return res.status(404).json({ error: 'Not found' });

    await prisma.chatMessage.create({
      data: { sessionId: session.id, sender: 'admin', content },
    });

    await prisma.chatSession.update({
      where: { id: session.id },
      data: { status: 'human', lastMessageAt: new Date(), seenByAdmin: true },
    });

    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

router.post('/sessions/:id/close', async (req, res) => {
  try {
    await prisma.chatSession.update({
      where: { id: req.params.id },
      data: { status: 'closed' },
    });
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

export default router;
