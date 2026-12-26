"""Rabblings Engine: a ship builder for Blender (5.x). Our own code, our own designs to published sizes.

Builds a game-ready ship from a block of numbers (a SPEC), paints it, checks it and exports it for the Rabblings engine:
  <slug>.glb          a few thousand triangles, the moving parts as separate named objects
  <slug>_lod1.glb     the same ship and part names at about a third of the triangles, for far away
  <slug>_damaged.glb  the same ship holed at the waterline, scorched, its mast broken (sinking is the game tilting and
                      lowering the intact model; only the damaged look needs a mesh of its own)
  <slug>.jpg          its paint (1024 x 1024; also packed inside each .glb as a JPEG)

From a terminal, one ship a process:  python3 tools/rabblings_ship.py -- viic     (or blender -b -P tools/rabblings_ship.py -- viic)
  names: viic ixc freighter tanker corvette destroyer trawler; none builds them all
The files go to the folder in RABBLINGS_EXPORT if set, else deep/models beside this tools folder.
It only removes objects it made itself, so it is safe to run in a file with other work in it.

The engine's rules, kept here as in tools/rabblings_plane.py:
  - metres; in Blender the bow points along +Y, starboard along +X, up along +Z (exported Y-up, so in the game the bow
    faces -Z and up is +Y)
  - the root sits on the waterline amidships: the ship floats right on the sea (sea/ocean.js) with no offset
  - each moving part is its own child object, its origin on its pivot, and it turns about its own X axis:
      prop, prop_l, prop_r     spin about X, which points forward
      rudder                   hinge line along X, which points up
      planes_bow, planes_stern a U-boat's dive planes: X across the boat
      gun_1, gun_2 ...         train about X, which points up (the barrel along the part's -Z ... its own Y forward)
      radar, rangefinder       turn about X, which points up
  - everything fixed is joined into one object, "hull", for fewer draw calls; one material, one picture, nothing two-sided
  - no Draco compression (the engine's loader does not read it)
What a SPEC holds:
  length, beam, draft, freeboard (deck above the waterline amidships), sheer (rise of the deck at the bow and stern, m),
  rake (how far the stem leans forward of the forefoot, m), stern ('cruiser' | 'transom' | 'sub'), fine (how far forward
  the bow starts to narrow, 0..1), flare (how far the bow's sides lean out above the water)
  houses   [(y, length, width, z base, height, taper)]   deckhouses, bridges, a forecastle or poop (z base 0 is the deck)
  funnels  [(y, radius, height, rake degrees, colour, band colour)]
  masts    [(y, height, yard)]; derricks [(y, length)]; hatches [(y, length, width)]
  guns     [(y, z, kind)]: kind '4in', '4.7in', 'pompom', 'flak', '88'; the first few train (gun_1 ...)
  racks    depth-charge rails aft [(y, length)]; throwers [(y, x)]; radar (y, z); rangefinder (y, z)
  sub      a U-boat: {'r': pressure hull radius, 'tower': (y, length, width, height), 'casing': deck height}
  paint    {'hull', 'upper', 'deck', 'boot', 'bottom', 'camo': 'western' | None, 'rust': 0..1, 'pennant': 'K 21'}
The sizes it is checked against are the published length and beam.
"""
import bpy, bmesh, math, os, random, sys
from mathutils import Vector, Matrix

# ------------------------------------------------------------------ the ships (published sizes; our own shapes and paint)
VIIC = {'slug': 'uboat-type-viic', 'name': 'Type VIIC U-boat', 'seed': 7, 'length': 67.1, 'beam': 6.2, 'draft': 4.74,
        'freeboard': 1.25, 'sheer': (1.6, .5), 'rake': 3.0, 'stern': 'sub', 'fine': .45,
        'sub': {'r': 2.35, 'saddle': 1.0, 'tower': (-1.2, 9.0, 2.6, 4.3), 'casing': 1.25, 'cutter': True},
        'guns': [(10.0, 1.25, '88'), (-4.6, 4.9, 'flak')], 'props': 2, 'planes': True,
        'paint': {'hull': (112, 118, 122), 'upper': (126, 132, 136), 'deck': (88, 86, 80), 'boot': (52, 54, 56), 'bottom': (70, 74, 76),
                  'rust': .25}}
IXC = {'slug': 'uboat-type-ixc', 'name': 'Type IXC U-boat', 'seed': 9, 'length': 76.76, 'beam': 6.76, 'draft': 4.7,
       'freeboard': 1.3, 'sheer': (1.8, .5), 'rake': 3.4, 'stern': 'sub', 'fine': .45,
       'sub': {'r': 2.2, 'saddle': 1.15, 'tower': (-1.5, 10.5, 2.8, 4.4), 'casing': 1.3, 'cutter': True, 'wide': True},
       'guns': [(11.5, 1.3, '105'), (-5.4, 5.0, 'flak')], 'props': 2, 'planes': True,
       'paint': {'hull': (104, 110, 114), 'upper': (120, 126, 130), 'deck': (84, 82, 76), 'boot': (48, 50, 52), 'bottom': (66, 70, 72),
                 'rust': .35}}
FREIGHTER = {'slug': 'ship-freighter', 'name': 'Freighter (tramp steamer, about 5,500 tons)', 'seed': 21, 'length': 128.0, 'beam': 17.4, 'draft': 7.6,
             'freeboard': 5.5, 'sheer': (3.2, 1.6), 'rake': 4.0, 'stern': 'cruiser', 'fine': .55, 'flare': .12,
             'houses': [(54.0, 18.0, 15.0, 0, 2.6, .8), (-55.0, 20.0, 16.5, 0, 2.4, 1), (2.0, 22.0, 13.0, 0, 3.0, 1), (4.0, 12.0, 11.0, 3.0, 2.6, 1),
                        (6.0, 4.0, 15.0, 5.6, 2.2, 1)],
             'funnels': [(-6.0, 2.4, 9.5, 8, 'funnel', 'black')], 'masts': [(31.0, 22.0, 5.0), (-31.0, 21.0, 5.0)],
             'derricks': [(31.0, 12.0), (-31.0, 12.0)], 'hatches': [(42.0, 9.0, 8.0), (20.0, 10.0, 8.0), (-20.0, 10.0, 8.0), (-42.0, 9.0, 8.0)],
             'guns': [(-62.0, 2.6, '4in')], 'props': 1,
             'paint': {'hull': (54, 56, 58), 'upper': (196, 188, 170), 'deck': (120, 96, 70), 'boot': (28, 28, 28), 'bottom': (120, 44, 34), 'rust': .8}}
