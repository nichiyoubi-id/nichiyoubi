#!/usr/bin/env bash
# Pasang kebutuhan skill. Aman dijalankan berulang.
set -euo pipefail
SKILL="$(cd "$(dirname "$0")/.." && pwd)"
DATA="${NYV_DATA:-$HOME/.nichiyoubi-video}"
mkdir -p "$DATA/remotion" && cp -R "$SKILL/remotion/." "$DATA/remotion/" && cd "$DATA"
for c in node ffmpeg ffprobe python3; do command -v "$c" >/dev/null || { echo "Belum ada: $c. Pasang dulu lalu ulangi."; exit 1; }; done

[ -d remotion/node_modules/remotion ] || (cd remotion && PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install --no-audit --no-fund --loglevel=error)

[ -x venv/bin/python ] || python3 -m venv venv
venv/bin/pip install -q --disable-pip-version-check -r "$SKILL/scripts/requirements.txt"

mkdir -p model
F=model/blaze_face_short_range.tflite
[ -s $F ] || { curl -fsSL -o $F.tmp https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite && mv $F.tmp $F; }

# MediaPipe di Linux tanpa desktop butuh libEGL/libGLES
if [ "$(uname)" = Linux ] && ! ldconfig -p | grep -q libEGL.so.1; then
  if [ "$(id -u)" = 0 ]; then apt-get update -qq >/dev/null 2>&1 || true; apt-get install -y -qq libegl1 libgles2 >/dev/null
  else echo "Jalankan: sudo apt-get install -y libegl1 libgles2"; fi
fi
echo "Siap. Terpasang di $DATA"
