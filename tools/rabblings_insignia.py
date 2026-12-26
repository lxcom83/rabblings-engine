#!/usr/bin/env python3
"""Our own drawn art for the flight games: invented medals, rank badges, squadron badges and instrument dial faces.
   None of it copies a real decoration, unit badge or another game's picture. Everything is drawn here with cairo.

   python3 tools/rabblings_insignia.py <out folder>
     -> <out>/redbaron/  medals-01..08.png  rank-01..05.png  gauge-*.png
        <out>/aces/      medals-01..08.png  squadron-01..06.png  gauge-imperial-*.png  gauge-metric-*.png
        <out>/gauges.json   each dial face: what it shows, its numbers, and where its needle points at the lowest
                            and highest marks (degrees clockwise from straight up), so the cockpits can turn
                            their needles to match the faces
        <out>/sheet-*.jpg   one picture of each set, to look over
   Medals 512x512, rank badges 256x256, squadron badges 512x512, dial faces 512x512, all with see-through backgrounds.
   Needs: pip install cairocffi pillow"""
import json, math, os, sys
import cairocffi as cairo

TAU = math.tau

def surface(w, h):
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, w, h)
    return s, cairo.Context(s)

def hexc(h, a=1.0):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)) + (a,)

# ---------------------------------------------------------------- metals and enamel
METAL = {   # light, mid, dark, edge
    'gold':   ('#fff2b0', '#d9a93a', '#8a5f12', '#5a3c08'),
    'silver': ('#ffffff', '#c4c8cc', '#7c8288', '#4a4e52'),
    'bronze': ('#f4c79a', '#b87436', '#6e3e14', '#43250b'),
    'brass':  ('#fbe3a0', '#c39a48', '#7a5a1e', '#4e3810'),
    'white':  ('#ffffff', '#eeeae2', '#b9b4aa', '#6e6a62'),   # enamel
    'blue':   ('#9fd0ff', '#2b6bc4', '#123a78', '#0a2148'),
    'red':    ('#ff9a8a', '#c4332b', '#6e1410', '#430a08'),
}

def metal_fill(c, kind, cx, cy, r):
    l, m, d, _ = METAL[kind]
    g = cairo.RadialGradient(cx - r * .35, cy - r * .4, r * .05, cx, cy, r * 1.15)
    g.add_color_stop_rgba(0, *hexc(l)); g.add_color_stop_rgba(.45, *hexc(m)); g.add_color_stop_rgba(1, *hexc(d))
    c.set_source(g)

def finish(c, kind, cx, cy, r, width=None):
    """fill the current path with metal, then a dark edge and a thin bright inner line"""
    path = c.copy_path()
    metal_fill(c, kind, cx, cy, r); c.fill_preserve()
    c.set_source_rgba(*hexc(METAL[kind][3])); c.set_line_width(width or max(2, r * .035)); c.stroke()
    c.new_path(); c.append_path(path)
    c.save(); c.clip()
    c.set_source_rgba(1, 1, 1, .35); c.set_line_width((width or max(2, r * .035)) * 1.6)
    c.translate(r * .012, r * .016); c.append_path(path); c.stroke()
    c.restore(); c.new_path()

def shadow(c, draw, dx=6, dy=8, a=.35):
    c.save(); c.translate(dx, dy); draw(); c.set_source_rgba(0, 0, 0, a); c.fill(); c.restore()

# ---------------------------------------------------------------- shapes (each adds a path)
def star(c, cx, cy, ro, ri, n=5, rot=0):
    for i in range(n * 2):
        r = ro if i % 2 == 0 else ri
        a = rot - TAU / 4 + i * TAU / (n * 2)
        (c.move_to if i == 0 else c.line_to)(cx + r * math.cos(a), cy + r * math.sin(a))
    c.close_path()

def circle(c, cx, cy, r):
    c.new_sub_path(); c.arc(cx, cy, r, 0, TAU); c.close_path()

def ellipse(c, cx, cy, rx, ry):
    c.save(); c.translate(cx, cy); c.scale(rx, ry); c.new_sub_path(); c.arc(0, 0, 1, 0, TAU); c.restore(); c.close_path()

def shield(c, cx, cy, w, h):
    x0, y0 = cx - w / 2, cy - h / 2
    c.move_to(x0, y0); c.line_to(x0 + w, y0); c.line_to(x0 + w, y0 + h * .45)
    c.curve_to(x0 + w, y0 + h * .78, cx + w * .2, y0 + h * .92, cx, y0 + h)
    c.curve_to(cx - w * .2, y0 + h * .92, x0, y0 + h * .78, x0, y0 + h * .45); c.close_path()

def cloud(c, cx, cy, s):
    for dx, dy, r in ((-.55, .12, .38), (-.15, -.18, .5), (.35, -.05, .45), (.7, .2, .3), (.05, .25, .42), (-.45, .3, .3)):
        circle(c, cx + dx * s, cy + dy * s, r * s)

def wing(c, cx, cy, s, side):
    """a swept wing of five feathers, pointing out to one side (side = -1 left, 1 right)"""
    for i in range(5):
        y = cy - s * .28 + i * s * .14
        L = s * (1.0 - i * .13)
        c.move_to(cx, y)
        c.curve_to(cx + side * L * .4, y - s * .18, cx + side * L * .85, y - s * .2, cx + side * L, y - s * .12 + i * s * .02)
        c.curve_to(cx + side * L * .8, y + s * .05, cx + side * L * .4, y + s * .08, cx, y + s * .1)
        c.close_path()

def plane_silhouette(c, cx, cy, s):
    """a small plain monoplane seen from above"""
    c.save(); c.translate(cx, cy); c.scale(s, s)
    c.move_to(0, -1); c.curve_to(.12, -.9, .12, -.4, .1, .2); c.line_to(.06, .75); c.line_to(.35, .85); c.line_to(.35, .95)
    c.line_to(-.35, .95); c.line_to(-.35, .85); c.line_to(-.06, .75); c.line_to(-.1, .2); c.curve_to(-.12, -.4, -.12, -.9, 0, -1); c.close_path()
    c.move_to(-1, -.25); c.line_to(1, -.25); c.line_to(.95, 0); c.line_to(-.95, 0); c.close_path()
    c.restore()

def propeller(c, cx, cy, r, blades=3):
    for i in range(blades):
        a = i * TAU / blades - TAU / 4
        c.save(); c.translate(cx, cy); c.rotate(a)
        c.move_to(0, -r * .08); c.curve_to(r * .5, -r * .22, r * .95, -r * .12, r, 0); c.curve_to(r * .95, r * .1, r * .5, r * .12, 0, r * .08); c.close_path()
        c.restore()
    circle(c, cx, cy, r * .16)

