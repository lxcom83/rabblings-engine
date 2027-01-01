"""Plays the showcase in a browser: every new module together.   python3 tests/showcase.py [folder for pictures]"""
import functools, http.server, os, sys, threading, struct
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));out=sys.argv[1] if len(sys.argv)>1 else None
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
bad=[]
def ok(c,m):
    print(('ok   ' if c else 'FAIL ')+m)
    if not c:bad.append(m)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']);g=b.new_page(viewport={'width':800,'height':520});errs=[];reqs=[]
    g.on('pageerror',lambda e:errs.append(str(e)[:300]));g.on('console',lambda m:errs.append(m.text[:300]) if m.type=='error' and 'favicon' not in m.text and '404' not in m.text else None);g.on('request',lambda r:reqs.append(r.url))
    g.goto('http://127.0.0.1:%d/showcase/index.html?still'%srv.server_port);g.wait_for_function('!!window.SHOW',timeout=30000)
    run=lambda n,js='':g.evaluate("([n,js])=>{const f=new Function(js);for(let i=0;i<n;i++){f();SHOW.frame(1/30);}}",[n,js])
    ok(all('127.0.0.1' in r or r.startswith('data:') or r.startswith('blob:') for r in reqs),'nothing is fetched from anywhere else')
    g.click('#go');ok(g.evaluate('SHOW.playing&&SHOW.MIX.has("fire")'),'walks in, with its sounds made')
    # draw once with the looks and once without
    draw="()=>{SHOW.V.renderer.render(SHOW.V.scene,SHOW.V.camera);const G=SHOW.V.renderer.getContext(),w=G.drawingBufferWidth,h=G.drawingBufferHeight,a=new Uint8Array(w*h*4);G.readPixels(0,0,w,h,G.RGBA,G.UNSIGNED_BYTE,a);let s=0,n=0,black=0;for(let i=0;i<a.length;i+=4*97){const v=a[i]+a[i+1]+a[i+2];s+=v;n++;if(v<6)black++;}return {mean:s/n/3,black:black/n,stats:SHOW.LK.stats};}"
    run(3);on=g.evaluate(draw);ok(25<on['mean']<200 and on['black']<.1,'the lit picture is neither black nor white (mean %d)'%on['mean']);ok(on['stats']['lights']>0,'lamps are lit')
    g.click('#looks');run(2);off=g.evaluate(draw);ok(25<off['mean']<230 and not g.evaluate('SHOW.LK.on'),'and it draws plainly with the looks off');g.click('#looks')
    # up the stairs with the keys the player has
    g.evaluate("SHOW.calm=true;SHOW.look(-9,4.2,3.4,0)");run(20);g.keyboard.down('w');run(50);g.keyboard.up('w');y=g.evaluate('[SHOW.me.x,SHOW.me.y,SHOW.me.z]');ok(y[1]>7,'walks up the stairs to the gallery (%.1f, %.1f, %.1f)'%tuple(y))
    g.evaluate("SHOW.look(-3,7.3,-9.5,2.2)");run(30);under=g.evaluate("SHOW.look(-3,4.2,-9.5,2.2)||0");run(30);ok(4<g.evaluate('SHOW.me.y')<4.5,'and stands under the gallery too')
    # creatures: from the floor above to the player below
    g.evaluate("SHOW.calm=false;SHOW.look(6,4.2,-.5,1);SHOW.mobs.forEach((m,i)=>{if(i!==4){m.b.warp(200+i*3,60,200);m.home={x:200,y:60,z:200};}else{m.b.warp(-9,7.2,-6);m.mood='hunt';m.t=60;}})")
    run(1);start=g.evaluate('SHOW.mobs[4].b.y');best=99
    for k in range(16):
        run(15,"SHOW.mobs[4].t=60");best=min(best,g.evaluate('Math.hypot(SHOW.mobs[4].b.x-SHOW.me.x,SHOW.mobs[4].b.z-SHOW.me.z)+Math.abs(SHOW.mobs[4].b.y-SHOW.me.y)'))
    ok(start>7 and best<1.8,'a scamp upstairs finds its way down to the player (gets within %.1f m)'%best)
    g.evaluate("SHOW.me.warp(1,4.2,3);SHOW.mobs[4].b.warp(1,4.2,-1);SHOW.mobs[4].mood='hunt';SHOW.calm=true");n0=g.evaluate('SHOW.mobs.length')
    for k in range(5):
        g.evaluate("(()=>{const m=SHOW.mobs[4]||{b:{x:0,z:0,y:4}};SHOW.yaw=Math.atan2(SHOW.me.x-m.b.x,SHOW.me.z-m.b.z);SHOW.pitch=-.14;SHOW.cast();})()");run(16)
    ok(g.evaluate("SHOW.mobs.some(m=>m.mood==='dead')"),'three bolts and it falls');run(260);ok(g.evaluate('SHOW.mobs.length')==n0-1,'and is cleared away')
    run(60);ok(g.evaluate("SHOW.balls.every(b=>isFinite(b.t.y)&&b.t.y>3)"),'the balls stay on the floor')
    g.evaluate("SHOW.look(14,-1,44,0)");run(40);ok(g.evaluate('SHOW.me.swimming'),'swims in the lake')
    for w in ['rain','snow','leaves','']:g.select_option('#wx',w);run(20);g.evaluate(draw)
    for h in [0,6,12,18.3]:g.evaluate('h=>{SHOW.K.hour=h}',h);run(3);m=g.evaluate(draw)['mean'];ok(4<m<235,'hour %s draws (mean %d)'%(h,m))
    a=g.evaluate("(()=>{const E=SHOW.EAR;SHOW.look(1,4.2,16,0);SHOW.frame(.03);E.measure(()=>Infinity);const o=E.place.wet;E.measure(()=>6);return [o,E.place.wet,E.voices]})()");ok(a[1]>a[0] and a[2]>3,'a room echoes more than the open (%.2f, %.2f; %d sounds)'%(a[1],a[0],a[2]))
    ok(not errs,'no errors: '+'; '.join(errs[:3]))
    if out:g.evaluate(draw);g.screenshot(path=os.path.join(out,'showcase.png'))
print(('%d FAILED'%len(bad)) if bad else 'all passed');sys.exit(1 if bad else 0)
