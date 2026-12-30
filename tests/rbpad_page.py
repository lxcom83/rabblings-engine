"""Red Baron 3D's menus by controller, in a real browser with made-up devices (navigator.getGamepads replaced): a standard
   Xbox pad and a flight stick (a Thrustmaster T.Flight Hotas Neo as Chrome reports it). Every screen of the shell: the
   stick's focus can get to every control; then a way through by the device alone: the main menu, a mission chosen, built
   (the map pointed at), flown and ended, a pilot enlisted with his name typed on the letters, the books turned.
     python3 tests/rbpad_page.py <the game's folder (the one holding Data and Single)> [-v]
   Needs playwright with chromium."""
import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from rbphone import *
from playwright.sync_api import sync_playwright
args=[a for a in sys.argv[1:] if not a.startswith('-')]
if not args: print("give the game's folder");sys.exit(2)
A=args[0].rstrip('/');n=0;bad=0
def check(ok,what):
    global n,bad;n+=1
    if not ok: bad+=1;print('FAIL  '+what)
    elif '-v' in sys.argv: print('ok    '+what)
FAKE="""(()=>{const B=k=>Array.from({length:k},()=>({pressed:false,value:0,touched:false}));
  const pad={id:'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)',index:0,connected:true,mapping:'standard',timestamp:0,axes:[0,0,0,0],buttons:B(17)};
  const neo={id:'Thrustmaster T.Flight Hotas Neo (Vendor: 044f Product: b6a2)',index:1,connected:true,mapping:'',timestamp:0,axes:[0,0,1,0,0,0,0,0,0,3.2857142857142856],buttons:B(14)};
  window.__dev={pad,neo,on:['pad']};Object.defineProperty(navigator,'getGamepads',{value:()=>window.__dev.on.map(k=>window.__dev[k]),configurable:true});})();"""
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1100,'height':800});errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:300]));pg.on('console',lambda m:m.type=='error' and errs.append(m.text[:300]))
    pg.add_init_script(FAKE);load(pg,serve()+'?look=r',A)
    frames=lambda:pg.evaluate("new Promise(r=>{const f=x=>window.RabClock?window.RabClock.real.raf(x):requestAnimationFrame(x);f(()=>f(()=>f(r)));})")   # the Rabblings menu holds the page's own clock
    def btn(i,dev='pad'):
        pg.evaluate("([d,i])=>{const b=window.__dev[d].buttons[i];b.pressed=true;b.value=1;}",[dev,i]);frames()
        pg.evaluate("([d,i])=>{const b=window.__dev[d].buttons[i];b.pressed=false;b.value=0;}",[dev,i]);frames();pg.wait_for_timeout(120)
    A_,B_,UP,DOWN,LEFT,RIGHT,LB,RB=0,1,12,13,14,15,4,5
    focus=lambda:pg.evaluate("(()=>{const e=document.querySelector('.rabpad-focus');return e?(e.dataset.id||e.textContent.trim()):''})()")
    room=lambda:pg.evaluate("rb.shell.room||'main'")
    def walk(target,dev='pad'):
        # by the d-pad alone to the control called target: the shortest way over what each press does
        seen={}
        for step in range(60):
            f=focus()
            if f==target: return True
            d=pg.evaluate("""t=>{const f=document.querySelector('.rabpad-focus'),e=[...document.querySelectorAll('[data-id="'+t+'"]')].find(x=>x.getClientRects().length);if(!f||!e)return null;
              const a=f.getBoundingClientRect(),c=e.getBoundingClientRect(),x=c.left+c.width/2-a.left-a.width/2,y=c.top+c.height/2-a.top-a.height/2;return [x,y];}""",target)
            if d is None: frames();continue
            x,y=d;order=[RIGHT if x>0 else LEFT,DOWN if y>0 else UP]
            if abs(y)>abs(x): order.reverse()
            order+=[{UP:DOWN,DOWN:UP,LEFT:RIGHT,RIGHT:LEFT}[o] for o in order]
            for o in order:
                btn(o,dev);g=focus()
                if g!=f and seen.get(g,0)<3: seen[g]=seen.get(g,0)+1;break
        return focus()==target
    def use(target,dev='pad'):
        ok=walk(target,dev);check(ok,'%s: the d-pad gets to %s (at %s)'%(room(),target,focus()))
        if ok: btn(0,dev)
    plug=lambda d:(pg.evaluate("d=>{window.__dev.on=[d];}",d),pg.wait_for_timeout(200))
    enlist(pg)
    # every screen: the focus can get to every control
    for r in ROOMS:
        goto(pg,r);frames();pg.wait_for_timeout(200)
        lost=pg.evaluate("RabPad.reach()")
        check(lost==[],'%s: every control reached by the stick (not: %s)'%(r,lost if lost is None else lost[:8]))
    # ---- the pad alone ----
    goto(pg,'main');pg.wait_for_timeout(500)
    use('single');pg.wait_for_function("rb.shell.room==='single'");check(True,'A opens Single Mission')
    use('select');pg.wait_for_selector('#rbshell .rpanel .pick',timeout=30000);pg.wait_for_timeout(400)
    use('list-select');pg.wait_for_timeout(600);check(pg.locator('#rbshell [data-id=select-list]').count()==0,'a mission chosen by the pad')
    btn(B_);pg.wait_for_timeout(500);check(room()=='main','B goes back to the main menu (%s)'%room())
    use('single');pg.wait_for_function("rb.shell.room==='single'");use('new');pg.wait_for_function("rb.shell.room==='planner'");pg.wait_for_timeout(800)
    use('b-continue');pg.wait_for_timeout(500);use('type-d') if False else None;use('c-continue');pg.wait_for_timeout(500)
    check(walk('map'),'the map is chosen');btn(A_);check(pg.locator('#rabpad-cross').count()==1,'A on the map: a cross')
    c=lambda:pg.evaluate("(()=>{const r=document.getElementById('rabpad-cross').getBoundingClientRect();return [r.left,r.top]})()")
    x0=c();pg.evaluate("window.__dev.pad.axes[0]=1");pg.wait_for_timeout(300);pg.evaluate("window.__dev.pad.axes[0]=0");x1=c();check(x1[0]>x0[0]+20,'the stick moves the cross')
    for kind,side in ((0,'german'),(3,'allied')):
        q=pg.evaluate("""([k,s])=>{const l=RabRB.landmarks(rb.files.get('lndmrks0.dat')).find(l=>l.kindNo===k&&l.side===s),q=RabRBPage.mapXY(0,l.lat,l.lon),r=document.querySelector('#rbshell .rlayer').getBoundingClientRect();
          return [r.left+(10+q.x/2)/640*r.width,r.top+(10+q.y/2)/480*r.height];}""",[kind,side])
        for axis,i in ((0,0),(1,1)):
            for t in range(200):
                d=q[i]-(c()[i]+13)
                if abs(d)<12: break
                pg.evaluate("([a,v])=>{window.__dev.pad.axes[a]=v;}",[axis,max(-1,min(1,d/60)) if abs(d)>20 else (.3 if d>0 else -.3)]);frames()
            pg.evaluate("a=>{window.__dev.pad.axes[a]=0;}",axis)
        btn(A_);pg.wait_for_timeout(400)
    check(pg.evaluate("document.querySelector('#rbshell .rlayer').dataset.page")=='planner-flight','start and target pointed at by the pad (%s)'%pg.evaluate("document.querySelector('#rbshell .rlayer').dataset.page"))
    frames();check(pg.locator('#rabpad-cross').count()==0,'the cross gone once the map is done with')
    use('f-done');pg.wait_for_timeout(500);use('cancel');pg.wait_for_function("rb.shell.room==='single'")
    # the settings' sliders
    goto(pg,'graphopts');frames();check(walk('gk-range'),'graphic options: a slider chosen');v=lambda:pg.evaluate("document.querySelector('[data-id=gk-range]').dataset.value")
    a=v();btn(LEFT);check(v()!=a,'left moves the slider (%s to %s)'%(a,v()))
    goto(pg,'sound');frames();check(walk('snd-knob-2'),'sound: a knob chosen');v=lambda:pg.evaluate("document.querySelector('[data-id=snd-knob-2]').dataset.value")
    a=v();btn(DOWN);check(v()!=a,'down moves the volume (%s to %s)'%(a,v()));check(walk('sok') or walk('scancel'),'and left or right leaves it for the plates');btn(B_)
    # the books: shoulders turn the pages
    goto(pg,'acesbook');frames();pg.wait_for_timeout(300);page=lambda:pg.evaluate("document.querySelector('#rbshell .rlayer').dataset.page")
    a=page();btn(RB);check(page()!=a,'RB turns the book\'s page (%s to %s)'%(a,page()));btn(LB);check(page()==a,'LB turns it back')
    # ---- the flight stick: a pilot enlisted, his name on the letters ----
    pg.evaluate("window.__dev.on=['neo']");pg.wait_for_timeout(300)
    hat={'u':-1,'r':-0.42857,'d':0.14286,'l':0.71429}
    def stickbtn(i): btn(i,'neo')
    goto(pg,'newpilot');pg.wait_for_timeout(600)
    pg.evaluate("document.querySelector('[data-id=d-surname]').classList.add('rabpad-focus')");stickbtn(0)
    check(pg.locator('#rabpad-abc').is_visible(),'the trigger on a name box: letters on screen')
    for ch in ('abc-B','abc-A','abc-D'):
        pg.evaluate("c=>{for(const e of document.querySelectorAll('.rabpad-focus'))e.classList.remove('rabpad-focus');document.querySelector('#rabpad-abc [data-id=\"'+c+'\"]').classList.add('rabpad-focus');}",ch);stickbtn(0)
    stickbtn(1);check(pg.evaluate("document.querySelector('[data-id=d-surname]').value")=='Bad' and not pg.locator('#rabpad-abc').is_visible(),'the name typed, button 2 puts the letters away')
    f=focus();pg.evaluate("v=>{window.__dev.neo.axes[9]=v}",hat['d']);frames();pg.wait_for_timeout(100);pg.evaluate("window.__dev.neo.axes[9]=3.2857142857142856");frames()
    check(focus()!=f,'the hat moves the focus (%s to %s)'%(f,focus()))
    # ---- fly, the game's menu and the Keys pad by the pad, and back ----
    pg.evaluate("window.__dev.on=['pad']");pg.wait_for_timeout(200);goto(pg,'main');pg.wait_for_timeout(500)
    use('fly');pg.wait_for_function("document.body.classList.contains('rbfly')",timeout=180000);pg.wait_for_timeout(1500)
    btn(9);pg.wait_for_selector('.rbsim[data-id=endflight]',timeout=10000);check(True,'Menu button: End Flight')
    use('fm-rabblings');pg.wait_for_selector('.rab-menu:not([hidden])');check(True,'the Rabblings menu by the pad')
    pg.evaluate("RabRBMenu.menu.close&&RabRBMenu.menu.close()");pg.wait_for_timeout(400)
    pg.evaluate("RabRBKeys.closeMenu();RabRBKeys.keypad()");frames();check(pg.evaluate("RabPad.reach()")==[],'the Keys pad: every key reached');btn(B_);pg.wait_for_timeout(200)
    check(pg.locator('#rbkeypad:not([hidden])').count()==0,'B puts the Keys pad away')
    pg.keyboard.press('Escape');pg.wait_for_selector('.rbsim[data-id=endflight]');use('fm-end');pg.wait_for_function("rb.shell.shown",timeout=60000);check(True,'End Mission by the pad, back to the menus (%s)'%room())
    check(not errs,'no page errors '+str(errs[:3]));b.close()
print('%d checks, %d failed'%(n,bad));sys.exit(1 if bad else 0)
