"""Shared bits of the picture-comparison tools: where they may write, and labels."""
import os
import re
import sys

OUT_ROOT = os.environ.get('COMPARE_OUT', '/home/claude/gen/compare-out')


def out_dir(path):
    """The output folder, made if needed. Comparison pictures are the original's art
    and are never published, so anywhere inside a git checkout is refused."""
    real = os.path.realpath(path)
    here = os.path.dirname(os.path.realpath(__file__))
    p = real
    while True:
        if os.path.exists(os.path.join(p, '.git')) or p == os.path.dirname(os.path.dirname(here)):
            die('refusing to write inside a repository: %s is under %s' % (path, p))
        if p == os.path.dirname(p):
            break
        p = os.path.dirname(p)
    os.makedirs(real, exist_ok=True)
    return real


def die(msg):
    print('error: ' + msg, file=sys.stderr)
    sys.exit(2)


def natural(s):
    """Sort key putting frame2 before frame10."""
    return [(int(t), '') if t.isdigit() else (-1, t.lower()) for t in re.split(r'(\d+)', s)]


PICTURES = ('.png', '.jpg', '.jpeg', '.bmp', '.gif', '.webp', '.ppm', '.pcx', '.tga')
