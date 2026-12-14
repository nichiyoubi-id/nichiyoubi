-- =====================================================================
-- NICHIYOUBI — Membership, Trial 14 hari, Order & Pembayaran Lynk.id
-- RANCANGAN MIGRASI (Fase 2). BELUM PERNAH DIJALANKAN DI PRODUKSI.
-- Dijalankan HANYA setelah Andrian setuju. Sifatnya menambah, tidak menghapus:
--   * tabel baru: plans, plan_display_prices, orders, trials, membership_events, webhook_events,
--                 referral_codes, referral_commissions (kode referral kreator & catatan komisi)
--   * tabel lama diperluas: entitlements (kolom masa aktif), purchases (kolom order/verifikasi)
--   * baris lama tetap; hak akses lama = tanpa kedaluwarsa (sama seperti sekarang)
-- Semua waktu disimpan sebagai timestamptz (UTC di server). Tampilan memakai zona waktu pengguna.
-- =====================================================================
begin;

-- ---------- 1. Paket & harga ----------
create table if not exists public.plans (
  id              text primary key check (id ~ '^[a-z0-9_]{2,32}$'),
  name_id         text not null,
  name_en         text not null,
  duration_months int check (duration_months is null or duration_months between 1 and 120), -- null = Lifetime
  price_amount    bigint not null check (price_amount > 0),       -- harga RESMI yang ditagih
  price_currency  char(3) not null default 'IDR' check (price_currency in ('IDR','JPY','USD')),
  active          boolean not null default false,                  -- tampil & bisa dibeli
  sort            int not null default 0,
  lynk_checkout_url text check (lynk_checkout_url is null or lynk_checkout_url ~ '^https://lynk\.id/[A-Za-z0-9_./-]+$'),
  lynk_block_id   text,
  -- Harga dengan kode referral kreator (mis. potongan Rp5.000) = produk tersembunyi TERPISAH di Lynk dengan harga itu.
  referral_price_amount      bigint check (referral_price_amount is null or referral_price_amount > 0),
  lynk_checkout_url_referral text check (lynk_checkout_url_referral is null or lynk_checkout_url_referral ~ '^https://lynk\.id/[A-Za-z0-9_./-]+$'),
  referral_ready  boolean generated always as (referral_price_amount is not null and lynk_checkout_url_referral is not null) stored,
  updated_at      timestamptz not null default now(),
  updated_by      uuid,
  constraint plans_harga_referral_lebih_murah check (referral_price_amount is null or referral_price_amount < price_amount)
);
comment on table public.plans is 'Paket membership. price_amount/price_currency = harga resmi yang ditagih. Diubah lewat admin_update_plan().';

-- Harga tampilan mata uang lain (perkiraan, BUKAN harga tagih). Tahap 1 kosong.
create table if not exists public.plan_display_prices (
  plan_id      text not null references public.plans(id) on delete cascade,
  currency     char(3) not null check (currency in ('IDR','JPY','USD')),
  amount_minor bigint not null check (amount_minor > 0),   -- IDR/JPY: rupiah/yen utuh; USD: sen
  updated_at   timestamptz not null default now(),
  primary key (plan_id, currency)
);

-- Tautan checkout = produk tersembunyi di Lynk (dibuat 14 Des 2026). Bukan rahasia.
insert into public.plans (id, name_id, name_en, duration_months, price_amount, price_currency, active, sort, lynk_checkout_url) values
  ('monthly',    'Premium Bulanan', 'Premium Monthly',  1,    29000,  'IDR', false, 1, 'https://lynk.id/atfinasandrian/e43no90lykpd/checkout'),
  ('six_months', 'Premium 6 Bulan', 'Premium 6 Months', 6,    90000,  'IDR', false, 2, 'https://lynk.id/atfinasandrian/erxyo529dk4q/checkout'),
  ('lifetime',   'Premium Lifetime','Premium Lifetime', null, 120000, 'IDR', false, 3, 'https://lynk.id/atfinasandrian/pj4gpzn2e1om/checkout')
on conflict (id) do nothing;  -- paket mulai NONAKTIF sampai tautan Lynk terpasang dan diuji
-- Harga dengan kode referral = harga resmi dikurangi Rp5.000, lewat produk Lynk tersembunyi terpisah
-- "(Kode Referral)" (dibuat 14 Des 2026, harga 24.000 / 85.000 / 115.000). Admin bisa mengubahnya di Kelola Premium.
update public.plans set referral_price_amount = price_amount - 5000
 where id in ('monthly','six_months','lifetime') and referral_price_amount is null and price_amount > 5000;
update public.plans p set lynk_checkout_url_referral = v.url
  from (values
    ('monthly',    'https://lynk.id/atfinasandrian/2eg6njpjp75o/checkout'),
    ('six_months', 'https://lynk.id/atfinasandrian/9wm9qdnnx917/checkout'),
    ('lifetime',   'https://lynk.id/atfinasandrian/94mzw3j9131j/checkout')
  ) as v(id, url)
 where p.id = v.id and p.lynk_checkout_url_referral is null;

-- ---------- 2. Hak akses: satu baris per pengguna (sumber kebenaran) ----------
alter table public.entitlements add column if not exists plan_id       text references public.plans(id);
alter table public.entitlements add column if not exists source        text not null default 'legacy';
alter table public.entitlements add column if not exists starts_at     timestamptz;
alter table public.entitlements add column if not exists expires_at    timestamptz;  -- null = tidak kedaluwarsa
alter table public.entitlements add column if not exists updated_at    timestamptz not null default now();
alter table public.entitlements add column if not exists last_order_id uuid;
do $$ begin
  alter table public.entitlements add constraint entitlements_source_chk check (source in ('legacy','admin','code','trial','lynk','manual'));
