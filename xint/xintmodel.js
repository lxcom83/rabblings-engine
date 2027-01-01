/* Rabblings Engine: X-COM Interceptor, a shape made into something Three.js draws. Our own code.

     RabXIntModel.create(THREE, lib, {low}) -> {names(), model(name, {lod, look, subdivide, crease}) -> {group, info},
                                               texture(name, {look, frame}), look(group, 'classic'|'rabblings'), dispose()}
       lib is RabXInt.library([...]) over the player's xobjects1.dll and xobjects2.dll.
     RabXIntModel.soup(level)                 -> the level's faces cut into triangles: {pos, nor, uv, face} with three corners a triangle
     RabXIntModel.smooth(soup, level, angle)  -> the same with normals worked out afresh, smooth across every edge shallower than angle
     RabXIntModel.refine(soup, level, angle)  -> each triangle made four, the new corners lifted onto the rounded surface;
                                                 edges sharper than angle, and edges only one triangle has, stay straight
     RabXIntModel.up2 / soften / bleed        -> the picture work of the Rabblings look, on plain RGBA bytes

   The game's axes are x across, y up, z forward (the engines of a craft are at -z); ours have z towards the eye, so
   (x, y, z) becomes (x, y, -z) and each triangle is wound afresh from its face's own normal.

   Classic is the shape as the game holds it: its own vertex normals, lit per vertex, its pictures unsmoothed, the faces
   it marks as lighting themselves drawn at full brightness.
   Rabblings is the same shape and paint, upgraded in the page and never stored: normals smoothed across shallow edges,
   one round of refining on a hull with few faces, the pictures enlarged (Scale2x twice, then a light blur, as Red Baron's
   cockpits are), a hull lit per pixel with a metal sheen, and the self-lit faces glowing with a soft halo over them. */
