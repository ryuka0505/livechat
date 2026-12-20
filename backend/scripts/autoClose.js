import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

const IDLE_MINUTES = 3;

async function autoClose() {
  const cutoff = new Date(Date.now() - IDLE_MINUTES * 60 * 1000);

  const idle = await prisma.chatSession.findMany({
    where: {
      status: { in: ['ai', 'priority', 'human'] },
      lastMessageAt: { lt: cutoff },
    },
    select: { id: true },
  });

  if (!idle.length) {
    console.log('[' + new Date().toISOString() + '] ✅ Tidak ada sesi idle');
    return;
  }

  for (const s of idle) {
    await prisma.chatSession.update({
      where: { id: s.id },
      data: { status: 'closed' },
    });
    await prisma.chatMessage.create({
      data: {
        sessionId: s.id,
        sender: 'system',
        content: 'Sesi ditutup karena tidak ada aktivitas selama 3 menit.',
      },
    });
  }

  console.log('[' + new Date().toISOString() + '] 🚪 Auto-close: ' + idle.length + ' sesi ditutup');
}

autoClose()
  .catch(err => console.error('Error autoClose:', err))
  .finally(() => prisma.$disconnect());
