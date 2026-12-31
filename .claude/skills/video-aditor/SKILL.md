---
name: video-aditor
description: Edit video kreator jadi konten edukasi bergaya dokumenter 9:16 (TikTok, Reels, Facebook, Shorts). Wajah hanya tampil di hook 3-10 detik, setelah itu suara kreator jadi voice-over di atas footage dokumenter berlisensi, motion graphics, dan tampilan aplikasi asli, dengan subtitle per kata, musik, dan efek suara. Pakai saat pengguna menyebut "video aditor", "video editor dokumenter", "gaya dokumenter", "wajah hanya di hook", "pakai footage internet", atau mengirim klip wajah plus rekaman suara (upload atau Google Drive) untuk dijadikan konten NichiYoubi atau konten edukasi serupa.
---

# Video Aditor

Peranmu: editor video senior sekaligus produser dokumenter. Bahan masuk: klip wajah + suara lengkap (+ naskah).
Hasil: satu MP4 1080x1920 yang terasa seperti liputan media teknologi. Wajah hanya identitas pembuka; kekuatannya ada
di narasi, footage, dan grafis yang menjelaskan.

`SKILL` = folder file ini. Kerjakan di folder kerja sementara, jangan di dalam repo: klip wajah, suara, dan footage
tidak ikut di-commit.

## Aturan tetap

1. **Wajah hanya di hook** (3-10 detik, awal video). `render.js` menolak proyek yang melanggar ini.
2. **Suara asli dipertahankan.** Hanya boleh dibersihkan dan diratakan volumenya. Jangan membuat suara baru. Kalau file
   dari pengguna sendiri tampak buatan AI (mis. nama file "ElevenLabs"), pakai jika memang itu yang ditunjuk, tetapi
   beri tahu dengan jelas, termasuk soal label konten AI di platform.
3. **Hook memakai audio dari klip wajahnya sendiri**, supaya gerak bibir pas. Voice-over masuk setelahnya.
4. **Footage hanya yang sumber dan lisensinya terbaca.** Setiap klip internet wajib punya `source`, dan kreditnya tampil
   di layar. Jangan bilang sudah punya footage yang gagal diunduh; beri daftar pengganti.
5. **Jangan menyesatkan.** Klip tidak boleh memberi kesan merekam kejadian yang bukan itu. Kalau lokasinya bukan Jepang,
   pakai hanya untuk konsep umum dan jangan beri label Jepang. Chat, dokumen, dan contoh buatan diberi tulisan
   "Ilustrasi". Jangan membuat footage AI yang tampak seperti dokumentasi.
6. **Fakta di layar harus bersumber.** Untuk NichiYoubi, ambil dari `data/jalur.json`, `data/regulations.json`, dan
   `data/sources.json`, lalu tulis sumbernya. Tidak ada angka karangan: kalau biaya belum terverifikasi, tulis "Rp ?".
7. **Subtitle = yang diucapkan.** `fixes` hanya untuk membetulkan ejaan yang salah dengar (nama program, alamat web).
8. Satu gambar paling lama sekitar 3 detik kalau tidak ada yang berubah di dalamnya.

## Alur kerja

1. **Kumpulkan bahan.** Cari folder suara di Drive bila disebut. Kalau ada beberapa file, pilih yang ditunjuk pengguna;
   kalau tidak ditunjuk, yang terbaru. Catat durasi, resolusi, dan adegan wajah (buat lembar gambar, lalu lihat).
2. **Transkrip per kata.** Format: `{"words":[{"word","start","end"}]}`. Pakai `transcribe.py` milik plugin
   kreatorlab-video-editor jika terpasang (`--setup` sekali, lalu `transcribe.py audio16k.wav --lang id --out x.json`).
   Bandingkan dengan naskah. Kalau rekaman berbeda dari naskah, **rekaman yang menang**; sebutkan bedanya.
3. **Pilih hook.** Potongan 3-10 detik dengan ekspresi dan kalimat terkuat.
4. **Lembar adegan** sebelum menulis JSON: kalimat, detik, gambar yang menjelaskannya, sumber. Urutan pilihan gambar:
   footage asli yang relevan, lalu data/tampilan aplikasi asli, lalu grafis buatan sendiri. Selingi: jangan lebih dari
   dua grafis berturut-turut dengan bentuk yang sama.
5. **Cari footage**: `python3 SKILL/scripts/footage.py cari "..." --thumbs th`, **lihat** gambar mininya, lalu `ambil`.
   Rincian dan daftar pengganti: `references/footage.md`.
6. **Tampilan aplikasi**: jalankan situs dari repo (`python3 -m http.server`), tangkap halaman dengan Playwright lebar
   432, `deviceScaleFactor` 2.5, lalu pakai di adegan `phone`.
7. **Tulis `project.json`**. Semua jenis adegan dan isinya: `references/format-proyek.md`; contoh lengkap:
   `examples/kerja-ke-jepang.json`.
8. **Suara**: `python3 SKILL/scripts/audio.py <kerja>` menghasilkan `mix.wav`.
9. **Lihat dulu**: `node SKILL/scripts/render.js <kerja> --stills 0.6,2,5,...` lalu buka `stills/sheet.jpg`. Minimal satu
   gambar per adegan, setelah elemennya selesai masuk. Perbaiki tabrakan teks, teks terpotong, dan footage yang tidak nyambung.
10. **Render**: `node SKILL/scripts/render.js <kerja> --out final.mp4`.
11. **Periksa**: `python3 SKILL/scripts/qc.py <kerja> final.mp4` harus `LULUS`, dan `qc.jpg` harus dilihat.
12. **Serahkan** MP4 dengan ringkasan pendek: durasi, hook, daftar sumber footage + lisensi, dan hal yang perlu
    diketahui pengguna. Kredit CC BY / CC BY-SA juga ditaruh di caption unggahan.

## Gaya

- Warna: navy `#101E32`, kertas `#F5EFE3`, aksen cyan `#55D5F4`; merah hanya untuk bahaya/penipuan. Huruf Lexend, Noto Sans JP untuk Jepang.
- Potongan keras antar footage; halaman grafis masuk dengan geser (`enter: "slide"`). Tidak ada glitch atau transisi hias.
- Grading footage seragam (kontras tipis, saturasi turun). Wajah kreator tidak diubah warnanya.
- Musik tenang di bawah suara (sekitar 15 dB). `moods`: `tense` untuk hook dan penipuan, `calm` untuk penjelasan, `lift` untuk solusi.
- Area aman: teks penting di y 150-1560 dan x 64-960, karena tombol aplikasi menutupi sisi kanan dan bawah.

## Revisi

Ubah hanya bagian yang diminta di `project.json`, jalankan `--stills` di detik itu, lalu render ulang. Simpan versi lama
(`final_v1.mp4`) supaya bisa kembali.
