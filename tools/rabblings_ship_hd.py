"""Rabblings Engine: the high-detail ship builder, for models at the Target level of docs/MODEL-QUALITY.md. Our own code,
our own shapes and paint, to published sizes. A companion to tools/rabblings_ship.py (whose stand-in specs stay as they
are for the other ships); it uses that file's lofting helpers and adds:

  - hulls lofted from real cross-sections (a U-boat's pressure hull, saddle tanks and casing; a ship's frames), cut into
    bands (deck, topsides, bottom) with their own true-to-size UVs
  - every fitting modelled to its drawing's size (guns, hatches, wires, rails, vents, boats, radar)
  - one unique 2048 picture set (base colour sRGB, normal OpenGL green-up, ORM: occlusion R, roughness G, metal B) laid
    out by Blender's own UV packing, weighted so the parts seen close (tower, bridge, guns) get the most pixels, plus one
    tiling 1024 deck set (wood slats, planking or steel) at about 500 pixels a metre
  - the pictures made by baking: Cycles bakes each texel's position, normal, part kind, curvature and ambient occlusion
    from the model, and the paint, weathering and the fine detail (plate seams, welds, limber holes, rivet lines, planks)
    are worked out from those in numpy, the fine detail as a height that becomes the normal map. That is the "bake from a
    high-detail copy" of the standard, without the triangles: the detail is exact to the texel and costs nothing to draw
  - <slug>.glb (LOD0), <slug>_lod1.glb (about a quarter, 1024 pictures), <slug>_lod2.glb (about a twentieth, 512
    pictures, the moving parts merged), <slug>_damaged.glb (holed and scorched), each with a `collision` node (a few
    boxes, never drawn: its material is fully cut away, and deep/dpmain.js hides it), `walk` (the decks people stand on,
    never drawn) and `ladder_<n>` empties (the foot of each ladder; extras.top is its top)

    python3 tools/rabblings_ship_hd.py -- viic corvette freighter      (or blender -b -P tools/rabblings_ship_hd.py -- viic)
The files go to RABBLINGS_EXPORT if set, else deep/models. RABBLINGS_QUICK=1 bakes at 512 for a fast look.

Plain markings only (docs/MODEL-QUALITY.md, Offensive symbols): no flag, emblem, pennant number or national marking is
painted into any of these models; the U-boat's tower carries no emblem. Markings are for the game to lay on as decals.

Axes and parts as tools/rabblings_ship.py: metres, bow along +Y, starboard +X, up +Z in Blender (exported +Y up, bow -Z);
the root on the waterline amidships; each moving part its own object turning about its own X axis.
"""
import bpy, bmesh, math, os, sys, json, struct, time, random
import numpy as np
from mathutils import Vector, Matrix
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
sys.path.insert(0, HERE)
import rabblings_ship as rs

QUICK = os.environ.get('RABBLINGS_QUICK') == '1'
SZ = 512 if QUICK else 2048          # the unique picture set
TILE = 256 if QUICK else 1024        # the tiling deck set
TILE_M = 2.0                         # metres of deck one tile covers (1024 / 2 m = 512 px a metre)

# the kinds of surface, painted by kind (the part kind baked into the picture)
K = {'deck': 0, 'paint': 1, 'paint2': 2, 'dark': 3, 'gun': 4, 'brass': 5, 'glass': 6, 'canvas': 7, 'wood': 8, 'black': 9, 'rust': 10,
     'rope': 11, 'white': 12, 'red': 13, 'green': 14, 'deckpaint': 15, 'funnel': 16, 'grating': 17, 'rubber': 18, 'lens': 19,
     'boat': 20, 'float': 21, 'band': 22, 'mast': 23}

# ------------------------------------------------------------------ the pieces of a model
class Model:
    def __init__(self, S):
        self.S = S; self.pieces = []; self.pivots = {}; self.ladders = []; self.walks = []; self.colls = []; self.notes = []
    def add(self, ob, kind, w=1.0, lod=1, part=None, deck=False):
        """ob: a piece; kind: its surface (K); w: its share of the picture (1 = the hull's sides); lod: the lowest detail
        level it is kept at (0 close only, 1 also middle distance, 2 at every distance); part: the moving part it belongs to"""
        if ob is None: return None
        ob['hd'] = 1; self.pieces.append({'name': ob.name.split('.')[0], 'ob': ob, 'kind': K[kind] if isinstance(kind, str) else kind, 'w': w, 'lod': lod, 'part': part, 'deck': deck})
        return ob
    def pivot(self, part, origin, xaxis, zhint=(0, 0, 1)): self.pivots[part] = (origin, xaxis, zhint)

def new(name):
    me = bpy.data.meshes.new(name); ob = bpy.data.objects.new(name, me); rs.COL.objects.link(ob); return ob, me

def grid(name, rings, uvs=None, close=False, flip=False):
    """a surface through rings of points (open polylines, or closed if close), with UVs given per point (metres)"""
    n = len(rings[0]); verts = [p for r in rings for p in r]; faces = []
    m = n if close else n-1
    for i in range(len(rings)-1):
        for j in range(m):
            a, b, c, d = i*n+j, i*n+(j+1) % n, (i+1)*n+(j+1) % n, (i+1)*n+j
            q = [a, b, c, d] if not flip else [a, d, c, b]
            faces.append(q)
    ob, me = new(name); me.from_pydata([tuple(v) for v in verts], [], faces)
    if uvs:
        uvl = me.uv_layers.new(name='UVMap'); arr = []
        for fi, q in enumerate(faces):
            for vi in q:
                i, j = divmod(vi, n); arr.extend(uvs[i][j])
        uvl.data.foreach_set('uv', arr)
    me.validate(); me.update(); return ob

def outward(ob, centre_fn):
    """turn a surface's faces to face away from centre_fn(face centre) (a point inside the solid)"""
    me = ob.data; s = 0.0
    for f in me.polygons:
        c = f.center; s += f.normal.dot(c - Vector(centre_fn(c))) * f.area
    if s < 0:
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.reverse_faces(bm, faces=bm.faces, flip_multires=False); bm.to_mesh(me); bm.free(); me.update()
    return ob

def resample(poly, n):
    """n points evenly spaced by length along a polyline"""
    P = np.array(poly, float); d = np.r_[0, np.cumsum(np.hypot(*(np.diff(P, axis=0).T)))]
    if d[-1] < 1e-6: return [tuple(P[0])]*n, np.zeros(n)
    t = np.linspace(0, d[-1], n); return [tuple(np.interp(tt, d, P[:, k]) for k in range(P.shape[1])) for tt in t], t

def bands_hull(M, name, ys, section, counts, kinds, weights, lods=None, chunk=14):
    """the hull: at each station y, section(y) -> the starboard half from the top centre to the keel as a dense (x, z)
    polyline and the lengths along it where each band starts; counts: points per band; each band is lofted (mirrored to
    port) in chunks of stations, with UVs in metres (along, around)"""
    nb = len(counts); per = [[] for _ in range(nb)]
    for y in ys:
        poly, cuts = section(y)
        P = np.array(poly, float); d = np.r_[0, np.cumsum(np.hypot(*(np.diff(P, axis=0).T)))]
        edges = list(cuts) + [d[-1]]
        for b in range(nb):
            a0, a1 = edges[b], edges[b+1]; t = np.linspace(a0, a1, counts[b])
            pts = [(float(np.interp(tt, d, P[:, 0])), y, float(np.interp(tt, d, P[:, 1]))) for tt in t]
            per[b].append((pts, t))
    out = []
    for b in range(nb):
        for side in (1, -1):
            for c0 in range(0, len(ys)-1, chunk):
                idx = list(range(c0, min(len(ys), c0+chunk+1)))
                if len(idx) < 2: continue
                rings = []; uvs = []
                for i in idx:
                    pts, t = per[b][i]; rings.append([(side*p[0], p[1], p[2]) for p in pts]); uvs.append([(ys[i], tt) for tt in t])
                ob = grid('%s_%d' % (name, b), rings, uvs)
                outward(ob, lambda c: (0, c.y, c.z + (1.0 if b == 0 else 0)) if b else (0, c.y, -50))
                if kinds[b] == 'deck':                        # a step in the deck (a forecastle's break, an island's end) is a wall: painted, not planked
                    bm = bmesh.new(); bm.from_mesh(ob.data); bm.normal_update(); walls = [f for f in bm.faces if abs(f.normal.z) < .5]
                    if walls:
                        w2 = ob.copy(); w2.data = ob.data.copy(); rs.COL.objects.link(w2); w2.name = 'break'
                        b2 = bmesh.new(); b2.from_mesh(w2.data); b2.normal_update(); bmesh.ops.delete(b2, geom=[f for f in b2.faces if abs(f.normal.z) >= .5], context='FACES')
                        b2.to_mesh(w2.data); b2.free(); w2.data.uv_layers.remove(w2.data.uv_layers[0]); M.add(w2, kinds[1], 1.0, 2)
                        bmesh.ops.delete(bm, geom=walls, context='FACES'); bm.to_mesh(ob.data)
                    bm.free()
                M.add(ob, kinds[b], weights[b], (lods or [2]*nb)[b], deck=(kinds[b] == 'deck'))
                out.append(ob)
    return out

def tube(name, pts, r, seg=6):
    """a rail or wire through points"""
    obs = [rs.cylinder(name, pts[i], pts[i+1], r, seg) for i in range(len(pts)-1)]
    return rs.join(name, obs) if len(obs) > 1 else obs[0]

def lathe(name, base, axis, prof, seg=16, caps=True):
    """a round thing turned about axis from base: prof [(along, radius)]"""
    base = Vector(base); ax = Vector(axis).normalized()
    u = ax.cross(Vector((0, 0, 1)) if abs(ax.z) < .9 else Vector((1, 0, 0))).normalized(); v = ax.cross(u)
    loops = [[base + ax*a + (u*math.cos(t) + v*math.sin(t))*max(r, 1e-3) for t in (2*math.pi*k/seg for k in range(seg))] for a, r in prof]
    return rs.loft(name, [[tuple(p) for p in L] for L in loops], caps)

