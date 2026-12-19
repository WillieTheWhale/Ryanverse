"""render.py: turn a height-field .npz (made by hf.py) into a Cycles render.

    "$BLENDER" -b --python render.py -- <in.npz> <out_prefix> [--scale 2] [--samples 256]
                                         [--passes light,ring,emit] [--blend out.blend] [--cfg cfg.json]
                                         [--region x0,y0,x1,y1]

Writes <out_prefix>_light.npy, _ring.npy and _emit.npy: linear float16 RGBA, top row first,
`scale` render pixels per CSS pixel.
  light  the machine lit by the key light and the studio environment, every lamp switched off
  ring   the machine lit only by a ring of light around the zenith. post_lib.load_light adds it to
         `light` on the metal parts only (weighted by <out_prefix>_metal.npy, also written here): it is
         what makes flat brushed metal read as silver, and it must not reach the blue body
  emit   the lamps alone (with their bounce light), so lamp states are mixed without re-rendering

The camera is orthographic and looks straight down, so the image maps 1:1 onto the layout.
"""
import bpy, sys, json, time, math
import numpy as np
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
src, out_prefix = argv[0], argv[1]


def opt(name, default):
    if name in argv:
        return argv[argv.index(name) + 1]
    return default


SCALE = float(opt('--scale', 2))
SAMPLES = int(opt('--samples', 256))
PASSES = opt('--passes', 'light,ring,emit').split(',')
BLEND = opt('--blend', None)
REGION = opt('--region', None)

CFG = dict(
    unit=0.01,                 # Blender units per CSS px
    # One key light, as in the 1996 original: nearly everything you see is this sun.
    sun_elev=42.0,             # degrees above the panel
    sun_azim=-40.0,            # degrees: 0 = light comes from the top of the page, -90 = from the left
    sun_energy=3.6,
    sun_angle=3.0,             # softness of the cast shadows, degrees
    sun_color=(1.0, 0.99, 0.96),
    env_gain=1.0,
    filter_width=1.8,          # pixel filter in render px: > 1.5 gives the slightly soft look
    exposure=0.0,
    spec_tint=(0.80, 0.92, 1.0),   # dielectric highlights lean toward #68B8E8
    # What diffuse rays see: a flat deep-blue "ambient colour", as in a mid-90s renderer. It keeps the
    # shadows on the blue body navy instead of black and leaves metal alone.
    ambient=(0.035, 0.02, 0.11),
    # What glossy rays see: a dark room with a soft source at the top left, two thin strip lights
    # (they draw the bright lines along the rails) and a faint blue glow at the horizon.
    sky_zenith=(0.020, 0.022, 0.030),
    sky_horizon=(0.08, 0.16, 0.32),
    ground=(0.003, 0.003, 0.006),
    lobe=dict(elev=36, azim=-40, peak=1.2, sharp=9.0, rgb=(0.90, 0.96, 1.0)),
    # The `ring` pass: a ring of light around the zenith (angles in degrees from the zenith) with a dark
    # hole in the middle. The camera looks straight down, so anything flat mirrors the zenith: chrome
    # (a sharp reflection) sees only the hole and keeps its dark-and-bright contrast, while brushed and
    # satin metal (a wide reflection) reaches the ring and reads as silver instead of gunmetal.
    ring=dict(inner=9.0, outer=50.0, soft=6.0, rgb=(0.95, 0.98, 1.0)),
    boxes=[
        # elev, azim (same convention as the sun), half-width, half-height (gnomonic units), softness, rgb
        dict(elev=22, azim=0, w=1.50, h=0.060, soft=0.03, rgb=(4.0, 4.4, 5.0)),      # long strip along the top
        dict(elev=22, azim=-90, w=1.10, h=0.055, soft=0.03, rgb=(2.6, 2.9, 3.4)),    # strip on the left
        dict(elev=12, azim=140, w=1.00, h=0.10, soft=0.08, rgb=(0.12, 0.28, 0.70)),  # cool rim, bottom right
    ],
)
cfg_path = opt('--cfg', None)
if cfg_path:
    CFG.update(json.load(open(cfg_path)))

t0 = time.time()
data = np.load(src)
Z = data['z'].astype(np.float32)
A = data['A'].astype(np.float32)
w_css, h_css, ss = [float(v) for v in data['meta']]
GH, GW = Z.shape
U = CFG['unit']

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ------------------------------------------------------------------ mesh
co = np.empty((GH, GW, 3), np.float32)
co[..., 0] = (np.arange(GW, dtype=np.float32) / ss * U)[None, :]
co[..., 1] = (-np.arange(GH, dtype=np.float32) / ss * U)[:, None]
co[..., 2] = Z * U
mesh = bpy.data.meshes.new('machine')
nv, nf = GH * GW, (GH - 1) * (GW - 1)
mesh.vertices.add(nv)
mesh.loops.add(nf * 4)
mesh.polygons.add(nf)
mesh.vertices.foreach_set('co', co.ravel())
idx = np.arange(nv, dtype=np.int32).reshape(GH, GW)
quads = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1)
mesh.loops.foreach_set('vertex_index', quads.ravel())
mesh.polygons.foreach_set('loop_start', np.arange(nf, dtype=np.int32) * 4)
mesh.update()
del co, idx, quads


