"""handheld.py: the phone layout's device, as a height field for render.py.

    python3 -I handheld.py out.npz [--ss 2] [--pressed] [--json hh-layout.json]

Not the cockpit shrunk: a satin silver pocket device with a black glass face, in the spirit of an
early-2000s stick player. It is 390 layout px wide and is cut into three bands:

    TOP  (fixed)    glass face with the status display and the star badge, top bar of the screen bezel
    MID  (stretch)  side rails, bezel sides, gasket and screen glass: uniform from top to bottom
    BOT  (fixed)    bottom bar of the bezel, the blue keypad with six keys (48 px tall), nameplate

Only a short piece of MID is rendered (slice.py averages it into a strip that the page stretches).
"""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))   # python3 -I does not add the script folder
import numpy as np
from hf import *
import mats as M
import parts as P

W = 390
TOP, MID, BOT = 138, 44, 187
H = TOP + MID + BOT
Z_BASE, Z_BODY = 6, 22
BODY = mat('#d6d8de', metal=1.0, rough=0.40, aniso=0.45, tan=1.0)             # satin silver, brushed top to bottom


def build(ss=2, pressed=False):
    cv = Canvas(W, H, ss)
    rng = np.random.default_rng(11)
    info = dict(size=[W, H], bands=dict(TOP=TOP, MID=MID, BOT=BOT))

    outline = Box(0, 0, W, H, (46, 46, 62, 62))
    cv.paint(outline, M.RUBBER)                                   # sets the film alpha
    cv.solid(outline.grow(-1.0), Z_BASE, r=3, material=M.RUBBER)
    body = outline.grow(-2.0)
    cv.solid(body, Z_BODY, r=11, rz=10, material=BODY)

    # ------------------------------------------------------------------ TOP: black glass face
    face = Box(13, 11, W - 13, 93, 20)
    cv.bead(face, -2.4, 1.1, 1.0, M.CHROME)
    zf = Z_BODY - 2.6
    cv.cut(face, zf, material=M.GLASS, wall=8, lip=1.0)
    lcd = [31, 26, 259, 80]
    P.window(cv, *lcd, zf, bezel=3.2, r=4.0, depth=2.2, frame_mat=M.CHROME, gasket=1.6, frame_h=1.8)
    info['lcd'] = lcd
    P.star_badge(cv, 316, 44, 14, zf)
    P.print_text(cv, 'HV<XE>-P', 316, 74, 4.4, 'cm')
    P.led(cv, 354, 34, zf)
    P.led(cv, 354, 48, zf, lens=M.ACID_LENS)
    P.print_text(cv, 'REC', 354, 61, 3.8, 'cm')

    # ------------------------------------------------------------------ screen bezel: top bar in TOP, sides in MID, bottom bar in BOT
    yb = TOP + MID                                                # top of the BOT band
    BX0, BY0, BX1, BY1 = 9, 104, W - 9, yb + 25
    BW, GK = 14, 3
    bo = Box(BX0, BY0, BX1, BY1, 13)
    bi = Box(BX0 + BW, BY0 + BW, BX1 - BW, BY1 - BW, 8)
    cv.solid(bo - bi, Z_BODY + 5.5, r=4.5, rz=3.8, material=M.SILVER, wall=10)

    def side_bars(X, Y):
        d = np.maximum(bo.d(X, Y), -bi.d(X, Y))
        dx = np.minimum(X - BX0, BX1 - X)
        dy = np.minimum(Y - BY0, BY1 - Y)
        return np.maximum(d, dx - dy)
    cv.paint(Fn(side_bars, bo.bbox()), M.SILVER_V)
    gi = Box(BX0 + BW + GK, BY0 + BW + GK, BX1 - BW - GK, BY1 - BW - GK, 5)
    cv.cut(bi.grow(0.5), Z_BODY - 4.0, material=M.GLASS, wall=12)          # the body is solid here: carve the screen out
    cv.solid(bi - gi, Z_BODY + 2.0, r=GK / 2, rz=1.4, material=M.RUBBER, wall=8)
    cv.paint(gi, M.GLASS)
    for cx in (BX0 + 26, BX1 - 26):
        for cy in (BY0 + BW / 2, BY1 - BW / 2):
            P.fastener(cv, cx, cy, Z_BODY + 5.5 - 0.9, r=3.0, rng=rng)
    info['glass'] = [gi.x0, gi.y0, gi.x1, gi.y1]
    info['glass_radius'] = 5

    # ------------------------------------------------------------------ BOT: blue keypad, six keys
    plate = Box(10, yb + 31, W - 10, yb + 147, 17)
    cv.bead(plate, -2.2, 1.0, 0.9, M.CHROME)
    zp = Z_BODY - 2.2
    cv.cut(plate, zp, material=M.BLUE, wall=8, lip=1.0)
    keys = []
    xs = (16, 138, 260)
    rows = (yb + 37, yb + 93)
    names = (('posts', 'links', 'guestbook'), ('music', 'exit', 'menu'))
    for r_, y0 in enumerate(rows):
        for c_, x0 in enumerate(xs):
            name = names[r_][c_]
            box = [x0, y0, x0 + 114, y0 + 48]
            if name == 'exit':
                k = P.hazard_key(cv, *box, zp, pressed=pressed, stripe=6.0, frame=6.5)
                keys.append(dict(name=name, well=box, label=list(k['label'])))
            else:
                blue = name == 'menu'
                k = P.nav_key(cv, *box, zp, pressed=pressed, lamp=M.BLUE_LENS if blue else None,
                              core=M.BLUE_CORE if blue else M.RED_CORE)
                keys.append(dict(name=name, well=box, label=list(k['label']), jewel=list(k['jewel'])))
    info['keys'] = keys
    npl = P.nameplate(cv, W / 2, yb + 166, 118, 20, Z_BODY)
    info['nameplate'] = list(npl['plate'])

    cv.brush_streaks(rng, amount=0.16, color_amount=0.035)
    return cv, info


if __name__ == '__main__':
    out = sys.argv[1]
    ss = float(sys.argv[sys.argv.index('--ss') + 1]) if '--ss' in sys.argv else 2
    cv, info = build(ss, pressed='--pressed' in sys.argv)
    cv.save(out)
    if '--json' in sys.argv:
        json.dump(info, open(sys.argv[sys.argv.index('--json') + 1], 'w'), indent=1)
    print('saved', out, cv.z.shape, 'z range %.1f..%.1f' % (cv.z.min(), cv.z.max()))
