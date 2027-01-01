"""The Master Rule: while the shared Rabblings menu (ui/menu.js) is open the game is fully paused. Each game is played, the
menu opened mid-play (F10) and left 3 s: the game's clock, its own time, the player's place and every sound source must not
have moved; then Resume, and they move again. In the Skies page the controller's readout and its B button are tried too.

    python3 tests/pause_page.py [game ...] [-v]
Games whose files are not on this machine are skipped and named. Folders (environment, else the usual place): AOE_DIR,
AOTD_DIR, RB_DIR (the folder holding Data), DOOM_WAD."""
import functools, glob, http.server, os, sys, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AOE = os.environ.get('AOE_DIR', '/home/claude/gen/aoe/zip')
AOTD = os.environ.get('AOTD_DIR', '/home/claude/gen/aotd/files/AcesOTD')
RB = os.environ.get('RB_DIR', '/home/claude/gen/rb3d/inst/app')
WAD = os.environ.get('DOOM_WAD', '/tmp/dwad/DOOM2.WAD')
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
base = 'http://127.0.0.1:%d/' % srv.server_port
fails = []
def check(ok, what):
    if not ok: fails.append(what); print('FAIL  ' + what)
    elif '-v' in sys.argv: print('ok    ' + what)
# every sound source the page makes is noted, and a controller of the test's own stands ready
SPY = """window.__ac=[];window.__media=new Set();
for(const n of ['AudioContext','webkitAudioContext']){const A=window[n];if(A)window[n]=class extends A{constructor(...a){super(...a);__ac.push(this);}};}
const play=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){__media.add(this);return play.apply(this,arguments);};
window.__pad=null;navigator.getGamepads=()=>[window.__pad];"""
SOUND = "({ac:__ac.map(c=>[c.state,c.currentTime]),media:[...__media].map(a=>[a.paused,a.currentTime])})"

def files_of(folder, names): return [os.path.join(folder, f) for f in os.listdir(folder) if f.upper() in names]
def load(pg, files):
    pg.wait_for_selector('#loadbox input[type=file]', state='attached')
    pg.locator('#loadbox input[type=file]:not([webkitdirectory])').first.set_input_files(files); pg.wait_for_timeout(1200)

def aces(pg):
    load(pg, files_of(AOE, ('SIM1.DYN', 'SIM2.DYN', 'COMMON1.DYN', 'SHELL1.DYN')))
    pg.get_by_role('button', name='Open the hangar').click(); pg.wait_for_function("!document.getElementById('bar').hidden", timeout=120000)
    pg.mouse.click(500, 300); pg.evaluate('RabAcesPage.fly()'); pg.wait_for_function("RabAcesPage.state().mode==='fly'&&RabAcesPage.me", timeout=120000)
def edefence(pg):
    pg.wait_for_function('window.RabED&&RabED.ready', timeout=60000); pg.mouse.click(5, 300); pg.click('#newb'); pg.wait_for_timeout(500)
    sys.path.insert(0, os.path.join(ROOT, 'tests'))
    src = open(os.path.join(ROOT, 'tests', 'edefence_page.py')).read(); env = {}
    for name in ('INJECT', 'FLY'):
        i = src.index(name + ' = """'); exec(src[i:src.index('"""', src.index('"""', i) + 3) + 3], env)
    uid = pg.evaluate(env['INJECT'], ['mote', -32.2, 152.3]); pg.evaluate(env['FLY'], [uid]); pg.wait_for_function("RabED.mode==='air'&&RabED.A", timeout=120000)
def skies(pg):
    pg.wait_for_function('window.RabSkies&&RabSkies.missions.length', timeout=60000); pg.mouse.click(5, 300); pg.evaluate('RabSkies.fly()')
    pg.wait_for_function('RabSkies.me', timeout=240000); pg.wait_for_timeout(500); pg.keyboard.press('Enter'); pg.keyboard.press('Digit9')   # the brief away, full throttle
