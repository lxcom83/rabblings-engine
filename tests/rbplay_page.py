"""Red Baron 3D in a real browser, played as a player would: a career of several missions through every room and book,
   a single mission made in the game's mission builder, and a Fly Now, in which the Rabblings menu's Look slider and its
   Realism tab are used (tests/realism_menu.py: kept apart, every realism setting alone, flown at once), on a desktop's window and a phone's, from the
   player's own files, with no page errors.
     python3 tests/rbplay_page.py <the game's folder (the one holding Data, Shellsnd and Single)> [--shots DIR] [--missions N] [-v]
   Needs playwright with chromium. With --shots, a picture at each step is written to DIR (keep those private: they show
   the game's art). Nothing of the game is written anywhere else."""
import functools,http.server,threading,sys,glob,os
from playwright.sync_api import sync_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from realism_menu import menu_checks
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
args=[a for a in sys.argv[1:] if not a.startswith('-')]
if not args: print('give the game\'s folder');sys.exit(2)
SHOTS=None;MISSIONS=3
if '--shots' in sys.argv: SHOTS=sys.argv[sys.argv.index('--shots')+1];args=[a for a in args if a!=SHOTS];os.makedirs(SHOTS,exist_ok=True)
if '--missions' in sys.argv: MISSIONS=int(sys.argv[sys.argv.index('--missions')+1]);args=[a for a in args if a!=str(MISSIONS)]
A=args[0].rstrip('/');D=A+'/Data'
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
def ci(folder,name):
    for f in glob.glob(folder+'/*'):
        if os.path.basename(f).lower()==name.lower(): return f
    return None
files=[D+'/rb.vol',D+'/3dpatch/3dpatch.vol',D+'/3dpatch/3dfall.vol',D+'/3dpatch/3dwinter.vol',D+'/Acspecs.dat',D+'/FMPARAMS.DAT',D+'/FMPARAM3.DAT',D+'/ACSPECS3.DAT',D+'/rbshell.vol',D+'/OBJDAT.DAT',
       D+'/squadron.dat',D+'/Pilots.dat',D+'/FORMATNS.DAT']+[D+'/BARON%d.TED'%i for i in range(5)]
files=[f for f in files if os.path.exists(f)]
files+=[f for f in [ci(D+'/Video',n) for n in ['RMMAIN.FLC','RMSINGLE.FLC','RMCAMPGN.FLC','RMPREF.FLC','RMKILL.FLC','NEWSBACK.FLC','PAPERBR.FLC','PAPERGM.FLC','PAPERFR.FLC','PAPERUS.FLC']] if f]
files+=sorted(f for f in glob.glob(A+'/Single/*') if f.lower().endswith(('.dsc','.dat','.mis')))
n=0;bad=0
def check(ok,what):
    global n,bad;n+=1
    if not ok: bad+=1;print('FAIL  '+what)
    elif '-v' in sys.argv: print('ok    '+what)
