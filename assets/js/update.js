/* Pemberitahuan versi baru + nomor versi di Menu.
   - Nomor versi hanya berasal dari CACHE di sw.js. Jangan menulisnya lagi di tempat lain.
   - Versi baru diunduh diam-diam oleh sw.js dan langsung aktif, tetapi halaman yang sedang terbuka tetap memakai kode lama
     sampai pengguna menekan "Perbarui". Membuka aplikasi dari awal selalu memakai versi baru, walaupun pesannya diabaikan.
   - Kembali ke aplikasi setelah ditinggal lama (AWAY): versi baru dipasang sendiri, kecuali sedang latihan atau mengisi formulir.
   - Saat latihan sedang dikerjakan pesannya menunggu sampai selesai.
   Berkas ini berdiri sendiri: pembaruan tetap jalan walaupun app.js bermasalah. */
window.UPD = (function () {
  const $ = s => document.querySelector(s);
  const AWAY = 30 * 60000, EVERY = 30 * 60000, GAP = 60000;
  const VKEY = 'ncy_ver', YKEY = 'ncy_upd';
  const ok = 'serviceWorker' in navigator && location.protocol === 'https:' && window.top === window.self;
  const sw = ok ? navigator.serviceWorker : null;
  const ctl0 = sw && sw.controller;
  const mem = {
    get: (k, s) => { try { return (s || localStorage).getItem(k); } catch (_) { return null; } },
    set: (k, v, s) => { try { (s || localStorage).setItem(k, v); } catch (_) { } },
    del: (k, s) => { try { (s || localStorage).removeItem(k); } catch (_) { } }
  };
  let reg = null, ver = '', ready = false, later = false, started = false, going = false, last = 0, hiddenAt = 0, note = '';

  /* ---------- nomor versi ---------- */
  const clean = c => String(c || '').replace(/^nichiyoubi-v/, '');
  /* versi di server, dibaca dari berkas sw.js */
  const server = () => fetch('sw.js', { cache: 'no-store' }).then(r => r.ok ? r.text() : '').then(t => clean((t.match(/const CACHE = '([^']+)'/) || [])[1]));
  /* versi yang sedang dipakai halaman ini, ditanyakan ke service worker yang menyajikannya */
  const ask = w => new Promise(res => {
    const ch = new MessageChannel(), t = setTimeout(() => res(''), 4000);
    ch.port1.onmessage = e => { clearTimeout(t); res(clean(e.data)); };
    try { w.postMessage({ type: 'versi' }, [ch.port2]); } catch (_) { clearTimeout(t); res(''); }
  });
  const known = (ctl0 ? ask(ctl0).then(v => v || mem.get(VKEY)) : Promise.resolve('')).then(v => v || server()).catch(() => '').then(v => { ver = v; paint(); return v; });

  function paint() {
    if (ver) document.querySelectorAll('[data-ver]').forEach(el => { el.textContent = ver; });
    const b = $('#sideVer'); if (!b) return;
    b.hidden = !ver && !ready;
    const info = b.querySelector('.sv-i'), btn = b.querySelector('button');
    info.textContent = ready ? 'Versi baru siap dipasang' : note;
    info.hidden = !info.textContent;
    btn.textContent = ready ? 'Perbarui' : 'Cek pembaruan';
    btn.hidden = !ok;
    btn.classList.toggle('on', ready);
  }

  /* ---------- pesan "Versi baru tersedia" ---------- */
  const practising = () => !!(window.Engine && Engine.busy && Engine.busy())
    || !!$('#mockT') || (location.hash === '#im-gabungan' && !!$('#view .chip.done'));
  const filling = () => [...document.querySelectorAll('#view input:not([type=checkbox]):not([type=radio]):not([type=file]),#view textarea')].some(el => el.value !== el.defaultValue);
  function draw() {
    let el = $('#upd');
    const show = ready && !later && !going && !practising();
    if (!el) {
      if (!show) return;
      el = document.createElement('section');
      el.id = 'upd'; el.className = 'upd'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
      el.innerHTML = '<div class="upd-t"><b>Versi baru tersedia</b><span>Perbarui untuk memakai NichiYoubi yang terbaru. Progresmu tetap tersimpan.</span></div><div class="upd-b"><button type="button" class="btn ghost sm" data-upd="later">Nanti</button><button type="button" class="btn sm upd-go" data-upd="go">Perbarui</button></div>';
      document.body.appendChild(el);
    }
    el.hidden = !show;
    document.body.classList.toggle('has-upd', show);
  }
  function found() { if (ready) return; ready = true; note = ''; paint(); draw(); }
  function apply() {
    if (going) return; going = true;
    mem.set(YKEY, JSON.stringify({ h: location.hash, y: Math.round(window.scrollY) }), sessionStorage);
    location.reload();
  }

  /* ---------- cek versi baru ---------- */
  const changed = () => !!(ctl0 && sw.controller && sw.controller !== ctl0);
  function check() {
    if (changed()) found();
    if (reg && Date.now() - last > GAP) { last = Date.now(); reg.update().catch(() => { }); }
  }
  function back() {
    const away = hiddenAt ? Date.now() - hiddenAt : 0; hiddenAt = 0;
    check();
    if (away < AWAY) return;
    later = false;
    if (ready && !practising() && !filling()) apply(); else draw();
  }
  async function manual() {
    if (ready) return apply();
    note = 'Sedang mengecek…'; paint();
    try {
      const v = await server();
      if (!v) throw 0;
      if (reg) await reg.update();
      if (ready) return;
      const w = reg && (reg.installing || reg.waiting);
      if (!w && v === ver) note = 'Sudah versi terbaru';
      else {
        note = 'Mengunduh versi baru…';
        if (w) w.addEventListener('statechange', () => { if (w.state === 'redundant' && !ready) { note = 'Belum berhasil diunduh. Coba lagi nanti.'; paint(); } });
      }
    } catch (_) { note = 'Tidak bisa mengecek. Periksa koneksi internetmu.'; }
    paint();
  }

  /* dipanggil app.js setelah halaman pertama tampil; kalau app.js bermasalah, jalan sendiri setelah 10 detik */
  function start() {
    if (started) return; started = true;
    known.then(v => {
      if (!v) return;
      const old = mem.get(VKEY); mem.set(VKEY, v);
      /* tanpa catatan versi lama tetapi sudah dilayani service worker = pengguna lama yang baru pindah ke versi ini */
      if ((old ? old !== v : !!ctl0) && window.N && N.toast) N.toast('NichiYoubi sudah diperbarui ke versi ' + v);
    });
    let pos = null; try { pos = JSON.parse(mem.get(YKEY, sessionStorage) || 'null'); } catch (_) { } mem.del(YKEY, sessionStorage);
    if (pos && pos.y > 0 && pos.h === location.hash) {
      /* kembali ke posisi baca semula; berhenti begitu pengguna menyentuh layar atau pindah halaman */
      let n = 0; const stop = () => { clearInterval(t); }, t = setInterval(() => {
        if (++n > 40 || location.hash !== pos.h) return stop();
        if (document.documentElement.scrollHeight - innerHeight >= pos.y) { scrollTo(0, pos.y); stop(); }
      }, 150);
      ['touchstart', 'wheel', 'keydown'].forEach(k => addEventListener(k, stop, { once: true, passive: true }));
    }
    if (!ok) return;
    sw.register('sw.js', { updateViaCache: 'none' }).then(r => { reg = r; last = Date.now(); r.update().catch(() => { }); }).catch(() => { });
    setInterval(() => { last = 0; check(); }, EVERY);
  }

  if (ok) {
    /* halaman pertama kali dibuka (belum ada service worker) tidak perlu pesan: isinya sudah yang terbaru */
    sw.addEventListener('controllerchange', () => { if (changed()) found(); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') back(); else hiddenAt = hiddenAt || Date.now(); });
    addEventListener('pageshow', check); addEventListener('focus', check);
    setTimeout(start, 10000);
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-upd]'), a = b && b.dataset.upd;
    if (a === 'go') { b.disabled = true; b.textContent = 'Memperbarui…'; apply(); }
    else if (a === 'later') { later = true; draw(); }
    else if (a === 'menu') manual();
    if (ready) setTimeout(draw, 0);
  });
  addEventListener('hashchange', () => { if (ready) setTimeout(draw, 0); });
  paint();
  return { start, version: () => ver };
})();
