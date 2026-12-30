"""Aces of the Deep played with a pretend standard controller in a real browser, from the player's own copy (AOTD_DIR):
menus to sea, helm, telegraph, dive, periscope, torpedoes, the Orders panel, the Rabblings menu, a commander's name without
a keyboard, and the Input test (?debug=input). A screenshot is kept only when a check fails.

    AOTD_DIR=<the game's folder> python3 tests/aotd_pad_page.py [folder for failure screenshots]"""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));GAME=os.environ.get('AOTD_DIR')
if not GAME: print('aotd pad page: skipped (no AOTD_DIR)');sys.exit(0)
SHOTS=sys.argv[1] if len(sys.argv)>1 else None
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
files=[os.path.join(d,f) for d,_,fs in os.walk(GAME) for f in fs if not f.upper().endswith(('.EXE','.386','.BNK','.DIG','.HMP','.RBT','.DRV')) and not any(x in d.upper().replace('\\','/').split('/') for x in ('INN','INSTALL','OLM'))]
MOCK="""window.__pad={id:'Test Controller (STANDARD GAMEPAD)',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0})),timestamp:0};
navigator.getGamepads=()=>[window.__pad,null,null,null];window.__b=(i,v)=>{__pad.buttons[i]={pressed:!!v,value:v?1:0};};"""
fails=[];PG=None
def check(ok,what):
    print(('ok    ' if ok else 'FAIL  ')+what,flush=True)
    if not ok:
        fails.append(what)
        if SHOTS and PG: os.makedirs(SHOTS,exist_ok=True);PG.screenshot(path='%s/pad-fail-%d.png'%(SHOTS,len(fails)),timeout=180000)
def ev(js,a=None): return PG.evaluate(js,a) if a is not None else PG.evaluate(js)
def step(n=2): ev('aotd.frame(%d,1/10)'%n)
def tap(i): ev('__b(%d,1)'%i);PG.wait_for_timeout(160);ev('__b(%d,0)'%i);PG.wait_for_timeout(160);step(1)
def push(a,v): ev('__pad.axes[%d]=%s'%(a,v));PG.wait_for_timeout(160);ev('__pad.axes[%d]=0'%a);PG.wait_for_timeout(160);step(1)
def goto(pred):
    """move the frame to one of the screen's own items with the d-pad"""
    t=ev("(p)=>{const f=new Function('x','return '+p),i=aotd.rooms.items().find(f);return i?[i.x+i.w/2,i.y+i.h/2]:null;}",pred)
    if not t: raise Exception('no item %s on %s'%(pred,ev('aotd.rooms.screen')))
    for k in range(30):
        f=ev('aotd.pad.focus')
        if not f: tap(13);continue
        x,y=f['x']+f['w']/2,f['y']+f['h']/2
        if abs(x-t[0])<2 and abs(y-t[1])<2: return True
        tap((13 if t[1]>y else 12) if abs(t[1]-y)>2 else (15 if t[0]>x else 14))
    return False
def pick(words):
    ok=goto("x.type===1&&x.text===%r"%words);check(ok,'the d-pad reaches "%s"'%words);tap(0);PG.wait_for_timeout(100);step(2)
