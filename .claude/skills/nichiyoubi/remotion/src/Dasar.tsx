/* Lapisan dasar: wajah kreator, subtitle, baris topik/sumber, media footage. */
import { Img, OffthreadVideo, Sequence, staticFile, useVideoConfig } from 'remotion';
import { C, CAP, H, LINE, W, ramp } from './theme';
import { Caption, Face, Layout, Media, Props, Scene } from './types';

function kunci(f: Face, t: number) {
  const k = f.keys; let i = k.length - 1; while (i > 0 && k[i].t > t) i--;
  const a = k[i], b = k[i + 1]; if (!b || b.cut) return a;
  const q = Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))), m = (n: 'x' | 'y' | 'fx' | 'fy') => a[n] + (b[n] - a[n]) * q;
  return { x: m('x'), y: m('y'), fx: m('fx'), fy: m('fy') };
}
/** Wajah: setengah bawah (bagi) atau satu layar (wajah). Zoom merayap pelan seperti referensi. */
export const Wajah = ({ p, s, t }: { p: Props; s: Scene; t: number }) => {
  const f = p.face, c = kunci(f, t), penuh = s.tata === 'wajah', cw = penuh ? f.fullW : f.cropW, k = W / cw, x = penuh ? c.fx : c.x, y = penuh ? c.fy : c.y;
  const z = penuh ? (s.zoom || 1) * (1 + 0.006 * Math.min(8, t - s.start)) : 1;
  return <div style={{ position: 'absolute', left: 0, top: penuh ? 0 : LINE, width: W, height: penuh ? H : H - LINE, overflow: 'hidden', background: '#000' }}>
    <div style={{ position: 'absolute', inset: 0, transform: `scale(${z})`, transformOrigin: `50% ${penuh ? f.ruang : 0}px` }}>
      <OffthreadVideo muted src={staticFile(p.video)} style={{ position: 'absolute', left: 0, top: 0, maxWidth: 'none', width: f.w * k, height: f.h * k, transform: `translate(${-x * k}px,${-y * k}px)` }} />
    </div></div>;
};
/** Subtitle: pil abu gelap, ganti seketika, tanpa sorot per kata. */
export const Subtitle = ({ list, t, y }: { list: Caption[]; t: number; y: number }) => {
  const c = list.find(x => t >= x.s && t < x.e); if (!c) return null;
  return <div style={{ position: 'absolute', left: 0, right: 0, top: y - 48, height: 96, display: 'grid', placeItems: 'center' }}>
    <div style={{ height: 94, display: 'flex', alignItems: 'center', padding: '0 25px 4px', borderRadius: 14, background: 'rgba(38,41,48,.9)', fontFamily: CAP, fontWeight: 700, fontSize: Math.min(60, 1640 / c.t.length), letterSpacing: -0.6, color: '#fff', whiteSpace: 'nowrap' }}>{c.t}</div></div>;
};
/** "• Topik, tanggal" di kiri, sumber gambar di kanan. */
export const Baris = ({ s, sumber }: { s: Scene; sumber?: string }) => !s.topik && !sumber ? null : <>
  <div style={{ position: 'absolute', inset: '0 0 auto 0', height: 190, background: 'linear-gradient(rgba(6,12,22,.9) 20%,rgba(6,12,22,.55) 60%,transparent)' }} />
  <div style={{ position: 'absolute', left: 58, right: 58, top: 42, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 30, fontFamily: CAP, color: '#fff', whiteSpace: 'nowrap' }}>
    <span style={{ fontWeight: 600, fontSize: 31, display: 'flex', alignItems: 'center', gap: 14 }}>{s.topik && <><i style={{ width: 10, height: 10, borderRadius: 9, background: C.cy2 }} />{s.topik}</>}</span>
    <span style={{ fontWeight: 400, fontSize: Math.min(25, 1150 / (sumber?.length || 1)), opacity: 0.88 }}>{sumber}</span></div></>;

/** Footage atau foto memenuhi wadahnya, mendekat pelan. */
export const Isi = ({ m, s, t }: { m: Media; s: Scene; t: number }) => {
  const { fps } = useVideoConfig(), st = { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: `${(m.focus ?? 0.5) * 100}% ${(m.focusY ?? 0.3) * 100}%` } as const;
  const z = (m.zoom || 1) * (1 + (m.jenis === 'foto' ? 0.014 : 0.006) * (t - s.start));
  return <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: C.nv0 }}><div style={{ position: 'absolute', inset: 0, transform: `scale(${z})`, transformOrigin: `${(m.focus ?? 0.5) * 100}% 35%` }}>
    {m.jenis === 'foto' ? <Img src={staticFile(m.src)} style={st} /> : <Sequence from={Math.round(s.start * fps)} layout="none"><OffthreadVideo muted src={staticFile(m.src)} trimBefore={Math.round((m.in || 0) * fps)} style={st} /></Sequence>}</div>
    {!!m.gelap && <div style={{ position: 'absolute', inset: 0, background: `rgba(6,12,22,${m.gelap * ramp(t, s.start, 0.5)})` }} />}</div>;
};
