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
