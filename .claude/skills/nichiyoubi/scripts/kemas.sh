#!/usr/bin/env bash
# Kemas skill menjadi satu berkas siap unggah: bash kemas.sh <folder-tujuan>
set -euo pipefail
SKILL="$(cd "$(dirname "$0")/.." && pwd)"; OUT="$(cd "${1:?beri folder tujuan}" && pwd)/nichiyoubi.skill"
[ -e "$OUT" ] && { echo "Sudah ada: $OUT"; exit 1; }
cd "$SKILL/.." && zip -qr "$OUT" nichiyoubi -x '*/node_modules/*' '*/__pycache__/*' '*/.venv/*' '*/.DS_Store'
echo "$OUT"
