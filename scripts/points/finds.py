#!/usr/bin/env python3
"""The things left in the forest, as point files: a stone angel, a utility pole and the wings drawn on it,
a foil star, a compact disc, a tape player.
   python3 -I scripts/points/finds.py [--only angel,disc] [--preview out.png]
Writes public/forest/data/find_<name>.t{0,1,2}.pts and the "finds" part of forest.json. A page loads only its own find.
Sources: the angel is the Stanford 3D Scanning Repository's "Lucy"; pole and tape player are Poly Haven scans (CC0);
the wings, the star and the disc are made here."""
import sys, os, json, re
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shade as S
from packlib import write_cloud
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RAW = os.path.join(ROOT, 'assets/source/front/points/heavy/raw')
LUCY = os.path.join(ROOT, 'assets/source/front/models/heavy/lucy/Lucy100k.ply')
OUT = os.path.join(ROOT, 'public/forest/data')
args = sys.argv[1:]
def opt(n, d):
    if n in args:
        i = args.index(n); v = args[i + 1]; del args[i:i + 2]; return v
    return d
ONLY = opt('--only', ''); PREVIEW = opt('--preview', '')
LUM = np.array([0.30, 0.59, 0.11], np.float32)

def vnoise(p, freq, seed=0):
    """Smooth value noise in 0..1 for points p (N,3)."""
    q = np.asarray(p, np.float64) * freq; i = np.floor(q).astype(np.int64); f = q - i; f = f * f * (3 - 2 * f)
    def h(dx, dy, dz):
        n = ((i[:, 0] + dx).astype(np.uint64) * np.uint64(374761393) + (i[:, 1] + dy).astype(np.uint64) * np.uint64(668265263)
             + (i[:, 2] + dz).astype(np.uint64) * np.uint64(2147483647) + np.uint64(seed * 1013904223 + 12345))
        n = (n ^ (n >> np.uint64(13))) * np.uint64(1274126177); n = n ^ (n >> np.uint64(16))
        return (n & np.uint64(0xffff)).astype(np.float64) / 65535.0
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2])
                out = out + w * h(dx, dy, dz)
    return out.astype(np.float32)
def fbm(p, freq, seed=0, octaves=3):
    return sum(vnoise(p, freq * 2 ** o, seed + o * 7) * 0.5 ** o for o in range(octaves)) / (2 - 0.5 ** (octaves - 1))
def rot_x(p, a): c, s = np.cos(a), np.sin(a); return p @ np.array([[1, 0, 0], [0, c, -s], [0, s, c]]).T
def rot_y(p, a): c, s = np.cos(a), np.sin(a); return p @ np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]).T
def rot_z(p, a): c, s = np.cos(a), np.sin(a); return p @ np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]).T
def to_three(pos): return np.stack([pos[:, 0], pos[:, 2], -pos[:, 1]], 1)       # Blender Z-up -> three.js Y-up

