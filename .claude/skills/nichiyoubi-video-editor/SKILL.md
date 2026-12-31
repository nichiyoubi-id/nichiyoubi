---
name: nichiyoubi-video-editor
description: Edit video talking-head NichiYoubi menjadi video vertikal split-screen 1080x1920. Layar atas berisi mockup HP dengan tampilan asli situs nichiyoubi.my.id yang bergerak sesuai ucapan (scroll, zoom, kotak sorot, klik, popup), layar bawah video asli dengan wajah terpusat, subtitle di garis tengah. Pakai saat pengguna memberi video mentah atau naskah dan minta "edit video NichiYoubi", "split screen", "layar atas web, bawah saya", "video materi IM Japan/Tokutei Ginou/Ikusei Shuro", mengetik /nichiyoubi-video-editor, atau minta revisi video hasil skill ini.
---

# NichiYoubi Video Editor

Masukan: `input.mp4` (wajib), `script.txt` (opsional), screenshot atau rekaman layar (opsional).
Hasil: `video-output/<nama>/output.mp4`, 1080x1920, 30 atau 60fps mengikuti rekaman, -14 LUFS.

Di bawah, `SKILL` = folder tempat SKILL.md ini berada, dan `NYV` = `node "SKILL/scripts/nyv.mjs"`. Jalankan dari folder proyek pengguna; hasil masuk ke `video-output/` di sana.

**Sumber tampilan situs**, dipilih otomatis: kode repo NichiYoubi bila skill dijalankan di dalamnya (atau `NYV_SITUS=/path/repo`), selain itu situs online nichiyoubi.my.id. Online tanpa login, halaman `mod-...`, `eval-...`, dan latihan terkunci; panduan jalur, IM Japan, SSW, dan roadmap tetap terbuka. Host yang harus diizinkan: `nichiyoubi.my.id`, `huggingface.co`, `us.aws.cdn.hf.co`.

## Alur

**0. Pasang (sekali per mesin):** `bash "SKILL/scripts/setup.sh"` (terpasang di `~/.nichiyoubi-video`)

**1. Siapkan:** `NYV siapkan input.mp4 --nama judul-pendek [--naskah script.txt]`
Membuat transkrip berwaktu, pelacakan wajah, indeks teks seluruh situs, dan draf `scenes.json`.
`--online` membaca situs online; tanpa itu dipakai kode repo bila tersedia.

**2. Tinjau transkrip.** Baca `transcript.json`. Betulkan nama atau angka yang salah dengar langsung di kolom `w`.

**3. Cocokkan fakta.** Setiap angka, syarat, biaya, dan tanggal yang diucapkan dicari di situs: `NYV cari <folder> "158"`.
Kalau ucapan berbeda dari situs, beri tahu pengguna sebelum render. Jangan menampilkan angka yang tidak ada di ucapan maupun situs.

**4. Tulis ulang `scenes.json`.** Draf otomatis hanya titik awal: halaman yang dipilih mesin bisa meleset, dan popup berisi `TINJAU` memang ditolak saat `cek`.
Format lengkap ada di [references/adegan.md](references/adegan.md); contoh jadi di [contoh/scenes.contoh.json](contoh/scenes.contoh.json). Pegangan:
- Tiap adegan menjawab "layar apa yang membuktikan kalimat ini?". Cari dulu halaman asli; komponen `ui` hanya bila tidak ada halaman yang cocok.
- Adegan 2,5 sampai 8 detik. Ada gerakan baru paling lambat setiap 4 detik.
- Tambatkan waktu ke kata (`"@158 cm"`), bukan ke angka detik.
- Popup untuk angka atau istilah kunci saja, paling banyak 2 per adegan.
- `label` = bab yang sedang dibahas, 2 sampai 4 kata.

**5. Lihat:** `NYV intip <folder>` lalu buka `intip.jpg`. Periksa: teks yang disorot benar, popup tidak menutupi sorotan, wajah utuh, subtitle terbaca. Lihat juga detik tertentu dengan `--di 3,12.5`.

**6. Render:** `NYV render <folder>` (`--draf` untuk pratinjau cepat setengah ukuran). Harus tertulis "Lulus pemeriksaan". Buka `lembar.jpg` sebelum menyerahkan hasil.

**Jarak wajah:** bawaannya kepala sampai dada. "Terlalu dekat" atau "kejauhan": `NYV bingkai <folder> --kepala 0.50` (makin kecil makin jauh; 0.72 = dekat), lalu langkah 5 dan 6. Kalau bidang yang diminta lebih lebar dari rekaman, sisi kiri-kanan disambung dari tepi latar; periksa sambungannya.

**Revisi:** ubah `scenes.json` atau `transcript.json`, lalu ulangi langkah 5 dan 6. Jangan ulangi langkah 1.

## Halaman Premium

Tanpa login hanya materi gratis yang terlihat. Untuk halaman Premium, pengguna menjalankan `NYV login` di komputernya sendiri: jendela Chrome terbuka, pengguna login sendiri, sesi tersimpan di `~/.nichiyoubi-video` (di luar repo). Lalu beri `"login": true` pada `screen`.
- Sesi Chrome harian pengguna tidak bisa dipakai otomatis; Chrome melarangnya. Jangan meminta kata sandi atau kode aktivasi.
- Di cloud tidak ada jendela Chrome. Minta screenshot dan pakai `screen.type: "image"`.
- Video ini publik. Tampilkan judul, daftar bab, atau satu contoh; jangan menampilkan isi modul atau kunci jawaban Premium secara utuh. Pastikan email dan nama akun tidak terlihat.

## Batasan

- Skill ini tidak memotong jeda atau take ulang. Kalau rekaman masih mentah berjeda, potong dulu (misalnya skill `edit-video-mentah`), baru jalankan langkah 1.
- Bagian bawah HP memang melewati garis tengah supaya tulisan situs besar dan terbaca.
- Jangan commit `video-output/`; di repo NichiYoubi folder itu sudah diabaikan git karena repo dipublikasikan sebagai situs.
- Whisper mengunduh model dari `huggingface.co` dan `us.aws.cdn.hf.co`. Kalau diblokir, dipakai sherpa-onnx dan waktu per kata menjadi taksiran (pernah meleset sampai 0,7 detik); izinkan kedua host itu untuk hasil terbaik.
- Remotion gratis untuk perorangan dan tim sampai 3 orang; perusahaan lebih besar perlu lisensi (remotion.dev/license).

## Isi folder

| Berkas | Tugas |
|---|---|
| `scripts/nyv.mjs` | Semua perintah |
| `scripts/kemas.sh` | Kemas skill menjadi plugin |
| `scripts/transcribe.py` | Whisper, kamus istilah, penyelarasan naskah |
| `scripts/face_track.py` | Jendela potong yang mengikuti wajah |
| `scripts/site.mjs` | Indeks situs, tangkapan layar, koordinat elemen |
| `scripts/map_scenes.mjs` | Draf adegan dari kecocokan teks |
| `scripts/build.mjs` | Pemeriksaan `scenes.json`, subtitle, props Remotion |
| `remotion/src/Phone.tsx` | Mockup HP, kamera, sorotan, kursor, popup, label |
| `remotion/src/ui.tsx` | Komponen UI tiruan |
| `remotion/src/Bottom.tsx` | Video bawah dan subtitle |
| `remotion/src/theme.ts` | Warna, font, ukuran |
