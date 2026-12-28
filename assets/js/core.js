/* NICHIYOUBI — inti: utilitas, ikon, data, dan perhitungan progres. */
window.N = (function () {
  const $ = s => document.querySelector(s);
  /* Keamanan: hanya tautan http(s), mailto, tel yang boleh jadi href (menolak javascript:, data:). */
  const safeUrl = u => { const s = String(u ?? '').trim(); return /^(https?:\/\/|mailto:|tel:)/i.test(s) ? s : '#'; };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const fmtDate = d => { if (!d) return ''; const [y, m, dd] = String(d).slice(0, 10).split('-').map(Number); return `${dd} ${MONTHS[m - 1]} ${y}`; };
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  /* furigana: 漢字[かな] → <ruby> */
  const furi = s => esc(s).replace(/([々一-鿿]+)\[([^\]]+)\]/g, '<ruby>$1<rt>$2</rt></ruby>');
  /* furigana di teks materi yang sudah di-escape: 漢字[かな] → <ruby>; angka di depannya ikut jadi dasar (1日[ついたち]). Hanya bacaan kana yang diubah, jadi "[Klausa …]" tetap teks biasa. Tombol "Sembunyikan furigana" (body.nofuri) menyembunyikan <rt>. */
  const RB = /([0-9０-９]*[々〆一-鿿]+)\[([ぁ-ゖァ-ヺー・]+)\]/g;
  const rb = h => String(h ?? '').replace(RB, '<ruby>$1<rt>$2</rt></ruby>');
  const unrb = s => String(s ?? '').replace(RB, '$1');
  /* teks materi per baris: baris baru = baris baru, "- " = butir, "1) " = butir bernomor, dua spasi di depan = keterangan di bawah butir, "Label:" di awal baris ditebalkan.
     f mengubah teks satu baris menjadi HTML aman (esc, atau romaji otomatis untuk modul tertentu). */
  const DAY_ART = '<svg class="rd-art" viewBox="0 0 160 160" aria-hidden="true" focusable="false">'
    + '<circle class="rd-orbit" cx="80" cy="80" r="66"/>'
    + '<g class="rd-sky"><circle class="rd-sun" cx="80" cy="14" r="9"/><path class="rd-moon" d="M86 138a9 9 0 1 1-6-15 7 7 0 0 0 6 15z"/></g>'
    + '<circle class="rd-face" cx="80" cy="80" r="44"/>'
    + '<g class="rd-ticks"><path d="M80 42v6M118 80h-6M80 118v-6M42 80h6"/></g>'
    + '<path class="rd-h rd-hh" d="M80 80V58"/><path class="rd-h rd-mh" d="M80 80V48"/><circle class="rd-dot" cx="80" cy="80" r="3.5"/></svg>';
  const isRead = ls => ls.length >= 4 && ls.every(l => !/^(- | {2}|\d{1,2}\))/.test(l) && /[\u3040-\u30ff\u4e00-\u9fff]/.test(unrb(l)) && !/[A-Za-z]{3}/.test(unrb(l)));
  function rich(t, f = esc, noRo = false) {
    const ls = String(t ?? '').split('\n').filter(l => l.trim());
    if (isRead(ls)) return '<div class="rc rd"><div class="rd-t">' + rb(ls.map(l => `<p>${f(l)}</p>`).join('')) + '</div>' + DAY_ART + '</div>';
    /* baris yang diikuti "Cara baca: … (romaji)" tidak diberi romaji otomatis lagi, agar romaji tidak muncul dua kali */
    const hasRo = l => /^\s*Cara baca:.*\([A-Za-zāīūēō' .,?!~→-]+\)\s*$/.test(l || '');
    /* baris menjorok berisi romaji saja (huruf kecil di awal) tepat di bawah baris Jepang: romaji tampil di bawah, bukan dalam kurung. noRo: modul tanpa romaji, jadi baris seperti itu adalah arti */
    const isRo = (l, prev) => !noRo && /^ {2,}[a-zāīūēō][A-Za-zāīūēō' .,?!~-]*$/.test(l || '') && /[\u3040-\u30ff\u4e00-\u9fff]/.test(prev || '');
    return '<div class="rc">' + rb(ls.map((l, i) => {
      const g = f !== esc && (hasRo(ls[i + 1]) || isRo(ls[i + 1], l)) ? esc : f;
      if (isRo(l, ls[i - 1])) return `<p class="fd fro"><span class="rr rmj">${esc(l.trim())}</span></p>`;
      let m = l.match(/^ {2,}(\S[\s\S]*)$/);
      if (m) return `<p class="fd">${g(m[1])}</p>`;
      m = l.match(/^- ([\s\S]*)$/);
      if (m) return `<p class="fb"><span>•</span><span>${g(m[1])}</span></p>`;
      m = l.match(/^(\d{1,2}\))\s+([\s\S]*)$/);
      if (m) return `<p class="fb"><span>${m[1]}</span><span>${g(m[2])}</span></p>`;
      m = l.match(/^([^:。「(]{1,80}):(?:\s+([\s\S]*))?$/);
      if (m && unrb(m[1]).length <= 40 && !/[\u3040-\u30ff]/.test(unrb(m[1]))) return `<p><b>${g(m[1])}:</b>${m[2] ? ' ' + g(m[2]) : ''}</p>`;
      return `<p>${g(l)}</p>`;
    }).join('')) + '</div>';
  }
  /* teks informasi (IM Japan, regulasi, bidang): satu baris = paragraf biasa, beberapa baris = poin dan bagian pendek lewat rich() */
  const para = (t, cls = 'mute', st = '') => { const s = st ? ` style="${st}"` : ''; return /\n/.test(t || '') ? `<div class="${cls} fmt info"${s}>${rich(t)}</div>` : `<p class="${cls}"${s}>${rb(esc(t))}</p>`; };
  const cell = t => /\n/.test(t || '') ? `<div class="fmt info">${rich(t)}</div>` : esc(t);

  const P = {
    clock: 'M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 7v5l3 2',
    home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z', map: 'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14',
    book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5M8 7h7', leaf: 'M5 19c0-8 5-14 15-14 0 10-6 15-14 15M5 19l7-7',
    badge: 'M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z M9 12l2 2 4-4', grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
    chat: 'M4 5h16v11H9l-5 4z', pen: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4', gauge: 'M4 15a8 8 0 1 1 16 0M12 15l4-5M4 19h16',
    note: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5', link: 'M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1',
    chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2', lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3', check: 'M5 12l5 5 9-10', x: 'M6 6l12 12M18 6L6 18',
    play: 'M8 5l11 7-11 7z', dot: 'M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0', sound: 'M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11',
    menu: 'M4 7h16M4 12h16M4 17h16', flag: 'M5 21V4h11l-2 4 2 4H5', arrow: 'M5 12h14M13 6l6 6-6 6', target: 'M12 12m-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
    plane: 'M10.5 13.5L3 11l1.5-1.5 7 .5L16 5.5a1.8 1.8 0 0 1 2.5 2.5L14 12.5l.5 7L13 21l-2.5-7.5zM8 13l-3 3-2 .3L7.7 21l.3-2 3-3',
    helmet: 'M4 16a8 8 0 0 1 16 0M2 16h20v3H2zM12 8v5', gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',
    yen: 'M7 4l5 7 5-7M12 11v9M8 13h8M8 16.5h8', search: 'M11 11m-7 0a7 7 0 1 0 14 0a7 7 0 1 0-14 0M16 16l5 5', bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0',
    download: 'M12 4v11M7 10l5 5 5-5M5 20h14', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0', cloud: 'M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18z', heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z', food: 'M3 12h18a9 9 0 0 1-18 0zM8 8c0-2 2-2 2-4M13 8c0-2 2-2 2-4', cards: 'M4 7h12v13H4zM8 4h12v13', brief: 'M3 8h18v12H3zM8 8V5h8v3M3 13h18M11 12h2v3h-2z', pin: 'M12 21s-6-5.7-6-11a6 6 0 0 1 12 0c0 5.3-6 11-6 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4', shield: 'M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z'
  };
  const ic = (n, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n]}"/></svg>`;

  const D = { mods: Object.create(null), modLevel: Object.create(null) };
  const S = () => Store.get();
  const TAG = { rule: ['Aturan resmi', 'set'], guide: ['Pedoman resmi', 'guide'], materi: ['Materi inti', 'set'], tip: ['Rekomendasi belajar', ''], unverified: ['BELUM TERVERIFIKASI', 'pending'] };
  const STATUS = { done: 'Selesai', prog: 'Sedang dipelajari', open: 'Belum dimulai', lock: 'Terkunci' };

  async function load() {
    const get = async f => { const r = await fetch(f, { cache: 'no-cache' }); if (!r.ok) throw new Error(f + ' (' + r.status + ')'); return r.json(); };
    const names = ['config', 'levels', 'sources', 'regulations', 'fields', 'news', 'readiness', 'catalog', 'strokes', 'imjapan'];
    const res = await Promise.all(names.map(n => get(`data/${n}.json`)));
    names.forEach((n, i) => D[n === 'regulations' ? 'regs' : n] = res[i]);
    D.catalog = D.catalog.modules;
    const files = await Promise.all(['data/lessons/level0.json', 'data/modules/lv1.json', 'data/modules/bahasa.json', 'data/modules/karier.json', 'data/modules/makanan.json', 'data/modules/bandara.json', 'data/modules/ssw.json'].map(get));
    files.forEach(f => (f.lessons || f.modules).forEach(m => { D.mods[m.id] = m; }));
    if (window.JR) Object.values(D.mods).forEach(m => JR.learnModule(m));
    /* tambahan v0.8: dek flashcard orisinal + bank percakapan Exam Center (tidak wajib; situs tetap jalan bila gagal dimuat) */
    const opt = f => get(f).catch(e => { console.warn(e); return null; });
    const [fc, bank, jalur] = await Promise.all([opt('data/flashcards.json'), opt('data/bank.json'), opt('data/jalur.json')]);
    D.jalur = jalur; /* halaman #jalur dan #magang-so: status, tanggal, sumber */
    D.decks = (fc && fc.decks) || []; D.bank = (bank && bank.questions) || [];
    D.decks.forEach(d => { D.mods[d.id] = d; if (window.JR) JR.learnModule(d); });
    D.catalog.forEach(meta => { if (!D.mods[meta.id]) D.mods[meta.id] = Object.assign({ premium: true, locked: true }, meta); });
    D.levels.levels.forEach(L => {
      const all = [...L.modules, ...(L.bonus || []), ...(L.tracks ? Object.values(L.tracks).flatMap(t => t.modules) : [])];
      all.forEach(id => { if (!D.mods[id]) console.warn('Modul hilang:', id); D.modLevel[id] = L.id; });
    });
  }

  /* ---------- progres ---------- */
  const level = id => D.levels.levels.find(l => l.id === id);
  const trackOf = () => { const s = S(); if (s.track) return s.track; if (s.field === 'konstruksi' || s.field === 'manufaktur') return s.field; if (s.field === 'aviasi') return 'penerbangan'; if (['kaigo', 'building', 'otomotif', 'hotel', 'pertanian', 'perikanan', 'restoran', 'makanan'].includes(s.field)) return s.field; return null; };
  function levelMods(L) { if (L.tracks) { const t = trackOf(); return t ? L.tracks[t].modules : []; } return L.modules; }
  function levelChecks(L) {
    const out = (L.checklist || []).map((t, i) => ({ key: 'lv-' + L.id, i, t }));
    if (L.branches && S().path) L.branches[S().path].checklist.forEach((t, i) => out.push({ key: 'b-' + S().path, i, t }));
    return out;
  }
  const locked = id => !!(D.mods[id] && D.mods[id].locked);
  const modState = id => { const l = Store.lesson(id); return l ? l.status : 'open'; };
  function levelParts(L) {
    const mods = levelMods(L), checks = levelChecks(L);
    const need = (L.branches && !S().path) || (L.tracks && !trackOf());
    const md = mods.reduce((a, id) => a + (modState(id) === 'done' ? 1 : modState(id) === 'prog' ? .25 : 0), 0);
    const cd = checks.filter(c => Store.check(c.key, c.i)).length;
    const ev = (Store.evalScore(L.id) ?? 0) >= D.levels.passScore;
    const total = mods.length + checks.length + 1 + (need ? 1 : 0);
    return { mods, checks, need, md, cd, ev, pct: Math.round((md + cd + (ev ? 1 : 0)) / total * 100) };
  }
  const levelPct = L => levelParts(L).pct;
  function levelStatus(L) {
    const p = levelPct(L); if (p >= 100) return 'done';
    const i = D.levels.levels.indexOf(L); if (i > 0 && levelPct(D.levels.levels[i - 1]) < 100) return p > 0 ? 'prog' : 'lock';
    return p > 0 ? 'prog' : 'open';
  }
  const overallPct = () => Math.round(D.levels.levels.reduce((a, L) => a + levelPct(L), 0) / D.levels.levels.length);
  function nextAction() {
    for (const L of D.levels.levels) {
      const P2 = levelParts(L); if (P2.pct >= 100) continue;
      if (P2.need) return { href: '#level-' + L.id, label: L.branches ? 'Pilih jalur kerjamu' : 'Pilih spesialisasi', sub: `Level ${L.no} · ${L.title}`, level: L };
      const m = P2.mods.find(id => modState(id) !== 'done');
      if (m) return { href: '#mod-' + m, label: D.mods[m].title, sub: `Level ${L.no} · ${D.mods[m].estimate}`, level: L };
      return { href: '#level-' + L.id, label: P2.cd < P2.checks.length ? 'Lengkapi checklist' : 'Ikuti evaluasi', sub: `Level ${L.no} · ${L.title}`, level: L };
    }
    return { href: '#kesiapan', label: 'Roadmap selesai — cek kesiapanmu', sub: 'Career Readiness' };
  }
  const srcMap = () => Object.fromEntries(D.sources.sources.map(s => [s.id, s]));
  function srcLinks(ids, label = 'Sumber') {
    const m = srcMap(); const ls = (ids || []).filter(id => m[id]);
    if (!ls.length) return '';
    return `<div class="src">${label}: ${ls.map(id => { const nm = esc(m[id].title.length > 48 ? m[id].org.split(' (')[0].split(' —')[0] : m[id].title); return m[id].url ? `<a href="${escUrl(m[id].url)}" target="_blank" rel="noopener">${nm}</a>` : `<span>${nm}${m[id].kind === 'book' ? ' (buku resmi)' : ''}</span>`; }).join(' · ')}${ls.some(id => m[id].checked) ? ` <span class="tiny">· diperiksa ${fmtDate(ls.map(id => m[id].checked).filter(Boolean).sort().pop())}</span>` : ''}</div>`;
  }
  function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 2400); }
  function say(t) {
    if (!('speechSynthesis' in window)) { toast('Perangkat ini tidak mendukung suara'); return; }
    try { const parts = Array.isArray(t) ? t : [t]; speechSynthesis.cancel(); parts.forEach(x => { const u = new SpeechSynthesisUtterance(unrb(x)); u.lang = 'ja-JP'; u.rate = .85; speechSynthesis.speak(u); }); } catch (e) { toast('Suara tidak tersedia'); }
  }
  const escUrl = u => esc(safeUrl(u));
  return { locked, $, esc, escUrl, safeUrl, fmtDate, shuffle, furi, rb, unrb, rich, para, cell, ic, D, S, TAG, STATUS, load, level, trackOf, levelMods, levelChecks, levelParts, levelPct, levelStatus, overallPct, nextAction, modState, srcMap, srcLinks, toast, say };
})();