# ---------------------------------------------------------------- ribbons
def ribbon(c, cx, top, bottom, w, stripes):
    """a hanging ribbon from `top` to `bottom`, its colours side by side as (colour, share), ending in a folded point"""
    tot = sum(s for _, s in stripes)
    x = cx - w / 2
    c.save()
    c.move_to(cx - w / 2, top); c.line_to(cx + w / 2, top); c.line_to(cx + w / 2, bottom - w * .18); c.line_to(cx, bottom); c.line_to(cx - w / 2, bottom - w * .18); c.close_path()
    c.clip()
    for col, s in stripes:
        ww = w * s / tot; c.rectangle(x, top, ww + .5, bottom - top); c.set_source_rgba(*hexc(col)); c.fill(); x += ww
    g = cairo.LinearGradient(cx - w / 2, 0, cx + w / 2, 0)   # the cloth's folds
    for t, a in ((0, .35), (.18, 0), (.5, .12), (.82, 0), (1, .35)): g.add_color_stop_rgba(t, 0, 0, 0, a)
    c.set_source(g); c.paint()
    for yy in range(int(top), int(bottom), 3):   # weave
        c.rectangle(cx - w / 2, yy, w, 1); c.set_source_rgba(1, 1, 1, .05); c.fill()
    c.restore()
    c.move_to(cx - w / 2, top); c.line_to(cx + w / 2, top); c.line_to(cx + w / 2, bottom - w * .18); c.line_to(cx, bottom); c.line_to(cx - w / 2, bottom - w * .18); c.close_path()
    c.set_source_rgba(0, 0, 0, .45); c.set_line_width(2); c.stroke()

def jump_ring(c, cx, cy, kind):
    c.new_path(); c.arc(cx, cy, 16, 0, TAU); c.set_line_width(7)
    c.set_source_rgba(*hexc(METAL[kind][2])); c.stroke_preserve(); c.set_line_width(3); c.set_source_rgba(*hexc(METAL[kind][0], .8)); c.stroke()

def medal(path, stripes, body, kind, ring_kind=None):
    s, c = surface(512, 512)
    ribbon(c, 256, 20, 205, 150, stripes)
    jump_ring(c, 256, 212, ring_kind or kind)
    body(c, kind)
    s.write_to_png(path)

# ---------------------------------------------------------------- medal bodies (hang below y = 228)
CY = 360

def b_star(c, k):
    shadow(c, lambda: star(c, 256, CY, 130, 56))
    star(c, 256, CY, 130, 56); finish(c, k, 256, CY, 130)
    star(c, 256, CY, 52, 22); finish(c, 'gold' if k != 'gold' else 'silver', 256, CY, 52)

def b_laurel(c, k):
    shadow(c, lambda: circle(c, 256, CY, 118))
    circle(c, 256, CY, 118); finish(c, k, 256, CY, 118)
    circle(c, 256, CY, 96); c.set_source_rgba(0, 0, 0, .18); c.set_line_width(3); c.stroke()
    for side in (-1, 1):   # the wreath, leaf by leaf, raised from the face
        for i in range(9):
            a = math.pi / 2 + side * (.35 + i * .27)
            x, y = 256 + 74 * math.cos(a), CY + 74 * math.sin(a)
            c.save(); c.translate(x, y); c.rotate(a + side * 1.25); ellipse(c, 0, 0, 15, 6.5); c.restore()
            metal_fill(c, k, 256, CY, 118); c.fill_preserve(); c.set_source_rgba(*hexc(METAL[k][3], .7)); c.set_line_width(1.4); c.stroke()
    star(c, 256, CY - 4, 26, 11); finish(c, k, 256, CY, 60)

def b_sunburst(c, k):
    shadow(c, lambda: star(c, 256, CY, 134, 92, 16))
    star(c, 256, CY, 134, 92, 16); finish(c, k, 256, CY, 134)
    star(c, 256, CY, 110, 80, 16, rot=TAU / 32); metal_fill(c, k, 256, CY, 110); c.fill();
    circle(c, 256, CY, 54); finish(c, 'red', 256, CY, 54)
    circle(c, 256, CY, 54); c.set_source_rgba(*hexc(METAL[k][3])); c.set_line_width(7); c.stroke()

def b_flower(c, k):
    def petals():
        for i in range(5):
            a = -TAU / 4 + i * TAU / 5
            c.save(); c.translate(256 + 62 * math.cos(a), CY + 62 * math.sin(a)); c.rotate(a + TAU / 4); ellipse(c, 0, 0, 46, 70); c.restore()
    shadow(c, petals)
    for i in range(5):
        a = -TAU / 4 + i * TAU / 5
        c.save(); c.translate(256 + 62 * math.cos(a), CY + 62 * math.sin(a)); c.rotate(a + TAU / 4); ellipse(c, 0, 0, 46, 70); c.restore()
        finish(c, 'white', 256 + 62 * math.cos(a), CY + 62 * math.sin(a), 70)
        c.save(); c.translate(256 + 62 * math.cos(a), CY + 62 * math.sin(a)); c.rotate(a + TAU / 4); ellipse(c, 0, 0, 46, 70); c.restore()
        c.set_source_rgba(*hexc(METAL[k][2])); c.set_line_width(5); c.stroke()
    circle(c, 256, CY, 36); finish(c, k, 256, CY, 36)

def b_oval(c, k):
    shadow(c, lambda: ellipse(c, 256, CY + 6, 92, 124))
    ellipse(c, 256, CY + 6, 92, 124); finish(c, k, 256, CY, 124)
    ellipse(c, 256, CY + 6, 70, 100); c.set_source_rgba(0, 0, 0, .2); c.set_line_width(3); c.stroke()
    shield(c, 256, CY + 2, 66, 84); finish(c, k, 256, CY, 80)

def b_shield(c, k):
    shadow(c, lambda: shield(c, 256, CY, 210, 250))
    shield(c, 256, CY, 210, 250); finish(c, k, 256, CY, 140)
    shield(c, 256, CY - 2, 176, 214); c.set_source_rgba(0, 0, 0, .2); c.set_line_width(3); c.stroke()
    c.move_to(256, CY - 100); c.line_to(256, CY + 90); c.move_to(176, CY - 30); c.line_to(336, CY - 30)
    c.set_source_rgba(*hexc(METAL[k][3], .6)); c.set_line_width(8); c.stroke()