def plate(name, poly, axis='x', at=0.0, th=.05):
    """a flat plate: poly [(a, b)] in the plane across axis (x: points are (y, z)), th thick"""
    bm = bmesh.new(); ring0 = []; ring1 = []
    for a, b in poly:
        p0 = {'x': (at-th/2, a, b), 'y': (a, at-th/2, b), 'z': (a, b, at-th/2)}[axis]; p1 = {'x': (at+th/2, a, b), 'y': (a, at+th/2, b), 'z': (a, b, at+th/2)}[axis]
        ring0.append(bm.verts.new(p0)); ring1.append(bm.verts.new(p1))
    bm.faces.new(ring0); bm.faces.new(list(reversed(ring1)))
    n = len(poly)
    for i in range(n): bm.faces.new((ring0[(i+1) % n], ring0[i], ring1[i], ring1[(i+1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob, me = new(name); bm.to_mesh(me); bm.free(); return ob

def torus(name, c, R, r, axis=(0, 0, 1), seg=20, sides=6):
    c = Vector(c); ax = Vector(axis).normalized(); u = ax.cross(Vector((0, 0, 1)) if abs(ax.z) < .9 else Vector((1, 0, 0))).normalized(); v = ax.cross(u)
    loops = []
    for k in range(seg+1):
        t = 2*math.pi*k/seg; d = u*math.cos(t) + v*math.sin(t); cen = c + d*R
        loops.append([tuple(cen + (d*math.cos(s) + ax*math.sin(s))*r) for s in (2*math.pi*j/sides for j in range(sides))])
    ob = rs.loft(name, loops, caps=False); return ob

def foil(name, root, tip_off, chord, th, n=8, axis_span=(1, 0, 0)):
    """a hydroplane or rudder: a thin foil, root centre, the tip at root + tip_off, chord along Y"""
    def sec(c0, ch):
        pts = []
        for k in range(n):
            a = 2*math.pi*k/n; x = .5*(1+math.cos(a)); t = th*ch*.5*(math.sqrt(max(0, x))*1.4 - x*.4)*(1 if math.sin(a) >= 0 else -1)
            pts.append((x - .4, t))
        return pts
    span = Vector(tip_off); sp = span.normalized(); up = Vector((0, 0, 1)) if abs(sp.z) < .9 else Vector((1, 0, 0)); fw = Vector((0, 1, 0))
    nrm = sp.cross(fw).normalized() if abs(sp.dot(fw)) < .9 else up
    loops = []
    for s, ch in ((0, chord), (1, chord*.85)):
        c0 = Vector(root) + span*s
        loops.append([tuple(c0 + fw*(-px*ch) + nrm*pz) for px, pz in sec(c0, ch)])
    return rs.loft(name, loops, True)

# ------------------------------------------------------------------ the Type VIIC (early 1942)
VIIC = {'slug': 'uboat-type-viic', 'name': 'Type VIIC U-boat (early 1942: Turm 0 with the Wintergarten and one 2 cm C/30; 8.8 cm SK C/35; net cutter)',
        'seed': 7, 'length': 67.1, 'beam': 6.2, 'draft': 4.74, 'sub': True, 'level': 'Target', 'sets': 2,
        'tris': (15000, 20000, 30000), 'lod1': .25, 'lod2': 700, 'ao': 1.2,
        'sources': [
            'Length overall 67.1 m, beam 6.18-6.2 m, draught 4.74 m, pressure hull 50.5 m long and 4.7 m across: en.wikipedia.org/wiki/Type_VII (retrieved 29 Dec 2026), convoyweb.org.uk/os33/viic.htm',
            'Twin rudders, one behind each screw (from the VIIB on): en.wikipedia.org/wiki/Type_VII',
            'The 8.8 cm SK C/35 deck gun, removed from the end of 1942: en.wikipedia.org/wiki/Type_VII; so early 1942 is chosen, with the gun and the net cutter still fitted',
            'Conning tower Turm 0 with the open Wintergarten aft carrying one 2 cm C/30, as fitted to front boats in 1941-42; the bigger Turm 2 and twin 2 cm mounts came from late 1942 (general knowledge of the class; uboatarchive.net late-war configurations notes)',
            'Saddle tanks, limber (free-flooding) holes in the casing, the jumping wires, the hatches and the dive planes placed from published general-arrangement drawings and period photographs, looked at, never traced',
            'Guesses where the sources are silent: the exact limber-hole pattern (ours, of the right size and kind), the saddle tanks\' lengthwise extent (about 30 m), the bow planes\' place (about 8.5 m from the bow, 2 m below the water)',
            'Paint: hellgrau upperworks, a darker grey below the casing, black-grey anti-fouling below the water: the usual Atlantic front-boat scheme; boats differed and the shades are argued over',
            'No emblem on the tower (Plain markings): many boats carried one; it is left off, and the tower is finished without it']}

def viic(M):
    S = M.S; L = S['length']; H = L/2
    # the shape of the boat, station by station (y, metres forward of amidships)
    def sstep(a, b, x):
        t = min(1, max(0, (x-a)/(b-a))); return t*t*(3-2*t)
    def zdeck(y):
        return 1.25 + .95*max(0, (y-17)/(H-17))**1.8 - .6*max(0, (-y-19)/(H-19))**1.4
    def zkeel(y):
        if y > 24.5: return -4.74 + 6.1*((y-24.5)/(H-24.5))**1.7
        if y < -21: return -4.74 + 2.5*((-21-y)/(H-21))**1.35
        return -4.74
    def hull_hw(y):                                            # the outer hull's half breadth, without the saddle tanks
        if y > 9: return 2.36*max(.012, 1-((y-9)/(H-9+.4))**2.1)**.62
        if y < -11: return 2.36*max(.012, 1-((-11-y)/(H-11+.3))**2.0)**.85
        return 2.36
    def saddle(y):                                             # 0..1, the saddle tanks' fullness
        a = sstep(-18.5, -13.5, y)*sstep(16.5, 11.5, y); return math.sqrt(max(0, a))
    def casing_hw(y):
        w = 1.42 + .28*math.exp(-((y-9.8)/2.4)**2) + .1*math.exp(-((y+1)/6)**2)   # wider at the gun and about the tower
        if y > 6: w *= max(.05, 1-((y-6)/(H-6+.2))**2)**.75
        if y < -9: w = w*max(.22, 1-((-9-y)/(H-9+.6))**2)**.6
        return w
    def section(y):
        zd = zdeck(y); zk = zkeel(y); hw = hull_hw(y); sd = saddle(y); cw = casing_hw(y)
        zc = (zk + min(zd-.5, .4))/2; az = (min(zd-.5, .4) - zk)/2       # the outer hull: an ellipse
        cx, cz = 0.0, (zd+zk)/2
        def ell(th, ex, ez, ax_, az_):                         # how far along the ray from (cx, cz) to the ellipse's edge
            if ax_ < 1e-4 or az_ < 1e-4: return 0.0
            dx, dz = math.cos(th), math.sin(th); ox, oz = cx-ex, cz-ez
            A = (dx/ax_)**2 + (dz/az_)**2; Bq = 2*(ox*dx/ax_**2 + oz*dz/az_**2); C = (ox/ax_)**2 + (oz/az_)**2 - 1
            disc = Bq*Bq - 4*A*C
            if disc < 0: return 0.0
            t = (-Bq + math.sqrt(disc))/(2*A); return max(0.0, t)
        def rbox(th, hw_, z0, z1, p=7.0):                      # a rounded box (superellipse) x in +-hw_, z0..z1
            ezc, ezh = (z0+z1)/2, (z1-z0)/2
            if hw_ < 1e-4 or ezh < 1e-4: return 0.0
            dx, dz = math.cos(th), math.sin(th); lo, hi = 0.0, 30.0
            for _ in range(30):
                m = (lo+hi)/2; x = cx + dx*m; z = cz + dz*m
                if (abs(x)/hw_)**p + (abs(z-ezc)/ezh)**p < 1: lo = m
                else: hi = m
            return lo
        pts = []
        for k in range(361):
            th = math.pi/2 - math.pi*k/360
            r1 = ell(th, 0, zc, hw, az)
            r2 = ell(th, 2.2, -1.62, .9*sd, 1.72*sd) if sd > .02 else 0.0
            r3 = rbox(th, cw, zc, zd, 8.0 if y < 25 else 4.0)
            r = (r1**10 + r2**10 + r3**10)**.1
            pts.append((max(0.0, math.cos(th)*r), cz + math.sin(th)*r))
        pts[0] = (0.0, pts[0][1]); pts[-1] = (0.0, pts[-1][1])
        P = np.array(pts); d = np.r_[0, np.cumsum(np.hypot(*(np.diff(P, axis=0).T)))]
        top = next((i for i in range(len(pts)) if pts[i][1] < zd - .035), 1)              # the deck's edge
        wl = next((i for i in range(top, len(pts)) if pts[i][1] < -.35), len(pts)-2)     # below the boot-top
        return pts, [0.0, d[top], d[wl]]
    t = np.linspace(-1, 1, 82); ys = [H*(.5*u + .5*math.sin(u*math.pi/2)) for u in t]
    ys[0] = -H + .02; ys[-1] = H - .02
    bands_hull(M, 'vhull', ys, section, (4, 13, 13), ('deck', 'paint2', 'paint'), (0, 1.15, .3), (2, 2, 2))
    M.zdeck = zdeck; M.casing_hw = casing_hw; M.saddle = saddle; M.zkeel = zkeel
    M.walks.append([(-1.0, -26.0, zdeck(-26)+.02), (1.0, -26.0, zdeck(-26)+.02), (1.0, 26.0, zdeck(26)+.02), (-1.0, 26.0, zdeck(26)+.02)])
    # ---- the conning tower (Turm 0): its fairing, the bridge's coaming, the Wintergarten
    def plan(yf, yr, w, nose=2.2, back=1.0, n=17):
        """a tower ring in plan: (x, y) from the nose round the starboard side to the back and up the port side"""
        side = []
        for k in range(n):
            s = k/(n-1); y = yf + (yr-yf)*s
            if y > yf - nose: x = w*math.sqrt(max(0, 1-((y-(yf-nose))/nose)**2))**.9
            elif y < yr + back: x = w*math.sqrt(max(0, 1-(((yr+back)-y)/back)**2))
            else: x = w
            side.append((max(x, .02), y))
        return side + [(-x, y) for x, y in reversed(side[1:-1])]
    rings = []
    for z, yf, yr, w in ((1.2, 5.3, -6.9, 1.5), (1.9, 4.8, -6.5, 1.45), (3.3, 4.15, -5.9, 1.37), (4.6, 3.82, -5.55, 1.33), (5.4, 3.7, -5.45, 1.32)):
        rings.append([(x, y, z) for x, y in plan(yf, yr, w, nose=2.0 if z > 3 else 2.8, back=1.2)])
    tw = rs.loft('tower', rings, caps=False); M.add(tw, 'paint2', 1.7, 2)
    M.add(lid_from(plan(-2.7, -5.45, 1.32, .25, 1.2), 5.4, 'wgfloor'), 'grating', 1.0, 2)
    co = []                                                    # the bridge's coaming: out, over the lip and down inside
    for z, inset, yf, w in ((5.4, 0, 3.72, 1.335), (6.5, 0, 3.85, 1.37), (6.78, 0, 3.98, 1.44), (6.84, .06, 3.92, 1.38), (6.7, .1, 3.8, 1.27), (5.55, .1, 3.62, 1.22)):
        co.append([(x, y, z) for x, y in plan(yf - inset, -2.9 + inset, w - (0 if inset == 0 else 0), nose=2.0, back=.5)])
    cm = rs.loft('coaming', co, caps=False)
    for v in cm.data.vertices:                                  # the coaming steps down at its after end, to the Wintergarten's rail
        if v.co.z > 6.0: v.co.z -= .78*min(1.0, max(0.0, (-1.7 - v.co.y)/.9))**1.5
    cm.data.update(); M.add(cm, 'paint2', 1.8, 2)
    M.add(lid_from(plan(3.62-.1, -2.8, 1.18, 2.0, .45), 5.56, 'bridgefloor'), 'grating', 1.2, 1)
    M.walks.append([(x, y, 5.58) for x, y in plan(3.5, -2.7, 1.1, 2.0, .45)[::4]])
    M.walks.append([(x, y, 5.42) for x, y in plan(-2.9, -5.3, 1.2, .3, 1.0)[::4]])
    # inside the bridge: the periscope standards, the UZO pillar, the hatch, the compass, the DF loop
    M.add(lathe('scope_std', (0, .9, 5.55), (0, 0, 1), [(0, .38), (.25, .36), (1.4, .28), (1.55, .24)], 16), 'paint2', 1.2, 1)
    M.add(lathe('scope_std', (0, -.75, 5.55), (0, 0, 1), [(0, .34), (.25, .32), (1.8, .22), (1.95, .2)], 16), 'paint2', 1.2, 1)
    M.add(lathe('scope', (0, .9, 7.0), (0, 0, 1), [(0, .14), (.7, .14), (.75, .17), (1.05, .17), (1.08, .12)], 10), 'dark', 1.2, 1)
    M.add(lathe('scope', (0, -.75, 7.4), (0, 0, 1), [(0, .11), (.5, .11), (.6, .09), (.95, .09)], 10), 'dark', 1.2, 1)
    M.add(lathe('scope_glass', (0, .9 + .16, 7.92), (0, 1, 0), [(0, .07), (.03, .07)], 8), 'glass', 1.0, 0)
    M.add(lathe('uzo_post', (0, 3.05, 5.55), (0, 0, 1), [(0, .16), (1.25, .12), (1.3, .18), (1.37, .18)], 12), 'paint2', 1.2, 1)   # the UZO's head stands above the coaming
    uzo = [rs.box('uzo', (0, 3.08, 6.92), (.34, .26, .2)), lathe('uzo', (-.09, 3.2, 7.04), (0, 1, 0), [(0, .055), (.12, .06)], 8), lathe('uzo', (.09, 3.2, 7.04), (0, 1, 0), [(0, .055), (.12, .06)], 8)]
    M.add(rs.join('uzo', uzo), 'dark', 1.0, 0)
    M.add(lathe('bhatch', (0, -1.75, 5.55), (0, 0, 1), [(0, .44), (.1, .44), (.1, .4), (.16, .36)], 16), 'paint2', 1.0, 1)
    M.add(rs.box('bhatch_hinge', (0, -2.18, 5.55), (.3, .12, .16)), 'dark', 1.0, 0)
    M.add(lathe('compass', (.55, 2.1, 5.55), (0, 0, 1), [(0, .16), (.85, .14), (.9, .2), (1.05, .2), (1.12, .1)], 12), 'paint2', 1.0, 0)
    M.add(lathe('compass_top', (.55, 2.1, 6.67), (0, 0, 1), [(0, .1), (.03, .1)], 10), 'glass', 1.0, 0)
    M.add(rs.cylinder('df_post', (-.8, -.2, 5.55), (-.8, -.2, 7.35), .045, 6), 'dark', 1.0, 0)
    M.add(torus('df_loop', (-.8, -.2, 7.72), .36, .035, (1, 0, 0), 18, 5), 'dark', 1.0, 0)
    M.add(rs.box('speaking_tube', (-.55, 3.2, 5.55), (.12, .12, .9)), 'dark', 1.0, 0)
    for sx in (-1, 1):                                          # the running lights on the tower's sides, and its rungs
        M.add(rs.box('light', (sx*1.36, 1.8, 5.95), (.08, .32, .2)), 'paint2', 1.0, 0)
        M.add(rs.box('lens', (sx*1.405, 1.74, 6.0), (.02, .14, .1)), 'red' if sx < 0 else 'green', 1.0, 0)
    for k in range(7):                                           # rungs up the tower's port side, aft, to the Wintergarten
        z = 1.55 + k*.55; M.add(tube('rung', [(-1.47 + .02*k, -4.1, z), (-1.47 + .02*k, -4.6, z)], .022, 5), 'dark', 1.0, 0)
    M.ladders.append(((-1.5, -4.35, 1.25), (-1.4, -4.35, 5.4)))
    # the Wintergarten's railing, and the aft jumping wire's post on it
    rail = [(x, y) for x, y in plan(-2.85, -5.45, 1.3, .3, 1.15)][:]
    railp = [p for p in rail if p[1] < -2.8]
    for h in (.5, .95):
        M.add(tube('wg_rail', [(x*.97, y*1.0, 5.4+h) for x, y in railp], .028, 5), 'paint2', 1.0, 0 if h < .9 else 1)
    for x, y in railp[::2]: M.add(rs.cylinder('stanchion', (x*.97, y, 5.4), (x*.97, y, 6.35), .025, 5), 'paint2', 1.0, 0)
    # ---- the 2 cm C/30 on the Wintergarten (gun_2, trains about its pedestal)
    gz = 5.4; gy = -4.3
    g2 = [lathe('flak', (0, gy, gz), (0, 0, 1), [(0, .3), (.08, .3), (.12, .14), (.85, .11), (.9, .16)], 12),
          rs.box('flak', (0, gy, gz+.9), (.42, .5, .28)), rs.box('flak', (0, gy+.1, gz+1.08), (.16, .9, .16)),
          lathe('flak', (0, gy+.55, gz+1.16), (0, 1, 0), [(0, .035), (1.05, .028), (1.1, .045), (1.3, .045)], 8),
          rs.box('flak_mag', (.14, gy+.25, gz+1.15), (.1, .26, .22)),
          rs.box('flak_shield', (0, gy+.42, gz+.82), (1.0, .03, .62), 1, .9),
          tube('flak_rest', [(-.3, gy-.35, gz+1.05), (-.32, gy-.5, gz+1.2)], .03, 5), tube('flak_rest', [(.3, gy-.35, gz+1.05), (.32, gy-.5, gz+1.2)], .03, 5),
          lathe('flak_sight', (0, gy+.2, gz+1.32), (0, 0, 1), [(0, .02), (.1, .02), (.12, .07), (.13, .07)], 8)]
    M.add(rs.join('gun_2', g2), 'gun', 1.5, 1, part='gun_2'); M.pivot('gun_2', (0, gy, gz), (0, 0, 1), (0, 1, 0))
    # ---- the 8.8 cm SK C/35 forward of the tower (gun_1): no shield, as fitted to the U-boats
    gy, gz = 9.8, zdeck(9.8)
    g1 = [lathe('gun', (0, gy, gz), (0, 0, 1), [(0, .52), (.06, .52), (.1, .32), (.55, .26), (.62, .36), (.7, .36)], 16),
          rs.box('gun', (0, gy+.05, gz+.7), (.62, .9, .42)), rs.box('gun', (0, gy-.1, gz+1.12), (.5, 1.5, .34)),
          lathe('gun_barrel', (0, gy+.6, gz+1.3), (0, 1, 0), [(0, .13), (.4, .12), (.45, .095), (3.4, .075), (3.45, .085), (3.62, .085), (3.64, .06)], 12),
          lathe('gun_recoil', (0, gy-.6, gz+1.48), (0, 1, 0), [(0, .07), (1.7, .07), (1.72, .05)], 8),
          lathe('gun_recoil', (0, gy-.6, gz+1.0), (0, 1, 0), [(0, .06), (1.5, .06), (1.52, .045)], 8),
          rs.box('gun_breech', (0, gy-.6, gz+1.08), (.42, .5, .44)),
          rs.box('gun_seat', (-.62, gy-.3, gz+.55), (.26, .3, .06)), rs.box('gun_seat', (.62, gy-.3, gz+.55), (.26, .3, .06)),
          tube('gun_arm', [(-.3, gy-.2, gz+.6), (-.62, gy-.3, gz+.58)], .03, 5), tube('gun_arm', [(.3, gy-.2, gz+.6), (.62, gy-.3, gz+.58)], .03, 5),
          lathe('gun_sight', (-.4, gy+.1, gz+1.3), (0, 1, 0), [(0, .045), (.42, .045), (.45, .06), (.5, .06)], 8),
          lathe('gun_wheel', (-.42, gy-.15, gz+.95), (1, 0, 0), [(0, .13), (.03, .13)], 12), lathe('gun_wheel', (.42, gy-.15, gz+.95), (1, 0, 0), [(0, .13), (.03, .13)], 12)]
    M.add(rs.join('gun_1', g1), 'gun', 1.6, 1, part='gun_1'); M.pivot('gun_1', (0, gy, gz), (0, 0, 1), (0, 1, 0))
    M.add(lathe('tampion', (0, gy+.6+3.63, gz+1.3), (0, 1, 0), [(0, .05), (.03, .05)], 10), 'brass', 1.0, 0, part='gun_1')
    # ---- the net cutter on the bow, and the jumping wires with their insulators
    by = H - .05; bz = zdeck(by)
    teeth = [(by - .1, bz), (by + .12, bz + .35)]
    for k in range(5): teeth += [(by - .25 - k*.55, bz + .5 + k*.2), (by - .1 - k*.55, bz + .57 + k*.2)]
    teeth += [(by - 3.0, bz + 1.6), (by - 3.3, bz + 1.4), (by - 3.0, zdeck(by-3.0))]
    M.add(plate('netcutter', teeth[::-1], 'x', 0.0, .07), 'paint2', 1.1, 1)
    M.add(rs.cylinder('cutter_stay', (0, by-3.0, bz+1.55), (0, by-5.2, zdeck(by-5.2)), .05, 6), 'paint2', 1.0, 0)
    wf = [(0, by-3.0, bz+1.58), (0, 4.02, 6.86)]
    M.add(tube('wire', wf, .022, 5), 'black', 1.0, 0)
    wa = [(0, -5.45, 6.4), (0, -H+1.3, zdeck(-H+1.3)+1.25)]
    M.add(tube('wire', wa, .022, 5), 'black', 1.0, 0)
    M.add(rs.cylinder('wire_post', (0, -H+1.3, zdeck(-H+1.3)), (0, -H+1.3, zdeck(-H+1.3)+1.3), .06, 6), 'paint2', 1.0, 0)
    for a, b in (wf, wa):                                          # insulators near each end
        for s in (.12, .88):
            p = Vector(a).lerp(Vector(b), s); q = Vector(a).lerp(Vector(b), s + .012)
            M.add(rs.cylinder('insulator', tuple(p), tuple(q), .06, 8), 'white', 1.0, 0)
    # ---- hatches, bollards, the ready-use lockers on the casing
    for y, slant in ((18.2, 1), (-7.6, 0), (-18.5, 1)):
        z = zdeck(y)
        M.add(rs.box('hatch_coaming', (0, y, z-.02), (1.0, 1.25 if slant else .95, .22)), 'paint2', 1.0, 1)
        M.add(lathe('hatch_lid', (0, y, z+.2), (0, 0, 1), [(0, .42), (.06, .42), (.1, .38)], 16), 'paint2', 1.0, 1)
        M.add(rs.box('hatch_dog', (0, y - .5, z+.18), (.24, .1, .1)), 'dark', 1.0, 0)
    for y in (27.0, 21.5, -21.0, -26.5):
        z = zdeck(y)
        for sx in (-1, 1):
            M.add(lathe('bollard', (sx*.55, y, z), (0, 0, 1), [(0, .13), (.24, .12), (.26, .16), (.3, .16)], 10), 'dark', 1.0, 0)
    for sx in (-1, 1): M.add(rs.box('locker', (sx*.9, 6.4, zdeck(6.4)-.02), (.5, .8, .32)), 'paint2', 1.0, 1)
    M.add(rs.box('capstan_base', (0, 24.5, zdeck(24.5)-.02), (.5, .5, .1)), 'dark', 1.0, 0)
    M.add(lathe('capstan', (0, 24.5, zdeck(24.5)+.08), (0, 0, 1), [(0, .2), (.18, .16), (.22, .2), (.25, .2)], 12), 'dark', 1.0, 0)
    # ---- the stern: shafts and their brackets, the two screws, the two rudders, the stern planes; and the bow planes
    sy, sz, sx0 = -30.6, -2.75, 1.08
    for sx in (-1, 1):
        M.add(rs.cylinder('shaft', (sx*sx0*.7, -26.5, sz+.15), (sx*sx0, sy+.3, sz), .11, 8), 'dark', .6, 1)
        M.add(rs.cylinder('bracket', (sx*.25, -29.0, sz-.8), (sx*sx0, sy+.9, sz), .06, 6), 'dark', .6, 0)
        nm = 'prop_r' if sx > 0 else 'prop_l'
        hub = lathe(nm, (sx*sx0, sy+.25, sz), (0, -1, 0), [(0, .18), (.35, .17), (.55, .08), (.6, .02)], 12)
        blades = []
        for k in range(3):
            a = 2*math.pi*k/3 + (0 if sx > 0 else .5)
            d = Vector((math.sin(a), 0, math.cos(a))); tw_ = Vector((math.cos(a), .35*sx, -math.sin(a))).normalized()
            c = Vector((sx*sx0, sy+.38, sz)); pts = []
            for r, ch in ((.15, .26), (.45, .36), (.7, .3), (.81, .12)):
                pts.append((c + d*r + tw_*ch/2, c + d*r - tw_*ch/2))
            loops = [[tuple(p[0] + Vector((0, .02, 0))), tuple(p[1] + Vector((0, .02, 0))), tuple(p[1] - Vector((0, .02, 0))), tuple(p[0] - Vector((0, .02, 0)))] for p in pts]
            blades.append(rs.loft(nm, loops, True))
        M.add(rs.join(nm, [hub] + blades), 'brass', 1.0, 1, part=nm); M.pivot(nm, (sx*sx0, sy+.38, sz), (0, 1, 0))
        rn = 'rudder' if sx > 0 else 'rudder2'
        M.add(foil(rn, (sx*sx0, sy-1.55, sz-1.25), (0, 0, 2.5), 1.25, .14, 10, (0, 0, 1)), 'paint', .8, 1, part=rn)
        M.pivot(rn, (sx*sx0, sy-1.25, sz), (0, 0, 1), (0, 1, 0))
        M.add(rs.cylinder('rudder_stock', (sx*sx0, sy-1.25, sz+1.3), (sx*sx0, sy-1.25, zkeel(sy-1.25)+2.4), .07, 6), 'dark', .6, 0)
    M.add(rs.join('planes_stern', [foil('planes_stern', (.25, sy-.9, sz+.05), (2.55, 0, 0), 1.35, .12, 10), foil('planes_stern', (-.25, sy-.9, sz+.05), (-2.55, 0, 0), 1.35, .12, 10)]), 'paint', .8, 1, part='planes_stern')
    M.pivot('planes_stern', (0, sy-.95, sz+.05), (1, 0, 0))
    by_, bz_ = 25.8, -2.2; hwb = hull_hw(by_)
    M.add(rs.join('planes_bow', [foil('planes_bow', (hwb-.15, by_, bz_), (2.0, 0, -.12), 1.15, .12, 10), foil('planes_bow', (-hwb+.15, by_, bz_), (-2.0, 0, -.12), 1.15, .12, 10)]), 'paint', .8, 1, part='planes_bow')
    M.pivot('planes_bow', (0, by_-.1, bz_), (1, 0, 0))
    # ---- the collision boxes
    M.colls += [((0, 18.0, -1.75), (3.6, 30.0, 3.7)), ((0, -12.0, -1.75), (5.8, 32.0, 3.7)), ((0, -29.0, -1.6), (2.6, 9.0, 3.2)), ((0, -.9, 1.2), (2.8, 11.5, 5.7)),
                ((0, 31.0, -1.0), (1.6, 5.0, 3.4))]
    # the eyes (docs/MODEL-QUALITY.md, Eye places in the file): the officer of the watch standing beside the UZO, 1.6 m over
    # the bridge's floor and looking over the coaming; the UZO's object glasses (the view is through it); the attack periscope's head
    M.eyes = {'eye_bridge': (1.0, 2.2, 7.15), 'eye_uzo': (0, 3.36, 7.04), 'eye_periscope': (0, -.75, 8.35)}

def lid_from(ring, z, name):
    """a flat floor filling a closed plan ring at height z"""
    bm = bmesh.new(); vs = [bm.verts.new((x, y, z)) for x, y in ring]; f = bm.faces.new(vs); f.normal_update()
    if f.normal.z < 0: f.normal_flip()
    bmesh.ops.triangulate(bm, faces=[f]); ob, me = new(name); bm.to_mesh(me); bm.free(); return ob


# ------------------------------------------------------------------ a surface ship's hull, from its lines
def ship_hull(M, ys, zd, hb, zk, fullness, keel_w=.18, counts=(5, 9, 12), w=(0, 1.0, .4), chunk=12):
    """zd(y) deck height, hb(y) half breadth at the deck, zk(y) the bottom of the profile (keel, forefoot, counter),
    fullness(y) the sections' exponent: 5-6 wall-sided with a round bilge, 2 an easy curve, under 2 a V"""
    def section(y):
        d, b, k, p = zd(y), hb(y), zk(y), fullness(y); camber = min(.18, b*.025)
        pts = [(0.0, d + camber)]
        for i in range(1, 9): t = i/8; pts.append((b*t, d + camber*(1-t*t)))
        n = 160
        for i in range(1, n+1):
            q = i/n; zz = d - (d-k)*q; x = b*max(0.0, 1 - q**p)**(1/p)
            pts.append((max(x, keel_w*(1-q) if q > .97 else x), zz))
        pts.append((0.0, k))
        P = np.array(pts); dd = np.r_[0, np.cumsum(np.hypot(*(np.diff(P, axis=0).T)))]
        wl = next((i for i in range(9, len(pts)) if pts[i][1] < -.35), len(pts)-2)
        return pts, [0.0, dd[8], dd[wl] if pts[-1][1] < -.4 else dd[-1]*.97]
    bands_hull(M, 'shull', ys, section, counts, ('deck', 'paint', 'paint'), w, (2, 2, 2), chunk)

def stations(L, n, breaks=(), ends=.5):
    """stations along the length, closer near the ends, with a pair either side of each step in the deck"""
    t = np.linspace(-1, 1, n); ys = list(L/2*((1-ends)*t + ends*np.sin(t*math.pi/2)))
    ys[0] = -L/2 + .01; ys[-1] = L/2 - .01
    for b in breaks:
        ys = [y for y in ys if abs(y-b) > .35] + [b - .04, b + .04]
    return sorted(ys)

def bulwark(M, zd, hb, y0, y1, h, kind='paint', lod=1, th=.06, n=24):
    for sx in (1, -1):
        rings = []
        for i in range(n+1):
            y = y0 + (y1-y0)*i/n; x = hb(y) - .01; z = zd(y)
            rings.append([(sx*(x+.0), y, z - .02), (sx*(x+.0 + .03), y, z + h), (sx*(x - th), y, z + h), (sx*(x - th), y, z - .02)])
        ob = rs.loft('bulwark', [[r[j] for j in range(4)] for r in rings], caps=True); M.add(ob, kind, 1.0, lod)

def rails(M, pts_fn, y0, y1, h=1.0, pitch=1.6, r=.025, lod=0, kind='paint2'):
    """guard rails: stanchions every pitch metres, two rails"""
    n = max(2, int(abs(y1-y0)/pitch))
    for sx in (1, -1):
        ps = [pts_fn(y0 + (y1-y0)*i/n, sx) for i in range(n+1)]
        for f in (.5, 1.0): M.add(tube('rail', [(x, y, z + h*f) for x, y, z in ps], r, 5), kind, 1.0, lod)
        for x, y, z in ps: M.add(rs.cylinder('stanchion', (x, y, z), (x, y, z + h), r*1.1, 5), kind, 1.0, lod)

def boat(M, c, length, beam, depth, kind='boat', lod=1, name='boat'):
    """a ship's boat (whaler, lifeboat): a small lofted hull, the cover on top"""
    cx, cy, cz = c; rings = []
    for i in range(11):
        t = -1 + 2*i/10; hw = beam/2*max(.04, (1 - abs(t)**2.2))**.6; dz = depth*(1 - .3*abs(t)**2)
        rings.append([(cx + hw*.98, cy + t*length/2, cz), (cx + hw, cy + t*length/2, cz - dz*.4), (cx + hw*.55, cy + t*length/2, cz - dz*.85), (cx, cy + t*length/2, cz - dz),
                      (cx - hw*.55, cy + t*length/2, cz - dz*.85), (cx - hw, cy + t*length/2, cz - dz*.4), (cx - hw*.98, cy + t*length/2, cz), (cx, cy + t*length/2, cz + .12)])
    M.add(rs.loft(name, rings, True), kind, 1.0, lod)

def davits(M, x, y, z0, h, out, lod=0):
    for dy in (-1, 1):
        pts = [(x, y + dy, z0), (x, y + dy, z0 + h*.7), (x + out*.5, y + dy, z0 + h), (x + out, y + dy, z0 + h*.9)]
        M.add(tube('davit', pts, .07, 6), 'paint', 1.0, lod)

def vent(M, x, y, z0, h, r, face=1.0, lod=1, kind='paint', seg=8):
    """a cowl ventilator: its trunk and the bell-mouthed cowl turned to face (+1 forward, -1 aft)"""
    M.add(rs.cylinder('vent', (x, y, z0), (x, y, z0 + h), r, seg), kind, 1.0, lod)
    rings = []
    for k in range(5):
        a = k/4*math.pi/2; R = r*(1 + .9*k/4); cxy = (x, y + face*(math.sin(a)*r*1.6), z0 + h + (1 - math.cos(a))*r*1.6)
        nrm = Vector((0, face*math.sin(a), math.cos(a))); u = Vector((1, 0, 0)); v = nrm.cross(u)
        rings.append([tuple(Vector(cxy) + (u*math.cos(t) + v*math.sin(t))*R) for t in (2*math.pi*j/seg for j in range(seg))])
    M.add(rs.loft('cowl', rings, caps=False), kind, 1.0, lod)
    M.add(lathe('cowl_in', (x, y + face*r*1.62, z0 + h + r*1.6), (0, face, 0), [(0, r*1.75), (.02, r*1.75)], seg), 'black', 1.0, 0)

def bollards(M, x, y, z, lod=0):
    for dy in (-.3, .3): M.add(lathe('bollard', (x, y + dy, z), (0, 0, 1), [(0, .16), (.32, .15), (.38, .2)], 8), 'dark', 1.0, lod)

def carley(M, c, l, w, lod=1):
    cx, cy, cz = c; rings = []
    for k in range(13):
        t = 2*math.pi*k/12; x = cx + math.copysign(abs(math.cos(t))**.4, math.cos(t))*w/2; y = cy + math.copysign(abs(math.sin(t))**.4, math.sin(t))*l/2
        rings.append([(x, y, cz - .15), (x + math.cos(t)*.15, y + math.sin(t)*.15, cz), (x, y, cz + .15), (x - math.cos(t)*.15, y - math.sin(t)*.15, cz)])
    M.add(rs.loft('carley', rings, caps=False), 'float', 1.0, lod)

# ------------------------------------------------------------------ the Flower-class corvette (modified, 1942)
CORVETTE = {'slug': 'ship-corvette-flower', 'name': 'Flower-class corvette (modified, 1942: long forecastle, 4-inch BL Mk IX, Hedgehog, 2-pdr pom-pom aft, Type 271 lantern; Western Approaches scheme)',
            'seed': 31, 'length': 62.5, 'beam': 10.1, 'draft': 3.5, 'level': 'Target', 'deck': 'steel', 'sets': 2,
            'tris': (12000, 20000, 30000), 'lod1': .25, 'lod2': 650, 'ao': 2.0,
            'sources': [
                'Length overall 205 ft (62.5 m), beam 33 ft (10.1 m), draught 11.5 ft (3.5 m): en.wikipedia.org/wiki/Flower-class_corvette (retrieved 29 Dec 2026)',
                'The modified design: the forecastle carried aft past the bridge to the aft end of the funnel, more flare at the bow, the mast just aft of the bridge, the bridge lowered and lengthened; armament 1 x 4-inch BL Mk IX, 1 x 2-pdr Mk VIII pom-pom, 2 x 20 mm Oerlikon, Hedgehog, 4 Mk II throwers and 2 rails, Type 271 radar: the same page',
                'The Type 271 lantern on the after end of the bridge, the Oerlikons in the bridge wings, the pom-pom on its bandstand aft over the engine room, two whalers in davits abreast the funnel: from period photographs and published general-arrangement drawings, looked at, never traced',
                'Western Approaches scheme (1942): white with panels of pale blue and pale green; ours is a pattern of the kind, not a copy of one ship\'s; boot-topping black, red-brown below the water, decks dark grey',
                'Guesses: the hull lines (a whale-catcher\'s, ours), the bandstand heights, the funnel\'s rake (6 degrees); no pennant number or ensign is painted (markings are the game\'s decals)']}

def corvette(M):
    S = M.S; L = S['length']; H = L/2; YB = -6.6
    def zd(y):
        if y >= YB: return 4.45 + 1.75*max(0, (y-4)/(H-4))**1.7
        return 2.4 + .55*max(0, (-14-y)/(H-14))**2
    def hb(y):
        if y > 3: b = 5.05*max(.0, 1-((y-3)/(H-3+.15))**2.2)**.62
        elif y < -9: b = 5.05*max(.0, 1-((-9-y)/(H-9+2.5))**2.3)**.55
        else: b = 5.05
        if y < -28.9: b *= math.sqrt(max(0, 1-((-28.9-y)/(H-28.9+.02))**2))
        return max(b, .03)
    def zk(y):
        if y > 22: return -3.5 + 3.1*((y-22)/(H-22))**2.4                       # the forefoot cut away, the stem raked
        if y < -26.5: return -3.5 + 3.5*((-26.5-y)/(H-26.5))**1.6                # the cruiser stern's counter
        return -3.5 + .05*(y-22)/48
    def full(y):
        if y > 8: return max(1.5, 5.5 - 4.0*((y-8)/(H-8)))
        if y < -14: return max(1.6, 5.5 - 3.9*((-14-y)/(H-14)))
        return 5.5
    ys = stations(L, 84, (YB,), .45)
    # the stem leans forward: shift each station's deck forward with height (done by bending the hull after)
    ship_hull(M, ys, zd, hb, zk, full, counts=(5, 9, 11))
    M.zd = zd; M.hb = hb
    for p in M.pieces:                                            # rake the stem: a point high up and far forward moves forward
        me = p['ob'].data
        for v in me.vertices:
            if v.co.y > 24: v.co.y -= 2.8*((v.co.y-24)/(H-24))**1.6*max(0, (zd(v.co.y) - v.co.z))/(zd(v.co.y) + 3.5)   # the forefoot drawn aft under the deck's tip
        me.update()
    for p in M.pieces: p['ob']['hullband'] = 1
    # bulwarks and rails
    bulwark(M, zd, lambda y: hb(y)*.995, 9.0, H - .3, 1.05, 'paint', 1)
    rails(M, lambda y, sx: (sx*(hb(y) - .08), y, zd(y)), YB + .3, 9.0, 1.0, 1.7, .025, 0)
    rails(M, lambda y, sx: (sx*(hb(y) - .08), y, zd(y)), -H + 1.0, YB - .2, 1.0, 1.6, .025, 0)
    M.walks += [[(-4.0, YB + .2, zd(YB)+.02), (4.0, YB + .2, zd(YB)+.02), (3.2, 24.0, zd(24)+.02), (-3.2, 24.0, zd(24)+.02)],
                [(-4.0, -28.0, zd(-28)+.02), (4.0, -28.0, zd(-28)+.02), (4.4, YB - .2, zd(YB - .2)+.02), (-4.4, YB - .2, zd(YB - .2)+.02)]]
    # the break of the forecastle: its ladders down to the main deck
    for i, sx in enumerate((-1, 1)):
        x = sx*3.6
        M.add(tube('ladder', [(x - .3, YB - 1.2, zd(YB - 1.2)), (x - .3, YB - .05, zd(YB))], .03, 5), 'paint', 1.0, 0)
        M.add(tube('ladder', [(x + .3, YB - 1.2, zd(YB - 1.2)), (x + .3, YB - .05, zd(YB))], .03, 5), 'paint', 1.0, 0)
        M.ladders.append(((x, YB - 1.2, zd(YB - 1.2)), (x, YB, zd(YB))))
    fz = zd(0)
    # ---- the 4-inch BL Mk IX on its bandstand, forward (gun_1)
    gy = 20.8; bz = zd(gy) + .9
    M.add(lathe('bandstand', (0, gy, zd(gy) - .1), (0, 0, 1), [(0, 1.9), (1.0, 1.9)], 24), 'paint', 1.2, 2)
    M.add(lathe('bandstand_wall', (0, gy, bz), (0, 0, 1), [(0, 2.0), (.9, 2.05), (.92, 1.97), (0.02, 1.95)], 24, caps=False), 'paint', 1.2, 1)
    M.add(lathe('bandstand_floor', (0, gy, bz - .02), (0, 0, 1), [(0, 1.95), (.02, 1.95)], 24), 'grating', 1.2, 1)
    g = [lathe('gun', (0, gy, bz), (0, 0, 1), [(0, .55), (.1, .55), (.15, .35), (.75, .3), (.8, .4)], 14),
         rs.box('gun', (0, gy - .2, bz + .75), (.7, 1.5, .55)), rs.box('gun_shield', (0, gy + .55, bz + .3), (2.0, .05, 1.65), 1, .82),
         rs.box('gun_shield', (.98, gy + .05, bz + .3), (.05, 1.0, 1.5)), rs.box('gun_shield', (-.98, gy + .05, bz + .3), (.05, 1.0, 1.5)),
         rs.box('gun_shield', (0, gy + .2, bz + 1.93), (1.75, .75, .05)),
         lathe('gun_barrel', (0, gy + .2, bz + 1.15), (0, 1, 0), [(0, .18), (.5, .17), (.55, .13), (4.3, .1), (4.4, .115), (4.55, .115)], 12),
         rs.box('gun_breech', (0, gy - 1.0, bz + .92), (.5, .9, .5)), rs.box('gun_seat', (-.7, gy - .5, bz + .6), (.3, .3, .06)), rs.box('gun_seat', (.7, gy - .5, bz + .6), (.3, .3, .06)),
         lathe('gun_sight', (-.55, gy - .3, bz + 1.4), (0, 1, 0), [(0, .05), (.5, .05)], 8)]
    M.add(rs.join('gun_1', g), 'gun', 1.5, 1, part='gun_1'); M.pivot('gun_1', (0, gy, bz), (0, 0, 1), (0, 1, 0))
    for a in range(0, 360, 45):                                   # ready-use shells round the bandstand's wall
        t = math.radians(a + 22)
        if abs(math.sin(t)) < .5 and math.cos(t) > 0: continue
        M.add(rs.box('locker', (math.sin(t)*1.55, gy + math.cos(t)*1.55, bz), (.5, .5, .6)), 'paint', 1.0, 0)
    # ---- the Hedgehog: its mounting and 24 spigots
    hy = 16.3; hz = zd(hy)
    M.add(rs.box('hedgehog_base', (0, hy, hz), (2.2, 1.8, .45)), 'paint', 1.2, 1)
    M.add(rs.box('hedgehog_cradle', (0, hy, hz + .45), (1.9, 1.3, .25), 1, .9), 'gun', 1.2, 1)
    for i in range(6):
        for j in range(4):
            x = -.8 + i*.32; yy = hy - .45 + j*.3; z0 = hz + .7
            M.add(rs.cylinder('spigot', (x, yy, z0), (x, yy + .25, z0 + .55), .07 if j % 2 else .06, 6), 'dark', 1.0, 0)
    # ---- the bridge: the wheelhouse, the open bridge over it with its wings and Oerlikon tubs, the 271 lantern aft
    by0, by1 = 8.0, 13.6; wz = zd(10.8)
    M.add(rs.box('wheelhouse', (0, (by0+by1)/2, wz - .05), (6.0, by1-by0, 2.45), .92, .98), 'paint', 1.3, 2)
    for i in range(5):
        M.add(rs.box('window', (-1.6 + i*.8, by1 - .04, wz + 1.45), (.5, .1, .55)), 'glass', 1.0, 1)
    tz = wz + 2.4
    M.add(rs.box('bridge_deck', (0, (by0+by1)/2 + .1, tz), (6.6, by1-by0+.8, .14)), 'paint', 1.2, 2)
    M.add(rs.box('bridge_floor', (0, (by0+by1)/2 + .1, tz + .14), (6.4, by1-by0+.6, .03)), 'grating', 1.3, 1)
    br = []
    for y, x in ((by1 + .5, 2.6), (by1 + .45, 3.1), (by1 + .1, 3.3), (by0 + 2.3, 3.3)):
        br.append((x, y))
    def breast(pts, h=1.15, th=.05):
        for sx in (1, -1):
            obs = []
            for (x0, y0), (x1, y1) in zip(pts[:-1], pts[1:]):
                obs.append(plate_between((sx*x0, y0, tz + .14), (sx*x1, y1, tz + .14), h, th))
            M.add(rs.join('breastwork', obs), 'paint', 1.3, 1)
    breast([(0, by1 + .55)] + br)
    M.add(rs.box('wing', (3.85, 10.6, tz), (1.9, 2.4, .12)), 'paint', 1.2, 1); M.add(rs.box('wing', (-3.85, 10.6, tz), (1.9, 2.4, .12)), 'paint', 1.2, 1)
    for sx in (1, -1):
        M.add(lathe('oerlikon_tub', (sx*4.05, 10.6, tz + .1), (0, 0, 1), [(0, .85), (1.05, .88), (1.07, .82), (0.02, .8)], 18, caps=False), 'paint', 1.2, 1)
        oe = [lathe('oerlikon', (sx*4.05, 10.6, tz + .12), (0, 0, 1), [(0, .14), (1.0, .1)], 8), rs.box('oerlikon', (sx*4.05, 10.65, tz + 1.05), (.25, .55, .22)),
              lathe('oerlikon', (sx*4.05, 10.9, tz + 1.18), (0, 1, 0), [(0, .04), (1.3, .03), (1.36, .05), (1.45, .05)], 8), rs.box('oerlikon_shield', (sx*4.05, 10.95, tz + .85), (.9, .03, .6)),
              rs.box('oerlikon_mag', (sx*4.05, 10.55, tz + 1.3), (.3, .3, .1))]
        M.add(rs.join('oerlikon', oe), 'gun', 1.2, 1)
        M.add(rs.cylinder('wing_post', (sx*4.05, 10.6, wz), (sx*4.05, 10.6, tz), .1, 6), 'paint', 1.0, 0)
    M.add(lathe('binnacle', (0, 12.6, tz + .17), (0, 0, 1), [(0, .22), (1.0, .18), (1.05, .28), (1.2, .24)], 12), 'brass', 1.0, 0)
    M.add(lathe('searchlight', (1.6, 12.9, tz + .17), (0, 0, 1), [(0, .14), (.9, .1)], 8), 'paint', 1.0, 0)
    M.add(lathe('searchlight', (1.6, 12.7, tz + 1.25), (0, 1, 0), [(0, .32), (.55, .34), (.58, .3)], 12), 'paint', 1.0, 0)
    M.add(rs.box('chart_table', (-1.6, 9.0, tz + .17), (1.1, .8, .9)), 'canvas', 1.0, 0)
    M.add(rs.box('dodger', (0, by1 + .55, tz + 1.29), (5.2, .06, .3)), 'canvas', 1.0, 0)
    M.add(rs.box('radar_office', (0, 7.4, tz), (2.8, 1.8, 1.6)), 'paint', 1.2, 2)
    rz = tz + 1.6
    r = [lathe('radar', (0, 7.4, rz), (0, 0, 1), [(0, .95), (.15, .95), (.18, .9), (1.75, .9), (1.8, .97), (1.95, .97), (2.25, .5), (2.4, .15)], 18)]
    M.add(rs.join('radar', r), 'paint', 1.3, 2, part='radar'); M.pivot('radar', (0, 7.4, rz), (0, 0, 1), (0, 1, 0))
    for k in range(6):                                            # the lantern's glazing bars, drawn as dark panes
        t = 2*math.pi*k/6
        M.add(rs.box('lantern_glass', (math.sin(t)*.88, 7.4 + math.cos(t)*.88, rz + .3), (.06, .06, 1.35)), 'dark', 1.0, 0, part='radar')
    M.add(lathe('lantern_pane', (0, 7.4, rz + .25), (0, 0, 1), [(0, .905), (1.45, .905)], 18, caps=False), 'glass', 1.2, 1, part='radar')
    M.walks.append([(-3.0, by0 + .2, tz + .18), (3.0, by0 + .2, tz + .18), (3.0, by1 + .3, tz + .18), (-3.0, by1 + .3, tz + .18)])
    M.add(tube('ladder', [(2.9, by0 - .6, fz), (2.9, by0 + .1, tz)], .03, 5), 'paint', 1.0, 0); M.ladders.append(((2.9, by0 - .6, fz), (2.9, by0 + .1, tz)))
    # ---- the mast just aft of the bridge, its crow's nest and yard
    my = 5.6; mz = zd(my)
    M.add(lathe('foremast', (0, my, mz), (0, 0, 1), [(0, .24), (9.5, .17), (13.8, .1), (14.0, .06)], 10), 'paint', 1.0, 1)
    M.add(lathe('foremast_nest', (0, my - .05, mz + 8.6), (0, 0, 1), [(0, .55), (1.05, .6), (1.08, .56), (.05, .5)], 12, caps=False), 'paint', 1.0, 1)
    M.add(rs.box('foremast_yard', (0, my, mz + 10.4), (4.4, .14, .14)), 'paint', 1.0, 1)
    M.add(rs.cylinder('stay', (0, my, mz + 10.5), (0, 24.0, zd(24) + .2), .02, 4), 'black', 1.0, 0)
    for sx in (1, -1): M.add(rs.cylinder('shroud', (0, my, mz + 9.0), (sx*4.6, my - 1.5, zd(my) + .1), .02, 4), 'black', 1.0, 0)
    # ---- the funnel, and the whalers in their davits abreast it
    fy = -3.6; fz0 = zd(fy)
    M.add(lathe('funnel', (0, fy, fz0 - .3), (math.sin(0), -math.sin(math.radians(6)), math.cos(math.radians(6))), [(0, 1.32), (4.7, 1.25), (4.72, 1.3), (5.05, 1.3), (5.08, 1.18)], 20, caps=False), 'paint', 1.2, 2)
    M.add(lathe('funnel_top', (0, fy - 4.95*math.sin(math.radians(6)), fz0 - .3 + 4.95*math.cos(math.radians(6))), (0, -math.sin(math.radians(6)), math.cos(math.radians(6))), [(0, 1.27), (.08, 1.27)], 20), 'black', 1.0, 2)
    M.add(lathe('funnel_base', (0, fy + .1, fz0), (0, 0, 1), [(0, 1.6), (.5, 1.45)], 20), 'paint', 1.0, 1)
    M.add(rs.cylinder('steam_pipe', (0, fy - 1.25, fz0 + .5), (0, fy - 1.75, fz0 + 5.4), .1, 6), 'paint', 1.0, 0)
    for sx in (1, -1):
        boat(M, (sx*3.55, -2.6, fz0 + 1.75), 7.6, 1.8, .85, 'boat', 1)
        davits(M, sx*3.3, -2.6 + (-2.9 if sx > 0 else 2.9)*0 - 0, fz0, 2.6, sx*.6, 0)
        for yy in (-5.2, -.1): M.add(tube('davit', [(sx*3.2, yy, fz0), (sx*3.2, yy, fz0 + 2.3), (sx*3.55, yy, fz0 + 2.75)], .07, 6), 'paint', 1.0, 0)
    for (x, y, h, f) in ((2.4, 14.6, 1.0, 1), (-2.4, 14.6, 1.0, 1), (2.6, 1.6, 1.4, 1), (-2.6, 1.6, 1.4, 1), (1.9, -10.4, 1.2, -1), (-1.9, -10.4, 1.2, -1)):
        vent(M, x, y, zd(y), h, .22, f, 1)
    # ---- aft: the engine room casing and skylight, the pom-pom bandstand, the throwers, the rails, the depth charges
    M.add(rs.box('casing', (0, -10.1, zd(-10.1) - .05), (3.8, 6.6, 1.9), 1, .96), 'paint', 1.1, 2)
    M.add(rs.box('skylight', (0, -9.6, zd(-9.6) + 1.85), (2.0, 2.8, .55), 1, .55), 'paint', 1.0, 1)
    py = -15.2; pz0 = zd(py)
    M.add(lathe('pompom_tower', (0, py, pz0 - .05), (0, 0, 1), [(0, 1.5), (2.2, 1.5)], 20), 'paint', 1.2, 2)
    M.add(lathe('pompom_wall', (0, py, pz0 + 2.15), (0, 0, 1), [(0, 1.62), (.95, 1.68), (.97, 1.6), (.02, 1.56)], 20, caps=False), 'paint', 1.2, 1)
    M.add(lathe('pompom_floor', (0, py, pz0 + 2.13), (0, 0, 1), [(0, 1.56), (.02, 1.56)], 20), 'grating', 1.2, 1)
    pzz = pz0 + 2.15
    pp = [lathe('pompom', (0, py, pzz), (0, 0, 1), [(0, .5), (.12, .5), (.18, .3), (.7, .26)], 12), rs.box('pompom', (0, py - .1, pzz + .7), (.9, 1.3, .6)),
          rs.box('pompom_shield', (0, py + .62, pzz + .45), (1.5, .04, .95), 1, .85), lathe('pompom_barrel', (0, py + .45, pzz + 1.08), (0, 1, 0), [(0, .1), (.3, .09), (.35, .06), (2.05, .05), (2.1, .09), (2.35, .09)], 10),
          rs.box('pompom_feed', (.2, py - .2, pzz + 1.3), (.25, 1.0, .35))]
    M.add(rs.join('gun_2', pp), 'gun', 1.4, 1, part='gun_2'); M.pivot('gun_2', (0, py, pzz), (0, 0, 1), (0, 1, 0))
    M.add(tube('ladder', [(0, py + 1.6, zd(py + 1.6)), (0, py + 1.5, pzz)], .03, 5), 'paint', 1.0, 0); M.ladders.append(((0, py + 1.7, zd(py + 1.7)), (0, py + 1.5, pzz)))
    for y in (-20.4, -23.2):
        for sx in (1, -1):
            x = sx*(hb(y) - .9); z0 = zd(y)
            M.add(rs.box('thrower_base', (x, y, z0), (.5, .6, .35)), 'dark', 1.0, 1)
            M.add(rs.cylinder('thrower', (x, y, z0 + .3), (x + sx*.35, y, z0 + 1.05), .2, 10, .18), 'dark', 1.0, 1)
            M.add(rs.cylinder('thrower_charge', (x + sx*.42, y, z0 + 1.2), (x + sx*.42 + .1*sx, y, z0 + 1.32), .3, 10), 'black', 1.0, 0)
            for k in range(3): M.add(rs.cylinder('charge', (x - sx*.6, y - .5 + k*.5, z0 + .25), (x - sx*1.25, y - .5 + k*.5, z0 + .25), .25, 8), 'black', 1.0, 0)
    for sx in (1, -1):                                             # the two rails over the stern, a dozen charges on each
        x = sx*1.7; y0, y1 = -24.6, -H + .4
        M.add(tube('dc_rail', [(x - .3, y0, zd(y0) + .9), (x - .3, y1, zd(y1) + .55)], .05, 5), 'dark', 1.0, 1)
        M.add(tube('dc_rail', [(x + .3, y0, zd(y0) + .9), (x + .3, y1, zd(y1) + .55)], .05, 5), 'dark', 1.0, 1)
        for k in range(5): yy = y0 - k*(y0-y1)/4; M.add(rs.cylinder('dc_leg', (x, yy, zd(yy)), (x, yy, zd(yy) + .85 - .07*k), .05, 5), 'dark', 1.0, 0)
        for k in range(10):
            yy = y0 - .35 - k*.62; zz = zd(yy) + .9 - .35*(k/9) + .28
            M.add(rs.cylinder('charge', (x - .3, yy, zz), (x + .3, yy, zz), .26, 10), 'black', 1.0, 1)
    for (y, sx) in ((24.5, 1), (24.5, -1), (-26.0, 1), (-26.0, -1), (-19.0, 1), (-19.0, -1)): bollards(M, sx*(hb(y) - .5), y, zd(y))
    for sx in (1, -1):
        carley(M, (sx*2.25, -10.2, zd(-10.2) + 2.05), 2.4, 1.1)
        M.add(rs.box('anchor', (sx*(hb(27.0) - .04), 27.0, zd(27.0) - 1.35), (.14, .8, .9)), 'dark', 1.0, 1)
        M.add(lathe('hawse', (sx*(hb(27.3) - .1), 27.3, zd(27.3) - .5), (sx, 0, 0), [(0, .28), (.12, .26)], 10), 'dark', 1.0, 0)
    M.add(rs.box('windlass', (0, 25.0, zd(25.0)), (1.6, 1.0, .65)), 'dark', 1.0, 1)
    M.add(lathe('jackstaff', (0, H - .6, zd(H - .6)), (0, 0, 1), [(0, .05), (3.0, .03)], 6), 'paint', 1.0, 0)
    M.add(lathe('ensign_staff', (0, -H + .5, zd(-H + .5)), (0, 0, 1), [(0, .05), (3.0, .03)], 6), 'paint', 1.0, 0)
    for sx in (1, -1):                                              # the bilge keels
        M.add(plate_between((sx*4.4, -12.0, -2.6), (sx*4.4, 12.0, -2.6), .5, .05, down=True, out=sx), 'paint', .4, 2)
    # ---- the stern gear: the screw ahead of the rudder
    sy = -27.4; sz = -2.25
    hub = lathe('prop', (0, sy + .5, sz), (0, -1, 0), [(0, .3), (.6, .28), (.9, .1)], 12); bl = []
    for k in range(4):
        a = 2*math.pi*k/4; d = Vector((math.sin(a), 0, math.cos(a))); tw_ = Vector((math.cos(a), .4, -math.sin(a))).normalized(); c = Vector((0, sy + .2, sz))
        pts = [(c + d*r + tw_*ch/2, c + d*r - tw_*ch/2) for r, ch in ((.25, .55), (.8, .8), (1.3, .65), (1.5, .25))]
        bl.append(rs.loft('prop', [[tuple(p[0] + Vector((0, .03, 0))), tuple(p[1] + Vector((0, .03, 0))), tuple(p[1] - Vector((0, .03, 0))), tuple(p[0] - Vector((0, .03, 0)))] for p in pts], True))
    M.add(rs.join('prop', [hub] + bl), 'brass', 1.0, 1, part='prop'); M.pivot('prop', (0, sy + .2, sz), (0, 1, 0))
    M.add(rs.cylinder('shaft', (0, sy + 3.5, sz + .1), (0, sy + .5, sz), .17, 8), 'dark', .5, 1)
    M.add(foil('rudder', (0, sy - 1.9, -3.25), (0, 0, 2.6), 2.2, .16, 10), 'paint', .6, 1, part='rudder'); M.pivot('rudder', (0, sy - 1.45, -2.0), (0, 0, 1), (0, 1, 0))
    M.add(rs.cylinder('rudder_stock', (0, sy - 1.45, -.7), (0, sy - 1.45, .8), .12, 8), 'dark', .5, 1)
    # ---- the collision boxes
    M.colls += [((0, 15.0, .9), (9.4, 30.0, 8.6)), ((0, -10.0, -.4), (9.8, 26.0, 6.0)), ((0, -27.5, -.3), (6.0, 7.5, 5.2)), ((0, 10.8, 7.6), (6.2, 5.8, 4.4)),
                ((0, -3.6, 7.6), (2.7, 2.7, 6.0)), ((0, 5.6, 13.0), (.5, .5, 13.0)), ((0, -15.2, 4.4), (3.2, 3.2, 4.0))]
    M.break_mast = lambda o: bend(o, (0, my, mz + 6.0), (1, 0, 0), 1.35)

def plate_between(a, b, h, th, down=False, out=1):
    """a thin upright plate from a to b (at their height), h tall (or hanging down, and leaning out, for a bilge keel)"""
    a = Vector(a); b = Vector(b); d = (b - a); n = Vector((-d.y, d.x, 0)).normalized()*th/2
    up = Vector((out*.6, 0, -.8)).normalized()*h if down else Vector((0, 0, h))
    r0 = [a + n, a - n, a - n + up, a + n + up]; r1 = [b + n, b - n, b - n + up, b + n + up]
    return rs.loft('plate', [[tuple(p) for p in r0], [tuple(p) for p in r1]], True)

def bend(o, at, axis, ang):
    """the damaged copy's broken mast: everything above `at` swung about axis there"""
    R = Matrix.Rotation(ang, 4, Vector(axis)); A = Vector(at); me = o.data
    for v in me.vertices:
        c = o.matrix_world @ v.co
        if c.z > A.z: v.co = o.matrix_world.inverted() @ (A + (R @ (c - A).to_4d()).to_3d())
    me.update()

def colour_common(D):
    """the kinds every ship shares"""
    C, R, Mt, k, P = D['C'], D['R'], D['M'], D['kind'], D['P']
    for kk, col, r in (('dark', (54, 56, 58), .55), ('black', (26, 26, 26), .6), ('white', (214, 210, 198), .3), ('glass', (20, 30, 34), .05), ('red', (170, 28, 22), .2),
                       ('green', (30, 140, 60), .2), ('canvas', (150, 146, 126), .9), ('wood', (118, 92, 64), .85), ('rust', (104, 58, 34), .9), ('rope', (150, 128, 92), .95),
                       ('boat', (222, 222, 216), .55), ('float', (150, 150, 138), .85), ('rubber', (64, 68, 62), .88)):
        m = k == K[kk]; C[m] = rgb(*col); R[m] = r
        if kk in ('canvas', 'rubber', 'float', 'wood', 'boat'): C[m] *= (1 + .16*(fbm(P[m], 1.2, 3, 77) - .5))[:, None]   # weathered, stained, patched
    br = k == K['brass']; C[br] = rgb(146, 108, 62); Mt[br] = .9; R[br] = .42
    C[br] = mix(C[br], rgb(70, 82, 64), sstep(.4, .7, fbm(P[br], 3.0, 3, 41))*.5)
    gr = k == K['grating']; C[gr] = rgb(112, 100, 84); R[gr] = .85
    slat = np.abs(np.mod(D['x'][gr], .095) - .0475) < .012; D['h'][gr] = np.where(slat, -.012, 0); D['cav'][gr] = np.where(slat, .45, 1)
    C[gr] = np.where(slat[:, None], rgb(30, 28, 26), C[gr]*(1 + .1*(fbm(P[gr], (12, .6, 1), 3, 51)-.5))[:, None])

def hull_detail(D, hullm, zd, frames=.53, strakes=(-2.8, -1.2, .4, 2.0, 3.6, 5.2, 6.8), butts=6.1, ports=None):
    """a riveted hull: lapped strakes, butts, the plating dished between the frames, rows of scuttles"""
    x, y, z, h, cav = D['x'], D['y'], D['z'], D['h'], D['cav']
    wall = hullm & D['side']
    seams(D, wall, every=butts, vz=list(strakes), width=.014, depth=.003, bead=True)
    dish = wall & (z > -.2) & (z < np.vectorize(zd)(y) - .1); h[dish] += -.006*(1 - np.cos(2*math.pi*y[dish]/frames))/2
    rv = wall & (np.abs(np.mod(y + frames/2, frames) - frames/2) < .02); h[rv] += .0012
    if ports:
        for (y0, y1, zz, pitch, r) in ports:
            u = np.mod(y - y0, pitch) - pitch/2; d = np.hypot(u, z - zz); inside = wall & (y > y0) & (y < y1)
            g = inside & (d < r); rim = inside & (d >= r) & (d < r + .05)
            D['C'][g] = rgb(22, 30, 36); D['R'][g] = .08; h[g] -= .02; cav[g] *= .6
            D['C'][rim] = rgb(120, 98, 60); D['M'][rim] = .6; D['R'][rim] = .4; h[rim] += .01

def painter_corvette(M, D, damaged):
    C, h, R, Mt, cav = D['C'], D['h'], D['R'], D['M'], D['cav']; k = D['kind']; x, y, z, P, N = D['x'], D['y'], D['z'], D['P'], D['N']
    white, blue, green = rgb(226, 230, 226), rgb(146, 184, 200), rgb(160, 196, 176)
    paintm = (k == K['paint']) | (k == K['paint2'])
    C[:] = white
    sx = np.sign(x + 1e-6)
    pa = np.where(sx > 0, y - .45*z, y + .35*z); pb = np.where(sx > 0, y + .5*z, y - .55*z)
    b1 = ((pa > -25) & (pa < -12.5)) | ((pa > 15.5) & (pa < 24) & (z < 6.2))
    g1 = ((pb > -3) & (pb < 8.5) & (z < 4.2)) | ((pb > -21) & (pb < -17) & (z > 1.5))
    g2 = (z > 5.5) & (np.abs(pa - 10.5) < 2.2)
    wall = paintm & (np.abs(N[:, 2]) < .75)
    C[wall & b1] = blue; C[wall & (g1 | g2)] = green
    top = paintm & (N[:, 2] >= .75) & (z > 2.0); C[top] = rgb(90, 94, 96)
    zd = np.vectorize(M.zd)(y)
    hullm = paintm & (z < zd + .02) & (np.abs(x) > np.vectorize(M.hb)(y) - .5) | (paintm & (z < 0))
    boot = paintm & (z < .35) & (z > -.35); C[boot] = rgb(34, 34, 34)
    below = paintm & (z <= -.35); C[below] = rgb(112, 46, 36)
    C[k == K['gun']] = rgb(176, 180, 178); colour_common(D)
    R[paintm | (k == K['gun'])] = .6 + .12*fbm(P[paintm | (k == K['gun'])], 2.0, 3, 61)
    hull_detail(D, hullm, M.zd, ports=[(-2.0, 21.5, 3.2, 1.55, .17)])
    seams(D, paintm & D['side'] & ~hullm & (z > 3), every=1.8, width=.01, depth=.0015, bead=True)
    def src(x_, y_, z_):
        a = np.where(z_ < zd - .05, zd - .05, 99.0)
        a = np.where((np.abs(y_ - 27.3) < .35) & (z_ < zd - .5), zd - .5, a)            # the hawse pipes weep rust
        a = np.where((z_ > zd + .2), np.minimum(a, z_ + 1.2*np.ceil(1.0)), a)
        return a
    weather(M, D, rust=.75, salt=1.0, src=src)
    C[k == K['glass']] = rgb(20, 30, 34)
    if damaged: scorch(D, (M.S['beam']/2, M.S['length']*.12, -.6), 3.0)
    return C, h, R, Mt, cav

# ------------------------------------------------------------------ a tramp steamer (three-island, 1930s, as in a 1942 convoy)
FREIGHTER = {'slug': 'ship-freighter', 'name': 'Freighter (a three-island tramp steamer of the 1930s, about 5,500 tons, in wartime grey, 1942)',
             'seed': 21, 'length': 128.0, 'beam': 17.4, 'draft': 7.6, 'level': 'Target', 'deck': 'planks', 'sets': 2,
             'tris': (6000, 12000, 20000), 'lod1': .25, 'lod2': 500, 'ao': 3.0,
             'sources': [
                 'The game\'s own figures for the type (sea/ships.js: 128 m, 17.4 m beam, 7.6 m draught, about 5,500 gross tons), kept so the model and the simulation agree; a typical 1930s British tramp of the size',
                 'The type: the North-East Coast tramp (the "Sunderland tramp", the last built in 1939, J.L. Thompson\'s North Sands yard) that the 1941 Ocean ships enlarged (416 ft between perpendiculars, 57 ft beam, 7,174 GRT, triple-expansion engine, three coal-fired Scotch boilers): en.wikipedia.org/wiki/Ocean_ship (retrieved 29 Dec 2026)',
                 'Three-island layout (forecastle, bridge deck amidships, poop), two holds forward and two aft of the bridge, a tall thin funnel for coal firing, derricks on two masts, four lifeboats, a DEMS 4-inch on the poop and 20 mm on the bridge: period photographs and general-arrangement drawings of the type, looked at, never traced',
                 'Wartime grey: dark grey hull, lighter grey upperworks and funnel, the company colours painted out; red-brown below the water, black boot-topping; heavy rust, as photographs of convoys show',
                 'Guesses: the hull lines (ours), the exact hatch and house sizes; no name, port or flag is painted (markings are the game\'s decals)']}

def freighter(M):
    S = M.S; L = S['length']; H = L/2
    FC, BI0, BI1, PO = 50.5, -8.5, 15.5, -49.0
    def base(y):
        u = y/H; return 5.5 + 3.2*max(0, u)**2.2 + 1.6*max(0, -u)**2.4
    def zd(y):
        return base(y) + (2.5 if (y > FC or BI0 < y < BI1 or y < PO) else 0)
    def hb(y):
        if y > 22: b = 8.7*max(0, 1-((y-22)/(H-22+.1))**2.2)**.62
        elif y < -28: b = 8.7*max(0, 1-((-28-y)/(H-28+5))**2.3)**.55
        else: b = 8.7
        if y < -61.5: b *= math.sqrt(max(0, 1-((-61.5-y)/(H-61.5+.02))**2))
        return max(b, .03)
    def zk(y):
        if y > 50: return -7.6 + 6.0*((y-50)/(H-50))**2.6
        if y < -54: return -7.6 + 6.6*((-54-y)/(H-54))**1.5
        return -7.6
    def full(y):
        if y > 15: return max(1.6, 7.0 - 5.4*((y-15)/(H-15))**.9)
        if y < -24: return max(1.6, 7.0 - 5.4*((-24-y)/(H-24))**.9)
        return 7.0
    ys = stations(L, 56, (FC, BI0, BI1, PO), .45)
    ship_hull(M, ys, zd, hb, zk, full, keel_w=.25, counts=(4, 7, 8), w=(0, 1.0, .3), chunk=10)
    for p in M.pieces:
        me = p['ob'].data
        for v in me.vertices:
            if v.co.y > 52: v.co.y -= 4.4*((v.co.y-52)/(H-52))**1.6*max(0, (zd(v.co.y) - v.co.z))/(zd(v.co.y) + 7.6)
        me.update()
    M.zd = zd; M.hb = hb
    for (a, b) in ((PO + .1, BI0 - .1), (BI1 + .1, FC - .1)): bulwark(M, zd, lambda y: hb(y)*.995, a, b, 1.1, 'paint', 1, n=12)
    bulwark(M, zd, lambda y: hb(y)*.995, FC + .1, H - .5, 1.0, 'paint', 1, n=10)
    rails(M, lambda y, sx: (sx*(hb(y) - .1), y, zd(y)), -H + 1.5, PO - .3, 1.0, 3.5, .03, 0)
    rails(M, lambda y, sx: (sx*(hb(y) - .1), y, zd(y)), BI0 + .3, BI1 - .3, 1.0, 3.5, .03, 0)
    # the hatches: coamings, tarpaulins and battens; the winches beside them
    for (y0, y1) in ((38.5, 46.5), (21.0, 31.0), (-21.0, -31.0), (-37.0, -45.0)):
        yc, ln = (y0+y1)/2, abs(y1-y0); z0 = zd(yc)
        M.add(rs.box('hatch', (0, yc, z0 - .05), (7.6, ln, 1.05)), 'paint', .8, 2)
        M.add(rs.box('tarpaulin', (0, yc, z0 + .98), (7.4, ln - .2, .26), 1, .9), 'rubber', .8, 1)
        for sx in (1, -1): M.add(rs.box('batten', (sx*3.78, yc, z0 + .75), (.06, ln - .1, .14)), 'dark', 1.0, 0)
        for sx in (1, -1):
            wy = yc + (ln/2 + 1.6)*(1 if yc > 0 else -1)
            M.add(rs.box('winch', (sx*1.6, wy, z0), (1.6, 1.2, .9)), 'dark', 1.0, 1)
            M.add(rs.cylinder('winch_drum', (sx*1.6 - .9, wy, z0 + .65), (sx*1.6 + .9, wy, z0 + .65), .32, 8), 'dark', 1.0, 0)
        M.walks.append([(-3.8, yc - ln/2, z0 + 1.1), (3.8, yc - ln/2, z0 + 1.1), (3.8, yc + ln/2, z0 + 1.1), (-3.8, yc + ln/2, z0 + 1.1)])
    for (a, b) in ((PO, BI0), (BI1, FC)):
        M.walks.append([(-7.5, a + 1, zd(a + 1) + .02), (7.5, a + 1, zd(a + 1) + .02), (7.5, b - 1, zd(b - 1) + .02), (-7.5, b - 1, zd(b - 1) + .02)])
    # the masts and their derricks; the crosstrees; the stays
    for my, top in ((34.2, 24.0), (-34.2, 23.0)):
        mz = zd(my); nm = 'foremast' if my > 0 else 'mainmast'
        M.add(lathe(nm, (0, my, mz), (0, 0, 1), [(0, .42), (top*.62, .3), (top, .14), (top + .1, .1)], 12), 'mast', 1.0, 2)
        M.add(rs.box(nm + '_table', (0, my, mz + 8.2), (4.4, 1.4, .3)), 'mast', 1.0, 1)
        M.add(rs.box(nm + '_trees', (0, my, mz + top*.78), (3.6, .25, .2)), 'mast', 1.0, 1)
        for sx in (1, -1):
            d = 1 if my > 0 else -1
            M.add(rs.cylinder('derrick', (sx*1.3, my + d*.8, mz + 8.4), (sx*1.1, my + d*11.2, mz + 1.9), .2, 8, .14), 'mast', 1.0, 1)
            M.add(rs.cylinder('stay', (0, my, mz + top*.78), (sx*(hb(my - 2) - .2), my - 2.0, zd(my - 2) + .5), .03, 4), 'black', 1.0, 0)
            M.add(rs.cylinder('stay', (sx*1.3, my, mz + 8.4), (sx*1.15, my + d*10.8, mz + 2.0), .025, 4), 'black', 1.0, 0)
        M.add(rs.cylinder('stay', (0, my, mz + top), (0, my + (25 if my > 0 else -14), zd(my + (25 if my > 0 else -14)) + 1.0), .03, 4), 'black', 1.0, 0)
        for sx in (1, -1): M.add(rs.box('crutch', (sx*1.1, my + (11.2 if my > 0 else -11.2), zd(my + (11.2 if my > 0 else -11.2))), (.3, .3, 1.9)), 'mast', 1.0, 0)
    # the midship house: the boat deck, the bridge over it, the funnel, the boats
    iz = zd(0)
    M.add(rs.box('house', (0, 1.0, iz - .05), (12.0, 15.0, 2.6), 1, .98), 'paint2', 1.0, 2)
    bz = iz + 2.55
    M.add(rs.box('boatdeck', (0, 1.0, bz), (13.5, 16.0, .14)), 'paint2', 1.0, 2)
    M.add(rs.box('bridgehouse', (0, 6.6, bz + .1), (9.0, 4.6, 2.5), .96, .98), 'paint2', 1.1, 2)
    for i in range(7): M.add(rs.box('window', (-3.0 + i*1.0, 8.88, bz + 1.5), (.62, .1, .7)), 'glass', 1.0, 1)
    tz = bz + 2.6
    M.add(rs.box('bridgetop', (0, 6.6, tz), (16.0, 4.9, .14)), 'paint2', 1.0, 2)
    for sx in (1, -1):
        M.add(rs.box('wing_screen', (sx*7.9, 6.6, tz + .14), (.06, 4.8, 1.15)), 'paint2', 1.0, 1)
        M.add(lathe('oerlikon_tub', (sx*7.0, 8.0, tz + .14), (0, 0, 1), [(0, .85), (1.0, .88), (1.02, .82), (0.02, .8)], 16, caps=False), 'paint2', 1.0, 1)
        oe = [lathe('oerlikon', (sx*7.0, 8.0, tz + .16), (0, 0, 1), [(0, .14), (1.0, .1)], 8), rs.box('oerlikon', (sx*7.0, 8.05, tz + 1.05), (.25, .55, .22)),
              lathe('oerlikon', (sx*7.0, 8.3, tz + 1.18), (0, 1, 0), [(0, .04), (1.3, .03), (1.45, .05)], 8), rs.box('oerlikon_shield', (sx*7.0, 8.35, tz + .85), (.9, .03, .6))]
        M.add(rs.join('oerlikon', oe), 'gun', 1.0, 0)
    M.add(rs.box('screen_front', (0, 9.0, tz + .14), (16.0, .06, 1.15)), 'paint2', 1.0, 1)
    M.add(rs.box('dodger', (0, 9.05, tz + 1.29), (9.0, .05, .25)), 'canvas', 1.0, 0)
    M.add(rs.box('wheel_shelter', (0, 6.4, tz + .14), (3.2, 2.0, 2.0)), 'paint2', 1.0, 1)
    M.add(lathe('compass', (0, 4.8, tz + 2.14), (0, 0, 1), [(0, .2), (.9, .17), (.95, .26), (1.1, .22)], 10), 'brass', 1.0, 0)
    M.walks += [[(-6.5, -6.0, bz + .16), (6.5, -6.0, bz + .16), (6.5, 8.8, bz + .16), (-6.5, 8.8, bz + .16)], [(-7.8, 4.3, tz + .16), (7.8, 4.3, tz + .16), (7.8, 8.9, tz + .16), (-7.8, 8.9, tz + .16)]]
    M.add(tube('ladder', [(5.0, 3.6, bz + .14), (5.0, 4.4, tz)], .035, 5), 'paint2', 1.0, 0); M.ladders.append(((5.0, 3.6, bz + .14), (5.0, 4.4, tz)))
    M.add(tube('ladder', [(6.6, -8.0, iz), (6.6, -7.0, bz)], .035, 5), 'paint2', 1.0, 0); M.ladders.append(((6.6, -8.0, iz), (6.6, -7.0, bz)))
    fy = -3.2; rk = math.radians(8); ax = (0, -math.sin(rk), math.cos(rk))
    M.add(lathe('funnel', (0, fy, bz - .3), ax, [(0, 2.05), (10.6, 1.98), (10.62, 2.03), (11.5, 2.03), (11.52, 1.9)], 22, caps=False), 'funnel', 1.1, 2)
    M.add(lathe('funnel_top', (0, fy - 11.45*math.sin(rk), bz - .3 + 11.45*math.cos(rk)), ax, [(0, 1.95), (.1, 1.95)], 22), 'black', 1.0, 2)
    M.add(rs.cylinder('whistle_pipe', (0, fy + 2.0, bz + 1.0), (0, fy + 2.0 - 1.4, bz + 10.5), .1, 6), 'funnel', 1.0, 0)
    for sx in (1, -1):
        for by in (-4.5, 1.8):
            boat(M, (sx*5.6, by, bz + 1.6), 7.3, 2.3, 1.0, 'boat', 1)
            for dy in (-2.9, 2.9): M.add(tube('davit', [(sx*5.2, by + dy, bz + .14), (sx*5.2, by + dy, bz + 2.4), (sx*5.6, by + dy, bz + 2.95)], .08, 6), 'paint2', 1.0, 0)
    for (x, y, h_, f) in ((3.0, -8.0, 2.2, 1), (-3.0, -8.0, 2.2, 1), (2.5, 12.5, 1.8, 1), (-2.5, 12.5, 1.8, 1), (3.0, 47.6, 1.6, 1), (-3.0, 47.6, 1.6, 1),
                          (3.0, -19.0, 1.6, 1), (-3.0, -19.0, 1.6, 1)):
        vent(M, x, y, zd(y), h_, .34, f, 1, 'paint2', 6)
    # the forecastle's windlass and anchors; the poop's docking bridge, the gun platform and the 4-inch (gun_1)
    M.add(rs.box('windlass', (0, 56.0, zd(56)), (3.0, 1.6, 1.0)), 'dark', 1.0, 1)
    for sx in (1, -1):
        M.add(rs.box('anchor', (sx*(hb(59.0) - .02), 59.0, zd(59.0) - 2.4), (.2, 1.3, 1.6)), 'dark', 1.0, 1)
        M.add(lathe('hawse', (sx*(hb(59.6) - .1), 59.6, zd(59.6) - 1.0), (sx, 0, 0), [(0, .45), (.15, .42)], 10), 'dark', 1.0, 0)
        for y in (60.0, -58.0, 17.0): bollards(M, sx*(hb(y) - .7), y, zd(y))
    M.add(rs.box('docking_bridge', (0, -52.0, zd(-52.0) + 2.4), (14.0, 1.6, .14)), 'paint2', 1.0, 1)
    for sx in (1, -1): M.add(rs.cylinder('db_post', (sx*5.5, -52.0, zd(-52)), (sx*5.5, -52.0, zd(-52) + 2.4), .12, 6), 'paint2', 1.0, 0)
    M.add(rs.box('poophouse', (0, -55.0, zd(-55.0) - .05), (8.0, 5.0, 2.3)), 'paint2', 1.0, 2)
    gy = -60.2; gz0 = zd(gy) + 1.6
    M.add(lathe('gun_platform', (0, gy, zd(gy) - .05), (0, 0, 1), [(0, 2.5), (1.65, 2.5)], 22), 'paint2', 1.0, 2)
    M.add(lathe('gun_wall', (0, gy, gz0), (0, 0, 1), [(0, 2.55), (.9, 2.6), (.92, 2.52), (.02, 2.5)], 22, caps=False), 'paint2', 1.0, 1)
    g = [lathe('gun', (0, gy, gz0), (0, 0, 1), [(0, .55), (.1, .55), (.15, .35), (.75, .3), (.8, .4)], 14), rs.box('gun', (0, gy + .2, gz0 + .75), (.7, 1.5, .55)),
         rs.box('gun_shield', (0, gy - .55, gz0 + .3), (2.0, .05, 1.6), 1, .82), lathe('gun_barrel', (0, gy - .2, gz0 + 1.15), (0, -1, 0), [(0, .18), (.5, .17), (.55, .13), (4.3, .1), (4.4, .115), (4.55, .115)], 12),
         rs.box('gun_breech', (0, gy + 1.0, gz0 + .92), (.5, .9, .5))]
    M.add(rs.join('gun_1', g), 'gun', 1.2, 1, part='gun_1'); M.pivot('gun_1', (0, gy, gz0), (0, 0, 1), (0, -1, 0))
    M.add(tube('ladder', [(1.8, gy + 2.8, zd(gy + 2.8)), (1.8, gy + 2.2, gz0)], .035, 5), 'paint2', 1.0, 0); M.ladders.append(((1.8, gy + 2.9, zd(gy + 2.9)), (1.8, gy + 2.2, gz0)))
    for sx in (1, -1): carley(M, (sx*6.3, -31.0, zd(-31) + 1.6), 2.6, 1.2, 1)
    # the stern gear
    sy, sz = -58.4, -4.7
    hub = lathe('prop', (0, sy + .6, sz), (0, -1, 0), [(0, .5), (.9, .45), (1.3, .15)], 12); bl = []
    for k_ in range(4):
        a = 2*math.pi*k_/4; d = Vector((math.sin(a), 0, math.cos(a))); tw_ = Vector((math.cos(a), .45, -math.sin(a))).normalized(); c = Vector((0, sy + .2, sz))
        pts = [(c + d*r + tw_*ch/2, c + d*r - tw_*ch/2) for r, ch in ((.4, .9), (1.4, 1.4), (2.3, 1.1), (2.6, .4))]
        bl.append(rs.loft('prop', [[tuple(p[0] + Vector((0, .05, 0))), tuple(p[1] + Vector((0, .05, 0))), tuple(p[1] - Vector((0, .05, 0))), tuple(p[0] - Vector((0, .05, 0)))] for p in pts], True))
    M.add(rs.join('prop', [hub] + bl), 'brass', 1.0, 1, part='prop'); M.pivot('prop', (0, sy + .2, sz), (0, 1, 0))
    M.add(foil('rudder', (0, sy - 2.9, -7.0), (0, 0, 5.6), 3.4, .14, 10), 'paint', .6, 1, part='rudder'); M.pivot('rudder', (0, sy - 2.2, -4.0), (0, 0, 1), (0, 1, 0))
    M.add(rs.cylinder('rudder_stock', (0, sy - 2.2, -1.4), (0, sy - 2.2, .8), .2, 8), 'dark', .5, 1)
    M.add(rs.box('sternpost', (0, sy - 1.0, -7.4), (.5, 1.0, 5.6)), 'paint', .4, 2)
    M.colls += [((0, 40.0, 0.0), (17.0, 48.0, 15.6)), ((0, -8.0, -0.6), (17.4, 48.0, 15.0)), ((0, -50.0, 0.3), (13.0, 28.0, 14.0)), ((0, 2.0, 11.6), (13.5, 16.0, 8.0)),
                ((0, -4.5, 16.4), (4.2, 4.2, 11.0)), ((0, 34.2, 20.0), (1.0, 1.0, 26.0)), ((0, -34.2, 19.6), (1.0, 1.0, 25.0)), ((0, -60.2, 9.4), (5.0, 5.0, 3.0))]
    M.break_mast = lambda o: bend(o, (0, 34.2, zd(34.2) + 10.0), (1, 0, 0), 1.25)

def painter_freighter(M, D, damaged):
    C, h, R, Mt, cav = D['C'], D['h'], D['R'], D['M'], D['cav']; k = D['kind']; x, y, z, P, N = D['x'], D['y'], D['z'], D['P'], D['N']
    hullc, upper, mast = rgb(76, 80, 82), rgb(146, 148, 146), rgb(132, 128, 116)
    zd = np.vectorize(M.zd)(y); hbv = np.vectorize(M.hb)(y)
    paintm = k == K['paint']; up = k == K['paint2']
    C[:] = hullc; C[up] = upper; C[k == K['mast']] = mast; C[k == K['funnel']] = rgb(120, 122, 120); C[k == K['gun']] = rgb(120, 124, 124)
    top = (paintm | up) & (N[:, 2] > .75); C[top] = rgb(96, 92, 86)
    inner = paintm & (np.abs(x) < hbv - .2) & (z > zd - .1); C[inner] = upper*.92            # the bulwarks' insides, lighter
    boot = paintm & (z < .5) & (z > -.5); C[boot] = rgb(30, 30, 30)
    below = paintm & (z <= -.5); C[below] = rgb(116, 44, 34)
    colour_common(D)
    R[paintm | up | (k == K['mast']) | (k == K['funnel'])] = .62 + .12*fbm(P[paintm | up | (k == K['mast']) | (k == K['funnel'])], 2.0, 3, 61)
    hullm = paintm & (np.abs(x) > hbv - .3)
    hull_detail(D, hullm, M.zd, frames=.68, strakes=(-6.4, -4.6, -2.8, -1.0, .8, 2.6, 4.4, 6.2, 8.0), butts=7.2, ports=[(-7.5, 15.0, M.zd(0) + 1.4, 2.0, .2), (51.0, 62.0, M.zd(56) + 1.2, 2.2, .2), (-61.0, -50.0, M.zd(-55) + 1.2, 2.2, .2)])
    seams(D, (up | (k == K['funnel'])) & D['side'], every=1.8, width=.012, depth=.0015, bead=True)
    def src(x_, y_, z_):
        a = np.where(z_ < zd - .05, zd - .05, 99.0)
        a = np.where((np.abs(y_ - 59.6) < .5) & (z_ < zd - 1.0), zd - 1.0, a)
        a = np.where(z_ > zd + .2, np.minimum(a, z_ + 1.0), a)
        return a
    weather(M, D, rust=1.25, salt=.8, src=src)
    soot = (k == K['funnel']) & (z > zd + 9.0); C[soot] = mix(C[soot], rgb(30, 28, 26), sstep(9.0, 14.0, z[soot] - zd[soot])*.8)
    if damaged: scorch(D, (M.S['beam']/2, M.S['length']*.12, -.6), 4.5)
    return C, h, R, Mt, cav

SHIPS = {'viic': (VIIC, viic), 'corvette': (CORVETTE, corvette), 'freighter': (FREIGHTER, freighter)}

# ------------------------------------------------------------------ noise (our own value noise, on world positions)
def _hash(ix, iy, iz, seed):
    n = (ix*73856093) ^ (iy*19349663) ^ (iz*83492791) ^ (seed*2654435761)
    n = n & 0xffffffff; n = ((n ^ (n >> 13))*1274126177) & 0xffffffff; n = n ^ (n >> 16)
    return (n & 0xffff).astype(np.float32)/65535.0
def vnoise(P, f, seed=0):
    """smooth value noise 0..1 at points P (n, 3), f cells a metre (a number or (fx, fy, fz))"""
    X = P*np.asarray(f, np.float64); I = np.floor(X).astype(np.int64); F = (X-I).astype(np.float32); F = F*F*(3-2*F)
    ix, iy, iz = I[:, 0], I[:, 1], I[:, 2]; fx, fy, fz = F[:, 0], F[:, 1], F[:, 2]
    def c(a, b, d): return _hash(ix+a, iy+b, iz+d, seed)
    x00 = c(0, 0, 0)*(1-fx) + c(1, 0, 0)*fx; x10 = c(0, 1, 0)*(1-fx) + c(1, 1, 0)*fx
    x01 = c(0, 0, 1)*(1-fx) + c(1, 0, 1)*fx; x11 = c(0, 1, 1)*(1-fx) + c(1, 1, 1)*fx
    return (x00*(1-fy) + x10*fy)*(1-fz) + (x01*(1-fy) + x11*fy)*fz
def fbm(P, f, oct=4, seed=0):
    s = np.zeros(len(P), np.float32); a = .5; t = 0
    for o in range(oct):
        s += a*vnoise(P, np.asarray(f)*(2**o), seed+o*17); t += a; a *= .5
    return s/t
def sstep(e0, e1, x):
    t = np.clip((x-e0)/(e1-e0), 0, 1); return t*t*(3-2*t)
def rgb(*c): return np.array(c, np.float32)/255.0
def mix(C, col, a):
    a = np.clip(a, 0, 1)[:, None]; return C*(1-a) + np.asarray(col, np.float32)*a

def slots(s, z, y0, y1, zc, ln, ht, pitch, phase=0.0):
    """the signed distance (m) to a row of round-ended slots along s (metres), centred on height zc; <0 inside"""
    u = np.mod(s - y0 + phase, pitch) - pitch/2; d = np.maximum(np.abs(u) - (ln/2 - ht/2), 0)
    sd = np.sqrt(d*d + (z-zc)**2) - ht/2
    return np.where((s > y0) & (s < y1), sd, 9.0)

# ------------------------------------------------------------------ the layout of the pictures
def select(obs, active=None):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = active or obs[0]

def uv_area(me):
    uv = np.empty(len(me.loops)*2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); a = 0.0
    for p in me.polygons:
        q = uv[p.loop_start:p.loop_start+p.loop_total]; x, y = q[:, 0], q[:, 1]
        a += abs(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1)))/2
    return a

HULLSET = ('shull', 'vhull', 'break', 'bulwark', 'plate', 'rudder', 'sternpost', 'anchor', 'hawse', 'prop', 'shaft', 'bracket', 'planes')
TOWERSET = ('tower', 'coaming', 'wgfloor', 'bridgefloor', 'scope', 'uzo', 'bhatch', 'compass', 'df_', 'speaking', 'light', 'lens', 'rung', 'wg_rail', 'stanchion', 'gun', 'flak', 'tampion', 'wire_post')
def set_of(M, p):
    if M.S.get('sets', 1) == 1: return 0
    nm = p['name']
    if M.S.get('sub'): return 1 if (nm.startswith(TOWERSET) or p['part'] in ('gun_1', 'gun_2')) else 0
    return 0 if nm.startswith(HULLSET) else 1

def shrink_hidden(ob):
    """faces that are never seen (the undersides a box or a post stands on) are given almost no room in the picture"""
    me = ob.data; uv = np.empty(len(me.loops)*2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    zmin = min(v.co.z for v in me.vertices)
    for f in me.polygons:
        if f.normal.z < -.95 and f.center.z < zmin + .05 and not ('vhull' in ob.name or 'shull' in ob.name):
            sl = slice(f.loop_start, f.loop_start + f.loop_total); c = uv[sl].mean(0); uv[sl] = c + (uv[sl]-c)*.04
    me.uv_layers[0].data.foreach_set('uv', uv.ravel())

def layout(M):
    for p in M.pieces: p['set'] = set_of(M, p)
    atlas = [p for p in M.pieces if not p['deck']]; decks = [p for p in M.pieces if p['deck']]
    need = [p['ob'] for p in atlas if not p['ob'].data.uv_layers]
    bpy.context.scene.tool_settings.use_uv_select_sync = True
    if need:
        select(need); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.0, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
        bpy.ops.object.mode_set(mode='OBJECT')
    for p in atlas:                                            # every piece's UVs to metres times its share
        me = p['ob'].data; aw = sum(f.area for f in me.polygons); au = uv_area(me)
        k = math.sqrt(aw/max(au, 1e-9))*p['w']; uv = np.empty(len(me.loops)*2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv)
        me.uv_layers[0].data.foreach_set('uv', uv*k); p['aw'] = aw; shrink_hidden(p['ob'])
    M.nsets = max(p['set'] for p in atlas) + 1; dens = {}
    for st in range(M.nsets):
        mine = [p for p in atlas if p['set'] == st]
        select([p['ob'] for p in mine]); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.pack_islands(rotate=True, rotate_method='ANY', scale=True, margin_method='FRACTION', margin=0.0024, shape_method='CONCAVE')
        bpy.ops.object.mode_set(mode='OBJECT')
        for p in mine:
            px = math.sqrt(uv_area(p['ob'].data)/max(p['aw'], 1e-9))*SZ; p['px'] = px
            key = ('hull picture: ' if M.nsets > 1 and st == 0 else ('tower picture: ' if M.S.get('sub') else 'upperworks picture: ') if M.nsets > 1 else '') + \
                  ('below the water and stern gear' if p['w'] < .9 else 'sides and fittings' if p['w'] < 1.4 else 'tower, bridge and guns')
            d = dens.setdefault(key, [0, 0]); d[0] += px*p['aw']; d[1] += p['aw']
    for p in decks:
        me = p['ob'].data; uvl = me.uv_layers[0] if me.uv_layers else me.uv_layers.new(name='UVMap'); arr = []
        for l in me.loops:
            v = me.vertices[l.vertex_index].co; arr += [v.x/TILE_M, v.y/TILE_M]
        uvl.data.foreach_set('uv', arr)
    M.density = {k: round(v[0]/v[1]) for k, v in dens.items()}; M.density['deck (tiling set)'] = round(TILE/TILE_M)
    print('  pixels a metre:', M.density)

# ------------------------------------------------------------------ the bake: what each texel is
def bake_maps(M):
    """per picture set: each texel's position, normal, kind, curvature and occlusion, baked from a joined copy (fast)"""
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 1; sc.cycles.use_denoising = False
    sc.render.bake.margin = 6; sc.render.bake.margin_type = 'EXTEND'; sc.render.bake.use_clear = True
    if not sc.world: sc.world = bpy.data.worlds.new('rab_world')
    sc.world.light_settings.distance = M.S.get('ao', 1.5)
    atlas = [p for p in M.pieces if not p['deck']]
    for p in atlas:
        me = p['ob'].data; a = me.color_attributes.get('rid') or me.color_attributes.new('rid', 'FLOAT_COLOR', 'CORNER')
        a.data.foreach_set('color', [p['kind']/64.0, p['lod']/4.0, 0, 1]*len(me.loops))
    for p in M.pieces:                                         # smooth where the surface is round, sharp at corners
        select([p['ob']]); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38))
    img = bpy.data.images.get('rab_bake') or bpy.data.images.new('rab_bake', SZ, SZ, alpha=True, float_buffer=True)
    img.scale(SZ, SZ); img.colorspace_settings.name = 'Non-Color'
    m = bpy.data.materials.get('rab_bake') or bpy.data.materials.new('rab_bake'); nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); geo = nt.nodes.new('ShaderNodeNewGeometry')
    at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'rid'; tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = img; nt.nodes.active = tex
    nt.links.new(em.outputs[0], out.inputs[0])
    plain = bpy.data.materials.get('rab_plain') or bpy.data.materials.new('rab_plain')
    copies = {}
    for st in range(M.nsets):                                   # one joined copy per set, the pieces themselves hidden from the bake
        obs = []
        for p in M.pieces:
            if p['deck'] or p['set'] != st: continue
            c = p['ob'].copy(); c.data = p['ob'].data.copy(); rs.COL.objects.link(c); c.data.materials.clear(); c.data.materials.append(m); obs.append(c)
        copies[st] = rs.join('bake_%d' % st, obs)
    dk = [p['ob'] for p in M.pieces if p['deck']]
    for o in dk: o.data.materials.clear(); o.data.materials.append(plain)
    for p in atlas: p['ob'].hide_render = True
    def grab():
        a = np.empty(SZ*SZ*4, np.float32); img.pixels.foreach_get(a); return a.reshape(SZ, SZ, 4)
    allmaps = []
    for st in range(M.nsets):
        select([copies[st]]); maps = {}
        for name, sock in (('P', geo.outputs['Position']), ('N', geo.outputs['Normal']), ('R', at.outputs['Color']), ('C', geo.outputs['Pointiness'])):
            t0 = time.time(); nt.links.new(sock, em.inputs['Color']); sc.cycles.samples = 1; bpy.ops.object.bake(type='EMIT'); maps[name] = grab(); print('  set %d baked %s %.0f s' % (st, name, time.time()-t0))
        sc.cycles.samples = 8 if QUICK else 48; t0 = time.time(); bpy.ops.object.bake(type='AO'); maps['AO'] = grab()[..., 0].copy(); print('  set %d baked AO %.0f s' % (st, time.time()-t0))
        maps['valid'] = maps['P'][..., 3] > .5; allmaps.append(maps)
    sc.cycles.samples = 1
    for o in copies.values(): me = o.data; bpy.data.objects.remove(o, do_unlink=True); bpy.data.meshes.remove(me)
    for p in atlas: p['ob'].hide_render = False
    return allmaps

