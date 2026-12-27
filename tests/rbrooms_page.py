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
files+=[f for f in [ci(D+'/Video',n) for n in ['RMMAIN.FLC','RMSINGLE.FLC','RMCAMPGN.FLC','RMPREF.FLC','RMKILL.FLC']] if f]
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
    tap(plate('brief'));pg.wait_for_selector('#rbshell .rpanel h3:text-is("Briefing")');check('Esc 3' in pg.inner_text('#rbshell .rpanel'),name+': its brief names its squadron');shot('single-brief')
    pg.keyboard.press('Escape');pg.wait_for_timeout(200);check(pg.locator('#rbshell .rpanel h3:text-is("Briefing")').count()==0,name+': Escape closes the brief')
    tap(plate('new'));pg.wait_for_selector('#rbshell .rpanel h3:text-is("New mission")');shot('single-new')
    tap(pg.locator('#rbshell .rpanel .row:has(span:text-is("Enemies")) button:text-is("2")'))
    tap(pg.locator('#rbshell .rpanel .row:has(span:text-is("Wingmen")) button:text-is("1")'))
    tap(pg.locator('#rbshell .rpanel .row:has(span:text-is("Enemy skill")) button:text-is("Novice")'))
    pg.locator('#rbshell .rpanel input').fill('Test sortie')
    tap(pg.locator('#rbshell .rpanel [data-id=b-save]'))
    ch=pg.evaluate("JSON.parse(localStorage.getItem('rb3d.single.chosen'))");check(ch['name']=='Test sortie' and ch['foes']==2 and ch['wingmen']==1 and ch['skill']=='novice' and ch['kind']=='dog',name+': New Mission makes and keeps a mission '+str(ch))
    tap(plate('fly'));pg.wait_for_function("window.rb&&rb.me&&rb.fight&&!document.getElementById('flybar').hidden",timeout=180000)
    ai=pg.evaluate("rb.fight.planes.filter(p=>p.ai&&p.side!==rb.fight.planes[0].side).length")
    check(ai==2 and not pg.evaluate("rb.shell.shown"),name+': Fly Mission flies it: two enemies, the menus away ('+str(ai)+')')
    # fly it to its end: the enemy shot down from the page (the fight's own damage)
    pg.evaluate("for(const p of rb.fight.planes)if(p.ai&&p.side!==rb.fight.planes[0].side){p.hp=0;p.dead=true;}")
    pg.wait_for_function("rb.fight&&rb.fight.over==='won'",timeout=60000);check(True,name+': the dogfight ends won')
    tap(pg.locator('#back'));pg.wait_for_function("rb.shell.shown&&rb.shell.room==='single'",timeout=20000);check(True,name+': and back to the Single Mission room')
    # a game mission to its end: the mission code
    tap(plate('select'));pg.wait_for_selector('#rbshell .rpanel .pick');tap(pg.locator('#rbshell .rpanel .pick:has-text("MISSION7")').first);tap(pg.locator('#rbshell [data-id=list-select]'));pg.wait_for_timeout(500)
    tap(plate('fly'));pg.wait_for_function("window.rb&&rb.mission&&!document.getElementById('flybar').hidden",timeout=180000)
    check(pg.evaluate("rb.mission.squadron")=='Esc 3',name+': a game mission flies from its own squadron ('+str(pg.evaluate("rb.mission.squadron"))+')')
    pg.evaluate("rb.mission.finish()");pg.wait_for_function("rb.mission.over",timeout=20000);check(pg.evaluate("!!rb.mission.result"),name+': it ends with a debrief')
    tap(pg.locator('#back'));pg.wait_for_function("rb.shell.shown&&rb.shell.room==='single'",timeout=20000)
    pg.keyboard.press('Escape');pg.wait_for_function("rb.shell.room===null||rb.shell.room===''",timeout=10000);check(plate('campaign').is_visible(),name+': Escape goes back to the main menu')
    # ---- preferences, realism, Fly Now, sound, graphics ----
    tap(plate('options'));pg.wait_for_function("rb.shell.room==='prefs'");shot('prefs')
    tap(plate('realism'));pg.wait_for_function("rb.shell.room==='realism'");shot('realism')
    tap(pg.locator('#rbshell [data-id=fm-auth]'));check(pg.evaluate("document.getElementById('feel').value")=='real',name+': realism: Authentic sets the Real flight')
    tap(pg.locator('#rbshell [data-id=skill]'));fo=pg.evaluate("document.getElementById('foe').value");check(fo in ('novice','veteran','ace'),name+': the enemy skill slider moves ('+fo+')')
    check(pg.locator('#rbshell [data-id=vuln-on]').is_disabled(),name+': the settings our flight lacks are shown and not pressed')
    tap(pg.locator('#rbshell .plate[data-id=ok]'));pg.wait_for_function("rb.shell.room==='prefs'")
    tap(plate('flynow'));pg.wait_for_function("rb.shell.room==='flynow'");shot('flynow')
    tap(pg.locator('#rbshell [data-id=list-foe] .pick').nth(1));tap(pg.locator('#rbshell [data-id=ai-up]'));tap(pg.locator('#rbshell [data-id=wea-2]'))
    tap(pg.locator('#rbshell .plate[data-id=ok]'));pg.wait_for_function("rb.shell.room==='prefs'")
    fn=pg.evaluate("JSON.parse(localStorage.getItem('rb3d.flynow'))");check(fn['foePlane'] is not None and fn['weather']==2,name+': Fly Now\'s settings are kept '+str(fn))
    tap(plate('sound'));pg.wait_for_selector('#rbshell .opts .row');rows=pg.evaluate("[...document.querySelectorAll('#rbshell .opts .row span')].map(s=>s.textContent)")
    check('Music' in rows and 'Films' in rows,name+': Sound Setting holds music, sound and films '+str(rows));shot('sound')
    tap(pg.locator('#rbshell .opts button.back'));tap(plate('graphic'));pg.wait_for_selector('#rbshell .rpanel h3:text-is("Graphics")');check(pg.locator('#rbshell .rpanel .row:has(span:text-is("Look")) button').count()==2,name+': Graphics holds Classic and Rabblings')
    pg.keyboard.press('Escape');tap(plate('back'));pg.wait_for_function("!rb.shell.room")
    # ---- campaign: a pilot, the squadron, the record, the medals ----
    tap(plate('campaign'));pg.wait_for_function("rb.shell.room==='campaign'");pg.wait_for_selector('#rbcareer.inroom button:has-text("New pilot")',timeout=60000);shot('campaign')
    tap(pg.locator('#rbcareer.inroom button:has-text("New pilot")'));pg.wait_for_selector('#rbcareer.inroom input')
    pg.locator('#rbcareer.inroom input').nth(1).fill('Tester');tap(pg.locator('#rbcareer.inroom button:has-text("Enlist")'));pg.wait_for_function("rb.career.pilot",timeout=20000)
    check(pg.evaluate("rb.career.pilot.name").endswith('Tester'),name+': campaign: a pilot is enlisted in the room')
    pg.evaluate("const p=rb.career.pilot;p.medals.push({day:p.day,medal:14},{day:p.day,medal:13});p.victories.push({day:p.day,plane:20})")
    tap(plate('squad'));pg.wait_for_function("rb.shell.room==='squadron'");pg.wait_for_selector('#rbshell .rpanel table');check('Tester' in pg.inner_text('#rbshell .rpanel'),name+': squadron: the kill board names him');shot('squadron')
    tap(plate('dossiers'));pg.wait_for_selector('#rbshell .rpanel .pick');tap(plate('info'));pg.wait_for_selector('#rbshell .rpanel h3');check('Aerodrome' in pg.inner_text('#rbshell .rpanel'),name+': squadron info')
    tap(plate('campaign'));pg.wait_for_function("rb.shell.room==='campaign'")
    tap(plate('stats'));pg.wait_for_function("rb.shell.room==='person'");pg.wait_for_selector('#rbshell .rpanel table');check('Victories' in pg.inner_text('#rbshell .rpanel'),name+': personal record');shot('person')
    tap(plate('medals'));pg.wait_for_function("rb.shell.room==='medals'");pg.wait_for_selector('#rbshell .rmedal');k=pg.locator('#rbshell .rmedal').count();check(k==2,name+': the medals case holds his two medals ('+str(k)+')');shot('medals')
    tap(pg.locator('#rbshell .rmedal').first);pg.wait_for_selector('#rbshell .rpanel h3');shot('medal-close');pg.keyboard.press('Escape')
    tap(plate('back'));pg.wait_for_function("rb.shell.room==='person'");tap(plate('campaign'));pg.wait_for_function("rb.shell.room==='campaign'")
    tap(plate('intel'));pg.wait_for_selector('#rbshell .rpanel h3:text-is("Intelligence")')
    tap(plate('next'));pg.wait_for_function("window.rb&&rb.mission&&rb.car&&!document.getElementById('flybar').hidden",timeout=180000)
    check(not pg.evaluate("rb.shell.shown"),name+': campaign: Next Mission flies his mission, the menus away')
    pg.evaluate("rb.mission.finish()");co=pg.locator('#rbcareer:not([hidden]) button:has-text("Continue")');co.wait_for(state='visible',timeout=60000);shot('career-debrief');tap(co)
    pg.wait_for_function("rb.shell.shown&&rb.shell.room==='campaign'",timeout=30000)
    check(pg.evaluate("rb.career.pilot.missions")==1,name+': after the debrief, back in the campaign room, one mission flown')
    tap(plate('menu'));pg.wait_for_function("!rb.shell.room")
    # ---- object preview ----
    tap(plate('preview'));pg.wait_for_function("rb.shell.room==='preview'&&rb.shell.rooms.viewer&&rb.shell.rooms.viewer.showing",timeout=30000);shot('preview')
    for i in ['left','up','zoom']: tap(plate(i))
    tap(plate('list'));pg.wait_for_selector('#rbshell .rpanel .pick');tap(pg.locator('#rbshell .rpanel button.ch').nth(3));tap(pg.locator('#rbshell .rpanel .pick').first)
    pg.wait_for_timeout(300);check(pg.evaluate("rb.shell.rooms.viewer.showing")!='',name+': object preview shows a building from its list ('+str(pg.evaluate("rb.shell.rooms.viewer.showing"))+')');shot('preview-building')
    tap(plate('specs'));pg.wait_for_selector('#rbshell .rpanel h3');pg.keyboard.press('Escape');pg.keyboard.press('Escape');pg.wait_for_function("!rb.shell.room")
    # ---- ace preview ----
    tap(plate('aces'));pg.wait_for_function("rb.shell.room==='aces'");pg.wait_for_selector('#rbshell .rpanel .pick');shot('aces')
    check('Richthofen' in pg.inner_text('#rbshell .rpanel'),name+': ace preview lists the aces, Richthofen first page')
    tap(pg.locator('#rbshell .rpanel .pick').first);pg.wait_for_selector('#rbshell .rpanel img.pt');shot('ace-dossier');pg.keyboard.press('Escape')
    tap(plate('nextp'));pg.wait_for_timeout(200);check('2 of' in pg.inner_text('#rbshell .rpanel h3'),name+': the next page of aces')
    pg.keyboard.press('Digit3');pg.wait_for_function("!rb.shell.room");check(True,name+': a plate by its number key')
    # Fly Now from the main menu flies the settings made
    tap(plate('fly'));pg.wait_for_function("window.rb&&rb.fight&&!document.getElementById('flybar').hidden",timeout=180000)
    foe=pg.evaluate("rb.fight.planes.find(p=>p.ai&&p.side!==rb.fight.planes[0].side).name");check(foe and foe==pg.evaluate("rb.names[JSON.parse(localStorage.getItem('rb3d.flynow')).foePlane]"),name+': Fly Now flies against the enemy plane chosen ('+str(foe)+')')
    tap(pg.locator('#back'));pg.wait_for_timeout(300)
    check(not errs,name+': no page errors '+str(errs[:3]))
    ctx.close()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required'])
    run(b,'desktop',False);run(b,'phone',True)
print(('FAILED ' if bad else '')+'%d of %d checks passed (rbrooms_page)'%(n-bad,n));sys.exit(1 if bad else 0)