def b_ring_stone(c, k):
    shadow(c, lambda: circle(c, 256, CY, 120))
    circle(c, 256, CY, 120); circle(c, 256, CY, 78); c.set_fill_rule(cairo.FILL_RULE_EVEN_ODD); finish(c, k, 256, CY, 120); c.set_fill_rule(cairo.FILL_RULE_WINDING)
    for i in range(12):
        a = i * TAU / 12
        circle(c, 256 + 99 * math.cos(a), CY + 99 * math.sin(a), 6); c.set_source_rgba(*hexc(METAL[k][3], .55)); c.fill()
    circle(c, 256, CY, 62); finish(c, 'blue', 256, CY, 62)
    star(c, 256 - 18, CY - 20, 14, 4, 4); c.set_source_rgba(1, 1, 1, .8); c.fill()

def b_disc(c, k):
    shadow(c, lambda: circle(c, 256, CY, 120))
    circle(c, 256, CY, 120); finish(c, k, 256, CY, 120)
    circle(c, 256, CY, 102); c.set_source_rgba(0, 0, 0, .22); c.set_line_width(3); c.stroke()
    circle(c, 256, CY, 98); c.set_source_rgba(1, 1, 1, .3); c.set_line_width(1.5); c.stroke()

def b_winged_disc(c, k):
    def body():
        wing(c, 256 - 50, CY, 150, -1); wing(c, 256 + 50, CY, 150, 1); circle(c, 256, CY, 70)
    shadow(c, body)
    wing(c, 256 - 50, CY, 150, -1); finish(c, k, 150, CY, 140, 2.5)
    wing(c, 256 + 50, CY, 150, 1); finish(c, k, 362, CY, 140, 2.5)
    circle(c, 256, CY, 70); finish(c, k, 256, CY, 70)
    circle(c, 256, CY, 50); finish(c, 'blue', 256, CY, 50)

def b_propeller(c, k):
    shadow(c, lambda: circle(c, 256, CY, 118))
    circle(c, 256, CY, 118); finish(c, k, 256, CY, 118)
    propeller(c, 256, CY, 92); c.set_source_rgba(0, 0, 0, .25); c.save(); c.translate(3, 4); c.fill(); c.restore()
    propeller(c, 256, CY, 92); metal_fill(c, k, 230, CY - 30, 70); c.fill_preserve(); c.set_source_rgba(*hexc(METAL[k][3])); c.set_line_width(2); c.stroke()

def b_star_wings(c, k):
    def body():
        wing(c, 256 - 40, CY + 10, 140, -1); wing(c, 256 + 40, CY + 10, 140, 1); star(c, 256, CY, 92, 40)
    shadow(c, body)
    wing(c, 256 - 40, CY + 10, 140, -1); finish(c, 'silver', 160, CY, 130, 2.5)
    wing(c, 256 + 40, CY + 10, 140, 1); finish(c, 'silver', 352, CY, 130, 2.5)
    star(c, 256, CY, 92, 40); finish(c, k, 256, CY, 92)

def b_cloud(c, k):
    shadow(c, lambda: cloud(c, 256, CY, 150))
    cloud(c, 256, CY, 150); finish(c, k, 256, CY, 150)

def b_sky(c, k):
    shadow(c, lambda: circle(c, 256, CY, 118))
    circle(c, 256, CY, 118); finish(c, k, 256, CY, 118)
    circle(c, 256, CY, 96); c.set_source_rgba(0, 0, 0, .2); c.set_line_width(3); c.stroke()
    cloud(c, 210, CY + 40, 42); cloud(c, 300, CY + 52, 34)
    c.set_source_rgba(*hexc(METAL[k][0], .55)); c.fill()
    c.save(); c.translate(262, CY - 30); c.rotate(-.5); plane_silhouette(c, 0, 0, 40); c.restore()
    c.set_source_rgba(*hexc(METAL[k][3], .85)); c.fill()

def b_enamel_star(c, k):
    shadow(c, lambda: star(c, 256, CY, 128, 54))
    star(c, 256, CY, 128, 54); finish(c, k, 256, CY, 128)
    star(c, 256, CY, 106, 44); finish(c, 'white', 256, CY, 106)
    circle(c, 256, CY, 30); finish(c, 'gold', 256, CY, 30)

def b_bar(c, k):
    def body():
        c.rectangle(126, CY - 34, 260, 68)
    shadow(c, body)
    c.rectangle(126, CY - 34, 260, 68); finish(c, k, 256, CY, 130)
    for x in (150, 362):
        circle(c, x, CY, 12); finish(c, k, x, CY, 12)
    c.rectangle(190, CY - 14, 132, 28); c.set_source_rgba(0, 0, 0, .18); c.set_line_width(3); c.stroke()

RB_MEDALS = [   # invented: not copies of any real decoration
    (b_star, 'silver', [('#7a1c1c', 1), ('#f2f0e6', .5), ('#7a1c1c', 1)]),
    (b_laurel, 'bronze', [('#2f5d3a', 1), ('#e0c060', .4), ('#2f5d3a', 1)]),
    (b_sunburst, 'gold', [('#e8d8a0', 1), ('#5a2a6e', .6), ('#e8d8a0', 1)]),
    (b_flower, 'gold', [('#3d6fa8', 1), ('#ffffff', .3), ('#3d6fa8', .5), ('#ffffff', .3), ('#3d6fa8', 1)]),
    (b_oval, 'bronze', [('#c87a2a', 1), ('#2b2b2b', .4), ('#c87a2a', 1)]),
    (b_shield, 'silver', [('#1f3b5c', 1), ('#d0a040', .35), ('#1f3b5c', .4), ('#d0a040', .35), ('#1f3b5c', 1)]),
    (b_ring_stone, 'gold', [('#6e1f3a', 1), ('#c8b8a0', .5), ('#6e1f3a', 1)]),
    (b_disc, 'silver', [('#4a6e4a', 1), ('#e8e2c8', 1), ('#4a6e4a', 1)]),
]
ACES_MEDALS = [
    (b_winged_disc, 'silver', [('#24456e', 1), ('#d6dde6', .5), ('#24456e', 1)]),
    (b_propeller, 'bronze', [('#8a5a2a', 1), ('#e6d6b0', .3), ('#8a5a2a', .3), ('#e6d6b0', .3), ('#8a5a2a', 1)]),
    (b_star_wings, 'gold', [('#a83232', 1), ('#f2e6c8', .4), ('#2b4a7a', .6), ('#f2e6c8', .4), ('#a83232', 1)]),
    (b_cloud, 'silver', [('#7fa8d0', 1), ('#ffffff', .5), ('#7fa8d0', 1)]),
    (b_sky, 'bronze', [('#3b6b5a', 1), ('#e8c868', .35), ('#3b6b5a', 1)]),
    (b_enamel_star, 'silver', [('#5a2e6e', .5), ('#ffffff', .3), ('#5a2e6e', 1), ('#ffffff', .3), ('#5a2e6e', .5)]),
    (b_oval, 'gold', [('#b8862a', 1), ('#3a2410', .5), ('#b8862a', 1)]),
    (b_bar, 'silver', [('#2c2c3c', 1), ('#c4c8d4', .4), ('#2c2c3c', 1)]),
]

