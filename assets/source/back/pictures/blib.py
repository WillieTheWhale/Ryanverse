"""blib.py: helpers shared by the picture scripts. Runs inside Blender 5.2 (bundled Python: numpy and openvdb, no scipy).

    sh run.sh <script>.py <arguments>      (which runs "$BLENDER" -b --factory-startup --disable-autoexec --python <script>.py -- <arguments>)

Every script renders to a linear float RGBA array (heavy/<name>.npy, premultiplied alpha, top row first);
finish.py (plain Python with PIL, numpy, scipy) turns those into the .webp and .jpg files the site ships.
"""
import bpy, sys, os, math, time
import numpy as np
from mathutils import Vector, Matrix, Euler

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
DL = os.path.join(HERE, '_dl')
HEAVY = os.path.join(HERE, 'heavy')
os.makedirs(HEAVY, exist_ok=True)


def argv():
    return sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []


def opt(name, default=None, cast=str):
    a = argv()
    if name in a:
        return cast(a[a.index(name) + 1])
    return default


def flag(name):
    return name in argv()


# ------------------------------------------------------------------ scene
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene


def cycles(scene, w, h, samples=128, transparent=True, denoise=False, bounces=8, filter_width=1.5,
           clamp_indirect=10.0, clamp_direct=0.0, cpu=False, adaptive=0.01, transparent_glass=False):
    scene.render.engine = 'CYCLES'
    cy = scene.cycles
    if not cpu:
        try:
            prefs = bpy.context.preferences.addons['cycles'].preferences
            prefs.compute_device_type = 'METAL'
            prefs.get_devices()
            for dv in prefs.devices:
                dv.use = dv.type != 'CPU'
            cy.device = 'GPU'
        except Exception as e:  # no GPU: Cycles falls back to the CPU
            print('GPU not available, using CPU:', e)
            cy.device = 'CPU'
    else:
        cy.device = 'CPU'
    cy.samples = samples
    cy.use_adaptive_sampling = adaptive > 0
    if adaptive > 0:
        cy.adaptive_threshold = adaptive
    cy.use_denoising = denoise
    cy.max_bounces = bounces
    cy.glossy_bounces = bounces
    cy.diffuse_bounces = min(bounces, 4)
    cy.transmission_bounces = bounces
    cy.transparent_max_bounces = 16
    cy.filter_width = filter_width
    cy.sample_clamp_indirect = clamp_indirect
    cy.sample_clamp_direct = clamp_direct
    cy.caustics_reflective = False
    cy.caustics_refractive = False
    cy.film_transparent_glass = transparent_glass
    scene.render.film_transparent = transparent
    scene.render.resolution_x = int(w)
    scene.render.resolution_y = int(h)
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'
    scene.render.image_settings.file_format = 'OPEN_EXR'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.color_depth = '32'
    scene.render.image_settings.exr_codec = 'ZIP'
    return cy


def render_npy(scene, name):
    """Render and save heavy/<name>.npy (float16 RGBA, linear, premultiplied, top row first)."""
    path = os.path.join(HEAVY, name + '.exr')
    scene.render.filepath = path
    t = time.time()
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(path)
    w, h = img.size
    buf = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(buf)
    arr = buf.reshape(h, w, 4)[::-1]
    out = os.path.join(HEAVY, name + '.npy')
    np.save(out, arr.astype(np.float16))
    bpy.data.images.remove(img)
    os.remove(path)
    print('RENDERED %s %dx%d in %.1fs' % (out, w, h, time.time() - t))
    return out


def save_blend(name):
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HEAVY, name + '.blend'), compress=True)


# ------------------------------------------------------------------ objects
def link(obj, scene=None):
    (scene or bpy.context.scene).collection.objects.link(obj)
    return obj


