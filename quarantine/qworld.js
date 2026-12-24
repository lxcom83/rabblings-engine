/* Rabblings engine: a Quarantine district in 3D. Our own code, from our notes in FORMATS.md.
   The map is a grid of squares (512 game units each); each square names one of 128 blocks and a quarter-turn.
   A block holds floors (each with its own texture from the district's floor picture, at a height), walls (hanging
   down from a height by their own height, one wall picture per piece or per segment) and objects (sprites).
   World units: 64 game units each, so a square is 8. Game y grows to the south; three's z does too. */
(function(root){
'use strict';
const U=64;
function texFrom(THREE,w,h,px,pal,clear){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),d=g.createImageData(w,h);
  for(let i=0;i<w*h;i++){const v=px[i],o=i*4;d.data[o]=pal[v*3];d.data[o+1]=pal[v*3+1];d.data[o+2]=pal[v*3+2];d.data[o+3]=clear&&!v?0:255;}
  g.putImageData(d,0,0);const t=new THREE.CanvasTexture(root.QWORLD&&root.QWORLD.picture?root.QWORLD.picture(c):c);   /* picture: the page's upscale setting */t.magFilter=t.minFilter=root.QWORLD&&root.QWORLD.smooth?THREE.LinearFilter:THREE.NearestFilter;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.generateMipmaps=false;return t;}
const turn=(x,y,r)=>{for(let i=0;i<r;i++)[x,y]=[512-y,x];return [x,y];};
function inQuad(P,x,z){let ins=false;for(let i=0,j=3;i<4;j=i++){const a=P[i],b=P[j];if(((a[2]>z)!==(b[2]>z))&&(x<(b[0]-a[0])*(z-a[2])/(b[2]-a[2])+a[0]))ins=!ins;}return ins;}

/* build(THREE, src, no): src(name) gives a CD file's bytes. Returns the district. */
async function build(THREE,src,no){const QR=root.QR,C=QR.CITIES[no];
  const fl=QR.readImg(await src(C.floor+'.IMG')),pal=fl.pal;
  const M=QR.readMap(await src(C.map+'.MAP')),B=QR.readBlk(await src(C.map+'.BLK'));
  const sheets=[null];for(let n=1;n<=15;n++){const f=C.walls(n);const b=f&&await src(f+'.SPR');sheets.push(b?QR.readSpr(b,f):null);}
  const tflags=[];{const b=await src('TEXTURE'+C.no+'.DAT');if(b){const L=new TextDecoder().decode(b).split(/\r?\n/);for(let i=0;i<15;i++)tflags.push((L[i]||'').trim());}}
  const objSheets=[];for(const o of C.objects){const b=await src(o+'.SPR');objSheets.push(b?QR.readSpr(b,o):[]);}
  const cache=new Map();
  const floorTex=k=>{const key='f'+k;if(!cache.has(key)){const x=(k%5)*64,y=Math.floor(k/5)*64,px=new Uint8Array(4096);for(let j=0;j<64;j++)for(let i=0;i<64;i++)px[j*64+i]=fl.px[(y+j)*320+x+i];cache.set(key,texFrom(THREE,64,64,px,pal,false));}return cache.get(key);};
  const wallTex=(s,p)=>{if(!s)return floorTex(p);const key='w'+s+'.'+p;if(!cache.has(key)){const pic=sheets[s]&&sheets[s][p];const flag=+((tflags[s-1]||'')[p]||0);cache.set(key,pic?texFrom(THREE,pic.w,pic.h,pic.px,pal,flag&1):null);}return cache.get(key);};
  const groups=new Map();const add=(t,pos,uv)=>{if(!t)return;if(!groups.has(t))groups.set(t,{p:[],u:[]});const g=groups.get(t);for(const v of pos)g.p.push(v);for(const v of uv)g.u.push(v);};
  const spr=[],FG=new Map(),WG=new Map(),cell=(x,z)=>Math.floor(x)+','+Math.floor(z);
  const putG=(G,x,z,o)=>{const k=cell(x,z);let a=G.get(k);if(!a)G.set(k,a=[]);a.push(o);};
  for(let ty=0;ty<M.h;ty++)for(let tx=0;tx<M.w;tx++){const v=M.t[ty*M.w+tx],bk=B[v&127];if(!bk)continue;const r=(v>>8)&3,ST=QR.styles(bk);
    const W=(x,y,z)=>{const [a,b]=turn(x,y,r);return [(tx*512+a)/U,(20-z)/U,(ty*512+b)/U];};
    bk.P.forEach(p=>{const t=floorTex(p.tex%15),P=p.v.map(([x,y])=>W(x,y,p.z));
      const uv=p.v.map(([x,y])=>{let u=x/64,w=y/64;for(let k=0;k<p.turn;k++)[u,w]=[-w,u];return [u,w];});
      const xs=P.map(q=>q[0]),zs=P.map(q=>q[2]),f={P,y:P[0][1]};
      for(let gx=Math.floor(Math.min(...xs));gx<=Math.floor(Math.max(...xs)-1e-6);gx++)for(let gz=Math.floor(Math.min(...zs));gz<=Math.floor(Math.max(...zs)-1e-6);gz++)putG(FG,gx,gz,f);
      add(t,[...P[0],...P[1],...P[2],...P[0],...P[2],...P[3]],[...uv[0],...uv[1],...uv[2],...uv[0],...uv[2],...uv[3]]);});
    bk.W.forEach((w,i)=>{const n=Math.abs(w.n);for(let j=0;j<n;j++){const s=bk.S[ST.wall[i]+(w.kind<0?j:0)];if(!s)continue;const t=wallTex(s[0],s[1]);
      const x0=w.x+w.dx*j,y0=w.y+w.dy*j,x1=x0+w.dx,y1=y0+w.dy,zb=w.z+w.h,zt=w.z;const a=W(x0,y0,zb),b=W(x1,y1,zb),c=W(x1,y1,zt),d=W(x0,y0,zt),vv=w.h/64;
      add(t,[...a,...b,...c,...a,...c,...d],[0,0,1,0,1,vv,0,0,1,vv,0,vv]);
      const sg={x0:a[0],z0:a[2],x1:b[0],z1:b[2],lo:a[1],hi:d[1]};
      for(let gx=Math.floor(Math.min(a[0],b[0]))-1;gx<=Math.floor(Math.max(a[0],b[0]))+1;gx++)for(let gz=Math.floor(Math.min(a[2],b[2]))-1;gz<=Math.floor(Math.max(a[2],b[2]))+1;gz++)putG(WG,gx,gz,sg);}});
    for(const o of bk.O){const sh=objSheets[o.sheet]||objSheets[0];const pic=sh&&sh[o.pic];if(pic)spr.push({pic,pos:W(o.x,o.y,o.z)});}}
  const group=new THREE.Group();
  for(const [t,g] of groups){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(g.p,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(g.u,2));
    group.add(new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:t,side:THREE.DoubleSide,alphaTest:.5})));}
  const sc=new Map();for(const s of spr){let t=sc.get(s.pic);if(!t){t=texFrom(THREE,s.pic.w,s.pic.h,s.pic.px,pal,true);sc.set(s.pic,t);}
    const m=new THREE.Sprite(new THREE.SpriteMaterial({map:t,alphaTest:.5}));const h=s.pic.h/U,w=s.pic.w/U;m.scale.set(w,h,1);m.position.set(s.pos[0],s.pos[1]+h/2,s.pos[2]);group.add(m);}
  /* the depth shade (DATA?.DAT): far things fade to this colour */
  let shade=[0,0,0];{const b=await src('DATA'+C.no+'.DAT');if(b){const m=new TextDecoder().decode(b).match(/:([\d.]+):([\d.]+):([\d.]+)/);if(m)shade=[+m[1],+m[2],+m[3]];}}
  const sky=QR.readImg(await src(C.sky+'.IMG'));
  function groundAt(x,z,top){const a=FG.get(cell(x,z));if(!a)return null;let best=null;for(const f of a)if(f.y<=top&&(best==null||f.y>best)&&inQuad(f.P,x,z))best=f.y;return best;}
  /* push a round thing of radius R at foot height y out of the walls; returns true if it hit one */
  function pushOut(o,R,foot,head){const a=WG.get(cell(o.x,o.z));if(!a)return false;let hit=false;
    for(const w of a){if(head<w.lo-.01||foot>w.hi)continue;const ex=w.x1-w.x0,ez=w.z1-w.z0,L=ex*ex+ez*ez;if(!L)continue;let t=((o.x-w.x0)*ex+(o.z-w.z0)*ez)/L;t=Math.max(0,Math.min(1,t));
      const cx=w.x0+ex*t,cz=w.z0+ez*t,dx=o.x-cx,dz=o.z-cz,d=Math.hypot(dx,dz);if(d<R&&d>1e-6){o.x=cx+dx/d*R;o.z=cz+dz/d*R;hit=true;}}
    return hit;}
  return {C,M,B,pal,group,sky,shade,groundAt,pushOut,U,floorTex,wallTex,sheets,objSheets};}
const api={build,U,texFrom,turn};
if(typeof module!=='undefined')module.exports=api;else root.QWORLD=api;
})(typeof window!=='undefined'?window:globalThis);
