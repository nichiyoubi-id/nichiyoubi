// Uji kotak saran dengan PostgreSQL lokal (PGlite), tanpa menyentuh Supabase produksi. Cara menjalankan: lihat jobs-rls.test.mjs
import fs from 'node:fs'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const req = createRequire((process.env.PGLITE_DIR || '/tmp/pglite').replace(/\/?$/, '/'));
const { PGlite } = await import(pathToFileURL(req.resolve('@electric-sql/pglite')).href);
const db = new PGlite(), ex = s => db.exec(s), rd = p => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
await ex(rd('./jobs-rls.stub.sql'));
await ex(`create table public.admin_audit (id bigint generated always as identity, actor text, action text, detail jsonb);
create function public._require_admin() returns uuid language plpgsql stable security definer set search_path = public as $$ begin if not public.is_site_admin() then raise exception 'bukan_admin'; end if; return auth.uid(); end $$; revoke all on function public._require_admin() from public;
alter default privileges in schema public grant all on tables to anon, authenticated;`);
await ex(rd('../migrations/20261223_01_saran.sql')); await ex(rd('../migrations/20261223_01_saran.sql'));
const U = { admin: '00000000-0000-0000-0000-00000000000a', free: '00000000-0000-0000-0000-00000000000c' };
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
async function as(role, uid, sql, p) { await ex(`reset role; select set_config('test.uid', '${uid || ''}', false); set role ${role};`); try { return (await db.query(sql, p)).rows; } catch (e) { return { err: e.message }; } finally { await ex('reset role'); } }
const v = n => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const send = async (role, uid, o = {}) => { const r = await as(role, uid, 'select send_suggestion($1,$2,$3,$4,$5,$6) r', [o.kind ?? 'fitur', o.msg ?? 'Tolong tambah fitur ini', o.page ?? 'mod-kn-baja', o.con ?? null, 'vid' in o ? o.vid : v(1), 'hp']); return r.err || r[0].r; };
ok(await send('anon') === 'ok', 'tamu bisa mengirim');
ok(await send('authenticated', U.free, { vid: v(2), con: '081234567890' }) === 'ok', 'akun bisa mengirim');
ok(await send('anon', null, { msg: '   pendek  ' }) === 'tidak_valid', 'pesan pendek ditolak');
ok(await send('anon', null, { msg: 'x'.repeat(1001) }) === 'tidak_valid', 'pesan terlalu panjang ditolak');
ok(await send('anon', null, { kind: 'hack' }) === 'tidak_valid', 'jenis asing ditolak');
ok(await send('anon', null, { vid: null }) === 'tidak_valid', 'tamu tanpa kode ditolak');
ok(await send('anon', null, { vid: v(3), page: '"><script>' }) === 'ok' && (await db.query('select page from suggestions order by id desc limit 1')).rows[0].page === null, 'halaman aneh dibuang');
ok(await send('anon', null, { vid: v(4), msg: 'baris satu\nbaris dua' }) === 'ok' && (await db.query('select message m from suggestions order by id desc limit 1')).rows[0].m.includes('\n'), 'baris baru tetap ada');
for (let i = 0; i < 4; i++) await send('anon');
ok(await send('anon') === 'terlalu_banyak', 'batas 5 per pengunjung');
for (let i = 0; i < 4; i++) await send('authenticated', U.free, { vid: v(50 + i) });
ok(await send('authenticated', U.free, { vid: v(99) }) === 'terlalu_banyak', 'batas 5 per akun walau ganti browser');
for (let i = 0; i < 100; i++) await send('anon', null, { vid: v(1000 + i) });
ok(await send('anon', null, { vid: v(5000) }) === 'terlalu_banyak', 'batas harian semua tamu');
ok(await send('authenticated', U.admin, { vid: v(6000) }) === 'ok', 'akun tidak ikut batas tamu');
for (const [r, u] of [['anon', null], ['authenticated', U.free]]) {
  ok((await as(r, u, 'select * from suggestions')).err, r + ' tidak bisa membaca tabel');
  ok((await as(r, u, "insert into suggestions(kind,message) values('fitur','langsung ke tabel')")).err, r + ' tidak bisa mengisi langsung');
  ok((await as(r, u, 'select admin_suggestions()')).err, r + ' tidak bisa membuka kotak saran');
  ok((await as(r, u, "select admin_suggestion_status(1,'selesai')")).err && (await as(r, u, 'select admin_suggestion_delete(1)')).err, r + ' tidak bisa mengubah atau menghapus');
}
let a = (await as('authenticated', U.admin, "select admin_suggestions('baru',null) j"))[0].j;
ok(a.items.length === 30 && a.items[0].id > a.items[29].id && a.items[0].email === 'admin@x', 'admin membaca 30 terbaru');
const b = (await as('authenticated', U.admin, `select admin_suggestions('baru',${a.items[29].id}) j`))[0].j;
ok(b.items[0].id < a.items[29].id, 'halaman berikutnya tidak mengulang');
await as('authenticated', U.admin, "select admin_suggestion_status(1,'selesai')"); a = (await as('authenticated', U.admin, "select admin_suggestions('selesai') j"))[0].j;
ok(a.items.length === 1 && a.counts.selesai === 1, 'status berubah');
await as('authenticated', U.admin, 'select admin_suggestion_delete(1)');
ok((await db.query('select 1 from suggestions where id=1')).rows.length === 0 && (await db.query("select 1 from admin_audit where action='hapus_saran'")).rows.length === 1, 'hapus tercatat');
await ex(`delete from auth.users where id='${U.free}'`); ok((await db.query("select 1 from suggestions where contact='081234567890' and user_id is null")).rows.length === 1, 'akun dihapus, sarannya tetap');
console.log(fails ? fails + ' GAGAL' : 'SEMUA LULUS'); if (fails) process.exit(1);
