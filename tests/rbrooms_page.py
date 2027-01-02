"""Red Baron 3D in a real browser: the menu rooms (redbaron/rbrooms.js) from the player's own files.
     python3 tests/rbrooms_page.py <the game's folder (the one holding Data, Shellsnd and Single)> [--shots DIR] [-v]
   Needs playwright with chromium. Opens every room from the main menu, uses its controls (by click on a desktop's
   window, by tap on a phone's, and the keys), makes a single mission and flies it to its end, and checks there are no
   page errors. With --shots, a picture of each room is written to DIR (keep those private: they show the game's art).
   Nothing of the game is written anywhere else."""
import functools,http.server,threading,sys,glob,os
from playwright.sync_api import sync_playwright
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
args=[a for a in sys.argv[1:] if not a.startswith('-')]
if not args: print('give the game\'s folder');sys.exit(2)
A=args[0].rstrip('/');D=A+'/Data';SHOTS=None
if '--shots' in sys.argv: SHOTS=sys.argv[sys.argv.index('--shots')+1];args=[a for a in args if a!=SHOTS];os.makedirs(SHOTS,exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
def ci(folder,name):
    for f in glob.glob(folder+'/*'):
        if os.path.basename(f).lower()==name.lower(): return f
    return None
files=[D+'/rb.vol',D+'/3dpatch/3dpatch.vol',D+'/Acspecs.dat',D+'/FMPARAMS.DAT',D+'/FMPARAM3.DAT',D+'/ACSPECS3.DAT',D+'/rbshell.vol',D+'/OBJDAT.DAT',
       D+'/squadron.dat',D+'/Pilots.dat']+[D+'/BARON%d.TED'%i for i in range(5)]
files+=[f for f in [ci(D+'/Video',n) for n in ['RMMAIN.FLC','RMSINGLE.FLC','RMCAMPGN.FLC','RMPREF.FLC','RMKILL.FLC','NEWSBACK.FLC','PAPERBR.FLC','PAPERGM.FLC','PAPERFR.FLC','PAPERUS.FLC','CHD001.FLC','TYPE.FLC','TICKER1.FLC']+['CHD%03d.FLC'%i for i in range(2,19)]+['CHS%d.FLC'%i for i in range(151,223)]] if f]
files+=sorted(f for f in glob.glob(A+'/Single/*') if f.lower().endswith(('.dsc','.dat','.mis')))   # a game mission is flown from all three of its files
n=0;bad=0
def check(ok,what):
    global n,bad;n+=1
    if not ok: bad+=1;print('FAIL  '+what)
    elif '-v' in sys.argv: print('ok    '+what)
def run(b,name,phone):
    ctx=b.new_context(viewport={'width':780,'height':390} if phone else {'width':1100,'height':800},has_touch=phone,is_mobile=phone);pg=ctx.new_page();errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:300]));pg.on('console',lambda m:m.type=='error' and errs.append(m.text[:300]))
    pg.add_init_script("try{localStorage.setItem('rb3d.films','off');localStorage.setItem('rb3d.music','off');localStorage.setItem('rb3d.sound','off');}catch(e){}")
    pg.goto('http://127.0.0.1:%d/redbaron/index.html'%srv.server_port);pg.wait_for_timeout(600)
    pg.locator('#loadbox input[type=file]:not([webkitdirectory])').first.set_input_files(files);pg.wait_for_timeout(800)
    tap=lambda l:(l.tap() if phone else l.click())
    tap(pg.locator('#loadbox button:has-text("Open the hangar")'))
    plate=lambda i:pg.locator('#rbshell button.plate[data-id=%s]:visible'%i).first
    def shot(what):
        if SHOTS: pg.wait_for_timeout(350);pg.screenshot(path='%s/%s-%s.png'%(SHOTS,name,what))
    room=lambda:pg.evaluate("(window.rb&&rb.shell&&rb.shell.room)||''")
    hot=lambda i:pg.locator('#rbshell .rhot[data-id="%s"]'%i).first
    page=lambda:pg.evaluate("(document.querySelector('#rbshell .rlayer')||{dataset:{}}).dataset.page||''")
    def wait_room(r,t=30000): pg.wait_for_function("rb.shell.room==='%s'"%r,timeout=t)
    def end_flight():   # the game's End Flight menu: Escape on a keyboard, the touch Menu button on a phone; then End Mission
        if phone: tap(pg.locator('#rbmenub'))
        else: pg.keyboard.press('Escape')
        tap(pg.locator('.rbsim[data-id=endflight] [data-id=fm-end]'))
    plate('single').wait_for(state='visible',timeout=180000)
    check(pg.evaluate("document.querySelectorAll('#rbshell .col:not([hidden]) button.plate').length")==7,name+': the main menu has the game\'s seven plates')
    check(all(pg.evaluate("[...document.querySelectorAll('#rbshell .col:not([hidden]) button.plate')].map(b=>!!b.title&&!!b.querySelector('img'))")),name+': each with the game\'s own picture and a hover title')
    shot('main')
    # ---- single mission ----
    tap(plate('single'));pg.wait_for_function("rb.shell.room==='single'",timeout=20000);check(True,name+': Single Mission opens its room');shot('single')
    tap(plate('select'));pg.wait_for_selector('#rbshell .rpanel .pick',timeout=20000)
    k=pg.locator('#rbshell .rpanel .pick').count();check(k>=10,name+': Select Mission lists the game\'s own single missions ('+str(k)+')');shot('single-select')
    tap(pg.locator('#rbshell .rpanel .pick:has-text("MISSION7")').first);tap(pg.locator('#rbshell [data-id=list-select]'))
    pg.wait_for_function("(JSON.parse(localStorage.getItem('rb3d.single.chosen')||'null')||{}).name==='MISSION7'",timeout=20000)
    ch=pg.evaluate("JSON.parse(localStorage.getItem('rb3d.single.chosen'))");check(ch['kind']=='patrol' and ch['squadron']==109 and ch.get('day'),name+': a game mission is chosen with its squadron and a day at the front '+str({k:ch.get(k) for k in ['kind','squadron','day','plane','map']}))
    # View Briefing: the game's chalk board and its kneeboard pages (rbboard.js)
    tap(plate('brief'));wait_room('brief');pg.wait_for_function("(document.querySelector('#rbshell .rlayer')||{dataset:{}}).dataset.page==='brief-sum'",timeout=30000);shot('single-brief')
    m=pg.evaluate("rb.shell.rooms.board.then(b=>({sq:b.model.squadron,kind:b.model.kind,wps:b.model.wps.length,pages:b.pages}))")
    check(m['sq'].startswith('Esc 3') and m['kind'] and m['wps']>=2,name+': the briefing board: the squadron, the mission and its waypoints from the file '+str(m))
    seen=[page()]
    for i in range(len(m['pages'])-1):
        if phone: tap(hot('b-next'))
        else: pg.keyboard.press('Enter')
        pg.wait_for_timeout(150);seen.append(page())
    check(seen==['brief-'+x for x in m['pages']],name+': Continue (Enter or a tap) turns the kneeboard\'s pages: '+','.join(seen));shot('single-brief-last')
    pg.keyboard.press('Escape');wait_room('single');check(True,name+': Done (Escape) goes back to the Single Mission room')
    # New Mission: the game's mission builder: the initial conditions, the map, the card, the start and target, the pilots, Save
    tap(plate('new'));wait_room('planner');pg.wait_for_function("(document.querySelector('#rbshell .rlayer')||{dataset:{}}).dataset.page==='planner-init'");shot('single-planner')
    tap(hot('b-continue'));pg.wait_for_timeout(200);check(page()=='planner-card',name+': the builder\'s map and its Create Flight card')
    for i in range(5): tap(hot('type-d'))
    tap(hot('num-u'));tap(hot('c-continue'));pg.wait_for_timeout(200);shot('single-planner-map')
    pt=pg.evaluate("(()=>{const L=RabRB.landmarks(rb.files.get('lndmrks0.dat'));const a=L.find(l=>l.kindNo===0&&l.side==='german'),t=L.find(l=>l.kindNo===3&&l.side==='allied');return [RabRBPage.mapXY(0,a.lat,a.lon),RabRBPage.mapXY(0,t.lat,t.lon)];})()")
    for q in pt:
        pg.evaluate("q=>rb.shell.rooms.board.then(b=>b.pick(q.x,q.y))",q);pg.wait_for_timeout(150)
    check(page()=='planner-flight',name+': the start (his own aerodrome) and the target picked on the map')
    tap(hot('f-done'));pg.wait_for_timeout(200);check(page()=='planner-roster',name+': the flight\'s pilots and their ordnance');shot('single-planner-roster')
    tap(hot('b-save'));pg.locator('#rbshell [data-id=s-name]').fill('Test');pg.locator('#rbshell [data-id=s-desc]').fill('Test sortie');tap(hot('s-save'));pg.wait_for_timeout(200);tap(hot('s-ok'));tap(hot('cancel'));wait_room('single')
    ch=pg.evaluate("JSON.parse(localStorage.getItem('rb3d.single.chosen'))");check(ch['name']=='TEST' and ch['text']=='Test sortie' and ch['kind']=='dog' and ch['wingmen']==2 and ch['map']==0,name+': Save keeps the mission and chooses it '+str({k:ch.get(k) for k in ['name','kind','wingmen','map','plane']}))
    tap(plate('fly'));pg.wait_for_function("window.rb&&rb.me&&rb.fight&&document.body.classList.contains('rbfly')",timeout=180000)
    ai=pg.evaluate("rb.fight.planes.length");fld=pg.evaluate("!!(rb.mission&&rb.mission.onField&&rb.me.onGround)")
    check(ai==3 and fld and not pg.evaluate("rb.shell.shown"),name+': Fly Mission flies it: he and two wingmen on their aerodrome, the menus away ('+str(ai)+', '+str(fld)+')')
    end_flight();wait_room('debrief',20000);pg.wait_for_function("(document.querySelector('#rbshell .rlayer')||{dataset:{}}).dataset.page>''");shot('debrief-map')
    check(page().startswith('debrief-map'),name+': End Mission (the game\'s End Flight menu) goes to the debrief\'s map ('+page()+')')
    ev=pg.evaluate("RabRBBoard.LOG.last.events.map(e=>e.kind)");check(ev[0]=='start' and ev[-1]=='end',name+': the map replays the flight\'s events '+str(ev))
    for i in range(len(ev)):
        if page()=='debrief-board': break
        if phone: tap(hot('ev-next'))
        else: pg.keyboard.press('Enter')
        pg.wait_for_timeout(150)
    check(page()=='debrief-board',name+': Enter (or a tap) through the events, then the blackboard');shot('debrief-board')
    tap(hot('cancel'));wait_room('single');check(True,name+': Done goes back to the Single Mission room')
    # a game mission to its end: the mission code
    tap(plate('select'));pg.wait_for_selector('#rbshell .rpanel .pick');tap(pg.locator('#rbshell .rpanel .pick:has-text("MISSION7")').first);tap(pg.locator('#rbshell [data-id=list-select]'));pg.wait_for_timeout(500)
    tap(plate('fly'));pg.wait_for_function("window.rb&&rb.mission&&document.body.classList.contains('rbfly')",timeout=180000)
    check(pg.evaluate("rb.mission.squadron")=='Esc 3',name+': a game mission flies from its own squadron ('+str(pg.evaluate("rb.mission.squadron"))+')')
    pg.evaluate("rb.mission.finish()");pg.wait_for_function("rb.mission.over",timeout=20000);check(pg.evaluate("!!rb.mission.result"),name+': it ends with a debrief')
    if pg.locator('#rbdebrief button:has-text("Hangar")').count(): tap(pg.locator('#rbdebrief button:has-text("Hangar")'))
    else: pg.evaluate('rb.back()')   # over by itself: leaving the flight opens the debrief
    wait_room('debrief',20000);pg.wait_for_function("((document.querySelector('#rbshell .rlayer')||{dataset:{}}).dataset.page||'').startsWith('debrief')",timeout=30000);pg.keyboard.press('Escape');pg.wait_for_timeout(200);check(page()=='debrief-board',name+': Escape skips the map to the blackboard')
    pg.keyboard.press('Escape');wait_room('single')
    pg.keyboard.press('Escape');pg.wait_for_function("rb.shell.room===null||rb.shell.room===''",timeout=10000);check(plate('campaign').is_visible(),name+': Escape goes back to the main menu')
    # ---- preferences, realism, Fly Now, sound, graphics ----
    tap(plate('options'));pg.wait_for_function("rb.shell.room==='prefs'");shot('prefs')
    # the Realism Settings panel: the game's Low-to-High slider over the preferences, then its Realism Options page
    tap(plate('realism'));pg.wait_for_selector('#rbshell [data-id=realism-panel]');shot('realism-panel')
    kn=pg.locator('#rbshell [data-id=rknob]');check(kn.get_attribute('data-place')=='4',name+': the realism slider starts at High, as the game\'s own does')
    kn.focus()
    for i in range(4): pg.keyboard.press('ArrowLeft')
    check(kn.get_attribute('data-place')=='0',name+': Left takes it down to Low')
    tr=pg.locator('#rbshell [data-id=rtrack]');bb=tr.bounding_box()
    (tr.tap if phone else tr.click)(position={'x':bb['width']*(147.5-65)/170,'y':bb['height']/2});pg.wait_for_timeout(150)
    check(kn.get_attribute('data-place')=='2',name+': a '+('tap' if phone else 'click')+' on the middle mark sets it there ('+str(kn.get_attribute('data-place'))+')');shot('realism-panel-mid')
    tap(pg.locator('#rbshell [data-id=roptions]'));pg.wait_for_function("rb.shell.room==='realism'");pg.wait_for_function("(document.querySelector('#rbshell [data-id=score]')||{}).textContent>''",timeout=20000);shot('realism')
    on=lambda k:pg.locator('#rbshell [data-id=%s]'%k).get_attribute('data-on')=='1'
    check(all(on(k) for k in ['vuln-on','ord-lim','fuel-lim','g-on','coll-on','glare-on','jam-on','fm-auth','ins-auth']),name+': Realism Options shows what the middle place ticks')
    want=pg.evaluate("RabRBRules.career().then(r=>Math.round(RabRBCareer.modifier({rules:r},rb.realism.get())*100))")
    sc=pg.inner_text('#rbshell [data-id=score]').strip();check(sc==str(want)+'%' and want==105,name+': the score modifier box shows the game\'s figure ('+sc+')')
    tap(pg.locator('#rbshell [data-id=vuln-off]'));pg.wait_for_timeout(150)
    check(pg.locator('#rbshell [data-id=coll-on]').is_disabled() and on('coll-off'),name+': Vulnerability Off takes Collisions off and greys them')
    check(pg.inner_text('#rbshell [data-id=score]').strip()=='11%',name+': and the score modifier falls with it ('+pg.inner_text('#rbshell [data-id=score]').strip()+')')
    tap(pg.locator('#rbshell [data-id=vuln-on]'));tap(pg.locator('#rbshell [data-id=coll-on]'));tap(pg.locator('#rbshell [data-id=fm-int]'));pg.wait_for_timeout(150)
    check(pg.locator('#rbshell [data-id=torque-on]').is_disabled(),name+': a flight model other than Authentic greys Torque')
    for k in ['ord-unl','glare-off','jam-off','g-off','fuel-unl','ins-bal']: tap(pg.locator('#rbshell [data-id=%s]'%k))
    pg.locator('#rbshell [data-id=skill]').focus();pg.keyboard.press('ArrowRight');pg.keyboard.press('ArrowRight');pg.wait_for_timeout(150);shot('realism-own')
    tap(pg.locator('#rbshell .plate[data-id=ok]'));pg.wait_for_function("rb.shell.room==='prefs'")
    R=pg.evaluate("rb.realism.get()");check(R['model']=='intermediate' and R['ammo']=='unlimited' and R['glare']=='off' and R['jams']=='off' and R['gforce']=='off' and R['fuel']=='unlimited' and R['instruments']=='readout' and abs(R['skill']-.6)<1e-6,name+': OK keeps every box and the skill '+str(R))
    check(pg.evaluate("document.getElementById('feel').value")=='mid' and pg.evaluate("JSON.parse(localStorage.getItem('rabblings.redbaron3d.settings')).realism.model")=='intermediate',name+': the hangar\'s Flying follows it, and it is kept on this device')
    tap(plate('realism'));pg.wait_for_selector('#rbshell [data-id=realism-panel]');check(pg.locator('#rbshell [data-id=rknob]').get_attribute('data-place')=='own',name+': with the options set by hand the slider says so')
    tap(pg.locator('#rbshell [data-id=rcancel]'));pg.wait_for_timeout(150);check(pg.evaluate("rb.realism.get().model")=='intermediate' and pg.locator('#rbshell [data-id=realism-panel]').count()==0,name+': Cancel leaves them as they were')
    tap(plate('flynow'));pg.wait_for_function("rb.shell.room==='flynow'");shot('flynow')
    tap(pg.locator('#rbshell [data-id=list-foe] .pick').nth(1));tap(pg.locator('#rbshell [data-id=fn-foe-select]'));tap(pg.locator('#rbshell [data-id=ai-up]'));tap(pg.locator('#rbshell [data-id=wea-2]'))   # a plane picked, then Select (the game's way)
    tap(pg.locator('#rbshell .plate[data-id=ok]'));pg.wait_for_function("rb.shell.room==='prefs'")
    fn=pg.evaluate("JSON.parse(localStorage.getItem('rb3d.flynow'))");check(fn['foePlane'] is not None and fn['weather']==2,name+': Fly Now\'s settings are kept '+str(fn))
    tap(plate('sound'));pg.wait_for_selector('#rbshell [data-id=sound-panel]');check(pg.locator('#rbshell [data-id^=snd-mute-]').count()==3,name+': Sound Setting: the game\'s panel, Shell Music, Shell Sounds and Sim Sounds');shot('sound')
    tap(pg.locator('#rbshell [data-id=scancel]'));tap(plate('graphic'));pg.wait_for_selector('#rbshell [data-id=graphic-panel]');check(pg.locator('#rbshell [data-id=goptions]').count()==1,name+': Graphic Setting: the game\'s panel with Graphic Options')
    tap(pg.locator('#rbshell [data-id=gcancel]'));tap(plate('back'));pg.wait_for_function("!rb.shell.room")
    # ---- campaign: a pilot, the squadron, the record, the medals ----
    tap(plate('campaign'));pg.wait_for_function("rb.shell.room==='campaign'||rb.shell.room==='dossier'",timeout=60000)
    if pg.evaluate("rb.shell.room")=='campaign': pg.wait_for_selector('#rbcareer.inroom button:has-text("New pilot")',timeout=60000);tap(plate('newpilot'))   # the Rabblings side: our career's screen in the room, New Pilot the game's book
    wait_room('dossier',60000);pg.wait_for_function("(document.querySelector('#rbshell .rlayer')||{dataset:{}}).dataset.page==='new'",timeout=60000);shot('campaign-dossier')
    check(True,name+': campaign: the New Pilot Dossier (Classic: at once with no pilot; Rabblings: New Pilot)')
    tap(hot('tab-service'));tap(hot('svc-british'));tap(hot('tab-date'));tap(pg.locator('#rbshell .rhot[data-id^=doe-]').nth(13));tap(hot('tab-squadrons'));tap(pg.locator('#rbshell .rhot[data-id^=sq-]').first)
    tap(hot('tab-rank'));tap(hot('rank-0'));pg.locator('#rbshell [data-id=d-surname]').fill('Tester');shot('campaign-dossier-filled')
    tap(hot('cancel'));wait_room('campaign',30000);pg.wait_for_function("rb.career.pilot",timeout=20000)
    check(pg.evaluate("rb.career.pilot.name").endswith('Tester') and pg.evaluate("rb.career.pilot.nation")=='british',name+': campaign: Done enlists him from the dossier (the British service, his squadron, his rank)');shot('campaign')
    tap(plate('squad'));wait_room('squadron');shot('squadron')
    tap(plate('kills'));pg.wait_for_selector('#rbshell .rpanel table');check('Tester' in pg.inner_text('#rbshell .rpanel'),name+': squadron: the kill board names him')
    tap(plate('dossiers'));wait_room('sqpilots');pg.wait_for_function("(document.querySelector('#rbshell .rlayer')||{dataset:{}}).dataset.page==='sqpilots-0'");k=pg.locator('#rbshell .rhot[data-id^=pilot-]').count();check(k>=1,name+': the squadron\'s pilot dossiers: its index ('+str(k)+')');shot('sqpilots')
    tap(hot('pilot-0'));check(page()=='sqpilots-1',name+': a pilot\'s page');pg.keyboard.press('Escape');wait_room('squadron')
    tap(plate('info'));wait_room('sqinfo');k=pg.locator('#rbshell .rhot[data-id^=plane-]').count();check(k>=1,name+': the squadron\'s book: its planes ('+str(k)+')');shot('sqinfo');tap(pg.locator('#rbshell .rhot[data-id^=plane-]').first);check(page()=='sqinfo-1',name+': a plane\'s page');tap(hot('cancel'));wait_room('squadron')
    tap(plate('campaign'));wait_room('campaign')
    tap(plate('stats'));wait_room('statbook');pg.wait_for_function("(document.querySelector('#rbshell .rlayer')||{dataset:{}}).dataset.page==='stats-1'");tap(hot('nextp'));check(page()=='stats-2',name+': the personal stats book and its pages');shot('person');tap(hot('cancel'));wait_room('campaign')
    tap(plate('log'));wait_room('dossier');pg.wait_for_function("(document.querySelector('#rbshell .rlayer')||{dataset:{}}).dataset.page==='pilot-1'");check(True,name+': Pilot Log: his dossier');tap(hot('cancel'));wait_room('campaign')
    pg.evaluate("const p=rb.career.pilot;p.medals.push({day:p.day,medal:14},{day:p.day,medal:13});p.victories.push({day:p.day,plane:20})")
    tap(plate('medals'));pg.wait_for_function("rb.shell.room==='medals'");pg.wait_for_selector('#rbshell .rmedal');k=pg.locator('#rbshell .rmedal').count();check(k==2,name+': the medals case holds his two medals ('+str(k)+')');shot('medals')
    tap(pg.locator('#rbshell .rmedal').first);pg.wait_for_selector('#rbshell .rpanel h3');shot('medal-close');pg.keyboard.press('Escape')
    tap(plate('back'));wait_room('campaign')
    tap(plate('intel'));wait_room('intel');shot('intel')
    tap(plate('topaces'));wait_room('topaces');pg.wait_for_selector('#rbshell .rpanel table');k=pg.locator('#rbshell .rpanel tr').count();check(1<=k<=10,name+': Intelligence: Top Aces, the leaders to the day ('+str(k)+')');shot('topaces');tap(plate('back'));wait_room('intel')
    tap(plate('dossiers'));wait_room('intelaces');pg.wait_for_function("(document.querySelector('#rbshell .rlayer')||{dataset:{}}).dataset.page==='intel-aces-0'",timeout=30000);k=pg.locator('#rbshell .rhot[data-id^=nation-]').count();check(k>=1,name+': Ace Dossiers: the index of nations ('+str(k)+')');tap(pg.locator('#rbshell .rhot[data-id^=nation-]').first);tap(pg.locator('#rbshell .rhot[data-id^=ace-]').first);check(page().startswith('intel-aces-'),name+': an ace\'s page');shot('intel-ace');tap(hot('cancel'));wait_room('intel')
    tap(plate('squads'));wait_room('intelsquads');pg.wait_for_selector('#rbshell .rhot[data-id^=nation-]');tap(pg.locator('#rbshell .rhot[data-id^=nation-]').first);tap(pg.locator('#rbshell .rhot[data-id^=sq-]').first);pg.wait_for_function("(document.querySelector('#rbshell .rlayer')||{dataset:{}}).dataset.page==='intel-sq0'||((document.querySelector('#rbshell .rlayer')||{dataset:{}}).dataset.page||'').startsWith('intel-sq-')",timeout=30000);check(True,name+': Local Squads: a squadron\'s book');shot('intel-sq');tap(hot('cancel'));wait_room('intelsquads');tap(hot('cancel'));wait_room('intel')
    tap(plate('reports'));wait_room('report');pg.wait_for_function("(document.querySelector('#rbshell .reporttext')||{textContent:''}).textContent.length>40",timeout=30000);check(pg.evaluate("rb.career.pilot.reportsSeen")==1,name+': Intel Reports: a film and its words, counted as seen');shot('report');tap(plate('replay'));tap(plate('back'));wait_room('intel')
    tap(plate('campaign'));wait_room('campaign')
    tap(plate('squad'));wait_room('squadron');tap(plate('transfer'));wait_room('transfer');pg.wait_for_selector('#rbshell .rhot[data-id=t-select]');tap(hot('t-select'));tap(pg.locator('#rbshell .rhot[data-id^=t-sq-]').first);check(pg.locator('#rbshell .rhot[data-id=send]').count()==1,name+': the Transfer Request form: a squadron chosen from its list');shot('transfer');tap(hot('send'));wait_room('squadron')
    check(pg.evaluate("!!rb.career.pilot.pending"),name+': the request is with HQ');tap(plate('campaign'));wait_room('campaign')
    tap(plate('next'));wait_room('brief');pg.wait_for_function("(document.querySelector('#rbshell .rlayer')||{dataset:{}}).dataset.page==='brief-sum'",timeout=30000);shot('career-brief')
    check(True,name+': campaign: Next Mission shows the briefing board first');tap(hot('cancel'));wait_room('nextmis');shot('nextmis')
    check(pg.locator('#rbshell .col:not([hidden]) button.plate').count()==4,name+': then the Next Mission room: Fly Mission, View Flight Plan, Repeat Briefing, Campaign')
    tap(plate('plan'));wait_room('brief');pg.wait_for_function("(document.querySelector('#rbshell .rlayer')||{dataset:{}}).dataset.page==='brief-nav'",timeout=30000);check(True,name+': View Flight Plan: the navigation chart');tap(hot('cancel'));wait_room('nextmis')
    tap(plate('fly'));pg.wait_for_function("window.rb&&rb.mission&&rb.car&&document.body.classList.contains('rbfly')",timeout=180000)
    check(not pg.evaluate("rb.shell.shown"),name+': campaign: Next Mission flies his mission, the menus away')
    pg.evaluate("rb.mission.finish()");pg.wait_for_timeout(500);co=pg.locator('#rbcareer:not([hidden]) button:has-text("Continue")')
    if co.count(): shot('career-debrief');tap(co)
    else: pg.evaluate('rb.back()')   # over by itself: leaving the flight opens the debrief
    wait_room('debrief',30000);pg.wait_for_function("((document.querySelector('#rbshell .rlayer')||{dataset:{}}).dataset.page||'').startsWith('debrief')",timeout=30000);pg.keyboard.press('Escape');pg.wait_for_timeout(200);shot('career-board');tap(hot('cancel'));pg.wait_for_function("rb.shell.shown&&rb.shell.room==='campaign'",timeout=30000)
    check(pg.evaluate("rb.career.pilot.missions")==1,name+': after the debrief, back in the campaign room, one mission flown')
    pg.wait_for_timeout(600)
    for k in range(12):   # any newspaper that came with the mission
        if not pg.locator('#rbshell button.news-done:visible').count(): break
        tap(pg.locator('#rbshell button.news-done:visible').first);pg.wait_for_timeout(600)
    # ---- the other kinds of dated page: a page of history, a typed report, the tape, a card (rbnews.js PAGES) ----
    for k,pn in ((1,'history'),(3,'typed'),(4,'tape'),(5,'card')):
        n=pg.evaluate("""k=>{const N=RabRBNews,V=rb.shell.vol,get=n=>{const b=V.get(n);return b?new TextDecoder('latin1').decode(b):null;},e=N.events(V.get('camphist.dat'),RabRBCampaign.day).filter(e=>e.kinds.includes(k))[3],
          x=Object.assign(N.plain(get(N.fileName(e,1,k))),{kind:k,id:e.id,films:e.films});rb.shell.rooms.papers(rb.career.pilot,[x]);return x.body.length;}""",k)
        pg.wait_for_selector('#rbshell .rpanel.news[data-drawn="1"]',timeout=90000);t=pg.locator('#rbshell .rpanel.news [data-id=column]')
        bx=t.bounding_box();sb=pg.locator('#rbshell .rpanel.news').bounding_box()
        check(len(t.inner_text())>n*.9 and bx['x']>=sb['x'] and bx['x']+bx['width']<=sb['x']+sb['width']+1 and bx['y']+bx['height']<=sb['y']+sb['height']+1,name+': the '+pn+' page: its film, its sheet and its words ('+str(n)+' letters)');shot('page-'+pn)
        tap(pg.locator('#rbshell button.news-done'));pg.wait_for_timeout(500)
    # ---- the newspapers: an ace of the squadron lost, then the war's news by date ----
    pg.evaluate("(()=>{const p=rb.career.pilot,d=RabRBCampaign.day;p.paperDay=d(1917,4,1);p.day=d(1917,4,8);p.news=(p.news||[]).concat({kind:'death',name:'Some Ace',ace:'a1',day:d(1917,4,3),rank:0});rb.shell.rooms.open('campaign',{view:'last'})})()")
    pg.wait_for_selector('#rbshell .rpanel.news[data-drawn="1"]',timeout=30000);col=pg.locator('#rbshell .rpanel.news [data-id=column]')
    check('Some Ace' in col.inner_text(),name+': the newspaper: the story of an ace of the squadron lost');shot('newspaper')
    tap(pg.locator('#rbshell button.news-done'));pg.wait_for_function("(document.querySelector('#rbshell .rpanel.news [data-id=column]')||{textContent:''}).textContent.indexOf('Some Ace')<0",timeout=20000)
    pg.wait_for_selector('#rbshell .rpanel.news[data-drawn="1"]',timeout=90000);check(col.count()==1 and len(col.inner_text())>40,name+': then the war\'s news of those days, from the game\'s own file')
    for k in range(12):
        if not pg.locator('#rbshell button.news-done:visible').count(): break
        tap(pg.locator('#rbshell button.news-done:visible').first);pg.wait_for_timeout(600)
    check(pg.locator('#rbshell .rpanel.news').count()==0,name+': Done, and back in the room')
    pg.wait_for_function("rb.shell.room==='campaign'")
    tap(plate('menu'));pg.wait_for_function("!rb.shell.room")
    # ---- object preview ----
    tap(plate('preview'));pg.wait_for_function("rb.shell.room==='preview'&&rb.shell.rooms.viewer&&rb.shell.rooms.viewer.showing",timeout=30000);shot('preview')
    for i in ['left','up','zoom']: tap(plate(i))
    tap(plate('list'));pg.wait_for_selector('#rbshell .rpanel .pick');tap(pg.locator('#rbshell .rpanel button.ch').nth(3));tap(pg.locator('#rbshell .rpanel .pick').first)
    pg.wait_for_timeout(300);check(pg.evaluate("rb.shell.rooms.viewer.showing")!='',name+': object preview shows a building from its list ('+str(pg.evaluate("rb.shell.rooms.viewer.showing"))+')');shot('preview-building')
    tap(plate('specs'));pg.wait_for_selector('#rbshell .rpanel h3');pg.keyboard.press('Escape');pg.keyboard.press('Escape');pg.wait_for_function("!rb.shell.room")
    # ---- ace preview ----
    tap(plate('aces'));pg.wait_for_function("rb.shell.room==='aces'||rb.shell.room==='acesbook'",timeout=30000)
    if pg.evaluate("rb.shell.room")=='aces': pg.wait_for_selector('#rbshell [data-id=b-acesbook]');tap(pg.locator('#rbshell [data-id=b-acesbook]'))   # the Rabblings side: our list, the book a button away
    wait_room('acesbook');pg.wait_for_function("(document.querySelector('#rbshell .rlayer')||{dataset:{}}).dataset.page==='cover'");shot('aces')
    check(True,name+': Ace Preview: the Historical Aces book, its index');tap(hot('tab-G'));check(page()=='nation-0' and pg.locator('#rbshell .rhot[data-id^=ace-]').count()==18,name+': G: the German aces\' index, eighteen of them')
    tap(pg.locator('#rbshell .rhot[data-id=ace-40]'));check(page()=='ace-40',name+': a name: his page (Manfred von Richthofen)');shot('ace-dossier')
    if phone: tap(hot('nextp'))
    else: pg.keyboard.press('ArrowRight')
    check(page()!='ace-40',name+': Next Page (Right) turns on ('+page()+')');tap(hot('tab-I'));check(page()=='cover',name+': I: back to the index')
    pg.keyboard.press('Escape');pg.wait_for_function("!rb.shell.room");check(True,name+': Done (Escape) back to the main menu')
    # Fly Now from the main menu flies the settings made
    tap(plate('fly'));pg.wait_for_function("window.rb&&rb.fight&&document.body.classList.contains('rbfly')",timeout=180000)
    foe=pg.evaluate("rb.fight.planes.find(p=>p.ai&&p.side!==rb.fight.planes[0].side).name");check(foe and foe==pg.evaluate("rb.names[JSON.parse(localStorage.getItem('rb3d.flynow')).foePlane]"),name+': Fly Now flies against the enemy plane chosen ('+str(foe)+')')
    end_flight();pg.wait_for_timeout(300)
    check(not errs,name+': no page errors '+str(errs[:3]))
    ctx.close()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required'])
    run(b,'desktop',False);run(b,'phone',True)
print(('FAILED ' if bad else '')+'%d of %d checks passed (rbrooms_page)'%(n-bad,n));sys.exit(1 if bad else 0)
