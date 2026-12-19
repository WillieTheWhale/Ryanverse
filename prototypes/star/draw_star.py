#!/usr/bin/env python3
"""Draws the walking star: every frame of the sprite sheet, as if stamped in ink.

    source scripts/env.sh
    python3 -I prototypes/star/draw_star.py            # all frames -> prototypes/star/out/ + shipped files
    python3 -I prototypes/star/draw_star.py --quick    # lower supersampling, nothing shipped (for looking)

How a frame is made
  1. A small rig (body centre, lean, five points, two legs solved from the feet, shoes) gives filled
     shapes at SS times the final size.
  2. Each shape is "printed": paper first, then its colour plate shifted off register, then the black key
     plate, whose line weight and edges are driven by noise fields that travel with the body.
  3. A pale paper keyline is added round the whole figure, a few ink specks are thrown, and the frame
     is reduced by majority vote, so every pixel is one of six flat colours with a hard edge.

Everything is in sheet pixels (the sheet is drawn at 2x: 144 px cells shown at 72 CSS px), y down.
"""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

QUICK = '--quick' in sys.argv
SS = 3 if QUICK else 4          # supersampling
CELL = 144                      # one frame, sheet px
HR = CELL * SS
GROUND = 136                    # y of the soles in every frame
COLS = 6

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(HERE, 'out')

# ---- palette -------------------------------------------------------------------------------------------
NONE, PAPER, YELLOW, INK, BLUE, SKY = range(6)
PALETTE = {
    NONE:   (0, 0, 0, 0),
    PAPER:  (0xF6, 0xF0, 0xD6, 255),   # unprinted stock: keyline, soles, gaps
    YELLOW: (0xFF, 0xD2, 0x14, 255),
    INK:    (0x00, 0x00, 0x00, 255),
    BLUE:   (0x18, 0x18, 0xA8, 255),   # the machine's deep blue
    SKY:    (0x68, 0xB8, 0xE8, 255),   # the machine's light blue
}
PRIORITY = [INK, YELLOW, BLUE, PAPER, SKY, NONE]   # tie-break order when reducing

yy, xx = np.mgrid[0:HR, 0:HR].astype(np.float32)
X = (xx + 0.5) / SS
Y = (yy + 0.5) / SS


# ---- small geometry helpers ----------------------------------------------------------------------------
def rad(a): return a * math.pi / 180.0

def rot(p, a, c=(0.0, 0.0)):
    """Rotate p about c by a degrees, clockwise on screen (y down)."""
    ca, sa = math.cos(rad(a)), math.sin(rad(a))
    x, y = p[0] - c[0], p[1] - c[1]
    return (c[0] + x * ca - y * sa, c[1] + x * sa + y * ca)

def polar(c, r, a): return (c[0] + r * math.cos(rad(a)), c[1] + r * math.sin(rad(a)))
def add(p, q): return (p[0] + q[0], p[1] + q[1])
def sub(p, q): return (p[0] - q[0], p[1] - q[1])
def mul(p, k): return (p[0] * k, p[1] * k)
def lerp(p, q, t): return (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)
def length(p): return math.hypot(p[0], p[1])
def unit(p):
    l = length(p) or 1.0
    return (p[0] / l, p[1] / l)
def perp(p): return (-p[1], p[0])


def poly(points):
    im = Image.new('1', (HR, HR), 0)
    ImageDraw.Draw(im).polygon([(x * SS, y * SS) for x, y in points], fill=1)
    return np.array(im, dtype=bool)

def seg_dist(p0, p1):
    """Distance from every pixel to the segment p0-p1."""
    vx, vy = p1[0] - p0[0], p1[1] - p0[1]
    l2 = vx * vx + vy * vy or 1e-6
    t = np.clip(((X - p0[0]) * vx + (Y - p0[1]) * vy) / l2, 0, 1)
    return np.hypot(X - (p0[0] + t * vx), Y - (p0[1] + t * vy))

def stroke(points, r):
    """A round-ended line of radius r through the points (r may be a (start, end) pair)."""
    r0, r1 = (r, r) if np.isscalar(r) else r
    n = len(points) - 1
    m = np.zeros((HR, HR), bool)
    for i in range(n):
        ra = r0 + (r1 - r0) * i / n
        rb = r0 + (r1 - r0) * (i + 1) / n
        p0, p1 = points[i], points[i + 1]
        vx, vy = p1[0] - p0[0], p1[1] - p0[1]
        l2 = vx * vx + vy * vy or 1e-6
        t = np.clip(((X - p0[0]) * vx + (Y - p0[1]) * vy) / l2, 0, 1)
        d = np.hypot(X - (p0[0] + t * vx), Y - (p0[1] + t * vy))
        m |= d < (ra + (rb - ra) * t)
    return m

def bezier(p0, p1, p2, n=14):
    return [(((1 - t) ** 2) * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
             ((1 - t) ** 2) * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]) for t in np.linspace(0, 1, n)]

def ellipse(c, rx, ry, a=0.0):
    ca, sa = math.cos(rad(a)), math.sin(rad(a))
    dx, dy = X - c[0], Y - c[1]
    u = dx * ca + dy * sa
    v = -dx * sa + dy * ca
    return (u / rx) ** 2 + (v / ry) ** 2 < 1.0

