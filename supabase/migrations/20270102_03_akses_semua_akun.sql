-- NichiYoubi — Japan Career: lowongan yang langsung terbuka untuk semua akun (permintaan Andrian, 2 Jan 2027).
-- Jalankan SEBELUM website versi ini tayang. Aman dijalankan ulang. Hanya menambah satu kolom dan menyesuaikan penjaga jobs_guard.
-- premium_first = true (bawaan): Premium dulu, akun gratis dan tamu 72 jam kemudian. Lowongan lama dan lowongan berikutnya tetap begini.
-- premium_first = false        : semua akun dan tamu sejak terbit. Aturan baca (RLS) dan kolom yang tertutup untuk tamu tidak berubah.
begin;
alter table public.jobs add column if not exists premium_first boolean not null default true;
comment on column public.jobs.premium_first is 'true = Premium 72 jam lebih awal. false = terbuka untuk semua akun sejak terbit.';
create or replace function public.jobs_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'draft' and new.published_at is null then new.published_at := now(); end if;
    if new.published_at is not null and new.published_at < now() - interval '5 minutes' then raise exception 'waktu_terbit_tidak_boleh_mundur'; end if;
    new.created_at := now(); new.created_by := auth.uid();
  else
    if old.published_at is not null and old.published_at <= now() and new.published_at is distinct from old.published_at then
      raise exception 'waktu_terbit_terkunci';
    end if;
    if new.status <> 'draft' and new.published_at is null then new.published_at := now(); end if;
    if new.published_at is distinct from old.published_at and new.published_at is not null and new.published_at < now() - interval '5 minutes' then
      raise exception 'waktu_terbit_tidak_boleh_mundur';
    end if;
    if old.published_at is not null and old.published_at <= now() and new.status = 'draft' then raise exception 'lowongan_terbit_tidak_bisa_jadi_draf'; end if;
    if old.published_at is not null and old.published_at <= now() and new.premium_first and not old.premium_first then raise exception 'akses_semua_akun_terkunci'; end if;
    new.created_at := old.created_at; new.created_by := old.created_by;
  end if;
  if new.source_verification_status = 'terverifikasi' then
    if tg_op = 'INSERT' or old.source_verification_status <> 'terverifikasi' or new.source_verified_at is null then new.source_verified_at := now(); end if;
  else
    new.source_verified_at := null;
  end if;
  -- dihitung dari waktu terbit, bukan dari waktu dibuka pengguna
  new.free_access_at := new.published_at + case when new.premium_first then interval '72 hours' else interval '0' end;
  new.updated_at := now(); new.updated_by := auth.uid();
  return new;
end $$;
commit;
