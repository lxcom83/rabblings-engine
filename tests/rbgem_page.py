"""Red Baron 3D in a real browser: the art made with Gemini for us and accepted on 28 December 2026, on the Rabblings side,
and the game's own on Classic (Master Rules, "New art replaces the old on the Rabblings side").
     python3 tests/rbgem_page.py <the game's folder (the one holding Data, Shellsnd and Single)> [--shots DIR] [-v]
   Needs playwright with chromium. Checks:
     Opening  our four opening paintings, one after another, then our painted title in place of the game's; a key, a tap
              or a click ends them. Followed frame by frame from Open the hangar to the main menu: nothing of ours (the
              hangar, the menu's plates) shows before the game's start, Classic shows the game's own title alone and
              never ours, the Rabblings side ours alone and never the game's; the look changed while a title is up
              shows the other side's title in its place
     Rooms    our backdrops behind Single Mission, Preferences, Fly Now, Realism Options and Ace Preview, the game's boards of
              words kept over the two that carry them, our medal case, our brass groove and knob on the realism slider
     Cockpit  our own panel board, of the material each plane has, with a hole wherever the game's panel file puts a dial
     Ground   our own winter ground for every kind of land: rivers, roads, rails, the front, villages, open land, woods,
              lakes, hills and aerodromes (no fill-in is left)
   and none of it on Classic. With --shots, pictures of each are written to DIR (keep those private: they show the game's
   own art). Nothing of the game is written anywhere else."""
import functools, http.server, threading, sys, glob, os, json, subprocess, base64
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
args = [a for a in sys.argv[1:] if not a.startswith('-')]
if not args: print('give the game\'s folder'); sys.exit(2)
SHOTS = None
if '--shots' in sys.argv: SHOTS = sys.argv[sys.argv.index('--shots') + 1]; args = [a for a in args if a != SHOTS]; os.makedirs(SHOTS, exist_ok=True)
A = args[0].rstrip('/'); D = A + '/Data'
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
def ci(folder, name):
    for f in glob.glob(folder + '/*'):
        if os.path.basename(f).lower() == name.lower(): return f
    return None
files = [D + '/rb.vol', D + '/3dpatch/3dpatch.vol', D + '/Acspecs.dat', D + '/FMPARAMS.DAT', D + '/FMPARAM3.DAT', D + '/ACSPECS3.DAT', D + '/rbshell.vol', D + '/OBJDAT.DAT',
         D + '/squadron.dat', D + '/Pilots.dat'] + sorted(glob.glob(D + '/BARON?.TED')) + sorted(glob.glob(D + '/PANEL*.DAT'))
files += [f for f in [ci(D + '/Video', n) for n in ['SIERRA.AVI', 'RMMAIN.FLC', 'RMSINGLE.FLC', 'RMPREF.FLC', 'RMKILL.FLC']] if f]
n = 0; bad = 0
def check(ok, what):
    global n, bad; n += 1
    if not ok: bad += 1; print('FAIL  ' + what)
    elif '-v' in sys.argv: print('ok    ' + what)
# where the game's panel files put each dial (our reader, rbpit.js, in node): the holes must stand there
PANELS = json.loads(subprocess.run(['node', '-e', """const P=require(process.argv[1]+'/redbaron/rbpit.js'),fs=require('fs'),o={};
  for(const f of fs.readdirSync(process.argv[2]))if(/^PANEL[GAF]E\\.DAT$/i.test(f))o[f.toUpperCase()[5]]=P.panel(fs.readFileSync(process.argv[2]+'/'+f)).filter(x=>x.kind<100).map(x=>[x.kind,x.x,x.y]);
  console.log(JSON.stringify(o));""", ROOT, D], capture_output=True, text=True).stdout or '{}')
