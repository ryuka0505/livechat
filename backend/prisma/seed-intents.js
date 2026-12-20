import { PrismaClient } from '@prisma/client';
import { seedDefaultIntents, DEFAULT_INTENTS } from '../src/data/default-intents.js';

const prisma = new PrismaClient();

const FORCE_UPDATE = process.argv.includes('--force');

async function main() {
  console.log('🌱 Seed intents untuk semua tenant...');
  console.log('📋 Mode:', FORCE_UPDATE ? 'FORCE UPDATE (nimpa semua)' : 'ADD-ONLY (skip yang ada)');
  console.log('');

  const tenants = await prisma.tenant.findMany();
  console.log(`Total tenant: ${tenants.length}`);

  let totalAdded = 0;
  let totalSkipped = 0;
  let totalUpdated = 0;

  for (const tenant of tenants) {
    console.log(`\n📦 [${tenant.slug}] Memproses...`);

    if (FORCE_UPDATE) {
      // Force update: timpa semua
      for (const intent of DEFAULT_INTENTS) {
        const existing = await prisma.intent.findUnique({
          where: { tenantId_tag: { tenantId: tenant.id, tag: intent.tag } },
        });

        const data = {
          tenantId: tenant.id,
          tag: intent.tag,
          keywords: intent.keywords,
          response: intent.response,
          priority: intent.priority ?? 0,
          responses: intent.responses || null,
          handoverAfter: intent.handoverAfter ?? 3,
          handoverResponse: intent.handoverResponse || null,
          isPending: intent.isPending || false,
          pendingResponse: intent.pendingResponse || null,
          isDefault: true,
        };

        if (existing) {
          await prisma.intent.update({ where: { id: existing.id }, data });
          totalUpdated++;
        } else {
          await prisma.intent.create({ data });
          totalAdded++;
        }
      }
      console.log(`   ✅ Force update selesai`);
    } else {
      // Add-only: cuma tambah yang belum ada
      const result = await seedDefaultIntents(prisma, tenant.id);
      totalAdded += result.added;
      totalSkipped += result.skipped;
      console.log(`   ✅ Added: ${result.added}, Skipped: ${result.skipped}`);
    }
  }

  console.log('');
  console.log('🎉 Total:');
  if (FORCE_UPDATE) {
    console.log(`   Updated: ${totalUpdated}, Added: ${totalAdded}`);
  } else {
    console.log(`   Added: ${totalAdded}, Skipped: ${totalSkipped}`);
  }
  console.log('');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