TANKER = {'slug': 'ship-tanker', 'name': 'Tanker (about 8,200 tons)', 'seed': 23, 'length': 146.0, 'beam': 19.5, 'draft': 8.6,
          'freeboard': 3.6, 'sheer': (3.6, 1.4), 'rake': 4.5, 'stern': 'cruiser', 'fine': .6, 'flare': .1,
          'houses': [(62.0, 18.0, 15.0, 0, 2.4, .8), (14.0, 12.0, 14.0, 0, 3.0, 1), (15.0, 8.0, 12.0, 3.0, 2.6, 1), (16.0, 3.0, 17.0, 5.6, 2.0, 1),
                     (-57.0, 26.0, 17.5, 0, 3.0, 1), (-55.0, 16.0, 13.0, 3.0, 2.6, 1)],
          'funnels': [(-60.0, 2.2, 7.0, 6, 'funnel', 'black')], 'masts': [(48.0, 18.0, 4.0), (-38.0, 17.0, 4.0)],
          'catwalk': (11.0, -44.0), 'pipes': True, 'guns': [(-68.0, 3.0, '4in')], 'props': 1,
          'paint': {'hull': (78, 80, 84), 'upper': (190, 182, 162), 'deck': (92, 70, 58), 'boot': (28, 28, 28), 'bottom': (112, 40, 32), 'rust': 1.0}}
CORVETTE = {'slug': 'ship-corvette-flower', 'name': 'Flower-class corvette', 'seed': 31, 'length': 62.5, 'beam': 10.1, 'draft': 3.5,
            'freeboard': 4.0, 'sheer': (2.4, .6), 'rake': 3.0, 'stern': 'cruiser', 'fine': .3, 'flare': .18,
            'houses': [(17.0, 30.0, 9.6, 0, 2.3, .85), (12.0, 8.0, 5.0, 2.3, 2.4, .9), (13.0, 4.0, 7.5, 4.7, 1.2, 1), (-14.0, 8.0, 5.0, 0, 2.0, 1)],
            'funnels': [(1.5, 1.4, 5.0, 4, 'upper', 'black')], 'masts': [(7.5, 14.0, 3.0)],
            'guns': [(26.5, 2.5, '4in'), (-20.0, 2.0, 'pompom')], 'racks': [(-27.0, 8.0)], 'throwers': [(-21.0, 3.6)],
            'radar': (11.5, 6.2), 'props': 1,
            'paint': {'hull': (214, 218, 216), 'upper': (214, 218, 216), 'deck': (92, 96, 98), 'boot': (34, 34, 34), 'bottom': (110, 40, 34),
                      'camo': 'western', 'pennant': 'K 47'}}
DESTROYER = {'slug': 'ship-destroyer', 'name': 'Destroyer (a British fleet destroyer, about 1,350 tons)', 'seed': 33, 'length': 98.5, 'beam': 9.8, 'draft': 3.8,
             'freeboard': 4.2, 'sheer': (2.6, .3), 'rake': 3.0, 'stern': 'transom', 'fine': .3, 'flare': .15,
             'houses': [(31.0, 34.0, 9.0, 0, 2.2, .9), (24.0, 8.0, 5.5, 2.2, 3.0, .9), (25.0, 4.0, 8.0, 5.2, 1.2, 1), (-24.0, 8.0, 4.0, 0, 1.6, 1)],
             'funnels': [(12.0, 1.3, 5.6, 6, 'upper', 'black'), (-2.0, 1.3, 5.6, 6, 'upper', 'black')], 'masts': [(17.0, 15.0, 3.0)],
             'guns': [(38.0, 2.2, '4.7in'), (30.5, 3.4, '4.7in'), (-28.0, 1.0, '4.7in'), (-38.0, 0.6, '4.7in')], 'tubes': [(-9.0,), (-16.0,)],
             'racks': [(-45.0, 7.0)], 'throwers': [(-34.0, 3.3)], 'rangefinder': (26.0, 7.6), 'props': 2,
             'paint': {'hull': (200, 206, 206), 'upper': (200, 206, 206), 'deck': (88, 92, 94), 'boot': (34, 34, 34), 'bottom': (110, 40, 34),
                       'camo': 'western', 'pennant': 'H 63'}}
TRAWLER = {'slug': 'ship-trawler-armed', 'name': 'Armed trawler', 'seed': 41, 'length': 49.8, 'beam': 8.4, 'draft': 4.0,
           'freeboard': 2.6, 'sheer': (2.6, 1.0), 'rake': 2.2, 'stern': 'cruiser', 'fine': .45, 'flare': .15,
           'houses': [(15.0, 10.0, 7.0, 0, 1.4, .8), (-3.0, 9.0, 5.0, 0, 2.2, 1), (-1.5, 4.5, 5.4, 2.2, 2.0, 1), (-16.0, 6.0, 5.0, 0, 1.8, 1)],
           'funnels': [(-8.5, 1.1, 4.4, 8, 'upper', 'black')], 'masts': [(9.0, 11.0, 2.0), (-20.0, 7.0, 0)],
           'guns': [(19.5, 1.9, '4in')], 'racks': [(-22.5, 3.0)], 'props': 1,
           'paint': {'hull': (64, 70, 74), 'upper': (150, 156, 158), 'deck': (96, 90, 82), 'boot': (30, 30, 30), 'bottom': (100, 40, 32), 'rust': .6,
                     'pennant': 'FY 54'}}