def mesh_object(name, verts, faces, smooth=True, scene=None):
    """verts (n,3); faces: list of index arrays (tris (m,3) and/or quads (m,4)), or a python list of tuples."""
    mesh = bpy.data.meshes.new(name)
    verts = np.ascontiguousarray(verts, np.float32)
    if isinstance(faces, np.ndarray):
        faces = [faces]
    if len(faces) and isinstance(faces[0], np.ndarray):
        faces = [f for f in faces if len(f)]
        nloops = sum(f.size for f in faces)
        npoly = sum(len(f) for f in faces)
        mesh.vertices.add(len(verts))
        mesh.loops.add(nloops)
        mesh.polygons.add(npoly)
        mesh.vertices.foreach_set('co', verts.ravel())
        mesh.loops.foreach_set('vertex_index', np.concatenate([f.ravel() for f in faces]).astype(np.int32))
        starts, s = [], 0
        for f in faces:
            k = f.shape[1]
            starts.append(s + np.arange(len(f), dtype=np.int32) * k)
            s += f.size
        mesh.polygons.foreach_set('loop_start', np.concatenate(starts))
        mesh.update(calc_edges=True)
    else:
        mesh.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
        mesh.update()
    if smooth:
        mesh.polygons.foreach_set('use_smooth', np.ones(len(mesh.polygons), bool))
    obj = bpy.data.objects.new(name, mesh)
    link(obj, scene)
    return obj


def set_normals(obj, normals):
    """Per-vertex custom normals (analytic normals keep mirror reflections free of mesh facets)."""
    n = np.asarray(normals, np.float32)
    n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    try:
        obj.data.normals_split_custom_set_from_vertices(n)
    except Exception:
        obj.data.normals_split_custom_set_from_vertices([tuple(v) for v in n])


def look_at(obj, target, roll=0.0):
    d = Vector(target) - obj.location
    q = d.to_track_quat('-Z', 'Y')
    obj.rotation_euler = (q.to_matrix().to_4x4() @ Matrix.Rotation(roll, 4, 'Z')).to_euler()


def camera(scene, loc, target, lens=85.0, sensor=36.0, ortho=None, roll=0.0, clip=(0.01, 1000.0)):
    cam = bpy.data.cameras.new('cam')
    cam.lens = lens
    cam.sensor_width = sensor
    cam.clip_start, cam.clip_end = clip
    if ortho:
        cam.type = 'ORTHO'
        cam.ortho_scale = ortho
    ob = bpy.data.objects.new('cam', cam)
    ob.location = loc
    link(ob, scene)
    look_at(ob, target, roll)
    scene.camera = ob
    return ob


def area_light(scene, loc, target, size, energy, color=(1, 1, 1), size_y=None, shape=None, name='light',
               spread=math.pi, camera_visible=False):
    L = bpy.data.lights.new(name, 'AREA')
    L.energy = energy
    L.color = color
    L.shape = shape or ('RECTANGLE' if size_y else 'SQUARE')
    L.size = size
    if size_y:
        L.size_y = size_y
    L.spread = spread
    ob = bpy.data.objects.new(name, L)
    ob.location = loc
    link(ob, scene)
    look_at(ob, target)
    ob.visible_camera = camera_visible
    return ob


def point_light(scene, loc, energy, radius=0.01, color=(1, 1, 1), name='point'):
    L = bpy.data.lights.new(name, 'POINT')
    L.energy = energy
    L.color = color
    L.shadow_soft_size = radius
    ob = bpy.data.objects.new(name, L)
    ob.location = loc
    link(ob, scene)
    return ob


def spot_light(scene, loc, target, energy, radius=0.01, angle=math.radians(70), blend=0.6, color=(1, 1, 1), name='spot'):
    L = bpy.data.lights.new(name, 'SPOT')
    L.energy = energy
    L.color = color
    L.shadow_soft_size = radius
    L.spot_size = angle
    L.spot_blend = blend
    ob = bpy.data.objects.new(name, L)
    ob.location = loc
    link(ob, scene)
    look_at(ob, target)
    return ob