# ------------------------------------------------------------------ height to normal (tangent space by the UVs, OpenGL: green is +V)
def to_normal(h, P, valid, strength=1.0, clampv=2.5):
    H, W = h.shape; nx = np.zeros((H, W), np.float32); ny = np.zeros((H, W), np.float32)
    def d(a, axis):
        f = np.roll(a, -1, axis); b = np.roll(a, 1, axis); return f, b
    Pf, Pb = d(P, 1); hf, hb = d(h, 1); vf, vb = d(valid, 1)
    T = np.linalg.norm(Pf-Pb, axis=-1)/2; ok = valid & vf & vb & (T > 1e-5) & (T < 8.0/SZ*60)
    su = np.where(ok, (hf-hb)/2/np.maximum(T, 1e-6), 0)
    Pf, Pb = d(P, 0); hf, hb = d(h, 0); vf, vb = d(valid, 0)
    Bv = np.linalg.norm(Pf-Pb, axis=-1)/2; ok = valid & vf & vb & (Bv > 1e-5) & (Bv < 8.0/SZ*60)
    sv = np.where(ok, (hf-hb)/2/np.maximum(Bv, 1e-6), 0)
    su = np.clip(su*strength, -clampv, clampv); sv = np.clip(sv*strength, -clampv, clampv)
    n = np.stack([-su, -sv, np.ones_like(su)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return n*.5 + .5

# ------------------------------------------------------------------ the paint: base colour, height, roughness, metal, occlusion
def paint(M, maps, damaged=False):
    S = M.S; V = maps['valid']; idx = np.nonzero(V.ravel())[0]
    P = maps['P'].reshape(-1, 4)[idx, :3].astype(np.float64); Nn = maps['N'].reshape(-1, 4)[idx, :3]
    kind = np.rint(maps['R'].reshape(-1, 4)[idx, 0]*64).astype(int); pnt = maps['C'].reshape(-1, 4)[idx, 0]; ao = maps['AO'].reshape(-1)[idx]
    n = len(idx); C = np.zeros((n, 3), np.float32); h = np.zeros(n, np.float32); R = np.full(n, .7, np.float32); Mt = np.zeros(n, np.float32); cav = np.ones(n, np.float32)
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; side = np.abs(Nn[:, 2]) < .72
    s_h = np.where(np.abs(Nn[:, 0]) > np.abs(Nn[:, 1]), y, x)          # the across-the-surface coordinate on a wall
    px_m = SZ/40.0
    rng_seed = S['seed']
    out = M.painter(M, dict(P=P, N=Nn, kind=kind, pnt=pnt, ao=ao, x=x, y=y, z=z, side=side, s=s_h, C=C, h=h, R=R, M=Mt, cav=cav, seed=rng_seed), damaged)
    C, h, R, Mt, cav = out
    def back(v, fill):
        a = np.full((SZ*SZ,) + v.shape[1:], fill, np.float32); a[idx] = v; return a.reshape((SZ, SZ) + v.shape[1:])
    base = back(np.clip(C, 0, 1), .45); himg = back(h, 0.0)
    nrm = to_normal(himg, maps['P'][..., :3], V)
    orm = np.stack([back(np.clip(ao*cav, 0, 1), 1.0), back(np.clip(R, .03, 1), .7), back(np.clip(Mt, 0, 1), 0.0)], -1)
    return base, nrm, orm

def weather(M, D, rust=1.0, salt=1.0, src=None):
    """the common weathering on painted steel: plate-to-plate tone, rust streaks running down from edges and holes,
    salt bloom low down, grime in the corners, chipped edges"""
    P, N, x, y, z, side, s = D['P'], D['N'], D['x'], D['y'], D['z'], D['side'], D['s']; C = D['C']; seed = D['seed']
    painted = np.isin(D['kind'], [K['paint'], K['paint2'], K['gun'], K['deckpaint'], K['funnel'], K['band'], K['mast']])
    tone = 1 + .05*(vnoise(np.c_[np.floor(y/2.4), np.floor(z/1.6), np.floor(x/2.4)], 1.0, seed+1)-.5) + .05*(fbm(P, .35, 3, seed+2)-.5)
    C[painted] *= tone[painted, None]
    zs = src(x, y, z) if src else np.full_like(z, 99.0)                # where streaks start, above each texel
    col = vnoise(np.c_[s*5.0, z*.08, x*0], 1.0, seed+3); fine = vnoise(np.c_[s*28.0, z*.6, x*0], 1.0, seed+4)
    run = np.exp(-np.maximum(0, zs - z)/(.6 + 1.6*vnoise(np.c_[s*2.0, z*0, x*0], 1.0, seed+5))) * (z < zs + .02)
    st = sstep(.6, .8, col)*run*(.3 + .7*fine)*side*painted*rust*(.5 + .5*vnoise(np.c_[s*.7, z*.2, x*0], 1.0, seed+9))
    C[:] = mix(C, rgb(112, 64, 38), st*.7); D['R'][:] = np.where(st > .2, np.maximum(D['R'], .8), D['R'])
    low = sstep(-.4, .1, z)*(1 - sstep(.8, 2.4, z))*painted*salt     # salt bloom near the water
    sb = sstep(.55, .8, fbm(np.c_[x*1.0, y*1.0, z*3.0], (1.4, 1.4, .8), 3, seed+6))*low
    C[:] = mix(C, rgb(190, 192, 186), sb*.28*salt)
    grime = (1-D['ao'])*painted
    C[:] = mix(C, rgb(58, 56, 50), grime*.35)
    edge = sstep(.6, .7, D['pnt'])*sstep(.62, .82, fbm(P, 4.0, 3, seed+7))*painted*rust
    C[:] = mix(C, rgb(92, 60, 42), edge*.55); D['R'][:] = np.where(edge > .3, .82, D['R'])
    spots = sstep(.8, .9, fbm(P, 3.5, 3, seed+8))*sstep(.45, .7, vnoise(P, .25, seed+10))*painted*rust*.7
    C[:] = mix(C, rgb(104, 58, 34), spots); D['h'][:] += -.0015*spots

def seams(D, mask, along=None, every=1.6, vz=None, width=.012, depth=-.0025, bead=False):
    """plate seams (a groove, or a weld bead standing proud) on walls: vertical every `every` metres along the wall, and
    horizontal at the heights in vz"""
    s, z = D['s'], D['z']; h = D['h']
    lines = (np.abs((np.mod(s + every/2, every)) - every/2) < width)
    hl = np.zeros_like(z, dtype=bool)
    for zz in (vz or []): hl |= np.abs(z - zz) < width
    m = (lines | hl) & mask
    h[m] += (abs(depth) if bead else depth); D['cav'][m] *= .82 if not bead else .95

def painter_viic(M, D, damaged):
    C, h, R, Mt, cav = D['C'], D['h'], D['R'], D['M'], D['cav']; k = D['kind']; x, y, z, P, N, s = D['x'], D['y'], D['z'], D['P'], D['N'], D['s']
    zd = np.vectorize(M.zdeck)(y)
    light, mid, bottom = rgb(136, 141, 144), rgb(96, 101, 105), rgb(58, 60, 62)
    hullk = (k == K['paint']) | (k == K['paint2'])
    C[:] = rgb(120, 124, 126)
    C[hullk] = np.where((z > zd - .95)[hullk, None], light, np.where((z > -.35)[hullk, None], mid, bottom))
    tower = hullk & (z > 1.5) | (k == K['gun'])
    C[tower] = light; C[k == K['gun']] = rgb(140, 145, 148)
    C[k == K['dark']] = rgb(54, 56, 58); R[k == K['dark']] = .55
    C[k == K['black']] = rgb(28, 28, 28); R[k == K['black']] = .6
    C[k == K['white']] = rgb(214, 210, 198); R[k == K['white']] = .3
    C[k == K['glass']] = rgb(20, 30, 34); R[k == K['glass']] = .05
    C[k == K['red']] = rgb(170, 28, 22); R[k == K['red']] = .2
    C[k == K['green']] = rgb(30, 140, 60); R[k == K['green']] = .2
    br = k == K['brass']; C[br] = rgb(146, 108, 62); Mt[br] = .9; R[br] = .42
    C[br] = mix(C[br], rgb(70, 82, 64), sstep(.4, .7, fbm(P[br], 3.0, 3, 41))*.6)   # bronze, stained by the sea
    gr = k == K['grating']                                      # the bridge's and the Wintergarten's wooden gratings
    C[gr] = rgb(104, 96, 84); R[gr] = .85
    slat = np.abs(np.mod(x[gr], .095) - .0475) < .012; h[gr] = np.where(slat, -.012, 0); cav[gr] = np.where(slat, .45, 1)
    C[gr] = np.where(slat[:, None], rgb(30, 28, 26), C[gr]*(1 + .1*(fbm(P[gr], (12, .6, 1), 3, 51)-.5))[:, None])
    R[hullk | (k == K['gun'])] = .64 + .1*fbm(P[hullk | (k == K['gun'])], 2.0, 3, 61)
    # the detail in the plating: welded seams, the limber (free-flooding) holes, the torpedo doors, the exhaust
    sideS = hullk & D['side']
    seams(D, sideS & (z > zd - 1.0), every=1.32, width=.011, depth=.002, bead=True)
    seams(D, sideS & (z < zd - 1.0), every=5.2, vz=[-.65, -2.1], width=.012, depth=.0025, bead=True)
    seams(D, (hullk & (z > 1.5)) & D['side'], every=1.45, vz=[3.0, 4.55], width=.011, depth=.002, bead=True)
    wall = hullk & (np.abs(N[:, 0]) > .5)
    sd = np.full(len(z), 9.0)
    sd = np.minimum(sd, slots(y, z - zd, -26.5, 27.5, -.78, .34, .11, .56))
    sd = np.minimum(sd, slots(y, z - zd, 15.0, 29.0, -.5, .26, .1, .44, .2))
    sd = np.minimum(sd, slots(y, z - zd, 19.5, 28.6, -.28, .26, .1, .44, .0))
    sd = np.minimum(sd, slots(y, z - zd, -24.0, -14.0, -.5, .3, .1, .5, .1))
    sd = np.minimum(sd, slots(y, z, -6.6, 4.4, 1.62, .28, .13, .5))             # at the tower fairing's foot
    sd = np.minimum(sd, slots(y, z, -15.5, 13.5, -3.12, .52, .16, .86))          # the saddle tanks' flooding holes
    hole = (sd < 0) & wall
    rim = (sd >= 0) & (sd < .02) & wall
    h[hole] -= .06; C[hole] = rgb(12, 13, 14); cav[hole] *= .15; R[hole] = .9
    cav[rim] *= .7
    for (yy, zz) in ((29.8, -1.45), (29.4, -2.95)):                              # the bow torpedo tubes' outer doors
        e = np.sqrt(((y-yy)/.62)**2 + ((z-zz)/.5)**2); ring = wall & (np.abs(e-1) < .035)
        h[ring] -= .006; cav[ring] *= .7
    ex = wall & (np.hypot(y+12.2, z-.45) < .15); h[ex] -= .05; C[ex] = rgb(16, 15, 14); cav[ex] *= .2
    # weathering: rust from the deck's edge and from every limber hole, salt low down; the Atlantic is hard on paint
    def src(x_, y_, z_):
        a = np.where(z_ < zd - .05, zd - .05, 99.0)
        a = np.where((z_ < zd - .83) & (z_ > -1.0) & (y_ > -26.5) & (y_ < 27.5), np.minimum(a, zd - .84), a)
        a = np.where(z_ > 1.5, np.where(z_ < 6.8, np.minimum(a, 6.8), a), a)
        return a
    weather(M, D, rust=1.0, salt=1.0, src=src)
    C[hole] = rgb(12, 13, 14)
    slime = hullk & (z < .15) & (z > -.9); C[slime] = mix(C[slime], rgb(62, 72, 52), sstep(.4, .7, fbm(P[slime], (1.2, 1.2, 4), 3, 71))*.5)
    if damaged: scorch(D, (2.6, M.S['length']*.12, -.6), 3.6)
    return C, h, R, Mt, cav

def scorch(D, hit, r):
    """a torpedo's hit: the plating blackened and blistered about it, the hole itself black"""
    C, h, R, cav = D['C'], D['h'], D['R'], D['cav']; P = D['P']
    d = np.sqrt((P[:, 0]-hit[0])**2*.3 + (P[:, 1]-hit[1])**2 + ((P[:, 2]-hit[2])*1.5)**2)
    n = fbm(P, .9, 3, 91); a = sstep(r*2.8, r*.6, d + (n-.5)*r)
    C[:] = mix(C, rgb(24, 21, 19), a*.9); R[:] = np.where(a > .4, .92, R)
    core = d < r*.55; C[core] = rgb(5, 5, 5); cav[core] *= .1; h[core] -= .05

# ------------------------------------------------------------------ the tiling deck sets
def pnoise2(X, Y, per, seed):
    """value noise that repeats every per cells (a tiling picture)"""
    I = np.floor(X).astype(np.int64); J = np.floor(Y).astype(np.int64); fx = (X-I).astype(np.float32); fy = (Y-J).astype(np.float32)
    fx = fx*fx*(3-2*fx); fy = fy*fy*(3-2*fy)
    def c(a, b): return _hash(np.mod(I+a, per[0]), np.mod(J+b, per[1]), np.zeros_like(I), seed)
    return (c(0, 0)*(1-fx) + c(1, 0)*fx)*(1-fy) + (c(0, 1)*(1-fx) + c(1, 1)*fx)*fy
def tile_deck(kind, seed=5):
    n = TILE; m = TILE_M; u = (np.arange(n)+.5)/n; X, Y = np.meshgrid(u*m, u*m)     # metres; rows are +Y (forward)
    C = np.zeros((n, n, 3), np.float32); h = np.zeros((n, n), np.float32); R = np.full((n, n), .8, np.float32); A = np.ones((n, n), np.float32); Mt = np.zeros((n, n), np.float32)
    def pn(fx, fy, sd, ox=0, oy=0): return pnoise2(X/m*fx + ox, Y/m*fy + oy, (fx, fy), sd)
    if kind in ('slats', 'planks'):
        cnt = 13; pitch = m/cnt; i = np.floor(X/pitch).astype(int); u_ = np.mod(X, pitch)/pitch
        gap = .2 if kind == 'slats' else .07
        butt = np.mod(Y/m + (i*.383) % 1, 1.0); bj = np.abs(butt - .5) > .5 - .004
        shade = .88 + .24*_hash(i, np.floor(Y/m + (i*.383) % 1).astype(int), i*0, seed)
        grain = pn(cnt*2, 2, seed+1)*.6 + pn(cnt*8, 6, seed+2)*.4
        base = rgb(112, 104, 92) if kind == 'slats' else rgb(140, 122, 96)
        C[:] = base*(shade*(.86 + .26*grain))[..., None]
        weatherg = pn(4, 4, seed+3); C[:] = C*(1-.25*weatherg[..., None]) + rgb(150, 150, 144)*.25*weatherg[..., None]
        g = (u_ < gap/2) | (u_ > 1-gap/2) | bj
        C[g] = rgb(22, 21, 20) if kind == 'slats' else rgb(30, 26, 22)
        h[g] = -.02 if kind == 'slats' else -.004; A[g] = .35 if kind == 'slats' else .7
        h += (grain-.5)*.0008; R[:] = .82 + .1*grain
        if kind == 'slats':                                      # rust run from the steel under the slats, salt dried in the gaps
            st = pn(6, 3, seed+5); C[:] = C*(1-.2*np.clip(st-.6, 0, 1)[..., None]*3) + rgb(110, 62, 36)*.2*np.clip(st-.6, 0, 1)[..., None]*3
    else:                                                         # steel deck: plates with welded seams, worn paint, rust
        C[:] = rgb(84, 88, 90); px = np.mod(X, 1.0); py = np.mod(Y, 2.0)
        sm = (np.abs(px-.5) > .5-.01) | (np.abs(py-1.0) > 1.0-.01); h[sm] += .002; A[sm] = .9
        sand = pn(cnt := 256, 256, seed+7) if n >= 512 else pn(64, 64, seed+7); h += (sand-.5)*.0006
        wear = pn(6, 6, seed+8)*.6 + pn(24, 24, seed+9)*.4; C[:] = C*(1 + .25*np.clip(wear-.55, 0, 1)[..., None])
        rs_ = np.clip((pn(10, 10, seed+10)*.7 + pn(40, 40, seed+11)*.3 - .7)*4, 0, 1)*.7; C[:] = C*(1-rs_[..., None]) + rgb(104, 60, 36)*rs_[..., None]; R[:] = .7 + .2*rs_
    # normals from height (rows are +V, columns +U, a texel is m/n metres)
    t = m/n; su = (np.roll(h, -1, 1) - np.roll(h, 1, 1))/(2*t); sv = (np.roll(h, -1, 0) - np.roll(h, 1, 0))/(2*t)
    N = np.stack([-np.clip(su, -2.5, 2.5), -np.clip(sv, -2.5, 2.5), np.ones_like(su)], -1); N /= np.linalg.norm(N, axis=-1, keepdims=True)
    return np.clip(C, 0, 1), N*.5 + .5, np.stack([A, np.clip(R, 0, 1), Mt], -1)

# ------------------------------------------------------------------ pictures and materials
CACHE = os.path.join(os.environ.get('TMPDIR', '/tmp'), 'rabblings_ship_hd')
def save_img(name, arr, fmt, color):
    os.makedirs(CACHE, exist_ok=True); n = arr.shape[0]
    im = bpy.data.images.get(name + '_gen')
    if im: bpy.data.images.remove(im)
    im = bpy.data.images.new(name + '_gen', n, n, alpha=False); im.colorspace_settings.name = 'sRGB' if color else 'Non-Color'
    a = np.concatenate([arr.astype(np.float32), np.ones(arr.shape[:2] + (1,), np.float32)], -1); im.pixels.foreach_set(a.ravel())
    path = os.path.join(CACHE, name + ('.jpg' if fmt == 'JPEG' else '.png')); im.filepath_raw = path; im.file_format = fmt
    if fmt == 'JPEG': bpy.context.scene.render.image_settings.quality = 90
    im.save(); bpy.data.images.remove(im)
    old = bpy.data.images.get(os.path.basename(path))
    if old: bpy.data.images.remove(old)
    L = bpy.data.images.load(path); L.name = name; L.colorspace_settings.name = 'sRGB' if color else 'Non-Color'; return L

def half(a, times=1):
    for _ in range(times): a = (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2])/4
    return a

def make_material(name, base, nrm, orm):
    m = bpy.data.materials.get(name)
    if m: bpy.data.materials.remove(m)
    m = bpy.data.materials.new(name); nt = m.node_tree; bs = nt.nodes['Principled BSDF']
    tb = nt.nodes.new('ShaderNodeTexImage'); tb.image = base; nt.links.new(tb.outputs[0], bs.inputs['Base Color'])
    tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = nrm; nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tn.outputs[0], nm.inputs['Color']); nt.links.new(nm.outputs[0], bs.inputs['Normal'])
    to = nt.nodes.new('ShaderNodeTexImage'); to.image = orm; sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(to.outputs[0], sp.inputs[0])
    nt.links.new(sp.outputs['Green'], bs.inputs['Roughness']); nt.links.new(sp.outputs['Blue'], bs.inputs['Metallic'])
    g = bpy.data.node_groups.get('glTF Material Output')
    if not g:
        g = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree'); g.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    gn = nt.nodes.new('ShaderNodeGroup'); gn.node_tree = g; nt.links.new(sp.outputs['Red'], gn.inputs['Occlusion'])
    m.use_backface_culling = True; return m

