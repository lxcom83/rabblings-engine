"""Rabblings Engine: a plane builder for Blender (5.x). Our own code.

Builds a game-ready plane from a block of numbers (a SPEC), paints it, checks it and exports it for the Rabblings engine:
  <slug>.glb       15,000-40,000 triangles, the moving parts as separate named objects
  <slug>_lod1.glb  the same plane and part names at about 4,000 triangles, for far away
  <slug>.png       its 2048 x 2048 paint (also packed inside both .glb files)

Run it in Blender's Scripting tab (Run Script), or from a terminal:  blender -b -P rabblings_plane.py
The files go to the folder in RABBLINGS_EXPORT if set, else a "rabblings-models" folder beside the .blend (or in your home folder).
It only removes objects it made itself, so it is safe to run in a file with other work in it.

The engine's rules, all kept here:
  - metres; in Blender the nose points along +Y, the right wing along +X, the top along +Z
    (exported Y-up, so in the game the nose faces -Z and the top is +Y)
  - the root object sits at the centre of gravity (about a quarter of the way back along the wing's root chord)
  - each moving part is its own child object, its origin on its hinge, and it turns about its own X axis:
      prop      spins about X, which points forward
      aileron_l, aileron_r, flaps, elevator   hinge lines along X
      rudder    hinge line along X, which points up
      gear_l, gear_r   fold about X, which points forward
  - fixed parts (fuselage, wings, tail, radiators...) are joined into one object, "body", for fewer draw calls
  - one material with one 2048 picture for everything but the glass; nothing double-sided
  - no Draco compression (the engine's loader does not read it)
To make another plane, copy SPITFIRE_IX below, change the numbers, and call build(YOUR_SPEC) at the bottom.
Two are here: SPITFIRE_IX and BF109G (a straight tapered wing, 'planform': 'taper', and German markings, 'markings': 'luftwaffe').
From a terminal: blender -b -P rabblings_plane.py -- bf109g   (or spitfire; neither to build both)
"""
import bpy, bmesh, math, os, random
from mathutils import Vector, Matrix

# ------------------------------------------------------------------ the plane
SPITFIRE_IX = {
    'slug': 'supermarine-spitfire-ix', 'name': 'Supermarine Spitfire IX',
    'span': 11.23, 'length': 9.47, 'seed': 1944,
    # fuselage: (y, half width, top z, bottom z), nose to tail; y forward, z up
    'fuselage': [(2.88, .26, .22, -.30), (2.70, .33, .32, -.40), (2.30, .39, .41, -.50), (1.70, .42, .46, -.56),
                 (1.00, .44, .50, -.61), (.40, .45, .54, -.66), (-.20, .45, .58, -.67), (-.80, .44, .58, -.65),
                 (-1.60, .40, .53, -.60), (-2.60, .33, .47, -.50), (-3.60, .26, .42, -.39), (-4.50, .19, .38, -.29),
                 (-5.20, .13, .35, -.19), (-5.75, .07, .32, -.10), (-6.07, .02, .29, -.03)],
    'fuse_round': 2.3,          # 2 = an ellipse, more = boxier
    # wing: elliptical, chord line at chord_line of the chord straight; root at y=le_y (leading edge)
    'wing': {'root_chord': 2.55, 'le_y': .75, 'chord_line': .30, 'z': -.40, 'dihedral': 6.0, 'washout': -2.0,
             'thick_root': .13, 'thick_tip': .094, 'camber': .02, 'start': .30, 'tip_chord': .30},
    'ailerons': {'from': 2.95, 'to': 4.95, 'cut': .78},
    'flaps': {'from': .55, 'to': 2.35, 'cut': .80},
    'tailplane': {'half_span': 1.66, 'root_chord': 1.15, 'le_y': -4.82, 'chord_line': .25, 'z': .30, 'thick': .11,
                  'start': .05, 'tip_chord': .20},
    'elevator': {'from': .12, 'to': 1.58, 'cut': .66},
    'fin': {'height': 1.40, 'root_chord': 1.30, 'le_y': -4.72, 'chord_line': .42, 'z': .26, 'thick': .10, 'tip_chord': .22},
    'rudder': {'from': .04, 'to': 1.30, 'cut': .56},
    'prop': {'y': 2.95, 'radius': 1.635, 'blades': 4, 'chord': .29, 'pitch': 3.0, 'spinner_len': .45, 'spinner_r': .29},
    'canopy': [(.62, .02, .30), (.42, .24, .31), (.05, .36, .30), (-.40, .37, .29), (-.80, .26, .24), (-1.08, .05, .13)],
    'gear': {'track': 1.74, 'top_x': .62, 'top': (.30, -.47), 'wheel_y': .55, 'wheel_z': -1.65, 'wheel_r': .29, 'wheel_w': .14},
    'tailwheel': {'y': -5.55, 'z': -.45, 'r': .10},
    'radiators': {'x': 1.65, 'y': -.25, 'w': .48, 'h': .22, 'len': 1.05},
    'exhausts': {'x': .40, 'z': .17, 'from': 1.35, 'to': 2.55, 'count': 6},
    'cannons': {'x': 1.95, 'len': .55, 'r': .028},
    # paint, sRGB 0..255: RAF day fighter, 1944
    'paint': {'upper_a': (74, 84, 60), 'upper_b': (100, 104, 108), 'under': (142, 146, 148), 'band': (196, 206, 168),
              'spinner': (196, 206, 168), 'yellow': (226, 182, 40), 'red': (156, 36, 34), 'blue': (34, 44, 92),
              'white': (226, 226, 220), 'demarcation_z': -.18},
    'roundels': {'upper': (3.40, 1.30), 'lower': (3.40, .80), 'side': (-2.90, .02, .92), 'band_y': (-4.55, -4.15),
                 'fin_flash': (-4.88, -5.34, .36, .96), 'le_yellow': (2.10, 5.40)},
}