SHIPS = {'viic': VIIC, 'ixc': IXC, 'freighter': FREIGHTER, 'tanker': TANKER, 'corvette': CORVETTE, 'destroyer': DESTROYER, 'trawler': TRAWLER}

# ------------------------------------------------------------------ geometry (as the plane builder's)
COL = None
def loft(name, loops, caps=True):
    """a closed solid through rings of points, all rings the same length"""
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    rings = [[bm.verts.new(Vector(p)) for p in loop] for loop in loops]
    n = len(rings[0])
    for i in range(len(rings)-1):
        for j in range(n):
            q = (rings[i][j], rings[i][(j+1) % n], rings[i+1][(j+1) % n], rings[i+1][j])
            if len({v.co.to_tuple(4) for v in q}) >= 3:
                try: bm.faces.new(q)
                except ValueError: pass
    if caps:
        for r in (rings[0], rings[-1]):
            if len({v.co.to_tuple(4) for v in r}) >= 3:
                try: bm.faces.new(r)
                except ValueError: pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); COL.objects.link(ob); return ob

def cylinder(name, p0, p1, r, seg=12, r1=None):
    p0, p1 = Vector(p0), Vector(p1); ax = (p1-p0).normalized()
    u = ax.cross(Vector((0, 0, 1)) if abs(ax.z) < .9 else Vector((1, 0, 0))).normalized(); v = ax.cross(u)
    rr = r1 if r1 is not None else r
    return loft(name, [[p0 + (u*math.cos(a) + v*math.sin(a))*r for a in (2*math.pi*k/seg for k in range(seg))],
                       [p1 + (u*math.cos(a) + v*math.sin(a))*rr for a in (2*math.pi*k/seg for k in range(seg))]])

def box(name, c, size, taper=1.0, top=1.0):
    """a block centred at c (x, y, z bottom), size (w, l, h); taper narrows its ends, top narrows its roof"""
    (x, y, z), (w, l, h) = c, size
    ring = lambda yy, k: [(x-w/2*k, yy, z), (x+w/2*k, yy, z), (x+w/2*k*top, yy, z+h), (x-w/2*k*top, yy, z+h)]
    return loft(name, [ring(y+l/2, taper), ring(y+l*.3, 1), ring(y-l*.3, 1), ring(y-l/2, taper)])

def pivot(ob, origin, xaxis, zhint=(0, 0, 1)):
    """put the object's origin on its pivot, its X axis along the axis it turns about"""
    X = Vector(xaxis).normalized(); Z = Vector(zhint); Z = Z - X*Z.dot(X)
    if Z.length < 1e-4: Z = Vector((0, 1, 0)) - X*X.y
    Z.normalize(); Y = Z.cross(X)
    M = Matrix(((X.x, Y.x, Z.x, origin[0]), (X.y, Y.y, Z.y, origin[1]), (X.z, Y.z, Z.z, origin[2]), (0, 0, 0, 1)))
    ob.data.transform(M.inverted() @ ob.matrix_world); ob.matrix_world = M

def join(name, obs):
    obs = [o for o in obs if o]
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); obs[0].name = name; obs[0].data.name = name
    return obs[0]

# ------------------------------------------------------------------ the hull, lofted from section stations
def deck_z(S, u):
    """the deck's height over the waterline at u (-1 stern .. 1 bow): the sheer line"""
    bow, stern = S['sheer']; F = S['freeboard']
    return F + bow*max(0, u)**2.2 + stern*max(0, -u)**2.4

def hull_rings(S, damage=None):
    L, B, D = S['length'], S['beam']/2, S['draft']; fine = S.get('fine', .5); rake = S.get('rake', 3.0); st = S['stern']; fl = S.get('flare', .1)
    def wl(u):                                                   # the half-breadth at the waterline
        if u > fine: return max(.02, ((1-u)/(1-fine))**.85)
        if st == 'transom' and u < -.6: return .78 + .22*((u+1)/.4)
        if u < -.65: return max(.04, math.sqrt(max(0, 1-((-.65-u)/.35)**2))*.9 + .1*(u+1)/.35)
        return 1.0
    def keel(u):
        if u > .82: return -D*max(.12, (1-u)/.18)
        if u < -.86: return -D*max(.25 if st != 'transom' else .45, 1-(-.86-u)/.14*.75)
        return -D
    rings = []; N = 44
    for i in range(N+1):
        u = 1 - 2*i/N; y = u*L/2; f = wl(u); dz = deck_z(S, u); k = keel(u)
        flare = 1 + fl*max(0, (u-.2)/.8)
        hb = B*max(.03, f*flare if u > 0 else max(f, .55 if st == 'cruiser' else .8 if st == 'transom' else f))   # the deck's edge: flared forward, the counter aft
        hw = B*f
        side = [(hb, dz), (B*max(.03, f*(1+fl*.5*max(0, (u-.2)/.8))), dz*.5), (hw, 0.0), (hw*.99, -.3*D), (hw*.96, k*.6), (hw*.88, k*.82), (hw*.66, k*.96), (hw*.3, k), (0.0, k)]
        pts = []
        for x, z in side:                                        # the stem leans forward above the water, the cruiser stern aft
            q = (dz - z)/(dz - k + 1e-6)
            yy = y - (rake*(1-u)/.18*0 + rake)*q*max(0, (u-.82)/.18) + (L*.035)*q*max(0, (-.82-u)/.18)*(1 if st == 'cruiser' else 0)
            pts.append((x, yy, z))
        ring = pts + [(-x, yy, z) for (x, yy, z) in reversed(pts[:-1])]
        if damage:                                               # holed and stove in about the hit, at the waterline on the starboard side
            hy, hr = damage
            ring = [(x - (min(1.2, (1-math.hypot(yy-hy, (z+.6)*1.6)/hr))*1.6 if x > 0 and math.hypot(yy-hy, (z+.6)*1.6) < hr else 0), yy, z) for x, yy, z in ring]
        rings.append(ring)
    return rings