# ---------------------------------------------------------------------------------------------- the stone angel
def angel(rng, count=150000, height=2.05):
    f = open(LUCY, 'rb'); hdr = b''
    while not hdr.endswith(b'end_header\n'): hdr += f.read(1)
    nv = int(re.search(rb'element vertex (\d+)', hdr).group(1)); nf = int(re.search(rb'element face (\d+)', hdr).group(1))
    v = np.frombuffer(f.read(nv * 12), '<f4').reshape(-1, 3).astype(np.float64)
    fa = np.frombuffer(f.read(nf * 13), dtype=np.dtype([('n', 'u1'), ('i', '<i4', 3)]))['i']
    v = np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)                               # the scan stands along Y; turn it to stand along Z
    v -= [(v[:, 0].min() + v[:, 0].max()) / 2, (v[:, 1].min() + v[:, 1].max()) / 2, v[:, 2].min()]
    v *= height / v[:, 2].max()
    tri = v[fa]; cr = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); ar = np.linalg.norm(cr, axis=1) / 2
    vn = np.zeros_like(v)
    for k in range(3): np.add.at(vn, fa[:, k], cr)
    vn /= np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-12)
    n_s = int(count * 1.25)
    idx = rng.choice(nf, size=n_s, p=ar / ar.sum()); r1 = np.sqrt(rng.random(n_s)); r2 = rng.random(n_s)
    w = np.stack([1 - r1, r1 * (1 - r2), r1 * r2], 1)
    pos = (tri[idx] * w[:, :, None]).sum(1); nrm = (vn[fa[idx]] * w[:, :, None]).sum(1)
    nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-12)
    area = float(ar.sum())
    # a low block under her feet, a little wider than the foot of the figure
    foot = pos[pos[:, 2] < 0.05]; hw = max(np.abs(foot[:, 0]).max(), np.abs(foot[:, 1]).max()) + 0.03; ph = 0.3
    n_fig = len(pos)
    n_p = int(n_s * (8 * hw * ph + 4 * hw * hw) / area)
    u = rng.random((n_p, 2))
    side_share = 8 * hw * ph / (8 * hw * ph + 4 * hw * hw)
    pp = np.zeros((n_p, 3)); pn = np.zeros((n_p, 3))
    sd = rng.random(n_p) < side_share; k = rng.integers(0, 4, n_p)
    a = (u[:, 0] * 2 - 1) * hw
    for q, (ax, sg) in enumerate(((0, 1), (0, -1), (1, 1), (1, -1))):
        m = sd & (k == q); pp[m, ax] = sg * hw; pp[m, 1 - ax] = a[m]; pp[m, 2] = -u[m, 1] * ph; pn[m, ax] = sg
    m = ~sd; pp[m, 0] = a[m]; pp[m, 1] = (u[m, 1] * 2 - 1) * hw; pp[m, 2] = 0; pn[m, 2] = 1
    chip = fbm(pp, 9, 3) * 0.014; pp -= pn * chip[:, None]                      # worn faces
    edge = np.minimum(hw - np.abs(pp[:, 0]), hw - np.abs(pp[:, 1]))             # how far in from the rim of the top
    p_expo = np.where(sd, 0.5 + 0.38 * (1 + pp[:, 2] / ph), 0.35 + 0.6 * np.clip(1 - edge / 0.16, 0, 1))
    pos = np.concatenate([pos, pp]); nrm = np.concatenate([nrm, pn]); area += 8 * hw * ph + 4 * hw * hw
    pos[:, 2] += ph
    # stone that has stood outside for a long time
    alb = np.tile(np.array([0.56, 0.55, 0.52], np.float32), (len(pos), 1))
    alb *= (0.82 + 0.36 * fbm(pos, 2.2, 1))[:, None]                             # uneven weathering
    lichen = np.clip((fbm(pos, 6.0, 5) - 0.56) * 9, 0, 1) * np.clip(0.5 + nrm[:, 2], 0, 1)
    alb = alb * (1 - lichen[:, None]) + np.array([0.71, 0.72, 0.64], np.float32) * lichen[:, None]
    up = np.clip((nrm[:, 2] - 0.35) / 0.5, 0, 1)
    moss = up * np.clip((fbm(pos, 4.0, 9) - 0.42) * 5, 0, 1) * np.clip(1.5 - pos[:, 2] / 1.6, 0.25, 1)   # more of it lower down
    alb = alb * (1 - moss[:, None]) + np.array([0.27, 0.33, 0.22], np.float32) * moss[:, None]
    streak = np.clip((vnoise(pos * [1, 1, 0.12], 26, 4) - 0.55) * 4, 0, 1) * np.clip(1 - np.abs(nrm[:, 2]) * 1.6, 0, 1)   # rain marks on upright faces
    alb *= (1 - 0.4 * streak)[:, None]
    pos = rot_y(rot_x(pos, np.radians(2.2)), np.radians(-1.4))                   # the block has settled
    nrm = rot_y(rot_x(nrm, np.radians(2.2)), np.radians(-1.4))
    expo = S.exposure(pos[:n_fig].astype(np.float32), 0.035, 1.0)
    expo = np.concatenate([expo, p_expo.astype(np.float32)])
    rgb, e8 = S.shade(alb.astype(np.float32), nrm.astype(np.float32), expo, np.ones(len(pos), np.uint8), rng, 0.0, 0.62, 1.02)
    c = rgb.astype(np.float32); g = c @ LUM                                      # grey stone: the forest's green light is taken back out
    keep = (0.16 + 0.5 * np.concatenate([moss, np.zeros(0)])[:len(c)])[:, None]
    rgb = np.clip((c * keep + g[:, None] * (1 - keep)) * np.array([1.015, 1.0, 0.975], np.float32), 0, 255).astype(np.uint8)
    return dict(pos=to_three(pos), rgb=rgb, e8=e8, kind=np.ones(len(pos), np.uint8), count=count, area=area, opts={'near': [0.3, 0.9]})

