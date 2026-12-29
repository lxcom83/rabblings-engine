"""Sticks and pads in a real browser, with made-up devices (navigator.getGamepads replaced): a Thrustmaster T.Flight Hotas
   Neo as Chrome on Windows reports such a stick (ten axes, the throttle on 2 resting at an end, the hat on 9 resting at 3.29,
   14 buttons) and a standard Xbox pad. Red Baron 3D (cockpit and outside views) and Rabblings Skies (no game files):
   the throttle moves the throttle and never the view, the hat looks about, the pad's right stick still looks, the
   buttons press the game's keys, the Stick panel and its layouts, no page errors.
     python3 tests/sticks_page.py <Red Baron's folder (the one holding Data and Single)> [-v]
   Without the folder only Skies is run. Needs playwright with chromium."""
import functools,http.server,threading,sys,glob,os
from playwright.sync_api import sync_playwright
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
args=[a for a in sys.argv[1:] if not a.startswith('-')]
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
n=0;bad=0
def check(ok,what):
    global n,bad;n+=1
    if not ok: bad+=1;print('FAIL  '+what)
    elif '-v' in sys.argv: print('ok    '+what)
FAKE="""(()=>{const B=k=>Array.from({length:k},()=>({pressed:false,value:0,touched:false}));
  const neo={id:'Thrustmaster T.Flight Hotas Neo (Vendor: 044f Product: b6a2)',index:0,connected:true,mapping:'',timestamp:0,axes:[0,0,1,0,0,0,0,0,0,3.2857142857142856],buttons:B(14)};
  const pad={id:'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)',index:1,connected:true,mapping:'standard',timestamp:0,axes:[0,0,0,0],buttons:B(17)};
  const xin={id:'Xbox 360 Controller (XInput STANDARD GAMEPAD)',index:2,connected:true,mapping:'standard',timestamp:0,axes:[0,0,0,-1],buttons:B(17)};   /* a T.Flight without its PC driver: the throttle is axis 3 */
  window.__dev={neo,pad,xin,on:[]};Object.defineProperty(navigator,'getGamepads',{value:()=>window.__dev.on.slice(),configurable:true});
  window.__keys=[];addEventListener('keydown',e=>{if(e.rabstick)window.__keys.push(e.code);},true);})();"""
def plug(pg,which): pg.evaluate("w=>{window.__dev.on=w.map(k=>window.__dev[k]);}",which)
def ax(pg,dev,i,v): pg.evaluate("([d,i,v])=>{window.__dev[d].axes[i]=v;}",[dev,i,v])
def btn(pg,dev,i,on): pg.evaluate("([d,i,o])=>{const b=window.__dev[d].buttons[i];b.pressed=o;b.value=o?1:0;}",[dev,i,on])
def ctx_page(b):
    ctx=b.new_context(viewport={'width':1100,'height':800});pg=ctx.new_page();errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:300]));pg.on('console',lambda m:m.type=='error' and errs.append(m.text[:300]))
    pg.add_init_script(FAKE);return ctx,pg,errs
def skies(b):
    ctx,pg,errs=ctx_page(b)
    pg.goto('http://127.0.0.1:%d/skies/index.html'%srv.server_port);pg.wait_for_function("window.RabSkies&&window.RabSticks",timeout=60000);pg.wait_for_timeout(500)
    check(pg.evaluate("RabSticks.PRESETS.length")>=16,'Skies: the layouts from input/sticks.yaml')
    pg.evaluate('RabSkies.fly()');pg.wait_for_function("RabSkies.state().mode==='fly'&&RabSkies.me",timeout=90000)
    plug(pg,['neo']);pg.wait_for_timeout(200)
    I=lambda:pg.evaluate("RabSkies.controls.input(1/60)")
    I();ax(pg,'neo',2,-1);r=I();check(abs(r['throttle']-1)<.01,'Skies: the Neo\'s throttle pushed forward: full throttle (%.2f)'%r['throttle'])
    ax(pg,'neo',2,0);r=I();check(abs(r['throttle']-.5)<.01 and r['yaw']==0 and r['roll']==0 and r['pitch']==0,'Skies: half throttle, and nothing else moved: '+str(r))
    ax(pg,'neo',5,1);r=I();check(r['yaw']<-.9,'Skies: the twist is the rudder');ax(pg,'neo',5,0)
    pg.evaluate("window.__keys=[]");btn(pg,'neo',2,True);pg.wait_for_timeout(150);btn(pg,'neo',2,False);pg.wait_for_timeout(150)
    check('KeyC' in pg.evaluate("window.__keys"),'Skies: the stick\'s button 3 is View (C)')
    btn(pg,'neo',8,True);pg.wait_for_timeout(200);btn(pg,'neo',8,False);pg.wait_for_timeout(300)
    check(pg.evaluate("!!document.querySelector('.rab-menu:not([hidden])')"),'Skies: the stick\'s button 9 opens the Rabblings menu')
    pg.keyboard.press('Escape');pg.wait_for_timeout(200)
    plug(pg,['pad']);pg.wait_for_timeout(100);btn(pg,'pad',7,True);t0=I()['throttle'];
    for k in range(30): r=I()
    btn(pg,'pad',7,False);check(r['throttle']>t0,'Skies: the Xbox pad\'s right trigger opens the throttle')
    pg.evaluate("RabSticks.open()");pg.wait_for_selector('#rabsticks');check(pg.locator('#rabsticks select').count()>=1 and 'Xbox' in pg.inner_text('#rabsticks'),'Skies: the Stick panel, its Layout list')
    pg.evaluate("RabSticks.close()")
    check(not errs,'Skies: no page errors '+str(errs[:3]));ctx.close()
