"""Earth Defence in a real browser, with no game files: the menu, a UFO on radar, a craft scrambled and flying out, the
interception flown by script at day and at dusk (the UFO firing, a missile, the UFO going down, its wreck in the world),
the debrief, the crash site on the globe, the test mod opened and its changes listed, and a phone's layout; then what a
mod may not do (its words are shown and never run, its models fetch nothing), two craft sent at one UFO, a kept game
carried on under other rules, and a game that cannot be kept. Screenshots go to the folder given.

    python3 tests/edefence_page.py [folder for screenshots]
The clock is stopped and the game stepped by hand (RabED.step), so it runs the same on a slow software renderer."""
import functools, http.server, json, os, struct, sys, tempfile, threading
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

# a UFO put on radar at a place (its mission's path stays there), selected on the globe
INJECT = """([type, lat, lon]) => { const S = RabED.state, R = RabED.rules, m = R.missions.find(x => x.ufo === type) || R.missions[0], u = RabEDSim.spawn(S, R, m);
  Object.assign(u, {type, hp: R.ufos.find(x => x.id === type).hp, lat, lon, detected: true, seen: true, path: [{lat, lon}, {lat, lon: lon + .05, stay: 900}], wp: 0, ends: S.t + 6000, state: 'flying', trail: []});
  RabED.sel = {kind: 'ufo', uid: u.uid}; RabED.globe.focus(lat, lon); return u.uid; }"""
# straight into the air with the first ready interceptor
FLY = """async ([uid]) => { const S = RabED.state, c = S.crafts.find(x => x.status === 'ready' && x.type === 'kestrel') || S.crafts.find(x => x.type === 'kestrel' && x.status !== 'lost');
  Object.assign(c, {status: 'ready', lat: S.base.lat, lon: S.base.lon, target: null}); RabEDSim.launch(S, RabED.rules, c.uid, uid); c.status = 'engaged';
  await RabED.startAir(c.uid, uid); return c.uid; }"""
# our craft put behind the UFO, pointing at it
BEHIND = """([d, up, level]) => { const A = RabED.A, me = A.me, u = A.uo, f = u.vel.clone(); if (level) f.y = 0; f.normalize(); me.pos.copy(u.pos).addScaledVector(f, -d); me.pos.y = Math.max(me.pos.y + (up || 0), A.world.groundAt(me.pos.x, me.pos.z) + 250);
  const to = u.pos.clone().sub(me.pos); if (level) to.y = 0; me.quat.setFromUnitVectors(new THREE.Vector3(0, 0, -1), to.normalize()); me.speed = Math.max(250, u.speed); RabED.snap(); return me.pos.distanceTo(u.pos); }"""
ST = "() => { const A = RabED.A; return A ? {mode: A.uo.mode, dist: A.me.pos.distanceTo(A.uo.pos), bolts: A.arms.bolts.length, missiles: A.arms.missiles.length, hp: A.mine.hp, uhp: A.ue.hp, dead: A.ue.dead, end: A.end && A.end.outcome, wreck: !!A.wm, sky: A.sky, lock: A.lock} : null; }"

