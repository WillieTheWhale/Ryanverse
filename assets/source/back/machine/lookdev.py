"""lookdev.py: a small test panel with one of everything, for tuning materials and lighting.
   python3 -I lookdev.py out.npz [ss]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))   # python3 -I does not add the script folder
import numpy as np
from hf import *
import mats as M
import parts as P

out = sys.argv[1]
ss = float(sys.argv[2]) if len(sys.argv) > 2 else 2
W, H = 680, 420
cv = Canvas(W, H, ss)
rng = np.random.default_rng(3)

outline = Box(6, 6, W - 6, H - 6, (80, 30, 60, 30))
# film alpha + chassis
cv.paint(outline, M.RUBBER)
cv.solid(outline.grow(-2), 6, r=3, material=M.RUBBER)

def pod(shape, cx=None, cy=None, half=1.0, rail=20.0, crown_h=5.0):
    """A panel with a fat tubular rail around it."""
    inner = shape.grow(-rail)
    def crown(X, Y, d):
        if cx is not None:
            return crown_h * np.maximum(1 - ((X - cx) / half) ** 2, 0)
        return crown_h * np.maximum(1 - ((Y - cy) / half) ** 2, 0)
    cv.solid(shape.grow(-rail * 0.5), 18, r=2, material=M.BLUE_DEEP, crown=crown)
    cv.solid(shape - inner, 31, r=rail / 2, rz=13, material=M.BLUE)

wing = Box(8, 8, 196, H - 8, (78, 10, 10, 28))
pod(wing, cx=102, half=94)
hood = Box(200, 8, W - 8, 92, (10, 28, 10, 10))
pod(hood, cy=50, half=42, rail=16)
con = Box(200, 318, W - 8, H - 8, (10, 10, 58, 10))
pod(con, cy=365, half=47, rail=16)

# screen bezel
bo = Box(202, 96, W - 10, 314, 18)
bi = Box(224, 118, W - 32, 292, 9)
cv.solid(bo - bi, 31, r=8, rz=6, material=M.SILVER)
# left / right bars are brushed vertically
for (x0, x1) in ((202, 224), (W - 32, W - 10)):
    def side(X, Y, x0=x0, x1=x1):
        return np.maximum(np.maximum(bo.d(X, Y), -bi.d(X, Y)), np.maximum(np.abs(X - (x0 + x1) / 2) - 11.5, np.maximum(118 - (X - x0 if x0 < 300 else x1 - X) - Y, Y - (292 + (X - x0 if x0 < 300 else x1 - X)))))
    cv.paint(Fn(side, (x0, 96, x1, 314)), M.SILVER_V)
cv.solid(bi - Box(229, 123, W - 37, 287, 6), 25, r=2.5, rz=1.6, material=M.RUBBER)
cv.solid(Box(229, 123, W - 37, 287, 6), 19, r=0.1, material=M.GLASS)
for sx, sy in ((213, 107), (W - 21, 107), (213, 303), (W - 21, 303)):
    P.fastener(cv, sx, sy, 31 - 1.2, rng=rng)

# nav keys on the wing
for k in range(4):
    y0 = 120 + k * 42
    zs = P.surface_at(cv, 102, y0 + 18)
    P.nav_key(cv, 26, y0, 180, y0 + 36, zs - 1.0, pressed=(k == 3))
# star badge, top-left corner
P.star_badge(cv, 78, 70, 26, P.surface_at(cv, 78, 70))
# grille bottom-left
P.grille_round(cv, 70, 350, 30, P.surface_at(cv, 70, 350))
P.vent_slots(cv, 120, 310, 180, 390, P.surface_at(cv, 150, 350), 7)
P.fastener(cv, 172, 28, P.surface_at(cv, 172, 28), rng=rng)
P.fastener(cv, 26, 300, P.surface_at(cv, 26, 300), rng=rng)

# hood: nameplate, pills, leds
zs = P.surface_at(cv, 430, 50)
P.nameplate(cv, 430, 50, 190, 34, zs)
for k in range(4):
    P.pill_light(cv, 232 + k * 26, 50, 20, 4.5, P.surface_at(cv, 232 + k * 26, 50))
P.led(cv, 610, 34, P.surface_at(cv, 610, 34))
P.led(cv, 626, 34, P.surface_at(cv, 626, 34))
P.window(cv, 560, 44, 640, 66, P.surface_at(cv, 600, 55))
P.print_text(cv, 'CONNECTION', 600, 78, 6.5, 'cm')

# console: ENTER, display, LR, EXIT
zs = P.surface_at(cv, 270, 365)
P.oval_key(cv, 272, 365, 58, 30, zs)
P.window(cv, 350, 350, 500, 380, zs)
P.oval_key(cv, 548, 365, 30, 22, zs, lens=M.BLUE_LENS)
P.hazard_key(cv, 590, 340, 664, 392, P.surface_at(cv, 627, 365))
P.dome_button(cv, 366, 30, 9, P.surface_at(cv, 366, 30))
cv.save(out)
print('saved', out, cv.z.shape, 'z range', cv.z.min(), cv.z.max())
