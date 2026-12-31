import { OffthreadVideo, staticFile } from 'remotion';
import { C, HEAD, LINE, W, ramp } from './theme';
import { Caption, Face, Props } from './types';

function crop(f: Face, t: number) {
  const k = f.keys; let i = k.length - 1; while (i > 0 && k[i].t > t) i--;
  const a = k[i], b = k[i + 1]; if (!b || b.cut) return a;
  const q = Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))); return { x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q };
}
/** Layar bawah: video asli, jendela potong mengikuti wajah. */
export const Bottom = ({ p, t }: { p: Props; t: number }) => {
  const s = W / p.face.cropW, c = crop(p.face, t);
  return <div style={{ position: 'absolute', left: 0, top: LINE, width: W, height: 960, overflow: 'hidden', background: '#000' }}>
    <OffthreadVideo muted src={staticFile(p.video)} style={{ position: 'absolute', left: 0, top: 0, maxWidth: 'none', width: p.face.w * s, height: p.face.h * s, transform: `translate(${-c.x * s}px,${-c.y * s}px)` }} />
    <div style={{ position: 'absolute', inset: '0 0 auto 0', height: 110, background: 'linear-gradient(rgba(8,16,30,.5),transparent)' }} />
  </div>;
};
/** Subtitle di garis batas, area y 900-1020. */
export const Captions = ({ list, t }: { list: Caption[]; t: number }) => {
  const c = list.find(x => t >= x.s && t < x.e);
  return <>
    <div style={{ position: 'absolute', left: 0, right: 0, top: LINE - 3, height: 6, background: `linear-gradient(90deg,${C.nv1},${C.cy2} 30%,${C.cy2} 70%,${C.nv1})`, boxShadow: '0 0 20px rgba(85,213,244,.6)' }} />
    {c && (() => {
      const n = c.words.map(w => w.w).join(' ').length, size = Math.min(60, 1560 / n), a = ramp(t, c.s, 0.16);
      return <div style={{ position: 'absolute', left: 0, right: 0, top: 900, height: 120, display: 'grid', placeItems: 'center' }}>
        <div style={{ height: 104, display: 'flex', alignItems: 'center', gap: size * 0.27, padding: '0 34px', borderRadius: 26, background: 'rgba(8,15,27,.88)', border: '2px solid rgba(85,213,244,.35)', fontFamily: HEAD, fontWeight: 800, fontSize: size, color: '#fff', whiteSpace: 'nowrap', textShadow: '0 3px 0 rgba(0,0,0,.55)', transform: `scale(${0.93 + a * 0.07})`, boxShadow: '0 14px 34px rgba(3,8,16,.5)' }}>
          {c.words.map((w, i) => { const on = t >= w.s && (t < w.e || (i === c.words.length - 1)) && t < (c.words[i + 1]?.s ?? 1e9); return <span key={i} style={{ color: on ? C.cy2 : '#fff' }}>{w.w}</span>; })}
        </div></div>;
    })()}
  </>;
};
