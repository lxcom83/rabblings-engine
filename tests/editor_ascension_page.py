"""The map editor and Ascension together, in a real browser: the show map opens as a sample, a room's game settings and
what happens in it can be changed in the Draw tool, a thing can be given a trigger name and a group, the map saves and
reopens the same, and "Play this map in Ascension" opens the game on it in a new tab.

    python3 tests/editor_ascension_page.py [folder for screenshots]
"""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
shots = sys.argv[1] if len(sys.argv) > 1 else None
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
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 800}); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'favicon' not in m.location.get('url', '') else None)
    pg.goto(base + 'editor/index.html'); pg.wait_for_timeout(500)
    def shot(n):
        if shots: pg.wait_for_timeout(350); pg.screenshot(path=os.path.join(shots, n + '.png'))
    ev = pg.evaluate
    pg.click('#demos button:has-text("Cinderfall")'); pg.wait_for_function("window.editor&&editor.map&&editor.map.drawn&&editor.map.drawn.rooms.length>50", timeout=15000)
    check(ev('editor.map.drawn.rooms.length') == 63 and ev('editor.map.drawn.triggers.length') == 11, 'the show map opens from the samples with its 63 rooms and 11 triggers')
    check(ev("RabDrawn.check(editor.map,RabDrawn.locate(editor.map,7.5,31.5)).length") == 0, 'the checker has nothing to say about it')
    check(len(ev('editor.issues')) == 0, 'nor has the editor\'s own list of problems: %s' % [q.get('text') for q in ev('editor.issues')][:3])
    shot('e01-plan')
    def xy(x, y):
        v = ev("(()=>{const r=document.getElementById('plan').getBoundingClientRect(),v=editor.view;return [r.left+v.x,r.top+v.y,v.z]})()"); return v[0] + x * v[2], v[1] + y * v[2]
    pg.click('#tools [data-tool=draw]'); pg.click('#panel .chips button:text-is("Change")')
    panel = lambda: pg.inner_text('#panel')
    vals = lambda: ev("[...document.querySelectorAll('#panel input')].map(i=>i.value)")
    check('What happens' in panel() and 'The air' in panel() and 'The Kiln-King falls' in vals(), 'with no room picked, the Draw tool lists what happens on the map and its air')
    # pick the foundry: its game settings and the stair trigger show
    pg.mouse.click(*xy(58, 50)); pg.wait_for_timeout(150)
    check('The foundry' in panel() and 'In the game' in panel() and 'Light effect' in panel(), 'picking a room shows how the game treats it')
    check('The stair rises' in vals() and 'Stair, step 1' in panel(), 'and what walking into it sets off, with the rooms each step works')
    shot('e02-foundry')
    # change the light and the effect; make another room a lift
    ev("(()=>{const l=[...document.querySelectorAll('#panel label')].find(q=>q.textContent.startsWith('Light, 0 dark'));const i=l.querySelector('input');i.value=90;i.dispatchEvent(new Event('change'));})()")
    check(ev("editor.map.drawn.rooms.find(r=>r.name==='The foundry').light") == 90, 'the light can be set')
    pg.mouse.click(*xy(7, 31)); pg.wait_for_timeout(150)
    ev("(()=>{const l=[...document.querySelectorAll('#panel label')].find(q=>q.textContent.startsWith('Moves'));const i=l.querySelector('select');i.value='lift';i.dispatchEvent(new Event('change'));})()")
    r = ev("editor.map.drawn.rooms.find(r=>r.name==='Arrival cave')"); check(r['moves'] == 'lift' and r['low'] == r['floor'] - 4 and 'its lowest floor' in panel(), 'a room can be made a lift, and is given somewhere lower to go')
    ev("(()=>{const l=[...document.querySelectorAll('#panel label')].find(q=>q.textContent.startsWith('Moves'));const i=l.querySelector('select');i.value='';i.dispatchEvent(new Event('change'));})()")
    # add something that happens when someone walks in, with a step that works rooms chosen on the plan
    pg.click('#panel button:has-text("Add something that happens when someone walks in")'); pg.wait_for_timeout(100)
    check(ev("editor.map.drawn.triggers.length") == 12 and ev("editor.map.drawn.triggers[11].room") == r['id'], 'something that happens can be added to the room')
    ev("(()=>{const l=[...document.querySelectorAll('#panel label')].filter(q=>q.textContent.startsWith('Step 1')).pop();const i=l.querySelector('select');i.value='light';i.dispatchEvent(new Event('change'));})()")
    pg.click('#panel button:text-is("Choose rooms")'); pg.mouse.click(*xy(14, 31)); pg.mouse.click(*xy(20, 31)); pg.wait_for_timeout(100)
    t = ev("editor.map.drawn.triggers[11]"); check(t['does'][0]['act'] == 'light' and len(t['does'][0].get('rooms', [])) == 2, 'its step can be changed and given rooms by clicking them on the plan')
    pg.keyboard.press('Escape')
    # a thing's trigger name and group, in the Select tool
    pg.click('#tools [data-tool=look]'); pg.mouse.click(*xy(31.5, 31.5)); pg.wait_for_timeout(150)
    check('Group' in panel() and 'At the start' in panel() and 'Trigger name' in panel(), 'a monster on a drawn map can be given a group, a trigger name and how it starts')
    # save and reopen: nothing lost
    same = ev("(()=>{const j=JSON.parse(JSON.stringify(RabMap.mapFile(editor.game,editor.map))),g=RabMap.gameOfMap(j),m=g.maps[0];return [m.drawn.rooms.length,m.drawn.triggers.length,m.drawn.mood.storm,m.drawn.rooms.find(r=>r.name==='The foundry').light,m.drawn.triggers[11].does[0].rooms.length];})()")
    check(same == [63, 12, True, 90, 2], 'saved and opened again, the rooms, triggers, air and changes are all there')
    # play it in Ascension
    with ctx.expect_page() as np: pg.click('#tools [data-tool=draw]'); pg.click('#panel button:text-is("Play this map in Ascension")')
    g = np.value; gerr = []; g.on('pageerror', lambda e: gerr.append(str(e)))
    g.wait_for_function('window.demo', timeout=30000)
    check('Cinderfall' in g.inner_text('#over') and g.evaluate('demo.OURS') and g.evaluate('demo.parts.length') == 14, 'Play this map in Ascension opens the game on it in a new tab')
    check(g.evaluate("demo.lv.baseLight(demo.info.sectors.findIndex(q=>q.name==='The foundry'))") == 90, 'with the change just made, not the saved file')
    if shots: g.wait_for_timeout(400); g.screenshot(path=os.path.join(shots, 'e03-game.png'))
    check(not errs and not gerr, 'no errors on either page: ' + '; '.join((errs + gerr)[:3]))
    b.close()
print('editor and Ascension: %s' % ('all checks passed' if not fails else '%d FAILED' % len(fails)))
sys.exit(1 if fails else 0)
