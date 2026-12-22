-- =====================================================================
-- NichiYoubi — Japan Career: lowongan Tokutei Ginou + akses Premium 72 jam
-- RANCANGAN MIGRASI. BELUM PERNAH DIJALANKAN DI PRODUKSI.
-- Jalankan HANYA setelah Andrian setuju: Supabase -> SQL Editor -> New query -> tempel seluruh isi -> Run.
-- Aman dijalankan ulang. Sifatnya menambah: tidak mengubah atau menghapus tabel/data yang sudah ada.
--
-- Bergantung pada fungsi yang SUDAH ADA di database:
--   public.is_site_admin()  -> true jika akun yang login adalah admin situs
--   public.has_premium()    -> true jika akun yang login punya hak akses Premium aktif (termasuk trial)
--
-- Isi:
--   job_partners    : mitra perekrut (TSK/agen/P3MI). Hanya admin yang bisa membaca & mengubah.
--   jobs            : lowongan. Aturan baca dijaga RLS (lihat bagian 4).
--   job_settings    : nomor WhatsApp resmi untuk tombol "Minat Lowongan" (diubah admin).
--   job_alert_prefs : bidang yang ingin dikabari tiap anggota (fondasi notifikasi).
--   job_alert_log   : catatan notifikasi yang sudah dikirim (supaya tidak dobel).
--   job_teasers()   : kartu terkunci untuk lowongan yang masih masa Premium (tanpa judul & detail).
--   job_alert_recipients() : daftar penerima notifikasi, khusus server (service_role).
--
-- Yang TIDAK disimpan: CV, dokumen, foto, KTP/paspor, nomor telepon kandidat. Kandidat menghubungi admin lewat WhatsApp.
-- =====================================================================
begin;

