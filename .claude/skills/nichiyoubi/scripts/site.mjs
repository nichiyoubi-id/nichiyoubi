/* Menangkap situs NichiYoubi asli: index (semua teks) dan shot (gambar + koordinat elemen). */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import readline from 'node:readline/promises';
import { req, chrome, serve, siteRoot, LIVE, die } from './lib.mjs';

const VP = { width: 390, height: 844 };
export const PROFILE = path.join(os.homedir(), '.nichiyoubi', 'profil-chrome');
const pw = () => req('playwright-core').chromium;

/* live=false: dari folder repo, mode tanpa Supabase (materi gratis terbuka, Premium terkunci).
   live=true : situs online dengan profil Chrome khusus yang sudah login (lihat perintah `login`). */
export async function open({ live = false, dpr = 3 } = {}) {
  const root = siteRoot(), opt = { viewport: VP, deviceScaleFactor: dpr, serviceWorkers: 'block', reducedMotion: 'reduce', locale: 'id-ID', timezoneId: 'Asia/Jakarta' };
  let srv = null, base = LIVE, b = null, ctx;
  if (!live && root) { srv = await serve(root); base = srv.url; }
  if (live && fs.existsSync(PROFILE)) { const e = chrome(); ctx = await pw().launchPersistentContext(PROFILE, { ...opt, headless: true, ...(e ? { executablePath: e } : { channel: 'chrome' }) }); }
  else { const e = chrome(); b = await pw().launch(e ? { executablePath: e } : { channel: 'chrome' }); ctx = await b.newContext(opt); }
  if (srv) await ctx.route('**/assets/js/config.js', async r => { const t = fs.readFileSync(path.join(root, 'assets/js/config.js'), 'utf8'); await r.fulfill({ contentType: 'text/javascript', body: t + "\nwindow.NCY_CONFIG.supabaseUrl='';window.NCY_CONFIG.supabaseAnonKey='';" }); });
  const page = await ctx.newPage();
  await page.goto(base + '#home', { waitUntil: 'load', timeout: 45000 }).catch(e => die(`${base} tidak bisa dibuka: ${e.message.split('\n')[0]}`));
  await page.waitForSelector('#view h1, #view .card', { timeout: 20000 });
  return { page, base, close: async () => { await ctx.close(); await b?.close(); srv?.close(); } };
}
export async function go(page, route) {
  await page.evaluate(r => { if (location.hash === '#' + r) return; location.hash = '#' + r; }, route);
  await page.waitForFunction(() => !/Memuat|Memeriksa akun/.test(document.querySelector('#view .loading')?.textContent || ''), null, { timeout: 20000 });
  await page.waitForTimeout(120);
}
export async function login() {
  fs.mkdirSync(PROFILE, { recursive: true, mode: 0o700 });
  const e = chrome(), c = await pw().launchPersistentContext(PROFILE, { headless: false, viewport: null, ...(e ? { executablePath: e } : { channel: 'chrome' }) });
  await (await c.newPage()).goto(LIVE + '#akun');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  await rl.question('Login di jendela Chrome yang terbuka, lalu tekan Enter di sini... '); rl.close(); await c.close();
  console.log('Sesi tersimpan di', PROFILE);
}

