/* Komponen UI tiruan bergaya NichiYoubi, untuk materi yang tidak punya halaman yang cocok.
   Semua waktu (at) sudah berupa detik absolut dari tahap build. */
import { Img, staticFile } from 'remotion';
import { BODY, C, HEAD, TEXT, ramp, tone } from './theme';
type P = { props: any; t: number; start: number };
const card = { background: C.wh, border: `2px solid ${C.line}`, borderRadius: 24, boxShadow: '0 16px 34px -20px rgba(20,38,63,.5)' } as const;
const when = (x: any, i: number, start: number, gap = 0.45) => x?.at ?? start + 0.45 + i * gap;

const Head = ({ jp, title, sub }: { jp?: string; title: string; sub?: string }) => (
  <div style={{ margin: 22, padding: '24px 28px', borderRadius: 26, color: '#fff', background: `radial-gradient(60% 120% at 100% 0%,rgba(85,213,244,.22),transparent 60%),linear-gradient(160deg,${C.nv1},${C.nv0})` }}>
    {jp && <div style={{ color: C.cy2, fontFamily: TEXT, fontWeight: 500, fontSize: 31 }}>{jp}</div>}
    <div style={{ fontFamily: BODY, fontWeight: 600, fontSize: 38, lineHeight: 1.22 }}>{title}</div>
    {sub && <div style={{ fontFamily: TEXT, fontSize: 25, color: '#B6C3D4', marginTop: 5 }}>{sub}</div>}
  </div>);

const Checklist = ({ props, t, start }: P) => <><Head {...props} /><div style={{ padding: '0 22px', display: 'grid', gap: 14 }}>{props.items.map((x: any, i: number) => {
  const a = ramp(t, start + 0.15 + i * 0.1, 0.45), c = ramp(t, when(x, i, start), 0.35), no = x.ok === false, col = no ? C.no : C.ok;
  return <div key={i} style={{ ...card, display: 'flex', gap: 18, alignItems: 'center', padding: '18px 22px', opacity: a, transform: `translateY(${(1 - a) * 40}px)`, borderColor: c > 0.5 ? col : C.line }}>
    <div style={{ width: 46, height: 46, flex: 'none', borderRadius: 14, border: `3px solid ${c > 0 ? col : C.cr}`, background: c > 0 ? col : '#fff', transform: `scale(${1 + Math.sin(c * Math.PI) * 0.25})` }}><svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeDasharray="30" strokeDashoffset={30 * (1 - c)}><path d={no ? 'M7 7l10 10M17 7L7 17' : 'M5.500 12.500l4.500 4.500 8.500-9.500'} /></svg></div>
    <div style={{ fontFamily: TEXT, fontSize: 30, fontWeight: 700, color: C.tx, lineHeight: 1.25 }}>{x.text}{x.note && <div style={{ fontWeight: 400, fontSize: 24, color: C.tx2 }}>{x.note}</div>}</div>
  </div>; })}</div></>;

const Langkah = ({ props, t, start }: P) => <><Head {...props} /><div style={{ padding: '0 22px 0 30px' }}>{props.items.map((x: any, i: number) => {
  const a = ramp(t, when(x, i, start), 0.45);
  return <div key={i} style={{ display: 'flex', gap: 20, paddingBottom: 20, opacity: 0.25 + a * 0.75, position: 'relative' }}>
    {i < props.items.length - 1 && <div style={{ position: 'absolute', left: 27, top: 54, bottom: 0, width: 5, background: C.cr }}><div style={{ height: `${ramp(t, when(props.items[i + 1], i + 1, start) - 0.35, 0.4) * 100}%`, background: C.cy }} /></div>}
    <div style={{ width: 58, height: 58, flex: 'none', borderRadius: 18, background: a > 0.3 ? C.nv1 : C.cr, color: a > 0.3 ? C.cy2 : C.tx2, display: 'grid', placeItems: 'center', fontFamily: BODY, fontWeight: 600, fontSize: 28 }}>{i + 1}</div>
    <div style={{ ...card, flex: 1, padding: '15px 20px', fontFamily: TEXT, fontWeight: 700, fontSize: 29, color: C.tx, lineHeight: 1.25, transform: `translateX(${(1 - a) * 40}px)` }}>{x.text}{x.note && <div style={{ fontWeight: 400, fontSize: 23, color: C.tx2 }}>{x.note}</div>}</div>
  </div>; })}</div></>;

const Banding = ({ props, t, start }: P) => <><Head {...props} /><div style={{ padding: '0 22px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>{[props.kiri, props.kanan].map((x: any, i: number) => {
  const a = ramp(t, when(x, i, start, 0.8), 0.5), c = tone(x.tone);
  return <div key={i} style={{ ...card, padding: 22, opacity: a, transform: `translateY(${(1 - a) * 60}px)`, borderTop: `9px solid ${c}`, fontFamily: TEXT, color: C.tx }}><div style={{ fontFamily: BODY, fontWeight: 600, fontSize: 31, lineHeight: 1.2 }}>{x.title}</div>{x.value && <div style={{ fontFamily: HEAD, fontWeight: 800, fontSize: 54, color: C.cyt }}>{x.value}</div>}{(x.items || []).map((y: string, j: number) => <div key={j} style={{ fontSize: 25, marginTop: 11, lineHeight: 1.3 }}>{y}</div>)}</div>; })}</div></>;

