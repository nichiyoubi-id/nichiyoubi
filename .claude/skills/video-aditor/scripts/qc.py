#!/usr/bin/env python3
"""Periksa hasil: python3 qc.py <folder-kerja> <final.mp4>  -> LULUS/GAGAL + lembar gambar qc.jpg yang wajib dilihat."""
import json, subprocess, sys, re
import cv2
W, F = sys.argv[1:3]; P = json.load(open(W + "/project.json")); bad = []
j = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", F], capture_output=True).stdout)
v = [s for s in j["streams"] if s["codec_type"] == "video"][0]; a = [s for s in j["streams"] if s["codec_type"] == "audio"]
T = P["scenes"][-1]["to"]; d = float(j["format"]["duration"])
if (v["width"], v["height"]) != (1080, 1920): bad.append("ukuran bukan 1080x1920")
if abs(d - T) > .15: bad.append(f"durasi {d:.2f}, rencana {T}")
if not a: bad.append("tidak ada suara")
e = subprocess.run(["ffmpeg", "-hide_banner", "-i", F, "-vf", "scale=270:-1,blackdetect=d=0.1:pix_th=0.05,freezedetect=n=0.0005:d=1.5", "-af", "ebur128=peak=true:framelog=quiet", "-f", "null", "-"], capture_output=True, text=True).stderr
I = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", e)[-1]); tp = float(re.findall(r"Peak:\s+(-?[\d.]+) dBFS", e)[-1])
if not -15 <= I <= -13: bad.append(f"loudness {I} LUFS")
if tp > -.9: bad.append(f"puncak {tp} dBTP")
if "black_start" in e: bad.append("ada layar hitam: " + ", ".join(re.findall(r"black_start:([\d.]+)", e)))
if "freeze_start" in e: bad.append("gambar diam > 1,5 dtk di: " + ", ".join(re.findall(r"freeze_start: ([\d.]+)", e)))
n = 24; fr = []; cap = cv2.VideoCapture(F)
for i in range(n):
    cap.set(cv2.CAP_PROP_POS_MSEC, (i + .5) * d / n * 1000); ok, im = cap.read(); im = cv2.resize(im, (270, 480)); cv2.putText(im, f"{(i+.5)*d/n:.1f}", (6, 472), 0, .6, (0, 255, 255), 2); fr.append(im)
cv2.imwrite(W + "/qc.jpg", cv2.vconcat([cv2.hconcat(fr[k:k + 8]) for k in range(0, n, 8)]))
print(f"{v['width']}x{v['height']} {v['avg_frame_rate']} fps, {d:.2f} dtk, {I} LUFS, puncak {tp} dBTP, {float(j['format']['size'])/1e6:.1f} MB")
print("Periksa sendiri di qc.jpg: wajah kreator tidak muncul lagi setelah detik %.1f, teks tidak terpotong." % P["scenes"][0]["to"])
print("GAGAL: " + "; ".join(bad) if bad else "LULUS"); sys.exit(bool(bad))
