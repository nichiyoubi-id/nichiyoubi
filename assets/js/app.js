/* NICHIYOUBI — halaman, router (#hash), aksi, dan boot. Bergantung pada store.js, core.js, engine.js. */
{
const { locked, $, esc, escUrl, fmtDate, shuffle, furi, rb, rich, para, cell, ic, D, S, TAG, STATUS, level, trackOf, levelMods, levelChecks, levelParts, levelPct, levelStatus, overallPct, nextAction, modState, srcMap, srcLinks, toast, say } = N;

/* ---------- navigasi ---------- */
const NAV = [
  { h: 'home', t: 'Beranda', i: 'home' }, { h: 'roadmap', t: 'Roadmap 8 Level', i: 'map' }, { h: 'belajar', t: 'Bahasa Jepang', i: 'book' }, { h: 'cek-jalur', t: 'Cek Jalur yang Cocok', i: 'target' },
  { g: 'Jalur IM Japan' }, { h: 'im', t: 'IM Japan · Panduan', i: 'flag' }, { h: 'im-roadmap', t: 'Roadmap IM Japan', i: 'map' }, { h: 'im-latihan', t: 'Latihan Seleksi IM', i: 'pen' }, { h: 'im-seleksi', t: 'Info Seleksi IM', i: 'pin' },
  { g: 'Jalur & bidang' }, { h: 'jalur', t: '4 Jalur ke Jepang', i: 'grid' }, { h: 'magang-so', t: 'Magang Swasta (SO)', i: 'plane' }, { h: 'ikusei', t: 'Ikusei Shuro', i: 'leaf' }, { h: 'ssw', t: 'Tokutei Ginou', i: 'badge' }, { h: 'bidang', t: 'Bidang & Spesialisasi', i: 'helmet' }, { h: 'karier', t: 'Japan Career · Lowongan', i: 'brief' },
  { g: 'Latihan' }, { h: 'flashcard', t: 'Flashcard Kotoba', i: 'cards' }, { h: 'kartu-huruf', t: 'Kartu Huruf', i: 'cards' }, { h: 'ujian', t: 'Exam Center', i: 'pen' }, { h: 'simulasi', t: 'Simulasi Kerja', i: 'chat' }, { h: 'kesiapan', t: 'Career Readiness', i: 'gauge' },
  { g: 'Milik saya' }, { h: 'akun', t: 'Akun & Premium', i: 'user' }, { h: 'catatan', t: 'Target & Catatan', i: 'note' }, { h: 'progres', t: 'Progres & Data', i: 'chart' },
  { g: 'Info' }, { h: 'im-alumni', t: 'Tentang Kami', i: 'user' }, { h: 'sumber', t: 'Sumber Resmi', i: 'link' }, { h: 'saran', t: 'Berikan Saran', i: 'chat' }, { h: 'dukung', t: 'Dukung Kami', i: 'heart' }
];
function drawNav(cur) {
  const top = cur.split('-')[0];
  const map = { mod: 'belajar', level: 'roadmap', eval: 'roadmap', job: 'karier', fc: 'flashcard', kartu: 'kartu-huruf', n3: 'belajar' };
  let active = map[top] || cur;
  if (top === 'im') { const im = { 'im-step': 'im-roadmap', 'im-tracker': 'im-roadmap', 'im-mod': 'im-latihan' }; const k = Object.keys(im).find(p => cur === p || cur.startsWith(p + '-')); active = k ? im[k] : (NAV.some(n => n.h === cur) ? cur : (/^im-(mtk|bank|sim|gabungan|jepang|fisik|wawancara|kurikulum|evaluasi)/.test(cur) ? 'im-latihan' : 'im')); }
  if (top === 'mod' && /^mod-im-/.test(cur)) active = 'im-latihan';
  if (top === 'mod') { const lv = D.modLevel[cur.slice(4)]; active = ['lv2', 'lv3', 'lv4'].includes(lv) ? 'belajar' : lv === 'lv6' ? 'bidang' : 'roadmap'; }
  const navList = (window.IM && IM.isAdmin() ? NAV.concat([{ h: 'im-admin', t: 'Admin IM Japan', i: 'gear' }]) : NAV).concat(Auth.state.admin ? [{ h: 'kelola-premium', t: 'Kelola Premium', i: 'gear' }, { h: 'kelola-lowongan', t: 'Kelola Lowongan', i: 'brief' }, { h: 'kelola-saran', t: 'Kotak Saran', i: 'chat' }, { h: 'statistik', t: 'Statistik Situs', i: 'gauge' }] : []);
  $('#nav').innerHTML = navList.map(n => n.g ? `<div class="navgrp">${n.g}</div>` : `<a href="#${n.h}" class="${n.h === active ? 'on' : ''}">${ic(n.i)}<span>${n.t}</span></a>`).join('');
  const tabs = [['home', 'Beranda', 'home'], ['roadmap', 'Roadmap', 'map'], ['belajar', 'Belajar', 'book'], ['kesiapan', 'Kesiapan', 'gauge']];
  $('#tabbar').innerHTML = tabs.map(([h, t, i]) => `<a href="#${h}" class="${h === active ? 'on' : ''}">${ic(i, 22)}${t}</a>`).join('') + `<button type="button" data-act="menu">${ic('menu', 22)}Menu</button>`;
}

/* ---------- komponen kecil ---------- */
const stIcon = st => ic(st === 'done' ? 'check' : st === 'lock' ? 'lock' : st === 'prog' ? 'play' : 'dot', 18);
const chipSt = (st, pct) => `<span class="chip ${st}">${STATUS[st]}${st === 'prog' && pct != null ? ' · ' + pct + '%' : ''}</span>`;
const bar = (p, w) => `<div class="bar" ${w ? `style="max-width:${w}px"` : ''}><i style="width:${p}%"></i></div>`;
const ADMIN_WA = () => String((window.NCY_CONFIG && window.NCY_CONFIG.adminWa) || '').replace(/\D/g, '');
const waAdmin = (txt) => ADMIN_WA() ? `https://wa.me/${ADMIN_WA()}?text=${encodeURIComponent(txt || 'Halo admin NICHIYOUBI, saya mau bertanya.')}` : '';
const waAdminLabel = () => { const d = ADMIN_WA(); return d ? '0' + d.replace(/^62/, '') : ''; };
/* kotak hijau "minta PDF asli": hanya untuk modul dengan m.pdf (buku yang aturan pakainya mengizinkan pembagian gratis) */
/* ilustrasi buatan sendiri di atas isi bagian materi */
const figBox = f => f && /^[a-z0-9-]+$/.test(f.id || '') ? `<figure class="sfig"><img src="assets/img/ssw/${f.id}.svg" alt="${esc(f.alt || '')}" loading="lazy" decoding="async"><figcaption>Ilustrasi NichiYoubi</figcaption></figure>` : '';
const pdfBox = m => { if (!m.pdf || !ADMIN_WA()) return '';
  if (m.pdf.tanya) { const q = `Halo admin NichiYoubi, saya ingin bertanya tentang materi SSW.\nBidang: ${m.pdf.bidang}\nBab: ${m.pdf.bab}\nPertanyaan: `;
    return `<section class="sec"><a class="pdfwa" href="${escUrl(waAdmin(q))}" target="_blank" rel="noopener"><span class="pdfwa-t">${ic('chat', 22)}<b>Tanya admin via WhatsApp</b></span><span class="pdfwa-d">Ada yang belum jelas? Ketuk kotak ini untuk chat admin NichiYoubi di ${esc(waAdminLabel())}. Nama bidang dan bab sudah terisi. Kamu tinggal menulis pertanyaanmu.</span></a></section>`; }
  const t = `Halo admin NichiYoubi, saya ingin mendapatkan PDF asli.\nBidang: ${m.pdf.bidang}\nBuku: ${m.pdf.buku}\nBab: ${m.pdf.bab}`;
  return `<section class="sec"><a class="pdfwa" href="${escUrl(waAdmin(t))}" target="_blank" rel="noopener"><span class="pdfwa-t">${ic('chat', 22)}<b>Minta PDF asli via WhatsApp</b></span><span class="pdfwa-d">Ketuk kotak ini untuk chat admin NichiYoubi di ${esc(waAdminLabel())}. Pesan sudah terisi nama bidang, buku, dan bab. Kamu tinggal menekan kirim.</span><span class="pdfwa-d">${m.pdf.link ? 'Admin mengirim tautan unduhan resmi dari penerbitnya. Gratis.' : 'PDF berbahasa Jepang dan gratis.'}</span></a></section>`; };
const foot = () => `${window.SARAN ? SARAN.strip() : ''}${donateStrip()}<footer class="foot">${esc(D.config.disclaimer)}<br>Informasi regulasi terakhir diperiksa ${fmtDate(D.config.lastChecked)} · Versi <span data-ver>${esc((window.UPD && UPD.version()) || D.config.version)}</span>${ADMIN_WA() ? `<br>Pertanyaan atau keluhan: <a href="${escUrl(waAdmin())}" target="_blank" rel="noopener">WhatsApp Admin ${esc(waAdminLabel())}</a>` : ''}</footer>`;
function head(o) {
  return `<header class="phead${o.prem ? ' prem' : ''}${o.art ? ' has-art' : ''}">${o.art || ''}${o.crumb ? `<div class="crumb">${o.crumb}</div>` : ''}<div class="term"><span class="k jp">${esc(o.jp)}</span>${o.kana ? `<span class="jp mute">${esc(o.kana)}</span>` : ''}<span class="mute rmj">${esc(o.romaji || '')}</span></div><h1 style="margin-top:6px">${esc(o.title)}</h1>${o.prem ? '<span class="pbadge big">★ Materi Premium · terbuka untukmu</span>' : ''}${o.sub ? String(o.sub).split('\n').map(x => `<p class="mute lead2">${x}</p>`).join('') : ''}</header>`;
}
function ring(pct, size = 132) {
  const r = 54, c = 2 * Math.PI * r;
  return `<div class="ring" style="width:${size}px;height:${size}px"><svg viewBox="0 0 132 132"><circle cx="66" cy="66" r="${r}" fill="none" stroke="#26324a" stroke-width="12"/><circle cx="66" cy="66" r="${r}" fill="none" stroke="#E5394F" stroke-width="12" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct / 100)}"/></svg><b>${pct}%</b></div>`;
}
function modRow(id) {
  const m = D.mods[id]; if (!m) return '';
  const s = Store.lesson(id), st = s ? s.status : 'open';
  if (m.locked) return `<li><a href="#mod-${id}"><span class="st lock">${ic('lock', 16)}</span><span class="lt"><b>${esc(m.title)}</b><br><span class="tiny jp">${esc(m.jp)}<span class="rmj"> · ${esc(m.romaji)}</span> · ${esc(m.estimate)}</span></span><span class="chip prem">${ic('lock', 12)}Premium</span></a></li>`;
  return `<li><a href="#mod-${id}"${m.premium ? ' class="premon"' : ''}><span class="st ${st}" style="--p:25%">${stIcon(st)}</span><span class="lt"><b>${esc(m.title)}</b>${m.premium ? ' <span class="pbadge">★ Premium</span>' : ''}<br><span class="tiny jp">${esc(m.jp)}<span class="rmj"> · ${esc(m.romaji)}</span> · ${esc(m.estimate)}</span></span><span class="chip ${st}">${st === 'done' ? 'Selesai' + (s.score != null ? ' · ' + esc(s.score) + '%' : '') : st === 'prog' ? 'Dibuka' : 'Belum'}</span></a></li>`;
}
const modList = ids => `<ul class="lessons">${ids.map(modRow).join('')}</ul>`;
/* materi tambahan sebuah level (mis. Bab 1–25 premium di Level 3 N5); tidak dihitung dalam progres level */
const bonusBlock = L => L && L.bonus && L.bonus.some(id => D.mods[id]) ? `<div class="card" style="margin-top:12px"><div class="row between"><h3>${esc(L.bonusTitle || 'Materi tambahan')}</h3>${L.bonus.some(locked) ? `<span class="chip prem">${ic('lock', 12)}Premium</span>` : ''}</div>${L.bonusNote ? para(L.bonusNote, 'tiny') : ''}${modList(L.bonus.filter(id => D.mods[id]))}</div>` : '';
/* JLPT N3 "Segera hadir": kartu tambahan setelah Level 4, bukan level bernomor. Isinya dari data/curriculum.json (soon: true).
   Tidak ada di levels.json, jadi tidak ikut hitungan modul, progres, evaluasi, atau syarat lanjut. Setelah materinya jadi: hapus "soon". */
const n3Soon = () => (D.curriculum.levels || []).find(c => c.id === 'L4' && c.soon);
const SOON = '<span class="chip prog">Segera hadir</span>';
const n3Rows = list => `<ul class="n3-list">${list.map(x => `<li><span class="st" aria-hidden="true">${ic('clock', 16)}</span><span><b>${esc(x.t)}</b><span class="tiny">${esc(x.p)}</span></span></li>`).join('')}</ul>`;
function checkList(items) {
  return `<ul class="check">${items.map(c => `<li><label><input type="checkbox" data-act="check" data-k="${c.key}" data-i="${c.i}" ${Store.check(c.key, c.i) ? 'checked' : ''}><span>${esc(c.t)}</span></label></li>`).join('')}</ul>`;
}
function pathPicker() {
  const p = S().path;
  return `<div class="pathpick">
    <button type="button" data-act="path" data-v="ikusei" class="${p === 'ikusei' ? 'on' : ''}"><span class="pk jp">育成就労</span><b>Jalur A · Ikusei Shuro</b><span class="tiny">Mulai dari A1, dilatih ±3 tahun di Jepang, lalu ke SSW 1. Berlaku mulai 1 April 2027.</span></button>
    <button type="button" data-act="path" data-v="ssw" class="${p === 'ssw' ? 'on' : ''}"><span class="pk jp">特定技能</span><b>Jalur B · Tokutei Ginou</b><span class="tiny">Bahasa A2 (N4/JFT-Basic) + ujian keterampilan, langsung bekerja sebagai SSW 1.</span></button>
  </div>`;
}
/* fold (halaman Bidang): daftar modul tertutup, baru terlihat tepat di bawah kotak bidang yang ditekan */
let trackOpen = null;
function trackPicker(fold) {
  const t = trackOf(), L = level('lv6');
  return `<div class="pathpick trackpick">${Object.entries(L.tracks).map(([k, v]) => { const op = fold && trackOpen === k; return `<button type="button" data-act="track" data-v="${k}"${fold ? ` data-fold="1" aria-expanded="${op}"` : ''} class="${t === k ? 'on' : ''}${op ? ' open' : ''}"><span class="pk jp">${esc(v.jp)}</span><b>${esc(v.title)}</b><span class="tiny">${v.modules.length} modul · ${Math.round(v.modules.filter(id => modState(id) === 'done').length / v.modules.length * 100)}% selesai</span></button>${op ? `<div class="card trackmods"><h3 class="jp">${esc(v.jp)} · ${esc(v.title)}</h3>${modList(v.modules)}</div>` : ''}`; }).join('')}</div>`;
}
const fieldSelect = () => `<label class="tiny" for="fieldSel" style="display:block;margin:14px 0 6px">Bidang pekerjaan yang diminati</label><select class="inp" id="fieldSel" data-act="fieldsel"><option value="">— Pilih bidang —</option>${D.fields.fields.map(f => `<option value="${f.id}" ${S().field === f.id ? 'selected' : ''}>${esc(f.id_name)} · ${esc(f.jp)}${f.ikusei ? '' : ' (hanya SSW)'}</option>`).join('')}</select>`;

/* ---------- soal ---------- */
function kanaPool(m) { return [...m.kanaRows, ...(m.kanaExtra || [])].flat().filter(Boolean).map(([k, r]) => [k, r.split(' ')[0]]); }
function kanaQuiz(m, n = 10) {
  const pool = kanaPool(m);
  return shuffle(pool).slice(0, n).map(([k, r], i) => {
    const wrong = shuffle(pool.filter(x => x[1] !== r)).slice(0, 3);
    return i % 2 === 0 ? { t: 'mc', q: `Bagaimana membaca 「${k}」?`, opts: [r, ...wrong.map(w => w[1])], a: 0, why: `${k} dibaca "${r}".` }
      : { t: 'mc', q: `Huruf ${m.script} untuk bunyi "${r}"?`, opts: [k, ...wrong.map(w => w[0])], a: 0, why: `"${r}" ditulis ${k}.` };
  });
}
/* Level 2 (Bahasa Jepang Dasar) dan Bab 1–25: semua teks Jepang diberi romaji otomatis (assets/js/romaji.js) */
const rrMod = (id, lv) => lv === 'lv2' || /^lv[24]-bab\d/.test(id || ''); /* romaji otomatis; modul npMod dikecualikan (lihat tidy) */
/* Semua modul setelah Hiragana dan Katakana (Level 2 sampai 8, Bab 1–50): tanpa romaji sama sekali (baris Romaji / Cara baca, romaji kecil di bawah huruf, romaji dalam kurung).
   Tulisan Jepang, furigana, arti, dan suara tetap. Romaji hanya tampil sampai modul Hiragana dan Katakana (KANA_MODS), di Kartu Huruf, dan di Level 1. */
const KANA_MODS = new Set(['l0-pengenalan', 'l0-hiragana', 'l0-katakana']);
const npMod = id => !KANA_MODS.has(id) && (['lv2', 'lv3', 'lv4', 'lv6', 'lv7', 'lv8'].includes(D.modLevel[id]) || /^lv[24]-bab\d/.test(id || ''));
function tidy(m) {
  if (!m || m._np || m.locked || !window.JR || !npMod(m.id)) return m;
  const b = JR.bare;
  ['title', 'goal'].forEach(k => { if (m[k]) m[k] = b(m[k]); });
  if (m.credit) m.credit = m.credit.replace(/\s*Romaji tampil otomatis dan bisa disembunyikan\./, '');
  if (m.sections) m.sections = m.sections.map(x => Object.assign({}, x, { h: b(x.h), p: JR.noLines(b(x.p)).replace('sembunyikan romaji setelah', 'sembunyikan furigana setelah'), np: 1 }));
  ['quiz', 'ex'].forEach(k => { if (m[k]) m[k] = m[k].map(q => Object.assign({}, q, { q: b(q.q), why: b(q.why), np: 1 }, q.opts ? { opts: q.opts.map(b) } : {})); });
  m._np = 1;
  return m;
}
/* kata contoh berkanji di dalam arti (modul Kanji N5) diberi furigana; datanya tidak diubah karena dipakai juga di Flashcard */
const ARTI_FURI = { '日曜日': 'にちようび', '月曜日': 'げつようび', '火曜日': 'かようび', '水曜日': 'すいようび', '木曜日': 'もくようび', '金曜日': 'きんようび', '土曜日': 'どようび', '大学': 'だいがく' };
const artiFuri = t => esc(t).replace(/[日月火水木金土]曜日|大学/g, w => `${w}[${ARTI_FURI[w]}]`).replace('インドネシア人', 'インドネシア人[じん]');
const isRR = id => rrMod(id, D.modLevel[id]) && !!window.JR;
const TJ = (id, s, o) => isRR(id) ? JR.annotate(s, o) : esc(s);
const TB = (id, s) => TJ(id, s, { below: true }); /* baris materi: romaji di bawah kalimat */
/* Penulisan materi per baris (Tujuan, Pola (1)(2)…, Catatan, Latihan mandiri) untuk Bab 1–25. */
const FMT_MODS = new Set(['lv2-bab01', 'lv2-bab06', 'lv2-bab11', 'lv2-bab16', 'lv2-bab21', 'lv4-bab26', 'lv4-bab31', 'lv4-bab36', 'lv4-bab41', 'lv4-bab46']);
const LBL = 'Tujuan|Pola \\d+|Pola|Catatan|Contoh|Latihan mandiri|Tugas praktik|Kosakata|Perhatikan|Tips|Soal \\d+|Pilihan|Jawaban|Cara baca|Romaji|Arti';
const SUB = /^(Pilihan|Jawaban|Cara baca|Romaji|Arti)$/;
/* baris Cara baca / Romaji / Arti: label di kolom selebar sama sehingga titik duanya lurus ke bawah */
const SL = (l, v) => `<p class="fs${/^Kalimat/.test(l) ? " fk" : ""}"><b>${l}</b><b>:</b><span>${v}</span></p>`;
function fmtSec(h) {
  const ks = /(^|\s)Cara baca:/.test(h); /* kartu contoh kalimat: baris kalimat Jepang juga diberi label */
  return h.split(new RegExp(`\\s*(?=(?:${LBL}):|\\(\\d+\\))`)).filter(x => x.trim()).reduce((a, x) => { const l = a[a.length - 1]; if (l && /^\(\d+\)\s*$/.test(l)) a[a.length - 1] = l + ' ' + x; else a.push(x); return a; }, []).map(x => {
    let m = x.match(/^\((\d+)\)\s*([\s\S]*)$/);
    if (m && ks) return SL(`Kalimat ${m[1]}`, m[2]);
    if (m) { const k = m[2].search(/\s=\s/); return `<p class="fi">(${m[1]}) ${k < 0 ? m[2] : m[2].slice(0, k) + ' =<br>' + m[2].slice(k).replace(/^\s=\s+/, '')}</p>`; }
    m = x.match(new RegExp(`^(${LBL}):\\s*([\\s\\S]*)$`));
    /* contoh kalimat: kanji, lalu cara baca (kana) di baris bawahnya, lalu romaji di baris bawahnya lagi */
    const rb = m && m[1] === 'Cara baca' && m[2].match(/^([\s\S]*?)\s*\(([^()]*[a-zāīūēō][^()]*)\)\s*$/);
    if (rb) return SL('Cara baca', rb[1]) + SL('Romaji', rb[2]);
    if (m && SUB.test(m[1])) return SL(m[1], m[2]);
    if (m) return m[1] === 'Pola' && !m[2].trim() ? `<p class="fl"><b>Pola:</b></p>` : `<p${/^(Soal|Pola \d)/.test(m[1]) ? ' class="fq"' : ''}><b>${m[1]}:</b> ${m[2]}</p>`;
    return `<p>${x}</p>`;
  }).join('');
}
/* Modul premium lain: satu kalimat atau satu butir per baris, label di awal baris ditebalkan, daftar 1) 2) dan daftar "·" per baris. Teks di dalam (…) dan 「…」 tidak dipotong. */
function fmtLines(t) {
  const out = []; let cur = '', d = 0;
  const cut = () => { if (cur.trim()) out.push(cur.trim()); cur = ''; };
  const nextOk = i => /[A-Z0-9「\u3040-\u30ff\u4e00-\u9fff]/.test(t.charAt(i));
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (d === 0 && /\d/.test(c) && /\s/.test(t.charAt(i - 1) || ' ') && /^\d{1,2}\)\s/.test(t.slice(i))) cut();
    cur += c;
    if (c === '(' || c === '「') d++;
    else if ((c === ')' || c === '」') && d > 0) { d--; if (c === '」' && d === 0 && t.charAt(i + 1) === ' ' && /[A-Z]/.test(t.charAt(i + 2))) cut(); }
    else if (d === 0 && c === '。' && t.charAt(i + 1) !== '」') cut();
    else if (d === 0 && /[.!?]/.test(c) && t.charAt(i + 1) === ' ' && nextOk(i + 2) && !/(^|\s)(mis|dll|dsb|No)\.$/.test(cur)) cut();
  }
  cut();
  return out.flatMap(l => l.includes(' · ') ? l.split(' · ').map(x => '• ' + x) : [l]).map(l => {
    if (l.startsWith('• ')) return `<p class="fi">${l}</p>`;
    const m = l.match(/^([^:。「(]{1,32}):\s+([\s\S]*)$/);
    return m ? `<p><b>${m[1]}:</b> ${m[2]}</p>` : `<p>${l}</p>`;
  }).join('');
}
/* kartu contoh soal ("Soal 1:") dan contoh kalimat ("Cara baca:") sudah menulis romaji sendiri, jadi tidak diberi romaji otomatis */
/* materi gratis yang ditulis per baris (ada baris baru): "- " butir, "1) " nomor, dua spasi = keterangan di bawah butir, "Label:" ditebalkan */
function lineBody(id, p) {
  return '<div class="rc">' + String(p).split('\n').filter(l => l.trim()).map(l => {
    let m = l.match(/^ {2,}(\S[\s\S]*)$/); if (m) return `<p class="fd">${TB(id, m[1])}</p>`;
    m = l.match(/^- ([\s\S]*)$/); if (m) return `<p class="fb"><span>•</span><span>${TB(id, m[1])}</span></p>`;
    m = l.match(/^(\d{1,2}\))\s+([\s\S]*)$/); if (m) return `<p class="fb"><span>${m[1]}</span><span>${TB(id, m[2])}</span></p>`;
    m = l.match(/^([A-Za-z ]{2,20}):\s+([\s\S]*)$/); if (m) return `<p><b>${esc(m[1])}:</b> ${TB(id, m[2])}</p>`;
    return `<p>${TB(id, l)}</p>`;
  }).join('') + '</div>';
}
const secBody0 = (id, p) => FMT_MODS.has(id) ? `<div class="mute jp-mix fmt">${fmtSec(/(^|\s)(Soal 1|Cara baca):/.test(p) ? esc(p) : TJ(id, p))}</div>` : D.mods[id] && D.mods[id].premium ? `<div class="mute jp-mix fmt">${fmtLines(TJ(id, p))}</div>` : `<p class="mute jp-mix">${TJ(id, p)}</p>`;
/* teks yang sudah ditulis per baris (ada baris baru) memakai rich(); semua jalur diberi furigana dari tanda 漢字[かな] */
const secBody = (id, p) => /\n/.test(p || '') ? `<div class="mute jp-mix fmt">${rich(p, s => TB(id, s), id === 'np' || npMod(id))}</div>` : rb(secBody0(id, p));
const goalBody = (id, g) => rb(FMT_MODS.has(id) ? esc(g).split(/\s*(?=Bab \d+:)/).filter(Boolean).join('<br>') : esc(g));
const rrq = (m, list) => isRR(m.id) ? list.map(q => q.np ? q : Object.assign({}, q, { rr: true })) : list;
const modQs = m => m.locked ? [] : tidy(m) && rrq(m, [...(m.quiz || []).map(q => Object.assign({ t: 'mc' }, q)), ...(m.ex || []), ...(m.kanaRows ? kanaQuiz(m, m.randomCount || (m.quiz ? 5 : 10)) : [])]);
function levelPool(L) {
  if (L.branches) return S().path ? L.branches[S().path].eval.slice() : [];
  return levelMods(L).flatMap(id => D.mods[id] ? modQs(D.mods[id]) : []);
}
/* ---------- bank soal Exam Center ----------
   Sumber: soal modul yang terbuka + soal buatan otomatis dari kosakata/kalimat modul dan dek flashcard
   + data/bank.json (percakapan orisinal). Jumlah yang tampil selalu jumlah soal yang benar-benar ada. */
