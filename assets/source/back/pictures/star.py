"""star.py: chrome-star, a fat rounded five-pointed star in liquid pink chrome.

    "$BLENDER" -b --factory-startup --disable-autoexec --python star.py -- [--res 960] [--samples 96] [--look]

--look renders a sheet of small variants (shape and environment) to choose from.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blib import *

RES = opt('--res', 960, int)
SAMPLES = opt('--samples', 96, int)
scene = reset()


def build(ro=0.70, ri=0.36, grow=0.25, blur=0.045, h=0.44, p=1.7, wob=0.10, edge_wob=0.008, n=440, ext=1.12, seed=4):
    """A star polygon grown outward by `grow` (round tips), then inflated: the height follows the distance from the
    outline, so a soft ridge runs along every arm. `p` is the roundness of the cross-section (2 = circle, lower = more
    of a cone); `wob` makes the thickness uneven, as poured metal is."""
    ax = np.linspace(-ext, ext, n)
    vox = ax[1] - ax[0]
    X, Y = np.meshgrid(ax, ax, indexing='ij')
    ang = np.pi / 2 + np.arange(10) * np.pi / 5
    rad = np.where(np.arange(10) % 2 == 0, ro, ri)
    P = np.stack([rad * np.cos(ang), rad * np.sin(ang)], 1)
    s = grow - sd_polygon(P, X, Y)          # distance inside the grown star
    s = s + edge_wob * wobble(X, Y, seed + 7, fmin=1.0, fmax=2.4)
    s = gauss2(s, blur / vox)               # soften the ridges and the inner corners
    R = float(s.max())
    hh = h * (1.0 + wob * wobble(X, Y, seed))               # local half thickness
    nz = int(math.ceil(float(hh.max()) * 1.1 / vox))
    az = np.arange(-nz, nz + 1) * vox
    q = np.maximum(R - s, 0.0) / R
    F = ((q[:, :, None] ** p + (np.abs(az)[None, None, :] / hh[:, :, None]) ** p) ** (1.0 / p) - 1.0) * R
    ob = field_mesh(F, (-ext, -ext, -nz * vox), vox, 'star')
    # stand it up facing the camera (-Y), then lean it a little so the reflections are not symmetric
    ob.rotation_euler = Euler((math.radians(90 - 10), math.radians(-13), math.radians(9)), 'YXZ')
    return ob


def chrome(color=(1.0, 0.10, 0.42), rough=0.03, coat=1.0, edge=(1.0, 0.80, 0.90)):
    m, nt = material('pink_chrome')
    b = NT(nt)
    p = b.node('ShaderNodeBsdfPrincipled', **{'Base Color': (*color, 1.0), 'Metallic': 1.0, 'Roughness': rough,
                                                 'Specular Tint': (*edge, 1.0),
                                                 'Coat Weight': coat, 'Coat Roughness': 0.02, 'Coat IOR': 1.5})
    b.out(p)
    return m


def env(name, **kw):
    return world_env(scene, os.path.join(DL, 'hdri-' + name, name + '_2k.exr'), **kw)


def cards(key=14.0, strip=10.0, rim=0.8, floor=1.2):
    out = []
    if key:
        out.append(card(scene, (-3.2, -4.5, 4.2), (0, 0, 0), 3.6, 3.6, key, name='key'))
    if strip:
        out.append(card(scene, (4.6, -1.2, 0.8), (0, 0, 0), 0.5, 6.0, strip, name='strip'))
    if rim:      # behind the star, up and to the left: the edges on that side catch a thin line of light
        out.append(card(scene, (-5.0, 6.0, 5.0), (0, 0, 0), 9.0, 9.0, rim * 3, color=(1.0, 0.86, 0.94), name='rim'))
        out.append(card(scene, (5.0, 6.0, -4.0), (0, 0, 0), 9.0, 9.0, rim, color=(0.9, 0.75, 1.0), name='rim2'))
    if floor:
        out.append(card(scene, (0.5, -3.0, -4.5), (0, 0, 0), 9.0, 4.0, floor, color=(0.75, 0.80, 1.0), name='floor'))
    return out


camera(scene, (0, -11.0, 0.0), (0, 0, 0), lens=170)
cycles(scene, RES, RES, samples=SAMPLES, transparent=True)

if flag('--look'):
    scene.render.resolution_x = scene.render.resolution_y = 360
    scene.cycles.samples = 24
    ob = build()
    ob.data.materials.append(chrome())
    k = 0
    E9 = dict(name='studio_small_09', rot_x=math.pi, rot_z=math.radians(180))
    variants = [
        dict(env=dict(E9, strength=0.9), cards=dict(rim=0.8)),
        dict(env=dict(E9, strength=1.3), cards=dict(rim=0.8)),
        dict(env=dict(E9, strength=0.9, rot_z=math.radians(150)), cards=dict(rim=0.8)),
        dict(env=dict(E9, strength=0.9, rot_z=math.radians(210)), cards=dict(rim=0.8)),
        dict(env=dict(E9, strength=0.9, rot_z=math.radians(240)), cards=dict(rim=0.8, floor=3.0)),
        dict(env=dict(E9, strength=0.9, contrast=1.3, pivot=0.4), cards=dict(rim=0.8, floor=3.0)),
        dict(env=dict(name='studio_small_08', rot_x=math.pi, rot_z=math.radians(180), strength=1.0), cards=dict(rim=0.8, floor=3.0)),
        dict(env=dict(name='studio_small_08', rot_x=math.pi, rot_z=math.radians(140), strength=1.0), cards=dict(rim=0.8, floor=3.0)),
        dict(env=dict(name='studio_small_03', rot_x=math.pi, rot_z=math.radians(60), strength=1.0), cards=dict(rim=0.8, floor=3.0)),
        dict(env=dict(name='studio_small_03', rot_x=math.pi, rot_z=math.radians(240), strength=1.0), cards=dict(rim=0.8, floor=3.0)),
    ]
    for v in variants:
        env(**v['env'])
        cs = cards(**v['cards'])
        render_npy(scene, 'tmp/star_look_%02d' % k)
        for c in cs:
            bpy.data.objects.remove(c)
        k += 1
else:
    ob = build()
    ob.data.materials.append(chrome())
    env('studio_small_09', rot_x=math.pi, rot_z=math.radians(180), strength=0.9, contrast=1.3, pivot=0.4, blur=9.0)
    cards(rim=0.8, floor=3.0)
    render_npy(scene, 'chrome-star')
    save_blend('chrome-star')
