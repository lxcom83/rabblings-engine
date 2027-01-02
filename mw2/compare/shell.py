"""The original's front end, walked by a list of steps, with the log of what it plays: shell.py mw2|gbl STEPS OUT
Steps, one a line: wait SECONDS, key NAMES, type WORD, move X Y, click X Y, shot NAME (640 x 480). The log is whole only when the last steps leave
the game by its own menu (key Escape, click 320 322, key y). Needs DOSBox, xdotool, ImageMagick and a display."""
import sys,os,time,shutil,subprocess,tempfile,re,json,atexit
gk,steps,out=sys.argv[1:4];os.makedirs(out,exist_ok=True)
HERE=os.path.dirname(os.path.abspath(__file__))+'/';ENGINE=os.path.abspath(HERE+'../..')
MW2_DIR=os.environ.get('MW2_DIR','');GBL_DIR=os.environ.get('GBL_DIR','')   # the player's own two games; SND_DIR: a SND folder set up for a Sound Blaster, with SAMPLE.AD
SND_DIR=os.environ.get('SND_DIR',(GBL_DIR or MW2_DIR)+'/SND')
SRC={'mw2':MW2_DIR,'gbl':GBL_DIR}[gk];tmp=tempfile.mkdtemp(prefix='mw2sh-');gd=tmp+'/game'
shutil.copytree(SRC,gd,ignore=shutil.ignore_patterns('CDImages'))
for n in ('DIG.INI','MDI.INI'):
    shutil.copy(SND_DIR+'/'+n,gd+'/SND/'+n)
for n in ('SAMPLE.AD','SAMPLE.OPL'):os.path.exists(SND_DIR+'/'+n) and shutil.copy(SND_DIR+'/'+n,gd+'/'+n)
subprocess.run(['chmod','-R','u+w',gd])
base='[sdl]\noutput=surface\nautolock=false\n[dosbox]\nmemsize=32\nmachine=svga_s3\n[cpu]\ncore=dynamic\ncputype=pentium_slow\ncycles=fixed 40000\n[sblaster]\nsbtype=sb16\n[joystick]\njoysticktype=none\n'
cd='imgmount d "'+GBL_DIR+'/CDImages/GBL.CUE" -t cdrom\n' if gk=='gbl' else ''
exe=os.environ.get('EXE','GBL.EXE' if gk=='gbl' else 'MECH2.EXE')
open(tmp+'/d.conf','w').write(base+'[autoexec]\nmount c '+gd+'\n'+cd+'c:\nset AIL_DEBUG=c:\\ail.log\n'+exe+'\n')
p=subprocess.Popen(['dosbox','-conf',tmp+'/d.conf'],env=dict(os.environ,SDL_AUDIODRIVER='dummy'),stdout=open(tmp+'/l','w'),stderr=subprocess.STDOUT)
atexit.register(lambda:p.poll() is None and p.kill());t0=time.time();time.sleep(4)
sh=lambda *a:subprocess.run(['xdotool',*map(str,a)],capture_output=True,text=True).stdout.strip()
W=sh('search','--name','DOSBox').split('\n')[0];sh('windowfocus',W)
marks=[]
def size():
    try:return os.path.getsize(gd+'/AIL.LOG')
    except OSError:return 0
for l in open(steps):
    q=l.split()
    if not q or q[0][0]=='#':continue
    c=q[0];marks.append((size(),round(time.time()-t0,1),l.strip()))
    if c=='wait':time.sleep(float(q[1]))
    elif c=='key':
        for k in q[1:]:sh('keydown',k);time.sleep(.12);sh('keyup',k);time.sleep(.2)
    elif c=='type':
        for k in q[1]:sh('keydown',k);time.sleep(.08);sh('keyup',k);time.sleep(.08)
    elif c=='move':sh('mousemove','--window',W,q[1],q[2])
    elif c=='click':sh('mousemove','--window',W,q[1],q[2]);time.sleep(.4);sh('mousedown',1);time.sleep(.12);sh('mouseup',1)
    elif c=='shot':subprocess.run(['import','-window',W,out+'/'+q[1]+'.png'])
p.kill();time.sleep(.5)
L=open(gd+'/AIL.LOG','rb').read() if os.path.exists(gd+'/AIL.LOG') else b'';open(out+'/ail.log','wb').write(L);p.kill();json.dump(marks,open(out+'/marks.json','w'))
shutil.rmtree(tmp,ignore_errors=True)
subprocess.run(['python3','-I',HERE+'shell_log.py',out])
