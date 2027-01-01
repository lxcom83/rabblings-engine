#!/usr/bin/env python3
"""The one picture all raised towns share (art/town/town.jpg, 1024 x 1024, 4 x 4 pieces of 240 with their edges run on for 8), from Gemini's sheets made for Rabblings:
   townart.py <folder with walls.jpg metal.jpg solar.jpg deck.jpg concrete.jpg> <out folder>. The order of the pieces is ATLAS in render/town3d.js."""
import sys, numpy as np
from PIL import Image, ImageDraw
src, out = sys.argv[1:3]; L = lambda n: Image.open(f'{src}/{n}.jpg').convert('RGB'); N = 240
W = L('walls'); panel = lambda x, y, s=277: W.crop((x + 2, y + 2, x + s, y + s)).resize((N, N), Image.LANCZOS)
white, armour, pipes = panel(43, 177), panel(370, 177), panel(695, 566)
def tint(im, c, sat=1.):
    a = np.asarray(im, float); g = a.mean(2, keepdims=True); return Image.fromarray(np.clip((g + (a - g) * sat) * np.array(c), 0, 255).astype(np.uint8))
def windows(im, rows=((70, 34), (160, 34)), lit=(255, 214, 140), glass=(38, 62, 84), frame=(40, 44, 50), n=4, seed=1):
    im = im.copy(); d = ImageDraw.Draw(im); r = np.random.default_rng(seed); w = N / n
    for y, h in rows:
        for i in range(n):
            x = i * w + w * .18; d.rectangle((x - 3, y - 3, x + w * .64 + 3, y + h + 3), fill=frame); c = lit if r.random() < .25 else glass; d.rectangle((x, y, x + w * .64, y + h), fill=c); d.line((x + 4, y + h - 4, x + w * .3, y + 3), fill=tuple(min(255, v + 34) for v in c), width=3)
    return im
def curtain():
    im = Image.new('RGB', (N, N), (26, 32, 40)); d = ImageDraw.Draw(im); r = np.random.default_rng(5)
    for j in range(5):
        for i in range(6):
            x, y = i * 40, j * 48; v = r.random(); c = (226, 190, 120) if v < .07 else tuple(int(k * (.75 + .5 * r.random())) for k in (44, 74, 100)); d.rectangle((x + 3, y + 5, x + 37, y + 43), fill=c); d.polygon([(x + 5, y + 41), (x + 5, y + 24), (x + 22, y + 7), (x + 30, y + 7)], fill=tuple(min(255, k + 18) for k in c))
        d.rectangle((0, j * 48 - 2, N, j * 48 + 2), fill=(92, 100, 106))
    return im
def girder():
    im = Image.new('RGB', (N, N), (22, 20, 22)); d = ImageDraw.Draw(im); c, hi = (126, 48, 42), (164, 74, 62)
    for a in (((0, 0), (120, 240)), ((120, 240), (240, 0)), ((120, 0), (0, 240)), ((240, 240), (120, 0))): d.line(a, fill=c, width=12); d.line([(p[0] + 3, p[1]) for p in a], fill=hi, width=3)
    for p in ((0, 6, 240, 6), (0, 234, 240, 234), (0, 120, 240, 120), (6, 0, 6, 240), (234, 0, 234, 240)): d.line(p, fill=c, width=13); d.line(p, fill=hi, width=3)
    return im
conc = tint(L('concrete').crop((0, 0, 256, 256)).resize((N, N), Image.LANCZOS), (.8, .8, .81))
def grid():
    im = L('solar').crop((0, 0, 256, 256)).resize((N, N), Image.LANCZOS); im = tint(im, (1.9, 2.3, 2.9)); d = ImageDraw.Draw(im)
    for k in (0, 120, 239): d.line((k, 0, k, N), fill=(206, 160, 44), width=11); d.line((0, k, N, k), fill=(206, 160, 44), width=11)
    return im
def pad():
    im = tint(conc, (.78, .8, .84)); d = ImageDraw.Draw(im); d.rectangle((12, 12, 227, 227), outline=(214, 168, 46), width=9)
    for w, c in ((34, (178, 54, 40)), (16, (226, 180, 54))): d.line((58, 58, 182, 182), fill=c, width=w); d.line((182, 58, 58, 182), fill=c, width=w)
    return im
metal = L('metal').crop((0, 0, 411, 411)).resize((N, N), Image.LANCZOS)
def trims():
    im = Image.new('RGB', (N, N)); d = ImageDraw.Draw(im)   # eight plain bands for kerbs and rails: blue, white, dark, red, salmon, tan, grey, yellow
    for i, c in enumerate(((38, 84, 148), (222, 222, 214), (44, 50, 58), (150, 44, 38), (206, 150, 126), (176, 138, 84), (120, 126, 130), (214, 168, 46))): d.rectangle((0, i * 30, N, i * 30 + 29), fill=c)
    return im
P = [tint(white, (.80, .90, 1.0)), white, curtain(), windows(tint(armour, (1.15, .46, .41))), windows(tint(white, (.95, .68, .58), .25), rows=((94, 32), (166, 34)), seed=3), windows(tint(armour, (1.5, 1.22, .86)), n=6, seed=4), tint(pipes, (1.1, 1.1, 1.12)), girder(),
     conc, tint(metal, (.86, .87, .88)), grid(), tint(armour, (1.15, 1.17, 1.2)), pad(), tint(armour, (1.1, .44, .38)), tint(L('deck').crop((86, 0, 342, 256)).resize((N, N), Image.LANCZOS), (.95, 1, 1.05)), trims()]
A = Image.new('RGB', (1024, 1024))
for i, p in enumerate(P): A.paste(Image.fromarray(np.pad(np.asarray(p), ((8, 8), (8, 8), (0, 0)), mode='edge')), (i % 4 * 256, i // 4 * 256))
A.save(f'{out}/town.jpg', quality=88, optimize=True)