# A Messerschmitt Bf 109G (the G-6): span 9.92 m, length 9.02 m, a straight tapered wing with rounded tips, a narrow track,
# a three-bladed propeller with a big spinner, two machine guns over the engine. Our own shape from the published sizes.
BF109G = {
    'slug': 'messerschmitt-bf109g', 'name': 'Messerschmitt Bf 109G',
    'span': 9.92, 'length': 9.02, 'seed': 1943, 'markings': 'luftwaffe',
    'fuselage': [(2.70, .23, .18, -.24), (2.52, .32, .30, -.36), (2.10, .39, .39, -.48), (1.50, .42, .45, -.57),
                 (.90, .43, .48, -.61), (.30, .43, .52, -.63), (-.30, .41, .54, -.60), (-0.94, .37, .48, -.55),
                 (-1.78, .32, .42, -.47), (-2.71, .26, .37, -.39), (-3.65, .20, .33, -.31), (-4.49, .14, .31, -.22),
                 (-5.10, .09, .30, -.13), (-5.56, .04, .29, -.05), (-5.80, .015, .28, -.02)],
    'fuse_round': 2.7,
    'wing': {'root_chord': 2.05, 'le_y': .95, 'chord_line': .25, 'z': -.46, 'dihedral': 6.5, 'washout': -1.0,
             'thick_root': .14, 'thick_tip': .10, 'camber': .02, 'start': .30, 'tip_chord': 1.00, 'planform': 'taper', 'round': .13},
    'ailerons': {'from': 3.10, 'to': 4.60, 'cut': .76},
    'flaps': {'from': .55, 'to': 3.00, 'cut': .78},
    'tailplane': {'half_span': 1.50, 'root_chord': .98, 'le_y': -4.58, 'chord_line': .30, 'z': .30, 'thick': .10,
                  'start': .05, 'tip_chord': .45, 'planform': 'taper', 'round': .2},
    'elevator': {'from': .10, 'to': 1.40, 'cut': .64},
    'fin': {'height': 1.30, 'root_chord': 1.25, 'le_y': -4.47, 'chord_line': .45, 'z': .26, 'thick': .10, 'tip_chord': .50,
            'planform': 'taper', 'round': .25},
    'rudder': {'from': .04, 'to': 1.22, 'cut': .56},
    'prop': {'y': 2.72, 'radius': 1.50, 'blades': 3, 'chord': .30, 'pitch': 3.2, 'spinner_len': .50, 'spinner_r': .26},
    'canopy': [(.30, .02, .27), (.16, .21, .27), (-.20, .29, .26), (-.62, .29, .25), (-.98, .20, .19), (-1.25, .04, .08)],
    'gear': {'track': 2.06, 'top_x': .40, 'top': (.50, -.56), 'wheel_y': .72, 'wheel_z': -1.62, 'wheel_r': .33, 'wheel_w': .15},
    'tailwheel': {'y': -5.26, 'z': -.46, 'r': .11},
    'radiators': {'x': 1.75, 'y': -.10, 'w': .55, 'h': .20, 'len': .95},
    'exhausts': {'x': .40, 'z': .02, 'from': 1.20, 'to': 2.10, 'count': 6},
    'cannons': {'at': 'nose', 'x': .13, 'z': .40, 'from': 1.95, 'to': 2.58, 'r': .02},
    # paint, sRGB 0..255: RLM 74 Graugrün and 75 Grauviolett above, 76 Lichtblau below, RLM 04 yellow, a black-green spinner
    'paint': {'upper_a': (78, 84, 84), 'upper_b': (102, 100, 108), 'under': (164, 176, 180), 'yellow': (226, 180, 30),
              'white': (230, 230, 226), 'black': (20, 20, 20), 'spinner': (40, 44, 38), 'demarcation_z': -.05, 'spine_z': .44,
              'band': (226, 180, 30), 'red': (0, 0, 0), 'blue': (0, 0, 0)},
    # crosses: (span, size) on the wings, (y, z, size) on the sides; the yellow band and nose
    'roundels': {'upper': (3.55, 1.05), 'lower': (3.40, 1.05), 'side': (-2.57, .02, .80), 'band_y': (-3.88, -3.55), 'nose_y': 2.05},
}

# ------------------------------------------------------------------ shapes
def naca(x, t, m=0.0, p=0.4):
    """a NACA 4-digit section at chord position x (0..1): (upper z, lower z)"""
    yt = 5*t*(.2969*math.sqrt(max(x, 0)) - .1260*x - .3516*x*x + .2843*x**3 - .1036*x**4)
    yc = (m/p/p*(2*p*x - x*x)) if x < p else (m/(1-p)/(1-p)*((1-2*p) + 2*p*x - x*x)) if m else 0
    return yc + yt, yc - yt

def section(t, m, a, b, n):
    """an airfoil's outline from chord a to chord b (0..1), as [(x, z)], round the top then the bottom"""
    xs = [a + (b-a)*(1-math.cos(math.pi*i/(n-1)))/2 for i in range(n)]
    up = [(x, naca(x, t, m)[0]) for x in reversed(xs)]
    lo = [(x, naca(x, t, m)[1]) for x in (xs[1:] if a == 0 else xs)]
    return up + lo

def loft(name, loops, caps=True):
    """a closed solid through rings of points, all rings the same length"""
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    rings = [[bm.verts.new(Vector(p)) for p in loop] for loop in loops]
    n = len(rings[0])
    for i in range(len(rings)-1):
        for j in range(n):
            q = (rings[i][j], rings[i][(j+1) % n], rings[i+1][(j+1) % n], rings[i+1][j])
            if len({v.co.to_tuple(5) for v in q}) >= 3:
                try: bm.faces.new(q)
                except ValueError: pass
    if caps:
        for r in (rings[0], rings[-1]):
            try: bm.faces.new(r)
            except ValueError: pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); COL.objects.link(ob); return ob

