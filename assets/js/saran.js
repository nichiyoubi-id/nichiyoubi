/* NichiYoubi — Berikan Saran (#saran) dan kotak masuk admin (#kelola-saran).
   Data di Supabase (tabel suggestions, lihat supabase/migrations/20261223_01_saran.sql).
   Pengunjung hanya bisa mengirim; yang bisa membaca hanya admin (dicek di server).
   Kalau server tidak bisa dihubungi, isi saran ditawarkan lewat WhatsApp admin supaya tidak hilang. */
window.SARAN = (function () {
  const { esc, escUrl, ic, toast, fmtDate } = N;
  const UIx = () => window.UI, A = () => Auth.state, SB = () => Auth.client();
  const KIND = { fitur: 'Ide fitur', materi: 'Permintaan materi', kesalahan: 'Kesalahan isi', tampilan: 'Tampilan / error', lainnya: 'Lainnya' };
  const HINT = {
    fitur: 'Contoh: ingin ada pengingat belajar setiap malam.',
    materi: 'Contoh: tolong tambah latihan percakapan untuk bidang Kaigo.',
    kesalahan: 'Tulis kata atau soal yang salah, dan yang benar menurutmu.',
    tampilan: 'Tulis apa yang kamu tekan, dan apa yang terjadi. Sebutkan juga jenis HP-nya.',
    lainnya: 'Tulis apa saja yang ingin kamu sampaikan.'
  };
  const STAT = { baru: 'Baru', dikerjakan: 'Dikerjakan', selesai: 'Selesai' };
  const MIN = 10, MAX = 1000;
  const F = { kind: 'fitur', message: '', contact: '', page: null, usePage: true, busy: false, err: null, wa: false, sent: false };
  const ADM = { tab: 'baru', key: null, busy: false, err: null, items: [], counts: {}, more: false, del: null };

  const cleanPage = h => { const p = String(h || '').toLowerCase(); return /^[a-z0-9-]{1,64}$/.test(p) && !['saran', 'kelola-saran', 'akun', 'reset'].includes(p) ? p : null; };
  const pageName = p => (UIx().pageName ? UIx().pageName(p) : p);
  /* ingat halaman terakhir sebelum membuka Berikan Saran */
  let cur = null;
  /* dipanggil router di app.js setiap kali halaman digambar */
  function seen(next) {
    if (next === cur) return;
    if (next === 'saran') { const p = cleanPage(cur); if (p) { F.page = p; F.usePage = p !== 'home'; if (p.startsWith('mod-') && !F.message) F.kind = 'kesalahan'; } F.sent = false; F.err = null; F.wa = false; }
    cur = next;
  }

  const waUrl = () => UIx().waAdmin(`Halo admin NichiYoubi, saya punya saran.\nJenis: ${KIND[F.kind]}${F.page && F.usePage ? `\nHalaman: ${pageName(F.page)}` : ''}\n\n${F.message.trim()}`);

  function form() {
    const intro = UIx().head({ jp: 'ご意見箱', kana: 'ごいけんばこ', romaji: 'go-ikenbako', title: 'Berikan Saran', sub: 'Punya ide, butuh materi, atau menemukan yang salah? Tulis di sini. Tidak perlu masuk akun.' });
    if (F.sent) return `${intro}<div class="sec">${MK.say('miya-kimono', 'Terima kasih! Saranmu sudah masuk ke kotak saran NichiYoubi. ありがとうございます。')}</div>
      <div class="card sec row" style="gap:10px;flex-wrap:wrap"><button type="button" class="btn pri" data-sact="again">Kirim saran lain</button><a class="btn" href="#${esc(F.page || 'home')}">Kembali${F.page && F.page !== 'home' ? ' ke halaman tadi' : ' ke Beranda'}</a></div>${UIx().foot()}`;
    const n = F.message.trim().length;
    return `${intro}<form class="card sec sr-form" id="fSaran" novalidate>
      <fieldset class="sr-kinds"><legend>Tentang apa?</legend>${Object.entries(KIND).map(([k, t]) => `<label class="sr-kind"><input type="radio" name="kind" value="${k}" ${F.kind === k ? 'checked' : ''}><span>${t}</span></label>`).join('')}</fieldset>
      <label class="sr-l" for="srMsg">Saranmu</label>
      <textarea class="inp note-in" id="srMsg" name="message" maxlength="${MAX}" rows="6" placeholder="${esc(HINT[F.kind])}" aria-describedby="srCount srErr">${esc(F.message)}</textarea>
      <p class="tiny sr-count" id="srCount">${count(n)}</p>
      ${F.page ? `<label class="sr-page"><input type="checkbox" name="usePage" ${F.usePage ? 'checked' : ''}><span>Sertakan halaman tadi: <b>${esc(pageName(F.page))}</b></span></label>` : ''}
      <label class="sr-l" for="srCon">Kontak <span class="mute">(boleh kosong)</span></label>
      <input class="inp" id="srCon" name="contact" maxlength="120" autocomplete="off" placeholder="WhatsApp atau email, kalau mau dibalas" value="${esc(F.contact)}">
      <div id="srErr" role="alert">${F.err ? `<p class="note red small">${esc(F.err)}${F.wa && waUrl() ? ` <a href="${escUrl(waUrl())}" target="_blank" rel="noopener">Kirim lewat WhatsApp admin</a>` : ''}</p>` : ''}</div>
      <button type="submit" class="btn pri" ${F.busy ? 'disabled' : ''}>${F.busy ? 'Mengirim…' : 'Kirim saran'}</button>
      <p class="tiny mute" style="margin:0">Hanya admin NichiYoubi yang membaca.${A().user ? ' Email akunmu ikut terlihat oleh admin.' : ''} Jangan menulis kata sandi atau data pribadi yang penting.</p>
    </form>${UIx().foot()}`;
  }
  const count = n => n < MIN ? `Minimal ${MIN} huruf` : `${n} dari ${MAX} huruf`;

  async function send() {
    const msg = F.message.trim(), con = F.contact.trim();
    F.err = null; F.wa = false;
    if (msg.length < MIN) F.err = `Tulis saranmu minimal ${MIN} huruf.`;
    else if (con && con.length < 3) F.err = 'Kontaknya terlalu pendek. Lengkapi atau kosongkan.';
    if (F.err) { UIx().rerender(); const t = document.getElementById(msg.length < MIN ? 'srMsg' : 'srCon'); if (t) t.focus(); return; }
    F.busy = true; UIx().rerender();
    let res = null;
    try { const sb = SB(); if (sb) { const r = await sb.rpc('send_suggestion', { p_kind: F.kind, p_message: msg, p_page: F.usePage ? F.page : null, p_contact: con || null, p_vid: UIx().visitorId(), p_device: UIx().visitDevice() }); if (!r.error) res = r.data; } } catch (_) { }
    F.busy = false;
    if (res === 'ok') { F.sent = true; F.message = ''; F.contact = ''; }
    else if (res === 'terlalu_banyak') { F.err = 'Batas saran hari ini sudah tercapai. Coba lagi besok, ya.'; F.wa = true; }
    else if (res === 'tidak_valid') F.err = 'Ada isian yang belum sesuai. Periksa lagi, ya.';
    else { F.err = 'Saran belum terkirim. Periksa internetmu lalu coba lagi. Tulisanmu masih tersimpan di sini.'; F.wa = true; }
    if (location.hash === '#saran') { UIx().rerender(); if (F.sent) window.pageTo(0, 0); }
  }

  /* ---------- kotak masuk admin ---------- */
  async function load(more) {
    ADM.busy = true; ADM.err = null; const tab = ADM.tab;
    let r; try { r = await SB().rpc('admin_suggestions', { p_status: tab, p_before: more && ADM.items.length ? ADM.items[ADM.items.length - 1].id : null }); } catch (e) { r = { error: e }; }
    ADM.busy = false;
    if (tab !== ADM.tab) return load();
    if (r.error) ADM.err = /admin_suggestions|schema cache|does not exist/i.test(r.error.message || '') ? 'Kotak saran belum aktif. Jalankan file supabase/migrations/20261223_01_saran.sql di Supabase dulu.' : (r.error.message || 'Gagal mengambil saran.');
    else { ADM.counts = r.data.counts || {}; ADM.items = more ? ADM.items.concat(r.data.items) : r.data.items; ADM.more = r.data.items.length === 30; }
    if (location.hash === '#kelola-saran') UIx().rerender();
  }
  const reply = s => {
    const c = String(s.contact || '').trim(), d = c.replace(/[\s().+-]/g, '');
    if (/^(62|0)8\d{7,12}$/.test(d)) return `https://wa.me/${d.replace(/^0/, '62')}?text=${encodeURIComponent('Halo, terima kasih atas saranmu untuk NichiYoubi.')}`;
    const m = /^[^\s@<>"?&]+@[^\s@<>"?&]+\.[a-z]{2,}$/i.test(c) ? c : !c && s.email ? s.email : '';
    return m ? `mailto:${encodeURIComponent(m).replace('%40', '@')}?subject=${encodeURIComponent('Saranmu untuk NichiYoubi')}` : '';
  };
  const time = v => new Date(v).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' WIB';
  function admin() {
    const intro = UIx().head({ jp: '受信箱', kana: 'じゅしんばこ', romaji: 'jushinbako', title: 'Kotak Saran', sub: 'Khusus admin. Saran dari pengunjung, yang terbaru di atas.' });
    if (A().configured && !A().ready) return `${intro}<p class="loading">Memeriksa sesi…</p>`;
    if (!A().user || !A().admin) return `${intro}<div class="card sec"><p class="small mute">Halaman ini khusus admin. <a href="#akun">Masuk</a> dengan akun admin.</p></div>${UIx().foot()}`;
    const key = A().user.id + ADM.tab; if (ADM.key !== key) { ADM.key = key; ADM.items = []; if (!ADM.busy) load(); }
    const tabs = Object.entries(STAT).map(([k, t]) => `<button type="button" class="${ADM.tab === k ? 'on' : ''}" data-sact="tab" data-v="${k}">${t}${ADM.counts[k] != null ? ` (${ADM.counts[k]})` : ''}</button>`).join('');
    const body = ADM.err ? `<p class="note red small">${esc(ADM.err)}</p>` : !ADM.items.length ? (ADM.busy ? '<p class="loading">Mengambil saran…</p>' : '<div class="empty">Belum ada saran di sini.</div>') : ADM.items.map(s => {
      const r = reply(s);
      return `<article class="card sr-item"><div class="row between"><span class="chip">${esc(KIND[s.kind] || s.kind)}</span><span class="tiny mute">${esc(time(s.created_at))}</span></div>
        <p class="sr-msg">${esc(s.message)}</p>
        <p class="tiny mute sr-meta">${s.page ? `Halaman: <a href="#${esc(s.page)}">${esc(pageName(s.page))}</a><br>` : ''}Dari: ${esc(s.contact || s.email || 'tanpa kontak')}${s.contact && s.email ? ` (akun ${esc(s.email)})` : ''}${s.device ? ` · ${esc(s.device === 'hp' ? 'HP' : s.device)}` : ''}</p>
        <div class="row sr-acts">${r ? `<a class="btn sm" href="${escUrl(r)}" target="_blank" rel="noopener">Balas</a>` : ''}${Object.entries(STAT).filter(([k]) => k !== s.status).map(([k, t]) => `<button type="button" class="btn sm" data-sact="set" data-id="${s.id}" data-v="${k}">${k === 'baru' ? 'Tandai baru' : t}</button>`).join('')}<button type="button" class="btn ghost sm" data-sact="del" data-id="${s.id}">${ADM.del === s.id ? 'Yakin hapus?' : 'Hapus'}</button></div></article>`;
    }).join('') + (ADM.more ? `<button type="button" class="btn" data-sact="more" ${ADM.busy ? 'disabled' : ''}>Tampilkan lagi</button>` : '');
    return `${intro}<div class="tabs sr-tabs">${tabs}<button type="button" data-sact="reload">Muat ulang</button></div><div class="sr-list">${body}</div>${UIx().foot()}`;
  }
  async function act(fn, args, okMsg) {
    let e; try { ({ error: e } = await SB().rpc(fn, args)); } catch (x) { e = x; }
    toast(e ? 'Gagal: ' + (e.message || 'coba lagi') : okMsg); if (!e) load();
  }

  document.addEventListener('input', e => {
    const t = e.target; if (!t.closest || !t.closest('#fSaran')) return;
    if (t.name === 'message') { F.message = t.value; document.getElementById('srCount').textContent = count(t.value.trim().length); }
    else if (t.name === 'contact') F.contact = t.value;
    else if (t.name === 'usePage') F.usePage = t.checked;
    else if (t.name === 'kind') { F.kind = t.value; document.getElementById('srMsg').placeholder = HINT[F.kind]; }
  });
  document.addEventListener('submit', e => { if (e.target.id !== 'fSaran') return; e.preventDefault(); if (!F.busy) send(); });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-sact]'); if (!b) return;
    const a = b.dataset.sact, id = +b.dataset.id;
    if (a === 'again') { F.sent = false; UIx().rerender(); window.pageTo(0, 0); }
    else if (a === 'tab') { ADM.tab = b.dataset.v; ADM.del = null; UIx().rerender(); }
    else if (a === 'reload') { if (!ADM.busy) load(); }
    else if (a === 'more') { if (!ADM.busy) load(true); }
    else if (a === 'set') act('admin_suggestion_status', { p_id: id, p_status: b.dataset.v }, 'Status diperbarui');
    else if (a === 'del') { if (ADM.del !== id) { ADM.del = id; UIx().rerender(); } else { ADM.del = null; act('admin_suggestion_delete', { p_id: id }, 'Saran dihapus'); } }
  });
  /* tautan kecil di kaki setiap halaman */
  const strip = () => /^#(saran|kelola-saran)$/.test(location.hash) ? '' : `<a class="srstrip" href="#saran">${ic('chat', 18)}<span><b>Ada saran atau menemukan yang salah?</b><span class="tiny">Beri tahu kami, cukup satu menit.</span></span>${ic('arrow', 16)}</a>`;
  return { route: h => h === 'saran' ? form() : h === 'kelola-saran' ? admin() : null, strip, seen };
})();
