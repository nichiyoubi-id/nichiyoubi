-- NichiYoubi — Japan Career: tanda domisili di kartu dan status "Tutup sementara" (permintaan Andrian, 2 Jan 2027).
-- Jalankan SEBELUM website versi ini tayang (kode baru membaca candidate_domicile juga untuk tamu). Aman dijalankan ulang.
-- Tidak ada tabel baru dan tidak ada isi lowongan yang berubah. Aturan 72 jam Premium tetap sama.
begin;
-- Status baru: paused = "Tutup sementara" (terlihat, tetapi tidak menerima minat).
alter table public.jobs drop constraint if exists jobs_status_check;
alter table public.jobs add constraint jobs_status_check check (status in ('draft','open','paused','closed'));
-- Tamu boleh membaca syarat domisili di ringkasan kartu. Kolom detail lain tetap tertutup.
grant select (candidate_domicile) on public.jobs to anon;
-- Kartu lowongan sama di semua akun: selama masa Premium, tamu dan akun gratis menerima kolom ringkasan kartu saja
-- (kolom yang sama dengan yang boleh dibaca tamu). Deskripsi, rincian gaji, jam kerja, tempat tinggal, syarat lain, dan detail lain TIDAK dikirim.
create or replace function public.job_teasers() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'server_now', now(),
    'items', coalesce((select jsonb_agg(jsonb_build_object(
                                          'id', j.id, 'job_code', j.job_code, 'title', j.title, 'title_jp', j.title_jp,
                                          'sector', j.sector, 'position', j.position, 'location', j.location, 'visa', j.visa,
                                          'shokai_type', j.shokai_type, 'candidate_domicile', j.candidate_domicile, 'salary', j.salary, 'language_requirements', j.language_requirements,
                                          'skill_requirements', j.skill_requirements, 'vacancies', j.vacancies, 'source_verification_status', j.source_verification_status, 'source_verified_at', j.source_verified_at,
                                          'published_at', j.published_at, 'free_access_at', j.free_access_at, 'application_deadline', j.application_deadline, 'status', j.status)
                                        order by j.published_at desc)
                         from public.jobs j
                        where j.status <> 'draft' and j.published_at <= now() and j.free_access_at > now()
                          and not (auth.uid() is not null and public.has_premium())), '[]'::jsonb));
$$;
revoke all on function public.job_teasers() from public;
grant execute on function public.job_teasers() to anon, authenticated;
commit;
