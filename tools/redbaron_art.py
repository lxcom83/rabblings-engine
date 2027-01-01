"""Red Baron 3D's Rabblings art, made ready for the page: our dial faces, medals and rank badges (art/redbaron/, drawn by
tools/rabblings_insignia.py) and the pictures made with Gemini for us, cut to the sizes the screens need, into redbaron/art/.
     python3 tools/redbaron_art.py <folder of the Gemini pictures> [<repo>]
   The Gemini pictures keep the names they were made under (redbaron-U2-hangar-background.jpg, C5-needles-set-01.jpg ...).
   Needles come on a magenta ground: that is keyed out to see-through, and each is cut to its own size with its pivot
   (the hole it turns on) noted in needles.json. Nothing of the original game is read or written."""
import sys, os, json
from PIL import Image
import numpy as np
src = sys.argv[1]; repo = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
out = os.path.join(repo, 'redbaron', 'art'); os.makedirs(out, exist_ok=True)
def S(n): return os.path.join(src, n)
def jpg(name, to, size, q=80, cover=False):
    im = Image.open(S(name)).convert('RGB')
    if cover: im = im.resize(size, Image.LANCZOS)
    else: im.thumbnail(size, Image.LANCZOS)
    im.save(os.path.join(out, to), quality=q, optimize=True, progressive=True)
# rooms, papers, the after-flight scenes
jpg('redbaron-U2-hangar-background.jpg', 'hangar.jpg', (1344, 756), 72)
jpg('redbaron-U3-squadron-office.jpg', 'office.jpg', (1344, 756), 72)
jpg('redbaron-U4-briefing-map-paper.jpg', 'map-paper.jpg', (768, 768), 74)
for i in range(1, 5): jpg('redbaron-U8-letter-paper-%02d.jpg' % i, 'letter-%02d.jpg' % i, (640, 640), 74)
jpg('redbaron-U9-rough-landing.jpg', 'after-rough-landing.jpg', (1344, 756), 72)
jpg('redbaron-U9-helped-home.jpg', 'after-helped-home.jpg', (1344, 756), 72)
jpg('redbaron-U9-resting.jpg', 'after-resting.jpg', (1344, 756), 72)
jpg('G2-ploughed-field.jpg', 'field-ploughed.jpg', (512, 512), 80, cover=True)
# our own dial faces, medals and rank badges, at the sizes shown
art = os.path.join(repo, 'art', 'redbaron')
for f in sorted(os.listdir(art)):
    if not f.endswith('.png'): continue
    im = Image.open(os.path.join(art, f)).convert('RGBA')
    n = 256 if f.startswith('gauge-') else 128
    im.thumbnail((n, n), Image.LANCZOS); im.save(os.path.join(out, f), optimize=True)
# the needles: magenta keyed out, cut to the needle, pointing right, pivot noted
piv = {}
for i, name in [(1, 'brass'), (2, 'black')]:
    a = np.asarray(Image.open(S('C5-needles-set-%02d.jpg' % i)).convert('RGB')).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mag = np.minimum(r, b) - g                      # how magenta a pixel is
    al = np.clip(1 - (mag - 60) / 120, 0, 1)        # magenta ground see-through, the needle solid, a soft edge between
    spill = np.clip(np.minimum(r, b) - g, 0, None) * (1 - al)
    rgb = a.copy(); rgb[..., 0] -= spill; rgb[..., 2] -= spill   # take the pink off the soft edge
    ys, xs = np.nonzero(al > .5); x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    # the pivot: the hole, the most see-through spot inside the needle's widest part (its hub)
    cols = (al > .5).sum(0); hubx = int(np.argmax(cols[x0:x1 + 1])) + x0
    col = al[y0:y1 + 1, hubx]; inner = np.nonzero(col > .5)[0]; cy = int((inner.min() + inner.max()) / 2) + y0
    from scipy import ndimage                         # the hole: the see-through spot shut inside the needle
    lab, n = ndimage.label(al < .5); outside = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])))
    holes = [k for k in range(1, n + 1) if k not in outside]
    k = max(holes, key=lambda k: (lab == k).sum()); hy, hx = np.nonzero(lab == k); px, py = hx.mean(), hy.mean()
    pad = 4; x0, y0, x1, y1 = x0 - pad, y0 - pad, x1 + pad, y1 + pad
    im = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), al * 255]).astype(np.uint8), 'RGBA').crop((x0, y0, x1 + 1, y1 + 1))
    kk = 512 / im.width; im = im.resize((512, max(8, round(im.height * kk))), Image.LANCZOS)
    im.save(os.path.join(out, 'needle-%s.png' % name), optimize=True)
    piv[name] = {'pivot': [round((px - x0) * kk, 1), round((py - y0) * kk, 1)], 'tip': [round((xs.max() - x0) * kk, 1), round((py - y0) * kk, 1)], 'size': [im.width, im.height]}
