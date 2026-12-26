"""Rabblings Engine: an airship builder for Blender (5.x), in the plane builder's style (tools/rabblings_plane.py). Our own code
and our own design, from the user's own concept art of the Dwarf zeppelin.

Builds a game-ready airship from a block of numbers (a SPEC), paints it, checks it and exports it:
  <slug>.glb       the near copy, its moving parts as separate named objects
  <slug>_lod1.glb  the far copy: the same parts and names, built again with fewer pieces (the chains as plain tubes)
  <slug>.png       its 2048 x 2048 paint (packed into both .glb files as a JPEG)

From a terminal:  python3 tools/rabblings_airship.py            (Blender as a Python module)
              or:  blender -b -P tools/rabblings_airship.py --
The files go to flight/models/fantasy/ beside this tool, or to the folder in RABBLINGS_EXPORT.

The engine's rules, as for the planes:
  - metres; in Blender the bow points along +Y, starboard along +X, the top along +Z (exported Y-up: in the game the bow faces -Z)
  - the root object sits at the middle of the gondola's deck, under the gasbag's middle
  - each moving part is its own child object, its origin on its hinge, turning about its own X axis:
      paddle            the paddle-wheel: spins about X, which points forward along its shaft
      rudder            the steering board under the stern: X points up
      arc_l, arc_r      the two Arc throwers' swivels on their pintles: X points up
      arc_l_gun, arc_r_gun   their tubes, children of the swivels, tipping about X (across the tube); at rest level
  - fixed parts (gasbag, its chain net, the gondola, the cage, the crew) are one object, "body"
  - two materials: the paint (one 2048 picture) and the crystal (pale, cloudy, a faint cold glow: emissive)
  - no Draco compression; nothing double-sided
The markings are angular rune marks of our own invention (never real runes or letters), painted on the hull's iron plates.
Scale: a goblin is about a metre; the ship is about fifteen goblins long, ram and all.
"""
import bpy, bmesh, math, os, sys, random
from mathutils import Vector, Matrix

# ------------------------------------------------------------------ the ship
DWARF_ZEPPELIN = {
    'slug': 'dwarf-zeppelin', 'name': 'Dwarf zeppelin', 'length': 14.6, 'seed': 1312,
    # the gasbag: a fat egg of stitched hide; y from tail to nose, its middle 'z' above the deck line, fullest at 'full'
    # (aft of the middle), the tail blunter ('blunt') than the nose ('nose'): the higher, the blunter
    'bag': {'y0': -6.85, 'y1': 6.75, 'r': 3.22, 'z': 6.22, 'full': -.75, 'blunt': 2.75, 'nose': 2.25},
    # the chain net: rings round it at these y, 'lines' chains along it from end to end, an iron boss at each end
    'net': {'rings': [-5.55, -4.25, -2.75, -1.15, .85, 3.0, 4.95, 6.2], 'lines': 8, 'link': .30, 'boss': .42},
    # the gondola: a boat's hull of timber and iron; stern (transom) to stem, half-beam, keel and gunwale heights, the deck
    # 'rocker': how far the keel sweeps up to the stern and to the stem (a round belly between); iron bands round it at 'bands',
    # iron plates over the bow from 'plates' forward
    'hull': {'stern': -5.25, 'bow': 5.85, 'beam': 1.86, 'keel': -1.72, 'rocker_aft': 1.62, 'rocker_fwd': 1.22,
             'gunwale': .62, 'bow_rise': .24, 'stern_rise': .12, 'deck': .18, 'wall': .12,
             'bands': [-4.45, -3.05, -1.55, -.05, 1.45], 'plates': 2.80},
    # the raised bulwark round the bow: from this y, so high at its after end and at the stem, leaning out, its after edge raked
    'bulwark': {'from': 3.30, 'h0': .58, 'h1': 1.02, 'flare': .16, 'rake': .32},
    # the iron ram: a torn blade on the stem, sweeping forward and down. Its side outline (y, z) from the top of the stem
    # round by the upper horn, the hollow leading edge and the point low and ahead, back under the forefoot to the keel;
    # every edge torn ('jag': how deep the tears), 'root' and 'edge' its half-thickness at the stem and at the point
    'ram': {'outline': [(5.50, 1.05), (6.15, 1.22), (6.86, 1.10), (6.84, .66), (6.70, .30), (6.80, -.10), (6.62, -.42),
                        (6.98, -.78), (7.36, -1.16), (7.80, -1.62), (7.10, -1.58), (6.50, -1.76), (6.12, -1.46),
                        (5.60, -1.72), (5.05, -1.60), (4.55, -1.76), (4.05, -1.32), (4.60, -.60)],
            'hidden': (0, 16, 17), 'jag': .085, 'root': .11, 'edge': .025},
    # the crystal engine at the stern: an iron cage on the deck, the crystal in it
    'cage': {'y': -3.95, 'r': 1.0, 'h': 2.75, 'bars': 8, 'rings': [.12, .45, .78]},
    'crystal': {'h': 1.75, 'r': .52, 'z': .30},
    # the paddle-wheel on its shaft aft of the transom; vanes of riveted iron, pitched a little like a crude airscrew
    # (broad boards, wider at the tip, turned well round so they show from the side)
    'paddle': {'y': -6.22, 'z': .47, 'r': 1.98, 'hub': .28, 'vanes': 8, 'vane_from': .50, 'vane_w': .68, 'tip_w': 1.14, 'pitch': 56},
    # the steering board under the stern
    'rudder': {'y': -4.40, 'top': -.98, 'bottom': -2.20, 'chord': .80},
    # the Arc throwers on pintles at the gunwales: (side, y), resting turned out (degrees from dead ahead) and level
    'arcs': [{'name': 'arc_l', 'side': -1, 'y': -.85, 'rest': 55}, {'name': 'arc_r', 'side': 1, 'y': 2.30, 'rest': 40}],
    # timber struts and hanging chains from the gasbag down to the gondola: y on the deck, y on the bag
    'struts': [(-2.85, -2.55), (-1.45, -1.25), (2.95, 3.15)],
    'hangers': [(-4.85, -5.45), (-2.15, -3.05), (.55, -.15), (3.25, 2.55), (4.85, 5.35)],
    # the crew: (x, y, facing degrees, height); three Dwarfs, one at the engine and one behind each thrower
    'crew': [(.55, -2.55, 180, 1.42), (-.95, -.30, 300, 1.38), (1.05, 2.85, 60, 1.45)],
    # paint, sRGB 0..255
    'paint': {'hides': [(146, 124, 100), (126, 104, 84), (164, 144, 116), (122, 100, 80), (138, 112, 88), (156, 134, 106),
                        (146, 112, 88), (142, 126, 104), (128, 112, 92), (158, 142, 118)],
              'stitch': (52, 38, 28), 'wood': (112, 80, 52), 'wood2': (92, 64, 42), 'deck': (124, 92, 60),
              'iron': (74, 72, 70), 'iron_dark': (46, 45, 45), 'rivet': (120, 116, 110), 'rune': (176, 178, 172)},
}

# ------------------------------------------------------------------ shapes
def bag_r(S, y):
    """the gasbag's radius at y: an egg, two superellipses meeting at its fullest point, the tail the blunter"""
    B = S['bag']; m = B['full']
    t, p = ((m-y)/(m-B['y0']), B['blunt']) if y < m else ((y-m)/(B['y1']-m), B['nose'])
    return B['r']*max(0.0, 1-min(1.0, t)**p)**(1/p)

def hull_at(S, y):
    """the gondola's section at y: (half-beam, keel z, gunwale z)"""
    H = S['hull']; m = (H['stern']+H['bow'])/2; L = (H['bow']-H['stern'])/2; t = max(-1.0, min(1.0, (y-m)/L))
    if t < 0: w = H['beam']*(1 - .36*(-t)**3.0); k = H['keel'] + H['rocker_aft']*(-t)**3.6    # a round tuck up to a small transom
    else: w = H['beam']*max(0.0, 1 - t**2.3)**.55; k = H['keel'] + H['rocker_fwd']*t**2.6
    g = H['gunwale'] + H['bow_rise']*smooth((t-.45)/.55) + H['stern_rise']*smooth((-t-.55)/.45)
    return w, k, g

HX, HZ = .74, 1.18                                       # the hull's section: how full its bilge, how deep its V

def hull_pt(S, y, a):
    """a point of the hull's skin at y: a from -pi/2 (the port gunwale) by 0 (the keel) to pi/2 (starboard)"""
    w, k, g = hull_at(S, y)
    return Vector((w*math.copysign(abs(math.sin(a))**HX, a), y, k + (g-k)*(1 - abs(math.cos(a))**HZ)))