def sdf(mask):
    """Signed distance in sheet px, negative inside."""
    return (ndi.distance_transform_edt(~mask) - ndi.distance_transform_edt(mask)).astype(np.float32) / SS

def grow(mask, r):
    if r >= 0:
        return ndi.distance_transform_edt(~mask) <= r * SS
    return ndi.distance_transform_edt(mask) > -r * SS

def soften(mask, convex, concave):
    """Round the outside corners by `convex` px and the inside corners by `concave` px."""
    m = mask
    if convex > 0: m = grow(grow(m, -convex), convex)
    if concave > 0: m = grow(grow(m, concave), -concave)
    return m


# ---- noise that travels with the body --------------------------------------------------------------------
_noise_cache = {}
def noise(seed, sigma, anchor=(0.0, 0.0)):
    """Smooth noise with unit spread; `sigma` is its grain in sheet px. `anchor` slides the field, so a
    texture can ride along with a moving shape instead of crawling over it."""
    key = (seed, sigma)
    if key not in _noise_cache:
        rng = np.random.default_rng(seed)
        n = ndi.gaussian_filter(rng.standard_normal((HR, HR)).astype(np.float32), sigma * SS, mode='wrap')
        _noise_cache[key] = n / n.std()
    n = _noise_cache[key]
    sx, sy = int(round(anchor[0] * SS)), int(round(anchor[1] * SS))
    return np.roll(n, (sy, sx), axis=(0, 1)) if (sx or sy) else n


# ---- the print ---------------------------------------------------------------------------------------------
YELLOW_SHIFT = (2.6, 2.2)     # how far each colour plate missed the key plate, sheet px
BLUE_SHIFT = (-2.2, 1.8)
KEYLINE = 2.3                 # width of the paper left round the figure
LIGHT = (0.55, 0.83)          # the key line is heavier where the edge faces this way (down and right)

class Print:
    def __init__(self, anchor, seed, boil=0):
        self.L = np.zeros((HR, HR), np.uint8)
        self.U = np.zeros((HR, HR), bool)          # everything the key plate and paper cover
        self.anchor = anchor                       # body centre: textures follow it
        self.seed = seed
        self.boil = boil                           # per-frame seed for the little that changes each frame

    def n(self, k, sigma):
        return noise(self.seed * 100 + k, sigma, self.anchor)

    def rough(self, k, amp=1.0, slow=1.0):
        """Edge wander: slow wobble of the hand + fast tooth of the ink. Small marks pass slow=0, or the
        wobble could swallow them whole."""
        r = 0.50 * self.n(k + 1, 1.15)
        if slow:
            r = r + slow * 0.85 * self.n(k, 5.0)
            if self.boil:
                r = r + slow * 0.35 * noise(9000 + self.boil * 7 + k, 3.0)
        return r * amp

    def part(self, S, fill, t=5.0, shift=None, k=0, tvar=0.26, bias=0.24, voids=1.0, ink=True, clip=None):
        """Print one solid shape: paper, then the colour plate off register, then the key line.
        `clip` limits where anything is laid down (used to lay the near leg over what is behind it)."""
        d = sdf(S)
        every = np.ones((HR, HR), bool) if clip is None else clip
        if ink:
            g = ndi.gaussian_filter(d, 1.2 * SS)
            gy, gx = np.gradient(g)
            gl = np.hypot(gx, gy) + 1e-6
            facing = (gx * LIGHT[0] + gy * LIGHT[1]) / gl
            tf = t * np.clip(1 + tvar * self.n(k + 2, 7.0), 0.6, 1.55) * (1 + bias * facing)
            outer = tf * 0.40
            inner = -tf * 0.60
            do = d + self.rough(k + 3, 0.75)
            di = d + self.rough(k + 5, 0.90)
            body = do < outer
            line = body & (di > inner)
            nick = (self.n(k + 7, 0.9) > 2.75) & (self.n(k + 8, 6.0) > 0.2)      # rare skips in the line
            line &= ~nick
        else:
            body = d + self.rough(k + 3, 0.6) < 0
            line = None
        self.L[body & every] = PAPER
        self.U |= body & every
        if fill != PAPER:
            sx, sy = shift or (0, 0)
            ds = np.roll(d, (int(round(sy * SS)), int(round(sx * SS))), axis=(0, 1))
            f = ds + self.rough(k + 9, 0.8) < 0.6
            if voids:
                near = np.clip((ds + 11) / 11, 0, 1)                    # more misses toward the edge
                v = self.n(k + 11, 1.25) - 0.55 * near * voids
                f &= ~(v > 2.3)
                f &= ~((self.n(k + 12, 0.8) > 3.0) & (self.n(k + 13, 9.0) > 0.6))
            ok = body | ((self.L == NONE) & (d < (t * 0.4 if ink else 0) + KEYLINE - 0.4))
            self.L[f & ok & every] = fill
        if line is not None:
            self.L[line & every] = INK
        return d

    def ink(self, mask, k=20, amp=0.55, clip=None, slow=0.35):
        """Key-plate detail (face, treads): solid black with a toothy edge."""
        m = sdf(mask) + self.rough(k, amp, slow) < 0
        if clip is not None: m &= clip
        self.L[m] = INK
        self.U |= m

    def flat(self, mask, colour, k=30, amp=0.5, clip=None, slow=0.35):
        m = sdf(mask) + self.rough(k, amp, slow) < 0
        if clip is not None: m &= clip
        self.L[m] = colour

    def specks(self, centre, spread, seed, n_in=7, n_out=5):
        """A few flecks: black inside the fill, yellow off the edge (ink off the block's shoulder)."""
        rng = np.random.default_rng(seed)
        placed = 0
        tries = 0
        while placed < n_in and tries < 400:
            tries += 1
            a = rng.uniform(0, 360); r = spread * math.sqrt(rng.uniform(0.05, 0.9))
            p = polar(centre, r, a)
            iy, ix = int(p[1] * SS), int(p[0] * SS)
            if not (0 <= iy < HR and 0 <= ix < HR) or self.L[iy, ix] != YELLOW: continue
            m = ellipse(p, rng.uniform(0.55, 1.15), rng.uniform(0.5, 0.95), rng.uniform(0, 180))
            if (self.L[grow(m, 2.5)] == INK).any(): continue           # keep clear of the line and the face
            self.L[m & (self.L == YELLOW)] = INK
            placed += 1
        edge = ndi.distance_transform_edt(~self.U) / SS
        placed = 0
        tries = 0
        while placed < n_out and tries < 400:
            tries += 1
            a = rng.uniform(0, 360); r = spread * rng.uniform(0.9, 1.5)
            p = polar(centre, r, a)
            iy, ix = int(p[1] * SS), int(p[0] * SS)
            if not (2 * SS <= iy < HR - 2 * SS and 2 * SS <= ix < HR - 2 * SS): continue
            if not (KEYLINE + 1.5 < edge[iy, ix] < KEYLINE + 7): continue
            m = ellipse(p, rng.uniform(0.6, 1.2), rng.uniform(0.55, 1.0), rng.uniform(0, 180))
            self.L[m & (self.L == NONE)] = YELLOW if placed % 3 else INK
            placed += 1

    def finish(self):
        """Paper keyline, then reduce by majority vote to flat colours with hard edges."""
        d = ndi.distance_transform_edt(~self.U) / SS
        key = (d + 0.30 * self.n(41, 4.0) < KEYLINE) & (self.L == NONE)
        self.L[key] = PAPER
        blocks = self.L.reshape(CELL, SS, CELL, SS)
        best = np.zeros((CELL, CELL), np.uint8)
        score = np.full((CELL, CELL), -1.0)
        for rank, lab in enumerate(PRIORITY):
            c = (blocks == lab).sum(axis=(1, 3)) - rank * 1e-3
            if lab == NONE: c = c - 0.5 if False else c
            take = c > score
            best[take] = lab
            score[take] = c[take]
        return best


