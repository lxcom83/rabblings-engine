"""Reads what the original keeps about its mechs while it runs in DOSBox on this machine (Linux; the same user must have
started DOSBox): python3 original.py PID  prints them once a second. Addresses are those of MW2.EXE, version 1.0,
and of the MW2.EXE of Ghost Bear's Legacy: which of the two runs is found by itself. Reads only."""
import re,struct,sys,time
# a string in the program, the pointer to it, the clock, how many units, their list, the first star's orders, the things; how much further on the later fields of a mech lie
MAPS=[dict(text=0x9145c,link=0x97bac,time=0x9581c,count=0x961c8,units=0xf8a40,orders=0xa5750,things=0xf4ac0,more=0),
      dict(text=0xa14f4,link=0xa84ec,time=0xa5c44,count=0xa6658,units=0x10a390,orders=0xb70a0,things=0x106410,more=4)]
class Game:
    def __init__(s,pid):
        s.f=open('/proc/%d/mem'%pid,'rb',0);s.base=None
        for l in open('/proc/%d/maps'%pid):
            m=re.match(r'(\w+)-(\w+) rw',l)
            if not m:continue
            a,b=int(m[1],16),int(m[2],16)
            if b-a<16<<20 or b-a>400<<20:continue
            s.f.seek(a)
            try:d=s.f.read(b-a)
            except OSError:continue
            for q in re.finditer(rb'Enemy power-up detected\0',d):
                s.hits=getattr(s,'hits',[])+[(a,q.start())]
        s.ram=None
    def pick(s):
        # the relocated pointer to that string tells where the image sits in the machine's memory
        for a,o in s.hits:
            for A in MAPS:
                img=a+o-A['text'];s.f.seek(img+A['link']);b=s.f.read(4);p=struct.unpack('<I',b)[0] if len(b)==4 else 0
                if 0<p-A['text']<0x4000000 and not (p-A['text'])&0xfff:
                    s.A=A;s.img=img;s.delta=p-A['text'];s.ram=a+o-p;return True
        return False
    def g(s,off,n=4):s.f.seek(s.img+off);return s.f.read(n)      # by address in the program
    def i(s,off):return struct.unpack('<i',s.g(off))[0]
    def m(s,p,n=4):s.f.seek(s.ram+p);return s.f.read(n)          # by pointer
    def mi(s,p):return struct.unpack('<i',s.m(p))[0]
    def time(s):return s.i(s.A['time'])/182
    def units(s):
        out=[]
        for k in range(s.i(s.A['count']) if 0<s.i(s.A['count'])<200 else 0):
            p=s.i(s.A['units']+4*k)
            if not p:out.append(None);continue
            u=s.mi(p+0x20);o={'k':k,'p':p,'kind':s.mi(p),'star':s.mi(p+8),'x':s.mi(p+0x50),'y':s.mi(p+0x54),'z':s.mi(p+0x58),'h':s.mi(p+0x60)/65536}
            if u:w=u+s.A['more'];o.update(u=u,state=s.mi(w+0xa0),v=(s.mi(w+0xf4)/65536,s.mi(w+0xf8)/65536,s.mi(w+0xfc)/65536),sp=s.mi(u+0x2c)/65536,fuel=s.mi(w+0xc0),heat=s.mi(w+0x98)/65536,hip=s.mi(w+0xcc),r=s.mi(w+0xe8))
            out.append(o)
        return out

if __name__=='__main__':
    G=Game(int(sys.argv[1]))
    if not G.pick():sys.exit('no mission is running in there')
    while True:
        print('%.1f s'%G.time(),*['%d: %d %d %d, %d degrees, heat %.1f'%(u['k'],u['x'],u['y'],u['z'],u['h'],u.get('heat',0)) for u in G.units() if u],sep='\n  ');time.sleep(1)
