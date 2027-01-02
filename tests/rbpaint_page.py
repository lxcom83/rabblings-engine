"""Red Baron 3D's Paint Shop in a real browser, from the player's own files.
     python3 tests/rbpaint_page.py <the game's folder> [--shots DIR] [-v]
   A new pilot is refused; an ace gets his own column, the squadron's senior pilot both; a plane is painted part by part,
   kept under a name, set for him and for the squadron, and flown in. Pictures in DIR show the game's art: keep them private."""
import os,re,glob
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'rbrooms_page.py')).read()
exec(src[:src.index("def run(b,name,phone):")])
def go(b,name,phone):
    ctx=b.new_context(viewport={'width':780,'height':390} if phone else {'width':800,'height':600},has_touch=phone,is_mobile=phone,accept_downloads=True);pg=ctx.new_page();errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:400]));pg.on('console',lambda m:m.type=='error' and errs.append(m.text[:300]))
    pg.add_init_script("try{localStorage.setItem('rb3d.films','off');localStorage.setItem('rb3d.music','off');localStorage.setItem('rb3d.sound','off');}catch(e){}")
    pg.goto('http://127.0.0.1:%d/redbaron/index.html'%srv.server_port);pg.wait_for_timeout(600)
    pg.locator('#loadbox input[type=file]:not([webkitdirectory])').first.set_input_files(files);pg.wait_for_timeout(800);tap=lambda l:(l.tap() if phone else l.click())
    tap(pg.locator('#loadbox button:has-text("Open the hangar")'));pg.locator('#rbshell button.plate[data-id=campaign]:visible').first.wait_for(timeout=200000)
    pg.evaluate("""async()=>{const W=await rb.career.world(),K=RabRBCareer,C=RabRBCampaign;const r=rb.career.enlist({first:'John',surname:'Marsh',nation:'british',day:C.day(1917,5,5),squadron:148,rank:0,seed:5});K.roster(W,r.pilot);}""")
    shot=lambda w:SHOTS and (pg.wait_for_timeout(500),pg.screenshot(path='%s/%s-%s.png'%(SHOTS,name,w)))
    hit=lambda i:(tap(pg.locator('#rbshell .rhot[data-id="%s"]'%i).first),pg.wait_for_timeout(250))
    room=lambda:pg.evaluate("rb.shell.room");at=lambda k:pg.evaluate("document.querySelector('#rbshell .rlayer').dataset.%s||''"%k)
    shop=lambda:(pg.evaluate("rb.shell.rooms.open('squadron',{from:'campaign'})"),pg.wait_for_timeout(300),tap(pg.locator('#rbshell button.plate[data-id=paint]:visible').first),pg.wait_for_timeout(700))
    shop();check(room()=='squadron' and 'rank to modify' in (pg.locator('#rbshell .rpanel[data-id=message]').get_attribute('aria-label') or ''),name+': a new pilot has not the rank');shot('no')
    pg.evaluate("for(let i=0;i<6;i++)rb.career.pilot.victories.push({day:rb.career.pilot.day,plane:5})");pg.evaluate("rb.career.pilot.roster.pilots.forEach(x=>{x.rank=2})")
    shop();check(room()=='paintshop' and pg.locator('.rhot[data-id^="self-"]').count()>=1 and pg.locator('.rhot[data-id^="squad-"]').count()==0,name+': an ace has his own column');shot('ace')
    pg.evaluate("rb.career.pilot.rank=3");shop();k=pg.evaluate("document.querySelector('.rhot[data-id^=squad-]').dataset.id.slice(6)")
    check(pg.locator('.rhot[data-paint="None Available"]').count()>=2,name+': the senior pilot has both, and no paints yet');shot('senior')
    hit('paintplane');pg.wait_for_timeout(1200);check(room()=='paintplane' and at('part')=='Upper Wing Top',name+': Paint Plane opens on the upper wing\'s top');shot('plane')
    first=at('tex');base=at('scheme');hit('tex-down');check(at('tex')!=first and at('scheme')==base,name+': another picture is looked at, not yet worn');hit('apply');check(at('scheme').startswith(base+';1='),name+': Apply puts it on the plane');shot('applied')
    hit('part-down');hit('part-down');hit('part-down');hit('part-down');check(at('part')=='Fuselage',name+': the parts go round in the game\'s order');shot('fus')
    hit('undo');hit('zoom');hit('left');shot('turned');hit('zoom')
    with pg.expect_download() as d: hit('export');shot('export');hit('savetex')
    path='/tmp/rbpaint-%s.bmp'%name;d.value.save_as(path);b0=open(path,'rb').read();check(b0[:2]==b'BM' and d.value.suggested_filename=='fuselage.bmp',name+': Export gives a .bmp')
    with pg.expect_file_chooser() as fc: hit('import')
    fc.value.set_files({'name':'my paint!.bmp','mimeType':'image/bmp','buffer':b0});pg.wait_for_timeout(500);check(at('tex')=='my paint',name+': Import takes it back: '+at('tex'));hit('apply');check('0=@my paint' in at('scheme'),name+': and it is worn');
    with pg.expect_file_chooser() as fc: hit('import')
    fc.value.set_files({'name':'x.bmp','mimeType':'image/bmp','buffer':b'hello'});pg.wait_for_timeout(500);shot('bad');hit('yes')
    hit('save');pg.locator('#rbshell input[data-id=field]').fill('mine');shot('save');hit('savecfg');hit('load');check(pg.locator('.rhot[data-id="pick-0"]').get_attribute('title')=='mine',name+': Save keeps it, Load lists it');shot('load');hit('cancel')
    want=at('scheme');hit('tex-down');hit('tex-down');hit('apply');hit('exit');check(pg.locator('.rhot[data-id=no]').count()==1,name+': it asks before changes are lost');shot('ask');hit('yes');check(room()=='paintshop',name+': Exit goes back to the shop')
    for who in ('self','squad'): hit(who+'-'+k);who=='self' and shot('choose');hit('pick-1');hit('select')
    check(pg.locator('.rhot[data-paint="mine"]').count()==2,name+': both are set');shot('set')
    check(pg.evaluate("k=>[RabRBPaint.assigned(rb.career.pilot,+k,'self'),RabRBPaint.assigned(rb.career.pilot,+k,'squad')]",k)==[want,want],name+': and are what will be flown')
    pg.evaluate("rb.career.pilot.next.plane=%s"%k);pg.evaluate("rb.career.flyNext()")
    try: pg.wait_for_function("()=>rb.me&&rb.mission",timeout=150000)
    except Exception as e: check(False,name+': the mission starts '+str(e)[:80])
    pg.wait_for_timeout(1500);r=pg.evaluate("()=>{const o=[];rb.scene.traverse(m=>{const p=m.userData&&m.userData.rbPlane;if(p)o.push(p.scheme);});return o;}");print(pg.evaluate("()=>JSON.stringify([rb.car&&rb.car.next.squadron,rb.car&&rb.car.pilot.paint,rb.fight.planes.map(e=>[e.planeId,e.pilotKind,e.aceNo])])"));check(r.count(want)>=2,name+': flown in it, he and his squadron: %s'%r);pg.evaluate("rb.view='chase'");pg.wait_for_timeout(700);shot('flown')
    check(not errs,name+': no page errors: '+' | '.join(errs[:4]));ctx.close()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']);go(b,'desk',False)
    if '--phone' in sys.argv: go(b,'phone',True)
    b.close()
print('rbpaint: %d of %d passed'%(n-bad,n));sys.exit(1 if bad else 0)
