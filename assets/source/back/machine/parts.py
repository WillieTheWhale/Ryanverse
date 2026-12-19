"""parts.py: the hardware that is mounted on the machine: keys, lamps, windows, screws, grilles.

Every part takes the canvas, its position in CSS px and `zs`, the height of the surface it is
mounted on (parts are built relative to it, so they can sit on crowned panels).
`pressed` lowers the moving piece of a key (used to render the pressed-state sprites).
"""
import os
import numpy as np
from hf import (Box, Circle, Ellipse, Capsule, Poly, Fn, star_points, text_shape, smoothstep, clamp01, CH, screw)
import mats as M

FONT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fonts', 'Michroma-Regular.ttf')


def surface_at(cv, x, y):
    i = int(round(np.clip(y, 0, cv.h) * cv.ss))
    j = int(round(np.clip(x, 0, cv.w) * cv.ss))
    return float(cv.z[min(i, cv.H - 1), min(j, cv.W - 1)])


def ring(outer, inner):
    return outer - inner


# ----------------------------------------------------------------------------- lamps

def dome_button(cv, cx, cy, R, zs, lens=None, pressed=False, bezel=M.CHROME, well=M.RUBBER, rise=5.0, core=M.RED_CORE):
    """Round lit push button in a chrome collar."""
    lens = M.RED_LENS if lens is None else lens
    cv.solid(ring(Circle(cx, cy, R + 4.2), Circle(cx, cy, R + 1.0)), zs + 2.4, r=1.6, material=bezel, wall=8)
    cv.cut(Circle(cx, cy, R + 1.2), zs - 5.0, material=well, wall=10)
    top = zs + (rise - 3.6 if pressed else rise)
    cv.solid(Circle(cx, cy, R), top, r=R, rz=R * 0.62, material=lens, wall=12, puff=R)
    cv.glow(Circle(cx, cy, R), core, 0.5, inner=R * 0.9, lo=0.35)


def led(cv, cx, cy, zs, lens=None, R=2.6):
    lens = M.RED_LENS if lens is None else lens
    cv.solid(ring(Circle(cx, cy, R + 2.0), Circle(cx, cy, R + 0.4)), zs + 1.2, r=0.9, material=M.CHROME, wall=8)
    cv.cut(Circle(cx, cy, R + 0.5), zs - 1.5, material=M.RUBBER, wall=10)
    cv.solid(Circle(cx, cy, R), zs + 1.8, r=R, rz=R * 0.7, material=lens, wall=10, puff=R)


def pill_light(cv, cx, cy, length, R, zs, lens=None, angle=0.0, collar=True, core=M.ACID_CORE):
    """Capsule lamp (the yellow-green pill lights). length = overall length."""
    lens = M.ACID_LENS if lens is None else lens
    h = max(length / 2 - R, 0.0)
    ux, uy = np.cos(np.radians(angle)), np.sin(np.radians(angle))
    seg = (cx - ux * h, cy - uy * h, cx + ux * h, cy + uy * h)
    if collar:
        cv.cut(Capsule(*seg, R + 2.2), zs - 3.5, material=M.RUBBER, wall=10, lip=0.8)
    cv.solid(Capsule(*seg, R), zs + 2.2, r=R, rz=R * 0.75, material=lens, wall=10, puff=R)
    cv.glow(Capsule(*seg, R), core, 0.35, inner=R * 0.9, lo=0.45)


