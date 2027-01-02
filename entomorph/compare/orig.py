import sys,struct,subprocess,time,json
sys.path.insert(0,'/root/t')
import mem
from mem import r,w,u32,s16,objs
V=0x464e00
def p32(v): return struct.pack('<I',v&0xffffffff)
syms={l.split()[2]:int(l.split()[0],16) for l in subprocess.run(['nm','/root/t/hook.o'],capture_output=True,text=True).stdout.split('\n') if l}
H=0x45fe00
def alloc(n): return call(IMP('GlobalAlloc'),0,0,0,0,n,0x40)
def IMP(name):
    f=open('/root/ento/run/PLAGUE.EXE','rb').read();pe=struct.unpack_from('<I',f,60)[0];b=0x400000;a=b+struct.unpack_from('<I',f,pe+128)[0]
    while 1:
        d=struct.unpack('<5I',r(a,20))
        if not d[3]: return None
        i=0
        while 1:
            t=u32(b+(d[0] or d[4])+4*i)
            if not t: break
            if t<0x80000000 and r(b+t+2,32).split(b'\0')[0]==name.encode(): return u32(b+d[4]+4*i)
            i+=1
        a+=20
def install2():
    a=alloc(24000);w(a,open('/root/t/hook2.bin','rb').read());w(V+0x80,p32(0)+p32(0));w(V+0x88,p32(a+1024));w(V+0x5c,p32(a));return a
def script(rows):
    rows=rows[:1140]
    if not rows: w(V+0x80,p32(0));return
    t=u32(V+0x88);w(t,p32(len(rows))+b''.join(p32(x) for q in rows for x in (list(q)+[0]*5)[:5]));w(V+0x80,p32(t))
def hold(n): w(V+0x84,p32(n))
def install():
    if u32(V+0x54)==0x1234567: pass
    w(H,open('/root/t/hook.bin','rb').read())
    w(V+0x54,p32(60))
    def jmp(at,to): w(at,b'\xe9'+p32(to-at-5))
    w(0x41d8b7,b'\xe8'+p32(H-0x41d8bc))
    jmp(0x45031c,H+syms['clk']);jmp(0x442405,H+syms['keys']);jmp(0x451d8c,H+syms['btn']);jmp(0x451c48,H+syms['mous'])
def lock():
    now=u32(V+0x40)
    w(V+0x44,p32(0));w(V+0x50,p32(1));time.sleep(.2)
talks=[]
def unlock(): w(V+0x50,p32(0))
def step(n,limit=30):
    c0=u32(V+0x4c);w(V+0x44,p32(n));t=time.time()
    last=(0,0);since=t;dn=False
    while u32(V+0x44): 
        time.sleep(.002);x=time.time()
        if x-t>limit or u32(V+0x70)>2000: return False
        l=u32(V+0x44)
        if l!=last: last=l;since=x
    w(V+0x54,p32(60))
    # wait until back at the hook
    while u32(V+0x4c)<c0+n:
        if time.time()-t>limit or u32(V+0x70)>2000: return False
        time.sleep(.002)
    return True
def call(fn,eax=0,edx=0,ebx=0,ecx=0,*st,limit=30):
    w(V+4,p32(fn)+p32(eax)+p32(edx)+p32(ebx)+p32(ecx)+p32(0)+p32(len(st))+b''.join(p32(x) for x in st));w(V,p32(1));t=time.time()
    while u32(V):
        time.sleep(.005)
        if time.time()-t>.8: w(V+0x54,p32(40));held(0x400);buttons(1);time.sleep(.06);held(0);buttons(0);time.sleep(.06);talks.append(-1)
        if time.time()-t>limit: return None
    return u32(V+0x18)
def key(c):
    h=u32(0x475f70);w(0x475e90+h*2,struct.pack('<h',c));w(0x475f70,p32((h+1)%20))
def held(k): w(V+0x60,p32(k))
def buttons(b): w(V+0x64,p32(b))
def mouse(x,y): w(V+0x68,p32(y)+p32(x))
def seed(v): w(0x476660,p32(v))
def stand():
    p=u32(0x472d24);h,W=s16(p),s16(p+2);st=s16(p+8);return [h,W,st,r(p+10,h*st).hex()]
def shut():
    # which cells of the map are not drawn now, a bit each
    m=u32(0x472d28);W,H=s16(m),s16(m+2);b=r(m+18,W*H*2);return [W,H,bytes(b[1::2]).translate(bytes(1 if i&128 else 0 for i in range(256))).hex()]
def dump(f=None):
    d={'hv':[s16(a) for a in (0x473014,0x473030,0x47301a,0x472fba,0x472fd6,0x47301e,0x47302e,0x472fb0,0x473002,0x472fb4)],'arr':r(u32(0x474d68),80).hex(),'world':s16(0x461e0b),'cam':[s16(0x47303e),s16(0x47303c)],'seed':u32(0x476660),'clock':u32(V+0x40),'loops':u32(V+0x4c),'now':u32(0x474d6c),'T':r(u32(0x474d3c),32000).hex(),'GF':r(u32(0x474d50),101).hex(),'GN':r(u32(0x474d4c),1600).hex(),'GL':r(u32(0x474d5c),800).hex(), 'stand':stand(),'shut':shut(),'objs':{i:[k,b.hex()] for i,(k,b) in objs().items()}}
    import os
    if os.environ.get('THING'):
        k=r(u32(0x474d3c)+32*int(os.environ['THING']),32);sl=struct.unpack_from('<h',k,24)[0];d['tk']=k.hex();d['tr']=r(0x472dac,130).hex();d['rt']=r(u32(0x474d38)+134*sl,134).hex() if 0<=sl<50 else ''
    if f: json.dump(d,open(f,'w'))
    return d
