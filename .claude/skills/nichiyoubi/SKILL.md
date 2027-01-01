---
name: nichiyoubi
description: Edit video bicara-ke-kamera menjadi video pendek vertikal 1080x1920 bergaya berita-edukasi untuk NichiYoubi - jeda dipotong otomatis, lalu tiga tata letak bergantian (layar bagi dengan bukti di atas dan wajah di bawah, wajah penuh dengan judul atau kartu di atas kepala, grafis penuh seperti HP, laptop, footage, chat, ajakan), subtitle pil gelap, stabilo kuning mengikuti ucapan, sumber tercantum, suara -14 LUFS. Gabungan skill nichiyoubi dokumenter dan nichiyoubi video editor. Pakai setiap kali pengguna memberi video mentah untuk diedit dan menyebut "nichiyoubi", "/nichiyoubi", "edit video NichiYoubi", "pakai skill nichiyoubi", "gaya referensi", "ini video bahan yang harus diedit", atau minta video soal belajar bahasa Jepang, Tokutei Ginou, Ikusei Shuro, IM Japan, atau kerja di Jepang, dan untuk merevisi hasilnya. Skill ini pilihan utama; skill nichiyoubi lama hanya dipakai bila pengguna menyebut namanya.
---

# NichiYoubi

Masukan: satu video orang bicara ke kamera (boleh mentah, berjeda). Naskah, foto, footage, dan screenshot opsional.
Hasil: `video-output/<nama>/output.mp4`, 1080x1920, 30 atau 60fps mengikuti rekaman.

`SKILL` = folder berkas ini. `NY` = `node "SKILL/scripts/ny.mjs"`, dijalankan dari folder proyek pengguna. `NY` tanpa perintah menampilkan bantuan.

Sebelum menulis adegan pertama, baca [references/gaya.md](references/gaya.md) (rasa dan irama) dan [references/adegan.md](references/adegan.md) (format). Contoh jadi: [contoh/scenes.contoh.json](contoh/scenes.contoh.json).

## Kapan memakai skill lama

- Wajah hanya di hook, sisanya voice-over dari berkas suara terpisah: skill dokumenter.
- Layar terbagi dari awal sampai akhir tanpa pergantian tata letak: `nichiyoubi-video-editor`.

## Alur

**0. Pasang sekali:** `bash "SKILL/scripts/setup.sh"` (ke `~/.nichiyoubi`).

**1. Siapkan:** `NY siapkan video.mp4 --nama judul-pendek`
Memotong jeda, membuat transkrip per kata, melacak wajah, mengindeks situs, dan menulis draf `scenes.json`.
- Take yang diulang atau salah ucap: `--buang 12.3-15.1,40-42` (detik di video asli), lalu jalankan lagi.
- Pengguna sudah memotong sendiri: `--tanpa-potong`.

**2. Baca transkrip.** Betulkan salah dengar di `transcript.json` kolom `w`; subtitle diambil dari sana. Tulis seperti yang diucapkan, jangan diperhalus.

**3. Cocokkan fakta.** Cari setiap angka, tanggal, dan syarat dengan `NY cari <folder> "158"`. Penontonnya mengambil keputusan kerja dari video ini, jadi:
- ucapan berbeda dari situs → laporkan ke pengguna; jangan mengubah ucapannya atau menampilkan angka yang salah dengan huruf besar;
- materi yang disebut ternyata Premium → tampilkan labelnya dan sampaikan ke pengguna.

**4. Tulis ulang `scenes.json`.** Draf mesin hanya titik awal. Untuk setiap kalimat tanyakan: penonton perlu melihat bukti, wajah, atau gambaran besar? Itu menentukan `bagi`, `wajah`, atau `penuh`. Tambatkan waktu ke kata (`"@angka,"`) supaya tetap tepat saat transkrip berubah.
Butuh footage: [references/footage.md](references/footage.md).

**5. Lihat:** `NY intip <folder>`, buka `intip.jpg`. Periksa: kata yang distabilo sama dengan yang diucapkan, judul tidak menutupi wajah, tidak ada teks terpotong, subtitle tidak menimpa tulisan penting. Detik tertentu: `--di 3,12.5`.

**6. Render:** `NY render <folder>` (`--draf` untuk pratinjau). Harus tertulis "Lulus pemeriksaan", lalu buka `lembar.jpg`. Render sekitar 5 detik per detik video; jalankan di latar belakang bila videonya lebih dari satu menit.

**7. Serahkan** MP4-nya, dengan: bagian yang ditafsirkan sendiri, perbedaan fakta, materi Premium yang tampil, dan isi `kredit.txt` untuk caption bila ada.

**Revisi:** ubah `scenes.json` atau `transcript.json`, lalu ulangi langkah 5 dan 6. Hasil lama disimpan sebagai `output_v1.mp4`, dan seterusnya.

