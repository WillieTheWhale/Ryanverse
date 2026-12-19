"""photo_sill.py: photograph 3. A silver tape player standing on a windowsill at night, taken with flash.

    sh run.sh photo_sill.py [--res 1280] [--samples 200]

The tape player and its cassette are Poly Haven's "Portable Cassette Player" (CC0, by Mateusz Sadek), repainted
silver, the maker's name painted over (tapelib.py). The window, the sill, the curtain, the cactus and the cassette
box are modelled here (props.py). The only lights are the camera's flash and a few far-off lamps outside.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blib import *
from props import *
import tapelib

RES = opt('--res', 1280, int)
SAMPLES = opt('--samples', 200, int)
scene = reset()
rng = np.random.default_rng(5)

SILL = 0.90
paint = gloss_paint('paint')
wall = wall_paint('wall', (0.66, 0.62, 0.50))
glass = window_glass('glass', dust=opt('--dust', 0.02, float))

# ---------------------------------------------------------------- the window
box('wall_l', (2.0, 0.14, 3.0), loc=(-1.62, -0.07, 1.4), mat=wall, scene=scene)
box('wall_r', (2.0, 0.14, 3.0), loc=(1.62, -0.07, 1.4), mat=wall, scene=scene)
box('wall_b', (1.3, 0.14, 0.9), loc=(0, -0.07, 0.435), mat=wall, scene=scene)
box('sill', (1.40, 0.215, 0.032), loc=(0, -0.0975, SILL - 0.016), bevel=0.008, seg=3, mat=paint, scene=scene)
box('rail_b', (1.24, 0.05, 0.062), loc=(0, -0.022, SILL + 0.031), bevel=0.004, mat=paint, scene=scene)
box('jamb_l', (0.06, 0.05, 1.5), loc=(-0.59, -0.022, SILL + 0.75), bevel=0.004, mat=paint, scene=scene)
box('jamb_r', (0.06, 0.05, 1.5), loc=(0.59, -0.022, SILL + 0.75), bevel=0.004, mat=paint, scene=scene)
mx = opt('--mullion', -0.40, float)
box('mullion', (0.058, 0.05, 1.5), loc=(mx, -0.022, SILL + 0.75), bevel=0.004, mat=paint, scene=scene)
box('glass', (1.2, 0.004, 1.5), loc=(0, -0.004, SILL + 0.75), mat=glass, scene=scene)

# outside, far off: lit windows across the street (each with its cross of glazing bars) and street lamps
def window_light(color, strength):
    a = np.empty((16, 12, 3), np.float32)
    a[:] = color
    a[7:9, :] = 0.0
    a[:, 5:7] = 0.0
    return image_plastic('lit%d' % len(bpy.data.materials), new_image('litwin', a, 'Linear Rec.709'), emission=strength)


FAR = 60.0
k = opt('--lit', 1.2, float)
for (x, z, w, h, col, st) in ((-21.0, 6.0, 1.0, 1.3, (1.0, 0.70, 0.32), 1.0), (-17.5, 6.0, 1.0, 1.3, (1.0, 0.70, 0.32), 0.7), (-12.0, 2.4, 1.3, 1.3, (0.55, 0.70, 1.0), 0.5),
                             (-4.0, 6.2, 1.0, 1.3, (1.0, 0.78, 0.45), 0.9), (3.0, 2.6, 1.1, 1.3, (1.0, 0.62, 0.25), 1.0), (5.2, 2.6, 1.1, 1.3, (1.0, 0.62, 0.25), 0.35),
                             (11.0, 6.4, 1.0, 1.3, (1.0, 0.75, 0.40), 0.8), (-27.0, 2.2, 1.2, 1.3, (1.0, 0.70, 0.32), 0.6)):
    uv_quad('lit', w, h, loc=(x, FAR, SILL + z), mat=window_light(col, st * k), scene=scene)
lamp_mat = glow('lamp', (1.0, 0.50, 0.12), opt('--lamps', 40.0, float))
for (x, y, z) in ((-30.0, 70.0, 1.5), (-9.0, 85.0, 1.2), (8.0, 64.0, 1.8), (19.0, 95.0, 1.4)):
    cyl('lamp', 0.30, 0.2, loc=(x, y, SILL + z), mat=lamp_mat, scene=scene, seg=12)

# the curtain, drawn part of the way across
stripes = np.empty((8, 64, 3), np.float32)
stripes[:] = (0.46, 0.20, 0.05)
stripes[:, 10:13] = (0.22, 0.08, 0.03)
stripes[:, 40:42] = (0.62, 0.42, 0.16)
cmat = cloth('curtain', new_image('cstripes', stripes, 'Linear Rec.709'), size=0.085, bump=0.6, weave=600.0, sheen=0.3)
curtain(scene, cmat, opt('--cur', 0.115, float), 0.80, SILL + 0.006, SILL + 1.5, y=-0.075, depth=0.019, fold=0.068)

# ---------------------------------------------------------------- on the sill
obs = tapelib.load(scene, silver=True, cassette=True, value=opt('--value', 1.45, float), metal=opt('--metal', 0.45, float), rough_scale=0.7)
tape = next(o for o in obs if 'casette' in o.name)
player = tapelib.group(scene, obs)
player.location = (opt('--px', 0.035, float), -0.118, SILL + 0.0655)
player.rotation_euler = (math.radians(-2.0), 0, math.radians(opt('--turn', -13.0, float)))

clear = clear_plastic('clear', rough=0.04)
card = principled('card', Base_Color=(0.72, 0.70, 0.62, 1.0), Roughness=0.6)
card2 = principled('card2', Base_Color=(0.68, 0.90, 0.10, 1.0), Roughness=0.6)
c1 = cassette_case(scene, clear, card, name='ccase1')
c1.location = (-0.105, -0.150, SILL)
c1.rotation_euler = (0, 0, math.radians(-17))
c2 = cassette_case(scene, clear, card2, name='ccase2')
c2.location = (-0.098, -0.142, SILL + 0.0167)
c2.rotation_euler = (0, 0, math.radians(8))
# a second tape, out of its box, lying on top of them
bpy.context.view_layer.update()
t2 = tape.copy()
t2.parent = None
scene.collection.objects.link(t2)
t2.matrix_world = Matrix.Translation((-0.085, -0.145, SILL + 0.0167 * 2 + 0.0062)) @ Euler((math.radians(90), 0, math.radians(100)), 'XYZ').to_matrix().to_4x4()

cx = cactus(scene, principled('clay', Base_Color=(0.42, 0.16, 0.07, 1.0), Roughness=0.8), principled('soil', Base_Color=(0.03, 0.02, 0.015, 1.0), Roughness=1.0),
            principled('cactus', Base_Color=(0.05, 0.16, 0.06, 1.0), Roughness=0.55), principled('spine', Base_Color=(0.75, 0.70, 0.55, 1.0), Roughness=0.8))
cx.location = (opt('--cactus', 0.205, float), -0.105, SILL)

# ---------------------------------------------------------------- camera and flash
cam = camera(scene, (opt('--cx', -0.10, float), opt('--cy', -0.47, float), opt('--cz', 1.07, float)), (opt('--tx', 0.02, float), 0.0, opt('--tz', 0.985, float)),
             lens=opt('--lens', 35.0, float), roll=math.radians(2.2), clip=(0.03, 100))
lamp, fpos = flash(scene, cam, power=opt('--flash', 12.0, float), right=opt('--fr', -0.045, float), up=0.035, radius=0.010)
# the lead of a pair of earphones, plugged in at the top and trailing off the sill
bpy.context.view_layer.update()
top = player.matrix_world @ Vector((-0.030, 0.0, 0.066))
wire = principled('wire', Base_Color=(0.015, 0.015, 0.017, 1.0), Roughness=0.4)
cyl('plug', 0.0026, 0.014, loc=tuple(top + Vector((0, 0, 0.006))), mat=wire, scene=scene, seg=12)
tube('lead', [tuple(top + Vector((0, 0, 0.012))), tuple(top + Vector((-0.012, -0.004, 0.035))), tuple(top + Vector((-0.05, -0.02, 0.02))),
              (-0.06, -0.13, SILL + 0.060), (-0.02, -0.175, SILL + 0.004), (0.06, -0.196, SILL + 0.0025), (0.13, -0.215, SILL - 0.03), (0.15, -0.222, SILL - 0.25)],
     0.0011, mat=wire, scene=scene)

world_color(scene, (0.02, 0.03, 0.07), opt('--sky', 0.02, float))
cy = cycles(scene, RES, RES * 3 // 4, samples=SAMPLES, transparent=False, denoise=True, bounces=8, clamp_indirect=4.0)
render_npy(scene, opt('--name', 'photo-sill'))
if not opt('--name'):
    save_blend('photo-sill')
