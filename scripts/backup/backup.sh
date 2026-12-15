#!/usr/bin/env bash
# Backup lengkap NICHIYOUBI: database Supabase (struktur + data, termasuk akun auth),
# file Storage di bucket publik, dan salinan penuh repo (git bundle).
# Hasil akhirnya SATU file terenkripsi (AES-256, gpg). Tanpa passphrase, isinya tidak bisa dibaca.
#
# Variabel yang dibutuhkan:
#   SUPABASE_DB_URL     string koneksi Postgres (rahasia, dari GitHub secret)
#   BACKUP_PASSPHRASE   passphrase enkripsi, minimal 20 karakter (rahasia, dari GitHub secret)
#   SUPABASE_URL        mis. https://<ref>.supabase.co (untuk mengunduh file Storage publik)
#   OUT_DIR             folder hasil (bawaan ./backup-out)
#   REPO_DIR            folder repo git untuk di-bundle (bawaan: folder kerja)
#   PGBIN               folder biner pg_dump/psql (opsional, mis. /usr/lib/postgresql/17/bin/)
#
# Log workflow di repo publik bisa dibaca siapa saja, jadi skrip ini sengaja TIDAK mencetak
# data, jumlah baris, nama file, atau string koneksi.
set -euo pipefail
umask 077

# Pesan gagal juga dikirim sebagai anotasi GitHub (::error::) agar penyebabnya terlihat
# di ringkasan run tanpa membuka log. Pesan ini tidak pernah memuat isi secret.
CURRENT="persiapan"
fail() { echo "::error title=Backup gagal::$1"; echo "$1" >&2; exit 1; }
trap 'rc=$?; if [ $rc -ne 0 ]; then echo "::error title=Backup gagal::Berhenti di langkah: $CURRENT (kode $rc)"; fi' ERR
echo "::notice title=Backup::Skrip backup mulai berjalan"

[ -n "${SUPABASE_DB_URL:-}" ] || fail "Secret SUPABASE_DB_URL kosong atau belum dibuat (nama harus persis SUPABASE_DB_URL)."
[ -n "${BACKUP_PASSPHRASE:-}" ] || fail "Secret BACKUP_PASSPHRASE kosong atau belum dibuat (nama harus persis BACKUP_PASSPHRASE)."
if [ "${#BACKUP_PASSPHRASE}" -lt 20 ]; then fail "Secret BACKUP_PASSPHRASE terlalu pendek (minimal 20 karakter)."; fi
case "$SUPABASE_DB_URL" in
  postgres://*|postgresql://*) ;;
  *) fail "Secret SUPABASE_DB_URL harus diawali postgresql:// (salin URI dari Supabase, Connect, Session pooler).";;
esac
case "$SUPABASE_DB_URL" in
  *"[YOUR-PASSWORD]"*|*"[YOUR-DATABASE-PASSWORD]"*|*YOUR-PASSWORD*) fail "Secret SUPABASE_DB_URL masih berisi tulisan [YOUR-PASSWORD]. Ganti dengan password database, termasuk menghapus tanda kurung siku.";;
esac
OUT_DIR="${OUT_DIR:-$PWD/backup-out}"
REPO_DIR="${REPO_DIR:-$PWD}"
PGBIN="${PGBIN:-}"
SUPABASE_URL="${SUPABASE_URL:-}"

STAMP="$(date -u +%Y%m%d-%H%MZ)"
NAME="nichiyoubi-backup-$STAMP"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
B="$WORK/$NAME"
mkdir -p "$B/storage" "$OUT_DIR"

export PGCONNECT_TIMEOUT=30
PSQL=("${PGBIN}psql" "$SUPABASE_DB_URL" -X -q -v ON_ERROR_STOP=1 -t -A)
q() { "${PSQL[@]}" -c "$1"; }

step() { CURRENT="$*"; echo "== $*"; }

step "Memeriksa koneksi database"
if ! ERRTXT="$("${PSQL[@]}" -c "select 1" 2>&1 >/dev/null)"; then
  case "$ERRTXT" in
    *"password authentication failed"*) fail "Koneksi database ditolak: password di SUPABASE_DB_URL salah. Pastikan password database benar dan tanda kurung siku sudah dihapus.";;
    *"Tenant or user not found"*) fail "Koneksi database ditolak: nama pengguna di SUPABASE_DB_URL tidak cocok. Salin ulang URI dari Session pooler.";;
    *"could not translate host name"*|*"Name or service not known"*) fail "Alamat server di SUPABASE_DB_URL tidak ditemukan. Salin ulang URI dari Session pooler.";;
    *"Network is unreachable"*|*"timeout expired"*|*"Connection timed out"*) fail "Server database tidak bisa dijangkau. Pastikan memakai URI Session pooler, bukan Direct connection.";;
    *"invalid"*|*"missing"*|*"URI"*) fail "Format SUPABASE_DB_URL tidak valid. Jika password berisi karakter khusus seperti @ # / ?, ganti passwordnya dengan huruf dan angka saja.";;
    *) fail "Koneksi database gagal karena alasan lain. Salin ulang URI dari Session pooler dan cek passwordnya.";;
  esac
