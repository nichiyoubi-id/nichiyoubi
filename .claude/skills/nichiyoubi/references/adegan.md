# Format scenes.json

```json
{ "scenes": [ { "id": "hook", "start": 0, "tata": "wajah", "tempel": [] } ] }
```

Kolom akar opsional: `efek: false`, `musik: {file, db}`, `captionMax` (bawaan 24 huruf).

## Adegan

| Kolom | Isi |
|---|---|
| `start` | adegan pertama 0; lainnya `"@kata"`. Adegan berakhir saat adegan berikutnya mulai |
| `tata` | `bagi`, `wajah`, `penuh` |
| `topik` | kiri atas, paling banyak 38 huruf |
| `sumber` | kanan atas; otomatis untuk situs dan footage |
| `layar` | wajib untuk `bagi` dan `penuh`, tidak dipakai di `wajah` |
| `gerak` | gerakan pada layar |
| `tempel` | grafis di atas gambar |
| `zoom` | `wajah` saja, misalnya 1.04 supaya dua adegan wajah berurutan terasa berbeda |

**Waktu:** angka detik, `"@frasa"`, atau `"@frasa-0.3"`. Frasa dicari maju dari awal adegan, jadi kata yang sama boleh muncul berkali-kali. Tanda baca diabaikan; bila kata terlalu umum, tulis dua atau tiga kata.

## `layar`

| type | Kolom | Tampil sebagai |
|---|---|---|
| `site` | `route`, `login`, `actions: [{click}]` | halaman asli di HP |
| `dokumen` | `route`, atau `src` + `sumber`, atau `teks` (`[[stabilo]]`) + `judul` + `sumber` | halaman memenuhi layar, sedikit miring |
| `laptop` | `route` atau `src`, `judul` | laptop; hanya bagian atas halaman |
| `footage` | `klip`, atau `src` + `credit` / `milik: "sendiri"`; `in`, `focus` 0-1, `gelap` 0-1 | video atau foto penuh |
| `duo` | `kiri`, `kanan`: isi seperti `footage`, plus `nama` | dua gambar berdampingan |
| `chat` | `nama`, `items: [{dari: "saya"/"dia", t, at, bahaya}]` | percakapan, otomatis berlabel Ilustrasi |
| `korsel` | `kartu: [{judul, klip/src, at}]`, `akun` | kartu yang bergeser |
| `ajakan` | `judul`, `sub`, `qr`, `tombol` | penutup dengan kode QR |
| `image`, `video` | `src`; gambar juga `kepala` (tinggi bilah atas situs dalam piksel, tetap menempel saat digulir) dan `latar` (warna bawah halaman) | screenshot atau rekaman layar di HP |
| `ui` | `component`, `props` | komponen tiruan di HP |

Teks di dalam lipatan halaman harus dibuka dulu: `"actions": [{ "click": "teks:Judul lipatan" }]`.

Komponen `ui` (semua menerima `title`, `sub`; paling banyak 4 item):

| component | props |
|---|---|
| `Checklist` | `items: [{text, note, ok, at}]`, `ok: false` = silang |
| `Langkah` | `items: [{text, note, at}]` bernomor |
| `Banding` | `kiri`, `kanan`: `{title, value, items: [teks], tone, at}` |
| `Angka` | `value`, `unit`, `note`, `at` |
| `Istilah` | `jp`, `kana`, `romaji`, `arti`, `at` |
| `Ajakan` | `komentar: {text, at}`, `tombol: [{text, note, at}]`, `maskot: "chibi-guru"` |

## `gerak`

`{ "at": "@kata", "do": "...", "to": "teks:potongan teks halaman" }`. `to` juga menerima `"css:.kelas"`; untuk gambar pakai `"box": [x, y, lebar, tinggi]` dalam piksel gambar.

| do | Efek |
|---|---|
| `stabilo` | marker kuning menyapu teks; `dur` mengatur lamanya. Layar bergulir sendiri bila teks belum terlihat |
| `scroll` | bergulir ke teks |
| `zoom` | mendekat, `scale` sampai 1.5 |
| `sorot` | bingkai sorot, `for` detik |
| `klik` | kursor atau jari mengetuk. `"nyata": true` = halaman benar-benar berubah (tidak untuk akun login) |
| `popup` | kartu `value`, `title`, `note`, `tone`, `for` |
| `reset` | kembali ke atas |

`tone`: `cyan`, `hijau`, `merah`, `kuning`.

## `tempel`

| jenis | Kolom |
|---|---|
| `judul` | `baris: [{t, at, aksen, besar}]`, paling banyak 3; baris lebih dari 20 huruf mengecil |
| `kartu` | gambar: `klip`/`src` + `tag`; polling: `tanya` + `opsi: [{t, at}]`; angka: `angka` + `ket` + `tag` |
| `kutipan` | `teks` dengan `[[bagian stabilo]]`, `at`, `stabilo` (kapan marker mulai) |
| `nama` | `nama`, `peran`, `sisi: "kanan"` |
| `daftar` | `items: [{t, at}]`, paling pas di atas footage dengan `gelap: 0.55` |

`for` = lama tampil; tanpa itu bertahan sampai adegan selesai. Di tata `wajah`, grafis naik ke atas kepala; bila ruangnya sempit, otomatis pindah ke dada.

## Halaman yang sering dipakai

| Materi | route |
|---|---|
| Urutan belajar | `roadmap` |
| Bahasa Jepang | `belajar`, `level-lv2` (dasar), `level-lv3` (N5), `level-lv4` (N4) |
| Perbandingan jalur | `jalur`, `cek-jalur` |
| Tokutei Ginou | `ssw` |
| Ikusei Shuro, perubahan 2027 | `ikusei`, `im-2027` |
| IM Japan | `im-info`, `im-roadmap` |
| Magang swasta | `magang-so` |
| Lowongan, kesiapan | `karier`, `kesiapan` |

Lainnya: `NY cari <folder> "kata kunci"`; hasilnya bisa langsung ditempel ke `route` dan `to`.
