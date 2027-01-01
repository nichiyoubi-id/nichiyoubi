/* Tempelan di atas gambar: nama, kutipan, judul besar, kartu, daftar. */
import { C, BIG, CAP, DOC, SEMPIT, LINE, W, ramp } from './theme';
import { Props, Scene } from './types';
import { Isi } from './Dasar';

const keluar = (t: number, x: any) => x.until ? 1 - ramp(t, x.until - 0.2, 0.2) : 1;
/** "[[...]]" = bagian yang distabilo, mengalir mengikuti baris. */
export const Stabilo = ({ teks, t, at, dur }: { teks: string; t: number; at: number; dur?: number }) => {
  const b = teks.split(/\[\[|\]\]/); let m = at;
  return <>{b.map((x, i) => { if (i % 2 === 0) return <span key={i}>{x}</span>; const d = dur || Math.min(1.8, Math.max(0.45, x.length * 0.035)), q = ramp(t, m, d, n => n); m += d; return <span key={i} style={{ backgroundImage: `linear-gradient(${C.stabilo},${C.stabilo})`, backgroundRepeat: 'no-repeat', backgroundSize: `${q * 100}% 100%`, padding: '2px 0', whiteSpace: x.length < 18 ? 'nowrap' : undefined }}>{x}</span>; })}</>;
};
/** Ruang kosong untuk judul dan kartu: di atas rambut; kalau sempit, di dada. */
export function zona(p: Props, s: Scene) {
  if (s.tata === 'bagi') return { a: 130, b: LINE - 75 }; if (s.tata === 'penuh') return { a: 190, b: 1400 };
  const r = p.face.ruang; return r >= 470 ? { a: 120, b: r - 28 } : { a: Math.min(1130, p.face.dagu + 16), b: SEMPIT - 65 };
}
const Kotak = ({ z, children, rata = 'center' }: { z: { a: number; b: number }; children: any; rata?: string }) => <div style={{ position: 'absolute', left: 0, right: 0, top: z.a, height: z.b - z.a, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: rata }}>{children}</div>;

