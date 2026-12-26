"""Rabblings Skies in a real browser, with no game files: the menu, a take-off and free flight over the airfield and a town,
landing, and the intercept flown and won by a script; a phone's buttons. Screenshots go to the folder given.

    python3 tests/skies_page.py [folder for screenshots]
The clock is stopped and the game stepped by hand (RabSkies.step), so it runs the same on a slow software renderer."""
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

PILOT = """([secs, phase]) => { const S = RabSkies, me = S.me, K = S.controls.keys, dt = 1/30; let t = 0, off = null;
  /* a test pilot on the keys: full throttle, the stick back as she reaches flying speed, then a steady climb */
  S.controls.throttle = 1;
  const R = new THREE.Vector3();
  while (t < secs) { t += dt; for (const k of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) K[k] = false;
    R.set(1, 0, 0).applyQuaternion(me.quat); if (R.y > .03) K.ArrowRight = true; else if (R.y < -.03) K.ArrowLeft = true;   /* wings level */
    if (me.speed > me.vstall * 1.3) { const climb = me.vel.y / me.speed; if (me.onGround || climb < .12) K.ArrowDown = true; else if (climb > .22) K.ArrowUp = true; }
    S.step(dt, 1, false); if (!me.onGround && off === null) off = t; if (me.crashed) break; }
  for (const k of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) K[k] = false;
  return {off, alt: me.pos.y - S.world.heightAt(me.pos.x, me.pos.z), crashed: me.crashed, speed: me.speed}; }"""
PUT = """([x, y, alt, hd, pitch, speed]) => { const S = RabSkies, me = S.me, T = THREE; me.onGround = false; me.pos.set(x, S.world.heightAt(x, -y) + alt, -y);
  me.quat.setFromEuler(new T.Euler(pitch || 0, -hd * Math.PI / 180, 0, 'YXZ')); me.speed = speed || 110; return 1; }"""