def cylinder(name, p0, p1, r, seg=16, r1=None):
    p0, p1 = Vector(p0), Vector(p1); ax = (p1-p0).normalized()
    u = ax.cross(Vector((0, 0, 1)) if abs(ax.z) < .9 else Vector((1, 0, 0))).normalized(); v = ax.cross(u)
    rr = r1 if r1 is not None else r
    loops = [[p0 + (u*math.cos(a) + v*math.sin(a))*r for a in (2*math.pi*k/seg for k in range(seg))],
             [p1 + (u*math.cos(a) + v*math.sin(a))*rr for a in (2*math.pi*k/seg for k in range(seg))]]
    return loft(name, loops)

def box(name, c, size, taper=1.0):
    (x, y, z), (w, l, h) = c, size
    ring = lambda yy, k: [(x-w/2*k, yy, z-h/2*k), (x+w/2*k, yy, z-h/2*k), (x+w/2*k, yy, z+h/2*k), (x-w/2*k, yy, z+h/2*k)]
    return loft(name, [ring(y+l/2, taper), ring(y+l*.3, 1), ring(y-l*.3, 1), ring(y-l/2, taper)])

def ellipse_chord(root, s, half, tip):
    return max(tip, root*math.sqrt(max(0.0, 1-(s/half)**2)))

def chord_of(W, s, half):
    """the chord at span s: an ellipse (the Spitfire's wing), or a straight taper whose tip is rounded off ('taper', the 109's)"""
    if W.get('planform') == 'taper':
        c = W['root_chord'] + (W['tip_chord']-W['root_chord'])*min(1.0, s/half)
        r0 = half*(1-W.get('round', .12))
        if s > r0: k = (s-r0)/(half-r0); c *= math.sqrt(max(0.0, 1-k*k))
        return max(c, .04)
    return ellipse_chord(W['root_chord'], s, half, W['tip_chord'])

def surface(S, kind, side, a, b, s0, s1, steps):
    """rings for a lifting surface between span s0 and s1, chord a..b. kind: 'wing', 'tail' or 'fin'"""
    W = S['wing'] if kind == 'wing' else S['tailplane'] if kind == 'tail' else S['fin']
    half = S['span']/2 if kind == 'wing' else W['half_span'] if kind == 'tail' else W['height']
    loops = []
    for i in range(steps):
        s = s0 + (s1-s0)*i/(steps-1)
        c = chord_of(W, s, half)
        line_y = W['le_y'] - W['chord_line']*W['root_chord']           # the straight chord line
        le = line_y + W['chord_line']*c
        if kind == 'wing':
            t = W['thick_root'] + (W['thick_tip']-W['thick_root'])*s/half; m = W['camber']
            z0 = W['z'] + s*math.tan(math.radians(W['dihedral'])); tw = math.radians(W['washout']*s/half)
        else:
            t = W['thick']; m = 0.0; z0 = W['z']; tw = 0.0
        pts = []
        for x, z in section(t, m, a, b, 22 if kind == 'wing' else 16):
            yy, zz = le - x*c, z*c
            py = le - W['chord_line']*c                                   # twist about the chord line
            dy, dz = yy-py, zz
            yy, zz = py + dy*math.cos(tw) - dz*math.sin(tw), dy*math.sin(tw) + dz*math.cos(tw)
            if kind == 'fin': pts.append((zz, yy, W['z'] + s))
            else: pts.append((side*s, yy, z0 + zz))
        loops.append(pts)
    return loops

