"""Rabblings Engine: the countryside's traffic, for Blender (5.x) as a Python module. Our own code and our own models.

Built with the scenery builder's kit (tools/rabblings_scenery.py: its faces, boxes, swatches and paint sheet, which this
does not repaint), so every model here shares flight/models/scenery/scenery.jpg:
  lorry       a three-ton lorry with a canvas tilt over its load
  cart        a two-wheeled farm cart and its horse
  staff-car   an open tourer, its hood folded
  locomotive  a tank engine with its coal bunker
  wagon       a covered goods van on four wheels
  barge       a canal barge, its cargo under tarpaulins, a cabin aft
  marcher     one soldier on the march, rifle slung, his pack on his back (drawn by the hundred as a column; his legs
              swing in the game's shader, the lower part of the model, left and right of the middle)
Each <kind>.glb holds <kind> (near) and <kind>_lod1 (far). index.json lists them, their sizes and triangles.
To docs/MODEL-FORMAT.md's rules: metres, the front +Y in Blender (-Z in the game), the origin at the middle on the ground.

    python3 tools/rabblings_traffic.py [kinds...]      (files to flight/models/traffic/, or RABBLINGS_EXPORT)"""
import os, sys, math, json
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy
import rabblings_scenery as RS
from mathutils import Vector

OUT = os.environ.get('RABBLINGS_EXPORT') or os.path.normpath(os.path.join(HERE, '..', 'flight', 'models', 'traffic'))
SHEET = os.path.normpath(os.path.join(HERE, '..', 'flight', 'models', 'scenery', 'scenery.jpg'))
SPECS = {
    'lorry':      {'size': (2.3, 6.9, 3.0),  'tris': (100, 700), 'far': (8, 60), 'about': 'a three-ton lorry, canvas tilt over the load'},
    'cart':       {'size': (1.8, 6.0, 2.3),  'tris': (60, 600),  'far': (8, 60), 'about': 'a two-wheeled farm cart and its horse'},
    'staff-car':  {'size': (1.8, 4.6, 1.55),  'tris': (60, 600),  'far': (8, 60), 'about': 'an open staff car, its hood folded'},
    'locomotive': {'size': (2.8, 10.4, 3.9), 'tris': (100, 800), 'far': (8, 70), 'about': 'a tank engine with its coal bunker'},
    'wagon':      {'size': (2.6, 7.2, 3.3),  'tris': (40, 500),  'far': (8, 40), 'about': 'a covered goods van'},
    'barge':      {'size': (4.2, 21.0, 3.0), 'tris': (40, 600),  'far': (8, 60), 'about': 'a canal barge, tarpaulins over its hold, a cabin aft'},
    'marcher':    {'size': (.7, .55, 1.85),   'tris': (30, 200),  'far': (6, 30), 'about': 'a soldier on the march (a column is many)'},
}

def wheel(m, cx, cy, cz, r, w, sw='black', n=10, hub='metal'):
    """a wheel: a short drum about an axle across (x), its faces"""
    pt = lambda x, a: (x, cy + r*math.cos(a), cz + r*math.sin(a))
    for i in range(n):
        a0, a1 = 2*math.pi*i/n, 2*math.pi*(i+1)/n; mid = (a0+a1)/2
        m.face([pt(cx-w/2, a0), pt(cx-w/2, a1), pt(cx+w/2, a1), pt(cx+w/2, a0)], sw, (0, math.cos(mid), math.sin(mid)))
    for side in (-1, 1):
        m.face([pt(cx+side*w/2, 2*math.pi*k/n) for k in range(n)], hub, (side, 0, 0))

def hcyl(m, cx, y0, y1, cz, r, sw, n=10, cap=None):
    """a drum lying along y (a boiler)"""
    pt = lambda y, a: (cx + r*math.cos(a), y, cz + r*math.sin(a))
    for i in range(n):
        a0, a1 = 2*math.pi*i/n, 2*math.pi*(i+1)/n; mid = (a0+a1)/2
        m.face([pt(y0, a0), pt(y0, a1), pt(y1, a1), pt(y1, a0)], sw, (math.cos(mid), 0, math.sin(mid)))
    if cap: m.face([pt(y1, 2*math.pi*k/n) for k in range(n)], cap, (0, 1, 0)); m.face([pt(y0, 2*math.pi*k/n) for k in range(n)], cap, (0, -1, 0))

