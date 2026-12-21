-- NICHIYOUBI: statistik pengunjung sendiri (tanpa layanan luar).
-- Jalankan SEKALI di Supabase -> SQL Editor -> New query -> tempel seluruh isi file ini -> Run.
-- Aman dijalankan ulang.
--
-- Yang dicatat per halaman yang dibuka: tanggal (WIB), kode pengunjung acak dari browser,
-- halaman (mis. "mod-l0-salam"), masuk akun atau tidak, jenis perangkat, dan asal kunjungan (nama situs saja).
-- TIDAK dicatat: IP, email, id akun, lokasi, atau isi apa pun yang diketik pengguna.
-- Data lebih dari 400 hari dihapus otomatis.

create table if not exists public.site_visits (
  id      bigint generated always as identity primary key,
  at      timestamptz not null default now(),
  day     date not null default (now() at time zone 'Asia/Jakarta')::date,
  vid     uuid not null,
  path    text not null check (path ~ '^[a-z0-9-]{1,64}$'),
  signed  boolean not null default false,
  device  text not null check (device in ('hp','tablet','komputer')),
  source  text not null check (source ~ '^[a-z0-9.-]{1,80}$')
);
create index if not exists site_visits_day_idx on public.site_visits (day);
create index if not exists site_visits_vid_idx on public.site_visits (vid, at desc);

alter table public.site_visits enable row level security;
-- Tidak ada policy: tabel hanya bisa diisi lewat track_visit dan dibaca lewat admin_site_stats.
revoke all on public.site_visits from anon, authenticated;

create or replace function public.track_visit(p_vid uuid, p_path text, p_device text, p_source text)
returns void language plpgsql security definer set search_path = public as $$
declare v_path text := lower(coalesce(p_path, '')); v_src text := lower(coalesce(p_source, 'langsung'));
begin
  if p_vid is null or v_path !~ '^[a-z0-9-]{1,64}$' or p_device not in ('hp','tablet','komputer') then return; end if;
  if v_src !~ '^[a-z0-9.-]{1,80}$' then v_src := 'lainnya'; end if;
  -- halaman yang sama dari pengunjung yang sama dalam 30 menit dihitung sekali
  if exists (select 1 from public.site_visits where vid = p_vid and path = v_path and at > now() - interval '30 minutes') then return; end if;
  -- batas wajar per pengunjung per hari (mencegah isian sampah)
  if (select count(*) from public.site_visits where vid = p_vid and day = (now() at time zone 'Asia/Jakarta')::date) >= 500 then return; end if;
  insert into public.site_visits (vid, path, signed, device, source) values (p_vid, v_path, auth.uid() is not null, p_device, v_src);
end $$;
revoke all on function public.track_visit(uuid, text, text, text) from public;
grant execute on function public.track_visit(uuid, text, text, text) to anon, authenticated;

-- Ringkasan untuk halaman Statistik (khusus admin).
create or replace function public.admin_site_stats(p_days int default 30)
returns jsonb language plpgsql security definer set search_path = public as $$
declare d int := greatest(1, least(coalesce(p_days, 30), 365));
        t date := (now() at time zone 'Asia/Jakarta')::date;
        since date := t - (d - 1);
begin
  perform public._require_admin();
  delete from public.site_visits where day < t - 400;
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
        group by g.day) x), '[]'::jsonb)
  );
end $$;
revoke all on function public.admin_site_stats(int) from public, anon;
grant execute on function public.admin_site_stats(int) to authenticated;
