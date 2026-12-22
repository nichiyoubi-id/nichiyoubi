-- NichiYoubi — lowongan pertama (dari gambar resmi yang dikirim Andrian, 22 Des 2026).
-- Jalankan SETELAH 20261222_03_japan_career_jobs.sql, dan hanya setelah Andrian setuju.
-- Masuk sebagai DRAF: belum tampil ke siapa pun selain admin. Terbitkan dari halaman Kelola Lowongan
-- (waktu terbit = saat tombol Terbitkan ditekan; Free bisa membaca 72 jam kemudian).
-- Kolom yang tidak ada di gambar sengaja dikosongkan (tampil "Belum tersedia"):
--   rincian biaya shokai, biaya lain, batas pendaftaran, jenis Tokutei Ginou (1/2).
-- Status verifikasi otomatis "terverifikasi" dengan tanggal = saat baris ini dimasukkan.
insert into public.jobs (
  job_code, title, sector, position, job_description, location, visa, shokai_type,
  salary, salary_system, work_hours, holidays, overtime, accommodation,
  language_requirements, skill_requirements, experience_requirements, other_requirements,
  candidate_domicile, selection_method, benefits, vacancies, status
) values (
  'JC-0001',
  'Operator Mesin Laser & Bending (Pengolahan Logam)',
  'manufaktur',
  'Manufaktur pengolahan logam',
  E'Mengoperasikan mesin:\n- レーザー加工機 (レーザー): mesin pemotong plat besi menggunakan laser.\n- ベンダー (曲げ加工機): mesin untuk menekuk plat besi sesuai sudut yang ditentukan.',
  'Kuki-shi, Saitama-ken',
  'SSW',
  'free',
  '21,7 man yen per bulan (termasuk tunjangan, belum termasuk lembur)',
  E'Gaji bulanan. Potongan pajak sekitar 3,4 man per bulan.\n- Tunjangan transportasi sesuai jarak apato ke perusahaan, maksimal 2 man.\n- Kenaikan gaji setiap tahun di bulan 10.\n- Bonus 2 kali setahun, tergantung kemampuan dan kinerja.\n- Ada uang pensiun jika sudah keluar.',
  'Standar 08.00–17.15, istirahat 60 menit',
  'Sabtu dan Minggu, serta menurut kalender perusahaan. 115 hari libur per tahun.',
  'Ada lembur, rata-rata 20 jam per bulan',
  'Menyewa sendiri. Pihak TSK akan membantu mencarikan apartemen.',
  'Bahasa Jepang level percakapan yang baik (disebut sebagai harapan). Level JLPT atau JFT-Basic tidak disebutkan.',
  'Telah menyelesaikan jisshuu 3 atau 5 tahun di bidang manufaktur, atau memiliki senmonkyuu atau hyoukachousho di bidang terkait.',
  'Wajib memiliki pengalaman mengoperasikan mesin laser dan mesin bending.',
  E'Khusus pelamar yang berdomisili di Jepang.\n- Laki-laki, usia maksimal 35 tahun.\n- Jumlah pelamar maksimal 3 orang.\n- Kondisi fisik sehat dan penglihatan bagus.\n- Disiplin dan bisa mematuhi peraturan perusahaan dan perusahaan pengawas.',
  'jepang',
  'Interview dengan Zoom',
  array['Asuransi lengkap', 'Perusahaan besar', 'Sudah ada 5 orang Indonesia di perusahaan'],
  1,
  'draft'
) on conflict (job_code) do nothing;
