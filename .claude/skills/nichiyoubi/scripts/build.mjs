/* scenes.json + transkrip + wajah -> props.json untuk Remotion, sekaligus pemeriksaan. */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { read, write, when, probe, siteRoot, norm, req, LIVE } from './lib.mjs';
import { shots } from './site.mjs';

const UNIT = /^(cm|kg|km|tahun|bulan|minggu|hari|juta|ribu|persen|soal|menit|kali|jam|yen|rupiah|desember|januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november)\b/i;
const LAYAR = { site: ['route'], image: ['src'], video: ['src'], ui: ['component'], footage: [], duo: ['kiri', 'kanan'], dokumen: [], chat: ['nama', 'items'], laptop: [], korsel: ['kartu'], ajakan: ['judul'] };
const TEMPEL = { judul: ['baris'], nama: ['nama'], kutipan: ['teks'], kartu: [], daftar: ['items'] };
const md5 = s => createHash('md5').update(s).digest('hex').slice(0, 8);

/** Potongan subtitle: putus di tanda baca, jeda, dan pergantian adegan; klausa panjang dibagi rata supaya tidak menyisakan satu kata. */
export function captions(tr, max = 24, batas = []) {
  const out = [], len = a => a.map(x => x.w).join(' ').length; let cur = [];
  const push = () => {
    const n = cur.length; if (!n) return; const best = [[0, 0]]; // biaya, awal potongan terakhir
    for (let j = 1; j <= n; j++) { best[j] = [Infinity, j - 1]; for (let i = j - 1; i >= 0; i--) { const L = len(cur.slice(i, j)); if (L > max && j - i > 1) break; const c = best[i][0] + 400 + (max - L) ** 2 + (j < n && /\d$/.test(cur[j - 1].w) && UNIT.test(cur[j].w) ? 2000 : 0); if (c < best[j][0]) best[j] = [c, i]; } }
    const b = []; for (let j = n; j > 0; j = best[j][1]) b.unshift(cur.slice(best[j][1], j)); b.forEach(x => out.push({ s: x[0].s, e: x.at(-1).e, t: x.map(y => y.w).join(' ') })); cur = [];
  };
  for (const s of tr.segments) { s.words.forEach((w, i) => { if (cur.length && batas.some(b => b > cur[0].s + 0.05 && b <= w.s + 0.05)) push(); const n = s.words[i + 1]; cur.push(w); if (!n || /[.,?!;:]$/.test(w.w) && len(cur) > 9 || n.s - w.e > 0.45) push(); }); push(); }
  out.forEach((c, i) => { const n = out[i + 1]; c.e = +(n && n.s - c.e < 0.6 ? n.s : Math.min(n ? n.s : 1e9, c.e + 0.35)).toFixed(3); });
  return out;
}

