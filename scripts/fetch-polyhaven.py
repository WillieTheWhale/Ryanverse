#!/usr/bin/env python3
"""Download Poly Haven models (CC0) with their textures.
   python3 -I scripts/fetch-polyhaven.py --res 1k --fmt blend  fir_tree_01 fern_02 ...
Files land in assets/source/front/models/heavy/<id>/ (git-ignored). A line per asset is appended to
assets/source/front/models/manifest.jsonl so ASSETS.md can be generated."""
import sys, os, json, urllib.request, concurrent.futures as cf
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets/source/front/models/heavy')
UA = {'User-Agent': 'site-build-asset-fetch/1.0'}
args = sys.argv[1:]
def opt(n, d):
    if n in args:
        i = args.index(n); v = args[i + 1]; del args[i:i + 2]; return v
    return d
res = opt('--res', '1k'); fmt = opt('--fmt', 'blend')
def get(url, dest):
    if os.path.exists(dest) and os.path.getsize(dest) > 0: return 0
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=120) as r, open(dest + '.part', 'wb') as f:
        n = 0
        while True:
            b = r.read(1 << 20)
            if not b: break
            f.write(b); n += len(b)
    os.replace(dest + '.part', dest); return n
for aid in args:
    info = json.load(urllib.request.urlopen(urllib.request.Request(f'https://api.polyhaven.com/files/{aid}', headers=UA), timeout=60))
    node = info.get(fmt, {})
    r = res if res in node else sorted(node.keys())[0]
    entry = node[r][fmt]
    base = os.path.join(OUT, aid)
    jobs = [(entry['url'], os.path.join(base, os.path.basename(entry['url'])))]
    for rel, inc in (entry.get('include') or {}).items():
        jobs.append((inc['url'], os.path.join(base, rel)))
    total = entry['size'] + sum(i['size'] for i in (entry.get('include') or {}).values())
    print(f'{aid}: {len(jobs)} files, {total/1e6:.0f} MB at {r}', flush=True)
    with cf.ThreadPoolExecutor(6) as ex:
        list(ex.map(lambda j: get(*j), jobs))
    with open(os.path.join(ROOT, 'assets/source/front/models/manifest.jsonl'), 'a') as m:
        m.write(json.dumps({'file': f'models/heavy/{aid}/{os.path.basename(entry["url"])}', 'source': f'https://polyhaven.com/a/{aid}',
                            'license': 'CC0 1.0', 'note': f'Poly Haven model, {r}, {fmt}'}) + '\n')
print('done')