with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    def page(w=1280, h=720, **kw):
        ctx = b.new_context(viewport={'width': w, 'height': h}, **kw); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.on('requestfailed', lambda r: errs.append('failed: ' + r.url))
        pg.goto(base + 'skies/index.html'); pg.wait_for_function('RabSkies.missions.length >= 2', timeout=20000); return pg, errs
    def shot(pg, n):
        if shots: pg.screenshot(path=os.path.join(shots, n + '.png'))
    def start(pg, i):
        pg.select_option('#mission', str(i)); pg.click('#fly'); pg.wait_for_function("RabSkies.state().mode === 'fly'", timeout=60000)
        pg.evaluate('RabSkies.stop()'); pg.wait_for_timeout(1500)   # our ground pictures and sky arrive
    st = lambda pg: pg.evaluate('RabSkies.state()')

    pg, errs = page()
    names = pg.evaluate("[...document.querySelectorAll('#mission option')].map(o => o.textContent)")
    check(names == ['Free flight', 'Intercept'], 'the menu lists our two missions: %s' % names)
    check(pg.evaluate("[...document.querySelectorAll('#plane option')].map(o => o.textContent).join()") == 'Spitfire IX,Bf 109G', 'and our two planes')
    shot(pg, '0-menu')

    # ---------- free flight ----------
    start(pg, 0)
    check(pg.is_visible('#skbrief') and 'Ashby' in pg.inner_text('#skbrief'), 'the brief is up, in the mission\'s own words')
    s = st(pg); check(s['onGround'] and s['speed'] == 0, 'on the runway at Ashby, standing')
    pg.evaluate('RabSkies.step(1/30, 2)'); shot(pg, '1-runway')
    pg.click('#skbrief button'); check(not pg.is_visible('#skbrief'), 'Fly closes the brief')
    r = pg.evaluate(PILOT, [50, 0])
    check(r['off'] is not None and r['off'] < 30 and not r['crashed'], 'took off by the plane\'s own flight after %.1f s' % (r['off'] or 0))
    check(r['alt'] > 100, 'and climbed to %d m above the ground' % r['alt'])
    pg.click('#gearb'); pg.evaluate('RabSkies.step(1/30, 100, false)'); check('Gear up' in pg.inner_text('#hud'), 'the Gear button raises the wheels')
    for v in ('cockpit', 'chase'):
        pg.evaluate("v => RabSkies.view = v", v); pg.evaluate('RabSkies.step(1/30, 3)'); shot(pg, '2-climb-' + v)
    # over the airfield, coming in low from the west, and a town
    pg.evaluate(PUT, [6300, 7900, 230, 70, -.12, 90]); pg.evaluate('RabSkies.step(1/30, 25)'); shot(pg, '3-airfield')
    pg.evaluate(PUT, [17600, 23700, 260, 40, -.2, 100]); pg.evaluate('RabSkies.step(1/30, 25)'); shot(pg, '4-town')
    check(pg.evaluate("RabSkies.mission.judged.state.up") == 'done', 'flying over Millbrook is done')
    check('Ashby' in pg.inner_text('#hud'), 'then the HUD points the way home')
    # landed on the runway at Ashby, stopped: the flight ends
    pg.evaluate("""() => { const S = RabSkies, me = S.me, r = S.world.level.places.find(p => p.id === 'ashby').runways[0]; S.gear = 1; S.step(1/30, 100, false);
      me.pos.set(r.x, S.world.heightAt(r.x, -r.y) + me.model.gear, -r.y); me.quat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -r.heading * Math.PI / 180); me.speed = 0; me.vel.set(0, 0, 0); me.onGround = true; S.controls.throttle = 0; S.step(1/30, 120); }""")
    s = st(pg); check(s['over'] and not s['crashed'], 'landed and stopped at Ashby, the flight is over')
    check(pg.is_visible('#skdebrief'), 'the debrief is up'); shot(pg, '5-debrief-free')

    # ---------- the intercept ----------
    pg.click('#skdebrief button:has-text("Hangar")'); check(pg.is_visible('#menu'), 'Hangar goes back to the menu')
    start(pg, 1); pg.click('#skbrief button')
    n = pg.evaluate("RabSkies.fight.planes.filter(q => q.ai).length"); check(n == 2, 'two raiders in the air')
    check(pg.evaluate("RabSkies.fight.planes.filter(q => q.ai).every(q => q.model && q.model.userData.parts.prop)"), 'each with its own moving parts')
    pg.evaluate('RabSkies.step(1/30, 600, false)')   # twenty seconds: they come on
    near = pg.evaluate("Math.round(Math.min(...RabSkies.fight.planes.filter(q => q.ai).map(q => q.p.pos.distanceTo(RabSkies.me.pos))))")
    # the script flies the player in behind the nearest raider, firing, until both are down
    won = pg.evaluate("""() => { const S = RabSkies, me = S.me, T = THREE, K = S.controls.keys; let t = 0, pic = false; S.view = 'chase';
      while (t < 240 && !S.mission.done) { const foes = S.fight.planes.filter(q => q.ai && !q.dead); if (!foes.length) break; const f = foes[0];
        const back = new T.Vector3(0, .05, 1).applyQuaternion(f.p.quat).multiplyScalar(140), from = f.p.pos.clone().add(back);
        me.pos.copy(from); me.quat.setFromRotationMatrix(new T.Matrix4().lookAt(from, f.p.pos, new T.Vector3(0, 1, 0))); me.speed = f.p.speed; me.vel.copy(new T.Vector3(0, 0, -1).applyQuaternion(me.quat).multiplyScalar(me.speed));
        K.Space = true; S.step(1/30, 1, false); t += 1/30; if (!pic && f.hp < f.hp0 * .5) { pic = true; K.Space = true; S.step(1/30, 2, false);
          /* the picture from behind and to the right of the player, the raider ahead in view */
          S.camera.position.copy(me.pos).add(new T.Vector3(7, 3, 14).applyQuaternion(me.quat)); S.camera.lookAt(f.p.pos.clone().lerp(me.pos, .35)); S.renderer.render(S.scene, S.camera); return 'pic'; } }
      K.Space = false; return S.mission.done; }""")
    if won == 'pic':
        shot(pg, '6-dogfight')
        won = pg.evaluate("""() => { const S = RabSkies, me = S.me, T = THREE, K = S.controls.keys; let t = 0;
          while (t < 240 && !S.mission.done) { const foes = S.fight.planes.filter(q => q.ai && !q.dead); if (!foes.length) break; const f = foes[0];
            const back = new T.Vector3(0, .05, 1).applyQuaternion(f.p.quat).multiplyScalar(140), from = f.p.pos.clone().add(back);
            me.pos.copy(from); me.quat.setFromRotationMatrix(new T.Matrix4().lookAt(from, f.p.pos, new T.Vector3(0, 1, 0))); me.speed = f.p.speed; me.vel.copy(new T.Vector3(0, 0, -1).applyQuaternion(me.quat).multiplyScalar(me.speed));
            K.Space = true; S.step(1/30, 1, false); t += 1/30; }
          K.Space = false; S.step(1/30, 20, false); return S.mission.done; }""")
    check(won is True, 'both raiders shot down: the intercept is won (the nearest was %d m off after 20 s)' % near)
    pg.evaluate('RabSkies.step(1/30, 12)'); shot(pg, '7-burning')
    check('Both raiders are down' in pg.inner_text('#hud'), 'the HUD says so')
    pg.click('#skend'); check(pg.is_visible('#skdebrief') and 'Both raiders are down' in pg.inner_text('#skdebrief'), 'End: the debrief says it was won')
    shot(pg, '8-debrief-intercept')
    pg.click('#skdebrief button:has-text("Again")'); pg.wait_for_timeout(3000)
    check(pg.evaluate("RabSkies.state().mode") == 'fly' and pg.is_visible('#skbrief'), 'Again flies it again')
    for k in ('skyb', 'qualb', 'gearb', 'flapb', 'viewb', 'pauseb', 'hideb', 'skend', 'back'):
        check(bool(pg.get_attribute('#' + k, 'title')) and len(pg.inner_text('#' + k).split()) <= 2, 'the %s button is a word or two, with a hover title' % pg.inner_text('#' + k))
    pg.click('#skyb'); check(pg.inner_text('#skyb') == 'Overcast', 'the Sky button changes the weather')
    pg.click('#skbrief button'); pg.evaluate('RabSkies.step(1/30, 20)'); shot(pg, '9-overcast')
    check(not errs, 'no page errors: %s' % errs[:5])

    # ---------- a level from an address, flown as a free flight ----------
    pg3, errs3 = page()
    pg3.goto(base + 'skies/index.html?level=levels/vale.json'); pg3.wait_for_function('RabSkies.missions.length >= 3', timeout=20000)
    check(pg3.evaluate("RabSkies.missions[0].data.name") == 'Free flight' and pg3.evaluate("RabSkies.missions[0].own.id") == 'vale', 'a level given in the address is flown as a free flight')
    start(pg3, 0); check(pg3.evaluate("RabSkies.state().onGround"), 'from its first airfield\'s runway'); check(not errs3, 'no page errors: %s' % errs3[:5])

    # ---------- a phone ----------
    pg2, errs2 = page(800, 400, has_touch=True, is_mobile=True)
    start(pg2, 0); pg2.click('#skbrief button'); pg2.evaluate('RabSkies.step(1/30, 3)')
    check(pg2.is_visible('#firebtn') and pg2.is_visible('#stick') and pg2.is_visible('#thr'), 'a phone gets the stick, Fire and the throttle')
    shot(pg2, '10-phone'); check(not errs2, 'no page errors on the phone: %s' % errs2[:5])
    b.close()
print('skies page: ' + ('all passed' if not fails else '%d FAILED' % len(fails)))
sys.exit(1 if fails else 0)