exception when duplicate_object then null; end $$;
-- Baris lama: tetap tanpa kedaluwarsa (perilaku sekarang dipertahankan)
update public.entitlements set
  source = case when code like 'ADMIN%' then 'admin' when code like 'LYNK-%' then 'lynk' when code is not null then 'code' else 'legacy' end,
  starts_at = coalesce(starts_at, granted_at)
where source = 'legacy' and starts_at is null;

-- ---------- 3. Trial: satu kali per akun (dan per email) ----------
create table if not exists public.trials (
  user_id    uuid unique references auth.users(id) on delete set null,
  email_hash text primary key,              -- sha256(lower(email)); mencegah trial ulang dengan akun baru ber-email sama
  started_at timestamptz not null default now(),
  ends_at    timestamptz not null
);
alter table public.trials enable row level security;

-- ---------- 4. Order ----------
-- ---------- Kode referral kreator ----------
-- Pembeli yang memakai kode membayar harga referral (plans.referral_price_amount).
-- Kreator mendapat komisi per transaksi yang SUDAH diverifikasi server. Pembayaran komisi ke kreator dilakukan di luar sistem; di sini hanya dicatat.
create table if not exists public.referral_codes (
  code             text primary key check (code ~ '^[A-Z0-9]{4,20}$'),
  creator_name     text not null check (length(trim(creator_name)) between 1 and 80),
  creator_contact  text check (creator_contact is null or length(creator_contact) <= 200),  -- hanya admin yang bisa membaca
  commission_kind  text not null default 'persen' check (commission_kind in ('persen','nominal')),
  commission_value numeric not null default 20 check (commission_value >= 0),               -- awal promosi: 20% dari harga yang dibayar
  active           boolean not null default true,
  note             text,
  created_at       timestamptz not null default now(),
  created_by       uuid,
  updated_at       timestamptz not null default now(),
  constraint referral_persen_wajar check (commission_kind <> 'persen' or commission_value <= 100)
);
alter table public.referral_codes enable row level security;

create table if not exists public.orders (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid references auth.users(id) on delete set null,
  plan_id           text not null references public.plans(id),
  plan_name         text not null,            -- salinan saat order dibuat
  duration_months   int,                      -- salinan; null = lifetime
  amount            bigint not null check (amount > 0),
  currency          char(3) not null default 'IDR',
  payment_provider  text not null default 'lynk',
  provider_order_id text,                     -- refId Lynk setelah dibayar
  checkout_url      text,
  status            text not null default 'pending' check (status in ('pending','paid','expired','failed')),
  created_at        timestamptz not null default now(),
  pay_by            timestamptz not null default now() + interval '24 hours',
  paid_at           timestamptz,
  result            text,                     -- diperpanjang | lifetime | sudah_lifetime | perlu_cek
  referral_code     text references public.referral_codes(code),
  list_price        bigint,                   -- harga resmi saat order dibuat (sebelum potongan)
  discount_amount   bigint not null default 0 check (discount_amount >= 0),
  unique (payment_provider, provider_order_id)
);
create index if not exists orders_user_idx on public.orders (user_id, created_at desc);
create index if not exists orders_pending_idx on public.orders (status, pay_by) where status = 'pending';
alter table public.orders enable row level security;

-- Nominal, mata uang, paket, dan pemilik order tidak boleh berubah setelah dibuat.
create or replace function public.orders_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if new.amount is distinct from old.amount or new.currency is distinct from old.currency
     or new.plan_id is distinct from old.plan_id or new.created_at is distinct from old.created_at
     or new.referral_code is distinct from old.referral_code or new.list_price is distinct from old.list_price
     or new.discount_amount is distinct from old.discount_amount
     or (new.user_id is distinct from old.user_id and new.user_id is not null) then
    raise exception 'order_tidak_boleh_diubah';
  end if;
  if old.status = 'paid' and new.status <> 'paid' then raise exception 'order_sudah_dibayar'; end if;
  return new;
end $$;
drop trigger if exists orders_guard on public.orders;
create trigger orders_guard before update on public.orders for each row execute function public.orders_guard();

-- ---------- 5. Pembayaran: tabel purchases (lama) diperluas ----------
alter table public.purchases add column if not exists order_id       uuid references public.orders(id);
alter table public.purchases add column if not exists provider       text not null default 'lynk';
alter table public.purchases add column if not exists currency       char(3) not null default 'IDR';
alter table public.purchases add column if not exists verified_at    timestamptz;
alter table public.purchases add column if not exists process_status text;   -- diterapkan | duplikat_order | perlu_cek | legacy
alter table public.purchases add column if not exists process_error  text;
alter table public.purchases add column if not exists updated_at     timestamptz not null default now();
create index if not exists purchases_order_idx on public.purchases (order_id);

-- ---------- 6. Log semua webhook (termasuk yang ditolak) ----------
create table if not exists public.webhook_events (
  id            bigserial primary key,
  received_at   timestamptz not null default now(),
  provider      text not null default 'lynk',
  event         text,
  signature_ok  boolean not null,
  ref_id        text,
  message_id    text,
  result        text,
  error         text,
  payload       jsonb,        -- disimpan hanya jika tanda tangan valid
  payload_sha256 text
);
create index if not exists webhook_events_ref_idx on public.webhook_events (ref_id);
alter table public.webhook_events enable row level security;

-- ---------- 7. Riwayat perubahan membership ----------
create table if not exists public.membership_events (
  id          bigserial primary key,
  at          timestamptz not null default now(),
  user_id     uuid references auth.users(id) on delete set null,
  kind        text not null,       -- trial_mulai | bayar_diterapkan | lifetime | sudah_lifetime | admin_ubah | kode
  order_id    uuid,
  plan_id     text,
  from_expires timestamptz,
  to_expires  timestamptz,
  actor_kind  text not null default 'system' check (actor_kind in ('system','user','admin')),
  actor       uuid,
  note        text
);
create index if not exists membership_events_user_idx on public.membership_events (user_id, at desc);
alter table public.membership_events enable row level security;