def sub_hull(S, damage=None):
    """a U-boat: a round hull with the saddle tanks bulging its sides, a flat-topped casing, the tower"""
    L, R, D = S['length'], S['sub']['r'], S['draft']; sad = S['sub']['saddle']; yc = -D + R*1.05
    rings = []; N, M = 40, 18
    for i in range(N+1):
        u = 1 - 2*i/N; y = u*L/2
        f = (max(0, 1-(u/1.0)**3.2))**.5 if u > 0 else (max(0, 1-(-u)**2.4))**.55
        f = max(f, .03); ring = []
        for j in range(M):
            a = -math.pi/2 + 2*math.pi*j/M
            ca, sa = math.cos(a), math.sin(a)
            bulge = 1 + (sad*.3)*ca*ca*max(0, 1-abs(u)*1.7)*(1 if sa < .45 else .4)
            x = ca*S['beam']/2/(1+sad*.3)*f*bulge; z = yc + sa*R*f*1.02 + (max(0, u-.8)*2.2)
            if damage and x > 0:
                hy, hr = damage; d = math.hypot(y-hy, z)
                if d < hr: x -= (1-d/hr)*.9
            ring.append((x, y, z))
        rings.append(ring)
    return rings, yc

# ------------------------------------------------------------------ paint: one 1024 picture, laid out as
#   v 0.00-0.08  plain swatches              v 0.10-0.40  the decks seen from above
#   v 0.42-0.70  the starboard side           v 0.72-1.00  the port side (turned so that writing reads forward)
SZ = 1024
SWATCH_KEYS = ['black', 'dark', 'metal', 'funnel', 'mast', 'gun', 'glass', 'red', 'white', 'wood', 'rust', 'upper', 'hull', 'deck', 'brass', 'scorch']
def swatch(k): i = SWATCH_KEYS.index(k); return (.03 + .0625*i, .04)
def frame(S):
    L = S['length']; return {'y0': -L/2 - 2, 'y1': L/2 + 2, 'x': S['beam']/2*1.25 + .5, 'z0': -S['draft'] - 1.0, 'z1': S.get('top', 26.0)}

def uv_of(S, F, p, n, centre_x):
    if n.z > .6:
        return ((p.y-F['y0'])/(F['y1']-F['y0']), .10 + .30*(p.x+F['x'])/(2*F['x']))
    v = (p.z-F['z0'])/(F['z1']-F['z0'])
    if centre_x >= 0: return ((p.y-F['y0'])/(F['y1']-F['y0']), .42 + .28*v)
    return ((F['y1']-p.y)/(F['y1']-F['y0']), .72 + .28*v)

def unwrap(S, F, ob, mode='auto'):
    me = ob.data; uvl = me.uv_layers.new(name='UVMap') if not me.uv_layers else me.uv_layers[0]
    mw = ob.matrix_world; nm = mw.to_3x3().inverted().transposed()
    for f in me.polygons:
        n = (nm @ f.normal).normalized(); c = mw @ f.center
        for li in f.loop_indices:
            p = mw @ me.vertices[me.loops[li].vertex_index].co
            uvl.data[li].uv = swatch(mode) if mode != 'auto' else uv_of(S, F, p, n, c.x if abs(n.x) > .05 else c.x + n.x)

FONT = {'K': ['10001', '10010', '10100', '11000', '10100', '10010', '10001'], 'H': ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
        'F': ['11111', '10000', '10000', '11110', '10000', '10000', '10000'], 'Y': ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
        '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'], '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
        '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'], '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
        '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'], '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
        '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'], '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
        '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'], '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'], ' ': ['00000']*7}

