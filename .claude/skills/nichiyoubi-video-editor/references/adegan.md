# Format scenes.json

```json
{ "brand": "nichiyoubi.my.id", "captionMax": 24,
  "scenes": [ { "id": "syarat", "start": "@Nah, tinggi", "label": "Tinggi & Berat Minimal",
    "screen": { "type": "site", "route": "im-info" },
    "moves": [ { "at": "@158", "do": "highlight", "to": "teks:Tinggi badan minimal 158 cm", "for": 4 } ] } ] }
```

Adegan berakhir saat adegan berikutnya mulai. Adegan pertama selalu mulai di 0.
Dua adegan berurutan di halaman yang sama menyambung tanpa ganti HP.

## Waktu (`start`, `at`)

| Tulis | Arti |
|---|---|
| `12.4` | detik ke-12,4 |
| `"@158 cm"` | saat kata itu diucapkan (dicari mulai dari awal adegan) |
| `"@158 cm-0.3"` | 0,3 detik sebelumnya |
| `"@IM Japan#2"` | kemunculan kedua |

`for` = lama tampil dalam detik.

## `screen`

| type | Isi |
|---|---|
| `site` | `route` = bagian setelah `#` di alamat. `actions: [{"click":"teks:..."}]` dijalankan sebelum dipotret (misalnya membuka lipatan). `login: true` untuk halaman Premium |
| `image` | `src` relatif ke folder kerja. Screenshot HP memanjang paling bagus |
| `video` | rekaman layar: `src`, `from` (detik mulai), `fit` (`cover` atau `contain`) |
| `ui` | `component` + `props`, lihat bawah |

## `moves`

| do | Kolom | Efek |
|---|---|---|
| `scroll` | `to` | gulir halus ke elemen |
| `zoom` | `to`, `scale` (1,1 sampai 1,45) | kamera mendekat |
| `highlight` | `to`, `for` | kotak cyan, sisanya meredup |
| `click` | `to`, `nyata` | kursor datang dan mengetuk. `nyata: true` = benar-benar diklik dan layar berubah (tidak untuk akun login) |
| `popup` | `value`, `title`, `note`, `tone`, `side`, `for` | kartu angka atau info |
| `badge` | `text`, `tone`, `for` | stiker miring kanan atas |
| `reset` | | kembali ke atas halaman |

`to`: `"teks:potongan teks di halaman"` atau `"css:.phead"`. Untuk layar `image`, ganti `to` dengan `box: [x, y, lebar, tinggi]` dalam piksel gambar.
`tone`: `cyan`, `hijau`, `merah`, `kuning`. `side`: `kiri`, `tengah`, `kanan`.

## Komponen `ui`

Semua menerima `title`, serta `jp` dan `sub` bila perlu. `at` di dalam `items` juga bisa memakai `"@kata"`.

| component | props |
|---|---|
| `Checklist` | `items: [{text, note, ok, at}]` (`ok: false` = silang merah) |
| `Langkah` | `items: [{text, note, at}]` bernomor |
| `Banding` | `kiri` dan `kanan`: `{title, value, items: [], tone, at}` |
| `Angka` | `value`, `unit`, `note`, `at` |
| `Istilah` | `jp`, `kana`, `romaji`, `arti`, `at` |
| `Ajakan` | `komentar: {text, at}`, `tombol: [{text, note, at}]`, `maskot: "chibi-guru"` |

Paling banyak 4 item supaya tidak tertutup subtitle. Komponen baru: tambahkan di `remotion/src/ui.tsx` lalu daftarkan di `KOMPONEN`.

## Halaman yang sering dipakai

| Materi | route |
|---|---|
| Perbandingan jalur | `jalur`, `cek-jalur` |
| IM Japan: syarat, dokumen, biaya, uang saku | `im-info` |
| IM Japan: tahapan | `im-roadmap`, `im-step-...` |
| Perubahan 2027 | `im-2027`, `ikusei` |
| Tokutei Ginou | `ssw` |
| Magang swasta | `magang-so` |
| Bahasa Jepang | `belajar`, `level-lv2` sampai `level-lv4`, `mod-...` |
| Lowongan | `karier` |
| Kesiapan | `kesiapan` |

Lainnya: `NYV cari <folder> "kata kunci"`.
