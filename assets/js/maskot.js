/* NICHIYOUBI — maskot Chibi Chan & Miya Chan.
   Aturan: topik bahasa Jepang memakai Miya Chan, topik lain memakai Chibi Chan.
   Gambar maskot di assets/img/maskot/ dipakai apa adanya (hanya latar dihapus), tidak pernah diubah atau diperbesar. */
window.MK = (function () {
  const { esc } = N;
  const ART = {
    'chibi-traveler': { w: 230, h: 302, who: 'chibi' },
    'chibi-guru': { w: 361, h: 400, who: 'chibi' },
    'miya-kimono': { w: 187, h: 382, who: 'miya' },
    'miya-sekolah': { w: 181, h: 382, who: 'miya' }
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
    return `<section class="sec mkn"><div class="tiny">Berikutnya di roadmap</div>${rows}<div class="mkn-say mkn-${who}"><b>${name}:</b> ${msg}</div></section>`;
  }

  return { img, say, forMod, forQ, react, done, streak, streakMsg, tip, next, NAME };
})();
