"""Rabblings Skies, the Great War by the month, in a real browser: the Date and Side rows in the WW1 era, the plane list
by date and side, Generate, a 1915 lone patrol (briefed, not flown: we have no Eindecker model yet), a 1918 offensive
patrol with a squadron in formation, a balloon burned, the briefing's maps of the front, a
1918 escort of R.E.8s by Bristol Fighters, a German intercepting an R.E.8 whose observer turns his ring and fires, and a phone's menu.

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
    check(planes(pg) == 'Camel,SPAD XIII,Fokker Dr.I,Fokker D.VII,S.E.5a,Bristol F.2b,R.E.8,Albatros D.Va,DFW C.V', 'June 1918, any side: our nine planes of that month: %s' % planes(pg))
    pg.select_option('#campside', 'GB'); check(planes(pg) == 'Camel,S.E.5a,Bristol F.2b,R.E.8', 'Britain in June 1918: the Camel, the S.E.5a, the Bristol and the R.E.8 (%s)' % planes(pg))
    pg.select_option('#campside', 'FR'); check(planes(pg) == 'SPAD XIII', 'France: the SPAD XIII')
    pg.select_option('#campside', 'DE'); check(planes(pg) == 'Fokker Dr.I,Fokker D.VII,Albatros D.Va,DFW C.V', 'Germany: the Dr.I, the D.VII, the Albatros D.Va and the DFW (%s)' % planes(pg))
    setdate(pg, '1918-09'); check(planes(pg) == 'Fokker D.VII,Albatros D.Va,DFW C.V', 'Germany, September 1918: the D.VII, the last Albatros and the DFW, the triplane gone (%s)' % planes(pg))
    setdate(pg, '1917-09'); pg.select_option('#campside', ''); check(planes(pg) == 'Camel,SPAD XIII,Fokker Dr.I,S.E.5a,Bristol F.2b,R.E.8,Albatros D.Va,Albatros D.III,DFW C.V', 'September 1917: the new triplane among the Albatros: %s' % planes(pg))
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
    check(pg.evaluate("RabSkies.fight.planes.filter(q => q.balloon).every(q => !q.dmg)"), 'a balloon has no parts: it keeps its own rule')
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

    # ---------- a 1918 escort: Bristol Fighters taking R.E.8s over, each two-seater with its gunner on a ring ----------
    pg.evaluate("RabSkies.menu()"); setdate(pg, '1918-06'); pg.select_option('#campside', 'GB'); pg.select_option('#plane', 'bristol-f2b')
    seed = pg.evaluate("""() => { for (let s = 1; s < 300; s++) { const M = RabMissionGen.generate({date: '1918-06', nation: 'GB', type: 'bristol-f2b', kind: 'escort', seed: s, level: window.__vale, models: RabFlyPlanes.list.map(p => p.id)});
        const c = M.units.find(u => u.id === 'charges'); if (c && c.type === 're8' && M.campaign.groups[0].count >= 4 && M.campaign.groups.find(g => g.id === 'charges').count >= 2) return s; } return 1; }""")
    i = generate(pg, seed, kind='escort')
    c = pg.evaluate("i => RabSkies.missions[i].data.campaign", i)
    ch = [g for g in c['groups'] if g['id'] == 'charges']
    check(c['kind'] == 'escort' and c['flyable'] and ch and ch[0]['type'] == 're8', '1918: %d Bristol Fighters escort %s' % (c['groups'][0]['count'], ', '.join('%d %s' % (g['count'], g['name']) for g in ch)))
    fly(pg); pg.click('#skbrief button:has-text("Fly")')
    # the player flies close escort, just above and behind the R.E.8s, and his flights come down to keep station on him
    pg.evaluate("""() => { const S = RabSkies, T = THREE, me = S.me, re = S.fight.planes.filter(q => q.unit === 'charges'); let t = 0;
      while (t < 25) { const L = re[0].p; me.pos.copy(L.pos).add(new T.Vector3(30, 70, 140).applyQuaternion(L.quat)); me.quat.copy(L.quat); me.speed = L.speed; me.vel.copy(new T.Vector3(0, 0, -1).applyQuaternion(me.quat).multiplyScalar(me.speed)); S.step(1/30, 1, false); t += 1/30; } }""")
    r = pg.evaluate("""() => { const S = RabSkies, T = THREE, me = S.me, re = S.fight.planes.filter(q => q.unit === 'charges' || /^charges-/.test(q.unit || ''));
      const ours = S.fight.planes.filter(q => q.side === S.mine.side && q.ai && !re.includes(q)); const c = re.reduce((a, q) => a.add(q.p.pos), new T.Vector3()).divideScalar(re.length);
      /* framed from just behind the player's Bristol, looking down past it to the R.E.8s below */
      const B = ours.concat([S.mine]).reduce((a, q) => a.add(q.p.pos), new T.Vector3()).divideScalar(ours.length + 1);
      S.camera.position.copy(me.pos).add(new T.Vector3(-16, 9, 34).applyQuaternion(me.quat)); S.camera.lookAt(c.clone().lerp(me.pos, .35)); S.renderer.render(S.scene, S.camera);
      return {n: re.length, gunners: re.every(q => q.rear && q.model && q.model.userData.parts.ring && q.model.userData.parts.rear_gun), mine: !!(S.mine.rear && S.mine.model.userData.parts.ring), near: ours.filter(q => q.p.pos.distanceTo(c) < 1500).length, ours: ours.length,
        alive: re.every(q => !q.dead && !q.p.crashed)}; }""")
    check(r['n'] >= 2 and r['gunners'] and r['mine'] and r['alive'], '%d R.E.8s in the air, each with its observer\'s ring and Lewis; the Bristol has its own' % r['n'])
    check(r['near'] >= r['ours'] - 1, 'the Bristols keep with them (%d of %d within 1.5 km)' % (r['near'], r['ours']))
    d = pg.evaluate("(() => { const P = RabSkies.fight.planes, two = P.filter(q => q.rear); return {two: two.length, crew: two.every(q => q.dmg && q.dmg.crew.length === 1 && q.dmg.part('gunner-1')), pilots: P.every(q => q.balloon || (q.dmg && q.dmg.part('pilot')))}; })()")
    check(d['two'] >= 3 and d['crew'] and d['pilots'], 'every plane is hit part by part, and each of the %d two-seaters has its gunner as a part of his own' % d['two'])
    shot(pg, '8-1918-escort-bristols-and-re8s')
    check(not errs, 'no page errors: %s' % errs[:5])

    # ---------- a German intercepting R.E.8s: the observer's Lewis turns on him and fires ----------
    pg.evaluate("RabSkies.menu()"); setdate(pg, '1918-05'); pg.select_option('#campside', 'DE'); pg.select_option('#plane', 'fokker-d7')
    seed = pg.evaluate("""() => { for (let s = 1; s < 300; s++) { const M = RabMissionGen.generate({date: '1918-05', nation: 'DE', type: 'fokker-d7', kind: 'intercept', seed: s, level: window.__vale, models: RabFlyPlanes.list.map(p => p.id)});
        const r = M.units.find(u => u.id === 'raiders'); if (r && r.type === 're8' && !M.units.some(u => u.id === 'raider-escort')) return s; } return 1; }""")
    i = generate(pg, seed, kind='intercept')
    c = pg.evaluate("i => RabSkies.missions[i].data.campaign", i)
    check(any(g['type'] == 're8' and g['side'] == 'blue' for g in c['groups']), 'May 1918: a D.VII sent up after %s' % ', '.join('%d %s' % (g['count'], g['name']) for g in c['groups'] if g['side'] == 'blue'))
    fly(pg); pg.click('#skbrief button:has-text("Fly")')
    pg.evaluate("document.getElementById('cumb').click()")   # the heaped clouds off for this picture, so none stands between the two
    r = pg.evaluate("""() => { const S = RabSkies, T = THREE, me = S.me, re = S.fight.planes.find(q => q.unit === 'raiders'); const rest = re.model.userData.parts.ring.node.quaternion.clone(); let fired = 0, t = 0; const n0 = re.shots;
      { const at = re.p.pos.clone().add(new T.Vector3(25, 22, 230).applyQuaternion(re.p.quat)); me.pos.copy(at); me.quat.copy(re.p.quat); me.speed = re.p.speed; me.vel.copy(new T.Vector3(0, 0, -1).applyQuaternion(me.quat).multiplyScalar(me.speed)); }
      while (t < 5) { S.step(1/30, 1, false); t += 1/30; }   /* the Fokker flies on by itself, closing from behind */
      const turned = 1 - Math.abs(re.model.userData.parts.ring.node.quaternion.dot(rest));
      /* from ahead and off the R.E.8's left: it and the Fokker coming up behind, the observer's tracer between them */
      S.camera.position.copy(re.p.pos).add(new T.Vector3(-15, 5, -9).applyQuaternion(re.p.quat)); { const a = re.p.pos.clone().sub(S.camera.position).normalize(), b = me.pos.clone().sub(S.camera.position).normalize(); S.camera.lookAt(S.camera.position.clone().add(a).add(b)); } S.renderer.render(S.scene, S.camera);
      return {shots: re.shots - n0, turned, track: !!re.mind.track, hits: S.mine.hp0 - S.mine.hp, dead: S.mine.dead}; }""")
    check(r['shots'] > 10 and r['track'] and r['turned'] > 1e-4, 'with a Fokker closing from 230 m behind, the R.E.8\'s gunner turns his ring on him and fires (%d rounds, %.1f damage taken)' % (r['shots'], r['hits']))
    shot(pg, '9-1918-intercept-re8-gunner-firing')
    w = pg.evaluate("""() => { const S = RabSkies, re = S.fight.planes.find(q => q.unit === 'raiders'); let k = 0; while (!re.dmg.crew[0].out && k++ < 50) S.fight.hit(re, null, 1, 'gunner-1');
      const n0 = re.shots, wound = re.dmg.crew[0].wound; S.step(1/30, 90, false); return {wound, out: re.dmg.crew[0].out, fired: re.shots - n0, said: re.dmg.report().filter(x => x.id === 'gunner-1').map(x => x.note).join()}; }""")
    check(w['wound'] and w['fired'] == 0 and w['said'], 'the observer hit (%s): his Lewis falls silent (%d rounds in the next 3 s)' % (w['said'], w['fired']))
    pg.evaluate("""() => { const S = RabSkies, T = THREE, re = S.fight.planes.find(q => q.unit === 'raiders'), ring = re.p.pos.clone().add(new T.Vector3(0, .6, 1.2).applyQuaternion(re.p.quat));
      S.camera.position.copy(re.p.pos).add(new T.Vector3(-2.8, 4.2, 5.5).applyQuaternion(re.p.quat)); S.camera.lookAt(ring); S.renderer.render(S.scene, S.camera); }""")
    shot(pg, '9b-re8-observer-ring-turned'); pg.evaluate("document.getElementById('cumb').click()")
    check(not errs, 'no page errors: %s' % errs[:5])

    # ---------- what the release review found ----------
    pg3, errs3 = page(1100, 760); pg3.click('#era-ww1')
    # a side with nothing at the front that month: said in a plain line, with neither Fly nor Generate offered
    pg3.select_option('#campside', 'US'); setdate(pg3, '1917-06')
    about = pg3.inner_text('#about')
    check(about == 'The USA had nothing at the front in June 1917. Pick a later date or another side.', 'the USA in June 1917: the menu says in plain words that it had nothing at the front (%s)' % about)
    check(pg3.is_disabled('#fly') and pg3.is_disabled('#gen') and 'nothing at the front' in pg3.get_attribute('#gen', 'title'), 'and neither Fly nor Generate is offered')
    said = pg3.evaluate("(async () => { await RabSkiesCampaign.generate(); return document.getElementById('msg').textContent; })()")
    check('RabMissionGen' not in said and 'had nothing at the front in June 1917' in said and pg3.evaluate('RabSkies.missions.length') == 2 and pg3.is_disabled('#fly'), 'Generate asked for all the same (by script) says the same and makes nothing: %s' % said)
    pg3.evaluate("document.activeElement && document.activeElement.blur()"); pg3.keyboard.press('Enter'); pg3.wait_for_timeout(700)
    check(pg3.evaluate("RabSkies.state().mode") == 'menu', 'and Enter flies nothing')
    setdate(pg3, '1918-06'); check(pg3.is_enabled('#gen') and pg3.is_enabled('#fly') and planes(pg3) == 'SPAD XIII', 'by June 1918 the USA flies the SPAD XIII and both buttons are back')
    # a mission that can be briefed but not flown (no model of its plane): Fly is disabled, and Enter must not fly it
    pg3.select_option('#campside', 'DE'); setdate(pg3, '1916-03'); pg3.click('#gen'); pg3.wait_for_timeout(600)
    check(pg3.evaluate("RabSkies.missions.length") == 3 and pg3.is_disabled('#fly') and 'briefed, not flown' in (pg3.get_attribute('#fly', 'title') or ''), 'March 1916: a mission is generated to be briefed, and Fly is disabled for it')
    pg3.evaluate("document.activeElement && document.activeElement.blur()"); pg3.keyboard.press('Enter'); pg3.wait_for_timeout(1500)
    check(pg3.evaluate("RabSkies.state().mode") == 'menu' and pg3.is_visible('#menu') and pg3.evaluate('RabSkies.me') is None, 'Enter does not fly a mission whose Fly button is disabled (%s)' % pg3.inner_text('#msg'))
    # the mission with nothing to win: a German scout in January 1917, asked to defend balloons no Allied scout of ours can come for
    setdate(pg3, '1917-01'); pg3.select_option('#plane', 'albatros-d3'); pg3.select_option('#camptask', 'balloon-defence'); pg3.click('#gen'); pg3.wait_for_timeout(600)
    d = pg3.evaluate("(() => { const d = RabSkies.missions[+document.getElementById('mission').value].data; return {kind: d.campaign.kind, win: d.win, must: d.objectives.filter(o => !o.optional).length, flyable: d.campaign.flyable, msg: document.getElementById('msg').textContent}; })()")
    check(d['kind'] != 'balloon-defence' and len(d['win']) > 0 and d['must'] > 0 and d['flyable'] and 'another was chosen' in d['msg'], 'January 1917, an Albatros D.III, Defence asked for: another task is made, with something to win, and the menu says so (%s)' % d)
    # a balloon mission flown again and again: the balloons of the flight before are gone from the scene, and their shapes given back
    setdate(pg3, '1918-06'); pg3.select_option('#campside', 'GB'); pg3.select_option('#plane', 'sopwith-camel'); pg3.select_option('#camptask', 'balloon')
    i = generate(pg3, 77, kind='balloon'); mem = []
    for k in range(4):
        pg3.select_option('#mission', str(i)); fly(pg3)
        pg3.evaluate("(() => { const b = [...document.querySelectorAll('#skbrief button')].pop(); if (b) b.click(); RabSkies.step(1/30, 10, true); })()")
        mem.append(pg3.evaluate("(() => { const i = RabSkies.renderer.info; let n = 0, b = 0; RabSkies.scene.traverse(o => { n++; if (o.name === 'kite-balloon') b++; }); return {geo: i.memory.geometries, objects: n, balloons: b, units: RabSkies.mission ? RabSkies.fight.planes.filter(q => q.still).length : -1}; })()"))
        pg3.evaluate('RabSkies.menu()')
    left = pg3.evaluate("(() => { let b = 0; RabSkies.scene.traverse(o => { if (o.name === 'kite-balloon') b++; }); return b; })()")
    check(all(m['balloons'] == m['units'] and m['units'] >= 1 for m in mem) and left == 0, 'a balloon attack flown four times: only that flight\'s balloons are in the scene each time (%s), none once back at the menu' % [m['balloons'] for m in mem])
    check(len(set(m['geo'] for m in mem[1:])) == 1 and len(set(m['objects'] for m in mem[1:])) == 1, 'and the shapes held do not grow (%s)' % [m['geo'] for m in mem])
    check(not errs3, 'no page errors: %s' % errs3[:5])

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
