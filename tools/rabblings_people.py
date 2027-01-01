"""Rabblings Engine: small people for Blender (5.x), for games seen from above. Our own code and design (Gemini's sheets "person-hero-red", "-friends-blue", "-raider-grey" and
"-townsfolk", made for Rabblings, gave clothes and colours).

  python3 tools/rabblings_people.py [out folder]      -> person-hero.glb, person-friend.glb, person-raider.glb, person-town.glb

Stocky on purpose: on a map they are 8 dots high. The same nodes as the walking machines (rabblings_mech.py), so the engine walks them the same way; gun_r is the right forearm."""
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rabblings_parts import *
from rabblings_parts import STEEL as COAT, DARK as BOOT, ORANGE as SKIN, BLUE as CLOTH, GLASS as HAIR
OUT = next((a for a in sys.argv[1:] if not a.startswith('-')), os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'battletech', 'models'))
# coat, boots and straps, skin, trousers, and the fifth colour: hair, helmet or visor
LOOK = dict(hero=[(.62, .05, .04), (.05, .055, .07), (.72, .42, .28), (.5, .045, .04), (.035, .022, .018)], friend=[(.05, .13, .5), (.06, .065, .075), (.72, .42, .28), (.045, .10, .38), (.5, .53, .56)],
            raider=[(.27, .30, .33), (.07, .065, .06), (.30, .14, .05), (.15, .14, .12), (.03, .05, .08)], town=[(.25, .28, .31), (.10, .11, .12), (.72, .42, .28), (.05, .12, .28), (.06, .035, .022)])

