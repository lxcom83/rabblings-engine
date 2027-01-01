"""Rabblings Engine: walking machines for Blender (5.x). Our own code and our own design (Gemini's design sheet "machine-scout-bird-legs", made for Rabblings,
1 January 2027, gave the proportions; no machine of any other game was used).

  python3 tools/rabblings_mech.py [out folder]      -> mech-scout.glb (and, with RABBLINGS_SHOW=folder, pictures of it)

Metres; in Blender the front is +Y, up +Z (so -Z and +Y in the game). The origin is on the ground between the feet. Parts that move are nodes of their own:
  hips > torso > gun_l, gun_r          the torso turns about its up axis, the guns about their X axis
  hips > thigh_l > shin_l > foot_l     (and _r) each turning about its X axis through its own origin: hip, knee, ankle
One painted picture (1024, baked here: paint, panel lines, worn edges, grime in the corners) and a second material, "glass"."""
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix
OUT = next((a for a in sys.argv[1:] if not a.startswith('-')), os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'battletech', 'models'))
STEEL, DARK, ORANGE, BLUE, GLASS = range(5)
TINT = [(.215, .23, .24), (.055, .06, .068), (.62, .20, .045), (.045, .14, .36)]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

class Part:
    """a mesh built piece by piece; everything is given in the machine's own place, the origin is moved at the end"""
    def __init__(s, name, origin, parent=None): s.name, s.o, s.parent, s.bm = name, Vector(origin), parent, bmesh.new()
    def take(s, geom, mat, smooth=False):
        for f in geom: f.material_index = mat; f.smooth = smooth
    def box(s, c, size, mat=STEEL, rot=(0, 0, 0), bevel=.06, top=1., front=1., seg=1):
        """a block with its edges cut; top, front: how wide the upper and the front side is beside the other"""
        b = bmesh.new(); bmesh.ops.create_cube(b, size=1)
        for v in b.verts:
            if v.co.z > 0: v.co.x *= top; v.co.y *= top
            if v.co.y > 0: v.co.x *= front; v.co.z *= front
            v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
        if bevel: bmesh.ops.bevel(b, geom=b.edges[:], offset=min(bevel, min(size) * .3), segments=seg, affect='EDGES')
        s.add(b, Matrix.Translation(c) @ rot_(rot), mat)
    def tube(s, a, b_, r0, r1=None, mat=STEEL, n=14, bevel=.03, hollow=0):
        a, b_ = Vector(a), Vector(b_); r1 = r0 if r1 is None else r1; d = b_ - a; b = bmesh.new()
        bmesh.ops.create_cone(b, cap_ends=True, segments=n, radius1=r0, radius2=r1, depth=d.length)
        if hollow:
            f = max(b.faces, key=lambda f: f.calc_center_median().z if len(f.verts) > 4 else -9); r = bmesh.ops.inset_individual(b, faces=[f], thickness=r1 * (1 - hollow))
            g = bmesh.ops.extrude_face_region(b, geom=[f]); bmesh.ops.translate(b, vec=(0, 0, -min(.35, d.length * .5)), verts=[v for v in g['geom'] if isinstance(v, bmesh.types.BMVert)]); b.faces.remove(f) if f.is_valid else None
        elif bevel: bmesh.ops.bevel(b, geom=[e for e in b.edges if any(len(f.verts) > 4 for f in e.link_faces)], offset=min(bevel, r0 * .3), segments=1, affect='EDGES')
        for f in b.faces: f.smooth = len(f.verts) == 4 and not hollow
        s.add(b, Matrix.Translation((a + b_) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4(), mat, keep=True)
    def disc(s, c, r, w, mat=STEEL, n=20, rim=DARK):
        """a joint: a drum across, a dark ring and a boss with a slot"""
        c = Vector(c); x = Vector((w / 2, 0, 0)); s.tube(c - x, c + x, r, r, mat, n, .05)
        for k in (-1, 1): s.tube(c + x * k * .98, c + x * k * 1.06, r * .72, r * .72, rim, n, .01); s.tube(c + x * k, c + x * k * 1.14, r * .5, r * .46, mat, n, .02); s.box(c + x * k * 1.15, (.03, r * .72, r * .14), rim, (35, 0, 0), 0)
    def add(s, b, m, mat, keep=False):
        b.transform(m); base = len(s.bm.faces); me = bpy.data.meshes.new('t'); b.to_mesh(me); b.free(); s.bm.from_mesh(me); bpy.data.meshes.remove(me); s.bm.faces.ensure_lookup_table()
        for f in s.bm.faces[base:]: f.material_index = mat; f.smooth = f.smooth if keep else False
    def done(s):
        bmesh.ops.recalc_face_normals(s.bm, faces=s.bm.faces[:]); s.bm.transform(Matrix.Translation(-s.o)); me = bpy.data.meshes.new(s.name); s.bm.to_mesh(me); s.bm.free()
        o = bpy.data.objects.new(s.name, me); scene.collection.objects.link(o); o.location = s.o - (s.parent.o if s.parent else Vector()); o.parent = s.parent.obj if s.parent else None; s.obj = o
        for m in MATS: me.materials.append(m)
        return o
def rot_(r): return Matrix.Rotation(math.radians(r[2]), 4, 'Z') @ Matrix.Rotation(math.radians(r[1]), 4, 'Y') @ Matrix.Rotation(math.radians(r[0]), 4, 'X')
MATS = [bpy.data.materials.new(n) for n in ('steel', 'dark', 'orange', 'blue', 'glass')]

# ------------------------------------------------------------------ the shape
hips = Part('hips', (0, 0, 4.9))
hips.box((0, 0, 5.0), (1.5, 1.5, 1.0), bevel=.16, top=.8); hips.box((0, .72, 4.85), (.9, .35, .7), bevel=.1, top=1.2); hips.box((0, -.75, 4.9), (.8, .25, .6), DARK, bevel=.04)
for z in (4.72, 4.88, 5.04): hips.box((0, -.88, z), (.66, .06, .07), STEEL, (25, 0, 0), 0)
for k in (-1, 1): hips.tube((k * .6, 0, 4.9), (k * 1.12, 0, 4.9), .4, .4, DARK, 16); hips.box((k * .5, .1, 5.35), (.35, .9, .25), bevel=.06)
hips.tube((0, 0, 5.4), (0, 0, 5.85), .62, .62, DARK, 20); hips.tube((0, 0, 5.56), (0, 0, 5.68), .7, .7, STEEL, 20)

torso = Part('torso', (0, 0, 5.8), hips)
def hull():
    """the body: rings from nose to tail, each a rounded box; (y, middle z, half width, half height, squareness)"""
    R = [(3.02, 6.60, .18, .14, 2.2), (2.9, 6.62, .44, .30, 2.3), (2.6, 6.72, .74, .50, 2.3), (2.2, 6.88, 1.0, .74, 2.4), (1.75, 7.06, 1.22, 1.0, 2.4), (1.25, 7.22, 1.4, 1.24, 2.5), (.7, 7.34, 1.56, 1.42, 2.6), (.1, 7.4, 1.66, 1.5, 2.8), (-.5, 7.42, 1.66, 1.5, 2.9), (-1.1, 7.42, 1.58, 1.42, 3.0), (-1.6, 7.42, 1.42, 1.26, 3.0), (-2.0, 7.42, 1.18, 1.04, 3.0), (-2.25, 7.42, .94, .82, 3.0)]
    n = 28; b = bmesh.new(); L = []
    for y, z, w, h, q in R:
        row = []
        for i in range(n):
            a = (i + .5) / n * math.tau; c, s = math.cos(a), math.sin(a); row.append(b.verts.new((math.copysign(abs(c) ** (2 / q), c) * w, y, z + math.copysign(abs(s) ** (2 / q), s) * h)))
        L.append(row)
    at = {}   # which ring and which place round it each face has
    for j, (A, B) in enumerate(zip(L, L[1:])):
        for i in range(n): at[b.faces.new((A[i], A[(i + 1) % n], B[(i + 1) % n], B[i]))] = (j, i)
    where = {v: (j, i) for j, row in enumerate(L) for i, v in enumerate(row)}
    b.faces.new(L[0][::-1]); b.faces.new(L[-1])
    glass = []
    for f in b.faces:
        c = f.calc_center_median(); f.smooth = True; u = abs(c.x); zz = c.z
        if len(f.verts) > 4: f.material_index = ORANGE if c.y > 0 else DARK; f.smooth = False; continue
        j, i = at[f]; over = 1 <= i <= 11
        if over and 1 <= j <= 4: f.material_index = GLASS; glass.append(f)
        elif j < 3: f.material_index = ORANGE
        elif j == 4 or j == 7 and u > 1.2 and zz > 6.3: f.material_index = BLUE
        else: f.material_index = STEEL
    edges = {e for f in glass for e in f.edges}; rim = []
    for e in edges:
        (j0, i0), (j1, i1) = (where[v] for v in e.verts); rim.append((e.verts[0].co.copy(), e.verts[1].co.copy(), 2 if sum(g.material_index == GLASS for g in e.link_faces) == 1 else 1 if i0 == i1 and i0 in (4, 9) or j0 == j1 == 3 else 0))
    me = bpy.data.meshes.new('h'); b.to_mesh(me); b.free(); torso.bm.from_mesh(me); bpy.data.meshes.remove(me); return rim
for a, c, out in hull():
    if out: torso.tube(a, c, (.045, .075)[out - 1], None, BLUE, 6, 0)
torso.box((0, -.35, 8.93), (1.1, 1.7, .22), bevel=.08, top=.85); torso.box((0, -.2, 9.04), (.6, .7, .1), DARK, bevel=.03); torso.box((0, -.95, 9.06), (.5, .3, .14), bevel=.04)
for k in (-1, 1):
    torso.box((k * .98, -.2, 8.62), (.42, 1.5, .24), ORANGE, (0, k * 38, 0), .07); torso.box((k * .98, -.2, 8.7), (.2, 1.1, .2), DARK, (0, k * 38, 0), .03)
    for r, w, m in ((.95, .2, ORANGE), (.8, .3, BLUE), (.66, .42, STEEL), (.42, .8, DARK)): torso.tube((k * 1.45, -.3, 7.25), (k * (1.52 + w), -.3, 7.25), r, r * .96, m, 24, .03)
    torso.box((k * .78, .55, 6.02), (.5, 1.5, .4), bevel=.12); torso.tube((k * .78, 1.2, 6.02), (k * .78, 1.5, 6.02), .17, .17, DARK, 12, 0, .7)
    torso.box((k * .62, -2.2, 7.85), (.62, .35, .95), bevel=.1)
    for i in range(5): torso.box((k * .62, -2.39, 7.53 + i * .16), (.48, .08, .09), DARK, (30, 0, 0), 0)
    torso.tube((k * .78, -1.95, 6.75), (k * .78, -2.5, 6.75), .3, .33, DARK, 16, 0, .75); torso.tube((k * .78, -1.9, 6.75), (k * .78, -2.3, 6.75), .37, .37, STEEL, 16)
    torso.box((k * 1.2, -1.75, 7.9), (.3, .5, .9), bevel=.08)
torso.box((0, -2.3, 7.25), (.5, .25, 1.3), bevel=.08); torso.box((0, 1.75, 6.05), (.42, .6, .34), bevel=.08); torso.tube((0, 1.9, 6.0), (0, 2.6, 6.0), .13, .13, STEEL, 12); torso.tube((0, 2.55, 6.0), (0, 3.35, 6.0), .075, .075, DARK, 10, 0); torso.tube((0, 3.25, 6.0), (0, 3.5, 6.0), .11, .11, STEEL, 10, 0, .6)
torso.tube((.55, -1.3, 8.7), (.55, -1.45, 10.1), .03, .012, DARK, 6, 0)

guns = []
for k, n in ((-1, 'gun_l'), (1, 'gun_r')):
    g = Part(n, (k * 2.3, -.3, 7.25), torso); x = k * 2.36; g.box((x, -.45, 7.3), (.62, 2.0, 1.0), bevel=.12); g.box((x + k * .3, -.15, 7.1), (.1, .95, .45), ORANGE, bevel=.03); g.box((x, -.5, 7.84), (.4, 1.2, .14), DARK, bevel=.03)
    g.box((x, .62, 7.3), (.5, .35, .8), DARK, bevel=.05)
    for z, r, l in ((7.5, .15, 2.3), (7.08, .11, 1.8)): g.tube((x, .6, z), (x, .6 + l * .55, z), r, r, STEEL, 12); g.tube((x, .6 + l * .5, z), (x, .6 + l, z), r * .62, r * .62, DARK, 10, 0); g.tube((x, .5 + l, z), (x, .8 + l, z), r * .85, r * .85, STEEL, 10, 0, .6)
    for i in range(4): g.box((x, -1.48, 6.98 + i * .2), (.46, .08, .1), DARK, (30, 0, 0), 0)
    guns.append(g)

legs = []
def bar(p, a, b, w, d0, d1, mat=STEEL, bevel=.09, over=.0):
    """a limb's casing from a to b, d0 deep at a, d1 at b"""
    a, b = Vector(a), Vector(b); v = b - a; L = v.length + over; q = bmesh.new(); bmesh.ops.create_cube(q, size=1)
    for t in q.verts: t.co = Vector((t.co.x * w * (1 if t.co.z < 0 else .86), t.co.y * (d0 if t.co.z < 0 else d1), t.co.z * L))
    bmesh.ops.bevel(q, geom=q.edges[:], offset=bevel, segments=1, affect='EDGES'); z = v.normalized(); x = Vector((1, 0, 0)); y = z.cross(x).normalized(); m = Matrix((x, y, z)).transposed().to_4x4()
    p.add(q, Matrix.Translation((a + b) / 2) @ m, mat)
for k, s in ((-1, 'l'), (1, 'r')):
    X = k * 1.5; H, N, A = (X, 0, 4.9), (X, -1.3, 3.4), (X, .1, .86)
    t = Part('thigh_' + s, H, hips); t.disc(H, .68, .78); bar(t, (X, -.15, 4.75), (X, -1.05, 3.72), .66, 1.1, .74); t.box((X + k * .05, -.15, 5.38), (.7, .85, .3), bevel=.08, rot=(-12, 0, 0)); bar(t, (X, .16, 4.35), (X, -.72, 3.45), .4, .3, .22, DARK, .03)
    t.disc(N, .46, .74)
    h = Part('shin_' + s, N, t); bar(h, (X, -1.2, 3.22), (X, -.35, 1.68), .56, .74, .6); bar(h, (X, -.5, 1.95), (X, .02, 1.0), .4, .5, .4, DARK, .04); h.tube((X, -1.5, 3.05), (X, -.62, 1.4), .09, .09, STEEL, 10); h.tube((X, -1.1, 2.3), (X, -.3, .95), .055, .055, DARK, 8, 0); h.box((X, -.98, 2.35), (.64, .5, .5), DARK, (30, 0, 0), .05); h.box((X, .03, 1.62), (.66, .5, .85), ORANGE, (32, 0, 0), .1); h.box((X, -1.72, 3.5), (.4, .22, .8), bevel=.06, rot=(-25, 0, 0))
    h.disc(A, .33, .6)
    f = Part('foot_' + s, A, h); f.box((X, .08, .56), (.62, .8, .5), bevel=.1, top=.72); f.box((X, .12, .3), (.8, .9, .26), DARK, bevel=.05)
    for a, l in ((-30, 1.5), (0, 1.72), (30, 1.5), (180, 1.15)):
        r = Matrix.Rotation(math.radians(-a), 4, 'Z'); c = Vector((X, .1, 0))
        for (y, z, sx, sy, sz, tp) in ((.3 + l * .28, .31, .36, l * .56 - .1, .32, 11), (l * .76, .17, .3, .72, .24, 7)): q = c + r @ Vector((0, y, z)); f.box(q, (sx, sy, sz), STEEL, (-tp, 0, -a), .06, front=.72)
        q = c + r @ Vector((0, l, .09)); f.box(q, (.17, .34, .16), DARK, (-6, 0, -a), .03, front=.4)
    legs += [t, h, f]
parts = [hips, torso, *guns, *legs]; objs = [p.done() for p in parts]; tris = sum(sum(len(f.vertices) - 2 for f in o.data.polygons) for o in objs); print('triangles', tris)

# ------------------------------------------------------------------ one picture for all of it
for o in bpy.data.objects: o.select_set(o.type == 'MESH')
bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.003); bpy.ops.object.mode_set(mode='OBJECT')
img = bpy.data.images.new('mech-scout', 1024, 1024); scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'; scene.cycles.samples = 24; scene.cycles.use_denoising = False; scene.world = bpy.data.worlds.new('w')
def paint(m, c, glass=False):
    m.use_nodes = True; N, K = m.node_tree.nodes, m.node_tree.links; N.clear(); new = N.new
    def math_(op, a, b=None, clamp=True):
        n = new('ShaderNodeMath'); n.operation = op; n.use_clamp = clamp
        for i, v in enumerate((a, b)):
            if v is None: continue
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: K.new(v, n.inputs[i])
        return n.outputs[0]
    def mix(f, a, b):
        n = new('ShaderNodeMix'); n.data_type = 'RGBA'; K.new(f, n.inputs['Factor']); I = [i for i in n.inputs if i.type == 'RGBA']
        for i, v in zip(I, (a, b)):
            if isinstance(v, tuple): i.default_value = (*v, 1)
            else: K.new(v, i)
        return [o for o in n.outputs if o.type == 'RGBA'][0]
    def noise(scale, detail=4):
        n = new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; K.new(pos, n.inputs['Vector']); return n.outputs[0]
    geo = new('ShaderNodeNewGeometry'); pos = geo.outputs['Position']; sep = new('ShaderNodeSeparateXYZ'); K.new(pos, sep.inputs[0]); nor = new('ShaderNodeSeparateXYZ'); K.new(geo.outputs['True Normal'], nor.inputs[0])
    light = tuple(min(1, v * 1.5 + .05) for v in c); dark = tuple(v * .68 for v in c); col = mix(noise(1.1), dark, light)
    if not glass:
        # panel lines: thin dark joints where the machine's own planes cut it, not on the faces that lie along the plane
        for ax, step, off in (('X', .55, .27), ('Y', .62, .1), ('Z', .58, .21)):
            d = math_('ABSOLUTE', math_('SUBTRACT', math_('FRACT', math_('ADD', math_('DIVIDE', sep.outputs[ax], step, False), off + 9, False), clamp=False), .5, False), clamp=False); line = math_('LESS_THAN', d, .016); flat = math_('LESS_THAN', math_('ABSOLUTE', nor.outputs[ax], clamp=False), .6); col = mix(math_('MULTIPLY', math_('MULTIPLY', line, flat), .6), col, (.02, .022, .026))
        bev = new('ShaderNodeBevel'); bev.samples = 8; bev.inputs['Radius'].default_value = .05; dot = new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'; K.new(bev.outputs[0], dot.inputs[0]); K.new(geo.outputs['True Normal'], dot.inputs[1])
        wear = math_('MULTIPLY', math_('MULTIPLY', math_('SUBTRACT', .985, dot.outputs['Value']), 9), math_('MULTIPLY', math_('SUBTRACT', noise(4.5, 6), .36), 4)); col = mix(math_('MULTIPLY', wear, .75), col, (.62, .64, .64))
        chips = math_('MULTIPLY', math_('SUBTRACT', noise(7, 8), .66), 30); col = mix(math_('MULTIPLY', chips, .6), col, (.16, .15, .14))
        mud = math_('MULTIPLY', math_('SUBTRACT', 1.0, math_('DIVIDE', sep.outputs['Z'], 2.6, False), False), noise(2.4)); col = mix(math_('MULTIPLY', mud, .85), col, (.17, .11, .06))
    ao = new('ShaderNodeAmbientOcclusion'); ao.samples = 12; ao.inputs['Distance'].default_value = 1.1; col = mix(math_('POWER', ao.outputs['AO'], 1.25), tuple(v * .13 for v in c), col)
    e = new('ShaderNodeEmission'); K.new(col, e.inputs[0]); out = new('ShaderNodeOutputMaterial'); K.new(e.outputs[0], out.inputs[0]); t = new('ShaderNodeTexImage'); t.image = img; N.active = t; t.select = True
