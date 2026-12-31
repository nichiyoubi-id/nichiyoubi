#!/usr/bin/env python3
"""Footage berlisensi bebas dari Wikimedia Commons. Lisensi dibaca dari API, bukan ditebak.
  footage.py cari "Shinkansen" "Mount Fuji"            cari berdasarkan kata
  footage.py kategori "Videos from Tokyo"              isi satu kategori
  footage.py judul "A.webm|B.webm"                     cek beberapa judul sekaligus (paling hemat permintaan)
  footage.py intip <folder> "A.webm" [...]             unduh ke cache dan buat lembar gambar untuk DILIHAT
  footage.py ambil <folder-kerja> <nama-klip> "A.webm" [--in 3 --dur 6 --focus .5]
Hasil API disimpan di cache karena Commons membatasi laju permintaan (429); skrip menunggu sesuai Retry-After."""
import argparse, json, os, re, subprocess, sys, time, urllib.error, urllib.parse, urllib.request
API = "https://commons.wikimedia.org/w/api.php"; UA = {"User-Agent": "video-aditor/1.0 (footage research tool)"}
OK = re.compile(r"^(cc0|cc[ -]by([ -]sa)?[ -]\d|public domain|pdm)", re.I)     # NC dan ND tidak lolos
AI = re.compile(r"\b(sora|midjourney|runway ?ml|ai[- ]generated|generative|veo|stable diffusion|cgi)\b", re.I)
C = os.path.expanduser("~/.cache/video-aditor"); os.makedirs(C, exist_ok=True); DB = C + "/meta.json"
db = json.load(open(DB)) if os.path.exists(DB) else {}

def fetch(url, data=None):
    for k in range(6):
        try: return urllib.request.urlopen(urllib.request.Request(url, data=data, headers=UA), timeout=90).read()
        except urllib.error.HTTPError as e:
            wait = int(e.headers.get("Retry-After") or 0)
            if wait > 60: sys.exit(f"TUNGGU: Commons meminta jeda {wait} detik. Kerjakan yang lain dulu, lalu jalankan lagi perintah yang sama.")
            if e.code not in (429, 503) or k == 5: sys.exit(f"GAGAL: {url[:90]} -> HTTP {e.code}. Coba lagi nanti; jangan anggap footage sudah ada.")
            time.sleep(max(6, wait))
def api(**q):
    q = dict(action="query", format="json", formatversion=2, prop="videoinfo", viprop="url|size|extmetadata|derivatives", viextmetadatafilter="LicenseShortName|Artist|LicenseUrl|DateTimeOriginal|ImageDescription", **q)
    for _ in range(4):
        j = json.loads(fetch(API, urllib.parse.urlencode(q).encode()))
        if "error" not in j: break
        print("server sibuk:", j["error"]["code"], file=sys.stderr); time.sleep(8)
    out = []
    for p in sorted(j.get("query", {}).get("pages", []), key=lambda x: x.get("index", 0)):
        if "videoinfo" not in p: print("- tidak ada / bukan video:", p["title"]); continue
        v = p["videoinfo"][0]; m = {k: re.sub(r"<[^>]+>|\s+", " ", str(x["value"])).strip() for k, x in v.get("extmetadata", {}).items()}
        d = dict(title=p["title"], w=v["width"], h=v["height"], dur=round(v.get("duration", 0), 1), mb=round(v["size"] / 1e6, 1), license=m.get("LicenseShortName", "?"), license_url=m.get("LicenseUrl", ""), author=m.get("Artist", "?")[:80], date=m.get("DateTimeOriginal", "")[:20], desc=m.get("ImageDescription", "")[:160], page=v["descriptionurl"], url=v["url"], der=[x["src"] for x in v.get("derivatives", [])])
        db[d["title"][5:]] = d; out.append(d)
    json.dump(db, open(DB, "w"), ensure_ascii=False); return out
