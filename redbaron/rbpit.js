/* Rabblings Engine: Red Baron 3D, the cockpit's instruments and looking about. Our own code, written from the game's files.
   Nothing of the game is stored here: the panels, the dials and their places come from the player's own copy, in the page.

     RabRBPit.panel(bytes)      -> [{id, nation 'f'|'g'|'a', kind, name, x, y, sx, sy}]   PANEL?? .DAT: one instrument a record
     RabRBPit.cockpits(bytes)   -> Map plane id -> {panel, wing, wnd, dd, gun, gun2, sights, dol, dor, winm}   cockpit.dat
     RabRBPit.pictures(nation, kind) -> the game's picture names for an instrument (face first, then any moving part)
     RabRBPit.angle(kind, value, nation) -> where a needle points, degrees clockwise from twelve (our reading of the dials)
     RabRBPit.fly({...}), .frame(dt, state), .hide()   the page's hooks (rbmain.js): build, draw each frame, put away
     RabRBPit.faces             what the panel last drew: [{kind, ours: our face's name, or null for the game's own}]
     RabRBPit.canvas, .dd, .wing  the panel's picture, the dashboard's place on the game's screen, the wings' width each side
     RabRBPit.board             our own panel board as last drawn (Rabblings side): {material, holes: [{kind, x, y, w, h}], canvas}
   On the Rabblings side of the look's Dials option our own faces and needles stand in for the game's (see "our own dial
   faces" below), on our own panel board with each dial's hole cut where the game puts it (see "our own panel board");
   Classic draws the game's own.

   The game draws its instruments in 2D: a dashboard picture (gdd, add, fdd: German, Allied, French) with each dial's
   picture set on it at the place its panel file gives, and the needles drawn over them. Here that panel is drawn on a
   canvas and set in the 3D cockpit, just under the eye where the game puts it, so looking down shows all of it.
   The needles' sweeps are read by eye from the dials' own numbers; the engine's rpm, the fuel, the oil and the heat are
   ours (the game's engine model is not read yet). See FORMATS.md, "Cockpit instruments". */
