-- redeem_code versi membership: kode aktivasi tetap memberi akses tanpa batas (seperti sebelumnya),
-- tetapi trial/paket yang SUDAH HABIS tidak lagi menghalangi pemakaian kode.
create or replace function public.redeem_code(p_code text) returns text
language plpgsql security definer set search_path to '' as $function$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(regexp_replace(coalesce(left(p_code, 64), ''), '\s', '', 'g'));
  v_row public.access_codes%rowtype; v_fail int; v_ent public.entitlements%rowtype;
begin
  if v_uid is null then raise exception 'Harus login terlebih dahulu'; end if;
  select * into v_ent from public.entitlements where user_id = v_uid;
  if found and v_ent.expires_at is null then return 'sudah_aktif'; end if;   -- sudah tanpa batas
  select count(*) into v_fail from public.redeem_attempts where user_id = v_uid and not ok and at > now() - interval '1 hour';
  if v_fail >= 10 then return 'terlalu_banyak'; end if;
  if v_code !~ '^NCY-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$' then
    insert into public.redeem_attempts (user_id, ok) values (v_uid, false); return 'tidak_ditemukan'; end if;
  select * into v_row from public.access_codes where code = v_code for update;
  if not found then insert into public.redeem_attempts (user_id, ok) values (v_uid, false); return 'tidak_ditemukan'; end if;
  if v_row.redeemed_by is not null then insert into public.redeem_attempts (user_id, ok) values (v_uid, false); return 'sudah_dipakai'; end if;
  update public.access_codes set redeemed_by = v_uid, redeemed_at = now() where code = v_code;
  insert into public.entitlements (user_id, code, source, starts_at, expires_at, updated_at)
  values (v_uid, v_code, 'code', now(), null, now())
  on conflict (user_id) do update set code = excluded.code, product = 'full', plan_id = null, source = 'code',
    starts_at = now(), expires_at = null, updated_at = now();
  insert into public.membership_events (user_id, kind, from_expires, to_expires, actor_kind, actor, note)
  values (v_uid, 'kode', v_ent.expires_at, null, 'user', v_uid, 'kode aktivasi');
  insert into public.redeem_attempts (user_id, ok) values (v_uid, true);
  return 'aktif';
end; $function$;
