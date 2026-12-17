/* Halaman pratinjau saja (tidak dipakai situs): tiga pilihan penanda kotak materi premium, isi contoh dari materi gratis. */
(function () {
  const q = new URLSearchParams(location.search), o = q.get('opsi') || '1', f = q.get('f') || '';
  const { esc, rich, rb } = N; const TB = s => JR.annotate(s, { below: true });
  const P = '私[わたし]は 学生[がくせい]です (Saya pelajar).\nNegatif: 私[わたし]は 学生[がくせい]じゃありません.\nPertanyaan: tambahkan か di akhir — 学生[がくせい]ですか.';
  const P2 = '1) リナさんは 学生[がくせい]ですか.\n  Arti: Apakah Rina pelajar?\n2) いいえ、学生[がくせい]じゃありません.\n  Arti: Bukan, (dia) bukan pelajar.';
  const lbl = { '1': 'Opsi 1 · Garis emas tipis + ★ (diam)', '2': 'Opsi 2 · ' + (f === 'awal' ? 'Saat Bab dibuka: kilau lewat sekali' : 'Sesudah kilau: diam seperti Opsi 1'), '3': 'Opsi 3 · Neon tipis di sudut kanan atas' }[o];
  const card = (h, p) => `<div class="card pm${o}">${o !== '3' ? '<span class="pstar" aria-hidden="true">★</span>' : ''}<div class="row between"><h3>${rb(TB(h))}</h3><span class="chip impl">Materi</span></div><div class="mute jp-mix fmt">${rich(p, TB)}</div></div>`;
  if (f) document.body.classList.add('frame-' + f);
  document.getElementById('view').innerHTML = `<div class="optlbl">${esc(lbl)}</div><header class="phead prem"><div class="crumb">Contoh tampilan</div><h1 style="margin-top:6px">Contoh kotak materi premium</h1><span class="pbadge big">★ Materi Premium · terbuka untukmu</span></header><div class="secs" style="margin-top:14px">${card('A は B です / じゃありません', P)}${card('Contoh kalimat', P2)}</div>`;
})();
