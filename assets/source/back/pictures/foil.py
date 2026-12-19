"""foil.py: foil-star, a flat star cut by hand from holographic foil card, slightly creased.

    "$BLENDER" -b --factory-startup --disable-autoexec --python foil.py -- [--res 960] [--samples 256] [--look]
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blib import *
import bmesh

RES = opt('--res', 960, int)
SAMPLES = opt('--samples', 256, int)
scene = reset()
CAM = Vector((0, -11.0, 0))
camera(scene, CAM, (0, 0, 0), lens=150)
cycles(scene, RES, RES, samples=SAMPLES, transparent=True)


def env(name, **kw):
    return world_env(scene, os.path.join(DL, 'hdri-' + name, name + '_2k.exr'), **kw)


def star_mesh(seed=5, levels=8, ri=0.43, jitter=0.035, crease=1.0, folds=6):
    """A five-pointed star cut with scissors (no two points quite alike), folded along a few lines and flattened again."""
    rng = np.random.default_rng(seed)
    ang = np.pi / 2 + np.arange(10) * np.pi / 5 + rng.normal(0, jitter * 0.6, 10)
    rad = np.where(np.arange(10) % 2 == 0, 1.0, ri) * (1 + rng.normal(0, jitter, 10))
    P = np.stack([rad * np.cos(ang), rad * np.sin(ang)], 1)
    bm = bmesh.new()
    c = bm.verts.new((0, 0, 0))
    vs = [bm.verts.new((x, y, 0)) for x, y in P]
    for i in range(10):
        bm.faces.new((c, vs[i], vs[(i + 1) % 10]))
    for _ in range(levels):
        bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=1, use_grid_fill=True)
    me = bpy.data.meshes.new('foil')
    bm.to_mesh(me)
    bm.free()
    n = len(me.vertices)
    co = np.empty(n * 3, np.float32)
    me.vertices.foreach_get('co', co)
    co = co.reshape(n, 3).astype(np.float64)
    x, y = co[:, 0], co[:, 1]
    z = np.zeros(n)
    # hinge folds: the sheet is flat on each side of a line and bends a little at it; the fold itself stands up as a
    # fine ridge that catches the light
    for _ in range(folds):
        a = rng.uniform(0, np.pi)
        off = rng.uniform(-0.5, 0.5)
        d = x * np.cos(a) + y * np.sin(a) - off
        along = -x * np.sin(a) + y * np.cos(a)
        d = d + 0.02 * np.sin(along * rng.uniform(2, 5) + rng.uniform(0, 6))       # folds are never quite straight
        slope = rng.normal(0, 0.030) * crease
        z += slope * np.maximum(d, 0.0)
        z += crease * rng.uniform(0.0012, 0.0028) * np.maximum(1 - np.abs(d) / 0.007, 0)
    z += 0.04 * crease * (x * 0.6 + y * 0.2) ** 2 + 0.007 * crease * wobble(x, y, seed, fmin=0.4, fmax=1.2)
    co[:, 2] = z - z.mean()
    me.vertices.foreach_set('co', co.astype(np.float32).ravel())
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    me.update()
    ob = bpy.data.objects.new('foil', me)
    link(ob, scene)
    return ob


def foil_material(lights, gain=1.0, band=0.55, d_nm=2100.0, rough=0.16, crinkle=0.15, grain=1.0, facet=0.02, facet_scale=2.2):
    """Mirror foil with a hologram embossed into it. The hologram's colour is that of a grating whose spacing drifts
    slowly across the sheet, so a flat sheet already shows bands of spectrum; every crease shifts them."""
    m, nt = material('holo_foil')
    b = NT(nt)
    geo = b.node('ShaderNodeNewGeometry')
    tc = b.node('ShaderNodeTexCoord')
    obj = tc.outputs['Object']
    # creases: the sheet is made of flat facets, each leaning its own way (big ones, and small ones inside them),
    # with only a little texture on top
    def facets(scale, k, smooth):
        v = b.node('ShaderNodeTexVoronoi', dict(feature='SMOOTH_F1'), Vector=obj, Scale=scale, Smoothness=smooth)
        return b.vmath('SCALE', b.vmath('SUBTRACT', v.outputs['Color'], (0.5, 0.5, 0.5)), scale=k)
    lean = b.vmath('ADD', facets(facet_scale, facet, 0.18), facets(facet_scale * 3.1, facet * 0.30, 0.25))
    lean = b.vmath('MULTIPLY', lean, (1.0, 1.0, 0.0))
    leanw = b.node('ShaderNodeVectorTransform', dict(vector_type='VECTOR', convert_from='OBJECT', convert_to='WORLD'))
    b.link(lean.outputs[0], leanw.inputs[0])
    n1 = b.node('ShaderNodeTexNoise', Vector=obj, Scale=14.0, Detail=3.0, Roughness=0.6)
    bump = b.node('ShaderNodeBump', Strength=crinkle, Distance=0.004, Height=n1.outputs['Factor'])
    N = b.vmath('NORMALIZE', b.vmath('ADD', geo.outputs['Normal'], leanw)).outputs[0]            # for the hologram
    Nm = b.vmath('NORMALIZE', b.vmath('ADD', bump.outputs['Normal'], leanw)).outputs[0]          # for the mirror
    # grating direction, laid into the surface
    gdir = b.node('ShaderNodeVectorTransform', dict(vector_type='VECTOR', convert_from='OBJECT', convert_to='WORLD'))
    gdir.inputs[0].default_value = (0.85, 0.52, 0.0)
    gN = b.vmath('SCALE', N, scale=b.vmath('DOT_PRODUCT', gdir, N).outputs['Value'])
    ghat = b.vmath('NORMALIZE', b.vmath('SUBTRACT', gdir, gN))
    # slow drift of the spectrum across the sheet + a little cloudiness
    sep = b.node('ShaderNodeSeparateXYZ')
    b.link(obj, sep.inputs[0])
    drift = b.math('ADD', b.math('MULTIPLY', sep.outputs['X'], 0.33 * band), b.math('MULTIPLY', sep.outputs['Y'], -0.52 * band))
    cloud = b.node('ShaderNodeTexNoise', Vector=obj, Scale=1.3, Detail=2.0)
    drift = b.math('ADD', drift, b.math('MULTIPLY', b.math('SUBTRACT', cloud.outputs['Factor'], 0.5), 0.35 * band))
    total = None
    for (pos, inten) in lights:
        Ld = b.vmath('NORMALIZE', b.vmath('SUBTRACT', tuple(pos), geo.outputs['Position']))
        h = b.vmath('ADD', Ld, geo.outputs['Incoming'])
        a = b.math('ABSOLUTE', b.math('ADD', b.vmath('DOT_PRODUCT', h, ghat).outputs['Value'], drift))
        col = None
        for order, w in ((1, 1.0), (2, 0.8), (3, 0.55), (4, 0.35)):
            wl = b.node('ShaderNodeWavelength', Wavelength=b.math('MULTIPLY', a, d_nm / order))
            c = b.vmath('SCALE', wl.outputs[0], scale=w)
            col = c if col is None else b.vmath('ADD', col, c)
        facing = b.math('MAXIMUM', b.vmath('DOT_PRODUCT', Ld, N).outputs['Value'], 0.0)
        c = b.vmath('SCALE', col, scale=b.math('MULTIPLY', facing, inten * gain))
        total = c if total is None else b.vmath('ADD', total, c)
    # the embossing is a fine dot screen: the colour sparkles a little from dot to dot
    dots = b.node('ShaderNodeTexVoronoi', dict(feature='F1'), Vector=obj, Scale=150.0)
    spark = b.math('ADD', 1.0 - 0.35 * grain, b.math('MULTIPLY', dots.outputs['Color'], 0.7 * grain))
    holo = b.node('ShaderNodeEmission', Color=b.vmath('SCALE', total, scale=spark).outputs[0], Strength=1.0)
    metal = b.node('ShaderNodeBsdfPrincipled', **{'Base Color': (0.93, 0.94, 0.96, 1.0), 'Metallic': 1.0, 'Roughness': rough,
                                                     'Coat Weight': 0.6, 'Coat Roughness': 0.05})
    b.link(Nm, metal.inputs['Normal'])
    add = b.node('ShaderNodeAddShader')
    b.link(metal.outputs[0], add.inputs[0])
    b.link(holo.outputs[0], add.inputs[1])
    b.out(add.outputs[0])
    return m


def make(tilt=(-9, 12, 8), seed=5, folds=6, crease=1.0, **kw):
    ob = star_mesh(seed=seed, folds=folds, crease=crease)
    ob.rotation_euler = Euler((math.radians(90 + tilt[0]), math.radians(tilt[1]), math.radians(tilt[2])), 'YXZ')
    lights = [((0.5, -11.0, 0.9), 1.0), ((-7.0, -6.0, 6.0), 0.35), ((8.0, -5.0, -2.0), 0.2)]
    ob.data.materials.append(foil_material(lights, **kw))
    return ob


def lighting(flash=900.0, envk=0.8):
    env('studio_small_08', rot_z=math.radians(200), strength=envk, blur=6.0)
    out = [card(scene, (-3.2, -4.5, 4.2), (0, 0, 0), 3.6, 3.6, 7.0, name='key')]
    if flash:
        out.append(area_light(scene, (0.5, -11.0, 0.9), (0, 0, 0), 0.25, flash * 100, name='flash'))
    return out


if flag('--look'):
    scene.render.resolution_x = scene.render.resolution_y = 400
    scene.cycles.samples = 48
    variants = [(dict(gain=2.6, band=0.5, d_nm=1700.0, crease=1.3), dict(flash=0.5, envk=0.5)),
                (dict(gain=2.6, band=0.5, d_nm=1700.0, crease=1.3, tilt=(-3, 4, 8)), dict(flash=0.5, envk=0.5)),
                (dict(gain=2.6, band=0.5, d_nm=1700.0, crease=1.3, tilt=(-1, 2, 8)), dict(flash=0.3, envk=0.5)),
                (dict(gain=2.6, band=0.5, d_nm=1700.0, crease=1.3, tilt=(3, -4, 8)), dict(flash=0.5, envk=0.5)),
                (dict(gain=2.6, band=0.5, d_nm=1700.0, crease=1.3, tilt=(-5, -5, 8)), dict(flash=0.5, envk=0.5)),
                (dict(gain=2.6, band=0.5, d_nm=1700.0, crease=1.3, tilt=(4, 5, 8), rough=0.3), dict(flash=1.0, envk=0.5))]
    for k, (v, lv) in enumerate(variants):
        ls = lighting(**lv)
        ob = make(**v)
        render_npy(scene, 'tmp/foil_look_%02d' % k)
        bpy.data.objects.remove(ob)
        for l in ls:
            bpy.data.objects.remove(l)
else:
    make(gain=2.6, band=0.5, d_nm=1700.0, crease=1.3, tilt=(4, 5, 8), rough=0.3)
    lighting(flash=0.7, envk=0.5)
    scene.cycles.use_denoising = True
    render_npy(scene, 'foil-star')
    save_blend('foil-star')