with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    def page(w=1280, h=720, **kw):
        ctx = b.new_context(viewport={'width': w, 'height': h}, **kw); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.on('requestfailed', lambda r: errs.append('failed: ' + r.url))
        pg.goto(base + 'edefence/index.html'); pg.wait_for_function('window.RabED && RabED.ready', timeout=30000); pg.evaluate('RabED.stop()'); return pg, errs
    def shot(pg, n):
        if shots: pg.screenshot(path=os.path.join(shots, n + '.png'))
    def air(pg, uid):
        pg.evaluate(FLY, [uid]); pg.wait_for_function("RabED.mode === 'air'", timeout=60000); pg.wait_for_timeout(1500); pg.evaluate('RabED.step(1/30, 10)')
    st = lambda pg: pg.evaluate(ST)

    pg, errs = page()
    bases = pg.evaluate("[...document.querySelectorAll('#base option')].map(o => o.textContent)")
    check(len(bases) >= 4 and bases[0] == 'Southern Cross', 'the menu offers our base sites: %s' % bases)
    labels = pg.evaluate("[...document.querySelectorAll('button, .filebtn')].filter(b => b.offsetParent).map(b => [b.textContent.trim(), b.title])")
    check(all(len(t.split()) <= 2 and len(why) > 8 for t, why in labels), 'every button on the menu is a word or two, with hover text: %s' % [t for t, _ in labels])
    shot(pg, '00-menu')
    # the Rabblings button on the game's own menu (and on the globe's bar): the letter badge on it, and it opens the Rabblings menu
    check(pg.evaluate("!!document.querySelector('#rabm img.rab-inbadge')&&!!document.querySelector('#rabg img.rab-inbadge')"), 'the menu and the globe\'s bar have the Rabblings button, with the letter badge')
    pg.click('#rabm'); check(pg.is_visible('.rab-menu'), 'it opens the Rabblings menu'); shot(pg, '00b-rabmenu'); pg.click('.rab-resume')

    # ---------- the globe: a UFO on radar, a craft scrambled ----------
    pg.click('#newb'); pg.evaluate('RabED.step(1/30, 20)')
    check(pg.evaluate('RabED.mode') == 'globe' and pg.is_visible('#side'), 'New opens the globe at our base')
    uid = pg.evaluate(INJECT, ['warden', -31.0, 151.4]); pg.evaluate('RabED.step(1/30, 60)')
    check('Warden' in pg.inner_text('#info') and pg.is_enabled('#intercept'), 'the UFO on radar is shown, with Intercept')
    shot(pg, '01-globe-detected')
    far = pg.evaluate(INJECT, ['mote', -25.5, 156.0]); pg.evaluate('RabED.step(1/30, 2)')
    pg.click('#intercept'); pg.evaluate('RabED.setSpeed(1)')
    c0 = pg.evaluate('RabED.state.crafts[0].status'); check(c0 == 'out', 'Intercept sends Kestrel 1 out')
    pg.evaluate('RabED.step(1/10, 40)')
    moved = pg.evaluate('RabEarth.distance(RabED.state.crafts[0], RabED.state.base)'); check(moved > 20, 'and it flies out on the globe (%.0f km from base)' % moved)
    pg.evaluate("RabED.sel = {kind: 'craft', uid: RabED.state.crafts[0].uid}"); pg.evaluate('RabED.step(1/30, 30)')
    shot(pg, '02-scramble')
    pg.evaluate('(uid) => { const S = RabED.state; RabEDSim.recall(S, S.crafts[0].uid); S.ufos = S.ufos.filter(u => u.uid !== uid); }', far)
    pg.evaluate('(uid) => { RabED.sel = {kind: "ufo", uid}; }', uid)
    pg.evaluate('RabED.step(1/30, 2)'); pg.click('#intercept')
    for i in range(200):
        if pg.evaluate('RabED.mode') != 'globe': break
        pg.evaluate('RabED.step(1/10, 10, false)')
    pg.wait_for_function("RabED.mode === 'air'", timeout=60000); pg.wait_for_timeout(1500); pg.evaluate('RabED.step(1/30, 20)')
    s = st(pg); check(s and s['sky']['night'] == 0 and s['sky']['sky'] != 'evening', 'on contact the interception opens in the air, by day: %s' % (s and s['sky']))
    check(pg.is_visible('#flybar') and pg.is_visible('#hud') and 'Warden' in pg.inner_text('#hud'), 'with its buttons and the HUD')
    shot(pg, '03-air-day')

    # ---------- the UFO fires back once hit ----------
    pg.evaluate(BEHIND, [-1300, 40]); pg.evaluate('RabED.A.fight.hit(RabED.A.ue, RabED.A.mine, 1)')
    seen = 0
    for i in range(120):
        pg.evaluate('RabED.step(1/30, 3, false)'); seen = max(seen, st(pg)['bolts'])
        if seen >= 3: break
    check(seen > 0, 'hit, the Warden fights back with its pulse emitter (%d bolts in the air)' % seen)
    pg.evaluate("RabED.view = 'chase'")
    for i in range(300):
        if i % 30 == 0: pg.evaluate(BEHIND, [-650, 0, True])
        pg.evaluate('RabED.step(1/30, 1, false)')
        if st(pg)['bolts'] >= 1 and i > 40: break

    # one of its bolts sent straight at us: it hits, less our armour, and the screen flashes. Measured on its own: our
    # craft mended first (the Warden has been shooting at it), the bolts already in the air taken away, and the
    # Warden's own fire held while this one flies, so the damage counted is this bolt's and nothing else's.
    r = pg.evaluate("""() => { RabED.mend(); const A = RabED.A, me = A.me, w = RabED.rules.ufoWeapons.find(x => x.id === 'pulse'), real = A.arms.bolt;
      A.arms.bolts.length = 0; A.uo.shots.length = 0; const hp = A.mine.hp, taken = A.stats.taken;
      const from = me.pos.clone().add(new THREE.Vector3(0, 0, -300).applyQuaternion(me.quat)), dir = me.pos.clone().sub(from).normalize(); real(from, dir, w, A.ue);
      A.arms.bolt = () => {}; let steps = 0; try { while (steps < 60 && A.arms.bolts.length) { RabED.step(1/30, 1, false); steps++; } } finally { A.arms.bolt = real; }
      return {before: hp, after: A.mine.hp, taken: A.stats.taken - taken, steps, pulse: w.damage, armour: A.ct.armour, left: A.arms.bolts.length}; }""")
    check(r['pulse'] == 4 and r['armour'] == 2 and r['before'] - r['after'] == 2 and r['taken'] == 2 and r['left'] == 0, 'and its bolts hurt us: a pulse of 4 less our armour of 2 (%s)' % r)
    pg.evaluate('RabED.mend()'); pg.evaluate(BEHIND, [2500, 0, True])   # mended, so the rest of the test has a craft to fly
    # a missile: hold it in the sight until it locks, then fire
    pg.evaluate(BEHIND, [2500, 0]); locked = False
    for i in range(60):
        pg.evaluate(BEHIND, [2500, 0]); pg.evaluate('RabED.step(1/30, 3, false)')
        if 'LOCK' in pg.inner_text('#hud'): locked = True; break
    check(locked, 'the Skylark locks on when the UFO is held in its sight')
    pg.click('#mslb'); pg.evaluate('RabED.step(1/30, 8)'); check(st(pg)['missiles'] == 1, 'Missile fires it')
    pg.evaluate("RabED.view = 'chase'"); pg.evaluate('RabED.step(1/30, 6)'); shot(pg, '05-missile')

    # ---------- down it goes, and its wreck lies in the world ----------
    pg.evaluate('RabED.A.fight.hit(RabED.A.ue, RabED.A.mine, RabED.A.ue.hp + 1)'); pg.evaluate(BEHIND, [320, 120, True])
    pg.evaluate("RabED.view = 'chase'"); pg.evaluate("RabED.cam = {at: 'ufo', off: [60, 30, 90], look: 'ufo'}"); pg.evaluate('RabED.step(1/30, 24)')
    check(st(pg)['mode'] == 'down', 'shot down, the UFO falls')
    shot(pg, '06-ufo-down'); pg.evaluate('RabED.cam = null')
    for i in range(200):
        if st(pg)['wreck']: break
        pg.evaluate('RabED.step(1/30, 10, false)')
    s = st(pg); check(s['end'] == 'down' and s['wreck'], 'it hits the ground and its wreck lies there: %s' % s)
    pg.evaluate("""() => { const A = RabED.A, w = A.wm.position, me = A.me; me.pos.set(w.x + 230, w.y + 140, w.z + 230); const to = w.clone().sub(me.pos); to.y = 0; me.quat.setFromUnitVectors(new THREE.Vector3(0, 0, -1), to.normalize()); me.speed = 160; RabED.view = 'target'; }""")
    pg.evaluate("RabED.cam = {at: 'wreck', off: [26, 11, 34], look: 'wreck'}"); pg.evaluate('RabED.step(1/30, 12)'); shot(pg, '07-wreck'); pg.evaluate('RabED.cam = null')
    check(not pg.evaluate('RabED.A.me.crashed'), 'still flying over the wreck')
    pg.wait_for_selector('#toglobe', timeout=30000) if pg.is_visible('#toglobe') else None
    for i in range(30):
        if pg.is_visible('#toglobe'): break
        pg.evaluate('RabED.step(1/30, 10)')
    check(pg.is_visible('#toglobe') and 'recovery pending' in pg.inner_text('#panel'), 'the debrief: brought down, a crash site recorded, recovery pending')
    shot(pg, '08-debrief')
    pg.click('#toglobe'); pg.evaluate('RabED.step(1/30, 60)')
    site = pg.evaluate('RabED.state.sites[0]'); check(site and site['status'] == 'recovery pending' and site['kind'] == 'crash', 'the crash site is on the globe: %s' % site)
    check('Crash site' in pg.inner_text('#info') and pg.evaluate('RabED.state.month.score') > 0, 'selected, with the score for it')
    shot(pg, '09-crash-site')

    # ---------- at dusk ----------
    pg.evaluate("""() => { const S = RabED.state; for (let i = 0; i < 400; i++) { const up = RabEarth.sunUp(RabEDSim.date(S), -33.4, 151.8); if (up > 1 && up < 6) break; S.t += 5; } }""")
    uid = pg.evaluate(INJECT, ['harrow', -33.4, 151.8]); air(pg, uid)
    s = st(pg); check(s['sky']['sky'] == 'evening', 'at dusk the sky is the evening one (sun %.1f degrees up)' % s['sky']['sunUp'])
    pg.evaluate(BEHIND, [700, 40]); pg.evaluate("RabED.view = 'target'")
    for i in range(120):
        pg.evaluate('RabED.step(1/30, 2, false)')
        if st(pg)['bolts'] > 1: break
    check(st(pg)['bolts'] > 0, 'the Harrow fires from its turrets: %s' % st(pg))
    pg.evaluate("RabED.cam = {at: 'ufo', off: [-90, 25, 120], look: 'ufo'}"); pg.evaluate('RabED.step(1/30, 2)'); shot(pg, '10-air-dusk'); pg.evaluate('RabED.cam = null')
    pg.click('#breakb')
    for i in range(10):
        if pg.is_visible('#toglobe'): break
        pg.evaluate('RabED.step(1/30, 5)')
    check('Broke off' in pg.inner_text('#panel'), 'Break off ends it with a debrief')
    pg.click('#toglobe'); check(pg.evaluate('RabED.mode') == 'globe', 'and back to the globe')
    # ---------- the month's end: its report ----------
    pg.evaluate("""() => { const S = RabED.state, d = RabEDSim.date(S), end = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1); S.t += (end - d.getTime()) / 60000 - 30; RabED.setSpeed(3); }""")
    for i in range(40):
        pg.evaluate('RabED.step(1/10, 1, false)')
        if pg.is_visible('#monthok'): break
    txt = pg.inner_text('#panel') if pg.is_visible('#panel') else ''
    check(pg.is_visible('#monthok') and 'March 1999' in txt and 'brought down' in txt, "the month ends with its report: " + txt.replace('\n', ' | ')[:200])
    shot(pg, '15-month-report'); pg.click('#monthok') if pg.is_visible('#monthok') else None

    # ---------- a Bastion by day, firing: the picture from a camera set beside the fight ----------
    pg.evaluate("""() => { const S = RabED.state; for (let i = 0; i < 400; i++) { if (RabEarth.sunUp(RabEDSim.date(S), -30.5, 150.5) > 35) break; S.t += 10; } }""")
    uid = pg.evaluate(INJECT, ['bastion', -30.5, 150.5]); air(pg, uid); seen = 0
    for i in range(300):
        if i % 40 == 0: pg.evaluate(BEHIND, [-1600, 0, True])
        pg.evaluate('RabED.step(1/30, 1, false)'); seen = max(seen, st(pg)['bolts'])
        if st(pg)['bolts'] >= 3 and i > 30: break
    check(seen >= 3, 'the Bastion hunts us and fires: %d bolts in the air' % seen)
    pg.evaluate("RabED.cam = {side: true, dist: 420, up: 40, look: 'mid'}"); pg.evaluate('RabED.step(1/240, 1)'); shot(pg, '04-ufo-firing'); pg.evaluate('RabED.cam = null')
    check(not errs, 'no page errors: %s' % errs[:5])

    # ---------- the test mod ----------
    pg2, errs2 = page()
    F = os.path.join(ROOT, 'tests/fixtures/edefence-mod')
    pg2.set_input_files('#modfiles', [os.path.join(F, 'metadata.yaml'), os.path.join(F, 'ruleset.yaml'), os.path.join(F, 'models/ufo-gleaner.glb')])
    pg2.wait_for_selector('#modbox li', timeout=10000)
    box = pg2.inner_text('#modbox')
    check('Gleaner test mod' in box and 'Added: UFO Gleaner' in box and 'topSpeed 1450 \u2192 1600' in box and 'Removed: Mission Raid' in box, 'the mod opened lists what it changed:\n' + box)
    check(pg2.evaluate("RabED.rules.crafts[0].topSpeed") == 1600, 'and its rules are used')
    shot(pg2, '11-mod-loaded')
    pg2.click('#newb'); uid = pg2.evaluate(INJECT, ['gleaner', -32.5, 151.0]); air(pg2, uid)
    check(pg2.evaluate("RabED.A.ut.name") == 'Gleaner' and pg2.evaluate("RabED.A.ue.hp0") == 200, 'its new UFO flies with its own stats')
    pg2.evaluate(BEHIND, [300, 30]); pg2.evaluate("RabED.view = 'target'"); pg2.evaluate('RabED.step(1/30, 4)'); shot(pg2, '12-mod-ufo')
    pg2.reload(); pg2.wait_for_function('window.RabED && RabED.ready', timeout=30000)
    check('Gleaner test mod' in pg2.inner_text('#modbox') and 'ufo-gleaner' in pg2.inner_text('#modbox'), 'the mod is kept as the player\'s choice; its model asks to be opened again')
    pg2.click('#clearmod'); check(pg2.evaluate("RabED.rules.crafts[0].topSpeed") == 1450 and not pg2.is_visible('#modbox'), 'No mod puts our own rules back')
    check(not errs2, 'no page errors with the mod: %s' % errs2[:5])

    # ---------- a mod's words are shown, never run ----------
    INJ = ['inj-mod', 'inj-radar', 'inj-ufo', 'inj-craft', 'inj-short', 'inj-id', 'inj-base', 'inj-rating']
    RAN = "({ran: window.__ran || 0, made: %s.filter(id => document.getElementById(id)), imgs: document.querySelectorAll('#menu img:not(.rab-inbadge), #side img:not([src*=edefence-E30-pilot-]), #panel img:not([src*=edefence-E30-pilot-]), #toast img').length})" % json.dumps(INJ)
    clean = lambda r: r['ran'] == 0 and not r['made'] and r['imgs'] == 0
    pg4, errs4 = page(1000, 640)
    X = os.path.join(ROOT, 'tests/fixtures/edefence-mod-markup')
    pg4.set_input_files('#modfiles', [os.path.join(X, 'metadata.yaml'), os.path.join(X, 'ruleset.yaml')]); pg4.wait_for_selector('#modbox li', timeout=10000)
    box = pg4.inner_text('#modbox'); r = pg4.evaluate(RAN)
    check(clean(r) and '<b id=inj-mod>' in box and '<b id=inj-radar>' in box, 'a mod whose names are markup: the menu lists them as written (%s)' % r)
    pg4.hover('#modbox .bad'); pg4.wait_for_timeout(200)
    pg4.click('#newb'); pg4.evaluate('RabED.step(1/30, 3)'); pg4.wait_for_timeout(300)
    info = pg4.inner_text('#info'); r = pg4.evaluate(RAN)
    check(clean(r) and '<s id=inj-base>Base</s>' in info and '<b id=inj-radar>radar</b> 2100 km' in info, 'the base panel shows the radar\'s and the base\'s names as text (%s): %s' % (r, info.replace('\n', ' / ')[:160]))
    shot(pg4, '16-mod-markup')
    pg4.evaluate("""() => { RabED.state.base.radars.push('<img src=x onerror="window.__ran=1"><b id=inj-id>x</b>'); RabED.state.crafts[0].status = '<img src=x onerror="window.__ran=1">'; RabED.panel(); }""")
    pg4.wait_for_timeout(300); r = pg4.evaluate(RAN); check(clean(r) and '<b id=inj-id>' in pg4.inner_text('#info'), 'a radar the rules lack is shown by its id, as text; a craft\'s state too (%s)' % r)
    pg4.evaluate("RabED.state.crafts[0].status = 'ready'")
    uid = pg4.evaluate(INJECT, ['mote', -31.0, 151.4]); pg4.evaluate('RabED.step(1/30, 3)'); pg4.wait_for_timeout(200)
    r = pg4.evaluate(RAN); check(clean(r) and '<b id=inj-ufo>' in pg4.inner_text('#info') and '<u id=inj-short>' in pg4.inner_text('#crafts'), 'the UFO\'s panel and the craft list too (%s)' % r)
    pg4.evaluate("RabED.sel = {kind: 'craft', uid: RabED.state.crafts[0].uid}"); pg4.hover('#crafts .c'); pg4.wait_for_timeout(200)
    r = pg4.evaluate(RAN); check(clean(r) and '<i id=inj-craft>' in pg4.inner_text('#info'), 'and a craft\'s panel; hovering over its row runs nothing (%s)' % r)
    pg4.evaluate("""() => { const S = RabED.state, d = RabEDSim.date(S), end = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1); S.ufos.length = 0; S.month.lines.push('<img src=x onerror="window.__ran=1">'); S.t += (end - d.getTime()) / 60000 - 30; RabED.setSpeed(3); }""")
    for i in range(40):
        pg4.evaluate('RabED.step(1/10, 1, false)')
        if pg4.is_visible('#monthok'): break
    pg4.wait_for_timeout(200); r = pg4.evaluate(RAN)
    check(pg4.is_visible('#monthok') and clean(r) and '<b id=inj-rating>' in pg4.inner_text('#panel'), 'the month\'s report shows its rating as text (%s)' % r)
    pg4.click('#monthok'); pg4.click('#menub')
    pg4.reload(); pg4.wait_for_function('window.RabED && RabED.ready', timeout=30000); pg4.evaluate('RabED.stop()'); pg4.click('#contb'); pg4.evaluate('RabED.step(1/30, 3)'); pg4.wait_for_timeout(300)
    r = pg4.evaluate(RAN); check(clean(r) and pg4.evaluate('RabED.mode') == 'globe', 'kept, reloaded and carried on with no file picked: still nothing runs (%s)' % r)
    check(not [e for e in errs4 if 'x' != e[-1:]], 'no page errors with that mod: %s' % errs4[:5])

    # ---------- a mod's model fetches nothing ----------
    asked = []
    class Other(http.server.BaseHTTPRequestHandler):
        def do_GET(self): asked.append(self.path); self.send_response(404); self.end_headers()
        def log_message(self, *a): pass
    other = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Other); threading.Thread(target=other.serve_forever, daemon=True).start()
    outside = 'http://127.0.0.1:%d/' % other.server_port
    def glb(image_uri):   # one triangle with a paint whose picture is at image_uri
        binb = struct.pack('<9f', 0, 0, 0, 1, 0, 0, 0, 1, 0) + struct.pack('<6f', 0, 0, 1, 0, 0, 1)
        js = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'name': 'body'}],
              'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'TEXCOORD_0': 1}, 'material': 0}]}],
              'materials': [{'name': 'paint', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}}}], 'textures': [{'source': 0}], 'images': [{'uri': image_uri}],
              'buffers': [{'byteLength': len(binb)}], 'bufferViews': [{'buffer': 0, 'byteOffset': 0, 'byteLength': 36}, {'buffer': 0, 'byteOffset': 36, 'byteLength': 24}],
              'accessors': [{'bufferView': 0, 'componentType': 5126, 'count': 3, 'type': 'VEC3', 'min': [0, 0, 0], 'max': [1, 1, 0]}, {'bufferView': 1, 'componentType': 5126, 'count': 3, 'type': 'VEC2'}]}
        j = json.dumps(js).encode(); j += b' ' * ((4 - len(j) % 4) % 4)
        return struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(j) + 8 + len(binb)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(binb), 0x004E4942) + binb
    tmp = tempfile.mkdtemp(); bad = os.path.join(tmp, 'ed-kestrel.glb'); open(bad, 'wb').write(glb(outside + 'pixel.png?who=player'))
    pg5, errs5 = page(900, 560); off = []
    pg5.on('request', lambda q: off.append(q.url) if not q.url.startswith(base) and not q.url.startswith('blob:') and not q.url.startswith('data:') else None)
    pg5.set_input_files('#modfiles', [bad]); pg5.wait_for_selector('#modbox li', timeout=10000); box = pg5.inner_text('#modbox')
    check('Model not used: ed-kestrel.glb' in box and 'outside itself' in box and pg5.evaluate('RabED.mod.models.size') == 0, 'a model that names a file on another server is refused, in words, in the mod\'s list: ' + box.replace('\n', ' / ')[:230])
    pg5.click('#newb'); uid = pg5.evaluate(INJECT, ['mote', -32.2, 152.3]); air(pg5, uid)
    check(pg5.evaluate("RabED.mode") == 'air' and not asked and not off, 'the interception flies with our own model, and nothing was asked of the other server (it got %s; the page asked %s)' % (asked, off))
    # and were such a model ever to reach the loader, the loader itself opens nothing but the picked file
    res = pg5.evaluate("""async bytes => { const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)])); try { await RabFlyModel.load(THREE, url, {manager: RabEDMods.manager(THREE)}); return 'loaded'; } catch (e) { return 'refused: ' + e.message; } }""", list(glb(outside + 'second.png')))
    pg5.wait_for_timeout(500)
    check(res.startswith('refused') and not asked and not off, 'the loader for mods\' models refuses to fetch it as well (%s; the other server got %s)' % (res[:150], asked))
    res = pg5.evaluate("""async bytes => { const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)])); try { const t = await RabFlyModel.load(THREE, url, {manager: RabEDMods.manager(THREE)}); return 'loaded ' + !!t.getObjectByName('body'); } catch (e) { return 'refused: ' + e.message; } }""",
                       list(glb('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==')))
    check(res == 'loaded true' and not asked, 'while a model that carries its own picture loads through it (%s)' % res)
    check(not errs5, 'no page errors with that model: %s' % errs5[:5])
    other.shutdown()

    # ---------- two craft sent at one UFO ----------
    pg6, errs6 = page(1000, 640); pg6.click('#newb'); pg6.evaluate('RabED.step(1/30, 3)')
    uid = pg6.evaluate(INJECT, ['warden', -31.0, 151.4]); pg6.click('#spd-p')
    pg6.click('#intercept'); pg6.evaluate("u => { RabED.sel = {kind: 'ufo', uid: u}; }", uid); pg6.click('#intercept')
    check(pg6.evaluate("RabED.state.crafts.filter(c => c.status === 'out').length") == 2, 'with the clock stopped, two Kestrels are sent at one UFO')
    pg6.click('#spd-p'); pg6.evaluate('RabED.setSpeed(1)')
    for i in range(300):
        if pg6.evaluate('RabED.mode') != 'globe': break
        pg6.evaluate('RabED.step(1/10, 10, false)')
    pg6.wait_for_function("RabED.mode === 'air'", timeout=60000); pg6.wait_for_timeout(1000); pg6.evaluate('RabED.step(1/30, 5)')
    first = pg6.evaluate('RabED.A.c.name'); pg6.click('#breakb')
    for i in range(10):
        if pg6.is_visible('#toglobe'): break
        pg6.evaluate('RabED.step(1/30, 5)')
    pg6.click('#toglobe')
    st2 = pg6.evaluate("RabED.state.crafts.map(c => c.name + ':' + c.status)")
    check(pg6.evaluate('RabED.mode') == 'globe' and not any(':engaged' in x for x in st2), 'the first breaks off: back on the globe no craft is left engaged (%s)' % st2)
    for i in range(100):
        if pg6.evaluate('RabED.mode') != 'globe': break
        pg6.evaluate('RabED.step(1/10, 2, false)')
    pg6.wait_for_function("RabED.mode === 'air'", timeout=60000); pg6.wait_for_timeout(1000); pg6.evaluate('RabED.step(1/30, 5)')
    second = pg6.evaluate('RabED.A.c.name'); check(second != first, 'and the second goes in after the UFO in its turn (%s, then %s)' % (first, second))
    pg6.click('#breakb')
    for i in range(10):
        if pg6.is_visible('#toglobe'): break
        pg6.evaluate('RabED.step(1/30, 5)')
    pg6.click('#toglobe'); pg6.evaluate('RabED.setSpeed(4)')
    for i in range(80): pg6.evaluate('RabED.step(1/10, 10, false)')
    st2 = pg6.evaluate("RabED.state.crafts.map(c => c.name + ':' + c.status)")
    check(pg6.evaluate('RabED.mode') == 'globe' and all(x.split(':')[1] in ('ready', 'repair', 'rearm', 'returning') for x in st2), 'both left it: hours later both are home or on the way (%s)' % st2)
    # a craft found 'engaged' on the globe (a game kept in the middle of a fight by an older version) can be recalled
    pg6.evaluate("""() => { const S = RabED.state, c = S.crafts[1]; RabED.paused = true; Object.assign(c, {status: 'engaged', target: 12345}); RabED.sel = {kind: 'craft', uid: c.uid}; }""")
    check(pg6.is_visible('#recall') and 'Engaged' in pg6.inner_text('#info'), 'a craft left engaged with no fight being flown is offered Recall')
    pg6.click('#recall'); check(pg6.evaluate("RabED.state.crafts[1].status") == 'returning' and not pg6.is_visible('#recall'), 'and Recall brings it home')
    check(not errs6, 'no page errors: %s' % errs6[:5])

    # ---------- a kept game carried on under other rules; a game that cannot be kept ----------
    pg7, errs7 = page(1000, 640)
    pg7.set_input_files('#modfiles', [os.path.join(F, 'metadata.yaml'), os.path.join(F, 'ruleset.yaml')]); pg7.wait_for_selector('#modbox li', timeout=10000)
    pg7.click('#newb'); pg7.evaluate('RabED.step(1/30, 3)')
    for k in range(3): pg7.evaluate(INJECT, ['gleaner', -32.5 + k, 151.0])
    pg7.evaluate(INJECT, ['mote', -30.0, 150.0]); pg7.evaluate('RabED.step(1/30, 3)')
    pg7.click('#menub'); pg7.click('#clearmod'); check(pg7.is_enabled('#contb'), 'a game kept under a mod, the mod then switched off: Continue is still offered')
    pg7.click('#contb'); pg7.wait_for_timeout(200)
    toast = pg7.inner_text('#toast') if pg7.is_visible('#toast') else ''
    check('do not have 3 UFOs' in toast and 'left out' in toast, 'Continue says in a line what was left out: ' + toast)
    t0 = pg7.evaluate('RabED.state.t'); pg7.evaluate('RabED.setSpeed(3)'); thrown = []
    for k in range(20):
        try: pg7.evaluate('RabED.step(1/30, 3, true)')
        except Exception as e: thrown.append(str(e)[:120])
    left = pg7.evaluate("RabED.state.ufos.map(u => u.type)")
    check(not thrown and pg7.evaluate('RabED.state.t') > t0 + 20 and 'gleaner' not in left and 'mote' in left, 'and the globe runs on (the clock moved %.0f minutes; UFOs left: %s; thrown: %s)' % (pg7.evaluate('RabED.state.t') - t0, left, thrown[:1]))
    # even put back by hand, a thing of a type the rules lack cannot stop the globe
    pg7.evaluate("""() => { const S = RabED.state; S.ufos.push({uid: 9001, type: 'gleaner', detected: true, seen: true, lat: -31, lon: 151, path: [{lat: -31, lon: 151}, {lat: -31, lon: 152, stay: 9}], wp: 0, wait: 0, ends: 1e9, trail: []});
      S.crafts.push({uid: 9002, type: 'hawk', name: 'Hawk', status: 'out', target: 9001, lat: -32, lon: 151, hp: 10, fuel: 50, busy: 0, trail: []}); RabED.sel = {kind: 'craft', uid: 9002}; }""")
    thrown = []
    for k in range(10):
        try: pg7.evaluate('RabED.step(1/30, 3, true)')
        except Exception as e: thrown.append(str(e)[:120])
    check(not thrown, 'a UFO and a craft of types the rules lack, put on the globe by hand: every frame still runs (%s)' % thrown[:1])
    # the browser's storage refuses the game: the player is told, once
    pg7.evaluate("""() => { RabED.state.crafts = RabED.state.crafts.filter(c => c.uid !== 9002); const real = Storage.prototype.setItem; window.__realSet = real; Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); }; RabED.save(); }""")
    toast = pg7.inner_text('#toast') if pg7.is_visible('#toast') else ''
    check('could not be kept' in toast, 'when the game cannot be kept the player is told: ' + toast)
    pg7.evaluate("document.getElementById('toast').hidden = true; RabED.save()"); check(not pg7.is_visible('#toast'), 'told once, not every few seconds')
    pg7.evaluate("Storage.prototype.setItem = window.__realSet; RabED.save()")
    check(pg7.evaluate("!!JSON.parse(localStorage.getItem('rabblings.edefence.settings')).save"), 'and kept again once the storage takes it')
    # a mod nested as deep as its size allows: refused whole in plain words where the browser cannot read that deep, or
    # used whole where it can; never half of it, and never an error (node's tests/edefence.js makes the refusal happen)
    deep = os.path.join(tmp, 'deep.yaml'); open(deep, 'w').write('{"game":' + '{"a":' * 150000 + '1' + '}' * 150000 + ',"crafts":[{"id":"kestrel","hp":999}]}')
    pg7.click('#menub'); pg7.set_input_files('#modfiles', [deep]); pg7.wait_for_selector('#modbox', timeout=10000); pg7.wait_for_timeout(500)
    box = pg7.inner_text('#modbox'); hp = pg7.evaluate("RabED.rules.crafts[0].hp")
    refused = 'nested too deep to read' in box and hp == 60 and 'Changed' not in box; whole = 'Setting game changed' in box and 'hp 60 \u2192 999' in box and hp == 999
    check(refused or whole, 'a mod nested 150,000 deep is %s: %s' % ('refused in plain words, and the rules stay ours' if refused else 'read whole by this browser, not by halves', box.replace('\n', ' / ')[:200]))
    pg7.click('#newb'); pg7.evaluate('RabED.step(1/30, 3)'); check(pg7.evaluate('RabED.mode') == 'globe', 'and a new game starts either way')
    check(not errs7, 'no page errors: %s' % errs7[:5])

    # ---------- a phone ----------
    pg3, errs3 = page(390, 844, is_mobile=True, has_touch=True, device_scale_factor=2)
    pg3.click('#newb'); uid = pg3.evaluate(INJECT, ['mote', -32.2, 152.3]); pg3.evaluate('RabED.step(1/30, 40)')
    r = pg3.evaluate("(() => { const s = document.getElementById('side').getBoundingClientRect(); return [s.left, s.right, s.bottom, innerWidth, innerHeight]; })()")
    check(r[0] >= 0 and r[1] <= r[3] + 1 and r[2] <= r[4] + 1, 'on a phone the panel sits along the bottom, inside the screen: %s' % r)
    shot(pg3, '13-phone-globe')
    air(pg3, uid); pg3.evaluate('RabED.step(1/30, 10)')
    check(pg3.is_visible('#touch') and pg3.is_visible('#firebtn') and pg3.is_visible('#mslbtn'), 'in the air: the stick, Fire and Missile to touch')
    r = pg3.evaluate("""(() => { const h = document.getElementById('hud'), q = h.getBoundingClientRect(), f = document.getElementById('firebtn').getBoundingClientRect(), one = parseFloat(getComputedStyle(h).fontSize) * 1.2;
      return {left: q.left, right: q.right, top: q.top, width: innerWidth, rows: Math.round(q.height / one), written: h.textContent.split('\\n').length, longest: Math.max(...h.textContent.split('\\n').map(l => l.length)), fireBottom: f.bottom, wider: h.scrollWidth - h.clientWidth}; })()""")
    check(r['left'] >= 0 and r['right'] <= r['width'] and r['wider'] <= 0 and r['rows'] > r['written'] and r['top'] >= r['fireBottom'] - 1, 'the HUD\'s long lines wrap inside the phone\'s screen, below Fire: %s' % r)
    check(not errs3, 'no page errors on the phone: %s' % errs3[:5])
    b.close()
print('\n%d failed' % len(fails) if fails else '\nall passed')
sys.exit(1 if fails else 0)