# ---------------------------------------------------------------------------------------------- the pole
def pole(rng, count=110000):
    pos, nrm, alb, kind = S.load_raw(RAW, 'pole_preset_01'); area = S.load_raw.area
    expo = S.exposure(pos, 0.05, 0.8)
    rgb, e8 = S.shade(alb, nrm, expo, kind, rng, 0.0, 0.5, 1.0)
    return dict(pos=to_three(pos), rgb=rgb, e8=e8, kind=np.ones(len(pos), np.uint8), count=count, area=area, opts={'near': [0.3, 0.9]})

# ---------------------------------------------------------------------------------------------- wings, drawn
def curve(pts, n=120):
    """A smooth line through the given points (Catmull-Rom)."""
    P = np.asarray(pts, float); P = np.concatenate([P[:1] * 2 - P[1:2], P, P[-1:] * 2 - P[-2:-1]])
    out = []
    for i in range(1, len(P) - 2):
        t = np.linspace(0, 1, n, endpoint=False)[:, None]
        a, b, c, d = P[i - 1], P[i], P[i + 1], P[i + 2]
        out.append(0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (-a + 3 * b - 3 * c + d) * t ** 3))
    return np.concatenate(out + [P[-2:-1]])
def resample(line, step):
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
    s = np.arange(0, d[-1], step)
    return np.stack([np.interp(s, d, line[:, 0]), np.interp(s, d, line[:, 1])], 1), s, d[-1]
def wing_strokes(rng, side, size=1.0, drop=0.0):
    """One wing as three quick strokes, in metres; the pole's foot is the origin, x is to the right.
    The outline and the long feathers are one line that never leaves the picture."""
    j = lambda s=0.07: rng.normal(0, s, 2)
    S0 = np.array([0.2, 5.0]); W = np.array([1.7, 6.2]) + j(0.12); T = np.array([3.0, 2.9]) + j(0.14); B = np.array([0.5, 2.7]) + j(0.1)
    pts = [S0 + [-0.05, -0.12], S0 + j(0.02), [0.8, 5.9] + j(), W, [2.75, 5.5] + j(), [3.2, 4.25] + j()]
    n_f = int(rng.integers(5, 7)); top = lambda u: T * (1 - u) + B * u + np.array([0, 1.05 * np.sin(np.pi * u) ** 0.9 + 0.45 * u])
    for k in range(n_f):
        u0, u1 = k / n_f, (k + 1) / n_f; a, b = top(u0), top(u1)
        length = (1.3 - 0.6 * k / (n_f - 1)) * (0.85 + 0.3 * rng.random())
        tip = (a if k == 0 else (a + b) / 2) + np.array([0.0 if k == 0 else -0.16, 0.0 if k == 0 else -length]) + j(0.05)
        if k == 0: pts += [T + j(0.03)]
        else: pts += [a + (tip - a) * [0.2, 0.7] + j(0.03), tip]
        pts += [b + (tip - b) * [0.25, 0.6] + j(0.03), b + j(0.03)]
    pts += [B + [0.05, 0.5] + j(0.04)]                                           # the line runs on a little after the last feather
    strokes = [curve(pts, 40)]
    n_c = int(rng.integers(4, 6)); row = lambda u: np.array([2.5, 4.7]) * (1 - u) + np.array([0.55, 4.15]) * u + np.array([0, 0.55 * np.sin(np.pi * u)])
    pts = [row(0) + [0.12, 0.1]]
    for k in range(n_c):
        a, b = row(k / n_c), row((k + 1) / n_c); pts += [(a + b) / 2 + [-0.05, -0.38 - 0.16 * rng.random()] + j(0.03), b + j(0.03)]
    strokes.append(curve(pts, 40))
    if rng.random() < 0.6:                                                      # gone over once more near the top
        strokes.append(curve([[0.55, 5.6] + j(0.05), [1.25, 6.12] + j(0.06), W + [0.35, -0.1] + j(0.06), [2.6, 5.75] + j(0.06)], 40))
    out = []
    for s in strokes:
        s = (s - S0) * size + S0 + [0, -drop]; s[:, 0] *= side; out.append(s)
    return out
