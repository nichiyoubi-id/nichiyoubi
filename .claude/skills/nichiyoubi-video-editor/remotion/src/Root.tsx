import '@fontsource-variable/outfit/index.css';
import '@fontsource-variable/lexend/index.css';
import '@fontsource-variable/noto-sans-jp/index.css';
import { useEffect, useState } from 'react';
import { AbsoluteFill, Composition, continueRender, delayRender, useCurrentFrame, useVideoConfig } from 'remotion';
import { Bottom, Captions } from './Bottom';
import { TopHalf } from './Phone';
import { Props } from './types';

const Main = (p: Props) => {
  const t = useCurrentFrame() / useVideoConfig().fps;
  const [h] = useState(() => delayRender('Memuat font'));
  useEffect(() => { const s = JSON.stringify(p.scenes) + p.captions.map(c => c.words.map(w => w.w).join('')).join('') + '0123456789'; Promise.all(['800 40px "Outfit Variable"', '600 40px "Lexend Variable"', '700 40px "Noto Sans JP Variable"', '400 40px "Noto Sans JP Variable"'].map(f => document.fonts.load(f, s))).then(() => continueRender(h)); }, []);
  return <AbsoluteFill style={{ background: '#000' }}><Bottom p={p} t={t} /><TopHalf p={p} t={t} /><Captions list={p.captions} t={t} /></AbsoluteFill>;
};
const kosong: Props = { fps: 30, duration: 1, video: '', brand: '', scenes: [], captions: [], face: { w: 1, h: 1, cropW: 1, keys: [] }, shots: {} };
export const Root = () => <Composition id="NichiYoubi" component={Main} width={1080} height={1920} fps={30} durationInFrames={30} defaultProps={kosong}
  calculateMetadata={({ props }) => ({ fps: props.fps, durationInFrames: Math.max(1, Math.floor(props.duration * props.fps)) })} />;
