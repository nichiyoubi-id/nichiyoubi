"""Audio -> transcript.json (kalimat + waktu per kata).

Mesin 1: faster-whisper (waktu per kata asli). Model diunduh dari huggingface.co.
Mesin 2: sherpa-onnx Whisper turbo dari GitHub Releases, dipakai kalau huggingface.co tidak bisa dibuka.
         Waktunya per kalimat; waktu per kata ditaksir dari panjang kata di bagian yang bersuara.
Kalau ada script.txt, ejaan mengikuti naskah dan waktunya mengikuti suara.
"""
import argparse, difflib, json, os, re, subprocess, sys, tarfile, time, urllib.request, wave
from pathlib import Path
import numpy as np

os.environ.setdefault("HF_HUB_DISABLE_XET", "1")  # unduhan HTTP biasa; jalur Xet butuh host tambahan dan lama gagalnya
DATA = Path(os.environ.get("NY_DATA") or Path.home() / ".nichiyoubi")
SR = 16000
# Salah dengar yang umum. Kunci: regex huruf kecil.
KAMUS = [
    (r"\bnichi ?you?bi\b", "NichiYoubi"),
    (r"\bnichi ?you?bi ?\.? ?(me|mei|mai|may|my) ?\.? ?id\b", "nichiyoubi.my.id"), (r"\bi\.?m\.? (japan|jepang)\b", "IM Japan"),
    (r"\btokutei gin(o|ou|oh|au)\b", "Tokutei Ginou"), (r"\bikusei s(h|y)u?ro(u)?\b", "Ikusei Shuro"),
    (r"\bgin(o|ou) jiss?h?y?u+\b", "Ginou Jisshu"), (r"\bdisnaker\b", "Disnaker"), (r"\bjlpt\b", "JLPT"),
]


def kamus(t):
    for a, b in KAMUS:
        t = re.sub(a, b, t, flags=re.I)
    return t


def baca(wav):
    w = wave.open(str(wav))
    return np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768


def rms(x, hop=160):
    n = len(x) // hop
    return np.sqrt((x[: n * hop].reshape(n, hop) ** 2).mean(1) + 1e-12)


def pakai_faster(wav, model):
    from faster_whisper import WhisperModel
    for coba in range(3):
        try:
            m = WhisperModel(model, device="auto", compute_type="int8")
            break
        except Exception as e:
            if "429" not in str(e) or coba == 2:
                raise
            tunggu = min(60, int((re.search(r"Retry after (\d+)", str(e)) or [0, 20])[1]) + 3)
            print(f"Hugging Face sedang membatasi unduhan; coba lagi {tunggu} detik lagi.", flush=True)
            time.sleep(tunggu)
    segs, _ = m.transcribe(baca(wav), language="id", word_timestamps=True, vad_filter=True, beam_size=5,
                           initial_prompt="NichiYoubi, IM Japan, Tokutei Ginou, Ikusei Shuro, JLPT N4.")
    out = []
    for s in segs:
        ws = [{"w": w.word.strip(), "s": w.start, "e": w.end} for w in s.words or [] if w.word.strip()]
        rapat = []
        for w in ws:  # Whisper memecah "tahap-tahapan" dan "my.id" jadi beberapa token
            if rapat and re.match(r"[-.]\w", w["w"]):
                rapat[-1] = {**rapat[-1], "w": rapat[-1]["w"] + w["w"], "e": w["e"]}
            else:
                rapat.append(w)
        if rapat:
            out.append(rapat)
    return out


def sebar(kata, a, b, en, ambang):
    """Bagi waktu a..b ke setiap kata, sebanding panjangnya, hanya di bagian bersuara."""
    i0, i1 = int(a * 100), max(int(b * 100), int(a * 100) + 1)
    aktif = (en[i0:i1] > ambang).astype(float) + 0.02
    kum = np.concatenate([[0], np.cumsum(aktif)]) / aktif.sum()
    berat = np.array([len(re.sub(r"\W", "", k)) + 1.2 if not re.search(r"\d", k) else 4 * len(re.sub(r"\D", "", k)) + 2 for k in kata], float)
    batas = np.concatenate([[0], np.cumsum(berat)]) / berat.sum()
    t = np.interp(batas, kum, np.linspace(a, b, len(kum)))
    return [{"w": k, "s": float(t[i]), "e": float(t[i + 1])} for i, k in enumerate(kata)]


def pakai_sherpa(wav):
    import sherpa_onnx
    d = DATA / "model" / "sherpa-onnx-whisper-turbo"
    if not d.exists():
        url = "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-whisper-turbo.tar.bz2"
        print("Mengunduh model Whisper turbo (538 MB, sekali saja)...", flush=True)
        d.parent.mkdir(exist_ok=True)
        tmp = d.parent / "turbo.tar.bz2"
        urllib.request.urlretrieve(url, tmp)
        with tarfile.open(tmp) as t:
            t.extractall(d.parent, filter="data")
        tmp.unlink()
    p = str(d / "turbo")
    r = sherpa_onnx.OfflineRecognizer.from_whisper(p + "-encoder.int8.onnx", p + "-decoder.int8.onnx", p + "-tokens.txt",
                                                   language="id", num_threads=4, enable_segment_timestamps=True)
    x = baca(wav)
    en = rms(x)
    ambang = max(np.percentile(en, 95) * 0.08, 1e-4)
    out, pos = [], 0.0
    total = len(x) / SR
    while pos < total - 0.3:
        akhir = min(pos + 28, total)
        if akhir < total:  # potong di titik paling sunyi supaya kata tidak terbelah
            a = int((akhir - 8) * 100)
            halus = np.convolve(en[a:int(akhir * 100)], np.ones(20) / 20, "same")
            akhir = (a + int(halus.argmin())) / 100
        s = r.create_stream()
        s.accept_waveform(SR, x[int(pos * SR):int(akhir * SR)])
        r.decode_stream(s)
        q = s.result
        mulai, teks, dur = q.segment_timestamps, q.segment_texts, q.segment_durations
        for i, t in enumerate(teks):
            kata = t.split()
            if not kata:
                continue
            a = pos + mulai[i]
            b = pos + (mulai[i + 1] if i + 1 < len(mulai) else (mulai[i] + dur[i] if i < len(dur) and dur[i] > 0 else akhir - pos))
            out.append(sebar(kata, a, min(max(b, a + 0.2), akhir), en, ambang))
        pos = akhir
    return out


