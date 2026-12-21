-- NICHIYOUBI: arsip statistik pengunjung + backup.
-- Jalankan SEKALI di Supabase -> SQL Editor -> New query -> tempel seluruh isi file ini -> Run.
-- Butuh file 20261222_01_site_stats.sql sudah dijalankan. Aman dijalankan ulang.
--
-- Perubahan: catatan kunjungan yang lebih dari 400 hari TIDAK lagi dihapus,
-- tetapi dipindah ke tabel arsip public.site_visits_archive. Tidak ada data yang hilang.
-- Admin bisa mengunduh semua catatan (aktif + arsip) dari halaman Statistik Situs.

create table if not exists public.site_visits_archive (
  id           bigint primary key,
  at           timestamptz not null,
  day          date not null,
  vid          uuid not null,
  path         text not null,
  signed       boolean not null,
  device       text not null,
  source       text not null,
  archived_at  timestamptz not null default now()
);
create index if not exists site_visits_archive_day_idx on public.site_visits_archive (day);

alter table public.site_visits_archive enable row level security;
-- Tidak ada policy: hanya bisa dibaca lewat fungsi admin di bawah.
revoke all on public.site_visits_archive from anon, authenticated;

-- Pindahkan catatan lebih dari 400 hari ke arsip (dipanggil otomatis saat admin membuka Statistik Situs).
create or replace function public._site_visits_archive_old() returns void
language plpgsql security definer set search_path = public as $$
declare t date := (now() at time zone 'Asia/Jakarta')::date;
begin
  with moved as (
    delete from public.site_visits where day < t - 400
    returning id, at, day, vid, path, signed, device, source
  )
  insert into public.site_visits_archive (id, at, day, vid, path, signed, device, source)
  select id, at, day, vid, path, signed, device, source from moved
  on conflict (id) do nothing;
end $$;
revoke all on function public._site_visits_archive_old() from public, anon, authenticated;

-- Ringkasan statistik: sama seperti sebelumnya, tetapi catatan lama dipindah ke arsip, bukan dihapus.
create or replace function public.admin_site_stats(p_days int default 30)
returns jsonb language plpgsql security definer set search_path = public as $$
declare d int := greatest(1, least(coalesce(p_days, 30), 365));
        t date := (now() at time zone 'Asia/Jakarta')::date;
        since date := t - (d - 1);
begin
  perform public._require_admin();
  perform public._site_visits_archive_old();
  return jsonb_build_object(
    'days', d,
    'today', (select jsonb_build_object(
        'visitors', count(distinct vid),
        'signed', count(distinct vid) filter (where signed),
        'anon', count(distinct vid) - count(distinct vid) filter (where signed),
        'views', count(*)) from public.site_visits where day = t),
    'range', (select jsonb_build_object(
        'visitors', count(distinct vid),
        'signed', count(distinct vid) filter (where signed),
        'views', count(*)) from public.site_visits where day >= since),
    'daily', coalesce((select jsonb_agg(x order by x.day) from (
        select g.day::date as day,
               count(distinct v.vid) as visitors,
               count(distinct v.vid) filter (where v.signed) as signed,
               count(v.id) as views
        from generate_series(since, t, interval '1 day') g(day)
        left join public.site_visits v on v.day = g.day::date
        group by g.day) x), '[]'::jsonb),
    'pages', coalesce((select jsonb_agg(x) from (
        select path, count(*) as views, count(distinct vid) as visitors from public.site_visits
        where day >= since group by path order by count(*) desc limit 15) x), '[]'::jsonb),
    'sources', coalesce((select jsonb_agg(x) from (
        select source, count(distinct vid) as visitors from public.site_visits
        where day >= since group by source order by count(distinct vid) desc limit 10) x), '[]'::jsonb),
    'devices', coalesce((select jsonb_agg(x) from (
        select device, count(distinct vid) as visitors from public.site_visits
        where day >= since group by device order by count(distinct vid) desc) x), '[]'::jsonb),
    'accounts', jsonb_build_object(
        'total', (select count(*) from auth.users),
        'new_range', (select count(*) from auth.users where (created_at at time zone 'Asia/Jakarta')::date >= since),
        'new_today', (select count(*) from auth.users where (created_at at time zone 'Asia/Jakarta')::date = t),
        'premium', (select count(*) from public.entitlements where source <> 'trial' and (expires_at is null or expires_at > now()))),
    'signups', coalesce((select jsonb_agg(x order by x.day) from (
        select g.day::date as day, count(u.id) as n
        from generate_series(since, t, interval '1 day') g(day)
        left join auth.users u on (u.created_at at time zone 'Asia/Jakarta')::date = g.day::date
        group by g.day) x), '[]'::jsonb),
    'archived', (select count(*) from public.site_visits_archive)
  );
end $$;
revoke all on function public.admin_site_stats(int) from public, anon;
grant execute on function public.admin_site_stats(int) to authenticated;

-- Backup untuk diunduh admin: semua catatan (aktif + arsip), diambil per 5000 baris.
create or replace function public.admin_site_backup(p_after bigint default 0)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public._require_admin();
  return jsonb_build_object(
    'total', (select count(*) from public.site_visits) + (select count(*) from public.site_visits_archive),
    'rows', coalesce((select jsonb_agg(jsonb_build_array(id, at, day, vid, path, signed, device, source, archived) order by id) from (
        select id, at, day, vid, path, signed, device, source, false as archived from public.site_visits where id > coalesce(p_after, 0)
        union all
        select id, at, day, vid, path, signed, device, source, true from public.site_visits_archive where id > coalesce(p_after, 0)
        order by id limit 5000) r), '[]'::jsonb)
  );
end $$;
revoke all on function public.admin_site_backup(bigint) from public, anon;
grant execute on function public.admin_site_backup(bigint) to authenticated;