const Angka = ({ props, t, start }: P) => { const a = ramp(t, props.at ?? start + 0.3, 0.9), n = Number(props.value); return <><Head {...props} /><div style={{ ...card, margin: '0 22px', padding: '34px 20px', textAlign: 'center' }}><div style={{ fontFamily: HEAD, fontWeight: 800, fontSize: 150, lineHeight: 1, color: C.nv1 }}>{Number.isFinite(n) ? Math.round(n * a).toLocaleString('id-ID') : props.value}<span style={{ fontSize: 62, color: C.cy }}> {props.unit}</span></div><div style={{ height: 14, borderRadius: 9, background: C.cr, margin: '26px 40px 18px', overflow: 'hidden' }}><div style={{ width: `${a * 100}%`, height: '100%', background: `linear-gradient(90deg,${C.cy},${C.cy2})` }} /></div><div style={{ fontFamily: TEXT, fontWeight: 500, fontSize: 29, color: C.tx2 }}>{props.note}</div></div></>; };

const Istilah = ({ props, t, start }: P) => { const a = ramp(t, start + 0.2, 0.5), b = ramp(t, props.at ?? start + 0.9, 0.5); return <div style={{ ...card, margin: 22, padding: '40px 24px', textAlign: 'center', transform: `scale(${0.92 + a * 0.08})` }}><div style={{ fontFamily: TEXT, fontWeight: 500, fontSize: 30, color: C.tx2 }}>{props.kana}</div><div style={{ fontFamily: TEXT, fontWeight: 700, fontSize: Math.min(130, 560 / Math.max(1, props.jp.length)), color: C.nv1, lineHeight: 1.25 }}>{props.jp}</div><div style={{ fontFamily: BODY, fontSize: 32, color: C.cyt }}>{props.romaji}</div><div style={{ marginTop: 26, paddingTop: 24, borderTop: `3px dashed ${C.line}`, fontFamily: BODY, fontWeight: 600, fontSize: 38, color: C.tx, opacity: b, transform: `translateY(${(1 - b) * 24}px)` }}>{props.arti}</div></div>; };

/** Ajakan: kolom komentar yang mengetik sendiri + tombol. */
const Ajakan = ({ props, t, start }: P) => {
  const k = props.komentar, ka = k?.at ?? start + 0.4, n = k ? Math.floor(Math.max(0, t - ka - 0.3) * 17) : 0, sent = k ? ramp(t, ka + 0.5 + k.text.length / 17, 0.35) : 0;
  return <><Head {...props} /><div style={{ padding: '0 22px', display: 'grid', gap: 16 }}>
    {k && <div style={{ ...card, padding: '18px 22px', borderColor: sent ? C.line : C.cy }}><div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 23, color: C.tx2 }}>{k.label || 'Tulis komentar'}</div><div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 8 }}><div style={{ flex: 1, minHeight: 42, fontFamily: TEXT, fontWeight: 500, fontSize: 31, color: C.tx }}>{k.text.slice(0, n)}{!sent && t > ka && <span style={{ borderLeft: `4px solid ${C.cy}`, marginLeft: 3 }} />}</div><div style={{ width: 58, height: 58, borderRadius: 30, background: n >= k.text.length ? C.cy : C.cr, display: 'grid', placeItems: 'center', transform: `scale(${1 + Math.sin(sent * Math.PI) * 0.22})` }}><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5M5.500 11.500 12 5l6.500 6.500" /></svg></div></div></div>}
    {(props.tombol || []).map((x: any, i: number) => { const at = when(x, i, start, 0.8), a = ramp(t, at, 0.45), g = 0.5 + 0.5 * Math.sin((t - at) * 5); return <div key={i} style={{ padding: '22px 26px', borderRadius: 22, background: `linear-gradient(90deg,${C.cy2},#35B9E2)`, color: C.nv0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, opacity: a, transform: `translateY(${(1 - a) * 46}px)`, boxShadow: `0 0 ${16 + g * 26}px rgba(85,213,244,.65)` }}><div><div style={{ fontFamily: BODY, fontWeight: 600, fontSize: 33 }}>{x.text}</div>{x.note && <div style={{ fontFamily: TEXT, fontSize: 24 }}>{x.note}</div>}</div><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg></div>; })}
    {props.maskot && <Img src={staticFile(props.maskot)} style={{ height: 210, justifySelf: 'center' }} />}
  </div></>;
};
export const KOMPONEN: Record<string, (p: P) => any> = { Checklist, Langkah, Banding, Angka, Istilah, Ajakan };
export const UI = ({ name, ...r }: P & { name: string }) => { const X = KOMPONEN[name]; if (!X) throw Error(`Komponen ui "${name}" tidak ada`); return <X {...r} />; };
