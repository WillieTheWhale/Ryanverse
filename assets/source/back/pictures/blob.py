"""blob.py: chrome-blob, a puffy heart of liquid silver chrome that has started to run.

    "$BLENDER" -b --factory-startup --disable-autoexec --python blob.py -- [--res 960] [--samples 256] [--look]
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blib import *

RES = opt('--res', 960, int)
SAMPLES = opt('--samples', 256, int)
scene = reset()


def heart_outline(n=240):
    t = np.linspace(0, 2 * np.pi, n, endpoint=False)
    x = 16 * np.sin(t) ** 3
    y = 13 * np.cos(t) - 4.2 * np.cos(2 * t) - 1.5 * np.cos(3 * t) - 0.45 * np.cos(4 * t)      # a shallow, round notch
    P = np.stack([x, y], 1) / 17.0
    P[:, 1] += 0.12
    P[:, 0] *= 1.0 + 0.10 * (P[:, 0] > 0)          # one lobe a little bigger: hand-made, not a font glyph
    return P


def build(h=0.50, p=1.8, blur=0.04, wob=0.09, n=420, ext=1.5, seed=11):
    ax = np.linspace(-ext, ext, n)
    vox = ax[1] - ax[0]
    X, Y = np.meshgrid(ax, ax, indexing='ij')
    s = -sd_polygon(heart_outline(), X, Y)
    s = s + 0.010 * wobble(X, Y, seed + 3, fmin=1.0, fmax=2.2)
    s = gauss2(s, blur / vox)
    hh = h * (1.0 + wob * wobble(X, Y, seed))
    nz = int(math.ceil(float(hh.max()) * 1.1 / vox))
    az = np.arange(-nz, nz + 1) * vox
    F = puff_field(s, hh, p, az)
    # drips: thin necks of metal that end in a heavy drop, melted into the heart
    X3, Y3, Z3 = X[:, :, None], Y[:, :, None], az[None, None, :]
    drips = [  # x, top y, bottom y, neck radius, drop radius
        (0.03, -0.70, -1.22, 0.050, 0.085),
        (-0.47, -0.25, -0.78, 0.040, 0.066),
        (0.52, -0.22, -0.56, 0.036, 0.055),
    ]
    for (x0, y0, y1, rn, rd) in drips:
        neck = sd_capsule(X3, Y3, Z3, (x0, y0, 0.0), (x0, y1, 0.0), rn * 1.5, rn)
        drop = sd_capsule(X3, Y3, Z3, (x0, y1 + rd * 0.9, 0.0), (x0, y1, 0.0), rd * 0.6, rd)
        d = smin(neck, drop, 0.07)
        F = smin(F, d, 0.11)
    ob = field_mesh(F, (-ext, -ext, -nz * vox), vox, 'heart')
    ob.rotation_euler = Euler((math.radians(90 - 6), math.radians(10), math.radians(-11)), 'YXZ')
    return ob


def chrome(color=(0.90, 0.93, 1.0), rough=0.03):
    m, nt = material('silver_chrome')
    b = NT(nt)
    p = b.node('ShaderNodeBsdfPrincipled', **{'Base Color': (*color, 1.0), 'Metallic': 1.0, 'Roughness': rough})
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
    if rim:
        out.append(card(scene, (-5.0, 6.0, 5.0), (0, 0, 0), 9.0, 9.0, rim * 3, color=(0.9, 0.95, 1.0), name='rim'))
        out.append(card(scene, (5.0, 6.0, -4.0), (0, 0, 0), 9.0, 9.0, rim, color=(0.75, 0.85, 1.0), name='rim2'))
    if floor:
        out.append(card(scene, (0.5, -3.0, -4.5), (0, 0, 0), 9.0, 4.0, floor, color=(0.55, 0.68, 1.0), name='floor'))
    return out


camera(scene, (0, -11.0, -0.15), (0, 0, -0.15), lens=140)
cycles(scene, RES, RES, samples=SAMPLES, transparent=True)

if flag('--look'):
    scene.render.resolution_x = scene.render.resolution_y = 360
    scene.cycles.samples = 24
    ob = build()
    ob.data.materials.append(chrome())
    E9 = dict(name='studio_small_09', rot_x=math.pi, rot_z=math.radians(180), blur=9.0)
    variants = [
        dict(env=dict(E9, strength=0.6, contrast=1.5, pivot=0.4), cards=dict(rim=0.8, floor=2.0)),
        dict(env=dict(name='studio_small_03', rot_x=math.pi, rot_z=math.radians(60), blur=9.0, strength=1.0), cards=dict(rim=0.8, floor=3.0)),
        dict(env=dict(name='studio_small_03', rot_x=math.pi, rot_z=math.radians(60), blur=9.0, strength=1.6), cards=dict(rim=1.0, floor=3.0)),
        dict(env=dict(E9, strength=0.45, contrast=1.7, pivot=0.4), cards=dict(rim=1.0, floor=1.5)),
    ]
    scene.render.resolution_x = scene.render.resolution_y = 720
    scene.cycles.samples = 48
    for k, v in enumerate(variants):
        env(**v['env'])
        cs = cards(**v['cards'])
        render_npy(scene, 'tmp/blob_look_%02d' % k)
        for c in cs:
            bpy.data.objects.remove(c)
else:
    ob = build()
    ob.data.materials.append(chrome())
    env('studio_small_03', rot_x=math.pi, rot_z=math.radians(60), strength=1.0, blur=9.0)
    cards(rim=0.8, floor=3.0)
    render_npy(scene, 'chrome-blob')
    save_blend('chrome-blob')
