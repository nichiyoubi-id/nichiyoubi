# Japan Career — Lowongan Tokutei Ginou

Halaman: `#karier` (daftar), `#job-KODE` (detail), `#kelola-lowongan` (khusus admin).
Kode: `assets/js/jobs.js`, `assets/css/jobs.css`. Database: `supabase/migrations/20261222_03_japan_career_jobs.sql`.

## Peran NichiYoubi

NichiYoubi adalah platform informasi dan fasilitasi komunikasi awal. NichiYoubi **bukan P3MI** dan tidak menyelenggarakan penempatan Pekerja Migran Indonesia.

| Pihak | Tanggung jawab |
| --- | --- |
| NichiYoubi | Platform, informasi lowongan, kurasi informasi, notifikasi, komunikasi awal lewat WhatsApp |
| TSK (登録支援機関) / agen | Menjelaskan informasi pekerjaan dan dukungan sesuai kewenangannya |
| P3MI / pelaksana penempatan berwenang | Proses penempatan sesuai ketentuan Indonesia |
| Kandidat | Berkomunikasi dan mengikuti proses resmi lewat pihak berwenang |

TSK Jepang tidak otomatis punya izin penempatan PMI di Indonesia. Bila jalurnya mengharuskan, catat P3MI yang bertanggung jawab di kolom P3MI lowongan.

Website tidak menyimpan CV, dokumen, foto, KTP/paspor, atau nomor telepon kandidat, dan tidak punya chat internal atau formulir lamaran.

## Siapa melihat apa (dijaga database, bukan JavaScript)

| Pengguna | Daftar lowongan | Detail + tombol Minat Lowongan |
| --- | --- | --- |
| Tamu (belum masuk) | Ringkasan kartu sejak terbit | Harus masuk akun |
| Akun gratis | Ringkasan kartu sejak terbit | 72 jam setelah terbit |
| Premium (termasuk trial) | Sejak terbit | Sejak terbit |
| Admin | Semua, termasuk draf dan terjadwal | Semua |

- `free_access_at` = `published_at` + 72 jam, dihitung database dari waktu terbit, bukan dari waktu pengguna membuka halaman.
- Pengecualian per lowongan: `premium_first = false` (di Kelola Lowongan: "Semua akun sejak terbit") membuat `free_access_at` = `published_at`. Bawaan untuk lowongan baru tetap Premium dulu 72 jam. Lowongan yang sudah terbuka untuk semua akun tidak bisa dikunci lagi.
- Setelah lowongan terbit, waktu terbitnya terkunci (tidak bisa diubah atau dimundurkan). Mengedit isi lowongan tidak mengubahnya.
- Kartu lowongan sama di semua akun (permintaan Andrian, 2 Jan 2027). Selama 72 jam pertama, tamu dan akun gratis melihat kartu lengkap dengan tombol detail terkunci dan sisa waktunya. Isi kartu dikirim `job_teasers()`, yang hanya memuat kolom ringkasan; kolom detail tidak dikirim ke browser sebelum waktunya.
- Lewat batas pendaftaran, atau status Ditutup: lowongan tetap terlihat dengan label, tombol Minat Lowongan nonaktif.
- Kolom detail tidak bisa dibaca tamu sama sekali (hak kolom di database).

## Alur WhatsApp Job Connection

1. Pengguna membuka detail lowongan dan menekan **Minat Lowongan**.
2. WhatsApp admin NichiYoubi terbuka dengan pesan otomatis berisi Kode Job, Posisi, Bidang, Lokasi, dan Jenis Shokai.
3. Nomor WhatsApp diatur di Kelola Lowongan (tabel `job_settings`). Jika kosong, dipakai `adminWa` di `assets/js/config.js`.

### Alur admin di WhatsApp (di luar website)

1. Admin menerima pesan pengguna.
2. Admin menanyakan syarat dasar secara deklaratif lewat chat:
   - Apakah memiliki sertifikat SSW bidang yang sesuai?
   - Apakah memiliki JLPT N4/JFT-Basic jika dipersyaratkan?
   - Apakah berada di Indonesia atau Jepang?
   - Apakah bersedia bekerja di lokasi tersebut?
3. Admin **tidak** meminta dokumen asli atau salinan KTP, paspor, dan sertifikat pada tahap ini.
4. Admin **tidak** membuat keputusan resmi kelayakan kandidat.
5. Jika informasi awal sesuai persyaratan dari perekrut, kandidat dapat ditawari koneksi langsung ke PIC perekrut.
6. Setelah kandidat setuju, admin dapat memfasilitasi grup WhatsApp berisi kandidat, PIC perekrut/TSK, dan admin NichiYoubi.
7. Pihak perekrut mengambil alih pemeriksaan dokumen, penilaian kelayakan, seleksi, dan proses resmi sesuai kewenangannya.

