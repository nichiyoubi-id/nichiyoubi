// Uji aturan database Japan Career dengan PostgreSQL lokal (PGlite), tanpa menyentuh Supabase produksi.
// Jalankan: npm i --prefix /tmp/pglite @electric-sql/pglite
//           PGLITE_DIR=/tmp/pglite node supabase/tests/jobs-rls.test.mjs
import fs from 'node:fs'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const req = createRequire((process.env.PGLITE_DIR || '/tmp/pglite').replace(/\/?$/, '/'));
const { PGlite } = await import(pathToFileURL(req.resolve('@electric-sql/pglite')).href);
const M = new URL('../migrations/', import.meta.url).pathname;
const STUB = new URL('./jobs-rls.stub.sql', import.meta.url).pathname;
const db = new PGlite();
const ex = s => db.exec(s);
await ex(fs.readFileSync(STUB,'utf8'));
await ex(fs.readFileSync(M+'20261222_03_japan_career_jobs.sql','utf8'));
await ex(fs.readFileSync(M+'20261222_03_japan_career_jobs.sql','utf8')); // rerun safe
await ex(fs.readFileSync(M+'20261222_04_lowongan_pertama_tg_manufaktur.sql','utf8'));
const U = { admin:'00000000-0000-0000-0000-00000000000a', prem:'00000000-0000-0000-0000-00000000000b', free:'00000000-0000-0000-0000-00000000000c' };
let fails = 0; const ok = (c, m) => { console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
async function as(role, uid, sql) {
  await ex(`reset role; select set_config('test.uid', '${uid||''}', false); set role ${role};`);
  try { const r = await db.query(sql); return r.rows; } catch (e) { return { err: e.message }; } finally { await ex('reset role'); }
}
// verifikasi = tanggal dimasukkan
let v0 = (await db.query("select source_verification_status s, source_verified_at v, created_at c from jobs where job_code='JC-0001'")).rows[0];
ok(v0.s === 'terverifikasi' && v0.v && Math.abs(new Date(v0.v) - new Date(v0.c)) < 1000, 'lowongan baru otomatis terverifikasi dengan tanggal input');
// draft invisible
ok((await as('anon',null,'select job_code from jobs')).length===0, 'tamu tidak lihat draf');
ok((await as('authenticated',U.prem,'select job_code from jobs')).length===0, 'premium tidak lihat draf');
ok((await as('authenticated',U.admin,'select job_code from jobs')).length===1, 'admin lihat draf');
// publish by admin
let r = await as('authenticated',U.admin,"update jobs set status='open' where job_code='JC-0001' returning published_at, free_access_at, extract(epoch from free_access_at-published_at)/3600 as h");
ok(r.length===1 && +r[0].h===72, 'terbit: free_access_at = published_at + 72 jam ('+JSON.stringify(r)+')');
ok((await as('authenticated',U.prem,'select job_code, accommodation from jobs')).length===1, 'premium lihat lowongan baru + detail');
ok((await as('authenticated',U.free,'select job_code from jobs')).length===0, 'free belum lihat sebelum 72 jam');
ok((await as('anon',null,'select job_code from jobs')).length===0, 'tamu belum lihat sebelum 72 jam');
r = await as('authenticated',U.free,'select job_teasers() t'); ok(r[0].t.items.length===1 && !('title' in r[0].t.items[0]), 'free dapat kartu terkunci tanpa judul');
r = await as('anon',null,'select job_teasers() t'); ok(r[0].t.items.length===1, 'tamu dapat kartu terkunci');
r = await as('authenticated',U.prem,'select job_teasers() t'); ok(r[0].t.items.length===0, 'premium tidak perlu kartu terkunci');
// edit must not change published_at
r = await as('authenticated',U.admin,"update jobs set salary='x' where job_code='JC-0001' returning published_at, source_verified_at"); ok(r.length===1 && new Date(r[0].source_verified_at).getTime()===new Date(v0.v).getTime(), 'edit biasa boleh, tanggal verifikasi tetap');
r = await as('authenticated',U.admin,"update jobs set published_at=now()-interval '4 days' where job_code='JC-0001'"); ok(r.err && /terkunci/.test(r.err), 'waktu terbit tidak bisa dimundurkan: '+r.err);
r = await as('authenticated',U.admin,"update jobs set published_at=now()+interval '1 day' where job_code='JC-0001'"); ok(r.err && /terkunci/.test(r.err), 'waktu terbit tidak bisa diubah setelah terbit');
// non-admin cannot write
r = await as('authenticated',U.prem,"update jobs set title='hack' where job_code='JC-0001' returning id"); ok(Array.isArray(r) && r.length===0, 'premium tidak bisa ubah lowongan');
r = await as('authenticated',U.free,"insert into jobs(job_code,title,sector,shokai_type) values('X-1','abc','manufaktur','free')"); ok(r.err, 'free tidak bisa tambah lowongan');
r = await as('anon',null,"update job_settings set whatsapp_number='6281111111111' returning 1"); ok(r.err || r.length===0, 'tamu tidak bisa ubah nomor WA');
r = await as('authenticated',U.free,"update job_settings set whatsapp_number='6281111111111' returning 1"); ok(r.err || r.length===0, 'free tidak bisa ubah nomor WA');
r = await as('authenticated',U.admin,"update job_settings set whatsapp_number='6281237574899' returning whatsapp_number"); ok(r.length===1, 'admin ubah nomor WA');
r = await as('anon',null,"select whatsapp_number from job_settings"); ok(r.length===1, 'tamu baca nomor WA');
// simulate 72h passed: shift timestamps directly as superuser (bypassing trigger)
await ex("alter table jobs disable trigger jobs_guard; update jobs set published_at=now()-interval '73 hours', free_access_at=now()-interval '1 hour'; alter table jobs enable trigger jobs_guard;");
ok((await as('authenticated',U.free,'select job_code, accommodation from jobs')).length===1, 'free lihat detail setelah 72 jam');
ok((await as('anon',null,'select job_code, title, salary from jobs')).length===1, 'tamu lihat ringkasan setelah 72 jam');
r = await as('anon',null,'select accommodation from jobs'); ok(r.err && /permission/.test(r.err), 'tamu tidak bisa baca kolom detail: '+r.err);
r = await as('anon',null,'select * from jobs'); ok(r.err, 'tamu select * ditolak');
r = await as('authenticated',U.free,'select job_teasers() t'); ok(r[0].t.items.length===0, 'kartu terkunci hilang setelah 72 jam');
// partners admin only
await as('authenticated',U.admin,"insert into job_partners(name,partner_type,verification_status) values('TSK A','tsk','terverifikasi')");
ok((await as('authenticated',U.free,'select * from job_partners')).length===0, 'free tidak lihat mitra');
r = await as('authenticated',U.admin,'select verified_at from job_partners'); ok(r.length===1 && r[0].verified_at, 'mitra terverifikasi tercatat waktunya');
// verification timestamp on jobs
r = await as('authenticated',U.admin,"update jobs set source_verification_status='terverifikasi' returning source_verified_at"); ok(r[0].source_verified_at, 'verifikasi sumber tercatat waktunya');
r = await as('authenticated',U.admin,"update jobs set source_verified_at=null, source_verification_status='belum' returning source_verified_at"); ok(r[0].source_verified_at===null, 'batal verifikasi menghapus waktu');
// backdate on insert
r = await as('authenticated',U.admin,"insert into jobs(job_code,title,sector,shokai_type,status,published_at) values('JC-0002','Test job','makanan','non_free','open',now()-interval '3 days')"); ok(r.err && /mundur/.test(r.err), 'tidak bisa terbit mundur saat tambah');
r = await as('authenticated',U.admin,"insert into jobs(job_code,title,sector,shokai_type,status,published_at) values('JC-0003','Test job','makanan','non_free','open',now()+interval '1 day') returning id"); ok(r.length===1, 'jadwal terbit di masa depan boleh');
ok((await as('authenticated',U.prem,"select 1 from jobs where job_code='JC-0003'")).length===0, 'lowongan terjadwal belum tampil untuk premium');
r = await as('authenticated',U.admin,"update jobs set published_at=now()+interval '2 day' where job_code='JC-0003' returning 1"); ok(r.length===1, 'jadwal yang belum lewat boleh diubah');
// prefs
r = await as('authenticated',U.free,`insert into job_alert_prefs(user_id,sectors) values('${U.free}','{manufaktur}') returning 1`); ok(r.length===1,'simpan preferensi sendiri');
r = await as('authenticated',U.free,`insert into job_alert_prefs(user_id,sectors) values('${U.prem}','{manufaktur}')`); ok(r.err,'tidak bisa simpan preferensi orang lain');
r = await as('authenticated',U.free,`select * from job_alert_recipients((select id from jobs limit 1))`); ok(r.err,'browser tidak bisa panggil daftar penerima');
const jid=(await db.query("select id from jobs where job_code='JC-0001'")).rows[0].id; r = await as('service_role',null,`select * from job_alert_recipients('${jid}')`); ok(r.length===1 && r[0].tier==='free','server dapat daftar penerima: '+JSON.stringify(r));
console.log(fails ? fails+' GAGAL' : 'SEMUA LULUS'); if (fails) process.exit(1);
