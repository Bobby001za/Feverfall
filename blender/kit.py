"""Tiny cartoon modelling kit: every Feverfall model is built from these shapes.
Z is up, models face -Y. Colours are palette names, so the game and the card art share one look."""
import bpy, bmesh, math, random
from mathutils import Matrix, Vector, Euler, noise

PAL = dict(
    ink='140b22', stone='46549c', stoned='2c3570', stonel='6f7fd0', grey='8b88a8', greyd='5a5677', greyl='b9b5cf',
    warm='8a7466', warmd='5e4c48', warml='b09a82', teal='3fae86', tealD='23735f', moss='5aa04a', mossd='357038', leaf='4bb04c', leafd='2e7d3d',
    purple='6a3fd1', purpled='3d2391', violet='9a74ff', violetl='c9b0ff', night='221540', nightl='3b2a6b', bone='f6eed6', boned='cdbf9f',
    gold='f4b936', goldd='b97a1f', red='d8394c', redd='8d2340', orange='ff8a2b', leafo='e2702c', leafr='b8402f', pink='ff8fc0',
    bark='7a5138', barkd='4b3030', dead='3c2a4a', skin='f3c79c', skinp='c78be0', white='fbf7ff', steel='b8c1dc', steeld='7480a8', blue='3f6fe0', blued='27439c',
    cream='ffe9b0', green='7fe05a', greend='3f9d3a', hay='e9c65a', brick='b5493f', paper='f5e3b8', water='3a7bd6', black='1c1430', ghost='8f8cc0', snow='8ea6cf',
    g_flame='ff8a1e', g_yellow='ffe14d', g_cyan='7df3ff', g_violet='b06bff', g_green='8dff6a', g_white='fff6d8', g_red='ff3d5a', g_window='ffb648')


def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)


def mat(name):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    c = srgb(PAL[name])
    b.inputs['Base Color'].default_value = c
    b.inputs['Roughness'].default_value = 1
    m.diffuse_color = c
    if name.startswith('g_'):
        b.inputs['Emission Color'].default_value = c
        b.inputs['Emission Strength'].default_value = 1
    return m


def spline(pts, n=5):
    """Smooth curve through points."""
    P = [Vector(p) for p in pts]
    if len(P) < 3: return [P[0].lerp(P[-1], i / n) for i in range(n + 1)]
    P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    out = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for k in range(n):
            t = k / n
            out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [P[-2]]


