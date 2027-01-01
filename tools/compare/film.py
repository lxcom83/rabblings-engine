#!/usr/bin/env python3
"""A screenshot sequence as one contact strip, with the jumps between screens found.

  film.py DIR [-o OUT] [--ms 100] [--every 1] [--jump 40] [--brief 3] [--match GLOB]

A jump is a frame where at least --jump percent of the picture changes at once.
A FLASH is a screen shown for --brief frames or fewer between two others.
Give --every 1 (the default) when checking for flashes. Exit 1 if there is a flash.
"""
import argparse
import json
import os
import sys

import numpy as np
from PIL import Image

import sheet
from common import OUT_ROOT, die, out_dir


def signature(path):
    try:
        return np.asarray(Image.open(path).convert('RGB').resize((64, 48), Image.BOX), np.int16)
    except (OSError, ValueError) as e:
        die('cannot read %s: %s' % (path, e))


def changed(a, b):
    return 100.0 * float((np.abs(a - b).max(axis=2) > 32).mean())


def screens(sigs, jump):
    """Runs of frames between jumps, each given a screen letter; a screen seen
    again gets its old letter back."""
    starts = [0] + [i for i in range(1, len(sigs)) if changed(sigs[i - 1], sigs[i]) >= jump]
    runs, known = [], []
    for k, s in enumerate(starts):
        end = (starts[k + 1] if k + 1 < len(starts) else len(sigs)) - 1
        like = next((i for i, sig in enumerate(known) if changed(sig, sigs[s]) < jump / 2), None)
        if like is None:
            like = len(known)
            known.append(sigs[s])
        runs.append({'screen': chr(65 + like % 26) + (str(like // 26) if like >= 26 else ''), 'first': s, 'last': end})
    return runs


def run(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('dir')
    ap.add_argument('-o', '--out', help='default %s/<folder name>/film/' % OUT_ROOT)
    ap.add_argument('--ms', type=float, default=100, help='time between frames')
    ap.add_argument('--every', type=int, default=1, help='use every Nth frame')
    ap.add_argument('--jump', type=float, default=40)
    ap.add_argument('--brief', type=int, default=3)
    ap.add_argument('--match')
    a = ap.parse_args(argv)
    if a.every < 1:
        die('--every must be 1 or more')
    names = sheet.find(a.dir, False, a.match)[::a.every]
    files = [os.path.join(a.dir, n) for n in names]
    out = out_dir(a.out or os.path.join(OUT_ROOT, os.path.basename(os.path.abspath(a.dir)), 'film'))
    step = a.ms * a.every / 1000
    runs = screens([signature(f) for f in files], a.jump)
    for k, r in enumerate(runs):
        r['seconds'] = round((r['last'] - r['first'] + 1) * step, 2)
        r['flash'] = 0 < k < len(runs) - 1 and r['last'] - r['first'] + 1 <= a.brief
    marks = {r['first'] for r in runs[1:]}
    labels = ['%d %.1fs' % (i, i * step) for i in range(len(files))]
    written, _ = sheet.pages(files, labels, out, thumb=92, cols=8, rows=10, prefix='strip', marks=marks)
    flashes = [r for r in runs if r['flash']]
    lines = ['%d frames, %d jumps, %d flashes' % (len(files), len(runs) - 1, len(flashes))]
    for r in runs:
        lines.append('  %s frames %d-%d at %.1fs for %.1fs%s  %s' % (
            r['screen'], r['first'], r['last'], r['first'] * step, r['seconds'],
            '  FLASH' if r['flash'] else '', names[r['first']]))
    lines.append('strip (a red box is the first frame after a jump):')
    lines += ['  ' + p for p in written]
    text = '\n'.join(lines) + '\n'
    with open(os.path.join(out, 'film.txt'), 'w', encoding='utf-8') as f:
        f.write(text)
    with open(os.path.join(out, 'film.json'), 'w', encoding='utf-8') as f:
        json.dump({'frames': len(files), 'runs': runs}, f, indent=1)
    print(text, end='')
    return 1 if flashes else 0


if __name__ == '__main__':
    sys.exit(run())
