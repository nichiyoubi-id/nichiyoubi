import { Easing, interpolate } from 'remotion';
// Token warna tema 4A situs (assets/css/theme-4a.css)
export const C = { nv0: '#101E32', nv1: '#14263F', nv2: '#203B5B', cy: '#19A9D6', cy2: '#55D5F4', iv: '#F5EFE3', cr: '#EAE1D2', wh: '#FFFFFF', tx: '#17283E', tx2: '#55657A', cyt: '#0B6F90', line: '#E2D7C5', ok: '#1E8456', no: '#C9566B', am: '#F2B54A' };
export const tone = (t?: string) => ({ hijau: '#3CCF8E', merah: '#FF7E8E', kuning: C.am } as Record<string, string>)[t || ''] || C.cy2;
export const HEAD = "'Outfit Variable','Noto Sans JP Variable',sans-serif";
export const BODY = "'Lexend Variable','Noto Sans JP Variable',sans-serif";
export const TEXT = "'Noto Sans JP Variable','Lexend Variable',sans-serif";
export const W = 1080, TOP = 960, LINE = 960;
// Geometri HP: lebar layar 640px video = 390px CSS. Bagian bawah HP sengaja melewati garis batas supaya teks besar.
export const PH = { y: 186, bez: 14, w: 640, status: 50 };
export const PX = (W - PH.w) / 2, PY = PH.y + PH.bez;
export const ease = Easing.bezier(0.22, 0.8, 0.24, 1);
export const inout = Easing.bezier(0.6, 0, 0.2, 1);
export const ramp = (t: number, a: number, d: number, e = ease) => interpolate(t, [a, a + d], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: e });
export const pulse = (t: number, a: number, b: number, d = 0.35) => Math.min(ramp(t, a, d), 1 - ramp(t, b - d, d));
