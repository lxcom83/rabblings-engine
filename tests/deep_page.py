"""Sea (deep/) in a real browser, with no game files: the menu, a free sail (the views, the periscope, a torpedo fired, the
debrief), a patrol against the convoy run fast to its end, settings that are not the menu's own (kept on the device or
given in the address), and a phone upright and on its side (the menu card can be scrolled to its top; the periscope is
not covered by the panels). Screenshots go to the folder given.

    python3 tests/deep_page.py [folder for screenshots]
The page is opened with ?still=1, so its own clock does not run and the game is stepped by hand (deepGame.frame): it
runs the same on a slow software renderer."""
import functools, http.server, json, os, sys, threading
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

# where each thing is, whether it is shown, and whether something else lies over its middle
SEEN = """ids => { const out = {}; for (const id of ids) { const el = document.getElementById(id); if (!el) { out[id] = null; continue; } const r = el.getBoundingClientRect(), shown = r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
  let top = 'hidden'; if (shown) { const cx = r.left + r.width / 2, cy = r.top + r.height / 2; if (cx < 0 || cy < 0 || cx >= innerWidth || cy >= innerHeight) top = 'off the screen'; else { const t = document.elementFromPoint(cx, cy); top = t === el || el.contains(t) ? 'ok' : 'under ' + (t && (t.id || t.tagName)); } }
  out[id] = {shown, top, box: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]}; } return out; }"""
# the panels (and tabs) that lie over a box in the middle of the screen, a share of its width and height: the periscope's own part
COVER = """([fw, fh]) => { const x0 = innerWidth * (1 - fw) / 2, x1 = innerWidth - x0, y0 = innerHeight * (1 - fh) / 2, y1 = innerHeight - y0, over = [];
  for (const el of document.querySelectorAll('#hud .panel, #tabs')) { const r = el.getBoundingClientRect(); if (r.width > 0 && r.height > 0 && r.left < x1 && r.right > x0 && r.top < y1 && r.bottom > y0) over.push(el.id); }
  const t = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return {over, middle: t ? (t.id || t.tagName) : null}; }"""

