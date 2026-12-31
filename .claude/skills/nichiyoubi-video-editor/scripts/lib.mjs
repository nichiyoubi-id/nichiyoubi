import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
import http from 'node:http';
import { createRequire } from 'node:module';

export const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/* Pasangan berat (node_modules, Python, model) di luar folder skill: tetap ada saat plugin diperbarui. */
export const DATA = process.env.NYV_DATA || path.join(os.homedir(), '.nichiyoubi-video');
export const REM = path.join(DATA, 'remotion');
export const PY = path.join(DATA, 'venv/bin/python');
if (!fs.existsSync(path.join(REM, 'node_modules/remotion')) || !fs.existsSync(PY)) { console.error(`Belum dipasang. Jalankan: bash "${path.join(SKILL, 'scripts/setup.sh')}"`); process.exit(1); }
fs.cpSync(path.join(SKILL, 'remotion/src'), path.join(REM, 'src'), { recursive: true });
export const LIVE = 'https://nichiyoubi.my.id/';
export const req = createRequire(path.join(REM, 'package.json'));
export const read = f => JSON.parse(fs.readFileSync(f, 'utf8'));
export const write = (f, o) => fs.writeFileSync(f, JSON.stringify(o, null, 1));
export const die = m => { console.error('GAGAL: ' + m); process.exit(1); };
export const sh = (c, a, o = {}) => { const r = spawnSync(c, a, { stdio: 'inherit', ...o }); if (r.status !== 0) die(`${path.basename(c)} berhenti (kode ${r.status}).`); };
export const probe = f => { const j = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', f])); const v = j.streams.find(s => s.codec_type === 'video'), a = j.streams.find(s => s.codec_type === 'audio'); const [n, d] = (v?.avg_frame_rate || '0/1').split('/'); return { v, a, fps: n / d, dur: +j.format.duration }; };

/* Chromium untuk Playwright/Remotion: pakai yang sudah ada bila tersedia. */
export function chrome(headlessShell) {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const d = '/opt/pw-browsers';
  if (fs.existsSync(d)) {
    const hs = fs.readdirSync(d).filter(x => /^chromium_headless_shell-\d+/.test(x)).map(x => ['chrome-linux', 'chrome-headless-shell-linux64'].flatMap(s => ['headless_shell', 'chrome-headless-shell'].map(b => path.join(d, x, s, b)))).flat().find(fs.existsSync);
    if (hs) return hs;
  }
  if (headlessShell) return null; // Remotion mengunduh sendiri
  return ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(fs.existsSync) || null;
}

/* Akar repo situs: NYV_SITUS, atau folder di atas skill / folder kerja. null = pakai situs online. */
export function siteRoot() {
  for (let d of [process.env.NYV_SITUS, SKILL, process.cwd()].filter(Boolean).map(x => path.resolve(x)))
    for (; ; d = path.dirname(d)) { if (fs.existsSync(path.join(d, 'index.html')) && fs.existsSync(path.join(d, 'data/imjapan.json'))) return d; if (d === path.dirname(d)) break; }
  return null;
}
const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', webp: 'image/webp', png: 'image/png', svg: 'image/svg+xml', webmanifest: 'application/json' };
export function serve(root) {
  return new Promise(ok => {
    const s = http.createServer((q, r) => {
      const p = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname));
      const f = p.endsWith(path.sep) ? p + 'index.html' : p;
      if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'content-type': MIME[f.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    });
    s.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() }));
  });
}

/* ---------- waktu yang ditambatkan ke ucapan: 12.4 | "@158 cm" | "@158 cm-0.3" | "@IM Japan#2" ---------- */
export const norm = s => String(s).toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '');
export function when(at, words, from = 0) {
  if (typeof at === 'number') return at;
  const m = /^@(.+?)(?:#(\d+))?([+-]\d+(?:\.\d+)?)?$/.exec(String(at).trim());
  if (!m) throw Error(`waktu tidak dikenal: ${JSON.stringify(at)}`);
  const q = m[1].split(/\s+/).map(norm).filter(Boolean); let n = +(m[2] || 1);
  for (let i = 0; i + q.length <= words.length; i++) {
    if (words[i].s < from - 0.05) continue;
    if (q.every((x, j) => norm(words[i + j].w) === x) && --n === 0) return +(words[i].s + +(m[3] || 0)).toFixed(3);
  }
  throw Error(`ucapan "${m[1]}" tidak ditemukan setelah detik ${from.toFixed(1)}`);
}
