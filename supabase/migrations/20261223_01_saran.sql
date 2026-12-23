-- NichiYoubi: saran pengunjung (#saran) dan kotak masuk admin (#kelola-saran).
-- Jalankan SEKALI di Supabase. Aman dijalankan ulang.
--
-- Yang disimpan: jenis, isi, halaman asal, kontak (kalau diisi), akun (kalau masuk), kode pengunjung acak, jenis perangkat.
-- TIDAK disimpan: IP atau lokasi. Hanya admin yang bisa membaca.

create table if not exists public.suggestions (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  kind       text not null check (kind in ('fitur','materi','kesalahan','tampilan','lainnya')),
  message    text not null check (char_length(message) between 10 and 1000),
  page       text check (page is null or page ~ '^[a-z0-9-]{1,64}$'),
  contact    text check (contact is null or char_length(contact) between 3 and 120),
  user_id    uuid references auth.users(id) on delete set null,
  vid        uuid,
  device     text check (device is null or device in ('hp','tablet','komputer')),
  status     text not null default 'baru' check (status in ('baru','dikerjakan','selesai'))
);
create index if not exists suggestions_status_idx on public.suggestions (status, id desc);
create index if not exists suggestions_created_idx on public.suggestions (created_at desc);
create index if not exists suggestions_user_idx on public.suggestions (user_id);

alter table public.suggestions enable row level security;
-- Tidak ada policy: hanya bisa diisi lewat send_suggestion dan dibaca lewat fungsi admin.
revoke all on public.suggestions from anon, authenticated;

-- Hasil: 'ok', 'terlalu_banyak', atau 'tidak_valid'.
create or replace function public.send_suggestion(p_kind text, p_message text, p_page text, p_contact text, p_vid uuid, p_device text)
returns text language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid();
        msg text := btrim(regexp_replace(coalesce(p_message, ''), E'[\\x01-\\x08\\x0B\\x0C\\x0E-\\x1F]', '', 'g'));
        con text := nullif(btrim(regexp_replace(coalesce(p_contact, ''), '[[:cntrl:]]', ' ', 'g')), '');
        pg  text := lower(coalesce(p_page, ''));
begin
  if p_kind is null or p_kind not in ('fitur','materi','kesalahan','tampilan','lainnya') then return 'tidak_valid'; end if;
  if char_length(msg) not between 10 and 1000 or (con is not null and char_length(con) not between 3 and 120) then return 'tidak_valid'; end if;
  if u is null and p_vid is null then return 'tidak_valid'; end if;
  -- batas dihitung satu per satu supaya kiriman bersamaan tidak lolos
  perform pg_advisory_xact_lock(hashtext('send_suggestion'));
  -- 5 saran per orang dalam 24 jam; tamu seluruhnya 100 dalam 24 jam (menahan kiriman sampah)
  if (select count(*) from public.suggestions s where s.created_at > now() - interval '24 hours'
        and ((u is not null and s.user_id = u) or (p_vid is not null and s.vid = p_vid))) >= 5 then return 'terlalu_banyak'; end if;
  if u is null and (select count(*) from public.suggestions s where s.created_at > now() - interval '24 hours' and s.user_id is null) >= 100 then return 'terlalu_banyak'; end if;
  insert into public.suggestions (kind, message, page, contact, user_id, vid, device)
    values (p_kind, msg, case when pg ~ '^[a-z0-9-]{1,64}$' then pg end, con, u, p_vid, case when p_device in ('hp','tablet','komputer') then p_device end);
  return 'ok';
end $$;
revoke all on function public.send_suggestion(text, text, text, text, uuid, text) from public;
grant execute on function public.send_suggestion(text, text, text, text, uuid, text) to anon, authenticated;

-- Kotak masuk admin: 30 per halaman, p_before = id terkecil yang sudah tampil.
create or replace function public.admin_suggestions(p_status text default null, p_before bigint default null)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public._require_admin();
  return jsonb_build_object(
    'counts', (select jsonb_build_object('baru', count(*) filter (where status = 'baru'), 'dikerjakan', count(*) filter (where status = 'dikerjakan'), 'selesai', count(*) filter (where status = 'selesai')) from public.suggestions),
    'items', coalesce((select jsonb_agg(x order by x.id desc) from (
        select s.id, s.created_at, s.kind, s.message, s.page, s.contact, s.device, s.status, usr.email
        from public.suggestions s left join auth.users usr on usr.id = s.user_id
        where (p_status is null or s.status = p_status) and (p_before is null or s.id < p_before)
        order by s.id desc limit 30) x), '[]'::jsonb));
end $$;

create or replace function public.admin_suggestion_status(p_id bigint, p_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public._require_admin();
  if p_status is null or p_status not in ('baru','dikerjakan','selesai') then raise exception 'status_tidak_valid'; end if;
  update public.suggestions set status = p_status where id = p_id;
end $$;

create or replace function public.admin_suggestion_delete(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare v_admin uuid := public._require_admin();
begin
  delete from public.suggestions where id = p_id;
  if found then insert into public.admin_audit (actor, action, detail) values (v_admin::text, 'hapus_saran', jsonb_build_object('id', p_id)); end if;
end $$;
revoke all on function public.admin_suggestions(text, bigint), public.admin_suggestion_status(bigint, text), public.admin_suggestion_delete(bigint) from public, anon;
grant execute on function public.admin_suggestions(text, bigint), public.admin_suggestion_status(bigint, text), public.admin_suggestion_delete(bigint) to authenticated;
