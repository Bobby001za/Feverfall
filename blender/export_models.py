import bpy, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import models
bpy.ops.wm.read_factory_settings(use_empty=True)
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'models')
only = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
tot = 0
for n, f in models.R.items():
    if only and n not in only: continue
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    m = f(); m.build()
    p = os.path.join(out, n + '.glb')
    bpy.ops.export_scene.gltf(filepath=p, export_format='GLB', export_yup=True, export_apply=True, export_texcoords=False, export_animations=False)
    tris = sum(len(pp.vertices) - 2 for o in bpy.data.objects if o.type == 'MESH' for pp in o.data.polygons)
    tot += os.path.getsize(p); print('MODEL', n, tris, os.path.getsize(p) // 1024, 'KB')
print('TOTAL', tot // 1024, 'KB')