for m, c in zip(MATS, [*TINT, (.10, .30, .48)]): paint(m, c, m.name == 'glass')
bpy.ops.object.bake(type='EMIT', margin=6, use_clear=True); img.pack()
def final(name, rough, metal):
    m = bpy.data.materials.new(name); m.use_nodes = True; N, K = m.node_tree.nodes, m.node_tree.links; p = N['Principled BSDF']; t = N.new('ShaderNodeTexImage'); t.image = img; K.new(t.outputs[0], p.inputs['Base Color']); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal; return m
hull_, glass_ = final('mech-hull', .55, .25), final('mech-glass', .12, .1)
for o in objs:
    idx = [1 if f.material_index == GLASS else 0 for f in o.data.polygons]; o.data.materials.clear(); o.data.materials.append(hull_)
    if any(idx): o.data.materials.append(glass_)
    for f, i in zip(o.data.polygons, idx): f.material_index = i
os.makedirs(OUT, exist_ok=True); file = os.path.join(OUT, 'mech-scout.glb')
bpy.ops.export_scene.gltf(filepath=file, export_format='GLB', export_yup=True, export_animations=False, export_image_format='JPEG', export_jpeg_quality=90, use_selection=False); print(file, os.path.getsize(file))

show = os.environ.get('RABBLINGS_SHOW')
if show:
    scene.cycles.samples = 40; scene.render.resolution_x = scene.render.resolution_y = 640; scene.render.film_transparent = False; scene.world.use_nodes = True; scene.world.node_tree.nodes['Background'].inputs[0].default_value = (.5, .55, .6, 1); scene.view_settings.view_transform = 'Standard'
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3; sun.rotation_euler = (math.radians(40), math.radians(-25), 0); scene.collection.objects.link(sun)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 11.5; scene.collection.objects.link(cam); scene.camera = cam
    for i, d in enumerate(((0, 1, .05), (-1, 0, .05), (0, -1, .05), (-.8, 1, .8))): d = Vector(d).normalized(); cam.location = Vector((0, .2, 4.8)) + d * 30; cam.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); scene.render.filepath = f'{show}/mech{i}.png'; bpy.ops.render.render(write_still=True)