# ---- the character ---------------------------------------------------------------------------------------
# Body, in its own frame (origin at the middle of the body, y down, before lean and squash): (radius, angle).
STAR = dict(
    top=(48, -91), arm_r=(44, -14), arm_l=(46, 197),
    neck_r=(23.5, -51), neck_l=(24.5, 231),
    waist_r=(23.0, 22), waist_l=(24.0, 159),
)
HIP_Y = 14.0            # hips below the body centre
THIGH, SHIN = 21.0, 20.0
STAND_Y = GROUND - 71.0 # body centre when standing

# Shoe, side view, toe to +x, origin at the ankle.
SHOE_HEEL = (-11.0, 17.0)    # where the heel meets the ground
SHOE_TOE = (23.0, 17.0)      # where the toe meets the ground

def shoe_shapes(ankle, ang, face=1, scale=1.0):
    """Masks of one sneaker: (upper, sole, toe cap, shine)."""
    def T(p):
        q = (p[0] * face * scale, p[1] * scale)
        return add(ankle, rot(q, ang * face))
    rear = poly([T(p) for p in [(-10.5, -5.0), (6.0, -5.5), (8.5, 12), (-10.5, 12)]])
    mid = poly([T(p) for p in [(-3, -5.5), (7, -5.5), (17, -3.5), (25.5, 6), (24, 12), (-3, 12)]])
    toe = ellipse(T((15.0, 4.5)), 11.0 * scale, 9.0 * scale, ang * face)
    upper = soften(rear | mid | toe, 3.2, 2.6)
    upper &= ~poly([T(p) for p in [(-30, 12.5), (50, 12.5), (50, 40), (-30, 40)]])       # flat where it meets the sole
    sole = soften(poly([T(p) for p in [(-12.5, 9.5), (27.0, 9.5), (27.0, 17.0), (-12.5, 17.0)]]), 3.0, 0)
    cap = upper & poly([T(p) for p in [(18.5, -12), (40, -12), (40, 14), (20.5, 14)] + bezier((20.5, 14), (15.5, 5), (18.5, -12), 6)])
    shine = stroke([T(p) for p in bezier((1.5, -1.0), (7.5, -2.0), (13.0, 0.5), 6)], 1.45 * scale)
    return upper, sole, cap, shine