# ---------------------------------------------------------------- rank badges (Red Baron): stripes on a cuff patch
def rank(path, stripes, stars):
    s, c = surface(256, 256)
    def patch(): c.rectangle(18, 34, 220, 188)
    shadow(c, patch, 3, 4)
    c.rectangle(18, 34, 220, 188)
    g = cairo.LinearGradient(0, 34, 0, 222); g.add_color_stop_rgba(0, *hexc('#2a3140')); g.add_color_stop_rgba(1, *hexc('#161b26')); c.set_source(g); c.fill()
    for yy in range(34, 222, 2): c.rectangle(18, yy, 220, 1); c.set_source_rgba(1, 1, 1, .025); c.fill()
    c.rectangle(22, 38, 212, 180); c.set_source_rgba(1, 1, 1, .12); c.set_dash([4, 4]); c.set_line_width(1.5); c.stroke(); c.set_dash([])
    tall = sum(26 if k == 'broad' else 11 for k in stripes) + 9 * (len(stripes) - 1) + (62 if stars else 0)
    y = 128 + tall / 2
    for kind in reversed(stripes):
        h = 26 if kind == 'broad' else 11
        y -= h
        c.rectangle(30, y, 196, h)
        g = cairo.LinearGradient(0, y, 0, y + h)
        for t, col in ((0, '#fff0b0'), (.4, '#d9a93a'), (1, '#7a5212')): g.add_color_stop_rgba(t, *hexc(col))
        c.set_source(g); c.fill()
        for xx in range(30, 226, 4): c.rectangle(xx, y, 1, h); c.set_source_rgba(0, 0, 0, .12); c.fill()
        y -= 9
    for i in range(stars):
        sx = 128 + (i - (stars - 1) / 2) * 62
        star(c, sx, y - 26, 22, 9); finish(c, 'gold', sx, y - 26, 22, 1.5)
    s.write_to_png(path)

RB_RANKS = [(['thin'], 0), (['thin', 'thin'], 0), (['thin', 'thin', 'thin'], 0), (['broad'], 1), (['broad'], 2)]

# ---------------------------------------------------------------- squadron badges (Aces): invented, no lettering
def emblem_bee(c, cx, cy, s):
    for side in (-1, 1):
        c.save(); c.translate(cx + side * s * .32, cy - s * .3); c.rotate(side * .5); ellipse(c, 0, 0, s * .32, s * .2); c.restore()
        c.set_source_rgba(1, 1, 1, .75); c.fill_preserve(); c.set_source_rgba(0, 0, 0, .6); c.set_line_width(3); c.stroke()
    ellipse(c, cx, cy + s * .1, s * .28, s * .45); c.set_source_rgba(*hexc('#e8b020')); c.fill()
    c.save(); ellipse(c, cx, cy + s * .1, s * .28, s * .45); c.clip()
    for i in range(3): c.rectangle(cx - s, cy - s * .05 + i * s * .2, s * 2, s * .09); c.set_source_rgba(*hexc('#1a1a1a')); c.fill()
    c.restore()
    circle(c, cx, cy - s * .42, s * .17); c.set_source_rgba(*hexc('#1a1a1a')); c.fill()
    for side in (-1, 1):
        c.move_to(cx + side * s * .06, cy - s * .55); c.curve_to(cx + side * s * .15, cy - s * .75, cx + side * s * .25, cy - s * .78, cx + side * s * .3, cy - s * .72)
        c.set_line_width(4); c.stroke()

def emblem_hawk(c, cx, cy, s, col):
    c.move_to(cx, cy - s * .55)
    c.curve_to(cx + s * .12, cy - s * .45, cx + s * .15, cy - s * .2, cx + s * .2, cy - s * .1)
    c.curve_to(cx + s * .55, cy - s * .35, cx + s * .85, cy - s * .3, cx + s * .95, cy - s * .45)
    c.curve_to(cx + s * .8, cy - s * .05, cx + s * .5, cy + s * .1, cx + s * .2, cy + s * .12)
    c.line_to(cx + s * .22, cy + s * .55); c.line_to(cx, cy + s * .42); c.line_to(cx - s * .22, cy + s * .55); c.line_to(cx - s * .2, cy + s * .12)
    c.curve_to(cx - s * .5, cy + s * .1, cx - s * .8, cy - s * .05, cx - s * .95, cy - s * .45)
    c.curve_to(cx - s * .85, cy - s * .3, cx - s * .55, cy - s * .35, cx - s * .2, cy - s * .1)
    c.curve_to(cx - s * .15, cy - s * .2, cx - s * .12, cy - s * .45, cx, cy - s * .55); c.close_path()
    c.set_source_rgba(*hexc(col)); c.fill()

def emblem_fox(c, cx, cy, s):
    c.move_to(cx, cy + s * .6)
    c.line_to(cx - s * .55, cy - s * .05); c.line_to(cx - s * .5, cy - s * .65); c.line_to(cx - s * .2, cy - s * .3)
    c.line_to(cx + s * .2, cy - s * .3); c.line_to(cx + s * .5, cy - s * .65); c.line_to(cx + s * .55, cy - s * .05); c.close_path()
    c.set_source_rgba(*hexc('#d8641c')); c.fill()
    c.move_to(cx, cy + s * .6); c.line_to(cx - s * .3, cy + s * .15); c.curve_to(cx - s * .15, cy + s * .2, cx - s * .05, cy + s * .1, cx, cy + s * .05)
    c.curve_to(cx + s * .05, cy + s * .1, cx + s * .15, cy + s * .2, cx + s * .3, cy + s * .15); c.close_path()
    c.set_source_rgba(*hexc('#f4ecd8')); c.fill()
    for side in (-1, 1):
        c.move_to(cx + side * s * .45, cy - s * .55); c.line_to(cx + side * s * .42, cy - s * .2); c.line_to(cx + side * s * .27, cy - s * .32); c.close_path()
        c.set_source_rgba(*hexc('#3a1a08')); c.fill()
        ellipse(c, cx + side * s * .2, cy - s * .08, s * .07, s * .045); c.set_source_rgba(*hexc('#1a1a1a')); c.fill()
    circle(c, cx, cy + s * .55, s * .07); c.set_source_rgba(*hexc('#1a1a1a')); c.fill()