def pictures(M, allmaps):
    """the picture sets for each detail level (and the damaged copy's base colour): mats[L] = ([material per set], deck material)"""
    slug = M.S['slug']; t0 = time.time(); tb, tn, to = tile_deck(M.S.get('deck', 'slats'), M.S['seed'])
    names = [''] if M.nsets == 1 else ['_hull', '_tower' if M.S.get('sub') else '_upper']; mats = {0: ([], None), 1: ([], None), 2: ([], None), 'damaged': ([], None)}
    for st, maps in enumerate(allmaps):
        base, nrm, orm = paint(M, maps); dbase = paint(M, maps, damaged=True)[0] if (st == 0 or M.nsets == 1) else None
        nm = slug + names[st]
        for L in (0, 1, 2):
            sfx = '' if L == 0 else '_lod%d' % L
            A = make_material(nm + sfx, save_img(nm + sfx + '_base', half(base, L), 'JPEG', True), save_img(nm + sfx + '_normal', half(nrm, L), 'PNG' if L == 0 and not M.S.get('jpeg_normal') else 'JPEG', False),
                              save_img(nm + sfx + '_orm', half(orm, L), 'JPEG', False))
            mats[L][0].append(A)
        mats['damaged'][0].append(make_material(nm + '_damaged', save_img(nm + '_damaged_base', dbase, 'JPEG', True), bpy.data.images[nm + '_normal'], bpy.data.images[nm + '_orm']) if dbase is not None else mats[0][0][st])
        if st == 0: M.preview = base
    for L in (0, 1, 2):
        sfx = '' if L == 0 else '_lod%d' % L
        mats[L] = (mats[L][0], make_material(slug + sfx + '_deck', save_img(slug + sfx + '_deck_base', half(tb, L), 'JPEG', True), save_img(slug + sfx + '_deck_normal', half(tn, L), 'JPEG', False),
                                             save_img(slug + sfx + '_deck_orm', half(to, L), 'JPEG', False)))
    mats['damaged'] = (mats['damaged'][0], mats[0][1])
    print('  painted %.0f s' % (time.time()-t0))
    return mats

