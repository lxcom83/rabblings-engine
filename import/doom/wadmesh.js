// ---------- Ascension WAD import: builds a Three.js level from a map read by wad.js ----------
// Rooms (sectors) become floors and ceilings, lines become walls. Rooms that doors, lifts and floors move are kept
// in their own pieces, so the game can move them with setHeights(). Walls are painted with Rabblings materials by
// default; wadArt() can paint them with the player's own file art instead, held in memory only.
(function(root){
'use strict';
const SKY_GAP=0;

// ---------- room outlines ----------
// Each room's edges are chained into closed loops. A room sits on the right of its front sides, so outer
// loops run clockwise and holes (pillars, inner rooms) run anticlockwise.
function sectorLoops(m){
 const ns=m.sectors.length,edges=Array.from({length:ns},()=>[]),V=m.vertices,secOf=s=>s>=0?m.sides[s].sector:-1;
 for(const l of m.lines){const sf=secOf(l.front),sb=secOf(l.back);if(sf===sb)continue;const a=V[l.v1],b=V[l.v2];
  if(sf>=0)edges[sf].push({a,b});if(sb>=0)edges[sb].push({a:b,b:a});}
 let broken=0,repaired=0;const key=p=>p.x+','+p.y;
 // Many real maps leave a small gap in a room's outline. Where a few ends are left over, join each loose end to the
 // nearest loose start with a straight edge, so the room still gets a floor instead of being dropped.
 for(const E of edges){const bal=new Map();
  for(const e of E){for(const [p,d] of [[e.a,1],[e.b,-1]]){const k=key(p),o=bal.get(k)||{p,d:0};o.d+=d;bal.set(k,o);}}
  const starts=[],ends=[];for(const {p,d} of bal.values()){for(let i=0;i<d;i++)starts.push(p);for(let i=0;i<-d;i++)ends.push(p);}
  if(!starts.length||starts.length!==ends.length||starts.length>8)continue;
  for(const en of ends){let bi=0,bd=Infinity;for(let i=0;i<starts.length;i++){const dx=starts[i].x-en.x,dy=starts[i].y-en.y,dd=dx*dx+dy*dy;if(dd<bd){bd=dd;bi=i;}}
   if(bd>128*128)continue;   // only close small gaps
   E.push({a:en,b:starts[bi]});starts.splice(bi,1);repaired++;}}
 const loops=edges.map(E=>{const out=new Map();for(const e of E){const k=key(e.a);if(!out.has(k))out.set(k,[]);out.get(k).push(e);}
  const res=[];
  for(const e0 of E){if(e0.used)continue;e0.used=true;const pts=[e0.a];let cur=e0,ok=true,guard=E.length+2;
   while(key(cur.b)!==key(e0.a)){if(--guard<0){ok=false;break;}
    const c=(out.get(key(cur.b))||[]).filter(e=>!e.used);if(!c.length){ok=false;break;}
    let pick=c[0];if(c.length>1){const dx=cur.b.x-cur.a.x,dy=cur.b.y-cur.a.y;let best=Infinity;
     for(const e of c){const ox=e.b.x-e.a.x,oy=e.b.y-e.a.y,t=Math.atan2(dx*oy-dy*ox,dx*ox+dy*oy);if(t<best){best=t;pick=e;}}}
    pick.used=true;pts.push(pick.a);cur=pick;}
   if(ok&&pts.length>=3)res.push(pts);else broken++;}
  return res;});
 return {loops,broken,repaired};}

function area(p){let a=0;for(let i=0,j=p.length-1;i<p.length;j=i++)a+=(p[j].x-p[i].x)*(p[j].y+p[i].y);return a/2;}  // >0 = anticlockwise
function inside(p,x,y){let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)c=!c;}return c;}