def emblem_bolt(c, cx, cy, s):
    pts = [(.15, -.75), (-.35, .05), (-.02, .05), (-.2, .75), (.38, -.12), (.05, -.12), (.25, -.75)]
    for i, (x, y) in enumerate(pts): (c.move_to if i == 0 else c.line_to)(cx + x * s, cy + y * s)
    c.close_path(); c.set_source_rgba(*hexc('#ffd23a')); c.fill_preserve(); c.set_source_rgba(*hexc('#7a5a08')); c.set_line_width(4); c.stroke()

def emblem_lion(c, cx, cy, s):
    for i in range(14):   # the mane
        a = i * TAU / 14
        c.save(); c.translate(cx + s * .34 * math.cos(a), cy - s * .1 + s * .34 * math.sin(a)); c.rotate(a); ellipse(c, 0, 0, s * .2, s * .12); c.restore()
    c.set_source_rgba(*hexc('#8a4a12')); c.fill()
    circle(c, cx, cy - s * .1, s * .3); c.set_source_rgba(*hexc('#e0a040')); c.fill()
    for side in (-1, 1):
        ellipse(c, cx + side * s * .11, cy - s * .16, s * .045, s * .035); c.set_source_rgba(*hexc('#1a1a1a')); c.fill()
    c.move_to(cx - s * .07, cy - s * .02); c.line_to(cx + s * .07, cy - s * .02); c.line_to(cx, cy + s * .06); c.close_path(); c.set_source_rgba(*hexc('#3a1a08')); c.fill()
    c.move_to(cx, cy + s * .06); c.line_to(cx, cy + s * .1); c.move_to(cx - s * .1, cy + s * .12); c.curve_to(cx - s * .04, cy + s * .16, cx + s * .04, cy + s * .16, cx + s * .1, cy + s * .12)
    c.set_line_width(3); c.stroke()
    # the scroll beneath, blank
    y = cy + s * .45
    c.move_to(cx - s * .7, y - s * .05); c.line_to(cx + s * .7, y - s * .05); c.line_to(cx + s * .7, y + s * .13); c.line_to(cx - s * .7, y + s * .13); c.close_path()
    c.set_source_rgba(*hexc('#f2e6c4')); c.fill_preserve(); c.set_source_rgba(*hexc('#6a5430')); c.set_line_width(3); c.stroke()
    for side in (-1, 1):
        c.move_to(cx + side * s * .7, y - s * .05); c.line_to(cx + side * s * .86, y - s * .1); c.line_to(cx + side * s * .8, y + s * .04); c.line_to(cx + side * s * .86, y + s * .18); c.line_to(cx + side * s * .7, y + s * .13); c.close_path()
        c.set_source_rgba(*hexc('#d8c8a0')); c.fill_preserve(); c.set_source_rgba(*hexc('#6a5430')); c.stroke()

def emblem_boar(c, cx, cy, s):
    c.move_to(cx - s * .1, cy - s * .55); c.line_to(cx - s * .45, cy - s * .65); c.line_to(cx - s * .35, cy - s * .3)
    c.curve_to(cx - s * .5, cy, cx - s * .3, cy + s * .35, cx - s * .15, cy + s * .55)
    c.line_to(cx + s * .15, cy + s * .55); c.curve_to(cx + s * .3, cy + s * .35, cx + s * .5, cy, cx + s * .35, cy - s * .3)
    c.line_to(cx + s * .45, cy - s * .65); c.line_to(cx + s * .1, cy - s * .55); c.close_path()
    c.set_source_rgba(*hexc('#4a3a30')); c.fill()
    ellipse(c, cx, cy + s * .48, s * .2, s * .12); c.set_source_rgba(*hexc('#c89a8a')); c.fill()
    for side in (-1, 1):
        ellipse(c, cx + side * s * .07, cy + s * .48, s * .035, s * .04); c.set_source_rgba(*hexc('#3a2020')); c.fill()
        c.move_to(cx + side * s * .18, cy + s * .4); c.curve_to(cx + side * s * .35, cy + s * .35, cx + side * s * .38, cy + s * .15, cx + side * s * .3, cy + s * .05)
        c.curve_to(cx + side * s * .3, cy + s * .2, cx + side * s * .25, cy + s * .3, cx + side * s * .15, cy + s * .32); c.close_path()
        c.set_source_rgba(*hexc('#f4ecd8')); c.fill()
        ellipse(c, cx + side * s * .16, cy - s * .05, s * .05, s * .035); c.set_source_rgba(*hexc('#e8c040')); c.fill()

def badge(path, shape, field, edge, emblem):
    s, c = surface(512, 512)
    def outline():
        if shape == 'round': circle(c, 256, 256, 220)
        else: shield(c, 256, 256, 380, 440)
    shadow(c, outline, 6, 8, .4)
    outline(); c.set_source_rgba(*hexc(edge)); c.fill()
    if shape == 'round': circle(c, 256, 256, 196)
    else: shield(c, 256, 254, 336, 392)
    g = cairo.RadialGradient(220, 200, 20, 256, 256, 260)
    g.add_color_stop_rgba(0, *hexc(field[0])); g.add_color_stop_rgba(1, *hexc(field[1])); c.set_source(g); c.fill_preserve()
    c.set_source_rgba(0, 0, 0, .25); c.set_line_width(3); c.stroke()
    if shape == 'round':   # stitched edge of a cloth patch
        circle(c, 256, 256, 208); c.set_dash([7, 5]); c.set_source_rgba(1, 1, 1, .45); c.set_line_width(2.5); c.stroke(); c.set_dash([])
    emblem(c)
    s.write_to_png(path)

ACES_BADGES = [
    ('round', ('#9ad0f0', '#3a7ab0'), '#1e2a3a', lambda c: emblem_bee(c, 256, 256, 150)),
    ('shield', ('#e8e0c8', '#a89c78'), '#3a3a42', lambda c: emblem_hawk(c, 256, 250, 150, '#3a2a1e')),
    ('shield', ('#3d6b3a', '#1e3a1c'), '#c8a040', lambda c: emblem_fox(c, 256, 240, 150)),
    ('round', ('#3a3060', '#14102a'), '#c8a040', lambda c: emblem_bolt(c, 256, 256, 170)),
    ('shield', ('#7a1c1c', '#3a0a0a'), '#d8b04a', lambda c: emblem_lion(c, 256, 230, 160)),
    ('shield', ('#c8a868', '#8a6a30'), '#2a2a2a', lambda c: emblem_boar(c, 256, 245, 150)),
]