(function(root){
'use strict';
/* ---------- geometry, without Three.js ---------- */
/* a face of n corners cut into triangles by clipping ears in the face's own plane, so a dented outline comes out right */
function cut(P,v,nrm){const n=v.length;if(n===3)return [[0,1,2]];
  const ax=Math.abs(nrm[0]),ay=Math.abs(nrm[1]),az=Math.abs(nrm[2]),drop=ax>=ay&&ax>=az?0:ay>=az?1:2,i0=(drop+1)%3,i1=(drop+2)%3;
  const X=new Float64Array(n),Y=new Float64Array(n);for(let k=0;k<n;k++){X[k]=P[v[k]*3+i0];Y[k]=P[v[k]*3+i1];}
  let area=0;for(let k=0;k<n;k++){const j=(k+1)%n;area+=X[k]*Y[j]-X[j]*Y[k];}const sgn=area<0?-1:1;
  const idx=[];for(let k=0;k<n;k++)idx.push(k);const out=[];let guard=n*n+8;
  const cross=(a,b,c)=>((X[b]-X[a])*(Y[c]-Y[a])-(Y[b]-Y[a])*(X[c]-X[a]))*sgn;
  while(idx.length>3&&guard-->0){let done=false;
    for(let k=0;k<idx.length;k++){const a=idx[(k+idx.length-1)%idx.length],b=idx[k],c=idx[(k+1)%idx.length];if(cross(a,b,c)<=1e-12)continue;
      let inside=false;for(const p of idx){if(p===a||p===b||p===c)continue;if(cross(a,b,p)>0&&cross(b,c,p)>0&&cross(c,a,p)>0){inside=true;break;}}
      if(inside)continue;out.push([a,b,c]);idx.splice(k,1);done=true;break;}
    if(!done){out.push([idx[idx.length-1],idx[0],idx[1]]);idx.splice(0,1);}}   /* a face with no clean ear left (corners in a line): take them in turn */
  if(idx.length===3)out.push([idx[0],idx[1],idx[2]]);return out;}
function soup(level){const P=level.pos,N=level.nor,U=level.uv,pos=[],nor=[],uv=[],face=[];
  level.faces.forEach((f,fi)=>{for(const t of cut(P,f.v,f.normal)){let [a,b,c]=t.map(k=>f.v[k]);
      const ex=P[b*3]-P[a*3],ey=P[b*3+1]-P[a*3+1],ez=P[b*3+2]-P[a*3+2],fx=P[c*3]-P[a*3],fy=P[c*3+1]-P[a*3+1],fz=P[c*3+2]-P[a*3+2];
      const d=(ey*fz-ez*fy)*f.normal[0]+(ez*fx-ex*fz)*f.normal[1]+(ex*fy-ey*fx)*f.normal[2];
      if(d>0){const s=b;b=c;c=s;}   /* after z is turned round, a front face runs the other way */
      for(const i of [a,b,c]){pos.push(P[i*3],P[i*3+1],-P[i*3+2]);nor.push(N[i*3],N[i*3+1],-N[i*3+2]);uv.push(U[i*2],U[i*2+1]);}face.push(fi);}});
  return {pos:new Float32Array(pos),nor:new Float32Array(nor),uv:new Float32Array(uv),face};}
/* corners at the same place are one point of the surface, whatever their texture points are */
function weld(pos){const ids=new Int32Array(pos.length/3),map=new Map();let n=0,r=0;
  for(let i=0;i<pos.length;i+=3)r=Math.max(r,Math.abs(pos[i]),Math.abs(pos[i+1]),Math.abs(pos[i+2]));const q=r>0?65536/r:1;
  for(let i=0;i<ids.length;i++){const k=Math.round(pos[i*3]*q)+','+Math.round(pos[i*3+1]*q)+','+Math.round(pos[i*3+2]*q);let id=map.get(k);if(id===undefined){id=n++;map.set(k,id);}ids[i]=id;}
  return {ids,count:n};}
function triNormals(pos){const n=pos.length/9,out=new Float32Array(n*3),area=new Float32Array(n);
  for(let t=0;t<n;t++){const o=t*9,ex=pos[o+3]-pos[o],ey=pos[o+4]-pos[o+1],ez=pos[o+5]-pos[o+2],fx=pos[o+6]-pos[o],fy=pos[o+7]-pos[o+1],fz=pos[o+8]-pos[o+2];
    let x=ey*fz-ez*fy,y=ez*fx-ex*fz,z=ex*fy-ey*fx;const l=Math.hypot(x,y,z);area[t]=l/2;if(l>0){x/=l;y/=l;z/=l;}out[t*3]=x;out[t*3+1]=y;out[t*3+2]=z;}
  return {n:out,area};}
/* each triangle's share of a corner's normal is the angle it makes there, so a four-cornered face counts the same however it was cut */
function smooth(s,level,angle=42){const {ids,count}=weld(s.pos),T=triNormals(s.pos),cos=Math.cos(angle*Math.PI/180),nt=s.face.length,P=s.pos;
  const at=Array.from({length:count},()=>[]),ang=new Float32Array(nt*3);
  for(let t=0;t<nt;t++)for(let k=0;k<3;k++){const i=(t*3+k)*3,j=(t*3+(k+1)%3)*3,h=(t*3+(k+2)%3)*3,ex=P[j]-P[i],ey=P[j+1]-P[i+1],ez=P[j+2]-P[i+2],fx=P[h]-P[i],fy=P[h+1]-P[i+1],fz=P[h+2]-P[i+2],
      d=(ex*fx+ey*fy+ez*fz)/((Math.hypot(ex,ey,ez)*Math.hypot(fx,fy,fz))||1);ang[t*3+k]=Math.acos(Math.max(-1,Math.min(1,d)));at[ids[t*3+k]].push(t*3+k);}
  const nor=new Float32Array(s.pos.length);
  for(let t=0;t<nt;t++){const ax=T.n[t*3],ay=T.n[t*3+1],az=T.n[t*3+2],glow=level.faces[s.face[t]].glow;
    for(let k=0;k<3;k++){let x=0,y=0,z=0;
      for(const c of at[ids[t*3+k]]){const u=(c/3)|0;if(level.faces[s.face[u]].glow!==glow)continue;const d=ax*T.n[u*3]+ay*T.n[u*3+1]+az*T.n[u*3+2];if(u!==t&&d<cos)continue;const w=ang[c];x+=T.n[u*3]*w;y+=T.n[u*3+1]*w;z+=T.n[u*3+2]*w;}
      const l=Math.hypot(x,y,z),o=(t*3+k)*3;if(l>1e-12){nor[o]=x/l;nor[o+1]=y/l;nor[o+2]=z/l;}else{nor[o]=ax;nor[o+1]=ay;nor[o+2]=az;}}}
  return {pos:s.pos,nor,uv:s.uv,face:s.face};}
/* one round of refining. An edge two triangles share, and bend less than the angle across, is a smooth edge: its middle is
   lifted towards the rounded surface the normals at its ends describe (the same for both triangles, so no gap opens).
   Every other edge keeps its middle where it is. */
function refine(s,level,angle=42,lift=0.6){const {ids}=weld(s.pos),T=triNormals(s.pos),cos=Math.cos(angle*Math.PI/180),nt=s.face.length,P=s.pos,N=s.nor,U=s.uv;
  const edges=new Map(),key=(a,b)=>a<b?a+'_'+b:b+'_'+a;
  for(let t=0;t<nt;t++)for(let k=0;k<3;k++){const a=ids[t*3+k],b=ids[t*3+(k+1)%3],e=key(a,b);let r=edges.get(e);if(!r)edges.set(e,r={tris:[],na:[0,0,0],nb:[0,0,0],lo:Math.min(a,b)});
    r.tris.push(t);const ia=(t*3+k)*3,ib=(t*3+(k+1)%3)*3,lo=a<b?ia:ib,hi=a<b?ib:ia;for(let j=0;j<3;j++){r.na[j]+=N[lo+j];r.nb[j]+=N[hi+j];}}
  const pos=[],nor=[],uv=[],face=[];
  const mid=(t,k)=>{const i=t*3+k,j=t*3+(k+1)%3,a=ids[i],b=ids[j],r=edges.get(key(a,b));
    const m=[(P[i*3]+P[j*3])/2,(P[i*3+1]+P[j*3+1])/2,(P[i*3+2]+P[j*3+2])/2],n=[N[i*3]+N[j*3],N[i*3+1]+N[j*3+1],N[i*3+2]+N[j*3+2]],t2=[(U[i*2]+U[j*2])/2,(U[i*2+1]+U[j*2+1])/2];
    let l=Math.hypot(n[0],n[1],n[2])||1;n[0]/=l;n[1]/=l;n[2]/=l;
    if(r.tris.length===2&&a!==b){const u=r.tris[0],w=r.tris[1],d=T.n[u*3]*T.n[w*3]+T.n[u*3+1]*T.n[w*3+1]+T.n[u*3+2]*T.n[w*3+2];
      if(d>=cos&&level.faces[s.face[u]].glow===level.faces[s.face[w]].glow){const lo=a<b?i:j,hi=a<b?j:i,off=[0,0,0];
        for(const [c,nn] of [[lo,r.na],[hi,r.nb]]){const L=Math.hypot(nn[0],nn[1],nn[2])||1,dx=m[0]-P[c*3],dy=m[1]-P[c*3+1],dz=m[2]-P[c*3+2],h=(dx*nn[0]+dy*nn[1]+dz*nn[2])/L;for(let q=0;q<3;q++)off[q]-=h*nn[q]/L/2;}
        for(let q=0;q<3;q++)m[q]+=off[q]*lift;}}
    return {p:m,n,t:t2};};
  for(let t=0;t<nt;t++){const c=[0,1,2].map(k=>{const i=t*3+k;return {p:[P[i*3],P[i*3+1],P[i*3+2]],n:[N[i*3],N[i*3+1],N[i*3+2]],t:[U[i*2],U[i*2+1]]};}),m=[mid(t,0),mid(t,1),mid(t,2)];
    for(const tri of [[c[0],m[0],m[2]],[m[0],c[1],m[1]],[m[2],m[1],c[2]],[m[0],m[1],m[2]]]){for(const q of tri){pos.push(q.p[0],q.p[1],q.p[2]);nor.push(q.n[0],q.n[1],q.n[2]);uv.push(q.t[0],q.t[1]);}face.push(s.face[t]);}}
  return {pos:new Float32Array(pos),nor:new Float32Array(nor),uv:new Float32Array(uv),face};}

/* ---------- pictures: the approach of Red Baron's cockpits (redbaron/rbmodel.js), on plain bytes ---------- */
function up2(img,w,h){const o=new Uint8Array(w*h*16),W=w*2,at=(x,y)=>(((y+h)%h)*w+(x+w)%w)*4,   /* the pictures tile, so the edges look across to the other side */
    eq=(i,j)=>img[i]===img[j]&&img[i+1]===img[j+1]&&img[i+2]===img[j+2]&&img[i+3]===img[j+3],
    put=(X,Y,i)=>{const k=(Y*W+X)*4;o[k]=img[i];o[k+1]=img[i+1];o[k+2]=img[i+2];o[k+3]=img[i+3];};
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const P=at(x,y),A=at(x,y-1),B=at(x+1,y),C=at(x-1,y),D=at(x,y+1);
    put(2*x,2*y,eq(C,A)&&!eq(C,D)&&!eq(A,B)?A:P);put(2*x+1,2*y,eq(A,B)&&!eq(A,C)&&!eq(B,D)?B:P);
    put(2*x,2*y+1,eq(D,C)&&!eq(D,B)&&!eq(C,A)?C:P);put(2*x+1,2*y+1,eq(B,D)&&!eq(B,A)&&!eq(D,C)?D:P);}
  return o;}
function soften(img,w,h){const o=new Uint8Array(img.length),K=[1,2,1];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;if(!img[i+3]){o[i]=img[i];o[i+1]=img[i+1];o[i+2]=img[i+2];continue;}let r=0,g=0,b=0,k=0;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const j=(((y+dy+h)%h)*w+(x+dx+w)%w)*4;if(!img[j+3])continue;const q=K[dx+1]*K[dy+1];r+=img[j]*q;g+=img[j+1]*q;b+=img[j+2]*q;k+=q;}
    o[i]=r/k;o[i+1]=g/k;o[i+2]=b/k;o[i+3]=img[i+3];}
  return o;}