# ------------------------------------------------------------------ materials
def material(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    return m, nt


class NT:
    """Small wrapper to build node trees tersely."""

    def __init__(self, nt):
        self.nt = nt

    def node(self, idname, _props=None, **inputs):
        n = self.nt.nodes.new(idname)
        for k, v in (_props or {}).items():
            setattr(n, k, v)
        for k, v in inputs.items():
            self.set(n, k, v)
        return n

    def set(self, n, key, v):
        sock = n.inputs[key] if not isinstance(key, bpy.types.NodeSocket) else key
        if isinstance(v, bpy.types.NodeSocket):
            self.nt.links.new(v, sock)
        elif isinstance(v, bpy.types.Node):
            self.nt.links.new(v.outputs[0], sock)
        else:
            if hasattr(sock, 'default_value'):
                try:
                    sock.default_value = v
                except Exception:
                    if isinstance(v, (tuple, list)) and len(v) == 3:
                        sock.default_value = (*v, 1.0)
                    else:
                        raise

    def link(self, a, b):
        if isinstance(a, bpy.types.Node):
            a = a.outputs[0]
        self.nt.links.new(a, b)

    def math(self, op, a, b=None, c=None, clamp=False):
        n = self.nt.nodes.new('ShaderNodeMath')
        n.operation = op
        n.use_clamp = clamp
        for i, v in enumerate((a, b, c)):
            if v is not None:
                self.set(n, n.inputs[i], v)
        return n.outputs[0]

    def smoothstep(self, x, e0, e1):
        n = self.nt.nodes.new('ShaderNodeMapRange')
        n.interpolation_type = 'SMOOTHSTEP'
        self.set(n, 'Value', x)
        n.inputs['From Min'].default_value = e0
        n.inputs['From Max'].default_value = e1
        return n.outputs[0]

    def vmath(self, op, a, b=None, scale=None):
        n = self.nt.nodes.new('ShaderNodeVectorMath')
        n.operation = op
        self.set(n, n.inputs[0], a)
        if b is not None:
            self.set(n, n.inputs[1], b)
        if scale is not None:
            self.set(n, n.inputs['Scale'], scale)
        return n

    def ramp(self, fac, stops, interp='LINEAR'):
        n = self.nt.nodes.new('ShaderNodeValToRGB')
        cr = n.color_ramp
        cr.interpolation = interp
        while len(cr.elements) > 1:
            cr.elements.remove(cr.elements[-1])
        cr.elements[0].position = stops[0][0]
        cr.elements[0].color = (*stops[0][1][:3], stops[0][1][3] if len(stops[0][1]) > 3 else 1.0)
        for p, c in stops[1:]:
            e = cr.elements.new(p)
            e.color = (*c[:3], c[3] if len(c) > 3 else 1.0)
        self.set(n, 'Fac', fac)
        return n

    def mix(self, fac, a, b, kind='RGBA', blend='MIX'):
        n = self.nt.nodes.new('ShaderNodeMix')
        n.data_type = kind
        if kind == 'RGBA':
            n.blend_type = blend
        idx = {'FLOAT': (2, 3), 'VECTOR': (4, 5), 'RGBA': (6, 7)}[kind]
        self.set(n, n.inputs[0], fac)
        self.set(n, n.inputs[idx[0]], a)
        self.set(n, n.inputs[idx[1]], b)
        return n.outputs[{'FLOAT': 0, 'VECTOR': 1, 'RGBA': 2}[kind]]

    def out(self, surface, displacement=None):
        o = self.nt.nodes.new('ShaderNodeOutputMaterial')
        self.link(surface, o.inputs['Surface'])
        if displacement is not None:
            self.link(displacement, o.inputs['Displacement'])
        return o


def principled(name, **inputs):
    """A material that is one Principled BSDF. Keys are socket names with spaces replaced by underscores."""
    m, nt = material(name)
    b = NT(nt)
    p = b.node('ShaderNodeBsdfPrincipled')
    for k, v in inputs.items():
        b.set(p, k.replace('_', ' '), v)
    b.out(p)
    return m


def image(path, colorspace=None):
    img = bpy.data.images.load(path, check_existing=True)
    if colorspace:
        img.colorspace_settings.name = colorspace
    return img


def srgb(hexstr):
    """'#rrggbb' -> linear rgb tuple."""
    h = hexstr.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)


