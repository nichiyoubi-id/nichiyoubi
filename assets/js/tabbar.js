/* Bilah menu bawah (HP).
   Halaman menggulir seperti biasa (jendela browser). Jangan mengunci body atau memindahkan guliran
   ke .shell: di iPhone itu membuat halaman bergeser ke atas dan menu samping tertutup lapisan gelap.
   - Gulir ke bawah: bilah sembunyi. Gulir ke atas / di puncak / pindah halaman: muncul lagi.
   - Layar diperbesar (cubit) atau keyboard terbuka: bilah sembunyi agar tidak menutupi isian.
   pageY() / pageTo() dipakai kode lain untuk posisi gulir. */
(function () {
  window.pageY = () => window.scrollY;
  window.pageTo = (x, y) => window.scrollTo(x, y);

  const TOP = 80, STEP = 12;
  const bar = () => document.getElementById('tabbar');
  const show = () => { const b = bar(); if (b) b.classList.remove('tb-hide'); };
  /* dibatasi 0..akhir halaman, supaya pantulan karet iPhone tidak dianggap guliran */
  const pos = () => Math.max(0, Math.min(window.scrollY, document.documentElement.scrollHeight - window.innerHeight));
  let last = 0, raf = 0;
  function onScroll() {
    raf = 0;
    const b = bar(); if (!b) return;
    const y = pos();
    if (y <= TOP) { show(); last = y; return; }
    if (Math.abs(y - last) < STEP) return;
    b.classList.toggle('tb-hide', y > last);
    last = y;
  }
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(onScroll); }, { passive: true });
  const reset = () => { show(); last = pos(); };
  addEventListener('hashchange', () => { reset(); setTimeout(reset, 60); });
  addEventListener('pageshow', reset);

  const vv = window.visualViewport;
  if (!vv) return;
  const typing = () => { const a = document.activeElement; return !!a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable) && !/^(checkbox|radio|button|submit|range|file)$/i.test(a.type || ''); };
  let rv = 0;
  function fit() {
    rv = 0;
    const b = bar(); if (!b) return;
    b.classList.toggle('tb-off', vv.scale > 1.02 || (typing() && vv.height < window.innerHeight * 0.8));
  }
  const ask = () => { if (!rv) rv = requestAnimationFrame(fit); };
  vv.addEventListener('resize', ask);
  document.addEventListener('focusin', ask);
  document.addEventListener('focusout', () => { ask(); setTimeout(ask, 350); });
})();
