"""Red Baron 3D in a real browser: our new art on the Rabblings side, the game's own on Classic (Master Rules, Stage 3,
"New art replaces the old on the Rabblings side").
     python3 tests/rbart_page.py <the game's folder (the one holding Data)> [<folder for screenshots>]
   Needs playwright with chromium. With the player's own files it opens the hangar, flies a Fokker Dr.I and a Spad XIII
   and looks at the cockpit's panel, opens the brief, and makes a pilot and gives him three debriefs, once with everything
   on its Rabblings side (the start) and once all Classic. It checks:
     Dials   our own faces (redbaron/art/gauge-*.png) stand where the game's are on the Rabblings side, the game's own for
             the dials we have no face for, and only the game's on Classic; a kept choice stands after a reload
     Ground  our ploughed field laid over the bare land
     Rooms   our hangar behind the aircraft, map paper under the brief, the squadron office behind the career, a picture
             of how he came down behind the debrief, letter paper; none of them on Classic
     Medals  our medals and rank badges on the career's screens; none on Classic
   With a folder given it leaves screenshots of each screen on both sides there. They hold the game's own pictures (its
   cockpit, its planes): they are for the engine owner's eyes only and never go into the repository. Nothing of the game
   is written anywhere else."""
import functools, http.server, threading, sys, glob, os, base64
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
if len(sys.argv) < 2: print('give the game\'s folder'); sys.exit(2)
A = sys.argv[1].rstrip('/'); D = A + '/Data'; SHOTS = sys.argv[2] if len(sys.argv) > 2 else None
if SHOTS: os.makedirs(SHOTS, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
files = [D + '/rb.vol', D + '/3dpatch/3dpatch.vol', D + '/Acspecs.dat', D + '/FMPARAMS.DAT', D + '/FMPARAM3.DAT', D + '/ACSPECS3.DAT', D + '/rbshell.vol', D + '/OBJDAT.DAT',
         D + '/squadron.dat', D + '/Pilots.dat'] + sorted(glob.glob(D + '/BARON?.TED')) + sorted(glob.glob(D + '/PANEL*.DAT'))
n = 0; bad = 0
def check(ok, what):
    global n, bad; n += 1
    if not ok: bad += 1; print('FAIL  ' + what)
    elif '-v' in sys.argv: print('ok    ' + what)
def shot(pg, name):
    if SHOTS: pg.screenshot(path=os.path.join(SHOTS, name + '.png'))
OURS = {'clock', 'altimeter', 'airspeed', 'rpm', 'fuel', 'oil', 'compass', 'tilt', 'slip'}
def open_page(ctx, look):
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:200]))
    pg.goto('http://127.0.0.1:%d/redbaron/index.html?shell=0%s' % (srv.server_port, '&look=' + look if look else '')); pg.wait_for_timeout(600)
    pg.locator('#loadbox input[type=file]:not([webkitdirectory])').first.set_input_files(files); pg.wait_for_timeout(800)
    pg.locator('#loadbox button:has-text("Open the hangar")').click()
    pg.wait_for_function('window.rb&&rb.model', timeout=120000); pg.wait_for_timeout(1200)
    return pg, errs
def fly(pg, plane, mission='free'):
    pg.evaluate("([n,m])=>{const p=document.getElementById('plane');p.value=String([...p.options].find(o=>o.textContent===n).value);p.dispatchEvent(new Event('change'));const s=document.getElementById('mission');s.value=m;s.dispatchEvent(new Event('change'));}", [plane, mission])
    pg.locator('#fly').click(); pg.wait_for_function("window.rb&&rb.me", timeout=180000); pg.wait_for_timeout(1200)
