"""Rabblings Engine: the branding picture, "Rabblings Theatres of War". Our own code, our own models, no picture files.

A Cycles scene made here from nothing: a late-afternoon sky (a procedural sky, no HDR file), cumulus clouds as billboards
(each a picture of a real three-dimensional cloud, its density from noise and its light marched through it here, by the
scene's own sun) over hazy countryside far below (fields, hedges, woods and a river from noise), and in it, at different
depths, four of our own craft:
  a 1917 biplane low in front             flight/models/sopwith-camel-f1.glb   (tools/rabblings_plane.py)
  the Lancaster in the middle distance    flight/models/avro-lancaster-b1.glb  (tools/rabblings_plane.py)
  the Dwarf zeppelin                      flight/models/fantasy/dwarf-zeppelin.glb (tools/rabblings_airship.py)
  our own UFO, large and looming, high at the back, its rim lights glowing   (--ufo: a .glb of our own double saucer;
                                          by default ufo-warden.glb in the output folder)
The title is set across the top afterwards (a slab serif found on the system with fc-list, with a soft shadow), so each
picture is kept twice: with it, and without (-notext).

  python3 tools/rabblings_hero.py -- [--out folder] [--ufo ufo-warden.glb] [--only wide,16x9,square] [--scale 1] [--samples 32]
                                     [--post]   (only the glow, the grade and the titles again, on pictures already rendered)
Pictures: hero-wide.png 2560 x 1080, hero-16x9.png 1920 x 1080, hero-square.png 1080 x 1080, and each again as -notext.
Beside them it keeps what it can use again: _hero-<format>-raw.png (the render as it came) and _hero-cloud*.npy (the
clouds' pictures; made once, about ten seconds each).
The machine this was made on has two processor cores and no graphics card: modest samples, and the denoiser. The three
pictures take about twelve minutes there.
Each format has its own lens and its own layout: a craft is placed by where it should sit in the frame (-1..1 across and
up) and how far off it is, so the same four are composed afresh for each shape of picture.
No nation's symbols but the period roundels on the two aeroplanes; no words but the title.
"""
import bpy, math, os, sys, random
from mathutils import Vector, Matrix, Quaternion

HERE = os.path.dirname(os.path.abspath(__file__)); MODELS = os.path.normpath(os.path.join(HERE, '..', 'flight', 'models'))
TITLE = ('RABBLINGS', 'THEATRES OF WAR')
SEED = 1943
UFO_VEIL = (.20, .62)                                      # how much of the far air's colour lies over the UFO, and how bright that air is
CAM_H = 2450.0                                            # the camera's height over the fields, metres
SUN = {'elevation': 12.0, 'azimuth': 271.0}               # late afternoon: low in the west, on the camera's left hand (it looks north)
SUN_COL = (1.0, .72, .44)                                 # its light, gone gold
SKY_LIGHT, SUN_LIGHT, SKY_STRETCH = .24, 9.5, 3.0
CLOUD_LIGHT = (4.0, .50, .12)                             # on the clouds: how strong the sun, the sky from above, the land from below

# a craft: 'at' (across -1..1, up -1..1 in the frame, metres from the camera), heading (degrees: 0 flying away from the
# camera, 90 to the right, 180 towards it), pitch (nose up), roll (right wing down), scale
FORMATS = {
    'wide': {'size': (2560, 1080), 'lens': 31, 'pitch': -2.5, 'title': {'lines': 1, 'h': .105, 'y': .055},
             'camel': {'at': (-.36, -.40, 23), 'heading': 118, 'pitch': 6, 'roll': 26},
             'lancaster': {'at': (.52, -.10, 86), 'heading': 124, 'pitch': 2, 'roll': 14},
             'zeppelin': {'at': (-.74, .10, 112), 'heading': 108, 'pitch': 0, 'roll': 0},
             'ufo': {'at': (.20, .36, 2600), 'heading': 20, 'pitch': 14, 'roll': -10, 'scale': 32},
             # clouds set by hand: across, where its base sits (up), how far, how wide (a share of the frame), which picture, how much taller
             'clouds': [(-.06, -.30, 2200, .20, 1, 1.0), (.84, -.02, 12000, .20, 2, 1.12), (-.52, .02, 16000, .22, 5, 1.1), (.40, .08, 26000, .16, 8, 1.0), (-.96, -.06, 9000, .20, 3, 1.0)]},
    '16x9': {'size': (1920, 1080), 'lens': 29, 'pitch': -3.0, 'title': {'lines': 1, 'h': .098, 'y': .055},
             'camel': {'at': (-.32, -.42, 18.5), 'heading': 118, 'pitch': 6, 'roll': 26},
             'lancaster': {'at': (.50, -.12, 70), 'heading': 124, 'pitch': 2, 'roll': 14},
             'zeppelin': {'at': (-.68, .12, 92), 'heading': 108, 'pitch': 0, 'roll': 0},
             'ufo': {'at': (.20, .40, 2600), 'heading': 20, 'pitch': 14, 'roll': -10, 'scale': 37},
             'clouds': [(-.06, -.30, 2200, .24, 1, 1.0), (.84, -.04, 12000, .24, 2, 1.12), (-.52, .0, 16000, .26, 5, 1.1), (.40, .06, 26000, .19, 8, 1.0), (-.96, -.08, 9000, .24, 3, 1.0)]},
    'square': {'size': (1080, 1080), 'lens': 36, 'pitch': -6.0, 'title': {'lines': 2, 'h': .112, 'y': .045},
               'camel': {'at': (-.20, -.52, 17.5), 'heading': 118, 'pitch': 6, 'roll': 26},
               'lancaster': {'at': (.42, -.10, 66), 'heading': 124, 'pitch': 2, 'roll': 14},
               'zeppelin': {'at': (-.58, .10, 80), 'heading': 108, 'pitch': 0, 'roll': 0},
               'ufo': {'at': (.16, .36, 2600), 'heading': 20, 'pitch': 14, 'roll': -10, 'scale': 30},
               'clouds': [(-.14, -.26, 2200, .34, 1, 1.0), (.80, -.04, 12000, .36, 2, 1.3), (-.56, .0, 16000, .38, 5, 1.1), (.40, .04, 26000, .28, 8, 1.0)]},
}
CRAFT = {'camel': 'sopwith-camel-f1.glb', 'lancaster': 'avro-lancaster-b1.glb', 'zeppelin': os.path.join('fantasy', 'dwarf-zeppelin.glb')}