# ------------------------------------------------------------------ world
def blurred_image(exr, sigma_px):
    """Load an environment map and blur it (wrapping around horizontally). Studio maps are full of fine grids
    (softbox honeycombs, acoustic foam) that turn into moire in a curved mirror; a blur of a degree or so removes them."""
    key = 'blur%g_' % sigma_px + os.path.basename(exr)
    if key in bpy.data.images:
        return bpy.data.images[key]
    src = bpy.data.images.load(exr, check_existing=True)
    w, h = src.size
    buf = np.empty(w * h * 4, np.float32)
    src.pixels.foreach_get(buf)
    a = buf.reshape(h, w, 4)
    r = int(math.ceil(sigma_px * 3.5))
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma_px) ** 2)
    k /= k.sum()
    out = np.empty_like(a)
    for c in range(3):
        ch = np.concatenate([a[:, -r:, c], a[:, :, c], a[:, :r, c]], 1)          # wrap in longitude
        ch = np.pad(ch, ((r, r), (0, 0)), mode='edge')
        acc = np.zeros((h + 2 * r, w), np.float32)
        for i, kv in enumerate(k):
            acc += kv * ch[:, i:i + w]
        acc2 = np.zeros((h, w), np.float32)
        for i, kv in enumerate(k):
            acc2 += kv * acc[i:i + h, :]
        out[:, :, c] = acc2
    out[:, :, 3] = 1.0
    img = bpy.data.images.new(key, w, h, alpha=False, float_buffer=True)
    img.pixels.foreach_set(out.ravel())
    img.pack()
    return img


def world_env(scene, exr, strength=1.0, rot_z=0.0, rot_x=0.0, rot_y=0.0, saturation=1.0, tint=(1, 1, 1),
              diffuse_strength=None, camera_color=None, contrast=1.0, pivot=0.5, blur=0.0, name='env', through_color=None):
    """Environment map as the world. `contrast` > 1 steepens it around `pivot` (deeper darks, hotter lights);
    `blur` is a Gaussian sigma in map pixels. `through_color`: what is seen through clear things instead of the map
    (black for a cut-out that will sit on a black page)."""
    world = bpy.data.worlds.new(name)
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    b = NT(nt)
    tc = b.node('ShaderNodeTexCoord')
    mp = b.node('ShaderNodeMapping')
    mp.inputs['Rotation'].default_value = (rot_x, rot_y, rot_z)
    b.link(tc.outputs['Generated'], mp.inputs['Vector'])
    tex = b.node('ShaderNodeTexEnvironment')
    tex.image = blurred_image(exr, blur) if blur > 0 else image(exr)
    b.link(mp.outputs[0], tex.inputs['Vector'])
    col = tex.outputs['Color']
    if saturation != 1.0:
        hsv = b.node('ShaderNodeHueSaturation', Saturation=saturation, Color=col)
        col = hsv.outputs[0]
    if contrast != 1.0:
        # per-channel power curve around the pivot: c' = pivot * (c / pivot) ** contrast
        d = b.vmath('DIVIDE', col, (pivot, pivot, pivot))
        pw = b.vmath('POWER', d, (contrast, contrast, contrast))
        col = b.vmath('MULTIPLY', pw, (pivot, pivot, pivot)).outputs[0]
    if tuple(tint) != (1, 1, 1):
        col = b.vmath('MULTIPLY', col, tuple(tint)).outputs[0]
    bg = b.node('ShaderNodeBackground', Color=col, Strength=strength)
    surf = bg.outputs[0]
    lp = None
    if diffuse_strength is not None:
        lp = b.node('ShaderNodeLightPath')
        bg2 = b.node('ShaderNodeBackground', Color=col, Strength=diffuse_strength)
        mx = b.node('ShaderNodeMixShader')
        b.link(lp.outputs['Is Diffuse Ray'], mx.inputs[0])
        b.link(surf, mx.inputs[1])
        b.link(bg2.outputs[0], mx.inputs[2])
        surf = mx.outputs[0]
    if camera_color is not None:
        lp = lp or b.node('ShaderNodeLightPath')
        bg3 = b.node('ShaderNodeBackground', Color=(*camera_color, 1.0), Strength=1.0)
        mx = b.node('ShaderNodeMixShader')
        b.link(lp.outputs['Is Camera Ray'], mx.inputs[0])
        b.link(surf, mx.inputs[1])
        b.link(bg3.outputs[0], mx.inputs[2])
        surf = mx.outputs[0]
    if through_color is not None:
        lp = lp or b.node('ShaderNodeLightPath')
        bg4 = b.node('ShaderNodeBackground', Color=(*through_color, 1.0), Strength=1.0)
        mx = b.node('ShaderNodeMixShader')
        b.link(lp.outputs['Is Transmission Ray'], mx.inputs[0])
        b.link(surf, mx.inputs[1])
        b.link(bg4.outputs[0], mx.inputs[2])
        surf = mx.outputs[0]
    o = b.node('ShaderNodeOutputWorld')
    b.link(surf, o.inputs['Surface'])
    return world


