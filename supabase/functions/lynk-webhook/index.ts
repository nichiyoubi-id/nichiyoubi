// NICHIYOUBI — Edge Function "lynk-webhook" (versi 2, membership otomatis)
//
// Alur:
//  1. Lynk.id mengirim webhook payment.received.
//  2. Tanda tangan diverifikasi: sha256(grandTotal + refId + message_id + LYNK_MERCHANT_KEY).
//     Webhook tanpa tanda tangan yang benar ditolak (401) dan hanya dicatat ringkas.
//  3. Pembayaran dicocokkan ke order di tabel orders lewat utm_content (= id order),
//     yang dipasang website saat membuat tautan checkout (RPC create_order).
//  4. RPC apply_lynk_payment (khusus service_role) memeriksa order, nominal, dan
//     duplikat, lalu memperpanjang hak akses. Halaman sukses di browser TIDAK pernah
//     dipakai sebagai bukti pembayaran.
//  5. Pembelian tanpa id order (produk lama Rp49.000 atau tautan Lynk dibuka langsung)
//     diproses dengan aturan lama (record_purchase) agar pembeli lama tidak terganggu;
//     produk paket baru tanpa id order ditandai "perlu cek" untuk admin.
//  6. Admin mendapat notifikasi Telegram.
//
// Secrets (Edge Functions -> Secrets), tidak pernah ditulis di kode/repo:
//   LYNK_MERCHANT_KEY, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID
//   PREMIUM_KEYWORD (opsional, default "nichiyoubi"), PREMIUM_MIN_TOTAL (opsional, default 49000)
// Wajib: "Verify JWT" dimatikan untuk fungsi ini (Lynk.id tidak mengirim token Supabase).

// ---------- fungsi murni (diuji tanpa jaringan) ----------
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NON_PREMIUM_WORDS = ["donasi", "donation", "dukung"];

function readUtm(v: unknown): Record<string, string> {
  // utm_params bisa berupa objek {utm_content: ...} atau string "utm_source=...&utm_content=..."
  const out: Record<string, string> = {};
  if (!v) return out;
  if (typeof v === "string") {
    const s = v.includes("?") ? v.slice(v.indexOf("?") + 1) : v;
    for (const [k, val] of new URLSearchParams(s)) out[k.toLowerCase()] = val;
    return out;
  }
  if (typeof v === "object") {
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      if (val != null && typeof val !== "object") out[k.toLowerCase()] = String(val);
    }
  }
  return out;
}

/** Cari id order NICHIYOUBI di utm_params (per item atau di message_data). */
export function findOrderId(md: any): string | null {
  const sources: unknown[] = [];
  const items: any[] = Array.isArray(md?.items) ? md.items : [];
  for (const i of items) sources.push(i?.utm_params, i?.utm, i?.utmParams);
  sources.push(md?.utm_params, md?.utm, md?.utmParams);
  const found = new Set<string>();
  for (const s of sources) {
    const u = readUtm(s);
    const c = (u.utm_content ?? "").trim();
    if (UUID_RE.test(c) && (!u.utm_source || u.utm_source.toLowerCase() === "nichiyoubi")) found.add(c.toLowerCase());
  }
  // Lebih dari satu id order dalam satu pembayaran = ambigu -> biar admin yang cek.
  return found.size === 1 ? [...found][0] : found.size > 1 ? "ambigu" : null;
}

/** Aturan lama (tanpa id order): hanya produk lama ber-kata kunci, bukan dukungan, total >= minimal. */
export function legacyPremium(items: any[], grandTotal: unknown, keyword: string, minTotal: number): boolean {
  return Number(grandTotal ?? 0) >= minTotal && items.some((i) => {
    const t = String(i?.title ?? "").toLowerCase();
    return t.includes(keyword) && !NON_PREMIUM_WORDS.some((w) => t.includes(w)) && !isNewPlanTitle(t);
  });
}

