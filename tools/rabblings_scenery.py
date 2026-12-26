"""Rabblings Engine: a scenery builder for Blender (5.x). Our own code and our own models.

Builds the countryside's models for the flight games, low-poly and made to be drawn thousands of times (flight/scatter.js):
  trees      oak, beech, poplar, pine, orchard tree, a shell-blasted stump, and a 10 m hedge piece laid end to end
  village    two cottages, a farmhouse, a barn, a terrace of three, a church with a steeple, a shop
  airfield   a canvas Bessonneau hangar, a wooden hangar, a Nissen hut, a steel hangar, a control tower, a windsock, a fuel tank
  military   a sandbagged gun pit
Each model is written as <kind>.glb holding its meshes: <kind> (near), <kind>_lod1 (the far copy) and, for a building,
<kind>_wreck (walls broken down, the roof fallen in, scorched; a church without its steeple, a hangar fallen in, a tank
burst open). A tree's wreck is the shell-blasted stump. All of them share one paint picture, scenery.jpg (1024 x 1024: a
sheet of swatches, walls with their windows and doors painted on, roof tiles, slates, planks, leaves); it is not packed
into the .glb files, so it is fetched once. index.json lists the models with their sizes and triangle counts.

Run it from a terminal:  python3 tools/rabblings_scenery.py            (Blender as a Python module, as here)
                    or:  blender -b -P tools/rabblings_scenery.py --
  then: oak church ...   only those kinds;   sheet   also render a contact sheet of them all (Cycles, CPU, small)
The files go to flight/models/scenery/ beside this tool, or to the folder in RABBLINGS_EXPORT.

The engine's rules, as for the planes (tools/rabblings_plane.py):
  - metres; in Blender the front is +Y and the top +Z (exported Y-up, so in the game the front faces -Z)
  - a building's origin is at its middle on the ground; a tree's (and the windsock's) at the foot of its trunk
  - one material, one shared picture; doors and windows are paint, not geometry; only the wrecks are seen from inside
  - a far copy of each (_lod1) of a tenth or so of the triangles
  - checked before export: its size against the numbers below, its triangles against its budget; a model far off is not written
A colour per corner (COLOR_0) darkens the underside of the crowns and the foot of the walls: a cheap shade. """
import bpy, bmesh, math, os, random, json, sys
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
OUT = os.environ.get('RABBLINGS_EXPORT') or os.path.normpath(os.path.join(HERE, '..', 'flight', 'models', 'scenery'))

# ------------------------------------------------------------------ what each model should be
# size: (across X, front to back Y, height Z) in metres; tris: (lowest, highest) near; far: the same for the far copy
T_TREE, T_BLD, F_TREE, F_BLD = (60, 300), (50, 600), (12, 40), (10, 60)
SPECS = {
    'tree-oak':      {'size': (13, 13, 15),     'tris': T_TREE, 'far': F_TREE, 'group': 'tree', 'about': 'an oak, a rounded clumpy crown'},
    'tree-beech':    {'size': (10, 10, 19),     'tris': T_TREE, 'far': F_TREE, 'group': 'tree', 'about': 'a beech, taller and more upright'},
    'tree-poplar':   {'size': (4.4, 4.4, 22),   'tris': T_TREE, 'far': F_TREE, 'group': 'tree', 'about': 'a poplar, tall and thin, for roadsides'},
    'tree-pine':     {'size': (6.5, 6.5, 17),   'tris': T_TREE, 'far': F_TREE, 'group': 'tree', 'about': 'a pine or fir, a cone in tiers'},
    'tree-orchard':  {'size': (5, 5, 5),        'tris': T_TREE, 'far': F_TREE, 'group': 'tree', 'about': 'a small round orchard tree'},
    'tree-stump':    {'size': (1.7, 1.2, 6.6),  'tris': (40, 300), 'far': (8, 40), 'group': 'tree', 'about': 'a shell-blasted dead stump; every tree\'s wreck'},
    'hedge':         {'size': (10.4, 2.4, 2.6), 'tris': T_TREE, 'far': (10, 40), 'group': 'tree', 'about': 'a 10 m piece of hedgerow, laid end to end along X'},
    'cottage':       {'size': (7.8, 6.2, 6.4),  'tris': T_BLD, 'far': F_BLD, 'group': 'village', 'about': 'a small cottage, white walls, red tiles'},
    'cottage-b':     {'size': (7.8, 6.2, 6.4),  'tris': T_BLD, 'far': F_BLD, 'group': 'village', 'about': 'the cottage in cream with grey slates'},
    'farmhouse':     {'size': (14.6, 7.8, 10.4),'tris': T_BLD, 'far': F_BLD, 'group': 'village', 'about': 'a two-storey farmhouse with a wing'},
    'barn':          {'size': (21, 13.4, 9.8),  'tris': T_BLD, 'far': F_BLD, 'group': 'village', 'about': 'a tarred timber barn with a lean-to'},
    'terrace':       {'size': (18.6, 8.6, 9.6), 'tris': T_BLD, 'far': F_BLD, 'group': 'village', 'about': 'a terrace row of three houses'},
    'church':        {'size': (33.4, 12.8, 31), 'tris': T_BLD, 'far': (16, 60), 'group': 'village', 'about': 'a village church with a tower and steeple'},
    'shop':          {'size': (7.6, 11.4, 9.6),   'tris': T_BLD, 'far': F_BLD, 'group': 'village', 'about': 'a shop, gable to the street'},
    'hangar-canvas': {'size': (20.6, 24, 8.5),  'tris': T_BLD, 'far': F_BLD, 'group': 'airfield', 'about': 'a canvas Bessonneau hangar (WWI)'},
    'hangar-wood':   {'size': (31.4, 30, 10.2), 'tris': T_BLD, 'far': F_BLD, 'group': 'airfield', 'about': 'a wooden hangar with a curved roof'},
    'nissen':        {'size': (5.7, 12.6, 3.2), 'tris': T_BLD, 'far': F_BLD, 'group': 'airfield', 'about': 'a Nissen hut'},
    'hangar-steel':  {'size': (52.2, 45.2, 12.6),'tris': T_BLD, 'far': F_BLD, 'group': 'airfield', 'about': 'a large steel hangar (WWII)'},
    'control-tower': {'size': (11.4, 11.3, 9.9),'tris': T_BLD, 'far': F_BLD, 'group': 'airfield', 'about': 'a two-storey control tower'},
    'windsock':      {'size': (3.8, 1.0, 8.6),  'tris': (40, 600), 'far': (8, 60), 'group': 'airfield', 'about': 'a windsock on its pole (the origin at the pole)'},
    'fuel-tank':     {'size': (8.4, 8.8, 7.2),  'tris': T_BLD, 'far': F_BLD, 'group': 'airfield', 'about': 'a round fuel tank'},
    'gun-pit':       {'size': (7.2, 7.2, 2.4),  'tris': T_BLD, 'far': F_BLD, 'group': 'military', 'about': 'a sandbagged gun pit with its gun'},
}
FOOT = {'windsock'}          # origin at the foot of a pole, not the middle
# the wrecks: walls broken off between lo and hi metres, roof faces dropped (roofs) and a few fallen in, rubble heaps
WRECK = {'cottage': (.8, 2.4, True), 'cottage-b': (.8, 2.4, True), 'farmhouse': (1.2, 4.2, True), 'barn': (.6, 3.0, True),
         'terrace': (1.2, 4.6, True), 'church': (2.0, 5.8, True), 'shop': (1.2, 4.2, True), 'hangar-canvas': (.4, 1.8, False),
         'hangar-wood': (1.0, 3.6, False), 'nissen': (.6, 1.6, False), 'hangar-steel': (1.5, 4.5, False), 'control-tower': (1.6, 4.6, True),
         'windsock': (1.6, 3.2, False), 'fuel-tank': (1.4, 4.0, False), 'gun-pit': (.4, .8, False)}
ROOFS = {'roof_red', 'roof_brown', 'roof_slate', 'lead', 'glazed', 'black', 'corrugated'}

# ------------------------------------------------------------------ the paint: one sheet of swatches
SZ, CELL = 1024, 128
INSET = 4 / SZ               # keep clear of a swatch's edge, so its neighbours do not bleed in
LAYOUT = [  # name, cells across, cells up
    ('front1', 2, 1), ('front1c', 2, 1), ('front2', 2, 1), ('front2c', 2, 1), ('barn_front', 2, 1), ('barn_side', 2, 1),
    ('church_side', 2, 1), ('hangar_steel', 2, 1), ('hangar_wood', 2, 1), ('canvas_front', 2, 1), ('ctower', 2, 1), ('terrace_back', 2, 1),
    ('shop', 1, 1), ('side', 1, 1), ('sidec', 1, 1), ('church_end', 1, 1), ('tower_face', 1, 1), ('nissen_end', 1, 1), ('glazed', 1, 1),
    ('wall_white', 1, 1), ('wall_cream', 1, 1), ('brick', 1, 1), ('stone', 1, 1), ('planks', 1, 1), ('planks_tar', 1, 1),
    ('roof_red', 1, 1), ('roof_brown', 1, 1), ('roof_slate', 1, 1), ('lead', 1, 1), ('corrugated', 1, 1), ('canvas', 1, 1), ('steel', 1, 1),
    ('concrete', 1, 1), ('leaf_dark', 1, 1), ('leaf_olive', 1, 1), ('leaf_mid', 1, 1), ('leaf_pine', 1, 1), ('leaf_hedge', 1, 1), ('leaf_orchard', 1, 1),
    ('bark', 1, 1), ('bark_grey', 1, 1), ('deadwood', 1, 1), ('sandbag', 1, 1), ('earth', 1, 1), ('sock', 1, 1), ('tank_white', 1, 1),
    ('metal', 1, 1), ('gun_green', 1, 1), ('timber', 1, 1), ('black', 1, 1), ('rubble', 1, 1), ('ash', 1, 1)]