def redbaron(b,A):
    D=A+'/Data';files=[D+'/'+f for f in ['rb.vol','3dpatch/3dpatch.vol','Acspecs.dat','FMPARAMS.DAT','FMPARAM3.DAT','ACSPECS3.DAT','rbshell.vol','OBJDAT.DAT','squadron.dat','Pilots.dat','FORMATNS.DAT']+['BARON%d.TED'%i for i in range(5)] if os.path.exists(D+'/'+f)]
    def ci(folder,name):
        for f in glob.glob(folder+'/*'):
            if os.path.basename(f).lower()==name.lower(): return f
    files+=[f for f in [ci(D+'/Video','RMMAIN.FLC')] if f]
    files+=sorted(f for f in glob.glob(A+'/Single/*') if f.lower().endswith(('.dsc','.dat','.mis')))
    ctx,pg,errs=ctx_page(b)
    pg.add_init_script("try{localStorage.setItem('rb3d.films','off');localStorage.setItem('rb3d.music','off');localStorage.setItem('rb3d.sound','off');}catch(e){}")
    pg.goto('http://127.0.0.1:%d/redbaron/index.html?look=c'%srv.server_port);pg.wait_for_timeout(600)
    pg.locator('#loadbox input[type=file]:not([webkitdirectory])').first.set_input_files(files);pg.wait_for_timeout(800)
    pg.locator('#loadbox button:has-text("Open the hangar")').click()
    pg.locator('#rbshell button.plate[data-id=single]:visible').first.wait_for(state='visible',timeout=180000)
    pg.evaluate("rb.fly()");pg.wait_for_function("rb.me&&RabRBKeys.state",timeout=180000);pg.wait_for_timeout(500)
    plug(pg,['neo']);pg.wait_for_timeout(300)
    look=lambda:pg.evaluate("[RabRBPit.look.yaw,RabRBPit.look.pitch]")
    thr=lambda:pg.evaluate("rb.me.throttle")
    for v in ['cockpit','chase']:
        pg.evaluate("v=>{rb.view=v;}",v);pg.wait_for_timeout(400);l0=look();cam0=pg.evaluate("rb.camera.quaternion.toArray()")
        pos=[1,.3,-.4,-1] if v=='cockpit' else [1,0,-1]
        for x in pos: ax(pg,'neo',2,x);pg.wait_for_timeout(500)
        l1=look();t=thr()
        check(abs(l1[0]-l0[0])<.02 and abs(l1[1]-l0[1])<.02,'Red Baron, %s view: moving the throttle never turns the pilot\'s view (%s -> %s)'%(v,l0,l1))
        check(t>.8,'Red Baron, %s view: the throttle pushed forward opens it (%.2f)'%(v,t))
        if v=='chase':
            ax(pg,'neo',2,1);pg.wait_for_timeout(1500)
            check(thr()<.2,'Red Baron, outside: the throttle pulled back closes it (%.2f)'%thr())
            check(pg.evaluate("RabRBKeys.state.stickcam")==False,'Red Baron, outside: the throttle does not move the outside camera')
    pg.evaluate("rb.view='cockpit'");pg.wait_for_timeout(300)
    ax(pg,'neo',9,-0.4285714);pg.wait_for_timeout(900);l=look();check(l[0]<-1.2,'Red Baron: the hat pushed right looks right (%.2f)'%l[0])
    ax(pg,'neo',9,3.2857142857142856);pg.wait_for_timeout(900);check(abs(look()[0])<.3,'Red Baron: the hat let go looks ahead again')
    pg.evaluate("window.__keys=[]");btn(pg,'neo',3,True);pg.wait_for_timeout(150);btn(pg,'neo',3,False);pg.wait_for_timeout(150)
    check('KeyE' in pg.evaluate("window.__keys"),'Red Baron: the stick\'s button 4 is Target (E)')
    pg.evaluate("window.__keys=[]");btn(pg,'neo',2,True);pg.wait_for_timeout(150);btn(pg,'neo',2,False);pg.wait_for_timeout(300)
    check('F3' in pg.evaluate("window.__keys"),'Red Baron: the stick\'s button 3 is View: from the cockpit (F1) to the next, F3 '+str(pg.evaluate("window.__keys")))
    pg.evaluate("rb.view='cockpit'");pg.wait_for_timeout(200)
    # the Xbox pad: right stick looks, the d-pad the fixed views, still as before
    plug(pg,['pad']);pg.wait_for_timeout(200);ax(pg,'pad',2,1);pg.wait_for_timeout(900);l=look();ax(pg,'pad',2,0)
    check(l[0]<-1,'Red Baron: the Xbox pad\'s right stick still looks about (%.2f)'%l[0])
    btn(pg,'pad',12+1,True);pg.wait_for_timeout(900);l=look();btn(pg,'pad',13,False)
    check(abs(abs(l[0])-3.14)<.4,'Red Baron: the d-pad down looks back (%.2f)'%l[0])
    btn(pg,'pad',9,True);pg.wait_for_timeout(150);btn(pg,'pad',9,False);pg.wait_for_timeout(400)
    check(pg.locator('.rbsim[data-id=endflight]').count()==1,'Red Baron: the pad\'s Menu button is the End Flight menu')
    btn(pg,'pad',13,True);pg.wait_for_timeout(500);btn(pg,'pad',13,False);btn(pg,'pad',1,True);pg.wait_for_timeout(300);btn(pg,'pad',1,False);pg.wait_for_timeout(300)
    check(pg.locator('.rbsim[data-id=endflight]').count()==0,'Red Baron: the pad works that menu: B goes back')
    # both together: the stick flies, the pad's right stick looks
    plug(pg,['neo','pad']);ax(pg,'neo',2,-1);pg.wait_for_timeout(600);check(thr()>.8,'Red Baron: with the stick and a pad both on, the stick\'s throttle still works')
    # a stick that shows as an Xbox pad (no PC driver): its throttle on axis 3 must not turn the view (looking with it would
    # swing the view up to 2.6 radians; the view stays within a few degrees of ahead while it eases back from the last check)
    plug(pg,[]);pg.wait_for_timeout(200);pg.evaluate("rb.view='cockpit'");plug(pg,['xin']);pg.wait_for_timeout(1500);l0=look()
    for x in [-.3,.4,1,.2]: ax(pg,'xin',3,x);pg.wait_for_timeout(450)
    l1=look();check(abs(l1[0])<.2 and abs(l1[1])<.2,'Red Baron: a stick showing as an Xbox pad: its throttle (axis 3) never turns the view (%s -> %s)'%(l0,l1))
    nb=pg.locator('#rabsticks-note button:has-text("Flight stick")')
    check(nb.count()==1 and nb.is_visible() and pg.get_attribute('#rabsticks-note','title'),'Red Baron: it is offered the flight stick layout, one button with a hover tip')
    if nb.count(): nb.click();pg.wait_for_timeout(200)
    check(pg.evaluate("RabSticks.cfg(window.__dev.xin).preset")=='tflight-xbox','Red Baron: the button sets it up as a T.Flight in Xbox mode')
    ax(pg,'xin',3,1);pg.wait_for_timeout(1200);t1=thr();ax(pg,'xin',3,-1);pg.wait_for_timeout(1500);t2=thr();l2=look()
    check(abs(t1-t2)>.6 and abs(l2[0])<.2 and abs(l2[1])<.2,'Red Baron: then the lever is the throttle (%.2f, %.2f) and the view stays (%s -> %s)'%(t1,t2,l1,l2))
    pg.evaluate("RabSticks.choose(window.__dev.xin,'auto')")
    check(not errs,'Red Baron: no page errors '+str(errs[:3]));ctx.close()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--disable-gpu-vsync'])
    skies(b)
    if args: redbaron(b,args[0].rstrip('/'))
    b.close()
print('%d checks, %d failed'%(n,bad));sys.exit(1 if bad else 0)