-- ---------- 8. Fungsi inti ----------
-- Satu-satunya cek hak akses Premium (dipakai RLS dan website).
create or replace function public._has_premium(p_uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.entitlements e
                 where e.user_id = p_uid and (e.expires_at is null or e.expires_at > now()))
$$;
create or replace function public.has_premium() returns boolean
language sql stable security definer set search_path = public as $$ select public._has_premium(auth.uid()) $$;
revoke all on function public._has_premium(uuid) from public, anon, authenticated;
revoke all on function public.has_premium() from public;
grant execute on function public.has_premium() to authenticated;

-- Menambah bulan kalender menurut kalender Jakarta (31 Jan + 1 bulan = 28/29 Feb).
create or replace function public._add_months(p_base timestamptz, p_months int) returns timestamptz
language sql immutable as $$ select ((p_base at time zone 'Asia/Jakarta') + make_interval(months => p_months)) at time zone 'Asia/Jakarta' $$;

-- Status membership untuk dashboard pengguna. Waktu server ikut dikirim.
create or replace function public.my_membership() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); e public.entitlements%rowtype; p public.plans%rowtype; v_active boolean; v_trial boolean; v_confirmed boolean;
begin
  if v_uid is null then return jsonb_build_object('status','guest','server_now',now()); end if;
  select * into e from public.entitlements where user_id = v_uid;
  if e.plan_id is not null then select * into p from public.plans where id = e.plan_id; end if;
  v_active := e.user_id is not null and (e.expires_at is null or e.expires_at > now());
  select exists (select 1 from public.trials t where t.user_id = v_uid) into v_trial;
  select email_confirmed_at is not null into v_confirmed from auth.users where id = v_uid;
  return jsonb_build_object(
    'status', case when not v_active then 'free' when e.source = 'trial' then 'trial' else 'premium' end,
    'source', e.source, 'plan_id', e.plan_id, 'plan_name', p.name_id, 'plan_name_en', p.name_en,
    'price_amount', p.price_amount, 'price_currency', p.price_currency,
    'starts_at', e.starts_at, 'expires_at', e.expires_at, 'lifetime', v_active and e.expires_at is null,
    'trial_used', v_trial,
    'trial_available', (not v_trial) and e.user_id is null and coalesce(v_confirmed,false),
    'email_confirmed', coalesce(v_confirmed,false),
    'server_now', now());
end $$;
revoke all on function public.my_membership() from public, anon;
grant execute on function public.my_membership() to authenticated;

-- Mulai trial 14 hari: hanya akun ber-email terverifikasi yang belum pernah punya hak akses.
create or replace function public.start_trial() returns text
language plpgsql volatile security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_email text; v_conf timestamptz; v_hash text; v_end timestamptz := now() + interval '14 days';
begin
  if v_uid is null then raise exception 'harus_login'; end if;
  select lower(email), email_confirmed_at into v_email, v_conf from auth.users where id = v_uid;
  if v_conf is null then return 'email_belum_verifikasi'; end if;
  if exists (select 1 from public.entitlements where user_id = v_uid) then return 'tidak_tersedia'; end if;
  v_hash := encode(extensions_digest(v_email), 'hex');
  insert into public.trials (user_id, email_hash, ends_at) values (v_uid, v_hash, v_end) on conflict do nothing;
  if not found then return 'sudah_pernah'; end if;
  insert into public.entitlements (user_id, product, source, starts_at, expires_at, updated_at)
  values (v_uid, 'trial', 'trial', now(), v_end, now()) on conflict (user_id) do nothing;
  if not found then raise exception 'tidak_tersedia'; end if;
  insert into public.membership_events (user_id, kind, to_expires, actor_kind, actor) values (v_uid, 'trial_mulai', v_end, 'user', v_uid);
  return 'aktif';
end $$;
revoke all on function public.start_trial() from public, anon;
grant execute on function public.start_trial() to authenticated;

-- sha256 lewat pgcrypto (di Supabase pgcrypto ada di skema extensions).
create or replace function public.extensions_digest(p text) returns bytea language plpgsql immutable as $$
begin
  begin return extensions.digest(p, 'sha256'); exception when invalid_schema_name or undefined_function then return public.digest(p, 'sha256'); end;
end $$;

-- Cek kode referral untuk halaman paket (boleh tanpa login). Hanya menjawab berlaku/tidak dan nama kreator.
create or replace function public.check_referral(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('valid', true, 'code', code, 'creator', creator_name)
                     from public.referral_codes where code = upper(trim(coalesce(p_code,''))) and active),
                  jsonb_build_object('valid', false));
$$;
revoke all on function public.check_referral(text) from public;
grant execute on function public.check_referral(text) to anon, authenticated;

-- Membuat order unik untuk pengguna yang login. Harga diambil dari server, bukan dari browser.
-- Dengan kode referral yang aktif: nominal order = harga referral dan checkout memakai produk Lynk referral,
-- sehingga pemeriksaan nominal di webhook (dibayar >= nominal order) tetap berlaku apa adanya.
drop function if exists public.create_order(text);
create or replace function public.create_order(p_plan text, p_ref text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); p public.plans%rowtype; o public.orders%rowtype; v_conf timestamptz;
        v_code text := nullif(upper(trim(coalesce(p_ref,''))), ''); v_amount bigint; v_url text;
