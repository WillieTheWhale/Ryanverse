# Blender stage: scatter random points over mesh surfaces and save raw samples.
#   $BLENDER -b model.blend --python scripts/blender/sample_surface.py -- OUT_DIR COUNT obj_name [obj_name ...]
# For each object writes OUT_DIR/<obj>.npz (pos float32 Nx3 in metres, Z up, object origin at its base;
# nrm int8 Nx3; uv float32 Nx2; mat uint8 N) and OUT_DIR/<obj>.json (material slot -> texture files).
# Texture lookup, alpha rejection, shading and packing happen later in scripts/points/pack.py.
import bpy, sys, os, json
import numpy as np
argv = sys.argv[sys.argv.index('--') + 1:]
out_dir, count, names = argv[0], int(argv[1]), argv[2:]
os.makedirs(out_dir, exist_ok=True)
rng = np.random.default_rng(7)
dg = bpy.context.evaluated_depsgraph_get()

def tex_files(mat):
    """Pick base colour and alpha image files of a material from its node tree."""
    d = {'name': mat.name if mat else None, 'diff': None, 'alpha': None}
    if not mat or not mat.use_nodes: return d
    cands = []
    for n in mat.node_tree.nodes:
        if n.type == 'TEX_IMAGE' and n.image:
            cands.append(((n.label or n.name).lower(), n.image.name.lower(), bpy.path.abspath(n.image.filepath)))
    key = mat.name.lower()
    diffs = [c for c in cands if 'base color' in c[0] or '_diff' in c[1] or 'col' in c[1]]
    own = [c for c in diffs if key in c[1]]            # texture named after the material wins
    if own: d['diff'] = own[0][2]
    elif diffs: d['diff'] = diffs[0][2]
    alphas = [c for c in cands if 'alpha' in c[0] or '_alpha' in c[1]]
    if alphas: d['alpha'] = alphas[0][2]
    return d

for name in names:
    ob = bpy.data.objects[name]
    ev = ob.evaluated_get(dg)
    me = ev.to_mesh()
    me.calc_loop_triangles()
    nt = len(me.loop_triangles)
    tv = np.empty(nt * 3, np.int32); me.loop_triangles.foreach_get('vertices', tv); tv = tv.reshape(-1, 3)
    tl = np.empty(nt * 3, np.int32); me.loop_triangles.foreach_get('loops', tl); tl = tl.reshape(-1, 3)
    tm = np.empty(nt, np.int32); me.loop_triangles.foreach_get('material_index', tm)
    ta = np.empty(nt, np.float32); me.loop_triangles.foreach_get('area', ta)
    tn = np.empty(nt * 3, np.float32); me.loop_triangles.foreach_get('normal', tn); tn = tn.reshape(-1, 3)
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    if me.uv_layers.active:
        uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    else:
        uv = np.zeros((len(me.loops), 2), np.float32)
    p = ta.astype(np.float64); p /= p.sum()
    idx = rng.choice(nt, size=count, p=p)
    r1 = np.sqrt(rng.random(count, dtype=np.float32)); r2 = rng.random(count, dtype=np.float32)
    w = np.stack([1 - r1, r1 * (1 - r2), r1 * r2], 1)
    pos = (co[tv[idx]] * w[:, :, None]).sum(1)
    uvs = (uv[tl[idx]] * w[:, :, None]).sum(1)
    # object scale/rotation (not location): keep the tree standing at the origin
    M = np.array(ob.matrix_world.to_3x3(), np.float32)
    pos = pos @ M.T
    nrm = tn[idx] @ np.linalg.inv(M)  # row-vector form of inverse-transpose
    nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-9)
    mats = [tex_files(s.material) for s in ob.material_slots]
    np.savez(os.path.join(out_dir, name + '.npz'), pos=pos.astype(np.float32), nrm=np.round(nrm * 127).astype(np.int8),
             uv=uvs.astype(np.float32), mat=tm[idx].astype(np.uint8))
    json.dump({'object': name, 'tris': int(nt), 'area': float(ta.sum()), 'materials': mats,
               'bbox_min': pos.min(0).tolist(), 'bbox_max': pos.max(0).tolist()}, open(os.path.join(out_dir, name + '.json'), 'w'), indent=1)
    print(f'SAMPLED {name}: tris={nt} area={ta.sum():.1f} m2 -> {count} samples', flush=True)
    ev.to_mesh_clear()
