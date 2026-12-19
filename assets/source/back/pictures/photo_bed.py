"""photo_bed.py: photograph 2. A portable disc player, headphones, a disc and its case on a checked bedspread,
taken from above with flash.

    sh run.sh photo_bed.py [--res 1280] [--samples 160]

Everything is modelled here (props.py, cdlib.py); the only light is the camera's flash.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blib import *
from props import *
import cdlib

RES = opt('--res', 1280, int)
SAMPLES = opt('--samples', 160, int)
scene = reset()
rng = np.random.default_rng(opt('--seed', 21, int))

# ---------------------------------------------------------------- the bedspread: a soft surface with folds
STEP = 0.005
xs = np.arange(-0.9, 0.9001, STEP)
ys = np.arange(-0.6, 1.6001, STEP)
X, Y = np.meshgrid(xs, ys, indexing='ij')


def soft(sig, amp):
    f = gauss2(rng.normal(0, 1, X.shape), sig)
    return f / f.std() * amp


H = soft(18, 0.012) + soft(6, 0.003)
for _ in range(11):                                         # long folds
    px, py, th = rng.uniform(-0.6, 0.6), rng.uniform(-0.3, 1.2), rng.uniform(0, np.pi)
    d = (X - px) * np.sin(th) - (Y - py) * np.cos(th) + 0.04 * np.sin(((X - px) * np.cos(th) + (Y - py) * np.sin(th)) * 9.0)
    along = (X - px) * np.cos(th) + (Y - py) * np.sin(th)
    H += rng.uniform(0.008, 0.020) * np.exp(-(d / rng.uniform(0.012, 0.022)) ** 2) * np.exp(-(along / rng.uniform(0.18, 0.4)) ** 2)
# where things lie the cloth gives way: (x, y, radius, depth)
LAY = dict(player=(-0.03, 0.105, 0.080, 0.010), disc=(-0.205, 0.015, 0.075, 0.006), case=(-0.215, 0.265, 0.085, 0.006),
           cup0=(0.235, 0.165, 0.035, 0.005), cup1=(0.085, 0.19, 0.035, 0.005), cells=(0.125, -0.035, 0.04, 0.004))
for (cx, cy, rr, depth) in LAY.values():
    H -= depth * np.exp(-((X - cx) ** 2 + (Y - cy) ** 2) / (2 * (rr * 0.9) ** 2))


def hz(x, y):
    i = int(np.clip(round((x + 0.9) / STEP), 0, X.shape[0] - 1))
    j = int(np.clip(round((y + 0.6) / STEP), 0, X.shape[1] - 1))
    return float(H[i, j])


spread = cloth('spread', new_image('plaid', plaid(light=not flag('--dark')), 'Linear Rec.709'), size=opt('--check', 0.21, float), bump=0.5, weave=420.0)
# the cloth has shifted where it is rumpled: the check does not run dead straight
surface('bed', X, Y, H, mat=spread, scene=scene, uv=(X + soft(22, 0.007) + H * 0.5, Y + soft(22, 0.007) - H * 0.5))

# a pillow and the wall beyond, far enough to go dark
us, vs = np.linspace(-1, 1, 81), np.linspace(-1, 1, 61)
Ug, Vg = np.meshgrid(us, vs, indexing='ij')
PZ = 0.13 * ((1 - Ug ** 4) * (1 - Vg ** 4)) ** 0.42
stripes = np.empty((8, 64, 3), np.float32)
stripes[:] = (0.62, 0.64, 0.66)
stripes[:, 20:28] = (0.20, 0.30, 0.52)
stripes[:, 44:47] = (0.20, 0.30, 0.52)
pil = surface('pillow', Ug * 0.36, Vg * 0.24, PZ, mat=cloth('pillow', new_image('stripes', stripes, 'Linear Rec.709'), size=0.5, bump=0.3, sheen=0.2), scene=scene)
pil.location = (0.10, 1.17, 0.01)
pil.rotation_euler = (math.radians(8), 0, math.radians(-9))
box('headboard', (2.4, 0.04, 0.9), loc=(0, 1.66, 0.2), mat=wood('headboard', c1=(0.20, 0.11, 0.05), c2=(0.28, 0.16, 0.08)), scene=scene)
box('wall', (5.0, 0.02, 3.0), loc=(0, 1.70, 1.0), mat=wall_paint('wall', (0.60, 0.58, 0.50)), scene=scene)

# ---------------------------------------------------------------- materials
silver = silver_paint('silver', rough=0.40, metallic=0.55)
lid = silver_paint('lid', color=(0.80, 0.81, 0.83), rough=0.42, radial=True, metallic=0.55)
btn = silver_paint('btn', color=(0.58, 0.59, 0.62), rough=0.30)
dark = principled('dark', Base_Color=(0.012, 0.012, 0.014, 1.0), Roughness=0.35)
steel = principled('steel', Base_Color=(0.80, 0.81, 0.83, 1.0), Metallic=1.0, Roughness=0.22)
shell = plastic('shell', (0.025, 0.025, 0.028), rough=0.38, bump=0.1)
foam = principled('foam', Base_Color=(0.03, 0.03, 0.034, 1.0), Roughness=1.0, Sheen_Weight=0.25, Sheen_Roughness=0.6)
wire = principled('wire', Base_Color=(0.015, 0.015, 0.017, 1.0), Roughness=0.4)
lcd = image_plastic('lcd', new_image('lcd', seven_segment('03 2:41'), 'Linear Rec.709'), rough=0.2, coat=1.0)
clear = clear_plastic('clear')
tray = plastic('tray', (0.03, 0.03, 0.035), rough=0.3, bump=0.0)


def cover_picture(n=360):
    """The card in the disc case: a silver heart on acid green (the chrome-blob sticker's own render)."""
    a = np.empty((n, n, 3), np.float32)
    a[:] = (0.68, 0.94, 0.065)
    yy, xx = np.mgrid[0:n, 0:n]
    a[((xx // 12 + yy // 12) % 2 == 0) & (yy > n * 0.82)] = (0.02, 0.02, 0.5)
    try:
        st = np.load(os.path.join(HEAVY, 'chrome-blob.npy')).astype(np.float32)[::4, ::4]
        sh, sw = st.shape[:2]
        y0, x0 = (n - sh) // 2 - 14, (n - sw) // 2
        al = np.clip(st[..., 3:4], 0, 1)
        a[y0:y0 + sh, x0:x0 + sw] = a[y0:y0 + sh, x0:x0 + sw] * (1 - al) + np.clip(st[..., :3], 0, 1)
    except Exception as e:
        print('NOTE no heart for the cover:', e)
    return a


# ---------------------------------------------------------------- the things
pl = discman(scene, silver, lid, dark, lcd, btn)
px, py = LAY['player'][:2]
pl.location = (px, py, hz(px, py) - 0.001)
pl.rotation_euler = (math.radians(1.5), math.radians(-1.0), math.radians(opt('--turn', 16.0, float)))

ph, cups = headphones(scene, steel, shell, foam)
ph.location = (0.16, 0.255, hz(0.16, 0.31) + 0.001)
ph.rotation_euler = (0, 0, math.radians(-8))

case = jewel_case(scene, tray, clear, image_plastic('cover', new_image('cover', cover_picture(), 'Linear Rec.709'), rough=0.3))
cx, cy = LAY['case'][:2]
case.location = (cx, cy, hz(cx, cy) + 0.001)
case.rotation_euler = (math.radians(-2), math.radians(2), math.radians(-24))
case2 = jewel_case(scene, tray, clear, principled('cover2', Base_Color=(0.03, 0.03, 0.30, 1.0), Roughness=0.3), name='case2')
case2.location = (cx - 0.035, cy + 0.05, hz(cx, cy) - 0.007)
case2.rotation_euler = (math.radians(-2), math.radians(3), math.radians(-52))

for i, (dx, dy, r) in enumerate(((0.0, 0.0, 28.0), (0.045, 0.030, -14.0))):
    bt = battery(scene, principled('cell', Base_Color=(0.02, 0.22, 0.10, 1.0), Roughness=0.25, Metallic=0.3), principled('cellcap', Base_Color=(0.8, 0.8, 0.82, 1.0), Metallic=1.0, Roughness=0.25), name='cell%d' % i)
    bx, by = LAY['cells'][0] + dx - 0.02, LAY['cells'][1] + dy - 0.01
    bt.location = (bx, by, hz(bx, by) - 0.001)
    bt.rotation_euler = (0, 0, math.radians(r))

# ---------------------------------------------------------------- camera, flash, the disc and the wires
cam = camera(scene, (opt('--cx', 0.07, float), opt('--cy', -0.36, float), opt('--cz', 0.40, float)), (0.0, opt('--ty', 0.20, float), 0.0),
             lens=opt('--lens', 35.0, float), roll=math.radians(-3.0), clip=(0.03, 50))
lamp, fpos = flash(scene, cam, power=opt('--flash', 30.0, float), right=opt('--fr', -0.045, float), up=0.035)

dx, dy = LAY['disc'][:2]
d = cdlib.disc_mesh('cd', scene=scene)
d.data.materials.append(cdlib.disc_material([(tuple(fpos), 1.0)], name='cd', gain=opt('--cdgain', 7.0, float), rainbow='diffuse', orders=7))
d.scale = (0.06, 0.06, 0.06)
d.location = (dx, dy, max(hz(dx + ox, dy + oy) for ox in (-0.05, 0, 0.05) for oy in (-0.05, 0, 0.05)) + 0.0025)
d.rotation_euler = (math.radians(-2), math.radians(1), math.radians(40))

bpy.context.view_layer.update()


def lay(points, lift=0.0016):
    return [(x, y, hz(x, y) + lift) for (x, y) in points]


jack = pl.matrix_world @ Vector((0.0725, -0.018, 0.009))
cyl('plug', 0.0026, 0.016, loc=tuple(pl.matrix_world @ Vector((0.079, -0.018, 0.009))), rot=(0, math.pi / 2, math.radians(opt('--turn', 16.0, float))),
    mat=wire, scene=scene, seg=12)
c0 = cups[0].matrix_world.translation
c1 = cups[1].matrix_world.translation
join = (0.165, 0.055)
tube('wire0', [tuple(c0 + Vector((0.0, -0.02, 0.0)))] + lay([(c0.x + 0.01, c0.y - 0.05), (0.215, 0.085), join]), 0.0009, mat=wire, scene=scene)
tube('wire1', [tuple(c1 + Vector((0.0, -0.02, 0.0)))] + lay([(c1.x + 0.02, c1.y - 0.05), (0.135, 0.095), join]), 0.0009, mat=wire, scene=scene)
tube('wire2', lay([join, (0.19, 0.0), (0.24, -0.05), (0.21, -0.11), (0.13, -0.10), (0.085, -0.03)]) + [tuple(jack + Vector((0.05, -0.02, 0.004))), tuple(jack + Vector((0.012, 0, 0)))],
     0.0013, mat=wire, scene=scene)

world_color(scene, (0.03, 0.04, 0.08), 0.03)
cy = cycles(scene, RES, RES * 3 // 4, samples=SAMPLES, transparent=False, denoise=True, bounces=8, clamp_indirect=4.0)
render_npy(scene, opt('--name', 'photo-bed'))
if not opt('--name'):
    save_blend('photo-bed')
