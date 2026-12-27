/* NICHIYOUBI — Jalur IM Japan: panduan, roadmap 5 fase, latihan seleksi, info seleksi,
   tentang kami + cerita alumni, perubahan 2027, sistem FREE/PREMIUM, dan dashboard admin.
   Bergantung pada core.js (N), store.js, engine.js, auth.js, app.js (window.UI).
   Konten gratis: data/imjapan.json. Konten premium & konten admin: tabel Supabase
   (lihat nichiyoubi-admin/im-japan/04_im_japan.sql). Keamanan akses ada di RLS database. */
window.IM = (function () {
  const { $, esc, escUrl, safeUrl, fmtDate, shuffle, ic, D, S, toast } = N;
  const UIx = () => window.UI;
  const C = () => window.NCY_CONFIG || {};
  const J = () => D.imjapan;

  /* ---------- penyimpanan lokal khusus IM (tidak disinkron; tanpa data sensitif) ---------- */
  const LKEY = 'nichiyoubi.im.v1';
  const blankL = () => ({ fit: [], mt: [], intro: {}, notes: {}, targets: {}, interview: {} });
  const KEY_OK = k => typeof k === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(k) && !['__proto__', 'constructor', 'prototype'].includes(k);
  const numIn = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : null; };
  const txt = (v, m) => typeof v === 'string' ? v.slice(0, m) : '';
  const isDate = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
  function cleanL(d) {
    const b = blankL(); d = d && typeof d === 'object' ? d : {};
    b.fit = (Array.isArray(d.fit) ? d.fit : []).slice(-200).filter(x => x && isDate(x.d)).map(x => ({ d: x.d, run: numIn(x.run, 0, 7200), pu: numIn(x.pu, 0, 500), su: numIn(x.su, 0, 500) }));
    b.mt = (Array.isArray(d.mt) ? d.mt : []).slice(-100).filter(x => x && typeof x.at === 'string').map(x => {
      const tp = {}; Object.keys(x.tp || {}).forEach(k => { if (typeof k === 'string' && k.length <= 30 && Array.isArray(x.tp[k])) tp[k.replace(/[^\w ]/g, '')] = [numIn(x.tp[k][0], 0, 500) || 0, numIn(x.tp[k][1], 0, 500) || 0]; });
      return { at: x.at.slice(0, 30), kind: txt(x.kind, 20), c: numIn(x.c, 0, 500) || 0, n: numIn(x.n, 0, 500) || 0, secs: numIn(x.secs, 0, 86400) || 0, tp };
    });
    ['intro', 'interview'].forEach(k => { const o = d[k] && typeof d[k] === 'object' ? d[k] : {}; Object.keys(o).forEach(f => { if (KEY_OK(f)) b[k][f] = txt(o[f], 600); }); });
    const n = d.notes && typeof d.notes === 'object' ? d.notes : {}; Object.keys(n).forEach(k => { if (KEY_OK(k)) b.notes[k] = txt(n[k], 3000); });
    const t = d.targets && typeof d.targets === 'object' ? d.targets : {}; Object.keys(t).forEach(k => { if (KEY_OK(k) && isDate(t[k])) b.targets[k] = t[k]; });
    return b;
  }
  let L = blankL();
  try { const raw = localStorage.getItem(LKEY); if (raw) L = cleanL(JSON.parse(raw)); } catch (_) { }
  const saveL = () => { try { localStorage.setItem(LKEY, JSON.stringify(L)); } catch (_) { toast('Penyimpanan perangkat penuh atau diblokir'); } };

  /* ---------- data database (opsional) ---------- */
  const DB = { loaded: false, tiers: {}, content: {}, ann: null, stories: [], articles: [], admin: false, err: null, sig: '' };
  const meta = id => (J().modules || []).find(m => m.id === id);
  const tier = id => { const m = meta(id); if (!m) return 'premium'; if (m.fixed) return m.tier; return DB.tiers[id] === 'free' || DB.tiers[id] === 'premium' ? DB.tiers[id] : m.tier; };
  const body = id => { const m = D.mods[id]; return m && !m.locked && m.imLoaded ? m : null; };
  const has = id => !!body(id);

  function applyOverrides() {
    const o = DB.content.overrides; if (!o || typeof o !== 'object') return;
    const want = { info: 'array', faq: 'array', phases: 'array', esdp: 'object', allowances: 'object', fisik: 'object', interview: 'array', mathSamples: 'array' };
    Object.keys(want).forEach(k => { const v = o[k]; if (v == null) return; const okT = want[k] === 'array' ? Array.isArray(v) : (v && typeof v === 'object' && !Array.isArray(v)); if (okT) { if (!J()._orig) J()._orig = {}; if (!(k in J()._orig)) J()._orig[k] = J()[k]; J()[k] = v; } });
    if (k_phasesBad()) { J().phases = J()._orig.phases; console.warn('overrides.phases tidak valid, memakai bawaan'); }
  }
  function k_phasesBad() { try { return !J().phases.every(p => p && Array.isArray(p.steps) && p.steps.every(s => s && KEY_OK(s.id) && typeof s.title === 'string')); } catch (_) { return true; } }
  function applySources() {
    const extra = Array.isArray(DB.content.sources) ? DB.content.sources : [];
    const ids = new Set(D.sources.sources.map(s => s.id));
    extra.forEach(s => { if (s && KEY_OK(s.id) && !ids.has(s.id) && typeof s.title === 'string') { D.sources.sources.push({ id: s.id, org: txt(s.org, 120), title: txt(s.title, 160), url: safeUrl(s.url) === '#' ? '' : s.url, use: txt(s.use, 200), checked: isDate(s.checked) ? s.checked : '', kind: 'page' }); ids.add(s.id); } });
  }
  function clearIMMods() { Object.keys(D.mods).forEach(k => { if (D.mods[k] && D.mods[k].imLoaded) delete D.mods[k]; }); }
  async function loadDB() {
    const sb = Auth.client && Auth.client(); if (!sb) { DB.loaded = true; return; }
    const A = Auth.state;
    DB.err = null;
    try {
      const q = await Promise.allSettled([
        sb.from('im_module_tiers').select('id, tier'),
        sb.from('im_content').select('key, body'),
        sb.from('im_announcements').select('*').order('published_at', { ascending: false }).limit(200),
        sb.from('im_alumni_stories').select('*').order('slot').limit(40),
        sb.from('im_articles').select('*').order('created_at', { ascending: false }).limit(100),
        sb.from('premium_modules').select('id, body').eq('level', 'im'),
        A.user ? sb.rpc('is_site_admin') : Promise.resolve({ data: false })
      ]);
      const val = (i, f) => { const r = q[i]; if (r.status === 'fulfilled' && r.value && !r.value.error) return r.value.data; if (r.status === 'fulfilled' && r.value && r.value.error) DB.err = r.value.error.message; return f; };
      DB.tiers = {}; (val(0, []) || []).forEach(r => { if (KEY_OK(r.id)) DB.tiers[r.id] = r.tier; });
      DB.content = {}; (val(1, []) || []).forEach(r => { if (KEY_OK(r.key)) DB.content[r.key] = r.body; });
      const ann = val(2, null); DB.ann = Array.isArray(ann) ? ann : null;
      DB.stories = val(3, []) || []; DB.articles = val(4, []) || [];
      clearIMMods();
      (val(5, []) || []).forEach(r => { if (KEY_OK(r.id) && r.body && typeof r.body === 'object') D.mods[r.id] = Object.assign({ premium: true }, r.body, { id: r.id, locked: false, imLoaded: true }); });
      DB.admin = val(6, false) === true;
      applyOverrides(); applySources();
    } catch (e) { DB.err = e.message; }
    DB.loaded = true;
  }
  function init() {
    Auth.onChange(A => {
      if (!A.ready) return;
      const sig = [A.configured, A.user && A.user.id, A.entitled, A.premiumLoaded].join('|');
      if (sig === DB.sig) return; DB.sig = sig;
      const wasAdmin = DB.admin;
      loadDB().then(() => { const h = location.hash.slice(1); const typing = document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName); if (h === 'im' || h.startsWith('im-') || h.startsWith('mod-im-') || (DB.admin !== wasAdmin && !typing)) UIx().rerender(); });
    });
  }

  /* ---------- komponen ---------- */
  const lbl = k => { const t = (J().labels || {})[k] || J().labels.tips; return `<span class="chip ${t[1]}">${esc(t[0])}</span>`; };
  const badge = id => tier(id) === 'free' ? '<span class="badge free">FREE</span>' : '<span class="badge prem">PREMIUM</span>';
  const head = o => UIx().head(o), foot = () => UIx().foot(), startJp = end => UIx().startJp(end);
  const crumb = (...xs) => [`<a href="#im">IM Japan</a>`, ...xs].join(' / ');
  const linkA = (t, h) => /^https?:\/\//.test(h) ? `<a href="${escUrl(h)}" target="_blank" rel="noopener">${esc(t)} ↗</a>` : `<a href="${esc(h.startsWith('#') ? h : '#' + h)}">${esc(t)}</a>`;
  const disc = () => `<p class="note" style="margin-top:14px">${esc(J().disclaimer)}</p>`;
  /* keterangan masa transisi IM Japan ke Ikusei Shuro (data: imjapan.json "transisi") */
  const transCard = () => { const t = J().transisi; return t ? `<div class="card sec"><div class="row between"><h3>${esc(t.h)}</h3>${lbl(t.label)}</div>${N.para(t.p)}<p style="margin-top:12px"><a class="btn sm" href="#im-2027">Lihat perubahan 2027 ${ic('arrow', 16)}</a></p>${N.srcLinks(t.src)}</div>` : ''; };
  const transNote = () => { const t = J().transisi; return t ? `<p class="note sec">${esc(t.short)} <a href="#im-2027">Lihat perubahan 2027</a></p>` : ''; };
  const list = a => a && a.length ? `<ul class="steps">${a.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  const STATUS_ANN = { aktif: ['Aktif', 'done'], akan_datang: ['Akan Datang', 'prog'], ditutup: ['Ditutup', 'lock'], perlu_verifikasi: ['Perlu Verifikasi', 'pending'] };

  /* ---------- roadmap & progres ---------- */
  const steps = () => J().phases.flatMap(p => p.steps.map(s => Object.assign({ phase: p }, s)));
  const stepById = id => steps().find(s => s.id === id);
  const ckKey = id => ('imc-' + id).slice(0, 64);
  const ckDone = s => s.checklist.filter((_, i) => Store.check(ckKey(s.id), i)).length;
  const manual = id => { const l = Store.lesson('imstep-' + id); return l ? l.status : null; };
  function stepStatus(s) {
    const m = manual(s.id); if (m === 'done') return 'done';
    const n = s.checklist.length, d = ckDone(s);
    if (n && d === n) return 'done';
    if (m === 'prog' || d > 0) return 'prog';
    return 'open';
  }
  const stepPct = s => { const st = stepStatus(s); return st === 'done' ? 100 : st === 'prog' ? Math.max(25, Math.round(ckDone(s) / Math.max(1, s.checklist.length) * 100)) : 0; };
  const phasePct = p => Math.round(p.steps.reduce((a, s) => a + stepPct(s), 0) / p.steps.length);
  const allPct = () => { const ss = steps(); return Math.round(ss.reduce((a, s) => a + stepPct(s), 0) / ss.length); };
  const nextStep = () => steps().find(s => stepStatus(s) !== 'done');
  function setManual(id, st) {
    const ls = Object.assign({}, Store.get().lessons), k = 'imstep-' + id;
    if (st === 'open') delete ls[k]; else ls[k] = { status: st, score: null, at: Date.now() };
    Store.set('lessons', ls);
  }
  const stChip = st => `<span class="chip ${st}">${N.STATUS[st]}</span>`;

  /* ---------- halaman ---------- */
  const V = {};
  V.im = () => {
    const pct = allPct(), nx = nextStep(), ph = nx ? nx.phase : null;
    const recs = nx ? nx.learn.slice(0, 4) : [];
    const tiles = [
      ['im-info', 'Info Program', 'Apa itu IM Japan, syarat, dokumen, biaya & fasilitas, FAQ', 'note'],
      ['im-roadmap', 'Roadmap Interaktif', '5 fase · 34 langkah · checklist & progres', 'map'],
      ['im-latihan', 'Latihan Seleksi', 'Matematika, fisik, bahasa Jepang, wawancara', 'pen'],
      ['im-seleksi', 'Info Seleksi Terbaru', 'Jadwal resmi + sumber & tanggal diperiksa', 'pin'],
      ['im-alumni', 'Tentang Kami', 'Alasan kami membangun NichiYoubi', 'user'],
      ['im-2027', 'Perubahan Sistem 2027', 'Ginou jisshu → ikusei shūrō (ESD)', 'flag'],
      ['im-premium', 'Premium IM Japan', 'Bank soal, simulasi, evaluasi, program terstruktur', 'lock']
    ];
    return `${head({ jp: 'IMジャパン', kana: 'アイエム ジャパン', romaji: 'aiemu japan', title: 'Jalur IM Japan — Panduan dari Nol Sampai ke Jepang', sub: 'Persiapkan Dirimu. Bangun Karier di Jepang. Panduan program pemagangan Kemnaker RI – IM Japan: informasi resmi, roadmap persiapan, dan latihan seleksi.' })}
    ${startJp()}
    <div class="card sec imhero"><div class="row between"><div><div class="tiny">Progres roadmap IM Japan</div><div class="score">${pct}%</div>${UIx().bar(pct, 360)}</div>
    ${nx ? `<a class="btn pri big" href="#im-step-${esc(nx.id)}">${ic('arrow', 18)}<span>Langkah berikutnya: ${esc(nx.title)}<small>Fase ${ph.no} · ${esc(ph.title)}</small></span></a>` : `<a class="btn pri" href="#im-roadmap">Semua langkah selesai — lihat roadmap</a>`}</div>
    ${recs.length ? `<div class="tiny" style="margin-top:16px">Materi yang direkomendasikan untuk tahapmu</div><div class="row" style="margin-top:8px">${recs.map(r => `<span class="chip">${linkA(r.t, r.href)}</span>`).join('')}</div>` : ''}</div>
    ${transNote()}
    <div class="grid g3 sec">${tiles.map(([h, t, d, i]) => `<a class="card imtile" href="#${h}">${ic(i, 22)}<h3>${esc(t)}</h3><p class="small mute">${esc(d)}</p></a>`).join('')}</div>
    ${startJp(true)}
    ${disc()}${foot()}`;
  };

  V['im-info'] = () => {
    const a = J().allowances, arts = DB.articles.filter(x => x.published);
    return `${head({ crumb: crumb('Info Program'), jp: '技能実習プログラム', kana: 'ぎのう じっしゅう プログラム', romaji: 'ginō jisshū puroguramu', title: 'Info Program IM Japan', sub: `Dirangkum dari portal resmi. Diperiksa ${fmtDate(J().checked)}. Persyaratan dapat berubah setiap angkatan.` })}
    ${startJp()}
    <div class="note" style="margin:16px 0">Label: ${lbl('resmi')} dari sumber resmi · ${lbl('alumni')} pengalaman pribadi alumni · ${lbl('tips')} saran edukatif NICHIYOUBI · ${lbl('unverified')} belum dipastikan.</div>
    ${transCard()}
    <div class="secs sec">${J().info.map(s => `<div class="card" id="info-${esc(s.id)}"><div class="row between"><h3>${esc(s.h)}</h3>${lbl(s.label)}</div>${s.p ? N.para(s.p) : ''}${list(s.list)}${N.srcLinks(s.src)}</div>`).join('')}</div>
    <section class="sec"><h2>Gambaran biaya & fasilitas</h2><div class="card"><div class="row between"><h3>Tunjangan resmi</h3>${lbl('resmi')}</div><table class="imtbl"><tbody>${a.rows.map(r => `<tr><th>${esc(r[0])}</th><td>${N.cell(r[1])}</td></tr>`).join('')}</tbody></table>${N.para(a.note, 'tiny', 'margin-top:10px')}${N.srcLinks(a.src)}</div></section>
    <section class="sec"><h2>FAQ calon peserta</h2><div class="acc">${J().faq.map(f => `<details class="card"><summary><b>${esc(f.q)}</b></summary><div style="margin-top:8px">${lbl(f.label)}${N.para(f.a, 'mute', 'margin-top:8px')}${N.srcLinks(f.src)}</div></details>`).join('')}</div></section>
    ${arts.length ? `<section class="sec"><h2>Artikel IM Japan</h2><div class="secs">${arts.map(x => `<div class="card"><div class="row between"><h3>${esc(x.title)}</h3>${lbl(x.label)}</div>${String(x.body || '').split(/\n{2,}/).map(p => `<p class="mute">${esc(p)}</p>`).join('')}${x.src_url ? `<div class="src">Sumber: <a href="${escUrl(x.src_url)}" target="_blank" rel="noopener">${esc(x.src_url)}</a></div>` : ''}<div class="tiny">Diperbarui ${fmtDate(String(x.updated_at || x.created_at || '').slice(0, 10))}</div></div>`).join('')}</div></section>` : ''}
    ${startJp(true)}
    <div class="row sec"><a class="btn pri" href="#im-roadmap">${ic('map', 18)}Buka roadmap</a><a class="btn" href="#im-seleksi">Info seleksi terbaru</a></div>${disc()}${foot()}`;
  };

  V['im-roadmap'] = () => {
    const pct = allPct();
    return `${head({ crumb: crumb('Roadmap'), jp: 'ロードマップ', kana: 'ロードマップ', romaji: 'rōdomappu', title: 'Roadmap Interaktif Seleksi IM Japan', sub: 'Ketuk setiap langkah untuk melihat penjelasan, persyaratan, persiapan, materi, checklist, dan sumber resmi. Progres tersimpan di perangkat (dan di akun jika login).' })}
    ${startJp()}
    ${transNote()}
    <div class="card sec"><div class="row between"><b>Progres keseluruhan</b><span>${pct}%</span></div>${UIx().bar(pct)}<div class="row" style="margin-top:10px">${stChip('open')}${stChip('prog')}${stChip('done')}</div></div>
    <div class="imroad sec">${J().phases.map(p => { const pp = phasePct(p); return `<section class="imphase ${pp >= 100 ? 'done' : pp > 0 ? 'prog' : ''}"><div class="imph"><span class="imno">${p.no}</span><div><div class="tiny">FASE ${p.no} · <span class="jp">${esc(p.jp)}</span></div><h2 class="h20" style="margin:0">${esc(p.title)}</h2></div><span class="tiny" style="margin-left:auto">${pp}%</span></div>${UIx().bar(pp)}
      <ol class="imsteps">${p.steps.map(s => { const st = stepStatus(s); return `<li class="${st}"><a href="#im-step-${esc(s.id)}"><span class="imdot">${ic(st === 'done' ? 'check' : st === 'prog' ? 'play' : 'dot', 14)}</span><span class="imst">${esc(s.title)}${s.checklist.length ? `<small>${ckDone(s)}/${s.checklist.length} checklist</small>` : ''}</span>${stChip(st)}</a></li>`; }).join('')}</ol></section>`; }).join('')}</div>
    ${has('im-tracker') ? `<p class="sec"><a class="btn" href="#im-tracker">${ic('chart', 18)}Progress tracker lanjutan</a></p>` : `<p class="sec small mute">${badge('im-tracker')} Target tanggal per fase, catatan per langkah, dan ringkasan mingguan tersedia di <a href="#im-tracker">Progress tracker lanjutan</a>.</p>`}
    ${startJp(true)}
    ${disc()}${foot()}`;
  };

  /* tutorial rumus per langkah (opsional, field "guide" di phases[].steps[]) */
  function guideView(g) {
    return `<section class="sec"><div class="row between"><h2 class="h20" style="margin:0">Tutorial rumus &amp; cara cepat</h2>${lbl('tips')}</div><p class="tiny" style="margin:6px 0 10px">Ketuk setiap topik untuk melihat rumus, contoh soal, dan langkah mengerjakannya. Materi belajar NICHIYOUBI, bukan kisi-kisi resmi.</p><div class="acc imguide">${g.map((x, i) => `<details class="card"><summary><span><b>${i + 1}. ${esc(x.h)}</b>${x.when ? `<small class="tiny mute">${esc(x.when)}</small>` : ''}</span></summary><div class="fmt mute imgbody"><p class="fl"><b>Rumus / cara:</b></p>${(x.rule || []).map(r => `<p class="fi">${/^\d{1,2}\)\s/.test(r) ? '' : '• '}${esc(r)}</p>`).join('')}${(x.ex || []).map((e, k) => `<div class="imgex"><p class="fq"><b>Contoh ${k + 1}:</b> ${esc(e.q)}</p>${(e.steps || []).map((st, j) => `<p class="fi">Langkah ${j + 1}: ${esc(st)}</p>`).join('')}<p class="imgans"><b>Jawaban:</b> ${esc(e.a)}</p></div>`).join('')}${x.tip ? `<p class="imgtip"><b>Trik:</b> ${esc(x.tip)}</p>` : ''}</div></details>`).join('')}</div></section>`;
  }

  function stepView(id) {
    const s = stepById(id); if (!s) return null;
    const all = steps(), i = all.findIndex(x => x.id === id), prev = all[i - 1], next = all[i + 1], st = stepStatus(s);
    const tips = DB.content.alumni_tips && typeof DB.content.alumni_tips === 'object' ? DB.content.alumni_tips[id] : '';
    const trk = has('im-tracker');
    return `${head({ crumb: crumb(`<a href="#im-roadmap">Roadmap</a>`, `Fase ${s.phase.no}`), jp: s.phase.jp, romaji: `Fase ${s.phase.no} · ${s.phase.title}`, title: s.title })}
    ${startJp()}
    <div class="row" style="margin:12px 0">${stChip(st)}${lbl(s.label)}</div>
    <div class="card"><h3>Penjelasan</h3>${N.para(s.desc)}${N.srcLinks(s.src, 'Referensi resmi')}</div>
    <div class="grid g2 sec" style="margin-top:16px">
      <div class="card"><h3>Persyaratan</h3>${s.req.length ? list(s.req) : '<p class="small mute">Tidak ada persyaratan khusus untuk langkah ini.</p>'}</div>
      <div class="card"><h3>Yang harus dipersiapkan</h3>${s.prep.length ? list(s.prep) : '<p class="small mute">—</p>'}</div>
    </div>
    ${s.learn.length ? `<section class="sec card"><h3>Materi pembelajaran</h3><ul class="steps">${s.learn.map(l => `<li>${linkA(l.t, l.href)}</li>`).join('')}</ul></section>` : ''}
    ${Array.isArray(s.guide) && s.guide.length ? guideView(s.guide) : ''}
    ${s.checklist.length ? `<section class="sec card"><div class="row between"><h3>Checklist progres</h3><span class="tiny">${ckDone(s)}/${s.checklist.length}</span></div><ul class="check">${s.checklist.map((c, k) => `<li><label><input type="checkbox" data-act="check" data-k="${esc(ckKey(s.id))}" data-i="${k}" ${Store.check(ckKey(s.id), k) ? 'checked' : ''}><span>${esc(c)}</span></label></li>`).join('')}</ul></section>` : ''}
    <section class="sec card"><div class="row between"><h3>Tips dari pengalaman alumni</h3>${lbl('alumni')}</div>${tips ? String(tips).split(/\n{2,}/).map(p => `<p class="mute">${esc(p)}</p>`).join('') : '<p class="small mute">Tips alumni untuk langkah ini belum ditulis.</p>'}</section>
    ${trk ? `<section class="sec card"><div class="row between"><h3>Tracker lanjutan</h3>${badge('im-tracker')}</div><label class="tiny">Target tanggal selesai<input class="inp" type="date" data-imact="target" data-k="${esc(s.id)}" value="${esc(L.targets[s.id] || '')}"></label><label class="tiny" style="display:block;margin-top:10px">Catatan langkah ini<textarea class="inp note-in" data-imnote="${esc(s.id)}" maxlength="3000" placeholder="Kontak Disnaker, tanggal sosialisasi, hal yang perlu ditanyakan…">${esc(L.notes[s.id] || '')}</textarea></label></section>` : ''}
    <div class="row sec"><span class="tiny">Tandai status:</span>${['open', 'prog', 'done'].map(v => `<button class="btn sm ${st === v ? 'pri' : 'ghost'}" data-imact="status" data-id="${esc(s.id)}" data-v="${v}">${N.STATUS[v]}</button>`).join('')}</div>
    ${startJp(true)}
    <div class="row" style="margin-top:20px">${prev ? `<a class="btn" href="#im-step-${esc(prev.id)}">← ${esc(prev.title)}</a>` : ''}${next ? `<a class="btn" href="#im-step-${esc(next.id)}">${esc(next.title)} →</a>` : ''}</div>${disc()}${foot()}`;
  }

  /* ---------- latihan & FREE/PREMIUM ---------- */
  let filt = 'all';
  V['im-latihan'] = () => {
    const mods = (J().modules || []).filter(m => filt === 'all' || tier(m.id) === filt);
    const cats = [...new Set(mods.map(m => m.cat))];
    return `${head({ crumb: crumb('Latihan & Modul'), jp: '選考対策', kana: 'せんこう たいさく', romaji: 'senkō taisaku', title: 'Persiapan Tes IM Japan', sub: 'Informasi resmi selalu gratis. Premium berisi kurikulum, bank soal, simulasi, dan evaluasi untuk belajar lebih dalam.' })}
    ${transNote()}
    <div class="row sec imfilter" role="tablist" aria-label="Filter modul">${[['all', 'Semua'], ['free', 'FREE'], ['premium', 'PREMIUM']].map(([v, t]) => `<button class="btn sm ${filt === v ? 'pri' : 'ghost'}" role="tab" aria-selected="${filt === v}" data-imact="filt" data-v="${v}">${t}</button>`).join('')}<a class="btn sm ghost" href="#im-premium" style="margin-left:auto">Kenapa Premium?</a></div>
    ${cats.map(c => `<section class="sec"><h2 class="h20">${esc(c)}</h2><div class="grid g2">${mods.filter(m => m.cat === c).map(modCard).join('')}</div></section>`).join('') || '<div class="empty">Tidak ada modul untuk filter ini.</div>'}
    ${disc()}${foot()}`;
  };
  function modCard(m) {
    const t = tier(m.id), open = m.fixed || has(m.id);
    return `<div class="card immod"><div class="row between">${badge(m.id)}${open && t === 'premium' ? '<span class="chip done">Terbuka</span>' : ''}</div><h3 style="margin:8px 0 4px">${esc(m.title)}</h3><p class="small mute">${esc(m.desc)}</p>
    <div class="row" style="margin-top:10px"><a class="btn sm ${open ? 'pri' : ''}" href="${esc(m.href)}">${open ? 'Buka' : `${ic('lock', 16)}Lihat preview`}</a></div></div>`;
  }
  function gate(id, crumbTitle) {
    const m = meta(id); if (!m) return V.notfound ? V.notfound() : '';
    const A = Auth.state, ip = C().imPremium || {};
    const isFree = tier(id) === 'free';
    const why = isFree ? (A.configured ? (DB.loaded ? 'Modul ini sudah dijadikan FREE oleh admin, tetapi isinya belum dapat dimuat. Periksa koneksi lalu muat ulang.' : 'Memuat isi modul…') : 'Isi modul disimpan di database dan belum bisa dimuat di versi ini.') : '';
    const cta = isFree ? '' : !A.configured ? '<p class="small mute">Login belum aktif di versi ini.</p>'
      : !A.user ? `<a class="btn pri" href="#akun">${ic('user', 18)}Masuk / Daftar</a>`
      : A.entitled ? '<p class="small mute">Akunmu sudah aktif Premium, tetapi modul ini belum tersedia di database. Hubungi admin.</p>'
      : `<a class="btn pri" href="#akun">${ic('lock', 18)}Masukkan kode aktivasi</a>`;
    const buy = !isFree && ip.purchaseEnabled && safeUrl(ip.buyUrl) !== '#' ? `<a class="btn" href="${escUrl(ip.buyUrl)}" target="_blank" rel="noopener">Beli Premium</a>` : '';
    return `${head({ crumb: crumb(`<a href="#im-latihan">Latihan</a>`, esc(crumbTitle || m.title)), jp: 'プレビュー', kana: 'プレビュー', romaji: 'purebyū', title: m.title })}
    <div class="card premcard sec"><div class="row between">${badge(id)}<span class="tiny">${esc(m.cat)}</span></div>
    <p style="margin-top:12px">${esc(m.desc)}</p>
    ${m.includes ? `<div class="tiny" style="margin-top:14px">Isi modul</div><ul class="planned" style="margin:8px 0 14px">${m.includes.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    ${m.preview ? `<div class="note"><b>Cuplikan:</b> ${esc(m.preview)}</div>` : ''}
    ${why ? `<p class="small mute" style="margin-top:12px">${esc(why)}</p>` : ''}
    <div class="row" style="margin-top:14px">${cta}${buy}<a class="btn ghost" href="#im-premium">Manfaat Premium</a></div>
    ${!isFree && !ip.purchaseEnabled ? '<p class="tiny" style="margin-top:12px">Pembelian Premium IM Japan belum dibuka. Pengguna yang sudah punya akses NICHIYOUBI Premium aktif dapat langsung membuka modul ini.</p>' : ''}</div>
    <p class="tiny sec">Informasi resmi IM Japan (syarat, dokumen, alur, jadwal, biaya & fasilitas) tetap gratis di <a href="#im-info">Info Program</a>.</p>${foot()}`;
  }

  /* --- matematika --- */
  function mathQs(arr) { return arr.map(x => ({ t: 'mc', q: x.q, opts: x.opts.slice(), a: x.a, why: x.why, topic: x.topic })); }
  function recordMath(kind, detail, secs) {
    if (!Array.isArray(detail)) return;
    const tp = {}; detail.forEach(d => { const k = String(d.topic || 'Lainnya').slice(0, 30); tp[k] = tp[k] || [0, 0]; tp[k][1]++; if (d.ok) tp[k][0]++; });
    L.mt.push({ at: new Date().toISOString(), kind, c: detail.filter(d => d.ok).length, n: detail.length, secs: secs || 0, tp }); L.mt = L.mt.slice(-100); saveL();
  }
  V['im-mtk'] = () => {
    const s = J().mathSamples;
    setTimeout(() => { const b = $('#imq'); if (b) Engine.start(b, mathQs(s), { regen: () => mathQs(s), onDone: (sc, pass, secs, det) => { recordMath('contoh', det, secs); return ''; } }); });
    return `${head({ crumb: crumb(`<a href="#im-latihan">Latihan</a>`, 'Matematika'), jp: '算数', kana: 'さんすう', romaji: 'sansū', title: 'Contoh Soal Matematika' })}
    <div class="row" style="margin:10px 0">${badge('im-mtk-contoh')}${lbl('tips')}</div>
    <div class="card"><div class="row between"><h3>Format tes resmi</h3>${lbl('resmi')}</div><p class="mute">Tes luring 50 soal dalam 30 menit; lulus jika minimal 35 benar. Soal di bawah adalah soal orisinal NICHIYOUBI untuk latihan, bukan soal resmi.</p>${N.srcLinks(['imj-alur'])}</div>
    <section class="sec"><h2>10 contoh soal</h2><p class="tiny" style="margin-bottom:10px">Topik: penjumlahan, pengurangan, perkalian, pembagian, pecahan, persentase, soal cerita. Kerjakan tanpa kalkulator.</p><div id="imq"></div></section>
    <div class="card premcard sec"><div class="row between"><h3>Butuh lebih banyak latihan?</h3>${badge('im-mtk-bank')}</div><p class="small mute">Bank soal per topik dengan pembahasan, simulasi 50 soal/30 menit, dan analisis topik terlemah.</p><div class="row"><a class="btn" href="#im-bank">Bank soal</a><a class="btn" href="#im-sim">Simulasi berwaktu</a><a class="btn ghost" href="#im-evaluasi">Evaluasi</a></div></div>${foot()}`;
  };
  let bankTopic = 'all';
  V['im-bank'] = () => {
    const m = body('im-mtk-bank'); if (!m) return gate('im-mtk-bank');
    const qs = Array.isArray(m.questions) ? m.questions : [];
    const topics = [...new Set(qs.map(q => q.topic))];
    const pick = () => mathQs(shuffle(qs.filter(q => bankTopic === 'all' || q.topic === bankTopic)).slice(0, 10));
    setTimeout(() => { const b = $('#imq'); if (b) Engine.start(b, pick(), { regen: pick, onDone: (sc, p, secs, det) => { recordMath('bank', det, secs); return 'Hasil masuk ke Evaluasi.'; } }); });
    return `${head({ crumb: crumb(`<a href="#im-latihan">Latihan</a>`, 'Bank soal'), jp: '問題集', kana: 'もんだいしゅう', romaji: 'mondaishū', title: 'Bank Soal Matematika + Pembahasan' })}
    <div class="row" style="margin:10px 0">${badge('im-mtk-bank')}<span class="chip">${qs.length} soal</span></div>
    <label class="tiny">Topik <select class="inp" data-imact="banktopic" style="max-width:320px"><option value="all">Semua topik</option>${topics.map(t => `<option ${t === bankTopic ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
    <section class="sec"><p class="tiny" style="margin-bottom:10px">10 soal acak · pembahasan muncul setelah menjawab.</p><div id="imq"></div></section>${foot()}`;
  };
  V['im-sim'] = () => {
    const m = body('im-mtk-sim'); if (!m) return gate('im-mtk-sim');
    const pool = Array.isArray(m.questions) ? m.questions : [], cfg = m.config || {};
    const n = Math.min(pool.length, cfg.n || 50), secs = cfg.secs || 1800, passN = cfg.pass || 35;
    return `${head({ crumb: crumb(`<a href="#im-latihan">Latihan</a>`, 'Simulasi'), jp: '模擬試験', kana: 'もぎしけん', romaji: 'mogi shiken', title: 'Simulasi Tes Matematika' })}
    <div class="row" style="margin:10px 0">${badge('im-mtk-sim')}</div>
    <div class="card"><p>${n} soal · ${Math.round(secs / 60)} menit · ambang ${passN} benar (${Math.round(passN / n * 100)}%). Format meniru keterangan resmi; soal orisinal NICHIYOUBI.</p><p class="tiny">Jawaban dinilai saat dikumpulkan atau saat waktu habis.</p><button class="btn pri" data-imact="startsim">${ic('play', 18)}Mulai simulasi</button></div>
    <div id="imtimer"></div><div id="imq" class="sec"></div>${foot()}`;
  };
  function startSim() {
    const m = body('im-mtk-sim'); if (!m) return;
    const pool = m.questions || [], cfg = m.config || {}, n = Math.min(pool.length, cfg.n || 50), secs = cfg.secs || 1800, passN = cfg.pass || 35;
    $('#imtimer').innerHTML = `<div class="row between sec"><b>Simulasi matematika</b><span class="timer" id="timer">--:--</span></div>`;
    const gen = () => mathQs(shuffle(pool).slice(0, n));
    Engine.start($('#imq'), gen(), { mode: 'exam', limit: secs, pass: Math.round(passN / n * 100), regen: gen, onDone: (sc, pass, used, det) => { recordMath('simulasi', det, used); const c = (det || []).filter(d => d.ok).length; Store.addExam({ at: new Date().toISOString(), name: 'IM Japan · Simulasi matematika', score: sc, total: n, secs: used }); return `${c}/${n} benar — ${c >= passN ? 'mencapai' : 'belum mencapai'} ambang ${passN}. Tersimpan di riwayat & Evaluasi.`; } });
    $('#imq').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* --- simulasi gabungan --- */
  const G = { stage: 0, r: {} };
  V['im-gabungan'] = () => {
    const m = body('im-gabungan'); if (!m) return gate('im-gabungan');
    const names = ['Matematika', 'Bahasa Jepang', 'Fisik', 'Wawancara'];
    const bar = `<div class="row" style="margin:12px 0">${names.map((n, i) => `<span class="chip ${G.stage > i ? 'done' : G.stage === i ? 'prog' : ''}">${i + 1}. ${n}</span>`).join('')}</div>`;
    let inner = '';
    if (G.stage === 0) { inner = `<div class="card"><h3>Bagian 1 — Matematika</h3><p class="mute">${(m.mathN || 20)} soal dalam ${Math.round((m.mathSecs || 720) / 60)} menit.</p><button class="btn pri" data-imact="gab" data-v="math">Mulai bagian 1</button></div><div id="imtimer"></div><div id="imq" class="sec"></div>`; }
    else if (G.stage === 1) { inner = `<div class="card"><h3>Bagian 2 — Bahasa Jepang</h3><p class="mute">${Math.min(10, (m.jp || []).length)} soal huruf & kosakata dasar.</p><button class="btn pri" data-imact="gab" data-v="jp">Mulai bagian 2</button></div><div id="imq" class="sec"></div>`; }
    else if (G.stage === 2) { const f = L.fit[L.fit.length - 1] || {}; inner = `<div class="card"><h3>Bagian 3 — Fisik</h3><p class="mute">Masukkan hasil tes fisik terbarumu (uji sendiri dengan jujur).</p><form id="gabFit" class="grid g3" style="gap:10px;align-items:end"><label class="tiny">Lari 2,4 km (menit:detik)<input class="inp" name="run" placeholder="11:45" pattern="\\d{1,2}:\\d{2}" value="${f.run ? fmtRun(f.run) : ''}" required></label><label class="tiny">Push-up<input class="inp" type="number" name="pu" min="0" max="500" value="${f.pu ?? ''}" required></label><label class="tiny">Sit-up<input class="inp" type="number" name="su" min="0" max="500" value="${f.su ?? ''}" required></label><button class="btn pri" type="submit">Lanjut</button></form></div>`; }
    else if (G.stage === 3) { const qs = m.interview || []; inner = `<div class="card"><h3>Bagian 4 — Kesiapan wawancara</h3><p class="mute">Centang yang benar-benar sudah bisa kamu lakukan.</p><form id="gabInt"><ul class="check">${qs.map((q, i) => `<li><label><input type="checkbox" name="q${i}"><span>${esc(q)}</span></label></li>`).join('')}</ul><button class="btn pri" type="submit">Lihat hasil</button></form></div>`; }
    else inner = gabResult();
    return `${head({ crumb: crumb(`<a href="#im-latihan">Latihan</a>`, 'Simulasi gabungan'), jp: '総合模擬選考', kana: 'そうごう もぎ せんこう', romaji: 'sōgō mogi senkō', title: 'Simulasi Seleksi Gabungan' })}<div class="row">${badge('im-gabungan')}</div>${bar}${inner}${foot()}`;
  };
  const fmtRun = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
  const parseRun = v => { const m = String(v || '').trim().match(/^(\d{1,2}):(\d{2})$/); if (!m || +m[2] > 59) return null; return +m[1] * 60 + +m[2]; };
  function fitScore(run, pu, su) { const a = run ? Math.min(1, 720 / run) : 0, b = Math.min(1, (pu || 0) / 35), c = Math.min(1, (su || 0) / 25); return Math.round((a + b + c) / 3 * 100); }
  function gabResult() {
    const r = G.r, parts = [['Matematika', r.math], ['Bahasa Jepang', r.jp], ['Fisik', r.fit], ['Wawancara', r.int]];
    const tot = Math.round(parts.reduce((a, p) => a + (p[1] || 0), 0) / 4);
    const weak = parts.filter(p => (p[1] || 0) < 70).map(p => p[0]);
    const go = { 'Matematika': '#im-bank', 'Bahasa Jepang': '#im-jepang', 'Fisik': '#im-fisik', 'Wawancara': '#im-wawancara-pro' };
    return `<div class="card result"><div class="tiny">Skor kesiapan gabungan</div><div class="score">${tot}%</div><p class="small mute">Bukan prediksi kelulusan resmi — hanya cermin latihanmu.</p>
    <table class="imtbl" style="margin-top:12px"><tbody>${parts.map(p => `<tr><th>${p[0]}</th><td>${p[1] ?? 0}%</td><td style="width:40%">${UIx().bar(p[1] || 0)}</td></tr>`).join('')}</tbody></table>
    ${weak.length ? `<p style="margin-top:12px"><b>Prioritas belajar:</b> ${weak.map(w => `<a href="${go[w]}">${w}</a>`).join(' · ')}</p>` : '<p style="margin-top:12px">Semua bagian ≥ 70%. Pertahankan dan ulangi simulasi berkala.</p>'}
    <div class="row" style="margin-top:12px"><button class="btn" data-imact="gab" data-v="reset">Ulangi simulasi</button><a class="btn ghost" href="#im-evaluasi">Evaluasi lengkap</a></div></div>`;
  }
  function gabStart(v) {
    const m = body('im-gabungan'); if (!m) return;
    if (v === 'reset') { G.stage = 0; G.r = {}; UIx().rerender(); return; }
    if (v === 'math') {
      const n = m.mathN || 20, secs = m.mathSecs || 720, gen = () => mathQs(shuffle(m.math || []).slice(0, n));
      $('#imtimer').innerHTML = `<div class="row between sec"><b>Bagian 1</b><span class="timer" id="timer">--:--</span></div>`;
      Engine.start($('#imq'), gen(), { mode: 'exam', limit: secs, regen: gen, onDone: (sc, p, used, det) => { recordMath('gabungan', det, used); G.r.math = sc; setTimeout(() => { G.stage = 1; UIx().rerender(); pageTo(0, 0); }, 1600); return 'Lanjut ke bagian 2…'; } });
    }
    if (v === 'jp') {
      const gen = () => shuffle(m.jp || []).slice(0, 10).map(x => Object.assign({ t: 'mc' }, x));
      Engine.start($('#imq'), gen(), { mode: 'exam', regen: gen, onDone: sc => { G.r.jp = sc; setTimeout(() => { G.stage = 2; UIx().rerender(); pageTo(0, 0); }, 1600); return 'Lanjut ke bagian 3…'; } });
    }
  }

  /* --- bahasa Jepang --- */
  V['im-jepang'] = () => {
    const ji = J().jpIntro, prem = meta('im-jepang');
    return `${head({ crumb: crumb(`<a href="#im-latihan">Latihan</a>`, 'Bahasa Jepang'), jp: '日本語試験', kana: 'にほんご しけん', romaji: 'nihongo shiken', title: 'Bahasa Jepang untuk Seleksi IM Japan' })}
    <div class="row" style="margin:10px 0">${badge('im-jp-intro')}</div>
    <div class="card"><div class="row between"><h3>Cakupan tes bahasa</h3>${lbl('resmi')}</div>${N.para(ji.scope)}${N.srcLinks(['imj-alur'])}</div>
    <section class="sec"><h2 class="h20">Materi gratis yang relevan</h2><div class="row">${ji.free.map(([t, h]) => `<a class="btn sm" href="${esc(h)}">${esc(t)}</a>`).join('')}</div></section>
    <section class="sec">${modCard(prem)}</section>${foot()}`;
  };
  function modRoute(id) {
    if (!KEY_OK(id)) return null;
    if (has(id)) { location.replace('#mod-' + id); return '<p class="loading">Membuka modul…</p>'; }
    return gate(id);
  }

  /* --- fisik --- */
  V['im-fisik'] = () => {
    const f = J().fisik, last = L.fit.slice(-8).reverse();
    const best = { run: Math.min(...L.fit.map(x => x.run || 1e9)), pu: Math.max(0, ...L.fit.map(x => x.pu || 0)), su: Math.max(0, ...L.fit.map(x => x.su || 0)) };
    return `${head({ crumb: crumb(`<a href="#im-latihan">Latihan</a>`, 'Fisik'), jp: '体力テスト', kana: 'たいりょく テスト', romaji: 'tairyoku tesuto', title: 'Panduan Latihan Fisik' })}
    <div class="row" style="margin:10px 0">${badge('im-fisik-panduan')}</div>
    <div class="card"><div class="row between"><h3>Standar tes (pria)</h3>${lbl('resmi')}</div><table class="imtbl"><tbody>${f.std.map(r => `<tr><th>${esc(r[0])}</th><td>${esc(r[1])}</td></tr>`).join('')}</tbody></table><p class="tiny" style="margin-top:6px">${esc(f.stdF)}</p>${N.srcLinks(['imj-alur'])}</div>
    <section class="sec"><h2 class="h20">Panduan latihan</h2><div class="secs">${f.guide.map(g => `<div class="card"><div class="row between"><h3>${esc(g.h)}</h3>${lbl('tips')}</div>${N.para(g.p)}</div>`).join('')}</div></section>
    <section class="sec card"><h3>Kalender latihan mingguan (contoh)</h3><table class="imtbl"><tbody>${f.week.map(r => `<tr><th>${esc(r[0])}</th><td>${esc(r[1])}</td></tr>`).join('')}</tbody></table></section>
    <section class="sec card"><h3>Catatan progres</h3><p class="tiny">Tersimpan hanya di perangkat ini.</p>
    <form id="fitForm" class="grid g3" style="gap:10px;align-items:end;margin-top:8px"><label class="tiny">Tanggal<input class="inp" type="date" name="d" value="${Store.today()}" required></label><label class="tiny">Lari 2,4 km (mm:dd)<input class="inp" name="run" placeholder="12:30" pattern="\\d{1,2}:\\d{2}"></label><label class="tiny">Push-up<input class="inp" type="number" min="0" max="500" name="pu"></label><label class="tiny">Sit-up<input class="inp" type="number" min="0" max="500" name="su"></label><button class="btn pri" type="submit">Simpan</button></form>
    ${L.fit.length ? `<div class="grid g3" style="margin-top:14px">${[['Lari terbaik', best.run < 1e9 ? fmtRun(best.run) : '—', best.run < 1e9 ? Math.min(100, Math.round(720 / best.run * 100)) : 0], ['Push-up terbaik', best.pu, Math.min(100, Math.round(best.pu / 35 * 100))], ['Sit-up terbaik', best.su, Math.min(100, Math.round(best.su / 25 * 100))]].map(([t, v, p]) => `<div><div class="tiny">${t}</div><b>${v}</b>${UIx().bar(p)}</div>`).join('')}</div>
    <table class="imtbl" style="margin-top:12px"><thead><tr><th>Tanggal</th><th>Lari</th><th>Push-up</th><th>Sit-up</th><th></th></tr></thead><tbody>${last.map(x => `<tr><td>${fmtDate(x.d)}</td><td>${x.run ? fmtRun(x.run) : '—'}</td><td>${x.pu ?? '—'}</td><td>${x.su ?? '—'}</td><td><button class="btn ghost sm" data-imact="fitdel" data-d="${esc(x.d)}" aria-label="Hapus">✕</button></td></tr>`).join('')}</tbody></table>` : '<p class="small mute" style="margin-top:10px">Belum ada catatan. Mulai dengan tes awal.</p>'}</section>
    <div class="card premcard sec"><div class="row between"><h3>Program terstruktur 8 minggu</h3>${badge('im-fisik-program')}</div><p class="small mute">Rencana harian bertahap menuju standar tes, dengan centang sesi.</p><a class="btn" href="#im-fisik-program">Lihat program</a></div>${foot()}`;
  };
  V['im-fisik-program'] = () => {
    const m = body('im-fisik-program'); if (!m) return gate('im-fisik-program');
    const ws = Array.isArray(m.weeks) ? m.weeks : [];
    return `${head({ crumb: crumb(`<a href="#im-fisik">Fisik</a>`, 'Program 8 minggu'), jp: 'トレーニング計画', kana: 'トレーニング けいかく', romaji: 'torēningu keikaku', title: 'Program Latihan Fisik 8 Minggu' })}
    <div class="row" style="margin:10px 0">${badge('im-fisik-program')}${lbl('tips')}</div>${m.note ? `<p class="note">${esc(m.note)}</p>` : ''}
    <div class="secs sec">${ws.map((w, wi) => { const k = 'imf-w' + (wi + 1); const ss = w.sessions || []; const d = ss.filter((_, i) => Store.check(k, i)).length; return `<details class="card" ${d < ss.length && (wi === 0 || Store.check('imf-w' + wi, 0)) ? 'open' : ''}><summary class="row between"><b>Minggu ${wi + 1} · ${esc(w.focus || '')}</b><span class="tiny">${d}/${ss.length}</span></summary><p class="small mute" style="margin-top:6px">Target minggu ini: ${esc(w.target || '')}</p><ul class="check">${ss.map((s, i) => `<li><label><input type="checkbox" data-act="check" data-k="${k}" data-i="${i}" ${Store.check(k, i) ? 'checked' : ''}><span><b>${esc(s.day)}</b> — ${esc(s.t)}</span></label></li>`).join('')}</ul></details>`; }).join('')}</div>${foot()}`;
  };

  /* --- wawancara --- */
  V['im-wawancara'] = () => `${head({ crumb: crumb(`<a href="#im-latihan">Latihan</a>`, 'Wawancara'), jp: '面接', kana: 'めんせつ', romaji: 'mensetsu', title: 'Contoh Pertanyaan Wawancara' })}
    <div class="row" style="margin:10px 0">${badge('im-wawancara-contoh')}</div>
    <div class="card"><div class="row between"><h3>Yang dinilai</h3>${lbl('resmi')}</div><p class="mute">Penampilan, sikap, komunikasi, motivasi kerja, dan rencana usaha setelah magang. Bawa dokumen asli.</p>${N.srcLinks(['imj-alur'])}</div>
    <div class="secs sec">${J().interview.map((x, i) => `<div class="card"><div class="row between"><h3>${i + 1}. ${esc(x.q)}</h3>${lbl('tips')}</div><p class="mute small">${esc(x.tip)}</p></div>`).join('')}</div>
    <div class="card premcard sec"><div class="row between"><h3>Latihan wawancara lengkap</h3>${badge('im-wawancara-pro')}</div><p class="small mute">Pertanyaan per kategori dengan kerangka & contoh jawaban, mode wawancara acak berwaktu, dan penyusun perkenalan diri dalam bahasa Indonesia & Jepang.</p><a class="btn" href="#im-wawancara-pro">Buka</a></div>${foot()}`;
  let mock = null;
  V['im-wawancara-pro'] = () => {
    const m = body('im-wawancara-pro'); if (!m) return gate('im-wawancara-pro');
    const qs = Array.isArray(m.questions) ? m.questions : [], cats = [...new Set(qs.map(q => q.cat))], it = L.intro;
    return `${head({ crumb: crumb(`<a href="#im-wawancara">Wawancara</a>`, 'Latihan lengkap'), jp: '面接練習', kana: 'めんせつ れんしゅう', romaji: 'mensetsu renshū', title: 'Latihan Wawancara Lengkap' })}
    <div class="row" style="margin:10px 0">${badge('im-wawancara-pro')}${lbl('tips')}</div>
    <section class="card"><h3>Mode wawancara acak</h3><p class="small mute">Pertanyaan muncul acak; jawab dengan suara keras dalam 60 detik seolah di depan pewawancara.</p><div id="mockBox">${mock ? mockHTML(qs) : `<button class="btn pri" data-imact="mock">${ic('play', 18)}Mulai</button>`}</div></section>
    <section class="sec card"><h3>Penyusun perkenalan diri</h3><form id="introForm" class="grid g2" style="gap:10px">${[['nama', 'Nama panggilan (huruf latin)', 'Andi'], ['asal', 'Asal daerah', 'Demak'], ['umur', 'Umur', '20'], ['sekolah', 'Sekolah/jurusan', 'SMK Teknik Otomotif'], ['hobi', 'Hobi', 'olahraga'], ['cita', 'Rencana setelah pulang', 'membuka bengkel']].map(([k, t, ph]) => `<label class="tiny">${t}<input class="inp" name="${k}" maxlength="60" placeholder="${ph}" value="${esc(it[k] || '')}"></label>`).join('')}<div><button class="btn pri" type="submit">Susun</button></div></form>${it.nama ? introOut(it, m) : ''}</section>
    ${cats.map(c => `<section class="sec"><h2 class="h20">${esc(c)}</h2><div class="acc">${qs.filter(q => q.cat === c).map(q => `<details class="card"><summary><b>${esc(q.q)}</b></summary><p class="small" style="margin-top:8px"><b>Tujuan pertanyaan:</b> ${esc(q.why || '')}</p><p class="small"><b>Kerangka:</b> ${esc(q.frame || '')}</p>${q.good ? `<p class="small"><b>Contoh jawaban:</b> ${esc(q.good)}</p>` : ''}${q.avoid ? `<p class="small mute"><b>Hindari:</b> ${esc(q.avoid)}</p>` : ''}</details>`).join('')}</div></section>`).join('')}${foot()}`;
  };
  function mockHTML(qs) { const q = qs[mock.order[mock.i]]; if (!q) return `<p>Selesai ${mock.order.length} pertanyaan. Ulangi untuk urutan baru.</p><button class="btn" data-imact="mock">Ulangi</button>`; return `<div class="tiny">${mock.i + 1} / ${mock.order.length} · ${esc(q.cat)}</div><p class="qt" style="margin:8px 0">${esc(q.q)}</p><div class="row"><span class="timer" id="mockT">60</span><button class="btn" data-imact="mocknext">Pertanyaan berikutnya →</button><button class="btn ghost" data-imact="mockstop">Berhenti</button></div><details style="margin-top:8px"><summary class="tiny">Lihat kerangka jawaban</summary><p class="small">${esc(q.frame || '')}</p></details>`; }
  function mockTick() { clearInterval(mockTick.t); let s = 60; mockTick.t = setInterval(() => { const el = $('#mockT'); if (!el) { clearInterval(mockTick.t); return; } s--; el.textContent = Math.max(0, s); if (s <= 0) { clearInterval(mockTick.t); toast('Waktu habis'); } }, 1000); }
  function introOut(it, m) {
    const kata = (m.introJp || {});
    const id = `Selamat pagi. Perkenalkan, nama saya ${it.nama}. Saya berasal dari ${it.asal || '…'}${it.umur ? `, umur ${it.umur} tahun` : ''}. Saya lulusan ${it.sekolah || '…'}. Hobi saya ${it.hobi || '…'}. Saya ingin mengikuti program ini untuk belajar keterampilan dan disiplin kerja di Jepang. Setelah kembali, saya berencana ${it.cita || '…'}. Terima kasih.`;
    const jp = [`${kata.morning || 'おはようございます。'}`, `${kata.name || 'わたしは'} ${it.nama} ${kata.desu || 'です。'}`, it.asal ? `${it.asal} ${kata.from || 'から きました。'}` : '', it.umur ? `${it.umur}${kata.age || 'さい です。'}` : '', kata.end || 'どうぞ よろしく おねがいします。'].filter(Boolean).join('　');
    const rm = [`ohayō gozaimasu.`, `watashi wa ${it.nama} desu.`, it.asal ? `${it.asal} kara kimashita.` : '', it.umur ? `${it.umur} sai desu.` : '', 'dōzo yoroshiku onegaishimasu.'].filter(Boolean).join(' ');
    return `<div class="secs" style="margin-top:14px"><div class="card"><div class="tiny">Bahasa Indonesia (± 45 detik)</div><p>${esc(id)}</p></div><div class="card"><div class="tiny">Bahasa Jepang (dasar)</div><p class="jp">${esc(jp)}</p><p class="mute rmj small">${esc(rm)}</p><button class="btn ghost sm" data-act="say" data-t="${esc(jp)}">${ic('sound', 16)}Dengarkan</button></div></div>`;
  }

  /* --- kurikulum, evaluasi, tracker --- */
  V['im-kurikulum'] = () => {
    const m = body('im-kurikulum'); if (!m) return gate('im-kurikulum');
    const ws = Array.isArray(m.weeks) ? m.weeks : [];
    return `${head({ crumb: crumb(`<a href="#im-latihan">Latihan</a>`, 'Kurikulum'), jp: 'カリキュラム', kana: 'カリキュラム', romaji: 'karikyuramu', title: 'Kurikulum Persiapan Seleksi 12 Minggu' })}
    <div class="row" style="margin:10px 0">${badge('im-kurikulum')}${lbl('tips')}</div>${m.intro ? `<p class="lead2">${esc(m.intro)}</p>` : ''}
    <div class="secs sec">${ws.map((w, wi) => { const k = 'imk-w' + (wi + 1), ts = w.tasks || [], d = ts.filter((_, i) => Store.check(k, i)).length; return `<details class="card"${wi === 0 ? ' open' : ''}><summary class="row between"><b>Minggu ${wi + 1} · ${esc(w.title || '')}</b><span class="tiny">${d}/${ts.length}</span></summary>${w.goal ? `<p class="small mute" style="margin-top:6px">${esc(w.goal)}</p>` : ''}<ul class="check">${ts.map((t, i) => `<li><label><input type="checkbox" data-act="check" data-k="${k}" data-i="${i}" ${Store.check(k, i) ? 'checked' : ''}><span>${esc(t.t)}${t.href ? ` · ${linkA('buka', t.href)}` : ''}</span></label></li>`).join('')}</ul></details>`; }).join('')}</div>${foot()}`;
  };
  V['im-evaluasi'] = () => {
    if (!body('im-evaluasi')) return gate('im-evaluasi');
    const tp = {}; L.mt.forEach(s => Object.entries(s.tp).forEach(([k, v]) => { tp[k] = tp[k] || [0, 0]; tp[k][0] += v[0]; tp[k][1] += v[1]; }));
    const rows = Object.entries(tp).map(([k, v]) => [k, Math.round(v[0] / Math.max(1, v[1]) * 100), v[1]]).sort((a, b) => a[1] - b[1]);
    const sims = L.mt.filter(s => s.kind === 'simulasi');
    const spark = (vals, max) => { if (vals.length < 2) return ''; const w = 280, h = 60, pts = vals.map((v, i) => `${(i / (vals.length - 1) * w).toFixed(1)},${(h - Math.min(1, v / max) * h).toFixed(1)}`).join(' '); return `<svg class="imspark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="2"/></svg>`; };
    const fit = L.fit.slice(-12), lastF = fit[fit.length - 1];
    const recs = []; rows.filter(r => r[1] < 70 && r[2] >= 3).slice(0, 3).forEach(r => recs.push(`Ulangi topik <b>${esc(r[0])}</b> di <a href="#im-bank">bank soal</a> (akurasi ${r[1]}%).`));
    if (sims.length && sims[sims.length - 1].c < 35) recs.push('Skor simulasi terakhir di bawah 35 benar — latih kecepatan: targetkan ≤ 36 detik per soal.');
    if (lastF && lastF.run && lastF.run > 720) recs.push(`Lari terakhir ${fmtRun(lastF.run)} — masih di atas 12:00. Ikuti <a href="#im-fisik-program">program fisik</a>.`);
    if (lastF && (lastF.pu || 0) < 35) recs.push(`Push-up ${lastF.pu || 0}/35 — tambah volume bertahap.`);
    const nx = nextStep(); if (nx) recs.push(`Roadmap: lanjutkan <a href="#im-step-${esc(nx.id)}">${esc(nx.title)}</a>.`);
    return `${head({ crumb: crumb(`<a href="#im-latihan">Latihan</a>`, 'Evaluasi'), jp: '分析', kana: 'ぶんせき', romaji: 'bunseki', title: 'Evaluasi & Analisis Hasil Latihan' })}
    <div class="row" style="margin:10px 0">${badge('im-evaluasi')}</div>
    <div class="grid g3"><div class="card"><div class="tiny">Sesi matematika</div><div class="score">${L.mt.length}</div></div><div class="card"><div class="tiny">Simulasi 50 soal</div><div class="score">${sims.length}</div>${sims.length ? `<div class="tiny">Terakhir: ${sims[sims.length - 1].c}/${sims[sims.length - 1].n}</div>` : ''}</div><div class="card"><div class="tiny">Roadmap</div><div class="score">${allPct()}%</div></div></div>
    <section class="sec card"><h3>Rekomendasi</h3>${recs.length ? `<ul class="steps">${recs.map(r => `<li>${r}</li>`).join('')}</ul>` : '<p class="small mute">Kerjakan latihan dulu agar analisis muncul.</p>'}</section>
    <section class="sec card"><h3>Akurasi per topik matematika</h3>${rows.length ? `<table class="imtbl"><tbody>${rows.map(r => `<tr><th>${esc(r[0])}</th><td>${r[1]}% <span class="tiny">(${r[2]} soal)</span></td><td style="width:45%">${UIx().bar(r[1])}</td></tr>`).join('')}</tbody></table>` : '<p class="small mute">Belum ada data.</p>'}</section>
    <section class="sec grid g2"><div class="card"><h3>Tren simulasi (jumlah benar)</h3>${spark(sims.map(s => s.c), 50) || '<p class="small mute">Butuh minimal 2 simulasi.</p>'}</div><div class="card"><h3>Tren push-up</h3>${spark(fit.map(f => f.pu || 0), 40) || '<p class="small mute">Butuh minimal 2 catatan fisik.</p>'}</div></section>${foot()}`;
  };
  V['im-tracker'] = () => {
    if (!body('im-tracker')) return gate('im-tracker');
    const wk = Date.now() - 7 * 864e5, ls = Store.get().lessons;
    const doneWeek = steps().filter(s => { const l = ls['imstep-' + s.id]; return l && l.status === 'done' && l.at >= wk; });
    const today = Store.today();
    return `${head({ crumb: crumb(`<a href="#im-roadmap">Roadmap</a>`, 'Tracker lanjutan'), jp: '進捗管理', kana: 'しんちょく かんり', romaji: 'shinchoku kanri', title: 'Progress Tracker Lanjutan' })}
    <div class="row" style="margin:10px 0">${badge('im-tracker')}</div>
    <div class="card"><h3>Ringkasan 7 hari terakhir</h3><p>${doneWeek.length} langkah ditandai selesai minggu ini${doneWeek.length ? ': ' + doneWeek.map(s => esc(s.title)).join(', ') : ''}.</p><p class="small mute">Catatan fisik minggu ini: ${L.fit.filter(f => new Date(f.d + 'T00:00') >= wk).length} · Sesi matematika: ${L.mt.filter(m => Date.parse(m.at) >= wk).length}</p></div>
    <section class="sec"><h2 class="h20">Target per fase</h2><div class="secs">${J().phases.map(p => { const t = L.targets['phase-' + p.id], days = t ? Math.ceil((new Date(t + 'T00:00') - new Date(today + 'T00:00')) / 864e5) : null; const done = p.steps.filter(s => stepStatus(s) === 'done').length; return `<div class="card"><div class="row between"><b>Fase ${p.no} · ${esc(p.title)}</b><span class="tiny">${done}/${p.steps.length} langkah</span></div>${UIx().bar(phasePct(p))}<div class="row" style="margin-top:8px"><label class="tiny">Target selesai <input class="inp" type="date" data-imact="target" data-k="phase-${esc(p.id)}" value="${esc(t || '')}" style="max-width:200px"></label>${days != null ? `<span class="chip ${days < 0 && phasePct(p) < 100 ? 'pending' : ''}">${days >= 0 ? days + ' hari lagi' : 'lewat ' + -days + ' hari'}</span>` : ''}</div></div>`; }).join('')}</div></section>
    <section class="sec"><h2 class="h20">Catatan per langkah</h2>${Object.keys(L.notes).filter(k => L.notes[k] && stepById(k)).length ? `<div class="grid g2">${Object.keys(L.notes).filter(k => L.notes[k] && stepById(k)).map(k => `<a class="card notecard" href="#im-step-${esc(k)}"><div class="tiny">${esc(stepById(k).title)}</div><p class="small">${esc(L.notes[k].slice(0, 200))}</p></a>`).join('')}</div>` : '<div class="empty">Belum ada catatan. Tulis catatan di halaman setiap langkah roadmap.</div>'}</section>${foot()}`;
  };

  /* --- info seleksi --- */
  let annF = 'all';
  const annStatus = a => { let s = STATUS_ANN[a.status] ? a.status : 'perlu_verifikasi'; if (s === 'aktif' && a.deadline && a.deadline < Store.today()) s = 'ditutup'; return s; };
  V['im-seleksi'] = () => {
    const sel = J().seleksi, src = DB.ann != null ? DB.ann : (sel.entries || []);
    const items = src.filter(a => annF === 'all' || annStatus(a) === annF);
    return `${head({ crumb: crumb('Info Seleksi'), jp: '募集情報', kana: 'ぼしゅう じょうほう', romaji: 'boshū jōhō', title: 'Info Seleksi IM Japan Terbaru', sub: 'Hanya informasi dari sumber resmi. NICHIYOUBI tidak membuat jadwal, kuota, atau lowongan sendiri dan tidak menerima pendaftaran.' })}
    ${startJp()}
    ${transNote()}
    <div class="row sec">${[['all', 'Semua'], ...Object.entries(STATUS_ANN).map(([k, v]) => [k, v[0]])].map(([v, t]) => `<button class="btn sm ${annF === v ? 'pri' : 'ghost'}" data-imact="annf" data-v="${v}">${esc(t)}</button>`).join('')}</div>
    ${src.length === 0 ? `<div class="card sec"><p><b>${esc(sel.empty)}</b></p></div>` : items.length ? `<div class="secs sec">${items.map(annCard).join('')}</div>` : '<div class="empty sec">Tidak ada info dengan status ini.</div>'}
    <section class="sec"><h2 class="h20">Pantau sumber resmi</h2><div class="grid g2">${sel.watch.map(w => `<div class="card"><h3>${w.url ? `<a href="${escUrl(w.url)}" target="_blank" rel="noopener">${esc(w.t)} ↗</a>` : esc(w.t)}</h3><p class="small mute">${esc(w.note)}</p></div>`).join('')}</div></section>
    ${startJp(true)}
    <p class="note sec">Hati-hati penipuan: pendaftaran resmi tidak dilakukan lewat pesan pribadi. Jangan mengirim dokumen atau uang kepada pihak yang tidak tercantum sebagai penyelenggara resmi.</p>${foot()}`;
  };
  function annCard(a) {
    const s = annStatus(a), st = STATUS_ANN[s];
    const row = (t, v) => v ? `<tr><th>${t}</th><td>${v}</td></tr>` : '';
    return `<div class="card"><div class="row between"><h3>${esc(a.title)}</h3><span class="chip ${st[1]}">${st[0]}</span></div>${a.status === 'aktif' && s === 'ditutup' ? '<p class="tiny">Batas waktu sudah lewat — otomatis dianggap ditutup.</p>' : ''}
    <table class="imtbl"><tbody>${row('Daerah', esc(a.region))}${row('Pembukaan', a.open_date ? fmtDate(a.open_date) : '')}${row('Batas pendaftaran', a.deadline ? fmtDate(a.deadline) : '')}${row('Persyaratan', esc(a.requirements).replace(/\n/g, '<br>'))}${row('Kontak resmi', esc(a.contact))}</tbody></table>
    <div class="row" style="margin-top:10px">${a.reg_url && safeUrl(a.reg_url) !== '#' ? `<a class="btn pri sm" href="${escUrl(a.reg_url)}" target="_blank" rel="noopener">Link pendaftaran resmi ↗</a>` : ''}</div>
    <div class="src">Sumber: ${a.source_url ? `<a href="${escUrl(a.source_url)}" target="_blank" rel="noopener">${esc(a.source_name || a.source_url)}</a>` : '<span class="chip pending">Tanpa sumber</span>'} · Dipublikasikan ${a.published_at ? fmtDate(a.published_at) : '—'} · <b>Diperiksa ${a.checked_at ? fmtDate(a.checked_at) : '—'}</b></div></div>`;
  }

  /* --- tentang kami (alamat lama #im-alumni tetap dipakai) + cerita alumni --- */
  const photoOk = u => { const base = String(C().supabaseUrl || ''); return typeof u === 'string' && base && u.startsWith(base + '/storage/v1/object/public/im-alumni/'); };
  V['im-alumni'] = () => {
    const al = J().alumni, map = {}; DB.stories.forEach(s => { if (s.published && (String(s.body || '').trim() || (s.photos || []).some(photoOk))) map[s.slot] = s; });
    const ada = al.stories.filter(s => map[s.slot]); /* judul tanpa isi disembunyikan; muncul sendiri setelah ceritanya ditayangkan dari dashboard */
    const why = (al.why || []).map((w, n) => `<li><span class="tk-ic">${ic(w.i, 22)}</span><div><h3>${n + 1}. ${esc(w.t)}</h3><p>${esc(w.d)}</p></div></li>`).join('');
    return `${head({ crumb: crumb('Tentang Kami'), jp: '私たちについて', kana: 'わたしたちについて', romaji: 'watashitachi ni tsuite', title: 'Tentang Kami', sub: esc(al.intro) })}
    <section class="sec"><h2 class="h20">Alasan Kami Membangun NichiYoubi</h2><ol class="card tk-why">${why}</ol></section>
    <div class="card sec"><div class="row between"><h3>Siapa kami</h3>${lbl('alumni')}</div>${list(al.facts)}</div>
    ${ada.length ? `<section class="sec"><h2 class="h20">Cerita alumni</h2><div class="secs">${ada.map((s, i) => { const d = map[s.slot]; return `<article class="card" id="cerita-${s.slot}"><div class="row between"><h3>${i + 1}. ${esc(d.title || s.title)}</h3>${lbl('alumni')}</div>${String(d.body || '').split(/\n{2,}/).map(p => `<p>${esc(p)}</p>`).join('')}${(d.photos || []).filter(photoOk).length ? `<div class="imphotos">${d.photos.filter(photoOk).map(u => `<img src="${esc(u)}" alt="Dokumentasi alumni" loading="lazy">`).join('')}</div>` : ''}<div class="tiny">Diperbarui ${fmtDate(String(d.updated_at || '').slice(0, 10))}</div></article>`; }).join('')}</div><p class="note" style="margin-top:12px">Cerita alumni adalah pengalaman pribadi satu orang dan bisa berbeda dengan pengalaman peserta lain. Ketentuan resmi selalu mengacu ke IM Japan dan Kemnaker.</p></section>` : ''}
    ${startJp(true)}${foot()}`;
  };

  /* --- 2027 --- */
  V['im-2027'] = () => {
    const e = J().esdp;
    return `${head({ crumb: crumb('Perubahan 2027'), jp: '育成就労制度', kana: 'いくせい しゅうろう せいど', romaji: 'ikusei shūrō seido', title: 'Mengenal Perubahan Sistem Pemagangan Jepang 2027', sub: esc(e.intro) })}
    ${startJp()}
    <div class="secs sec">${e.sections.map(s => `<div class="card"><div class="row between"><h3>${N.rb(esc(s.h))}</h3>${lbl(s.label)}</div>${s.p ? N.para(s.p) : ''}${N.rb(list(s.list))}${N.srcLinks(s.src)}</div>`).join('')}</div>
    ${startJp(true)}
    <div class="row sec"><a class="btn pri" href="#ikusei">Detail Ikusei Shuro di NICHIYOUBI</a><a class="btn" href="#ssw">Tokutei Ginou</a></div>${foot()}`;
  };

  /* --- premium --- */
  V['im-premium'] = () => {
    const ip = C().imPremium || {}, A = Auth.state;
    const prem = (J().modules || []).filter(m => !m.fixed && tier(m.id) === 'premium'), free = (J().modules || []).filter(m => tier(m.id) === 'free');
    return `${head({ crumb: crumb('Premium'), jp: 'プレミアム', kana: 'プレミアム', romaji: 'puremiamu', title: 'Premium IM Japan', sub: 'Yang kamu bayar adalah sistem belajarnya — kurikulum, soal orisinal, simulasi, dan evaluasi. Informasi resmi pemerintah tetap gratis untuk semua.' })}
    <div class="grid g2 sec"><div class="card"><div class="row between"><h3>Selalu gratis</h3><span class="badge free">FREE</span></div><ul class="steps">${free.map(m => `<li><a href="${esc(m.href)}">${esc(m.title)}</a></li>`).join('')}</ul></div>
    <div class="card premcard"><div class="row between"><h3>Premium</h3><span class="badge prem">PREMIUM</span></div><ul class="steps">${prem.map(m => `<li><a href="${esc(m.href)}">${esc(m.title)}</a> — <span class="small mute">${esc(m.desc)}</span></li>`).join('')}</ul></div></div>
    <section class="sec card"><h3>Cara mendapatkan akses</h3>
    ${A.entitled ? '<p><span class="chip done">Akses Premium aktif</span> Semua modul Premium IM Japan terbuka untuk akunmu.</p>' : ''}
    ${ip.purchaseEnabled && safeUrl(ip.buyUrl) !== '#' ? `<p>${ip.priceLabel ? esc(ip.priceLabel) + ' · ' : ''}Setelah membeli, masukkan kode aktivasi di halaman Akun.</p><div class="row"><a class="btn pri" href="${escUrl(ip.buyUrl)}" target="_blank" rel="noopener">Beli Premium</a><a class="btn" href="#akun">Masukkan kode</a></div>` : `<p class="mute">Pembelian Premium IM Japan <b>belum dibuka</b>. Harga akan diumumkan setelah sistem pembayaran dan verifikasi akses selesai diuji.</p><div class="row"><a class="btn" href="#akun">${A.user ? 'Sudah punya kode? Aktivasi' : 'Masuk / Daftar akun'}</a></div>`}
    <p class="tiny" style="margin-top:10px">Akses Premium IM Japan memakai akun & kode aktivasi NICHIYOUBI yang sama. NICHIYOUBI tidak menjamin kelulusan seleksi.</p></section>${disc()}${foot()}`;
  };

  /* ---------- dashboard admin ---------- */
  let admTab = 'ann', admEdit = null;
  const ADM_TABS = [['ann', 'Info Seleksi'], ['story', 'Cerita Alumni'], ['tips', 'Tips per Langkah'], ['art', 'Artikel'], ['tier', 'Status Modul'], ['src', 'Sumber'], ['json', 'Konten Lanjutan']];
  V['im-admin'] = () => {
    const A = Auth.state;
    const h = head({ crumb: crumb('Admin'), jp: '管理', kana: 'かんり', romaji: 'kanri', title: 'Dashboard Admin IM Japan' });
    if (!A.configured) return `${h}<div class="card">Supabase belum dikonfigurasi.</div>${foot()}`;
    if (!A.user) return `${h}<div class="card"><p>Masuk dengan akun admin.</p><a class="btn pri" href="#akun">Masuk</a></div>${foot()}`;
    if (!DB.loaded) return `${h}<p class="loading">Memeriksa akses…</p>`;
    if (!DB.admin) return `${h}<div class="card"><p>Akun ini bukan admin.</p><p class="tiny">Admin ditambahkan lewat SQL Editor Supabase (lihat panduan di folder nichiyoubi-admin/im-japan).</p></div>${foot()}`;
    return `${h}<p class="tiny">Semua perubahan langsung tersimpan di database dan dijaga aturan keamanan (RLS) — hanya akun admin yang bisa menulis.${DB.err ? ` <span class="chip pending">${esc(DB.err)}</span>` : ''}</p>
    <div class="row sec">${ADM_TABS.map(([k, t]) => `<button class="btn sm ${admTab === k ? 'pri' : 'ghost'}" data-imact="admtab" data-v="${k}">${t}</button>`).join('')}</div>
    <p id="admMsg" class="authmsg" role="status" aria-live="polite"></p><div class="sec">${admPane()}</div>${foot()}`;
  };
  const inp = (n, t, v, o = {}) => `<label class="tiny">${t}${o.area ? `<textarea class="inp" name="${n}" maxlength="${o.max || 4000}" rows="${o.rows || 4}" ${o.req ? 'required' : ''}>${esc(v ?? '')}</textarea>` : `<input class="inp" name="${n}" type="${o.type || 'text'}" maxlength="${o.max || 300}" value="${esc(v ?? '')}" ${o.req ? 'required' : ''} ${o.ph ? `placeholder="${esc(o.ph)}"` : ''}>`}</label>`;
  const sel = (n, t, v, opts) => `<label class="tiny">${t}<select class="inp" name="${n}">${opts.map(([k, l]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
  function admPane() {
    if (admTab === 'ann') {
      const a = admEdit && admEdit.t === 'ann' ? admEdit.row : {};
      return `<div class="card"><h3>${a.id ? 'Ubah' : 'Tambah'} info seleksi</h3><form id="admAnn" class="grid g2" style="gap:10px">${inp('title', 'Judul *', a.title, { req: true, max: 200 })}${inp('region', 'Daerah penyelenggara', a.region, { max: 120 })}${sel('status', 'Status *', a.status || 'perlu_verifikasi', Object.entries(STATUS_ANN).map(([k, v]) => [k, v[0]]))}${inp('open_date', 'Tanggal pembukaan', a.open_date, { type: 'date' })}${inp('deadline', 'Batas pendaftaran', a.deadline, { type: 'date' })}${inp('reg_url', 'Link pendaftaran resmi (https://)', a.reg_url, { type: 'url', max: 500 })}${inp('contact', 'Kontak resmi', a.contact, { max: 200 })}${inp('source_name', 'Nama sumber *', a.source_name, { req: true, max: 160 })}${inp('source_url', 'URL sumber (https://) *', a.source_url, { type: 'url', req: true, max: 500 })}${inp('published_at', 'Tanggal publikasi sumber', a.published_at, { type: 'date' })}${inp('checked_at', 'Terakhir diperiksa *', a.checked_at || Store.today(), { type: 'date', req: true })}${inp('requirements', 'Persyaratan', a.requirements, { area: true, max: 3000 })}<div class="row"><button class="btn pri" type="submit">Simpan</button>${a.id ? '<button class="btn ghost" type="button" data-imact="admcancel">Batal</button>' : ''}</div></form></div>
      <div class="secs sec">${(DB.ann || []).map(x => `<div class="card row between"><div><b>${esc(x.title)}</b><div class="tiny">${esc(STATUS_ANN[x.status] ? STATUS_ANN[x.status][0] : x.status)} · diperiksa ${fmtDate(x.checked_at)}</div></div><div class="row"><button class="btn sm" data-imact="admedit" data-t="ann" data-id="${esc(x.id)}">Ubah</button><button class="btn sm red" data-imact="admdel" data-t="im_announcements" data-id="${esc(x.id)}">Hapus</button></div></div>`).join('') || '<div class="empty">Belum ada info seleksi.</div>'}</div>`;
    }
    if (admTab === 'story') {
      const map = {}; DB.stories.forEach(s => map[s.slot] = s);
      return `<div class="secs">${J().alumni.stories.map(s => { const d = map[s.slot] || {}; return `<details class="card"><summary><b>${s.slot}. ${esc(d.title || s.title)}</b> ${d.published ? '<span class="chip done">Tayang</span>' : '<span class="chip">Draf</span>'}</summary><form class="admStory grid" data-slot="${s.slot}" style="gap:10px;margin-top:10px">${inp('title', 'Judul', d.title || s.title, { max: 200 })}${inp('body', 'Cerita (pisahkan paragraf dengan baris kosong)', d.body, { area: true, rows: 10, max: 20000 })}<label class="tiny"><input type="checkbox" name="published" ${d.published ? 'checked' : ''}> Tayangkan</label>
      <div class="imphotos">${(d.photos || []).filter(photoOk).map(u => `<div><img src="${esc(u)}" alt=""><button class="btn ghost sm" type="button" data-imact="phdel" data-slot="${s.slot}" data-u="${esc(u)}">Hapus foto</button></div>`).join('')}</div>
      <label class="tiny">Tambah foto (JPG/PNG/WebP, maks 2 MB)<input class="inp" type="file" accept="image/jpeg,image/png,image/webp" data-imact="phup" data-slot="${s.slot}"></label><div><button class="btn pri" type="submit">Simpan cerita</button></div></form></details>`; }).join('')}</div>`;
    }
    if (admTab === 'tips') {
      const t = DB.content.alumni_tips || {}, cur = (admEdit && admEdit.t === 'tips' && admEdit.id) || steps()[0].id;
      return `<div class="card"><form id="admTips" class="grid" style="gap:10px"><label class="tiny">Langkah roadmap<select class="inp" name="step" data-imact="tipsel">${steps().map(s => `<option value="${esc(s.id)}" ${s.id === cur ? 'selected' : ''}>Fase ${s.phase.no} · ${esc(s.title)}${t[s.id] ? ' ✓' : ''}</option>`).join('')}</select></label>${inp('tip', 'Tips dari pengalaman alumni', t[cur], { area: true, rows: 6, max: 3000 })}<div><button class="btn pri" type="submit">Simpan tips</button></div></form></div>`;
    }
    if (admTab === 'art') {
      const a = admEdit && admEdit.t === 'art' ? admEdit.row : {};
      return `<div class="card"><h3>${a.id ? 'Ubah' : 'Tambah'} artikel</h3><form id="admArt" class="grid" style="gap:10px">${inp('title', 'Judul *', a.title, { req: true, max: 200 })}${sel('label', 'Label *', a.label || 'tips', Object.entries(J().labels).map(([k, v]) => [k, v[0]]))}${inp('body', 'Isi *', a.body, { area: true, rows: 10, req: true, max: 20000 })}${inp('src_url', 'URL sumber (wajib untuk label INFORMASI RESMI)', a.src_url, { type: 'url', max: 500 })}<label class="tiny"><input type="checkbox" name="published" ${a.published ? 'checked' : ''}> Tayangkan</label><div class="row"><button class="btn pri" type="submit">Simpan</button>${a.id ? '<button class="btn ghost" type="button" data-imact="admcancel">Batal</button>' : ''}</div></form></div>
      <div class="secs sec">${DB.articles.map(x => `<div class="card row between"><div><b>${esc(x.title)}</b><div class="tiny">${x.published ? 'Tayang' : 'Draf'} · ${esc((J().labels[x.label] || [''])[0])}</div></div><div class="row"><button class="btn sm" data-imact="admedit" data-t="art" data-id="${esc(x.id)}">Ubah</button><button class="btn sm red" data-imact="admdel" data-t="im_articles" data-id="${esc(x.id)}">Hapus</button></div></div>`).join('') || '<div class="empty">Belum ada artikel.</div>'}</div>`;
    }
    if (admTab === 'tier') {
      return `<p class="small mute">Modul informasi dasar (syarat, dokumen, alur, jadwal, biaya, FAQ, alumni, 2027) dikunci FREE dan tidak bisa dipindah ke Premium.</p><div class="secs">${(J().modules || []).filter(m => !m.fixed).map(m => `<div class="card row between"><div>${badge(m.id)} <b>${esc(m.title)}</b><div class="tiny">${D.mods[m.id] && D.mods[m.id].imLoaded ? 'Isi tersedia di database' : '<span class="chip pending">Isi belum ada di database</span>'}</div></div><button class="btn sm" data-imact="tierset" data-id="${esc(m.id)}" data-v="${tier(m.id) === 'free' ? 'premium' : 'free'}">Jadikan ${tier(m.id) === 'free' ? 'PREMIUM' : 'FREE'}</button></div>`).join('')}</div>`;
    }
    if (admTab === 'src') {
      const ex = Array.isArray(DB.content.sources) ? DB.content.sources : [];
      return `<div class="card"><h3>Tambah sumber referensi</h3><form id="admSrc" class="grid g2" style="gap:10px">${inp('id', 'ID unik (huruf kecil, angka, -) *', '', { req: true, max: 40, ph: 'disnaker-demak' })}${inp('org', 'Lembaga *', '', { req: true, max: 120 })}${inp('title', 'Judul halaman *', '', { req: true, max: 160 })}${inp('url', 'URL (https://) *', '', { type: 'url', req: true, max: 500 })}${inp('use', 'Dipakai untuk', '', { max: 200 })}${inp('checked', 'Diperiksa', Store.today(), { type: 'date' })}<div><button class="btn pri" type="submit">Tambah</button></div></form></div>
      <div class="secs sec">${ex.map(s => `<div class="card row between"><div><b>${esc(s.title)}</b><div class="tiny">${esc(s.id)} · ${esc(s.url)}</div></div><button class="btn sm red" data-imact="srcdel" data-id="${esc(s.id)}">Hapus</button></div>`).join('') || '<div class="empty">Belum ada sumber tambahan. Sumber bawaan ada di halaman Sumber Resmi.</div>'}</div>`;
    }
    if (admTab === 'json') {
      const key = (admEdit && admEdit.t === 'json' && admEdit.id) || 'overrides';
      const opts = [['overrides', 'Konten gratis: info, faq, phases (roadmap), esdp, allowances, fisik, interview, mathSamples'], ...(J().modules || []).filter(m => !m.fixed).map(m => ['mod:' + m.id, 'Isi modul: ' + m.title])];
      let val = '';
      if (key === 'overrides') val = JSON.stringify(DB.content.overrides || {}, null, 1);
      else { const id = key.slice(4), m = D.mods[id]; if (m && m.imLoaded) { const c = Object.assign({}, m); ['locked', 'imLoaded', 'premium'].forEach(k => delete c[k]); val = JSON.stringify(c, null, 1); } }
      return `<div class="card"><p class="small mute">Untuk pengguna mahir. Kosongkan sebuah kunci di <code>overrides</code> untuk memakai konten bawaan. Contoh: <code>{"faq":[{"q":"…","a":"…","label":"resmi","src":["imj-alur"]}]}</code>. Soal latihan ada di "Isi modul". JSON divalidasi sebelum disimpan.</p>
      <form id="admJson" class="grid" style="gap:10px"><label class="tiny">Bagian<select class="inp" name="key" data-imact="jsonsel">${opts.map(([k, t]) => `<option value="${esc(k)}" ${k === key ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label><label class="tiny">JSON<textarea class="inp jsonarea" name="json" rows="18" spellcheck="false">${esc(val)}</textarea></label>${key !== 'overrides' && !val ? '<p class="tiny">Isi modul ini belum ada di database. Jalankan 05_im_premium_seed.sql terlebih dahulu.</p>' : ''}<div><button class="btn pri" type="submit">Simpan JSON</button></div></form></div>`;
    }
    return '';
  }
  const admMsg = (t, err) => { const el = $('#admMsg'); if (el) { el.textContent = t; el.className = 'authmsg ' + (err ? 'err' : 'ok'); } toast(t); };
  const https = v => { const s = String(v || '').trim(); return s === '' || /^https:\/\/[^\s<>"']+$/i.test(s); };
  const dOrNull = v => isDate(String(v || '')) ? v : null;
  async function admRun(fn, ok) {
    const sb = Auth.client(); if (!sb || !DB.admin) { admMsg('Bukan admin.', true); return; }
    try { const r = await fn(sb); if (r && r.error) throw r.error; await loadDB(); admMsg(ok); UIx().rerender(); setTimeout(() => admMsg(ok), 50); }
    catch (e) { admMsg('Gagal: ' + (e.message || e), true); }
  }
  async function admSubmit(form) {
    const fid = form.getAttribute('id') || '';
    const f = new FormData(form), g = k => String(f.get(k) ?? '').trim();
    if (fid === 'admAnn') {
      const row = { title: g('title'), region: g('region') || null, status: g('status'), open_date: dOrNull(g('open_date')), deadline: dOrNull(g('deadline')), reg_url: g('reg_url') || null, contact: g('contact') || null, source_name: g('source_name'), source_url: g('source_url'), published_at: dOrNull(g('published_at')), checked_at: g('checked_at'), requirements: g('requirements') || null };
      if (!row.title || !row.source_name) return admMsg('Judul dan nama sumber wajib diisi.', true);
      if (!STATUS_ANN[row.status]) return admMsg('Status tidak valid.', true);
      if (!https(row.reg_url) || !row.source_url || !https(row.source_url)) return admMsg('URL harus diawali https://', true);
      if (!isDate(row.checked_at)) return admMsg('Tanggal diperiksa wajib.', true);
      if (row.open_date && row.deadline && row.deadline < row.open_date) return admMsg('Batas pendaftaran tidak boleh sebelum tanggal pembukaan.', true);
      const id = admEdit && admEdit.t === 'ann' ? admEdit.row.id : null; admEdit = null;
      return admRun(sb => id ? sb.from('im_announcements').update(row).eq('id', id) : sb.from('im_announcements').insert(row), 'Info seleksi tersimpan.');
    }
    if (form.classList.contains('admStory')) {
      const slot = +form.dataset.slot; if (!(slot >= 1 && slot <= 30)) return;
      const cur = DB.stories.find(s => s.slot === slot) || {};
      const row = { slot, title: g('title').slice(0, 200), body: g('body').slice(0, 20000), published: f.get('published') === 'on', photos: (cur.photos || []).filter(photoOk) };
      if (row.published && row.body.length < 20) return admMsg('Cerita terlalu pendek untuk ditayangkan.', true);
      return admRun(sb => sb.from('im_alumni_stories').upsert(row), 'Cerita tersimpan.');
    }
    if (fid === 'admTips') {
      const step = g('step'); if (!stepById(step)) return admMsg('Langkah tidak valid.', true);
      const t = Object.assign({}, DB.content.alumni_tips || {}); const v = g('tip').slice(0, 3000); if (v) t[step] = v; else delete t[step];
      admEdit = { t: 'tips', id: step };
      return admRun(sb => sb.from('im_content').upsert({ key: 'alumni_tips', body: t }), 'Tips tersimpan.');
    }
    if (fid === 'admArt') {
      const row = { title: g('title'), label: g('label'), body: g('body'), src_url: g('src_url') || null, published: f.get('published') === 'on' };
      if (!row.title || !row.body) return admMsg('Judul dan isi wajib.', true);
      if (!J().labels[row.label]) return admMsg('Label tidak valid.', true);
      if (!https(row.src_url)) return admMsg('URL sumber harus https://', true);
      if (row.label === 'resmi' && !row.src_url) return admMsg('Label INFORMASI RESMI wajib punya URL sumber.', true);
      const id = admEdit && admEdit.t === 'art' ? admEdit.row.id : null; admEdit = null;
      return admRun(sb => id ? sb.from('im_articles').update(row).eq('id', id) : sb.from('im_articles').insert(row), 'Artikel tersimpan.');
    }
    if (fid === 'admSrc') {
      const s = { id: g('id').toLowerCase(), org: g('org'), title: g('title'), url: g('url'), use: g('use'), checked: g('checked') };
      if (!/^[a-z0-9-]{2,40}$/.test(s.id)) return admMsg('ID hanya huruf kecil, angka, dan tanda -.', true);
      if (D.sources.sources.some(x => x.id === s.id)) return admMsg('ID sudah dipakai.', true);
      if (!s.url || !https(s.url)) return admMsg('URL harus https://', true);
      const arr = (Array.isArray(DB.content.sources) ? DB.content.sources : []).concat([s]);
      return admRun(sb => sb.from('im_content').upsert({ key: 'sources', body: arr }), 'Sumber ditambahkan.');
    }
    if (fid === 'admJson') {
      const key = g('key'); let v;
      try { v = JSON.parse(g('json') || '{}'); } catch (e) { return admMsg('JSON tidak valid: ' + e.message, true); }
      if (!v || typeof v !== 'object' || Array.isArray(v)) return admMsg('Harus berupa objek JSON { … }.', true);
      if (JSON.stringify(v).length > 400000) return admMsg('JSON terlalu besar (maks ±400 KB).', true);
      admEdit = { t: 'json', id: key };
      if (key === 'overrides') {
        if (v.phases && !(Array.isArray(v.phases) && v.phases.every(p => p && Array.isArray(p.steps) && p.steps.every(s => s && KEY_OK(s.id) && typeof s.title === 'string' && Array.isArray(s.checklist) && Array.isArray(s.req) && Array.isArray(s.prep) && Array.isArray(s.learn) && Array.isArray(s.src))))) return admMsg('Struktur phases tidak valid (setiap langkah butuh id, title, req, prep, learn, checklist, src).', true);
        return admRun(sb => sb.from('im_content').upsert({ key: 'overrides', body: v }), 'Konten tersimpan. Muat ulang halaman untuk melihat bawaan bila kunci dihapus.');
      }
      const id = key.slice(4); if (!meta(id)) return admMsg('Modul tidak dikenal.', true);
      return admRun(sb => sb.from('premium_modules').update({ body: v, updated_at: new Date().toISOString() }).eq('id', id).eq('level', 'im').select('id').then(r => { if (!r.error && (!r.data || !r.data.length)) return { error: { message: 'Baris modul belum ada — jalankan seed SQL dulu.' } }; return r; }), 'Isi modul tersimpan.');
    }
  }
  async function photoUpload(input) {
    const file = input.files && input.files[0], slot = +input.dataset.slot; if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return admMsg('Format foto harus JPG, PNG, atau WebP.', true);
    if (file.size > 2 * 1024 * 1024) return admMsg('Ukuran foto maksimal 2 MB.', true);
    const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.type];
    const path = `slot-${slot}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const cur = DB.stories.find(s => s.slot === slot) || { slot, title: (J().alumni.stories.find(s => s.slot === slot) || {}).title || '', body: '', published: false, photos: [] };
    if ((cur.photos || []).length >= 8) return admMsg('Maksimal 8 foto per cerita.', true);
    return admRun(async sb => {
      const up = await sb.storage.from('im-alumni').upload(path, file, { contentType: file.type, upsert: false }); if (up.error) return up;
      const url = sb.storage.from('im-alumni').getPublicUrl(path).data.publicUrl;
      return sb.from('im_alumni_stories').upsert(Object.assign({}, cur, { photos: (cur.photos || []).filter(photoOk).concat([url]) }));
    }, 'Foto diunggah.');
  }

  /* ---------- router & aksi ---------- */
  function route(h) {
    if (h.startsWith('im-step-')) return stepView(h.slice(8));
    if (h.startsWith('im-mod-')) return modRoute(h.slice(7));
    return Object.prototype.hasOwnProperty.call(V, h) ? V[h]() : null;
  }
  function click(b) {
    const a = b.dataset.imact; if (!a) return false;
    if (a === 'status') { setManual(b.dataset.id, b.dataset.v); toast('Status disimpan'); UIx().rerender(); }
    else if (a === 'filt') { filt = b.dataset.v; UIx().rerender(); }
    else if (a === 'annf') { annF = b.dataset.v; UIx().rerender(); }
    else if (a === 'startsim') startSim();
    else if (a === 'gab') gabStart(b.dataset.v);
    else if (a === 'fitdel') { const i = L.fit.map(x => x.d).lastIndexOf(b.dataset.d); if (i >= 0) { L.fit.splice(i, 1); saveL(); UIx().rerender(); } }
    else if (a === 'mock') { const m = body('im-wawancara-pro'); if (!m) return true; mock = { order: shuffle((m.questions || []).map((_, i) => i)).slice(0, 10), i: 0 }; $('#mockBox').innerHTML = mockHTML(m.questions); mockTick(); }
    else if (a === 'mocknext') { const m = body('im-wawancara-pro'); mock.i++; $('#mockBox').innerHTML = mockHTML(m.questions); if (mock.i < mock.order.length) mockTick(); }
    else if (a === 'mockstop') { mock = null; clearInterval(mockTick.t); UIx().rerender(); }
    else if (a === 'admtab') { admTab = b.dataset.v; admEdit = null; UIx().rerender(); }
    else if (a === 'admcancel') { admEdit = null; UIx().rerender(); }
    else if (a === 'admedit') { const arr = b.dataset.t === 'ann' ? (DB.ann || []) : DB.articles; const row = arr.find(x => String(x.id) === b.dataset.id); if (row) { admEdit = { t: b.dataset.t, row }; UIx().rerender(); pageTo(0, 0); } }
    else if (a === 'admdel') { const t = b.dataset.t; if (!['im_announcements', 'im_articles'].includes(t)) return true; if (b.dataset.confirm !== '1') { b.dataset.confirm = '1'; b.textContent = 'Yakin hapus?'; return true; } admRun(sb => sb.from(t).delete().eq('id', b.dataset.id), 'Dihapus.'); }
    else if (a === 'tierset') { const id = b.dataset.id, v = b.dataset.v; if (!meta(id) || meta(id).fixed || !['free', 'premium'].includes(v)) return true; admRun(sb => sb.from('im_module_tiers').upsert({ id, tier: v }), `Modul dijadikan ${v.toUpperCase()}.`); }
    else if (a === 'srcdel') { const arr = (Array.isArray(DB.content.sources) ? DB.content.sources : []).filter(s => s.id !== b.dataset.id); admRun(sb => sb.from('im_content').upsert({ key: 'sources', body: arr }), 'Sumber dihapus (muat ulang halaman untuk menghilangkannya dari daftar).'); }
    else if (a === 'phdel') { const slot = +b.dataset.slot, u = b.dataset.u, cur = DB.stories.find(s => s.slot === slot); if (!cur || !photoOk(u)) return true; const path = u.split('/im-alumni/')[1]; admRun(async sb => { await sb.storage.from('im-alumni').remove([path]); return sb.from('im_alumni_stories').update({ photos: (cur.photos || []).filter(x => x !== u) }).eq('slot', slot); }, 'Foto dihapus.'); }
    else return false;
    return true;
  }
  function change(t) {
    const a = t.dataset.imact; if (!a) return false;
    if (a === 'banktopic') { bankTopic = t.value; UIx().rerender(); }
    else if (a === 'target') { if (KEY_OK(t.dataset.k)) { if (isDate(t.value)) L.targets[t.dataset.k] = t.value; else delete L.targets[t.dataset.k]; saveL(); toast('Target disimpan'); if (location.hash === '#im-tracker') UIx().rerender(); } }
    else if (a === 'tipsel') { admEdit = { t: 'tips', id: t.value }; UIx().rerender(); }
    else if (a === 'jsonsel') { admEdit = { t: 'json', id: t.value }; UIx().rerender(); }
    else if (a === 'phup') photoUpload(t);
    else return false;
    return true;
  }
  let noteT;
  function input(t) {
    if (t.dataset.imnote == null) return false;
    const k = t.dataset.imnote; if (!KEY_OK(k)) return true;
    clearTimeout(noteT); noteT = setTimeout(() => { L.notes[k] = txt(t.value, 3000); if (!L.notes[k]) delete L.notes[k]; saveL(); toast('Catatan tersimpan'); }, 700);
    return true;
  }
  function submit(e) {
    const f = e.target, fid = f.getAttribute('id') || '';
    if (fid === 'fitForm') {
      e.preventDefault(); const d = new FormData(f), run = String(d.get('run') || '').trim();
      const x = { d: String(d.get('d')), run: run ? parseRun(run) : null, pu: d.get('pu') === '' ? null : numIn(d.get('pu'), 0, 500), su: d.get('su') === '' ? null : numIn(d.get('su'), 0, 500) };
      if (!isDate(x.d)) { toast('Tanggal tidak valid'); return true; }
      if (run && x.run == null) { toast('Format lari: menit:detik, mis. 11:45'); return true; }
      if (x.run == null && x.pu == null && x.su == null) { toast('Isi minimal satu hasil'); return true; }
      L.fit.push(x); L.fit.sort((a, b) => a.d.localeCompare(b.d)); L.fit = L.fit.slice(-200); saveL(); toast('Catatan latihan disimpan'); UIx().rerender(); return true;
    }
    if (fid === 'gabFit') {
      e.preventDefault(); const d = new FormData(f), run = parseRun(d.get('run'));
      if (run == null) { toast('Format lari: menit:detik'); return true; }
      const pu = numIn(d.get('pu'), 0, 500) || 0, su = numIn(d.get('su'), 0, 500) || 0;
      G.r.fit = fitScore(run, pu, su); L.fit.push({ d: Store.today(), run, pu, su }); saveL(); G.stage = 3; UIx().rerender(); pageTo(0, 0); return true;
    }
    if (fid === 'gabInt') {
      e.preventDefault(); const n = f.querySelectorAll('input[type=checkbox]').length, c = f.querySelectorAll('input:checked').length;
      G.r.int = n ? Math.round(c / n * 100) : 0; G.stage = 4; UIx().rerender(); pageTo(0, 0); return true;
    }
    if (fid === 'introForm') {
      e.preventDefault(); const d = new FormData(f); ['nama', 'asal', 'umur', 'sekolah', 'hobi', 'cita'].forEach(k => { L.intro[k] = txt(String(d.get(k) || '').trim(), 60); }); saveL(); UIx().rerender(); return true;
    }
    if (/^adm/.test(fid) || f.classList.contains('admStory')) { e.preventDefault(); admSubmit(f); return true; }
    return false;
  }
  return { route, click, change, input, submit, init, tier, has, isAdmin: () => DB.admin, _db: DB, _local: () => L };
})();
