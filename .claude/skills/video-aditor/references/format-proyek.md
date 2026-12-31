# Format project.json

Semua waktu dalam detik **video jadi**. Adegan harus menyambung (`to` = `from` berikutnya).

```json
{ "fps": 30, "capY": 1390, "capChars": 24,
  "images": {"nama": "img/file.png"},
  "speech": [{"audio": "clips/wajah.mov", "transcript": "hook.json", "at": 0, "in": 0, "out": 4.45, "fixes": {"5": "modal"}}],
  "music": {"bpm": 92, "db": -15, "moods": [{"from": 0, "mood": "tense"}]},
  "clips": {"tokyo": {"file": "clips/tokyo.mp4", "in": 0, "dur": 6, "focus": 0.5, "credit": "...", "source": {}}},
  "scenes": [], "sfx": [{"name": "whoosh", "at": 4.5, "gain": 1}] }
```

- `speech`: `at` = posisi di video, `in`/`out` = potongan dari file. Potong jeda dengan memecah jadi beberapa entri. `fixes`: nomor kata di transkrip -> ejaan benar; `""` = gabung ke kata sebelumnya.
- `clips`: `focus` 0-1 = posisi potong kiri-kanan untuk footage mendatar. `grade: false` = warna asli. `crop` = filter crop ffmpeg (mis. membuang teks di footage). `size: [1080, 620]` untuk klip di jendela atas adegan `paths`.
- `music`: `off: true`, atau `file` untuk lagu sendiri. `sfx`: whoosh, tick, pop, stamp, hit, warn, pen, key.
- Semua adegan: `enter` `cut` | `slide` | `fade`, `capY`, `noCaption`.

| type | Kapan | Isi |
|---|---|---|
| `hook` | pembuka berwajah, tepat satu | `clip`, `in`, `punch:[{at,z,until}]`, `fx`, `fy` |
| `footage` | footage penuh | `clip`, `in`, `credit`, `speed`, `pull`, `big:{text[],at,y,size,strike,strikeAt}` |
| `checklist` | 3 poin yang disebut | `glyph` (satu kanji), `items:[{text,sub,at}]` |
| `route` | memilih jalur, perjalanan | `at`, `pickAt`, `routes`, `pick` |
| `receipt` | biaya | `title`, `rows[]`, `note`, `noteAt` |
| `verify` | legalitas, hal yang dicek | `kicker`, `title`, `rows[]`, `stamp`, `stampAt`, `source` |
| `strokes` | bahasa Jepang | `chars` dari `data/strokes.json` (3-4 huruf), `done`, `source` (kredit KanjiVG wajib) |
| `paths` | daftar 3-4 pilihan + footage di atas | `intro:{clip,credit}`, `items:[{name,jp,status,color,sub,at,clip,credit}]`, `source` |
| `compare` | perbandingan syarat | `title`, `rows:[[nama,syarat]]`, `step`, `source` |
| `chat` | contoh modus penipuan | `name`, `label` (wajib "Ilustrasi..."), `items:[{text,at,red}]`, `warn`, `warnSub`, `warnAt`, `warnY` |
| `phone` | tampilan aplikasi asli | `url`, `typeAt`, `typeDur`, `shots:[{img,at,scroll:[{at,y,dur}]}]` (`y` dalam piksel gambar) |
| `endcard` | penutup | `clip`, `credit`, `logo`, `lines[]`, `at`, `url`, `urlAt`, `note` |

Jenis baru: tambahkan fungsi di `S` pada `assets/stage.html`. Fungsinya harus murni dari waktu `t` (tanpa animasi CSS atau
acak), karena frame dirender paralel dan tidak berurutan.
