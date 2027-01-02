"""One player for both games: plays a whole mission with the keys alone. GAME=your game folder
python3 play.py orig|ours MISSIONFILE MISSION_ID OUT_FOLDER [seconds]
UNHURT=1 spares its own mech, LV=0..2 the difficulty, CD=the CD's .cue (Ghost Bear's Legacy does not start without it), FIRST=orders to do first, CY=DOSBox cycles, FPS=pictures a second at those.
Out: log.txt, blows.txt (who lost what where), a picture every ten seconds, after each order and at the end (keep them private).
The original side needs Linux, DOSBox, xdotool, ImageMagick and a screen of its own (Xvfb :9 -screen 0 1024x880x24, DISPLAY=:9)."""
import sys,os,time,json,math,struct,subprocess,threading,atexit,signal
SIDE,FILE,ID,OUT=sys.argv[1:5];END=float(sys.argv[5]) if len(sys.argv)>5 else 900;GAME=os.path.abspath(os.environ['GAME']);HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE);FIRST=[int(x) for x in os.environ.get('FIRST','').split(',') if x]
os.makedirs(OUT,exist_ok=True)
LV=int(os.environ.get('LV','1'));UNHURT=int(os.environ.get('UNHURT','0'))
wrap=lambda a:(a+540)%360-180
CONF='''[sdl]
output=surface
autolock=false
[dosbox]
memsize=32
[cpu]
core=dynamic
cputype=pentium_slow
cycles=%s
[autoexec]
mount c %s
%sc:
MW2.EXE %s -of=echelonl
'''
class Orig:
    def __init__(s):
        import original as peek
        D=os.environ['DISPLAY'];n=D[1:]
        import shutil,tempfile
        s.tmp=tempfile.mkdtemp(prefix='mw2play-');gd=s.tmp+'/game';shutil.copytree(GAME,gd,ignore=shutil.ignore_patterns('CDImages'));f=gd+'/MW2DIF.CFG'
        if os.path.exists(f):os.chmod(f,0o644)
        open(f,'wb').write(bytes([0,UNHURT,1,1,1,LV,0,0]))   # ammunition without end, unhurt, splash, collisions, heat, difficulty
        conf=CONF%(os.environ.get('CY','fixed 90000'),gd,'imgmount d "%s" -t cdrom\n'%os.environ['CD'] if os.environ.get('CD') else '',FILE)
        c=s.tmp+'/dosbox.conf';open(c,'w').write(conf)
        atexit.register(lambda:s.p.poll() is None and s.p.kill());signal.signal(signal.SIGTERM,lambda *a:sys.exit(1))  # stopped from outside: DOSBox goes too
        s.p=subprocess.Popen(['dosbox','-conf',c],env=dict(os.environ,SDL_AUDIODRIVER='dummy'),stdout=open(s.tmp+'/dosbox.log','w'),stderr=subprocess.STDOUT)
        time.sleep(5);s.G=None
        for _ in range(300):
            try:
                g=peek.Game(s.p.pid)
                if getattr(g,'hits',None) and g.pick() and .1<g.time()<900 and any(u and 'u' in u for u in g.units()):s.G=g;break
            except Exception:pass
            time.sleep(.2)
        w=subprocess.run('xdotool search --name DOSBox | head -1',shell=True,capture_output=True,text=True).stdout.strip();subprocess.run(['xdotool','windowfocus',w])
    def state(s):
        G=s.G;U=[]
        for u in G.units():
            if not u or 'u' not in u:U.append(None);continue
            q=G.mi(u['u']+0x58);sec=struct.unpack('<80i',G.m(q,320));hp=[sum(max(0,sec[10*k+j]) for j in range(3))/65536 for k in range(8)]
            w=G.mi(u['u']+0x54);n=G.mi(u['u']+G.A['more']+0xa8);W=[struct.unpack('<3i',G.m(w+i*0x68,12)) for i in range(n)] if u['k']==0 else []
            U.append(dict(x=u['x'],y=u['y'],z=u['z'],h=u['h'],dead=u['state']==4,power=0 if u['state']==2 else 9,hp=hp,heat=u['heat'],sp=u['sp'],twist=G.mi(u['u']+0xc)/65536,tilt=-G.mi(u['u']+0x1c)/65536,v=u['v'],W=[a[2] for a in W],types=[a[1] for a in W]))
        d=G.g(G.A['orders'],0x3a+45*247+8);O={}
        for o in range(45):
            q=0x3a+o*247
            if struct.unpack_from('<I',d,q+2)[0]:O[o]=d[q]
        d=G.g(G.A['things'],64*160)
        return dict(t=G.time(),U=U,O=O,T=[1 if struct.unpack_from('<I',d,64*i)[0]&4 else 0 for i in range(160)])
    def key(s,k,down):subprocess.run(['xdotool','keydown' if down else 'keyup',k])
    def shot(s,f):subprocess.run(['import','-window','root','-crop','640x400+192+240','+repage',f])
    def over(s):return s.p.poll() is not None
    def close(s):s.p.kill();s.p.wait();import shutil;shutil.rmtree(s.tmp,ignore_errors=True)