// Floors as flat triangles, x/y pairs in map units.
function sectorTris(THREE,loops){
 const outers=[],holes=[];
 for(const L of loops)(area(L)<0?outers:holes).push(L);
 if(!outers.length&&holes.length){outers.push(...holes.map(h=>h.slice().reverse()));holes.length=0;}
 const groups=outers.map(o=>({o,h:[],a:Math.abs(area(o))})).sort((p,q)=>p.a-q.a);
 for(const h of holes){let cx=0,cy=0;for(const p of h){cx+=p.x;cy+=p.y;}cx/=h.length;cy/=h.length;
  const g=groups.find(g=>inside(g.o,cx,cy));if(g)g.h.push(h);}
 const tris=[];
 for(const g of groups){const v2=a=>a.map(p=>new THREE.Vector2(p.x,p.y)),c=v2(g.o),hs=g.h.map(v2),all=c.concat(...hs);
  let faces;try{faces=THREE.ShapeUtils.triangulateShape(c,hs);}catch(e){faces=[];}
  for(const f of faces){const a=all[f[0]],b=all[f[1]],d=all[f[2]];if(a&&b&&d)tris.push(a.x,a.y,b.x,b.y,d.x,d.y);}}
 return tris;}

// ---------- the Rabblings painted look (no file art) ----------
const FAMILY={stone:['#8f8471','#6f6656'],brick:['#b0613d','#7a3f28'],wood:['#9a6634','#6b4320'],metal:['#8796a4','#5c6873'],carved:['#6f82c0','#45528a'],marble:['#d8d0bc','#a69e8a'],
 rock:['#7a6a55','#54483a'],moss:['#6a9a3e','#40632a'],flesh:['#a2513f','#6e3024'],door:['#86562c','#4e3218'],switch:['#d4a238','#8a6420'],bars:['#3e3a36','#3e3a36'],
 water:['#3c86d0','#24589a'],ooze:['#7ad04a','#3f8a26'],lava:['#ff8a2a','#d0400e'],blood:['#a01818','#5a0c0c'],sky:['#7fb8ff','#7fb8ff']};
const GLOWS=new Set(['lava','ooze']);
function rng(s){return()=>{s=(s*1103515245+12345)&0x7fffffff;return s/0x7fffffff;};}
function familyCanvas(fam){
 if(typeof document==='undefined')return null;
 const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),[a,b]=FAMILY[fam]||FAMILY.stone,r=rng(fam.length*977+fam.charCodeAt(0));
 const fill=(col,X,Y,W,H)=>{x.fillStyle=col;x.fillRect(X,Y,W,H);};
 const speck=(n,col,al)=>{x.globalAlpha=al;for(let i=0;i<n;i++)fill(col,r()*64|0,r()*64|0,1+(r()*2|0),1);x.globalAlpha=1;};
 if(fam==='bars'){x.clearRect(0,0,64,64);for(let i=4;i<64;i+=16){fill(a,i,0,5,64);fill('#6c665e',i+1,0,1,64);}fill(a,0,28,64,5);return c;}
 fill(a,0,0,64,64);speck(260,b,.5);speck(120,'#ffffff',.12);
 if(fam==='stone'||fam==='carved'||fam==='marble'){for(let row=0;row<4;row++){const o=row%2?16:0;fill(b,0,row*16,64,2);for(let k=0;k<3;k++)fill(b,(o+k*32)%64,row*16,2,16);}
  if(fam==='carved'){x.strokeStyle='#c9d6ff';x.lineWidth=2;x.beginPath();x.arc(32,40,9,0,Math.PI*2);x.stroke();x.beginPath();x.arc(32,40,3,0,Math.PI*2);x.stroke();}
  if(fam==='marble'){x.strokeStyle=b;x.globalAlpha=.6;x.beginPath();x.moveTo(0,10);x.bezierCurveTo(20,30,40,0,64,26);x.stroke();x.globalAlpha=1;}}
 else if(fam==='brick'){for(let row=0;row<8;row++){fill(b,0,row*8,64,1);const o=row%2?8:0;for(let k=0;k<4;k++)fill(b,(o+k*16)%64,row*8,1,8);}}
 else if(fam==='wood'||fam==='door'){for(let k=0;k<64;k+=16){fill(b,k,0,2,64);x.globalAlpha=.35;for(let g=0;g<5;g++)fill(b,k+3+(r()*11|0),0,1,64);x.globalAlpha=1;}
  if(fam==='door'){fill('#3a3a40',0,10,64,5);fill('#3a3a40',0,48,64,5);for(let k=4;k<64;k+=12){fill('#9aa0aa',k,11,2,2);fill('#9aa0aa',k,49,2,2);}}}
 else if(fam==='metal'||fam==='switch'){fill(b,0,0,64,2);fill(b,0,32,64,2);fill(b,0,0,2,64);fill(b,32,0,2,64);for(const p of[[5,5],[27,5],[5,27],[27,27],[37,5],[59,5],[37,27],[59,27],[5,37],[27,37],[5,59],[27,59],[37,37],[59,37],[37,59],[59,59]])fill('#e8edf2',p[0],p[1],2,2);
  if(fam==='switch'){x.fillStyle='#ffe27a';x.beginPath();x.arc(48,48,7,0,Math.PI*2);x.fill();}}
 else if(fam==='water'||fam==='ooze'||fam==='lava'||fam==='blood'){x.globalAlpha=.45;for(let i=0;i<14;i++){x.strokeStyle=i%2?b:'#ffffff';x.beginPath();const yy=r()*64;x.moveTo(0,yy);x.bezierCurveTo(20,yy-6,40,yy+6,64,yy);x.stroke();}x.globalAlpha=1;}
 else{speck(300,b,.6);}
 return c;}
