import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert';
const src = fs.readFileSync(new URL('../../assets/js/app.js', import.meta.url),'utf8');
const block = src.slice(src.indexOf('/* ---------- beli Premium'), src.indexOf('V.akun = () => {'));
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mk = (A, buyUrl='https://lynk.id/old') => { const ctx = { Auth:{state:A, buyUrl:()=>buyUrl}, V:{}, esc, escUrl:esc, ic:()=>'', head:o=>`<h1>${o.title}</h1>`, foot:()=>'', memberChip:()=>'[chip]', nextAction:()=>({href:'#x'}), fmtTime:t=>t, ADMIN_WA:()=>'628', waAdmin:()=>'https://wa.me/628', Number, Math, Date, String, D:{catalog:[{counts:{ex:10}},{counts:{ex:5}}]}, $:()=>null, rerender:()=>{}, localStorage:{getItem:()=>null,setItem:()=>{}}, document:{} }; vm.createContext(ctx); vm.runInContext(block + ';this.out={shopOn,money,buyLink,ordersCard,planCompare,sel:v=>{pcSel=v;}};', ctx); return ctx; };
// semua paket: render halaman sekali per pilihan paket
const every = c => ['free'].concat((c.Auth.state.plans||[]).map(p=>p.id)).map(v => { c.out.sel(v); return c.V.premium(); }).join('\n');
const plans=[{id:'monthly',name_id:'Premium Bulanan',duration_months:1,price_amount:29000,price_currency:'IDR'},{id:'six_months',name_id:'Premium 6 Bulan',duration_months:6,price_amount:90000,price_currency:'IDR'},{id:'lifetime',name_id:'Premium Lifetime',duration_months:null,price_amount:120000,price_currency:'IDR'}];
// 1. no plans -> legacy link
let c = mk({configured:true,ready:true,plans:[],orders:[]});
let h = c.V.premium(); assert(h.includes('belum dibuka') && h.includes('https://lynk.id/old'), 'legacy');
assert(c.out.buyLink('btn').includes('target="_blank"'));
// 2. guest with plans
c = mk({configured:true,ready:true,plans,orders:[]});
h = c.V.premium();
assert((h.match(/data-act="buyplan"/g)||[]).length===1 && h.includes('data-v="monthly"') && h.includes('aria-pressed="true" class="on">Bulanan'), 'default = paket pertama');
assert(h.includes('>Gratis<') && h.includes('>6 Bulan<') && h.includes('>Lifetime<'), 'empat pilihan');
assert(h.includes('2 modul premium') && h.includes('15 soal'), 'jumlah modul dari data');
c.out.sel('free'); h = c.V.premium();
assert(!h.includes('data-act="buyplan"') && h.includes('data-act="pcfree"') && h.includes('Rp0') && h.includes('Daftar akun gratis'), 'gratis');
h = every(c);
assert(h.includes('Rp29.000') && h.includes('Rp90.000') && h.includes('Rp120.000'), 'prices '+h);
assert(h.includes('Setara Rp15.000 per bulan'), 'per month');
assert((h.match(/data-act="buyplan"/g)||[]).length===3);
assert(h.includes('Masuk atau daftar dulu') && h.includes('Kamu diminta masuk atau daftar dulu'));
assert(!/diskon|hemat|terbatas|hanya hari ini|populer/i.test(h), 'no pressure words');
assert(c.out.buyLink('btn').includes('href="#premium"'));
// 3. lifetime user
c = mk({configured:true,ready:true,plans,user:{email:'a@b.c'},entitled:true,membership:{lifetime:true},orders:[]});
h = c.V.premium(); assert(h.includes('sudah Premium Lifetime') && !h.includes('buyplan'));
// 4. monthly member + orders
const fut = new Date(Date.now()+3600e3).toISOString(), past = new Date(Date.now()-3600e3).toISOString();
c = mk({configured:true,ready:true,plans,user:{email:'a@b.c'},entitled:true,membership:{expires_at:fut},orders:[{id:'1',plan_name:'Premium Bulanan',amount:29000,currency:'IDR',status:'pending',pay_by:fut,created_at:'t'},{id:'2',plan_name:'Premium Bulanan',amount:29000,currency:'IDR',status:'paid',pay_by:past,created_at:'t'},{id:'3',plan_name:'Premium 6 Bulan',amount:90000,currency:'IDR',status:'pending',pay_by:past,created_at:'t'}]});
h = c.V.premium();
assert(h.includes('sisa waktumu tetap dihitung'));
assert(h.includes('Menunggu pembayaran') && h.includes('Lunas') && h.includes('Kedaluwarsa') && h.includes('Cek status pembayaran'));
// 5. html escaping of plan names
c = mk({configured:true,ready:true,plans:[{id:'x',name_id:'<img onerror=1>',duration_months:1,price_amount:1,price_currency:'IDR'}],orders:[]});
assert(!every(c).includes('<img'), 'escaped');
// 6. kode referral: harga potongan hanya untuk paket yang siap, harga resmi dicoret, tanpa kata tekanan
const rplans = plans.map(p => p.id==='monthly' ? {...p, referral_price_amount:24000, referral_ready:true} : {...p, referral_price_amount:p.price_amount-5000, referral_ready:false});
c = mk({configured:true,ready:true,plans:rplans,orders:[],ref:{code:'YUKI2026',creator:'Yuki <b>'}});
c.out.sel('monthly'); h = c.V.premium();
assert(h.includes('<s>Rp29.000</s>') && h.includes('Rp24.000') && h.includes('potongan kode YUKI2026') && h.includes('Pilih Bulanan · Rp24.000'), 'ref price '+h);
c.out.sel('six_months'); h = c.V.premium();
assert(!h.includes('Rp85.000') && h.includes('Rp90.000') && !h.includes('<s>'), 'not-ready plans keep list price');
h = every(c);
assert(h.includes('Yuki &lt;b&gt;') && h.includes('data-act="clearref"'), 'creator escaped + clear');
assert(!/terbatas|hanya hari ini|segera|populer|buruan/i.test(h), 'no pressure words with ref');
// 7. tanpa kode: kolom kode opsional + pesan kode salah
c = mk({configured:true,ready:true,plans:rplans,orders:[],refMsg:'Kode referral tidak berlaku.'});
h = c.V.premium();
assert(h.includes('id="fRef"') && h.includes('Kode referral tidak berlaku.') && !h.includes('<s>'), 'ref form');
// 8. trial 14 hari: tamu melihat ajakan daftar; akun yang berhak melihat tombol mulai trial; Premium aktif tidak melihatnya
c = mk({configured:true,ready:true,plans,orders:[]}); h = every(c);
assert(h.includes('Coba Premium gratis 14 hari') && h.includes('data-act="pcsignup"'), 'trial tamu');
c = mk({configured:true,ready:true,plans,orders:[],user:{email:'a@b.c'},membership:{trial_available:true}}); h = c.V.premium();
assert(h.includes('data-act="starttrial"'), 'trial akun');
c = mk({configured:true,ready:true,plans,orders:[],user:{email:'a@b.c'},membership:{trial_used:true}}); h = c.V.premium();
assert(!h.includes('gratis 14 hari'), 'trial sudah dipakai');
c = mk({configured:true,ready:true,plans,orders:[],user:{email:'a@b.c'},entitled:true,membership:{status:'trial',expires_at:new Date(Date.now()+864e5).toISOString()}}); h = c.V.premium();
assert(!h.includes('pctrial'), 'sedang trial');
console.log('picker: all passed');
