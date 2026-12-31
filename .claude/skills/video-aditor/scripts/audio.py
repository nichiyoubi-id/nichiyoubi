#!/usr/bin/env python3
"""Campur suara: python3 audio.py <folder-kerja>  ->  mix.wav (48 kHz, -14 LUFS, puncak <= -1 dBTP)
Suara kreator hanya dibersihkan (potong gemuruh, redam noise ringan, ratakan volume). Nada dan tempo tidak diubah.
Musik dan efek suara dibuat dari kode, jadi bebas lisensi. Lagu sendiri: "music": {"file": "lagu.mp3"}."""
import json, subprocess, sys, re
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
SR = 48000; W = sys.argv[1]; P = json.load(open(W + "/project.json")); T = P["scenes"][-1]["to"]; N = int(T * SR)
rg = np.random.default_rng(7)

def load(f, af="anull", a=None, b=None):
    cut = (["-ss", str(a)] if a else []) + (["-t", str(b - (a or 0))] if b else [])
    raw = subprocess.run(["ffmpeg", "-v", "error", *cut, "-i", f, "-vn", "-ac", "1", "-ar", str(SR), "-af", af, "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(float)
def flt(x, kind, f, o=2): return sosfilt(butter(o, f, kind, fs=SR, output="sos"), x)
def add(buf, x, at, g=1.0):
    i = int(at * SR); j = max(0, -i); i = max(0, i); n = min(len(x) - j, len(buf) - i)
    if n > 0: buf[i:i + n] += x[j:j + n] * g
def speech_rms(x):
    e = np.sqrt(np.convolve(x ** 2, np.ones(2400) / 2400, "same")); return np.sqrt((x[e > e.max() * .12] ** 2).mean())

# --- suara
voice = np.zeros(N)
for s in P["speech"]:
    af = "highpass=f=75," + (s.get("clean") or "afftdn=nr=6:nf=-45") + ",acompressor=threshold=-20dB:ratio=2:attack=12:release=160"
    x = load(f"{W}/{s['audio']}", af, s.get("in", 0), s.get("out"))
    f = min(len(x) // 4, int(.03 * SR)); r = np.linspace(0, 1, f); x[:f] *= r; x[-f:] *= r[::-1]
    add(voice, x * (.12 / speech_rms(x)) * s.get("gain", 1), s["at"])

# --- musik: dokumenter tenang. mood per bagian: calm / tense / lift
def hz(n): return 440 * 2 ** ((n - 69) / 12)
def bed():
    out = np.zeros(N); m = P.get("music", {}); bpm = m.get("bpm", 92); beat = 60 / bpm; bar = beat * 4
    secs = m.get("moods", [{"from": 0, "mood": "calm"}]); mood = lambda t: [s["mood"] for s in secs if s["from"] <= t + .01][-1]
    CH = {"calm": [[45, 57, 64, 67], [41, 57, 60, 64], [48, 55, 64, 67], [43, 55, 62, 69]], "tense": [[45, 57, 60, 63], [44, 56, 59, 65]], "lift": [[41, 57, 60, 67], [43, 55, 62, 67], [48, 60, 64, 67], [48, 60, 67, 71]]}
    t, k = 0.0, 0
    while t < T:
        md = mood(t); ch = CH[md][k % len(CH[md])]; n = int((bar + 1.2) * SR); x = np.arange(n) / SR
        env = np.minimum(x / .5, 1) * np.minimum((bar + 1.2 - x) / 1.2, 1); pad = np.zeros(n)
        for h in ch[1:]:
            for d in (-.07, .07):
                ph = 2 * np.pi * hz(h + d) * x; pad += np.sin(ph) + .33 * np.sin(2 * ph) + .14 * np.sin(3 * ph)
        add(out, flt(pad * env, "low", 1500 if md != "tense" else 900), t, .028)
        b = np.sin(2 * np.pi * hz(ch[0] - 12) * x) + .4 * np.sin(2 * np.pi * hz(ch[0]) * x); add(out, b * env, t, .06)
        for i in range(8):                                   # denyut lembut
            at = t + i * beat / 2; q = np.arange(int(.32 * SR)) / SR; nt = ch[1 + (i * 2) % 3] + 12
            if md == "tense" and i % 2: continue
            add(out, np.sin(2 * np.pi * hz(nt) * q + .8 * np.sin(4 * np.pi * hz(nt) * q)) * np.exp(-q * 13), at, .035 if md != "lift" else .05)
        for i in range(4):
            q = np.arange(int(.25 * SR)) / SR
            if i % 2 == 0: add(out, np.sin(2 * np.pi * (48 * q + 9 * (1 - np.exp(-q * 30)) / 3)) * np.exp(-q * 15), t + i * beat, .16 if md != "calm" else .1)
            if md == "lift": z = flt(rg.normal(size=int(.05 * SR)), "high", 7000); add(out, z * np.exp(-np.arange(len(z)) / SR * 80), t + (i + .5) * beat, .03)
        t += bar; k += 1
    ir = rg.normal(size=int(1.6 * SR)) * np.exp(-np.arange(int(1.6 * SR)) / SR * 4); ir = flt(ir, "low", 3500); ir /= np.sqrt((ir ** 2).sum())
    return out + .3 * fftconvolve(out, ir)[:N]

m = P.get("music", {})
if m.get("off"): music = np.zeros(N)
elif m.get("file"): x = load(f"{W}/{m['file']}"); music = np.resize(x, N)
else: music = bed()
f = int(1.4 * SR); music[-f:] *= np.linspace(1, 0, f) ** 1.5; music[:2400] *= np.linspace(0, 1, 2400)

# --- efek suara
def fx(name):
    if name == "whoosh":
        q = np.arange(int(.5 * SR)) / SR; z = rg.normal(size=len(q)); a = flt(z, "low", 900); b = flt(flt(z, "high", 500), "low", 3200); w = np.sin(np.pi * q / .5) ** 2; return (a * (1 - q * 2) + b * q * 2) * w * .5
    if name == "tick":
        q = np.arange(int(.05 * SR)) / SR; return np.sin(2 * np.pi * 1900 * q) * np.exp(-q * 130) * .5 + flt(rg.normal(size=len(q)), "high", 3000) * np.exp(-q * 300) * .3
    if name == "pop":
        q = np.arange(int(.14 * SR)) / SR; return np.sin(2 * np.pi * (420 * q + 500 * q ** 2)) * np.exp(-q * 32) * .6
    if name == "stamp":
        q = np.arange(int(.3 * SR)) / SR; return np.sin(2 * np.pi * 85 * q) * np.exp(-q * 20) + flt(rg.normal(size=len(q)), "low", 1800) * np.exp(-q * 45) * .6
    if name == "hit":
        q = np.arange(int(1.2 * SR)) / SR; return np.sin(2 * np.pi * (46 * q + 5 * (1 - np.exp(-q * 18)) / 1.5)) * np.exp(-q * 4) * .9 + flt(rg.normal(size=len(q)), "low", 600) * np.exp(-q * 9) * .4
    if name == "warn":
        q = np.arange(int(.5 * SR)) / SR; return (np.sin(2 * np.pi * 196 * q) + np.sin(2 * np.pi * 207.6 * q)) * np.exp(-q * 7) * .35
    if name == "pen":
        q = np.arange(int(.22 * SR)) / SR; return flt(flt(rg.normal(size=len(q)), "high", 2500), "low", 6500) * np.sin(np.pi * q / .22) * .25
    if name == "key": return fx("tick") * .6
    raise SystemExit("GAGAL: efek tidak dikenal: " + name)
sfx = np.zeros(N)
for s in P.get("sfx", []): add(sfx, fx(s["name"]), s["at"] - (.18 if s["name"] == "whoosh" else 0), .22 * s.get("gain", 1))

# --- musik turun saat ada suara
e = np.sqrt(np.convolve(voice[::48] ** 2, np.ones(250) / 250, "same")); e = np.repeat(np.clip(e / .05, 0, 1), 48)[:N]; e = np.pad(e, (0, N - len(e)))
music *= (.12 * 10 ** (m.get("db", -15) / 20)) / (np.sqrt((music ** 2).mean()) + 1e-9) * (1.7 - .7 * e)
mix = voice + music + sfx
def ff(af): return subprocess.run(["ffmpeg", "-hide_banner", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-af", af, "-ac", "2", "-ar", str(SR), W + "/mix.wav"], input=mix.astype(np.float32).tobytes(), capture_output=True, check=True).stderr.decode()
L = "loudnorm=I=-14:TP=-1.5:LRA=11"; j = json.loads(re.search(r"\{[^{}]*\}\s*$", ff("alimiter=limit=.7:level=false," + L + ":print_format=json")).group(0))
ff(f"alimiter=limit=.7:level=false,{L}:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true")
print("SELESAI mix.wav, suara vs musik %.1f dB" % (20 * np.log10(speech_rms(voice) / np.sqrt((music[e > .5] ** 2).mean()))))
