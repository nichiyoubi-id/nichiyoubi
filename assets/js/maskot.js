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
  function react(q, good, combo, n, why, answer) {
    const who = forQ(q), list = good ? GOOD[who] : BAD[who], [t, ro] = list[n % list.length];
    const art = who === 'miya' ? 'miya-kimono' : 'chibi-guru';
    return `<div class="mkr mkr-${who} ${good ? 'ok' : 'no'}"><div class="mkr-b"><b class="mkr-t">${t}</b>${ro ? `<span class="mkr-ro">${esc(ro)}</span>` : ''}${!good && answer ? `<span class="mkr-ans">Jawaban yang benar: ${answer}</span>` : ''}${why ? `<div class="mkr-why">${why}</div>` : ''}</div>${img(art)}<div class="mkr-chips">${good ? '<span class="mk-chip xp">+10 XP</span>' : ''}${good && combo >= 2 ? `<span class="mk-chip gold">${combo} benar beruntun</span>` : ''}</div></div>`;
  }
  function done(qs, pass, xp) {
    const miya = qs.filter(q => forQ(q) === 'miya').length >= qs.length / 2;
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
    const rows = items.map(x => `<a class="mkn-row" href="#mod-${esc(x.id)}">${x.locked ? '<span class="mkn-ic lock" aria-hidden="true"></span>' : '<span class="mkn-ic" aria-hidden="true"></span>'}<span class="mkn-t">${esc(x.title)}</span><span class="mkn-chip ${x.locked ? 'prem' : 'free'}">${x.locked ? 'Premium' : 'Gratis'}</span></a>`).join('');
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
      <p class="hk-note">Pilih satu, lalu tekan tombol di bawah untuk mulai.</p>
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
      e.preventDefault();
      box.querySelectorAll('.hk-opt').forEach(x => x.classList.toggle('on', x === o));
      box.querySelector('[data-hk="cta"]').setAttribute('href', o.getAttribute('href'));
    });
  }

  return { img, say, forMod, forQ, react, done, streak, streakMsg, tip, next, hello, helloStreak, helloInit, NAME };
})();
