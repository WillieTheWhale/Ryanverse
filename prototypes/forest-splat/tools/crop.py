"""Crop Fort Clatsop SOG LOD chunks to what the camera rail can see; drop SH bands.
usage: python3 -I tools/crop.py <raw dir> <out prefix> <R metres> <cone> chunk [chunk...]
Run from prototypes/forest-splat. Rail must match scenes.js (scene coords = capture coords with y,z negated)."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, sog
RAIL = np.array([[-4, 19, 1], [-4, 12, 0], [-1, 5, -1], [5, 0.5, -1], [13, 0.3, -0.5]], float)
pts = np.concatenate([np.linspace(RAIL[i], RAIL[i + 1], 20) for i in range(len(RAIL) - 1)])
raw, out, R, cone = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4])
for c in sys.argv[5:]:
    m, imgs, pos, rgb, a, s = sog.read_chunk(os.path.join(raw, c))
    P = pos * np.array([1, -1, -1])
    d = np.full(len(P), 1e9); dx = np.zeros(len(P))
    for p in pts:
        dd = np.linalg.norm(P - p, axis=1); b = dd < d
        d = np.where(b, dd, d); dx = np.where(b, (P[:, 0] - p[0]) / np.maximum(dd, 1e-3), dx)
    keep = (d < R) & (a > 0.04) & ((dx > cone) | (d < 6))
    n = sog.write_chunk(m, imgs, keep, f'{out}_{c}.sog')
    print(c, len(P), '->', n, os.path.getsize(f'{out}_{c}.sog') // 1000, 'KB', flush=True)
