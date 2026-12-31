#!/usr/bin/env node
/* nichiyoubi-video-editor. Bantuan: node nyv.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { SKILL, REM, PY, chrome, die, probe, read, req, sh, siteRoot, write } from './lib.mjs';
import { index, login } from './site.mjs';
import { mapScenes } from './map_scenes.mjs';
import { build } from './build.mjs';

const [cmd, ...rest] = process.argv.slice(2), pos = [], o = {};
for (let i = 0; i < rest.length; i++) if (rest[i].startsWith('--')) { const k = rest[i].slice(2); o[k] = rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[++i] : true; } else pos.push(rest[i]);
const HELP = `node nyv.mjs <perintah>
  siapkan <input.mp4> [--naskah script.txt] [--nama x] [--online]   langkah 1-2: transkrip, wajah, indeks situs, draf adegan
  cek     <folder> [--fps 30|60] [--ulang]                          periksa scenes.json + tangkap layar situs
  intip   <folder> [--di 3,12.5,20]                                 gambar diam (default: tengah setiap adegan)
  render  <folder> [--fps 30|60] [--draf]                           MP4 1080x1920 + pemeriksaan hasil
  cari    <folder> "kata"                                           cari teks di indeks situs
  bingkai <folder> --kepala 0.60                                    jarak wajah: 0.50 jauh, 0.60 sampai dada, 0.72 dekat
  login                                                             simpan sesi Premium (Chrome di komputermu)`;
const dir = pos[0] && path.resolve(pos[0]), f = n => path.join(dir, n);
const CLI = path.join(REM, 'node_modules/@remotion/cli/remotion-cli.js');
const remotion = a => { const b = chrome(true); sh(process.execPath, [CLI, ...a, '--public-dir', f('public'), '--props', f('props.json'), '--log', 'error', ...(b ? ['--browser-executable', b] : [])], { cwd: REM }); };
const still = async (list, scale, out) => { // satu bundel, satu browser, 3 gambar sekaligus
  const { bundle } = req('@remotion/bundler'), R = req('@remotion/renderer'), p = read(f('props.json')), browserExecutable = chrome(true);
  const serveUrl = await bundle({ entryPoint: path.join(REM, 'src/index.ts'), publicDir: f('public') }), puppeteerInstance = await R.openBrowser('chrome', { browserExecutable, logLevel: 'error' });
  const composition = await R.selectComposition({ serveUrl, id: 'NichiYoubi', inputProps: p, puppeteerInstance, browserExecutable, logLevel: 'error' }); fs.mkdirSync(out, { recursive: true });
  const q = [...list]; await Promise.all([0, 1, 2].map(async () => { while (q.length) { const t = q.shift(); await R.renderStill({ serveUrl, composition, inputProps: p, puppeteerInstance, browserExecutable, logLevel: 'error', scale, imageFormat: 'jpeg', frame: Math.max(0, Math.min(composition.durationInFrames - 1, Math.round(t * p.fps))), output: path.join(out, `${t.toFixed(2).padStart(6, '0')}.jpg`) }); } }));
  await puppeteerInstance.close({ silent: true }); fs.rmSync(serveUrl, { recursive: true, force: true });
};

if (cmd === 'siapkan') {
  const src = path.resolve(pos[0] || die('beri file video')); if (!fs.existsSync(src)) die(`tidak ada: ${src}`);
  const root = siteRoot() || process.cwd(), nama = (o.nama || path.basename(src).replace(/\.\w+$/, '')).replace(/[^\w-]/g, '-').slice(0, 40), d = path.join(root, 'video-output', nama), g = n => path.join(d, n);
  fs.mkdirSync(g('public'), { recursive: true });
  const i = probe(src); if (!i.v) die('file ini tidak punya gambar'); if (!i.a) die('file ini tidak punya suara');
  const hdr = /arib-std-b67|smpte2084/.test(i.v.color_transfer || ''), fps = i.fps >= 49 ? 60 : 30;
  const vf = [hdr && 'zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv', `fps=${fps}`, "scale='if(gt(min(iw,ih),1080),if(gt(iw,ih),-2,1080),iw)':'if(gt(min(iw,ih),1080),if(gt(iw,ih),1080,-2),ih)':flags=lanczos", 'crop=trunc(iw/2)*2:trunc(ih/2)*2', 'format=yuv420p'].filter(Boolean).join(',');
  console.log(`Video: ${i.v.width}x${i.v.height} ${i.fps.toFixed(1)}fps ${i.dur.toFixed(1)} detik${hdr ? ' (HDR, diubah ke SDR)' : ''}`);
  write(g('sumber.json'), { src });
  // Empat pekerjaan ini tidak saling menunggu, kecuali wajah (butuh video.mp4)
  const jalan = (c, a) => new Promise((ok, no) => { const p = spawn(c, a); let out = '', e = ''; p.stdout.on('data', d => out += d); p.stderr.on('data', d => e += d); p.on('error', no); p.on('close', k => k ? no(Error(`${path.basename(a[0]?.endsWith?.('.py') ? a[0] : c)}: ${e.slice(-800)}`)) : ok(out.trim())); });
  const video = async () => { await jalan('ffmpeg', ['-v', 'error', '-y', '-i', src, '-map', '0:v:0', '-vf', vf, '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', '-g', '30', '-movflags', '+faststart', g('public/video.mp4')]); return jalan(PY, [path.join(SKILL, 'scripts/face_track.py'), g('public/video.mp4'), g('face.json'), ...(o.kepala ? [String(o.kepala)] : [])]); };
  const suara = () => jalan(PY, [path.join(SKILL, 'scripts/transcribe.py'), src, g('transcript.json'), ...(o.naskah ? ['--script', path.resolve(o.naskah)] : []), ...(o.mesin ? ['--engine', o.mesin] : [])]);
  const [wajah, teks, pages] = await Promise.all([video(), suara(), index(g('situs.json'), !!o.online)]).catch(e => die(e.message));
  console.log(teks.split('\n').filter(x => !/^sandbox image/.test(x)).join('\n') + '\n' + wajah);
  if (fs.existsSync(g('scenes.json')) && !o.timpa) console.log('scenes.json lama dipertahankan (pakai --timpa untuk draf baru).');
  else { write(g('scenes.json'), mapScenes(read(g('transcript.json')), pages)); console.log('Draf adegan: scenes.json (tinjau dulu sebelum render)'); }
  console.log('Folder kerja: ' + d);
} else if (cmd === 'cek') { if (!await build(dir, { fps: +o.fps || 0, capture: o.ulang ? 'ulang' : true })) process.exit(1); }
else if (cmd === 'intip') {
  const p = await build(dir, { fps: +o.fps || 0 }); if (!p) process.exit(1);
  const t = o.di ? String(o.di).split(',').map(Number) : p.scenes.map(s => (s.start + Math.min(s.end, p.duration)) / 2), out = f('intip'); fs.rmSync(out, { recursive: true, force: true });
  await still(t, 0.5, out);
  sh('ffmpeg', ['-v', 'error', '-y', '-pattern_type', 'glob', '-i', path.join(out, '*.jpg'), '-vf', `tile=${Math.min(5, t.length)}x${Math.ceil(t.length / 5)}`, '-frames:v', '1', f('intip.jpg')]); console.log(f('intip.jpg'));
} else if (cmd === 'render') {
  const p = await build(dir, { fps: o.draf ? 30 : +o.fps || 0 }); if (!p) process.exit(1);
  const { src } = read(f('sumber.json')), bisu = f('.bisu.mp4'), out = f(o.draf ? 'draf.mp4' : 'output.mp4'), t0 = Date.now();
  remotion(['render', 'src/index.ts', 'NichiYoubi', bisu, '--muted', '--codec', 'h264', '--crf', o.draf ? '26' : '17', '--pixel-format', 'yuv420p', '--color-space', 'bt709', '--image-format', 'jpeg', '--jpeg-quality', '92', '--concurrency', '100%', '--timeout', '90000', ...(o.draf ? ['--scale', '0.5'] : [])]);
  // Suara: loudnorm dua tahap ke -14 LUFS
  const N = 'loudnorm=I=-14:TP=-1.5:LRA=11', m = JSON.parse(/\{[^{}]+\}\s*$/.exec(spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', src, '-map', '0:a:0', '-af', N + ':print_format=json', '-f', 'null', '-'], { encoding: 'utf8' }).stderr)[0]);
  sh('ffmpeg', ['-v', 'error', '-y', '-i', bisu, '-i', src, '-map', '0:v', '-map', '1:a:0', '-af', `${N}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,aresample=48000`, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', String(p.duration), '-movflags', '+faststart', out]); fs.unlinkSync(bisu);
  const q = probe(out), bad = [], lu = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', out, '-af', 'ebur128', '-vf', 'blackdetect=d=0.2:pic_th=0.97', '-f', 'null', '-'], { encoding: 'utf8' }).stderr, I = +/I:\s+(-?[\d.]+) LUFS\s+Threshold[\s\S]*$/.exec(lu.slice(lu.lastIndexOf('Summary')))?.[1];
  if (!o.draf && (q.v.width !== 1080 || q.v.height !== 1920)) bad.push(`ukuran ${q.v.width}x${q.v.height}`); if (Math.abs(q.fps - p.fps) > 0.1) bad.push(`fps ${q.fps}`); if (Math.abs(q.dur - p.duration) > 0.15) bad.push(`durasi ${q.dur} vs ${p.duration}`); if (!q.a) bad.push('tanpa suara'); if (/black_start/.test(lu)) bad.push('ada layar hitam'); if (Math.abs(I + 14) > 1.5) bad.push(`kenyaringan ${I} LUFS`);
  sh('ffmpeg', ['-v', 'error', '-y', '-i', out, '-vf', `fps=${(20 / p.duration).toFixed(4)},scale=270:-1,tile=10x2`, '-frames:v', '1', f('lembar.jpg')]);
  console.log(`${bad.length ? 'PERIKSA: ' + bad.join('; ') : 'Lulus pemeriksaan'} | ${q.v.width}x${q.v.height} ${q.fps}fps ${q.dur.toFixed(1)}dtk ${I} LUFS ${(fs.statSync(out).size / 1e6).toFixed(1)}MB | render ${((Date.now() - t0) / 1000).toFixed(0)} detik\n${out}\nLembar periksa: ${f('lembar.jpg')}`); if (bad.length) process.exit(1);
} else if (cmd === 'bingkai') sh(PY, [path.join(SKILL, 'scripts/face_track.py'), f('public/video.mp4'), f('face.json'), String(o.kepala || 0.6)], { stdio: ['ignore', 'inherit', 'ignore'] });
else if (cmd === 'cari') { const q = String(pos[1] || '').toLowerCase(); for (const p of read(f('situs.json'))) p.blocks.filter(b => b.toLowerCase().includes(q)).slice(0, 4).forEach(b => console.log(`#${p.route}  teks:${b}`)); }
else if (cmd === 'login') await login();
else console.log(HELP);
