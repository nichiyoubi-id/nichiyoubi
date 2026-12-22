-- Tiruan minimal Supabase (role, auth.uid, entitlements, is_site_admin, has_premium) untuk jobs-rls.test.mjs. BUKAN untuk produksi.
create role anon nologin; create role authenticated nologin; create role service_role nologin;
create schema auth; grant usage on schema auth to anon, authenticated, service_role;
create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
grant execute on function auth.uid() to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
create table public.entitlements (user_id uuid primary key, expires_at timestamptz);
create table public.site_admins (user_id uuid primary key);
create or replace function public._has_premium(p_uid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.entitlements e where e.user_id = p_uid and (e.expires_at is null or e.expires_at > now())) $$;
create or replace function public.has_premium() returns boolean language sql stable security definer set search_path = public as $$ select public._has_premium(auth.uid()) $$;
create or replace function public.is_site_admin() returns boolean language sql stable security definer set search_path = public as $$ select exists(select 1 from public.site_admins where user_id = auth.uid()) $$;
revoke all on function public._has_premium(uuid) from public, anon, authenticated;
revoke all on function public.has_premium() from public; grant execute on function public.has_premium() to authenticated;
revoke all on function public.is_site_admin() from public; grant execute on function public.is_site_admin() to authenticated;
insert into auth.users values ('00000000-0000-0000-0000-00000000000a','admin@x',now()),('00000000-0000-0000-0000-00000000000b','prem@x',now()),('00000000-0000-0000-0000-00000000000c','free@x',now());
insert into public.site_admins values ('00000000-0000-0000-0000-00000000000a');
insert into public.entitlements values ('00000000-0000-0000-0000-00000000000b', now() + interval '30 days');
