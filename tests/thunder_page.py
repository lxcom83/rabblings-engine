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
    p.evaluate("()=>{SET.set('frame','original');fit()}"); p.wait_for_timeout(400); ok(p.evaluate("()=>!PAINT&&$('hudhd').hidden"), "and the game's own instead when chosen"); p.evaluate("()=>{SET.set('frame','painted');fit()}")
    p.evaluate("()=>HOW.choose('view','c')"); p.wait_for_timeout(300); ok(p.evaluate("()=>!WIDE&&$('hud').width===320"), 'and the original screen comes back')
    p.evaluate("()=>{busy=false;partyDies();0}")
    for _ in range(2): p.wait_for_timeout(700); p.keyboard.press('Space')
    p.wait_for_timeout(1500); ok(p.evaluate("()=>!Object.keys(mapMem).length&&!Object.keys(vars).length"), 'nothing of a lost game is left for the next')
    begin()
    ok(not errs, 'no errors on the page ' + '; '.join(errs[:3])); b.close()
print('thunder page:', 'all passed' if not bad else '%d FAILED' % bad); sys.exit(bool(bad))
