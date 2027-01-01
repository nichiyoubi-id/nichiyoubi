#!/usr/bin/env node
/* Skill nichiyoubi. Bantuan: node ny.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { SKILL, REM, PY, chrome, die, probe, read, req, sh, siteRoot, write } from './lib.mjs';
import { index, login } from './site.mjs';
import { mapScenes } from './map_scenes.mjs';
import { build } from './build.mjs';

const [cmd, ...rest] = process.argv.slice(2), pos = [], o = {};
for (let i = 0; i < rest.length; i++) if (rest[i].startsWith('--')) { const k = rest[i].slice(2); o[k] = rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[++i] : true; } else pos.push(rest[i]);
const HELP = `node ny.mjs <perintah>
  siapkan <video> [--nama x] [--naskah script.txt] [--online] [--fps 30]  potong jeda, transkrip, wajah, indeks situs, draf adegan
          [--jeda 0.5 | --tanpa-potong] [--buang 12.3-15.1,40-42]   jeda lebih lama dari 0.5 dtk dipendekkan; --buang = take ulang (detik di video asli)
  footage <folder> cari|kategori|judul|intip|ambil ...              footage berlisensi dari Wikimedia Commons
  cari    <folder> "kata"                                           cari teks di indeks situs
  cek     <folder> [--ulang]                                        periksa scenes.json + tangkap layar situs
  intip   <folder> [--di 3,12.5,20]                                 gambar diam (bawaan: menjelang akhir setiap adegan)
  jernih  <folder> [--kuat 0.7] [--contoh 5]                        perjelas wajah rekaman 720p/1080p (lambat; --contoh = coba 2 detik dulu)
  render  <folder> [--fps 30|60] [--draf | --4k]                    MP4 1080x1920 + pemeriksaan hasil; --4k menambah output-4k.mp4
  bingkai <folder> --kepala 0.42                                    jarak wajah di layar bagi: 0.36 jauh, 0.42 referensi, 0.60 dekat
  login                                                             simpan sesi Premium (Chrome di komputermu)`;
const dir = pos[0] && path.resolve(pos[0]), f = n => path.join(dir, n), lacak = (d, k) => [path.join(SKILL, 'scripts/face_track.py'), path.join(d, 'public/video.mp4'), path.join(d, 'face.json'), ...(k ? [String(k)] : [])];
const still = async (list, scale, out) => { // satu bundel, satu browser, 3 gambar sekaligus
  const { bundle } = req('@remotion/bundler'), R = req('@remotion/renderer'), p = read(f('props.json')), browserExecutable = chrome(true);
  const serveUrl = await bundle({ entryPoint: path.join(REM, 'src/index.ts'), publicDir: f('public') }), puppeteerInstance = await R.openBrowser('chrome', { browserExecutable, logLevel: 'error' });
  const composition = await R.selectComposition({ serveUrl, id: 'NichiYoubi', inputProps: p, puppeteerInstance, browserExecutable, logLevel: 'error' }); fs.mkdirSync(out, { recursive: true });
  const q = [...list]; await Promise.all([0, 1, 2].map(async () => { while (q.length) { const t = q.shift(); await R.renderStill({ serveUrl, composition, inputProps: p, puppeteerInstance, browserExecutable, logLevel: 'error', scale, imageFormat: 'jpeg', frame: Math.max(0, Math.min(composition.durationInFrames - 1, Math.round(t * p.fps))), output: path.join(out, `${t.toFixed(2).padStart(6, '0')}.jpg`) }); } }));
  await puppeteerInstance.close({ silent: true }); fs.rmSync(serveUrl, { recursive: true, force: true });
};
/* Bagian yang disimpan: jeda dipendekkan dan bagian --buang dibuang. Batas dibulatkan ke frame. */
function simpan(src, dur, fps) {
  const buang = o.buang ? String(o.buang).split(',').map(x => x.split('-').map(Number)) : []; if (buang.some(b => b.length !== 2 || !(b[1] > b[0]))) die('--buang ditulis seperti 12.3-15.1,40-42');
  if (!o['tanpa-potong']) {
    const e = a => spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', src, '-map', '0:a:0', '-af', a, '-f', 'null', '-'], { encoding: 'utf8' }).stderr, I = +/I:\s+(-?[\d.]+) LUFS/.exec(e('ebur128=framelog=quiet'))[1], min = +o.jeda || 0.5, sisa = 0.11;
    const L = e(`highpass=f=90,silencedetect=n=${Math.max(-55, I - 19).toFixed(1)}dB:d=${min}`), a = [...L.matchAll(/silence_start: (-?[\d.]+)/g)].map(m => Math.max(0, +m[1])), b = [...L.matchAll(/silence_end: ([\d.]+)/g)].map(m => +m[1]);
    a.forEach((s, i) => { const z = b[i] ?? dur; buang.push([s < 0.05 ? 0 : s + sisa, z > dur - 0.05 ? Math.min(dur, s + 0.5) : z - sisa * 0.8]); if (z > dur - 0.05) buang.at(-1)[1] = dur, buang.at(-1)[0] = Math.min(dur, s + 0.5); });
  }
  const r = x => Math.round(x * fps) / fps, out = []; let p = 0; for (const [a, b] of buang.sort((x, y) => x[0] - y[0])) { if (r(a) - p >= 0.25) out.push([p, r(a)]); p = Math.max(p, r(b)); } if (dur - p >= 0.25) out.push([p, r(dur)]); return out;
}

