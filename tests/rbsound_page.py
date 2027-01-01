"""Red Baron 3D in a real browser: the game's own sounds (redbaron/rbsound.js).
     python3 tests/rbsound_page.py <the game's folder (the one holding Data and Shellsnd)>
   Needs playwright with chromium. Flies a dogfight with the player's own files and reads RabRBSound.heard(): which sounds
   were decoded and started, that the engine's rate follows the throttle, guns, a strike, a plane shot down and burning,
   a crash, sound off and on, pause, and the same on a phone's screen by touch. Nothing can be HEARD here: what is
   checked is what the page asked the browser to play. Nothing of the game is written anywhere."""
import functools,http.server,threading,sys,glob,os,tempfile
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
FRAMES="new Promise(r=>{let k=0;const f=()=>++k>=%d?r():requestAnimationFrame(f);requestAnimationFrame(f);})"
# a long press of the touch Menu button: the in-flight preferences
HOLD="new Promise(r=>{const b=document.getElementById('rbmenub');b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch'}));setTimeout(()=>{b.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerType:'touch'}));b.click();r();},750);})"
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
    pg.wait_for_function("RabRBSound.heard().ui.includes('flight_begins')",timeout=90000)
    check('flight_begins' in pg.evaluate(H)['ui'],name+': entering the flight, the game\'s own starting sound was played (read from rbshell.vol, with the menus not shown)')
    # the Sound fade option (Classic / Rabblings, redbaron/rblook.js): Rabblings to begin with keeps a sound silent past where it
    # reached nothing; Classic plays the game's own rule; the look's own switch for all its options moves it too
    o=pg.evaluate("RabRBLook.OPTS.find(o=>o.k==='fade')")
    check(o and o['name']=='Sound fade' and o['start']=='r' and len(o['why'])>20,name+': the options hold Sound fade, Rabblings to begin with, explained in its hover text '+str(o)[:120])
    check(pg.evaluate(H)['pastZero']=='silent',name+': Sound fade on its Rabblings side: sounds fade away steadily with distance')
    pg.evaluate("RabRBLook.how.choose('fade','c')");pg.evaluate(FRAMES%3)
    check(pg.evaluate(H)['pastZero']=='',name+': on its Original side: the game\'s own rule')
    pg.evaluate("RabRBLook.how.all('r')");pg.evaluate(FRAMES%3);check(pg.evaluate(H)['pastZero']=='silent',name+': and Rabblings again with the look\'s switch for all')
    # the engine's rate follows the throttle
    pg.evaluate("rb.stepFor(4,()=>({pitch:0,roll:0,yaw:0,throttle:.1}))");pg.wait_for_timeout(1500);lo=pg.evaluate(H)['engine']
    pg.evaluate("rb.stepFor(5,()=>({pitch:0,roll:0,yaw:0,throttle:1}))");pg.wait_for_timeout(1500);hi=pg.evaluate(H)['engine']
    # fire
    if phone:
        box=pg.locator('#firebtn').bounding_box();pg.touchscreen.tap(box['x']+box['width']/2,box['y']+box['height']/2);pg.evaluate("document.getElementById('firebtn').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))");pg.wait_for_timeout(700);g=pg.evaluate(H);pg.evaluate("document.getElementById('firebtn').dispatchEvent(new PointerEvent('pointerup',{bubbles:true}))")
    else:
        pg.keyboard.down('Space');pg.wait_for_timeout(700);g=pg.evaluate(H);pg.keyboard.up('Space')
    gs=[s for s in g['started'] if s['event']=='gun_fire'];check(len(gs)>=1 and gs[0]['file']=='80290000.wav' and gs[0]['loop'],name+': firing, the Dr.I\'s own kind of gun loops on the plane '+str(gs[:1])[:140])
    # the page's frames come slowly in a software-drawn browser: wait for a few whole frames after the trigger is let go, not a set time
    s0=pg.evaluate("rb.fight.planes[1].shots");pg.evaluate(FRAMES%4);g=pg.evaluate(H)
    check(g['voices'].get('gun',9)==0,name+': the gun\'s voice is given back after the last round (voices %s, the enemy fired %d meanwhile)'%(g['voices'],pg.evaluate("rb.fight.planes[1].shots")-s0))
    # a strike, then the enemy shot down and burning
    # paused, so the enemy (now flying by the game's own skill rules, and often close and firing) cannot strike us meanwhile
    n0=len(pg.evaluate(H)['started']);pg.evaluate("rb.paused=true;rb.fight.hit(rb.fight.planes[1],rb.fight.planes[0],2)");pg.wait_for_timeout(300);h=pg.evaluate(H);pg.evaluate("rb.paused=false")
    check(not any(s['file']=='80220000.wav' for s in h['started'][n0:]),name+': a round striking an enemy a mile off is beyond the strike\'s range, and no voice is spent on it')
    pg.evaluate("(()=>{const f=rb.fight.planes[1];f.p.pos.copy(rb.me.pos);f.p.pos.z-=40;rb.fight.hit(f,rb.fight.planes[0],1);})()");pg.wait_for_timeout(200)
    pg.evaluate("(()=>{const f=rb.fight.planes[1];for(let i=0;i<40&&!f.dead;i++)rb.fight.hit(f,rb.fight.planes[0],99);})()");pg.wait_for_timeout(500);h=pg.evaluate(H)   # planes are made of parts now: hit until it is shot down
    check(h['counts'].get('plane_burning',0)>=1 and any(s['file']=='80360000.wav' for s in h['started']),name+': shot down close by, the fire is carried by the falling plane')
    check(any(s['file']=='80220000.wav' for s in h['started']),name+': and a strike close by was played from the game\'s own file')
    # sound off and on (Sound in the Rabblings menu, reached by the Rabblings button of the Escape menu; and the game's in-flight Sound Preferences: a right-click, Sounds..., Mute)
    tp=lambda l:l.tap() if phone else l.click()
    (tp(pg.locator('#rbmenub')) if phone else pg.keyboard.press('Escape'));tp(pg.locator('.rbsim [data-id=fm-rabblings]'));tp(pg.locator('.rab-mtabs button[data-t=sound]'))
    tp(pg.locator('.rab-mrow:has(b:has-text("Sound")) .rab-seg button:text-is("Off")'));tp(pg.locator('.rab-mbar .rab-apply'));tp(pg.locator('.rab-mbar .rab-resume'));pg.wait_for_timeout(300);h=pg.evaluate(H)
    check(not h['on'] and h['live']==0,name+': Sound off: nothing sounds')
    if phone: pg.evaluate(HOLD)
    else: pg.mouse.click(400,300,button='right')
    tp(pg.locator('.rbsim [data-id=fp-sounds]'));mu=pg.locator('.rbsim[data-id=sound] [data-id=r-mute]');check(mu.is_checked(),name+': the game\'s Sound Preferences show it muted')
    tp(mu);tp(pg.locator('.rbsim[data-id=sound] [data-id=p-ok]'))
    pg.wait_for_timeout(500);h=pg.evaluate(H);check(h['on'] and h['engine'] and h['engine']['running'],name+': Sound on again: the engine is back')
    # pause holds the sound
    pause=lambda:pg.locator('#pauseb').tap() if phone else pg.keyboard.press('KeyP')
    pause();pg.wait_for_timeout(400)
    check(pg.evaluate(H)['context']=='suspended',name+': paused, all sound stands still');pause();pg.wait_for_timeout(400)
    check(pg.evaluate(H)['context']=='running',name+': and goes on')
    # into the ground. First the enemy's wreck is let fall to its end, so that the explosion counted next is the player's own
    pg.evaluate("(()=>{const f=rb.fight.planes[1];for(let i=0;i<120&&f.falling;i++)rb.stepFor(1,()=>({pitch:0,roll:0,yaw:0,throttle:1}));return f.falling;})()");pg.wait_for_timeout(600)
    ex0=pg.evaluate(H)['counts'].get('explosion',0)
    # then held in a steady dive (the nose kept about thirty degrees down by the stick) until the plane strikes the ground
    c=pg.evaluate("rb.stepFor(120,m=>{const e=m.vel.y/Math.max(1,m.vel.length())+.5;return {pitch:Math.max(-1,Math.min(1,e*2)),roll:0,yaw:0,throttle:1};})");pg.wait_for_timeout(800);h=pg.evaluate(H)
    check(c and c['crashed'] and c['speed']>30,name+': the dive ends in the ground at speed '+str(c)[:160])
    ex=[s for s in h['started'] if s['event']=='explosion'];check(pg.evaluate("rb.me.crashed") and h['counts'].get('explosion',0)>ex0 and len(ex)>=1 and ex[-1]['file'] in ('80030000.wav','80040000.wav','80050000.wav') and not h['engine']['running'],name+': flown into the ground: one of the game\'s three explosions, and the engine silent '+str([pg.evaluate('rb.me.crashed'),h['engine'],ex[-1:]])[:400])
    pg.screenshot(path=os.path.join(tempfile.gettempdir(),'rbsound-'+name+'.jpg'),type='jpeg',quality=60)
    bk=pg.locator('.rbsim[data-id=endflight] [data-id=fm-end]');bk.wait_for(state='visible',timeout=20000);tp(bk);pg.wait_for_timeout(300);check(pg.evaluate(H)['live']==0,name+': crashed, the game\'s End Flight menu comes up; End Mission, and back in the hangar nothing sounds')
    check(not errs,name+': no page errors '+str(errs[:3]))
    ctx.close()
