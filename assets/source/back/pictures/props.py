"""props.py: the things in the photographs, built from boxes, lathes and lofts. Sizes are in metres.

Every thing is made around its own origin (standing on z = 0, its front toward -Y) under one empty, which the scene
then moves into place.
"""
import bpy, bmesh, math
import numpy as np
from blib import *


# ------------------------------------------------------------------ building blocks
def empty(name, scene=None, loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    e = bpy.data.objects.new(name, None)
    link(e, scene)
    e.location = loc
    e.rotation_euler = rot
    if parent is not None:
        e.parent = parent
    return e


def _place(ob, loc, rot, mat, parent):
    ob.location = loc
    ob.rotation_euler = rot
    if mat is not None:
        ob.data.materials.append(mat)
    if parent is not None:
        ob.parent = parent
    return ob


def _from_bm(bm, name, scene, smooth_angle=None):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if smooth_angle is not None:
        for f in bm.faces:
            f.smooth = True
        for e in bm.edges:
            if len(e.link_faces) == 2:
                e.smooth = e.calc_face_angle(0.0) < smooth_angle
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    link(ob, scene)
    return ob


def tidy(ob, smooth_angle=math.radians(35)):
    """Outward normals, smooth shading except across edges sharper than smooth_angle."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if smooth_angle is not None:
        for f in bm.faces:
            f.smooth = True
        for e in bm.edges:
            if len(e.link_faces) == 2:
                e.smooth = e.calc_face_angle(0.0) < smooth_angle
    bm.to_mesh(ob.data)
    bm.free()
    return ob


def box(name, size, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, seg=2, mat=None, parent=None, scene=None, base=False):
    """A box size = (x, y, z), centred on loc (base=True: standing on loc)."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2] + (size[2] / 2 if base else 0.0)))
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, min(size) * 0.45), segments=seg, profile=0.5, affect='EDGES')
    ob = _from_bm(bm, name, scene, smooth_angle=math.radians(35) if bevel > 0 else None)
    return _place(ob, loc, rot, mat, parent)


def cyl(name, r, h, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, parent=None, scene=None, seg=40, r2=None, bevel=0.0, base=False):
    """A cylinder (or cone to r2 at the top) along Z."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    if base:
        for v in bm.verts:
            v.co.z += h / 2
    if bevel > 0:
        caps = [f for f in bm.faces if len(f.verts) > 4]
        bmesh.ops.bevel(bm, geom=list({e for f in caps for e in f.edges}), offset=bevel, segments=2, profile=0.5, affect='EDGES')
    ob = _from_bm(bm, name, scene, smooth_angle=math.radians(40))
    return _place(ob, loc, rot, mat, parent)


def lathe(name, profile, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, parent=None, scene=None, seg=64, smooth_angle=math.radians(35)):
    """Turn a profile [(r, z), ...] around Z."""
    P = np.asarray(profile, np.float64)
    a = np.linspace(0, 2 * np.pi, seg, endpoint=False)
    V = np.stack([np.outer(np.maximum(P[:, 0], 1e-5), np.cos(a)), np.outer(np.maximum(P[:, 0], 1e-5), np.sin(a)),
                  np.repeat(P[:, 1][:, None], seg, 1)], -1).reshape(-1, 3)
    n = len(P)
    i = np.arange(n - 1)[:, None] * seg
    k = np.arange(seg)[None, :]
    k1 = (k + 1) % seg
    F = np.stack([i + k, i + k1, i + seg + k1, i + seg + k], -1).reshape(-1, 4)
    ob = mesh_object(name, V, F.astype(np.int32), smooth=True, scene=scene)
    tidy(ob, smooth_angle)
    return _place(ob, loc, rot, mat, parent)


def rrect(a, b, r, n=6):
    """Outline of a rounded rectangle with half sizes a, b and corner radius r: (4 * (n + 1), 2), counter-clockwise."""
    r = min(r, a - 1e-6, b - 1e-6)
    pts = []
    for cx, cy, a0 in ((a - r, b - r, 0.0), (-a + r, b - r, 0.5 * np.pi), (-a + r, -b + r, np.pi), (a - r, -b + r, 1.5 * np.pi)):
        t = a0 + np.linspace(0, 0.5 * np.pi, n + 1)
        pts.append(np.stack([cx + r * np.cos(t), cy + r * np.sin(t)], 1))
    return np.concatenate(pts)


def loft(name, rings, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, parent=None, scene=None, cap0=True, cap1=True,
         smooth_angle=math.radians(35), closed=True):
    """Skin a list of rings (each (n, 3), same n). cap0 / cap1 close the first and last ring with one face."""
    R = [np.asarray(r, np.float64) for r in rings]
    n = len(R[0])
    V = np.concatenate(R)
    m = len(R)
    i = np.arange(m - 1)[:, None] * n
    k = np.arange(n if closed else n - 1)[None, :]
    k1 = (k + 1) % n
    F = np.stack([i + k, i + k1, i + n + k1, i + n + k], -1).reshape(-1, 4)
    faces = [tuple(int(x) for x in f) for f in F]
    if cap0:
        faces.append(tuple(range(n - 1, -1, -1)))
    if cap1:
        faces.append(tuple(range((m - 1) * n, m * n)))
    ob = mesh_object(name, V, faces, smooth=True, scene=scene)
    tidy(ob, smooth_angle)
    return _place(ob, loc, rot, mat, parent)


def ring_xz(outline, y, zc=0.0, xc=0.0):
    """A 2D outline (n, 2) stood up in the XZ plane at depth y."""
    o = np.asarray(outline)
    return np.stack([o[:, 0] + xc, np.full(len(o), y), o[:, 1] + zc], 1)


def ring_xy(outline, z, xc=0.0, yc=0.0):
    """A 2D outline (n, 2) laid flat at height z."""
    o = np.asarray(outline)
    return np.stack([o[:, 0] + xc, o[:, 1] + yc, np.full(len(o), z)], 1)


def tube(name, pts, r, mat=None, parent=None, scene=None, cyclic=False, res=10):
    """A cable through the points (a smooth curve with a round section)."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.resolution_u = res
    cu.bevel_depth = r
    cu.bevel_resolution = 3
    cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER')
    sp.bezier_points.add(len(pts) - 1)
    for bp, co in zip(sp.bezier_points, pts):
        bp.co = co
        bp.handle_left_type = bp.handle_right_type = 'AUTO'
    sp.use_cyclic_u = cyclic
    ob = bpy.data.objects.new(name, cu)
    link(ob, scene)
    if mat is not None:
        cu.materials.append(mat)
    if parent is not None:
        ob.parent = parent
    return ob


