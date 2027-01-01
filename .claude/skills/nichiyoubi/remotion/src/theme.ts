import { Easing, interpolate } from 'remotion';
// Warna situs NichiYoubi (tema 4A) + stabilo dari gaya referensi
export const C = { nv0: '#101E32', nv1: '#14263F', nv2: '#203B5B', cy: '#19A9D6', cy2: '#55D5F4', iv: '#F5EFE3', cr: '#EAE1D2', wh: '#FFFFFF', tx: '#17283E', tx2: '#55657A', cyt: '#0B6F90', line: '#E2D7C5', ok: '#1E8456', no: '#C9566B', am: '#F2B54A', stabilo: '#F9D548' };
export const tone = (t?: string) => ({ hijau: '#3CCF8E', merah: '#FF7E8E', kuning: C.am } as Record<string, string>)[t || ''] || C.cy2;
export const CAP = "'Plus Jakarta Sans Variable','Noto Sans JP Variable',sans-serif"; // subtitle, label, kartu
export const BIG = "'Rubik Variable','Noto Sans JP Variable',sans-serif";             // judul besar
export const DOC = "'Lexend Variable','Noto Sans JP Variable',sans-serif";            // kutipan, dokumen
export const HEAD = CAP, BODY = DOC, TEXT = "'Noto Sans JP Variable','Lexend Variable',sans-serif";
// Ukuran hasil mengukur video referensi, dikalikan ke 1080x1920
export const W = 1080, H = 1920, LINE = 1000;
export const CAPY = { bagi: LINE, wajah: 1410, penuh: 1500 } as const;
export const SEMPIT = 1530; // subtitle wajah penuh bila ruang di atas kepala sempit: grafis menempati dada
export type Geo = { w: number; y: number; h: number; vis: number; status: number; bez: number };
export const GEO: Record<'bagi' | 'penuh', Geo> = {
  bagi: { w: 640, y: 122, h: 1480, vis: LINE - 122, status: 50, bez: 14 },   // bawah HP sengaja terpotong garis bagi: teks situs jadi besar
  penuh: { w: 770, y: 150, h: 1640, vis: 1290, status: 60, bez: 16 },        // vis berhenti di atas subtitle
};
export const ease = Easing.bezier(0.22, 0.8, 0.24, 1);
export const inout = Easing.bezier(0.6, 0, 0.2, 1);
export const ramp = (t: number, a: number, d: number, e = ease) => interpolate(t, [a, a + d], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: e });
export const pulse = (t: number, a: number, b: number, d = 0.35) => Math.min(ramp(t, a, d), 1 - ramp(t, b - d, d));
export const LATAR = `radial-gradient(75% 55% at 50% 62%,#1C4166 0%,${C.nv1} 52%,#0A1424 100%)`;
