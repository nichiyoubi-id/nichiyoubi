/* hanya cabang pratinjau: buka pratinjau.html?uji untuk menguji 300 paket Exam Center secara otomatis */
if (/uji/.test(location.search)) window.addEventListener('load', async () => {
  const bank = (await (await fetch('data/bank.json')).json()).questions;
  const box = document.createElement('div'); document.body.appendChild(box);
  const r = { paket: 0, soal: 0, kembar: 0, berubah: 0, teksSalah: 0, warnaSalah: 0, akhirSalah: 0, ujianAdaMaskot: 0, miyaDulu: 0, chibiDulu: 0, materiSalah: 0 };
  const who = el => el.classList.contains('mkr-miya') ? 'miya' : 'chibi';
  const MI = /Sugoi|Ii ne|Yatta|Daijoubu|Omedetou|Ganbatte/;
  const cek = el => { const w = who(el), art = el.querySelector('img').src.includes('miya') ? 'miya' : 'chibi'; if (art !== w || MI.test(el.querySelector('.mkr-t').textContent) !== (w === 'miya')) r.teksSalah++; return w; };
  const pick = () => N.shuffle(bank).slice(0, 10);
  const click = b => Engine.handle(b);
  Engine.start(box, pick(), { regen: pick, turns: true });
  for (let p = 0; p < 300; p++) {
    r.paket++; const seen = {};
    for (const i of N.shuffle([...Array(10).keys()])) {
      const q = box.querySelector(`.q[data-q="${i}"]`), o = q.querySelectorAll('.opts button');
      if (o.length) click(o[Math.floor(Math.random() * o.length)]);
      else { N.shuffle([...q.querySelectorAll('.pool .tile')]).forEach(click); click(q.querySelector('[data-act="checkorder"]')); }
      const m = q.querySelector('.mkr'); seen[i] = cek(m); r.soal++;
      const good = q.querySelector('.opts') ? !q.querySelector('.opts .no') : q.querySelector('.ordans').classList.contains('ok');
      if (m.classList.contains('ok') !== good) r.warnaSalah++;
    }
    for (let i = 0; i < 10; i++) { if (who(box.querySelector(`.q[data-q="${i}"] .mkr`)) !== seen[i]) r.berubah++; if (i && seen[i] === seen[i - 1]) r.kembar++; }
    if (cek(box.querySelector('.qzend .mkr')) === seen[9]) r.akhirSalah++;
    r[seen[0] + 'Dulu']++;
    click(box.querySelector('[data-act="retry"]'));
  }
  Engine.start(box, pick(), { mode: 'exam' }); const s = box.querySelector('[data-act="submit"]'); s.dataset.sure = 1; click(s); r.ujianAdaMaskot = box.querySelectorAll('.mkr').length;
  for (let p = 0; p < 30; p++) { const qs = pick(); Engine.start(box, qs, { step: true }); for (let i = 0; i < 10; i++) { const q = box.querySelector(`.q[data-q="${i}"]`), o = q.querySelector('.opts button'); if (o) click(o); else { q.querySelectorAll('.pool .tile').forEach(click); click(q.querySelector('[data-act="checkorder"]')); } const a = box.querySelector(`.mkq-after[data-q="${i}"]`); if (who(a.querySelector('.mkr')) !== MK.forQ(qs[i])) r.materiSalah++; click(a.querySelector('button')); } }
  const h = document.createElement('h1'); h.textContent = 'HASIL UJI ' + JSON.stringify(r); document.body.innerHTML = ''; document.body.appendChild(h);
});
/* pratinjau.html?isi : satu paket soal pilihan ganda N5 yang sudah dijawab (soal ke-3 salah) */
if (/isi/.test(location.search)) window.addEventListener('load', () => setTimeout(() => {
  document.querySelector('[data-act="bank"]').click();
  document.querySelectorAll('#bankq .q').forEach((q, i) => { const o = q.querySelectorAll('.opts button'); if (!o.length) { q.querySelectorAll('.pool .tile').forEach(b => b.click()); q.querySelector('[data-act="checkorder"]').click(); } else o[0].click(); });
}, 1500));
