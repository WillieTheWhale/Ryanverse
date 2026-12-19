"""machine.py: the desktop cockpit frame ("master" layout), as a height field for render.py.

    python3 -I machine.py out.npz [--ss 2] [--pressed] [--json layout.json]

The master is the machine at one canonical size. Everything is laid out so it can be cut into
pieces that the page stretches:

    columns   left wing 0..LW | centre LW..W-RW | right wing W-RW..W
    wings     A (fixed) | R1 (stretch) | M (fixed) | R2 (stretch) | B (fixed)        top to bottom
    hood      ramp (stretch) | crest (fixed) | ramp (stretch)                        left to right
    screen    a 9-slice silver bezel
    console   strip A: CL (fixed) | status display (stretch) | CR (fixed)
              strip B: ramp (stretch) | chin (stretch, holds the 88x31 trays) | ramp (stretch)

Rule that makes the cuts invisible: inside a stretch zone nothing varies along the stretch axis
except S-curves that start and end with zero slope, and every cut line sits where the model is
uniform along the cut. Cut lines between a wing and the centre run down the middle of a groove.
"""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))   # python3 -I does not add the script folder
import numpy as np
from hf import *
import mats as M
import parts as P

# ----------------------------------------------------------------------------- layout numbers (CSS px)
LW, RW = 192, 340                 # wing widths
RAMP_X, CREST = 180, 420          # hood: ramp length in the master, crest width
C0 = RAMP_X * 2 + CREST           # centre width in the master
W = LW + C0 + RW
ZA, ZR, ZM = 120, 140, 268        # wing zones: A and B, ramp, M
H = ZA * 2 + ZR * 2 + ZM
HT, HB = 88, 136                  # hood and console heights
XC0, XC1 = LW, W - RW             # centre column
Y_A, Y_R1, Y_M, Y_R2 = ZA, ZA + ZR, ZA + ZR + ZM, ZA + ZR + ZM + ZR     # wing zone boundaries
CORNER_Y, JOINT_Y = 44, 20        # top outline: at the outer corners, at the wing/hood joint (crest = 0)
JOINT_B = 16                      # bottom outline rise at the wing/console joint (chin = 0)
BULGE = 16                        # side outline: inset at the corners (0 at mid height)
RC = 76                           # outer corner radius
RAIL = 16                         # width of the tubular rails
CHIN_RAMP = 150                   # console strip B ramp length in the master
Y_STRIP = H - 57                  # console strip A / strip B boundary
Z_BASE, Z_PANEL, Z_RAIL = 6.0, 20.0, 33.0


def s_ramp(x, x0, x1, y0, y1):
    return y0 + (y1 - y0) * smoother((x - x0) / (x1 - x0))


def ytop(x):
    y = np.full_like(x, float(CORNER_Y))
    y = np.where(x > 92, s_ramp(x, 92, XC0, CORNER_Y, JOINT_Y), y)
    y = np.where(x > XC0, s_ramp(x, XC0, XC0 + RAMP_X, JOINT_Y, 0), y)
    y = np.where(x > XC1 - RAMP_X, s_ramp(x, XC1 - RAMP_X, XC1, 0, JOINT_Y), y)
    y = np.where(x > XC1, s_ramp(x, XC1 + 40, W - 92, JOINT_Y, CORNER_Y), y)
    return y


def ybot(x):
    y = np.full_like(x, float(H - CORNER_Y))
    y = np.where(x > 92, s_ramp(x, 92, XC0, H - CORNER_Y, H - JOINT_B), y)
    y = np.where(x > XC0, s_ramp(x, XC0, XC0 + CHIN_RAMP, H - JOINT_B, H), y)
    y = np.where(x > XC1 - CHIN_RAMP, s_ramp(x, XC1 - CHIN_RAMP, XC1, H, H - JOINT_B), y)
    y = np.where(x > XC1, s_ramp(x, XC1 + 40, W - 92, H - JOINT_B, H - CORNER_Y), y)
    return y


def xleft(y):
    x = np.full_like(y, float(BULGE))
    x = np.where(y > Y_A, s_ramp(y, Y_A, Y_R1, BULGE, 0), x)
    x = np.where(y > Y_M, s_ramp(y, Y_M, Y_R2, 0, BULGE), x)
    return x


def _curve_d(f, t, other, sign):
    """First-order distance to the curve other = f(t); negative on the side given by sign."""
    e = 0.25
    slope = (f(t + e) - f(t - e)) / (2 * e)
    return sign * (f(t) - other) / np.sqrt(1.0 + slope * slope)


