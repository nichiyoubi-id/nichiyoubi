/* NICHIYOUBI — mesin latihan: pilihan ganda, membaca kanji, melengkapi, susun kalimat, percakapan.
   Mode 'learn' = umpan balik langsung; mode 'exam' = dinilai saat dikumpulkan. */
window.Engine = (function () {
  const { esc, shuffle, ic, $, toast, say, rb } = N;
  const TYPE = { mc: 'Pilihan ganda', kanji: 'Membaca kanji', fill: 'Melengkapi', order: 'Susun kalimat', dialog: 'Percakapan' };
  let Q = null;

  /* Romaji otomatis (Level 2): q.rr = true. Soal yang menguji cara baca tidak diberi romaji
     di pertanyaan (noR) atau di pilihan (noRo); cara bacanya tetap muncul di pembahasan. */
  const KANA_ONLY = s => /^[\u3041-\u30ff\u3005\u4e00-\u9fffー〜～・＿ 　。、？！]+$/.test(String(s));
  function rrFlags(x, t) {
    if (!x.rr || !window.JR) return { rr: false };
    const q = String(x.q || '');
    const oneKana = (x.opts || []).length && (x.opts || []).every(o => /^[\u3041-\u30ff]$/.test(o));
    const noR = x.noR != null ? x.noR : (t === 'kanji' || /dibaca|cara (mem)?baca|membaca|bacaan|bunyi apa|romaji/i.test(q));
    const noRo = x.noRo != null ? x.noRo : ((/untuk\s*(bunyi|[“"'‘「])|yang benar untuk|ditulis|tulisan|huruf .* untuk|lengkapi/i.test(q) || /[“"‘][a-z]+[”"’]/i.test(q)) && (x.opts || []).every(KANA_ONLY));
    return { rr: true, noR, noRo };
  }
  const TQ = (q, s) => rb(q.rr && !q.noR ? JR.annotate(s, { below: true }) : esc(s));
  const TO = (q, s) => rb(q.rr && !q.noRo ? JR.stack(s, /[＿_]/.test(q.q || '') || /partikel/i.test(q.q || '')) : esc(s));
  function norm(x) {
    const t = x.t || 'mc';
    x = Object.assign({}, x, rrFlags(x, t));
    if (t === 'order') { const perm = shuffle(x.tiles.map((_, i) => i)); if (perm.every((v, i) => v === i) && perm.length > 1) perm.reverse(); return Object.assign({}, x, { t, perm }); }
    const order = shuffle(x.opts.map((_, i) => i));
    return Object.assign({}, x, { t, opts: order.map(i => x.opts[i]), a: order.indexOf(x.a) });
  }
  const ok = (q, ans) => q.t === 'order' ? Array.isArray(ans) && ans.length === q.tiles.length && ans.every((v, i) => v === i) : ans === q.a;

  function qHTML(q, i) {
    const head = `<div class="qh"><span class="chip">${TYPE[q.t]}</span><span class="tiny">${i + 1} / ${Q.qs.length}</span></div>`;
    let body = '';
    if (q.t === 'dialog') body += `<div class="dlg"><button type="button" class="btn ghost sm" data-act="playdlg" data-q="${i}">${ic('sound', 16)}Putar percakapan</button><details><summary class="tiny">Lihat teks</summary>${q.lines.map(([s, l]) => `<p class="jp"><b>${esc(s)}</b>：${TQ(q, l)}</p>`).join('')}</details></div>`;
    const qt = q.t === 'fill' ? TQ(q, q.q).replace(/＿+/, '<span class="blank">＿＿</span>') : TQ(q, q.q);
    body += `<div class="qt jp">${qt}</div>`;
    if (q.t === 'order') body += `<div class="ordans" data-q="${i}" aria-label="Jawabanmu"><span class="tiny ph">Ketuk potongan di bawah sesuai urutan</span></div><div class="pool" data-q="${i}">${q.perm.map(k => `<button type="button" class="tile jp" data-act="tile" data-q="${i}" data-k="${k}">${TO(q, q.tiles[k])}</button>`).join('')}</div><div class="row" style="margin-top:8px"><button type="button" class="btn ghost sm" data-act="resetorder" data-q="${i}">Ulang</button>${Q.mode === 'learn' ? `<button type="button" class="btn sm" data-act="checkorder" data-q="${i}">Cek jawaban</button>` : ''}</div>`;
    else body += `<div class="opts">${q.opts.map((o, j) => `<button type="button" class="jp" data-act="ans" data-q="${i}" data-o="${j}">${Q.step ? `<span class="mkq-l" aria-hidden="true">${'ABCDEF'[j]}</span><span class="mkq-o">${TO(q, o)}</span>` : TO(q, o)}</button>`).join('')}</div>`;
    return `<div class="q" data-q="${i}" ${Q.step && i !== Q.cur ? 'hidden' : ''}>${head}${body}<div class="why" hidden></div></div>`;
  }
  /* mode bertahap (latihan di materi): satu soal per layar, kepala latihan dengan progres, tombol Soal berikutnya */
  function stepHead() {
    const n = Q.qs.length, k = Math.min(Q.cur + 1, n), done = Object.keys(Q.done).length;
    return `<div class="mkq-head"><div class="mkq-row"><span class="mkq-jp"><span class="jp">練習</span><small>れんしゅう${Q.qs.some(q => q.np) ? '' : ' · renshuu'}</small></span><span class="mkq-n">Soal ${k}/${n}</span></div>${Q.title ? `<div class="mkq-title">Latihan ${esc(Q.title)}</div>` : ''}<div class="mkq-bar"><i style="width:${Math.round(done / n * 100)}%"></i></div></div>`;
  }
  function drawHead() { const h = Q.box.querySelector('.mkq-head'); if (h) h.outerHTML = stepHead(); }
  function render() {
    Q.box.innerHTML = (Q.step ? stepHead() : '') + Q.qs.map(qHTML).join('') + `<div class="qzend">${Q.mode === 'exam' ? '<button class="btn pri" data-act="submit">Kumpulkan jawaban</button>' : ''}</div>`;
  }
  /* opts.turns: Miya dan Chibi bergiliran per soal; panel hasil memakai giliran sesudah soal terakhir */
  const whoAt = i => Q.turns ? MK.turn(Q.first, i) : '';
  function showWhy(i) {
    const q = Q.qs[i], box = Q.box.querySelector(`.q[data-q="${i}"]`), ans = Q.ans[i], good = ok(q, ans);
    if (q.t === 'order') { box.querySelectorAll('button').forEach(b => b.disabled = true); box.querySelector('.ordans').classList.add(good ? 'ok' : 'no'); }
    else box.querySelectorAll('.opts button').forEach((b, j) => { b.disabled = true; b.classList.remove('sel'); if (j === q.a) b.classList.add('ok'); else if (j === ans) b.classList.add('no'); });
    const d = box.querySelector('details'); if (d) d.open = true;
    const w = box.querySelector('.why'); w.hidden = false;
    const pre = (good ? '✓ Benar. ' : ans == null || (Array.isArray(ans) && !ans.length) ? 'Tidak dijawab. ' : '✗ Kurang tepat. ') + (q.t === 'order' ? 'Jawaban: ' : '');
    w.innerHTML = esc(pre) + rb(q.rr ? JR.annotate(q.why || '', { below: true }) : esc(q.why || ''));
    /* reaksi maskot hanya di mode belajar (umpan balik langsung), bukan saat ujian dikumpulkan */
    if (Q.mode !== 'exam' && window.MK) {
      Q.combo = good ? (Q.combo || 0) + 1 : 0; Q.nr = (Q.nr || 0) + 1; if (good) Q.xp = (Q.xp || 0) + 10;
      /* di panel reaksi romaji ditulis dalam kurung di belakang kalimat Jepang supaya gelembungnya rapi */
      const inl = t => rb(q.rr ? JR.annotate(t || '') : esc(t || ''));
      const whyH = inl(q.why);
      const ansH = q.t === 'order' ? inl(q.tiles.join('')) : inl(q.opts[q.a]);
      w.hidden = true;
      if (Q.step) {
        const last = i === Q.qs.length - 1;
        box.insertAdjacentHTML('afterend', `<div class="mkq-after" data-q="${i}">${MK.react(q, good, Q.combo, Q.nr, whyH, ansH, whoAt(i))}<button type="button" class="mkq-next" data-act="qnext" data-q="${i}">${last ? 'Lihat hasil' : 'Soal berikutnya'} <span aria-hidden="true">→</span></button></div>`);
      } else w.insertAdjacentHTML('beforebegin', MK.react(q, good, Q.combo, Q.nr, whyH, ansH, whoAt(i)));
    }
    Q.done[i] = true;
    if (Q.step) drawHead();
  }
  function finish() {
    if (Q.over) return; Q.over = true;
    if (Q.timer) clearInterval(Q.timer);
    if (Q.mode === 'exam') Q.qs.forEach((_, i) => { if (!Q.done[i]) showWhy(i); });
    if (Q.step) Q.box.querySelectorAll('.q, .mkq-after').forEach(el => { el.hidden = true; });
    const score = Math.round(Q.qs.filter((q, i) => ok(q, Q.ans[i])).length / Q.qs.length * 100);
    const pass = score >= (Q.pass ?? 70);
    const passTxt = Q.pass != null && Q.pass !== 70 ? Q.pass : 70;
    const passMsg = Q.passLabel ? (pass ? `Lulus: ${Q.passLabel}.` : `Belum lulus: perlu ${Q.passLabel}. Ulangi materi lalu coba lagi.`) : (pass ? `Lulus ambang ${passTxt}%.` : `Belum mencapai ${passTxt}%. Ulangi materi lalu coba lagi.`);
    const msg = Q.onDone ? Q.onDone(score, pass, Math.round((Date.now() - Q.t0) / 1000), Q.qs.map((q, i) => ({ topic: q.topic, ok: ok(q, Q.ans[i]) }))) : '';
    Q.box.querySelector('.qzend').innerHTML = `${window.MK && Q.mode !== 'exam' ? MK.done(Q.qs, pass, Q.xp || 0, whoAt(Q.qs.length)) : ''}<div class="card result"><div class="score">${score}%</div><p>${passMsg} ${msg || ''}</p><div class="row"><button class="btn" data-act="retry">${ic('play', 16)}Ulangi dengan soal diacak</button>${Q.next ? `<a class="btn pri" href="${Q.next}">Lanjut ${ic('arrow', 16)}</a>` : ''}</div></div>`;
  }
  function start(box, raw, opts = {}) {
    stop();
    const qs = raw.map(norm);
    Q = Object.assign({ box, raw, qs, ans: {}, done: {}, mode: 'learn', t0: Date.now(), over: false, cur: 0, first: Math.random() < .5 ? 'miya' : 'chibi' }, opts);
    if (Q.mode === 'exam') Q.step = false;
    box.classList.toggle('mkq', !!Q.step);
    if (!qs.length) { box.innerHTML = '<div class="empty">Belum ada soal untuk pilihan ini.</div>'; return; }
    render();
    if (Q.limit) {
      const end = Date.now() + Q.limit * 1000;
      const tick = () => { const s = Math.max(0, Math.round((end - Date.now()) / 1000)); const el = $('#timer'); if (el) el.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; if (s <= 0 && !Q.over) { toast('Waktu habis'); finish(); } };
      tick(); Q.timer = setInterval(tick, 1000);
    }
  }
  function stop() { if (Q && Q.timer) clearInterval(Q.timer); Q = null; }
  function drawOrder(i) {
    const q = Q.qs[i], ans = Q.ans[i] || [];
    const a = Q.box.querySelector(`.ordans[data-q="${i}"]`);
    a.innerHTML = ans.length ? ans.map((k, n) => `<button type="button" class="tile jp on" data-act="untile" data-q="${i}" data-n="${n}">${TO(q, q.tiles[k])}</button>`).join('') : '<span class="tiny ph">Ketuk potongan di bawah sesuai urutan</span>';
    Q.box.querySelectorAll(`.pool[data-q="${i}"] .tile`).forEach(b => b.hidden = ans.includes(+b.dataset.k));
  }
  function allDone() { return Q.qs.every((_, i) => Q.done[i]); }
  /* dipanggil dari delegasi klik di app.js; mengembalikan true jika ditangani */
  function handle(b) {
    if (!Q) return false;
    const a = b.dataset.act, i = +b.dataset.q, q = Q.qs[i];
    if (a === 'retry') { start(Q.box, Q.regen ? Q.regen() : Q.raw, { mode: Q.mode, limit: Q.limit, onDone: Q.onDone, next: Q.next, regen: Q.regen, pass: Q.pass, passLabel: Q.passLabel, step: Q.step, title: Q.title, turns: Q.turns }); Q.box.scrollIntoView({ behavior: 'smooth', block: 'start' }); return true; }
    if (Q.over && a !== 'playdlg') return a === 'ans' || a === 'tile' || a === 'untile' || a === 'submit';
    if (a === 'playdlg') { say(q.lines.map(l => l[1])); return true; }
    if (a === 'ans') {
      if (Q.done[i]) return true;
      Q.ans[i] = +b.dataset.o;
      if (Q.mode === 'exam') b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === b));
      else { showWhy(i); if (allDone() && !Q.step) finish(); }
      return true;
    }
    if (a === 'tile') { if (Q.done[i]) return true; (Q.ans[i] = Q.ans[i] || []).push(+b.dataset.k); drawOrder(i); return true; }
    if (a === 'untile') { if (Q.done[i]) return true; Q.ans[i].splice(+b.dataset.n, 1); drawOrder(i); return true; }
    if (a === 'resetorder') { if (Q.done[i]) return true; Q.ans[i] = []; drawOrder(i); return true; }
    if (a === 'checkorder') { if ((Q.ans[i] || []).length < q.tiles.length) { toast('Susun semua potongan dulu'); return true; } showWhy(i); if (allDone() && !Q.step) finish(); return true; }
    if (a === 'qnext') {
      if (i >= Q.qs.length - 1) { finish(); Q.box.scrollIntoView({ behavior: 'smooth', block: 'start' }); return true; }
      Q.box.querySelectorAll(`.q[data-q="${i}"], .mkq-after[data-q="${i}"]`).forEach(el => { el.hidden = true; });
      Q.cur = i + 1; const nq = Q.box.querySelector(`.q[data-q="${Q.cur}"]`); if (nq) nq.hidden = false;
      drawHead(); Q.box.scrollIntoView({ behavior: 'smooth', block: 'start' }); return true;
    }
    if (a === 'submit') {
      const left = Q.qs.filter((qq, k) => qq.t === 'order' ? (Q.ans[k] || []).length < qq.tiles.length : Q.ans[k] == null).length;
      if (left && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = `${left} soal belum dijawab — ketuk lagi untuk mengumpulkan`; return true; }
      finish(); return true;
    }
    return false;
  }
  const active = () => !!Q;
  /* sedang dikerjakan: ujian yang belum dikumpulkan, atau latihan yang sudah mulai dijawab (dipakai update.js) */
  const busy = () => !!Q && !Q.over && !!Q.qs.length && (Q.mode === 'exam' || Object.keys(Q.ans).length > 0);
  return { start, stop, handle, active, busy, TYPE };
})();
