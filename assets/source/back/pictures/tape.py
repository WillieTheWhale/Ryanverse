"""tape.py: the tape-player sticker: a portable cassette player, cut out.

    sh run.sh tape.py [--res 960] [--samples 256] [--plain] [--empty]

The model is Poly Haven's "Portable Cassette Player" (CC0, by Mateusz Sadek); it is the same model the forest uses for
its tape player. Its blue-grey paint is turned to silver here and the maker's name printed on it is painted over
(tapelib.py). --plain renders it in its own colours, to compare; --empty leaves the tape out.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blib import *
import tapelib

RES = opt('--res', 960, int)
SAMPLES = opt('--samples', 256, int)
scene = reset()
paint = dict(value=opt('--value', 1.1, float), metal=opt('--metal', 1.0, float), rough_scale=opt('--rough', 0.5, float))
obs = tapelib.load(scene, silver=not flag('--plain'), cassette=not flag('--empty'), **paint)
root = tapelib.group(scene, obs)
root.rotation_euler = Euler((math.radians(-8), math.radians(4), math.radians(opt('--turn', 24.0, float))), 'XYZ')

camera(scene, (0.0, -1.3, 0.13), (0.0, 0, 0.0), lens=285)
cycles(scene, RES, RES, samples=SAMPLES, transparent=True, transparent_glass=False)
world_env(scene, os.path.join(DL, 'hdri-studio_small_08', 'studio_small_08_2k.exr'), strength=opt('--env', 0.55, float),
          rot_z=math.radians(opt('--rot', 200.0, float)), blur=opt('--blur', 4.0, float))
area_light(scene, (-0.5, -1.2, 0.9), (0, 0, 0), 0.5, opt('--key', 26.0, float), name='key')
if opt('--card', 2.0, float) > 0:
    card(scene, (0.35, -0.9, 0.35), (0, 0, 0), 0.5, 0.9, opt('--card', 2.0, float), name='soft')
if opt('--sweep', 9.0, float) > 0:
    # a card placed where the flat front of the player mirrors the camera, so that its edge crosses the front:
    # the sheen that fades across a silver case
    n = (root.rotation_euler.to_matrix() @ Vector((0, -1, 0))).normalized()
    v = Vector((0.0, -1.3, 0.13)).normalized()
    m = (2 * n.dot(v) * n - v).normalized()
    side = m.cross(Vector((0, 0, 1))).normalized()
    up = side.cross(m).normalized()
    d = opt('--sweepd', 0.30, float)
    c = m * d + up * opt('--sweepu', 0.10, float) + side * opt('--sweeps', 0.0, float)
    card(scene, c, (0, 0, 0), opt('--sweepw', 0.30, float), opt('--sweeph', 0.20, float), opt('--sweep', 9.0, float), name='sweep')
if opt('--flash', 0.0, float) > 0:
    point_light(scene, (0.03, -1.3, 0.17), opt('--flash', 0.0, float), radius=0.008, name='flash')
scene.cycles.use_denoising = True
render_npy(scene, opt('--name', 'tape-player'))
if not opt('--name'):
    save_blend('tape-player')
