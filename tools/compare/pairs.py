#!/usr/bin/env python3
"""Compare our screenshots with the original's at a game's comparison points.

  pairs.py GAME/compare.yaml ORIG_DIR OURS_DIR [-o OUT] [--only id,id] [--accept id,id|all]

Read report.txt (also printed). Open only the pictures it names. See README.md.
Exit: 0 fine, 1 a pair that used to match no longer does, 2 bad input.
"""
import argparse
import json
import os
import re
import sys

import numpy as np
import yaml
from PIL import Image, ImageDraw

from common import OUT_ROOT, die, out_dir

DEFAULTS = {'tolerance': 24,   # a pixel differs when any of R, G, B is further apart than this
            'threshold': 0.5,  # percent of a region's pixels that may differ
            'shift': 4,        # search this far for a better whole-pixel fit; 0 = off
            'worse_by': 0.1}   # percentage points that count as worse or better


def rect(v, what):
    if not (isinstance(v, (list, tuple)) and len(v) == 4 and all(isinstance(n, int) for n in v)
            and v[2] > 0 and v[3] > 0):
        die('%s: a rectangle is [x, y, width, height], got %r' % (what, v))
    return v


def load_list(path):
    try:
        with open(path, encoding='utf-8') as f:
            doc = yaml.safe_load(f)
    except (OSError, yaml.YAMLError) as e:
        die('cannot read %s: %s' % (path, e))
    if not isinstance(doc, dict) or not isinstance(doc.get('points'), list) or not doc['points']:
        die('%s needs a "points:" list' % path)
    seen = set()
    for p in doc['points']:
        if not isinstance(p, dict) or not p.get('id'):
            die('every point needs an id')
        p['id'] = str(p['id'])
        if not re.fullmatch(r'[\w.\-]+', p['id']) or p['id'] in seen:
            die('point id %r is repeated or not a plain name' % p['id'])
        seen.add(p['id'])
    return doc


def settings(doc, point):
    s = dict(DEFAULTS)
    for d in (doc, point):
        s.update({k: d[k] for k in DEFAULTS if k in d})
    return s


def regions_of(doc, point, size, s):
    """[(name, x, y, w, h, tolerance, threshold)]. "all" is always measured.
    A point's `regions` is a list of names from the game's `regions`, or its own mapping."""
    named = doc.get('regions') or {}
    want = point.get('regions', list(named))
    if isinstance(want, list):
        unknown = [n for n in want if n not in named]
        if unknown:
            die('%s: no region called %s' % (point['id'], ', '.join(map(str, unknown))))
        want = {n: named[n] for n in want}
    want = dict(want)
    want.setdefault('all', named.get('all', [0, 0, size[0], size[1]]))
    out = []
    for name, v in want.items():
        o = v if isinstance(v, dict) else {'rect': v}
        x, y, w, h = rect(o.get('rect', [0, 0, size[0], size[1]]), '%s region %s' % (point['id'], name))
        if x < 0 or y < 0 or x + w > size[0] or y + h > size[1]:
            die('%s region %s runs outside the %dx%d picture' % (point['id'], name, *size))
        out.append((str(name), x, y, w, h, o.get('tolerance', s['tolerance']), o.get('threshold', s['threshold'])))
    return out


def load_side(path, crop, scale, size):
    """A shot, cropped (file pixels) and brought to `size` (the original's own pixels).
    Returns the picture and, if the shapes did not agree, a note saying so."""
    im = Image.open(path).convert('RGB')
    if crop:
        x, y, w, h = rect(crop, path + ' crop')
        if x < 0 or y < 0 or x + w > im.width or y + h > im.height:
            die('crop %s runs outside %s (%dx%d)' % (crop, path, *im.size))
        im = im.crop((x, y, x + w, y + h))
    if size is None:
        size = (round(im.width / scale), round(im.height / scale))
    note = None
    if abs(im.width / im.height - size[0] / size[1]) > 0.01 * size[0] / size[1]:
        note = 'shape %dx%d is not %dx%d: stretched to fit' % (*im.size, *size)
    if im.size != size:
        im = im.resize(size, Image.NEAREST)
    return im, note


def overlap(a, b, dx, dy):
    """a and b cut to the area they share when b is moved by dx, dy (in a's frame)."""
    h, w = a.shape[:2]
    ya, yb = slice(max(dy, 0), h + min(dy, 0)), slice(max(-dy, 0), h + min(-dy, 0))
    xa, xb = slice(max(dx, 0), w + min(dx, 0)), slice(max(-dx, 0), w + min(-dx, 0))
    return a[ya, xa], b[yb, xb], (ya, xa)