const trkOf = id => { const L = level('lv6'); if (!L || !L.tracks) return ''; const e = Object.entries(L.tracks).find(([, t]) => t.modules.includes(id)); return e ? e[0] : (D.mods[id] && D.mods[id].track) || ''; };
const cleanArti = a => String(a || '').split(' — ')[0].replace(/\s*\([^)]*\)\s*$/, '').replace(/[.。]$/, '').trim();
const NO_GEN = new Set(['l0-tulisan']);
/* pilihan pengecoh yang mirip: ubah tanda tenten, panjang vokal, atau っ (contoh かいしゃ → がいしゃ, かいじゃ, かしゃ) */
const DAK = { か: 'が', き: 'ぎ', く: 'ぐ', け: 'げ', こ: 'ご', さ: 'ざ', し: 'じ', す: 'ず', せ: 'ぜ', そ: 'ぞ', た: 'だ', ち: 'ぢ', つ: 'づ', て: 'で', と: 'ど', は: 'ば', ひ: 'び', ふ: 'ぶ', へ: 'べ', ほ: 'ぼ' };
const UNDAK = Object.fromEntries(Object.entries(DAK).map(([a, b]) => [b, a]));
function kanaNear(k) {
  const stemEnd = /ます$|ました$|ません$/.test(k) ? k.search(/ま(す|した|せん)$/) : k.length, out = new Set();
  for (let i = 0; i < stemEnd; i++) {
    const c = k[i], sw = DAK[c] || UNDAK[c];
    if (sw && sw !== 'ぢ' && sw !== 'づ') out.add(k.slice(0, i) + sw + k.slice(i + 1));
    if (c === 'う' && i > 0) out.add(k.slice(0, i) + k.slice(i + 1));
    if (c === 'っ') out.add(k.slice(0, i) + k.slice(i + 1));
    if (/[ょゅ]/.test(c)) out.add(k.slice(0, i + 1) + 'う' + k.slice(i + 1));
  }
  if (stemEnd > 1 && /[かきくけこさしすせそたちつてとぱぴぷぺぽ]/.test(k[1]) && k[0] !== 'っ' && !/っ/.test(k)) out.add(k[0] + 'っ' + k.slice(1));
  out.delete(k); return [...out];
}
const dot = x => /[.?!。？！]$/.test(x) ? x : x + '.';
const FUNC_CHUNK = /^(ください|です|います|します|あります|ます)[。？！]?$/;
function genFrom(items, lv, trk, mod, pools) {
  const out = [], JP = /[ぁ-ヿ一-鿿]/, KJ = /[々一-鿿]/;
  const pick = (arr, ans, n = 3) => shuffle(arr.filter(x => x && x !== ans)).filter((x, i, a) => a.indexOf(x) === i).slice(0, n);
  const mk = (q, ans, wrong, extra) => wrong.length < 3 ? null : Object.assign({ t: 'mc', q, opts: [ans, ...wrong], a: 0, lv, trk, mod, gen: true }, extra);
  items.forEach(it => {
    const arti = cleanArti(it.arti); if (!it.jp || !arti || arti.length > 45 || !JP.test(it.jp) || /\//.test(it.jp)) return;
    const sent = / /.test(it.jp.trim()) || /。$/.test(it.jp);
    const P = sent ? pools.sent : pools.word;
    const q1 = mk(`Apa arti 「${it.jp}」?`, arti, pick(P.map(x => x.arti), arti), { why: `${it.jp} (${it.romaji || ''}) = ${dot(arti)}` });
    if (q1) out.push(q1);
    if (!sent) {
      const q2 = mk(`Bahasa Jepang untuk "${arti}" adalah…`, it.jp, pick(P.filter(x => x.arti !== arti).map(x => x.jp), it.jp), { why: `${arti} = ${it.jp} (${it.romaji || ''}).` });
      if (q2) out.push(q2);
      if (KJ.test(it.jp) && it.kana && it.kana !== it.jp && !/[々一-鿿]/.test(it.kana)) {
        const near = kanaNear(it.kana), sim = pools.kanji.map(x => x.kana).filter(k => k !== it.kana && Math.abs(k.length - it.kana.length) <= 1);
        const q3 = mk(`Cara baca 「${it.jp}」`, it.kana, [...pick(near, it.kana), ...pick(sim, it.kana)].filter((x, i, a) => a.indexOf(x) === i).slice(0, 3), { t: 'kanji', why: `${it.jp} = ${it.kana} (${it.romaji || ''}), artinya ${dot(arti)}` });
        if (q3) out.push(q3);
      }
    }
  });
  /* kalimat contoh → melengkapi & susun kalimat */
  const sents = [];
  items.forEach(it => { const arti = cleanArti(it.arti); if (it.ex && it.ex.jp) sents.push({ jp: it.ex.jp, arti: cleanArti(it.ex.arti) }); else if (it.jp && / /.test(it.jp.trim()) && arti) sents.push({ jp: it.jp, arti }); });
  sents.forEach(se => {
    const ch = se.jp.trim().split(/ +/); if (ch.length < 2) return;
    let bi = ch.length - 1; if (FUNC_CHUNK.test(ch[bi]) && bi > 0) bi--;
    const tail = ch[bi].replace(/[。？！]$/, ''), end = ch[bi].slice(tail.length);
    if (tail.length < 2) return;
    const cand = pools.tails.filter(t => t !== tail && t.length >= 2 && !FUNC_CHUNK.test(t));
    const wrong = shuffle(cand.filter(t => t.slice(-2) === tail.slice(-2))).filter((x, i, a) => a.indexOf(x) === i).slice(0, 3);
    const wrong2 = wrong.length < 3 ? [...wrong, ...shuffle(cand.filter(t => !wrong.includes(t) && t.slice(-1) === tail.slice(-1))).filter((x, i, a) => a.indexOf(x) === i).slice(0, 3 - wrong.length)] : wrong;
    const qtxt = [...ch.slice(0, bi), '＿＿' + end, ...ch.slice(bi + 1)].join(' ');
    if (wrong2.length === 3) out.push({ t: 'fill', q: `${qtxt} (${se.arti})`, opts: [tail, ...wrong2], a: 0, lv, trk, mod, gen: true, why: `${se.jp} = ${dot(se.arti)}` });
    if (ch.length >= 3 && ch.length <= 7) out.push({ t: 'order', q: `Susun: "${se.arti}"`, tiles: ch, lv, trk, mod, gen: true, why: `${se.jp} = ${dot(se.arti)}` });
  });
  return out;
}
let BANK = null;
function bankPool() {
  if (BANK && BANK.key === bankKey()) return BANK.list;
  const out = [], groups = [];
  D.levels.levels.forEach(L => {
    const ids = [...L.modules, ...(L.bonus || []), ...(L.tracks ? Object.values(L.tracks).flatMap(t => t.modules) : [])];
    ids.forEach(id => { const m = D.mods[id]; if (!m || m.locked) return; const trk = trkOf(id);
      tidy(m); [...(m.quiz || []).map(q => Object.assign({ t: 'mc' }, q)), ...(m.ex || [])].forEach(q => out.push(Object.assign({ lv: L.id, mod: id, trk }, q, rrMod(id, L.id) && !q.np ? { rr: true } : {})));
      if (m.items && !NO_GEN.has(id)) groups.push([L.id, trk, id, m.items]); });
  });
  (D.decks || []).forEach(d => groups.push([d.level, d.track || '', d.id, d.items]));
  const all = groups.flatMap(g => g[3]).filter(it => it.jp && cleanArti(it.arti));
  const tailsOf = list => list.flatMap(it => [it.ex && it.ex.jp, / /.test(String(it.jp).trim()) ? it.jp : ''].filter(Boolean)).flatMap(j => { const c = j.trim().split(/ +/); return c.slice(1).map(x => x.replace(/[。？！]$/, '')); });
  const byLv = {};
  groups.forEach(([lv, trk, id, items]) => { const k = lv + '|' + trk; (byLv[k] = byLv[k] || []).push(...items); });
  groups.forEach(([lv, trk, id, items]) => {
    const own = byLv[lv + '|' + trk], src = own.length >= 8 ? own : all;
    const isSent = x => / /.test(String(x.jp).trim()) || /。$/.test(x.jp);
    const pools = { word: src.filter(x => !isSent(x)), sent: src.filter(isSent), kanji: src.filter(x => /[々一-鿿]/.test(x.jp) && x.kana && !/[々一-鿿 ]/.test(x.kana)), tails: tailsOf(all) };
    if (pools.word.length < 4) pools.word = all.filter(x => !isSent(x));
    if (pools.sent.length < 4) pools.sent = all.filter(isSent);
    if (pools.kanji.length < 4) pools.kanji = all.filter(x => /[々一-鿿]/.test(x.jp) && x.kana && !/[々一-鿿 ]/.test(x.kana));
    genFrom(items, lv, trk, id, pools).forEach(q => out.push(lv === 'lv2' && !/^lv2-bab(06|11|16|21)$/.test(id) ? Object.assign(q, { rr: true }) : q));
  });
  (D.bank || []).forEach(q => out.push(Object.assign({ mod: '' }, q, q.lv === 'lv2' ? { rr: true } : {})));
  BANK = { key: bankKey(), list: out };
  return out;
}
const bankKey = () => Object.keys(D.mods).filter(k => !D.mods[k].locked).length + '|' + (D.decks || []).length + '|' + (D.bank || []).length;


/* ---------- urutan menulis (書き順) — data KanjiVG, CC BY-SA 3.0 ---------- */
function strokeSVG(ch, script, o = {}) {
  const g = D.strokes && D.strokes[script] && D.strokes[script][ch]; if (!g) return '';
  const nums = o.nums === false ? '' : g.n.map(([x, y], i) => `<text x="${x}" y="${y}" class="snum">${i + 1}</text>`).join('');
  return `<svg viewBox="0 0 109 109" class="ssvg" aria-label="${esc(ch)}, ${g.p.length} goresan" role="img">${o.guide ? '<path class="sguide" d="M54.5 4v101M4 54.5h101"/>' : ''}<g class="spaths">${g.p.map((d, i) => `<path d="${d}" data-i="${i}"${o.marker ? ' marker-end="url(#sarr)"' : ''}/>`).join('')}</g><g class="snums">${nums}</g>${o.marker ? '<defs><marker id="sarr" viewBox="0 0 10 10" refX="5" refY="5" markerUnits="userSpaceOnUse" markerWidth="9" markerHeight="9" orient="auto"><path d="M0 0L10 5L0 10z" fill="#E5394F"/></marker></defs>' : ''}</svg>`;
}
function strokeSection(m, id) {
  const sc = m.script, list = [...m.kanaRows, ...(m.kanaExtra || [])].flat();
  return `<section class="sec"><h2>Urutan menulis <span class="jp mute" style="font-weight:400">書き順</span></h2><p class="tiny" style="margin-bottom:10px">Angka merah = urutan goresan, ditulis di dekat titik awal goresan. Ketuk huruf untuk melihat animasi arah menulis, langkah per goresan, dan papan latihan menulis dengan jari.</p>
  <div class="kgrid sgrid">${list.map(c => c ? `<button type="button" data-act="stroke" data-ch="${esc(c[0])}" data-s="${sc}" data-m="${id}" aria-label="Urutan menulis ${esc(c[0])} (${esc(c[1])})">${strokeSVG(c[0], sc)}<small>${esc(c[1])}</small></button>` : '<span></span>').join('')}</div>
  <p class="tiny" style="margin-top:8px">Data urutan goresan: <a href="https://kanjivg.tagaini.net" target="_blank" rel="noopener">KanjiVG</a> © Ulrich Apel, lisensi <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a>.</p></section>`;
}
const SV = { list: [], i: 0, k: 0, script: '', timers: [], trace: false };
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function svList(mid) { const m = D.mods[mid]; return [...m.kanaRows, ...(m.kanaExtra || [])].flat().filter(Boolean); }
function svOpen(ch, script, mid) { SV.list = svList(mid); SV.i = SV.list.findIndex(c => c[0] === ch); SV.script = script; SV.trace = false; svDraw(); svPlay(); }
function svClear() { SV.timers.forEach(clearTimeout); SV.timers = []; }
function svDraw() {
  svClear();
  const [ch, ro] = SV.list[SV.i], n = D.strokes[SV.script][ch].p.length; SV.k = n;
  let o = $('#sv'); if (!o) { o = document.createElement('div'); o.id = 'sv'; o.className = 'overlay'; document.body.appendChild(o); }
  o.innerHTML = `<div class="card svbox" role="dialog" aria-modal="true" aria-label="Urutan menulis ${esc(ch)}">
    <div class="row between"><div><span class="jp" style="font-size:28px">${esc(ch)}</span> <span class="mute">${esc(ro)}</span> · <span class="tiny">${n} goresan</span></div><button class="btn ghost sm" data-act="svclose" aria-label="Tutup">✕</button></div>
    <div class="svstage ${SV.trace ? 'tracing' : ''}">${strokeSVG(ch, SV.script, { guide: true, marker: true })}<canvas id="svcv" ${SV.trace ? '' : 'hidden'}></canvas></div>
    <p class="small" id="svinfo" style="text-align:center;margin:8px 0">&nbsp;</p>
    <div class="row" style="justify-content:center"><button class="btn sm" data-act="svstep" data-v="-1" aria-label="Goresan sebelumnya">◀</button><button class="btn pri sm" data-act="svplay">${ic('play', 14)}Putar</button><button class="btn sm" data-act="svstep" data-v="1" aria-label="Goresan berikutnya">▶</button><button class="btn sm" data-act="say" data-t="${esc(ch)}" aria-label="Dengarkan">${ic('sound', 14)}</button></div>
    <div class="row" style="justify-content:center;margin-top:8px"><button class="btn ghost sm" data-act="svtrace">${SV.trace ? 'Selesai latihan' : '✍ Coba tulis'}</button>${SV.trace ? '<button class="btn ghost sm" data-act="svwipe">Hapus coretan</button>' : ''}</div>
    <div class="row between" style="margin-top:12px"><button class="btn ghost sm" data-act="svch" data-v="-1">← Huruf sebelumnya</button><button class="btn ghost sm" data-act="svch" data-v="1">Huruf berikutnya →</button></div></div>`;
  if (SV.trace) svCanvas();
}
function svShow(k, animate) {
  svClear(); SV.k = k;
  const ps = [...document.querySelectorAll('#sv .spaths path')], ns = [...document.querySelectorAll('#sv .snum')], n = ps.length;
  ps.forEach((p, i) => { p.classList.toggle('cur', i === k - 1 && k < n + 1 && !animate); p.classList.toggle('todo', i >= k); p.style.transition = 'none'; p.style.strokeDasharray = ''; p.style.strokeDashoffset = ''; p.setAttribute('marker-end', i === k - 1 && !animate ? 'url(#sarr)' : ''); });
  ns.forEach((t, i) => t.classList.toggle('todo', i >= k));
  const info = $('#svinfo'); if (info) info.textContent = k >= n ? `Semua ${n} goresan` : k === 0 ? 'Mulai dari goresan 1' : `Goresan ${k} dari ${n}`;
}
function svPlay() {
  const ps = [...document.querySelectorAll('#sv .spaths path')]; if (!ps.length) return;
  if (reduceMotion()) { svShow(ps.length); return; }
  svShow(0, true); let t = 150;
  ps.forEach((p, i) => {
    const len = p.getTotalLength(), dur = Math.max(350, len * 9);
    SV.timers.push(setTimeout(() => {
      p.classList.remove('todo'); p.classList.add('cur'); p.style.transition = 'none'; p.style.strokeDasharray = len; p.style.strokeDashoffset = len;
      p.getBoundingClientRect();
      p.style.transition = `stroke-dashoffset ${dur}ms ease-in-out`; p.style.strokeDashoffset = 0;
      const nt = document.querySelectorAll('#sv .snum')[i]; if (nt) nt.classList.remove('todo');
      const info = $('#svinfo'); if (info) info.textContent = `Goresan ${i + 1} dari ${ps.length}`;
    }, t));
    SV.timers.push(setTimeout(() => p.classList.remove('cur'), t + dur));
    t += dur + 250;
  });
  SV.timers.push(setTimeout(() => svShow(ps.length), t));
}
function svCanvas() {
  const cv = $('#svcv'); if (!cv) return; const r = cv.getBoundingClientRect(), dpr = devicePixelRatio || 1;
  cv.width = r.width * dpr; cv.height = r.height * dpr; const c = cv.getContext('2d'); c.scale(dpr, dpr);
  c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = Math.max(6, r.width / 28); c.strokeStyle = '#3d8bfd';
  let down = false;
  const pt = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  cv.onpointerdown = e => { down = true; cv.setPointerCapture(e.pointerId); const [x, y] = pt(e); c.beginPath(); c.moveTo(x, y); c.lineTo(x + .01, y); c.stroke(); };
  cv.onpointermove = e => { if (!down) return; const [x, y] = pt(e); c.lineTo(x, y); c.stroke(); };
  cv.onpointerup = cv.onpointercancel = () => { down = false; };
}


/* ---------- daftar halaman ---------- */
const V = {};

/* ---------- flashcard ---------- */
const FC = { id: '', order: [], i: 0, flip: false, rev: false, only: false };
const fcKnown = (id, i) => Store.check('fc-' + id, i);
function fcDecks() {
  const out = [];
  D.levels.levels.forEach(L => {
    const groups = L.tracks ? Object.entries(L.tracks).map(([k, t]) => [`Level ${L.no} · ${t.title}`, t.modules]) : [[`Level ${L.no} · ${L.title}`, L.modules]];
    if (L.bonus) groups.push([`Level ${L.no} · ${L.bonusTitle || 'Materi tambahan'}`, L.bonus]);
    groups.forEach(([name, ids]) => { const ms = ids.map(id => D.mods[id]).filter(m => m && (m.locked ? (m.counts && m.counts.items) : (m.items && m.items.length))); if (ms.length) out.push([name, ms]); });
    /* dek tambahan (data/flashcards.json) untuk level/bidang ini */
    const extra = (D.decks || []).filter(d => d.level === L.id);
    if (extra.length) out.push([`Level ${L.no} · Kartu tambahan`, extra]);
  });
  return out;
}
V.flashcard = () => `${head({ jp: '単語カード', kana: 'たんごカード', romaji: 'tango kādo', title: 'Flashcard Kotoba', art: `<span class="mkh">${MK.kimg('miya-seragam-sekolah')}</span>`, sub: 'Hafalkan kosakata setiap modul. Ketuk kartu untuk melihat arti dan cara baca, geser ke kanan kalau sudah hafal, ke kiri kalau belum. Kata yang sulit muncul lebih sering.' })}
  <a class="card ks-link" href="#kartu-huruf"><b>Mau hafal huruf hiragana dan katakana?</b><span class="small mute">Buka Kartu Huruf: latihan huruf dengan pengulangan berjarak.</span></a>
  ${fcDecks().map(([name, ms]) => `<section class="sec"><h2 class="h20">${esc(name)}</h2><div class="fcdecks">${ms.map(m => { const n = m.locked ? m.counts.items : m.items.length, k = m.locked ? 0 : m.items.filter((_, i) => { const c = Store.srsCard('w-' + m.id + '-' + i); return (c && c.i >= 1) || fcKnown(m.id, i); }).length;
    return `<a class="card fcdeck ksdeck ${m.locked ? 'lockd' : ''}" href="#fc-${m.id}"><b>${esc(m.title.split(': ')[1] || m.title)}</b><span class="jp tiny">${esc(m.jp)}</span><span class="row" style="gap:6px;margin-top:6px">${m.locked ? `<span class="chip prem">${ic('lock', 12)}Premium</span><span class="chip">${n} kartu</span>` : `<span class="chip ${k === n ? 'done' : k ? 'prog' : ''}">${k}/${n} dipelajari</span>`}</span>${m.locked ? '' : bar(Math.round(k / n * 100))}</a>`; }).join('')}</div></section>`).join('')}${foot()}`;
function fcStart(id, only) {
  const m = D.mods[id]; FC.id = id; FC.only = !!only; FC.flip = false; FC.i = 0;
  const idx = m.items.map((_, i) => i).filter(i => !only || !fcKnown(id, i));
  FC.order = shuffle(idx.length ? idx : m.items.map((_, i) => i));
}
function fcCard() {
  const m = D.mods[FC.id], n = m.items.length, known = m.items.filter((_, i) => fcKnown(FC.id, i)).length;
  if (FC.i >= FC.order.length) return `<div class="card fcdone"><div class="score">${known}/${n}</div><p>${known === n ? 'Semua kartu sudah hafal. お疲れ様でした！' : `Putaran selesai. Masih ${n - known} kartu belum hafal.`}</p><div class="row" style="justify-content:center">${known < n ? '<button class="btn pri" data-act="fcagain" data-v="1">Ulangi yang belum hafal</button>' : ''}<button class="btn" data-act="fcagain" data-v="0">Ulangi semua (acak)</button><a class="btn ghost" href="${m.deck ? '#flashcard' : '#mod-' + FC.id}">${m.deck ? 'Kembali ke daftar dek' : 'Kembali ke modul'}</a></div></div>`;
  const it = m.items[FC.order[FC.i]], k = fcKnown(FC.id, FC.order[FC.i]);
  const jpFace = `<div class="fcjp jp">${esc(it.jp)}</div>`;
  const idFace = `<div class="fcid">${esc(it.arti)}</div>`;
  const back = `<div class="fcjp jp sm">${it.furi ? furi(it.furi) : esc(it.jp)}</div>${it.kana !== it.jp ? `<div class="jp mute">${esc(it.kana)}</div>` : ''}<div class="mute rmj">${esc(it.romaji)} · ${esc(it.baca)}</div><div class="fcid" style="margin-top:8px">${esc(it.arti)}</div>${it.ex ? `<div class="fcex"><div class="jp">${furi(it.ex.furi)}</div><div class="tiny mute rmj">${esc(it.ex.romaji)}</div><div class="tiny">${esc(it.ex.arti)}</div></div>` : ''}`;
  return `<div class="fcmeta tiny"><span>Kartu ${FC.i + 1} dari ${FC.order.length}${FC.only ? ' (yang belum hafal)' : ''}</span><span>${known}/${n} hafal</span></div>${bar(Math.round(FC.i / FC.order.length * 100))}
    <button type="button" class="fc ${FC.flip ? 'flipped' : ''}" data-act="fcflip" aria-label="Balik kartu">${MK.wordArt(m, it)}${FC.flip ? back : (FC.rev ? idFace : jpFace)}<span class="fchint tiny">${FC.flip ? (k ? 'Sudah ditandai hafal' : '') : 'Ketuk untuk melihat jawaban'}</span></button>
    <div class="row fcbtns"><button class="btn" data-act="fcmark" data-v="0">✗ Belum hafal</button><button class="btn" data-act="say" data-t="${esc(String(it.kana).split(' / ')[0])}" aria-label="Dengarkan">${ic('sound', 16)}</button><button class="btn pri" data-act="fcmark" data-v="1">✓ Sudah hafal</button></div>`;
}
V.fc = id => {
  const m = D.mods[id]; if (!m) return V.notfound();
  if (m.locked) return paywall(m);
  if (!m.items || !m.items.length) return V.notfound();
  /* Flashcard Kotoba memakai konsep Kartu Huruf: kartu bertumpuk, ketuk untuk jawaban, geser kanan hafal, kiri belum */
  const dk = { id: 'fc-' + id, mod: id, word: true, t: m.title.split(': ')[1] || m.title };
  if (KS.deck !== dk.id || !KS.q.length) ksStart(dk);
  Store.markStudy(); const cfg = Store.srsCfg();
  return `${head({ crumb: m.deck ? `<a href="#flashcard">Flashcard</a>` : `<a href="#flashcard">Flashcard</a> / <a href="#mod-${id}">${esc(m.title)}</a>`, jp: m.jp, kana: m.kana, romaji: m.romaji, title: 'Flashcard · ' + dk.t, art: MK.headArt(m) })}
  <div class="row" style="margin:12px 0 4px"><button class="btn ghost sm" data-act="ksdir" data-v="${cfg.dir === 'rj' ? 'jr' : 'rj'}">${cfg.dir === 'rj' ? 'Depan: Bahasa Indonesia' : 'Depan: Bahasa Jepang'}</button><button class="btn ghost sm" data-act="ksreset">${KS.arm ? 'Ketuk lagi untuk reset' : 'Reset dek ini'}</button></div>
  <p class="tiny" style="margin-bottom:10px">Ketuk = lihat jawaban · geser kanan = hafal · geser kiri = belum</p>
  <div id="ksbox">${ksBox()}</div>${foot()}`;
};
function fcRedraw() { const b = $('#fcbox'); if (b) { b.innerHTML = fcCard(); applySettings(); } }

/* ---------- Kartu Huruf: pengulangan berjarak (mirip Anki) untuk hiragana & katakana ----------
   Tiap kartu punya interval (hari) dan kemudahan. Setelah jawaban dibuka, pengguna menilai dirinya:
   Lagi (ulang di sesi ini), Sulit, Bisa, Mudah. Huruf yang sulit muncul lebih sering, yang hafal makin jarang. */
const KS_DECKS = [
  { id: 'h1', mod: 'l0-hiragana', part: 'kanaRows', t: 'Hiragana dasar', s: 'あ い う え お …' },
  { id: 'h2', mod: 'l0-hiragana', part: 'kanaExtra', t: 'Hiragana tenten & maru', s: 'が ざ だ ば ぱ …' },
  { id: 'h3', mod: 'l0-hiragana', part: 'kanaYoon', t: 'Hiragana gabungan', s: 'きゃ しゅ ちょ …' },
  { id: 'k1', mod: 'l0-katakana', part: 'kanaRows', t: 'Katakana dasar', s: 'ア イ ウ エ オ …' },
  { id: 'k2', mod: 'l0-katakana', part: 'kanaExtra', t: 'Katakana tenten & maru', s: 'ガ ザ ダ バ パ …' },
  { id: 'k3', mod: 'l0-katakana', part: 'kanaYoon', t: 'Katakana gabungan', s: 'キャ シュ チョ …' }
];
const ksDeck = id => KS_DECKS.find(d => d.id === id);
const ksArt = dk => dk.id[0] === 'k' ? 'miya-harajuku' : 'miya-seragam-sekolah';
const ksLocked = dk => { const m = D.mods[dk.mod]; return !m || !!m.locked; };
const ksHex = s => [...s].map(c => c.codePointAt(0).toString(16)).join('-');
const ksKata = s => s.replace(/[\u3041-\u3096]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
function ksCards(dk) {
  if (ksLocked(dk)) return [];
  if (dk.word) return (D.mods[dk.mod].items || []).map((it, i) => ({ id: 'w-' + dk.mod + '-' + i, k: it.jp, r: it.romaji, it }));
  const own = D.mods[dk.mod], hira = D.mods['l0-hiragana'];
  /* katakana premium yang tidak membawa tabelnya sendiri: dibentuk dari tabel hiragana */
  const src = own && own[dk.part] ? own : hira, conv = src === hira && dk.id[0] === 'k' ? ksKata : (s => s);
  if (!src || !src[dk.part]) return [];
  const rows = dk.part === 'kanaYoon' ? src[dk.part] : src[dk.part].flat();
  return rows.filter(c => c && c[0]).map(c => { const k = conv(c[0]); return { id: dk.id[0] + '-' + ksHex(k), k, r: c[1] }; });
}
function ksStats(dk) {
  const cs = ksCards(dk), t = Store.dayNo(); let fresh = 0, due = 0, seen = 0, mature = 0;
  cs.forEach(c => { const s = Store.srsCard(c.id); if (!s) fresh++; else { if (s.u <= t) due++; if (s.i >= 1) seen++; if (s.i >= 21) mature++; } });
  return { n: cs.length, fresh, due, seen, mature, newLeft: Math.min(fresh, Math.max(0, Store.srsCfg().n - Store.srsNewToday())) };
}
/* jadwal berikutnya untuk jawaban a (0 Lagi, 1 Sulit, 2 Bisa, 3 Mudah) */
function ksNext(c, a) {
  const e0 = c ? c.e : 250, i0 = c ? c.i : 0, r0 = c ? c.r : 0, l0 = c ? c.l : 0;
  if (!c || c.i === 0) {
    if (a < 2) return { re: a === 0 ? 3 : 6, c: { i: 0, e: e0, u: 0, r: r0, l: l0 } };
    return { c: { i: a === 2 ? 1 : (l0 ? 2 : 4), e: e0, u: 0, r: r0 + 1, l: l0 } };
  }
  if (a === 0) return { re: 3, c: { i: 0, e: Math.max(130, e0 - 20), u: 0, r: r0 + 1, l: l0 + 1 } };
  if (a === 1) return { c: { i: Math.max(i0 + 1, Math.round(i0 * 1.2)), e: Math.max(130, e0 - 15), u: 0, r: r0 + 1, l: l0 } };
  if (a === 2) return { c: { i: Math.max(i0 + 1, Math.round(i0 * e0 / 100)), e: e0, u: 0, r: r0 + 1, l: l0 } };
  return { c: { i: Math.max(i0 + 2, Math.round(i0 * e0 / 100 * 1.3)), e: Math.min(500, e0 + 15), u: 0, r: r0 + 1, l: l0 } };
}
const ksLbl = r => r.re ? (r.re === 3 ? 'ulang segera' : 'ulang nanti') : r.c.i < 30 ? `${r.c.i} hari` : r.c.i < 365 ? `${Math.round(r.c.i / 30)} bulan` : `${(r.c.i / 365).toFixed(1).replace('.', ',')} tahun`;
const KS = { deck: '', q: [], fresh: new Set(), flip: false, cnt: [0, 0, 0, 0], arm: false };
function ksStart(dk, extra) {
  const cs = ksCards(dk), t = Store.dayNo();
  /* tanda "Sudah hafal" dari flashcard lama dibawa jadi kartu ulangan */
  if (dk.word) cs.forEach((c, i) => { if (!Store.srsCard(c.id) && fcKnown(dk.mod, i)) Store.srsSet(c.id, { i: 1, e: 250, u: t, r: 1, l: 0 }); });
  const due = shuffle(cs.filter(c => { const s = Store.srsCard(c.id); return s && s.u <= t; }));
  const take = extra ? extra : dk.word ? cs.length : Math.max(0, Store.srsCfg().n - Store.srsNewToday());
  const fresh = cs.filter(c => !Store.srsCard(c.id)).slice(0, take);
  KS.deck = dk.id; KS.dk = dk; KS.q = due.concat(fresh); KS.fresh = new Set(fresh.map(c => c.id)); KS.flip = false; KS.arm = false;
  if (!extra) KS.cnt = [0, 0, 0, 0];
}
function ksBox() {
  const dk = KS.dk || ksDeck(KS.deck), c = KS.q[0], st = ksStats(dk), W = !!dk.word, it = c && c.it;
  if (!c) {
    const tot = KS.cnt.reduce((a, b) => a + b, 0), t = Store.dayNo();
    const tomorrow = ksCards(dk).filter(x => { const s = Store.srsCard(x.id); return s && s.u <= t + 1; }).length;
    return `<div class="card fcdone ksdone">
      <p class="jp" style="font-size:20px;margin:6px 0 2px">${tot ? 'お疲れさま！' : 'よくできました！'}</p>
      <p>${tot ? `Sesi selesai: ${tot} jawaban.` : 'Tidak ada kartu untuk diulang sekarang.'} ${tomorrow ? `Besok ada ${tomorrow} kartu yang perlu diulang.` : 'Kembali lagi besok untuk mengulang.'}</p>
      ${tot ? `<div class="row ks-sum" style="justify-content:center"><span class="chip ks-c0">Lagi ${KS.cnt[0]}</span><span class="chip ks-c1">Sulit ${KS.cnt[1]}</span><span class="chip ks-c2">Bisa ${KS.cnt[2]}</span><span class="chip ks-c3">Mudah ${KS.cnt[3]}</span></div>` : ''}
      <div class="row" style="justify-content:center;margin-top:12px">${st.fresh ? '<button class="btn pri" data-act="ksmore">Tambah 5 huruf baru</button>' : ''}<a class="btn" href="${W ? '#flashcard' : '#kartu-huruf'}">Pilih dek lain</a><a class="btn ghost" href="${W && D.mods[dk.mod].deck ? '#flashcard' : '#mod-' + dk.mod}">${W && D.mods[dk.mod].deck ? 'Kembali ke daftar dek' : 'Kembali ke modul'}</a></div></div>`;
  }
  const t = Store.dayNo(), s = Store.srsCard(c.id), rj = Store.srsCfg().dir === 'rj';
  const nNew = KS.q.filter(x => KS.fresh.has(x.id)).length, nLearn = KS.q.filter(x => { const y = Store.srsCard(x.id); return !KS.fresh.has(x.id) && (!y || y.i === 0); }).length, nRev = KS.q.length - nNew - nLearn;
  const front = W ? (rj ? `<div class="ksarti">${esc(it.arti)}</div><div class="tiny mute">Bahasa Jepangnya apa?</div>` : `<div class="ksword jp">${esc(it.jp)}</div><div class="tiny mute">Apa artinya dan bagaimana membacanya?</div>`)
    : rj ? `<div class="ksrm">${esc(c.r)}</div><div class="tiny mute">Huruf apa yang dibaca seperti ini?</div>` : `<div class="kschar jp">${esc(c.k)}</div><div class="tiny mute">Bagaimana cara membacanya?</div>`;
  const back = W ? `<div class="ksword jp sm">${it.furi ? furi(it.furi) : esc(it.jp)}</div>${it.kana !== it.jp ? `<div class="jp mute">${esc(it.kana)}</div>` : ''}<div class="mute rmj">${esc(it.romaji)} · ${esc(it.baca)}</div><div class="ksarti">${esc(it.arti)}</div>${it.ex ? `<div class="fcex ks-ex"><div class="jp">${furi(it.ex.furi)}</div><div class="tiny mute rmj">${esc(it.ex.romaji)}</div><div class="tiny">${esc(it.ex.arti)}</div></div>` : ''}`
    : `<div class="kschar jp sm">${esc(c.k)}</div><div class="ksrm">${esc(c.r)}</div>`;
  const sayT = W ? String(it.kana).split(' / ')[0] : c.k;
  const tag = KS.fresh.has(c.id) ? `<span class="chip ks-new">${W ? 'Kata baru' : 'Huruf baru'}</span>` : !s || s.i === 0 ? '<span class="chip ks-lrn">Sedang dihafal</span>' : `<span class="chip ks-rev">Ulangan · ${s.u < t ? 'terlambat ' + (t - s.u) + ' hari' : 'hari ini'}</span>`;
  const ans = [0, 1, 2, 3].map(a => { const r = ksNext(s, a); return `<button class="btn ks-a ks-a${a}" data-act="ksans" data-v="${a}"><b>${['Lagi', 'Sulit', 'Bisa', 'Mudah'][a]}</b><small>${ksLbl(r)}</small></button>`; }).join('');
  return `<div class="fcmeta tiny"><span class="ks-cnt"><b class="ks-new-t">${nNew}</b> baru · <b class="ks-lrn-t">${nLearn}</b> dihafal · <b class="ks-rev-t">${nRev}</b> diulang</span><span>${st.seen}/${st.n} dipelajari</span></div>
    <div class="ks-stack ks-n${Math.min(2, KS.q.length - 1)}"><button type="button" class="fc ks ${KS.flip ? 'flipped' : ''}" data-act="ksflip" aria-label="${KS.flip ? 'Jawaban' : 'Lihat jawaban'}">${tag}<span class="ks-sw ks-sw-r">Hafal ✓</span><span class="ks-sw ks-sw-l">Belum ✗</span>${KS.flip ? back : front}<span class="fchint tiny">${KS.flip ? 'Geser ke kanan kalau hafal, ke kiri kalau belum' : 'Ketuk kartu untuk melihat jawaban'}</span></button></div>
    <div class="ks-swhint tiny"><button type="button" class="ks-go-l" data-act="ksgo" data-v="-1"><span aria-hidden="true">←</span> Belum hafal</button><span class="ks-swmid">geser kartu</span><button type="button" class="ks-go-r" data-act="ksgo" data-v="1">Sudah hafal <span aria-hidden="true">→</span></button></div>
    ${KS.flip ? `<div class="ks-ans">${ans}</div><div class="row" style="justify-content:center;margin-top:8px"><button class="btn ghost sm" data-act="say" data-t="${esc(sayT)}">${ic('sound', 16)}Dengarkan</button></div>` : `<div class="row" style="justify-content:center"><button class="btn ghost sm" data-act="say" data-t="${esc(sayT)}">${ic('sound', 16)}Dengarkan</button></div>`}`;
}
function ksRedraw() { const b = $('#ksbox'); if (b) { b.innerHTML = ksBox(); applySettings(); } }
/* geser kartu: kanan = sudah hafal (Bisa), kiri = belum hafal (Lagi); kartu terlempar lalu kartu berikutnya maju.
   Dipakai geseran jari/mouse dan tombol anak panah di bawah kartu. KS.fly mencegah satu kartu dijawab dua kali. */
function ksFling(d) {
  const c = $('#ksbox .fc.ks'), card = KS.q[0]; if (!c || !card || KS.fly) return;
  const kb = document.activeElement && document.activeElement.matches('.ks-swhint button:focus-visible'); /* dipakai lewat keyboard: fokus kembali ke tombol yang sama */
  KS.fly = true; c.classList.add(d > 0 ? 'sw-r' : 'sw-l'); c.style.animation = 'none';
  c.style.transition = 'transform .24s ease-in, opacity .24s'; c.style.transform = `translateX(${d * 560}px) rotate(${d * 26}deg)`; c.style.opacity = '0';
  setTimeout(() => { KS.fly = false; if (KS.q[0] !== card) return; KS.flip = true; ksAnswer(d > 0 ? 2 : 0); if (kb) $(d > 0 ? '.ks-go-r' : '.ks-go-l')?.focus(); }, 210);
}
(() => {
  let g = null;
  addEventListener('pointerdown', e => { const c = e.target.closest && e.target.closest('.fc.ks'); if (!c || !KS.q.length || KS.fly || e.button > 0) return; g = { x: e.clientX, y: e.clientY, c, dx: 0, on: false, id: e.pointerId }; });
  addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id) return; const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.on) { if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) { g = null; return; } if (Math.abs(dx) < 10) return; g.on = true; g.c.style.transition = 'none'; g.c.style.animation = 'none'; try { g.c.setPointerCapture(g.id); } catch (_) { } }
    g.dx = dx; g.c.style.transform = `translateX(${dx}px) rotate(${dx / 16}deg)`; g.c.classList.toggle('sw-r', dx > 40); g.c.classList.toggle('sw-l', dx < -40);
  });
  const end = () => {
    if (!g) return; const s = g; g = null; if (!s.on) return;
    KS.drag = true; setTimeout(() => { KS.drag = false; }, 350);
    if (Math.abs(s.dx) > 80) ksFling(s.dx > 0 ? 1 : -1);
    else { s.c.style.transition = 'transform .2s ease-out'; s.c.style.transform = ''; s.c.classList.remove('sw-r', 'sw-l'); }
  };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
})();
function ksAnswer(a) {
  const c = KS.q[0]; if (!c || !KS.flip || KS.fly) return;
  const r = ksNext(Store.srsCard(c.id), a), t = Store.dayNo();
  if (KS.fresh.has(c.id)) { KS.fresh.delete(c.id); Store.srsAddNew(); }
  KS.q.shift(); KS.flip = false; KS.cnt[a]++;
  r.c.u = t + r.c.i; Store.srsSet(c.id, r.c);
  if (r.re) KS.q.splice(Math.min(r.re, KS.q.length), 0, c);
  ksRedraw();
}
const ksDeckCard = dk => { const lk = ksLocked(dk), st = lk ? null : ksStats(dk);
  return `<a class="card fcdeck ksdeck ${lk ? 'lockd' : ''}" href="${lk ? '#mod-' + dk.mod : '#kartu-huruf-' + dk.id}"><b>${esc(dk.t)}</b><span class="jp tiny">${esc(dk.s)}</span><span class="row" style="gap:6px;margin-top:6px">${lk ? `<span class="chip prem">${ic('lock', 12)}Premium</span>` : `${st.due ? `<span class="chip ks-rev">${st.due} perlu diulang</span>` : ''}${st.fresh ? `<span class="chip ks-new">${st.fresh} huruf baru</span>` : ''}${!st.due && !st.fresh ? '<span class="chip done">Selesai untuk hari ini</span>' : ''}`}</span>${lk ? '' : `<span class="tiny mute" style="margin-top:4px">${st.seen}/${st.n} dipelajari</span>${bar(Math.round(st.seen / st.n * 100))}`}</a>`; };
V.ks = id => {
  const cfg = Store.srsCfg();
  if (!id) return `${head({ jp: '文字カード', kana: 'もじカード', romaji: 'moji kādo', title: 'Kartu Huruf', art: `<span class="mkh">${MK.kimg('miya-seragam-sekolah')}</span>`, sub: 'Hafalkan hiragana dan katakana dengan pengulangan berjarak. Huruf yang sulit muncul lebih sering, yang sudah hafal muncul lagi beberapa hari kemudian. Cukup 5–10 menit setiap hari.' })}
    <div class="card ks-how"><h3>Cara pakai</h3><ol class="small"><li>Lihat hurufnya dan ingat cara bacanya.</li><li>Ketuk kartu untuk melihat cara baca.</li><li>Geser kartu ke kanan kalau sudah hafal, ke kiri kalau belum. Kartu berikutnya langsung muncul.</li><li>Mau lebih tepat? Setelah kartu dibuka, pilih <b class="ks-t0">Lagi</b>, <b class="ks-t1">Sulit</b>, <b class="ks-t2">Bisa</b>, atau <b class="ks-t3">Mudah</b>.</li></ol></div>
    <div class="card ks-set"><div class="small"><b>Huruf baru per hari</b></div><div class="row" style="gap:6px;margin:6px 0 12px">${[5, 10, 20, 30].map(n => `<button class="btn sm ${cfg.n === n ? 'pri' : 'ghost'}" data-act="ksnew" data-v="${n}">${n}</button>`).join('')}</div>
      <div class="small"><b>Arah kartu</b></div><div class="row" style="gap:6px;margin-top:6px"><button class="btn sm ${cfg.dir === 'jr' ? 'pri' : 'ghost'}" data-act="ksdir" data-v="jr">Huruf → bacaan</button><button class="btn sm ${cfg.dir === 'rj' ? 'pri' : 'ghost'}" data-act="ksdir" data-v="rj">Bacaan → huruf</button></div></div>
    <section class="sec"><h2 class="h20">Hiragana</h2><div class="fcdecks">${KS_DECKS.filter(d => d.id[0] === 'h').map(ksDeckCard).join('')}</div></section>
    <section class="sec"><h2 class="h20">Katakana</h2><div class="fcdecks">${KS_DECKS.filter(d => d.id[0] === 'k').map(ksDeckCard).join('')}</div></section>
    <p class="tiny" style="margin-top:10px">Progres tersimpan di perangkat ini dan ikut tersinkron jika kamu masuk ke akun.</p>${foot()}`;
  const dk = ksDeck(id); if (!dk) return V.notfound();
  if (ksLocked(dk)) return paywall(D.mods[dk.mod]);
  if (!ksCards(dk).length) return V.notfound();
  if (KS.deck !== id || !KS.q.length) ksStart(dk);
  Store.markStudy();
  const m = D.mods[dk.mod];
  return `${head({ crumb: `<a href="#kartu-huruf">Kartu Huruf</a> / <a href="#mod-${dk.mod}">${esc(m.title)}</a>`, jp: '文字カード', kana: 'もじカード', romaji: 'moji kādo', title: 'Kartu Huruf · ' + dk.t, art: `<span class="mkh">${MK.kimg(ksArt(dk))}</span>` })}
  <div class="row" style="margin:12px 0 4px"><button class="btn ghost sm" data-act="ksdir" data-v="${cfg.dir === 'rj' ? 'jr' : 'rj'}">${cfg.dir === 'rj' ? 'Depan: bacaan' : 'Depan: huruf'}</button><button class="btn ghost sm" data-act="ksreset">${KS.arm ? 'Ketuk lagi untuk reset' : 'Reset dek ini'}</button></div>
  <p class="tiny" style="margin-bottom:10px">Ketuk = lihat jawaban · geser kanan = hafal · geser kiri = belum</p>
  <div id="ksbox">${ksBox()}</div>${foot()}`;
};