def surface(name, X, Y, Z, mat=None, parent=None, scene=None, uv_scale=None, uv=None):
    """A grid surface from three (n, m) arrays, with UVs running 0..1 across it (or metres * uv_scale, or the two
    arrays uv = (U, V))."""
    n, m = X.shape
    V = np.stack([X, Y, Z], -1).reshape(-1, 3)
    i = np.arange(n - 1)[:, None] * m
    k = np.arange(m - 1)[None, :]
    F = np.stack([i + k, i + m + k, i + m + k + 1, i + k + 1], -1).reshape(-1, 4)
    ob = mesh_object(name, V, F.astype(np.int32), smooth=True, scene=scene)
    me = ob.data
    if uv is not None:
        U = np.stack([uv[0], uv[1]], -1).reshape(-1, 2)
    elif uv_scale is None:
        U = np.stack([np.repeat(np.linspace(0, 1, n)[:, None], m, 1), np.repeat(np.linspace(0, 1, m)[None, :], n, 0)], -1).reshape(-1, 2)
    else:
        U = np.stack([X * uv_scale, Y * uv_scale], -1).reshape(-1, 2)
    uvl = me.uv_layers.new(name='UVMap')
    li = np.empty(len(me.loops), np.int32)
    me.loops.foreach_get('vertex_index', li)
    uvl.data.foreach_set('uv', U[li].astype(np.float32).ravel())
    if mat is not None:
        me.materials.append(mat)
    if parent is not None:
        ob.parent = parent
    return ob


def new_image(name, arr, colorspace='sRGB'):
    """A Blender image from a (h, w, 3 or 4) float array, top row first."""
    a = np.asarray(arr, np.float32)
    if a.shape[2] == 3:
        a = np.concatenate([a, np.ones(a.shape[:2] + (1,), np.float32)], -1)
    h, w = a.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=True, float_buffer=(colorspace != 'sRGB'))
    img.colorspace_settings.name = colorspace
    img.pixels.foreach_set(a[::-1].ravel())
    img.pack()
    return img


# ------------------------------------------------------------------ materials
def plastic(name, color, rough=0.42, bump=0.25, scale=900.0, spec=0.5, coat=0.0, metallic=0.0):
    """Moulded plastic: a plain colour with the fine texture of the mould."""
    m, nt = material(name)
    b = NT(nt)
    p = b.node('ShaderNodeBsdfPrincipled', **{'Base Color': (*color, 1.0), 'Roughness': rough, 'Specular IOR Level': spec,
                                                 'Coat Weight': coat, 'Coat Roughness': 0.05, 'Metallic': metallic})
    if bump > 0:
        tc = b.node('ShaderNodeTexCoord')
        nz = b.node('ShaderNodeTexNoise', Scale=scale, Detail=2.0, Roughness=0.6)
        b.link(tc.outputs['Object'], nz.inputs['Vector'])
        bp = b.node('ShaderNodeBump', Strength=bump, Distance=0.0004, Height=nz.outputs[0])
        b.link(bp.outputs[0], p.inputs['Normal'])
    b.out(p)
    return m


def glow(name, color, strength):
    m, nt = material(name)
    b = NT(nt)
    b.out(b.node('ShaderNodeEmission', Color=(*color, 1.0), Strength=strength))
    return m


def wall_paint(name, color=(0.78, 0.76, 0.70), chip=0.5):
    """Painted woodchip wallpaper."""
    m, nt = material(name)
    b = NT(nt)
    tc = b.node('ShaderNodeTexCoord')
    nz = b.node('ShaderNodeTexNoise', Scale=260.0, Detail=3.0, Roughness=0.7)
    b.link(tc.outputs['Object'], nz.inputs['Vector'])
    vo = b.node('ShaderNodeTexVoronoi', Scale=95.0)
    b.link(tc.outputs['Object'], vo.inputs['Vector'])
    lump = b.math('SUBTRACT', 1.0, b.smoothstep(vo.outputs['Distance'], 0.05, 0.45))          # the chips of wood under the paint
    h = b.math('ADD', b.math('MULTIPLY', nz.outputs[0], 0.5), b.math('MULTIPLY', lump, chip))
    big = b.node('ShaderNodeTexNoise', Scale=2.5, Detail=3.0)
    b.link(tc.outputs['Object'], big.inputs['Vector'])
    col = b.mix(b.math('MULTIPLY', big.outputs[0], 0.25), (*color, 1.0), (color[0] * 0.86, color[1] * 0.85, color[2] * 0.82, 1.0))
    bp = b.node('ShaderNodeBump', Strength=0.6, Distance=0.0015, Height=h)
    p = b.node('ShaderNodeBsdfPrincipled', **{'Base Color': col, 'Roughness': 0.85, 'Specular IOR Level': 0.3})
    b.link(bp.outputs[0], p.inputs['Normal'])
    b.out(p)
    return m


def wallpaper(name, c1=(0.52, 0.50, 0.36), c2=(0.44, 0.45, 0.33), stripe=0.055):
    """Papered wall with faint upright stripes, a little raised grain in the paper."""
    m, nt = material(name)
    b = NT(nt)
    tc = b.node('ShaderNodeTexCoord')
    sep = b.node('ShaderNodeSeparateXYZ')
    b.link(tc.outputs['Object'], sep.inputs[0])
    ph = b.math('FRACT', b.math('DIVIDE', sep.outputs['X'], stripe * 2))
    st = b.math('MULTIPLY', b.smoothstep(ph, 0.02, 0.06), b.math('SUBTRACT', 1.0, b.smoothstep(ph, 0.50, 0.54)))
    thin = b.math('MULTIPLY', b.smoothstep(ph, 0.74, 0.75), b.math('SUBTRACT', 1.0, b.smoothstep(ph, 0.78, 0.79)))
    col = b.mix(st, (*c2, 1.0), (*c1, 1.0))
    col = b.mix(b.math('MULTIPLY', thin, 0.6), col, (c1[0] * 1.25, c1[1] * 1.2, c1[2] * 1.1, 1.0))
    nz = b.node('ShaderNodeTexNoise', Scale=420.0, Detail=3.0, Roughness=0.7)
    b.link(tc.outputs['Object'], nz.inputs['Vector'])
    bp = b.node('ShaderNodeBump', Strength=0.35, Distance=0.0008, Height=nz.outputs[0])
    p = b.node('ShaderNodeBsdfPrincipled', **{'Base Color': col, 'Roughness': 0.8, 'Specular IOR Level': 0.25})
    b.link(bp.outputs[0], p.inputs['Normal'])
    b.out(p)
    return m


