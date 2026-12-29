#!/usr/bin/env python3
"""Contact sheets of a folder of decoded pictures, paged, thumbnails with names.

  sheet.py DIR [-o OUT] [-r] [--thumb 120] [--cols 6] [--rows 6] [--match GLOB]

See-through parts show as a checkerboard. Open the sheet-NNN.png pages, not the files.
"""
import argparse
import fnmatch
import glob
import os
import sys

from PIL import Image, ImageDraw

from common import OUT_ROOT, PICTURES, die, natural, out_dir


def checker(w, h):
    im = Image.new('RGB', (w, h), (96, 96, 96))
    d = ImageDraw.Draw(im)
    for y in range(0, h, 8):
        for x in range((y // 8 % 2) * 8, w, 16):
            d.rectangle([x, y, x + 7, y + 7], fill=(140, 140, 140))
    return im


def pages(files, names, out, thumb=120, cols=6, rows=6, prefix='sheet', marks=()):
    """Write the pages; returns their paths and the files that would not open."""
    cw, ch = thumb + 6, thumb + 28
    written, broken = [], []
    per = cols * rows
    for old in glob.glob(os.path.join(out, prefix + '-[0-9][0-9][0-9].png')):
        os.remove(old)
    for n in range(0, len(files), per):
        part = files[n:n + per]
        sheet = Image.new('RGB', (cols * cw, ((len(part) + cols - 1) // cols) * ch), (30, 30, 36))
        pen = ImageDraw.Draw(sheet)
        for k, f in enumerate(part):
            x, y = (k % cols) * cw, (k // cols) * ch
            name = names[n + k]
            try:
                im = Image.open(f).convert('RGBA')
            except (OSError, ValueError, Image.DecompressionBombError):
                broken.append(name)
                pen.text((x + 3, y + 14), 'WILL NOT OPEN', fill=(255, 80, 80))
                pen.text((x + 3, y + 1), name[:thumb // 6], fill=(255, 220, 120))
                continue
            w, h = im.size
            s = min(thumb / w, thumb / h)
            s = min(4, int(s)) if s >= 1 else s
            im = im.resize((max(1, round(w * s)), max(1, round(h * s))), Image.NEAREST if s >= 1 else Image.BOX)
            back = checker(*im.size)
            back.paste(im, (0, 0), im)
            sheet.paste(back, (x + 3, y + 26))
            # the end of a long name tells frames apart, so keep the end
            pen.text((x + 3, y + 1), name[-(thumb // 6):], fill=(255, 220, 120))
            pen.text((x + 3, y + 13), '%dx%d' % (w, h), fill=(150, 150, 160))
            if n + k in marks:
                pen.rectangle([x, y, x + cw - 1, y + ch - 1], outline=(255, 40, 40), width=2)
        path = os.path.join(out, '%s-%03d.png' % (prefix, n // per + 1))
        sheet.save(path, optimize=True)
        written.append(path)
    return written, broken


def find(folder, recursive=False, match=None):
    if not os.path.isdir(folder):
        die('no such folder: ' + folder)
    found = []
    for d, dirs, names in os.walk(folder):
        if not recursive:
            dirs.clear()
        for name in names:
            rel = os.path.relpath(os.path.join(d, name), folder)
            if name.lower().endswith(PICTURES) and (not match or fnmatch.fnmatch(rel, match)):
                found.append(rel)
    found.sort(key=natural)
    if not found:
        die('no pictures in ' + folder)
    return found


def run(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('dir')
    ap.add_argument('-o', '--out', help='default %s/<folder name>/sheets/' % OUT_ROOT)
    ap.add_argument('-r', '--recursive', action='store_true')
    ap.add_argument('--thumb', type=int, default=120)
    ap.add_argument('--cols', type=int, default=6)
    ap.add_argument('--rows', type=int, default=6)
    ap.add_argument('--match', help='only names like this, e.g. "wall*"')
    a = ap.parse_args(argv)
    if min(a.thumb, a.cols, a.rows) < 1:
        die('--thumb, --cols and --rows must be 1 or more')
    names = find(a.dir, a.recursive, a.match)
    out = out_dir(a.out or os.path.join(OUT_ROOT, os.path.basename(os.path.abspath(a.dir)), 'sheets'))
    written, broken = pages([os.path.join(a.dir, n) for n in names], names, out, a.thumb, a.cols, a.rows)
    per = a.cols * a.rows
    lines = ['%d pictures on %d pages' % (len(names), len(written))]
    lines += ['%s  %s .. %s' % (p, names[k * per], names[min((k + 1) * per, len(names)) - 1]) for k, p in enumerate(written)]
    if broken:
        lines.append('WILL NOT OPEN: ' + ', '.join(broken))
    text = '\n'.join(lines) + '\n'
    with open(os.path.join(out, 'index.txt'), 'w', encoding='utf-8') as f:
        f.write(text)
    print(text, end='')
    return 0


if __name__ == '__main__':
    sys.exit(run())
