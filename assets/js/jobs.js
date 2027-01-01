/* NichiYoubi — Japan Career: lowongan Tokutei Ginou dan Gijinkoku (#karier, #job-KODE, #kelola-lowongan).
   Data lowongan ada di Supabase (tabel jobs, lihat supabase/migrations/20261222_03_japan_career_jobs.sql).
   Siapa melihat apa DIPUTUSKAN DATABASE (RLS), bukan file ini:
     - Premium (termasuk trial): lowongan terbit sejak published_at.
     - Akun gratis & tamu: sejak free_access_at (published_at + 72 jam). Tamu hanya ringkasan kartu.
     - Lowongan dengan premium_first = false terbuka untuk semua akun sejak terbit (free_access_at = published_at).
     - Kartu lowongan sama di semua akun. Selama masa Premium, Free/tamu menerima isi kartunya saja lewat RPC job_teasers
       (ditandai locked); kolom detail tidak pernah dikirim database sebelum free_access_at.
   Kandidat tidak mengunggah dokumen dan tidak mengisi formulir di sini: tombol "Minat Lowongan" membuka
   WhatsApp admin dengan pesan otomatis. Nomor WA diatur admin (tabel job_settings), cadangan: adminWa di config.js.
   Bergantung pada core.js (N), auth.js (Auth), app.js (window.UI), maskot.js (MK). */