/* Semua halaman yang bisa dicapai dari beranda + potongan teksnya. */
export async function index(out, live) {
  const s = await open({ live, dpr: 1 }), seen = new Set(), q = ['home', 'jalur', 'cek-jalur', 'im', 'im-info', 'im-premium', 'im-roadmap', 'im-step-im-fisik', 'magang-so', 'ssw', 'ikusei', 'roadmap', 'belajar', 'karier', 'kesiapan'], pages = [];
  while (q.length && seen.size < 220) {
    const r = q.shift(); if (seen.has(r) || /^(akun|reset|saran|dukung|kelola|im-admin|catatan)/.test(r)) continue; seen.add(r);
    await go(s.page, r).catch(() => { });
    const d = await s.page.evaluate(() => {
      const B = 'h1,h2,h3,h4,li,p,dt,dd,td,summary,label', v = document.querySelector('#view');
      if (/tidak ditemukan|Masuk dulu, ya/i.test(v.textContent.slice(0, 200))) return null;
      const bl = [...v.querySelectorAll(B)].filter(e => !e.querySelector(B) && e.offsetParent && !e.closest('.foot,.donstrip,.phead .crumb')).map(e => e.innerText.replace(/\s+/g, ' ').trim()).filter(t => t.length > 3 && t.length < 260);
      return { title: v.querySelector('h1')?.innerText.trim() || '', blocks: [...new Set(bl)], links: [...v.querySelectorAll('a[href^="#"]')].map(a => a.getAttribute('href').slice(1)) };
    });
    if (!d || !d.blocks.length) continue;
    pages.push({ route: r, title: d.title, blocks: d.blocks }); q.push(...d.links);
  }
  await s.close(); fs.writeFileSync(out, JSON.stringify(pages)); console.log(`Indeks situs: ${pages.length} halaman (${s.base === LIVE ? 'online' : 'repo lokal'})`); return pages;
}

