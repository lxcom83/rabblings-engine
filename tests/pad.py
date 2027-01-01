"""Game controllers (input/pad.js) with a pretend controller: the engine menu, the Kilnworks demo and the map editor's test play.
No game files needed.

    python3 tests/pad.py <three.min.js r128>

Three.js normally comes from cdnjs; the test serves a local copy instead.
"""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
three = sys.argv[1]
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
base = 'http://127.0.0.1:%d/' % srv.server_port

MOCK = """
window.__pad={id:'Test Controller (STANDARD GAMEPAD)',index:0,connected:false,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0,touched:false})),timestamp:0};
navigator.getGamepads=()=>[window.__pad.connected?window.__pad:null,null,null,null];
window.__b=(i,v)=>{__pad.buttons[i]={pressed:!!v,value:v?1:0,touched:!!v};};
window.__connect=()=>{__pad.connected=true;dispatchEvent(Object.assign(new Event('gamepadconnected'),{gamepad:__pad}));};
"""
fails = []
def check(ok, what):
    print(('ok    ' if ok else 'FAIL  ') + what)
    if not ok: fails.append(what)

with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    def page(**kw):
        ctx = b.new_context(viewport={'width': 1000, 'height': 760}, **kw); ctx.add_init_script(MOCK); pg = ctx.new_page()
        pg.route('https://cdnjs.cloudflare.com/**', lambda r: r.fulfill(path=three, content_type='application/javascript'))
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); return pg, errs
    def tap(pg, i):
        pg.evaluate('__b(%d,1)' % i); pg.wait_for_timeout(150); pg.evaluate('__b(%d,0)' % i); pg.wait_for_timeout(150)
    def stick(pg, ax, v, ms):
        pg.evaluate('__pad.axes[%d]=%s' % (ax, v)); pg.wait_for_timeout(ms); pg.evaluate('__pad.axes[%d]=0' % ax); pg.wait_for_timeout(150)

    # the engine menu: the d-pad moves between buttons, View opens the setup panel
    pg, errs = page()
    pg.goto(base + 'index.html'); pg.evaluate('localStorage.clear()'); pg.wait_for_timeout(500); pg.evaluate('__connect()'); pg.wait_for_timeout(300)
    f = lambda: pg.evaluate("(document.querySelector('.rabpad-focus')||{}).textContent")
    a = f(); tap(pg, 13); check(f() != a and f(), 'menu: d-pad down moves the highlight (%s -> %s)' % (a, f()))
    tap(pg, 8); pg.wait_for_timeout(200); check(pg.evaluate("getComputedStyle(document.getElementById('rabpad')).display") == 'flex', 'menu: View opens Controls')
    tap(pg, 1); check(pg.evaluate("getComputedStyle(document.getElementById('rabpad')).display") == 'none', 'menu: B closes Controls')
    check(not errs, 'menu: no page errors %s' % errs)

    # the Kilnworks demo, on a touch screen: buttons hide while the controller is on
    pg, errs = page(has_touch=True, is_mobile=True)
    pg.goto(base + 'ascension/demo/index.html'); pg.evaluate('localStorage.clear()')
    for i in range(40):
        pg.wait_for_timeout(300)
        if pg.evaluate("!document.getElementById('go').disabled"): break
    touch = lambda: pg.evaluate("getComputedStyle(document.getElementById('touch')).display")
    check(touch() == 'flex', 'demo: touch buttons show on a touch screen')
    pg.evaluate('__connect()'); pg.wait_for_timeout(300)
    check(touch() == 'none', 'demo: touch buttons hide while a controller is connected (Auto)')
    tap(pg, 0); pg.wait_for_timeout(400); check(pg.evaluate('demo.running'), 'demo: A on the start card plays')
    y0 = pg.evaluate('demo.P.y'); stick(pg, 1, -1, 900); check(abs(pg.evaluate('demo.P.y') - y0) > 2, 'demo: left stick walks')
    w0 = pg.evaluate('demo.P.yaw'); stick(pg, 2, 1, 300); check(pg.evaluate('demo.P.yaw') < w0, 'demo: right stick looks')
    pg.evaluate('__b(7,1)'); pg.wait_for_timeout(100); fired = pg.evaluate('demo.firing'); pg.evaluate('__b(7,0)'); pg.wait_for_timeout(100)
    check(fired and not pg.evaluate('demo.firing'), 'demo: RT casts while held')
    pg.evaluate("RabPad.setInputPref('on',false)"); check(touch() == 'flex', 'demo: touch buttons can be set to always show')
    check(pg.evaluate("localStorage.getItem('rabinput')") == '{"touch":"on"}', 'demo: the choice is kept for every game')
    pg.evaluate("RabPad.setInputPref('off',true)"); check(touch() == 'none' and pg.evaluate("localStorage.getItem('rabinput:ascension')") == '{"touch":"off"}', 'demo: or for this game only')
    # remap: Next spell to Y
    pg.evaluate("RabPad.openSetup('pad')"); pg.wait_for_timeout(200)
    pg.evaluate("document.querySelectorAll('.rabpad-focus').forEach(e=>e.classList.remove('rabpad-focus'));document.querySelector('#rabpad [data-k=cnext]').classList.add('rabpad-focus')")
    tap(pg, 0); pg.wait_for_timeout(100); tap(pg, 3); pg.wait_for_timeout(100)
    check(pg.evaluate('RabPad.prefs.binds.next') == ['b3'], 'demo: Next spell moved to Y')
    tap(pg, 1); s0 = pg.evaluate('demo.P.spell'); tap(pg, 3); check(pg.evaluate('demo.P.spell') != s0, 'demo: Y now changes spell')
    check(not errs, 'demo: no page errors %s' % errs)

    # the map editor: the controller only plays during test play
    pg, errs = page()
    pg.goto(base + 'editor/index.html'); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(800); pg.evaluate('__connect()')
    pg.click('#sample'); pg.wait_for_timeout(600); pg.click('#playb'); pg.wait_for_timeout(800)
    for i in range(6):
        if pg.evaluate("getComputedStyle(document.querySelector('#play #msg')).display!=='none'"): tap(pg, 0)
        pg.wait_for_timeout(150)
    s0 = pg.screenshot(); stick(pg, 1, -1, 900); check(pg.screenshot() != s0, 'editor: left stick walks in test play')
    seen = pg.is_visible('#play #msg')   # the walk ends at a sign: A closes its words
    if seen: tap(pg, 0); pg.wait_for_timeout(200); check(not pg.is_visible('#play #msg'), 'editor: A closes a sign')
    tap(pg, 9); pg.wait_for_timeout(200); check(pg.evaluate("document.getElementById('play').style.display") == 'none', 'editor: Menu goes back to the editor')
    check(not errs, 'editor: no page errors %s' % errs)
    b.close()
print('%d failed' % len(fails) if fails else 'all passed'); sys.exit(1 if fails else 0)