def wings(rng, step=0.0035):
    strokes = wing_strokes(rng, 1, 1.0, 0.0) + wing_strokes(rng, -1, 0.93, 0.14)
    # a ring above the top of the pole, gone round nearly twice
    t = np.linspace(0.3, 0.3 + 2 * np.pi * 1.8, 260); wob = 1 + 0.07 * np.sin(t * 2.3 + 1.0) + 0.02 * (t - t[0])
    ring = np.stack([0.6 * wob * np.cos(t), 0.16 * wob * np.sin(t) + 0.035 * np.cos(t)], 1)
    strokes.append(rot2(ring, np.radians(-7)) + [0.04, 6.95])
    pts, cols, total = [], [], 0.0
    for s in strokes:
        # a hand is never quite steady
        d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(s, axis=0), axis=1))]
        ph = rng.random(4) * 6.28
        s = s + np.stack([0.022 * np.sin(d * 2.1 + ph[0]) + 0.009 * np.sin(d * 7.3 + ph[1]), 0.022 * np.sin(d * 1.7 + ph[2]) + 0.009 * np.sin(d * 6.1 + ph[3])], 1)
        line, sd, L = resample(s, step); total += L
        press = 0.55 + 0.45 * np.clip(np.sin(np.clip(sd / 0.5, 0, np.pi / 2)) * np.sin(np.clip((L - sd) / 0.5, 0, np.pi / 2)), 0, 1)   # lighter where a stroke starts and stops
        press *= 0.78 + 0.22 * np.sin(sd * 2.3 + rng.random() * 6.28)
        for sigma, share, bright in ((0.007, 2.4, 1.0), (0.022, 1.1, 0.93)):
            n = rng.poisson(share * press)
            rep = np.repeat(np.arange(len(line)), n)
            p2 = line[rep] + rng.normal(0, sigma, (len(rep), 2))
            pts.append(np.column_stack([p2, rng.normal(0, 0.006, len(rep))])); cols.append(np.full(len(rep), bright))
    pos = np.concatenate(pts); b = np.concatenate(cols)
    rgb = np.clip(np.stack([b, b, b * 1.0], 1) * 255, 0, 255).astype(np.uint8)
    n = len(pos)
    return dict(pos=pos, rgb=rgb, e8=np.full(n, 255, np.uint8), kind=np.zeros(n, np.uint8), count=n, area=total * 0.05, grid=0.002,
                opts={'glow': 1.0, 'near': [0.3, 0.9]})
def rot2(p, a): c, s = np.cos(a), np.sin(a); return p @ np.array([[c, -s], [s, c]]).T