begin
  if v_uid is null then raise exception 'harus_login'; end if;
  select email_confirmed_at into v_conf from auth.users where id = v_uid;
  if v_conf is null then raise exception 'email_belum_verifikasi'; end if;
  select * into p from public.plans where id = p_plan and active and lynk_checkout_url is not null;
  if not found then raise exception 'paket_tidak_tersedia'; end if;
  if v_code is not null then
    if not exists (select 1 from public.referral_codes where code = v_code and active) then raise exception 'kode_referral_tidak_valid'; end if;
    if not p.referral_ready then raise exception 'referral_belum_tersedia'; end if;
    v_amount := p.referral_price_amount; v_url := p.lynk_checkout_url_referral;
  else
    v_amount := p.price_amount; v_url := p.lynk_checkout_url;
  end if;
  if exists (select 1 from public.entitlements where user_id = v_uid and expires_at is null) then raise exception 'sudah_lifetime'; end if;
  if (select count(*) from public.orders where user_id = v_uid and created_at > now() - interval '1 hour') >= 10 then raise exception 'terlalu_banyak'; end if;
  -- pakai lagi order yang masih menunggu untuk paket, harga, dan kode yang sama
  select * into o from public.orders where user_id = v_uid and plan_id = p.id and status = 'pending'
    and amount = v_amount and currency = p.price_currency and referral_code is not distinct from v_code
    and pay_by > now() + interval '1 hour'
    order by created_at desc limit 1;
  if not found then
    insert into public.orders (user_id, plan_id, plan_name, duration_months, amount, currency, referral_code, list_price, discount_amount)
    values (v_uid, p.id, p.name_id, p.duration_months, v_amount, p.price_currency, v_code, p.price_amount, p.price_amount - v_amount) returning * into o;
    update public.orders set checkout_url = v_url
      || case when position('?' in v_url) > 0 then '&' else '?' end
      || 'utm_source=nichiyoubi&utm_medium=web&utm_campaign=' || p.id
      || case when v_code is not null then '&utm_term=' || v_code else '' end
      || '&utm_content=' || o.id
    where id = o.id returning * into o;
  end if;
  return jsonb_build_object('order_id', o.id, 'checkout_url', o.checkout_url, 'amount', o.amount, 'currency', o.currency, 'pay_by', o.pay_by,
                            'list_price', o.list_price, 'discount', o.discount_amount, 'referral_code', o.referral_code);
end $$;
revoke all on function public.create_order(text, text) from public, anon;
grant execute on function public.create_order(text, text) to authenticated;

-- Komisi kreator: satu baris per order berkode yang sudah DIBAYAR (diisi trigger, bukan browser).
-- Komisi dihitung dari nominal yang benar-benar dibayar setelah potongan, dengan tarif kode saat itu (snapshot).
create table if not exists public.referral_commissions (
  order_id          uuid primary key references public.orders(id),
  code              text not null references public.referral_codes(code),
  plan_id           text not null,
  amount_paid       bigint not null,
  currency          char(3) not null default 'IDR',
  commission_kind   text not null,
  commission_value  numeric not null,
  commission_amount bigint not null check (commission_amount >= 0),
  status            text not null default 'belum_dibayar' check (status in ('belum_dibayar','dibayar','batal')),
  created_at        timestamptz not null default now(),
  paid_at           timestamptz,
  paid_by           uuid,
  paid_note         text
);
create index if not exists referral_commissions_code_idx on public.referral_commissions (code, status);
alter table public.referral_commissions enable row level security;

create or replace function public.record_referral_commission() returns trigger
language plpgsql security definer set search_path = public as $$
declare r public.referral_codes%rowtype;
begin
  if new.status = 'paid' and old.status is distinct from 'paid' and new.referral_code is not null then
    select * into r from public.referral_codes where code = new.referral_code;
    insert into public.referral_commissions (order_id, code, plan_id, amount_paid, currency, commission_kind, commission_value, commission_amount)
    values (new.id, new.referral_code, new.plan_id, new.amount, new.currency, r.commission_kind, r.commission_value,
            case when r.commission_kind = 'persen' then round(new.amount * r.commission_value / 100.0)::bigint
                 else least(r.commission_value, new.amount)::bigint end)
    on conflict (order_id) do nothing;
  end if;
  return new;
end $$;
revoke all on function public.record_referral_commission() from public, anon, authenticated;
drop trigger if exists orders_referral_commission on public.orders;
create trigger orders_referral_commission after update of status on public.orders for each row execute function public.record_referral_commission();