def add_attr(name, arr4):
    a = mesh.color_attributes.new(name, 'FLOAT_COLOR', 'POINT')
    a.data.foreach_set('color', np.ascontiguousarray(arr4, np.float32).ravel())


ones = np.ones((GH, GW, 1), np.float32)
add_attr('m_color', A[..., 0:4])                                           # base rgb, film alpha
add_attr('m_params', A[..., 4:8])                                           # metal, rough, coat, aniso
add_attr('m_emit', np.concatenate([A[..., 8:11], ones], -1))              # emission rgb
add_attr('m_misc', np.concatenate([A[..., 11:13], ones, ones], -1))       # tangent flag, specular level
obj = bpy.data.objects.new('machine', mesh)
scene.collection.objects.link(obj)
print('mesh', GW, 'x', GH, 'built in %.1fs' % (time.time() - t0))

# ------------------------------------------------------------------ material
m = bpy.data.materials.new('machine')
m.use_nodes = True
nt = m.node_tree
nt.nodes.clear()
N = nt.nodes.new
L = nt.links.new


def attr(name):
    n = N('ShaderNodeAttribute')
    n.attribute_name = name
    return n


# Attribute names must not be single letters: Cycles treats 'P' (and friends) as built-ins and the
# node then reads zeros on the GPU and crashes on the CPU.
aC, aP, aE, aT = attr('m_color'), attr('m_params'), attr('m_emit'), attr('m_misc')
sepP = N('ShaderNodeSeparateColor')
L(aP.outputs['Color'], sepP.inputs[0])
sepT = N('ShaderNodeSeparateColor')
L(aT.outputs['Color'], sepT.inputs[0])
bsdf = N('ShaderNodeBsdfPrincipled')
L(aC.outputs['Color'], bsdf.inputs['Base Color'])
L(sepP.outputs[0], bsdf.inputs['Metallic'])
L(sepP.outputs[1], bsdf.inputs['Roughness'])
L(sepP.outputs[2], bsdf.inputs['Coat Weight'])
L(aP.outputs['Alpha'], bsdf.inputs['Anisotropic'])
L(sepT.outputs[1], bsdf.inputs['Specular IOR Level'])
bsdf.inputs['Coat Roughness'].default_value = 0.06
bsdf.inputs['Specular Tint'].default_value = (*CFG['spec_tint'], 1.0)
# tangent: mix of world X and Y by the flag
comb = N('ShaderNodeCombineXYZ')
one_minus = N('ShaderNodeMath')
one_minus.operation = 'SUBTRACT'
one_minus.inputs[0].default_value = 1.0
L(sepT.outputs[0], one_minus.inputs[1])
L(one_minus.outputs[0], comb.inputs[0])
L(sepT.outputs[0], comb.inputs[1])
L(comb.outputs[0], bsdf.inputs['Tangent'])
emit_scale = N('ShaderNodeVectorMath')
emit_scale.operation = 'SCALE'
emit_scale.name = 'EMIT_SCALE'
L(aE.outputs['Color'], emit_scale.inputs[0])
emit_scale.inputs['Scale'].default_value = 1.0
L(emit_scale.outputs[0], bsdf.inputs['Emission Color'])
bsdf.inputs['Emission Strength'].default_value = 1.0
tr = N('ShaderNodeBsdfTransparent')
mix = N('ShaderNodeMixShader')
L(aC.outputs['Alpha'], mix.inputs[0])
L(tr.outputs[0], mix.inputs[1])
L(bsdf.outputs[0], mix.inputs[2])
out = N('ShaderNodeOutputMaterial')
L(mix.outputs[0], out.inputs['Surface'])
mesh.materials.append(m)

# ------------------------------------------------------------------ camera
cam = bpy.data.cameras.new('cam')
cam.type = 'ORTHO'
cam.clip_start, cam.clip_end = 0.1, 500.0
camo = bpy.data.objects.new('cam', cam)
scene.collection.objects.link(camo)
scene.camera = camo
RW, RH = int(round(w_css * SCALE)), int(round(h_css * SCALE))
cam.ortho_scale = max(w_css, h_css) * U
camo.location = (w_css * U / 2, -h_css * U / 2, 100.0)
scene.render.resolution_x, scene.render.resolution_y = RW, RH
scene.render.resolution_percentage = 100


