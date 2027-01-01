"""Red Baron 3D in a real browser: how each kind of flight begins, as the original: a career's mission, one of the game's own
   with a take-off first and one made in the builder stand on their aerodrome, engine off, and take off; one that the file
   sets in the air and Fly Now begin in the air.
     python3 tests/rbstart_page.py <the game's folder (the one holding Data and Single)> [--shots DIR] [-v]
   Needs playwright with chromium. Pictures show the game's art: keep them private."""
import functools,http.server,threading,sys,glob,os,json
from playwright.sync_api import sync_playwright
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
SHOTS=sys.argv[sys.argv.index('--shots')+1] if '--shots' in sys.argv else None
A=[a for a in sys.argv[1:] if not a.startswith('-') and a!=SHOTS][0].rstrip('/');D=A+'/Data'
if SHOTS: os.makedirs(SHOTS,exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
files=[D+'/'+n for n in ['rb.vol','3dpatch/3dpatch.vol','Acspecs.dat','FMPARAMS.DAT','FMPARAM3.DAT','ACSPECS3.DAT','rbshell.vol','OBJDAT.DAT','squadron.dat','Pilots.dat','cockpit.dat','FORMATNS.DAT']]+glob.glob(D+'/BARON?.TED')+glob.glob(D+'/PANEL*.DAT')+[f for f in glob.glob(A+'/Single/*') if f.lower().endswith(('.dsc','.dat','.mis'))]
files=[f for f in files if os.path.exists(f)]
n=bad=0
def check(ok,what):
    global n,bad;n+=1
    if not ok: bad+=1;print('FAIL  '+what)
    elif '-v' in sys.argv: print('ok    '+what)
STATE="""()=>{const m=rb.me,M=rb.mission;return {field:!!(M&&M.onField),ground:m.onGround,above:+(m.pos.y-rb.land.heightAt(m.pos.x,m.pos.z)).toFixed(1),speed:+m.speed.toFixed(1),thr:m.throttle,file:!!(M&&M.file),kind:M&&M.kind,near:M&&M.landAt?Math.round(Math.hypot(m.pos.x-M.landAt[0],m.pos.z-M.landAt[1])):null,air:rb.fight.planes.length}}"""
# a take-off as a pilot makes it: full throttle, a little back stick once it is fast enough, wings level
GO="""()=>{const r=(rb.stepFor)(90,(m,t)=>{const r=new THREE.Vector3(1,0,0).applyQuaternion(m.quat);return {pitch:m.onGround?(m.speed>m.vstall*1.15?.35:0):Math.max(-.3,Math.min(.3,(3-m.vel.y)*.08)),roll:m.onGround?0:Math.max(-1,Math.min(1,-r.y*-2)),yaw:0,throttle:1};});return Object.assign({},r,{above:+r.above.toFixed(0)});}"""
def fly(pg,js,name,field):
    pg.evaluate("rb.back&&document.body.classList.contains('rbfly')&&rb.back()");pg.wait_for_timeout(500);pg.evaluate("window.__m=rb.me");pg.evaluate(js)
    pg.wait_for_function("rb.me&&rb.me!==window.__m&&document.body.classList.contains('rbfly')",timeout=240000);s=pg.evaluate(STATE)
    if SHOTS: pg.wait_for_timeout(2500);pg.screenshot(path='%s/%s.png'%(SHOTS,name))
    if field: check(s['field'] and s['ground'] and s['speed']<1 and s['thr']==0,name+': on its aerodrome, engine off '+str(s))
    else: check(not s['field'] and s['above']>50 and s['speed']>15,name+': in the air '+str(s))
    print(name,s);return s
# each plane on the place of its seat (aerolane.dat), facing as the field does, clear of its buildings; and who rolls when
PARK="""()=>{const M=rb.mission,r=M.flights.find(f=>f.mine),me=rb.me,lanes=RabRBMission.cached.lanes,ps=r.planes.map(e=>({i:e.p===me?-1:e.seat|0,x:e.p.pos.x,z:e.p.pos.z,h:(v=>Math.atan2(-v.x,-v.z))(new THREE.Vector3(0,0,-1).applyQuaternion(e.p.quat))}));
  let gap=1e9;for(let a=0;a<ps.length;a++)for(let b=0;b<a;b++)gap=Math.min(gap,Math.hypot(ps[a].x-ps[b].x,ps[a].z-ps[b].z));
  return {n:ps.length,lanes:!!lanes,spread:Math.max(...ps.map(p=>Math.abs(Math.sin(p.h-ps[0].h)))),gap:+gap.toFixed(1),ps:ps.map(p=>[p.i,+p.x.toFixed(0),+p.z.toFixed(0),+(p.h*180/Math.PI).toFixed(0)])};}"""
ROLL="""()=>{const M=rb.mission,r=M.flights.find(f=>f.mine),me=rb.me;let told=null,T=0;const was=M.onCleared;M.onCleared=()=>{told=+T.toFixed(1);if(was)was();};const seen=new Map();for(const b of document.querySelectorAll('button'))if(/^Fly$/.test(b.textContent)&&b.offsetParent)b.click();let lastSaid='';
      while(T<75&&!me.crashed){if(told!=null){if(T-told<.1){const q=document.getElementById('thr');q.value=100;q.dispatchEvent(new Event('input'));if(!RabRBKeys.state.engine)RabRBKeys.act('engine');RabRBKeys.act('apnav');}}
        rb.flyFor(1/30);T+=1/30;r.planes.forEach(e=>{if(!seen.has(e)&&e.p.speed>2)seen.set(e,+T.toFixed(1));});}
      RabRBKeys.act('apoff');return {told,seat:M.file.mis.player.position,order:(r.onLine||r.planes).map(e=>[e.p===me?'you':e.seat|0,seen.get(e)==null?null:seen.get(e),Math.round(e.p.pos.y-rb.land.heightAt(e.p.pos.x,e.p.pos.z)),!!e.dead]),away:!!r.away,crashed:me.crashed};}"""
with sync_playwright() as P:
    b=P.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_context(viewport={'width':900,'height':560}).new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:300]));pg.on('console',lambda m:m.type in('error','warning') and 'GL Driver' not in m.text and errs.append(m.text[:300]))
    pg.goto('http://127.0.0.1:%d/redbaron/index.html?shell=0&look=r'%srv.server_port);pg.wait_for_timeout(600)
    pg.locator('#loadbox input[type=file]:not([webkitdirectory])').first.set_input_files(files);pg.wait_for_timeout(800)
    pg.locator('#loadbox button:has-text("Open the hangar")').click();pg.wait_for_function('window.rb&&rb.model',timeout=120000);pg.wait_for_timeout(1000)
    # a career, for a pilot of each side: enlist, then Fly
    for i in range(2):
        pg.evaluate("rb.back&&document.body.classList.contains('rbfly')&&rb.back()");pg.wait_for_timeout(800)
        pg.evaluate("document.getElementById('career').click()");pg.wait_for_timeout(2500)
        click=lambda t:pg.evaluate("t=>{const b=[...document.querySelectorAll('#rbcareer button')].find(b=>b.textContent===t);if(b)b.click();return !!b}",t)
        pg.wait_for_function("[...document.querySelectorAll('#rbcareer button')].some(b=>b.textContent==='New pilot'||b.textContent==='Pilots')",timeout=60000)
        if not click('New pilot'): click('Pilots');pg.wait_for_function("[...document.querySelectorAll('#rbcareer button')].some(b=>b.textContent==='New pilot')",timeout=60000);click('New pilot')
        pg.wait_for_function("(q=>q&&q.type!=='file')(document.querySelector('#rbcareer input'))",timeout=60000);pg.evaluate("i=>{const q=document.querySelectorAll('#rbcareer input');q[0].value='Kurt';q[1].value='Probe'+i;const s=document.querySelector('#rbcareer select');if(s&&i){s.selectedIndex=Math.min(1,s.options.length-1);s.dispatchEvent(new Event('change'));}}",i)
        click('Enlist');pg.wait_for_timeout(1500)
        fly(pg,"(()=>{[...document.querySelectorAll('#rbcareer button')].find(b=>b.textContent==='Fly').click()})()",'career %d'%(i+1),True)
        r=pg.evaluate(GO);check(not r['crashed'] and not r['onGround'] and r['above']>60,'career %d: it takes off '%(i+1)+str(r));print(r)
    fly(pg,"rb.single({file:'TUTOR1'})",'TUTOR1',True);r=pg.evaluate(GO);check(not r['crashed'] and not r['onGround'],'TUTOR1: it takes off '+str(r))
    fly(pg,"rb.single({file:'MISSION1'})",'MISSION1',False)
    fly(pg,"rb.single({kind:'dog',flynow:true,plane:10,foes:1,minutes:5})",'Fly Now',False)
    # the builder's: a squadron, an aerodrome of its side, a target over the lines; each kind of mission, one plane and three
    q=pg.evaluate("""()=>{const d=RabRBMission.cached,C=RabRBCampaign,day=C.day(1917,6,10),out=[];for(const map of [0,1,2,3]){const L=RabRB.landmarks(rb.files.get('lndmrks'+map+'.dat')),home=L.filter(l=>l.kindNo===0);
      for(const s of d.squadrons){const b=C.baseOn(s,day),h=home.find(l=>l.id===b);if(!h||s.role!=='fighter'||s.side!==h.side)continue;const pl=C.planesOn(s,day).filter(k=>rb.has(k));if(!pl.length)continue;
        const t=L.filter(l=>l.side!==s.side&&[2,3,4,5].includes(l.kindNo)).sort((a,c)=>Math.hypot(a.lat-h.lat,a.lon-h.lon)-Math.hypot(c.lat-h.lat,c.lon-h.lon))[1];if(!t)continue;
        out.push({map,squadron:s.id,plane:pl[0],day,home:[h.lat,h.lon],hn:h.name,target:[t.lat,t.lon],tn:t.name,village:(v=>v&&{at:[v.lat,v.lon],n:v.name})(L.filter(l=>l.kindNo===8).sort((a,c)=>Math.hypot(a.lat-h.lat,a.lon-h.lon)-Math.hypot(c.lat-h.lat,c.lon-h.lon))[1]),other:(v=>v&&{at:[v.lat,v.lon],n:v.name})(home.find(l=>l!==h&&l.side===h.side))});break;}}return out}""")
    check(len(q)>0,'a squadron to build for')
    for i,(ty,kind,cnt) in enumerate([(2,'ground',3),(6,'balloon',2),(4,'intercept',2),(7,'escort',2),(1,'patrol',1),(13,'dog',1),(11,'patrol',4)]):
        c=q[i%len(q)];m=dict(own=True,id='t%d'%i,name='T%d'%i,text='x',kind=kind,type=ty,plane=c['plane'],foes=2,wingmen=cnt-1,skill='veteran',map=c['map'],target=3,squadron=c['squadron'],day=c['day'],hour='07:20',planner=dict(start=c['hn'],target=c['tn'],startAt=c['home'],targetAt=c['target'],count=cnt))
        if i==6: m['planner']=dict(start=c['hn'],target=c['tn'])   # one kept before the places were written down
        if i==4: v=c['village'];m['planner'].update(target=v['n'],targetAt=v['at'])   # a village for a target
        if i==0: v=c['other'];m['planner'].update(start=v['n'],startAt=v['at'])   # not the squadron's own aerodrome
        s=fly(pg,'rb.single(%s)'%json.dumps(m),'builder %s %d'%(kind,cnt),True)
        f=pg.evaluate("i=>{const F=rb.mission.file,FT=RabRBSingle.playerFlight(F.mis),k=JSON.parse(localStorage.getItem('rb3d.single.files.'+i)||'null'),r=k&&RabRBSingle.read({dat:Uint8Array.from(k.dat),mis:Uint8Array.from(k.mis),dsc:Uint8Array.from(k.dsc)});return {first:FT.waypoints[0].action,last:FT.waypoints[FT.waypoints.length-1].action,n:FT.waypoints.length,count:FT.count,type:FT.type,hour:FT.start/36e5,foes:rb.mission.pending.length,kept:r?r.problems:'none'}}",'t%d'%i)
        check(pg.evaluate('rb.mission.base')==m['planner']['start'],'builder %s: the brief names the START aerodrome'%kind)
        check(f['first']==11 and (f['last']==12 or ty==7) and f['count']==cnt and f['type']==ty and abs(f['hour']-22/3)<.001 and f['kept']==[],'builder %s: take-off, route, landing, its size and hour, kept in the game\'s form '%kind+str(f));print('  ',f)
        if cnt>1:
            k=pg.evaluate(PARK);check(k['lanes'] and k['n']==cnt and k['spread']<.01 and k['gap']>25,'builder %s: each plane on its own place, all facing as the field does '%kind+str(k));print('  ',k)
    k=pg.evaluate(ROLL);t=[x[1] for x in k['order']];print('roll',k)
    check(k['told'] is not None and not k['crashed'] and not any(x[3] for x in k['order']) and all(x is not None for x in t) and all(1.5<b-a<12 for a,b in zip(t,t[1:])) and 1.5<k['told']<3 and k['away'],'the flight rolls one at a time, in its order '+str(k))
    # a career's orders: for many squadrons and days, never without a take-off
    g=pg.evaluate("""async()=>{const d=RabRBMission.cached,C=RabRBCampaign,p=rb.career.pilot;let n=0,none=[],wrong=0;for(const s of d.squadrons){if(s.role!=='fighter')continue;for(let day=C.day(1916,3,1);day<C.day(1918,11,1);day+=150){let map=-1;const b=C.baseOn(s,day);if(b==null)continue;for(const k of [0,1,2,3]){const L=RabRB.landmarks(rb.files.get('lndmrks'+k+'.dat'));if(L.some(l=>l.id===b&&l.kindNo===0)){map=k;break;}}if(map<0)continue;const pl=C.planesOn(s,day).filter(k=>rb.has(k));if(!pl.length)continue;if(n>=60)break;n++;
      const q=Object.assign(Object.create(Object.getPrototypeOf(p)),p,{squadron:s.id,side:s.side});const r=await RabRBCareerPlan({day,map,plane:pl[0],squadron:s.id},q);if(!r)none.push([s.id,day,map]);else{const f=r.flights.find(x=>x.id===r.player.flight);if(f.waypoints[0].action!==11)wrong++;}}}return {n,none:none.length,wrong,eg:none.slice(0,4)}}""")
    print('career orders',g);check(g['n']>20 and g['wrong']==0 and g['none']==0,'every career order begins with a take-off '+str(g))
    check(not errs,'no page errors '+'; '.join(errs[:3]));b.close()
print(('rbstart page: %d of %d checks FAILED'%(bad,n)) if bad else 'rbstart page: all %d checks passed'%n);sys.exit(1 if bad else 0)