def hinge(S, kind, side, cut, s0, s1):
    """the hinge line of a control surface: two points at chord 'cut' on the mean line"""
    def at(s):
        r = surface(S, kind, side, cut, cut+.001, s, s+.001, 2)[0]
        p = Vector(r[0]); q = Vector(r[len(r)//2]); return (p+q)/2
    return at(s0), at(s1)

def pivot(ob, origin, xaxis, zhint=(0, 0, 1)):
    """put the object's origin on its hinge, its X axis along the hinge (the engine turns a part about its X axis)"""
    X = Vector(xaxis).normalized(); Z = Vector(zhint); Z = (Z - X*Z.dot(X)).normalized(); Y = Z.cross(X)
    M = Matrix(((X.x, Y.x, Z.x, origin[0]), (X.y, Y.y, Z.y, origin[1]), (X.z, Y.z, Z.z, origin[2]), (0, 0, 0, 1)))
    ob.data.transform(M.inverted() @ ob.matrix_world); ob.matrix_world = M

def join(name, obs):
    obs = [o for o in obs if o]
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); obs[0].name = name; obs[0].data.name = name
    return obs[0]

# ------------------------------------------------------------------ the paint
SZ = 2048
def regions(S):
    span, L = S['span'], S['length']
    y0, y1 = -6.4, 3.7; k = .5/max(span+.6, y1-y0)
    return {'k': k, 'y0': y0, 'y1': y1, 'z0': -1.2, 'z1': 1.8}

def uv_of(S, R, p, n, mode):
    """where a point falls in the paint: 'top' / 'bottom' seen from above / below, 'side' from the side, or a swatch"""
    if isinstance(mode, tuple): return mode
    if mode == 'wing': mode = 'top' if n.z >= 0 else 'bottom'
    if mode == 'auto': mode = 'top' if n.z > .55 else 'bottom' if n.z < -.55 else 'side'
    if mode in ('top', 'bottom'):
        u = .25 + p.x*R['k']; v = .5 + (p.y-R['y0'])*R['k']
        return (u + (.5 if mode == 'bottom' else 0), v)
    u = (R['y1']-p.y)/(R['y1']-R['y0']); v = .2 + (p.z-R['z0'])/(R['z1']-R['z0'])*.3
    return (u, v)

SWATCH = {'glass': (.05, .1), 'black': (.15, .1), 'tyre': (.25, .1), 'metal': (.35, .1), 'spinner': (.45, .1), 'inside': (.55, .1)}

def unwrap(S, R, ob, mode):
    me = ob.data
    uvl = me.uv_layers.new(name='UVMap') if not me.uv_layers else me.uv_layers[0]
    mw = ob.matrix_world; nm = mw.to_3x3().inverted().transposed()
    for f in me.polygons:
        n = (nm @ f.normal).normalized()
        for li in f.loop_indices:
            p = mw @ me.vertices[me.loops[li].vertex_index].co
            if mode == 'prop':
                r = Vector((p.x, 0, p.z)).length
                uvl.data[li].uv = (.6 + .39*min(1, r/S['prop']['radius']), .05) if r > S['prop']['spinner_r']*1.05 else SWATCH['spinner']
            else:
                uvl.data[li].uv = uv_of(S, R, p, n, mode)

def paint(S, R):
    import numpy as np
    rnd = np.random.default_rng(S['seed']); P = S['paint']; RO = S['roundels']
    img = np.zeros((SZ, SZ, 3), np.float32)
    c = lambda k: np.array(P[k], np.float32)/255
    def smooth_noise(h, w, cells, seed):
        g = np.random.default_rng(seed).standard_normal((cells, cells)).astype(np.float32)
        ys = np.linspace(0, cells-1.001, h); xs = np.linspace(0, cells-1.001, w)
        y0 = ys.astype(int); x0 = xs.astype(int); fy = (ys-y0)[:, None]; fx = (xs-x0)[None, :]
        fy = fy*fy*(3-2*fy); fx = fx*fx*(3-2*fx)
        a = g[y0][:, x0]; b = g[y0][:, x0+1]; cc = g[y0+1][:, x0]; d = g[y0+1][:, x0+1]
        return (a*(1-fx)+b*fx)*(1-fy) + (cc*(1-fx)+d*fx)*fy
    # pixel <-> world for each region (rows from the bottom: v up)
    H = SZ
    def plan_xy(u0):
        us = (np.arange(SZ//2)+.5)/SZ + u0; vs = .5 + (np.arange(SZ//2)+.5)/SZ
        X = (us - u0 - .25)/R['k']; Y = (vs - .5)/R['k'] + R['y0']; return np.meshgrid(X, Y)
    def side_yz():
        us = (np.arange(SZ)+.5)/SZ; vs = .2 + (np.arange(int(SZ*.3))+.5)/SZ
        Y = R['y1'] - us*(R['y1']-R['y0']); Z = R['z0'] + (vs-.2)/.3*(R['z1']-R['z0']); return np.meshgrid(Y, Z)
    def put(u0, v0, block):                    # block rows run from v0 upward
        r0 = int(v0*SZ); c0 = int(u0*SZ); img[r0:r0+block.shape[0], c0:c0+block.shape[1]] = block
    def camo(shape, seed, cells):
        nz = smooth_noise(shape[0], shape[1], cells, seed)
        m = (nz > 0)[..., None]; return np.where(m, c('upper_a'), c('upper_b'))
    def disc(X, Y, cx, cy, rings):
        out = None; d = np.hypot(X-cx, Y-cy)
        for r, col in rings:
            mk = d <= r
            out = (mk, col) if out is None else out
            yield mk, col
    def balkenkreuz(blk, X, Y, cx, cy, size, white_only=False):
        """the straight-armed cross: black arms a fifth of its size wide, edged in white"""
        dx, dy = abs(X-cx), abs(Y-cy); h = size/2; a = size*.1; e = size*.06
        outer = ((dx <= h) & (dy <= a+e)) | ((dy <= h) & (dx <= a+e))
        inner = ((dx <= h-e) & (dy <= a)) | ((dy <= h-e) & (dx <= a))
        blk[outer] = c('white'); blk[inner] = c('black') if 'black' in P else np.array((18, 18, 18), np.float32)/255
    if S.get('markings') == 'luftwaffe': return paint_lw(S, R, img, c, smooth_noise, plan_xy, side_yz, put, camo, balkenkreuz, rnd)
    roundel = lambda D, kind: {'B': [(D/2, c('blue')), (D/2*.4, c('red'))],
                               'C': [(D/2, c('blue')), (D/2*.66, c('white')), (D/2*.38, c('red'))],
                               'C1': [(D/2, c('yellow')), (D/2*.89, c('blue')), (D/2*.6, c('white')), (D/2*.33, c('red'))]}[kind]
    W = S['wing']; half = S['span']/2
    le_y = lambda s: (W['le_y'] - W['chord_line']*W['root_chord']) + W['chord_line']*chord_of(W, s, half)
    # top
    X, Y = plan_xy(0); blk = camo(X.shape, S['seed'], 6)
    band = (Y < RO['band_y'][1]) & (Y > RO['band_y'][0]) & (abs(X) < .5); blk[band] = c('band')
    for sgn in (-1, 1):
        for r, col in roundel(RO['upper'][1], 'B'):
            s = RO['upper'][0]; cy = le_y(s) - .5*chord_of(W, s, half)
            blk[np.hypot(X-sgn*s, Y-cy) <= r] = col
    le = np.vectorize(le_y)(np.clip(abs(X), 0, half)); a0, a1 = RO['le_yellow']
    blk[(abs(X) > a0) & (abs(X) < a1) & (Y > le-.10) & (Y < le+.05)] = c('yellow')
    put(0, .5, blk)
    # bottom
    X, Y = plan_xy(.5); blk = np.broadcast_to(c('under'), X.shape+(3,)).copy()
    for sgn in (-1, 1):
        for r, col in roundel(RO['lower'][1], 'C'):
            s = RO['lower'][0]; cy = le_y(s) - .5*chord_of(W, s, half)
            blk[np.hypot(X-sgn*s, Y-cy) <= r] = col
    blk[(abs(X) > a0) & (abs(X) < a1) & (Y > le-.06) & (Y < le+.05)] = c('yellow')
    put(.5, .5, blk)
    # side
    Y, Z = side_yz(); blk = camo(Y.shape, S['seed']+1, 5)
    wav = .035*smooth_noise(1, Y.shape[1], 12, S['seed']+2)[0][None, :]
    blk[Z < P['demarcation_z'] + wav] = c('under')
    blk[(Y < RO['band_y'][1]) & (Y > RO['band_y'][0])] = c('band')
    for r, col in roundel(RO['side'][2], 'C1'): blk[np.hypot(Y-RO['side'][0], Z-RO['side'][1]) <= r] = col
    f0, f1, z0, z1 = RO['fin_flash']; fz = (Z > z0) & (Z < z1); w = f0-f1
    blk[fz & (Y < f0) & (Y > f0-w*11/24)] = c('red'); blk[fz & (Y <= f0-w*11/24) & (Y > f0-w*13/24)] = c('white'); blk[fz & (Y <= f0-w*13/24) & (Y > f1)] = c('blue')
    ex = S['exhausts']; stain = (Y < ex['from']) & (Y > ex['from']-1.6) & (abs(Z-ex['z']) < .14)
    blk[stain] *= (.55 + .45*np.clip((ex['from']-Y[stain])/1.6, 0, 1))[:, None]
    for py in np.arange(-5.0, 2.6, .55): blk[abs(Y-py) < .006] *= .8                      # panel lines
    put(0, .2, blk)
    # swatches
    sw = {'glass': (150, 175, 190), 'black': (24, 24, 24), 'tyre': (30, 30, 30), 'metal': (70, 62, 56),
          'spinner': P['spinner'], 'inside': (88, 98, 84)}
    for k, (u, v) in SWATCH.items(): img[0:int(.2*SZ), int((u-.05)*SZ):int((u+.05)*SZ)] = np.array(sw[k], np.float32)/255
    strip = np.zeros((int(.1*SZ), int(.4*SZ), 3), np.float32); strip[:] = np.array(sw['black'], np.float32)/255
    strip[:, int(strip.shape[1]*.89):] = c('yellow'); put(.6, 0, strip)
    # weathering: a little unevenness everywhere, a little wear at the top of the paint
    img *= (1 + .05*smooth_noise(SZ, SZ, 64, S['seed']+3))[..., None]
    img *= (1 + .03*rnd.standard_normal((SZ, SZ)).astype(np.float32))[..., None]
    img = np.clip(img, 0, 1)
    rgba = np.concatenate([img, np.ones((SZ, SZ, 1), np.float32)], axis=2)       # an 8-bit picture: its pixels are sRGB as they are
    im = bpy.data.images.get(S['slug']+'-paint') or bpy.data.images.new(S['slug']+'-paint', SZ, SZ)
    im.pixels.foreach_set(rgba.ravel()); im.update(); return im, img

def paint_lw(S, R, img, c, smooth_noise, plan_xy, side_yz, put, camo, cross, rnd):
    """a German day fighter of 1943-44: RLM 74 and 75 greys above, RLM 76 pale blue below and up the sides with a mottle of the
    greys over it, a yellow nose and a yellow band, the crosses on the wings and the fuselage"""
    import numpy as np
    P = S['paint']; RO = S['roundels']; W = S['wing']; half = S['span']/2
    le_y = lambda s: (W['le_y'] - W['chord_line']*W['root_chord']) + W['chord_line']*chord_of(W, s, half)
    mid = lambda s: le_y(s) - .5*chord_of(W, s, half)
    # top: the two greys in a hard-edged pattern
    X, Y = plan_xy(0); nz = smooth_noise(X.shape[0], X.shape[1], 9, S['seed'])
    blk = np.where((nz > .05)[..., None], c('upper_a'), c('upper_b'))
    blk[(Y < RO['band_y'][1]) & (Y > RO['band_y'][0]) & (abs(X) < .45)] = c('yellow')
    blk[(Y > RO['nose_y']) & (abs(X) < .5)] = c('yellow')
    for sgn in (-1, 1): s = RO['upper'][0]; cross(blk, X, Y, sgn*s, mid(s), RO['upper'][1])
    put(0, .5, blk)
    # underneath: pale blue, the crosses, yellow under the nose and the wing tips
    X, Y = plan_xy(.5); blk = np.broadcast_to(c('under'), X.shape+(3,)).copy()
    blk[(abs(X) > half-.55)] = c('yellow')
    blk[(Y > RO['nose_y']) & (abs(X) < .5)] = c('yellow')
    blk[(Y < RO['band_y'][1]) & (Y > RO['band_y'][0]) & (abs(X) < .45)] = c('yellow')
    for sgn in (-1, 1): s = RO['lower'][0]; cross(blk, X, Y, sgn*s, mid(s), RO['lower'][1])
    put(.5, .5, blk)
    # the sides: pale blue, a soft mottle of the greys growing towards the spine, grey on top
    Y, Z = side_yz(); blk = np.broadcast_to(c('under'), Y.shape+(3,)).copy()
    m1 = smooth_noise(Y.shape[0], Y.shape[1], 34, S['seed']+5); m2 = smooth_noise(Y.shape[0], Y.shape[1], 26, S['seed']+6)
    up = np.clip((Z - P['demarcation_z'])/.5, 0, 1)
    blk[(m1 > 1.1 - up*1.4)] = c('upper_a'); blk[(m2 > 1.3 - up*1.4) & (m1 <= 1.1 - up*1.4)] = c('upper_b')
    blk[Z > P['spine_z']] = c('upper_a')
    blk[(Y < RO['band_y'][1]) & (Y > RO['band_y'][0])] = c('yellow')
    blk[Y > RO['nose_y']] = c('yellow')
    cross(blk, Y, Z, RO['side'][0], RO['side'][1], RO['side'][2])
    ex = S['exhausts']; stain = (Y < ex['from']) & (Y > ex['from']-1.4) & (abs(Z-ex['z']) < .12)
    blk[stain] *= (.55 + .45*np.clip((ex['from']-Y[stain])/1.4, 0, 1))[:, None]
    for py in np.arange(-5.0, 2.4, .5): blk[abs(Y-py) < .006] *= .8                       # panel lines
    put(0, .2, blk)
    sw = {'glass': (150, 175, 190), 'black': (22, 22, 22), 'tyre': (30, 30, 30), 'metal': (66, 62, 58),
          'spinner': P['spinner'], 'inside': (70, 74, 76)}
    for k, (u, v) in SWATCH.items(): img[0:int(.2*SZ), int((u-.05)*SZ):int((u+.05)*SZ)] = np.array(sw[k], np.float32)/255
    strip = np.zeros((int(.1*SZ), int(.4*SZ), 3), np.float32); strip[:] = np.array((34, 34, 30), np.float32)/255; put(.6, 0, strip)   # black-green blades (RLM 70)
    img *= (1 + .05*smooth_noise(SZ, SZ, 64, S['seed']+3))[..., None]
    img *= (1 + .03*rnd.standard_normal((SZ, SZ)).astype(np.float32))[..., None]
    img = np.clip(img, 0, 1)
    rgba = np.concatenate([img, np.ones((SZ, SZ, 1), np.float32)], axis=2)
    im = bpy.data.images.get(S['slug']+'-paint') or bpy.data.images.new(S['slug']+'-paint', SZ, SZ)
    im.pixels.foreach_set(rgba.ravel()); im.update(); return im, img

def materials(S, im):
    m = bpy.data.materials.get(S['slug']+'-paint') or bpy.data.materials.new(S['slug']+'-paint')
    nt = m.node_tree; bs = nt.nodes.get('Principled BSDF')
    tx = nt.nodes.get('paint') or nt.nodes.new('ShaderNodeTexImage'); tx.name = 'paint'; tx.image = im
    nt.links.new(tx.outputs['Color'], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = .62; bs.inputs['Metallic'].default_value = 0
    m.use_backface_culling = True
    g = bpy.data.materials.get(S['slug']+'-glass') or bpy.data.materials.new(S['slug']+'-glass')
    gb = g.node_tree.nodes.get('Principled BSDF')
    gb.inputs['Base Color'].default_value = (.55, .65, .72, 1); gb.inputs['Alpha'].default_value = .32; gb.inputs['Roughness'].default_value = .05
    g.use_backface_culling = True
    try: g.surface_render_method = 'BLENDED'
    except Exception: pass
    return m, g

# ------------------------------------------------------------------ the build
COL = None
def build(S):
    global COL
    random.seed(S['seed'])
    # only our own objects from an earlier run go
    for o in [o for o in bpy.data.objects if o.get('rabblings_slug') == S['slug']]: bpy.data.objects.remove(o, do_unlink=True)
    COL = bpy.data.collections.get(S['slug']) or bpy.data.collections.new(S['slug'])
    if COL.name not in bpy.context.scene.collection.children: bpy.context.scene.collection.children.link(COL)
    R = regions(S); parts = {}
    # fuselage
    N = 28; e = 2/S['fuse_round']
    def ring(y, hw, zt, zb):
        zc = (zt+zb)/2; hh = (zt-zb)/2; pts = []
        for k in range(N):
            a = 2*math.pi*k/N; ca, sa = math.cos(a), math.sin(a)
            pts.append((hw*math.copysign(abs(ca)**e, ca), y, zc + hh*math.copysign(abs(sa)**e, sa)))
        return pts
    st = S['fuselage']; fine = []
    for i in range(len(st)-1):                                   # three rings between each pair of stations
        a, b = st[i], st[i+1]
        for k in range(3): t = k/3; fine.append(tuple(a[j]+(b[j]-a[j])*t for j in range(4)))
    fine.append(st[-1])
    fus = loft('fuselage', [ring(*s) for s in fine]); unwrap(S, R, fus, 'auto'); parts['fuselage'] = fus
    # wings, cut where the ailerons and flaps are
    W = S['wing']; half = S['span']/2; A = S['ailerons']; F = S['flaps']
    cuts = sorted({W['start'], F['from'], F['to'], A['from'], A['to'], half-.10})   # the rounded tip makes up the last 10 cm
    body_bits = [fus]
    for side in (1, -1):
        for s0, s1 in zip(cuts, cuts[1:]):
            inA = A['from'] <= s0 < A['to']; inF = F['from'] <= s0 < F['to']
            b = A['cut'] if inA else F['cut'] if inF else 1.0
            steps = max(3, int((s1-s0)/.16)+2)
            ob = loft('wing', surface(S, 'wing', side, 0, b, s0, s1, steps)); unwrap(S, R, ob, 'wing'); body_bits.append(ob)
        # the rounded tip
        tip = surface(S, 'wing', side, 0, 1, half-.10, half-.10, 2)[0]; cx = sum((Vector(p) for p in tip), Vector())/len(tip)
        ob = loft('tip', [tip, [cx + (Vector(p)-cx)*.55 + Vector((side*.06, 0, 0)) for p in tip], [cx + (Vector(p)-cx)*.15 + Vector((side*.09, 0, 0)) for p in tip]])
        unwrap(S, R, ob, 'wing'); body_bits.append(ob)
    def control(name, kind, pieces, cut, s0, s1, zhint):
        obs = []
        for side in pieces:
            ob = loft(name, surface(S, kind, side, cut, 1.0, s0, s1, max(3, int((s1-s0)/.16)+2)))
            unwrap(S, R, ob, 'wing' if kind != 'fin' else 'side'); obs.append(ob)
        ob = join(name, obs) if len(obs) > 1 else obs[0]
        p0, p1 = hinge(S, kind, pieces[0], cut, s0, s1)
        if kind != 'fin' and len(pieces) > 1: p0 = Vector((-p1.x, p1.y, p1.z))      # both halves: one hinge line across
        ax = (p1-p0) if kind == 'fin' or pieces[0] > 0 else (p0-p1)
        pivot(ob, (p0+p1)/2 if len(pieces) > 1 else p0, ax, zhint); return ob
    parts['aileron_r'] = control('aileron_r', 'wing', [1], A['cut'], A['from'], A['to'], (0, 0, 1))
    parts['aileron_l'] = control('aileron_l', 'wing', [-1], A['cut'], A['from'], A['to'], (0, 0, 1))
    parts['flaps'] = control('flaps', 'wing', [1, -1], F['cut'], F['from'], F['to'], (0, 0, 1))
    # tailplane, elevator, fin, rudder
    T = S['tailplane']; E = S['elevator']
    tc = sorted({T['start'], E['from'], E['to'], T['half_span']-.02})
    for side in (1, -1):
        for s0, s1 in zip(tc, tc[1:]):
            b = E['cut'] if E['from'] <= s0 < E['to'] else 1.0
            ob = loft('tail', surface(S, 'tail', side, 0, b, s0, s1, max(3, int((s1-s0)/.14)+2))); unwrap(S, R, ob, 'wing'); body_bits.append(ob)
    parts['elevator'] = control('elevator', 'tail', [1, -1], E['cut'], E['from'], E['to'], (0, 0, 1))
    Fi = S['fin']; Ru = S['rudder']
    fc = sorted({0.0, Ru['from'], Ru['to'], Fi['height']-.02})
    for s0, s1 in zip(fc, fc[1:]):
        b = Ru['cut'] if Ru['from'] <= s0 < Ru['to'] else 1.0
        ob = loft('fin', surface(S, 'fin', 1, 0, b, s0, s1, max(3, int((s1-s0)/.14)+2))); unwrap(S, R, ob, 'side'); body_bits.append(ob)
    parts['rudder'] = control('rudder', 'fin', [1], Ru['cut'], Ru['from'], Ru['to'], (0, -1, 0))
    # radiators, exhausts, tailwheel
    Ra = S['radiators']
    for side in (1, -1):
        s = Ra['x']; zl = W['z'] + s*math.tan(math.radians(W['dihedral'])) - W['thick_root']*chord_of(W, s, half)*.45
        ob = box('radiator', (side*s, Ra['y'], zl - Ra['h']/2), (Ra['w'], Ra['len'], Ra['h']), .82); unwrap(S, R, ob, 'auto'); body_bits.append(ob)
        Ex = S['exhausts']
        for k in range(Ex['count']):
            y = Ex['from'] + (Ex['to']-Ex['from'])*k/(Ex['count']-1)
            hw = next((a[1] + (b[1]-a[1])*(y-a[0])/(b[0]-a[0]) for a, b in zip(S['fuselage'], S['fuselage'][1:]) if b[0] <= y <= a[0]), Ex['x'])
            ob = box('exhaust', (side*(hw+.025), y, Ex['z']), (.06, .10, .07), .75); unwrap(S, R, ob, SWATCH['metal']); body_bits.append(ob)   # stubs standing out from the cowling
    Tw = S['tailwheel']
    ob = cylinder('tailwheel', (-.04, Tw['y'], Tw['z']), (.04, Tw['y'], Tw['z']), Tw['r'], 14); unwrap(S, R, ob, SWATCH['tyre']); body_bits.append(ob)
    ob = cylinder('tailleg', (0, Tw['y']+.12, -.18), (0, Tw['y'], Tw['z']), .025, 8); unwrap(S, R, ob, SWATCH['metal']); body_bits.append(ob)
    parts['body'] = join('body', body_bits)
    # cannons
    C = S['cannons']; cb = []
    if C.get('at') == 'nose':                                     # machine guns over the engine, firing through the propeller
        for side in (1, -1):
            ob = cylinder('cannons', (side*C['x'], C['from'], C['z']), (side*C['x'], C['to'], C['z']), C['r'], 10); unwrap(S, R, ob, SWATCH['metal']); cb.append(ob)
    for side in ((1, -1) if C.get('at') != 'nose' else ()):
        s = C['x']; le = (W['le_y'] - W['chord_line']*W['root_chord']) + W['chord_line']*chord_of(W, s, half)
        z = W['z'] + s*math.tan(math.radians(W['dihedral']))
        ob = cylinder('cannons', (side*s, le-.10, z), (side*s, le+C['len'], z), C['r'], 10); unwrap(S, R, ob, SWATCH['metal']); cb.append(ob)
        ob = cylinder('cannons', (side*s, le-.15, z), (side*s, le+.12, z), C['r']*2.4, 12, C['r']*1.4); unwrap(S, R, ob, 'wing'); cb.append(ob)
    parts['cannons'] = join('cannons', cb)
    # canopy: a glass bubble on the fuselage's spine
    top = lambda y: next((a[2] + (b[2]-a[2])*(y-a[0])/(b[0]-a[0]) for a, b in zip(st, st[1:]) if b[0] <= y <= a[0]), st[0][2])
    loops = []
    for y, h, w in S['canopy']:
        zb = top(y) - .03; loops.append([(w*math.cos(math.pi*k/15), y, zb + (h+.03)*math.sin(math.pi*k/15)) for k in range(16)])
    can = loft('canopy', loops); unwrap(S, R, can, SWATCH['glass']); parts['canopy'] = can
    # propeller and spinner, one part spinning about X (forward)
    Pp = S['prop']; bits = []
    prof = [(Pp['y']+Pp['spinner_len']*f, Pp['spinner_r']*math.sqrt(max(0, 1-f*f))*1.0 + .004) for f in [i/10 for i in range(11)]]
    sp = loft('prop', [[(r*math.cos(2*math.pi*k/24), y, r*math.sin(2*math.pi*k/24)) for k in range(24)] for y, r in prof]); bits.append(sp)
    for bl in range(Pp['blades']):
        ang = 2*math.pi*bl/Pp['blades']; radial = Vector((math.sin(ang), 0, math.cos(ang))); tang = Vector((math.cos(ang), 0, -math.sin(ang))); axial = Vector((0, 1, 0))
        loops = []
        for i in range(13):
            f = i/12; r = Pp['spinner_r']*.8 + (Pp['radius']-Pp['spinner_r']*.8)*f
            c = Pp['chord']*(.55 + .45*math.sin(math.pi*min(1, f*1.25)))*(1 - .7*max(0, f-.85)/.15)
            phi = math.atan(Pp['pitch']/(2*math.pi*r))
            cv = tang*math.cos(phi) + axial*math.sin(phi); nv = -tang*math.sin(phi) + axial*math.cos(phi)
            hub = Vector((0, Pp['y']-.02, 0))
            loops.append([hub + radial*r + cv*((x-.35)*c) + nv*(z*c) for x, z in section(.10 - .05*f, .0, 0, 1, 10)])
        bits.append(loft('prop', loops))
    prop = join('prop', bits); unwrap(S, R, prop, 'prop'); pivot(prop, (0, Pp['y'], 0), (0, 1, 0), (0, 0, 1)); parts['prop'] = prop
    # main gear, each leg folding about X (forward), outward into the wing
    G = S['gear']
    for name, side in (('gear_r', 1), ('gear_l', -1)):
        topp = Vector((side*G['top_x'], G['top'][0], G['top'][1])); wc = Vector((side*G['track']/2, G['wheel_y'], G['wheel_z']))
        leg = cylinder(name, topp, wc + Vector((-side*.06, 0, 0)), .045, 10); unwrap(S, R, leg, SWATCH['metal'])
        wh = cylinder(name, wc - Vector((G['wheel_w']/2, 0, 0)), wc + Vector((G['wheel_w']/2, 0, 0)), G['wheel_r'], 20); unwrap(S, R, wh, SWATCH['tyre'])
        door = box(name, (side*(G['top_x'] + (G['track']/2 - G['top_x'])*.5) + side*.08, G['wheel_y']-.05, (G['top'][1]+G['wheel_z'])/2 + .1), (.03, .42, abs(G['wheel_z']-G['top'][1])*.75), .95)
        unwrap(S, R, door, 'side')
        g = join(name, [leg, wh, door]); pivot(g, topp, (0, side, 0), (0, 0, 1)); parts[name] = g
    # smooth shading, one material, no double sides
    im, rgb = paint(S, R); mat, glass = materials(S, im)
    for k, o in parts.items():
        o['rabblings_slug'] = S['slug']; o.data.materials.clear(); o.data.materials.append(glass if k == 'canopy' else mat)
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        try: bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38))
        except Exception: bpy.ops.object.shade_smooth()
    root = bpy.data.objects.new(S['slug'], None); COL.objects.link(root); root['rabblings_slug'] = S['slug']; root.empty_display_size = 1
    for o in parts.values(): o.parent = root
    return root, parts, rgb

# ------------------------------------------------------------------ checks and export
def tris(o):
    dg = bpy.context.evaluated_depsgraph_get(); me = o.evaluated_get(dg).to_mesh()
    n = sum(len(p.vertices)-2 for p in me.polygons); o.evaluated_get(dg).to_mesh_clear(); return n

def check(S, root, parts):
    want = ['body', 'prop', 'aileron_l', 'aileron_r', 'elevator', 'rudder', 'flaps', 'gear_l', 'gear_r', 'canopy', 'cannons']
    missing = [w for w in want if w not in parts]
    pts = [o.matrix_world @ Vector(c) for o in parts.values() for c in o.bound_box]
    xs = [p.x for p in pts]; ys = [p.y for p in pts]
    span = max(xs)-min(xs); length = max(ys)-min(ys)
    nose = parts['prop'].matrix_world.translation.y > parts['rudder'].matrix_world.translation.y
    n = sum(tris(o) for o in parts.values())
    ok = not missing and abs(span-S['span']) < .08*S['span'] and nose and 15000 <= n <= 40000
    print(f"  span {span:.2f} m (wanted {S['span']}), length {length:.2f} m (wanted {S['length']}), nose along +Y: {nose}, "
          f"triangles {n}, parts missing: {missing or 'none'}  ->  {'OK' if ok else 'NOT OK'}")
    return ok, n

def export(S, root, parts, folder):
    os.makedirs(folder, exist_ok=True)
    def go(path):
        bpy.ops.object.select_all(action='DESELECT'); root.select_set(True)
        for o in parts.values(): o.select_set(True)
        bpy.context.view_layer.objects.active = root
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
                                  export_materials='EXPORT', export_cameras=False, export_lights=False, export_animations=False,
                                  export_image_format='JPEG', export_jpeg_quality=88)   # the paint as a JPEG inside: a much smaller file
    go(os.path.join(folder, S['slug']+'.glb'))
    total = sum(tris(o) for o in parts.values())                    # the far copy: the same parts, fewer triangles
    mods = [(o, o.modifiers.new('lod1', 'DECIMATE')) for o in parts.values()]
    r = 5000/total                                                  # Blender's count runs about a fifth over what the file holds
    for _ in range(6):                                              # small parts keep more than asked: aim again until near 4,000
        for o, m in mods: m.ratio = max(.05, min(1, r))
        got = sum(tris(o) for o in parts.values())
        if 4300 <= got <= 5600: break
        r *= 5000/max(got, 1)
    print('  lod1 triangles', sum(tris(o) for o in parts.values()))
    go(os.path.join(folder, S['slug']+'_lod1.glb'))
    for o, m in mods: o.modifiers.remove(m)

def folder_out():
    f = os.environ.get('RABBLINGS_EXPORT')
    if f: return f
    if bpy.data.filepath: return os.path.join(os.path.dirname(bpy.data.filepath), 'rabblings-models')
    return os.path.join(os.path.expanduser('~'), 'rabblings-models')

def run(S):
    print('Building', S['name'])
    root, parts, rgb = build(S)
    ok, n = check(S, root, parts)
    out = folder_out()
    if not ok: print('  Not exported: fix the numbers above first.'); return root, parts
    export(S, root, parts, out)
    im = bpy.data.images[S['slug']+'-paint']; im.filepath_raw = os.path.join(out, S['slug']+'.png'); im.file_format = 'PNG'; im.save()
    print('  Written to', out); return root, parts

if __name__ == '__main__':
    import sys
    want = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    for S in ([SPITFIRE_IX, BF109G] if not want else [{'spitfire': SPITFIRE_IX, 'bf109g': BF109G}[w] for w in want]):
        run(S)