def world_color(scene, color=(0, 0, 0), strength=1.0):
    world = bpy.data.worlds.new('flat')
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    b = NT(nt)
    bg = b.node('ShaderNodeBackground', Color=(*color, 1.0), Strength=strength)
    o = b.node('ShaderNodeOutputWorld')
    b.link(bg.outputs[0], o.inputs['Surface'])
    return world


# ------------------------------------------------------------------ distance fields -> meshes
def sd_polygon(P, X, Y):
    """Exact signed distance to a closed polygon P (n,2): negative inside."""
    d = np.full(X.shape, np.inf, np.float64)
    inside = np.zeros(X.shape, bool)
    n = len(P)
    for i in range(n):
        a, b = P[i], P[(i + 1) % n]
        ex, ey = b[0] - a[0], b[1] - a[1]
        wx, wy = X - a[0], Y - a[1]
        t = np.clip((wx * ex + wy * ey) / (ex * ex + ey * ey), 0.0, 1.0)
        dx, dy = wx - ex * t, wy - ey * t
        d = np.minimum(d, dx * dx + dy * dy)
        cross = ex * wy - ey * wx
        c1 = (a[1] <= Y) & (b[1] > Y) & (cross > 0)
        c2 = (a[1] > Y) & (b[1] <= Y) & (cross < 0)
        inside ^= (c1 | c2)
    return np.where(inside, -1.0, 1.0) * np.sqrt(d)


def gauss2(a, sigma_px):
    """Gaussian blur of a 2D array (reflect padding), numpy only."""
    if sigma_px <= 0:
        return a
    r = int(math.ceil(sigma_px * 3.5))
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma_px) ** 2)
    k /= k.sum()
    p = np.pad(a, r, mode='edge')
    p = np.apply_along_axis(lambda v: np.convolve(v, k, mode='valid'), 0, p)
    p = np.apply_along_axis(lambda v: np.convolve(v, k, mode='valid'), 1, p)
    return p


