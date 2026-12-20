import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

const FALLBACK_RESPONSE = `Halo {nama}! 👋

Selamat datang di {tenant}. Ada yang bisa saya bantu? Apakah Kakak ingin:

- Bertanya soal pembayaran atau pesanan
- Cek status pesanan / pengiriman
- Kendala login atau akun
- Tanya tentang promo
- Atau ada pertanyaan lainnya?

Silakan beritahu saya, Kak! 😊`;

async function main() {
  console.log('🌱 Seed fallback untuk semua tenant...');

  const tenants = await prisma.tenant.findMany();
  console.log(`Total tenant: ${tenants.length}`);

  let added = 0;
  let updated = 0;
  let skipped = 0;

  for (const tenant of tenants) {
    const existing = await prisma.intent.findUnique({
      where: { tenantId_tag: { tenantId: tenant.id, tag: 'fallback' } },
    });

    if (existing) {
      // Update kalau response masih default lama (mengandung kata bos / judi)
      if (
        existing.response.includes('bos') || 
        existing.response.includes('payment') || 
        existing.response.includes('withdraw') || 
        existing.response.includes('Maaf bos') || 
        existing.response.includes('belum bisa menjawab')
      ) {
        await prisma.intent.update({
          where: { id: existing.id },
          data: { response: FALLBACK_RESPONSE },
        });
        updated++;
        console.log(`🔄 [${tenant.slug}] fallback diupdate`);
      } else {
        skipped++;
        console.log(`⏭️  [${tenant.slug}] fallback sudah ada, skip`);
      }
    } else {
      await prisma.intent.create({
        data: {
          tenantId: tenant.id,
          tag: 'fallback',
          keywords: [],
          response: FALLBACK_RESPONSE,
          isDefault: true,
          priority: -1,
        },
      });
      added++;
      console.log(`✅ [${tenant.slug}] fallback ditambahkan`);
    }
  }

  console.log('');
  console.log(`🎉 Selesai! Added: ${added}, Updated: ${updated}, Skipped: ${skipped}`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());