-- Inti: menerapkan pembayaran yang SUDAH diverifikasi tanda tangannya (dipanggil Edge Function, service_role).
-- Idempoten per refId Lynk. Tidak pernah memberi akses berdasarkan redirect browser.
create or replace function public.apply_lynk_payment(
  p_ref text, p_msg text, p_total numeric, p_order uuid,
  p_email text, p_name text, p_phone text, p_items text, p_paid_at text, p_raw jsonb
) returns text language plpgsql volatile security definer set search_path = public as $$
declare o public.orders%rowtype; e public.entitlements%rowtype; v_base timestamptz; v_new timestamptz; v_res text; v_has boolean;
begin
  if coalesce(p_ref,'') = '' then raise exception 'ref_kosong'; end if;
  insert into public.purchases (ref_id, message_id, paid_at, customer_name, customer_email, customer_phone, items, grand_total, is_premium, raw, order_id, verified_at, process_status)
  values (p_ref, p_msg, p_paid_at, p_name, lower(trim(coalesce(p_email,''))), p_phone, p_items, p_total, true, p_raw, null, now(), 'diterima')
  on conflict (ref_id) do nothing;
  if not found then return 'duplikat'; end if;

  select * into o from public.orders where id = p_order for update;
  if not found then
    update public.purchases set process_status = 'perlu_cek', process_error = 'order_tidak_ditemukan', status = 'perlu_cek' where ref_id = p_ref;
    return 'perlu_cek';
  end if;
  update public.purchases set order_id = o.id where ref_id = p_ref;
  if o.status = 'paid' then
    update public.purchases set process_status = 'duplikat_order', process_error = 'order sudah dibayar oleh ' || coalesce(o.provider_order_id,'?'), status = 'perlu_cek' where ref_id = p_ref;
    return 'perlu_cek';
  end if;
  if o.user_id is null then
    update public.purchases set process_status = 'perlu_cek', process_error = 'akun_dihapus', status = 'perlu_cek' where ref_id = p_ref;
    return 'perlu_cek';
  end if;
  if p_total is null or p_total < o.amount then   -- kurang bayar (mis. voucher) -> admin
    update public.purchases set process_status = 'perlu_cek', process_error = format('nominal %s < harga order %s', p_total, o.amount), status = 'perlu_cek' where ref_id = p_ref;
    update public.orders set status = 'failed', result = 'perlu_cek' where id = o.id;
    return 'perlu_cek';
  end if;

  update public.orders set status = 'paid', paid_at = now(), provider_order_id = p_ref where id = o.id;

  select * into e from public.entitlements where user_id = o.user_id for update;
  v_has := found and (e.expires_at is null or e.expires_at > now());
  if v_has and e.expires_at is null then
    v_res := 'sudah_lifetime';             -- sudah Lifetime: catat, admin putuskan refund
  elsif o.duration_months is null then
    v_res := 'lifetime'; v_new := null;
  else
    v_base := case when v_has then greatest(now(), e.expires_at) else now() end;  -- sisa masa aktif (termasuk trial) dipertahankan
    v_new := public._add_months(v_base, o.duration_months);
    v_res := 'diperpanjang';
  end if;

  if v_res <> 'sudah_lifetime' then
    insert into public.entitlements (user_id, product, code, plan_id, source, starts_at, expires_at, updated_at, last_order_id, granted_at)
    values (o.user_id, 'full', 'LYNK-' || p_ref, o.plan_id, 'lynk', now(), v_new, now(), o.id, now())
    on conflict (user_id) do update set
      product = 'full', code = excluded.code, plan_id = excluded.plan_id, source = 'lynk',
      starts_at = case when v_has and public.entitlements.source <> 'trial' then public.entitlements.starts_at else now() end,
      expires_at = v_new, updated_at = now(), last_order_id = o.id;
  end if;

  update public.orders set result = v_res where id = o.id;
  update public.purchases set process_status = case when v_res = 'sudah_lifetime' then 'perlu_cek' else 'diterapkan' end,
         process_error = case when v_res = 'sudah_lifetime' then 'pengguna sudah Lifetime' end,
         status = case when v_res = 'sudah_lifetime' then 'perlu_cek' else 'aktif' end, updated_at = now()
  where ref_id = p_ref;
  insert into public.membership_events (user_id, kind, order_id, plan_id, from_expires, to_expires)
  values (o.user_id, case v_res when 'diperpanjang' then 'bayar_diterapkan' else v_res end, o.id, o.plan_id, e.expires_at, v_new);
  return case when v_res = 'sudah_lifetime' then 'perlu_cek' else 'aktif' end;
