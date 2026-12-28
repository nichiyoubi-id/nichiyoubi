/* NICHIYOUBI — akun (Supabase Auth), aktivasi kode, materi premium, dan sinkron progres.
   Bergantung pada config.js, pustaka supabase (assets/vendor), store.js, core.js. */
window.Auth = (function () {
  const C = window.NCY_CONFIG || {};
  const st = { configured: false, ready: false, user: null, entitled: false, membership: null, plans: [], orders: [], admin: false, ref: null, premiumLoaded: false, recovery: false, syncAt: null, syncErr: null, conflict: null, msg: null, busy: false };
  let sb = null, pushT = null, paused = true, expT = null, refLoaded = false;
  const subs = [];
  const emit = () => subs.forEach(f => { try { f(st); } catch (e) { console.error(e); } });
  const redirect = () => C.siteUrl || (location.origin + location.pathname);
  /* Tautan reset dari email: ?type=recovery&token_hash=...  (template email Supabase yang baru).
     Token TIDAK langsung dipakai saat halaman dibuka (pemindai tautan di aplikasi email bisa "membuka" tautan duluan),
     tetapi baru diverifikasi ketika pengguna menekan "Simpan kata sandi". */
  const qs = new URLSearchParams(location.search);
  let recoveryToken = qs.get('type') === 'recovery' && qs.get('token_hash') ? qs.get('token_hash') : null;
  const linkErr = (() => {
    const h = new URLSearchParams((location.hash || '').replace(/^#/, '').replace(/^[^?&=]*[?&]/, ''));
    const code = qs.get('error_code') || h.get('error_code') || qs.get('error') || h.get('error');
    return code ? (/expired|otp_expired/i.test(code + (qs.get('error_description') || h.get('error_description') || '')) ? 'Tautan atur ulang sudah kedaluwarsa atau sudah pernah dipakai. Minta tautan baru di bawah.' : 'Tautan dari email tidak bisa dipakai. Minta tautan baru di bawah.') : null;
  })();

  const ERR = [
    [/harus_login/i, 'Masuk atau daftar dulu supaya pembayaran tersambung ke akunmu.'],
    [/email_belum_verifikasi/i, 'Konfirmasi emailmu dulu lewat tautan yang kami kirim, lalu coba lagi.'],
    [/paket_tidak_tersedia/i, 'Paket ini sedang tidak tersedia. Muat ulang halaman, lalu coba lagi.'],
    [/sudah_lifetime/i, 'Akunmu sudah Premium Lifetime, jadi tidak perlu membeli lagi.'],
    [/bukan_admin/i, 'Hanya admin yang bisa melakukan ini.'],
    [/alasan_wajib/i, 'Tulis alasannya dulu. Alasan disimpan di catatan admin.'],
    [/tautan_lynk_wajib/i, 'Isi tautan checkout Lynk sebelum paket diaktifkan.'],
    [/pembayaran_tidak_perlu_cek/i, 'Pembayaran ini sudah tidak menunggu pemeriksaan.'],
    [/kode_referral_tidak_valid/i, 'Kode referral tidak berlaku. Periksa penulisannya, atau lanjutkan tanpa kode.'],
    [/referral_belum_tersedia/i, 'Kode referral belum bisa dipakai untuk paket ini. Pilih paket lain atau lanjutkan tanpa kode.'],
    [/kode_referral_format/i, 'Kode referral hanya boleh huruf A-Z dan angka, 4 sampai 20 karakter.'],
    [/nama_kreator_wajib/i, 'Isi nama kreator.'],
    [/komisi_tidak_valid/i, 'Komisi tidak valid. Persen harus 0 sampai 100; nominal tidak boleh negatif.'],
    [/harga_referral_tidak_valid/i, 'Harga dengan kode harus lebih murah dari harga resmi dan lebih dari 0.'],
    [/tautan_referral_tidak_valid/i, 'Tautan produk referral harus tautan lynk.id dan berbeda dari produk harga resmi.'],
    [/plans_harga_referral_lebih_murah/i, 'Harga resmi tidak boleh sama atau di bawah harga dengan kode referral. Ubah dulu harga referral paket ini.'],
    [/status_komisi_tidak_valid|komisi_tidak_ada/i, 'Komisi ini tidak ditemukan atau statusnya tidak valid.'],
    [/terlalu_banyak/i, 'Terlalu banyak pesanan dalam 1 jam. Coba lagi nanti.'],
    [/invalid login credentials/i, 'Email atau kata sandi salah.'],
    [/email not confirmed/i, 'Email belum dikonfirmasi. Buka tautan konfirmasi di kotak masuk emailmu.'],
    [/already registered|already been registered/i, 'Email ini sudah terdaftar. Silakan masuk.'],
    [/password should be at least|at least \d+/i, 'Kata sandi terlalu pendek. Gunakan minimal 8 karakter.'],
    [/weak|pwned|leaked|should contain/i, 'Kata sandi terlalu lemah. Gunakan minimal 8 karakter dengan huruf dan angka.'],
    [/rate limit|too many/i, 'Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.'],
    [/kode tidak ditemukan/i, 'Kode tidak ditemukan. Periksa penulisannya.'],
    [/kode sudah dipakai/i, 'Kode ini sudah dipakai akun lain.'],
    [/failed to fetch|network/i, 'Tidak bisa terhubung ke server. Periksa koneksi internet.'],
    [/code verifier|both auth code and code verifier|invalid flow state|flow_state/i, 'Tautan dibuka di browser yang berbeda dari tempat kamu meminta reset. Minta tautan baru, lalu buka tautannya dari browser yang sama, atau gunakan tautan terbaru di email.'],
    [/otp_expired|token has expired|expired|invalid.*token/i, 'Tautan atur ulang sudah kedaluwarsa atau sudah pernah dipakai. Minta tautan baru di menu Lupa kata sandi.'],
    [/same.*password|different from the old/i, 'Kata sandi baru harus berbeda dari kata sandi lama.']
  ];
  const tr = e => { const m = (e && (e.message || e.error_description)) || String(e); const hit = ERR.find(([r]) => r.test(m)); return hit ? hit[1] : m; };

  function restoreCatalog() {
    const D = N.D;
    (D.catalog || []).forEach(meta => { D.mods[meta.id] = Object.assign({ premium: true, locked: true }, meta); });
    st.premiumLoaded = false;
  }
  async function loadPremium() {
    const { data, error } = await sb.from('premium_modules').select('id, body').order('sort');
    if (error) throw error;
    (data || []).forEach(r => { const cur = N.D.mods[r.id]; if (cur && !cur.premium && !cur.locked) return; /* modul yang sekarang gratis (mis. Katakana) tidak ditimpa versi premium */ N.D.mods[r.id] = Object.assign({ premium: true }, r.body, { locked: false }); if (window.JR) JR.learnModule(N.D.mods[r.id]); });
    st.premiumLoaded = (data || []).length > 0;
  }
  const hasData = d => d && (Object.keys(d.lessons || {}).length || Object.keys(d.checks || {}).length || (d.exams || []).length || Object.keys(d.notes || {}).length || Object.keys(d.srs || {}).length);
  async function pull() {
    const { data, error } = await sb.from('progress').select('data, updated_at').eq('user_id', st.user.id).maybeSingle();
    if (error) throw error;
    const local = Store.get();
    if (!data) { paused = false; await push(); return; }
    if (!hasData(local)) { paused = true; Store.replace(data.data); paused = false; st.syncAt = data.updated_at; return; }
    if (JSON.stringify(Object.assign({}, data.data, { updatedAt: null })) === JSON.stringify(Object.assign({}, local, { updatedAt: null }))) { paused = false; st.syncAt = data.updated_at; return; }
    st.conflict = { remoteAt: data.updated_at, localAt: local.updatedAt, remote: data.data };
    paused = true;
  }
  async function push() {
    if (!sb || !st.user || paused) return;
    const now = new Date().toISOString();
    const { error } = await sb.from('progress').upsert({ user_id: st.user.id, data: Store.get(), updated_at: now });
    if (error) { st.syncErr = tr(error); } else { st.syncAt = now; st.syncErr = null; }
    emit();
  }
  /* Status keanggotaan dihitung server (RPC my_membership). Jam perangkat tidak dipakai untuk memutuskan akses:
     server tetap menolak materi premium setelah masa aktif habis, ini hanya supaya tampilan ikut berubah. */
  async function loadMembership() {
    const { data, error } = await sb.rpc('my_membership');
    if (error) {
      if (!/my_membership|function|schema cache|PGRST202/i.test(error.message || '')) throw error;
      // Database belum diperbarui: pakai cara lama (ada baris hak akses = premium).
      const r = await sb.from('entitlements').select('product').eq('user_id', st.user.id).maybeSingle();
      if (r.error) throw r.error;
      st.entitled = !!r.data; return;
    }
    st.membership = data || null;
    st.entitled = !!data && (data.status === 'trial' || data.status === 'premium');
    if (st.entitled && data.expires_at) {
      const left = new Date(data.expires_at).getTime() - new Date(data.server_now || Date.now()).getTime();
      if (left > 0) expT = setTimeout(recheck, Math.min(left + 2000, 2073600000));
    }
  }
  /* Paket aktif dibaca dari database (harga tidak ditulis di kode). Jika tabel belum ada, daftar kosong
     dan situs memakai cara beli lama (tautan Lynk di config.js). */
  async function loadPlans() {
    const { data, error } = await sb.from('plans').select('id, name_id, name_en, duration_months, price_amount, price_currency, sort, referral_price_amount, referral_ready').eq('active', true).order('sort');
    st.plans = error ? [] : (data || []);
  }
  /* Kode referral kreator. Dibaca dari tautan (?ref=KODE) atau diketik pembeli, lalu dicek ke server.
     Disimpan di perangkat ini 30 hari. Potongan harga & komisi tetap ditentukan server saat pesanan dibuat. */
  const REF_KEY = 'ncy_ref', REF_RE = /^[A-Z0-9]{4,20}$/, REF_DAYS = 30;
  const refStore = v => { try { if (v) localStorage.setItem(REF_KEY, JSON.stringify(v)); else localStorage.removeItem(REF_KEY); } catch (_) { } };
  async function checkRef(code) {
    code = String(code || '').trim().toUpperCase();
    if (!REF_RE.test(code)) throw new Error('kode_referral_format');
    const d = must(await sb.rpc('check_referral', { p_code: code }));
    if (!d || d.valid !== true) throw new Error('kode_referral_tidak_valid');
    return { code: d.code, creator: d.creator };
  }
  async function loadRef() {
    let saved = null; try { saved = JSON.parse(localStorage.getItem(REF_KEY) || 'null'); } catch (_) { }
    const fromUrl = (qs.get('ref') || '').trim().toUpperCase();
    const code = REF_RE.test(fromUrl) ? fromUrl : saved && saved.code && Date.now() - (saved.at || 0) < REF_DAYS * 864e5 ? saved.code : null;
    if (!code) { st.ref = null; refStore(null); return; }
    try { const r = await checkRef(code); st.ref = r; refStore({ code: r.code, at: saved && saved.code === r.code ? saved.at : Date.now() }); }
    catch (e) { st.ref = null; refStore(null); if (fromUrl) st.refMsg = tr(e); }
  }
  /* Pesanan milik pengguna sendiri (dibatasi RLS). Statusnya diubah server setelah Lynk mengonfirmasi pembayaran. */
  async function loadOrders() {
    if (!st.user) { st.orders = []; return; }
    const { data, error } = await sb.from('orders').select('id, plan_name, amount, currency, status, created_at, pay_by, paid_at, result').order('created_at', { ascending: false }).limit(5);
    st.orders = error ? [] : (data || []);
  }
  async function loadAdmin() {
    if (!st.user) { st.admin = false; return; }
    const { data, error } = await sb.rpc('is_site_admin');
    st.admin = !error && data === true;
  }
  const waiting = () => st.orders.some(o => o.status === 'pending' && new Date(o.pay_by) > new Date());
  async function recheck() { if (!sb) return; const { data } = await sb.auth.getSession(); await refresh(data.session); }
  async function refresh(session) {
    st.user = session ? session.user : null;
    st.entitled = false; st.membership = null; st.conflict = null; paused = true; clearTimeout(expT);
    if (st.user) {
      try {
        await loadMembership();
        if (st.entitled) await loadPremium(); else restoreCatalog();
        await loadOrders();
        await loadAdmin().catch(() => { st.admin = false; });
        await pull();
      } catch (e) { st.msg = tr(e); }
    } else { restoreCatalog(); st.orders = []; st.admin = false; }
    await loadPlans().catch(() => { st.plans = []; });
    if (!refLoaded) { refLoaded = true; await loadRef().catch(() => { st.ref = null; }); }
    st.ready = true; emit();
  }
  function init() {
    if (recoveryToken || linkErr) st.recovery = !!recoveryToken;
    if (!C.supabaseUrl || !C.supabaseAnonKey) { st.ready = true; return; }
    if (!window.supabase || !window.supabase.createClient) { st.ready = true; st.msg = 'Pustaka login gagal dimuat.'; return; }
    try {
      sb = window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey, { auth: { flowType: 'pkce', persistSession: true, detectSessionInUrl: true, autoRefreshToken: true } });
      st.configured = true;
    } catch (e) { st.ready = true; st.msg = tr(e); return; }
    // Jangan memanggil Supabase langsung di dalam callback ini (bisa macet) — tunda dengan setTimeout.
    sb.auth.onAuthStateChange((ev, session) => {
      if (ev === 'PASSWORD_RECOVERY') { st.recovery = true; if (location.hash !== '#reset') location.hash = 'reset'; }
      if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT' || ev === 'USER_UPDATED' || ev === 'INITIAL_SESSION') setTimeout(() => refresh(session), 0);
    });
    if (qs.has('code') && !recoveryToken) sb.auth.getSession().then(({ data }) => {
      if (data && data.session) return;
      st.msg = 'Tautan dari email tidak bisa dipakai di browser ini (biasanya karena dibuka dari aplikasi email, bukan dari browser tempat kamu memintanya). Minta tautan baru di bawah.';
      if (location.hash !== '#reset') location.hash = 'reset'; emit();
    });
    if (qs.has('ref') && !recoveryToken) { const q = new URLSearchParams(location.search); q.delete('ref'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + (location.hash || '#premium')); }
    if (recoveryToken) { st.recovery = true; history.replaceState(null, '', location.pathname + '#reset'); }
    else if (linkErr) { st.msg = linkErr; history.replaceState(null, '', location.pathname + '#reset'); }
    else if (/[?&](code|error)=/.test(location.search)) setTimeout(() => history.replaceState(null, '', location.pathname + (location.hash || '#akun')), 1500);
    // Saat aplikasi dibuka lagi setelah lama di latar belakang, cek ulang status (misalnya trial sudah habis).
    let hiddenAt = 0;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { hiddenAt = Date.now(); return; }
      // Kembali dari halaman pembayaran: cek ulang lebih cepat selama ada pesanan yang menunggu.
      if (st.user && hiddenAt && Date.now() - hiddenAt > (waiting() ? 15000 : 600000)) recheck();
    });
    Store.onSave(() => { if (paused || !st.user) return; clearTimeout(pushT); pushT = setTimeout(push, 2500); });
  }
  async function run(fn, okMsg) {
    if (!sb) return { error: 'Login belum dikonfigurasi.' };
    st.busy = true; emit();
    try { const r = await fn(); st.busy = false; emit(); return { ok: okMsg || true, data: r }; }
    catch (e) { st.busy = false; emit(); return { error: tr(e) }; }
  }
  const must = r => { if (r.error) throw r.error; return r.data; };
  return {
    state: st, init, onChange: f => subs.push(f),
    signUp: (email, password) => run(async () => { const d = must(await sb.auth.signUp({ email, password, options: { emailRedirectTo: redirect() } })); return d.session ? 'Akun dibuat dan sudah masuk.' : 'Akun dibuat. Buka tautan konfirmasi yang dikirim ke emailmu, lalu masuk.'; }),
    signIn: (email, password) => run(async () => { must(await sb.auth.signInWithPassword({ email, password })); return 'Berhasil masuk.'; }),
    signOut: () => run(async () => { await push(); must(await sb.auth.signOut()); return 'Kamu sudah keluar.'; }),
    resetPassword: email => run(async () => { must(await sb.auth.resetPasswordForEmail(email, { redirectTo: redirect() })); return 'Jika email terdaftar, tautan atur ulang kata sandi sudah dikirim.'; }),
    updatePassword: password => run(async () => {
      if (recoveryToken) { must(await sb.auth.verifyOtp({ token_hash: recoveryToken, type: 'recovery' })); recoveryToken = null; }
      const { data } = await sb.auth.getSession();
      if (!data.session) throw new Error('Sesi atur ulang tidak ditemukan. Minta tautan baru di menu Lupa kata sandi, lalu buka tautan terbaru di email.');
      must(await sb.auth.updateUser({ password })); st.recovery = false; st.msg = null; return 'Kata sandi baru tersimpan. Kamu sudah masuk.';
    }),
    cancelRecovery: () => { recoveryToken = null; st.recovery = false; st.msg = null; emit(); },
    redeem: code => run(async () => {
      const r = must(await sb.rpc('redeem_code', { p_code: String(code || '').slice(0, 40) }));
      const fail = { tidak_ditemukan: 'Kode tidak ditemukan. Periksa penulisannya.', sudah_dipakai: 'Kode ini sudah dipakai akun lain.', terlalu_banyak: 'Terlalu banyak percobaan kode yang salah. Coba lagi dalam 1 jam.' };
      if (fail[r]) throw new Error(fail[r]);
      if (r !== 'aktif' && r !== 'sudah_aktif') throw new Error('Aktivasi gagal. Coba lagi.');
      const { data } = await sb.auth.getSession(); await refresh(data.session);
      return r === 'sudah_aktif' ? 'Akunmu sudah aktif sebelumnya.' : 'Aktivasi berhasil. Semua materi premium terbuka.';
    }),
    startTrial: () => run(async () => {
      const r = must(await sb.rpc('start_trial'));
      const fail = { sudah_pernah: 'Trial gratis hanya bisa dipakai sekali per akun.', tidak_tersedia: 'Trial tidak tersedia untuk akun ini.', email_belum_verifikasi: 'Konfirmasi emailmu dulu lewat tautan yang kami kirim, lalu coba lagi.' };
      if (fail[r]) throw new Error(fail[r]);
      if (r !== 'aktif') throw new Error('Trial gagal dimulai. Coba lagi.');
      await recheck();
      return 'Trial 14 hari dimulai. Semua materi premium terbuka.';
    }),
    /* Membuat pesanan di server lalu mengembalikan tautan checkout Lynk. Harga, paket, dan kode pesanan ditentukan server.
       Halaman sukses di browser TIDAK mengaktifkan Premium: yang mengaktifkan hanya konfirmasi Lynk ke server. */
    createOrder: (plan, useRef) => run(async () => {
      if (!st.user) throw new Error('harus_login');
      let d;
      try { d = must(await sb.rpc('create_order', { p_plan: String(plan || '').slice(0, 32), p_ref: useRef && st.ref ? st.ref.code : null })); }
      catch (e) { if (/kode_referral_tidak_valid/.test((e && e.message) || '')) { st.ref = null; refStore(null); } throw e; }
      const url = d && d.checkout_url;
      if (!url || !/^https:\/\/lynk\.id\/[A-Za-z0-9_./-]+\?[^#\s]*utm_content=[0-9a-f-]{36}$/i.test(url)) throw new Error('Tautan pembayaran tidak valid. Hubungi admin.');
      await loadOrders();
      return url;
    }),
    setRef: code => run(async () => { const r = await checkRef(code); st.ref = r; st.refMsg = null; refStore({ code: r.code, at: Date.now() }); return `Kode ${r.code} dipakai.`; }),
    clearRef: () => { st.ref = null; st.refMsg = null; refStore(null); emit(); },
    checkPayment: () => run(async () => {
      await recheck();
      const o = st.orders[0];
      if (!o) return 'Belum ada pesanan.';
      if (o.status === 'paid') return 'Pembayaran sudah diterima. ' + (st.entitled ? 'Premium aktif.' : 'Hubungi admin jika Premium belum aktif.');
      if (o.status === 'pending') return 'Pembayaran belum diterima sistem. Jika kamu baru saja membayar, tunggu sebentar lalu cek lagi.';
      return 'Pesanan ini sudah kedaluwarsa. Pilih paket lagi untuk membuat pesanan baru.';
    }),
    /* Halaman Kelola Premium. Semua fungsi ini dicek lagi di server (hanya admin, tercatat di admin_audit). */
    admin: {
      load: async () => {
        const q = await Promise.allSettled([
          sb.rpc('admin_membership_stats'),
          sb.from('plans').select('id, name_id, duration_months, price_amount, price_currency, active, sort, lynk_checkout_url, referral_price_amount, lynk_checkout_url_referral, referral_ready, updated_at').order('sort'),
          sb.from('purchases').select('ref_id, customer_email, grand_total, currency, items, paid_at, process_error, created_at').eq('process_status', 'perlu_cek').order('created_at', { ascending: false }).limit(30),
          sb.from('orders').select('id, plan_name, amount, currency, status, created_at, paid_at, result, referral_code').order('created_at', { ascending: false }).limit(20),
          sb.rpc('admin_referral_summary'),
          sb.from('referral_commissions').select('order_id, code, plan_id, amount_paid, currency, commission_kind, commission_value, commission_amount, status, created_at, paid_at, paid_note').order('created_at', { ascending: false }).limit(30)
        ]);
        let err = null;
        const val = i => { const r = q[i]; if (r.status === 'fulfilled' && !r.value.error) return r.value.data; err = tr(r.status === 'fulfilled' ? r.value.error : r.reason); return null; };
        return { stats: val(0) || {}, plans: val(1) || [], review: val(2) || [], orders: val(3) || [], refs: val(4) || [], commissions: val(5) || [], err };
      },
      updatePlan: (id, price, active, url) => run(async () => { must(await sb.rpc('admin_update_plan', { p_id: id, p_price: price, p_active: active, p_checkout_url: url || null })); await loadPlans(); return 'Paket tersimpan.'; }),
      reapply: (ref, order, reason) => run(async () => 'Hasil: ' + must(await sb.rpc('admin_reapply_payment', { p_ref: ref, p_order: order, p_reason: reason }))),
      findUser: email => run(async () => must(await sb.rpc('admin_find_user', { p_email: email }))),
      setAccess: (uid, plan, expires, reason) => run(async () => { must(await sb.rpc('admin_set_access', { p_user: uid, p_plan: plan, p_expires: expires, p_reason: reason })); return 'Akses diperbarui.'; }),
      saveRef: (code, creator, contact, kind, value, active, note) => run(async () => { must(await sb.rpc('admin_referral_save', { p_code: code, p_creator: creator, p_contact: contact || null, p_kind: kind, p_value: value, p_active: active, p_note: note || null })); return `Kode ${code} tersimpan.`; }),
      updatePlanReferral: (id, price, url) => run(async () => { must(await sb.rpc('admin_update_plan_referral', { p_id: id, p_price: price, p_checkout_url: url || null })); await loadPlans(); return 'Harga referral tersimpan.'; }),
      markCommission: (order, status, note) => run(async () => { must(await sb.rpc('admin_referral_mark', { p_order: order, p_status: status, p_note: note })); return 'Status komisi diperbarui.'; }),
      payCode: (code, note) => run(async () => { const n = must(await sb.rpc('admin_referral_pay_code', { p_code: code, p_note: note })); return `Komisi ${code} ditandai sudah dibayar: Rp${Number(n || 0).toLocaleString('id-ID')}.`; })
    },
    /* Statistik pengunjung sendiri: hanya kode acak browser, halaman, perangkat, dan asal kunjungan. Status masuk akun dibaca server. */
    track: (vid, path, device, source) => { if (!sb) return Promise.resolve(); return sb.rpc('track_visit', { p_vid: vid, p_path: path, p_device: device, p_source: source }).then(() => { }, () => { }); },
    siteBackup: async after => { const { data, error } = await sb.rpc('admin_site_backup', { p_after: after || 0 }); if (error) throw new Error(tr(error)); return data; },
    siteStats: (unit, from, to) => run(async () => must(await sb.rpc('admin_site_period', { p_unit: unit, p_from: from || null, p_to: to || null }))),
    syncNow: () => run(async () => { paused = false; await push(); return 'Progres tersinkron.'; }),
    resolve: useCloud => { if (!st.conflict) return; paused = true; if (useCloud) Store.replace(st.conflict.remote); st.conflict = null; paused = false; push(); emit(); },
    client: () => sb,
    buyUrl: () => C.buyUrl || '', productName: () => C.productName || 'Premium', freeLevels: () => C.freeLevels || []
  };
})();