def cockpit(pg, name):
    pg.evaluate("rb.view='cockpit'"); pg.evaluate("RabRBPit.look.quick='panel'")
    pg.wait_for_function("RabRBPit.faces&&RabRBPit.faces.length>0", timeout=30000); pg.wait_for_timeout(1500)
    shot(pg, name + '-cockpit')
    # the panel's lower corners, at the screen's edges: solid from just under the rim's top down (no ground showing through;
    # the game's own rim has notches in its top edge, between its rolls, so its first few rows are let be)
    c = pg.evaluate("""(()=>{const P=RabRBPit,c=P.canvas,g=c.getContext('2d'),S=c.width/(640+2*P.wing),half=rb.camera.aspect*480/P.fit/2,yb=Math.min(c.height/S,480-P.dd.y)-3,out=[];
      for(const px of [320-half+3,320+half-3]){const x=Math.round((P.wing+px)*S),d=g.getImageData(x,0,1,Math.round(yb*S)).data;let y=0;while(y<d.length/4&&d[y*4+3]===0)y++;
        let see=0;for(let k=y+6*S;k<d.length/4;k++)if(d[k*4+3]<255)see++;out.push({x:Math.round(px),top:Math.round(y/S),bottom:Math.round(yb),see});}return out;})()""")
    check(all(q['top'] < q['bottom'] - 4 and q['see'] == 0 for q in c), name + ': the cockpit\'s lower corners solid at both screen edges ' + str(c))
    if SHOTS:
        d = pg.evaluate("RabRBPit.canvas.toDataURL('image/png')"); open(os.path.join(SHOTS, name + '-panel.png'), 'wb').write(base64.b64decode(d.split(',')[1]))
    return pg.evaluate("RabRBPit.faces")
def back(pg):
    pg.evaluate("rb.view='chase'"); pg.evaluate("rb.back()"); pg.wait_for_timeout(600)