## Permintaan yang sering muncul

| Permintaan | Jawaban |
|---|---|
| "Wajahnya terlalu dekat / kejauhan" | `NY bingkai <folder> --kepala 0.36` (jauh) sampai `0.60` (dekat); bawaan 0.42 |
| "Bikin lebih HD / 4K / jernih" | `NY jernih <folder>` lalu `NY render <folder> --4k`. Lihat "Ketajaman" |
| "Kasih musik" | `"musik": { "file": "lagu.mp3", "db": -18 }` di akar `scenes.json` (berkas di folder kerja; `-14` lebih keras, `-24` lebih pelan). Bawaannya tanpa musik karena referensinya begitu. Pakai musik yang haknya jelas |
| "Efek suaranya hilangkan" | `"efek": false` |
| "Jedanya masih lama / terlalu rapat" | `siapkan` lagi dengan `--jeda 0.35` atau `0.8` |

## Ketajaman

Yang paling menentukan adalah rekaman asli, bukan ukuran hasil. `siapkan` mencetak ukuran rekaman: 720x1280 hampir selalu berarti video sudah dikecilkan saat dikirim lewat aplikasi chat atau galeri. Beri tahu pengguna dan minta berkas aslinya; itu jauh lebih baik daripada penjernihan.

Cara yang terbukti berhasil: aplikasi chat mengecilkan video yang dipilih dari Foto, jadi minta pengguna menyimpan ke aplikasi File, mengunggahnya ke Google Drive (boleh di-zip), lalu membuka akses link sementara. Cari ID-nya lewat penghubung Drive, unduh dengan `curl -L "https://drive.usercontent.google.com/download?id=<ID>&export=download&confirm=t"` (host itu harus diizinkan; penghubung Drive sendiri hanya sampai 10 MB), periksa ukurannya dengan ffprobe, lalu ingatkan pengguna menutup aksesnya lagi. Untuk mengganti rekaman dengan versi lebih tajam, `siapkan` dengan nama baru lalu salin `scenes.json`; waktu `@kata` tetap cocok.

Rekaman 60fps untuk TikTok dan Instagram: `siapkan ... --fps 30` memberi setiap gambar jatah data dua kali lipat sehingga lebih tahan kompresi.

Kalau hanya ada versi kecil: `NY jernih <folder> --contoh 5` untuk mencoba 2 detik, lalu tanpa `--contoh` untuk semuanya (sekitar 3 detik per frame di 4 inti CPU, jadi jalankan di latar belakang). Memperjelas tepi mata, rambut, dan garis wajah; tidak mengarang pori atau mengubah ciri wajah. Jangan naikkan `--kuat` di atas 0.8: kulit mulai seperti plastik.

`--4k` menghasilkan `output-4k.mp4` untuk arsip dan YouTube, serta `output.mp4` 1080p untuk TikTok dan Instagram, yang umumnya menayangkan paling tinggi 1080p. Ingatkan pengguna menyalakan unggahan HD di aplikasinya dan mengirim berkas tanpa lewat WhatsApp.

## Batasan

- **Situs:** dipakai kode repo NichiYoubi bila dijalankan di dalamnya; selain itu situs online (`--online`). Online tanpa login, modul terkunci.
- **Premium:** begitu ucapan menyebut materi Premium, minta 2-4 screenshot dari HP pengguna sebelum render; cuplikan isi jauh lebih meyakinkan daripada halaman bergembok. Potong bilah status, sambung screenshot yang bertumpuk menjadi satu gambar panjang, lalu pakai `layar` `image` dengan `kepala` supaya bisa digulir dan distabilo (`box`). Soal latihan cocok jadi `kartu` yang pilihannya terpotong sebelum jawaban benar. Di komputer pengguna sendiri ada `NY login`, lalu `"login": true` pada `layar`. Jangan meminta kata sandi. Video ini publik: tampilkan judul atau satu contoh, bukan isi modul atau kunci jawaban, dan pastikan nama serta email akun tidak terlihat.
- **Ilustrasi harus berlabel.** Chat dan polling buatan otomatis diberi tanda "Ilustrasi"; jangan dihapus, dan jangan membuat kutipan atau tangkapan layar palsu atas nama orang atau lembaga nyata.
- Jangan commit `video-output/`; repo NichiYoubi dipublikasikan sebagai situs.
- Host yang dibutuhkan: `huggingface.co`, `us.aws.cdn.hf.co` (model suara), `commons.wikimedia.org`, `upload.wikimedia.org` (footage), `nichiyoubi.my.id` (mode online). Bila model suara diblokir, waktu per kata hanya taksiran.
- Remotion gratis untuk perorangan dan tim sampai 3 orang (remotion.dev/license).