def shot(f):
    time.sleep(.12)
    subprocess.run(['import','-window','root','-crop','640x480+83+111','+repage',f],env={'DISPLAY':':5','PATH':'/usr/bin:/bin'})
def nofade():
    w(0x4574a5,bytes.fromhex('8b45d48945f090909090')[:7]); # start at the last step: mov eax,[ebp-2c]; mov [ebp-10],eax (6 bytes)+nop
    w(0x45754f,b'\x90\x90')
def fades():
    w(0x4574a5,bytes.fromhex('c745f000000000'));w(0x45754f,b'\x7e\xf6')
def setclock(c): w(0x4728c0,p32(c-u32(V+0x40)))
def wipe():
    call(0x4333bb);w(u32(0x474d50),bytes(101));w(u32(0x474d4c),bytes(0x640));w(u32(0x474d5c),bytes(800));w(u32(0x474d4c)+26,b'\x02\0')
def cleanhero():
    import os
    f='/tmp/sw/hero.hex'
    if not os.path.exists(f): open(f,'w').write(r(mem.obj(8),260).hex())
    h=bytearray(bytes.fromhex(open(f).read()))
    for o in (210,212,214): h[o:o+2]=b'\x0f\x27'
    h[216:218]=b'\0\0';h[12]=0;h[13]=0;h[56:60]=bytes(4);h[146:148]=h[150:152]=b'\x28\x23'; h[142:144]=b'\1\0'
    w(mem.obj(8),bytes(h))
def travel(W,x,y,sd=12345):
    n=35 if W!=35 else 2 # by way of a world that no run plays in: the one left last is remembered
    if s16(0x461e0b)!=n: call(0x4313c8,8,n,1024,1024,0,0,limit=8)
    for i,(k,b) in objs().items():
        if k==2 and int(i)!=8 and struct.unpack_from('<h',b,164)[0]==8: call(0x411034,mem.obj(int(i)));call(0x42acaf,int(i))
    call(0x421cf1,0);wipe();held(0);buttons(0);mouse(320,210)
    w(V+0x54,p32(5000));setclock(0);seed(sd);cleanhero();w(0x472e2a,b'\0\0');w(0x472fb8,b'\0\0');w(0x47302e,b'\0\0');hero=r(mem.obj(8),260).hex()
    a=call(0x4313c8,8,W,x,y,0,0,limit=8);w(V+0x54,p32(60));setclock(-1);return a,hero

def wipeplay():
    for a in (0x473002,0x47301a,0x473030,0x473014,0x472fba,0x472fd6,0x473034,0x47302e,0x47301e+0): 
        if a!=0x47301e: w(a,b'\0\0')
    w(0x472da0,b'\0'*4)

def bag(items):
    J=json.load(open('/tmp/sw/items.json'))
    for n,known,count,*lv in items:
        b=bytearray(bytes.fromhex(J[str(n) if str(n) in J else ('-5100' if -5200<=n<=-5100 else '-1416')]['rec'])[:168]);p=call(0x42a6ef,2,2,V+0x90);i=s16(V+0x90);struct.pack_into('<h',b,0,i);struct.pack_into('<hhh',b,50,1001,*struct.unpack_from('<hh',b,52));struct.pack_into('<hh',b,162,9999,9999)
        b[46]=b[46]&254|(0 if known else 1);struct.pack_into('<h',b,144,count);struct.pack_into('<h',b,136,n)
        if lv==[-7]: lv=[];w(mem.obj(8)+158,struct.pack('<h',5));w(mem.obj(8)+146,struct.pack('<h',2000))
        if lv: struct.pack_into('<h',b,118,lv[0]);w(mem.obj(8)+158,struct.pack('<hh',200,200))
        b[40:42]=b'\x10\0';w(p,bytes(b));call(0x434d58,i,8,1 if lv else 2 if -5200<=n<=-5100 else 0)
    if items and len(items[0])>3 and items[0][3]!=-7: call(0x442d24,mem.obj(8))
def free():
    hold(0);w(V+0x54,p32(60));t=time.time()
    while u32(V+0x70) and time.time()-t<20:
        k=u32(V+0x70)
        q=[[205,283,0],[205,283,1],[205,283,0],[468,338,0],[468,338,1],[468,338,0],[355,260,1],[355,260,0],[300,60,0,0,27]]+[[300,60,0]]*6
        script([[0,0,0]]*((k>>2)+2)+q*3);time.sleep(4)
    script([]);w(V+0x44,p32(0));time.sleep(.05);return u32(V+0x70)==0

def story(f):
    # the story's flags as asked, and one thing's own script changed to another
    import os
    if not os.path.exists(f): return
    J=json.load(open(f));w(u32(0x474d50),bytes.fromhex(J['flags']))
    if 'thing' in J:
        a=mem.obj(J['thing']);v=struct.unpack('<H',r(a+108,2))[0];w(a+108,struct.pack('<HH',(v&0xf000&~0x1000)|J['file'],J['entry']))
