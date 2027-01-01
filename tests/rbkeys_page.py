"""Red Baron 3D in a real browser: the game's own keys and menus, in the air and in the preferences, as the original has them
   (redbaron/rbkeys.js, rbrooms.js; ORIGINAL-VS-OURS.md, "In the air: keys and menus").
     python3 tests/rbkeys_page.py <the game's folder (the one holding Data, Shellsnd and Single)> [--shots DIR] [-v]
   Needs playwright with chromium. On a desktop's window every key of the game's help file is pressed and what it does is
   checked; on a phone's every one is tapped on the Keys pad, the menus by their buttons. Nothing of the game is written
   anywhere; with --shots the pictures (which show the game's art) go to DIR, to be kept private."""
import functools,http.server,threading,sys,glob,os
from playwright.sync_api import sync_playwright
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
args=[a for a in sys.argv[1:] if not a.startswith('-')]
if not args: print('give the game\'s folder');sys.exit(2)
A=args[0].rstrip('/');D=A+'/Data';SHOTS=None
if '--shots' in sys.argv: SHOTS=sys.argv[sys.argv.index('--shots')+1];os.makedirs(SHOTS,exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
def ci(folder,name):
    for f in glob.glob(folder+'/*'):
        if os.path.basename(f).lower()==name.lower(): return f
    return None
files=[D+'/'+f for f in ['rb.vol','3dpatch/3dpatch.vol','Acspecs.dat','FMPARAMS.DAT','FMPARAM3.DAT','ACSPECS3.DAT','rbshell.vol','OBJDAT.DAT','squadron.dat','Pilots.dat','FORMATNS.DAT']+['BARON%d.TED'%i for i in range(5)] if os.path.exists(D+'/'+f)]
files+=[f for f in [ci(D+'/Video',n) for n in ['RMMAIN.FLC']] if f]
files+=sorted(f for f in glob.glob(A+'/Single/*') if f.lower().endswith(('.dsc','.dat','.mis')))
n=0;bad=0
def check(ok,what):
    global n,bad;n+=1
    if not ok: bad+=1;print('FAIL  '+what)
    elif '-v' in sys.argv: print('ok    '+what)
# a long press of the touch Menu button: the in-flight preferences
HOLD="new Promise(r=>{const b=document.getElementById('rbmenub');b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch'}));setTimeout(()=>{b.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerType:'touch'}));b.click();r();},750);})"
def run(b,name,phone,look):
    ctx=b.new_context(viewport={'width':780,'height':390} if phone else {'width':1100,'height':800},has_touch=phone,is_mobile=phone);pg=ctx.new_page();errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:300]));pg.on('console',lambda m:m.type=='error' and errs.append(m.text[:300]))
    pg.add_init_script("try{localStorage.setItem('rb3d.films','off');localStorage.setItem('rb3d.music','off');localStorage.setItem('rb3d.sound','off');}catch(e){}")
    pg.goto('http://127.0.0.1:%d/redbaron/index.html?look=%s'%(srv.server_port,look));pg.wait_for_timeout(600)
    pg.locator('#loadbox input[type=file]:not([webkitdirectory])').first.set_input_files(files);pg.wait_for_timeout(800)
    tap=lambda l:(l.tap() if phone else l.click())
    tap(pg.locator('#loadbox button:has-text("Open the hangar")'))
    plate=lambda i:pg.locator('#rbshell button.plate[data-id=%s]:visible'%i).first
    plate('single').wait_for(state='visible',timeout=180000)
    def shot(what):
        if SHOTS: pg.wait_for_timeout(300);pg.screenshot(path='%s/keys-%s-%s.png'%(SHOTS,name,what))
    St=lambda:pg.evaluate("RabRBKeys.state")
    # ---------------- the preferences: the game's own panels ----------------
    tap(plate('options'));pg.wait_for_function("rb.shell.room==='prefs'")
    tap(plate('graphic'));pg.wait_for_selector('#rbshell [data-id=graphic-panel]');check(pg.get_attribute('#rbshell [data-id=gknob]','data-place')=='4',name+': Graphic Settings: the game\'s panel, its slider at High for a new install')
    tap(pg.locator('#rbshell [data-id=goptions]'));pg.wait_for_function("rb.shell.room==='graphopts'");shot('graphopts')
    check(pg.locator('#rbshell [data-id^=g-]').count()==24 and pg.locator('#rbshell [data-id^=gk-]').count()==5,name+': Graphic Options: every box and slider of the game\'s page')
    tap(pg.locator('#rbshell [data-id=g-clouds-haze]'));tap(pg.locator('#rbshell [data-id=ok]'));pg.wait_for_function("rb.shell.room==='prefs'")
    check(pg.evaluate("JSON.parse(localStorage.getItem('rb3d.simprefs')).clouds")=='haze',name+': its clouds Off kept, the same setting as the in-flight Cloud Detail')
    tap(plate('sound'));pg.wait_for_selector('#rbshell [data-id=sound-panel]');check(pg.locator('#rbshell [data-id^=snd-knob-]').count()==3 and pg.locator('#rbshell [data-id^=snd-mute-]').count()==3,name+': Sound Setting: Shell Music, Shell Sounds and Sim Sounds, each a slider and a Mute')
    tap(pg.locator('#rbshell [data-id=snd-mute-1]'));tap(pg.locator('#rbshell [data-id=sok]'));check(pg.evaluate("localStorage.getItem('rb3d.shellsnd')")=='off',name+': Shell Sounds muted and kept')
    tap(plate('realism'));tap(pg.locator('#rbshell [data-id=roptions]'));pg.wait_for_function("rb.shell.room==='realism'")
    ok=pg.locator('#rbshell .plate[data-id=ok]').bounding_box();ca=pg.locator('#rbshell .plate[data-id=cancel]').bounding_box();check(ok['x']<ca['x'],name+': Realism Options: OK on the left, Cancel on the right, as the game has them')
    tap(pg.locator('#rbshell .plate[data-id=cancel]'));pg.wait_for_function("rb.shell.room==='prefs'")
    tap(plate('flynow'));pg.wait_for_function("rb.shell.room==='flynow'");shot('flynow')
    first=pg.locator('#rbshell [data-id=list-mine] .pick').first.inner_text();check(first=='Random' and pg.inner_text('#rbshell [data-id=fn-mine]')=='Random' and pg.inner_text('#rbshell [data-id=min]')=='05:00' and pg.inner_text('#rbshell [data-id=hour]')=='13:00' and pg.inner_text('#rbshell [data-id=ai]')=='Random',name+': Fly Now\'s settings as a new install has them: Random, 05:00, 13:00')
    tap(pg.locator('#rbshell [data-id=list-mine] .pick:has-text("Sopwith Camel")').first);check(pg.inner_text('#rbshell [data-id=fn-mine]')=='Random',name+': a plane picked is not chosen until Select')
    tap(pg.locator('#rbshell [data-id=fn-mine-select]'));check(pg.inner_text('#rbshell [data-id=fn-mine]')=='Sopwith Camel',name+': Select makes it the choice')
    for i in range(5): tap(pg.locator('#rbshell [data-id=min-down]'))
    check(pg.inner_text('#rbshell [data-id=min]')=='No Enemies',name+': New Enemy Activated down to No Enemies')
    tap(pg.locator('#rbshell [data-id=min-up]'));tap(pg.locator('#rbshell [data-id=ai-up]'))
    check(pg.inner_text('#rbshell [data-id=ai]')=='Novice',name+': the Enemy AI Level turns from Random to Novice')
    # FLY NOW from the settings: the settings kept and flown
    tap(pg.locator('#rbshell [data-id=fn-fly]'));pg.wait_for_function("window.rb&&rb.fight&&rb.me&&document.body.classList.contains('rbfly')",timeout=180000);pg.wait_for_timeout(1500)
    fs=pg.evaluate("JSON.parse(localStorage.getItem('rb3d.flynow'))");check(fs['minutes']==1 and fs['ai']=='novice' and pg.evaluate("rb.me.name")=='Sopwith Camel',name+': FLY NOW keeps the settings and flies them '+str(fs))
    # ---------------- in the air ----------------
    s=St();check(s['view']=='cockpit',name+': the flight starts in the cockpit, as the game\'s')
    vis=pg.evaluate("[...document.querySelectorAll('#flybar button,#toskies')].filter(b=>b.offsetParent).map(b=>b.id)");check(vis==[],name+': no buttons of ours along the top in the air, as the game has none '+str(vis))
    tb=pg.evaluate("['rbmenub','rbkeysb'].map(i=>!!document.getElementById(i).offsetParent)");check(tb==[phone,phone],name+': the touch Menu and Keys buttons '+('shown on a touch screen' if phone else 'not on a desktop')+' '+str(tb))
    check('(R)' not in (pg.get_attribute('#again','title') or ''),name+': Again does not claim R, the game\'s rockets key')
    if look=='c': check(not pg.locator('#hud').is_visible(),name+': Classic: no text of ours on the screen')
    else:
        fsz=pg.evaluate("parseFloat(getComputedStyle(document.getElementById('hud')).fontSize)");check(pg.locator('#hud').is_visible() and fsz>=14,name+': Rabblings: one readout, readable (%.0f px)'%fsz)
    shot('cockpit')
    def key(k): pg.keyboard.press(k);pg.wait_for_timeout(120)
    def act(id):
        if phone:
            if not pg.locator('#rbkeypad').is_visible(): tap(pg.locator('#rbkeysb'))
            tap(pg.locator('#rbkeypad [data-id=kp-%s]'%id));pg.wait_for_timeout(120)
        else: key({'menu':'Escape','pause':'KeyP','cockpit':'F1','slew':'F2','extslew':'F3','extcam':'F4','chase':'F5','delayed':'F6','flyby':'F7','targetview':'F8','map':'Numpad0','pageb':'Home','pagef':'End',
                   'tgtenemy':'KeyE','tgtfriend':'KeyF','tgtform':'KeyM','tgtany':'KeyN','tgtengage':'KeyD','tgtthreat':'KeyT','tgtland':'KeyL','tgtground':'KeyO','engine':'Tab','thrup':'Equal','thrdown':'Minus',
                   'rudl':'Comma','rudc':'Period','rudr':'Slash','unjam':'KeyU','apfull':'Control+KeyA','aplevel':'Shift+KeyA','apnav':'Alt+KeyA','apoff':'KeyA','tcdown':'BracketLeft','tcup':'BracketRight','tcoff':'Backslash',
                   'transp':'Alt+KeyT','fps':'Alt+KeyF','wing':'Alt+KeyI','bail':'KeyJ'}[id])
    # End Flight: Escape (or the Menu's End flight), the game's four, paused; Return To Sim back
    if phone: tap(pg.locator('#rbmenub'))
    else: key('Escape')
    ids=pg.evaluate("[...document.querySelectorAll('.rbsim[data-id=endflight] button')].map(b=>b.textContent.trim())");check(ids==['End Mission','Abort Mission','Restart Mission','Return To Sim','Rabblings'] and pg.evaluate("rb.paused"),name+': End Flight: the game\'s four and the Rabblings button under them, the game paused '+str(ids));shot('endflight')
    rab=pg.locator('.rbsim[data-id=endflight] [data-id=fm-rabblings]')
    check(pg.evaluate("(()=>{const b=document.querySelector('.rbsim [data-id=fm-rabblings]'),i=b&&b.querySelector('img.rab-inbadge'),o=document.querySelector('.rbsim [data-id=fm-end]');return !!(i&&/menu-badge-letter/.test(i.src)&&i.getBoundingClientRect().width>=28&&getComputedStyle(b).backgroundColor===getComputedStyle(o).backgroundColor&&getComputedStyle(b).fontFamily===getComputedStyle(o).fontFamily);})()"),name+': the Rabblings button: the letter badge on it, in the game\'s own button style')
    check(pg.locator('.rbours').count()==0 and not pg.locator('#flybar').is_visible(),name+': no bar of ours under the game\'s menu')
    tap(rab);pg.wait_for_timeout(300)
    check(pg.locator('.rab-menu').is_visible() and St()['menu'] is None and pg.evaluate("rb.paused"),name+': the Rabblings button opens the Rabblings menu, the game held still')
    check(pg.locator('.rab-mbody .rab-ends').count()==1 and pg.locator('.rab-mbody [data-look=slider]').count()==1,name+': its first tab has the Classic / Rabblings slider')
    shot('rabmenu')
    tap(pg.locator('.rab-mtabs button[data-t=controls]'));v0=St()['view'];tap(pg.locator('.rab-mbody [data-act=view]'));pg.wait_for_timeout(200)
    check(not pg.locator('.rab-menu').is_visible() and St()['view']!=v0 and not pg.evaluate("rb.paused"),name+': its View puts the menu away and changes the view')
    if phone: tap(pg.locator('#rbmenub'))
    else: key('Escape')
    tap(pg.locator('.rbsim [data-id=fm-rabblings]'));pg.wait_for_timeout(200);tap(pg.locator('.rab-mbar .rab-own'));pg.wait_for_timeout(200)
    check(St()['menu']=='endflight' and not pg.locator('.rab-menu').is_visible(),name+': The game\'s own menu: back to End Flight')
    tap(pg.locator('[data-id=fm-rabblings]'));pg.wait_for_timeout(200);tap(pg.locator('.rab-mbar .rab-resume'));pg.wait_for_timeout(200)
    check(not pg.locator('.rab-menu').is_visible() and not pg.evaluate("rb.paused") and St()['menu'] is None,name+': Resume: back to the flight')
    if not phone:
        key('F10');check(pg.locator('.rab-menu').is_visible(),name+': F10 opens the Rabblings menu in the air');key('F10');check(not pg.locator('.rab-menu').is_visible(),name+': and F10 puts it away')
    act('cockpit')
    if phone: tap(pg.locator('#rbmenub'))
    else: key('Escape')
    tap(pg.locator('[data-id=fm-return]'));check(St()['menu'] is None and not pg.evaluate("rb.paused"),name+': Return To Sim: back to the flight')
    # the in-flight preferences: a right-click (the Menu's Options on a phone)
    if phone: pg.evaluate(HOLD)
    else: pg.mouse.click(550,300,button='right')
    ids=pg.evaluate("[...document.querySelectorAll('.rbsim[data-id=prefs] button')].map(b=>b.textContent)");check(ids==['Sounds...','Terrain...','Object...','Screen...','Cancel'],name+': the in-flight preferences, the game\'s five '+str(ids))
    tap(pg.locator('[data-id=fp-terrain]'));pg.locator('.rbsim[data-id=terrain] [data-id=r-full]').check();pg.evaluate("()=>{const r=document.querySelector('.rbsim[data-id=terrain] [data-id=s-terrainrange]');r.value=40;r.dispatchEvent(new Event('input'));}")
    tap(pg.locator('.rbsim[data-id=terrain] [data-id=p-ok]'));pg.wait_for_timeout(400);p=pg.evaluate("JSON.parse(localStorage.getItem('rb3d.simprefs'))")
    check(p['range']==40 and p['clouds']=='full' and pg.evaluate("(()=>{const f=rb.scene.fog;return !!f&&(f.isFog?f.far<20000:f.userData.bd<f.density);})()"),name+': Terrain Preferences: Terrain Range and Cloud Detail kept and drawn '+str([p['range'],p['clouds']]))
    for k in ['fp-object','fp-screen','fp-sounds']:
        if phone: pg.evaluate(HOLD)
        else: pg.mouse.click(550,300,button='right')
        tap(pg.locator('[data-id=%s]'%k));check(pg.locator('.rbsim [data-id=p-cancel]').is_visible(),name+': '+k[3:]+' panel opens');tap(pg.locator('.rbsim [data-id=p-cancel]'))
    # the views, F1 to F8
    for id,v in [('chase','chase'),('extcam','extcam'),('extslew','extslew'),('delayed','delayed'),('flyby','flyby'),('targetview','targetview'),('slew','cockpit'),('cockpit','cockpit')]:
        act(id);check(St()['view']==v,name+': '+id+' gives the '+v+' view')
    act('chase');pg.wait_for_timeout(200);shot('chase')
    if not phone:
        p0=St()['cam']['pitch'];pg.keyboard.down('Insert');pg.wait_for_timeout(500);pg.keyboard.up('Insert');check(St()['cam']['pitch']>p0,name+': Insert turns the camera up (F10, the game\'s, is the Rabblings menu)')
        y0=St()['cam']['yaw'];pg.keyboard.down('F9');pg.wait_for_timeout(500);pg.keyboard.up('F9');check(St()['cam']['yaw']>y0,name+': F9 turns the camera round')
        d0=St()['cam']['dist'];pg.keyboard.down('KeyX');pg.wait_for_timeout(500);pg.keyboard.up('KeyX');check(St()['cam']['dist']>d0,name+': X draws it back')
    # targets
    act('tgtenemy');s=St();check(s['targetKind']=='tgtenemy' and s['target'],name+': E targets the nearest enemy ('+str(s['target'])+')')
    for id in ['tgtengage','tgtthreat','tgtany','tgtland']:
        act(id);s=St();check(s['targetKind']==id and s['target'],name+': '+id+' targets '+str(s['target']))
    act('cockpit');act('tgtenemy');check(St()['slew'],name+': in the cockpit a target chosen, the view follows it (padlock)')
    # throttle, rudder, engine
    pg.evaluate("RabRBKeys.act('apoff')")
    if not phone:
        key('Digit1');check(St()['thr']==0,name+': 1: the throttle at idle');key('Digit0');check(St()['thr']==1,name+': 0: full throttle');key('Digit5');check(abs(St()['thr']-4/9)<1e-6,name+': 5: in between')
    t0=St()['thr'];act('thrdown');check(abs(St()['thr']-(t0-.1))<.051,name+': minus: down a notch');act('thrup');act('thrup');check(St()['thr']>t0,name+': plus: up a notch')
    act('rudl');check(St()['rudder']>0,name+': comma: left rudder, and it stays');act('rudc');check(St()['rudder']==0,name+': full stop centres it')
    act('rudr');check(St()['rudder']<0,name+': slash: right rudder');act('rudc')
    act('engine');check(St()['engine'] is False,name+': Tab: engine off');act('engine');check(St()['engine'] is True,name+': and on again')
    # autopilots and time
    act('aplevel');check(St()['ap']=='level' and 'Fly level enabled' in pg.inner_text('#rbmsg'),name+': Shift+A: the level autopilot, with the game\'s words')
    act('apnav');check(St()['ap']=='nav',name+': Alt+A: navigation');act('apfull');check(St()['ap']=='full',name+': Ctrl+A: full autopilot')
    act('tcup');check(St()['tc']==1,name+': ] does nothing with an enemy about, as the game\'s')
    pg.evaluate("for(const p of rb.fight.planes)if(p.ai){p.hp=0;p.dead=true;p.p.pos.y-=99999;}");act('aplevel');act('tcup');act('tcup');check(St()['tc']==4,name+': no enemy about and the autopilot on: ] twice, 4x');act('tcdown');check(St()['tc']==2,name+': [ halves it')
    act('tcoff');check(St()['tc']==1,name+': \\ turns it off');act('tcup');act('apoff');pg.wait_for_timeout(300);check(St()['ap'] is None and St()['tc']==1,name+': A: the autopilot off, and time back to its own pace')
    # the map and the indicators
    act('map');pg.wait_for_timeout(250);check(pg.locator('#rbmap').is_visible(),name+': keypad 0: the kneeboard map');p0=St()['page'];act('pagef');check(St()['page']==p0+1,name+': End: its next page');act('pageb');act('map')
    act('fps');pg.wait_for_timeout(250);check(pg.locator('#rbfps').is_visible(),name+': Alt+F: the frame rate');act('fps')
    act('wing');pg.wait_for_timeout(250);check(pg.locator('#rbwing').is_visible(),name+': Alt+I: the wing angle indicator');act('wing')
    act('transp');check(St()['see'],name+': Alt+T: see-through');act('transp')
    # R: rockets. The Camel carries none (Acspecs.dat 148); a Nieuport 17 carries eight, flown from the page's own Fly Now
    r0=St()['rockets'];key('KeyR') if not phone else act('rockets')
    check(r0==0 and St()['rocketsFlying']==0 and 'rocket' in pg.inner_text('#rbmsg').lower(),name+': R with no rockets aboard: "No rockets"')
    pg.evaluate("RabRBKeys.begin({rockets:8})")
    for i in range(2): act('rockets') if phone else key('KeyR')
    check(St()['rockets']==6 and St()['rocketsFlying']>=1,name+': R fires a rocket at a time (Le Prieur, eight aboard): '+str([St()['rockets'],St()['rocketsFlying']]))
    ok=True
    try: pg.wait_for_function("RabRBKeys.state.rocketsFlying===0",timeout=90000)
    except Exception: ok=False
    check(ok,name+': a rocket bursts or is spent within four seconds of the flight\'s own time')
    if not phone:
        act('extcam');y0=pg.evaluate("RabRBKeys.camYaw!=null?RabRBKeys.camYaw:0");pg.keyboard.down('Enter');pg.keyboard.down('ArrowLeft');pg.wait_for_timeout(600)
        sc=St()['stickcam'];pg.keyboard.up('ArrowLeft');pg.keyboard.up('Enter');pg.wait_for_timeout(200)
        check(sc and not St()['stickcam'],name+': Enter held: the stick moves the camera, not the plane; let go, the stick flies again');act('cockpit')
    # pause, with the game's word
    if phone: tap(pg.locator('#pauseb'))
    else: key('KeyP')
    check(pg.evaluate("rb.paused") and 'Paused' in pg.inner_text('#rbmsg'),name+': P: paused, "Paused" along the top as the game shows it')
    if phone: tap(pg.locator('#pauseb'))
    else: key('KeyP')
    if not phone:
        snd=pg.evaluate("RabRBSound.on");key('KeyM');check(pg.evaluate("RabRBSound.on")==snd,name+': M is the game\'s formation target, not our sound on and off')
        lk=pg.evaluate("RabRBLook.how.mode()");key('KeyL');check(pg.evaluate("RabRBLook.how.mode()")==lk,name+': L is the game\'s landmark target, not our look')
    # Restart Mission: the flight begun again
    f0=pg.evaluate("window.__f=rb.fight,1")
    if phone: tap(pg.locator('#rbmenub'))
    else: key('Escape')
    tap(pg.locator('[data-id=fm-restart]'));pg.wait_for_function("rb.fight&&rb.fight!==window.__f&&rb.me",timeout=120000);pg.wait_for_timeout(800);check(St()['view']=='cockpit',name+': Restart Mission: the flight from the beginning')
    # J three times: bailed out; the End Flight menu without Return To Sim
    act('bail')
    if phone: pg.evaluate("for(let i=0;i<2;i++)document.querySelector('#rbkeypad [data-id=kp-bail]').click()")   # the three must come within 10 s: one tapped, two at once, or a busy machine spreads them
    else: act('bail');act('bail')
    pg.wait_for_selector('.rbsim[data-id=endflight]',timeout=20000);ids=pg.evaluate("[...document.querySelectorAll('.rbsim[data-id=endflight] button')].map(b=>b.textContent.trim())")
    check('Return To Sim' not in ids and ids[-1:]==['Rabblings'] and 'bailed' in pg.inner_text('.rbsim[data-id=endflight]'),name+': J three times: bailed out, the End Flight menu without Return To Sim '+str(ids));shot('bailed')
    tap(pg.locator('[data-id=fm-abort]'));pg.wait_for_function("rb.shell.shown",timeout=30000);check(True,name+': Abort Mission: back to the menus')
    check(not errs,name+': no page errors '+str(errs[:3]))
    ctx.close()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for name,phone,look in [('desktop-classic',False,'c'),('phone-rabblings',True,'r')]:
        run(b,name,phone,look)
    b.close()
print('rbkeys page: '+('all %d checks passed'%n if not bad else '%d of %d checks FAILED'%(bad,n)))
sys.exit(1 if bad else 0)
