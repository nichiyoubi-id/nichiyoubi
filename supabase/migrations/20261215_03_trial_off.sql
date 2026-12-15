-- 15 Des 2026: trial Premium gratis 14 hari dimatikan atas permintaan Andrian.
-- Tidak ada akun yang bisa memulai trial. Fungsi, tabel trials, dan data tetap ada (belum pernah dipakai, tidak ada yang dihapus).
-- Menyalakan lagi: grant execute on function public.start_trial() to authenticated;
revoke execute on function public.start_trial() from authenticated;
select has_function_privilege('authenticated', 'public.start_trial()', 'execute') as akun_masih_bisa_mulai,
       has_function_privilege('anon', 'public.start_trial()', 'execute') as tamu_masih_bisa_mulai,
       (select count(*) from public.trials) as trial_terpakai;
