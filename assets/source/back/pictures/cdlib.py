"""cdlib.py: a compact disc (mesh and material) used by the cd sticker and by the photographs.

The disc is 2 units across (1 unit = 60 mm), centred on the origin, lying in the XY plane, playing side up (+Z).
The rainbow is worked out per point from where the lights and the camera are: the tracks of a disc act as a grating,
so light of wavelength lambda leaves along the radius where  (L + V) . r = m * lambda / 1.6 um  and  (L + V) . t = 0
(L, V: unit vectors to the light and to the eye; r, t: along the radius and along the track; m: the order).
"""
import bpy, math
import numpy as np
from blib import *

R_HOLE, R_CLEAR, R_DATA0, R_DATA1, R_METAL1 = 0.125, 0.335, 0.385, 0.965, 0.978
THICK = 0.020


def disc_mesh(name='cd', seg=256, scene=None):
    rings = [R_HOLE, 0.135, 0.27, 0.285, 0.30, R_CLEAR, R_DATA0, 0.70, R_DATA1, R_METAL1, 0.994, 1.0]
    a = np.linspace(0, 2 * np.pi, seg, endpoint=False)
    ca, sa = np.cos(a), np.sin(a)
    verts, faces = [], []
    nr = len(rings)
    for zsign in (1, -1):
        for r in rings:
            z = THICK / 2 * zsign
            if r in (R_HOLE, 1.0):
                z *= 0.72                          # a small chamfer at the rims
            verts.append(np.stack([r * ca, r * sa, np.full(seg, z)], 1))
    V = np.concatenate(verts)
    def vid(side, ring, k):
        return (side * nr + ring) * seg + (k % seg)
    for side in (0, 1):
        for ring in range(nr - 1):
            for k in range(seg):
                q = (vid(side, ring, k), vid(side, ring + 1, k), vid(side, ring + 1, k + 1), vid(side, ring, k + 1))
                faces.append(q if side == 0 else q[::-1])
    for k in range(seg):                           # outer and inner walls
        faces.append((vid(0, nr - 1, k), vid(1, nr - 1, k), vid(1, nr - 1, k + 1), vid(0, nr - 1, k + 1)))
        faces.append((vid(0, 0, k), vid(0, 0, k + 1), vid(1, 0, k + 1), vid(1, 0, k)))
    ob = mesh_object(name, V, np.array(faces, np.int32), smooth=False, scene=scene)
    return ob


