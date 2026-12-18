#!/usr/bin/env python3
"""us_keep.py SUBDIR PREFIX id[:note] ... : download chosen Unsplash ids at 3000px, convert, add manifest"""
import subprocess, sys, os, json, io, time, urllib.request
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(D); UA = "site-photo-gatherer/1.0 (personal website mood-board)"
sub, prefix = sys.argv[1], sys.argv[2]
cands = {}
for l in open(os.path.join(D, "stage", "cands.jsonl")):
    r = json.loads(l); cands[r["id"]] = r
out = os.path.join(ROOT, sub); os.makedirs(out, exist_ok=True); man = os.path.join(ROOT, "manifest.jsonl")
n = len([f for f in os.listdir(out) if f.startswith(prefix + "-")])
for a in sys.argv[3:]:
    i, _, note = a.partition(":")
    nz = lambda x: x.replace('I','l').replace('1','l')
    m = [k for k in cands if nz(k) == nz(i)]
    if not m: print("missing", i); continue
    c = cands[m[0]]
    b=None
    for t in range(5):
        time.sleep(0.4)
        r = subprocess.run(["curl","-sfL","--max-time","120","-A",UA,c["raw"] + "&w=3000&fm=jpg&q=90"],capture_output=True)
        if r.returncode==0 and r.stdout: b=r.stdout; break
        time.sleep(4)
    if not b: print("fail", i); continue
    im = Image.open(io.BytesIO(b)).convert("RGB"); im.thumbnail((3000, 3000), Image.LANCZOS)
    n += 1; fn = f"{prefix}-{n:02d}.jpg"; im.save(os.path.join(out, fn), quality=90)
    rec = {"file": f"{sub}/{fn}", "source": c["page"], "author": c["author"], "license": "Unsplash License", "license_url": "https://unsplash.com/license",
           "w": im.width, "h": im.height, "note": note or c["desc"]}
    open(man, "a").write(json.dumps(rec) + "\n")
print("ok")