def deep(pg):
    pg.wait_for_function('window.deepGame&&deepGame.world', timeout=60000); pg.mouse.click(5, 300); pg.evaluate("deepGame.start('free');deepGame.world.boat.order('telegraph','full')")
def aotd(pg):
    files = [os.path.join(d, f) for d, _, fs in os.walk(AOTD) for f in fs if not f.upper().endswith(('.EXE', '.386', '.DIG', '.RBT', '.DRV')) and not any(x in d.upper().split('/') for x in ('INN', 'INSTALL', 'OLM'))]
    load(pg, files); pg.locator('#loadbox button.rl-go').first.click(); pg.wait_for_function('window.aotd&&aotd.ready', timeout=120000)
    def item(pred):
        pg.wait_for_function("(p)=>!!aotd.rooms.items().find(new Function('x','return '+p))", arg=pred, timeout=30000)
        x, y = pg.evaluate("(p)=>{const i=aotd.rooms.items().find(new Function('x','return '+p));return [i.x+Math.floor(i.w/2),i.y+Math.floor(i.h/2)];}", pred)
        box = pg.locator('#scr').bounding_box(); pg.mouse.click(box['x'] + (x + .5) * box['width'] / 320, box['y'] + (y + .5) * box['height'] / 200); pg.wait_for_timeout(400)
    for words in ('SINGLE MISSION', 'CONVOY ENCOUNTER', 'Accept'): item("x.type===1&&(x.text==='%s'||x.name==='%s')" % (words, words))
    pg.keyboard.press('Enter'); pg.wait_for_function("aotd.mode==='sea'&&aotd.sea", timeout=60000); pg.evaluate("aotd.sea.order('telegraph','flank')")
def redbaron(pg):
    D = RB + '/Data'
    want = [D + '/' + f for f in ['rb.vol', '3dpatch/3dpatch.vol', 'Acspecs.dat', 'FMPARAMS.DAT', 'FMPARAM3.DAT', 'ACSPECS3.DAT', 'rbshell.vol', 'OBJDAT.DAT', 'BARON0.TED']]
    want += glob.glob(RB + '/Shellsnd/*') + glob.glob(D + '/Sound/*')
    load(pg, [f for f in want if os.path.isfile(f)])
    pg.locator('#loadbox button:has-text("Open the hangar")').click(); pg.wait_for_function('window.rb&&rb.model', timeout=180000); pg.wait_for_timeout(500)
    pg.click('#fly'); pg.wait_for_function('rb.me&&rb.fight', timeout=240000)
def doom(pg):
    load(pg, [WAD]); pg.locator('#loadbox .rl-go').click(); pg.wait_for_function("window.dlab&&dlab.scene==='title'", timeout=180000)
    pg.evaluate('dlab.newGame()'); pg.wait_for_function("dlab.scene==='play'", timeout=60000); pg.keyboard.down('ArrowLeft')
def ascension(pg):
    pg.wait_for_function('window.demo', timeout=60000); pg.click('#go'); pg.wait_for_timeout(300); pg.keyboard.down('KeyW')