def norm(w):
    return re.sub(r"[^\w]", "", w.lower())


def ikut_naskah(segs, naskah):
    """Ganti ejaan hasil dengar dengan naskah; waktu tetap dari suara."""
    dengar = [w for s in segs for w in s]
    asli = naskah.split()
    sm = difflib.SequenceMatcher(None, [norm(w["w"]) for w in dengar], [norm(w) for w in asli], autojunk=False)
    if sm.ratio() < 0.6:
        print(f"PERINGATAN: naskah hanya {sm.ratio():.0%} mirip dengan ucapan. Naskah diabaikan, pakai hasil Whisper.")
        return segs
    out = []
    for op, a0, a1, b0, b1 in sm.get_opcodes():
        if op == "equal":
            out += [{**dengar[a0 + k], "w": asli[b0 + k]} for k in range(a1 - a0)]
        elif op == "replace":
            s, e = dengar[a0]["s"], dengar[a1 - 1]["e"]
            n = b1 - b0
            out += [{"w": asli[b0 + k], "s": s + (e - s) * k / n, "e": s + (e - s) * (k + 1) / n} for k in range(n)]
        elif op == "delete":  # diucapkan tetapi tidak ada di naskah: tetap tampil
            out += dengar[a0:a1]
        elif b1 - b0 == 1 and norm(asli[b0]) in ("sampai", "hingga") and out and a0 < len(dengar) and re.search(r"\d", out[-1]["w"]) and re.search(r"\d", dengar[a0]["w"]):
            # "1 sampai 2" ditulis Whisper sebagai "1-2": katanya memang diucapkan
            s, e = out[-1]["s"], dengar[a0]["e"]
            out[-1] = {**out[-1], "e": s + (e - s) * 0.3}
            out.append({"w": asli[b0], "s": s + (e - s) * 0.3, "e": s + (e - s) * 0.7})
            dengar[a0] = {**dengar[a0], "s": s + (e - s) * 0.7}
        # insert lain: ada di naskah tetapi tidak diucapkan -> jangan ditampilkan
    hasil, kini = [], []
    for i, w in enumerate(out):
        kini.append(w)
        if re.search(r"[.?!]$", w["w"]) or (i + 1 < len(out) and out[i + 1]["s"] - w["e"] > 0.6):
            hasil.append(kini)
            kini = []
    return hasil + ([kini] if kini else [])


def rapikan(seg):
    """Terapkan kamus tanpa kehilangan waktu per kata."""
    teks = kamus(" ".join(w["w"] for w in seg)).split()
    if len(teks) == len(seg):
        return [{**w, "w": t} for w, t in zip(seg, teks)]
    return ikut_naskah([seg], " ".join(teks))[0]


ap = argparse.ArgumentParser()
ap.add_argument("video"), ap.add_argument("out")
ap.add_argument("--script"), ap.add_argument("--model", default="large-v3-turbo")
ap.add_argument("--engine", choices=["auto", "faster", "sherpa"], default="auto")
a = ap.parse_args()
out = Path(a.out)
wav = out.with_name("audio16k.wav")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", a.video, "-ac", "1", "-ar", str(SR), str(wav)], check=True)
mesin, segs = None, None
if a.engine != "sherpa":
    try:
        segs, mesin = pakai_faster(wav, a.model), f"faster-whisper {a.model}"
    except Exception as e:
        if a.engine == "faster":
            raise
        print(f"faster-whisper tidak bisa dipakai ({type(e).__name__}); pindah ke sherpa-onnx.")
if segs is None:
    segs, mesin = pakai_sherpa(wav), "sherpa-onnx whisper-turbo (waktu kata = taksiran)"
# Whisper suka mengarang kalimat saat hening: buang yang tidak ada suaranya
en = rms(baca(wav)); keras = np.percentile(en, 90)
nyata = [s for s in segs if en[int(s[0]["s"] * 100):int(s[-1]["e"] * 100) + 1].max(initial=0) > keras * 0.15]
if len(nyata) < len(segs):
    print(f"{len(segs) - len(nyata)} kalimat karangan di bagian hening dibuang.")
segs = [rapikan(s) for s in nyata]
if a.script:
    segs = ikut_naskah(segs, Path(a.script).read_text("utf-8"))
if not segs:
    sys.exit("Tidak ada ucapan yang terdengar di video ini.")
r3 = lambda v: round(float(v), 3)
data = {"engine": mesin, "duration": r3(len(baca(wav)) / SR), "segments": [
    {"start": r3(s[0]["s"]), "end": r3(s[-1]["e"]), "text": " ".join(w["w"] for w in s),
     "words": [{"w": w["w"], "s": r3(w["s"]), "e": r3(w["e"])} for w in s]} for s in segs]}
out.write_text(json.dumps(data, ensure_ascii=False, indent=1), "utf-8")
print(f"{mesin}: {len(segs)} kalimat")
for s in data["segments"]:
    print(f"  {s['start']:6.2f}-{s['end']:6.2f}  {s['text']}")