# ---------------------------------------------------------------------------------------------- the foil star
def inside(poly, p):
    x, y = p[:, 0], p[:, 1]; c = np.zeros(len(p), bool); n = len(poly)
    for i in range(n):
        x0, y0 = poly[i]; x1, y1 = poly[(i + 1) % n]
        hit = ((y0 > y) != (y1 > y)) & (x < (x1 - x0) * (y - y0) / (y1 - y0 + 1e-12) + x0)
        c ^= hit
    return c
def edge_dist(poly, p):
    d = np.full(len(p), 1e9)
    for i in range(len(poly)):
        a, b = poly[i], poly[(i + 1) % len(poly)]; ab = b - a
        t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1); d = np.minimum(d, np.linalg.norm(p - (a + t[:, None] * ab), axis=1))
    return d
def star(rng, count=46000, R=0.27, r=0.112):
    from scipy.spatial import Delaunay
    ang = np.pi / 2 + np.arange(10) * np.pi / 5
    rad = np.where(np.arange(10) % 2 == 0, R, r) * (1 + rng.normal(0, 0.035, 10))                       # cut by hand
    poly = np.stack([rad * np.cos(ang + rng.normal(0, 0.02, 10)), rad * np.sin(ang + rng.normal(0, 0.02, 10))], 1)
    p = (rng.random((count * 4, 2)) * 2 - 1) * R * 1.1; p = p[inside(poly, p)][:int(count * 1.15)]
    # foil that was crumpled once and smoothed flat again: one sheet of small flat facets with creases between them
    g = 0.0125; gx, gy = np.meshgrid(np.arange(-R * 1.2, R * 1.2, g), np.arange(-R * 1.2, R * 1.2, g * 0.87))
    gx = gx + (np.arange(gx.shape[0]) % 2)[:, None] * g / 2
    V = np.column_stack([gx.ravel(), gy.ravel()]) + rng.normal(0, g * 0.3, (gx.size, 2))
    hz = rng.normal(0, 0.0021, len(V)) + 0.004 * (fbm(np.column_stack([V, np.zeros(len(V))]), 9, 4) - 0.5)
    tri = Delaunay(V); sx = tri.find_simplex(p); ok = sx >= 0; p, sx = p[ok], sx[ok]
    Tm = tri.transform[sx]; b2 = np.einsum('nij,nj->ni', Tm[:, :2], p - Tm[:, 2]); bary = np.column_stack([b2, 1 - b2.sum(1)])
    vid = tri.simplices[sx]; z = (bary * hz[vid]).sum(1)
    A, Bv, C = [np.column_stack([V[vid[:, k]], hz[vid[:, k]]]) for k in range(3)]
    nrm = np.cross(Bv - A, C - A); nrm *= np.sign(nrm[:, 2:3]); nrm /= np.linalg.norm(nrm, axis=1, keepdims=True)
    crease = bary.min(1) * g                                                                              # roughly the distance to the nearest fold
    z = z + 0.02 * (p[:, 0] / R) ** 2 - 0.012 * (p[:, 1] / R)                                              # the card behind it has bowed
    # foil is a mirror: each facet shows whatever lies in the direction it throws the eye
    Rv = np.column_stack([2 * nrm[:, 2] * nrm[:, 0], 2 * nrm[:, 2] * nrm[:, 1], 2 * nrm[:, 2] ** 2 - 1])
    sky = np.clip((Rv[:, 1] + 0.22) / 0.5, 0, 1)                                                          # thrown upward: the sky
    K = len(tri.simplices); base = 0.36 + 0.6 * sky ** 0.8
    base *= (0.8 + 0.2 * rng.random(K))[sx]                                                              # no two facets alike
    hot = (rng.random(K) < 0.12)[sx] & (sky > 0.4); base[hot] = 1.0                                        # a few catch the sky whole
    base *= 0.94 + 0.12 * vnoise(np.column_stack([p, z]), 1100, 2)                                        # fine wrinkles
    base *= 1 - 0.28 * np.exp(-(crease / 0.0011) ** 2)                                                    # folds read a little darker
    ed = edge_dist(poly, p); base *= 0.55 + 0.45 * np.clip(ed / 0.004, 0, 1)                              # the cut edge of the card
    rgb = np.clip(np.stack([base * 0.985, base, base * 1.02], 1) * 255, 0, 255).astype(np.uint8)
    pos = np.column_stack([p, z])
    area = 0.5 * abs(np.dot(poly[:, 0], np.roll(poly[:, 1], -1)) - np.dot(poly[:, 1], np.roll(poly[:, 0], -1)))
    return dict(pos=pos, rgb=rgb, e8=np.full(len(pos), 255, np.uint8), kind=np.ones(len(pos), np.uint8), count=min(count, len(pos)), area=area, grid=0.0004,
                opts={'glow': 0.72, 'near': [0.25, 0.6]})

