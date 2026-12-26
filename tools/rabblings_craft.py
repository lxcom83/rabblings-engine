"""Rabblings Engine: the Earth Defence craft builder for Blender (5.x). Our own code and our own designs.

Builds our human craft (a jet interceptor and a tilt-rotor transport) and our UFOs (four sizes, each with a crashed copy)
from blocks of numbers, paints them with a few flat materials, checks them and exports them for the engine:
  <slug>.glb        a few thousand triangles, the moving parts as separate named objects
It runs headless:  python3 tools/rabblings_craft.py [-- kestrel heron mote warden harrow bastion]   (none: all)
The files go to RABBLINGS_EXPORT if set, else edefence/models/ beside this folder.

The engine's rules, the same as tools/rabblings_plane.py's:
  - metres; in Blender the nose points along +Y, the right wing along +X, the top along +Z (exported Y-up, so in the game
    the nose faces -Z and the top is +Y). A UFO's "nose" is the way it flies when it has one (the Harrow's long axis).
  - the root object sits at the centre; each moving part is its own child object, its origin on its hinge or axle,
    turning about its own X axis:
      aileron_l, aileron_r, flaps, elevator, rudder   (the jet's control surfaces, as flight/planemodel.js moves them)
      gear_l, gear_r, gear_n   wheels, hidden by the game when they are up
      hp_1 .. hp_N             a missile on each hardpoint, hidden by the game when it is fired
      nacelle_l, nacelle_r     the transport's engines, tilting from forward (0) to straight up (90 degrees)
      rotor_l, rotor_r         its rotors, spinning about their own X axis (the shaft)
      spin                     a UFO's ring or rim, turning slowly about the up axis (Blender Z, the game's Y)
  - materials by name: <slug>-hull, -hull2 (the second colour), -dark, -glass, -glow (lit panels the game makes pulse),
    -burner (the jet's nozzles, brighter with the throttle), -emblem (our Earth Defence badge), -scorch (a wreck's burns)
  - a crashed copy (<slug>-wreck.glb) has its origin on the ground it lies on, part of it below
  - no Draco compression (the engine's loader does not read it), nothing double-sided
Our own designs throughout: no shape is any game's. The badge is our own: a globe ringed in white on blue, a gold chevron
across it. No real insignia anywhere.
"""
import bpy, bmesh, math, os, random, sys
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rabblings_plane as RP

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
COL = None
MATS = {}

# ------------------------------------------------------------------ helpers
def collection(slug):
    global COL
    for o in [o for o in bpy.data.objects if o.get('rabblings_slug') == slug]: bpy.data.objects.remove(o, do_unlink=True)
    COL = bpy.data.collections.get(slug) or bpy.data.collections.new(slug)
    if COL.name not in bpy.context.scene.collection.children: bpy.context.scene.collection.children.link(COL)
    RP.COL = COL

def srgb(c): return tuple((v/255)**2.2 for v in c) + (1,)

def material(slug, kind, colour, rough=.5, metal=.2, glow=None, alpha=None, image=None):
    name = slug + '-' + kind
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    try: m.use_nodes = True
    except Exception: pass
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = srgb(colour); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if glow is not None:
        b.inputs['Emission Color'].default_value = srgb(glow); b.inputs['Emission Strength'].default_value = 1.0
    if alpha is not None:
        b.inputs['Alpha'].default_value = alpha
        try: m.surface_render_method = 'BLENDED'
        except Exception: pass
    if image is not None:
        tx = m.node_tree.nodes.get('badge') or m.node_tree.nodes.new('ShaderNodeTexImage'); tx.name = 'badge'; tx.image = image
        m.node_tree.links.new(tx.outputs['Color'], b.inputs['Base Color'])
        uvn = m.node_tree.nodes.get('uv') or m.node_tree.nodes.new('ShaderNodeUVMap'); uvn.name = 'uv'; uvn.uv_map = 'UVMap'
        m.node_tree.links.new(uvn.outputs['UV'], tx.inputs['Vector'])
    m.use_backface_culling = True
    MATS[name] = m
    return m

def put(ob, *mats):
    """give the object its materials, the first on every face"""
    ob.data.materials.clear()
    for m in mats: ob.data.materials.append(m)
    return ob

def by_faces(ob, pick):
    """choose each face's material slot: pick(centre, normal) -> slot index"""
    me = ob.data
    for p in me.polygons: p.material_index = pick(Vector(p.center), Vector(p.normal))
    return ob

def lathe(name, prof, seg=48, z0=0.0, cap=True, x0=0.0, y0=0.0):
    """a shape turned about the up axis: prof is [(radius, height)], top to bottom or bottom to top"""
    loops = []
    for r, z in prof:
        loops.append([(x0 + max(r, .002)*math.cos(2*math.pi*k/seg), y0 + max(r, .002)*math.sin(2*math.pi*k/seg), z0+z) for k in range(seg)])
    return RP.loft(name, loops, cap)

def ring_band(name, r0, r1, z0, z1, seg=48, x0=0.0, y0=0.0):
    """a flat-sided band round the up axis: outer face, top and bottom, inner face"""
    return lathe(name, [(r0, z1), (r1, z1), (r1, z0), (r0, z0), (r0, z1)], seg, 0, False, x0, y0)

def ellipsoid(name, c, r, seg=16, rings=10):
    loops = []
    for i in range(1, rings):
        a = math.pi*i/rings; z = -math.cos(a); s = math.sin(a)
        loops.append([(c[0] + r[0]*s*math.cos(2*math.pi*k/seg), c[1] + r[1]*s*math.sin(2*math.pi*k/seg), c[2] + r[2]*z) for k in range(seg)])
    ob = RP.loft(name, loops, True); return ob

def tris(o):
    return sum(len(p.vertices)-2 for p in o.data.polygons)

