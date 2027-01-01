/* Draf otomatis scenes.json: cocokkan setiap kalimat dengan teks halaman situs. Claude WAJIB meninjau hasilnya. */
import { norm } from './lib.mjs';
const STOP = new Set('yang dan di ke dari itu ini untuk dengan atau juga ada adalah bisa kamu kita kami saya aku apa apakah jadi nah oke ya pun tidak nggak gak akan sudah masih lagi agar supaya karena kalau jika pada dalam oleh sangat lebih saja aja sih dong tapi tetapi seperti buat mau harus semua para sebuah'.split(' '));
const tok = s => { const w = s.toLowerCase().split(/\s+/).map(norm).filter(Boolean), o = []; w.forEach((x, i) => { if (STOP.has(x) || x.length < 2 && !/\d/.test(x)) return; o.push(x.replace(/(nya|lah|kah)$/, '')); if (/^\d/.test(x) && w[i + 1]) o.push(x + '_' + w[i + 1]); }); return o; };
const CTA = /\b(komentar|komen|follow|ikuti akun|link|bio|grup|share|bagikan|simpan video)\b/i;
const LABEL = [[/^im($|-)/, 'Panduan IM Japan'], [/^magang-so/, 'Magang Swasta (SO)'], [/^ssw|tokutei/, 'Tokutei Ginou (SSW)'], [/^ikusei/, 'Ikusei Shuro 2027'], [/^(karier|job|level-lv7)/, 'Lowongan Kerja Jepang'], [/^(mod|level|belajar|fc|kartu)/, 'Belajar Bahasa Jepang'], [/^(jalur|cek-jalur)/, 'Jalur Kerja ke Jepang']];
const label = r => (LABEL.find(l => l[0].test(r)) || [0, 'Panduan Kerja Jepang'])[1];

export function mapScenes(tr, pages) {
  const blocks = pages.flatMap((p, i) => p.blocks.map(t => ({ i, t, k: new Set(tok(t)) }))), df = {};
  blocks.forEach(b => b.k.forEach(x => df[x] = (df[x] || 0) + 1));
  const idf = x => Math.log(1 + blocks.length / (1 + (df[x] || 0))) * (/_/.test(x) ? 2.2 : 1), all = tok(tr.segments.map(s => s.text).join(' '));
  const title = pages.map(p => { const k = new Set(tok(p.title)); return all.reduce((n, x) => n + (k.has(x) ? idf(x) : 0), 0) / Math.sqrt(1 + all.length); });
  const segs = tr.segments.map((s, i) => {
    const q = new Set(tok(s.text)), best = pages.map(() => ({ v: 0, t: null }));
    if (!CTA.test(s.text)) for (const b of blocks) { let v = 0; q.forEach(x => { if (b.k.has(x)) v += idf(x); }); v /= Math.sqrt(4 + b.k.size); if (v > best[b.i].v) best[b.i] = { v, t: b.t }; }
    return { ...s, i, cta: CTA.test(s.text), best };
  });
  // Viterbi: halaman terbaik per kalimat, ganti halaman ada ongkosnya
  const cost = 2.2; let D = pages.map((_, r) => title[r] * 1.5), back = [];
  for (const s of segs) { const m = D.reduce((a, v, r) => v > D[a] ? r : a, 0), bk = []; D = D.map((v, r) => { const stay = v >= D[m] - cost; bk[r] = stay ? r : m; return (stay ? v : D[m] - cost) + s.best[r].v; }); back.push(bk); }
  let r = D.reduce((a, v, i) => v > D[a] ? i : a, 0); for (let i = segs.length - 1; i >= 0; i--) { segs[i].r = r; r = back[i][r]; }
  // Irama referensi: bukti di layar bagi, kalimat tanya/balik di wajah penuh, ajakan di layar penuh
  const scenes = [], BALIK = /^(tapi|terus|nah|jadi|makanya|ternyata|padahal)\b/i;
  const judul = s => { const w = s.words, b = []; let i = Math.max(0, w.length - 8); while (i < w.length && b.length < 3) { let j = i, t = ''; while (j < w.length && (t + ' ' + w[j].w).trim().length <= (b.length ? 12 : 17)) t = (t + ' ' + w[j++].w).trim(); if (j === i) t = w[j++].w; b.push({ t: t.replace(/[.,]+$/, ''), at: w[i].s }); i = j; } if (b.length > 1) b.at(-1).aksen = true; return b; };
  segs.forEach((s, n) => {
    const last = scenes.at(-1), b = s.best[s.r], route = pages[s.r].route, id = `s${scenes.length + 1}`, start = n ? s.start : 0;
    if (s.cta && n > segs.length * 0.6) { if (last?.tata !== 'penuh') scenes.push({ id, start, tata: 'penuh', layar: { type: 'ajakan', judul: 'NichiYoubi', sub: 'Belajar dan persiapan kerja ke Jepang', qr: 'https://nichiyoubi.my.id/', tombol: 'nichiyoubi.my.id' } }); return; }
    if (s.text.endsWith('?') || b.v < 1.6 || (BALIK.test(s.text) && last?.tata === 'bagi')) { const tanya = s.text.endsWith('?') || BALIK.test(s.text); if (last?.tata === 'wajah' && !tanya) return; scenes.push({ id, start, tata: 'wajah', tempel: tanya ? [{ jenis: 'judul', baris: judul(s) }] : [] }); return; }
    const to = 'teks:' + b.t.slice(0, 70).replace(/\s\S*$/, m => b.t.length > 70 ? '' : m), g = { at: +(s.start + 0.5).toFixed(2), do: 'stabilo', to };
    if (last?.layar?.route === route) last.gerak.push(g); else scenes.push({ id, start, tata: 'bagi', topik: label(route), layar: { type: n % 3 === 2 ? 'dokumen' : 'site', route }, gerak: [g] });
  });
  return { scenes };
}
