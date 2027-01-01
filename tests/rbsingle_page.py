"""Red Baron 3D in a real browser: three of the game's own single missions flown from their files (redbaron/rbsingle.js,
   redbaron/rbmission.js), checking that the flights in the air are the file's: their planes, how many, their sides and
   where they start.
     python3 tests/rbsingle_page.py <the game's folder (the one holding Data and Single)> [--shots DIR] [-v]
   Needs playwright with chromium. With --shots, a picture of each mission's start is written to DIR (keep those private:
   they show the game's art). Nothing of the game is written anywhere else."""
import functools,http.server,threading,sys,glob,os,json
from playwright.sync_api import sync_playwright
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
args=[a for a in sys.argv[1:] if not a.startswith('-')]
SHOTS=None
if '--shots' in sys.argv: SHOTS=sys.argv[sys.argv.index('--shots')+1];args=[a for a in args if a!=SHOTS];os.makedirs(SHOTS,exist_ok=True)
if not args: print('give the game\'s folder');sys.exit(2)
A=args[0].rstrip('/');D=A+'/Data'
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',int(os.environ.get('PORT','0'))),functools.partial(Q,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
files=[D+'/rb.vol',D+'/3dpatch/3dpatch.vol',D+'/Acspecs.dat',D+'/FMPARAMS.DAT',D+'/FMPARAM3.DAT',D+'/ACSPECS3.DAT',D+'/rbshell.vol',D+'/OBJDAT.DAT',D+'/squadron.dat',D+'/Pilots.dat']+[D+'/BARON%d.TED'%i for i in range(5)]
def ci(folder,name):
    for f in glob.glob(folder+'/*'):
        if os.path.basename(f).lower()==name.lower(): return f
    return None
files=[f for f in files if os.path.exists(f)]+[f for f in [ci(D+'/Video',n) for n in ['RMMAIN.FLC','RMSINGLE.FLC']] if f]+sorted(f for f in glob.glob(A+'/Single/*') if f.lower().endswith(('.dsc','.dat','.mis')))
MISSIONS=['ACE1','MISSION6','MISSIONF']   # a duel with an ace, an escort of bombers, and eight flights over Flanders
n=0;bad=0
def check(ok,what):
    global n,bad;n+=1
    if not ok: bad+=1;print('FAIL  '+what)
    elif '-v' in sys.argv: print('ok    '+what)
# what the page's own reader says the file holds, and what is in the air (every computer plane by its flight and seat)
PROBE="""()=>{const M=rb.mission,F=M.file,S=RabRBSingle,FT=S.playerFlight(F.mis),T0=FT.start,me=rb.fight.planes[0];
  const sq=id=>{const l=RabRBMission.cached&&RabRBMission.cached.squadrons||[];const s=l.find(x=>x.id===id);return s?s.side:null;};
  return {T0,clock:M.clock,player:{flight:F.mis.flights.indexOf(FT),seat:F.mis.player.position,plane:FT.planes[F.mis.player.position],at:S.at(FT,T0),pos:[me.p.pos.x,me.p.pos.y,me.p.pos.z],planeId:me.planeId},
    flights:F.mis.flights.map((f,i)=>({i,id:f.id,count:f.count,planes:f.planes,side:sq(f.squadron),start:f.waypoints[0].ms,at:S.at(f,T0)})),
    air:rb.fight.planes.filter(e=>e.flightNo!=null).map(e=>({flight:e.flightNo,seat:e.seat,plane:e.planeId,side:e.side,lead:!!e.lead,pos:[e.p.pos.x,e.p.pos.y,e.p.pos.z],ace:e.isAce?e.pilot:null})),
    pending:M.pending.length,brief:M.brief};}"""
