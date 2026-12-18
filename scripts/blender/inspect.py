# Blender: print what is inside a .blend.   $BLENDER -b file.blend --python scripts/blender/inspect.py
import bpy
print('=== FILE', bpy.data.filepath)
dg = bpy.context.evaluated_depsgraph_get()
for ob in bpy.data.objects:
    mods = [(m.type, getattr(getattr(m, 'node_group', None), 'name', '')) for m in ob.modifiers] if hasattr(ob, 'modifiers') else []
    n = len(ob.data.polygons) if ob.type == 'MESH' else 0
    print(f'OBJ {ob.name!r} type={ob.type} polys={n} dims={[round(d,2) for d in ob.dimensions]} loc={[round(v,2) for v in ob.location]} hide={ob.hide_render} coll={[c.name for c in ob.users_collection]} mods={mods} mats={[s.material.name if s.material else None for s in ob.material_slots]}')
for c in bpy.data.collections:
    print('COLL', c.name, [o.name for o in c.objects][:12])
for m in bpy.data.materials:
    if not m.use_nodes: continue
    tex = [(n.image.name, n.image.size[:], n.label or n.name) for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image]
    print('MAT', m.name, 'blend', getattr(m, 'blend_method', None), tex)
for g in bpy.data.node_groups:
    print('NODEGROUP', g.name, g.bl_idname, len(g.nodes))
# evaluated instance count
cnt = {}
tris = 0
for inst in dg.object_instances:
    ob = inst.object
    if ob.type != 'MESH': continue
    key = (ob.original.name, inst.is_instance)
    cnt[key] = cnt.get(key, 0) + 1
    tris += len(ob.data.polygons)
print('EVAL instances', len(cnt), 'total polys', tris)
for k, v in sorted(cnt.items(), key=lambda kv: -kv[1])[:25]:
    print('   ', k, v)