CELLS = {}; SWID = {}
def pack():
    used = [[False]*8 for _ in range(8)]
    for name, cw, ch in LAYOUT:
        done = False
        for r in range(8-ch+1):
            for c in range(8-cw+1):
                if all(not used[r+j][c+i] for i in range(cw) for j in range(ch)):
                    for i in range(cw):
                        for j in range(ch): used[r+j][c+i] = True
                    CELLS[name] = (c, r, cw, ch); done = True; break
            if done: break
        assert done, 'no room on the sheet for ' + name
        SWID[name] = len(SWID)
pack()
SWNAME = {v: k for k, v in SWID.items()}
def uvbox(name):
    c, r, cw, ch = CELLS[name]
    return (c*CELL/SZ + INSET, r*CELL/SZ + INSET, (c+cw)*CELL/SZ - INSET, (r+ch)*CELL/SZ - INSET)

def paint_sheet(seed=1918):
    import numpy as np
    rng = np.random.default_rng(seed)
    img = np.zeros((SZ, SZ, 3), np.float32)
    def noise(h, w, cells, s):
        g = np.random.default_rng(s).standard_normal((cells+1, cells+1)).astype(np.float32)
        ys = np.linspace(0, cells-.001, h); xs = np.linspace(0, cells-.001, w)
        y0 = ys.astype(int); x0 = xs.astype(int); fy = (ys-y0)[:, None]; fx = (xs-x0)[None, :]
        fy = fy*fy*(3-2*fy); fx = fx*fx*(3-2*fx)
        a = g[y0][:, x0]; b = g[y0][:, x0+1]; c = g[y0+1][:, x0]; d = g[y0+1][:, x0+1]
        return (a*(1-fx)+b*fx)*(1-fy) + (c*(1-fx)+d*fx)*fy
    col = lambda *c: np.array(c, np.float32)/255
    def block(name):
        c, r, cw, ch = CELLS[name]; return img[r*CELL:(r+ch)*CELL, c*CELL:(c+cw)*CELL]
    def rect(B, u0, v0, u1, v1, colour):    # in the block's own 0..1 (v up: row 0 is the bottom)
        H, W = B.shape[:2]; B[int(v0*H):max(int(v0*H)+1, int(v1*H)), int(u0*W):max(int(u0*W)+1, int(u1*W))] = colour
    def grain(B, amt, cells, s):
        B *= (1 + amt*noise(B.shape[0], B.shape[1], cells, s))[..., None]
    def fill(name, c, amt=.05, cells=16):
        B = block(name); B[:] = c; grain(B, amt, cells, SWID[name]*7+1); grain(B, amt*.6, 64, SWID[name]*7+2); return B
    WHITE, CREAM = col(232, 228, 214), col(226, 210, 172)
    GLASS, FRAME = col(46, 56, 66), col(238, 238, 232)
    def window(B, u0, v0, u1, v1, frame=FRAME, bars=True):
        rect(B, u0, v0-.02, u1, v0, col(200, 196, 186))                    # the sill
        rect(B, u0, v0, u1, v1, frame)
        H, W = B.shape[:2]; fu = 2/W; fv = 2/H
        rect(B, u0+fu, v0+fv, u1-fu, v1-fv, GLASS)
        rect(B, u0+fu, v1-(v1-v0)*.35, u1-fu, v1-fv, GLASS*1.35)          # the sky in the top panes
        if bars:
            m = (u0+u1)/2; rect(B, m-fu/2, v0, m+fu/2, v1, frame); mv = (v0+v1)/2; rect(B, u0, mv-fv/2, u1, mv+fv/2, frame)
    def door(B, u0, u1, v1, c=col(46, 62, 48)):
        rect(B, u0-.006, 0, u1+.006, v1+.02, FRAME*.9); rect(B, u0, 0, u1, v1, c)
        rect(B, u0+(u1-u0)*.7, v1*.45, u0+(u1-u0)*.8, v1*.5, col(200, 180, 90))   # the handle
    def wall(name, base):
        B = block(name); B[:] = base; grain(B, .035, 12, SWID[name]); grain(B, .03, 90, SWID[name]+50)
        H = B.shape[0]; B[:int(H*.06)] *= .82                               # the damp course at the foot
        return B
    # ----- the houses' fronts
    for nm, base in (('front1', WHITE), ('front1c', CREAM)):
        B = wall(nm, base); door(B, .45, .55, .74, col(46, 62, 48) if nm == 'front1' else col(110, 40, 36))
        window(B, .13, .34, .31, .80); window(B, .69, .34, .87, .80)
    for nm, base in (('front2', WHITE), ('front2c', CREAM)):
        B = wall(nm, base); door(B, .455, .545, .40, col(40, 52, 70) if nm == 'front2' else col(46, 62, 48))
        window(B, .14, .13, .30, .40); window(B, .70, .13, .86, .40)
        for u in (.14, .42, .70): window(B, u, .58, u+.16, .86)
    B = wall('terrace_back', WHITE); window(B, .20, .14, .30, .38); window(B, .70, .14, .80, .38); window(B, .40, .60, .60, .84)
    for nm, base in (('side', WHITE), ('sidec', CREAM)):
        B = wall(nm, base); window(B, .40, .30, .60, .62)
    B = wall('shop', WHITE)                                                 # the shop front: a sign, a window, a door; rooms above
    rect(B, .04, .40, .96, .50, col(34, 58, 46))
    for u in np.arange(.14, .84, .07): rect(B, u, .43, u+.04, .47, col(220, 200, 130))
    rect(B, .06, .06, .62, .38, FRAME); rect(B, .08, .08, .60, .36, GLASS); rect(B, .08, .26, .60, .36, GLASS*1.4); rect(B, .33, .06, .345, .38, FRAME)
    door(B, .70, .86, .38, col(34, 58, 46)); window(B, .12, .62, .36, .86); window(B, .60, .62, .84, .86)
    # ----- barn, church, hangars, tower
    def planks(name, base, w=7, amt=.12):
        B = block(name); B[:] = base; H, W = B.shape[:2]
        for x in range(0, W, w):
            B[:, x:x+w] *= 1 + amt*rng.standard_normal(); B[:, x] *= .55
        grain(B, .08, 40, SWID[name]+3); return B
    B = planks('barn_front', col(62, 52, 44), 6)
    rect(B, .30, 0, .70, .82, col(94, 74, 52)); rect(B, .497, 0, .503, .82, col(40, 32, 26))
    for a in (.30, .50):                                                    # the braces of the two doors
        for t in np.linspace(0, 1, 40): rect(B, a+.2*t-.004, .82*t, a+.2*t+.004, .82*t+.02, col(70, 56, 40))
    window(B, .10, .52, .18, .70, col(150, 140, 120), False)
    B = planks('barn_side', col(62, 52, 44), 6); window(B, .2, .5, .27, .66, col(150, 140, 120), False); window(B, .73, .5, .8, .66, col(150, 140, 120), False)
    planks('planks', col(110, 86, 60), 7); planks('planks_tar', col(58, 50, 44), 6); planks('timber', col(132, 104, 72), 9, .08)
    def stones(name, base, course=9):
        B = block(name); B[:] = base; H, W = B.shape[:2]
        for y in range(0, H, course):
            x = int(rng.integers(0, 12))
            while x < W:
                L = int(rng.integers(9, 20)); B[y:y+course, x:x+L] *= 1 + .07*rng.standard_normal(); B[y:y+course, x] *= .78; x += L
            B[y] *= .78
        grain(B, .05, 24, SWID[name]); return B
    stones('stone', col(170, 164, 148))
    B = stones('church_side', col(170, 164, 148), 8)
    for u in (.16, .46, .76):                                               # tall pointed windows
        rect(B, u, .22, u+.08, .70, col(70, 66, 60)); rect(B, u+.008, .23, u+.072, .69, col(60, 72, 92))
        for t in np.linspace(0, 1, 12): rect(B, u+.04*t, .70, u+.08-.04*t, .70+.10*t+.01, col(60, 72, 92))
    rect(B, .02, 0, .98, .04, col(130, 124, 110))
    B = stones('church_end', col(170, 164, 148), 8); rect(B, .34, .20, .66, .66, col(70, 66, 60)); rect(B, .36, .22, .64, .64, col(60, 72, 92))
    for t in np.linspace(0, 1, 16): rect(B, .34+.16*t, .66, .66-.16*t, .66+.16*t+.01, col(60, 72, 92))
    rect(B, .49, .22, .51, .80, col(70, 66, 60)); door(B, .42, .58, .16, col(84, 50, 36))
    B = stones('tower_face', col(166, 160, 144), 9)
    rect(B, .38, .74, .62, .92, col(36, 34, 32))
    for v in (.78, .82, .86): rect(B, .38, v, .62, v+.012, col(120, 114, 100))
    yy, xx = np.mgrid[0:CELL, 0:CELL]; d = np.hypot(xx-64, yy-CELL*.56); B[d < 11] = col(236, 232, 220); B[(d < 12.5) & (d >= 11)] = col(60, 60, 60)
    B[(abs(xx-64) < 1.2) & (yy > CELL*.56) & (yy < CELL*.56+8)] = col(30, 30, 30); B[(abs(yy-CELL*.56) < 1.2) & (xx > 64) & (xx < 70)] = col(30, 30, 30)
    rect(B, .44, .2, .56, .46, col(60, 72, 92))
    def steel(name, base):
        B = block(name); B[:] = base; H, W = B.shape[:2]
        for x in range(0, W, 16): B[:, x] *= .8
        for y in range(0, H, 22): B[y] *= .85
        grain(B, .06, 20, SWID[name]); grain(B, .05, 80, SWID[name]+1); return B
    B = steel('hangar_steel', col(104, 110, 108))
    for u in np.linspace(.06, .94, 7): rect(B, u-.003, 0, u+.003, .86, col(56, 60, 60))   # the leaves of the sliding doors
    rect(B, .04, .86, .96, .90, col(70, 74, 72)); rect(B, .02, 0, .98, .02, col(60, 60, 58))
    steel('steel', col(110, 114, 112))
    B = planks('hangar_wood', col(104, 82, 58), 8); rect(B, .08, 0, .92, .78, col(88, 68, 48))
    for u in np.linspace(.08, .92, 7): rect(B, u-.003, 0, u+.003, .78, col(48, 38, 30))
    rect(B, .06, .78, .94, .81, col(60, 46, 34))
    def canvas(name, base):
        B = block(name); B[:] = base; H, W = B.shape[:2]
        for x in range(0, W, 21): B[:, x:x+1] *= .86
        grain(B, .07, 10, SWID[name]); grain(B, .04, 70, SWID[name]+2); return B
    canvas('canvas', col(170, 154, 112))
    B = canvas('canvas_front', col(170, 154, 112)); rect(B, .496, 0, .504, .8, col(70, 60, 44))
    for u in (.30, .40, .60, .70): rect(B, u, 0, u+.004, .7, col(140, 126, 90))   # the curtain's folds
    rect(B, .12, .78, .88, .80, col(130, 116, 84))
    B = wall('ctower', col(226, 226, 220)); window(B, .08, .58, .92, .84, FRAME, False)
    for u in np.linspace(.08, .92, 9): rect(B, u-.003, .58, u+.003, .84, FRAME)
    window(B, .10, .14, .24, .38); window(B, .30, .14, .44, .38); window(B, .76, .14, .90, .38); door(B, .54, .64, .40, col(40, 52, 70))
    rect(B, 0, .48, 1, .52, col(180, 180, 174))
    B = block('glazed'); B[:] = GLASS*1.2
    for u in (0, .32, .65, .97): rect(B, u, 0, u+.03, 1, FRAME)
    rect(B, 0, .0, 1, .1, FRAME)
    # ----- roofs
    def tiles(name, base, row=8, gap=10, amt=.08):
        B = block(name); B[:] = base; H, W = B.shape[:2]
        for y in range(0, H, row):
            off = (y//row) % 2 * gap//2
            for x in range(-off, W, gap):
                B[y:y+row, max(0, x):x+gap] *= 1 + amt*rng.standard_normal()
                if x >= 0: B[y:y+row, x] *= .8
            B[y:y+2] *= .62                                                 # the shadow under each row
        grain(B, .05, 14, SWID[name]); return B
    tiles('roof_red', col(150, 66, 46)); tiles('roof_brown', col(122, 74, 52)); tiles('roof_slate', col(80, 84, 92), 6, 9, .1)
    fill('lead', col(96, 100, 104), .04)
    xs = np.arange(CELL)
    B = block('corrugated'); B[:] = col(118, 122, 118); B *= (1 + .12*np.sin(xs*2*math.pi/4))[None, :, None]; grain(B, .07, 12, 5)
    B = block('nissen_end'); B[:] = col(118, 122, 118); B *= (1 + .1*np.sin(xs*2*math.pi/4))[None, :, None]; grain(B, .06, 12, 6)
    door(B, .42, .58, .55, col(70, 76, 64)); window(B, .16, .30, .30, .50); window(B, .70, .30, .84, .50)
    fill('concrete', col(150, 148, 140), .05); fill('earth', col(92, 76, 58), .12)
    fill('metal', col(58, 60, 60), .05); fill('gun_green', col(74, 82, 58), .06); fill('black', col(22, 22, 22), .02)
    B = fill('rubble', col(120, 112, 100), .18, 30); B[noise(CELL, CELL, 40, 77) > .9] *= .5; B[noise(CELL, CELL, 36, 78) > 1.1] = col(150, 80, 60)
    B = fill('ash', col(40, 36, 32), .25, 24); B[noise(CELL, CELL, 30, 79) > 1.2] = col(70, 64, 56)
    B = fill('tank_white', col(206, 206, 198), .03); B *= (1 - .06*np.sin(xs*2*math.pi/16))[None, :, None]
    B = block('sock'); B[:] = col(232, 112, 32)
    for i in range(5):
        if i % 2: rect(B, i/5, 0, (i+1)/5, 1, col(238, 236, 228))
    # ----- the bricks, plaster
    B = block('brick'); B[:] = col(150, 80, 60); H, W = B.shape[:2]
    for y in range(0, H, 5):
        off = (y//5) % 2 * 6
        for x in range(-off, W, 12): B[y:y+5, max(0, x):x+12] *= 1 + .08*rng.standard_normal(); B[y:y+5, max(0, x)] = col(180, 170, 150)
        B[y] = col(180, 170, 150)
    wall('wall_white', WHITE); wall('wall_cream', CREAM)
    # ----- leaves: clumps of light and dark, so the crowns do not look like plastic
    def leaves(name, base, amt=.30, s=1):
        B = block(name); B[:] = base; H, W = B.shape[:2]
        B *= (1 + amt*.5*noise(H, W, 24, s) + amt*.6*noise(H, W, 56, s+1))[..., None]
        B[noise(H, W, 44, s+2) > 1.0] *= .6; B[noise(H, W, 38, s+3) > 1.0] *= 1.2
        return B
    leaves('leaf_dark', col(40, 56, 30), s=11); leaves('leaf_olive', col(62, 70, 36), s=12); leaves('leaf_mid', col(48, 66, 32), s=13)
    leaves('leaf_pine', col(36, 52, 38), amt=.22, s=14); leaves('leaf_hedge', col(54, 70, 34), s=15); leaves('leaf_orchard', col(78, 96, 44), s=16)
    B = block('leaf_orchard'); B[noise(CELL, CELL, 34, 17) > 1.5] = col(170, 60, 40)   # a few apples
    def bark(name, base):
        B = block(name); B[:] = base; H, W = B.shape[:2]
        B *= (1 + .25*noise(W, H, 40, SWID[name]).T)[..., None]; grain(B, .06, 50, 3); return B   # streaks running up the trunk
    bark('bark', col(78, 62, 48)); bark('bark_grey', col(120, 116, 106))
    B = bark('deadwood', col(96, 84, 70)); B[:int(CELL*.12)] *= .7; B[int(CELL*.85):] *= .45   # charred at the broken top
    B = block('sandbag'); B[:] = col(150, 134, 98); H, W = B.shape[:2]
    for y in range(0, H, 10):
        off = (y//10) % 2 * 9
        for x in range(-off, W, 18):
            x0 = max(0, x); w = min(x+18, W) - x0
            if w <= 0: continue
            yy, xx = np.mgrid[0:min(10, H-y), 0:w]
            B[y:y+10, x0:x0+w] *= ((1 + .06*rng.standard_normal()) * (1 - .15*((yy/9-.5)**2*4) - .1*((xx/max(w-1, 1)-.5)**2*4)))[..., None]
    grain(B, .05, 30, 9)
    img *= (1 + .02*rng.standard_normal((SZ, SZ)).astype(np.float32))[..., None]
    return np.clip(img, 0, 1)

def sheet_image(img):
    import numpy as np
    rgba = np.concatenate([img, np.ones((SZ, SZ, 1), np.float32)], axis=2)
    im = bpy.data.images.get('rab-scenery') or bpy.data.images.new('rab-scenery', SZ, SZ)
    im.pixels.foreach_set(rgba.ravel()); im.update(); return im

# ------------------------------------------------------------------ building a mesh
class Mesh:
    """faces gathered into one bmesh, each with its swatch's UVs, its swatch's number and a shade per corner"""
    def __init__(s, shade=None):
        s.bm = bmesh.new(); s.uv = s.bm.loops.layers.uv.new('UVMap'); s.col = s.bm.loops.layers.float_color.new('Col'); s.sw = s.bm.faces.layers.int.new('sw')
        s.shade = shade or (lambda p: .80 + .20*min(1.0, max(0.0, p.z/1.6)))     # walls darker at the foot
        s.far = False                                                            # a far copy: roof slabs are only their tops
    def face(s, pts, sw, out=None, uv=None, smooth=False, shade=None):
        pts = [Vector(p) for p in pts]
        n = Vector((0, 0, 0))
        for i in range(len(pts)):                                            # Newell's normal, from the order given
            a, b = pts[i], pts[(i+1) % len(pts)]; n += Vector(((a.y-b.y)*(a.z+b.z), (a.z-b.z)*(a.x+b.x), (a.x-b.x)*(a.y+b.y)))
        if out is not None and n.dot(Vector(out)) < 0:
            pts = pts[::-1]; n = -n
            if uv: uv = uv[::-1]
        if n.length < 1e-9: return None
        n.normalize()
        if uv is None: uv = fit_uv(pts, n)
        u0, v0, u1, v1 = uvbox(sw)
        try: f = s.bm.faces.new([s.bm.verts.new(p) for p in pts])
        except ValueError: return None
        f.smooth = smooth; f[s.sw] = SWID[sw]
        sh = shade or s.shade
        for l, (a, b) in zip(f.loops, uv):
            l[s.uv].uv = (u0 + (u1-u0)*min(1, max(0, a)), v0 + (v1-v0)*min(1, max(0, b)))
            k = sh(l.vert.co); l[s.col] = (k, k, k, 1)
        return f
    def quad(s, a, b, c, d, sw, out=None, uv=None):   # a b c d: bottom left, bottom right, top right, top left, seen from outside
        return s.face([a, b, c, d], sw, out, uv or [(0, 0), (1, 0), (1, 1), (0, 1)])
    def box(s, x0, y0, z0, x1, y1, z1, sw, sides=None, top=None, bottom=False, front=None):
        """a box; sw for its walls (sides: a face's own swatch, or None to leave it out), top for its lid"""
        walls = {'+y': ((x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1)), '-y': ((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)),
                 '+x': ((x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)), '-x': ((x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1))}
        outs = {'+y': (0, 1, 0), '-y': (0, -1, 0), '+x': (1, 0, 0), '-x': (-1, 0, 0)}
        for k, q in walls.items():
            w = (sides or {}).get(k, front if k == '+y' and front else sw)
            if w: s.quad(*q, w, outs[k])
        if top: s.face([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], top, (0, 0, 1))
        if bottom: s.face([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)], bottom, (0, 0, -1))
    def slab(s, pts_top, thick, sw, edge=None):
        """a roof slab: the top face (4 points, the eave first), its underside and edges: a closed thin plate"""
        top = [Vector(p) for p in pts_top]; n = (top[1]-top[0]).cross(top[3]-top[0]).normalized()
        if n.z < 0: n = -n
        bot = [p - n*thick for p in top]
        s.quad(top[0], top[1], top[2], top[3], sw, n)
        if s.far: return
        s.quad(bot[1], bot[0], bot[3], bot[2], edge or sw, -n)
        c = sum(top, Vector())/4
        for i in range(4):
            a, b = top[i], top[(i+1) % 4]; A, B = bot[i], bot[(i+1) % 4]; o = ((a+b)/2 - c); o -= n*o.dot(n)
            s.face([A, B, b, a], edge or sw, o)
    def cyl(s, cx, cy, z0, z1, r0, r1, n, sw, top=None, bottom=None, start=0.0):
        """a ring of quads round an upright axis, its UVs wrapped once round"""
        ring = lambda z, r, a: (cx + r*math.cos(a), cy + r*math.sin(a), z)
        for i in range(n):
            a0 = start + 2*math.pi*i/n; a1 = start + 2*math.pi*(i+1)/n; mid = (a0+a1)/2
            p = [ring(z0, r0, a0), ring(z0, r0, a1), ring(z1, r1, a1), ring(z1, r1, a0)]
            s.face(p, sw, (math.cos(mid), math.sin(mid), 0), [(i/n, 0), ((i+1)/n, 0), ((i+1)/n, 1), (i/n, 1)])
        if top: s.face([ring(z1, r1, start + 2*math.pi*i/n) for i in range(n)], top, (0, 0, 1))
        if bottom: s.face([ring(z0, r0, start + 2*math.pi*i/n) for i in range(n)], bottom, (0, 0, -1))
    def blob(s, c, radii, sub, sw, seed, jitter=.18, shade=None, squash_bottom=.0):
        """a lumpy ball (an icosphere pushed about), smooth-shaded: a tree's crown, a heap of rubble"""
        rnd = random.Random(seed); tb = bmesh.new(); bmesh.ops.create_icosphere(tb, subdivisions=sub, radius=1.0)
        for v in tb.verts:
            k = 1 + jitter*(rnd.random()*2-1); p = v.co*k
            if p.z < 0: p.z *= (1-squash_bottom)
            v.co = Vector((c[0] + p.x*radii[0], c[1] + p.y*radii[1], c[2] + p.z*radii[2]))
        zs = [v.co.z for v in tb.verts]; z0, z1 = min(zs), max(zs)
        vm = {v: s.bm.verts.new(v.co) for v in tb.verts}
        u0, v0, u1, v1 = uvbox(sw)
        sh = shade or (lambda p: .52 + .48*((p.z-z0)/(z1-z0+1e-6))**.8)
        for f in tb.faces:
            nf = s.bm.faces.new([vm[v] for v in f.verts]); nf.smooth = True; nf[s.sw] = SWID[sw]
            for l in nf.loops:
                p = l.vert.co; b = (p.z-z0)/(z1-z0+1e-6)
                a = .5 + ((p.x-c[0])*.7 + (p.y-c[1])*.7)/(2.8*max(radii[0], radii[1]))   # seen from the side, across the crown: no seam
                l[s.uv].uv = (u0 + (u1-u0)*min(1, max(0, a)), v0 + (v1-v0)*(.05+.9*b))
                k = sh(p)*(1 + .08*(rnd.random()*2-1)); l[s.col] = (k, k, k, 1)
        tb.free()
    def tris(s): return sum(len(f.verts)-2 for f in s.bm.faces)
    def to_object(s, name, mat, col):
        me = bpy.data.meshes.new(name); s.bm.normal_update(); s.bm.to_mesh(me); s.bm.free()
        if me.color_attributes: me.color_attributes.active_color = me.color_attributes['Col']; me.color_attributes.render_color_index = me.color_attributes.active_color_index
        if 'sw' in me.attributes: me.attributes.remove(me.attributes['sw'])
        me.materials.append(mat)
        ob = bpy.data.objects.new(name, me); col.objects.link(ob); ob['rabblings_scenery'] = name; return ob

def fit_uv(pts, n):
    u = Vector((0, 0, 1)).cross(n)
    if u.length < 1e-4: u = Vector((1, 0, 0)) if n.z > 0 else Vector((-1, 0, 0))
    u.normalize(); v = n.cross(u).normalized()
    us = [p.dot(u) for p in pts]; vs = [p.dot(v) for p in pts]
    a0, a1, b0, b1 = min(us), max(us), min(vs), max(vs)
    return [((x-a0)/(a1-a0+1e-9), (y-b0)/(b1-b0+1e-9)) for x, y in zip(us, vs)]

def reswatch(m, f, frm, to, swap=False):
    """move a face's UVs from one swatch to another (the same place in it); only a face of that swatch"""
    if f[m.sw] != SWID[frm]: return
    u0, v0, u1, v1 = uvbox(frm); U0, V0, U1, V1 = uvbox(to)
    for l in f.loops:
        a = (l[m.uv].uv[0]-u0)/(u1-u0); b = (l[m.uv].uv[1]-v0)/(v1-v0)
        if swap: a, b = b, a
        l[m.uv].uv = (U0+(U1-U0)*a, V0+(V1-V0)*b)
    f[m.sw] = SWID[to]

# ------------------------------------------------------------------ shapes shared by the buildings
def gable_house(m, w, d, h, rise, walls, roof, over=.35, thick=.18, x=0.0, y=0.0, z=0.0, ridge='x', ends=None, front=None, back=None, gable_sw=None):
    """walls (a box with no lid) and a pitched roof. ridge 'x': the ridge runs along X, the gables at the X ends.
    walls: the plain swatch; front/back: the +Y / -Y faces' own; ends: the gable ends' own"""
    x0, x1, y0, y1 = x-w/2, x+w/2, y-d/2, y+d/2
    m.box(x0, y0, z, x1, y1, z+h, walls, sides={'+y': front or walls, '-y': back or walls, '+x': ends or walls, '-x': ends or walls})
    if ridge == 'x':
        for xe, o in ((x1, 1), (x0, -1)):                                     # the gable triangles
            m.face([(xe, y0 if o > 0 else y1, z+h), (xe, y1 if o > 0 else y0, z+h), (xe, y, z+h+rise)], gable_sw or walls, (o, 0, 0))
        e = rise*over/(d/2)                                                   # the eaves come down a little as they overhang
        m.slab([(x0-over*.6, y1+over, z+h-e), (x1+over*.6, y1+over, z+h-e), (x1+over*.6, y, z+h+rise), (x0-over*.6, y, z+h+rise)], thick, roof)
        m.slab([(x1+over*.6, y0-over, z+h-e), (x0-over*.6, y0-over, z+h-e), (x0-over*.6, y, z+h+rise), (x1+over*.6, y, z+h+rise)], thick, roof)
    else:
        for ye, o in ((y1, 1), (y0, -1)):
            m.face([(x1 if o > 0 else x0, ye, z+h), (x0 if o > 0 else x1, ye, z+h), (x, ye, z+h+rise)], gable_sw or walls, (0, o, 0))
        e = rise*over/(w/2)
        m.slab([(x1+over, y1+over*.6, z+h-e), (x1+over, y0-over*.6, z+h-e), (x, y0-over*.6, z+h+rise), (x, y1+over*.6, z+h+rise)], thick, roof)
        m.slab([(x0-over, y0-over*.6, z+h-e), (x0-over, y1+over*.6, z+h-e), (x, y1+over*.6, z+h+rise), (x, y0-over*.6, z+h+rise)], thick, roof)

def chimney(m, x, y, z0, z1, s=.6, sw='brick'):
    m.box(x-s/2, y-s/2, z0, x+s/2, y+s/2, z1, sw, top='black')

def profile_hall(m, prof, y0, y1, sides, ends_sw, back_sw=None, sag=None, rings=2, uv_along=False):
    """a shape made by pushing a cross-section along Y (a hangar, a hut): prof is [(x, z)] from one ground corner over
    to the other; sides the swatch for its skin; ends_sw the +Y end's (back_sw the -Y end's). sag(j) draws ring j in."""
    ys = [y0 + (y1-y0)*i/(rings-1) for i in range(rings)]
    cx = sum(p[0] for p in prof)/len(prof)
    def at(x, z, j):
        f = sag(j) if sag else 1.0; return (cx + (x-cx)*f, ys[j], z*f if z > .01 else z)
    for k in range(rings-1):
        for i in range(len(prof)-1):
            (xa, za), (xb, zb) = prof[i], prof[i+1]
            o = ((xa+xb)/2 - cx, 0, (za+zb)/2 + .01)
            uv = [(k/(rings-1), i/(len(prof)-1)), (k/(rings-1), (i+1)/(len(prof)-1)), ((k+1)/(rings-1), (i+1)/(len(prof)-1)), ((k+1)/(rings-1), i/(len(prof)-1))] if uv_along else None
            m.face([at(xa, za, k), at(xb, zb, k), at(xb, zb, k+1), at(xa, za, k+1)], sides, o, uv)
    for yy, o, sw in ((y1, 1, ends_sw), (y0, -1, back_sw or ends_sw)):
        m.face([(x, yy, z) for x, z in prof], sw, (0, o, 0))

# ------------------------------------------------------------------ the trees
def trunk(m, h, r0, r1, sides, sw='bark'):
    for i in range(sides):
        a0 = 2*math.pi*i/sides; a1 = 2*math.pi*(i+1)/sides
        p = [(r0*math.cos(a0), r0*math.sin(a0), -.3), (r0*math.cos(a1), r0*math.sin(a1), -.3), (r1*math.cos(a1), r1*math.sin(a1), h), (r1*math.cos(a0), r1*math.sin(a0), h)]
        m.face(p, sw, (math.cos((a0+a1)/2), math.sin((a0+a1)/2), 0), [(i/sides, 0), ((i+1)/sides, 0), ((i+1)/sides, 1), (i/sides, 1)])
TRUNK_SHADE = lambda p: .55 + .35*min(1.0, max(0.0, p.z/4))

def build_tree(kind, far):
    m = Mesh(TRUNK_SHADE)
    if kind == 'tree-oak':
        if far: trunk(m, 5, .5, .3, 3); m.blob((0, 0, 9.4), (7.4, 7.2, 5.6), 1, 'leaf_dark', 7, .12)
        else:
            trunk(m, 6.5, .55, .28, 6)
            for i, (c, r) in enumerate((((0, 0, 10.0), (5.0, 4.8, 4.4)), ((-2.2, 1.9, 8.2), (3.8, 3.6, 3.2)), ((2.2, -1.9, 7.9), (3.9, 3.8, 3.2)))):
                m.blob(c, r, 2, 'leaf_dark', 11+i, .22, squash_bottom=.25)
    elif kind == 'tree-beech':
        if far: trunk(m, 6, .45, .3, 3, 'bark_grey'); m.blob((0, 0, 11.5), (4.8, 4.8, 7.2), 1, 'leaf_mid', 8, .12)
        else:
            trunk(m, 8, .5, .26, 6, 'bark_grey')
            for i, (c, r) in enumerate((((0, 0, 13.2), (3.6, 3.5, 5.6)), ((-1.4, .8, 9.6), (3.4, 3.2, 3.6)), ((1.5, -.6, 10.4), (3.2, 3.3, 3.6)))):
                m.blob(c, r, 2, 'leaf_mid', 21+i, .2, squash_bottom=.2)
    elif kind == 'tree-poplar':
        if far: trunk(m, 3, .35, .25, 3); m.blob((0, 0, 12.4), (2.1, 2.1, 9.6), 1, 'leaf_olive', 9, .08)
        else:
            trunk(m, 4, .38, .22, 5)
            m.blob((0, 0, 13.6), (2.0, 2.0, 8.4), 2, 'leaf_olive', 31, .14); m.blob((.2, -.1, 7.6), (1.8, 1.8, 4.0), 2, 'leaf_olive', 32, .16)
    elif kind == 'tree-pine':
        sh = lambda p: .5 + .5*min(1.0, max(0.0, (p.z-3)/13))
        tiers = [(3.0, 8.6, 3.2), (6.4, 12.0, 2.5), (9.8, 15.0, 1.8), (13.0, 17.0, 1.0)] if not far else [(3.4, 17.0, 3.2)]
        trunk(m, 4, .35, .25, 5 if not far else 3)
        for t, (z0, z1, r) in enumerate(tiers):
            m.cyl(0, 0, z0, z1, r, .02 if far or t == len(tiers)-1 else r*.12, 8 if not far else 5, 'leaf_pine', bottom='leaf_pine', start=t*.4)
        for f in m.bm.faces:
            if f[m.sw] != SWID['leaf_pine']: continue
            for l in f.loops:
                k = sh(l.vert.co) if f.normal.z > -.5 else .35; l[m.col] = (k, k, k, 1)
    elif kind == 'tree-orchard':
        if far: trunk(m, 1.6, .2, .14, 3); m.blob((0, 0, 3.2), (2.4, 2.4, 1.8), 1, 'leaf_orchard', 10, .12)
        else:
            trunk(m, 2.0, .2, .12, 5)
            m.blob((0, 0, 3.3), (2.3, 2.2, 1.6), 2, 'leaf_orchard', 41, .2, squash_bottom=.2); m.blob((.6, .5, 2.6), (1.4, 1.4, 1.0), 1, 'leaf_orchard', 42, .2)
    elif kind == 'tree-stump':
        rnd = random.Random(5)
        if far: trunk(m, 5.6, .75, .4, 4, 'deadwood')
        else:
            n = 7; rings = [(-.3, .55), (2.2, .42), (4.4, .36)]
            tops = [5.0 + 1.4*rnd.random() for _ in range(n)]
            for k in range(2):
                (za, ra), (zb, rb) = rings[k], rings[k+1]
                for i in range(n):
                    a0, a1 = 2*math.pi*i/n, 2*math.pi*(i+1)/n
                    m.face([(ra*math.cos(a0), ra*math.sin(a0), za), (ra*math.cos(a1), ra*math.sin(a1), za), (rb*math.cos(a1), rb*math.sin(a1), zb), (rb*math.cos(a0), rb*math.sin(a0), zb)],
                           'deadwood', (math.cos(a0+.45), math.sin(a0+.45), 0), [(i/n, k/3), ((i+1)/n, k/3), ((i+1)/n, (k+1)/3), (i/n, (k+1)/3)])
            rb, zb, r2 = .36, 4.4, .22
            for i in range(n):                                                # the splintered top: each side broken off at its own height
                a0, a1 = 2*math.pi*i/n, 2*math.pi*(i+1)/n
                m.face([(rb*math.cos(a0), rb*math.sin(a0), zb), (rb*math.cos(a1), rb*math.sin(a1), zb), (r2*math.cos(a1), r2*math.sin(a1), tops[(i+1) % n]), (r2*math.cos(a0), r2*math.sin(a0), tops[i])],
                       'deadwood', (math.cos(a0+.45), math.sin(a0+.45), 0), [(i/n, .66), ((i+1)/n, .66), ((i+1)/n, 1), (i/n, 1)])
                m.face([(r2*math.cos(a0), r2*math.sin(a0), tops[i]), (r2*math.cos(a1), r2*math.sin(a1), tops[(i+1) % n]), (0, 0, min(tops)-.3)], 'deadwood', (0, 0, 1))
            for (a, z, L) in ((.6, 2.9, 1.1), (3.4, 3.8, .9)):                # two broken branches
                d = Vector((math.cos(a), math.sin(a), .5)).normalized(); base = Vector((0, 0, z)); tip = base + d*L
                u = d.cross(Vector((0, 0, 1))).normalized(); w = d.cross(u).normalized(); r = .12
                ring0 = [base + (u*math.cos(k*math.pi/2) + w*math.sin(k*math.pi/2))*r for k in range(4)]
                ring1 = [tip + (u*math.cos(k*math.pi/2) + w*math.sin(k*math.pi/2))*r*.5 for k in range(4)]
                for k in range(4): m.face([ring0[k], ring0[(k+1) % 4], ring1[(k+1) % 4], ring1[k]], 'deadwood', ((ring0[k]+ring0[(k+1) % 4])/2 - base))
                m.face(ring1, 'deadwood', d)
    elif kind == 'hedge':
        rnd = random.Random(3)
        sec = 3 if far else 12; pr = 4 if far else 8
        m = Mesh(lambda p: .55 + .45*min(1.0, max(0.0, p.z/2.4)))
        rings = []
        for k in range(sec+1):
            x = -5.2 + 10.4*k/sec; ring = []
            for i in range(pr+1):
                a = math.pi*i/pr                                               # from one foot over the top to the other
                bump = 1 + (0 if far else .16*(rnd.random()*2-1)); hgt = 2.3*(1 + (0 if far else .10*math.sin(k*1.7+i)))
                jx = 0 if far or k in (0, sec) else .25*(rnd.random()*2-1)
                ring.append(Vector((x + jx, -math.cos(a)*1.15*bump, (math.sin(a)*hgt*bump if 0 < i < pr else 0) + (0 if i in (0, pr) else .1))))
            rings.append(ring)
        for k in range(sec):
            for i in range(pr):
                a, b, c, d = rings[k][i], rings[k+1][i], rings[k+1][i+1], rings[k][i+1]
                m.face([a, b, c, d], 'leaf_hedge', ((a+c)/2 - Vector(((a.x+c.x)/2, 0, .3))), [(k/sec, i/pr), ((k+1)/sec, i/pr), ((k+1)/sec, (i+1)/pr), (k/sec, (i+1)/pr)], smooth=True)
        for ring, o in ((rings[0], -1), (rings[-1], 1)): m.face(ring, 'leaf_hedge', (o, 0, 0))
        bmesh.ops.remove_doubles(m.bm, verts=m.bm.verts, dist=1e-4)              # welded, so its lumps shade smooth
    return m

# ------------------------------------------------------------------ the buildings
def build_building(kind, far):
    m = Mesh(); m.far = far
    if kind in ('cottage', 'cottage-b'):
        b = kind == 'cottage-b'; wall = 'wall_cream' if b else 'wall_white'; roof = 'roof_slate' if b else 'roof_red'
        gable_house(m, 7.0, 5.4, 2.8, 2.9, wall, roof, front='front1c' if b else 'front1', back='sidec' if b else 'side', ends=wall)
        if not far:
            chimney(m, (-2.9 if not b else 2.9), 0, 3.6, 6.3)
            xa, xb = (-1.4, 1.0) if not b else (-.4, 2.0)
            m.box(xa, -3.8, 0, xb, -2.7, 2.1, wall, sides={'+y': None})               # a lean-to at the back
            m.slab([(xa-.2, -3.95, 2.0), (xb+.2, -3.95, 2.0), (xb+.2, -2.7, 2.6), (xa-.2, -2.7, 2.6)], .12, roof)
    elif kind == 'farmhouse':
        gable_house(m, 9.6, 6.8, 5.6, 3.6, 'wall_white', 'roof_brown', front='front2', back='side', ends='wall_white', x=-2.2)
        if not far: chimney(m, -6.6, 0, 7.0, 10.0); chimney(m, 2.2, 0, 7.0, 10.0)
        gable_house(m, 4.4, 5.6, 3.2, 2.4, 'wall_white', 'roof_brown', front='front1', back='wall_white', ends='side', x=4.9, y=-.3, over=.25)
    elif kind == 'barn':
        gable_house(m, 20.0, 9.6, 5.0, 4.4, 'planks_tar', 'roof_brown', front='barn_front', back='barn_side', ends='planks_tar', over=.4)
        if True:                                                              # a lean-to along the back
            m.box(-8, -8.2, 0, 6, -4.8, 3.0, 'planks_tar', sides={'-y': 'barn_side', '+y': None})
            m.slab([(-8.3, -8.5, 2.9), (6.3, -8.5, 2.9), (6.3, -4.8, 4.6), (-8.3, -4.8, 4.6)], .14, 'corrugated')
    elif kind == 'terrace':
        W, D, H = 18.0, 7.6, 5.8
        m.box(-W/2, -D/2, 0, W/2, D/2, H, 'wall_white', sides={'+y': None, '-y': None})
        for i in range(3):                                                    # each house its own front, door and windows
            x0 = -W/2 + i*W/3; x1 = x0 + W/3
            m.quad((x1, D/2, 0), (x0, D/2, 0), (x0, D/2, H), (x1, D/2, H), 'front2' if i != 1 else 'front2c', (0, 1, 0))
            m.quad((x0, -D/2, 0), (x1, -D/2, 0), (x1, -D/2, H), (x0, -D/2, H), 'terrace_back', (0, -1, 0))
        for xe, o in ((W/2, 1), (-W/2, -1)):
            m.face([(xe, -D/2 if o > 0 else D/2, H), (xe, D/2 if o > 0 else -D/2, H), (xe, 0, H+3.0)], 'wall_white', (o, 0, 0))
        e = 3.0*.35/(D/2)
        m.slab([(-W/2-.2, D/2+.35, H-e), (W/2+.2, D/2+.35, H-e), (W/2+.2, 0, H+3.0), (-W/2-.2, 0, H+3.0)], .18, 'roof_slate')
        m.slab([(W/2+.2, -D/2-.35, H-e), (-W/2-.2, -D/2-.35, H-e), (-W/2-.2, 0, H+3.0), (W/2+.2, 0, H+3.0)], .18, 'roof_slate')
        if not far:
            for x in (-W/2+.4, -W/6, W/6, W/2-.4): chimney(m, x, 0, H+2.4, H+3.8, .8)
    elif kind == 'church':
        # the nave along X, the chancel at +X, the tower and its spire at -X, a porch on the south (+Y) side
        gable_house(m, 20.0, 9.0, 7.0, 5.0, 'stone', 'roof_slate', front='church_side', back='church_side', ends='church_end', gable_sw='stone', x=1.0, over=.3)
        gable_house(m, 7.0, 6.6, 5.6, 3.6, 'stone', 'roof_slate', front='church_side', back='church_side', ends='church_end', gable_sw='stone', x=14.4, over=.25)
        tx = -12.0; s = 3.2; th = 17.0
        m.box(tx-s, -s, 0, tx+s, s, th, 'tower_face', top=None if not far else 'lead')
        if not far:
            m.box(tx-s-.15, -s-.15, th, tx+s+.15, s+.15, th+.9, 'stone', top='lead')              # the parapet
        if True:
            gable_house(m, 3.0, 3.4, 2.8, 1.8, 'stone', 'roof_slate', front='church_end', ends='stone', x=-4.0, y=6.1, ridge='y', over=.15)
        k = 8 if not far else 4; r = s*.95; zt = th + (0 if far else .9); top = zt + 12.0
        for i in range(k):                                                     # the spire
            a0 = 2*math.pi*i/k + math.pi/k; a1 = 2*math.pi*(i+1)/k + math.pi/k
            m.face([(tx + r*math.cos(a0), r*math.sin(a0), zt), (tx + r*math.cos(a1), r*math.sin(a1), zt), (tx, 0, top)], 'lead', (math.cos((a0+a1)/2), math.sin((a0+a1)/2), .2))
        if not far:
            m.box(tx-.05, -.05, top, tx+.05, .05, top+1.2, 'metal'); m.box(tx-.4, -.05, top+.7, tx+.4, .05, top+.8, 'metal')   # the cross
    elif kind == 'shop':
        gable_house(m, 7.0, 9.4, 6.0, 3.2, 'wall_white', 'roof_red', front='shop', back='side', ends='wall_white', ridge='y', over=.3)
        if not far:
            chimney(m, 0, -2.5, 8.0, 9.6, .7)
            m.box(-2.6, -6.4, 0, .6, -4.7, 2.4, 'brick', sides={'+y': None})            # the outhouse at the back
            m.slab([(-2.8, -6.6, 2.3), (.8, -6.6, 2.3), (.8, -4.7, 2.9), (-2.8, -4.7, 2.9)], .1, 'roof_slate')
    # ----- the airfield
    elif kind == 'hangar-canvas':
        prof = [(-10.0, 0), (-10.0, 3.6), (-7.6, 6.6), (-3.6, 8.2), (0, 8.5), (3.6, 8.2), (7.6, 6.6), (10.0, 3.6), (10.0, 0)] if not far else \
               [(-10.0, 0), (-10.0, 3.6), (0, 8.5), (10.0, 3.6), (10.0, 0)]
        profile_hall(m, prof, -12, 12, 'canvas', 'canvas_front', 'canvas', sag=(lambda j: 1.0 if j % 2 == 0 else .975), rings=2 if far else 5)
        if not far:                                                           # the guy-rope posts along the sides
            for y in (-12, -4, 4, 12):
                for x in (-10.25, 10.25): m.box(x-.08, y-.08, 0, x+.08, y+.08, 3.0, 'timber', top='timber')
    elif kind == 'hangar-wood':
        n = 8 if not far else 3; prof = [(-13, 0), (-13, 6.0)] + [(-13*math.cos(math.pi*i/n), 6.0 + 4.2*math.sin(math.pi*i/n)) for i in range(1, n)] + [(13, 6.0), (13, 0)]
        profile_hall(m, prof, -15, 15, 'planks', 'hangar_wood', 'planks')
        m.bm.normal_update()
        for f in list(m.bm.faces):                                            # the curved roof in tarred felt, not planks
            if f.calc_center_median().z > 6.05 and abs(f.normal.y) < .5: reswatch(m, f, 'planks', 'roof_slate')
        if not far:
            for o in (1, -1):                                                 # offices and stores along both sides
                xa, xb = (13, 15.5) if o > 0 else (-15.5, -13); xo = xb if o > 0 else xa
                m.box(xa, -10, 0, xb, 10, 3.2, 'planks', sides={'+x' if o > 0 else '-x': 'barn_side'})
                m.slab([(xo + .2*o, -10.2*o, 3.0), (xo + .2*o, 10.2*o, 3.0), (13*o, 10.2*o, 4.0), (13*o, -10.2*o, 4.0)], .12, 'roof_slate')
    elif kind == 'nissen':
        n = 10 if not far else 4; r = 2.75
        prof = [(-r*math.cos(math.pi*i/n), .15 + r*math.sin(math.pi*i/n) if 0 < i < n else .15) for i in range(n+1)]
        profile_hall(m, prof, -6, 6, 'corrugated', 'nissen_end', 'nissen_end', uv_along=True)
        m.box(-2.85, -6.3, -.2, 2.85, 6.3, .15, 'concrete', top='concrete')        # the base
        if not far: m.box(1.2, -2.0, 2.0, 1.4, -1.8, 3.2, 'metal', top='black')     # the stove pipe
    elif kind == 'hangar-steel':
        n = 6 if not far else 2; W = 20.0
        prof = [(-W, 0), (-W, 8.5)] + [(-W*math.cos(math.pi*i/n), 8.5 + 3.4*math.sin(math.pi*i/n)) for i in range(1, n)] + [(W, 8.5), (W, 0)]
        if far: prof = [(-W, 0), (-W, 8.5), (0, 11.9), (W, 8.5), (W, 0)]
        profile_hall(m, prof, -22, 22, 'steel', 'hangar_steel', 'steel')
        m.bm.normal_update()
        for f in list(m.bm.faces):                                            # the roof in grey sheet, not wall panels
            if f.calc_center_median().z > 8.55 and abs(f.normal.y) < .5: reswatch(m, f, 'steel', 'corrugated', True)
        if not far:
            m.box(-W-1.0, 22, 10.4, W+1.0, 23.2, 12.6, 'steel', top='steel', bottom='steel')   # the door gantry across the front, on two posts
            for x in (-W-1.0, W):
                m.box(x, 22, 0, x+1.0, 23.2, 10.4, 'steel')
        if True:
            for o in (1, -1):                                                 # the annexes down both sides
                xa, xb = (W, W+5.8) if o > 0 else (-W-5.8, -W); xo = xb if o > 0 else xa
                m.box(xa, -18, 0, xb, 18, 4.2, 'steel', sides={'+x' if o > 0 else '-x': 'ctower'})
                m.slab([(xo + .3*o, -18.3*o, 4.2), (xo + .3*o, 18.3*o, 4.2), (W*o, 18.3*o, 5.0), (W*o, -18.3*o, 5.0)], .15, 'corrugated')
    elif kind == 'control-tower':
        m.box(-5.5, -4.5, 0, 5.5, 4.5, 6.6, 'wall_white', front='ctower', sides={'-y': 'ctower', '+x': 'ctower', '-x': 'ctower'})
        m.box(-5.7, -4.7, 6.6, 5.7, 4.7, 7.2, 'concrete', top='lead')            # the parapet and roof
        m.box(-1.6, -1.6, 7.2, 1.6, 1.6, 9.2, 'glazed', top='lead')            # the glass room on the roof
        if not far:
            m.slab([(-5.5, 6.6, 3.3), (5.5, 6.6, 3.3), (5.5, 4.5, 3.3), (-5.5, 4.5, 3.3)], .2, 'concrete')   # the balcony along the front
            for x0 in (-5.5, 5.4): m.box(x0, 4.5, 3.3, x0+.1, 6.6, 4.3, 'metal', top='metal')
            m.box(-5.5, 6.5, 3.3, 5.5, 6.6, 4.3, 'metal', top='metal')
            m.box(4.3, 3.0, 7.2, 4.4, 3.1, 9.9, 'metal')                       # a mast
    elif kind == 'windsock':
        m.cyl(0, 0, -.2, 8.2, .1, .06, 6 if not far else 3, 'tank_white', top='tank_white' if not far else None)
        n = 8 if not far else 4; L = 3.4; z = 7.6
        sock = [(.15 + L*t, .45 - .25*t, -.5*t*t) for t in (0, .5, 1)] if not far else [(.15, .45, 0), (.15 + L, .2, -.5)]
        for k in range(len(sock)-1):
            (xa, ra, da), (xb, rb, db) = sock[k], sock[k+1]
            for i in range(n):
                a0, a1 = 2*math.pi*i/n, 2*math.pi*(i+1)/n
                P = lambda x, r, dz, a: (x, r*math.cos(a), z + dz + r*math.sin(a))
                m.face([P(xa, ra, da, a0), P(xa, ra, da, a1), P(xb, rb, db, a1), P(xb, rb, db, a0)], 'sock', (0, math.cos((a0+a1)/2), math.sin((a0+a1)/2)),
                       [(k/(len(sock)-1), i/n), (k/(len(sock)-1), (i+1)/n), ((k+1)/(len(sock)-1), (i+1)/n), ((k+1)/(len(sock)-1), i/n)])
        for (x, r, dz), o in ((sock[0], -1), (sock[-1], 1)):
            m.face([(x, r*math.cos(2*math.pi*i/n), z + dz + r*math.sin(2*math.pi*i/n)) for i in range(n)], 'sock' if o > 0 else 'black', (o, 0, 0))
        if not far: m.cyl(0, 0, z-.1, z+.1, .14, .14, 6, 'metal')             # the collar it swings on
    elif kind == 'fuel-tank':
        n = 16 if not far else 8
        m.cyl(0, 0, 0, 6.0, 4.0, 4.0, n, 'tank_white')
        m.cyl(0, 0, 6.0, 7.0, 4.0, 1.2, n, 'tank_white', top='tank_white')
        if not far:
            m.box(-.35, 4.0, 0, .35, 4.4, 7.2, 'metal', top='metal')                # the ladder
            m.box(-4.2, -.3, 0, -3.6, .3, .8, 'metal', top='metal')                 # the pipe
            m.cyl(0, 0, -.2, .3, 4.2, 4.2, n, 'concrete')                            # the bund
    elif kind == 'gun-pit':
        n = 12 if not far else 6; R, r, H = 3.6, 2.8, 1.1; gap = 2 if not far else 1
        segs = [i for i in range(n) if i >= gap]
        P = lambda rr, a, z: (rr*math.cos(a), rr*math.sin(a), z)
        for i in segs:                                                       # the sandbag wall, a gap left for the way in
            a0, a1 = 2*math.pi*i/n - math.pi/2, 2*math.pi*(i+1)/n - math.pi/2; am = (a0+a1)/2
            m.face([P(R, a0, -.2), P(R, a1, -.2), P(R*.97, a1, H), P(R*.97, a0, H)], 'sandbag', (math.cos(am), math.sin(am), 0), [(0, 0), (1, 0), (1, .5), (0, .5)])
            m.face([P(r, a1, -.2), P(r, a0, -.2), P(r*1.02, a0, H), P(r*1.02, a1, H)], 'sandbag', (-math.cos(am), -math.sin(am), 0), [(0, 0), (1, 0), (1, .5), (0, .5)])
            m.face([P(R*.97, a0, H), P(R*.97, a1, H), P(r*1.02, a1, H), P(r*1.02, a0, H)], 'sandbag', (0, 0, 1), [(0, .5), (1, .5), (1, 1), (0, 1)])
        for i, sgn in ((segs[0], -1), (segs[-1]+1, 1)):                        # the ends of the wall at the gap
            a = 2*math.pi*i/n - math.pi/2
            m.face([P(R, a, -.2), P(r, a, -.2), P(r*1.02, a, H), P(R*.97, a, H)], 'sandbag', (sgn*-math.sin(a)*-1, sgn*math.cos(a), 0))
        m.face([P(r, 2*math.pi*i/n, .02) for i in range(n)], 'earth', (0, 0, 1))
        # the gun: a field gun on its carriage, its barrel cocked up over the wall
        m.box(-.6, -1.2, .02, .6, .6, .9, 'gun_green', top='gun_green')
        m.box(-.75, .1, .6, .75, .2, 1.8, 'gun_green')                            # the shield
        if not far:
            for x in (-.8, .8):                                               # the wheels
                for i in range(8):
                    a0, a1 = 2*math.pi*i/8, 2*math.pi*(i+1)/8; rr = .6; cy, cz = -.3, .62
                    m.face([(x, cy + rr*math.cos(a0), cz + rr*math.sin(a0)), (x, cy + rr*math.cos(a1), cz + rr*math.sin(a1)), (x*1.15, cy + rr*math.cos(a1), cz + rr*math.sin(a1)), (x*1.15, cy + rr*math.cos(a0), cz + rr*math.sin(a0))], 'black', (0, math.cos((a0+a1)/2), math.sin((a0+a1)/2)))
                m.face([(x*1.15, -.3 + .6*math.cos(2*math.pi*i/8), .62 + .6*math.sin(2*math.pi*i/8)) for i in range(8)], 'metal', (x, 0, 0))
            d = Vector((0, math.cos(.35), math.sin(.35))); base = Vector((0, -.2, 1.05)); u = Vector((1, 0, 0)); w = d.cross(u)
            ring = lambda c, rr: [c + (u*math.cos(2*math.pi*k/6) + w*math.sin(2*math.pi*k/6))*rr for k in range(6)]
            r0, r1 = ring(base, .11), ring(base + d*3.0, .08)
            for k in range(6): m.face([r0[k], r0[(k+1) % 6], r1[(k+1) % 6], r1[k]], 'metal', ((r0[k]+r0[(k+1) % 6])/2 - base))
            m.face(r1, 'black', d)
            m.box(-.15, -3.4, .02, .15, -1.2, .35, 'gun_green', top='gun_green')     # the trail
    return m

def build(kind, far):
    return build_tree(kind, far) if SPECS[kind]['group'] == 'tree' else build_building(kind, far)

# ------------------------------------------------------------------ the wrecks
def build_wreck(kind):
    """the near copy knocked about: everything above a jagged line taken off (walls broken down, a steeple gone, a hangar
    fallen in), the roofs dropped and two slabs of them fallen inside, rubble heaped on a burnt floor, all of it scorched"""
    lo, hi, roofs = WRECK[kind]; m = build(kind, False); bm = m.bm; rnd = random.Random(hash(kind) % 9973)
    ph = rnd.random()*6
    cut = lambda x, y: lo + (hi-lo)*(.5 + .5*math.sin(x*1.3 + y*.7 + ph)*math.cos(x*.45 - y*1.1 + ph*2))
    pts = [v.co.copy() for v in bm.verts]; x0 = min(p.x for p in pts); x1 = max(p.x for p in pts); y0 = min(p.y for p in pts); y1 = max(p.y for p in pts)
    if kind == 'church': x0r = -15.2                                     # the tower keeps more of itself than the nave
    gone = []
    for f in bm.faces:
        sw = SWNAME[f[m.sw]]
        if roofs and sw in ROOFS: gone.append(f); continue
        if min(v.co.z for v in f.verts) > (cut(*f.calc_center_median().xy) if kind != 'church' or f.calc_center_median().x > -8.8 else 11.0) - .05: gone.append(f)
    bmesh.ops.delete(bm, geom=gone, context='FACES')
    # break the walls' tops into a jagged line: cut the top edges of upright faces into pieces first
    tops = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < .01 and e.verts[0].co.z > .3 and (e.verts[0].co - e.verts[1].co).length > 1.2]
    if tops: bmesh.ops.subdivide_edges(bm, edges=tops, cuts=3, use_grid_fill=False)
    tank = kind == 'fuel-tank'
    for v in bm.verts:
        c = cut(v.co.x, v.co.y) if not (kind == 'church' and v.co.x < -8.8) else 9.5 + 2.5*(.5 + .5*math.sin(v.co.y*2.1 + v.co.x))
        if v.co.z > c:
            if tank:                                                          # a burst tank: its top torn and peeled outward
                r = math.hypot(v.co.x, v.co.y)
                if r > .5: k = 1 + .25*rnd.random(); v.co.x *= k; v.co.y *= k
                v.co.z = c + (v.co.z - c)*.15
            else: v.co.z = c
    bad = [f for f in bm.faces if f.calc_area() < 1e-4]
    if bad: bmesh.ops.delete(bm, geom=bad, context='FACES')
    # the floor, the fallen roof and the rubble
    W, D = x1 - x0, y1 - y0; cx, cy = (x0+x1)/2, (y0+y1)/2
    m.face([(x0+.3, y0+.3, .12), (x1-.3, y0+.3, .12), (x1-.3, y1-.3, .12), (x0+.3, y1-.3, .12)], 'ash', (0, 0, 1))
    roof = {'cottage': 'roof_red', 'cottage-b': 'roof_slate', 'farmhouse': 'roof_brown', 'barn': 'roof_brown', 'terrace': 'roof_slate', 'church': 'roof_slate',
            'shop': 'roof_red', 'control-tower': 'concrete'}.get(kind)
    if roof:
        for k, s in ((0, 1), (1, -1)):
            ya, yb = (cy + s*D*.35, cy - s*D*.05)
            xa, xb = x0 + W*(.1 + .1*k), x0 + W*(.55 + .3*k)
            m.slab([(xa, ya, lo*.8), (xb, ya, lo*.9 + .4*k), (xb - W*.05, yb, .3), (xa + W*.05, yb, .25)], .15, roof)
    heaps = max(2, min(7, int(W*D/40)))
    for k in range(heaps):
        hx = cx + (rnd.random()-.5)*W*.7; hy = cy + (rnd.random()-.5)*D*.7; r = 1.0 + rnd.random()*min(3.5, W*.15)
        m.blob((hx, hy, .1), (r, r*(.7 + .5*rnd.random()), .5 + rnd.random()*min(1.4, hi*.4)), 1, 'rubble' if k % 3 else 'earth', 900 + k, .3, squash_bottom=.9)
    for f in bm.faces:                                                        # scorched: darker the higher, in blotches
        for l in f.loops:
            p = l.vert.co; k = (.35 + .35*(.5 + .5*math.sin(p.x*.9 + p.y*1.7 + p.z*.5)))*(1 - .4*min(1, p.z/max(hi, .5)))
            c = l[m.col]; l[m.col] = (c[0]*k, c[1]*k, c[2]*k, 1)
    return m

# ------------------------------------------------------------------ checks and export
def material(im):
    m = bpy.data.materials.get('rab-scenery') or bpy.data.materials.new('rab-scenery')
    nt = m.node_tree; bs = nt.nodes.get('Principled BSDF')
    tx = nt.nodes.get('paint') or nt.nodes.new('ShaderNodeTexImage'); tx.name = 'paint'; tx.image = im; tx.interpolation = 'Linear'
    vc = nt.nodes.get('shade') or nt.nodes.new('ShaderNodeVertexColor'); vc.name = 'shade'; vc.layer_name = 'Col'
    mix = nt.nodes.get('mul') or nt.nodes.new('ShaderNodeMix'); mix.name = 'mul'; mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
    mix.inputs['Factor'].default_value = 1.0
    nt.links.new(tx.outputs['Color'], mix.inputs[6]); nt.links.new(vc.outputs['Color'], mix.inputs[7]); nt.links.new(mix.outputs[2], bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value = .85; bs.inputs['Metallic'].default_value = 0
    m.use_backface_culling = True
    return m

def measure(ob):
    pts = [Vector(v.co) for v in ob.data.vertices]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts))); hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi, sum(len(p.vertices)-2 for p in ob.data.polygons)

