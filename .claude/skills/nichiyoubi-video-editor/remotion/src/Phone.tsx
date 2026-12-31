import { AbsoluteFill, Img, OffthreadVideo, Sequence, staticFile, useVideoConfig } from 'remotion';
import { C, HEAD, PH, PX, PY, TOP, W, inout, pulse, ramp, tone } from './theme';
import { Move, Props, Rect, Scene, Shot } from './types';
import { UI } from './ui';

const DUR = 0.75; // lama gerak kamera
type Cam = { scroll: number; z: number; fx: number; fy: number };
const geo = (sh?: Shot) => { const k = PH.w / (sh?.w || 390); const top = PH.status + (sh?.topH || 0) * k; return { k, top, view: (TOP - PY - top) / k, hd: sh?.topH || 0 }; };

/** Kamera pada waktu t: setiap gerakan mendorong keadaan sebelumnya ke sasaran baru. */
export function camera(sc: Scene, sh: Shot | undefined, t: number, init?: Cam): Cam {
  const { k, top, view, hd } = geo(sh);
  const home: Cam = { scroll: 0, z: 1, fx: W / 2, fy: 560 };
  const maxS = sh ? Math.max(0, sh.h - hd - view) : 0;
  let s = init || home;
  const lerp = (a: Cam, b: Cam, p: number): Cam => ({ scroll: a.scroll + (b.scroll - a.scroll) * p, z: a.z + (b.z - a.z) * p, fx: a.fx + (b.fx - a.fx) * p, fy: a.fy + (b.fy - a.fy) * p });
  const aim = (r0: Rect, z: number): Cam => {
    const r = { ...r0, y: r0.y - hd }; // koordinat halaman menghitung bilah atas; layar tidak
    const tall = r.h > view * 0.7;
    const scroll = Math.min(maxS, Math.max(0, tall ? r.y - 14 : r.y + r.h / 2 - view * 0.42));
    const vis = Math.min(r.h, view * 0.8);
    // fokus vertikal: tengah elemen di layar; horizontal hanya digeser sebatas tepi layar HP
    return { scroll, z, fx: Math.min(PX + PH.w - W / 2 / z + 60, Math.max(PX + W / 2 / z - 60, PX + (r.x + r.w / 2) * k)) || W / 2, fy: PY + top + (r.y - scroll + vis / 2) * k };
  };
  for (const m of sc.moves) {
    if (m.at > t) break;
    let g: Cam | null = null;
    if (m.do === 'scroll') g = aim(m.rect, 1);
    else if (m.do === 'zoom') g = aim(m.rect, m.scale);
    else if (m.do === 'highlight' || m.do === 'click') g = aim(m.rect, Math.max(s.z, 1.06));
    else if (m.do === 'reset') g = home;
    if (g) s = lerp(s, g, ramp(t, m.at, DUR, inout));
  }
  return s;
}

const Status = ({ dark }: { dark: boolean }) => (
  <div style={{ position: 'absolute', inset: '0 0 auto 0', height: PH.status, background: dark ? C.nv0 : C.iv, color: dark ? '#fff' : C.tx, fontFamily: HEAD, fontWeight: 700, fontSize: 23, zIndex: 5 }}>
    <span style={{ position: 'absolute', left: 52, top: 12 }}>9:41</span>
    <div style={{ position: 'absolute', left: '50%', top: 11, width: 146, height: 31, marginLeft: -73, borderRadius: 20, background: '#000' }} />
    <svg style={{ position: 'absolute', right: 44, top: 15 }} width="76" height="22" viewBox="0 0 76 22" fill="currentColor"><rect x="0" y="12" width="5" height="8" rx="1.5" /><rect x="8" y="8" width="5" height="12" rx="1.5" /><rect x="16" y="3" width="5" height="17" rx="1.5" /><rect x="34" y="3" width="36" height="17" rx="5" fill="none" stroke="currentColor" strokeWidth="2" /><rect x="37" y="6" width="26" height="11" rx="2.5" /></svg>
  </div>
);

