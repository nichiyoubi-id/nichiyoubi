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
  const scenes = [];
  for (const s of segs) {
    const last = scenes.at(-1), kind = s.cta ? 'cta' : pages[s.r].route;
    const sc = last?._k === kind ? last : (scenes.push({ _k: kind, id: `s${scenes.length + 1}`, start: s.start, label: s.cta ? 'Tanya NichiYoubi' : label(kind), screen: s.cta ? { type: 'ui', component: 'Ajakan', props: { title: 'Masih ada pertanyaan?', sub: 'nichiyoubi.my.id', komentar: { text: 'Kak, mau tanya...' }, tombol: [{ text: 'Buka tautan di bio', at: +Math.min(s.end, s.start + 2.5).toFixed(2) }] } } : { type: 'site', route: kind }, moves: [] }), scenes.at(-1));
    if (s.cta) continue;
    const b = s.best[s.r], at = +(s.start + (sc.start === s.start ? 0.6 : 0)).toFixed(2);
    if (b.v > 1.6 && b.t) { const to = 'teks:' + b.t.slice(0, 70).replace(/\s\S*$/, m => b.t.length > 70 ? '' : m); sc.moves.push({ at, do: 'zoom', to, scale: 1.16 }, { at: at + 0.01, do: 'highlight', to, for: +Math.max(1.6, s.end - at - 0.1).toFixed(2) }); }
    else sc.moves.push({ at, do: 'reset' });
    for (let i = 0; i < s.words.length - 1; i++) { const a = s.words[i].w, u = norm(s.words[i + 1].w); if (/^\d/.test(a) && /^(cm|kg|km|tahun|bulan|juta|ribu|persen|soal|menit|kali|jam|yen)$/.test(u) && blocks.some(b => b.k.has(norm(a) + '_' + u))) sc.moves.push({ at: s.words[i].s, do: 'popup', value: `${a} ${u}`, title: 'TINJAU: judul angka ini', for: 2.2 }); }
    sc.moves.sort((a, b) => a.at - b.at);
  }
  scenes.forEach((s, i) => { s.start = i ? s.start : 0; delete s._k; });
  return { brand: 'nichiyoubi.my.id', scenes };
}
