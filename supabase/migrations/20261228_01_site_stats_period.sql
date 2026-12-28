-- NICHIYOUBI: total kunjungan per periode untuk halaman Statistik Situs (khusus admin).
-- Jalankan SEKALI di Supabase -> SQL Editor -> New query -> tempel seluruh isi file ini -> Run.
-- Butuh 20261222_01_site_stats.sql dan 20261222_02_site_stats_archive.sql sudah dijalankan. Aman dijalankan ulang.
--
-- Hanya MENAMBAH satu fungsi baca. Tabel, data, dan fungsi lama tidak diubah.
-- Pencatatan kunjungan juga tidak berubah: tetap tanpa IP, email, id akun, atau lokasi.
--
-- Arti angkanya:
--   kunjungan  = satu kali datang ke situs. Kunjungan baru dihitung bila browser yang sama tidak membuka halaman
--                lebih dari 30 menit. Dicatat pada tanggal mulainya, jadi angka harian bisa dijumlahkan.
--   pengunjung = browser berbeda dalam periode itu (tidak bisa dijumlahkan dari hari ke hari).
--   dengan akun = sempat masuk akun dalam kunjungan itu (untuk pengunjung: dalam periode itu); sisanya tanpa akun.
--
-- p_unit: hari | minggu (mulai Senin) | bulan | tahun | semua | rentang (p_from sampai p_to).

create or replace function public.admin_site_period(p_unit text default 'hari', p_from date default null, p_to date default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  tz constant text := 'Asia/Jakarta';
  t date := (now() at time zone tz)::date;
  u text := lower(coalesce(p_unit, 'hari'));
  step interval;            -- panjang satu periode (hari/minggu/bulan/tahun)
  first_day date;           -- hari pertama yang punya catatan
  a date; f date; e date;   -- tanggal acuan; awal dan akhir periode
  lo date; hi date;         -- bagian periode yang memang bisa punya catatan
  pf date; pe date;         -- periode sebelumnya
  b text;                   -- satuan batang grafik: hour | day | week | month
  res jsonb;
begin
  perform public._require_admin();
  if u not in ('hari','minggu','bulan','tahun','semua','rentang') then raise exception 'periode_tidak_dikenal'; end if;
  perform public._site_visits_archive_old();

  select least((select min(day) from public.site_visits), (select min(day) from public.site_visits_archive)) into first_day;
  first_day := coalesce(first_day, t);
  a := greatest(first_day, least(coalesce(p_from, t), t));

  if u = 'semua' then f := first_day; e := t;
  elsif u = 'rentang' then
    e := greatest(first_day, least(coalesce(p_to, t), t)); f := a;
    if f > e then f := e; e := a; end if;
  else
    step := case u when 'hari' then interval '1 day' when 'minggu' then interval '1 week' when 'bulan' then interval '1 month' else interval '1 year' end;
    f := date_trunc(case u when 'hari' then 'day' when 'minggu' then 'week' when 'bulan' then 'month' else 'year' end, a::timestamp)::date;
    e := (f + step)::date - 1;
    pf := (f - step)::date; pe := f - 1;
    if pe < first_day then pf := null; pe := null; end if;
  end if;
  lo := greatest(f, first_day); hi := least(e, t);
  b := case when u = 'hari' then 'hour' when u = 'tahun' then 'month' when hi - lo <= 61 then 'day' when hi - lo <= 370 then 'week' else 'month' end;

  with raw as materialized (
    -- satu hari ekstra di depan dan belakang supaya kunjungan yang melewati tengah malam tetap utuh
    select id, at, day, vid, path, signed, device, source from public.site_visits where day between coalesce(pf, lo) - 1 and hi + 1
    union all
    select id, at, day, vid, path, signed, device, source from public.site_visits_archive where day between coalesce(pf, lo) - 1 and hi + 1
  ), gap as (
    select vid, at, id, signed, case when at - lag(at) over (partition by vid order by at, id) <= interval '30 minutes' then 0 else 1 end as baru from raw
  ), num as (
    select vid, at, signed, sum(baru) over (partition by vid order by at, id) as no from gap
  ), kunj as materialized (
    select (min(at) at time zone tz) as mulai, bool_or(signed) as signed from num group by vid, no
  ), kini as materialized (
    select mulai, signed from kunj where mulai::date between lo and hi
  ), hal as materialized (
    select vid, path, signed, device, source from raw where day between lo and hi
  )
  select jsonb_build_object(
    'unit', u, 'today', t, 'first', first_day, 'from', f, 'to', e, 'counted_from', lo, 'counted_to', hi, 'bucket', b,
    'total', (select jsonb_build_object('visits', count(*), 'signed', count(*) filter (where signed), 'anon', count(*) filter (where not signed)) from kini),
    'visitors', (select jsonb_build_object('all', count(distinct vid), 'signed', count(distinct vid) filter (where signed),
        'anon', count(distinct vid) - count(distinct vid) filter (where signed)) from hal),
    'views', (select count(*) from hal),
    'prev', case when pf is null then null else jsonb_build_object('from', pf, 'to', pe,
        'visits', (select count(*) from kunj where mulai::date between pf and pe)) end,
    'series', coalesce((select jsonb_agg(jsonb_build_object('at', to_char(g.x, 'YYYY-MM-DD"T"HH24:MI'), 'visits', coalesce(k.n, 0), 'signed', coalesce(k.s, 0)) order by g.x) from (
        select x from generate_series(date_trunc(b, lo::timestamp),
          case when b = 'hour' then (case when hi = t then date_trunc('hour', now() at time zone tz) else hi::timestamp + interval '23 hours' end) else hi::timestamp end,
          ('1 ' || b)::interval) x) g
        left join (select date_trunc(b, mulai) as x, count(*) as n, count(*) filter (where signed) as s from kini group by 1) k on k.x = g.x), '[]'::jsonb),
    'pages', coalesce((select jsonb_agg(x) from (
        select path, count(*) as views, count(distinct vid) as visitors from hal group by path order by count(*) desc, path limit 15) x), '[]'::jsonb),
    'sources', coalesce((select jsonb_agg(x) from (
        select source, count(distinct vid) as visitors from hal group by source order by count(distinct vid) desc, source limit 10) x), '[]'::jsonb),
    'devices', coalesce((select jsonb_agg(x) from (
        select device, count(distinct vid) as visitors from hal group by device order by count(distinct vid) desc, device) x), '[]'::jsonb),
    'accounts', jsonb_build_object(
        'total', (select count(*) from auth.users),
        'new_period', (select count(*) from auth.users where (created_at at time zone tz)::date between f and least(e, t)),
        'premium', (select count(*) from public.entitlements where source <> 'trial' and (expires_at is null or expires_at > now()))),
    'archived', (select count(*) from public.site_visits_archive)
  ) into res;
  return res;
end $$;
revoke all on function public.admin_site_period(text, date, date) from public, anon;
grant execute on function public.admin_site_period(text, date, date) to authenticated;