# ---------------------------------------------------------------------------------------------- the disc
def disc(rng, per_side=24000):
    def ring(n, r0, r1):
        r = np.sqrt(rng.random(n) * (r1 * r1 - r0 * r0) + r0 * r0); a = rng.random(n) * 2 * np.pi
        return np.column_stack([r * np.cos(a), r * np.sin(a)]), r
    A = lambda r0, r1: np.pi * (r1 * r1 - r0 * r0)
    full = A(0.0075, 0.06); parts = []
    for side in (0, 1):                                                         # 0: the side that is read; 1: the side that is written on
        n = per_side; p, r = ring(n, 0.0075, 0.06)
        hub = r < 0.0225; keep = ~hub | (rng.random(n) < 0.45); p, r, hub = p[keep], r[keep], hub[keep]   # clear plastic: thin
        if side == 0:
            c = 0.66 + 0.05 * np.sin(r * 5200) + rng.normal(0, 0.02, len(r))
            c = np.where(hub, 0.6 + 0.12 * (np.abs(r - 0.019) < 0.0012), c); c = np.where(r > 0.0583, 0.8, c)
            col = np.stack([c * 0.985, c, c * 1.02], 1)
        else:
            c = 0.80 + rng.normal(0, 0.012, len(r))
            c = np.where((r > 0.0462) & (r < 0.0474), 0.6, c); c = np.where((r > 0.0238) & (r < 0.0246), 0.62, c)
            c = np.where(hub, 0.62 + 0.1 * (np.abs(r - 0.019) < 0.0012), c)
            col = np.stack([c, c, c * 0.985], 1)
        z = np.full(len(r), 0.0006 if side == 0 else -0.0006)
        parts.append((np.column_stack([p, z]), col, np.full(len(r), side, np.uint8)))
    pos = np.concatenate([q[0] for q in parts]); col = np.concatenate([q[1] for q in parts]); kind = np.concatenate([q[2] for q in parts])
    rgb = np.clip(col * 255, 0, 255).astype(np.uint8)
    return dict(pos=pos, rgb=rgb, e8=np.full(len(pos), 255, np.uint8), kind=kind, count=len(pos), area=2 * full, grid=0.0002,
                opts={'glow': 0.6, 'near': [0.2, 0.5], 'disc': True})

