"""The flat field in a real browser: every dot of a 2D picture lands where it should, in its own colour; and the loading screen opens an Amiga disk, alone and in zips in zips.
Hand-made data only. Run: python3 tests/field2d_page.py"""
import functools,http.server,io,os,subprocess,tempfile,threading,zipfile
from playwright.sync_api import sync_playwright
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
class Q(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=R));threading.Thread(target=srv.serve_forever,daemon=True).start();U='http://127.0.0.1:%d/'%srv.server_port
T=tempfile.mkdtemp()
# a disk with one map file and one tile sheet, in the Amiga's shape
subprocess.run(['node','-e',"""const {disk}=require('%s/tests/amiga.js'),fs=require('fs');const st=Buffer.alloc(34+250*128);st[2]=7;st[34]=1;
const d=[1];for(let i=0;i<32000;i+=100)d.push(0,0,100,i<8000?255:0);const p=Buffer.from(d),pal=Buffer.alloc(32);pal[2]=7;pal[3]=0x25;const icn=Buffer.concat([pal,Buffer.from([p.length>>8,p.length&255]),p]);
const m=Buffer.alloc(541+64);m[3]=8;m[4]=8;fs.writeFileSync('%s/a.adf',disk('Test disk',[['BATTLETECH/BTTLTECH.ICN',icn],['BATTLETECH/MAPS',m]]));"""%(R,T)],check=True)
adf=open(T+'/a.adf','rb').read()
def z(name,data):
  b=io.BytesIO()
  with zipfile.ZipFile(b,'w',zipfile.ZIP_DEFLATED) as f:f.writestr(name,data)
  return b.getvalue()
open(T+'/deep.zip','wb').write(z('two.zip',z('one.zip',z('a.adf',adf))))
n=0
def ok(c,m):
  global n
  if not c: raise SystemExit('FAILED: '+m)
  n+=1