def girth(S, y, n=12):
    """metres round the hull's skin from the keel to a gunwale, at y"""
    P = [hull_pt(S, y, math.pi/2*i/n) for i in range(n+1)]; return sum((b-a).length for a, b in zip(P, P[1:]))

GB, VMAX = 2.0, 1.6                                      # above the gunwale the skin's picture goes on: GB metres a unit, to VMAX
def skin_v(S, y, z):
    """where a point of the hull's side falls up the skin's picture: 0 the keel, 1 the gunwale (even steps round the bilge),
    above that the bulwark"""
    w, k, g = hull_at(S, y)
    if z >= g: return 1 + (z-g)/GB
    f = max(0.0, (z-k)/(g-k)); return math.acos(max(0.0, min(1.0, (1-f)**(1/HZ))))/(math.pi/2)

def bulwark_h(S, y):
    """the bow bulwark's height above the gunwale at y"""
    Bw = S['bulwark']; H = S['hull']
    if y <= Bw['from']: return 0.0
    h = Bw['h0'] + (Bw['h1']-Bw['h0'])*(y-Bw['from'])/(H['bow']-Bw['from']); return h*min(1.0, .04 + (y-Bw['from'])/Bw['rake'])

def ram_outline(S):
    """the ram's side outline with its edges torn: each stretch cut into short pieces, pushed in and out, a deep bite here and there"""
    Rm = S['ram']; K = Rm['outline']; rnd = random.Random(S['seed']+77); out = []; n = len(K); hid = Rm['hidden']
    for i in range(n):
        a = Vector(K[i]); b = Vector(K[(i+1) % n]); d = b-a; L = d.length; nrm = Vector((d.y, -d.x)).normalized()
        out.append(tuple(a))
        if i in hid or L < .2: continue                       # the stretches inside the hull stay straight
        m = max(1, int(L/.16))
        for j in range(1, m):
            off = (rnd.random()*2-1)*Rm['jag'] + (Rm['jag']*2.4 if rnd.random() < .16 else 0)      # nrm points into the blade
            out.append(tuple(a + d*((j + (rnd.random()-.5)*.5)/m) + nrm*off))
    return out

def hull_x(S, y, z):
    """the hull's half-width at height z, at y (0 below the keel)"""
    w, k, g = hull_at(S, y)
    if y > S['hull']['bow'] or z <= k: return 0.0
    if z >= g: return w
    c = (1 - (z-k)/(g-k))**(1/HZ); return w*max(0.0, 1 - c*c)**(.5*HX)

def smooth(x): x = max(0.0, min(1.0, x)); return x*x*(3-2*x)

# ------------------------------------------------------------------ geometry kit: pieces gathered into one mesh a part
class Geo:
    """vertices and faces for one object; each face carries its material (0 paint, 1 crystal) and how it is unwrapped"""
    def __init__(self): self.v = []; self.f = []
    def add_bm(self, bm, mode, mat=0):
        bm.verts.ensure_lookup_table(); base = len(self.v)
        for vv in bm.verts: self.v.append(vv.co.copy())
        for fc in bm.faces: self.f.append(([base + vv.index for vv in fc.verts], mat, mode))
        bm.free()

def bm_loft(loops, caps=True, recalc=True):
    bm = bmesh.new(); rings = [[bm.verts.new(Vector(p)) for p in loop] for loop in loops]; n = len(rings[0])
    for i in range(len(rings)-1):
        for j in range(n):
            q = (rings[i][j], rings[i][(j+1) % n], rings[i+1][(j+1) % n], rings[i+1][j])
            if len({v.co.to_tuple(5) for v in q}) >= 3:
                try: bm.faces.new(q)
                except ValueError: pass
    if caps:
        for r in (rings[0], rings[-1]):
            if len({v.co.to_tuple(5) for v in r}) >= 3:
                try: bm.faces.new(r)
                except ValueError: pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    if recalc: bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm

def frame(ax):
    ax = Vector(ax).normalized(); u = ax.cross(Vector((0, 0, 1)) if abs(ax.z) < .9 else Vector((1, 0, 0))).normalized(); return ax, u, ax.cross(u)

def g_cyl(G, p0, p1, r, seg, mode, mat=0, r1=None, caps=True):
    p0, p1 = Vector(p0), Vector(p1); ax, u, v = frame(p1-p0); rr = r if r1 is None else r1
    ring = lambda c, R: [c + (u*math.cos(2*math.pi*k/seg) + v*math.sin(2*math.pi*k/seg))*R for k in range(seg)]
    G.add_bm(bm_loft([ring(p0, r), ring(p1, rr)], caps), mode, mat)

def g_tube(G, pts, r, seg, mode, mat=0):
    """a tube along a path of points (a chain, far off)"""
    pts = [Vector(p) for p in pts]; loops = []; prev = None
    for i, p in enumerate(pts):
        d = (pts[min(i+1, len(pts)-1)] - pts[max(i-1, 0)]).normalized()
        if prev is None: _, u, v = frame(d)
        else: u = (prev - d*prev.dot(d)).normalized(); v = d.cross(u)
        prev = u; loops.append([p + (u*math.cos(2*math.pi*k/seg) + v*math.sin(2*math.pi*k/seg))*r for k in range(seg)])
    G.add_bm(bm_loft(loops, True), mode, mat)

def g_box(G, c, size, mode, mat=0, taper=1.0, rot=None):
    (x, y, z), (w, l, h) = c, size
    M = rot or Matrix.Identity(3)
    ring = lambda yy, k: [Vector((x, y, z)) + M @ Vector((dx, yy, dz)) for dx, dz in ((-w/2*k, -h/2*k), (w/2*k, -h/2*k), (w/2*k, h/2*k), (-w/2*k, h/2*k))]
    G.add_bm(bm_loft([ring(l/2, taper), ring(l*.3, 1), ring(-l*.3, 1), ring(-l/2, taper)]), mode, mat)

def g_plate(G, a, b, c, d, t, mode, mat=0):
    """a flat plate through four corners (in order), t thick"""
    a, b, c, d = map(Vector, (a, b, c, d)); n = (b-a).cross(d-a).normalized()*t/2
    G.add_bm(bm_loft([[a-n, b-n, c-n, d-n], [a+n, b+n, c+n, d+n]]), mode, mat)

def g_torus(G, c, axis, R, r, seg, sides, mode, mat=0):
    c = Vector(c); ax, u, v = frame(axis); loops = []
    for k in range(seg):
        a = 2*math.pi*k/seg; out = u*math.cos(a) + v*math.sin(a); ctr = c + out*R
        loops.append([ctr + out*(r*math.cos(2*math.pi*j/sides)) + ax*(r*math.sin(2*math.pi*j/sides)) for j in range(sides)])
    loops.append(loops[0]); G.add_bm(bm_loft(loops, False, recalc=False), mode, mat)

def g_sphere(G, c, r, seg, rings, mode, mat=0, sz=1.0, top=0.0):
    """a ball (sz squashes it, top > 0 cuts it to a dome from that share up)"""
    c = Vector(c); loops = []
    for i in range(1, rings):
        a = math.pi*i/rings
        if top and math.cos(a) < top*2-1: break
        loops.append([c + Vector((r*math.sin(a)*math.cos(2*math.pi*k/seg), r*math.sin(a)*math.sin(2*math.pi*k/seg), r*sz*math.cos(a))) for k in range(seg)])
    bm = bm_loft([[c + Vector((0, 0, r*sz))]*seg] + loops + ([] if top else [[c - Vector((0, 0, r*sz))]*seg]), True)
    G.add_bm(bm, mode, mat)

