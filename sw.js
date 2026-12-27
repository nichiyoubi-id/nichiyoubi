/* NICHIYOUBI service worker — cache aplikasi agar bisa dibuka offline.
   Data JSON: network-first (selalu coba versi terbaru), fallback ke cache. */
const CACHE = 'nichiyoubi-v0.9.0-23';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'assets/css/style.css', 'assets/css/theme-4a.css', 'assets/css/maskot.css', 'assets/js/config.js', 'assets/js/update.js', 'assets/vendor/supabase-2.119.2.js', 'assets/js/store.js', 'assets/js/auth.js', 'assets/js/core.js', 'assets/js/maskot.js', 'assets/js/romaji.js', 'assets/js/engine.js', 'assets/js/app.js', 'assets/js/tabbar.js', 'assets/js/imjapan.js', 'assets/js/jalur.js', 'assets/js/jobs.js', 'assets/js/saran.js', 'assets/css/jobs.css',
  'assets/icons/icon-192-v2.png', 'assets/icons/icon-512-v2.png', 'assets/icons/apple-touch-icon-v2.png', 'assets/icons/maskable-512-v2.png', 'assets/img/maskot/chibi-traveler.webp', 'assets/img/maskot/chibi-guru.webp', 'assets/img/maskot/miya-kimono.webp', 'assets/img/maskot/miya-sekolah.webp',
  'data/config.json', 'data/levels.json', 'data/curriculum.json', 'data/sources.json', 'data/regulations.json', 'data/fields.json', 'data/news.json', 'data/readiness.json', 'data/catalog.json', 'data/strokes.json', 'data/imjapan.json', 'data/flashcards.json', 'data/bank.json',
  'data/lessons/level0.json', 'data/modules/lv1.json', 'data/modules/bahasa.json', 'data/modules/karier.json', 'data/modules/makanan.json', 'data/modules/bandara.json', 'data/modules/ssw.json'];
/* Wajib ada: halaman, CSS, JS. Kalau salah satu gagal, versi ini batal dan versi lama tetap dipakai utuh.
   Sisanya (gambar, ikon, data JSON) boleh gagal: dipakai salinan lama, dan diambil lagi saat dibutuhkan. */
const CORE = u => !/\.(json|webp|png|webmanifest)$/.test(u);
/* 'no-cache' = selalu ditanyakan ke server, tetapi berkas yang tidak berubah tidak diunduh ulang.
   Unduhan yang terputus jadi bisa lanjut, dan pembaruan lebih ringan di sinyal lambat. */
async function ambil(u) {
  for (let i = 0; ; i++) { await new Promise(k => setTimeout(k, 3000)); if (/bank\.json/.test(u)) { if (i > 1) throw new Error('uji'); continue; }
    try { const r = await fetch(new Request(u, { cache: 'no-cache' })); if (r.ok) return r; throw new Error(u + ' ' + r.status); }
    catch (e) { if (i >= 2) throw e; await new Promise(k => setTimeout(k, 1000 * (i + 1))); }
  }
}
async function pasang() {
  const c = await caches.open(CACHE), antre = SHELL.slice().sort((a, b) => CORE(b) - CORE(a));
  const kerja = async () => {
    for (let u; (u = antre.shift());) {
      try { await c.put(u, await ambil(u)); }
      catch (e) { if (CORE(u)) { antre.length = 0; throw e; } const lama = await caches.match(u); if (lama) await c.put(u, lama); }
    }
  };
  await Promise.all([kerja(), kerja(), kerja(), kerja()]);
}
/* Langsung aktif setelah terunduh. Halaman yang sedang terbuka tidak dimuat ulang dari sini; lihat assets/js/update.js */
self.addEventListener('install', e => { e.waitUntil(pasang().then(() => self.skipWaiting())); });
self.addEventListener('message', e => { if (e.data && e.data.type === 'versi' && e.ports[0]) e.ports[0].postMessage(CACHE); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
/* hanya dari cache versi ini, supaya berkas dua versi tidak tercampur */
const cari = q => caches.open(CACHE).then(c => c.match(q, { ignoreSearch: true }));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.endsWith('.json') || u.pathname.endsWith('config.js')) {
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); if (r.ok) caches.open(CACHE).then(x => x.put(e.request, c)); return r; }).catch(() => cari(e.request)));
  } else if (u.pathname.includes('/assets/img/maskot/k/') || u.pathname.includes('/assets/img/ssw/')) {
    /* gambar kostum maskot: tidak ikut dipasang di awal (ukurannya besar), disimpan saat pertama tampil */
    e.respondWith(cari(e.request).then(r => r || fetch(e.request).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return res; })));
  } else {
    e.respondWith(cari(e.request).then(r => r || fetch(e.request)));
  }
});
