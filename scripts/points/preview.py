#!/usr/bin/env python3
"""Quick side-view render of raw samples, to judge trees without a browser.
   python3 -I scripts/points/preview.py OUT.png name[:count] [name[:count] ...]"""
import sys, os
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shade as S
RAW = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'assets/source/front/points/heavy/raw')
out = sys.argv[1]; rng = np.random.default_rng(3)
FOG = np.array([216, 216, 217], np.float32)
panels = []
for spec in sys.argv[2:]:
    name, _, cnt = spec.partition(':'); cnt = int(cnt or 300000)
    pos, nrm, alb, kind = S.load_raw(RAW, name)
    expo = S.exposure(pos)
    rgb, e8 = S.shade(alb, nrm, expo, kind, rng)
    idx = rng.permutation(len(pos))[:cnt]; pos, rgb = pos[idx], rgb[idx]
    H = 900; hgt = pos[:, 2].max() - pos[:, 2].min(); s = (H - 40) / max(hgt, 1e-3)
    W = int((pos[:, 0].max() - pos[:, 0].min()) * s) + 60
    x = ((pos[:, 0] - pos[:, 0].min()) * s + 30).astype(int); y = (H - 20 - (pos[:, 2] - pos[:, 2].min()) * s).astype(int)
    order = np.argsort(-pos[:, 1])       # far first, near last
    img = np.tile(FOG, (H, W, 1))
    d = (pos[:, 1] - pos[:, 1].min()) / max(np.ptp(pos[:, 1]), 1e-3)
    c = rgb.astype(np.float32) * (1 - 0.25 * d[:, None]) + FOG * 0.25 * d[:, None]
    for dx in (0, 1):
        for dy in (0, 1):
            xx = np.clip(x[order] + dx, 0, W - 1); yy = np.clip(y[order] + dy, 0, H - 1)
            img[yy, xx] = c[order]
    panels.append(img.astype(np.uint8)); print(name, len(idx), 'of', len(alb), 'kept after alpha; mean rgb', rgb.mean(0).round(1))
Wt = sum(p.shape[1] for p in panels); canvas = np.tile(FOG.astype(np.uint8), (900, Wt, 1)); x0 = 0
for p in panels: canvas[:, x0:x0 + p.shape[1]] = p; x0 += p.shape[1]
Image.fromarray(canvas).save(out); print(out)
