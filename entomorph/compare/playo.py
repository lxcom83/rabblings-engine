# playo.py W[,W..] S : the made-up player in the original; dumps after every K-th part
import sys;sys.path.insert(0,'/root/t')
import orig as o,json,time,subprocess
W=json.load(open('/tmp/sw/where.json'));S=sys.argv[2];K=int(sys.argv[3]) if len(sys.argv)>3 else 4;only=[int(x) for x in sys.argv[4].split('-')] if len(sys.argv)>4 else None
o.lock();o.nofade();o.free();mode=o.s16(0x472fb4)
for w in map(int,sys.argv[1].split(',')):
    L=json.load(open(f'/tmp/pl/i{w}_{S}.json'));WF=f'/tmp/pl/w{w}_{S}.json';import os;x,y=json.load(open(WF)) if os.path.exists(WF) else W[str(w)];a,h=o.travel(w,x,y);o.wipeplay();import os;BF=f'/tmp/pl/b{w}_{S}.json';o.bag(json.load(open(BF)) if os.path.exists(BF) else []);o.story(f'/tmp/pl/g{w}_{S}.json');out={'hero':h,'x':x,'y':y,'w':w,'mode':mode,'at':{}};t=time.time();o.talks.clear();out['at'][-1]=o.dump()
    for i,(n,k,b,mx,my,*ex) in enumerate(L):
        if only and i>only[1]: break
        fine=only and only[0]<=i<=only[1]
        AF=f'/tmp/pl/g{w}_{S}.json' # ACT
        if os.path.exists(AF):
            AJ=json.load(open(AF))
            if AJ.get('put')==i: o.call(0x42cbee,8,AJ['x'],AJ['y'])
            if AJ.get('act')==i: o.call(0x42fb4f,AJ['thing'],24,1,AJ['file'],0,AJ['entry'])
        def put():
            o.held(k);o.buttons(b);o.mouse(mx,my);o.script(ex[1] if len(ex)>1 else [])
            if ex and ex[0]: o.key(ex[0])
        if fine:
            put()
            for j in range(n):
                o.step(1);out['at'][f'{i}.{j+1}']=o.dump()
        else:
            put()
            if len(ex)>2 and ex[2]:
                import threading
                def shoot():
                    for q in list(ex[2]):
                        t0=time.time()
                        while o.u32(o.V+0x70)!=q and time.time()-t0<1.5: time.sleep(.001)
                        o.shot(f'/tmp/pl/p{w}_{S}_{i}_{q}o.png')
                        o.hold(ex[2][ex[2].index(q)+1] if q!=ex[2][-1] else 0)
                o.hold(ex[2][0]);T=threading.Thread(target=shoot);T.start()
            if not o.step(n): print("STOPPED",w,i);o.shot("/tmp/x.png");sys.exit(3)
        if not only and (i%K==K-1 or i==len(L)-1): out['at'][i]=o.dump()
    o.held(0);o.buttons(0);o.shot(f'/tmp/pl/o{w}_{S}.png');out['talks']=len(o.talks)
    json.dump(out,open(f'/tmp/pl/{w}_{S}{"f" if only else ""}.json','w'));print(w,out['talks'] or '',round(time.time()-t,1),o.s16(0x461e0b),end='; ',flush=True)