def panel(id):
    """open Orders (View), move to a button by the d-pad and press it"""
    tap(8);seen={}
    for k in range(60):
        r=ev("(id)=>{const P=document.getElementById('aotdorders'),t=P.querySelector('[data-k=\"'+id+'\"]').getBoundingClientRect(),c=P.querySelector('.rabpad-focus');if(!c)return null;const q=c.getBoundingClientRect();return [t.x+t.width/2-q.x-q.width/2,t.y+t.height/2-q.y-q.height/2,c.dataset.k];}",id)
        if r is None: tap(13);continue
        if r[2]==id: tap(0);return True
        seen[r[2]]=seen.get(r[2],0)+1;v=abs(r[1])>5 and (seen[r[2]]==1 or abs(r[0])<5)   # been here before: try across first
        tap((13 if r[1]>0 else 12) if v else (15 if r[0]>0 else 14))
    return False
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    ctx=b.new_context(viewport={'width':800,'height':600});ctx.add_init_script(MOCK);PG=ctx.new_page();errs=[]
    PG.on('pageerror',lambda e:errs.append(str(e)[:300]));PG.on('console',lambda m:m.type=='error' and errs.append(m.text[:300]))
    PG.goto('http://127.0.0.1:%d/aotd/index.html?still=1&seed=11&debug=input'%srv.server_port);PG.wait_for_timeout(600)
    check(PG.locator('#rabinputdebug').is_visible(),'?debug=input shows the Input test on this page')
    PG.locator('#loadbox input[type=file]:not([webkitdirectory])').first.set_input_files(files);PG.wait_for_timeout(800)
    PG.locator('#loadbox button.rl-go').first.click();PG.wait_for_function('window.aotd&&aotd.ready',timeout=60000);step(2)
    check('Test Controller' in PG.inner_text('#rabinputdebug'),'and the controller in it')
    PG.locator('#rabinputdebug [data-k=close]').click()
    # the menus, by the pad alone
    pick('SINGLE MISSION');check(ev('aotd.rooms.screen')=='SINGLE','menus: Single Mission')
    pick('CONVOY ENCOUNTER');check(ev('aotd.rooms.screen')=='CONVOY','Convoy Encounter')
    goto("x.type===17&&x.name==='escort'");tap(0);step(1);check(ev('!!aotd.rooms.dialog'),'A opens a choice\'s list');tap(1);step(1);check(not ev('!!aotd.rooms.dialog'),'B closes it')
    tap(1);step(1);check(ev('aotd.rooms.screen')=='SINGLE','B goes back a screen')
    pick('CONVOY ENCOUNTER');pick('Accept');check(ev('aotd.rooms.screen')=='ORDERS','the briefing')
    pick('Accept');check(ev('aotd.mode')=='sea','to sea')
    B='aotd.sea.world.boat'
    step(3);tap(7);check(ev(B+'.orders.telegraph')=='1/3','RT: telegraph ahead a third');tap(7);tap(6);check(ev(B+'.orders.telegraph')=='1/3','LT brings it back down')
    push(0,1);check(ev(B+'.orders.rudder')>0,'left stick: rudder right');push(0,-1);check(ev(B+'.orders.rudder')==0,'and back amidships')
    tap(13);check(not ev(B+'.surfaced') or ev(B+'.orders.depth')!='surface','d-pad down orders her down (%s)'%ev(B+'.orders.depth'))
    ev('aotd.sea.speed=1');step(600);check(ev(B+'.depth')>8,'she dives (%.1f m)'%ev(B+'.depth'))
    tap(3);step(600);check(ev(B+'.depth')<16 and ev(B+'.scope.up'),'Y: periscope depth and the scope up (%.1f m)'%ev(B+'.depth'))
    push(3,1);step(20);check(not ev(B+'.orders.scope'),'right stick down lowers the periscope');push(3,-1);step(20);check(ev('!!'+B+'.orders.scope'),'right stick up raises it')
    tap(5);check(ev('aotd.ui.station')=='scope','RB: to the periscope');l=ev('aotd.ui.look');push(2,1);check(ev('aotd.ui.look')>l,'right stick turns it')
    tap(0);tap(14);check(ev('aotd.ui.padTube')==1,'d-pad left selects a tube')
    n=ev('aotd.sea.world.score.fired');tap(2);step(30);check(ev('aotd.sea.world.score.fired')==n+1,'X fires a torpedo')
    check(panel('st_chart') and ev('aotd.ui.station')=='chart','View: Orders, d-pad to Chart, A')
    got=panel('silent');s=ev('aotd.sea.silent');check(got and s,'silent running from Orders (reached %s, silent %s, on %s)'%(got,s,ev("(document.querySelector('#aotdorders .rabpad-focus')||{}).textContent")))
    tap(8);t=ev('aotd.sea.time');step(20);check(ev('aotd.sea.time')==t,'the sea is held while Orders is open');tap(1);step(5);check(ev('document.getElementById("aotdorders").hidden') and ev('aotd.sea.time')>t,'B closes it and the sea goes on')
    tap(9);PG.wait_for_timeout(300);check(PG.locator('.rab-menu').is_visible(),'Menu opens the Rabblings menu');tap(1);PG.wait_for_timeout(300);step(2)
    check(not PG.locator('.rab-menu').is_visible() and ev('aotd.mode')=='sea','B closes it')
    PG.keyboard.press('F10');PG.wait_for_timeout(300);PG.locator('.rab-mtabs button[data-t=controls]').click();PG.wait_for_timeout(200)
    t=PG.inner_text('.rab-mbody');check('Keys and buttons' in t,'the Controls tab has Keys and buttons')
    PG.locator('.rab-mrow',has_text='Keys and buttons').locator('button',has_text='Change').click();PG.wait_for_timeout(300)
    t=PG.inner_text('#rabpad');check('Fire torpedo' in t and 'X (Square)' in t and 'Crash dive' in t,'the remap panel lists the boat\'s actions and buttons')
    PG.locator('#rabpad [data-k=close]').click();PG.locator('.rab-resume').click();PG.wait_for_timeout(300);step(2)
    check(panel('abort') and ev('!!aotd.ui.ask'),'End mission asks');tap(12);tap(0);step(2);check(ev('aotd.mode')!='sea' or ev('!aotd.sea'),'d-pad to YES, A ends it')
    # keyboard: Escape and Enter reach the menus' own lists
    ev("aotd.rooms.home('MAIN')");ev("aotd.rooms.ask('T','Q',()=>{window.__yes=1;})");step(1);PG.keyboard.press('Enter');check(ev('window.__yes')==1,'the keyboard\'s Enter answers the menus\' question')
    # a commander's name without a keyboard
    pick('CAREER MENU');pick('New');goto('x.type===15');tap(0);check(PG.locator('#aotdname').is_visible(),'A on the name box shows the letters')
    tap(13);tap(0);check(ev("aotd.rooms.state.texts['Player Name']")!='','a letter pressed by the pad is typed');tap(1);check(not PG.locator('#aotdname').is_visible(),'B closes the letters')
    check(not errs,'no page errors: %s'%errs[:4])
    print('aotd pad page: '+('all passed' if not fails else '%d FAILED'%len(fails)));b.close();os._exit(1 if fails else 0)