def career(pg, name, side):
    pg.evaluate("document.getElementById('career').click()"); pg.wait_for_timeout(2000)
    def click(t):
        for k in range(20):
            if pg.evaluate("t=>{const b=[...document.querySelectorAll('#rbcareer button')].find(b=>b.textContent===t);if(b)b.click();return !!b}", t): return True
            pg.wait_for_timeout(250)
        return False
    click('New pilot'); pg.wait_for_timeout(500)
    pg.evaluate("(()=>{const i=document.querySelectorAll('#rbcareer input');i[0].value='Kurt';i[1].value='Probe';})()")
    click('Enlist'); pg.wait_for_timeout(1200); shot(pg, name + '-squadron')
    sq = pg.evaluate("({room:rb.career.room,rank:document.querySelectorAll('#rbcareer img.rank').length})")
    outs = [("{grade:6,kills:[30,29],quality:2,leader:true,time:3000,hurt:0,flight:[0,0,0],flightKills:2,rate:{table:'patrol',achieved:2},ground:[],friendly:{kills:[],at:[],foeAt:[]},down:null,where:{home:true,friend:1,enemy:9}}", 'medal'),
            ("{grade:4,kills:[],quality:2,leader:true,time:3000,hurt:0,injury:0,flight:[0,0,0],flightKills:0,rate:{table:'patrol',achieved:0},ground:[],friendly:{kills:[],at:[],foeAt:[]},down:'crashed',where:{home:false,friend:1,enemy:12}}", 'down'),
            ("{grade:4,kills:[],quality:2,leader:true,time:3000,hurt:0,injury:.2,flight:[0,0,0],flightKills:0,rate:{table:'patrol',achieved:0},ground:[],friendly:{kills:[],at:[],foeAt:[]},down:null,where:{home:true,friend:1,enemy:12}}", 'hurt')]
    got = []
    for o, what in outs:
        r = pg.evaluate("""s=>{const o=(0,eval)('('+s+')'),c=rb.career,p=c.pilot,nx=p.next;if(!nx)return null;const M={kind:nx.kind,label:nx.kind,date:'',result:{grade:o.grade,lines:['The mission was flown.'],numbers:[['Kills',o.kills.length]]},outcome:Object.assign({plane:nx.plane},o)};
          c.debrief(M);const L=[...document.querySelectorAll('#rbcareer .letter')];return {room:c.room,kinds:[...document.querySelectorAll('#rbcareer .ev')].map(e=>e.textContent),medals:document.querySelectorAll('#rbcareer img.medal').length,
          paper:L.map(l=>l.style.backgroundImage).filter(Boolean).length,letters:L.length};}""", o)
        got.append((what, r)); pg.wait_for_timeout(400); shot(pg, name + '-debrief-' + what)
        if not click('Continue'): break
        pg.wait_for_timeout(400)
    click('Record'); pg.wait_for_timeout(400); shot(pg, name + '-record')
    rec = pg.evaluate("document.querySelectorAll('#rbcareer img.medal').length")
    click('Squadron') or click('Back'); pg.evaluate("document.getElementById('rbcareer').hidden=true"); pg.wait_for_timeout(300)
    return sq, got, rec
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    # ---------- Rabblings: the start, nothing chosen yet ----------
    ctx = b.new_context(viewport={'width': 1000, 'height': 620}); pg, errs = open_page(ctx, None)
    o = pg.evaluate("Object.fromEntries(RabRBLook.OPTS.map(o=>[o.k,o]))")
    for k in ('dials', 'rooms', 'medals'):
        x = o.get(k)
        check(x and x['start'] == 'r' and len(x['name'].split()) <= 2 and len(x['c'].split()) <= 2 and len(x['r'].split()) <= 2 and len(x['why']) > 30, 'the look has %s, starting on Rabblings, with short labels and its explanation in its hover text %s' % (k, str(x)[:90]))
    check(pg.evaluate("RabRBLook.OPTS.every(o=>RabRBLook.on(o.k)===(o.start==='r'))"), 'nothing chosen yet: every option of the look on the side it starts on (Rabblings, but for where a mission starts)')
    check(pg.evaluate("rb.backdrop") == 'hangar', 'Rabblings: our painted hangar behind the aircraft'); shot(pg, 'rabblings-hangar')
    fly(pg, 'Fokker Dr.I'); f = cockpit(pg, 'rabblings-drI')
    ours = {x['ours'] for x in f if x['ours']}; game = [x['kind'] for x in f if not x['ours']]
    check(OURS - {'altimeter', 'tilt'} <= ours | {'slip'} and len(ours) >= 6, 'Rabblings, Dr.I: our faces for the dials we have drawn ' + str(sorted(ours)))
    check(all(k in game for k in (6, 7, 14)), 'Rabblings, Dr.I: the game\'s own for the dials we have no face for (climb, heat, horizon) ' + str(game))
    check(pg.evaluate("!!(RabRBLook.plough&&RabRBLook.plough.ready)"), 'Rabblings: our ploughed field is in for the ground\'s bare land')
    back(pg); fly(pg, 'Spad XIII'); f = cockpit(pg, 'rabblings-spad')
    check(any(x['kind'] == 2 and x['ours'] == 'altimeter' for x in f), 'Rabblings, Spad XIII: the French altimeter is ours too')
    back(pg); fly(pg, 'Sopwith Camel'); cockpit(pg, 'rabblings-camel')
    back(pg); fly(pg, 'Fokker Dr.I', 'patrol'); pg.wait_for_function("document.getElementById('rbbrief')&&!document.getElementById('rbbrief').hidden", timeout=60000); pg.wait_for_timeout(600)
    bg = pg.evaluate("getComputedStyle(document.getElementById('rbbrief')).backgroundImage")
    check('map-paper.jpg' in bg, 'Rabblings: the brief is on our map paper ' + bg[-40:]); shot(pg, 'rabblings-brief')
    pg.evaluate("document.querySelector('#rbbrief button').click()"); back(pg)
    sq, got, rec = career(pg, 'rabblings', 'r')
    check(sq['room'] == 'office' and sq['rank'] >= 1, 'Rabblings: the squadron office behind the career, a rank badge by the rank ' + str(sq))
    g = dict(got)
    check(g.get('medal') and g['medal']['medals'] >= 1 and g['medal']['paper'] == g['medal']['letters'] >= 1, 'Rabblings: a medal\'s picture in the debrief, its letter on our paper ' + str(g.get('medal'))[:160])
    check(g.get('down') and g['down']['room'] in ('after-rough-landing', 'after-helped-home'), 'Rabblings: come down and alive, a picture of it behind the debrief ' + str(g.get('down'))[:160])
    check(g.get('hurt') and g['hurt']['room'] == 'after-resting', 'Rabblings: wounded, the hospital behind the debrief ' + str(g.get('hurt'))[:160])
    check(rec >= 1, 'Rabblings: the record shows the medal\'s picture')
    # a kept choice stands: Dials put on Classic, the page loaded again
    pg.evaluate("RabRBLook.how.choose('dials','c')"); fly(pg, 'Fokker Dr.I'); f = cockpit(pg, 'mixed-drI')
    check(all(not x['ours'] for x in f), 'Dials chosen Classic: the game\'s own faces at once')
    back(pg); pg2, errs2 = open_page(ctx, None)
    check(pg2.evaluate("[RabRBLook.on('dials'),RabRBLook.on('rooms'),RabRBLook.how.mode()]") == [False, True, 'mix'], 'the choice is kept after a reload: Dials Classic, the rest Rabblings')
    pg2.close()
    check(not errs and not errs2, 'Rabblings: no errors on the page ' + str(errs + errs2)[:200]); ctx.close()
    # ---------- Classic ----------
    ctx = b.new_context(viewport={'width': 1000, 'height': 620}); pg, errs = open_page(ctx, 'c')
    check(pg.evaluate("RabRBLook.how.mode()") == 'c', 'Classic: every option on its Classic side')
    check(pg.evaluate("rb.backdrop") is None, 'Classic: the plain hangar'); shot(pg, 'classic-hangar')
    fly(pg, 'Fokker Dr.I'); f = cockpit(pg, 'classic-drI')
    check(len(f) > 8 and all(not x['ours'] for x in f), 'Classic, Dr.I: only the game\'s own dial faces')
    check(not pg.evaluate("!!RabRBLook.plough"), 'Classic: our ploughed field is not even fetched')
    back(pg); fly(pg, 'Spad XIII'); f = cockpit(pg, 'classic-spad'); check(all(not x['ours'] for x in f), 'Classic, Spad XIII: only the game\'s own')
    back(pg); fly(pg, 'Sopwith Camel'); cockpit(pg, 'classic-camel')
    back(pg); fly(pg, 'Fokker Dr.I', 'patrol'); pg.wait_for_function("document.getElementById('rbbrief')&&!document.getElementById('rbbrief').hidden", timeout=60000); pg.wait_for_timeout(600)
    check('map-paper' not in pg.evaluate("getComputedStyle(document.getElementById('rbbrief')).backgroundImage"), 'Classic: the plain brief'); shot(pg, 'classic-brief')
    pg.evaluate("document.querySelector('#rbbrief button').click()"); back(pg)
    sq, got, rec = career(pg, 'classic', 'c'); g = dict(got)
    check(sq['room'] is None and sq['rank'] == 0, 'Classic: no room behind the career, no rank badge ' + str(sq))
    check(all(r and r['room'] is None and r['medals'] == 0 and r['paper'] == 0 for r in g.values()) and rec == 0, 'Classic: no pictures, medals or paper in the debriefs ' + str(got)[:200])
    check(not errs, 'Classic: no errors on the page ' + str(errs)[:200]); ctx.close()
    b.close()
print('red baron art: ' + ('all %d checks passed' % n if not bad else '%d of %d checks FAILED' % (bad, n)))
sys.exit(1 if bad else 0)