with sync_playwright() as P:
    b=P.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required'])
    ctx=b.new_context(viewport={'width':1100,'height':760});pg=ctx.new_page();errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:300]));pg.on('console',lambda m:m.type=='error' and errs.append(m.text[:300]))
    pg.add_init_script("try{localStorage.setItem('rb3d.films','off');localStorage.setItem('rb3d.music','off');localStorage.setItem('rb3d.sound','off');}catch(e){}")
    pg.goto('http://127.0.0.1:%d/redbaron/index.html'%srv.server_port);pg.wait_for_timeout(600)
    pg.locator('#loadbox input[type=file]:not([webkitdirectory])').first.set_input_files(files);pg.wait_for_timeout(800)
    pg.locator('#loadbox button:has-text("Open the hangar")').click()
    try: pg.locator('#rbshell button.plate[data-id=single]:visible').first.wait_for(state='visible',timeout=180000)
    except Exception as e: print('the main menu did not come:',errs[:5]);raise
    for name in MISSIONS:
        # chosen in the Single Mission room's list, as a player would, then flown
        plate=lambda i:pg.locator('#rbshell button.plate[data-id=%s]:visible'%i).first
        if pg.evaluate("rb.shell.room")!='single': plate('single').click();pg.wait_for_function("rb.shell.room==='single'",timeout=20000)
        plate('select').click();pg.wait_for_selector('#rbshell .rpanel .pick',timeout=20000)
        pg.locator('#rbshell .rpanel .pick:has-text("%s")'%name).first.click();pg.locator('#rbshell [data-id=list-select]').click()
        pg.wait_for_function("(JSON.parse(localStorage.getItem('rb3d.single.chosen')||'null')||{}).file==='%s'"%name,timeout=20000)
        plate('brief').click();pg.wait_for_function("rb.shell.room==='brief'&&(document.querySelector('#rbshell .rlayer')||{dataset:{}}).dataset.page==='brief-sum'",timeout=30000)
        m=pg.evaluate("rb.shell.rooms.board.then(b=>({day:b.model.day,wps:b.model.wps.length,crew:b.model.crew.length,takeoff:b.model.takeoff}))")
        check(m['day'] is not None and m['wps']>=2 and m['crew']>=1 and m['takeoff'],name+': the briefing board is the file\'s: its date, take-off, flight and waypoints '+str(m))
        if SHOTS: pg.wait_for_timeout(300);pg.screenshot(path='%s/%s-brief.png'%(SHOTS,name))
        pg.keyboard.press('Escape');pg.wait_for_function("rb.shell.room==='single'",timeout=20000)
        plate('fly').click();pg.wait_for_function("window.rb&&rb.mission&&rb.mission.file&&document.body.classList.contains('rbfly')",timeout=240000)
        r=pg.evaluate(PROBE)
        check(r['player']['planeId']==r['player']['plane'],name+': the player flies the file\'s plane for his seat (%d)'%r['player']['plane'])
        a=r['player']['at'];d=((r['player']['pos'][0]-a['x']/26.2)**2+(r['player']['pos'][2]+a['y']/26.2)**2)**.5
        check(d<300,name+': the player starts where the file has his flight (%d m off)'%d)
        for f in r['flights']:
            mine=f['i']==r['player']['flight'];up=f['start']<=r['T0'] and f['at'] and not f['at'].get('after')
            got=[e for e in r['air'] if e['flight']==f['i']]
            if not up: check(not got,name+', flight %d: sets out later (%.2f h), not in the air yet'%(f['id'],f['start']/36e5));continue
            want=f['count']-(1 if mine else 0)
            check(len(got)==want,name+', flight %d: %d of %d in the air'%(f['id'],len(got)+(1 if mine else 0),f['count']))
            check(all(e['plane']==f['planes'][e['seat']] and e['side']==f['side'] for e in got),name+', flight %d: the file\'s planes %s, on the %s side'%(f['id'],sorted(set(f['planes'])),f['side']))
            lead=[e for e in got if not e['lead']]
            if lead:
                L=lead[0];dd=((L['pos'][0]-f['at']['x']/26.2)**2+(L['pos'][2]+f['at']['y']/26.2)**2)**.5;check(dd<300,name+', flight %d: its leader starts at the file\'s place (%d m off)'%(f['id'],dd))
        if name=='ACE1':
            # his flight sets out a few seconds after the player's: the mission's clock brings it
            pg.evaluate("()=>{for(const b of document.querySelectorAll('button'))if(b.textContent==='Fly'&&b.offsetParent)b.click();}")
            pg.evaluate("rb.mission.spawnAt(rb.mission.clock+60000)");r2=pg.evaluate(PROBE)   # a minute on (the clock itself is run through in tests/rbsingle.js)
            check(any(e['ace']=='Manfred von Richthofen' and e['plane']==10 and e['side']=='german' for e in r2['air']),name+': Richthofen comes at his time, in the file\'s Fokker Dr.I')
        if SHOTS:
            pg.wait_for_timeout(1500);pg.screenshot(path='%s/%s-start.png'%(SHOTS,name))
            # and looking at the nearest other flight, from behind the player
            pg.evaluate("()=>{for(const b of document.querySelectorAll('button'))if(b.textContent==='Fly'&&b.offsetParent)b.click();}");pg.wait_for_timeout(2500)
            pg.evaluate("""()=>{const me=rb.fight.planes[0],o=rb.fight.planes.filter(e=>e!==me&&!e.still).sort((a,b)=>a.p.pos.distanceTo(me.p.pos)-b.p.pos.distanceTo(me.p.pos))[0];if(o){rb.me.quat.setFromRotationMatrix(new THREE.Matrix4().lookAt(rb.me.pos,o.p.pos,new THREE.Vector3(0,1,0)));}}""")
            pg.keyboard.press('F2') if False else None
            pg.wait_for_timeout(1200);pg.screenshot(path='%s/%s-look.png'%(SHOTS,name))
        print(name+': '+' | '.join(r['brief'][:4]))
        pg.evaluate("rb.mission.finish()");pg.wait_for_function("rb.mission.over",timeout=20000)
        (pg.locator('#rbdebrief button:has-text("Hangar")').click() if pg.locator('#rbdebrief button:has-text("Hangar")').count() else pg.evaluate('rb.back()'));pg.wait_for_function("rb.shell.shown&&rb.shell.room==='debrief'",timeout=30000)   # the game's debrief: its map and board, then back
        pg.wait_for_function("((document.querySelector('#rbshell .rlayer')||{dataset:{}}).dataset.page||'').startsWith('debrief')",timeout=30000);pg.keyboard.press('Escape');pg.wait_for_timeout(200);pg.keyboard.press('Escape')
        pg.wait_for_function("rb.shell.room==='single'",timeout=30000)
    # one of ours, made in the builder and flown, kept in the game's own form for its Game files button
    plate=lambda i:pg.locator('#rbshell button.plate[data-id=%s]:visible'%i).first
    plate('new').click();pg.wait_for_function("rb.shell.room==='planner'",timeout=20000);pg.locator('#rbshell .rhot[data-id=b-quick]').click(timeout=20000) if pg.locator('#rbshell .rhot[data-id=b-quick]').count() else pg.evaluate("rb.shell.rooms.open('single');rb.shell.rooms.act('edit')")
    pg.wait_for_selector('#rbshell .rpanel h3:text-is("New mission")')   # our own builder: Quick on the Rabblings side, Edit on Classic
    pg.locator('#rbshell .rpanel .row:has(span:text-is("Mission")) button:text-is("Patrol")').click()
    pg.locator('#rbshell .rpanel input').fill('Ours one');pg.locator('#rbshell .rpanel [data-id=b-fly]').click()
    pg.wait_for_function("window.rb&&rb.mission&&!rb.mission.file&&document.body.classList.contains('rbfly')",timeout=240000)
    g=pg.evaluate("""()=>{const id=JSON.parse(localStorage.getItem('rb3d.single.chosen')).id,k=JSON.parse(localStorage.getItem('rb3d.single.files.'+id)||'null');if(!k)return null;
      const r=RabRBSingle.read({dat:Uint8Array.from(k.dat),mis:Uint8Array.from(k.mis),dsc:Uint8Array.from(k.dsc)}),FT=RabRBSingle.playerFlight(r.mis);
      return {problems:r.problems,flights:r.mis.flights.length,plane:FT.planes[r.mis.player.position],flown:rb.fight.planes[0].planeId,type:r.dsc.kind,groups:new Set(rb.fight.planes.filter(e=>!e.still).map(e=>{let x=e;while(x.lead)x=x.lead;return x;})).size};}""")
    check(g and not g['problems'] and g['plane']==g['flown'] and g['type']==12 and g['flights']==g['groups'],'one of ours is kept in the game\'s own form when flown: '+str(g))
    pg.evaluate("rb.mission.finish()");pg.wait_for_function("rb.mission.over",timeout=20000)
    check(not errs,'no page errors'+(': '+'; '.join(errs[:3]) if errs else ''))
    b.close()
print(('rbsingle page: %d of %d checks FAILED'%(bad,n)) if bad else 'rbsingle page: all %d checks passed'%n)
sys.exit(1 if bad else 0)
