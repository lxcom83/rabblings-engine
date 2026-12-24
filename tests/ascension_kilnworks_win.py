"""The first demo, Kilnworks, can still be won: all five crystals count and the rift lets the player through.

    python3 tests/ascension_kilnworks_win.py
"""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
fails = []
def check(ok, what):
    print(('ok    ' if ok else 'FAIL  ') + what)
    if not ok: fails.append(what)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'])
    pg = b.new_context(viewport={'width': 1000, 'height': 650}).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://127.0.0.1:%d/ascension/demo/index.html' % srv.server_port); pg.wait_for_function('window.demo', timeout=30000)
    pg.click('#go'); pg.wait_for_timeout(300); ev = pg.evaluate; ev('demo.hold(true)')
    check(not ev('demo.OURS') and ev('demo.need') == 5, 'Kilnworks needs five crystals')
    ev("(()=>{const P=demo.P;for(const f of demo.foes)f.dead=true;window.got=[];for(const it of demo.items.filter(q=>q.kind==='crystal')){P.x=it.x;P.y=it.y;P.z=it.z;P.hp=100;demo.step(1/60);got.push(P.crystals.size);}})()")
    check(ev('got') == [1, 2, 3, 4, 5], 'each crystal taken counts: %s' % ev('got'))
    check(ev("[...document.querySelectorAll('#cr img.got')].length") == 5, 'and all five show as found')
    ev("(()=>{const P=demo.P,r=demo.items.find(q=>q.kind==='rift');P.x=r.x;P.y=r.y;P.z=r.z;demo.step(1/60);})()")
    check(ev('demo.P.won') and 'rift opens' in pg.inner_text('#over'), 'and the rift lets the player through')
    check(not errs, 'no errors on the page: ' + '; '.join(errs[:3])); b.close()
print('Kilnworks win: %s' % ('all checks passed' if not fails else '%d FAILED' % len(fails)))
sys.exit(1 if fails else 0)
