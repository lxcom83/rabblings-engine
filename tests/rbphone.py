"""Shared by rbtouch_page.py and rbpad_page.py: Red Baron 3D served to a real browser with the player's own files, its rooms
   opened one by one."""
import functools,http.server,threading,glob,os
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
def serve():
    s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=ROOT));threading.Thread(target=s.serve_forever,daemon=True).start()
    return 'http://127.0.0.1:%d/redbaron/index.html'%s.server_port
def ci(folder,name):
    for f in glob.glob(folder+'/*'):
        if os.path.basename(f).lower()==name.lower(): return f
def files(A):
    D=A+'/Data'
    out=[D+'/rb.vol',D+'/3dpatch/3dpatch.vol',D+'/Acspecs.dat',D+'/FMPARAMS.DAT',D+'/FMPARAM3.DAT',D+'/ACSPECS3.DAT',D+'/rbshell.vol',D+'/OBJDAT.DAT',D+'/squadron.dat',D+'/Pilots.dat']+[D+'/BARON%d.TED'%i for i in range(5)]
    out+=[f for f in [ci(D+'/Video',n) for n in ['RMMAIN.FLC','RMSINGLE.FLC','RMCAMPGN.FLC','RMPREF.FLC','RMKILL.FLC']] if f]
    return out+sorted(f for f in glob.glob(A+'/Single/*') if f.lower().endswith(('.dsc','.dat','.mis')))
def load(pg,url,A):
    pg.add_init_script("try{localStorage.setItem('rb3d.films','off');localStorage.setItem('rb3d.music','off');localStorage.setItem('rb3d.sound','off');}catch(e){}")
    pg.goto(url);pg.wait_for_timeout(600)
    pg.locator('#loadbox input[type=file]:not([webkitdirectory])').first.set_input_files(files(A));pg.wait_for_timeout(800)
    pg.locator('#loadbox button:has-text("Open the hangar")').click()
    pg.locator('#rbshell button.plate[data-id=single]:visible').first.wait_for(timeout=180000)
def enlist(pg):
    return pg.evaluate("""async()=>{const C=rb.career,K=RabRBCareer,w=await C.world();if(C.pilot)return true;const day=K.enlistDates(w)[12],q=K.dossier(w,'british',day).squadrons[0];
      const r=C.enlist({first:'Test',surname:'Pilot',nation:'british',day,squadron:q.id,rank:0});return !r||!r.error;}""")
# every screen of the shell, and how it is reached
ROOMS=['main','single','campaign','prefs','flynow','realism','graphic','sound','graphopts','squadron','person','medals','preview','aces','acesbook','dossier','newpilot','statbook','sqpilots','sqinfo','nextmis','brief','debrief','planner','plannercard','roster']
def goto(pg,r):
    pg.evaluate("""async r=>{const s=rb.shell;if(r==='main'){await s.menu();return;}await s.menu();const R=s.rooms;
      if(['realism','graphic','sound'].includes(r)){R.open('prefs',{from:'menu'});R.act(r);}
      else if(r==='newpilot')R.open('dossier',{from:'campaign',fresh:true});
      else if(r==='brief'){R.open('brief',{m:JSON.parse(localStorage.getItem('rb3d.single.chosen')||'null'),then:'single'});}
      else if(r==='debrief'){const L=RabRBBoard.LOG;L.last={map:0,t0:36e6,day:700000,squadron:'56 Squadron',kind:'Patrol',score:120,result:'Success',track:[[36e6,0,0]],events:[],crew:[{who:'Lt. Pilot',kills:1,status:0,plane:0},{who:'Sgt. Atkinson-Smythe',kills:0,status:1,plane:1}],endT:39e6};R.open('debrief',{then:'menu'});}
      else if(r==='medals')R.open('medals',{side:'allied',from:'campaign'});
      else if(r==='plannercard'||r==='roster')R.open('planner',{from:'single'});
      else R.open(r,{from:r==='single'?'menu':'campaign'});}""",r)
    if r in ('brief','debrief'):   # the board is read before it is drawn: slow on a busy machine
        pg.wait_for_function("document.querySelector('#rbshell .rlayer button')",timeout=60000)
    pg.wait_for_timeout(900)
    if r in ('plannercard','roster'):
        click(pg,'b-continue')
        if r=='roster':
            click(pg,'c-continue')
            pg.evaluate("""async()=>{const b=await rb.shell.rooms.board,L=RabRB.landmarks(rb.files.get('lndmrks0.dat')),a=L.find(l=>l.kindNo===0&&l.side==='german'),t=L.find(l=>l.kindNo===3&&l.side==='allied');
              for(const q of [a,t]){const p=RabRBPage.mapXY(0,q.lat,q.lon);b.pick(p.x,p.y);}}""")
            click(pg,'f-done')
def click(pg,i):
    pg.evaluate("i=>{const b=document.querySelector('#rbshell .rlayer [data-id=\"'+i+'\"]');if(b)b.click();}",i);pg.wait_for_timeout(250)
# every control on the screen now, with its box in the window: [id, x, y, w, h, scrolls]
CONTROLS="""()=>{const sc=e=>{for(let p=e.parentElement;p;p=p.parentElement)if(/auto|scroll/.test(getComputedStyle(p).overflowY)&&p.scrollHeight>p.clientHeight+2)return true;return false;};
  return [...document.querySelectorAll('#rbshell button,#rbshell select,#rbshell input:not([type=file]),#rbshell textarea')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&!e.disabled)
   .map(e=>{const r=e.getBoundingClientRect();return [e.dataset.id||e.textContent.trim().slice(0,20)||e.tagName,Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height),sc(e)];});}"""