def build(kind, far):
    m = RS.Mesh() if hasattr(RS, 'Mesh') else None
    if m is None:
        m = [c for c in vars(RS).values() if isinstance(c, type) and hasattr(c, 'box') and hasattr(c, 'face')][0]()
    m.far = far
    if kind == 'lorry':
        if far: m.box(-1.1, -3.45, .3, 1.1, 3.45, 2.9, 'gun_green', top='canvas'); return m
        m.box(-1.0, -3.3, .55, 1.0, 1.6, .85, 'black', top='gun_green')                 # the chassis and bed
        m.box(-1.1, -3.4, .85, 1.1, 1.5, 1.45, 'planks', top='planks')                  # the body's sides
        m.box(-1.05, -3.3, 1.45, 1.05, 1.4, 2.95, 'canvas', top='canvas')               # the tilt over the load
        m.box(-.95, 1.6, .7, .95, 2.55, 2.35, 'gun_green', top='gun_green', sides={'+y': 'glazed'})   # the cab
        m.box(-.7, 2.55, .7, .7, 3.45, 1.55, 'gun_green', top='gun_green', sides={'+y': 'metal'})     # the bonnet, radiator in front
        for y in (-2.4, -1.5, 2.7):
            for x in (-.92, .92): wheel(m, x, y, .48, .48, .3)
    elif kind == 'cart':
        if far: m.box(-.85, -3.0, .3, .85, 3.0, 2.2, 'planks', top='planks'); return m
        m.box(-.8, -2.9, .75, .8, -.4, .85, 'planks', top='planks')                     # the bed
        for x in (-.8, .8): m.box(x-.05, -2.9, .85, x+.05, -.4, 1.35, 'planks')        # its sides
        for x in (-.85, .85): wheel(m, x, -1.6, .7, .7, .12, sw='timber', n=12, hub='timber')
        for x in (-.55, .55): m.box(x-.05, -.4, .95, x+.05, 1.4, 1.05, 'timber', top='timber')   # the shafts
        # the horse: body, neck, head, legs
        m.box(-.33, .1, 1.05, .33, 1.9, 1.65, 'earth', top='earth')
        m.box(-.18, 1.7, 1.45, .18, 2.3, 2.05, 'earth', top='earth')
        m.box(-.14, 2.2, 1.85, .14, 2.85, 2.2, 'earth', top='earth')
        for x in (-.22, .22):
            for y in (.3, 1.7): m.box(x-.07, y-.07, 0, x+.07, y+.07, 1.08, 'earth')
    elif kind == 'staff-car':
        if far: m.box(-.85, -2.3, .3, .85, 2.3, 1.5, 'gun_green', top='gun_green'); return m
        m.box(-.82, -2.25, .45, .82, 1.0, 1.1, 'gun_green', top='black')               # the body, seats open to the sky
        m.box(-.6, 1.0, .5, .6, 2.25, 1.1, 'gun_green', top='gun_green', sides={'+y': 'metal'})   # the bonnet
        m.box(-.8, .85, 1.1, .8, .95, 1.55, 'glazed')                                  # the windscreen
        m.box(-.8, -2.3, 1.1, .8, -1.7, 1.45, 'canvas', top='canvas')                  # the hood, folded
        for y in (-1.45, 1.45):
            for x in (-.78, .78): wheel(m, x, y, .42, .42, .2)
    elif kind == 'locomotive':
        if far: m.box(-1.35, -5.2, .3, 1.35, 5.2, 3.8, 'black', top='black'); return m
        m.box(-1.3, -5.2, .6, 1.3, 5.2, 1.05, 'black', top='black')                    # the frame
        hcyl(m, 0, -1.2, 4.7, 2.0, .85, 'black', n=12, cap='metal')                    # the boiler
        m.cyl(0, 4.2, 2.6, 3.85, .25, .3, 8, 'black', top='black')                      # the chimney
        m.cyl(0, 2.0, 2.7, 3.2, .3, .25, 8, 'metal', top='metal')                       # the dome
        m.box(-1.35, -3.9, 1.05, 1.35, -1.2, 3.7, 'black', top='lead', sides={'+y': 'glazed', '-y': 'glazed'})   # the cab
        m.box(-1.25, -5.2, 1.05, 1.25, -3.9, 2.4, 'black', top='rubble')               # the coal bunker
        m.box(-1.3, 4.9, .4, 1.3, 5.15, .7, 'metal')                                   # the buffer beam
        for y in (-2.6, -.6, 1.4, 3.4):
            for x in (-.85, .85): wheel(m, x, y, .7, .7, .14, n=12)
    elif kind == 'wagon':
        if far: m.box(-1.3, -3.6, .4, 1.3, 3.6, 3.3, 'planks_tar', top='roof_slate'); return m
        m.box(-1.25, -3.55, .9, 1.25, 3.55, 3.05, 'planks_tar', top='roof_slate')
        m.box(-1.3, -3.6, .65, 1.3, 3.6, .9, 'black')
        for y in (-2.2, 2.2):
            for x in (-.8, .8): wheel(m, x, y, .48, .48, .12)
    elif kind == 'barge':
        if far: m.box(-2.1, -10.5, 0, 2.1, 10.5, 2.4, 'planks_tar', top='canvas'); return m
        # the hull, tapered at the bow
        L = [(-2.1, -10.4), (2.1, -10.4), (2.1, 8.0), (1.0, 10.5), (-1.0, 10.5), (-2.1, 8.0)]
        for i in range(len(L)):
            a, b = L[i], L[(i+1) % len(L)]; o = ((a[0]+b[0])/2, (a[1]+b[1])/2, 0)
            m.face([(a[0], a[1], 0), (b[0], b[1], 0), (b[0], b[1], 1.25), (a[0], a[1], 1.25)], 'planks_tar', o)
        m.face([(p[0], p[1], 1.25) for p in L], 'planks', (0, 0, 1))
        m.box(-1.7, -5.0, 1.25, 1.7, 7.0, 2.05, 'canvas', top='canvas')               # the hold under its tarpaulins
        m.box(-1.6, -9.8, 1.25, 1.6, -6.6, 2.55, 'planks', top='roof_slate', sides={'+y': 'glazed'})   # the cabin
        m.cyl(.9, -8.0, 2.55, 3.0, .08, .08, 6, 'black', top='black')                  # its stove pipe
    elif kind == 'marcher':
        if far: m.box(-.3, -.15, 0, .3, .25, 1.8, 'gun_green', top='gun_green'); return m
        for x in (-.13, .13): m.box(x-.08, -.08, 0, x+.08, .08, .88, 'gun_green', top='gun_green', bottom='black')   # the legs
        m.box(-.24, -.12, .88, .24, .14, 1.5, 'gun_green', top='gun_green')           # the body
        m.box(-.2, -.36, 1.0, .2, -.12, 1.42, 'canvas', top='canvas')                 # the pack
        m.box(-.1, -.1, 1.5, .1, .12, 1.72, 'earth', top='gun_green')                 # the head
        m.box(-.15, -.15, 1.68, .15, .17, 1.76, 'gun_green', top='gun_green')         # the helmet
        for x in (-.3, .3): m.box(x-.06, -.06, .95, x+.06, .06, 1.45, 'gun_green')    # the arms
        m.box(.33, -.04, .9, .37, .0, 1.85, 'timber')                                   # the rifle, slung
    return m

