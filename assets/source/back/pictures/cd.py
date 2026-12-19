"""cd.py: the cd sticker, a compact disc seen at a slight angle, playing side toward the camera.

    sh run.sh cd.py [--res 960] [--samples 400] [--look]
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blib import *
import cdlib

RES = opt('--res', 960, int)
SAMPLES = opt('--samples', 256, int)
scene = reset()
CAM = Vector((0, -11.0, 0))
camera(scene, CAM, (0, 0, 0), lens=140)
# The clear plastic of the hub and the rim is kept solid in the cut-out and shows black behind it: the page draws the
# sticker's white edge from the picture's outline, and a half-clear hub would fill with that white.
cycles(scene, RES, RES, samples=SAMPLES, transparent=True, transparent_glass=False)


def env(name, **kw):
    return world_env(scene, os.path.join(DL, 'hdri-' + name, name + '_2k.exr'), **kw)


def make(tilt=(-28, 16, -18), lights=None, **kw):
    ob = cdlib.disc_mesh()
    # playing side toward the camera, then leaned back and turned a little
    ob.rotation_euler = Euler((math.radians(90 + tilt[0]), math.radians(tilt[1]), math.radians(tilt[2])), 'YXZ')
    lights = lights or [((0.6, -11.0, 1.2), 1.0), ((-7.0, -6.0, 6.0), 0.8), ((8.0, -5.0, -2.0), 0.6)]
    ob.data.materials.append(cdlib.disc_material(lights, **kw))
    return ob


if flag('--look'):
    scene.render.resolution_x = scene.render.resolution_y = 400
    scene.cycles.samples = 32
    variants = [
        dict(),
        dict(gain=2.0),
        dict(sigma=0.12, gain=2.0),
        dict(sigma=0.35, gain=1.5, wash=0.2),
        dict(tilt=(-38, 10, -30), gain=2.0),
        dict(tilt=(-18, 24, 10), gain=2.0),
    ]
    env('studio_small_08', rot_z=math.radians(200), strength=0.7, blur=9.0)
    cs = [card(scene, (-3.2, -4.5, 4.2), (0, 0, 0), 3.6, 3.6, 6.0, name='key')]
    for k, v in enumerate(variants):
        ob = make(**v)
        render_npy(scene, 'tmp/cd_look_%02d' % k)
        bpy.data.objects.remove(ob)
else:
    make(tilt=(-22, 24, 10), gain=2.6, wash=0.14)
    env('studio_small_08', rot_z=math.radians(200), strength=1.25, blur=9.0, through_color=(0, 0, 0))
    card(scene, (-3.2, -4.5, 4.2), (0, 0, 0), 3.6, 3.6, 9.0, name='key')
    scene.cycles.use_denoising = True
    render_npy(scene, 'cd')
    save_blend('cd')
