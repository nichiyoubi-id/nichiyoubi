/* NICHIYOUBI — akun (Supabase Auth), aktivasi kode, materi premium, dan sinkron progres.
   Bergantung pada config.js, pustaka supabase (assets/vendor), store.js, core.js. */
window.Auth = (function () {
  const C = window.NCY_CONFIG || {};
  const st = { configured: false, ready: false, user: null, entitled: false, membership: null, premiumLoaded: false, recovery: false, syncAt: null, syncErr: null, conflict: null, msg: null, busy: false };
  let sb = null, pushT = null, paused = true, expT = null;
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
    (data || []).forEach(r => { N.D.mods[r.id] = Object.assign({ premium: true }, r.body, { locked: false }); if (window.JR) JR.learnModule(N.D.mods[r.id]); });
    st.premiumLoaded = (data || []).length > 0;
  }
  const hasData = d => d && (Object.keys(d.lessons || {}).length || Object.keys(d.checks || {}).length || (d.exams || []).length || Object.keys(d.notes || {}).length);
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
  async function recheck() { if (!sb) return; const { data } = await sb.auth.getSession(); await refresh(data.session); }
  async function refresh(session) {
    st.user = session ? session.user : null;
    st.entitled = false; st.membership = null; st.conflict = null; paused = true; clearTimeout(expT);
    if (st.user) {
      try {
        await loadMembership();
        if (st.entitled) await loadPremium(); else restoreCatalog();
        await pull();
      } catch (e) { st.msg = tr(e); }
    } else restoreCatalog();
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
    if (recoveryToken) { st.recovery = true; history.replaceState(null, '', location.pathname + '#reset'); }
    else if (linkErr) { st.msg = linkErr; history.replaceState(null, '', location.pathname + '#reset'); }
    else if (/[?&](code|error)=/.test(location.search)) setTimeout(() => history.replaceState(null, '', location.pathname + (location.hash || '#akun')), 1500);
    // Saat aplikasi dibuka lagi setelah lama di latar belakang, cek ulang status (misalnya trial sudah habis).
    let hiddenAt = 0;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { hiddenAt = Date.now(); return; }
      if (st.user && hiddenAt && Date.now() - hiddenAt > 600000) recheck();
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
    syncNow: () => run(async () => { paused = false; await push(); return 'Progres tersinkron.'; }),
    resolve: useCloud => { if (!st.conflict) return; paused = true; if (useCloud) Store.replace(st.conflict.remote); st.conflict = null; paused = false; push(); emit(); },
    client: () => sb,
    buyUrl: () => C.buyUrl || '', productName: () => C.productName || 'Premium', freeLevels: () => C.freeLevels || []
  };
})();
