/* NICHIYOUBI — maskot Chibi Chan & Miya Chan.
   Aturan: topik bahasa Jepang memakai Miya Chan, topik lain memakai Chibi Chan.
   Gambar maskot di assets/img/maskot/ dipakai apa adanya (hanya latar dihapus), tidak pernah diubah atau diperbesar. */
window.MK = (function () {
  const { esc } = N;
  const ART = {
    'chibi-traveler': { w: 229, h: 300, who: 'chibi' },
    'chibi-guru': { w: 361, h: 400, who: 'chibi' },
    'miya-kimono': { w: 185, h: 380, who: 'miya' },
    'miya-sekolah': { w: 179, h: 379, who: 'miya' }
  };
  const NAME = { chibi: 'Chibi Chan', miya: 'Miya Chan' };
  const DEF = { chibi: 'chibi-guru', miya: 'miya-kimono' };
  const JP = /[\u3041-\u30ff\u4e00-\u9fff]/;

  const img = (art, cls) => { const a = ART[art]; return `<img class="mk-img ${cls || ''}" src="assets/img/maskot/${art}.webp" width="${a.w}" height="${a.h}" alt="" loading="lazy" decoding="async">`; };
  /* gelembung bicara + maskot; side 'r' = maskot di kanan */
  function say(art, html, o = {}) {
    const a = ART[art] ? art : DEF[art] || 'chibi-guru';
    const who = ART[a].who;
    return `<div class="mk mk-${who} ${o.side === 'r' ? 'mk-r' : ''} ${o.cls || ''}">${img(a)}<div class="mk-b"><span class="mk-n">${NAME[who]}</span>${html}</div></div>`;
  }

  /* modul bahasa Jepang → Miya; lainnya → Chibi */
  const LANG_MOD = /^(l0-|lv2|lv3|lv4|n5|n4|kana|hira|kata)/;
  const forMod = id => LANG_MOD.test(String(id || '')) ? 'miya' : 'chibi';
  const forQ = q => {
    if (!q) return 'miya';
    if (q.rr || ['lv2', 'lv3', 'lv4'].includes(q.lv) || LANG_MOD.test(String(q.mod || ''))) return 'miya';
    const txt = [q.q, ...(q.opts || []), ...(q.tiles || [])].join(' ');
    return JP.test(txt) ? 'miya' : 'chibi';
  };

  /* reaksi latihan (mode belajar): panel berwarna, gelembung putih berisi pembahasan, maskot di kanan,
     chip XP sesi ini dan jawaban benar beruntun. XP hanya dihitung selama latihan ini (tidak disimpan). */
  const GOOD = {
    miya: [['Sugoi! 正解!', 'seikai = jawaban benar'], ['Ii ne! いいね!', 'ii ne = bagus'], ['Yatta! やった!', 'yatta = berhasil']],
    chibi: [['Mantap, benar!', ''], ['Tepat sekali!', ''], ['Keren, lanjut terus!', '']]
  };
  const BAD = {
    miya: [['Daijoubu! 大丈夫!', 'daijōbu = tidak apa-apa']],
    chibi: [['Tidak apa-apa, coba lagi!', '']]
  };
  /* bergiliran (Exam Center): yang pertama diacak per paket, lalu soal berikutnya selalu maskot yang lain */
  const turn = (first, i) => (i % 2 === 0) === (first === 'miya') ? 'miya' : 'chibi';
  /* kata bergaris miring (sekarang/sebentar) boleh pindah baris setelah garisnya supaya tidak keluar dari gelembung */
  const slash = h => String(h || '').replace(/([A-Za-z])\/(?=[A-Za-z])/g, '$1/<wbr>');
  function react(q, good, combo, n, why, answer, w) {
    why = slash(why); answer = slash(answer);
    const who = w || forQ(q), list = good ? GOOD[who] : BAD[who], [t, ro] = list[n % list.length];
    const art = who === 'miya' ? 'miya-kimono' : 'chibi-guru';
    return `<div class="mkr mkr-${who} ${good ? 'ok' : 'no'}"><div class="mkr-b"><b class="mkr-t">${t}</b>${ro ? `<span class="mkr-ro">${esc(ro)}</span>` : ''}${!good && answer ? `<span class="mkr-ans">Jawaban yang benar: ${answer}</span>` : ''}${why ? `<div class="mkr-why">${why}</div>` : ''}</div>${img(art)}<div class="mkr-chips">${good ? '<span class="mk-chip xp">+10 XP</span>' : ''}${good && combo >= 2 ? `<span class="mk-chip gold">${combo} benar beruntun</span>` : ''}</div></div>`;
  }
  function done(qs, pass, xp, w) {
    const miya = w ? w === 'miya' : qs.filter(q => forQ(q) === 'miya').length >= qs.length / 2;
    const art = miya ? 'miya-kimono' : 'chibi-guru', who = miya ? 'miya' : 'chibi';
    const t = pass ? (miya ? 'Omedetou! おめでとう' : 'Selamat, kamu lulus!') : (miya ? 'Ganbatte! がんばって' : 'Belum lulus, tidak apa-apa.');
    const ro = miya ? (pass ? 'omedetō = selamat' : 'ganbatte = semangat') : '';
    const p = pass ? 'Kamu lulus latihan ini.' : 'Ulangi materinya, lalu coba lagi.';
    return `<div class="mkr mkr-${who} ${pass ? 'ok' : 'no'}"><div class="mkr-b"><b class="mkr-t">${t}</b>${ro ? `<span class="mkr-ro">${esc(ro)}</span>` : ''}<div class="mkr-why">${p}</div></div>${img(art)}<div class="mkr-chips">${xp ? `<span class="mk-chip xp">+${xp} XP dari latihan ini</span>` : ''}</div></div>`;
  }

  /* jumlah hari belajar berturut-turut sampai hari ini (atau kemarin, kalau hari ini belum belajar) */
  const key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  function streak(days) {
    const d = new Date(); let n = 0;
    if (!days[key(d)]) d.setDate(d.getDate() - 1);
    while (days[key(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function streakMsg(days) {
    const n = streak(days || {});
    const today = !!(days || {})[key(new Date())];
    const t = n === 0 ? 'Yuk mulai belajar hari ini. Cukup 10 menit, Chibi temani!'
      : n === 1 ? (today ? 'Hari ini kamu sudah belajar. Besok lanjut lagi, ya!' : 'Kemarin kamu belajar. Lanjutkan hari ini supaya tidak putus!')
      : today ? `${n} hari berturut-turut! Chibi senang kamu konsisten.` : `${n} hari berturut-turut! Belajar hari ini supaya rantainya tidak putus.`;
    return say('chibi-guru', `<span>${esc(t)}</span>`, { cls: 'mk-mini' });
  }

  /* tips di materi: section { tag: 'maskot', h, p, who? }. Tombol Dengar membacakan teks Jepang pertama (jika ada),
     Paham menandai tips sudah dibaca (disimpan di perangkat). */
  const TK = 'nichiyoubi.mk.paham';
  const pahamSet = () => { try { return JSON.parse(localStorage.getItem(TK) || '[]'); } catch (_) { return []; } };
  function tip(modId, sec, body, k) {
    const who = sec.who || forMod(modId);
    const art = who === 'miya' ? 'miya-sekolah' : 'chibi-guru';
    const key = modId + ':' + k, ok = pahamSet().includes(key);
    const jp = (String(sec.h || '') + ' ' + String(sec.p || '')).replace(/\[[^\]]*\]/g, '').match(/[\u3041-\u30ff\u4e00-\u9fff][\u3041-\u30ff\u4e00-\u9fffー]*/);
    return `<div class="mkt mkt-${who}">${img(art)}<div class="mkt-b"><span class="mk-tag">Tips ${NAME[who].split(' ')[0]}</span><b class="mkt-t">${body.h}</b><div class="mkt-p">${body.p}</div><div class="mkt-btns">${jp ? `<button type="button" class="mkt-say" data-act="say" data-t="${esc(jp[0])}">▶ Dengar</button>` : ''}<button type="button" class="mkt-ok ${ok ? 'on' : ''}" data-mact="paham" data-k="${esc(key)}" aria-pressed="${ok}">${ok ? 'Sudah paham ✓' : 'Paham ✓'}</button></div></div></div>`;
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-mact="paham"]'); if (!b) return;
    const set = pahamSet(), k = b.dataset.k, on = !set.includes(k);
    const next = on ? set.concat(k) : set.filter(x => x !== k);
    try { localStorage.setItem(TK, JSON.stringify(next.slice(-300))); } catch (_) { }
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.textContent = on ? 'Sudah paham ✓' : 'Paham ✓';
  });

  /* materi: kartu "Berikutnya di roadmap" dengan pesan maskot */
  function next(modId, items) {
    if (!items.length) return '';
    const who = forMod(modId), name = NAME[who].split(' ')[0];
    const rows = items.map(x => `<a class="mkn-row" href="#mod-${esc(x.id)}">${x.locked ? '<span class="mkn-ic lock" aria-hidden="true"></span>' : '<span class="mkn-ic" aria-hidden="true"></span>'}<span class="mkn-t">${esc(x.title)}</span><span class="mkn-chip ${x.locked || x.prem ? 'prem' : 'free'}">${x.locked || x.prem ? 'Premium' : 'Gratis'}</span></a>`).join('');
    const firstFree = items.find(x => !x.locked);
    const msg = firstFree ? `Selesaikan materi ini dulu, lalu lanjut ke ${esc(firstFree.title)}, ya.` : `Materi berikutnya ada di Premium. Materi gratis lain tetap bisa kamu pelajari.`;
    return `<section class="sec mkn"><div class="tiny">Berikutnya di roadmap</div>${rows}<div class="mkn-say mkn-${who}"><b>${name}:</b><span>${msg}</span></div></section>`;
  }


  /* beranda: kartu sambutan. Chibi menyapa lalu bergeser ke Miya (otomatis ±6 detik, bisa digeser jari). */
  function hello(o) {
    const opts = o.opts.map((x, i) => `<a class="hk-opt ${i === o.sel ? 'on' : ''}" href="${x.href}" data-hk="opt"><span class="hk-ic jp" aria-hidden="true">${x.ic}</span><span class="hk-ot">${esc(x.t)}</span><span class="hk-ar" aria-hidden="true">›</span></a>`).join('');
    const slide = (who, art, t, p) => `<div class="hk-sl hk-${who}" role="group" aria-roledescription="slide" aria-label="${NAME[who]}">${img(art)}<div class="hk-b"><b class="hk-t">${t}</b><span>${p}</span></div></div>`;
    return `<section class="hk" aria-labelledby="hkH">
      <div class="hk-map" aria-hidden="true">${o.map}</div>
      <div class="hk-top"><span class="hk-lbl" id="hkH">PERSIAPAN KARIER KE JEPANG</span><span class="hk-dots" role="tablist"><button type="button" class="on" data-hk="dot" data-i="0" aria-label="Chibi Chan"></button><button type="button" data-hk="dot" data-i="1" aria-label="Miya Chan"></button></span></div>
      <div class="hk-track" tabindex="0" aria-live="polite">${slide('chibi', 'chibi-traveler', 'Hai, aku Chibi Chan!', 'Aku pemandumu di NichiYoubi. Mau mulai dari mana hari ini?')}${slide('miya', 'miya-kimono', 'Aku Miya Chan! <span class="jp hk-jp">みや</span>', 'Aku temani kamu belajar bahasa Jepang, dari hiragana sampai N4. Yoroshiku ne!')}</div>
      <div class="hk-hint" aria-hidden="true">‹ geser ›</div>
      <div class="hk-opts">${opts}</div>
      <p class="hk-note">Ketuk salah satu untuk langsung mulai, atau tekan tombol di bawah.</p>
      <a class="hk-cta" href="${o.opts[o.sel].href}" data-hk="cta">Buat Rute Belajarku</a>
    </section>`;
  }
  function helloStreak(days7, days) {
    const n = streak(days || {}), today = !!(days || {})[key(new Date())];
    const t = n >= 2 ? `${n} hari berturut-turut!` : n === 1 ? (today ? 'Hari ini kamu sudah belajar!' : 'Kemarin kamu belajar.') : 'Yuk mulai hari ini!';
    const p = n >= 2 ? (today ? 'Chibi senang kamu konsisten. Chibi tunggu besok ya.' : 'Belajar hari ini supaya rantainya tidak putus.') : n === 1 ? (today ? 'Besok lanjut lagi, Chibi tunggu ya.' : 'Lanjutkan hari ini supaya tidak putus.') : 'Cukup 10 menit sehari, Chibi temani.';
    return `<section class="hk-st"><div class="hk-stl">Hari belajar 7 hari terakhir</div><div class="hk-days">${days7.map((d, i) => `<span class="${d.on ? 'on' : ''} ${i === 6 ? 'now' : ''}" title="${d.k}">${d.l}</span>`).join('')}</div><div class="hk-sb"><b>${esc(t)}</b><span>${esc(p)}</span></div></section>`;
  }
  let hkTimer = null;
  function helloInit() {
    clearInterval(hkTimer);
    const tr = document.querySelector('.hk-track'); if (!tr) return;
    const dots = [...document.querySelectorAll('.hk-dots button')];
    let idle = Date.now() - 2500;
    const cur = () => Math.round(tr.scrollLeft / Math.max(1, tr.clientWidth));
    const go = i => tr.scrollTo({ left: i * tr.clientWidth, behavior: 'smooth' });
    const mark = () => { const i = cur(); dots.forEach((d, k) => { d.classList.toggle('on', k === i); d.setAttribute('aria-selected', k === i); }); };
    tr.addEventListener('scroll', () => { clearTimeout(tr._t); tr._t = setTimeout(mark, 60); }, { passive: true });
    ['pointerdown', 'touchstart', 'wheel', 'keydown'].forEach(ev => tr.addEventListener(ev, () => { idle = Date.now(); }, { passive: true }));
    dots.forEach(d => d.addEventListener('click', () => { idle = Date.now(); go(+d.dataset.i); }));
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    hkTimer = setInterval(() => {
      if (!document.body.contains(tr)) { clearInterval(hkTimer); return; }
      if (reduce || document.hidden || Date.now() - idle < 8000) return;
      go((cur() + 1) % 2);
    }, 6000);
    const box = tr.closest('.hk');
    box.addEventListener('click', e => {
      const o = e.target.closest('[data-hk="opt"]'); if (!o) return;
      /* tidak dicegah: ketuk pilihan langsung membuka halamannya */
      box.querySelectorAll('.hk-opt').forEach(x => x.classList.toggle('on', x === o));
      box.querySelector('[data-hk="cta"]').setAttribute('href', o.getAttribute('href'));
    });
  }


  /* ---------- kostum: Chibi & Miya muncul lebih sering, kostum mengikuti topik ----------
     Gambar di assets/img/maskot/k/ dipotong dari katalog kostum asli (hanya latar dihapus, tidak diperbesar). */
  const KS = {"chibi-default":[406,450],"chibi-festival-happi":[270,300],"chibi-gulungan-sejarah":[280,295],"chibi-guru-papan":[406,450],"chibi-kacamata-buku":[234,301],"chibi-kastil-nagoya":[251,300],"chibi-maneki-neko":[215,300],"chibi-manisan-jepang":[280,268],"chibi-matcha":[204,300],"chibi-miso-katsu":[257,300],"chibi-musim-dingin":[280,300],"chibi-ninja":[224,300],"chibi-ogura-toast":[241,300],"chibi-onsen":[213,300],"chibi-sakura":[248,300],"chibi-samurai":[280,265],"chibi-selfie-kakigori":[252,300],"chibi-syal-matcha":[230,300],"chibi-tidur-awan":[280,262],"chibi-traveler":[229,300],"chibi-yukata-kakigori":[280,297],"miya-baju-pantai":[148,380],"miya-berkebun":[279,372],"miya-cheongsam":[197,379],"miya-cyberpunk":[164,380],"miya-detektif":[278,379],"miya-gaun-merah":[150,380],"miya-gothic-lolita":[223,380],"miya-hakama":[280,343],"miya-harajuku":[162,379],"miya-idol":[219,378],"miya-jas-hujan":[233,380],"miya-kantoran":[178,378],"miya-kasual-kemeja":[136,379],"miya-kasual-pink":[230,380],"miya-kimono-lavender":[161,379],"miya-kimono-ungu-kipas":[185,380],"miya-koki":[192,378],"miya-magical-girl":[280,282],"miya-maid":[224,380],"miya-miko":[236,379],"miya-musim-salju":[250,380],"miya-ninja":[270,378],"miya-olahraga":[181,381],"miya-pelukis":[279,278],"miya-penyihir-halloween":[280,301],"miya-piyama-beruang":[280,327],"miya-santai-rumah":[238,380],"miya-seragam-sekolah":[179,379],"miya-sweater-rajut":[121,380],"miya-tenis":[206,380]};
  const kimg = (key, cls) => { const s = KS[key]; return s ? `<img class="mk-img mkc ${key.startsWith('miya') ? 'mkc-m' : 'mkc-c'}${s[1] >= 440 ? ' mkc-hd' : ''} ${cls || ''}" src="assets/img/maskot/k/${key}.webp" width="${s[0]}" height="${s[1]}" alt="" loading="lazy" decoding="async">` : ''; };
  /* kostum utama per modul (judul modul) */
  const MOD_ART = {
    'l0-pengenalan': 'kimono-ungu-kipas', 'l0-tulisan': 'pelukis', 'l0-hiragana': 'seragam-sekolah', 'l0-katakana': 'harajuku',
    'l0-ucapan': 'idol', 'l0-angka': 'kasual-pink', 'l0-waktu': 'olahraga', 'l0-salam': 'kimono-lavender',
    'lv2-sehari': 'kasual-kemeja', 'lv2-tata': 'detektif',
    'n5-kosakata': 'seragam-sekolah', 'n5-kanji': 'hakama', 'n5-tata': 'detektif', 'n5-baca': 'gothic-lolita', 'n5-dengar': 'idol',
    'n4-tata': 'magical-girl', 'n4-kanji': 'kantoran', 'n4-percakapan': 'maid', 'n4-instruksi': 'kantoran',
    'lv2-bab01': 'kantoran', 'lv2-bab06': 'kasual-kemeja', 'lv2-bab11': 'detektif', 'lv2-bab16': 'olahraga', 'lv2-bab21': 'kimono-lavender',
    'lv4-bab26': 'maid', 'lv4-bab31': 'kantoran', 'lv4-bab36': 'seragam-sekolah', 'lv4-bab41': 'hakama', 'lv4-bab46': 'gaun-merah',
    'lv1-sistem': 'guru-papan', 'lv1-budaya': 'samurai', 'lv1-hak': 'gulungan-sejarah', 'lv1-biaya': 'maneki-neko', 'lv1-jalur': 'traveler',
    's-legal': 'ninja', 's-rirekisho': 'kacamata-buku', 's-wawancara': 'default', 's-dokumen': 'gulungan-sejarah',
    'j-tiba': 'traveler', 'j-adaptasi': 'sakura', 'j-karier': 'maneki-neko',
    'k-alat': 'default', 'k-k3': 'samurai', 'k-instruksi': 'guru-papan', 'k-komunikasi': 'matcha',
    'm-mesin': 'default', 'm-5s': 'matcha', 'm-qc': 'kacamata-buku', 'm-komunikasi': 'samurai',
    'pm-intro': 'miso-katsu', 'pm-bahaya': 'ninja', 'pm-mikroba': 'kacamata-buku', 'pm-5s': 'matcha', 'pm-pekerja': 'onsen',
    'pm-bahan': 'manisan-jepang', 'pm-proses': 'ogura-toast', 'pm-haccp': 'gulungan-sejarah', 'pm-k3': 'samurai', 'pm-simulasi': 'guru-papan',
    'bd-intro': 'traveler', 'bd-pesawat': 'ninja', 'bd-kerja': 'samurai', 'bd-keamanan': 'detektif', 'bd-mutu': 'kacamata-buku', 'bd-kabin': 'maid', 'bd-penumpang': 'kantoran', 'bd-simulasi': 'guru-papan',
    'fc-kerja': 'kasual-kemeja', 'fc-sifat': 'harajuku', 'fc-orang': 'santai-rumah', 'fc-tempat': 'kasual-pink', 'fc-waktu': 'olahraga',
    'fc-makan': 'koki', 'fc-ungkapan': 'kantoran', 'fc-konstruksi': 'samurai', 'fc-manufaktur': 'default', 'fc-makanan': 'miso-katsu'
  };
  /* kata kunci (bahasa Indonesia) → kostum [Miya, Chibi]; urutan = prioritas */
  const CAT = [
    [/terima kasih|maaf|permisi|mohon|selamat (pagi|siang|sore|malam|datang|tinggal)|salam|sopan|hormat|kenal/, 'kimono-lavender', 'matcha'],
    [/kue|manis|permen|jajan|camilan|oleh-oleh|dango|mochi/, 'koki', 'manisan-jepang'],
    [/sarapan/, 'koki', 'ogura-toast'],
    [/minum|\bair\b|\bteh\b|kopi|susu|haus|\bjus\b/, 'maid', 'matcha'],
    [/makan|\bnasi\b|roti|\bikan\b|daging|sayur|\bbuah\b|bekal|masak|dapur|lapar|\benak\b|telur|\bmie?\b|bento|resep/, 'koki', 'miso-katsu'],
    [/tidur|istirahat|lelah|capek|ngantuk|libur|malam/, 'piyama-beruang', 'tidur-awan'],
    [/mandi|cuci|bersih|sabun|higien|sanitasi|kuman|bakteri|virus/, 'maid', 'onsen'],
    [/bahaya|awas|hati-hati|kecelakaan|helm|keselamatan|\baman\b|darurat|kebakaran|jatuh|terluka|luka|k3/, 'ninja', 'samurai'],
    [/periksa|cek|kualitas|cacat|ukur|teliti|inspeksi|rusak|salah|benar/, 'detektif', 'kacamata-buku'],
    [/hujan|payung|cuaca|basah|angin/, 'jas-hujan', 'syal-matcha'],
    [/dingin|salju|musim dingin/, 'musim-salju', 'musim-dingin'],
    [/panas|musim panas|pantai|laut|berenang/, 'baju-pantai', 'selfie-kakigori'],
    [/bunga|sakura|musim semi|tanaman|pohon|kebun|tani/, 'berkebun', 'sakura'],
    [/musim gugur|hangat|sweater|syal/, 'sweater-rajut', 'syal-matcha'],
    [/festival|matsuri|pesta|perayaan|kembang api|upacara/, 'kimono-ungu-kipas', 'festival-happi'],
    [/budaya|tradisi|sejarah|kuil|dewa|shinto|tahun baru/, 'miko', 'gulungan-sejarah'],
    [/uang|gaji|harga|beli|belanja|jual|toko|bayar|murah|mahal|\byen\b|biaya|potongan/, 'kasual-pink', 'maneki-neko'],
    [/pergi|datang|pulang|kereta|\bbus\b|stasiun|bandara|pesawat|mobil|sepeda|naik|turun|perjalanan|kiri|kanan|arah|peta|depan|belakang|tempat|kota|negara/, 'harajuku', 'traveler'],
    [/belajar|baca|tulis|buku|sekolah|guru|murid|pelajar|ujian|huruf|kanji|kalimat|bahasa|kata\b/, 'seragam-sekolah', 'kacamata-buku'],
    [/olahraga|lari|badan|sehat|sakit|dokter|obat|rumah sakit|kuat|cepat/, 'olahraga', 'default'],
    [/lagu|musik|nyanyi|dengar|suara|senang|\bsuka\b|\bmain\b|bermain/, 'idol', 'selfie-kakigori'],
    [/komputer|ponsel|\bhp\b|telepon|aplikasi|internet|mesin|listrik|robot|alat/, 'cyberpunk', 'default'],
    [/ayah|ibu|kakak|adik|keluarga|anak|suami|istri|kakek|nenek|rumah|kamar|apartemen/, 'santai-rumah', 'tidur-awan'],
    [/kerja|kantor|rapat|atasan|bos|rekan|perusahaan|pegawai|karyawan|lapor|shift|lembur|pabrik|senpai|instruksi/, 'kantoran', 'guru-papan'],
    [/\bjam\b|menit|hari|minggu|bulan|tahun|kemarin|besok|sekarang|waktu|tanggal|sering|kadang|selalu|pagi|siang|sore/, 'kasual-kemeja', 'default']
  ];
  const plain = t => String(t || '').replace(/<[^>]+>/g, ' ').replace(/\[[^\]]*\]/g, '').toLowerCase();
  const costume = (who, text) => { const t = plain(text); for (const c of CAT) if (c[0].test(t)) return c[who === 'miya' ? 1 : 2]; return ''; };
  const whoOf = m => m && m.deck ? (['lv2', 'lv3', 'lv4'].includes(m.level) ? 'miya' : 'chibi') : forMod(m && m.id);
  const keyOf = (who, c) => KS[`${who}-${c}`] ? `${who}-${c}` : `${who}-${who === 'miya' ? 'seragam-sekolah' : 'default'}`;
  const modKey = m => { const who = whoOf(m); return keyOf(who, MOD_ART[m.id] || costume(who, m.title) || ''); };
  /* judul modul / dek */
  const headArt = m => m ? `<span class="mkh">${kimg(modKey(m))}</span>` : '';
  /* kotak materi yang barisnya pendek (banyak ruang kosong di kanan) → maskot kecil berkostum sesuai isi kotak */
  const roomy = p => { const ls = String(p || '').split('\n').map(l => plain(l).trim()).filter(Boolean); return ls.length >= 2 && ls.every(l => l.length <= 46); };
  const used = {};
  function secArt(m, sec, k) {
    if (!m || !sec || !roomy(sec.p)) return '';
    const who = whoOf(m);
    let c = costume(who, sec.h) || costume(who, sec.p);
    const base = MOD_ART[m.id];
    /* kotak yang tidak cocok kata kunci: ganti-ganti kostum dari daftar topik modul agar tidak sama terus */
    if (!c) { const pool = who === 'miya' ? ['seragam-sekolah', 'kasual-kemeja', 'detektif', 'kasual-pink', 'kimono-lavender', 'idol'] : ['guru-papan', 'kacamata-buku', 'default', 'traveler', 'matcha']; c = [base, ...pool.filter(x => x !== base)].filter(Boolean)[k % (pool.length + (base ? 1 : 0))]; }
    /* kotak berurutan tidak memakai kostum yang sama */
    const pool2 = who === 'miya' ? ['kasual-kemeja', 'detektif', 'kasual-pink', 'kimono-lavender', 'idol', 'seragam-sekolah'] : ['kacamata-buku', 'default', 'traveler', 'matcha', 'guru-papan'];
    if (used.id !== m.id || k <= used.k) { used.id = m.id; used.c = ''; }
    if (c === used.c) c = pool2.find(x => x !== used.c && x !== base) || c;
    used.k = k; used.c = c;
    return `<span class="mks">${kimg(keyOf(who, c))}</span>`;
  }
  /* kartu flashcard: kostum sesuai arti kata, kalau tidak ada yang cocok pakai kostum dek */
  function wordArt(m, it) {
    const who = whoOf(m);
    const c = costume(who, it && it.arti) || MOD_ART[m.id] || '';
    return `<span class="mkw">${kimg(keyOf(who, c))}</span>`;
  }

  return { img, say, forMod, costume, headArt, secArt, wordArt, modKey, kimg, forQ, turn, react, done, streak, streakMsg, tip, next, hello, helloStreak, helloInit, NAME };
})();
