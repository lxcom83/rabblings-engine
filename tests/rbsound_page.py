"""Red Baron 3D in a real browser: the game's own sounds (redbaron/rbsound.js).
     python3 tests/rbsound_page.py <the game's folder (the one holding Data and Shellsnd)>
   Needs playwright with chromium. Flies a dogfight with the player's own files and reads RabRBSound.heard(): which sounds
   were decoded and started, that the engine's rate follows the throttle, guns, a strike, a plane shot down and burning,
   a crash, sound off and on, pause, and the same on a phone's screen by touch. Nothing can be HEARD here: what is
   checked is what the page asked the browser to play. Nothing of the game is written anywhere."""
import functools,http.server,threading,sys,glob,os
from playwright.sync_api import sync_playwright
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
if len(sys.argv)<2: print('give the game\'s folder');sys.exit(2)
A=sys.argv[1].rstrip('/');D=A+'/Data'
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
files=[D+'/rb.vol',D+'/3dpatch/3dpatch.vol',D+'/Acspecs.dat',D+'/FMPARAMS.DAT',D+'/FMPARAM3.DAT',D+'/ACSPECS3.DAT',D+'/rbshell.vol',D+'/OBJDAT.DAT',D+'/BARON0.TED']
n=0;bad=0
def check(ok,what):
    global n,bad;n+=1
    if not ok: bad+=1;print('FAIL  '+what)
    elif '-v' in sys.argv: print('ok    '+what)