# page, how to get into play, the game's own [time, place], and whether it makes any sound, the files it needs
GAMES = {
 'aces': ('aces/index.html', aces, "[0,RabAcesPage.me.pos.toArray()]", True, AOE + '/SIM1.DYN'),
 'edefence': ('edefence/index.html', edefence, "[RabED.state.t,RabED.A.me.pos.toArray()]", True, None),
 'skies': ('skies/index.html', skies, "[RabSkies.mine.p.shots||0,RabSkies.me.pos.toArray()]", False, None),
 'deep': ('deep/index.html', deep, "[deepGame.world.time,[deepGame.world.boat.x,deepGame.world.boat.z]]", False, None),
 'aotd': ('aotd/index.html?seed=11', aotd, "[aotd.sea.world.time,[aotd.sea.world.boat.x,aotd.sea.world.boat.z]]", True, AOTD + '/AOD.EXE'),
 'redbaron': ('redbaron/index.html', redbaron, "[0,rb.me.pos.toArray()]", True, RB + '/Data/rb.vol'),
 'doom': ('doom/index.html', doom, "[dlab.ST.time,[dlab.P.x,dlab.P.y,dlab.P.yaw]]", True, WAD),
 'ascension': ('ascension/demo/index.html', ascension, "[demo.tally.time,[demo.P.x,demo.P.y,demo.P.z]]", True, None),
}
# the Stick panel and the Input test hold the game as the menu does, and they nest: anything open, held; all closed, running
NEO = """window.__pad={id:'T.Flight Hotas NEO (Vendor: 044f Product: 2800)',index:0,connected:true,mapping:'',timestamp:0,
axes:[0,0,0,0,0,0,0,0,0,3.2857142857142856],buttons:Array.from({length:14},()=>({pressed:false,value:0}))}"""
def sticks(name, pg, get):
    def held(what):
        pg.wait_for_timeout(500); a = get(); pg.wait_for_timeout(1200); b = get(); check(a == b, name + ': held, %s (%s -> %s)' % (what, a, b))
    def runs(what):
        pg.wait_for_timeout(500); a = get(); pg.wait_for_timeout(1500); b = get(); check(b[0] > a[0] + 500 and b[1] != a[1], name + ': running, %s (%s -> %s)' % (what, a, b))
    pg.evaluate('window.RabInputDebug&&RabInputDebug.close()'); pg.evaluate(NEO); pg.wait_for_timeout(300)
    pg.keyboard.press('F10'); pg.wait_for_selector('.rab-menu', state='visible'); pg.click('.rab-mtabs button[data-t=controls]')
    b = pg.locator('.rab-act[data-act=stick]')
    if not b.count(): b = pg.locator('.rab-mrow button:text-is("Set up")')
    b.first.click(); pg.wait_for_selector('#rabsticks'); held('the Stick panel opened from the menu')
    width = "document.querySelector('#rabsticks .bar[data-k=throttle] i').style.width"
    w = pg.evaluate(width); pg.evaluate('__pad.axes[2]=-1'); pg.wait_for_timeout(400)
    check(pg.evaluate(width) != w and pg.inner_text('#rabsticks .thrnow') == '100%', name + ": the panel's throttle bar is live while held (%s -> %s)" % (w, pg.evaluate(width)))
    pg.locator('#rabsticks button:text-is("Close")').click(); pg.wait_for_timeout(300)
    check(pg.is_visible('.rab-menu') and not pg.locator('#rabsticks').count(), name + ': Close goes back to the menu'); held('back in the menu')
    pg.click('.rab-resume'); runs('after the Stick panel and Resume')
    pg.evaluate('RabSticks.open()'); held('the Stick panel opened by itself')
    pg.keyboard.press('F10'); pg.wait_for_selector('.rab-menu', state='visible'); held('the menu over the panel'); pg.click('.rab-resume'); held('the menu closed, the panel still up')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300); check(not pg.locator('#rabsticks').count() and not pg.is_visible('.rab-menu') and not pg.locator('.rbsim').count(), name + ': Escape closes the panel and does nothing else')
    runs('the panel closed')
    pg.evaluate('RabInputDebug.open()'); held('the Input test'); pg.click('#rabinputdebug [data-k=close]'); runs('the Input test closed')
    pg.keyboard.press('F10'); pg.wait_for_selector('.rab-menu', state='visible'); pg.click('.rab-mtabs button[data-t=controls]'); b.first.click(); pg.wait_for_selector('#rabsticks')
    pg.click('#rabsticks button:has-text("Input test")'); held('from the Stick panel on to the Input test'); pg.click('#rabinputdebug [data-k=close]'); pg.wait_for_timeout(300)
    check(pg.is_visible('.rab-menu'), name + ': that goes back to the menu too'); pg.click('.rab-resume'); runs('everything closed')