-- ---------- 1. Mitra perekrut ----------
create table if not exists public.job_partners (
  id                  uuid primary key default gen_random_uuid(),
  name                text not null check (length(trim(name)) between 1 and 160),
  partner_type        text not null default 'tsk' check (partner_type in ('tsk','agen','p3mi','perusahaan','lainnya')),
  country             text not null default 'JP' check (country in ('JP','ID','lainnya')),
  contact_information text check (contact_information is null or length(contact_information) <= 500),  -- kontak PIC perekrut, hanya admin
  license_reference   text check (license_reference is null or length(license_reference) <= 200),      -- mis. nomor izin P3MI / nomor pendaftaran TSK
  verification_status text not null default 'belum' check (verification_status in ('belum','terverifikasi','ditolak')),
  verified_at         timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
comment on table public.job_partners is 'Mitra perekrut lowongan (TSK Jepang, agen, P3MI). TSK Jepang tidak otomatis punya izin penempatan PMI di Indonesia.';
alter table public.job_partners enable row level security;

-- ---------- 2. Lowongan ----------
create table if not exists public.jobs (
  id                         uuid primary key default gen_random_uuid(),
  job_code                   text not null unique check (job_code ~ '^[A-Z0-9-]{3,20}$'),
  title                      text not null check (length(trim(title)) between 3 and 160),
  title_jp                   text check (title_jp is null or length(title_jp) <= 120),
  sector                     text not null check (sector ~ '^[a-z]{2,20}$'),   -- id bidang dari data/fields.json (mis. manufaktur, makanan, konstruksi)
  position                   text check (position is null or length(position) <= 200),
  job_description            text check (job_description is null or length(job_description) <= 3000),
  location                   text check (location is null or length(location) <= 160),
  visa                       text not null default 'SSW' check (visa in ('SSW','SSW1','SSW2','Ikusei')),  -- SSW = Tokutei Ginou, nomor jenis belum disebut sumber
  shokai_type                text not null check (shokai_type in ('free','non_free')),
  shokai_fee                 text check (shokai_fee is null or length(shokai_fee) <= 1000),
  other_costs                text check (other_costs is null or length(other_costs) <= 1000),
  salary                     text check (salary is null or length(salary) <= 300),
  salary_system              text check (salary_system is null or length(salary_system) <= 1000),
  work_hours                 text check (work_hours is null or length(work_hours) <= 500),
  holidays                   text check (holidays is null or length(holidays) <= 500),
  overtime                   text check (overtime is null or length(overtime) <= 500),
  accommodation              text check (accommodation is null or length(accommodation) <= 500),
  language_requirements      text check (language_requirements is null or length(language_requirements) <= 500),
  skill_requirements         text check (skill_requirements is null or length(skill_requirements) <= 500),
  experience_requirements    text check (experience_requirements is null or length(experience_requirements) <= 500),
  other_requirements         text check (other_requirements is null or length(other_requirements) <= 1000),
  candidate_domicile         text check (candidate_domicile is null or candidate_domicile in ('jepang','indonesia','semua')),
  selection_method           text check (selection_method is null or length(selection_method) <= 300),
  benefits                   text[] not null default '{}' check (cardinality(benefits) <= 20),
  vacancies                  int check (vacancies is null or vacancies between 1 and 999),
  partner_id                 uuid references public.job_partners(id) on delete set null,
  source_name                text check (source_name is null or length(source_name) <= 160),
  source_type                text check (source_type is null or source_type in ('tsk','agen','p3mi','perusahaan','lainnya')),
  tsk_name                   text check (tsk_name is null or length(tsk_name) <= 160),
  p3mi_name                  text check (p3mi_name is null or length(p3mi_name) <= 160),
  p3mi_license_reference     text check (p3mi_license_reference is null or length(p3mi_license_reference) <= 200),
  source_verification_status text not null default 'belum' check (source_verification_status in ('belum','terverifikasi')),
  source_verified_at         timestamptz,
  published_at               timestamptz,   -- waktu terbit. Free baru bisa membaca 72 jam setelahnya. Terkunci setelah lewat.
  free_access_at             timestamptz,   -- selalu published_at + 72 jam, diisi trigger jobs_guard (tidak bisa diisi manual)
  application_deadline       timestamptz,   -- batas pendaftaran; lewat = lowongan ditutup untuk semua
  status                     text not null default 'draft' check (status in ('draft','open','closed')),
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now(),
  created_by                 uuid,
  updated_by                 uuid,
  constraint jobs_terbit_perlu_waktu check (status = 'draft' or published_at is not null)
);
comment on table public.jobs is 'Lowongan Japan Career. Premium membaca sejak published_at, Free/tamu sejak free_access_at (published_at + 72 jam). Draf hanya untuk admin.';
create index if not exists jobs_list_idx on public.jobs (status, published_at desc);
create index if not exists jobs_sector_idx on public.jobs (sector);
alter table public.jobs enable row level security;

-- Penjaga: waktu terbit tidak bisa dimundurkan dan tidak berubah lagi setelah lowongan terbit;
-- tanda "terverifikasi" mencatat waktunya sendiri; jejak pengubah dicatat.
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
    new.created_at := old.created_at; new.created_by := old.created_by;
  end if;
  if new.source_verification_status = 'terverifikasi' then
    if tg_op = 'INSERT' or old.source_verification_status <> 'terverifikasi' or new.source_verified_at is null then new.source_verified_at := now(); end if;
  else
    new.source_verified_at := null;
  end if;
  new.free_access_at := new.published_at + interval '72 hours';  -- dihitung dari waktu terbit, bukan dari waktu dibuka pengguna
  new.updated_at := now(); new.updated_by := auth.uid();
  return new;
end $$;
drop trigger if exists jobs_guard on public.jobs;
create trigger jobs_guard before insert or update on public.jobs for each row execute function public.jobs_guard();

create or replace function public.job_partners_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if new.verification_status = 'terverifikasi' then
    if tg_op = 'INSERT' or old.verification_status <> 'terverifikasi' or new.verified_at is null then new.verified_at := now(); end if;
  else new.verified_at := null; end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists job_partners_guard on public.job_partners;
create trigger job_partners_guard before insert or update on public.job_partners for each row execute function public.job_partners_guard();

-- ---------- 3. Pengaturan: nomor WhatsApp resmi ----------
create table if not exists public.job_settings (
  id              int primary key default 1 check (id = 1),
  whatsapp_number text check (whatsapp_number is null or whatsapp_number ~ '^62[0-9]{8,13}$'),  -- format 62..., tanpa + dan spasi
  updated_at      timestamptz not null default now(),
  updated_by      uuid
);
insert into public.job_settings (id, whatsapp_number) values (1, '6281237574899') on conflict (id) do nothing;
alter table public.job_settings enable row level security;

-- ---------- 4. Hak baca & tulis (RLS) ----------
-- Hak dasar tabel. Kolom detail TIDAK diberikan ke tamu (anon): tamu hanya bisa membaca ringkasan kartu.
revoke all on public.jobs, public.job_partners, public.job_settings from anon, authenticated;
grant select (id, job_code, title, title_jp, sector, position, location, visa, shokai_type, salary,
              language_requirements, skill_requirements, vacancies, source_verification_status, source_verified_at,
              published_at, free_access_at, application_deadline, status)
  on public.jobs to anon;
grant select, insert, update, delete on public.jobs to authenticated;          -- dibatasi lagi oleh policy di bawah
grant select, insert, update, delete on public.job_partners to authenticated;  -- policy: hanya admin
grant select on public.job_settings to anon, authenticated;
grant update on public.job_settings to authenticated;                         -- policy: hanya admin

drop policy if exists "admin kelola lowongan" on public.jobs;
create policy "admin kelola lowongan" on public.jobs for all to authenticated
  using ((select public.is_site_admin())) with check ((select public.is_site_admin()));

-- Anggota yang login: lowongan yang sudah terbit. Masa 72 jam pertama hanya untuk Premium.
drop policy if exists "anggota baca lowongan terbit" on public.jobs;
create policy "anggota baca lowongan terbit" on public.jobs for select to authenticated
  using (status <> 'draft' and published_at <= now() and (free_access_at <= now() or (select public.has_premium())));

-- Tamu: hanya lowongan yang sudah lewat 72 jam, dan hanya kolom ringkasan (lihat grant di atas).
drop policy if exists "tamu baca ringkasan lowongan" on public.jobs;
create policy "tamu baca ringkasan lowongan" on public.jobs for select to anon
  using (status <> 'draft' and free_access_at <= now());

drop policy if exists "admin kelola mitra" on public.job_partners;
create policy "admin kelola mitra" on public.job_partners for all to authenticated
  using ((select public.is_site_admin())) with check ((select public.is_site_admin()));

drop policy if exists "nomor wa dibaca semua" on public.job_settings;
create policy "nomor wa dibaca semua" on public.job_settings for select to anon, authenticated using (true);
drop policy if exists "admin ubah nomor wa" on public.job_settings;
create policy "admin ubah nomor wa" on public.job_settings for update to authenticated
  using ((select public.is_site_admin())) with check ((select public.is_site_admin()));

-- ---------- 5. Kartu terkunci untuk lowongan masa Premium ----------
-- Untuk tamu & Free: hanya bidang, jenis shokai, dan kapan terbuka. Judul, lokasi, gaji, dan detail tidak dikirim.
-- Premium dan admin sudah membaca lowongannya langsung, jadi tidak perlu kartu ini.
create or replace function public.job_teasers() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'server_now', now(),
    'items', coalesce((select jsonb_agg(jsonb_build_object('sector', j.sector, 'shokai_type', j.shokai_type, 'visa', j.visa,
                                                           'published_at', j.published_at, 'free_access_at', j.free_access_at)
                                        order by j.published_at desc)
                         from public.jobs j
                        where j.status <> 'draft' and j.published_at <= now() and j.free_access_at > now()
                          and not (auth.uid() is not null and public.has_premium())), '[]'::jsonb));
