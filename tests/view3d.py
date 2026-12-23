"""Runs tests/view3d.html headless: python3 tests/view3d.py (serves the repo itself on a free port)."""
import http.server,threading,os,sys,functools
from playwright.sync_api import sync_playwright
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Quiet(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root))
threading.Thread(target=srv.serve_forever,daemon=True).start()
with sync_playwright() as pw:
  b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  p=b.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)))
  p.goto('http://127.0.0.1:%d/tests/view3d.html'%srv.server_port);p.wait_for_function('()=>window.RESULT',timeout=30000)
  r=p.evaluate('()=>RESULT');b.close()
bad=[x for x in r if x.startswith('FAIL')]+errs
print('\n'.join(r+errs));print('view3d: '+('all %d passed'%len(r) if not bad else '%d failed'%len(bad)));sys.exit(1 if bad else 0)
