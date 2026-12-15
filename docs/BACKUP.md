# Backup mingguan NICHIYOUBI

Setiap **Minggu pukul 02.00 WIB**, GitHub Actions membuat satu file backup terenkripsi
(`nichiyoubi-backup-<tanggal>.tar.gpg`). Laptop tidak perlu menyala.

## Isi backup

| File di dalam backup | Isi |
|---|---|
| `schema.sql` | Struktur database: tabel, fungsi, kebijakan RLS, izin |
| `data.sql` | Semua data aplikasi + akun pengguna (auth) + daftar file Storage |
| `full.dump` | Arsip yang sama dalam format `pg_restore` (untuk memulihkan sebagian tabel) |
| `roles.sql` | Role database buatan sendiri (role bawaan Supabase tidak disertakan) |
| `row_counts.tsv` | Jumlah baris tiap tabel, untuk dicek setelah pemulihan |
| `storage/` | File dari bucket Storage **publik** (mis. foto alumni) + `manifest.tsv` |
| `repo.bundle` | Salinan penuh repo situs dengan seluruh riwayat dan branch |

Tidak termasuk (simpan sendiri di tempat aman, mis. password manager):
- Secret Edge Function (kunci Lynk, token Telegram, dsb.) dan pengaturan Auth di dashboard (template email, SMTP).
- File di bucket **privat** (saat ini situs hanya memakai bucket publik `im-alumni`).

## Di mana file backup disimpan

Sebagai *artifact* workflow GitHub, disimpan **90 hari** (sekitar 13 backup terakhir).
Karena repo publik, artifact bisa diunduh orang yang login GitHub, tetapi isinya
terenkripsi AES-256 dan **tidak bisa dibuka tanpa passphrase**. Log workflow juga tidak
mencetak data, jumlah baris, nama file, atau string koneksi.

## Menyiapkan (sekali saja)

Tambahkan 2 secret di GitHub: repo **nichiyoubi** → **Settings** → **Secrets and variables**
→ **Actions** → **New repository secret**.

1. **`SUPABASE_DB_URL`**
   - Buka dashboard Supabase proyek NICHIYOUBI → tombol **Connect** di bagian atas.
   - Pilih **Session pooler** (bukan *Direct connection*, karena GitHub tidak mendukung IPv6), salin URI-nya.
     Bentuknya: `postgresql://postgres.aavjhgouxzoggjprwfrl:[YOUR-PASSWORD]@aws-0-<region>.pooler.supabase.com:5432/postgres`
   - Ganti `[YOUR-PASSWORD]` dengan password database.
     Lupa password? **Project Settings** → **Database** → **Reset database password**.
2. **`BACKUP_PASSPHRASE`**
   - Kalimat acak panjang, minimal 20 karakter.
   - Simpan di luar laptop (password manager dan/atau kertas di tempat aman).
     **Tanpa passphrase ini, backup tidak bisa dibuka sama sekali.**

Jadwal GitHub hanya berjalan dari branch `main`, jadi backup otomatis mulai aktif setelah
file workflow ini masuk ke `main`.

## Menjalankan manual dan mengunduh

- Jalankan sekarang: tab **Actions** → **Backup mingguan** → **Run workflow**.
- Backup juga berjalan otomatis sekali setiap kali file backup di main berubah.
- Unduh: buka run yang hijau → bagian **Artifacts** → `nichiyoubi-backup-<nomor>`.
- Jika backup gagal, GitHub mengirim email ke pemilik repo.
- GitHub mematikan jadwal di repo publik yang 60 hari tanpa aktivitas (ada email peringatan);
  aktifkan lagi dari tab Actions.

## Memulihkan

Butuh komputer dengan `gpg`, `tar`, dan PostgreSQL client versi 17 (`psql`).

1. Buat proyek Supabase **baru yang kosong**, ambil URI *Session pooler*-nya seperti di atas.
2. Ekstrak zip artifact, lalu:
   ```
   BACKUP_PASSPHRASE='passphrase-kamu' DRY_RUN=1 scripts/backup/restore.sh nichiyoubi-backup-XXXX.tar.gpg
   ```
   Ini hanya membuka dan memeriksa isi backup (sidik sha256), tanpa menyentuh database.
3. Pulihkan ke proyek baru:
   ```
   BACKUP_PASSPHRASE='passphrase-kamu' TARGET_DB_URL='postgresql://...' scripts/backup/restore.sh nichiyoubi-backup-XXXX.tar.gpg
   ```
   Skrip menolak database yang sudah berisi tabel (supaya data lama tidak tertimpa), menjalankan
   semuanya dalam satu transaksi (gagal = tidak ada yang berubah), lalu membandingkan jumlah baris.
4. Unggah ulang isi folder `storage/<bucket>/` lewat dashboard Supabase → **Storage**, bucket dan path yang sama
   (buat bucket dengan nama dan status publik yang sama dulu).
5. Kode situs: `git clone repo.bundle nichiyoubi`.
6. Isi ulang secret Edge Function dan pengaturan Auth, deploy Edge Function dari `supabase/functions/`,
   lalu ganti alamat Supabase di situs ke proyek baru.

Catatan: akun pengguna dipulihkan dari tabel `auth`. Jika versi Auth di proyek baru jauh lebih baru,
pemulihan bisa gagal di tabel `auth`; seluruh transaksi dibatalkan dan bisa diulang setelah menyesuaikan.