(function(root){
'use strict';
const U32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0,I32=(b,o)=>b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24,U16=(b,o)=>b[o]|b[o+1]<<8;
const str=(b,o,n)=>{let e=o;while(e<o+n&&b[e])e++;return String.fromCharCode(...b.subarray(o,e));};
/* the seventeen instruments every side has, in the panel files' order (French 2k, German 2k+1, Allied 34+k), as the
   game's own instrument classes name them; then the Allied (100 to 104) and German (105 to 107) fittings */
const KINDS=['clock','altimeter','sensitive altimeter','airspeed','tachometer','small tachometer','climb','temperature','fuel',
  'slip','bank','compass','real compass','vertical compass','horizon','oil','g meter'];
const EXTRA={100:'blip switch',101:'magneto',102:'bubble',103:'plaque',104:'plaque 2',105:'clamp',106:'blip switch',107:'switch'};
const EXTRA_PIC={100:'al-blip',101:'al-magn',102:'al-bubl',103:'al-plaq',104:'al-plaq2',105:'gl-clmp',106:'gl-blip',107:'gl-swtc'};
function which(id){if(id>=100)return {nation:id<105?'a':'g',kind:id,name:EXTRA[id]||'fitting'};if(id>=34)return {nation:'a',kind:id-34,name:KINDS[id-34]||'?'};
  return {nation:id%2?'g':'f',kind:id>>1,name:KINDS[id>>1]||'?'};}
/* a panel: the dated header (u16 count at 20, u16 record size at 22), records from 100 of five i32: the instrument, then
   its picture's top left on the full 640 by 480 panel, then on the small one (-1 where it has none) */
function panel(bytes){const b=bytes,n=U16(b,20),size=U16(b,22),out=[];if(size<20)return out;
  for(let r=0;r<n&&100+(r+1)*size<=b.length;r++){const o=100+r*size,id=I32(b,o),w=which(id);out.push(Object.assign({id,x:I32(b,o+4),y:I32(b,o+8),sx:I32(b,o+12),sy:I32(b,o+16)},w));}
  return out;}
/* cockpit.dat: a dated header (22 records of 204 bytes), records from 100: u32 plane, a 12-byte panel name (PanelG,
   Panela, PanelF), then pictures as [12-byte name, i32 x, i32 y] ('0' for none): the top wing, the windscreen, the
   dashboard, the gun, a second gun; two points (the guns' muzzles on the gun picture, our reading); the left and right
   sides; two i32 (the second our guess: how far down the top wing reaches); a last picture (a lower wing); an i32 */
function cockpits(bytes){const b=bytes,n=U16(b,20),size=U16(b,22),out=new Map();if(size<200)return out;
  const pic=o=>{const name=str(b,o,12);return name&&name!=='0'?{name:name.toLowerCase(),x:I32(b,o+12),y:I32(b,o+16)}:null;};
  for(let r=0;r<n&&100+(r+1)*size<=b.length;r++){const o=100+r*size;
    out.set(U32(b,o),{plane:U32(b,o),panel:str(b,o+4,12),wing:pic(o+16),wnd:pic(o+36),dd:pic(o+56),gun:pic(o+76),gun2:pic(o+96),
      sights:[[I32(b,o+116),I32(b,o+120)],[I32(b,o+124),I32(b,o+128)]].filter(p=>p[0]||p[1]),dol:pic(o+132),dor:pic(o+152),
      wingDown:I32(b,o+176),winm:pic(o+180)});}
  return out;}
/* the pictures of an instrument, large panel: the French and German dashboards' height, speed and climb dials are the
   metric ones (flm-, glm-: kilometres, tens of km/h, metres a second), the British and American in feet and mph
   (a British pilot's Nieuport 17 shows them so in the original, run under Wine).
   The German tachometers swap names with the others' (gl-rpm2 is the big one), as the game's own list of names does. */
function pictures(n,k){if(k>=100)return [EXTRA_PIC[k]];const l=n+'l',u=metric(n)?'m':'f';
  switch(k){case 0:return [l+'-clck'];case 1:return [l+u+'-altm'];case 2:return n==='f'?['flf-altm']:[l+'-salt'];case 3:return [l+u+'-arsp'];
    case 4:return [n==='g'?'gl-rpm2':l+'-rpm'];case 5:return [n==='g'?'gl-rpm':l+'-rpm2'];case 6:return [l+u+'-vrsp'];case 7:return [l+'-temp'];case 8:return [l+'-fuel'];
    case 9:return [l+'-slip','ball'];case 10:return [l+'-slp2','ball2'];case 11:case 12:return [l+'-cmpfc','compas2'];case 13:return [l+'-gyro',l+'-gyfac'];
    case 14:return n==='f'?['al-hztrm','al-hzinr']:[l+'-hztrm',l+'-hzinr'];case 15:return [l+'-oil'];case 16:return [l+'-gmtr'];}return [];}
const metric=n=>n==='f'||n==='g';
/* where a needle points, in degrees clockwise from twelve, read from the dials' own numbers; values in feet, mph and
   feet a minute whichever the dial */
const lerpT=(t,v)=>{if(v<=t[0][0])return t[0][1];for(let i=1;i<t.length;i++)if(v<=t[i][0]){const a=t[i-1],b=t[i];return a[1]+(b[1]-a[1])*(v-a[0])/(b[0]-a[0]);}return t[t.length-1][1];};
const TEMP=[[0,180],[30,215],[40,240],[50,270],[60,300],[70,325],[80,350],[90,390],[100,450],[110,490],[115,510]];
function angle(k,v,n){const c=(x,a,b)=>Math.max(a,Math.min(b,x));
  if(metric(n))switch(k){
    case 1:return 30+c(v*.0003048,0,5.5)*60;                            /* Height: 0 at one o'clock, a kilometre a sixth of a turn */
    case 3:{const s=v*1.609344;return s<80?c(s,0,80)*45/80:Math.min(375,45+(s-80)*2.25);}   /* 80 km/h ("8") at half past one, 20 an eighth of a turn */
    case 6:return 270+c(v*.00508*18,-145,145);}                         /* climb: level at nine o'clock, 5 m/s at twelve */
  switch(k){
    case 1:return c(v,0,15500)/1000*30;                                  /* Height: a thousand feet a twelfth of a turn, on to 15 */
    case 2:return (c(v,0,99999)%1000)/1000*360;                          /* sensitive: one turn a thousand feet (the short hand below) */
    case 3:return v<50?c(v,0,50)*.6:Math.min(358,30+(v-50)*3);           /* airspeed: 50 at one o'clock, 10 mph a twelfth, 160 at twelve */
    case 4:case 5:return n==='g'?c(35+(v/100-4)*25,0,350):c((v-1600)*.15,-165,165);   /* German 4 to 16 hundred; the others 6 to 26 with 16 at twelve */
    case 6:return 270+c(v/100*12,-170,170);                              /* climb: level at nine o'clock, 500 feet a minute a twelfth */
    case 7:return lerpT(TEMP,v);                                         /* heat, degrees */
    case 8:return 330-c(v,0,1)*285;                                      /* fuel: empty at eleven, full (200) at half past one */
    case 15:return 270+(c(v,0,170)-40)*1.5;                              /* oil: 40 at nine, 100 at twelve, 160 at three */
    case 16:return 270+c(v,-5,9)*18;                                     /* g: 0 at nine, a g a 1/20 of a turn */}
  return 0;}

/* the plane whose 3D cockpit a plane is flown from: its own (03 PP 8f00.dts in the newer form, with its list 9f00.dml), else
   the first of cockpit.dat's planes of its side that has one. The Roland C.II's cockpit is the only one in the older form
   (type 100, no material list); it has no cockpit.dat record either, and the 3D patch gives it no new one. Planes with no
   cockpit at all (the bombers and two-seaters flown by the computer) take their side's too. */
function pitFor(id,side,files){const hx=n=>'03'+n.toString(16).padStart(2,'0'),ok=n=>{const b=files.get(hx(n)+'8f00.dts');return !!(b&&U16(b,0)===101&&files.has(hx(n)+'9f00.dml'));};
  if(ok(id))return id;const C=files.get('cockpit.dat')?cockpits(files.get('cockpit.dat')):new Map();
  for(const c of C.values()){const s=c.panel.slice(-1).toUpperCase()==='G'?'german':'allied';if(s===side&&ok(c.plane))return c.plane;}return id;}
/* ---------------- the page's part: drawing and looking ---------------- */
const S=2;   /* the canvas is drawn at twice the game's 640 by 480 */
let T=null,st=null;const look={yaw:0,pitch:0,ty:0,tp:0,quick:null,drag:null,pad:false};const held={};
const api={get active(){return !!(st&&st.active);},get front(){return st&&st.front?{on:st.front.mesh.visible,pictures:st.front.pictures.slice(),canvas:st.front.canvas}:null;},get faces(){return st&&st.faces?st.faces.slice():null;},get board(){return st&&st.board?{material:st.board.material,holes:st.board.holes.slice(),canvas:st.board.canvas}:null;},get canvas(){return st?st.canvas:null;},get dd(){return st?st.dd:null;},get wing(){return WING;},get ours(){return OURS;},fit:1.05,pitFor,panel,cockpits,pictures,angle,KINDS,which,rudder:0,twoFinger:false,look,level:null,fly,frame,hide};
/* which set of instruments: the one the player picked; else the game's own dials open on the middle set, as the original
   does (its own screen), and our own faces (the Dials option) on all of them */
const level=()=>{if(api.level)return api.level;const L=root.RabRBLook;return L&&L.on&&L.on('dials')?'E':'B';};
function img(files,by,pal,name,own){const R=root.RabRB,b=files.get(name+'.bmp');if(!b)return null;let p;try{p=R.bitmap(b);}catch(e){return null;}
  const P=p.pal||own||pal,c=document.createElement('canvas');c.width=p.w;c.height=p.h;const g=c.getContext('2d'),d=g.createImageData(p.w,p.h);
  let sum=0,cnt=0;const cx=p.w/2,cy=p.h/2,r=Math.min(p.w,p.h)*.3;
  for(let i=0;i<p.w*p.h;i++){const k=p.px[i];if(!k)continue;if(p.rgba){d.data[i*4]=p.rgba[i*4];d.data[i*4+1]=p.rgba[i*4+1];d.data[i*4+2]=p.rgba[i*4+2];}else{d.data[i*4]=P[k*4];d.data[i*4+1]=P[k*4+1];d.data[i*4+2]=P[k*4+2];}d.data[i*4+3]=255;
    const x=i%p.w,y=(i/p.w)|0,dd=Math.hypot(x-cx,y-cy);if(dd>r*.4&&dd<r){sum+=d.data[i*4]+d.data[i*4+1]+d.data[i*4+2];cnt++;}}
  g.putImageData(d,0,0);c.light=cnt?sum/cnt/3>110:true;
  if(p.rgba){const q=new Uint8Array(p.w*p.h);for(let i=0;i<q.length;i++)q[i]=p.rgba[i*4]|p.rgba[i*4+1]|p.rgba[i*4+2]?1:0;c.px=q;}else c.px=p.px;return c;}   /* a true-colour picture: black is its empty part */
/* our own plain dial, where the game's picture is missing */
function ownDial(w,h,label){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),r=Math.min(w,h)/2-2;
  g.fillStyle='#2b2b2b';g.beginPath();g.arc(w/2,h/2,r,0,7);g.fill();g.fillStyle='#e9e4d2';g.beginPath();g.arc(w/2,h/2,r*.84,0,7);g.fill();
  g.strokeStyle='#222';for(let i=0;i<12;i++){const a=i/12*Math.PI*2;g.beginPath();g.moveTo(w/2+Math.sin(a)*r*.7,h/2-Math.cos(a)*r*.7);g.lineTo(w/2+Math.sin(a)*r*.82,h/2-Math.cos(a)*r*.82);g.stroke();}
  g.fillStyle='#222';g.font='bold '+Math.round(r*.28)+'px sans-serif';g.textAlign='center';g.fillText(label,w/2,h/2+r*.45);c.light=true;return c;}
/* the plane's panel: which dashboard and which dials, from cockpit.dat and the PANEL files (or our own places for them) */
async function fly(o){T=o.THREE;hide();api.setThr=o.setThr;lastFly=o;const files=o.files,by=o.by,pal=o.pal,side=o.side,id=o.id;
  const cp=files.get('cockpit.dat')?cockpits(files.get('cockpit.dat')).get(id):null;
  const letter=cp?cp.panel.slice(-1).toUpperCase():side==='german'?'G':'A';   /* PanelG, Panela, PanelF: the panel files are PANEL G|A|F then A|B|E */
  const nation=letter==='G'?'g':letter==='F'?'f':'a',dd=cp&&cp.dd?cp.dd:{name:nation+'dd',x:0,y:nation==='g'?283:273};
  let list=null;const pf=by&&by.get?by.get('PANEL'+letter+level()+'.DAT'):null;
  if(pf){try{list=panel(new Uint8Array(await pf.arrayBuffer()));}catch(e){list=null;}}
  if(!list||!list.length)list=OWN.map(([k,x,y])=>({id:-1,nation,kind:k,name:KINDS[k],x,y,own:true}));   /* our own places: the game's panel files were not given */
  const P=name=>{if(!st.pics.has(name))st.pics.set(name,img(files,by,pal,name));return st.pics.get(name);};
  st={id,nation,cp,dd,list,pics:new Map(),letter,t:0,fuel:1,vs:0,gl:1,slip:0,temp:72,oil:100,last:null,lastV:null,comp:null,compV:0,clock:10*3600+(Math.random()*7200|0)};
  st.dash=P(dd.name);for(const it of list){it.pics=pictures(it.nation,it.kind).map(P);if(!it.pics[0])it.pics[0]=ownDial(it.kind===0?68:86,it.kind===0?68:86,(KINDS[it.kind]||'').split(' ').pop().slice(0,5).toUpperCase());}
  st.camera=o.camera;st.canvas=document.createElement('canvas');st.canvas.width=(640+2*WING)*S;st.canvas.height=Math.max(310,(st.dash?st.dash.height:310))*S;st.g=st.canvas.getContext('2d');
  const tex=new T.CanvasTexture(st.canvas);tex.minFilter=T.LinearFilter;tex.generateMipmaps=false;if(T.sRGBEncoding)tex.encoding=T.sRGBEncoding;
  /* the panel in the camera's frame, half a metre ahead, sized as the game's 640 by 480 screen would be at 55 degrees */
  const D=.5,H=2*D*Math.tan(o.camera.fov/2*Math.PI/180)*api.fit,ph=st.canvas.height/S/480*H,pw=(640+2*WING)/480*H;
  const mesh=new T.Mesh(new T.PlaneGeometry(pw,ph),new T.MeshBasicMaterial({map:tex,transparent:true,depthTest:false,depthWrite:false}));mesh.renderOrder=999;
  mesh.position.set(0,H/2/api.fit-(dd.y+st.canvas.height/S/2)/480*H,-D);   /* scaled about the screen's top: the game's 2D panel then lies on its 3D cockpit's rim */
  st.holder=new T.Group();st.holder.add(mesh);st.tex=tex;st.mesh=mesh;o.camera.add(st.holder);st.holder.visible=false;
  front(T,o,H,D);
  look.yaw=look.pitch=look.ty=look.tp=0;look.quick=null;ui();}
/* (game) the view straight ahead as the original draws it: flat pictures over the world, each at its place on the 640 by 480
   screen, under the dashboard: cockpit.dat's lower wing, top wing, windscreen and guns, and the struts and wires
   (strt PP SS.bmp by plane and paint, set down at cockpit.dat's number: matched with the original's screen to the line, the
   Nieuport 17). Drawn once. Looking about, they give way to the 3D cockpit. Classic only; planes with no flat wing or
   windscreen (the D.H.2) keep the 3D cockpit. cockpit.dat's left and right side pictures belong to the side views and are
   not drawn. On a screen wider than the game's the top and lower wing are carried on, mirrored (ours). */
const FRONT=['winm','wing','strt','wnd','gun2','gun'];
function front(T3,o,H,D){const cp=st.cp;if(!cp||!cp.wing&&!cp.wnd)return;const R=root.RabRB,hx=n=>n.toString(16).padStart(2,'0'),pf=o.files.get('03'+hx(o.id)+'45'+(o.scheme||'00')+'.pal')||o.files.get('03'+hx(o.id)+'4500.pal');let own=null;try{own=pf?R.palette(pf):null;}catch(e){}   /* (game) the cockpit's own palette, by plane and paint */
  const got=[];for(const k of FRONT){
    const p=k==='strt'?(cp.wingDown>0?[o.scheme||'00','00'].map(q=>({name:'strt'+hx(o.id)+q,x:0,y:cp.wingDown})).find(q=>o.files.get(q.name+'.bmp')):null):cp[k],im=p&&img(o.files,o.by,o.pal,p.name,own);if(im)got.push([k,p,im]);}
  if(!got.length)return;const c=document.createElement('canvas');c.width=640+2*WING;c.height=480;const g=c.getContext('2d');g.imageSmoothingEnabled=false;
  for(const [k,p,im] of got){const x=WING+p.x;g.drawImage(im,x,p.y);
    if((k==='wing'||k==='winm')&&im.width>=640)for(const dir of [-1,1])for(let n=0;n*im.width<WING;n++){const left=x+dir*(n+1)*im.width;g.save();   /* every other copy turned over, so the edges meet */
      if(n%2===0){g.translate(left+im.width,p.y);g.scale(-1,1);}else g.translate(left,p.y);g.drawImage(im,0,0);g.restore();}}
  const tex=new T3.CanvasTexture(c);tex.magFilter=T3.LinearFilter;tex.minFilter=T3.LinearFilter;tex.generateMipmaps=false;if(T3.sRGBEncoding)tex.encoding=T3.sRGBEncoding;
  const mesh=new T3.Mesh(new T3.PlaneGeometry((640+2*WING)/480*H,H),new T3.MeshBasicMaterial({map:tex,transparent:true,depthTest:false,depthWrite:false}));mesh.renderOrder=998;
  mesh.position.set(0,H/2/api.fit-H/2,-D);mesh.visible=false;st.holder.add(mesh);st.front={mesh,tex,canvas:c,pictures:got.map(q=>q[0])};}
const classicLook=()=>!!(root.RabRBLook&&root.RabRBLook.how&&root.RabRBLook.how.mode()==='c');
/* our own places, for a page given only the archives: six dials across the dashboard */
const OWN=[[0,80,120],[1,165,80],[3,390,80],[4,470,115],[11,278,40],[6,240,200]];
function hide(){if(st&&st.holder){if(st.holder.parent)st.holder.parent.remove(st.holder);st.mesh.geometry.dispose();st.mesh.material.dispose();st.tex.dispose();if(st.front){st.front.mesh.geometry.dispose();st.front.mesh.material.dispose();st.front.tex.dispose();}}st=null;showUI(false);}
/* ---------- each frame ---------- */
const v3=()=>new T.Vector3();let tmpQ=null,tmpE=null;
function frame(dt,s){if(!st||!T)return;const me=s.me;if(!me)return;api.thr=me.throttle;tmpQ=tmpQ||new T.Quaternion();tmpE=tmpE||new T.Euler();
  const pit=s.view==='cockpit';showUI(pit);st.holder.visible=pit&&!!s.pit&&api.showPanel!==false;   /* no 3D cockpit at all: no panel floating in the sky */
  if(!s.paused&&dt>0)gauges(dt,s);
  steer(dt,s);
  if(pit){/* the camera turns with the look; the cockpit and the panel stay with the plane */
    tmpE.set(look.pitch,look.yaw,0,'YXZ');tmpQ.setFromEuler(tmpE);s.camera.quaternion.copy(me.quat).multiply(tmpQ);
    const inv=tmpQ.clone().invert?tmpQ.clone().invert():tmpQ.clone().inverse();st.holder.quaternion.copy(inv);
    if(s.pit){s.pit.position.set(0,s.pitY,0).applyQuaternion(inv);s.pit.quaternion.copy(inv);}
    if(st.front){const on=classicLook()&&api.showPanel!==false&&Math.abs(look.yaw)<.03&&Math.abs(look.pitch)<.03;st.front.mesh.visible=on;if(on&&s.pit)s.pit.visible=false;}
    st.t+=dt;if(st.t>1/30||!st.drawn){st.t=0;draw();st.tex.needsUpdate=true;st.drawn=true;}}
  else if(s.pit){s.pit.quaternion.set(0,0,0,1);}}
/* what the instruments read: speed, height, climb, heading, engine; the engine's figures are ours */
function gauges(dt,s){const me=s.me,q=me.quat,fwd=v3().set(0,0,-1).applyQuaternion(q),up=v3().set(0,1,0).applyQuaternion(q),right=v3().set(1,0,0).applyQuaternion(q);
  const vel=fwd.clone().multiplyScalar(me.speed);if(st.last){const dy=(me.pos.y-st.last.y)/dt;st.vs+=(dy*196.85-st.vs)*Math.min(1,dt*2);}st.last=me.pos.clone();
  if(st.lastV){const a=vel.clone().sub(st.lastV).divideScalar(dt);a.y+=9.81;const gz=a.dot(up)/9.81,gx=a.dot(right)/9.81;
    st.gl+=(Math.max(-5,Math.min(9,gz))-st.gl)*Math.min(1,dt*3);st.slip+=(Math.max(-1,Math.min(1,-gx))-st.slip)*Math.min(1,dt*3);}st.lastV=vel;
  const on=!me.crashed&&!s.free,thr=on?me.throttle:0,vr=me.vmax?me.speed/me.vmax:0;
  const top=st.nation==='g'?1450:1900,idle=on?520:0;st.rpm=on?idle+(top-idle)*(.72*thr+.28*Math.min(1.2,vr)):Math.max(0,(st.rpm||0)-dt*400);
  st.fuel=Math.max(0,st.fuel-dt*thr/5400);st.temp+=((on?45+thr*40:15)-st.temp)*Math.min(1,dt*.05);st.oil+=((on?55+thr*55:0)-st.oil)*Math.min(1,dt*.8);st.clock+=dt;
  const hd=(Math.atan2(fwd.x,-fwd.z)*180/Math.PI+360)%360;st.hd=hd;
  /* the real compass swings and lags behind the turn; the ideal one does not */
  if(st.comp===null)st.comp=hd;let e=((hd-st.comp+540)%360)-180;st.compV+=(e*3-st.compV*1.6)*Math.min(.1,dt);st.comp=(st.comp+st.compV*dt*10+360)%360;
  st.bank=Math.atan2(right.y,up.y)*180/Math.PI;st.pitchDeg=Math.asin(Math.max(-1,Math.min(1,fwd.y)))*180/Math.PI;
  st.alt=me.pos.y*3.2808;st.mph=me.speed/0.44704;}
/* ---------- the panel's picture ---------- */
function needle(g,x,y,a,len,light,w){const r=(a-90)*Math.PI/180,c=Math.cos(r),s=Math.sin(r);g.save();g.translate(x,y);g.rotate(r);
  g.fillStyle=light?'#141414':'#e8e2c4';g.strokeStyle=light?'#000':'#6b6650';g.lineWidth=.6;g.beginPath();g.moveTo(-len*.18,-w*.8);g.lineTo(len,0);g.lineTo(-len*.18,w*.8);g.closePath();g.fill();
  g.beginPath();g.arc(0,0,w*1.2,0,7);g.fill();g.restore();void c;void s;}
function draw(){const g=st.g,W=st.canvas.width,Hh=st.canvas.height;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,Hh);g.setTransform(S,0,0,S,WING*S,0);g.imageSmoothingEnabled=true;
  const mine=dialsOn(),B=mine?ourBoard():null,base=B?B.canvas:st.dash;
  if(base){const x0=st.dd.x||0;g.drawImage(base,x0,0);
    /* past the picture's ends on a screen wider than the game's: the rim and the sides carried on, solid (wings below) */
    const wg=wings(base),need=Math.min(WING,Math.max(0,Math.ceil((st.camera?st.camera.aspect:4/3)*480/api.fit/2-320+8)));
    if(wg&&need>0){g.drawImage(wg.l,WING-need,0,need,wg.l.height,x0-need,0,need,wg.l.height);g.drawImage(wg.r,0,0,need,wg.r.height,x0+base.width,0,need,wg.r.height);}}
  st.faces=[];
  for(const it of st.list){const p=it.pics[0];if(!p)continue;const x=it.x,y=it.y,w=p.width,h=p.height,cx=x+w/2,cy=y+h/2,k=it.kind,R=Math.min(w,h)*.5;
    if(mine&&ourDial(g,it,p)){st.faces.push({kind:k,ours:faceOf(it)});continue;}st.faces.push({kind:k,ours:null});
    if(k===11||k===12){/* the card seen through the window: the strip compas2, 175 of its columns to a turn, N at 0, numbers falling to the right */
      const strip=it.pics[1],hd=k===12?st.comp:st.hd;if(strip){let sx=((360-hd)%360)*175/360;if(sx<40)sx+=175;g.save();g.beginPath();g.arc(cx,y+h*.5,R*.72,0,7);g.clip();g.drawImage(strip,sx-R*.8,25,R*1.6,24,cx-R*.8,cy-R*.62,R*1.6,24);g.restore();}
      g.drawImage(p,x,y);continue;}
    if(k===13){const card=it.pics[1];if(card){const cw=cardWidth(card);g.save();g.translate(cx,cy);g.rotate(-st.hd*Math.PI/180);const s=(R*1.6)/cw;g.drawImage(card,0,0,cw,cw,-cw*s/2,-cw*s/2,cw*s,cw*s);g.restore();}g.drawImage(p,x,y);continue;}
    if(k===14){horizon(g,it,cx,cy,R*.8);g.drawImage(p,x,y);continue;}
    g.drawImage(p,x,y);
    if(k===9||k===10){const ball=it.pics[1];const v=k===9?st.slip:Math.max(-1,Math.min(1,-st.bank/25));const bx=cx+v*w*.4,by=y+h*.55+Math.abs(v)*v*0-Math.abs(v)*h*.18*(k===10?1:.5);
      if(ball)g.drawImage(ball,bx-ball.width/2,by-ball.height/2);else{g.fillStyle='#111';g.beginPath();g.arc(bx,by,3,0,7);g.fill();}continue;}
    if(k>=100)continue;
    const L=p.light,len=R*.74;
    if(k===0){const t=st.clock%43200;needle(g,cx,cy+clockDrop(it),t/43200*360,len*.55,L,2);needle(g,cx,cy+clockDrop(it),(t%3600)/3600*360,len*.85,L,1.5);continue;}
    if(k===2&&it.nation!=='f'){needle(g,cx,cy,angle(2,st.alt),len*.85,L,1.5);needle(g,cx,cy,(Math.max(0,st.alt)%10000)/10000*360,len*.55,L,2);continue;}
    const val={1:st.alt,2:st.alt,3:st.mph,4:st.rpm,5:st.rpm,6:st.vs,7:st.temp,8:st.fuel,15:st.oil,16:st.gl}[k];if(val===undefined)continue;
    needle(g,cx,cy,angle(k===2?1:k,val,it.nation),len,L,1.6);}   /* the French fit their ordinary altimeter for the sensitive one */
  throttleLever(g);
  /* soften only the picture's bottom edge (below the screen but when looking down) into the 3D cockpit; its ends stay
     solid: the game's dashboard is solid out to the screen's edges, so ours is too, wings and all */
  g.globalCompositeOperation='destination-out';const hh=Hh/S;
  {const gr=g.createLinearGradient(0,hh,0,hh-14);gr.addColorStop(0,'rgba(0,0,0,1)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(-WING,hh-14,640+2*WING,14);}g.globalCompositeOperation='source-over';}
/* ---------- the wings: the game's 2D dashboard is 640 wide, as its screen was; on a wider screen the panel would end short
   of the screen's edges and the ground show past it. Each wing carries the picture on outward: its outer columns mirrored
   (from a few in, past any odd edge column), each moved down so the rim's top follows on along its own curve. Built once
   for each picture (the game's dashboard, or our board); drawn only as wide as the screen needs. */
const WING=300,WK=6,WN=40;
function wings(c){if(c.wings!==undefined)return c.wings;c.wings=null;const w=c.width,h=c.height;if(w<WK+WN*2||!h)return null;
  let d;try{d=c.getContext('2d').getImageData(0,0,w,h).data;}catch(e){return null;}
  const top=new Float32Array(w);for(let x=0;x<w;x++){let y=0;while(y<h&&d[(y*w+x)*4+3]<128)y++;top[x]=y;}
  /* the rim's fall at each end, measured; both wings then follow the gentler of the two, and fall no further than a
     third of the picture's height, so each side keeps solid panel under its rim out to the screen's edge (a dashboard
     whose rim drops steeply at one end, the British one, showed the ground through on that side) */
  const fall=dir=>{const col=k=>dir<0?k:w-1-k,T=k=>top[col(k)];if(T(WK)>=h)return null;const s1=(T(WK)-T(WK+16))/16,s2=(T(WK+16)-T(WK+32))/16;return {slope:Math.max(0,s1),curve:Math.max(0,Math.min(.01,(s1-s2)/16))};};
  const fl=fall(-1),fr=fall(1),F=fl&&fr?{slope:Math.min(fl.slope,fr.slope),curve:Math.min(fl.curve,fr.curve)}:fl||fr;if(!F)return null;
  const one=(dir)=>{const col=k=>dir<0?k:w-1-k,T=k=>top[col(k)];if(T(WK)>=h)return null;
    const slope=F.slope,curve=F.curve,most=Math.max(0,Math.min(h*.35,h-T(WK)-h*.4));
    const o=document.createElement('canvas');o.width=WING;o.height=h;const og=o.getContext('2d'),od=og.createImageData(WING,h),q=od.data;
    for(let dd=1;dd<=WING;dd++){const j=dir<0?WING-dd:dd-1,m=(dd-1)%(2*WN),k=WK+(m<WN?m:2*WN-1-m),sx=col(k);
      const e=dd+WK,t=T(WK)+Math.min(most,slope*e+curve*e*e/2),dy=Math.max(0,Math.round(t-T(k)));
      for(let y=dy;y<h;y++){const si=((y-dy)*w+sx)*4,di=(y*WING+j)*4;q[di]=d[si];q[di+1]=d[si+1];q[di+2]=d[si+2];q[di+3]=d[si+3];}}
    og.putImageData(od,0,0);return o;};
  /* an end with nothing at its edge (see-through columns) takes the other wing, mirrored */
  const flip=src=>{if(!src)return null;const o=document.createElement('canvas');o.width=src.width;o.height=src.height;const og=o.getContext('2d');og.translate(o.width,0);og.scale(-1,1);og.drawImage(src,0,0);return o;};
  let l=one(-1),r=one(1);if(!l)l=flip(r);if(!r)r=flip(l);if(l&&r)c.wings={l,r};return c.wings;}
/* ---------- our own dial faces (the look's Dials option, Rabblings side): art/redbaron's faces, drawn by
   tools/rabblings_insignia.py, at redbaron/art/gauge-*.png, with our needles (needle-*.png); art/gauges.json gives each
   face's needle angle at its lowest and highest mark. Each is drawn where the game's own dial is and at its size; a dial we
   have no face for stays the game's. */
const FACE={0:'clock',1:'altimeter',3:'airspeed',4:'rpm',5:'rpm',8:'fuel',9:'slip',10:'tilt',11:'compass',12:'compass',13:'compass',15:'oil'};
const faceOf=it=>it.kind===2?(it.nation==='f'?'altimeter':null):FACE[it.kind]||null;   /* the French fit their ordinary altimeter for the sensitive one */
const OURS={ready:false,faces:{},needles:{},sweep:null,pivots:null,tried:false};
const ART=(()=>{try{const x=root.document&&[...document.scripts].find(s=>/rbpit\.js/.test(s.src));if(x)return x.src.replace(/[^/]*$/,'');}catch(e){}return '';})();
function loadOurs(){if(OURS.tried||typeof Image==='undefined')return;OURS.tried=true;let left=0;const done=()=>{if(--left===0&&OURS.sweep&&OURS.pivots)OURS.ready=true;};
  const pic=(n,into,key)=>{left++;const im=new Image();im.onload=done;im.onerror=()=>{into[key]=null;};im.src=ART+'art/'+n;into[key]=im;};
  for(const n of new Set(Object.values(FACE)))pic('gauge-'+n+'.png',OURS.faces,n);for(const n of ['black','brass'])pic('needle-'+n+'.png',OURS.needles,n);
  left++;fetch(ART+'../art/gauges.json').then(r=>r.json()).then(j=>{OURS.sweep=j.redbaron;done();}).catch(()=>{});
  left++;fetch(ART+'art/needles.json').then(r=>r.json()).then(j=>{OURS.pivots=j;done();}).catch(()=>{});}
const dialsOn=()=>{const L=root.RabRBLook;if(!L||!L.on||!L.on('dials'))return false;loadOurs();return OURS.ready;};
/* where our needle points on our face: degrees clockwise from twelve, from the face's lowest and highest marks */
function sweep(name,v){const f=OURS.sweep&&OURS.sweep[name];if(!f||f.lowest===undefined)return 0;const t=Math.max(0,Math.min(1,(v-f.lowest)/(f.highest-f.lowest)));return f.from+(f.to-f.from)*t;}
function ourNeedle(g,a,len,kind){const N=OURS.needles[kind],P=OURS.pivots&&OURS.pivots[kind];if(!N||!N.complete||!P)return;const k=len/(P.tip[0]-P.pivot[0]);
  g.save();g.translate(256,256);g.rotate((a-90)*Math.PI/180);g.scale(k,k);g.shadowColor='rgba(0,0,0,.35)';g.shadowBlur=6/k;g.shadowOffsetY=3/k;g.drawImage(N,-P.pivot[0],-P.pivot[1]);g.restore();}
function ourDial(g,it,p){const name=faceOf(it),F=name&&OURS.faces[name];if(!F||!F.complete||!F.naturalWidth)return false;
  if(it.kind!==0&&Math.max(p.width,p.height)>Math.min(p.width,p.height)*1.3)return false;   /* not a round dial in the game (a level's tube): it stays the game's */
  const drop=it.kind===0?clockDrop(it):0,D=it.kind===0&&drop?p.width:Math.min(p.width,p.height),cx=it.x+p.width/2,cy=it.y+p.height/2+drop;
  g.save();g.translate(cx,cy);g.scale(D/512,D/512);g.translate(-256,-256);
  if(name==='compass'){const hd=it.kind===12?st.comp:st.hd;g.save();g.translate(256,256);g.rotate(-hd*Math.PI/180);g.drawImage(F,-256,-256,512,512);g.restore();   /* the card turns; the mark at the top stays */
    g.fillStyle='#c9a04a';g.strokeStyle='#3a2a10';g.lineWidth=3;g.beginPath();g.moveTo(256,40);g.lineTo(240,8);g.lineTo(272,8);g.closePath();g.fill();g.stroke();}
  else g.drawImage(F,0,0,512,512);
  const L=200;
  if(name==='clock'){const t=st.clock%43200;ourNeedle(g,t/43200*360,L*.6,'black');ourNeedle(g,(t%3600)/3600*360,L*.92,'brass');}
  else if(name==='slip'){const v=Math.max(-1,Math.min(1,st.slip)),bx=256+v*120,by=349-29*v*v;   /* the ball in its bent tube (gauges.json) */
    const gr=g.createRadialGradient(bx-5,by-6,2,bx,by,17);gr.addColorStop(0,'#666');gr.addColorStop(1,'#0c0c0c');g.fillStyle=gr;g.beginPath();g.arc(bx,by,16,0,7);g.fill();}
  else if(name==='tilt')ourNeedle(g,sweep('tilt',Math.max(-30,Math.min(30,-st.bank))),L,'black');
  else if(name!=='compass'){const v={altimeter:st.alt,airspeed:st.mph,rpm:st.rpm,fuel:st.fuel*4,oil:st.oil*.4}[name];ourNeedle(g,sweep(name,v||0),L,'black');}
  g.restore();return true;}
/* ---------- our own panel board (the Dials option, Rabblings side): in the game's dashboard's own outline, our board of
   wood or metal by the plane (art/panel-*.jpg), the leather rim along its top edge (art/cockpit-rim.jpg) and the fabric
   sides below it (art/cockpit-side.jpg); a hole cut in the board where the game puts each dial, in that dial's own shape,
   so the dial (ours or the game's) sits in it. The board each plane has is ours: wood for the types that came to the front
   before the middle of 1917 (dark for the German, light for the others), painted metal after, bare aluminium for 1918's. */
const BOARD={0:'dark-wood',4:'dark-wood',5:'dark-wood',6:'dark-wood',8:'grey-metal',10:'grey-metal',12:'grey-metal',15:'aluminium',16:'aluminium',
  19:'light-wood',20:'light-wood',21:'light-wood',23:'light-wood',24:'grey-metal',27:'grey-metal',28:'aluminium',30:'light-wood',33:'light-wood',34:'light-wood',36:'grey-metal',37:'grey-metal',40:'aluminium'};
const BPICS={};
function boardPic(n){if(!(n in BPICS)){if(typeof Image==='undefined')return null;const im=new Image();im.src=ART+'art/'+n;BPICS[n]=im;}const im=BPICS[n];return im.complete&&im.naturalWidth?im:null;}
/* a dial's picture filled solid across each row, its glass and its open middle too: the hole it sits in */
function solid(p){if(p.solid)return p.solid;const w=p.width,h=p.height,c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.fillStyle='#000';
  if(p.px)for(let y=0;y<h;y++){let a=-1,b=-1;for(let x=0;x<w;x++)if(p.px[y*w+x]){if(a<0)a=x;b=x;}if(a>=0)g.fillRect(a,y,b-a+1,1);}else g.drawImage(p,0,0);p.solid=c;return c;}
function ourBoard(){if(!st||!st.dash)return null;if(st.board)return st.board;
  const name=BOARD[st.id]||(st.nation==='g'?'dark-wood':'light-wood'),mat=boardPic('panel-'+name+'.jpg'),rim=boardPic('cockpit-rim.jpg'),side=boardPic('cockpit-side.jpg');if(!mat||!rim||!side)return null;
  const D=st.dash,w=D.width,h=D.height,mk=(W,H)=>{const c=document.createElement('canvas');c.width=W;c.height=H;return c;},c=mk(w,h),g=c.getContext('2d'),ox=st.dd.x||0;
  const top=new Int16Array(w).fill(h),bot=new Int16Array(w).fill(-1);for(let x=0;x<w;x++){for(let y=0;y<h;y++)if(D.px[y*w+x]){top[x]=y;break;}for(let y=h-1;y>=top[x];y--)if(D.px[y*w+x]){bot[x]=y;break;}}   /* the dashboard's top edge (the rim's) and its bottom */
  const RIM=24,E=44;
  {const t=mk(160,160);t.getContext('2d').drawImage(side,0,0,160,160);g.fillStyle=g.createPattern(t,'repeat');g.fillRect(0,0,w,h);g.fillStyle='rgba(20,14,6,.25)';g.fillRect(0,0,w,h);}   /* the fabric sides, a little in shadow */
  const B=mk(w,h),b=B.getContext('2d');b.drawImage(mat,0,0,w,h);
  b.globalCompositeOperation='destination-in';b.beginPath();b.moveTo(E,h);for(let x=E;x<=w-E;x++)b.lineTo(x,top[x]+RIM-6);b.lineTo(w-E,h);b.closePath();b.fill();
  /* the holes, all on one sheet: a round one where our round face will sit, else the game's dial's own shape, a little larger */
  const holes=[],HS=mk(w,h),hs=HS.getContext('2d');
  for(const it of st.list){if(it.kind>=100)continue;const p=it.pics[0];if(!p)continue;const cx=it.x-ox+p.width/2,cy=it.y+p.height/2,round=Math.max(p.width,p.height)<=Math.min(p.width,p.height)*1.3;
    const F=faceOf(it),face=F&&OURS.faces[F]&&OURS.faces[F].complete&&(round||it.kind===0),r=Math.min(p.width,p.height)*.53;
    if(face){hs.fillStyle='#000';hs.beginPath();hs.arc(cx,cy+(it.kind===0?clockDrop(it):0),it.kind===0&&clockDrop(it)?p.width*.53:r,0,7);hs.fill();}else hs.drawImage(solid(p),cx-p.width*.53,cy-p.height*.53,p.width*1.06,p.height*1.06);
    holes.push({kind:it.kind,x:Math.round(cx+ox),y:Math.round(cy),w:p.width,h:p.height,round:face||round});}
  b.globalCompositeOperation='destination-out';b.drawImage(HS,0,0);b.globalCompositeOperation='source-over';
  hs.globalCompositeOperation='source-in';hs.fillStyle='#0b0806';hs.fillRect(0,0,w,h);   /* the dark seen through them */{const gr=b.createLinearGradient(0,0,0,h);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(1,'rgba(0,0,0,.35)');b.globalCompositeOperation='source-atop';b.fillStyle=gr;b.fillRect(0,0,w,h);b.globalCompositeOperation='source-over';}
  g.drawImage(HS,0,0);
  g.save();g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=9;g.shadowOffsetY=2;g.drawImage(B,0,0);g.restore();
  g.strokeStyle='rgba(0,0,0,.55)';g.lineWidth=2;for(const H of holes)if(H.round){g.beginPath();g.arc(H.x-ox,H.y,Math.min(H.w,H.h)*.53,0,7);g.stroke();}
  const sw=rim.naturalHeight/RIM;for(let x=0;x<w;x++){if(top[x]>=h)continue;g.drawImage(rim,(x*sw)%(rim.naturalWidth-sw),0,sw,rim.naturalHeight,x,top[x]-2,1,RIM);}   /* the leather along the rim's curve */
  const O=mk(w,h),og=O.getContext('2d');og.fillStyle='#000';for(let x=0;x<w;x++)if(bot[x]>=top[x])og.fillRect(x,top[x],1,bot[x]-top[x]+1);   /* the game's own outline, its dials' openings filled: ours are the holes */
  g.globalCompositeOperation='destination-in';g.drawImage(O,0,0);g.globalCompositeOperation='source-over';
  st.board={canvas:c,material:name,holes};return st.board;}
const clockDrop=it=>it.pics[0].height>it.pics[0].width*1.15?it.pics[0].height*.12:0;   /* the Allied stop-watch hangs from its ring */
function cardWidth(c){if(c.cw)return c.cw;const w=c.width,h=c.height,px=c.px;let x=10;for(;x<w;x++){let any=false;for(let y=0;y<h;y++)if(px[y*w+x]){any=true;break;}if(!any)break;}c.cw=Math.min(x,h);return c.cw;}
/* the horizon: sky and ground turned with the bank and moved with the pitch, then the game's ring (the left of hzinr) */
function horizon(g,it,cx,cy,r){const ring=it.pics[1];g.save();g.beginPath();g.arc(cx,cy,r,0,7);g.clip();g.translate(cx,cy);g.rotate(-st.bank*Math.PI/180);
  const off=Math.max(-r,Math.min(r,st.pitchDeg/30*r));g.fillStyle='#bfd0ec';g.fillRect(-r*2,-r*2,r*4,r*2+off);g.fillStyle='#3a3530';g.fillRect(-r*2,off,r*4,r*2);
  g.strokeStyle='#e8e8d0';g.lineWidth=1;g.beginPath();g.moveTo(-r,off);g.lineTo(r,off);g.stroke();
  if(ring){const cw=cardWidth(ring),s=(r*2.05)/cw;g.drawImage(ring,0,0,cw,cw,-cw*s/2,-cw*s/2,cw*s,cw*s);}g.restore();}
/* the throttle, by the dashboard's right edge: our drawing, the game's is part of its 3D cockpit */
function throttleLever(g){const t=api.thr!==undefined?api.thr:0,x=584,y0=200,y1=120,y=y0+(y1-y0)*t;g.fillStyle='rgba(20,16,10,.75)';g.fillRect(x-5,y1-6,10,y0-y1+12);
  g.strokeStyle='#a08a58';g.lineWidth=2;g.beginPath();g.moveTo(x,y0+20);g.lineTo(x,y);g.stroke();g.fillStyle='#d8c08a';g.beginPath();g.arc(x,y,6,0,7);g.fill();}
/* ---------- looking about: mouse drag, the right stick, two fingers, and quick looks by key or button ---------- */
/* the game's fixed views (RB3D.HLP, "Cockpit View Controls"): on the keypad, held; with Ctrl each is pitched up 45 degrees;
   Page Up forward and up, Page Down forward and down at the panel, the keypad's slash a glance forward */
const QUICK={left:[Math.PI/2,0],right:[-Math.PI/2,0],back:[Math.PI,.15],up:[0,1.05],panel:[0,-.26],ahead:[0,0],fl:[Math.PI/4,0],fr:[-Math.PI/4,0],bl:[Math.PI*.75,.1],br:[-Math.PI*.75,.1],fup:[0,.785]};
const KEYS={Numpad8:'panel',Numpad5:'up',Numpad2:'back',Numpad7:'fl',Numpad4:'left',Numpad1:'bl',Numpad9:'fr',Numpad6:'right',Numpad3:'br',PageUp:'fup',PageDown:'panel',NumpadDivide:'ahead'};
const UP45=.785;let ctrlUp=false;
function steer(dt,s){let ty=look.ty,tp=look.tp;const hk=Object.keys(held).filter(k=>held[k]).pop();look.pad=false;
  /* looking with a controller (ui/sticks.js): a gamepad's right stick, unless the Stick setup gave it a job; the hat (a flight
     stick's hat switch, a gamepad's cross) is the eight fixed views round the plane (game), with Ctrl each 45 degrees up. A flight
     stick's levers are never read here: its throttle is not a look stick (docs/CONTROLLERS.md) */
  let hat=null;const J=root.RabSticks?root.RabSticks.read():null;
  if(J&&J.pad){if(J.look&&Math.hypot(J.look.x,J.look.y)>.2){ty=-J.look.x*2.6;tp=-J.look.y*1.1;look.pad=true;}
    const h=J.hat;if(h)hat=h.y<0?(h.x<0?'fl':h.x>0?'fr':'ahead'):h.y>0?(h.x<0?'bl':h.x>0?'br':'back'):h.x<0?'left':'right';}
  else if(!J)for(const p of navigator.getGamepads?navigator.getGamepads():[]){if(!p||p.mapping!=='standard')continue;   /* without the Stick setup: a standard gamepad only */
    if(p.axes.length>=4){const ax=p.axes[2],ay=p.axes[3];if(Math.hypot(ax,ay)>.2){ty=-ax*2.6;tp=-ay*1.1;look.pad=true;}}
    const b=i=>!!(p.buttons[i]&&p.buttons[i].pressed),u=b(12),d=b(13),l=b(14),r=b(15);if(u||d||l||r)hat=u?(l?'fl':r?'fr':'ahead'):d?(l?'bl':r?'br':'back'):l?'left':'right';}
  look.hat=hat;if(hat)held.__hat=true;else delete held.__hat;
  const hk2=look.hat||hk;const lock=!hk2&&!look.pad&&!look.drag&&api.padlock&&s.me?api.padlock():null;   /* a target chosen (E, F, M, N, D, T, L, O): the view follows it (rbkeys.js) */
  if(hk2&&QUICK[hk2]){[ty,tp]=QUICK[hk2];if(ctrlUp&&hk2!=='up')tp=hk2==='panel'?UP45:tp+UP45;}else if(lock){const l=lock.clone().sub(s.me.pos).applyQuaternion(s.me.quat.clone().invert());ty=Math.atan2(-l.x,-l.z);tp=Math.max(-.7,Math.min(1.4,Math.atan2(l.y,Math.hypot(l.x,l.z))));}
  else if(!look.pad&&look.quick)[ty,tp]=QUICK[look.quick];
  const k=Math.min(1,dt*(look.drag?30:7));let dy=ty-look.yaw;while(dy>Math.PI)dy-=Math.PI*2;while(dy<-Math.PI)dy+=Math.PI*2;look.yaw+=dy*k;look.pitch+=(tp-look.pitch)*k;
  if(look.yaw>Math.PI)look.yaw-=Math.PI*2;if(look.yaw<-Math.PI)look.yaw+=Math.PI*2;st.active=s.view==='cockpit'&&!s.free;}
function setQuick(q){look.quick=look.quick===q||q==='ahead'?null:q;look.ty=look.tp=0;mark();}
api.ahead=()=>{look.quick=null;look.ty=look.tp=0;mark();};
function mark(){if(!uiEl)return;for(const b of uiEl.querySelectorAll('button[data-q]'))b.classList.toggle('on',look.quick===b.dataset.q);}
if(typeof window!=='undefined'&&typeof document!=='undefined'){
  addEventListener('keydown',e=>{if(!st||!st.active)return;const q=KEYS[e.code];if(q){held[q]=true;ctrlUp=e.ctrlKey;e.preventDefault();}});
  addEventListener('keyup',e=>{const q=KEYS[e.code];if(q)held[q]=false;if(e.key==='Control')ctrlUp=false;});
  addEventListener('blur',()=>{for(const k in held)held[k]=false;});
  const cvs=()=>document.getElementById('view');
  addEventListener('pointerdown',e=>{if(!st||!st.active||e.pointerType!=='mouse'||e.target!==cvs())return;look.drag=[e.clientX,e.clientY];look.ty=look.yaw;look.tp=look.pitch;look.quick=null;mark();});
  addEventListener('pointermove',e=>{if(!look.drag)return;const s=1.6/innerHeight*1.2;look.ty-=(e.clientX-look.drag[0])*s;look.tp=Math.max(-.7,Math.min(1.4,look.tp-(e.clientY-look.drag[1])*s));   /* as Free move's drag: left looks left, up looks up */look.drag=[e.clientX,e.clientY];});
  addEventListener('pointerup',()=>{look.drag=null;});
  /* two fingers anywhere look about; one finger stays the stick */
  let two=null;const mid=t=>[(t[0].clientX+t[1].clientX)/2,(t[0].clientY+t[1].clientY)/2];
  addEventListener('touchstart',e=>{if(!st||!st.active)return;if(e.touches.length>=2){two=mid(e.touches);api.twoFinger=true;look.ty=look.yaw;look.tp=look.pitch;look.quick=null;mark();}},{passive:true});
  addEventListener('touchmove',e=>{if(!two||e.touches.length<2)return;const m=mid(e.touches),s=2.4/innerHeight;look.ty-=(m[0]-two[0])*s;look.tp=Math.max(-.7,Math.min(1.4,look.tp-(m[1]-two[1])*s));two=m;},{passive:true});
  addEventListener('touchend',e=>{if(e.touches.length<2){two=null;api.twoFinger=false;}},{passive:true});}
/* ---------- the buttons: quick looks, the panel, the gauges' set, a rudder for touch, the throttle shown ---------- */
let uiEl=null,thrEl=null,rudEl=null,lastFly=null;
function ui(){if(uiEl||typeof document==='undefined')return;
  const css=document.createElement('style');css.textContent=`#pitui{position:fixed;left:8px;top:8px;flex-wrap:wrap;max-width:calc(100% - 350px);display:flex;gap:6px;z-index:4}
#pitui button,#pitgauge{background:#151a20cc;color:#ddd;border:1px solid #5b6470;border-radius:6px;padding:6px 9px;font:13px system-ui,sans-serif;touch-action:none}
#pitui button.on{background:#d8b25a;color:#201a0c}#pitthr{position:fixed;right:10px;bottom:150px;width:26px;height:120px;border:1px solid #5b6470;border-radius:6px;background:#151a20aa;z-index:4;touch-action:none;cursor:ns-resize}
#pitthr i{position:absolute;left:2px;right:2px;bottom:2px;background:#d8b25a;border-radius:3px}#pitthr b{position:absolute;top:-17px;left:50%;transform:translateX(-50%);font:11px monospace;color:#cde;text-shadow:0 0 3px #000;white-space:nowrap}
#pitrud{position:fixed;left:calc(50% + 20px);bottom:8px;width:min(220px,calc(50% - 130px));height:34px;border:1px solid #5b6470;border-radius:17px;background:#151a20aa;z-index:4;touch-action:none;color:#cde;font:12px system-ui;text-align:left;padding-left:10px;box-sizing:border-box;line-height:34px}
#pitrud i{position:absolute;top:3px;width:28px;height:28px;border-radius:50%;background:#d8b25a;left:calc(50% - 14px)}
@media (orientation:portrait){#pitui{top:50px;max-width:calc(100% - 16px)}#pitrud{bottom:90px;left:calc(50% + 8px);width:calc(50% - 52px)}}@media (max-height:520px),(max-width:520px){#pitui button,#pitgauge{padding:5px 7px;font-size:12px}#pitui{gap:4px}}
body.bare #pitui,body.bare #pitthr,body.bare #pitrud{display:none!important}#pitui[hidden],#pitthr[hidden],#pitrud[hidden]{display:none}`;document.head.append(css);
  uiEl=document.createElement('div');uiEl.id='pitui';uiEl.hidden=true;
  for(const [q,label,tip] of [['left','Left','Look left (hold 4 on the keypad; tap again to look ahead)'],['up','Up','Look up (hold 5 on the keypad)'],['back','Back','Look behind (hold 2 on the keypad)'],['right','Right','Look right (hold 6 on the keypad)'],['panel','Panel','Look down at the instruments (hold 8 on the keypad, or Page Down)'],['ahead','Ahead','Look ahead again. Drag the mouse, the right stick or two fingers to look about.']]){
    const b=document.createElement('button');b.textContent=label;b.title=tip;b.dataset.q=q;b.onclick=()=>setQuick(q);uiEl.append(b);}
  const gb=document.createElement('button');gb.id='pitgauge';const lv={A:'Few gauges',B:'Some gauges',E:'All gauges'};gb.textContent=lv[level()];
  gb.title='Which of the game\'s three panels: few, some or all of the instruments ';gb.onclick=()=>{api.level=level()==='E'?'A':level()==='A'?'B':'E';gb.textContent=lv[level()];if(st&&lastFly){const L={...look};fly(lastFly).then(()=>Object.assign(look,L));}};uiEl.append(gb);
  document.body.append(uiEl);
  thrEl=document.createElement('div');thrEl.id='pitthr';thrEl.title='Throttle: drag up or down (keys + and -, or 1 to 0)';thrEl.innerHTML='<i></i><b>Throttle</b>';thrEl.hidden=true;document.body.append(thrEl);
  const setT=e=>{const r=thrEl.getBoundingClientRect(),t=Math.max(0,Math.min(1,(r.bottom-e.clientY)/r.height));if(api.setThr)api.setThr(t);};
  thrEl.addEventListener('pointerdown',e=>{try{thrEl.setPointerCapture(e.pointerId);}catch(_){}setT(e);e.preventDefault();});thrEl.addEventListener('pointermove',e=>{if(e.buttons||e.pointerType!=='mouse')if(thrEl.hasPointerCapture(e.pointerId))setT(e);});
  rudEl=document.createElement('div');rudEl.id='pitrud';rudEl.title='Rudder: slide left or right (the comma and slash keys, the full stop centres it; or the gamepad\'s shoulder buttons)';rudEl.innerHTML='Rudder<i></i>';rudEl.hidden=true;document.body.append(rudEl);
  let rx=null;const knob=rudEl.querySelector('i'),setR=v=>{api.rudder=v;knob.style.left='calc(50% - 14px + '+Math.round(-v*(rudEl.clientWidth/2-16))+'px)';};
  rudEl.addEventListener('pointerdown',e=>{try{rudEl.setPointerCapture(e.pointerId);}catch(_){}rx=rudEl.getBoundingClientRect();setR(-Math.max(-1,Math.min(1,(e.clientX-(rx.left+rx.width/2))/(rx.width/2-16))));e.preventDefault();});
  rudEl.addEventListener('pointermove',e=>{if(rx)setR(-Math.max(-1,Math.min(1,(e.clientX-(rx.left+rx.width/2))/(rx.width/2-16))));});
  for(const ev of ['pointerup','pointercancel'])rudEl.addEventListener(ev,()=>{rx=null;setR(0);});}
let shown=null;
function showUI(on){if(!uiEl)return;const touch=matchMedia('(pointer:coarse)').matches;
  /* the quick looks are for touch (a keyboard has the game's keypad views); the throttle's bar is ours, on the Rabblings side */
  const classic=!!(root.RabRBLook&&root.RabRBLook.how&&root.RabRBLook.how.mode()==='c'),want=on&&touch;
  if(shown!==want){shown=want;uiEl.hidden=!want;}rudEl.hidden=!(st&&touch);thrEl.hidden=!st||touch||classic;   /* on touch the throttle slider shows it */
  if(st&&api.thr!==undefined){thrEl.querySelector('i').style.height=Math.round(api.thr*100)+'%';thrEl.querySelector('b').textContent=Math.round(api.thr*100)+'%';}}
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBPit=api;
})(typeof window!=='undefined'?window:globalThis);