def sole_shapes(c, ang, scale=1.0):
    """The underside of a sneaker, seen when the star sits with its feet toward you."""
    def T(p): return add(c, rot((p[0] * scale, p[1] * scale), ang))
    rim = soften(poly([T(p) for p in [(-12, -18), (12, -18), (13.5, 10), (10, 19), (-10, 19), (-13.5, 10)]]), 7.0, 0)
    pad = grow(rim, -5.4)
    treads = np.zeros((HR, HR), bool)
    for y in (-8.5, -2.0, 4.5):
        treads |= stroke([T((-5.5, y)), T((5.5, y))], 1.25 * scale)
    heel = stroke([T((-4.0, 12.0)), T((4.0, 12.0))], 1.6 * scale)
    return rim, pad, treads | heel


def knee_of(hip, ankle, l1=THIGH, l2=SHIN, forward=1):
    """Two-bone leg: where the knee goes, bending toward `forward` (+1 = +x)."""
    dx, dy = ankle[0] - hip[0], ankle[1] - hip[1]
    full = math.hypot(dx, dy) or 1e-3
    dist = min(max(full, abs(l1 - l2) + 0.01), l1 + l2 - 0.01)
    ux, uy = dx / full, dy / full
    a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist)
    h = math.sqrt(max(l1 * l1 - a * a, 0.0))
    k1 = (hip[0] + ux * a - uy * h, hip[1] + uy * a + ux * h)
    k2 = (hip[0] + ux * a + uy * h, hip[1] + uy * a - ux * h)
    return k1 if (k1[0] - k2[0]) * forward >= 0 else k2

def taper(p0, p1, r0, r1):
    vx, vy = p1[0] - p0[0], p1[1] - p0[1]
    l2 = vx * vx + vy * vy or 1e-6
    t = np.clip(((X - p0[0]) * vx + (Y - p0[1]) * vy) / l2, 0, 1)
    return np.hypot(X - (p0[0] + t * vx), Y - (p0[1] + t * vy)) < (r0 + (r1 - r0) * t)

def leg_shape(root, knee, ankle, w_root=11.5, w_knee=8.4, w_ankle=6.6):
    """A tapering, bendable star point: wide where it leaves the body, narrow at the ankle."""
    b = unit(sub(ankle, knee))
    end = add(ankle, mul(b, 2.0))                         # the end sits inside the shoe
    return taper(root, knee, w_root, w_knee) | taper(knee, end, w_knee, w_ankle)