/* Cari elemen: "teks:..." (potongan teks) atau "css:..." */
const findRect = t => {
  const v = document.querySelector('#view'), N = s => s.replace(/\s+/g, ' ').trim().toLowerCase(); let e;
  if (t.startsWith('css:')) e = document.querySelector(t.slice(4));
  else { const q = N(t.replace(/^teks:/, '')); const c = [...v.querySelectorAll('*')].filter(x => x.offsetParent !== null && N(x.innerText || '').includes(q)); c.sort((a, b) => a.innerText.length - b.innerText.length || (a.contains(b) ? 1 : b.contains(a) ? -1 : 0)); e = c[0]; while (e && e !== v && getComputedStyle(e).display === 'inline') e = e.parentElement; }
  if (!e) return null; const r = e.getBoundingClientRect(); if (!r.width || !r.height) return null;
  const o = { x: r.x, y: r.y + scrollY, w: r.width, h: r.height, lines: [] };
  if (t.startsWith('teks:')) { // kotak per baris dari potongan teks itu saja, untuk stabilo
    const q = N(t.slice(5)).replace(/ /g, ''), nodes = []; let all = ''; const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) { const n = w.currentNode; [...n.data].forEach((c, i) => { if (/\S/.test(c)) { nodes.push([n, i]); all += c.toLowerCase()[0]; } }); }
    const a = all.indexOf(q); if (a >= 0 && q) { const g = document.createRange(), z = nodes[a + q.length - 1]; g.setStart(...nodes[a]); g.setEnd(z[0], z[1] + 1);
      for (const c of g.getClientRects()) { if (c.width < 2) continue; const l = o.lines.at(-1), y = c.y + scrollY; if (l && Math.abs(l.y + l.h / 2 - y - c.height / 2) < c.height * 0.5) { const x1 = Math.max(l.x + l.w, c.right); l.x = Math.min(l.x, c.x); l.w = x1 - l.x; l.h = Math.max(l.h, c.height); } else o.lines.push({ x: c.x, y, w: c.width, h: c.height }); } }
  }
  return o;
};
/* jobs: [{key, route, live, actions:[{click:"teks:.."}], targets:[..], real:[sasaran yang benar-benar diklik]}] */
export async function shots(jobs, dir) {
  fs.mkdirSync(dir, { recursive: true }); const out = {}, bad = [];
  for (const live of [false, true]) {
    const js = jobs.filter(j => !!j.live === live); if (!js.length) continue;
    const s = await open({ live });
    for (const j of js) {
      await s.page.setViewportSize(j.laptop ? { width: 1024, height: 640 } : VP); await go(s.page, j.route);
      for (const a of j.actions || []) {
        const r = await s.page.evaluate(findRect, a.click); if (!r) { bad.push(`${j.route}: tombol "${a.click}" tidak ada`); continue; }
        await s.page.evaluate(y => scrollTo(0, y), Math.max(0, r.y - 300)); const y = await s.page.evaluate(() => scrollY);
        await s.page.mouse.click(r.x + r.w / 2, r.y - y + r.h / 2); await s.page.waitForTimeout(a.wait || 350);
      }
      if (/tidak ditemukan/i.test(await s.page.evaluate(() => document.querySelector('#view').innerText.slice(0, 120)))) { bad.push(`halaman #${j.route} tidak ada`); continue; }
      if (await s.page.evaluate(() => /Masuk dulu, ya/.test(document.querySelector('#view').innerText.slice(0, 200)))) { bad.push(`halaman #${j.route} meminta login; pakai "login": true setelah \`nyv login\`, screenshot, atau halaman lain`); continue; }
      await s.page.evaluate(() => scrollTo(0, 0));
      await s.page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map(i => { i.loading = 'eager'; return i.decode().catch(() => { }); })]));
      if (j.laptop) { const f = `${j.key}.jpg`, rects = {}; for (const t of j.targets) { const r = await s.page.evaluate(findRect, t); if (r && r.y < 620) rects[t] = r; else bad.push(`#${j.route}: "${t}" tidak terlihat di layar laptop (hanya bagian atas halaman)`); } await s.page.screenshot({ path: path.join(dir, f), type: 'jpeg', quality: 92 }); out[j.key] = { src: `shots/${f}`, topH: 0, w: 1024, h: 640, bg: '#F5EFE3', rects }; continue; }
      const head = await s.page.evaluate(() => document.querySelector('header.top').getBoundingClientRect().height);
      const f = `${j.key}.jpg`, h = `${j.key}-top.jpg`;
      // tombol Dukung Kami menabrak logo di lebar 390px; di video cukup logonya
      await s.page.addStyleTag({ content: '.topdon{display:none!important}' }).then(x => x.dispose());
      await s.page.screenshot({ path: path.join(dir, h), type: 'jpeg', quality: 92, clip: { x: 0, y: 0, width: VP.width, height: head } });
      const rects = {}; for (const t of j.targets) { const r = await s.page.evaluate(findRect, t); if (r) rects[t] = r; else bad.push(`#${j.route}: "${t}" tidak ditemukan di halaman`); }
      const full = await s.page.evaluate(() => document.documentElement.scrollHeight), bg = await s.page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      const need = Math.min(full, 5200, Math.max(1100, ...Object.values(rects).map(r => r.y + Math.min(r.h, 700) + 750)));
      for (const [t, r] of Object.entries(rects)) if (r.y > 5000) bad.push(`#${j.route}: "${t}" terlalu jauh di bawah (${Math.round(r.y)}px); pakai halaman yang lebih spesifik`);
      await s.page.evaluate(() => { document.querySelector('header.top').style.visibility = 'hidden'; document.querySelector('#tabbar').style.display = 'none'; document.querySelector('#toast').style.display = 'none'; });
      const snap = n => s.page.screenshot({ path: path.join(dir, n), type: 'jpeg', quality: 90, fullPage: true, clip: { x: 0, y: 0, width: VP.width, height: need } });
      await snap(f);
      const after = {}; let n = 0;
      for (const t of j.real || []) { // klik sungguhan, lalu potret hasilnya
        const r = await s.page.evaluate(findRect, t); if (!r) continue;
        await s.page.evaluate(y => scrollTo(0, y), Math.max(0, r.y - 300)); const y = await s.page.evaluate(() => scrollY);
        await s.page.mouse.click(r.x + r.w / 2, r.y - y + r.h / 2); await s.page.waitForTimeout(400);
        if (await s.page.evaluate(h => location.hash !== h, '#' + j.route)) { bad.push(`#${j.route}: klik "${t}" pindah halaman; buat adegan baru untuk halaman tujuannya`); break; }
        await s.page.evaluate(() => { document.activeElement?.blur(); document.querySelector('#toast').style.display = 'none'; scrollTo(0, 0); }); await s.page.mouse.move(0, 0);
        await snap(`${j.key}-${++n}.jpg`); after[t] = `shots/${j.key}-${n}.jpg`;
      }
      await s.page.evaluate(() => { document.querySelector('header.top').style.visibility = ''; document.querySelector('#tabbar').style.display = ''; });
      out[j.key] = { src: `shots/${f}`, top: `shots/${h}`, topH: head, w: VP.width, h: need, bg, rects, after };
    }
    await s.close();
  }
  return { shots: out, bad };
}
