"""Rabblings Skies in a real browser, with no game files: the menu, a take-off and free flight over the airfield and a town,
landing, and the intercept flown and won by a script; a phone's buttons. Screenshots go to the folder given.

    python3 tests/skies_page.py [folder for screenshots]
The clock is stopped and the game stepped by hand (RabSkies.step), so it runs the same on a slow software renderer."""
import functools, http.server, os, sys, tempfile, threading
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
    planes = lambda: pg.evaluate("[...document.querySelectorAll('#plane option')].map(o => o.textContent).join()")
    check(planes() == 'Spitfire IX,P-51D,Bf 109G,Fw 190A-8,Lancaster', 'and the four fighters of 1943-44, and the Lancaster: %s' % planes())
    check(pg.is_visible('#era-ww1') and pg.is_visible('#era-ww2') and pg.inner_text('#era-ww1') == 'WW1' and pg.inner_text('#era-ww2') == 'WW2'
          and all(len(pg.get_attribute('#era-' + e, 'title')) > 20 for e in ('ww1', 'ww2')), 'free flight offers the era: two short buttons, WW1 and WW2, each with its hover text')
    pg.click('#era-ww1'); check(planes() == 'Camel,SPAD XIII,Fokker Dr.I,Fokker D.VII,S.E.5a,Bristol F.2b,R.E.8,Albatros D.Va,DFW C.V' and 'Camel' in pg.inner_text('#about'), 'WW1 lists the planes of June 1918 (the D.III had gone): %s' % planes())
    pg.click('#era-ww2'); check(planes().startswith('Spitfire IX') and 'Spitfire' in pg.inner_text('#about'), 'and WW2 brings the later ones back')
    shot(pg, '0-menu')
    # the markings code is in the repository but not on this page: no script of it, no row for it, and the page is whole without it
    mk = pg.evaluate("({code: typeof window.RabFlyMarkings, row: !!document.getElementById('markrow'), buttons: document.querySelectorAll('[id^=mark-]').length, scripts: [...document.scripts].filter(s => /markings/.test(s.src)).length, value: RabSkies.markings})")
    check(mk == {'code': 'undefined', 'row': False, 'buttons': 0, 'scripts': 0, 'value': 'plain'}, 'the markings code is not loaded and has no row on the menu: %s' % mk)
    pg.evaluate("RabSkies.markings = 'historical'"); check(pg.evaluate('RabSkies.markings') == 'plain', 'and asking for it by script changes nothing')
    # the heavy bomber: for the free flight only, and its start in the air told as one
    pg.select_option('#plane', 'lancaster-b1'); about = pg.inner_text('#about')
    check('in the air over Ashby Field' in about and 'Take off' not in about and 'Lancaster' in about, 'the Lancaster chosen for the free flight: the menu says it starts in the air over the field (%s)' % about)
    pg.select_option('#mission', '1'); check(planes() == 'Spitfire IX,P-51D,Bf 109G,Fw 190A-8' and pg.input_value('#plane') == 'spitfire-ix', 'the Intercept, a fighter\'s job, does not offer the Lancaster: %s' % planes())
    pg.select_option('#mission', '0'); check('Lancaster' in planes(), 'the free flight still does'); pg.select_option('#plane', 'spitfire-ix')
    check('Take off from Ashby Field' in pg.inner_text('#about'), 'and a fighter is still told to take off from Ashby')
    # Enter is the Fly button: while Fly is disabled it starts nothing
    pg.evaluate("document.getElementById('fly').disabled = true; document.activeElement && document.activeElement.blur()"); pg.keyboard.press('Enter'); pg.wait_for_timeout(700)
    check(st(pg)['mode'] == 'menu' and pg.is_visible('#menu'), 'Enter does nothing while Fly is disabled')
    pg.evaluate("document.getElementById('fly').disabled = false")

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
    # damage by part: the raiders were hit part by part; a hit on the player's own plane is told in a short line, and the Damage panel lists it
    check(pg.evaluate("RabSkies.fight.planes.filter(q => q.ai).every(q => q.dmg && q.dmg.share > 0)"), 'the raiders were hit part by part (each has its damage)')
    pg.evaluate("RabSkies.fight.hit(RabSkies.mine, null, 999, 'tank'); RabSkies.step(1/30, 1)")
    check(pg.inner_text('#hitline') == 'Fuel leak' and 'leaking' in pg.inner_text('#hud'), 'the player\'s tank shot through: "Fuel leak" on the screen, and the HUD shows the fuel leaking')
    check(not pg.is_visible('#dmgpanel') and pg.inner_text('#dmgb') == 'Damage', 'the damage panel is closed until asked for')
    pg.click('#dmgb'); pg.evaluate('RabSkies.step(1/30, 1)')
    check(pg.is_visible('#dmgpanel') and 'Fuel tank' in pg.inner_text('#dmgpanel') and 'leaking' in pg.inner_text('#dmgpanel'), 'Damage opens it: %s' % pg.inner_text('#dmgpanel').replace('\n', ' | '))
    shot(pg, '7b-damage-panel')
    pg.keyboard.press('KeyX'); pg.evaluate('RabSkies.step(1/30, 1)'); check(not pg.is_visible('#dmgpanel'), 'and X closes it')
    pg.evaluate('RabSkies.step(1/30, 100)'); check(pg.inner_text('#hitline') == '' , 'the hit line goes after a few seconds')
    pg.click('#skend'); check(pg.is_visible('#skdebrief') and 'Both raiders are down' in pg.inner_text('#skdebrief'), 'End: the debrief says it was won')
    shot(pg, '8-debrief-intercept')
    pg.click('#skdebrief button:has-text("Again")'); pg.wait_for_timeout(3000)
    check(pg.evaluate("RabSkies.state().mode") == 'fly' and pg.is_visible('#skbrief'), 'Again flies it again')
    check(set(pg.evaluate("RabSkies.fight.planes.filter(q => q.ai).map(q => q.name)")) == {'Bf 109G', 'Fw 190A-8'}, 'the raiders were the other side of the same years: a 109 and a 190')
    for k in ('gearb', 'flapb', 'viewb', 'pauseb', 'hideb', 'dmgb', 'skend', 'back'):
        check(bool(pg.get_attribute('#' + k, 'title')) and len(pg.inner_text('#' + k).split()) <= 2, 'the %s button is a word or two, with a hover title' % pg.inner_text('#' + k))
    check(not pg.is_visible('#skyb') and not pg.is_visible('#qualb'), 'the weather and quality are not in the bar: they are in the Rabblings menu')
    pg.keyboard.press('F10'); pg.locator('.rab-mrow', has_text='Weather').locator('.rab-seg button', has_text='Overcast').click(); pg.click('.rab-apply'); pg.click('.rab-resume')
    check(pg.text_content('#skyb') == 'Overcast', 'the Rabblings menu\'s Weather changes the weather')
    pg.click('#skbrief button'); pg.evaluate('RabSkies.step(1/30, 20)'); shot(pg, '9-overcast')
    check(not errs, 'no page errors: %s' % errs[:5])

    # ---------- a level from an address, flown as a free flight ----------
    pg3, errs3 = page()
    pg3.goto(base + 'skies/index.html?level=levels/vale.json'); pg3.wait_for_function('RabSkies.missions.length >= 3', timeout=20000)
    check(pg3.evaluate("RabSkies.missions[0].data.name") == 'Free flight' and pg3.evaluate("RabSkies.missions[0].own.id") == 'vale', 'a level given in the address is flown as a free flight')
    start(pg3, 0); check(pg3.evaluate("RabSkies.state().onGround"), 'from its first airfield\'s runway'); check(not errs3, 'no page errors: %s' % errs3[:5])

    # ---------- 1917-18: each plane of both eras off the grass or the runway, and a picture of it over the Vale ----------
    pg4, errs4 = page()
    PIC = """([x, y, alt, hd, v]) => { const S = RabSkies, me = S.me, T = THREE; me.onGround = false; me.pos.set(x, S.world.heightAt(x, -y) + alt, -y);
      me.quat.setFromEuler(new T.Euler(.03, -hd * Math.PI / 180, -.22, 'YXZ')); me.speed = v; S.controls.throttle = .9; S.view = 'chase'; if (!me.info.fixedGear) S.gear = 0; S.step(1/30, 45, false); me.gearShown = S.mine.model.userData.g = me.info.fixedGear ? 1 : 0; S.step(1/30, 2, false);
      /* the chase view, from a little to one side so the plane's shape shows */
      const q = me.quat; S.camera.position.copy(me.pos).add(new T.Vector3(8.5, 3.2, 11).applyQuaternion(q)); S.camera.up.set(0, 1, 0); S.camera.lookAt(me.pos.clone().add(new T.Vector3(0, .3, -2).applyQuaternion(q)));
      S.renderer.render(S.scene, S.camera); return {speed: me.speed, crashed: me.crashed, name: S.mine.name}; }"""
    for era, ids in (('ww1', ['sopwith-camel', 'spad-xiii', 'fokker-dr1', 'fokker-d7']), ('ww2', ['p51d', 'fw190a8'])):
        for pid in ids:
            pg4.click('#menu'); pg4.select_option('#mission', '0'); pg4.click('#era-' + era); pg4.select_option('#plane', pid)
            pg4.evaluate('RabSkies.fly()'); pg4.wait_for_function("RabSkies.state().mode === 'fly' && RabSkies.me && RabSkies.me.type === '%s'" % pid, timeout=90000)
            pg4.evaluate('RabSkies.stop()'); pg4.wait_for_timeout(1200); pg4.click('#skbrief button')
            w = pg4.evaluate("({era: RabSkies.world.era, kinds: [...new Set(RabSkies.world.targets.map(t => t.kind))], runways: RabSkies.world.group.children.filter(c => c.children && c.children.some(m => m.material && m.material.fog === true && m.geometry && m.geometry.type === 'PlaneGeometry')).length, gear: !document.getElementById('gearb').hidden, flaps: !document.getElementById('flapb').hidden, surface: RabSkies.world.surfaceAt(RabSkies.me.pos.x, RabSkies.me.pos.z)})")
            if era == 'ww1':
                check(w['era'] == 'ww1' and 'hangar-steel' not in w['kinds'] and 'nissen' not in w['kinds'] and 'control-tower' not in w['kinds'] and 'hangar-canvas' in w['kinds'] and 'hangar-wood' in w['kinds'] and w['surface'] == 1.6,
                      '%s: the Vale of 1917-18, a grass field with canvas and wooden hangars only' % pid)
                check(not w['gear'] and not w['flaps'], '%s: no Gear or Flaps button for a plane with neither' % pid)
            else:
                check(w['era'] == 'ww2' and 'hangar-steel' in w['kinds'] and w['surface'] == 1 and w['gear'] and w['flaps'], '%s: the Vale of 1943-44, on the concrete, with its Gear and Flaps buttons' % pid)
            if pid in ('sopwith-camel', 'p51d'):
                pg4.evaluate('RabSkies.step(1/30, 2)'); shot(pg4, 'field-' + era)
            r = pg4.evaluate(PILOT, [45, 0])
            check(r['off'] is not None and r['off'] < 35 and not r['crashed'] and r['alt'] > 40, '%s took off by its own flight after %.1f s and climbed to %d m' % (pid, r['off'] or 0, r['alt']))
            v = pg4.evaluate("RabSkies.me.vmax * .8")
            r = pg4.evaluate(PIC, [17200, 23300, 240, 40, v]); check(not r['crashed'], 'the %s over Millbrook in the chase view' % r['name']); shot(pg4, 'plane-' + pid)
            pg4.evaluate("RabSkies.menu()")
    # the heavy bomber: its four propellers, twin rudders and three turrets found and moved, its two gunners in the fight
    pg4.click('#menu'); pg4.select_option('#mission', '0'); pg4.click('#era-ww2'); pg4.select_option('#plane', 'lancaster-b1')
    pg4.evaluate('RabSkies.fly()'); pg4.wait_for_function("RabSkies.state().mode === 'fly' && RabSkies.me && RabSkies.me.type === 'lancaster-b1'", timeout=90000)
    pg4.evaluate('RabSkies.stop()'); pg4.wait_for_timeout(1200)
    brief = pg4.inner_text('#skbrief'); s0 = pg4.evaluate("(() => { const S = RabSkies, me = S.me; S.step(1/30, 1, false); return {onGround: me.onGround, alt: me.pos.y - S.world.heightAt(me.pos.x, me.pos.z), gearShown: me.gearShown, gearOn: document.getElementById('gearb').classList.contains('on'), hud: document.getElementById('hud').textContent}; })()")
    check('in the air over Ashby Field' in brief and 'wheels up' in brief and 'take off' not in brief.lower() and 'on the field' not in brief, 'the Lancaster\'s brief says it starts in the air over the field, with nothing of taking off: %s' % brief.replace('\n', ' / ')[:170])
    check(not s0['onGround'] and s0['alt'] > 400 and s0['gearShown'] < .05 and not s0['gearOn'] and 'Gear up' in s0['hud'], 'and it does: %d m up, its wheels up from the start' % s0['alt'])
    pg4.click('#skbrief button')
    w = pg4.evaluate("""(() => { const S = RabSkies, U = S.mine.model.userData, P = U.parts; return {props: ['prop', 'prop2', 'prop3', 'prop4'].filter(k => P[k]).length, discs: [P.disc, P.prop2 && P.prop2.disc, P.prop3 && P.prop3.disc, P.prop4 && P.prop4.disc].filter(Boolean).length,
      rudders: ['rudder', 'rudder2'].filter(k => P[k]).length, turrets: Object.keys(U.turrets).sort().join(), aft: Object.keys(U.turrets).filter(k => U.turrets[k].aft).sort().join(),
      gunners: (S.mine.turrets || []).map(t => t.name).join(), radius: S.mine.radius, span: U.radius * 2, gear: U.gear}; })()""")
    check(w['props'] == 4 and w['discs'] == 4 and w['rudders'] == 2 and w['turrets'] == 'dorsal,nose,tail' and w['aft'] == 'dorsal,tail', 'the Lancaster: four propellers each with its blur, two rudders, three turrets (%s), two of them facing astern' % w['turrets'])
    check(w['gunners'] == 'tail,dorsal' and w['radius'] == 9 and 30 < w['span'] < 32 and 3 < w['gear'] < 3.6, 'its tail and mid-upper gunners are in the fight; it spans %.1f m and stands %.1f m on its wheels' % (w['span'], w['gear']))
    v = pg4.evaluate("RabSkies.me.vmax * .8")
    r = pg4.evaluate(PIC.replace('new T.Vector3(8.5, 3.2, 11)', 'new T.Vector3(26, 9, 30)'), [17200, 23300, 400, 40, v])
    t = pg4.evaluate("""(() => { const S = RabSkies, g = S.mine.model, U = g.userData, P = U.parts;
      for (let i = 0; i < 30; i++) RabFlyModel.pose(g, {dt: .1, throttle: .9, gear: 0, turrets: {tail: [.5, .3, 1], dorsal: [-1, .6, .2]}});   /* each gunner's aim, in the plane's own frame */
      const dir = n => { const o = new THREE.Vector3().setFromMatrixPosition(P['turret_' + n].node.matrixWorld), c = new THREE.Box3().setFromObject(P['turret_' + n + '_guns'].node).getCenter(new THREE.Vector3());
        return c.sub(o).applyQuaternion(g.quaternion.clone().invert()).normalize().toArray(); };
      g.updateMatrixWorld(true); S.renderer.render(S.scene, S.camera);
      return {tail: dir('tail'), top: dir('dorsal'), nose: dir('nose'), disc: P.prop3.disc.visible, g: U.g}; })()""")
    check(not r['crashed'] and t['disc'] and abs(t['g']) < .01, 'the %s over Millbrook, wheels up, its propellers turning' % r['name'])
    check(t['tail'][2] > .5 and t['tail'][0] > .2 and t['top'][0] < -.5 and t['top'][1] > .15 and t['nose'][2] < -.8,
          'its tail turret swung astern and to the right, its mid-upper out to the left and up, the nose turret at rest ahead: %s' % [[round(x, 2) for x in t[k]] for k in ('tail', 'top', 'nose')]); shot(pg4, 'plane-lancaster-b1')
    pg4.evaluate("RabSkies.menu()")
    # the intercept in 1917-18, the player in the German D.VII: a Camel and a SPAD come
    pg4.select_option('#mission', '1'); pg4.click('#era-ww1'); pg4.select_option('#plane', 'fokker-d7'); pg4.evaluate('RabSkies.fly()')
    pg4.wait_for_function("RabSkies.state().mode === 'fly' && RabSkies.fight && RabSkies.fight.planes.length === 3", timeout=90000); pg4.evaluate('RabSkies.stop()'); pg4.click('#skbrief button')
    foes = pg4.evaluate("RabSkies.fight.planes.filter(q => q.ai).map(q => q.name)")
    check(set(foes) == {'Camel', 'SPAD XIII'} and pg4.evaluate("RabSkies.mine.name") == 'Fokker D.VII', 'the intercept of 1917-18 in a D.VII meets the other side: %s' % foes)
    pg4.evaluate('RabSkies.step(1/30, 300, false)')
    check(pg4.evaluate("RabSkies.fight.planes.every(q => !q.p.crashed && q.p.speed < q.p.vmax * 1.5 && q.p.speed > q.p.vstall)"), 'and all three fly at their own speeds')
    check(not errs4, 'no page errors: %s' % errs4[:5])

    # ---------- a level written as YAML, opened from a file ----------
    tmp = tempfile.mkdtemp(); n = 40
    heights = ', '.join(str(round(20 + 15 * ((i % (n + 1)) / n) + 10 * ((i // (n + 1)) / n), 1)) for i in range((n + 1) * (n + 1)))
    open(os.path.join(tmp, 'meadow.yaml'), 'w').write('\n'.join(['# a level written by hand', 'format: "rabblings-level/1"', 'id: "meadow"', 'name: "The Meadow"', 'era: "ww1"', 'land:', '  size: [%d, %d]' % (n, n), '  cell: 200', '  water: 0',
        '  heights:', '    encoding: "list"', '    data: [' + heights + ']', '  types:', '    encoding: "rle"', '    data: "%dg"' % (n * n), '']))
    open(os.path.join(tmp, 'huge.json'), 'w').write('{"format": "rabblings-level/1", "id": "huge", "land": {"size": [40000, 40000], "cell": 100}}')
    pg5, errs5 = page(900, 520)
    pg5.set_input_files('#file', os.path.join(tmp, 'huge.json')); pg5.wait_for_function("document.getElementById('msg').textContent.length > 0", timeout=10000)
    check('the most a level may have is 1024 a side' in pg5.inner_text('#msg') and pg5.evaluate('RabSkies.missions.length') == 2, 'a level file that claims 40,000 cells a side is refused in plain words: ' + pg5.inner_text('#msg'))
    errs5.clear()   # (the refusal is also written to the console, for whoever made the file)
    pg5.set_input_files('#file', os.path.join(tmp, 'meadow.yaml')); pg5.wait_for_function('RabSkies.missions.length === 3', timeout=10000)
    check(pg5.inner_text('#msg') == 'Opened.' and 'The Meadow' in pg5.inner_text('#about'), 'a YAML level is opened as a free flight: ' + pg5.inner_text('#about'))
    pg5.click('#fly'); pg5.wait_for_function("RabSkies.state().mode === 'fly'", timeout=60000); pg5.evaluate('RabSkies.stop()'); pg5.wait_for_timeout(800); pg5.click('#skbrief button'); pg5.evaluate('RabSkies.step(1/30, 30)')
    s = st(pg5); check(not s['crashed'] and s['onGround'] is False and pg5.evaluate('RabSkies.world.level.id') == 'meadow', 'and flown, in the air over it')
    check(not errs5, 'no page errors: %s' % errs5[:5])

    # ---------- the world built again and again: nothing piles up on the graphics card ----------
    # renderer.info counts the shapes and pictures the card holds. The free flight is flown a dozen times, the era switched
    # each time (so the world is rebuilt each time); then the Intercept, with its three planes, four times.
    pg6, errs6 = page(800, 450)
    MEM = "(() => { const i = RabSkies.renderer.info; let n = 0; RabSkies.scene.traverse(() => n++); return {geo: i.memory.geometries, tex: i.memory.textures, objects: n}; })()"
    def flown(pg):
        pg.click('#fly'); pg.wait_for_function("RabSkies.state().mode === 'fly'", timeout=90000); pg.evaluate('RabSkies.stop()'); pg.wait_for_timeout(800)
        pg.evaluate("(() => { const b = document.querySelector('#skbrief button'); if (b) b.click(); RabSkies.step(1/30, 20, true); })()")
        m = pg.evaluate(MEM); pg.evaluate('RabSkies.menu()'); return m
    pg6.select_option('#mission', '0'); mem = []
    for k in range(12):
        pg6.click('#era-ww1' if k % 2 == 0 else '#era-ww2'); mem.append(flown(pg6))
    geo = [m['geo'] for m in mem]; tex = [m['tex'] for m in mem]
    # each era against its own flight before (two back), once each era has been flown twice and everything it loads once is loaded
    check(all(geo[k] <= geo[k - 2] and tex[k] <= tex[k - 2] for k in range(4, 12)) and len(set(geo[4::2])) == 1 and len(set(geo[5::2])) == 1 and len(set(tex[4::2])) == 1 and len(set(tex[5::2])) == 1,   # WW1 draws the front's pictures too
          'the free flight flown twelve times, WW1 and WW2 by turns: the shapes and pictures held do not grow (shapes %s, pictures %s)' % (geo, tex))
    pg6.click('#era-ww2'); pg6.select_option('#mission', '1'); mem = [flown(pg6) for k in range(4)]
    check(len(set(m['geo'] for m in mem[1:])) == 1 and len(set(m['tex'] for m in mem[1:])) == 1 and len(set(m['objects'] for m in mem[1:])) == 1,
          'the Intercept flown four times: its planes\' models are given back each time (shapes %s, pictures %s)' % ([m['geo'] for m in mem], [m['tex'] for m in mem]))
    check(not errs6, 'no page errors: %s' % errs6[:5])

    # ---------- a phone held upright: the HUD's lines wrap inside the screen ----------
    pg3, errs3 = page(360, 640, has_touch=True, is_mobile=True)
    start(pg3, 0); pg3.click('#skbrief button'); pg3.evaluate('RabSkies.step(1/30, 3)')
    r = pg3.evaluate("""(() => { const h = document.getElementById('hud'), q = h.getBoundingClientRect(), f = document.getElementById('firebtn').getBoundingClientRect(), t = document.getElementById('thr').getBoundingClientRect(), one = parseFloat(getComputedStyle(h).fontSize) * 1.15;
      return {left: q.left, right: q.right, top: q.top, width: innerWidth, rows: Math.round(q.height / one), written: h.textContent.split('\\n').length, fireBottom: f.bottom, thrBottom: t.bottom, wider: h.scrollWidth - h.clientWidth}; })()""")
    check(r['left'] >= 0 and r['right'] <= r['width'] and r['wider'] <= 0 and r['rows'] > r['written'], 'on a phone held upright the HUD\'s long lines wrap inside the screen: %s' % r)
    check(r['top'] >= r['fireBottom'] - 1 and r['top'] >= r['thrBottom'] - 1 and pg3.is_visible('#firebtn'), 'and Fire and the throttle sit above them')
    shot(pg3, '11-phone-upright'); check(not errs3, 'no page errors on the upright phone: %s' % errs3[:5])

    # ---------- a phone ----------
    pg2, errs2 = page(800, 400, has_touch=True, is_mobile=True)
    start(pg2, 0); pg2.click('#skbrief button'); pg2.evaluate('RabSkies.step(1/30, 3)')
    check(pg2.is_visible('#firebtn') and pg2.is_visible('#stick') and pg2.is_visible('#thr'), 'a phone gets the stick, Fire and the throttle')
    pg2.tap('#dmgb'); pg2.evaluate('RabSkies.step(1/30, 1)'); check(pg2.is_visible('#dmgpanel') and 'Sound' in pg2.inner_text('#dmgpanel'), 'the Damage button is tapped open on a phone: a sound plane says so')
    pg2.tap('#dmgpanel'); pg2.evaluate('RabSkies.step(1/30, 1)'); check(not pg2.is_visible('#dmgpanel'), 'and a tap on the panel closes it')
    shot(pg2, '10-phone'); check(not errs2, 'no page errors on the phone: %s' % errs2[:5])
    b.close()
print('skies page: ' + ('all passed' if not fails else '%d FAILED' % len(fails)))
sys.exit(1 if fails else 0)
