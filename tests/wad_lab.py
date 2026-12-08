"""Walks the Ascension Map Lab in a browser with the hand-made test WADs.

    node tests/wad_fixture.js <dir>
    python3 tests/wad_lab.py <dir> <three.min.js r128> [out dir for screenshots]

Three.js normally comes from cdnjs; the test serves a local copy instead.
"""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
wads, three = sys.argv[1], sys.argv[2]
out = sys.argv[3] if len(sys.argv) > 3 else wads

srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT))
srv.RequestHandlerClass.log_message = lambda *a: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:%d/import/doom/wadlab.html' % srv.server_port

fails = []
def check(ok, msg):
    print(('ok   ' if ok else 'FAIL ') + msg)
    if not ok: fails.append(msg)

with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    for name in ['test-doom.wad', 'test-hexen.wad', 'test-udmf.wad']:
        pg = b.new_page(viewport={'width': 960, 'height': 600})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.route('https://cdnjs.cloudflare.com/**', lambda r: r.fulfill(path=three, content_type='application/javascript'))
        pg.goto(url)
        data = list(open(os.path.join(wads, name), 'rb').read())
        pg.evaluate('([n,d]) => lab.loadBytes(n, new Uint8Array(d))', [name, data])
        pg.wait_for_timeout(300)
        tag = name[5:-4]
        pg.evaluate('lab.place(100,100,45)')
        pg.wait_for_timeout(200)
        if tag == 'doom': pg.screenshot(path=os.path.join(out, 'lab-start.png'))
        # walk to the door and open it
        pg.evaluate('lab.place(470,256,0)')
        pg.wait_for_timeout(100)
        pg.evaluate('lab.use()')
        pg.wait_for_timeout(1800)
        st = pg.evaluate('lab.state()')
        check(st['door']['ceil'] > 100, tag + ': door opened (ceiling %s)' % st['door']['ceil'])
        if tag == 'doom': pg.screenshot(path=os.path.join(out, 'lab-door.png'))
        # pick up the blue key (doom and udmf use Doom key numbers)
        pg.evaluate('lab.place(440,440,0)')
        pg.wait_for_timeout(200)
        if tag != 'hexen':
            check('blue' in pg.evaluate('lab.state()')['keys'], tag + ': picked up the blue ward-stone')
        # into room B through the door, look at the sky and the lift platform
        pg.evaluate('lab.place(700,250,0)')
        pg.wait_for_timeout(200)
        st = pg.evaluate('lab.state()')
        check(st['z'] == 32, tag + ': standing on room B floor (z %s)' % st['z'])
        if tag == 'doom': pg.screenshot(path=os.path.join(out, 'lab-roomB.png'))
        # exit switch
        pg.evaluate('lab.place(990,256,0)')
        pg.wait_for_timeout(100)
        pg.evaluate('lab.use()')
        pg.wait_for_timeout(200)
        check(pg.evaluate('lab.state()')['done'], tag + ': exit switch finishes the map')
        check(not errs, tag + ': no page errors ' + '; '.join(errs))
        pg.close()
    b.close()
srv.shutdown()
print('FAILED: %d' % len(fails) if fails else 'all lab checks passed')
sys.exit(1 if fails else 0)
