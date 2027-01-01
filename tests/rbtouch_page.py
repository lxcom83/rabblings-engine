"""Red Baron 3D on a phone, upright (390x844) and on its side (844x390), Rabblings side: every screen of the shell and the
   panels in the air opened, and every control checked: it can be brought on to the screen, it is big enough for a finger,
   a tap at its middle reaches it.
     python3 tests/rbtouch_page.py <the game's folder (the one holding Data and Single)> [--shots DIR] [-v]
   Needs playwright with chromium."""
import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from rbphone import *
from playwright.sync_api import sync_playwright
args=[a for a in sys.argv[1:] if not a.startswith('-')]
if not args: print("give the game's folder");sys.exit(2)
A=args[0].rstrip('/');SHOTS=None
if '--shots' in sys.argv: SHOTS=sys.argv[sys.argv.index('--shots')+1];os.makedirs(SHOTS,exist_ok=True)
n=0;bad=0
def check(ok,what):
    global n,bad;n+=1
    if not ok: bad+=1;print('FAIL  '+what)
    elif '-v' in sys.argv: print('ok    '+what)
# each control brought into view, then: its size, whether it is on the screen, what a tap at its middle hits
REACH="""sel=>[...document.querySelectorAll(sel)].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&!e.disabled).map(e=>{
  e.scrollIntoView({block:'center',inline:'center'});const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,h=document.elementFromPoint(x,y);
  const a=getComputedStyle(e,'::after'),pad=(p,q)=>a.content&&a.content!=='none'?-(parseFloat(a[p])||0)-(parseFloat(a[q])||0):0;   /* the reach laid round a small box */
  return {id:e.dataset.id||e.textContent.trim().slice(0,24)||e.tagName,w:Math.round(r.width+pad('left','right')),h:Math.round(r.height+pad('top','bottom')),by:h?(h.id||h.className||h.tagName):'',
    seen:x>=0&&y>=0&&x<=innerWidth&&y<=innerHeight,hit:!!h&&(h===e||e.contains(h)||h.contains(e)&&h.tagName==='LABEL')};})"""
SEL='#rbshell button,#rbshell select,#rbshell input:not([type=file]):not([type=radio]):not([type=checkbox]),#rbshell textarea'
# rows of a list in the game's own book or panel may be as short as this; anything else needs a finger's size
ROW=('ace-','pilot-','plane-','sq-','doe-','abc')
def small(c):
    s=min(c['w'],c['h'])
    if c['id'].startswith(ROW) or c['h']<c['w']/6: return s<16
    return s<24
def look(pg,name,what,sel=SEL):
    cs=pg.evaluate(REACH,sel)
    # a control under a laid-over panel is not meant to be reached; one with a chip for it is reached by the chip
    chips={c['id'][5:] for c in cs if c['id'].startswith('chip-')}
    under=pg.evaluate("!!document.querySelector('[data-pad-block]')")
    cs=[c for c in cs if c['id'] not in chips and c['id']!='map' and not (under and not c['hit'])]
    lost=[(c['id'],c['by']) for c in cs if not (c['seen'] and c['hit'])]
    tiny=['%s %dx%d'%(c['id'],c['w'],c['h']) for c in cs if small(c)]
    check(cs and not lost,'%s %s: every control can be reached (%d; not: %s)'%(name,what,len(cs),lost[:6]))
    check(not tiny,'%s %s: big enough for a finger (%s)'%(name,what,tiny[:6]))
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']);url=serve()
    for name,w,h in (('upright',390,844),('on its side',844,390)):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True);pg=ctx.new_page();errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)[:300]));pg.on('console',lambda m:m.type=='error' and errs.append(m.text[:300]))
        load(pg,url+'?look=r',A);enlist(pg)
        pg.evaluate("localStorage.removeItem('rb3d.single.chosen')");goto(pg,'single');pg.wait_for_timeout(1500)
        for r in ROOMS:
            goto(pg,r);look(pg,name,r)
            if SHOTS: pg.screenshot(path='%s/%s-%s.png'%(SHOTS,'u' if w<h else 's',r))
            if r=='brief':
                check(pg.evaluate("(document.querySelector('.rblchalk')||{textContent:''}).textContent.length>40"),name+' brief: the summary written out as lines')
                for k in range(2):
                    pg.locator('#rbshell .rhot[data-id=b-next]').tap();pg.wait_for_timeout(300);look(pg,name,'brief page %d'%(k+2))
        # a tap on a moved button does its work: the region arrow of the builder, by its chip
        goto(pg,'planner');a=pg.evaluate("rb.shell.rooms.board.then(b=>b.s.region)")
        t=pg.locator('#rbshell [data-id="chip-region-r"]')
        (t.first if t.count() else pg.locator('#rbshell .rhot[data-id=region-r]')).tap();pg.wait_for_timeout(200)
        check(pg.evaluate("rb.shell.rooms.board.then(b=>b.s.region)")!=a,name+': a tap turns the builder\'s region')
        # Classic keeps the original's shape
        pg.goto(url+'?look=c');pg.wait_for_timeout(300);load(pg,url+'?look=c',A);goto(pg,'acesbook')
        r=pg.evaluate("(()=>{const r=document.querySelector('#rbshell canvas.sc').getBoundingClientRect();return [r.width/r.height,!!document.querySelector('.rblflow'),getComputedStyle(document.querySelector('#rbshell canvas.sc')).visibility];})()")
        check(abs(r[0]-4/3)<.02 and not r[1] and r[2]=='visible',name+' Classic: the book in the original\'s shape '+str(r))
        # in the air: the game's panels and the Keys pad
        load(pg,url+'?look=r',A);pg.evaluate("rb.shell.menu()");pg.wait_for_timeout(500)
        pg.locator('#rbshell button.plate[data-id=fly]:visible').tap();pg.wait_for_function("document.body.classList.contains('rbfly')",timeout=180000);pg.wait_for_timeout(1500)
        pg.locator('#rbkeysb').tap();pg.wait_for_selector('#rbkeypad:not([hidden])');look(pg,name,'the Keys pad','#rbkeypad button')
        if SHOTS: pg.screenshot(path='%s/%s-keys.png'%(SHOTS,'u' if w<h else 's'))
        pg.locator('#rbkeypad [data-id=kp-close]').tap();pg.locator('#rbmenub').tap();pg.wait_for_selector('.rbsim[data-id=endflight]');look(pg,name,'End Flight','.rbsim button')
        pg.locator('.rbsim [data-id=fm-return]').tap();pg.evaluate("RabRBKeys.act('prefs')");pg.wait_for_selector('.rbsim[data-id=prefs]');look(pg,name,'in-flight preferences','.rbsim button')
        for k in ('sounds','terrain','object','screen'):
            pg.evaluate("RabRBKeys.act('prefs')");pg.locator('.rbsim [data-id=fp-%s]'%k).tap();pg.wait_for_timeout(200);look(pg,name,'preferences: '+k,'.rbsim button,.rbsim input[type=range],.rbsim label')
            pg.evaluate("RabRBKeys.closeMenu()")
        check(not errs,name+': no page errors '+str(errs[:3]));ctx.close()
    b.close()
print('%d checks, %d failed'%(n,bad));sys.exit(1 if bad else 0)
