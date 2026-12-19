"""photo_desk.py: photograph 1. A desk with a picture-tube monitor, keyboard and mouse at night, taken with flash.

    sh run.sh photo_desk.py [--res 1280] [--samples 160]

Everything is modelled here (props.py); the only light is the camera's flash and the glow of the screen.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blib import *
from props import *
import cdlib

RES = opt('--res', 1280, int)
SAMPLES = opt('--samples', 160, int)
scene = reset()
rng = np.random.default_rng(12)

# ---------------------------------------------------------------- what the screen shows: a dark page in a blue frame
def screen_picture(w=640, h=480):
    a = np.zeros((h, w, 3), np.float32)
    acid = np.array([0.68, 0.94, 0.065], np.float32)
    blue = np.array([0.03, 0.03, 0.62], np.float32)
    sky = np.array([0.14, 0.48, 0.80], np.float32)
    grey = np.array([0.52, 0.52, 0.50], np.float32)
    a[:44] = grey                                            # the browser's own bars
    a[:16] = (0.0, 0.0, 0.22)
    a[24:38, 60:520] = 0.9
    for i in range(5):
        a[22:40, 8 + i * 10:14 + i * 10] = 0.3
    a[44:, w - 14:] = grey * 0.8
    a[70:130, w - 13:w - 1] = grey * 1.25
    # the frame of the page, with round corners
    Y, X = np.mgrid[0:h, 0:w]
    def rr(x0, y0, x1, y1, r):
        dx = np.maximum(np.maximum(x0 + r - X, X - (x1 - r)), 0)
        dy = np.maximum(np.maximum(y0 + r - Y, Y - (y1 - r)), 0)
        return (np.hypot(dx, dy) <= r) & (X >= x0) & (X <= x1) & (Y >= y0) & (Y <= y1)
    fr = rr(26, 62, w - 40, h - 16, 26) & ~rr(36, 72, w - 50, h - 26, 18)
    a[fr] = blue
    # a five-pointed star and lines standing for text
    t = np.arange(10) * np.pi / 5 - np.pi / 2
    r = np.where(np.arange(10) % 2 == 0, 26.0, 11.0)
    P = np.stack([100 + r * np.cos(t), 122 + r * np.sin(t)], 1)
    a[sd_polygon(P, X.astype(np.float64), Y.astype(np.float64)) < 0] = acid
    a[104:112, 150:330] = acid
    a[122:128, 150:250] = sky
    y = 170
    while y < h - 60:
        x = 70
        n = rng.integers(3, 9)
        for k in range(n):
            L = int(rng.integers(18, 70))
            if x + L > w - 250:
                break
            a[y:y + 5, x:x + L] = acid * (0.85 if rng.random() > 0.15 else 0.0) + (sky if rng.random() > 0.9 else 0)
            x += L + 8
        y += 13 if rng.random() > 0.2 else 26
    a[178:330, w - 230:w - 76] = 0.75                         # a snapshot stuck on the page
    a[186:306, w - 222:w - 84] = np.array([0.05, 0.07, 0.16])
    a[220:262, w - 180:w - 130] = np.array([0.55, 0.50, 0.42])
    return np.clip(a, 0, 1)


def poster_picture(w=500, h=700):
    Y, X = np.mgrid[0:h, 0:w].astype(np.float32)
    v = Y / h
    a = np.stack([0.02 + 0.30 * v ** 2, 0.02 + 0.03 * v, 0.20 + 0.25 * v], -1)
    for _ in range(140):
        x, y = rng.integers(0, w), rng.integers(0, h)
        a[y:y + 2, x:x + 2] = rng.uniform(0.5, 1.0)
    try:
        st = np.load(os.path.join(HEAVY, 'chrome-star.npy')).astype(np.float32)[::2, ::2]
        sh, sw = st.shape[:2]
        y0, x0 = 150, (w - sw) // 2
        al = np.clip(st[..., 3:4], 0, 1)
        a[y0:y0 + sh, x0:x0 + sw] = a[y0:y0 + sh, x0:x0 + sw] * (1 - al) + np.clip(st[..., :3], 0, 1.0)
    except Exception as e:
        print('NOTE no star for the poster:', e)
    a[:14] = a[-14:] = 0.85
    a[:, :14] = a[:, -14:] = 0.85
    return np.clip(a, 0, 1)


# ---------------------------------------------------------------- materials
beige = plastic('beige', (0.57, 0.51, 0.35), rough=0.40)                 # the monitor has yellowed most
beige2 = plastic('beige2', (0.55, 0.52, 0.42), rough=0.40)
beige3 = plastic('beige3', (0.50, 0.48, 0.41), rough=0.42)
beige_key = plastic('beige_key', (0.63, 0.60, 0.50), rough=0.36, bump=0.15)
grey_key = plastic('grey_key', (0.36, 0.35, 0.32), rough=0.36, bump=0.15)
ink = principled('ink', Base_Color=(0.02, 0.02, 0.02, 1.0), Roughness=0.6)
dark = principled('dark', Base_Color=(0.015, 0.015, 0.015, 1.0), Roughness=0.5)
led = glow('led', (0.1, 1.0, 0.15), 6.0)
grille = principled('grille', Base_Color=(0.03, 0.03, 0.035, 1.0), Roughness=0.95, Sheen_Weight=0.6)
pad = principled('pad', Base_Color=(0.02, 0.03, 0.30, 1.0), Roughness=0.9, Sheen_Weight=0.5)
metal = principled('metal', Base_Color=(0.75, 0.76, 0.78, 1.0), Metallic=1.0, Roughness=0.28)
paper = principled('paper', Base_Color=(0.80, 0.80, 0.76, 1.0), Roughness=0.7)
screen = crt_glass('screen', new_image('screen', screen_picture(), 'sRGB'), strength=opt('--screen', 0.9, float))
table = wood('table')
wall = wallpaper('wall')

# ---------------------------------------------------------------- the room
TOP = 0.74
box('desk', (1.7, 0.76, 0.03), loc=(0, 0.35, TOP - 0.015), bevel=0.002, mat=table, scene=scene)
box('wall', (5.0, 0.02, 3.2), loc=(0, 0.745, 1.4), mat=wall, scene=scene)
box('floor', (5.0, 4.0, 0.02), loc=(0, -1.2, -0.01), mat=principled('floor', Base_Color=(0.10, 0.08, 0.07, 1.0), Roughness=0.8), scene=scene)

mon = crt_monitor(scene, beige, dark, screen, led, tilt=math.radians(opt('--tilt', 7.0, float)))
mon.location = (-0.07, 0.25, TOP)
mon.rotation_euler = (0, 0, math.radians(opt('--turn', 1.5, float)))
head = bpy.data.objects['monitor_head']
kb = keyboard(scene, beige2, beige_key, grey_key, ink, led)
kb.location = (-0.09, 0.075, TOP)
kb.rotation_euler = (0, 0, math.radians(2.5))
box('pad', (0.23, 0.19, 0.004), loc=(0.265, 0.095, TOP + 0.002), rot=(0, 0, math.radians(-4)), bevel=0.001, mat=pad, scene=scene)
ms = mouse(scene, beige2, dark)
ms.location = (0.27, 0.085, TOP + 0.004)
ms.rotation_euler = (0, 0, math.radians(12))
tube('mouse_cable', [(0.258, 0.14, TOP + 0.012), (0.245, 0.20, TOP + 0.004), (0.30, 0.235, TOP + 0.004), (0.33, 0.30, TOP + 0.004), (0.24, 0.40, TOP + 0.004), (0.20, 0.60, TOP + 0.004), (0.10, 0.72, TOP + 0.004)],
     0.0017, mat=beige, scene=scene)
tube('kb_cable', [(0.02, 0.15, TOP + 0.02), (0.11, 0.21, TOP + 0.004), (0.17, 0.33, TOP + 0.004), (0.15, 0.56, TOP + 0.004), (0.05, 0.71, TOP + 0.004)],
     0.0022, mat=beige, scene=scene)
sp = speaker(scene, beige3, grille, led, name='speaker0')
sp.location = (-0.39, 0.43, TOP)
sp.rotation_euler = (0, 0, math.radians(10))
tw = tower(scene, beige2, dark, led, glow('amber', (1.0, 0.45, 0.05), 5.0))
tw.location = (0.455, 0.28, TOP)
tw.rotation_euler = (0, 0, math.radians(-7))
# disks
cols = [(0.02, 0.02, 0.025), (0.02, 0.06, 0.34), (0.55, 0.75, 0.05), (0.45, 0.03, 0.03)]
spots = [(-0.395, 0.215, 14.0, 0.0), (-0.355, 0.255, -22.0, 0.0034), (-0.44, 0.30, 40.0, 0.0), (-0.37, 0.235, 3.0, 0.0068)]
for i, ((x, y, r, z), c) in enumerate(zip(spots, cols)):
    fl = floppy(scene, plastic('disk%d' % i, c, rough=0.35, bump=0.1), metal, paper, name='floppy%d' % i)
    fl.location = (x, y, TOP + z)
    fl.rotation_euler = (0, 0, math.radians(r))
m = mug(scene, principled('glaze', Base_Color=(0.03, 0.10, 0.45, 1.0), Roughness=0.12),
        pens=[principled('pen%d' % i, Base_Color=(*c, 1.0), Roughness=0.3) for i, c in enumerate(((0.02, 0.03, 0.4), (0.02, 0.02, 0.02), (0.75, 0.55, 0.05), (0.5, 0.02, 0.02)))])
m.location = (0.235, 0.33, TOP)
m.rotation_euler = (0, 0, math.radians(200))
# notes on the monitor
n1 = note(scene, (0.68, 0.90, 0.10), 0.052, 'note1')
n1.parent = head
n1.location = (0.166, -0.0005, 0.045 + 0.37 - 0.012)
n1.rotation_euler = (0, math.radians(4), 0)
n2 = note(scene, (0.95, 0.55, 0.70), 0.052, 'note2')
n2.parent = head
n2.location = (-0.150, -0.0005, 0.045 + 0.060)
n2.rotation_euler = (0, math.radians(-6), 0)
# the poster
if not flag('--noposter'):
    post = uv_quad('poster', 0.50, 0.70, loc=(-0.60, 0.733, 1.42), rot=(0, math.radians(1.5), 0),
                   mat=image_plastic('poster', new_image('poster', poster_picture()), rough=0.25, coat=0.3), scene=scene)

# ---------------------------------------------------------------- camera and flash
cam = camera(scene, (opt('--cx', 0.05, float), opt('--cy', -0.66, float), opt('--cz', 1.16, float)), (-0.05, 0.30, opt('--tz', 0.90, float)),
             lens=opt('--lens', 35.0, float), roll=math.radians(1.6), clip=(0.05, 50))
lamp, fpos = flash(scene, cam, power=opt('--flash', 60.0, float), right=opt('--fr', -0.045, float), up=0.035)
# two discs by the disks: the rainbow comes from the flash
for i, (x, y, r, z, tilt) in enumerate(((-0.255, 0.215, 30.0, 0.0012, 0.0), (-0.20, 0.26, 100.0, 0.0030, 1.0))):
    d = cdlib.disc_mesh('cd%d' % i, scene=scene)
    d.data.materials.append(cdlib.disc_material([(tuple(fpos), 1.0)], name='cd%d' % i, gain=opt('--cdgain', 9.0, float), rainbow='diffuse', orders=7))
    d.scale = (0.06, 0.06, 0.06)
    d.location = (x, y, TOP + z)
    d.rotation_euler = (math.radians(tilt), 0, math.radians(r))
world_color(scene, (0.03, 0.04, 0.08), 0.03)
cy = cycles(scene, RES, RES * 3 // 4, samples=SAMPLES, transparent=False, denoise=True, bounces=6, clamp_indirect=4.0)
render_npy(scene, opt('--name', 'photo-desk'))
if not opt('--name'):
    save_blend('photo-desk')