const Cursor = ({ m, x, y, t }: { m: Move; x: number; y: number; t: number }) => {
  const c = m.at + DUR + 0.15, inn = ramp(t, m.at + 0.15, DUR), tap = pulse(t, c, c + 0.3, 0.13), rip = ramp(t, c + 0.08, 0.6), o = Math.min(ramp(t, m.at + 0.1, 0.25), 1 - ramp(t, c + 0.8, 0.3));
  if (o <= 0) return null;
  return <>
    <div style={{ position: 'absolute', left: x - 70, top: y - 70, width: 140, height: 140, borderRadius: 99, border: `5px solid ${C.cy}`, background: 'rgba(25,169,214,.22)', transform: `scale(${rip})`, opacity: rip > 0 ? 1 - rip : 0 }} />
    <svg width="78" height="78" viewBox="0 0 24 24" style={{ position: 'absolute', left: x - 22 + (1 - inn) * 210, top: y - 8 + (1 - inn) * 250, opacity: o, transform: `scale(${1 - tap * 0.18})`, transformOrigin: '30% 10%', filter: 'drop-shadow(0 8px 12px rgba(8,16,30,.5))' }}>
      <path d="M9 11V4.6a1.6 1.6 0 0 1 3.2 0V10l.2-.9a1.5 1.5 0 0 1 2.9.5l.2.5a1.5 1.5 0 0 1 2.7.7l.1.5a1.4 1.4 0 0 1 2.4 1v3.5c0 3.6-2.3 6.2-6 6.2-2.900 0-4.500-1.200-5.800-3.400L5.700 14.700a1.600 1.600 0 0 1 2.600-1.800L9 13.600Z" fill="#fff" stroke={C.nv0} strokeWidth="1.3" strokeLinejoin="round" /></svg>
  </>;
};

/** Isi layar HP dalam koordinat layar (lebar 640). */
const ScreenBody = ({ sc, sh, cam, t }: { sc: Scene; sh?: Shot; cam: Cam; t: number }) => {
  const { fps } = useVideoConfig(), { k, top, hd } = geo(sh), H = TOP + 400 - PY, s = sc.screen;
  if (s.type === 'ui') return <div style={{ position: 'absolute', inset: 0, background: C.iv }}><Status dark /><div style={{ position: 'absolute', left: 0, right: 0, top: PH.status, bottom: 0 }}><UI name={s.component} props={s.props} t={t} start={sc.start} /></div></div>;
  if (s.type === 'video') return <div style={{ position: 'absolute', inset: 0, background: C.nv0 }}><Status dark /><Sequence from={Math.round(sc.start * fps)} layout="none"><OffthreadVideo muted src={staticFile(s.src)} trimBefore={Math.round((s.from || 0) * fps)} style={{ position: 'absolute', top: PH.status, left: 0, width: PH.w, height: TOP - PY - PH.status, objectFit: s.fit || 'cover', objectPosition: 'top' }} /></Sequence></div>;
  if (!sh) return null;
  const Y = (y: number) => top + (y - hd - cam.scroll) * k;
  const hl = sc.moves.filter((m): m is Extract<Move, { do: 'highlight' }> => m.do === 'highlight' && t >= m.at && t < m.until);
  return <div style={{ position: 'absolute', inset: 0, height: H, background: sh.bg, overflow: 'hidden' }}>
    <Img src={staticFile(sh.src)} style={{ position: 'absolute', left: 0, top: 0, width: PH.w, height: sh.h * k, transform: `translateY(${Y(0)}px)` }} />
    {sc.moves.map((m, i) => m.do === 'click' && m.after && t >= m.at + DUR + 0.22 && <Img key={'a' + i} src={staticFile(m.after)} style={{ position: 'absolute', left: 0, top: 0, width: PH.w, height: sh.h * k, transform: `translateY(${Y(0)}px)` }} />)}
    {hl.map((m, i) => { const p = pulse(t, m.at + 0.35, m.until, 0.35), pad = 7 + (1 - p) * 22, x0 = Math.max(6, m.rect.x * k - pad), x1 = Math.min(PH.w - 6, (m.rect.x + m.rect.w) * k + pad); return <div key={i} style={{ position: 'absolute', left: x0, top: Y(m.rect.y) - pad, width: x1 - x0, height: m.rect.h * k + pad * 2, borderRadius: 18, opacity: p, border: `5px solid ${C.cy}`, boxShadow: `0 0 34px 4px rgba(85,213,244,.75), 0 0 0 3000px rgba(10,20,36,.5)` }} />; })}
    {sh.top && <Img src={staticFile(sh.top)} style={{ position: 'absolute', left: 0, top: PH.status, width: PH.w, height: sh.topH * k }} />}
    <Status dark={!!sh.top} />
    {sc.moves.map((m, i) => m.do === 'click' && t >= m.at && <Cursor key={i} m={m} t={t} x={(m.rect.x + m.rect.w / 2) * k} y={Y(m.rect.y + m.rect.h / 2)} />)}
  </div>;
};