def show(ds):
    for d in ds:
        why = "" if OK.match(d["license"]) else "TOLAK lisensi"; why = why or ("TOLAK buatan AI/CGI" if AI.search(d["title"] + d["desc"]) else ""); why = why or ("resolusi rendah" if min(d["w"], d["h"]) < 720 else "")
        if d["dur"]: print(f"{d['title'][5:]} | {d['w']}x{d['h']} {d['dur']}s {d['mb']}MB | {d['license']} | {d['author'][:36]} | {d['date'][:10]} | {d['desc'][:90]} {'<< ' + why if why else ''}")
def meta(t):
    t = re.sub("^File:", "", t); return db.get(t) or (api(titles="File:" + t) or sys.exit("GAGAL: judul tidak ditemukan: " + t))[0]
def raw(d):
    if not OK.match(d["license"]): sys.exit("GAGAL: lisensi tidak bisa dipakai: " + d["license"])
    if AI.search(d["title"] + d["desc"]): sys.exit("GAGAL: klip ini tampaknya buatan AI/CGI, bukan dokumentasi")
    hd = [x for x in d["der"] if ".1080p." in x]; u = hd[0] if hd else d["url"]      # versi 1080p lebih ringan bagi server daripada file asli
    f = C + "/" + re.sub(r"\W+", "_", d["title"][5:])[:80] + os.path.splitext(urllib.parse.urlparse(u).path)[1]
    if not os.path.exists(f): b = fetch(u); open(f, "wb").write(b); time.sleep(1)
    return f

ap = argparse.ArgumentParser(); sp = ap.add_subparsers(dest="c", required=True)
for n in ("cari", "kategori", "judul"): sp.add_parser(n).add_argument("q", nargs="+")
a = sp.add_parser("intip"); a.add_argument("out"); a.add_argument("q", nargs="+")
a = sp.add_parser("ambil"); a.add_argument("work"); a.add_argument("name"); a.add_argument("title"); a.add_argument("--in", dest="i", type=float, default=0); a.add_argument("--dur", type=float, default=6); a.add_argument("--focus", type=float, default=.5)
o = ap.parse_args()
if o.c == "cari":
    for q in o.q: print("##", q); show(api(generator="search", gsrsearch="filetype:video " + q, gsrnamespace=6, gsrlimit=30)); time.sleep(3)
elif o.c == "kategori":
    for q in o.q: print("##", q); show(api(generator="categorymembers", gcmtitle="Category:" + q, gcmtype="file", gcmlimit=50)); time.sleep(3)
elif o.c == "judul": show(api(titles="|".join("File:" + x for x in "|".join(o.q).split("|"))))
elif o.c == "intip":
    os.makedirs(o.out, exist_ok=True)
    for t in o.q:
        d = meta(t); f = raw(d); g = f"{o.out}/{re.sub(chr(92)+'W+', '_', t)[:40]}.jpg"; n = 12; st = max(.1, d["dur"] / n)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f, "-vf", f"fps=1/{st},scale=300:-2,tile=6x2", "-frames:v", "1", g], check=True); print(g, f"satu gambar tiap {st:.1f} dtk")
else:
    d = meta(o.title); f = f"clips/{o.name}.mp4"; os.makedirs(o.work + "/clips", exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(o.i), "-t", str(o.dur), "-i", raw(d), "-an", "-c:v", "libx264", "-crf", "15", "-preset", "fast", "-pix_fmt", "yuv420p", f"{o.work}/{f}"], check=True)
    p = o.work + "/clips.json"; c = json.load(open(p)) if os.path.exists(p) else {}
    au = re.split(r"[/(|]", d["author"])[0].replace("User:", "").strip()
    au = "U.S. Navy" if "U.S. Navy" in au else au[:26]; lic = "domain publik" if d["license"].lower().startswith(("public", "pdm", "cc0")) else d["license"]
    c[o.name] = {"file": f, "focus": o.focus, "dur": o.dur, "credit": f"Footage: {au}, {lic}", "source": {k: d[k] for k in ("title", "author", "license", "license_url", "date", "page")} | {"in": o.i}}
    json.dump(c, open(p, "w"), ensure_ascii=False, indent=1); print("OK", o.name, "|", d["license"], "|", d["author"], "|", d["page"])
