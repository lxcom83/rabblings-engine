"""Earth Defence in a real browser, with no game files: the menu, a UFO on radar, a craft scrambled and flying out, the
interception flown by script at day and at dusk (the UFO firing, a missile, the UFO going down, its wreck in the world),
the debrief, the crash site on the globe, the test mod opened and its changes listed, and a phone's layout.
Screenshots go to the folder given.

    python3 tests/edefence_page.py [folder for screenshots]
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

    # one of its bolts sent straight at us: it hits, less our armour, and the screen flashes
    r = pg.evaluate("""() => { const A = RabED.A, me = A.me, u = A.uo, w = RabED.rules.ufoWeapons.find(x => x.id === 'pulse'), hp = A.mine.hp;
      const from = me.pos.clone().add(new THREE.Vector3(0, 0, -300).applyQuaternion(me.quat)), dir = me.pos.clone().sub(from).normalize(); A.arms.bolt(from, dir, w, A.ue);
      RabED.step(1/30, 12, false); return [hp, A.mine.hp, A.stats.taken]; }""")
    check(r[1] == r[0] - 2 and r[2] >= 2, 'and its bolts hurt us: a pulse of 4 less our armour of 2 (%s)' % r)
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

    # ---------- a phone ----------
    pg3, errs3 = page(390, 844, is_mobile=True, has_touch=True, device_scale_factor=2)
    pg3.click('#newb'); uid = pg3.evaluate(INJECT, ['mote', -32.2, 152.3]); pg3.evaluate('RabED.step(1/30, 40)')
    r = pg3.evaluate("(() => { const s = document.getElementById('side').getBoundingClientRect(); return [s.left, s.right, s.bottom, innerWidth, innerHeight]; })()")
    check(r[0] >= 0 and r[1] <= r[3] + 1 and r[2] <= r[4] + 1, 'on a phone the panel sits along the bottom, inside the screen: %s' % r)
    shot(pg3, '13-phone-globe')
    air(pg3, uid); pg3.evaluate('RabED.step(1/30, 10)')
    check(pg3.is_visible('#touch') and pg3.is_visible('#firebtn') and pg3.is_visible('#mslbtn'), 'in the air: the stick, Fire and Missile to touch')
    shot(pg3, '14-phone-air')
    check(not errs3, 'no page errors on the phone: %s' % errs3[:5])
    b.close()
print('\n%d failed' % len(fails) if fails else '\nall passed')
sys.exit(1 if fails else 0)
