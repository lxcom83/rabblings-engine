/* Rabblings Engine, shared by the flight games: a big map's ground in pieces, finer near the plane. Our own code.

     RabFlyLand.build(THREE, o) -> {group, heightAt(x, z), size, centre, cell, update(camera, far), setMaterial(m), atlas, material, stats()}
       o.n, o.nd, o.cell      squares across and down, and a square's side in metres
       o.height(x, y)         metres at corner x, y (0..n, 0..nd)
       o.square(x, y)         -> {key, uv: [[u, v] x4]}: the picture of square x, y and where its corners (x,y), (x+1,y),
                              (x+1,y+1), (x,y+1) fall on it (as flight/ground.js)
       o.fine(x, y)           optional -> null, or the finer ground inside square x, y:
                              {h: 25 heights in metres on a 5 by 5 of quarter-square corners, row by row,
                               split: bit q set where quarter q (0 top left, 1 top right, 2 bottom left, 3 bottom right) is cut in four again,
                               pic: [4] a quarter's own {key, uv} or null (then the square's picture carries on)}
       o.square2(X, Y)        optional -> {key, uv} for the 2 by 2 squares at 2X, 2Y as one: the far-off ground is drawn with it
       o.keys, o.picture(key) every picture key, and -> {w, h, rgba} (or null: a plain green)
       o.chunk (16)           squares along a piece's side;  o.near (9000), o.mid (22000): metres within which a piece is
                              drawn fine, and within which square by square; beyond, two by two
       o.material(atlas)      optional: the material to draw with (default a MeshLambertMaterial of the atlas); with pages,
                              called once a page with that page's atlas. o.unlit: a MeshBasicMaterial instead (the colours
                              as the pictures have them, for a game whose ground pictures carry their own light)
       o.slot(key)            optional -> [page, col, row]: several atlas pages, each picture in the slot given. For a map
                              whose pictures are pieces of one continuous picture: with o.pad 0 and neighbours set side by side,
                              a page is that picture in one, and each page is one texture and one material. A piece of ground
                              drawn over two pages is one mesh with a draw for each.
       o.pad                  optional: the border of a slot in pixels (default half the picture's side: a slot twice its side)
       o.alpha                optional: keep the pictures' alpha in the atlas (a mask a game's own material can read)
   Rows run north: row y lies at z = -y * cell. Every picture sits in one atlas, each with a border of its own edge
   colours and its own smaller copies, so pictures never run into each other; a piece is one draw, and pieces out of
   sight or beyond far are not drawn at all. Pieces are made as the plane comes near and dropped when far behind.
   A piece's edge has a short skirt hanging from it, which closes the hairline gaps where a finer piece meets a coarser one.
   heightAt follows the same triangles the fine ground is drawn with, wherever the plane is.
   Call update between frames, never from inside a draw: a piece thrown away mid-draw is missing from that frame. */
