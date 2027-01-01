"""The shared realism (flight/realism.js) in a real browser, in every flight game: the Realism panel opened from each
game's start screen, the slider and single settings changed and kept, a flight flown with them (a held hard pull blacks
the view out, looking at the sun whites it out, the readout shows, limited rounds run down), and no page errors, on a
desktop's window and a phone's.
    python3 tests/realism_page.py [--shots DIR] [--aces <Aces Over Europe folder>] [--rb <Red Baron 3D folder>] [--only skies|edefence|aces|rb]
In the air, the Rabblings menu's Realism tab is used too (tests/realism_menu.py): its own slider, apart from the look's,
every setting changed alone and flown at once. Skies and Earth Defence need no game files. Aces Over Europe and Red Baron 3D are tried when given the player's own
folder (Red Baron's rooms have their own check, tests/rbrooms_page.py). Screenshots of the games' own art stay private."""
import functools, http.server, os, sys, threading, glob
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from realism_menu import menu_checks

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
arg = lambda k: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else None
shots, ACES, RB, ONLY = arg('--shots'), arg('--aces'), arg('--rb'), arg('--only')
want = lambda g: not ONLY or ONLY == g
if shots: os.makedirs(shots, exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
base = 'http://127.0.0.1:%d/' % srv.server_port
fails = []; n = [0]
def check(ok, what):
    n[0] += 1; print(('ok    ' if ok else 'FAIL  ') + what)
    if not ok: fails.append(what)

def panel_checks(pg, game, tag, tap):
    """open the panel from the start screen and use it"""
    tap(pg.locator('[data-realism=open]:visible').first); pg.wait_for_selector('[data-realism=panel]')
    rows = pg.evaluate("[...document.querySelectorAll('[data-realism=panel] .row')].map(r => r.dataset.setting)")
    check(len(rows) == 11, tag + ': the Realism panel opens from the start screen with all eleven settings ' + str(rows))
    words = pg.evaluate("[...document.querySelectorAll('[data-realism=panel] button')].map(b => [b.textContent, b.title])")
    check(all(len(w.split()) <= 2 and t for w, t in words), tag + ': every control a word or two with its hover text')
    small = pg.evaluate("[...document.querySelectorAll('[data-realism=panel] button')].filter(b => b.offsetParent).map(b => b.getBoundingClientRect()).filter(r => r.height < 30 || r.width < 40).length")
    check(small == 0, tag + ': every control big enough to tap (%d too small)' % small)
    sc = lambda: pg.inner_text('[data-realism=score]')
    tap(pg.locator('[data-realism=panel] [data-place="0"]')); low = sc()
    tap(pg.locator('[data-realism=panel] [data-place="4"]')); high = sc()
    check(low != high and pg.locator('[data-realism=panel] [data-place="4"].on').count() == 1, tag + ': Low and High set every setting at once (%s, %s)' % (low, high))
    for s, v in [('instruments', 'readout'), ('ammo', 'limited'), ('gforce', 'on'), ('glare', 'on')]:
        tap(pg.locator('[data-realism=panel] [data-setting=%s] [data-value="%s"]' % (s, v)))
    check(pg.locator('[data-realism=panel] .places button.on').count() == 0, tag + ': a setting changed alone makes the player\'s own mix')
    kept = pg.evaluate("JSON.parse(localStorage.getItem('rabblings.%s.settings')||'{}').realism" % game)
    check(kept and kept['instruments'] == 'readout' and kept['glare'] == 'on' and kept['gforce'] == 'on', tag + ': and it is kept for this game on this device ' + str(kept))
    if shots: pg.screenshot(path=os.path.join(shots, tag + '-panel.png'))
    tap(pg.locator('[data-realism=done]')); check(pg.locator('[data-realism=panel]').count() == 0, tag + ': Done closes it')

def fly_checks(pg, tag, F, step, look_sun):
    """F: the expression of the fight; step(secs): runs the game; look_sun(): turns the view to the sun"""
    rs = pg.evaluate(F + '.realism')
    check(rs and rs['instruments'] == 'readout' and rs['gforce'] == 'on', tag + ': the flight flies by the settings chosen')
    step(1); check(pg.evaluate("getComputedStyle(document.querySelector('.rab-readout')).display") == 'block' and 'mph' in pg.inner_text('.rab-readout'), tag + ': the plain readout shows: ' + pg.inner_text('.rab-readout').replace('\n', ' '))
    # the pilot under a load: set straight onto his body, as a held hard pull would, and drawn
    pg.evaluate(F + ".planes.find(q => !q.ai).crew.black = 1"); pg.evaluate(F + ".planes.find(q => !q.ai).crew.out = 1.2"); step(.05)
    dark = pg.evaluate("+document.querySelector('.rab-realism-view').children[1].style.opacity")
    check(dark > .9, tag + ': a blackout darkens the view (%.2f)' % dark)
    if shots: pg.screenshot(path=os.path.join(shots, tag + '-blackout.png'))
    step(5); dark2 = pg.evaluate("+document.querySelector('.rab-realism-view').children[1].style.opacity")
    check(dark2 < .2, tag + ': and the view comes back when the load is off (%.2f)' % dark2)
    look_sun(); step(.05)
    g = pg.evaluate("+document.querySelector('.rab-realism-view').children[0].style.opacity")
    check(g > .5, tag + ': looking at the sun whites the view out (%.2f)' % g)
    if shots: pg.screenshot(path=os.path.join(shots, tag + '-glare.png'))

with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for phone in (False, True):
        size = {'width': 780, 'height': 390} if phone else {'width': 1280, 'height': 720}
        def page(url, ready):
            ctx = b.new_context(viewport=size, has_touch=phone, is_mobile=phone); pg = ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: errs.append(m.text[:300]) if m.type == 'error' else None)
            pg.goto(base + url); pg.wait_for_function(ready, timeout=60000); return pg, errs
        tap = (lambda l: l.tap()) if phone else (lambda l: l.click())
        dev = 'phone' if phone else 'desktop'
        # ---------- Rabblings Skies ----------
        if want('skies'):
            pg, errs = page('skies/index.html', 'RabSkies.missions.length >= 2'); tag = 'skies-' + dev
            panel_checks(pg, 'skies', tag, tap)
            pg.select_option('#mission', '1'); tap(pg.locator('#fly')); pg.wait_for_function("RabSkies.state().mode === 'fly'", timeout=90000); pg.evaluate('RabSkies.stop()'); pg.wait_for_timeout(800)
            tap(pg.locator('#skbrief button').first)   # the brief's Fly
            stepS = lambda s: pg.evaluate('n => RabSkies.step(1/30, n)', max(1, int(s * 30)))
            def sunS():
                pg.evaluate("""() => { const S = RabSkies, me = S.me, sun = S.scene.children.find(c => c.isDirectionalLight), d = sun.position.clone().normalize();
                  me.quat.setFromUnitVectors(new THREE.Vector3(0, 0, -1), d); S.view = 'cockpit'; }""")
            pg.evaluate("RabSkies.controls.throttle = 1")
            fly_checks(pg, tag, 'RabSkies.fight', stepS, sunS)
            pg.keyboard.press('F10'); pg.wait_for_selector('.rab-menu:not([hidden])')
            menu_checks(pg, tag, tap, check, game='skies', real="RabFlyRealism.load('skies')", fight='RabSkies.fight.realism', shots=shots)
            tap(pg.locator('.rab-menu .rab-resume')); pg.evaluate("RabFlyRealism.save('skies', Object.assign(RabFlyRealism.load('skies'), {instruments: 'readout', ammo: 'limited', gforce: 'on', glare: 'on'})); RabSkies.fight.realism = RabFlyRealism.load('skies')")
            left0 = pg.evaluate("RabSkies.mine.ammo.left()"); pg.evaluate("RabSkies.controls.keys.Space = true"); stepS(3); pg.evaluate("RabSkies.controls.keys.Space = false")
            left1 = pg.evaluate("RabSkies.mine.ammo.left()")
            check(left1 < left0 and 'Rounds' in pg.inner_text('#hud'), tag + ': limited rounds run down as the guns fire (%d to %d) and the HUD counts them' % (left0, left1))
            check(not errs, tag + ': no page errors ' + str(errs[:3]))
            pg.context.close()
        # ---------- Earth Defence ----------
        if want('edefence'):
            pg, errs = page('edefence/index.html', 'window.RabED && RabED.ready'); pg.evaluate('RabED.stop()'); tag = 'edefence-' + dev
            panel_checks(pg, 'edefence', tag, tap)
            tap(pg.locator('#newb')); pg.evaluate('RabED.step(1/30, 20)')
            uid = pg.evaluate("""() => { const S = RabED.state, R = RabED.rules, m = R.missions.find(x => x.ufo === 'warden') || R.missions[0], u = RabEDSim.spawn(S, R, m);
              Object.assign(u, {type: 'warden', hp: R.ufos.find(x => x.id === 'warden').hp, lat: -31, lon: 151.4, detected: true, seen: true, path: [{lat: -31, lon: 151.4}, {lat: -31, lon: 151.45, stay: 900}], wp: 0, ends: S.t + 6000, state: 'flying', trail: []});
              return u.uid; }""")
            pg.evaluate("""async uid => { const S = RabED.state, c = S.crafts.find(x => x.type === 'kestrel' && x.status !== 'lost');
              Object.assign(c, {status: 'ready', lat: S.base.lat, lon: S.base.lon, target: null}); RabEDSim.launch(S, RabED.rules, c.uid, uid); c.status = 'engaged'; await RabED.startAir(c.uid, uid); }""", uid)
            pg.wait_for_function("RabED.mode === 'air'", timeout=90000); pg.wait_for_timeout(800)
            stepE = lambda s: pg.evaluate('n => RabED.step(1/30, n)', max(1, int(s * 30)))
            def sunE():
                pg.evaluate("""() => { const A = RabED.A, sun = RabED.air.scene.children.find(c => c.isDirectionalLight), d = sun.position.clone().normalize();
                  A.me.quat.setFromUnitVectors(new THREE.Vector3(0, 0, -1), d); A.view = 'cockpit'; RabED.air.camera.position.copy(A.me.pos); RabED.air.camera.quaternion.copy(A.me.quat); }""")
            fly_checks(pg, tag, 'RabED.A.fight', stepE, sunE)
            pg.keyboard.press('F10'); pg.wait_for_selector('.rab-menu:not([hidden])')
            menu_checks(pg, tag, tap, check, game='edefence', real="RabFlyRealism.load('edefence')", fight='RabED.A.fight.realism', shots=shots)
            tap(pg.locator('.rab-menu .rab-resume'))
            check(not errs, tag + ': no page errors ' + str(errs[:3]))
            pg.context.close()
        # ---------- Aces Over Europe (the player's own folder) ----------
        if ACES and want('aces'):
            pg, errs = page('aces/index.html', "document.querySelector('#loadbox input[type=file]')"); tag = 'aces-' + dev
            files = [os.path.join(ACES, f) for f in os.listdir(ACES) if f.upper() in ('SIM1.DYN', 'SIM2.DYN', 'COMMON1.DYN', 'SHELL1.DYN')]
            pg.locator('#loadbox input[type=file]:not([webkitdirectory])').first.set_input_files(files); pg.wait_for_timeout(1200)
            tap(pg.get_by_role('button', name='Open the hangar')); pg.wait_for_function("!document.getElementById('bar').hidden", timeout=90000)
            panel_checks(pg, 'acesovereurope', tag, tap)
            pg.evaluate("RabAcesPage.fly()"); pg.wait_for_function("RabAcesPage.fight && RabAcesPage.me", timeout=60000); pg.wait_for_timeout(1500)
            def stepA(s): pg.evaluate('s => { const F = RabAcesPage.fight; for (let t = 0; t < s; t += 1/60) F.step(1/60, false, {}); }', s); pg.wait_for_timeout(300)   # the fight stepped by hand, then drawn
            def sunA():
                pg.evaluate("""() => { const P = RabAcesPage, sun = P.scene.children.find(c => c.isDirectionalLight), d = sun.position.clone().normalize(); P.me.quat.setFromUnitVectors(new THREE.Vector3(0, 0, -1), d); P.paused = true; P.view = 'cockpit'; }""")
            fly_checks(pg, tag, 'RabAcesPage.fight', stepA, sunA)
            pg.keyboard.press('F10'); pg.wait_for_selector('.rab-menu:not([hidden])')
            menu_checks(pg, tag, tap, check, game='acesovereurope', real="RabFlyRealism.load('acesovereurope')", look="RabAcesLook.how.set", fight='RabAcesPage.fight.realism', shots=shots)
            tap(pg.locator('.rab-menu .rab-resume'))
            check(not errs, tag + ': no page errors ' + str(errs[:3]))
            pg.context.close()
        # ---------- Red Baron 3D: the flight with the realism the rooms set (the player's own folder) ----------
        if RB and want('rb'):
            D = RB.rstrip('/') + '/Data'; tag = 'rb-' + dev
            pg, errs = page('redbaron/index.html', "document.querySelector('#loadbox input[type=file]')")
            pg.add_init_script("try{localStorage.setItem('rb3d.films','off');localStorage.setItem('rb3d.music','off');localStorage.setItem('rb3d.sound','off');}catch(e){}")
            pg.evaluate("try{localStorage.setItem('rb3d.films','off');localStorage.setItem('rb3d.music','off');localStorage.setItem('rb3d.sound','off');}catch(e){}")
            files = [D + '/' + f for f in ['rb.vol', 'Acspecs.dat', 'FMPARAMS.DAT', 'FMPARAM3.DAT', 'ACSPECS3.DAT', 'rbshell.vol', 'OBJDAT.DAT', 'squadron.dat', 'Pilots.dat'] + ['BARON%d.TED' % i for i in range(5)] if os.path.exists(D + '/' + f)]
            if os.path.exists(D + '/3dpatch/3dpatch.vol'): files.append(D + '/3dpatch/3dpatch.vol')
            pg.locator('#loadbox input[type=file]:not([webkitdirectory])').first.set_input_files(files); pg.wait_for_timeout(800)
            tap(pg.locator('#loadbox button:has-text("Open the hangar")')); pg.wait_for_function("window.rb && rb.realism && document.querySelector('#plane option')", timeout=180000)
            pg.evaluate("rb.realism.set(Object.assign({}, rb.realism.get(), {instruments: 'readout', gforce: 'on', glare: 'on', model: 'intermediate'}))")
            check(pg.evaluate("document.getElementById('feel').value") == 'mid', tag + ': the hangar\'s Flying follows the realism (Intermediate is Mid)')
            pg.evaluate("rb.single({kind: 'dog', foes: 1})"); pg.wait_for_function("rb.fight && rb.fight.realism", timeout=120000); pg.wait_for_timeout(1500)
            check(pg.evaluate("rb.fight.realism.torque") == 'off', tag + ': Torque goes with the Authentic flight only, as the game has it')
            def stepR(s): pg.evaluate('s => rb.stepFor(s)', s); pg.wait_for_timeout(300)   # the game flown on in fixed steps, then drawn
            def sunR():
                pg.evaluate("""() => { rb.paused = true; rb.view = 'cockpit'; const me = rb.me, sun = rb.scene.children.find(c => c.isDirectionalLight), d = sun.position.clone().normalize(); me.quat.setFromUnitVectors(new THREE.Vector3(0, 0, -1), d); }"""); pg.wait_for_timeout(400)
            fly_checks(pg, tag, 'rb.fight', stepR, sunR)
            check(not errs, tag + ': no page errors ' + str(errs[:3]))
            pg.context.close()
    b.close()
print(('FAILED: %d of %d' % (len(fails), n[0])) if fails else 'realism page: all %d passed' % n[0])
sys.exit(1 if fails else 0)