def paint(S, F, damage=None):
    import numpy as np
    P = S['paint']; rng = np.random.default_rng(S['seed']); c = lambda k: np.array(P.get(k, (128, 128, 128)), np.float32)/255
    img = np.zeros((SZ, SZ, 3), np.float32)
    def noise(h, w, cells, seed):
        r = np.random.default_rng(seed); g = r.random((cells+1, cells+1)).astype(np.float32)
        ys = np.linspace(0, cells, h, endpoint=False); xs = np.linspace(0, cells, w, endpoint=False)
        y0 = ys.astype(int); x0 = xs.astype(int); fy = (ys-y0)[:, None]; fx = (xs-x0)[None, :]
        fy = fy*fy*(3-2*fy); fx = fx*fx*(3-2*fx)
        a = g[y0][:, x0]; b = g[y0][:, x0+1]; cc = g[y0+1][:, x0]; d = g[y0+1][:, x0+1]
        return (a*(1-fx)+b*fx)*(1-fy) + (cc*(1-fx)+d*fx)*fy
    # the swatches
    sw = {'black': (22, 22, 22), 'dark': (46, 48, 50), 'metal': (96, 100, 104), 'funnel': P.get('funnel', (150, 110, 52)), 'mast': P.get('mast', (150, 138, 112)),
          'gun': (78, 84, 88), 'glass': (40, 56, 64), 'red': (150, 40, 32), 'white': (226, 226, 220), 'wood': (126, 100, 72), 'rust': (122, 70, 40),
          'upper': P['upper'], 'hull': P['hull'], 'deck': P['deck'], 'brass': (170, 140, 70), 'scorch': (26, 22, 20)}
    if S.get('sub'): sw['mast'] = P['upper']
    for k in SWATCH_KEYS:
        u, v = swatch(k); img[0:int(.08*SZ), int((u-.03)*SZ):int((u+.03)*SZ)] = np.array(sw[k], np.float32)/255
    # the decks from above
    t0, t1 = int(.10*SZ), int(.40*SZ); h = t1-t0
    deck = np.ones((h, SZ, 3), np.float32)*c('deck')
    planks = (np.sin(np.linspace(0, 120*math.pi, h))[:, None]*.04 + noise(h, SZ, 40, S['seed'])*.08 - .04)
    deck *= (1 + planks)[..., None]
    img[t0:t1] = deck
    # the sides: below the water, the boot-top, the hull, and above the deck the upperworks' colour
    L = S['length']
    for side, (s0, s1) in (('s', (.42, .70)), ('p', (.72, 1.0))):
        r0, r1 = int(s0*SZ), int(s1*SZ); hh = r1-r0
        zs = F['z0'] + (np.arange(hh)+.5)/hh*(F['z1']-F['z0'])
        us = (np.arange(SZ)+.5)/SZ; ys = F['y0'] + us*(F['y1']-F['y0']) if side == 's' else F['y1'] - us*(F['y1']-F['y0'])
        Z = zs[:, None]*np.ones((1, SZ)); Y = np.ones((hh, 1))*ys[None, :]
        U = np.clip(Y/(L/2), -1, 1); DZ = S['freeboard'] + S['sheer'][0]*np.clip(U, 0, 1)**2.2 + S['sheer'][1]*np.clip(-U, 0, 1)**2.4
        if S.get('sub'): DZ = np.full_like(Z, S['sub']['casing'] + .2)
        else:
            DZ = DZ + S.get('bulwark', 1.1)
            for (hy, hl, hw_, hz, hh_, tp) in S.get('houses', []):   # a forecastle or poop at the ends is the hull carried up
                if hz == 0 and abs(hy) > .28*L: DZ = np.where(np.abs(Y-hy) < hl/2, DZ + hh_, DZ)
        blk = np.empty((hh, SZ, 3), np.float32)
        blk[:] = c('hull'); up = Z > DZ + .15; blk[up] = c('upper')
        boot = (Z < .55) & (Z > -.25); blk[boot] = c('boot'); blk[Z <= -.25] = c('bottom')
        if P.get('camo') == 'western':                           # Western Approaches: white, with pale blue and pale green panels
            n1 = noise(hh, SZ, 6, S['seed']+5); bands = ((np.floor((Y + Z*.8)/9) % 3) == 0) & (n1 > .35) & (Z > .55)
            blk[bands] = np.array((128, 170, 186), np.float32)/255
            pan = ((np.floor((Y - Z*.6)/13) % 4) == 1) & (Z > .55); blk[pan] = np.array((150, 196, 176), np.float32)/255
        if P.get('rust'):                                         # streaks running down from the deck edge and the scuppers
            st = noise(1, SZ, 90, S['seed']+7)[0]; ok = (Z < DZ) & (Z > .55)
            streak = (st[None, :] > .72) & ok & (rng.random((hh, SZ)) > .2)
            blk[streak] = blk[streak]*(1-.5*P['rust']) + np.array((120, 62, 34), np.float32)/255*.5*P['rust']
        if P.get('pennant'):                                      # the pennant number on the bow, our own made-up number
            txt = P['pennant']; cell = max(2, int(hh/(F['z1']-F['z0'])*S['freeboard']*.09)); wtxt = len(txt)*6*cell
            ybow = L/2*.72; ucol = int(((ybow-F['y0'])/(F['y1']-F['y0']) if side == 's' else (F['y1']-ybow)/(F['y1']-F['y0']))*SZ) - wtxt//2
            zrow = int((S['freeboard']*.45-F['z0'])/(F['z1']-F['z0'])*hh)
            for i, ch in enumerate(txt):
                g = FONT.get(ch, FONT[' '])
                for ry, row in enumerate(g):
                    for rx, bit in enumerate(row):
                        if bit == '1':
                            yy = zrow + (6-ry)*cell; xx = ucol + i*6*cell + rx*cell
                            blk[yy:yy+cell, max(0, xx):xx+cell] = np.array((20, 22, 26), np.float32)/255
        if damage:                                                # scorched about the hole, the hole itself black
            hy, hr = damage; d = np.hypot(Y-hy, (Z+.6)*1.6)
            sc = (d < hr*2.6)*(noise(hh, SZ, 18, S['seed']+11) > .35 + .4*np.clip(d/(hr*2.6), 0, 1))
            blk[sc] = blk[sc]*.25 + np.array((26, 22, 20), np.float32)/255*.75
            if side == 's': blk[d < hr*.75] = np.array((6, 5, 5), np.float32)/255
        img[r0:r1] = blk
    if damage:                                                    # the deck scorched too
        hy, hr = damage; ys = F['y0'] + (np.arange(SZ)+.5)/SZ*(F['y1']-F['y0']); m = np.abs(ys-hy) < hr*2
        sc = noise(h, SZ, 20, S['seed']+13) > .45; sc &= m[None, :]
        img[t0:t1][sc] = img[t0:t1][sc]*.3 + .7*np.array((28, 24, 22), np.float32)/255
    img *= (1 + .05*(noise(SZ, SZ, 64, S['seed']+3)-.5))[..., None]
    img *= (1 + .025*rng.standard_normal((SZ, SZ)).astype(np.float32))[..., None]
    img = np.clip(img, 0, 1)
    name = S['slug']+('-damaged' if damage else '')+'-paint'
    im = bpy.data.images.get(name) or bpy.data.images.new(name, SZ, SZ)
    im.pixels.foreach_set(np.concatenate([img, np.ones((SZ, SZ, 1), np.float32)], axis=2).ravel()); im.update()
    return im