json.dump({'_about': 'Our needles, pointing right: pivot is the hole they turn on, tip the point, in the picture\'s pixels', **piv}, open(os.path.join(out, 'needles.json'), 'w'), indent=1)
for f in sorted(os.listdir(out)): print('%-28s %4d kB' % (f, os.path.getsize(os.path.join(out, f)) // 1024))
# ---- the pictures made with Gemini for us and accepted on 28 Dec 2026 ----
def has(n): return os.path.exists(S(n))
def room43(name, to, x0):
    """a room's backdrop: the 640 by 480 screen's shape (4:3), cut from the 16:9 picture at x0 (left edge, in its pixels)"""
    im = Image.open(S(name)).convert('RGB'); w, h = im.size; cw = round(h * 4 / 3)
    im = im.crop((x0, 0, x0 + cw, h)); im.thumbnail((1600, 1200), Image.LANCZOS)
    im.save(os.path.join(out, to), quality=82, optimize=True, progressive=True)
if has('redbaron-R1-room-single-mission.jpg'):
    room43('redbaron-R1-room-single-mission.jpg', 'room-single.jpg', 0)      # the plain tent wall under the plates on the left
    room43('redbaron-R2-room-preferences.jpg', 'room-prefs.jpg', 168)        # the tool board clear of the plates
    room43('redbaron-R3-medal-case.jpg', 'medal-case.jpg', 168)              # the case in the middle: rbrooms.js BOX_OURS is its lid
    room43('redbaron-R4-room-aces.jpg', 'room-aces.jpg', 336)                # the armchairs and window beside the dossiers
    for i, n in enumerate(['dawn', 'lines', 'duel', 'home'], 1):              # the opening stills, kept 16:9 (shown to fill the screen)
        jpg('redbaron-F%d-opening-%s.jpg' % (i, n), 'opening-%d.jpg' % i, (1600, 900), 82)
    # the realism slider's plate and knob: on flat magenta, keyed out, each cut to itself
    a = np.asarray(Image.open(S('redbaron-R5-slider-plate.jpg')).convert('RGB')).astype(np.float32)
    mag = np.minimum(a[..., 0], a[..., 2]) - a[..., 1]; al = np.clip(1 - (mag - 60) / 120, 0, 1)
    spill = np.clip(mag, 0, None) * (1 - al); rgb = a.copy(); rgb[..., 0] -= spill; rgb[..., 2] -= spill
    from scipy import ndimage
    lab, n = ndimage.label(al > .5); sizes = ndimage.sum(al > .5, lab, range(1, n + 1)); big = np.argsort(sizes)[::-1][:2] + 1
    parts = sorted([ndimage.find_objects((lab == k).astype(int))[0] for k in big], key=lambda s: s[0].start)   # the plate above, the knob below
    for sl, to, wmax in zip(parts, ['slider-plate.png', 'slider-knob.png'], [512, 96]):
        im = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), al * 255]).astype(np.uint8)[sl], 'RGBA'); im.thumbnail((wmax, wmax), Image.LANCZOS)
        im.save(os.path.join(out, to), optimize=True)
    # the cockpit: four blank panel boards (rbpit.js cuts the dial holes), the leather rim and the fabric sides
    for i, n in enumerate(['dark-wood', 'light-wood', 'grey-metal', 'aluminium'], 1):
        jpg('redbaron-P%d-panel-%s.jpg' % (i, n), 'panel-%s.jpg' % n, (1024, 512), 82, cover=True)
    jpg('redbaron-P5-cockpit-rim.jpg', 'cockpit-rim.jpg', (1024, 256), 82, cover=True)
    jpg('redbaron-P6-cockpit-side.jpg', 'cockpit-side.jpg', (512, 512), 82, cover=True)
