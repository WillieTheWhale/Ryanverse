"""Writing point files: shared by pack.py (the forest) and finds.py (the things left in it).
File = gzip of: 'PTS1' | uint32 n | then byte planes: dx_lo dx_hi dy_lo dy_hi dz_lo dz_hi r g b e   (n bytes each)
Positions are on a GRID-metre lattice in three.js axes (Y up), Morton-sorted and delta-coded per axis."""
import os, gzip, struct
import numpy as np
TIERS = (0.06, 0.19, 0.75)

def part1by2(v):
    v = v.astype(np.uint64) & 0x1fffff
    v = (v | (v << 32)) & 0x1f00000000ffff
    v = (v | (v << 16)) & 0x1f0000ff0000ff
    v = (v | (v << 8)) & 0x100f00f00f00f00f
    v = (v | (v << 4)) & 0x10c30c30c30c30c3
    v = (v | (v << 2)) & 0x1249249249249249
    return v
def morton(q): return part1by2(q[:, 0]) | (part1by2(q[:, 1]) << 1) | (part1by2(q[:, 2]) << 2)

def write_cloud(out, name, p3, rgb, e8, kind, count, area, rng, grid=None, keep_colour=False):
    """p3: positions in three.js axes, metres. rgb, e8: uint8. kind: 0/1 flag kept in bit 0 of the last plane.
    Returns (manifest entry, n, byte sizes, grid, extent)."""
    spacing = (area / count) ** 0.5
    GRID = grid if grid else float(min(0.01, max(0.002, round(spacing / 3.0, 3))))
    mn = np.floor(p3.min(0) / GRID) * GRID
    q = np.round((p3 - mn) / GRID).astype(np.int64)
    assert q.max() < 65536, (name, 'too large for this grid', q.max(0), GRID)
    key = (q[:, 0] << 42) | (q[:, 1] << 21) | q[:, 2]                    # one point per lattice cell, then random order
    _, first = np.unique(key, return_index=True)                         # (so any prefix is an even subset)
    first = rng.permutation(first)[:count]
    q, rgb, e8, kind = q[first], rgb[first], e8[first], kind[first]
    n = len(q); cuts = [0, int(n * TIERS[0]), int(n * (TIERS[0] + TIERS[1])), n]
    rgb6 = rgb if keep_colour else (rgb // 4) * 4 + 2                    # 6 bits a channel is plenty in fog
    e = (e8 // 16) * 16 + (kind.astype(np.uint8) & 1)                    # exposure in high bits, flag in bit 0
    sizes = []
    for t in range(3):
        a, b = cuts[t], cuts[t + 1]
        qt, ct, et = q[a:b], rgb6[a:b], e[a:b]
        o = np.argsort(morton(qt), kind='stable'); qt, ct, et = qt[o], ct[o], et[o]
        d = np.diff(qt, axis=0, prepend=np.zeros((1, 3), np.int64)).astype(np.int64) & 0xffff
        planes = []
        for ax in range(3):
            planes += [(d[:, ax] & 0xff).astype(np.uint8), (d[:, ax] >> 8).astype(np.uint8)]
        planes += [ct[:, 0], ct[:, 1], ct[:, 2], et]
        blob = b'PTS1' + struct.pack('<I', b - a) + b''.join(p.astype(np.uint8).tobytes() for p in planes)
        gz = gzip.compress(blob, 9, mtime=0)
        open(os.path.join(out, f'{name}.t{t}.pts'), 'wb').write(gz); sizes.append(len(gz))
    ext = q.max(0) * GRID
    entry = {'n': [cuts[1], cuts[2] - cuts[1], cuts[3] - cuts[2]], 'min': [round(float(v), 4) for v in mn],
             'size': [round(float(v), 4) for v in ext], 'bytes': sizes,
             'grid': GRID, 'area': round(area, 4), 'pointSize': round(1.3 * (area / n) ** 0.5, 5)}
    return entry, n, sizes, GRID, ext