def figure(pr, c, lean=0.0, squash=(1.0, 1.0), top=None, arm_r=None, arm_l=None, legs=(), face=None,
           pole=None, extras=None, star=None):
    """Print the whole star into `pr`. `legs` is a list of dicts (see the poses below)."""
    S = dict(STAR)
    if star: S.update(star)
    if top: S['top'] = top
    if arm_r: S['arm_r'] = arm_r
    if arm_l: S['arm_l'] = arm_l

    def B(p):                                             # body frame -> sheet
        return add(c, rot((p[0] * squash[0], p[1] * squash[1]), lean))
    def Bp(name): return B(polar((0, 0), *S[name]))

    torso_pts = [Bp('top'), Bp('neck_r'), Bp('arm_r'), Bp('waist_r'), B((18.5, HIP_Y + 3.0)), B((8, HIP_Y + 9.5)),
                 B((-8, HIP_Y + 9.5)), B((-18.5, HIP_Y + 3.0)), Bp('waist_l'), Bp('arm_l'), Bp('neck_l')]
    torso = poly(torso_pts)

    solved = []
    for lg in legs:
        hip = B(lg.get('hip', (0, HIP_Y)))
        ankle = lg['ankle']
        knee = lg.get('knee') or knee_of(hip, ankle, forward=lg.get('bend', 1))
        solved.append(dict(lg, hip=hip, knee=knee, shape=leg_shape(hip, knee, ankle, *lg.get('w', (11.5, 8.4, 6.6)))))

    def shoe(lg, k):
        if lg.get('shoe') == 'sole':
            rim, pad, treads = sole_shapes(lg['sole_at'], lg.get('sole_ang', 0.0), lg.get('scale', 1.0))
            pr.part(rim, BLUE, t=3.0, shift=BLUE_SHIFT, k=k, voids=0.4)
            pr.part(pad, PAPER, t=2.0, k=k + 20, ink=True, bias=0.1, tvar=0.15)
            pr.ink(treads, k=k + 40, amp=0.4, clip=grow(pad, -1.0))
            return
        upper, sole, cap, shine = shoe_shapes(lg['ankle'], lg.get('shoe_ang', 0.0), lg.get('face', 1), lg.get('scale', 1.0))
        d = pr.part(upper, BLUE, t=3.6, shift=BLUE_SHIFT, k=k, voids=0.6)
        inside = d < -2.6
        pr.flat(cap, PAPER, k=k + 26, amp=0.3, clip=inside)
        pr.ink(np.abs(sdf(cap)) < 1.0, k=k + 28, amp=0.3, clip=inside | (d < -1.0) & cap & False)
        pr.flat(shine, SKY, k=k + 30, amp=0.3, clip=inside & (pr.L == BLUE))
        pr.part(sole, PAPER, t=2.5, k=k + 20, bias=0.10, tvar=0.18)

    BODY = dict(t=5.2, shift=YELLOW_SHIFT, k=0)
    body = torso.copy()
    for lg in solved: body |= lg['shape']
    body = soften(body, 4.2, 3.6)

    # 1. the star: torso and legs as one stamped shape
    d_body = pr.part(body, YELLOW, **BODY)
    # 2. far shoes, then the near leg laid back over them (and over the far leg), away from the hips
    for i, lg in enumerate(solved):
        if lg.get('depth') == 'far': shoe(lg, 300 + 100 * i)
    for i, lg in enumerate(solved):
        if lg.get('depth') == 'near':
            over = ~grow(torso, 2.5)
            pr.part(soften(lg['shape'] | (torso & grow(lg['shape'], 6)), 4.2, 3.6), YELLOW, clip=over & grow(lg['shape'], 4.0), **BODY)

    # 3. face
    f = face or {}
    fc = B((f.get('dx', 0.0), f.get('dy', -3.0)))
    fa = lean + f.get('tilt', 0.0)
    def F(p): return add(fc, rot(p, fa))
    gap = f.get('gap', 8.0)
    eyes = f.get('eyes', 'open')
    inside = d_body < -4.0
    for side in (-1, 1):
        ex = side * gap + f.get('look', 0.0)
        narrow = f.get('narrow', {}).get(side, 1.0)
        if eyes == 'open':
            pr.ink(ellipse(F((ex, -4.0)), 3.4 * narrow, 7.2, fa + side * 3.0), k=60 + side, amp=0.4, clip=inside)
        elif eyes == 'wide':
            pr.ink(ellipse(F((ex, -4.5)), 3.8 * narrow, 8.0, fa + side * 3.0), k=60 + side, amp=0.4, clip=inside)
        elif eyes == 'blink':
            pr.ink(stroke([F((ex - 4.2, -3.0)), F((ex + 4.2, -3.0))], 1.55), k=64 + side, amp=0.35, clip=inside)
        elif eyes == 'shut':      # asleep: lids curve down
            pr.ink(stroke([F(p) for p in bezier((ex - 4.6, -4.2), (ex, 0.4), (ex + 4.6, -4.2), 8)], 1.5), k=66 + side, amp=0.35, clip=inside)
        elif eyes == 'glad':      # mid-air: lids curve up
            pr.ink(stroke([F(p) for p in bezier((ex - 4.8, -1.5), (ex, -8.5), (ex + 4.8, -1.5), 8)], 1.7), k=68 + side, amp=0.35, clip=inside)
    mouth = f.get('mouth', 'smile')
    mx = f.get('look', 0.0) * 0.8
    if mouth == 'smile':
        w, dip, up = f.get('mw', 12.0), f.get('dip', 8.0), f.get('skew', 0.0)
        pr.ink(stroke([F(p) for p in bezier((mx - w, 8.0 + up), (mx, 8.0 + dip * 2), (mx + w, 8.0 - up), 12)], 1.75), k=70, amp=0.4, clip=inside)
    elif mouth == 'open':
        m = poly([F(p) for p in [(mx - 10, 8), (mx + 10, 8)] + bezier((mx + 10, 8), (mx, 25), (mx - 10, 8), 10)])
        pr.ink(soften(m, 1.5, 0), k=72, amp=0.4, clip=inside)
    elif mouth == 'small':
        pr.ink(ellipse(F((mx + 0.5, 12.0)), 2.6, 2.1, fa), k=74, amp=0.3, clip=inside)
    elif mouth == 'flat':
        pr.ink(stroke([F(p) for p in bezier((mx - 6, 11.5), (mx, 13.0), (mx + 6, 11.0), 6)], 1.6), k=76, amp=0.35, clip=inside)

    # 4. shoes of the near and merged legs
    for i, lg in enumerate(solved):
        if lg.get('depth') != 'far': shoe(lg, 500 + 100 * i)
    if pole:                                              # the flag stick, and the point that grips it
        stick = sdf(stroke([pole[0], pole[1]], 1.55)) + pr.rough(700, 0.4, 0.2)
        pr.L[stick < 1.5] = INK
        pr.L[stick < 0] = PAPER
        pr.U |= stick < 1.5
        grip = ellipse(pole[2], 5.4, 4.2, -18)
        pr.part(grip, YELLOW, t=3.4, shift=YELLOW_SHIFT, k=720, voids=0, bias=0.15)
    if extras: extras(pr, B, F)
    return B


# ---- poses -------------------------------------------------------------------------------------------------
def shoe_ankle(pivot, at, ang, face=1):
    """Ankle position for a shoe turned `ang` about its heel or toe, which rests at `at`."""
    loc = SHOE_HEEL if pivot == 'heel' else SHOE_TOE
    q = rot((loc[0] * face, loc[1]), ang * face)
    return (at[0] - q[0], at[1] - q[1])

STRIDE = 120.0                       # sheet px the ground moves in one full cycle (8 frames)
ADV = STRIDE / 8
HEEL0 = 19.0                         # where the heel lands, ahead of the body centre
SHOE_LEN = SHOE_TOE[0] - SHOE_HEEL[0]