const Popup = ({ m, t }: { m: Extract<Move, { do: 'popup' }>; t: number }) => {
  const a = ramp(t, m.at, 0.45), b = ramp(t, m.until - 0.3, 0.3, inout), c = tone(m.tone), side = m.side || 'tengah';
  const pos = side === 'kiri' ? { left: 40 } : side === 'kanan' ? { right: 40 } : { left: 0, right: 0, margin: '0 auto', width: 'fit-content' as const };
  return <div style={{ position: 'absolute', top: 690, ...pos, maxWidth: 860, opacity: Math.min(a * 1.6, 1) * (1 - b), transform: `translateY(${(1 - a) * 90 + b * 30}px) scale(${0.86 + a * 0.14})`, display: 'flex', alignItems: 'center', gap: 26, padding: '22px 34px', borderRadius: 28, background: 'linear-gradient(160deg,#1A3150,#0D1A2C)', border: `3px solid ${c}`, boxShadow: `0 26px 60px rgba(4,10,20,.65), 0 0 34px ${c}55`, fontFamily: HEAD, color: '#fff' }}>
    {m.value && <div style={{ fontSize: 78, fontWeight: 800, color: c, lineHeight: 1, whiteSpace: 'nowrap', letterSpacing: -1 }}>{m.value}</div>}
    <div><div style={{ fontSize: 36, fontWeight: 700, lineHeight: 1.18 }}>{m.title}</div>{m.note && <div style={{ fontSize: 26, fontWeight: 500, color: '#B6C3D4', marginTop: 5, lineHeight: 1.25 }}>{m.note}</div>}</div>
  </div>;
};
const Badge = ({ m, t }: { m: Extract<Move, { do: 'badge' }>; t: number }) => {
  const a = ramp(t, m.at, 0.35), b = ramp(t, m.until - 0.25, 0.25);
  return <div style={{ position: 'absolute', right: 70, top: 232, padding: '16px 34px', borderRadius: 20, background: tone(m.tone), color: C.nv0, fontFamily: HEAD, fontWeight: 800, fontSize: 48, opacity: Math.min(1, a * 2) * (1 - b), transform: `rotate(-8deg) scale(${1.5 - a * 0.5})`, boxShadow: `0 0 44px ${tone(m.tone)}88, 0 18px 40px rgba(4,10,20,.5)` }}>{m.text}</div>;
};

const Ghost = ({ src, side, t }: { src: string; side: 1 | -1; t: number }) => (
  <div style={{ position: 'absolute', top: 330 + Math.sin(t * 0.7 + side) * 8, left: side < 0 ? -190 : W - 230, width: 420, height: 800, borderRadius: 46, overflow: 'hidden', border: `9px solid ${C.nv2}`, transform: `rotate(${side * 9}deg)`, filter: 'blur(9px) brightness(.42)' }}><Img src={staticFile(src)} style={{ width: '100%' }} /></div>
);