end $$;
revoke all on function public.apply_lynk_payment(text,text,numeric,uuid,text,text,text,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.apply_lynk_payment(text,text,numeric,uuid,text,text,text,text,text,jsonb) to service_role;

-- Order menunggu yang lewat batas -> expired (dijalankan pg_cron tiap jam). Webhook yang datang terlambat tetap diterapkan.
create or replace function public.expire_stale_orders() returns int
language sql volatile security definer set search_path = public as $$
  with x as (update public.orders set status = 'expired' where status = 'pending' and pay_by < now() returning 1) select count(*)::int from x
$$;
revoke all on function public.expire_stale_orders() from public, anon, authenticated;

-- Jalur lama (produk Rp49.000, cocok via email) diperbaiki: pembeli yang trial-nya sudah habis tetap mendapat akses.
create or replace function public.record_purchase(p_ref text, p_msg text, p_paid_at text, p_name text, p_email text, p_phone text, p_items text, p_total numeric, p_premium boolean, p_raw jsonb)
returns text language plpgsql security definer set search_path to 'public' as $function$
declare v_email text := lower(trim(coalesce(p_email, ''))); v_uid uuid; v_status text;
begin
  insert into public.purchases (ref_id, message_id, paid_at, customer_name, customer_email, customer_phone, items, grand_total, is_premium, raw, verified_at, process_status)
  values (p_ref, p_msg, p_paid_at, p_name, v_email, p_phone, p_items, p_total, p_premium, p_raw, now(), 'legacy') on conflict (ref_id) do nothing;
  if not found then return 'duplikat'; end if;
  if not p_premium then v_status := 'bukan_premium';
  elsif v_email = '' then v_status := 'tanpa_email';
  else
    select id into v_uid from auth.users where lower(email) = v_email limit 1;
    if v_uid is null then v_status := 'menunggu_daftar';
    else
      insert into public.entitlements (user_id, code, source, starts_at, expires_at, updated_at) values (v_uid, 'LYNK-' || p_ref, 'lynk', now(), null, now())
      on conflict (user_id) do update set code = excluded.code, source = 'lynk', starts_at = now(), expires_at = null, plan_id = null, updated_at = now()
        where public.entitlements.expires_at is not null;   -- jangan timpa akses tanpa batas
      insert into public.membership_events (user_id, kind, note) values (v_uid, 'lifetime', 'produk lama ' || p_ref);
      v_status := 'aktif';
    end if;
  end if;
  update public.purchases set status = v_status where ref_id = p_ref; return v_status;
end; $function$;
revoke all on function public.record_purchase(text,text,text,text,text,text,text,numeric,boolean,jsonb) from public, anon, authenticated;
grant execute on function public.record_purchase(text,text,text,text,text,text,text,numeric,boolean,jsonb) to service_role;

-- ---------- 9. Fungsi admin (semua tercatat di admin_audit) ----------
create or replace function public._require_admin() returns uuid language plpgsql stable security definer set search_path = public as $$
begin if not public.is_site_admin() then raise exception 'bukan_admin'; end if; return auth.uid(); end $$;
revoke all on function public._require_admin() from public, anon, authenticated;

create or replace function public.admin_update_plan(p_id text, p_price bigint, p_active boolean, p_checkout_url text, p_name_id text default null, p_name_en text default null)
returns void language plpgsql volatile security definer set search_path = public as $$
declare v_admin uuid := public._require_admin(); old public.plans%rowtype;
begin
  select * into old from public.plans where id = p_id for update;
  if not found then raise exception 'paket_tidak_ada'; end if;
  if p_active and nullif(trim(coalesce(p_checkout_url, old.lynk_checkout_url)),'') is null then raise exception 'tautan_lynk_wajib'; end if;
  update public.plans set price_amount = coalesce(p_price, price_amount), active = coalesce(p_active, active),
    lynk_checkout_url = coalesce(nullif(trim(p_checkout_url),''), lynk_checkout_url),
    name_id = coalesce(p_name_id, name_id), name_en = coalesce(p_name_en, name_en), updated_at = now(), updated_by = v_admin
  where id = p_id;
  insert into public.admin_audit (actor, action, detail) values (v_admin::text, 'ubah_paket',
    jsonb_build_object('plan', p_id, 'harga_lama', old.price_amount, 'harga_baru', p_price, 'aktif', p_active, 'url', p_checkout_url));
end $$;

create or replace function public.admin_set_access(p_user uuid, p_plan text, p_expires timestamptz, p_reason text)
returns void language plpgsql volatile security definer set search_path = public as $$
declare v_admin uuid := public._require_admin(); e public.entitlements%rowtype;
begin
  if coalesce(trim(p_reason),'') = '' then raise exception 'alasan_wajib'; end if;
  select * into e from public.entitlements where user_id = p_user;
  insert into public.entitlements (user_id, code, plan_id, source, starts_at, expires_at, updated_at)
  values (p_user, 'MANUAL', p_plan, 'manual', now(), p_expires, now())
  on conflict (user_id) do update set plan_id = excluded.plan_id, source = 'manual', expires_at = excluded.expires_at, updated_at = now();
  insert into public.membership_events (user_id, kind, plan_id, from_expires, to_expires, actor_kind, actor, note)
  values (p_user, 'admin_ubah', p_plan, e.expires_at, p_expires, 'admin', v_admin, p_reason);
  insert into public.admin_audit (actor, action, detail) values (v_admin::text, 'ubah_akses',
    jsonb_build_object('user', p_user, 'plan', p_plan, 'expires_lama', e.expires_at, 'expires_baru', p_expires, 'alasan', p_reason));
end $$;

-- Pembayaran "perlu_cek" yang sudah diperiksa admin: sambungkan ke order lalu terapkan ulang.
create or replace function public.admin_reapply_payment(p_ref text, p_order uuid, p_reason text)
returns text language plpgsql volatile security definer set search_path = public as $$
declare v_admin uuid := public._require_admin(); pu public.purchases%rowtype; v text;
begin
  if coalesce(trim(p_reason),'') = '' then raise exception 'alasan_wajib'; end if;
  select * into pu from public.purchases where ref_id = p_ref and process_status = 'perlu_cek' for update;
  if not found then raise exception 'pembayaran_tidak_perlu_cek'; end if;
  delete from public.purchases where ref_id = p_ref;  -- dicatat ulang oleh apply_lynk_payment di bawah (data sama)
  update public.orders set status = 'pending' where id = p_order and status in ('failed','expired');
  v := public.apply_lynk_payment(pu.ref_id, pu.message_id, greatest(pu.grand_total, (select amount from public.orders where id = p_order)), p_order,
        pu.customer_email, pu.customer_name, pu.customer_phone, pu.items, pu.paid_at, pu.raw);
  update public.purchases set process_error = coalesce(process_error,'') || ' | admin: ' || p_reason where ref_id = p_ref;
  insert into public.admin_audit (actor, action, detail) values (v_admin::text, 'terapkan_ulang',
    jsonb_build_object('ref', p_ref, 'order', p_order, 'nominal_asli', pu.grand_total, 'hasil', v, 'alasan', p_reason));
  return v;
end $$;

create or replace function public.admin_membership_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public._require_admin();
  return jsonb_build_object(
    'users', (select count(*) from auth.users),
    'trial', (select count(*) from public.entitlements where source = 'trial' and expires_at > now()),
    'premium', (select count(*) from public.entitlements where source <> 'trial' and (expires_at is null or expires_at > now())),
    'lifetime', (select count(*) from public.entitlements where expires_at is null),
    'orders_pending', (select count(*) from public.orders where status = 'pending'),
    'orders_paid_30d', (select count(*) from public.orders where status = 'paid' and paid_at > now() - interval '30 days'),
    'revenue_idr_30d', (select coalesce(sum(amount),0) from public.orders where status = 'paid' and currency = 'IDR' and paid_at > now() - interval '30 days'),
    'payments_need_review', (select count(*) from public.purchases where process_status = 'perlu_cek'),
    'referral_owed', (select coalesce(sum(commission_amount),0) from public.referral_commissions where status = 'belum_dibayar'),
    'webhooks_rejected_7d', (select count(*) from public.webhook_events where not signature_ok and received_at > now() - interval '7 days'));
end $$;

-- Cari satu pengguna berdasarkan email (untuk membantu pembeli yang Premium-nya belum aktif). Hanya admin.
create or replace function public.admin_find_user(p_email text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u record; e public.entitlements%rowtype;
begin
  perform public._require_admin();
  select id, email, created_at, email_confirmed_at into u from auth.users where lower(email) = lower(trim(coalesce(p_email,''))) limit 1;
  if u.id is null then return null; end if;
  select * into e from public.entitlements where user_id = u.id;
  return jsonb_build_object('id', u.id, 'email', u.email, 'created_at', u.created_at, 'email_confirmed', u.email_confirmed_at is not null,
    'plan_id', e.plan_id, 'source', e.source, 'expires_at', e.expires_at,
    'active', e.user_id is not null and (e.expires_at is null or e.expires_at > now()),
    'trial_used', exists (select 1 from public.trials t where t.user_id = u.id),
    'orders', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'plan', o.plan_name, 'amount', o.amount, 'currency', o.currency, 'status', o.status, 'created_at', o.created_at, 'result', o.result) order by o.created_at desc), '[]'::jsonb)
               from (select * from public.orders where user_id = u.id order by created_at desc limit 10) o));