function familyMaterials(THREE){const cache=new Map();
 return name=>{if(cache.has(name))return cache.get(name);const cv=familyCanvas(name);let mat;
  const opt={vertexColors:true,side:THREE.FrontSide};
  if(cv){const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestMipmapLinearFilter||THREE.LinearMipMapLinearFilter;opt.map=t;}
  else opt.color=new THREE.Color((FAMILY[name]||FAMILY.stone)[0]);
  if(name==='bars'){opt.transparent=true;opt.alphaTest=.5;opt.side=THREE.DoubleSide;}
  mat=new THREE.MeshBasicMaterial(opt);mat.userData.size=[64,64];cache.set(name,mat);return mat;};}

// ---------- the level ----------
function buildLevel(THREE,info,opts={}){
 const W=root.WAD||(typeof require==='function'?require('./wad.js'):null);
 const m=info.map,S=opts.scale||1/32,V=m.vertices,ns=m.sectors.length,secOf=s=>s>=0?m.sides[s].sector:-1;
 const live=m.sectors.map(s=>({floor:s.floor,ceil:s.ceil}));
 const mats=opts.art?opts.art.material:familyMaterials(THREE),useArt=!!opts.art;
 const {loops,broken,repaired}=sectorLoops(m),tris=loops.map(L=>sectorTris(THREE,L));
 const warnings=[];if(repaired)warnings.push(repaired+' small gap'+(repaired>1?'s':'')+' in room outlines '+(repaired>1?'were':'was')+' closed with a straight line.');
 if(broken)warnings.push(broken+' room outline'+(broken>1?'s were':' was')+' not closed and left out.');
 const empty=tris.filter(t=>!t.length).length;if(empty)warnings.push(empty+' room'+(empty>1?'s':'')+' had no floor shape.');

 // which rooms move, and which pieces each one owns
 const dyn=new Set();for(const a of info.actions)if(/^(door|doorclose|lift|floor|ceiling|crusher|stairs)$/.test(a.action))for(const s of a.sectors)dyn.add(s);
 const owner=m.lines.map(l=>{const a=secOf(l.front),b=secOf(l.back);const d=[a,b].filter(s=>s>=0&&dyn.has(s));return d.length?Math.min(...d):-1;});
 const linesOf=Array.from({length:ns},()=>[]);m.lines.forEach((l,i)=>{const a=secOf(l.front),b=secOf(l.back);if(a>=0)linesOf[a].push(i);if(b>=0&&b!==a)linesOf[b].push(i);});

 const lightOf=s=>{const L=Math.max(0,Math.min(255,m.sectors[s].light));return Math.min(1,Math.max(.16,Math.pow(L/255,.85)*1.12));};
 const famOrName=(tex,fallback)=>useArt?(tex&&tex!=='-'?tex:fallback):W.materialOf(tex);
 const flatKey=(tex)=>useArt?'F:'+tex:(W.isSky(tex)?'sky':(W.surfaceOf(tex)!=='solid'?W.surfaceOf(tex):W.materialOf(tex)==='stone'?'stone':W.materialOf(tex)));

 function batch(map,key){if(!map.has(key))map.set(key,{p:[],u:[],c:[],s:[],h:[]});return map.get(key);}
 let curSh=0,curSec=-1;   /* the room whose light the next triangles take (-1: glowing, never changes) */
 function tri(b,P,U,col,want){ // P: 3 points [X,Y,Z], flip if facing the wrong way
  const [a,c,d]=P,nx=(c[1]-a[1])*(d[2]-a[2])-(c[2]-a[2])*(d[1]-a[1]),ny=(c[2]-a[2])*(d[0]-a[0])-(c[0]-a[0])*(d[2]-a[2]),nz=(c[0]-a[0])*(d[1]-a[1])-(c[1]-a[1])*(d[0]-a[0]);
  const flip=nx*want[0]+ny*want[1]+nz*want[2]<0,o=flip?[0,2,1]:[0,1,2];
  for(const k of o){b.p.push(P[k][0],P[k][1],P[k][2]);b.u.push(U[k][0],U[k][1]);b.c.push(col[0],col[1],col[2]);b.s.push(curSec);b.h.push(curSh);}}
 const size=key=>{const mt=mats(key);return mt&&mt.userData.size||[64,64];};
 const glow=key=>GLOWS.has(key);

 function emitSector(s,out){const t=tris[s];if(!t.length)return;const sc=m.sectors[s],l=lightOf(s),h=live[s];
  const fk=flatKey(sc.floorTex),ck=flatKey(sc.ceilTex),fl=glow(fk)?1:l,cl=glow(ck)?1:l;
  for(let i=0;i<t.length;i+=6){const pts=[[t[i],t[i+1]],[t[i+2],t[i+3]],[t[i+4],t[i+5]]];
   if(!W.isSky(sc.floorTex)){const [w,hh]=size(fk);curSec=glow(fk)?-1:s;curSh=0;tri(batch(out,fk),pts.map(p=>[p[0]*S,h.floor*S,-p[1]*S]),pts.map(p=>[p[0]/w,p[1]/hh]),[fl,fl,fl],[0,1,0]);}
   if(!W.isSky(sc.ceilTex)){const [w,hh]=size(ck);curSec=glow(ck)?-1:s;curSh=0;tri(batch(out,ck),pts.map(p=>[p[0]*S,h.ceil*S,-p[1]*S]),pts.map(p=>[p[0]/w,p[1]/hh]),[cl,cl,cl],[0,-1,0]);}}}

 function wall(out,key,a,b,bot,topZ,col,side,texTop,len){ // a->b seen from its right side
  if(topZ<=bot)return;const [w,h]=size(key),dx=b.x-a.x,dy=b.y-a.y,want=[dy,0,dx];
  /* a side may ask for its picture to be laid by where the wall stands in the world, so that it runs on unbroken from one
     stretch of wall to the next and from room to room (side.world, with side.base the height its bottom edge sits at);
     or to be fitted, a whole number of times, between two marks along a longer wall (side.fit=[from,to]); or centred (side.center) */
  const F=side.fit,along=side.world?(a.x*dx+a.y*dy)/(len||1):side.center?(w-len)/2:side.xoff;
  const u0=F?F[0]:along/w,u1=F?F[1]:(along+len)/w,v=side.world||F?z=>(z-(side.base||0))/h:z=>(texTop-z+side.yoff)/h*-1;
  const A=[a.x*S,bot*S,-a.y*S],B=[b.x*S,bot*S,-b.y*S],C=[b.x*S,topZ*S,-b.y*S],D=[a.x*S,topZ*S,-a.y*S];
  const k=glow(key)?1:col,c=[k,k,k];if(glow(key))curSec=-1;
  tri(batch(out,key),[A,B,C],[[u0,v(bot)],[u1,v(bot)],[u1,v(topZ)]],c,want);
  tri(batch(out,key),[A,C,D],[[u0,v(bot)],[u1,v(topZ)],[u0,v(topZ)]],c,want);}
 function emitLine(i,out){const l=m.lines[i],a=V[l.v1],b=V[l.v2],len=Math.hypot(b.x-a.x,b.y-a.y),shade=a.y===b.y?-16/255:a.x===b.x?16/255:0;
  const doSide=(sideIdx,otherIdx,p,q)=>{if(sideIdx<0)return;const sd=m.sides[sideIdx],s=sd.sector,f=live[s],col=Math.min(1,Math.max(.1,lightOf(s)+shade));const wallS=(...a)=>{curSec=s;curSh=shade;wall(...a);};
   if(otherIdx<0){const key=famOrName(sd.middle,'-'),B=sd.band;
    /* a feature picture (an oven mouth, say) as one row along the wall, standing at B.base, with the plain wall under and over it */
    if(B){const bh=size(B.pic)[1],z0=Math.min(f.ceil,Math.max(f.floor,B.base)),z1=Math.min(f.ceil,B.base+bh);if(z0>f.floor)wallS(out,key,p,q,f.floor,z0,col,sd,0,len);if(z1>z0)wallS(out,B.pic,p,q,z0,z1,col,{fit:B.fit,base:B.base},0,len);if(f.ceil>z1)wallS(out,key,p,q,Math.max(z1,f.floor),f.ceil,col,sd,0,len);return;}
    /* a strip along the foot of the wall, standing on the floor and riding with it */
    if(sd.foot){const z1=Math.min(f.ceil,f.floor+size(sd.foot)[1]);wallS(out,sd.foot,p,q,f.floor,z1,col,{world:true,base:f.floor},0,len);if(f.ceil>z1)wallS(out,key,p,q,z1,f.ceil,col,sd,0,len);return;}
    wallS(out,key,p,q,f.floor,f.ceil,col,sd,l.flags&16?f.floor+size(key)[1]:f.ceil,len);return;}
   const o=live[m.sides[otherIdx].sector],osc=m.sectors[m.sides[otherIdx].sector],sc=m.sectors[s];
   if(o.floor>f.floor){const key=famOrName(sd.lower,'-'),hi=Math.min(o.floor,f.ceil);
    /* a lip along the top of a step or ledge, with the plain face under it */
    if(sd.lip){const zl=Math.max(f.floor,hi-size(sd.lip)[1]);if(zl>f.floor)wallS(out,key,p,q,f.floor,zl,col,sd,l.flags&16?f.ceil:o.floor,len);wallS(out,sd.lip,p,q,zl,hi,col,{world:sd.world,xoff:sd.xoff||0,yoff:0,base:hi-size(sd.lip)[1]},hi,len);}
    else wallS(out,key,p,q,f.floor,hi,col,sd,l.flags&16?f.ceil:o.floor,len);}
   if(o.ceil<f.ceil&&!(W.isSky(sc.ceilTex)&&W.isSky(osc.ceilTex))){const key=famOrName(sd.upper,'-');wallS(out,key,p,q,Math.max(o.ceil,f.floor),f.ceil,col,sd,l.flags&8?f.ceil:o.ceil+size(key)[1],len);}
   if(sd.middle&&sd.middle!=='-'){const key=useArt?sd.middle:'bars',lo=Math.max(f.floor,o.floor),hi=Math.min(f.ceil,o.ceil),th=size(key)[1];
    const top=l.flags&16?Math.min(hi,lo+th):hi,bot=Math.max(lo,top-th);wallS(out,key,p,q,bot,top,col,sd,top,len);}};
  doSide(l.front,l.back,a,b);doSide(l.back,l.front,b,a);}

 /* light while playing: each room's brightness can be scaled (flicker, glow, light switches); glowing surfaces stay lit */
 const curve=L=>Math.min(1,Math.max(.16,Math.pow(Math.max(0,Math.min(255,L))/255,.85)*1.12));
 const nowLight=m.sectors.map(x=>x.light),roomVal=Float32Array.from(m.sectors.map((x,i)=>lightOf(i))),dirtyLight=new Set(),changedRooms=new Set();
 const roomGeos=new Map();   /* room -> geometries holding its surfaces */
 const colOf=(r,sh)=>Math.min(1,Math.max(.1,roomVal[r]+sh));
 /* repaint some rooms of one geometry; rooms are kept together in the buffer, and ranges not yet sent are merged */
 function relightRooms(geo,rooms){const span=geo.userData.span,sh=geo.userData.shade,c=geo.attributes.color.array,a=geo.attributes.color;let lo=Infinity,hi=-1;
  for(const r of rooms){const sp=span.get(r);if(!sp)continue;for(let v=sp[0];v<sp[1];v++){const k=colOf(r,sh[v]),i=v*3;c[i]=c[i+1]=c[i+2]=k;}if(sp[0]<lo)lo=sp[0];if(sp[1]>hi)hi=sp[1];}
  if(hi<0)return;if(a.updateRange.count!==-1){const o0=a.updateRange.offset/3,o1=o0+a.updateRange.count/3;lo=Math.min(lo,o0);hi=Math.max(hi,o1);}
  a.updateRange.offset=lo*3;a.updateRange.count=(hi-lo)*3;a.needsUpdate=true;}
 const level=new THREE.Group();level.name='wad-level';const pieces=new Map();
 function buildPiece(key){const out=new Map();
  if(key==='static'){for(let s=0;s<ns;s++)if(!dyn.has(s))emitSector(s,out);m.lines.forEach((l,i)=>{if(owner[i]<0)emitLine(i,out);});}
  else{emitSector(key,out);m.lines.forEach((l,i)=>{if(owner[i]===key)emitLine(i,out);});}
  const g=new THREE.Group();g.name='piece-'+key;
  for(const [mk,b] of out){if(!b.p.length)continue;
   {/* group triangles by room (a bucket pass, keeping their order) so each room is one run in the buffer */
    const nv=b.s.length,cnt=new Map();for(let v=0;v<nv;v+=3)cnt.set(b.s[v],(cnt.get(b.s[v])||0)+3);
    if(cnt.size>1){let o=0;const start=new Map();for(const r of [...cnt.keys()].sort((x,y)=>x-y)){start.set(r,o);o+=cnt.get(r);}
     const P2=new Float32Array(nv*3),U2=new Float32Array(nv*2),C2=new Float32Array(nv*3),S2=new Int32Array(nv),H2=new Float32Array(nv);
     for(let v=0;v<nv;v+=3){const r=b.s[v],d=start.get(r);start.set(r,d+3);for(let k=0;k<3;k++){const a=v+k,z=d+k;P2[z*3]=b.p[a*3];P2[z*3+1]=b.p[a*3+1];P2[z*3+2]=b.p[a*3+2];U2[z*2]=b.u[a*2];U2[z*2+1]=b.u[a*2+1];C2[z*3]=b.c[a*3];C2[z*3+1]=b.c[a*3+1];C2[z*3+2]=b.c[a*3+2];S2[z]=r;H2[z]=b.h[a];}}
     b.p=P2;b.u=U2;b.c=C2;b.s=S2;b.h=H2;}}
   const geo=new THREE.BufferGeometry();
   geo.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(b.u,2));geo.setAttribute('color',new THREE.Float32BufferAttribute(b.c,3));
   {const span=new Map();b.s.forEach((r,v)=>{if(r<0)return;const sp=span.get(r);if(sp)sp[1]=v+1;else span.set(r,[v,v+1]);});geo.userData.span=span;geo.userData.shade=Float32Array.from(b.h);
    for(const r of span.keys()){if(!roomGeos.has(r))roomGeos.set(r,new Set());roomGeos.get(r).add(geo);}
    const ch=[...span.keys()].filter(r=>changedRooms.has(r));if(ch.length){geo.attributes.color.updateRange.count=-1;relightRooms(geo,ch);geo.attributes.color.updateRange.offset=0;geo.attributes.color.updateRange.count=-1;}}
   geo.computeBoundingSphere();const mesh=new THREE.Mesh(geo,mats(mk));mesh.name=mk;g.add(mesh);}
  const old=pieces.get(key);if(old){level.remove(old);old.traverse(o=>{if(!o.geometry)return;const sp=o.geometry.userData.span;if(sp)for(const r of sp.keys()){const set=roomGeos.get(r);if(set)set.delete(o.geometry);}o.geometry.dispose();});}
  pieces.set(key,g);level.add(g);}
 buildPiece('static');for(const s of dyn)buildPiece(s);

 // ---------- finding the room under a point ----------
 let minx=Infinity,miny=Infinity,maxx=-Infinity,maxy=-Infinity;for(const v of V){minx=Math.min(minx,v.x);maxx=Math.max(maxx,v.x);miny=Math.min(miny,v.y);maxy=Math.max(maxy,v.y);}
 const CELL=256,gw=Math.max(1,Math.ceil((maxx-minx)/CELL)+1),gh=Math.max(1,Math.ceil((maxy-miny)/CELL)+1),grid=Array.from({length:gw*gh},()=>[]);
 tris.forEach((t,s)=>{for(let i=0;i<t.length;i+=6){const x0=Math.min(t[i],t[i+2],t[i+4]),x1=Math.max(t[i],t[i+2],t[i+4]),y0=Math.min(t[i+1],t[i+3],t[i+5]),y1=Math.max(t[i+1],t[i+3],t[i+5]);
  for(let gy=Math.floor((y0-miny)/CELL);gy<=Math.floor((y1-miny)/CELL);gy++)for(let gx=Math.floor((x0-minx)/CELL);gx<=Math.floor((x1-minx)/CELL);gx++)grid[gy*gw+gx].push(s,i);}});
 function sectorAt(x,y){const gx=Math.floor((x-minx)/CELL),gy=Math.floor((y-miny)/CELL);if(gx<0||gy<0||gx>=gw||gy>=gh)return -1;const c=grid[gy*gw+gx];
  for(let k=0;k<c.length;k+=2){const t=tris[c[k]],i=c[k+1],ax=t[i],ay=t[i+1],bx=t[i+2],by=t[i+3],cx=t[i+4],cy=t[i+5];
   const d1=(x-bx)*(ay-by)-(ax-bx)*(y-by),d2=(x-cx)*(by-cy)-(bx-cx)*(y-cy),d3=(x-ax)*(cy-ay)-(cx-ax)*(y-ay);
   if(!((d1<0||d2<0||d3<0)&&(d1>0||d2>0||d3>0)))return c[k];}
  return -1;}
 function biggestRoom(){let best=0,ba=-1;tris.forEach((t,s)=>{let a=0;for(let i=0;i<t.length;i+=6)a+=Math.abs((t[i+2]-t[i])*(t[i+5]-t[i+1])-(t[i+4]-t[i])*(t[i+3]-t[i+1]))/2;if(a>ba){ba=a;best=s;}});
  const t=tris[best];return {x:(t[0]+t[2]+t[4])/3,y:(t[1]+t[3]+t[5])/3};}

 return {group:level,scale:S,info,warnings,dynamic:dyn,
  heights:s=>live[s],
  /* light level 0-255 for a room while playing; flushLights() repaints only the pieces that hold changed rooms */
  /* light level 0-255 for a room while playing; flushLights() repaints just the changed rooms */
  setLight(s,level){if(s<0||s>=ns)return;const L=Math.max(0,Math.min(255,Math.round(level)));if(L===nowLight[s])return;nowLight[s]=L;roomVal[s]=curve(L);changedRooms.add(s);dirtyLight.add(s);},
  lightLevel(s){return s>=0&&s<ns?nowLight[s]:0;},baseLight(s){return m.sectors[s]?m.sectors[s].light:0;},roomLight(s){return s>=0&&s<ns?roomVal[s]:1;},
  flushLights(){if(!dirtyLight.size)return;const per=new Map();for(const r of dirtyLight){const gs=roomGeos.get(r);if(gs)for(const g of gs){if(!per.has(g))per.set(g,[]);per.get(g).push(r);}}for(const [g,rs] of per)relightRooms(g,rs);dirtyLight.clear();},
  setHeights(s,floor,ceil){if(floor!==undefined)live[s].floor=floor;if(ceil!==undefined)live[s].ceil=ceil;const keys=new Set();if(dyn.has(s))keys.add(s);for(const i of linesOf[s])keys.add(owner[i]<0?'static':owner[i]);for(const k of keys)buildPiece(k);},
  sectorAt,linesOf:s=>linesOf[s],biggestRoom,bounds:{minx,miny,maxx,maxy},
  toWorld:(x,y,z)=>new THREE.Vector3(x*S,z*S,-y*S)};}

