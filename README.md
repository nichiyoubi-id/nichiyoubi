# NICHIYOUBI — Japan Career Roadmap

> Persiapkan Dirimu. Bangun Karier di Jepang.

Platform belajar statis (HTML + CSS + JavaScript murni, tanpa build, tanpa backend). Biaya hosting Rp0.

## Struktur folder

```
nichiyoubi/
├── index.html               # kerangka aplikasi (sidebar, tab bar, area konten)
├── manifest.webmanifest     # PWA: nama, ikon, warna
├── sw.js                    # PWA: cache offline (naikkan CACHE saat rilis baru)
├── assets/
│   ├── css/style.css
│   ├── icons/               # ikon PWA & apple-touch-icon
│   ├── vendor/              # supabase-js 2.119.2 (disalin lokal, tanpa CDN)
│   └── js/
│       ├── config.js        # URL & anon key Supabase, link pembelian
│       ├── auth.js          # login, aktivasi kode, materi premium, sinkron progres
│       ├── store.js         # progres, checklist, evaluasi, target, catatan (LocalStorage) + ekspor/impor
│       ├── core.js          # utilitas, pemuatan data, perhitungan progres level
│       ├── engine.js        # mesin latihan: pilihan ganda, kanji, melengkapi, susun kalimat, percakapan
│       ├── app.js           # halaman, router (#hash), aksi
│       ├── jobs.js          # Japan Career: lowongan (Supabase), filter, detail, WhatsApp, Kelola Lowongan
│       └── imjapan.js       # Jalur IM Japan: panduan, roadmap 5 fase, latihan, FREE/PREMIUM, admin
└── data/                    # SEMUA materi — edit di sini
    ├── levels.json          # 8 level: tujuan, modul, checklist, syarat lanjut, cabang jalur, trek spesialisasi
    ├── lessons/level0.json  # modul huruf & bahasa paling dasar (Level 2)
    ├── modules/*.json       # modul GRATIS: lv1, bahasa (lv2-sehari, lv2-tata), karier (s-legal)
    ├── catalog.json         # daftar modul PREMIUM tanpa isi (isinya di database Supabase)
    ├── curriculum.json      # fungsi sertifikat per jalur
    ├── regulations.json     # halaman Ikusei Shuro & Tokutei Ginou + label status
    ├── jalur.json           # 4 jalur ke Jepang + Magang Swasta (SO): status, tanggal, sumber
    ├── readiness.json       # item Career Readiness (auto/manual) dan ambang status
    ├── strokes.json         # urutan goresan 142 kana (KanjiVG, CC BY-SA 3.0)
    ├── imjapan.json         # konten GRATIS IM Japan + daftar modul FREE/PREMIUM
    ├── fields.json · sources.json · news.json · config.json
```

## Format modul

```json
{ "id": "k-alat", "title": "...", "jp": "...", "kana": "...", "romaji": "...", "estimate": "1 minggu",
  "goal": "...",
  "sections": [{ "h": "Judul", "p": "Isi", "tag": "rule|guide|tip|unverified", "src": ["id-sumber"] }],
  "items": [{ "jp": "足場", "furi": "足場[あしば]", "kana": "あしば", "romaji": "ashiba", "baca": "a-shi-ba", "arti": "perancah" }],
  "ex": [
    { "t": "mc|kanji|fill", "q": "...", "opts": ["..."], "a": 0, "why": "pembahasan" },
    { "t": "order", "q": "Susun: ...", "tiles": ["urutan", "yang", "benar"], "why": "..." },
    { "t": "dialog", "lines": [["上司", "..."]], "q": "...", "opts": ["..."], "a": 0, "why": "..." }
  ] }
```

- `tag`: `rule` = Aturan resmi (wajib `src`), `guide` = Pedoman resmi, `tip` = Rekomendasi belajar, `unverified` = BELUM TERVERIFIKASI.
- `furi`: tulis `漢字[かな]`, otomatis jadi furigana.
- Untuk `order`, tulis potongan dalam urutan BENAR — aplikasi mengacaknya sendiri.
- Modul baru: tambahkan ke file di `data/modules/`, lalu daftarkan id-nya di `levels.json`. Jika menambah file baru, daftarkan juga di `core.js` (fungsi `load`) dan `sw.js`.

## Menjalankan di komputer