# ------------------------------------------------------------------ the sky, the sun
def sun_dir():
    e, a = math.radians(SUN['elevation']), math.radians(SUN['azimuth']); return Vector((math.sin(a)*math.cos(e), math.cos(a)*math.cos(e), math.sin(e)))

def world(sc):
    w = bpy.data.worlds.new('hero-sky'); sc.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']
    sky = nt.nodes.new('ShaderNodeTexSky')
    kinds = [e.identifier for e in sky.bl_rna.properties['sky_type'].enum_items]
    sky.sky_type = 'MULTIPLE_SCATTERING' if 'MULTIPLE_SCATTERING' in kinds else 'NISHITA' if 'NISHITA' in kinds else kinds[0]
    sky.sun_elevation = math.radians(SUN['elevation']); sky.sun_rotation = math.radians(SUN['azimuth']); sky.sun_disc = False   # the sun itself is a lamp, below
    sky.altitude = CAM_H; sky.air_density = 1.0; sky.aerosol_density = 1.4; sky.ozone_density = 1.6
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 1, SKY_STRETCH)   # a wide picture sees only a narrow strip of sky: its height is stretched, so that strip still runs from the pale horizon up to blue
    nt.links.new(tc.outputs['Generated'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], sky.inputs['Vector'])
    nt.links.new(sky.outputs['Color'], bg.inputs['Color']); bg.inputs['Strength'].default_value = SKY_LIGHT
    sun = bpy.data.objects.new('hero-sun', bpy.data.lights.new('hero-sun', 'SUN')); sc.collection.objects.link(sun)
    sun.data.energy = SUN_LIGHT; sun.data.color = SUN_COL; sun.data.angle = math.radians(1.2)
    sun.rotation_euler = (-sun_dir()).to_track_quat('-Z', 'Y').to_euler(); return sun

