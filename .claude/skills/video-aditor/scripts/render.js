#!/usr/bin/env node
/* Render project.json -> MP4.  node render.js <folder-kerja> [--stills 1,2.5] [--range a-b] [--out file] [--draft]
   Folder kerja berisi project.json, clips/, img/, transkrip. --draft: klip yang belum ada diganti kotak bertanda. */
const fs=require('fs'),path=require('path'),os=require('os'),{execFileSync,spawnSync}=require('child_process'),{pathToFileURL}=require('url');
let chromium;try{({chromium}=require('playwright'))}catch{({chromium}=require('playwright-core'))}
const W=path.resolve(process.argv[2]),A=path.join(__dirname,'../assets'),arg=(k,d)=>{const i=process.argv.indexOf(k);return i<0?d:process.argv[i+1]};
const P=JSON.parse(fs.readFileSync(W+'/project.json'));P.fps=P.fps||30;
const die=m=>{console.error('GAGAL: '+m);process.exit(1)};
// 1. validasi: adegan harus menyambung, wajah hanya di hook, klip internet harus tercatat sumbernya
P.scenes.forEach((s,i)=>{const n=P.scenes[i+1];if(n&&Math.abs(n.from-s.to)>.001)die(`adegan ${i} (${s.type}) berakhir ${s.to}, adegan berikutnya mulai ${n.from}`);
 if(['footage'].includes(s.type)&&s.to-s.from>4.5)console.log(`PERIKSA: adegan ${i} memakai satu klip ${(s.to-s.from).toFixed(1)} dtk; pertimbangkan ganti gambar`)});