def check(kind, near, far, wreck):
    S = SPECS[kind]; lo, hi, n = measure(near); flo, fhi, fn = measure(far); size = hi - lo; want = S['size']
    bad = []
    for i, ax in enumerate('XYZ'):
        if abs(size[i] - want[i]) > max(.15*want[i], .3): bad.append('%s %.1f m, not %.1f' % (ax, size[i], want[i]))
    if not S['tris'][0] <= n <= S['tris'][1]: bad.append('%d triangles, not %d-%d' % (n, *S['tris']))
    if not S['far'][0] <= fn <= S['far'][1]: bad.append('far copy %d triangles, not %d-%d' % (fn, *S['far']))
    if lo.z < -.6 or lo.z > .05: bad.append('the foot at z %.2f, not on the ground' % lo.z)
    mid = (lo + hi)/2
    if S['group'] == 'tree' or kind in FOOT:
        if kind != 'hedge' and kind not in FOOT and (abs(mid.x) > .2*size.x or abs(mid.y) > .2*size.y): bad.append('the trunk is not under the crown')
    elif abs(mid.x) > .12*size.x + .3 or abs(mid.y) > .12*size.y + .3: bad.append('the middle at %.1f, %.1f, not on the origin' % (mid.x, mid.y))
    fs = fhi - flo
    for i, ax in enumerate('XYZ'):
        if abs(fs[i] - size[i]) > max(.2*size[i], .5): bad.append('the far copy is %.1f m in %s, the near %.1f' % (fs[i], ax, size[i]))
    wn = 0
    if wreck:
        wlo, whi, wn = measure(wreck)
        if not 20 <= wn <= 1200: bad.append('the wreck has %d triangles' % wn)
        if whi.z > hi.z*.75 + .5 and kind != 'church': bad.append('the wreck stands %.1f m of %.1f' % (whi.z, hi.z))
        if kind == 'church' and whi.z > 14: bad.append('the church wreck keeps its steeple')
    print('  %-14s %5.1f x %5.1f x %5.1f m  %4d triangles, far %3d, wreck %4s   %s' % (kind, size.x, size.y, size.z, n, fn, wn or '-', 'OK' if not bad else 'NOT OK: ' + '; '.join(bad)))
    info = {'size': [round(size.x, 2), round(size.y, 2), round(size.z, 2)], 'min': [round(lo.x, 2), round(lo.y, 2), round(lo.z, 2)], 'tris': n, 'far': fn}
    if wreck: info['wreck'] = wn
    return not bad, info