fi
q "select current_setting('server_version')" > "$B/server_version.txt"

# Skema yang dikelola Supabase sendiri tidak di-backup strukturnya (proyek baru sudah punya).
MANAGED="'auth','storage','extensions','graphql','graphql_public','realtime','_realtime','supabase_functions','supabase_migrations','net','pgsodium','pgsodium_masks','vault','pgbouncer','cron','_analytics','pgtle','repack','topology','tiger','tiger_data','information_schema'"
mapfile -t USER_SCHEMAS < <(q "select nspname from pg_namespace where nspname !~ '^pg_' and nspname not in ($MANAGED) order by 1")
SCHEMA_ARGS=(); for s in "${USER_SCHEMAS[@]}"; do SCHEMA_ARGS+=(-n "$s"); done
printf '%s\n' "${USER_SCHEMAS[@]}" > "$B/schemas.txt"

step "Struktur database (tabel, fungsi, kebijakan RLS, izin)"
"${PGBIN}pg_dump" "$SUPABASE_DB_URL" --schema-only --no-owner --quote-all-identifiers "${SCHEMA_ARGS[@]}" -f "$WORK/schema.raw.sql"
# Proyek Supabase baru sudah punya skema public: buat skema hanya jika belum ada, dan jangan ubah komentar skema bawaan.
sed -e 's/^CREATE SCHEMA /CREATE SCHEMA IF NOT EXISTS /' -e '/^COMMENT ON SCHEMA "public"/d' "$WORK/schema.raw.sql" > "$B/schema.sql"

step "Data (skema aplikasi + akun auth + metadata storage)"
DATA_ARGS=("${SCHEMA_ARGS[@]}")
for s in auth storage; do
  if [ "$(q "select count(*) from pg_namespace where nspname = '$s'")" = "1" ]; then DATA_ARGS+=(-n "$s"); fi
done
"${PGBIN}pg_dump" "$SUPABASE_DB_URL" --data-only --no-owner --quote-all-identifiers \
  --exclude-table-data='auth.schema_migrations' --exclude-table-data='storage.migrations' \
  --exclude-table-data='supabase_migrations.*' \
  "${DATA_ARGS[@]}" -f "$B/data.sql"

step "Arsip lengkap format custom (untuk pemulihan sebagian dengan pg_restore)"
"${PGBIN}pg_dump" "$SUPABASE_DB_URL" -Fc --no-owner "${DATA_ARGS[@]}" -f "$B/full.dump"

step "Role khusus (jika ada)"
RESERVED="'postgres','anon','authenticated','service_role','authenticator','dashboard_user','pgbouncer','supabase_admin','supabase_auth_admin','supabase_storage_admin','supabase_functions_admin','supabase_realtime_admin','supabase_replication_admin','supabase_read_only_user','supabase_etl_admin','supabase_privileged_role','pgsodium_keyholder','pgsodium_keyiduser','pgsodium_keymaker','pgtle_admin','cli_login_postgres'"
CUSTOM_ROLES="$(q "select string_agg(rolname, ' ') from pg_roles where rolname !~ '^pg_' and rolname not in ($RESERVED)")"
{
  echo "-- Role khusus buatan sendiri (role bawaan Supabase sengaja tidak disertakan)."
  if [ -n "$CUSTOM_ROLES" ]; then
    for r in $CUSTOM_ROLES; do
      q "select format('CREATE ROLE %I WITH %s %s %s %s;', rolname, case when rolcanlogin then 'LOGIN' else 'NOLOGIN' end, case when rolinherit then 'INHERIT' else 'NOINHERIT' end, case when rolbypassrls then 'BYPASSRLS' else 'NOBYPASSRLS' end, case when rolcreaterole then 'CREATEROLE' else 'NOCREATEROLE' end) from pg_roles where rolname = '$r'"
    done
    q "select format('GRANT %I TO %I;', g.rolname, m.rolname) from pg_auth_members am join pg_roles g on g.oid = am.roleid join pg_roles m on m.oid = am.member where m.rolname = any(string_to_array('$CUSTOM_ROLES', ' '))"
  else
    echo "-- (tidak ada)"
  fi
} > "$B/roles.sql"