/** Seluruh layar atas (0..960). */
export const TopHalf = ({ p, t }: { p: Props; t: number }) => {
  const T = 0.5, i = Math.max(0, p.scenes.findIndex(s => t < s.end)), idx = t >= p.scenes[p.scenes.length - 1].end ? p.scenes.length - 1 : i;
  const key = (s: Scene) => 'shot' in s.screen ? s.screen.shot : null, shot = (s: Scene) => { const q = key(s); return q ? p.shots[q] : undefined; };
  // adegan berurutan di halaman yang sama = satu gerakan kamera tanpa ganti HP
  const same = (n: number) => n > 0 && !!key(p.scenes[n]) && key(p.scenes[n]) === key(p.scenes[n - 1]);
  const camAt = (n: number, tt: number): Cam => camera(p.scenes[n], shot(p.scenes[n]), tt, same(n) ? camAt(n - 1, p.scenes[n].start) : undefined);
  const cur = p.scenes[idx], q = same(idx) || idx === 0 ? 1 : ramp(t, cur.start, T), list = q < 1 ? [idx - 1, idx] : [idx];
  const srcs = [...new Set(p.scenes.map(s => shot(s)?.src).filter(Boolean))] as string[];
  return <AbsoluteFill style={{ height: TOP, overflow: 'hidden', background: `radial-gradient(70% 60% at 50% 58%,#1C4166 0%,${C.nv1} 55%,#0C1829 100%)` }}>
    <AbsoluteFill style={{ height: TOP, backgroundImage: 'radial-gradient(circle,rgba(85,213,244,.13) 1.6px,transparent 2px)', backgroundSize: '34px 34px', backgroundPosition: `0 ${-(t * 9) % 34}px` }} />
    {srcs.length > 0 && <><Ghost src={srcs[0]} side={-1} t={t} /><Ghost src={srcs[srcs.length - 1]} side={1} t={t} /></>}
    {list.map(n => {
      const s = p.scenes[n], out = n !== idx, tt = out ? Math.min(t, s.end) : t, cam = camAt(n, tt), intro = idx === 0 ? ramp(t, -0.25, 0.8) : 1;
      const float = Math.sin(t * 1.1) * 3.5, drift = 1 + 0.012 * Math.sin(t * 0.55), z = cam.z * drift;
      const y = (out ? -q * 60 : (1 - q) * 230) + (1 - intro) * 160 + float, o = out ? 1 - q : Math.min(1, q * 1.7) * intro, rot = out ? 0 : (1 - q) * 5;
      return <AbsoluteFill key={s.id} style={{ height: TOP, opacity: o, transform: `translateY(${y}px) rotate(${rot}deg)` }}>
        <div style={{ position: 'absolute', inset: 0, transformOrigin: '0 0', transform: `translate(${(W / 2 - cam.fx) * Math.min(1, (cam.z - 1) * 4) + W / 2 * (1 - z)}px,${(cam.z - 1) * -(cam.fy - 560) * 1.0 + 560 * (1 - z)}px) scale(${z})` }}>
          <div style={{ position: 'absolute', left: PX - PH.bez, top: PH.y, width: PH.w + PH.bez * 2, height: 1500, borderRadius: 84, background: 'linear-gradient(135deg,#4A6283,#1D3049 30%,#0B1524 70%,#3A5273)', boxShadow: '0 40px 90px rgba(3,8,16,.7), inset 0 0 0 2px rgba(255,255,255,.12)' }} />
          <div style={{ position: 'absolute', left: PX, top: PY, width: PH.w, height: 1472, borderRadius: 70, overflow: 'hidden', background: C.nv0 }}><ScreenBody sc={s} sh={shot(s)} cam={cam} t={tt} /></div>
        </div>
        {s.moves.map((m, j) => m.do === 'popup' && tt >= m.at && tt < m.until ? <Popup key={j} m={m} t={tt} /> : m.do === 'badge' && tt >= m.at && tt < m.until ? <Badge key={j} m={m} t={tt} /> : null)}
      </AbsoluteFill>;
    })}
    <Label p={p} idx={idx} t={t} />
  </AbsoluteFill>;
};

/** Label konteks kiri atas, berganti sesuai bab. */
const Label = ({ p, idx, t }: { p: Props; idx: number; t: number }) => {
  let a = idx; while (a > 0 && p.scenes[a - 1].label === p.scenes[idx].label) a--;
  const q = ramp(t, p.scenes[a].start + 0.05, 0.4);
  return <><div style={{ position: 'absolute', inset: '0 0 auto 0', height: 230, background: 'linear-gradient(#0C1829 45%,rgba(12,24,41,0))' }} />
    <div style={{ position: 'absolute', left: 44, top: 104, height: 58, display: 'flex', alignItems: 'center', gap: 15, padding: '0 24px 0 20px', borderRadius: 16, background: 'rgba(13,26,44,.92)', border: '2px solid rgba(85,213,244,.4)', fontFamily: HEAD, fontSize: 29, color: '#fff', whiteSpace: 'nowrap', boxShadow: '0 10px 26px rgba(3,8,16,.45)' }}>
      <i style={{ width: 14, height: 14, borderRadius: 9, background: C.cy2, boxShadow: `0 0 ${10 + 8 * Math.sin(t * 4)}px ${C.cy2}` }} />
      <span style={{ fontWeight: 700, opacity: q, transform: `translateY(${(1 - q) * 16}px)` }}>{p.scenes[idx].label}</span>
      <span style={{ width: 2, height: 26, background: 'rgba(255,255,255,.28)' }} /><span style={{ fontWeight: 500, color: '#B6C3D4' }}>{p.brand}</span>
    </div></>;
};