end $$;

-- ---------- Admin: kode referral ----------
create or replace function public.admin_referral_save(p_code text, p_creator text, p_contact text, p_kind text, p_value numeric, p_active boolean, p_note text)
returns void language plpgsql volatile security definer set search_path = public as $$
declare v_admin uuid := public._require_admin(); v_code text := upper(trim(coalesce(p_code,''))); old public.referral_codes%rowtype;
begin
  if v_code !~ '^[A-Z0-9]{4,20}$' then raise exception 'kode_referral_format'; end if;
  if coalesce(trim(p_creator),'') = '' then raise exception 'nama_kreator_wajib'; end if;
  if coalesce(p_kind,'persen') not in ('persen','nominal') or p_value is null or p_value < 0 or (coalesce(p_kind,'persen') = 'persen' and p_value > 100) then
    raise exception 'komisi_tidak_valid'; end if;
  select * into old from public.referral_codes where code = v_code;
  insert into public.referral_codes (code, creator_name, creator_contact, commission_kind, commission_value, active, note, created_by)
  values (v_code, trim(p_creator), nullif(trim(coalesce(p_contact,'')),''), coalesce(p_kind,'persen'), p_value, coalesce(p_active,true), nullif(trim(coalesce(p_note,'')),''), v_admin)
  on conflict (code) do update set creator_name = excluded.creator_name, creator_contact = excluded.creator_contact,
    commission_kind = excluded.commission_kind, commission_value = excluded.commission_value,
    active = excluded.active, note = excluded.note, updated_at = now();
  insert into public.admin_audit (actor, action, detail) values (v_admin::text, case when old.code is null then 'buat_referral' else 'ubah_referral' end,
    jsonb_build_object('code', v_code, 'kreator', trim(p_creator), 'komisi', coalesce(p_kind,'persen') || ' ' || p_value, 'aktif', coalesce(p_active,true),
                       'komisi_lama', case when old.code is null then null else old.commission_kind || ' ' || old.commission_value end));
end $$;

-- Harga referral & tautan produk Lynk referral per paket.
create or replace function public.admin_update_plan_referral(p_id text, p_price bigint, p_checkout_url text)
returns void language plpgsql volatile security definer set search_path = public as $$
declare v_admin uuid := public._require_admin(); old public.plans%rowtype; v_url text := nullif(trim(coalesce(p_checkout_url,'')),'');
begin
  select * into old from public.plans where id = p_id for update;
  if not found then raise exception 'paket_tidak_ada'; end if;
  if p_price is not null and (p_price <= 0 or p_price >= old.price_amount) then raise exception 'harga_referral_tidak_valid'; end if;
  if v_url is not null and (v_url !~ '^https://lynk\.id/[A-Za-z0-9_./-]+$' or v_url = old.lynk_checkout_url) then raise exception 'tautan_referral_tidak_valid'; end if;
  update public.plans set referral_price_amount = p_price, lynk_checkout_url_referral = v_url, updated_at = now(), updated_by = v_admin where id = p_id;
  insert into public.admin_audit (actor, action, detail) values (v_admin::text, 'ubah_harga_referral',
    jsonb_build_object('plan', p_id, 'harga_lama', old.referral_price_amount, 'harga_baru', p_price, 'url', v_url));
end $$;

-- Tandai satu komisi: dibayar / batal (mis. pembeli di-refund) / belum_dibayar (koreksi).
create or replace function public.admin_referral_mark(p_order uuid, p_status text, p_note text)
returns void language plpgsql volatile security definer set search_path = public as $$
declare v_admin uuid := public._require_admin(); c public.referral_commissions%rowtype;
begin
  if p_status not in ('belum_dibayar','dibayar','batal') then raise exception 'status_komisi_tidak_valid'; end if;
  if coalesce(trim(p_note),'') = '' then raise exception 'alasan_wajib'; end if;
  select * into c from public.referral_commissions where order_id = p_order for update;
  if not found then raise exception 'komisi_tidak_ada'; end if;
  update public.referral_commissions set status = p_status,
    paid_at = case when p_status = 'dibayar' then now() end, paid_by = case when p_status = 'dibayar' then v_admin end, paid_note = trim(p_note)
  where order_id = p_order;
  insert into public.admin_audit (actor, action, detail) values (v_admin::text, 'tandai_komisi',
    jsonb_build_object('order', p_order, 'code', c.code, 'status_lama', c.status, 'status_baru', p_status, 'nominal', c.commission_amount, 'catatan', p_note));
end $$;

