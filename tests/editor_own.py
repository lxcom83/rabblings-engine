"""The map editor opening the player's own games in a real browser: python3 tests/editor_own.py <screenshots folder> <file or folder> [...]"""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); out = sys.argv[1]; fails = 0
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    for src in sys.argv[2:]:
        pg = b.new_page(viewport={'width': 1280, 'height': 800}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://127.0.0.1:%d/editor/index.html' % srv.server_port); pg.wait_for_timeout(600); pg.set_input_files('#gamedir' if os.path.isdir(src) else '#gamefile', src)
        pg.wait_for_selector('#report .chips button', timeout=120000); n = pg.locator('#report .chips button').count(); name = os.path.basename(src).replace(' ', '_').replace('.', '_'); pg.screenshot(path='%s/own-%s-list.png' % (out, name))
        pg.locator('#report .chips button').nth(min(2, n - 1)).click(); pg.wait_for_timeout(2500); pg.screenshot(path='%s/own-%s.png' % (out, name)); pg.click('#playb'); pg.wait_for_timeout(1500); pg.screenshot(path='%s/own-%s-play.png' % (out, name))
        ok = pg.is_visible('#play') and not errs; fails += not ok; print('ok   ' if ok else 'FAIL ', src, n, 'maps', errs[:2])
sys.exit(1 if fails else 0)
