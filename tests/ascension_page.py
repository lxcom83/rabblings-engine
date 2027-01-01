"""Rabblings Ascension's demo in a real browser: the pace, the spells, the monsters' wits, the sounds and the tallies.
Uses only the demo's own map. Sound is checked by which sounds were asked for, not by listening.

    python3 tests/ascension_page.py [folder for screenshots]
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
    pg.goto(base + 'ascension/demo/index.html'); pg.wait_for_function('window.demo', timeout=30000)
    intro = pg.inner_text('#over'); check('Shift' in intro and 'never runs out' in intro, 'the opening says Shift walks and Ember never runs out')
    # every sound asked for is noted, so the test can tell what would have been heard
    pg.evaluate("(()=>{window.heard=[];const p=demo.sfx.play;demo.sfx.play=(n,o)=>{heard.push(n);return p(n,o);};})()")
    pg.click('#go'); pg.wait_for_timeout(300); pg.evaluate('demo.hold(true)')
    check(pg.evaluate('demo.running') and pg.evaluate('demo.sfx.on'), 'Play starts the game and the sound')
    def shot(n):
        if shots: pg.wait_for_timeout(200); pg.screenshot(path=os.path.join(shots, n + '.png'))
    ev = pg.evaluate
    # ---- the pace: stand the monsters down, and run the game by hand so the timing is exact ----
    ev("(()=>{window.freeze=()=>{for(const f of demo.foes){f.seen=false;f.heard=false;f.deaf=true;f.face=Math.atan2(f.y-demo.P.y,f.x-demo.P.x);}};window.run=(s,dt=1/60)=>{for(let t=0;t<s;t+=dt)demo.step(dt);};})()")
    ev("(()=>{const r=demo.lv.biggestRoom?demo.lv.biggestRoom():null;})()")
    start = ev('({x:demo.P.x,y:demo.P.y,yaw:demo.P.yaw})')
    # find the longest clear run from the start, and face down it
    ev("""(()=>{const P=demo.P;let best=0,ba=0;for(let k=0;k<32;k++){const a=k*Math.PI/16;let d=0;const okAt=(q)=>[-24,0,24].every(o=>{const s=demo.lv.sectorAt(P.x+Math.cos(a)*q-Math.sin(a)*o,P.y+Math.sin(a)*q+Math.cos(a)*o);return s>=0&&Math.abs(demo.lv.heights(s).floor-P.z)<8;});while(d<1200&&okAt(d+24))d+=24;if(d>best){best=d;ba=a;}}P.yaw=ba;window.clear=best;window.clearA=ba;})()""")
    clear = ev('clear'); check(clear > 250, 'there is room to run from the start (%d units)' % clear)
    ev("freeze();demo.keys.KeyW=true;const a={x:demo.P.x,y:demo.P.y};run(.45);window.d1=Math.hypot(demo.P.x-a.x,demo.P.y-a.y);window.v1=Math.hypot(demo.V.x,demo.V.y);demo.keys.KeyW=false;")
    check(ev('v1') > 400, 'after under half a second of W the player is past 400 units a second (%.0f); the old run was 380' % ev('v1'))
    ev("const b={x:demo.P.x,y:demo.P.y};run(.25);window.d2=Math.hypot(demo.P.x-b.x,demo.P.y-b.y);run(1.5);")
    check(ev('d2') > 30 and ev('Math.hypot(demo.V.x,demo.V.y)') == 0, 'letting go glides on a little (%.0f units) and then stops' % ev('d2'))
    ev("demo.P.x=%f;demo.P.y=%f;demo.V.x=demo.V.y=0;demo.keys.KeyW=true;demo.keys.ShiftLeft=true;run(.45);window.v2=Math.hypot(demo.V.x,demo.V.y);demo.keys.KeyW=false;demo.keys.ShiftLeft=false;run(1.5);" % (start['x'], start['y']))
    check(ev('v2') < ev('v1') * .6, 'holding Shift walks at about half the pace (%.0f)' % ev('v2'))
    check('step' in ev('heard'), 'footsteps sound while moving')
    # ---- nothing can be run through ----
    ev("demo.P.x=%f;demo.P.y=%f;demo.V.x=demo.V.y=0;" % (start['x'], start['y']))
    ev("""(()=>{let out=0;demo.P.hp=1e7;for(let k=0;k<16;k++){demo.P.x=%f;demo.P.y=%f;demo.V.x=demo.V.y=0;demo.P.yaw=k*Math.PI/8;demo.keys.KeyW=true;demo.keys.KeyD=true;run(2.5,1/20);demo.keys.KeyW=false;demo.keys.KeyD=false;if(demo.lv.sectorAt(demo.P.x,demo.P.y)<0)out++;}window.out=out;window.lived=demo.P.alive;})()""" % (start['x'], start['y']))
    check(ev('out') == 0, 'running flat out in sixteen directions at a slow frame rate never leaves the map')
    # ---- spells ----
    ev("demo.P.x=%f;demo.P.y=%f;demo.P.z=demo.lv.heights(demo.lv.sectorAt(demo.P.x,demo.P.y)).floor;demo.V.x=demo.V.y=0;demo.P.hp=100;freeze();" % (start['x'], start['y']))
    # stand a monster 200 units in front, with clear air between
    ev("""(()=>{const P=demo.P;P.yaw=window.clearA;P.pitch=0;   /* the long flat run found above */
      window.put=(f,d)=>{f.x=P.x+Math.cos(P.yaw)*d;f.y=P.y+Math.sin(P.yaw)*d;f.z=demo.lv.heights(demo.lv.sectorAt(f.x,f.y)).floor;f.kx=f.ky=0;};
      for(const f of demo.foes){f.x+=0;}window.T=demo.foes.find(f=>f.k.who==='kilnborn');for(const f of demo.foes)if(f!==T){f.x=-99999;f.y=-99999;}put(T,200);T.hp=T.k.hp;})()""")
    m0 = ev('demo.P.mp'); ev("heard.length=0;demo.pick(0);demo.fire(true);run(1);demo.fire(false);run(.5);")
    check(ev('demo.P.mp') == m0 and ev('T.hp') < 60, 'Ember costs nothing and wears a monster down (60 to %d in a second)' % ev('T.hp'))
    check('ember' in ev('heard') and 'hit' in ev('heard'), 'the cast and the hit both sound')
    ev("T.hp=60;T.dead=false;put(T,160);demo.P.mp=100;demo.pick(1);heard.length=0;demo.P.cool=0;demo.fire(true);demo.step(1/60);demo.fire(false);")
    check(ev('T.hp') < 60 and ev('demo.shots.length') == 0, 'Shards strike the instant they are cast, with nothing in flight (60 to %d)' % ev('T.hp'))
    check(ev('demo.P.mp') == 96 and 'shards' in ev('heard'), 'and cost four mana')
    check(ev('Math.hypot(T.kx,T.ky)') > 20 or ev('T.dead'), 'the blast shoves the monster back')
    ev("run(.3)"); shot('a1-shards')
    ev("T.hp=60;T.dead=false;T.state='idle';put(T,300);demo.P.mp=100;demo.pick(2);heard.length=0;demo.P.cool=0;demo.fire(true);demo.step(1/60);demo.fire(false);run(1.2);")
    check(ev('demo.P.mp') == 80 and 'riftboom' in ev('heard') and (ev('T.dead') or ev('T.hp') < 20), 'Rift blast flies, bursts with a boom and costs twenty (mana %s, sounds %s, hp %s)' % (ev('demo.P.mp'), ev('heard.join()'), ev('T.hp')))
    ev("demo.P.mp=2;demo.pick(1);heard.length=0;demo.P.cool=0;demo.fire(true);demo.step(1/60);demo.fire(false);")
    check(ev('demo.P.spell') == 0 and 'dry' in ev('heard'), 'out of mana, the hand falls back to Ember by itself')
    # ---- the monsters' wits ----
    ev("freeze();T.dead=false;T.hp=60;T.state='idle';T.seen=false;T.heard=false;T.deaf=false;put(T,400);T.face=demo.P.yaw;run(.6);")   # facing away
    check(not ev('T.seen'), 'a monster with its back to the player does not notice them')
    ev("heard.length=0;demo.noise();run(.5);")
    check(ev('T.seen') and 'wake' in ev('heard'), 'the noise of a spell wakes it, with a growl')
    d0 = ev('Math.hypot(T.x-demo.P.x,T.y-demo.P.y)'); ev('run(1.5)'); d1 = ev('Math.hypot(T.x-demo.P.x,T.y-demo.P.y)')
    check(d1 < d0 - 80, 'and it comes for the player (%.0f to %.0f units away)' % (d0, d1))
    ev("T.seen=false;T.heard=false;T.deaf=true;put(T,400);T.face=demo.P.yaw;demo.P.yaw+=Math.PI;window.noiseAgain=()=>{demo.noise();};run(.4);noiseAgain();run(.5);")
    check(ev('T.heard') and ev('T.seen'), 'one set to lie in wait hears, and stirs once the player is in view')
    hp0 = ev('demo.P.hp'); ev("demo.P.yaw-=Math.PI;put(T,40);T.seen=true;T.cool=0;heard.length=0;run(1.6);")
    check(ev('demo.P.hp') < hp0 and 'hurt' in ev('heard'), 'up close it strikes, and it hurts (%d to %d)' % (hp0, ev('demo.P.hp')))
    # two kinds turn on each other
    ev("""(()=>{window.C=demo.foes.find(f=>f.k.who==='cinderling');demo.P.hp=100;put(T,230);T.dead=false;T.hp=60;T.seen=true;T.state='idle';T.foe=null;T.grudge=0;
      C.dead=false;C.hp=40;C.seen=true;C.cool=0;C.x=demo.P.x+Math.cos(demo.P.yaw)*460;C.y=demo.P.y+Math.sin(demo.P.yaw)*460;C.z=demo.lv.heights(demo.lv.sectorAt(C.x,C.y)).floor;C.see=true;C.look=9;})()""")
    ev("let n=0;while(n++<400&&!T.foe){demo.step(1/60);put(T,230);T.kx=T.ky=0;}")
    check(ev('T.foe===C'), "a monster struck by another kind's bolt turns on the one that threw it")
    # ---- the tallies ----
    k0 = ev('demo.tally.kills'); ev("T.hp=1;demo.P.mp=100;demo.pick(1);put(T,120);demo.P.cool=0;heard.length=0;demo.fire(true);demo.step(1/60);demo.fire(false);run(.2);")
    check(ev('demo.tally.kills') > k0 and ev('T.dead') and 'die' in ev('heard') and ('Kills %d/' % ev('demo.tally.kills')) in pg.inner_text('#tally'), 'a kill is counted, sounded and shown: ' + pg.inner_text('#tally'))
    shot('a2-after')
    ev("demo.P.hp=1;T.dead=false;T.hp=60;T.seen=true;T.cool=0;T.state='idle';T.foe=null;put(T,40);run(2.5);")
    over = pg.inner_text('#over'); check(not ev('demo.running') and 'Kills' in over and 'Time' in over, 'falling ends the game with the tallies: ' + ' '.join(over.split())[:90])
    check(not errs, 'no errors on the page ' + str(errs[:3]))
print('\n%d problem(s)' % len(fails) if fails else '\nascension page: all checks passed'); sys.exit(1 if fails else 0)