> **Grup WhatsApp bukan pengganti proses penempatan resmi.** Grup hanya tempat perkenalan awal. Kontrak, biaya, dan penempatan wajib melalui pihak yang berwenang.

## Kelola Lowongan (admin)

- **+ Tambah lowongan**: isi hanya yang tertulis di sumber. Kolom kosong tampil "Tidak dicantumkan" di halaman detail.
- **Status**: Draf (tidak tampil), Dibuka, Tutup sementara (`paused`: terlihat, tombol Minat Lowongan nonaktif), Ditutup. Memilih Dibuka tanpa jadwal = terbit sekarang. Jadwal terbit boleh di masa depan, tidak boleh di masa lalu.
- **Terbitkan sekarang**: untuk draf.
- **Verifikasi**: setiap lowongan yang dimasukkan admin otomatis tercatat "Sudah diverifikasi admin NichiYoubi" dengan tanggal = tanggal lowongan dimasukkan. Jadi masukkan hanya lowongan yang sumbernya sudah kamu cek.
- **Sumber, TSK/agen, P3MI**: tidak ditampilkan di website; dijelaskan admin lewat chat WhatsApp. Catatan internalnya disimpan di Mitra perekrut (hanya admin).
- **Status shokai mengikuti domisili kandidat** (ketentuan Andrian, 2 Jan 2027). Nilai `free` tampil sebagai dua status: FREE SHOKAI untuk domisili Jepang dan NO FREE SHOKAI untuk domisili Indonesia. Lowongan dengan domisili `jepang` menampilkan tanda silang "Domisili Indonesia: tidak bisa" sebagai pengganti NO FREE SHOKAI, dan tidak muncul di filter No Free Shokai. Nilai `non_free` = NO FREE SHOKAI untuk semua domisili, wajib mencantumkan rincian biaya shokai.
- **Kategori visa**: Tokutei Ginou, Gijinkoku, Ikusei Shuro. Lowongan yang sumbernya menyebut dua visa (`SSW2_Gijinkoku`) muncul di kedua kategori. Nilai yang boleh: lihat `supabase/migrations/20270102_01_kategori_gijinkoku.sql`.
- **Penanda TSK di kode job**: kode tersimpan `JC-0002-RM`, tampil dan diketik sebagai `JC-0002 (RM)`. Tautan lama tanpa penanda tetap membuka lowongannya.
- **Mitra perekrut**: daftar TSK/agen/P3MI dengan nomor izin dan kontak PIC (kontak hanya terlihat admin).

## Notifikasi (fondasi, pengiriman belum aktif)

Sudah ada:
- Tabel `job_alert_prefs`: bidang yang dipilih anggota di halaman Japan Career ("Kabari saya lowongan baru").
- Tabel `job_alert_log`: mencegah notifikasi ganda.
- Fungsi `job_alert_recipients(job_id)` (khusus server): daftar penerima, dengan waktu kirim `published_at` untuk Premium dan `free_access_at` untuk akun gratis.

Belum ada: pengirimnya. Pilihan yang perlu diputuskan sebelum dibuat:
1. **Email**: Supabase Edge Function terjadwal + layanan email (mis. Resend atau Brevo; ada paket gratis dengan batas harian). Perlu domain pengirim terverifikasi.
2. **Telegram bot**: gratis, tetapi anggota harus menyambungkan akun Telegram.
3. **Web push**: gratis, perlu izin notifikasi di browser; iPhone hanya jika NichiYoubi dipasang ke layar utama.

Tidak ada layanan berbayar yang ditambahkan.

## Menerapkan (hanya setelah disetujui Andrian)

1. Supabase → SQL Editor → New query → tempel `supabase/migrations/20261222_03_japan_career_jobs.sql` → Run.
2. Tempel `supabase/migrations/20261222_04_lowongan_pertama_tg_manufaktur.sql` → Run (lowongan pertama masuk sebagai draf).
3. Cek: `select job_code, status from public.jobs;` → `JC-0001 | draft`.
4. Tayangkan kode website (merge ke `main`). Versi service worker sudah dinaikkan (`sw.js`).
5. Masuk dengan akun admin → Kelola Lowongan → lengkapi data sumber bila ada → **Terbitkan sekarang**.

Urutan penting: jalankan SQL dulu, baru tayangkan website. Jika website tayang lebih dulu, halaman Japan Career menampilkan "Lowongan belum bisa dimuat" sampai SQL dijalankan.

## Pengujian

- `supabase/tests/jobs-rls.test.mjs`: uji aturan database (draf, 72 jam, kolom tamu, waktu terbit terkunci, hak admin, notifikasi) memakai PostgreSQL lokal (PGlite).
  Jalankan: `npm i --prefix /tmp/pglite @electric-sql/pglite` lalu `PGLITE_DIR=/tmp/pglite node supabase/tests/jobs-rls.test.mjs`.
