"""Rabblings Skies, the Great War by the month, in a real browser: the Date and Side rows in the WW1 era, the plane list
by date and side, Generate, a 1915 lone patrol (briefed, not flown: we have no Eindecker model yet), a 1918 offensive
patrol with a squadron in formation, a balloon burned, the briefing's maps of the front, and a phone's menu.

    python3 tests/skies_campaign_page.py [folder for screenshots]
The clock is stopped and the game stepped by hand (RabSkies.step), as tests/skies_page.py does."""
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

with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    def page(w=1280, h=800, **kw):
        ctx = b.new_context(viewport={'width': w, 'height': h}, **kw); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.on('requestfailed', lambda r: errs.append('failed: ' + r.url))
        pg.goto(base + 'skies/index.html'); pg.wait_for_function('RabSkies.missions.length >= 2 && RabSkiesCampaign.ready', timeout=20000); return pg, errs
    def shot(pg, n):
        if shots: pg.screenshot(path=os.path.join(shots, n + '.png'))
    planes = lambda pg: pg.evaluate("[...document.querySelectorAll('#plane option')].map(o => o.textContent).join()")
    def setdate(pg, d):
        pg.select_option('#campyear', d[:4]); pg.select_option('#campmonth', d[5:])
    def generate(pg, seed, **over):
        return pg.evaluate("([s, o]) => RabSkiesCampaign.generate(Object.assign({seed: s}, o))", [seed, over])
    def fly(pg):
        pg.click('#fly'); pg.wait_for_function("RabSkies.state().mode === 'fly'", timeout=120000); pg.evaluate('RabSkies.stop()'); pg.wait_for_timeout(1500)

    pg, errs = page()
    check(not pg.is_visible('#camprow'), 'in the WW2 era there is no campaign date')
    pg.click('#era-ww1')
    check(pg.is_visible('#camprow') and pg.is_visible('#camprow2') and pg.is_visible('#gen'), 'WW1: the Date row, the Side row and Generate')
    for k in ('campmonth', 'campyear', 'campside', 'camptask', 'gen'):
        check(len(pg.get_attribute('#' + k, 'title') or '') > 20, '%s has its hover help' % k)
    check(len(pg.inner_text('#gen').split()) <= 2 and pg.inner_text('#camprow label') == 'Date', 'labels a word or two: %s, %s' % (pg.inner_text('#camprow label'), pg.inner_text('#gen')))
    check(planes(pg) == 'Camel,SPAD XIII,Fokker Dr.I,Fokker D.VII', 'June 1918, any side: all four of our 1918 planes: %s' % planes(pg))
    pg.select_option('#campside', 'GB'); check(planes(pg) == 'Camel', 'Britain in June 1918: the Camel (%s)' % planes(pg))
    pg.select_option('#campside', 'FR'); check(planes(pg) == 'SPAD XIII', 'France: the SPAD XIII')
    pg.select_option('#campside', 'DE'); check(planes(pg) == 'Fokker Dr.I,Fokker D.VII', 'Germany: the Dr.I and the D.VII')
    setdate(pg, '1918-09'); check(planes(pg) == 'Fokker D.VII', 'Germany, September 1918: the D.VII alone, the triplane gone')
    setdate(pg, '1917-09'); pg.select_option('#campside', ''); check(planes(pg) == 'Camel,SPAD XIII,Fokker Dr.I', 'September 1917: the Camel, the SPAD XIII and the new triplane: %s' % planes(pg))
    shot(pg, '1-date-picker')
    setdate(pg, '1915-08'); check(planes(pg) == '' and pg.is_disabled('#fly'), 'August 1915: none of our planes flew yet, and free flight waits for a later date')

    # ---------- a 1915 lone patrol: briefed, from the roster, not flown ----------
    pg.select_option('#campside', 'DE'); pg.select_option('#camptask', 'patrol')
    i = generate(pg, 1915, kind='patrol')
    d = pg.evaluate("i => RabSkies.missions[i].data", i)
    c = d['campaign']
    check(c['date'] == '1915-08' and c['playerType'] == 'fokker-e' and c['groups'][0]['count'] == 1, '1915: a lone %s on patrol' % c['playerType'])
    check(not c['flyable'] and pg.is_disabled('#fly'), 'there is no Eindecker model yet: briefed, and Fly waits')
    check(pg.is_visible('#campmap canvas') and 'August 1915' in pg.inner_text('#mission'), 'the preview shows the maps of the front that month')
    shot(pg, '2-1915-lone-patrol')

    # ---------- a 1918 offensive patrol: a squadron of Camels, a big German formation ----------
    setdate(pg, '1918-06'); pg.select_option('#campside', 'GB'); pg.select_option('#plane', 'sopwith-camel')
    pg.evaluate("async () => { window.__vale = await RabSkiesCampaign.levelFor(); }")
    seed = pg.evaluate("""() => { for (let s = 1; s < 300; s++) { const M = RabMissionGen.generate({date: '1918-06', nation: 'GB', type: 'sopwith-camel', squadron: 'rfc-70', kind: 'offensive-patrol', seed: s,
        level: window.__vale, models: RabFlyPlanes.list.map(p => p.id)}); const c = M.campaign; if (c.groups[0].count >= 12 && c.groups.some(g => g.side === 'red' && g.count >= 10 && g.over === 'theirs')) return s; } return 1; }""")
    i = generate(pg, seed, kind='offensive-patrol', squadron='rfc-70')
    c = pg.evaluate("i => RabSkies.missions[i].data.campaign", i)
    big = [g for g in c['groups'] if g['side'] == 'red']
    check(c['groups'][0]['count'] >= 12 and any(g['count'] >= 10 for g in big), '1918: %d Camels of %s against %s' % (c['groups'][0]['count'], c['squadronName'], ', '.join('%d %s' % (g['count'], g['name']) for g in big)))
    fly(pg)
    check(pg.is_visible('#skbrief') and pg.is_visible('#skbriefmap canvas') and 'June 1918' in pg.inner_text('#skbrief'), 'the briefing has the date and the maps of the front')
    shot(pg, '4-briefing-front-line')
    pg.click('#skbrief button:has-text("Fly")')
    n = pg.evaluate("RabSkies.fight.planes.length"); check(n >= 22, '%d aircraft in the air' % n)
    pg.evaluate("RabSkies.step(1/30, 240, false)")   # eight seconds: the flights settle on their leader
    r = pg.evaluate("""() => { const S = RabSkies, me = S.me, T = THREE; const ours = S.fight.planes.filter(q => q.ai && q.side === S.mine.side);
      const near = ours.filter(q => q.p.pos.distanceTo(me.pos) < 700).length;
      /* the picture: above and behind the leader, the squadron ahead and below */
      /* framed on the whole formation: behind it and a little above, far enough back to take it all in */
      S.camera.position.copy(me.pos).add(new T.Vector3(70, 150, 330).applyQuaternion(me.quat)); S.camera.lookAt(me.pos.clone().add(new T.Vector3(0, 30, 60).applyQuaternion(me.quat))); S.renderer.render(S.scene, S.camera); return {near, n: ours.length}; }""")
    check(r['near'] >= r['n'] - 2, 'the squadron flies in formation on its leader (%d of %d within 700 m)' % (r['near'], r['n']))
    shot(pg, '3-1918-offensive-patrol-squadron')
    pg.evaluate("""() => { const S = RabSkies, T = THREE, red = S.fight.planes.filter(q => q.side === 'red' && !q.dead); const lead = red[0];
      const c = red.reduce((a, q) => a.add(q.p.pos), new T.Vector3()).divideScalar(red.length); let r = 0; for (const q of red) r = Math.max(r, q.p.pos.distanceTo(c));
      S.camera.position.copy(c).add(new T.Vector3(-r * .4, r * .3 + 12, r * 1.25 + 40).applyQuaternion(lead.p.quat)); S.camera.lookAt(c); S.renderer.render(S.scene, S.camera); }""")
    shot(pg, '3b-1918-their-jagdgeschwader')
    check(not errs, 'no page errors: %s' % errs[:5])

    # ---------- balloon busting ----------
    pg.evaluate("RabSkies.menu()")
    seed = pg.evaluate("""() => { for (let s = 1; s < 300; s++) { const M = RabMissionGen.generate({date: '1918-06', nation: 'GB', type: 'sopwith-camel', kind: 'balloon', seed: s, level: window.__vale, models: RabFlyPlanes.list.map(p => p.id)});
        if (M.units.filter(u => u.kind === 'balloon').length === 2) return s; } return 1; }""")
    i = generate(pg, seed, kind='balloon')
    shot(pg, '5a-balloon-preview')
    fly(pg); pg.click('#skbrief button:has-text("Fly")')
    nb = pg.evaluate("RabSkies.fight.planes.filter(q => q.balloon).length"); check(nb == 2, 'two kite balloons up behind their lines')
    pg.evaluate("""() => { const S = RabSkies, me = S.me, T = THREE, b = S.fight.planes.find(q => q.balloon); S.step(1/30, 2, false);
      const back = new T.Vector3(-0.2, 0.05, 1).normalize().applyQuaternion(b.p.quat).multiplyScalar(110); me.pos.copy(b.p.pos).add(back); me.quat.setFromRotationMatrix(new T.Matrix4().lookAt(me.pos, b.p.pos, new T.Vector3(0, 1, 0))); me.speed = 45;
      S.step(1/30, 1, false); S.camera.position.copy(b.p.pos).add(new T.Vector3(-75, -6, 45).applyQuaternion(b.p.quat)); S.camera.lookAt(me.pos.clone().lerp(b.p.pos, .62).add(new T.Vector3(0, -3, 0))); S.renderer.render(S.scene, S.camera); }""")
    shot(pg, '5-balloon-attack')
    t = pg.evaluate("""() => { const S = RabSkies, me = S.me, T = THREE, K = S.controls.keys, b = S.fight.planes.find(q => q.balloon); let t = 0;
      while (t < 30 && !b.dead) { const back = new T.Vector3(0, .02, 1).applyQuaternion(b.p.quat).multiplyScalar(140); me.pos.copy(b.p.pos).add(back); me.quat.setFromRotationMatrix(new T.Matrix4().lookAt(me.pos, b.p.pos, new T.Vector3(0, 1, 0))); me.speed = 45; me.vel.copy(new T.Vector3(0, 0, -1).applyQuaternion(me.quat).multiplyScalar(45));
        K.Space = true; S.step(1/30, 1, false); t += 1/30; } K.Space = false; return b.dead ? t : -1; }""")
    check(t > 0, 'the first balloon catches fire after %.1f s of fire' % t)
    pg.evaluate("""() => { const S = RabSkies, me = S.me, T = THREE, b = S.fight.planes.find(q => q.balloon); me.pos.add(new T.Vector3(0, 0, 200).applyQuaternion(me.quat)); S.step(1/30, 50, false);
      S.camera.position.copy(b.p.pos).add(new T.Vector3(60, 15, 75)); S.camera.lookAt(b.p.pos); S.renderer.render(S.scene, S.camera); }""")
    shot(pg, '6-balloon-burning')
    check(pg.evaluate("RabSkies.fight.planes.filter(q => q.balloon && q.dead).length") == 1 and 'balloon' in pg.inner_text('#hud').lower(), 'one down, the HUD points to the other')
    check(not errs, 'no page errors: %s' % errs[:5])

    # ---------- a phone ----------
    pg2, errs2 = page(800, 400, has_touch=True, is_mobile=True)
    pg2.tap('#era-ww1'); check(pg2.is_visible('#camprow') and pg2.is_visible('#gen'), 'on a phone the Date and Side rows are there')
    pg2.tap('#gen'); pg2.wait_for_timeout(1500)
    check('June 1918' in pg2.inner_text('#mission'), 'Generate taps like a button: %s' % pg2.inner_text('#mission'))
    pg2.evaluate("document.querySelector('#menu .box').scrollTop = 0")
    shot(pg2, '7-phone-menu')
    check(not errs2, 'no page errors on the phone: %s' % errs2[:5])
    b.close()
print('skies campaign page: ' + ('all passed' if not fails else '%d FAILED' % len(fails)))
sys.exit(1 if fails else 0)