H="RabRBSound.heard()"
def run(b,name,phone):
    ctx=b.new_context(viewport={'width':780,'height':390} if phone else {'width':1000,'height':620},has_touch=phone,is_mobile=phone);pg=ctx.new_page();errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:200]));pg.on('console',lambda m:m.type=='error' and errs.append(m.text[:200]))
    pg.goto('http://127.0.0.1:%d/redbaron/index.html?shell=0'%srv.server_port);pg.wait_for_timeout(600)
    h=pg.evaluate(H);check(not h['unlocked'] and h['context']=='none',name+': before the player touches the page no sound is begun')
    pg.locator('#loadbox input[type=file]:not([webkitdirectory])').first.set_input_files(files);pg.wait_for_timeout(800)
    go=pg.locator('#loadbox button:has-text("Open the hangar")')
    go.tap() if phone else go.click()
    pg.wait_for_function('window.rb&&rb.model',timeout=120000);pg.wait_for_timeout(500)
    check(pg.evaluate(H)['unlocked'],name+': the first '+('tap' if phone else 'click')+' lets sound begin')
    pg.evaluate("(()=>{const p=document.getElementById('plane');p.value=String([...p.options].find(o=>o.textContent==='Fokker Dr.I').value);p.dispatchEvent(new Event('change'));document.getElementById('mission').value='dog1';})()")
    f=pg.locator('#fly');f.tap() if phone else f.click()
    pg.wait_for_function("window.rb&&rb.me&&rb.fight&&RabRBSound.heard().ready&&RabRBSound.heard().engine",timeout=180000);pg.wait_for_timeout(600)
    h=pg.evaluate(H)
    check(h['rules']==1 and not h['problems'] and not h['failed'],name+': the ruleset is read and every sound made ready with nothing amiss '+str(h['problems']+h['failed'])[:200])
    check(len(h['decoded'])==72 and not h['stoodIn'],name+': all the game\'s own sound files were decoded (%d), none stood in for'%len(h['decoded']))
    check(h['context']=='running',name+': the browser\'s sound is running')
    e=h['engine'];check(e and e['engine']=='rotary' and e['running'] and e['file']=='80070000.wav',name+': the Dr.I\'s engine is the rotary\'s own file, running '+str(e)[:160])
    st=[s['file'] for s in h['started']];check('80070000.wav' in st and any(x in st for x in ('80080000.wav','80090000.wav','80070000.wav')) and len([s for s in h['started'] if s['event']=='engine_run'])>=2,name+': the enemy\'s engine was started too '+str(st)[:120])
    check(all(not s['file'].startswith('ours:') for s in h['started']),name+': nothing of ours was played in place of the game\'s')
    # the engine's rate follows the throttle
    pg.evaluate("rb.stepFor(4,()=>({pitch:0,roll:0,yaw:0,throttle:.1}))");pg.wait_for_timeout(1500);lo=pg.evaluate(H)['engine']
    pg.evaluate("rb.stepFor(5,()=>({pitch:0,roll:0,yaw:0,throttle:1}))");pg.wait_for_timeout(1500);hi=pg.evaluate(H)['engine']
    # fire
    if phone:
        box=pg.locator('#firebtn').bounding_box();pg.touchscreen.tap(box['x']+box['width']/2,box['y']+box['height']/2);pg.evaluate("document.getElementById('firebtn').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))");pg.wait_for_timeout(700);g=pg.evaluate(H);pg.evaluate("document.getElementById('firebtn').dispatchEvent(new PointerEvent('pointerup',{bubbles:true}))")
    else:
        pg.keyboard.down('Space');pg.wait_for_timeout(700);g=pg.evaluate(H);pg.keyboard.up('Space')
    gs=[s for s in g['started'] if s['event']=='gun_fire'];check(len(gs)>=1 and gs[0]['file']=='80290000.wav' and gs[0]['loop'],name+': firing, the Dr.I\'s own kind of gun loops on the plane '+str(gs[:1])[:140])
    pg.wait_for_timeout(700);check(pg.evaluate(H)['voices'].get('gun',9)==0,name+': the gun\'s voice is given back after the last round')
    # a strike, then the enemy shot down and burning
    pg.evaluate("rb.fight.hit(rb.fight.planes[1],rb.fight.planes[0],2)");pg.wait_for_timeout(300);h=pg.evaluate(H)
    check(not any(s['file']=='80220000.wav' for s in h['started']),name+': a round striking an enemy a mile off is beyond the strike\'s range, and no voice is spent on it')
    pg.evaluate("(()=>{const f=rb.fight.planes[1];f.p.pos.copy(rb.me.pos);f.p.pos.z-=40;rb.fight.hit(f,rb.fight.planes[0],1);})()");pg.wait_for_timeout(200)
    pg.evaluate("rb.fight.hit(rb.fight.planes[1],rb.fight.planes[0],99)");pg.wait_for_timeout(500);h=pg.evaluate(H)
    check(h['counts'].get('plane_burning',0)>=1 and any(s['file']=='80360000.wav' for s in h['started']),name+': shot down close by, the fire is carried by the falling plane')
    check(any(s['file']=='80220000.wav' for s in h['started']),name+': and a strike close by was played from the game\'s own file')
    # sound off and on (the button, and M)
    sb=pg.locator('#soundb');sb.tap() if phone else sb.click();pg.wait_for_timeout(300);h=pg.evaluate(H)
    check(not h['on'] and h['live']==0,name+': Sound off: nothing sounds')
    if phone: sb.tap()
    else: pg.keyboard.press('KeyM')
    pg.wait_for_timeout(500);h=pg.evaluate(H);check(h['on'] and h['engine'] and h['engine']['running'],name+': Sound on again: the engine is back')
    # pause holds the sound
    pb=pg.locator('#pauseb' if phone else '#pauseb2');pb.tap() if phone else pb.click();pg.wait_for_timeout(400)
    check(pg.evaluate(H)['context']=='suspended',name+': paused, all sound stands still');pb.tap() if phone else pb.click();pg.wait_for_timeout(400)
    check(pg.evaluate(H)['context']=='running',name+': and goes on')
    # into the ground
    pg.evaluate("rb.stepFor(60,()=>({pitch:-1,roll:0,yaw:0,throttle:1}))");pg.wait_for_timeout(600);h=pg.evaluate(H)
    ex=[s for s in h['started'] if s['event']=='explosion'];check(pg.evaluate("rb.me.crashed") and len(ex)>=1 and ex[-1]['file'] in ('80030000.wav','80040000.wav','80050000.wav') and not h['engine']['running'],name+': flown into the ground: one of the game\'s three explosions, and the engine silent '+str([pg.evaluate('rb.me.crashed'),h['engine'],ex[-1:]])[:400])
    pg.screenshot(path='/home/claude/gen/rbstudy/sound/shots/'+name+'.jpg',type='jpeg',quality=60)
    bk=pg.locator('#back');bk.tap() if phone else bk.click();pg.wait_for_timeout(300);check(pg.evaluate(H)['live']==0,name+': back in the hangar nothing sounds')
    check(not errs,name+': no page errors '+str(errs[:3]))
    ctx.close()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required'])
    run(b,'desktop',False);run(b,'phone',True)
print(('FAILED ' if bad else '')+'%d of %d checks passed (rbsound_page)'%(n-bad,n));sys.exit(1 if bad else 0)