def load(b, look, films=True):
    ctx = b.new_context(viewport={'width': 1100, 'height': 800}); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:300]))
    pg.add_init_script(SEQ)
    pg.add_init_script("try{localStorage.setItem('rb3d.films','%s');localStorage.setItem('rb3d.music','off');localStorage.setItem('rb3d.sound','off');}catch(e){}" % ('on' if films else 'off'))
    pg.goto('http://127.0.0.1:%d/redbaron/index.html%s' % (srv.server_port, '?look=' + look if look else '')); pg.wait_for_timeout(600)
    pg.locator('#loadbox input[type=file]:not([webkitdirectory])').first.set_input_files(files); pg.wait_for_timeout(800)
    pg.locator('#loadbox button:has-text("Open the hangar")').click()
    return ctx, pg, errs
# every frame from the page's start: what is on the screen, run together ('load', 'cover', 'hangar', 'film', 'title:game',
# 'title:opening', 'title:ours', 'menu'), and every picture of ours that was ever shown in the shell
SEQ = """(()=>{const seq=window.__seq=[],art=window.__art=new Set();const tick=()=>{const S=document.getElementById('rbshell'),C=document.getElementById('rbcover'),ld=document.getElementById('load');let k;
  if(S&&!S.hidden){k=S.dataset.title?'title:'+S.dataset.title:[...S.querySelectorAll('button.plate')].some(b=>b.offsetParent)?'menu':'film';
    for(const im of S.querySelectorAll('img'))if(/\\/art\\//.test(im.src)&&im.style.opacity!=='0')art.add(im.src.split('/').pop());}
  else if(C)k='cover';else if(!ld||ld.style.display!=='none')k='load';else k='hangar';
  if(seq[seq.length-1]!==k)seq.push(k);if(k!=='menu'||seq.length<3)requestAnimationFrame(tick);};requestAnimationFrame(tick);})()"""
def start_seq(pg):
    pg.wait_for_function("window.__seq&&__seq[__seq.length-1]==='menu'", timeout=180000)
    return pg.evaluate("[__seq.slice(),[...__art]]")
def shot(pg, what):
    if SHOTS: pg.wait_for_timeout(400); pg.screenshot(path='%s/%s.png' % (SHOTS, what))
