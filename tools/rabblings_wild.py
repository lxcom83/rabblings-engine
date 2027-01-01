"""Rabblings Engine: trees, bushes and boulders for Blender (5.x). Our own code and shapes; leaves and stone from Gemini's ground pictures, made for Rabblings
(the forest seen from above, much smaller, makes the clumps of leaves).
  python3 tools/rabblings_wild.py <leaf.png> <stone.png> [out folder]     -> wild.glb: tree_a, tree_b, tree_c, bush, rock_a, rock_b, rock_c
Each is one unit in radius, its origin in the middle of its foot; the engine gives each its size, turn and tint (render/wild3d.js). Few triangles: a wood has hundreds."""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rabblings_parts import *
from mathutils import noise
leaf, stone = (bpy.data.images.load(os.path.abspath(p)) for p in sys.argv[1:3])
OUT = sys.argv[3] if len(sys.argv) > 3 else os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'art', 'land')
mats = {n: bpy.data.materials.new(n) for n in ('leaf', 'bark', 'stone')}; objs = []; n = 0
def start(name):
    global n; o = Vector(((n % 4) * 5, (n // 4) * 5, 0)); n += 1; return bmesh.new(), o, name
def end(b, o, name, ms):
    bmesh.ops.recalc_face_normals(b, faces=b.faces[:]); me = bpy.data.meshes.new(name); b.to_mesh(me); b.free(); ob = bpy.data.objects.new(name, me); scene.collection.objects.link(ob); ob.location = o
    for m in ms: me.materials.append(mats[m])
    objs.append(ob); return ob
def blob(b, c, r, seed, sub=2, squash=.85, rough=.3, flat_bottom=.5):
    q = bmesh.new()
    if sub == 2 and squash != .78: bmesh.ops.create_uvsphere(q, u_segments=12, v_segments=8, radius=1)
    else: bmesh.ops.create_icosphere(q, subdivisions=sub, radius=1)
    for v in q.verts:
        d = v.co.normalized(); k = 1 + rough * noise.noise(d * 1.9 + Vector((seed * 7.1, 3, 1))) + rough * .6 * noise.noise(d * 4.2 + Vector((seed * 3.3, 0, 5))); z = d.z * squash * k
        if z < 0: z *= flat_bottom
        v.co = Vector((d.x * k * r + c[0], d.y * k * r + c[1], z * r + c[2]))
    for f in q.faces: f.smooth = True
    me = bpy.data.meshes.new('t'); q.to_mesh(me); q.free(); b.from_mesh(me); bpy.data.meshes.remove(me)
def trunk(b, h, r, mat=1):
    q = bmesh.new(); bmesh.ops.create_cone(q, segments=6, radius1=r * 1.5, radius2=r, depth=h); base = len(b.faces); q.transform(Matrix.Translation((0, 0, h / 2))); me = bpy.data.meshes.new('t'); q.to_mesh(me); q.free(); b.from_mesh(me); bpy.data.meshes.remove(me); b.faces.ensure_lookup_table()
    for f in b.faces[base:]: f.material_index = mat; f.smooth = True
b, o, name = start('tree_a'); blob(b, (0, 0, 1.5), .98, 1); trunk(b, .9, .13); end(b, o, name, ('leaf', 'bark'))
b, o, name = start('tree_b'); blob(b, (.12, .05, 1.25), .82, 2, 2, .8); blob(b, (-.3, -.2, 1.85), .58, 3, 1, .9); trunk(b, .9, .14); end(b, o, name, ('leaf', 'bark'))
b, o, name = start('tree_c'); blob(b, (0, 0, 1.15), .95, 4, 2, .62); blob(b, (.05, .1, 1.8), .62, 5, 1, 1.0); trunk(b, .8, .12); end(b, o, name, ('leaf', 'bark'))
b, o, name = start('bush'); blob(b, (0, 0, .35), .95, 6, 2, .8, .34, .35); end(b, o, name, ('leaf', 'bark'))
for i, nm in enumerate('abc'):   # boulders: lumps cut by a few flat planes
    b, o, name = start('rock_' + nm); rnd = random.Random(i + 11); blob(b, (0, 0, .12), .98, 20 + i, 3 if i < 2 else 2, .78, .22, .3); cuts = []
    for _ in range(9): a = rnd.random() * math.tau; e = rnd.random() * 1.25; cuts.append((Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e))), .74 + rnd.random() * .14))
    for v in b.verts:
        for d, m in cuts:
            k = Vector((v.co.x, v.co.y, (v.co.z - .1) * 1.25)).dot(d)
            if k > m: v.co -= Vector((d.x, d.y, d.z / 1.25)) * (k - m)
    for f in b.faces: f.smooth = False
    end(b, o, name, ('stone',))