(function(root){
'use strict';
const sub=(uv,u0,v0,d)=>{const at=(U,V)=>[uv[0][0]*(1-U)*(1-V)+uv[1][0]*U*(1-V)+uv[2][0]*U*V+uv[3][0]*(1-U)*V,uv[0][1]*(1-U)*(1-V)+uv[1][1]*U*(1-V)+uv[2][1]*U*V+uv[3][1]*(1-U)*V];
  return [at(u0,v0),at(u0+d,v0),at(u0+d,v0+d),at(u0,v0+d)];};
/* the leaves of square x, y: emit(X, Y, S, h00, h10, h11, h01, key, uv) with X, Y and S in quarter squares (S 4, 2 or 1) */
function leaves(o,x,y,emit,coarse){const s=o.square(x,y);if(!s)return;const F=!coarse&&o.fine?o.fine(x,y):null,H=o.height;
  if(!F){emit(x*4,y*4,4,H(x,y),H(x+1,y),H(x+1,y+1),H(x,y+1),s.key,s.uv);return;}
  const h=F.h;for(let q=0;q<4;q++){const qx=(q&1)*2,qy=(q>>1)*2,a=qy*5+qx,own=F.pic&&F.pic[q],key=own?own.key:s.key,uv=own?own.uv:sub(s.uv,qx/4,qy/4,.5);
    if(!(F.split>>q&1)){emit(x*4+qx,y*4+qy,2,h[a],h[a+2],h[a+12],h[a+10],key,uv);continue;}
    for(let k=0;k<4;k++){const kx=k&1,ky=k>>1,b=a+ky*5+kx;emit(x*4+qx+kx,y*4+qy+ky,1,h[b],h[b+1],h[b+6],h[b+5],key,sub(uv,kx/2,ky/2,.5));}}}
/* the height at a place given in squares, by the triangles drawn (the diagonal runs from a leaf's first corner to its third) */
function heightIn(o,fx,fy){const n=o.n,nd=o.nd;if(fx<0||fy<0||fx>n||fy>nd)return 0;const ix=Math.min(n-1,fx|0),iy=Math.min(nd-1,fy|0),F=o.fine?o.fine(ix,iy):null;let u=fx-ix,v=fy-iy,a,b,c,d;
  if(!F){const H=o.height;a=H(ix,iy);b=H(ix+1,iy);c=H(ix+1,iy+1);d=H(ix,iy+1);}
  else{const h=F.h,qx=u<.5?0:1,qy=v<.5?0:1,q=qy*2+qx;u=u*2-qx;v=v*2-qy;let p=qy*10+qx*2,s=2;
    if(F.split>>q&1){const kx=u<.5?0:1,ky=v<.5?0:1;u=u*2-kx;v=v*2-ky;p+=ky*5+kx;s=1;}
    a=h[p];b=h[p+s];c=h[p+s*6];d=h[p+s*5];}
  return u>=v?a+(b-a)*u+(c-b)*v:a+(c-d)*u+(d-a)*v;}

/* every picture in one atlas: a slot is twice the picture's side, the picture in its middle and its edge colours spread
   to the slot's edge; each smaller copy is made slot by slot, so no picture ever takes colour from its neighbour */
function atlas(THREE,o){if(o.slot&&o.keys&&o.keys.length)return pages(THREE,o);const keys=o.keys&&o.keys.length?o.keys.slice():['_'],pics=keys.map(k=>o.picture?o.picture(k):null);
  let T=4;for(const p of pics)if(p)T=Math.max(T,p.w,p.h);T=1<<Math.ceil(Math.log2(T));
  let cols=1;while(cols*cols<keys.length)cols*=2;let rows=cols;while(cols*(rows/2)>=keys.length&&rows>1)rows/=2;
  const cap=o.maxAtlas||2048;while(T>16&&cols*T*2>cap)T/=2;   /* a mod's big pictures are kept to what a phone can hold */
  return page(THREE,o,keys,pics,T,cols,rows,(k,i)=>[i%cols,(i/cols)|0],o.pad==null?T/2:o.pad);}
/* several pages, each picture where o.slot puts it: [page, col, row] */
function pages(THREE,o){const keys=o.keys.slice(),by=new Map();let T=4;
  for(const k of keys){const s=o.slot(k);if(!s)continue;if(!by.has(s[0]))by.set(s[0],[]);by.get(s[0]).push([k,s[1],s[2]]);}
  const list=[...by.keys()].sort((a,b)=>a-b),pics=new Map();for(const k of keys){const p=o.picture?o.picture(k):null;pics.set(k,p);if(p)T=Math.max(T,p.w,p.h);}T=1<<Math.ceil(Math.log2(T));
  const pad=o.pad==null?T/2:o.pad,cap=o.maxAtlas||2048,out=list.map((pg,i)=>{const L=by.get(pg),c=1<<Math.ceil(Math.log2(Math.max(1,...L.map(e=>e[1]+1)))),r=1<<Math.ceil(Math.log2(Math.max(1,...L.map(e=>e[2]+1))));
    if(c*(T+2*pad)>cap||r*(T+2*pad)>cap)throw new Error('An atlas page would be larger than '+cap+' pixels.');
    const at=new Map(L.map(e=>[e[0],[e[1],e[2]]])),A=page(THREE,o,L.map(e=>e[0]),L.map(e=>pics.get(e[0])),T,c,r,k=>at.get(k),pad,true);A.page=i;return A;});
  const first=out[0],slot=new Map();out.forEach((A,i)=>{for(const [k,v] of A.slot)slot.set(k,v.concat(i));});
  const mean=[0,1,2].map(c=>out.reduce((s,A)=>s+A.mean[c],0)/out.length);
  return {texture:first.texture,slot,width:first.width,height:first.height,tile:T,mips:first.mips,mean,pages:out};}
function page(THREE,o,keys,pics,T,cols,rows,place,pad,fill){
  const S=T+2*pad,W=cols*S,Hh=rows*S,px=new Uint8Array(W*Hh*4),slot=new Map(),mean=[0,0,0];let mn=0;
  if(fill)for(let i=0;i<W*Hh;i++){px[i*4]=0x66;px[i*4+1]=0x77;px[i*4+2]=0x44;px[i*4+3]=255;}
  keys.forEach((k,i)=>{const [c,r]=place(k,i),sx=c*S,sy=r*S,p=pics[i];slot.set(k,[(sx+pad)/W,(sy+pad)/Hh,T/W,T/Hh]);
    for(let y=0;y<S;y++)for(let x=0;x<S;x++){const u=Math.max(0,Math.min(T-1,x-pad)),v=Math.max(0,Math.min(T-1,y-pad)),q=((sy+y)*W+sx+x)*4;
      if(p){const j=(Math.min(p.h-1,(v*p.h/T)|0)*p.w+Math.min(p.w-1,(u*p.w/T)|0))*4;px[q]=p.rgba[j];px[q+1]=p.rgba[j+1];px[q+2]=p.rgba[j+2];}else{px[q]=0x66;px[q+1]=0x77;px[q+2]=0x44;}
      px[q+3]=255;if(p&&o.alpha)px[q+3]=p.rgba[(Math.min(p.h-1,(v*p.h/T)|0)*p.w+Math.min(p.w-1,(u*p.w/T)|0))*4+3];if(!(x&7)&&!(y&7)){mean[0]+=px[q];mean[1]+=px[q+1];mean[2]+=px[q+2];mn++;}}});
  const mips=[{data:px,width:W,height:Hh}];let w=W,h=Hh,src=px;
  while(w>1||h>1){const nw=Math.max(1,w>>1),nh=Math.max(1,h>>1),dst=new Uint8Array(nw*nh*4);
    for(let y=0;y<nh;y++)for(let x=0;x<nw;x++){const x0=Math.min(w-1,x*2),x1=Math.min(w-1,x*2+1),y0=Math.min(h-1,y*2),y1=Math.min(h-1,y*2+1);
      for(let c=0;c<4;c++)dst[(y*nw+x)*4+c]=(src[(y0*w+x0)*4+c]+src[(y0*w+x1)*4+c]+src[(y1*w+x0)*4+c]+src[(y1*w+x1)*4+c]+2)>>2;}
    mips.push({data:dst,width:nw,height:nh});src=dst;w=nw;h=nh;}
  let tex=null;if(THREE&&THREE.DataTexture){tex=new THREE.DataTexture(px,W,Hh,THREE.RGBAFormat);tex.mipmaps=mips;tex.generateMipmaps=false;tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.anisotropy=o.anisotropy||4;
    if('encoding' in tex&&THREE.sRGBEncoding)tex.encoding=THREE.sRGBEncoding;tex.needsUpdate=true;}
  return {texture:tex,slot,width:W,height:Hh,tile:T,mips,mean:mean.map(v=>v/(mn||1)/255)};}

function build(THREE,o){const n=o.n,nd=o.nd,cell=o.cell,CH=o.chunk||16,cx=Math.ceil(n/CH),cy=Math.ceil(nd/CH),A=atlas(THREE,o),H=o.height;
  const NEAR=o.near||9000,MID=o.mid||22000,SKIRT=o.skirt==null?cell*.12:o.skirt;
  const group=new THREE.Group(),size=[n*cell,nd*cell],PG=A.pages||[A],mat1=P=>o.material?o.material(P):new (o.unlit?THREE.MeshBasicMaterial:THREE.MeshLambertMaterial)({map:P.texture});
  let materials=PG.map(mat1),material=materials[0];
  /* the ground's height at quarter-square corners, for the slope at a corner: the same from whichever piece asks */
  const hq=(X,Y)=>{X=X<0?0:X>n*4?n*4:X;Y=Y<0?0:Y>nd*4?nd*4:Y;let x=X>>2,y=Y>>2,rx=X&3,ry=Y&3;if(x>=n){x=n-1;rx=4;}if(y>=nd){y=nd-1;ry=4;}
    if(!rx&&!ry)return H(x,y);const F=o.fine?o.fine(x,y):null;if(F)return F.h[ry*5+rx];const u=rx/4,v=ry/4;return H(x,y)*(1-u)*(1-v)+H(x+1,y)*u*(1-v)+H(x+1,y+1)*u*v+H(x,y+1)*(1-u)*v;};
  const q4=cell/4;
  function make(ci,cj,lod){const P=[],N=[],U=[],I=[],IP=PG.length>1?PG.map(()=>[]):null;let nv=0;const x0=ci*CH,y0=cj*CH,x1=Math.min(n,x0+CH),y1=Math.min(nd,y0+CH),st=lod===0?1:4;
    const vert=(X,Y,h,uv,key)=>{const s=A.slot.get(key)||A.slot.values().next().value;P.push(X*q4,h,-Y*q4);
      const dx=(lod===0?hq(X+1,Y)-hq(X-1,Y):H(Math.min(n,(X>>2)+1),Y>>2)-H(Math.max(0,(X>>2)-1),Y>>2))/(2*st*q4),dy=(lod===0?hq(X,Y+1)-hq(X,Y-1):H(X>>2,Math.min(nd,(Y>>2)+1))-H(X>>2,Math.max(0,(Y>>2)-1)))/(2*st*q4),l=Math.hypot(dx,1,dy);
      N.push(-dx/l,1/l,dy/l);U.push(s[0]+uv[0]*s[2],s[1]+uv[1]*s[3]);return nv++;};
    const X0=x0*4,Y0=y0*4,X1=x1*4,Y1=y1*4;
    const emit=(X,Y,S,a,b,c,d,key,uv)=>{const i=vert(X,Y,a,uv[0],key),j=vert(X+S,Y,b,uv[1],key),k=vert(X+S,Y+S,c,uv[2],key),m=vert(X,Y+S,d,uv[3],key);
      const sl=IP?A.slot.get(key):null,J=IP?IP[sl&&sl[4]!=null?sl[4]:0]:I;J.push(i,j,k,i,k,m);
      if(SKIRT>0){/* a skirt under each edge that lies on the piece's own edge */
        const drop=(p,q)=>{const e=nv;for(const v of [p,q]){P.push(P[v*3],P[v*3+1]-SKIRT,P[v*3+2]);N.push(N[v*3],N[v*3+1],N[v*3+2]);U.push(U[v*2],U[v*2+1]);nv++;}J.push(p,e,q,q,e,e+1,p,q,e,q,e+1,e);};
        if(Y===Y0)drop(i,j);if(X+S===X1)drop(j,k);if(Y+S===Y1)drop(k,m);if(X===X0)drop(m,i);}};
    if(lod===2&&o.square2){for(let y=y0;y<y1;y+=2)for(let x=x0;x<x1;x+=2){const s=o.square2(x>>1,y>>1);if(!s)continue;const xe=Math.min(n,x+2),ye=Math.min(nd,y+2);emit(x*4,y*4,8,H(x,y),H(xe,y),H(xe,ye),H(x,ye),s.key,s.uv);}}
    else for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)leaves(o,x,y,emit,lod!==0);
    let mat=material,used=null;
    if(IP){/* the triangles page by page: one draw for each page this piece uses */used=[];for(let g=0;g<IP.length;g++)if(IP[g].length){used.push([g,I.length,IP[g].length]);for(const v of IP[g])I.push(v);}
      if(used.length===1){mat=materials[used[0][0]];used=null;}}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(P,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));
    geo.setIndex(nv>65535?new THREE.Uint32BufferAttribute(I,1):new THREE.Uint16BufferAttribute(I,1));geo.computeBoundingSphere();
    if(used){used.forEach(([g,st,ct],k)=>geo.addGroup(st,ct,k));mat=used.map(([g])=>materials[g]);}
    const mesh=new THREE.Mesh(geo,mat);mesh.userData.lod=lod;mesh.userData.tris=I.length/3;if(IP)mesh.userData.pages=used?used.map(u=>u[0]):[materials.indexOf(mat)];return mesh;}
  /* which pieces have finer ground at all: the others are never drawn fine */
  const chunks=[];for(let j=0;j<cy;j++)for(let i=0;i<cx;i++)chunks.push({i,j,x:(i+.5)*CH*cell,z:-(j+.5)*CH*cell,mesh:null,lod:-1,fine:undefined});
  const hasFine=c=>{if(c.fine===undefined){c.fine=false;if(o.fine)for(let y=c.j*CH;y<Math.min(nd,c.j*CH+CH)&&!c.fine;y++)for(let x=c.i*CH;x<Math.min(n,c.i*CH+CH);x++)if(o.fine(x,y)){c.fine=true;break;}}return c.fine;};
  const R=CH*cell*.71;let live=0,lastFar=0;
  function drop(c){if(c.mesh){group.remove(c.mesh);c.mesh.geometry.dispose();c.mesh=null;c.lod=-1;live--;}}
  /* once a frame: pieces within far are made (the nearest first, a few a frame) at the detail their distance asks */
  function update(camera,far,budget){const p=camera.position,px=p.x,pz=p.z;far=far||camera.far||60000;lastFar=far;let left=budget==null?4:budget;const want=[];
    for(const c of chunks){const d=Math.hypot(c.x-px,c.z-pz);
      if(d>far+R*2+ (c.mesh?4000:0)){if(c.mesh)drop(c);continue;}if(d>far+R)continue;
      let lod=d<NEAR?0:d<MID?1:2;
      if(c.lod>=0){/* a piece keeps its detail until the plane is well past the line, so it does not flicker between two */
        if(c.lod===0&&d<NEAR*1.15)lod=0;else if(c.lod===1&&lod===2&&d<MID*1.1)lod=1;else if(c.lod===2&&lod===1&&d>MID*.92)lod=2;else if(c.lod===1&&lod===0&&d>NEAR*.9)lod=1;}
      if(lod===0&&!hasFine(c))lod=1;if(lod===2&&!o.square2)lod=1;
      if(lod!==c.lod)want.push([d,c,lod]);}
    if(want.length){want.sort((a,b)=>a[0]-b[0]);for(const [d,c,lod] of want){if(left<=0&&c.mesh)continue;   /* ground not yet there is made at once; a change of detail can wait its turn */
        const had=!!c.mesh;drop(c);c.mesh=make(c.i,c.j,lod);c.lod=lod;group.add(c.mesh);live++;left-=lod===0?4:had?1:.25;}}
    return want.length;}
  /* setMaterial(m): one material for a single page; with pages an array of one a page, or a function (page atlas, i) -> material */
  function setMaterial(m){if(typeof m==='function')m=PG.map((P,i)=>m(P,i));const list=Array.isArray(m)?m:[m];materials=PG.map((P,i)=>list[i]||list[0]);material=materials[0];
    for(const c of chunks)if(c.mesh){const pg=c.mesh.userData.pages;c.mesh.material=!pg?material:pg.length===1?materials[pg[0]]:pg.map(g=>materials[g]);}}
  const heightAt=(x,z)=>heightIn(o,x/cell,-z/cell);
  const stats=()=>{let tris=0,fine=0,mid=0,farN=0;for(const c of chunks)if(c.mesh){tris+=c.mesh.userData.tris;if(c.lod===0)fine++;else if(c.lod===1)mid++;else farN++;}return {pieces:live,fine,mid,far:farN,tris,of:chunks.length};};
  const draws=()=>{let d=0;for(const c of chunks)if(c.mesh)d+=Array.isArray(c.mesh.material)?c.mesh.material.length:1;return d;};
  return {group,heightAt,size,centre:[size[0]/2,-size[1]/2],cell,update,setMaterial,atlas:A,pages:PG,get material(){return material;},get materials(){return materials.slice();},stats:()=>Object.assign(stats(),{draws:draws(),pages:PG.length}),make,chunks};}
const api={build,leaves,heightIn,atlas,sub};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyLand=api;
})(typeof window!=='undefined'?window:globalThis);
