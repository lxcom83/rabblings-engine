"""Rabblings Engine: walking machines for Blender (5.x). Our own code and our own design (Gemini's design sheets "machine-scout-bird-legs" and "machine-missile-raider", made for Rabblings,
1 January 2027, gave the proportions; no machine of any other game was used).

  python3 tools/rabblings_mech.py [out folder]      -> mech-scout.glb, mech-raider.glb (and, with RABBLINGS_SHOW=folder, pictures of them)

Metres; in Blender the front is +Y, up +Z (so -Z and +Y in the game). The origin is on the ground between the feet. Parts that move are nodes of their own:
  hips > torso > gun_l, gun_r          the torso turns about its up axis, the guns about their X axis
  hips > thigh_l > shin_l > foot_l     (and _r) each turning about its X axis through its own origin: hip, knee, ankle
One painted picture (1024, baked here: paint, panel lines, worn edges, grime in the corners) and a second material, "glass"."""
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rabblings_parts import *
OUT = next((a for a in sys.argv[1:] if not a.startswith('-')), os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'battletech', 'models'))

def scout():
    """small, quick, a cockpit on two bird's legs"""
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
    return [p.done() for p in [hips, torso, *guns, *legs]]

def raider():
    """squat, man-shaped, missiles in its chest and on its right arm"""
    hips = Part('hips', (0, 0, 4.55)); hips.box((0, 0, 4.75), (1.9, 1.5, .8), bevel=.16, top=1.1); hips.box((0, .55, 4.35), (.85, .7, 1.1), bevel=.14, top=1.3); hips.box((0, -.6, 4.4), (.9, .5, .9), bevel=.12)
    hips.tube((0, 0, 5.0), (0, 0, 5.5), .8, .8, DARK, 18)
    for k in (-1, 1): hips.tube((k * .6, 0, 4.5), (k * 1.3, 0, 4.5), .42, .42, DARK, 14); hips.box((k * 1.1, .1, 4.95), (.7, 1.3, .5), bevel=.1, rot=(0, k * 18, 0))
    torso = Part('torso', (0, 0, 5.4), hips); torso.box((0, 0, 5.75), (1.9, 1.6, .7), DARK, bevel=.15); torso.box((0, .1, 5.95), (2.1, 1.9, .3), bevel=.1)
    torso.box((0, 0, 7.05), (3.1, 2.3, 2.1), bevel=.38, top=1.02, front=.86); torso.box((0, .2, 8.1), (2.7, 1.9, .5), bevel=.18, top=.8)
    for k in (-1, 1):
        torso.box((k * .98, 1.1, 7.45), (.95, .5, .8), bevel=.14, rot=(-12, 0, k * -14)); torso.box((k * 1.0, 1.2, 6.72), (.9, .42, .62), BLUE, (10, 0, k * -14), .12); torso.tube((k * 1.05, 1.1, 6.15), (k * 1.05, 1.42, 6.15), .26, .24, STEEL, 14, 0, .7)
        torso.box((k * .78, -1.45, 7.4), (1.0, .9, 1.9), bevel=.18); torso.box((k * .78, -1.95, 7.05), (.7, .16, .8), DARK, bevel=.03)
        for i in range(4): torso.box((k * .78, -2.02, 6.78 + i * .19), (.66, .1, .09), STEEL, (28, 0, 0), 0)
        torso.box((k * .78, -1.45, 8.42), (.7, .6, .2), DARK, bevel=.05); torso.tube((k * .78, -1.1, 6.35), (k * .78, -1.95, 6.2), .27, .3, DARK, 12, 0, .75); torso.box((k * 1.35, -.1, 8.3), (.5, 1.1, .5), DARK, bevel=.08)
    torso.box((0, -1.3, 7.3), (.7, .6, 1.7), bevel=.14)
    # the chest's missiles: an eight-sided orange ring and nineteen tubes
    torso.tube((0, .95, 6.95), (0, 1.5, 6.95), .92, .84, ORANGE, 8, .07); torso.tube((0, 1.3, 6.95), (0, 1.54, 6.95), .66, .66, DARK, 8, .02)
    for n, r in ((1, 0), (6, .25), (12, .5)):
        for i in range(n): a = i / n * math.tau; torso.tube((math.cos(a) * r, 1.4, 6.95 + math.sin(a) * r), (math.cos(a) * r, 1.6, 6.95 + math.sin(a) * r), .095, .095, STEEL, 6, 0, .7)
    # the head: a helmet round a big glass face
    b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=20, v_segments=12, radius=1)
    for v in b.verts: v.co = Vector((v.co.x * .88, v.co.y * .98, v.co.z * .9))
    for f in b.faces: c = f.calc_center_median(); f.smooth = True; f.material_index = GLASS if c.y > .28 and -.5 < c.z < .56 and abs(c.x) < .74 else STEEL
    edges = [e for e in b.edges if sum(f.material_index == GLASS for f in e.link_faces) == 1]; rim = [(e.verts[0].co.copy(), e.verts[1].co.copy()) for e in edges]
    o = Vector((0, .32, 8.75)); base = len(torso.bm.faces); mi = [f.material_index for f in b.faces]; b.transform(Matrix.Translation(o)); me = bpy.data.meshes.new('h'); b.to_mesh(me); b.free(); torso.bm.from_mesh(me); bpy.data.meshes.remove(me)
    for a, c in rim: torso.tube(tuple(o + a * 1.02), tuple(o + c * 1.02), .075, None, ORANGE if (a.z + c.z) < -.2 else STEEL, 6, 0)
    torso.box((0, .2, 9.66), (.6, 1.3, .22), bevel=.07); torso.box((0, .75, 9.62), (.34, .36, .2), BLUE, (-22, 0, 0), .04); torso.tube((0, 0, 8.0), (0, .2, 8.4), .95, .9, DARK, 20)
    for k in (-1, 1): torso.tube((k * .84, .25, 8.7), (k * 1.0, .25, 8.7), .3, .28, STEEL, 14)
    arms = []
    for k, s in ((-1, 'l'), (1, 'r')):
        X = k * 2.2; up = Part('arm_' + s, (k * 1.9, 0, 7.75), torso); up.disc((k * 1.75, .1, 7.7), .5, .5, n=12); R = rot_((0, k * 14, 0)); O = Vector((X - k * .02, 0, 8.0)); g = lambda c, size, mat, b, **q: up.box(tuple(O + R @ Vector((k * c[0], c[1], c[2]))), size, mat, (0, k * 14, 0), b, **q)
        g((0, 0, 0), (1.3, 1.75, 1.3), STEEL, .28, top=.82, seg=2); g((.02, 0, -.6), (1.38, 1.82, .17), ORANGE, .05); g((-.57, 0, .02), (.15, 1.72, 1.22), ORANGE, .05); g((.48, 0, .34), (.2, .8, .42), BLUE, .04); g((.1, 0, -.78), (.95, 1.3, .25), DARK, .06)
        bar(up, (X + k * .1, 0, 7.4), (X + k * .2, -.1, 6.35), .72, .8, .66); E = (X + k * .22, -.1, 6.1); up.disc(E, .4, .72, n=12)
        lo = Part('gun_' + s, E, up); x = E[0]; bar(lo, (x, -.05, 5.95), (x + k * .04, .35, 4.6), .95, 1.05, .9, bevel=.14); lo.box((x + k * .05, .36, 4.72), (1.08, 1.06, .4), ORANGE, (-16, 0, 0), .08)
        lo.box((x + k * .5, .1, 5.5), (.14, .5, .8), BLUE, (-16, 0, 0), .03); lo.box((x, .48, 4.2), (.62, .66, .56), DARK, (-10, 0, 0), .1)
        for i in range(4): lo.box((x - .24 + i * .16, .78, 4.0), (.13, .2, .5), STEEL, (24, 0, 0), .03); lo.box((x - .24 + i * .16, .66, 3.76), (.12, .3, .16), STEEL, (0, 0, 0), .03)
        lo.box((x - k * .38, .55, 4.1), (.16, .3, .44), STEEL, (-20, 0, 0), .03)
        if k > 0:   # the arm's own cluster, along the forearm, its mouth forward and down
            a, c = Vector((x + .78, -.1, 5.95)), Vector((x + .8, .42, 4.35)); lo.tube(a, c, .46, .46, STEEL, 16); d = (c - a).normalized(); lo.tube(tuple(c - d * .1), tuple(c + d * .06), .38, .38, DARK, 16, .01); u = Vector((1, 0, 0)); w = d.cross(u).normalized()
            for n, r in ((1, 0), (6, .23)):
                for i in range(n): t = i / n * math.tau; q = c + u * math.cos(t) * r + w * math.sin(t) * r; lo.tube(tuple(q), tuple(q + d * .12), .09, .09, STEEL, 6, 0, .7)
            for t in (.25, .7): q = a.lerp(c, t); lo.tube(tuple(q - d * .08), tuple(q + d * .08), .5, .5, DARK, 16, .02)
        arms += [up, lo]
    legs = []
    for k, s in ((-1, 'l'), (1, 'r')):
        X = k * 1.18; H, N, A = (X, 0, 4.5), (X, .12, 2.62), (X, -.1, .72); t = Part('thigh_' + s, H, hips); t.disc(H, .5, .8, n=12); bar(t, (X, .05, 4.35), (X, .12, 2.95), 1.05, 1.3, 1.0, bevel=.16); t.box((X + k * .5, 0, 3.8), (.16, .8, .9), DARK, bevel=.04); t.disc(N, .44, .92, n=14)
        h = Part('shin_' + s, N, t); h.box((X, .62, 2.72), (.86, .46, .95), BLUE, (-6, 0, 0), .15); h.box((X, .72, 2.2), (.7, .3, .18), ORANGE, (-6, 0, 0), .04); bar(h, (X, .06, 2.45), (X, -.08, .95), 1.05, 1.15, 1.35, bevel=.17); h.box((X, .58, 1.45), (.72, .3, .9), bevel=.1, rot=(-10, 0, 0)); h.box((X, .72, 1.1), (.56, .16, .18), ORANGE, (-10, 0, 0), .03); h.box((X, -.72, 1.85), (.72, .36, 1.0), bevel=.1); h.box((X, -.92, 1.9), (.5, .1, .5), DARK, bevel=.02); h.disc(A, .36, 1.1, n=14)
        f = Part('foot_' + s, A, h); f.box((X, .0, .5), (1.05, 1.5, .55), bevel=.14, top=.8); f.box((X, .15, .2), (1.15, 2.1, .38), DARK, bevel=.08)
        for i in (-1, 1): f.box((X + i * .31, 1.15, .3), (.52, .95, .5), STEEL, (-8, 0, i * -6), .12, front=.7)
        f.box((X, -.95, .32), (.95, .5, .55), bevel=.13)
        legs += [t, h, f]
    return [p.done() for p in [hips, torso, *arms, *legs]]

WHICH = os.environ.get('RABBLINGS_MECH', 'scout raider').split()
for name, make in (('scout', scout), ('raider', raider)):
    if name not in WHICH: continue
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    objs = make(); print(name, 'triangles', triangles(objs)); bake(objs, 'mech-' + name); save(os.path.join(OUT, 'mech-' + name + '.glb')); show(((0, 1, .05), (-1, 0, .05), (0, -1, .05), (-.8, 1, .8)), name, (0, .2, 4.8), 11.5)