def run(kinds):
    for o in [o for o in bpy.data.objects if o.get('rabblings_scenery')]: bpy.data.objects.remove(o, do_unlink=True)
    col = bpy.data.collections.get('rab-traffic') or bpy.data.collections.new('rab-traffic')
    if col.name not in bpy.context.scene.collection.children: bpy.context.scene.collection.children.link(col)
    im = bpy.data.images.load(SHEET, check_existing=True); mat = RS.material(im)
    os.makedirs(OUT, exist_ok=True)
    idx_path = os.path.join(OUT, 'index.json'); index = json.load(open(idx_path)) if os.path.exists(idx_path) else {}
    index.setdefault('models', {}); bad = []
    for k in kinds:
        near = build(k, False).to_object(k, mat, col); far = build(k, True).to_object(k + '_lod1', mat, col)
        lo, hi, n = RS.measure(near); flo, fhi, fn = RS.measure(far); size = hi - lo; S = SPECS[k]; err = []
        for i, ax in enumerate('XYZ'):
            if abs(size[i] - S['size'][i]) > max(.15*S['size'][i], .25): err.append('%s %.2f m, not %.2f' % (ax, size[i], S['size'][i]))
        if not S['tris'][0] <= n <= S['tris'][1]: err.append('%d triangles' % n)
        if not S['far'][0] <= fn <= S['far'][1]: err.append('far %d triangles' % fn)
        if lo.z < -.05 or lo.z > .05: err.append('the foot at %.2f' % lo.z)
        print('  %-11s %5.2f x %5.2f x %5.2f m  %4d triangles, far %3d   %s' % (k, size.x, size.y, size.z, n, fn, 'OK' if not err else 'NOT OK: ' + '; '.join(err)))
        if err: bad.append(k); continue
        RS.OUT = OUT; RS.export(k, [near, far])
        index['models'][k] = {'size': [round(size.x, 2), round(size.y, 2), round(size.z, 2)], 'tris': n, 'far': fn, 'about': S['about'], 'file': k + '.glb', 'origin': 'middle'}
    index.update({'format': 'rabblings-traffic/1', 'picture': '../scenery/scenery.jpg', 'made_by': 'tools/rabblings_traffic.py',
                  'note': 'metres, Y up, the front faces -Z; each file holds <kind> and <kind>_lod1'})
    index['models'] = {k: index['models'][k] for k in SPECS if k in index['models']}
    json.dump(index, open(idx_path, 'w'), indent=1)
    print('Written to', OUT, '' if not bad else '  NOT written: ' + ', '.join(bad))
    return not bad

if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if a in SPECS]
    if not run(args or list(SPECS)): sys.exit(1)