def disc_material(lights, name='cd', tint=(0.80, 0.83, 0.97), gain=1.0, sigma=0.22, wash=0.10, d_nm=1600.0,
                  label=None, rainbow='emission', orders=4):
    """lights: list of (world position, intensity). The rainbow is added on the data area: as light of its own
    (rainbow='emission': the brightness is set by `gain`), or, where real lamps stand at those positions, as a
    coloured matt layer that they light (rainbow='diffuse': it then dims with distance and falls in shadow).
    orders: how many orders of the grating to add up; a lamp right beside the lens needs the high ones (5 to 7)."""
    m, nt = material(name)
    b = NT(nt)
    geo = b.node('ShaderNodeNewGeometry')
    tc = b.node('ShaderNodeTexCoord')
    sep = b.node('ShaderNodeSeparateXYZ')
    b.link(tc.outputs['Object'], sep.inputs[0])
    flat = b.node('ShaderNodeCombineXYZ', X=sep.outputs['X'], Y=sep.outputs['Y'], Z=0.0)
    r = b.vmath('LENGTH', flat).outputs['Value']
    rad_o = b.vmath('NORMALIZE', flat)
    vt = b.node('ShaderNodeVectorTransform', dict(vector_type='VECTOR', convert_from='OBJECT', convert_to='WORLD'))
    b.link(rad_o.outputs[0], vt.inputs[0])
    rhat = b.vmath('NORMALIZE', vt)
    that = b.vmath('NORMALIZE', b.vmath('CROSS_PRODUCT', geo.outputs['Normal'], rhat))

    def between(lo, hi):
        return b.math('MULTIPLY', b.math('GREATER_THAN', r, lo), b.math('LESS_THAN', r, hi))

    is_metal = between(R_CLEAR, R_METAL1)
    is_data = between(R_DATA0, R_DATA1)
    is_top = b.math('GREATER_THAN', sep.outputs['Z'], 0.0)

    # the rainbow
    total = None
    for (pos, inten) in lights:
        Ld = b.vmath('NORMALIZE', b.vmath('SUBTRACT', tuple(pos), geo.outputs['Position']))
        h = b.vmath('ADD', Ld, geo.outputs['Incoming'])
        a = b.math('ABSOLUTE', b.vmath('DOT_PRODUCT', h, rhat).outputs['Value'])
        bb = b.vmath('DOT_PRODUCT', h, that).outputs['Value']
        b2 = b.math('MULTIPLY', bb, bb)
        spoke = b.math('EXPONENT', b.math('MULTIPLY', b2, -1.0 / (sigma * sigma)))
        if wash:
            spoke = b.math('ADD', spoke, b.math('MULTIPLY', b.math('EXPONENT', b.math('MULTIPLY', b2, -1.0 / (0.9 * 0.9))), wash))
        col = None
        for order, w in ((1, 1.0), (2, 0.75), (3, 0.5), (4, 0.32), (5, 0.26), (6, 0.21), (7, 0.17))[:orders]:
            wl = b.node('ShaderNodeWavelength', Wavelength=b.math('MULTIPLY', a, d_nm / order))
            c = b.vmath('SCALE', wl.outputs[0], scale=w)
            col = c if col is None else b.vmath('ADD', col, c)
        facing = b.math('MAXIMUM', b.vmath('DOT_PRODUCT', Ld, geo.outputs['Normal']).outputs['Value'], 0.0)
        c = b.vmath('SCALE', col, scale=b.math('MULTIPLY', b.math('MULTIPLY', spoke, facing), inten * gain))
        total = c if total is None else b.vmath('ADD', total, c)
    if rainbow == 'diffuse':
        rainbow = b.node('ShaderNodeBsdfDiffuse', Color=b.vmath('SCALE', total, scale=b.math('MULTIPLY', is_data, is_top)).outputs[0])
    else:
        rainbow = b.node('ShaderNodeEmission', Color=total.outputs[0], Strength=b.math('MULTIPLY', is_data, is_top))

    # data area: the tracks make the plain reflection streak along the radius as well
    tang = b.node('ShaderNodeTangent', dict(direction_type='RADIAL', axis='Z'))
    data = b.node('ShaderNodeBsdfPrincipled', **{'Base Color': (*tint, 1.0), 'Metallic': 1.0, 'Roughness': 0.30,
                                                    'Anisotropic': 0.85, 'Anisotropic Rotation': 0.25,
                                                    'Coat Weight': 1.0, 'Coat Roughness': 0.015, 'Coat IOR': 1.55})
    b.link(tang.outputs[0], data.inputs['Tangent'])
    data_s = b.node('ShaderNodeAddShader')
    b.link(data.outputs[0], data_s.inputs[0])
    b.link(rainbow.outputs[0], data_s.inputs[1])
    mirror = b.node('ShaderNodeBsdfPrincipled', **{'Base Color': (0.92, 0.93, 0.96, 1.0), 'Metallic': 1.0, 'Roughness': 0.28,
                                                      'Coat Weight': 1.0, 'Coat Roughness': 0.015, 'Coat IOR': 1.55})
    metal = b.node('ShaderNodeMixShader')
    b.link(is_data, metal.inputs[0])
    b.link(mirror.outputs[0], metal.inputs[1])
    b.link(data_s.outputs[0], metal.inputs[2])
    # clear plastic of the hub and the rim; the stacking ring is a ridge in it
    ridge = b.math('MULTIPLY', b.math('MAXIMUM', b.math('SUBTRACT', 1.0, b.math('ABSOLUTE', b.math('DIVIDE', b.math('SUBTRACT', r, 0.285), 0.012))), 0.0), 1.0)
    bump = b.node('ShaderNodeBump', Strength=1.0, Distance=0.02, Height=ridge)
    clear = b.node('ShaderNodeBsdfGlass', Color=(0.93, 0.96, 0.97, 1.0), Roughness=0.02, IOR=1.55)
    b.link(bump.outputs[0], clear.inputs['Normal'])
    frost = b.node('ShaderNodeBsdfPrincipled', **{'Base Color': (0.80, 0.84, 0.86, 1.0), 'Roughness': 0.25})
    clear2 = b.node('ShaderNodeMixShader', Fac=0.18)
    b.link(clear.outputs[0], clear2.inputs[1])
    b.link(frost.outputs[0], clear2.inputs[2])
    out = b.node('ShaderNodeMixShader')
    b.link(is_metal, out.inputs[0])
    b.link(clear2.outputs[0], out.inputs[1])
    b.link(metal.outputs[0], out.inputs[2])
    b.out(out.outputs[0])
    return m