def wood(name, c1=(0.62, 0.44, 0.24), c2=(0.74, 0.56, 0.33), rough=0.32, grain_axis='X', coat=0.6):
    """Wood-effect laminate: long streaks of two browns under a thin gloss."""
    m, nt = material(name)
    b = NT(nt)
    tc = b.node('ShaderNodeTexCoord')
    mp = b.node('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1.2, 26.0, 26.0) if grain_axis == 'X' else (26.0, 1.2, 26.0)
    b.link(tc.outputs['Object'], mp.inputs['Vector'])
    nz = b.node('ShaderNodeTexNoise', Scale=3.0, Detail=5.0, Roughness=0.62, Distortion=0.6)
    b.link(mp.outputs[0], nz.inputs['Vector'])
    fine = b.node('ShaderNodeTexNoise', Scale=40.0, Detail=2.0)
    b.link(mp.outputs[0], fine.inputs['Vector'])
    f = b.math('ADD', b.math('MULTIPLY', nz.outputs[0], 0.8), b.math('MULTIPLY', fine.outputs[0], 0.2))
    col = b.ramp(f, [(0.30, (*c1, 1.0)), (0.52, (*c2, 1.0)), (0.70, (c1[0] * 1.05, c1[1] * 1.05, c1[2] * 1.05, 1.0))])
    p = b.node('ShaderNodeBsdfPrincipled', **{'Base Color': col.outputs[0], 'Roughness': rough, 'Coat Weight': coat, 'Coat Roughness': 0.12})
    b.out(p)
    return m


def crt_glass(name, img, strength=1.0, band=(0.35, 0.22, 0.3), off=(0.045, 0.052, 0.050), haze=0.07):
    """The face of a picture tube: grey phosphor behind glass, glowing with the picture. `band` (centre, half
    height, gain): the brighter band a camera catches because the tube is drawn line by line."""
    m, nt = material(name)
    b = NT(nt)
    uv = b.node('ShaderNodeTexCoord')
    p = b.node('ShaderNodeBsdfPrincipled', **{'Base Color': (*off, 1.0), 'Roughness': 0.32, 'Specular IOR Level': 0.6,
                                                 'Coat Weight': 1.0, 'Coat Roughness': haze, 'Coat IOR': 1.5})
    if img is not None:
        tex = b.node('ShaderNodeTexImage', dict(image=img, extension='EXTEND'))
        b.link(uv.outputs['UV'], tex.inputs['Vector'])
        sep = b.node('ShaderNodeSeparateXYZ')
        b.link(uv.outputs['UV'], sep.inputs[0])
        d = b.math('DIVIDE', b.math('ABSOLUTE', b.math('SUBTRACT', sep.outputs['Y'], band[0])), band[1])
        g = b.math('ADD', 1.0, b.math('MULTIPLY', b.math('SUBTRACT', 1.0, b.smoothstep(d, 0.7, 1.0)), band[2]))
        b.link(tex.outputs['Color'], p.inputs['Emission Color'])
        b.set(p, 'Emission Strength', b.math('MULTIPLY', g, strength))
    b.out(p)
    return m


def window_glass(name, dust=0.03):
    """A window pane seen from indoors at night: mostly clear, a mirror at a glance, with a film of dust."""
    m, nt = material(name)
    b = NT(nt)
    tc = b.node('ShaderNodeTexCoord')
    mp = b.node('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1.0, 1.0, 0.35)                     # rain has run down it: streaks stand upright
    b.link(tc.outputs['Object'], mp.inputs['Vector'])
    nz = b.node('ShaderNodeTexNoise', Scale=22.0, Detail=5.0, Roughness=0.75)
    b.link(mp.outputs[0], nz.inputs['Vector'])
    fr = b.node('ShaderNodeFresnel', IOR=1.5)
    gl = b.node('ShaderNodeBsdfGlossy', Roughness=0.0)
    tr = b.node('ShaderNodeBsdfTransparent')
    mx = b.node('ShaderNodeMixShader')
    b.link(b.math('MULTIPLY', fr.outputs[0], 1.6), mx.inputs[0])
    b.link(tr.outputs[0], mx.inputs[1])
    b.link(gl.outputs[0], mx.inputs[2])
    df = b.node('ShaderNodeBsdfDiffuse', Color=(0.8, 0.8, 0.8, 1.0))
    mx2 = b.node('ShaderNodeMixShader')
    b.link(b.math('MULTIPLY', b.math('ADD', b.math('POWER', nz.outputs[0], 2.0), 0.15), dust * 3), mx2.inputs[0])
    b.link(mx.outputs[0], mx2.inputs[1])
    b.link(df.outputs[0], mx2.inputs[2])
    b.out(mx2.outputs[0])
    return m


def clear_plastic(name, rough=0.03, tint=(1, 1, 1)):
    """Clear hard plastic or glass. Lamps shine straight through it (it casts no shadow), as thin clear things do."""
    m, nt = material(name)
    b = NT(nt)
    p = b.node('ShaderNodeBsdfPrincipled', **{'Base Color': (*tint, 1.0), 'Roughness': rough, 'IOR': 1.5, 'Transmission Weight': 1.0})
    tr = b.node('ShaderNodeBsdfTransparent', Color=(*tint, 1.0))
    lp = b.node('ShaderNodeLightPath')
    mx = b.node('ShaderNodeMixShader')
    b.link(lp.outputs['Is Shadow Ray'], mx.inputs[0])
    b.link(p.outputs[0], mx.inputs[1])
    b.link(tr.outputs[0], mx.inputs[2])
    b.out(mx.outputs[0])
    return m


def cloth(name, img, size=0.5, bump=0.5, weave=900.0, sheen=0.4, rough=0.85, tint=(1, 1, 1)):
    """Woven cloth with a printed or woven pattern `img` repeating every `size` metres (UVs in metres)."""
    m, nt = material(name)
    b = NT(nt)
    uv = b.node('ShaderNodeTexCoord')
    mp = b.node('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1.0 / size, 1.0 / size, 1.0)
    b.link(uv.outputs['UV'], mp.inputs['Vector'])
    tex = b.node('ShaderNodeTexImage', dict(image=img))
    b.link(mp.outputs[0], tex.inputs['Vector'])
    col = b.vmath('MULTIPLY', tex.outputs['Color'], tint)
    wx = b.node('ShaderNodeTexWave', dict(wave_type='BANDS', bands_direction='X'), Scale=weave)
    wy = b.node('ShaderNodeTexWave', dict(wave_type='BANDS', bands_direction='Y'), Scale=weave)
    b.link(uv.outputs['UV'], wx.inputs['Vector'])
    b.link(uv.outputs['UV'], wy.inputs['Vector'])
    fz = b.node('ShaderNodeTexNoise', Scale=350.0, Detail=2.0)
    b.link(uv.outputs['UV'], fz.inputs['Vector'])
    h = b.math('ADD', b.math('MULTIPLY', b.math('MULTIPLY', wx.outputs[0], wy.outputs[0]), 0.6), b.math('MULTIPLY', fz.outputs[0], 0.6))
    bp = b.node('ShaderNodeBump', Strength=bump, Distance=0.0006, Height=h)
    p = b.node('ShaderNodeBsdfPrincipled', **{'Base Color': col.outputs[0], 'Roughness': rough, 'Specular IOR Level': 0.2,
                                                 'Sheen Weight': sheen, 'Sheen Roughness': 0.5})
    b.link(bp.outputs[0], p.inputs['Normal'])
    b.out(p)
    return m


def image_plastic(name, img, rough=0.35, coat=0.0, emission=0.0):
    """A printed surface: the picture `img` over the object's UVs."""
    m, nt = material(name)
    b = NT(nt)
    uv = b.node('ShaderNodeTexCoord')
    tex = b.node('ShaderNodeTexImage', dict(image=img, extension='EXTEND'))
    b.link(uv.outputs['UV'], tex.inputs['Vector'])
    p = b.node('ShaderNodeBsdfPrincipled', **{'Base Color': tex.outputs['Color'], 'Roughness': rough, 'Coat Weight': coat, 'Coat Roughness': 0.05})
    if emission > 0:
        b.link(tex.outputs['Color'], p.inputs['Emission Color'])
        b.set(p, 'Emission Strength', emission)
    b.out(p)
    return m


def uv_quad(name, w, h, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, parent=None, scene=None, plane='XZ'):
    """A flat rectangle with UVs 0..1: standing (XZ, facing -Y) or lying (XY, facing +Z)."""
    if plane == 'XZ':
        V = np.array([[-w / 2, 0, -h / 2], [w / 2, 0, -h / 2], [w / 2, 0, h / 2], [-w / 2, 0, h / 2]])
    else:
        V = np.array([[-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0]])
    ob = mesh_object(name, V, [(0, 1, 2, 3)], smooth=False, scene=scene)
    uvl = ob.data.uv_layers.new(name='UVMap')
    uvl.data.foreach_set('uv', np.array([0, 0, 1, 0, 1, 1, 0, 1], np.float32))
    return _place(ob, loc, rot, mat, parent)


# ------------------------------------------------------------------ the flash
def flash(scene, cam, power=60.0, right=-0.035, up=0.04, radius=0.006, angle=75.0, blend=0.55, color=(1.0, 0.98, 0.95)):
    """The camera's own flash: a small lamp a few centimetres from the lens, pointing where the lens points."""
    bpy.context.view_layer.update()
    mw = cam.matrix_world
    R = mw.to_3x3()
    pos = mw.translation + R @ Vector((right, up, -0.01))
    fwd = R @ Vector((0, 0, -1))
    ob = spot_light(scene, pos, pos + fwd, power, radius=radius, angle=math.radians(angle), blend=blend, color=color, name='flash')
    return ob, pos


# ------------------------------------------------------------------ things on a desk
def crt_monitor(scene, body, dark, screen_mat, led, w=0.40, h=0.37, d=0.40, tilt=0.0, name='monitor'):
    """A 15 inch picture-tube monitor on a swivel foot, leaning back by `tilt`. Front toward -Y, standing on z = 0.
    Things stuck to the monitor go under the object named <name>_head (same coordinates as the monitor upright)."""
    root = empty(name, scene)
    foot = 0.045
    pivot = empty(name + '_pivot', scene, loc=(0, 0.20, foot), rot=(-tilt, 0, 0), parent=root)
    head = empty(name + '_head', scene, loc=(0, -0.20, -foot), parent=pivot)
    zc = foot + h / 2
    n = 6
    ow, oh = w / 2 - 0.036, h / 2 - 0.044                  # the opening for the tube: the chin under it is taller
    ozc = zc + 0.011
    lip = 0.013
    rings = [
        ring_xz(rrect(ow - 0.005, oh - 0.005, 0.012, n), lip, ozc),
        ring_xz(rrect(ow, oh, 0.016, n), 0.0, ozc),
        ring_xz(rrect(w / 2 - 0.005, h / 2 - 0.005, 0.016, n), 0.0, zc),
        ring_xz(rrect(w / 2, h / 2, 0.02, n), 0.006, zc),
        ring_xz(rrect(w / 2, h / 2, 0.02, n), 0.065, zc),
        ring_xz(rrect(w / 2 - 0.012, h / 2 - 0.012, 0.02, n), 0.078, zc),
        ring_xz(rrect(w / 2 * 0.84, h / 2 * 0.86, 0.03, n), 0.26, zc - 0.005),
        ring_xz(rrect(w / 2 * 0.58, h / 2 * 0.62, 0.03, n), d, zc - 0.012),
    ]
    loft(name + '_body', rings, mat=body, parent=head, scene=scene, cap0=False, cap1=True)
    # the tube face: flat at its edge, bulging toward the viewer in the middle
    us, vs = np.linspace(-1, 1, 61), np.linspace(-1, 1, 47)
    Ug, Vg = np.meshgrid(us, vs, indexing='ij')
    X = Ug * (ow - 0.003)
    Z = ozc + Vg * (oh - 0.003)
    Y = lip + 0.0015 - 0.010 * (1 - Ug ** 2) * (1 - Vg ** 2)
    surface(name + '_tube', X, Y, Z, mat=screen_mat, parent=head, scene=scene)
    # foot
    lathe(name + '_foot', [(0.0, 0.0), (0.125, 0.0), (0.131, 0.006), (0.126, 0.014), (0.075, 0.024), (0.062, 0.032), (0.062, foot + 0.03), (0.0, foot + 0.03)],
          loc=(0, 0.20, 0), mat=body, parent=root, scene=scene)
    # the row of controls on the chin
    cz = foot + 0.024
    for i in range(4):
        box(name + '_btn%d' % i, (0.016, 0.006, 0.006), loc=(-0.035 + i * 0.024, -0.002, cz), bevel=0.001, mat=body, parent=head, scene=scene)
    cyl(name + '_power', 0.010, 0.006, loc=(w / 2 - 0.045, -0.002, cz), rot=(math.pi / 2, 0, 0), mat=body, parent=head, scene=scene, bevel=0.001)
    box(name + '_led', (0.007, 0.003, 0.003), loc=(w / 2 - 0.072, -0.001, cz), mat=led, parent=head, scene=scene)
    # vents on top, toward the back
    for i in range(9):
        box(name + '_vent%d' % i, (0.20, 0.004, 0.003), loc=(0, 0.11 + i * 0.012, foot + h - 0.0125 - (i * 0.012) * 0.03), mat=dark, parent=head, scene=scene)
    return root


def tower(scene, body, dark, led, led2, w=0.19, h=0.42, d=0.42, name='tower'):
    """A beige tower computer: disc drive, blank bay, floppy drive, buttons and lamps on its face (toward -Y)."""
    root = empty(name, scene)
    box(name + '_case', (w, d, h), loc=(0, d / 2, 0), bevel=0.004, seg=2, mat=body, parent=root, scene=scene, base=True)
    f = -0.0008
    def panel(nm, sx, sz, x, z, mat, depth=0.003):
        return box(name + '_' + nm, (sx, depth, sz), loc=(x, f, z), bevel=0.0006, mat=mat, parent=root, scene=scene)
    z = h - 0.045
    panel('cd', 0.148, 0.041, 0, z, body, 0.006)
    panel('cd_gap', 0.130, 0.0018, 0, z + 0.004, dark, 0.0065)
    panel('cd_btn', 0.014, 0.005, 0.052, z - 0.012, body, 0.009)
    panel('cd_led', 0.004, 0.003, 0.030, z - 0.012, led2, 0.0068)
    z -= 0.047
    panel('bay', 0.148, 0.041, 0, z, body, 0.005)
    z -= 0.043
    panel('fd', 0.102, 0.026, 0, z, body, 0.006)
    panel('fd_slot', 0.090, 0.0035, 0, z + 0.003, dark, 0.0065)
    panel('fd_btn', 0.012, 0.006, 0.036, z - 0.008, body, 0.010)
    panel('fd_led', 0.004, 0.003, -0.038, z - 0.008, led, 0.0068)
    z -= 0.055
    cyl(name + '_power', 0.012, 0.008, loc=(-0.045, f, z), rot=(math.pi / 2, 0, 0), mat=body, parent=root, scene=scene, bevel=0.0015)
    cyl(name + '_reset', 0.005, 0.006, loc=(-0.012, f, z - 0.004), rot=(math.pi / 2, 0, 0), mat=body, parent=root, scene=scene)
    panel('led_a', 0.006, 0.004, 0.030, z, led, 0.0035)
    panel('led_b', 0.006, 0.004, 0.046, z, led2, 0.0035)
    for i in range(7):
        panel('vent%d' % i, 0.12, 0.004, 0, 0.115 - i * 0.012, dark, 0.002)
    return root


def key_layout():
    """A 104-key board as (x, y, w, h, dark) in key units; y = 0 is the row of function keys."""
    K = []
    y = 0.0
    K.append((0, y, 1, 1, True))
    for i in range(4): K.append((2 + i, y, 1, 1, False))
    for i in range(4): K.append((6.5 + i, y, 1, 1, True))
    for i in range(4): K.append((11 + i, y, 1, 1, False))
    for i in range(3): K.append((15.25 + i, y, 1, 1, True))
    y = 1.5
    for i in range(13): K.append((i, y, 1, 1, False))
    K.append((13, y, 2, 1, True))
    for i in range(3): K.append((15.25 + i, y, 1, 1, True))
    for i in range(4): K.append((18.5 + i, y, 1, 1, True))
    y = 2.5
    K.append((0, y, 1.5, 1, True))
    for i in range(12): K.append((1.5 + i, y, 1, 1, False))
    K.append((13.5, y, 1.5, 1, False))
    for i in range(3): K.append((15.25 + i, y, 1, 1, True))
    for i in range(3): K.append((18.5 + i, y, 1, 1, False))
    K.append((21.5, y, 1, 2, True))
    y = 3.5
    K.append((0, y, 1.75, 1, True))
    for i in range(11): K.append((1.75 + i, y, 1, 1, False))
    K.append((12.75, y, 2.25, 1, True))
    for i in range(3): K.append((18.5 + i, y, 1, 1, False))
    y = 4.5
    K.append((0, y, 2.25, 1, True))
    for i in range(10): K.append((2.25 + i, y, 1, 1, False))
    K.append((12.25, y, 2.75, 1, True))
    K.append((16.25, y, 1, 1, True))
    for i in range(3): K.append((18.5 + i, y, 1, 1, False))
    K.append((21.5, y, 1, 2, True))
    y = 5.5
    x = 0.0
    for wk in (1.25, 1.25, 1.25):
        K.append((x, y, wk, 1, True)); x += wk
    K.append((x, y, 6.25, 1, False)); x += 6.25
    for wk in (1.25, 1.25, 1.25, 1.25):
        K.append((x, y, wk, 1, True)); x += wk
    for i in range(3): K.append((15.25 + i, y, 1, 1, True))
    K.append((18.5, y, 2, 1, False))
    K.append((20.5, y, 1, 1, False))
    return K


def _keys_mesh(name, keys, U, kh, scene, legends=False, seed=3):
    rng = np.random.default_rng(seed)
    V, F = [], []
    for (x, y, w, h, dark) in keys:
        cx = (x + w / 2 - 11.25) * U
        cy = (3.25 - (y + h / 2)) * U
        kw, kd = w * U - 0.0016, h * U - 0.0016
        tw, td = kw - 0.0056, kd - 0.0064
        n = len(V)
        if legends:
            if w > 3:
                continue
            lw, ld = 0.0034 * rng.uniform(0.7, 1.25), 0.0042 * rng.uniform(0.8, 1.1)
            lx, ly = cx - tw / 2 + 0.0015 + lw / 2, cy + 0.0006 + td / 2 - 0.0015 - ld / 2
            z = kh + 0.00012
            V += [(lx - lw / 2, ly - ld / 2, z), (lx + lw / 2, ly - ld / 2, z), (lx + lw / 2, ly + ld / 2, z), (lx - lw / 2, ly + ld / 2, z)]
            F += [(n, n + 1, n + 2, n + 3)]
            continue
        b = [(cx - kw / 2, cy - kd / 2, 0), (cx + kw / 2, cy - kd / 2, 0), (cx + kw / 2, cy + kd / 2, 0), (cx - kw / 2, cy + kd / 2, 0)]
        oy = 0.0006
        t = [(cx - tw / 2, cy + oy - td / 2, kh), (cx + tw / 2, cy + oy - td / 2, kh), (cx + tw / 2, cy + oy + td / 2, kh), (cx - tw / 2, cy + oy + td / 2, kh)]
        V += b + t
        F += [(n + 4, n + 5, n + 6, n + 7)] + [(n + i, n + (i + 1) % 4, n + 4 + (i + 1) % 4, n + 4 + i) for i in range(4)]
    return mesh_object(name, np.array(V), F, smooth=False, scene=scene)


def keyboard(scene, case, key_light, key_dark, legend, led, name='keyboard'):
    """A full-size keyboard, two shades of keys, with small dark marks where the letters are."""
    root = empty(name, scene)
    U = 0.01905
    W, D = 22.5 * U + 0.028, 6.5 * U + 0.036
    hf, hb = 0.016, 0.034
    rings = []
    for y, hh, inset in ((-D / 2, hf - 0.003, 0.003), (-D / 2 + 0.004, hf, 0.0), (D / 2 - 0.004, hb, 0.0), (D / 2, hb - 0.003, 0.003)):
        hy = hf + (hb - hf) * (y + D / 2) / D if inset == 0 else hh
        rings.append(ring_xz(rrect(W / 2 - inset, hy / 2, 0.004, 4), y, hy / 2))
    loft(name + '_case', rings, mat=case, parent=root, scene=scene)
    slope = math.atan2(hb - hf, D)
    keys = key_layout()
    deck = empty(name + '_deck', scene, loc=(0, -0.004, (hf + hb) / 2 - 0.0035), rot=(slope, 0, 0), parent=root)
    for nm, sel, mt in (('light', False, key_light), ('dark', True, key_dark)):
        ob = _keys_mesh(name + '_keys_' + nm, [k for k in keys if k[4] == sel], U, 0.0092, scene)
        ob.data.materials.append(mt)
        ob.parent = deck
    lg = _keys_mesh(name + '_legends', keys, U, 0.0092, scene, legends=True)
    lg.data.materials.append(legend)
    lg.parent = deck
    # the dark wells the blocks of keys stand in
    wells = [(0, 0, 1, 1), (2, 0, 4, 1), (6.5, 0, 4, 1), (11, 0, 4, 1), (15.25, 0, 3, 1), (0, 1.5, 15, 5), (15.25, 1.5, 3, 2),
             (16.25, 4.5, 1, 1), (15.25, 5.5, 3, 1), (18.5, 1.5, 4, 5)]
    for i, (x, y, w, h) in enumerate(wells):
        box(name + '_well%d' % i, (w * U + 0.002, h * U + 0.002, 0.002), loc=((x + w / 2 - 11.25) * U, (3.25 - (y + h / 2)) * U, 0.0029),
            mat=legend, parent=deck, scene=scene)
    for i in range(3):
        box(name + '_led%d' % i, (0.005, 0.002, 0.002), loc=((19.4 + i * 1.0 - 11.25) * U, 2.75 * U, 0.0042), mat=led if i == 0 else legend, parent=deck, scene=scene)
    return root


def mouse_height(x, y, a=0.031, bb=0.056, hh=0.033, p=2.6):
    s = np.clip((np.abs(x / a) ** p + np.abs(y / bb) ** p) ** (1 / p), 0, 1)
    t = np.arccos(np.clip(s, 0, 1) ** (1 / 0.75)) * 2 / np.pi
    return hh * np.sin(t * np.pi / 2) ** 0.9


def mouse(scene, body, dark, name='mouse'):
    """A two-button ball mouse; its buttons (and the cable) are at +Y."""
    root = empty(name, scene)
    a, bb, hh, p = 0.031, 0.056, 0.033, 2.6
    th = np.linspace(0, 2 * np.pi, 56, endpoint=False)
    c, s = np.cos(th), np.sin(th)
    ex = np.sign(c) * np.abs(c) ** (2 / p)
    ey = np.sign(s) * np.abs(s) ** (2 / p)
    rings = [np.stack([a * ex * 0.97, bb * ey * 0.97, 0 * th], 1)]
    for j in range(0, 15):
        t = j / 14
        r = np.cos(t * np.pi / 2) ** 0.75 if j < 14 else 0.02
        z = hh * np.sin(t * np.pi / 2) ** 0.9
        rings.append(np.stack([a * ex * r, bb * ey * r, 0.002 + z + 0 * th], 1))
    loft(name + '_body', rings, mat=body, parent=root, scene=scene, smooth_angle=math.radians(50))
    # the seams between the buttons
    ys = np.linspace(0.012, bb * 0.97, 9)
    tube(name + '_seam1', [(0.0, y, 0.002 + mouse_height(0.0, y) + 0.0002) for y in ys], 0.0006, mat=dark, parent=root, scene=scene)
    xs = np.linspace(-a * 0.93, a * 0.93, 11)
    tube(name + '_seam2', [(x, 0.012, 0.002 + mouse_height(x, 0.012) + 0.0002) for x in xs], 0.0006, mat=dark, parent=root, scene=scene)
    return root


def speaker(scene, body, cloth_mat, led, name='speaker'):
    root = empty(name, scene)
    box(name + '_box', (0.088, 0.10, 0.20), bevel=0.007, seg=3, mat=body, parent=root, scene=scene, base=True)
    o = rrect(0.036, 0.062, 0.012, 5)
    loft(name + '_grille', [ring_xz(o, -0.0502, 0.123), ring_xz(o * 0.97, -0.0535, 0.123)], mat=cloth_mat, parent=root, scene=scene, cap0=False)
    cyl(name + '_knob', 0.009, 0.008, loc=(0.0, -0.052, 0.034), rot=(math.pi / 2, 0, 0), mat=body, parent=root, scene=scene, bevel=0.001)
    box(name + '_led', (0.004, 0.002, 0.004), loc=(0.027, -0.0505, 0.034), mat=led, parent=root, scene=scene)
    return root


def floppy(scene, shell, metal, label, name='floppy'):
    """A 3.5 inch disk lying flat, shutter toward -Y."""
    root = empty(name, scene)
    box(name + '_shell', (0.090, 0.094, 0.0033), bevel=0.0008, mat=shell, parent=root, scene=scene, base=True)
    box(name + '_shutter', (0.047, 0.031, 0.0037), loc=(0.004, -0.0315, 0.0), mat=metal, parent=root, scene=scene, base=True)
    box(name + '_label', (0.071, 0.054, 0.0035), loc=(0.0, 0.0195, 0.0), mat=label, parent=root, scene=scene, base=True)
    return root


def mug(scene, glaze, pens=(), name='mug'):
    root = empty(name, scene)
    lathe(name + '_cup', [(0.0, 0.0), (0.036, 0.0), (0.040, 0.004), (0.041, 0.092), (0.039, 0.095), (0.037, 0.092), (0.036, 0.008), (0.0, 0.006)],
          mat=glaze, parent=root, scene=scene)
    tube(name + '_handle', [(0.039, 0, 0.075), (0.060, 0, 0.074), (0.068, 0, 0.050), (0.060, 0, 0.026), (0.039, 0, 0.024)], 0.0055, mat=glaze, parent=root, scene=scene)
    rng = np.random.default_rng(5)
    for i, m in enumerate(pens):
        a = rng.uniform(0, 2 * np.pi)
        tilt = rng.uniform(0.10, 0.22)
        cyl(name + '_pen%d' % i, 0.0042, 0.150, loc=(0.020 * math.cos(a), 0.020 * math.sin(a), 0.085), rot=(tilt * math.sin(a), -tilt * math.cos(a), 0)[::1],
            mat=m, parent=root, scene=scene, seg=10)
    return root


def note(scene, color, w=0.076, name='note', seed=1):
    """A square of sticky paper, standing in the XZ plane, top edge stuck, bottom edge curling toward -Y."""
    us, vs = np.linspace(-0.5, 0.5, 9), np.linspace(0, 1, 9)
    Ug, Vg = np.meshgrid(us, vs, indexing='ij')
    X = Ug * w
    Z = -Vg * w
    Y = -0.012 * Vg ** 2 - 0.0008
    m = principled(name, Base_Color=(*color, 1.0), Roughness=0.7)
    ob = surface(name, X, Y, Z, mat=m, scene=scene)
    return ob


# ------------------------------------------------------------------ things on a bed or a windowsill
def silver_paint(name, color=(0.74, 0.75, 0.77), rough=0.36, radial=False, metallic=0.85):
    """Silver-painted plastic: fine metal flake under the gloss; radial=True for a lid brushed in circles."""
    m, nt = material(name)
    b = NT(nt)
    tc = b.node('ShaderNodeTexCoord')
    nz = b.node('ShaderNodeTexNoise', Scale=2600.0, Detail=1.0)
    b.link(tc.outputs['Object'], nz.inputs['Vector'])
    bp = b.node('ShaderNodeBump', Strength=0.12, Distance=0.0002, Height=nz.outputs[0])
    p = b.node('ShaderNodeBsdfPrincipled', **{'Base Color': (*color, 1.0), 'Metallic': metallic, 'Roughness': rough,
                                                 'Coat Weight': 0.35, 'Coat Roughness': 0.12})
    b.link(bp.outputs[0], p.inputs['Normal'])
    if radial:
        tg = b.node('ShaderNodeTangent', dict(direction_type='RADIAL', axis='Z'))
        b.link(tg.outputs[0], p.inputs['Tangent'])
        b.set(p, 'Anisotropic', 0.75)
        b.set(p, 'Anisotropic Rotation', 0.25)
    b.out(p)
    return m


def seven_segment(text, on=(0.05, 0.07, 0.05), off=(0.42, 0.47, 0.36), scale=3):
    """A small liquid-crystal display: digits (and ':' and spaces) drawn from seven segments. Linear colours."""
    seg = {'0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abfgcd'}
    dw, dh, gap = 6 * scale, 11 * scale, 2 * scale
    W = sum((dw + gap) if ch in seg else (gap * 2 if ch == ':' else dw // 2 + gap) for ch in text) + gap * 3
    H = dh + gap * 4
    a = np.empty((H, W, 3), np.float32)
    a[:] = off
    x = gap * 2
    t = scale
    for ch in text:
        y0 = gap * 2
        if ch in seg:
            r = {'a': (y0, y0 + t, x + t, x + dw - t), 'g': (y0 + dh // 2 - t // 2, y0 + dh // 2 - t // 2 + t, x + t, x + dw - t),
                 'd': (y0 + dh - t, y0 + dh, x + t, x + dw - t), 'f': (y0 + t, y0 + dh // 2, x, x + t), 'b': (y0 + t, y0 + dh // 2, x + dw - t, x + dw),
                 'e': (y0 + dh // 2, y0 + dh - t, x, x + t), 'c': (y0 + dh // 2, y0 + dh - t, x + dw - t, x + dw)}
            for s_ in seg[ch]:
                ya, yb, xa, xb = r[s_]
                a[ya:yb, xa:xb] = on
            x += dw + gap
        elif ch == ':':
            a[y0 + dh // 3:y0 + dh // 3 + t, x:x + t] = on
            a[y0 + 2 * dh // 3:y0 + 2 * dh // 3 + t, x:x + t] = on
            x += gap * 2
        else:
            x += dw // 2 + gap
    return a


def superellipse(a, bb, p=4.0, n=64):
    th = np.linspace(0, 2 * np.pi, n, endpoint=False)
    c, s = np.cos(th), np.sin(th)
    return np.stack([a * np.sign(c) * np.abs(c) ** (2 / p), bb * np.sign(s) * np.abs(s) ** (2 / p)], 1)


def discman(scene, silver, lid_mat, dark, lcd_mat, btn, name='discman'):
    """A portable disc player, lid shut, controls along its front edge (toward -Y). Lies on z = 0."""
    root = empty(name, scene)
    o = superellipse(0.0675, 0.0735, 4.5, 72)
    rings = [ring_xy(o * 0.93, 0.0), ring_xy(o * 0.985, 0.0015), ring_xy(o, 0.004), ring_xy(o, 0.0135), ring_xy(o * 0.992, 0.0142),
             ring_xy(o * 0.992, 0.0150), ring_xy(o, 0.0157), ring_xy(o, 0.0185), ring_xy(o * 0.985, 0.0205), ring_xy(o * 0.95, 0.0215)]
    loft(name + '_body', rings, mat=silver, parent=root, scene=scene, smooth_angle=math.radians(50))
    # the round lid, brushed in circles, with a smoked window in the middle
    lathe(name + '_lid', [(0.0, 0.0), (0.0605, 0.0), (0.0620, 0.0015), (0.0620, 0.0035), (0.0600, 0.0052), (0.046, 0.0058), (0.0455, 0.0050), (0.044, 0.0050),
                          (0.0435, 0.0058), (0.0, 0.0062)], loc=(0, 0.009, 0.0212), mat=lid_mat, parent=root, scene=scene, seg=96)
    cyl(name + '_window', 0.0135, 0.0008, loc=(0, 0.009, 0.0276), mat=dark, parent=root, scene=scene, seg=48)
    # along the front edge: display and buttons
    uv_quad(name + '_lcd', 0.030, 0.0105, loc=(-0.022, -0.0625, 0.0218), mat=lcd_mat, parent=root, scene=scene, plane='XY')
    box(name + '_lcd_frame', (0.034, 0.0140, 0.0006), loc=(-0.022, -0.0625, 0.0214), mat=dark, parent=root, scene=scene)
    for i, (x, r) in enumerate(((0.006, 0.0040), (0.020, 0.0052), (0.034, 0.0040), (0.046, 0.0034))):
        cyl(name + '_b%d' % i, r, 0.0022, loc=(x, -0.0625 + (0.002 if i == 3 else 0), 0.0220), mat=btn, parent=root, scene=scene, seg=20, bevel=0.0005)
    # slider on the front wall, socket on the right wall
    box(name + '_open', (0.016, 0.003, 0.004), loc=(0.0, -0.0738, 0.0170), bevel=0.0008, mat=btn, parent=root, scene=scene)
    cyl(name + '_jack', 0.0034, 0.004, loc=(0.0672, -0.018, 0.009), rot=(0, math.pi / 2, 0), mat=dark, parent=root, scene=scene, seg=16)
    box(name + '_hold', (0.003, 0.010, 0.003), loc=(0.0676, 0.018, 0.009), mat=dark, parent=root, scene=scene)
    return root


def headphones(scene, steel, shell, foam, name='phones', r=0.082, spread=200.0, twist=(-65.0, 20.0)):
    """Light on-ear headphones of the time: a thin steel band, two foam pads. Lying on z = 0 with the band on its
    edge; the band is an arc around the origin, open toward -Y. Returns the root and the two cup empties (wires
    leave from them)."""
    root = empty(name, scene)
    a0 = math.radians(90 - spread / 2)
    a = np.linspace(a0, math.radians(90 + spread / 2), 60)
    rings = []
    for t in a:
        c, s = math.cos(t), math.sin(t)
        # a strip 10 mm tall and 0.8 mm thick standing on edge
        rings.append(np.array([[(r - 0.0004) * c, (r - 0.0004) * s, 0.0005], [(r + 0.0004) * c, (r + 0.0004) * s, 0.0005],
                               [(r + 0.0004) * c, (r + 0.0004) * s, 0.0105], [(r - 0.0004) * c, (r - 0.0004) * s, 0.0105]]))
    loft(name + '_band', rings, mat=steel, parent=root, scene=scene, smooth_angle=math.radians(30))
    cups = []
    for k, t in enumerate((a[0], a[-1])):
        c, s = math.cos(t), math.sin(t)
        tx, ty = (-s, c) if k == 1 else (s, -c)                       # along the band, away from its middle
        px, py = r * c + tx * 0.010, r * s + ty * 0.010
        yoke = empty(name + '_yoke%d' % k, scene, loc=(px, py, 0.0), rot=(0, 0, math.atan2(ty, tx)), parent=root)
        box(name + '_slider%d' % k, (0.030, 0.007, 0.013), loc=(0.0, 0, 0.0065), bevel=0.0015, mat=shell, parent=yoke, scene=scene)
        cz = 0.0115 + 0.019 * abs(math.cos(math.radians(twist[k])))        # on its rim, or lying flat on its back
        cup = empty(name + '_cup%d' % k, scene, loc=(0.036, 0, cz), rot=(math.radians(twist[k]), 0, 0), parent=yoke)
        tube(name + '_stem%d' % k, [(0.012, 0, 0.0065), (0.024, 0, (0.0065 + cz) / 2), (0.036, 0, cz)], 0.0022, mat=shell, parent=yoke, scene=scene)
        # the pad faces the middle of the band
        turn = empty(name + '_turn%d' % k, scene, rot=(math.pi / 2 * (1 if k == 0 else -1), 0, 0), parent=cup)
        lathe(name + '_shell%d' % k, [(0.0, -0.009), (0.019, -0.009), (0.0255, -0.006), (0.0275, -0.001), (0.0275, 0.004), (0.0, 0.004)],
              mat=shell, parent=turn, scene=scene, seg=48)
        lathe(name + '_cap%d' % k, [(0.0, -0.0096), (0.012, -0.0096), (0.013, -0.009), (0.0, -0.009)], mat=steel, parent=turn, scene=scene, seg=32)
        lathe(name + '_pad%d' % k, [(0.0, 0.004), (0.0285, 0.004), (0.0305, 0.008), (0.0300, 0.014), (0.026, 0.0175), (0.0, 0.0180)],
              mat=foam, parent=turn, scene=scene, seg=48, smooth_angle=math.radians(60))
        cups.append(cup)
    return root, cups


def jewel_case(scene, tray, clear, cover, name='case'):
    """A disc case lying shut on z = 0: dark tray, printed card, clear lid."""
    root = empty(name, scene)
    box(name + '_tray', (0.142, 0.125, 0.0055), bevel=0.0006, mat=tray, parent=root, scene=scene, base=True)
    uv_quad(name + '_card', 0.1205, 0.1195, loc=(0.008, 0, 0.0062), mat=cover, parent=root, scene=scene, plane='XY')
    box(name + '_lid', (0.142, 0.125, 0.0042), loc=(0, 0, 0.0060), bevel=0.0006, mat=clear, parent=root, scene=scene, base=True)
    box(name + '_spine', (0.012, 0.125, 0.0046), loc=(-0.065, 0, 0.0058), mat=tray, parent=root, scene=scene, base=True)
    return root


def battery(scene, wrap, cap, name='battery'):
    """An AA cell lying along X on z = 0."""
    root = empty(name, scene)
    cyl(name + '_wrap', 0.0071, 0.0485, loc=(0, 0, 0.0071), rot=(0, math.pi / 2, 0), mat=wrap, parent=root, scene=scene, seg=24, bevel=0.0008)
    cyl(name + '_top', 0.0027, 0.0025, loc=(0.0253, 0, 0.0071), rot=(0, math.pi / 2, 0), mat=cap, parent=root, scene=scene, seg=12)
    cyl(name + '_band', 0.00715, 0.012, loc=(0.0175, 0, 0.0071), rot=(0, math.pi / 2, 0), mat=cap, parent=root, scene=scene, seg=24)
    return root


def plaid(n=512, light=True):
    """One repeat of a woven check (linear colours): each thread colour runs both ways and the two mix where they
    cross. light=True: a pale flannel (cream, pale blue, thin navy and red lines); else a dark tartan."""
    if light:
        cream, blue, navy, red = (0.60, 0.56, 0.46), (0.22, 0.31, 0.50), (0.05, 0.07, 0.22), (0.50, 0.06, 0.06)
        seq = [(cream, 38), (blue, 16), (cream, 5), (navy, 2), (cream, 5), (blue, 16), (cream, 38), (red, 2), (cream, 6)]
    else:
        navy, green, red, cream, night = (0.03, 0.05, 0.20), (0.02, 0.15, 0.08), (0.45, 0.03, 0.03), (0.75, 0.70, 0.50), (0.012, 0.012, 0.03)
        seq = [(navy, 20), (cream, 2), (navy, 6), (green, 22), (red, 2), (green, 22), (navy, 6), (cream, 2), (navy, 20), (night, 26)]
    total = sum(w for _, w in seq)
    line = np.zeros((n, 3), np.float32)
    pos = 0
    for c, w in seq:
        a, e = int(round(pos / total * n)), int(round((pos + w) / total * n))
        line[a:e] = c
        pos += w
    return 0.5 * (line[None, :, :] + line[:, None, :])


def gloss_paint(name, color=(0.74, 0.73, 0.67), rough=0.22):
    """Old white gloss paint on wood: a little yellowed, brush marks under the shine."""
    m, nt = material(name)
    b = NT(nt)
    tc = b.node('ShaderNodeTexCoord')
    mp = b.node('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (8.0, 400.0, 400.0)
    b.link(tc.outputs['Object'], mp.inputs['Vector'])
    nz = b.node('ShaderNodeTexNoise', Scale=1.0, Detail=3.0)
    b.link(mp.outputs[0], nz.inputs['Vector'])
    big = b.node('ShaderNodeTexNoise', Scale=6.0, Detail=3.0)
    b.link(tc.outputs['Object'], big.inputs['Vector'])
    col = b.mix(b.math('MULTIPLY', big.outputs[0], 0.35), (*color, 1.0), (color[0] * 0.90, color[1] * 0.87, color[2] * 0.78, 1.0))
    bp = b.node('ShaderNodeBump', Strength=0.25, Distance=0.0004, Height=nz.outputs[0])
    p = b.node('ShaderNodeBsdfPrincipled', **{'Base Color': col, 'Roughness': rough, 'Coat Weight': 0.5, 'Coat Roughness': 0.08})
    b.link(bp.outputs[0], p.inputs['Normal'])
    b.out(p)
    return m


def cactus(scene, pot_mat, soil, green, spine, name='cactus'):
    """A small round cactus in a clay pot, standing on z = 0."""
    root = empty(name, scene)
    lathe(name + '_pot', [(0.0, 0.0), (0.031, 0.0), (0.033, 0.002), (0.041, 0.058), (0.044, 0.060), (0.044, 0.070), (0.040, 0.070), (0.038, 0.060), (0.0, 0.058)],
          mat=pot_mat, parent=root, scene=scene)
    cyl(name + '_soil', 0.039, 0.004, loc=(0, 0, 0.060), mat=soil, parent=root, scene=scene, seg=32)
    th = np.linspace(0, 2 * np.pi, 96, endpoint=False)
    rings = []
    for t in np.linspace(0.02, 0.985, 22):
        z = 0.062 + 0.078 * t
        R = 0.036 * (np.sin(np.pi * t ** 0.8) ** 0.55) * (1 + 0.10 * np.cos(13 * th))
        rings.append(np.stack([R * np.cos(th), R * np.sin(th), np.full(96, z)], 1))
    loft(name + '_body', rings, mat=green, parent=root, scene=scene, smooth_angle=math.radians(80))
    # tufts of pale spines along the ribs
    bm = bmesh.new()
    for k in range(13):
        a = 2 * np.pi * k / 13
        for t in np.linspace(0.16, 0.93, 8):
            R = 0.036 * (np.sin(np.pi * t ** 0.8) ** 0.55) * 1.10
            p = Vector((R * math.cos(a), R * math.sin(a), 0.062 + 0.078 * t))
            bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.0021, matrix=Matrix.Translation(p))
            for j in range(4):                                             # a few spines standing out of each tuft
                d = Vector((math.cos(a), math.sin(a), 0)) * 0.006 + Vector(((j % 2) - 0.5, (j // 2) - 0.5, (j - 1.5) * 0.4)) * 0.006
                bmesh.ops.create_cone(bm, cap_ends=False, segments=3, radius1=0.00035, radius2=0.0001, depth=d.length,
                                      matrix=Matrix.Translation(p + d / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4())
    ob = _from_bm(bm, name + '_spines', scene)
    _place(ob, (0, 0, 0), (0, 0, 0), spine, root)
    return root


def cassette_case(scene, clear, card, name='ccase'):
    """A cassette box lying flat on z = 0: clear shell, a card folded inside."""
    root = empty(name, scene)
    box(name + '_shell', (0.109, 0.069, 0.0165), bevel=0.001, mat=clear, parent=root, scene=scene, base=True)
    box(name + '_card', (0.103, 0.064, 0.0125), loc=(0.0, 0.0008, 0.0022), mat=card, parent=root, scene=scene, base=True)
    return root


def curtain(scene, mat, x0, x1, z0, z1, y=0.0, depth=0.02, fold=0.07, seed=3, name='curtain'):
    """Cloth hanging in folds between x0 and x1, from z1 down to z0."""
    rng = np.random.default_rng(seed)
    xs = np.linspace(x0, x1, int((x1 - x0) / 0.004) + 1)
    zs = np.linspace(z0, z1, int((z1 - z0) / 0.01) + 1)
    Xg, Zg = np.meshgrid(xs, zs, indexing='ij')
    ph = rng.uniform(0, 6.28)
    wob = 0.25 * np.sin(Zg * 5.0 + ph) + 0.15 * np.sin(Zg * 13.0 + 1.0)
    Yg = y + depth * (np.sin(2 * np.pi * Xg / fold + wob) + 0.35 * np.sin(4 * np.pi * Xg / fold * 1.13 + 2 * wob + 1.3))
    # gathered cloth: the folds also take up width
    Xg = Xg + 0.006 * np.cos(2 * np.pi * Xg / fold + wob)
    ob = surface(name, Xg, Yg, Zg, mat=mat, scene=scene, uv=(np.repeat(np.linspace(0, (x1 - x0) * 1.6, len(xs))[:, None], len(zs), 1), Zg))
    return ob
