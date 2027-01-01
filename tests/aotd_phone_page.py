"""Aces of the Deep on a phone (upright 390x844 and on its side 844x390, touch only), from the player's own copy (AOTD_DIR):
the Rabblings screen at sea (every station and order a button, on screen and apart), the original's screen with its
buttons clear of the picture, the chart, the navigation map and the instruments by a finger, the Saves tab's .rabsave out
and back, and a broken mod told to the player.

    AOTD_DIR=<the game's folder> python3 tests/aotd_phone_page.py [folder for screenshots]"""
import functools, http.server, json, os, sys, tempfile, threading
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));GAME=os.environ.get('AOTD_DIR')
if not GAME: print('aotd phone page: skipped (no AOTD_DIR)');sys.exit(0)
SHOTS=sys.argv[1] if len(sys.argv)>1 else None
if SHOTS: os.makedirs(SHOTS,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
fails=[]
def check(ok,what):
    print(('ok    ' if ok else 'FAIL  ')+what)
    if not ok: fails.append(what)
files=[os.path.join(d,f) for d,_,fs in os.walk(GAME) for f in fs if not f.upper().endswith(('.EXE','.386','.BNK','.DIG','.HMP','.RBT','.DRV')) and not any(x in d.upper().replace('\\','/').split('/') for x in ('INN','INSTALL','OLM'))]
def shot(pg,name):
    if SHOTS: pg.screenshot(path='%s/%s.png'%(SHOTS,name),timeout=180000)
def step(pg,n=2): pg.evaluate('aotd.frame(%d)'%n)
def tap(pg,x,y): pg.touchscreen.tap(x,y);step(pg)
def tap_el(pg,sel):
    """a real tap in the middle of the element, having checked it is what lies there"""
    r=pg.evaluate("(s)=>{const e=document.querySelector(s);if(!e)return null;e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,t=document.elementFromPoint(x,y);return {x,y,hit:!!t&&(t===e||e.contains(t))};}",sel)
    if not r or not r['hit']: raise Exception('cannot be tapped: '+sel)
    tap(pg,r['x'],r['y'])
def scr(pg,x,y):
    b=pg.locator('#scr').bounding_box();tap(pg,b['x']+(x+.5)*b['width']/320,b['y']+(y+.5)*b['height']/200)
def button(pg,words):
    pg.evaluate("(()=>{const F=aotd.rooms.films;let n=0;while(F&&F.active&&n++<20)F.skip();})()")
    it=pg.evaluate("(w)=>{const i=aotd.rooms.items().find(x=>x.type===1&&(x.text===w||x.name===w));return i?[i.x+Math.floor(i.w/2),i.y+Math.floor(i.h/2)]:null;}",words)
    if not it: raise Exception('no button %s on %s'%(words,pg.evaluate('aotd.rooms.screen')))
    scr(pg,*it)
BOXES="""(q)=>[...document.querySelectorAll(q)].filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect(),t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
  return {id:e.dataset.station||e.dataset.order||e.textContent,x:r.x,y:r.y,w:r.width,h:r.height,hit:!!t&&(t===e||e.contains(t))};})"""
def apart(L,w,h):
    bad=[b['id'] for b in L if b['x']<0 or b['y']<0 or b['x']+b['w']>w+.5 or b['y']+b['h']>h+.5 or not b['hit']]
    for i,a in enumerate(L):
        for b in L[i+1:]:
            if a['x']<b['x']+b['w']-.5 and b['x']<a['x']+a['w']-.5 and a['y']<b['y']+b['h']-.5 and b['y']<a['y']+a['h']-.5: bad.append(a['id']+'/'+b['id'])
    return bad
def over(a,b): return a['x']<b['x']+b['width']-.5 and b['x']<a['x']+a['w']-.5 and a['y']<b['y']+b['height']-.5 and b['y']<a['y']+a['h']-.5
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    def page(w,h,how=None,mod=None,ctx=None):
        ctx=ctx or b.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,accept_downloads=True);errs=[]
        if how: ctx.add_init_script("localStorage.setItem('rabblings.aotd.how',JSON.stringify(%s))"%json.dumps(how))
        pg=ctx.new_page();pg.on('pageerror',lambda e:errs.append(str(e)[:300]))
        pg.goto('http://127.0.0.1:%d/aotd/index.html?still=1&seed=11'%srv.server_port);pg.wait_for_timeout(500)
        pg.locator('#loadbox .rl-d1 input[type=file]:not([webkitdirectory])').set_input_files(files);pg.wait_for_timeout(800)
        if mod: pg.locator('#loadbox .rl-d2 input[type=file]:not([webkitdirectory])').set_input_files(mod);pg.wait_for_timeout(600)
        pg.locator('#loadbox button.rl-go').first.click();pg.wait_for_function('window.aotd&&aotd.ready',timeout=60000);step(pg)
        return pg,errs,ctx
    def to_sea(pg):
        button(pg,'SINGLE MISSION');button(pg,'CONVOY ENCOUNTER');button(pg,'Accept')
        if pg.evaluate('aotd.rooms.screen')!='ORDERS': button(pg,'Accept')
        button(pg,'Accept');pg.evaluate("(()=>{const F=aotd.rooms.films;let n=0;while(F&&F.active&&n++<5)F.skip();})()");step(pg,4)
        if pg.evaluate('aotd.mode')!='sea': raise Exception('not at sea: '+pg.evaluate('aotd.rooms.screen'))
    for (w,h,tag) in ((390,844,'upright'),(844,390,'side')):
        pg,errs,ctx=page(w,h);to_sea(pg);shot(pg,tag+'-control')
        L=pg.evaluate(BOXES,'#rsea button[data-station],#rsea button[data-order]')
        check(len(L)==32 and not apart(L,w,h) or print([x for x in L if x['id']=='scope']),'%s: 12 stations and 20 orders on screen, none over another %s'%(tag,apart(L,w,h)[:6]))
        check(min(x['w'] for x in L)>=40 and min(x['h'] for x in L)>=40,'%s: every one at least 40 px (%d x %d)'%(tag,min(x['w'] for x in L),min(x['h'] for x in L)))
        v=pg.locator('#view').bounding_box();check(pg.evaluate("!document.getElementById('view').hidden") and v['width']>=w-1 and v['height']>=h-1,'%s: the 3D sea fills the window'%tag)
        seen=[]
        for st in ('control','scope','uzo','bridge','chart','torpedo','damage','log','notes','radio','camera'):
            tap_el(pg,'#rsea button[data-station="%s"]'%st)
            three=st in ('scope','uzo','bridge','camera');vis=pg.evaluate("getComputedStyle(document.getElementById('scr')).visibility")
            sb=pg.locator('#scr').bounding_box()
            ok=pg.evaluate('aotd.ui.station')==st and (vis=='hidden' if three else vis=='visible' and sb['x']>=0 and sb['x']+sb['width']<=w and not any(over(q,sb) for q in L))
            if not ok: seen.append(st)
            if st in ('scope','chart','torpedo'): shot(pg,tag+'-'+st)
        check(not seen,'%s: every station by a tap; the panel clear of the buttons %s'%(tag,seen))
        order=lambda k:tap_el(pg,'#rsea button[data-order="%s"]'%k)
        boat=lambda e:pg.evaluate('aotd.sea.world.boat.'+e)
        tap_el(pg,'#rsea button[data-station="control"]')
        order('speedup');order('speedup');check(boat('orders.telegraph')!='stop','%s: Faster'%tag)
        order('port');check(boat('orders.rudder')==-1,'%s: Hard port'%tag);order('midships');check(boat('orders.rudder')==0,'%s: Amidships'%tag)
        order('periscope');check(boat('orders.depth')=='periscope','%s: Scope depth'%tag);order('surface');check(boat('orders.depth')=='surface','%s: Surface'%tag)
        order('timeup');check(pg.evaluate('aotd.sea.speed')>1,'%s: Time +'%tag);order('timedown')
        tap_el(pg,'#rsea button[data-station="scope"]');l0=pg.evaluate('aotd.ui.look');order('viewR');check(pg.evaluate('aotd.ui.look')>l0,'%s: Look right'%tag)
        order('all');check(pg.evaluate("!document.getElementById('aotdorders').hidden"),'%s: the Orders panel'%tag);tap_el(pg,'#aotdorders button[data-k="resume"]')
        pg.evaluate("aotd.ui.report={text:'Ship sighted.',title:'Watch'};aotd.ui.reportT=Infinity");step(pg)
        check(pg.evaluate("!document.getElementById('rmsg').hidden"),'%s: a report over the periscope is shown'%tag);tap_el(pg,'#rmsg button');check(pg.evaluate("aotd.ui.report===null&&document.getElementById('rmsg').hidden"),'%s: and put away by a tap'%tag)
        # the chart: a finger on a plotted ship reads her, on open water steers
        tap_el(pg,'#rsea button[data-station="chart"]');pg.evaluate('aotd.ui.chartZoom=4;aotd.ui.report=null');step(pg)
        pg.evaluate("(()=>{const W=aotd.sea.world,B=W.boat,s=W.ships[0];B.x=s.x-4000;B.z=s.z;})()");step(pg)
        c0=pg.evaluate("(()=>{aotd.ui.pointed=null;return aotd.sea.world.boat.orders.course;})()")
        for dx in range(6,30,2):
            scr(pg,128+dx,89)
            if pg.evaluate('!!aotd.ui.pointed'): break
        check(pg.evaluate('!!aotd.ui.pointed'),'%s: a tap on a plotted ship reads her'%tag)
        pg.evaluate('aotd.ui.pointed=null');scr(pg,60,40);check(pg.evaluate("aotd.sea.world.boat.orders.course")!=c0,'%s: a tap on the water steers there'%tag)
        tap_el(pg,'#rsea button[data-station="nav"]');scr(pg,90,70);shot(pg,tag+'-nav');check(pg.evaluate('!!aotd.ui.nav'),'%s: the navigation map by its button'%tag)
        ov=pg.evaluate("document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight");check(ov,'%s: nothing scrolls'%tag)
        check(not errs,'%s: no page errors %s'%(tag,errs[:3]))
        ctx.close()
    # the original's screen: its own shape, the touch buttons clear of it
    for (w,h,tag) in ((390,844,'upright'),(844,390,'side')):
        pg,errs,ctx=page(w,h,how={'screen':'c','look':'c'});to_sea(pg);shot(pg,tag+'-classic')
        sb=pg.locator('#scr').bounding_box();K=pg.evaluate(BOXES,'#keys button')
        check(abs(sb['width']/sb['height']-4/3)<.02 and sb['x']>=0 and sb['y']>=0 and sb['x']+sb['width']<=w and sb['y']+sb['height']<=h,'%s, Original: the picture at 4:3 (%d x %d)'%(tag,sb['width'],sb['height']))
        check(len(K)>=6 and not apart(K,w,h) and not any(over(q,sb) for q in K),'%s, Original: %d buttons, on screen and off the picture %s'%(tag,len(K),apart(K,w,h)))
        check(not errs,'%s, Original: no page errors %s'%(tag,errs[:3]));ctx.close()
    # saves: a career out as a .rabsave file and back into another place; and a broken mod said in words
    d=tempfile.mkdtemp();bad=os.path.join(d,'sea.yaml');open(bad,'w').write('duds: [ unclosed\n  : :\n\t- x\n')
    pg,errs,ctx=page(390,844,mod=[bad])
    said=pg.evaluate("(()=>{const n=document.getElementById('modnote');return n?n.textContent:'';})()")
    check('sea.yaml' in said,'a mod that fails is told to the player: '+said[:140]);shot(pg,'mod-failed')
    tap_el(pg,'#modnote button');check(pg.evaluate("!document.getElementById('modnote')"),'and closed by a tap')
    button(pg,'CAREER MENU');button(pg,'New')
    pg.evaluate("aotd.rooms.state.texts['Player Name']='Testmann'");button(pg,'Select');button(pg,'Continue')
    check(pg.evaluate("aotd.rooms.screen")=='CAREER','a new career by taps')
    def saves_tab():
        pg.evaluate("aotd.rooms.screen");tap_el(pg,'.rab-badge') if pg.evaluate("!!document.querySelector('.rab-badge')&&document.querySelector('.rab-badge').getClientRects().length>0") else pg.keyboard.press('F10')
        pg.wait_for_timeout(300);pg.locator('.rab-menu button',has_text='Saves').first.tap();pg.wait_for_timeout(200)
    saves_tab();shot(pg,'saves-tab')
    with pg.expect_download() as dl: pg.locator('.rab-menu button',has_text='To file').first.tap()
    out=os.path.join(d,'career.rabsave');dl.value.save_as(out)
    check(json.load(open(out)).get('data',{}).get('name')=='Testmann','the career out as a .rabsave file')
    pg.locator('.rab-menu input[accept*=rabsave]').set_input_files(out);pg.wait_for_timeout(500)
    check('Added as Place 2' in pg.locator('.rab-menu').inner_text(),'and back in, into the next free place')
    pg.locator('.rab-menu button',has_text='Load').nth(1).tap();pg.wait_for_timeout(300);step(pg)
    check(pg.evaluate("aotd.rooms.screen")=='CAREER' and pg.evaluate("aotd.rooms.careerSlot")==1,'and loaded from the menu')
    check(not errs,'saves: no page errors %s'%errs[:3]);ctx.close()
    b.close()
srv.shutdown()
print('aotd phone page: %s'%('%d FAILED'%len(fails) if fails else 'all checks passed'));sys.exit(1 if fails else 0)
