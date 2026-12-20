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

  /* reaksi latihan */
  const GOOD = {
    miya: ['Sugoi! 正解! <span class="mk-ro">(seikai, jawaban benar)</span>', 'Ii ne! Jawabanmu tepat.', 'Yatta! Benar sekali.'],
    chibi: ['Mantap, jawabanmu benar!', 'Tepat sekali!', 'Keren, lanjut terus!']
  };
  const BAD = {
    miya: ['Daijoubu! Salah itu bagian dari belajar. Baca pembahasannya, ya.', 'Hampir! Coba lihat pembahasan di bawah.'],
    chibi: ['Tidak apa-apa, baca pembahasannya dulu, ya.', 'Belum tepat. Pembahasan di bawah membantu.']
  };
  function react(q, good, combo, n) {
    const who = forQ(q), list = good ? GOOD[who] : BAD[who], msg = list[n % list.length];
    const art = who === 'miya' ? 'miya-kimono' : 'chibi-guru';
    return say(art, `<b class="mk-t">${msg}</b>${good && combo >= 3 ? `<span class="mk-chip">${combo} benar beruntun</span>` : ''}`, { side: 'r', cls: 'mk-react ' + (good ? 'ok' : 'no') });
  }
  function done(qs, pass) {
    const miya = qs.filter(q => forQ(q) === 'miya').length >= qs.length / 2;
    const art = miya ? 'miya-kimono' : 'chibi-guru';
    const msg = pass ? (miya ? 'Omedetou! おめでとう <span class="mk-ro">(omedetō, selamat)</span>. Kamu lulus latihan ini.' : 'Selamat, kamu lulus! Satu langkah lagi lebih dekat ke Jepang.')
      : (miya ? 'Ganbatte! がんばって <span class="mk-ro">(ganbatte, semangat)</span>. Ulangi materinya, lalu coba lagi.' : 'Belum lulus, tapi tidak apa-apa. Ulangi materinya, lalu coba lagi.');
    return say(art, `<b class="mk-t">${msg}</b>`, { cls: 'mk-done' });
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

  /* gelembung tips di materi: section { tag: 'maskot', h, p, who? } */
  function tip(modId, sec, body) {
    const who = sec.who || forMod(modId);
    const art = who === 'miya' ? 'miya-sekolah' : 'chibi-guru';
    return say(art, `<span class="mk-tag">Tips ${NAME[who].split(' ')[0]}</span><b class="mk-t">${body.h}</b><div class="mk-p">${body.p}</div>`, { cls: 'mk-tip' });
  }

  return { img, say, forMod, forQ, react, done, streak, streakMsg, tip, NAME };
})();