# ------------------------------------------------------------------ the countryside
HAZE = (.60, .60, .63)                                    # the far air's own colour: the land and the clouds fade to it
def ground(sc):
    bpy.ops.mesh.primitive_plane_add(size=2.0e6, location=(0, 0, 0)); g = bpy.context.object; g.name = 'hero-ground'
    m = bpy.data.materials.new('hero-ground'); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; bs = N['Principled BSDF']
    geo = N.new('ShaderNodeNewGeometry')
    def scaled(k):
        v = N.new('ShaderNodeVectorMath'); v.operation = 'SCALE'; L.new(geo.outputs['Position'], v.inputs[0]); v.inputs['Scale'].default_value = k; return v.outputs['Vector']
    # fields: cells a few hundred metres across, each its own crop; hedges along their edges
    warp = N.new('ShaderNodeTexNoise'); warp.inputs['Scale'].default_value = 1.3; L.new(scaled(1/900), warp.inputs['Vector'])
    wv = N.new('ShaderNodeVectorMath'); wv.operation = 'MULTIPLY_ADD'; L.new(warp.outputs['Color'], wv.inputs[0]); wv.inputs[1].default_value = (.55, .55, 0); L.new(scaled(1/190), wv.inputs[2])
    vor = N.new('ShaderNodeTexVoronoi'); vor.voronoi_dimensions = '2D'; vor.distance = 'CHEBYCHEV'; vor.inputs['Scale'].default_value = 1; vor.inputs['Randomness'].default_value = .72; L.new(wv.outputs['Vector'], vor.inputs['Vector'])
    sep = N.new('ShaderNodeSeparateColor'); L.new(vor.outputs['Color'], sep.inputs['Color'])
    crop = N.new('ShaderNodeValToRGB'); cr = crop.color_ramp; cr.interpolation = 'CONSTANT'
    cols = [(.0, (.09, .21, .04)), (.15, (.16, .30, .05)), (.30, (.50, .42, .12)), (.42, (.11, .24, .045)), (.56, (.21, .34, .06)), (.68, (.62, .50, .16)), (.78, (.14, .27, .05)), (.90, (.24, .22, .08))]
    cr.elements[0].position = cols[0][0]; cr.elements[0].color = cols[0][1] + (1,); cr.elements[1].position = cols[1][0]; cr.elements[1].color = cols[1][1] + (1,)
    for p, c in cols[2:]: e = cr.elements.new(p); e.color = c + (1,)
    L.new(sep.outputs[0], crop.inputs['Fac'])
    edge = N.new('ShaderNodeTexVoronoi'); edge.voronoi_dimensions = '2D'; edge.distance = 'CHEBYCHEV'; edge.feature = 'F2'; edge.inputs['Scale'].default_value = 1; edge.inputs['Randomness'].default_value = .72; L.new(wv.outputs['Vector'], edge.inputs['Vector'])
    gap = N.new('ShaderNodeMath'); gap.operation = 'SUBTRACT'; L.new(edge.outputs['Distance'], gap.inputs[0]); L.new(vor.outputs['Distance'], gap.inputs[1])   # how near the next field: a hedge where they meet
    hedge = N.new('ShaderNodeMath'); hedge.operation = 'LESS_THAN'; L.new(gap.outputs[0], hedge.inputs[0]); hedge.inputs[1].default_value = .035
    # woods and big soft changes of tone
    wn = N.new('ShaderNodeTexNoise'); wn.inputs['Scale'].default_value = 1; wn.inputs['Detail'].default_value = 5; L.new(scaled(1/2600), wn.inputs['Vector'])
    wood = N.new('ShaderNodeMath'); wood.operation = 'GREATER_THAN'; L.new(wn.outputs['Fac'], wood.inputs[0]); wood.inputs[1].default_value = .60
    dark = N.new('ShaderNodeMath'); dark.operation = 'MAXIMUM'; L.new(hedge.outputs[0], dark.inputs[0]); L.new(wood.outputs[0], dark.inputs[1])
    mix1 = N.new('ShaderNodeMix'); mix1.data_type = 'RGBA'; L.new(dark.outputs[0], mix1.inputs['Factor']); L.new(crop.outputs['Color'], mix1.inputs['A']); mix1.inputs['B'].default_value = (.04, .10, .03, 1)
    rn = N.new('ShaderNodeTexNoise'); rn.inputs['Scale'].default_value = 1; rn.inputs['Detail'].default_value = 1.5; L.new(scaled(1/11000), rn.inputs['Vector'])      # a river: where a slow noise crosses its middle
    rd = N.new('ShaderNodeMath'); rd.operation = 'SUBTRACT'; L.new(rn.outputs['Fac'], rd.inputs[0]); rd.inputs[1].default_value = .5
    ra = N.new('ShaderNodeMath'); ra.operation = 'ABSOLUTE'; L.new(rd.outputs[0], ra.inputs[0]); river = N.new('ShaderNodeMath'); river.operation = 'LESS_THAN'; L.new(ra.outputs[0], river.inputs[0]); river.inputs[1].default_value = .0035
    mixr = N.new('ShaderNodeMix'); mixr.data_type = 'RGBA'; L.new(river.outputs[0], mixr.inputs['Factor']); L.new(mix1.outputs['Result'], mixr.inputs['A']); mixr.inputs['B'].default_value = (.34, .42, .50, 1); mix1 = mixr
    tn = N.new('ShaderNodeTexNoise'); tn.inputs['Scale'].default_value = 1; tn.inputs['Detail'].default_value = 3; L.new(scaled(1/9000), tn.inputs['Vector'])
    tone = N.new('ShaderNodeMapRange'); L.new(tn.outputs['Fac'], tone.inputs['Value']); tone.inputs['To Min'].default_value = .45; tone.inputs['To Max'].default_value = 1.6
    sn = N.new('ShaderNodeTexNoise'); sn.inputs['Scale'].default_value = 1; sn.inputs['Detail'].default_value = 2; L.new(scaled(1/3300), sn.inputs['Vector'])      # the clouds' shadows, lying in soft patches
    shd = N.new('ShaderNodeMapRange'); shd.interpolation_type = 'SMOOTHSTEP'; L.new(sn.outputs['Fac'], shd.inputs['Value']); shd.inputs['From Min'].default_value = .50; shd.inputs['From Max'].default_value = .60
    shd.inputs['To Min'].default_value = 1.0; shd.inputs['To Max'].default_value = .42
    tsh = N.new('ShaderNodeMath'); tsh.operation = 'MULTIPLY'; L.new(tone.outputs['Result'], tsh.inputs[0]); L.new(shd.outputs['Result'], tsh.inputs[1])
    tm = N.new('ShaderNodeVectorMath'); tm.operation = 'SCALE'; L.new(mix1.outputs['Result'], tm.inputs[0]); L.new(tsh.outputs[0], tm.inputs['Scale'])
    # the haze: the further off, the more the land takes the air's own pale colour
    cd = N.new('ShaderNodeCameraData'); hz = N.new('ShaderNodeMath'); hz.operation = 'DIVIDE'; L.new(cd.outputs['View Distance'], hz.inputs[0]); hz.inputs[1].default_value = -21000
    ex = N.new('ShaderNodeMath'); ex.operation = 'EXPONENT'; L.new(hz.outputs[0], ex.inputs[0])
    hf = N.new('ShaderNodeMath'); hf.operation = 'SUBTRACT'; hf.inputs[0].default_value = 1; L.new(ex.outputs[0], hf.inputs[1])
    hm = N.new('ShaderNodeMath'); hm.operation = 'MULTIPLY_ADD'; L.new(hf.outputs[0], hm.inputs[0]); hm.inputs[1].default_value = .92; hm.inputs[2].default_value = .06
    mix2 = N.new('ShaderNodeMix'); mix2.data_type = 'RGBA'; L.new(hm.outputs[0], mix2.inputs['Factor']); L.new(tm.outputs['Vector'], mix2.inputs['A']); mix2.inputs['B'].default_value = HAZE + (1,)
    L.new(mix2.outputs['Result'], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = .95
    em = hm.outputs[0]                                              # and glows with it a little, as lit air does
    L.new(mix2.outputs['Result'], bs.inputs['Emission Color']); es = N.new('ShaderNodeMath'); es.operation = 'MULTIPLY'; L.new(em, es.inputs[0]); es.inputs[1].default_value = .20; L.new(es.outputs[0], bs.inputs['Emission Strength'])
    g.data.materials.append(m); return g

# ------------------------------------------------------------------ the clouds
# Each cloud is a billboard: a picture of a true three-dimensional cumulus worked out here, with no renderer's help. A field
# of density is made from noise about a few lumps with a flat base; the sun's light is marched through it (the same sun as
# the scene's, so the clouds' lit side is the craft's lit side), with the sky's light from above and the land's from below;
# then it is seen through from the camera's side. The pictures are kept beside the output so a second run is quick.
CLOUD_VERSION = 4                                         # (raise it when the clouds' making changes, so the kept pictures are made again)
SPRITE = (576, 256, 400)                                  # voxels across, deep and up
def cloud_sprite(seed, kind):
    """one cumulus as (rows from the bottom, columns, 4): its light already multiplied by its cover, and its cover"""
    import numpy as np
    nx, ny, nz = SPRITE; rng = np.random.default_rng(seed)
    def noise(cells):                                               # smooth value noise, 0..1, 'cells' across
        c = (cells, max(2, round(cells*ny/nx)), max(2, round(cells*nz/nx))); g = rng.random((c[0]+2, c[1]+2, c[2]+2), dtype=np.float32)
        for ax, n in enumerate((nx, ny, nz)):
            t = np.linspace(0, c[ax], n, endpoint=False, dtype=np.float32); i = t.astype(np.int32); f = t - i; f = f*f*(3-2*f); sh = [1, 1, 1]; sh[ax] = n
            a0 = np.take(g, i, axis=ax); g = a0 + (np.take(g, i+1, axis=ax) - a0)*f.reshape(sh)
        return g
    X = (np.arange(nx, dtype=np.float32)[:, None, None] + .5)/nx; Y = (np.arange(ny, dtype=np.float32)[None, :, None] + .5)/nx; Z = (np.arange(nz, dtype=np.float32)[None, None, :] + .5)/nx
    yd, zd = ny/nx, nz/nx; base = .11
    # the lumps: a broad body on its base, towers on it (taller for a 'tower', wider and lower for a 'bank', one for a 'puff')
    lumps = []
    if kind == 'puff': lumps.append((.5, yd/2, base + .12, .20, .15, .13))
    else:
        w = .32 if kind == 'bank' else .28; lumps.append((.5, yd/2, base + .10, w, yd*.36, .13)); room = zd - base - .12
        for k in range(4 if kind == 'tower' else 5):
            r = .10 + .07*rng.random(); cx = .5 + (rng.random()-.5)*2*((.34 if kind == 'bank' else .24) - r*.5)
            top = (.14 + (room - .30)*rng.random()) if kind == 'tower' else (.12 + .12*rng.random())
            lumps.append((cx, yd/2 + (rng.random()-.5)*yd*.3, base + top, r, r*.9, r*(1.0 + .4*rng.random())))
        if kind == 'tower': lumps.append((.5 + (rng.random()-.5)*.08, yd/2, base + room - .12, .13, .11, .13)); lumps.append((.5 + (rng.random()-.5)*.10, yd/2, base + room*.55, .17, .13, .18))
    S = np.full((nx, ny, nz), -9, np.float32)
    for cx, cy, cz, rx, ry, rz in lumps: S = np.maximum(S, 1 - np.sqrt(((X-cx)/rx)**2 + ((Y-cy)/ry)**2 + ((Z-cz)/rz)**2))
    n = noise(3)*.50 + noise(7)*.30; S += 1.0*(n/.80 - .5); del n
    n = np.abs(noise(12) - .5)*1.0 + np.abs(noise(25) - .5)*.55 + np.abs(noise(51) - .5)*.30 + np.abs(noise(103) - .5)*.16; S += .52*(n - .50); del n   # billows: round heads with creases between, a cauliflower's
    S *= np.clip((Z - base)/.012, 0, 1); S += -.02; dens = np.clip(S*16, 0, 1); del S
    edge = np.clip(np.minimum(np.minimum(X, 1-X)/.07, np.minimum(Y, yd-Y)/.05), 0, 1)*np.clip((zd - Z)/.06, 0, 1); dens *= edge
    sig = dens*.30                                                   # optical depth a voxel
    # the sun's light: marched across from the sun's side, the shadow so far carried along the ray
    sd = sun_dir(); L = -sd; sgn = 1 if L.x >= 0 else -1; dy, dz = L.y/abs(L.x), L.z/abs(L.x); ds = 1/abs(sd.x)
    def shift(a, sy, sz):
        """a slice moved by a fraction of a voxel deep and up (what comes in from outside is clear air)"""
        def one(a, s, ax):
            k = math.floor(s); f = s - k; b = np.roll(a, k, axis=ax); c = np.roll(a, k+1, axis=ax)
            if k > 0: b[(slice(None),)*ax + (slice(0, k),)] = 0
            elif k < 0: b[(slice(None),)*ax + (slice(k, None),)] = 0
            if k+1 > 0: c[(slice(None),)*ax + (slice(0, k+1),)] = 0
            elif k+1 < 0: c[(slice(None),)*ax + (slice(k+1, None),)] = 0
            return b*(1-f) + c*f
        return one(one(a, sy, 0), sz, 1)
    tau = np.zeros((nx, ny, nz), np.float32); prev = np.zeros((ny, nz), np.float32)
    for i in (range(nx) if sgn > 0 else range(nx-1, -1, -1)):
        tau[i] = prev; prev = shift(prev + sig[i]*ds, dy, dz)
    # seen from the camera's side, front to back
    sun_c = (np.array(SUN_COL, np.float32)*.72 + .28)*CLOUD_LIGHT[0]; sky_c = np.array((.30, .40, .72), np.float32)*CLOUD_LIGHT[1]; gnd_c = np.array((.50, .44, .36), np.float32)*CLOUD_LIGHT[2]
    C = np.zeros((nx, nz, 3), np.float32); T = np.ones((nx, nz), np.float32)
    for j in range(ny):
        s_ = sig[:, j, :]
        if not s_.any(): continue
        t = tau[:, j, :]; up = np.cumsum(s_[:, ::-1], axis=1)[:, ::-1]; dn = np.cumsum(s_, axis=1)
        lit = (np.exp(-t) + .30*np.exp(-t*.30) + .10*np.exp(-t*.09) + .03*np.exp(-t*.027))/1.43          # the light that has wandered about inside keeps the shaded side from going black
        Lj = sun_c[None, None, :]*lit[..., None] + sky_c[None, None, :]*(.35 + .65*np.exp(-up*.16))[..., None] + gnd_c[None, None, :]*np.exp(-dn*.10)[..., None]
        a = 1 - np.exp(-s_); C += (T*a)[..., None]*Lj; T *= 1 - a
    out = np.concatenate([C, (1 - T)[..., None]], axis=2).transpose(1, 0, 2); return np.ascontiguousarray(out)

KINDS = ['tower', 'bank', 'tower', 'bank', 'puff', 'tower', 'bank', 'puff', 'tower', 'bank']
def cloud_images(out):
    import numpy as np
    ims = []
    for i, kind in enumerate(KINDS):
        f = os.path.join(out, '_hero-cloud%d-%d-%s-%d-%d-%d.npy' % (CLOUD_VERSION, i, kind, SUN['azimuth'], SUN['elevation'], SPRITE[0]))
        if os.path.exists(f): a = np.load(f)
        else: a = cloud_sprite(SEED + 31*i, kind); np.save(f, a); print('cloud', i, kind, 'made')
        im = bpy.data.images.new('hero-cloud-%d' % i, a.shape[1], a.shape[0], alpha=True, float_buffer=True); im.alpha_mode = 'CHANNEL_PACKED'
        im.pixels.foreach_set(a.ravel()); im.update(); ims.append(im)
    return ims

def cloud_material(im):
    """a billboard: the cloud's own light, what is behind showing where it does not cover; paler the further off it is"""
    m = bpy.data.materials.new('hero-' + im.name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links
    for n in list(N):
        if n.type != 'OUTPUT_MATERIAL': N.remove(n)
    out = next(n for n in N if n.type == 'OUTPUT_MATERIAL'); tx = N.new('ShaderNodeTexImage'); tx.image = im; tx.extension = 'CLIP'; tx.interpolation = 'Cubic'
    cd = N.new('ShaderNodeCameraData'); hz = N.new('ShaderNodeMapRange'); L.new(cd.outputs['View Distance'], hz.inputs['Value']); hz.inputs['From Min'].default_value = 1500; hz.inputs['From Max'].default_value = 70000
    hz.inputs['To Min'].default_value = 0; hz.inputs['To Max'].default_value = .60
    hc = N.new('ShaderNodeVectorMath'); hc.operation = 'SCALE'; hc.inputs[0].default_value = HAZE; L.new(tx.outputs['Alpha'], hc.inputs['Scale'])      # the haze, covered as the cloud is
    mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'; L.new(hz.outputs['Result'], mix.inputs['Factor']); L.new(tx.outputs['Color'], mix.inputs['A']); L.new(hc.outputs['Vector'], mix.inputs['B'])
    em = N.new('ShaderNodeEmission'); L.new(mix.outputs['Result'], em.inputs['Color']); em.inputs['Strength'].default_value = 1.0
    inv = N.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1; L.new(tx.outputs['Alpha'], inv.inputs[1])
    tr = N.new('ShaderNodeBsdfTransparent'); L.new(inv.outputs[0], tr.inputs['Color'])
    add = N.new('ShaderNodeAddShader'); L.new(em.outputs[0], add.inputs[0]); L.new(tr.outputs[0], add.inputs[1]); L.new(add.outputs[0], out.inputs['Surface']); return m

def clouds(sc, cam, F, out):
    """a field of cumulus under and about the camera's height, bigger ones standing up far off; a few set by hand where the
    picture wants them (by where they sit in the frame). Each stands upright, turned to face the camera."""
    mats = [cloud_material(im) for im in cloud_images(out)]; rnd = random.Random(SEED); eye = cam.matrix_world.translation; nx, ny, nz = SPRITE
    def board(c, w, k, tall=1.0):
        h = w*nz/nx*tall; d = Vector((c.x - eye.x, c.y - eye.y, 0)).normalized(); r = Vector((d.y, -d.x, 0))
        v = [c - r*w/2, c + r*w/2, c + r*w/2 + Vector((0, 0, h)), c - r*w/2 + Vector((0, 0, h))]
        me = bpy.data.meshes.new('hero-cloud'); me.from_pydata([tuple(p) for p in v], [], [(0, 1, 2, 3)]); uv = me.uv_layers.new(name='UVMap')
        for li, t in zip(range(4), ((0, 0), (1, 0), (1, 1), (0, 1))): uv.data[li].uv = t
        me.materials.append(mats[k]); o = bpy.data.objects.new('hero-cloud', me); sc.collection.objects.link(o)
        o.visible_shadow = False; o.visible_diffuse = False; o.visible_glossy = False; return o
    for i in range(34):                                             # the field, below the camera: thinning with distance, the far ones bigger
        y = 5200 + 52000*rnd.random()**1.4; x = (rnd.random()-.5)*2.0*(y*.75 + 1200); far = min(1.0, y/24000)
        k = rnd.choice([j for j, kd in enumerate(KINDS) if far > .3 or kd != 'tower'])
        w = (1000 + 1300*rnd.random())*(1 + 2.5*far*rnd.random()); board(Vector((x, y, 1150 + 300*rnd.random() - w*.06)), w, k, 1 + .15*far*rnd.random())
    for i in range(12):                                             # and a far, broken line of big ones along the horizon
        y = 55000 + 45000*rnd.random(); x = (i/11 - .5 + (rnd.random()-.5)*.10)*1.9*y; w = 6000 + 12000*rnd.random()
        board(Vector((x, y, 900 - w*.06)), w, rnd.randrange(len(KINDS)), .45 + .85*rnd.random())
    fr = cam.data.view_frame(scene=sc); span = 2*max(abs(v.x) for v in fr)/abs(fr[0].z)          # the frame's width, for each metre out
    for sx, sy, dist, share, k, tall in F.get('clouds', []):       # by hand: across, its base's place up the frame, how far, how wide, which picture, how much taller
        p = place(sc, cam, sx, sy, dist); w = share*span*dist; board(Vector((p.x, p.y, p.z - w*nz/nx*tall*.14)), w, k, tall)

# ------------------------------------------------------------------ the camera and where things sit in its frame
def camera(sc, F):
    cam = bpy.data.objects.new('hero-cam', bpy.data.cameras.new('hero-cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.lens = F['lens']; cam.data.sensor_width = 36; cam.data.clip_start = 1; cam.data.clip_end = 3.0e6
    cam.location = (0, 0, CAM_H); cam.rotation_euler = (math.radians(90 + F['pitch']), 0, 0); bpy.context.view_layer.update(); return cam

def place(sc, cam, sx, sy, dist):
    """the point 'dist' metres out along the ray through the frame at (sx, sy), each -1..1"""
    fr = cam.data.view_frame(scene=sc); a = max(abs(v.x) for v in fr); b = max(abs(v.y) for v in fr); z = fr[0].z
    return cam.matrix_world @ (Vector((sx*a, sy*b, z)).normalized()*dist)

def load(path):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path); new = [o for o in bpy.data.objects if o not in before]
    root = next(o for o in new if o.parent is None); return root, {o.name.split('.')[0]: o for o in new}

def pose(root, at, heading, pitch, roll, scale=1.0):
    root.rotation_mode = 'QUATERNION'
    q = Quaternion((0, 0, 1), -math.radians(heading)) @ Quaternion((1, 0, 0), math.radians(pitch)) @ Quaternion((0, 1, 0), math.radians(roll))
    root.rotation_quaternion = q; root.location = at; root.scale = (scale, scale, scale)

def turn(ob, deg):
    """a moving part about its own X axis, as the game turns it"""
    ob.rotation_mode = 'QUATERNION'; ob.rotation_quaternion = ob.rotation_quaternion @ Quaternion((1, 0, 0), math.radians(deg))

def blur_material():
    m = bpy.data.materials.new('hero-prop-blur'); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; bs = N['Principled BSDF']
    bs.inputs['Base Color'].default_value = (.05, .05, .05, 1); bs.inputs['Roughness'].default_value = .6
    tc = N.new('ShaderNodeTexCoord'); ln = N.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; L.new(tc.outputs['Object'], ln.inputs[0])
    ramp = N.new('ShaderNodeValToRGB'); cr = ramp.color_ramp; cr.elements[0].position = .12; cr.elements[0].color = (0, 0, 0, 1); cr.elements[1].position = 1.0; cr.elements[1].color = (.17, .17, .17, 1)
    e = cr.elements.new(.16); e.color = (.05, .05, .05, 1); L.new(ln.outputs['Value'], ramp.inputs['Fac']); L.new(ramp.outputs['Color'], bs.inputs['Alpha']); return m

def spin(parts, names, mat, rnd):
    """a turning propeller as the eye sees it: the blades caught at some place in their turn, and a faint disc of blur"""
    for n in names:
        p = parts.get(n)
        if not p: continue
        turn(p, rnd.random()*120); r = max(p.dimensions)/2
        bpy.ops.mesh.primitive_circle_add(vertices=48, radius=1, fill_type='NGON'); d = bpy.context.object; d.name = 'hero-blur'; d.data.materials.append(mat)
        d.parent = p; d.matrix_parent_inverse = Matrix.Identity(4); d.rotation_euler = (0, math.radians(90), 0); d.scale = (r, r, r); d.location = (.02, 0, 0)   # across the prop's X axis, which points forward
        d.visible_shadow = False

def crafts(sc, cam, F, ufo_path):
    rnd = random.Random(SEED + 7); blur = blur_material(); out = {}
    for k in ('camel', 'lancaster', 'zeppelin'):
        C = F[k]; root, parts = load(os.path.join(MODELS, CRAFT[k])); pose(root, place(sc, cam, *C['at']), C['heading'], C['pitch'], C['roll'], C.get('scale', 1)); out[k] = (root, parts)
    spin(out['camel'][1], ['prop'], blur, rnd); spin(out['lancaster'][1], ['prop', 'prop2', 'prop3', 'prop4'], blur, rnd)
    P = out['lancaster'][1]
    for g in ('gear_l', 'gear_r'): turn(P[g], -90)                  # wheels up
    turn(P['turret_dorsal'], 35); turn(P['turret_tail'], -20); turn(P['turret_tail_guns'], 8)
    P = out['camel'][1]; turn(P['elevator'], -6); turn(P['aileron_l'], 8); turn(P['aileron_r'], 8)
    for m in bpy.data.materials:                                     # the zeppelin's crystal, glowing a little more for the picture
        if m.name.startswith('dwarf-zeppelin-crystal'): m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 9.0
    C = F['ufo']; root, parts = load(ufo_path); pose(root, place(sc, cam, *C['at']), C['heading'], C['pitch'], C['roll'], C['scale']); out['ufo'] = (root, parts)
    for m in bpy.data.materials:
        if not m.name.startswith('ufo-'): continue
        bs = m.node_tree.nodes['Principled BSDF']
        if m.name.split('.')[0].endswith('-glow'): bs.inputs['Emission Strength'].default_value = 140.0; continue
        bs.inputs['Metallic'].default_value = .7; bs.inputs['Roughness'].default_value = .36
        nt = m.node_tree; out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'); em = nt.nodes.new('ShaderNodeEmission'); em.inputs['Color'].default_value = HAZE + (1,); em.inputs['Strength'].default_value = UFO_VEIL[1]
        mx = nt.nodes.new('ShaderNodeMixShader'); mx.inputs['Fac'].default_value = UFO_VEIL[0]; nt.links.new(bs.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs['Surface'])   # far off: veiled by the air between
    return out

# ------------------------------------------------------------------ one picture
def render(name, out, scale, samples, ufo_path):
    F = FORMATS[name]; bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples; sc.cycles.use_denoising = True
    try: sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception: pass
    sc.cycles.max_bounces = 5; sc.cycles.diffuse_bounces = 2; sc.cycles.glossy_bounces = 3; sc.cycles.transparent_max_bounces = 48; sc.cycles.volume_bounces = 0
    sc.cycles.caustics_reflective = False; sc.cycles.caustics_refractive = False
    sc.cycles.sample_clamp_indirect = 6.0
    sc.render.resolution_x = int(F['size'][0]*scale); sc.render.resolution_y = int(F['size'][1]*scale); sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_depth = '16'; sc.render.film_transparent = False
    sc.view_settings.view_transform = 'AgX' if 'AgX' in [e.identifier for e in sc.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Filmic'
    try: sc.view_settings.look = 'AgX - Punchy'
    except Exception: pass
    sc.view_settings.exposure = F.get('exposure', 0.0)
    world(sc); cam = camera(sc, F); ground(sc); clouds(sc, cam, F, out); crafts(sc, cam, F, ufo_path)
    import time
    raw = os.path.join(out, '_hero-%s-raw.png' % name); sc.render.filepath = raw; t0 = time.time(); bpy.ops.render.render(write_still=True); print('hero', name, 'rendered in %d s' % (time.time()-t0)); return raw

# ------------------------------------------------------------------ afterwards: the lights' glow, the title
def font_path():
    """a strong slab or serif found on the system: the first of these that fc-list knows"""
    import subprocess
    wanted = ['Bitter', 'Gelasio', 'Cardo', 'Lora', 'Crimson Text', 'DejaVu Serif']
    try: listed = subprocess.run(['fc-list', ':', 'family', 'file', 'style'], capture_output=True, text=True).stdout.splitlines()
    except Exception: listed = []
    for fam in wanted:
        cands = [l.split(':')[0] for l in listed if (': ' + fam) in l and 'Italic' not in l.split(':')[0] and 'Italic' not in l]
        if cands: return sorted(cands, key=lambda p: ('Bold' not in p and 'wght' not in p and 'Variable' not in p, p))[0], fam
    return None, None

def finish(name, raw, out, scale):
    from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
    F = FORMATS[name]; im = Image.open(raw).convert('RGB'); W, H = im.size
    # the lights' glow: what is brightest and most coloured spreads a little (done at a quarter of the size)
    small = im.resize((W//4, H//4), Image.BILINEAR); r, g, b = small.split()
    mx = ImageChops.lighter(ImageChops.lighter(r, g), b); mn = ImageChops.darker(ImageChops.darker(r, g), b); sat = ImageChops.subtract(mx, mn)
    key = Image.eval(mx, lambda v: 255 if v > 222 else 0); key = ImageChops.multiply(key, Image.eval(sat, lambda v: min(255, v*5)))
    glow = Image.composite(small, Image.new('RGB', small.size, 0), key)
    glow = ImageChops.add(glow.filter(ImageFilter.GaussianBlur(max(1, W/4/260))), glow.filter(ImageFilter.GaussianBlur(max(2, W/4/70))))
    im = ImageChops.screen(im, glow.resize((W, H), Image.BILINEAR))
    # the low sun's warmth spreading in from its side of the picture, and a little more bite
    gl = Image.radial_gradient('L').resize((int(W*1.5), int(H*2.2))); gl = Image.eval(gl, lambda v: max(0, 255 - int(v*1.25)))
    sun_side = -1 if sun_dir().x < 0 else 1; warm = Image.new('L', (W, H), 0); warm.paste(gl, (int((-.75 if sun_side < 0 else .25)*W), int(H*.42 - H*1.1)))
    im = ImageChops.screen(im, Image.merge('RGB', (Image.eval(warm, lambda v: int(v*.30)), Image.eval(warm, lambda v: int(v*.17)), Image.eval(warm, lambda v: int(v*.04)))))
    curve = [int(255*(.5 + .5*math.tanh((v/255 - .5)*2.5)/math.tanh(1.25))*.55 + v*.45) for v in range(256)]; im = im.point(curve*3)
    # a little darker towards the corners, to hold the eye in
    vg = Image.radial_gradient('L').resize((W, H)); vg = Image.eval(vg, lambda v: int(255 - max(0, v - 120)*.42)); im = ImageChops.multiply(im, Image.merge('RGB', (vg, vg, vg)))
    im.save(os.path.join(out, 'hero-%s-notext.png' % name))
    # the title across the top: cream letters, a soft dark shadow under them, a hair of dark edge
    path, fam = font_path(); T = F['title']; h = int(H*T['h'])
    def face(size, weight):
        f = ImageFont.truetype(path, size) if path else ImageFont.load_default()
        try: f.set_variation_by_axes([weight])
        except Exception: pass
        return f
    def run(text, size, weight, track):                               # a line set letter by letter, so it can be spaced out
        f = face(size, weight); x = 0; glyphs = []
        for ch in text: glyphs.append((ch, x)); x += f.getlength(ch) + track
        return f, glyphs, x - track
    if T['lines'] == 1:
        big = run(TITLE[0], h, 900, h*.045); sm = run(TITLE[1], h, 500, h*.075); gap = h*.42; total = big[2] + gap + sm[2]
        if total > W*.94: k = W*.94/total; h = int(h*k); big = run(TITLE[0], h, 900, h*.045); sm = run(TITLE[1], h, 500, h*.075); gap = h*.42; total = big[2] + gap + sm[2]
        x0 = (W - total)/2; y0 = H*T['y']; rows = [(big, x0, y0), (sm, x0 + big[2] + gap, y0)]
    else:
        big = run(TITLE[0], h, 900, h*.05); k = min(1.0, W*.88/big[2]); h = int(h*k); big = run(TITLE[0], h, 900, h*.05)
        h2 = int(h*.50); sm = run(TITLE[1], h2, 600, 0); tr = (big[2] - sm[2])/(len(TITLE[1])-1); sm = run(TITLE[1], h2, 600, max(0, tr))
        y0 = H*T['y']; rows = [(big, (W - big[2])/2, y0), (sm, (W - sm[2])/2, y0 + h*1.12)]
    mask = Image.new('L', (W, H), 0); d = ImageDraw.Draw(mask)
    for (f, glyphs, _), x0, y0 in rows:
        for ch, x in glyphs: d.text((x0 + x, y0), ch, font=f, fill=255)
    off = max(2, int(h*.045)); sh = ImageChops.offset(mask, off, off).filter(ImageFilter.GaussianBlur(h*.10)); sh = Image.eval(sh, lambda v: int(min(255, v*1.15)*.72))
    edge = mask.filter(ImageFilter.MaxFilter(3 if h < 90 else 5)); edge = Image.eval(edge, lambda v: int(v*.55))
    im = Image.composite(Image.new('RGB', (W, H), (18, 14, 22)), im, ImageChops.lighter(sh, edge))
    ink = Image.linear_gradient('L').resize((W, H)); top, bot = (255, 244, 214), (240, 198, 128)     # cream, warming towards the letters' feet
    y_a, y_b = int(H*T['y']), int(H*T['y'] + h*(1.3 if T['lines'] == 1 else 1.9))
    grad = Image.new('RGB', (W, H), top); px = ImageDraw.Draw(grad)
    for y in range(max(0, y_a), min(H, y_b + 1)):
        t = (y - y_a)/max(1, y_b - y_a); px.line([(0, y), (W, y)], fill=tuple(int(top[i] + (bot[i]-top[i])*t) for i in range(3)))
    px.rectangle([0, min(H, y_b), W, H], fill=bot)
    im = Image.composite(grad, im, mask); im.save(os.path.join(out, 'hero-%s.png' % name)); print('hero', name, 'written,', W, 'x', H, '(title in', fam, ')')

def main():
    a = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    opt = lambda k, d: a[a.index(k)+1] if k in a else d
    out = opt('--out', os.path.join(os.path.expanduser('~'), 'rabblings-hero')); os.makedirs(out, exist_ok=True)
    scale = float(opt('--scale', 1)); samples = int(opt('--samples', 32)); ufo = opt('--ufo', os.path.join(out, 'ufo-warden.glb'))
    for name in opt('--only', 'wide,16x9,square').split(','):
        raw = os.path.join(out, '_hero-%s-raw.png' % name)
        if '--post' not in a: raw = render(name, out, scale, samples, ufo)
        finish(name, raw, out, scale)

if __name__ == '__main__': main()
