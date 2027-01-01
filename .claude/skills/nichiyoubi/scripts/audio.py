#!/usr/bin/env python3
"""suara.json + public/suara.wav -> mix.wav (48 kHz, -14 LUFS).
Suara kreator hanya dibersihkan dan diratakan. Musik mati secara bawaan, sama seperti referensi; efek suara dibuat dari
kode (bebas lisensi). Musik: "musik": {"file": "lagu.mp3", "db": -18} di scenes.json."""
import json, re, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt
SR = 48000; W = sys.argv[1]; P = json.load(open(W + "/suara.json")); N = int(P["duration"] * SR); rg = np.random.default_rng(7)

def load(f, af="anull"):
    return np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-vn", "-ac", "1", "-ar", str(SR), "-af", af, "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).astype(float)
def flt(x, kind, f): return sosfilt(butter(2, f, kind, fs=SR, output="sos"), x)
def rms(x): e = np.sqrt(np.convolve(x ** 2, np.ones(2400) / 2400, "same")); return np.sqrt((x[e > e.max() * .12] ** 2).mean())
def fx(n):
    q = lambda d: np.arange(int(d * SR)) / SR
    if n == "whoosh": t = q(.5); z = rg.normal(size=len(t)); return (flt(z, "low", 900) * (1 - t * 2) + flt(flt(z, "high", 500), "low", 3200) * t * 2) * np.sin(np.pi * t / .5) ** 2 * .5
    if n == "tick": t = q(.05); return np.sin(2 * np.pi * 1900 * t) * np.exp(-t * 130) * .5 + flt(rg.normal(size=len(t)), "high", 3000) * np.exp(-t * 300) * .3
    if n == "pop": t = q(.14); return np.sin(2 * np.pi * (420 * t + 500 * t ** 2)) * np.exp(-t * 32) * .6
    if n == "pen": t = q(.3); return flt(flt(rg.normal(size=len(t)), "high", 2500), "low", 6500) * np.sin(np.pi * t / .3) * .25
    if n == "hit": t = q(1.2); return np.sin(2 * np.pi * (46 * t + 5 * (1 - np.exp(-t * 18)) / 1.5)) * np.exp(-t * 4) * .9
    sys.exit("GAGAL: efek tidak dikenal: " + n)

x = load(W + "/public/suara.wav", "highpass=f=75,afftdn=nr=6:nf=-45,acompressor=threshold=-20dB:ratio=2:attack=12:release=160")
voice = np.zeros(N); n = min(N, len(x)); voice[:n] = x[:n]; voice *= .12 / rms(voice); mix = voice.copy()
for s in P["sfx"]:
    y = fx(s["name"]) * .16 * s.get("gain", 1); i = int(max(0, s["at"] - (.18 if s["name"] == "whoosh" else 0)) * SR); m = min(len(y), N - i)
    if m > 0: mix[i:i + m] += y[:m]
if P["musik"]:
    m = np.resize(load(f"{W}/{P['musik']['file']}"), N); e = np.sqrt(np.convolve(voice[::48] ** 2, np.ones(250) / 250, "same")); e = np.pad(np.repeat(np.clip(e / .05, 0, 1), 48)[:N], (0, max(0, N - 48 * len(e))))
    f = int(min(1.4, P["duration"] / 4) * SR); m[-f:] *= np.linspace(1, 0, f) ** 1.5
    mix += m * (.12 * 10 ** (P["musik"].get("db", -18) / 20)) / (np.sqrt((m ** 2).mean()) + 1e-9) * (1.6 - .6 * e)
def ff(af): return subprocess.run(["ffmpeg", "-hide_banner", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-af", af, "-ac", "2", "-ar", str(SR), W + "/mix.wav"], input=mix.astype(np.float32).tobytes(), capture_output=True, check=True).stderr.decode()
I = lambda t: float(re.findall(r"I:\s+(-?[\d.]+) LUFS", t)[-1])
M = "ebur128=framelog=quiet"; g = 0.0  # naikkan ke -14 LUFS, puncak ditahan limiter; dua putaran karena limiter memakan sedikit volume
for _ in range(3):
    g += -14 - I(ff(f"volume={g:.2f}dB,alimiter=limit=.79:level=false:attack=3:release=60,{M}"))
ff(f"volume={g:.2f}dB,alimiter=limit=.79:level=false:attack=3:release=60")