const hook=P.scenes.filter(s=>s.type==='hook');if(hook.length!==1||P.scenes[0]!==hook[0])die('harus ada tepat satu adegan hook, di awal');
const hl=hook[0].to-hook[0].from;if(hl<3||hl>10)die(`hook ${hl.toFixed(1)} dtk, harus 3-10 dtk`);
const used=new Set();(function w(o){if(Array.isArray(o))o.forEach(w);else if(o&&typeof o==='object'){if(typeof o.clip==='string')used.add(o.clip);Object.values(o).forEach(w)}})(P.scenes);
const face=hook[0].clip;if(P.scenes.slice(1).some(s=>JSON.stringify(s).includes(`"clip":"${face}"`)))die('klip wajah dipakai lagi setelah hook');
P._clips={};fs.mkdirSync(W+'/frames',{recursive:true});
for(const c of used){const d=P.clips[c]||die(`klip "${c}" belum didaftarkan di "clips"`),dir=`${W}/frames/${c}`,file=path.join(W,d.file||''),key=JSON.stringify([d,P.fps]);
 if(c!==face&&!d.source)die(`klip "${c}" tidak punya "source" (judul, pembuat, lisensi, url)`);
 if(!d.file||!fs.existsSync(file)){if(!process.argv.includes('--draft'))die(`file klip "${c}" tidak ada: ${file}`);
  fs.mkdirSync(dir,{recursive:true});execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','color=0x3a4a60:s=540x960:d=1','-vf','drawgrid=w=90:h=90:c=0x51647d','-frames:v','1',dir+'/00001.jpg']);P._clips[c]={n:1};console.log('DRAFT, klip belum ada: '+c);continue}
 if(!fs.existsSync(dir+'/.key')||fs.readFileSync(dir+'/.key','utf8')!==key){fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
  const[w,h]=d.size||[1080,1920],vf=[d.speed?`setpts=PTS/${d.speed}`:null,`fps=${P.fps}`,d.crop?`crop=${d.crop}`:null,`scale=${w}:${h}:force_original_aspect_ratio=increase:flags=lanczos`,`crop=${w}:${h}:(iw-${w})*${d.focus??.5}:(ih-${h})/2`,d.grade===false?null:(P.grade||'eq=contrast=1.06:saturation=.86,colorbalance=rs=-.03:bs=.05:rh=.02:bh=-.02')].filter(Boolean).join(',');
  execFileSync('ffmpeg',['-v','error','-y','-ss',String(d.in||0),'-t',String(d.dur||12),'-i',file,'-an','-vf',vf,'-q:v','2',dir+'/%05d.jpg']);fs.writeFileSync(dir+'/.key',key)}
 P._clips[c]={n:fs.readdirSync(dir).filter(f=>f.endsWith('.jpg')).length};if(!P._clips[c].n)die('klip kosong: '+c)}
P._caps=JSON.parse(execFileSync('python3',[__dirname+'/captions.py',W+'/project.json',W]));
const total=P.scenes.at(-1).to,imgs={};for(const[k,f]of Object.entries(P.images||{}))imgs[k]=pathToFileURL(path.join(W,f)).href;
const asia=JSON.parse(fs.readFileSync(A+'/asia.json'));
async function page(){const b=await chromium.launch({args:['--allow-file-access-from-files']}),p=await b.newPage({viewport:{width:1080,height:1920}});p.on('pageerror',e=>die(e.message));
 await p.goto(pathToFileURL(A+'/stage.html').href);await p.evaluate(([p,b,a,i])=>init(p,b,a,i),[P,pathToFileURL(W).href,asia,imgs]);return[b,p]}
(async()=>{
 const st=arg('--stills');if(st){const[b,p]=await page();fs.mkdirSync(W+'/stills',{recursive:true});const f=[];for(const t of st.split(',').map(Number)){await p.evaluate(t=>seek(t),t);const o=`${W}/stills/${t.toFixed(2)}.jpg`;await p.screenshot({path:o,type:'jpeg',quality:88});f.push(o)}await b.close();
  const n=Math.min(6,f.length),r=Math.ceil(f.length/n);execFileSync('ffmpeg',['-v','error','-y',...f.flatMap(x=>['-i',x]),'-filter_complex',f.map((_,i)=>`[${i}]scale=320:-1,setsar=1[a${i}]`).join(';')+';'+(f.length>1?f.map((_,i)=>`[a${i}]`).join('')+`xstack=inputs=${f.length}:fill=black:layout=${f.map((_,i)=>`${i%n*324}_${(i/n|0)*573}`).join('|')}`:'[a0]null'),'-frames:v','1',W+'/stills/sheet.jpg']);console.log('LIHAT '+W+'/stills/sheet.jpg');return}
 const[a,z]=(arg('--range',`0-${total}`)).split('-').map(Number),f0=Math.round(a*P.fps),f1=Math.round(z*P.fps),dir=W+'/out_frames';fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
 let nx=f0;const n=Math.max(1,Math.min(+arg('--workers',os.cpus().length),8)),t0=Date.now();
 await Promise.all([...Array(n)].map(async()=>{const[b,p]=await page();for(let i;(i=nx++)<f1;){await p.evaluate(t=>seek(t),i/P.fps);await p.screenshot({path:`${dir}/${String(i-f0).padStart(5,'0')}.jpg`,type:'jpeg',quality:94})}await b.close()}));
 console.log(`${f1-f0} frame, ${((Date.now()-t0)/1000).toFixed(0)} dtk`);
 const out=path.resolve(arg('--out',W+'/final.mp4')),wav=W+'/mix.wav',au=fs.existsSync(wav);
 const r=spawnSync('ffmpeg',['-v','error','-y','-framerate',String(P.fps),'-i',dir+'/%05d.jpg',...(au?['-ss',String(a),'-t',String(z-a),'-i',wav]:[]),'-vf','scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-preset','medium','-crf','17','-maxrate','14M','-bufsize','28M','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv',...(au?['-c:a','aac','-b:a','256k','-ar','48000']:[]),'-movflags','+faststart',out],{stdio:'inherit'});
 if(r.status)die('ffmpeg');if(!au)console.log('PERHATIAN: mix.wav belum ada, video tanpa suara. Jalankan audio.py dulu.');console.log('SELESAI '+out)})().catch(e=>die(e.stack));