# ---------------------------------------------------------------- dial faces
class Style:
    def __init__(self, face, ink, bezel, red='#b8241c'):
        self.face, self.ink, self.bezel, self.red = face, ink, bezel, red

WW1 = Style(('#f6efd8', '#d9ccaa'), '#161410', 'brass')
WW2_IMP = Style(('#1e1e1e', '#0c0c0c'), '#f2f0e8', 'black')
WW2_MET = Style(('#262626', '#121212'), '#e8ece4', 'black', '#d8a020')

def dial_base(c, st, R=236):
    cx = cy = 256
    circle(c, cx, cy, R + 14); c.set_source_rgba(0, 0, 0, .35); c.fill()
    circle(c, cx, cy, R)
    if st.bezel == 'brass': finish(c, 'brass', cx, cy, R, 4)
    else:
        g = cairo.RadialGradient(cx - 80, cy - 90, 10, cx, cy, R * 1.1)
        g.add_color_stop_rgba(0, *hexc('#5a5a5a')); g.add_color_stop_rgba(1, *hexc('#0a0a0a')); c.set_source(g); c.fill()
    for i in range(6 if st.bezel == 'brass' else 4):   # screws in the bezel
        a = TAU / 12 + i * TAU / (6 if st.bezel == 'brass' else 4)
        x, y = cx + (R - 12) * math.cos(a), cy + (R - 12) * math.sin(a)
        circle(c, x, y, 6.5); finish(c, 'silver' if st.bezel != 'brass' else 'brass', x, y, 6.5, 1)
        c.move_to(x - 4.5 * math.cos(a + .7), y - 4.5 * math.sin(a + .7)); c.line_to(x + 4.5 * math.cos(a + .7), y + 4.5 * math.sin(a + .7))
        c.set_source_rgba(0, 0, 0, .6); c.set_line_width(1.6); c.stroke()
    circle(c, cx, cy, R - 26)
    g = cairo.RadialGradient(cx - 40, cy - 50, 10, cx, cy, R)
    g.add_color_stop_rgba(0, *hexc(st.face[0])); g.add_color_stop_rgba(1, *hexc(st.face[1])); c.set_source(g); c.fill()
    circle(c, cx, cy, R - 26); c.set_source_rgba(0, 0, 0, .5); c.set_line_width(3); c.stroke()
    return R - 26

def text(c, s, x, y, size, col, bold=True, font='DejaVu Sans Condensed'):
    c.select_font_face(font, cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD if bold else cairo.FONT_WEIGHT_NORMAL)
    c.set_font_size(size); e = c.text_extents(s)
    c.move_to(x - e[2] / 2 - e[0], y - e[3] / 2 - e[1]); c.set_source_rgba(*hexc(col)); c.show_text(s)

def pos(a_deg, r):
    a = math.radians(a_deg - 90)
    return 256 + r * math.cos(a), 256 + r * math.sin(a)

def scale(c, st, r, lo, hi, a0, a1, major, minor, label=None, every=1, size=34, inner=False):
    """ticks from lo to hi, the needle's angle running a0 -> a1 (degrees clockwise from straight up)"""
    n = round((hi - lo) / minor)
    for i in range(n + 1):
        v = lo + i * minor
        a = a0 + (a1 - a0) * (v - lo) / (hi - lo)
        big = abs((v - lo) / major - round((v - lo) / major)) < 1e-6
        L = 26 if big else 13
        x0, y0 = pos(a, r - 4); x1, y1 = pos(a, r - 4 - L)
        c.move_to(x0, y0); c.line_to(x1, y1); c.set_source_rgba(*hexc(st.ink)); c.set_line_width(4.5 if big else 2.2); c.stroke()
        k = round((v - lo) / major)
        if big and k % every == 0:
            s = label(v) if label else (str(int(v)) if float(v).is_integer() else str(v))
            if s:
                x, y = pos(a, r - 4 - L - size * .85)
                text(c, s, x, y, size, st.ink)
    return {'lowest': lo, 'highest': hi, 'from': a0, 'to': a1}

def hub(c, st):
    circle(c, 256, 256, 16); finish(c, 'silver' if st.bezel != 'brass' else 'brass', 256, 256, 16, 1.5)

def glass(c, r):
    c.save(); circle(c, 256, 256, r); c.clip()
    g = cairo.LinearGradient(120, 60, 300, 300); g.add_color_stop_rgba(0, 1, 1, 1, .22); g.add_color_stop_rgba(.5, 1, 1, 1, 0); c.set_source(g); c.paint()
    c.restore()

def gauge(path, st, draw, info):
    s, c = surface(512, 512)
    r = dial_base(c, st)
    meta = draw(c, st, r) or {}
    meta.update(info)
    if meta.pop('hub', True): hub(c, st)
    glass(c, r)
    s.write_to_png(path)
    return meta

def name(c, st, s, y=330, size=26):
    text(c, s, 256, y, size, st.ink, bold=False)

def red_arc(c, st, r, a0, a1, w=10):
    c.new_path(); c.arc(256, 256, r - 6, math.radians(a0 - 90), math.radians(a1 - 90)); c.set_source_rgba(*hexc(st.red)); c.set_line_width(w); c.stroke()

def g_speed(lo, hi, major, minor, unit, every=1):
    def d(c, st, r):
        m = scale(c, st, r, lo, hi, -150, 150, major, minor, every=every)
        name(c, st, unit, 330); name(c, st, 'SPEED', 182, 22); return m
    return d

def g_alt_long(hi, major, minor, unit, mult):   # one turn of the needle through the whole height (Red Baron)
    def d(c, st, r):
        m = scale(c, st, r, 0, hi, -150, 150, major, minor, label=lambda v: str(int(v / mult)))
        name(c, st, unit, 330); name(c, st, 'HEIGHT', 182, 22); return m
    return d

def g_alt_turns(per_turn, unit, label_mult):   # two hands, one turn of the long hand per `per_turn` (Aces)
    def d(c, st, r):
        m = scale(c, st, r, 0, per_turn, 0, 360, per_turn / 10, per_turn / 50, label=lambda v: '' if v == per_turn else str(int(v / label_mult)))
        name(c, st, unit, 320); name(c, st, 'HEIGHT', 190, 22)
        m.update({'long hand': 'one turn per ' + str(per_turn), 'short hand': 'one turn per ' + str(per_turn * 10)}); return m
    return d

