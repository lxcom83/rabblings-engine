# saveo.py FILE OUT INPUTS [SAVE]: the original takes up a saved game (SAVEn.DAT), then plays the made-up inputs; what it holds goes to OUT. With SAVE it saves at the end, to that file
import sys,json,time,shutil;sys.path.insert(0,'/root/t')
import orig as o
F,OUT,IN=sys.argv[1:4];o.lock();o.nofade();o.free();R='/root/ento/run/SAVE0.DAT'
o.held(0);o.buttons(0);o.mouse(320,210);o.w(o.V+0x54,o.p32(5000));o.call(0x4333bb);shutil.copy(F,R)
print('read',o.call(0x4235c9,0,0x270f,limit=8));o.call(0x41f2ab,limit=8);o.call(0x41ca28,1,limit=8);o.w(0x472fe8,b'\1\0');o.w(o.V+0x54,o.p32(60));o.seed(12345)
L=json.load(open(IN));D={'mode':o.s16(0x472fb4),'at':{}};o.talks.clear();D['at'][-1]=o.dump()
for i,(n,k,b,mx,my,*ex) in enumerate(L):
    o.held(k);o.buttons(b);o.mouse(mx,my);o.script([])
    import os;A,B=map(int,os.environ.get('FINE','999-999').split('-'))
    if A<=i<=B:
        for j in range(n):
            o.step(1);D['at']['%d.%d'%(i,j+1)]=o.dump()
    elif not o.step(n):print('STOPPED',i);sys.exit(3)
    if i%2 or i==len(L)-1:D['at'][i]=o.dump()
o.held(0);o.buttons(0);D['talks']=len(o.talks);json.dump(D,open(OUT,'w'))
if len(sys.argv)>4:o.call(0x4227bb,0,0);shutil.copy(R,sys.argv[4])
print('done',o.s16(0x461e0b))