for ob in objs: print(ob.name, triangles([ob]))
for ob in bpy.data.objects: ob.select_set(True)
bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(70), island_margin=.004); bpy.ops.object.mode_set(mode='OBJECT')
img = bpy.data.images.new('wild', 1024, 1024); scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'; scene.cycles.samples = 32; scene.cycles.use_denoising = False; scene.world = bpy.data.worlds.new('w')
def skin(m, pic, scale, low, high, flat=None):
    """the picture laid on from six sides, darker below and in the folds, lighter on top"""
    m.use_nodes = True; N, K = m.node_tree.nodes, m.node_tree.links; N.clear(); new = N.new; co = new('ShaderNodeTexCoord'); mp = new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale,) * 3; mp.inputs['Location'].default_value = (.29, .23, .31); K.new(co.outputs['Object'], mp.inputs[0])
    if pic: t = new('ShaderNodeTexImage'); t.image = pic; t.projection = 'BOX'; t.projection_blend = .35; K.new(mp.outputs[0], t.inputs[0]); col = t.outputs[0]
    else: t = new('ShaderNodeRGB'); t.outputs[0].default_value = (*flat, 1); col = t.outputs[0]
    sep = new('ShaderNodeSeparateXYZ'); K.new(co.outputs['Object'], sep.inputs[0]); ramp = new('ShaderNodeMapRange'); K.new(sep.outputs[2], ramp.inputs[0]); ramp.inputs[1].default_value = .1; ramp.inputs[2].default_value = 2.1 if pic == leaf else .8; ramp.inputs[3].default_value = low; ramp.inputs[4].default_value = high
    ao = new('ShaderNodeAmbientOcclusion'); ao.samples = 16; ao.inputs['Distance'].default_value = .7; mul = new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; K.new(ramp.outputs[0], mul.inputs[0]); pw = new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 1.1; K.new(ao.outputs['AO'], pw.inputs[0]); K.new(pw.outputs[0], mul.inputs[1])
    e = new('ShaderNodeEmission'); K.new(col, e.inputs[0]); K.new(mul.outputs[0], e.inputs[1]); out = new('ShaderNodeOutputMaterial'); K.new(e.outputs[0], out.inputs[0]); t = new('ShaderNodeTexImage'); t.image = img; N.active = t; t.select = True
skin(mats['leaf'], leaf, .5, .5, 1.5); skin(mats['stone'], stone, .55, .34, .92); skin(mats['bark'], None, 1, .8, 1, (.09, .055, .03))
bpy.ops.object.bake(type='EMIT', margin=6, use_clear=True); img.pack()
m = bpy.data.materials.new('wild'); m.use_nodes = True; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; m.node_tree.links.new(t.outputs[0], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
for ob in objs:
    for f in ob.data.polygons: f.material_index = 0
    ob.data.materials.clear(); ob.data.materials.append(m)
show(((-.5, -1, .8),), 'wild', (7.5, 2.5, .8), 21, 1100)
for ob in objs: ob.location = (0, 0, 0)
save(os.path.join(OUT, 'wild.glb'))