with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    def page(w=1100, h=650, query='', before=None, **kw):
        ctx = b.new_context(viewport={'width': w, 'height': h}, **kw); pg = ctx.new_page(); errs = []; off = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.on('requestfailed', lambda r: errs.append('failed: ' + r.url))
        pg.on('request', lambda r: off.append(r.url) if not r.url.startswith(base) and not r.url.startswith('data:') and not r.url.startswith('blob:') else None)
        if before: pg.add_init_script(before)
        pg.set_default_timeout(120000); pg.goto(base + 'deep/index.html?still=1' + query); pg.wait_for_function('window.deepGame && deepGame.world', timeout=30000); pg.wait_for_timeout(1500); pg.evaluate('deepGame.frame(3)'); return pg, errs, off
    def shot(pg, n):
        if shots: pg.screenshot(path=os.path.join(shots, n + '.png'))
    # after many frames stepped at once the software renderer is still drawing them when the script comes back: a pixel read
    # back waits until it has finished, so the clicks that follow do not time out waiting for the page to answer
    drain = lambda pg: pg.evaluate("(() => { const gl = deepGame.renderer.getContext(), px = new Uint8Array(4); gl.finish(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return px[3]; })()")
    hud = lambda pg: pg.evaluate("!document.getElementById('hud').hidden")   # (#hud itself has no size: its panels are placed on the screen one by one)
    world = lambda pg: pg.evaluate("(() => { const W = deepGame.world, b = W.boat; return {mode: W.mode, hour: W.hour, sea: W.sea, time: W.time, ships: W.ships.map(s => s.type), kinds: W.ships.map(s => s.kind), depth: b.depth, kn: b.kn, hull: b.hull, over: W.over, fired: W.score.fired, tons: W.score.tons, view: deepGame.view}; })()")

    # ---------- the menu ----------
    pg, errs, off = page()
    check(pg.is_visible('#menu') and pg.is_visible('#goPatrol') and pg.is_visible('#goFree') and not hud(pg), 'the menu: Patrol and Free sail')
    labels = pg.evaluate("[...document.querySelectorAll('#menu button')].map(b => [b.textContent.trim(), b.dataset.tip || b.title || ''])")
    check(all(len(t.split()) <= 2 and len(why) > 5 for t, why in labels), 'every button on the menu is a word or two, with its help: %s' % [t for t, _ in labels])
    check(not off, 'nothing is fetched from anywhere but this server: %s' % off[:3])
    w = world(pg); check(w['mode'] == 'free' and len(w['ships']) >= 1, 'behind the menu a ship sails by (%s)' % w['ships'])
    pg.click('#optTime [data-v=dusk]'); pg.click('#optSea [data-v=rough]'); pg.evaluate('deepGame.frame(2)')
    w = world(pg); check(abs(w['hour'] - 17.6) < .5 and w['sea'] > .8, 'Dusk and Rough change the picture behind it (hour %.1f, sea %.2f)' % (w['hour'], w['sea']))
    pg.click('#optTime [data-v=day]'); pg.click('#optSea [data-v=moderate]'); shot(pg, '0-menu')

    # ---------- a free sail: one ship to practise on ----------
    pg.click('#optTarget [data-v=tanker]'); pg.click('#optEscort [data-v=corvette]'); pg.click('#goFree'); pg.evaluate('deepGame.frame(5)')
    w = world(pg); check(not pg.is_visible('#menu') and hud(pg) and w['mode'] == 'free' and w['ships'] == ['tanker', 'corvette'] and w['view'] == 'bridge', 'Free sail starts on the bridge, a tanker and her corvette out there: %s' % w['ships'])
    check('Depth' in pg.inner_text('#gauges') and pg.is_visible('#helm') and pg.is_visible('#attack') and len(pg.query_selector_all('#tubes button')) >= 5, 'the gauges, the helm and the attack panel with its five tubes')
    shot(pg, '1-bridge')
    for v in ('outside', 'chart', 'scope'):
        pg.click('#bar [data-view=%s]' % v); pg.evaluate('deepGame.frame(3)'); check(world(pg)['view'] == v and not errs, 'the %s view' % v)
        if v == 'chart': check(pg.is_visible('#chart'), 'the chart is drawn'); shot(pg, '2-chart')
    pg.click('#helm [data-tele="2/3"]'); pg.click('#helm [data-depth=periscope]'); pg.evaluate('deepGame.tc = 8; deepGame.frame(900, .1)'); drain(pg)
    w = world(pg); check(9 < w['depth'] < 17 and w['kn'] > 1, 'ordered to periscope depth at two thirds: she is at %.1f m, making %.1f knots' % (w['depth'], w['kn']))
    pg.click('#sup'); pg.evaluate('deepGame.frame(60, .1)')
    check(pg.evaluate('deepGame.world.boat.scope.up') and pg.is_visible('#glass') and pg.is_visible('#scopectl'), 'the periscope goes up, with its glass and its own buttons'); shot(pg, '3-periscope')
    # the TDC on the tanker and a torpedo away
    r = pg.evaluate("""() => { const W = deepGame.world, t = W.ships.find(s => s.type === 'tanker'); W.lock(t.id); deepGame.frame(5, .1); const sol = W.solution(), n = W.nextTube() || 1, f = W.fire(n);
      deepGame.frame(20, .1); return {locked: W.tdc.id === t.id, sol: !!sol, why: f && f.why || '', fired: W.score.fired, fish: W.torpedoes ? W.torpedoes.length : -1, tdc: document.getElementById('tdc').textContent}; }""")
    check(r['locked'] and r['fired'] == 1 and not r['why'], 'locked on the tanker, a torpedo is fired (%s)' % r['tdc'][:90])
    # run on at speed: the torpedo arrives; if it sinks her the free sail is over and the debrief comes by itself
    done = pg.evaluate("(() => { deepGame.tc = 32; for (let i = 0; i < 600 && !deepGame.world.over; i++) deepGame.frame(1, .1); const W = deepGame.world; deepGame.frame(200, .05); return {over: W.over && W.over.why, hits: W.score.hits, duds: W.score.duds, tons: W.score.tons}; })()")
    drain(pg); check(done['hits'] + done['duds'] >= 1 or done['over'] is None, 'the torpedo runs its course: %s' % done)
    if done['over']:
        txt = pg.inner_text('#debrief'); check(pg.is_visible('#debrief') and 'Tonnage sunk' in txt, 'the target sunk, the debrief comes by itself: ' + txt.replace('\n', ' / ')[:110])
        pg.click('#again'); pg.evaluate('deepGame.frame(3)')
    pg.click('#pauseb'); check(pg.is_visible('#pause'), 'Pause stops the game')
    # the Rabblings button on the game's own pause card (and on its menu): the letter badge on it, and it opens the Rabblings menu
    check(pg.evaluate("!!document.querySelector('#rabp img.rab-inbadge')&&!!document.querySelector('#rabm img.rab-inbadge')"), 'the pause card and the menu have the Rabblings button, with the letter badge')
    pg.click('#rabp'); check(pg.is_visible('.rab-menu') and pg.evaluate('deepGame.paused'), 'it opens the Rabblings menu, the game held still'); shot(pg, '6b-rabmenu')
    pg.click('.rab-resume'); check(pg.is_visible('#pause') and pg.evaluate('deepGame.paused'), 'Resume goes back to the pause card, still paused')
    pg.click('#resume'); check(not pg.is_visible('#pause'), 'Resume carries on')
    pg.click('#pauseb'); pg.click('#endb'); pg.evaluate('deepGame.frame(120, .05)')
    txt = pg.inner_text('#debrief') if pg.is_visible('#debrief') else ''
    check(pg.is_visible('#debrief') and 'Torpedoes fired' in txt and 'Tonnage sunk' in txt, 'End brings the debrief: ' + txt.replace('\n', ' / ')[:130]); shot(pg, '4-debrief')
    pg.click('#again'); pg.evaluate('deepGame.frame(3)'); w = world(pg)
    check(hud(pg) and not pg.is_visible('#debrief') and not w['over'] and w['mode'] == 'free' and w['fired'] == 0, 'Again starts the free sail afresh')
    pg.evaluate('deepGame.pause(true)'); pg.click('#tomenu'); pg.evaluate('deepGame.frame(2)'); check(pg.is_visible('#menu') and not hud(pg), 'Menu goes back to the menu')
    check(not errs, 'no page errors in the free sail: %s' % errs[:5]); errs.clear()

    # ---------- a patrol: the convoy, run fast to its end ----------
    pg.click('#goPatrol'); pg.evaluate('deepGame.frame(5)'); w = world(pg)
    check(w['mode'] == 'patrol' and len(w['ships']) >= 4 and 'escort' in w['kinds'], 'Patrol: a convoy of %d ships with its escort' % len(w['ships']))
    check('Convoy' in pg.inner_text('#log') or 'convoy' in pg.inner_text('#log'), 'the first report is on the screen: ' + pg.inner_text('#log').replace('\n', ' / ')[:90])
    out = pg.evaluate("""() => { const W = deepGame.world; let shots = 0, steps = 0; for (; steps < 4000 && !W.over; steps++) { deepGame.tc = 32; deepGame.frame(1, .1);
        if (steps % 50 === 0) { const s = W.ships.find(q => !q.gone && q.kind !== 'escort'); if (s) { W.lock(s.id); const r = W.fire(W.nextTube() || 1); if (!r || !r.why) shots++; } } }
      if (!W.over) W.end('The test ends the patrol'); return {steps, hours: W.time / 3600, why: W.over.why, shots, hull: W.boat.hull, depth: W.boat.depth, fired: W.score.fired}; }""")
    drain(pg); check(out['hours'] > .5 and out['shots'] >= 1 and out['fired'] >= 1, 'the patrol runs %.1f hours at speed, torpedoes fired at the convoy as they bear (%d), and ends: %s' % (out['hours'], out['fired'], out['why']))
    pg.evaluate('deepGame.frame(200, .05)'); drain(pg); txt = pg.inner_text('#debrief') if pg.is_visible('#debrief') else ''
    check(pg.is_visible('#debrief') and 'Torpedoes fired' in txt and str(out['fired']) in txt, 'and its debrief counts them: ' + txt.replace('\n', ' / ')[:140]); shot(pg, '5-patrol-debrief')
    pg.click('#dmenu'); pg.evaluate('deepGame.frame(2)'); check(pg.is_visible('#menu'), 'Menu from the debrief')
    check(not errs, 'no page errors in the patrol: %s' % errs[:5])
    pg.context.close()

    # ---------- settings that are not the menu's own: kept on the device, and given in the address ----------
    bogus = json.dumps({'time': 'noon', 'sea': 'storm', 'target': 'liner', 'escort': 'fleet'})
    pg2, errs2, _ = page(before="try { localStorage.setItem('rabblings.deep.settings', %s); } catch (e) {}" % json.dumps(bogus))
    on = pg2.evaluate("['optTime', 'optSea', 'optTarget', 'optEscort'].map(id => [...document.querySelectorAll('#' + id + ' button.on')].map(b => b.dataset.v).join())")
    check(on == ['day', 'moderate', 'freighter', 'none'], 'settings kept on the device that the menu does not offer fall back to its first choices: %s' % on)
    pg2.click('#goFree'); pg2.evaluate('deepGame.frame(5)'); w = world(pg2)
    check(w['ships'] == ['freighter'] and abs(w['hour'] - 10) < .5 and not errs2, 'and the free sail starts: %s, no errors (%s)' % (w['ships'], errs2[:2])); pg2.context.close()
    for q in ('&target=liner', '&target=constructor&escort=__proto__&time=toString&sea=valueOf', '&target=tanker&escort=corvette&time=night&sea=calm'):
        pg3, errs3, _ = page(query=q); pg3.click('#goFree'); pg3.evaluate('deepGame.frame(5)'); w = world(pg3)
        good = q.endswith('calm'); want = ['tanker', 'corvette'] if good else ['freighter']
        check(w['ships'] == want and not errs3 and hud(pg3), 'the address ?%s: %s (%s)%s' % (q[1:], 'used as given' if good else 'not the menu\'s own, so its first choices', w['ships'], '' if not errs3 else ' ERRORS ' + str(errs3[:2])))
        pg3.context.close()

    # ---------- a phone on its side: about 780 by 390 ----------
    pg4, errs4, _ = page(780, 390, has_touch=True, is_mobile=True, device_scale_factor=1)
    m = pg4.evaluate("(() => { const s = document.getElementById('menu'), c = s.querySelector('.card').getBoundingClientRect(), h = s.querySelector('h1').getBoundingClientRect(); return {cardTop: c.top, titleTop: h.top, cardBottom: c.bottom, vh: innerHeight, scrolls: s.scrollHeight > s.clientHeight, scrollTop: s.scrollTop}; })()")
    check(m['cardTop'] >= 0 and m['titleTop'] >= 0, 'on its side, the menu card starts on the screen: its title can be read (%s)' % m); shot(pg4, '6-side-menu')
    m2 = pg4.evaluate("(() => { const s = document.getElementById('menu'); s.scrollTop = 1e6; const l = s.querySelector('.card').lastElementChild.getBoundingClientRect(); const down = {scrolled: s.scrollTop, lastBottom: l.bottom, vh: innerHeight}; s.scrollTop = 0; down.backTop = s.querySelector('h1').getBoundingClientRect().top; return down; })()")
    check(m2['lastBottom'] <= m2['vh'] + 1 and m2['backTop'] >= 0, 'and where it is taller than the screen it scrolls to its last line and back to its top (%s)' % m2)
    pg4.tap('#goPatrol'); pg4.evaluate('deepGame.frame(4)'); shot(pg4, '7-side-bridge')
    s = pg4.evaluate(SEEN, ['gauges', 'bar', 'tabs', 'helm', 'attack', 'pauseb'])
    check(s['tabs']['shown'] and s['helm']['shown'] and not s['attack']['shown'], 'on its side it has the tabbed layout: Helm shown, Attack behind its tab')
    pg4.evaluate("deepGame.setView('scope'); deepGame.world.boat.order('depth', 'periscope'); deepGame.tc = 8; deepGame.frame(600, .1); deepGame.world.boat.order('scope', true); deepGame.frame(60, .1); deepGame.tc = 1; deepGame.frame(2)"); drain(pg4)
    c = pg4.evaluate(COVER, [.4, .5]); s = pg4.evaluate(SEEN, ['gauges', 'bar', 'scopectl', 'tabs', 'helm', 'pauseb', 'sup'])
    check(not c['over'] and c['middle'] in ('view', 'glass', 'reticle', 'svg', 'DIV', 'gstate', 'brg', 'wet'), 'through the periscope no panel lies over the middle of the picture (over it: %s; at its very middle: %s)' % (c['over'], c['middle']))
    check(all(s[k]['top'] == 'ok' for k in ('gauges', 'scopectl', 'tabs', 'pauseb', 'sup')), 'and the gauges, the periscope\'s buttons, the tabs and Pause can all be reached: %s' % {k: s[k]['top'] for k in s})
    boxes = [s[k]['box'] for k in ('gauges', 'bar', 'scopectl', 'helm')]
    apart = all(a[2] <= b2[0] or b2[2] <= a[0] or a[3] <= b2[1] or b2[3] <= a[1] for i, a in enumerate(boxes) for b2 in boxes[i + 1:])
    check(apart and all(bx[0] >= 0 and bx[2] <= 780 and bx[1] >= 0 and bx[3] <= 390 for bx in boxes), 'none of them lies over another, and all are inside the screen: %s' % boxes)
    shot(pg4, '8-side-periscope')
    pg4.tap('#tabatk'); pg4.evaluate('deepGame.frame(2)'); s = pg4.evaluate(SEEN, ['helm', 'attack', 'fireb', 'lockb']); c = pg4.evaluate(COVER, [.4, .5])
    check(s['attack']['shown'] and not s['helm']['shown'] and s['fireb']['top'] == 'ok' and s['lockb']['top'] == 'ok' and not c['over'], 'the Attack tab brings Lock and Fire, still clear of the periscope'); shot(pg4, '9-side-attack')
    pg4.tap('#tabatk'); pg4.evaluate('deepGame.frame(2)'); s = pg4.evaluate(SEEN, ['helm', 'attack', 'tabs'])
    check(not s['attack']['shown'] and not s['helm']['shown'] and s['tabs']['top'] == 'ok', 'tapping the tab that is on folds the panel away for a clear view')
    pg4.tap('#tabhelm'); check(pg4.evaluate(SEEN, ['helm'])['helm']['shown'], 'and a tab brings it back')
    check(not errs4, 'no page errors on its side: %s' % errs4[:5]); pg4.context.close()

    # ---------- a phone upright ----------
    pg5, errs5, _ = page(390, 780, has_touch=True, is_mobile=True, device_scale_factor=1)
    m = pg5.evaluate("(() => { const c = document.querySelector('#menu .card').getBoundingClientRect(); return [c.top, c.bottom, innerHeight]; })()")
    check(m[0] >= 0, 'upright, the menu card is on the screen from its top (%s)' % m); shot(pg5, '10-upright-menu')
    pg5.tap('#goFree'); pg5.evaluate('deepGame.frame(4)'); s = pg5.evaluate(SEEN, ['gauges', 'bar', 'tabs', 'helm', 'attack'])
    check(s['tabs']['shown'] and s['helm']['shown'] and not s['attack']['shown'] and all(s[k]['box'][0] >= 0 and s[k]['box'][2] <= 390 for k in ('gauges', 'bar', 'helm')), 'upright it has the tabbed layout, inside the screen')
    pg5.evaluate("deepGame.setView('scope'); deepGame.frame(3)"); shot(pg5, '11-upright-periscope')
    check(not errs5, 'no page errors upright: %s' % errs5[:5]); pg5.context.close()
    # ---------- spoken orders: off by default; the Voice option on the menu; the Mic button; a fake recognition source ----------
    FAKE = """window.__sr={on:false,say(t){const r=this.rec;if(!r||!this.on)return false;const a=[{transcript:t,confidence:.9}];a.isFinal=true;r.onresult({resultIndex:0,results:[a]});return true;}};
      window.SpeechRecognition=class{constructor(){window.__sr.rec=this;}start(){window.__sr.on=true;}stop(){window.__sr.on=false;}abort(){window.__sr.on=false;}};"""
    pg6, errs6, _ = page(before=FAKE)
    def voice_row(pg):
        pg.click('#rabm'); pg.click('.rab-mtabs button[data-t=controls]'); return pg.locator('.rab-mrow', has_text='Voice').first
    row = voice_row(pg6); tipv = row.locator('.rab-tip').get_attribute('data-tip') or ''; pg6.click('.rab-resume')
    check('servers' in tipv and 'store and send no sound' in tipv, 'the Voice option\'s popup says the speech may go to the browser maker\'s servers')
    pg6.click('#goFree'); pg6.evaluate('deepGame.frame(3)'); check(not pg6.is_visible('.rab-mic'), 'Voice is off by default: no Mic button at sea')
    pg6.evaluate('deepGame.pause(true)'); pg6.click('#tomenu'); voice_row(pg6).locator('.rab-seg button', has_text='On').click(); pg6.click('.rab-apply'); pg6.click('.rab-resume'); pg6.click('#goFree'); pg6.evaluate('deepGame.frame(3)')
    check(pg6.is_visible('.rab-mic'), 'Voice on in the menu: the Mic button shows at sea')
    pg6.click('.rab-mic'); check(pg6.evaluate('__sr.on'), 'a tap on Mic starts listening')
    v = pg6.evaluate("""(()=>{const b=deepGame.world.boat,o={};__sr.say('ahead full');o.t=b.orders.telegraph;__sr.say('periscope depth');o.d=b.orders.depth;__sr.say('chart');o.v=deepGame.view;__sr.say('bridge');o.v2=deepGame.view;return o;})()""")
    check(v['t'] == 'full' and v['d'] == 'periscope' and v['v'] == 'chart' and v['v2'] == 'bridge', 'spoken orders steer the boat and change the view: %s' % v)
    pg6.click('.rab-mic'); check(not pg6.evaluate('__sr.on'), 'a second tap stops listening')
    check(not errs6, 'no page errors with Voice: %s' % errs6[:4]); pg6.context.close()
    b.close()
print('deep page: ' + ('all passed' if not fails else '%d FAILED' % len(fails)))
sys.exit(1 if fails else 0)