def smin(a, b, k):
    """Smooth minimum (polynomial): blends two distance fields over a width k."""
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0.0, 1.0)
    return b * (1 - h) + a * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def trilinear(F, P):
    """Sample a 3D array F at fractional index positions P (n,3)."""
    nx, ny, nz = F.shape
    x = np.clip(P[:, 0], 0, nx - 1.001)
    y = np.clip(P[:, 1], 0, ny - 1.001)
    z = np.clip(P[:, 2], 0, nz - 1.001)
    i, j, k = x.astype(np.int64), y.astype(np.int64), z.astype(np.int64)
    fx, fy, fz = x - i, y - j, z - k
    out = 0.0
    for di in (0, 1):
        wx = fx if di else 1 - fx
        for dj in (0, 1):
            wy = fy if dj else 1 - fy
            for dk in (0, 1):
                wz = fz if dk else 1 - fz
                out = out + F[i + di, j + dj, k + dk] * (wx * wy * wz)
    return out


def tricubic(F, P):
    """Cubic B-spline sample of a 3D array F at fractional index positions P (n,3): value and gradient (per index).
    The spline is twice differentiable, so the gradient is smooth across voxel borders: mirror reflections computed
    from it show no grid pattern."""
    n = len(P)
    val = np.zeros(n)
    grad = np.zeros((n, 3))
    idx, w, dw = [], [], []
    for a in range(3):
        x = np.clip(P[:, a], 1.0, F.shape[a] - 3.001)
        i = np.floor(x).astype(np.int64)
        t = x - i
        idx.append(i)
        w.append(((1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t ** 2 + 4) / 6, (-3 * t ** 3 + 3 * t ** 2 + 3 * t + 1) / 6, t ** 3 / 6))
        dw.append((-(1 - t) ** 2 / 2, (3 * t ** 2 - 4 * t) / 2, (-3 * t ** 2 + 2 * t + 1) / 2, t ** 2 / 2))
    for a in range(4):
        ia = idx[0] + a - 1
        for b_ in range(4):
            ib = idx[1] + b_ - 1
            for c in range(4):
                f = F[ia, ib, idx[2] + c - 1]
                val += f * (w[0][a] * w[1][b_] * w[2][c])
                grad[:, 0] += f * (dw[0][a] * w[1][b_] * w[2][c])
                grad[:, 1] += f * (w[0][a] * dw[1][b_] * w[2][c])
                grad[:, 2] += f * (w[0][a] * w[1][b_] * dw[2][c])
    return val, grad


def field_mesh(F, origin, voxel, name='field', iso=0.0, refine=3, scene=None):
    """Polygonise the zero set of a 3D array F[x, y, z] (negative inside) with OpenVDB, pull the vertices onto the
    spline-smoothed surface and give them that surface's own gradient as normals. Returns the object."""
    import openvdb as vdb
    t = time.time()
    F = np.ascontiguousarray(F, np.float32)
    g = vdb.FloatGrid(float(F.max()))
    g.copyFromArray(F, ijk=(0, 0, 0), tolerance=0.0)
    pts, tris, quads = g.convertToPolygons(isovalue=iso, adaptivity=0.0)
    pts = np.asarray(pts, np.float64)
    for _ in range(refine):
        f, gr = tricubic(F, pts)
        pts = pts - ((f - iso) / np.maximum((gr * gr).sum(1), 1e-12))[:, None] * gr
    f, gr = tricubic(F, pts)
    verts = np.asarray(origin, np.float64)[None, :] + pts * voxel
    faces = []
    if len(quads):
        faces.append(np.asarray(quads, np.int32))
    if len(tris):
        faces.append(np.asarray(tris, np.int32))
    # wind every face so that it looks along the gradient (outward)
    for n, fc in enumerate(faces):
        k = fc[:2000]
        fn = np.cross(pts[k[:, 1]] - pts[k[:, 0]], pts[k[:, 2]] - pts[k[:, 0]])
        if ((fn * gr[k[:, 0]]).sum(1)).mean() < 0:
            faces[n] = fc[:, ::-1].copy()
    ob = mesh_object(name, verts, faces, smooth=True, scene=scene)
    set_normals(ob, gr)
    print('field_mesh %s: %d verts, %d faces, %.1fs' % (name, len(verts), sum(len(f) for f in faces), time.time() - t))
    return ob