def material(S, im):
    m = bpy.data.materials.get(im.name) or bpy.data.materials.new(im.name)
    nt = m.node_tree; bs = nt.nodes.get('Principled BSDF')
    tx = nt.nodes.get('paint') or nt.nodes.new('ShaderNodeTexImage'); tx.name = 'paint'; tx.image = im
    nt.links.new(tx.outputs['Color'], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = .7; bs.inputs['Metallic'].default_value = 0
    m.use_backface_culling = True; return m

# ------------------------------------------------------------------ the build
def build(S, damaged=False):
    global COL
    random.seed(S['seed']); slug = S['slug'] + ('_damaged' if damaged else '')
    for o in [o for o in bpy.data.objects if o.get('rabblings_slug') == slug]: bpy.data.objects.remove(o, do_unlink=True)
    COL = bpy.data.collections.get(slug) or bpy.data.collections.new(slug)
    if COL.name not in bpy.context.scene.collection.children: bpy.context.scene.collection.children.link(COL)
    L, B = S['length'], S['beam']; F = frame(S); fixed = []; parts = {}
    hit = (L*.12, max(3.0, S['draft']*.8)) if damaged else None
    plain = lambda ob, k: (unwrap(S, F, ob, k), ob)[1]
    if S.get('sub'):
        rings, yc = sub_hull(S, hit); hull = loft('hull', rings); unwrap(S, F, hull); fixed.append(hull)
        U = S['sub']; cz = U['casing']
        cas = []                                                  # the casing: a narrow flat deck along the top, sloping to the bow and stern
        for i in range(25):
            u = .96 - 1.9*i/24; f = max(.12, 1-abs(u)**2.6); w = (1.9 if U.get('wide') else 1.6)*f
            zt = cz + max(0, u-.6)*1.2 - max(0, -.75-u)*1.6; zb = yc + U['r']*.6
            cas.append([(w*1.2, u*L/2, zb), (w, u*L/2, zt), (-w, u*L/2, zt), (-w*1.2, u*L/2, zb)])
        c = loft('casing', cas); unwrap(S, F, c); fixed.append(c)
        ty, tl, tw, th = U['tower']                               # the tower, the bridge's coaming on it, the periscope standards
        tower = []
        for k, (yy, s) in enumerate([(ty+tl/2+.8, .25), (ty+tl/2, .8), (ty+tl*.15, 1), (ty-tl*.3, 1), (ty-tl/2, .7), (ty-tl/2-.6, .3)]):
            hw = tw/2*s; tower.append([(hw*1.1, yy, cz), (hw, yy, cz+th), (-hw, yy, cz+th), (-hw*1.1, yy, cz)])
        t = loft('tower', tower); unwrap(S, F, t); fixed.append(t)
        fixed.append(plain(box('bridgefloor', (0, ty-.3, cz+th-.05), (tw*.8, tl*.62, .08)), 'dark'))
        for yy, r, hgt in ((ty+.6, .2, 3.2), (ty-1.0, .15, 3.8)): fixed.append(plain(cylinder('scope', (0, yy, cz+th), (0, yy, cz+th+hgt), r, 6), 'dark'))
        fixed.append(plain(box('uzo', (0, ty+tl*.35, cz+th), (.3, .3, .55)), 'dark'))
        fixed.append(plain(box('wintergarten', (0, ty-tl/2-1.2, cz+th*.55), (tw*.75, 2.6, .25)), 'metal'))
        if U.get('cutter'): fixed.append(plain(box('cutter', (0, L/2-3.0, cz+.1), (.1, 3.2, 1.3), 1, .3), 'dark'))
        fixed.append(plain(cylinder('wire', (0, ty+tl/2-.5, cz+th+1.0), (0, L/2-2.0, cz+1.4), .035, 4), 'black'))   # the jumping wires, bridge to bow and to stern
        fixed.append(plain(cylinder('wire', (0, ty-tl/2+.5, cz+th+1.0), (0, -L/2+3.0, cz+1.0), .035, 4), 'black'))
        # the stern: rudder and the screws; the dive planes, bow and stern
        rud = box('rudder', (0, -L/2+1.0, yc-1.6), (.22, 2.0, 2.8)); unwrap(S, F, rud, 'dark'); pivot(rud, (0, -L/2+1.6, yc), (0, 0, 1), (0, 1, 0)); parts['rudder'] = rud
        for nm_, yy in (('planes_stern', -L/2+2.2), ('planes_bow', L/2-9.0)):
            pl = join(nm_, [box(nm_, (sd*(U['r']*1.1+1.2), yy, yc-.5), (2.4, 1.6, .16)) for sd in (-1, 1)]); unwrap(S, F, pl, 'dark')
            pivot(pl, (0, yy, yc-.42), (1, 0, 0)); parts[nm_] = pl
        for nm_, sd in (('prop_l', -1), ('prop_r', 1)):
            blades = [box(nm_, (sd*1.05, -L/2+.6, yc-.7), (.18, .18, 1.0)) for _ in range(1)]
            pr = join(nm_, [cylinder(nm_, (sd*1.05, -L/2+.9, yc-.7), (sd*1.05, -L/2+.4, yc-.7), .22, 8)] +
                      [cylinder(nm_, (sd*1.05, -L/2+.65, yc-.7), (sd*1.05+math.sin(a)*.95, -L/2+.65, yc-.7+math.cos(a)*.95), .13, 5, .2) for a in (0, 2.09, 4.19)])
            for b in blades: bpy.data.objects.remove(b, do_unlink=True)
            unwrap(S, F, pr, 'brass'); pivot(pr, (sd*1.05, -L/2+.65, yc-.7), (0, 1, 0)); parts[nm_] = pr
        deckz = lambda y: cz
    else:
        rings = hull_rings(S, hit); hull = loft('hull', rings); unwrap(S, F, hull); fixed.append(hull)
        bh = S.get('bulwark', 1.1)
        for sd in (1, -1):                                        # the bulwarks along the deck's edge, bow to stern
            wall = []
            for r in rings[1:-1]:
                x, y, z = r[0]; x = abs(x)*sd; t = .18*sd
                wall.append([(x, y, z-.05), (x, y, z+bh), (x-t, y, z+bh), (x-t, y, z-.05)])
            w_ = loft('bulwark', wall); unwrap(S, F, w_); fixed.append(w_)
        deckz = lambda y: deck_z(S, max(-1, min(1, y/(L/2))))
        for i, (y, l, w, zb, hgt, tp) in enumerate(S.get('houses', [])):
            o = box('house', (0, y, deckz(y)+zb-.05), (w, l, hgt+.05), tp, .97); unwrap(S, F, o); fixed.append(o)
            if hgt > 1.8 and zb > 0: fixed.append(plain(box('windows', (0, y + l/2 - .02, deckz(y)+zb+hgt*.55), (w*.85, .06, hgt*.25)), 'glass'))
        for (y, l, w) in S.get('hatches', []):
            fixed.append(plain(box('hatch', (0, y, deckz(y)-.05), (w, l, 1.15)), 'wood'))
        for (y, r, hgt, rk, col, band) in S.get('funnels', []):
            z0 = deckz(y) + (2.5 if hgt > 7 else 1.5); dy = -math.tan(math.radians(rk))*hgt
            fixed.append(plain(cylinder('funnel', (0, y, z0-2), (0, y+dy*.85, z0+hgt*.85), r, 14, r*.96), col))
            fixed.append(plain(cylinder('funnel', (0, y+dy*.85, z0+hgt*.85), (0, y+dy, z0+hgt), r*.96, 14, r*.95), band))
        for (y, hgt, yard) in S.get('masts', []):
            z0 = deckz(y)
            if damaged and y == S['masts'][0][0]:                # the foremast broken: its top half hangs over the side
                fixed.append(plain(cylinder('mast', (0, y, z0), (0, y, z0+hgt*.45), .3, 6, .25), 'mast'))
                fixed.append(plain(cylinder('mast', (0, y, z0+hgt*.45), (B*.55, y-2, z0+hgt*.45-hgt*.4), .22, 6, .15), 'mast'))
                continue
            fixed.append(plain(cylinder('mast', (0, y, z0), (0, y, z0+hgt), .32, 6, .14), 'mast'))
            if yard: fixed.append(plain(box('yard', (0, y, z0+hgt*.78), (yard*2, .2, .2)), 'mast'))
        for (y, l) in S.get('derricks', []):
            z0 = deckz(y)
            for sd in (-1, 1): fixed.append(plain(cylinder('derrick', (sd*.6, y, z0+3), (sd*1.8, y + (l if y > 0 else -l)*.92, z0+1.6+l*.25), .16, 5, .1), 'mast'))
            fixed.append(plain(box('winch', (0, y + (2.2 if y > 0 else -2.2), z0), (3, 1.4, 1)), 'dark'))
        if S.get('catwalk'):
            a, b = S['catwalk']; fixed.append(plain(box('catwalk', (0, (a+b)/2, deckz(0)+2.2), (1.3, a-b, .3)), 'metal'))
            for y in range(int(b), int(a), 9): fixed.append(plain(cylinder('stanchion', (0, y, deckz(y)), (0, y, deckz(y)+2.2), .12, 4), 'metal'))
        if S.get('pipes'):
            for sd in (-2.2, -1.2, 1.2, 2.2): fixed.append(plain(cylinder('pipe', (sd, -44, deckz(0)+.35), (sd, 52, deckz(0)+.35), .18, 5), 'rust'))
            for y in range(-40, 50, 11): fixed.append(plain(box('tanklid', (0, y, deckz(y)), (B*1.1, 1.6, .35)), 'rust'))
        for (y, l) in S.get('racks', []):
            for sd in (-1, 1): fixed.append(plain(box('rack', (sd*B*.32, y, deckz(y)), (.9, l, .9), 1, .9), 'black'))
        for (y, x) in S.get('throwers', []):
            for sd in (-1, 1): fixed.append(plain(cylinder('thrower', (sd*x, y, deckz(y)), (sd*(x+.4), y, deckz(y)+1.1), .25, 6), 'black'))
        for (y,) in S.get('tubes', []):
            fixed.append(plain(cylinder('tubes', (-1.8, y, deckz(y)+1.0), (1.8, y, deckz(y)+1.0), .45, 8), 'gun'))
            fixed.append(plain(box('tubemount', (0, y, deckz(y)), (1.4, 1.4, .9)), 'gun'))
        if S.get('radar'):                                        # a radar lantern (Type 271 style), turning
            y, z = S['radar']; r = cylinder('radar', (0, y, deckz(y)+z), (0, y, deckz(y)+z+1.8), .9, 10, .9); unwrap(S, F, r, 'glass')
            cap = cylinder('radar', (0, y, deckz(y)+z+1.8), (0, y, deckz(y)+z+2.1), .95, 10, .2); unwrap(S, F, cap, 'upper')
            r = join('radar', [r, cap]); pivot(r, (0, y, deckz(y)+z), (0, 0, 1), (0, 1, 0)); parts['radar'] = r
        if S.get('rangefinder'):
            y, z = S['rangefinder']; r = box('rangefinder', (0, y, deckz(y)+z), (3.2, 1.0, .9)); unwrap(S, F, r, 'gun')
            pivot(r, (0, y, deckz(y)+z), (0, 0, 1), (0, 1, 0)); parts['rangefinder'] = r
        # the rudder and the screws
        sy = -L/2 + L*.03; kz = -S['draft']*.55
        rud = box('rudder', (0, sy-.8, -S['draft']*.95), (.35, 2.2 + L*.012, S['draft']*.8)); unwrap(S, F, rud, 'red'); pivot(rud, (0, sy-.2, 0), (0, 0, 1), (0, 1, 0)); parts['rudder'] = rud
        xs = [(None, 0.0)] if S.get('props', 1) == 1 else [('l', -B*.32), ('r', B*.32)]
        for tag, x in xs:
            nm_ = 'prop' if tag is None else 'prop_'+tag; pr_r = S['draft']*.36; py = sy + (1.5 if tag is None else 4)
            pr = join(nm_, [cylinder(nm_, (x, py+.3, kz), (x, py-.3, kz), pr_r*.22, 8)] +
                      [cylinder(nm_, (x, py, kz), (x+math.sin(a)*pr_r, py, kz+math.cos(a)*pr_r), pr_r*.2, 5, pr_r*.28) for a in (0, 1.57, 3.14, 4.71)])
            unwrap(S, F, pr, 'brass'); pivot(pr, (x, py, kz), (0, 1, 0)); parts[nm_] = pr
    # the guns: each its own part, turning about its own X (up)
    for i, (y, z, kind) in enumerate(S.get('guns', [])):
        z0 = deckz(y) + z if not S.get('sub') else (S['sub']['casing'] + (z if kind != 'flak' else S['sub']['tower'][3]*.55 + .25))
        size = {'4in': (1.6, 2.2, 1.6, 4.0, .13), '4.7in': (2.6, 3.4, 1.9, 4.6, .15), 'pompom': (1.6, 1.6, 1.1, 1.8, .08), 'flak': (.9, 1.2, .9, 1.9, .05),
                '88': (1.2, 1.4, 1.3, 4.4, .09), '105': (1.3, 1.6, 1.4, 4.9, .1)}[kind]
        w, l, h, bl, br = size; parts_g = [box('gun', (0, y, z0), (w, l, h), .9, .85)]
        if kind in ('4in', '4.7in'): parts_g.append(box('gun', (0, y-.2, z0), (w*1.1, l*.4, h*.95)))   # the shield's back
        parts_g.append(cylinder('gun', (0, y+l*.3, z0+h*.6), (0, y+l*.3+bl, z0+h*.6+.15), br, 6, br*.85))
        if kind == 'pompom': parts_g.append(cylinder('gun', (.35, y+.4, z0+h*.6), (.35, y+.4+bl, z0+h*.6+.1), br, 6))
        g = join('gun_%d' % (i+1), parts_g); unwrap(S, F, g, 'gun'); pivot(g, (0, y, z0), (0, 0, 1), (0, 1, 0)); parts['gun_%d' % (i+1)] = g
    body = join('hull', fixed); parts['hull'] = body
    for k, o in parts.items(): o.name = k; o.data.name = k
    im = paint(S, F, hit); mat = material(S, im)
    for k, o in parts.items():
        o['rabblings_slug'] = slug; o.data.materials.clear(); o.data.materials.append(mat)
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        try: bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35 if S.get('sub') else 25))
        except Exception: pass
    root = bpy.data.objects.new(slug, None); COL.objects.link(root); root['rabblings_slug'] = slug; root.empty_display_size = 2
    for o in parts.values(): o.parent = root
    return root, parts, im