// ---------- the player's own file art (opt-in, memory only) ----------
// wads: base game file first, then add-ons; later files win. Returns {material(name)} for buildLevel({art}).
function wadArt(THREE,wads){
 const find=(nm)=>{for(let i=wads.length-1;i>=0;i--){const k=wads[i].findLast(nm);if(k>=0)return wads[i].data(k);}return null;};
 const pal=find('PLAYPAL');if(!pal)throw new Error('No colour palette found. Load the base game file (for example DOOM2.WAD or FREEDOOM2.WAD) as well.');
 const flats=new Map();for(const w of wads){let on=false;w.lumps.forEach((l,i)=>{if(/^F?F_START$/.test(l.name))on=true;else if(/^F?F_END$/.test(l.name))on=false;else if(on&&l.size===4096)flats.set(l.name,()=>w.data(i));});}
 const readPnames=pn=>{const out=[];if(pn){const d=new DataView(pn.buffer,pn.byteOffset,pn.byteLength);for(let i=0;i<d.getInt32(0,true);i++)out.push(str8(pn,4+i*8));}return out;};
 const lastPnames=readPnames(find('PNAMES'));
 // each file's texture list uses the patch names from the same file (falling back to the newest one)
 const texdefs=new Map();for(const w of wads){const own=w.findLast('PNAMES'),pnames=own>=0?readPnames(w.data(own)):lastPnames;for(const nm of ['TEXTURE1','TEXTURE2']){const k=w.findLast(nm);if(k<0)continue;const b=w.data(k),d=new DataView(b.buffer,b.byteOffset,b.byteLength),n=d.getInt32(0,true);
  for(let i=0;i<n;i++){const o=d.getInt32(4+i*4,true),name=str8(b,o),wd=d.getInt16(o+12,true),ht=d.getInt16(o+14,true),pc=d.getInt16(o+20,true),patches=[];
   for(let p=0;p<pc;p++){const q=o+22+p*10;patches.push({x:d.getInt16(q,true),y:d.getInt16(q+2,true),patch:pnames[d.getInt16(q+4,true)]});}
   texdefs.set(name,{w:wd,h:ht,patches});}}}
 const rgba=(px,w,h,mask)=>{const out=new Uint8ClampedArray(w*h*4);for(let i=0;i<w*h;i++){if(mask&&!mask[i])continue;const c=px[i]*3;out[i*4]=pal[c];out[i*4+1]=pal[c+1];out[i*4+2]=pal[c+2];out[i*4+3]=255;}return out;};
 function drawPatch(name,dst,dw,dh,mask,ox,oy){const b=find(name);if(!b||b.length<8)return;const d=new DataView(b.buffer,b.byteOffset,b.byteLength),w=d.getInt16(0,true);
  for(let x=0;x<w;x++){const X=ox+x;if(X<0||X>=dw)continue;let p=d.getUint32(8+x*4,true),top=-1;
   while(p<b.length&&b[p]!==255){let td=b[p];top=td<=top?top+td:td;const len=b[p+1];for(let k=0;k<len;k++){const Y=oy+top+k;if(Y>=0&&Y<dh){dst[Y*dw+X]=b[p+3+k];mask[Y*dw+X]=1;}}p+=len+4;}}}
 const tex=(data,w,h,alpha)=>{if(typeof document==='undefined')return null;const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').putImageData(new ImageData(data,w,h),0,0);
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.NearestFilter;return t;};
 const cache=new Map(),fallback=familyMaterials(THREE);
 return {material(key){if(cache.has(key))return cache.get(key);let mat=null;
  if(key.startsWith('F:')){const f=flats.get(key.slice(2));if(f){const t=tex(rgba(f(),64,64),64,64);if(t){mat=new THREE.MeshBasicMaterial({map:t,vertexColors:true});mat.userData.size=[64,64];}}}
  else{const td=texdefs.get(key);if(td&&td.w>0&&td.h>0){const px=new Uint8Array(td.w*td.h),mask=new Uint8Array(td.w*td.h);for(const p of td.patches)if(p.patch)drawPatch(p.patch,px,td.w,td.h,mask,p.x,p.y);
   const t=tex(rgba(px,td.w,td.h,mask),td.w,td.h);if(t){mat=new THREE.MeshBasicMaterial({map:t,vertexColors:true,alphaTest:.5,side:THREE.DoubleSide});mat.userData.size=[td.w,td.h];}}}
  if(!mat){const W=root.WAD;mat=fallback(key.startsWith('F:')?W.surfaceOf(key.slice(2))!=='solid'?W.surfaceOf(key.slice(2)):'stone':W.materialOf(key));}
  cache.set(key,mat);return mat;}};}
function str8(u8,o){let s='';for(let i=0;i<8;i++){const c=u8[o+i];if(!c)break;s+=String.fromCharCode(c);}return s.toUpperCase();}

const WADMESH={buildLevel,wadArt,sectorLoops,sectorTris};
if(typeof module!=='undefined'&&module.exports)module.exports=WADMESH;else root.WADMESH=WADMESH;
})(typeof window!=='undefined'?window:globalThis);
