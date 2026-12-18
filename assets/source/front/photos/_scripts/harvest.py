#!/usr/bin/env python3
"""harvest.py SUBDIR PREFIX MINW MAXN "query" ["query2" ...]  -- Commons search -> JPEG + manifest. -r filters: env NOT=word,word"""
import sys, os, json, time, re, io, urllib.request, urllib.parse, html
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = "site-photo-gatherer/1.0 (personal website mood-board; contact via local user)"
OKLIC = re.compile(r"^(CC0|CC BY|CC BY-SA|Public domain|PD|No restrictions|Attribution|Copyrighted free use)", re.I)
BADLIC = re.compile(r"NC|ND|fair use", re.I)
import subprocess
def get(url, binary=False, tries=8):
    for i in range(tries):
        time.sleep(0.4 if not binary else 6)
        r = subprocess.run(["curl","-sL","--max-time","120","-A",UA,"-w","\n%{http_code}",url],capture_output=True)
        body, _, code = r.stdout.rpartition(b"\n")
        if code == b"200" and body and not (not binary and b"too busy" in body[:400].lower()): return body
        print("retry", i, code, url[:90], flush=True)
        time.sleep(60 if code == b"429" else 5 + 3 * i)
    return None
def clean(s): return html.unescape(re.sub(r"<[^>]+>", "", s or "")).strip()
def main():
    sub, prefix, minw, maxn = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
    queries = sys.argv[5:]; notw = [w for w in os.environ.get("NOT", "").lower().split(",") if w]
    out = os.path.join(ROOT, sub); os.makedirs(out, exist_ok=True)
    man = os.path.join(ROOT, "manifest.jsonl")
    seen = set()
    if os.path.exists(man):
        for l in open(man): seen.add(json.loads(l)["source"])
    n = len([f for f in os.listdir(out) if f.startswith(prefix + "-")]); got = 0
    for q in queries:
        d = get("https://commons.wikimedia.org/w/api.php?action=query&list=search&srnamespace=6&srlimit=40&format=json&srsearch=" + urllib.parse.quote(q))
        if not d: print("fail", q); continue
        titles = [x["title"] for x in json.loads(d).get("query", {}).get("search", [])]
        pages = {}
        for k in range(0, len(titles), 20):
            d2 = get("https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=2560&titles=" + urllib.parse.quote("|".join(titles[k:k+20])))
            if not d2: continue
            for pid, p in json.loads(d2).get("query", {}).get("pages", {}).items():
                p["index"] = titles.index(p["title"]) if p["title"] in titles else 99; pages[pid] = p
        for p in sorted(pages.values(), key=lambda p: p.get("index", 0)):
            if got >= maxn: break
            ii = (p.get("imageinfo") or [None])[0]
            if not ii or ii["mime"] not in ("image/jpeg", "image/png", "image/tiff"): continue
            if ii["width"] < minw and ii["height"] < minw: continue
            title = p["title"]; low = title.lower()
            if any(w in low for w in notw): continue
            md = ii.get("extmetadata", {}); lic = clean(md.get("LicenseShortName", {}).get("value"))
            if not lic or BADLIC.search(lic) or not OKLIC.search(lic): continue
            page = "https://commons.wikimedia.org/wiki/" + urllib.parse.quote(title.replace(" ", "_"))
            if page in seen: continue
            src = ii.get("thumburl") or ii["url"]
            print('dl', title[:60], flush=True); b = get(src, True)
            if not b: print('  failed', flush=True); continue
            try: im = Image.open(io.BytesIO(b)).convert("RGB")
            except Exception: continue
            im.thumbnail((3000, 3000), Image.LANCZOS)
            n += 1; fn = f"{prefix}-{n:02d}.jpg"
            im.save(os.path.join(out, fn), quality=90)
            rec = {"file": f"{sub}/{fn}", "source": page, "author": clean(md.get("Artist", {}).get("value"))[:120] or "unknown",
                   "license": lic, "license_url": clean(md.get("LicenseUrl", {}).get("value")), "w": im.width, "h": im.height,
                   "note": re.sub(r"^File:|\.\w+$", "", title)[:140]}
            open(man, "a").write(json.dumps(rec) + "\n"); seen.add(page); got += 1
        print(q, "-> total", got, flush=True)
main()