def d_outline(X, Y):
    dt = _curve_d(ytop, X, Y, 1.0)          # inside: Y > ytop
    db = _curve_d(ybot, X, Y, -1.0)         # inside: Y < ybot
    dl = _curve_d(xleft, Y, X, 1.0)         # inside: X > xleft
    dr = _curve_d(lambda y: W - xleft(y), Y, X, -1.0)
    return rint(np.maximum(dt, db), np.maximum(dl, dr), RC)


FULL = (0, 0, W, H)
OUTLINE = Fn(d_outline, FULL)


def half(axis, value, sign):
    """Half plane: sign=+1 keeps coordinates greater than value."""
    if axis == 'x':
        return Fn(lambda X, Y: sign * (value - X), FULL)
    return Fn(lambda X, Y: sign * (value - Y), FULL)


def band(axis, a, b):
    if axis == 'x':
        return Fn(lambda X, Y: np.maximum(a - X, X - b), FULL)
    return Fn(lambda X, Y: np.maximum(a - Y, Y - b), FULL)


def build(ss=2, pressed=False):
    cv = Canvas(W, H, ss)
    rng = np.random.default_rng(7)
    info = {}

    # ------------------------------------------------------------------ chassis
    cv.paint(OUTLINE, M.RUBBER)                                   # sets the film alpha
    cv.solid(OUTLINE.grow(-1.0), Z_BASE, r=3, material=M.RUBBER)

    # ------------------------------------------------------------------ pods
    def framed(shape, bbox, crown, rail_shape=None, clip=None):
        """Panel plus tubular rails. rail_shape: shape whose outline the rails follow (default: shape).
        clip: optional shape that everything is cut to (for the open-ended centre pods)."""
        rs = rail_shape or shape
        inner = rs.grow(-RAIL)
        panel = Op(shape, rs.grow(-RAIL * 0.5), 'and')
        rails = Op(rs, inner, 'sub')
        if clip is not None:
            panel, rails = Op(panel, clip, 'and'), Op(rails, clip, 'and')
        cv.solid(panel, Z_PANEL, r=1.5, material=M.BLUE_DEEP, crown=crown, bbox=bbox)
        cv.solid(rails, Z_RAIL, r=RAIL / 2, rz=Z_RAIL - Z_PANEL, material=M.BLUE, bbox=bbox)
        return inner

    def vbarrel(xc, hw, h=4.0):
        return lambda X, Y, d: h * np.maximum(1.0 - ((X - xc) / hw) ** 2, 0.0)

    def hbarrel(yc, hh, h=3.0):
        return lambda X, Y, d: h * np.maximum(1.0 - ((Y - yc) / hh) ** 2, 0.0)

    # wings: closed pods
    wingL = Op(OUTLINE, half('x', LW - 2, -1), 'and', r=11)
    wingR = Op(OUTLINE, half('x', W - RW + 2, 1), 'and', r=11)
    innerL = framed(wingL, (0, 0, LW, H), vbarrel(LW / 2, LW / 2))
    innerR = framed(wingR, (W - RW, 0, W, H), vbarrel(W - RW / 2, RW / 2, 5.0))
    # hood and console: open-ended, rails only along the top and bottom
    hood_ext = Op(OUTLINE, half('y', HT - 2, -1), 'and')
    hood_clip = band('x', XC0 + 2, XC1 - 2)
    framed(Op(hood_ext, hood_clip, 'and'), (XC0, 0, XC1, HT), hbarrel(44, 40), rail_shape=hood_ext, clip=hood_clip)
    con_ext = Op(OUTLINE, half('y', H - HB + 2, 1), 'and')
    framed(Op(con_ext, hood_clip, 'and'), (XC0, H - HB, XC1, H), hbarrel(H - 66, 60), rail_shape=con_ext, clip=hood_clip)

    # chrome pinstripe just inside the wing rails
    cv.bead(innerL, 3.2, 0.9, 0.8, M.CHROME, bbox=(0, 0, LW, H))
    cv.bead(innerR, 3.2, 0.9, 0.8, M.CHROME, bbox=(W - RW, 0, W, H))

    # ------------------------------------------------------------------ screen bezel (silver, 9-slice)
    BX0, BY0, BX1, BY1 = XC0 + 2, HT + 2, XC1 - 2, H - HB - 2
    BW, GK, GI = 18, 3, 5                      # bezel width, gasket, inner glass margin that stays in the frame image
    bo = Box(BX0, BY0, BX1, BY1, 15)
    bi = Box(BX0 + BW, BY0 + BW, BX1 - BW, BY1 - BW, 8)
    cv.solid(bo - bi, 31.0, r=5.5, rz=4.5, material=M.SILVER, wall=10)

    def side_bars(X, Y):                       # left and right bars are brushed vertically: mitred at 45 degrees
        d = np.maximum(bo.d(X, Y), -bi.d(X, Y))
        dx = np.minimum(X - BX0, BX1 - X)
        dy = np.minimum(Y - BY0, BY1 - Y)
        return np.maximum(d, dx - dy)
    cv.paint(Fn(side_bars, bo.bbox()), M.SILVER_V)
    for cx, cy, sx, sy in ((BX0, BY0, 1, 1), (BX1, BY0, -1, 1), (BX0, BY1, 1, -1), (BX1, BY1, -1, -1)):   # mitre joints
        seg = Capsule(cx + sx * 4.5, cy + sy * 4.5, cx + sx * (BW - 1.0), cy + sy * (BW - 1.0), 0.3)
        sl, X, Y = cv.win(seg.bbox(), 2)
        d = seg.d(X, Y)
        cv.z[sl] -= 0.7 * smoothstep(0.7, 0.0, d)
        cv._paint(sl, cv.cov(d - 0.2) * 0.8, M.BLACK)
    gi = Box(BX0 + BW + GK, BY0 + BW + GK, BX1 - BW - GK, BY1 - BW - GK, 6)
    cv.solid(bi - gi, 26.0, r=GK / 2, rz=1.6, material=M.RUBBER, wall=8)
    cv.solid(gi, 20.0, r=0.2, material=M.GLASS)
    for cx in (BX0 + 30, BX1 - 30):
        for cy in (BY0 + BW / 2, BY1 - BW / 2):
            P.fastener(cv, cx, cy, 31.0 - 1.0, r=3.6, rng=rng)
    info['screen'] = dict(cell=[BX0 - 2, BY0 - 2, BX1 + 2, BY1 + 2], glass=[gi.x0, gi.y0, gi.x1, gi.y1],
                          border=BW + GK + GI + 2, radius=6)

    # ------------------------------------------------------------------ wing troughs (stretch zones): the machine's guts
    def trough(x0, x1, y0, y1):
        cv.cut(Box(x0, y0, x1, y1, 3.5), 9.0, material=M.BLACK, wall=10, lip=1.5)

    def pipe(x, y0, y1, r=5.5, material=M.CHROME, top=None):
        top = (9.0 + r * 1.75) if top is None else top
        cv.solid(Box(x - r, y0 + 1, x + r, y1 - 1, 0.5), top, r=r, rz=r * 0.95, material=material, wall=8)

    def ribbon(x0, x1, y0, y1, n, top=14.5, red_first=True):
        """Flat ribbon cable: n conductors side by side, the first one marked red."""
        pitch = (x1 - x0) / n
        grey = mat('#a9adb4', rough=0.5, spec=0.4)
        red = mat('#c81c14', rough=0.5, spec=0.4)

        def crown(X, Y, d):
            u = (X - x0) / pitch
            return 1.3 * (np.abs(np.sin(np.pi * u)) - 1.0)
        b = Box(x0, y0 + 1, x1, y1 - 1, 0.5)
        cv.solid(b, top, r=1.0, material=grey, wall=8, crown=crown)
        if red_first:
            cv.paint(Box(x0, y0 + 1, x0 + pitch, y1 - 1, 0.3), red)

    for (y0, y1) in ((Y_A - 4, Y_R1 + 4), (Y_M - 4, Y_R2 + 4)):
        # left wing
        trough(46, 162, y0, y1)
        ribbon(53, 107, y0, y1, 22)
        pipe(122, y0, y1, 5.5)
        pipe(138, y0, y1, 4.0, material=M.BLUE_LIGHT)
        pipe(151, y0, y1, 5.5)
        # right wing
        xr = W - RW
        trough(xr + 30, W - 44, y0, y1)
        pipe(xr + 43, y0, y1, 6.0)
        pipe(xr + 60, y0, y1, 6.0)
        ribbon(xr + 74, xr + 158, y0, y1, 34)
        pipe(xr + 172, y0, y1, 4.0, material=M.BLUE_LIGHT)
        pipe(xr + 186, y0, y1, 4.0, material=M.RED_PIPE)
        ribbon(xr + 198, xr + 258, y0, y1, 24)
        pipe(xr + 272, y0, y1, 6.0)
        pipe(xr + 287, y0, y1, 3.2, material=M.ACID_PIPE)

    # ------------------------------------------------------------------ left wing, zone A: star badge
    zs = P.surface_at(cv, 88, 92)
    P.star_badge(cv, 86, 90, 19, zs)
    P.print_text(cv, 'HV<XE>-N', 122, 71, 4.6, 'lm')
    P.fastener(cv, 160, 84, P.surface_at(cv, 160, 84), r=3.4, rng=rng)
    P.fastener(cv, 126, 100, P.surface_at(cv, 126, 100), r=3.4, rng=rng)
    P.led(cv, 147, 100, P.surface_at(cv, 147, 100), lens=M.ACID_LENS)
    info['star'] = [86, 90, 19]

    # ------------------------------------------------------------------ left wing, zone M: navigation keys
    keys = []
    ky0 = Y_R1 + (ZM - (6 * 34 + 5 * 6)) / 2
    for k in range(6):
        y0 = ky0 + k * 40
        zs = P.surface_at(cv, 96, y0 + 17) - 0.6
        kk = P.nav_key(cv, 24, y0, 168, y0 + 34, zs, pressed=pressed)
        keys.append(dict(well=[24, y0, 168, y0 + 34], label=list(kk['label']), jewel=list(kk['jewel'])))
    info['nav'] = keys

    # ------------------------------------------------------------------ left wing, zone B: speaker, phones
    gy = H - 92
    P.grille_round(cv, 84, gy, 22, P.surface_at(cv, 84, gy), pitch=4.6, hole=1.25)
    jx, jy = 136, H - 82                                           # headphone socket
    zs = P.surface_at(cv, jx, jy)
    cv.solid(P.ring(Circle(jx, jy, 8.5), Circle(jx, jy, 4.2)), zs + 2.2, r=2.0, rz=1.8, material=M.CHROME, wall=8)
    cv.cut(Circle(jx, jy, 4.4), zs - 6.0, material=M.BLACK, wall=10)
    P.print_text(cv, 'PHONES', jx, jy + 16, 4.8, 'cm')
    P.fastener(cv, 160, H - 100, P.surface_at(cv, 160, H - 100), r=3.4, rng=rng)

    # ------------------------------------------------------------------ right wing, zone A: visitor counter
    xr = W - RW
    cg = [xr + 32, 72, xr + 146, 100]                              # 6 digits of 19 px
    zs = P.surface_at(cv, xr + 89, 86)
    P.window(cv, *cg, zs, bezel=5.0, r=3.0)
    P.print_text(cv, 'VISITORS', cg[0] + 1, 57, 5.2, 'lm')
    info['counter'] = cg
    P.vent_slots(cv, xr + 172, 64, xr + 226, 102, P.surface_at(cv, xr + 199, 84), 5, width=3.4)
    P.led(cv, xr + 246, 76, P.surface_at(cv, xr + 246, 76))
    P.led(cv, xr + 262, 76, P.surface_at(cv, xr + 262, 76))
    P.print_text(cv, 'REC', xr + 254, 90, 4.4, 'cm')
    P.fastener(cv, xr + 282, 100, P.surface_at(cv, xr + 282, 100), r=3.4, rng=rng)

    # ------------------------------------------------------------------ right wing, zone M: player bay
    by0 = Y_R1 + (ZM - 232) / 2
    bay = [xr + 31, by0, xr + 306, by0 + 232]                      # 275 x 232: player 275x116 + playlist 275x116
    zs = P.surface_at(cv, xr + 168, by0 + 116)
    P.window(cv, *bay, zs, bezel=5.5, r=2.0, depth=7.0, gasket=2.4, vertical=False)
    info['bay'] = bay

    # ------------------------------------------------------------------ right wing, zone B: connection display, slash pills
    cg2 = [xr + 32, H - 100, xr + 132, H - 74]
    P.window(cv, *cg2, P.surface_at(cv, xr + 82, H - 87), bezel=5.0, r=3.0)
    P.print_text(cv, 'CONNECTION', cg2[0] + 1, H - 58, 5.2, 'lm')
    info['connection'] = cg2
    for k in range(4):
        px = xr + 168 + k * 26
        P.pill_light(cv, px, H - 86, 34, 5.0, P.surface_at(cv, px, H - 86), angle=-58)
    P.fastener(cv, xr + 282, H - 100, P.surface_at(cv, xr + 282, H - 100), r=3.4, rng=rng)

    # ------------------------------------------------------------------ hood: crest
    cxm = (XC0 + XC1) / 2
    zs = P.surface_at(cv, cxm, 43)
    npl = P.nameplate(cv, cxm, 43, 166, 30, zs)
    info['nameplate'] = list(npl['plate'])
    pills = []
    for k in range(4):
        px = cxm - 183 + k * 23
        P.pill_light(cv, px, 43, 16, 4.2, P.surface_at(cv, px, 43))
        pills.append([px, 43])
    info['pills'] = pills
    ug = [cxm + 108, 32, cxm + 186, 54]
    P.window(cv, *ug, P.surface_at(cv, cxm + 147, 43), bezel=5.0, r=11.0, frame_mat=M.CHROME)
    info['urgent'] = ug
    # hood ramp zones: three grip grooves that run out to the wings
    for (x0, x1) in ((XC0 + 2, XC0 + RAMP_X + 8), (XC1 - RAMP_X - 8, XC1 - 2)):
        for gy_ in (46.5, 53.0, 59.5):
            cap = Capsule(x0 - 20 if x0 < cxm else x0, gy_, x1 if x0 < cxm else x1 + 20, gy_, 1.3)
            cv.cut(Op(cap, hood_clip, 'and'), Z_PANEL - 2.2, material=M.BLACK, wall=3.0, lip=0.8,
                   bbox=(max(cap.bbox()[0], XC0), gy_ - 3, min(cap.bbox()[2], XC1), gy_ + 3))

    # ------------------------------------------------------------------ console strip A: ENTER, status display, LR, EXIT
    ry = H - HB + 2 + 45
    zs = P.surface_at(cv, XC0 + 62, ry)
    ent = [XC0 + 16, ry - 24, XC0 + 108, ry + 24]
    P.oval_key(cv, XC0 + 62, ry, 46, 24, zs, pressed=pressed)
    info['enter'] = ent
    sg = [XC0 + 130, ry - 14, XC1 - 160, ry + 14]
    P.window(cv, *sg, P.surface_at(cv, cxm, ry), bezel=5.0, r=4.0)
    info['status'] = sg
    lr = [XC1 - 144, ry - 18, XC1 - 104, ry + 18]
    P.oval_key(cv, XC1 - 124, ry, 20, 18, P.surface_at(cv, XC1 - 124, ry), lens=M.BLUE_LENS, pressed=pressed, rim=5.0,
               core=M.BLUE_CORE)
    info['lr'] = lr
    P.print_text(cv, 'LOW ROAD', XC1 - 124, ry + 27, 4.6, 'cm')
    ex = [XC1 - 94, ry - 22, XC1 - 8, ry + 22]
    hk = P.hazard_key(cv, *ex, P.surface_at(cv, XC1 - 51, ry), pressed=pressed, stripe=6.0, frame=6.0)
    info['exit'] = ex
    info['cuts_console_a'] = [XC0 + 146, XC1 - 176]

    # ------------------------------------------------------------------ console strip B: trays for 88x31 buttons
    sy = Y_STRIP + 4
    slots = []
    n = 4
    sx0 = cxm - (n * 96) / 2 + 4
    for k in range(n):
        x0 = sx0 + k * 96
        P.slot(cv, x0, sy, P.surface_at(cv, x0 + 44, sy + 15) - 0.4)
        slots.append([x0, sy, x0 + 88, sy + 31])
    info['slots'] = slots

    cv.brush_streaks(rng, amount=0.18, color_amount=0.04)
    info['size'] = [W, H]
    info['cols'] = dict(LW=LW, RW=RW, XC0=XC0, XC1=XC1, RAMP_X=RAMP_X, CREST=CREST, CHIN_RAMP=CHIN_RAMP)
    info['rows'] = dict(Y_A=Y_A, Y_R1=Y_R1, Y_M=Y_M, Y_R2=Y_R2, HT=HT, HB=HB, Y_STRIP=Y_STRIP, H=H)
    return cv, info


if __name__ == '__main__':
    out = sys.argv[1]
    ss = float(sys.argv[sys.argv.index('--ss') + 1]) if '--ss' in sys.argv else 2
    cv, info = build(ss, pressed='--pressed' in sys.argv)
    cv.save(out)
    if '--json' in sys.argv:
        json.dump(info, open(sys.argv[sys.argv.index('--json') + 1], 'w'), indent=1)
    print('saved', out, cv.z.shape, 'z range %.1f..%.1f' % (cv.z.min(), cv.z.max()))
