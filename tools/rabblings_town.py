"""Rabblings Engine: the town kit for Blender (5.x): what stands on and round the houses of a frontier town on another planet. Our own code and our own designs
(after Gemini's sheets "town-objects-a", "town-objects-b", made for Rabblings, 1 January 2027).

  python3 tools/rabblings_town.py [out folder]      -> town-kit.glb

One unit is one dot of a game with 16 x 16 dot squares, so a thing that fits a square is 16 wide. Front (south, to the eye) is -Y, up +Z. Each piece is a node of
its own with its origin in the middle of its foot; the engine puts them where the map has them (render/town3d.js). One picture for all."""
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rabblings_parts import *
OUT = next((a for a in sys.argv[1:] if not a.startswith('-')), os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'art', 'town'))
WHITE = 2   # this kit's third colour is off-white, the second accent yellow
TINT_ = [(.33, .345, .35), (.07, .075, .085), (.66, .65, .60), (.62, .36, .05)]; YELLOW = 3
at = {}; n = 0
def piece(name):
    """each is made a little way off from the others, so that none darkens another"""
    global n; o = ((n % 5) * 40 - 80, (n // 5) * 40 - 60, 0); n += 1; p = Part(name, o); at[name] = o
    class Q:
        def __getattr__(s, k):
            f = getattr(p, k)
            def g(a, b, *r, **q):
                v = lambda t: tuple(t[i] + o[i] for i in range(3)); return f(v(a), v(b) if k == 'tube' else b, *r, **q)
            return g
    return p, Q()
made = []
def dome(name, r, h, mast=False):
    p, q = piece(name); made.append(p); q.tube((0, 0, 0), (0, 0, 2.2), r * 1.18, r * 1.1, YELLOW, 8, .25); q.tube((0, 0, 2.2), (0, 0, 2.7), r * 1.0, r * .98, DARK, 24, .05)
    b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=20, v_segments=12, radius=r * .96)
    bmesh.ops.delete(b, geom=[v for v in b.verts if v.co.z < -.01], context='VERTS')
    for v in b.verts: v.co.z *= h / r
    for f in b.faces: f.smooth = True
    p.add(b, Matrix.Translation(Vector(p.o) + Vector((0, 0, 2.6))), GLASS, keep=True)
    for i in range(8):
        a = i / 8 * math.tau; last = None
        for j in range(7):
            e = j / 6 * math.pi / 2; c = (math.cos(a) * math.cos(e) * r * .98, math.sin(a) * math.cos(e) * r * .98, 2.6 + math.sin(e) * h * 1.02)
            if last: q.tube(last, c, .16, None, STEEL, 5, 0)
            last = c
        q.box((math.cos(a + .39) * r * 1.1, math.sin(a + .39) * r * 1.1, 1.1), (1.1, 1.1, 2.3), DARK, (0, 0, math.degrees(a + .39)), .15)
    if mast: q.tube((0, 0, h + 2), (0, 0, h + 8), .5, .2, STEEL, 8); q.box((0, 0, h + 6), (2.2, .2, .2), DARK, bevel=0)
def dish(name, r, high):
    p, q = piece(name); made.append(p); q.tube((0, 0, 0), (0, 0, high * .35), r * .55, r * .4, STEEL, 12, .15); q.box((0, .2, high * .6), (r * .45, r * .5, high * .6), DARK, (14, 0, 0), .15)
    b = bmesh.new(); rows = []; d = Matrix.Rotation(math.radians(52), 4, 'X') ; d = Matrix.Translation((0, -.1, high)) @ Matrix.Rotation(math.radians(28), 4, 'Z') @ d; N = 24
    for s, back in ((1, 0), (-1, .35)):
        for j in range(5): rows.append([b.verts.new(d @ Vector((math.cos(i / N * math.tau) * r * max(j, .02) / 4, math.sin(i / N * math.tau) * r * max(j, .02) / 4, (j / 4) ** 2 * r * .32 - back))) for i in range(N)])
    for A, B, f in [(rows[j], rows[j + 1], 1) for j in range(4)] + [(rows[j + 5], rows[j + 6], 0) for j in range(4)] + [(rows[4], rows[9], 1)]:
        for i in range(N): t = (A[i], B[i], B[(i + 1) % N], A[(i + 1) % N]); b.faces.new(t if f else t[::-1]).smooth = True
    p.add(b, Matrix.Translation(Vector(p.o)), WHITE, keep=True); tip = d @ Vector((0, 0, r * .75))
    for a in (0, 2.1, 4.2): q.tube(tuple(d @ Vector((math.cos(a) * r * .8, math.sin(a) * r * .8, r * .2))), tuple(tip), .1, None, DARK, 5, 0)
    q.tube(tuple(d @ Vector((0, 0, r * .6))), tuple(d @ Vector((0, 0, r * .85))), .35, None, STEEL, 8)
dome('dome', 5.4, 4.4); dome('dome_mast', 5.4, 4.4, True); dish('dish', 5, 5.5); dish('dish_big', 15, 14)
p, q = piece('box'); made.append(p); q.box((0, 0, 1.9), (8, 7, 3.8), STEEL, bevel=.5)
for x in (-2, 2): q.tube((x, 0, 3.7), (x, 0, 4.3), 1.6, 1.5, DARK, 14, .1); q.box((x, 0, 4.35), (2.8, .3, .12), WHITE, bevel=0)
for i in range(4): q.box((0, -3.55, .9 + i * .7), (6, .25, .28), DARK, (25, 0, 0), 0)
q.box((4.2, 1.5, 1.2), (.8, 2.4, 2), YELLOW, bevel=.15)
p, q = piece('vents'); made.append(p)
for x, y in ((-3, 2), (2.6, -2.4)): q.tube((x, y, 0), (x, y, 2.6), 1.9, 1.7, STEEL, 14, .2); q.tube((x, y, 2.4), (x + 2.6, y - .6, 4.4), 1.45, 1.55, WHITE, 14, 0, .78); q.tube((x, y, 0), (x, y, .5), 2.4, 2.4, DARK, 14, .1)
p, q = piece('crane'); made.append(p); q.box((-3, 2, 1.2), (5, 5, 2.4), STEEL, bevel=.3); q.tube((-3, 2, 2), (-3, 2, 8.5), 1, .8, YELLOW, 10); q.box((1, 2, 8.6), (12.5, 1.1, 1.1), YELLOW, bevel=.15); q.box((-4.4, 2, 7.6), (2, 1.8, 1.8), DARK, bevel=.2); q.tube((6, 2, 8.2), (6, 2, 4.4), .12, None, DARK, 5, 0); q.box((6, 2, 4.1), (.9, .9, .8), STEEL, bevel=.1)
p, q = piece('pipes'); made.append(p); q.box((-3.6, 2.6, 1.5), (4.6, 5, 3), STEEL, bevel=.35); q.tube((2.8, 3, 0), (2.8, 3, 4.2), 2.1, 2.1, WHITE, 16, .4); q.tube((2.8, 3, 1.6), (2.8, 3, 2), 2.25, 2.25, YELLOW, 16, .05)
for z, y in ((1, -2), (1.1, -3.6), (1, -5.2)): q.tube((-6.5, y, z), (6.5, y, z), .5, .5, STEEL if y != -3.6 else YELLOW, 8, 0)
for x in (-4, 0, 4): q.box((x, -3.6, .5), (.6, 4.6, 1), DARK, bevel=.1)
q.tube((-3.6, 0, 1.2), (-3.6, -2, 1), .5, .5, STEEL, 8, 0); q.tube((5, 0, .9), (5, -2, 1), .5, .5, STEEL, 8, 0)
# the fence's post, after the original's: a heavy concrete wedge, its back upright, its front sloping to the eye at 45 degrees, a dark cap, a slot and two sunk vents
p, q = piece('pylon'); made.append(p)
b = bmesh.new(); prof = [(6.4, 0), (6.4, 11), (1.2, 11), (-6.6, 3.2), (-6.6, 0)]; rows = [[b.verts.new((k * (6.6 - z * .11), y, z)) for y, z in prof] for k in (-1, 1)]
b.faces.new(rows[0]); b.faces.new(rows[1][::-1])
for a in range(5): b.faces.new((rows[0][a], rows[1][a], rows[1][(a + 1) % 5], rows[0][(a + 1) % 5]))
bmesh.ops.recalc_face_normals(b, faces=b.faces[:]); bmesh.ops.bevel(b, geom=b.edges[:], offset=.5, segments=2, affect='EDGES'); p.add(b, Matrix.Translation(Vector(p.o)), STEEL)
q.box((0, 3.8, 11.5), (11, 6, 1.5), DARK, bevel=.35); q.box((0, 3.8, 12.3), (7, 3.4, .5), STEEL, bevel=.15)
h = math.sqrt(.5); on = lambda x, up, out: (x, -2.7 + (up - out) * h, 7.1 + (up + out) * h)
q.box(on(0, 3.5, .05), (6.4, .9, .5), DARK, (45, 0, 0), .1)
for x in (-2.55, 2.55):
    q.box(on(x, -1, .05), (4, 4.9, .7), WHITE, (45, 0, 0), .2); q.box(on(x, -1, .3), (3.1, 4, .5), DARK, (45, 0, 0), .05)
    for k in range(3): q.box(on(x, -2.2 + k * 1.25, .5), (3, .3, .4), STEEL, (20, 0, 0), .04)
for x in (-5.6, 5.6):
    for up in (-4.3, 4.2): q.tube(on(x * (.98 if up < 0 else .84), up, -.1), on(x * (.98 if up < 0 else .84), up, .3), .38, .34, DARK, 6, .05)
q.box((0, -.1, .75), (14.2, 13.9, 1.5), DARK, bevel=.2)
for k in range(5):
    x = -5.6 + k * 2.8; q.box((x, -7.02, .75), (1.15, .2, 1.45), YELLOW, (0, 32, 0), .02)
    for sx in (-1, 1): q.box((sx * 7.08, x, .75), (.2, 1.15, 1.45), YELLOW, (-32, 0, 0), .02)
# its insulators, two to a side, one over the other; each on the side its arcs come from, and none where there is no fence
RING = (4.3, 8.1)
def insulator(name, f):
    """f(d, z): the place d out from the post's middle, z up"""
    p, q = piece(name); made.append(p)
    for z in RING:
        t = lambda a, b_, r0, r1, m, n=14, bv=.08: q.tube(f(a, z), f(b_, z), r0, r1, m, n, bv)
        e = 2.2 if name == 'insul_s' and z > 6 else 5.2
        t(e, 7.9, .62, .62, STEEL, 10); t(5.9, 6.35, 1.75, 1.75, DARK, 16); t(6.35, 6.75, 1.2, 1.2, WHITE, 16); t(6.75, 7.2, 1.55, 1.55, DARK, 16); t(7.2, 7.5, 1.0, 1.0, WHITE, 16); t(7.5, 8.05, .8, .55, GLASS, 12)
insulator('insul_e', lambda d, z: (d, 2.5, z)); insulator('insul_w', lambda d, z: (-d, 2.5, z)); insulator('insul_n', lambda d, z: (0, d, z)); insulator('insul_s', lambda d, z: (0, -d, z))
p, q = piece('tent'); made.append(p); q.tube((0, 0, 0), (0, 0, .8), 6.8, 6.8, DARK, 8, .1); q.tube((0, 0, .8), (0, 0, 8.4), 6.5, .5, WHITE, 8, 0); q.tube((0, 0, 8), (0, 0, 10.5), .15, .1, DARK, 5, 0); q.box((0, -5.2, 2), (2.6, .6, 3), DARK, (-38, 0, 0), .05)
p, q = piece('bunker'); made.append(p); q.box((0, 0, 2.3), (12.5, 11.5, 4.6), STEEL, bevel=1.1, top=.78); q.box((0, -5.1, 2.2), (7.4, .8, 1), DARK, bevel=.1); q.box((1.6, 1, 4.9), (4.4, 4, 1), STEEL, bevel=.3); q.tube((-3, 2, 4.4), (-3, 2, 6), .8, .7, DARK, 10)
p, q = piece('door'); made.append(p); q.box((0, -.2, 4.1), (10.4, 1.6, 8.2), DARK, bevel=.3); q.box((0, -.9, 3.6), (7, .6, 7), STEEL, bevel=.1); q.box((0, -1.2, 3.6), (.25, .2, 6.8), DARK, bevel=0)
for x in (-4.3, 4.3): q.box((x, -1.1, 3.9), (1, .9, 7.6), YELLOW, bevel=.15)
q.box((0, -1.6, 8.5), (11, 3.2, .8), WHITE, bevel=.2); q.box((0, -1.25, 7.55), (7.2, .3, .6), GLASS, bevel=.05)
for x in (-1.9, 1.9): q.box((x, -1.25, 4.6), (2.4, .2, 2.2), GLASS, bevel=.05)
q.box((0, -2.6, .2), (9.6, 4, .4), STEEL, bevel=.1)
p, q = piece('vault'); made.append(p)   # a length of glass vault on a yellow kerb, a square long, running east and west
q.box((0, 0, .7), (16, 15, 1.4), YELLOW, bevel=.15)
b = bmesh.new(); N = 12; A = [[b.verts.new((x, -math.cos(i / N * math.pi) * 6.6, math.sin(i / N * math.pi) * 5 + 1.3)) for i in range(N + 1)] for x in (-8, 8)]
for i in range(N): b.faces.new((A[0][i], A[1][i], A[1][i + 1], A[0][i + 1])).smooth = True
p.add(b, Matrix.Translation(Vector(p.o)), GLASS, keep=True)
for x in (-7.9, 0, 7.9):
    for i in range(8):
        a, c = (i / 8 * math.pi, (i + 1) / 8 * math.pi); f = lambda t: (x, -math.cos(t) * 6.7, math.sin(t) * 5.1 + 1.3); q.tube(f(a), f(c), .22, None, STEEL, 5, 0)
p, q = piece('gate'); made.append(p); q.box((0, 2, 6.5), (16, 9, 1), WHITE, (18, 0, 0), .2)
for i in range(4): q.box((-6 + i * 4, 1.8, 6.75), (2, 9.1, 1), YELLOW, (18, 0, 0), .1)
for x in (-7, 7): q.tube((x, -3, 0), (x, -3, 5.4), .4, .4, STEEL, 8)
objs = [p.done() for p in made]
for o in objs: print(o.name, triangles([o]))
bake(objs, 'town-kit', 1024, TINT_, (.08, .27, .46), False, 2.4, (('X', 4.1, .5), ('Y', 4.1, .5), ('Z', 3.1, .35)))
show(((-.5, -1, .9),), 'kit', (0, 0, 4), 205, 1400)
for o in objs: o.location = (0, 0, 0)
save(os.path.join(OUT, 'town-kit.glb'))