window.JOBS = (function () {
  const { esc, ic, D, toast } = N;
  const UIx = () => window.UI;
  const A = () => Auth.state;
  const SB = () => Auth.client();
  const SUMMARY = 'id,job_code,title,title_jp,sector,position,location,visa,shokai_type,candidate_domicile,salary,language_requirements,skill_requirements,vacancies,source_verification_status,source_verified_at,published_at,free_access_at,application_deadline,status';
  /* Status shokai mengikuti DOMISILI kandidat (ketentuan Andrian, 2 Jan 2027): shokai_type 'free' = FREE SHOKAI untuk kandidat
     yang berdomisili di Jepang, dan NO FREE SHOKAI untuk kandidat yang berdomisili di Indonesia. 'non_free' = NO FREE SHOKAI untuk semua.
     Lowongan khusus domisili Jepang (candidate_domicile 'jepang'): status Indonesia diganti tanda silang "Domisili Indonesia: tidak bisa". */
  const SHOKAI = { free: 'Free Shokai (domisili Jepang), No Free Shokai (domisili Indonesia)', non_free: 'No Free Shokai (semua domisili)' };
  const jpOnly = j => j.candidate_domicile === 'jepang';
  const shokaiTxt = j => !jpOnly(j) ? SHOKAI[j.shokai_type] || '-' : `${j.shokai_type === 'free' ? 'Free' : 'No Free'} Shokai (khusus domisili Jepang)`;
  const shokaiHit = j => F.shokai === 'all' || j.shokai_type === F.shokai || (j.shokai_type === 'free' && !jpOnly(j));
  const VISA = { SSW: 'Tokutei Ginou', SSW1: 'Tokutei Ginou 1', SSW2: 'Tokutei Ginou 2', Ikusei: 'Ikusei Shuro', Gijinkoku: 'Gijinkoku', SSW2_Gijinkoku: 'Tokutei Ginou 2 dan Gijinkoku' };
  /* Kategori visa. Lowongan dengan dua visa masuk ke dua kategori. */
  const CATS = { tg: 'Tokutei Ginou', gijinkoku: 'Gijinkoku', ikusei: 'Ikusei Shuro' };
  const cats = v => v === 'Gijinkoku' ? ['gijinkoku'] : v === 'SSW2_Gijinkoku' ? ['tg', 'gijinkoku'] : v === 'Ikusei' ? ['ikusei'] : ['tg'];
  const catHit = v => F.cat === 'all' || cats(v).includes(F.cat);
  /* Bidang di luar Tokutei Ginou (tidak ada di data/fields.json). */
  const EXTRA = { hewan: 'Peternakan (pemeliharaan hewan)' };
  /* Akhiran huruf pada kode job = penanda TSK: tersimpan JC-0002-RM, tampil "JC-0002 (RM)". */
  const code = c => String(c || '').replace(/-([A-Z]{2,3})$/, ' ($1)');
  const SRC = { tsk: 'TSK (登録支援機関)', agen: 'Agen perekrutan', p3mi: 'P3MI', perusahaan: 'Perusahaan', lainnya: 'Lainnya' };
  const DOM = { jepang: 'Khusus domisili Jepang', indonesia: 'Berdomisili di Indonesia', semua: 'Di Jepang atau Indonesia' };
  const NA = '<span class="jc-na">Tidak dicantumkan</span>';
  const DISCLAIMER = [
    'NICHIYOUBI merupakan platform informasi dan fasilitasi komunikasi awal terkait peluang kerja di Jepang. NICHIYOUBI bukan P3MI dan tidak menyelenggarakan penempatan Pekerja Migran Indonesia.',
    'Proses pemeriksaan kandidat, seleksi, dan penempatan dilakukan oleh pihak yang berwenang sesuai ketentuan yang berlaku.',
    'NICHIYOUBI tidak memungut biaya penempatan dari pencari kerja. Informasi biaya pada setiap lowongan harus diperiksa secara terperinci melalui pihak perekrut resmi.',
    'NICHIYOUBI tidak menjamin kelulusan seleksi maupun keberangkatan kerja.'
  ];

  const st = { key: null, loading: false, err: null, jobs: [], teasers: [], offset: 0, wa: null, prefs: null, prefsDraft: null };
  const F = { q: '', shokai: 'all', sector: 'all', cat: 'all' };
  const ADM = { key: null, loading: false, err: null, list: [], partners: [], edit: null, msg: null };

  /* ---------- waktu: pakai jam server (dari job_teasers) supaya label "dibuka/ditutup" tidak tergantung jam HP ---------- */
  const now = () => Date.now() + st.offset;
  const t = v => (v ? new Date(v).getTime() : NaN);
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const pad = n => String(n).padStart(2, '0');
  const fDate = v => { const d = new Date(v); return isNaN(d) ? '' : `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`; };
  const fTime = v => { const d = new Date(v); return isNaN(d) ? '' : `${fDate(v)}, ${pad(d.getHours())}.${pad(d.getMinutes())}`; };
  const left = ms => { const h = Math.max(0, Math.ceil(ms / 36e5)); return h >= 24 ? `${Math.floor(h / 24)} hari${h % 24 ? ' ' + (h % 24) + ' jam' : ''}` : `${h} jam`; };

  const fieldName = id => { const f = (D.fields.fields || []).find(x => x.id === id); return f ? f.id_name : (EXTRA[id] || id || '—'); };
  const fieldJp = id => { const f = (D.fields.fields || []).find(x => x.id === id); return f ? f.jp : ''; };
  const isPrem = () => !!A().entitled;
  const expired = j => !!(j.application_deadline && t(j.application_deadline) <= now());
  const isOpen = j => j.status === 'open' && !expired(j);
  const statusLabel = j => j.status === 'draft' ? 'Draf' : j.status === 'closed' ? 'Ditutup' : j.status === 'paused' ? 'Tutup sementara' : expired(j) ? 'Pendaftaran berakhir' : t(j.published_at) > now() ? 'Terjadwal' : 'Dibuka';
  const early = j => t(j.free_access_at) > now();
  const ml = s => esc(s).replace(/\n/g, '<br>');
  const val = s => (s == null || String(s).trim() === '' ? NA : ml(s));

  /* ---------- nomor WhatsApp & pesan otomatis ---------- */
  const waNumber = () => String(st.wa || (window.NCY_CONFIG && window.NCY_CONFIG.adminWa) || '').replace(/\D/g, '');
  function waText(j) {
    return ['Halo Admin NichiYoubi.', '', 'Saya berminat dengan lowongan berikut:', '',
      `Kode Job: ${code(j.job_code)}`, `Posisi: ${j.title}`, `Bidang: ${fieldName(j.sector)}`, `Jenis visa: ${VISA[j.visa] || j.visa}`, `Lokasi: ${j.location || '-'}`, `Status shokai: ${shokaiTxt(j)}`, '',
      'Mohon informasi mengenai persyaratan awal dan proses selanjutnya.', '', 'Terima kasih.'].join('\n');
  }
  const waUrl = j => { const n = waNumber(); return /^62\d{8,13}$/.test(n) ? `https://wa.me/${n}?text=${encodeURIComponent(waText(j))}` : ''; };

  /* ---------- memuat data ---------- */
  const userKey = () => [A().configured, A().ready, A().user && A().user.id, isPrem(), A().admin].join('|');
  function ensure() {
    const k = userKey();
    if (!A().ready || st.loading || st.key === k) return;
    st.key = k; st.loading = true; st.err = null;
    load().catch(e => { st.err = (e && e.message) || String(e); }).finally(() => { st.loading = false; UIx().rerender(); });
  }
  async function load() {
    const sb = SB();
    if (!sb) { st.jobs = []; st.teasers = []; return; }
    const signed = !!A().user;
    let q = sb.from('jobs').select(signed ? '*' : SUMMARY).neq('status', 'draft').not('published_at', 'is', null).order('published_at', { ascending: false }).limit(200);
    const [jobs, tz, wa, pr] = await Promise.all([
      q, sb.rpc('job_teasers'), sb.from('job_settings').select('whatsapp_number').eq('id', 1).maybeSingle(),
      signed ? sb.from('job_alert_prefs').select('enabled, all_sectors, sectors').eq('user_id', A().user.id).maybeSingle() : Promise.resolve({ data: null })
    ]);
    if (jobs.error) throw jobs.error;
    if (tz.data && tz.data.server_now) st.offset = t(tz.data.server_now) - Date.now();
    st.teasers = ((tz.data && tz.data.items) || []).map(x => Object.assign(x, { locked: true }));
    st.jobs = (jobs.data || []).filter(j => t(j.published_at) <= now()); /* admin juga melihat yang terjadwal; di halaman publik disembunyikan */
    const punya = new Set(st.jobs.map(j => j.job_code)); st.teasers = st.teasers.filter(x => !punya.has(x.job_code)); /* admin tanpa Premium sudah membaca lowongannya langsung */
    st.wa = wa.data && wa.data.whatsapp_number;
    st.prefs = pr.data || null; st.prefsDraft = null;
  }

  /* ---------- komponen ---------- */
  const chipShokai = j => jpOnly(j)
    ? `<span class="chip jc-sh ${j.shokai_type === 'free' ? 'free">FREE' : 'paid">NO FREE'} SHOKAI · Domisili Jepang</span><span class="chip jc-sh no"><b aria-hidden="true">✕</b>Domisili Indonesia: tidak bisa</span>`
    : `${j.shokai_type === 'free' ? '<span class="chip jc-sh free">FREE SHOKAI · Domisili Jepang</span>' : ''}<span class="chip jc-sh paid">NO FREE SHOKAI · ${j.shokai_type === 'free' ? 'Domisili Indonesia' : 'Semua domisili'}</span>`;
  const chipVisa = v => cats(v).map(c => `<span class="chip jc-vs ${c}">${CATS[c]}</span>`).join('');
  const chipStatus = j => { const l = statusLabel(j); return `<span class="chip ${l === 'Dibuka' ? 'done' : l === 'Terjadwal' || l === 'Draf' ? 'prog' : 'pending'}">${l}</span>`; };
  const chipVerif = j => j.source_verification_status === 'terverifikasi'
    ? `<span class="chip set">${ic('shield', 12)}Diverifikasi${j.source_verified_at ? ' ' + esc(fDate(j.source_verified_at)) : ''}</span>`
    : '<span class="chip jc-unv">Belum diverifikasi</span>';
  const chipEarly = j => early(j) ? `<span class="chip prem">★ Akses awal Premium</span>` : '';

  function card(j) {
    const rows = [
      ['pin', j.location], ['yen', j.salary], ['chat', j.language_requirements && 'Bahasa: ' + j.language_requirements], ['badge', j.skill_requirements && 'Sertifikat: ' + j.skill_requirements]
    ].filter(r => r[1]);
    return `<article class="card jc-card${isOpen(j) ? '' : ' closed'}">
      <div class="jc-chips">${chipStatus(j)}${chipVisa(j.visa)}${chipEarly(j)}</div>
      <div class="jc-chips">${chipShokai(j)}</div>
      <h3 class="jc-t">${esc(j.title)}</h3>
      <p class="jc-sec">${ic('brief', 14)}${esc(fieldName(j.sector))}${fieldJp(j.sector) ? ` <span class="jp">${esc(fieldJp(j.sector))}</span>` : ''}</p>
      ${rows.length ? `<ul class="jc-meta">${rows.map(([i, v]) => `<li>${ic(i, 15)}<span>${esc(v.replace(/(^|: )- /, '$1').replace(/\n-? ?/g, ' · '))}</span></li>`).join('')}</ul>` : ''}
      <div class="jc-foot"><div class="jc-dates tiny"><span>Terbit ${esc(fDate(j.published_at))}</span>${j.application_deadline ? `<span>Batas ${esc(fDate(j.application_deadline))}</span>` : ''}</div>${chipVerif(j)}</div>
      <a class="btn pri jc-btn" href="#job-${encodeURIComponent(j.job_code)}">${j.locked ? ic('lock', 16) : ''}Lihat Detail ${j.locked ? '' : ic('arrow', 16)}</a>
      ${j.locked ? `<p class="tiny jc-lockn">Detail khusus Premium. Akun gratis bisa membukanya dalam <b>${esc(left(t(j.free_access_at) - now()))}</b> lagi.</p>` : ''}
    </article>`;
  }
  const disclaimer = () => `<section class="card jc-disc sec" aria-label="Disclaimer"><h2 class="h20">${ic('shield', 18)} Disclaimer</h2>${DISCLAIMER.map(p => `<p>${esc(p)}</p>`).join('')}</section>`;
  const steps = () => `<section class="card sec jc-how"><h2 class="h20">Cara kerja Job Connection</h2><ol>
      <li><b>Pilih lowongan</b> dan baca detailnya, termasuk jenis shokai dan biaya.</li>
      <li><b>Tekan Minat Lowongan.</b> WhatsApp admin NichiYoubi terbuka dengan pesan yang sudah terisi.</li>
      <li><b>Admin menanyakan syarat dasar</b> lewat chat (sertifikat, bahasa, domisili, kesediaan lokasi). Admin tidak meminta dokumen pada tahap ini.</li>
      <li><b>Jika cocok dengan syarat perekrut</b> dan kamu setuju, admin bisa menghubungkanmu dengan PIC perekrut. Pemeriksaan dokumen, seleksi, dan proses resmi dilakukan pihak perekrut yang berwenang.</li></ol></section>`;

  /* ---------- halaman daftar ---------- */
  function filtered() {
    const q = F.q.trim().toLowerCase();
    const hit = j => !q || [j.job_code, code(j.job_code), VISA[j.visa], j.title, j.title_jp, j.position, j.location, fieldName(j.sector), fieldJp(j.sector), j.salary, j.language_requirements, j.skill_requirements].join(' ').toLowerCase().includes(q);
    return [...st.jobs, ...st.teasers].filter(j => shokaiHit(j) && catHit(j.visa) && (F.sector === 'all' || j.sector === F.sector) && hit(j))
      .sort((a, b) => (isOpen(b) - isOpen(a)) || (t(b.published_at) - t(a.published_at)) || String(a.job_code).localeCompare(String(b.job_code)));
  }
  function list() {
    ensure();
    const loading = !A().ready || (st.loading && st.key !== null && !st.jobs.length && !st.teasers.length);
    const items = filtered();
    const sectors = {}; [...st.jobs, ...st.teasers].forEach(j => { sectors[j.sector] = (sectors[j.sector] || 0) + 1; });
    const openN = [...st.jobs, ...st.teasers].filter(isOpen).length, any = st.jobs.length || st.teasers.length;
    const hero = UIx().head({ jp: '日本で働く仕事', kana: 'にほんで はたらく しごと', romaji: 'nihon de hataraku shigoto', title: 'Japan Career',
      sub: `<b class="jc-subt">Lowongan Tokutei Ginou dan Gijinkoku</b><br>Temukan peluang kerja di Jepang berdasarkan bidang pekerjaan, jenis shokai, dan persyaratan yang sesuai. Informasi lowongan berasal dari lembaga atau mitra perekrut. Rincian perekrut dijelaskan admin lewat WhatsApp.` });
    const stats = `<div class="jc-stats"><div><b>${openN}</b><span>lowongan dibuka</span></div><div><b>${st.teasers.length + st.jobs.filter(early).length}</b><span>akses awal Premium</span></div><div><b>72 jam</b><span>lebih awal untuk Premium</span></div></div>`;
    const prem = isPrem() ? `<div class="note sec"><b>Kamu Premium.</b> Lowongan baru langsung terbuka untukmu sejak terbit.</div>`
      : `<div class="card jc-upsell sec"><div><b>Buka detail lowongan baru 72 jam lebih awal</b><p class="small mute">Kartu lowongan sama untuk semua akun. Detail dan tombol Minat Lowongan pada lowongan bertanda Akses awal Premium terbuka untuk akun gratis 72 jam setelah terbit.</p></div><a class="btn pri" href="#premium">Lihat Premium</a></div>`;
    const seg = `<div class="jc-seg" role="group" aria-label="Jenis shokai">${[['all', 'Semua'], ['free', 'Free Shokai'], ['non_free', 'No Free Shokai']].map(([k, l]) => `<button type="button" data-lact="shokai" data-v="${k}" aria-pressed="${F.shokai === k}" class="${F.shokai === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    const all = [...st.jobs, ...st.teasers], catK = ['all', 'tg', 'gijinkoku'].concat(all.some(x => x.visa === 'Ikusei') ? ['ikusei'] : []);
    const segCat = `<div class="jc-seg" style="grid-template-columns:repeat(${catK.length},1fr)" role="group" aria-label="Kategori visa">${catK.map(k => `<button type="button" data-lact="cat" data-v="${k}" aria-pressed="${F.cat === k}" class="${F.cat === k ? 'on' : ''}">${k === 'all' ? 'Semua visa' : CATS[k]}</button>`).join('')}</div>`;
    const chips = `<div class="jc-fields" role="group" aria-label="Bidang pekerjaan"><button type="button" data-lact="sector" data-v="all" class="${F.sector === 'all' ? 'on' : ''}">Semua bidang</button>${Object.keys(sectors).sort((a, b) => fieldName(a).localeCompare(fieldName(b))).map(s => `<button type="button" data-lact="sector" data-v="${esc(s)}" class="${F.sector === s ? 'on' : ''}">${esc(fieldName(s))} <span>${sectors[s]}</span></button>`).join('')}</div>`;
    const search = `<label class="jc-search">${ic('search', 18)}<input class="inp" type="search" data-lact="q" value="${esc(F.q)}" placeholder="Cari posisi, bidang, lokasi, kata kunci…" aria-label="Cari lowongan"></label>`;
    const help = `<details class="jc-help tiny"><summary>Apa itu Free Shokai dan No Free Shokai?</summary><p>Statusnya mengikuti domisili kandidat, jadi satu lowongan bisa punya dua status.</p><p><b>Free Shokai:</b> berlaku untuk kandidat yang berdomisili di Jepang (在日). Tidak ada biaya shokai (perkenalan kerja) menurut sumber lowongan.</p><p><b>No Free Shokai:</b> berlaku untuk kandidat yang berdomisili di Indonesia (インドネシア在住). Ada biaya shokai yang harus dijelaskan secara transparan oleh perekrut.</p><p><b>✕ Domisili Indonesia: tidak bisa:</b> lowongan itu hanya menerima kandidat yang sudah berdomisili di Jepang.</p><p>Biaya shokai bukan seluruh biaya penempatan. Periksa rincian semua biaya langsung ke pihak perekrut resmi.</p></details>`;
    let body;
    if (loading) body = '<p class="loading">Memuat lowongan…</p>';
    else if (st.err) body = `<div class="empty">Lowongan belum bisa dimuat. Periksa koneksi internet, lalu muat ulang halaman.<br><span class="tiny">${esc(st.err)}</span></div>`;
    else if (!any) body = `<div class="empty sec jc-empty">${window.MK ? MK.say('chibi-traveler', '<span>Lowongan baru akan muncul di sini.</span>', { cls: 'mk-mini' }) : ''}<h3>Belum ada lowongan saat ini</h3><p class="small">Sambil menunggu, persiapkan dirimu. Pelajari persyaratan Tokutei Ginou dan lanjutkan roadmap belajar NichiYoubi.</p><div class="row" style="justify-content:center;gap:8px;flex-wrap:wrap;margin-top:12px"><a class="btn pri" href="#kesiapan">${ic('gauge', 16)}Career Readiness</a><a class="btn" href="#roadmap">${ic('map', 16)}Roadmap belajar</a></div></div>`;
    else body = `<p class="tiny jc-count">${items.length} lowongan${F.shokai !== 'all' || F.cat !== 'all' || F.sector !== 'all' || F.q ? ' cocok dengan filter' : ''}</p>
      ${items.length ? `<div class="jc-grid">${items.map(card).join('')}</div>` : '<div class="empty">Tidak ada lowongan yang cocok dengan filter. Coba pilih "Semua".</div>'}`;
    return `${hero}${any ? stats : ''}${prem}
      ${any ? `<div class="jc-filters card sec">${segCat}${seg}${search}${chips}${help}</div>` : ''}
      ${body}
      ${A().user ? alerts() : ''}
      ${steps()}${disclaimer()}
      <section class="sec card"><h2 class="h20">Siapkan sebelum melamar</h2><ul class="plain"><li>Sertifikat bahasa setara A2 (JLPT N4 atau JFT-Basic) untuk SSW 1</li><li>Ujian keterampilan bidang yang sesuai</li><li>Paspor, ijazah, rirekisho — lihat <a href="#level-lv7">Level 7</a></li><li>Cara mengenali penipuan — modul <a href="#mod-s-legal">Cek Legalitas Lembaga</a></li></ul></section>${UIx().foot()}`;
  }

  /* ---------- notifikasi: pilihan bidang (pengiriman belum aktif) ---------- */
  function alerts() {
    const p = st.prefsDraft || st.prefs || { enabled: true, all_sectors: false, sectors: [] };
    const sel = new Set(p.sectors || []);
    return `<section class="card sec jc-alert"><div class="row between" style="gap:8px;flex-wrap:wrap"><h2 class="h20">${ic('sound', 18)} Kabari saya lowongan baru</h2><span class="chip prog">Segera hadir</span></div>
      <p class="small mute">Pilih bidang yang kamu minati. Saat notifikasi aktif, ${isPrem() ? 'kamu dikabari begitu lowongan terbit (Premium).' : 'akun gratis dikabari 72 jam setelah lowongan terbit. Premium dikabari begitu lowongan terbit.'}</p>
      <label class="chk jc-all"><input type="checkbox" data-lact="alall" ${p.all_sectors ? 'checked' : ''}> Semua bidang</label>
      <details class="jc-pickd"${st.prefsDraft ? ' open' : ''}><summary>Pilih bidang tertentu${sel.size && !p.all_sectors ? ` (${sel.size} dipilih)` : ''}</summary>
      <div class="jc-fields jc-pick${p.all_sectors ? ' dim' : ''}">${(D.fields.fields || []).map(f => `<button type="button" data-lact="alsec" data-v="${esc(f.id)}" class="${sel.has(f.id) ? 'on' : ''}" ${p.all_sectors ? 'disabled' : ''}>${esc(f.id_name)}</button>`).join('')}</div></details>
      <div class="row" style="margin-top:12px;gap:8px"><button type="button" class="btn pri" data-lact="alsave">Simpan pilihan</button>${st.prefs ? `<span class="tiny mute">Tersimpan: ${st.prefs.all_sectors ? 'semua bidang' : (st.prefs.sectors || []).map(fieldName).join(', ') || 'belum ada bidang'}</span>` : ''}</div></section>`;
  }

  /* ---------- halaman detail (wajib masuk akun; dicek juga di app.js needLogin) ---------- */
  function detail(kode) {
    ensure();
    if (!A().ready || (st.loading && !st.jobs.length)) return '<p class="loading">Memuat lowongan…</p>';
    /* tautan lama tanpa penanda TSK (#job-JC-0001) tetap membuka lowongannya */
    const j = st.jobs.find(x => x.job_code === kode) || st.jobs.find(x => x.job_code.startsWith(kode + '-'));
    const lk = !j && st.teasers.find(x => x.job_code === kode);
    if (lk) return `${UIx().head({ crumb: '<a href="#karier">Japan Career</a> / Lowongan', jp: lk.title_jp || '求人', title: lk.title })}
      <div class="jc-chips" style="margin:12px 0">${chipStatus(lk)}${chipVisa(lk.visa)}${chipShokai(lk)}${chipEarly(lk)}<span class="chip">Kode ${esc(code(lk.job_code))}</span></div>
      <div class="card sec"><h2 class="h20">${ic('lock', 18)} Detail khusus akun Premium</h2><p>Detail lowongan ini dan tombol Minat Lowongan terbuka untuk akun gratis mulai <b>${esc(fTime(lk.free_access_at))}</b>, ${esc(left(t(lk.free_access_at) - now()))} lagi.</p>
      <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:12px"><a class="btn pri" href="#premium">Buka lebih awal dengan Premium</a><a class="btn" href="#karier">Kembali ke daftar lowongan</a></div></div>${UIx().foot()}`;
    if (!j) return `${UIx().head({ crumb: '<a href="#karier">Japan Career</a> / Lowongan', jp: '求人', title: 'Lowongan belum bisa dibuka' })}
      <div class="card sec"><p>Lowongan <b>${esc(code(kode))}</b> tidak ditemukan, sudah dihapus, atau masih dalam masa akses awal Premium (72 jam pertama setelah terbit).</p>
      <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:12px"><a class="btn" href="#karier">Kembali ke daftar lowongan</a>${isPrem() ? '' : '<a class="btn pri" href="#premium">Buka lebih awal dengan Premium</a>'}</div></div>${UIx().foot()}`;
    const op = isOpen(j), wa = waUrl(j);
    const tbl = rows => `<table class="jc-tbl"><tbody>${rows.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</tbody></table>`;
    const cta = (where) => `<div class="card jc-cta${where === 'top' ? '' : ' sec'}">
      ${op ? (wa ? `<a class="btn pri jc-wa" href="${esc(wa)}" target="_blank" rel="noopener" data-lact="wa">${ic('chat', 18)}Minat Lowongan</a>` : '<button class="btn" disabled>Nomor WhatsApp admin belum diatur</button>')
        : `<button class="btn" disabled>${esc(statusLabel(j))}</button>`}
      <p class="tiny mute">${op ? 'Membuka WhatsApp admin NichiYoubi dengan pesan berisi kode dan nama lowongan ini. Admin tidak meminta dokumen pada tahap awal.' : j.status === 'paused' ? 'Lowongan ini ditutup sementara, jadi belum menerima minat baru.' : 'Lowongan ini tidak menerima minat baru.'}</p></div>`;
    const shokaiFee = j.shokai_fee ? ml(j.shokai_fee) : j.shokai_type === 'free' ? 'Kandidat domisili Jepang: tidak ada biaya shokai menurut sumber lowongan. ' + (jpOnly(j) ? 'Kandidat domisili Indonesia: tidak bisa melamar lowongan ini.' : 'Kandidat domisili Indonesia: nominal biaya shokai tidak dicantumkan.') : NA;
    return `${UIx().head({ crumb: '<a href="#karier">Japan Career</a> / Lowongan', jp: j.title_jp || '求人', romaji: j.title_jp ? '' : 'kyūjin', title: j.title })}
    <div class="jc-chips" style="margin:12px 0">${chipStatus(j)}${chipVisa(j.visa)}${chipShokai(j)}${chipVerif(j)}${chipEarly(j)}<span class="chip">Kode ${esc(code(j.job_code))}</span></div>
    ${early(j) ? `<p class="note small">Lowongan ini masih masa akses awal Premium. Akun gratis bisa membukanya mulai ${esc(fTime(j.free_access_at))}.</p>` : ''}
    ${cta('top')}
    <section class="card sec"><h2 class="h20">1. Ringkasan</h2>${tbl([
      ['Nama pekerjaan', esc(j.title)], ['Nama perusahaan', NA] /* belum ada kolomnya: sumber yang ada tidak menyebut nama perusahaan */, [cats(j.visa).includes('tg') ? 'Bidang Tokutei Ginou' : 'Bidang pekerjaan', esc(fieldName(j.sector)) + (fieldJp(j.sector) ? ` <span class="jp mute">${esc(fieldJp(j.sector))}</span>` : '')],
      ['Jenis pekerjaan', val(j.position)], ['Jenis visa', esc(VISA[j.visa] || j.visa)], ['Lokasi', val(j.location)], ['Jumlah kebutuhan', j.vacancies ? esc(j.vacancies) + ' orang' : NA]])}
      ${j.job_description ? `<h3 class="jc-h3">Deskripsi pekerjaan</h3><p class="small">${ml(j.job_description)}</p>` : ''}</section>
    <section class="card sec"><h2 class="h20">2. Gaji & kondisi kerja</h2>${tbl([
      ['Gaji', val(j.salary)], ['Sistem pembayaran', val(j.salary_system)], ['Jam kerja', val(j.work_hours)], ['Hari libur', val(j.holidays)], ['Lembur', val(j.overtime)], ['Tempat tinggal', val(j.accommodation)]])}
      ${(j.benefits || []).length ? `<h3 class="jc-h3">Fasilitas</h3><ul class="plain">${j.benefits.map(b => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}</section>
    <section class="card sec"><h2 class="h20">3. Persyaratan</h2>${tbl([
      ['Bahasa', val(j.language_requirements)], ['Sertifikat SSW / keterampilan', val(j.skill_requirements)], ['Pengalaman kerja', val(j.experience_requirements)],
      ['Domisili kandidat', j.candidate_domicile ? esc(DOM[j.candidate_domicile]) : NA], ['Syarat lain', val(j.other_requirements)], ['Metode seleksi', val(j.selection_method)]])}
      <p class="tiny mute">Persyaratan ditulis sesuai informasi sumber lowongan. Keputusan kelayakan dibuat oleh pihak perekrut.</p></section>
    <section class="card sec"><h2 class="h20">4. Shokai & biaya</h2>${tbl([
      ['Status shokai', `<span class="jc-chips">${chipShokai(j)}</span>`], ['Syarat domisili lowongan ini', j.candidate_domicile ? esc(DOM[j.candidate_domicile]) : NA], ['Rincian biaya shokai', shokaiFee], ['Informasi biaya lainnya', val(j.other_costs)]])}
      <p class="tiny mute">Biaya shokai bukan seluruh biaya penempatan. Periksa semua biaya secara tertulis langsung ke pihak perekrut resmi, dan jangan transfer ke rekening pribadi.</p></section>
    <section class="card sec"><h2 class="h20">5. Verifikasi</h2>${tbl([
      ['Status verifikasi', j.source_verification_status === 'terverifikasi' ? 'Sudah diverifikasi admin NichiYoubi' : 'Belum diverifikasi'], ['Tanggal verifikasi', j.source_verified_at ? esc(fDate(j.source_verified_at)) : NA]])}
      <p class="tiny mute">Informasi perekrut dijelaskan admin lewat chat WhatsApp setelah kamu menekan Minat Lowongan.</p></section>
    <section class="card sec"><h2 class="h20">6. Waktu & status</h2>${tbl([
      ['Terbit', esc(fTime(j.published_at))], ['Terbuka untuk akun gratis', esc(fTime(j.free_access_at))], ['Batas pendaftaran', j.application_deadline ? esc(fTime(j.application_deadline)) : NA], ['Status lowongan', esc(statusLabel(j))]])}</section>
    ${cta('bottom')}
    <div class="row sec" style="gap:8px;flex-wrap:wrap"><a class="btn ghost" href="#karier">${ic('arrow', 16)}Semua lowongan</a><button type="button" class="btn ghost" data-lact="copy">${ic('link', 16)}Salin tautan lowongan</button></div>
    ${disclaimer()}${UIx().foot()}`;
  }

  /* ---------- Kelola Lowongan (admin). Database tetap menolak jika bukan admin. ---------- */
  const STATUS_OPT = [['draft', 'Draf (belum tampil)'], ['open', 'Dibuka'], ['paused', 'Tutup sementara'], ['closed', 'Ditutup']];
  const toLocalInput = v => { if (!v) return ''; const d = new Date(v); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  function admEnsure() {
    const k = userKey();
    if (!A().ready || !A().admin || ADM.loading || ADM.key === k) return;
    ADM.key = k; ADM.loading = true; ADM.err = null;
    admLoad().catch(e => { ADM.err = (e && e.message) || String(e); }).finally(() => { ADM.loading = false; UIx().rerender(); });
  }
  async function admLoad() {
    const sb = SB();
    const [j, p, w] = await Promise.all([
      sb.from('jobs').select('*').order('created_at', { ascending: false }).limit(300),
      sb.from('job_partners').select('*').order('name'),
      sb.from('job_settings').select('whatsapp_number').eq('id', 1).maybeSingle()]);
    if (j.error) throw j.error; if (p.error) throw p.error;
    ADM.list = j.data || []; ADM.partners = p.data || []; st.wa = (w.data && w.data.whatsapp_number) || st.wa;
  }
  const inp = (name, label, v, o = {}) => `<label class="jc-f${o.wide ? ' wide' : ''}"><span>${label}${o.req ? ' *' : ''}</span>${o.area ? `<textarea class="inp jc-ta" name="${name}" rows="${o.rows || 3}" maxlength="${o.max || 1000}" placeholder="${esc(o.ph || '')}">${esc(v || '')}</textarea>` : `<input class="inp" name="${name}" type="${o.type || 'text'}" value="${esc(v ?? '')}" ${o.req ? 'required' : ''} ${o.max ? `maxlength="${o.max}"` : ''} ${o.pattern ? `pattern="${o.pattern}"` : ''} ${o.dis ? 'disabled' : ''} placeholder="${esc(o.ph || '')}">`}${o.hint ? `<small>${o.hint}</small>` : ''}</label>`;
  const sel = (name, label, v, opts, o = {}) => `<label class="jc-f${o.wide ? ' wide' : ''}"><span>${label}${o.req ? ' *' : ''}</span><select class="inp" name="${name}" ${o.req ? 'required' : ''}>${o.blank ? `<option value="">${o.blank}</option>` : ''}${opts.map(([k, l]) => `<option value="${esc(k)}" ${String(v ?? '') === String(k) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>${o.hint ? `<small>${o.hint}</small>` : ''}</label>`;
  function jobForm(j) {
    const e = j || { status: 'draft', shokai_type: 'free', visa: 'SSW', source_verification_status: 'belum', benefits: [] };
    const locked = !!(e.published_at && t(e.published_at) <= now());
    return `<form class="card sec jc-form" data-lform="job" data-id="${esc(e.id || '')}">
      <div class="row between"><h2 class="h20">${j ? 'Edit lowongan ' + esc(code(e.job_code)) : 'Tambah lowongan'}</h2><button type="button" class="btn ghost sm" data-lact="admcancel">Tutup</button></div>
      <p class="tiny mute">Isi hanya yang tertulis di sumber lowongan. Kolom kosong tampil "Tidak dicantumkan". Jangan isi dengan perkiraan.</p>
      <fieldset><legend>Dasar</legend><div class="jc-fg">
        ${inp('job_code', 'Kode job', code(e.job_code), { req: true, max: 20, pattern: '[A-Za-z0-9\\-]{3,16}( ?\\([A-Za-z]{2,3}\\))?', ph: 'JC-0012 (RM)', hint: 'Huruf, angka, tanda minus, lalu penanda TSK dalam kurung, misalnya (RM).' })}
        ${inp('title', 'Nama pekerjaan', e.title, { req: true, max: 160 })}
        ${sel('sector', 'Bidang pekerjaan', e.sector, (D.fields.fields || []).map(f => [f.id, `${f.id_name} · ${f.jp}`]).concat(Object.entries(EXTRA)), { req: true, blank: '— Pilih bidang —' })}
        ${sel('visa', 'Jenis visa', e.visa, Object.entries(VISA), { req: true })}
        ${inp('position', 'Jenis pekerjaan / posisi', e.position, { max: 200 })}
        ${inp('title_jp', 'Nama pekerjaan (Jepang)', e.title_jp, { max: 120 })}
        ${inp('location', 'Lokasi di Jepang', e.location, { max: 160, ph: 'Kota, Prefektur' })}
        ${inp('vacancies', 'Jumlah kebutuhan (orang)', e.vacancies, { type: 'number' })}
        ${inp('job_description', 'Deskripsi pekerjaan', e.job_description, { area: true, wide: true, max: 3000, rows: 4 })}</div></fieldset>
      <fieldset><legend>Gaji & kondisi kerja</legend><div class="jc-fg">
        ${inp('salary', 'Gaji', e.salary, { max: 300 })}${inp('work_hours', 'Jam kerja', e.work_hours, { area: true, max: 500 })}
        ${inp('salary_system', 'Sistem pembayaran, tunjangan, potongan', e.salary_system, { area: true, wide: true })}
        ${inp('holidays', 'Hari libur', e.holidays, { max: 500 })}${inp('overtime', 'Lembur', e.overtime, { max: 500 })}
        ${inp('accommodation', 'Tempat tinggal', e.accommodation, { max: 500, wide: true })}
        ${inp('benefits', 'Fasilitas (satu per baris)', (e.benefits || []).join('\n'), { area: true, wide: true, rows: 3 })}</div></fieldset>
      <fieldset><legend>Persyaratan</legend><div class="jc-fg">
        ${inp('language_requirements', 'Bahasa', e.language_requirements, { max: 500 })}${inp('skill_requirements', 'Sertifikat SSW / keterampilan', e.skill_requirements, { area: true, max: 500 })}
        ${inp('experience_requirements', 'Pengalaman kerja', e.experience_requirements, { max: 500 })}
        ${sel('candidate_domicile', 'Domisili kandidat', e.candidate_domicile, Object.entries(DOM), { blank: '— Tidak dicantumkan —' })}
        ${inp('selection_method', 'Metode seleksi', e.selection_method, { max: 300 })}
        ${inp('other_requirements', 'Syarat lain', e.other_requirements, { area: true, wide: true })}</div></fieldset>
      <fieldset><legend>Shokai & biaya</legend><div class="jc-fg">
        ${sel('shokai_type', 'Status shokai', e.shokai_type, Object.entries(SHOKAI), { req: true })}
        ${inp('shokai_fee', 'Rincian biaya shokai', e.shokai_fee, { area: true, hint: 'Wajib diisi jika No Free Shokai untuk semua domisili.' })}
        ${inp('other_costs', 'Informasi biaya lainnya', e.other_costs, { area: true, wide: true })}</div></fieldset>
      <fieldset><legend>Perekrut (catatan internal)</legend><div class="jc-fg">
        ${sel('partner_id', 'Mitra perekrut', e.partner_id, ADM.partners.map(p => [p.id, `${p.name} · ${SRC[p.partner_type] || p.partner_type}`]), { blank: '— Tidak dipilih —', hint: 'Tidak tampil di website. Tambah mitra di bagian Mitra perekrut di bawah.' })}
        <p class="tiny mute wide" style="margin:0">${j ? `Diverifikasi ${esc(fDate(e.source_verified_at))} (tanggal lowongan dimasukkan).` : 'Lowongan otomatis tercatat diverifikasi admin pada tanggal dimasukkan.'}</p></div></fieldset>
      <fieldset><legend>Terbit & status</legend><div class="jc-fg">
        ${sel('status', 'Status', e.status, STATUS_OPT, { req: true, hint: 'Memilih Dibuka tanpa waktu terbit = terbit sekarang.' })}
        ${locked ? `<label class="jc-f"><span>Waktu terbit</span><input class="inp" value="${esc(fTime(e.published_at))}" disabled><small>Terkunci karena sudah terbit. Akun gratis terbuka ${esc(fTime(e.free_access_at))}.</small></label>`
          : inp('published_at', 'Jadwal terbit (opsional)', toLocalInput(e.published_at), { type: 'datetime-local', hint: 'Waktu HP kamu. Tidak bisa diisi waktu yang sudah lewat.' })}
        ${inp('application_deadline', 'Batas pendaftaran', toLocalInput(e.application_deadline), { type: 'datetime-local', hint: 'Lewat batas = ditutup otomatis untuk semua.' })}
        ${sel('premium_first', 'Siapa yang bisa melihat dulu', e.premium_first === false ? 'false' : 'true', [['true', 'Premium dulu, akun gratis 72 jam kemudian'], ['false', 'Semua akun sejak terbit']], { req: true, wide: true, hint: 'Lowongan yang sudah terbuka untuk semua akun tidak bisa dikunci lagi.' })}</div></fieldset>
      <div class="row" style="gap:8px;margin-top:12px"><button class="btn pri" type="submit">Simpan lowongan</button><button type="button" class="btn ghost" data-lact="admcancel">Batal</button></div>
    </form>`;
  }
  function partnerForm() {
    return `<form class="jc-fg" data-lform="partner">
      ${inp('name', 'Nama mitra', '', { req: true, max: 160 })}
      ${sel('partner_type', 'Jenis', 'tsk', Object.entries(SRC), { req: true })}
      ${sel('country', 'Negara', 'JP', [['JP', 'Jepang'], ['ID', 'Indonesia'], ['lainnya', 'Lainnya']])}
      ${inp('license_reference', 'Nomor izin / pendaftaran', '', { max: 200 })}
      ${inp('contact_information', 'Kontak PIC (hanya admin)', '', { max: 500, wide: true })}
      ${sel('verification_status', 'Verifikasi', 'belum', [['belum', 'Belum'], ['terverifikasi', 'Terverifikasi'], ['ditolak', 'Ditolak']])}
      <div class="wide"><button class="btn" type="submit">Tambah mitra</button></div></form>`;
  }
  function admin() {
    if (!A().ready) return '<p class="loading">Memeriksa akun…</p>';
    if (!A().admin) return `${UIx().head({ jp: '求人管理', title: 'Kelola Lowongan' })}<div class="empty sec">Halaman ini khusus admin.</div>${UIx().foot()}`;
    admEnsure();
    const rows = ADM.list.map(j => `<li class="jc-ar"><div><b>${esc(code(j.job_code))}</b> · ${esc(j.title)}<div class="jc-chips" style="margin-top:4px">${chipStatus(j)}${chipVisa(j.visa)}${chipShokai(j)}${chipVerif(j)}</div>
      <span class="tiny mute">${j.published_at ? 'Terbit ' + esc(fTime(j.published_at)) + ' · Free ' + esc(fTime(j.free_access_at)) : 'Belum terbit · ' + (j.premium_first === false ? 'semua akun sejak terbit' : 'Premium 72 jam lebih awal')}</span></div>
      <div class="jc-aa">${j.status === 'draft' ? `<button type="button" class="btn pri sm" data-lact="admpub" data-id="${esc(j.id)}">Terbitkan sekarang</button>` : ''}
      ${j.status === 'open' ? `<button type="button" class="btn sm" data-lact="admclose" data-id="${esc(j.id)}">Tutup</button><button type="button" class="btn sm" data-lact="admpause" data-id="${esc(j.id)}">Tutup sementara</button>` : ''}${j.status === 'closed' || j.status === 'paused' ? `<button type="button" class="btn sm" data-lact="admopen" data-id="${esc(j.id)}">Buka lagi</button>` : ''}
      <button type="button" class="btn ghost sm" data-lact="admedit" data-id="${esc(j.id)}">Edit</button>${j.status !== 'draft' ? `<a class="btn ghost sm" href="#job-${encodeURIComponent(j.job_code)}">Lihat</a>` : ''}</div></li>`).join('');
    return `${UIx().head({ jp: '求人管理', kana: 'きゅうじん かんり', romaji: 'kyūjin kanri', title: 'Kelola Lowongan', sub: 'Tambah, edit, terbitkan, dan tutup lowongan Japan Career. Waktu terbit tidak bisa diubah setelah lowongan terbit, supaya hitungan 72 jam tetap adil.' })}
      <p id="jcMsg" class="authmsg ${ADM.msg ? (ADM.msg.err ? 'err' : 'ok') : ''}" role="status">${ADM.msg ? esc(ADM.msg.t) : ''}</p>
      ${ADM.err ? `<p class="authmsg err">${esc(ADM.err)}</p>` : ''}
      ${ADM.edit !== null ? jobForm(ADM.edit === 'new' ? null : ADM.list.find(x => x.id === ADM.edit)) : `<div class="row sec" style="gap:8px"><button type="button" class="btn pri" data-lact="admnew">+ Tambah lowongan</button><button type="button" class="btn ghost" data-lact="admreload">Muat ulang</button></div>`}
      <section class="card sec"><h2 class="h20">Semua lowongan (${ADM.list.length})</h2>${ADM.loading && !ADM.list.length ? '<p class="loading">Memuat…</p>' : ADM.list.length ? `<ul class="jc-alist">${rows}</ul>` : '<p class="mute small">Belum ada lowongan.</p>'}</section>
      <section class="card sec"><h2 class="h20">Nomor WhatsApp resmi</h2><p class="small mute">Dipakai tombol Minat Lowongan di semua lowongan.</p>
        <form class="row jc-waf" data-lform="wa" style="gap:8px;align-items:end"><label class="jc-f" style="flex:1"><span>Nomor (format 62…)</span><input class="inp" name="wa" inputmode="numeric" pattern="62[0-9]{8,13}" required value="${esc(waNumber())}"></label><button class="btn" type="submit">Simpan nomor</button></form></section>
      <section class="card sec"><h2 class="h20">Mitra perekrut (${ADM.partners.length})</h2><p class="tiny mute">Catatan internal, hanya admin yang bisa melihat. TSK Jepang tidak otomatis punya izin penempatan PMI di Indonesia. Catat P3MI yang bertanggung jawab bila jalurnya mengharuskan.</p>
        ${ADM.partners.length ? `<ul class="plain">${ADM.partners.map(p => `<li><b>${esc(p.name)}</b> · ${esc(SRC[p.partner_type] || p.partner_type)} · ${esc(p.country)}${p.license_reference ? ' · izin ' + esc(p.license_reference) : ''} · ${esc(p.verification_status)}</li>`).join('')}</ul>` : '<p class="mute small">Belum ada mitra.</p>'}
        ${partnerForm()}</section>
      <div class="note sec small">Grup WhatsApp kandidat, PIC perekrut, dan admin bukan pengganti proses penempatan resmi. Lihat docs/JAPAN-CAREER.md untuk alur admin.</div>${UIx().foot()}`;
  }
  const ERR = [[/waktu_terbit_terkunci/, 'Waktu terbit tidak bisa diubah setelah lowongan terbit.'], [/waktu_terbit_tidak_boleh_mundur/, 'Waktu terbit tidak boleh di masa lalu.'], [/akses_semua_akun_terkunci/, 'Lowongan ini sudah terbuka untuk semua akun, jadi tidak bisa dikunci lagi untuk Premium.'], [/lowongan_terbit_tidak_bisa_jadi_draf/, 'Lowongan yang sudah terbit tidak bisa dijadikan draf. Pilih Ditutup.'], [/duplicate key|jobs_job_code_key/, 'Kode job sudah dipakai lowongan lain.'], [/jobs_terbit_perlu_waktu/, 'Lowongan yang dibuka perlu waktu terbit.'], [/row-level security|permission denied/, 'Ditolak database: hanya admin yang bisa mengubah lowongan.'], [/check constraint/, 'Ada isian yang formatnya tidak valid. Periksa kode job dan panjang teks.']];
  const tr = e => { const m = (e && e.message) || String(e); const h = ERR.find(([r]) => r.test(m)); return h ? h[1] : m; };
  async function admRun(fn, ok) {
    try { const r = await fn(); if (r && r.error) throw r.error; ADM.msg = { t: ok }; st.key = null; await admLoad().catch(() => { ADM.key = null; }); }
    catch (e) { ADM.msg = { t: tr(e), err: true }; }
    toast(ADM.msg.t);
    /* gagal saat formulir terbuka: tampilkan pesan tanpa menggambar ulang, supaya isian tidak hilang */
    if (ADM.msg.err && document.querySelector('form[data-lform=job]')) { flash(); return; }
    UIx().rerender();
  }
  function flash() { const el = document.getElementById('jcMsg'); if (!el) return; el.textContent = ADM.msg.t; el.className = 'authmsg ' + (ADM.msg.err ? 'err' : 'ok'); el.scrollIntoView({ block: 'center' }); }
  const clean = v => { v = String(v ?? '').trim(); return v === '' ? null : v; };
  function jobPayload(f) {
    const o = {};
    ['job_code', 'title', 'title_jp', 'sector', 'position', 'job_description', 'location', 'visa', 'shokai_type', 'shokai_fee', 'other_costs', 'salary', 'salary_system', 'work_hours', 'holidays', 'overtime', 'accommodation',
      'language_requirements', 'skill_requirements', 'experience_requirements', 'other_requirements', 'candidate_domicile', 'selection_method', 'partner_id', 'status'].forEach(k => { if (f.has(k)) o[k] = clean(f.get(k)); });
    o.job_code = (o.job_code || '').toUpperCase().replace(/\s*\(([A-Z]{2,3})\)$/, '-$1');
    if (f.has('premium_first')) o.premium_first = f.get('premium_first') !== 'false';
    o.vacancies = f.get('vacancies') ? Math.round(+f.get('vacancies')) : null;
    o.benefits = String(f.get('benefits') || '').split('\n').map(s => s.trim()).filter(Boolean).slice(0, 20);
    if (f.has('published_at')) o.published_at = f.get('published_at') ? new Date(f.get('published_at')).toISOString() : null;
    o.application_deadline = f.get('application_deadline') ? new Date(f.get('application_deadline')).toISOString() : null;
    return o;
  }

  /* ---------- aksi (dipanggil dari app.js) ---------- */
  function click(b) {
    const a = b.dataset.lact; if (!a) return false;
    const sb = SB(), id = b.dataset.id;
    if (a === 'shokai') { F.shokai = b.dataset.v; UIx().rerender(); }
    else if (a === 'cat') { F.cat = b.dataset.v; UIx().rerender(); }
    else if (a === 'sector') { F.sector = b.dataset.v; UIx().rerender(); }
    else if (a === 'copy') { const u = location.href; try { navigator.clipboard.writeText(u).then(() => toast('Tautan disalin'), () => toast(u)); } catch (_) { toast(u); } }
    else if (a === 'wa') return true; /* biarkan tautan wa.me terbuka */
    else if (a === 'alsec') { const p = st.prefsDraft || Object.assign({ enabled: true, all_sectors: false, sectors: [] }, st.prefs); const s = new Set(p.sectors || []); s.has(b.dataset.v) ? s.delete(b.dataset.v) : s.add(b.dataset.v); st.prefsDraft = Object.assign({}, p, { sectors: [...s] }); UIx().rerender(); }
    else if (a === 'alsave') {
      const p = st.prefsDraft || st.prefs || { enabled: true, all_sectors: false, sectors: [] };
      sb.from('job_alert_prefs').upsert({ user_id: A().user.id, enabled: true, all_sectors: !!p.all_sectors, sectors: p.all_sectors ? [] : p.sectors, updated_at: new Date().toISOString() })
        .then(r => { if (r.error) { toast(tr(r.error)); return; } st.prefs = { enabled: true, all_sectors: !!p.all_sectors, sectors: p.all_sectors ? [] : p.sectors }; st.prefsDraft = null; toast('Pilihan bidang tersimpan'); UIx().rerender(); });
    }
    else if (a === 'admnew') { ADM.edit = 'new'; ADM.msg = null; UIx().rerender(); }
    else if (a === 'admedit') { ADM.edit = id; ADM.msg = null; UIx().rerender(); (window.pageTo || scrollTo)(0, 0); }
    else if (a === 'admcancel') { ADM.edit = null; UIx().rerender(); }
    else if (a === 'admreload') { ADM.key = null; UIx().rerender(); }
    else if (a === 'admpub') admRun(() => sb.from('jobs').update({ status: 'open' }).eq('id', id), (ADM.list.find(x => x.id === id) || {}).premium_first === false ? 'Lowongan terbit sekarang untuk semua akun.' : 'Lowongan terbit sekarang. Akun gratis bisa membukanya 72 jam lagi.');
    else if (a === 'admclose') admRun(() => sb.from('jobs').update({ status: 'closed' }).eq('id', id), 'Lowongan ditutup.');
    else if (a === 'admpause') admRun(() => sb.from('jobs').update({ status: 'paused' }).eq('id', id), 'Lowongan ditutup sementara.');
    else if (a === 'admopen') admRun(() => sb.from('jobs').update({ status: 'open' }).eq('id', id), 'Lowongan dibuka lagi.');
    else return false;
    return true;
  }
  function change(el) {
    if (el.dataset.lact === 'alall') { const p = st.prefsDraft || Object.assign({ enabled: true, all_sectors: false, sectors: [] }, st.prefs); st.prefsDraft = Object.assign({}, p, { all_sectors: el.checked }); UIx().rerender(); return true; }
    return false;
  }
  let qT;
  function input(el) {
    if (el.dataset.lact !== 'q') return false;
    F.q = el.value; clearTimeout(qT);
    qT = setTimeout(() => { UIx().rerender(); const i = document.querySelector('[data-lact=q]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 300);
    return true;
  }
  function submit(e) {
    const form = e.target, kind = form.dataset && form.dataset.lform; if (!kind) return false;
    e.preventDefault();
    const f = new FormData(form), sb = SB();
    if (kind === 'job') {
      const o = jobPayload(f), id = form.dataset.id;
      if (o.shokai_type === 'non_free' && !o.shokai_fee) { ADM.msg = { t: 'Lowongan No Free Shokai wajib mencantumkan rincian biaya shokai.', err: true }; flash(); toast(ADM.msg.t); return true; }
      admRun(async () => { const r = id ? await sb.from('jobs').update(o).eq('id', id) : await sb.from('jobs').insert(o); if (!r.error) ADM.edit = null; return r; }, id ? 'Lowongan tersimpan.' : 'Lowongan ditambahkan.');
    } else if (kind === 'wa') {
      const n = String(f.get('wa') || '').replace(/\D/g, '');
      if (!/^62\d{8,13}$/.test(n)) { toast('Nomor harus diawali 62, contoh 6281234567890'); return true; }
      admRun(() => sb.from('job_settings').update({ whatsapp_number: n, updated_at: new Date().toISOString(), updated_by: A().user.id }).eq('id', 1), 'Nomor WhatsApp tersimpan.');
    } else if (kind === 'partner') {
      const o = {}; ['name', 'partner_type', 'country', 'license_reference', 'contact_information', 'verification_status'].forEach(k => { o[k] = clean(f.get(k)); });
      admRun(() => sb.from('job_partners').insert(o), 'Mitra ditambahkan.');
    }
    return true;
  }
  function route(h) {
    if (h === 'karier') return list();
    if (h === 'kelola-lowongan') return admin();
    if (h.startsWith('job-')) return detail(decodeURIComponent(h.slice(4)));
    return null;
  }
  return { route, click, change, input, submit, waText, waUrl, _st: st, _F: F };
})();
