#!/usr/bin/env python3
"""Susun kelompok subtitle per kata dari satu atau beberapa transkrip.
Dipakai render.js lewat project.json -> "speech". Tidak mengubah kata, kecuali daftar "fixes" yang ditulis editor."""
import json, sys, re

def build(p, base):
    words = []
    for sp in p["speech"]:
        tr = json.load(open(f"{base}/{sp['transcript']}"))["words"]
        lo, hi = sp.get("in", 0), sp.get("out", 1e9)
        for i, w in enumerate(tr):
            if w["start"] >= lo - .02 and w["end"] <= hi + .02:
                txt = sp.get("fixes", {}).get(str(i), w["word"])
                if txt == "":                       # kata digabung ke kata sebelumnya
                    words[-1]["e"] = w["end"] - lo + sp["at"]; continue
                words.append({"w": txt, "s": round(w["start"] - lo + sp["at"], 3), "e": round(w["end"] - lo + sp["at"], 3)})
    mx = p.get("capChars", 24)
    L = lambda g: len(" ".join(x["w"] for x in g))
    phrases, g = [], []                             # 1) pecah di akhir kalimat atau jeda; koma hanya jika sudah cukup panjang
    for i, w in enumerate(words):
        g.append(w); nx = words[i + 1] if i + 1 < len(words) else None
        if not nx or re.search(r"[.!?]$", w["w"]) or nx["s"] - w["e"] > .45 or (w["w"].endswith(",") and L(g) >= 9):
            phrases.append(g); g = []
    groups = []                                     # 2) bagi rata tiap frasa supaya tidak ada satu kata tertinggal
    for ph in phrases:
        while ph:
            k = max(1, -(-L(ph) // mx)); goal = L(ph) / k; n = 1
            while n < len(ph) and L(ph[:n + 1]) <= mx and abs(L(ph[:n + 1]) - goal) <= abs(L(ph[:n]) - goal): n += 1
            if k == 1: n = len(ph)
            groups.append(ph[:n]); ph = ph[n:]
    out = []
    for i, g in enumerate(groups):
        end = g[-1]["e"] + .35
        if i + 1 < len(groups): end = min(end, groups[i + 1][0]["s"] - .02)
        out.append({"from": round(g[0]["s"] - .04, 3), "to": round(end, 3), "words": g})
    return out

if __name__ == "__main__":
    p = json.load(open(sys.argv[1])); print(json.dumps(build(p, sys.argv[2]), ensure_ascii=False))
