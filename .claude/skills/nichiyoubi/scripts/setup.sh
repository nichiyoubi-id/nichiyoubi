#!/usr/bin/env bash
# Pasang kebutuhan skill. Aman dijalankan berulang.
set -euo pipefail
SKILL="$(cd "$(dirname "$0")/.." && pwd)"
DATA="${NY_DATA:-$HOME/.nichiyoubi}"
mkdir -p "$DATA/remotion" && cp -R "$SKILL/remotion/." "$DATA/remotion/" && cd "$DATA"
for c in node ffmpeg ffprobe python3; do command -v "$c" >/dev/null || { echo "Belum ada: $c. Pasang dulu lalu ulangi."; exit 1; }; done

[ -d remotion/node_modules/remotion ] || (cd remotion && PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install --no-audit --no-fund --loglevel=error)

[ -x venv/bin/python ] || python3 -m venv venv
venv/bin/pip install -q --disable-pip-version-check -r "$SKILL/scripts/requirements.txt"

mkdir -p model
F=model/blaze_face_short_range.tflite
[ -s $F ] || { curl -fsSL -o $F.tmp https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite && mv $F.tmp $F; }

# Penjernih wajah (Real-ESRGAN, lisensi BSD-3), diubah ke ONNX supaya tidak perlu torch. Opsional: gagal unduh tidak menghentikan pemasangan.
if [ ! -s model/jernih.onnx ]; then
  U=https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0; T="$(mktemp -d)"
  if curl -fsSL -o "$T/a.pth" $U/realesr-general-x4v3.pth && curl -fsSL -o "$T/b.pth" $U/realesr-general-wdn-x4v3.pth && venv/bin/python "$SKILL/scripts/konversi_esrgan.py" "$T/a.pth" "$T/b.pth" 0.5 "$T/jernih.onnx"; then mv "$T/jernih.onnx" model/; else echo "Model penjernih tidak terpasang; perintah jernih belum bisa dipakai."; fi
  rm -f "$T"/*; rmdir "$T"
fi

# MediaPipe di Linux tanpa desktop butuh libEGL/libGLES
if [ "$(uname)" = Linux ] && ! ldconfig -p | grep -q libEGL.so.1; then
  if [ "$(id -u)" = 0 ]; then apt-get update -qq >/dev/null 2>&1 || true; apt-get install -y -qq libegl1 libgles2 >/dev/null
  else echo "Jalankan: sudo apt-get install -y libegl1 libgles2"; fi
fi
echo "Siap. Terpasang di $DATA"
