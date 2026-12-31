/* scenes.json + transcript + face -> props.json untuk Remotion, sekaligus pemeriksaan. */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { read, write, when, probe, siteRoot, norm, LIVE } from './lib.mjs';
import { shots } from './site.mjs';

const UNIT = /^(cm|kg|km|tahun|bulan|minggu|hari|juta|ribu|persen|soal|menit|kali|jam|yen|rupiah)\b/i;
export function captions(tr, max = 24) {
  const out = []; let cur = [];
  const push = () => { if (cur.length) out.push({ s: cur[0].s, e: cur.at(-1).e, words: cur }); cur = []; };
  for (const s of tr.segments) {
    s.words.forEach((w, i) => {
      const n = s.words[i + 1], len = [...cur, w].map(x => x.w).join(' ').length;
      const pair = n && /^\d/.test(w.w) && UNIT.test(n.w); // angka jangan terpisah dari satuannya
      if (cur.length && (len > max || (pair && len + n.w.length + 1 > max))) push();
      cur.push(w);
      if (!n || /[.,?!;:]$/.test(w.w) && cur.length > 1 || n.s - w.e > 0.45) push();
    }); push();
  }
  for (let i = 0; i < out.length; i++) { const n = out[i + 1]; out[i].e = +Math.min(n ? n.s : 1e9, Math.max(out[i].e + (n && n.s - out[i].e < 0.5 ? 9 : 0.35), out[i].s + 0.5)).toFixed(3); out[i].words = out[i].words.map(w => ({ ...w, w: w.w.replace(/[.,;:]+$/, '') })); }
  return out;
}

