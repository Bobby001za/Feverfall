import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import models, toon
out = sys.argv[sys.argv.index('--') + 1]
S = {'1_heroes_armies': ['hero_knight', 'hero_wizard', 'hero_scholar', 'hero_hollow', 'skeleton', 'goblin', 'bat', 'choir', 'gloop', 'rider', 'dread', 'treant', 'dragon', 'catapult', 'cage'],
 '2_castles_lands': ['keep_moon', 'keep_root', 'keep_raven', 'keep_ember', 'farm', 'well', 'camp', 'rubble'],
 '3_defences': ['inferno', 'frostbell', 'wall', 'bramble', 'guard', 'gargoyle', 'golem', 'mirror', 'scarecrow', 'sprite'],
 '4_props': ['skysword', 'meteor', 'fireball', 'bolt', 'teapot', 'tome', 'horn', 'hourglass', 'raven', 'door', 'bridge', 'pine', 'deadtree', 'autumntree', 'roundtree', 'rocks', 'lamp', 'torch', 'shroom', 'grave', 'fountain']}
for sn, names in S.items():
    cols = {15: 5, 8: 4, 10: 5, 21: 7}[len(names)]; rows = math.ceil(len(names) / cols); s = toon.setup(cols * 300, rows * 340)
    for i, n in enumerate(names):
        r = models.R[n]().build(outline=.018, toon=toon.toon); pts = [o.matrix_world @ v.co for o in r.children for v in o.data.vertices] if 0 else [o.location + v.co for o in r.children for v in o.data.vertices]
        z0 = min(p.z for p in pts); z1 = max(p.z for p in pts); w = max(max(abs(p.x) for p in pts), max(abs(p.y) for p in pts) * .8) * 2; k = min(1.0 / (z1 - z0), .95 / w)
        r.scale = (k,) * 3; r.location = ((i % cols - (cols - 1) / 2) * 1.2, 0, ((rows - 1) / 2 - i // cols) * 1.36 - k * (z0 + z1) / 2); r.rotation_euler = (math.radians(14), 0, math.radians(24))
    s.world.node_tree.nodes['Background'].inputs[0].default_value = (.10, .055, .28, 1); s.world.node_tree.nodes['Background'].inputs[1].default_value = 1
    toon.camera(s, (0, -30, 0), (0, 0, 0), ortho=max(cols * 1.2, rows * 1.36)); s.render.image_settings.file_format = 'JPEG'; s.render.filepath = os.path.join(out, sn + '.jpg'); bpy.ops.render.render(write_still=True); print('SHEET', sn)