def best_shift(a, b, mask, tol, reach):
    """The move of ours that best fits the original. Only a clearly better fit counts,
    so noise never reports a shift."""
    def score(dx, dy):
        ca, cb, at = overlap(a, b, dx, dy)
        m = mask[at]
        return ((np.abs(ca - cb).max(axis=2) > tol) & m).sum() / max(m.sum(), 1)
    still = score(0, 0)
    best = (still, 0, 0, 0)
    reach = min(reach, a.shape[0] - 1, a.shape[1] - 1)
    if still:
        for dy in range(-reach, reach + 1):
            for dx in range(-reach, reach + 1):
                c = (score(dx, dy), abs(dx) + abs(dy), dx, dy)
                best = min(best, c)
    return (best[2], best[3]) if best[0] < still * 0.6 else (0, 0)


def measure(doc, point, orig_path, ours_path):
    s = settings(doc, point)
    get = lambda k, d=None: point.get(k, doc.get(k, d))
    scale = get('scale', 1)
    size = get('size')
    a, note_a = load_side(orig_path, get('crop'), scale, tuple(size) if size else None)
    b, note_b = load_side(ours_path, get('ours_crop'), get('ours_scale', scale), a.size)
    regions = regions_of(doc, point, a.size, s)
    A, B = np.asarray(a, np.int16), np.asarray(b, np.int16)
    mask = np.ones(A.shape[:2], bool)
    for r in (doc.get('ignore') or []) + (point.get('ignore') or []):
        x, y, w, h = rect(r, point['id'] + ' ignore')
        mask[y:y + h, x:x + w] = False
    dx, dy = best_shift(A, B, mask, s['tolerance'], s['shift']) if s['shift'] else (0, 0)
    ca, cb, at = overlap(A, B, dx, dy)
    delta = np.zeros(A.shape[:2], np.int16)
    mean = np.zeros(A.shape[:2], np.float32)
    seen = np.zeros(A.shape[:2], bool)
    d = np.abs(ca - cb)
    delta[at], mean[at], seen[at] = d.max(axis=2), d.mean(axis=2), True
    seen &= mask
    res, differs = {}, np.zeros(A.shape[:2], bool)
    for name, x, y, w, h, tol, limit in regions:
        cut = (slice(y, y + h), slice(x, x + w))
        m = seen[cut]
        n = max(int(m.sum()), 1)
        bad = (delta[cut] > tol) & m
        differs[cut] |= bad
        pct = 100.0 * int(bad.sum()) / n
        res[name] = {'pct': round(pct, 3), 'mean': round(float(mean[cut][m].sum()) / n, 3),
                     'limit': limit, 'over': bool(pct > limit), 'rect': [x, y, w, h]}
    notes = [n for n in (note_a, note_b) if n]
    if dx or dy:
        notes.append('ours is out of place: moving it %+d,%+d fits' % (dx, dy))
    return {'regions': res, 'shift': [dx, dy], 'notes': notes}, a, b, differs