def export(kind, objs):
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, kind + '.glb'), export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
                              export_materials='EXPORT', export_image_format='NONE', export_vertex_color='ACTIVE', export_cameras=False, export_lights=False,
                              export_animations=False, export_texcoords=True, export_normals=True)

def contact_sheet(objs, path):
    """every model in a row by group, the far copy behind it and the wreck behind that, rendered small with Cycles on the CPU"""
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 10; sc.cycles.use_denoising = False
    sc.cycles.max_bounces = 2; sc.render.resolution_x, sc.render.resolution_y = 1600, 1000; sc.render.resolution_percentage = 100
    sc.render.threads_mode = 'FIXED'; sc.render.threads = 2
    col = bpy.data.collections.get('rab-sheet') or bpy.data.collections.new('rab-sheet')
    if col.name not in sc.collection.children: sc.collection.children.link(col)
    for o in list(col.objects): bpy.data.objects.remove(o, do_unlink=True)
    rows = [['tree-oak', 'tree-beech', 'tree-poplar', 'tree-pine', 'tree-orchard', 'tree-stump', 'hedge', 'gun-pit', 'windsock', 'fuel-tank', 'nissen'],
            ['cottage', 'cottage-b', 'farmhouse', 'barn', 'terrace', 'shop', 'control-tower', 'church'],
            ['hangar-canvas', 'hangar-wood', 'hangar-steel']]
    y = 0.0; placed = []
    for ri, row in enumerate(rows):
        x = 0.0; depth = max(SPECS[k]['size'][1] for k in row if k in objs) + 3
        for k in row:
            if k not in objs: continue
            w = max(SPECS[k]['size'][0], 4); x += w/2
            for j, ob in enumerate(objs[k]):
                c = ob.copy(); c.location = (x, y + j*depth, 0); c.rotation_euler = (0, 0, math.radians(160)); col.objects.link(c); placed.append(c)
            t = bpy.data.curves.new('t-' + k, 'FONT'); t.body = k; t.size = 1.4 + ri*1.4
            to = bpy.data.objects.new('t-' + k, t); to.location = (x - w/2, y - depth/2 - 1 - ri*2, .05); col.objects.link(to); placed.append(to)
            tm = bpy.data.materials.get('sheet-text') or bpy.data.materials.new('sheet-text'); tm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.9, .9, .85, 1); t.materials.append(tm)
            x += w/2 + 3 + ri*4
        y += depth*3 + 16 + ri*10
    gm = bpy.data.meshes.new('ground'); bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=600); bm.to_mesh(gm); bm.free()
    g = bpy.data.objects.new('ground', gm); col.objects.link(g); g.location = (100, 100, 0)
    gmat = bpy.data.materials.get('sheet-ground') or bpy.data.materials.new('sheet-ground'); gmat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.12, .16, .08, 1); gm.materials.append(gmat)
    sun = bpy.data.lights.get('sheet-sun') or bpy.data.lights.new('sheet-sun', 'SUN'); sun.energy = 3.5; sun.angle = .1
    so = bpy.data.objects.new('sheet-sun', sun); so.rotation_euler = (math.radians(45), 0, math.radians(-35)); col.objects.link(so)
    w = sc.world or bpy.data.worlds.new('w'); sc.world = w; w.node_tree.nodes['Background'].inputs['Color'].default_value = (.55, .65, .8, 1); w.node_tree.nodes['Background'].inputs['Strength'].default_value = .8
    cam = bpy.data.cameras.new('sheet-cam'); cam.type = 'ORTHO'; cam.ortho_scale = 175; co = bpy.data.objects.new('sheet-cam', cam); col.objects.link(co); sc.camera = co
    co.location = (82, -95, 170); co.rotation_euler = (math.radians(46), 0, 0); cam.ortho_scale = 200
    for o in [o for o in bpy.data.objects if o.get('rabblings_scenery') and o not in placed]: o.hide_render = True
    sc.render.filepath = path; sc.render.image_settings.file_format = 'PNG'
    bpy.ops.render.render(write_still=True)
    print('  contact sheet:', path)

