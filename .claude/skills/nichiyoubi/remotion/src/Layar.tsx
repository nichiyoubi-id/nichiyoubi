/* Layar bukti: mengisi setengah atas (bagi) atau satu layar (penuh). */
import { AbsoluteFill, Img, OffthreadVideo, Sequence, staticFile, useVideoConfig } from 'remotion';
import { C, BIG, CAP, CAPY, DOC, GEO, Geo, H, LATAR, LINE, W, inout, pulse, ramp, tone } from './theme';
import { Move, Props, Rect, Scene, Shot } from './types';
import { Baris, Isi } from './Dasar';
import { Stabilo } from './Tempel';
import { UI } from './ui';

const DUR = 0.75; // lama gerak kamera
type Cam = { scroll: number; z: number; fx: number; fy: number };
const geo = (g: Geo, sh?: Shot) => { const k = g.w / (sh?.w || 390), top = g.status + (sh?.topH || 0) * k; return { k, top, view: (g.vis - g.bez - top) / k, hd: sh?.topH || 0, px: (W - g.w) / 2, py: g.y + g.bez }; };
const lerp = (a: Cam, b: Cam, p: number): Cam => ({ scroll: a.scroll + (b.scroll - a.scroll) * p, z: a.z + (b.z - a.z) * p, fx: a.fx + (b.fx - a.fx) * p, fy: a.fy + (b.fy - a.fy) * p });

/** Kamera HP pada waktu t: setiap gerakan mendorong keadaan sebelumnya ke sasaran baru. */
function camera(g: Geo, sc: Scene, sh: Shot | undefined, t: number, init?: Cam): Cam {
  const { k, top, view, hd, px, py } = geo(g, sh), home: Cam = { scroll: 0, z: 1, fx: W / 2, fy: g.y + g.vis * 0.5 }, maxS = sh ? Math.max(0, sh.h - hd - view) : 0;
  let s = init || home;
  const aim = (r0: Rect, z: number): Cam => {
    const r = { ...r0, y: r0.y - hd }, tall = r.h > view * 0.7, scroll = Math.min(maxS, Math.max(0, tall ? r.y - 14 : r.y + r.h / 2 - view * 0.42)), vis = Math.min(r.h, view * 0.8);
    return { scroll, z, fx: Math.min(px + g.w - W / 2 / z + 60, Math.max(px + W / 2 / z - 60, px + (r.x + r.w / 2) * k)) || W / 2, fy: py + top + (r.y - scroll + vis / 2) * k };
  };
  for (const m of sc.moves) {
    if (m.at > t) break;
    // sudah terlihat jelas: tandai di tempat, jangan geser layar lagi
    if (/sorot|stabilo/.test(m.do) && s.scroll > 0) { const a = m.rect!.y - hd - s.scroll; if (a > view * 0.06 && a + m.rect!.h < view * 0.8) continue; }
    const q = m.do === 'scroll' ? aim(m.rect!, 1) : m.do === 'zoom' ? aim(m.rect!, m.scale!) : /sorot|stabilo|klik/.test(m.do) ? aim(m.rect!, Math.max(s.z, 1.06)) : m.do === 'reset' ? home : null;
    if (q) s = lerp(s, q, ramp(t, m.at, DUR, inout));
  }
  return s;
}
const Status = ({ g, dark = true }: { g: Geo; dark?: boolean }) => <div style={{ position: 'absolute', inset: '0 0 auto 0', height: g.status, background: dark ? C.nv0 : C.iv, color: dark ? '#fff' : C.tx, fontFamily: CAP, fontWeight: 700, fontSize: 23, zIndex: 5 }}>
  <span style={{ position: 'absolute', left: 52, top: g.status / 2 - 14 }}>9:41</span><div style={{ position: 'absolute', left: '50%', top: 11, width: 156, height: g.status - 18, marginLeft: -78, borderRadius: 24, background: '#000' }} />
  <svg style={{ position: 'absolute', right: 44, top: g.status / 2 - 11 }} width="76" height="22" viewBox="0 0 76 22" fill="currentColor"><rect x="0" y="12" width="5" height="8" rx="1.5" /><rect x="8" y="8" width="5" height="12" rx="1.5" /><rect x="16" y="3" width="5" height="17" rx="1.5" /><rect x="34" y="3" width="36" height="17" rx="5" fill="none" stroke="currentColor" strokeWidth="2" /><rect x="37" y="6" width="26" height="11" rx="2.5" /></svg></div>;