def oval_key(cv, cx, cy, a, b, zs, lens=None, pressed=False, rim=6.5, core=M.RED_CORE):
    """Oval lit key in a fat chrome ring (ENTER, LR)."""
    lens = M.RED_LENS if lens is None else lens
    outer, inner = Ellipse(cx, cy, a, b), Ellipse(cx, cy, a - rim, b - rim)
    cv.cut(Ellipse(cx, cy, a + 1.5, b + 1.5), zs - 1.5, material=M.RUBBER, wall=8, lip=1.0)
    cv.solid(ring(outer, inner), zs + 5.0, r=rim / 2, rz=3.4, material=M.CHROME, wall=10)
    cv.cut(Ellipse(cx, cy, a - rim + 0.3, b - rim + 0.3), zs - 4.0, material=M.RUBBER, wall=12)
    le = Ellipse(cx, cy, a - rim - 1.2, b - rim - 1.2)
    top = zs + (0.6 if pressed else 4.0)

    def crown(X, Y, d):
        k = np.minimum(le.k(X, Y), 1.0)
        return 3.2 * (np.sqrt(np.maximum(1.0 - k * k, 0.0)) - 1.0)
    cv.solid(le, top, r=2.2, rz=2.0, material=lens, wall=12, crown=crown)
    cv.glow(le, core, 0.45, inner=(b - rim) * 0.95, lo=0.3)


def nav_key(cv, x0, y0, x1, y1, zs, pressed=False, lamp=None, core=M.RED_CORE):
    """A wide brushed key with a round red jewel at its left end, in a rubber well."""
    h = y1 - y0
    cy = (y0 + y1) / 2
    cv.cut(Box(x0, y0, x1, y1, h / 2), zs - 5.0, material=M.RUBBER, wall=9, lip=1.2)
    kt = zs + (-0.6 if pressed else 2.6)
    kx0 = x0 + h + 1
    key = Box(kx0, y0 + 3, x1 - 4, y1 - 3, (3.5, (h - 6) / 2, (h - 6) / 2, 3.5))

    def crown(X, Y, d):
        return 1.4 * (1.0 - ((Y - cy) / (h / 2 - 3)) ** 2)
    cv.solid(key, kt, r=2.4, rz=1.8, material=M.SILVER, wall=10, crown=crown)
    R = h / 2 - 5.5
    jc = x0 + h / 2 + 1.5
    cv.solid(ring(Circle(jc, cy, R + 3.0), Circle(jc, cy, R + 0.6)), zs - 1.2, r=1.3, material=M.CHROME, wall=8)
    top = zs - (2.2 if pressed else 0.2)
    cv.solid(Circle(jc, cy, R), top + 2.5, r=R, rz=R * 0.6, material=(M.RED_LENS if lamp is None else lamp), wall=12, puff=R)
    cv.glow(Circle(jc, cy, R), core, 0.5, inner=R * 0.9, lo=0.35)
    return dict(label=(kx0, y0 + 3, x1 - 4, y1 - 3), jewel=(jc, cy, R))


def hazard_key(cv, x0, y0, x1, y1, zs, pressed=False, stripe=7.0, frame=7.0, lens=None):
    """EXIT: a lit key inside a plate painted with acid-green and black warning stripes."""
    lens = M.RED_LENS if lens is None else lens
    plate = Box(x0, y0, x1, y1, 5)
    cv.solid(plate, zs + 1.6, r=1.4, material=M.INK_BLACK, wall=8)

    def stripes(X, Y):
        s = np.mod((X - x0) + (Y - y0), stripe * 2) - stripe          # diagonal bands
        band = np.abs(s) - stripe / 2
        return np.maximum(band, plate.d(X, Y) + 0.8)
    cv.paint(Fn(stripes, plate.bbox()), M.ACID_PAINT)
    inner = Box(x0 + frame, y0 + frame, x1 - frame, y1 - frame, 4)
    cv.cut(inner.grow(1.2), zs - 3.5, material=M.RUBBER, wall=10)
    cv.solid(inner, zs + (0.4 if pressed else 3.4), r=2.4, rz=2.0, material=lens, wall=12)
    cv.glow(inner, M.RED_CORE, 0.35, inner=(y1 - y0 - 2 * frame) * 0.5, lo=0.4)
    return dict(label=(x0 + frame, y0 + frame, x1 - frame, y1 - frame))


# ----------------------------------------------------------------------------- windows