# ------------------------------------------------------------------ the detail levels and the export
def tris(o):
    dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); me = e.to_mesh(); n = sum(len(p.vertices)-2 for p in me.polygons); e.to_mesh_clear(); return n

def cube(name, c, size):
    (cx, cy, cz), (w, l, hh) = c, size; bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0); bmesh.ops.scale(bm, vec=(w, l, hh), verts=bm.verts); bmesh.ops.translate(bm, vec=(cx, cy, cz), verts=bm.verts)
    ob, me = new(name); bm.to_mesh(me); bm.free(); return ob

def hidden_material():
    m = bpy.data.materials.get('collision') or bpy.data.materials.new('collision'); m.use_backface_culling = True; return m

def dent(ob, hit, r, depth):
    """the damaged copy: the plating stove in about the hit"""
    me = ob.data; hx, hy, hz = hit
    for v in me.vertices:
        c = ob.matrix_world @ v.co
        if c.x * (1 if hx >= 0 else -1) <= 0: continue
        d = math.sqrt((c.y-hy)**2 + ((c.z-hz)*1.4)**2)
        if d < r: v.co.x -= (1 if hx >= 0 else -1)*depth*(1-d/r)**1.5*(.7 + .3*math.sin(c.y*7 + c.z*5))
    me.update()