def g_rpm(hi, major, minor, unit='RPM x 100', red=None):
    def d(c, st, r):
        if red: red_arc(c, st, r, -150 + 300 * red / hi, 150)
        m = scale(c, st, r, 0, hi, -150, 150, major, minor, label=lambda v: str(int(v / 100)))
        name(c, st, unit, 330, 24); name(c, st, 'ENGINE', 182, 22); return m
    return d

def g_plain(lo, hi, major, minor, top, bottom, a0=-120, a1=120, label=None, red=None):
    def d(c, st, r):
        if red: red_arc(c, st, r, a0 + (a1 - a0) * (red - lo) / (hi - lo), a1)
        m = scale(c, st, r, lo, hi, a0, a1, major, minor, label=label)
        name(c, st, bottom, 330, 24); name(c, st, top, 182, 22); return m
    return d

def g_fuel(c, st, r):
    m = scale(c, st, r, 0, 4, -100, 100, 1, .25, label=lambda v: ['E', '1/4', '1/2', '3/4', 'F'][int(v)])
    red_arc(c, st, r, -100, -85); name(c, st, 'FUEL', 330); return dict(m, marks='E 1/4 1/2 3/4 F')

def g_clock(c, st, r):
    for i in range(60):
        a = i * 6; big = i % 5 == 0
        x0, y0 = pos(a, r - 4); x1, y1 = pos(a, r - 4 - (24 if big else 10))
        c.move_to(x0, y0); c.line_to(x1, y1); c.set_source_rgba(*hexc(st.ink)); c.set_line_width(5 if big else 2); c.stroke()
        if big:
            x, y = pos(a, r - 58); text(c, str(i // 5 or 12), x, y, 38, st.ink)
    return {'hour hand': 'one turn per 12 hours', 'minute hand': 'one turn per hour', 'from': 0, 'to': 360}

def g_compass(c, st, r):
    """a card that turns behind a fixed line: N at the top when heading north"""
    for i in range(72):
        a = i * 5; big = i % 6 == 0
        x0, y0 = pos(a, r - 4); x1, y1 = pos(a, r - 4 - (24 if big else 11))
        c.move_to(x0, y0); c.line_to(x1, y1); c.set_source_rgba(*hexc(st.ink)); c.set_line_width(4 if big else 2); c.stroke()
        if big and a % 90:
            x, y = pos(a, r - 52); text(c, str(a // 10), x, y, 28, st.ink)
    for a, L in ((0, 'N'), (90, 'E'), (180, 'S'), (270, 'W')):
        x, y = pos(a, r - 56); text(c, L, x, y, 44, st.red if L == 'N' else st.ink)
    c.move_to(256, 120); c.line_to(256, 392); c.move_to(120, 256); c.line_to(392, 256); c.set_source_rgba(*hexc(st.ink, .35)); c.set_line_width(2); c.stroke()
    return {'card': 'turns: heading 0 at the top, numbers are tens of degrees', 'from': 0, 'to': 360}

def g_slip(c, st, r, title='SLIP'):
    """the bubble tube: a curved glass with marks; the ball is drawn by the game"""
    c.new_path(); c.arc(256, 120, 230, math.radians(60), math.radians(120))
    c.set_source_rgba(*hexc('#000000', .5)); c.set_line_width(50); c.stroke_preserve(); c.set_source_rgba(*hexc('#f6f2e0', .9)); c.set_line_width(40); c.stroke()
    for dx in (-26, 26):
        x = 256 + dx; c.move_to(x, 318); c.line_to(x, 380); c.set_source_rgba(*hexc(st.ink)); c.set_line_width(3); c.stroke()
    if title: name(c, st, title, 200, 26)
    return {'ball': 'centre (256, 349) level; the tube bends up 29 px at 120 px either side', 'hub': False}

def g_tilt(c, st, r):
    m = scale(c, st, r, -30, 30, -60, 60, 10, 5, label=lambda v: str(abs(int(v))))
    name(c, st, 'BANK', 330, 26); return dict(m, unit='degrees of bank')

def g_horizon(c, st, r):
    """the ring round the moving sky: bank marks and a fixed little aircraft; its middle is see-through"""
    c.save(); circle(c, 256, 256, r - 40); c.set_operator(cairo.OPERATOR_CLEAR); c.fill(); c.restore()
    for a in (-60, -30, -20, -10, 0, 10, 20, 30, 60):
        x0, y0 = pos(a, r - 2); x1, y1 = pos(a, r - (36 if a in (0, -30, 30, -60, 60) else 22))
        c.move_to(x0, y0); c.line_to(x1, y1); c.set_source_rgba(*hexc(st.ink)); c.set_line_width(5 if a == 0 else 3); c.stroke()
    c.move_to(150, 262); c.line_to(220, 262); c.line_to(240, 280); c.line_to(256, 262); c.line_to(272, 280); c.line_to(292, 262); c.line_to(362, 262)
    c.set_source_rgba(*hexc(st.red)); c.set_line_width(7); c.stroke()
    circle(c, 256, 262, 7); c.set_source_rgba(*hexc(st.red)); c.fill()
    return {'middle': 'see-through, radius ' + str(r - 40) + ' px: the game draws sky and ground behind it', 'hub': False}

def g_turn(c, st, r):
    for a, L in ((-40, 'L'), (40, 'R')):
        x0, y0 = pos(a, r - 4); x1, y1 = pos(a, r - 50)
        c.move_to(x0, y0); c.line_to(x1, y1); c.set_source_rgba(*hexc(st.ink)); c.set_line_width(9); c.stroke()
        x, y = pos(a, r - 78); text(c, L, x, y, 34, st.ink)
    x0, y0 = pos(0, r - 4); x1, y1 = pos(0, r - 40); c.move_to(x0, y0); c.line_to(x1, y1); c.set_line_width(6); c.stroke()
    m = g_slip(c, st, r, 'TURN')
    return {'from': -40, 'to': 40, 'turn': 'needle at L or R mark for a full turn in two minutes', **m}

def g_climb_face(lo, hi, major, minor, unit):
    def d(c, st, r):   # zero at nine o'clock, climb clockwise to three o'clock above, descent below
        m = scale(c, st, r, 0, hi, -90, 90 - 5, major, minor)
        m2 = scale(c, st, r, 0, hi, -90, -270 + 5, major, minor, label=lambda v: '' if v in (0, hi) else str(int(v)))
        text(c, 'UP', 256, 190, 24, st.ink); text(c, 'DOWN', 256, 322, 24, st.ink); text(c, unit, 330, 256, 18, st.ink, bold=False)
        return {'zero': -90, 'climb': {'to': 85, 'highest': hi}, 'descent': {'to': -265, 'highest': hi}, 'unit': unit}
    return d

def build(out):
    meta = {}
    for d in ('redbaron', 'aces'): os.makedirs(os.path.join(out, d), exist_ok=True)
    for i, (b, k, rib) in enumerate(RB_MEDALS, 1): medal(os.path.join(out, 'redbaron', 'medals-%02d.png' % i), rib, b, k)
    for i, (b, k, rib) in enumerate(ACES_MEDALS, 1): medal(os.path.join(out, 'aces', 'medals-%02d.png' % i), rib, b, k)
    for i, (st, n) in enumerate(RB_RANKS, 1): rank(os.path.join(out, 'redbaron', 'rank-%02d.png' % i), st, n)
    for i, (sh, f, e, em) in enumerate(ACES_BADGES, 1): badge(os.path.join(out, 'aces', 'squadron-%02d.png' % i), sh, f, e, em)
    rb = [
        ('airspeed', g_speed(0, 160, 20, 5, 'MPH'), {'shows': 'speed', 'unit': 'mph'}),
        ('altimeter', g_alt_long(20000, 2000, 500, 'FEET x 1000', 1000), {'shows': 'height', 'unit': 'feet'}),
        ('compass', g_compass, {'shows': 'heading'}),
        ('rpm', g_rpm(2000, 200, 50, 'RPM x 100', red=1700), {'shows': 'engine turns', 'unit': 'rpm'}),
        ('fuel', g_fuel, {'shows': 'fuel', 'unit': 'share of a full tank'}),
        ('oil', g_plain(0, 60, 10, 5, 'OIL', 'LB', red=50), {'shows': 'oil pressure', 'unit': 'lb per square inch'}),
        ('clock', g_clock, {'shows': 'time'}),
        ('slip', g_slip, {'shows': 'slip'}),
        ('tilt', g_tilt, {'shows': 'bank'}),
    ]
    meta['redbaron'] = {n: gauge(os.path.join(out, 'redbaron', 'gauge-%s.png' % n), WW1, f, info) for n, f, info in rb}
    sets = {
        'imperial': (WW2_IMP, [
            ('airspeed', g_speed(0, 450, 50, 10, 'MPH'), {'shows': 'speed', 'unit': 'mph'}),
            ('altimeter', g_alt_turns(1000, 'FEET', 100), {'shows': 'height', 'unit': 'feet'}),
            ('horizon', g_horizon, {'shows': 'attitude'}),
            ('turn', g_turn, {'shows': 'turn and slip'}),
            ('climb', g_climb_face(0, 4, 1, .2, 'x1000 FT/MIN'), {'shows': 'climb'}),
            ('rpm', g_rpm(3500, 500, 100, 'RPM x 100', red=3000), {'shows': 'engine turns', 'unit': 'rpm'}),
            ('boost', g_plain(-4, 16, 4, 1, 'BOOST', 'LB'), {'shows': 'boost', 'unit': 'lb per square inch'}),
            ('compass', g_compass, {'shows': 'heading'}),
            ('fuel', g_fuel, {'shows': 'fuel', 'unit': 'share of a full tank'}),
            ('oil', g_plain(0, 120, 20, 5, 'OIL', 'C', red=100), {'shows': 'oil temperature', 'unit': 'degrees C'}),
        ]),
        'metric': (WW2_MET, [
            ('airspeed', g_speed(0, 750, 100, 25, 'KM/H', every=1), {'shows': 'speed', 'unit': 'km/h'}),
            ('altimeter', g_alt_turns(1000, 'METRES', 100), {'shows': 'height', 'unit': 'metres'}),
            ('horizon', g_horizon, {'shows': 'attitude'}),
            ('turn', g_turn, {'shows': 'turn and slip'}),
            ('climb', g_climb_face(0, 30, 5, 1, 'M/S'), {'shows': 'climb'}),
            ('rpm', g_rpm(3500, 500, 100, 'RPM x 100', red=2800), {'shows': 'engine turns', 'unit': 'rpm'}),
            ('boost', g_plain(.6, 1.8, .2, .05, 'BOOST', 'ATA', label=lambda v: ('%.1f' % v)), {'shows': 'boost', 'unit': 'atmospheres'}),
            ('compass', g_compass, {'shows': 'heading'}),
            ('fuel', g_fuel, {'shows': 'fuel', 'unit': 'share of a full tank'}),
            ('oil', g_plain(0, 120, 20, 5, 'OIL', 'C', red=100), {'shows': 'oil temperature', 'unit': 'degrees C'}),
        ]),
    }
    meta['aces'] = {}
    for sn, (st, lst) in sets.items():
        meta['aces'][sn] = {n: gauge(os.path.join(out, 'aces', 'gauge-%s-%s.png' % (sn, n)), st, f, info) for n, f, info in lst}
    meta['_about'] = ('Angles are degrees clockwise from straight up, for the needle at the lowest and highest marks. '
                      'Every face is 512x512 with its centre at (256, 256).')
    with open(os.path.join(out, 'gauges.json'), 'w') as f: json.dump(meta, f, indent=1)
    sheets(out)

def sheets(out):
    from PIL import Image
    groups = {'redbaron-medals-ranks': [('redbaron', 'medals-%02d' % i) for i in range(1, 9)] + [('redbaron', 'rank-%02d' % i) for i in range(1, 6)],
              'aces-medals-badges': [('aces', 'medals-%02d' % i) for i in range(1, 9)] + [('aces', 'squadron-%02d' % i) for i in range(1, 7)],
              'redbaron-gauges': [('redbaron', f[:-4]) for f in sorted(os.listdir(os.path.join(out, 'redbaron'))) if f.startswith('gauge-')],
              'aces-gauges': [('aces', f[:-4]) for f in sorted(os.listdir(os.path.join(out, 'aces'))) if f.startswith('gauge-')]}
    for gname, items in groups.items():
        cols = 5 if len(items) > 10 else min(5, len(items)); rows = (len(items) + cols - 1) // cols; S = 256
        sheet = Image.new('RGB', (cols * S, rows * S), (92, 104, 96))
        for i, (d, n) in enumerate(items):
            im = Image.open(os.path.join(out, d, n + '.png')).convert('RGBA').resize((S - 12, S - 12), Image.LANCZOS)
            sheet.paste(im, ((i % cols) * S + 6, (i // cols) * S + 6), im)
        sheet.save(os.path.join(out, 'sheet-%s.jpg' % gname), quality=88)

if __name__ == '__main__':
    build(sys.argv[1] if len(sys.argv) > 1 else 'insignia-out')
