#!/usr/bin/env python3
"""us_search.py TAG PAGES query... : Unsplash search -> stage/TAG/<id>.jpg thumbs + stage/cands.jsonl; prints ids. Then make a sheet."""
import subprocess, sys, os, json, time, urllib.request, urllib.parse
D = os.path.dirname(os.path.abspath(__file__)); UA = "site-photo-gatherer/1.0 (personal website mood-board)"
def get(u, tries=5):
    for i in range(tries):
        time.sleep(0.4)
        r = subprocess.run(["curl","-sfL","--max-time","90","-A",UA,u],capture_output=True)
        if r.returncode==0 and r.stdout: return r.stdout
        time.sleep(3+3*i)
tag, pages = sys.argv[1], int(sys.argv[2]); qs = sys.argv[3:]
od = os.path.join(D, "stage", tag); os.makedirs(od, exist_ok=True)
cf = os.path.join(D, "stage", "cands.jsonl")
have = {json.loads(l)["id"] for l in open(cf)} if os.path.exists(cf) else set()
for q in qs:
    for pg in range(1, pages + 1):
        d = get("https://unsplash.com/napi/search/photos?per_page=30&page=%d&query=%s" % (pg, urllib.parse.quote(q)))
        if not d: continue
        for r in json.loads(d).get("results", []):
            raw = r["urls"]["raw"]
            if "plus.unsplash" in raw or r.get("premium") or max(r["width"], r["height"]) < 2400 or r["id"] in have: continue
            t = get(raw + "&w=420&fm=jpg&q=70")
            if not t: continue
            open(os.path.join(od, r["id"] + ".jpg"), "wb").write(t); have.add(r["id"])
            rec = {"id": r["id"], "tag": tag, "raw": raw, "w": r["width"], "h": r["height"], "desc": (r.get("description") or r.get("alt_description") or "")[:140],
                   "author": r["user"]["name"], "page": "https://unsplash.com/photos/" + r["id"]}
            open(cf, "a").write(json.dumps(rec) + "\n")
    print(q, "done", flush=True)
