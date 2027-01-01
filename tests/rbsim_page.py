"""Red Baron 3D in a real browser: a mission's hour, weather and season, and flights on their fields (redbaron/rbsim.js,
   flight/daylight.js, flight/airfield.js). MISSIONE (02:24) must be dark, a day mission light, MISSION8 (31 December)
   over winter ground, the player of MISSION5 on his aerodrome with his flight, cloudy weather laying the game's own cloud
   sheets, and a flight landing.
     python3 tests/rbsim_page.py <the game's folder> [--shots DIR] [-v]
   With --shots, pictures go to DIR (keep them private: they show the game's art)."""
import functools,http.server,threading,sys,glob,os,json,io
from PIL import Image,ImageStat
from playwright.sync_api import sync_playwright
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
args=[a for a in sys.argv[1:] if not a.startswith('-')];SHOTS=None
if '--shots' in sys.argv: SHOTS=sys.argv[sys.argv.index('--shots')+1];args=[a for a in args if a!=SHOTS];os.makedirs(SHOTS,exist_ok=True)
if not args: print('give the game\'s folder');sys.exit(2)
A=args[0].rstrip('/');D=A+'/Data'
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',int(os.environ.get('PORT','0'))),functools.partial(Q,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
def ci(folder,name):
    for f in glob.glob(folder+'/*'):
        if os.path.basename(f).lower()==name.lower(): return f
    return None
files=[D+'/rb.vol',D+'/3dpatch/3dpatch.vol',D+'/3dpatch/3dfall.vol',D+'/3dpatch/3dwinter.vol',D+'/Acspecs.dat',D+'/FMPARAMS.DAT',D+'/FMPARAM3.DAT',D+'/ACSPECS3.DAT',D+'/rbshell.vol',D+'/OBJDAT.DAT',D+'/squadron.dat',D+'/Pilots.dat',D+'/FORMATNS.DAT']+[D+'/BARON%d.TED'%i for i in range(5)]
files=[f for f in files if os.path.exists(f)]+[f for f in [ci(D+'/Video',n) for n in ['RMMAIN.FLC','RMSINGLE.FLC']] if f]+sorted(f for f in glob.glob(A+'/Single/*') if f.lower().endswith(('.dsc','.dat','.mis')))
n=0;bad=0
def check(ok,what):
    global n,bad;n+=1
    if not ok: bad+=1;print('FAIL  '+what)
    elif '-v' in sys.argv: print('ok    '+what)

