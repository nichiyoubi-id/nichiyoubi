"""Lacak wajah -> face.json: jendela potong untuk layar bawah  per waktu.

Dua bingkai: setengah bawah 1080x920 (tata bagi) dan layar penuh 1080x1920 (tata wajah).
Skala tetap sepanjang video (tidak berdenyut), posisi mengikuti wajah dengan halus.
"ruang" = jarak rambut dari tepi atas di layar penuh: tempat judul dan kartu.
"""
import json, os, subprocess, sys
from pathlib import Path
import numpy as np
import mediapipe as mp
from mediapipe.tasks.python import BaseOptions, vision

VW, VH, ATAS = 1080, 920, 0.09  # rambut 9% di bawah garis bagi, sesuai referensi
DATA = Path(os.environ.get("NY_DATA") or Path.home() / ".nichiyoubi")
video, out = sys.argv[1], Path(sys.argv[2])
# Bagian tinggi layar bawah yang diisi kepala (rambut..dagu). 0.42 = referensi, kepala sampai dada; 0.60 = dekat.
RASIO = float(sys.argv[3]) if len(sys.argv) > 3 else None
info = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "json", video]))["streams"][0]
W, H = info["width"], info["height"]
FPS = 10
k = min(1.0, 640 / max(W, H))
w, h = int(W * k) // 2 * 2, int(H * k) // 2 * 2
det = vision.FaceDetector.create_from_options(vision.FaceDetectorOptions(
    base_options=BaseOptions(model_asset_path=str(DATA / "model" / "blaze_face_short_range.tflite")), min_detection_confidence=0.5))