export async function build(dir, { fps, capture = true } = {}) {
  const f = n => path.join(dir, n), pub = f('public'), tr = read(f('transcript.json')), sj = read(f('scenes.json')), face = read(f('face.json')), v = probe(path.join(pub, 'video.mp4'));
  const err = [], warn = [], words = tr.segments.flatMap(s => s.words), dur = Math.min(v.dur, +v.v.duration || v.dur), jobs = {}, media = {};
  const T = (at, from, w) => { try { return when(at, words, from); } catch (e) { err.push(`${w}: ${e.message}`); return from; } };
  const copy = src => { const a = path.resolve(dir, src); if (!fs.existsSync(a)) { err.push(`berkas tidak ada: ${src}`); return null; } const n = 'aset/' + createHash('md5').update(a).digest('hex').slice(0, 6) + '-' + path.basename(a).replace(/[^\w.-]/g, '_'); fs.mkdirSync(path.join(pub, 'aset'), { recursive: true }); fs.copyFileSync(a, path.join(pub, n)); return n; };
  let prev = 0;
  const scenes = sj.scenes.map((s, i) => {
    const W = `adegan ${s.id || i + 1}`, start = i ? T(s.start, prev, W + ' start') : 0; prev = start;
    const o = { id: s.id || `s${i + 1}`, start, label: s.label || '', screen: { ...s.screen }, moves: [] }, sc = o.screen;
    if (!s.label) err.push(`${W}: label kosong`); else if (s.label.length > 30) err.push(`${W}: label lebih dari 30 huruf`);
    if (sc.type === 'site') { sc.shot = createHash('md5').update(JSON.stringify([sc.route, !!sc.login, sc.actions || []])).digest('hex').slice(0, 8); const j = jobs[sc.shot] ||= { key: sc.shot, route: sc.route, live: !!sc.login, actions: sc.actions, targets: new Set(), real: [] }; (s.moves || []).forEach(m => { if (m.to) j.targets.add(m.to); if (m.do === 'click' && m.nyata) { if (sc.login) err.push(`${W}: klik nyata tidak boleh di akun login (mengubah progresmu)`); else j.real.push(m.to); } }); }
    else if (sc.type === 'image') { const n = copy(sc.src); if (n) { const p = probe(path.join(pub, n)).v, k = 390 / p.width; sc.shot = n; media[n] = { src: n, topH: 0, w: 390, h: p.height * k, bg: '#101E32', rects: {}, k }; } }
    else if (sc.type === 'video') sc.src = copy(sc.src);
    else if (sc.type === 'ui') { sc.props = JSON.parse(JSON.stringify(sc.props || {}), (k, x) => k === 'at' ? T(x, start, W + ' ui') : x); if (sc.props.maskot) { const r = siteRoot(), n = path.basename(sc.props.maskot) + '.webp', g = r ? path.join(r, 'assets/img/maskot', n) : f(n); if (!r && !fs.existsSync(g)) { try { execFileSync('curl', ['-fsS', '-m', '30', '-o', g, `${LIVE}assets/img/maskot/${n}`]); } catch { } } sc.props.maskot = copy(g); } }
    else err.push(`${W}: screen.type "${sc.type}" tidak dikenal`);
    let last = start;
    o.moves = (s.moves || []).map((m, j) => { const at = T(m.at ?? start, start, `${W} gerakan ${j + 1}`); return { ...m, at, ...(m.for || /highlight|popup|badge/.test(m.do) ? { until: +(at + (m.for || 2.4)).toFixed(3) } : {}) }; }).sort((a, b) => a.at - b.at);
    for (const m of o.moves) { if (/TINJAU/.test(m.title || '')) err.push(`${W}: popup "${m.value}" masih berisi TINJAU, tulis judulnya`); if (!/^(scroll|zoom|highlight|click|popup|badge|reset)$/.test(m.do)) err.push(`${W}: gerakan "${m.do}" tidak dikenal`); if (/scroll|zoom|highlight|click/.test(m.do) && !m.to && !m.box) err.push(`${W}: ${m.do} butuh "to" (atau "box" untuk gambar)`); if (/scroll|zoom|highlight|click/.test(m.do) && !/site|image/.test(sc.type)) err.push(`${W}: ${m.do} hanya untuk layar site/image`); if (m.do === 'zoom') m.scale = Math.min(1.45, m.scale || 1.2); last = m.at; }
    return o;
  });
  scenes.forEach((s, i) => {
    s.end = i + 1 < scenes.length ? scenes[i + 1].start : dur + 1;
    if (s.end - s.start < 1.2) err.push(`adegan ${s.id}: hanya ${(s.end - s.start).toFixed(1)} detik (minimal 1.2)`);
    if (s.screen.type === 'site' || s.screen.type === 'image') { const p = [s.start, ...s.moves.map(m => m.at), Math.min(s.end, dur)]; for (let k = 1; k < p.length; k++) if (p[k] - p[k - 1] > 4.5) warn.push(`adegan ${s.id}: layar diam ${(p[k] - p[k - 1]).toFixed(1)} detik mulai ${p[k - 1].toFixed(1)}`); }
    s.moves.forEach(m => { if (m.at >= s.end) err.push(`adegan ${s.id}: gerakan ${m.do} di ${m.at} melewati akhir adegan ${s.end}`); if (m.until > s.end) m.until = s.end; });
    const pp = s.moves.filter(m => m.do === 'popup'); pp.forEach((m, k) => { if (pp[k + 1] && m.until > pp[k + 1].at) m.until = pp[k + 1].at; });
    const hh = s.moves.filter(m => m.do === 'highlight'); hh.forEach((m, k) => { if (hh[k + 1] && m.until > hh[k + 1].at + 0.3) m.until = +(hh[k + 1].at + 0.3).toFixed(3); });
  });
  // Tangkap ulang hanya bila daftar halaman/sasaran berubah
  let S = {}; const list = Object.values(jobs).map(j => ({ ...j, targets: [...j.targets].sort() })), sig = createHash('md5').update(JSON.stringify(list)).digest('hex');
  const cache = fs.existsSync(f('shots.json')) ? read(f('shots.json')) : null;
  if (cache?.sig === sig && capture !== 'ulang') S = cache.shots;
  else if (list.length) { const r = await shots(list, path.join(pub, 'shots')); S = r.shots; err.push(...r.bad); if (!r.bad.length) write(f('shots.json'), { sig, shots: S }); }
  Object.assign(S, media);
  for (const s of scenes) for (const m of s.moves) if (/scroll|zoom|highlight|click/.test(m.do)) { const sh = S[s.screen.shot]; m.rect = m.box && sh?.k ? { x: m.box[0] * sh.k, y: m.box[1] * sh.k, w: m.box[2] * sh.k, h: m.box[3] * sh.k } : sh?.rects?.[m.to]; if (m.nyata) m.after = sh?.after?.[m.to]; if (!m.rect && sh) err.push(`adegan ${s.id}: sasaran "${m.to}" tidak ada`); }
  if (face.found < 0.5) warn.push('wajah jarang terdeteksi; periksa layar bawah'); else if (face.safe < 0.97) warn.push(`wajah utuh hanya di ${(face.safe * 100).toFixed(0)}% waktu; periksa layar bawah`);
  // Angka di popup harus benar-benar diucapkan atau ada di halaman
  const said = norm(words.map(w => w.w).join('')); for (const s of scenes) for (const m of s.moves) if (m.do === 'popup' && m.value && !said.includes(norm(m.value))) warn.push(`popup "${m.value}" tidak diucapkan; pastikan benar menurut halaman situs`);
  warn.forEach(x => console.log('  perhatikan: ' + x));
  if (err.length) { [...new Set(err)].forEach(x => console.log('  SALAH: ' + x)); return null; }
  const rate = fps || (v.fps >= 49 ? 60 : 30);
  const props = { fps: rate, duration: dur, video: face.video || 'video.mp4', brand: sj.brand || 'nichiyoubi.my.id', scenes, captions: captions(tr, sj.captionMax), face, shots: S };
  write(f('props.json'), props); console.log(`Rencana sah: ${scenes.length} adegan, ${props.captions.length} subtitle, ${dur.toFixed(1)} detik, ${rate}fps`); return props;
}