with sync_playwright() as P:
    b=P.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    ctx=b.new_context(viewport={'width':1000,'height':680});pg=ctx.new_page();errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:300]));pg.on('console',lambda m:m.type=='error' and errs.append(m.text[:300]))
    pg.add_init_script("try{localStorage.setItem('rb3d.films','off');localStorage.setItem('rb3d.music','off');localStorage.setItem('rb3d.sound','off');}catch(e){}")
    pg.goto('http://127.0.0.1:%d/redbaron/index.html?look=c'%srv.server_port);pg.wait_for_timeout(600)
    pg.locator('#loadbox input[type=file]:not([webkitdirectory])').first.set_input_files(files);pg.wait_for_timeout(800)
    pg.locator('#loadbox button:has-text("Open the hangar")').click()
    pg.locator('#rbshell button.plate[data-id=single]:visible').first.wait_for(state='visible',timeout=180000)
    def fly(name,look='c',weather=0,secs=0):
        pg.evaluate("([w,l])=>{localStorage.setItem('rb3d.flynow',JSON.stringify({weather:w}));RabRBLook.how.all(l);}",[weather,look])
        pg.evaluate("n=>{rb.shell&&rb.shell.leaveFor&&rb.shell.leaveFor('menu');return rb.single({file:n});}",name)
        pg.wait_for_function("window.rb&&rb.mission&&rb.mission.file&&document.body.classList.contains('rbfly')",timeout=240000)
        pg.evaluate("()=>{rb.paused=true;document.body.classList.add('bare');}")
        if secs: pg.evaluate("s=>{const f=rb.fight,m=rb.mission;for(let t=0;t<s;t+=1/30){f.step(1/30,false,{pitch:0,roll:0,yaw:0,throttle:0});m.step(1/30);}}",secs)
        pg.wait_for_timeout(1500)
    def lum():
        pg.evaluate("()=>{for(const id of ['hud','flybar'])document.getElementById(id)&&(document.getElementById(id).style.visibility='hidden');document.querySelectorAll('.rbbrief,.mbrief,#brief,[id$=brief]').forEach(e=>e.style.visibility='hidden');}")
        v=ImageStat.Stat(Image.open(io.BytesIO(pg.locator('#view').screenshot())).convert('L')).mean[0]
        pg.evaluate("()=>{for(const id of ['hud','flybar'])document.getElementById(id)&&(document.getElementById(id).style.visibility='');document.querySelectorAll('.rbbrief,.mbrief,#brief,[id$=brief]').forEach(e=>e.style.visibility='');}")
        return v
    def shot(n):
        if SHOTS: pg.screenshot(path='%s/%s.png'%(SHOTS,n))
    # night
    for look in ['c','r']:
        fly('MISSIONE',look);L=lum();c=pg.evaluate("rb.mission.conditions")
        check(c and c['season']=='summer' and abs(c['hour']-2.4)<.1,'MISSIONE: flown at its own hour (%.2f) in summer'%(c['hour'] if c else -1))
        check(L<45,'MISSIONE is dark (%s): mean brightness %.0f'%('Classic' if look=='c' else 'Rabblings',L));shot('night-'+look)
        pg.evaluate("rb.view='cockpit'");pg.wait_for_timeout(800);shot('night-pit-'+look);pg.evaluate("rb.view='chase'")
    # a day mission, light; on the field
    fly('MISSION5','c');L=lum();check(L>80,'MISSION5 (09:00) is daylight: mean brightness %.0f'%L)
    r=pg.evaluate("()=>{const M=rb.mission,me=rb.fight.planes[0];return {onField:!!M.onField,ground:me.p.onGround,speed:me.p.speed,thr:me.p.throttle,mates:rb.fight.planes.filter(e=>e.flightNo!=null&&M.flights.find(x=>x.mine).planes.includes(e)).map(e=>[e.p.onGround,e.phase&&e.phase.kind])}}")
    check(r['onField'] and r['ground'] and r['speed']==0 and all(g and k=='takeoff' for g,k in r['mates']) and len(r['mates'])==5,'MISSION5: the player and his five wingmen on their aerodrome, waiting to take off (%s)'%r['mates'])
    shot('takeoff-field-c');fly('MISSION5','r');shot('takeoff-field-r')
    # the wingmen rolling after him: the player let go with the throttle open
    pg.evaluate("()=>{const f=rb.fight,m=rb.mission,me=f.planes[0],AF=RabFlyAirfield;AF.takeoff(me,{heading:AF.axes(me.p).yaw});for(let t=0;t<40;t+=1/30){const x=AF.think(me,1/30,rb.world.t.heightAt);if(x)me.p.step(1/30,x.inp,rb.world.t.heightAt);else me.p.step(1/30,{pitch:0,roll:0,yaw:0,throttle:.8},rb.world.t.heightAt);f.step(1/30,false,{});m.step(1/30);}}")
    pg.wait_for_timeout(1200);up=pg.evaluate("rb.fight.planes.filter(e=>e.flightNo!=null&&(e.phase&&e.phase.stage==='roll'||e.phase&&e.phase.stage==='climb'||e.tookOff)).length")
    check(up>=3,'MISSION5: his wingmen roll and lift off after him (%d)'%up);shot('takeoff-roll-r')
    # each mission starts as its own file says: a Start setting kept from before is ignored, and MISSION1's first waypoint is no take-off
    pg.evaluate("RabOptions.store('redbaron3d').set('start','air')");fly('MISSION5','r')
    check(pg.evaluate("!!rb.mission.onField&&rb.fight.planes[0].p.onGround"),'an old Start setting is ignored: MISSION5 begins on its field')
    fly('MISSION1','r');a=pg.evaluate("()=>{const me=rb.fight.planes[0];return {g:me.p.onGround,h:me.p.pos.y-rb.world.t.heightAt(me.p.pos.x,me.p.pos.z),f:!!rb.mission.onField}}")
    check(not a['g'] and a['h']>50 and not a['f'],'MISSION1: no take-off in its file, so it begins in the air (%.0f m)'%a['h'])
    # winter
    fly('MISSION8','c');c=pg.evaluate("rb.mission.conditions");g=pg.evaluate("rb.world.gkey")
    check(c['season']=='winter' and ':w:' in g,'MISSION8 (31 December 1917): winter, its ground from the game\'s winter archive (%s)'%g);shot('winter-c')
    fly('MISSION8','r');g=pg.evaluate("rb.world.gkey");check(g.endswith(':w:winter'),'MISSION8, Rabblings: our own winter ground (%s)'%g);shot('winter-r')
    # cloud
    fly('MISSION5','c',3);k=pg.evaluate("()=>{const L=RabRBLook.lands.find(x=>x.day);return L?L.day.clouds.children.length:0}")
    check(k>=20,'cloudy weather (the Fly Now setting): the game\'s cloud sheets over the map (%d)'%k)
    pg.evaluate("()=>{const me=rb.fight.planes[0];me.p.pos.y+=1900;me.p.onGround=false;}");pg.wait_for_timeout(1200);shot('cloud-c')
    fly('MISSION5','r',3);pg.evaluate("()=>{const me=rb.fight.planes[0];me.p.pos.y+=1900;me.p.onGround=false;}");pg.wait_for_timeout(1500);shot('cloud-r')
    # a landing: MISSIONE's German flight, after its loiter
    fly('MISSIONE','r',0)
    st=pg.evaluate("""()=>{const f=rb.fight,m=rb.mission;let L=null;for(let t=0;t<900;t+=1/30){f.step(1/30,false,{});m.step(1/30);L=m.flights.find(r=>!r.mine&&r.landing);if(L&&L.planes[0].phase&&L.planes[0].phase.stage==='flare')break;}
       if(!L)return null;const e=L.planes[0],me=f.planes[0];me.p.pos.copy(e.p.pos).add(new THREE.Vector3(0,0,60).applyQuaternion(e.p.quat));me.p.pos.x+=25;me.p.quat.copy(e.p.quat);return e.phase?e.phase.stage:'done';}""")
    check(st is not None,'MISSIONE: the German flight comes home to land (%s)'%st);pg.wait_for_timeout(1200);shot('landing-night-r')
    # a landing by day: MISSIONA's first flight, once up, sent home to its field
    fly('MISSIONA','r',0)
    st=pg.evaluate("""()=>{const f=rb.fight,m=rb.mission,AF=RabFlyAirfield,hAt=rb.world.t.heightAt;let r=null;for(let t=0;t<200;t+=1/30){f.step(1/30,false,{});m.step(1/30);r=m.flights.find(x=>!x.mine&&x.planes[0]&&x.planes[0].tookOff);if(r)break;}
       if(!r)return 'none up';const e=r.planes[0],fl=[e.p.pos.x,e.p.pos.z];for(let t=0;t<40;t+=1/30){f.step(1/30,false,{});m.step(1/30);}
       let stage='';AF.land(e,{x:r.fieldAt?r.fieldAt[0]:fl[0],z:r.fieldAt?r.fieldAt[1]:fl[1],heightAt:hAt,gate:1500,done:x=>AF.leave(f,x)});
       for(let t=0;t<400;t+=1/30){f.step(1/30,false,{});m.step(1/30);stage=e.phase?e.phase.stage:'stopped';if(stage==='flare'||stage==='roll')break;}
       const me=f.planes[0];me.p.pos.copy(e.p.pos).add(new THREE.Vector3(18,6,70).applyQuaternion(e.p.quat));me.p.quat.copy(e.p.quat);return stage;}""")
    check(st in ('flare','roll'),'MISSIONA: a flight sent home lands on its field (%s)'%st);pg.wait_for_timeout(1500);shot('landing-day-r')
    pg.evaluate("RabRBLook.how.all('c')");pg.wait_for_timeout(1200);shot('landing-day-c')
    check(not errs,'no page errors: '+'; '.join(errs[:3]))
    b.close()
print('rbsim page: '+('all %d checks passed'%n if not bad else '%d of %d checks FAILED'%(bad,n)));sys.exit(1 if bad else 0)