with sync_playwright() as pw:
  b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);p=b.new_page(viewport={'width':640,'height':400});er=[];p.on('pageerror',lambda e:er.append(str(e)[:300]))
  p.goto(U+'tests/view3d.html');p.set_content('<div id="h" style="position:fixed;inset:0"></div>')
  for f in ['lib/three/three.min.js','render/upscale.js','render/view3d.js','render/field2d.js']:p.add_script_tag(url=U+f)
  r=p.evaluate("""()=>{const V=RabView3D.create({parent:document.getElementById('h'),fov:40,box:8/5,canvas:{preserveDrawingBuffer:true},renderer:{preserveDrawingBuffer:true}}),w=64,h=40,F=RabField2D.create(V,{w,h}),L=F.layer({name:'a',rect:[0,0,w,h]}),G=F.layer({name:'b',rect:[0,0,w,h],order:1,screen:true,clear:0});
    const px=new Uint8Array(w*h).map((_,i)=>(i*7+(i>>6)*3)&255),pal=new Uint8Array(768).map((_,i)=>i*37&255);F.palette(pal);L.write(px,w);const g=new Uint8Array(w*h);g[5*w+9]=200;G.write(g,w);V.render();
    const gl=V.renderer.getContext(),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight,out=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,out);let bad=0;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const c=y===5&&x===9?200:px[y*w+x],o=((H-1-Math.floor((y+.5)/h*H))*W+Math.floor((x+.5)/w*W))*4;for(let k=0;k<3;k++)if(Math.abs(out[o+k]-pal[c*3+k])>1)bad++;}
    const s=F.onField(325,205),K=RabField2D.create(V,{w:320,h:200,box:4/3});K.rig({});const sq=K.onField(320+160*.999,200);K.rig({lean:40,zoom:2,about:[212,104]});const sq2=K.onField(320,200);K.dispose();F.rig({lean:50});const mid=F.onField(320,200);const before=V.camera.position.z;F.dispose();V.camera.position.z=1;window.dispatchEvent(new Event('resize'));return {bad,s,mid,sq,sq2,W,H,left:V.scene.children.filter(c=>c===F.field).length,z:V.camera.position.z};}""")
  ok(r['bad']==0,'every dot in its place and its own colour (%s wrong)'%r['bad']);ok(r['s']=={'x':32,'y':20,'inside':True},'a place on the page is the right dot');ok(abs(r['mid']['x']-32)<=1 and abs(r['mid']['y']-20)<=1,'and through a leaning camera')
  ok(abs(r['sq2']['x']-212)<=1 and abs(r['sq2']['y']-104)<=1 and r['sq']['y']==100,'a field of dots that are not square: the camera still looks where it is told')
  p.set_viewport_size({'width':700,'height':400});p.wait_for_timeout(300);ok(r['left']==0 and r['z']==1,'a field put away is gone and lets go of the camera')
  st=p.evaluate("""()=>{document.getElementById('h').innerHTML='';const V=RabView3D.create({parent:document.getElementById('h'),fov:40,box:8/5,canvas:{preserveDrawingBuffer:true},renderer:{preserveDrawingBuffer:true}}),w=32,h=20,F=RabField2D.create(V,{w,h}),L=F.layer({name:'a',rect:[0,0,w,h],clear:0});
    let s=9;const r=n=>{s=s*16807%2147483647;return s%n;},px=new Uint8Array(w*h).map(()=>1+r(3)),pal=new Uint8Array(768);pal.set([255,0,0, 0,255,0, 0,0,255],3);F.palette(pal);L.write(px,w);const gl=V.renderer.getContext(),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight,out=new Uint8Array(W*H*4),wrong={};
    for(const [k,z] of [['orig',1],['scale2x',2],['scale4x',4]]){F.style(k);V.render();gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,out);let u=new Uint32Array(px),a=w,b=h;
      for(let m=z;m>1;m/=2){const q=new Uint32Array(a*b*4),g=(x,y)=>u[Math.max(0,Math.min(b-1,y))*a+Math.max(0,Math.min(a-1,x))];for(let y=0;y<b;y++)for(let x=0;x<a;x++){const P=g(x,y),A=g(x,y-1),B=g(x+1,y),C=g(x-1,y),D=g(x,y+1),o=2*y*2*a+2*x;q[o]=C===A&&C!==D&&A!==B?A:P;q[o+1]=A===B&&A!==C&&B!==D?B:P;q[o+2*a]=D===C&&D!==B&&C!==A?C:P;q[o+2*a+1]=B===D&&B!==A&&D!==C?D:P;}u=q;a*=2;b*=2;}
      let bad=0;for(let y=0;y<b;y++)for(let x=0;x<a;x++){const o=((H-1-Math.floor((y+.5)/b*H))*W+Math.floor((x+.5)/a*W))*4;if(out[o+u[y*a+x]-1]<250)bad++;}wrong[k]=bad;}
    F.style('smooth');V.render();gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,out);let mixed=0;for(let i=0;i<out.length;i+=4)if(Math.max(out[i],out[i+1],out[i+2])<250)mixed++;F.dispose();return {wrong,mixed:mixed>1000};}""")
  ok(st=={'wrong':{'orig':0,'scale2x':0,'scale4x':0},'mixed':True},'picture styles: the crisp ones dot for dot by the Scale2x rule, smooth runs together: '+str(st))
  for f in ['a.adf','deep.zip']:
    p=b.new_page(viewport={'width':900,'height':600});p.on('pageerror',lambda e:er.append(str(e)[:300]));p.goto(U+'tests/view3d.html');p.set_content('<div id="load"></div>')
    for x in ['lib/text.js','lib/gamefolders.js','import/zip.js','import/adf.js','ui/options.js','ui/loadscreen.js']:p.add_script_tag(url=U+x)
    p.evaluate("()=>{RabLoad.create({box:document.getElementById('load'),game:'t',amiga:true,mods:false,titles:[{id:'t',name:'T',needs:['BTTLTECH.ICN','MAPS']}],onStart:r=>{window.got=r.all.map(x=>[x.path,x.amiga,x.file.size]);}});}")
    p.set_input_files('.rl-d1 input >> nth=1',T+'/'+f);p.wait_for_function("()=>!document.querySelector('.rl-go').disabled",timeout=20000);p.click('.rl-go');g=sorted(p.evaluate('()=>got'))
    ok([x[0] for x in g]==['Test disk/BATTLETECH/BTTLTECH.ICN','Test disk/BATTLETECH/MAPS'] and all(x[1] for x in g) and g[1][2]==605,'the loading screen reads '+f);p.close()
  ok(not er,'no errors on the page: '+str(er));b.close()
print('field2d_page: %d checks passed'%n)