def walk_leg(k, cx):
    """Ankle and shoe angle of one leg at step k (0..7) of its own cycle. Stance is k 0..4: the sole stays
    on its spot on the ground while the body travels ADV a frame; swing is k 5..7."""
    hx = cx + HEEL0 - ADV * k
    if k == 0: ang = -30.0; return shoe_ankle('heel', (hx, GROUND), ang), ang
    if k == 1: ang = 0.0;   return shoe_ankle('heel', (hx, GROUND), ang), ang
    if k == 2: ang = 0.0;   return shoe_ankle('heel', (hx, GROUND), ang), ang
    if k == 3: ang = 8.0;   return shoe_ankle('toe', (hx + SHOE_LEN, GROUND), ang), ang
    if k == 4: ang = 28.0;  return shoe_ankle('toe', (hx + SHOE_LEN, GROUND), ang), ang
    if k == 5: return (cx - 29.0, GROUND - 34.0), 54.0
    if k == 6: return (cx - 9.0, GROUND - 43.0), 34.0
    return (cx + 25.0, GROUND - 37.0), -42.0

def pose_walk(i, pr_seed=1):
    cx = 62.0
    bob = [1.0, 4.0, 0.5, -3.5][i % 4]
    lean = [-9.0, -6.0, -5.0, -8.0][i % 4]
    sway = math.cos(2 * math.pi * i / 8)
    c = (cx, GROUND - 69.0 + bob)
    squash = [(1.0, 1.0), (1.03, 0.96), (1.0, 1.0), (0.98, 1.025)][i % 4]
    a_near, s_near = walk_leg(i % 8, cx)
    a_far, s_far = walk_leg((i + 4) % 8, cx)
    def root(a): return (max(-10.0, min(10.0, (a[0] - cx) * 0.40)), HIP_Y)
    legs = [
        dict(depth='far', hip=root(a_far), ankle=a_far, shoe_ang=s_far),
        dict(depth='near', hip=root(a_near), ankle=a_near, shoe_ang=s_near),
    ]
    pr = Print(c, pr_seed, boil=i + 1)
    figure(pr, c, lean=lean, squash=squash,
           top=(48, -91 - 5 * math.sin(2 * math.pi * (i - 1) / 4)),
           arm_r=(44, -14 - 10 * sway), arm_l=(46, 197 - 10 * sway),
           legs=legs,
           face=dict(dx=6.0, dy=-3.0, look=1.2, narrow={1: 0.86}, skew=1.6, mw=11.0))
    pr.specks(c, 28, 77)
    return pr.finish()


def stand_legs(c, spread=21.0, lift=(0.0, 0.0)):
    return [
        dict(depth='merge', hip=(-11.5, HIP_Y), ankle=(c[0] - spread, GROUND - 17.0 - lift[0]), face=-1, bend=-1, scale=0.94),
        dict(depth='merge', hip=(11.5, HIP_Y), ankle=(c[0] + spread, GROUND - 17.0 - lift[1]), face=1, bend=1, scale=0.94),
    ]

def pose_stand(kind):
    c = (72.0, STAND_Y + (2.0 if kind == 'b' else 0.0))
    squash = (1.02, 0.975) if kind == 'b' else (1.0, 1.0)
    pr = Print(c, 1)
    figure(pr, c, squash=squash, legs=stand_legs(c),
           face=dict(eyes='blink' if kind == 'blink' else 'open'))
    pr.specks(c, 28, 77)
    return pr.finish()


# The pointing star holds a flag stick in its other hand; the flag itself is real text laid over by the
# page, so the sheet only carries the stick. FLAG_TIP is where the flag hangs (sheet px, unmirrored frame).
FLAG_TIP = (25.0, 11.0)

def pose_point(kind, beat=0):
    """kind: 'ready' (the wind-up), 'side', 'diag', 'up'. The pointing limb is one of the star's own points,
    stretched toward the thing (to the right here; the page mirrors the frame for the left)."""
    c = (72.0, STAND_Y)
    star = {}
    if kind == 'ready':
        c = (72.0, STAND_Y + 4.0)
        kw = dict(squash=(1.05, 0.94), arm_r=(40, 6), arm_l=(42, 176), face=dict(eyes='wide', mouth='small', look=1.5))
        pole = None
    else:
        reach = 2.5 * beat
        if kind == 'side':
            kw = dict(lean=4.0 + beat, arm_r=(62 + reach, -6), top=(47, -95), face=dict(look=2.6, skew=1.2))
            star = dict(waist_r=(22.0, 30), neck_r=(23.0, -44))
        elif kind == 'diag':
            kw = dict(lean=2.0 + 0.6 * beat, arm_r=(63 + reach, -41), top=(46, -100), face=dict(look=2.2, dy=-3.6, skew=1.2))
            star = dict(neck_r=(24.0, -68), waist_r=(22.5, 14))
        else:
            # the arm goes up beside the head: an armpit under it keeps it an arm and not a wall
            kw = dict(lean=-4.0, arm_r=(64 + 0.6 * reach, -69), top=(42, -122), face=dict(look=1.2, dy=-3.0))
            star = dict(neck_r=(23.0, -96), waist_r=(20.5, -24), neck_l=(25.0, 219))
        kw['arm_l'] = (46, 207)
        c = (72.0, STAND_Y + (1.0 if beat else 0.0))
        hand = None
        pole = True
    pr = Print(c, 1)
    if pole:
        # the stick runs from below the left hand up to the flag
        lean = kw.get('lean', 0.0)
        hand = add(c, rot(polar((0, 0), 41, 207), lean))
        tip = (FLAG_TIP[0], FLAG_TIP[1] + (1.0 if beat else 0.0))
        d = unit(sub(hand, tip))
        pole = (add(hand, mul(d, 12.0)), tip, hand)
    figure(pr, c, legs=stand_legs(c), pole=pole, star=star, **kw)
    pr.specks(c, 28, 77)
    return pr.finish()