def level(M, L, mats, damaged=False):
    """the copies of the pieces for one detail level, joined into the hull and the moving parts, ready to export"""
    A, D = mats; groups = {}
    for p in M.pieces:
        if p['lod'] < L: continue
        part = p['part'] if (L < 2 and p['part']) else 'hull'
        c = p['ob'].copy(); c.data = p['ob'].data.copy(); rs.COL.objects.link(c); c.data.materials.clear(); c.data.materials.append(D if p['deck'] else A[p['set']])
        if 'rid' in c.data.color_attributes: c.data.color_attributes.remove(c.data.color_attributes['rid'])
        for kk in ('hd',):
            if kk in c: del c[kk]
        if damaged and p['name'].startswith('foremast'): M.break_mast(c)
        groups.setdefault(part, []).append(c)
    objs = {}
    for name, obs in groups.items():
        o = rs.join(name, obs) if len(obs) > 1 else obs[0]
        o.name = name; o.data.name = name; objs[name] = o
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-4); bm.to_mesh(o.data); bm.free()
        if damaged and name == 'hull': dent(o, M.hit, M.hit_r, M.hit_d)
        if name in M.pivots: rs.pivot(o, *M.pivots[name])
        select([o]); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38))
    return objs

def decimate(objs, target):
    total = sum(tris(o) for o in objs.values()); mods = [(o, o.modifiers.new('lod', 'DECIMATE')) for o in objs.values() if tris(o) > 40]
    r = target/total
    for _ in range(8):
        for o, m in mods: m.ratio = max(.02, min(1, r)); m.use_collapse_triangulate = True
        got = sum(tris(o) for o in objs.values())
        if abs(got-target) < target*.08: break
        r *= target/max(got, 1)
    return sum(tris(o) for o in objs.values())

