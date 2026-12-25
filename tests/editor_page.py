"""The map editor in a real browser: every tool, undo, storeys, 3D, test play, files, a phone. No game files needed.

    python3 tests/editor_page.py [folder for screenshots]
"""
import functools, http.server, json, os, sys, threading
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
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    def page(w=1280, h=800, **kw):
        ctx = b.new_context(viewport={'width': w, 'height': h}, accept_downloads=True, **kw); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'favicon' not in m.location.get('url', '') else None)
        pg.goto(base + 'editor/index.html'); pg.wait_for_timeout(500); return pg, errs
    def shot(pg, n):
        if shots: pg.wait_for_timeout(350); pg.screenshot(path=os.path.join(shots, n + '.png'))
    def xy(pg, x, y):   # a point on the plan, in squares from the top left
        v = pg.evaluate("(()=>{const r=document.getElementById('plan').getBoundingClientRect(),v=editor.view;return [r.left+v.x,r.top+v.y,v.z]})()"); return v[0] + x * v[2], v[1] + y * v[2]
    def click(pg, x, y, **kw): pg.mouse.click(*xy(pg, x, y), **kw); pg.wait_for_timeout(30)
    def drag(pg, *pts, button='left'):
        pg.mouse.move(*xy(pg, *pts[0])); pg.mouse.down(button=button)
        for q in pts[1:]: pg.mouse.move(*xy(pg, *q), steps=8)
        pg.mouse.up(button=button); pg.wait_for_timeout(40)
    edge = lambda pg, x, y, d: pg.evaluate("([x,y,d])=>RabMap.getEdge(editor.map,editor.storey,x,y,d)", [x, y, d])
    things = lambda pg: pg.evaluate("editor.map.storeys[editor.storey].things.map(t=>[t.kind,t.x,t.y,t.name])")
    tool = lambda pg, t: pg.click('#tools [data-tool=%s]' % t)

    pg, errs = page()
    check(pg.is_visible('#filebox'), 'first visit: the Files box is up'); shot(pg, '1-files'); pg.click('#newp')
    drag(pg, (3.5, 3.5), (7.5, 6.5)); check(edge(pg, 3, 4, 3) == '#' and edge(pg, 7, 6, 2) == '#' and edge(pg, 5, 5, 1) == '.', 'Room: walls round, open inside')
    pg.wait_for_timeout(300); check(any('cannot be reached' in q['text'] for q in pg.evaluate('editor.issues.map(q=>({text:q.text}))')), 'Check: a closed room is found')
    tool(pg, 'door'); click(pg, 5.5, 6.95); check(edge(pg, 5, 6, 2) == 'D' and edge(pg, 5, 7, 0) == 'D', 'Door: on both squares')
    pg.wait_for_timeout(300); check(pg.evaluate('editor.issues.length') == 0, 'Check: happy once there is a door')
    tool(pg, 'wall'); drag(pg, (10.1, 3.05), (13.9, 3.2)); check([edge(pg, x, 3, 0) for x in range(9, 15)] == ['.', '#', '#', '#', '#', '.'], 'Wall: a drag draws a straight run')
    drag(pg, (10.1, 3.05), (13.9, 3.2)); check(edge(pg, 11, 3, 0) == '.', 'Wall: the same drag takes it away'); pg.keyboard.press('Control+z'); check(edge(pg, 11, 3, 0) == '#', 'Undo is one step for a drag')
    pg.keyboard.press('Control+y'); check(edge(pg, 11, 3, 0) == '.', 'Redo')
    tool(pg, 'gate'); click(pg, 10.5, 10.05); check(edge(pg, 10, 10, 0) == 'G', 'Gate')
    tool(pg, 'floor'); pg.click('#panel .chips button:has-text("Water")'); drag(pg, (9.5, 13.5), (13.5, 13.5)); check(pg.evaluate("[9,10,11,12,13].every(x=>editor.map.surfaces[editor.map.storeys[0].surface[13*16+x]].ch==='~')"), 'Floor: painted without gaps')
    tool(pg, 'thing'); pg.click('#panel .chips button:has-text("Monster")'); click(pg, 5.5, 5.5); check(things(pg)[-1][:3] == ['monster', 5, 5], 'Thing: a monster')
    pg.click('#panel .chips button:has-text("Lever")'); click(pg, 12.5, 8.5); check('gate' in pg.inner_text('#hint'), 'Lever: asks what it works'); click(pg, 10.5, 10.5)
    check(pg.evaluate("JSON.stringify(editor.map.storeys[0].things.at(-1).target)") == '{"x":10,"y":10}', 'Lever: aimed at the gate'); shot(pg, '2-plan')
    tool(pg, 'look'); drag(pg, (5.5, 5.5), (6.5, 4.5)); check(things(pg)[0][1:3] == [6, 4], 'Select: drags a thing'); check('Monster' in pg.inner_text('#panel'), 'Select: shows it on the right')
    pg.keyboard.press('Delete'); check(len(things(pg)) == 1, 'Delete removes it'); pg.keyboard.press('Control+z'); check(len(things(pg)) == 2, 'and undo brings it back')
    tool(pg, 'erase'); click(pg, 6.5, 4.5); check(len(things(pg)) == 1, 'Erase: the thing first'); check(pg.evaluate('editor.map.storeys[0].surface[4*16+6]') == 1, 'and not the floor under it')
    v0 = pg.evaluate('editor.view.x'); drag(pg, (2, 2), (4, 2), button='right'); check(pg.evaluate('editor.view.x') > v0 + 20, 'Right drag moves the map')
    # advanced
    check(not pg.is_visible('#tools [data-tool=raise]'), 'Simple hides the height tools'); pg.click('#advb'); pg.click('#zfit')
    tool(pg, 'raise'); drag(pg, (1.5, 9.5), (4.5, 9.5)); click(pg, 4.5, 9.5); check(pg.evaluate('[1,2,3,4].map(x=>editor.map.storeys[0].floor[9*16+x]).join()') == '1,1,1,2', 'Raise: a drag lifts each square once')
    tool(pg, 'slope'); click(pg, 7.5, 9.12); check(pg.evaluate('editor.map.storeys[0].corners[9*16+7].join()') == '2,2,0,0', 'Slope: near a side makes a ramp')
    tool(pg, 'half'); drag(pg, (1.05, 11), (1.1, 13)); check(edge(pg, 1, 11, 3) == 'h' and edge(pg, 1, 12, 3) == 'h', 'Half wall: a run downwards')
    tool(pg, 'secret'); click(pg, 12.5, 11.05); tool(pg, 'diag'); click(pg, 13.5, 10.5); check(pg.evaluate("editor.map.storeys[0].diag[10*16+13]") == '/', 'Diagonal'); shot(pg, '3-advanced')
    # building in 3D
    pg.click('#v3'); pg.wait_for_timeout(700); shot(pg, '4-3d')
    at3 = lambda x, y, up=0: pg.evaluate("([x,y,up])=>{const o=editor.orbit,m=editor.map,b=(m.storeys[editor.storey].base||0)*m.step,q=o.V.toScreen(new THREE.Vector3(x*m.grid,b+up,y*m.grid)),r=o.V.canvas.getBoundingClientRect();return [q.x+r.left,q.y+r.top]}", [x, y, up])
    def drag3(a, b, button='left'):
        pg.mouse.move(*at3(*a)); pg.mouse.down(button=button); pg.mouse.move(*at3(*b), steps=8); pg.mouse.up(button=button); pg.wait_for_timeout(80)
    pg.evaluate("editor.openGame(RabMap.newGame(14,14))"); tool(pg, 'room'); drag3((3.5, 7.5), (6.5, 10.5)); check(edge(pg, 3, 9, 3) == '#' and edge(pg, 6, 10, 2) == '#' and edge(pg, 7, 8, 1) == '.', '3D: a drag builds a room')
    tool(pg, 'raise'); x, y = at3(10.5, 9.5); pg.mouse.move(x, y); pg.mouse.down(); pg.mouse.move(x, y - 60, steps=6); pg.mouse.up(); pg.wait_for_timeout(80); check(pg.evaluate('editor.map.storeys[0].floor[9*14+10]') == 4, '3D: the floor is pulled up'); pg.keyboard.press('Control+z'); check(pg.evaluate('editor.map.storeys[0].floor[9*14+10]') == 0, '3D: one undo for a pull')
    tool(pg, 'room'); drag3((15.2, 3.5), (11.5, 5.5)); check(edge(pg, 11, 4, 3) == '#' and edge(pg, 13, 5, 2) == '#', '3D: a drag that starts just off the map still builds'); pg.keyboard.press('Control+z')
    v0 = pg.evaluate('editor.orbit.at.theta'); drag3((10, 9), (12, 9), 'right'); check(pg.evaluate('editor.orbit.at.theta') != v0, '3D: the right button turns the view')
    # stairs, storeys, areas, pieces
    pg.click('#v2'); tool(pg, 'door'); click(pg, 3.05, 8.5); tool(pg, 'stairs'); drag(pg, (10.5, 11.5), (10.5, 9.5)); check(pg.evaluate('editor.map.storeys.length') == 2 and pg.evaluate('editor.map.storeys[0].stair[11*14+10]') == 1, 'Stairs: dragged out, with a new storey at the top')
    pg.wait_for_timeout(300); check(pg.evaluate('editor.issues.length') == 0, 'Stairs: the checker can walk up them %s' % pg.evaluate('editor.issues.map(q=>q.text)'))
    pg.click('#strip button:has-text("Storey 1")'); check(pg.evaluate('editor.storey') == 1, 'Storeys: the list switches'); tool(pg, 'room'); drag(pg, (7.5, 4.5), (12.5, 7.5)); shot(pg, '5-storey')
    pg.click('#strip button:has-text("+ Below")'); check(pg.evaluate("editor.map.storeys.length+'/'+editor.storey+'/'+editor.game.start.storey+'/'+editor.map.storeys[0].base") == '3/0/1/-12', 'Storeys: one underneath, and the start stays where it was')
    pg.keyboard.press('Control+z'); check(pg.evaluate('editor.map.storeys.length') == 2, 'Storeys: undo'); pg.evaluate("editor.setStorey(0)")
    tool(pg, 'area'); click(pg, 4.5, 8.5); check(pg.evaluate('JSON.stringify([editor.area.x0,editor.area.y0,editor.area.x1,editor.area.y1])') == '[3,7,6,10]', 'Area: one click picks the room'); pg.click('#panel button:has-text("Copy")'); check(pg.evaluate('editor.piece.w+"x"+editor.piece.h') == '4x4', 'Area: copied'); click(pg, 4.5, 3.5); check(edge(pg, 2, 2, 3) == 'D' and edge(pg, 2, 3, 3) == '#' and edge(pg, 5, 4, 2) == '#', 'Area: pasted with its walls')
    pg.keyboard.press('Escape'); tool(pg, 'area'); drag(pg, (2.5, 1.5), (5.5, 4.5)); drag(pg, (3.5, 2.5), (9.5, 3.5)); check(edge(pg, 8, 3, 3) == 'D' and edge(pg, 8, 4, 3) == '#' and pg.evaluate('editor.map.storeys[0].surface[2*14+3]') == 0, 'Area: dragged to another place'); pg.keyboard.press('Control+z')
    pg.keyboard.press('Escape'); tool(pg, 'piece'); pg.click('#panel button:has-text("Tower")'); shot(pg, '5-pieces'); click(pg, 11.5, 2.5); check(pg.evaluate('editor.map.storeys.length') == 3, 'Pieces: a tower brings its storeys'); pg.keyboard.press('r'); pg.click('#vb'); pg.wait_for_timeout(600); shot(pg, '5-both'); pg.click('#v2')
    pg.evaluate("editor.openGame(RabMap.newGame(16,16))")
    pg.click('#tabs [data-t=map]'); pg.click('text=Add a map'); check(pg.evaluate('editor.game.maps.length') == 2, 'Maps: added'); pg.click('#tabs [data-t=map]'); pg.locator('#panel label:has-text("South edge") select').select_option(index=1)
    check(pg.evaluate("editor.game.maps[0].links.north===editor.map.id"), 'Links are made both ways'); pg.wait_for_timeout(300); pg.click('#tabs [data-t=check]'); shot(pg, '6-check'); check('walled off' in pg.inner_text('#panel'), 'Check: the walled edge is told')
    # files: out, in, and after a reload
    pg.wait_for_timeout(600); g0 = pg.evaluate("JSON.stringify(Object.keys(RabMap.exportFiles(editor.game)).length)+editor.game.name"); files = pg.evaluate("RabMap.exportFiles(editor.game)")
    pg.click('#files')
    with pg.expect_download() as d: pg.click('#exp')
    f = d.value.path(); path = str(f) + '.zip'; os.rename(f, path); pg.set_input_files('#imp', path); pg.wait_for_timeout(500)
    if pg.is_visible('#report'): pg.click('#report [data-shut]')
    check(pg.evaluate("RabMap.exportFiles(editor.game)") == files, 'Saved out as a zip and opened again: the same game')
    pg.wait_for_timeout(600); n = pg.evaluate('editor.game.id'); pg.reload(); pg.wait_for_timeout(600); check(pg.evaluate('editor.game.id') == n and not pg.is_visible('#filebox'), 'After a reload it carries on where you were')
    pg.set_input_files('#imp', files=[{'name': 'bad.zip', 'mimeType': 'application/zip', 'buffer': b'not a zip'}]); pg.wait_for_timeout(200); check(pg.is_visible('#report'), 'A broken file is explained'); pg.click('#report [data-shut]')
    check(not errs, 'no page errors %s' % errs[:3])

    # the sample game and test play
    pg, errs = page(); pg.click('#sample'); pg.wait_for_timeout(600); check(pg.evaluate('editor.game.maps.length') > 1, 'The sample game opens')
    if pg.is_visible('#report'): shot(pg, '7-notes'); pg.click('#report [data-shut]')
    shot(pg, '7-sample'); pg.click('#playb'); pg.wait_for_timeout(1500); shot(pg, '8-play'); a = pg.evaluate('editor.player.at.y+editor.player.at.x'); pg.keyboard.down('w'); pg.wait_for_timeout(700); pg.keyboard.up('w')
    check(pg.evaluate('editor.player.at.y+editor.player.at.x') != a, 'Play: W walks'); pg.keyboard.press('Escape')
    if pg.is_visible('#play'): pg.keyboard.press('Escape')
    check(not pg.is_visible('#play'), 'Play: Esc comes back')
    # a made-up course: lever, gate, step, ramp, half wall, diagonal, key, teleport, next map
    course = """(o=>{const E=RabMap,P=E.newGame(12,12),m=P.maps[0],T=m.storeys[0].things;P.start={map:m.id,storey:0,x:1,y:10,facing:'north'};E.setEdge(m,0,1,8,0,'G');T.push({x:1,y:9,kind:'lever',name:'Lever',target:{x:1,y:8}});
      E.raise(m,0,1,6,2);E.raise(m,0,1,5,4);E.raise(m,0,1,4,8);for(let y=0;y<12;y++)E.setEdge(m,0,1,y,1,'#');E.setEdge(m,0,1,3,0,'h');E.setEdge(m,0,1,3,1,'.');
      m.storeys.push(E.storeyOf('up',20,144,0));E.room(m,1,4,4,8,8,1);T.push({x:3,y:3,kind:'teleport',name:'T',tx:5,ty:7,ts:1});const n=E.newMap('Next',8,8);n.style='outdoor';P.maps.push(n);m.storeys[1].things.push({x:5,y:5,kind:'doorway',ask:'On?',to:n.id,tx:3,ty:3,ts:0});editor.openGame(P);editor.play(P.start);})()"""
    at = lambda: pg.evaluate('(a=>[a.map.name,a.storey,Math.floor(a.x),Math.floor(a.y),+a.h.toFixed(2)])(editor.player.at)')
    def walk(key, ms):   # this browser draws slowly, so a long walk goes on until something stops it
        pg.keyboard.down(key); pg.wait_for_timeout(ms); was = None
        for _ in range(24 if ms > 2000 else 0):
            now = pg.evaluate('[editor.player.at.x,editor.player.at.y]')
            if now == was: break
            was = now; pg.wait_for_timeout(500)
        pg.keyboard.up(key); pg.wait_for_timeout(250)
    pg.evaluate(course); pg.wait_for_timeout(300); walk('w', 1500); check('lever' in pg.inner_text('#msg').lower(), 'Play: the lever asks'); pg.click('#msg .b button >> nth=0'); pg.wait_for_timeout(100); check('grind' in pg.inner_text('#msg'), 'Play: the gate opens'); pg.click('#msg .b button')
    walk('w', 4500); check(at()[:4] == ['First map', 0, 1, 5] and at()[4] == 1.0, 'Play: up two small steps, stopped by a high one %s' % at())
    pg.evaluate("RabMap.tilt(editor.map,0,1,4,3,0)"); pg.evaluate("(()=>{const m=editor.map;m.storeys[0].floor[4*12+1]=0;m.storeys[0].corners={[4*12+1]:[8,8,4,4]};RabMap.raise(m,0,1,3,8);m.storeys[0].ceiling.fill(20)})()"); walk('w', 4500); check(at()[2:] == [1, 3, 2.0], 'Play: up a ramp, stopped by a half wall %s' % at())
    pg.evaluate('editor.player.turn(Math.PI/2)'); walk('w', 2600); r = at(); check(r[1] == 1 or r[2] > 1, 'Play: down the drop and on %s' % r); check(not errs, 'no page errors %s' % errs[:3]); shot(pg, '9-course')

    # up real stairs to a balcony, back over the edge, and under the balcony
    pg.evaluate("""(()=>{const E=RabMap,P=E.newGame(12,14),m=P.maps[0];E.stairs(P,m,0,{x:5,y:11},{x:5,y:8});for(let y=1;y<8;y++)m.storeys[1].surface[E.at(m,5,y)]=1;for(let i=0;i<m.storeys[0].ceiling.length;i++)if(!m.storeys[1].surface[i])m.storeys[0].ceiling[i]=22;E.setEdge(m,1,5,1,0,'#');P.start={map:m.id,storey:0,x:5,y:12,facing:'north'};editor.openGame(P);editor.play(P.start);})()"""); pg.wait_for_timeout(300)
    walk('w', 4200); r = at(); check(r[1] == 1 and r[2] == 5 and r[3] == 1 and r[4] == 3.0, 'Play: up the stairs onto the storey above %s' % r); shot(pg, '9-balcony')
    pg.evaluate("editor.player.turn(Math.PI/2)"); walk('w', 1500); r = at(); check(r[1] == 0 and r[4] == 0, 'Play: off the edge, down to the floor below %s' % r)
    pg.click('#mini', position={'x': 95 + (5.5 - 6) * 13.4, 'y': 5 + 1.5 * 13.4}); pg.wait_for_timeout(300)
    for _ in range(40):
        if not pg.evaluate('editor.player.walking'): break
        pg.wait_for_timeout(500)
    print('      walked to', at())
    pg.evaluate("editor.play(editor.game.start)"); pg.wait_for_timeout(300); check(pg.evaluate("editor.player.walkTo(5,2,1)"), 'Play: a way is found up the stairs')
    for _ in range(60):
        if not pg.evaluate('editor.player.walking'): break
        pg.wait_for_timeout(500)
    r = at(); check(r[1:4] == [1, 5, 2], 'Play: and walked by itself %s' % r); pg.evaluate("editor.play({...editor.game.start,x:7,y:4})"); pg.wait_for_timeout(300)
    pg.evaluate("editor.player.turn(-Math.PI/2)"); walk('w', 2600); r = at(); check(r[1] == 0 and r[2] < 5, 'Play: back underneath it %s' % r); check(not errs, 'no page errors %s' % errs[:3]); pg.keyboard.press('Escape')

    # real light in the test play, and lights that can be placed
    pg, errs = page(); pg.click('#newp'); pg.wait_for_timeout(200)
    pg.evaluate("(()=>{const S=editor.map.storeys[0];S.things.push({x:3,y:3,kind:'lamp',name:'torch'},{x:6,y:5,kind:'lamp',name:'crystal'});editor.play({...editor.game.start});})()"); pg.wait_for_timeout(500)
    check(pg.evaluate('editor.player.lit') is False, 'Play: plain light to begin with'); shot(pg, 'c-plain'); pg.click('#lightb'); pg.wait_for_timeout(1500)
    check(pg.evaluate('editor.player.lit&&editor.player.V.looks.lights.length') == 2, 'Play: the Light button lights both lamps'); shot(pg, 'c-light'); pg.keyboard.press('l'); pg.wait_for_timeout(300)
    check(pg.evaluate('!editor.player.lit&&!editor.player.V.looks.on'), 'Play: and L puts it back'); pg.keyboard.press('Escape'); check(not errs, 'Light: no page errors %s' % errs[:3])

    # the three large maps, and a phone
    for i, name in enumerate(['roa2', 'xeen', 'thunder'], 1):   # the first card is Cinderfall, whose Play opens the game itself (tests/editor_ascension_page.py)
        pg, errs = page(); pg.click('#demos button >> nth=%d' % i); pg.wait_for_timeout(900); shot(pg, 'a-' + name); pg.click('#v3'); pg.wait_for_timeout(1200); shot(pg, 'a-' + name + '-3d'); pg.click('#playb'); pg.wait_for_timeout(900)
        check(pg.is_visible('#play') and not errs, name + ': plan, 3D and play %s' % errs[:2]); shot(pg, 'a-' + name + '-play')
    pg, errs = page(390, 780, has_touch=True, is_mobile=True); shot(pg, 'b-phone-files'); pg.tap('#newp'); pg.wait_for_timeout(200); tool(pg, 'thing'); pg.touchscreen.tap(*xy(pg, 5.5, 5.5)); pg.wait_for_timeout(150); check(len(things(pg)) == 1, 'Phone: a tap places a thing'); shot(pg, 'b-phone')
    pg.tap('#more'); check(pg.is_visible('#side'), 'Phone: the panel slides up'); shot(pg, 'b-phone-panel'); check(pg.evaluate('document.documentElement.scrollWidth<=innerWidth&&document.getElementById("playb").getBoundingClientRect().right<=innerWidth'), 'Phone: nothing runs off the side')
    pg.tap('#shut'); pg.tap('#playb'); pg.wait_for_timeout(700); check(pg.is_visible('#touch'), 'Phone: buttons to walk with'); shot(pg, 'b-phone-play'); check(not errs, 'Phone: no page errors %s' % errs[:3])
    # games from the older builder
    ctx = b.new_context(); pg = ctx.new_page(); pg.goto(base + 'docs/MASTER-RULES.md')
    pg.goto(base + 'editor/index.html'); pg.evaluate("(()=>{const o=RabMap.toOld(RabMap.newGame(10,10));o.id='g1';o.name='Old one';localStorage.clear();localStorage.setItem('rabblings-builder',JSON.stringify({g1:o}));localStorage.setItem('rabblings-builder:last','g1');})()"); pg.goto(base + 'builder/index.html'); pg.wait_for_url('**/editor/index.html'); pg.wait_for_timeout(900)
    check(pg.evaluate('editor.game.name') == 'Old one' and pg.evaluate("!!localStorage.getItem('rabblings-builder')"), 'A game from the older builder opens, and its old copy stays')
    b.close()
print('%d failed: %s' % (len(fails), fails) if fails else 'all passed'); sys.exit(1 if fails else 0)