def run(b,name,phone):
    ctx=b.new_context(viewport={'width':780,'height':390} if phone else {'width':1100,'height':800},has_touch=phone,is_mobile=phone);pg=ctx.new_page();errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:300]));pg.on('console',lambda m:m.type=='error' and errs.append(m.text[:300]))
    pg.add_init_script("try{localStorage.setItem('rb3d.films','off');localStorage.setItem('rb3d.music','off');localStorage.setItem('rb3d.sound','off');}catch(e){}")
    pg.goto('http://127.0.0.1:%d/redbaron/index.html?look=c'%srv.server_port);pg.wait_for_timeout(600)
    pg.locator('#loadbox input[type=file]:not([webkitdirectory])').first.set_input_files(files);pg.wait_for_timeout(800)
    tap=lambda l:(l.tap() if phone else l.click())
    tap(pg.locator('#loadbox button:has-text("Open the hangar")'))
    plate=lambda i:pg.locator('#rbshell button.plate[data-id=%s]:visible'%i).first
    hot=lambda i:pg.locator('#rbshell .rhot[data-id="%s"]'%i).first
    page=lambda:pg.evaluate("(document.querySelector('#rbshell .rlayer')||{dataset:{}}).dataset.page||''")
    def wait_room(r,t=60000): pg.wait_for_function("rb.shell.room==='%s'"%r,timeout=t)
    def wait_page(p,t=60000): pg.wait_for_function("((document.querySelector('#rbshell .rlayer')||{dataset:{}}).dataset.page||'').startsWith('%s')"%p,timeout=t)
    def shot(what):
        if SHOTS: pg.wait_for_timeout(300);pg.screenshot(path='%s/%s-%s.png'%(SHOTS,name,what))
    def enter():
        if phone: tap(hot('ev-next') if page().startswith('debrief-map') else hot('b-next'))
        else: pg.keyboard.press('Enter')
        pg.wait_for_timeout(150)
    def end_mission():   # the game's End Flight menu: Escape, or the touch Menu button on a phone; then End Mission
        if phone: tap(pg.locator('#rbmenub'))
        else: pg.keyboard.press('Escape')
        tap(pg.locator('.rbsim[data-id=endflight] [data-id=fm-end]'))
    def debrief(where):   # the map, event by event, then the blackboard and Done
        wait_room('debrief');wait_page('debrief');k=0
        while page().startswith('debrief-map') and k<40: enter();k+=1
        check(page()=='debrief-board',name+': '+where+': the debrief\'s map, its events one by one, then the blackboard');shot(where+'-board')
        tap(hot('cancel'))
    def papers():   # any newspapers the campaign room opens with, Done on each
        pg.wait_for_timeout(600);k=0
        while pg.locator('#rbshell button.news-done:visible').count() and k<12: tap(pg.locator('#rbshell button.news-done:visible').first);pg.wait_for_timeout(600);k+=1
    plate('single').wait_for(state='visible',timeout=180000)
    # ---------------- the career ----------------
    tap(plate('campaign'));wait_room('dossier');wait_page('new');shot('dossier-new')
    tap(hot('tab-service'));tap(hot('svc-german'));tap(hot('tab-date'));tap(pg.locator('#rbshell .rhot[data-id^=doe-]').nth(12));tap(hot('tab-squadrons'));tap(pg.locator('#rbshell .rhot[data-id^=sq-]').first)
    tap(hot('tab-rank'));tap(hot('rank-1'));pg.locator('#rbshell [data-id=d-surname]').fill('Spieler');pg.locator('#rbshell [data-id=d-first]').fill('Hans');shot('dossier-filled')
    tap(hot('cancel'));wait_room('campaign');pg.wait_for_function("rb.career&&rb.career.pilot",timeout=30000)
    p=pg.evaluate("({n:rb.career.pilot.name,s:rb.career.pilot.nation,r:rb.career.pilot.rank})");check(p['s']=='german' and p['r']==1 and 'Spieler' in p['n'],name+': enlisted from the New Pilot Dossier '+str(p));shot('campaign')
    for m in range(MISSIONS):
        tap(plate('next'));wait_room('brief');wait_page('brief-sum');shot('m%d-brief'%m)
        pages=pg.evaluate("rb.shell.rooms.board.then(b=>b.pages)");seen=[page()]
        for i in range(len(pages)-1): enter();seen.append(page())
        check(seen==['brief-'+x for x in pages],name+': mission %d: the briefing board and every kneeboard page '%(m+1)+','.join(seen));shot('m%d-brief-last'%m)
        tap(hot('cancel'));wait_room('nextmis');tap(plate('plan'));wait_page('brief-nav');tap(hot('cancel'));wait_room('nextmis');tap(plate('rebrief'));wait_page('brief-sum');tap(hot('cancel'));wait_room('nextmis')
        tap(plate('fly'));pg.wait_for_function("window.rb&&rb.mission&&rb.car&&document.body.classList.contains('rbfly')",timeout=180000);pg.wait_for_timeout(2500);shot('m%d-air'%m)
        pg.evaluate("rb.paused=false");pg.wait_for_timeout(2500)
        end_mission();debrief('m%d'%(m+1));wait_room('campaign');papers()
        check(pg.evaluate("rb.career.pilot.missions")==m+1,name+': mission %d flown and counted (%s)'%(m+1,pg.evaluate("rb.career.pilot.missions")))
        if pg.evaluate("rb.career.pilot.status")!='active': break
        # between missions, the rooms and books
        tap(plate('squad'));wait_room('squadron');tap(plate('dossiers'));wait_room('sqpilots');wait_page('sqpilots-0')
        if phone: tap(hot('nextp'))
        else: pg.keyboard.press('ArrowRight')
        check(page()=='sqpilots-1',name+': after mission %d: the squadron\'s pilot dossiers'%(m+1));tap(hot('cancel'));wait_room('squadron')
        tap(plate('info'));wait_room('sqinfo');tap(hot('nextp'));check(page()=='sqinfo-1',name+': the squadron\'s book of planes');shot('m%d-sqinfo'%m);tap(hot('cancel'));wait_room('squadron')
        tap(plate('campaign'));wait_room('campaign');tap(plate('stats'));wait_room('statbook');tap(hot('nextp'));check(page()=='stats-2',name+': the personal stats book');tap(hot('cancel'));wait_room('campaign')
        tap(plate('log'));wait_room('dossier');wait_page('pilot');shot('m%d-log'%m);tap(hot('cancel'));wait_room('campaign')
        tap(plate('medals'));wait_room('medals');shot('m%d-medals'%m);tap(plate('back'));wait_room('campaign')
        tap(plate('intel'));wait_room('intel');tap(plate('campaign'));wait_room('campaign')
    tap(plate('menu'));pg.wait_for_function("!rb.shell.room")
    # ---------------- the Historical Aces ----------------
    tap(plate('aces'));wait_room('acesbook');wait_page('cover');tap(hot('tab-B'));check(page()=='nation-2',name+': the Historical Aces: B, the British aces');tap(pg.locator('#rbshell .rhot[data-id^=ace-]').first)
    check(page().startswith('ace-'),name+': an ace\'s page');shot('ace');tap(hot('cancel'));pg.wait_for_function("!rb.shell.room")
    # ---------------- a single mission from the builder ----------------
    tap(plate('single'));wait_room('single');tap(plate('new'));wait_room('planner');wait_page('planner-init');tap(hot('region-r'));tap(hot('b-continue'));wait_page('planner-card')
    for i in range(3): tap(hot('svc-d'))
    shot('planner-card')   # the Americans, at Verdun in June 1918
    tap(hot('c-continue'));wait_page('planner-start')
    pt=pg.evaluate("(()=>{const L=RabRB.landmarks(rb.files.get('lndmrks2.dat'));const a=L.find(l=>l.kindNo===0&&l.side==='allied'),t=L.find(l=>l.kindNo===0&&l.side==='german');return [RabRBPage.mapXY(2,a.lat,a.lon),RabRBPage.mapXY(2,t.lat,t.lon)];})()")
    for q in pt: pg.evaluate("q=>rb.shell.rooms.board.then(b=>b.pick(q.x,q.y))",q);pg.wait_for_timeout(150)
    check(page()=='planner-flight',name+': the builder: Verdun, an American flight, its start and target on the map');shot('planner-flight')
    tap(hot('f-done'));wait_page('planner-roster');tap(hot('b-save'));pg.locator('#rbshell [data-id=s-name]').fill('Play');pg.locator('#rbshell [data-id=s-desc]').fill('Over Verdun');tap(hot('s-save'));tap(hot('s-ok'));tap(hot('cancel'));wait_room('single')
    ch=pg.evaluate("JSON.parse(localStorage.getItem('rb3d.single.chosen'))");check(ch['name']=='PLAY' and ch['map']==2,name+': saved and chosen '+str({k:ch.get(k) for k in ['name','map','kind','plane']}))
    tap(plate('brief'));wait_room('brief');wait_page('brief-sum');shot('single-brief');tap(hot('cancel'));wait_room('single')
    tap(plate('fly'));pg.wait_for_function("window.rb&&rb.me&&rb.fight&&document.body.classList.contains('rbfly')",timeout=180000);pg.wait_for_timeout(3000);shot('single-air')
    # the readouts at the bottom left (ours) sit wholly on the screen, their text inside their boxes, in either look
    for lk in ['r','c']:
        pg.evaluate("RabRBLook.how.all('%s')"%lk);pg.wait_for_timeout(400)
        box=pg.evaluate("""(()=>[...document.querySelectorAll('#hud,.rab-readout')].filter(e=>getComputedStyle(e).display!=='none'&&e.textContent.trim()).map(e=>{const r=e.getBoundingClientRect();
          return {id:e.id||e.className,l:r.left,r:r.right,b:r.bottom,over:e.scrollWidth-e.clientWidth};}))()""")
        check(all(b['l']>=4 and b['r']<=pg.viewport_size['width']-4 and b['b']<=pg.viewport_size['height'] and b['over']<=1 for b in box),name+': '+lk+': the bottom-left readouts are on the screen, their text inside them '+str(box))
    pg.evaluate("RabRBLook.how.all('c')")
    # the cockpit's panel reaches both edges of the screen, on wide and narrow screens, in either look (rbpit.js wings)
    if not phone:
        vs=pg.viewport_size;pg.evaluate("rb.view='cockpit'")
        for (w,h) in [(1911,1009),(2400,900),(1100,800),(800,800)]:
            for lk in ['r','c']:
                pg.set_viewport_size({'width':w,'height':h});pg.evaluate("RabRBLook.how.all('%s')"%lk);pg.wait_for_timeout(700)
                edge=pg.evaluate("""(()=>{const P=RabRBPit,c=P.canvas;if(!c)return null;const S=c.width/(640+2*P.wing),g=c.getContext('2d'),half=Math.min(P.wing+320,innerWidth/innerHeight*480/P.fit/2),y=Math.round(c.height-22*S);
                  const a=x=>g.getImageData(Math.round(x*S),y,1,1).data[3];return [a(P.wing+320-half+3),a(P.wing+320+half-3)];})()""")
                check(edge and min(edge)>200,name+': %s %dx%d: the cockpit panel is solid at both screen edges %s'%(lk,w,h,edge))
        pg.set_viewport_size(vs);pg.evaluate("rb.view='chase'");pg.evaluate("RabRBLook.how.all('c')")
    # the Rabblings menu holds the whole game still (Master Rules): the flight, the page's clock, the sounds; Apply leaves it still
    pg.evaluate("rb.paused=false");pg.wait_for_timeout(300)
    if phone: pg.evaluate("document.querySelector('.rab-badge').click()")
    else: pg.keyboard.press('F10')
    pg.wait_for_timeout(300)
    snap="(()=>({p:rb.me.pos.toArray().map(v=>+v.toFixed(3)),t:rb.mission?rb.mission.time:0,now:performance.now(),clock:!!(window.RabClock&&RabClock.paused),open:!!document.querySelector('.rab-menu:not([hidden])')}))()"
    a=pg.evaluate(snap);pg.evaluate("document.querySelector('.rab-apply').click()");pg.wait_for_timeout(3000);z=pg.evaluate(snap)
    check(a['open'] and z['open'] and a['clock'] and z['clock'] and a['p']==z['p'] and a['t']==z['t'] and abs(a['now']-z['now'])<1,name+': the Rabblings menu holds the flight, its clock and time still for 3 s, Apply too '+str((a,z)))
    pg.evaluate("document.querySelector('.rab-resume').click()");pg.wait_for_timeout(1500);w=pg.evaluate(snap)
    check(not w['clock'] and w['now']>z['now'],name+': Resume lets the clock go on')
    end_mission();debrief('single');wait_room('single');tap(plate('menu'));pg.wait_for_function("!rb.shell.room")
    # ---------------- Fly Now ----------------
    tap(plate('fly'));pg.wait_for_function("window.rb&&rb.fight&&rb.me&&document.body.classList.contains('rbfly')",timeout=180000);pg.wait_for_timeout(3000)
    # the Rabblings menu in the air: the Look slider and the Realism tab, apart; every realism setting alone, flown at once
    pg.keyboard.press('F10');pg.wait_for_selector('.rab-menu:not([hidden])')
    menu_checks(pg,name,tap,check,game='redbaron3d',real="Object.assign({},rb.realism.get(),{start:rb.realism.start.get()})",look="RabRBLook.how.set",fight="rb.fight.realism",flown="rb.realism.flown()",rows=12,shots=SHOTS)
    check(pg.evaluate("!RabRBLook.OPTS.some(o=>o.k==='start')")and pg.locator('.rab-menu .rab-mrow[data-real=start] [data-value=field]').count()==1,name+': Start is on the Realism tab, not the look')
    tap(pg.locator('.rab-menu .rab-resume'))
    end_mission();wait_room('debrief');wait_page('debrief');k=0
    while page().startswith('debrief-map') and k<20: enter();k+=1
    check(page()=='debrief-board',name+': Fly Now: the debrief\'s board ("Fly Now Mode - Score")');shot('flynow-board');tap(hot('cancel'));pg.wait_for_function("!rb.shell.room",timeout=30000)
    check(not errs,name+': no page errors '+str(errs[:3]))
    ctx.close()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required'])
    run(b,'desktop',False);run(b,'phone',True)
print(('FAILED ' if bad else '')+'%d of %d checks passed (rbplay_page)'%(n-bad,n));sys.exit(1 if bad else 0)