def tag(obs, slug):
    for o in obs: o['rabblings_slug'] = slug

def superellipse(y, hw, zt, zb, n=24, e=2.4):
    zc = (zt+zb)/2; hh = (zt-zb)/2; pts = []; k = 2/e
    for i in range(n):
        a = 2*math.pi*i/n; ca, sa = math.cos(a), math.sin(a)
        pts.append((hw*math.copysign(abs(ca)**k, ca), y, zc + hh*math.copysign(abs(sa)**k, sa)))
    return pts

def fuselage(name, stations, n=24, sub=2):
    fine = []
    for a, b in zip(stations, stations[1:]):
        for k in range(sub): t = k/sub; fine.append(tuple(a[j] + (b[j]-a[j])*t for j in range(len(a))))
    fine.append(stations[-1])
    return RP.loft(name, [superellipse(q[0], q[1], q[2], q[3], n, q[4] if len(q) > 4 else 2.4) for q in fine])

def wing(name, side, root, tip, a=0.0, b=1.0, steps=4, n=14):
    """a lifting surface from its root section to its tip section. Each is (x across, leading edge y, chord, z, thickness).
    a..b is the part of the chord made (a control surface is the back of it)."""
    loops = []
    for i in range(steps):
        t = i/(steps-1); x, le, c, z, th = (root[j] + (tip[j]-root[j])*t for j in range(5))
        loops.append([(side*x, le - u*c, z + w*c) for u, w in RP.section(th, 0.0, a, b, n)])
    return RP.loft(name, loops)

def fin(name, root, tip, cant, side=1, a=0.0, b=1.0, steps=3, n=12, t0=0.0, t1=1.0):
    """an upright surface: root and tip are (x, leading edge y, chord, z, thickness); cant leans it out, degrees;
    t0..t1 the part of its height made (a rudder that starts above the root)"""
    loops = []; ca = math.radians(cant)
    d = Vector((side*math.sin(ca), 0, math.cos(ca))); nrm = Vector((math.cos(ca), 0, -side*math.sin(ca)))
    base = Vector((side*root[0], 0, root[3]))
    for i in range(steps):
        t = t0 + (t1-t0)*i/(steps-1); x, le, c, z, th = (root[j] + (tip[j]-root[j])*t for j in range(5))
        P = base + d*(z - root[3])
        loops.append([tuple(P + Vector((0, le - u*c, 0)) + nrm*(w*c)) for u, w in RP.section(th, 0.0, a, b, n)])
    return RP.loft(name, loops)

def stick(obs, origin, direction):
    """where a ray first meets one of these objects (made in place, not moved): (point, normal) or None"""
    bpy.context.view_layer.update(); best = None
    for o in obs:
        ok, loc, nor, _ = o.ray_cast(Vector(origin), Vector(direction).normalized())
        if ok and (best is None or (loc - Vector(origin)).length < (best[0] - Vector(origin)).length): best = (loc.copy(), nor.copy())
    return best

def hinge_line(root, tip, cut, side=1):
    p0 = Vector((side*root[0], root[1] - cut*root[2], root[3])); p1 = Vector((side*tip[0], tip[1] - cut*tip[2], tip[3])); return p0, p1

def disc_decal(name, centre, normal, radius, mat, up=(0, 1, 0), seg=24):
    """a flat round badge just off a surface, its picture laid on it the right way up"""
    N = Vector(normal).normalized(); U = Vector(up); U = (U - N*U.dot(N)).normalized(); V = N.cross(U)
    me = bpy.data.meshes.new(name); bm = bmesh.new(); uv = bm.loops.layers.uv.new('UVMap')
    c = Vector(centre) + N*.025; ring = []
    for k in range(seg):
        a = 2*math.pi*k/seg; ring.append(bm.verts.new(c + (V*math.cos(a) + U*math.sin(a))*radius))
    f = bm.faces.new(ring)
    for l in f.loops:
        d = l.vert.co - c; l[uv].uv = (.5 + d.dot(V)/radius*.5, .5 + d.dot(U)/radius*.5)
    bm.normal_update()
    if f.normal.dot(N) < 0: f.normal_flip()
    bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new(name, me); COL.objects.link(ob); put(ob, mat); return ob

def badge_image():
    """our Earth Defence badge, drawn here: a blue field, a white ring, a pale globe with its lines, a gold chevron"""
    name = 'ed-badge'
    if name in bpy.data.images: return bpy.data.images[name]
    import numpy as np
    N = 256; y, x = np.mgrid[0:N, 0:N]; u = (x+.5)/N*2-1; v = (y+.5)/N*2-1; r = np.hypot(u, v)
    img = np.zeros((N, N, 4), np.float32); img[..., 3] = 1
    def paint(mask, c):
        for i in range(3): img[..., i] = np.where(mask, c[i]/255, img[..., i])
    paint(r <= 1.0, (22, 40, 92)); paint((r > .80) & (r <= .90), (236, 238, 240))
    g = r <= .62; paint(g, (96, 150, 196))
    lines = (np.abs(v) < .025) | (np.abs(np.hypot(u/.55, v) - 1.0) < .04) | (np.abs(u) < .025) | (np.abs(np.hypot(u/.25, v)-1) < .05)
    paint(g & lines, (232, 240, 246))
    # a gold chevron, pointing up, across the lower globe
    t = .085; ch = (np.abs(v - (-.18 + .55*np.abs(u))) < t) & (np.abs(u) < .70)
    paint(ch & (r < .80), (226, 176, 52))
    im = bpy.data.images.new(name, N, N); im.pixels.foreach_set(img.ravel()); im.pack(); return im