/** Produk paket baru (Bulanan / 6 Bulan / Lifetime) hanya boleh diaktifkan lewat order. */
export function isNewPlanTitle(t: string): boolean {
  t = t.toLowerCase();
  return t.includes("premium nichiyoubi") && (t.includes("bulanan") || t.includes("6 bulan") || t.includes("lifetime"));
}

export async function sha256hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export function waLink(phone: string): string {
  let d = (phone || "").replace(/\D/g, "");
  if (d.startsWith("0")) d = "62" + d.slice(1);
  else if (d.startsWith("8")) d = "62" + d;
  return d ? `https://wa.me/${d}` : "";
}

export const rupiah = (n: number) => "Rp" + Number(n || 0).toLocaleString("id-ID");

// ---------- server ----------
declare const Deno: any;
if (typeof Deno !== "undefined" && Deno.serve) {
  const env = (k: string) => (Deno.env.get(k) ?? "").trim();
  const MERCHANT_KEY = env("LYNK_MERCHANT_KEY");
  const TG_TOKEN = env("TELEGRAM_BOT_TOKEN");
  const TG_CHAT = env("TELEGRAM_CHAT_ID");
  const KEYWORD = (env("PREMIUM_KEYWORD") || "nichiyoubi").toLowerCase();
  const MIN_PREMIUM = Number(env("PREMIUM_MIN_TOTAL") || "49000");
  const SITE = "https://nichiyoubi.my.id/";

  const serverKey = (): string => {
    const raw = env("SUPABASE_SECRET_KEYS");
    if (raw) {
      try {
        const v = JSON.parse(raw);
        const first = typeof v === "string" ? v : Object.values(v ?? {})[0];
        if (typeof first === "string" && first) return first;
      } catch {
        if (raw.startsWith("sb_secret_")) return raw;
      }
    }
    return env("SUPABASE_SERVICE_ROLE_KEY");
  };

  const { createClient } = await import("npm:@supabase/supabase-js@2");
  const sb = createClient(env("SUPABASE_URL"), serverKey(), { auth: { persistSession: false, autoRefreshToken: false } });

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

  const telegram = async (text: string) => {
    if (!TG_TOKEN || !TG_CHAT) return;
    try {
      await fetch(`https://api.telegram.org/bot${TG_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ chat_id: TG_CHAT, text, disable_web_page_preview: true }),
      });
    } catch (e) {
      console.error("telegram gagal", e);
    }
  };

  const logEvent = async (row: Record<string, unknown>) => {
    const { data, error } = await sb.from("webhook_events").insert(row).select("id").single();
    if (error) console.error("webhook_events gagal", error.message);
    return data?.id as number | undefined;
  };
  const finishEvent = async (id: number | undefined, result: string, err?: string) => {
    if (!id) return;
    await sb.from("webhook_events").update({ result, error: err ?? null }).eq("id", id);
  };

  Deno.serve(async (req: Request) => {
    if (req.method !== "POST") return json({ ok: true, service: "nichiyoubi lynk-webhook v2" });

    const rawText = await req.text();
    let body: any;
    try {
      body = JSON.parse(rawText);
    } catch {
      return json({ ok: false, error: "bukan JSON" }, 400);
    }

    const data = body?.data ?? {};
    const md = data.message_data ?? {};
    const refId = String(md.refId ?? "");
    const messageId = String(data.message_id ?? "");
    const grandTotal = md?.totals?.grandTotal;
    const signature = (req.headers.get("x-lynk-signature") ?? "").toLowerCase();

    if (!MERCHANT_KEY) {
      console.error("LYNK_MERCHANT_KEY belum diisi");
      return json({ ok: false, error: "server belum dikonfigurasi" }, 500);
    }
    const expected = await sha256hex(String(grandTotal ?? "") + refId + messageId + MERCHANT_KEY);
    const sigOk = !!signature && safeEqual(expected, signature);
    const evId = await logEvent({
      event: String(body?.event ?? ""),
      signature_ok: sigOk,
      ref_id: refId.slice(0, 200),
      message_id: messageId.slice(0, 200),
      payload: sigOk ? body : null, // isi webhook palsu tidak disimpan
      payload_sha256: await sha256hex(rawText),
      result: sigOk ? "diterima" : "ditolak_tanda_tangan",
    });
    if (!sigOk) {
      console.warn("signature tidak valid", { refId, messageId });
      return json({ ok: false, error: "signature tidak valid" }, 401);
    }

    if (body.event && body.event !== "payment.received") {
      await finishEvent(evId, "diabaikan");
      return json({ ok: true, ignored: body.event });
    }

    const cust = md.customer ?? {};
    const items: any[] = Array.isArray(md.items) ? md.items : [];
    const titles = items.map((i) => `${i.title ?? "?"}${i.qty > 1 ? ` x${i.qty}` : ""}`).join(", ");
    const orderId = findOrderId(md);
    const total = Number(grandTotal ?? 0);
    const phone = String(cust.phone ?? "");
    const common = {
      p_ref: refId || messageId,
      p_msg: messageId,
      p_paid_at: String(md.createdAt ?? ""),
      p_name: String(cust.name ?? ""),
      p_email: String(cust.email ?? ""),
      p_phone: phone,
      p_items: titles,
      p_total: total,
      p_raw: body,
    };

    let status: string;
    let line: string;
    if (orderId && orderId !== "ambigu") {
      const { data: st, error } = await sb.rpc("apply_lynk_payment", { ...common, p_order: orderId });
      if (error) {
        await finishEvent(evId, "gagal", error.message);
        await telegram(`⚠️ Webhook Lynk.id diterima tapi gagal diproses.\nRef: ${refId}\nError: ${error.message}`);
        return json({ ok: false, error: "gagal menyimpan" }, 500);
      }
      status = String(st);
      line = status === "aktif"
        ? "Premium: ✅ aktif otomatis (order cocok)"
        : status === "duplikat"
        ? "Premium: (webhook ulang, sudah diproses)"
        : "Premium: ⚠️ PERLU CEK di dashboard admin (nominal/order tidak cocok atau sudah Lifetime)";
    } else {
      // Tanpa id order: aturan lama. Paket baru tanpa order tidak pernah diaktifkan otomatis.
      const newPlan = items.some((i) => isNewPlanTitle(String(i?.title ?? "")));
      const isPremium = !newPlan && orderId !== "ambigu" && legacyPremium(items, grandTotal, KEYWORD, MIN_PREMIUM);
      const { data: st, error } = await sb.rpc("record_purchase", { ...common, p_premium: isPremium });
      if (error) {
        await finishEvent(evId, "gagal", error.message);
        await telegram(`⚠️ Webhook Lynk.id diterima tapi gagal disimpan.\nRef: ${refId}\nError: ${error.message}`);
        return json({ ok: false, error: "gagal menyimpan" }, 500);
      }
      status = newPlan || orderId === "ambigu" ? "perlu_cek" : String(st);
      line = newPlan || orderId === "ambigu"
        ? "Premium: ⚠️ PERLU CEK — paket dibeli tanpa lewat website (tidak ada id order). Aktifkan manual bila sesuai."
        : !isPremium
        ? "Premium: — (produk lain / dukungan)"
        : st === "aktif"
        ? "Premium: ✅ aktif (produk lama, akun dengan email ini sudah ada)"
        : st === "menunggu_daftar"
        ? `Premium: ⏳ aktif otomatis saat pembeli daftar di ${SITE} dengan email ini`
        : st === "duplikat"
        ? "Premium: (webhook ulang, sudah diproses)"
        : "Premium: ⚠️ email kosong — aktifkan manual";
    }
    await finishEvent(evId, status);

    if (status !== "duplikat") {
      await telegram([
        "🛒 Pembayaran baru (Lynk.id)",
        `Produk: ${titles || "-"}`,
        `Nama: ${cust.name || "-"}`,
        `WA: ${phone || "-"}${phone ? `  ${waLink(phone)}` : ""}`,
        `Email: ${cust.email || "-"}`,
        `Total: ${rupiah(total)}`,
        line,
        `Ref: ${refId}`,
      ].join("\n"));
    }
    return json({ ok: true, status });
  });
}