def window(cv, x0, y0, x1, y1, zs, bezel=5.0, r=6.0, depth=6.0, frame_mat=None, glass=None, gasket=2.2,
           frame_h=2.6, vertical=False):
    """A glass window set in a brushed frame: (x0, y0, x1, y1) is the visible glass."""
    frame_mat = (M.SILVER_V if vertical else M.SILVER) if frame_mat is None else frame_mat
    glass = M.GLASS if glass is None else glass
    g = gasket
    outer = Box(x0 - g - bezel, y0 - g - bezel, x1 + g + bezel, y1 + g + bezel, r + g + bezel)
    hole = Box(x0 - g, y0 - g, x1 + g, y1 + g, r + g)
    cv.solid(ring(outer, hole), zs + frame_h, r=bezel * 0.5, rz=frame_h * 0.75, material=frame_mat, wall=9)
    cv.cut(hole.grow(0.2), zs - depth, material=M.RUBBER, wall=12)
    cv.solid(ring(hole, Box(x0, y0, x1, y1, r)), zs - depth + 3.0, r=g / 2, rz=1.4, material=M.RUBBER, wall=8)
    cv.paint(Box(x0, y0, x1, y1, r), glass)
    return dict(glass=(x0, y0, x1, y1), outer=outer.bbox())


def slot(cv, x0, y0, zs, w=88, h=31):
    """Mount for one 88x31 web button: a shallow black tray with a thin bright frame."""
    f = 2.0
    outer = Box(x0 - f - 1, y0 - f - 1, x0 + w + f + 1, y0 + h + f + 1, 2.5)
    cv.solid(ring(outer, Box(x0 - 0.5, y0 - 0.5, x0 + w + 0.5, y0 + h + 0.5, 0.8)), zs + 1.4, r=1.2, rz=1.0,
             material=M.SILVER_PLAIN, wall=8)
    cv.cut(Box(x0 - 0.5, y0 - 0.5, x0 + w + 0.5, y0 + h + 0.5, 0.8), zs - 2.0, material=M.BLACK, wall=10)
    return dict(inner=(x0, y0, x0 + w, y0 + h))


# ----------------------------------------------------------------------------- vents, grilles, fasteners

def grille_round(cv, cx, cy, R, zs, pitch=5.2, hole=1.45):
    """Round speaker grille: perforated plate in a chrome ring."""
    cv.solid(ring(Circle(cx, cy, R + 4.5), Circle(cx, cy, R)), zs + 2.2, r=2.0, rz=1.8, material=M.CHROME, wall=8)
    cv.cut(Circle(cx, cy, R + 0.3), zs - 2.5, material=M.GRILLE, wall=10,
           floor_fn=lambda X, Y, d: 2.2 * np.sqrt(np.maximum(1 - ((X - cx) ** 2 + (Y - cy) ** 2) / (R * R), 0)))
    n = int(R / pitch) + 2
    for i in range(-n, n + 1):
        for j in range(-n, n + 1):
            x = cx + (j + (0.5 if i % 2 else 0.0)) * pitch
            y = cy + i * pitch * 0.866
            if np.hypot(x - cx, y - cy) < R - hole - 1.6:
                c = Circle(x, y, hole)
                w = cv.win(c.bbox(), 1.5)
                sl, X, Y = w
                d = c.d(X, Y)
                cv.z[sl] -= 2.6 * smoothstep(0.45, -0.45, d)
                cv._paint(sl, cv.cov(d), M.BLACK)


def grille_rect(cv, x0, y0, x1, y1, zs, pitch=5.0, hole=1.4, r=5.0):
    cv.cut(Box(x0, y0, x1, y1, r), zs - 2.0, material=M.GRILLE, wall=8, lip=0.8)
    nx = int((x1 - x0 - 6) / pitch)
    ny = int((y1 - y0 - 6) / (pitch * 0.866))
    ox = (x0 + x1) / 2 - (nx - 1) * pitch / 2
    oy = (y0 + y1) / 2 - (ny - 1) * pitch * 0.866 / 2
    for i in range(ny):
        for j in range(nx - (i % 2)):
            c = Circle(ox + (j + (0.5 if i % 2 else 0.0)) * pitch, oy + i * pitch * 0.866, hole)
            sl, X, Y = cv.win(c.bbox(), 1.5)
            d = c.d(X, Y)
            cv.z[sl] -= 2.4 * smoothstep(0.45, -0.45, d)
            cv._paint(sl, cv.cov(d), M.BLACK)


