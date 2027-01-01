"""Rabblings Engine: the workshop behind our machine and building models for Blender (5.x): blocks, tubes and joints put together by numbers, one baked picture
(paint, panel lines, worn edges, grime in the corners), and the export for the engine. Used by rabblings_mech.py and rabblings_town.py."""
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix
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

def bar(p, a, b, w, d0, d1, mat=STEEL, bevel=.09, over=.0):
    """a limb's casing from a to b, d0 deep at a, d1 at b"""
    a, b = Vector(a), Vector(b); v = b - a; L = v.length + over; q = bmesh.new(); bmesh.ops.create_cube(q, size=1)
    for t in q.verts: t.co = Vector((t.co.x * w * (1 if t.co.z < 0 else .86), t.co.y * (d0 if t.co.z < 0 else d1), t.co.z * L))
    bmesh.ops.bevel(q, geom=q.edges[:], offset=bevel, segments=1, affect='EDGES'); z = v.normalized(); x = Vector((1, 0, 0)); y = z.cross(x).normalized(); m = Matrix((x, y, z)).transposed().to_4x4()
    p.add(q, Matrix.Translation((a + b) / 2) @ m, mat)

def triangles(objs): return sum(sum(len(f.vertices) - 2 for f in o.data.polygons) for o in objs)

def bake(objs, name, size=1024, tint=TINT, glass=(.10, .30, .48), mud_=True, unit=1., panels=(('X', .55, .27), ('Y', .62, .1), ('Z', .58, .21)), gap=.003):
    """one picture for all of them, and two materials that use it: <name>-hull and <name>-glass. unit: how many units of the model make a metre"""
    for o in bpy.data.objects: o.select_set(o.type == 'MESH')
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=gap); bpy.ops.object.mode_set(mode='OBJECT')
    img = bpy.data.images.new(name, size, size); scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'; scene.cycles.samples = 24; scene.cycles.use_denoising = False; scene.world = bpy.data.worlds.new('w')
    def paint(m, c, clear=False):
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
            n = new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale / unit; n.inputs['Detail'].default_value = detail; K.new(pos, n.inputs['Vector']); return n.outputs[0]
        geo = new('ShaderNodeNewGeometry'); pos = geo.outputs['Position']; sep = new('ShaderNodeSeparateXYZ'); K.new(pos, sep.inputs[0]); nor = new('ShaderNodeSeparateXYZ'); K.new(geo.outputs['True Normal'], nor.inputs[0])
        light = tuple(min(1, v * 1.5 + .05) for v in c); dark = tuple(v * .68 for v in c); col = mix(noise(1.1), dark, light)
        if not clear:
            # panel lines: thin dark joints where the machine's own planes cut it, not on the faces that lie along the plane
            for ax, step, off in panels:
                d = math_('ABSOLUTE', math_('SUBTRACT', math_('FRACT', math_('ADD', math_('DIVIDE', sep.outputs[ax], step, False), off + 9, False), clamp=False), .5, False), clamp=False); line = math_('LESS_THAN', d, .016); flat = math_('LESS_THAN', math_('ABSOLUTE', nor.outputs[ax], clamp=False), .6); col = mix(math_('MULTIPLY', math_('MULTIPLY', line, flat), .6), col, (.02, .022, .026))
            bev = new('ShaderNodeBevel'); bev.samples = 8; bev.inputs['Radius'].default_value = .05 * unit; dot = new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'; K.new(bev.outputs[0], dot.inputs[0]); K.new(geo.outputs['True Normal'], dot.inputs[1])
            wear = math_('MULTIPLY', math_('MULTIPLY', math_('SUBTRACT', .985, dot.outputs['Value']), 9), math_('MULTIPLY', math_('SUBTRACT', noise(4.5, 6), .36), 4)); col = mix(math_('MULTIPLY', wear, .75), col, (.62, .64, .64))
            chips = math_('MULTIPLY', math_('SUBTRACT', noise(7, 8), .66), 30); col = mix(math_('MULTIPLY', chips, .6), col, (.16, .15, .14))
            mud = math_('MULTIPLY', math_('SUBTRACT', 1.0, math_('DIVIDE', sep.outputs['Z'], 2.6, False), False), noise(2.4)) if mud_ else None; col = mix(math_('MULTIPLY', mud, .85), col, (.17, .11, .06)) if mud_ else col
        ao = new('ShaderNodeAmbientOcclusion'); ao.samples = 12; ao.inputs['Distance'].default_value = 1.1 * unit; col = mix(math_('POWER', ao.outputs['AO'], 1.25), tuple(v * .13 for v in c), col)
        e = new('ShaderNodeEmission'); K.new(col, e.inputs[0]); out = new('ShaderNodeOutputMaterial'); K.new(e.outputs[0], out.inputs[0]); t = new('ShaderNodeTexImage'); t.image = img; N.active = t; t.select = True
    for m, c in zip(MATS, [*tint, glass]): paint(m, c, m.name == 'glass')
    bpy.ops.object.bake(type='EMIT', margin=6, use_clear=True); img.pack()
    def final(name, rough, metal):
        m = bpy.data.materials.new(name); m.use_nodes = True; N, K = m.node_tree.nodes, m.node_tree.links; p = N['Principled BSDF']; t = N.new('ShaderNodeTexImage'); t.image = img; K.new(t.outputs[0], p.inputs['Base Color']); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal; return m
    hull_, glass_ = final(name + '-hull', .55, .25), final(name + '-glass', .12, .1)
    for o in objs:
        idx = [1 if f.material_index == GLASS else 0 for f in o.data.polygons]; o.data.materials.clear(); o.data.materials.append(hull_)
        if any(idx): o.data.materials.append(glass_)
        for f, i in zip(o.data.polygons, idx): f.material_index = i

def save(file):
    os.makedirs(os.path.dirname(file), exist_ok=True); bpy.ops.export_scene.gltf(filepath=file, export_format='GLB', export_yup=True, export_animations=False, export_image_format='JPEG', export_jpeg_quality=90, use_selection=False); print('saved', file, os.path.getsize(file))

def show(views, name, centre, wide, px=640):
    """pictures of it, to look at: RABBLINGS_SHOW=folder"""
    folder = os.environ.get('RABBLINGS_SHOW')
    if not folder: return
    scene.cycles.samples = 40; scene.render.resolution_x = scene.render.resolution_y = px; scene.render.film_transparent = False; scene.world.use_nodes = True; scene.world.node_tree.nodes['Background'].inputs[0].default_value = (.5, .55, .6, 1); scene.view_settings.view_transform = 'Standard'
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3; sun.rotation_euler = (math.radians(40), math.radians(-25), 0); scene.collection.objects.link(sun)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = wide; scene.collection.objects.link(cam); scene.camera = cam
    for i, d in enumerate(views): d = Vector(d).normalized(); cam.location = Vector(centre) + d * 60; cam.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); scene.render.filepath = f'{folder}/{name}{i}.png'; bpy.ops.render.render(write_still=True)
