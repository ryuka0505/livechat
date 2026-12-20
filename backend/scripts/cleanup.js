import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

const DEFAULT_RETENTION_DAYS = 1;

async function cleanup() {
  const startTime = Date.now();
  console.log('\n🧹 ========== CLEANUP MULAI ==========');
  console.log('⏰ Waktu:', new Date().toISOString());

  const tenants = await prisma.tenant.findMany({
    where: { isActive: true },
    select: { id: true, slug: true, name: true, retentionDays: true, retentionEnabled: true },
  });

  console.log(`🏢 Total tenant aktif: ${tenants.length}\n`);

  let totalDeleted = 0;

  for (const tenant of tenants) {
    if (!tenant.retentionEnabled) {
      console.log(`⏭️  [${tenant.slug}] Retensi OFF — skip`);
      continue;
    }

    const days = tenant.retentionDays || DEFAULT_RETENTION_DAYS;
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const deleted = await prisma.chatSession.deleteMany({
      where: {
        tenantId: tenant.id,
        status: 'closed',
        lastMessageAt: { lt: cutoff },
      },
    });

    const staleSessions = await prisma.chatSession.findMany({
      where: {
        tenantId: tenant.id,
        status: 'ai',
        lastMessageAt: { lt: cutoff },
        messages: { none: { sender: 'admin' } },
      },
      select: { id: true, _count: { select: { messages: true } } },
    });

    const staleIds = staleSessions
      .filter(s => s._count.messages <= 2)
      .map(s => s.id);

    let deletedStale = 0;
    if (staleIds.length) {
      const del = await prisma.chatSession.deleteMany({
        where: { id: { in: staleIds } },
      });
      deletedStale = del.count;
    }

    const totalTenant = deleted.count + deletedStale;
    totalDeleted += totalTenant;

    if (totalTenant > 0) {
      console.log(
        `🗑️  [${tenant.slug}] retensi ${days} hari → hapus ${deleted.count} closed + ${deletedStale} stale = ${totalTenant}`
      );
    } else {
      console.log(`✅ [${tenant.slug}] retensi ${days} hari → tidak ada yang dihapus`);
    }
  }

  const totalSessions = await prisma.chatSession.count();
  const totalMessages = await prisma.chatMessage.count();
  const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);

  console.log(`\n📊 Total sesi tersisa: ${totalSessions}`);
  console.log(`📊 Total pesan tersisa: ${totalMessages}`);
  console.log(`🗑️  Total dihapus sesi ini: ${totalDeleted}`);
  console.log(`⏱️  Durasi: ${elapsed}s`);
  console.log('🧹 ========== CLEANUP SELESAI ==========\n');
}

cleanup()
  .catch(err => {
    console.error('❌ Error cleanup:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