only = [a for a in sys.argv[1:] if not a.startswith('-')]
done, skipped = [], []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'])
    for name, (url, play, state, sounds, need) in GAMES.items():
        if only and name not in only: continue
        if need and not os.path.exists(need): skipped.append(name); continue
        ctx = b.new_context(viewport={'width': 1000, 'height': 640}); pg = ctx.new_page(); errs = []
        pg.set_default_timeout(180000); pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.add_init_script(SPY)
        get = lambda: pg.evaluate("[performance.now(),%s]" % state)
        try:
            pg.goto(base + url); play(pg); pg.wait_for_timeout(2500)
            a = get(); s = pg.evaluate(SOUND); pg.wait_for_timeout(1500); a2 = get(); s2 = pg.evaluate(SOUND)
            check(a2[1] != a[1], name + ': in play before the menu (%s)' % a2[1])
            live = any(c[0] == 'running' for c in s2['ac']) or any(not m[0] for m in s2['media'])
            check(live or not sounds, name + ': sound going before the menu %s' % s2)
            if name == 'skies':
                pg.evaluate("window.__mk=(x,b)=>({id:'Test pad (STANDARD GAMEPAD)',index:0,connected:true,mapping:'standard',timestamp:performance.now(),axes:[x,0,0,0],buttons:Array.from({length:17},(_, i)=>({pressed:i===b,value:i===b?1:0}))});__pad=__mk(0,-1);RabInputDebug.open({auto:true})")
            pg.keyboard.press('F10'); pg.wait_for_selector('.rab-menu', state='visible'); pg.wait_for_timeout(700)
            q = get(); qs = pg.evaluate(SOUND); pg.wait_for_timeout(3000); r = get(); rs = pg.evaluate(SOUND)
            check(q == r, name + ': clock, time and place still for 3 s with the menu open %s -> %s' % (q, r))
            check(qs == rs and not any(c[0] == 'running' for c in rs['ac']) and all(m[0] for m in rs['media']), name + ': no sound source advanced %s -> %s' % (qs, rs))
            # a tap or a key in the menu starts no sound
            pg.locator('.rab-mtabs button').last.click(); pg.wait_for_timeout(500)
            check(not any(c[0] == 'running' for c in pg.evaluate(SOUND)['ac']), name + ': a press in the menu starts no sound')
            if name == 'skies':
                words = "document.body.innerText.length+':'+[...document.querySelectorAll('i')].map(i=>i.style.width).join()"
                was = pg.evaluate(words); pg.evaluate('__pad=__mk(0.8,-1)'); pg.wait_for_timeout(600)
                check(pg.evaluate(words) != was, name + ": the controller's readout moves while held")
                pg.evaluate('__pad=__mk(0,1)'); pg.wait_for_timeout(500); pg.evaluate('__pad=__mk(0,-1)')
                check(not pg.is_visible('.rab-menu'), name + ": the controller's B closes the menu")
            if pg.is_visible('.rab-menu'): pg.click('.rab-resume')
            pg.wait_for_timeout(2500); z = get(); zs = pg.evaluate(SOUND)
            check(z[0] > r[0] + 500 and z[1] != r[1], name + ': time moves again after Resume %s -> %s' % (r, z))
            if sounds and live: check(any(c[0] == 'running' and (i >= len(rs['ac']) or c[1] > rs['ac'][i][1]) for i, c in enumerate(zs['ac'])) or any(not m[0] for m in zs['media']), name + ': sound goes on after Resume %s' % zs)
            if pg.evaluate('!!window.RabSticks'): sticks(name, pg, get)
            check(not errs, name + ': no page errors %s' % errs[:3]); done.append(name)
        except Exception as e: check(False, name + ': ' + str(e)[:300] + ' ' + str(errs[:2]))
        ctx.close()
    b.close()
print('pause page: %d games checked (%s), %d failed%s' % (len(done), ' '.join(done), len(fails), ('; skipped, files not here: ' + ' '.join(skipped)) if skipped else ''))
sys.exit(1 if fails else 0)