def extras(M, objs, slug, L):
    hid = hidden_material(); out = list(objs.values())
    if L < 2 or True:
        cb = [cube('collision', (c[0], c[1], c[2]), s) for c, s in M.colls]; co = rs.join('collision', cb) if len(cb) > 1 else cb[0]
        co.name = 'collision'; co.data.name = 'collision'; co.data.materials.clear(); co.data.materials.append(hid); out.append(co)
    if L == 0 and M.walks:
        bm = bmesh.new()
        for poly in M.walks:
            vs = [bm.verts.new(p) for p in poly]
            try: bm.faces.new(vs)
            except ValueError: pass
        bmesh.ops.triangulate(bm, faces=bm.faces[:]); ob, me = new('walk'); bm.to_mesh(me); bm.free(); ob.name = 'walk'; me.materials.append(hid); out.append(ob)
    if L == 0:
        for nm, at in getattr(M, 'eyes', {}).items():
            e = bpy.data.objects.new(nm, None); rs.COL.objects.link(e); e.location = at; out.append(e)
        for i, (foot, top) in enumerate(M.ladders):
            e = bpy.data.objects.new('ladder_%d' % (i+1), None); rs.COL.objects.link(e); e.location = foot; e['top'] = [top[0], top[2], -top[1]]; out.append(e)   # in glTF's axes
    root = bpy.data.objects.new(slug, None); rs.COL.objects.link(root)
    for o in out: o.parent = root
    return root, out