K={'Left':'ArrowLeft','Right':'ArrowRight','Up':'ArrowUp','Down':'ArrowDown','comma':'Comma','period':'Period','space':'Space','Return':'Enter','backslash':'Backslash','slash':'Slash','BackSpace':'Backspace'}
class Ours:
    def __init__(s):
        import importlib.util,http.server,re
        sp=importlib.util.spec_from_file_location('take',HERE+'/take.py');T=importlib.util.module_from_spec(sp);sp.loader.exec_module(T)
        g=GAME;T.Handler.game=g;v=http.server.ThreadingHTTPServer(('127.0.0.1',0),T.Handler);threading.Thread(target=v.serve_forever,daemon=True).start()
        s.pw=T.sync_playwright().start();b=s.pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']);p=s.pg=b.new_page(viewport={'width':640,'height':480})
        s.bad=[];p.on('pageerror',lambda e:s.bad.append(str(e)[:300]));p.goto('http://127.0.0.1:%d/mw2/index.html'%v.server_address[1]);p.evaluate(T.LOAD,[n for n in os.listdir(g) if re.search(r'\.(prj|mw2|bwd)$',n,re.I)])
        p.evaluate('()=>MWLAB.shell.close()');p.evaluate("([id,lv,un])=>{MWLAB.launch(id,lv,{star:[{file:'strmcrow',design:'STM01STD',pilot:'DDD'}]});MWLAB.sim.vary({cool:false,unhurt:!!un,endless:false,soft:false});window.S0=MWLAB.sim}",[ID,LV,UNHURT])
    def state(s):return {k:v for k,v in s.pg.evaluate("""()=>{const s=MWLAB.sim||window.S0,O={};(s.orders.stars[0].list||s.orders.stars[0]).forEach(e=>O[e.i]=e.state);
      return {t:s.time/182,over:s.over&&s.over.how,T:s.things.map(q=>q.dead?1:0),U:s.units.map(u=>({x:u.x,y:u.y+u.B.hipY,z:u.z,h:u.heading,dead:!!u.dead||!!u.gone,power:u.power,hp:u.sections.map(q=>Math.max(0,q.armour)+Math.max(0,q.rear)+Math.max(0,q.internal)),heat:u.heat,sp:u.speed,twist:u.twist,tilt:2*u.tilt,v:[u.vx||0,u.vy||0,u.vz||0],W:u.i?[]:u.weapons.map(w=>w.out?9:s.time<w.ready?1:0),types:u.weapons.map(w=>w.rule.type)})),O}}""").items()}
    def key(s,k,down):
        k=K.get(k,k);k='Digit'+k if k.isdigit() else 'Key'+k.upper() if len(k)==1 else k;(s.pg.keyboard.down if down else s.pg.keyboard.up)(k)
    def shot(s,f):
        from PIL import Image
        s.pg.screenshot(path=f);Image.open(f).convert('RGB').resize((640,400),Image.BOX).save(f)
    def over(s):return False
    def close(s):print('page errors',s.bad)
