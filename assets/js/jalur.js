/* NICHIYOUBI — Cek Jalur ke Jepang (#cek-jalur).
   Kuis singkat 9 pertanyaan yang menyarankan satu jalur: IM Japan, Magang Swasta (SO), Tokutei Ginou (SSW), atau Ikusei Shuro.
   Aturan saran ditulis dari sumber resmi yang dibuka 17 Des 2026:
   - IM Japan: imjapan.id Syarat Khusus (pria; wanita tidak dicoret, diberi catatan jalur terbatas/perawat lansia,
     sumber berita & LPK, bukan situs resmi, jadi ditulis sebagai hal yang perlu dipastikan ke Disnaker; SMK teknik 18–26 th; SMA 18 th 6 bln–26 th saat tes; tidak bertato/bertindik;
     tidak buta warna) dan Program Magang (3 th; tahun ke-4 dan ke-5 dibatasi aturan peralihan Jepang, dicek 26 Des 2026; pelatihan pusat dibiayai pusat;
     surat pernyataan belum pernah magang di Jepang).
   - Magang Swasta (SO), dibuka 28 Des 2026: pedoman magang MHLW & ISA April 2026 (minimal 18 th; tidak mengulang tahap magang yang sama;
     pengalaman di bidang yang sama atau alasan khusus, mis. pendidikan/pelatihan terkait), Q&A ISA (rencana magang baru sampai 31 Mar 2027,
     mulai paling lambat 30 Jun 2027; lulusan tahap 2 untuk sementara tetap bisa ke SSW 1 tanpa ujian) & Pemda Kagawa (tanpa syarat bahasa, kecuali perawatan).
     Biaya, batas usia atas, pendidikan, dan lama seleksi SO belum terverifikasi: tidak ditulis sebagai fakta, diarahkan bertanya ke SO.
     Setelah tanggal batasRencana di data/jalur.json lewat, Magang Swasta tidak disarankan lagi secara otomatis.
     Jika nilainya sama dengan jalur lain, jalur lain yang didahulukan.
   - Ikusei Shuro: Pemda Kagawa & MHLW Shimane (mulai 1 Apr 2027; A1 sebelum mulai kerja; prinsipnya 3 th;
     biaya ke lembaga pengirim maks. 2 bulan gaji; lanjut ke SSW 1 wajib lulus ujian).
   - Tokutei Ginou: MOFA (18 th ke atas; SSW 1 maks. 5 th, keluarga pada dasarnya tidak boleh; SSW 2 tanpa batas,
     keluarga boleh jika memenuhi syarat; lulusan Ginou Jisshu 2 bebas ujian) & MHLW Shimane (bisa masuk langsung dari luar Jepang).
   Belum dikonfirmasi dari sumber resmi: batas usia Ikusei Shuro (MOC Indonesia: belum tercatat di OTIT per 24 Des 2026),
   dan apakah IM Japan menjadi penyalur Ikusei Shuro setelah April 2027.
   Jawaban hanya disimpan di perangkat ini (localStorage), tidak dikirim ke server. */