/* ---------- Tema 4A: hero beranda "Japan Digital Map" (komponen reusable) ---------- */
const H4_IC = d => `<svg width="38" height="38" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const H4_CATS = [
  { h: '#belajar', a: 'Bahasa Jepang', b: '0–N4', i: '<path d="M20 11c-4-3-9-3-14-2v20c5-1 10-1 14 2 4-3 9-3 14-2V9c-5-1-10-1-14 2Z"/><path d="M20 11v20M10 15h6M10 19h6M10 23h4M24 15h6M24 19h6M24 23h4"/>' },
  { h: '#im', a: 'IM Japan', b: 'Panduan Lengkap', i: '<path d="M5 11c5 1.5 25 1.5 30 0M8 16h24M12 12v22M28 12v22M20 16v5M17 21h6M8 34h8M24 34h8"/>' },
  { h: '#ikusei', a: 'Ikusei Shuro &', b: 'Tokutei Ginou', i: '<circle cx="20" cy="12" r="4.5"/><circle cx="9.5" cy="16" r="3.5"/><circle cx="30.5" cy="16" r="3.5"/><path d="M12 31c0-5 3.5-9 8-9s8 4 8 9M3.5 30c0-4 2.6-7 6-7 1.4 0 2.6.5 3.6 1.2M36.5 30c0-4-2.6-7-6-7-1.4 0-2.6.5-3.6 1.2"/>' },
  { h: '#bidang', a: 'Berbagai', b: 'Bidang Kerja', i: '<rect x="5" y="13" width="30" height="20" rx="3"/><path d="M15 13V9.5A2.5 2.5 0 0 1 17.5 7h5A2.5 2.5 0 0 1 25 9.5V13M5 21h30"/><circle cx="20" cy="22.5" r="2.2"/>' }
];
const h4Cat = c => `<a class="h4-cat" href="${c.h}">${H4_IC(c.i)}<span>${c.a}<br>${c.b}</span></a>`;
/* Peta: garis pantai dari Natural Earth (domain publik) via world-atlas 2.0.2, diproyeksikan ke SVG lokal. */
const H4_MAP = `<svg class="h4-map" viewBox="0 0 640 560" role="img" aria-label="Peta digital Jepang dengan pesawat menuju Jepang">
  <defs>
    <pattern id="h4Dot" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".95" fill="#55D5F4"/></pattern>
    <pattern id="h4DotS" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="3.5" cy="3.5" r=".9" fill="#55D5F4"/></pattern>
    <radialGradient id="h4Fade" cx=".78" cy=".35" r=".75"><stop offset=".35" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <mask id="h4Mask"><rect width="640" height="560" fill="url(#h4Fade)"/></mask>
    <filter id="h4Glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="h4Soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
    <linearGradient id="h4Trail" gradientUnits="userSpaceOnUse" x1="171" y1="284" x2="448" y2="104"><stop offset="0" stop-color="#19A9D6" stop-opacity="0"/><stop offset=".55" stop-color="#19A9D6" stop-opacity=".55"/><stop offset="1" stop-color="#E8FBFF"/></linearGradient>
  <path id="h4Jp" d="M328.8 364.5L329.4 366.0L328.4 366.6L328.0 367.7L327.6 368.7L327.1 370.5L326.5 372.8L326.0 374.5L325.3 377.1L324.4 379.9L324.3 381.2L324.6 382.7L324.8 383.8L324.3 386.8L323.7 388.2L323.0 389.6L323.0 391.1L322.4 393.1L321.9 394.2L320.6 394.1L319.8 393.3L319.2 392.3L318.0 391.9L316.8 391.9L315.7 392.5L315.1 393.6L315.0 394.8L316.2 395.3L316.2 396.4L317.3 396.8L315.8 398.3L314.6 398.4L314.0 400.2L313.2 401.1L311.6 401.8L310.5 402.0L309.5 402.6L308.4 403.1L307.4 404.3L307.1 402.5L308.5 401.4L309.3 399.4L309.6 397.8L310.0 395.6L309.7 394.3L308.9 392.7L308.0 392.0L308.0 390.1L306.5 389.4L305.5 388.6L306.5 387.6L307.6 387.7L308.3 389.0L309.5 388.7L310.3 386.8L309.5 385.2L307.6 384.8L306.0 386.0L305.8 387.2L305.0 388.2L304.4 389.8L303.9 391.6L304.6 394.3L304.9 395.4L305.8 396.3L307.0 397.1L306.8 398.4L306.2 399.6L304.9 399.9L303.9 399.3L303.4 398.3L302.5 397.7L299.1 397.5L298.0 397.8L297.1 396.8L296.5 395.6L296.3 394.2L295.2 393.4L296.4 393.2L297.3 393.8L299.0 392.4L299.5 391.1L299.9 389.2L300.0 388.0L299.1 386.3L298.2 384.9L297.0 384.0L296.3 383.1L296.7 381.8L297.8 382.3L296.9 381.2L297.4 379.3L297.0 378.2L296.3 376.9L297.0 375.4L297.1 374.1L298.7 374.7L299.8 373.9L300.3 372.8L302.0 370.4L302.5 369.4L302.9 368.0L303.7 367.2L304.4 366.2L305.1 365.2L304.6 364.1L305.7 363.7L304.9 362.7L306.6 361.0L307.2 359.9L303.0 360.6L304.4 359.1L305.5 358.6L305.5 357.5L306.0 356.3L303.9 353.9L302.9 352.9L302.1 352.0L301.9 350.2L301.9 349.0L301.7 347.9L300.7 347.3L300.0 346.5L298.2 345.6L296.5 346.7L295.4 347.2L296.1 348.9L297.0 350.6L297.0 352.3L295.9 353.2L295.5 354.3L296.8 354.6L297.9 353.8L299.3 353.8L300.3 354.9L300.7 356.0L300.8 357.2L300.3 358.4L299.2 359.8L298.2 360.3L296.9 361.1L295.9 360.5L295.4 359.6L296.3 358.5L297.2 357.6L296.6 356.6L295.3 356.1L294.0 356.2L292.8 357.0L291.7 356.8L290.8 358.5L289.8 359.9L288.9 360.8L287.9 361.6L286.9 362.1L287.7 361.2L288.3 359.9L288.2 358.7L289.5 357.8L288.3 356.5L287.6 355.4L286.5 355.1L285.7 354.3L285.3 353.0L284.5 351.6L285.0 350.3L285.2 348.5L286.5 348.2L287.3 349.1L286.8 350.3L288.2 350.1L288.6 351.2L288.6 352.5L288.1 353.8L289.1 354.6L290.0 353.8L291.1 354.2L292.3 354.7L291.1 352.3L291.2 351.2L291.4 350.0L290.0 348.7L288.9 349.2L288.2 348.3L287.1 348.6L287.1 347.2L286.5 346.1L286.2 347.2L285.5 346.1L284.9 345.1L283.6 344.7L283.0 343.5L283.5 342.3L283.4 341.0L284.8 340.6L285.4 339.6L286.0 340.9L288.4 341.0L288.6 342.2L289.3 341.0L289.6 339.9L288.6 338.9L288.2 337.8L289.3 338.4L289.0 336.5L290.1 335.9L291.3 336.0L291.4 337.2L292.0 338.1L293.2 338.2L293.8 337.0L294.8 336.6L296.0 336.2L295.2 335.3L295.6 334.3L296.3 333.4L297.1 332.4L297.7 333.7L298.5 334.7L299.8 334.2L301.1 334.1L301.4 332.8L300.2 333.1L299.0 332.5L300.1 332.5L301.4 331.8L302.3 331.0L302.9 329.8L302.4 328.7L303.3 327.3L304.4 326.9L305.9 326.6L307.5 325.2L309.1 324.9L310.6 325.0L311.6 325.7L312.5 326.3L313.3 325.1L314.6 324.3L314.6 325.5L314.4 326.8L313.6 327.9L314.5 329.4L314.9 330.8L315.5 332.0L316.2 333.2L317.6 333.6L319.2 334.0L320.6 334.7L322.4 334.9L323.5 334.7L324.5 333.7L325.4 332.4L326.5 332.0L327.7 332.1L329.0 332.4L330.0 334.1L330.5 335.3L330.4 336.6L330.3 337.9L329.8 339.4L328.4 339.2L328.3 340.3L327.0 341.0L325.5 340.6L325.6 343.0L327.8 343.5L329.7 343.5L331.1 343.5L332.4 343.8L333.8 343.1L333.5 344.6L332.6 345.8L332.1 347.0L333.4 346.9L333.3 348.2L334.4 348.5L335.6 348.7L334.6 349.6L334.2 350.8L335.2 351.5L336.2 352.0L337.6 351.8L336.1 353.0L336.0 354.3L336.2 355.5L335.1 356.0L333.7 356.3L333.5 357.5L333.1 358.9L331.9 359.0L331.2 360.0L330.8 361.4L329.7 362.2L329.4 363.3L330.5 364.1L329.6 364.7ZM395.0 328.0L396.1 327.7L395.3 328.4L394.2 329.2L392.6 329.8L391.7 331.1L389.9 332.3L388.8 332.7L387.9 334.2L386.8 334.9L386.5 336.1L385.3 337.9L384.6 340.2L384.3 342.0L384.1 343.1L383.1 342.5L381.7 341.2L380.8 340.0L379.8 338.9L378.7 338.0L376.8 336.9L374.8 336.3L372.8 336.1L371.4 336.5L370.0 337.3L368.3 338.1L368.1 339.2L366.6 339.9L365.3 340.9L364.0 341.0L363.7 342.1L364.0 343.3L363.6 344.5L362.8 345.3L361.7 346.7L361.0 348.0L360.3 349.1L358.5 349.8L358.0 351.8L358.3 353.0L357.9 354.1L357.1 355.4L358.2 356.5L358.7 358.0L357.6 357.8L356.8 356.6L355.5 357.1L354.4 357.2L353.1 357.3L352.2 356.5L350.8 356.4L350.4 355.1L351.4 353.5L350.3 352.9L348.9 352.3L347.7 352.3L346.6 352.2L347.1 350.8L346.6 349.3L345.4 349.0L344.6 349.9L345.2 348.5L346.6 348.9L346.3 347.6L345.9 346.6L346.1 345.4L345.0 345.3L346.0 344.9L346.9 345.8L347.5 344.6L348.1 343.3L347.0 343.1L347.7 342.1L345.4 342.2L345.4 341.0L344.8 339.7L345.1 338.6L344.2 337.8L343.0 337.9L341.8 338.5L340.2 339.4L339.4 340.3L337.9 340.5L336.8 341.1L338.3 339.4L339.6 339.2L340.6 338.1L342.0 337.9L345.2 335.9L345.9 334.9L346.7 334.0L349.4 332.6L350.4 331.8L351.5 330.0L351.3 328.4L351.7 326.7L352.8 325.8L353.1 324.6L353.7 323.0L354.8 322.3L356.3 321.6L356.5 320.4L357.6 320.5L358.8 322.0L359.4 323.6L360.0 324.8L361.3 325.3L362.7 324.8L363.6 324.1L364.7 323.9L366.0 323.9L367.2 323.8L368.8 324.3L370.1 323.9L371.0 322.9L372.0 321.8L372.3 320.0L372.2 318.9L371.7 317.7L370.6 316.9L372.1 317.1L373.4 317.2L374.6 316.1L376.5 315.0L377.4 314.3L378.2 313.4L379.3 313.6L380.4 314.0L381.7 314.0L382.7 313.1L383.5 314.4L384.6 314.0L385.7 314.4L386.5 316.0L387.5 316.7L388.7 316.7L389.6 317.8L390.8 317.3L392.2 317.4L393.2 316.6L393.7 317.7L393.8 318.9L393.1 320.4L393.2 321.6L393.1 323.1L394.2 323.8L395.2 324.7L395.3 326.0L394.4 326.8L395.7 327.5ZM367.3 311.4L365.5 314.0L364.6 314.6L365.0 313.5L363.7 313.1L363.5 311.9L363.1 313.2L362.1 314.2L362.7 315.1L361.6 315.5L360.3 316.5L359.7 314.8L360.6 313.9L361.8 313.8L360.8 313.0L360.0 313.9L358.5 314.7L356.2 314.9L354.9 315.6L353.7 315.7L353.3 316.8L352.2 317.2L350.6 318.0L349.5 317.6L348.4 318.2L347.9 316.8L347.4 315.7L347.3 314.6L346.3 314.0L345.1 313.5L343.8 314.0L341.2 317.0L341.6 318.3L341.5 319.6L340.7 320.5L340.6 321.7L340.9 323.7L340.2 324.5L339.2 325.1L339.3 326.2L339.7 327.3L338.6 328.6L337.5 329.4L337.9 328.1L338.6 327.1L337.5 326.2L336.1 325.7L335.0 324.7L333.9 324.2L333.1 323.4L332.2 324.2L332.4 322.9L330.6 321.9L329.4 322.1L328.3 322.7L327.4 323.6L325.7 323.2L324.6 322.7L324.3 323.8L323.2 323.9L323.2 322.5L322.2 323.7L321.4 324.7L320.4 325.4L319.3 325.0L318.2 325.2L318.0 324.0L317.1 323.4L316.0 322.4L314.7 323.0L313.7 324.2L312.8 325.5L311.8 325.1L312.5 324.1L312.5 322.8L312.3 321.6L311.4 320.7L311.9 319.7L312.7 318.8L312.5 317.3L311.7 316.1L312.0 314.5L313.2 313.9L314.3 313.4L313.5 312.5L314.2 311.6L315.2 312.3L316.6 312.2L317.5 313.2L318.6 312.8L319.5 311.7L320.6 312.4L319.5 312.1L319.0 313.4L320.6 313.0L321.7 312.2L323.5 312.0L323.7 310.8L324.5 309.9L325.8 308.5L326.5 307.4L327.5 306.8L327.5 305.6L328.7 305.8L330.0 305.3L331.7 304.9L332.8 304.3L333.4 303.2L334.6 302.1L336.2 300.8L337.0 299.7L338.7 298.0L339.7 297.0L341.0 296.0L342.2 295.3L343.2 294.7L344.1 293.4L344.7 292.5L346.5 290.7L347.8 289.8L348.9 289.0L350.2 288.4L350.9 286.8L350.9 285.6L349.9 284.8L351.1 284.3L352.3 284.3L353.2 283.4L354.5 282.7L356.4 282.5L357.5 281.8L358.9 281.6L359.6 280.7L360.7 280.6L362.2 281.0L363.3 281.2L364.8 280.8L363.7 281.9L363.9 283.0L365.3 283.8L366.4 284.1L367.7 283.1L368.8 282.6L370.8 282.0L371.9 282.3L374.1 282.8L378.0 282.5L380.2 281.9L383.8 281.9L385.1 281.6L386.1 281.1L387.5 280.4L389.0 279.6L390.1 279.2L391.7 278.3L392.8 278.6L394.1 278.4L396.7 278.4L398.2 278.7L399.3 278.9L400.6 278.7L401.6 277.8L402.8 277.4L403.6 276.4L404.7 276.1L405.8 275.9L407.3 275.9L408.2 277.2L408.5 278.3L407.5 278.7L406.9 279.8L405.9 281.1L406.9 280.6L407.0 281.8L408.4 282.5L408.7 283.8L409.9 283.3L409.2 281.9L410.6 281.3L411.4 280.5L412.3 281.3L412.9 282.6L414.0 283.1L415.0 282.5L415.9 281.7L415.6 283.1L417.0 283.1L418.1 282.5L417.3 281.8L418.8 281.5L420.0 282.0L419.3 281.0L420.5 280.8L420.0 279.7L421.5 279.5L423.0 279.5L423.0 278.1L422.7 276.7L424.0 275.8L424.5 276.9L424.2 278.0L425.3 278.1L425.7 276.8L425.9 275.4L425.3 274.5L423.9 272.9L423.6 271.7L423.0 270.5L423.3 269.1L424.0 267.9L424.6 266.4L425.7 265.0L426.2 264.0L426.2 262.8L428.0 262.3L429.7 260.7L431.2 259.5L433.0 257.7L437.6 251.5L438.7 249.7L440.2 245.9L440.4 244.8L440.4 242.9L439.6 241.1L439.5 239.0L438.4 238.7L438.5 237.0L438.9 236.0L439.7 234.7L439.4 233.6L440.0 232.7L442.1 231.6L443.4 231.6L446.5 230.3L447.5 229.6L451.1 228.2L452.9 228.4L453.1 229.6L452.2 230.5L451.0 230.8L450.7 232.1L451.3 233.2L450.7 234.3L449.1 234.3L447.9 234.8L447.0 236.0L446.2 236.9L445.0 237.1L444.6 236.0L443.6 237.0L442.8 238.5L442.6 240.0L444.0 240.2L445.0 241.2L446.0 239.8L446.5 241.8L446.7 243.3L446.1 244.7L445.2 245.9L446.6 247.5L448.3 248.4L449.8 248.9L452.0 248.9L453.1 248.3L454.1 247.1L454.6 245.7L454.8 244.5L456.4 243.6L458.3 243.2L460.4 242.7L463.1 241.6L465.1 240.8L467.3 239.4L468.5 238.9L469.5 237.8L470.9 238.1L472.6 237.5L474.4 236.2L476.9 233.7L479.3 232.2L480.3 230.7L480.9 229.5L481.8 228.2L483.0 227.2L484.0 225.3L485.0 221.9L486.1 220.0L487.7 218.8L490.5 216.9L492.1 216.5L493.9 215.7L495.8 214.3L498.1 211.8L498.6 210.8L499.3 205.3L499.9 203.1L500.7 201.7L501.8 199.0L502.3 197.9L504.8 195.3L505.5 194.4L506.1 193.3L507.0 190.0L507.9 187.5L508.3 185.8L508.7 184.3L508.8 183.2L509.2 181.3L510.2 180.3L511.5 177.4L512.0 174.8L512.3 169.6L511.9 167.6L511.6 166.2L510.3 164.6L509.3 164.1L508.0 164.6L505.7 165.2L505.1 164.0L504.6 162.9L504.4 161.7L506.7 162.4L508.1 161.8L508.9 160.9L510.5 158.0L510.9 156.8L511.1 155.4L511.5 152.4L511.0 151.2L509.8 150.1L509.8 148.5L509.8 147.3L509.4 146.0L508.3 145.6L508.4 144.5L509.7 143.3L510.7 142.0L512.0 140.7L513.1 141.2L514.4 140.8L515.3 140.2L516.7 139.9L517.5 137.8L517.8 136.1L517.9 135.0L518.0 133.6L519.0 134.6L519.4 133.6L518.3 133.2L517.5 131.4L516.4 131.0L517.6 130.7L518.2 129.8L518.3 128.0L519.6 127.9L520.5 129.0L521.6 129.5L522.5 128.4L524.0 128.4L524.9 129.1L524.9 130.5L524.8 131.9L525.0 133.3L525.7 137.2L526.3 138.3L527.5 138.8L529.2 138.0L530.0 136.7L529.3 135.7L530.0 134.7L531.5 134.6L532.5 135.5L533.6 136.6L534.7 137.5L536.1 137.7L536.9 136.8L537.8 134.7L538.1 132.2L538.6 131.0L538.8 129.4L538.0 128.0L536.9 126.9L535.9 127.7L534.9 128.7L533.6 129.4L532.4 129.1L530.8 129.7L529.1 130.5L527.8 130.5L527.8 129.1L528.2 128.0L528.3 126.9L528.6 125.7L529.0 124.6L529.3 123.1L530.4 121.8L530.8 120.6L532.1 120.7L533.3 121.3L535.2 121.9L536.3 123.2L537.1 123.9L538.9 124.8L540.5 124.7L541.8 123.8L542.9 122.8L542.9 123.9L542.5 124.9L541.8 127.5L541.4 130.0L541.4 131.3L541.3 133.6L541.4 135.0L541.4 136.2L541.7 139.3L542.1 141.8L542.4 143.3L543.1 145.4L544.2 146.9L545.5 146.8L546.5 147.9L547.7 149.2L548.6 150.2L549.3 151.4L549.8 152.6L550.4 153.6L551.0 154.6L550.6 155.9L551.5 156.9L551.4 158.3L551.3 159.5L552.9 161.2L553.7 162.1L553.5 163.2L554.0 164.3L554.3 165.7L554.7 167.4L554.6 168.6L554.3 170.5L553.9 171.9L555.0 171.2L555.3 172.4L556.0 173.2L555.1 175.2L554.0 175.7L555.1 176.0L555.4 177.1L554.3 177.3L553.4 178.0L552.6 179.5L554.0 179.2L552.9 180.4L552.5 181.7L553.6 182.2L552.5 182.9L552.4 184.1L551.3 184.3L552.7 185.4L551.1 185.6L551.9 186.7L550.8 186.9L551.5 187.7L549.6 187.7L548.9 188.7L548.5 189.8L547.6 188.9L547.0 190.5L547.5 191.8L546.3 191.5L545.7 192.9L544.4 194.3L544.8 195.4L545.2 196.4L544.1 196.9L542.9 197.6L544.5 198.2L544.0 199.3L543.1 200.0L544.1 200.9L544.8 201.9L543.8 202.7L543.2 203.6L543.5 204.8L544.6 204.6L544.4 206.2L544.6 207.4L543.4 207.4L542.9 206.5L542.5 205.4L541.3 205.1L540.1 204.4L537.9 204.8L536.8 205.4L536.7 206.6L535.7 205.4L534.6 205.6L533.9 207.0L533.3 208.8L532.6 209.8L531.2 214.1L531.1 215.2L531.1 216.3L531.4 218.3L531.9 219.4L532.7 220.8L533.0 222.1L533.3 223.3L533.4 224.6L533.7 232.2L533.2 235.1L533.0 236.3L533.0 238.8L532.6 240.0L532.3 242.3L531.2 244.1L529.8 244.7L528.8 245.3L528.4 246.5L527.5 248.2L526.2 252.7L524.9 254.8L524.3 257.7L524.6 259.2L524.5 260.3L523.7 261.2L523.4 262.8L523.7 265.0L524.3 266.8L525.1 269.1L528.2 274.6L529.2 275.8L530.1 276.7L529.8 277.9L528.6 277.3L526.7 278.0L525.5 277.8L524.1 278.8L521.6 281.1L520.3 283.1L519.4 286.1L519.9 287.5L519.8 289.4L519.6 291.1L518.3 292.1L517.1 292.9L515.4 293.3L513.9 293.1L513.2 294.4L512.2 294.8L510.8 295.9L510.2 297.0L510.0 298.3L508.8 299.0L507.6 299.1L506.8 297.9L505.7 297.6L506.8 297.0L507.9 296.8L507.4 295.7L507.7 294.5L507.5 292.8L507.1 291.4L508.1 290.3L507.7 289.1L506.8 288.2L507.2 287.0L508.7 286.6L508.8 285.0L510.2 284.1L511.2 283.6L512.0 282.5L513.0 281.8L512.8 280.6L512.0 279.4L511.2 278.6L509.9 278.3L509.1 279.5L508.0 279.4L506.8 279.2L506.0 280.2L506.6 281.8L506.1 282.9L504.8 283.9L503.7 283.8L504.1 285.1L503.1 285.6L503.5 287.2L503.3 288.3L504.3 289.2L505.4 289.7L505.0 290.8L503.7 291.2L504.0 292.4L502.8 292.9L502.6 291.7L502.7 290.5L501.6 289.2L501.0 288.1L499.8 288.3L498.2 287.8L496.4 288.2L494.3 288.7L493.2 289.3L492.4 290.1L492.3 291.4L492.6 292.7L491.1 293.4L490.8 294.9L491.3 296.1L492.1 297.3L492.4 299.0L491.7 300.0L491.0 301.0L490.5 302.0L489.5 303.0L489.1 304.1L488.9 305.4L486.9 306.4L485.5 307.3L484.7 306.5L484.2 305.3L483.6 304.2L484.3 303.1L483.6 301.4L484.0 299.9L484.6 298.9L484.0 297.6L484.3 296.3L485.4 295.8L486.5 295.9L486.0 294.3L484.9 293.1L483.6 292.8L481.8 293.0L480.1 293.3L478.9 295.0L478.1 296.4L477.6 297.5L476.1 298.2L475.1 299.0L474.5 300.3L474.4 301.6L473.7 302.7L472.8 303.4L471.7 305.6L472.2 306.8L468.4 305.7L466.6 305.4L465.0 305.4L462.8 306.1L460.5 305.3L458.5 305.1L454.8 305.4L452.9 305.9L448.6 307.5L446.5 307.7L446.6 305.9L447.7 306.2L448.8 305.8L449.8 305.2L450.8 304.6L451.6 303.7L452.0 304.8L452.7 303.9L452.6 302.7L451.6 301.6L450.4 301.4L449.6 302.6L448.6 302.1L447.4 302.4L446.1 302.3L445.4 301.6L444.6 300.2L445.1 299.1L444.2 300.1L443.6 302.5L444.6 303.6L443.6 304.2L442.4 303.4L442.3 302.2L442.5 300.8L441.7 299.9L441.6 298.6L441.8 297.1L442.4 296.2L442.9 294.5L441.7 294.3L442.0 295.5L440.6 295.9L439.5 295.7L438.5 296.4L437.8 297.2L437.8 298.8L437.1 300.4L436.0 301.8L435.3 302.7L435.1 303.9L435.0 305.0L435.5 306.1L436.1 307.3L437.5 307.4L438.4 308.4L440.1 309.5L441.2 310.0L442.3 310.3L442.8 311.3L443.9 312.0L443.7 313.2L443.1 314.3L443.3 315.8L442.2 316.7L441.0 316.6L442.0 316.0L441.3 315.1L440.2 315.4L439.0 315.4L437.8 314.9L437.3 316.0L436.2 315.8L435.1 316.0L434.9 317.2L433.0 317.6L431.0 318.4L430.2 319.2L430.6 320.3L429.9 321.2L428.7 321.2L429.2 322.2L429.6 323.2L429.3 324.3L428.1 324.2L428.1 325.4L427.0 326.0L425.1 327.5L424.0 330.6L423.5 331.9L422.8 333.1L422.3 334.1L421.8 335.6L419.9 336.5L418.9 337.6L418.4 338.7L418.5 337.4L416.4 337.2L412.5 335.8L410.8 334.9L410.4 333.7L409.7 332.7L409.3 331.7L410.6 331.5L409.3 330.3L408.2 329.8L406.9 329.3L406.1 328.4L405.2 326.8L404.0 326.4L403.3 325.3L403.4 324.0L404.6 323.4L405.3 322.3L404.2 321.6L404.5 320.5L405.9 319.8L405.4 318.3L404.8 317.2L403.8 316.4L404.1 314.8L406.3 314.1L407.4 313.2L408.8 311.8L409.5 310.8L410.0 309.7L410.8 308.8L410.9 306.9L410.6 305.6L409.7 304.8L408.7 304.3L407.4 305.1L406.4 305.7L404.2 306.1L402.8 306.5L401.3 306.1L400.5 305.4L399.4 304.8L398.2 303.9L396.6 303.0L395.2 302.4L392.4 302.7L391.0 302.8L389.9 302.9L389.2 303.8L388.0 303.5L387.1 304.4L386.0 304.1L384.8 303.7L386.1 304.6L384.9 305.4L383.9 305.9L383.2 307.3L381.8 307.7L380.6 306.9L379.0 307.4L380.4 307.3L380.7 308.5L379.6 309.1L379.0 310.6L376.9 310.9L375.4 311.5L374.9 310.2L374.0 309.4L372.8 309.6L371.1 310.4L370.1 311.0L368.4 312.0L369.2 310.9L368.1 310.6ZM637.0 70.0L638.3 70.3L637.2 70.8L635.7 71.6L634.3 72.0L633.5 72.7L632.6 73.7L632.1 74.9L631.6 75.9L630.2 75.4L629.0 75.7L626.8 75.7L625.9 76.4L623.6 76.8L622.9 78.0L622.4 79.2L620.3 79.2L620.9 80.2L618.7 81.0L617.3 80.7L616.8 79.6L615.7 79.2L614.7 80.2L614.6 81.4L615.5 82.2L611.5 81.8L609.8 81.9L608.5 82.1L607.0 81.6L606.3 80.7L602.4 81.0L599.3 82.4L595.9 84.6L593.8 87.0L590.5 89.6L589.1 91.1L586.3 95.1L584.1 98.8L583.8 99.9L583.7 101.2L583.9 102.7L583.9 103.9L583.2 106.7L582.3 107.8L582.1 109.0L581.0 108.8L580.1 107.7L579.0 106.7L575.7 104.6L571.3 103.1L566.6 100.6L564.7 100.1L560.9 97.5L559.5 96.3L558.4 95.0L556.1 94.7L554.3 93.6L553.1 92.3L550.7 91.2L548.7 90.7L546.8 90.8L544.8 91.2L542.2 92.2L538.6 94.8L537.6 95.4L534.8 96.8L533.2 98.9L532.1 99.3L532.6 98.2L531.2 97.5L530.7 96.0L527.1 92.2L526.0 91.7L524.1 92.0L522.5 91.7L521.0 92.2L520.1 92.9L519.4 93.8L518.1 95.7L517.6 96.8L517.3 97.9L517.1 99.2L517.4 100.4L520.3 102.2L522.6 104.4L524.3 104.2L525.7 104.1L527.9 104.6L529.3 106.7L530.5 107.6L532.3 109.7L533.6 110.4L534.7 110.6L536.9 112.3L536.0 113.2L533.8 114.9L532.0 114.9L530.1 113.9L529.0 113.6L527.9 113.6L526.5 114.3L527.1 113.0L526.0 112.0L524.8 112.9L524.5 114.0L522.9 115.2L521.3 115.9L520.5 117.0L520.7 119.2L519.7 120.6L517.0 121.4L516.0 122.6L515.0 123.5L514.0 123.0L512.4 122.7L511.3 120.8L510.6 119.3L510.7 118.1L511.4 115.6L512.6 113.9L512.8 112.8L513.8 112.2L513.7 111.0L514.2 109.9L514.1 108.8L513.5 107.1L512.4 105.2L509.4 103.6L508.5 102.1L506.6 101.0L505.9 99.0L506.3 97.9L507.2 96.5L507.7 94.7L507.7 93.5L507.4 91.5L508.3 89.5L511.3 89.0L513.1 87.6L514.2 87.0L514.7 85.9L515.9 85.8L516.7 86.9L517.8 86.0L518.4 84.9L519.3 83.3L521.1 81.5L522.4 80.5L521.9 79.2L520.6 76.8L519.0 75.5L518.2 73.6L518.9 71.6L520.0 71.6L521.0 71.0L522.2 70.8L524.5 72.3L525.6 73.4L527.6 74.4L528.7 75.2L530.9 74.9L532.6 74.3L533.3 75.7L535.3 76.2L536.6 76.6L537.8 76.2L539.5 75.1L541.0 73.6L542.1 71.8L542.5 70.6L542.5 69.4L541.0 67.0L540.7 65.7L541.4 64.8L541.0 63.7L540.3 61.7L540.7 60.0L541.3 59.0L542.6 58.2L544.0 57.9L545.6 56.8L546.9 55.1L547.3 53.8L547.4 52.7L547.5 51.6L547.2 45.9L549.2 42.0L550.2 37.3L550.3 36.1L549.9 32.8L549.3 29.5L548.6 27.6L545.7 21.9L545.4 20.8L545.6 19.6L546.3 18.7L547.0 17.2L546.8 15.9L547.0 14.6L547.9 15.3L549.8 15.2L551.6 14.5L552.1 13.3L552.9 12.5L554.2 13.4L555.1 14.1L555.9 15.6L556.8 16.3L558.7 17.6L559.5 18.3L566.5 25.9L568.1 29.0L569.2 30.0L570.3 31.6L574.6 35.9L576.1 37.6L577.5 38.4L579.1 40.0L581.0 41.3L582.7 42.4L584.0 43.0L584.6 43.9L585.4 44.8L588.6 46.6L593.5 48.3L591.7 48.3L592.2 49.3L593.1 50.4L596.9 50.7L598.0 49.9L601.0 49.9L602.2 50.5L601.1 51.2L600.7 52.5L601.8 52.9L602.5 52.0L603.1 50.4L604.0 51.3L604.4 52.4L605.4 53.6L606.6 54.6L607.8 55.0L610.9 55.4L614.6 55.7L616.5 55.0L619.1 52.5L621.0 50.4L622.8 49.2L623.9 48.3L625.7 46.1L626.5 45.3L627.2 44.3L628.3 45.2L628.3 46.7L627.9 47.7L626.6 49.2L626.1 51.1L623.9 53.8L622.9 55.6L622.8 57.1L622.4 58.2L621.9 59.2L622.8 61.8L624.5 63.7L625.2 65.0L625.6 66.1L626.0 67.2L626.6 69.5L627.0 70.5L627.8 71.4L628.8 72.1L626.8 71.2L627.2 72.4L628.6 73.4L630.5 73.6L631.6 74.2L631.1 73.1L632.0 72.2L633.0 71.3L634.1 70.9L635.0 70.1L636.2 70.1ZM256.2 517.9L256.0 519.1L255.7 520.4L254.7 521.8L253.6 522.5L252.4 522.7L251.7 523.7L250.9 524.7L249.7 525.1L248.5 526.5L247.7 527.2L246.1 527.3L245.9 528.4L246.2 529.6L247.0 530.7L245.9 530.8L244.0 533.1L244.0 534.4L245.1 534.4L244.4 535.6L243.3 536.3L242.5 537.1L241.3 537.1L241.0 534.2L241.8 533.2L242.3 531.9L243.2 531.1L242.9 529.0L242.9 527.8L244.1 527.5L245.1 526.4L246.8 525.5L248.1 524.2L247.6 523.1L246.4 522.6L246.2 520.9L248.1 520.6L248.8 521.5L250.2 522.0L251.4 521.2L252.2 519.7L252.8 518.7L253.8 517.8L254.4 516.1L256.2 517.4ZM286.2 472.9L285.6 474.0L284.4 474.5L283.4 475.4L282.8 476.5L281.6 477.6L280.5 477.5L279.9 478.6L280.9 479.6L279.8 480.4L278.4 481.1L279.0 482.0L278.1 481.4L277.0 480.6L276.8 479.5L275.3 479.2L273.9 478.6L275.3 478.3L276.7 478.5L276.0 477.5L276.5 476.5L277.6 475.9L279.0 475.5L280.2 474.9L281.2 474.0L282.0 474.8L283.0 473.2L284.4 472.3L284.2 473.6L285.5 472.3ZM307.3 421.3L306.7 423.6L305.8 424.6L304.5 425.2L303.2 425.3L301.9 424.5L301.1 422.2L300.8 420.7L302.2 420.0L302.8 419.0L304.0 419.3L305.7 420.3L307.3 421.3ZM315.5 408.7L316.0 409.8L316.0 411.5L315.6 413.5L315.7 414.9L315.2 415.9L314.3 417.0L313.7 418.5L314.0 419.6L313.6 421.0L312.4 421.5L311.3 421.5L311.4 420.0L311.2 418.7L312.3 417.8L312.9 416.8L313.3 415.4L313.3 414.1L313.4 412.9L314.1 411.7L314.6 410.7L315.1 409.3ZM296.1 362.7L297.0 364.4L297.0 366.7L297.0 368.0L296.0 369.0L295.5 370.2L294.2 371.5L292.9 372.3L292.8 370.6L291.7 371.0L292.5 369.8L293.7 369.4L292.4 368.9L292.0 367.8L292.3 366.5L292.7 365.4L293.3 364.4L292.6 363.0L293.8 363.3L294.8 362.9L296.1 362.7ZM268.1 359.2L266.8 360.3L266.2 361.2L265.0 361.1L263.4 361.1L262.0 360.8L262.4 359.6L263.2 358.8L262.9 357.7L263.2 356.5L264.2 357.3L265.9 356.5L267.0 356.8L267.3 358.4L268.1 359.2ZM401.9 307.0L402.2 308.1L401.5 309.8L400.3 311.1L399.7 312.1L399.5 313.3L400.1 314.7L400.7 315.6L399.8 316.5L398.6 317.0L397.5 318.0L396.4 318.2L395.3 317.5L394.5 316.2L394.9 314.6L397.4 311.3L398.3 310.7L399.0 309.6L400.1 308.7L401.0 307.7L401.9 307.0ZM280.6 306.7L281.1 307.8L280.5 309.5L279.5 310.4L279.1 312.0L279.2 313.5L279.0 314.6L277.9 315.2L278.3 313.8L277.5 313.0L277.0 314.1L275.7 313.8L276.8 312.2L277.5 311.0L277.4 309.4L277.1 308.0L277.8 305.9L279.0 306.0L280.1 305.1L281.2 304.9L281.4 306.3ZM477.4 213.5L479.2 213.3L479.9 214.4L478.8 216.4L478.2 217.9L475.4 220.0L473.1 220.9L472.0 220.5L473.3 219.7L473.6 217.9L474.5 216.7L474.2 215.5L472.7 216.0L472.4 214.6L472.6 213.5L473.7 211.7L474.5 210.5L476.1 208.9L477.6 207.0L478.7 206.8L478.4 208.9L478.0 210.5L477.0 212.7L477.0 214.0Z"/></defs>
  <g mask="url(#h4Mask)"><path d="M587.4 -20.0L588.3 -16.1L589.2 -11.6L587.7 -6.8L587.1 -3.7L586.0 -1.4L585.7 -6.6L584.6 -10.3L584.2 -13.5L582.7 -15.7L577.6 -16.6L572.8 -16.9L571.0 -18.7L568.6 -19.9L565.2 -18.0L563.5 -15.6L562.4 -13.0L561.3 -10.2L559.2 -3.0L558.0 -0.6L556.4 1.7L553.9 -1.0L552.9 -5.2L551.0 -12.8L551.7 -19.3ZM88.2 580.0L90.7 576.1L92.4 573.9L93.8 571.4L95.2 568.3L96.9 565.5L104.0 562.1L105.8 559.7L108.9 559.0L111.0 561.5L114.6 563.6L116.3 567.1L114.7 569.2L113.7 573.3L114.1 576.1L114.1 579.0ZM475.7 -20.0L474.7 -15.3L471.9 -13.1L469.7 -7.4L462.3 1.3L460.5 4.3L454.8 9.1L448.7 15.8L441.2 21.8L439.8 24.3L436.9 27.0L433.7 31.2L429.2 35.4L428.2 38.2L423.3 41.5L420.9 43.3L413.4 54.2L412.3 57.9L407.5 61.9L404.7 66.2L400.0 68.9L395.1 72.5L383.4 79.3L380.2 81.8L373.6 85.0L371.0 85.0L365.3 86.8L361.6 88.6L358.1 85.6L355.2 86.0L351.8 83.7L348.9 83.9L342.9 83.5L343.6 73.9L336.9 77.2L333.4 77.8L336.5 72.9L331.8 73.5L325.7 80.5L323.0 85.2L320.8 86.5L317.9 90.5L315.0 90.0L309.1 89.2L310.8 93.3L308.5 98.6L305.0 99.5L299.5 101.6L296.5 104.8L294.1 106.2L291.0 110.2L289.9 112.7L287.3 115.2L285.7 118.3L285.6 121.0L287.3 123.8L286.3 131.1L287.0 136.2L278.2 141.8L276.1 143.5L273.1 148.1L269.5 149.8L267.3 151.7L264.3 152.8L262.2 156.1L260.1 157.9L257.5 159.0L251.2 160.5L248.1 161.5L246.0 164.2L239.5 167.3L239.0 173.2L239.0 175.9L237.0 177.6L235.4 180.4L237.9 183.6L242.3 185.0L248.3 191.2L251.6 193.4L254.3 195.3L257.1 198.6L262.4 210.7L267.5 218.4L271.9 224.1L278.1 235.0L279.9 240.8L280.1 244.4L281.1 249.4L280.2 252.2L280.5 256.7L279.4 260.7L279.3 264.0L279.6 268.0L283.3 268.0L283.0 270.8L281.3 277.8L279.9 282.9L277.9 287.4L275.4 291.5L272.4 293.1L266.3 293.9L262.9 293.2L260.1 293.7L258.0 296.0L258.6 299.9L254.9 298.8L252.2 298.7L249.7 295.8L246.1 297.3L242.6 297.6L241.5 300.6L242.7 303.9L239.4 302.7L237.4 300.6L235.5 303.3L237.5 306.5L235.8 308.5L234.1 310.9L230.8 308.7L232.7 305.5L232.5 303.0L227.7 307.0L224.8 311.5L222.6 310.0L218.6 312.5L216.8 314.9L216.3 311.8L212.5 307.5L211.0 305.2L214.5 304.6L217.0 302.4L214.4 301.2L213.9 298.2L212.4 295.2L211.6 292.2L213.8 287.9L215.3 284.1L217.9 282.0L215.8 280.0L218.3 277.1L220.8 275.6L221.6 272.9L219.3 271.5L220.4 269.0L218.2 266.6L217.4 263.0L217.1 260.2L217.1 256.5L216.3 253.6L215.9 250.6L210.2 250.8L208.7 248.5L209.9 245.9L212.9 243.5L215.8 242.2L220.2 243.5L223.5 246.6L226.1 244.9L224.2 243.1L222.4 239.6L221.5 237.2L222.5 234.4L220.5 231.3L219.6 227.5L217.9 224.7L218.8 222.0L213.3 218.7L209.7 220.0L207.8 222.3L206.3 218.9L200.2 215.8L198.1 217.6L196.1 220.4L193.2 222.7L190.2 219.6L185.6 218.6L183.1 217.2L187.6 214.4L183.3 213.3L178.5 212.7L180.7 209.1L180.7 206.2L182.8 202.4L184.8 200.4L190.1 197.4L194.1 197.2L189.9 195.3L187.0 193.7L192.3 180.6L191.5 176.9L191.3 174.2L187.3 172.7L180.5 169.5L178.5 167.9L177.5 170.8L174.8 169.0L170.4 165.0L169.7 161.5L167.4 163.5L163.8 165.7L156.3 166.2L153.9 164.6L152.4 167.2L147.3 167.8L144.6 169.8L140.4 170.2L136.2 172.2L125.1 178.5L122.8 181.2L120.5 184.3L117.4 186.9L114.8 188.5L112.2 188.1L109.8 189.6L107.3 192.9L103.0 193.6L100.5 195.3L98.6 193.5L98.3 190.6L101.7 189.5L110.8 185.4L109.7 182.4L112.6 179.0L107.2 178.3L103.8 178.2L102.3 174.4L104.9 171.6L107.2 169.9L107.3 165.6L113.5 162.7L115.0 160.1L117.4 157.7L122.0 151.7L123.6 147.9L121.8 145.1L114.8 138.7L114.2 135.1L112.7 137.7L109.1 138.6L99.8 137.1L97.9 138.7L96.0 141.2L92.5 143.9L84.6 155.2L82.2 155.9L70.9 161.7L65.2 164.0L60.8 168.1L59.3 170.5L58.0 173.3L57.2 177.4L53.2 182.4L50.4 183.9L46.9 184.1L44.1 183.6L40.8 185.2L37.0 186.6L33.7 183.2L31.3 182.3L27.6 183.2L22.0 192.4L20.7 196.7L22.9 204.0L25.4 207.0L30.8 210.4L42.3 212.8L45.0 212.0L47.9 212.0L51.0 214.2L52.9 218.0L53.1 220.6L54.2 223.5L52.1 225.1L51.3 229.0L51.3 233.4L54.8 237.0L58.6 238.6L62.2 239.0L68.9 238.2L71.7 235.6L71.6 232.9L77.6 229.0L80.9 225.6L90.5 219.9L97.1 222.8L100.8 226.2L104.5 226.8L107.1 228.5L110.0 230.0L113.8 230.1L117.0 230.4L119.1 228.1L121.5 230.1L125.2 231.5L128.6 231.4L132.4 231.5L130.3 233.8L130.6 237.5L127.6 240.6L129.2 243.9L125.3 246.9L122.6 245.6L118.9 243.2L116.3 243.5L110.6 246.8L105.0 249.5L99.1 251.6L95.7 253.3L93.4 252.2L93.5 254.9L93.7 257.4L91.1 257.1L89.0 260.2L89.0 264.8L85.5 266.4L82.8 267.9L81.7 264.3L78.1 263.9L76.2 266.2L78.1 268.9L75.4 273.1L73.7 276.4L71.2 279.0L68.1 280.5L65.6 283.7L63.8 286.7L61.7 288.2L60.0 293.3L57.0 296.1L55.9 300.5L56.7 303.2L60.0 303.1L65.1 307.7L69.2 310.0L73.3 311.3L78.5 314.6L81.2 318.8L83.5 327.0L85.0 331.0L87.6 337.2L90.2 344.0L93.1 350.0L93.8 354.6L92.8 359.5L95.7 362.1L102.4 365.1L104.8 367.4L104.8 371.8L106.7 374.1L110.8 376.0L114.2 380.1L114.9 385.4L110.8 385.2L103.7 381.2L99.2 381.7L95.4 380.9L91.4 376.5L88.6 375.2L85.5 374.5L78.2 378.3L74.9 379.1L78.4 379.9L81.7 378.7L85.0 376.9L89.8 377.9L91.3 382.3L94.6 384.1L97.2 385.0L100.5 387.4L103.7 391.3L110.4 395.8L113.2 400.0L114.2 402.7L115.2 406.6L112.8 407.9L107.5 408.7L105.2 410.1L102.7 412.5L96.0 416.3L94.6 418.7L92.1 421.8L87.9 420.8L83.9 420.9L79.5 423.7L85.0 423.2L87.9 427.8L93.9 427.1L99.5 423.2L103.4 423.8L110.8 431.9L113.7 432.7L116.6 434.2L119.6 434.9L115.8 437.3L110.8 442.6L108.6 443.9L111.1 444.6L114.0 442.1L116.6 442.0L117.1 445.2L116.0 454.8L113.3 452.3L110.3 452.0L107.7 452.0L105.8 454.9L110.5 458.1L110.0 460.7L109.7 464.7L107.3 466.1L107.8 471.3L109.2 475.5L103.8 479.2L100.7 476.1L98.2 477.6L96.8 481.2L95.1 484.4L91.9 485.1L92.4 488.3L89.1 492.3L88.7 495.1L87.9 499.4L85.9 503.8L82.5 508.2L80.2 509.8L77.2 515.5L76.3 518.3L76.1 521.3L73.5 523.6L71.5 521.0L70.1 517.9L67.8 519.7L65.1 518.2L65.9 521.1L68.1 522.9L70.5 527.2L71.5 530.4L67.4 533.0L64.7 536.0L62.4 537.9L59.2 537.7L55.3 536.1L58.1 540.1L61.4 540.6L65.9 539.3L65.8 544.2L64.4 547.5L64.1 550.4L65.9 554.6L63.2 555.4L59.8 554.3L56.3 554.2L56.0 556.8L58.5 560.1L52.9 560.4L50.4 563.0L51.3 566.3L48.4 568.8L45.9 570.5L46.2 573.3L44.8 576.6L39.4 577.2L36.9 578.0L34.7 576.5L30.8 578.3L-20.0 580.0L-20.0 -20.0ZM254.6 521.8L251.7 524.5L247.8 527.1L246.0 529.1L244.3 532.5L244.6 535.3L241.3 536.8L241.4 534.0L242.9 531.1L242.9 527.7L247.3 524.4L246.6 521.2L249.5 521.9L251.5 520.2L253.6 517.9L256.2 517.5L254.6 521.8ZM212.4 344.3L209.1 342.8L212.6 338.0L220.4 335.6L224.9 336.5L225.0 340.1L220.7 343.1L217.9 344.0L212.4 344.3Z" fill="url(#h4DotS)" opacity=".38"/></g>
  <use href="#h4Jp" fill="#14263F" fill-opacity=".85"/>
  <use href="#h4Jp" fill="url(#h4Dot)" opacity=".55"/>
  <use href="#h4Jp" fill="none" stroke="#55D5F4" stroke-width="1.3" stroke-linejoin="round" filter="url(#h4Glow)"/>
  <g class="h4-cities" fill="#BDF1FF"><g class="h4-city"><circle class="g" cx="504.2" cy="277.8" r="7.800000000000001"/><circle cx="504.2" cy="277.8" r="2.6"/></g><g class="h4-city"><circle class="g" cx="412.7" cy="304.8" r="6"/><circle cx="412.7" cy="304.8" r="2"/></g><g class="h4-city"><circle class="g" cx="540.5" cy="78.8" r="6"/><circle cx="540.5" cy="78.8" r="2"/></g><g class="h4-city"><circle class="g" cx="301.3" cy="334.5" r="6"/><circle cx="301.3" cy="334.5" r="2"/></g></g>
  <g class="h4-d"><path d="M171 284Q320 296 436 112" fill="none" stroke="url(#h4Trail)" stroke-width="7" stroke-linecap="round" filter="url(#h4Soft)" opacity=".7"/>
  <path d="M171 284Q320 296 436 112" fill="none" stroke="url(#h4Trail)" stroke-width="2.2" stroke-linecap="round"/>
  <path class="h4-spark" d="M171 284Q320 296 436 112" fill="none" stroke="#E8FBFF" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="26 520" pathLength="546"/>
  <g transform="translate(448 104) rotate(-33)"><g class="h4-plane"><path d="M30 0C28-2 24-3 18-3H5L-7-21h-6l5 18H-19l-6-8h-4l2 9-1 1 1 1-2 9h4l6-8H-8l-5 18h6L5 3H18C24 3 28 2 30 0Z" fill="#55D5F4" filter="url(#h4Soft)" opacity=".8" transform="scale(1.15)"/><path d="M30 0C28-2 24-3 18-3H5L-7-21h-6l5 18H-19l-6-8h-4l2 9-1 1 1 1-2 9h4l6-8H-8l-5 18h6L5 3H18C24 3 28 2 30 0Z" fill="#EFFCFF" transform="scale(1.15)"/></g></g>