def fix_glb(path):
    """the collision and walk shapes are never drawn: their material is cut away completely (alpha 0, mask)"""
    b = bytearray(open(path, 'rb').read()); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20+n].decode())
    for m in j.get('materials', []):
        if m.get('name') == 'collision':
            m.clear(); m.update({'name': 'collision', 'alphaMode': 'MASK', 'alphaCutoff': 1.0, 'pbrMetallicRoughness': {'baseColorFactor': [0, 0, 0, 0], 'metallicFactor': 0}})
    for im in j.get('images', []): assert 'uri' not in im, 'a picture outside the file'
    js = json.dumps(j, separators=(',', ':')).encode(); js += b' '*((4 - len(js) % 4) % 4)
    rest = b[20+n:]; out = b[:12] + struct.pack('<I', len(js)) + b'JSON' + js + rest; out[8:12] = struct.pack('<I', len(out))
    open(path, 'wb').write(out)

def export(root, objs, path):
    select(objs + [root], root)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_materials='EXPORT',
                              export_cameras=False, export_lights=False, export_animations=False, export_image_format='AUTO', export_extras=True,
                              export_attributes=False)
    fix_glb(path)

def clear(objs):
    for o in objs:
        me = o.data if o.type == 'MESH' else None; bpy.data.objects.remove(o, do_unlink=True)
        if me and me.users == 0: bpy.data.meshes.remove(me)

def check(M, objs):
    hv = [objs['hull'].matrix_world @ v.co for v in objs['hull'].data.vertices]
    length = max(p.y for p in hv) - min(p.y for p in hv); beam = max(p.x for p in hv) - min(p.x for p in hv); draft = -min(p.z for p in hv)
    n = sum(tris(o) for o in objs.values()); lo, hi, ceil = M.S['tris']
    print(f"  length {length:.2f} m (published {M.S['length']}), beam {beam:.2f} m ({M.S['beam']}), draught {draft:.2f} m ({M.S['draft']}), triangles {n} (target {lo}-{hi}, ceiling {ceil})")
    ok = abs(length - M.S['length']) < .015*M.S['length'] and abs(beam - M.S['beam']) < .03*M.S['beam'] and abs(draft - M.S['draft']) < .06*M.S['draft'] and n <= ceil
    return ok, n, (length, beam, draft)

def folder_out():
    return os.environ.get('RABBLINGS_EXPORT') or os.path.join(os.path.dirname(HERE), 'deep', 'models')

def run(key):
    S, fn = SHIPS[key]; slug = S['slug']; t0 = time.time(); print('Building', S['name'])
    for o in [o for o in bpy.data.objects if o.get('hd')]: bpy.data.objects.remove(o, do_unlink=True)
    rs.COL = bpy.data.collections.get('hd_' + slug) or bpy.data.collections.new('hd_' + slug)
    if rs.COL.name not in bpy.context.scene.collection.children: bpy.context.scene.collection.children.link(rs.COL)
    M = Model(S); M.painter = globals()['painter_' + key]; M.hit = (S['beam']/2, S['length']*.12, -.6); M.hit_r = max(3.0, S['draft']*.75); M.hit_d = 1.1
    M.break_mast = lambda o: None
    fn(M); print('  %d pieces' % len(M.pieces))
    for i, p in enumerate(M.pieces): p['ob'].name = 'pc%04d_%s' % (i, p['name'])   # out of the way of the exported parts' names
    layout(M); maps = bake_maps(M); sets = pictures(M, maps); out = folder_out(); os.makedirs(out, exist_ok=True); rep = {'name': S['name'], 'level': S['level'], 'density_px_per_m': M.density}
    objs = level(M, 0, sets[0]); ok, n0, dims = check(M, objs); rep['dims'] = dims
    if not ok: print('  NOT OK: not exported'); return None
    root, allo = extras(M, objs, slug, 0); export(root, allo, os.path.join(out, slug + '.glb')); rep['lod0'] = n0; clear(allo + [root])
    objs = level(M, 1, sets[1]); n1 = decimate(objs, int(n0*S['lod1'])); root, allo = extras(M, objs, slug, 1); export(root, allo, os.path.join(out, slug + '_lod1.glb')); rep['lod1'] = n1; clear(allo + [root])
    objs = level(M, 2, sets[2]); n2 = decimate(objs, S['lod2']); root, allo = extras(M, objs, slug, 2); export(root, allo, os.path.join(out, slug + '_lod2.glb')); rep['lod2'] = n2; clear(allo + [root])
    objs = level(M, 0, sets['damaged'], damaged=True); nd = sum(tris(o) for o in objs.values()); root, allo = extras(M, objs, slug + '_damaged', 0)
    export(root, allo, os.path.join(out, slug + '_damaged.glb')); rep['damaged'] = nd; clear(allo + [root])
    rep['files_mb'] = {f: round(os.path.getsize(os.path.join(out, slug + f + '.glb'))/1e6, 2) for f in ('', '_lod1', '_lod2', '_damaged')}
    rep['pictures'] = {'unique sets': M.nsets, 'size': SZ, 'deck tile': TILE, 'lod1': SZ//2, 'lod2': SZ//4}; rep['seconds'] = round(time.time()-t0)
    print('  triangles: LOD0 %d, lod1 %d, lod2 %d, damaged %d; files %s MB; %d s' % (n0, n1, n2, nd, rep['files_mb'], rep['seconds']))
    with open(os.path.join(CACHE, slug + '-report.json'), 'w') as f: json.dump(rep, f, indent=1)
    np.save(os.path.join(CACHE, slug + '-preview.npy'), M.preview[::4, ::4])
    return rep

if __name__ == '__main__':
    want = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    for w in (want or list(SHIPS)): run(w)
