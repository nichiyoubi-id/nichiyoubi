import '@fontsource-variable/plus-jakarta-sans/index.css';
import '@fontsource-variable/rubik/index.css';
import '@fontsource-variable/lexend/index.css';
import '@fontsource-variable/noto-sans-jp/index.css';
import { useEffect, useState } from 'react';
import { AbsoluteFill, Composition, continueRender, delayRender, useCurrentFrame, useVideoConfig } from 'remotion';
import { Subtitle, Wajah } from './Dasar';
import { CAPY, SEMPIT } from './theme';
import { Layar } from './Layar';
import { Tempel } from './Tempel';
import { Props } from './types';

const Main = (p: Props) => {
  const t = useCurrentFrame() / useVideoConfig().fps, [h] = useState(() => delayRender('Memuat font'));
  useEffect(() => { const s = JSON.stringify(p.scenes) + p.captions.map(c => c.t).join('') + '0123456789'; Promise.all(['700 40px "Plus Jakarta Sans Variable"', '400 40px "Plus Jakarta Sans Variable"', '800 40px "Rubik Variable"', '400 40px "Lexend Variable"', '600 40px "Lexend Variable"', '700 40px "Noto Sans JP Variable"', '400 40px "Noto Sans JP Variable"'].map(f => document.fonts.load(f, s))).then(() => continueRender(h)); }, []);
  const n = Math.max(0, p.scenes.findIndex(s => t < s.end - 1e-4)), i = t >= p.scenes[p.scenes.length - 1].end ? p.scenes.length - 1 : n, s = p.scenes[i];
  return <AbsoluteFill style={{ background: '#000' }}>
    {s.tata !== 'penuh' && <Wajah p={p} s={s} t={t} />}
    {s.tata !== 'wajah' && <div style={{ position: 'absolute', inset: '0 0 auto 0', height: s.tata === 'bagi' ? 1000 : 1920, overflow: 'hidden' }}><Layar p={p} i={i} t={t} /><Tempel p={p} s={s} t={t} /></div>}
    {s.tata === 'wajah' && <Tempel p={p} s={s} t={t} />}
    <Subtitle list={p.captions} t={t} y={s.tata === 'wajah' && p.face.ruang < 470 ? SEMPIT : CAPY[s.tata]} />
  </AbsoluteFill>;
};
const kosong: Props = { fps: 30, duration: 1, video: '', scenes: [], captions: [], face: { w: 1, h: 1, cropW: 1, fullW: 1, ruang: 600, dagu: 1000, latar: 'terang', keys: [] }, shots: {} };
export const Root = () => <Composition id="NichiYoubi" component={Main} width={1080} height={1920} fps={30} durationInFrames={30} defaultProps={kosong}
  calculateMetadata={({ props }) => ({ fps: props.fps, durationInFrames: Math.max(1, Math.floor(props.duration * props.fps)) })} />;
