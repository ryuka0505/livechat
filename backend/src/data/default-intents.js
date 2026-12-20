/**
 * Default intents untuk tenant baru
 * Sumber tunggal untuk auto-seed tenant baru
 * Mode: ADD-ONLY
 */

export const DEFAULT_INTENTS = [
  // ============ SAPAAN & UMUM ============
  {
    tag: 'sapaan',
    keywords: ['hai', 'halo', 'hallo', 'hello', 'hi', 'hey', 'pagi', 'siang', 'malam', 'sore', 'assalamualaikum', 'permisi', 'p'],
    response: 'Halo {nama}! 👋 Ada yang bisa saya bantu hari ini?',
    priority: -1,
  },
  {
    tag: 'terimakasih',
    keywords: ['makasih', 'makasi', 'mksh', 'thanks', 'thank you', 'thx', 'oke', 'ok', 'sip', 'mantap', 'nice', 'good', 'bagus'],
    response: 'Sama-sama kak! 😊 Kalau ada yang perlu dibantu lagi, silakan chat kami ya.',
    priority: -1,
  },
  {
    tag: 'batal',
    keywords: ['batal', 'gajadi', 'ga jadi', 'gk jadi', 'udah', 'sudah', 'skip', 'cancel', 'nanti aja', 'gausah', 'gpp', 'gapapa'],
    response: 'Oke kak, kalau butuh bantuan lain silakan hubungi kami kembali ya 😊',
    priority: 5,
  },
  {
    tag: 'bantuan_umum',
    keywords: ['bantuan', 'bantu', 'tolong', 'help', 'cs', 'customer service', 'operator', 'minta cs'],
    response: 'Halo {nama}! 👋 Ada yang bisa saya bantu? Silakan tanya seputar:\n\n- Pembayaran / Pesanan\n- Pengiriman\n- Akun / Login\n- Promo & Voucher\n- Atau hal lainnya\n\nSaya siap bantu kak! 😊',
    priority: 0,
  },
  {
    tag: 'minta_admin',
    keywords: ['live chat', 'chat manusia', 'mau ngomong manusia', 'minta admin', 'panggil admin', 'hubungi admin', 'cs manusia', 'admin manusia', 'orang asli'],
    response: 'Baik kak, saya sambungkan ke admin ya 🙏',
    priority: 20,
    handoverAfter: 1,
    handoverResponse: 'Baik kak, saya sambungkan ke admin kami ya. Mohon tunggu sebentar 🙏',
  },

  // ============ AKUN & KEAMANAN ============
  {
    tag: 'reset_pass',
    keywords: ['reset pass', 'reset password', 'lupa pass', 'lupa password', 'lupa pw', 'lupa sandi', 'lupa kata sandi', 'minta reset', 'minta reset pass', 'minta reset password', 'ganti password', 'ganti pass', 'ganti pw', 'ganti sandi', 'sandi salah', 'password salah'],
    response: 'Baik kak, untuk reset password bisa dibantu dengan datanya kak:\n\n1. Email / User ID\n2. Nomor HP terdaftar\n\nTerima kasih kak 🙏',
    responses: [
      'Baik kak, untuk reset password bisa dibantu dengan datanya kak:\n\n1. Email / User ID\n2. Nomor HP terdaftar\n\nTerima kasih kak 🙏',
      'Baik kak, mohon diisi datanya dulu ya kak:\n\n1. Email / User ID\n2. Nomor HP terdaftar\n\nSetelah itu admin bantu proses reset password 🙏',
      'Baik kak, saya sambungkan ke admin untuk bantu reset password. Mohon tunggu ya kak 🙏',
    ],
    handoverAfter: 3,
    handoverResponse: 'Baik kak, saya sambungkan ke admin untuk bantu reset password ya 🙏',
    priority: 10,
  },
  {
    tag: 'lupa_userid',
    keywords: ['lupa user id', 'lupa userid', 'lupa id', 'lupa username', 'lupa user', 'minta user id', 'minta id', 'lupa akun'],
    response: 'Baik kak, tolong dibantu untuk info email dan nomor HP yang kakak daftarkan sebelumnya ya kak.\n\nTerima kasih kak 🙏',
    responses: [
      'Baik kak, tolong dibantu untuk info email dan nomor HP yang kakak daftarkan sebelumnya ya kak.\n\nTerima kasih kak 🙏',
      'Baik kak, mohon info:\n\n1. Email terdaftar\n2. Nomor HP terdaftar\n\nSetelah itu admin bantu cek akun kakak 🙏',
      'Baik kak, saya sambungkan ke admin untuk bantu cek akun kakak ya 🙏',
    ],
    handoverAfter: 3,
    handoverResponse: 'Baik kak, saya sambungkan ke admin untuk bantu cek akun kakak ya 🙏',
    priority: 10,
  },

  // ============ PESANAN & PENGIRIMAN ============
  {
    tag: 'cek_pesanan',
    keywords: ['pesanan lama', 'pesanan belum diproses', 'status pesanan', 'cek pesanan', 'cek resi', 'resi belum ada', 'pesanan belum dikirim', 'belum dikirim', 'kapan dikirim', 'lacak pesanan', 'lacak barang'],
    response: 'Baik kak, mohon sabar ya. Pesanan kakak sedang dalam antrian dan akan segera diproses.\n\nTerima kasih kak 🙏',
    responses: [
      'Baik kak, mohon sabar ya. Pesanan kakak sedang dalam antrian dan akan segera diproses.\n\nTerima kasih kak 🙏',
      'Baik kak, pesanan masih dalam proses ya kak. Mohon ditunggu sebentar lagi 🙏',
      'Baik kak, saya sambungkan ke admin untuk cek pesanannya ya. Mohon tunggu sebentar 🙏',
    ],
    handoverAfter: 3,
    handoverResponse: 'Baik kak, saya sambungkan ke admin untuk cek pesanan kakak ya 🙏',
    isPending: true,
    pendingResponse: '📋 Status Pesanan:\nKak, pesanan masih dalam proses ya. Mohon ditunggu maksimal 1x24 jam. Kalau lebih dari itu, lapor lagi ya kak 🙏',
    priority: 10,
  },
  {
    tag: 'ongkos_kirim',
    keywords: ['ongkir', 'ongkos kirim', 'biaya kirim', 'ongkir ke', 'kirim ke', 'berapa ongkir', 'ongkir luar kota', 'ongkir luar pulau'],
    response: '🚚 Untuk ongkos kirim, tarifnya otomatis menyesuaikan alamat tujuan saat Kakak checkout ya. Kami menggunakan jasa ekspedisi terpercaya (JNE, J&T, SiCepat, dll).',
    priority: 5,
  },
  {
    tag: 'estimasi_kirim',
    keywords: ['berapa lama kirim', 'estimasi kirim', 'kapan sampai', 'berapa hari sampai', 'lama pengiriman', 'estimasi pengiriman'],
    response: '⏱️ Estimasi pengiriman:\n- Dalam kota: 1-2 hari kerja\n- Luar kota: 2-4 hari kerja\n- Luar pulau: 3-7 hari kerja\n\nWaktu pengiriman bisa berbeda tergantung ekspedisi yang dipilih ya Kak.',
    priority: 5,
  },
  {
    tag: 'pesanan_batal',
    keywords: ['batal pesan', 'batalkan pesanan', 'cara batal', 'cancel order', 'pesanan batal', 'salah pesan'],
    response: 'Untuk pembatalan pesanan, pesanan hanya bisa dibatalkan sebelum status "Dikirim". Silakan hubungi admin dengan menyertakan Nomor Invoice/Order ID ya Kak.',
    priority: 10,
  },
  {
    tag: 'salah_alamat',
    keywords: ['ganti alamat', 'salah alamat', 'alamat pengiriman', 'ubah alamat', 'salah kirim'],
    response: 'Mohon maaf Kak, alamat pengiriman tidak bisa diubah setelah pesanan diproses. Jika pesanan belum dikirim, silakan hubungi admin segera untuk dibantu update ya.',
    priority: 10,
  },

  // ============ PEMBAYARAN & REFUND ============
  {
    tag: 'kendala_pembayaran',
    keywords: ['pembayaran belum masuk', 'transfer belum masuk', 'bayar tapi belum diproses', 'payment pending', 'payment error', 'payment gagal', 'sudah transfer belum masuk', 'bukti transfer'],
    response: 'Baik kak, untuk kendala pembayaran mohon ditunggu ya kak. Sistem kami sedang memverifikasi transaksi kakak. Jika boleh, mohon lampirkan bukti transfernya ya kak.\n\nTerima kasih kak 🙏',
    responses: [
      'Baik kak, untuk kendala pembayaran mohon ditunggu ya kak. Sistem kami sedang memverifikasi transaksi kakak. Jika boleh, mohon lampirkan bukti transfernya ya kak.\n\nTerima kasih kak 🙏',
      'Baik kak, pembayaran masih dalam proses verifikasi ya. Mohon ditunggu sebentar lagi 🙏',
      'Baik kak, saya sambungkan ke admin untuk cek pembayarannya ya 🙏',
    ],
    handoverAfter: 3,
    handoverResponse: 'Baik kak, saya sambungkan ke admin untuk cek pembayarannya ya 🙏',
    isPending: true,
    pendingResponse: '📋 Status Pembayaran:\nKak, pembayaran masih dalam proses ya. Mohon ditunggu maksimal 10 menit. Kalau lebih dari itu, lapor lagi ya kak 🙏',
    priority: 10,
  },
  {
    tag: 'metode_bayar',
    keywords: ['metode pembayaran', 'metode bayar', 'cara bayar', 'pilihan pembayaran', 'bayar pakai apa', 'cod', 'transfer bank', 'e-wallet'],
    response: '💳 Metode pembayaran yang tersedia:\n1. Transfer Bank (BCA, BNI, Mandiri, BRI)\n2. E-Wallet (DANA, OVO, GoPay, ShopeePay)\n3. QRIS\n4. COD (khusus area tertentu)\n\nSilakan pilih yang paling mudah saat checkout ya Kak.',
    priority: 5,
  },
  {
    tag: 'refund_retur',
    keywords: ['refund', 'retur', 'tukar barang', 'pengembalian dana', 'barang rusak', 'salah kirim barang', 'cara retur', 'komplain barang'],
    response: 'Untuk pengajuan retur/refund, silakan sertakan:\n1. Foto/video unboxing (wajib)\n2. Nomor Invoice\n3. Alasan retur\n\nSyarat & ketentuan berlaku. Silakan hubungi admin agar dibantu prosesnya ya Kak.',
    priority: 15,
  },
  {
    tag: 'kode_unik',
    keywords: ['kode unik', 'kode transfer', 'angka unik', 'nominal unik'],
    response: 'Kode unik (3 digit terakhir) digunakan untuk mempercepat verifikasi pembayaran otomatis. Mohon transfer sesuai nominal persis hingga digit terakhir ya Kak.',
    priority: 5,
  },
  {
    tag: 'invoice',
    keywords: ['invoice', 'faktur', 'bukti pembayaran', 'resi pembayaran', 'minta invoice'],
    response: 'Bukti pembayaran/invoice akan dikirimkan otomatis ke email atau WhatsApp yang terdaftar setelah pembayaran diverifikasi ya Kak. Jika belum menerima, silakan hubungi admin.',
    priority: 5,
  },

  // ============ PRODUK ============
  {
    tag: 'stok_produk',
    keywords: ['stok', 'ready', 'tersedia', 'kosong', 'habis', 'stok barang', 'ready ga', 'ready gak'],
    response: 'Untuk ketersediaan stok, silakan cek langsung di halaman produk pada website kami ya Kak. Jika tertulis "Stok Habis", artinya sedang kosong.',
    priority: 5,
  },
  {
    tag: 'garansi_produk',
    keywords: ['garansi', 'klaim garansi', 'garansi resmi', 'garansi toko', 'bergaransi'],
    response: 'Produk kami bergaransi resmi/toko (sesuai deskripsi produk). Simpan struk/invoice pembelian sebagai syarat klaim garansi ya Kak.',
    priority: 5,
  },
  {
    tag: 'ukuran_produk',
    keywords: ['ukuran', 'size', 'size chart', 'panduan ukuran', 'ukuran baju', 'ukuran sepatu', 'dimensi'],
    response: 'Panduan ukuran (size chart) tersedia di halaman detail produk ya Kak. Silakan disesuaikan dengan ukuran yang biasa dipakai.',
    priority: 5,
  },
  {
    tag: 'cara_pesan',
    keywords: ['cara pesan', 'cara order', 'gimana order', 'cara beli', 'gimana beli', 'tutorial order'],
    response: '📝 Cara Pesan:\n1. Pilih produk di website\n2. Klik "Beli Sekarang" / masukkan ke keranjang\n3. Isi alamat pengiriman\n4. Pilih ekspedisi & metode bayar\n5. Checkout & lakukan pembayaran\n\nSelesai! Pesanan akan segera diproses ✅',
    priority: 0,
  },

  // ============ INFO TOKO & LAINNYA ============
  {
    tag: 'jam_operasional',
    keywords: ['jam buka', 'jam operasional', 'jam kerja', 'buka jam berapa', 'tutup jam berapa', 'cs online'],
    response: '🕒 Jam operasional layanan pelanggan kami:\nSenin - Sabtu: 08.00 - 20.00 WIB\nMinggu/Libur: 09.00 - 17.00 WIB\n\nDi luar jam tersebut, pesan Kakak akan dibalas pada jam kerja berikutnya ya.',
    priority: 0,
  },
  {
    tag: 'alamat_toko',
    keywords: ['alamat', 'lokasi', 'toko fisik', 'offline store', 'dimana toko', 'kantor'],
    response: '📍 Lokasi toko/kantor kami:\n\n[Alamat Lengkap Anda]\n\n(Isi sesuai alamat fisik bisnis Anda)',
    priority: 5,
  },
  {
    tag: 'hubungi_kami',
    keywords: ['kontak', 'nomor wa', 'nomor hp', 'email', 'sosmed', 'instagram', 'hubungi', 'contact'],
    response: '📞 Hubungi kami:\n- WhatsApp: [0812-xxxx-xxxx]\n- Email: [cs@website.com]\n- Instagram: [@akunanda]\n\nSilakan hubungi sesuai kebutuhan ya Kak.',
    priority: 5,
  },
  {
    tag: 'promo_aktif',
    keywords: ['promo', 'voucher', 'diskon', 'potongan harga', 'kode promo', 'cashback'],
    response: '🎉 Promo & voucher aktif dapat dilihat di halaman "Promo" pada website kami ya Kak. Pastikan membaca syarat & ketentuannya. Jangan sampai kelewatan!',
    priority: 0,
  },
  {
    tag: 'syarat_ketentuan',
    keywords: ['syarat ketentuan', 'snk', 't&c', 'kebijakan privasi', 'privasi'],
    response: 'Syarat & Ketentuan serta Kebijakan Privasi kami dapat dibaca secara lengkap di bagian footer website resmi ya Kak.',
    priority: 0,
  },

  // ============ TEMPLATE TAMBAHAN ============
  {
    tag: 'info_rekening',
    keywords: ['minta no rek', 'minta nomor rekening', 'nomor rekening', 'no rekening', 'no rek', 'norek', 'rekening pembayaran', 'bank apa', 'bank untuk pembayaran', 'rekening resmi', 'daftar rekening'],
    response: 'Baik kak, berikut daftar rekening resmi kami:\n\n🏦 BCA: 1234567890\na.n. PT Nama Perusahaan\n\n🏦 BNI: 9876543210\na.n. PT Nama Perusahaan\n\n🏦 Mandiri: 5555666677\na.n. PT Nama Perusahaan\n\n📱 E-Wallet:\n• DANA: 0812-xxxx-xxxx\n• OVO: 0812-xxxx-xxxx\n• GoPay: 0812-xxxx-xxxx\n\n⚠️ Pastikan transfer hanya ke rekening di atas ya kak. Hati-hati terhadap penipuan!',
    priority: 0,
  },
  {
    tag: 'info_pembayaran',
    keywords: ['minimal pembayaran', 'minimal order', 'min order', 'batas minimal', 'minimal beli', 'minimal transaksi'],
    response: 'Minimal transaksi di toko kami adalah Rp10.000 ya kak.',
    priority: 5,
  },
  {
    tag: 'cara_pembayaran',
    keywords: ['pembayaran', 'bayar', 'transfer', 'cara bayar', 'cara transfer', 'gimana caranya bayar', 'metode pembayaran'],
    response: '💳 Cara Pembayaran:\n\n1. Selesaikan pesanan Anda\n2. Pilih metode pembayaran yang tersedia\n3. Lakukan transfer sesuai nominal\n4. Konfirmasi pembayaran\n\nProses verifikasi otomatis 1-3 menit ⚡',
    priority: 0,
  },
  {
    tag: 'cara_daftar',
    keywords: ['cara daftar', 'cara registrasi', 'daftar akun', 'buat akun', 'register', 'gimana daftar', 'gimana caranya daftar'],
    response: '📝 Cara Daftar:\n\n1. Buka halaman website kami\n2. Klik tombol "Daftar"\n3. Isi username, password, email, dan nomor HP\n4. Selesai ✅\n\nAda kendala? Chat admin ya kak 🙏',
    priority: 0,
  },

  // ============ FALLBACK ============
  {
    tag: 'fallback',
    keywords: [],
    response: 'Halo {nama}! 👋\n\nSelamat datang di {tenant}. Ada yang bisa saya bantu? Apakah kakak ingin:\n\n- Bertanya soal pembayaran atau pesanan\n- Cek status pesanan / pengiriman\n- Kendala login atau akun\n- Tanya tentang promo\n- Atau ada pertanyaan lainnya?\n\nSilakan beritahu saya, kak! 😊',
    priority: -10,
  },
];

/**
 * Helper: Seed default intents ke tenant
 * Mode: ADD-ONLY (skip yang sudah ada)
 */
export async function seedDefaultIntents(prisma, tenantId) {
  let added = 0;
  let skipped = 0;

  for (const intent of DEFAULT_INTENTS) {
    const existing = await prisma.intent.findUnique({
      where: { tenantId_tag: { tenantId, tag: intent.tag } },
    });

    if (existing) {
      skipped++;
      continue;
    }

    await prisma.intent.create({
      data: {
        tenantId,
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
      },
    });
    added++;
  }

  return { added, skipped };
}