# ------------------------------------------------------------------ checks and export
def tris(o):
    dg = bpy.context.evaluated_depsgraph_get(); me = o.evaluated_get(dg).to_mesh()
    n = sum(len(p.vertices)-2 for p in me.polygons); o.evaluated_get(dg).to_mesh_clear(); return n

def check(S, parts):
    want = ['hull', 'rudder'] + (['prop_l', 'prop_r'] if S.get('props', 1) == 2 else ['prop']) + (['planes_bow', 'planes_stern'] if S.get('planes') else []) \
        + ['gun_%d' % (i+1) for i in range(len(S.get('guns', [])))] + (['radar'] if S.get('radar') else []) + (['rangefinder'] if S.get('rangefinder') else [])
    missing = [w for w in want if w not in parts]
    hv = [parts['hull'].matrix_world @ v.co for v in parts['hull'].data.vertices]
    length = max(p.y for p in hv) - min(p.y for p in hv); wl = hv if S.get('sub') else [p for p in hv if abs(p.z) < .8]   # a U-boat's beam is over her saddle tanks
    beam = max(p.x for p in wl) - min(p.x for p in wl); draft = -min(p.z for p in hv)
    bow = max(hv, key=lambda p: p.y).y > 0 and parts['rudder'].matrix_world.translation.y < 0
    n = sum(tris(o) for o in parts.values())
    ok = not missing and abs(length-S['length']) < .04*S['length'] and abs(beam-S['beam']) < .07*S['beam'] and abs(draft-S['draft']) < .12*S['draft'] and bow and 1000 <= n <= 9000
    print(f"  length {length:.2f} m (wanted {S['length']}), beam at the waterline {beam:.2f} m (wanted {S['beam']}), draught {draft:.2f} m (wanted {S['draft']}), "
          f"bow along +Y: {bow}, triangles {n}, parts missing: {missing or 'none'}  ->  {'OK' if ok else 'NOT OK'}")
    return ok, n