# ---------------------------------------------------------------------------------------------- the tape player
def tape(rng, count=70000):
    pos, nrm, alb, kind = S.load_raw(RAW, 'tape_player'); area = S.load_raw.area
    pos = pos - [(pos[:, 0].min() + pos[:, 0].max()) / 2, (pos[:, 1].min() + pos[:, 1].max()) / 2, pos[:, 2].min()]
    expo = S.exposure(pos, 0.004, 0.7)
    rgb, e8 = S.shade(alb, nrm, expo, np.ones(len(pos), np.uint8), rng, 0.0, 0.6, 1.45)
    # a cord through the two lugs on top, tied above
    top = pos[:, 2].max(); hw = (pos[:, 0].max() - pos[:, 0].min()) / 2 * 0.72; apex = np.array([0.0, 0.0, top + 0.11])
    cord = []
    for sx in (-1, 1):
        a = np.array([sx * hw, 0.0, top - 0.004]); t = rng.random(2600)[:, None]
        sag = np.column_stack([np.zeros(len(t)), np.zeros(len(t)), -0.012 * np.sin(np.pi * t[:, 0])])
        cord.append(a + (apex - a) * t + sag + rng.normal(0, 0.0011, (len(t), 3)))
    knot = apex + rng.normal(0, 0.004, (900, 3))
    cp = np.concatenate(cord + [knot]); cc = np.tile(np.array([40, 40, 42], np.uint8), (len(cp), 1))
    n_body = int(count * 0.93)
    sel = rng.permutation(len(pos))[:n_body]
    pos = np.concatenate([pos[sel], cp]); rgb = np.concatenate([rgb[sel], cc]); e8 = np.concatenate([e8[sel], np.full(len(cp), 200, np.uint8)])
    return dict(pos=to_three(pos), rgb=rgb, e8=e8, kind=np.ones(len(pos), np.uint8), count=len(pos), area=area + 0.003, grid=0.0003,
                opts={'near': [0.2, 0.5], 'hang': [0.0, round(float(apex[2]), 4), 0.0]})

FINDS = {'angel': angel, 'pole': pole, 'wings': wings, 'star': star, 'disc': disc, 'tape': tape}

def preview(clouds, path):
    """Front and side views against the fog, toned as the page tones them."""
    from PIL import Image
    FOG = np.array([216, 216, 217], np.float32); panels = []
    for name, c in clouds.items():
        pos = c['pos']; g = c['opts'].get('glow', 0)
        col = c['rgb'].astype(np.float32) / 255; col = (col ** 1.3 * 0.82) * (1 - g) + col * g
        for yaw in (0, 0.9, np.pi):
            p = rot_y(pos, yaw) if yaw else pos
            H = 700; ext = np.ptp(p, axis=0); s = (H - 40) / max(ext[1], ext[0] * 0.8, 1e-6)
            Wd = int(ext[0] * s) + 40; img = np.tile(FOG if g < 0.9 else np.array([120, 124, 128], np.float32), (H, max(Wd, 60), 1))
            x = ((p[:, 0] - p[:, 0].min()) * s + 20).astype(int); y = (H - 20 - (p[:, 1] - p[:, 1].min()) * s).astype(int)
            o = np.argsort(p[:, 2]); r = max(1, int(round(1.1 * (c['area'] / len(p)) ** 0.5 * s)))
            for dx in range(r):
                for dy in range(r):
                    img[np.clip(y[o] + dy, 0, H - 1), np.clip(x[o] + dx, 0, img.shape[1] - 1)] = col[o] * 255
            panels.append(img.astype(np.uint8))
    W = sum(p.shape[1] for p in panels) + 10 * len(panels); canvas = np.full((700, W, 3), 40, np.uint8); x0 = 0
    for p in panels: canvas[:, x0:x0 + p.shape[1]] = p; x0 += p.shape[1] + 10
    Image.fromarray(canvas).save(path); print('preview', path, canvas.shape)

if __name__ == '__main__':
    mpath = os.path.join(OUT, 'forest.json'); manifest = json.load(open(mpath)); manifest.setdefault('finds', {})
    built = {}
    for name, fn in FINDS.items():
        if ONLY and name not in ONLY.split(','): continue
        rng = np.random.default_rng(abs(hash(name)) % 1000 if False else sum(map(ord, name)))
        c = fn(rng); built[name] = c
        if PREVIEW: continue
        entry, n, sizes, grid, ext = write_cloud(OUT, 'find_' + name, c['pos'], c['rgb'], c['e8'], c['kind'], c['count'], c['area'], rng, c.get('grid'))
        entry.update(c['opts']); manifest['finds'][name] = entry
        print(f'{name:6s} n={n:7d} kB={sum(sizes) // 1000:4d} size={[round(float(v), 3) for v in ext]} grid={grid} point={entry["pointSize"]}', flush=True)
    if PREVIEW: preview(built, PREVIEW)
    else: json.dump(manifest, open(mpath, 'w'))
