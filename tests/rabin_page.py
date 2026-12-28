"""The Rabblings button in each game's own menu (Master Rules, "The way in from the game's own menu", 29 December 2026), in a
real browser: it is there, with the letter badge, in Classic and in Rabblings; it opens the one Rabblings menu; that menu has the
Classic / Rabblings slider on its first tab where the game has one. Red Baron 3D and Aces of the Deep are checked in their own
page tests (rbkeys_page.py, aotd_page.py), with the player's own files.
    python3 tests/rabin_page.py [folder for pictures] [--doom DOOM2.WAD] [--aces the Aces Over Europe folder]
Doom is checked only with --doom (the player's own WAD, never kept in the repository); the pictures then show the game's art
and are to be kept private. The games of our own (Skies, Sea, Earth Defence) need no files."""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
args = [a for a in sys.argv[1:] if not a.startswith('--')]
SHOTS = args[0] if args else None
WAD = sys.argv[sys.argv.index('--doom') + 1] if '--doom' in sys.argv else None
if WAD in args: args.remove(WAD)
AOE = sys.argv[sys.argv.index('--aces') + 1] if '--aces' in sys.argv else None   # the folder holding the player's own SIM1.DYN, SIM2.DYN, COMMON1.DYN, SHELL1.DYN
if AOE in args: args.remove(AOE)
SHOTS = args[0] if args else None
if SHOTS: os.makedirs(SHOTS, exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
base = 'http://127.0.0.1:%d/' % srv.server_port
fails = []
def check(ok, what):
    print(('ok    ' if ok else 'FAIL  ') + what)
    if not ok: fails.append(what)
def shot(pg, n):
    if SHOTS: pg.wait_for_timeout(250); pg.screenshot(path=os.path.join(SHOTS, n + '.png'))
BADGE = "(s)=>{const b=document.querySelector(s),i=b&&b.querySelector('img.rab-inbadge');return !!(b&&b.offsetParent&&i&&/menu-badge-letter/.test(i.src)&&i.complete&&i.naturalWidth>0&&i.getBoundingClientRect().width>=28&&/Rabblings/.test(b.textContent));}"
def opens(pg, what, slider):
    check(pg.locator('.rab-menu').is_visible(), what + ': it opens the Rabblings menu')
    if slider: check(pg.locator('.rab-mbody .rab-ends').count() == 1 and pg.locator('.rab-mbody > input[type=range]').count() == 1, what + ': the Classic / Rabblings slider on its first tab')
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    def page(url, w=1100, h=760):
        ctx = b.new_context(viewport={'width': w, 'height': h}); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.set_default_timeout(120000)
        pg.goto(base + url); return pg, errs
    # ---------- Theatres of War: Air (ours): the menu screen ----------
    pg, errs = page('skies/index.html'); pg.wait_for_function('window.RabSkies && RabSkies.missions.length > 0', timeout=60000); pg.wait_for_timeout(500)
    check(pg.evaluate(BADGE, '#menu #rabb'), 'Skies: the menu has the Rabblings button, with the letter badge')
    shot(pg, 'skies-menu'); pg.click('#rabb'); opens(pg, 'Skies', False); shot(pg, 'skies-rabmenu')
    check(pg.locator('.rab-mrow', has_text='Weather').count() == 1 and pg.locator('.rab-mtabs button[data-t=sound]').count() == 1, 'Skies: the weather and quality are in it')
    pg.click('.rab-resume'); check(not pg.locator('.rab-menu').is_visible(), 'Skies: Resume puts it away')
    check(not errs, 'Skies: no page errors %s' % errs[:3]); pg.context.close()
    # ---------- Theatres of War: Sea (ours): the menu and the pause card ----------
    pg, errs = page('deep/index.html?still=1'); pg.wait_for_function('window.deepGame && deepGame.world', timeout=60000); pg.wait_for_timeout(800)
    check(pg.evaluate(BADGE, '#menu #rabm'), 'Sea: the menu has the Rabblings button, with the letter badge'); shot(pg, 'sea-menu')
    pg.click('#goFree'); pg.evaluate('deepGame.frame(3)'); pg.evaluate('deepGame.pause(true)')
    check(pg.evaluate(BADGE, '#pause #rabp'), 'Sea: the pause card has the Rabblings button'); shot(pg, 'sea-pause')
    pg.click('#rabp'); opens(pg, 'Sea', False); shot(pg, 'sea-rabmenu'); pg.click('.rab-resume')
    check(pg.locator('#pause').is_visible(), 'Sea: Resume goes back to the pause card'); check(not errs, 'Sea: no page errors %s' % errs[:3]); pg.context.close()
    # ---------- Theatres of War: Earth Defence (ours): the menu and the globe's bar ----------
    pg, errs = page('edefence/index.html'); pg.wait_for_function('window.RabED', timeout=60000); pg.wait_for_timeout(800)
    check(pg.evaluate(BADGE, '#menu #rabm'), 'Earth Defence: the menu has the Rabblings button, with the letter badge'); shot(pg, 'edefence-menu')
    pg.click('#newb'); pg.evaluate('RabED.step(1/30, 20)')
    check(pg.evaluate(BADGE, '#gbar #rabg'), 'Earth Defence: the globe\'s bar has the Rabblings button'); shot(pg, 'edefence-globe')
    pg.click('#rabg'); opens(pg, 'Earth Defence', False); shot(pg, 'edefence-rabmenu'); pg.click('.rab-resume')
    check(not errs, 'Earth Defence: no page errors %s' % errs[:3]); pg.context.close()
    # ---------- Doom, with the player's own WAD: the main menu's last row, in Classic and in Rabblings ----------
    if WAD:
        for look in ['c', 'r']:
            pg, errs = page('doom/index.html', 960, 720); pg.wait_for_timeout(600)
            pg.locator('#loadbox input[type=file]:not([webkitdirectory])').first.set_input_files([WAD]); pg.wait_for_timeout(1200)
            pg.click('#loadbox .rl-' + look); pg.locator('#loadbox .rl-go').click()
            pg.wait_for_function("window.dlab && dlab.scene === 'title'", timeout=120000); pg.wait_for_timeout(500)
            pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
            check(pg.evaluate('dlab.MENU.list') == 'main', 'Doom (%s): Escape opens the game\'s main menu' % look)
            pg.keyboard.press('ArrowUp'); pg.wait_for_timeout(600); shot(pg, 'doom-menu-' + look)   # from the first row up: the last, ours
            px = pg.evaluate("""(()=>{const c=document.getElementById('scr'),g=c.getContext('2d'),y=64+dlab.MENU.at*16,d=g.getImageData(97+8,y+7,1,1).data;let red=0;
              for(let x=117;x<230;x++)for(let k=1;k<14;k++){const e=g.getImageData(x,y+k,1,1).data;if(e[3]&&e[0]>e[2]+40)red++;}return [d[3],red];})()""")
            check(px[0] == 255 and px[1] > 40, 'Doom (%s): the Rabblings row under the game\'s own, its badge and its red letters drawn (%s)' % (look, px))
            pg.keyboard.press('Enter'); pg.wait_for_timeout(400); opens(pg, 'Doom (%s)' % look, True); shot(pg, 'doom-rabmenu-' + look)
            pg.click('.rab-resume'); pg.wait_for_timeout(200); check(pg.evaluate('dlab.MENU.list') == 'main', 'Doom (%s): Resume goes back to the game\'s menu' % look)
            check(not errs, 'Doom (%s): no page errors %s' % (look, errs[:3])); pg.context.close()
    # ---------- Aces Over Europe, with the player's own files: no menu of the game's drawn yet, so the badge; its settings moved in ----------
    if AOE:
        for look in ['c', 'r']:
            pg, errs = page('aces/index.html?look=%s' % look); pg.wait_for_timeout(600)
            pg.locator('#loadbox input[type=file]:not([webkitdirectory])').first.set_input_files([os.path.join(AOE, f) for f in ['SIM1.DYN', 'SIM2.DYN', 'COMMON1.DYN', 'SHELL1.DYN']]); pg.wait_for_timeout(1500)
            pg.locator('#loadbox .rl-go').click(); pg.wait_for_function("document.getElementById('load').style.display==='none'", timeout=120000); pg.wait_for_timeout(800)
            pg.evaluate('RabAcesPage.fly()'); pg.wait_for_timeout(2500)
            vis = pg.evaluate("[...document.querySelectorAll('#flybar button')].filter(b=>b.offsetParent).map(b=>b.id)")
            check(not any(k in vis for k in ('lookb', 'qualb', 'skyb', 'cumb', 'sndb2')), 'Aces (%s): the look, quality, sky and sound are not in the bar %s' % (look, vis))
            pg.keyboard.press('F10'); pg.wait_for_timeout(300); opens(pg, 'Aces (%s)' % look, True); shot(pg, 'aces-rabmenu-' + look)
            pg.click('.rab-mtabs button[data-t=sound]'); check(pg.locator('.rab-mrow', has_text='Music').count() == 1 and pg.locator('.rab-mrow', has_text='Quality').count() == 1, 'Aces (%s): Sound, Music, Volume and Quality are in it' % look)
            pg.click('.rab-resume'); check(not errs, 'Aces (%s): no page errors %s' % (look, errs[:3])); pg.context.close()
    b.close()
print('rabin page: ' + ('all passed' if not fails else '%d FAILED' % len(fails)))
sys.exit(1 if fails else 0)
