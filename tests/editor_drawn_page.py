"""The map editor's Draw tool in a real browser: making, joining, changing and splitting rooms of any shape, the 3D view,
test play, undo and saving. No game files needed.

    python3 tests/editor_drawn_page.py [folder for screenshots]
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
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 800}); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'favicon' not in m.location.get('url', '') else None)
    pg.goto(base + 'editor/index.html'); pg.wait_for_timeout(500); pg.click('#newp'); pg.keyboard.press('1'); pg.wait_for_timeout(200)
    def shot(n):
        if shots: pg.wait_for_timeout(350); pg.screenshot(path=os.path.join(shots, n + '.png'))
    def xy(x, y):
        v = pg.evaluate("(()=>{const r=document.getElementById('plan').getBoundingClientRect(),v=editor.view;return [r.left+v.x,r.top+v.y,v.z]})()"); return v[0] + x * v[2], v[1] + y * v[2]
    def click(x, y, **kw): pg.mouse.click(*xy(x, y), **kw); pg.wait_for_timeout(40)
    def drag(*pts):
        pg.mouse.move(*xy(*pts[0])); pg.mouse.down()
        for q in pts[1:]: pg.mouse.move(*xy(*q), steps=8)
        pg.mouse.up(); pg.wait_for_timeout(60)
    rooms = lambda: pg.evaluate('editor.map.drawn?editor.map.drawn.rooms.length:0')
    at = lambda x, y: pg.evaluate('([x,y])=>RabDrawn.locate(editor.map,x,y)', [x, y])
    mode = lambda t: pg.click('#panel .chips button:text-is("%s")' % t)
    # start from an empty plan, so the drawn rooms are all there is
    pg.evaluate("(()=>{const m=editor.map;for(let y=0;y<m.size[1];y++)for(let x=0;x<m.size[0];x++)RabMap.clearSquare(m,0,x,y);})()")
    pg.click('#tools [data-tool=draw]'); check('Draw rooms' in pg.inner_text('#panel'), 'the Draw tool opens its panel')
    for c in [(2, 2), (8, 2), (9, 5), (6, 8), (2, 6)]: click(*c)
    check(rooms() == 0 and pg.evaluate('editor.draw.state.path.length') == 5, 'corners are placed one click at a time'); shot('d1-making')
    click(2, 2); check(rooms() == 1 and at(5, 4) == 0, 'clicking the first corner again closes the room')
    for c in [(9, 5), (13, 5), (13, 9), (6, 8)]: click(*c)
    pg.keyboard.press('Enter'); check(rooms() == 2 and at(11, 7) == 1, 'Enter closes a room, here one drawn against the first')
    check(pg.evaluate("(()=>{const S=RabDrawn.sides(editor.map);return S.list.filter(s=>S.across(s.a,s.b)>=0).length})()") == 2, 'the two rooms share a side')
    pg.keyboard.press('Control+z'); check(rooms() == 1, 'undo takes the second room away'); pg.keyboard.press('Control+y'); check(rooms() == 2, 'and redo brings it back')
    click(3, 3); click(4, 3); click(4, 4); click(3, 4); click(3, 3); check(rooms() == 3 and at(3.5, 3.5) == 2, 'a room drawn inside another stands as its own room')
    click(4, 1); click(12, 4); click(4, 7); click(4, 1); check(rooms() == 3 and pg.is_visible('#toast'), 'an outline that cuts across walls is refused, in words: ' + pg.inner_text('#toast')[:60])
    # shapes
    mode('Shapes'); pg.click('#panel .chips button:text-is("Round")'); click(12, 13); check(rooms() == 4 and pg.evaluate('editor.map.drawn.rooms[3].pts.length') == 12, 'a round room drops in from Shapes')
    # change
    mode('Change'); n0 = pg.evaluate('JSON.stringify(editor.map.drawn.points)')
    drag((8, 2), (8.5, 1)); check(pg.evaluate('RabDrawn.pointAt(editor.map,8.5,1)') >= 0 and at(8.2, 1.6) == 0, 'a corner drags to a new place')
    pg.keyboard.press('Control+z'); check(pg.evaluate('JSON.stringify(editor.map.drawn.points)') == n0, 'and one undo puts it back')
    click(7.5, 6.5); check('This side' in pg.inner_text('#panel'), 'clicking a side shows what it is')
    pg.click('#panel .chips button:text-is("Door")'); check(pg.evaluate("Object.values(editor.map.drawn.walls).join()") == 'door', 'a shared side becomes a door')
    click(5, 5); check('Floor height' in pg.inner_text('#panel'), 'clicking a room shows its heights')
    pg.click('#panel .chips button:text-is("Raise one step")'); check(pg.evaluate('editor.map.drawn.rooms[0].floor') == 1, 'a room is raised a step from the panel')
    # split
    mode('Split'); click(13, 6); click(9.5, 5.5); check(rooms() == 4, 'a split that has not reached the far wall is not made yet')
    pg.keyboard.press('Escape'); click(13, 7); click(7.75, 8.25); check(rooms() == 5, 'a line from wall to wall cuts a room in two'); shot('d2-plan')
    # start in a drawn room, look in 3D, and walk
    pg.click('#tools [data-tool=start]'); click(5.5, 5.5); pg.wait_for_timeout(500); check(pg.evaluate('editor.game.start.x') == 5 and not any('solid rock' in q for q in pg.evaluate('editor.issues.map(q=>q.text)')), 'the party can start in a drawn room')
    pg.keyboard.press('3'); pg.wait_for_timeout(900); shot('d3-3d'); check(not errs, 'the 3D view shows drawn rooms without an error ' + str(errs[:2]))
    pg.keyboard.press('1'); pg.click('#playb'); pg.wait_for_timeout(1200); check(pg.is_visible('#play'), 'test play begins in a drawn room')
    a0 = pg.evaluate('editor.player.at'); check(pg.evaluate('editor.player.at.h') > 0.2, 'standing on the raised floor (%.2f m)' % a0['h'])
    pg.keyboard.down('KeyW'); pg.wait_for_timeout(700); pg.keyboard.up('KeyW'); a1 = pg.evaluate('editor.player.at'); check(a1['y'] < a0['y'] - .3, 'W walks forward (%.2f to %.2f)' % (a0['y'], a1['y']))
    pg.keyboard.down('KeyW'); pg.wait_for_timeout(2500); pg.keyboard.up('KeyW'); a2 = pg.evaluate('editor.player.at'); check(2.0 < a2['y'] < 2.6, 'and the far wall stops the walker (y %.2f)' % a2['y']); shot('d4-play')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    # saved with the game, and still there after a reload
    pg.wait_for_timeout(700); pg.reload(); pg.wait_for_timeout(800); check(rooms() == 5, 'the drawn rooms are still there after the page is reloaded')
    check(not errs, 'no errors on the page ' + str(errs[:3]))
print('\n%d problem(s)' % len(fails) if fails else '\nmap editor drawn rooms page: all checks passed'); sys.exit(1 if fails else 0)