def pose_jump(kind):
    if kind == 'crouch':
        c = (72.0, STAND_Y + 9.0)
        kw = dict(squash=(1.10, 0.86), arm_r=(43, 10), arm_l=(45, 172), top=(45, -91),
                  face=dict(eyes='wide', mw=8.0, dip=4.5, dy=-2.5))
        legs = stand_legs(c, spread=23.0)
    elif kind == 'air':
        c = (72.0, STAND_Y - 5.0)
        kw = dict(squash=(0.95, 1.07), arm_r=(47, -40), arm_l=(49, 221), top=(50, -90),
                  star=dict(neck_r=(23.5, -64), neck_l=(24.5, 243), waist_r=(22, 12), waist_l=(23, 168)),
                  face=dict(eyes='glad', mouth='open', dy=-4.0))
        legs = [
            dict(depth='merge', hip=(-11.5, HIP_Y), ankle=(c[0] - 24.0, GROUND - 29.0), shoe_ang=26.0, face=-1, bend=-1, scale=0.94),
            dict(depth='merge', hip=(11.5, HIP_Y), ankle=(c[0] + 25.0, GROUND - 33.0), shoe_ang=14.0, face=1, bend=1, scale=0.94),
        ]
    else:
        c = (72.0, STAND_Y + 6.0)
        kw = dict(squash=(1.08, 0.90), arm_r=(46, -2), arm_l=(48, 184), top=(46, -91), face=dict(dy=-2.5))
        legs = stand_legs(c, spread=24.0)
    pr = Print(c, 1)
    figure(pr, c, legs=legs, **kw)
    pr.specks(c, 28, 77)
    return pr.finish()


def zed(at, size):
    """One letter z, as three strokes."""
    x, y = at
    w = size * 0.82
    return stroke([(x, y), (x + w, y), (x, y + size), (x + w, y + size)], max(1.25, size * 0.14))

def pose_sit(kind):
    """Sitting with its feet toward you, so you see the soles. kind: 'sit', 'a', 'b'."""
    breathe = 1.0 if kind == 'b' else 0.0
    c = (71.0, GROUND - 45.0 + breathe)
    lean = 6.0
    squash = (1.04 + 0.02 * breathe, 0.95 - 0.02 * breathe)
    def sole_leg(side):
        at = (c[0] + side * 23.0 + 1.0, GROUND - 17.6)
        hip = (side * 12.0, HIP_Y)
        return dict(depth='merge', hip=hip, ankle=(at[0], at[1] - 4.0), knee=(at[0] - side * 1.0, at[1] - 9.0),
                    shoe='sole', sole_at=at, sole_ang=side * 13.0, scale=0.92, w=(11.0, 9.5, 8.5))
    face = dict(eyes='blink', mouth='flat', dy=-2.0) if kind == 'sit' else \
           dict(eyes='shut', mouth='small' if kind == 'a' else 'flat', dy=-2.0)
    def extras(pr, B, F):
        if kind == 'sit': return
        zs = [((106, 30), 7.5)] if kind == 'a' else [((108, 27), 8.0), ((120, 11), 10.5)]
        for at, size in zs:
            pr.L[(sdf(zed(at, size)) + pr.rough(90, 0.4, 0.0) < 0) & (pr.L == NONE)] = PAPER
    pr = Print(c, 1)
    figure(pr, c, lean=lean, squash=squash, legs=[sole_leg(-1), sole_leg(1)],
           top=(45 - breathe, -78 + 2 * breathe), arm_r=(43, 4 + 2 * breathe), arm_l=(45, 182 - 2 * breathe),
           star=dict(neck_r=(23.5, -44), waist_r=(22.0, 34), waist_l=(23.0, 150)), face=face, extras=extras)
    pr.specks(c, 28, 77)
    return pr.finish()


POSES = []     # (name, frame function, duration ms)
for i in range(8): POSES.append(('walk', (lambda i=i: pose_walk(i)), 125))
POSES.append(('stand', lambda: pose_stand('a'), 560))
POSES.append(('stand', lambda: pose_stand('b'), 560))
POSES.append(('blink', lambda: pose_stand('blink'), 140))
POSES.append(('ready', lambda: pose_point('ready'), 140))
for kind in ('side', 'diag', 'up'):
    POSES.append(('point-' + kind, (lambda kind=kind: pose_point(kind, 0)), 620))
    POSES.append(('point-' + kind, (lambda kind=kind: pose_point(kind, 1)), 380))
POSES.append(('jump', lambda: pose_jump('crouch'), 90))
POSES.append(('jump', lambda: pose_jump('air'), 300))
POSES.append(('jump', lambda: pose_jump('land'), 130))
POSES.append(('sit', lambda: pose_sit('sit'), 260))
POSES.append(('sleep', lambda: pose_sit('a'), 1100))
POSES.append(('sleep', lambda: pose_sit('b'), 1100))


