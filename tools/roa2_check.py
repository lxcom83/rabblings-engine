"""Local check: opens YOUR OWN Realms of Arkania 2 folder in the RoA2 lab and screenshots maps.

    python3 tools/roa2_check.py <game folder> <three.min.js r128> [out dir] [maps, e.g. KVIRASIM FINAL1]

Needs your own game files, so it is not one of the tests. Three.js normally comes from cdnjs; this serves a local copy.
Set CHROME to a browser to use instead of Playwright's own. With no maps named, it opens every map.
"""
import functools, http.server, os, threading, sys
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); GAME=sys.argv[1]; THREE=sys.argv[2]; OUT=sys.argv[3] if len(sys.argv)>3 else '.'
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=ROOT))
srv.RequestHandlerClass.log_message=lambda *a:None
threading.Thread(target=srv.serve_forever,daemon=True).start()
url='http://127.0.0.1:%d/roa2/roa2lab.html'%srv.server_port
def find(folder,name):
    for d,_,fs in os.walk(folder):
        for f in fs:
            if f.lower()==name.lower(): return os.path.join(d,f)
def walk(pg):   # click through road events on the way (a village...): take each one's last choice (walk on)
    for _ in range(20):
        if not pg.evaluate('labEvents.view()'): return
        pg.evaluate("(b=>b&&b.click())([...document.querySelectorAll('#pbody .evo, #evok')].pop())"); pg.wait_for_timeout(200)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROME') or None,args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':960,'height':600}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
    pg.route('https://cdnjs.cloudflare.com/**',lambda r:r.fulfill(path=THREE,content_type='application/javascript'))
    pg.goto(url)
    pg.set_input_files('#files2',[f for f in (find(GAME,n) for n in ('STAR.EXE','STAR.DAT','RAW.DAT','CHARS1.DAT')) if f])
    pg.wait_for_function("document.getElementById('maps').options.length>0",timeout=60000)
    names=pg.evaluate('lab.levels()'); print('maps:',len(names))
    want=sys.argv[4:] or names
    pg.evaluate("document.getElementById('panel').style.display='none'"); pg.evaluate('lab.pause(true)')
    for w in want:
        i=next((k for k,n in enumerate(names) if n.upper().startswith(w.upper())),None)
        if i is None: print('no map',w); continue
        pg.evaluate('lab.load(%d)'%i); st=pg.evaluate('lab.state()')
        for k,turn in enumerate((0,1.5708,3.1416,4.7124)):
            pg.evaluate('lab.look(%f,%f,%f,-0.1)'%(st['x'],st['z'],st['yaw']+turn))
            pg.screenshot(path=os.path.join(OUT,'%s-%d.png'%(names[i].replace(' ','_').replace('(','').replace(')',''),k)))
        print(names[i],'hud:',pg.inner_text('#hud'),'| report:',pg.inner_text('#report').replace('\n',' ').replace('\t',' '))
    heroes=pg.evaluate('lab.heroes()'); print('heroes:',len(heroes),', '.join(heroes))
    if heroes:
        pg.evaluate("document.getElementById('partybtn').click()")
        for i in (0,min(4,len(heroes)-1)):
            pg.evaluate('lab.showHero(%d)'%i); pg.screenshot(path=os.path.join(OUT,'hero-%s.png'%heroes[i]))
        print('monsters:',pg.evaluate('lab.monsters()'))
        print('200 fights:',pg.evaluate('JSON.stringify(lab.fightMany())'))
        print('Gorm in a fight:',pg.evaluate("(lab.showHero(0),document.getElementById('sheetbody').innerText.split('In a fight')[1]||'').slice(0,160)").replace('\n',' '))
        pg.evaluate("document.getElementById('sheet').hidden=false"); pg.evaluate("document.querySelector('#sheetbody [data-off]')&&document.querySelector('#sheetbody [data-off]').click()")
        pg.evaluate("document.querySelector('#sheetbody h2:nth-of-type(6)')&&document.querySelector('#sheetbody h2:nth-of-type(6)').scrollIntoView()"); pg.screenshot(path=os.path.join(OUT,'gear.png'))
        print('  after taking something off:',pg.evaluate("document.getElementById('sheetbody').innerText.split('Wearing')[1].slice(0,200)").replace('\n',' '))
        pg.evaluate("document.querySelector('#sheetbody [data-wear]')&&document.querySelector('#sheetbody [data-wear]').click()")
        pg.evaluate('lab.setRules("faster")'); print('200 fights, faster rules:',pg.evaluate('JSON.stringify(lab.fightMany())')); pg.evaluate('lab.setRules("original")')
        print('one fight:',pg.evaluate('(f=>f.winner+" in "+f.rounds+" rounds")(lab.fightOnce(5))'))
        pg.evaluate("document.getElementById('fightout').scrollIntoView()"); pg.screenshot(path=os.path.join(OUT,'fight.png'))
        print('battles:',pg.evaluate('lab.battles()'))
        for i in (1,0,5):
            st=pg.evaluate('lab.startBattle(%d)'%i); print('battle',i,st)
            pg.screenshot(path=os.path.join(OUT,'battle-%d.png'%i))
        pg.evaluate('lab.battleTurn(true)'); pg.evaluate('lab.battleTurn(true)'); pg.screenshot(path=os.path.join(OUT,'battle-turns.png'))
        print('battle after 2 turns:',pg.evaluate('JSON.stringify(lab.battleState())'))
        names2=pg.evaluate('lab.levels()')
        for town in ('KVIRASIM','GASHOK','LOWANGEN','TIEFHUS','TJOLMAR'):
            if town in names2:
                pg.evaluate('lab.load(%d)'%names2.index(town)); pg.wait_for_timeout(800)
                pl=pg.evaluate('lab.places()'); print(town,'places linked:',len(pl),'guessed:',sum(1 for x in pl if x['guessed']))
                shops=[k for k,x in enumerate(pl) if x['kind']=='shop']
                talk=[k for k,x in enumerate(pl) if x['talks']]
                if talk:
                    pg.evaluate('lab.openPlace(%d)'%talk[0]); pg.evaluate('lab.placeClick(%r)'%'button[data-talk="0"]')
                    print('  talk:',pg.evaluate('lab.placeClick(%r)'%'button[data-topic]')[:160].replace('\n',' ')); pg.evaluate("document.getElementById('pclose').click()")
                temples=[k for k,x in enumerate(pl) if x['kind']=='temple']
                if temples:
                    pg.evaluate('lab.openPlace(%d)'%temples[0])
                    # pray with favour, so the prayer is heard and the text is filled in
                    pg.evaluate("lab.setFavourForCheck&&lab.setFavourForCheck()")
                    for _ in range(6):
                        out=pg.evaluate('lab.placeClick(%r)'%'button[data-pray]')
                        if 'not answered' not in out: break
                    print('  temple:',out[:160].replace('\n',' '))
                    pg.evaluate("document.getElementById('pclose').click()")
                if shops:
                    print('  shop:',pg.evaluate('lab.openPlace(%d)'%shops[0])[:120].replace('\n',' '))
                    # the shopkeeper: a market trader's talk (MARKETWM and the rest)
                    print('  shopkeeper:',pg.evaluate('lab.placeClick(%r)'%'button[data-talk="0"]')[:120].replace('\n',' '))
                    pg.evaluate("document.getElementById('pclose').click()")
        pg.evaluate('lab.startBattle(0,"ready")')
        print('Mirena casts Fulminictus:',pg.evaluate('lab.castSpell("Mirena",52,"Orc")'),pg.evaluate('lab.battleLog()')[-2:])
        pg.screenshot(path=os.path.join(OUT,'battle-spell.png'))
        pg.evaluate('lab.startBattle(5,"join")'); pg.evaluate('lab.battleTurn(true)')
        while not pg.evaluate('lab.battleState().over'): pg.evaluate('lab.battleTurn(true)')
        pg.screenshot(path=os.path.join(OUT,'battle-won.png')); print('people who join, battle 5:',pg.evaluate('JSON.stringify(lab.battleState())'),pg.inner_text('#bstatus')[:160])
        pg.evaluate("document.getElementById('bleave').click()")
        names3=pg.evaluate('lab.openTravel()'); print('travel places:',', '.join(names3))
        print('travel Lowangen to Gashok:',pg.evaluate('lab.travelTo(3,1)')); pg.wait_for_timeout(3000); walk(pg); pg.wait_for_timeout(1500); print('  ',pg.evaluate('lab.travelLog()')[:200])
        pg.screenshot(path=os.path.join(OUT,'travel.png'))
        pg.evaluate('ROA2CAMP.CAMP_RULES.road_fight_chance=1'); pg.evaluate('lab.openTravel()'); pg.evaluate('lab.travelTo(1,3)'); pg.wait_for_timeout(1500); walk(pg); pg.wait_for_timeout(1200)
        print('road fight:',pg.evaluate('lab.travelLog()')[-120:].replace('\n',' / ')); pg.evaluate("lab.travelClick('#tfight')"); pg.wait_for_timeout(400)
        pg.screenshot(path=os.path.join(OUT,'road-fight.png')); print('  result:',pg.evaluate('lab.autoBattle()')); pg.evaluate('lab.leaveBattle()')
        pg.evaluate('ROA2CAMP.CAMP_RULES.road_fight_chance=0'); pg.evaluate("lab.travelClick('#tagain')")
        pg.evaluate('lab.travelTo(1,3)'); pg.wait_for_timeout(1500); pg.screenshot(path=os.path.join(OUT,'camp.png'))
        roadSeen=[]
        for k in range(30):
            v=pg.evaluate('labEvents.view()')   # a road event on the way (a village...): walk on (its last choice)
            if v:
                roadSeen.append(v[:40].replace('\n',' ')); pg.evaluate("(b=>b&&b.click())([...document.querySelectorAll('#pbody .evo, #evok')].pop())"); pg.wait_for_timeout(200); continue
            sel=pg.evaluate("['#tfight','#tsleep','#tmarch','#tenter'].find(s=>document.querySelector(s))")
            if not sel or sel=='#tenter': break
            pg.evaluate("lab.travelClick('%s')"%sel)
            if sel=='#tfight': pg.evaluate('lab.autoBattle()'); pg.evaluate('lab.leaveBattle()')
            pg.wait_for_timeout(1300)
        print('  journey:',pg.evaluate('lab.travelLog()')[-300:].replace('\n',' / '))
        print('  road events on the way:',roadSeen)
        pg.evaluate("document.getElementById('tclose').click()")
        pg.evaluate('lab.resetParty()'); pg.evaluate("lab.startBattle(14)"); print('battle 14:',pg.evaluate('lab.autoBattle()')); pg.evaluate('lab.leaveBattle()'); print('  experience:',pg.evaluate('lab.lastAward()'))
        pg.evaluate('lab.giveExperience("Viraya",20000)'); pg.evaluate("document.getElementById('partybtn').click()"); pg.evaluate('lab.showHero(1)')
        pg.evaluate("document.getElementById('lvgo')&&document.getElementById('lvgo').click()"); print('  level up:',pg.evaluate("(document.getElementById('sheetbody').innerText.match(/Viraya reaches[^\\n]*/)||[''])[0]")[:200])
        pg.evaluate("document.getElementById('sheet').hidden=true"); print('  saved:',pg.evaluate('lab.saveGame()')); print('  loaded:',pg.evaluate('lab.loadGame()'))
        k=next((k for k,n in enumerate(names) if n.upper().startswith('BINGE2')),None)
        if k is not None:   # story events: the Dwarven Pit's skeleton, used from the square north of it
            pg.evaluate('lab.load(%d)'%k); pg.evaluate("labEvents.goTo('M13')"); st=pg.evaluate('lab.state()')
            pg.evaluate('lab.look(%f,%f,3.1416,-0.15)'%(st['x'],st['z'])); pg.evaluate('lab.pause(false)')
            pg.keyboard.press('KeyE'); pg.wait_for_timeout(400); print('  event:',(pg.evaluate('labEvents.view()') or '')[:160].replace('\n',' / '))
            print('  bag:',(pg.evaluate('labEvents.answer(1)') or '')[:160].replace('\n',' / '))
            print('  vellum:',(pg.evaluate('labEvents.answer(1)') or '')[:120].replace('\n',' / '))
            pg.evaluate("document.getElementById('panel').style.display='none'"); pg.screenshot(path=os.path.join(OUT,'roa2-event.png'))
            pg.evaluate('labEvents.answer(1)'); pg.evaluate('labEvents.answer(1)'); print('  flags:',pg.evaluate('labEvents.state()'))
            pg.evaluate('lab.pause(true)')
        k=next((k for k,n in enumerate(names) if n.upper().startswith('BINGE3')),None)
        if k is not None:   # level 2: the lever over the hall drops its floor into a pit (the map is rebuilt), then the shaft
            pg.evaluate("document.getElementById('evok')&&document.getElementById('evok').click()")
            pg.evaluate('lab.load(%d)'%k); pg.evaluate("labEvents.goTo('L13')"); st=pg.evaluate('lab.state()')
            pg.evaluate('lab.look(%f,%f,3.1416,-0.15)'%(st['x'],st['z'])); pg.evaluate('lab.pause(false)')
            pg.keyboard.press('KeyE'); pg.wait_for_timeout(400); print('  lever:',(pg.evaluate('labEvents.view()') or '')[:100].replace('\n',' / '))
            print('  then:',(pg.evaluate('labEvents.answer(0)') or '')[:100].replace('\n',' / '))
            pg.evaluate("labEvents.goTo('K16')"); st=pg.evaluate('lab.state()'); pg.evaluate('lab.look(%f,%f,2.6,-0.25)'%(st['x'],st['z']))
            pg.evaluate("document.getElementById('place').hidden=true"); pg.wait_for_timeout(300); pg.screenshot(path=os.path.join(OUT,'roa2-event3.png'))
            pg.evaluate("document.getElementById('place').hidden=false"); print('  cells changed:',len(pg.evaluate('labEvents.state()').get('cells',{}).get('BINGE3',{})))
            pg.evaluate('labEvents.answer(0)'); pg.wait_for_timeout(500); print('  fight open:',pg.evaluate("!!document.querySelector('#battle:not([hidden])')"))
            print('  fight:',pg.evaluate('lab.autoBattle()')); pg.evaluate('lab.leaveBattle()'); pg.wait_for_timeout(300); pg.evaluate("document.getElementById('place').hidden=true")
            pg.evaluate("labEvents.goTo('C18')"); st=pg.evaluate('lab.state()')
            for yaw in (1.5708,4.7124):
                pg.evaluate('lab.look(%f,%f,%f,-0.15)'%(st['x'],st['z'],yaw)); pg.keyboard.press('KeyE'); pg.wait_for_timeout(300)
                v=pg.evaluate('labEvents.view()') or ''
                if 'clamps' in v: break
            print('  shaft:',v[:80].replace('\n',' / ')); pg.evaluate('labEvents.answer(1)'); pg.evaluate('labEvents.answer(0)'); print('  arrived:',pg.evaluate('lab.state()')['level'])
            pg.evaluate('lab.pause(true)')
        print('event scripts:',' '.join(sorted(pg.evaluate('labEvents.scripts()'))))
        k=next((k for k,n in enumerate(names) if n.upper().startswith('TJOLMAR')),None)
        if k is not None:   # the Dwarf's door in Tjolmar, then (door already broken) the way down into the final dungeon
            pg.evaluate('lab.load(%d)'%k); pg.evaluate("labEvents.at('F14')"); print('  door:',(pg.evaluate('labEvents.view()') or '')[:90].replace('\n',' / '))
            pg.evaluate("document.getElementById('place').hidden=true"); pg.evaluate("labEvents.state().flags.push('tjolmar door broken')")
            pg.evaluate("labEvents.at('F14')"); pg.wait_for_timeout(500); print('  went down to:',pg.evaluate('lab.state()')['level'])
            pg.evaluate("document.getElementById('place').hidden=true")
        k=next((k for k,n in enumerate(names) if n.upper().startswith('GASHOK')),None)
        if k is not None:   # Gashok: the bolt from ambush on the first step, then the market's ash
            pg.evaluate('lab.load(%d)'%k); pg.evaluate("labEvents.at('K20')"); print('  gashok:',(pg.evaluate('labEvents.view()') or '')[:80].replace('\n',' / '))
            pg.evaluate('labEvents.answer()'); print('  then:',(pg.evaluate('labEvents.view()') or '')[:60].replace('\n',' / '))
            pg.evaluate("document.getElementById('place').hidden=true")
        k=next((k for k,n in enumerate(names) if n.upper().startswith('KVIRASIM')),None)
        if k is not None:   # the start: Elsurion on Kvirasim's market
            pg.evaluate('lab.load(%d)'%k); pg.evaluate("labEvents.at('O17')"); print('  kvirasim:',(pg.evaluate('labEvents.view()') or '')[:80].replace('\n',' / '))
            pg.evaluate("document.getElementById('place').hidden=true")
        k=next((k for k,n in enumerate(names) if n.upper().startswith('LOWANGEN')),None)
        if k is not None:   # Lowangen: Master Eolan's gate (a binary talk file), the Council, the bridge toll
            pg.evaluate('lab.load(%d)'%k); pg.wait_for_timeout(300); pl=pg.evaluate('lab.places()')
            for num,label,picks in ((7,'eolan',[1]),(6,'council',[1,0])):
                t=next((i for i,p in enumerate(pl) if p['kind']=='house' and p['number']==num),None)
                if t is None: print('  lowangen house',num,'not linked'); continue
                pg.evaluate('lab.openPlace(%d)'%t); print('  lowangen',label+':',(pg.evaluate('labEvents.view()') or '')[:90].replace('\n',' / '))
                for a in picks: pg.evaluate('labEvents.answer(%d)'%a)
                print('    then:',(pg.evaluate('labEvents.view()') or '')[:90].replace('\n',' / '),'|',pg.evaluate("document.getElementById('pname').textContent"))
                pg.evaluate("document.getElementById('place').hidden=true")
            pg.evaluate("labEvents.at('M20')"); print('  bridge toll:',(pg.evaluate('labEvents.view()') or '')[:70].replace('\n',' / '))
            pg.evaluate("document.getElementById('place').hidden=true")
        k=next((k for k,n in enumerate(names) if n.upper().startswith('TIEFHUS')),None)
        if k is not None:   # the old drunk in a Tiefhusen tavern
            pg.evaluate('lab.load(%d)'%k); pg.wait_for_timeout(300); pl=pg.evaluate('lab.places()'); t=next((i for i,p in enumerate(pl) if p['kind']=='tavern'),None)
            if t is not None:
                pg.evaluate('lab.openPlace(%d)'%t); print('  tavern drunk:',(pg.evaluate("lab.placeClick('[data-evtavern]')") or '')[:80].replace('\n',' / '))
                pg.evaluate("document.getElementById('place').hidden=true")
        k=next((k for k,n in enumerate(names) if n.upper().startswith('PHEXTEMP')),None)
        if k is not None:   # the hatch out of Phex' temple comes up in Tiefhusen
            pg.evaluate('lab.load(%d)'%k); pg.evaluate("labEvents.at('_33')"); pg.wait_for_timeout(500); print('  temple hatch to:',pg.evaluate('lab.state()')['level'])
            pg.evaluate("document.getElementById('place').hidden=true")
        k=next((k for k,n in enumerate(names) if n.upper().startswith('FINAL3')),None)
        if k is not None:   # the demon column: helmet and dragon claw, then a hero too frightened to go on
            pg.evaluate('lab.load(%d)'%k); pg.evaluate("labEvents.at('B1')")
            for i in range(2): pg.evaluate('labEvents.answer()')
            print('  frightened:',(pg.evaluate('labEvents.view()') or '')[:110].replace('\n',' / '))
            pg.evaluate('labEvents.answer(0)'); print('  beaten along:',(pg.evaluate('labEvents.view()') or '')[:70].replace('\n',' / '))
            pg.evaluate("document.getElementById('place').hidden=true")
        k=next((k for k,n in enumerate(names) if n.upper().startswith('NATURE')),None)
        if k is not None:   # leaving the swamp at its south-east edge puts the party on the roads at point 44
            pg.evaluate('lab.load(%d)'%k); pg.evaluate("labEvents.at('j8')"); print('  swamp edge:',(pg.evaluate('labEvents.view()') or '')[:60].replace('\n',' / '))
            pg.evaluate('labEvents.answer(0)'); pg.wait_for_timeout(300)
            print('  travel from:',pg.evaluate("document.getElementById('travel').hidden?null:document.getElementById('tfrom').selectedOptions[0].text"))
            pg.evaluate("document.getElementById('tto').value='3'"); print('  set off:',pg.evaluate("lab.travelClick('#tgo')"),pg.evaluate("lab.trip()"))
            pg.evaluate("document.getElementById('tclose').click()")
        if pg.evaluate("labEvents.road(28)"):   # a road event: the village of Svellmia, its harbour and a boat
            print('  road:',(pg.evaluate('labEvents.view()') or '')[:90].replace('\n',' / '))
            print('  harbour:',(pg.evaluate('labEvents.answer(1)') or '')[:90].replace('\n',' / '))
            pg.evaluate('labEvents.answer(3)'); print('  back:',(pg.evaluate('labEvents.view()') or '')[:60].replace('\n',' / '))
            pg.evaluate('labEvents.answer(2)'); pg.wait_for_timeout(200); print('  result:',pg.evaluate('window.labRoadResult'))
        y=pg.evaluate('lab.yaml()'); open(os.path.join(OUT,'roa2-rules.yaml'),'w').write(y); print('yaml bytes:',len(y))
    print('errors:',errs[:5])
    b.close()
