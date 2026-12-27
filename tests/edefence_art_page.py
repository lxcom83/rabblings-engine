"""Earth Defence's pictures (edefence/art/, art.js) in a real browser, on a desktop and on a phone held both ways: the
title behind the menu, each base's picture on its panel, the pilot's face (chosen once, kept, changed), the Scramble
card, the picture while the air is built, each ending of an air fight with its own picture, the month's report, the
campaign's end won and lost, and the Files (our craft; a UFO's sheet only once it has been met). Every picture we name
is there and loads; no page errors. Screenshots go to the folder given.

    python3 tests/edefence_art_page.py [folder for screenshots]
The clock is stopped and the game stepped by hand (RabED.step), so it runs the same on a slow software renderer."""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
shots = sys.argv[1] if len(sys.argv) > 1 else None
if shots: os.makedirs(shots, exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
base = 'http://127.0.0.1:%d/' % srv.server_port
fails = []
def check(ok, what):
    print(('ok    ' if ok else 'FAIL  ') + what)
    if not ok: fails.append(what)

INJECT = """([type, lat, lon]) => { const S = RabED.state, R = RabED.rules, m = R.missions.find(x => x.ufo === type) || R.missions[0], u = RabEDSim.spawn(S, R, m);
  Object.assign(u, {type, hp: R.ufos.find(x => x.id === type).hp, lat, lon, detected: true, seen: true, path: [{lat, lon}, {lat, lon: lon + .05, stay: 900}], wp: 0, ends: S.t + 6000, state: 'flying', trail: []});
  RabED.sel = {kind: 'ufo', uid: u.uid}; RabED.globe.focus(lat, lon); return u.uid; }"""
# into the air with the first ready interceptor; what the screen shows the moment the air starts being built
FLY = """([uid]) => { const S = RabED.state, c = S.crafts.find(x => x.status === 'ready' && x.type === 'kestrel');
  RabEDSim.launch(S, RabED.rules, c.uid, uid); c.status = 'engaged'; RabED.startAir(c.uid, uid); const k = document.getElementById('card'); return [k.hidden, k.dataset.pic]; }"""
PIC = "(id) => { const e = document.getElementById(id); return e && !e.hidden && e.getClientRects().length ? e.dataset.pic : null; }"
# the picture behind an element is there, and drawn at its own shape (cover/contain), never stretched to the box
LOOK = """(id) => { const e = document.getElementById(id); if (!e) return null; const s = getComputedStyle(e); return {bg: s.backgroundImage, size: s.backgroundSize, w: e.clientWidth, h: e.clientHeight}; }"""

with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    def page(w, h, **kw):
        ctx = b.new_context(viewport={'width': w, 'height': h}, **kw); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.on('requestfailed', lambda r: errs.append('failed: ' + r.url))
        pg.on('response', lambda r: errs.append('%d: %s' % (r.status, r.url)) if r.status >= 400 else None)
        pg.goto(base + 'edefence/index.html'); pg.wait_for_function('window.RabED && RabED.ready', timeout=30000); pg.evaluate('RabED.stop()'); return pg, errs, ctx
    def shot(pg, n):
        if shots: pg.screenshot(path=os.path.join(shots, n + '.png'))

    # ---------- every picture we name is in edefence/art/, a JPEG well under 300 kB ----------
    pg, errs, ctx = page(1280, 720)
    sizes = pg.evaluate("""async () => { const out = {}; for (const [k, f] of Object.entries(RabEDArt.FILES)) { const r = await fetch('art/' + f); const b = await r.arrayBuffer();
        out[k] = [r.status, b.byteLength, RabEDArt.isPicture(new Uint8Array(b, 0, 12))]; } return out; }""")
    check(len(sizes) == 30 and all(s == 200 and 20000 < n < 300000 and jpg for s, n, jpg in sizes.values()), 'our 30 pictures are there, each a picture under 300 kB: %s' % {k: v for k, v in sizes.items() if not (v[0] == 200 and v[1] < 300000 and v[2])})
    bases = pg.evaluate("RabED.rules.bases.map(b => b.id)")
    check(all(('base-' + x) in sizes for x in bases), 'each of our bases has its picture: %s' % bases)

    for tag, (w, h, kw) in {'desk': (1280, 720, {}), 'phone': (390, 844, dict(is_mobile=True, has_touch=True, device_scale_factor=2)),
                            'phone-wide': (844, 390, dict(is_mobile=True, has_touch=True, device_scale_factor=2))}.items():
        if tag != 'desk': pg, errs, ctx = page(w, h, **kw)
        # ---------- the menu ----------
        m = pg.evaluate(LOOK, 'menu')
        check(pg.evaluate("document.getElementById('menu').dataset.pic") == 'title' and 'edefence-E1-title.jpg' in m['bg'] and 'gradient' in m['bg'] and 'cover' in m['size'],
              '%s: the title picture is behind the menu, darkened where the buttons are' % tag)
        r = pg.evaluate("(() => { const q = document.querySelector('#menu .box').getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom, innerWidth, innerHeight]; })()")
        check(r[0] >= 0 and r[1] >= 0 and r[2] <= r[4] + 1 and r[3] <= r[5] + 1, '%s: the menu box stays inside the screen: %s' % (tag, r))
        shot(pg, tag + '-01-menu')
        # ---------- the bases, each with its picture ----------
        for x in (bases if tag == 'desk' else bases[:1]):
            pg.evaluate("(id) => { RabED.menu(); document.getElementById('base').value = id; RabED.newGame(); RabED.step(1/30, 2); }", x)
            check(pg.evaluate(PIC, 'basepic') == 'base-' + x, '%s: the %s base shows its own picture' % (tag, x))
        pilot = pg.evaluate('RabED.state.pilot')
        check(pilot in ['pilot-0%d' % i for i in range(1, 9)] and pg.is_visible('#info img.pilot'), '%s: the pilot has a face, chosen once: %s' % (tag, pilot))
        bp = pg.evaluate(LOOK, 'basepic'); check('cover' in bp['size'] and bp['h'] > 40, '%s: the base picture is cut to fit, not stretched: %s' % (tag, bp))
        shot(pg, tag + '-02-base')
        # ---------- the pilot: another face, and it is kept ----------
        pg.click('#pilotb'); check(pg.locator('#panel .face').count() == 8, '%s: Pilot offers our eight faces' % tag)
        shot(pg, tag + '-03-pilots')
        other = 'pilot-03' if pilot != 'pilot-03' else 'pilot-05'
        pg.click('#panel .face[data-k="%s"]' % other); pg.evaluate('RabED.step(1/30, 1)')
        check(pg.evaluate('RabED.state.pilot') == other and pg.evaluate("document.querySelector('#info img.pilot').dataset.pic") == other, '%s: a face chosen is the pilot\'s now' % tag)
        if tag == 'desk':
            pg.evaluate('RabED.save()'); pg.reload(); pg.wait_for_function('window.RabED && RabED.ready', timeout=30000); pg.evaluate('RabED.stop()')
            pg.click('#contb'); pg.evaluate('RabED.step(1/30, 1)'); check(pg.evaluate('RabED.state.pilot') == other, 'the pilot\'s face is kept with the game: %s' % pg.evaluate('RabED.state.pilot'))
        # ---------- the Files: our craft; a UFO only once met ----------
        pg.evaluate('RabED.state.met = []'); pg.click('#filesb')
        tabs = pg.evaluate("[...document.querySelectorAll('#panel .tab')].map(t => t.dataset.id)")
        check(tabs == ['kestrel', 'heron'] and pg.evaluate(PIC, 'sheetpic') == 'concept-kestrel', '%s: Files opens on our craft, and no UFO not yet met: %s' % (tag, tabs))
        sp = pg.evaluate(LOOK, 'sheetpic'); check('contain' in sp['size'], '%s: a sheet is shown whole, not stretched: %s' % (tag, sp['size']))
        check('1450 km/h' in pg.inner_text('#panel'), '%s: with our figures from the rules' % tag)
        if tag == 'desk': shot(pg, tag + '-04-files-kestrel')
        pg.click('#filesok'); pg.evaluate("RabED.state.met = ['warden']"); pg.click('#filesb'); pg.click('#panel .tab[data-id="warden"]')
        check(pg.evaluate(PIC, 'sheetpic') == 'concept-warden' and 'Warden' in pg.inner_text('#sheetname') and 'Pulse' in pg.inner_text('#panel'), '%s: a UFO met has its file, with its sheet: %s' % (tag, pg.inner_text('#panel')[:80].replace('\n', ' | ')))
        shot(pg, tag + '-05-files-warden'); pg.click('#filesok')
        # ---------- Scramble ----------
        at = pg.evaluate('[RabED.state.base.lat + 2, RabED.state.base.lon + 1]'); uid = pg.evaluate(INJECT, ['warden', at[0], at[1]]); pg.evaluate('RabED.step(1/30, 3)')
        check(pg.evaluate(PIC, 'side') is None and pg.evaluate("document.querySelector('#info .pic').dataset.pic") == 'command-room', '%s: a UFO on radar shows the command room' % tag)
        shot(pg, tag + '-06-ufo')
        pg.click('#intercept'); check(pg.evaluate(PIC, 'card') == 'scramble' and 'Scramble' in pg.inner_text('#card'), '%s: Intercept shows the Scramble card' % tag)
        shot(pg, tag + '-07-scramble')
        pg.evaluate('RabED.step(1/30, 70)'); check(not pg.is_visible('#card'), '%s: and it goes by itself' % tag)
        pg.evaluate("RabED.sel = {kind: 'craft', uid: RabED.state.crafts[0].uid}"); pg.evaluate('RabED.step(1/30, 1)')
        check(pg.evaluate("document.querySelector('#info .pic').dataset.pic") == 'hangar', '%s: a craft\'s panel shows the hangar' % tag)
        if tag == 'desk': shot(pg, tag + '-08-craft')
        # ---------- into the air: the command room while it is built; each ending with its picture ----------
        pg.evaluate('(c) => RabEDSim.recall(RabED.state, c)', pg.evaluate('RabED.state.crafts[0].uid'))
        pg.evaluate("RabED.state.crafts.forEach(c => { if (c.type === 'kestrel') Object.assign(c, {status: 'ready', lat: RabED.state.base.lat, lon: RabED.state.base.lon}); })")
        first = pg.evaluate(FLY, [uid])
        check(first == [False, 'command-room'], '%s: while the air is built, the command room fills the screen: %s' % (tag, first))
        pg.wait_for_function("RabED.mode === 'air'", timeout=90000); pg.wait_for_timeout(500); pg.evaluate('RabED.step(1/30, 5)')
        check(not pg.is_visible('#card'), '%s: and it is gone once we fly' % tag)
        want = {'down': 'target-down', 'escaped': 'got-away', 'lost': 'pilot-down', 'broke': 'got-away'}
        for o in (want if tag == 'desk' else ['down', 'lost']):
            pg.evaluate("(o) => { const A = RabED.A; document.getElementById('panel').hidden = true; A.debriefed = false; A.end = {outcome: o}; A.endT = 0; }", o); pg.evaluate('RabED.step(1/30, 2)')
            check(pg.is_visible('#toglobe') and pg.evaluate(PIC, 'endpic') == want[o] and pg.is_visible('#panel img.pilot'), '%s: the fight ends "%s" with its picture and the pilot: %s' % (tag, o, pg.evaluate(PIC, 'endpic')))
            r = pg.evaluate("(() => { const q = document.getElementById('panel').getBoundingClientRect(), g = document.getElementById('toglobe').getBoundingClientRect(); return [q.top, q.bottom, innerHeight, g.bottom, q.height]; })()")
            check(r[0] >= 0 and r[1] <= r[2] + 1, '%s: the result sits inside the screen: %s' % (tag, r))
            shot(pg, '%s-09-end-%s' % (tag, o))
        pg.evaluate("RabED.A.end = {outcome: 'broke'}"); pg.click('#toglobe'); pg.evaluate('RabED.step(1/30, 2)')
        check(pg.evaluate('RabED.mode') == 'globe', '%s: back to the globe' % tag)
        # ---------- the month's report ----------
        pg.evaluate("""() => { const S = RabED.state, d = RabEDSim.date(S), end = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1); S.ufos = []; S.t += (end - d.getTime()) / 60000 - 30; RabED.setSpeed(3); }""")
        for i in range(40):
            pg.evaluate('RabED.step(1/10, 1, false)')
            if pg.is_visible('#monthok'): break
        check(pg.evaluate(PIC, 'monthpic') == 'month-report' and pg.is_visible('#panel img.pilot'), '%s: the month\'s report shows its picture and the pilot' % tag)
        shot(pg, tag + '-10-month'); pg.click('#monthok')
        # ---------- the campaign's end ----------
        for won in (True, False):
            pg.evaluate("(w) => { RabED.state.over = {won: w, why: w ? '12 months held: the skies are ours.' : 'Every interceptor is lost.'}; RabED.campaignEnd(); }", won)
            k = 'won' if won else 'lost'
            check(pg.evaluate(PIC, 'card') == k and pg.is_visible('#endmenu') and pg.is_visible('#endnew') and ('Won' if won else 'Lost') in pg.inner_text('#card'), '%s: the campaign %s: its picture, Menu and New to tap' % (tag, k))
            shot(pg, '%s-11-campaign-%s' % (tag, k))
        pg.click('#endmenu'); check(pg.evaluate('RabED.mode') == 'menu' and not pg.is_visible('#card'), '%s: Menu leads back to the menu' % tag)
        pg.evaluate("RabED.state.over = null; RabED.save()")
        check(not errs, '%s: no page errors: %s' % (tag, errs[:5]))
        ctx.close()

    # ---------- a mod's picture stands in for ours, by its name ----------
    pg, errs, ctx = page(1000, 640)
    jpg = open(os.path.join(ROOT, 'edefence/art/edefence-E9-won.jpg'), 'rb').read()
    pg.set_input_files('#modfiles', [{'name': 'title.jpg', 'mimeType': 'image/jpeg', 'buffer': jpg}, {'name': 'concept-gleaner.png', 'mimeType': 'image/png', 'buffer': b'not a picture at all'}])
    pg.wait_for_selector('#modbox li', timeout=10000)
    lst = pg.inner_text('#modbox')
    check('Picture: title' in lst and 'Picture not used: concept-gleaner.png' in lst, 'a mod\'s pictures are listed, and a file that is no picture is refused: %s' % lst.replace('\n', ' | '))
    check(pg.evaluate("getComputedStyle(document.getElementById('menu')).backgroundImage").count('blob:') == 1, 'the mod\'s title picture is behind the menu')
    shot(pg, 'mod-title')
    pg.click('#clearmod'); check('edefence-E1-title.jpg' in pg.evaluate("getComputedStyle(document.getElementById('menu')).backgroundImage"), 'No mod: ours again')
    check(not errs, 'no page errors with a mod\'s pictures: %s' % errs[:5])
    b.close()
print('\n%d failed' % len(fails) if fails else '\nall passed')
sys.exit(1 if fails else 0)
