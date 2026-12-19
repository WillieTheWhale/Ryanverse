"""tapelib.py: Poly Haven's portable cassette player (CC0), loaded and, if asked, repainted silver."""
import bpy, os
import numpy as np
from blib import *

BLEND = os.path.join(REPO, 'assets', 'source', 'front', 'models', 'heavy', 'portable_cassette_player', 'portable_cassette_player_1k.blend')


def silver_paint(mat, value=1.6, keep=0.42, metal=0.8, rough_scale=0.6):
    """Turn the faded blue-grey plastic into silver paint: colours that are only faintly tinted lose their tint and
    are brightened, strong colours (the blue window frame, the red marks) stay."""
    nt = mat.node_tree
    b = NT(nt)
    p = next(n for n in nt.nodes if n.bl_idname == 'ShaderNodeBsdfPrincipled')
    link = p.inputs['Base Color'].links[0] if p.inputs['Base Color'].links else None
    if link is None:
        return
    src = link.from_socket
    sep = b.node('ShaderNodeSeparateColor', dict(mode='HSV'))
    b.link(src, sep.inputs[0])
    s, v = sep.outputs[1], sep.outputs[2]
    strong = b.node('ShaderNodeMapRange', dict(interpolation_type='SMOOTHSTEP'))
    b.set(strong, 'Value', s)
    strong.inputs['From Min'].default_value = keep - 0.12
    strong.inputs['From Max'].default_value = keep + 0.18
    k = strong.outputs[0]
    s2 = b.math('MULTIPLY', s, k)
    # brighten the plain paint, leave dark parts (rubber, the window) dark
    lift = b.math('MULTIPLY', v, b.math('ADD', 1.0, b.math('MULTIPLY', b.math('SUBTRACT', 1.0, k), value - 1.0)))
    v2 = b.math('MINIMUM', lift, 0.92)
    comb = b.node('ShaderNodeCombineColor', dict(mode='HSV'))
    b.link(sep.outputs[0], comb.inputs[0])
    b.link(s2, comb.inputs[1])
    b.link(v2, comb.inputs[2])
    tint = b.vmath('MULTIPLY', comb.outputs[0], (0.97, 0.985, 1.0))
    b.link(tint.outputs[0], p.inputs['Base Color'])
    # painted-silver sheen: a little metal where the paint is, as far as the model's own metal map allows
    mlink = p.inputs['Metallic'].links[0] if p.inputs['Metallic'].links else None
    paint = b.math('MULTIPLY', b.math('SUBTRACT', 1.0, k), b.math('GREATER_THAN', v, 0.22))
    if mlink is not None:
        m2 = b.math('MAXIMUM', mlink.from_socket, b.math('MULTIPLY', paint, metal))
    else:
        m2 = b.math('MULTIPLY', paint, metal)
    b.link(m2, p.inputs['Metallic'])
    rlink = p.inputs['Roughness'].links[0] if p.inputs['Roughness'].links else None
    if rlink is not None:
        b.link(b.math('MULTIPLY', rlink.from_socket, rough_scale), p.inputs['Roughness'])


# Lettering in the model's textures that reads as a maker's name is painted over, in every map, before anything is
# rendered. Rectangles are x0, y0, x1, y1 in texture pixels (top row first, for 1024 px maps).
# BAND: the name on the blue window frame. The frame runs on above and below the name, so each column of the rectangle
# is filled from the same column of the clean frame next to it (rows SAMPLE).
BAND = (731, 727, 751, 811)
SAMPLE = ((700, 724), (812, 819))
# PATCH: the name on the cassette, on plain dark plastic: filled with the middle colour of the pixels around it.
PATCH = [(171, 582, 223, 606), (119, 732, 163, 754)]


def paint_over_names():
    for img in bpy.data.images:
        if not img.name.startswith('portable_cassette_player') or img.size[0] == 0:
            continue
        w, h = img.size
        k = w / 1024.0
        buf = np.empty(w * h * 4, np.float32)
        img.pixels.foreach_get(buf)
        a = buf.reshape(h, w, 4)[::-1].copy()                  # top row first
        x0, y0, x1, y1 = [int(round(v * k)) for v in BAND]
        rows = np.concatenate([a[int(r0 * k):int(r1 * k), x0:x1] for r0, r1 in SAMPLE])
        a[y0:y1, x0:x1] = np.median(rows, 0)[None]
        for (x0, y0, x1, y1) in PATCH:
            x0, y0, x1, y1 = [int(round(v * k)) for v in (x0, y0, x1, y1)]
            g = max(2, int(3 * k))
            ring = np.concatenate([a[y0 - g:y0, x0:x1].reshape(-1, 4), a[y1:y1 + g, x0:x1].reshape(-1, 4),
                                   a[y0:y1, x0 - g:x0].reshape(-1, 4), a[y0:y1, x1:x1 + g].reshape(-1, 4)])
            a[y0:y1, x0:x1] = np.median(ring, 0)
        img.pixels.foreach_set(a[::-1].ravel())
        img.update()


def load(scene, silver=True, cassette=False, inside=True, **paint):
    """The player's parts. cassette=True keeps the tape; inside=True puts it in the player, behind the window."""
    obs = append_blend(BLEND, scene)
    paint_over_names()
    out = []
    lid = next(o for o in obs if o.name.endswith('_lid'))
    for o in obs:
        if 'casette' in o.name:
            if not cassette:
                bpy.data.objects.remove(o)
                continue
            for slot in o.material_slots:                      # the tape keeps its own colours when the player is repainted
                if slot.material is not None:
                    slot.material = slot.material.copy()
                    slot.material.name = 'tape_' + slot.material.name
            if inside:
                bpy.context.view_layer.update()
                c = lambda ob: sum((ob.matrix_world @ Vector(v) for v in ob.bound_box), Vector()) / 8
                d = c(lid) - c(o)
                o.location = o.location + Vector((d.x, d.y + 0.0075, d.z))
        out.append(o)
    if silver:
        for m in bpy.data.materials:
            if m.name.startswith('portable_cassette_player') and 'glass' not in m.name and m.node_tree:
                silver_paint(m, **paint)
    return out


def group(scene, obs, name='tape'):
    """Parent the parts to one empty at the middle of the player's body."""
    bpy.context.view_layer.update()
    body = next(o for o in obs if o.name == 'portable_cassette_player')
    cs = [body.matrix_world @ Vector(c) for c in body.bound_box]
    mid = sum(cs, Vector()) / 8
    e = bpy.data.objects.new(name, None)
    e.location = mid
    link(e, scene)
    bpy.context.view_layer.update()
    for o in obs:
        mw = o.matrix_world.copy()
        o.parent = e
        o.matrix_parent_inverse = e.matrix_world.inverted()
        o.matrix_world = mw
    e.location = (0, 0, 0)
    return e