def light_dir(elev, azim):
    """Unit vector pointing FROM the panel TOWARD the light. azim 0 = top of page, -90 = left."""
    e, a = math.radians(elev), math.radians(azim)
    return Vector((math.cos(e) * math.sin(a), math.cos(e) * math.cos(a), math.sin(e)))


# ------------------------------------------------------------------ key light
sun = bpy.data.lights.new('key', 'SUN')
sun.energy = CFG['sun_energy']
sun.angle = math.radians(CFG['sun_angle'])
sun.color = CFG['sun_color']
suno = bpy.data.objects.new('key', sun)
suno.rotation_euler = (-light_dir(CFG['sun_elev'], CFG['sun_azim'])).to_track_quat('-Z', 'Y').to_euler()
scene.collection.objects.link(suno)


# ------------------------------------------------------------------ studio environment
def make_env(width=1024, height=512, ring_only=False):
    v = (np.arange(height) + 0.5) / height
    u = (np.arange(width) + 0.5) / width
    uu, vv = np.meshgrid(u, v)
    phi = (vv - 0.5) * math.pi
    th = (uu - 0.5) * 2 * math.pi
    d = np.stack([-np.cos(phi) * np.cos(th), np.cos(phi) * np.sin(th), np.sin(phi)], -1)
    if ring_only:
        rg = CFG['ring']
        za = np.degrees(np.arccos(np.clip(d[..., 2], -1.0, 1.0)))
        sm = lambda x: (lambda t: t * t * (3 - 2 * t))(clamp(x))
        wr = sm((za - rg['inner']) / rg['soft'] + 0.5) * sm((rg['outer'] - za) / rg['soft'] + 0.5)
        return (wr[..., None] * np.array(rg['rgb'])[None, None, :]).astype(np.float32)
    up = clamp(d[..., 2:3])
    t = clamp(up / 0.42) ** 0.8          # horizon glow fades out by about 25 degrees of elevation
    img = np.array(CFG['sky_horizon'])[None, None, :] * (1 - t) + np.array(CFG['sky_zenith'])[None, None, :] * t
    below = d[..., 2:3] < 0
    g = np.array(CFG['ground'])[None, None, :]
    edge = clamp(-d[..., 2:3] / 0.03)
    img = np.where(below, img * (1 - edge) + g * edge, img)
    lb = CFG.get('lobe')
    if lb:
        k = np.array(light_dir(lb['elev'], lb['azim']))
        img = img + (lb['peak'] * np.exp(lb['sharp'] * (d @ k - 1.0)))[..., None] * np.array(lb['rgb'])[None, None, :] * (d[..., 2:3] > -0.05)
    for b in CFG['boxes']:
        c = np.array(light_dir(b['elev'], b['azim']))
        t1 = np.cross(np.array([0.0, 0.0, 1.0]), c)
        t1 /= np.linalg.norm(t1)
        t2 = np.cross(c, t1)
        dc = d @ c
        x1 = (d @ t1) / np.maximum(dc, 1e-4)
        x2 = (d @ t2) / np.maximum(dc, 1e-4)
        s = b['soft']
        wx = clamp((b['w'] - np.abs(x1)) / s + 0.5)
        wy = clamp((b['h'] - np.abs(x2)) / s + 0.5)
        wgt = (wx * wx * (3 - 2 * wx)) * (wy * wy * (3 - 2 * wy)) * (dc > 0)
        img = img + wgt[..., None] * np.array(b['rgb'])[None, None, :]
    return img.astype(np.float32)


def clamp(x):
    return np.clip(x, 0.0, 1.0)


env = make_env()
if opt('--envdump', None):
    np.save(opt('--envdump', None), env)
eh, ew = env.shape[:2]
eimg = bpy.data.images.new('studio_env', ew, eh, alpha=False, float_buffer=True)
rgba = np.concatenate([env, np.ones((eh, ew, 1), np.float32)], -1)
eimg.pixels.foreach_set(rgba.ravel())   # row 0 = bottom = nadir
eimg.pack()
rimg = None
if 'ring' in PASSES:
    renv = make_env(ring_only=True)
    rimg = bpy.data.images.new('ring_env', ew, eh, alpha=False, float_buffer=True)
    rimg.pixels.foreach_set(np.concatenate([renv, np.ones((eh, ew, 1), np.float32)], -1).ravel())
    rimg.pack()
