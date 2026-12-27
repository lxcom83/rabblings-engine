"""Red Baron 3D in a real browser: a mod's loose replacement files (ui/loadscreen.js, mod/mods.js, redbaron/rbfiles.js).
     python3 tests/rbloose_page.py <the game's folder (the one holding Data)>
   Needs playwright with chromium. A made-up mod of one loose file: the player's own pnames.dat with one plane's name
   changed (written to a temporary folder outside the repository and removed after). It is picked on its own in Step 2
   (the mods' picker), then in Step 1 after the game, then in a zip, and each time the hangar must show the changed name,
   the archived pnames.dat being read from the loose copy as the program does. Nothing of the game is kept anywhere."""
import functools,http.server,threading,sys,os,tempfile,shutil,zipfile,subprocess,json
from playwright.sync_api import sync_playwright
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
if len(sys.argv)<2: print('give the game\'s folder');sys.exit(2)
A=sys.argv[1].rstrip('/');D=A+'/Data'
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
tmp=tempfile.mkdtemp(prefix='rbloose-')
# the player's own pnames.dat, its first plane's name changed to one of the same length: read with the engine's own reader
js="const R=require(%s),fs=require('fs');const b=Buffer.from(R.vol(fs.readFileSync(%s)).get('pnames.dat'));const n='Fokker E.III',i=b.indexOf(n);if(i<0)process.exit(3);b.write('Test Tank 01',i);fs.writeFileSync(%s,b);"%(json.dumps(ROOT+'/redbaron/rbfiles.js'),json.dumps(D+'/rb.vol'),json.dumps(tmp+'/PNAMES.DAT'))
subprocess.run(['node','-e',js],check=True)
with zipfile.ZipFile(tmp+'/tankmod.zip','w') as z: z.write(tmp+'/PNAMES.DAT','Data/PNAMES.DAT')
files=[D+'/rb.vol',D+'/3dpatch/3dpatch.vol',D+'/Acspecs.dat',D+'/FMPARAMS.DAT',D+'/FMPARAM3.DAT',D+'/ACSPECS3.DAT',D+'/OBJDAT.DAT',D+'/BARON0.TED']
n=0;bad=0
def check(ok,what):
    global n,bad;n+=1
    if not ok: bad+=1;print('FAIL  '+what)
    elif '-v' in sys.argv: print('ok    '+what)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    for how in ('step 2, loose','step 1, after the game','step 2, a zip','none'):
        ctx=b.new_context(viewport={'width':1000,'height':700});pg=ctx.new_page();errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)[:200]));pg.on('console',lambda m:m.type=='error' and errs.append(m.text[:200]))
        pg.goto('http://127.0.0.1:%d/redbaron/index.html?shell=0'%srv.server_port);pg.wait_for_timeout(600)
        g=pg.locator('#loadbox .rl-d1 input[type=file]:not([webkitdirectory])').first;m=pg.locator('#loadbox .rl-d2 input[type=file]:not([webkitdirectory])').first
        g.set_input_files(files);pg.wait_for_timeout(500)
        if how=='step 2, loose': m.set_input_files([tmp+'/PNAMES.DAT'])
        if how=='step 1, after the game': g.set_input_files([tmp+'/PNAMES.DAT'])
        if how=='step 2, a zip': m.set_input_files([tmp+'/tankmod.zip'])
        pg.wait_for_timeout(900)
        rep=pg.evaluate("document.querySelector('#loadbox .rl-mods').textContent");go=pg.evaluate("document.querySelector('#loadbox .rl-go').textContent")
        if how.startswith('step 2'): check('with 1 mod' in go,how+': the Start button counts the mod ('+go+') '+rep[:160])
        if how=='step 2, loose': check('Loose files were read' in rep,how+': the report says the loose files were read as a mod of their own')
        pg.click('#loadbox .rl-go');pg.wait_for_function('window.rb&&rb.model',timeout=90000);pg.wait_for_timeout(400)
        names=pg.evaluate("[...document.getElementById('plane').options].map(o=>o.textContent)");hud=pg.evaluate("document.getElementById('hud').textContent")
        if how=='none': check('Fokker E.III' in names and 'Test Tank 01' not in names,how+': the game\'s own names without the mod')
        else:
            check('Test Tank 01' in names and 'Fokker E.III' not in names,how+': the loose pnames.dat is read in the archive\'s place '+str(names[:3]))
            check('With mod files' in hud,how+': the hangar says mod files are in use')
        check(not errs,how+': no errors '+str(errs[:2]))
        ctx.close()
finally: shutil.rmtree(tmp,ignore_errors=True)
print('red baron loose files: '+(str(bad)+' of '+str(n)+' FAILED' if bad else 'all '+str(n)+' checks passed'));sys.exit(1 if bad else 0)