/** Ketukan: lingkaran putih transparan datang, menekan, menyebar. */
const Ketuk = ({ m, x, y, t, mouse }: { m: Move; x: number; y: number; t: number; mouse?: boolean }) => {
  const c = m.at + DUR + 0.15, inn = ramp(t, m.at + 0.15, DUR, inout), tap = pulse(t, c, c + 0.3, 0.13), rip = ramp(t, c + 0.06, 0.55), o = Math.min(ramp(t, m.at + 0.1, 0.25), 1 - ramp(t, c + 0.9, 0.3)); if (o <= 0) return null;
  const X = x + (1 - inn) * 260, Y = y + (1 - inn) * 320;
  return <><div style={{ position: 'absolute', left: x - 80, top: y - 80, width: 160, height: 160, borderRadius: 99, border: '5px solid #fff', boxShadow: '0 0 0 2px rgba(16,30,50,.35)', transform: `scale(${rip})`, opacity: rip > 0 ? 1 - rip : 0 }} />
    {mouse ? <svg width="54" height="54" viewBox="0 0 24 24" style={{ position: 'absolute', left: X - 6, top: Y - 4, opacity: o, transform: `scale(${1 - tap * 0.15})`, filter: 'drop-shadow(0 6px 8px rgba(0,0,0,.45))' }}><path d="M4 2l15 11.500-6.800.7 3.900 7.600-3.100 1.500-3.800-7.700L4 20Z" fill="#fff" stroke="#101E32" strokeWidth="1.2" strokeLinejoin="round" /></svg>
      : <div style={{ position: 'absolute', left: X - 37, top: Y - 37, width: 74, height: 74, borderRadius: 50, background: 'rgba(255,255,255,.72)', boxShadow: '0 6px 20px rgba(8,16,30,.5),inset 0 0 0 3px rgba(16,30,50,.25)', opacity: o, transform: `scale(${1 - tap * 0.28})` }} />}</>;
};
/** Stabilo di atas tangkapan layar: baris demi baris, koordinat asli halaman. */
const Marka = ({ m, t, k, Y }: { m: Move; t: number; k: number; Y: (y: number) => number }) => {
  const L = m.rect!.lines?.length ? m.rect!.lines : [m.rect!], tot = L.reduce((n, l) => n + l.w, 0), d = m.dur || Math.min(1.8, Math.max(0.5, tot / 420)), q = ramp(t, m.at + 0.45, d, n => n) * tot; let pos = 0;
  return <>{L.map((l, i) => { const w = Math.min(l.w, Math.max(0, q - pos)); pos += l.w; return w > 0 && <div key={i} style={{ position: 'absolute', left: (l.x - 2) * k, top: Y(l.y - 1), width: (w + 4) * k, height: (l.h + 2) * k, background: C.stabilo, mixBlendMode: 'multiply' }} />; })}</>;
};
const Bodi = ({ g, sc, sh, cam, t }: { g: Geo; sc: Scene; sh?: Shot; cam: Cam; t: number }) => {
  const { fps } = useVideoConfig(), { k, top, hd } = geo(g, sh), s = sc.layar, isi = { position: 'absolute', left: 0, right: 0, top: g.status, bottom: 0 } as const;
  if (s.type === 'ui') return <div style={{ position: 'absolute', inset: 0, background: C.iv }}><Status g={g} /><div style={isi}><div style={{ width: 640, transformOrigin: '0 0', transform: `scale(${g.w / 640})` }}><UI name={s.component} props={s.props} t={t} start={sc.start} /></div></div></div>;
  if (s.type === 'chat') return <Chat g={g} s={s} t={t} />;
  if (s.type === 'ajakan') return <Ajakan s={s} t={t} start={sc.start} k={g.w / 770} />;
  if (s.type === 'video') return <div style={{ position: 'absolute', inset: 0, background: C.nv0 }}><Status g={g} /><Sequence from={Math.round(sc.start * fps)} layout="none"><OffthreadVideo muted src={staticFile(s.src)} trimBefore={Math.round((s.from || 0) * fps)} style={{ position: 'absolute', top: g.status, left: 0, width: g.w, height: Math.min(g.vis, g.h) - g.status, objectFit: s.fit || 'cover', objectPosition: 'top' }} /></Sequence></div>;
  if (!sh) return null;
  const Y = (y: number) => top + (y - hd - cam.scroll) * k, im = (src: string, key?: string) => <Img key={key} src={staticFile(src)} style={{ position: 'absolute', left: 0, top: 0, width: g.w, height: sh.h * k, transform: `translateY(${Y(0)}px)` }} />;
  return <div style={{ position: 'absolute', inset: 0, background: sh.bg, overflow: 'hidden' }}>
    {im(sh.src)}{sc.moves.map((m, i) => m.do === 'klik' && m.after && t >= m.at + DUR + 0.22 && im(m.after, 'a' + i))}
    {sc.moves.map((m, i) => m.do === 'stabilo' && t >= m.at && <Marka key={i} m={m} t={t} k={k} Y={Y} />)}
    {sc.moves.map((m, i) => { if (m.do !== 'sorot' || t < m.at || t >= m.until!) return null; const r = m.rect!, p = pulse(t, m.at + 0.35, m.until!, 0.35), pad = 7 + (1 - p) * 22, x0 = Math.max(6, r.x * k - pad), x1 = Math.min(g.w - 6, (r.x + r.w) * k + pad); return <div key={i} style={{ position: 'absolute', left: x0, top: Y(r.y) - pad, width: x1 - x0, height: r.h * k + pad * 2, borderRadius: 18, opacity: p, border: `5px solid ${C.cy}`, boxShadow: '0 0 34px 4px rgba(85,213,244,.6),0 0 0 3000px rgba(10,20,36,.5)' }} />; })}
    {sh.top && <Img src={staticFile(sh.top)} style={{ position: 'absolute', left: 0, top: g.status, width: g.w, height: sh.topH * k }} />}<Status g={g} dark={!!sh.top} />
    {sc.moves.map((m, i) => m.do === 'klik' && t >= m.at && <Ketuk key={i} m={m} t={t} x={(m.rect!.x + m.rect!.w / 2) * k} y={Y(m.rect!.y + m.rect!.h / 2)} />)}</div>;
};
const Hp = ({ sc, sh, cam, t }: { sc: Scene; sh?: Shot; cam?: Cam; t: number }) => {
  const g = GEO[sc.tata as 'bagi' | 'penuh'], c = cam || camera(g, sc, sh, t), q = sc.layar.sambung ? 1 : ramp(t, sc.start - 0.08, 0.55), z = c.z, px = (W - g.w) / 2, full = sc.tata === 'penuh', r = full ? 92 : 76;
  return <div style={{ position: 'absolute', inset: 0, perspective: 2200 }}><div style={{ position: 'absolute', inset: 0, height: full ? H : LINE, transform: `translateY(${(1 - q) * 46 + Math.sin(t * 1.1) * 3}px) rotateY(${full ? Math.sin(t * 0.6) * 2.4 - (1 - q) * 7 : 0}deg) scale(${0.97 + q * 0.03})` }}>
    <div style={{ position: 'absolute', inset: 0, transformOrigin: '0 0', transform: `translate(${(W / 2 - c.fx) * Math.min(1, (z - 1) * 4) + W / 2 * (1 - z)}px,${-(z - 1) * c.fy}px) scale(${z})` }}>
      <div style={{ position: 'absolute', left: px - g.bez, top: g.y, width: g.w + g.bez * 2, height: g.h + g.bez * 2, borderRadius: r + g.bez, background: 'linear-gradient(135deg,#8C9BAE,#26384F 22%,#0B1524 70%,#6D7F96)', boxShadow: '0 40px 90px rgba(3,8,16,.65),inset 0 0 0 3px rgba(255,255,255,.22)' }} />
      <div style={{ position: 'absolute', left: px, top: g.y + g.bez, width: g.w, height: g.h, borderRadius: r, overflow: 'hidden', background: C.nv0 }}><Bodi g={g} sc={sc} sh={sh} cam={c} t={t} />{full && <div style={{ position: 'absolute', bottom: 15, left: '50%', width: 250, height: 8, marginLeft: -125, borderRadius: 9, background: '#fff', mixBlendMode: 'difference' }} />}</div>
    </div></div>
    {sc.moves.map((m, j) => m.do === 'popup' && t >= m.at && t < m.until! ? <Popup key={j} m={m} t={t} y={full ? 1180 : 745} /> : null)}</div>;
};
const Popup = ({ m, t, y }: { m: Move; t: number; y: number }) => { const a = ramp(t, m.at, 0.34), b = ramp(t, m.until! - 0.25, 0.25), c = tone(m.tone); return <div style={{ position: 'absolute', left: 0, right: 0, top: y, display: 'flex', justifyContent: 'center' }}><div style={{ display: 'flex', alignItems: 'center', gap: 26, maxWidth: 960, padding: '20px 32px 22px', background: 'rgba(16,30,50,.97)', borderLeft: `8px solid ${c}`, color: '#fff', fontFamily: CAP, boxShadow: '0 22px 50px rgba(4,10,20,.6)', opacity: a * (1 - b), transform: `translateY(${(1 - a) * 50}px)` }}>{m.value && <div style={{ fontFamily: BIG, fontSize: 82, fontWeight: 800, color: c, lineHeight: 1, whiteSpace: 'nowrap', letterSpacing: -2 }}>{m.value}</div>}<div><div style={{ fontSize: 37, fontWeight: 700, lineHeight: 1.18 }}>{m.title}</div>{m.note && <div style={{ fontSize: 27, color: '#C6D2E0', marginTop: 5 }}>{m.note}</div>}</div></div></div>; };

