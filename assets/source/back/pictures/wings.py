"""wings.py: the wings sticker, a small pair of pale feathered wings.

    "$BLENDER" -b --factory-startup --disable-autoexec --python wings.py -- [--res 1440] [--samples 200] [--atlas]

Every feather is a narrow strip of mesh; what makes it a feather is a painted texture (outline with splits, shaft,
barbs, down at the base) made here with numpy. About 220 feathers per wing are laid in rows along an arm, the way a
bird's are: flight feathers at the back, then rows of shorter and shorter coverts on top of them.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blib import *

RES = opt('--res', 1440, int)
SAMPLES = opt('--samples', 200, int)
scene = reset()

TW, TH = 256, 1024          # one feather tile
KINDS = 4                   # primary, secondary, covert, down


def lattice_noise(x, rng, n=4096):
    tab = rng.uniform(-1, 1, n)
    return np.interp(np.mod(x, n - 1), np.arange(n), tab)


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def feather_tile(kind, seed):
    """Returns colour (TH, TW, 3), alpha (TH, TW), height (TH, TW). Row 0 is the base of the feather."""
    rng = np.random.default_rng(seed)
    v = ((np.arange(TW) + 0.5) / TW * 2 - 1)[None, :]
    u = ((np.arange(TH) + 0.5) / TH)[:, None]
    P = [  # wl, wr, wmax, u0 (start of vane), peak, tip power, bend, fluff until, kappa, splits
        dict(wl=1.00, wr=0.46, wmax=0.86, u0=0.10, e=0.80, g=0.62, bend=0.10, fluff=0.16, kap=0.20, splits=5),
        dict(wl=1.00, wr=0.80, wmax=0.90, u0=0.08, e=0.72, g=0.50, bend=0.05, fluff=0.18, kap=0.22, splits=4),
        dict(wl=1.00, wr=0.95, wmax=0.92, u0=0.04, e=0.62, g=0.42, bend=0.02, fluff=0.34, kap=0.34, splits=3),
        dict(wl=1.00, wr=1.00, wmax=0.94, u0=0.02, e=0.60, g=0.46, bend=0.00, fluff=0.80, kap=0.40, splits=2),
    ][kind]
    c = P['bend'] * (u ** 2 - 0.35)                       # the shaft curves a little
    x = v - c
    ax = np.abs(x)
    wside = np.where(x < 0, P['wl'], P['wr']) * P['wmax']
    uu = np.clip((u - P['u0']) / (1 - P['u0']), 0, 1)
    prof = np.sin(np.pi * uu ** P['e']) ** P['g']         # width of the vane along the feather
    w = u - P['kap'] * ax                                 # constant along a barb
    side = (x > 0).astype(np.float64)
    ragged = lattice_noise(w * 240 + side * 977, rng) * 0.035 + lattice_noise(w * 40 + side * 311, rng) * 0.03
    hw = np.maximum(wside * prof * (1 + ragged), 1e-4)
    t = ax / hw
    alpha = 1 - smooth(0.96, 1.02, t)
    # splits in the vane: narrow wedges that open toward the edge, following the barbs
    for s in (0.0, 1.0):
        for _ in range(P['splits']):
            wi, depth, hwid = rng.uniform(0.18, 0.86), rng.uniform(0.2, 0.7), rng.uniform(0.004, 0.011)
            open_ = np.clip((t - (1 - depth)) / depth, 0, 1)
            notch = (np.abs(w - wi) < hwid * open_) & (side == s)
            alpha = np.where(notch, 0.0, alpha)
    # down at the base: barbs come apart into wisps, wider than the vane
    fl = P['fluff']
    fz = 1 - smooth(fl * 0.55, fl, u)                                     # 1 in the downy zone
    wisp_w = P['wmax'] * (0.55 + 0.45 * np.sin(np.pi * np.clip(u / (fl * 1.5), 0, 1)) ** 0.7)
    tw = ax / wisp_w
    streak = lattice_noise(w * 170 + side * 53, rng) * 0.5 + lattice_noise(w * 61 + side * 19, rng) * 0.5
    wisp = (streak > (-0.25 + 0.9 * tw ** 2)).astype(np.float64) * (1 - smooth(0.85, 1.05, tw))
    alpha = alpha * (1 - fz) + np.maximum(alpha * (streak > -0.5), wisp) * fz
    # shaft
    rw = 0.045 * (1 - 0.85 * u) + 0.006
    shaft = 1 - smooth(rw * 0.6, rw, ax)
    shaft = shaft * (u < 0.985)
    alpha = np.maximum(alpha, shaft * (u > 0.0))
    # colour: off-white, barbs show as faint streaks, the down is a little greyer, the shaft ivory
    barb = lattice_noise(w * 300 + side * 71, rng) * 0.5 + lattice_noise(w * 90 + side * 13, rng) * 0.5
    val = 0.90 + 0.035 * barb - 0.05 * fz - 0.05 * smooth(0.6, 1.0, t) + 0.02 * u
    col = np.stack([val * 1.00, val * 0.985, val * 0.955], -1)
    ivory = np.array([0.93, 0.89, 0.78])
    col = col * (1 - shaft[..., None] * 0.85) + ivory * shaft[..., None] * 0.85
    height = 0.5 + 0.30 * shaft + 0.05 * np.sin(w * 2 * np.pi * 110) * (1 - shaft) - 0.12 * np.clip(t, 0, 1) ** 2 \
        + 0.06 * streak * fz
    return col, alpha, height


def atlas():
    cols, alphas, heights = [], [], []
    for k in range(KINDS):
        c, a, h = feather_tile(k, 100 + k)
        cols.append(c); alphas.append(a); heights.append(h)
    col = np.concatenate(cols, 1)
    alpha = np.concatenate(alphas, 1)
    height = np.concatenate(heights, 1)
    H, W = alpha.shape
    img = bpy.data.images.new('feathers', W, H, alpha=True, float_buffer=True)
    img.colorspace_settings.name = 'Linear Rec.709'
    img.alpha_mode = 'STRAIGHT'
    img.pixels.foreach_set(np.concatenate([col, alpha[..., None]], -1).astype(np.float32).ravel())
    img.pack()
    himg = bpy.data.images.new('feathers_height', W, H, alpha=False, float_buffer=True)
    himg.colorspace_settings.name = 'Non-Color'
    himg.pixels.foreach_set(np.repeat(height[..., None], 4, -1).astype(np.float32).ravel())
    himg.pack()
    if flag('--atlas'):
        prem = np.concatenate([col * alpha[..., None], alpha[..., None]], -1)[::-1]
        np.save(os.path.join(HEAVY, 'tmp', 'feather_atlas.npy'), prem.astype(np.float16))
    return img, himg


def feather_material(img, himg):
    m, nt = material('feather')
    b = NT(nt)
    uv = b.node('ShaderNodeTexCoord')
    tex = b.node('ShaderNodeTexImage', dict(image=img, extension='CLIP'))
    b.link(uv.outputs['UV'], tex.inputs['Vector'])
    htex = b.node('ShaderNodeTexImage', dict(image=himg, extension='EXTEND'))
    b.link(uv.outputs['UV'], htex.inputs['Vector'])
    rnd = b.node('ShaderNodeVertexColor', dict(layer_name='rnd'))
    col = b.vmath('MULTIPLY', tex.outputs['Color'], rnd.outputs['Color'])
    bump = b.node('ShaderNodeBump', Strength=0.55, Distance=0.004, Height=htex.outputs['Color'])
    p = b.node('ShaderNodeBsdfPrincipled', **{'Base Color': col.outputs[0], 'Roughness': 0.62, 'Specular IOR Level': 0.35,
                                                 'Sheen Weight': 0.35, 'Sheen Roughness': 0.5})
    b.link(bump.outputs[0], p.inputs['Normal'])
    tr = b.node('ShaderNodeBsdfTranslucent', Color=col.outputs[0])
    b.link(bump.outputs[0], tr.inputs['Normal'])
    mx = b.node('ShaderNodeMixShader', Fac=0.28)
    b.link(p.outputs[0], mx.inputs[1])
    b.link(tr.outputs[0], mx.inputs[2])
    clear = b.node('ShaderNodeBsdfTransparent')
    cut = b.node('ShaderNodeMixShader')
    b.link(tex.outputs['Alpha'], cut.inputs[0])
    b.link(clear.outputs[0], cut.inputs[1])
    b.link(mx.outputs[0], cut.inputs[2])
    b.out(cut.outputs[0])
    return m


# ---------------------------------------------------------------- the arm and the rows of feathers
BONE = np.array([[0.030, 0.00], [0.125, 0.235], [0.31, 0.485], [0.475, 0.535]])     # shoulder, elbow, wrist, hand tip
BT = np.array([0.0, 0.30, 0.68, 1.0])


def bone(t):
    t = np.asarray(t, np.float64)
    x = np.interp(t, BT, BONE[:, 0])
    z = np.interp(t, BT, BONE[:, 1])
    return np.stack([x, z], -1)


def lerp_keys(t, keys):
    k = np.array(keys, np.float64)
    return np.interp(t, k[:, 0], k[:, 1])


ANGLE = [(0.0, -101), (0.06, -99), (0.30, -92), (0.66, -85), (0.70, -81), (0.85, -64), (1.0, -42)]
FLIGHT_LEN = [(0.0, 0.20), (0.06, 0.24), (0.30, 0.36), (0.66, 0.47), (0.70, 0.50), (0.88, 0.66), (1.0, 0.56)]


class Wing:
    def __init__(self, seed):
        self.rng = np.random.default_rng(seed)
        self.V, self.F, self.UV, self.C = [], [], [], []
        self.n = 0

    def feather(self, p0, ang, L, kind, aspect, y0, twist=0.10, pitch=0.05, bend=0.0, cup=0.10, tint=1.0, nu=14, nv=4):
        us = np.linspace(0, 1, nu + 1)
        vs = np.linspace(-1, 1, nv + 1)
        th = np.radians(ang) + bend * us
        seg = L / nu
        cx = p0[0] + np.concatenate([[0], np.cumsum(np.cos(th[:-1]) * seg)])
        cz = p0[1] + np.concatenate([[0], np.cumsum(np.sin(th[:-1]) * seg)])
        half = aspect * L / 2
        axx, axz = -np.sin(th), np.cos(th)
        X = cx[:, None] + axx[:, None] * vs[None, :] * half
        Z = cz[:, None] + axz[:, None] * vs[None, :] * half
        Y = y0 - pitch * us[:, None] * L + cup * (vs[None, :] ** 2) * half - np.sin(twist) * vs[None, :] * half
        Y = Y + 0.02 * L * np.sin(us[:, None] * 2.2) * (self.rng.uniform(-1, 1))          # each one lies a bit differently
        V = np.stack([X, Y + 0 * X, Z], -1).reshape(-1, 3)
        U = (kind + (vs[None, :] + 1) / 2 * 0.998 + 0.001) / KINDS + 0 * us[:, None]
        Vv = us[:, None] + 0 * vs[None, :]
        idx = (np.arange((nu + 1) * (nv + 1)).reshape(nu + 1, nv + 1) + self.n)
        quads = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4)
        self.V.append(V)
        self.F.append(quads)
        self.UV.append(np.stack([U, Vv], -1).reshape(-1, 2))
        r = self.rng
        g = tint * r.uniform(0.90, 1.03)
        tintv = np.array([g * r.uniform(0.99, 1.01), g, g * r.uniform(0.975, 1.015)])
        self.C.append(np.tile(tintv, ((nu + 1) * (nv + 1), 1)))
        self.n += (nu + 1) * (nv + 1)

    def row(self, ts, kind, aspect, length, lift, y0, len_jit=0.06, ang_jit=3.0, ang_off=0.0, twist=0.10, pitch=0.05,
            bend=0.12, cup=0.10, tint=1.0):
        """Feathers rooted along the arm at the positions ts. `length` is a number or a function of t; `lift` moves
        the roots toward the leading edge."""
        r = self.rng
        n = len(ts)
        for i, t in enumerate(ts):
            p = bone(t)
            d = bone(min(t + 0.01, 1.0)) - bone(max(t - 0.01, 0.0))
            d = d / np.linalg.norm(d)
            nrm = np.array([-d[1], d[0]])                            # toward the leading edge
            p0 = p + nrm * lift * (1.25 - 0.55 * t) + r.normal(0, 0.004, 2)
            L = (length(t) if callable(length) else length) * (1 + r.normal(0, len_jit))
            ang = lerp_keys(t, ANGLE) + ang_off + r.normal(0, ang_jit)
            # inner feathers lie over outer ones: a hair nearer the camera
            self.feather(p0, ang, L, kind, aspect, y0 - 0.0006 * (n - i), twist=twist + r.normal(0, 0.03),
                         pitch=pitch, bend=bend * r.uniform(0.6, 1.3), cup=cup, tint=tint)

    def build(self, name, mirror=False):
        V = np.concatenate(self.V)
        F = np.concatenate(self.F)
        UV = np.concatenate(self.UV)
        C = np.concatenate(self.C)
        if mirror:
            V = V * np.array([-1, 1, 1])
            F = F[:, ::-1]
        ob = mesh_object(name, V, F.astype(np.int32), smooth=True, scene=scene)
        me = ob.data
        uvl = me.uv_layers.new(name='UVMap')
        li = np.empty(len(me.loops), np.int32)
        me.loops.foreach_get('vertex_index', li)
        uvl.data.foreach_set('uv', UV[li].astype(np.float32).ravel())
        ca = me.color_attributes.new('rnd', 'FLOAT_COLOR', 'POINT')
        ca.data.foreach_set('color', np.concatenate([C, np.ones((len(C), 1))], 1).astype(np.float32).ravel())
        return ob


def make_wing(seed):
    w = Wing(seed)
    fl = lambda t: lerp_keys(t, FLIGHT_LEN)
    # flight feathers: tertials, secondaries, primaries
    w.row(np.linspace(0.05, 0.27, 4), 1, 0.30, fl, 0.0, 0.000, bend=0.10)
    w.row(np.linspace(0.31, 0.665, 9), 1, 0.27, fl, 0.0, 0.000, bend=0.10)
    w.row(np.linspace(0.70, 1.0, 10), 0, 0.205, fl, 0.0, 0.000, bend=0.16, ang_jit=1.5)
    # greater coverts
    w.row(np.linspace(0.04, 0.985, 24), 2, 0.40, lambda t: fl(t) * (0.47 - 0.16 * smooth(0.66, 0.8, t)), 0.010, -0.008, bend=0.10)
    # median coverts
    w.row(np.linspace(0.03, 0.97, 27), 2, 0.46, lambda t: 0.115 - 0.02 * t, 0.020, -0.016, bend=0.08)
    # lesser coverts, three rows, smaller and downier toward the leading edge
    w.row(np.linspace(0.02, 0.96, 31), 2, 0.52, lambda t: 0.085 - 0.015 * t, 0.030, -0.024, bend=0.06)
    w.row(np.linspace(0.02, 0.95, 35), 3, 0.56, lambda t: 0.066 - 0.012 * t, 0.040, -0.032, bend=0.05)
    w.row(np.linspace(0.01, 0.94, 39), 3, 0.60, lambda t: 0.052 - 0.010 * t, 0.049, -0.040, bend=0.04)
    # the leading edge itself: small down feathers that lie along it
    w.row(np.linspace(0.0, 0.93, 52), 3, 0.66, lambda t: 0.046 - 0.008 * t, 0.054, -0.046, ang_off=20.0, ang_jit=14.0, len_jit=0.25, bend=0.0)
    w.row(np.linspace(0.01, 0.92, 47), 3, 0.70, lambda t: 0.036 - 0.006 * t, 0.060, -0.050, ang_off=42.0, ang_jit=16.0, len_jit=0.25, bend=0.0)
    # alula at the wrist
    for k, (a, L) in enumerate(((-30, 0.13), (-37, 0.115), (-45, 0.10))):
        w.feather(bone(0.69) + np.array([0.0, 0.018]), a, L, 0, 0.22, -0.050 - 0.001 * k, bend=0.12)
    # scapulars: cover the root of the wing
    for k in range(7):
        t = 0.02 + 0.03 * k
        w.feather(bone(t) + np.array([-0.012, 0.012 - 0.004 * k]), -112 + 4 * k + w.rng.normal(0, 3), 0.20 - 0.012 * k, 1, 0.34,
                  -0.030 - 0.001 * k, bend=0.08)
    return w


img, himg = atlas()
mat = feather_material(img, himg)
right = make_wing(31).build('wing_r')
left = make_wing(47).build('wing_l', mirror=True)
for ob in (right, left):
    ob.data.materials.append(mat)
left.rotation_euler = (0, math.radians(2.0), 0)           # not a perfect mirror image

camera(scene, (0, -8.0, 0.08), (0, 0, 0.08), ortho=2.06)
cy = cycles(scene, RES, int(RES * 0.70), samples=SAMPLES, transparent=True, bounces=6)
cy.transparent_max_bounces = 48
world_color(scene, (0.60, 0.68, 0.76), 0.16)
area_light(scene, (-3.2, -3.4, 3.4), (0, 0, 0.15), 0.9, 330.0, color=(1.0, 0.97, 0.92), name='key')
area_light(scene, (0.0, -6.0, 0.2), (0, 0, 0.0), 0.12, 25.0, name='flash')
scene.cycles.use_denoising = True
render_npy(scene, 'wings')
save_blend('wings')