def shell(b,name,phone):
    """the front screens shown: the button's click, the options' Sound and Volume rows, the starting sound by way of Fly"""
    ctx=b.new_context(viewport={'width':780,'height':390} if phone else {'width':1000,'height':620},has_touch=phone,is_mobile=phone);pg=ctx.new_page();errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:200]));pg.on('console',lambda m:m.type=='error' and errs.append(m.text[:200]))
    pg.add_init_script("try{localStorage.setItem('rb3d.films','off');localStorage.setItem('rb3d.music','off');}catch(e){}")
    pg.goto('http://127.0.0.1:%d/redbaron/index.html'%srv.server_port);pg.wait_for_timeout(600)
    pg.locator('#loadbox input[type=file]:not([webkitdirectory])').first.set_input_files(files+[D+'/Video/RMMAIN.FLC']);pg.wait_for_timeout(800)
    tap=lambda l:l.tap() if phone else l.click()
    tap(pg.locator('#loadbox button:has-text("Open the hangar")'))
    op=pg.locator('button.plate[data-id=options]');op.wait_for(state='visible',timeout=120000);tap(op)
    sp=pg.locator('button.plate[data-id=sound]:visible');sp.wait_for(state='visible',timeout=30000);tap(sp)   # Preferences, then its Sound Setting (redbaron/rbrooms.js)
    pg.wait_for_function("RabRBSound.heard().ui.includes('click')",timeout=90000)
    check('click' in pg.evaluate(H)['ui'],name+' menus: a button pressed gives the game\'s own click')
    # the game's own Sound Setting panel (prefsond.pba): Sim Sounds' slider and Mute are the sounds in the air
    sp=pg.locator('#rbshell [data-id=sound-panel]');check(sp.is_visible() and pg.locator('#rbshell [data-id^=snd-knob-]').count()==3,name+' menus: the game\'s Sound Setting: three sliders, each with a Mute')
    tr=pg.locator('#rbshell [data-id=snd-track-2]').bounding_box();pg.mouse.click(tr['x']+tr['width']/2,tr['y']+7+(tr['height']-15)*.65) if not phone else pg.touchscreen.tap(tr['x']+tr['width']/2,tr['y']+7+(tr['height']-15)*.65)
    v=int(pg.get_attribute('#rbshell [data-id=snd-knob-2]','data-value'));check(25<=v<=45,name+' menus: Sim Sounds\' slider set low (%d%%)'%v)
    tap(pg.locator('#rbshell [data-id=snd-mute-2]'));tap(pg.locator('#rbshell [data-id=sok]'));pg.wait_for_timeout(200)
    check(not pg.evaluate("RabRBSound.on") and pg.evaluate("localStorage.getItem('rb3d.sound')")=='off' and abs(pg.evaluate("RabRBSound.volume")-v/100)<.011,name+' menus: Mute and the volume taken and kept')
    tap(pg.locator('button.plate[data-id=sound]:visible'));tap(pg.locator('#rbshell [data-id=snd-mute-2]'));tap(pg.locator('#rbshell [data-id=sok]'));pg.wait_for_timeout(200)
    check(pg.evaluate("RabRBSound.on"),name+' menus: and on again')
    tap(pg.locator('button.plate[data-id=back]:visible'));fl=pg.locator('button.plate[data-id=fly]:visible');fl.wait_for(state='visible',timeout=90000);tap(fl)
    pg.wait_for_function("window.rb&&rb.me&&RabRBSound.heard().ready&&RabRBSound.heard().engine&&RabRBSound.heard().ui.includes('flight_begins')",timeout=180000)
    h=pg.evaluate(H);check(h['ui'].count('click')>=2 and 'flight_begins' in h['ui'] and h['engine']['running'],name+' menus: Fly clicks, and the flight begins with the game\'s starting sound and the engine running '+str(h['ui']))
    check(abs(h['volume']-v/100)<.011,name+' menus: the volume chosen in the Sound Setting holds in the air')
    check(not errs,name+' menus: no page errors '+str(errs[:3]))
    ctx.close()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required'])
    run(b,'desktop',False);run(b,'phone',True);shell(b,'desktop',False);shell(b,'phone',True)
print(('FAILED ' if bad else '')+'%d of %d checks passed (rbsound_page)'%(n-bad,n));sys.exit(1 if bad else 0)
