#!/usr/bin/env bash
# Kemas skill ini menjadi plugin: bash kemas.sh <folder-tujuan>
set -euo pipefail
SKILL="$(cd "$(dirname "$0")/.." && pwd)"; N=nichiyoubi-video-editor; OUT="${1:?beri folder tujuan}/$N"
[ -e "$OUT" ] && { echo "Sudah ada: $OUT"; exit 1; }
mkdir -p "$OUT/.claude-plugin" "$OUT/skills/$N"
(cd "$SKILL" && tar cf - --exclude=node_modules --exclude=.venv --exclude=model --exclude=__pycache__ .) | tar xf - -C "$OUT/skills/$N"
cat > "$OUT/.claude-plugin/plugin.json" <<'J'
{
  "name": "nichiyoubi-video-editor",
  "version": "1.1.0",
  "description": "Edit video talking-head NichiYoubi jadi video split-screen 1080x1920: layar atas mockup HP dengan tampilan asli nichiyoubi.my.id yang bergerak sesuai ucapan, layar bawah video asli kepala sampai dada, subtitle di garis tengah."
}
J
echo "$OUT"