def picture(path, a, b, differs, result):
    """Original, ours, and ours greyed with the differing pixels red, at most 800 wide."""
    grey = np.asarray(b.convert('L'), np.uint8) // 3
    d = np.stack([grey] * 3, axis=2)
    d[differs] = (255, 40, 40)
    diff = Image.fromarray(d)
    across = 3 if a.width <= 264 else 2
    pw = (800 - 4 * (across - 1)) // across
    f = pw / a.width
    f = max(1, int(f)) if f >= 1 else f
    pw, ph = max(1, round(a.width * f)), max(1, round(a.height * f))
    panels = [im.resize((pw, ph), Image.NEAREST if f >= 1 else Image.BOX) for im in (a, b, diff)]
    pen = ImageDraw.Draw(panels[2])
    for name, r in result['regions'].items():
        if r['over'] and name != 'all':
            x, y, w, h = r['rect']
            pen.rectangle([x * f, y * f, (x + w) * f - 1, (y + h) * f - 1], outline=(255, 220, 0))
            pen.text((x * f + 2, y * f + 1), name, fill=(255, 220, 0))
    rows = (3 + across - 1) // across
    sheet = Image.new('RGB', (max(across * pw + 4 * (across - 1), 200), rows * (ph + 14)), (40, 40, 48))
    pen = ImageDraw.Draw(sheet)
    for i, (label, im) in enumerate(zip(('original', 'ours', 'difference'), panels)):
        x, y = (i % across) * (pw + 4), (i // across) * (ph + 14)
        pen.text((x + 2, y + 1), label, fill=(255, 220, 120))
        sheet.paste(im, (x, y + 14))
    sheet.save(path, optimize=True)


def numbers(res):
    over = [(n, r) for n, r in res['regions'].items() if r['over']]
    shown = over or [('all', res['regions']['all'])]
    return ', '.join('%s %.2f%% (limit %g, mean %.1f)' % (n, r['pct'], r['limit'], r['mean']) for n, r in shown)


def change(old, new, worse_by):
    """'worse', 'better' or None between two measured results."""
    up = down = False
    for n, r in new['regions'].items():
        o = old['regions'].get(n)
        if o:
            up |= r['pct'] > o['pct'] + worse_by
            down |= r['pct'] < o['pct'] - worse_by
    was, now = any(old['shift']), any(new['shift'])
    up |= now and not was
    down |= was and not now
    return 'worse' if up else 'better' if down else None


def run(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('list')
    ap.add_argument('orig')
    ap.add_argument('ours')
    ap.add_argument('-o', '--out', help='default %s/<game>/' % OUT_ROOT)
    ap.add_argument('--only', help='comma-separated ids; the others keep their last numbers')
    ap.add_argument('--accept', help='ids (or all) whose "used to match" is to be forgotten: a known, written-down change')
    a = ap.parse_args(argv)
    doc = load_list(a.list)
    game = str(doc.get('game') or os.path.basename(os.path.dirname(os.path.abspath(a.list))) or 'game')
    if not re.fullmatch(r'[\w\-]+', game):
        die('game name %r is not a plain name' % game)
    for d in (a.orig, a.ours):
        if not os.path.isdir(d):
            die('no such folder: ' + d)
    out = out_dir(a.out or os.path.join(OUT_ROOT, game))
    state_path = os.path.join(out, 'last.json')
    state = {}
    if os.path.exists(state_path):
        with open(state_path) as f:
            state = json.load(f)
    points = {p['id']: p for p in doc['points']}
    only = set(a.only.split(',')) if a.only else set(points)
    if only - set(points):
        die('no such point: ' + ', '.join(sorted(only - set(points))))
    accept = set(a.accept.split(',')) if a.accept else set()
    for i, old in list(state.items()):
        if 'all' in accept or i in accept:
            old['matched'] = False
            if i not in points:
                del state[i]

    results, look, ok, changes = {}, [], [], {'worse': [], 'better': [], 'new': [], 'missing': []}
    failed = []
    gone = [i for i in state if i not in points]  # taken off the list
    for i in [p for p in points if p in only] + (gone if not a.only else []):
        old = state.get(i)
        png = os.path.join(out, i + '.png')
        res = None
        why = 'taken off the list'
        if i in points:
            p = points[i]
            paths = [os.path.join(d, str(p.get(k) or i + '.png')) for k, d in (('orig', a.orig), ('ours', a.ours))]
            lost = [x for x in paths if not os.path.isfile(x)]
            why = 'no file ' + ', '.join(lost)
            if not lost:
                try:
                    res, ia, ib, differs = measure(doc, p, *paths)
                except OSError as e:
                    why = 'unreadable: %s' % e
        matched = bool(old and old.get('matched'))
        if res is None:
            if os.path.exists(png):
                os.remove(png)  # never leave an old picture to be mistaken for this run's
            if old and old.get('result'):
                changes['missing'].append(i)
            if matched:
                failed.append(i)
            look.append((i, ('FAIL, used to match: ' if matched else '') + 'MISSING: ' + why, None, points.get(i, {})))
            results[i] = {'status': 'missing', 'why': why}
            state[i] = {'matched': matched, 'result': None}
            continue
        picture(png, ia, ib, differs, res)
        bad = any(r['over'] for r in res['regions'].values()) or any(res['shift']) or bool(res['notes'])
        ch = 'new' if not (old and old.get('result')) else change(old['result'], res, settings(doc, points[i])['worse_by'])
        if ch:
            changes[ch].append(i)
        res.update(status='look' if bad else 'ok', change=ch, picture=png)
        results[i] = res
        if bad:
            if matched:
                failed.append(i)
            head = 'FAIL, used to match: ' if matched else (ch.upper() + ': ' if ch else '')
            look.append((i, head + '; '.join([numbers(res)] + res['notes']), png, points[i]))
        else:
            ok.append('%s %.2f%%' % (i, res['regions']['all']['pct']))
        state[i] = {'matched': matched or not bad, 'result': {'regions': res['regions'], 'shift': res['shift']}}

    lines = ['%s: %d compared, %d to look at, %d ok, %d used to match and no longer do'
             % (game, len(results), len(look), len(ok), len(failed))]
    if look:
        lines.append('LOOK AT THESE')
        look.sort(key=lambda x: x[0] not in failed)
        for i, text, png, p in look:
            what = ' (%s)' % p['what'] if p.get('what') else ''
            lines.append('  %s%s: %s' % (i, what, text))
            if png:
                lines.append('    ' + png)
    if ok:
        lines.append('ok: ' + ', '.join(ok))
    lines.append('since last run: ' + ('; '.join('%s: %s' % (k, ' '.join(v)) for k, v in changes.items() if v) or 'no change'))
    text = '\n'.join(lines) + '\n'
    for name, body in (('report.txt', text),
                       ('numbers.json', json.dumps({'game': game, 'failed': failed, 'changes': changes, 'points': results}, indent=1)),
                       ('last.json', json.dumps(state, indent=1))):
        with open(os.path.join(out, name), 'w', encoding='utf-8') as f:
            f.write(body)
    print(text, end='')
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(run())
