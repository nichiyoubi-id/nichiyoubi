-- NichiYoubi — JC-0001 (sudah tayang): penanda TSK (RM) di kode job dan rincian status shokai per domisili.
-- Jalankan SETELAH website versi ini tayang, dan hanya setelah Andrian setuju. Isi lain dan waktu terbit tidak berubah.
update public.jobs set job_code = 'JC-0001-RM',
  shokai_fee = E'Kandidat domisili Jepang (在日): FREE SHOKAI.\nKandidat domisili Indonesia (インドネシア在住): tidak bisa melamar lowongan ini.'
where job_code = 'JC-0001';