def g_prism(G, outline, half_t, mode, mat=0):
    """a solid from a side outline [(y, z)], half_t(y) thick each side of x = 0 (the ram); the outline may be hollowed and torn,
    so its two faces are cut into triangles here, by the outline itself"""
    from mathutils.geometry import tessellate_polygon
    bm = bmesh.new(); L = [bm.verts.new((-half_t(y), y, z)) for y, z in outline]; R = [bm.verts.new((half_t(y), y, z)) for y, z in outline]
    n = len(outline)
    for a, b, c in tessellate_polygon([[Vector((0, y, z)) for y, z in outline]]):
        try: bm.faces.new((L[a], L[b], L[c])); bm.faces.new((R[c], R[b], R[a]))
        except ValueError: pass
    for i in range(n): bm.faces.new((L[i], L[(i+1) % n], R[(i+1) % n], R[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); G.add_bm(bm, mode, mat)

# ------------------------------------------------------------------ chains
def chain_links(G, pts, nrm, link, far, mode=('sw', 'chain')):
    """a chain along a path: links of 'link' length, turned a quarter each, the flat ones lying on the bag (nrm: its outward
    normal at each point). Far off: a plain tube."""
    pts = [Vector(p) for p in pts]; nrm = [Vector(n).normalized() for n in nrm]
    if far: g_tube(G, [p + n*.03 for p, n in zip(pts, nrm)], .05, 4, mode); return
    # walk the path at even steps
    seg = [0.0]
    for a, b in zip(pts, pts[1:]): seg.append(seg[-1] + (b-a).length)
    total = seg[-1]; k = max(1, int(total/link)); step = total/k; j = 0
    def at(s):
        nonlocal j
        while j < len(seg)-2 and seg[j+1] < s: j += 1
        t = (s-seg[j])/max(1e-6, seg[j+1]-seg[j]); return pts[j].lerp(pts[j+1], t), nrm[j].lerp(nrm[j+1], t).normalized()
    for i in range(k):
        j = 0; (p0, n0), (p1, n1) = at(i*step), at((i+1)*step)
        c = (p0+p1)/2; d = (p1-p0).normalized(); n = (n0+n1).normalized(); n = (n - d*n.dot(d)).normalized(); s = d.cross(n)
        a = step*.66; bw = step*.30; rw = .024
        c = c + n*.035
        if i % 2 == 0:                                        # a flat link: a stadium loop lying on the surface
            loop = []
            for q in range(8):
                th = 2*math.pi*q/8; loop.append(c + d*(a*math.cos(th)) + s*(bw*math.sin(th)))
            loops = []
            for q in range(8):
                p = loop[q]; out = (p - c); out = (out - n*out.dot(n)).normalized()
                loops.append([p + out*(rw*math.cos(2*math.pi*e/3)) + n*(rw*math.sin(2*math.pi*e/3)) for e in range(3)])
            loops.append(loops[0]); G.add_bm(bm_loft(loops, False, recalc=False), mode)
        else:                                                 # a link on edge: seen from outside, a short bar standing up
            M = Matrix((s, d, n)).transposed()
            g_box(G, c + n*.03, (rw*1.6, a*2, bw*1.6), mode, rot=M)

# ------------------------------------------------------------------ the paint: where each face falls in the picture
SZ = 2048
SW = {k: (.5 + .0625*(i % 8) + .03125, .03125 + .0625*(i // 8)) for i, k in enumerate(
    ['iron', 'iron_dark', 'chain', 'wood', 'timber', 'skin', 'beard', 'beard2', 'cloth', 'leather', 'steel', 'brass', 'plate', 'black', 'rope', 'deckwood'])}
SIDE = {'y0': -6.0, 'y1': 8.0, 'z0': -2.7, 'z1': 2.0}     # the hull's sides: y along; up, the skin from keel to gunwale and on (skin_v)
RAM_Y0 = 5.95                                             # forward of this the same strips hold the ram's blade, seen flat from the side
VANE = {'y0': -5.85, 'y1': -3.75, 'v0': 1.10, 'v1': 1.56}  # a paddle vane's board, in the spare corner over the stern
DECK = {'y0': -6.0, 'y1': 7.2, 'x': 2.4}

def uv_of(S, mode, p, n, c):
    if isinstance(mode, tuple) and mode[0] == 'sw': return SW[mode[1]]
    if mode == 'hull':                                         # sorted by the face: deck, the inside of the bulwark, or the sides
        if n.z > .55: mode = 'deck'
        else:
            w, k, g = hull_at(S, c.y); inner = max(.01, w - S['hull']['wall'])
            if abs(c.x) < inner + .02 and c.z > S['hull']['deck'] - .05 and n.y > -.7 and n.x*c.x <= 0: return SW['deckwood']
            if n.y < -.7 and c.y < S['hull']['stern'] + .05: return SW['timber']
            mode = 'skin'
    if mode == 'bulwark':                                      # its inside plain timber, its outside and top on the skin's picture
        if n.z < .6 and n.x*(1 if c.x > 0 else -1) + n.y < 0: return SW['timber']
        mode = 'skin'
    if isinstance(mode, tuple) and mode[0] == 'vane':          # a paddle vane: along it, across it
        _, hub, rad, ax, r0, r1, hw = mode; d = p - hub; a = (d.dot(rad) - r0)/(r1-r0); b = .5 + .5*d.dot(ax)/hw
        y = VANE['y0'] + (VANE['y1']-VANE['y0'])*(.03 + .94*min(1, max(0, a))); v = VANE['v0'] + (VANE['v1']-VANE['v0'])*(.04 + .92*min(1, max(0, b)))
        return ((y - SIDE['y0'])/(SIDE['y1']-SIDE['y0']), .3125 + .1875*v/VMAX)
    if mode == 'bag':
        B = S['bag']; u = (p.y - B['y0'])/(B['y1']-B['y0'])
        a = math.atan2(p.x, p.z - B['z']); ac = math.atan2(c.x, c.z - B['z'])
        if a - ac > math.pi: a -= 2*math.pi
        if ac - a > math.pi: a += 2*math.pi
        return (min(1, max(0, u)), .5 + .5*((a + math.pi)/(2*math.pi)))
    if mode in ('skin', 'ram'):
        port = c.x < 0; y = max(p.y, RAM_Y0 + .02) if mode == 'ram' else min(p.y, RAM_Y0 - .03)
        f = (y - SIDE['y0'])/(SIDE['y1']-SIDE['y0']); u = 1-f if port else f
        v = (p.z - SIDE['z0'])/(SIDE['z1']-SIDE['z0']) if mode == 'ram' else skin_v(S, p.y, p.z)/VMAX
        return (u, (.125 if port else .3125) + .1875*min(.995, max(.005, v)))
    if mode == 'deck':
        return ((p.y - DECK['y0'])/(DECK['y1']-DECK['y0'])*.5, .0625 + p.x/DECK['x']*.0625*.98)
    raise ValueError(mode)

def to_object(S, name, G, mats, coll):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in G.v], [], [f[0] for f in G.f]); me.update()
    for m in mats: me.materials.append(m)
    uvl = me.uv_layers.new(name='UVMap')
    for poly, (_, mat, mode) in zip(me.polygons, G.f):
        poly.material_index = mat; n = poly.normal; c = Vector(poly.center)
        for li in poly.loop_indices:
            uvl.data[li].uv = uv_of(S, mode, me.vertices[me.loops[li].vertex_index].co, n, c)
    ob = bpy.data.objects.new(name, me); coll.objects.link(ob); return ob

# ------------------------------------------------------------------ the build
def build(S, far=False, coll=None):
    random.seed(S['seed']); B = S['bag']; H = S['hull']; body = Geo()
    # --- the gasbag
    nr, na = (22, 20) if far else (46, 40)
    ys = [B['y0'] + (B['y1']-B['y0'])*(.5 - .5*math.cos(math.pi*i/(nr-1))) for i in range(nr)]
    loops = []
    for y in ys:
        r = max(bag_r(S, y), .0)
        loops.append([(r*math.sin(2*math.pi*k/na), y, B['z'] + r*math.cos(2*math.pi*k/na)) for k in range(na)])
    body.add_bm(bm_loft(loops, True), 'bag')
    # --- the net: rings round it, lines along it, a boss at each end
    def bag_pt(y, a, out=0.0):
        r = bag_r(S, y) + out; return Vector((r*math.sin(a), y, B['z'] + r*math.cos(a)))
    def bag_n(y, a):
        e = .02; p = bag_pt(y, a); py = bag_pt(y+e, a) - bag_pt(y-e, a); pa = bag_pt(y, a+e) - bag_pt(y, a-e)
        return pa.cross(py).normalized() if pa.cross(py).dot(p - Vector((0, y, B['z']))) > 0 else -pa.cross(py).normalized()
    for y in S['net']['rings']:
        m = 24 if far else 96; aa = [2*math.pi*k/m for k in range(m+1)]
        chain_links(body, [bag_pt(y, a) for a in aa], [bag_n(y, a) for a in aa], S['net']['link'], far)
    edge = .985
    for k in range(S['net']['lines']):
        a = 2*math.pi*k/S['net']['lines']; m = 24 if far else 120
        yy = [B['y0'] + (B['y1']-B['y0'])*(.5 - .5*edge*math.cos(math.pi*i/(m-1))) for i in range(m)]
        chain_links(body, [bag_pt(y, a) for y in yy], [bag_n(y, a) for y in yy], S['net']['link'], far)
    for y0, sg in ((B['y0'], -1), (B['y1'], 1)):
        bo = S['net']['boss']; g_sphere(body, (0, y0 + sg*.02, B['z']), bo, 10 if far else 16, 6 if far else 10, ('sw', 'iron'), sz=1.0)
        g_cyl(body, (0, y0 - sg*.30, B['z']), (0, y0 + sg*.34, B['z']), bo*.62, 8 if far else 14, ('sw', 'iron_dark'))
    # --- the gondola: one closed hull (outside, the rim, the inside of the bulwark, the deck)
    def section(y):
        w, k, g = hull_at(S, y); wi = max(.008, w - H['wall']); dk = max(H['deck'], k + .08); dk = min(dk, g - .02)
        pts = []
        no = 9 if far else 15
        for i in range(no):                                   # starboard gunwale, down round the bottom, up to port
            pts.append(tuple(hull_pt(S, y, (1 - 2*i/(no-1))*math.pi/2)))
        pts += [(-wi, y, g), (-wi, y, dk)] + [(-wi + 2*wi*q/4, y, dk) for q in range(1, 4)] + [(wi, y, dk), (wi, y, g)]
        return pts
    hy = [H['stern'] + (H['bow']-H['stern'])*i/((14 if far else 34)-1) for i in range(14 if far else 34)]
    hy = hy[:-1] + [H['bow'] - .12, H['bow']]
    body.add_bm(bm_loft([section(y) for y in hy], True), 'hull')
    # iron bands wrapping round the hull's curve from gunwale to gunwale, standing proud of it; the bow's plates the same, wider
    def band(ys_, proud):
        rings = []; no = 9 if far else 15
        for y in ys_:
            w, k, g = hull_at(S, y); outer = []; inner = []
            for i in range(no):
                a = (1 - 2*i/(no-1))*math.pi/2; pt = hull_pt(S, y, a)
                nn = Vector((pt.x/w if w > .02 else math.copysign(1, a), 0, (pt.z-g)/(g-k+1e-6))); nn = nn.normalized() if nn.length else Vector((0, 0, -1))
                outer.append(pt + nn*proud); inner.append(pt - nn*.01)
            rings.append(outer + list(reversed(inner)))
        body.add_bm(bm_loft(rings, True), 'skin')
    for by in H['bands']: band((by - .13, by + .13), .05)
    np_ = 5 if far else 11; band([H['plates'] + (H['bow'] - .04 - H['plates'])*i/(np_-1) for i in range(np_)], .045)
    # the raised bulwark round the bow, leaning out, an iron rail along its top
    Bw = S['bulwark']; by_ = [Bw['from'], Bw['from'] + Bw['rake']] + [Bw['from'] + Bw['rake'] + (H['bow'] - Bw['from'] - Bw['rake'])*i/(5 if far else 10) for i in range(1, (5 if far else 10)+1)]
    for sg in (1, -1):
        loops = []; rail = []
        for y in by_:
            w, k, g = hull_at(S, y); h = bulwark_h(S, y); lean = Bw['flare']*h/Bw['h1']; xo = w + .03; xi = max(.012, w - H['wall'])
            loops.append([(sg*xo, y, g - .08), (sg*(xo + lean), y, g + h), (sg*(xi + lean), y, g + h), (sg*xi, y, g - .08)])
            rail.append(Vector((sg*(xo + lean - .02), y, g + h)))
        body.add_bm(bm_loft(loops, True), 'bulwark'); g_tube(body, rail, .06, 4 if far else 6, ('sw', 'iron_dark'))
    # an iron rail along each gunwale
    for sg in (1, -1):
        pts = [Vector((sg*(hull_at(S, y)[0] + .02), y, hull_at(S, y)[2] - .03)) for y in hy[:-2] if y < Bw['from'] + .3]
        g_tube(body, pts, .065, 4 if far else 6, ('sw', 'iron_dark'))
    # the iron ram: a torn blade on the stem, thick at its root and thin at its point
    Rm = S['ram']; RO = ram_outline(S) if not far else [tuple(q) for q in Rm['outline']]; y_tip = max(q[0] for q in RO)
    g_prism(body, RO, lambda y: Rm['edge'] + (Rm['root'] - Rm['edge'])*smooth((y_tip - y)/(y_tip - H['bow'] + .3)), 'ram')
    # the keel: a timber on edge along the bottom, up to the transom and to the forefoot
    kl = []
    for y in hy[:-2]:
        k = hull_at(S, y)[1]; kl.append([(-.09, y, k + .05), (.09, y, k + .05), (.07, y, k - .20), (-.07, y, k - .20)])
    body.add_bm(bm_loft(kl, True), ('sw', 'timber'))
    # --- the crystal engine's cage on the deck at the stern, and its plinth
    C = S['cage']; cz = H['deck']; cy = C['y']
    prof = [(0.0, .80), (.10, .92), (.30, 1.0), (.62, .98), (.82, .78), (.95, .40), (1.0, .10)]
    def cage_pt(f, a):
        rr = next(r0 + (r1-r0)*(f-f0)/(f1-f0) for (f0, r0), (f1, r1) in zip(prof, prof[1:]) if f0 <= f <= f1)*C['r']
        return Vector((rr*math.cos(a), cy + rr*math.sin(a), cz + .18 + f*(C['h']-.18)))
    g_cyl(body, (0, cy, cz - .02), (0, cy, cz + .20), C['r']*.92, 10 if far else 16, ('sw', 'iron_dark'))
    for b in range(C['bars']):
        a = 2*math.pi*(b+.5)/C['bars']
        pts = [cage_pt(f, a) for f in ([0, .3, .62, .82, .95, 1.0] if not far else [0, .62, .95, 1.0])]
        g_tube(body, pts, .045, 4 if far else 6, ('sw', 'iron'))
    for f in C['rings'] + [.95]:
        rr = cage_pt(f, 0).x; g_torus(body, (0, cy, cage_pt(f, 0).z), (0, 0, 1), rr, .05, 12 if far else 24, 4 if far else 6, ('sw', 'iron'))
    g_sphere(body, (0, cy, cz + C['h'] + .06), .16, 8, 6, ('sw', 'iron_dark'))
    # the crystal: a long cloudy bipyramid of six faces, uneven, with two small ones at its foot
    Cr = S['crystal']; rnd = random.Random(S['seed'])
    def crystal(c, h, r, tilt):
        c = Vector(c); top = c + Vector((tilt[0], tilt[1], h*.5)); bot = c - Vector((0, 0, h*.5))
        ring = [c + Vector((r*(.85 + .3*rnd.random())*math.cos(2*math.pi*k/6 + .3), r*(.85 + .3*rnd.random())*math.sin(2*math.pi*k/6 + .3), h*.08*(rnd.random()-.5))) for k in range(6)]
        up = [c + (p - c)*.82 + Vector((0, 0, h*.22)) for p in ring]
        body.add_bm(bm_loft([[bot]*6, ring, up, [top]*6], True), ('sw', 'iron'), 1)
    crystal((0, cy, cz + .20 + Cr['z'] + Cr['h']*.5), Cr['h'], Cr['r'], (.04, -.03))
    if not far:
        crystal((.32, cy + .22, cz + .52), .55, .17, (.10, .05)); crystal((-.28, cy - .25, cz + .48), .45, .14, (-.08, .02))
    # the shaft from the cage out over the transom, and its bearing
    P = S['paddle']
    g_cyl(body, (0, cy - .2, P['z']), (0, P['y'] + .25, P['z']), .085, 8 if far else 12, ('sw', 'iron_dark'))
    g_box(body, (0, H['stern'] - .02, P['z'] - .12), (.34, .30, .36), ('sw', 'iron'))
    # --- timber struts and hanging chains between the bag and the gondola
    for dy, by in S['struts']:
        for sg in (1, -1):
            w, k, g = hull_at(S, dy); a = sg*math.radians(152)
            top = bag_pt(by, a, -.05); foot = Vector((sg*(w - .22), dy, H['deck']))
            g_box(body, (foot + top)/2, (.14, (top - foot).length, .14), ('sw', 'timber'), rot=look_rot(top - foot))
            g_box(body, foot + Vector((0, 0, .05)), (.30, .30, .12), ('sw', 'iron_dark'))
    for dy, by in S['hangers']:
        for sg in (1, -1):
            w, k, g = hull_at(S, dy); a = sg*math.radians(118)
            top = bag_pt(by, a, .03); foot = Vector((sg*(w + .02), dy, g + .02)); m = 10
            pts = [foot.lerp(top, i/m) for i in range(m+1)]
            side = Vector((sg, 0, 0)); chain_links(body, pts, [side]*len(pts), S['net']['link']*.9, far)
            g_box(body, foot, (.10, .22, .16), ('sw', 'iron_dark'))
    # --- the crew: three Dwarfs in helmets, with beards
    for x, y, face, h in S['crew']:
        dwarf(body, Vector((x, y, H['deck'])), math.radians(face), h, far)
    parts = {'body': body}
    # --- the paddle-wheel: hub, arms and vanes, spinning about the shaft (forward)
    pw = Geo(); hub = Vector((0, P['y'], P['z']))
    g_cyl(pw, hub + Vector((0, .26, 0)), hub - Vector((0, .30, 0)), P['hub'], 10 if far else 16, ('sw', 'iron_dark'))
    g_sphere(pw, hub - Vector((0, .30, 0)), P['hub']*.8, 10 if far else 14, 6 if far else 8, ('sw', 'iron'), sz=.7)
    for i in range(P['vanes']):
        a = 2*math.pi*i/P['vanes']; rad = Vector((math.sin(a), 0, math.cos(a))); tan = Vector((math.cos(a), 0, -math.sin(a)))
        g_cyl(pw, hub + rad*P['hub']*.8, hub + rad*(P['r'] - .05), .06, 6, ('sw', 'iron'))
        ph = math.radians(P['pitch']); ax = Vector((0, 1, 0))*math.cos(ph) + tan*math.sin(ph)
        r0, r1, hw, tw = P['vane_from'], P['r'], P['vane_w']/2, P['tip_w']/2                 # a broad iron board, wider at its tip
        corners = [hub + rad*r0 - ax*hw, hub + rad*r1 - ax*tw, hub + rad*r1 + ax*tw, hub + rad*r0 + ax*hw]
        g_plate(pw, *corners, .06, ('vane', hub, rad, ax, r0, r1, tw))
        if not far:                                            # a riveted strap across each vane
            for f in (.30, .82):
                cc = hub + rad*(r0 + (r1-r0)*f); g_box(pw, cc, (.085, (P['vane_w'] + (P['tip_w']-P['vane_w'])*f)*1.04, .08), ('sw', 'iron_dark'), rot=Matrix((ax.cross(rad).normalized(), ax, rad)).transposed())
    parts['paddle'] = pw
    # --- the steering board under the stern
    Ru = S['rudder']; rg = Geo(); top, bot = Ru['top'], Ru['bottom']; rudder_hinge = Vector((0, Ru['y'], top))
    g_cyl(rg, (0, Ru['y'], top + .35), (0, Ru['y'], bot - .02), .06, 8, ('sw', 'iron_dark'))
    g_plate(rg, (0, Ru['y'], top), (0, Ru['y'] - Ru['chord'], top - .12), (0, Ru['y'] - Ru['chord']*.9, bot), (0, Ru['y'], bot + .1), .07, ('sw', 'timber'))
    for f in (.25, .75):
        z = top + (bot - top)*f; g_box(rg, (0, Ru['y'] - Ru['chord']*.45, z), (.09, Ru['chord']*.95, .06), ('sw', 'iron_dark'))
    parts['rudder'] = rg
    # --- the Arc throwers: a pintle post on the gunwale (fixed), the swivel (yoke) and the tube with its crystal
    hinges = {}
    for A in S['arcs']:
        sg = A['side']; w, k, g = hull_at(S, A['y']); post = Vector((sg*(w - .14), A['y'], g)); top = post + Vector((0, 0, .42))
        g_cyl(body, post - Vector((0, 0, .55)), top, .075, 8, ('sw', 'iron_dark'))
        g_box(body, post + Vector((0, 0, -.02)), (.24, .30, .10), ('sw', 'iron'))
        sw = Geo(); g_cyl(sw, top - Vector((0, 0, .05)), top + Vector((0, 0, .10)), .13, 10, ('sw', 'iron'))
        rest = math.radians(A['rest']); dirn = Vector((sg*math.sin(rest), math.cos(rest), 0)); acr = Vector((0, 0, 1)).cross(dirn).normalized()
        trun = top + Vector((0, 0, .30))
        for e in (1, -1):                                    # the fork's two cheeks
            g_box(sw, top + Vector((0, 0, .17)) + acr*e*.17, (.05, .14, .34), ('sw', 'iron_dark'), rot=Matrix((acr, dirn, Vector((0, 0, 1)))).transposed())
        gun = Geo(); L = 1.55; br = trun - dirn*.55
        g_cyl(gun, br, br + dirn*L, .13, 10 if far else 14, ('sw', 'iron'), r1=.11)
        g_cyl(gun, br + dirn*(L - .02), br + dirn*(L + .14), .15, 10 if far else 14, ('sw', 'iron_dark'), r1=.17)
        for f in (.08, .42, .75): g_cyl(gun, br + dirn*(L*f), br + dirn*(L*f + .08), .145, 10 if far else 14, ('sw', 'iron_dark'))
        g_cyl(gun, trun - acr*.15, trun + acr*.15, .06, 8, ('sw', 'iron_dark'))
        c0 = br - dirn*.02                                    # the crystal at the breech
        cbm = bm_loft([[c0]*6, [c0 - dirn*.10 + (acr*math.cos(2*math.pi*q/6) + Vector((0, 0, 1))*math.sin(2*math.pi*q/6))*.11 for q in range(6)],
                       [c0 - dirn*.30 + (acr*math.cos(2*math.pi*q/6 + .5) + Vector((0, 0, 1))*math.sin(2*math.pi*q/6 + .5))*.08 for q in range(6)],
                       [c0 - dirn*.44 + Vector((0, 0, .03))]*6], True)
        gun.add_bm(cbm, ('sw', 'iron'), 1)
        g_box(gun, br + dirn*.25 - Vector((0, 0, .17)), (.06, .08, .22), ('sw', 'leather'), rot=Matrix((acr, dirn, Vector((0, 0, 1)))).transposed())   # the grip
        parts[A['name']] = sw; parts[A['name'] + '_gun'] = gun; hinges[A['name']] = (top, dirn); hinges[A['name'] + '_gun'] = (trun, acr)
    # --- into objects, the moving parts on their hinges
    paint_mat, crystal_mat = materials(S)
    coll = coll or bpy.context.scene.collection
    obs = {k: to_object(S, k, G, [paint_mat, crystal_mat], coll) for k, G in parts.items()}
    piv(obs['paddle'], hub, (0, 1, 0), (0, 0, 1))
    piv(obs['rudder'], rudder_hinge, (0, 0, 1), (0, -1, 0))
    for A in S['arcs']:
        t, d = hinges[A['name']]; piv(obs[A['name']], t, (0, 0, 1), d)
        t, a = hinges[A['name'] + '_gun']; piv(obs[A['name'] + '_gun'], t, a, (0, 0, 1))
    for o in obs.values():
        bpy.context.view_layer.objects.active = o
        for p in o.data.polygons: p.use_smooth = False
        o.data.set_sharp_from_angle(angle=math.radians(40)) if hasattr(o.data, 'set_sharp_from_angle') else None
        for p in o.data.polygons: p.use_smooth = True
    root = bpy.data.objects.new(S['slug'], None); coll.objects.link(root); root.empty_display_size = 1
    for k, o in obs.items(): o.parent = root
    for A in S['arcs']:
        g = obs[A['name'] + '_gun']; mw = g.matrix_world.copy(); g.parent = obs[A['name']]; g.matrix_world = mw
    return root, obs

def look_rot(d):
    """a rotation whose Y axis lies along d"""
    d = Vector(d).normalized(); x = d.cross(Vector((0, 0, 1))) if abs(d.z) < .95 else Vector((1, 0, 0)); x.normalize(); z = x.cross(d)
    return Matrix((x, d, z)).transposed()

def piv(ob, origin, xaxis, zhint):
    X = Vector(xaxis).normalized(); Z = Vector(zhint); Z = (Z - X*Z.dot(X)).normalized(); Y = Z.cross(X)
    M = Matrix(((X.x, Y.x, Z.x, origin[0]), (X.y, Y.y, Z.y, origin[1]), (X.z, Y.z, Z.z, origin[2]), (0, 0, 0, 1)))
    ob.data.transform(M.inverted() @ ob.matrix_world); ob.matrix_world = M

def dwarf(G, foot, face, h, far):
    """a stocky Dwarf, low-poly: boots, a coat, an iron-shouldered jerkin, a big beard, a round helmet with a nose guard"""
    f = Vector((math.sin(face), math.cos(face), 0)); s = Vector((math.cos(face), -math.sin(face), 0)); up = Vector((0, 0, 1)); k = h/1.3
    P = lambda a, b, c: foot + s*(a*k) + f*(b*k) + up*(c*k)
    seg = 8 if far else 12
    for e in (1, -1): g_cyl(G, P(e*.13, 0, 0), P(e*.13, .02, .42), .10*k, 6 if far else 8, ('sw', 'leather'), r1=.12*k)
    loops = []
    for z, r in ((.38, .30), (.55, .33), (.75, .32), (.92, .28), (1.0, .18)):
        loops.append([P(r*math.cos(2*math.pi*q/seg), r*.82*math.sin(2*math.pi*q/seg), z) for q in range(seg)])
    G.add_bm(bm_loft(loops, True), ('sw', 'cloth'))
    for e in (1, -1):
        g_sphere(G, P(e*.27, 0, .92), .12*k, 8, 5, ('sw', 'steel'), top=.45)                     # the shoulder plates
        g_cyl(G, P(e*.31, 0, .90), P(e*.36, .16, .58), .075*k, 6, ('sw', 'cloth'))               # the arms, forward to the work
        g_sphere(G, P(e*.36, .17, .55), .07*k, 6, 4, ('sw', 'skin'))
    g_sphere(G, P(0, .02, 1.12), .145*k, 10 if not far else 8, 7 if not far else 5, ('sw', 'skin'))
    g_sphere(G, P(0, .015, 1.16), .162*k, 10 if not far else 8, 7 if not far else 5, ('sw', 'steel'), top=.48)   # the helmet
    g_box(G, P(0, .02, 1.24), (.03*k, .03*k, .05*k), ('sw', 'iron_dark'))
    g_box(G, P(0, .155, 1.11), (.035*k, .03*k, .14*k), ('sw', 'steel'))                                    # the nose guard
    tip = P(0, .14, .62)                                                                                 # the beard, down over the chest
    bl = [[P(.11*math.cos(2*math.pi*q/7)*(1.2 if q in (0, 6) else 1), .10 + .05*math.sin(2*math.pi*q/7), 1.06) for q in range(7)],
          [P(.13*math.cos(2*math.pi*q/7), .15 + .05*math.sin(2*math.pi*q/7), .90) for q in range(7)], [tip]*7]
    G.add_bm(bm_loft(bl, True), ('sw', 'beard'))

# ------------------------------------------------------------------ the paint
def materials(S):
    m = bpy.data.materials.get(S['slug']+'-paint') or bpy.data.materials.new(S['slug']+'-paint')
    nt = m.node_tree; bs = nt.nodes.get('Principled BSDF')
    tx = nt.nodes.get('paint') or nt.nodes.new('ShaderNodeTexImage'); tx.name = 'paint'; tx.image = paint(S)
    nt.links.new(tx.outputs['Color'], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = .78; bs.inputs['Metallic'].default_value = 0
    m.use_backface_culling = True
    c = bpy.data.materials.get(S['slug']+'-crystal') or bpy.data.materials.new(S['slug']+'-crystal')
    cb = c.node_tree.nodes.get('Principled BSDF')
    cb.inputs['Base Color'].default_value = (.70, .76, .84, 1); cb.inputs['Roughness'].default_value = .32
    cb.inputs['Emission Color'].default_value = (.50, .66, .92, 1); cb.inputs['Emission Strength'].default_value = 1.0   # a faint cold glow
    c.use_backface_culling = True
    return m, c

def _noise(h, w, cy, cx, seed):
    import numpy as np
    g = np.random.default_rng(seed).standard_normal((cy+1, cx+1)).astype(np.float32)
    ys = np.linspace(0, cy-.001, h); xs = np.linspace(0, cx-.001, w); y0 = ys.astype(int); x0 = xs.astype(int)
    fy = (ys-y0)[:, None]; fx = (xs-x0)[None, :]; fy = fy*fy*(3-2*fy); fx = fx*fx*(3-2*fx)
    return (g[y0][:, x0]*(1-fx) + g[y0][:, x0+1]*fx)*(1-fy) + (g[y0+1][:, x0]*(1-fx) + g[y0+1][:, x0+1]*fx)*fy

def _col(c):
    import numpy as np
    return np.array(c, np.float32)/255

# our own marks: angular strokes on a 3 x 4 grid, made to look cut with a chisel and to be no alphabet's letters
RUNES = [
    [((1, 4), (2, 2)), ((2, 2), (1, 0)), ((1, 0), (0, 2)), ((0, 2), (1, 4)), ((1, 1.3), (1, 2.7))],                                         # a lozenge with a tick in it
    [((0, 4), (2, 4)), ((2, 4), (1, 1.2)), ((1, 1.2), (0, 4)), ((.3, .3), (.8, .3)), ((1.2, .3), (1.7, .3))],                               # a cup turned down over two dashes
    [((0, 1), (2, 1)), ((2, 1), (2, 3)), ((2, 3), (0, 3)), ((0, 3), (0, 1)), ((0, 1), (1.1, 3)), ((.9, 1), (2, 3))],                         # a box struck twice
    [((0, 4), (1.2, 4)), ((1.2, 4), (.6, 2.8)), ((.6, 2.8), (0, 4)), ((.8, 1.2), (2, 1.2)), ((2, 1.2), (1.4, 0)), ((1.4, 0), (.8, 1.2)), ((.6, 2.8), (1.4, 1.2))],   # two linked wedges
    [((0, 0), (1.2, 0)), ((1.2, 0), (2, 4)), ((2, 4), (.8, 4)), ((.8, 4), (0, 0)), ((.5, 2), (1.5, 2))],                                    # a leaning slab with a bar
    [((0, 0), (2, 0)), ((2, 0), (2, 2.4)), ((2, 2.4), (1, 4)), ((1, 4), (0, 2.4)), ((0, 2.4), (0, 0)), ((.55, 1.1), (1.45, 1.1))],           # a gabled house with a sill
]

def rune_mask(U, V, cu, cv, size, glyph, width=.13):
    """a rune's strokes as a mask: (cu, cv) its middle, size its height, in the block's own units"""
    import numpy as np
    m = np.zeros(U.shape, bool); sc = size/4
    for (a, b) in RUNES[glyph]:
        ax, ay = cu + (a[0]-1)*sc*.9, cv + (a[1]-2)*sc; bx, by = cu + (b[0]-1)*sc*.9, cv + (b[1]-2)*sc
        dx, dy = bx-ax, by-ay; L2 = dx*dx + dy*dy
        t = np.clip(((U-ax)*dx + (V-ay)*dy)/L2, 0, 1); d = np.hypot(U - (ax + t*dx), V - (ay + t*dy)); m |= d < size*width/2
    return m

def paint(S):
    import numpy as np
    P = S['paint']; seed = S['seed']; img = np.zeros((SZ, SZ, 3), np.float32); B = S['bag']; H = S['hull']
    def put(u0, v0, blk): r0 = int(round(v0*SZ)); c0 = int(round(u0*SZ)); img[r0:r0+blk.shape[0], c0:c0+blk.shape[1]] = blk
    # --- the gasbag: hide panels (cells of a jittered grid, wrapping round), mottled, seamed with cross-stitches
    rows, cols = SZ//2, SZ
    L = B['y1'] - B['y0']; C = 2*math.pi*B['r']*.93
    us = (np.arange(cols)+.5)/cols*L; vs = (np.arange(rows)+.5)/rows*C; X, Y = np.meshgrid(us, vs)   # metres along, metres round
    rng = np.random.default_rng(seed); cell = 1.35
    nx, ny = int(L/cell)+2, int(C/cell)
    sites = []
    for i in range(-1, nx+1):
        for j in range(ny):
            sites.append(((i + .5 + .7*(rng.random()-.5))*cell*1.15, (j + .5 + .7*(rng.random()-.5))*C/ny, rng.integers(len(P['hides']))))
    sites = sites + [(a, b - C, k) for a, b, k in sites] + [(a, b + C, k) for a, b, k in sites]
    sx = np.array([s[0] for s in sites], np.float32); sy = np.array([s[1] for s in sites], np.float32); sk = np.array([s[2] for s in sites])
    d1 = np.full(X.shape, 1e9, np.float32); d2 = np.full(X.shape, 1e9, np.float32); i1 = np.zeros(X.shape, np.int32); i2 = np.zeros(X.shape, np.int32)
    for n in range(len(sites)):
        if abs(sx[n] - us.mean()) > L: continue
        d = (X - sx[n])**2 + (Y - sy[n])**2
        m1 = d < d1; m2 = (~m1) & (d < d2)
        d2 = np.where(m1, d1, np.where(m2, d, d2)); i2 = np.where(m1, i1, np.where(m2, n, i2))
        d1 = np.where(m1, d, d1); i1 = np.where(m1, n, i1)
    pal = np.stack([_col(c) for c in P['hides']])
    blk = pal[sk[i1]].copy()
    mott = _noise(rows, cols, 40, 90, seed+1)*.07 + _noise(rows, cols, 140, 300, seed+2)*.035
    blk *= (1 + mott)[..., None]
    # a darker edge to each hide, then the seam: a line, and stitches across it
    ax_, ay_ = sx[i1], sy[i1]; bx_, by_ = sx[i2], sy[i2]
    e = (np.sqrt(d2) - np.sqrt(d1))                          # about twice the distance to the seam
    blk *= (1 - .16*np.clip(1 - e/.25, 0, 1))[..., None]
    tx, ty = -(by_ - ay_), (bx_ - ax_); tl = np.hypot(tx, ty) + 1e-6; tx /= tl; ty /= tl
    along = X*tx + Y*ty
    seam = e < .022; stitch = (e < .085) & (np.mod(along/.11, 1.0) < .30)
    blk[seam | stitch] = _col(P['stitch'])
    blk *= (1 - .10*np.clip((np.abs(Y - C/2)/(C/2)), 0, 1)**3)[..., None]     # the underside a shade darker (v = .5 is the top)
    put(0, .5, blk)
    # --- the hull's sides, starboard then port, laid out round the skin (keel at the bottom of the strip, gunwale at 1, the bow
    # bulwark above): strakes that sweep up with the hull to stern and stem, butt joints, iron bands with rivets, the bow's
    # iron plates, runes; in the spare corners a paddle vane's board and, forward of the stem, the ram's blade seen flat
    Bw = S['bulwark']; RO = ram_outline(S)
    def side(port):
        rows = int(SZ*.1875); us = (np.arange(SZ)+.5)/SZ; vs = (np.arange(rows)+.5)/rows
        f = (1 - us) if port else us
        Yy, Vv = np.meshgrid(SIDE['y0'] + f*(SIDE['y1']-SIDE['y0']), vs*VMAX)
        Gg = np.array([girth(S, y) for y in Yy[0]], np.float32)[None, :]; Mm = Vv*Gg          # metres round the skin from the keel
        hb = np.array([bulwark_h(S, y) for y in Yy[0]], np.float32)[None, :]
        NS = 9; strake = np.floor(Vv*NS); off = np.mod(strake*1.7, 2.4)
        butt = np.floor((Yy + off)/2.4); tone = np.mod(np.sin(strake*12.9 + butt*78.2 + seed)*43758.5, 1.0)
        wood = _col(P['wood'])*(.84 + .26*tone)[..., None]
        grain = np.sin(Yy*7 + 3*np.sin(Vv*150 + Yy*.6) + strake*3)*.05
        wood *= (1 + grain + .05*_noise(rows, SZ, 12, 120, seed+5 + port))[..., None]
        wood[np.abs(np.mod(Vv*NS, 1) - .5) > .43] *= .50                    # the seams between strakes
        wood[np.abs(np.mod((Yy + off)/2.4, 1) - .5) > .497] *= .6            # butt joints
        nail = (np.abs(np.mod((Yy + off)/2.4, 1) - .5) > .47) & (np.abs(np.mod(Vv*NS, 1) - .5) < .12); wood[nail] *= .55
        blk = wood.astype(np.float32)
        iron = _col(P['iron'])*(1 + .08*_noise(rows, SZ, 10, 80, seed+9))[..., None]
        hullm = Vv <= 1.0
        for by in H['bands']:
            m = (np.abs(Yy - by) < .14) & hullm; blk[m] = iron[m]; e = m & (np.abs(Yy - by) > .115); blk[e] *= .6
            rv = m & (np.abs(np.abs(Yy - by) - .07) < .028) & (np.abs(np.mod(Mm/.26, 1) - .5)*.26 < .028); blk[rv] = _col(P['rivet'])
        # the bow's iron: plates with rivets round their edges
        bow = (Yy > H['plates']) & hullm
        pc, pr = .92, 1/3
        pi_ = np.floor((Yy - H['plates'])/pc); pj = np.floor(Vv/pr); pt = np.mod(np.sin(pi_*31.1 + pj*17.3 + seed)*9731.7, 1.0)
        plate = _col(P['iron'])*(.80 + .28*pt)[..., None]*(1 + .06*_noise(rows, SZ, 20, 160, seed+12))[..., None]
        blk[bow] = plate[bow]
        fy = np.abs(np.mod((Yy - H['plates'])/pc, 1) - .5)*pc; fv = np.abs(np.mod(Vv/pr, 1) - .5)*pr*Gg      # metres in from a plate's edges
        pe = bow & ((fy > pc/2 - .025) | (fv > pr*Gg/2 - .025)); blk[pe] *= .5
        rv = bow & (((np.abs(fy - (pc/2 - .085)) < .026) & (np.abs(np.mod(Mm/.17, 1) - .5)*.17 < .026)) |
                    ((np.abs(fv - (pr*Gg/2 - .085)) < .026) & (np.abs(np.mod(Yy/.17, 1) - .5)*.17 < .026)))
        blk[rv] = _col(P['rivet'])
        sc = (np.abs(np.sin(Yy*23 + Mm*61 + _noise(rows, SZ, 8, 60, seed+14)*6)) < .03) & bow; blk[sc] *= 1.3
        rust = (_noise(rows, SZ, 30, 260, seed+15) > 1.35) & bow; blk[rust] = blk[rust]*.7 + _col((96, 62, 40))*.3
        # an iron sheer strake under the gunwale with a row of rivets, the keel's iron, an iron corner at the stern
        m = hullm & (Mm > Gg - .24); blk[m] = (_col(P['iron_dark'])*1.25)[None, :]*np.ones_like(blk)[m]/1.0
        rv = hullm & (np.abs(Mm - (Gg - .12)) < .03) & (np.abs(np.mod(Yy/.28, 1) - .5)*.28 < .03); blk[rv] = _col(P['rivet'])
        m = Mm < .10; blk[m] = _col(P['iron_dark'])
        m = hullm & (Yy < H['stern'] + .16); blk[m] = iron[m]
        rv = m & (np.abs(Yy - H['stern'] - .08) < .028) & (np.abs(np.mod(Mm/.22, 1) - .5)*.22 < .028); blk[rv] = _col(P['rivet'])
        # the belly in its own shade: darker under the turn of the bilge
        sh = .66 + .34*np.clip(Vv/.62, 0, 1)**1.3; blk[hullm] *= sh[hullm][:, None]
        # above the gunwale: the rim's iron; the bow bulwark's planks between an iron sill and cap, iron posts, a row of runes
        blk[~hullm] = _col(P['iron_dark'])
        hm = (Vv - 1)*GB; bw = (~hullm) & (Yy > Bw['from'] - .02) & (Yy < RAM_Y0 - .04) & (hm < hb + .02)
        bpl = np.floor(hm/.21); bwood = _col(P['wood'])*(.86 + .25*np.mod(np.sin(bpl*9.1 + seed)*4375.5, 1.0))[..., None]*(1 + .06*np.sin(Yy*9 + bpl*2))[..., None]
        blk[bw] = bwood[bw]; blk[bw & (np.abs(np.mod(hm/.21, 1) - .5) > .44)] *= .55
        capm = bw & ((hm > hb - .12) | (hm < .09) | (np.abs(np.mod((Yy - Bw['from'])/.86, 1) - .5) > .455) | (Yy < Bw['from'] + Bw['rake'] + .06))
        blk[capm] = iron[capm]
        rv = bw & (((np.abs(hm - (hb - .065)) < .026) | (np.abs(hm - .05) < .026)) & (np.abs(np.mod(Yy/.2, 1) - .5)*.2 < .026)); blk[rv] = _col(P['rivet'])
        # the runes: cut into the bow's plates, on small plates of their own between the bands, and small along the bulwark;
        # read the right way from either side
        def mark(cu, cm, size, gl, Vm, own):
            Uu = (Yy - cu)*(-1 if port else 1) + cu              # the glyph's own across, so it is not mirrored on the port side
            if own:
                pm = (np.abs(Yy - cu) < size*.46) & (np.abs(Vm - cm) < size*.66); blk[pm] = plate[pm]*.95*sh[pm][:, None]
                blk[pm & ((np.abs(np.abs(Yy - cu) - size*.39) < .02) | (np.abs(np.abs(Vm - cm) - size*.59) < .02))] = _col(P['rivet'])
            m = rune_mask(Uu, Vm, cu, cm, size, gl, .16); m2 = rune_mask(Uu, Vm - .014, cu, cm, size, gl, .24) & ~m
            blk[m2] *= .5; blk[m] = _col(P['rune'])               # the cut, and its shadow
        hullmarks = [(3.28, .70, .58, 0, 0), (3.94, .70, .58, 2, 0), (4.60, .70, .58, 4, 0), (-2.30, .72, .42, 1, 1), (.70, .72, .42, 3, 1)]
        if port: hullmarks = [(3.28, .70, .58, 5, 0), (3.94, .70, .58, 1, 0), (4.60, .70, .58, 2, 0), (-2.30, .72, .42, 3, 1), (.70, .72, .42, 0, 1)]
        for cu, cv, size, gl, own in hullmarks: Vm = np.where(hullm, Vv*girth(S, cu), -9); mark(cu, cv*girth(S, cu), size, gl, Vm, own)
        for i, cu in enumerate((4.02, 4.45, 4.88, 5.31)):
            mark(cu, .10 + (bulwark_h(S, cu) - .23)/2, .26, (i*2 + 1 + 3*port) % len(RUNES), np.where(bw, hm, -9), 0)
        # a paddle vane's board: riveted iron, worn at its edges, two straps across it
        va = (Yy - VANE['y0'])/(VANE['y1']-VANE['y0']); vb = (Vv - VANE['v0'])/(VANE['v1']-VANE['v0']); vm = (va > 0) & (va < 1) & (vb > 0) & (vb < 1)
        board = _col((98, 90, 82))*(1.0 + .10*_noise(rows, SZ, 30, 200, seed+21) + .05*np.sin(vb*37 + _noise(rows, SZ, 6, 90, seed+22)*3))[..., None]
        blk[vm] = board[vm]
        ea = np.minimum(va, 1-va)*1.45; eb = np.minimum(vb, 1-vb)*.9                     # metres in from the board's edges, about
        blk[vm & ((ea < .035) | (eb < .035))] *= .55
        blk[vm & (np.abs(vb - .5) < .012)] *= .6                                         # two plates butted down the middle
        rv = vm & (((np.abs(eb - .10) < .03) | (np.abs(vb - .5)*.9 > .0) & (np.abs(np.abs(vb - .5)*.9 - .06) < .026)) & (np.abs(np.mod(va*1.45/.19, 1) - .5)*.19 < .03) |
                   (np.abs(ea - .10) < .03) & (np.abs(np.mod(vb*.9/.16, 1) - .5)*.16 < .03))
        blk[rv] = _col(P['rivet'])
        rust = vm & (_noise(rows, SZ, 26, 240, seed+23) > 1.1); blk[rust] = blk[rust]*.65 + _col((104, 66, 42))*.35
        # the ram's blade forward of the stem, seen flat: pitted iron scored along its sweep, bright and rusty where it is torn
        rm = Yy > RAM_Y0 - .02; Zz = SIDE['z0'] + Vv/VMAX*(SIDE['z1']-SIDE['z0'])
        steel = _col(P['iron'])*(.98 + .14*_noise(rows, SZ, 40, 300, seed+31) + .08*_noise(rows, SZ, 9, 70, seed+32))[..., None]
        blk[rm] = steel[rm]
        sc = rm & (np.abs(np.sin((Yy*.8 + Zz)*26 + _noise(rows, SZ, 8, 60, seed+33)*5)) < .05); blk[sc] *= 1.28
        d = np.full(Yy.shape, 9.0, np.float32)
        for (y0, z0), (y1, z1) in zip(RO, RO[1:] + RO[:1]):
            if max(y0, y1) < RAM_Y0 - .3: continue
            dy, dz = y1-y0, z1-z0; t = np.clip(((Yy-y0)*dy + (Zz-z0)*dz)/(dy*dy + dz*dz + 1e-9), 0, 1); d = np.minimum(d, np.hypot(Yy - (y0 + t*dy), Zz - (z0 + t*dz)))
        e1 = rm & (d < .14) & (_noise(rows, SZ, 50, 380, seed+35) > -.4); blk[e1] = blk[e1]*.62 + _col((104, 64, 40))[None, :]*.38                   # rust creeping in from the tears
        e2 = rm & (d < .032); blk[e2] = _col((140, 138, 132))                                            # the torn edge, bright
        pit = rm & (_noise(rows, SZ, 60, 420, seed+34) > 1.5); blk[pit] *= .6
        return blk
    put(0, .3125, side(False)); put(0, .125, side(True))
    # --- the deck: planks fore and aft, nails, a hatch
    rows = int(SZ*.125); us = (np.arange(SZ//2)+.5)/(SZ//2); vs = (np.arange(rows)+.5)/rows
    Yy, Xx = np.meshgrid(DECK['y0'] + us*(DECK['y1']-DECK['y0']), (vs - .5)*2*DECK['x'])
    pk = np.floor(Xx/.2); off = np.mod(pk*1.3, 3.0); bt = np.floor((Yy + off)/3.0)
    tone = np.mod(np.sin(pk*7.7 + bt*41.3 + seed)*43758.5, 1.0)
    blk = (_col(P['deck'])*(.82 + .24*tone)[..., None]).astype(np.float32)
    blk *= (1 + .05*np.sin(Yy*9 + np.sin(Xx*30)*2))[..., None]
    blk[np.abs(np.mod(Xx/.2, 1) - .5) > .45] *= .55
    blk[np.abs(np.mod((Yy + off)/3.0, 1) - .5) > .494] *= .6
    hatch = (np.abs(Yy - 1.0) < .55) & (np.abs(Xx) < .5); blk[hatch] *= .7; blk[hatch & ((np.abs(np.abs(Yy - 1) - .5) < .04) | (np.abs(np.abs(Xx) - .45) < .04))] = _col(P['iron_dark'])
    blk[(np.hypot(Yy - S['cage']['y'], Xx) < S['cage']['r']*1.15)] *= .75     # soot round the engine
    put(0, 0, blk)
    # --- plain colours
    sw = {'iron': P['iron'], 'iron_dark': P['iron_dark'], 'chain': (60, 58, 56), 'wood': P['wood'], 'timber': P['wood2'],
          'skin': (196, 148, 118), 'beard': (132, 80, 44), 'beard2': (156, 100, 56), 'cloth': (98, 80, 58), 'leather': (78, 56, 38),
          'steel': (138, 138, 134), 'brass': (150, 118, 60), 'plate': (82, 78, 74), 'black': (24, 24, 24), 'rope': (140, 116, 80),
          'deckwood': (104, 76, 50)}
    for k, (u, v) in SW.items():
        r0, c0 = int((v - .03125)*SZ), int((u - .03125)*SZ); img[r0:r0 + SZ//16, c0:c0 + SZ//16] = _col(sw[k])
    img *= (1 + .04*_noise(SZ, SZ, 48, 48, seed+3))[..., None]
    img *= (1 + .025*np.random.default_rng(seed).standard_normal((SZ, SZ)).astype(np.float32))[..., None]
    img = np.clip(img, 0, 1)
    rgba = np.concatenate([img, np.ones((SZ, SZ, 1), np.float32)], axis=2)
    im = bpy.data.images.get(S['slug']+'-paint') or bpy.data.images.new(S['slug']+'-paint', SZ, SZ)
    im.pixels.foreach_set(rgba.ravel()); im.update(); return im

# ------------------------------------------------------------------ checks and export
def tris(o): return sum(len(p.vertices)-2 for p in o.data.polygons)

def check(S, obs):
    want = ['body', 'paddle', 'rudder', 'arc_l', 'arc_r', 'arc_l_gun', 'arc_r_gun']
    missing = [w for w in want if w not in obs]
    pts = [o.matrix_world @ v.co for o in obs.values() for v in o.data.vertices]
    xs = [p.x for p in pts]; ys = [p.y for p in pts]; zs = [p.z for p in pts]
    length = max(ys)-min(ys); n = sum(tris(o) for o in obs.values())
    ok = not missing and abs(length - S['length']) < .08*S['length']
    print(f"  length {length:.2f} m (wanted about {S['length']}, {length:.1f} goblins), beam {max(xs)-min(xs):.2f} m, height {max(zs)-min(zs):.2f} m, "
          f"triangles {n}, parts missing: {missing or 'none'}  ->  {'OK' if ok else 'NOT OK'}")
    return ok, n

def export(root, obs, path):
    bpy.ops.object.select_all(action='DESELECT'); root.select_set(True)
    for o in obs.values(): o.select_set(True)
    bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
                              export_materials='EXPORT', export_cameras=False, export_lights=False, export_animations=False,
                              export_image_format='JPEG', export_jpeg_quality=88)

def folder_out():
    f = os.environ.get('RABBLINGS_EXPORT')
    if f: return f
    here = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
    return os.path.normpath(os.path.join(here, '..', 'flight', 'models', 'fantasy'))

def clear():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes): bpy.data.meshes.remove(m)

def run(S):
    print('Building', S['name'])
    out = folder_out(); os.makedirs(out, exist_ok=True); counts = {}
    for far in (False, True):
        clear(); root, obs = build(S, far)
        ok, n = check(S, obs); counts['lod1' if far else 'near'] = n
        if not ok: print('  Not exported: fix the numbers above first.'); return
        export(root, obs, os.path.join(out, S['slug'] + ('_lod1' if far else '') + '.glb'))
    im = bpy.data.images[S['slug']+'-paint']; im.filepath_raw = os.path.join(out, S['slug']+'.png'); im.file_format = 'PNG'; im.save()
    print('  near', counts['near'], 'triangles, far', counts['lod1'], '; written to', out)

SHIPS = {'zeppelin': 'DWARF_ZEPPELIN'}
if __name__ == '__main__':
    want = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    for w in (want or list(SHIPS)): run(globals()[SHIPS[w]])
