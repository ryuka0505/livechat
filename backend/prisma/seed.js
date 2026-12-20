import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

const DEFAULT_INTENTS = [
  {
    tag: 'sapaan',
    keywords: ['hai', 'halo', 'hi', 'pagi', 'siang', 'malam', 'p'],
    response: 'Halo Kak! 👋 Selamat datang. Ada yang bisa kami bantu hari ini?',
  },
  {
    tag: 'jam_operasional',
    keywords: ['jam', 'buka', 'tutup', 'operasional', 'libur'],
    response: '🕒 Jam operasional layanan pelanggan kami adalah:\nSenin - Minggu: 08.00 - 22.00 WIB.\n\nDi luar jam tersebut, pesan Kakak akan dibalas pada jam kerja berikutnya ya.',
  },
  {
    tag: 'pembayaran',
    keywords: ['bayar', 'pembayaran', 'payment', 'transfer', 'invoice', 'tagihan'],
    response: '💳 Untuk informasi pembayaran:\n1. Pastikan pesanan sudah sesuai\n2. Pilih metode pembayaran yang tersedia\n3. Lakukan transfer sesuai nominal\n4. Simpan bukti pembayaran\n\nJika butuh bantuan lebih lanjut, silakan hubungi admin kami ya Kak.',
  },
  {
    tag: 'pengiriman',
    keywords: ['kirim', 'pengiriman', 'ongkir', 'resi', 'paket', 'sampai'],
    response: '📦 Untuk informasi pengiriman:\n1. Pesanan diproses maksimal 1x24 jam kerja\n2. Nomor resi akan dikirim via email/WhatsApp\n3. Estimasi pengiriman 2-4 hari kerja\n\nJika ada kendala pengiriman, silakan hubungi kami ya Kak.',
  },
  {
    tag: 'promo',
    keywords: ['promo', 'diskon', 'potongan', 'voucher', 'kode promo'],
    response: '🎉 Kami memiliki beberapa promo yang sedang berlangsung.\nSilakan cek halaman Promo di website kami untuk informasi lebih lengkap. Pastikan syarat dan ketentuan berlaku ya Kak!',
  },
  {
    tag: 'login_akun',
    keywords: ['login', 'masuk', 'gagal login', 'lupa password', 'akun', 'reset'],
    response: '🔐 Kendala login?\n1. Pastikan email/username dan password benar\n2. Coba hapus cache/cookies browser\n3. Gunakan browser lain\n4. Klik "Lupa Password" untuk reset\n\nJika masih gagal, silakan hubungi admin kami ya Kak.',
  },
];

async function main() {
  console.log('🌱 Seeding...');

  // Mengubah slug, nama, dan sapaan agar lebih netral (bisa kamu sesuaikan lagi)
  const tenant = await prisma.tenant.upsert({
    where: { slug: 'toko1' },
    update: {},
    create: {
      slug: 'toko1',
      name: 'nama toko',
      greeting: 'Halo! 👋 Selamat datang di layanan pelanggan kami. Ada yang bisa dibantu?',
      themeColor: '#2563eb',
    },
  });

  for (const intent of DEFAULT_INTENTS) {
    await prisma.intent.upsert({
      where: { tenantId_tag: { tenantId: tenant.id, tag: intent.tag } },
      update: {},
      create: {
        tenantId: tenant.id,
        tag: intent.tag,
        keywords: intent.keywords,
        response: intent.response,
        isDefault: true,
      },
    });
  }

  const existingRules = await prisma.handoverRule.count({ where: { tenantId: tenant.id } });
  if (existingRules === 0) {
    await prisma.handoverRule.createMany({
      data: [
        {
          tenantId: tenant.id,
          ruleType: 'explicit_request',
          config: { keywords: ['admin', 'cs', 'manusia', 'customer service', 'bantuan'] },
        },
        {
          tenantId: tenant.id,
          ruleType: 'keyword',
          config: { keywords: ['tipu', 'penipuan', 'scam', 'kecewa', 'komplain', 'rusak', 'salah'] },
        },
        {
          tenantId: tenant.id,
          ruleType: 'failed_count',
          config: { threshold: 2 },
        },
      ],
    });
  }

  console.log('✅ Seed selesai. Tenant:', tenant.slug);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());