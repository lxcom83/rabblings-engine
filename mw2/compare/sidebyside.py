"""One scene walked in one of the two games, with all it sounds: sidebyside.py orig|ours SCENE.sc mw2|gbl FILE ID OUT
OUT/sounds.json holds what was heard and when; soundlists.py sets two of them side by side. See README.md."""
import sys,os,re,json,time,struct,subprocess
import numpy as np
side,scene,gk,F_,I_,out=sys.argv[1:7]
os.makedirs(out,exist_ok=True)
HERE=os.path.dirname(os.path.abspath(__file__))+'/';ENGINE=os.path.abspath(HERE+'../..')
MW2_DIR=os.environ.get('MW2_DIR','');GBL_DIR=os.environ.get('GBL_DIR','')   # the player's own two games; SND_DIR: a SND folder set up for a Sound Blaster, with SAMPLE.AD
SND_DIR=os.environ.get('SND_DIR',(GBL_DIR or MW2_DIR)+'/SND')
GD={'mw2':MW2_DIR,'gbl':GBL_DIR}[gk];os.environ['GAME']=GD
if gk=='gbl':os.environ.setdefault('CD',GBL_DIR+'/CDImages/GBL.CUE')
os.environ.setdefault('CY','fixed 60000')
P=HERE;sys.path.insert(0,P);sys.argv=['play.py',side,F_,I_,out,'900'];__file__=P+'play.py'
src=open(P+'play.py').read();src=src[:src.index('way=subprocess')]
src=src.replace("%sc:\nMW2.EXE","%sc:\nset AIL_DEBUG=c:\\\\ail.log\nMW2.EXE").replace("[cpu]\n","[sblaster]\nsbtype=sb16\n[cpu]\n")
src=src.replace("f=gd+'/MW2DIF.CFG'","[shutil.copy(SND_DIR+'/'+n,gd+'/SND/'+n) for n in('DIG.INI','MDI.INI')];[os.chmod(gd+'/SND/'+n,0o644) for n in('DIG.INI',)];os.environ.get('STAR') and shutil.copy(os.environ['STAR'],gd+'/USERSTAR.BWD');[shutil.copy(SND_DIR+'/'+n,gd+'/'+n) for n in('SAMPLE.AD','SAMPLE.OPL') if os.path.exists(SND_DIR+'/'+n)];f=gd+'/MW2DIF.CFG'")
src=src.replace("SDL_AUDIODRIVER='dummy'","SDL_AUDIODRIVER=os.environ.get('SDLA','dummy')")
HOOK="""let v;Object.defineProperty(window,'RabMixer',{configurable:true,get:()=>v,set(x){const c=x.create;x.create=o=>{const m=c(o),p=m.play;m.unlock();window.SL=[];m.play=(k,q)=>{const r=p.call(m,k,q);window.SL.push([window.MWLAB&&MWLAB.sim?MWLAB.sim.time/182:0,String(k).replace('mw2:',''),q&&q.vol==null?1:q.vol,!!(q&&q.loop),q&&q.pan!=null?Math.round((q.pan+1)*64):64]);return r};return m};v=x}})"""
if os.environ.get('MATES'):src=src.replace("pilot:'DDD'}]","pilot:'DDD'},{file:'strmcrow',design:'STM01STD',pilot:'DDD'},{file:'strmcrow',design:'STM01STD',pilot:'DDD'}],form:'echelonl'")
src=src.replace("s.bad=[];","s.bad=[];p.add_init_script(HOOK);").replace("'--no-sandbox'","'--no-sandbox','--autoplay-policy=no-user-gesture-required'")
if os.environ.get('DESIGN'):src=src.replace("file:'strmcrow',design:'STM01STD'","file:'%s',design:'%s'"%tuple(os.environ['DESIGN'].split(':')))
exec(compile(src,'play','exec'))
IDS=json.loads(subprocess.run(['node','-e',"const X=require('./world.js');console.log(JSON.stringify(Object.fromEntries(X.P.list('SNDS').map(e=>[e.id,e.file.replace(/\\.\\w+$/,'')]))))"],cwd=HERE,capture_output=True,text=True,check=True).stdout)
g=Orig() if side=='orig' else Ours()
marks=[];t0w=time.time()
def now():return g.G.time() if side=='orig' else g.pg.evaluate('()=>MWLAB.sim?MWLAB.sim.time/182:-1')
def step(name,shot=False):
    marks.append((now(),name))
    if shot:g.shot(out+'/%s.png'%re.sub(r'\W+','_',name))
K.update({'grave':'Backquote','KP_Home':'Numpad7','KP_Insert':'Numpad0','Shift_L':'ShiftLeft','Control_L':'ControlLeft','Alt_L':'AltLeft','apostrophe':'Quote','semicolon':'Semicolon','Escape':'Escape','minus':'Minus','equal':'Equal','BackSpace':'Backspace'}) if side!='orig' else 0
def tap(k,s=.12):g.key(k,True);time.sleep(s);g.key(k,False)
def until(t):
    while now()<t:time.sleep(.05)
