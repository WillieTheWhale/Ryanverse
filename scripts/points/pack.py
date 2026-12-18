#!/usr/bin/env python3
"""Pack raw surface samples into the point files the site loads.
   python3 -I scripts/points/pack.py [--out public/forest] [--scale 1.0]
Each cloud becomes three tier files (<name>.t0.pts, .t1.pts, .t2.pts). Tier 0 is a small random subset,
tier 0+1 a larger one, all three the full cloud, so a page can start coarse and refine.
File = gzip of: 'PTS1' | uint32 n | then byte planes: dx_lo dx_hi dy_lo dy_hi dz_lo dz_hi r g b e   (n bytes each)
Positions are on a GRID-metre lattice in three.js axes (Y up), Morton-sorted and delta-coded per axis."""
import sys, os, json, gzip, struct
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shade as S
from packlib import write_cloud, TIERS
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RAW = os.path.join(ROOT, 'assets/source/front/points/heavy/raw')
args = sys.argv[1:]
def opt(n, d):
    if n in args:
        i = args.index(n); v = args[i + 1]; del args[i:i + 2]; return v
    return d
OUT = os.path.join(ROOT, opt('--out', 'public/forest')); SCALE = float(opt('--scale', '1.0')); ONLY = opt('--only', '')
os.makedirs(OUT, exist_ok=True)
# name, raw object, point count, voxel for exposure, AO strength, kind ('leaf' clouds get frost, 'solid' ones do not)
CLOUDS = [
    ('fir_a', 'fir_tree_01_a_LOD0', 400000, 0.12, 1.0, {'spire': dict(base=0.42, wide=0.20, droop=0.16), 'frost': 1.6, 'desat': 0.68}),
    ('fir_b', 'fir_tree_01_b_LOD0', 290000, 0.12, 1.0, {'spire': dict(base=0.40, wide=0.21, droop=0.16), 'frost': 1.6, 'desat': 0.68}),
    ('fir_c', 'fir_tree_01_c_LOD0', 190000, 0.12, 1.0, {'spire': dict(base=0.40, wide=0.20, droop=0.14), 'frost': 1.6, 'desat': 0.68}),
    ('yf_a', 'fir_sapling_medium_a_LOD0', 230000, 0.07, 1.0, {'frost': 1.3, 'desat': 0.66}),
    ('yf_b', 'fir_sapling_medium_b_LOD0', 160000, 0.07, 1.0, {'frost': 1.3, 'desat': 0.66}),
    ('yf_c', 'fir_sapling_medium_c_LOD0', 140000, 0.07, 1.0, {'frost': 1.3, 'desat': 0.66}),
    ('sap_a', 'fir_sapling_a', 30000, 0.03, 0.8, {'desat': 0.62, 'gain': 0.8}),
    ('sap_b', 'fir_sapling_b', 24000, 0.03, 0.8, {'desat': 0.62, 'gain': 0.8}),
    ('sap_c', 'fir_sapling_c', 20000, 0.03, 0.8, {'desat': 0.62, 'gain': 0.8}),
    ('fern_a', 'fern_02_b', 9000, 0.03, 0.6, {'desat': 0.62, 'gain': 0.8}),
    ('fern_b', 'fern_02_c', 9000, 0.03, 0.6, {'desat': 0.62, 'gain': 0.8}),
    ('stump_a', 'tree_stump_01', 16000, 0.05, 0.5),
    ('stump_b', 'tree_stump_02', 14000, 0.05, 0.5),
    ('log_a', 'dead_tree_trunk', 14000, 0.05, 0.4),
    ('rock_a', 'rock_moss_set_01_rock01', 22000, 0.1, 0.3),
    ('rock_b', 'rock_moss_set_01_rock04', 18000, 0.1, 0.3),
    ('rock_c', 'rock_moss_set_01_rock05', 18000, 0.1, 0.3),
    ('root_a', 'pine_roots_a', 8000, 0.04, 0.3),
    ('twig_a', 'dry_branches_medium_01_a', 4000, 0.04, 0.2),
    ('grass_a', 'grass_medium_01_geonodes_large_a_LOD0', 2500, 0.02, 0.3, {'desat': 0.62, 'gain': 0.8}),
    ('grass_b', 'grass_medium_01_geonodes_tall_a_LOD0', 1500, 0.02, 0.3, {'desat': 0.62, 'gain': 0.8}),
]
def spire(pos, base=0.4, wide=0.2, droop=0.16, amount=0.75):
    """Reshape a scanned fir toward the narrow, drooping spire of the reference still. The crown's own outline is
    measured by height, then squeezed (or let out a little) toward a cone, and branch tips are left to hang.
    Returns new positions and a rough area factor."""
    z = pos[:, 2]; top = float(np.percentile(z, 99.95)); zb = base * top
    c0 = np.median(pos[z < 0.8, :2], 0); c1 = np.median(pos[z > np.percentile(z, 99.7), :2], 0)
    f = np.clip(z / top, 0, 1)[:, None]; axis = c0 * (1 - f) + c1 * f
    d = pos[:, :2] - axis; r = np.hypot(d[:, 0], d[:, 1])
    edges = np.arange(0, top + 0.5, 0.5); idx = np.clip(np.digitize(z, edges) - 1, 0, len(edges) - 1)
    prof = np.array([np.percentile(r[idx == i], 93) if (idx == i).sum() > 50 else 0.3 for i in range(len(edges))])
    ker = np.array([1, 2, 3, 2, 1], float); ker /= ker.sum(); prof = np.convolve(np.pad(prof, 2, mode='edge'), ker, mode='valid')
    u = np.clip((edges + 0.25 - zb) / (top - zb), 0, 1)
    target = wide * (top - zb) * (1 - u) ** 0.85 + 0.12
    kb = np.clip(target / np.maximum(prof, 0.2), 0.3, 1.2) ** amount
    kb[edges + 0.5 < zb] = np.minimum(kb[edges + 0.5 < zb], 0.9)
    k = np.interp(z, edges + 0.25, kb)
    w = np.clip((r - 0.12) / 0.4, 0, 1); w = w * w * (3 - 2 * w)           # leave the trunk as it is
    k = 1 + (k - 1) * w
    out = pos.copy(); out[:, :2] = axis + d * k[:, None]
    out[:, 2] = np.maximum(z - droop * np.clip(r * k - 0.2, 0, None) ** 1.25, np.minimum(z, 0.02))
    return out, float(np.mean(k) ** 1.2)

