#!/usr/bin/env bash
# Memulihkan backup NICHIYOUBI ke proyek Supabase BARU yang masih kosong.
# Pemakaian:
#   BACKUP_PASSPHRASE='...' TARGET_DB_URL='postgresql://...' scripts/backup/restore.sh nichiyoubi-backup-XXXX.tar.gpg
# Tambahkan DRY_RUN=1 untuk hanya membuka dan memeriksa backup tanpa menyentuh database.
set -euo pipefail
umask 077
FILE="${1:?pakai: restore.sh <file .tar.gpg>}"
: "${BACKUP_PASSPHRASE:?BACKUP_PASSPHRASE belum diisi}"
PGBIN="${PGBIN:-}"
DIR="${RESTORE_DIR:-$(mktemp -d)}"

echo "== Membuka enkripsi ke $DIR"
if ! gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 3 -d -o "$DIR/backup.tar" "$FILE" 3<<<"$BACKUP_PASSPHRASE" 2>/dev/null; then
  echo "Gagal membuka enkripsi. Periksa passphrase dan filenya." >&2; exit 1
fi
tar -C "$DIR" -xf "$DIR/backup.tar" && rm -f "$DIR/backup.tar"
B="$(find "$DIR" -mindepth 1 -maxdepth 1 -type d -name 'nichiyoubi-backup-*' | head -1)"
echo "== Memeriksa sidik sha256"
( cd "$B" && sha256sum --quiet -c SHA256SUMS )
echo "Isi backup baik: $B"
if [ "${DRY_RUN:-0}" = "1" ]; then echo "DRY_RUN=1: database tidak disentuh."; exit 0; fi

: "${TARGET_DB_URL:?TARGET_DB_URL belum diisi}"
PSQL=("${PGBIN}psql" "$TARGET_DB_URL" -X -q -v ON_ERROR_STOP=1)
echo "== Memastikan database tujuan masih kosong"
n="$("${PSQL[@]}" -t -A -c "select count(*) from information_schema.tables where table_schema = 'public'")"
if [ "$n" != "0" ]; then
  echo "Database tujuan sudah punya tabel di skema public. Pemulihan dihentikan supaya data lama tidak tertimpa." >&2
  echo "Pakai proyek Supabase baru yang kosong." >&2
  exit 1
fi

echo "== Memulihkan role, struktur, lalu data (satu transaksi; gagal = tidak ada yang berubah)"
"${PSQL[@]}" --single-transaction -o /dev/null \
  -f "$B/roles.sql" \
  -f "$B/schema.sql" \
  -c 'SET session_replication_role = replica' \
  -f "$B/data.sql"

echo "== Membandingkan jumlah baris"
bad=0
while IFS=$'\t' read -r tbl cnt; do
  [ -n "$tbl" ] || continue
  sch="${tbl%%.*}"; rel="${tbl#*.}"
  got="$("${PSQL[@]}" -t -A -c "select count(*) from \"$sch\".\"$rel\"" 2>/dev/null || echo "?")"
  if [ "$got" != "$cnt" ]; then echo "BEDA $tbl: backup $cnt, sekarang $got"; bad=1; fi
done < "$B/row_counts.tsv"
if [ "$bad" = "0" ]; then echo "Semua jumlah baris sama."; fi
echo "File Storage ada di $B/storage (unggah ulang lewat dashboard Supabase > Storage, bucket dan path yang sama)."
echo "Kode situs: git clone $B/repo.bundle nichiyoubi"
