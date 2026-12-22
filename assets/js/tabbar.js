/* Tampilan HP: halaman tidak lagi menggulir jendela browser, tapi menggulir kotak .shell.
   Bilah menu bawah berada di luar kotak itu, jadi Safari iPhone tidak pernah memindahkannya
   saat bilah alamat mengecil (bug iOS 26 yang membuat bilah melayang dan berkedip).
   pageY() / pageTo() dipakai semua kode yang dulu memakai scrollY / scrollTo(0, y).
   Di layar lebar (laptop) .shell tidak menggulir, jadi keduanya tetap memakai jendela. */
(function () {
  const box = () => { const s = document.querySelector('.shell'); return s && getComputedStyle(s).overflowY === 'auto' ? s : null; };
  window.pageY = () => { const s = box(); return s ? s.scrollTop : window.scrollY; };
  window.pageTo = (x, y) => { const s = box(); if (s) s.scrollTop = y; else window.scrollTo(x, y); };

  /* Bilah disembunyikan saat layar diperbesar (cubit) atau keyboard terbuka, agar tidak menutupi isian.
     Tidak ada lagi penggeseran posisi saat menggulir. */
  const vv = window.visualViewport;
  if (!vv) return;
  const typing = () => { const a = document.activeElement; return !!a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable) && !/^(checkbox|radio|button|submit|range|file)$/i.test(a.type || ''); };
  let raf = 0;
  function fit() {
    raf = 0;
    const b = document.getElementById('tabbar');
    if (!b) return;
    b.classList.toggle('tb-off', vv.scale > 1.02 || (typing() && vv.height < window.innerHeight * 0.8));
  }
  const ask = () => { if (!raf) raf = requestAnimationFrame(fit); };
  vv.addEventListener('resize', ask);
  document.addEventListener('focusin', ask);
  document.addEventListener('focusout', () => { ask(); setTimeout(ask, 350); });
})();