def finish(slug, root, parts, body, folder, want_tris, length=None, span=None):
    for o in [body] + list(parts.values()):
        if o.parent is None and o is not root: o.parent = root
    for o in [root, body] + list(parts.values()): o['rabblings_slug'] = slug
    n = tris(body) + sum(tris(o) for o in parts.values())
    pts = [o.matrix_world @ v.co for o in [body] + list(parts.values()) for v in o.data.vertices]
    xs = [p.x for p in pts]; ys = [p.y for p in pts]; zs = [p.z for p in pts]
    sz = (max(xs)-min(xs), max(ys)-min(ys), max(zs)-min(zs))
    ok = want_tris[0] <= n <= want_tris[1]
    if length: ok = ok and abs(sz[1]-length) < .1*length
    if span: ok = ok and abs(sz[0]-span) < .1*span
    print(f'  {slug}: width {sz[0]:.1f} m, length {sz[1]:.1f} m, height {sz[2]:.1f} m, triangles {n}, parts {sorted(parts)} -> {"OK" if ok else "NOT OK"}')
    if not ok: raise SystemExit(slug + ': not exported, fix the numbers first')
    os.makedirs(folder, exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in [root, body] + list(parts.values()): o.select_set(True)
    bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(filepath=os.path.join(folder, slug + '.glb'), export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
                              export_materials='EXPORT', export_cameras=False, export_lights=False, export_animations=False, export_image_format='JPEG', export_jpeg_quality=90)
    return n

def new_root(slug):
    root = bpy.data.objects.new(slug, None); COL.objects.link(root); return root

# ------------------------------------------------------------------ the ED-2 Kestrel: a twin-engine swept-wing interceptor
KESTREL = {'slug': 'ed-kestrel', 'span': 12.6, 'length': 18.4,
           'hull': (150, 156, 162), 'hull2': (96, 104, 114), 'dark': (34, 36, 40), 'stripe': (214, 168, 46)}

def build_kestrel(S, folder):
    slug = S['slug']; collection(slug); root = new_root(slug); parts = {}; bits = []
    hull = material(slug, 'hull', S['hull'], .55, .25); hull2 = material(slug, 'hull2', S['hull2'], .6, .2)
    dark = material(slug, 'dark', S['dark'], .7, .4); glass = material(slug, 'glass', (60, 80, 96), .05, 0, alpha=.4)
    burner = material(slug, 'burner', (60, 30, 10), .9, 0, glow=(255, 140, 40)); stripe = material(slug, 'stripe', S['stripe'], .5, .1)
    emblem = material(slug, 'emblem', (255, 255, 255), .6, 0, image=badge_image())
    two = lambda ob: by_faces(put(ob, hull, hull2), lambda c, n: 1 if n.z > .3 else 0)
    # the body: a pointed radome, the cockpit, wide shoulders over the intakes, the engines side by side behind
    st = [(9.30, .02, .05, -.04, 2.0), (8.70, .24, .22, -.22, 2.0), (7.60, .44, .40, -.38, 2.1), (6.40, .58, .58, -.48, 2.2),
          (5.20, .70, .66, -.56, 2.3), (4.20, .90, .64, -.62, 2.6), (3.00, 1.40, .58, -.66, 3.2), (1.40, 1.62, .55, -.68, 3.6),
          (-.80, 1.66, .52, -.66, 3.8), (-3.20, 1.62, .48, -.60, 3.8), (-5.60, 1.52, .44, -.54, 3.4), (-7.60, 1.36, .40, -.48, 3.0),
          (-8.60, 1.24, .38, -.44, 2.8)]
    bits.append(two(fuselage('fuselage', st, 28, 2)))
    # the radome's tip a darker grey
    bits.append(put(fuselage('radome', [(9.42, .01, .03, -.02, 2.0), (9.10, .14, .13, -.11, 2.0), (8.85, .20, .18, -.17, 2.0)], 16, 1), dark))
    # intakes: square mouths under the shoulders, a dark face in each
    for side in (1, -1):
        ob = RP.box('intake', (side*1.20, 2.9, -.30), (.78, 2.6, .86), .92); bits.append(two(ob))
        ob = RP.box('mouth', (side*1.20, 4.21, -.30), (.62, .02, .70)); bits.append(put(ob, dark))
        # the nozzles, with the burner's glow inside
        ob = RP.cylinder('nozzle', (side*.72, -8.3, -.05), (side*.72, -9.25, -.05), .58, 18, .50); bits.append(put(ob, dark))
        ob = RP.cylinder('flame', (side*.72, -9.0, -.05), (side*.72, -9.22, -.05), .44, 18, .44); bits.append(put(ob, burner))
    # the canopy
    can = []
    for y, w, h in ((6.9, .05, .52), (6.4, .40, .66), (5.6, .52, .86), (4.7, .52, .92), (3.9, .44, .80), (3.2, .10, .62)):
        can.append([(w*math.cos(math.pi*k/12), y, .40 + (h-.40)*math.sin(math.pi*k/12)) for k in range(13)])
    ob = RP.loft('canopy', can); bits.append(put(ob, glass))
    # the wings: 42 degrees back at the leading edge, a long root along the body, with a strake ahead of it
    Wr = (1.45, 1.80, 5.40, -.10, .055); Wt = (6.30, -2.55, 1.40, -.18, .04)
    cut = lambda t: tuple(Wr[j] + (Wt[j]-Wr[j])*t for j in range(5))
    a0, a1, f1 = .55, .92, .50
    for side in (1, -1):
        bits.append(two(wing('wing', side, Wr, cut(f1), 0, .78, 3)))
        bits.append(two(wing('wing', side, cut(f1), cut(a0), 0, 1, 2)))
        bits.append(two(wing('wing', side, cut(a0), cut(a1), 0, .76, 3)))
        bits.append(two(wing('wing', side, cut(a1), Wt, 0, 1, 2)))
        bits.append(put(wing('tipband', side, cut(.97), Wt, 0, 1, 2), stripe))
        # the strake (LERX), thin, blending into the shoulders
        bits.append(two(wing('strake', side, (.95, 5.6, 4.2, -.02, .03), (1.55, 2.0, .9, -.08, .03), 0, 1, 2)))
    def control(name, sides, root, tip, c, zhint=(0, 0, 1)):
        obs = [two(wing(name, s, root, tip, c, 1, 3)) for s in sides]
        if len(obs) > 1: ob = RP.join(name, obs)
        else: ob = obs[0]
        p0, p1 = hinge_line(root, tip, c, sides[0])
        if len(sides) > 1: p0 = Vector((-p1.x, p1.y, p1.z)); ax = p1-p0; at = (p0+p1)/2
        else: ax = (p1-p0) if sides[0] > 0 else (p1-p0); at = p0
        RP.pivot(ob, at, ax, zhint); return ob
    parts['flaps'] = control('flaps', [1, -1], Wr, cut(f1), .78)
    parts['aileron_r'] = control('aileron_r', [1], cut(a0), cut(a1), .76)
    parts['aileron_l'] = control('aileron_l', [-1], cut(a0), cut(a1), .76)
    # all-moving tailplanes behind the wing, a little below it
    Tr = (1.30, -6.10, 2.70, -.22, .04); Tt = (4.10, -8.20, 1.00, -.28, .035)
    tl = [two(wing('tail', s, Tr, Tt, 0, 1, 3)) for s in (1, -1)]
    el = RP.join('elevator', tl); RP.pivot(el, (0, -7.0, -.24), (1, 0, 0)); parts['elevator'] = el
    # twin fins, canted out, with their rudders made as one part
    Fr = (1.05, -4.60, 3.60, .45, .045); Ft = (1.05, -7.30, 1.30, 3.55, .04)
    rud = []
    for side in (1, -1):
        bits.append(two(fin('fin', Fr, Ft, 18, side, 0, 1, 2, 12, 0, .15)))
        bits.append(two(fin('fin', Fr, Ft, 18, side, 0, .72, 3, 12, .15, .86)))
        rud.append(two(fin('rudder', Fr, Ft, 18, side, .72, 1, 3, 12, .15, .86)))
        # a gold band at each fin's top
        bits.append(put(fin('finband', Fr, Ft, 18, side, 0, 1, 2, 12, .86, 1.0), stripe))
    ob = RP.join('rudder', rud); RP.pivot(ob, (0, -6.3, 1.0), (0, 0, 1), (0, -1, 0)); parts['rudder'] = ob
    # missiles on four pylons under the wings: each its own part, hidden when it is fired
    def missile(name, at, L, r, fins=True):
        x, y, z = at; obs = [RP.cylinder(name, (x, y+L*.45, z), (x, y-L*.5, z), r, 10)]
        obs.append(put(RP.cylinder('seeker', (x, y+L*.45, z), (x, y+L*.55, z), r, 10, .01), dark))
        obs.append(put(RP.box('pylon', (x, y-.1, z+r+.12), (.06, L*.45, .24)), hull))
        if fins:
            for a in range(4):
                c, s = math.cos(math.pi/4 + a*math.pi/2), math.sin(math.pi/4 + a*math.pi/2)
                obs.append(put(RP.box('fin', (x + c*r*1.6, y-L*.42, z + s*r*1.6), (.03 if abs(c) < .2 else r*1.4, .32, r*1.4 if abs(c) < .2 else .03)), hull2))
        white = bpy.data.materials.get(slug+'-mwhite') or material(slug, 'mwhite', (226, 228, 226), .5, .1)
        for o in obs:
            if not o.data.materials: put(o, white)
        ob = RP.join(name, obs); return ob
    for k, (x, L, r) in enumerate(((3.2, 2.9, .07), (-3.2, 2.9, .07), (4.6, 3.7, .095), (-4.6, 3.7, .095))):
        y = Wr[1] - (x if x > 0 else -x - 0)*.0 - (abs(x)-Wr[0])*math.tan(math.radians(42)) - 1.2
        z = -.10 - .45
        ob = missile('hp_%d' % (k+1), (x, y, z), L, r); RP.pivot(ob, (x, y, z), (1, 0, 0)); parts['hp_%d' % (k+1)] = ob
    # wheels: a nose leg and two main legs folding into the body (hidden by the game when they are up)
    tyre = material(slug, 'tyre', (30, 30, 30), .9, 0)
    def leg(name, top, foot, r):
        obs = [put(RP.cylinder('leg', top, foot, .07, 8), dark), put(RP.cylinder('tyre', (foot[0]-.13, foot[1], foot[2]), (foot[0]+.13, foot[1], foot[2]), r, 14), tyre)]
        ob = RP.join(name, obs); RP.pivot(ob, top, (0, 1, 0)); return ob
    parts['gear_n'] = leg('gear_n', (0, 6.2, -.50), (0, 6.3, -1.55), .30)
    parts['gear_r'] = leg('gear_r', (1.45, -1.2, -.62), (1.6, -1.3, -1.52), .40)
    parts['gear_l'] = leg('gear_l', (-1.45, -1.2, -.62), (-1.6, -1.3, -1.52), .40)
    # our badge on the wings and the intakes' sides, and EARTH DEFENCE's gold band round the body
    for side in (1, -1):
        h = stick(bits, (side*4.0, -1.9, 3), (0, 0, -1))
        if h: bits.append(disc_decal('badge', h[0], h[1], .62, emblem))
        h = stick(bits, (side*4, 2.6, -.30), (-side, 0, 0))
        if h: bits.append(disc_decal('badge', h[0], h[1], .30, emblem, (0, 0, 1)))
    bits.append(put(fuselage('band', [(-2.4, 1.675, .53, -.67, 3.8), (-2.9, 1.672, .53, -.67, 3.8)], 28, 1), stripe))
    body = RP.join('body', bits)
    return finish(slug, root, parts, body, folder, (3500, 14000), S['length'], S['span'])

# ------------------------------------------------------------------ the ED-7 Heron: a tilt-rotor transport
HERON = {'slug': 'ed-heron', 'length': 19.8, 'hull': (110, 120, 104), 'hull2': (82, 92, 80), 'dark': (34, 36, 34), 'stripe': (214, 168, 46)}

def build_heron(S, folder):
    slug = S['slug']; collection(slug); root = new_root(slug); parts = {}; bits = []
    hull = material(slug, 'hull', S['hull'], .7, .1); hull2 = material(slug, 'hull2', S['hull2'], .7, .1); dark = material(slug, 'dark', S['dark'], .8, .2)
    glass = material(slug, 'glass', (60, 80, 96), .05, 0, alpha=.45); stripe = material(slug, 'stripe', S['stripe'], .5, .1)
    emblem = material(slug, 'emblem', (255, 255, 255), .6, 0, image=badge_image()); glow = material(slug, 'glow', (40, 60, 40), .5, 0, glow=(140, 255, 160))
    two = lambda ob: by_faces(put(ob, hull, hull2), lambda c, n: 1 if n.z > .35 else 0)
    # a deep, square-sided body, the nose drooped for the view, the tail swept up over the ramp
    st = [(9.90, .06, .10, -.30, 2.0), (9.40, .70, .85, -.95, 2.4), (8.40, 1.05, 1.35, -1.25, 2.8), (6.80, 1.35, 1.65, -1.40, 3.6),
          (4.00, 1.45, 1.75, -1.42, 4.2), (0.00, 1.45, 1.78, -1.42, 4.4), (-3.50, 1.42, 1.76, -1.30, 4.2), (-6.00, 1.20, 1.74, -.40, 3.6),
          (-8.50, .70, 1.70, .70, 3.0), (-9.90, .20, 1.66, 1.30, 2.6)]
    bits.append(two(fuselage('fuselage', st, 28, 2)))
    for side in (1, -1):
        # the cockpit's windows and a row of cabin windows down each side
        ob = RP.box('window', (side*1.0, 8.2, .85), (.9, 1.0, .6)); bits.append(put(ob, glass))
        for k in range(5): bits.append(put(RP.box('cabin', (side*1.455, 4.4 - k*1.6, .55), (.03, .55, .42)), glass))
        # sponsons for the wheels
        bits.append(two(RP.box('sponson', (side*1.62, -.3, -1.0), (.8, 4.6, .9), .85)))
        h = stick(bits[:1], (side*4, -4.6, .65), (-side, 0, 0))
        if h: bits.append(disc_decal('badge', h[0], h[1], .55, emblem, (0, 0, 1)))
    # the high straight wing, a little forward-swept, with the engines at its tips
    Wr = (0.0, 1.60, 2.70, 1.95, .17); Wt = (6.80, 1.75, 2.30, 2.10, .15)
    for side in (1, -1): bits.append(two(wing('wing', side, Wr, Wt, 0, 1, 4)))
    # a tall fin and a tailplane on its top (a T tail)
    Fr = (0, -6.4, 3.4, 1.70, .10); Ft = (0, -8.6, 2.0, 5.30, .09)
    bits.append(two(fin('fin', Fr, Ft, 0, 1, 0, 1, 3)))
    for side in (1, -1):
        bits.append(two(wing('tail', side, (0.0, -7.9, 2.2, 5.30, .08), (3.4, -8.8, 1.2, 5.35, .08), 0, 1, 3)))
        bits.append(put(wing('tailband', side, (3.0, -8.68, 1.32, 5.34, .08), (3.4, -8.8, 1.2, 5.35, .08), 0, 1, 2), stripe))
    # the nacelles, tilting about the wing's span, each carrying its rotor
    for side, nm in ((1, 'r'), (-1, 'l')):
        x = side*7.3
        nac = [two(RP.cylinder('nacelle', (x, 2.9, 2.05), (x, -1.6, 2.05), .62, 16, .48))]
        nac.append(put(RP.cylinder('spinner', (x, 3.6, 2.05), (x, 2.9, 2.05), .05, 16, .45), dark))
        nac.append(put(RP.cylinder('vent', (x, -1.6, 2.05), (x, -1.75, 2.05), .40, 12, .30), glow))
        nob = RP.join('nacelle_' + nm, nac); RP.pivot(nob, (x, 1.0, 2.05), (side, 0, 0)); parts['nacelle_' + nm] = nob
        blades = []
        for k in range(3):
            a = 2*math.pi*k/3 + (0 if side > 0 else math.pi/3)
            d = Vector((math.cos(a), 0, math.sin(a))); tipp = Vector((x, 3.35, 2.05)) + d*3.6; base = Vector((x, 3.35, 2.05)) + d*.4
            blades.append(put(RP.strut('blade', base, tipp, .42, .08, 6), dark))
        rob = RP.join('rotor_' + nm, blades); RP.pivot(rob, (x, 3.35, 2.05), (0, 1, 0), (0, 0, 1)); rob.parent = nob; rob.matrix_parent_inverse = nob.matrix_world.inverted()
        parts['rotor_' + nm] = rob
    # wheels in the sponsons and under the nose
    tyre = material(slug, 'tyre', (30, 30, 30), .9, 0)
    def leg(name, top, foot, r):
        obs = [put(RP.cylinder('leg', top, foot, .08, 8), dark), put(RP.cylinder('tyre', (foot[0]-.16, foot[1], foot[2]), (foot[0]+.16, foot[1], foot[2]), r, 14), tyre)]
        ob = RP.join(name, obs); RP.pivot(ob, top, (0, 1, 0)); return ob
    parts['gear_n'] = leg('gear_n', (0, 7.2, -1.2), (0, 7.3, -2.0), .32)
    parts['gear_r'] = leg('gear_r', (1.62, -.3, -1.3), (1.72, -.3, -2.0), .45)
    parts['gear_l'] = leg('gear_l', (-1.62, -.3, -1.3), (-1.72, -.3, -2.0), .45)
    body = RP.join('body', bits)
    return finish(slug, root, parts, body, folder, (2500, 12000), S['length'])

# ------------------------------------------------------------------ the UFOs
def ufo_mats(slug, hull_c, hull2_c, glow_c, dead=False):
    hull = material(slug, 'hull', hull_c, .4, .3); hull2 = material(slug, 'hull2', hull2_c, .5, .25); dark = material(slug, 'dark', (20, 22, 26), .6, .5)
    if dead: glow = material(slug, 'glow', (40, 14, 10), .8, 0, glow=(120, 34, 18))
    else: glow = material(slug, 'glow', (40, 60, 60), .4, 0, glow=glow_c)
    scorch = material(slug, 'scorch', (16, 14, 12), .95, 0)
    return hull, hull2, dark, glow, scorch

def mote(slug, M, dead):
    """the Mote: a lens 9 m across, a glowing rim that turns, a small lit dome, three pads under it"""
    hull, hull2, dark, glow, scorch = M; bits = []; parts = {}
    top = [(0.0, 1.25), (.9, 1.18), (2.0, .95), (3.1, .60), (4.1, .22), (4.4, .08)]; bot = [(4.4, -.08), (4.0, -.24), (3.0, -.52), (1.8, -.72), (.6, -.82), (0, -.84)]
    ob = lathe('lens', top + bot, 48); by_faces(put(ob, hull, hull2), lambda c, n: 1 if n.z < -.2 and math.hypot(c.x, c.y) < 2.6 else 0); bits.append(ob)
    ob = lathe('dome', [(0, 1.62), (.45, 1.55), (.78, 1.38), (.92, 1.20)], 24); bits.append(put(ob, glow))
    # the rim: a band of panels, every other one lit, turning
    rim = ring_band('rim', 4.30, 4.62, -.10, .10, 48); by_faces(put(rim, dark, glow), lambda c, n: 1 if (int((math.atan2(c.y, c.x)+math.pi)/(2*math.pi)*48)) % 2 == 0 and abs(n.z) < .5 else 0)
    RP.pivot(rim, (0, 0, 0), (0, 0, 1), (0, 1, 0)); parts['spin'] = rim
    for k in range(3):
        a = 2*math.pi*k/3; bits.append(put(lathe('pad', [(0, -.86), (.45, -.86), (.55, -.80)], 12, 0, True, 2.2*math.cos(a), 2.2*math.sin(a)), glow))
    bits.append(put(lathe('emitter', [(.2, -.95), (.7, -.90), (.85, -.84)], 16), glow))
    return bits, parts

def warden(slug, M, dead):
    """the Warden: two saucers 24 m across held apart by a lit drum, three pods round the rim, a stepped crown"""
    hull, hull2, dark, glow, scorch = M; bits = []; parts = {}
    up = [(0, 4.2), (2.0, 4.1), (3.0, 3.6), (4.4, 3.4), (5.0, 2.8), (8.0, 2.2), (10.8, 1.2), (12.0, .55), (11.6, .35), (6.0, .35)]
    ob = lathe('upper', up, 56); by_faces(put(ob, hull, hull2), lambda c, n: 1 if n.z > .7 and math.hypot(c.x, c.y) > 6 else 0); bits.append(ob)
    lo = [(6.0, -.35), (11.0, -.40), (11.6, -.70), (10.0, -1.5), (7.0, -2.2), (3.0, -2.5), (0, -2.55)]
    ob = lathe('lower', lo, 56); by_faces(put(ob, hull, hull2), lambda c, n: 1 if n.z < -.6 and math.hypot(c.x, c.y) < 6 else 0); bits.append(ob)
    drum = ring_band('drum', 5.6, 6.0, -.38, .38, 56); by_faces(put(drum, dark, glow), lambda c, n: 1 if abs(n.z) < .5 and int((math.atan2(c.y, c.x)+math.pi)/(2*math.pi)*28) % 2 == 0 else 0)
    RP.pivot(drum, (0, 0, 0), (0, 0, 1), (0, 1, 0)); parts['spin'] = drum
    for k in range(3):
        a = 2*math.pi*k/3 + math.pi/2; c = (13.6*math.cos(a), 13.6*math.sin(a), 0)
        pod = ellipsoid('pod', c, (1.3, 1.3, 1.0), 14, 8); by_faces(put(pod, hull2), lambda c_, n: 0); bits.append(pod)
        bits.append(put(RP.box('pylon', (12.3*math.cos(a), 12.3*math.sin(a), 0), (1.0, 1.0, .5)), dark))
        tip = (c[0] + 1.25*math.cos(a), c[1] + 1.25*math.sin(a), 0)
        bits.append(put(ellipsoid('podlight', tip, (.45, .45, .45), 10, 6), glow))
    bits.append(put(lathe('crownlight', [(0, 4.5), (1.0, 4.45), (1.6, 4.25)], 24), glow))
    bits.append(put(lathe('belly', [(1.2, -2.6), (2.6, -2.58), (3.0, -2.5)], 32), glow))
    return bits, parts

def harrow(slug, M, dead):
    """the Harrow: a long hull 60 m from nose to tail, a ring round its middle on four struts, lit strips along its sides"""
    hull, hull2, dark, glow, scorch = M; bits = []; parts = {}
    prof = [(30.0, .2), (28.5, 3.2), (25.0, 6.0), (18.0, 8.4), (8.0, 9.4), (-6.0, 9.4), (-16.0, 8.6), (-23.0, 7.0), (-27.5, 5.2), (-29.5, 3.6), (-30.0, .3)]
    loops = []
    for y, r in prof:
        loops.append([(r*math.cos(2*math.pi*k/40), y, r*.82*math.sin(2*math.pi*k/40)) for k in range(40)])
    ob = RP.loft('hull', loops); by_faces(put(ob, hull, hull2), lambda c, n: 1 if n.z > .55 else 0); bits.append(ob)
    # lit strips: three rows of panels down each side
    for side in (1, -1):
        for row, z in enumerate((2.2, 0.0, -2.2)):
            for k in range(9):
                y = 18 - k*4.2
                r = next(p[1] for p in prof if p[0] <= y + 1e-6) if True else 9
                bits.append(put(RP.box('strip', (side*(math.sqrt(max(.1, 1-(z/(r*.82))**2))*r + .05), y, z), (.12, 2.6, .55)), glow))
    # the ring and its struts, turning about the hull's long axis
    ringo = []
    loops = []
    for k in range(64):
        a = 2*math.pi*k/64
        loops.append(a)
    rr = 15.0
    prof_ring = [(rr-1.0, -2.2), (rr+1.2, -2.2), (rr+1.6, 0), (rr+1.2, 2.2), (rr-1.0, 2.2), (rr-1.4, 0)]
    rings = []
    for (r, yy) in prof_ring + [prof_ring[0]]:
        rings.append([(r*math.cos(a), yy, r*math.sin(a)) for a in loops])
    ring = RP.loft('ring', rings, False); by_faces(put(ring, hull2, glow), lambda c, n: 1 if abs(n.y) < .3 and Vector((c.x, 0, c.z)).normalized().dot(Vector((n.x, 0, n.z))) > .6 and int((math.atan2(c.z, c.x)+math.pi)/(2*math.pi)*16) % 2 == 0 else 0)
    ringo.append(ring)
    for k in range(4):
        a = math.pi/4 + k*math.pi/2; p0 = Vector((8.6*math.cos(a), 0, 8.6*.82*math.sin(a))); p1 = Vector(((rr-1.2)*math.cos(a), 0, (rr-1.2)*math.sin(a)))
        ringo.append(put(RP.strut('strut', p0, p1, 2.4, .8, 8), dark))
    ob = RP.join('spin', ringo); RP.pivot(ob, (0, 0, 0), (0, 1, 0), (0, 0, 1)); parts['spin'] = ob
    # the stern: three small fins and the drive's glow
    for k in range(3):
        a = math.pi/2 + 2*math.pi*k/3; d = Vector((math.cos(a), 0, math.sin(a)))
        bits.append(put(RP.strut('fin', Vector((0, -24, 0)) + d*6.5, Vector((0, -28.5, 0)) + d*10.5, 3.2, .5, 6), hull2))
    bits.append(put(RP.cylinder('drive', (0, -29.9, 0), (0, -30.4, 0), 2.6, 20, 1.6), glow))
    bits.append(put(ellipsoid('eye', (0, 29.4, 0), (1.0, .8, .8), 12, 6), glow))
    return bits, parts

def bastion(slug, M, dead):
    """the Bastion: a great ring 130 m across on four spokes about a hub with a spire, lit all round its inner face"""
    hull, hull2, dark, glow, scorch = M; bits = []; parts = {}
    R0 = 56.0; prof = [(R0-8, 0), (R0-6, 4.5), (R0, 6.5), (R0+6.5, 4.0), (R0+8.5, 0), (R0+6.5, -4.0), (R0, -6.0), (R0-6, -4.0)]
    seg = 72; rings = []
    for r, z in prof + [prof[0]]: rings.append([(r*math.cos(2*math.pi*k/seg), r*math.sin(2*math.pi*k/seg), z) for k in range(seg)])
    ring = RP.loft('ring', rings, False)
    by_faces(put(ring, hull, hull2, glow), lambda c, n: 2 if math.hypot(c.x, c.y) < R0-5 and abs(n.z) < .6 and int((math.atan2(c.y, c.x)+math.pi)/(2*math.pi)*36) % 2 == 0 else 1 if n.z > .6 else 0)
    spin = [ring]
    for k in range(4):
        a = 2*math.pi*k/4; p0 = Vector((21*math.cos(a), 21*math.sin(a), 0)); p1 = Vector(((R0-7)*math.cos(a), (R0-7)*math.sin(a), 0))
        spin.append(by_faces(put(RP.strut('spoke', p0, p1, 6.0, 3.0, 8), dark, glow), lambda c, n: 1 if n.z > .7 else 0))
    ob = RP.join('spin', spin); RP.pivot(ob, (0, 0, 0), (0, 0, 1), (0, 1, 0)); parts['spin'] = ob
    hub = [(0, 9.5), (8, 9.0), (16, 6.5), (22, 3.0), (23, 0), (22, -3.0), (16, -6.5), (8, -9.0), (0, -10)]
    ob = lathe('hub', hub, 48); by_faces(put(ob, hull, hull2), lambda c, n: 1 if abs(n.z) > .8 else 0); bits.append(ob)
    ob = lathe('spire', [(0, 44), (1.2, 40), (3.0, 26), (6.0, 14), (8.0, 9.2)], 24); bits.append(put(ob, hull2))
    bits.append(put(ellipsoid('tip', (0, 0, 44.5), (1.4, 1.4, 1.4), 10, 6), glow))
    for k in range(6): bits.append(put(RP.box('spirelight', (3.2*math.cos(k*math.pi/3), 3.2*math.sin(k*math.pi/3), 24), (.6, .6, 8)), glow))
    bits.append(put(lathe('core', [(4, -10.4), (10, -10.2), (12, -9.6)], 32), glow))
    return bits, parts

UFOS = {'mote': ('ufo-mote', mote, ((128, 140, 136), (84, 94, 96), (110, 255, 210)), 8.8),
        'warden': ('ufo-warden', warden, ((132, 124, 142), (88, 82, 100), (190, 120, 255)), 29.8),
        'harrow': ('ufo-harrow', harrow, ((140, 134, 112), (96, 92, 78), (255, 190, 90)), 60.3),
        'bastion': ('ufo-bastion', bastion, ((112, 122, 140), (72, 80, 98), (120, 200, 255)), 130)}

def wreck(bits, parts, M, seed, height):
    """a crashed copy: everything in one, bent, broken open on one side, burnt, lying tilted and half in the ground"""
    hull, hull2, dark, glow, scorch = M; random.seed(seed)
    obs = bits + list(parts.values())
    for o in obs:
        if o.parent is not None: mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
    ob = RP.join('body', obs); put_keep(ob, [hull, hull2, dark, glow, scorch])
    me = ob.data; bm = bmesh.new(); bm.from_mesh(me)
    xs = [v.co.x for v in bm.verts]; ys = [v.co.y for v in bm.verts]; zs = [v.co.z for v in bm.verts]
    size = max(max(xs)-min(xs), max(ys)-min(ys)); h = max(zs)-min(zs)
    ang = random.uniform(0, 2*math.pi); hole = Vector((math.cos(ang), math.sin(ang), 0))
    # broken open: the faces in a wedge on one side go, and the hole is filled dark
    gone = [f for f in bm.faces if Vector((f.calc_center_median().x, f.calc_center_median().y, 0)).normalized().dot(hole) > .93 and f.calc_center_median().length > size*.22]
    bmesh.ops.delete(bm, geom=gone, context='FACES')
    edges = [e for e in bm.edges if e.is_boundary]
    try:
        res = bmesh.ops.holes_fill(bm, edges=edges, sides=0)
        for f in res.get('faces', []): f.material_index = 4
    except Exception: pass
    # crumpled: each point pushed by a smooth wobble, more on the broken side and underneath where it hit
    for v in bm.verts:
        p = v.co; k = .03*size*(math.sin(p.x*.9/size*6+1.3)*math.sin(p.y*.8/size*6+.4) + .6*math.sin((p.x+p.y)/size*11))
        push = max(0, Vector((p.x, p.y, 0)).normalized().dot(hole)) if Vector((p.x, p.y, 0)).length > 1e-3 else 0
        v.co.z += k - (.12*h*push) - (.06*h if p.z < 0 else 0)
        v.co.x *= 1 - .05*push; v.co.y *= 1 - .05*push
    # burns: patches of the skin, and every lit panel dark now
    for f in bm.faces:
        c = f.calc_center_median()
        if math.sin(c.x/size*17+2)*math.sin(c.y/size*13) > .45 or Vector((c.x, c.y, 0)).normalized().dot(hole) > .75: f.material_index = 4
    bm.to_mesh(me); bm.free()
    # lying tilted, a third of its height in the ground: the origin is on the ground
    tilt = Matrix.Rotation(math.radians(random.uniform(9, 16)), 4, Vector((-hole.y, hole.x, 0)))
    ob.data.transform(tilt); zs = [v.co.z for v in ob.data.vertices]; low = min(zs); hh = max(zs)-low
    ob.data.transform(Matrix.Translation((0, 0, -low - hh*.3)))
    # a scatter of torn plates round it
    debris = []
    for k in range(9):
        a = ang + random.uniform(-1.1, 1.1); d = size*random.uniform(.42, .72); s = size*random.uniform(.025, .06)
        b = RP.box('plate', (math.cos(a)*d, math.sin(a)*d, s*.15), (s*random.uniform(1, 2), s*random.uniform(.6, 1.4), s*.18), .8)
        b.data.transform(Matrix.Rotation(random.uniform(0, 3), 4, 'Z') @ Matrix.Rotation(random.uniform(-.4, .4), 4, 'X'))
        put(b, hull, hull2, dark, glow, scorch); b.data.polygons.foreach_set('material_index', [random.choice((0, 4, 4))]*len(b.data.polygons)); debris.append(b)
    return RP.join('body', [ob] + debris)

def put_keep(ob, mats):
    """these materials in these slots, each face keeping the material it had"""
    idx = [p.material_index for p in ob.data.polygons]; names = [m.name if m else '' for m in ob.data.materials]
    order = {m.name: i for i, m in enumerate(mats)}; remap = [order.get(n, 0) for n in names]
    ob.data.materials.clear()
    for m in mats: ob.data.materials.append(m)
    ob.data.polygons.foreach_set('material_index', [remap[i] if i < len(remap) else 0 for i in idx])

def build_ufo(key, folder, dead=False):
    slug0, fn, cols, length = UFOS[key]; slug = slug0 + ('-wreck' if dead else '')
    collection(slug); root = new_root(slug)
    M = ufo_mats(slug, cols[0], cols[1], cols[2], dead)
    bits, parts = fn(slug, M, dead)
    if dead:
        body = wreck(bits, parts, M, sum(map(ord, slug)), length)
        return finish(slug, root, {}, body, folder, (800, 30000))
    body = RP.join('body', bits)
    return finish(slug, root, parts, body, folder, (800, 16000), None)

def out_folder():
    return os.environ.get('RABBLINGS_EXPORT') or os.path.join(HERE, 'edefence', 'models')

BUILDS = {'kestrel': lambda f: build_kestrel(KESTREL, f), 'heron': lambda f: build_heron(HERON, f)}
for k in UFOS:
    BUILDS[k] = (lambda kk: (lambda f: build_ufo(kk, f)))(k)
    BUILDS[k + '-wreck'] = (lambda kk: (lambda f: build_ufo(kk, f, True)))(k)

if __name__ == '__main__':
    want = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    folder = out_folder(); counts = {}
    for w in (want or list(BUILDS)):
        counts[w] = BUILDS[w](folder)
    print('triangles:', counts)
