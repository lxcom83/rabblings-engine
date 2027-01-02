"""Our front end walked with the same steps as shell.py, and the sounds it asks for: rooms.py mw2|gbl STEPS OUT
One more step: js CODE. MORE names further folders, such as the films from the CD. Needs Playwright."""
import sys,os,glob,time,subprocess,json,random
from playwright.sync_api import sync_playwright
gk,steps,out=sys.argv[1:4];os.makedirs(out,exist_ok=True);HERE=os.path.dirname(os.path.abspath(__file__))+'/';ENGINE=os.path.abspath(HERE+'../..')
MW2_DIR=os.environ.get('MW2_DIR','');GBL_DIR=os.environ.get('GBL_DIR','')   # the player's own two games; SND_DIR: a SND folder set up for a Sound Blaster, with SAMPLE.AD
SND_DIR=os.environ.get('SND_DIR',(GBL_DIR or MW2_DIR)+'/SND')
G=GBL_DIR+'/'
files=[G+'MW2.PRJ',G+'DATABASE.MW2']+glob.glob(G+'*SCN1.BWD')+glob.glob(G+'SMK/*.SHP')+[f for d in os.environ.get('MORE','').split(':') if d for f in glob.glob(d+'/*')] if gk=='gbl' else [f for f in glob.glob(MW2_DIR+'/**/*',recursive=True) if f.upper().endswith(('MW2.PRJ','.MW2','.SHP','SAMPLE.AD'))]
port=random.randint(8200,8900);S=subprocess.Popen(['python3','-m','http.server',str(port)],cwd=ENGINE,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(.7)
HOOK="""let v;const T0=performance.now();window.SL=[];Object.defineProperty(window,'RabMixer',{configurable:true,get:()=>v,set(x){const c=x.create;x.create=o=>{const m=c(o),p=m.play,q=m.music,s=m.stopMusic;m.play=(k,a)=>{const r=p.call(m,k,a);const w=(e)=>SL.push([(performance.now()-window.T1)/1000,e,k,a?Math.round((a.vol==null?1:a.vol)*127):'',a&&a.loop?'loop':'',r?'':'NOT HEARD']);w('play');if(r){const f=r.stop;r.stop=()=>{w('stop');f();};}return r;};m.music=(n,...a)=>{if(m.current!==n)SL.push([(performance.now()-window.T1)/1000,'music',n]);return q.call(m,n,...a);};m.stopMusic=()=>{if(m.current)SL.push([(performance.now()-window.T1)/1000,'music off']);return s.call(m);};return m;};v=x;}});window.T1=0;"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
    pg=b.new_page(viewport={'width':1000,'height':760});pg.add_init_script(HOOK);pg.on('console',lambda m:m.type in('error','warning') and 'GPU stall' not in m.text and print('CON',m.text[:200]));pg.on('pageerror',lambda e:print('ERR',str(e)[:300]))
    pg.goto('http://localhost:%d/mw2/index.html'%port);pg.wait_for_timeout(400)
    f=[i for i in pg.query_selector_all('input[type=file]') if i.get_attribute('webkitdirectory') is None][0]
    f.set_input_files(files);pg.wait_for_timeout(800);pg.click('.rl-go');pg.wait_for_selector('#shell canvas',timeout=30000);pg.wait_for_timeout(300);pg.evaluate('()=>{T1=performance.now()}');t0=time.time();marks=[]
    for l in open(steps):
        q=l.split()
        if not q:continue
        marks.append((time.time()-t0,l.strip()));c=q[0]
        if c in('click','move'):
            r=pg.query_selector('#shell canvas').bounding_box();x,y=r['x']+int(q[1])*r['width']/640,r['y']+int(q[2])*r['height']/480
            pg.mouse.move(x,y);c=='click' and pg.mouse.click(x,y)
        elif c=='wait':pg.wait_for_timeout(int(float(q[1])*1000))
        elif c=='key':pg.keyboard.press({'Return':'Enter'}.get(q[1],q[1]))
        elif c=='type':pg.keyboard.type(q[1])
        elif c=='js':print(str(pg.evaluate(l.strip()[3:]))[:500])
        elif c=='shot':
            el=pg.query_selector('#shell canvas');(el if el and el.is_visible() else pg).screenshot(path=out+'/'+q[1]+'.png')
    ev=[(e[0],' '.join(str(x) for x in e[1:])) for e in pg.evaluate('SL')]+[(t,'---- '+l) for t,l in marks if not l.startswith(('wait','shot'))]
    for t,e in sorted(ev):print('%7.2f %s'%(t,e))
    b.close()
finally:S.kill()