if (cmd === 'siapkan') {
  const src = path.resolve(pos[0] || die('beri file video')); if (!fs.existsSync(src)) die(`tidak ada: ${src}`);
  const root = siteRoot() || process.cwd(), nama = (o.nama || path.basename(src).replace(/\.\w+$/, '')).replace(/[^\w-]/g, '-').slice(0, 40), d = path.join(root, 'video-output', nama), g = n => path.join(d, n); fs.mkdirSync(g('public'), { recursive: true });
  const i = probe(src); if (!i.v) die('file ini tidak punya gambar'); if (!i.a) die('file ini tidak punya suara');
  const hdr = /arib-std-b67|smpte2084/.test(i.v.color_transfer || ''), fps = +o.fps || (i.fps >= 49 ? 60 : 30), K = simpan(src, i.dur, fps), baru = K.reduce((n, [a, b]) => n + b - a, 0); if (!K.length) die('tidak ada bagian yang tersisa');
  if (K.length > 400) die('terlalu banyak potongan; naikkan --jeda');
  const vf = [hdr && 'zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv', `fps=${fps}`, K.length > 1 || K[0][0] > 0 ? `select='${K.map(([a, b]) => `between(n,${Math.round(a * fps)},${Math.round(b * fps) - 1})`).join('+')}',setpts=N/${fps}/TB` : null, "scale='if(gt(min(iw,ih),2160),if(gt(iw,ih),-2,2160),iw)':'if(gt(min(iw,ih),2160),if(gt(iw,ih),2160,-2),ih)':flags=lanczos", 'crop=trunc(iw/2)*2:trunc(ih/2)*2', 'format=yuv420p'].filter(Boolean).join(',');
  const af = K.map(([a, b], n) => `[0:a:0]atrim=${a.toFixed(5)}:${b.toFixed(5)},asetpts=PTS-STARTPTS,afade=t=in:d=0.008,afade=t=out:st=${Math.max(0, b - a - 0.008).toFixed(5)}:d=0.008[a${n}]`).join(';') + ';' + K.map((_, n) => `[a${n}]`).join('') + `concat=n=${K.length}:v=0:a=1[a]`;
  console.log(`Video: ${i.v.width}x${i.v.height} ${i.fps.toFixed(1)}fps ${i.dur.toFixed(1)} detik${hdr ? ' (HDR, diubah ke SDR)' : ''}; setelah jeda dipotong ${baru.toFixed(1)} detik (${K.length} potongan)`); write(g('sumber.json'), { src, simpan: K });
  const jalan = (c, a) => new Promise((ok, no) => { const p = spawn(c, a); let out = '', e = ''; p.stdout.on('data', x => out += x); p.stderr.on('data', x => e += x); p.on('error', no); p.on('close', k => k ? no(Error(`${path.basename(a[0]?.endsWith?.('.py') ? a[0] : c)}: ${e.slice(-800)}`)) : ok(out.trim())); });
  fs.writeFileSync(g('potong.txt'), af);
  const video = async () => { await jalan('ffmpeg', ['-v', 'error', '-y', '-i', src, '-map', '0:v:0', '-vf', vf, '-r', String(fps), '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', '-g', '30', '-movflags', '+faststart', g('public/video.mp4')]); return jalan(PY, lacak(d, o.kepala)); };
  const suara = async () => { await jalan('ffmpeg', ['-v', 'error', '-y', '-i', src, '-filter_complex', af, '-map', '[a]', '-ar', '48000', g('public/suara.wav')]); return jalan(PY, [path.join(SKILL, 'scripts/transcribe.py'), g('public/suara.wav'), g('transcript.json'), ...(o.naskah ? ['--script', path.resolve(o.naskah)] : []), ...(o.mesin ? ['--engine', o.mesin] : [])]); };
  const [wajah, teks, pages] = await Promise.all([video(), suara(), index(g('situs.json'), !!o.online)]).catch(e => die(e.message)); fs.rmSync(g('potong.txt'));
  console.log(teks + '\n' + wajah);
  if (fs.existsSync(g('scenes.json')) && !o.timpa) console.log('scenes.json lama dipertahankan (pakai --timpa untuk draf baru). Waktu berupa "@kata" tetap benar; waktu berupa angka detik perlu dicek.');
  else { write(g('scenes.json'), mapScenes(read(g('transcript.json')), pages)); console.log('Draf adegan: scenes.json (titik awal, tulis ulang sebelum render)'); }
  console.log('Folder kerja: ' + d);
} else if (cmd === 'footage') { const a = [...rest.slice(1)]; if (a[0] === 'intip') a.splice(1, 0, f('footage')); if (a[0] === 'ambil') a.splice(1, 0, dir); sh(PY, [path.join(SKILL, 'scripts/footage.py'), ...a]); }
else if (cmd === 'cek') { if (!await build(dir, { capture: o.ulang ? 'ulang' : true })) process.exit(1); }
else if (cmd === 'intip') {
  const p = await build(dir); if (!p) process.exit(1); const t = o.di ? String(o.di).split(',').map(Number) : p.scenes.map(s => Math.min(s.end, p.duration) - 0.15), out = f('intip'); fs.rmSync(out, { recursive: true, force: true }); await still(t, 0.5, out);
  const k = Math.min(6, t.length); sh('ffmpeg', ['-v', 'error', '-y', '-pattern_type', 'glob', '-i', path.join(out, '*.jpg'), '-vf', `scale=360:-1,tile=${k}x${Math.ceil(t.length / k)}:padding=6`, '-frames:v', '1', f('intip.jpg')]); console.log(f('intip.jpg'));
} else if (cmd === 'render') {
  const p = await build(dir, { fps: o.draf ? 30 : +o.fps || 0 }); if (!p) process.exit(1); const bisu = f('.bisu.mp4'), out = f(o.draf ? 'draf.mp4' : 'output.mp4'), t0 = Date.now(), b = chrome(true);
  if (!o.draf && fs.existsSync(out)) { let n = 1; while (fs.existsSync(f(`output_v${n}.mp4`))) n++; fs.renameSync(out, f(`output_v${n}.mp4`)); }
  sh(PY, [path.join(SKILL, 'scripts/audio.py'), dir]);
  sh(process.execPath, [path.join(REM, 'node_modules/@remotion/cli/remotion-cli.js'), 'render', 'src/index.ts', 'NichiYoubi', bisu, '--muted', '--codec', 'h264', '--crf', o.draf ? '26' : '14', '--pixel-format', 'yuv420p', '--color-space', 'bt709', '--image-format', 'jpeg', '--jpeg-quality', o.draf ? '85' : '96', '--concurrency', '100%', '--offthreadvideo-cache-size-in-bytes', '2000000000', '--timeout', '90000', ...(o.draf ? ['--scale', '0.5'] : o['4k'] ? ['--scale', '2'] : []), '--public-dir', f('public'), '--props', f('props.json'), '--log', 'error', ...(b ? ['--browser-executable', b] : [])], { cwd: REM });
  const gabung = (ke, v) => sh('ffmpeg', ['-v', 'error', '-y', '-i', bisu, '-i', f('mix.wav'), '-map', '0:v', '-map', '1:a', ...v, '-c:a', 'aac', '-b:a', '192k', '-t', String(p.duration), '-movflags', '+faststart', ke]);
  const k4 = o['4k'] && !o.draf; if (k4) gabung(f('output-4k.mp4'), ['-c:v', 'copy']); gabung(out, k4 ? ['-vf', 'scale=1080:1920:flags=lanczos', '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709'] : ['-c:v', 'copy']); fs.unlinkSync(bisu);
  if (k4) { const q = probe(f('output-4k.mp4')); console.log(`Versi 4K: ${f('output-4k.mp4')} | ${q.v.width}x${q.v.height} ${(fs.statSync(f('output-4k.mp4')).size / 1e6).toFixed(1)}MB`); if (q.v.width !== 2160) die('versi 4K salah ukuran'); }
  const q = probe(out), bad = [], lu = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', out, '-af', 'ebur128=peak=true:framelog=quiet', '-vf', 'scale=270:-1,blackdetect=d=0.2:pic_th=0.97,freezedetect=n=0.0003:d=2', '-f', 'null', '-'], { encoding: 'utf8' }).stderr, I = +[...lu.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].at(-1)[1], pk = +[...lu.matchAll(/Peak:\s+(-?[\d.]+) dBFS/g)].at(-1)[1];
  if (!o.draf && (q.v.width !== 1080 || q.v.height !== 1920)) bad.push(`ukuran ${q.v.width}x${q.v.height}`); if (Math.abs(q.fps - p.fps) > 0.1) bad.push(`fps ${q.fps}`); if (Math.abs(q.dur - p.duration) > 0.15) bad.push(`durasi ${q.dur} vs ${p.duration}`); if (!q.a) bad.push('tanpa suara'); if (/black_start/.test(lu)) bad.push('ada layar hitam'); const beku = [...lu.matchAll(/freeze_start: ([\d.]+)/g)].map(m => m[1]); if (beku.length) bad.push('gambar diam di detik ' + beku.join(', ')); if (Math.abs(I + 14) > 1.5) bad.push(`kenyaringan ${I} LUFS`); if (pk > -0.5) bad.push(`puncak ${pk} dBFS`);
  sh('ffmpeg', ['-v', 'error', '-y', '-i', out, '-vf', `fps=${(24 / p.duration).toFixed(4)},scale=270:-1,tile=8x3`, '-frames:v', '1', f('lembar.jpg')]);
  console.log(`${bad.length ? 'PERIKSA: ' + bad.join('; ') : 'Lulus pemeriksaan'} | ${q.v.width}x${q.v.height} ${q.fps}fps ${q.dur.toFixed(1)}dtk ${I} LUFS ${(fs.statSync(out).size / 1e6).toFixed(1)}MB | render ${((Date.now() - t0) / 1000).toFixed(0)} detik\n${out}\nLembar periksa: ${f('lembar.jpg')}${fs.existsSync(f('kredit.txt')) ? '\nKredit untuk caption: ' + f('kredit.txt') : ''}`); if (bad.length) process.exit(1);
} else if (cmd === 'bingkai') sh(PY, lacak(dir, o.kepala), { stdio: ['ignore', 'inherit', 'ignore'] });
else if (cmd === 'jernih') sh(PY, [path.join(SKILL, 'scripts/jernih.py'), dir, ...(o.kuat ? ['--kuat', String(o.kuat)] : []), ...(o.contoh ? ['--contoh', String(o.contoh)] : [])], { stdio: 'inherit' });
else if (cmd === 'cari') { const q = String(pos[1] || '').toLowerCase(); let n = 0; for (const p of read(f('situs.json'))) p.blocks.filter(b => b.toLowerCase().includes(q)).slice(0, 4).forEach(b => { n++; console.log(`#${p.route}  teks:${b}`); }); if (!n) console.log('Tidak ada di situs.'); }
else if (cmd === 'login') await login();
else console.log(HELP);
