#!/usr/bin/env python3
"""Tests for tools/compare, on pictures made here."""
import contextlib
import io
import json
import os
import shutil
import sys
import tempfile

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools', 'compare'))
import film    # noqa: E402
import pairs   # noqa: E402
import sheet   # noqa: E402

checks = 0


def ok(cond, what):
    global checks
    checks += 1
    if not cond:
        raise SystemExit('FAIL: ' + what)


def quiet(fn, args):
    out = io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
        try:
            code = fn(args)
        except SystemExit as e:
            code = e.code
    return code, out.getvalue()


def scene(seed=1, w=320, h=200):
    """Blocks of colour, so a move is unambiguous."""
    r = np.random.default_rng(seed).integers(0, 256, (h // 8 + 2, w // 8 + 2, 3), np.uint8)
    return r.repeat(8, axis=0).repeat(8, axis=1)[:h + 8, :w + 8].copy()


def save(folder, name, a):
    Image.fromarray(a).save(os.path.join(folder, name + '.png'))


tmp = tempfile.mkdtemp(prefix='compare-test-')
try:
    orig, ours, out = (os.path.join(tmp, n) for n in ('orig', 'ours', 'out'))
    os.mkdir(orig)
    os.mkdir(ours)
    lst = os.path.join(tmp, 'compare.yaml')
    with open(lst, 'w') as f:
        f.write('game: test\nregions:\n  view: [0, 0, 320, 160]\n  panel: [0, 160, 320, 40]\npoints:\n'
                '  - {id: same, what: identical}\n  - {id: shifted}\n  - {id: changed}\n  - {id: later}\n')
    base = scene()
    cut = base[4:204, 4:324]
    for n in ('same', 'changed', 'later'):
        save(orig, n, cut)
        save(ours, n, cut)
    save(orig, 'shifted', cut)
    save(ours, 'shifted', base[4:204, 2:322])          # everything 2 px to the right
    bad = cut.copy()
    bad[170:190, 100:140] = 255 - bad[170:190, 100:140]  # one patch of the panel
    save(ours, 'changed', bad)

    def go(*extra):
        code, text = quiet(pairs.run, [lst, orig, ours, '-o', out, *extra])
        with open(os.path.join(out, 'numbers.json')) as f:
            return code, text, json.load(f)

    code, text, j = go()
    p = j['points']
    ok(code == 0, 'first run is not a regression: ' + text)
    ok(p['same']['status'] == 'ok' and p['same']['regions']['all']['pct'] == 0, 'identical pair is ok')
    ok(p['shifted']['shift'] == [-2, 0], '2 px shift found: %s' % p['shifted']['shift'])
    ok(p['shifted']['status'] == 'look' and p['shifted']['regions']['all']['pct'] == 0, 'shifted: flagged, clean once moved')
    r = p['changed']['regions']
    ok(r['panel']['over'] and not r['view']['over'], 'only the changed region is over')
    ok(abs(r['panel']['pct'] - 100 * 800 / 12800) < 0.3, 'its share is measured: %s' % r['panel']['pct'])
    ok(r['panel']['mean'] > 0 and p['changed']['shift'] == [0, 0], 'mean measured, no false shift')
    ok(sorted(j['changes']['new']) == ['changed', 'later', 'same', 'shifted'], 'all new the first time')
    listed = text.split('LOOK AT THESE')[1].split('\nok:')[0]
    ok('changed' in listed and 'shifted' in listed and 'same' not in listed, 'only bad pairs are listed: ' + text)
    ok(os.path.join(out, 'changed.png') in listed, 'the picture path is given')
    for n in p:
        ok(Image.open(p[n]['picture']).width <= 800, 'picture at most 800 wide')

    code, text, j = go()
    ok(code == 0 and 'since last run: no change' in text, 'unchanged second run: ' + text)

    save(ours, 'later', bad)                             # a regression
    save(ours, 'changed', cut)                           # and a fix
    code, text, j = go()
    ok(code == 1 and j['failed'] == ['later'], 'used to match, now does not: exit 1')
    ok(j['changes']['worse'] == ['later'] and j['changes']['better'] == ['changed'], 'worse and better: %s' % j['changes'])
    ok('later: FAIL' in text, 'named as a failure')
    code, text, j = go()
    ok(code == 1 and j['failed'] == ['later'], 'a rerun does not clear the failure')
    code, text, j = go('--only', 'same')
    ok(code == 0 and list(j['points']) == ['same'], '--only compares only those')
    code, text, j = go('--accept', 'later')
    ok(code == 0 and j['points']['later']['status'] == 'look', '--accept forgets the match, still listed')

    os.remove(os.path.join(ours, 'same.png'))
    code, text, j = go()
    ok(code == 1 and j['changes']['missing'] == ['same'], 'a missing shot of a matched pair fails')
    ok(not os.path.exists(os.path.join(out, 'same.png')), 'no stale picture left')
    save(ours, 'same', cut)
    ok(go()[0] == 0, 'back again, passing')

    # scale and crop: our shot three times the size, inside a border
    big = np.zeros((620, 980, 3), np.uint8)
    big[10:610, 10:970] = cut.repeat(3, axis=0).repeat(3, axis=1)
    save(ours, 'same', big)
    with open(lst, 'w') as f:
        f.write('game: test\npoints:\n  - {id: same, ours_crop: [10, 10, 960, 600]}\n')
    code, text, j = go()
    ok(j['points']['same']['status'] == 'ok', 'cropped and scaled shot matches: ' + text)
    ok(j['changes']['missing'] == ['shifted', 'changed', 'later'] or set(j['changes']['missing']) == {'shifted', 'changed', 'later'},
       'points taken off the list are reported: %s' % j['changes'])

    # never inside a repository
    inside = os.path.join(ROOT, 'compare-test-out')
    code, text = quiet(pairs.run, [lst, orig, ours, '-o', inside])
    ok(code == 2 and not os.path.exists(inside), 'output inside the repo refused')
    link = os.path.join(tmp, 'link')
    os.symlink(ROOT, link)
    code, text = quiet(sheet.run, [orig, '-o', os.path.join(link, 'compare-test-out')])
    ok(code == 2 and not os.path.exists(inside), 'refused through a link too')

    # sheets: 9 pictures, 4 to a page
    many = os.path.join(tmp, 'many')
    os.mkdir(many)
    for i in range(9):
        Image.new('RGBA', (16, 24), (i * 25, 0, 0, 255 if i else 0)).save(os.path.join(many, 'w%d.png' % i))
    with open(os.path.join(many, 'w9.png'), 'w') as f:
        f.write('not a picture')
    code, text = quiet(sheet.run, [many, '-o', os.path.join(tmp, 'sh'), '--cols', '2', '--rows', '2'])
    ok(code == 0 and '10 pictures on 3 pages' in text and 'WILL NOT OPEN: w9.png' in text, 'sheets paged: ' + text)

    # film: A A A B B A A (B is a flash), then C held, with a little noise
    frames = os.path.join(tmp, 'frames')
    os.mkdir(frames)
    A, B, C = scene(2)[:200, :320], scene(3)[:200, :320], scene(4)[:200, :320]
    for i, s in enumerate([A] * 6 + [B] * 2 + [A] * 5 + [C] * 8):
        s = s.copy()
        s[i:i + 3, :3] = 255
        save(frames, 'f%d' % i, s)
    code, text = quiet(film.run, [frames, '-o', os.path.join(tmp, 'film')])
    with open(os.path.join(tmp, 'film', 'film.json')) as f:
        runs = json.load(f)['runs']
    ok([r['screen'] for r in runs] == ['A', 'B', 'A', 'C'], 'screens told apart: ' + text)
    ok(code == 1 and [r['flash'] for r in runs] == [False, True, False, False], 'the flash is found')
    ok(runs[1]['first'] == 6 and runs[3]['first'] == 13, 'jumps at the right frames')
    ok(os.path.exists(os.path.join(tmp, 'film', 'strip-001.png')), 'strip written')
finally:
    shutil.rmtree(tmp)

print('compare: %d checks passed' % checks)
