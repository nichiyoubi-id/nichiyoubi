# Footage: mencari, menilai, mencatat

Perintah (`<folder>` = folder kerja video):

```
NY footage <folder> cari "welding factory japan"      cari video
NY footage <folder> judul "File:A.webm|File:B.webm"   cek lisensi beberapa judul
NY footage <folder> intip "File:A.webm"               lembar gambar isi klip
NY footage <folder> ambil pabrik "File:A.webm" --in 12 --dur 6
```

`ambil` menyimpan klip dan kreditnya ke `clips.json`; pakai di `scenes.json` dengan `"klip": "pabrik"`. Bantuan lengkap: `NY footage <folder>`.
Rekaman atau foto milik pengguna tidak perlu lewat sini: pakai `"src"` dan `"milik": "sendiri"`.

## Sumber

| Sumber | Catatan |
|---|---|
| Wikimedia Commons (`footage.py`) | Pilihan utama. Lisensi terbaca otomatis. Perlu host `commons.wikimedia.org` dan `upload.wikimedia.org` diizinkan di lingkungan. |
| Karya pemerintah AS di Commons (Navy, NASA, White House) | Domain publik, sering berisi pabrik, pelabuhan, dan acara resmi di Jepang. |
| Pexels, Pixabay | Menolak akses otomatis (tantangan anti-bot). Jangan diakali. Minta pengguna mengunduh sendiri, lalu isi `source` dengan tautannya. |
| YouTube, siaran berita, akun resmi | Hanya dengan izin atau lisensi CC. Kalau tidak ada, tulis di daftar pengganti beserta tautannya. |

## Batas laju Commons

Alamat IP cloud dipakai bersama, jadi 429 sering muncul. Cek banyak judul sekaligus dengan `judul "A|B|C"`, unduh satu per
satu, dan kalau skrip mencetak `TUNGGU`, kerjakan bagian lain sampai jedanya lewat. Cari judul lewat mesin pencari web
(batasi ke commons.wikimedia.org) untuk menghemat permintaan.

## Menilai klip

Lihat lembar gambar dari `intip` sebelum memakai. Tolak kalau:
- judul atau deskripsinya menyebut Sora, AI, atau CGI (skrip menyaring, tetapi tetap periksa);
- ada teks terbakar yang tidak bisa dipotong, bingkai hitam, atau logo;
- tempat atau tahunnya bertentangan dengan narasi;
- orang yang terekam jadi terkesan pelaku atau korban penipuan. Untuk bagian penipuan pakai grafis, bukan orang nyata.

Untuk video mendatar, pastikan subjek ada di sepertiga tengah atau atur `focus`.

## Kredit

CC BY dan CC BY-SA wajib mencantumkan nama pembuat dan lisensi: tampilkan di layar (`credit`) dan tulis lagi di caption
bersama tautannya. CC BY-SA mensyaratkan karya turunan dibagikan dengan lisensi yang sama; beri tahu pengguna.
Domain publik tidak wajib, tetapi tetap dikreditkan supaya sumbernya jelas. Kredit bukan tanda dukungan pembuatnya.