step "Jumlah baris per tabel (untuk dicek setelah pemulihan)"
q "select n.nspname || '.' || c.relname || E'\t' || (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I.%I', n.nspname, c.relname), false, true, '')))[1]::text
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where c.relkind in ('r','p') and (n.nspname || '.' || c.relname) not in ('auth.schema_migrations','storage.migrations')
      and n.nspname = any(string_to_array('$(IFS=,; echo "${USER_SCHEMAS[*]},auth,storage")', ','))
    order by 1" > "$B/row_counts.tsv"

step "File Storage (bucket publik)"
: > "$B/storage/manifest.tsv"
HAS_STORAGE="$(q "select count(*) from information_schema.tables where table_schema = 'storage' and table_name = 'objects'")"
if [ "$HAS_STORAGE" = "1" ]; then
  q "select b.id || E'\t' || b.public::text || E'\t' || o.name from storage.objects o join storage.buckets b on b.id = o.bucket_id where o.name is not null order by 1" > "$WORK/objects.tsv"
  fail=0; skipped=0; ok=0
  while IFS=$'\t' read -r bucket public name; do
    [ -n "$bucket" ] || continue
    case "/$name/" in */../*|*/./*) echo -e "$bucket\t$name\tdilewati_nama_tidak_aman" >> "$B/storage/manifest.tsv"; continue;; esac
    if [ "$public" != "true" ]; then skipped=$((skipped+1)); echo -e "$bucket\t$name\tdilewati_bucket_privat" >> "$B/storage/manifest.tsv"; continue; fi
    if [ -z "$SUPABASE_URL" ]; then echo -e "$bucket\t$name\tdilewati_tanpa_SUPABASE_URL" >> "$B/storage/manifest.tsv"; continue; fi
    enc="$(python3 -c 'import sys,urllib.parse; print("/".join(urllib.parse.quote(p, safe="") for p in sys.argv[1].split("/")))' "$bucket/$name")"
    dest="$B/storage/$bucket/$name"; mkdir -p "$(dirname "$dest")"
    if curl -sS --fail --retry 3 --max-time 120 -o "$dest" "$SUPABASE_URL/storage/v1/object/public/$enc" 2>/dev/null; then
      ok=$((ok+1)); echo -e "$bucket\t$name\tok" >> "$B/storage/manifest.tsv"
    else
      fail=$((fail+1)); rm -f "$dest"; echo -e "$bucket\t$name\tgagal" >> "$B/storage/manifest.tsv"
    fi
  done < "$WORK/objects.tsv"
  if [ "$fail" -gt 0 ]; then echo "Peringatan: sebagian file Storage gagal diunduh (rincian ada di dalam backup)."; fi
  if [ "$skipped" -gt 0 ]; then echo "Catatan: ada bucket privat yang tidak diunduh (rincian ada di dalam backup)."; fi
fi

step "Salinan repo lengkap (git bundle)"
if [ "$(git -C "$REPO_DIR" rev-parse --is-shallow-repository)" = "true" ]; then
  echo "Repo masih dangkal (shallow); riwayat lengkap dibutuhkan (fetch-depth: 0)." >&2; exit 1
fi
git -C "$REPO_DIR" bundle create "$B/repo.bundle" --all >/dev/null 2>&1
git clone -q "$B/repo.bundle" "$WORK/repo-check" >/dev/null 2>&1 && git -C "$WORK/repo-check" fsck --no-progress >/dev/null 2>&1
rm -rf "$WORK/repo-check"

step "Daftar isi + sidik sha256"
( cd "$B" && find . -type f ! -name SHA256SUMS -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS )
cat > "$B/README.txt" <<TXT
Backup NICHIYOUBI $STAMP (UTC)
Isi: schema.sql (struktur), data.sql (data), full.dump (pg_restore), roles.sql,
row_counts.tsv, storage/ (file bucket publik + manifest.tsv), repo.bundle (git clone repo.bundle).
Cara memulihkan: docs/BACKUP.md di repo.
TXT

step "Enkripsi (AES-256)"
OUT="$OUT_DIR/$NAME.tar.gpg"
tar -C "$WORK" -cf - "$NAME" | gpg --batch --yes --quiet --pinentry-mode loopback \
  --passphrase-fd 3 --symmetric --cipher-algo AES256 --s2k-digest-algo SHA512 --s2k-count 65011712 \
  -o "$OUT" 3<<<"$BACKUP_PASSPHRASE"

step "Uji buka ulang hasil enkripsi"
gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 3 -d "$OUT" 3<<<"$BACKUP_PASSPHRASE" | tar -tf - >/dev/null
( cd "$OUT_DIR" && sha256sum "$NAME.tar.gpg" > "$NAME.tar.gpg.sha256" )
echo "Selesai: $NAME.tar.gpg"
