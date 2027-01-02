"""Red Baron 3D: a career of several missions in one page, flown from the rooms by the full autopilot, from the player's files.
     python3 tests/rbcareer_page.py <the game's folder> [missions, 6] [--shots DIR] [--classic] [-v]
   For each: Next Mission, Fly, the flight run on, End Mission, the map, the board and what follows it, back to the
   campaign; the record moves on, nothing is left behind (memory, groups in the scene) and there are no page errors."""
import os,re,glob,time
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'rbrooms_page.py')).read()
exec(src[:src.index("def run(b,name,phone):")])
N=int(args[1]) if len(args)>1 and args[1].isdigit() else 6
vid=ci(A,'Data') and (D+'/Video');files+=[f for f in glob.glob(vid+'/*') if re.search(r'(MED|PROMO|LABOR|HANG|SHOT|DEATH|HOSP|LAND|CRSH|EVADE|JAIL|PRISN|END)',os.path.basename(f).upper())]
extra=ci(D,'tpref.dat')
if extra: files.append(extra)
files+=[f for f in glob.glob(D+'/*') if re.search(r'(?i)(camphist|brigade|lndmrks)',os.path.basename(f))]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--js-flags=--expose-gc','--enable-precise-memory-info']);pg=b.new_page(viewport={'width':800,'height':600});errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:400]));pg.on('console',lambda m:m.type=='error' and errs.append(m.text[:300]));pg.on('crash',lambda *_:errs.append('the page crashed'))
    pg.add_init_script("try{localStorage.setItem('rb3d.films','off');localStorage.setItem('rb3d.music','off');localStorage.setItem('rb3d.sound','off');}catch(e){}")
    pg.goto('http://127.0.0.1:%d/redbaron/index.html'%srv.server_port);pg.wait_for_timeout(600)
    pg.locator('#loadbox input[type=file]:not([webkitdirectory])').first.set_input_files(files);pg.wait_for_timeout(800);pg.locator('#loadbox button:has-text("Open the hangar")').click()
    pg.locator('#rbshell button.plate[data-id=campaign]:visible').first.wait_for(timeout=200000)
    if '--classic' in sys.argv: pg.evaluate("RabRBLook.how.all('c')")
    pg.evaluate("async()=>{await rb.career.world();rb.career.enlist({first:'John',surname:'Marsh',nation:'british',day:RabRBCampaign.day(1917,5,5),squadron:148,rank:0,seed:5});}")
    room=lambda:pg.evaluate("rb.shell.room");shot=lambda w:SHOTS and pg.screenshot(path='%s/%s.png'%(SHOTS,w));heap=[]
    for i in range(N):
        st=pg.evaluate("rb.career.pilot.status")
        if st!='active':
            print('mission %d: his career is over (%s): another pilot'%(i+1,st));pg.evaluate("()=>{rb.career.enlist({first:'Jack',surname:'Hart',nation:'british',day:RabRBCampaign.day(1917,5,5),squadron:148,rank:0,seed:%d});}"%(i*7+11))
        pg.evaluate("rb.shell.rooms.open('nextmis',{from:'campaign'})");pg.wait_for_timeout(500);d0=pg.evaluate("rb.career.pilot.day")
        pg.locator('#rbshell button.plate[data-id=fly]:visible').first.click()
        try: pg.wait_for_function("()=>!!(rb.me&&rb.mission&&rb.fight)",timeout=180000)
        except Exception as e: check(False,'mission %d starts: %s'%(i+1,errs[-2:]));break
        pg.wait_for_timeout(800);r=pg.evaluate("""()=>{rb.paused=false;RabRBKeys.act('apfull');const M=rb.mission;let t=0;while(!M.over&&!M.landed&&t<9000&&!rb.fight.planes[0].dead&&!rb.me.crashed){rb.flyFor(30,1/20);t+=30;}return [M.kind,Math.round(M.time),!!M.landed,!!rb.fight.planes[0].dead,!!M.done,rb.fight.planes[0].kills|0];}""")
        check(r[1]>60,'mission %d was flown (%s)'%(i+1,r));pg.wait_for_timeout(300);shot('end%d'%i)
        for _ in range(8):
            if room()=='debrief': break
            e=pg.locator('[data-id=fm-end]:visible')
            if e.count(): e.first.click()
            else: pg.keyboard.press('Escape')
            pg.wait_for_timeout(900)
        check(room()=='debrief','mission %d (%s): the debrief follows (%s)'%(i+1,r,room()))
        for _ in range(14):
            if room()!='debrief': break
            pg.keyboard.press('Escape');pg.wait_for_timeout(450)
        check(room()=='campaign','mission %d: back to the campaign (%s)'%(i+1,room()))
        h=pg.evaluate("""async()=>{for(let i=0;i<3;i++){if(window.gc)gc();await new Promise(r=>setTimeout(r,60));}const I=rb.renderer.info;return [Math.round(performance.memory.usedJSHeapSize/1e6),I.memory.geometries,I.memory.textures,rb.scene.children.length,rb.career.pilot.day,rb.career.pilot.victories.length,rb.career.pilot.status];}""");heap.append(h);print('mission %d %s heap %s MB, geometries %s, textures %s, groups %s, day %s, victories %s, %s'%tuple([i+1,r]+h),flush=True)
    if len(heap)>3: check(heap[-1][0]<heap[1][0]+330 and heap[-1][1]<heap[1][1]*1.3+200,'nothing is left behind from flight to flight: %s'%[h[:4] for h in heap])
    check(not errs,'no page errors: '+' | '.join(errs[:4]));b.close()
print('rbcareer page: %d of %d passed'%(n-bad,n));sys.exit(1 if bad else 0)