# the seasons' ground (redbaron/rbground.js): whole pictures for the village and the wrecked ground, field crops for the
# ground under roads, rivers and rails, and the surfaces laid along them; ground.json the water's colour, measured on it
G = os.path.join(out, 'ground'); SEASON = {'a': 'fall', 'b': 'winter', 'c': 'spring'}
if any(f.startswith('rbseason-') for f in os.listdir(src)):
    os.makedirs(G, exist_ok=True); meta = {'_about': 'Measured on our seasons\' pictures by tools/redbaron_art.py: the water\'s mean colour (0 to 255)'}
    def seamless(im):
        """a crop made to tile: blended towards its own copy turned half round, whose join is in the middle, near the edges"""
        a = np.asarray(im).astype(np.float32); h, w = a.shape[:2]; r = np.roll(np.roll(a, h // 2, 0), w // 2, 1)
        ex = np.minimum(np.arange(w), w - 1 - np.arange(w)) / (w / 2); ey = np.minimum(np.arange(h), h - 1 - np.arange(h)) / (h / 2)
        m = np.clip(1 - np.minimum(ey[:, None], ex[None, :]) / .5, 0, 1)[..., None] ** 1.5   # 1 at the edges, 0 from a quarter in
        return Image.fromarray(np.clip(a * (1 - m) + r * m, 0, 255).astype(np.uint8))
    def cut(name, to, box=None, size=256, rot=0, tile=True):
        im = Image.open(S(name)).convert('RGB')
        if box: im = im.crop((box[0], box[1], box[0] + box[2], box[1] + box[3]))
        if rot: im = im.rotate(rot, expand=True)
        im = im.resize(size if isinstance(size, tuple) else (size, size), Image.LANCZOS)
        if box and tile: im = seamless(im)   # a crop of a bigger picture: made to tile, as the ground repeats it cell by cell
        im.save(os.path.join(G, to), quality=82, optimize=True, progressive=True)
    for f in sorted(os.listdir(src)):
        m = __import__('re').match(r'rbseason-G(\d)([abc])-', f)
        if not m: continue
        g, s = int(m.group(1)), SEASON[m.group(2)]
        if g == 4: cut(f, 'village-%s.jpg' % s, size=640)      # rbground.js takes a part of it for each of the game's village pictures
        elif g == 8: cut(f, 'front-%s.jpg' % s, size=640)
        elif g in (1, 2, 3): cut(f, '%s-%s.jpg' % ({1: 'open', 2: 'fields', 3: 'woods'}[g], s))   # whole: they tile, as the game's cells repeat them
        elif g == 9: cut(f, 'aero-%s.jpg' % s, {'fall': (760, 328, 200, 200), 'winter': (352, 688, 200, 200), 'spring': (640, 88, 200, 200)}[s])   # the plainest of the field's grass, clear of the hangars and the worn tracks (the game stands its own hangars there)
        elif g == 5: cut(f, 'road-%s.jpg' % s, (390, 70, 240, 240) if s == 'fall' else (700, 380, 260, 260)); cut(f, 'road-%s-way.jpg' % s, (482, 482, 60, 60), 64)   # fields between the arms; the crossing's dirt
        elif g == 6 and s == 'winter': cut(f, 'rail-%s.jpg' % s, (40, 600, 300, 300)); cut(f, 'rail-%s-way.jpg' % s, (466, 0, 104, 280), (256, 96), 90, tile=False)   # fields; the tracks where they run side by side, turned to run across
        elif g == 6: cut(f, 'rail-%s.jpg' % s, (40, 600, 300, 300)); cut(f, 'rail-%s-way.jpg' % s, (700, 494, 280, 40) if s == 'fall' else (620, 494, 280, 34), (256, 96), tile=False)   # fields; the line where it runs alone, straight across
        elif g == 7:
            cut(f, 'river-%s.jpg' % s, {'fall': (560, 0, 280, 180), 'winter': (620, 20, 300, 230), 'spring': (560, 20, 300, 230)}[s])
            a = np.asarray(Image.open(S(f)).convert('RGB')).astype(np.float32); r, gg, b = a[..., 0], a[..., 1], a[..., 2]
            w = (b > r + 6) & (b > gg - 12) & (r + gg + b < 3 * 120)   # the open water, not the ice or the snow on its banks
            meta['river-' + s] = [int(v) for v in a[w].mean(0)]
    json.dump(meta, open(os.path.join(G, 'ground.json'), 'w'), indent=1)
    for f in sorted(os.listdir(G)): print('ground/%-24s %4d kB' % (f, os.path.getsize(os.path.join(G, f)) // 1024))
