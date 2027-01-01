"""Perjelas wajah: python jernih.py <folder kerja> [--kuat 0.7] [--contoh detik]
Real-ESRGAN (model umum, bukan pembuat wajah, jadi ciri wajah tidak berubah) pada bidang wajah; sisanya diperbesar biasa.
Hasil 2x ukuran rekaman: public/jernih-<nama video>."""
import argparse, json, os, pathlib, subprocess, sys, time
import numpy as np, onnxruntime as ort

A = argparse.ArgumentParser(); A.add_argument("kerja"); A.add_argument("--kuat", type=float, default=0.7); A.add_argument("--contoh", type=float); a = A.parse_args()
D = pathlib.Path(a.kerja); F = json.loads((D / "face.json").read_text()); nama = F.get("video", "video.mp4"); src = D / "public" / nama
W, H, cw = F["w"], F["h"], F["cropW"]; ch = cw * 920 / 1080
fps = eval(subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "stream=r_frame_rate", "-of", "csv=p=0", str(src)], text=True).strip().strip(","))
model = pathlib.Path(os.environ.get("NY_DATA", pathlib.Path.home() / ".nichiyoubi")) / "model" / "jernih.onnx"
if not model.exists(): sys.exit(f"Model belum ada: {model}. Jalankan setup.sh lagi.")
if min(W, H) >= 1400: sys.exit("Rekaman sudah setajam 2K/4K; tidak perlu diperjelas.")
s = ort.InferenceSession(str(model), providers=["CPUExecutionProvider"])
K = F["keys"]; kt = [k["t"] for k in K]; w, h = int(min(W, cw)) // 2 * 2, int(min(H, ch)) // 2 * 2
f = 32; r = lambda n: np.clip(np.minimum(np.arange(n) + .5, n - np.arange(n) - .5) / f, 0, 1)
tepi = (np.minimum.outer(r(h * 2), r(w * 2)))[..., None].astype(np.float32) * a.kuat
ss = ["-ss", str(a.contoh), "-t", "2"] if a.contoh is not None else []; t0 = a.contoh or 0
out = D / ("jernih-contoh.mp4" if ss else f"public/jernih-{nama}"); tmp = out.with_suffix(".tmp.mp4")
baca = subprocess.Popen(["ffmpeg", "-v", "error", *ss, "-i", str(src), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
besar = subprocess.Popen(["ffmpeg", "-v", "error", *ss, "-i", str(src), "-vf", f"scale={W*2}:{H*2}:flags=lanczos,format=rgb24", "-f", "rawvideo", "-"], stdout=subprocess.PIPE)
tulis = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W*2}x{H*2}", "-r", str(fps), "-i", "-", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:v", "libx264", "-preset", "veryfast", "-crf", "12", "-g", "30", "-movflags", "+faststart", str(tmp)], stdin=subprocess.PIPE)
n, mulai = 0, time.time()
while len(q := baca.stdout.read(W * H * 3)) == W * H * 3:
    g = np.frombuffer(besar.stdout.read(W * H * 12), np.uint8).reshape(H * 2, W * 2, 3).copy(); t = t0 + n / fps
    x = int(np.clip(np.interp(t, kt, [k["x"] for k in K]), 0, W - w)); y = int(np.clip(np.interp(t, kt, [k["y"] for k in K]), 0, H - h))
    p = np.frombuffer(q, np.uint8).reshape(H, W, 3)[y:y + h, x:x + w].transpose(2, 0, 1)[None].astype(np.float32) / 255
    z = s.run(None, {"x": p})[0][0].reshape(3, h * 2, 2, w * 2, 2).mean((2, 4)).clip(0, 1).transpose(1, 2, 0) * 255
    b = g[y * 2:(y + h) * 2, x * 2:(x + w) * 2]; b[:] = np.rint(b * (1 - tepi) + z * tepi).astype(np.uint8)
    tulis.stdin.write(g.tobytes()); n += 1
    if n % 100 == 0: print(f"{n} frame, {(time.time() - mulai) / n:.2f} dtk/frame", flush=True)
tulis.stdin.close()
if tulis.wait() or baca.wait() or besar.wait() or not n: sys.exit("gagal memperjelas video")
tmp.replace(out); print(f"{out} | {W*2}x{H*2}, {n} frame, {(time.time() - mulai) / n:.2f} dtk/frame")
