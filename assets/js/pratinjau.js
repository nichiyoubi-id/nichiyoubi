/* hanya cabang pratinjau: modul JSON yang ditempel tampil lewat aplikasi asli, tidak disimpan atau dikirim */
document.getElementById('pvisi').addEventListener('input', e => {
  try { const m = JSON.parse(e.target.value); e.target.value = ''; N.D.mods[m.id] = Object.assign({}, N.D.mods[m.id], m, { premium: true, locked: false }); JR.learnModule(N.D.mods[m.id]); const h = '#mod-' + m.id; if (location.hash === h) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = h; } catch (_) { }
});