def person(kind):
    gun, helmet, coat = kind != 'town', kind in ('friend', 'raider'), kind == 'town'
    hips = Part('hips', (0, 0, 1.68)); hips.box((0, 0, 1.72), (.66, .44, .3), CLOTH, bevel=.07); hips.box((0, 0, 1.9), (.72, .5, .12), BOOT, bevel=.03); hips.box((0, .26, 1.9), (.16, .05, .1), SKIN, bevel=.01)
    for k in (-1, 1): hips.box((k * .3, .2, 1.84), (.2, .16, .2), BOOT, bevel=.03)
    torso = Part('torso', (0, 0, 1.92), hips); torso.box((0, 0, 2.26), (.76, .48, .72), COAT, bevel=.11, top=1.1); torso.box((0, 0, 2.6), (.72, .42, .14), COAT, bevel=.05, top=.7)
    if coat:
        torso.box((0, .22, 2.24), (.26, .08, .7), CLOTH, bevel=.02); torso.box((0, -.02, 2.68), (.52, .42, .16), COAT, bevel=.05, top=1.15)
        for k in (-1, 1): hips.box((k * .2, 0, 1.38), (.4, .56, .82), COAT, (0, k * 3, 0), .07, top=.85)
    else:
        for k in (-1, 1): torso.box((k * .2, .01, 2.34), (.09, .54, .62), BOOT, bevel=.015)
        torso.box((0, .25, 2.36), (.4, .06, .09), BOOT, bevel=.01)
    if kind == 'friend': torso.box((0, -.34, 2.34), (.5, .26, .56), BOOT, bevel=.07)
    if kind == 'raider': torso.box((0, -.3, 2.36), (.54, .22, .6), COAT, bevel=.07); torso.box((0, .24, 2.42), (.6, .12, .34), COAT, bevel=.06); torso.box((0, .27, 2.12), (.34, .06, .1), SKIN, bevel=.01)
    torso.tube((0, 0, 2.6), (0, .01, 2.8), .13, .13, SKIN if kind != 'raider' else BOOT, 10)
    b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=16, v_segments=11, radius=1)   # the head: face in front, hair or helmet over and behind
    for f in b.faces:
        c = f.calc_center_median(); f.smooth = True; front = abs(math.atan2(c.x, c.y))
        if kind == 'raider': f.material_index = HAIR if front < 1.05 and -.3 < c.z < .42 else COAT
        elif kind == 'friend': f.material_index = SKIN if front < 1.0 and c.z < .34 else HAIR
        else: f.material_index = SKIN if (front < 1.15 and c.z < .5) or c.z < -.45 else HAIR
    for v in b.verts: v.co = Vector((v.co.x * .32, v.co.y * .34, v.co.z * .36 + (.02 if v.co.z > 0 else 0)))
    b.transform(Matrix.Translation((0, .02, 3.05))); me = bpy.data.meshes.new('h'); b.to_mesh(me); b.free(); torso.bm.from_mesh(me); bpy.data.meshes.remove(me)
    if helmet: torso.tube((0, .03, 3.1), (0, .05, 3.18), .38, .36, HAIR if kind == 'friend' else COAT, 16, .02)
    if kind == 'raider': torso.box((0, .02, 3.42), (.12, .44, .06), SKIN, bevel=.02)
    if not helmet: torso.box((0, .06, 3.34), (.44, .42, .14), HAIR, (8, 0, 0), .06); torso.box((.1, .3, 3.26), (.3, .12, .12), HAIR, (20, 0, 10), .04)
    if kind != 'raider':
        for k in (-1, 1): torso.box((k * .12, .345, 3.07), (.055, .03, .06), BOOT, bevel=0)
    arms = []
    for k, s in ((-1, 'l'), (1, 'r')):
        X = k * .5; up = Part('arm_' + s, (k * .46, 0, 2.52), torso); up.tube((X, 0, 2.58), (X + k * .03, -.02, 2.14), .145, .125, COAT, 10, .03); up.box((X, 0, 2.56), (.3, .32, .22), COAT, (0, k * 14, 0), .08)
        E = (X + k * .03, -.02, 2.12); lo = Part('gun_' + s, E, up); x = E[0]; lo.tube((x, -.02, 2.16), (x, .05, 1.72), .125, .105, COAT, 10, .03); lo.box((x, .07, 1.62), (.15, .17, .2), SKIN if kind in ('hero', 'town') else BOOT, bevel=.05)
        if gun and k > 0: lo.box((x, .12, 1.55), (.1, .2, .5), BOOT, bevel=.02); lo.tube((x, .12, 1.35), (x, .12, .92), .035, .035, BOOT, 8, 0); lo.box((x, .24, 1.62), (.07, .14, .2), BOOT, (14, 0, 0), .01); lo.box((x, .1, 1.95), (.08, .16, .3), BOOT, bevel=.02)
        arms += [up, lo]
    legs = []
    for k, s in ((-1, 'l'), (1, 'r')):
        X = k * .2; H, N, A = (X, 0, 1.64), (X, .03, .92), (X, -.02, .2); t = Part('thigh_' + s, H, hips); t.tube((X, 0, 1.72), (X, .03, .9), .2, .16, CLOTH, 12, .03); h = Part('shin_' + s, N, t); h.tube((X, .03, .98), (X, -.02, .5), .165, .15, CLOTH, 12, .03); h.tube((X, 0, .56), (X, -.02, .16), .165, .15, BOOT, 12, .03)
        if kind == 'raider': h.box((X, .15, .88), (.24, .1, .28), COAT, bevel=.04); h.box((X, .14, .5), (.22, .08, .42), COAT, bevel=.03)
        f = Part('foot_' + s, A, h); f.box((X, .08, .1), (.25, .52, .2), BOOT, bevel=.06, top=.8); legs += [t, h, f]
    return [p.done() for p in [hips, torso, *arms, *legs]]

for kind in os.environ.get('RABBLINGS_PEOPLE', 'hero friend raider town').split():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    objs = person(kind); print(kind, 'triangles', triangles(objs)); bake(objs, 'person-' + kind, size=512, tint=LOOK[kind][:4], glass=LOOK[kind][4], mud_=False, unit=.4, panels=(), gap=.014); save(os.path.join(OUT, 'person-' + kind + '.glb')); show(((0, 1, .05), (-1, 0, .05), (0, -1, .05), (-.8, 1, .8)), kind, (0, 0, 1.7), 4.4)
