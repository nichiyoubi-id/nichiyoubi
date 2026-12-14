// Uji tampilan halaman Kelola Premium (tanpa server): node supabase/tests/admin-page.test.mjs
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert';
const src = fs.readFileSync(new URL('../../assets/js/app.js', import.meta.url), 'utf8');
const block = src.slice(src.indexOf('/* ---------- beli Premium'), src.indexOf('V.akun = () => {'));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mk = A => { const ctx = { Auth: { state: A, buyUrl: () => '', admin: { load: async () => ({}) } }, V: {}, esc, escUrl: esc, ic: () => '', head: o => `<h1>${o.title}</h1>`, foot: () => '', memberChip: () => '', nextAction: () => ({ href: '#x' }), fmtTime: t => String(t), ADMIN_WA: () => '', waAdmin: () => '', rerender: () => {}, location: { origin: 'https://nichiyoubi.my.id', pathname: '/' }, Number, Math, Date, String, Promise }; vm.createContext(ctx); vm.runInContext(block + ';this.ADM=ADM;', ctx); return ctx; };
// bukan admin
let c = mk({ configured: true, ready: true, user: { email: 'a@b.c' }, admin: false, plans: [], orders: [] });
assert(c.V['kelola-premium']().includes('khusus admin'));
// admin dengan data, termasuk isi berbahaya dari webhook
c = mk({ configured: true, ready: true, user: { email: 'adm@b.c' }, admin: true, plans: [], orders: [] });
c.ADM.data = { stats: { users: 5, revenue_idr_30d: 119000, payments_need_review: 1 }, err: null,
  plans: [{ id: 'monthly', name_id: 'Premium Bulanan', duration_months: 1, price_amount: 29000, price_currency: 'IDR', active: false, lynk_checkout_url: 'https://lynk.id/a/b/checkout' }],
  review: [{ ref_id: 'REF<1>', grand_total: '100', currency: 'IDR', customer_email: '<script>x</script>', items: '"><img src=x onerror=alert(1)>', process_error: 'nominal kurang' }],
  orders: [{ id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301', plan_name: 'Premium Bulanan', amount: 29000, currency: 'IDR', status: 'paid', created_at: 't' }] };
c.ADM.user = { id: 'u1', email: 'x@y.z', active: true, source: 'lynk', plan_id: 'monthly', expires_at: 't2', orders: [] };
const h = c.V['kelola-premium']();
assert(h.includes('Rp119.000') && h.includes('Rp29.000') && h.includes('Rp100'), 'angka');
assert(!h.includes('<script>') && !h.includes('<img src=x'), 'isi webhook di-escape');
assert(h.includes('Ubah juga harga produk yang sama di Lynk.id'), 'peringatan harga Lynk');
assert((h.match(/data-adm="fPlan"/g) || []).length === 1 && h.includes('data-adm="fReapply"') && h.includes('data-adm="fAccess"') && !/ id="f(Plan|Reapply|Access)"/.test(h), 'form tanpa id ganda');
assert(h.includes('Kode referral kreator (0)') && h.includes('Belum ada transaksi dengan kode') && h.includes('data-adm="fPlanRef"'), 'bagian referral kosong');
assert(/name="value"[^>]*value="20"/.test(h), 'komisi bawaan 20%');
// referral dengan data
c.ADM.data.stats.referral_owed = 4800;
c.ADM.data.refs = [{ code: 'YUKI2026', creator: '<b>Yuki</b>', contact: '@yuki', kind: 'persen', value: 20, active: true, transactions: 1, revenue: 24000, discount: 5000, owed: 4800, paid: 0, pending_orders: 0 }];
c.ADM.data.commissions = [{ order_id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301', code: 'YUKI2026', plan_id: 'monthly', amount_paid: 24000, currency: 'IDR', commission_amount: 4800, status: 'belum_dibayar', created_at: 't' }];
const h2 = c.V['kelola-premium']();
assert(h2.includes('Rp4.800') && h2.includes('20%') && h2.includes('https://nichiyoubi.my.id/?ref=YUKI2026'), 'ringkasan referral');
assert(!h2.includes('<b>Yuki</b>') && h2.includes('&lt;b&gt;Yuki'), 'nama kreator di-escape');
assert(h2.includes('data-adm="fPayCode"') && h2.includes('data-adm="fCom"') && h2.includes('Komisi kreator terutang'), 'form komisi');
console.log('admin page: all passed');