$$;
revoke all on function public.job_teasers() from public;
grant execute on function public.job_teasers() to anon, authenticated;

-- ---------- 6. Fondasi notifikasi ----------
-- Anggota memilih bidang yang ingin dikabari. Pengiriman (email/Telegram/push) BELUM dibuat:
-- butuh Edge Function terjadwal + layanan pengirim. Lihat docs/JAPAN-CAREER.md.
create table if not exists public.job_alert_prefs (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  enabled     boolean not null default true,
  all_sectors boolean not null default false,
  sectors     text[] not null default '{}' check (cardinality(sectors) <= 30),
  updated_at  timestamptz not null default now()
);
alter table public.job_alert_prefs enable row level security;
revoke all on public.job_alert_prefs from anon, authenticated;
grant select, insert, update, delete on public.job_alert_prefs to authenticated;
drop policy if exists "preferensi sendiri" on public.job_alert_prefs;
create policy "preferensi sendiri" on public.job_alert_prefs for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists public.job_alert_log (
  job_id  uuid not null references public.jobs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  tier    text not null check (tier in ('premium','free')),
  channel text not null default 'email',
  sent_at timestamptz not null default now(),
  primary key (job_id, user_id)
);
alter table public.job_alert_log enable row level security;  -- tanpa policy: hanya server (service_role)
revoke all on public.job_alert_log from anon, authenticated;

-- Penerima notifikasi untuk satu lowongan. Premium: sejak terbit. Free: sejak free_access_at.
-- Dipanggil HANYA oleh server (Edge Function dengan service_role), tidak oleh browser.
create or replace function public.job_alert_recipients(p_job uuid) returns table (user_id uuid, email text, tier text, send_after timestamptz)
language sql stable security definer set search_path = public as $$
  select p.user_id, u.email::text,
         case when public._has_premium(p.user_id) then 'premium' else 'free' end,
         case when public._has_premium(p.user_id) then j.published_at else j.free_access_at end
    from public.jobs j
    join public.job_alert_prefs p on p.enabled and (p.all_sectors or j.sector = any (p.sectors))
    join auth.users u on u.id = p.user_id and u.email_confirmed_at is not null
   where j.id = p_job and j.status = 'open' and j.published_at is not null
     and not exists (select 1 from public.job_alert_log l where l.job_id = j.id and l.user_id = p.user_id);
$$;
revoke all on function public.job_alert_recipients(uuid) from public, anon, authenticated;
grant execute on function public.job_alert_recipients(uuid) to service_role;

commit;

-- ---------- Cek cepat setelah dijalankan ----------
-- select count(*) from public.jobs;                         -- 0 sebelum lowongan pertama dimasukkan
-- select whatsapp_number from public.job_settings;          -- 6281237574899
-- select public.job_teasers();                              -- {"items": [], "server_now": ...}