plate = lambda pg, i: pg.locator('#rbshell button.plate[data-id=%s]:visible' % i).first
bd = lambda pg: pg.evaluate("(document.querySelector('#rbshell .rlayer img.bd')||{}).src||''")
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'])
    # ================= Rabblings =================
    ctx, pg, errs = load(b, None)
    # ---- the opening ----
    pg.wait_for_selector('#rbshell img[data-id=opening]', state='attached', timeout=180000)
    k = pg.evaluate("[...document.querySelectorAll('#rbshell img[data-id=opening]')].map(i=>i.src.split('/').pop())")
    check(k == ['opening-1.jpg', 'opening-2.jpg', 'opening-3.jpg', 'opening-4.jpg'], 'Rabblings: the opening is our four paintings, in order ' + str(k))
    pg.wait_for_function("(document.querySelector('#rbshell img[data-id=opening][data-n=\"1\"]')||{}).style&&document.querySelector('#rbshell img[data-id=opening][data-n=\"1\"]').style.opacity==='1'", timeout=20000)
    check(pg.evaluate("!document.querySelector('#rbshell .skip').hidden"), 'Rabblings: Skip shows over the opening'); shot(pg, 'opening-1')
    pg.wait_for_function("document.querySelector('#rbshell img[data-id=opening][data-n=\"2\"]').style.opacity==='1'", timeout=8000)
    check(True, 'Rabblings: the second painting follows the first by itself'); shot(pg, 'opening-2')
    check(pg.evaluate("document.querySelector('#rbshell').innerText.trim().split(/\\s+/).filter(w=>w&&w!=='Skip').length") <= 2, 'Rabblings: no more than a word or two of text over the opening')
    pg.locator('#rbshell img[data-id=opening][data-n="2"]').click(force=True); pg.wait_for_timeout(300)
    check(pg.locator('#rbshell img[data-id=opening]').count() == 0, 'Rabblings: a click ends the opening at once')
    for i in range(6):   # the game's title, then our painted one: a key each
        if pg.locator('#rbshell button.plate[data-id=single]:visible').count(): break
        pg.keyboard.press('Space'); pg.wait_for_timeout(500)
    plate(pg, 'single').wait_for(state='visible', timeout=30000)
    seq, art = start_seq(pg)
    check(seq[:2] == ['load', 'cover'] and seq[2] in ('film', 'title:opening') and seq[-1] == 'menu' and 'hangar' not in seq and seq.count('menu') == 1, 'Rabblings: the start goes from the loading screen to black, the game\'s film and the title, with no hangar or menu between ' + str(seq))
    titles = [x for x in seq if x.startswith('title:')]
    check(titles == ['title:opening', 'title:ours'], 'Rabblings: our paintings and then our title, never the game\'s title as well ' + str(titles))
    # ---- the rooms ----
    plate(pg, 'single').click(); pg.wait_for_function("rb.shell.room==='single'")
    check(bd(pg).endswith('/art/room-single.jpg'), 'Rabblings: our tent behind Single Mission ' + bd(pg)[-30:]); shot(pg, 'room-single')
    plate(pg, 'menu').click(); pg.wait_for_function("!rb.shell.room")
    plate(pg, 'options').click(); pg.wait_for_function("rb.shell.room==='prefs'")
    check(bd(pg).endswith('/art/room-prefs.jpg'), 'Rabblings: our workshop behind Preferences'); shot(pg, 'room-prefs')
    plate(pg, 'realism').click(); pg.wait_for_selector('#rbshell [data-id=realism-panel]')
    pl = pg.evaluate("(()=>{const p=document.querySelector('#rbshell [data-id=rplate]'),k=document.querySelector('#rbshell [data-id=rknob] img');return [p?p.src.split('/').pop():null,k?k.src.split('/').pop():null]})()")
    check(pl == ['slider-plate.png', 'slider-knob.png'], 'Rabblings: our brass groove and knob on the realism slider ' + str(pl))
    r = pg.evaluate("(()=>{const a=document.querySelector('#rbshell [data-id=rplate]').getBoundingClientRect(),k=document.querySelector('#rbshell [data-id=rknob]').getBoundingClientRect();return [a.left,a.right,a.top,a.bottom,(k.left+k.right)/2,(k.top+k.bottom)/2]})()")
    check(r[0] < r[4] < r[1] and r[2] < r[5] < r[3], 'Rabblings: the knob sits in the groove ' + str([round(x) for x in r]))
    pg.locator('#rbshell [data-id=rknob]').focus(); pg.keyboard.press('ArrowLeft'); pg.wait_for_timeout(150)
    check(pg.locator('#rbshell [data-id=rknob]').get_attribute('data-place') == '3', 'Rabblings: the slider still moves by its keys'); shot(pg, 'realism-panel')
    pg.locator('#rbshell [data-id=roptions]').click(); pg.wait_for_function("rb.shell.room==='realism'")
    check(bd(pg).endswith('/art/room-prefs.jpg') and pg.locator('#rbshell canvas.bd.keep').count() == 1, 'Rabblings: Realism Options over our workshop, the game\'s board of words kept on it')
    shot(pg, 'room-realism'); pg.locator('#rbshell .plate[data-id=cancel]').click(); pg.wait_for_function("rb.shell.room==='prefs'")
    plate(pg, 'flynow').click(); pg.wait_for_function("rb.shell.room==='flynow'")
    check(bd(pg).endswith('/art/room-prefs.jpg') and pg.locator('#rbshell canvas.bd.keep').count() == 1, 'Rabblings: Fly Now\'s settings over our workshop, the game\'s boards kept on it'); shot(pg, 'room-flynow')
    pg.locator('#rbshell .plate[data-id=cancel]').click(); pg.wait_for_function("rb.shell.room==='prefs'"); plate(pg, 'back').click(); pg.wait_for_function("!rb.shell.room")
    plate(pg, 'aces').click(); pg.wait_for_function("rb.shell.room==='aces'"); pg.wait_for_selector('#rbshell .rpanel .pick')
    check(bd(pg).endswith('/art/room-aces.jpg'), 'Rabblings: our mess room behind Ace Preview'); shot(pg, 'room-aces')
    pg.locator('#rbshell [data-id=b-acesbook]').click(); pg.wait_for_function("rb.shell.room==='acesbook'"); check(True, 'Rabblings: the game\'s Historical Aces book a button away'); pg.keyboard.press('Escape'); pg.wait_for_function("!rb.shell.room"); plate(pg, 'aces').click(); pg.wait_for_function("rb.shell.room==='aces'")
    plate(pg, 'menu').click(); pg.wait_for_function("!rb.shell.room")
    plate(pg, 'campaign').click(); pg.wait_for_function("rb.shell.room==='campaign'"); pg.wait_for_selector('#rbcareer.inroom button:has-text("New pilot")', timeout=60000)
    pg.locator('#rbcareer.inroom button:has-text("New pilot")').click(); pg.wait_for_selector('#rbcareer.inroom input')
    pg.locator('#rbcareer.inroom input').nth(1).fill('Tester'); pg.locator('#rbcareer.inroom button:has-text("Enlist")').click(); pg.wait_for_function("rb.career.pilot", timeout=20000)
    pg.evaluate("const p=rb.career.pilot;p.medals.push({day:p.day,medal:14},{day:p.day,medal:13},{day:p.day,medal:12})")
    plate(pg, 'medals').click(); pg.wait_for_function("rb.shell.room==='medals'"); pg.wait_for_selector('#rbshell .rmedal')
    check(bd(pg).endswith('/art/medal-case.jpg'), 'Rabblings: our medal case')
    m = pg.evaluate("(()=>{const L=document.querySelector('#rbshell .rlayer').getBoundingClientRect();return [...document.querySelectorAll('#rbshell .rmedal')].map(e=>{const r=e.getBoundingClientRect();return [(r.left+r.right)/2/L.width*640-L.left/L.width*640,(r.top+r.bottom)/2/L.height*480-L.top/L.height*480]})})()")
    check(len(m) == 3 and all(172 <= x <= 444 and 78 <= y <= 210 for x, y in m), 'Rabblings: the medals lie on our case\'s felt ' + str([[round(a) for a in q] for q in m])); shot(pg, 'room-medals')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    # ---- the cockpit: our board, the holes where the game puts the dials ----
    pg.evaluate("rb.shell.leave()"); pg.wait_for_timeout(300)
    def fly(plane):
        pg.evaluate("n=>{const p=document.getElementById('plane');p.value=String([...p.options].find(o=>o.textContent===n).value);p.dispatchEvent(new Event('change'));const s=document.getElementById('mission');s.value='free';s.dispatchEvent(new Event('change'));}", plane)
        pg.locator('#fly').click(); pg.wait_for_function("window.rb&&rb.me", timeout=180000); pg.wait_for_timeout(800)
        pg.evaluate("rb.view='cockpit'"); pg.evaluate("RabRBPit.look.quick='panel'")
        pg.wait_for_function("RabRBPit.board&&RabRBPit.faces&&RabRBPit.faces.length>0", timeout=30000); pg.wait_for_timeout(1200)
        if SHOTS:
            shot(pg, 'cockpit-' + plane.replace(' ', '-'))
            d = pg.evaluate("RabRBPit.canvas.toDataURL('image/png')"); open('%s/panel-%s.png' % (SHOTS, plane.replace(' ', '-')), 'wb').write(base64.b64decode(d.split(',')[1]))
        B = pg.evaluate("(()=>{const B=RabRBPit.board,g=B.canvas.getContext('2d');return {material:B.material,holes:B.holes.map(h=>{const d=g.getImageData(h.x,h.y,1,1).data;return [h.kind,h.x,h.y,h.w,h.h,d[0]+d[1]+d[2],d[3]]})}})()")
        pg.evaluate("rb.view='chase'"); pg.evaluate("rb.back()"); pg.wait_for_timeout(500)
        return B
    for plane, letter, want in [('Fokker E.III', 'G', 'dark-wood'), ('Sopwith Pup', 'A', 'light-wood'), ('Spad XIII', 'F', 'grey-metal'), ('Sopwith Snipe', 'A', 'aluminium')]:
        B = fly(plane); P = PANELS.get(letter, [])
        check(B['material'] == want, 'Rabblings, %s: our %s panel board (%s)' % (plane, want, B['material']))
        at = {(k, x, y) for k, x, y, w, h, _, _ in [(q[0], q[1], q[2], q[3], q[4], 0, 0) for q in B['holes']]}
        ok = len(B['holes']) == len(P) and all(any(h[0] == k and abs(h[1] - (x + h[3] / 2)) <= 1 and abs(h[2] - (y + h[4] / 2)) <= 1 for h in B['holes']) for k, x, y in P)
        check(ok, 'Rabblings, %s: a hole for each of the %d dials, where the game\'s panel file puts it' % (plane, len(P)))
        check(all(lum < 80 and a > 200 for *_, lum, a in B['holes']), 'Rabblings, %s: each hole dark through to the back %s' % (plane, [h for h in B['holes'] if not (h[5] < 80 and h[6] > 200)][:4]))
    # ---- winter ground: Fly Now in winter ----
    pg.evaluate("localStorage.setItem('rb3d.flynow',JSON.stringify({plane:4,foePlane:null,skill:'veteran',minutes:2,hour:11,weather:0,season:2}))")
    pg.evaluate("rb.single({kind:'dog',plane:4,foes:1,wingmen:0,skill:'veteran'})"); pg.wait_for_function("window.rb&&rb.world&&rb.fight", timeout=180000); pg.wait_for_timeout(1500)
    g = pg.evaluate("""(()=>{const F=rb.world.gfiles,k=n=>{const b=F.get(n);if(!b)return null;const m=RabRB.bitmap(b);return m.rgba?'ours':'game';};
       return {key:rb.world.gkey,river:k('snriver1.bmp'),road:k('snroad1.bmp'),rail:k('snrail1.bmp'),trench:k('strench1.bmp'),wrecked:k('snomansl.bmp'),snow:k('snow3.bmp'),village:k('svillg01.bmp'),
         woods:k('snforst1.bmp'),lake:k('snlake1.bmp'),hills:k('snmtn1.bmp'),aero:k('snaero.bmp'),scarred:k('sndevas2.bmp'),fields:k('snfarm.bmp'),pl:typeof RabRBPL}})()""")
    check(g['key'].endswith(':w:winter'), 'Rabblings: Fly Now set to winter flies over winter ground ' + g['key'])
    check(all(g[x] == 'ours' for x in ('river', 'road', 'rail', 'trench', 'wrecked')), 'Rabblings, winter: our own rivers, roads, rails and front ' + str(g))
    check(all(g[x] == 'ours' for x in ('snow', 'village', 'woods', 'lake', 'hills', 'aero', 'scarred', 'fields')), 'Rabblings, winter: our own open land, villages, woods, lakes, hills, aerodromes and fields too ' + str(g))
    check(g['pl'] == 'undefined', 'Rabblings: no fill-in ground is loaded')
    pg.evaluate("rb.camera.position.y+=400"); shot(pg, 'ground-winter'); pg.evaluate("rb.back()"); pg.wait_for_timeout(300)
    check(not errs, 'Rabblings: no page errors ' + str(errs[:3])); ctx.close()
    # ================= Classic =================
    ctx, pg, errs = load(b, 'c')
    plate(pg, 'single').wait_for(state='visible', timeout=180000)
    seq, art = start_seq(pg)
    check(seq[:2] == ['load', 'cover'] and seq[-1] == 'menu' and 'hangar' not in seq and seq.count('menu') == 1, 'Classic: the start goes from the loading screen to black, the game\'s film and its title, with no hangar or menu between ' + str(seq))
    check([x for x in seq if x.startswith('title:')] == ['title:game'] and 'film' in seq, 'Classic: the Sierra film, then the game\'s own title alone ' + str(seq))
    check(not art, 'Classic: none of our pictures in the start ' + str(art))
    check(pg.locator('#rbshell img[data-id=opening]').count() == 0, 'Classic: no opening paintings')
    plate(pg, 'single').click(); pg.wait_for_function("rb.shell.room==='single'"); check(bd(pg) == '', 'Classic: the game\'s own Single Mission room')
    pg.keyboard.press('Escape'); pg.wait_for_function("!rb.shell.room"); plate(pg, 'options').click(); pg.wait_for_function("rb.shell.room==='prefs'"); plate(pg, 'realism').click(); pg.wait_for_selector('#rbshell [data-id=realism-panel]')
    check(bd(pg) == '' and pg.locator('#rbshell [data-id=rplate]').count() == 0, 'Classic: the game\'s own preferences and slider'); pg.keyboard.press('Escape')
    pg.evaluate("rb.shell.leave()"); pg.wait_for_timeout(300)
    pg.evaluate("n=>{const p=document.getElementById('plane');p.value=String([...p.options].find(o=>o.textContent===n).value);p.dispatchEvent(new Event('change'));}", 'Spad XIII')
    pg.locator('#fly').click(); pg.wait_for_function("window.rb&&rb.me", timeout=180000); pg.evaluate("rb.view='cockpit'"); pg.wait_for_function("RabRBPit.faces&&RabRBPit.faces.length>0", timeout=30000); pg.wait_for_timeout(800)
    check(pg.evaluate("RabRBPit.board") is None, 'Classic: the game\'s own dashboard, no board of ours'); pg.evaluate("rb.view='chase'"); pg.evaluate("rb.back()")
    check(not errs, 'Classic: no page errors ' + str(errs[:3])); ctx.close()
    # ================= the look changed while a title is up =================
    ctx, pg, errs = load(b, 'r')
    pg.wait_for_function("document.querySelector('#rbshell')&&document.querySelector('#rbshell').dataset.title==='opening'", timeout=180000)
    pg.evaluate("RabRBLook.how.all('c')"); pg.wait_for_timeout(500)
    check(pg.evaluate("[document.querySelector('#rbshell').dataset.title,document.querySelectorAll('#rbshell img[data-id=opening]').length]") == ['game', 0], 'Slider to Classic in our opening: the game\'s title at once, our paintings gone'); shot(pg, 'swap-to-classic')
    pg.evaluate("RabRBLook.how.all('r')"); pg.wait_for_timeout(500)
    check(pg.evaluate("document.querySelector('#rbshell').dataset.title") == 'ours', 'Slider back to Rabblings on the game\'s title: our painted title in its place'); shot(pg, 'swap-to-ours')
    pg.evaluate("RabRBLook.how.all('c')"); pg.wait_for_timeout(500)
    check(pg.evaluate("[document.querySelector('#rbshell').dataset.title,document.querySelectorAll('#rbshell img[data-id=title]').length]") == ['game', 0], 'And to Classic on our title: the game\'s again, ours gone')
    seq, art = start_seq(pg)
    check(seq.count('menu') == 1 and 'hangar' not in seq and seq[-2] == 'title:game', 'Each change shows one title in place of the other, then the menu ' + str(seq))
    check(not errs, 'Slider: no page errors ' + str(errs[:3])); ctx.close()
    b.close()
print(('FAILED ' if bad else '') + '%d of %d checks passed (rbgem_page)' % (n - bad, n)); sys.exit(1 if bad else 0)
