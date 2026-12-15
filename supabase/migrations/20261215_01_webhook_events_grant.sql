-- Webhook (Edge Function, peran service_role) menulis log ke webhook_events secara langsung.
-- Proyek Supabase ini tidak memberi hak tabel otomatis ke service_role untuk tabel baru,
-- jadi hak ini diberikan secara eksplisit. Hanya untuk tabel log ini; tabel lain diakses lewat RPC.
grant select, insert, update on public.webhook_events to service_role;
grant usage, select on sequence public.webhook_events_id_seq to service_role;