way=subprocess.Popen(['node',HERE+'/way.js',FILE],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
F=json.loads(way.stdout.readline())
def route(a,b,near=1500,avoid=None):
    way.stdin.write(json.dumps({'from':a,'to':b,'near':near,'avoid':avoid})+'\n');way.stdin.flush();return json.loads(way.stdout.readline())['path']
g=Orig() if SIDE=='orig' else Ours()
snap=None;hits=[];oldhp={};blow=open(OUT+'/blows.txt','w');held=set();log=open(OUT+'/log.txt','w')
def say(*a):
    q=' '.join(map(str,a));print(q,flush=True);log.write(q+'\n');log.flush()
def hold(want):
    for k in held-want:g.key(k,False)
    for k in want-held:g.key(k,True)
    held.clear();held.update(want)
def tap(k,s=.09):g.key(k,True);time.sleep(s);g.key(k,False)
FPS=float(os.environ.get('FPS','36'));TW,TI=(6*FPS,8*FPS) if SIDE=='orig' else (120,160)
last={};wasdead={};thr=None;path=[];pathto=None;pathat=-99;nextlog=0;hitat=0;run=0;jam=[];shots=0;fired=0;n=0;stuck=[];back=0;grouped=False;res='time up';lasts=0;tq=None;tqt=0;wt=time.time()
def throttle(k):
    global thr
    if thr!=k:tap(k);thr=k
while True:
    try:S=g.state()
    except Exception as e:
        res='the game has ended itself (%s)'%type(e).__name__;break
    t=S['t'];U=S['U'];me=U[0];O={int(a):b for a,b in S['O'].items()}
    if t!=tq:tq=t;tqt=time.time()
    elif time.time()-tqt>12:res='clock stands still';break
    for o,v in ((int(a),b) for a,b in list(O.items())):
        if last.get(o)!=v:
            if o in last and v in(5,6):snap=(t+.7,o)
            if o in last or v not in(0,1,2,3):say('%.1f'%t,'order',o,F['orders'][o]['text'].strip()[:40],last.get(o),'->',v)
            last[o]=v
    for k,u in enumerate(U):
        if u and u['dead'] and not wasdead.get(k):wasdead[k]=1;say('%.1f'%t,'dead',k,F['units'][k]['name'] if k<len(F['units']) else '')
    # every blow: who lost what where
    for k,u in enumerate(U):
        if u and k in oldhp and u['hp']!=oldhp[k][0]:
            if k:hitat=t
            hits.append((round(t,2),k,[round(b-a,1) for a,b in zip(u['hp'],oldhp[k][0])],round(math.hypot(u['x']-me['x'],u['z']-me['z'])/100)))
            blow.write(json.dumps(hits[-1])+'\n');blow.flush()
        if u:oldhp[k]=(list(u['hp']),)
    if t>=nextlog:
        nextlog=t+10;say('%.1f'%t,'me %d,%d h%d hp %d heat %d st%d sp %.1f tw%d ti%d'%(me['x']/100,me['z']/100,me['h']%360,sum(me['hp']),me['heat'],me['power'],me['sp'],me['twist'],me['tilt']),'secs '+'/'.join('%d'%a for a in me['hp']),' '.join('%d:%d,%d/%d'%(k,u['x']/100,u['z']/100,sum(u['hp'])) for k,u in enumerate(U) if u and k and not u['dead'])[:260],'picture %04d'%shots)
        g.shot(OUT+'/%04d.png'%shots);shots+=1
    must=[o for o in F['orders'] if o['must'] and o['kind']!=0x100000 and o['i'] in O]
    done=[O[o['i']]==5 for o in must]
    end=[o['kind'] for o in F['orders'] if o['kind'] in(65536,131072) and O.get(o['i'])==5]
    if snap and t>snap[0]:g.shot(OUT+'/order%s.png'%snap[1]);snap=None
    if end:res='won' if 65536 in end else 'lost';break
    if S.get('over') or any(O[o['i']]==6 for o in must) or all(done) or me['dead'] or t>END or g.over():
        res=str(S.get('over') or ('lost' if any(O[o['i']]==6 for o in must) else 'won' if all(done) else 'dead' if me['dead'] else 'time up'));break
    if t<9 or me['power'] not in(0,):hold(set());time.sleep(.1);continue
    if not grouped:tap('backslash');grouped=True
    # what to do: the orders that are open, those asked for first
    need=set(FIRST)
    def dig(o):
        for q in o['needs']:
            if q not in need and F['orders'][q]['kind'] in(2,8,0x100):need.add(q)
            if q not in seen:seen.add(q);dig(F['orders'][q])
    seen=set()
    for o in must:
        if O[o['i']] not in(5,6):dig(o)
    best=None
    for o in F['orders']:
        if O.get(o['i'])!=3 or o['kind'] not in(2,8,0x100) or not(o['must'] or o['i'] in need):continue
        r=FIRST.index(o['i']) if o['i'] in FIRST else 50+(0 if o['kind']!=0x100 else 10)+(0 if o['must'] else 3)
        for q in o['targets']:
            if 'mech' in q:
                u=U[q['mech']]
                if not u or u['dead']:continue
                p=[u['x'],u['y'],u['z']]
            else:
                p=q['pos']
                if 'thing' in q and q['thing']<len(S['T']) and S['T'][q['thing']]:continue
                if not p:continue
            d=math.hypot(p[0]-me['x'],p[2]-me['z']);c=(r,d)
            if best is None or c<best[0]:best=(c,o,q,p,d)
    foe=None
    for k,u in enumerate(U):
        if not u or not k or u['dead'] or F['units'][k]['side']!=1 or u['power'] not in(0,):continue
        d=math.hypot(u['x']-me['x'],u['z']-me['z'])
        if d<60000 and (foe is None or d<foe[1]):foe=(k,d,u)
    aim=None;goal=None;blocked=t<back+3
    if best and best[1]['kind']==2 and best[4]<70000:aim=best[3];k=best[2].get('mech');v=U[k]['v'] if k is not None else [0,0,0];goal=best[3];near=9000 if k is not None else 15000
    elif best:goal=best[3];v=[0,0,0];near=0
    if foe and (aim is None or foe[1]<.6*best[4]) and (foe[1]<35000):aim=[foe[2]['x'],foe[2]['y'],foe[2]['z']];v=foe[2]['v']
    want=set();H=me['h'];sight=H+me['twist']
    if aim:
        dx,dz=aim[0]-me['x'],aim[2]-me['z'];d=math.hypot(dx,dz);tm=d/300;dx+=v[0]*tm;dz+=v[2]*tm
        ey=wrap(math.degrees(math.atan2(dx,dz))-sight);ep=math.degrees(math.atan2(aim[1]+(150 if best and 'mech' in best[2] or foe else 0)-me['y']-250,d))-me['tilt']
        lim=max(1.2,math.degrees(math.atan2(260,d)))
        if abs(ey)>.6*lim:
            tw=me['twist']+ey
            if abs(tw)<60:want.add('period' if ey>0 else 'comma')
        if abs(ep)>.6*lim and abs(ey)<30:want.add('Down' if ep>0 else 'Up')
        if abs(ey)<lim and abs(ep)<lim*1.3 and d<45000 and me['heat']<50:
            n+=1
            if n%3:want.add('space')
        fine=max(abs(ey),abs(ep))<5
    else:
        fine=False
        if abs(me['twist'])>3:tap('slash')
    # walking
    if goal is not None:
        d=math.hypot(goal[0]-me['x'],goal[2]-me['z'])
        if d>near:
            if pathto is None or math.hypot(goal[0]-pathto[0],goal[2]-pathto[2])>4000 or t-pathat>25 or not path:
                path=route([me['x'],me['y']-F['units'][0]['hip'],me['z']],goal,max(1000,near*.7));pathto=goal;pathat=t
            while len(path)>1 and math.hypot(path[0][0]-me['x'],path[0][2]-me['z'])<1500:path.pop(0)
            q=path[0] if path else goal;to=math.degrees(math.atan2(q[0]-me['x'],q[2]-me['z']));e=wrap(to-H)
            sp='0' if abs(e)<35 else '4' if abs(e)<80 else '1'
        else:
            # beside the target: go round it
            to=math.degrees(math.atan2(goal[0]-me['x'],goal[2]-me['z']))+(75 if d<near*.8 else 60);e=wrap(to-H);sp='6'
        if best[1]['kind']==2 and 'mech' not in best[2] and d<=near:sp='1';e=wrap(math.degrees(math.atan2(dx,dz))-H) if aim else 0
        # in a fight the legs face the mech shot at: the body turns only so far
        if aim and foe and foe[1]<30000 and best[1]['kind']==2:
            dd=math.hypot(aim[0]-me['x'],aim[2]-me['z']);clear=not blocked
            if clear:
                e=wrap(math.degrees(math.atan2(dx,dz))-H);sp='0' if dd>14000 and abs(e)<40 else '3' if dd>5000 and abs(e)<40 else '1'
        # nothing hit for a while (a hill between, or standing on a ledge): walk on a stretch, then fight again
        if not foe or foe[1]>30000:hitat=t
        if foe and foe[1]<35000 and (t-hitat>20 or len(jam)>2) and t>run+12:run=t+12;jam=[];back=0;runto=H+(0 if n%2 else 90);say('%.1f'%t,'no hits, walking on')
        if t<run and foe and best[1]['kind']==2:e=wrap(runto-H);sp='0' if abs(e)<35 else '4'
        if t<run+1:hitat=max(hitat,t-8)
        if t<back and t>run:sp='6';e=60
        elif abs(e)>4:want.add('Right' if e>0 else 'Left')
        throttle(sp)
        if best[1]['kind']==8 and d<8000 and t-lasts>4:lasts=t;tap('q');tap('i')
        stuck.append((t,me['x'],me['z']));stuck=[a for a in stuck if t-a[0]<6]
        if len(stuck)>10 and t>run and t-stuck[0][0]>5 and sp!='1' and math.hypot(me['x']-stuck[0][1],me['z']-stuck[0][2])<250 and t>back+4:back=t+3;jam=[a for a in jam if t-a<40]+[t];stuck=[];path=[];say('%.1f'%t,'stuck, turning')
        if t<back:want.add('Right')
    else:throttle('1')
    # the body swings faster the longer a key is held: each stroke is as long as its angle needs
    aimk=want&{'comma','period','Up','Down'};want-=aimk
    fineturn=want&{'Left','Right'} if goal is not None and abs(e)<9 else set()
    hold(want|aimk)
    t1=time.time();off=[]
    if aim:
        if aimk&{'comma','period'}:off.append((min(.3,math.sqrt(2*abs(ey)*.8/TW)),aimk&{'comma','period'}))
        if aimk&{'Up','Down'}:off.append((min(.3,math.sqrt(2*abs(ep)*.8/TI)),aimk&{'Up','Down'}))
    if fineturn:off.append((.05,fineturn))
    for w,ks in sorted(off,key=lambda a:a[0]):
        time.sleep(max(0,t1+w-time.time()));hold(set(held)-ks)
    time.sleep(.09 if off else .06)
try:hold(set())
except Exception:pass
for k in range(int(os.environ.get('TAIL','24'))):
    try:g.shot(OUT+'/end%02d.png'%k)
    except Exception:pass
    time.sleep(1)
try:
    S=g.state();say('last','%.1f'%S['t'],'orders',S['O'],S.get('over'))
except Exception as e:pass
say('RESULT',SIDE,FILE,res,'%.0f s of the mission, %.0f s of the clock'%(t,time.time()-wt),'me hp',int(sum(me['hp'])),'killed',sorted(wasdead))
g.close();way.kill()
