#!/usr/bin/env python3
"""Measure the trunk of each tall fir in the packed point files and write it into forest.json.
   python3 -I scripts/points/trunks.py [public/forest/data]
Close to the camera the points of a trunk no longer touch, and fog shows through the gaps. The site draws a plain dark
tube inside each near trunk so the gaps show bark colour instead. This script finds where that tube goes:
for each slice of height, the middle of the trunk, its radius and its mean colour.
Run it again after pack.py, which rewrites forest.json."""
import sys, os, json, gzip, struct
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
D = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'public/forest/data')
NAMES = ['fir_a', 'fir_b', 'fir_c']

def read_pts(path):
    b = gzip.open(path, 'rb').read(); assert b[:4] == b'PTS1'
    n = struct.unpack('<I', b[4:8])[0]; o = 8; pos = np.zeros((n, 3), np.int64)
    for ax in range(3):
        lo = np.frombuffer(b, np.uint8, n, o).astype(np.int64); hi = np.frombuffer(b, np.uint8, n, o + n).astype(np.int64); o += 2 * n
        pos[:, ax] = np.cumsum(lo | (hi << 8)) & 0xffff
    col = np.stack([np.frombuffer(b, np.uint8, n, o + i * n) for i in range(4)], 1)
    return pos, col

def trunk(c, name, step=0.35):
    P, C = zip(*[read_pts(os.path.join(D, f'{name}.t{t}.pts')) for t in range(3)])
    P = np.concatenate(P) * c['grid'] + np.array(c['min']); C = np.concatenate(C)
    wood = (C[:, 3] & 1) == 1; P, C = P[wood], C[wood, :3].astype(np.float64) / 255
    top = float(np.percentile(P[:, 1], 99.9))
    low = P[(P[:, 1] < 1.2) & (np.abs(P[:, 0]) < 1.2) & (np.abs(P[:, 2]) < 1.2)]
    cen = np.median(low[:, [0, 2]], 0); r = 0.25; rows = []
    for y0 in np.arange(0.0, top * 0.97, step):
        s = (P[:, 1] >= y0) & (P[:, 1] < y0 + step); p, col = P[s][:, [0, 2]], C[s]
        if len(p) >= 12:
            for _ in range(3):
                d = np.hypot(*(p - cen).T); near = d < max(2.4 * r, 0.22)
                if near.sum() >= 8: cen = np.median(p[near], 0)
            d = np.hypot(*(p - cen).T); k = d < 0.8
            # points sit on the bark, so their distances from the middle pile up at the trunk's radius; branches spread out
            h, edges = np.histogram(d[k], bins=np.arange(0, 0.81, 0.01), weights=1 / (d[k] + 0.03))
            h = np.convolve(h, [1, 2, 3, 2, 1], 'same'); h[:1] = 0
            rr = float(edges[np.argmax(h)] + 0.005)
            if 0.015 < rr < 0.6: r = rr
            inner = d < 1.5 * r
            if inner.sum() >= 4: tone = col[inner].mean(0)
        rows.append([y0 + step / 2, cen[0], cen[1], r, *tone])
    rows = np.array(rows); r = rows[:, 3].copy()
    r = np.array([np.median(r[max(0, i - 2):i + 3]) for i in range(len(r))])        # drop odd slices
    for i in range(1, len(r)): r[i] = min(r[i], r[i - 1] * 1.03)                      # a trunk only gets thinner upward
    r = np.convolve(np.pad(r, 2, mode='edge'), np.array([1, 2, 3, 2, 1]) / 9, 'valid')
    for a in (1, 2): rows[:, a] = np.convolve(np.pad(rows[:, a], 2, mode='edge'), np.array([1, 2, 3, 2, 1]) / 9, 'valid')
    rows[:, 3] = r
    keep = rows[rows[:, 3] > 0.03]
    foot = keep[0].copy(); foot[0] = -0.6; foot[3] *= 1.15                             # carry on below the ground
    tip = keep[-1].copy(); tip[0] += step; tip[3] = 0.012
    out = np.vstack([foot, keep, tip])
    return [[round(float(v), 3) for v in row] for row in out]

m = json.load(open(os.path.join(D, 'forest.json')))
for name in NAMES:
    t = m['clouds'][name]['trunk'] = trunk(m['clouds'][name], name)
    print(f'{name}: {len(t)} rings, radius {t[1][3]:.2f} m at the foot, {t[len(t)//2][3]:.2f} m halfway, top at {t[-1][0]:.1f} m; lean {abs(t[-1][1]-t[1][1]):.2f}/{abs(t[-1][2]-t[1][2]):.2f} m; bark {[round(v,2) for v in t[2][4:]]}')
json.dump(m, open(os.path.join(D, 'forest.json'), 'w'))
