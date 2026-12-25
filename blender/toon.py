"""Cartoon look for Blender renders: flat 3-step shading, ink outline, painted dream sky."""
import bpy, math
from mathutils import Vector
from kit import PAL, srgb
def N(t, k, **v):
    n = t.nodes.new(k)
    for a, b in v.items(): setattr(n, a, b)
    return n
def toon(name):
    m = bpy.data.materials.get('T_' + name)
    if m: return m
    m = bpy.data.materials.new('T_' + name); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    out = N(t, 'ShaderNodeOutputMaterial'); em = N(t, 'ShaderNodeEmission'); t.links.new(em.outputs[0], out.inputs[0])
    if name == 'ink_shell': em.inputs[0].default_value = srgb(PAL['ink']); m.use_backface_culling = True; return m
    c = srgb(PAL[name])
    if name.startswith('g_'): em.inputs[0].default_value = c; em.inputs[1].default_value = 1.15; return m
    d = N(t, 'ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = (1, 1, 1, 1); s = N(t, 'ShaderNodeShaderToRGB'); r = N(t, 'ShaderNodeValToRGB'); r.color_ramp.interpolation = 'CONSTANT'
    e = r.color_ramp.elements; sh = [c[i] * .30 + (.045, .02, .13)[i] * .55 for i in range(3)]; md = [c[i] * .62 + (.045, .02, .13)[i] * .3 for i in range(3)]
    e[0].position = 0; e[0].color = (*sh, 1); e[1].position = .16; e[1].color = (*md, 1); x = e.new(.42); x.color = c; y = e.new(1.6 if 0 else .97); y.color = tuple(min(1, v * 1.25 + .03) for v in c[:3]) + (1,)
    t.links.new(d.outputs[0], s.inputs[0]); t.links.new(s.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], em.inputs[0]); return m
def setup(w, h, samples=16):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene
    s.render.engine = 'BLENDER_EEVEE'; s.eevee.taa_render_samples = samples; s.render.resolution_x, s.render.resolution_y = w, h; s.render.resolution_percentage = 100
    s.view_settings.view_transform = 'Standard'; s.world = bpy.data.worlds.new('w'); s.world.use_nodes = True; s.world.node_tree.nodes['Background'].inputs[0].default_value = (.012, .006, .05, 1)
    s.world.node_tree.nodes['Background'].inputs[1].default_value = .4
    l = bpy.data.lights.new('key', 'SUN'); l.energy = 3.4; l.angle = .02; o = bpy.data.objects.new('key', l); o.rotation_euler = (math.radians(48), 0, math.radians(-38)); s.collection.objects.link(o)
    return s
def camera(s, loc, target, lens=50, ortho=0):
    c = bpy.data.cameras.new('c'); c.lens = lens
    if ortho: c.type = 'ORTHO'; c.ortho_scale = ortho
    o = bpy.data.objects.new('c', c); o.location = loc; o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); s.collection.objects.link(o); s.camera = o; return o
