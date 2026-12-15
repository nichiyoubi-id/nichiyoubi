-- 15 Des 2026: tombol paket di situs membuka HALAMAN PRODUK Lynk (gambar + deskripsi + Buy Now),
-- bukan langsung halaman checkout. Diuji di Chrome: tombol Buy Now Lynk meneruskan semua parameter
-- utm_* (termasuk utm_content = id order) ke halaman checkout, jadi pencocokan order tetap sama.
-- Hanya mengubah alamat tautan; harga, mata uang, dan pesanan lama tidak diubah.
update public.plans
   set lynk_checkout_url = regexp_replace(lynk_checkout_url, '/checkout$', '')
 where id in ('monthly','six_months','lifetime') and lynk_checkout_url ~ '/checkout$';
update public.plans
   set lynk_checkout_url_referral = regexp_replace(lynk_checkout_url_referral, '/checkout$', '')
 where id in ('monthly','six_months','lifetime') and lynk_checkout_url_referral ~ '/checkout$';
select id, price_amount, price_currency, active, lynk_checkout_url, lynk_checkout_url_referral from public.plans order by sort;