def me():return [u for u in g.G.units() if u and u['star']==0][0]
def poke(p,v,n=4):
    w=open('/proc/%d/mem'%g.p.pid,'r+b',0);w.seek(g.G.ram+p);w.write(struct.pack({4:'<i',2:'<h',1:'<b'}[n],int(v)))
def units():
    if side=='orig':return [dict(i=u['k'],star=u['star'],x=u['x'],y=u['y']-u.get('hip',0),z=u['z'],h=u['h']) for u in g.G.units() if u]
    return g.pg.evaluate("()=>MWLAB.sim.units.filter(u=>!u.gone).map(u=>({i:u.i,star:u.star,x:u.x,y:u.y,z:u.z,h:u.heading,dead:u.dead}))")
def tele(x,z,h,y=None):
    'puts the player somewhere; y None keeps his height'
    if side=='orig':
        u=me();poke(u['p']+0x60,h*65536);poke(u['p']+0x50,x);poke(u['p']+0x58,z)
        if y is not None:poke(u['p']+0x54,y+u['hip'])
    else:g.pg.evaluate("([x,z,h,y])=>{const u=MWLAB.sim.player;u.x=x;u.z=z;u.heading=h;if(y!=null)u.y=y;}",[x,z,h,y])
def orig_sounds():
    p=g.tmp+'/game/AIL.LOG';L=open(p,'rb').read().decode('latin1').split('\n');T=lambda s:(lambda q:int(q[1])*3600+int(q[2])*60+float(q[3]))(re.match(r'\[(\d+):(\d+):([\d.]+)\]',s))
    sid={};ev=[];mark={}
    for l in L:
        m=re.match(r'\[(\d+:\d+:[\d.]+)\] (AIL_\w+)\((.*)\)',l)
        if not m:continue
        t=T(l);f=m[2];a=m[3].split(',')
        if f=='AIL_set_sample_user_data' and a[1]=='3' and a[2]!='0' and a[0] in mark:ev.append([t+.001,a[2],'after',None,None])
        elif f=='AIL_set_sample_user_data' and a[1]=='1' and a[0] in mark and t-mark[a[0]][0]<.02 and mark[a[0]][1]==a[2]:pass
        elif f=='AIL_set_sample_user_data' and a[1]=='1':sid[a[0]]=a[2];mark[a[0]]=[t,a[2],None,None,None,False];ev.append(mark[a[0]])
        elif f=='AIL_allocate_file_sample':pass
        elif f.startswith('AIL_set_sample') and a[0] in mark:
            q=mark[a[0]]
            if f.endswith('volume') and q[2] is None:
                q[2]=int(a[1])
                if t-q[0]>.02 and q[1]!='LOOP':q[0]=t
            if f.endswith('pan') and q[3] is None:q[3]=int(a[1])
            if f.endswith('playback_rate') and t-q[0]<.3 and (q[4] is None or not q[5]):q[4]=int(a[1]);q[5]=q[4]!=11025 or q[2] is not None
        elif f.startswith('AIL_') and ('sequence' in f) and f in('AIL_start_sequence','AIL_init_sequence'):ev.append([t,f,None,None,None])
        elif f=='AIL_set_sample_loop_count':mark[a[0]]=[t,'LOOP',None,None,None,False];ev.append(mark[a[0]])
        elif f=='AIL_send_channel_voice_message' and a[2].startswith('0xE'):
            b=int(a[4],16)*128+int(a[3],16)
            if not ev or b!=OFF[1]:OFF[1]=b;ev.append([t,'hum bend',b,None,None])
        elif f=='AIL_redbook_play':ev.append([t,'CD '+m[3],None,None,None])
    return ev
def finish():
    if side=='orig':
        # the clock of the sound library against the game's
        time.sleep(1.5);ev=[[e[0],IDS.get(e[1],e[1]),e[2],e[3],e[4]] for e in orig_sounds()]
    else:ev=[[e[0],IDS.get(str(e[1]),str(e[1])),round(e[2]*100),e[4],"loop" if e[3] else ""] for e in g.pg.evaluate('()=>window.SL')]
    json.dump(dict(marks=marks,ev=ev),open(out+'/sounds.json','w'))
    A=[(t,1,'== '+n) for t,n in marks]+[(e[0]-OFF[0],0,'   %-10s vol %s pan %s rate %s'%tuple(e[1:5])) for e in ev];A.sort()
    with open(out+'/sounds.txt','w') as f:
        for t,_,s in A:f.write('%7.2f %s\n'%(t,s))
OFF=[.8]
OFF.append(-1) if len(OFF)<2 else 0
if side!='orig':OFF[0]=0
exec(compile(open(scene).read(),scene,'exec'))
finish()
if side=='orig':open(out+'/ail.log','wb').write(open(g.tmp+'/game/AIL.LOG','rb').read());g.close()
else:print('errors',g.bad)
os._exit(0)
