"""The Rules download on every game's loading screen (ui/loadscreen.js, import/zip.js, rulesets/index.json), in a real browser.
     python3 tests/rules_page.py
   Needs playwright with chromium. No game files are needed: each game's page is opened, its loading screen must show a
   Rules button with a hover popup, and the zip it downloads must hold that game's own ruleset files and nothing else."""
import functools,http.server,threading,sys,os,json,zipfile,io
from playwright.sync_api import sync_playwright
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
IX=json.load(open(os.path.join(ROOT,'rulesets','index.json')))['games']
PAGES=[('redbaron/index.html',['redbaron']),('doom/index.html',['doom']),('quarantine/index.html',['quarantine']),('thunder/index.html',['thunderscape']),
       ('underworld/index.html',['underworld']),('xeen/index.html',['xeen','xeen-swords']),('roa2/roa2lab.html?game=1',['startrail'])]
n=0;bad=0
def check(ok,what):
    global n,bad;n+=1
    if not ok: bad+=1;print('FAIL  '+what)
    elif '-v' in sys.argv: print('ok    '+what)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    for page,folders in PAGES:
        ctx=b.new_context(accept_downloads=True,viewport={'width':1000,'height':800});pg=ctx.new_page();errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
        pg.goto('http://127.0.0.1:%d/%s'%(srv.server_port,page));pg.wait_for_selector('.rab-load .rl-rulesbtn',timeout=20000)
        btn=pg.locator('.rab-load .rl-rulesbtn').first;label=btn.inner_text();tip=btn.get_attribute('title') or ''
        check(label=='Rules' and len(tip)>30,page+': a Rules button, a word, with its hover popup ('+label+')')
        with pg.expect_download(timeout=20000) as d: btn.click()
        dl=d.value;data=open(dl.path(),'rb').read();z=zipfile.ZipFile(io.BytesIO(data));names=sorted(z.namelist())
        want=sorted(f+'/'+x for f in folders for x in IX[f]['files'])
        check(names==want and z.testzip() is None,page+': the zip holds the game\'s own ruleset files, whole ('+str(len(names))+' files, '+dl.suggested_filename+')')
        same=all(z.read(nm)==open(os.path.join(ROOT,'rulesets',nm),'rb').read() for nm in names)
        check(same,page+': each file in it is the engine\'s own, byte for byte')
        msg=pg.locator('.rab-load .rl-rulesmsg').first.inner_text();check('saved as' in msg,page+': the screen says what was saved ('+msg+')')
        ctx.close()
print('rules download: '+(str(bad)+' of '+str(n)+' FAILED' if bad else 'all '+str(n)+' checks passed'));sys.exit(1 if bad else 0)