</g></svg>`;
/* Chibi & Miya memperkenalkan diri. HP: di area peta. Layar lebar: berdampingan di bawah tombol mulai. */
const H4_CHIBI = () => MK.say('chibi-traveler', '<b class="mk-t">Hai, aku Chibi Chan!</b><span>Aku pemandu jalurmu: kerja, seleksi, sampai berangkat ke Jepang.</span>');
const H4_MIYA = side => MK.say('miya-kimono', '<b class="mk-t">Hajimemashite, aku Miya Chan!</b><span>Aku temani kamu belajar bahasa Jepang, dari hiragana sampai N4.</span>', { side });
function homeHero(nx) {
  return `<section class="h4" aria-labelledby="h4H">
    <div class="h4-grid">
      <div class="h4-copy">
        <div class="h4-brand"><span class="h4-logo jp" aria-hidden="true">日</span><span><b>NICHIYOUBI</b><small>PERSIAPAN KARIER KE JEPANG</small></span></div>
        <h1 class="h4-h" id="h4H">Selamat datang<br>di <span>NichiYoubi.</span></h1>
        <p class="h4-p">Platform pembelajaran dan persiapan karier ke Jepang. Pelajari bahasa, pahami jalur IM Japan, Ikusei Shuro dan Tokutei Ginou, serta persiapkan dirimu untuk dunia kerja di Jepang.</p>
        <a class="h4-cta" href="${nx.href}"><b>${ic('play', 18)}Mulai Perjalananmu</b><small>Temukan langkah pertama yang harus kamu pelajari.</small></a>
        <div class="h4-duo">${H4_CHIBI()}${H4_MIYA()}</div>
      </div>
      <div class="h4-visual">${H4_MAP}<div class="h4-chibi">${H4_CHIBI()}</div><div class="h4-miya">${H4_MIYA('r')}</div></div>
    </div>
    <nav class="h4-cats" aria-label="Kategori utama">${H4_CATS.map(h4Cat).join('')}</nav>
    <p class="h4-tag">Kenali Jalurnya. Kuasai Ilmunya. Raih Kesempatannya.</p>
  </section>`;
}

/* ---------- pilih titik mulai belajar bahasa (dari kartu sambutan Beranda) ---------- */
V['mulai-bahasa'] = () => {
  const first = L => (level(L).modules || []).find(id => D.mods[id]);
  const opts = [
    { ic: 'あ', t: 'Mulai dari awal', p: 'Belum bisa sama sekali. Mulai dari pengenalan, hiragana, dan katakana.', lid: 'lv2' },
    { ic: 'N5', t: 'Level N5', p: 'Sudah bisa hiragana dan katakana. Lanjut kosakata, kanji, dan tata bahasa N5.', lid: 'lv3' },
    { ic: 'N4', t: 'Level N4', p: 'Sudah setara N5. Lanjut tata bahasa, kanji, dan percakapan N4 atau JFT-Basic.', lid: 'lv4' }
  ].map(o => Object.assign(o, { id: first(o.lid) })).filter(o => o.id);
  return `<section class="mkj-head"><a class="mkj-crumb" href="#home"><span class="jp">日本語</span> Belajar Bahasa Jepang</a></section>
  <section class="sec" style="margin-top:14px">
    <div class="mkj-ask">${MK.img('chibi-guru')}<div class="mkj-b"><span class="mkj-lbl">Chibi bertanya:</span><h2 class="mkj-q">Mau mulai dari level mana?</h2><span class="mkj-why">Pilih yang sesuai kemampuanmu sekarang. Kamu bisa pindah level kapan saja.</span></div></div>
    <div class="mkm-opts">${opts.map(o => { const m = D.mods[o.id]; return `<a class="mkm-opt" href="#mod-${o.id}"><span class="mkm-ic jp" aria-hidden="true">${o.ic}</span><span class="mkm-t"><b>${esc(o.t)}</b><span>${esc(o.p)}</span><span class="mkm-m">Modul pertama: ${esc(m.title)}${m.locked ? ' · Premium' : ''}</span></span><span class="mkm-ar" aria-hidden="true">›</span></a>`; }).join('')}${n3Soon() ? `<a class="mkm-opt soon" href="#n3"><span class="mkm-ic jp" aria-hidden="true">N3</span><span class="mkm-t"><b>Level N3</b><span>Lanjutan setelah N4. Lihat dulu materi yang sedang disiapkan.</span><span class="mkm-m">Segera hadir</span></span><span class="mkm-ar" aria-hidden="true">›</span></a>` : ''}</div>
  </section>${foot()}`;
};

/* halaman yang terbuka saat kartu N3 ditekan */
V.n3 = () => {
  const c = n3Soon(); if (!c) return V.notfound();
  return `${head({ crumb: '<a href="#belajar">Bahasa Jepang</a> / N3', jp: c.jp, kana: c.kana, title: c.title, sub: 'Materi lanjutan setelah N4.' })}
  <div class="row" style="margin:12px 0 4px">${SOON}<span class="chip">Tambahan</span></div>
  <div class="sec">${MK.say('miya-sekolah', '<b class="mk-t">Materi N3 sedang disiapkan.</b><span>Sambil menunggu, kuatkan dulu N4 bersamaku, ya!</span>')}</div>
  <section class="sec"><h2 class="h20">Yang akan kamu pelajari</h2><div class="card">${n3Rows(c.topics)}</div></section>
  ${(c.extra || []).length ? `<section class="sec"><h2 class="h20">Materi tambahan</h2><div class="card">${n3Rows(c.extra)}</div></section>` : ''}
  <section class="sec"><h2 class="h20">Siapa yang perlu N3?</h2><div class="card"><ul class="plain">${c.forWho.map(t => `<li>${esc(t)}</li>`).join('')}</ul>${srcLinks(c.sources)}</div></section>
  <div class="row" style="margin-top:22px"><a class="btn pri" href="#level-lv4">Belajar N4 dulu ${ic('arrow', 16)}</a><a class="btn" href="#belajar">Semua materi bahasa</a></div>${foot()}`;
};

/* tombol ke halaman pilih level di atas; dipakai semua halaman penjelasan program (IM Japan, Ikusei Shuro, Tokutei Ginou).
   Dipasang dua kali per halaman: di bawah judul, dan di akhir isi (end = true) */
const startJp = end => `<a class="mkm-go${end ? ' end' : ''}" href="#mulai-bahasa"><span class="mkm-ic jp" aria-hidden="true">あ</span><span class="mkm-t"><b>Mulai dari sini</b><span>Belajar bahasa Jepang, pilih levelmu</span></span>${ic('arrow', 20)}</a>`;

/* Beranda: dua menu. "Bidang SSW" selalu tertutup saat Beranda dibuka, jadi nama bidang baru terlihat setelah ditekan;
   tiap bidang membuka kotaknya di halaman Bidang & Spesialisasi (bidGo = bidang yang dituju) */
let homeBid = false, bidGo = null;
const homeMenu = () => `<section class="sec hmenu">
    <div class="hm-box"><button type="button" class="mkm-opt hm-top" data-act="hmenu" aria-expanded="${homeBid}" aria-controls="hmBid"><span class="mkm-ic" aria-hidden="true">${ic('helmet', 22)}</span><span class="mkm-t"><b>Bidang SSW</b><span>Tekan untuk memilih bidang atau spesialisasi</span></span><span class="hm-ch" aria-hidden="true"></span></button>
      <div id="hmBid" class="hm-list" ${homeBid ? '' : 'hidden'}>${Object.entries(level('lv6').tracks).map(([k, t]) => `<button type="button" data-act="hbid" data-v="${k}"><span class="jp">${esc(t.jp)}</span><b>${esc(t.title)}</b><span class="tiny">${t.modules.length} modul</span></button>`).join('')}</div></div>
    <a class="mkm-opt" href="#karier"><span class="mkm-ic" aria-hidden="true">${ic('brief', 22)}</span><span class="mkm-t"><b>Japan Career</b><span>Lowongan kerja Tokutei Ginou</span></span><span class="mkm-ar" aria-hidden="true">›</span></a>
  </section>`;

/* ---------- halaman ---------- */
V.home = () => {
  const pct = overallPct(), nx = nextAction(), st = S();
  const learning = Object.entries(st.lessons).filter(([id, v]) => v.status === 'prog' && D.mods[id]).sort((a, b) => b[1].at - a[1].at).slice(0, 4).map(([id]) => id);
  const days7 = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; return { k, on: !!st.days[k], l: ['M', 'S', 'S', 'R', 'K', 'J', 'S'][d.getDay()] }; });
  const lv5 = level('lv5');
  /* 3 pilihan sambutan: langsung membuka halaman sesuai labelnya */
  const firstJp = level('lv2').modules.find(id => D.mods[id]) || 'l0-pengenalan';
  const lastMod = st.last && D.mods[st.last] ? st.last : (learning[0] || null);
  const hkOpts = [{ ic: 'あ', t: 'Mulai belajar bahasa Jepang', href: '#mulai-bahasa' }, { ic: '道', t: 'Cari jalur kerja yang cocok', href: '#cek-jalur' }, { ic: '▶', t: 'Lanjutkan materi terakhirku', href: '#mod-' + (lastMod || firstJp) }];
  setTimeout(() => MK.helloInit());
  return `${MK.hello({ map: H4_MAP, opts: hkOpts, sel: lastMod ? 2 : 0 })}
  ${MK.helloStreak(days7, st.days)}
  ${!Auth.state.entitled && shopOn() ? `<a class="card pcstrip sec" href="#premium"><span><b>Gratis atau Premium?</b><br><span class="small mute">Lihat apa saja yang kamu dapat di tiap paket.</span></span>${ic('arrow', 20)}</a>` : ''}
  <section class="sec ringbox">${ring(pct, 116)}<div style="flex:1"><div class="tiny">Progres keseluruhan</div><h3 style="margin:4px 0 10px">${D.levels.levels.filter(L => levelPct(L) >= 100).length} dari 8 level selesai</h3>
      
      ${st.target ? (() => { const left = Math.ceil((new Date(st.target.date + 'T00:00') - new Date(Store.today() + 'T00:00')) / 864e5); return `<a class="tcard" href="#catatan">${ic('target', 18)}<span><b>${esc(st.target.label)}</b><br><span class="tiny">${left >= 0 ? left + ' hari lagi' : 'Tanggal target lewat'} · ${fmtDate(st.target.date)}</span></span></a>`; })() : `<a class="tcard" href="#catatan">${ic('target', 18)}<span>Pasang target belajar<br><span class="tiny">mis. JLPT N4 Juli 2027</span></span></a>`}
  </div></section>
  <section class="sec"><div class="row between"><h2>Roadmap utama</h2><a href="#roadmap" class="small">Lihat semua level →</a></div>
    <div class="strip">${D.levels.levels.map(L => { const s = levelStatus(L), p = levelPct(L); return `<a href="#level-${L.id}" class="${s}"><span class="st ${s} ${nx.level && nx.level.id === L.id ? 'next' : ''}" style="--p:${p}%">${s === 'done' ? ic('check', 18) : L.no}</span><span>${esc(L.title)}</span><span class="tiny">${p}%</span></a>`; }).join('')}</div>
  </section>
  <a class="card imbanner sec" href="#im"><span class="imbadge">${ic('flag', 22)}</span><span><b>Jalur IM Japan — Panduan dari Nol Sampai ke Jepang</b><br><span class="small mute">Info resmi program Kemnaker–IM Japan, roadmap seleksi interaktif, latihan matematika, fisik, bahasa, dan wawancara.</span></span>${ic('arrow', 20)}</a>
  <section class="sec grid g2">
    ${Object.entries(lv5.branches).map(([k, b]) => { const on = S().path === k; const c = b.checklist.filter((_, i) => Store.check('b-' + k, i)).length; return `<a class="card pcard ${on ? 'on' : ''}" href="#${b.page}"><div class="row between"><span class="jp" style="font-size:26px">${esc(b.jp)}</span>${on ? '<span class="chip prog">Jalur pilihanmu</span>' : ''}</div><h3>${esc(b.title)}</h3><p class="small mute">${esc(b.topics.slice(0, 3).join(' · '))}</p>${bar(Math.round(c / b.checklist.length * 100))}<span class="tiny">Checklist jalur ${c}/${b.checklist.length}</span></a>`; }).join('')}
  </section>
  ${homeMenu()}
  <section class="sec grid g2" style="align-items:start">
    <div class="card"><h2 class="h20">Sedang dipelajari</h2>${learning.length ? modList(learning) : '<p class="mute small">Belum ada modul yang sedang dibuka. Mulai dari tombol Lanjutkan di atas.</p>'}</div>
    <div class="card"><h2 class="h20">Informasi regulasi terbaru</h2><ul class="news">${D.news.items.slice(0, 5).map(n => { const s = srcMap()[n.source]; return `<li><time>${fmtDate(n.date)}</time><span>${esc(n.title)}${s ? ` · <a href="${escUrl(s.url)}" target="_blank" rel="noopener">${esc(s.org.split(' (')[0].split(' —')[0])}</a>` : ''}</span></li>`; }).join('')}</ul></div>
  </section>
  <section class="sec card"><div class="row between"><h2 class="h20">Sumber informasi resmi</h2><a href="#sumber" class="small">Semua sumber →</a></div><div class="srcgrid">${['isa-ikusei', 'isa-policy', 'jft', 'mhlw-law', 'kp2mi', 'jlpt'].map(id => srcMap()[id]).filter(Boolean).map(s => `<a href="${escUrl(s.url)}" target="_blank" rel="noopener"><b>${esc(s.org.split(' (')[0].split(' —')[0])}</b><span class="tiny">${esc(s.title)}</span></a>`).join('')}</div></section>
  <div id="installBox"></div>${foot()}`;
};

const n3Node = () => { const c = n3Soon(); return c ? `<li class="n3-node"><a class="node" href="#n3"><span class="st" aria-hidden="true">N3</span><span class="nb"><span class="tiny">Tambahan setelah Level 4</span><br><span class="nt">${esc(c.title)}</span> <span class="nj jp">${esc(c.jp)}</span><span class="small mute" style="display:block;margin-top:4px">Tidak wajib untuk lanjut ke Level 5.</span><span class="nm">${SOON}</span></span></a></li>` : ''; };
V.roadmap = () => {
  const nx = nextAction();
  return `${head({ jp: '道のり', kana: 'みちのり', romaji: 'michinori', title: 'Roadmap 8 Level', sub: 'Dari nol sampai bekerja di Jepang. Setiap level punya tujuan, modul, checklist, evaluasi, dan syarat lanjut. Level terkunci tetap bisa dibuka untuk dibaca.' })}
  <div class="legend"><span><i style="background:var(--blue);border-color:var(--blue)"></i>Selesai</span><span><i style="border-color:var(--blue)"></i>Sedang dipelajari</span><span><i style="border-color:var(--mute)"></i>Belum dimulai</span><span><i></i>Terkunci</span><span><i style="border-color:var(--red)"></i>Berikutnya</span></div>
  <ol class="lvlist">${D.levels.levels.map(L => {
    const s = levelStatus(L), p = levelPct(L), isN = nx.level && nx.level.id === L.id;
    let extra = '';
    if (L.branches) extra = `<div class="forks">${Object.entries(L.branches).map(([k, b]) => `<span class="fk ${S().path === k ? 'on' : ''}"><span class="jp">${esc(b.jp)}</span> ${esc(b.title.split(' · ')[0])}</span>`).join('')}</div>`;
    if (L.tracks) extra = `<div class="forks">${Object.entries(L.tracks).map(([k, t]) => `<span class="fk ${trackOf() === k ? 'on' : ''}"><span class="jp">${esc(t.jp)}</span> ${esc(t.title)}</span>`).join('')}</div>`;
    return `<li><a class="node ${s === 'lock' ? 'locked' : ''} ${isN ? 'isnext' : ''}" href="#level-${L.id}"><span class="st ${s} ${isN ? 'next' : ''}" style="--p:${p}%">${s === 'done' ? ic('check', 18) : s === 'lock' ? ic('lock', 16) : L.no}</span><span class="nb"><span class="tiny">Level ${L.no}</span><br><span class="nt">${esc(L.title)}</span> <span class="nj jp">${esc(L.jp)}</span><span class="small mute" style="display:block;margin-top:4px">${esc(L.goal)}</span>${extra}<span class="nm">${chipSt(s, p)}<span class="chip">${esc(L.estimate)}</span>${L.starter ? '<span class="chip impl">Paket awal</span>' : ''}${L.premium ? (Auth.state.entitled ? '<span class="chip premon">★ Premium aktif</span>' : `<span class="chip prem">${ic('lock', 12)}Premium</span>`) : '<span class="chip set">Gratis</span>'}</span>${bar(p)}</span></a></li>${L.id === 'lv4' ? n3Node() : ''}`;
  }).join('')}</ol>${foot()}`;
};

V.level = id => {
  const L = level(id); if (!L) return V.notfound();
  const P2 = levelParts(L), s = levelStatus(L), i = D.levels.levels.indexOf(L), prev = D.levels.levels[i - 1], next = D.levels.levels[i + 1];
  const best = Store.evalScore(L.id);
  let choose = '';
  if (L.branches) choose = `<section class="sec"><h2 class="h20">Pilih jalur</h2>${pathPicker()}${S().path ? (() => { const b = L.branches[S().path]; return `<div class="card" style="margin-top:14px"><h3>Materi ${esc(b.title)}</h3><ul class="planned" style="margin-top:10px">${b.topics.map(t => `<li>${esc(t)}</li>`).join('')}</ul><a class="btn pri" style="margin-top:12px" href="#${b.page}">Pelajari: ${esc(b.title)} ${ic('arrow', 16)}</a><p class="tiny" style="margin-top:8px">Halaman jalur berisi aturan resmi beserta sumber dan tanggal pemeriksaan.</p></div>`; })() : ''}</section>`;
  if (L.tracks) choose = `<section class="sec"><h2 class="h20">Pilih spesialisasi</h2>${trackPicker()}<p class="tiny" style="margin-top:8px">Bidang resmi lainnya menyusul.</p></section>`;
  return `${head({ crumb: `<a href="#roadmap">Roadmap</a> / Level ${L.no}`, jp: L.jp, romaji: L.romaji, title: `Level ${L.no} · ${L.title}` })}
  <div class="row" style="margin:12px 0 10px">${chipSt(s, P2.pct)}<span class="chip">Estimasi ${esc(L.estimate)}</span>${L.starter ? '<span class="chip impl">Paket awal — materi terus ditambah</span>' : ''}</div>${bar(P2.pct, 460)}
  ${levelMods(L).some(locked) ? `<div class="card premcard" style="margin-top:14px"><div class="row between"><b>${ic('lock', 16)} ${L.premium ? `Level ini termasuk ${esc(Auth.productName())}` : `${levelMods(L).filter(locked).map(x => esc(D.mods[x].title)).join(', ')} termasuk ${esc(Auth.productName())}`}</b><a class="btn pri sm" href="#akun">${Auth.state.user ? 'Aktivasi kode' : 'Masuk / Daftar'}</a></div><p class="small mute">${L.premium ? 'Tujuan, checklist, dan daftar modul tetap bisa kamu lihat. Isi modul dan evaluasi terbuka setelah aktivasi.' : 'Modul lain di level ini tetap gratis, termasuk evaluasinya. Modul bertanda Premium terbuka setelah aktivasi.'}</p></div>` : ''}
  ${s === 'lock' && prev ? `<div class="note" style="margin-top:14px">Selesaikan dulu <a href="#level-${prev.id}">Level ${prev.no} · ${esc(prev.title)}</a>. Kamu tetap boleh membaca level ini.</div>` : ''}
  <div class="grid g2" style="margin-top:18px;align-items:start"><div class="card"><div class="tiny">Tujuan pembelajaran</div><p>${esc(L.goal)}</p></div><div class="card"><div class="tiny">Syarat lanjut ke level berikutnya</div><p>${esc(L.unlock)}</p></div></div>
  ${choose}
  ${P2.mods.length ? `<section class="sec"><h2 class="h20">Modul (${P2.mods.filter(m => modState(m) === 'done').length}/${P2.mods.length})</h2><div class="card">${modList(P2.mods)}</div></section>` : ''}
  ${bonusBlock(L)}
  ${P2.checks.length ? `<section class="sec"><h2 class="h20">Checklist</h2><div class="card">${checkList(P2.checks)}</div></section>` : ''}
  <section class="sec"><h2 class="h20">Evaluasi level</h2><div class="card row between"><div><p class="small mute">${L.branches ? '6 soal tentang jalur pilihanmu' : '10 soal acak dari semua modul level ini'} · lulus ≥${D.levels.passScore}%</p><p>${best != null ? `Skor terbaik: <b>${esc(best)}%</b> ${best >= D.levels.passScore ? '<span class="chip done">Lulus</span>' : ''}` : 'Belum pernah dicoba.'}</p></div><a class="btn pri" href="#eval-${L.id}" ${P2.need ? 'aria-disabled="true" data-act="needchoice"' : ''}>${ic('pen', 18)}Mulai evaluasi</a></div></section>
  <div class="row" style="margin-top:22px">${prev ? `<a class="btn" href="#level-${prev.id}">← Level ${prev.no}</a>` : ''}${next ? `<a class="btn" href="#level-${next.id}">Level ${next.no} →</a>` : ''}</div>${foot()}`;
};

V.eval = id => {
  const L = level(id); if (!L) return V.notfound();
  if (L.premium && levelMods(L).some(locked)) return paywall(null, L); /* level gratis dengan sebagian modul premium: evaluasi tetap terbuka, soal dari modul yang terbuka */
  if ((L.branches && !S().path) || (L.tracks && !trackOf())) return `${head({ crumb: `<a href="#level-${id}">Level ${L.no}</a> / Evaluasi`, jp: '評価', romaji: 'hyōka', title: 'Evaluasi Level ' + L.no })}<div class="note">Pilih ${L.branches ? 'jalur' : 'spesialisasi'} dulu di <a href="#level-${id}">halaman level</a>.</div>`;
  const gen = () => { const p = shuffle(levelPool(L)); return L.branches ? p : p.slice(0, 10); };
  setTimeout(() => Engine.start($('#evq'), gen(), { mode: 'exam', regen: gen, next: '#level-' + id, onDone: sc => { Store.setEval(id, sc); return sc >= D.levels.passScore ? 'Evaluasi level tercatat lulus.' : ''; } }));
  return `${head({ crumb: `<a href="#roadmap">Roadmap</a> / <a href="#level-${id}">Level ${L.no}</a> / Evaluasi`, jp: '評価', kana: 'ひょうか', romaji: 'hyōka', title: `Evaluasi · ${L.title}`, sub: 'Jawab semua soal lalu kumpulkan. Pembahasan muncul setelah dinilai. Soal orisinal NICHIYOUBI, bukan soal resmi.' })}<div id="evq" class="sec"></div>${foot()}`;
};

V.mod = id => {
  const m = D.mods[id]; if (!m) return V.notfound();
  if (m.deck) return V.fc(id);
  if (m.locked) return paywall(m);
  tidy(m);
  Store.touchLesson(id);
  const L = level(D.modLevel[id]); const ids = L ? ((L.bonus || []).includes(id) ? L.bonus : L.tracks ? L.tracks[m.track || trackOf() || 'konstruksi'].modules : L.modules) : [id];
  const i = ids.indexOf(id), prev = ids[i - 1], next = ids[i + 1], s = Store.lesson(id);
  const kgrid = (rows, cls = '') => `<div class="kgrid ${cls}">${rows.map(c => c ? `<button type="button" data-act="say" data-t="${esc(c[0])}"><b class="jp">${esc(c[0])}</b><small>${esc(c[1])}</small></button>` : '<span></span>').join('')}</div>`;
  const qs = () => modQs(m);
  /* batas lulus per modul: m.pass (mis. 60 = benar 2 dari 3 soal di modul sebelum Hiragana), selain itu 70% */
  const passMk = m.pass || 70, nQ = qs().length, passLbl = m.pass && nQ ? `benar minimal ${Math.ceil(passMk * nQ / 100)} dari ${nQ} soal` : '';
  setTimeout(() => { const b = $('#quiz'); if (b) Engine.start(b, qs(), { step: true, title: m.title, regen: qs, pass: passMk, passLabel: passLbl, next: next ? '#mod-' + next : (L ? '#level-' + L.id : '#belajar'), onDone: sc => { if (sc >= passMk) { Store.finishLesson(id, sc); return 'Modul ditandai selesai.'; } return ''; } }); });
  return `${head({ crumb: L ? `<a href="#roadmap">Roadmap</a> / <a href="#level-${L.id}">Level ${L.no} · ${esc(L.title)}</a>` : '', jp: m.jp, kana: m.kana, romaji: npMod(id) ? '' : m.romaji, title: m.title, prem: m.premium, art: MK.headArt(m) })}
  <div class="row" style="margin:12px 0 8px"><span class="chip">${esc(m.estimate)}</span><span class="chip ${s && s.status === 'done' ? 'done' : 'prog'}">${s && s.status === 'done' ? 'Selesai' : 'Sedang dipelajari'}</span></div>
  ${m.goal ? `<p class="lead2"><b>Tujuan:</b>${FMT_MODS.has(id) ? '<br>' : ' '}${goalBody(id, m.goal)}</p>` : ''}${m.credit ? `<p class="tiny">${esc(m.credit)}</p>` : ''}${id === 'lv1-jalur' ? startJp() : ''}
  <div class="secs" style="margin-top:14px">${(m.sections || []).map((x, k) => { const id = x.np && isRR(m.id) ? 'np' : m.id; if (x.tag === 'maskot') return MK.tip(id, x, { h: rb(TJ(id, x.h)), p: secBody(id, x.p) }, k);
    const t = TAG[x.tag || 'tip'], pn = m.premium ? ' pneon' : '';
    /* kotak contoh kalimat tertutup dulu: hanya judul dan tombol, isinya muncul setelah tombol ditekan */
    if (/contoh (kalimat|soal)|perubahan kata/i.test(x.h || '')) { const n = (String(x.p || '').match(/^\d{1,2}\)/gm) || []).length; const kw = /perubahan kata/i.test(x.h || '') ? 'kata' : 'contoh'; return `<details class="card exm${pn}"><summary class="row between"><h3>${rb(TJ(id, x.h))}</h3><span class="exm-b"><span class="exm-o">Lihat ${n ? n + ' ' : ''}${kw}</span><span class="exm-c">Sembunyikan</span></span></summary><div class="exm-in"><span class="chip ${t[1]}">${t[0]}</span>${secBody(id, x.p)}${srcLinks(x.src)}</div></details>`; }
    const art = MK.secArt(m, x, k); return `<div class="card${pn}${art ? ' has-mks' : ''}"><div class="row between"><h3>${rb(TJ(id, x.h))}</h3><span class="chip ${t[1]}">${t[0]}</span></div>${art}${figBox(x.fig)}${secBody(id, x.p)}${x.go && /^#[a-z0-9-]+$/.test(x.go.href || '') ? `<a class="btn pri sm ks-go" href="${x.go.href}">${ic('cards', 16)}${esc(x.go.t)}</a>` : ''}${srcLinks(x.src)}</div>`; }).join('')}</div>
  ${m.kanaRows ? `<section class="sec"><div class="row between"><h2>Tabel ${esc(m.script)}</h2><a class="btn sm" href="#kartu-huruf-${m.script === 'katakana' ? 'k1' : 'h1'}">${ic('cards', 16)}Latih di Kartu Huruf</a></div><p class="tiny" style="margin-bottom:10px">Ketuk huruf untuk mendengarkan (suara sintetis perangkat, bukan rekaman resmi).</p>${kgrid(m.kanaRows.flat())}<h3 style="margin:22px 0 10px">Tenten ゛ & maru ゜</h3>${kgrid(m.kanaExtra.flat())}<h3 style="margin:22px 0 10px">Gabungan (yōon)</h3>${kgrid(m.kanaYoon, 'yo')}</section>` : ''}
  ${m.kanaRows && D.strokes ? strokeSection(m, id) : ''}
  ${m.writing ? `<section class="sec"><h2>Latihan menulis</h2><p class="tiny" style="margin-bottom:8px">Tulis setiap huruf di kertas minimal 5 kali sambil mengucapkannya. Centang baris yang sudah dilatih.</p><div class="card"><div class="tiny" id="wcount">${m.writing.filter((_, k) => Store.check('w-' + id, k)).length} dari ${m.writing.length} baris dilatih</div><ul class="check">${m.writing.map((w, k) => `<li><label><input type="checkbox" data-act="wcheck" data-k="w-${id}" data-i="${k}" data-len="${m.writing.length}" ${Store.check('w-' + id, k) ? 'checked' : ''}><span class="jp" style="font-size:20px;letter-spacing:.12em">${esc(w)}</span>${isRR(id) ? `<span class="rmj rr" style="display:block;letter-spacing:.04em">${esc(JR.perKana(w))}</span>` : ''}</label></li>`).join('')}</ul></div></section>` : ''}
  ${m.items ? `<section class="sec"><div class="row between"><h2>${m.kind === 'kana' ? 'Contoh kata' : 'Kosakata & contoh kalimat'}</h2><span class="row small"><a class="btn sm" href="#fc-${id}">${ic('cards', 16)}Flashcard</a><button class="btn ghost sm" data-act="togfuri">${S().settings.furi ? 'Sembunyikan' : 'Tampilkan'} furigana</button>${!npMod(id) ? `<button class="btn ghost sm" data-act="togromaji">${S().settings.romaji ? 'Sembunyikan' : 'Tampilkan'} romaji</button>` : ''}</span></div><div class="vocab">${m.items.map((it, i) => `<div class="vc"><div><div class="w jp">${it.furi ? furi(it.furi) : esc(it.jp)}</div>${!it.furi && it.kana !== it.jp ? `<div class="jp mute small">${esc(it.kana)}</div>` : ''}</div><button type="button" class="say" data-act="say" data-t="${esc(String(it.kana).split(' / ')[0])}" aria-label="Dengarkan">${ic('sound', 18)}</button><div class="meta">${npMod(id) ? '' : `<span class="rmj">Romaji: <b>${esc(it.romaji)}</b> · Cara baca: <b>${esc(it.baca)}</b><br></span>`}Arti: <b>${npMod(id) ? rb(artiFuri(it.arti)) : TJ(id, it.arti)}</b></div></div>`).join('')}</div></section>` : ''}
  <section class="sec"><h2>Latihan</h2><p class="tiny" style="margin-bottom:12px">${passLbl ? passLbl[0].toUpperCase() + passLbl.slice(1) : 'Skor ≥70%'} menandai modul selesai. Soal orisinal NICHIYOUBI.</p><div id="quiz"></div></section>
  ${pdfBox(m)}${id === 'lv1-jalur' ? startJp(true) + jalurLink() : ''}
  ${MK.next(id, ids.slice(i + 1, i + 3).filter(x => D.mods[x]).map(x => ({ id: x, title: D.mods[x].title, locked: locked(x), prem: !!D.mods[x].premium })))}
  <section class="sec"><h2 class="h20">Catatan pribadi</h2><textarea class="inp note-in" data-note="${id}" placeholder="Tulis istilah dari tempat kerjamu, hal yang sulit, atau pertanyaan untuk senpai…">${esc(Store.note(id))}</textarea><p class="tiny">Tersimpan otomatis di perangkat ini.</p></section>
  <div class="row" style="margin-top:24px">${prev ? `<a class="btn" href="#mod-${prev}">← ${esc(D.mods[prev].title)}</a>` : ''}${next ? `<a class="btn" href="#mod-${next}">${esc(D.mods[next].title)} →</a>` : ''}
  ${s && s.status === 'done' ? `<button class="btn ghost" data-act="lessonreset" data-l="${id}">Tandai belum selesai</button>` : `<button class="btn ghost" data-act="lessondone" data-l="${id}">${ic('check', 18)}Tandai selesai tanpa latihan</button>`}</div>${foot()}`;
};

V.belajar = () => {
  const p = S().path;
  return `${head({ jp: '日本語', kana: 'にほんご', romaji: 'nihongo', title: 'Bahasa Jepang', sub: 'Level 2–4 roadmap. Setiap sertifikat punya fungsi berbeda — tidak semuanya wajib untuk setiap jalur.' })}
  <section class="sec"><h2 class="h20">Fungsi sertifikat untuk jalurmu</h2><div class="card"><table class="stack"><thead><tr><th>Sertifikat</th><th>Ikusei Shuro</th><th>Tokutei Ginou</th></tr></thead><tbody>${D.curriculum.levels.filter(c => c.id !== 'L0').map(c => `<tr><td><b>${esc(c.title)}</b></td><td>${esc(c.requiredFor.ikusei)}</td><td>${esc(c.requiredFor.ssw)}</td></tr>`).join('')}</tbody></table>${srcLinks(['kagawa', 'mhlw-shimane', 'jft'])}<p class="tiny" style="margin-top:6px">Ini ringkasan aturan resmi. Isi materi bahasa di bawah adalah rekomendasi belajar NICHIYOUBI.${p ? '' : ' Pilih jalur di Level 5 untuk melihat jalurmu disorot.'}</p></div></section>
  ${['lv2', 'lv3', 'lv4'].map(lid => { const L = level(lid), pc = levelPct(L); return `<section class="sec"><div class="row between"><h2>Level ${L.no} · ${esc(L.title)}</h2><a class="small" href="#level-${lid}">Checklist & evaluasi →</a></div><div class="card"><div class="row" style="margin-bottom:8px">${chipSt(levelStatus(L), pc)}${L.starter ? '<span class="chip impl">Paket awal</span>' : ''}</div>${bar(pc)}${modList(L.modules)}</div>${bonusBlock(L)}</section>`; }).join('')}
  ${n3Soon() ? `<section class="sec"><div class="row between"><h2>${esc(n3Soon().title)}</h2><a class="small" href="#n3">Lihat rencana materi →</a></div><a class="card n3-card" href="#n3"><span class="row" style="margin-bottom:8px">${SOON}<span class="chip">Tambahan setelah Level 4</span></span>${n3Rows(n3Soon().topics)}${(n3Soon().extra || []).length ? `<span class="n3-more"><b>Materi tambahan</b><span class="tiny">${n3Soon().extra.map(x => esc(x.t)).join(' · ')}</span></span>` : ''}</a></section>` : ''}
  ${foot()}`;
};

function regPage(key) {
  const R = D.regs[key], L = D.regs.statusLabels;
  const [jp, ...rest] = R.title.split(' · ');
  return `${head({ jp, kana: R.reading.split(' · ')[0], romaji: R.reading.split(' · ')[1], title: rest.join(' · '), sub: esc(R.intro) })}
  ${startJp()}
  <div class="note red" style="margin:16px 0">Informasi regulasi — diperiksa ${fmtDate(D.config.lastChecked)}. Bukan nasihat hukum; prioritaskan ketentuan terbaru dari otoritas resmi.</div>
  <div class="row small" style="margin-bottom:18px">${Object.entries(L).map(([k, v]) => `<span class="chip ${k}">${v}</span>`).join('')}</div>
  <div class="grid g2" style="align-items:start">
    <section class="card"><h2 class="h20">Timeline: Indonesia → Jepang</h2><ol class="tl">${R.timeline.map(t => `<li><div class="wh">${esc(t.where)}</div><b>${esc(t.step)}</b><div class="small mute">${esc(t.note)}</div></li>`).join('')}</ol></section>
    <section class="reg">${R.items.map((it, n) => `<details class="card acc" ${n < 2 ? 'open' : ''}><summary><span>${esc(it.title)}</span><span class="chip ${it.status}">${L[it.status]}</span></summary>
      ${it.body ? para(it.body, 'small mute', 'margin-top:8px') : ''}
      ${it.table ? `<div style="margin-top:10px"><table class="stack"><thead><tr>${it.table[0].map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${it.table.slice(1).map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}
      ${it.rows ? `<div style="margin-top:10px"><table class="stack"><tbody>${it.rows.map(r => `<tr><th>${esc(r[0])}</th><td>${cell(r[1])}</td></tr>`).join('')}</tbody></table></div>` : ''}
      ${srcLinks(it.sources)}</details>`).join('')}</section>
  </div>
  ${startJp(true)}
  <div class="row" style="margin-top:22px"><a class="btn pri" href="#level-lv5">Checklist & evaluasi Level 5</a><a class="btn" href="#${key === 'ikusei' ? 'ssw' : 'ikusei'}">Bandingkan: ${key === 'ikusei' ? 'Tokutei Ginou' : 'Ikusei Shuro'}</a>${D.jalur ? '<a class="btn" href="#jalur">Lihat 4 jalur ke Jepang</a>' : ''}<a class="btn" href="#sumber">Sumber resmi</a></div>${foot()}`;
}
V.ikusei = () => regPage('ikusei');
V.ssw = () => regPage('ssw');

/* ---------- 4 Jalur ke Jepang (#jalur) dan Magang Swasta (#magang-so) ----------
   Semua teks, status, tanggal, dan sumbernya di data/jalur.json. Mengubah status = ganti kode "status" di file itu. */
const jalurLink = () => D.jalur ? `<div class="row" style="margin-top:14px"><a class="btn" href="#jalur">Bandingkan 4 jalur ke Jepang ${ic('arrow', 16)}</a></div>` : '';
const jSt = k => { const x = D.jalur.status[k]; return x ? `<span class="chip ${x.cls}">${esc(x.label)}</span>` : ''; };
const jInfo = () => { const x = D.jalur.perkembangan.info; return `<div class="note jk-info"><b>${esc(x.h)}</b><p>${esc(x.p)}</p></div>`; };
const jProgram = () => `<div class="grid g2" style="align-items:start">${D.jalur.perkembangan.program.map(p => `<article class="card jk"><div class="jk-hd"><h3>${esc(p.nama)} <span class="jp">${esc(p.jp)}</span></h3></div>
    <div class="jk-st">${jSt(p.status)}<span><b>Status:</b> ${esc(p.statusTeks)}</span></div>
    <ul class="plain">${p.poin.map(t => `<li>${esc(t)}</li>`).join('')}</ul>${srcLinks(p.src)}</article>`).join('')}</div>`;
const jPeralihan = open => { const x = D.jalur.perkembangan.peralihan; return `<details class="card acc" ${open ? 'open' : ''}><summary><span>${esc(x.h)}</span></summary><table class="stack"><tbody>${x.rows.map(r => `<tr><th>${esc(r[0])}</th><td>${esc(r[1])}</td></tr>`).join('')}</tbody></table>${srcLinks(x.src)}</details>`; };
V.jalur = () => {
  const J = D.jalur; if (!J) return V.notfound();
  const B = J.beda, P = J.perkembangan, T = B.tabel;
  return `${head({ jp: '日本への道', kana: 'にほんへのみち', romaji: 'nihon e no michi', title: '4 Jalur ke Jepang', sub: 'Kenali empat jalurnya, bedanya, dan statusnya sekarang.' })}
  ${startJp()}
  <section class="sec"><h2>Pilihan jalur</h2>
    <div class="grid g2 jk-grid">${J.kategori.map((k, i) => `<article class="card jk"><div class="jk-hd"><span class="jk-no" aria-hidden="true">${i + 1}</span><div><span class="tiny">${esc(k.jenis)}</span><h3>${esc(k.nama)} <span class="jp">${esc(k.jp)}</span></h3></div></div>
      <p>${esc(k.desc)}</p><div class="jk-st">${jSt(k.status)}<span>${esc(k.note)}</span></div>
      <a class="btn" href="${esc(k.href)}">${esc(k.btn)} ${ic('arrow', 16)}</a></article>`).join('')}</div>
    <div class="card jk-leg"><b>Arti label status</b>${Object.keys(J.status).map(k => `<div class="jk-st">${jSt(k)}<span>${esc(J.status[k].desc)}</span></div>`).join('')}<p class="tiny">Status diperiksa ${fmtDate(J.checked)}.</p>${srcLinks([...new Set(J.kategori.flatMap(k => k.src))])}</div>
  </section>
  <section class="sec"><h2>${esc(P.h)}</h2>${jInfo()}${jProgram()}
    <div class="secs" style="margin-top:16px">${jPeralihan(true)}<div class="card"><h3>${esc(P.indonesia.h)}</h3>${para(P.indonesia.p, 'small mute', 'margin-top:8px')}${srcLinks(P.indonesia.src)}</div></div>
  </section>
  <section class="sec"><h2>${esc(B.h)}</h2><div class="card">
    <dl class="jk-dl">${B.arti.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>
    <table class="stack"><thead><tr>${T[0].map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${T.slice(1).map(r => `<tr>${r.map((c, i) => `<td>${i ? esc(c) : `<b>${esc(c)}</b>`}</td>`).join('')}</tr>`).join('')}</tbody></table>${srcLinks(B.src)}</div></section>
  ${startJp(true)}
  <div class="row" style="margin-top:22px"><a class="btn pri" href="#cek-jalur">Cek jalur yang cocok</a><a class="btn" href="#sumber">Sumber resmi</a></div>${foot()}`;
};
V['magang-so'] = () => {
  const J = D.jalur; if (!J) return V.notfound();
  const X = J.so, k = J.kategori.find(c => c.id === 'so');
  return `${head({ crumb: '<a href="#jalur">4 Jalur ke Jepang</a> / Magang Swasta', jp: X.jp, kana: X.kana, romaji: X.romaji, title: X.nama, sub: esc(X.desc) })}
  ${startJp()}
  <div class="card jk"><div class="jk-st">${jSt(k.status)}<span>${esc(k.note)}</span></div><p class="tiny">Status diperiksa ${fmtDate(J.checked)}.</p></div>
  <section class="sec"><h2>Alur umum</h2><div class="card"><ol class="tl">${X.alur.map(t => `<li><b>${esc(t)}</b></li>`).join('')}</ol><div class="note"><b>Catatan:</b> ${esc(X.catatan)}</div></div></section>
  <section class="sec"><h2>Sebelum memilih SO</h2><div class="grid g2" style="align-items:start"><div class="card"><h3>${esc(X.aturan.h)}</h3>${para(X.aturan.p, 'small mute', 'margin-top:8px')}${srcLinks(X.aturan.src)}</div>
    <div class="card"><h3>${esc(X.belum.h)}</h3>${para(X.belum.p, 'small mute', 'margin-top:8px')}</div></div></section>
  <section class="sec"><h2>${esc(J.perkembangan.h)}</h2>${jInfo()}${jProgram()}<div style="margin-top:16px">${jPeralihan(false)}</div></section>
  ${startJp(true)}
  <div class="row" style="margin-top:22px"><a class="btn pri" href="#jalur">Bandingkan 4 jalur</a><a class="btn" href="#ikusei">Detail Ikusei Shuro</a><a class="btn" href="#sumber">Sumber resmi</a></div>${foot()}`;
};

V.bidang = () => {
  const F = D.fields, cur = S().field, L = level('lv6');
  return `${head({ jp: '分野', kana: 'ぶんや', romaji: "bun'ya", title: 'Bidang & Spesialisasi', sub: esc(F.note) })}
  <section class="sec"><h2>Spesialisasi (Level 6)</h2><p class="tiny" style="margin-bottom:12px">Ketuk bidang untuk melihat daftar modulnya.</p>${trackPicker(true)}</section>
  <section class="sec grid g2" style="align-items:start">${['konstruksi', 'manufaktur', 'makanan'].filter(k => F.priority[k]).map(k => { const x = F.priority[k]; return `<div class="card"><div class="row between"><h3 class="jp">${esc(x.title)}</h3><span class="chip ${x.status}">${D.regs.statusLabels[x.status]}</span></div>${para(x.summary, 'small mute', 'margin-top:8px')}${srcLinks(x.sources)}</div>`; }).join('')}</section>
  <section class="sec"><h2>19 bidang resmi</h2><p class="tiny" style="margin-bottom:12px">Ketuk untuk memilih bidangmu. Diperiksa ${fmtDate(F.checked)}.</p>
  <div class="fields">${F.fields.map(f => `<button type="button" class="fld ${cur === f.id ? 'on' : ''}" data-act="field" data-v="${f.id}"><span class="jp">${esc(f.jp)}</span><span class="tiny rmj">${esc(f.romaji)}</span><b style="font-weight:500">${esc(f.id_name)}</b><span class="row" style="gap:6px;margin-top:6px">${f.ikusei ? '<span class="chip set">Ikusei + SSW</span>' : '<span class="chip pending">Hanya SSW</span>'}${f.isNew ? '<span class="chip impl">Bidang baru</span>' : ''}${f.priority ? '<span class="chip prog">Ada modul</span>' : ''}</span></button>`).join('')}</div>${srcLinks(F.source)}</section>${foot()}`;
};

let simFilter = 'semua';
V.simulasi = () => {
  const pool = bankPool().filter(q => q.t === 'dialog');
  const groups = { semua: 'Semua', kerja: 'Konstruksi & pabrik', umum: 'Sehari-hari & wawancara' };
  const pick = () => shuffle(pool.filter(q => simFilter === 'semua' || (simFilter === 'kerja' ? q.lv === 'lv6' || q.mod === 'n4-instruksi' : q.lv !== 'lv6' && q.mod !== 'n4-instruksi'))).slice(0, 8);
  setTimeout(() => Engine.start($('#simq'), pick(), { regen: pick }));
  return `${head({ jp: '職場シミュレーション', kana: 'しょくば シミュレーション', romaji: 'shokuba shimyurēshon', title: 'Simulasi Tempat Kerja', sub: `Latihan memahami percakapan nyata: menerima instruksi, bertanya, melapor kerusakan, kondisi tidak aman, dan wawancara. ${pool.length} percakapan tersedia.` })}
  <div class="row" style="margin:16px 0">${Object.entries(groups).map(([k, v]) => `<button class="btn ${simFilter === k ? 'pri' : ''} sm" data-act="simf" data-v="${k}">${v}</button>`).join('')}</div>
  ${D.catalog.some(c => locked(c.id)) ? `<p class="note" style="margin-bottom:12px">Sebagian besar percakapan kerja ada di materi premium. <a href="#akun">Aktivasi</a> untuk membuka semuanya.</p>` : ''}<p class="tiny">Ketuk "Putar percakapan" untuk mendengar (suara sintetis). Coba jawab sebelum membuka teks.</p><div id="simq" class="sec"></div>${foot()}`;
};

let bankF = { lv: 'all', t: 'all', trk: 'all' };
V.ujian = () => {
  const hist = S().exams, pool = bankPool();
  if (bankF.lv !== 'all' && bankF.lv !== 'lv6') bankF.trk = 'all';
  const n = pool.filter(q => bankMatch(q)).length;
  /* jumlah per pilihan dihitung dari filter lain, supaya angka yang tertulis = soal yang benar-benar ada */
  const cntWith = (k, v) => pool.filter(q => bankMatch(q, Object.assign({}, bankF, { [k]: v }))).length;
  const opt = (k, v, label) => { const c = cntWith(k, v); return `<option value="${v}" ${bankF[k] === v ? 'selected' : ''} ${c || v === 'all' ? '' : 'disabled'}>${esc(label)} (${c})</option>`; };
  const trkOn = bankF.lv === 'all' || bankF.lv === 'lv6';
  const lockedEx = D.catalog.filter(c => locked(c.id)).reduce((a, c) => a + ((c.counts && c.counts.ex) || 0), 0);
  const nPrac = Math.min(10, n), nSim = Math.min(15, n), simMin = Math.max(3, Math.round(nSim * 40 / 60));
  return `${head({ jp: '試験センター', kana: 'しけん センター', romaji: 'shiken sentā', title: 'Exam Center', sub: `Bank latihan berisi ${pool.length} soal orisinal NICHIYOUBI dalam 5 tipe. Bukan soal resmi JLPT/JFT-Basic/ujian keterampilan.` })}
  <section class="sec card"><h2 class="h20">Bank latihan</h2>
    <div class="grid g2" style="gap:10px"><label class="tiny">Level<select class="inp" data-act="bankf" data-k="lv">${opt('lv', 'all', 'Semua level')}${D.levels.levels.filter(L => !L.branches).map(L => opt('lv', L.id, `Level ${L.no} · ${L.title}`)).join('')}</select></label>
    <label class="tiny">Bidang (Level 6)<select class="inp" data-act="bankf" data-k="trk" ${trkOn ? '' : 'disabled'}>${opt('trk', 'all', 'Semua')}${Object.entries(level('lv6').tracks).map(([k, t]) => opt('trk', k, t.title)).join('')}</select></label>
    <label class="tiny">Tipe soal<select class="inp" data-act="bankf" data-k="t">${opt('t', 'all', 'Semua tipe')}${Object.entries(Engine.TYPE).map(([k, v]) => opt('t', k, v)).join('')}</select></label></div>
    ${trkOn ? '' : '<p class="tiny" style="margin-top:6px">Pilihan bidang hanya berlaku untuk Level 6 atau Semua level.</p>'}
    ${lockedEx ? `<p class="tiny" style="margin-top:8px">${ic('lock', 12)} Soal dari modul premium belum termasuk. <a href="#akun">Aktivasi</a> untuk menambah sekitar ${lockedEx} soal.</p>` : ''}
    <p class="small mute" style="margin:10px 0">${n ? `<b>${n} soal</b> cocok dengan filter ini. Latihan berisi ${nPrac} soal acak dengan pembahasan langsung.${n < 15 ? ` Simulasi memakai ${nSim} soal karena hanya itu yang tersedia untuk filter ini.` : ''}` : 'Belum ada soal untuk kombinasi ini. Ganti level, bidang, atau tipe soal.'}</p>
    <div class="row"><button class="btn pri" data-act="bank" ${n ? '' : 'disabled'}>${ic('play', 18)}Mulai latihan (${nPrac} soal)</button><button class="btn" data-act="sim" ${n ? '' : 'disabled'}>${ic('pen', 18)}Simulasi ujian ${nSim} soal · ${simMin} menit</button></div>
    <div id="timerBox"></div><div id="bankq" style="margin-top:16px"></div></section>
  <section class="sec"><h2 class="h20">Riwayat simulasi</h2>${hist.length ? `<table class="stack"><thead><tr><th>Tanggal</th><th>Tes</th><th>Skor</th><th>Durasi</th></tr></thead><tbody>${hist.map(h => `<tr><td>${fmtDate(h.at)}</td><td>${esc(h.name)}</td><td>${esc(h.score)}% (${esc(h.total)} soal)</td><td>${esc(Math.floor(h.secs / 60))}m ${esc(h.secs % 60)}d</td></tr>`).join('')}</tbody></table>` : '<div class="empty">Belum ada riwayat. Mulai simulasi pertamamu.</div>'}</section>${foot()}`;
};
const bankMatch = (q, f = bankF) => (f.lv === 'all' || q.lv === f.lv) && (f.t === 'all' || q.t === f.t) && (f.trk === 'all' || q.trk === f.trk);
/* ambil n soal acak; usahakan tipe dan modul bervariasi, dan jangan dua soal dari kosakata yang sama */
function bankSet(n) {
  const list = shuffle(bankPool().filter(q => bankMatch(q))), seen = new Set(), out = [];
  const keyOf = q => q.gen ? (q.why || '').split(' = ')[0] + '|' + q.t : Math.random();
  list.forEach(q => { const k = keyOf(q); if (out.length < n && !seen.has(k)) { seen.add(k); out.push(q); } });
  list.forEach(q => { if (out.length < n && !out.includes(q)) out.push(q); });
  return out;
}

V.kesiapan = () => {
  const R = D.readiness; let tot = 0, done = 0; const gaps = [];
  const auto = a => { if (!a) return null; if (a === 'choice') return !!(S().path && (S().field || trackOf())); if (a === 'exam70') return S().exams.some(e => e.score >= 70); if (a.startsWith('level:')) return levelPct(level(a.slice(6))) >= 100; if (a.startsWith('mod:')) return modState(a.slice(4)) === 'done'; return false; };
  const cats = R.categories.map(c => { let d = 0; const rows = c.items.map((it, i) => { const au = auto(it.auto); const v = au != null ? au : Store.check('r-' + c.id, i); if (v) d++; else gaps.push({ t: it.t, go: it.go, c: c.title }); return `<li><label class="${au != null ? 'auto' : ''}"><input type="checkbox" ${au != null ? 'disabled' : `data-act="check" data-k="r-${c.id}" data-i="${i}"`} ${v ? 'checked' : ''}><span>${esc(it.t)}${au != null ? ' <span class="tiny">· otomatis dari progres</span>' : ''}</span></label></li>`; }); tot += c.items.length; done += d; return { c, d, rows }; });
  const pct = Math.round(done / tot * 100), th = R.thresholds;
  const st = pct >= th.ready ? ['Siap mengikuti proses seleksi', 'done'] : pct >= th.prep ? ['Dalam persiapan', 'prog'] : ['Belum siap', 'pending'];
  const nx = nextAction();
  return `${head({ jp: '就職準備度', kana: 'しゅうしょく じゅんびど', romaji: 'shūshoku junbido', title: 'Career Readiness', sub: 'Ukur kesiapanmu di 7 area. Sebagian item terisi otomatis dari progres belajar, sisanya kamu centang sendiri dengan jujur.' })}
  <section class="hero" style="margin-top:18px"><div class="ringbox">${ring(pct)}<div><div class="tiny">Status kesiapan</div><h2 style="margin:4px 0 8px">${st[0]}</h2><span class="chip ${st[1]}">${done} dari ${tot} item</span><p class="tiny" style="margin-top:10px">${esc(R.note)}</p></div></div>
  <div class="card"><h3>Perbaiki berikutnya</h3>${gaps.length ? `<ul class="gaps">${gaps.slice(0, 5).map(g => `<li><a href="${g.go}">${esc(g.t)}</a><span class="tiny">${esc(g.c)}</span></li>`).join('')}</ul>` : '<p class="mute">Semua item terpenuhi.</p>'}<div class="tiny" style="margin-top:10px">Rekomendasi materi</div><a class="btn pri" style="margin-top:6px" href="${nx.href}">${esc(nx.label)}</a></div></section>
  <div class="grid g2 sec" style="align-items:start">${cats.map(({ c, d, rows }) => `<div class="card"><div class="row between"><h3>${esc(c.title)}</h3><span class="tiny">${d}/${c.items.length}</span></div>${bar(Math.round(d / c.items.length * 100))}<ul class="check">${rows.join('')}</ul></div>`).join('')}</div>${foot()}`;
};

V.catatan = () => {
  const t = S().target || {}; const notes = Object.entries(S().notes).filter(([k]) => k !== '_umum').sort((a, b) => b[1].at.localeCompare(a[1].at));
  const remain = ['lv1', 'lv2', 'lv3', 'lv4'].flatMap(id => levelMods(level(id))).filter(id => modState(id) !== 'done').length;
  let pace = '';
  if (t.date) { const days = Math.ceil((new Date(t.date + 'T00:00') - new Date(Store.today() + 'T00:00')) / 864e5); pace = days > 0 ? `${days} hari lagi menuju target. Masih ${remain} modul bahasa & dasar (Level 1–4) → sekitar ${Math.max(1, Math.ceil(remain / Math.max(1, days / 7)))} modul per minggu.` : 'Tanggal target sudah lewat — perbarui targetmu.'; }
  return `${head({ jp: '目標とメモ', kana: 'もくひょうと メモ', romaji: 'mokuhyō to memo', title: 'Target & Catatan', sub: 'Pasang target belajar dan simpan catatan pribadimu. Semua tersimpan di perangkat ini.' })}
  <section class="sec card"><h2 class="h20">Target belajar</h2><form id="tform" class="grid g3" style="gap:10px;align-items:end">
    <label class="tiny">Target<input class="inp" name="label" maxlength="60" placeholder="mis. Lulus JFT-Basic A2" value="${esc(t.label || '')}" required></label>
    <label class="tiny">Tanggal target<input class="inp" type="date" name="date" value="${esc(t.date || '')}" required></label>
    <label class="tiny">Menit belajar per hari<input class="inp" type="number" name="minutes" min="5" max="600" step="5" value="${esc(t.minutes || 30)}"></label>
    <div class="row"><button class="btn pri" type="submit">Simpan target</button>${t.label ? '<button class="btn ghost" type="button" data-act="cleartarget">Hapus</button>' : ''}</div></form>
    ${t.label ? `<p class="note" style="margin-top:14px"><b>${esc(t.label)}</b> · ${fmtDate(t.date)} · ${esc(t.minutes || 30)} menit/hari. ${esc(pace)}</p>` : ''}</section>
  <section class="sec"><h2 class="h20">Catatan umum</h2><textarea class="inp note-in" data-note="_umum" placeholder="Rencana, jadwal ujian, kontak lembaga resmi yang sudah dicek…">${esc(Store.note('_umum'))}</textarea></section>
  <section class="sec"><h2 class="h20">Catatan per modul</h2>${notes.length ? `<div class="grid g2">${notes.map(([k, v]) => `<a class="card notecard" href="#mod-${esc(k)}"><div class="tiny">${D.mods[k] ? esc(D.mods[k].title) : esc(k)} · ${fmtDate(v.at)}</div><p class="small">${esc(v.text.slice(0, 220))}${v.text.length > 220 ? '…' : ''}</p></a>`).join('')}</div>` : '<div class="empty">Belum ada catatan. Setiap modul punya kolom Catatan pribadi di bagian bawah.</div>'}</section>${foot()}`;
};

V.sumber = () => `${head({ jp: '公式情報源', kana: 'こうしき じょうほうげん', romaji: 'kōshiki jōhōgen', title: 'Sumber Resmi', sub: esc(D.sources.note) })}
  <div class="note" style="margin:18px 0">Label di NICHIYOUBI: <span class="chip set">Aturan resmi</span> ketentuan hukum/kebijakan · <span class="chip guide">Pedoman resmi</span> pedoman/penjelasan instansi · <span class="chip">Rekomendasi belajar</span> saran NICHIYOUBI · <span class="chip pending">BELUM TERVERIFIKASI</span> belum dikonfirmasi ke sumber resmi.</div>
  <div class="grid g2">${D.sources.sources.map(s => `<div class="card"><div class="tiny">${esc(s.org)}</div><h3 style="margin:4px 0 6px">${esc(s.title)}</h3><p class="small mute">${esc(s.use)}</p>${s.url ? `<a href="${escUrl(s.url)}" target="_blank" rel="noopener" class="url">${esc(s.url)}</a>` : '<span class="tiny">Buku resmi — unduh dari situs resmi penerbit.</span>'}<div class="tiny" style="margin-top:8px">${s.checked ? `Halaman diperiksa ${fmtDate(s.checked)}` : 'Beranda resmi — halaman spesifik belum diperiksa'}</div></div>`).join('')}</div>${foot()}`;

V.progres = () => {
  const st = S(), Ld = Object.keys(st.lessons).filter(k => st.lessons[k].status === 'done' && D.mods[k]).length;
  return `${head({ jp: '進捗', kana: 'しんちょく', romaji: 'shinchoku', title: 'Progres & Data', sub: 'Tanpa akun. Progres disimpan di browser perangkat ini; gunakan ekspor/impor untuk pindah perangkat.' })}
  ${Store.available() ? '' : '<div class="note red" style="margin-top:16px">Penyimpanan browser tidak tersedia (mode privat?). Progres hanya bertahan selama halaman terbuka.</div>'}
  <div class="stats" style="margin-top:22px"><div class="stat"><b>${overallPct()}%</b><span class="tiny">Progres keseluruhan</span></div><div class="stat"><b>${Ld}/${Object.keys(D.mods).filter(k => !D.mods[k].deck).length}</b><span class="tiny">Modul selesai</span></div><div class="stat"><b>${Object.keys(st.days).length}</b><span class="tiny">Hari belajar</span></div><div class="stat"><b>${st.exams.length}</b><span class="tiny">Simulasi ujian</span></div></div>
  <section class="sec card"><h2 class="h20">Progres per level</h2>${D.levels.levels.map(L => { const p = levelPct(L); return `<a class="lvrow" href="#level-${L.id}"><span>Level ${L.no} · ${esc(L.title)}</span>${bar(p)}<b>${p}%</b></a>`; }).join('')}</section>
  <section class="sec grid g2" style="align-items:start">
    <div class="card"><h2 class="h20">Ekspor progres</h2><p class="small mute">Salin kode dan simpan, atau unduh sebagai file.</p><textarea class="inp" id="expTxt" readonly>${esc(Store.exportText())}</textarea><div class="row" style="margin-top:10px"><button class="btn pri" data-act="copy">Salin kode</button><button class="btn" data-act="download">${ic('download', 16)}Unduh .json</button></div></div>
    <div class="card"><h2 class="h20">Impor progres</h2><p class="small mute">Tempel kode ekspor atau pilih file .json. Progres di perangkat ini akan diganti.</p><textarea class="inp" id="impTxt" placeholder="Tempel kode di sini"></textarea><div class="row" style="margin-top:10px"><button class="btn pri" data-act="import">Impor kode</button><label class="btn">Pilih file<input type="file" accept=".json,application/json" id="impFile" hidden></label></div></div>
  </section>
  <section class="sec card"><h2 class="h20">Pasang di layar utama HP</h2><div id="installBox2"></div><p class="small mute">NICHIYOUBI adalah web app (PWA) — bukan aplikasi Play Store/App Store. Saat dibuka dari hosting sendiri (GitHub/Cloudflare Pages): <b>Android Chrome</b> → menu ⋮ → <i>Instal aplikasi / Tambahkan ke layar utama</i>. <b>iPhone Safari</b> → tombol Bagikan → <i>Tambah ke Layar Utama</i>. Di penampil Claude, fitur ini tidak tersedia.</p></section>
  <section class="sec card"><h2 class="h20">Hapus semua progres</h2><p class="small mute">Tidak bisa dibatalkan. Ekspor dulu jika perlu.</p><button class="btn red" data-act="askreset">Reset progres</button></section>
  <section class="sec card"><h2 class="h20">Kelola materi</h2><p class="small mute">Materi ada di folder <code>data/</code>: <code>levels.json</code> (struktur 8 level), <code>modules/*.json</code> & <code>lessons/level0.json</code> (modul & soal), <code>regulations.json</code>, <code>readiness.json</code>, <code>fields.json</code>, <code>sources.json</code>, <code>news.json</code>. Edit lalu unggah ulang — panduan di README. Admin ber-PIN belum dibuat; jika nanti dibuat, itu bukan sistem keamanan server.</p></section>${foot()}`;
};

/* ---------- premium & akun ---------- */
function paywall(m, Lv) {
  const L = Lv || level(D.modLevel[m.id]); const A = Auth.state;
  const prem = D.levels.levels.filter(x => x.premium);
  const nMods = D.catalog.length, nEx = D.catalog.reduce((a, c) => a + ((c.counts && c.counts.ex) || 0), 0);
  const cta = !A.configured ? `<p class="small mute">Login belum aktif di versi ini. ${A.msg ? esc(A.msg) : ''}</p>`
    : !A.user ? `<a class="btn pri" href="#akun">${ic('user', 18)}Masuk / Daftar</a>`
    : `<a class="btn pri" href="#akun">${ic('lock', 18)}Masukkan kode aktivasi</a>`;
  return `${m ? head({ crumb: L ? `<a href="#roadmap">Roadmap</a> / <a href="#level-${L.id}">Level ${L.no} · ${esc(L.title)}</a>` : '', jp: m.jp, kana: m.kana, romaji: npMod(m.id) ? '' : m.romaji, title: m.title }) : head({ crumb: `<a href="#level-${L.id}">Level ${L.no}</a> / Evaluasi`, jp: '評価', romaji: 'hyōka', title: 'Evaluasi · ' + L.title })}
  ${m ? MK.say(MK.forMod(m.id) === 'miya' ? 'miya-sekolah' : 'chibi-guru', `<b class="mk-t">Materi ini ada di Premium.</b><span>Sambil menunggu, materi gratis seperti Level 1, huruf Jepang, dan jalur kerja tetap bisa kamu pelajari.</span>`, { cls: 'mk-pay' }) : ''}
  <div class="card premcard sec"><div class="row" style="gap:12px">${ic('lock', 28)}<div><h2 class="h20" style="margin:0">Materi ${esc(Auth.productName())}</h2><p class="small mute">${m ? `${esc(m.estimate)} · ${(m.counts && m.counts.items) || 0} kosakata/kalimat · ${(m.counts && m.counts.ex) || 0} soal latihan` : 'Evaluasi level ini memakai soal dari modul premium.'}</p></div></div>
  ${m && m.goal ? `<p style="margin-top:12px"><b>Yang kamu pelajari:</b> ${rb(esc(m.goal))}</p>` : ''}
  <div class="tiny" style="margin-top:14px">Premium membuka</div><ul class="planned" style="margin:8px 0 14px">${prem.map(x => `<li>Level ${x.no} · ${esc(x.title)}</li>`).join('')}<li>${nMods} modul · ${nEx} soal tambahan</li><li>Sinkron progres antar perangkat</li></ul>
  <div class="row">${cta}${buyLink('btn')}</div>
  <p class="tiny" style="margin-top:12px">Level 1, 2, 5, termasuk huruf Jepang lengkap, dan modul anti-penipuan tetap gratis. Cukup daftar akun gratis.</p></div>${foot()}`;
}
let authTab = 'masuk';
function newPwForm(intro, msg) {
  return `${intro}<div class="card sec auth"><h2 class="h20">Buat kata sandi baru</h2><p class="small mute">Tulis kata sandi baru untuk akunmu, lalu tekan Simpan. Setelah tersimpan kamu langsung masuk.</p><form id="fNewpw" class="stackf"><label class="tiny">Kata sandi baru (min. 8 karakter, huruf + angka)<input class="inp" type="password" name="pw" minlength="8" autocomplete="new-password" required></label><label class="tiny">Ulangi kata sandi baru<input class="inp" type="password" name="pw2" minlength="8" autocomplete="new-password" required></label><button class="btn pri" type="submit" ${Auth.state.busy ? 'disabled' : ''}>Simpan kata sandi</button></form>${msg}<p class="tiny" style="margin-top:10px">Tautan tidak bisa dipakai? <a href="#akun" data-act="cancelrec">Minta tautan baru</a>.</p></div>${foot()}`;
}
/* Halaman tujuan tautan "atur ulang kata sandi" dari email */
V.reset = () => {
  const A = Auth.state;
  const intro = head({ jp: 'パスワード再設定', kana: 'パスワードさいせってい', romaji: 'pasuwādo saisettei', title: 'Atur Ulang Kata Sandi' });
  const msg = '<p id="authMsg" class="authmsg" role="status" aria-live="polite"></p>';
  if (!A.configured) return `${intro}<div class="card sec"><p class="small mute">Login belum aktif di versi ini.</p></div>${foot()}`;
  if (A.recovery) return newPwForm(intro, msg);
  if (!A.ready) return `${intro}<p class="loading">Memeriksa tautan…</p>`;
  if (A.user) return `${intro}<div class="card sec"><p>Kamu sudah masuk sebagai <b>${esc(A.user.email)}</b>. Kata sandi bisa diganti di bawah.</p><form id="fNewpw" class="stackf"><label class="tiny">Kata sandi baru<input class="inp" type="password" name="pw" minlength="8" autocomplete="new-password" required></label><label class="tiny">Ulangi kata sandi baru<input class="inp" type="password" name="pw2" minlength="8" autocomplete="new-password" required></label><button class="btn pri" type="submit">Simpan kata sandi</button></form>${msg}</div>${foot()}`;
  return `${intro}<div class="card sec auth">${A.msg ? `<p class="authmsg err">${esc(A.msg)}</p>` : '<p class="small mute">Halaman ini dibuka dari tautan di email atur ulang kata sandi. Tautannya tidak ditemukan atau sudah dipakai.</p>'}<h2 class="h20">Minta tautan baru</h2><form id="fReset" class="stackf"><label class="tiny">Email<input class="inp" type="email" name="email" autocomplete="email" required></label><button class="btn pri" type="submit">Kirim tautan atur ulang</button></form>${msg}<p class="tiny" style="margin-top:10px">Buka tautan dari email yang <b>paling baru</b>. Tautan lama otomatis tidak berlaku setelah kamu meminta yang baru.</p></div>${foot()}`;
};
/* Status keanggotaan dari server (Auth.state.membership). Jika database belum diperbarui, membership kosong
   dan tampilan kembali ke cara lama (Premium aktif / Akun gratis). */
const daysLeft = (end, now) => Math.max(0, Math.ceil((new Date(end) - new Date(now || Date.now())) / 86400000));
function memberChip(A) {
  const m = A.membership;
  if (!A.entitled) return `<span class="chip">Akun gratis</span>${m && m.trial_used ? ' <span class="tiny">Trial sudah dipakai.</span>' : ''}`;
  if (!m || m.lifetime || !m.expires_at) return `<span class="chip done">${ic('check', 12)} ${esc(m && m.plan_name ? m.plan_name : Auth.productName())} aktif${m && m.lifetime && m.plan_id ? ' · selamanya' : ''}</span>`;
  const d = daysLeft(m.expires_at, m.server_now);
  const what = m.status === 'trial' ? 'Trial gratis' : (m.plan_name || Auth.productName());
  return `<span class="chip done">${ic('check', 12)} ${esc(what)} aktif</span> <span class="tiny">sampai ${fmtTime(m.expires_at)} (${d} hari lagi)</span>`;
}
/* trial Premium gratis 14 hari: dimatikan atas permintaan Andrian (15 Des 2026). Di database, start_trial juga ditutup (migrasi 20261215_03). */
const TRIAL_ON = false;
function trialCard(A) {
  if (!TRIAL_ON) return '';
  const m = A.membership;
  if (!m || !m.trial_available) return m && !m.trial_used && !m.email_confirmed ? '<div class="card note"><p class="small">Konfirmasi emailmu lewat tautan yang kami kirim untuk bisa mencoba Premium gratis 14 hari.</p></div>' : '';
  return `<div class="card"><h2 class="h20">Coba Premium gratis 14 hari</h2><p class="small mute">Semua materi premium terbuka selama 14 hari. Sekali per akun, tanpa pembayaran, dan berhenti sendiri setelah 14 hari.</p><button class="btn pri" data-act="starttrial" ${A.busy ? 'disabled' : ''}>Mulai trial gratis</button></div>`;
}
const fmtTime = t => { if (!t) return '—'; const d = new Date(t), p2 = n => String(n).padStart(2, '0'); return `${fmtDate(`${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`)} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
/* ---------- beli Premium: paket & harga dari database (tabel plans), bukan dari kode ---------- */
const shopOn = () => Auth.state.configured && (Auth.state.plans || []).length > 0;
const money = (a, c) => c === 'IDR' ? 'Rp' + Number(a).toLocaleString('id-ID') : c === 'JPY' ? '¥' + Number(a).toLocaleString('ja-JP') : (c || '') + ' ' + Number(a).toLocaleString('en-US');
/* Tombol beli: halaman pilih paket jika paket sudah aktif; jika belum, tautan Lynk lama dari config.js */
const buyLink = (cls, label) => shopOn() ? `<a class="${cls}" href="#premium">${label || 'Beli Premium'}</a>`
  : Auth.buyUrl() ? `<a class="${cls}" href="${escUrl(Auth.buyUrl())}" target="_blank" rel="noopener">${label || 'Beli Premium'}</a>` : '';
const planLen = p => p.duration_months == null ? 'Sekali bayar, berlaku tanpa batas waktu selama NICHIYOUBI berjalan.' : `Masa aktif ${p.duration_months} bulan. Tidak diperpanjang otomatis.`;
const orderOpen = o => o.status === 'pending' && new Date(o.pay_by) > new Date();
function ordersCard(A) {
  if (!A.user || !(A.orders || []).length) return '';
  const lab = o => o.status === 'paid' ? `<span class="chip done">${ic('check', 12)} Lunas</span>` : orderOpen(o) ? '<span class="chip">Menunggu pembayaran</span>' : o.status === 'failed' ? '<span class="chip">Gagal</span>' : '<span class="chip">Kedaluwarsa</span>';
  const wait = A.orders.some(orderOpen);
  return `<div class="card sec"><h2 class="h20">Pesananmu</h2><ul class="orders">${A.orders.map(o => `<li><span><b>${esc(o.plan_name)}</b> · ${money(o.amount, o.currency)}<br><span class="tiny">${fmtTime(o.created_at)}</span></span>${lab(o)}</li>`).join('')}</ul>
    ${wait ? `<div class="row" style="margin-top:10px"><button class="btn sm" data-act="checkpay" ${A.busy ? 'disabled' : ''}>${ic('cloud', 16)}Cek status pembayaran</button></div><p class="tiny" style="margin-top:8px">Pesanan yang belum dibayar berlaku 24 jam. Setelah itu, pilih paket lagi untuk membuat pesanan baru.</p>` : ''}</div>`;
}
/* ---------- perbandingan paket (Gratis vs Premium) ----------
   Dipakai di dua tempat: lembar sambutan saat pertama kali membuka situs (pengunjung yang belum masuk)
   dan halaman #premium. Harga & paket dari tabel plans; isi fitur dihitung dari data materi, bukan ditulis tetap. */
let pcSel = null;
/* ajakan trial 14 hari di perbandingan paket: dimatikan atas permintaan Andrian (15 Des 2026) */
const PC_TRIAL = false;
/* keterangan harga promo di semua paket berbayar (permintaan Andrian, 28 Des 2026).
   Setelah masa promo selesai: ubah harga di Kelola Premium, lalu isi PC_PROMO dengan null. */
const PC_PROMO = { label: 'Harga promo peluncuran', note: 'Harga akan naik setelah masa promo berakhir.' };
const PC_SEEN = 'ncy_pc_seen';
const pcShort = p => String(p.name_id || p.id).replace(/^Premium\s+/i, '');
function pcRows() {
  const nMods = D.catalog.length, nEx = D.catalog.reduce((a, c) => a + ((c.counts && c.counts.ex) || 0), 0);
  return [
    ['Level 1, 2, dan 5', 'Kenal Jepang, huruf Jepang lengkap, memilih jalur kerja', 1, 1],
    ['Panduan IM Japan & lowongan', 'Termasuk modul anti-penipuan', 1, 1],
    ['Latihan & flashcard materi gratis', 'Kuis, Exam Center, simulasi dasar', 1, 1],
    ['Simpan progres di akun', 'Sinkron antar perangkat, perlu akun gratis', 1, 1],
    ['JLPT N5 dan N4', 'Level 3 dan 4, kosakata, kanji, tata bahasa', 0, 1],
    ['Bab 1–50: pola kalimat N5–N4', 'Disusun per situasi kerja, dengan furigana', 0, 1],
    ['Bidang kerja, seleksi, siap kerja', 'Materi SSW: Level 6, 7, dan 8', 0, 1],
    ['Lowongan Tokutei Ginou 72 jam lebih awal', 'Buka detail lowongan baru sejak terbit. Akun gratis bisa membukanya 72 jam kemudian.', 0, 1],
    ['Notifikasi job Tokutei Ginou', 'Akan hadir · Jadi yang pertama tahu saat job incaranmu masuk.', 0, 1],
    [`${nMods} modul premium`, `Sekitar ${nEx} soal latihan tambahan dan evaluasi level`, 0, 1]
  ];
}
function planCompare(mode) {
  const A = Auth.state, plans = A.plans || [];
  if (!plans.length) return '';
  if (!pcSel || (pcSel !== 'free' && !plans.some(p => p.id === pcSel))) pcSel = plans[0].id;
  const R = A.ref, refOk = p => !!(R && p.referral_ready && p.referral_price_amount > 0 && p.referral_price_amount < p.price_amount);
  const p = plans.find(x => x.id === pcSel), free = !p;
  const pay = p ? (refOk(p) ? p.referral_price_amount : p.price_amount) : 0;
  const tabs = [['free', 'Gratis']].concat(plans.map(x => [x.id, pcShort(x)]));
  const ok = `<span class="pcok" aria-label="Termasuk">${ic('check', 20)}</span>`, no = '<span class="pcno" aria-label="Tidak termasuk">–</span>';
  const price = free
    ? `<p class="pcprice">Rp0</p><p class="pcsub">Tanpa batas waktu. Cukup daftar akun gratis.</p>`
    : `${PC_PROMO ? `<p class="pcpromo"><span>${esc(PC_PROMO.label)}</span></p>` : ''}${refOk(p) ? `<p class="pcwas"><s>${money(p.price_amount, p.price_currency)}</s> · potongan kode ${esc(R.code)}</p>` : ''}<p class="pcprice">${money(pay, p.price_currency)}<span>${p.duration_months == null ? ' sekali bayar' : p.duration_months === 1 ? ' / bulan' : ` / ${p.duration_months} bulan`}</span></p><p class="pcsub">${p.duration_months == null ? 'Berlaku tanpa batas waktu selama NICHIYOUBI berjalan.' : p.duration_months > 1 ? `Setara ${money(Math.round(pay / p.duration_months), p.price_currency)} per bulan. Masa aktif ${p.duration_months} bulan.` : 'Masa aktif 1 bulan.'}</p>${PC_PROMO ? `<p class="pcpromonote">${esc(PC_PROMO.note)}</p>` : ''}`;
  const cta = free
    ? `<button class="pcbtn" data-act="pcfree">${A.entitled ? 'Lanjutkan belajar' : 'Mulai belajar gratis'}</button>`
    : `<button class="pcbtn" data-act="buyplan" data-v="${esc(p.id)}" ${A.busy ? 'disabled' : ''}>Pilih ${esc(pcShort(p))} · ${money(pay, p.price_currency)}</button>`;
  const m = A.membership;
  const trial = !PC_TRIAL || A.entitled ? ''
    : !A.user ? `<div class="pctrial">${ic('check', 18)}<p><b>Coba Premium gratis 14 hari.</b> Daftar akun gratis dan konfirmasi email, lalu semua materi Premium terbuka 14 hari tanpa pembayaran. Sekali per akun. <a href="#akun" data-act="pcsignup">Daftar akun gratis</a></p></div>`
    : m && m.trial_available ? `<div class="pctrial">${ic('check', 18)}<p><b>Kamu bisa mencoba Premium gratis 14 hari.</b> Tanpa pembayaran, berhenti sendiri setelah 14 hari. <button type="button" class="pclink" data-act="starttrial" ${A.busy ? 'disabled' : ''}>Mulai trial gratis</button></p></div>`
    : m && !m.trial_used && !m.email_confirmed ? `<div class="pctrial">${ic('check', 18)}<p><b>Coba Premium gratis 14 hari</b> setelah kamu mengonfirmasi email lewat tautan yang kami kirim.</p></div>` : '';
  const note = free
    ? (A.user ? '' : '<p class="pcnote">Tidak perlu akun. <a href="#akun" data-act="pcsignup">Daftar akun gratis</a> kalau ingin menyimpan progres.</p>')
    : `<p class="pcnote">Kamu dibawa ke halaman paket ini di Lynk.id untuk membaca detailnya dulu. Dibayar sekali dalam rupiah, tidak diperpanjang otomatis. Premium aktif setelah pembayaran terverifikasi.${A.user ? '' : ' Kamu diminta masuk atau daftar dulu.'}</p>`;
  return `<div class="pc ${mode === 'sheet' ? 'pc-sheet' : 'pc-page'} ${free ? 'sel-free' : 'sel-prem'}">
    ${mode === 'sheet' ? `<button class="pcx" data-act="pcclose" aria-label="Tutup">${ic('x', 22)}</button>` : ''}
    <div class="pchead"><span class="pclogo"><img src="assets/icons/icon-192-v2.png" alt="Logo NICHIYOUBI" width="56" height="56"></span><h2 id="pcTitle">Pilih cara belajarmu di <b>NICHIYOUBI</b></h2><p>Materi dasar tetap gratis. Premium membuka semua level sampai siap bekerja di Jepang.</p></div>
    <div class="pcseg" role="group" aria-label="Pilih paket">${tabs.map(([k, l]) => `<button type="button" data-act="pcsel" data-v="${esc(k)}" aria-pressed="${pcSel === k}" class="${pcSel === k ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>
    <div class="pcpricebox">${price}</div>
    ${trial}
    <div class="pctab" role="table" aria-label="Perbandingan Gratis dan Premium">
      <div class="pcrow pcth" role="row"><span role="columnheader">Fitur</span><span role="columnheader" class="c-free">Gratis</span><span role="columnheader" class="c-prem">Premium</span></div>
      ${pcRows().map(([t, d, f, pr]) => `<div class="pcrow" role="row"><span role="cell"><b>${esc(t)}</b><small>${esc(d)}</small></span><span role="cell" class="c-free">${f ? ok : no}</span><span role="cell" class="c-prem">${pr ? ok : no}</span></div>`).join('')}
    </div>
    <div class="pccta">${cta}</div><div class="pcfoot">${note}</div>
  </div>`;
}
function pcClose(seen) { try { if (seen) localStorage.setItem(PC_SEEN, '1'); } catch (_) { } const o = $('#pcSheet'); if (o) o.remove(); document.body.classList.remove('pcopen'); }
function pcDraw() { const o = $('#pcSheet .pcwrap'); if (o) o.innerHTML = planCompare('sheet'); else rerender(); }
const PC_SKIP = ['akun', 'premium', 'reset', 'kelola', 'dukung'];
function pcMaybe(h) {
  const A = Auth.state;
  if ($('#pcSheet') || !A.ready || A.user || !shopOn() || PC_SKIP.includes(h.split('-')[0]) || h === 'kelola-premium') return;
  try { if (localStorage.getItem(PC_SEEN)) return; } catch (_) { return; }
  const o = document.createElement('div'); o.id = 'pcSheet'; o.className = 'pcov'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-labelledby', 'pcTitle');
  o.innerHTML = `<div class="pcwrap">${planCompare('sheet')}</div>`;
  document.body.appendChild(o); document.body.classList.add('pcopen');
  o.addEventListener('click', e => { if (e.target === o) pcClose(true); });
  setTimeout(() => { const f = o.querySelector('.pcseg .on'); if (f) f.focus({ preventScroll: true }); }, 30);
}
V.premium = () => {
  const A = Auth.state;
  const intro = head({ jp: 'プレミアム', kana: 'プレミアム', romaji: 'puremiamu', title: 'Pilih Paket Premium', sub: 'Pilih paket, baca detailnya di Lynk.id, lalu bayar. Premium aktif otomatis di akunmu setelah pembayaran terverifikasi.' });
  const msg = '<p id="authMsg" class="authmsg" role="status" aria-live="polite"></p>';
  if (A.configured && !A.ready) return `${intro}<p class="loading">Memuat paket…</p>`;
  if (!shopOn()) return `${intro}<div class="card sec"><p class="small mute">Pemilihan paket di halaman ini belum dibuka.</p><div class="row">${buyLink('btn pri')}<a class="btn ghost" href="#akun">Akun & Premium</a></div></div>${foot()}`;
  const m = A.membership, life = !!(m && m.lifetime);
  const who = A.user ? `<div class="card note sec"><p class="small" style="margin:0">Masuk sebagai <b>${esc(A.user.email)}</b>. ${memberChip(A)}</p>${A.entitled && m && m.expires_at ? '<p class="tiny" style="margin:6px 0 0">Jika kamu membeli lagi sebelum masa aktif habis, sisa waktumu tetap dihitung.</p>' : ''}</div>`
    : `<div class="card note sec"><p class="small" style="margin:0">Masuk atau daftar dulu sebelum memilih paket, supaya pembayaran langsung tersambung ke akunmu. <a href="#akun">Masuk / Daftar</a></p></div>`;
  if (life) return `${intro}${who}<div class="card sec"><h2 class="h20">Kamu sudah Premium Lifetime</h2><p class="small mute">Tidak perlu membeli paket lagi.</p><a class="btn pri" href="${nextAction().href}">Lanjutkan belajar</a></div>${ordersCard(A)}${foot()}`;
  const R = A.ref, refOk = p => !!(R && p.referral_ready && p.referral_price_amount > 0 && p.referral_price_amount < p.price_amount);
  const refBox = R ? `<div class="card note sec refbox"><p class="small" style="margin:0">Kode referral <b>${esc(R.code)}</b>${R.creator ? ` dari ${esc(R.creator)}` : ''} dipakai. Harga di bawah sudah termasuk potongannya.</p><button class="btn sm ghost" data-act="clearref" style="margin-top:8px">Hapus kode</button></div>`
    : `<div class="card sec refbox"><form id="fRef" class="row" style="gap:8px;align-items:flex-end"><label class="tiny" style="flex:1">Punya kode referral? (opsional)<input class="inp code" name="ref" maxlength="20" autocapitalize="characters" autocomplete="off" placeholder="KODE"></label><button class="btn sm" type="submit" ${A.busy ? 'disabled' : ''}>Pakai kode</button></form>${A.refMsg ? `<p class="tiny err">${esc(A.refMsg)}</p>` : ''}</div>`;
  return `${intro}${who}${refBox}<div class="sec">${planCompare('page')}</div>${msg}
    ${ordersCard(A)}
    <div class="card sec"><h2 class="h20">Cara kerja</h2><ol class="steps"><li>Pilih paket di atas. Kamu dibawa ke halaman paket itu di Lynk.id, lengkap dengan gambar dan deskripsinya.</li><li>Tekan <b>Buy Now</b>, lalu bayar dengan metode yang tersedia di Lynk.</li><li>Premium aktif otomatis di akunmu setelah Lynk mengonfirmasi pembayaran ke sistem kami. Halaman "berhasil" di browser saja tidak mengaktifkan Premium.</li><li>Kembali ke situs ini. Jika status belum berubah, tekan <b>Cek status pembayaran</b>.</li></ol>
    <p class="tiny">Harga dalam rupiah dan dibayar sekali. Premium membuka semua modul di Level 3, 4, 6, 7, dan 8. Materi gratis tetap gratis.${ADMIN_WA() ? ` Ada kendala? <a href="${escUrl(waAdmin('Halo admin NICHIYOUBI, saya mau bertanya tentang pembelian Premium.'))}" target="_blank" rel="noopener">Tanya admin lewat WhatsApp</a>.` : ''}</p></div>${foot()}`;
};
/* ---------- Kelola Premium (khusus admin; server menolak selain admin) ---------- */
const ADM = { data: null, loading: false, user: null };
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
V['kelola-premium'] = () => {
  const A = Auth.state;
  const intro = head({ jp: '管理', kana: 'かんり', romaji: 'kanri', title: 'Kelola Premium', sub: 'Khusus admin. Setiap perubahan dicatat di server bersama nama admin dan alasannya.' });
  const msg = '<p id="authMsg" class="authmsg" role="status" aria-live="polite"></p>';
  if (A.configured && !A.ready) return `${intro}<p class="loading">Memeriksa sesi…</p>`;
  if (!A.user || !A.admin) return `${intro}<div class="card sec"><p class="small mute">Halaman ini khusus admin. <a href="#akun">Masuk</a> dengan akun admin.</p></div>${foot()}`;
  if (!ADM.data) { if (!ADM.loading) { ADM.loading = true; Auth.admin.load().then(d => { ADM.data = d; ADM.loading = false; rerender(); }); } return `${intro}<p class="loading">Memuat data…</p>`; }
  const d = ADM.data, st = d.stats || {};
  const tile = (n, t) => `<div class="card stat"><b>${esc(String(n == null ? '—' : n))}</b><span class="tiny">${t}</span></div>`;
  const stats = `<div class="grid g3 sec admstats">${tile(st.users, 'Pengguna')}${tile(st.trial, 'Trial aktif')}${tile(st.premium, 'Premium aktif')}${tile(st.lifetime, 'Lifetime')}${tile(st.orders_pending, 'Pesanan menunggu bayar')}${tile(st.orders_paid_30d, 'Pesanan lunas (30 hari)')}${tile(st.revenue_idr_30d == null ? null : money(st.revenue_idr_30d, 'IDR'), 'Pemasukan (30 hari)')}${tile(st.payments_need_review, 'Pembayaran perlu dicek')}${tile(st.webhooks_rejected_7d, 'Webhook ditolak (7 hari)')}${tile(st.referral_owed == null ? null : money(st.referral_owed, 'IDR'), 'Komisi kreator terutang')}</div>`;
  const plans = `<div class="card sec"><h2 class="h20">Paket & harga</h2><p class="tiny">Harga di sini yang tampil di situs dan dipakai untuk pesanan baru. Pesanan yang sudah dibuat tetap memakai harganya sendiri. <b>Ubah juga harga produk yang sama di Lynk.id.</b> Jika harga di sini lebih tinggi dari di Lynk, pembayaran akan tertahan untuk dicek; jika lebih rendah, pembeli membayar lebih mahal dari yang tampil.</p>
    ${d.plans.map(p => `<form class="stackf admplan" data-adm="fPlan" data-id="${esc(p.id)}"><b>${esc(p.name_id)}</b> <span class="tiny">${p.duration_months == null ? 'Lifetime' : p.duration_months + ' bulan'} · ${p.price_currency}</span>
      <label class="tiny">Harga (${esc(p.price_currency)})<input class="inp" type="number" name="price" min="1" step="1" value="${esc(String(p.price_amount))}" required></label>
      <label class="tiny">Tautan checkout Lynk<input class="inp" type="url" name="url" pattern="https://lynk\\.id/.+" value="${esc(p.lynk_checkout_url || '')}" placeholder="https://lynk.id/…/checkout"></label>
      <label class="tiny row" style="gap:8px"><input type="checkbox" name="active" ${p.active ? 'checked' : ''}> Tampil dan bisa dibeli</label>
      <button class="btn sm" type="submit">Simpan ${esc(p.name_id)}</button></form>`).join('<hr>')}</div>`;
  const review = `<div class="card sec"><h2 class="h20">Pembayaran perlu dicek (${d.review.length})</h2>${d.review.length ? '<p class="tiny">Pembayaran sah dari Lynk yang belum bisa dipasangkan otomatis ke pesanan (misalnya nominal kurang atau pembeli tidak lewat halaman paket). Periksa dulu, lalu sambungkan ke pesanan yang benar.</p>' : '<p class="small mute">Tidak ada.</p>'}
    ${d.review.map(r => `<form class="stackf admrev" data-adm="fReapply" data-ref="${esc(r.ref_id)}"><span class="small"><b>${esc(r.ref_id)}</b> · ${money(r.grand_total, r.currency || 'IDR')} · ${esc(r.customer_email || 'tanpa email')}</span><span class="tiny">${esc(String(r.items || '').slice(0, 160))}</span><span class="tiny">Catatan: ${esc(r.process_error || '—')}</span>
      <label class="tiny">ID pesanan tujuan<input class="inp" name="order" required placeholder="xxxxxxxx-xxxx-…"></label><label class="tiny">Alasan<input class="inp" name="reason" required maxlength="200"></label><button class="btn sm" type="submit">Sambungkan & terapkan</button></form>`).join('<hr>')}</div>`;
  const pct = r => r.kind === 'persen' ? `${Number(r.value)}%` : money(r.value, 'IDR');
  const refPlans = `<p class="tiny"><b>Harga dengan kode referral.</b> Setiap paket butuh produk tersembunyi TERPISAH di Lynk dengan harga ini (harga resmi dikurangi potongan). Kode baru bisa dipakai pembeli setelah tautan produk referral diisi.</p>
    ${d.plans.map(p => `<form class="stackf admplan" data-adm="fPlanRef" data-id="${esc(p.id)}"><b class="small">${esc(p.name_id)}: harga dengan kode</b> <span class="tiny">${p.referral_ready ? 'siap dipakai' : 'belum siap (tautan Lynk referral kosong)'}</span>
      <label class="tiny">Harga dengan kode (${esc(p.price_currency)})<input class="inp" type="number" name="price" min="1" step="1" value="${p.referral_price_amount == null ? '' : esc(String(p.referral_price_amount))}"></label>
      <label class="tiny">Tautan checkout produk referral di Lynk<input class="inp" type="url" name="url" pattern="https://lynk\\.id/.+" value="${esc(p.lynk_checkout_url_referral || '')}" placeholder="https://lynk.id/…/checkout"></label>
      <button class="btn sm" type="submit">Simpan harga kode ${esc(p.name_id)}</button></form>`).join('<hr>')}`;
  const refForm = (r) => `<form class="stackf" data-adm="fRefSave" ${r ? `data-code="${esc(r.code)}"` : ''}>${r ? '' : '<b class="small">Kode baru</b><label class="tiny">Kode (A-Z dan angka, 4–20)<input class="inp code" name="code" required maxlength="20" pattern="[A-Za-z0-9]{4,20}" autocapitalize="characters"></label>'}
      <label class="tiny">Nama kreator<input class="inp" name="creator" required maxlength="80" value="${r ? esc(r.creator) : ''}"></label>
      <label class="tiny">Kontak (hanya admin yang melihat)<input class="inp" name="contact" maxlength="200" value="${r && r.contact ? esc(r.contact) : ''}"></label>
      <div class="row" style="gap:8px"><label class="tiny">Komisi<select class="inp" name="kind"><option value="persen" ${!r || r.kind === 'persen' ? 'selected' : ''}>Persen dari harga dibayar</option><option value="nominal" ${r && r.kind === 'nominal' ? 'selected' : ''}>Nominal tetap (Rp)</option></select></label>
      <label class="tiny">Nilai<input class="inp" type="number" name="value" min="0" step="any" required value="${r ? esc(String(r.value)) : '20'}"></label></div>
      <label class="tiny row" style="gap:8px"><input type="checkbox" name="active" ${!r || r.active ? 'checked' : ''}> Aktif (bisa dipakai pembeli)</label>
      <label class="tiny">Catatan<input class="inp" name="note" maxlength="200" value="${r && r.note ? esc(r.note) : ''}"></label>
      <button class="btn sm" type="submit">${r ? 'Simpan ' + esc(r.code) : 'Buat kode'}</button></form>`;
  const refs = d.refs || [], coms = d.commissions || [];
  const refCard = `<div class="card sec"><h2 class="h20">Kode referral kreator (${refs.length})</h2><p class="tiny">Pembeli yang memakai kode mendapat harga dengan kode di atas. Komisi dihitung dari harga yang benar-benar dibayar, hanya untuk pembayaran yang sudah diverifikasi Lynk. Mengubah tarif hanya berlaku untuk transaksi berikutnya. Transfer komisi ke kreator dilakukan di luar situs; di sini hanya dicatat.</p>
    ${refs.map(r => `<details class="admref"><summary><b>${esc(r.code)}</b> · ${esc(r.creator)} · ${pct(r)} · ${r.active ? 'aktif' : 'nonaktif'} · ${r.transactions} transaksi · terutang <b>${money(r.owed, 'IDR')}</b> · dibayar ${money(r.paid, 'IDR')}</summary>
      <p class="tiny">Omzet ${money(r.revenue, 'IDR')} · potongan diberikan ${money(r.discount, 'IDR')}${r.pending_orders ? ` · ${r.pending_orders} pesanan menunggu bayar` : ''}. Tautan untuk kreator: <code>${esc(location.origin + location.pathname)}?ref=${esc(r.code)}</code></p>
      ${refForm(r)}
      ${r.owed > 0 ? `<form class="stackf" data-adm="fPayCode" data-code="${esc(r.code)}" style="margin-top:10px"><b class="small">Tandai semua komisi terutang ${esc(r.code)} (${money(r.owed, 'IDR')}) sudah dibayar</b><label class="tiny">Catatan transfer<input class="inp" name="note" required maxlength="200" placeholder="mis. transfer 15 Des"></label><button class="btn sm" type="submit">Tandai sudah dibayar</button></form>` : ''}</details>`).join('')}
    <hr>${refForm(null)}<hr>${refPlans}</div>`;
  const comCard = `<div class="card sec"><h2 class="h20">Transaksi dengan kode referral</h2>${coms.length ? `<ul class="orders">${coms.map(c => `<li><span><b>${esc(c.code)}</b> · ${esc(c.plan_id)} · dibayar ${money(c.amount_paid, c.currency)} · komisi <b>${money(c.commission_amount, c.currency)}</b><br><span class="tiny">${fmtTime(c.created_at)} · <code>${esc(c.order_id)}</code>${c.paid_note ? ' · ' + esc(c.paid_note) : ''}</span>
      <form class="row" data-adm="fCom" data-order="${esc(c.order_id)}" style="gap:6px;margin-top:6px"><select class="inp" name="status">${['belum_dibayar', 'dibayar', 'batal'].map(x => `<option value="${x}" ${c.status === x ? 'selected' : ''}>${x.replace('_', ' ')}</option>`).join('')}</select><input class="inp" name="note" required maxlength="200" placeholder="catatan"><button class="btn sm" type="submit">Ubah</button></form></span><span class="chip ${c.status === 'dibayar' ? 'done' : ''}">${esc(c.status.replace('_', ' '))}</span></li>`).join('')}</ul>` : '<p class="small mute">Belum ada transaksi dengan kode.</p>'}</div>`;
  const orders = `<div class="card sec"><h2 class="h20">Pesanan terbaru</h2>${d.orders.length ? `<ul class="orders">${d.orders.map(o => `<li><span><b>${esc(o.plan_name)}</b> · ${money(o.amount, o.currency)}<br><span class="tiny">${fmtTime(o.created_at)} · <code>${esc(o.id)}</code>${o.referral_code ? ' · kode ' + esc(o.referral_code) : ''}${o.result ? ' · ' + esc(o.result) : ''}</span></span><span class="chip ${o.status === 'paid' ? 'done' : ''}">${esc(o.status)}</span></li>`).join('')}</ul>` : '<p class="small mute">Belum ada pesanan.</p>'}</div>`;
  const u = ADM.user;
  const userBox = !u ? '' : u.none ? `<p class="small mute">Tidak ada akun dengan email ${esc(u.email)}.</p>` : `<div class="note card" style="margin-top:10px"><p class="small" style="margin:0"><b>${esc(u.email)}</b> · daftar ${fmtTime(u.created_at)} · email ${u.email_confirmed ? 'terkonfirmasi' : 'belum dikonfirmasi'}${u.trial_used ? ' · trial sudah dipakai' : ''}</p>
      <p class="small">Akses: ${u.active ? `aktif (${esc(u.source || '')}${u.plan_id ? ', ' + esc(u.plan_id) : ''}) ${u.expires_at ? 'sampai ' + fmtTime(u.expires_at) : 'tanpa batas'}` : 'tidak aktif'}</p>
      ${(u.orders || []).length ? `<ul class="orders">${u.orders.map(o => `<li><span>${esc(o.plan)} · ${money(o.amount, o.currency)}<br><span class="tiny">${fmtTime(o.created_at)} · <code>${esc(o.id)}</code></span></span><span class="chip">${esc(o.status)}</span></li>`).join('')}</ul>` : '<p class="tiny">Belum ada pesanan.</p>'}
      <form class="stackf" data-adm="fAccess" data-uid="${esc(u.id)}" style="margin-top:10px"><b class="small">Ubah akses secara manual</b>
        <label class="tiny">Paket<select class="inp" name="plan">${d.plans.map(p => `<option value="${esc(p.id)}">${esc(p.name_id)}</option>`).join('')}</select></label>
        <label class="tiny">Berlaku sampai (tanggal WIB)<input class="inp" type="date" name="until"></label>
        <label class="tiny row" style="gap:8px"><input type="checkbox" name="life"> Tanpa batas waktu</label>
        <label class="tiny">Alasan<input class="inp" name="reason" required maxlength="200"></label>
        <button class="btn sm" type="submit">Simpan akses</button></form></div>`;
  const find = `<div class="card sec auth"><h2 class="h20">Cari pengguna</h2><form class="stackf" data-adm="fFindUser"><label class="tiny">Email akun<input class="inp" type="email" name="email" required value="${u ? esc(u.email) : ''}"></label><button class="btn sm" type="submit">Cari</button></form>${userBox}</div>`;
  return `${intro}${d.err ? `<p class="authmsg err">Sebagian data gagal dimuat: ${esc(d.err)}</p>` : ''}${msg}<div class="row sec"><button class="btn sm" data-act="admreload">${ic('cloud', 16)}Muat ulang data</button></div>${stats}${review}${plans}${refCard}${comCard}${find}${orders}${foot()}`;
};
async function admSubmit(id, f, form) {
  const fail = t => authDo(Promise.resolve({ error: t }));
  const txt = k => String(f.get(k) || '').trim();
  let r;
  if (id === 'fPlan') {
    const price = Number(txt('price')), url = txt('url');
    if (!Number.isInteger(price) || price <= 0) return fail('Harga harus angka bulat lebih dari 0.');
    if (url && !/^https:\/\/lynk\.id\/[A-Za-z0-9_./-]+$/.test(url)) return fail('Tautan checkout harus berupa tautan lynk.id.');
    r = await authDo(Auth.admin.updatePlan(form.dataset.id, price, f.get('active') === 'on', url));
  } else if (id === 'fPlanRef') {
    const raw = txt('price'), price = raw === '' ? null : Number(raw), url = txt('url');
    if (price !== null && (!Number.isInteger(price) || price <= 0)) return fail('Harga dengan kode harus angka bulat lebih dari 0, atau kosong.');
    if (url && !/^https:\/\/lynk\.id\/[A-Za-z0-9_./-]+$/.test(url)) return fail('Tautan produk referral harus berupa tautan lynk.id.');
    r = await authDo(Auth.admin.updatePlanReferral(form.dataset.id, price, url));
  } else if (id === 'fRefSave') {
    const code = (form.dataset.code || txt('code')).toUpperCase(), value = Number(txt('value')), kind = txt('kind');
    if (!/^[A-Z0-9]{4,20}$/.test(code)) return fail('Kode hanya boleh huruf A-Z dan angka, 4 sampai 20 karakter.');
    if (!Number.isFinite(value) || value < 0 || (kind === 'persen' && value > 100)) return fail('Komisi tidak valid. Persen harus 0 sampai 100.');
    r = await authDo(Auth.admin.saveRef(code, txt('creator'), txt('contact'), kind, value, f.get('active') === 'on', txt('note')));
  } else if (id === 'fPayCode') {
    r = await authDo(Auth.admin.payCode(form.dataset.code, txt('note')));
  } else if (id === 'fCom') {
    if (!UUID_RE.test(form.dataset.order || '')) return fail('ID pesanan tidak valid.');
    r = await authDo(Auth.admin.markCommission(form.dataset.order, txt('status'), txt('note')));
  } else if (id === 'fReapply') {
    if (!UUID_RE.test(txt('order'))) return fail('ID pesanan tidak valid. Salin dari daftar pesanan.');
    r = await authDo(Auth.admin.reapply(form.dataset.ref, txt('order'), txt('reason')));
  } else if (id === 'fFindUser') {
    r = await Auth.admin.findUser(txt('email'));
    if (r.error) return authDo(Promise.resolve(r));
    ADM.user = r.data || { none: true, email: txt('email') }; rerender(); return;
  } else if (id === 'fAccess') {
    const life = f.get('life') === 'on', until = txt('until');
    if (!life && !/^\d{4}-\d{2}-\d{2}$/.test(until)) return fail('Isi tanggal berakhir, atau centang Tanpa batas waktu.');
    r = await authDo(Auth.admin.setAccess(form.dataset.uid, txt('plan'), life ? null : new Date(until + 'T23:59:59+07:00').toISOString(), txt('reason')));
    if (!r.error && ADM.user && ADM.user.email) { const u = await Auth.admin.findUser(ADM.user.email); if (!u.error) ADM.user = u.data; }
  }
  if (r && !r.error) { ADM.data = null; rerender(); }
}
V.akun = () => {
  const A = Auth.state;
  const intro = head({ jp: 'アカウント', kana: 'アカウント', romaji: 'akaunto', title: 'Akun & Premium', sub: 'Akun gratis dipakai untuk membuka materi, latihan, Kartu Huruf, dan Flashcard, sekaligus menyimpan progres di semua perangkat. Materi gratis tetap gratis.' });
  const msg = '<p id="authMsg" class="authmsg" role="status" aria-live="polite"></p>';
  if (!A.configured) return `${intro}<div class="card sec"><h2 class="h20">Login belum aktif di versi ini</h2><p class="small mute">${A.msg ? esc(A.msg) + ' ' : ''}Fitur akun berjalan di website NICHIYOUBI yang di-hosting pemiliknya (mis. GitHub Pages) setelah Supabase dikonfigurasi. Di penampil Claude, login tidak tersedia.</p>${Auth.buyUrl() ? `<a class="btn" href="${escUrl(Auth.buyUrl())}" target="_blank" rel="noopener">Info pembelian</a>` : ''}</div>${foot()}`;
  if (!A.ready) return `${intro}<p class="loading">Memeriksa sesi…</p>`;
  if (A.recovery) return newPwForm(intro, msg);
  if (!A.user) {
    const tabs = { masuk: 'Masuk', daftar: 'Daftar', lupa: 'Lupa kata sandi' };
    const form = authTab === 'lupa' ? `<form id="fReset" class="stackf"><label class="tiny">Email<input class="inp" type="email" name="email" autocomplete="email" required></label><button class="btn pri" type="submit">Kirim tautan atur ulang</button></form>`
      : `<form id="${authTab === 'daftar' ? 'fSignup' : 'fLogin'}" class="stackf"><label class="tiny">Email<input class="inp" type="email" name="email" autocomplete="email" required></label><label class="tiny">Kata sandi${authTab === 'daftar' ? ' (min. 8 karakter, huruf + angka)' : ''}<input class="inp" type="password" name="pw" minlength="${authTab === 'daftar' ? 8 : 6}" autocomplete="${authTab === 'daftar' ? 'new-password' : 'current-password'}" required></label><button class="btn pri" type="submit" ${A.busy ? 'disabled' : ''}>${authTab === 'daftar' ? 'Buat akun' : 'Masuk'}</button></form>`;
    return `${intro}<div class="grid g2 sec" style="align-items:start"><div class="card auth"><div class="tabs">${Object.entries(tabs).map(([k, v]) => `<button type="button" class="${authTab === k ? 'on' : ''}" data-act="authtab" data-v="${k}">${v}</button>`).join('')}</div>${form}${msg}${authTab === 'daftar' ? (shopOn() ? '<p class="tiny">Pernah membeli Premium di Lynk.id sebelumnya? Daftar dengan <b>email yang sama</b>: Premium aktif otomatis. Punya kode aktivasi? Masuk, lalu masukkan kodenya.</p>' : '<p class="tiny">Daftar dengan <b>email yang sama</b> seperti saat membeli di Lynk.id: Premium aktif otomatis. Punya kode aktivasi? Masuk, lalu masukkan kodenya.</p>') : ''}</div>
      <div class="card"><h2 class="h20">Cara mendapatkan Premium</h2>${shopOn() ? '<ol class="steps"><li>Masuk atau daftar di halaman ini.</li><li>Pilih paket di halaman Premium, lalu bayar di Lynk.id.</li><li>Premium aktif otomatis di akunmu setelah pembayaran terverifikasi.</li><li>Punya kode aktivasi (NCY-XXXX-XXXX-XXXX)? Masuk, lalu masukkan kodenya di halaman ini.</li></ol>' : `<ol class="steps"><li>Beli ${esc(Auth.productName())} di Lynk.id. Ingat <b>email</b> yang kamu isi saat membayar.</li><li>Daftar di halaman ini dengan <b>email yang sama</b>. Premium aktif otomatis, tanpa menunggu kode.</li><li>Punya kode aktivasi (NCY-XXXX-XXXX-XXXX)? Masuk, lalu masukkan kodenya di halaman ini.</li></ol>`}${buyLink('btn', shopOn() ? 'Lihat paket Premium' : 'Beli Premium')}${ADMIN_WA() ? `<a class="btn ghost" href="${escUrl(waAdmin('Halo admin NICHIYOUBI, saya mau bertanya tentang Premium.'))}" target="_blank" rel="noopener">Tanya Admin (WhatsApp)</a>` : ''}<p class="tiny" style="margin-top:10px">Progres yang sudah ada di perangkat ini akan ditawarkan untuk disimpan ke akunmu.</p></div></div>${foot()}`;
  }
  const conflict = A.conflict ? `<div class="card note" style="margin-top:16px"><b>Ada dua versi progres.</b><p class="small">Di akun (cloud): diperbarui ${fmtTime(A.conflict.remoteAt)}. Di perangkat ini: diperbarui ${fmtTime(A.conflict.localAt)}. Pilih yang dipakai — versi lain akan ditimpa.</p><div class="row"><button class="btn pri sm" data-act="resolve" data-v="cloud">Pakai progres di akun</button><button class="btn sm" data-act="resolve" data-v="local">Pakai progres perangkat ini</button></div></div>` : '';
  return `${intro}${conflict}<div class="grid g2 sec" style="align-items:start">
    <div class="card"><div class="tiny">Masuk sebagai</div><h2 class="h20" style="word-break:break-all">${esc(A.user.email)}</h2>
      <p>${memberChip(A)}</p>
      <p class="small mute" id="syncStatus">${A.conflict ? 'Sinkron dijeda sampai kamu memilih versi progres.' : A.syncErr ? 'Gagal sinkron: ' + esc(A.syncErr) : 'Progres tersinkron: ' + fmtTime(A.syncAt)}</p>
      <div class="row"><button class="btn sm" data-act="syncnow" ${A.conflict ? 'disabled' : ''}>${ic('cloud', 16)}Sinkron sekarang</button><button class="btn ghost sm" data-act="logout">Keluar</button></div></div>
    ${A.entitled ? `<div class="card"><h2 class="h20">Materi premium terbuka</h2><p class="small mute">${D.catalog.length} modul premium (Level 3, 4, 6, 7, dan 8) sekarang bisa dipelajari.</p><div class="row"><a class="btn pri" href="${nextAction().href}">Lanjutkan belajar</a>${shopOn() && !(A.membership && A.membership.lifetime) ? '<a class="btn" href="#premium">Perpanjang atau ganti paket</a>' : ''}</div></div>`
      : `${trialCard(A)}<div class="card auth"><h2 class="h20">Aktivasi Premium</h2><form id="fRedeem" class="stackf"><label class="tiny">Kode aktivasi<input class="inp code" name="code" placeholder="NCY-XXXX-XXXX-XXXX" autocapitalize="characters" autocomplete="off" required></label><button class="btn pri" type="submit">Aktifkan</button></form>${msg}${shopOn() ? '<p class="tiny">Belum membeli? <a href="#premium">Pilih paket Premium</a>. Premium aktif otomatis setelah pembayaran terverifikasi.</p>' : Auth.buyUrl() ? `<p class="tiny">Belum membeli? <a href="${escUrl(Auth.buyUrl())}" target="_blank" rel="noopener">Beli di sini</a>. Setelah membayar dengan email ini, muat ulang halaman: Premium aktif otomatis.</p>` : ''}${ADMIN_WA() ? `<p class="tiny">Sudah membeli tapi belum aktif (misalnya memakai email lain saat membayar)? <a href="${escUrl(waAdmin('Halo admin NICHIYOUBI, saya sudah membeli Premium tapi belum aktif. Email akun saya: ' + A.user.email))}" target="_blank" rel="noopener">Hubungi admin lewat WhatsApp</a>.</p>` : ''}</div>`}
  </div>${A.entitled ? msg : ''}${ordersCard(A)}${foot()}`;
};

/* ---------- dukung kami (dukungan sukarela) ---------- */
const DON = () => (window.NCY_CONFIG && window.NCY_CONFIG.donate) || {};
/* tombol dukungan: produk dukungan Lynk (jika diisi) lalu tautan lain */
const donLinks = () => { const d = DON(), lk = d.lynkUrl || d.lynkProfile; return [lk ? { label: 'Dukung lewat Lynk.id', url: lk, lynk: true } : null].concat(d.links || []).filter(l => l && l.url); };
const donateOn = () => { const d = DON(); return !!(donLinks().length || d.qris); };
function donateStrip() {
  if (!donateOn() || (location.hash || '').slice(1) === 'dukung') return '';
  return `<aside class="donstrip"><span>${ic('heart', 18)}</span><div><b>Dukung NICHIYOUBI</b><span class="tiny">Dukungan seikhlasnya membantu pengembangan materi baru.</span></div><a class="btn sm" href="#dukung">Dukung Kami</a></aside>`;
}
V.dukung = () => {
  const d = DON(), links = donLinks();
  const intro = head({ jp: '応援', kana: 'おうえん', romaji: 'ōen', title: 'Dukung Kami', sub: esc(d.message || '') });
  if (!donateOn()) return `${intro}<div class="empty sec">Halaman dukungan belum dibuka saat ini.</div>${foot()}`;
  return `${intro}<div class="grid g2 sec" style="align-items:start">
    <div class="card doncard"><div class="row" style="gap:10px">${ic('heart', 26)}<h2 class="h20" style="margin:0">Pilih cara mendukung</h2></div>
      <div class="donbtns">${links.map((l, i) => `<a class="btn ${i ? '' : 'pri'}" href="${escUrl(l.url)}" target="_blank" rel="noopener">${esc(l.label || 'Dukung Kami')} ${ic('arrow', 16)}</a>`).join('')}</div>
      ${links.some(l => l.lynk) ? `<ol class="steps small" style="margin-top:12px"><li>Tekan <b>Dukung lewat Lynk.id</b>. Halaman Lynk terbuka di tab baru.</li><li>${d.lynkUrl ? 'Isi nominal seikhlasnya' : 'Pilih produk <b>Dukung Kami</b>, lalu isi nominal seikhlasnya'}.</li><li>Bayar dengan QRIS, e-wallet, atau transfer bank yang tersedia di Lynk.</li></ol>` : ''}
      ${d.qris ? `<figure class="qris"><img src="${esc(d.qris)}" alt="Kode QRIS dukungan untuk NICHIYOUBI" loading="lazy"><figcaption class="tiny">Pindai dengan aplikasi bank atau e-wallet. Periksa nama penerima sebelum membayar.</figcaption></figure>` : ''}
    </div>
    <div class="card"><h2 class="h20">Perlu diketahui</h2><ul class="plain">
      <li>Dukungan bersifat sukarela, berapa pun nominalnya.</li>
      <li>Dukungan <b>tidak</b> membuka materi premium dan tidak memengaruhi lowongan, seleksi, atau keberangkatan apa pun.</li>
      <li>Untuk materi premium, gunakan kode aktivasi di menu <a href="#akun">Akun & Premium</a>.</li>
      <li>Kirim hanya lewat tautan resmi di halaman ini. NICHIYOUBI tidak pernah meminta dukungan dana lewat pesan pribadi.</li></ul>
      <p class="small" style="margin-top:10px">Terima kasih — どうもありがとうございます。</p></div>
  </div>${foot()}`;
};

/* ---------- Japan Career: lowongan Tokutei Ginou — lihat assets/js/jobs.js (data di Supabase, akses Premium 72 jam dijaga RLS) ---------- */

V.notfound = () => `<div class="empty"><h2>Halaman tidak ditemukan</h2><p><a href="#home">Kembali ke beranda</a></p></div>`;

/* ---------- wajib akun: Beranda, Cek Jalur, dan halaman info tetap terbuka; materi, latihan, Kartu Huruf, Flashcard perlu masuk ---------- */
const IM_PRACTICE = /^im-(latihan|mod|mtk|bank|sim|gabungan|jepang|fisik|wawancara|kurikulum|evaluasi)/;
function needLogin(h) { return /^(mod|eval|fc|job)-/.test(h) || h === 'flashcard' || h === 'kartu-huruf' || h.startsWith('kartu-huruf-') || h === 'ujian' || h === 'simulasi' || IM_PRACTICE.test(h); }
function gateWhat(h) {
  if (h.startsWith('fc-') || h === 'flashcard') return 'Flashcard Kotoba';
  if (h.startsWith('kartu-huruf')) return 'Kartu Huruf';
  if (h === 'ujian' || h.startsWith('eval-')) return 'latihan ujian';
  if (h === 'simulasi') return 'Simulasi Kerja';
  if (IM_PRACTICE.test(h)) return 'Latihan Seleksi IM';
  if (h.startsWith('job-')) return 'detail lowongan';
  const m = h.startsWith('mod-') && D.mods[h.slice(4)];
  return m ? 'materi “' + (m.title.split(': ')[1] || m.title) + '”' : 'materi ini';
}
V.gate = h => {
  const what = gateWhat(h), lang = h.startsWith('fc-') || h.startsWith('kartu-huruf') || /^mod-(l0|lv2|lv3|lv4)/.test(h);
  return `${head({ jp: 'ログイン', kana: 'ろぐいん', romaji: 'roguin', title: 'Masuk dulu, ya', sub: 'Daftar gratis, cukup email dan kata sandi. Materi gratis tetap gratis.' })}
  <div class="sec">${MK.say(lang ? 'miya-sekolah' : 'chibi-guru', h.startsWith('job-') ? 'Untuk membuka detail lowongan dan tombol Minat Lowongan, masuk ke akun NichiYoubi dulu. Daftarnya gratis.' : `Untuk membuka ${esc(what)}, masuk ke akun NICHIYOUBI dulu. Progres belajarmu jadi tersimpan dan bisa dilanjutkan di HP mana pun.`)}</div>
  <div class="card sec gatecard"><div class="row" style="gap:10px;flex-wrap:wrap"><a class="btn pri" href="#akun" data-act="gate" data-v="daftar">Daftar gratis</a><a class="btn" href="#akun" data-act="gate" data-v="masuk">Sudah punya akun? Masuk</a></div>
  <p class="tiny mute" style="margin:12px 0 0">${h.startsWith('job-') ? 'Daftar lowongan, Beranda, dan Cek Jalur tetap bisa dibuka tanpa akun.' : 'Beranda dan Cek Jalur tetap bisa dibuka tanpa akun.'}</p></div>${foot()}`;
};

/* ---------- statistik pengunjung (tanpa layanan luar; lihat supabase/migrations/20261222_01_site_stats.sql dan 20261228_01_site_stats_period.sql) ---------- */
const TRK = { last: '', at: 0, wait: null };
function visitorId() {
  try { let v = localStorage.getItem('ncy_vid'); if (!/^[0-9a-f-]{36}$/.test(v || '')) { v = crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }); localStorage.setItem('ncy_vid', v); } return v; } catch (_) { return null; }
}
function visitSource() {
  try { let s = sessionStorage.getItem('ncy_src'); if (s) return s;
    let host = ''; try { host = document.referrer ? new URL(document.referrer).hostname.toLowerCase().replace(/^www\./, '') : ''; } catch (_) { }
    s = !host || host === location.hostname.replace(/^www\./, '') ? 'langsung' : host.replace(/[^a-z0-9.-]/g, '').slice(0, 80) || 'lainnya';
    sessionStorage.setItem('ncy_src', s); return s; } catch (_) { return 'langsung'; }
}
function visitDevice() {
  const ua = navigator.userAgent || '', w = Math.min(screen.width || 0, screen.height || 0);
  if (/iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua)) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(ua))) return 'tablet';
  if (/Mobi|iPhone|Android/i.test(ua) || (w && w < 600)) return 'hp';
  return 'komputer';
}
function trackView(h) {
  const A = Auth.state; if (!A.configured) return;
  if (!A.ready) { TRK.wait = h; return; }
  if (A.admin || /\.pages\.dev$/.test(location.hostname)) return; // kunjungan admin dan salinan pratinjau tidak dihitung
  const path = String(h || 'home').toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 64) || 'home';
  if (path === 'reset' || (path === TRK.last && Date.now() - TRK.at < 1500)) return;
  TRK.last = path; TRK.at = Date.now();
  const vid = visitorId(); if (vid) Auth.track(vid, path, visitDevice(), visitSource());
}
/* Periode statistik: hari | minggu | bulan | tahun | semua | rentang. ref = tanggal mana saja di dalam periode (null = hari ini). */
const STAT = { unit: 'hari', ref: null, to: null, data: null, err: null, busy: false, bar: null };
const STU = [['hari', 'Harian'], ['minggu', 'Mingguan'], ['bulan', 'Bulanan'], ['tahun', 'Tahunan'], ['semua', 'Sejak awal'], ['rentang', 'Atur tanggal']];
const DEVN = { hp: 'HP', tablet: 'Tablet', komputer: 'Komputer' };
function pageName(p) {
  const n = NAV.find(x => x.h === p); if (n) return n.t;
  if (p === 'home') return 'Beranda';
  if (p === 'n3') return 'JLPT N3 (Segera hadir)';
  const sub = (pre, f) => { if (!p.startsWith(pre)) return null; const m = D.mods[p.slice(pre.length)]; return m ? f(m.title.split(': ')[1] || m.title) : null; };
  return sub('mod-', t => 'Materi · ' + t) || sub('fc-', t => 'Flashcard · ' + t) || sub('eval-', t => 'Evaluasi · ' + t)
    || (p.startsWith('kartu-huruf') ? 'Kartu Huruf' + (p.length > 11 ? ' · ' + p.slice(12) : '') : null)
    || (p.startsWith('level-lv') ? 'Level ' + p.slice(8) : null) || p;
}
function statLoad(unit, ref, to) {
  STAT.unit = unit; STAT.ref = ref || null; STAT.to = to || null; STAT.busy = true; STAT.err = null; STAT.bar = null;
  const no = STAT.no = (STAT.no || 0) + 1;
  if (location.hash === '#statistik') rerender();
  Auth.siteStats(unit, STAT.ref, STAT.to).then(r => { if (no !== STAT.no) return; STAT.busy = false; if (r.error) { STAT.err = r.error; STAT.data = null; } else STAT.data = r.data; if (location.hash === '#statistik') rerender(); });
}
/* tanggal 'YYYY-MM-DD' dihitung dalam UTC supaya zona waktu perangkat tidak menggesernya */
const STB = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const dUtc = k => new Date(String(k).slice(0, 10) + 'T00:00:00Z'), dKey = d => d.toISOString().slice(0, 10);
const dAdd = (k, n) => dKey(new Date(+dUtc(k) + n * 864e5));
const dTxt = (k, y) => { const d = dUtc(k); return `${d.getUTCDate()} ${STB[d.getUTCMonth()].slice(0, 3)}${y ? ' ' + d.getUTCFullYear() : ''}`; };
const dSpan = (a, b) => a === b ? dTxt(a, 1) : a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8)}–${dTxt(b, 1)}` : `${dTxt(a, a.slice(0, 4) !== b.slice(0, 4))} – ${dTxt(b, 1)}`;
function statName(unit, from, to) {
  const d = dUtc(from);
  if (unit === 'hari') return `${['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][d.getUTCDay()]}, ${dTxt(from, 1)}`;
  if (unit === 'bulan') return `${STB[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  return unit === 'tahun' ? String(d.getUTCFullYear()) : dSpan(from, to);
}
/* daftar periode untuk pilihan minggu/bulan/tahun, terbaru di atas; nilainya hari pertama periode */
function statOpts(unit, first, from, to, today) {
  let k = today; const out = [];
  for (let i = 0; i < 600; i++) {
    const d = dUtc(k), a = unit === 'minggu' ? dAdd(k, -((d.getUTCDay() + 6) % 7)) : unit === 'bulan' ? k.slice(0, 8) + '01' : k.slice(0, 4) + '-01-01';
    out.push(`<option value="${a}"${a === from ? ' selected' : ''}>${statName(unit, a, unit === 'minggu' ? dAdd(a, 6) : a)}</option>`);
    if (a <= first) break; k = dAdd(a, -1);
  }
  return out.join('');
}
const fmtN = n => Number(n || 0).toLocaleString('id-ID');
/* Backup semua catatan kunjungan (aktif + arsip) sebagai CSV, disimpan lewat unduhan browser */
async function statBackup() {
  if (STAT.saving) return; STAT.saving = true; toast('Menyiapkan backup…');
  try {
    let rows = [], after = 0;
    for (let i = 0; i < 400; i++) { const r = await Auth.siteBackup(after); const b = (r && r.rows) || []; rows = rows.concat(b); if (b.length < 5000) break; after = b[b.length - 1][0]; }
    const q = v => { const t = String(v == null ? '' : v); return /[",;\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
    const head = ['id', 'waktu_utc', 'tanggal_wib', 'kode_pengunjung', 'halaman', 'nama_halaman', 'masuk_akun', 'perangkat', 'asal', 'dari_arsip'];
    const lines = [head.join(',')].concat(rows.map(r => [r[0], r[1], r[2], r[3], r[4], pageName(r[4]), r[5] ? 'ya' : 'tidak', DEVN[r[6]] || r[6], r[7], r[8] ? 'ya' : 'tidak'].map(q).join(',')));
    const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const d = new Date(), pad = n => String(n).padStart(2, '0');
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `nichiyoubi-backup-kunjungan-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.csv`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast(`Backup ${fmtN(rows.length)} catatan diunduh`);
  } catch (e) { toast(/admin_site_backup|function|schema cache/i.test(String(e && e.message)) ? 'Backup belum aktif. Jalankan file SQL arsip di Supabase dulu.' : 'Backup gagal: ' + (e && e.message || e)); }
  STAT.saving = false;
}
V.statistik = () => {
  const A = Auth.state;
  const intro = head({ jp: '統計', kana: 'とうけい', romaji: 'tōkei', title: 'Statistik Situs', sub: 'Khusus admin. Pengunjung dihitung per browser, tanpa IP, email, atau lokasi. Kunjunganmu sendiri sebagai admin tidak dihitung.' });
  if (A.configured && !A.ready) return `${intro}<p class="loading">Memeriksa sesi…</p>`;
  if (!A.user || !A.admin) return `${intro}<div class="card sec"><p class="small mute">Halaman ini khusus admin. <a href="#akun">Masuk</a> dengan akun admin.</p></div>${foot()}`;
  if (!STAT.data && !STAT.err && !STAT.busy) { setTimeout(() => statLoad(STAT.unit, STAT.ref, STAT.to), 0); STAT.busy = true; }
  const S0 = STAT.data, U = STAT.unit;
  const tabs = `<div class="sttabs" role="group" aria-label="Pilih periode">${STU.map(([k, t]) => `<button type="button" class="${k === U ? 'on' : ''}" aria-pressed="${k === U}" data-act="statunit" data-v="${k}">${t}</button>`).join('')}</div>`;
  if (STAT.err) return `${intro}${tabs}<div class="card sec note red"><p class="small" style="margin:0">${/admin_site_period|function|does not exist|schema cache/i.test(STAT.err) ? 'Statistik per periode belum aktif. Jalankan file <b>supabase/migrations/20261228_01_site_stats_period.sql</b> sekali di Supabase → SQL Editor, lalu buka halaman ini lagi.' : esc(STAT.err)}</p></div>${foot()}`;
  if (!S0) return `${intro}${tabs}<p class="loading">Mengambil statistik…</p>`;
  /* selama periode baru dimuat, angka lama tampil redup dengan judul periodenya sendiri */
  const u = S0.unit, name = statName(u, S0.from, S0.to), TT = S0.total || {}, VS = S0.visitors || {}, AC = S0.accounts || {}, pct = n => TT.visits ? Math.round(n / TT.visits * 100) : 0;
  const isNow = S0.to >= S0.today, step = ['hari', 'minggu', 'bulan', 'tahun'].includes(u);
  const lblNow = { hari: 'hari ini', minggu: 'minggu ini', bulan: 'bulan ini', tahun: 'tahun ini' }[u], perName = step && isNow ? lblNow : u === 'semua' ? 'sejak awal' : name;
  const lim = `min="${S0.first}" max="${S0.today}"`;
  const nav = step ? `<div class="stnav"><button type="button" class="btn" data-act="statgo" data-v="${u}" data-k="${dAdd(S0.from, -1)}" aria-label="Periode sebelumnya"${S0.from <= S0.first ? ' disabled' : ''}>‹</button>
    ${u === 'hari' ? `<b class="stnav-n">${name}</b>` : `<select class="inp stnav-n" data-act="statpick" data-v="${u}" aria-label="Pilih periode">${statOpts(u, S0.first, S0.from, S0.to, S0.today)}</select>`}
    <button type="button" class="btn" data-act="statgo" data-v="${u}" data-k="${dAdd(S0.to, 1)}" aria-label="Periode berikutnya"${isNow ? ' disabled' : ''}>›</button></div>
    ${u === 'hari' ? `<div class="stpick"><input type="date" class="inp" id="stD" value="${S0.from}" ${lim} aria-label="Pilih tanggal"><button type="button" class="btn" data-act="statdate">Lihat tanggal ini</button></div>` : ''}`
    : u === 'semua' ? `<p class="stnav-n" style="margin:0"><b>${name}</b></p>`
      : `<div class="stpick two"><label>Dari<input type="date" class="inp" id="stA" value="${S0.from}" ${lim}></label><label>Sampai<input type="date" class="inp" id="stB" value="${S0.to}" ${lim}></label><button type="button" class="btn pri" data-act="statrange">Lihat</button></div>
      <div class="stquick">${[7, 30, 90].map(n => `<button type="button" class="btn sm" data-act="statlast" data-v="${n}">${n} hari terakhir</button>`).join('')}</div>`;
  const notes = [step && isNow && u !== 'hari' ? 'Periode ini masih berjalan.' : '', step && S0.from < S0.first ? `Dihitung sejak ${dTxt(S0.first, 1)}, saat pencatatan dimulai.` : '',
    S0.prev ? `${{ hari: 'Sehari', minggu: 'Minggu', bulan: 'Bulan', tahun: 'Tahun' }[u]} sebelumnya: ${fmtN(S0.prev.visits)} kunjungan.` : ''].filter(Boolean).join(' ');
  /* grafik: satu batang per jam/hari/minggu/bulan, ketuk untuk melihat angkanya; angka lengkap ada di tabel */
  const B = S0.bucket, SR = S0.series || [], word = { hour: 'jam', day: 'hari', week: 'minggu', month: 'bulan' }[B];
  const wk = x => dSpan(x.at.slice(0, 10) < S0.counted_from ? S0.counted_from : x.at.slice(0, 10), [dAdd(x.at, 6), S0.counted_to].sort()[0]);
  const bn = x => B === 'hour' ? `Jam ${x.at.slice(11, 13)}.00–${x.at.slice(11, 13)}.59` : B === 'day' ? dTxt(x.at, 1) : B === 'week' ? wk(x) : statName('bulan', x.at);
  const bs = x => B === 'hour' ? x.at.slice(11, 13) : B === 'month' ? STB[+x.at.slice(5, 7) - 1].slice(0, 3) : dTxt(x.at);
  const top = Math.max(0, ...SR.map(x => x.visits)), mag = 10 ** Math.floor(Math.log10(top || 1)), ymax = top <= 4 ? 4 : [1, 2, 4, 6, 8, 10].map(m => m * mag).find(m => m >= top);
  const nl = SR.length, every = Math.max(1, Math.ceil(nl / (B === 'hour' ? 8 : 6))), sel = STAT.bar != null && SR[STAT.bar];
  const bars = SR.map((x, i) => { const an = x.visits - x.signed; return `<button type="button" class="stb${STAT.bar === i ? ' on' : ''}" data-act="statbar" data-v="${i}" aria-label="${bn(x)}: ${x.visits} kunjungan, ${x.signed} dengan akun, ${an} tanpa akun"><span class="stb-c">${an ? `<span class="stb-a" style="height:${an / ymax * 100}%"></span>` : ''}${x.signed ? `<span class="stb-s" style="height:${x.signed / ymax * 100}%"></span>` : ''}</span><span class="stb-l">${i % every === 0 ? bs(x) : ''}</span></button>`; }).join('');
  const drill = { day: 'hari', month: 'bulan', week: 'minggu' }[B];
  const rows = SR.map(x => `<tr><td>${drill ? `<button type="button" class="stlink" data-act="statgo" data-v="${drill}" data-k="${[x.at.slice(0, 10), S0.counted_from].sort()[1]}">${bn(x)}</button>` : bn(x)}</td><td><b>${fmtN(x.visits)}</b></td><td>${fmtN(x.signed)}</td><td>${fmtN(x.visits - x.signed)}</td></tr>`).reverse().join('');
  const list = (rows, name, val, unit) => rows && rows.length ? `<div class="stl">${rows.map(r => { const mx = rows[0][val] || 1; return `<div class="stl-r"><span class="stl-n">${esc(name(r))}</span><span class="stl-v">${fmtN(r[val])}${unit ? ' ' + unit : ''}</span><span class="stl-b" style="width:${r[val] / mx * 100}%"></span></div>`; }).join('')}</div>` : '<p class="small mute">Belum ada data.</p>';
  const devTot = (S0.devices || []).reduce((a, x) => a + x.visitors, 0) || 1;
  return `${intro}${tabs}<div class="stbody${STAT.busy ? ' busy' : ''}" aria-busy="${STAT.busy}">
  <div class="card stper">${nav}</div>
  <section class="sec"><h2 class="h20">Total kunjungan ${esc(perName)}</h2><div class="card sthero">
    <p class="sthero-n"><b>${fmtN(TT.visits)}</b> kunjungan</p>
    ${TT.visits ? `<div class="stsplit" aria-hidden="true">${TT.signed ? `<span class="dot st-s" style="flex:${TT.signed}"></span>` : ''}${TT.anon ? `<span class="dot st-a" style="flex:${TT.anon}"></span>` : ''}</div>` : ''}
    <div class="stduo"><div><span><i class="dot st-s"></i>Dengan akun</span><b>${fmtN(TT.signed)}</b> <small>${pct(TT.signed)}%</small></div><div><span><i class="dot st-a"></i>Tanpa akun</span><b>${fmtN(TT.anon)}</b> <small>${TT.visits ? 100 - pct(TT.signed) : 0}%</small></div></div>
    ${notes ? `<p class="tiny mute" style="margin:12px 0 0">${notes}</p>` : ''}</div>
    <div class="stc two"><div class="card stk"><b>${fmtN(VS.all)}</b><span>Pengunjung berbeda</span><small>${fmtN(VS.signed)} dengan akun, ${fmtN(VS.anon)} tanpa akun</small></div>
    <div class="card stk"><b>${fmtN(S0.views)}</b><span>Halaman dibuka</span></div></div></section>
  <section class="sec"><h2 class="h20">Kunjungan per ${word}</h2><div class="card">
    <p class="tiny stleg"><span><i class="dot st-s"></i>Dengan akun</span><span><i class="dot st-a"></i>Tanpa akun</span></p>
    <div class="stplot"><div class="stgrid" aria-hidden="true">${[1, .5, 0].map(f => `<span style="bottom:${f * 100}%"><i>${fmtN(ymax * f)}</i></span>`).join('')}</div><div class="stbars${nl > 40 ? ' dense' : ''}">${bars}</div></div>
    <p class="small stcap" aria-live="polite">${sel ? `<b>${bn(sel)}</b>: ${fmtN(sel.visits)} kunjungan, ${fmtN(sel.signed)} dengan akun, ${fmtN(sel.visits - sel.signed)} tanpa akun.` : 'Ketuk satu batang untuk melihat angkanya.'}</p>
    <details class="stdet"${B === 'hour' ? '' : ' open'}><summary>Angka per ${word}</summary><table class="sttab"><thead><tr><th>${B === 'hour' ? 'Jam' : word[0].toUpperCase() + word.slice(1)}</th><th>Total</th><th>Dengan akun</th><th>Tanpa akun</th></tr></thead><tbody>${rows}</tbody></table>${drill && drill !== u ? `<p class="tiny mute" style="margin:8px 0 0">Ketuk ${word === 'hari' ? 'tanggalnya' : word + 'nya'} untuk membuka rinciannya.</p>` : ''}</details></div></section>
  <section class="sec"><h2 class="h20">Cara membaca angka</h2><div class="card small stread">
    <p><b>Kunjungan:</b> satu kali datang ke situs. Kalau lebih dari 30 menit tidak membuka halaman lalu kembali, dihitung kunjungan baru.</p>
    <p><b>Pengunjung berbeda:</b> dihitung per browser. Orang yang memakai HP dan laptop terhitung dua. Yang datang tiap hari tetap satu dalam sebulan, jadi angka bulanan bukan penjumlahan angka harian.</p>
    <p><b>Dengan akun:</b> sempat masuk akun. Yang membuka situs dulu lalu masuk tetap terhitung dengan akun. Yang punya akun tetapi tidak masuk terhitung tanpa akun.</p>
    <p><b>Mulai dicatat:</b> ${dTxt(S0.first, 1)}. Kunjungan sebelum itu tidak tercatat. Semua waktu dalam WIB.</p></div></section>
  <section class="sec"><h2 class="h20">Akun</h2><div class="stc three">
    <div class="card stk"><b>${fmtN(AC.new_period)}</b><span>Daftar ${esc(perName)}</span></div>
    <div class="card stk"><b>${fmtN(AC.total)}</b><span>Total akun</span></div>
    <div class="card stk"><b>${fmtN(AC.premium)}</b><span>Premium aktif</span></div></div></section>
  <section class="sec"><h2 class="h20">Halaman paling sering dibuka</h2><div class="card">${list(S0.pages, r => pageName(r.path), 'views', 'kali')}</div></section>
  <div class="grid g2 sec" style="align-items:start">
    <div><h2 class="h20">Asal pengunjung</h2><div class="card">${list(S0.sources, r => r.source === 'langsung' ? 'Langsung / aplikasi' : r.source, 'visitors', 'orang')}</div></div>
    <div><h2 class="h20">Perangkat</h2><div class="card">${list(S0.devices, r => (DEVN[r.device] || r.device) + ' · ' + Math.round(r.visitors / devTot * 100) + '%', 'visitors', 'orang')}</div></div></div>
  <section class="sec"><h2 class="h20">Backup data kunjungan</h2><div class="card stbak">
    <p class="small" style="margin:0 0 10px">Semua catatan kunjungan disimpan sebagai satu file CSV yang bisa dibuka di Excel atau Google Sheets. Catatan yang lebih dari 400 hari tidak dihapus, tetapi dipindah ke arsip dan ikut masuk ke file ini.</p>
    <div class="row between" style="gap:10px;flex-wrap:wrap"><span class="tiny mute">Di arsip: ${fmtN(S0.archived)} catatan</span><button type="button" class="btn pri" data-act="statbackup">Unduh backup</button></div>
    <p class="tiny mute" style="margin:10px 0 0">Supaya bisa memilih folder NichiYoubi-Backup di laptop: buka pengaturan Chrome, bagian Downloads, lalu nyalakan "Ask where to save each file before downloading".</p></div></section>
  <p class="sec"><button type="button" class="btn" data-act="statrefresh">Muat ulang angka</button></p></div>${foot()}`;
};

/* ---------- router ---------- */
/* modul awal N5 dan N4 (sebelum kumpulan bab): tombol pertama di baris "Lompat ke" membuka bab pertama level itu */
const babJump = id => {
  const L = level(D.modLevel[id]), nm = L && { lv3: 'N5', lv4: 'N4' }[L.id];
  const b = nm && L.modules.includes(id) && D.mods[(L.bonus || [])[0]], no = b && /^Bab \d+/.exec(b.title);
  return no ? `<a class="jump-bab" href="#mod-${b.id}" aria-label="Buka ${no[0]} ${nm}">${no[0]} ${nm}${ic('arrow', 15)}</a>` : '';
};
let deferredPrompt = null;
function installUI() {
  ['#installBox', '#installBox2'].forEach(sel => { const b = $(sel); if (b) b.innerHTML = deferredPrompt ? `<div class="card row between" style="margin-top:${sel === '#installBox' ? 36 : 0}px"><span>Pasang NICHIYOUBI di layar utama untuk akses cepat dan mode offline.</span><button class="btn pri" data-act="install">${ic('download', 16)}Pasang aplikasi</button></div>` : ''; });
}
function applySettings() { document.body.classList.toggle('nofuri', !S().settings.furi); document.body.classList.toggle('noromaji', !S().settings.romaji); }
function render() {
  let h = location.hash.slice(1) || 'home';
  /* Tautan email Supabase yang gagal/kedaluwarsa menaruh error di hash (#error=...&error_code=otp_expired).
     Dulu ini jatuh ke "Halaman tidak ditemukan". Sekarang diarahkan ke halaman atur ulang kata sandi. */
  if (/(^|&)(error|error_code|access_token|type)=/.test(h)) { history.replaceState(null, '', location.pathname + '#reset'); h = 'reset'; }
  if (h.startsWith('lesson-')) { location.replace('#mod-' + h.slice(7)); return; }
  if (/^(mod|fc)-l0-tulisan$/.test(h)) { location.replace('#' + h.replace('l0-tulisan', 'l0-pengenalan')); return; } // modul lama, sudah digabung ke Pengenalan
  if (h.startsWith('node-')) { location.replace('#roadmap'); return; }
  if (h === 'persiapan') { location.replace('#level-lv7'); return; }
  if (h === 'donasi') { location.replace('#dukung'); return; } // tautan lama
  if (window.SARAN) SARAN.seen(h);
  Engine.stop(); svClear(); $('#sv')?.remove();
  let html;
  const gate = Auth.state.configured && needLogin(h) && !Auth.state.user;
  if (gate) html = Auth.state.ready ? V.gate(h) : '<p class="loading">Memeriksa akun…</p>';
  else if ((h === 'im' || h.startsWith('im-')) && window.IM) html = IM.route(h) || V.notfound();
  else if (h === 'cek-jalur' && window.JALUR) html = JALUR.route();
  else if (h.startsWith('mod-')) html = V.mod(h.slice(4));
  else if (h.startsWith('level-')) html = V.level(h.slice(6));
  else if (h.startsWith('eval-')) html = V.eval(h.slice(5));
  else if ((h === 'karier' || h === 'kelola-lowongan' || h.startsWith('job-')) && window.JOBS) html = JOBS.route(h);
  else if ((h === 'saran' || h === 'kelola-saran') && window.SARAN) html = SARAN.route(h);
  else if (h === 'kartu-huruf' || h.startsWith('kartu-huruf-')) html = V.ks(h.slice(12));
  else if (h.startsWith('fc-')) html = V.fc(h.slice(3));
  else html = (Object.prototype.hasOwnProperty.call(V, h) ? V[h] : V.notfound)();
  $('#view').innerHTML = html;
  /* Tema 4A: baris "Lompat ke" di halaman modul, dibuat dari judul bagian yang sudah ada (tampilan saja) */
  if (h.startsWith('mod-')) { const hs = [...document.querySelectorAll('#view h2')].filter(x => !x.closest('.phead')); if (hs.length > 2) { const lab = t => (t.split(/[　-鿿]/)[0] || t).trim(); hs.forEach((x, i) => { x.id = x.id || 'bag-' + (i + 1); }); const nav = document.createElement('nav'); nav.className = 'jump'; nav.setAttribute('aria-label', 'Lompat ke bagian'); nav.innerHTML = '<span class="jump-l">Lompat ke</span>' + babJump(h.slice(4)) + hs.map(x => `<a href="#${location.hash.slice(1)}" data-jump="${x.id}">${esc(lab(x.textContent))}</a>`).join(''); const ph = document.querySelector('#view .phead'); (ph && ph.nextElementSibling ? ph.nextElementSibling : ph).after(nav); } }
  /* Tema 4A: label kolom untuk tabel bertumpuk di HP (tampilan saja) */
  document.querySelectorAll('#view table.stack').forEach(t => { const hs = [...t.querySelectorAll('thead th')].map(th => th.textContent); t.querySelectorAll('tbody tr').forEach(tr => [...tr.children].forEach((td, i) => { if (!td.dataset.l && hs[i]) td.dataset.l = hs[i]; })); });
  document.body.dataset.page = h.split('-')[0];
  drawNav(h); applySettings(); installUI(); pcMaybe(h); trackView(h);
  $('#side').classList.remove('open');
}
/* halaman Bidang: buka/tutup daftar modul; kotak yang ditekan tetap di posisi layar yang sama */
function foldTrack(b) {
  const k = b.dataset.v, y = b.getBoundingClientRect().top;
  trackOpen = trackOpen === k ? null : k;
  if (trackOpen && S().track !== k) { Store.set('track', k); toast('Spesialisasi disimpan'); }
  render();
  const n = document.querySelector(`#view [data-fold][data-v="${k}"]`); if (!n) return;
  n.focus({ preventScroll: true });
  pageTo(0, pageY() + n.getBoundingClientRect().top - y);
  /* kotak ditekan dekat bawah layar: naikkan supaya daftar modulnya langsung terlihat */
  const l = trackOpen && $('#view .trackmods');
  if (l && l.getBoundingClientRect().top > innerHeight * .6) scrollTo({ top: pageY() + n.getBoundingClientRect().top - 120, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
function rerender() { const y = pageY(); render(); pageTo(0, y); }
/* dipakai imjapan.js */
window.UI = { head, foot, startJp, bar, chipSt, ring, rerender, waAdmin, visitorId, visitDevice, pageName };
addEventListener('hashchange', () => {
  const go = bidGo; bidGo = null; homeBid = false;
  render(); pageTo(0, 0);
  const n = go && document.querySelector(`#view [data-fold][data-v="${go}"]`);
  if (n) { n.focus({ preventScroll: true }); pageTo(0, pageY() + n.getBoundingClientRect().top - 90); }
});

/* ---------- aksi ---------- */
document.addEventListener('click', e => {
  const jp = e.target.closest('[data-jump]'); if (jp) { e.preventDefault(); const t = document.getElementById(jp.dataset.jump); if (t) t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); return; }
  const b = e.target.closest('[data-act],[data-imact],[data-lact]');
  if (!b) { if ($('#side').classList.contains('open') && !e.target.closest('#side')) $('#side').classList.remove('open'); return; }
  if (Engine.handle(b)) return;
  if (window.IM && b.dataset.imact) { IM.click(b); return; }
  if (window.JOBS && b.dataset.lact) { JOBS.click(b); return; }
  const a = b.dataset.act;
  if (a === 'menu') { $('#side').classList.toggle('open'); }
  else if (a === 'path') { Store.set('path', b.dataset.v); toast(b.dataset.v === 'ssw' ? 'Jalur Tokutei Ginou dipilih' : 'Jalur Ikusei Shuro dipilih'); rerender(); }
  else if (a === 'track' && b.dataset.fold) foldTrack(b);
  else if (a === 'hmenu') { homeBid = !homeBid; b.setAttribute('aria-expanded', homeBid); $('#hmBid').hidden = !homeBid; }
  else if (a === 'hbid') { bidGo = trackOpen = b.dataset.v; Store.set('track', bidGo); location.hash = '#bidang'; }
  else if (a === 'track') { Store.set('track', b.dataset.v); toast('Spesialisasi disimpan'); rerender(); }
  else if (a === 'field') { Store.set('field', b.dataset.v); if (['konstruksi', 'manufaktur'].includes(b.dataset.v) && !S().track) Store.set('track', b.dataset.v); toast('Bidang disimpan'); rerender(); }
  else if (a === 'needchoice') { e.preventDefault(); toast('Pilih dulu jalur/spesialisasi di halaman ini'); }
  else if (a === 'say') say(b.dataset.t);
  else if (a === 'togfuri') { Store.setting('furi', !S().settings.furi); rerender(); }
  else if (a === 'togromaji') { Store.setting('romaji', !S().settings.romaji); rerender(); }
  else if (a === 'lessondone') { Store.finishLesson(b.dataset.l, null); toast('Modul ditandai selesai'); rerender(); }
  else if (a === 'lessonreset') { Store.resetLesson(b.dataset.l); toast('Status modul direset'); rerender(); }
  else if (a === 'simf') { simFilter = b.dataset.v; rerender(); }
  else if (a === 'bank') { Engine.start($('#bankq'), bankSet(10), { regen: () => bankSet(10), turns: true }); $('#timerBox').innerHTML = ''; }
  else if (a === 'sim') {
    const name = 'Simulasi ' + (bankF.trk !== 'all' ? level('lv6').tracks[bankF.trk].title : bankF.lv === 'all' ? 'semua level' : 'Level ' + level(bankF.lv).no);
    $('#timerBox').innerHTML = `<div class="row between" style="margin-top:14px"><b>${esc(name)}</b><span class="timer" id="timer">10:00</span></div>`;
    const qs = bankSet(15), limit = Math.max(180, Math.round(qs.length * 40 / 60) * 60);
    $('#timer').textContent = `${Math.floor(limit / 60)}:00`;
    Engine.start($('#bankq'), qs, { mode: 'exam', limit, regen: () => bankSet(15), onDone: (sc, pass, secs) => { Store.addExam({ at: new Date().toISOString(), name, score: sc, total: qs.length, secs }); return 'Tersimpan di riwayat.'; } });
    $('#bankq').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  else if (a === 'stroke') svOpen(b.dataset.ch, b.dataset.s, b.dataset.m);
  else if (a === 'svclose') { svClear(); $('#sv')?.remove(); }
  else if (a === 'svplay') svPlay();
  else if (a === 'svstep') { const n = document.querySelectorAll('#sv .spaths path').length; svShow(Math.min(n, Math.max(0, SV.k + +b.dataset.v))); }
  else if (a === 'svch') { SV.i = (SV.i + +b.dataset.v + SV.list.length) % SV.list.length; svDraw(); svPlay(); }
  else if (a === 'svtrace') { SV.trace = !SV.trace; svDraw(); svShow(SV.trace ? 0 : D.strokes[SV.script][SV.list[SV.i][0]].p.length); }
  else if (a === 'svwipe') { const cv = $('#svcv'); if (cv) cv.getContext('2d').clearRect(0, 0, cv.width, cv.height); }
  else if (a === 'ksgo') { const n = performance.now(); if (n - (KS.goT || -999) < 400) return; /* klik ganda tetap satu kartu */ KS.goT = n; ksFling(+b.dataset.v); }
  else if (a === 'ksflip') { if (KS.drag || KS.fly) return; KS.flip = !KS.flip; ksRedraw(); }
  else if (a === 'ksans') ksAnswer(+b.dataset.v);
  else if (a === 'ksmore') { ksStart(KS.dk || ksDeck(KS.deck), 5); ksRedraw(); }
  else if (a === 'ksnew') { Store.srsCfg('n', +b.dataset.v); toast(b.dataset.v + ' huruf baru per hari'); rerender(); }
  else if (a === 'ksdir') { Store.srsCfg('dir', b.dataset.v === 'rj' ? 'rj' : 'jr'); KS.flip = false; rerender(); }
  else if (a === 'ksreset') { if (!KS.arm) { KS.arm = true; rerender(); setTimeout(() => { if (KS.arm) { KS.arm = false; rerender(); } }, 4000); } else { const dk = KS.dk || ksDeck(KS.deck); ksCards(dk).forEach(c => Store.srsSet(c.id, null)); if (dk.word) D.mods[dk.mod].items.forEach((_, i) => Store.toggleCheck('fc-' + dk.mod, i, false)); KS.deck = ''; toast('Progres dek direset'); rerender(); } }
  else if (a === 'fcflip') { FC.flip = !FC.flip; fcRedraw(); }
  else if (a === 'fcmark') { Store.toggleCheck('fc-' + FC.id, FC.order[FC.i], b.dataset.v === '1'); FC.i++; FC.flip = false; fcRedraw(); }
  else if (a === 'fcagain') { fcStart(FC.id, b.dataset.v === '1'); fcRedraw(); }
  else if (a === 'fcrev') { FC.rev = !FC.rev; FC.flip = false; rerender(); }
  else if (a === 'fcreset') { const m = D.mods[FC.id]; m.items.forEach((_, i) => Store.toggleCheck('fc-' + FC.id, i, false)); fcStart(FC.id, false); toast('Hafalan direset'); fcRedraw(); }
  else if (a === 'authtab') { authTab = b.dataset.v; rerender(); }
  else if (a === 'gate') { authTab = b.dataset.v === 'daftar' ? 'daftar' : 'masuk'; try { sessionStorage.setItem('ncy_next', location.hash.slice(1)); } catch (_) { } if (location.hash === '#akun') rerender(); }
  else if (a === 'statunit') { const v = b.dataset.v, t = STAT.data && STAT.data.today; if (v !== STAT.unit || STAT.err) statLoad(v, v === 'rentang' && t ? dAdd(t, -6) : null, v === 'rentang' ? t : null); }
  else if (a === 'statgo') { const y = b.closest('table'); statLoad(b.dataset.v, b.dataset.k); if (y) pageTo(0, 0); }
  else if (a === 'statdate') { const v = $('#stD').value; if (v) statLoad('hari', v); else toast('Pilih tanggalnya dulu'); }
  else if (a === 'statrange') { const x = $('#stA').value, y = $('#stB').value; if (x && y) statLoad('rentang', x, y); else toast('Isi kedua tanggalnya dulu'); }
  else if (a === 'statlast') { const t = STAT.data.today; statLoad('rentang', dAdd(t, 1 - b.dataset.v), t); }
  else if (a === 'statbar') { STAT.bar = STAT.bar === +b.dataset.v ? null : +b.dataset.v; rerender(); }
  else if (a === 'statrefresh') statLoad(STAT.unit, STAT.ref, STAT.to);
  else if (a === 'statbackup') statBackup();
  else if (a === 'cancelrec') { e.preventDefault(); authTab = 'lupa'; Auth.cancelRecovery(); location.hash = 'akun'; }
  else if (a === 'logout') authDo(Auth.signOut());
  else if (a === 'syncnow') authDo(Auth.syncNow());
  else if (a === 'starttrial') authDo(Auth.startTrial());
  else if (a === 'buyplan') { if ($('#pcSheet')) pcClose(true); buyPlan(b.dataset.v); }
  else if (a === 'pcsel') { pcSel = b.dataset.v; pcDraw(); const f = document.querySelector(`.pcseg [data-v="${CSS.escape(pcSel)}"]`); if (f) f.focus({ preventScroll: true }); }
  else if (a === 'pcclose') pcClose(true);
  else if (a === 'pcfree') { const sheet = !!$('#pcSheet'); pcClose(true); if (!sheet) location.hash = nextAction().href.replace(/^#/, ''); }
  else if (a === 'pcsignup') { pcClose(true); authTab = 'daftar'; if (location.hash === '#akun') rerender(); }
  else if (a === 'clearref') Auth.clearRef();
  else if (a === 'checkpay') authDo(Auth.checkPayment());
  else if (a === 'admreload') { ADM.data = null; rerender(); }
  else if (a === 'resolve') { Auth.resolve(b.dataset.v === 'cloud'); toast('Progres dipilih'); rerender(); }
  else if (a === 'cleartarget') { Store.set('target', null); toast('Target dihapus'); rerender(); }
  else if (a === 'install' && deferredPrompt) { deferredPrompt.prompt(); deferredPrompt.userChoice.finally(() => { deferredPrompt = null; installUI(); }); }
  else if (a === 'copy') { const t = $('#expTxt'); try { navigator.clipboard.writeText(t.value).then(() => toast('Kode disalin'), () => { t.select(); toast('Pilih semua lalu salin manual'); }); } catch (_) { t.select(); toast('Pilih semua lalu salin manual'); } }
  else if (a === 'download') { try { const u = URL.createObjectURL(new Blob([Store.exportText()], { type: 'application/json' })); const l = document.createElement('a'); l.href = u; l.download = 'nichiyoubi-progres.json'; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 1000); toast('Jika unduhan tidak muncul, gunakan Salin kode'); } catch (_) { toast('Unduhan tidak didukung di sini — gunakan Salin kode'); } }
  else if (a === 'import') { try { Store.importText($('#impTxt').value); toast('Progres berhasil diimpor'); rerender(); } catch (err) { toast('Kode tidak valid: ' + err.message); } }
  else if (a === 'askreset') { const o = document.createElement('div'); o.className = 'overlay'; o.innerHTML = `<div class="card"><h3>Hapus semua progres?</h3><p class="small mute">Modul, checklist, evaluasi, catatan, target, dan riwayat di perangkat ini akan hilang.</p><div class="row" style="margin-top:12px"><button class="btn red" data-act="doreset">Ya, hapus</button><button class="btn" data-act="closeov">Batal</button></div></div>`; document.body.appendChild(o); }
  else if (a === 'doreset') { Store.reset(); document.querySelector('.overlay')?.remove(); toast('Progres direset'); rerender(); }
  else if (a === 'closeov') document.querySelector('.overlay')?.remove();
});
document.addEventListener('change', e => {
  const t = e.target, a = t.dataset.act;
  if (window.IM && t.dataset.imact && IM.change(t)) return;
  if (window.JOBS && t.dataset.lact && JOBS.change(t)) return;
  if (a === 'statpick') statLoad(t.dataset.v, t.value);
  else if (a === 'check') { Store.toggleCheck(t.dataset.k, +t.dataset.i, t.checked); rerender(); }
  else if (a === 'wcheck') { Store.toggleCheck(t.dataset.k, +t.dataset.i, t.checked); const c = $('#wcount'), n = +t.dataset.len; if (c) { let k = 0; for (let i = 0; i < n; i++) if (Store.check(t.dataset.k, i)) k++; c.textContent = `${k} dari ${n} baris dilatih`; } }
  else if (a === 'fieldsel') { Store.set('field', t.value || null); toast(t.value ? 'Bidang disimpan' : 'Bidang dikosongkan'); }
  else if (a === 'bankf') { bankF[t.dataset.k] = t.value; rerender(); }
  else if (t.id === 'impFile' && t.files[0]) { t.files[0].text().then(txt => { try { Store.importText(txt); toast('Progres berhasil diimpor'); rerender(); } catch (err) { toast('File tidak valid'); } }); }
});
let noteT;
document.addEventListener('input', e => { const t = e.target; if (window.IM && IM.input(t)) return; if (window.JOBS && JOBS.input(t)) return; if (t.dataset.note != null) { clearTimeout(noteT); noteT = setTimeout(() => { Store.setNote(t.dataset.note, t.value); toast('Catatan tersimpan'); }, 700); } });
/* Pilih paket: server membuat pesanan dan tautan checkout Lynk; browser hanya diarahkan ke sana. */
async function buyPlan(id) {
  if (!Auth.state.user) { try { sessionStorage.setItem('ncy_plan', id); } catch (_) { } toast('Masuk atau daftar dulu, lalu pilih paketnya lagi.'); location.hash = 'akun'; return; }
  const p = (Auth.state.plans || []).find(x => x.id === id);
  const r = await Auth.createOrder(id, !!(Auth.state.ref && p && p.referral_ready));
  if (r.error) { const el = $('#authMsg'); if (el) { el.textContent = r.error; el.className = 'authmsg err'; } toast(r.error); return; }
  toast('Membuka halaman paket di Lynk.id…');
  location.href = r.data;
}
async function authDo(p) { const r = await p; const el = $('#authMsg'); const t = r.error || r.data || ''; if (el) { el.textContent = t; el.className = 'authmsg ' + (r.error ? 'err' : 'ok'); } toast(t); return r; }
document.addEventListener('submit', e => {
  if (window.IM && IM.submit(e)) return;
  if (window.JOBS && JOBS.submit(e)) return;
  const id = e.target.id; const f = new FormData(e.target);
  const adm = e.target.dataset && e.target.dataset.adm;
  if (adm && ['fPlan', 'fReapply', 'fFindUser', 'fAccess', 'fPlanRef', 'fRefSave', 'fPayCode', 'fCom'].includes(adm)) { e.preventDefault(); admSubmit(adm, f, e.target); return; }
  if (id === 'fRef') { e.preventDefault(); authDo(Auth.setRef(String(f.get('ref') || ''))); return; }
  if (['fLogin', 'fSignup', 'fReset', 'fNewpw', 'fRedeem'].includes(id)) {
    e.preventDefault();
    const em = String(f.get('email') || '').trim(), pw = String(f.get('pw') || '');
    if (id === 'fLogin') authDo(Auth.signIn(em, pw));
    if (id === 'fSignup') authDo(Auth.signUp(em, pw));
    if (id === 'fReset') authDo(Auth.resetPassword(em));
    if (id === 'fNewpw') { const pw2 = f.pw2 ? f.pw2.value : pw; if (pw2 !== pw) { authDo(Promise.resolve({ error: 'Kedua kata sandi tidak sama.' })); return; } authDo(Auth.updatePassword(pw)).then(r => { if (!r.error) { location.hash = 'akun'; rerender(); } }); }
    if (id === 'fRedeem') authDo(Auth.redeem(String(f.get('code') || '')));
    return;
  }
  if (id !== 'tform') return; e.preventDefault();
  Store.set('target', { label: String(f.get('label')).trim(), date: f.get('date'), minutes: +f.get('minutes') || 30 }); toast('Target disimpan'); rerender();
});
addEventListener('keydown', e => { if ($('#ksbox') && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) { if (e.key === ' ' || e.key === 'Enter') { if (document.activeElement.closest('.ks-swhint')) { if (e.repeat) e.preventDefault(); return; } e.preventDefault(); if (!KS.flip && KS.q.length) { KS.flip = true; ksRedraw(); } return; } if (KS.flip && /^[1-4]$/.test(e.key)) { ksAnswer(+e.key - 1); return; } if (KS.q.length && !KS.fly && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { KS.flip = true; ksAnswer(e.key === 'ArrowRight' ? 2 : 0); return; } } if ($('#fcbox') && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) { if (e.key === ' ') { e.preventDefault(); FC.flip = !FC.flip; fcRedraw(); return; } if (FC.i < FC.order.length && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { Store.toggleCheck('fc-' + FC.id, FC.order[FC.i], e.key === 'ArrowRight'); FC.i++; FC.flip = false; fcRedraw(); return; } } if (e.key === 'Escape') { if ($('#pcSheet')) pcClose(true); svClear(); $('#side').classList.remove('open'); document.querySelector('.overlay')?.remove(); } if ($('#sv') && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { const n = document.querySelectorAll('#sv .spaths path').length; svShow(Math.min(n, Math.max(0, SV.k + (e.key === 'ArrowRight' ? 1 : -1)))); } });
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; installUI(); });

/* ---------- boot ---------- */
(async () => {
  try {
    await N.load();
    D.curriculum = await (await fetch('data/curriculum.json', { cache: 'no-cache' })).json();
    let sig = '';
    Auth.onChange(A => {
      if (!A.admin) { ADM.data = null; ADM.user = null; }
      if (A.ready && TRK.wait != null) { const w = TRK.wait; TRK.wait = null; setTimeout(() => trackView(w), 0); }
      if (A.user) { let nx = null; try { nx = sessionStorage.getItem('ncy_next'); if (nx) sessionStorage.removeItem('ncy_next'); } catch (_) { } if (nx && /^[a-z0-9-]{1,80}$/.test(nx) && location.hash === '#akun') { location.hash = nx; return; } }
      if (A.user) { let pl = null; try { pl = sessionStorage.getItem('ncy_plan'); sessionStorage.removeItem('ncy_plan'); } catch (_) { } if (pl && location.hash === '#akun') { location.hash = 'premium'; return; } }
      const k = [A.ready, A.user && A.user.id, A.entitled, A.premiumLoaded, !!A.conflict, A.recovery, A.msg, (A.plans || []).length, (A.orders || []).map(o => o.id + o.status).join(','), A.membership && A.membership.expires_at, A.admin, A.ref && A.ref.code, A.refMsg].join('|');
      if (k !== sig) { sig = k; const typing = document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName) && !document.activeElement.closest('.auth'); if (!typing) rerender(); }
      else { const el = $('#syncStatus'); if (el && !A.conflict) el.textContent = A.syncErr ? 'Gagal sinkron: ' + A.syncErr : 'Progres tersinkron: ' + fmtTime(A.syncAt); }
    });
    if (window.IM) IM.init();
    Auth.init();
    render();
  } catch (err) {
    $('#view').innerHTML = `<div class="card"><h2>Materi gagal dimuat</h2><p class="mute">${esc(err.message)}</p><p class="small">Jika kamu membuka <code>index.html</code> langsung dari komputer, browser memblokir pembacaan file JSON. Jalankan <code>python -m http.server</code> di folder proyek lalu buka <code>http://localhost:8000</code>. Di GitHub Pages / Cloudflare Pages ini berjalan otomatis.</p></div>`;
  }
  if (window.UPD) UPD.start(); /* service worker, pesan versi baru, nomor versi: assets/js/update.js */
})();
}