/** Percakapan. Wajib berlabel Ilustrasi (dipasang otomatis di baris topik). */
const Chat = ({ g, s, t }: { g: Geo; s: any; t: number }) => {
  const k = g.w / 640, ketik = s.items.some((q: any) => q.dari !== 'saya' && t >= q.at - 0.9 && t < q.at);
  return <div style={{ position: 'absolute', inset: 0, background: '#0A1512' }}><Status g={g} /><div style={{ position: 'absolute', left: 0, top: g.status, width: 640, transformOrigin: '0 0', transform: `scale(${k})`, fontFamily: CAP, color: '#fff' }}>
    <div style={{ height: 100, background: '#16262A', display: 'flex', alignItems: 'center', gap: 18, padding: '0 24px' }}><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.6"><path d="M15 4l-8 8 8 8" /></svg><div style={{ width: 62, height: 62, borderRadius: 40, background: '#8FA3B5', display: 'grid', placeItems: 'center' }}><svg width="40" height="40" viewBox="0 0 24 24" fill="#E8EEF3"><circle cx="12" cy="8.500" r="4.500" /><path d="M3.500 22c0-5 4-8 8.500-8s8.500 3 8.500 8Z" /></svg></div><div><div style={{ fontWeight: 700, fontSize: 31 }}>{s.nama}</div><div style={{ fontSize: 22, color: '#A9BAC4' }}>{ketik ? 'sedang mengetik...' : s.status || 'online'}</div></div></div>
    <div style={{ padding: '24px 22px', display: 'flex', flexDirection: 'column', gap: 14 }}>{s.items.map((q: any, i: number) => { const a = ramp(t, q.at, 0.22), saya = q.dari === 'saya'; if (t < q.at - 0.9 || (saya && t < q.at)) return null; const b = { alignSelf: saya ? 'flex-end' : 'flex-start', background: saya ? '#0F5A4A' : '#22343A', borderRadius: 20, padding: '15px 21px', maxWidth: 520 } as const;
      return t < q.at ? <div key={i} style={{ ...b, display: 'flex', gap: 9, padding: '22px 24px' }}>{[0, 1, 2].map(j => <i key={j} style={{ width: 12, height: 12, borderRadius: 9, background: '#C4D0D6', opacity: 0.35 + 0.65 * Math.max(0, Math.sin(t * 9 - j)) }} />)}</div>
        : <div key={i} style={{ ...b, fontSize: 31, fontWeight: 500, lineHeight: 1.28, transform: `scale(${0.94 + a * 0.06})`, transformOrigin: saya ? '100% 0' : '0 0', boxShadow: q.bahaya ? `inset 0 0 0 4px ${C.no}` : undefined }}>{q.t}</div>; })}</div></div></div>;
};
/** Penutup: logo, nama, QR (dibuat saat build), tombol alamat. */
const Ajakan = ({ s, t, start, k }: any) => { const A = (d: number) => { const a = ramp(t, start + d, 0.4); return { opacity: a, transform: `translateY(${(1 - a) * 30}px)` }; }; return <div style={{ position: 'absolute', inset: 0, background: LATAR, color: '#fff', textAlign: 'center', fontFamily: CAP }}><div style={{ position: 'absolute', left: 0, right: 0, top: 230 * k, width: 770, margin: '0 auto', transformOrigin: '50% 0', transform: `scale(${k})` }}>
  {s.logo && <Img src={staticFile(s.logo)} style={{ width: 200, height: 200, borderRadius: 48, ...A(0) }} />}<div style={{ fontWeight: 800, fontSize: 68, letterSpacing: -2, marginTop: 26, ...A(0.08) }}>{s.judul}</div>{s.sub && <div style={{ fontWeight: 500, fontSize: 36, color: C.cy2, marginTop: 8, ...A(0.16) }}>{s.sub}</div>}
  {s.qrPath && <div style={{ width: 400, margin: '44px auto 0', padding: 26, borderRadius: 26, background: '#fff', ...A(0.28) }}><svg viewBox={`0 0 ${s.qrN} ${s.qrN}`} style={{ display: 'block' }} shapeRendering="crispEdges"><path d={s.qrPath} fill={C.nv0} /></svg></div>}
  {s.tombol && <div style={{ display: 'inline-flex', alignItems: 'center', gap: 16, marginTop: 36, padding: '18px 40px 20px', borderRadius: 50, background: C.cy, color: '#fff', fontWeight: 700, fontSize: 40, boxShadow: `0 0 ${24 + 16 * Math.sin(t * 4)}px rgba(85,213,244,.6)`, ...A(0.4) }}>{s.tombol}<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.800"><path d="M6 18L18 6M8 6h10v10" /></svg></div>}</div></div>; };

/** Halaman dokumen memenuhi layar, sedikit miring; stabilo mengikuti ucapan. */
const Dokumen = ({ sc, sh, t }: { sc: Scene; sh?: Shot; t: number }) => {
  const s = sc.layar, V = sc.tata === 'penuh' ? H : LINE, mid = sc.tata === 'penuh' ? 760 : 520, drift = 1 + 0.008 * (t - sc.start), pudar = <div style={{ position: 'absolute', inset: 'auto 0 0 0', height: 130, background: 'linear-gradient(transparent,rgba(60,70,84,.55))' }} />;
  const wadah = (x: any) => <div style={{ position: 'absolute', inset: 0, height: V, background: s.teks ? '#fff' : sh?.bg, overflow: 'hidden' }}><div style={{ position: 'absolute', inset: 0, transformOrigin: '50% 50%', transform: `rotate(-1deg) scale(${1.05 * drift})` }}>{x}</div>{pudar}</div>;
  if (s.teks) return wadah(<div style={{ position: 'absolute', left: 62, right: 62, top: sc.tata === 'penuh' ? 330 : 150, fontFamily: DOC, fontSize: s.ukuran || 46, lineHeight: 1.5, letterSpacing: -0.6, color: '#14181F' }}>{s.judul && <div style={{ fontWeight: 600, fontSize: 56, lineHeight: 1.2, marginBottom: 22 }}>{s.judul}</div>}{s.teks.map((x: any, i: number) => <p key={i} style={{ margin: '0 0 26px' }}><Stabilo teks={x.t ?? x} t={t} at={x.at ?? sc.start + 0.6 + i} dur={x.dur} /></p>)}</div>);
  if (!sh) return null;
  const T = sc.moves.filter(m => m.rect), r0 = T[0]?.rect, k = W / (sh.w - 36), ox = -18 * k, ke = (r: Rect) => Math.max(sh.topH - 40 / k, r.y + Math.min(r.h, V * 0.6 / k) / 2 - mid / k);
  let y = r0 ? ke(r0) - 26 : sh.topH; T.forEach((m, i) => { y += (ke(m.rect!) - y) * ramp(t, i ? m.at - 0.2 : sc.start, i ? 0.7 : 1.1, inout); });
  return wadah(<div style={{ position: 'absolute', left: ox, top: 0, width: sh.w * k }}><Img src={staticFile(sh.src)} style={{ position: 'absolute', left: 0, top: 0, width: sh.w * k, height: sh.h * k, transform: `translateY(${-y * k}px)` }} />{T.map((m, i) => m.do === 'stabilo' && t >= m.at && <Marka key={i} m={{ ...m, at: m.at - 0.4 }} t={t} k={k} Y={v => (v - y) * k} />)}</div>);
};
/** Laptop berperspektif dengan kursor; layar mendekat ke sasaran. */
const Laptop = ({ sc, sh, t }: { sc: Scene; sh?: Shot; t: number }) => {
  const full = sc.tata === 'penuh', s = sc.layar, w = full ? 900 : 800, h = w * 0.625, k = w / 1024, y0 = full ? 600 : 230, x0 = (W - w) / 2, a = ramp(t, sc.start - 0.05, 0.6), m = sc.moves.find(q => q.do === 'klik' || q.do === 'zoom'), q = m ? ramp(t, m.at, 1.1, inout) : 0, r = m?.rect, z = 1 + q * ((m?.scale || 1.45) - 1), cx = r ? x0 + (r.x + r.w / 2) * k : W / 2, cy = r ? y0 + (r.y + r.h / 2) * k : y0 + h / 2;
  return <AbsoluteFill style={{ background: LATAR }}>{s.judul && <div style={{ position: 'absolute', left: 0, right: 0, top: full ? 400 - q * 30 : 112, textAlign: 'center', fontFamily: CAP, fontWeight: 800, fontSize: full ? 84 : 62, letterSpacing: -2.5, color: '#fff' }}>{s.judul.split('.')[0]}<span style={{ color: C.cy2 }}>{s.judul.includes('.') ? '.' + s.judul.split('.').slice(1).join('.') : ''}</span></div>}
    <div style={{ position: 'absolute', inset: 0, perspective: 2000 }}><div style={{ position: 'absolute', inset: 0, transformOrigin: '0 0', transform: `translate(${(W / 2 - cx * z) * q}px,${-(z - 1) * y0 - q * 40}px) scale(${z})` }}><div style={{ position: 'absolute', inset: 0, transformOrigin: `50% ${y0 + h}px`, transform: `translateY(${(1 - a) * 50}px) rotateY(${-5 + q * 4}deg) scale(${0.94 + a * 0.06})` }}>
      <div style={{ position: 'absolute', left: x0 - 14, top: y0 - 14, width: w + 28, height: h + 34, borderRadius: '26px 26px 6px 6px', background: '#0A0F18', boxShadow: 'inset 0 0 0 3px #8592A3' }} />
      <div style={{ position: 'absolute', left: x0, top: y0, width: w, height: h, borderRadius: 12, overflow: 'hidden', background: C.iv }}>{sh && <Img src={staticFile(sh.src)} style={{ width: w }} />}</div>
      <div style={{ position: 'absolute', left: x0 - 70, top: y0 + h + 18, width: w + 140, height: 74, clipPath: 'polygon(6% 0,94% 0,100% 82%,99% 100%,1% 100%,0 82%)', background: 'linear-gradient(#77838F,#C9D0D7 78%,#EEF1F4 80%,#8D97A3)' }}><div style={{ position: 'absolute', left: '9%', right: '9%', top: 6, height: 36, background: 'repeating-linear-gradient(90deg,#1A222D 0 42px,transparent 42px 47px),#4A5563' }} /></div>
      {m?.do === 'klik' && r && t >= m.at && <Ketuk m={m} x={cx} y={cy} t={t} mouse />}</div></div></div></AbsoluteFill>;
};
const Duo = ({ sc, t }: { sc: Scene; t: number }) => <>{[sc.layar.kiri, sc.layar.kanan].map((m: any, i: number) => { const a = ramp(t, sc.start + 0.1 + i * 0.12, 0.3); return <div key={i} style={{ position: 'absolute', top: 0, bottom: 0, left: i ? 543 : 0, width: 537, overflow: 'hidden' }}><Isi m={m} s={sc} t={t} />{m.nama && <div style={{ position: 'absolute', left: 30, top: sc.tata === 'penuh' ? 1240 : 790, padding: '12px 22px 14px 18px', borderLeft: `6px solid ${C.cy}`, background: 'rgba(16,30,50,.95)', fontFamily: CAP, color: '#fff', opacity: a }}><div style={{ fontWeight: 700, fontSize: 34 }}>{m.nama}</div>{m.peran && <div style={{ fontSize: 25, color: '#C6D2E0' }}>{m.peran}</div>}</div>}</div>; })}<div style={{ position: 'absolute', left: 537, top: 0, bottom: 0, width: 6, background: '#fff' }} /></>;
/** Kartu konten berjajar, bergeser ke kartu berikutnya. */
const Korsel = ({ sc, t }: { sc: Scene; t: number }) => {
  const s = sc.layar, full = sc.tata === 'penuh', w = full ? 810 : 620, h = full ? 1120 : 760, y = full ? 200 : 130, n = s.kartu.reduce((q: number, c: any, i: number) => i ? q + ramp(t, c.at - 0.15, 0.55, inout) : 0, 0), j = Math.round(n);
  return <AbsoluteFill style={{ background: LATAR }}>{s.kartu.map((c: any, i: number) => { const d = i - n; if (Math.abs(d) > 1.6) return null; return <div key={i} style={{ position: 'absolute', left: (W - w) / 2 + d * (w + 60), top: y, width: w, height: h, borderRadius: 30, overflow: 'hidden', background: C.nv0, border: '2px solid rgba(255,255,255,.2)', boxShadow: '0 30px 60px rgba(3,8,16,.55)', transform: `scale(${1 - Math.min(1, Math.abs(d)) * 0.06})` }}>
    {c.media && <Isi m={c.media} s={{ ...sc, start: c.media.jenis === 'foto' ? c.at : sc.start }} t={Math.max(t, c.at)} />}<div style={{ position: 'absolute', inset: 0, background: c.media ? 'linear-gradient(rgba(8,16,30,.45),transparent 25%,rgba(8,16,30,.2) 45%,rgba(8,16,30,.96) 82%)' : LATAR }} />
    {s.akun && <div style={{ position: 'absolute', left: 40, top: 32, fontFamily: CAP, fontWeight: 600, fontSize: 32, color: '#fff' }}>{s.akun}</div>}<div style={{ position: 'absolute', left: 44, right: 40, bottom: 56, fontFamily: BIG, fontWeight: 800, fontSize: full ? 72 : 54, lineHeight: 1.08, letterSpacing: -1.4, color: '#fff', textTransform: 'uppercase' }}>{c.judul}{c.aksen && <div style={{ color: C.cy2 }}>{c.aksen}</div>}</div></div>; })}
    <div style={{ position: 'absolute', left: 0, right: 0, top: y + h + 30, display: 'flex', justifyContent: 'center', gap: 12 }}>{s.kartu.map((_: any, i: number) => <i key={i} style={{ width: i === j ? 46 : 26, height: 7, borderRadius: 9, background: i === j ? '#fff' : 'rgba(255,255,255,.35)' }} />)}</div>
    {s.akun && full && <div style={{ position: 'absolute', left: 0, right: 0, top: CAPY.penuh + 90, textAlign: 'center', fontFamily: CAP, fontWeight: 600, fontSize: 40, color: '#fff' }}>{s.akun}</div>}</AbsoluteFill>;
};

export const Layar = ({ p, i, t }: { p: Props; i: number; t: number }) => {
  const sc = p.scenes[i], s = sc.layar, sh = s.shot ? p.shots[s.shot] : undefined, g = GEO[sc.tata as 'bagi' | 'penuh'];
  const sumber = sc.sumber ?? s.media?.credit ?? ([s.kiri?.credit, s.kanan?.credit].filter((x, n, a) => x && a.indexOf(x) === n).join(' · ') || undefined);
  // adegan berurutan di halaman yang sama = satu gerakan kamera tanpa HP masuk ulang
  const cam = (n: number, tt: number): Cam => camera(g, p.scenes[n], sh, tt, p.scenes[n].layar?.sambung ? cam(n - 1, p.scenes[n].start) : undefined);
  const hp = /^(site|image|video|ui|chat)$/.test(s.type) || (s.type === 'ajakan' && sc.tata === 'penuh');
  return <AbsoluteFill style={{ background: LATAR }}>
    {s.type === 'footage' && <Isi m={s.media} s={sc} t={t} />}{s.type === 'duo' && <Duo sc={sc} t={t} />}{s.type === 'dokumen' && <Dokumen sc={sc} sh={sh} t={t} />}{s.type === 'laptop' && <Laptop sc={sc} sh={sh} t={t} />}{s.type === 'korsel' && <Korsel sc={sc} t={t} />}
    {s.type === 'ajakan' && !hp && <Ajakan s={s} t={t} start={sc.start} k={0.84} />}{hp && <Hp sc={sc} sh={sh} cam={sh ? cam(i, t) : undefined} t={t} />}<Baris s={sc} sumber={sumber} /></AbsoluteFill>;
};
