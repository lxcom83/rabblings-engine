"""Cinderfall, Ascension's show map made with the map editor, walked from its start to its rift in a real browser.
The monsters are struck down by the test, not fought: this checks that every door, lift, crusher, trigger and stair
works and that the whole route can be walked, not that the fights are fair.

    python3 tests/ascension_cinderfall.py [folder for screenshots]
"""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
shots = sys.argv[1] if len(sys.argv) > 1 else None
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
base = 'http://127.0.0.1:%d/' % srv.server_port
fails = []
def check(ok, what):
    print(('ok    ' if ok else 'FAIL  ') + what)
    if not ok: fails.append(what)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'])
    pg = b.new_context(viewport={'width': 1100, 'height': 700}).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'favicon' not in m.location.get('url', '') and 'pointer' not in m.text.lower() else None)
    pg.goto(base + 'ascension/demo/index.html?map=cinderfall'); pg.wait_for_function('window.demo', timeout=30000)
    ev = pg.evaluate
    intro = pg.inner_text('#over'); check('Cinderfall' in intro and '5 crystals' in intro, 'the opening names the map and its five crystals')
    ev("(()=>{window.heard=[];const p=demo.sfx.play;demo.sfx.play=(n,o)=>{heard.push(n);return p(n,o);};window.said=[];})()")
    pg.click('#go'); pg.wait_for_timeout(300); ev('demo.hold(true)')
    def shot(n):
        if shots: pg.wait_for_timeout(250); pg.screenshot(path=os.path.join(shots, n + '.png'))
    # the test's own hands: run the game by the clock, walk to a square, use, strike a group down, find a room or part by name
    ev("""(()=>{const X=x=>x*64,Y=y=>(66-y)*64,P=demo.P;
      const msg=document.getElementById('msg');let lastSaid='';const note=()=>{const t=msg.textContent;if(t&&t!==lastSaid)said.push(t);lastSaid=t;};
      window.run=(s,dt=1/60)=>{for(let t=0;t<s;t+=dt){P.hp=100;demo.step(dt);note();}};
      window.walk=(px,py,max=12)=>{const tx=X(px),ty=Y(py);let t=0;for(;t<max;t+=1/60){if(Math.hypot(tx-P.x,ty-P.y)<6)break;P.yaw=Math.atan2(ty-P.y,tx-P.x);demo.keys.KeyW=true;demo.keys.ShiftLeft=true;P.hp=100;demo.step(1/60);note();}demo.keys.KeyW=false;demo.V.x=demo.V.y=0;run(.1);return Math.round(Math.hypot(tx-P.x,ty-P.y));};   /* the test stops dead on the spot, so each leg starts where the last ended */
      window.face=(px,py)=>{P.yaw=Math.atan2(Y(py)-P.y,X(px)-P.x);P.pitch=0;};
      window.room=n=>demo.info.sectors.findIndex(q=>q.name===n);window.rooms=n=>demo.info.sectors.map((q,i)=>q.name===n?i:-1).filter(i=>i>=0);
      window.part=(n,k=0)=>demo.parts.filter(q=>demo.info.sectors[q.s].name===n)[k];
      window.H=s=>demo.lv.heights(s);window.at=(px,py)=>demo.lv.sectorAt(X(px),Y(py));
      window.strike=g=>{let n=0;for(const f of demo.foes)if(!f.dead&&(g==='*'?!['wave','pillars','king'].includes(f.group):g==='all'||f.group===g)){demo.hurtFoe(f,99999);n++;}return n;};
      window.calm=()=>{for(const f of demo.foes)if(!f.dead&&!f.k.burst){f.seen=false;f.heard=false;f.deaf=true;f.see=false;f.look=9;f.face=Math.atan2(f.y-P.y,f.x-P.x);}};
      window.use=()=>demo.use();})()""")
    check(ev('demo.OURS') and ev('demo.need') == 5 and ev('demo.tally.foes') >= 40, 'it is one of our own maps, with five crystals and %d monsters' % ev('demo.tally.foes'))
    check(ev('demo.foes.filter(f=>!f.dead).every(f=>Math.hypot(f.x-demo.P.x,f.y-demo.P.y)>1000)'), 'nothing hostile stands within fifteen squares of the start')
    # ---- the first door ----
    d1 = "part('Door',0)"
    check(ev('H(%s.s).ceil===H(%s.s).floor' % (d1, d1)), 'a door starts shut')
    check(ev('walk(12,31,3)') > 60, 'a shut door cannot be walked through')
    ev('walk(9.3,31);face(12,31);use();run(1.2)'); check(ev('H(%s.s).ceil>H(%s.s).floor+60' % (d1, d1)) and 'door' in ev('heard'), 'using it opens it, with its sound')
    check(ev('walk(13,31)') < 20, 'and it can be walked through')
    ev('run(6)'); check(ev('H(%s.s).ceil===H(%s.s).floor' % (d1, d1)), 'it shuts again by itself once nobody stands in it')
    shot('c01-gantry')
    # ---- the gantry: railings, and the span that falls ----
    ev('walk(14,31)'); y0 = ev('demo.P.y'); ev('demo.P.yaw=Math.PI/2;demo.keys.KeyW=true;run(1);demo.keys.KeyW=false;')
    check(ev('at(demo.P.x/64,66-demo.P.y/64)') == ev("room('Gantry')"), 'the railing keeps the player on the gantry')
    span = ev("room('Gantry, the weak span')"); check(ev('H(%d).floor' % span) == 0, 'the weak span starts level with the rest')
    ev('walk(14,31);walk(20,31);walk(24.5,31);run(2.5)')
    check(ev('H(%d).floor' % span) == -48 and 'quake' in ev('heard'), 'stepping past it drops the span into the lava, with a quake')
    check(ev("demo.foes.filter(f=>f.group==='gantry'&&!f.dead).length") == 5, 'and five more come in: three cinderlings over the lava, two hollowed across the gap')
    check(any('gives way' in t for t in ev('said')), 'the player is told what happened')
    shot('c02-span-gone'); ev("strike('*')")
    # falling in and climbing out by the ash steps
    ev('demo.P.x=26*64;demo.P.y=(66-36)*64;demo.P.z=-48;run(.2)'); check(ev('walk(30,33)') < 20 and ev('walk(32,33)') < 20 and ev('walk(32,31)') < 20, 'someone who falls in the lava can climb out by the ash steps')
    # ---- the crusher run ----
    ev("walk(32.4,31);face(34,31);use();run(1.2);walk(35.5,31)")
    c1 = "part('Crusher',0)"; lo = ev("(()=>{let lo=1e9,hi=-1e9;for(let i=0;i<600;i++){run(1/60);const c=H(%s.s).ceil;lo=Math.min(lo,c);hi=Math.max(hi,c);}return [lo,hi];})()" % c1)
    check(lo[0] <= 8 and lo[1] >= 96, 'a crusher comes right down and goes right back up (%d to %d)' % (lo[0], lo[1]))
    ev("(()=>{const p=%s;for(let i=0;i<900&&!(p.dir===0&&H(p.s).ceil>90);i++)run(1/60);demo.P.x=38*64;demo.P.y=(66-31)*64;window.hp0=0;const P=demo.P;let worst=100;for(let i=0;i<400;i++){P.hp=100;demo.step(1/60);worst=Math.min(worst,P.hp);}window.worst=worst;})()" % c1)
    check(ev('worst') == 75 and 'crush' in ev('heard'), 'standing under one costs 25 health and it lifts off again')
    ev("for(const p of demo.parts)if(p.kind==='crusher'){for(let i=0;i<900&&!(p.dir===0&&H(p.s).ceil>90);i++)run(1/60);p.stopped=true;}")
    ev('walk(40,31)'); check(ev("demo.foes.filter(f=>f.group==='run'&&!f.dead).length") == 3, 'three gnawlings are loosed behind the player in the run')
    ev("strike('*')"); cl = "part('Closet door',0)"
    check(ev('H(%s.s).ceil===H(%s.s).floor' % (cl, cl)), 'the closets by the first crystal are shut')
    ev('face(48,28);walk(46.5,31);use();run(.5)')
    ev('walk(48.6,31);run(2)'); check(ev('demo.P.crystals.size') == 1 and ev('H(%s.s).ceil>H(%s.s).floor+60' % (cl, cl)), 'taking the crystal opens them')
    shot('c03-closets'); ev("strike('*')")
    # ---- the Great Kiln: lifts to the island ----
    ev("walk(49.3,31);face(52,31);use();run(1.2);walk(52.5,31)"); shot('c04-kiln')
    lw = "part('Lift',0)"; r = ev("(()=>{let lo=1e9,hi=-1e9;for(let i=0;i<900;i++){run(1/60);const c=H(%s.s).floor;lo=Math.min(lo,c);hi=Math.max(hi,c);}return [lo,hi];})()" % lw)
    check(r == [-40, 0], 'a lift rides between the walk and the lava by itself (%s)' % r)
    ev("(()=>{const p=%s;for(let i=0;i<1200&&!(p.dir===0&&H(p.s).floor===0&&p.t>1.6);i++)run(1/60);})()" % lw)
    ev("calm()"); check(ev('walk(56.5,31,3)') < 20 and ev('walk(59.6,31,3)') < 40, 'with the lift up, the player walks across to the island')
    ev('run(.5)'); check(ev('demo.P.crystals.size') == 2, 'and takes the second crystal')
    ev('run(2)'); check(ev("demo.foes.filter(f=>f.group==='kiln'&&!f.dead).length") == 5, 'which brings five bloatmaws in round the kiln')
    # one bloatmaw struck down takes its neighbour with it
    ev("(()=>{const b=demo.foes.filter(f=>f.group==='kiln');b[1].x=b[0].x+70;b[1].y=b[0].y;b[1].z=b[0].z;window.b1=b[1];demo.hurtFoe(b[0],9999);run(1);})()")
    check(ev('b1.dead') and 'burst' in ev('heard'), 'a bloatmaw that bursts sets off the one beside it')
    ev("strike('*');run(1)"); shot('c05-island')
    # riding the lift out of the pit
    ev("(()=>{const p=%s;for(let i=0;i<1200&&!(p.dir===0&&H(p.s).floor===0&&p.t>1.6);i++)run(1/60);})()" % lw)
    check(ev('walk(56.5,31,3)') < 20 and ev('walk(52.5,31,3)') < 20, 'and walks back off the island')
    # ---- north: the crypt ----
    ev('walk(53.5,27.5);walk(56.5,23.8);walk(60,23);face(60,20);use();run(1.2)')
    check(ev('walk(60,19)') < 20 and ev('walk(60,16)') < 20, 'the north door opens onto the crypt')
    mp = ev('demo.P.mp'); ev('walk(60,15.2);run(.3)'); check(ev('demo.P.mp') == 200, 'the shrine by the door fills the mana (%d to 200)' % mp)
    ev("strike('*');walk(60,9.5);"); shot('c06-crypt'); dn = "demo.parts.find(q=>q.s===at(60,21.5))"
    ev('walk(60,7.2);run(.6)'); check(ev('demo.P.crystals.size') == 3, 'the third crystal is on the altar')
    ev('run(2.5)'); check(ev('H(%s.s).ceil===H(%s.s).floor' % (dn, dn)) and ev("demo.foes.filter(f=>f.group==='crypt'&&!f.dead).length") == 5, 'taking it shuts the crypt door and brings five weaveleeches')
    check(ev("demo.lv.lightLevel(room('The crypt'))") == 0, 'and the crypt goes dark')
    ev('walk(60,16);walk(60,17.5,2);face(60,21);use();run(.5)'); check(ev('H(%s.s).ceil===H(%s.s).floor' % (dn, dn)), 'the door will not open by hand while they live')
    shot('c07-crypt-dark'); ev("strike('crypt');run(2)"); check(ev('H(%s.s).ceil>H(%s.s).floor+60' % (dn, dn)), 'beating them opens it again')
    ev("strike('*')")
    # ---- south: the foundry ----
    check(ev('walk(60,19)') < 20 and ev('walk(60,23)') < 20, 'the way back out is clear')
    ev('walk(64,24);walk(67.4,27.5);walk(67.6,31);walk(67.4,34.5);walk(64,38);walk(60,39.2);face(60,42);use();run(1.2)')
    check(ev('walk(60,43)') < 20, 'the south door opens')
    s4 = ev("room('Stair, step 8')"); check(ev('H(%d).floor' % s4) == 0, 'the stair starts flat in the floor')
    ev('walk(60,45.5);run(6)'); check([ev("H(room('Stair, step %d')).floor" % k) for k in range(1, 9)] == [16 * k for k in range(1, 9)], 'walking in raises it, step by step')
    shot('c08-stair'); ev("strike('*')")
    check(ev('walk(66,45)') < 20 and ev('walk(69,45)') < 20 and ev('walk(69,51)') < 20 and ev('walk(69,55)') < 20 and ev('walk(69,58)') < 20, 'the player climbs it to the gallery')
    check(round(ev('demo.P.z')) == 144, 'which is 144 units up')
    ev('demo.P.yaw=Math.PI/2;walk(60,57);demo.P.yaw=Math.PI/2;demo.keys.KeyW=true;run(1);demo.keys.KeyW=false;'); check(round(ev('demo.P.z')) == 144, 'the gallery railing keeps the player from walking off it')
    ge = "demo.parts.find(q=>q.s===at(69.5,31))"; ev('walk(52.2,57.6);run(.3)')
    check(ev('H(%s.s).ceil===H(%s.s).floor' % (ge, ge)), 'the yard gate is shut')
    ev('use();run(2.5)'); check(ev('H(%s.s).ceil>H(%s.s).floor+60' % (ge, ge)) and 'lever' in ev('heard'), 'the lever on the gallery opens it')
    check(ev("demo.foes.filter(f=>f.group==='back'&&!f.dead).length") == 4, 'and looses four gnawlings below')
    ev("strike('*');walk(51.3,58.8);run(.5)"); check(ev('demo.P.crystals.size') == 4, 'the fourth crystal is beside it')
    ev('walk(61,59.2);face(61,62);use();run(1.2);walk(61,61.6);run(.3)'); check(ev('demo.tally.secrets') == 1 and 'secret' in ev('heard'), 'a loose wall in the gallery hides a secret cache')
    shot('c09-secret')
    # ---- east: the yard ----
    ev('walk(61,59.2,4);face(61,58);use();run(.6);walk(61,58);walk(69,58);walk(69,45);walk(60,45.5);walk(60,41.8,4);face(60,40);use();run(1.2);walk(60,39.2);walk(64,38);walk(67.4,34.5);walk(67.6,31)')
    check(ev('walk(72,31)') < 20, 'the open gate lets the player through')
    ev('calm();walk(75.5,31);run(1)'); check(ev('H(%s.s).ceil>H(%s.s).floor+60' % (ge, ge)), 'the gate stays open while the player is only in the gate court')
    # the moment the gate starts to fall, turn and run for it: the player must not get out and be locked away from the yard
    ev("(()=>{const P=demo.P;walk(77.4,31);demo.keys.KeyW=true;P.yaw=0;for(let i=0;i<8;i++)demo.step(1/60);P.yaw=Math.PI;for(let i=0;i<360;i++){P.hp=100;demo.step(1/60);}demo.keys.KeyW=false;demo.V.x=demo.V.y=0;})()")
    check(ev('demo.P.x/64') > 70 and ev('H(%s.s).ceil===H(%s.s).floor' % (ge, ge)), 'a player who turns and runs as the gate falls is still on the yard side of it (at %.1f)' % ev('demo.P.x/64'))
    ev('walk(78.5,31);run(2)'); check(ev('H(%s.s).ceil===H(%s.s).floor' % (ge, ge)), 'walking into the yard slams it behind them'); shot('c10-yard')
    check(ev("demo.foes.filter(f=>f.group==='wave'&&f.seen).length") == 6, 'and wakes the six who hold the yard')
    pl = ev("rooms('Pillar')"); check(all(ev('H(%d).floor' % q) == 160 for q in pl), 'four pillars stand twenty steps tall')
    ev("strike('wave');run(6)"); check(all(ev('H(%d).floor' % q) == 0 for q in pl), 'beating the six sinks the pillars')
    check(ev("demo.foes.filter(f=>f.group==='pillars'&&!f.dead).every(f=>f.z===0)"), 'the bloatmaws on top ride them down')
    check(ev("demo.foes.filter(f=>f.k.boss&&!f.dead).length") == 1, 'and the Kiln-King comes'); shot('c11-king')
    pk = ev("room('The crystal\\'s plinth')"); check(ev('H(%d).floor' % pk) == 128, 'the last crystal is out of reach on its plinth')
    ev("strike('pillars');run(1);strike('king');run(5)"); check(ev('H(%d).floor' % pk) == 0, 'the Kiln-King falling brings it down')
    c5 = "demo.items.find(q=>q.tid==='c5')"; check(ev(c5 + '.z') == 0, 'and the crystal comes down with it')
    ev("strike('all');walk(84.9,31);run(.6)"); check(ev('demo.P.crystals.size') == 5, 'the fifth crystal is taken')
    check(ev("[...document.querySelectorAll('#cr img.got')].length") == 5, 'and all five show as found')
    ev('walk(92.5,31,6);walk(94.4,31,4);run(.5)'); check(ev('demo.P.won'), 'and the rift lets the player through'); shot('c12-won')
    end = pg.inner_text('#over'); check('Cinderfall' in end and 'Kills' in end and 'Secrets 1 of 1' in end, 'the end screen names the map and gives the tallies')
    check(not errs, 'no errors on the page: ' + '; '.join(errs[:3]))
    b.close()
print('Cinderfall: %s' % ('all checks passed' if not fails else '%d FAILED' % len(fails)))
sys.exit(1 if fails else 0)