def render_all():
    frames = []
    for n, (name, fn, ms) in enumerate(POSES):
        lab = fn()
        edge = np.concatenate([lab[:3].ravel(), lab[-3:].ravel(), lab[:, :3].ravel(), lab[:, -3:].ravel()])
        if edge.any(): print(f'  ! frame {n} ({name}) reaches the edge of its cell')
        frames.append((name, lab, ms))
        print(f'  {n:2d} {name}', flush=True)
    return frames

def to_rgba(lab):
    lut = np.array([PALETTE[i] for i in range(6)], np.uint8)
    return lut[lab]

def hexc(c): return '#%02X%02X%02X' % c[:3]

def main():
    os.makedirs(OUT, exist_ok=True)
    frames = render_all()
    rows = (len(frames) + COLS - 1) // COLS
    sheet = np.zeros((rows * CELL, COLS * CELL, 4), np.uint8)
    for n, (name, lab, ms) in enumerate(frames):
        r, cidx = divmod(n, COLS)
        sheet[r * CELL:(r + 1) * CELL, cidx * CELL:(cidx + 1) * CELL] = to_rgba(lab)
    im = Image.fromarray(sheet, 'RGBA')
    im.save(os.path.join(OUT, 'sheet.png'), optimize=True)
    np.save(os.path.join(OUT, 'labels.npy'), np.stack([f[1] for f in frames]))
    with open(os.path.join(OUT, 'frames.json'), 'w') as fh:
        json.dump([dict(pose=f[0], ms=f[2]) for f in frames], fh)
    with open(os.path.join(OUT, 'meta.json'), 'w') as fh:
        json.dump(dict(stride=STRIDE, cell=CELL, ground=GROUND), fh)
    print('wrote', os.path.join(OUT, 'sheet.png'), sheet.shape)
    if QUICK:
        return

    # ---- what ships ----
    pub = os.path.join(ROOT, 'public', 'heaven', 'star')
    src = os.path.join(ROOT, 'src', 'heaven', 'star')
    os.makedirs(pub, exist_ok=True); os.makedirs(src, exist_ok=True)
    webp = os.path.join(pub, 'star.webp')
    im.save(webp, 'WEBP', lossless=True, quality=100, method=6, exact=False)
    back = np.asarray(Image.open(webp).convert('RGBA'))
    same = (back[..., 3] == sheet[..., 3]).all() and (back[sheet[..., 3] > 0] == sheet[sheet[..., 3] > 0]).all()
    print('wrote', webp, os.path.getsize(webp), 'bytes; lossless round trip:', bool(same))

    poses = {}
    recs = []
    for n, (name, lab, ms) in enumerate(frames):
        r, cidx = divmod(n, COLS)
        p = poses.setdefault(name, dict(first=n, count=0, ms=[]))
        recs.append(dict(pose=name, index=p['count'], x=cidx * CELL, y=r * CELL, w=CELL, h=CELL, ms=ms))
        p['count'] += 1; p['ms'].append(ms)
    used = sorted(set(np.unique(np.stack([f[1] for f in frames]))) - {NONE})
    data = dict(
        image='star.webp', width=COLS * CELL, height=rows * CELL,
        scale=2, cell=CELL, columns=COLS, rows=rows,
        ground=GROUND,                    # y of the soles inside a cell
        stride=STRIDE,                    # sheet px the ground moves under one 8-frame walk cycle
        flag=list(FLAG_TIP),              # top of the flag stick in the point frames (unmirrored)
        facing='right',
        palette=[hexc(PALETTE[i]) for i in used],
        note='Sheet is drawn at 2x: show a cell at 72 CSS px. The walk is stepped by distance (stride/8 per frame); '
             'its ms is the pace at 60 CSS px a second. point-* frames point to the right: mirror for the left.',
        poses=poses, frames=recs,
    )
    with open(os.path.join(pub, 'star.json'), 'w') as fh:
        json.dump(data, fh, indent=1); fh.write('\n')
    print('wrote', os.path.join(pub, 'star.json'))

    half = CELL / 2
    lines = [
        '// Written by prototypes/star/draw_star.py from the same numbers as public/heaven/star/star.json.',
        '// Do not edit by hand: run the script again.',
        f'export const CELL = {int(half)};                       // one frame, CSS px (the sheet is drawn at 2x)',
        f'export const COLS = {COLS};',
        f'export const ROWS = {rows};',
        f'export const FOOT = {(GROUND - half) / 2:g};                       // cell centre to the soles, CSS px',
        f'export const STRIDE = {STRIDE / 2:g};                     // CSS px of ground under one 8-frame walk cycle',
        f'export const FLAG = [{(FLAG_TIP[0] - half) / 2:g}, {(FLAG_TIP[1] - half) / 2:g}] as const;   // flag stick top from the cell centre, unmirrored',
        f'export const COLOURS = {len(used)};',
        '/** pose -> [first frame, ms of each frame] */',
        'export const POSES = {',
    ]
    for name, p in poses.items():
        key = name if name.isidentifier() else repr(name)
        lines.append(f"  {key}: [{p['first']}, [{', '.join(str(m) for m in p['ms'])}]],")
    lines += ['} as const;', 'export type Pose = keyof typeof POSES;', '']
    with open(os.path.join(src, 'sheet.ts'), 'w') as fh:
        fh.write('\n'.join(lines))
    print('wrote', os.path.join(src, 'sheet.ts'))

if __name__ == '__main__':
    main()