world = bpy.data.worlds.new('studio')
scene.world = world
world.use_nodes = True
wn = world.node_tree
wn.nodes.clear()
wtex = wn.nodes.new('ShaderNodeTexEnvironment')
wtex.image = eimg
wbg = wn.nodes.new('ShaderNodeBackground')          # studio: seen by glossy rays
wbg.inputs['Strength'].default_value = CFG['env_gain']
wamb = wn.nodes.new('ShaderNodeBackground')         # ambient colour: seen by diffuse rays
wamb.inputs['Color'].default_value = (*CFG['ambient'], 1.0)
wamb.inputs['Strength'].default_value = CFG['env_gain']
wlp = wn.nodes.new('ShaderNodeLightPath')
wmix = wn.nodes.new('ShaderNodeMixShader')
wout = wn.nodes.new('ShaderNodeOutputWorld')
wn.links.new(wtex.outputs[0], wbg.inputs[0])
wn.links.new(wlp.outputs['Is Diffuse Ray'], wmix.inputs[0])
wn.links.new(wbg.outputs[0], wmix.inputs[1])
wn.links.new(wamb.outputs[0], wmix.inputs[2])
wn.links.new(wmix.outputs[0], wout.inputs[0])

# ------------------------------------------------------------------ cycles
scene.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'METAL'
prefs.get_devices()
for dv in prefs.devices:
    dv.use = dv.type != 'CPU'
cy = scene.cycles
cy.device = 'GPU'
cy.samples = SAMPLES
cy.use_adaptive_sampling = True
cy.adaptive_threshold = 0.01
cy.use_denoising = True
cy.max_bounces = 6
cy.glossy_bounces = 4
cy.diffuse_bounces = 3
cy.transparent_max_bounces = 8
cy.filter_width = CFG['filter_width']
cy.sample_clamp_indirect = 6.0
scene.render.film_transparent = True
scene.view_settings.view_transform = 'Standard'
scene.view_settings.exposure = CFG['exposure']
scene.render.image_settings.file_format = 'OPEN_EXR'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.image_settings.color_depth = '32'
scene.render.image_settings.exr_codec = 'ZIP'
if REGION:
    x0, y0, x1, y1 = [float(v) for v in REGION.split(',')]
    scene.render.use_border = True
    scene.render.use_crop_to_border = False
    scene.render.border_min_x, scene.render.border_max_x = x0 / w_css, x1 / w_css
    scene.render.border_min_y, scene.render.border_max_y = 1 - y1 / h_css, 1 - y0 / h_css


def render_pass(name):
    wtex.image = eimg
    if name == 'light':
        sun.energy = CFG['sun_energy']
        wbg.inputs['Strength'].default_value = CFG['env_gain']
        wamb.inputs['Strength'].default_value = CFG['env_gain']
        emit_scale.inputs['Scale'].default_value = 0.0
    elif name == 'ring':
        wtex.image = rimg
        sun.energy = 0.0
        wbg.inputs['Strength'].default_value = 1.0
        wamb.inputs['Strength'].default_value = 0.0
        emit_scale.inputs['Scale'].default_value = 0.0
    else:
        sun.energy = 0.0
        wbg.inputs['Strength'].default_value = 0.0
        wamb.inputs['Strength'].default_value = 0.0
        emit_scale.inputs['Scale'].default_value = 1.0
    path = out_prefix + '_' + name + '.exr'
    scene.render.filepath = path
    t = time.time()
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(path)
    buf = np.empty(RW * RH * 4, np.float32)
    img.pixels.foreach_get(buf)
    arr = buf.reshape(RH, RW, 4)[::-1]
    np.save(out_prefix + '_' + name + '.npy', arr.astype(np.float16))
    bpy.data.images.remove(img)
    import os
    os.remove(path)
    print('pass %s rendered in %.1fs' % (name, time.time() - t))


for p in PASSES:
    render_pass(p)
wtex.image = eimg

if 'ring' in PASSES:
    # Which pixels are metal: the mesh has a vertex at every corner of a render pixel (when --scale
    # equals the height field's samples per px), so a pixel's value is the mean of its four corners.
    mt = A[..., 4]
    mt = 0.25 * (mt[:-1, :-1] + mt[1:, :-1] + mt[:-1, 1:] + mt[1:, 1:])
    if mt.shape != (RH, RW):
        yi = np.minimum((np.arange(RH) + 0.5) * mt.shape[0] / RH, mt.shape[0] - 1).astype(int)
        xi = np.minimum((np.arange(RW) + 0.5) * mt.shape[1] / RW, mt.shape[1] - 1).astype(int)
        mt = mt[yi][:, xi]
    np.save(out_prefix + '_metal.npy', np.clip(mt, 0.0, 1.0).astype(np.float16))

if BLEND:
    sun.energy = CFG['sun_energy']
    wbg.inputs['Strength'].default_value = CFG['env_gain']
    wamb.inputs['Strength'].default_value = CFG['env_gain']
    emit_scale.inputs['Scale'].default_value = 1.0
    bpy.ops.wm.save_as_mainfile(filepath=BLEND, compress=True)
    print('saved', BLEND)
print('done in %.1fs' % (time.time() - t0))