manifest = {'tiers': TIERS, 'clouds': {}}
if os.path.exists(os.path.join(OUT, 'forest.json')):
    prev = json.load(open(os.path.join(OUT, 'forest.json')))
    manifest = prev if ONLY else {'tiers': TIERS, 'clouds': {k: {'trunk': v['trunk']} for k, v in prev['clouds'].items() if 'trunk' in v}, **({'finds': prev['finds']} if 'finds' in prev else {})}
rng = np.random.default_rng(11); total = 0
for entry in CLOUDS:
    name, raw, count, voxel, ao = entry[:5]; fx = entry[5] if len(entry) > 5 else {}
    if ONLY and name not in ONLY.split(','): continue
    if not os.path.exists(os.path.join(RAW, raw + '.npz')): print('missing', raw); continue
    count = int(count * SCALE)
    pos, nrm, alb, kind = S.load_raw(RAW, raw); area = S.load_raw.area
    if 'spire' in fx:
        pos, af = spire(pos, **fx['spire']); area *= af
    spacing = (area / count) ** 0.5
    GRID = float(min(0.01, max(0.002, round(spacing / 3.0, 3))))
    expo = S.exposure(pos, voxel, ao)
    rgb, e8 = S.shade(alb, nrm, expo, kind, rng, fx.get('frost', 1.0), fx.get('desat', 0.45), fx.get('gain', 1.0))
    p3 = np.stack([pos[:, 0], pos[:, 2], -pos[:, 1]], 1)                 # Blender Z-up -> three.js Y-up
    entry_out, n, sizes, GRID, ext = write_cloud(OUT, name, p3, rgb, e8, kind, count, area, rng, GRID)
    old = manifest['clouds'].get(name, {})
    if 'trunk' in old: entry_out['trunk'] = old['trunk']                   # measured by trunks.py; kept unless the cloud's shape changed
    manifest['clouds'][name] = entry_out
    print(f'{name:8s} n={n:7d} kB={sum(sizes)//1000:5d} B/pt={sum(sizes)/n:.2f} h={ext[1]:.2f} m grid={GRID} size={1.3*(area/n)**0.5:.4f}', flush=True)
manifest['clouds'] = {k: v for k, v in manifest['clouds'].items() if 'n' in v}
json.dump(manifest, open(os.path.join(OUT, 'forest.json'), 'w'))
total = sum(sum(c['bytes']) for c in manifest['clouds'].values())
print(f'total {total/1e6:.2f} MB; tier0 {sum(c["bytes"][0] for c in manifest["clouds"].values())/1e6:.2f} MB; '
      f'tier0+1 {sum(c["bytes"][0]+c["bytes"][1] for c in manifest["clouds"].values())/1e6:.2f} MB')