Browser memblokir `fetch()` file JSON jika `index.html` dibuka langsung (file://). Jalankan server lokal:

```
cd nichiyoubi
python -m http.server 8000
```

Lalu buka http://localhost:8000

## Online gratis

**GitHub Pages:** buat repo publik → unggah seluruh isi folder `nichiyoubi/` ke root repo → Settings → Pages → Source: *Deploy from a branch*, branch `main`, folder `/ (root)`.

**Cloudflare Pages:** Create project → Direct Upload → unggah folder. Tidak perlu build command.

## Mengubah status jalur

Status keempat jalur dan program (Ginou Jisshuu, Ikusei Shuro) hanya ada di `data/jalur.json`. Ganti kode `status` (`aktif`, `transisi`, `segera`), sesuaikan `note` / `statusTeks`, lalu perbarui `checked`. Halaman `#jalur` dan `#magang-so` mengikuti otomatis.

## Aturan konten

- Setiap persyaratan wajib bersumber resmi dan bertanggal.
- Jangan menulis URL halaman spesifik hasil tebakan.
- Informasi belum terverifikasi diberi status `pending`.
- Soal latihan orisinal, bukan salinan soal resmi.
- NICHIYOUBI bukan agen penyalur tenaga kerja dan tidak menjanjikan kelulusan, pekerjaan, visa, atau keberangkatan.

## Akun & Premium

Materi premium (Level 3, 4, 6, 7, 8) TIDAK ada di folder ini — isinya ada di database Supabase dan dikelola dari folder terpisah `nichiyoubi-admin` (rahasia). Ikuti `PANDUAN-PENJUAL.md` di folder tersebut. Tanpa konfigurasi Supabase, website tetap berjalan dengan materi gratis.

## PWA

Di hosting HTTPS (GitHub/Cloudflare Pages), NICHIYOUBI bisa dipasang ke layar utama dan dibuka offline. Ini web app, bukan aplikasi Play Store/App Store. Saat merilis versi baru, ubah `CACHE` di `sw.js` agar pengguna mendapat file terbaru. Nomor itu juga yang tampil di Menu dan di bawah halaman, dan perubahannya memunculkan pesan "Versi baru tersedia" (`assets/js/update.js`).

## Perubahan v0.9.0 · Japan Career (lowongan Tokutei Ginou)

- Lowongan pindah dari `data/jobs.json` ke Supabase (tabel `jobs`, `job_partners`, `job_settings`, `job_alert_prefs`). File `data/jobs.json` dan `data/jobs.example.json` dihapus.
- Premium membuka lowongan baru sejak terbit; akun gratis dan tamu 72 jam kemudian. Aturan ini dijaga RLS di database.
- Filter Free/Non-Free Shokai, filter bidang, pencarian, kartu terkunci untuk masa Premium, detail lowongan wajib masuk akun.
- Tombol **Minat Lowongan** membuka WhatsApp admin dengan pesan otomatis. Nomor diatur di halaman admin **Kelola Lowongan** (`#kelola-lowongan`).
- Fondasi notifikasi lowongan per bidang (pengiriman belum aktif). Rincian: `docs/JAPAN-CAREER.md`.

## Perubahan v0.8.1 · Maskot Chibi Chan & Miya Chan

- Aturan maskot: topik bahasa Jepang memakai **Miya Chan**, topik lain memakai **Chibi Chan**. Gambar ada di `assets/img/maskot/` (WebP tanpa kompresi rusak, latar sudah dihapus). Art maskot tidak boleh diubah atau diperbesar.
- `assets/js/maskot.js` (gelembung bicara, reaksi latihan, streak) dan `assets/css/maskot.css`.
- **Beranda:** Chibi menyapa di area peta (peta Jepang dan pesawat tetap tampil), plus pesan streak hari belajar di kotak progres.
- **Latihan (mode belajar):** Miya atau Chibi bereaksi setiap jawaban benar/salah dan saat latihan selesai. Mode ujian tidak diberi reaksi.
- **Materi:** section dengan `"tag": "maskot"` tampil sebagai gelembung tips maskot (maskot dipilih otomatis dari jenis modul, atau isi `"who": "miya"` / `"chibi"`). Halaman materi Premium juga diberi pesan maskot.
- **Cek Jalur:** Chibi membuka kuis, menanyakan setiap pertanyaan, dan menyampaikan saran di hasil akhir.

## Perubahan v0.8.0

- Tombol **Dukung Kami** di bilah atas dan di halaman Dukung Kami (`#dukung`) tersambung ke produk dukungan di Lynk (`donate.lynkUrl` di `assets/js/config.js`). Tautan lama `#donasi` diarahkan ke `#dukung`.
- Romaji otomatis (`assets/js/romaji.js`) di materi dan soal Level 2. Soal yang menguji cara baca kanji tetap tanpa romaji agar tidak membocorkan jawaban.
- Lupa kata sandi: halaman `#reset` untuk membuat sandi baru, pesan jelas bila tautan kedaluwarsa. Perlu pengaturan email dan URL di Supabase (lihat PANDUAN pemasangan).
- Bank Latihan Exam Center: soal dibuat dari kosakata dan kalimat semua modul yang terbuka, ditambah `data/bank.json` (percakapan orisinal). Jumlah soal per level, bidang, dan tipe dihitung nyata; pilihan tanpa soal dinonaktifkan.
- Flashcard tambahan: `data/flashcards.json` (10 dek, 220 kartu dengan contoh kalimat).
- Level 3 (JLPT N5) punya bagian **Bab 1–25: Pola Kalimat N5 (Premium)** (`bonus` di `data/levels.json`). Isinya ada di database Supabase, bukan di folder ini. ID modulnya tetap `lv2-bab01` dst. supaya progres dan akses Premium tidak berubah. Bagian ini tidak dihitung dalam progres Level 3 dan tetap diberi romaji.
- Level 4 (JLPT N4) punya bagian **Bab 26–50: Pola Kalimat N4 (Premium)** dengan ID `lv4-bab26`, `lv4-bab31`, `lv4-bab36`, `lv4-bab41`, `lv4-bab46`. Isinya juga hanya ada di database Supabase (tabel `premium_modules`, level `lv4`), ditampilkan dengan format kartu yang sama seperti Bab 1–25 dan diberi romaji otomatis.

## Status pengembangan (v0.6.0)

- [x] Roadmap 8 level + cabang jalur + trek spesialisasi, progres per level & keseluruhan
- [x] Target belajar, hari belajar, catatan pribadi, ekspor/impor
- [x] Bank latihan 5 tipe soal, simulasi berwaktu, evaluasi per level
- [x] Career Readiness 7 area
- [~] Materi N5 & N4/JFT-Basic: paket awal — perlu ditambah
- [~] Spesialisasi: konstruksi & manufaktur (4 modul masing-masing); nama ujian keterampilan belum diverifikasi
- [ ] Audio rekaman asli (sekarang suara sintetis perangkat)
- [x] Akun Supabase, kode aktivasi, kunci materi premium di database, sinkron progres
- [~] Panel admin di website: tersedia untuk konten IM Japan (`#im-admin`); materi lain masih lewat SQL Editor
- [x] Jalur IM Japan: panduan, roadmap, latihan seleksi, FREE/PREMIUM

## Menambah lowongan (Japan Career)

Lowongan TIDAK lagi ditulis di file JSON. Datanya ada di Supabase (tabel `jobs`) supaya aturan akses Premium 72 jam dijaga database.

1. Masuk dengan akun admin → menu **Kelola Lowongan** (`#kelola-lowongan`).
2. **+ Tambah lowongan**, isi hanya yang tertulis di sumber lowongan (kolom kosong tampil "Belum tersedia").
3. **Terbitkan sekarang** (atau isi jadwal terbit). Premium bisa membuka sejak terbit, akun gratis 72 jam kemudian.

Rincian aturan, alur admin WhatsApp, dan cara menerapkan SQL: `docs/JAPAN-CAREER.md`.

## Dukung Kami

Atur di `assets/js/config.js` → `donate`: `lynkUrl` (produk "Dukung Kami" di Lynk), pesan, daftar tautan (`links`), dan gambar QRIS opsional (`qris: 'assets/img/qris.png'`, unggah gambarnya ke folder itu). Kosongkan `links` dan `qris` untuk menyembunyikan semua tombol dukungan.

## Lisensi pihak ketiga

- `data/strokes.json` — data urutan goresan diadaptasi dari [KanjiVG](https://kanjivg.tagaini.net) © Ulrich Apel, lisensi [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Boleh dipakai komersial dengan mencantumkan sumber; file ini (dan turunannya) harus tetap berlisensi sama. Keterangan sumber sudah tampil di bawah tabel urutan menulis — jangan dihapus.
- `assets/vendor/supabase-2.119.2.js` — supabase-js, lisensi MIT.

## Jalur IM Japan (v0.6.0)

Halaman `#im` (menu **IM Japan · Panduan**). Isi:

- **Gratis (data/imjapan.json):** info program, syarat, dokumen, alur seleksi, biaya & fasilitas, FAQ, roadmap 5 fase / 34 langkah dengan checklist & status, info seleksi, cerita alumni, perubahan sistem 2027, contoh soal matematika, panduan & catatan latihan fisik, contoh pertanyaan wawancara, pengenalan bahasa Jepang.
- **Premium (database Supabase, `premium_modules` level `im`):** kurikulum 12 minggu, bank soal + pembahasan, simulasi 50 soal/30 menit, simulasi gabungan, modul bahasa IM, wawancara lengkap, program fisik 8 minggu, evaluasi, materi lanjutan, tracker lanjutan.
- **Label:** `INFORMASI RESMI` · `PENGALAMAN ALUMNI` · `TIPS NICHIYOUBI` · `BELUM TERKONFIRMASI`. Badge `FREE` (hijau) / `PREMIUM` (emas).
- **Admin:** `#im-admin` (muncul di menu hanya untuk akun di tabel `site_admins`). Setup SQL & panduan ada di folder rahasia `nichiyoubi-admin/im-japan/`.
- **Pembelian:** dimatikan (`config.js` → `imPremium.purchaseEnabled: false`), harga belum ditentukan.

Tanpa SQL IM Japan dijalankan, semua halaman gratis tetap berjalan; modul Premium tampil sebagai preview terkunci.

> Catatan keamanan: judul produk dukungan di Lynk sengaja **tidak** memuat kata "NICHIYOUBI", supaya webhook tidak pernah menganggapnya pembelian Premium.
