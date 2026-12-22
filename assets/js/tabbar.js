/* Bilah menu bawah (HP): jaga agar selalu menempel di bawah layar.
   Safari iPhone (iOS 26) kadang salah menaruh elemen position:fixed bottom:0
   setelah bilah alamat mengecil atau keyboard ditutup, sehingga bilah menu
   melayang di tengah daftar. Di sini posisinya dibandingkan dengan layar yang
   benar-benar terlihat (visualViewport) lalu digeser seperlunya.
   Browser yang normal: selisihnya 0, jadi tidak ada yang berubah.
   - Saat diperbesar (cubit layar): bilah disembunyikan, muncul lagi saat normal.
   - Saat keyboard terbuka: bilah disembunyikan agar tidak menutupi kolom isian. */
(function () {
  const vv = window.visualViewport;
  if (!vv) return;
  let shift = 0, raf = 0;
  const bar = () => document.getElementById('tabbar');
  const typing = () => { const a = document.activeElement; return !!a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable) && !/^(checkbox|radio|button|submit|range|file)$/i.test(a.type || ''); };
  function fit() {
    raf = 0;
    const b = bar();
    if (!b || getComputedStyle(b).display === 'none') return;
    const zoomed = vv.scale > 1.02;
    const kb = typing() && vv.height < window.innerHeight * 0.8;
    b.classList.toggle('tb-off', zoomed || kb);
    if (zoomed || kb) { if (shift) { shift = 0; b.style.transform = ''; } return; }
    /* bawah layar yang terlihat vs bawah bilah tanpa geseran */
    const want = vv.offsetTop + vv.height;
    const now = b.getBoundingClientRect().bottom - shift;
    let d = Math.round(want - now);
    if (!isFinite(d) || Math.abs(d) < 2 || Math.abs(d) > window.innerHeight) d = 0;
    if (d !== shift) { shift = d; b.style.transform = d ? `translate3d(0,${d}px,0)` : ''; }
  }
  const ask = () => { if (!raf) raf = requestAnimationFrame(fit); };
  vv.addEventListener('resize', ask);
  vv.addEventListener('scroll', ask);
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  addEventListener('orientationchange', () => setTimeout(ask, 300));
  addEventListener('pageshow', ask);
  addEventListener('hashchange', () => setTimeout(ask, 50));
  document.addEventListener('focusin', ask);
  document.addEventListener('focusout', () => { ask(); setTimeout(ask, 350); });
  /* setelah gulir berhenti, cek sekali lagi (bilah alamat selesai beranimasi) */
  let t = 0; addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(ask, 180); }, { passive: true });
  ask();
})();