class Model:
    def __init__(s, name):
        s.name, s.parts, s.piv, s.cur, s.rnd = name, {}, {}, 'body', random.Random(name)
        s.stack = Matrix()

    def part(s, name, pivot=(0, 0, 0)):
        s.cur = name; s.piv.setdefault(name, Vector(pivot)); return s

    def at(s, loc=(0, 0, 0), rot=(0, 0, 0), sc=1):
        """Move everything drawn next. at() resets."""
        s.stack = Matrix.LocRotScale(Vector(loc), Euler([math.radians(a) for a in rot]), Vector((sc,) * 3) if not hasattr(sc, '__len__') else Vector(sc)); return s

    def add(s, bm, c, loc=(0, 0, 0), rot=(0, 0, 0)):
        s.piv.setdefault(s.cur, Vector((0, 0, 0)))
        bm.transform(s.stack @ Matrix.LocRotScale(Vector(loc), Euler([math.radians(a) for a in rot]), None))
        big, mats = s.parts.setdefault(s.cur, (bmesh.new(), []))
        if c not in mats: mats.append(c)
        k = mats.index(c)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        for f in bm.faces: f.material_index = k; f.smooth = True
        for e in bm.edges:
            if len(e.link_faces) == 2 and e.calc_face_angle(0) > .65: e.smooth = False
        me = bpy.data.meshes.new('t'); bm.to_mesh(me); bm.free(); big.from_mesh(me); bpy.data.meshes.remove(me)
        return s

    def bev(s, bm, w, seg=2):
        if w:
            ed = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .6]
            bmesh.ops.bevel(bm, geom=ed, offset=w, segments=seg, profile=.6, affect='EDGES', clamp_overlap=True)

    def ball(s, c, loc, r, rot=(0, 0, 0), u=16, v=10, wob=0):
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=1)
        r = (r, r, r) if not hasattr(r, '__len__') else r
        off = Vector((s.rnd.random() * 9, s.rnd.random() * 9, 3))
        for vt in bm.verts:
            if wob: vt.co *= 1 + wob * noise.noise(vt.co * 1.7 + off)
            vt.co = Vector((vt.co.x * r[0], vt.co.y * r[1], vt.co.z * r[2]))
        return s.add(bm, c, loc, rot)

    def rock(s, c, loc, r, rot=(0, 0, 0), wob=.35, det=2):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=det, radius=1)
        r = (r, r, r) if not hasattr(r, '__len__') else r
        off = Vector((s.rnd.random() * 9, s.rnd.random() * 9, 3))
        for vt in bm.verts:
            vt.co *= 1 + wob * noise.noise(vt.co * 1.3 + off)
            vt.co = Vector((vt.co.x * r[0], vt.co.y * r[1], vt.co.z * r[2]))
        return s.add(bm, c, loc, rot)

    def cyl(s, c, loc, r1, r2, h, seg=16, rot=(0, 0, 0), bev=0):
        """Base sits at loc."""
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=max(r1, .001), radius2=max(r2, .0), depth=h)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        bm.transform(Matrix.Translation((0, 0, h / 2))); s.bev(bm, bev)
        return s.add(bm, c, loc, rot)

    def box(s, c, loc, size, rot=(0, 0, 0), bev=.03, taper=1):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            k = taper if v.co.z > 0 else 1
            v.co = Vector((v.co.x * size[0] * k, v.co.y * size[1] * k, v.co.z * size[2]))
        s.bev(bm, bev)
        return s.add(bm, c, loc, rot)

    def lathe(s, c, prof, loc=(0, 0, 0), seg=18, rot=(0, 0, 0), wave=0, waves=7):
        """Spin a (radius, height) outline; wave ruffles it like cloth."""
        bm = bmesh.new(); rings = []
        for r, z in prof:
            ring = []
            for i in range(seg):
                a = i / seg * math.tau; k = 1 + wave * math.sin(a * waves) * (1 - (z - prof[0][1]) / (prof[-1][1] - prof[0][1] + 1e-6))
                ring.append(bm.verts.new((math.cos(a) * r * k, math.sin(a) * r * k, z)))
            rings.append(ring)
        for a, b in zip(rings, rings[1:]):
            for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
        bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        return s.add(bm, c, loc, rot)

    def tube(s, c, pts, r, seg=8, n=5, loc=(0, 0, 0), rot=(0, 0, 0)):
        """Noodle limb / branch. r: number or list that tapers along the curve."""
        P = spline(pts, n); R = r if hasattr(r, '__len__') else [r, r]
        bm = bmesh.new(); rings = []; up = None
        for i, p in enumerate(P):
            d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
            if up is None: up = d.orthogonal().normalized()
            up = (up - d * up.dot(d)).normalized(); sd = d.cross(up)
            t = i / (len(P) - 1) * (len(R) - 1); k = min(int(t), len(R) - 2); rr = R[k] + (R[k + 1] - R[k]) * (t - k)
            rings.append([bm.verts.new(p + (up * math.cos(a) + sd * math.sin(a)) * max(rr, .002)) for a in [j / seg * math.tau for j in range(seg)]])
        for a, b in zip(rings, rings[1:]):
            for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
        for ring, p, sg in ((rings[0], P[0], -1), (rings[-1], P[-1], 1)):
            d = (P[1] - P[0]) if sg < 0 else (P[-1] - P[-2]); rad = (ring[0].co - p).length
            tip = bm.verts.new(p + d.normalized() * sg * rad * .7)
            for i in range(seg): bm.faces.new((ring[i], ring[(i + 1) % seg], tip))
        return s.add(bm, c, loc, rot)

    def prism(s, c, pts, depth, loc=(0, 0, 0), rot=(0, 0, 0), bev=0):
        """Flat (x, z) outline with thickness: blades, wings, doors, leaves."""
        bm = bmesh.new()
        f = bm.faces.new([bm.verts.new((x, -depth / 2, z)) for x, z in pts])
        g = bmesh.ops.extrude_face_region(bm, geom=[f])['geom']
        for v in g:
            if isinstance(v, bmesh.types.BMVert): v.co.y += depth
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
        s.bev(bm, bev, 1)
        return s.add(bm, c, loc, rot)

    # --- cartoon shorthands ---
    def eyes(s, loc, gap, r, c='ink', look=(0, 0)):
        for k in (-1, 1): s.ball(c, (loc[0] + k * gap + look[0], loc[1], loc[2] + look[1]), (r, r * .5, r * 1.25), u=10, v=8)
        return s

    def smile(s, loc, w, d=.4, r=.012, c='ink'):
        return s.tube(c, [(loc[0] - w, loc[1] + abs(w) * .25, loc[2]), (loc[0], loc[1], loc[2] - w * d), (loc[0] + w, loc[1] + abs(w) * .25, loc[2])], r, seg=6)

    def arch(s, c, loc, w, h, depth, rot=(0, 0, 0), bev=0):
        """Pointed gothic arch."""
        pts = [(-w, 0), (w, 0), (w, h * .5)] + [(w * math.cos(a), h * .5 + h * .5 * math.sin(a) ** .8) for a in (.45, .85, 1.2)] + [(0, h)] + [(-w * math.cos(a), h * .5 + h * .5 * math.sin(a) ** .8) for a in (1.2, .85, .45)] + [(-w, h * .5)]
        return s.prism(c, pts, depth, loc, rot, bev)

    def bricks(s, c, r, z0, z1, n, h=.09, w=.2, taper=0, loc=(0, 0, 0)):
        """A few raised bricks on a round wall, the way a cartoonist hints at stone."""
        for i in range(n):
            a = s.rnd.random() * math.tau; t = s.rnd.random(); z = z0 + (z1 - z0) * t; rr = r * (1 - taper * t)
            s.box(c, (loc[0] + math.cos(a) * rr, loc[1] + math.sin(a) * rr, loc[2] + z), (.05, w * s.rnd.uniform(.7, 1.3), h), (0, 0, math.degrees(a)), .015)
        return s

    def crenel(s, c, r, z, n, size=(.12, .14, .16), loc=(0, 0, 0)):
        for i in range(n):
            a = i / n * math.tau; s.box(c, (loc[0] + math.cos(a) * r, loc[1] + math.sin(a) * r, loc[2] + z), size, (0, 0, math.degrees(a)), .02)
        return s

    def flame(s, loc, k=1):
        x, y, z = loc
        def tongue(c, dx, dy, h, w, lean):
            s.tube(c, [(x + dx * k, y + dy * k, z - .02), (x + (dx * 1.25 - lean * .3) * k, y + dy * k, z + h * .35 * k), (x + (dx + lean * .5) * k, y + dy * k, z + h * .7 * k), (x + (dx + lean) * k, y + dy * k, z + h * k)], [w * .75 * k, w * k, w * .5 * k, .004], seg=10, n=4)
        tongue('g_flame', 0, 0, .56, .15, .06); tongue('g_flame', -.1, .02, .36, .09, -.07); tongue('g_flame', .1, .02, .4, .09, .08)
        tongue('g_yellow', 0, -.1, .34, .085, .03)
        return s

    def sword(s, loc, rot=(0, 0, 0), k=1, blade='steel', grip='barkd', guard='gold'):
        old = s.stack.copy(); s.stack = s.stack @ Matrix.LocRotScale(Vector(loc), Euler([math.radians(a) for a in rot]), Vector((k, k, k)))
        s.cyl(grip, (0, 0, -.12), .028, .028, .18, 8); s.ball(guard, (0, 0, -.14), .045, u=8, v=6)
        s.box(guard, (0, 0, .07), (.3, .07, .055), bev=.02)
        s.prism(blade, [(-.055, .09), (.055, .09), (.05, .72), (0, .88), (-.05, .72)], .035, bev=.01)
        s.stack = old; return s

    # --- output ---
    def build(s, coll=None, outline=0, toon=None):
        """Make Blender objects under one empty. outline adds an ink shell."""
        coll = coll or bpy.context.scene.collection
        root = bpy.data.objects.new(s.name, None); coll.objects.link(root)
        for pn, (bm, mats) in s.parts.items():
            b2 = bm.copy(); piv = s.piv[pn]; b2.transform(Matrix.Translation(-piv)); b2.normal_update()
            if outline:
                sh = b2.copy(); sh.normal_update()
                for v, n in [(v, v.normal.copy()) for v in sh.verts]: v.co += n * outline
                bmesh.ops.reverse_faces(sh, faces=sh.faces)
                me = bpy.data.meshes.new('ink'); sh.to_mesh(me); sh.free(); me.materials.append(toon('ink_shell'))
                for p in me.polygons: p.material_index = 0
                o = bpy.data.objects.new(pn + '_ink', me); o.visible_shadow = False; o.parent = root; o.location = piv; coll.objects.link(o)
            me = bpy.data.meshes.new(pn); b2.to_mesh(me); b2.free()
            for c in mats: me.materials.append((toon or mat)(c))
            o = bpy.data.objects.new(pn, me); o.parent = root; o.location = piv; coll.objects.link(o)
        return root