window.JALUR = (function () {
  const { $, esc, ic, srcLinks } = N;
  const UIx = () => window.UI;
  const KEY = 'nichiyoubi.jalur.v1';

  const Q = [
    { k: 'sex', q: 'Jenis kelaminmu?', why: 'Untuk wanita, jalur IM Japan lebih terbatas.', o: [['pria', 'Pria'], ['wanita', 'Wanita']] },
    { k: 'age', q: 'Berapa usiamu sekarang?', why: 'IM Japan: 18–26 tahun saat tes. Magang dan Tokutei Ginou: minimal 18 tahun.', o: [['u18', 'Di bawah 18 tahun'], ['a1826', '18–26 tahun'], ['a27', '27 tahun ke atas']] },
    { k: 'edu', q: 'Pendidikan terakhirmu?', why: 'IM Japan meminta lulusan SMA atau SMK teknik.', o: [['smp', 'SMP atau di bawahnya'], ['sma', 'SMA / MA'], ['smk', 'SMK jurusan teknik'], ['smkx', 'SMK jurusan lain'], ['kuliah', 'Diploma atau sarjana']] },
    { k: 'jp', q: 'Pernah magang atau bekerja di Jepang?', why: 'Peserta IM Japan wajib belum pernah magang di Jepang. Lulusan magang punya jalan pintas ke Tokutei Ginou.', o: [['never', 'Belum pernah'], ['done', 'Pernah, magang (Ginou Jisshu) sampai selesai 3 tahun'], ['other', 'Pernah, tapi tidak selesai atau lewat jalur lain']] },
    { k: 'lang', q: 'Kemampuan bahasa Jepangmu sekarang?', why: 'Ikusei Shuro butuh setara A1 sebelum kerja. Tokutei Ginou 1 butuh setara A2 (N4 atau JFT-Basic).', o: [['none', 'Belum bisa sama sekali'], ['kana', 'Bisa hiragana dan katakana'], ['n5', 'Setara N5 atau JFT-Basic A1'], ['n4', 'Sudah lulus N4 atau JFT-Basic A2']] },
    { k: 'field', q: 'Bidang kerja yang paling kamu minati?', why: 'Tokutei Ginou butuh lulus ujian keterampilan di bidangnya.', o: [['pabrik', 'Pabrik atau manufaktur'], ['konstruksi', 'Konstruksi'], ['kaigo', 'Perawat lansia (kaigo)'], ['tani', 'Pertanian atau perikanan'], ['makan', 'Restoran atau pengolahan makanan'], ['belum', 'Belum tahu / belum ada pengalaman']] },
    { k: 'money', q: 'Bagaimana dana awalmu?', why: 'Biaya tiap jalur berbeda.', o: [['low', 'Terbatas, cari yang biayanya paling ringan'], ['mid', 'Ada sedikit untuk dokumen dan kursus'], ['ready', 'Siap bayar kursus dan ujian sendiri']] },
    { k: 'dur', q: 'Berapa lama ingin bekerja di Jepang?', why: 'Masa kerja tiap jalur berbeda.', o: [['d3', 'Sekitar 3 tahun, lalu pulang'], ['d5', 'Sampai sekitar 5 tahun'], ['long', 'Selama mungkin, kalau bisa menetap']] },
    { k: 'fam', q: 'Ingin membawa keluarga ke Jepang nanti?', why: 'Hanya Tokutei Ginou 2 yang membolehkan pasangan dan anak ikut, dengan syarat.', o: [['no', 'Tidak, berangkat sendiri'], ['later', 'Mungkin nanti, setelah beberapa tahun'], ['yes', 'Ya, ingin bersama keluarga']] }
  ];
  const FIELD = { pabrik: 'manufaktur', konstruksi: 'konstruksi', kaigo: 'perawat lansia (kaigo)', tani: 'pertanian atau perikanan', makan: 'restoran atau pengolahan makanan' };
  const ROUTE = {
    im: { name: 'IM Japan', jp: 'IM Japan', kana: '', romaji: '', sub: 'Magang resmi Kemnaker–IM Japan', href: '#im-roadmap', btn: 'Buka Roadmap IM Japan', src: ['imj-khusus', 'imj-program', 'imj-ikusei'] },
    so: { name: 'Magang Swasta (SO)', jp: '技能実習', kana: 'ぎのうじっしゅう', romaji: 'ginō jisshū', sub: 'Magang lewat lembaga pengirim swasta, sedang masa transisi', href: '#magang-so', btn: 'Pelajari Magang Swasta', src: ['mhlw-pedoman-magang', 'isa-ikusei-qa', 'kagawa'] },
    ikusei: { name: 'Ikusei Shuro', jp: '育成就労', kana: 'いくせいしゅうろう', romaji: 'ikusei shūrō', sub: 'Program baru pengganti magang, mulai 1 April 2027', href: '#ikusei', btn: 'Pelajari jalur Ikusei Shuro', path: 'ikusei', src: ['isa-ikusei', 'mhlw-shimane', 'kagawa'] },
    ssw: { name: 'Tokutei Ginou (SSW)', jp: '特定技能', kana: 'とくていぎのう', romaji: 'tokutei ginō', sub: 'Kerja langsung setelah lulus ujian bahasa dan keterampilan', href: '#ssw', btn: 'Pelajari jalur Tokutei Ginou', path: 'ssw', src: ['mofa-ssw', 'mhlw-shimane'] }
  };

  let st = load();
  function load() { try { const d = JSON.parse(localStorage.getItem(KEY) || '{}'); return { a: d.a && typeof d.a === 'object' ? d.a : {}, i: Number.isInteger(d.i) ? d.i : -1 }; } catch (e) { return { a: {}, i: -1 }; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* penyimpanan penuh/diblok: kuis tetap jalan */ } }
  const valid = () => Q.every(q => q.o.some(o => o[0] === st.a[q.k]));

  /* urutan tampil, sama dengan halaman 4 Jalur ke Jepang */
  const LIST = ['im', 'so', 'ssw', 'ikusei'];
  /* hari terakhir pengajuan rencana magang baru; tanggalnya diatur di data/jalur.json */
  const batasSO = () => (N.D.jalur && N.D.jalur.so && N.D.jalur.so.batasRencana) || '2027-03-31';

  /* ---------- aturan saran ---------- */
  function decide(a, today = Store.today()) {
    const r = { im: { s: 0, why: [], prep: [] }, so: { s: 0, why: [], prep: [] }, ikusei: { s: 0, why: [], prep: [] }, ssw: { s: 0, why: [], prep: [] } };
    const imNo = [];
    if (a.age !== 'a1826') imNo.push('usia IM Japan dibatasi 18–26 tahun saat tes');
    if (a.edu === 'smp') imNo.push('IM Japan meminta lulusan SMA atau SMK');
    if (a.jp !== 'never') imNo.push('IM Japan hanya untuk yang belum pernah magang di Jepang');
    const lowLang = a.lang === 'none' || a.lang === 'kana';
    const fld = FIELD[a.field];

    /* IM Japan */
    if (!imNo.length) {
      r.im.s = 5;
      r.im.why.push('Usia, pendidikan, dan riwayatmu masuk syarat dasar IM Japan.');
      if (a.money !== 'ready') { r.im.s += 2; r.im.why.push('Biayanya ringan: pelatihan tahap pusat dibiayai pemerintah dan tiket pesawat ditanggung penyelenggara.'); }
      if (lowLang || a.lang === 'n5') { r.im.s += 2; r.im.why.push('Bahasa Jepangmu bisa mulai dari nol: materi tes bahasa sampai bab 12, lalu ada pelatihan berasrama sekitar 4 bulan.'); }
      if (a.dur === 'd3') { r.im.s += 1; r.im.why.push('Masa magang 3 tahun, sesuai rencanamu.'); }
      if (a.dur === 'long') r.im.s -= 2;
      if (a.fam === 'yes') r.im.s -= 3; else if (a.fam === 'later') r.im.s -= 1;
      r.im.prep = ['Tes seleksi: matematika dasar, bahasa Jepang, fisik, dan wawancara.', 'Selama pelatihan tahap daerah, biaya tinggal dan makan ditanggung peserta.', a.sex === 'pria' ? 'Fisik pria: tinggi minimal 158 cm, berat minimal 50 kg, tidak buta warna, tidak bertato atau bertindik.' : 'Tidak buta warna, tidak bertato atau bertindik. Standar tinggi dan berat untuk wanita tanyakan ke Disnaker.', 'Daftar lewat Disnaker daerahmu. Jangan bayar pihak yang menjanjikan kelulusan.'];
      if (a.sex !== 'pria') { r.im.s -= a.field === 'kaigo' ? 1 : 3; r.im.prep.unshift('Untuk peserta wanita, jalur IM Japan terbatas dan biasanya di bidang perawat lansia. Pastikan dulu ke Disnaker apakah ada seleksi untuk wanita.'); }
      r.im.prep.push('IM Japan sedang masa transisi ke Ikusei Shuro, jadi syarat dan tahap seleksi bisa berubah. Tanyakan ke Disnaker sistem mana yang dipakai.');
      if (a.edu === 'smkx') r.im.prep.unshift('Halaman resmi menulis "SMK Teknis". Tanyakan ke Disnaker apakah SMK jurusanmu diterima.');
      if (a.edu === 'kuliah') r.im.prep.unshift('Halaman resmi hanya menyebut lulusan SMA dan SMK teknik. Tanyakan ke Disnaker apakah ijazah diploma atau sarjana diterima.');
      if (a.edu === 'sma') r.im.prep.unshift('Lulusan SMA minimal berusia 18 tahun 6 bulan saat tes.');
    } else r.im.s = -99;

    /* Magang Swasta (SO) */
    const soNo = [];
    if (a.age === 'u18') soNo.push('aturan magang Jepang meminta usia minimal 18 tahun');
    if (a.jp === 'done') soNo.push('peserta yang sudah menyelesaikan magang pada prinsipnya tidak bisa mengulang tahap yang sama');
    if (today > batasSO()) soNo.push('pengajuan rencana magang baru sudah ditutup, dan penggantinya adalah Ikusei Shuro');
    if (!soNo.length) {
      const care = a.field === 'kaigo';
      r.so.s = 3;
      if (a.age === 'a27') { r.so.s += 1; r.so.why.push('Aturan magang Jepang menyebut usia minimal 18 tahun, sedangkan IM Japan dibatasi sampai 26 tahun saat tes.'); }
      r.so.why.push('Program magangnya masih berjalan, jadi kamu tidak perlu menunggu Ikusei Shuro dibuka.');
      if (a.dur === 'd3') { r.so.s += 2; r.so.why.push('Masa magang sampai 3 tahun, sesuai rencanamu.'); }
      else { if (a.dur === 'd5') r.so.s += 1; r.so.why.push('Lulusan magang 3 tahun untuk saat ini masih bisa pindah ke Tokutei Ginou 1 tanpa ujian, jika bidangnya sesuai.'); }
      if (!care && a.lang !== 'n4') { r.so.s += 1; r.so.why.push('Aturan magang tidak menetapkan syarat bahasa untuk bidang di luar perawatan. SO bisa punya syarat sendiri.'); }
      if (a.lang === 'kana' || a.lang === 'n5') r.so.s += 1; /* batas pengajuan dekat: yang sudah punya dasar bahasa lebih siap */
      if (care && a.lang !== 'n4') r.so.s -= 2;
      if (fld) r.so.s += 1; else r.so.s -= 2; /* aturan meminta pengalaman atau pelatihan di bidangnya */
      if (a.money === 'low') r.so.s -= 1;
      if (a.jp === 'other') r.so.s -= 1;
      if (a.dur === 'long') r.so.s -= 1;
      if (a.fam === 'yes') r.so.s -= 3; else if (a.fam === 'later') r.so.s -= 1;
      r.so.prep = [`Tanyakan ke SO apakah rencana magangmu masih sempat diajukan. Batasnya ${N.fmtDate(batasSO())}.`, 'Kalau tidak sempat, jalur berikutnya adalah Ikusei Shuro, program penggantinya mulai 1 April 2027.', 'Siapkan bukti pengalaman, sekolah, atau pelatihan di bidang yang kamu tuju. Aturan magang memintanya.', 'Pilih SO yang diakui pemerintah Indonesia. Minta rincian biaya secara tertulis sebelum membayar.', 'Batas usia, pendidikan, dan lama seleksi tiap SO belum kami verifikasi. Tanyakan langsung ke SO.'];
      if (a.jp === 'other') r.so.prep.splice(1, 0, 'Kalau pernah magang di Jepang, pada prinsipnya kamu tidak bisa mengulang tahap yang sama. Ceritakan riwayatmu ke SO.');
      if (care) r.so.prep.splice(1, 0, 'Bidang perawat lansia punya syarat bahasa Jepang sendiri.');
      if (a.field === 'makan') r.so.prep.splice(1, 0, 'Pastikan ke SO pekerjaan apa di bidang ini yang dibuka untuk magang.');
    } else r.so.s = -99;

    /* Ikusei Shuro */
    let near = false;
    r.ikusei.s = 3;
    if (lowLang || a.lang === 'n5') { r.ikusei.s += 2; r.ikusei.why.push('Syarat bahasanya awal: cukup setara A1 (misalnya JLPT N5 atau JFT-Basic A1) sebelum mulai kerja.'); }
    if (a.money !== 'ready') { r.ikusei.s += 1; r.ikusei.why.push('Biaya yang kamu bayar ke lembaga pengirim dibatasi aturan, maksimal 2 bulan gaji.'); }
    if (a.field === 'belum') { r.ikusei.s += 1; r.ikusei.why.push('Kamu belum perlu pengalaman, karena keterampilan dilatih sambil bekerja sekitar 3 tahun.'); }
    if (a.dur === 'long' || a.dur === 'd5') { r.ikusei.s += 1; r.ikusei.why.push('Setelah sekitar 3 tahun kamu bisa lanjut ke Tokutei Ginou 1 jika lulus ujian, jadi bisa tinggal lebih lama.'); }
    else { r.ikusei.s += 1; r.ikusei.why.push('Masa kerjanya pada prinsipnya 3 tahun, sesuai rencanamu.'); }
    if ((imNo.length || a.sex !== 'pria') && a.age !== 'u18') { r.ikusei.s += 1; near = true; }
    if (a.fam === 'yes') r.ikusei.s -= 2;
    if (a.jp === 'done') r.ikusei.s -= 3;
    if (near && r.ikusei.s >= r.so.s) r.ikusei.why.unshift('Ini jalur pemula yang paling dekat untukmu.');
    r.ikusei.prep = ['Penerimaan peserta dimulai 1 April 2027. Perjanjian Indonesia dan Jepang untuk program ini belum tercatat per 24 Desember 2026.', 'Belajar sampai setara A1 (JLPT N5 atau JFT-Basic A1) atau ikut kursus A1 yang diakui.', 'Daftar hanya lewat lembaga pengirim yang sah. Cek izinnya di KP2MI.'];

    /* Tokutei Ginou */
    r.ssw.s = 2;
    if (a.jp === 'done') { r.ssw.s += 5; r.ssw.why.push('Kamu sudah menyelesaikan magang, jadi bebas ujian bahasa dan keterampilan untuk SSW 1 di bidang yang sama.'); }
    if (a.lang === 'n4' && a.jp !== 'done') { r.ssw.s += 4; r.ssw.why.push('Syarat bahasa SSW 1 (N4 atau JFT-Basic A2) sudah kamu penuhi.'); }
    else if (a.lang === 'n5') { r.ssw.s += 1; r.ssw.why.push('Kamu sudah setara N5, tinggal satu level lagi ke N4 atau JFT-Basic A2.'); }
    if (a.money === 'ready') { r.ssw.s += 2; r.ssw.why.push('Kamu siap membiayai kursus dan ujian sendiri, jadi bisa berangkat tanpa menunggu program magang.'); }
    if (a.fam === 'yes') { r.ssw.s += 3; r.ssw.why.push('Hanya Tokutei Ginou 2 yang membolehkan pasangan dan anak ikut, jika memenuhi syarat.'); }
    else if (a.fam === 'later') { r.ssw.s += 1; r.ssw.why.push('Jika nanti naik ke Tokutei Ginou 2, keluarga bisa ikut dengan syarat.'); }
    if (a.dur === 'long') { r.ssw.s += 2; r.ssw.why.push('Tokutei Ginou 2 tidak punya batas perpanjangan, cocok jika ingin lama di Jepang.'); }
    else if (a.dur === 'd5') { r.ssw.s += 1; r.ssw.why.push('SSW 1 bisa sampai total 5 tahun.'); }
    if (fld) { r.ssw.s += 1; r.ssw.why.push('Kamu sudah punya bidang tujuan: ' + fld + '.'); }
    if (a.jp === 'other') r.ssw.s += 1;
    r.ssw.prep = [
      a.jp === 'done' ? 'Siapkan sertifikat atau bukti selesai magang. Jika pindah ke bidang lain, kamu tetap perlu lulus ujian keterampilan bidang itu.' : a.lang === 'n4' ? 'Siapkan sertifikat N4 atau JFT-Basic A2 yang sudah kamu punya.' : 'Lulus ujian bahasa: JFT-Basic A2 atau JLPT N4.',
      a.jp === 'done' ? 'Cari perusahaan penerima lewat lembaga penempatan resmi.' : 'Lulus ujian keterampilan bidang' + (fld ? ' ' + fld : ' yang kamu pilih') + '.',
      'SSW 1 maksimal total 5 tahun, dan keluarga pada dasarnya tidak boleh ikut.'
    ];
    if (a.field === 'kaigo') r.ssw.prep.push('Bidang perawat lansia punya ujian bahasa tambahan khusus perawatan.');
    if (a.field === 'makan') r.ssw.prep.push('Penerbitan izin bidang restoran sempat dihentikan sementara pada 2026. Cek status terbaru di ISA.');

    const order = ['im', 'ikusei', 'ssw', 'so']; /* pemenang kalau nilainya sama */
    const rank = order.slice().sort((x, y) => r[y].s - r[x].s || order.indexOf(x) - order.indexOf(y));
    return { r, rank, imNo, soNo, young: a.age === 'u18' };
  }

  /* ---------- tampilan ---------- */
  const H = () => UIx().head({ jp: '進路診断', kana: 'しんろしんだん', romaji: 'shinro shindan', title: 'Cek Jalur ke Jepang', sub: 'Jawab 9 pertanyaan singkat. Kami sarankan satu jalur yang paling cocok beserta alasannya.' });
  function intro() {
    return `${H()}
    ${MK.say('chibi-guru', '<b class="mk-t">Aku bantu cari jalur yang paling cocok untukmu.</b><span>Jawab 9 pertanyaan dengan jujur, nanti Chibi jelaskan alasannya.</span>', { cls: 'mk-jalur' })}
    <section class="sec"><div class="card">
      <h3 class="h20">Jalur yang dibandingkan</h3>
      <ul class="planned" style="margin-top:10px">${LIST.map(k => `<li><b>${esc(ROUTE[k].name)}</b> · ${esc(ROUTE[k].sub)}</li>`).join('')}</ul>
      <p class="tiny" style="margin-top:10px">Sekitar 2 menit. Jawabanmu hanya disimpan di perangkat ini.</p>
      <div class="row" style="margin-top:14px;gap:10px;flex-wrap:wrap"><button type="button" class="btn pri" data-jact="start">${ic('play', 18)}Mulai</button>${valid() ? `<button type="button" class="btn ghost" data-jact="result">Lihat hasil terakhir</button>` : ''}</div>
    </div></section>${UIx().foot()}`;
  }
  function question(i) {
    const q = Q[i], cur = st.a[q.k], pct = Math.round((i + 1) / Q.length * 100);
    return `<section class="mkj-head"><a class="mkj-crumb" href="#cek-jalur" data-jact="home"><span class="jp">進路診断</span> Cek Jalur ke Jepang</a>
      <div class="mkj-prog"><span class="mkj-bar"><i style="width:${pct}%"></i></span><span class="mkj-n">${i + 1} / ${Q.length}</span></div></section>
    <section class="sec" style="margin-top:14px">
      <div class="mkj-ask">${MK.img('chibi-guru')}<div class="mkj-b"><span class="mkj-lbl">Chibi bertanya:</span><h2 class="mkj-q">${esc(q.q)}</h2><span class="mkj-why">${esc(q.why)}</span></div></div>
      <div class="mkj-opts" role="list">${q.o.map(([v, t]) => `<button type="button" role="listitem" data-jact="ans" data-k="${q.k}" data-v="${v}" class="${cur === v ? 'on' : ''}" aria-pressed="${cur === v}"><span class="mkj-dot" aria-hidden="true"></span><b>${esc(t)}</b></button>`).join('')}</div>
      <div class="row" style="margin-top:16px"><button type="button" class="btn ghost sm" data-jact="back">${i ? 'Kembali' : 'Batal'}</button></div>
    </section>`;
  }
  function result() {
    const { r, rank, imNo, soNo, young } = decide(st.a);
    const top = rank[0], R = ROUTE[top], x = r[top];
    const second = rank.find(k => k !== top && r[k].s > 0);
    const li = arr => `<ul class="planned" style="margin-top:8px">${arr.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
    const pathBtn = R.path ? `<button type="button" class="btn ghost" data-act="path" data-v="${R.path}">${ic('check', 18)}Jadikan jalur Roadmap saya</button>` : '';
    return `${UIx().head({ crumb: '<a href="#cek-jalur" data-jact="home">Cek Jalur ke Jepang</a> / Hasil', jp: R.jp, kana: R.kana, romaji: R.romaji, title: 'Saran: ' + R.name, sub: esc(R.sub) })}
    ${young ? `<div class="note" style="margin-bottom:12px"><b>Kamu belum 18 tahun.</b> Semua jalur di sini butuh usia minimal 18 tahun saat mendaftar atau tes. Pakai waktu sekarang untuk belajar bahasa Jepang. Saran di bawah untuk nanti.</div>` : ''}
    <section class="mkj-res"><span class="mkj-lbl2">Jalur yang paling cocok untukmu</span><div class="mkj-name">${R.jp !== R.name ? `<span class="jp">${esc(R.jp)}</span>` : ''}<b>${esc(R.name)}</b></div>
      <ul class="mkj-why2">${(x.why.length ? x.why : ['Dari jawabanmu, jalur ini yang syaratnya paling dekat.']).slice(0, 2).map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      <div class="mkj-chibi"><span><b>Chibi:</b> Langkah berikutnya, ${esc((x.prep[0] || R.sub).replace(/^./, c => c.toLowerCase()))}</span></div>
      <a class="mkj-cta" href="${R.href}">${esc(R.btn)} ${ic('arrow', 16)}</a></section>
    <section class="sec"><div class="card">
      <h3>Kenapa ${esc(R.name)}?</h3>${li(x.why.length ? x.why : ['Dari jawabanmu, jalur ini yang syaratnya paling dekat.'])}
      <h3 style="margin-top:14px">Yang perlu kamu siapkan</h3>${li(x.prep)}
      <div class="row" style="margin-top:14px;gap:10px;flex-wrap:wrap"><a class="btn pri" href="${R.href}">${esc(R.btn)} ${ic('arrow', 16)}</a>${pathBtn}</div>
      ${srcLinks(R.src, 'Sumber resmi')}
    </div></section>
    ${second ? `<section class="sec"><div class="card"><h3>Bisa juga: ${esc(ROUTE[second].name)}</h3><p class="small mute" style="margin-top:6px">${esc(r[second].why[0] || ROUTE[second].sub)}</p><a class="btn ghost sm" style="margin-top:10px" href="${ROUTE[second].href}">Lihat jalur ini ${ic('arrow', 16)}</a></div></section>` : ''}
    ${top !== 'im' && imNo.length ? `<p class="tiny" style="margin:4px 0 12px">IM Japan tidak disarankan karena ${esc(imNo.join(', '))}.</p>` : ''}
    ${soNo.length && !young ? `<p class="tiny" style="margin:4px 0 12px">Magang Swasta tidak disarankan karena ${esc(soNo.join(', '))}.</p>` : ''}
    <div class="note"><b>Ini saran, bukan jaminan lolos.</b> Syarat bisa berubah dan setiap seleksi punya penilaian sendiri. Selalu cek sumber resmi sebelum mendaftar atau membayar apa pun.</div>
    <div class="row" style="margin:14px 0;gap:10px;flex-wrap:wrap"><button type="button" class="btn ghost" data-jact="start">Ulangi kuis</button></div>
    ${UIx().foot()}`;
  }
  function route() {
    if (st.i >= 0 && st.i < Q.length) return question(st.i);
    if (st.i === Q.length && valid()) return result();
    return intro();
  }
  function show() { $('#view').innerHTML = route(); pageTo(0, 0); }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-jact]'); if (!b) return;
    e.preventDefault();
    const a = b.dataset.jact;
    if (a === 'start') { st = { a: {}, i: 0 }; }
    else if (a === 'home') { st.i = -1; }
    else if (a === 'result') { st.i = Q.length; }
    else if (a === 'back') { st.i = st.i > 0 ? st.i - 1 : -1; }
    else if (a === 'ans') { const q = Q.find(x => x.k === b.dataset.k); if (!q || !q.o.some(o => o[0] === b.dataset.v)) return; st.a[q.k] = b.dataset.v; st.i = Math.min(Q.indexOf(q) + 1, Q.length); }
    save();
    if (location.hash !== '#cek-jalur') location.hash = '#cek-jalur'; else show();
  });
  return { route, decide, Q };
})();
