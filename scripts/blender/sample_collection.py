# Blender stage: scatter random points over every mesh of one collection, as one object, and save raw samples.
#   $BLENDER -b model.blend --python scripts/blender/sample_collection.py -- OUT_DIR COUNT OUT_NAME collection_or_object [more ...]
#   Used for: pole_preset_01 (preset_01 of modular_electricity_poles), tape_player (ob:portable_cassette_player ob:portable_cassette_player_lid)
# Same output as sample_surface.py (pos in metres, Z up, world placement kept but moved so the base centre is the origin).
import bpy, sys, os, json
import numpy as np
argv = sys.argv[sys.argv.index('--') + 1:]
out_dir, count, out_name, names = argv[0], int(argv[1]), argv[2], argv[3:]
os.makedirs(out_dir, exist_ok=True)
rng = np.random.default_rng(7)
dg = bpy.context.evaluated_depsgraph_get()

def tex_files(mat):
    d = {'name': mat.name if mat else None, 'diff': None, 'alpha': None}
    if not mat or not mat.use_nodes: return d
    cands = []
    for n in mat.node_tree.nodes:
        if n.type == 'TEX_IMAGE' and n.image:
            cands.append(((n.label or n.name).lower(), n.image.name.lower(), bpy.path.abspath(n.image.filepath)))
    key = mat.name.lower()
    diffs = [c for c in cands if 'base color' in c[0] or '_diff' in c[1] or 'col' in c[1]]
    own = [c for c in diffs if key in c[1]]
    if own: d['diff'] = own[0][2]
    elif diffs: d['diff'] = diffs[0][2]
    alphas = [c for c in cands if 'alpha' in c[0] or '_alpha' in c[1]]
    if alphas: d['alpha'] = alphas[0][2]
    return d

obs = []
for n in names:                                    # 'ob:name' picks one object where a collection has the same name
    if n.startswith('ob:') and n[3:] in bpy.data.objects: obs.append(bpy.data.objects[n[3:]])
    elif n in bpy.data.collections: obs += [o for o in bpy.data.collections[n].all_objects if o.type == 'MESH']
    elif n in bpy.data.objects: obs.append(bpy.data.objects[n])
    else: print('NOT FOUND', n)
mats, mat_ix = [], {}
P, N, U, Mi, A = [], [], [], [], []
for ob in obs:
    ev = ob.evaluated_get(dg); me = ev.to_mesh(); me.calc_loop_triangles()
    nt = len(me.loop_triangles)
    if nt == 0: ev.to_mesh_clear(); continue
    tv = np.empty(nt * 3, np.int32); me.loop_triangles.foreach_get('vertices', tv); tv = tv.reshape(-1, 3)
    tl = np.empty(nt * 3, np.int32); me.loop_triangles.foreach_get('loops', tl); tl = tl.reshape(-1, 3)
    tm = np.empty(nt, np.int32); me.loop_triangles.foreach_get('material_index', tm)
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    M = np.array(ob.matrix_world, np.float64)
    co = co @ M[:3, :3].T + M[:3, 3]
    if me.uv_layers.active:
        uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    else: uv = np.zeros((len(me.loops), 2), np.float32)
    tri = co[tv]; cr = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); ar = np.linalg.norm(cr, axis=1) / 2
    nr = cr / np.maximum(np.linalg.norm(cr, axis=1, keepdims=True), 1e-12)
    slot = []
    for s in ob.material_slots:
        k = s.material.name if s.material else None
        if k not in mat_ix: mat_ix[k] = len(mats); mats.append(tex_files(s.material))
        slot.append(mat_ix[k])
    if not slot:
        if None not in mat_ix: mat_ix[None] = len(mats); mats.append(tex_files(None))
        slot = [mat_ix[None]]
    P.append(tri); N.append(nr); U.append(uv[tl]); Mi.append(np.array(slot)[np.clip(tm, 0, len(slot) - 1)]); A.append(ar)
    ev.to_mesh_clear()
tri = np.concatenate(P); nr = np.concatenate(N); uvt = np.concatenate(U); mi = np.concatenate(Mi); ar = np.concatenate(A)
p = ar / ar.sum(); idx = rng.choice(len(ar), size=count, p=p)
r1 = np.sqrt(rng.random(count)); r2 = rng.random(count)
w = np.stack([1 - r1, r1 * (1 - r2), r1 * r2], 1)
pos = (tri[idx] * w[:, :, None]).sum(1); uvs = (uvt[idx] * w[:, :, None]).sum(1)
base = np.array([(pos[:, 0].min() + pos[:, 0].max()) / 2, (pos[:, 1].min() + pos[:, 1].max()) / 2, pos[:, 2].min()])
low = pos[pos[:, 2] < pos[:, 2].min() + 0.25 * (pos[:, 2].max() - pos[:, 2].min())]      # centre on the foot, not on what sticks out higher up
base[:2] = (low[:, :2].min(0) + low[:, :2].max(0)) / 2
pos = pos - base
np.savez(os.path.join(out_dir, out_name + '.npz'), pos=pos.astype(np.float32), nrm=np.round(nr[idx] * 127).astype(np.int8), uv=uvs.astype(np.float32), mat=mi[idx].astype(np.uint8))
json.dump({'object': out_name, 'tris': int(len(ar)), 'area': float(ar.sum()), 'materials': mats, 'bbox_min': pos.min(0).tolist(), 'bbox_max': pos.max(0).tolist()},
          open(os.path.join(out_dir, out_name + '.json'), 'w'), indent=1)
print(f'SAMPLED {out_name}: objects={len(obs)} tris={len(ar)} area={ar.sum():.3f} m2 -> {count} samples; size {np.round(pos.max(0) - pos.min(0), 3).tolist()}', flush=True)
