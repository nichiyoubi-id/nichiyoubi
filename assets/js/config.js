/* NICHIYOUBI — konfigurasi login & penjualan.
   supabaseUrl     : Project URL dari Supabase (https://xxxxx.supabase.co).
   supabaseAnonKey : kunci PUBLISHABLE (sb_publishable_...) dari Settings → API Keys.
                     (Anon key lama juga bisa, tapi Supabase sedang menghentikannya.)
   Kunci publishable memang boleh publik: keamanan dijaga Row Level Security di database.
   JANGAN PERNAH menaruh kunci SECRET (sb_secret_...) atau service_role di sini.
   Jika dikosongkan, website tetap jalan: materi gratis terbuka, materi premium terkunci. */
window.NCY_CONFIG = {
  supabaseUrl: 'https://aavjhgouxzoggjprwfrl.supabase.co',
  supabaseAnonKey: 'sb_publishable_nHiFTQlIP75ydc5pp8raSA_QL0i2wMv',
  /* Alamat utama website. Dipakai untuk tautan di email (konfirmasi akun, atur ulang kata sandi).
     Harus sama dengan "Site URL" di Supabase → Authentication → URL Configuration. */
  siteUrl: 'https://nichiyoubi.my.id/',
  buyUrl: 'https://lynk.id/atfinasandrian/p9gzryq00p12',
  productName: 'NICHIYOUBI Premium',
  /* Nomor WhatsApp admin untuk pertanyaan/keluhan (format 62..., tanpa + dan spasi). Kosongkan untuk menyembunyikan. */
  adminWa: '6281237574899',
  freeLevels: ['lv1', 'lv2', 'lv5'],

  /* Premium IM Japan. Harga BELUM ditentukan dan pembelian BELUM dibuka.
     purchaseEnabled: ubah ke true HANYA setelah alur pembayaran + aktivasi diuji end-to-end.
     buyUrl         : tautan produk (mis. Lynk.id). priceLabel: teks harga, mis. 'Rp49.000 sekali bayar'.
     Akses tetap diverifikasi di database (entitlements + RLS), bukan oleh tombol ini. */
  imPremium: { purchaseEnabled: false, buyUrl: '', priceLabel: '' },

  /* Dukung Kami (dukungan sukarela). Kosongkan links DAN qris untuk menyembunyikan semua tombol dukungan.
     links: tombol ke halaman dukungan (mis. Saweria, Trakteer, produk "Dukung Kami" di Lynk.id).
     qris : path gambar QRIS milikmu, mis. 'assets/img/qris.png' (unggah gambarnya ke folder itu). */
  donate: {
    message: 'Materi dasar NICHIYOUBI gratis untuk semua. Jika bermanfaat, kamu bisa ikut mendukung pengembangan materi dengan dukungan seikhlasnya.',
    /* lynkUrl: tautan PRODUK dukungan di Lynk.id (jenis produk "Bantuan"/dukungan), BUKAN tautan profil.
       Contoh bentuknya: 'https://lynk.id/atfinasandrian/xxxxxxxx'. Selama masih kosong, tombol membuka profil Lynk. */
    lynkUrl: 'https://lynk.id/atfinasandrian/s/emxld7o71pm9',
    lynkProfile: 'https://lynk.id/atfinasandrian',
    links: [],
    qris: ''
  }
};