def run(kinds, sheet=None):
    random.seed(1918)
    for o in [o for o in bpy.data.objects if o.get('rabblings_scenery')]: bpy.data.objects.remove(o, do_unlink=True)
    col = bpy.data.collections.get('rab-scenery') or bpy.data.collections.new('rab-scenery')
    if col.name not in bpy.context.scene.collection.children: bpy.context.scene.collection.children.link(col)
    print('Painting the scenery sheet'); img = paint_sheet(); im = sheet_image(img); mat = material(im)
    os.makedirs(OUT, exist_ok=True)
    im.filepath_raw = os.path.join(OUT, 'scenery.jpg'); im.file_format = 'JPEG'; im.save(quality=90)
    idx_path = os.path.join(OUT, 'index.json')
    index = json.load(open(idx_path)) if os.path.exists(idx_path) else {}
    index.setdefault('models', {})
    print('Building', len(kinds), 'models'); objs = {}; refused = []
    for k in kinds:
        near = build(k, False).to_object(k, mat, col); far = build(k, True).to_object(k + '_lod1', mat, col)
        wreck = build_wreck(k).to_object(k + '_wreck', mat, col) if k in WRECK else None
        ok, info = check(k, near, far, wreck); objs[k] = [o for o in (near, far, wreck) if o]
        if not ok: refused.append(k); continue
        export(k, objs[k])
        index['models'][k] = dict(info, group=SPECS[k]['group'], about=SPECS[k]['about'], file=k + '.glb', origin='foot' if SPECS[k]['group'] == 'tree' or k in FOOT else 'middle')
    index.update({'format': 'rabblings-scenery/1', 'picture': 'scenery.jpg', 'made_by': 'tools/rabblings_scenery.py',
                  'note': 'metres, Y up, the front faces -Z; each file holds <kind>, <kind>_lod1 and for a building <kind>_wreck'})
    index['models'] = {k: index['models'][k] for k in SPECS if k in index['models']}
    with open(idx_path, 'w') as f: json.dump(index, f, indent=1)
    print('Written to', OUT, '' if not refused else '  NOT written (fix them first): ' + ', '.join(refused))
    if sheet: contact_sheet(objs, sheet)
    return not refused

if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [a for a in sys.argv[1:] if not a.endswith('.py')]
    sheet = None
    if 'sheet' in args: args.remove('sheet'); sheet = os.environ.get('RABBLINGS_SHEET') or os.path.join(OUT, 'contact-sheet.png')
    kinds = [a for a in args if a in SPECS] or list(SPECS)
    if not run(kinds, sheet): sys.exit(1)