const Judul = ({ x, t, p, s }: any) => {
  const z = zona(p, s), besar = (b: any, i: number) => b.besar ?? i > 0, muat = (b: any, i: number) => Math.min(besar(b, i) ? 122 : 76, 1560 / b.t.length);
  const tinggi = x.baris.reduce((n: number, b: any, i: number) => n + muat(b, i) * 1.12, 0), k = Math.min(1, (z.b - z.a) / tinggi), aksen = s.tata === 'wajah' && p.face.latar === 'terang' ? '#0B5FD0' : C.cy2;
  return <Kotak z={z}>{x.baris.map((b: any, i: number) => { const a = ramp(t, b.at ?? x.at, 0.26), w = b.aksen; return <div key={i} style={{ fontFamily: BIG, fontWeight: 800, fontSize: muat(b, i) * k, lineHeight: 1.12, letterSpacing: -1, whiteSpace: 'nowrap', color: w ? aksen : '#fff', WebkitTextStroke: w ? undefined : `${7 * k}px #1A2940`, paintOrder: 'stroke fill', filter: `drop-shadow(0 5px 7px rgba(10,20,36,${w ? 0.18 : 0.42})) blur(${(1 - a) * 7}px)`, opacity: a * keluar(t, x), transform: `translateY(${(1 - a) * 16}px)` }}>{b.t}</div>; })}</Kotak>;
};
const Nama = ({ x, t }: any) => { const a = ramp(t, x.at, 0.3) * keluar(t, x); return <div style={{ position: 'absolute', [x.sisi === 'kanan' ? 'right' : 'left']: 54, top: x.y ?? 780, padding: '13px 26px 15px 22px', borderLeft: `6px solid ${C.cy}`, background: 'rgba(16,30,50,.95)', color: '#fff', fontFamily: CAP, opacity: a, transform: `translateX(${(1 - a) * -22}px)` }}><div style={{ fontWeight: 700, fontSize: 38, letterSpacing: -0.4 }}>{x.nama}</div>{x.peran && <div style={{ fontWeight: 400, fontSize: 27, color: '#C6D2E0', marginTop: 2 }}>{x.peran}</div>}</div>; };
const Kutipan = ({ x, t, p, s }: any) => {
  const a = ramp(t, x.at, 0.24), n = x.teks.length, size = x.ukuran || (n < 34 ? 60 : n < 70 ? 46 : 40), z = zona(p, s);
  return <Kotak z={z} rata={s.tata === 'wajah' ? 'center' : 'flex-end'}><div style={{ position: 'relative', maxWidth: 1000, padding: '24px 30px 27px', background: 'linear-gradient(#fff 55%,#E9EBEE)', boxShadow: '0 18px 34px rgba(5,10,20,.42)', fontFamily: DOC, fontWeight: 400, fontSize: size, lineHeight: 1.42, letterSpacing: -0.7, color: '#14181F', textWrap: 'balance' as any, opacity: a * keluar(t, x), transform: `translateY(${(1 - a) * 24}px) rotate(-1.4deg)` }}><Stabilo teks={x.teks} t={t} at={x.stabilo ?? x.at + 0.35} dur={x.dur} /></div></Kotak>;
};
const Pilihan = ({ o, t, kini }: any) => { const a = ramp(t, o.at, 0.3); return <div style={{ display: 'flex', alignItems: 'center', gap: 24, padding: '17px 26px', marginTop: 16, borderRadius: 14, background: kini ? '#D3ECF8' : '#EDF1F5', fontFamily: CAP, fontWeight: 700, fontSize: Math.min(40, 1500 / o.t.length), letterSpacing: -0.5, color: C.tx, whiteSpace: 'nowrap', opacity: a, transform: `translateX(${(1 - a) * 46}px)` }}><i style={{ width: 38, height: 38, flex: 'none', borderRadius: 40, border: `4px solid ${C.cy}` }} />{o.t}</div>; };
/** Kartu miring di atas kepala: gambar/footage, polling, atau angka. */
const Kartu = ({ x, t, p, s }: any) => {
  const a = ramp(t, x.at, 0.34), z = zona(p, s), tag = x.tag ? 54 : 0, o = x.opsi || [], kini = o.reduce((n: number, q: any, i: number) => t >= q.at ? i : n, -1), lewat = o.length && t > o[o.length - 1].at + 1.4, muat = x.media ? 1 : Math.min(1, (z.b - z.a) / (tag / 2 + (x.tanya ? 190 + o.length * 106 : 320)));
  return <Kotak z={z}><div style={{ position: 'relative', width: 920, paddingTop: tag / 2, opacity: a * keluar(t, x), transform: `translateY(${(1 - a) * -26}px) rotate(${-1.2 - (1 - a) * 1.4}deg) scale(${muat * (1 + 0.005 * (t - x.at))})`, filter: 'drop-shadow(0 20px 26px rgba(10,20,36,.34))' }}>
    {x.media && <div style={{ position: 'relative', height: Math.min(x.tinggi || 480, z.b - z.a - tag / 2 - 10), overflow: 'hidden' }}><Isi m={x.media} s={{ ...s, start: x.media.jenis === 'video' ? s.start : x.at }} t={t} /></div>}
    {x.tanya && <div style={{ background: '#fff', padding: '42px 34px 32px' }}><div style={{ fontFamily: BIG, fontWeight: 800, fontSize: 50, lineHeight: 1.12, letterSpacing: -0.8, color: '#0F1B2D', textAlign: 'center', textWrap: 'balance' as any, marginBottom: 8 }}>{x.tanya}</div>{o.map((q: any, i: number) => <Pilihan key={i} o={q} t={t} kini={i === kini && !lewat} />)}</div>}
    {x.angka && <div style={{ background: '#fff', padding: '40px 34px 36px', textAlign: 'center', color: '#0F1B2D' }}><div style={{ fontFamily: BIG, fontWeight: 800, fontSize: Math.min(170, 1250 / x.angka.length), lineHeight: 1, letterSpacing: -3, color: '#0B5FD0' }}>{x.angka}</div>{x.ket && <div style={{ fontFamily: CAP, fontWeight: 700, fontSize: 40, marginTop: 16, letterSpacing: -0.5 }}>{x.ket}</div>}</div>}
    {x.tag && <div style={{ position: 'absolute', left: 0, right: 0, top: 0, display: 'flex', justifyContent: 'center' }}><div style={{ background: C.nv1, color: '#fff', fontFamily: CAP, fontWeight: 600, fontSize: 29, padding: '7px 20px 9px', borderRadius: 4 }}>{x.tag}</div></div>}
  </div></Kotak>;
};
const Daftar = ({ x, t, s }: any) => <div style={{ position: 'absolute', left: 74, top: s.tata === 'penuh' ? 420 : 150 }}>{x.items.map((q: any, i: number) => { const a = ramp(t, q.at, 0.3); return <div key={i} style={{ fontFamily: BIG, fontWeight: 800, fontSize: Math.min(108, 1500 / q.t.length), lineHeight: 1.1, letterSpacing: -1.5, color: '#fff', textShadow: '0 6px 20px rgba(4,8,16,.6)', marginBottom: 54, opacity: a * keluar(t, x), filter: `blur(${(1 - a) * 6}px)`, transform: `translateX(${(1 - a) * -30}px)` }}>{q.t}{q.ket && <div style={{ fontFamily: CAP, fontWeight: 500, fontSize: 36, letterSpacing: 0, color: '#D5DFEA', marginTop: 4 }}>{q.ket}</div>}</div>; })}</div>;

const JENIS: Record<string, any> = { judul: Judul, nama: Nama, kutipan: Kutipan, kartu: Kartu, daftar: Daftar };
export const Tempel = ({ p, s, t }: { p: Props; s: Scene; t: number }) => <>{s.tempel.map((x, i) => { const J = JENIS[x.jenis], at = Math.min(x.at, ...(x.baris || x.items || []).map((b: any) => b.at ?? 1e9)); return t < at || (x.until && t >= x.until) ? null : <J key={i} x={x} t={t} p={p} s={s} />; })}</>;
