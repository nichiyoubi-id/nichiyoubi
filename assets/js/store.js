/* NICHIYOUBI — penyimpanan progres lokal (LocalStorage) + ekspor/impor.
   Data hanya tersimpan di browser perangkat ini. Tidak ada akun, tidak ada server. */
window.Store = (function () {
  const KEY = 'nichiyoubi.progress.v1';
  const blank = () => ({
    v: 2, path: null, field: null, track: null,
    lessons: {},          // status modul: { id: { status: 'prog'|'done', score, at } }
    checks: {},           // checklist: { key: { index: true } }
    evals: {},            // skor evaluasi terbaik per level: { lv1: 80 }
    exams: [],            // riwayat simulasi
    notes: {},            // catatan pribadi: { moduleId|'_umum': { text, at } }
    target: null,         // { label, date: 'YYYY-MM-DD', minutes }
    days: {},             // hari belajar: { 'YYYY-MM-DD': true }
    settings: { furi: true, romaji: true },
    last: null,           // modul terakhir dibuka
    srs: {},              // Kartu Huruf: { kartuId: { i: interval hari, e: kemudahan x100, u: hari jatuh tempo, r: kali diulang, l: kali lupa } }
    srsDay: { d: '', n: 0 }, // jumlah kartu baru yang dibuka hari ini
    srsCfg: { n: 10, dir: 'jr' }, // batas kartu baru per hari, arah kartu (jr = huruf→bacaan, rj = bacaan→huruf)
    createdAt: new Date().toISOString(), updatedAt: null
  });
  /* Keamanan: semua data progres (LocalStorage, file impor, sinkron cloud) dibersihkan
     di sini sebelum dipakai — tipe dipaksa, kunci dibatasi, teks dipotong. Ini menutup
     celah XSS lewat file progres palsu dan polusi prototipe (__proto__). */
  const MAX_IMPORT = 1024 * 1024;
  const KEY_OK = k => typeof k === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(k) && k !== '__proto__' && k !== 'constructor' && k !== 'prototype';
  const num = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : null; };
  const txt = (v, max) => typeof v === 'string' ? v.slice(0, max) : '';
  const dateStr = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 30) : null;
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const each = (o, fn) => { const out = {}; Object.keys(obj(o)).forEach(k => { if (KEY_OK(k)) { const r = fn(o[k], k); if (r !== undefined) out[k] = r; } }); return out; };
  function sanitize(d) {
    const b = blank(); d = obj(d);
    b.path = d.path === 'ikusei' || d.path === 'ssw' ? d.path : null;
    b.field = KEY_OK(d.field) ? d.field : null;
    b.track = KEY_OK(d.track) ? d.track : null;
    b.lessons = each(d.lessons, l => { l = obj(l); const status = l.status === 'done' ? 'done' : l.status === 'prog' ? 'prog' : null; if (!status) return undefined; return { status, score: num(l.score, 0, 100), at: num(l.at, 0, 4102444800000) }; });
    b.checks = each(d.checks, c => each(c, v => v === true ? true : undefined));
    Object.keys(b.checks).forEach(k => { const o = {}; Object.keys(obj(d.checks[k])).forEach(i => { if (/^\d{1,3}$/.test(i) && d.checks[k][i] === true) o[i] = true; }); b.checks[k] = o; });
    b.evals = each(d.evals, v => { const n = num(v, 0, 100); return n === null ? undefined : n; });
    b.exams = (Array.isArray(d.exams) ? d.exams : []).slice(0, 50).map(e => { e = obj(e); return { at: dateStr(e.at) || new Date(0).toISOString(), name: txt(e.name, 80), score: num(e.score, 0, 100) ?? 0, total: num(e.total, 0, 500) ?? 0, secs: num(e.secs, 0, 86400) ?? 0 }; });
    b.notes = each(d.notes, n => { n = obj(n); const t = txt(n.text, 5000); return t ? { text: t, at: dateStr(n.at) || new Date().toISOString() } : undefined; });
    const t = obj(d.target); b.target = d.target && txt(t.label, 120) ? { label: txt(t.label, 120), date: dateStr(t.date) ? t.date.slice(0, 10) : '', minutes: num(t.minutes, 5, 600) ?? 30 } : null;
    Object.keys(obj(d.days)).forEach(k => { if (/^\d{4}-\d{2}-\d{2}$/.test(k) && d.days[k] === true) b.days[k] = true; });
    const s = obj(d.settings); b.settings = { furi: s.furi !== false, romaji: s.romaji !== false };
    b.last = KEY_OK(d.last) ? d.last : null;
    b.srs = each(d.srs, c => { c = obj(c); const i = num(c.i, 0, 36500), u = num(c.u, 0, 9999999); if (i === null || u === null) return undefined; return { i, e: num(c.e, 130, 500) ?? 250, u, r: num(c.r, 0, 99999) ?? 0, l: num(c.l, 0, 99999) ?? 0 }; });
    const sd = obj(d.srsDay); b.srsDay = { d: dateStr(sd.d) ? sd.d.slice(0, 10) : '', n: num(sd.n, 0, 9999) ?? 0 };
    const sc = obj(d.srsCfg); b.srsCfg = { n: [5, 10, 20, 30].includes(sc.n) ? sc.n : 10, dir: sc.dir === 'rj' ? 'rj' : 'jr' };
    b.createdAt = dateStr(d.createdAt) || b.createdAt; b.updatedAt = dateStr(d.updatedAt);
    return b;
  }
  let mem = blank(), ok = true, hook = null;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) mem = sanitize(JSON.parse(raw));
  } catch (e) { ok = false; }
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  function save() { mem.updatedAt = new Date().toISOString(); try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { ok = false; } if (hook) try { hook(); } catch (e) { } }
  function studied() { if (!mem.days[today()]) { mem.days[today()] = true; } }
  return {
    get: () => mem, available: () => ok, today,
    set(k, v) { mem[k] = v; save(); },
    setting(k, v) { mem.settings[k] = v; save(); },
    lesson(id) { return mem.lessons[id] || null; },
    touchLesson(id) { mem.last = id; studied(); if (!mem.lessons[id]) mem.lessons[id] = { status: 'prog', at: Date.now() }; save(); },
    finishLesson(id, score) { const p = mem.lessons[id]; const best = p && p.score != null && score != null ? Math.max(p.score, score) : (score ?? (p && p.score) ?? null); mem.lessons[id] = { status: 'done', score: best, at: Date.now() }; studied(); save(); },
    resetLesson(id) { delete mem.lessons[id]; save(); },
    check(key, i) { return !!(mem.checks[key] && mem.checks[key][i]); },
    toggleCheck(key, i, val) { (mem.checks[key] = mem.checks[key] || {})[i] = val; save(); },
    evalScore(id) { return mem.evals[id] ?? null; },
    setEval(id, s) { mem.evals[id] = Math.max(mem.evals[id] ?? 0, s); studied(); save(); },
    addExam(r) { mem.exams.unshift(r); mem.exams = mem.exams.slice(0, 50); studied(); save(); },
    note(id) { return (mem.notes[id] && mem.notes[id].text) || ''; },
    setNote(id, text) { if (text.trim()) mem.notes[id] = { text, at: new Date().toISOString() }; else delete mem.notes[id]; save(); },
    markStudy() { studied(); save(); },
    /* Kartu Huruf (pengulangan berjarak) */
    dayNo() { const [y, m, d] = today().split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); },
    srsCard(id) { return mem.srs[id] || null; },
    srsSet(id, c) { if (c) mem.srs[id] = c; else delete mem.srs[id]; studied(); save(); },
    srsNewToday() { return mem.srsDay.d === today() ? mem.srsDay.n : 0; },
    srsAddNew() { if (mem.srsDay.d !== today()) mem.srsDay = { d: today(), n: 0 }; mem.srsDay.n++; save(); },
    srsCfg(k, v) { if (k) { mem.srsCfg[k] = v; save(); } return mem.srsCfg; },
    srsReset(prefix) { Object.keys(mem.srs).forEach(k => { if (k.startsWith(prefix)) delete mem.srs[k]; }); save(); },
    exportText() { return JSON.stringify({ app: 'NICHIYOUBI', exportedAt: new Date().toISOString(), data: mem }, null, 1); },
    importText(txt) {
      if (typeof txt !== 'string' || txt.length > MAX_IMPORT) throw new Error('File terlalu besar (maks. 1 MB)');
      const o = JSON.parse(txt);
      const d = o && o.app === 'NICHIYOUBI' ? o.data : o;
      if (!d || typeof d !== 'object' || typeof d.lessons !== 'object') throw new Error('Format tidak dikenal');
      mem = sanitize(d); save();
    },
    replace(d) { if (!d || typeof d !== 'object') return; mem = sanitize(d); save(); },
    sanitize,
    onSave(fn) { hook = fn; },
    reset() { mem = blank(); save(); }
  };
})();
