"""Aces of the Deep from the player's CD image, in a real browser: the .iso (or a zip holding it) dropped in on its own,
as a player without the rights to install anything would. Checks the progress bar shows while it unpacks and reads,
that the English files are chosen over the disc's French and German copies, that the game starts on its CD main
menu, and that the On-Line Manual opens from the disc. The image is the player's own and is never kept in the
repository.

    AOTD_ISO=<the .iso or the .zip holding it, or its parts name.001:name.002 …> python3 tests/aotd_iso_page.py"""
import functools, http.server, os, sys, threading, time
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));IMG=os.environ.get('AOTD_ISO')
if not IMG: print('aotd iso page: skipped (no AOTD_ISO)');sys.exit(0)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
fails=[]
def check(ok,what):
    print(('ok    ' if ok else 'FAIL  ')+what)
    if not ok: fails.append(what)
WATCH="""window.__bar=[];new MutationObserver(()=>{const p=document.querySelector('.rl-prog');if(p&&!p.hidden){const t=p.querySelector('.rl-ptext').textContent;
  if(window.__bar[window.__bar.length-1]!==t)window.__bar.push(t);}}).observe(document,{subtree:true,childList:true,characterData:true,attributes:true});"""
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    ctx=b.new_context(viewport={'width':1100,'height':760});errs=[]
    pg=ctx.new_page();pg.on('pageerror',lambda e:errs.append(str(e)[:300]));pg.on('console',lambda m:m.type=='error' and errs.append(m.text[:300]))
    pg.goto('http://127.0.0.1:%d/aotd/index.html?still=1&seed=11'%srv.server_port);pg.wait_for_timeout(500);pg.evaluate(WATCH)
    acc=pg.get_attribute('#loadbox input[type=file]:not([webkitdirectory])','accept') or ''
    check('.iso' in acc and '.zip' in acc,'the file picker offers .iso and .zip')
    check('CD image' in pg.inner_text('#loadbox .rl-d1'),'the drop box says a CD image can be dropped')
    t0=time.time();pg.locator('#loadbox input[type=file]:not([webkitdirectory])').first.set_input_files(IMG.split(os.pathsep))
    pg.wait_for_function("document.querySelector('#loadbox .rl-title.ready')&&!document.querySelector('#loadbox .rl-go').disabled",timeout=600000)
    secs=time.time()-t0;bar=pg.evaluate('window.__bar')
    check(any('%' in x for x in bar) or any('Reading the disc' in x for x in bar),'the bar showed while it opened (%d steps seen, e.g. %s)'%(len(bar),bar[:1]+bar[-1:]))
    check(pg.locator('#loadbox .rl-prog').is_hidden(),'the bar is put away once the disc is read (%.0f s)'%secs)
    found=pg.evaluate("[...document.querySelectorAll('#loadbox .rl-f.ok')].map(x=>x.textContent)")
    check(len(found)==6,'every file the game needs is found on the disc: %s'%found)
    pg.locator('#loadbox button.rl-go').first.click()
    check(pg.locator('#loadbox .rl-prog').is_visible() or len(pg.evaluate('window.__bar'))>len(bar),'Start shows the bar while the game reads its files')
    pg.wait_for_function('window.aotd&&aotd.ready',timeout=120000);pg.evaluate('aotd.frame(2)')
    ver=pg.evaluate('aotd.version');check(ver and ver.get('cd') and ver.get('olm'),'the CD release with its manual is told: %s'%ver)
    check(pg.evaluate('aotd.rooms.screen')=='MAIN_CD','the game opens on the CD main menu')
    words=pg.evaluate("aotd.rooms.items().map(x=>x.text||x.name).filter(Boolean)")
    check('ON-LINE MANUAL' in words,'the menu is in English (the English files kept over the disc\'s French and German copies): %s'%words[:6])
    it=pg.evaluate("(()=>{const i=aotd.rooms.items().find(x=>x.type===1&&(x.text==='ON-LINE MANUAL'||x.name==='ON-LINE MANUAL'));return i?[i.x+i.w/2,i.y+i.h/2]:null;})()")
    box=pg.locator('#scr').bounding_box();pg.mouse.click(box['x']+(it[0]+.5)*box['width']/320,box['y']+(it[1]+.5)*box['height']/200);pg.evaluate('aotd.frame(1)')
    pg.wait_for_function('window.aotd.library',timeout=60000);pg.wait_for_timeout(300)
    lib=pg.evaluate("({ch:aotd.library.chapters.length,pages:aotd.library.count})")
    check(lib['ch']>=8 and lib['pages']>=50,'the On-Line Manual opens from the disc: %d chapters, %d articles'%(lib['ch'],lib['pages']))
    check(not errs,'no page errors%s'%(': '+'; '.join(errs[:3]) if errs else ''))
    b.close()
print('aotd iso page: %s'%('all passed' if not fails else '%d failed'%len(fails)));sys.exit(1 if fails else 0)
