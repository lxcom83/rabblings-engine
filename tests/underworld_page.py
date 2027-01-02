"""Underworld in a real browser, with your own copy: python3 tests/underworld_page.py <game.gog, or the game's files>
Needs Playwright for Python. Checks what only shows on the page: a talk carried over a change of look, a controller in a talk
and on the map, the original's options screen left by the Rabblings button, and a save's label. Nothing of the game is kept."""
import functools, http.server, os, sys, tempfile, threading
if len(sys.argv) < 2:
    print('SKIPPED: give your copy (game.gog)'); sys.exit(0)
try:
    from playwright.sync_api import sync_playwright
except ImportError:
    print('SKIPPED: Playwright is not installed'); sys.exit(0)
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
bad = []
def ok(c, what):
    print('  ok' if c else '  FAILED', what)
    if not c: bad.append(what)
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    p = b.new_page(viewport={'width': 960, 'height': 600}); errs = []
    p.on('pageerror', lambda e: errs.append(str(e)[:300]))
    p.add_init_script("""window.UW_TEST=1;window.PAD=null;navigator.getGamepads=()=>PAD?[PAD]:[];
      window.padOn=()=>{PAD={index:0,id:'test pad',connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};};
      window.padPress=async i=>{PAD.buttons[i]={pressed:true,value:1};await new Promise(r=>setTimeout(r,200));PAD.buttons[i]={pressed:false,value:0};await new Promise(r=>setTimeout(r,250));};""")
    p.goto('http://127.0.0.1:%d/underworld/index.html' % srv.server_address[1]); p.wait_for_selector('.rl-d1 input', state='attached')
    p.locator('.rl-d1 input').nth(1).set_input_files(sys.argv[1:2]); p.wait_for_timeout(1500); p.locator('.rl-go').click()
    p.wait_for_selector('#title:not([hidden])', timeout=90000)
    p.evaluate("async()=>{await UWPage.start('uw1',{});}"); p.wait_for_timeout(600)
    look = lambda v: (p.evaluate("v=>UWPage.view.HOW.choose('view',v)", v), p.wait_for_timeout(300))
    talk = lambda pad: (p.evaluate("""pad=>{const e=new KeyboardEvent('keydown',{code:'KeyP',key:'p',bubbles:true});if(pad)e.rabpad=true;document.body.dispatchEvent(e);const g=UWPage.game;
        const n=g.npcs().find(n=>n.npc&&n.npc.whoami&&n.npc.attitude>0);g.P.x=n.fx;g.P.y=n.fy-.8;g.talkTo(n);}""", pad), p.wait_for_timeout(500))
    S = lambda: p.evaluate("()=>({conv:!!UWPage.game.conv,panel:!document.getElementById('talk').hidden,body:document.body.classList.contains('uwctalk'),answers:document.querySelectorAll('#opts button').length,screen:!!UWClassic.now.talkOn,list:((UWClassic.now.menu||{}).list||[]).length})")
    talk(False); s = S(); ok(s['conv'] and s['screen'] and s['body'], 'a talk in Classic uses the original\'s screen')
    look('r'); t = S(); ok(t['conv'] and t['panel'] and not t['body'] and not t['screen'] and t['answers'] > 0, 'changed to Rabblings, our panel has the answers')
    look('c'); u = S(); ok(u['conv'] and u['screen'] and u['body'] and u['list'] == s['list'], 'and back in Classic the original\'s screen has them again')
    p.evaluate("()=>{const l=document.querySelectorAll('#says p').length;window.SAID=l}")
    p.keyboard.press('1'); p.wait_for_timeout(500); ok(p.evaluate("()=>!UWPage.game.conv||document.querySelectorAll('#says p').length>SAID"), 'the talk goes on after it')
    for _ in range(40):
        if p.evaluate("()=>document.getElementById('talk').hidden"): break
        p.keyboard.press('1'); p.wait_for_timeout(350)
    p.evaluate("async()=>{await UWPage.start('uw1',{});document.getElementById('talk').hidden=true;document.body.classList.remove('uwctalk');UWClassic.now.talkEnd();}"); p.wait_for_timeout(400)
    p.evaluate("()=>padOn()"); p.wait_for_timeout(300); talk(True); s = S(); ok(s['panel'] and not s['body'] and s['answers'] > 0, 'a talk begun with a controller shows our panel')
    n = p.evaluate("()=>document.querySelectorAll('#says p').length"); p.evaluate("()=>padPress(0)"); p.evaluate("()=>padPress(0)")
    ok(p.evaluate("n=>document.querySelectorAll('#says p').length>n||document.getElementById('talk').hidden", n), 'and the controller picks an answer')
    p.evaluate("async()=>{await UWPage.start('uw1',{});document.getElementById('talk').hidden=true;}"); p.wait_for_timeout(400)
    p.evaluate("()=>padPress(6)"); ok(p.evaluate("()=>!document.getElementById('map').hidden"), 'the map opens with a controller')
    p.evaluate("()=>padPress(1)"); ok(p.evaluate("()=>document.getElementById('map').hidden&&!UWClassic.now.mapView"), 'and closes with it')
    p.mouse.click(5, 300); p.evaluate("()=>{UWPage.closeAll();UWPage.show('map');}"); a = p.evaluate("()=>!!UWClassic.now.mapView"); p.evaluate("()=>padPress(13)")
    ok(a and p.evaluate("()=>!document.getElementById('map').hidden&&!UWClassic.now.mapView"), 'a controller picked up over the original\'s map goes on in ours')
    p.evaluate("()=>padPress(1)"); talk(False); s = S(); p.evaluate("()=>padPress(13)"); t = S()
    ok(s['body'] and t['conv'] and t['panel'] and not t['body'] and t['answers'] > 0, 'and one picked up in the middle of a talk too')
    p.evaluate("async()=>{PAD=null;await UWPage.start('uw1',{});document.getElementById('talk').hidden=true;document.body.classList.remove('uwctalk');UWClassic.now.talkEnd();}"); p.mouse.move(5, 5)
    p.evaluate("()=>UWClassic.now.openOpts()"); p.wait_for_timeout(300); p.locator('#uw-rab').click(); p.wait_for_timeout(300)
    look('r'); p.keyboard.press('Escape'); p.wait_for_timeout(400)
    a = p.evaluate("()=>UWPage.game.P.x+UWPage.game.P.y")
    for k in 'wsad': p.keyboard.down(k); p.wait_for_timeout(500); p.keyboard.up(k); p.evaluate("()=>0")
    p.keyboard.down('w'); p.wait_for_timeout(600); p.keyboard.up('w')
    ok(p.evaluate("()=>UWClassic.now.opt===null") and p.evaluate("()=>UWPage.game.P.x+UWPage.game.P.y") != a, 'the options screen, Rabblings, another look: play goes on')
    look('c'); p.keyboard.press('F10'); p.wait_for_timeout(300); p.locator('button:visible', has_text='Saves').first.click(); p.locator('button:visible', has_text='Save').nth(1).click(); p.wait_for_timeout(500)
    ok(p.evaluate("()=>{const n=UWPage.game.P.name;return !!n&&document.body.innerText.includes(n)}"), 'a save in the Rabblings menu shows the character\'s name')
    n = p.evaluate("()=>UWPage.game.P.x"); files = []
    with p.expect_download(timeout=15000) as d: p.locator('button:visible', has_text='file').first.click()
    f = os.path.join(tempfile.mkdtemp(), d.value.suggested_filename); d.value.save_as(f); ok(f.endswith('.rabsave') and os.path.getsize(f) > 500, 'a save goes out to a file')
    p.locator('input[type=file][accept*=rabsave]').set_input_files(f); p.wait_for_timeout(600); ok('Added as' in p.evaluate("()=>document.body.innerText"), 'and comes back in from it')
    if len(sys.argv) > 2 and os.path.isdir(sys.argv[2]):   # a game folder with the original's own saves in it
        q = b.new_page(); q.on('pageerror', lambda e: errs.append(str(e)[:300])); q.add_init_script('window.UW_TEST=1')
        q.goto('http://127.0.0.1:%d/underworld/index.html' % srv.server_address[1]); q.wait_for_selector('.rl-d1 input', state='attached')
        q.evaluate("()=>{window.DONE=0;}")
        fs = [os.path.join(d, f) for d, _, l in os.walk(sys.argv[2]) for f in l if os.path.basename(d).upper() in ('DATA', 'CRIT') or f.upper().endswith('.EXE') or os.path.basename(d).upper().startswith('SAVE')]
        root = os.path.dirname(os.path.abspath(sys.argv[2])); h = q.evaluate_handle("()=>{const i=document.createElement('input');i.type='file';i.multiple=true;document.body.append(i);return i;}"); h.as_element().set_input_files(fs)
        names = [os.path.relpath(f, root) for f in fs]
        r = q.evaluate("async([h,names])=>{const l=Array.from(h.files).map((f,i)=>{f.relPath=names[i];return f;});await UWPage.take(l);return Object.keys(localStorage).filter(k=>/SAVE|save|rab/.test(k)).join();}", [h, names])
        q.evaluate("async()=>{const g=/UW2/i.test(%r)?'uw2':'uw1';await UWPage.loadGame(g,'1');}" % sys.argv[2]); q.wait_for_timeout(500)
        ok(q.evaluate("()=>!!(UWPage.game&&UWPage.game.P&&UWPage.game.P.name&&UWPage.game.P.hp>0)"), 'the original\'s own save is there to load: ' + str(q.evaluate("()=>UWPage.game&&UWPage.game.P&&[UWPage.game.P.name,UWPage.game.no,UWPage.game.P.x,UWPage.game.P.y]")))
    # the saves GOG keeps beside its disc image
    if len(sys.argv) > 2 and os.path.isdir(os.path.join(sys.argv[2], 'SAVE1')):
        import shutil
        d = tempfile.mkdtemp(); two = os.path.exists(os.path.join(sys.argv[2], 'UW2.EXE')); shutil.copyfile(sys.argv[1], os.path.join(d, 'game.gog'))
        shutil.copytree(os.path.join(sys.argv[2], 'SAVE1'), os.path.join(d, 'cloud_saves', 'UW2' if two else 'UW', 'SAVE1'))
        q = b.new_context(viewport={'width': 960, 'height': 600}).new_page(); q.add_init_script('window.UW_TEST=1'); q.on('pageerror', lambda e: errs.append(str(e)[:300]))
        q.goto('http://127.0.0.1:%d/underworld/index.html' % srv.server_address[1]); q.wait_for_selector('.rl-d1 input', state='attached')
        q.evaluate("()=>{}"); i = q.locator('.rl-d1 input'); i.nth(0 if i.nth(0).get_attribute('webkitdirectory') is not None else 1).set_input_files(d); q.wait_for_timeout(2500); q.locator('.rl-go').click(); q.wait_for_selector('#title:not([hidden])', timeout=90000); q.wait_for_timeout(1500)
        g = 'uw2' if two else 'uw1'; q.evaluate("async g=>{await UWPage.start(g,{});UWPage.loadGame(g,'1');}", g); q.wait_for_timeout(800)
        n = q.evaluate("()=>UWPage.game.P.name"); ok(n and n != 'Tester', "a save kept beside GOG's disc image comes in too: " + str(n)); q.close()
    # the picture styles and overlays show, in the original's window too
    q = b.new_page(viewport={'width': 960, 'height': 600}); q.on('pageerror', lambda e: errs.append(str(e)[:300])); q.add_init_script('window.UW_TEST=1')
    q.goto('http://127.0.0.1:%d/underworld/index.html' % srv.server_address[1]); q.wait_for_selector('.rl-d1 input', state='attached')
    q.locator('.rl-d1 input').nth(1).set_input_files(sys.argv[1:2]); q.wait_for_timeout(1500); q.locator('.rl-go').click(); q.wait_for_selector('#title:not([hidden])', timeout=90000)
    q.evaluate("async()=>{await UWPage.start('uw1',{});UWPage.stop();}"); q.wait_for_timeout(600)
    px = """()=>{const v=UWPage.view;v.U.uMode.value=window.LIT?2:0;UWPage.draw(0);UWPage.draw(0);const c=v.V.canvas,g=c.getContext('webgl2')||c.getContext('webgl'),d=new Uint8Array(c.width*c.height*4);g.readPixels(0,0,c.width,c.height,g.RGBA,g.UNSIGNED_BYTE,d);let h=7;for(let i=0;i<d.length;i+=4)h=(h*31+d[i]*3+d[i+1]*5+d[i+2])>>>0;return [c.width,h];}"""
    def put(i, v): q.evaluate("([i,v])=>UWPage.view.look.rows.find(r=>r.id===i).set(v,true)", [i, v]); q.wait_for_timeout(250)
    for view in ('c', 'r'):
        q.evaluate("v=>{const H=UWPage.view.HOW;H.choose('textures','c');H.choose('wear','c');H.choose('view',v);}", view); q.wait_for_timeout(300)
        for _ in range(3): q.evaluate(px); put('pictureStyle', 'orig')
        seen = [q.evaluate(px)]
        for st in ('scale2x', 'scale4x', 'smooth'): put('pictureStyle', st); seen.append(q.evaluate(px))
        put('pictureStyle', 'orig'); seen.append(q.evaluate(px)); where = "the original's window" if view == 'c' else 'the full view'
        ok(len({tuple(x) for x in seen[:4]}) == 4 and seen[4] == seen[0], 'each picture style shows in ' + where + ', and Original comes back')
    q.evaluate("()=>{window.LIT=1;}"); bare = q.evaluate(px); q.evaluate("()=>UWPage.view.HOW.choose('wear','r')"); q.wait_for_timeout(300); worn = q.evaluate(px); got = []
    for l in ('pitting', 'moss', 'grime'): put('wear-' + l, False); got.append(q.evaluate(px) != worn); put('wear-' + l, True)
    put('wear-amount', 'heavy'); got.append(q.evaluate(px) != worn); put('wear-amount', 'normal')
    ok(worn != bare and all(got), 'the overlays show, and so does each choice under them ' + str(got)); q.close()
    ok(not errs, 'no errors on the page ' + '; '.join(errs[:3])); b.close()
print('underworld page:', ('%d FAILED' % len(bad)) if bad else 'all passed'); sys.exit(1 if bad else 0)