export async function build(dir, { fps, capture = true } = {}) {
  const f = n => path.join(dir, n), pub = f('public'), tr = read(f('transcript.json')), sj = read(f('scenes.json')), face = read(f('face.json')), v = probe(path.join(pub, 'video.mp4')), klips = fs.existsSync(f('clips.json')) ? read(f('clips.json')) : {};
  const err = [], warn = [], words = tr.segments.flatMap(s => s.words), dur = Math.min(v.dur, +v.v.duration || v.dur), jobs = {}, media = {}, pakai = new Map();
  const T = (at, from, w) => { try { return when(at, words, from); } catch (e) { err.push(`${w}: ${e.message}`); return from; } };
  const copy = src => { const a = path.resolve(dir, src); if (!fs.existsSync(a)) { err.push(`berkas tidak ada: ${src}`); return null; } const n = 'aset/' + md5(a).slice(0, 6) + '-' + path.basename(a).replace(/[^\w.-]/g, '_'), z = path.join(pub, n); fs.mkdirSync(path.dirname(z), { recursive: true }); if (!fs.existsSync(z) || fs.statSync(z).mtimeMs < fs.statSync(a).mtimeMs || fs.statSync(z).size !== fs.statSync(a).size) fs.copyFileSync(a, z); return n; };
  const situs = file => { const r = siteRoot(), g = r ? path.join(r, file) : f(path.basename(file)); if (!r && !fs.existsSync(g)) try { execFileSync('curl', ['-fsS', '-m', '30', '-o', g, LIVE + file]); } catch { } return copy(g); };
  /* Footage/foto: { klip: "nama" } dari clips.json, atau { src, credit } / { src, milik: "sendiri" } */
  const medium = (m, W, butuh) => {
    const c = m.klip ? klips[m.klip] : null; if (m.klip && !c) { err.push(`${W}: klip "${m.klip}" tidak ada di clips.json`); return null; }
    if (!m.klip && !m.src) { err.push(`${W}: butuh "klip" atau "src"`); return null; }
    const credit = m.credit || c?.credit; if (!credit && m.milik !== 'sendiri') err.push(`${W}: sumber "${m.src}" belum jelas. Isi "credit", atau "milik": "sendiri" kalau rekaman/foto milik pengguna`);
    const n = copy(c?.file || m.src); if (!n) return null; const p = probe(path.join(pub, n)), jenis = /\.(mp4|mov|webm|mkv|m4v)$/i.test(n) ? 'video' : 'foto';
    if (c) pakai.set(m.klip, c); else if (credit) pakai.set(n, { credit, source: { page: m.tautan || '' } });
    if (jenis === 'video' && p.dur - (m.in || 0) < butuh - 0.05) err.push(`${W}: klip ${m.klip || m.src} tinggal ${(p.dur - (m.in || 0)).toFixed(1)} detik, adegan butuh ${butuh.toFixed(1)}`);
    if (p.v && Math.min(p.v.width, p.v.height) < 600) warn.push(`${W}: gambar ${m.klip || m.src} hanya ${p.v.width}x${p.v.height}, bisa buram`);
    return { focus: c?.focus, ...m, src: n, jenis, credit };
  };
  // versi yang sudah diperjelas dipakai selama lebih baru dari videonya
  const jernih = n => { const a = path.join(pub, n), b = path.join(pub, 'jernih-' + n); return fs.existsSync(b) && fs.statSync(b).mtimeMs > fs.statSync(a).mtimeMs ? 'jernih-' + n : n; };
  let prev = 0;
  const scenes = sj.scenes.map((s, i) => { const W = `adegan ${s.id || i + 1}`, start = i ? T(s.start, prev, W + ' start') : 0; prev = start; return { ...s, W, id: s.id || `s${i + 1}`, start, tata: s.tata || (s.layar ? 'bagi' : 'wajah') }; });
  scenes.forEach((o, i) => {
    o.end = i + 1 < scenes.length ? scenes[i + 1].start : dur + 1; const W = o.W, start = o.start, lama = Math.min(o.end, dur) - start; delete o.W;
    const waktu = x => JSON.parse(JSON.stringify(x), (k, y) => /^(at|sampai|stabilo)$/.test(k) && (typeof y === 'number' || typeof y === 'string') ? T(y, start, W) : y);
    if (!/^(bagi|wajah|penuh)$/.test(o.tata)) err.push(`${W}: tata "${o.tata}" tidak dikenal (bagi, wajah, penuh)`);
    if (lama < 1) err.push(`${W}: hanya ${lama.toFixed(1)} detik (minimal 1)`);
    if (o.tata === 'wajah' && o.layar) err.push(`${W}: tata wajah tidak memakai layar; pakai tempel "kartu"`); if (o.tata !== 'wajah' && !o.layar) err.push(`${W}: tata ${o.tata} butuh layar`);
    if (o.topik?.length > 38) err.push(`${W}: topik lebih dari 38 huruf`);
    if (o.tata === 'bagi' && o.topik && ((o.sumber || '').length > 44)) warn.push(`${W}: sumber panjang, bisa menabrak topik`);
    const s = o.layar = o.layar ? waktu(o.layar) : undefined; o.moves = waktu(o.gerak || []).map(m => ({ ...m, at: m.at ?? start })); delete o.gerak;
    if (s) {
      if (!LAYAR[s.type]) err.push(`${W}: layar.type "${s.type}" tidak dikenal (${Object.keys(LAYAR).join(', ')})`); else LAYAR[s.type].filter(k => s[k] == null).forEach(k => err.push(`${W}: layar ${s.type} butuh "${k}"`));
      if (s.type === 'site' || (/dokumen|laptop/.test(s.type) && s.route)) {
        const lap = s.type === 'laptop'; s.shot = md5(JSON.stringify([s.route, !!s.login, s.actions || [], lap]));
        const j = jobs[s.shot] ||= { key: s.shot, route: s.route, live: !!s.login, laptop: lap, actions: s.actions, targets: new Set(), real: [] };
        o.moves.forEach(m => { if (m.to) j.targets.add(m.to); if (m.do === 'klik' && m.nyata) { if (s.login) err.push(`${W}: klik nyata tidak boleh di akun login (mengubah progres pengguna)`); else j.real.push(m.to); } });
      } else if (s.type === 'image' || (/dokumen|laptop/.test(s.type) && s.src)) {
        const n = copy(s.src); if (n) { const p = probe(path.join(pub, n)).v, w = s.type === 'laptop' ? 1024 : 390, k = w / p.width; s.shot = n; media[n] = { src: n, topH: 0, w, h: p.height * k, bg: s.latar || (s.type === 'dokumen' ? '#FFFFFF' : '#101E32'), rects: {}, k };
          // kepala: tinggi bilah atas situs di screenshot (piksel), dibuat menempel saat digulir
          if (s.kepala) { const a = n.replace(/\.\w+$/, '') + `-kepala${s.kepala}.png`; execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(pub, n), '-vf', `crop=iw:${s.kepala}:0:0`, '-frames:v', '1', path.join(pub, a)]); Object.assign(media[n], { top: a, topH: s.kepala * k }); } }
        if (s.type === 'dokumen' && !o.sumber) err.push(`${W}: dokumen dari gambar butuh "sumber"`);
      } else if (s.type === 'dokumen') { if (!s.teks) err.push(`${W}: dokumen butuh route, src, atau teks`); else if (!o.sumber) err.push(`${W}: dokumen dari teks butuh "sumber"`); }
      else if (s.type === 'laptop') err.push(`${W}: laptop butuh route atau src`);
      if (s.type === 'site' || s.route) o.sumber ??= s.type === 'laptop' ? undefined : 'Sumber: nichiyoubi.my.id';
      if (s.type === 'video') s.src = copy(s.src);
      if (s.type === 'footage') s.media = medium(s, W, lama);
      if (s.type === 'duo') for (const q of ['kiri', 'kanan']) if (s[q]) s[q] = medium(s[q], `${W} ${q}`, lama);
      if (s.type === 'korsel') (s.kartu || []).forEach((c, n) => { c.at ??= start; if (c.klip || c.src) { c.media = medium(c, `${W} kartu ${n + 1}`, c.klip || /\.(mp4|mov|webm)$/i.test(c.src) ? lama : 0); } });
      if (s.type === 'chat') { o.topik = 'Ilustrasi'; if ((s.items || []).length > 4) warn.push(`${W}: lebih dari 4 pesan bisa tertutup subtitle`); }
      if (s.type === 'ui') { s.props = s.props || {}; const BUTUH = { Checklist: ['items'], Langkah: ['items'], Banding: ['kiri', 'kanan'], Angka: ['value'], Istilah: ['jp', 'arti'], Ajakan: ['title'] }[s.component]; if (!BUTUH) err.push(`${W}: komponen "${s.component}" tidak dikenal`); else BUTUH.filter(k => s.props[k] == null).forEach(k => err.push(`${W}: ${s.component} butuh props "${k}"`)); if (/Checklist|Langkah/.test(s.component)) (s.props.items || []).forEach(x => x.text || err.push(`${W}: setiap item ${s.component} butuh "text"`)); if (s.props.maskot) s.props.maskot = situs(`assets/img/maskot/${path.basename(s.props.maskot)}.webp`); }
      if (s.type === 'ajakan') { s.logo = s.logo ? copy(s.logo) : situs('assets/icons/icon-512-v2.png'); if (s.qr) { const m = req('qrcode').create(s.qr, { errorCorrectionLevel: 'M' }).modules, N = m.size; let d = ''; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (m.get(y, x)) d += `M${x} ${y}h1v1h-1z`; s.qrPath = d; s.qrN = N; } }
    }
    for (const m of o.moves) {
      if (!/^(scroll|zoom|sorot|stabilo|klik|popup|reset)$/.test(m.do)) err.push(`${W}: gerak "${m.do}" tidak dikenal`);
      const arah = /scroll|zoom|sorot|stabilo|klik/.test(m.do); if (arah && !m.to && !m.box) err.push(`${W}: ${m.do} butuh "to" (atau "box" untuk gambar)`); if (arah && !s?.shot) err.push(`${W}: ${m.do} hanya untuk layar site, image, dokumen, laptop`);
      if (/sorot|popup/.test(m.do)) m.until = +(m.at + (m.for || 2.4)).toFixed(3); if (m.do === 'zoom') m.scale = Math.min(1.5, m.scale || 1.2); if (m.at >= o.end) err.push(`${W}: gerak ${m.do} di ${m.at} melewati akhir adegan ${o.end.toFixed(2)}`); if (m.until > o.end) m.until = o.end;
      if (/TINJAU/.test(JSON.stringify(m))) err.push(`${W}: masih berisi TINJAU`);
    }
    o.moves.sort((a, b) => a.at - b.at);
    for (const J of ['popup', 'sorot']) { const q = o.moves.filter(m => m.do === J); q.forEach((m, k) => { if (q[k + 1] && m.until > q[k + 1].at + (J === 'sorot' ? 0.3 : 0)) m.until = q[k + 1].at + (J === 'sorot' ? 0.3 : 0); }); }
    o.tempel = waktu(o.tempel || []).map((x, n) => {
      const X = `${W} tempel ${n + 1}`; if (!TEMPEL[x.jenis]) { err.push(`${X}: jenis "${x.jenis}" tidak dikenal (${Object.keys(TEMPEL).join(', ')})`); return x; } TEMPEL[x.jenis].filter(k => x[k] == null).forEach(k => err.push(`${X}: ${x.jenis} butuh "${k}"`));
      const isi = x.baris || x.items || x.opsi; x.at ??= isi?.[0]?.at ?? start + 0.15; if (x.for) x.until = Math.min(o.end, x.at + x.for); let lalu = x.at;
      isi?.forEach(b => { b.at ??= lalu; lalu = b.at; if (b.at >= o.end) err.push(`${X}: "${b.t}" muncul setelah adegan selesai`); if (!b.t) err.push(`${X}: setiap isi butuh "t"`); });
      if (x.at >= o.end) err.push(`${X}: muncul setelah adegan selesai`);
      if (x.jenis === 'judul') { if (x.baris?.length > 3) err.push(`${X}: judul paling banyak 3 baris`); x.baris?.forEach(b => b.t?.length > 20 && warn.push(`${X}: baris "${b.t}" panjang, hurufnya mengecil`)); }
      if (x.jenis === 'kartu') { if (x.klip || x.src) x.media = medium(x, X, lama); else if (!x.tanya && !x.angka) err.push(`${X}: kartu butuh klip/src, tanya + opsi, atau angka`); if (x.media && !x.tag) warn.push(`${X}: kartu gambar sebaiknya punya "tag" sumber dan tanggal`); if (x.tanya && !x.tag) x.tag = 'Ilustrasi polling'; }
      return x;
    });
    const atas = o.tempel.filter(x => o.tata === 'wajah' && /judul|kartu|kutipan|daftar/.test(x.jenis)).sort((a, b) => a.at - b.at); atas.forEach((x, k) => { if (atas[k + 1]) { if (x.until == null || x.until > atas[k + 1].at) x.until = atas[k + 1].at; } });
    if (i && s?.shot && scenes[i - 1].layar?.shot === s.shot && scenes[i - 1].tata === o.tata && s.type === 'site') s.sambung = true;
    const ev = [start, ...o.moves.map(m => m.at), ...o.tempel.flatMap(x => [x.at, ...(x.baris || x.items || x.opsi || []).map(b => b.at)]), ...(s?.items || s?.kartu || s?.props?.items || []).map(q => q.at ?? start), Math.min(o.end, dur)].sort((a, b) => a - b), gerak = s && (/video/.test(s.type) || s.media?.jenis === 'video' || s.kiri?.jenis === 'video');
    if (!gerak) for (let k = 1; k < ev.length; k++) if (ev[k] - ev[k - 1] > 4.5) warn.push(`${W}: tidak ada yang baru selama ${(ev[k] - ev[k - 1]).toFixed(1)} detik mulai ${ev[k - 1].toFixed(1)}`);
  });
  // Irama tata letak (diukur dari referensi: 1,4 sampai 8,5 detik per tata, tiga tata bergantian)
  const grup = []; for (const s of scenes) { const g = grup.at(-1), d = Math.min(s.end, dur) - s.start; if (g?.t === s.tata) { g.d += d; g.n++; } else grup.push({ t: s.tata, d, n: 1, a: s.start }); }
  grup.forEach(g => { if (g.t === 'wajah' && g.d > 9) warn.push(`wajah penuh ${g.d.toFixed(1)} detik mulai ${g.a.toFixed(1)}; referensi paling lama 8,5`); if (g.t === 'bagi' && g.d > 14) warn.push(`layar bagi ${g.d.toFixed(1)} detik tanpa jeda wajah penuh mulai ${g.a.toFixed(1)}`); });
  if (dur > 15 && !grup.some(g => g.t === 'wajah')) warn.push('tidak ada adegan wajah penuh; referensi memakainya di setiap titik balik cerita');
  // Tangkap situs hanya bila daftar halaman/sasaran berubah
  let S = {}; const list = Object.values(jobs).map(j => ({ ...j, targets: [...j.targets].sort() })), sig = md5(JSON.stringify(list)), cache = fs.existsSync(f('shots.json')) ? read(f('shots.json')) : null;
  if (cache?.sig === sig && capture !== 'ulang') S = cache.shots; else if (list.length) { const r = await shots(list, path.join(pub, 'shots')); S = r.shots; err.push(...r.bad); if (!r.bad.length) write(f('shots.json'), { sig, shots: S }); }
  Object.assign(S, media);
  for (const s of scenes) for (const m of s.moves) if (/scroll|zoom|sorot|stabilo|klik/.test(m.do)) { const sh = S[s.layar?.shot]; m.rect = m.box && sh?.k ? { x: m.box[0] * sh.k, y: m.box[1] * sh.k, w: m.box[2] * sh.k, h: m.box[3] * sh.k } : sh?.rects?.[m.to]; if (m.nyata) m.after = sh?.after?.[m.to]; if (!m.rect && sh) err.push(`adegan ${s.id}: sasaran "${m.to}" tidak ada`); }
  if (face.found < 0.5) warn.push('wajah jarang terdeteksi; periksa layar bawah'); else if (face.safe < 0.97) warn.push(`wajah utuh hanya di ${(face.safe * 100).toFixed(0)}% waktu; periksa layar bawah`);
  // Angka yang tampil harus diucapkan atau ada di situs
  const said = norm(words.map(w => w.w).join('')), web = fs.existsSync(f('situs.json')) ? norm(read(f('situs.json')).flatMap(p => p.blocks).join(' ')) : '';
  const SKIP = /^(at|until|sampai|stabilo|src|klip|route|to|box|credit|shot|qr|qrPath|qrN|logo|tautan|id|start|end|focus|focusY|in|for|dur|scale|zoom|gelap|ukuran|tinggi|media|rect|after|tone|sumber)$/;
  const teks = (x, k) => x == null || SKIP.test(k) ? [] : typeof x === 'object' ? Object.entries(x).flatMap(([a, b]) => teks(b, Array.isArray(x) ? '' : a)) : typeof x === 'string' ? [x] : [];
  for (const s of scenes) for (const x of teks({ a: s.topik, b: s.layar, c: s.moves, d: s.tempel }, '')) for (const n of x.match(/\d[\d.,]*\d|\d{2,}/g) || []) if (!said.includes(norm(n)) && !web.includes(norm(n))) warn.push(`adegan ${s.id}: angka "${n}" tidak diucapkan dan tidak ada di situs; pastikan ada sumbernya`);
  [...new Set(warn)].forEach(x => console.log('  perhatikan: ' + x));
  if (err.length) { [...new Set(err)].forEach(x => console.log('  SALAH: ' + x)); return null; }
  // Efek suara tipis mengikuti kejadian di layar
  const sfx = []; scenes.forEach((s, i) => { if (i && s.tata === 'penuh' && scenes[i - 1].tata !== 'penuh') sfx.push({ name: 'whoosh', at: s.start, gain: 0.7 }); s.moves.forEach(m => { if (m.do === 'klik') sfx.push({ name: 'tick', at: m.at + 0.9 }); if (m.do === 'stabilo') sfx.push({ name: 'pen', at: m.at + 0.45 }); if (m.do === 'popup') sfx.push({ name: 'pop', at: m.at }); }); s.tempel.forEach(x => { if (x.jenis === 'kutipan') sfx.push({ name: 'pen', at: x.stabilo ?? x.at + 0.35 }); if (x.jenis === 'kartu') sfx.push({ name: 'whoosh', at: x.at, gain: 0.5 }); (x.opsi || x.items || []).forEach(b => sfx.push({ name: 'pop', at: b.at, gain: 0.6 })); }); if (s.layar?.type === 'chat') s.layar.items.forEach(b => sfx.push({ name: 'pop', at: b.at })); });
  const rate = fps || (v.fps >= 49 ? 60 : 30), props = { fps: rate, duration: dur, video: jernih(face.video || 'video.mp4'), scenes, captions: captions(tr, sj.captionMax, scenes.slice(1).map(s => s.start)), face, shots: S };
  write(f('props.json'), props); write(f('suara.json'), { duration: dur, sfx: sj.efek === false ? [] : [...sfx, ...(sj.sfx || [])], musik: sj.musik || null });
  const kredit = [...pakai.values()].map(c => `${c.credit}${c.source?.title ? ` - ${c.source.title.replace('File:', '')}` : ''}${c.source?.page ? ` - ${c.source.page}` : ''}`); if (kredit.length) fs.writeFileSync(f('kredit.txt'), kredit.join('\n') + '\n'); else fs.rmSync(f('kredit.txt'), { force: true });
  const bag = n => Math.round(grup.filter(g => g.t === n).reduce((a, g) => a + g.d, 0) / dur * 100); console.log(`Rencana sah: ${scenes.length} adegan (bagi ${bag('bagi')}%, wajah ${bag('wajah')}%, penuh ${bag('penuh')}%), ${props.captions.length} subtitle, ${dur.toFixed(1)} detik, ${rate}fps`); return props;
}
