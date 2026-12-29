"""Aces of the Deep in a real browser, from the player's own copy (AOTD_DIR: the folder holding AOD.EXE; never kept in the
repository): the loading screen, the menus walked by clicks on the game's own screens, a convoy encounter (periscope
depth, a target locked, torpedoes fired by the game's rules until one hits, the escorts' depth charges), the career's
first war patrol out and home, and a phone on its side. Screenshots go to the folder given.

    AOTD_DIR=<the game's folder> python3 tests/aotd_page.py [folder for screenshots]
The page is opened with ?still=1, so its own clock does not run and the game is stepped by hand (aotd.frame)."""
import functools, http.server, os, sys, threading, json
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));GAME=os.environ.get('AOTD_DIR')
if not GAME: print('aotd page: skipped (no AOTD_DIR)');sys.exit(0)
SHOTS=sys.argv[1] if len(sys.argv)>1 else None
if SHOTS: os.makedirs(SHOTS,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
fails=[];FILMS=[];DEPART=[]
def check(ok,what):
    print(('ok    ' if ok else 'FAIL  ')+what)
    if not ok: fails.append(what)
files=[os.path.join(d,f) for d,_,fs in os.walk(GAME) for f in fs if not f.upper().endswith(('.EXE','.386','.BNK','.DIG','.HMP','.RBT','.DRV')) and not any(x in d.upper().replace('\\','/').split('/') for x in ('INN','INSTALL')) and ('/OLM' not in d.upper() or os.environ.get('AOTD_OLM'))]   # the CD: its installer and the network's advert left out; its On-Line Manual only when asked
def shot(pg,name):
    if SHOTS: pg.screenshot(path='%s/%s.png'%(SHOTS,name),timeout=180000)
def click_item(pg,pred):
    """(the ceremonies after a patrol are skipped first, as a player may: each has its Skip)"""
    FILMS.extend(pg.evaluate("(()=>{const F=aotd.rooms&&aotd.rooms.films;const q=F?F.queue:[];let n=0;while(F&&F.active&&n++<20)F.skip();return q;})()") or [])
    """press one of the screen's own items, found by its words or name, where it lies on the 320 by 200 screen"""
    it=pg.evaluate("(p)=>{const L=aotd.rooms.items();const f=new Function('x','return '+p);const i=L.find(f);return i?[i.x+Math.floor(i.w/2),i.y+Math.floor(i.h/2)]:null;}",pred)
    if not it: raise Exception('no item %s on %s'%(pred,pg.evaluate('aotd.rooms.screen')))
    box=pg.locator('#scr').bounding_box();pg.mouse.click(box['x']+(it[0]+.5)*box['width']/320,box['y']+(it[1]+.5)*box['height']/200);pg.evaluate('aotd.frame(1)')
def patrol_accept(pg):
    """Accept a war patrol's orders: the port film plays going out (seen in the original), then the sea; skipped here"""
    button(pg,'Accept');q=pg.evaluate("aotd.rooms.films?aotd.rooms.films.queue:[]") or []
    if 'port' in q: DEPART.append(1)
    pg.evaluate("(()=>{const F=aotd.rooms.films;let n=0;while(F&&F.active&&n++<5)F.skip();aotd.frame(2);})()")
def button(pg,words): click_item(pg,"x.type===1&&(x.text===%s||x.name===%s)"%(json.dumps(words),json.dumps(words)))
def run(pg,seconds,step=1/10):
    return pg.evaluate("([s,d])=>{for(let i=0;i<s/d;i++){aotd.frame(1,d);if(!aotd.sea)break;}return !!aotd.sea;}",[seconds,step])
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    def page(w,h,**kw):
        ctx=b.new_context(viewport={'width':w,'height':h},**kw);errs=[]
        # a fake speech recognition source: the test says the words (no microphone, nothing sent)
        ctx.add_init_script("""window.__sr={n:0,on:false,say(t){const r=this.rec;if(!r||!this.on)return false;const alt=[{transcript:t,confidence:.9}];alt.isFinal=true;r.onresult({resultIndex:0,results:[alt]});return true;}};
          window.SpeechRecognition=class{constructor(){window.__sr.rec=this;window.__sr.n++;}start(){window.__sr.on=true;}stop(){window.__sr.on=false;}abort(){window.__sr.on=false;}};""")
        pg=ctx.new_page()
        pg.on('pageerror',lambda e:errs.append(str(e)[:300]));pg.on('console',lambda m:m.type=='error' and errs.append(m.text[:300]))
        pg.goto('http://127.0.0.1:%d/aotd/index.html?still=1&seed=11'%srv.server_port);pg.wait_for_timeout(500)
        pg.locator('#loadbox input[type=file]:not([webkitdirectory])').first.set_input_files(files);pg.wait_for_timeout(800)
        pg.locator('#loadbox button.rl-go').first.click();pg.wait_for_function('window.aotd&&aotd.ready',timeout=60000);pg.evaluate('aotd.frame(2)')
        return pg,errs
    pg,errs=page(1100,760)
    ver=pg.evaluate('aotd.version');lang=open(os.path.join(GAME,'SIM','LANGUAGE.TXT'),encoding='latin1').read()
    check(ver and ver['sim'] in lang and ver['name']==('CD' if '4.30 sim' in lang else 'floppy'),'the release is told: %s'%ver)
    home='MAIN_CD' if ver and ver.get('olm') else 'MAIN'
    check(pg.evaluate('aotd.rooms.screen')==home,'the game opens on its own main menu (%s)'%home);shot(pg,'01-main')
    if home=='MAIN_CD':
        # the CD's On-Line Manual: its own button opens our Library, from the player's own pages
        button(pg,'ON-LINE MANUAL');pg.wait_for_function('window.aotd.library',timeout=60000);pg.wait_for_timeout(300)
        lib=pg.evaluate("({ch:aotd.library.chapters.length,pages:aotd.library.count,shown:!document.getElementById('lib').hidden})")
        check(lib['shown'] and lib['ch']>=8 and lib['pages']>=50,'ON-LINE MANUAL opens the Library: %d chapters, %d articles'%(lib['ch'],lib['pages']));shot(pg,'01b-library')
        home_pic=pg.evaluate("(()=>{const c=document.querySelector('#libbody .libscreen');return c?+c.dataset.n:null;})()")
        check(home_pic==2,'the Library\'s contents on the manual\'s own contents screen (its room 10: screen %s)'%home_pic)
        secs=pg.evaluate("[...document.querySelectorAll('#libbody .libsect button')].map(b=>b.textContent)")
        check(all(x in secs for x in ('History','Game reference','Appendix','Maps','Interviews','The U-boat')),'its menus: %s'%secs)
        pg.locator('#libbody .libsect button',has_text='History').first.click();pg.wait_for_timeout(200)
        hp=pg.evaluate("(()=>{const c=document.querySelector('#libbody .libscreen');return c?+c.dataset.n:null;})()");shot(pg,'01b2-history')
        titles=pg.evaluate("[...document.querySelectorAll('#libbody .pg')].map(b=>b.textContent)")
        check(hp==3 and titles.count('Between The Wars')==1 and 'German Naval Grid Chart' in titles,'History on its own screen (3); Between The Wars once, its second part named by its own heading (German Naval Grid Chart)')
        pg.locator('#libbody .pg',has_text='Introduction').first.click();pg.wait_for_timeout(300)
        t=pg.inner_text('#libtext');check('September 3, 1939' in t and 'Lemp' in t,'an article: Introduction, in the manual\'s own words');shot(pg,'01c-article')
        FILLED="(()=>{const B=document.getElementById('libbody'),bb=B.getBoundingClientRect();let low=0;const w=document.createTreeWalker(document.getElementById('libtext'),NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode())){const r=document.createRange();r.selectNodeContents(n);for(const q of r.getClientRects()){if(q.right>bb.left&&q.left<bb.right&&q.height>0)low=Math.max(low,q.bottom-bb.top);}}return {low,h:bb.height,pages:+document.getElementById('libn').textContent.split('/')[1]};})()"
        f=pg.evaluate(FILLED);check(f['low']>f['h']*.8,'an article\'s page is filled to the screen: its words reach %d of %d px'%(f['low'],f['h']))
        pg.click('#libnext');pg.wait_for_timeout(200);check(pg.inner_text('#libtitle')=='Between The Wars' and pg.inner_text('#libn').startswith('1 /'),'Page ▶ on an article\'s last page opens the next article')
        # a page with a photograph: Drum Beat (its pictures are the CD's own, masked where they need it), beside the words
        pg.click('#libback');pg.locator('#libbody .pg',has_text='Drum Beat').first.click();pg.wait_for_timeout(300)
        pic=pg.evaluate("(()=>{const c=document.querySelector('#libbody .libpic');if(!c)return null;const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let s=0;for(let i=0;i<d.length;i+=4)s+=d[i];return {n:+c.dataset.n,w:c.width,mean:s/(d.length/4),float:getComputedStyle(c).float};})()")
        f=pg.evaluate(FILLED);check(pic and pic['w']>100 and 10<pic['mean']<250 and pic['float']=='right','a page\'s photograph drawn from the CD\'s own pictures, beside the words: %s'%pic)
        check(f['pages']<7 and f['low']>f['h']*.7,'Drum Beat\'s seven screens flowed into %d pages, filled to %d of %d px'%(f['pages'],f['low'],f['h']));shot(pg,'01d-photo')
        pg.click('#libnext');pg.wait_for_timeout(300);check(pg.inner_text('#libn').startswith('2 /') and pg.inner_text('#libtitle')=='Drum Beat','Page ▶ turns to the article\'s next page');shot(pg,'01d2-photo-page2')
        films=pg.evaluate("[...document.querySelectorAll('#libbody .liblinks button')].map(b=>[b.textContent,b.disabled])")
        check(any(t.startswith('Film:') and d for t,d in films),'a film link is listed, not shown yet: %s'%films)
        # the maps, the interviews, the credits: the manual's own whole screens, where its rooms use them
        pg.click('#libback');pg.click('#libback');pg.locator('#libbody .libsect button',has_text='Maps').first.click();pg.wait_for_timeout(200)
        mp=pg.evaluate("+document.querySelector('#libbody .libscreen').dataset.n");pg.locator('#libbody .pg',has_text='Main map').first.click();pg.wait_for_timeout(200)
        mm=pg.evaluate("+document.querySelector('#libbody .libscreen').dataset.n");shot(pg,'01e-map')
        check(mp==6 and mm==10,'Maps on the manual\'s globe (6), the main map its screen 10')
        pg.click('#libback');pg.click('#libback');pg.locator('#libbody .libsect button',has_text='Interviews').first.click();pg.wait_for_timeout(200)
        pg.locator('#libbody .pg',has_text='Erich Topp').first.click();pg.wait_for_timeout(200);tp=pg.evaluate("+document.querySelector('#libbody .libscreen').dataset.n");shot(pg,'01f-interview')
        check(tp==25 and pg.inner_text('#libn').startswith('6 /'),'the interviews: Erich Topp\'s portrait (screen 25), the others a page away')
        pg.click('#libback');pg.click('#libback');pg.locator('#libbody .libsect button',has_text='Appendix').first.click();pg.wait_for_timeout(200)
        pg.locator('#libbody .pg',has_text='Credits (the').first.click();pg.wait_for_timeout(200);cr=pg.evaluate("+document.querySelector('#libbody .libscreen').dataset.n")
        check(cr==40,'the credits on the manual\'s own screens (40 on)')
        pg.click('#libback');pg.click('#libback');pg.locator('#libbody .libsect button',has_text='History').first.click();pg.locator('#libbody .pg',has_text='Drum Beat').first.click()
        pg.evaluate("aotd.library.get('32')&&0")
        box=pg.locator('#libnext').bounding_box();check(box['height']>=40,'the Library\'s buttons are big enough to tap')
        pg.click('#libclose');check(pg.evaluate("document.getElementById('lib').hidden") and pg.evaluate('aotd.mode')=='shell','Close goes back to the main menu')
        pg.evaluate('aotd.rooms.home()')
    # ---- the main menu's Rabblings button (ours, under the game's own), in Classic and in Rabblings: it opens the Rabblings menu
    for look in ['c','r']:
        n=pg.evaluate("aotd.rooms.items().filter(x=>x.rab&&x.type===1).length");check(n==1,'the main menu has the Rabblings button under the game\'s own (%s)'%look)
        pg.evaluate("aotd.frame(1)");badge=pg.evaluate("(()=>{const it=aotd.rooms.items().find(x=>x.rab&&x.type===1),c=document.getElementById('scr'),g=c.getContext('2d'),sx=c.width/320,sy=c.height/200,d=g.getImageData(Math.round((it.x+12)*sx),Math.round((it.y+it.h/2)*sy),1,1).data;return [d[0],d[1],d[2]];})()")
        check(badge[0]>badge[2]+20,'its letter badge, bronze, drawn on it %s'%badge)
        button(pg,'RABBLINGS');pg.wait_for_timeout(300)
        check(pg.locator('.rab-menu').is_visible() and pg.locator('.rab-mbody .rab-ends').count()==1,'it opens the Rabblings menu, the Classic / Rabblings slider on its first tab')
        shot(pg,'01b-rabmenu-'+look)
        sl=pg.locator('.rab-mbody > input[type=range]');mx=sl.get_attribute('max');pg.evaluate("(v)=>{const s=document.querySelector('.rab-mbody > input[type=range]');s.value=v;s.dispatchEvent(new Event('input'));s.dispatchEvent(new Event('change'));}",'0' if look=='c' else mx)
        if pg.locator('.rab-apply').is_enabled(): pg.locator('.rab-apply').click()
        pg.locator('.rab-resume').click();pg.wait_for_timeout(300);pg.evaluate("aotd.frame(1)");shot(pg,'01c-main-rabblings-'+look)
    button(pg,'SINGLE MISSION');check(pg.evaluate('aotd.rooms.screen')=='SINGLE','Single Mission, pressed on the game\'s own screen');shot(pg,'02-single')
    button(pg,'CONVOY ENCOUNTER');check(pg.evaluate('aotd.rooms.screen')=='CONVOY','Convoy Encounter');
    # a choice opens the shell's own list (GETFROML), as the original's: the row pressed, then Select
    e0=pg.evaluate("aotd.rooms.state.picks.escort");click_item(pg,"x.type===17&&x.name==='escort'")
    dl=pg.evaluate("aotd.rooms.dialog&&aotd.rooms.dialog.tem");shot(pg,'03a-escort-list')
    rows=pg.evaluate("aotd.rooms.dialog?aotd.rooms.dialog.list.rows.length:0")
    click_item(pg,"x.type===9");pg.evaluate("aotd.rooms.dialog&&(aotd.rooms.dialog.list.sel=2)");button(pg,'Select');e1=pg.evaluate("aotd.rooms.state.picks.escort")
    check(dl=='GETFROML' and rows==4 and e1==2 and not pg.evaluate("!!aotd.rooms.dialog"),'a choice opens the list to choose from (%s, %d rows; escort size %d to %d; the menu opens on the last mission\'s choices, as SIMIN.DAT keeps them)'%(dl,rows,e0,e1));shot(pg,'03-convoy')
    button(pg,'Realism');check(pg.evaluate('aotd.rooms.screen')=='REALISM','the game\'s own realism screen');click_item(pg,"x.type===14&&x.name==='INV_BOA'");click_item(pg,"x.type===14&&x.name==='INV_BOA'")
    shot(pg,'04-realism');button(pg,'Accept');button(pg,'Accept');check(pg.evaluate('aotd.rooms.screen')=='ORDERS','the mission briefing');shot(pg,'05-orders')
    pg.keyboard.press('Enter');pg.evaluate('aotd.frame(2)');check(pg.evaluate('aotd.mode')=='sea','Enter accepts the briefing (the button\'s own key), and the boat is at sea')
    pg.evaluate('aotd.frame(30,1/10)');shot(pg,'06-scope')
    r=pg.evaluate("""()=>{const P=aotd.sea,W=P.world,B=W.boat,C=W.convoy;B.order('telegraph','flank');
      /* as the original starts it: surfaced, the convoy 30 km off. Run in on the surface for an hour; then (the test's own short cut
         for the end-around a captain would steam) the boat is put 6 km ahead of the convoy, off its track, and dives */
      for(let t=0;t<3600/16;t++){const brg=Math.atan2(C.x-B.x,-(C.z-B.z));B.order('course',brg);P.speed=16;aotd.frame(1,1);}
      const f=[Math.sin(C.course),-Math.cos(C.course)],sd=[Math.cos(C.course),Math.sin(C.course)];B.x=C.x+f[0]*6000+sd[0]*1500;B.z=C.z+f[1]*6000+sd[1]*1500;
      B.heading=(C.course+Math.PI*1.5)%(Math.PI*2);P.order('depth','periscope');B.order('telegraph','1/3');
      for(let t=0;t<120;t++){P.speed=1;aotd.frame(1,1);}P.order('scope',true);
      for(let t=0;t<3000&&aotd.sea;t++){const tg=C.merchants.find(s=>!s.down)||C.merchants[0],d=Math.hypot(tg.x-B.x,tg.z-B.z);P.speed=d>3000?4:1;aotd.frame(1,1);if(d<2600)break;}
      return {d:Math.round(Math.hypot(C.merchants[0].x-B.x,C.merchants[0].z-B.z)),depth:B.depth,scope:B.scope.up,contacts:W.contacts.size};}""")
    check(r['scope'] and r['depth']<16,'at periscope depth with the scope up (%.1f m), %d contacts'%(r['depth'],r['contacts']))
    for k in ['F2','F3','F5','F6','F1','F7','F8','F9','Digit0','F4']:
        pg.keyboard.press(k);pg.evaluate('aotd.frame(2,1/10)');shot(pg,'07-station-'+k)
        check(pg.evaluate('aotd.ui.station')==['control','scope','uzo','bridge','chart','torpedo','damage','log','notes','radio'][(int(k[-1])+9)%10 if k.startswith('Digit') else int(k[1:])-1],k+' opens its station')
    # ---- the original's popups (round 9): the telegraph and speed from the chart's bar, a dial pressed for its order; the crew's report; the globe's navigation map
    def scr_click(x,y):
        box=pg.locator('#scr').bounding_box();pg.mouse.click(box['x']+(x+.5)*box['width']/320,box['y']+(y+.5)*box['height']/200);pg.evaluate('aotd.frame(1,1/10)')
    pg.keyboard.press('F5');pg.evaluate('aotd.frame(2,1/10)');was=pg.evaluate('aotd.sea.world.boat.orders.telegraph')
    scr_click(13+2*42+20,192);open1=pg.evaluate('aotd.ui.menu');shot(pg,'07b-telegraph')
    scr_click(92+30,113-12);tele=pg.evaluate('aotd.sea.world.boat.orders.telegraph');scr_click(300,10);closed=pg.evaluate('aotd.ui.menu')
    check(open1==2 and tele=='flank' and closed==-1,'the telegraph opens as the original\'s popup, a press on its Flank sector orders it, a press outside puts it away (%s, %s, %s)'%(open1,tele,closed))
    pg.evaluate("aotd.sea.order('telegraph',%s)"%json.dumps(was))
    pg.evaluate("aotd.sea.say('Smoke, bearing 40.')");pg.evaluate('aotd.frame(2,1/10)');rep=pg.evaluate('aotd.ui.report?[aotd.ui.report.face,aotd.ui.report.title]:null');shot(pg,'07c-report')
    scr_click(150,150);gone=pg.evaluate('aotd.ui.report')
    check(rep==[7,'First Watch Officer'] and gone is None,'a crew report shows as the original\'s popup with the speaker\'s face and title (the first watch officer for smoke: %s), and a press puts it away'%rep)
    scr_click(13+6*42+20,192);nav=pg.evaluate('[aotd.ui.station,!!aotd.ui.nav]');shot(pg,'07d-nav');scr_click(13+6*42+20,192);navoff=pg.evaluate('!!aotd.ui.nav')
    check(nav==['chart',True] and not navoff,'the globe opens the navigation map and closes it again')
    pg.keyboard.press('F2');pg.evaluate('aotd.frame(2,1/10)')
    # ---- spoken orders: off by default; the Voice option in the badge's menu; the Mic button; words to the game's orders
    check(not pg.locator('.rab-mic').is_visible(),'Voice is off by default: no microphone button')
    pg.keyboard.press('F10');pg.wait_for_timeout(300)
    pg.locator('.rab-mtabs button[data-t=controls]').click();pg.wait_for_timeout(200)
    row=pg.locator('.rab-mrow',has_text='Voice').first
    ttxt=row.locator('.rab-tip').get_attribute('data-tip') or ''
    row.locator('.rab-seg button',has_text='On').click();shot(pg,'07b-voice-option');pg.locator('.rab-apply').click();pg.wait_for_timeout(200)
    if pg.locator('.rab-menu').is_visible():pg.keyboard.press('Escape');pg.wait_for_timeout(200)
    pg.evaluate('aotd.frame(2,1/10)')
    check(pg.locator('.rab-mic').is_visible(),'the Voice option turned on shows the Mic button')
    pg.locator('.rab-mic').click();check(pg.evaluate('__sr.on'),'a tap on Mic starts the browser\'s speech recognition')
    v=pg.evaluate("""()=>{const P=aotd.sea,B=P.world.boat,o={};__sr.say('rig for silent running');o.silent=P.silent;__sr.say('All stop!');o.tele=B.orders.telegraph;
      __sr.say('chart');o.st=aotd.ui.station;__sr.say('periscope');o.back=aotd.ui.station;__sr.say('ahead one third');o.tele2=B.orders.telegraph;__sr.say('secure from silent running');o.silent2=P.silent;
      aotd.ui.station='scope';return o;}""")
    check(v['silent'] and v['tele']=='stop' and v['st']=='chart' and v['tele2']=='1/3' and not v['silent2'],'spoken orders do the game\'s own orders (silent running, all stop, chart, ahead one third): %s'%v)
    pg.locator('.rab-mic').click();check(not pg.evaluate('__sr.on'),'a second tap stops listening')
    check('servers' in ttxt and 'store and send no sound' in ttxt,'the Voice popup says the speech may go to the browser maker\'s servers')
    pg.evaluate('aotd.frame(2,1/10)')
    hit=pg.evaluate("""()=>{const P=aotd.sea;if(!P)return {fired:0,hits:0};const W=P.world,B=W.boat,dbg=[];B.order('telegraph','1/3');
      for(let tries=0;tries<12&&!W.score.hits;tries++){const tg=W.convoy.merchants.filter(s=>!s.down).sort((a,b)=>Math.hypot(a.x-B.x,a.z-B.z)-Math.hypot(b.x-B.x,b.z-B.z))[0];if(!tg)break;
        if(W.tdc.id!==tg.id)W.lock(tg.id);for(let i=0;i<450;i++)aotd.frame(1,1);   /* lock once and watch her: the TDC's errors shrink while she is watched */for(let k=0;k<12;k++){const so=W.solution();if(so.ok)break;B.order('course',B.heading+(so.gyro||0));for(let i=0;i<100;i++)aotd.frame(1,1);}const so=W.solution(),e=W.tdc.estimate(B);dbg.push([Math.round(Math.hypot(tg.x-B.x,tg.z-B.z)),so.ok,e&&Math.round(e.range),Math.round(B.depth),P.speed]);if(!so.ok)continue;P.order('fire','next');P.order('fire','next');for(let i=0;i<1200&&!W.score.hits;i++)aotd.frame(1,1);}   /* fire only on a solution, as a captain would, and wait out the run */
      return {fired:W.score.fired,hits:W.score.hits,duds:W.score.duds,log:P.log.slice(-6).map(l=>l.text),dbg};}""")
    check(hit['hits']>0,'a torpedo fired on the TDC\'s solution hits (%d fired, %d hits)%s'%(hit['fired'],hit['hits'],'' if hit['hits'] else ' %s %s'%(hit['dbg'],hit['log'])));shot(pg,'08-hit')
    if os.environ.get('AOTD_QUICK'):
        print('aotd page (quick): '+('all passed' if not fails else '%d FAILED'%len(fails)));b.close();os._exit(1 if fails else 0)
    dc=pg.evaluate("""()=>{const P=aotd.sea;if(!P)return {alive:false,charges:0,hull:0,damaged:0};const W=P.world,B=W.boat;P.order('depth',60);let n=0;for(let i=0;i<2400&&aotd.sea;i++){aotd.frame(1,1);n=W.events.filter(e=>e.type==='depthcharge').length;if(n>4&&i>200)break;}
      return {alive:!!aotd.sea,charges:n,hull:aotd.sea?aotd.sea.world.boat.hull:0,damaged:aotd.sea?aotd.sea.damage.parts.filter(p=>p.damage>0).length:0};}""")
    check(dc['charges']>0 or not dc['alive'],'the escorts hunt and drop depth charges (%d), the boat %s (hull %.2f, %d parts damaged)'%(dc['charges'],'survives' if dc['alive'] else 'is lost',dc['hull'],dc['damaged']))
    pg.keyboard.press('F7');pg.evaluate('aotd.frame(2,1/10)');shot(pg,'09-damage')
    if pg.evaluate('!!aotd.sea'):
        # Ctrl+D asks as the original does (ABORT MISSION? YES / NO); NO goes on, then the mission is ended to see its summary
        pg.keyboard.press('Control+KeyD');pg.evaluate('aotd.frame(2,1/10)');ask=pg.evaluate('aotd.ui.ask&&aotd.ui.ask.title');shot(pg,'09b-abort')
        pg.keyboard.press('KeyN');pg.evaluate('aotd.frame(2,1/10)');check(ask=='ABORT MISSION?' and pg.evaluate('!!aotd.sea&&!aotd.ui.ask'),'Ctrl+D asks "%s", NO goes on'%ask)
        pg.evaluate("aotd.sea&&aotd.sea.end('Mission over',false)");pg.evaluate("aotd.frame(2,1/10);dispatchEvent(new KeyboardEvent('keydown',{code:'Enter',key:'Enter'}));aotd.frame(140,1/10)")
    pg.evaluate('aotd.frame(60,1/10)');check(pg.evaluate("aotd.mode")=='shell' and pg.evaluate("aotd.rooms.screen")=='DEBRIEF','the mission ends in the game\'s own summary');shot(pg,'10-debrief')
    # ---- a career: a new commander, his orders, a war patrol out and home
    pg.evaluate("aotd.rooms.home('MAIN')");button(pg,'CAREER MENU');button(pg,'New');pg.keyboard.type('Kretz');button(pg,'Select');shot(pg,'11-assignment')
    button(pg,'Continue');check(pg.evaluate('aotd.rooms.screen')=='CAREER','the career menu');button(pg,'WAR PATROL')
    if pg.evaluate('!!aotd.rooms.dialog'): shot(pg,'12a-no-save');button(pg,'Yes')   # a career not yet saved: the shell's own question
    shot(pg,'12-patrol-orders');patrol_accept(pg)
    check(pg.evaluate('aotd.mode')=='sea' and pg.evaluate("aotd.sea.mission.kind")=='patrol','a war patrol at sea')
    pg.keyboard.press('F5');pg.evaluate('aotd.frame(2,1/10)');shot(pg,'13-patrol-chart')
    pat=pg.evaluate("""()=>{const P=aotd.sea;P.order('telegraph','2/3');const lat0=P.lat,lon0=P.lon;for(let i=0;i<400&&aotd.sea;i++){P.speed=512;aotd.frame(1,1);}return {moved:aotd.sea?Math.abs(aotd.sea.lat-lat0)+Math.abs(aotd.sea.lon-lon0):1,day:aotd.sea?aotd.sea.day:-1};}""")
    check(pat['moved']>0,'the boat sails on the game\'s chart (%.2f degrees, day %d)'%(pat['moved'],pat['day']))
    pg.evaluate("aotd.sea&&aotd.sea.order('home')");pg.evaluate("""()=>{for(let i=0;i<6000&&aotd.sea&&!aotd.sea.over;i++){aotd.sea.speed=1024;aotd.frame(1,1);if(aotd.sea&&aotd.sea.world.boat.lost)break;}aotd.frame(2,1/10);dispatchEvent(new KeyboardEvent('keydown',{code:'Enter',key:'Enter'}));aotd.frame(120,1/10);}""")
    scr=pg.evaluate('aotd.rooms.screen');check(scr=='DEBRIEF','the patrol ends with the patrol summary (%s)'%scr);shot(pg,'14-patrol-debrief')
    # ---- the CD's historic missions set from its own saves (SIM/SAVE/HISTnn.SAV)
    if home=='MAIN_CD':
        pg.evaluate("aotd.rooms.home('MAIN_CD')");button(pg,'SINGLE MISSION');button(pg,'HISTORIC MISSION');pg.evaluate("(()=>{const s=aotd.rooms.state;s.lists.list.sel=2;})()")
        click_item(pg,"x.type===1&&x.action===2600");hm=pg.evaluate("aotd.rooms.mission&&aotd.rooms.mission.save?{n:aotd.rooms.mission.save.merchants.length,c:aotd.rooms.mission.save.commander}:null")
        check(hm and hm['n']==33 and hm['c']=='Luth','a historic mission takes the CD\'s own saved set-up (%s)'%hm)
    # ---- a full early-war career: a new commander in the opening moves, several war patrols out and home
    if home=='MAIN_CD':
        pg.evaluate("aotd.rooms.home('MAIN_CD')");button(pg,'ON-LINE MANUAL');pg.wait_for_timeout(300);pg.locator('#libbody .libsect button',has_text='History').first.click();pg.locator('#libbody .pg',has_text='The Happy Time').first.click();pg.wait_for_timeout(200)
        check('Happy' in pg.inner_text('#libtitle'),'the Library opened before the career');pg.click('#libclose')
    pg.evaluate("aotd.rooms.home('MAIN')");button(pg,'CAREER MENU');button(pg,'New');pg.keyboard.type('Weddig');button(pg,'Select');button(pg,'Continue')
    done=0;lost=[];careers=1;counted=0;accounted=0
    for k in range(7):
        if done>=3: break
        if pg.evaluate("!!(aotd.rooms.career&&aotd.rooms.career.over)") or pg.evaluate('aotd.rooms.screen')!='CAREER':
            # the boat lost (the program's depth charges are as deadly as the original's): the career is over; a new commander
            if not pg.evaluate("!!(aotd.rooms.career&&aotd.rooms.career.over)"): break
            counted+=pg.evaluate("aotd.rooms.career.patrols");careers+=1
            pg.evaluate("aotd.rooms.home('MAIN')");button(pg,'CAREER MENU');button(pg,'New');pg.keyboard.type('Weddig%d'%careers);button(pg,'Select');button(pg,'Continue')
            if pg.evaluate('aotd.rooms.screen')!='CAREER': break
        n0=pg.evaluate('aotd.rooms.career.patrols');button(pg,'WAR PATROL')
        if pg.evaluate('!!aotd.rooms.dialog'): button(pg,'Yes')
        patrol_accept(pg);pg.keyboard.press('F5')
        r=pg.evaluate("""()=>{const P=aotd.sea,W=P.world,B=W.boat;let hide=0;P.order('telegraph','2/3');
          for(let i=0;i<24000&&aotd.sea&&!aotd.sea.over;i++){const near=W.planes.length||W.ships.some(q=>!q.gone&&Math.hypot(q.x-B.x,q.z-B.z)<15000);
            if(near&&!hide){P.order('depth',Math.round((B.spec.crushDepth||200)*.4));P.order('telegraph','1/3');P.order('silent',true);hide=1;}if(hide){P.speed=16;const h=W.ships.filter(q=>!q.gone&&q.ai&&q.ai.g&&q.ai.g.st>=2).map(q=>[Math.hypot(q.x-B.x,q.z-B.z),q]).sort((a,b)=>a[0]-b[0])[0];
              /* as a captain would when an escort runs in: full speed and a hard turn across her course, then quiet again */
              if(h&&h[0]<700&&hide===1){P.order('silent',false);P.order('telegraph','flank');P.order('course',Math.atan2(h[1].x-B.x,-(h[1].z-B.z))+Math.PI/2);hide=2;}
              else if(hide===2&&(!h||h[0]>1200)){P.order('silent',true);P.order('telegraph','1/3');hide=1;}
              if(!near&&B.depth>60){P.order('silent',false);P.order('depth','surface');P.order('telegraph','2/3');hide=0;}}else P.speed=1024;
            if(P.bilge>.1&&P.silent)P.order('silent',false);   /* the chief's warning heeded: the pumps work only out of silent running (0xBF98) */
            P.step(1);if(i%200===0)aotd.frame(1,1/10);if(i===2500)P.order('home');}
          const days=Math.ceil(W.time/86400),sunk=P.sinkings.length;aotd.frame(2,1/10);dispatchEvent(new KeyboardEvent('keydown',{code:'Enter',key:'Enter'}));for(let i=0;i<120;i++)aotd.frame(1,1/10);return {days,sunk,screen:aotd.rooms.screen,over:aotd.sea?null:'ended',lost:B.lost?[B.lost,P.log.slice(-10).map(l=>Math.round(l.t||0)+' '+l.text).join(' | ')]:null};}""")
        lost.append(r['lost']);c1=pg.evaluate('aotd.rooms.career.patrols')
        # the program's rule (PS.EXE, aotdcareer.js): a patrol counts only with a score or longer than 5 days; a short quiet one does not
        short=not r['lost'] and r['sunk']==0 and r['days']<=5
        if r['screen']=='DEBRIEF' and (c1>n0 or r['lost'] or short): accounted+=1
        print('      patrol %d: %s'%(k+1,{x:r[x] for x in ('screen','over','days','sunk')}),'counted' if c1>n0 else 'lost' if r['lost'] else 'short' if short else 'NOT COUNTED',flush=True)
        if r['screen']=='DEBRIEF':
            done+=1;shot(pg,'16-career-debrief-%d'%(k+1));click_item(pg,"x.type===1");
            if pg.evaluate('aotd.rooms.screen')=='CAREERC': click_item(pg,"x.type===1")
    c=pg.evaluate("aotd.rooms.career&&{patrols:aotd.rooms.career.patrols,period:aotd.rooms.career.period,over:aotd.rooms.career.over,day:aotd.rooms.career.day}")
    counted+=(c and c['patrols']) or 0
    check(done>=3 and accounted>=done,'early-war careers: %d war patrols played through the page, %d counted, in %d careers (%s, boats lost: %s)'%(done,counted,careers,c,[x[0] for x in lost if x]))
    check(not errs,'no page errors: %s'%errs[:4])
    # ---- a phone on its side
    pg2,errs2=page(844,390,is_mobile=True,has_touch=True);shot(pg2,'15-phone-main')
    box=pg2.locator('#scr').bounding_box();check(box['width']>300 and box['y']>=0 and box['y']+box['height']<=391,'on a phone the screen fits (%dx%d)'%(box['width'],box['height']))
    button(pg2,'SINGLE MISSION');check(pg2.evaluate('aotd.rooms.screen')=='SINGLE','a tap presses the game\'s own button')
    if pg2.evaluate("!!(aotd.version&&aotd.version.olm)"):
        pg2.evaluate("aotd.openLib()");pg2.wait_for_function('window.aotd.library',timeout=60000);pg2.wait_for_timeout(300)
        pg2.locator('#libbody .libsect button',has_text='History').first.click();pg2.locator('#libbody .pg',has_text='Drum Beat').first.click();pg2.wait_for_timeout(300)
        ph=pg2.evaluate("(()=>{const B=document.getElementById('libbody').getBoundingClientRect();const c=document.querySelector('#libbody .libpic');const r=c?c.getBoundingClientRect():null;return {w:B.width,h:B.height,pic:r?[r.width,r.height]:null,n:document.getElementById('libn').textContent};})()")
        check(ph['pic'] and ph['pic'][0]<=ph['w'] and ph['pic'][1]<=ph['h'],'the Library on a phone: a page of words and its photograph fit (%s)'%ph);shot(pg2,'15b-phone-library')
        pg2.tap('#libnext');check(pg2.inner_text('#libn').startswith('2 /'),'and its pages turn by tapping')
        pg2.evaluate("document.getElementById('libclose').click()")
    check(not errs2,'no page errors on the phone: %s'%errs2[:4])
check(len(DEPART)>0,'the port film going out before a war patrol (%d)'%len(DEPART));check('port' in FILMS,'the port and the papers after patrols (each skipped): %s'%sorted(set(FILMS)));print('aotd page: '+('all passed' if not fails else '%d FAILED'%len(fails)));sys.exit(1 if fails else 0)