p = subprocess.Popen(["ffmpeg", "-v", "error", "-i", video, "-vf", f"fps={FPS},scale={w}:{h}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
kotak, terang = [], []
while True:
    b = p.stdout.read(w * h * 3)
    if len(b) < w * h * 3:
        break
    im = np.frombuffer(b, np.uint8).reshape(h, w, 3).copy()
    terang.append(im[: h // 5].mean())
    r = det.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=im)).detections
    if r:
        f = max(r, key=lambda d: d.bounding_box.width * d.bounding_box.height).bounding_box
        kotak.append((f.origin_x / k, f.origin_y / k, f.width / k, f.height / k))
    else:
        kotak.append(None)
n = len(kotak)
ada = [i for i, b in enumerate(kotak) if b]
cw_maks = min(W, H * VW / VH)
fw = min(W, H * 9 / 16); fh_ = fw * 16 / 9  # layar penuh 9:16
if len(ada) < max(3, n * 0.1):
    print("PERINGATAN: wajah tidak ditemukan; memakai potongan tengah. Periksa intip.jpg.")
    cw = cw_maks
    data = {"w": W, "h": H, "cropW": cw, "fullW": fw, "found": 0, "safe": 0, "ruang": 600, "dagu": 1030, "latar": "terang",
            "keys": [{"t": 0, "x": (W - cw) / 2, "y": max(0, (H - cw * VH / VW) * 0.45), "fx": (W - fw) / 2, "fy": (H - fh_) / 2}]}
else:
    B = np.array([[np.interp(i, ada, [kotak[j][c] for j in ada]) for c in range(4)] for i in range(n)])
    # BlazeFace: alis sampai dagu. Rambut kira-kira 0.5x tinggi kotak di atasnya (terukur dari rekaman contoh).
    cx, atas, bawah = B[:, 0] + B[:, 2] / 2, B[:, 1] - 0.50 * B[:, 3], B[:, 1] + B[:, 3]
    kepala = np.percentile(bawah - atas, 90)
    lebar = lambda r: kepala / r * VW / VH
    # Bawaan: sejauh referensi kalau rekamannya cukup lebar. Direkam terlalu dekat: kepala paling besar 0.72, sisi disambung.
    cw = lebar(RASIO) if RASIO else max(min(lebar(0.42), cw_maks), lebar(0.72))
    cw = float(min(max(cw, 540), H * VW / VH)); ch = cw * VH / VW
    pad = int(np.ceil((cw - W) / 2 + 0.06 * W)) // 2 * 2 if cw > W else 0
    x, y = cx - cw / 2 if not pad else np.full(n, np.clip(np.median(cx) - cw / 2, -pad, W + pad - cw)), atas - ch * ATAS
    fx, fy = cx - fw / 2, np.full(n, np.clip(np.median(atas) - fh_ * 0.337, 0, H - fh_))
    # haluskan per potongan; lompatan besar = ganti shot, jangan diseret
    lompat = [0] + [i for i in range(1, n) if np.hypot(cx[i] - cx[i - 1], atas[i] - atas[i - 1]) > 0.16 * W] + [n]
    g = np.exp(-0.5 * (np.arange(-20, 21) / 7) ** 2); g /= g.sum(); keys = []
    for a, b in zip(lompat, lompat[1:]):
        if b <= a: continue
        sx, sy, sf = (np.convolve(np.pad(v[a:b], 20, "edge"), g, "valid") for v in (x, y, fx))
        for i in range(b - a):
            keys.append({"t": round((a + i) / FPS, 3), "x": round(float(np.clip(sx[i], -pad, W + pad - cw)), 2), "y": round(float(np.clip(sy[i], 0, H - ch)), 2), "fx": round(float(np.clip(sf[i], 0, W - fw)), 2), "fy": round(float(fy[i]), 2), **({"cut": 1} if i == 0 and a else {})})
    X, Y = np.array([q["x"] for q in keys]), np.array([q["y"] for q in keys])
    aman = (B[:, 0] >= X) & (B[:, 0] + B[:, 2] <= X + cw) & (bawah <= Y + ch) & (B[:, 1] >= Y)
    if pad:  # sambung sisi kiri-kanan dari piksel tepi, dihaluskan
        t, s = 20, pad + 24
        keluar = out.with_name("public") / "video-lebar.mp4"
        sisi = lambda i, o, px: f"[{i}]crop={t}:ih:{px}:0,scale={s}:ih:flags=bicubic,gblur=sigma=22:steps=2[{o}]"
        masker = out.with_name("masker.pgm")  # tepi video memudar 24px ke sambungan
        g1 = np.clip(np.minimum(np.arange(W), np.arange(W)[::-1]) / 24, 0, 1) * 255
        masker.write_bytes(f"P5 {W} {H} 255\n".encode() + np.tile(g1.astype(np.uint8), (H, 1)).tobytes())
        fc = (f"[0:v]split=3[a][b][m];{sisi('a', 'l', 0)};{sisi('b', 'r', f'iw-{t}')};[1:v]format=gray[mk];[m][mk]alphamerge[k];"
              f"[l]pad={W + 2 * pad}:{H}:0:0[bg];[bg][r]overlay={pad + W - 24}:0[bg2];[bg2][k]overlay={pad}:0:shortest=1,setsar=1,format=yuv420p[v]")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", video, "-loop", "1", "-i", str(masker), "-filter_complex", fc, "-map", "[v]", "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "15", "-g", "30", str(keluar)], check=True)
        for q in keys:
            q["x"], q["fx"] = round(q["x"] + pad, 2), round(q["fx"] + pad, 2)
    s = 1080 / fw; ruang, dagu = (np.percentile(atas, 8) - fy[0]) * s, (np.percentile(bawah, 92) - fy[0]) * s
    data = {"video": "video-lebar.mp4" if pad else "video.mp4", "w": W + 2 * pad, "h": H, "cropW": round(cw, 2), "fullW": round(fw, 2), "found": round(len(ada) / n, 3), "safe": round(float(aman.mean()), 3), "ruang": round(float(ruang)), "dagu": round(float(dagu)), "latar": "terang" if np.median(terang) > 120 else "gelap", "keys": keys}
    print(f"Wajah ditemukan di {len(ada)}/{n} sampel, utuh di {aman.mean():.0%}. Ruang di atas rambut {ruang:.0f}px dari 1920" + ("" if ruang >= 470 else " (sempit: judul dan kartu pindah ke dada)") + (f". Rekaman terlalu dekat: sisi kiri-kanan layar bagi disambung {pad}px" if pad else ""))
out.write_text(json.dumps(data), "utf-8")
