/* Bilah menu bawah di HP.
   Safari iPhone (iOS 26) salah menaruh elemen fixed di bawah layar saat bilah alamat mengecil
   (bilah menu melayang). Jadi bilah menu turun dan hilang saat halaman digulir ke bawah,
   dan muncul lagi saat digulir ke atas, di puncak halaman, atau saat pindah halaman.
   Setelah turun, bilah diberi display:none agar Safari tidak lagi menghitungnya.
   Bilah juga disembunyikan saat layar diperbesar (cubit) atau keyboard terbuka.
   pageY() / pageTo() dipakai kode lain untuk posisi gulir halaman. */
(function () {
  window.pageY = () => window.scrollY;
  window.pageTo = (x, y) => window.scrollTo(x, y);

  const bar = () => document.getElementById('tabbar');
  const mobile = matchMedia('(max-width:860px)');
  let lastY = window.scrollY;

  function show() {
    const b = bar(); if (!b) return;
    if (b.classList.contains('tb-gone')) { b.classList.remove('tb-gone'); void b.offsetWidth; }
    b.classList.remove('tb-hide');
  }
  function hide() {
    const b = bar(); if (!b || b.classList.contains('tb-hide')) return;
    if (document.getElementById('side')?.classList.contains('open')) return;
    b.classList.add('tb-hide');
  }
  document.addEventListener('transitionend', e => {
    const b = bar();
    if (e.target === b && e.propertyName === 'transform' && b.classList.contains('tb-hide')) b.classList.add('tb-gone');
  });
  addEventListener('scroll', () => {
    if (!mobile.matches) return;
    const y = window.scrollY;
    if (y <= 40) { show(); lastY = y; return; }
    if (Math.abs(y - lastY) < 8) return;
    if (y > lastY) hide(); else show();
    lastY = y;
  }, { passive: true });
  addEventListener('hashchange', () => { lastY = 0; show(); });
  mobile.addEventListener('change', () => { const b = bar(); if (b) b.classList.remove('tb-hide', 'tb-gone'); });

  const vv = window.visualViewport;
  if (!vv) return;
  const typing = () => { const a = document.activeElement; return !!a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable) && !/^(checkbox|radio|button|submit|range|file)$/i.test(a.type || ''); };
  let raf = 0;
  function fit() {
    raf = 0;
    const b = bar(); if (!b) return;
    b.classList.toggle('tb-off', vv.scale > 1.02 || (typing() && vv.height < window.innerHeight * 0.8));
  }
  const ask = () => { if (!raf) raf = requestAnimationFrame(fit); };
  vv.addEventListener('resize', ask);
  document.addEventListener('focusin', ask);
  document.addEventListener('focusout', () => { ask(); setTimeout(ask, 350); });
})();
