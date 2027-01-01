-- NichiYoubi — Japan Career: kategori visa Gijinkoku (permintaan Andrian, 2 Jan 2027).
-- Hanya MENAMBAH dua nilai yang boleh diisi di jobs.visa. Tidak ada tabel baru, tidak ada data yang berubah. Aman dijalankan ulang.
--   Gijinkoku      : lowongan visa 技術・人文知識・国際業務 saja.
--   SSW2_Gijinkoku : lowongan yang sumbernya menyebut Tokutei Ginou 2 DAN Gijinkoku.
begin;
alter table public.jobs drop constraint if exists jobs_visa_check;
alter table public.jobs add constraint jobs_visa_check check (visa in ('SSW','SSW1','SSW2','Ikusei','Gijinkoku','SSW2_Gijinkoku'));
commit;
