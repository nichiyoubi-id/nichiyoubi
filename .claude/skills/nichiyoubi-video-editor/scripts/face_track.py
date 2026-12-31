"""Lacak wajah -> face.json: jendela potong untuk layar bawah (1080x960) per waktu.

Skala tetap sepanjang video (tidak berdenyut), posisi mengikuti wajah dengan halus.
60px teratas layar bawah tertutup subtitle, jadi rambut selalu ditaruh di bawahnya.
"""
import json, os, subprocess, sys
from pathlib import Path
import numpy as np
import mediapipe as mp
from mediapipe.tasks.python import BaseOptions, vision

VW, VH, TUTUP = 1080, 960, 60
DATA = Path(os.environ.get("NYV_DATA") or Path.home() / ".nichiyoubi-video")
video, out = sys.argv[1], Path(sys.argv[2])
# Bagian tinggi layar bawah yang diisi kepala (rambut..dagu). 0.60 = kepala sampai dada; 0.72 = dekat.
RASIO = float(sys.argv[3]) if len(sys.argv) > 3 else 0.60
info = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "json", video]))["streams"][0]
W, H = info["width"], info["height"]
FPS = 10
k = min(1.0, 640 / max(W, H))
w, h = int(W * k) // 2 * 2, int(H * k) // 2 * 2
det = vision.FaceDetector.create_from_options(vision.FaceDetectorOptions(
    base_options=BaseOptions(model_asset_path=str(DATA / "model" / "blaze_face_short_range.tflite")), min_detection_confidence=0.5))
p = subprocess.Popen(["ffmpeg", "-v", "error", "-i", video, "-vf", f"fps={FPS},scale={w}:{h}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
kotak = []
while True:
    b = p.stdout.read(w * h * 3)
    if len(b) < w * h * 3:
        break
    im = np.frombuffer(b, np.uint8).reshape(h, w, 3).copy()
    r = det.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=im)).detections
    if r:
        f = max(r, key=lambda d: d.bounding_box.width * d.bounding_box.height).bounding_box
        kotak.append((f.origin_x / k, f.origin_y / k, f.width / k, f.height / k))
    else:
        kotak.append(None)
n = len(kotak)
ada = [i for i, b in enumerate(kotak) if b]
maxw = min(W, H * VW / VH)
if len(ada) < max(3, n * 0.1):
    print("PERINGATAN: wajah tidak ditemukan; memakai potongan tengah-atas.")
    cw = maxw
    data = {"w": W, "h": H, "cropW": cw, "found": 0, "keys": [{"t": 0, "x": (W - cw) / 2, "y": max(0, (H - cw * VH / VW) * 0.35)}]}
else:
    B = np.array([[np.interp(i, ada, [kotak[j][c] for j in ada]) for c in range(4)] for i in range(n)])
    fh = np.median(B[:, 3])
    # BlazeFace: alis sampai dagu. Rambut kira-kira 0.5x tinggi kotak di atasnya (terukur dari rekaman contoh).
    cx, atas, bawah = B[:, 0] + B[:, 2] / 2, B[:, 1] - 0.50 * B[:, 3], B[:, 1] + B[:, 3]
    kepala = np.percentile(bawah - atas, 90)
    muat = (VH - TUTUP) / VH
    ideal = kepala / (RASIO * muat) * VW / VH
    wajib = kepala / (0.92 * muat) * VW / VH       # batas: kepala tidak boleh terpotong
    cw = float(max(min(ideal, H * VW / VH), wajib, 540))  # boleh lebih lebar dari video: sisi disambung di bawah
    ch = cw * VH / VW
    pad = int(np.ceil(max(0, cw - W) / 2 + (0.06 * W if cw > W else 0))) // 2 * 2
    # sudah lebih lebar dari video: posisi datar dikunci supaya sambungan sisi tidak ikut bergeser
    x = cx - cw / 2 if not pad else np.full(n, np.clip(np.median(cx) - cw / 2, -pad, W + pad - cw))
    y = atas - ch * (TUTUP / VH) - (ch * muat - kepala) * 0.30
    # haluskan per potongan; lompatan besar = ganti shot, jangan diseret
    lompat = [0] + [i for i in range(1, n) if np.hypot(cx[i] - cx[i - 1], atas[i] - atas[i - 1]) > 0.16 * W] + [n]
    g = np.exp(-0.5 * (np.arange(-20, 21) / 7) ** 2); g /= g.sum()
    keys = []
    for a, b in zip(lompat, lompat[1:]):
        if b <= a:
            continue
        sx, sy = (np.convolve(np.pad(v[a:b], 20, "edge"), g, "valid") for v in (x, y))
        for i in range(b - a):
            keys.append({"t": round((a + i) / FPS, 3), "x": round(float(np.clip(sx[i], -pad, W + pad - cw)), 2), "y": round(float(np.clip(sy[i], 0, H - ch)), 2), **({"cut": 1} if i == 0 and a else {})})
    # periksa: wajah (alis..dagu + telinga) dan rambut di dalam jendela pada setiap sampel
    X, Y = np.array([q["x"] for q in keys]), np.array([q["y"] for q in keys])
    aman = (B[:, 0] >= X) & (B[:, 0] + B[:, 2] <= X + cw) & (bawah <= Y + ch) & (B[:, 1] >= Y + ch * TUTUP / VH)
    if pad:  # sambung sisi kiri-kanan dari piksel tepi, dihaluskan
        t, s = 20, pad + 24
        lebar = out.with_name("public") / "video-lebar.mp4"
        sisi = lambda i, o, px: f"[{i}]crop={t}:ih:{px}:0,scale={s}:ih:flags=bicubic,gblur=sigma=22:steps=2[{o}]"
        masker = out.with_name("masker.pgm")  # tepi video memudar 24px ke sambungan
        g1 = np.clip(np.minimum(np.arange(W), np.arange(W)[::-1]) / 24, 0, 1) * 255
        masker.write_bytes(f"P5 {W} {H} 255\n".encode() + np.tile(g1.astype(np.uint8), (H, 1)).tobytes())
        fc = (f"[0:v]split=3[a][b][m];{sisi('a', 'l', 0)};{sisi('b', 'r', f'iw-{t}')};[1:v]format=gray[mk];[m][mk]alphamerge[k];"
              f"[l]pad={W + 2 * pad}:{H}:0:0[bg];[bg][r]overlay={pad + W - 24}:0[bg2];[bg2][k]overlay={pad}:0:shortest=1,format=yuv420p[v]")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", video, "-loop", "1", "-i", str(masker), "-filter_complex", fc, "-map", "[v]", "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "15", "-g", "30", str(lebar)], check=True)
        for q in keys:
            q["x"] = round(q["x"] + pad, 2)
    data = {"video": "video-lebar.mp4" if pad else "video.mp4", "w": W + 2 * pad, "h": H, "cropW": round(cw, 2), "found": round(len(ada) / n, 3), "safe": round(float(aman.mean()), 3), "keys": keys}
    print(f"Wajah ditemukan di {len(ada)}/{n} sampel, utuh di {aman.mean():.0%}, zoom {VW / cw:.2f}x")
out.write_text(json.dumps(data), "utf-8")