def append_blend(path, scene=None):
    """Bring every object of a downloaded .blend into the scene (nothing in the file is executed)."""
    with bpy.data.libraries.load(path, link=False) as (src, dst):
        dst.objects = list(src.objects)
    obs = [o for o in dst.objects if o is not None]
    for o in obs:
        link(o, scene)
    return obs


# ------------------------------------------------------------------ studio cards and smooth noise
def card(scene, loc, target, sx, sy, strength, color=(1, 1, 1), name='card', camera=False, round_=False):
    """A flat light-emitting card that only reflections (and the lighting) see: the softboxes of a product shot."""
    if round_:
        n = 48
        a = np.linspace(0, 2 * np.pi, n, endpoint=False)
        verts = np.concatenate([[[0, 0, 0]], np.stack([np.cos(a) * sx / 2, np.sin(a) * sy / 2, a * 0], 1)])
        faces = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]
    else:
        verts = np.array([[-sx / 2, -sy / 2, 0], [sx / 2, -sy / 2, 0], [sx / 2, sy / 2, 0], [-sx / 2, sy / 2, 0]])
        faces = [(0, 1, 2, 3)]
    ob = mesh_object(name, verts, faces, smooth=False, scene=scene)
    m, nt = material(name)
    b = NT(nt)
    e = b.node('ShaderNodeEmission', Color=(*color, 1.0), Strength=strength)
    b.out(e)
    ob.data.materials.append(m)
    ob.location = loc
    look_at(ob, target)
    ob.visible_camera = camera
    ob.visible_shadow = False
    return ob


def wobble(X, Y, seed=1, n=6, fmin=0.6, fmax=1.8):
    """Smooth low-frequency noise in -1..1: a few random sine waves. Gives a liquid, hand-poured unevenness."""
    rng = np.random.default_rng(seed)
    out = np.zeros_like(X, dtype=np.float64)
    for _ in range(n):
        a = rng.uniform(0, 2 * np.pi)
        f = rng.uniform(fmin, fmax) * 2 * np.pi
        out += np.sin(f * (X * np.cos(a) + Y * np.sin(a)) + rng.uniform(0, 2 * np.pi))
    return out / n * 1.8


def puff_field(s, hh, p, az, R=None):
    """Inflate a flat shape. s[x, y] is the distance inside its outline (blurred to taste), hh[x, y] the half
    thickness the shape would reach at its deepest point, p the roundness of the cross-section (2 = circle).
    Returns F[x, y, z] (negative inside, roughly a distance) for the heights in `az`."""
    R = float(s.max()) if R is None else R
    q = np.clip(R - s, 0.0, None) / R
    hh = np.broadcast_to(np.asarray(hh, np.float64), s.shape)
    return (((q[:, :, None] ** p + (np.abs(az)[None, None, :] / hh[:, :, None]) ** p) ** (1.0 / p)) - 1.0) * R


def sd_capsule(X, Y, Z, a, b, ra, rb=None):
    """Distance to a capsule from point a to point b whose radius goes from ra to rb."""
    rb = ra if rb is None else rb
    ax, ay, az_ = a
    bx, by, bz = b
    ex, ey, ez = bx - ax, by - ay, bz - az_
    wx, wy, wz = X - ax, Y - ay, Z - az_
    t = np.clip((wx * ex + wy * ey + wz * ez) / (ex * ex + ey * ey + ez * ez), 0.0, 1.0)
    d = np.sqrt((wx - ex * t) ** 2 + (wy - ey * t) ** 2 + (wz - ez * t) ** 2)
    return d - (ra + (rb - ra) * t)