function bleed(img,w,h){let got=new Uint8Array(w*h);for(let i=0;i<w*h;i++)got[i]=img[i*4+3]?1:0;
  for(let pass=0;pass<4;pass++){const was=got.slice();let left=0;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(was[i])continue;let r=0,g=0,b=0,k=0;
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const j=((y+dy+h)%h)*w+(x+dx+w)%w;if(was[j]){r+=img[j*4];g+=img[j*4+1];b+=img[j*4+2];k++;}}
      if(k){img[i*4]=r/k;img[i*4+1]=g/k;img[i*4+2]=b/k;got[i]=1;}else left++;}
    if(!left)break;}}
/* the game's colours have 5 bits a channel, so a smooth run of paint comes in steps; a dither-free way round that is to let
   the blur after the enlarging do the joining, which soften already does */

/* ---------- Three.js ---------- */
const REFINE_UP_TO=6000;   /* triangles: a hull finer than this is left as it is */
function create(THREE,lib,o={}){const R=root.RabXInt||require('./xintfiles.js'),tex=new Map(),parsed=new Map();
  const srgb=t=>{if('encoding' in t&&THREE.sRGBEncoding)t.encoding=THREE.sRGBEncoding;return t;};
  function picture(name){const k=String(name).toUpperCase();if(parsed.has(k))return parsed.get(k);let p=null;const b=lib.get('XTXR',k);if(b){try{p=R.texture(b);}catch(e){p=null;}}parsed.set(k,p);return p;}
  function texture(name,opt={}){const look=opt.look==='rabblings'?'r'+(o.low?'l':''):'c',frame=opt.frame|0,key=String(name).toUpperCase()+'|'+look+'|'+frame;if(tex.has(key))return tex.get(key);
    const p=picture(name);let t=null;
    if(p){let img=p.rgba(frame),W=p.w,H=p.h;const cut=p.clear;
      if(look==='c'){t=new THREE.DataTexture(img,W,H,THREE.RGBAFormat);t.magFilter=THREE.NearestFilter;t.minFilter=cut?THREE.NearestFilter:THREE.LinearMipmapLinearFilter;t.generateMipmaps=!cut;}
      else{if(cut)bleed(img,W,H);
        const times=W*H<=65536&&Math.max(W,H)*4<=1024&&!o.low?4:Math.max(W,H)*2<=1024?2:1;   /* never past 1024 a side; twice only on Low */
        if(times>1){img=up2(img,W,H);W*=2;H*=2;if(times>2){img=up2(img,W,H);W*=2;H*=2;}img=soften(img,W,H);}
        t=new THREE.DataTexture(img,W,H,THREE.RGBAFormat);t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;}
      t.wrapS=t.wrapT=THREE.RepeatWrapping;t.flipY=false;t.needsUpdate=true;srgb(t);
      let r=0,g=0,b=0,n=0;const d=p.rgba(frame);for(let i=0;i<d.length;i+=16){if(!d[i+3])continue;r+=d[i];g+=d[i+1];b+=d[i+2];n++;}
      t.userData={w:W,h:H,cut,frames:p.frames.length,mean:n?[r/n/255,g/n/255,b/n/255]:[1,1,1]};}
    tex.set(key,t);return t;}
  let haloTex=null;
  function halo(){if(haloTex)return haloTex;const S=64,d=new Uint8Array(S*S*4);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const r=Math.hypot(x-31.5,y-31.5)/31.5,v=Math.max(0,1-r),a=v*v*(0.35+0.65*v*v);const k=(y*S+x)*4;d[k]=d[k+1]=d[k+2]=255;d[k+3]=a*255;}
    haloTex=new THREE.DataTexture(d,S,S,THREE.RGBAFormat);haloTex.magFilter=haloTex.minFilter=THREE.LinearFilter;haloTex.needsUpdate=true;return haloTex;}
  function geometry(s,tris){const p=new Float32Array(tris.length*9),n=new Float32Array(tris.length*9),u=new Float32Array(tris.length*6);
    tris.forEach((t,i)=>{p.set(s.pos.subarray(t*9,t*9+9),i*9);n.set(s.nor.subarray(t*9,t*9+9),i*9);u.set(s.uv.subarray(t*6,t*6+6),i*6);});
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(n,3));g.setAttribute('uv',new THREE.BufferAttribute(u,2));return g;}
  function material(look,L,name){const rab=look==='rabblings',t=L.tex?texture(L.tex,{look}):null,cut=!!(t&&t.userData.cut),col=t?0xffffff:new THREE.Color(L.colour[0]/255,L.colour[1]/255,L.colour[2]/255);
    if(!rab){if(L.glow)return new THREE.MeshBasicMaterial({map:t,color:col,alphaTest:cut?.5:0});
      return new THREE.MeshLambertMaterial({map:t,color:col,alphaTest:cut?.5:0});}
    if(L.glow)return new THREE.MeshBasicMaterial({map:t,color:t?new THREE.Color(1.25,1.25,1.25):col,alphaTest:cut?.4:0});
    if(o.low)return new THREE.MeshLambertMaterial({map:t,color:col,alphaTest:cut?.4:0});
    return new THREE.MeshPhongMaterial({map:t,color:col,alphaTest:cut?.4:0,specular:new THREE.Color(.34,.35,.38),shininess:46});}
  function emit(level,s,look,into){const groups=new Map();
    s.face.forEach((fi,t)=>{const f=level.faces[fi],k=f.tex+'|'+(f.glow?1:0)+'|'+f.part;let g=groups.get(k);if(!g)groups.set(k,g={f,tris:[]});g.tris.push(t);});
    let count=0;const parts=new Map();
    for(const g of groups.values()){const f=g.f,L={tex:f.tex>=0?level.textures[f.tex]:null,glow:f.glow,colour:f.colour,part:f.part};
      const m=new THREE.Mesh(geometry(s,g.tris),material(look,L));m.userData.xint=L;count+=g.tris.length;
      let home=into;if(f.part>=0){home=parts.get(f.part);if(!home){home=new THREE.Group();home.name='part '+f.part;home.userData.part=f.part;parts.set(f.part,home);into.add(home);}}
      home.add(m);}
    return count;}
  /* a soft light over each run of self-lit faces: one quad facing the way the faces do, a little proud of them */
  function halos(level,s,into){const sums=new Map();
    s.face.forEach((fi,t)=>{const f=level.faces[fi];if(!f.glow)return;const k=fi;let r=sums.get(k);if(!r)sums.set(k,r={c:[0,0,0],n:0,f,size:0,pts:[]});
      for(let q=0;q<3;q++){const i=(t*3+q)*3;r.c[0]+=s.pos[i];r.c[1]+=s.pos[i+1];r.c[2]+=s.pos[i+2];r.n++;r.pts.push([s.pos[i],s.pos[i+1],s.pos[i+2]]);}});
    for(const r of sums.values()){const c=r.c.map(v=>v/r.n);let rad=0;for(const p of r.pts)rad=Math.max(rad,Math.hypot(p[0]-c[0],p[1]-c[1],p[2]-c[2]));
      const t=r.f.tex>=0?texture(level.textures[r.f.tex],{look:'classic'}):null,mean=t?t.userData.mean:r.f.colour.map(v=>v/255),mx=Math.max(mean[0],mean[1],mean[2],.01);
      const n=new THREE.Vector3(r.f.normal[0],r.f.normal[1],-r.f.normal[2]).normalize();
      const m=new THREE.Mesh(new THREE.PlaneGeometry(rad*2.8,rad*2.8),new THREE.MeshBasicMaterial({map:halo(),color:new THREE.Color(mean[0]/mx,mean[1]/mx,mean[2]/mx),transparent:true,opacity:.45,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));
      m.position.set(c[0]+n.x*rad*.06,c[1]+n.y*rad*.06,c[2]+n.z*rad*.06);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),n);m.userData.xintHalo=true;m.renderOrder=2;into.add(m);}}
  function build(m,name,opt){const lod=Math.min(m.lods.length-1,Math.max(0,opt.lod|0)),level=m.lods[lod],look=opt.look==='rabblings'?'rabblings':'classic',group=new THREE.Group();group.name=name;
    let s=soup(level),refined=false;const crease=opt.crease||42;
    if(look==='rabblings'){s=smooth(s,level,crease);if(opt.subdivide!==false&&!o.low&&s.face.length<=REFINE_UP_TO){s=refine(s,level,crease);refined=true;}}
    const triangles=emit(level,s,look,group);if(look==='rabblings'&&opt.halos!==false)halos(level,s,group);
    group.userData.xint={name,look,lod,radius:m.radius,points:level.points.map(p=>({id:p.id,parent:p.parent,pos:[p.pos[0],p.pos[1],-p.pos[2]],axes:p.axes.map(a=>[a[0],a[1],-a[2]])}))};
    return {group,info:{name,look,lod,lods:m.lods.length,dist:level.dist,radius:m.radius,faces:level.faces.length,triangles,refined,textures:level.textures.slice(),points:level.points.length,glow:level.faces.filter(f=>f.glow).length}};}
  const shapes=new Map();
  function shape(name){const k=String(name).toUpperCase();if(shapes.has(k))return shapes.get(k);const b=lib.get('XMSH',k);const m=b?R.mesh(b):null;shapes.set(k,m);return m;}
  return {names:()=>lib.names('XMSH'),shape,texture,picture,set low(v){o.low=!!v;},
    model(name,opt={}){const m=shape(name);return m?build(m,String(name).toUpperCase(),opt):null;},
    dispose(){for(const t of tex.values())if(t)t.dispose();tex.clear();if(haloTex){haloTex.dispose();haloTex=null;}}};}
const api={create,soup,smooth,refine,cut,weld,up2,soften,bleed};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabXIntModel=api;
})(typeof window!=='undefined'?window:globalThis);