def export(root, parts, path, lod=None):
    mods = []
    if lod:
        total = sum(tris(o) for o in parts.values())
        mods = [(o, o.modifiers.new('lod1', 'DECIMATE')) for o in parts.values() if o.name == 'hull' or tris(o) > 60]
        r = lod/total
        for _ in range(6):
            for o, m in mods: m.ratio = max(.08, min(1, r))
            got = sum(tris(o) for o in parts.values())
            if abs(got-lod) < lod*.12: break
            r *= lod/max(got, 1)
    bpy.ops.object.select_all(action='DESELECT'); root.select_set(True)
    for o in parts.values(): o.select_set(True)
    bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
                              export_materials='EXPORT', export_cameras=False, export_lights=False, export_animations=False,
                              export_image_format='JPEG', export_jpeg_quality=86)
    n = sum(tris(o) for o in parts.values())
    for o, m in mods: o.modifiers.remove(m)
    return n

def folder_out():
    f = os.environ.get('RABBLINGS_EXPORT')
    if f: return f
    here = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
    return os.path.join(os.path.dirname(here), 'deep', 'models')

def run(S):
    print('Building', S['name'])
    root, parts, im = build(S); ok, n = check(S, parts); out = folder_out(); os.makedirs(out, exist_ok=True)
    if not ok: print('  Not exported: fix the numbers above first.'); return None
    n0 = export(root, parts, os.path.join(out, S['slug']+'.glb'))
    n1 = export(root, parts, os.path.join(out, S['slug']+'_lod1.glb'), lod=max(500, n0//3))
    im.filepath_raw = os.path.join(out, S['slug']+'.jpg'); im.file_format = 'JPEG'; im.save()
    for o in [root] + list(parts.values()): bpy.data.objects.remove(o, do_unlink=True)   # out of the way, so the damaged copy's parts keep the same names
    droot, dparts, dim = build(S, damaged=True); nd = export(droot, dparts, os.path.join(out, S['slug']+'_damaged.glb'))
    print(f'  triangles: {n0} (lod1 {n1}, damaged {nd})  written to {out}')
    return n0, n1, nd

if __name__ == '__main__':
    want = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    for w in (want or list(SHIPS)): run(SHIPS[w])
