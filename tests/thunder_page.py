"""Thunderscape in a real page, with your own copy: python3 tests/thunder_page.py Thunderscape.zip  (needs Python Playwright with Chromium)
Riddles, doors, the flags each map keeps, old saves, a new game after a death, and the full screen."""
import functools, http.server, os, sys, threading
if len(sys.argv) < 2: print('SKIPPED: give your copy (a zip)'); sys.exit(0)
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
bad = 0
def ok(c, what):
    global bad; print('  ok' if c else '  FAILED', what); bad += not c
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    p = b.new_page(viewport={'width': 1280, 'height': 720}); errs = []; p.on('pageerror', lambda e: errs.append(str(e)[:300]))
    p.goto('http://127.0.0.1:%d/thunder/index.html' % srv.server_address[1]); p.wait_for_selector('.rl-d1 input', state='attached')
    p.locator('.rl-d1 input').nth(1).set_input_files(sys.argv[1:2]); p.wait_for_timeout(6000); p.locator('.rl-go').click()
    def begin():
        for _ in range(30):
            if p.evaluate("()=>$('front').hidden&&!!HUD"): break
            p.evaluate("()=>frPush({type:'key',key:'s'})"); p.wait_for_timeout(2000)
        ok(p.evaluate("()=>$('front').hidden&&!!HUD"), 'the game starts')
    def quiet():
        for _ in range(80):
            if not p.evaluate("()=>busy"): return
            p.keyboard.press('Space'); p.keyboard.press('1'); p.wait_for_timeout(250)
    p.wait_for_timeout(9000); begin(); quiet(); ok(not p.evaluate("()=>busy"), 'the landing talk comes to an end')
    ask = "()=>{window.__a=null;askText(texts.get(45)).then(v=>window.__a=v);0}"
    p.evaluate("()=>loadMap(1,47.49,21.23,0)"); quiet()
    for word, want in (('BRAVERY', 1), ('kindness', 0)):
        p.evaluate(ask); p.wait_for_timeout(400); p.keyboard.type(word); p.keyboard.press('Enter'); p.wait_for_timeout(400); p.keyboard.press('Space'); p.wait_for_timeout(300)
        ok(p.evaluate("()=>window.__a") == want, 'the statue is told "%s"' % word)
    p.evaluate(ask); p.wait_for_timeout(300); p.evaluate("()=>loadMap(2,32.5,32.5,0)"); p.wait_for_timeout(600)
    ok(p.evaluate("()=>!document.querySelector('#riddle')&&!hudState.entry&&!busy"), 'a riddle goes when the map changes, and the party can walk')
    r = p.evaluate("""async()=>{const o={};await loadMap(3,32.5,24.5,0);const g=doorObjs.filter(d=>d.t.flags&0x22);o.open=g.length>0&&g.every(d=>d.p===1&&d.mesh.position.length()>.5);const s=g.find(d=>doors[d.key].locked);if(s){useDoor(s);o.stays=doors[s.key].s===3;}else o.stays=true;
      o.out=doorObjs.filter(d=>d.slide&&d.edge==='n').every(d=>{const q=doorObjs.find(e=>e!==d&&e.slide&&e.edge==='n'&&e.sx===d.sx+1&&e.sy===d.sy&&e.z===d.z&&e.t.neg&&!d.t.neg);return !q||d.dir<0&&q.dir>0;});
      vars[2]=7;vars[210]=5;await loadMap(4,32.5,32.5,0);o.own=vars[2]===undefined&&vars[210]===5;await loadMap(3,32.5,24.5,0);o.back=vars[2]===7;
      const sv=JSON.parse(JSON.stringify(gameState()));for(const n in sv.maps)delete sv.maps[n].flags;sv.vars={2:40,210:5};await loadState(sv);await loadMap(4,32.5,32.5,0);o.old=vars[2]===40;return o}""")
    ok(r['open'], 'gates that start open stand open'); ok(r['stays'], 'a click does not shut a locked gate for good'); ok(r['out'], 'double doors part outward')
    ok(r['own'] and r['back'], 'each map keeps its own flags, the party the rest'); ok(r['old'], 'an old save keeps its flags on every map it holds')
    p.evaluate("()=>HOW.choose('view','r')"); p.wait_for_timeout(500); ok(p.evaluate("()=>!!WIDE&&$('hud').width>320"), 'the full screen fills the window')
    for _ in range(40):
        if p.evaluate("()=>PAINT"): break
        p.wait_for_timeout(250)
    ok(p.evaluate("()=>PAINT&&!$('hudhd').hidden"), 'the painted frame and bar are drawn')
    quiet(); r = p.evaluate("""()=>{const o={};const B=WIDE.buttons;o.n=B.length;o.apart=B.every((a,i)=>B.every((b,j)=>i===j||a.x+a.w<=b.x+.01||b.x+b.w<=a.x+.01||a.y+a.h<=b.y+.01||b.y+b.h<=a.y+.01));o.hit=B.every(b=>HUD.hit(b.x+b.w/2,b.y+b.h/2).button===b.id);o.map=!$('hudmap').hidden;
      const R=spread(WIDE.w);o.edge=R[0]<=1&&R[WIDE.w-1]>=318&&R.every((v,i)=>!i||v>=R[i-1]);hudButton('journal');o.book=!!(hudState.screen&&hudState.screen.journal);closeScreen();return o}""")
    ok(r['n']==12 and r['apart'] and r['hit'], 'twelve buttons, none over another, each where it is drawn'); ok(r['map'], 'the corner map shows'); ok(r['edge'], "spell pictures reach the window's edges"); ok(r['book'], 'the journal opens from its button')
    p.wait_for_timeout(1500); r = p.evaluate("async()=>{const o={};const q=playOverlay('FIREBALL',15,null,false,'ice_missile');await new Promise(r=>setTimeout(r,400));const c=$('fx');o.on=!!c&&c.style.display!=='none'&&c.getBoundingClientRect().width===innerWidth&&!hudState.overlay;await q;o.off=c.style.display==='none';const z=playOverlay('SMLTWINK',15,[48+35,163],false,'heal');await new Promise(r=>setTimeout(r,200));o.face=c.style.display!=='none';await z;return o}"); ok(r['on'] and r['off'] and r['face'], 'a painted spell covers the window, and goes')
    p.evaluate("()=>{SET.set('frame','original');fit()}"); p.wait_for_timeout(400); ok(p.evaluate("()=>!PAINT&&$('hudhd').hidden"), "and the game's own instead when chosen"); p.evaluate("()=>{SET.set('frame','painted');fit()}")
    p.evaluate("()=>HOW.choose('view','c')"); p.wait_for_timeout(300); ok(p.evaluate("()=>!WIDE&&$('hud').width===320"), 'and the original screen comes back')
    p.evaluate("()=>{busy=false;partyDies();0}")
    for _ in range(2): p.wait_for_timeout(700); p.keyboard.press('Space')
    p.wait_for_timeout(1500); ok(p.evaluate("()=>!Object.keys(mapMem).length&&!Object.keys(vars).length"), 'nothing of a lost game is left for the next')
    begin()
    # the phone layout (phone.js), in a page that says it is a phone
    c = b.new_context(viewport={'width': 390, 'height': 664}, is_mobile=True, has_touch=True); d, p = p, c.new_page(); p.on('pageerror', lambda e: errs.append('phone: ' + str(e)[:300]))
    p.goto('http://127.0.0.1:%d/thunder/index.html' % srv.server_address[1]); p.wait_for_selector('.rl-d1 input', state='attached')
    p.locator('.rl-d1 input').nth(1).set_input_files(sys.argv[1:2]); p.wait_for_timeout(6000); p.locator('.rl-go').click(); p.wait_for_timeout(9000); begin(); quiet()
    p.evaluate("()=>{fight=null;hudState.combat=null;busy=false;}"); p.evaluate("async()=>{await loadMap(3,33,26.5,0)}"); p.wait_for_timeout(900); quiet()
    fits = "()=>{const r=[...document.querySelectorAll('#phone button,#phone canvas.map')].filter(e=>e.offsetWidth).map(e=>e.getBoundingClientRect());const over=(a,b)=>a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1;return TSPhone.on&&r.length>20&&r.every(a=>a.left>=-1&&a.top>=0&&a.right<=innerWidth+1&&a.bottom<=innerHeight+1)&&!r.some((a,i)=>r.some((b,j)=>j>i&&over(a,b)))&&isFinite(camera.aspect)}"
    for w, h in ((390, 664), (360, 560), (430, 932), (844, 390), (667, 331), (932, 430), (820, 1180), (1180, 820)):
        p.set_viewport_size({'width': w, 'height': h}); p.wait_for_timeout(700); ok(p.evaluate(fits), 'the phone buttons fit and keep apart at %d by %d' % (w, h))
    p.set_viewport_size({'width': 390, 'height': 664}); p.wait_for_timeout(600); tap = lambda n: (p.locator('#phone button.tile[aria-label="%s"]' % n).tap(), p.wait_for_timeout(400))
    k = p.locator('#phone .key[aria-label="Walk"]'); y = p.evaluate("()=>P.y"); k.dispatch_event('pointerdown', {'pointerId': 5, 'pointerType': 'touch'}); p.wait_for_timeout(700); k.dispatch_event('pointerup', {'pointerId': 5, 'pointerType': 'touch'}); ok(p.evaluate("()=>!keys.KeyW&&P.y") < y - .3, 'the walking pad walks, and stops when let go')
    tap('Map'); ok(p.evaluate("()=>!!hudState.screen&&$('phone').hidden"), 'the map opens in the whole window'); p.keyboard.press('Escape'); p.wait_for_timeout(400); ok(p.evaluate("()=>!hudState.screen&&!$('phone').hidden"), 'and the buttons come back')
    tap('Bag'); p.wait_for_timeout(500); p.set_viewport_size({'width': 844, 'height': 390}); p.wait_for_timeout(400); p.keyboard.press('Escape'); p.wait_for_timeout(700); ok(p.evaluate("()=>TSPhone.on&&!$('phone').hidden&&V.box.x>100"), 'turning the phone with the bag open keeps the layout'); p.set_viewport_size({'width': 390, 'height': 664}); p.wait_for_timeout(500)
    i = p.evaluate("()=>party.findIndex(m=>m.spells&&m.spells.length>1)"); p.locator('#phone .who').nth(i).tap(); p.wait_for_timeout(200); tap('Spell'); p.locator('#phone .list button').nth(1).tap(); p.locator('#phone .sheet button', has_text='+').tap(); p.wait_for_timeout(200)
    ok(p.evaluate("()=>hudState.spell&&hudState.spell.sel===1&&hudState.spell.power===2"), 'a spell and its power are chosen from the list'); [p.touchscreen.tap(x, y) for x in (150, 230, 290) for y in (90, 130, 170, 210)]; ok(p.evaluate("()=>!!hudState.spell&&hudState.spell.sel===1"), 'taps on the view leave the spell list alone'); p.locator('#phone .sheet button', has_text='Cancel').tap(); p.wait_for_timeout(300); ok(p.evaluate("()=>!hudState.spell&&!busy&&$('phone').querySelector('.sheet').hidden"), 'the spell list closes')
    p.evaluate("()=>loadMap(1,47.49,21.23,0)"); p.wait_for_timeout(900); quiet()
    p.evaluate(ask); p.wait_for_timeout(600); p.keyboard.type('bravery'); p.keyboard.press('Enter'); p.wait_for_timeout(400); p.keyboard.press('Space'); p.wait_for_timeout(300); ok(p.evaluate("()=>window.__a") == 1, 'a riddle is answered on a phone')
    c.close(); p = d
    ok(not errs, 'no errors on the page ' + '; '.join(errs[:3])); b.close()
print('thunder page:', 'all passed' if not bad else '%d FAILED' % bad); sys.exit(bool(bad))