-- Tandai SEMUA komisi terutang satu kode sebagai dibayar (satu kali transfer ke kreator). Mengembalikan total yang ditandai.
create or replace function public.admin_referral_pay_code(p_code text, p_note text)
returns bigint language plpgsql volatile security definer set search_path = public as $$
declare v_admin uuid := public._require_admin(); v_sum bigint; v_n int;
begin
  if coalesce(trim(p_note),'') = '' then raise exception 'alasan_wajib'; end if;
  with x as (update public.referral_commissions set status = 'dibayar', paid_at = now(), paid_by = v_admin, paid_note = trim(p_note)
             where code = upper(trim(p_code)) and status = 'belum_dibayar' returning commission_amount)
  select coalesce(sum(commission_amount),0), count(*) into v_sum, v_n from x;
  insert into public.admin_audit (actor, action, detail) values (v_admin::text, 'bayar_komisi_kode',
    jsonb_build_object('code', upper(trim(p_code)), 'jumlah_transaksi', v_n, 'total', v_sum, 'catatan', p_note));
  return v_sum;
end $$;

-- Ringkasan per kode: transaksi, omzet, potongan, komisi terutang dan sudah dibayar.
create or replace function public.admin_referral_summary() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public._require_admin();
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'code', r.code, 'creator', r.creator_name, 'contact', r.creator_contact, 'kind', r.commission_kind, 'value', r.commission_value,
      'active', r.active, 'note', r.note, 'created_at', r.created_at,
      'transactions', (select count(*) from public.referral_commissions c where c.code = r.code and c.status <> 'batal'),
      'revenue', (select coalesce(sum(amount_paid),0) from public.referral_commissions c where c.code = r.code and c.status <> 'batal'),
      'discount', (select coalesce(sum(o.discount_amount),0) from public.referral_commissions c join public.orders o on o.id = c.order_id where c.code = r.code and c.status <> 'batal'),
      'owed', (select coalesce(sum(commission_amount),0) from public.referral_commissions c where c.code = r.code and c.status = 'belum_dibayar'),
      'paid', (select coalesce(sum(commission_amount),0) from public.referral_commissions c where c.code = r.code and c.status = 'dibayar'),
      'pending_orders', (select count(*) from public.orders o where o.referral_code = r.code and o.status = 'pending')
    ) order by r.active desc, r.created_at desc), '[]'::jsonb) from public.referral_codes r);
end $$;

do $$ declare f text; begin
  foreach f in array array['admin_referral_save(text,text,text,text,numeric,boolean,text)','admin_update_plan_referral(text,bigint,text)','admin_referral_mark(uuid,text,text)','admin_referral_pay_code(text,text)','admin_referral_summary()','admin_update_plan(text,bigint,boolean,text,text,text)','admin_set_access(uuid,text,timestamptz,text)','admin_reapply_payment(text,uuid,text)','admin_membership_stats()','admin_find_user(text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- ---------- 10. RLS ----------
-- paket: semua orang boleh baca paket aktif (harga ditampilkan dari server)
drop policy if exists "paket aktif dibaca semua" on public.plans;
create policy "paket aktif dibaca semua" on public.plans for select to anon, authenticated using (active or (select public.is_site_admin()));
alter table public.plans enable row level security;
grant select on public.plans to anon, authenticated;
alter table public.plan_display_prices enable row level security;
drop policy if exists "harga tampilan dibaca semua" on public.plan_display_prices;
create policy "harga tampilan dibaca semua" on public.plan_display_prices for select to anon, authenticated using (true);
grant select on public.plan_display_prices to anon, authenticated;

drop policy if exists "admin baca referral" on public.referral_codes;
create policy "admin baca referral" on public.referral_codes for select to authenticated using ((select public.is_site_admin()));
grant select on public.referral_codes to authenticated;
drop policy if exists "admin baca komisi" on public.referral_commissions;
create policy "admin baca komisi" on public.referral_commissions for select to authenticated using ((select public.is_site_admin()));
grant select on public.referral_commissions to authenticated;

drop policy if exists "order sendiri" on public.orders;
create policy "order sendiri" on public.orders for select to authenticated using (user_id = auth.uid() or (select public.is_site_admin()));
grant select on public.orders to authenticated;

drop policy if exists "riwayat sendiri" on public.membership_events;
create policy "riwayat sendiri" on public.membership_events for select to authenticated using (user_id = auth.uid() or (select public.is_site_admin()));
grant select on public.membership_events to authenticated;

drop policy if exists "admin baca pembayaran" on public.purchases;
create policy "admin baca pembayaran" on public.purchases for select to authenticated using ((select public.is_site_admin()));
grant select on public.purchases to authenticated;
drop policy if exists "admin baca webhook" on public.webhook_events;
create policy "admin baca webhook" on public.webhook_events for select to authenticated using ((select public.is_site_admin()));
grant select on public.webhook_events to authenticated;
drop policy if exists "admin baca hak akses" on public.entitlements;
create policy "admin baca hak akses" on public.entitlements for select to authenticated using ((select public.is_site_admin()));

-- Kebijakan lama "punya baris entitlements = premium" diganti cek masa aktif.
do $$ declare r record; v_new text; v_n int := 0; begin
  for r in select schemaname, tablename, policyname, qual, with_check from pg_policies
           where schemaname = 'public' and qual ilike '%from entitlements e%where (e.user_id = auth.uid())%' loop
    v_new := regexp_replace(r.qual, 'EXISTS \( SELECT 1\s+FROM entitlements e\s+WHERE \(e\.user_id = auth\.uid\(\)\)\)', '( SELECT public.has_premium() AS has_premium)', 'gi');
    if v_new = r.qual then raise exception 'kebijakan % pada % tidak cocok pola; periksa manual', r.policyname, r.tablename; end if;
    execute format('alter policy %I on %I.%I using (%s)', r.policyname, r.schemaname, r.tablename, v_new);
    v_n := v_n + 1;
  end loop;
  raise notice 'kebijakan premium diperbarui: %', v_n;
end $$;

commit;
