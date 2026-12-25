"""The Feverfall look for Blender renders: grainy stone, old bark and worn cloth under a cold moon, like a CGI film from the year 2000."""
import bpy, math
from mathutils import Vector
from kit import PAL, srgb
def N(t, k, **v):
    n = t.nodes.new(k)
    for a, b in v.items(): setattr(n, a, b)
    return n
FIBRE = ('bark', 'dead', 'hay', 'leaf', 'moss', 'teal', 'hair'); STONE = ('stone', 'grey', 'warm', 'brick'); METAL = ('steel', 'gold')
def kind(n): return 'fibre' if n.startswith(FIBRE) else 'stone' if n.startswith(STONE) else 'metal' if n.startswith(METAL) else 'soft'
def mat(name):
    m = bpy.data.materials.get('L_' + name)
    if m: return m
    m = bpy.data.materials.new('L_' + name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; c = srgb(PAL[name]); L = t.links.new
    if name.startswith('g_'): b.inputs['Base Color'].default_value = c; b.inputs['Emission Color'].default_value = c; b.inputs['Emission Strength'].default_value = 1.35; return m
    k = kind(name); tc = N(t, 'ShaderNodeTexCoord'); mp = N(t, 'ShaderNodeMapping'); L(tc.outputs['Object'], mp.inputs[0])
    if k == 'fibre': mp.inputs['Scale'].default_value = (5, 5, .9)
    a = N(t, 'ShaderNodeTexNoise'); a.inputs['Scale'].default_value = {'fibre': 5, 'stone': 5, 'metal': 7, 'soft': 9}[k]; a.inputs['Detail'].default_value = 9; a.inputs['Roughness'].default_value = .68; a.inputs['Distortion'].default_value = .6 if k != 'soft' else .2; L(mp.outputs[0], a.inputs[0])
    r = N(t, 'ShaderNodeValToRGB'); e = r.color_ramp.elements; lo = {'fibre': .12, 'stone': .16, 'metal': .4, 'soft': .26}[k]; hi = {'fibre': 1.35, 'stone': 1.3, 'metal': 1.25, 'soft': 1.15}[k]
    e[0].position = .36; e[0].color = tuple(c[i] * lo + (.004, .003, .02)[i] for i in range(3)) + (1,); e[1].position = .66; e[1].color = tuple(min(1, c[i] * hi) for i in range(3)) + (1,); L(a.outputs[0], r.inputs[0]); L(r.outputs[0], b.inputs['Base Color'])
    u = N(t, 'ShaderNodeBump'); u.inputs['Strength'].default_value = {'fibre': .9, 'stone': .9, 'metal': .35, 'soft': .6}[k]; u.inputs['Distance'].default_value = .05; L(a.outputs[0], u.inputs['Height']); L(u.outputs[0], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = {'fibre': .7, 'stone': .6, 'metal': .32, 'soft': .55}[k]; b.inputs['Metallic'].default_value = .75 if k == 'metal' else 0; return m
def setup(w, h, samples=24):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'BLENDER_EEVEE'; s.eevee.taa_render_samples = samples; s.render.resolution_x, s.render.resolution_y = w, h; s.render.resolution_percentage = 100
    s.view_settings.view_transform = 'Standard'; s.world = bpy.data.worlds.new('w'); s.world.use_nodes = True; bg = s.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (.09, .07, .36, 1); bg.inputs[1].default_value = .42
    for n, col, en, rot in (('key', (.78, .82, 1), 3.6, (52, 0, -38)), ('rim', (.35, .3, 1), 5.5, (-62, 0, 28))):
        l = bpy.data.lights.new(n, 'SUN'); l.energy = en; l.color = col; l.angle = .03; o = bpy.data.objects.new(n, l); o.rotation_euler = [math.radians(a) for a in rot]; s.collection.objects.link(o)
    return s
def camera(s, loc, target, lens=50, ortho=0):
    c = bpy.data.cameras.new('c'); c.lens = lens
    if ortho: c.type = 'ORTHO'; c.ortho_scale = ortho
    o = bpy.data.objects.new('c', c); o.location = loc; o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); s.collection.objects.link(o); s.camera = o; return o