def vent_slots(cv, x0, y0, x1, y1, zs, n, vertical=False, width=3.2, depth=7.0):
    """n parallel slots filling the box. vertical=True: slots run up and down."""
    for k in range(n):
        t = (k + 0.5) / n
        if vertical:
            x = x0 + (x1 - x0) * t
            cap = Capsule(x, y0 + width / 2, x, y1 - width / 2, width / 2)
        else:
            y = y0 + (y1 - y0) * t
            cap = Capsule(x0 + width / 2, y, x1 - width / 2, y, width / 2)
        cv.cut(cap, zs - depth, material=M.BLACK, wall=5.0, lip=1.2)


def fastener(cv, cx, cy, zs, r=4.2, rng=None, kind='phillips'):
    screw(cv, cx, cy, r, zs + 0.9, M.STEEL, rng=rng, kind=kind)


# ----------------------------------------------------------------------------- badges and print

def nameplate(cv, cx, cy, w, h, zs, text='heaven!', size=None, lens=None):
    """Lit acid-green name badge with black lettering, in a black surround."""
    lens = M.ACID_PLATE if lens is None else lens
    x0, y0, x1, y1 = cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2
    cv.solid(Box(x0 - 7, y0 - 6, x1 + 7, y1 + 6, h / 2 + 6), zs + 2.6, r=3.0, rz=2.4, material=M.BLACK, wall=8)
    cv.cut(Box(x0 - 1.5, y0 - 1.5, x1 + 1.5, y1 + 1.5, h / 2 + 1.5), zs - 2.0, material=M.RUBBER, wall=10)
    plate = Box(x0, y0, x1, y1, h / 2)

    def crown(X, Y, d):
        return 2.4 * (1.0 - ((Y - cy) / (h / 2)) ** 2)
    cv.solid(plate, zs + 1.2, r=3.0, rz=2.4, material=lens, wall=12, crown=crown)
    cv.glow(plate, M.ACID_CORE, 0.30, inner=h * 0.5, lo=0.5)
    size = h * 0.62 if size is None else size
    t = text_shape(text, FONT, size, cx, cy + size * 0.02, 'cm', tracking=size * 0.06)
    cv.emboss(t, 0.5, width=0.8, material=M.INK_BLACK)
    return dict(plate=(x0, y0, x1, y1), ink=t.ink)


def star_badge(cv, cx, cy, R, zs):
    """Puffy chrome star in a round black dish."""
    cv.solid(ring(Circle(cx, cy, R + 5.0), Circle(cx, cy, R)), zs + 2.2, r=2.2, rz=1.8, material=M.CHROME, wall=8)
    cv.cut(Circle(cx, cy, R + 0.3), zs - 4.5, material=M.BLACK, wall=10, rb=4.0)
    st = Poly(star_points(cx, cy + R * 0.04, R * 0.80, R * 0.40), r=R * 0.085)
    cv.solid(st, zs + 3.5, r=R * 0.30, rz=R * 0.30, material=M.CHROME, wall=10, puff=R * 0.30)


def print_text(cv, text, x, y, size, anchor='lt', material=None, tracking=None, height=0.18):
    """Silk-screened lettering (raised a hair so it catches the light)."""
    material = M.INK_WHITE if material is None else material
    t = text_shape(text, FONT, size, x, y, anchor, tracking=size * 0.08 if tracking is None else tracking)
    cv.emboss(t, height, width=0.6, material=material)
    return t.ink


def engrave_text(cv, text, x, y, size, anchor='lt', depth=0.7, material=None, tracking=None):
    t = text_shape(text, FONT, size, x, y, anchor, tracking=size * 0.08 if tracking is None else tracking)
    cv.emboss(t, -depth, width=0.9, material=material)
    return t.ink
