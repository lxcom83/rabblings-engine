/* World of Xeen in three dimensions, the place: the game's pictures as textures, a map's walls, ground, sky, trees, things and monsters built from them, and
   the light. ctx: what it needs of the page, always asked for afresh (the area and side in play, the settings, the player's files). Our own code.
     const b=XeenBuild3D.create(ctx)    b.buildWorld() sets ctx.world */
(function(root){
'use strict';
function create(ctx){const S=ctx.S;
let WALL_H=2.0;            // set from the wall pictures' shape
let EYE=0.9;              // eye height; 0.9 and a 74 degree view for the bronze screens
const texCache=new Map();
function upscale2x(src){ // our own Scale2x-style pass: keeps hard pixel edges but rounds off stair-steps
 const w=src.width,h=src.height,si=src.getContext('2d').getImageData(0,0,w,h).data,out=document.createElement('canvas');
 out.width=w*2;out.height=h*2;const oc=out.getContext('2d'),od=oc.createImageData(w*2,h*2),d=od.data;
 const px=(x,y)=>{x=Math.max(0,Math.min(w-1,x));y=Math.max(0,Math.min(h-1,y));return (y*w+x)*4;};
 const same=(a,b)=>si[a]===si[b]&&si[a+1]===si[b+1]&&si[a+2]===si[b+2]&&si[a+3]===si[b+3];
 const put=(x,y,s)=>{const o=(y*w*2+x)*4;d[o]=si[s];d[o+1]=si[s+1];d[o+2]=si[s+2];d[o+3]=si[s+3];};
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const P=px(x,y),A=px(x,y-1),B=px(x+1,y),C=px(x-1,y),D=px(x,y+1);
  let e0=P,e1=P,e2=P,e3=P;
  if(!same(A,D)&&!same(C,B)){if(same(C,A))e0=C;if(same(A,B))e1=B;if(same(C,D))e2=C;if(same(D,B))e3=B;}
  put(x*2,y*2,e0);put(x*2+1,y*2,e1);put(x*2,y*2+1,e2);put(x*2+1,y*2+1,e3);}
 oc.putImageData(od,0,0);return out;}
function frameCanvas(file,i,crop,look){
 const b=ctx.getArt(file);if(!b)return null;let fr;try{fr=XEEN.readSprite(b).frame(i);}catch(e){return null;}if(!fr)return null;if(look)fr=root.XeenClassicView.painted(fr,look);
 const c=document.createElement('canvas');c.width=fr.w;c.height=fr.h;const g=c.getContext('2d');
 g.putImageData(new ImageData(XEEN.frameRGBA(fr,ctx.pal),fr.w,fr.h),0,0);
 let bx=XEEN.bounds(fr);if(!bx)return null;
 if(crop==='solid')bx=solidRect(fr)||bx;
 else if(crop)bx={x:bx.x+Math.round(bx.w*crop[0]),y:bx.y+Math.round(bx.h*crop[1]),w:Math.max(2,Math.round(bx.w*crop[2])),h:Math.max(2,Math.round(bx.h*crop[3]))};
 const o=document.createElement('canvas');o.width=bx.w;o.height=bx.h;o.getContext('2d').drawImage(c,bx.x,bx.y,bx.w,bx.h,0,0,bx.w,bx.h);return o;}
// the biggest fully drawn rectangle in the lower half of a ground picture (they are drawn in perspective)
function solidRect(fr){let best=null;const W=fr.w,H=fr.h;
 for(let y1=H-1;y1>=H*0.4;y1-=2){let x0=0,x1=W-1;
  for(let y0=y1;y0>=0;y0--){let l=x0,r=x1;while(l<=r&&!fr.alpha[y0*W+l])l++;while(r>=l&&!fr.alpha[y0*W+r])r--;
   for(let x=l;x<=r;x++)if(!fr.alpha[y0*W+x]){r=-1;break;}
   if(r<l)break;x0=l;x1=r;const a=(x1-x0+1)*(y1-y0+1);if(a>(best?best.w*best.h:0)&&(x1-x0)>=8&&(y1-y0)>=6)best={x:x0,y:y0,w:x1-x0+1,h:y1-y0+1};}}
 return best;}
function bigFrame(file){const b=ctx.getArt(file);if(!b)return 0;let sp;try{sp=XEEN.readSprite(b);}catch(e){return 0;}let bi=0,bn=-1;
 for(let i=0;i<sp.count;i++){const f=sp.frame(i);if(!f)continue;let n=0;for(const a of f.alpha)if(a)n++;if(n>bn){bn=n;bi=i;}}return bi;}
const bigCache=new Map();
function big(file){const k=ctx.side.key+file;if(!bigCache.has(k))bigCache.set(k,bigFrame(file));return bigCache.get(k);}
function worn(c,name){const R=root.RabWeather,m=R&&R.guess(c),w=m&&R.wear(ctx.wear,m,.5);if(!w)return c;let seed=7;for(const ch of name)seed=(seed*31+ch.charCodeAt(0))>>>0;return R.apply(c,m,{...w,seed:seed||1});}
function tex(file,i,opt={}){
 const key=[ctx.side.key,file,i,JSON.stringify(opt),ctx.artMode,ctx.wear?JSON.stringify(ctx.wear):''].join('|');if(texCache.has(key))return texCache.get(key);
 let c=frameCanvas(file,i,opt.crop,opt.look);let t=null;
 if(c){
  if(opt.tile){ // ground pictures are drawn in perspective (squashed front to back): stretch them back only about 2.5x and repeat the rows, instead of smearing a thin strip over the whole square
   const p=document.createElement('canvas');p.width=p.height=128;const g=p.getContext('2d');g.imageSmoothingEnabled=false;
   const sy=Math.max(1,Math.round(c.height*128/c.width*2.5));for(let y=0;y<128;y+=sy)g.drawImage(c,0,y,128,sy);c=p;}
  /* the player's overlays (render/weather.js) on walls, ground, floors and ceilings; never on the open sky, people or things */
  if(ctx.wear&&(/\.(fwl|swl|gnd|srf)$/i.test(file)||opt.tile))c=worn(c,file+i);
  if(ctx.artMode==='up2'||ctx.artMode==='up4'){c=upscale2x(c);if(ctx.artMode==='up4')c=upscale2x(c);}
  t=new THREE.CanvasTexture(c);t.userData={w:c.width,h:c.height};
  const sharp=ctx.artMode==='orig';t.magFilter=sharp?THREE.NearestFilter:THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;
  t.anisotropy=ctx.renderer.capabilities.getMaxAnisotropy();
  if(opt.tile){t.wrapS=t.wrapT=THREE.RepeatWrapping;}
  t.encoding=THREE.sRGBEncoding;}
 texCache.set(key,t);return t;}
const matCache=new Map();
function mat(key,make){if(!matCache.has(key))matCache.set(key,make());return matCache.get(key);}
function texMat(file,i,opt={},fallback=0x777777){const t=tex(file,i,opt);
 return mat([file,i,JSON.stringify(opt),ctx.artMode,ctx.wear?JSON.stringify(ctx.wear):''].join('|'),()=>new THREE.MeshBasicMaterial(t?{map:t,alphaTest:opt.cut?0.5:0,side:opt.both?THREE.DoubleSide:THREE.FrontSide}:{color:fallback}));}

// ---------- geometry helpers: quads grouped by material ----------
function Batch(){const groups=new Map();return {
 quad(m,a,b,c,d,uv=[0,0,1,0,1,1,0,1]){let g=groups.get(m);if(!g){g={p:[],u:[]};groups.set(m,g);}
  for(const [v,k] of [[a,0],[b,1],[c,2],[a,0],[c,2],[d,3]]){g.p.push(v[0],v[1],v[2]);g.u.push(uv[k*2],uv[k*2+1]);}},
 build(parent){for(const [m,g] of groups){const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(g.p,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(g.u,2));
  geo.computeBoundingSphere();parent.add(new THREE.Mesh(geo,m));}}};}

// ---------- wall looks: wall number -> picture, and which can be walked through (doors.js) ----------
const WALL_LOOK=XeenDoors.LOOK;
function passable(t){return !t||(WALL_LOOK[t]&&WALL_LOOK[t][2]);}
function rnd(seed){let s=seed>>>0||1;return ()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}

const flipTex=new Set();   /* mirrored copies of side views, freed on every rebuild */
function buildWorld(){
 if(ctx.world&&ctx.world.sky&&ctx.world.sky.bg.isTexture)ctx.world.sky.bg.dispose();if(ctx.scene.background&&ctx.scene.background.isTexture)ctx.scene.background.dispose();   /* the old sky */
 if(ctx.world){ctx.scene.remove(ctx.world.root);ctx.world.root.traverse(o=>{if(o.geometry)o.geometry.dispose();});}
 for(const t of flipTex)t.dispose();flipTex.clear();
 bigCache.clear();for(const m of matCache.values()){m.dispose();}matCache.clear();for(const t of texCache.values())if(t)t.dispose();texCache.clear();
 const root=new THREE.Group(),grid=new Array((ctx.area.w>>4)*(ctx.area.h>>4)).fill(null);
 for(const a of ctx.area.mazes)grid[a.gy*(ctx.area.w>>4)+a.gx]=a.maze;
 ctx.world={root,grid,of:ctx.play(),heights:null,blocked:new Uint8Array(ctx.area.w*ctx.area.h)};
 const plain=tex('f'+ctx.area.style+'1.fwl',0);if(plain&&plain.userData.w)WALL_H=S*plain.image.height/plain.image.width;ctx.world.classic=ctx.classicView();
 if(ctx.area.outdoors)buildOutdoors(root);else buildIndoors(root);
 addThings(root);
 ctx.scene.add(root);ctx.drawMiniBase();ctx.placePlayer();
 ctx.$('status').textContent=(ctx.loaded?ctx.loaded+' ':'')+'Showing '+ctx.side.label+', '+(ctx.area.outdoors?'outdoors':'map '+ctx.area.id)+'.';
 try{ctx.combat.reset();}catch(e){}}   /* a new map: no fight, turn-based or shot carries over */

function buildIndoors(root){
 const B=Batch(),W=ctx.area.w,H=ctx.area.h;
 // the game draws every square in view with the tables of the map you are in (checked in Vertigo), so use the area's main map
 const MAIN=ctx.side.mazes.get(ctx.area.id)||ctx.area.mazes[0].maze;
 /* a square's flag 8 says it has a roof. As in the original, the party sees a ceiling everywhere while it stands under a roof and open sky while it
    does not (roofOrSky) */
 const C=Batch();let anyOpen=false;for(let y=0;y<H&&!anyOpen;y++)for(let x=0;x<W;x++){const c=ctx.cellAt(x,y);if(c&&!(c.sq.flags&8)){anyOpen=true;break;}}
 if(anyOpen){addSky(root,ctx.world.skyFile=skyFile());ctx.world.sky={bg:ctx.scene.background,fog:ctx.scene.fog};}
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const c=ctx.cellAt(x,y);if(!c)continue;const q=c.sq,st=MAIN.style;
  const solid=q.north&&q.east&&q.south&&q.west&&!passable(q.north)&&!passable(q.east)&&!passable(q.south)&&!passable(q.west);
  if(solid){ctx.world.blocked[y*W+x]=1;continue;}
  const x0=x*S,x1=x0+S,z0=-y*S,z1=z0-S; // z1 is the north edge
  // floor: the map's own ground, or a special surface (water, lava, ...)
  // floor: the square's surface if the map gives it one (red tiles in buildings, cobbled road), otherwise the style's ground
  // picture; a surface value of 0 means "the usual ground" (checked against the real game)
  const sv=MAIN.surfaceTypes[q.flags&7],sn=sv?XEEN.SURFACES[sv]:null;
  const fm=sn&&ctx.getArt(sn+'.srf')?texMat(sn+'.srf',big(sn+'.srf'),{crop:[0.25,0.15,0.5,0.65],tile:1},0x554433):texMat(st+'.gnd',0,{crop:[0.3,0.62,0.4,0.36],tile:1},0x554433);
  B.quad(fm,[x0,0,z0],[x1,0,z0],[x1,0,z1],[x0,0,z1],[0,0,2,0,2,2,0,2]);   // the ground picture covers half a square, as in the game
  C.quad(texMat(st+'.sky',0,{crop:[0.3,0.2,0.4,0.6],tile:1},0x222233),[x0,WALL_H,z1],[x1,WALL_H,z1],[x1,WALL_H,z0],[x0,WALL_H,z0]);
  const e=0.002;
  // an edge is a wall if either square says so: some maps only mark it on the solid square next door (seen on Darkside)
  const nb=(dx,dy,k)=>{const o=ctx.cellAt(x+dx,y+dy);return o?o.sq[k]:0;};
  for(const [t,a,b] of [[q.north||nb(0,1,'south'),[x0,z1+e],[x1,z1+e]],[q.east||nb(1,0,'west'),[x1-e,z1],[x1-e,z0]],[q.south||nb(0,-1,'north'),[x1,z0-e],[x0,z0-e]],[q.west||nb(-1,0,'east'),[x0+e,z0],[x0+e,z1]]]){
   if(!t)continue;const look=WALL_LOOK[t]||[1,0,0];
   // the face is seen from inside this square; draw left-to-right as seen from the square
   const m=texMat('f'+st+look[0]+'.fwl',look[1],look[0]===2?{cut:1}:{},0x886655);   /* openings are see-through */
   B.quad(m,[a[0],0,a[1]],[b[0],0,b[1]],[b[0],WALL_H,b[1]],[a[0],WALL_H,a[1]]);}}
 B.build(root);ctx.world.ceiling=new THREE.Group();C.build(ctx.world.ceiling);root.add(ctx.world.ceiling);}
const BLACK=new THREE.Color(0x000000);
function roofOrSky(){if(!ctx.world||!ctx.area||ctx.area.outdoors||!ctx.world.ceiling)return;const c=ctx.cellAt(Math.floor(ctx.player.x/S),Math.floor(-ctx.player.z/S)),roof=!ctx.world.sky||!ctx.world.root.visible||!!(c&&c.sq.flags&8);if(ctx.world.roof===roof)return;ctx.world.roof=roof;ctx.world.ceiling.visible=roof;
 if(roof){ctx.scene.background=BLACK;ctx.scene.fog=new THREE.Fog(0x000000,S*4,S*14);if(ctx.play().light)lightUp();}else{ctx.scene.background=ctx.world.sky.bg;ctx.scene.fog=ctx.world.sky.fog;}}

const MOUNTAIN=/mnt|mount/;
/* what stands on an outdoor square: mountain, trees ... (the fifth kind, snotree.wal, is snowy trees in Clouds that stop no one, but a green hill on Darkside and in Swords of Xeen, where it takes Mountaineers) */
const HILL='snotree-mount';
function sceneryOf(c){const n=XEEN.OUTDOOR_WALLS[c.maze.wallTypes[c.sq.env]]||null;return n==='snotree'&&ctx.side.key!=='clouds'?HILL:n;}
const sceneryFile=n=>(n===HILL?'snotree':n)+'.wal';
/* night falls at nine in the evening and lifts at five in the morning, except where it is always day (the game's: 1813:1fcb) */
function skyFile(){const m=ctx.side&&ctx.side.play&&ctx.side.play.minutes,min=m==null?480:m,mz=ctx.hereMaze(),id=mz?mz.id:ctx.area.id;return (min<300||min>=1260)&&!(id>=89&&id<=112)&&id!==128&&id!==129&&ctx.getArt('night.sky')?'night.sky':'sky.sky';}
function turnSky(){if(!ctx.world||!ctx.area||(!ctx.area.outdoors&&!ctx.world.sky))return;const f=skyFile();if(ctx.world.skyFile===f)return;ctx.world.skyFile=f;const old=ctx.area.outdoors?ctx.scene.background:ctx.world.sky.bg;addSky(null,f);
 if(!ctx.area.outdoors){ctx.world.sky={bg:ctx.scene.background,fog:ctx.scene.fog};ctx.world.roof=undefined;}if(old&&old.isTexture)old.dispose();}
function addSky(root,file){ // the game draws its sky as a fixed picture above the horizon, so we do too
 ctx.scene.fog=new THREE.Fog(0x8fb8e8,S*18,S*60);ctx.scene.background=new THREE.Color(0x8fb8e8);
 const c=frameCanvas(file,big(file));if(!c)return;
 const bg=document.createElement('canvas');bg.width=c.width;bg.height=Math.round(c.height/.5);const g=bg.getContext('2d');
 g.drawImage(c,0,0);const row=g.getImageData(0,c.height-1,c.width,1).data;let r=0,gg=0,b=0,n=0;
 for(let k=0;k<row.length;k+=4)if(row[k+3]){r+=row[k];gg+=row[k+1];b+=row[k+2];n++;}
 const hz=n?`rgb(${r/n|0},${gg/n|0},${b/n|0})`:'#8fb8e8';g.fillStyle=hz;g.fillRect(0,c.height,c.width,bg.height-c.height);
 const t=new THREE.CanvasTexture(bg);t.encoding=THREE.sRGBEncoding;t.magFilter=ctx.artMode==='orig'?THREE.NearestFilter:THREE.LinearFilter;
 ctx.scene.background=t;ctx.scene.fog.color=new THREE.Color(hz).convertSRGBToLinear();}
function buildOutdoors(root){
 const B=Batch(),W=ctx.area.w,H=ctx.area.h,r=rnd(ctx.area.id*977+(ctx.side.key==='dark'?5:1));
 // sky: the game's own sky picture wrapped round the world
 addSky(root,ctx.world.skyFile=skyFile());
 // what each square holds
 const envName=n=>n&&!ctx.getArt(sceneryFile(n))?({dmount:'mount'}[n]||null):n;   // dark mountains (slot 12) exist only on Darkside; elsewhere plain mountains stand in
 const env=(x,y)=>{const c=ctx.cellAt(x,y);return c?envName(sceneryOf(c)):null;};
 const surf=(x,y)=>{const c=ctx.cellAt(x,y);if(!c)return 'space';return XEEN.SURFACES[c.maze.surfaceTypes[c.sq.surface]]||'dirt';};
 // heights on a half-square grid: walkable ground stays flat (as in the game); each mountain square rises to its own peak,
 // and ridges join where mountains touch; open water sits a little lower
 const GW=W*2+1,GH=H*2+1,hgt=new Float32Array(GW*GH),isM=(x,y)=>{const e=env(x,y);return !!(e&&MOUNTAIN.test(e));},isW=(x,y)=>/water/.test(surf(x,y));
 const peak=new Float32Array(W*H);for(let k=0;k<W*H;k++)peak[k]=S*(0.75+r()*0.4);
 for(let j=0;j<GH;j++)for(let i=0;i<GW;i++){
  const cs=[];for(const cx of (i&1?[(i-1)/2]:[i/2-1,i/2]))for(const cy of (j&1?[(j-1)/2]:[j/2-1,j/2]))if(cx>=0&&cy>=0&&cx<W&&cy<H)cs.push([cx,cy]);
  let h=0;if(cs.length&&cs.every(([a,b])=>isM(a,b))){h=cs.reduce((t,[a,b])=>t+peak[b*W+a],0)/cs.length*(cs.length===1?1:0.72)+(r()-0.5)*0.4;}
  else if(cs.length&&cs.every(([a,b])=>isW(a,b)))h=-0.35;
  hgt[j*GW+i]=h;}
 ctx.world.heights=hgt;ctx.world.hgw=GW;
 const groundTex=s=>texMat(s+'.srf',big(s+'.srf'),{crop:'solid',tile:1},0x557733);
 const mountTex={},Hh=S/2,hv=(i,j)=>hgt[j*GW+i];
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const s=surf(x,y),e=env(x,y),mt=!!(e&&MOUNTAIN.test(e));
  let m=groundTex(s);
  if(mt){m=mountTex[e]||(mountTex[e]=texMat(sceneryFile(e),big(sceneryFile(e)),{crop:[0.3,0.4,0.4,0.4],tile:1},0x775544));ctx.world.blocked[y*W+x]=1;}
  for(const [di,dj] of [[0,0],[1,0],[0,1],[1,1]]){const i=x*2+di,j=y*2+dj,X0=i*Hh,X1=X0+Hh,Z0=-j*Hh,Z1=Z0-Hh,uv=mt?[di/2,dj/2,di/2+.5,dj/2,di/2+.5,dj/2+.5,di/2,dj/2+.5]:[0,0,1,0,1,1,0,1];
   B.quad(m,[X0,hv(i,j),Z0],[X1,hv(i+1,j),Z0],[X1,hv(i+1,j+1),Z1],[X0,hv(i,j+1),Z1],uv);}
  // forests and tall grass: the game's clump picture on three cards through the square, so it looks full from every side
  if(e&&!mt){const fi=big(e+'.wal'),t=tex(e+'.wal',fi);if(t){const cm=texMat(e+'.wal',fi,{cut:1,both:1});   // the big front view of the clump
   const aspect=t.image.height/t.image.width,hh=WALL_H*(e==='grass'?0.55:1.05)*(0.92+r()*0.16),w=Math.min(S*1.1,hh/aspect),cx=(x+0.5)*S,cz=-(y+0.5)*S,gy=groundY(cx,cz)-0.05,a0=r()*Math.PI;
   for(let k=0;k<3;k++){const a=a0+k*Math.PI/3,dx=Math.cos(a)*w/2,dz=Math.sin(a)*w/2;
    B.quad(cm,[cx-dx,gy,cz-dz],[cx+dx,gy,cz+dz],[cx+dx,gy+hh,cz+dz],[cx-dx,gy+hh,cz-dz]);}}}}
 B.build(root);}

// objects and monsters from each map's .mob list, as picture cards that face you
/* object pictures 100 and up (outdoor landmarks: towns, towers, pyramids, statues) are kept
   under a second name pattern; 'NNN.0bj' gives the same archive lookup number */
function objFile(id){return String(id).padStart(3,'0')+(id>=100?'.0bj':'.obj');}
function frameTotal(file){const b=ctx.getArt(file);if(!b)return 1;try{return XEEN.readSprite(b).count||1;}catch(e){return 1;}}
/* objects with several frames show a different side depending on where you look at them from:
   frame = (your facing - the object's facing) & 3; 3-frame objects reuse the side view, mirrored */
function updateFacing(){if(!ctx.world||!ctx.world.facing)return;const scale=S/168,div=ctx.artMode==='up2'?2:ctx.artMode==='up4'?4:1;
 for(const sp of ctx.world.facing){const f=sp.userData.face,dx=sp.position.x-ctx.player.x,dz=sp.position.z-ctx.player.z;
  const look=Math.abs(dx)>Math.abs(dz)?(dx>0?1:3):(dz<0?0:2),rel=(look-f.dir)&3;
  let i=rel,flip=false;if(f.n===2)i=rel?1:0;else if(f.n===3&&rel===3){i=1;flip=true;}
  const key=i+(flip?'f':'');if(f.cur===key)continue;f.cur=key;const t=tex(f.file,i);if(!t)continue;
  sp.material=mat('sp|'+f.file+'|'+key+'|'+ctx.artMode,()=>{let m=t;if(flip){m=t.clone();flipTex.add(m);m.wrapS=THREE.RepeatWrapping;m.repeat.x=-1;m.offset.x=1;m.needsUpdate=true;}return new THREE.SpriteMaterial({map:m,alphaTest:0.5});});
  const w=t.image.width*scale*f.k/div,h=t.image.height*scale*f.k/div;sp.scale.set(w,h,1);sp.position.y=f.base+h/2;}}
function addThings(root){hangUp(root);
 const scale=S/168;let things=0;const seen=new Set();
 for(const a of ctx.area.mazes){const mob=a.maze.mob;if(!mob)continue;
  const put=(file,frame,x,y,k,dir)=>{const t=tex(file,frame);if(!t)return;
   const sp=new THREE.Sprite(mat('sp|'+file+'|'+frame+'|'+ctx.artMode,()=>new THREE.SpriteMaterial({map:t,alphaTest:0.5})));
   const w=t.image.width*scale*k/(ctx.artMode==='up2'?2:ctx.artMode==='up4'?4:1),h=t.image.height*scale*k/(ctx.artMode==='up2'?2:ctx.artMode==='up4'?4:1);
   const wx=(a.gx*16+x+0.5)*S,wz=-(a.gy*16+y+0.5)*S,key=file+'|'+wx+'|'+wz;if(seen.has(key))return;seen.add(key);sp.scale.set(w,h,1);sp.position.set(wx,groundY(wx,wz)+h/2,wz);sp.userData.file=file;root.add(sp);things++;
   const n=dir===undefined?1:frameTotal(file);if(n>1){sp.userData.face={file,dir,n,k,base:sp.position.y-h/2,cur:'0'};(ctx.world.facing||(ctx.world.facing=[])).push(sp);}};
  for(const o of mob.objects){if(o.x<=-100||o.y<=-100)continue;const id=mob.objectSprites[o.i];if(id!==undefined)put(objFile(id),0,o.x,o.y,id>=100?1:0.6,o.dir&3);}
  /* a town or dungeon of four parts has one list for all of it, with places up to 31; outdoors every part has its own list, and what lies past its edge is parked */
  const most=ctx.area.outdoors?16:32;
  const P=ctx.play(),moved=i=>P.spawned&&P.spawned.has(ctx.side.key+':'+a.id+':'+i);   /* those come below, where the script put them */
  mob.monsters.forEach((m,i)=>{if(!moved(i)&&m.x>=0&&m.y>=0&&m.x<most&&m.y<most&&ctx.cellAt(a.gx*16+m.x,a.gy*16+m.y))placeMonster(a,i,m.x,m.y,root);});}
 /* monsters that scripts brought in earlier come back when the map is rebuilt */
 const P=ctx.play();if(P.spawned)for(const [key,v] of P.spawned){if(!key.startsWith(ctx.side.key+':'))continue;const a=ctx.area.mazes.find(m=>m.id===v.id);if(a)placeMonster(a,v.i,v.x,v.y,root);}
 ctx.world.things=things;}
/* (game) 0da2:1326: on every square the first three of the list are seen, side by side; the others there are as real, and each steps up when one of the three falls or
   walks off. Seen in DOSBox: Swords 61, 63 and 64 (heaps of eight and ten), and Darkside 115, whose eight golems wait at 0,0 for a script. Most waiting monsters
   stand shut in solid rock, where nobody ever sees them. u.waits: there, but not in the world's picture (Classic's own view and fights count for themselves) */
const SOLID=0x8888,PLACES=[0,-0.3,0.3];
/* who stands on a square, seen: the places they have there. A square with three is full; the first free place for one more (0: the middle) */
const others=(sp,sq)=>{const T=new Set();for(const o of ctx.world&&ctx.world.mons?ctx.world.mons.values():[]){const v=o.userData;if(o!==sp&&v.sq===sq&&!v.dead&&!v.waits)T.add(v.slot);}return T;};
const full=(sp,sq)=>others(sp,sq).size>2,freeSlot=(sp,sq)=>{const T=others(sp,sq);return [0,1,2].find(k=>!T.has(k))||0;};
function standUp(){const W=ctx.world;if(!W||!W.mons||!W.waiting||!W.waiting.size)return;const taken=new Map();for(const sp of W.mons.values()){const u=sp.userData;if(!u.dead&&!u.waits)taken.set(u.sq,(taken.get(u.sq)||new Set()).add(u.slot));}
 for(const sp of [...W.waiting].sort((a,b)=>a.userData.n-b.userData.n)){const u=sp.userData;if(u.dead||!u.waits){W.waiting.delete(sp);continue;}if(u.shut)continue;const T=taken.get(u.sq)||new Set();if(T.size>2)continue;
  u.slot=[0,1,2].find(k=>!T.has(k));taken.set(u.sq,T.add(u.slot));u.waits=false;W.waiting.delete(sp);sp.position.x=(u.gx+0.5+PLACES[u.slot])*S;sp.visible=true;}}
/* a map's monster number i stands at x,y (counted from that map's corner) */
function placeMonster(a,i,x,y,root){const mob=a.maze.mob;if(!mob||!mob.monsters[i])return;
 const m=mob.monsters[i],type=mob.monsterTypes[m.i],mon=ctx.monsterList()[type],img=mon?mon.image:type;if(img===undefined)return;
 const P0=ctx.play();if(P0.killed&&P0.killed.has(ctx.side.key+':'+a.id+':'+i))return;
 const file=String(img).padStart(3,'0')+'.mon',t=tex(file,0);if(!t)return;
 if(!ctx.world.mons)ctx.world.mons=new Map();const key=a.id+':'+i;let sp=ctx.world.mons.get(key);
 const div=ctx.artMode==='up2'?2:ctx.artMode==='up4'?4:1,k=0.55,scale=S/168,w=t.image.width*scale*k/div,h=t.image.height*scale*k/div;
 if(!sp){sp=new THREE.Sprite(mat('sp|'+file+'|0|'+ctx.artMode,()=>new THREE.SpriteMaterial({map:t,alphaTest:0.5})));(root||ctx.world.root).add(sp);ctx.world.mons.set(key,sp);
  sp.userData.anim={file,n:Math.min(8,frameTotal(file)),k,cur:0,phase:Math.random()*8};}
 const sq=(a.gx*16+x)+','+(a.gy*16+y);const cell=!ctx.area.outdoors&&ctx.cellAt(a.gx*16+x,a.gy*16+y),shut=!!cell&&cell.sq.raw===SOLID;
 const waits=shut||full(sp,sq),slot=waits?0:freeSlot(sp,sq);
 const wx=(a.gx*16+x+0.5+PLACES[slot])*S,wz=-(a.gy*16+y+0.5)*S;
 sp.scale.set(w,h,1);sp.position.set(wx,groundY(wx,wz)+h/2,wz);sp.userData.anim.base=sp.position.y-h/2;sp.userData.sq=sq;sp.visible=!waits;const W=ctx.world;W.waiting=W.waiting||new Set();if(waits)W.waiting.add(sp);else W.waiting.delete(sp);
 Object.assign(sp.userData,{waits,shut,slot,n:i,gx:a.gx*16+x,gy:a.gy*16+y,key:ctx.side.key+':'+a.id+':'+i,stats:mon||{name:'Monster',hp:10,ac:0,attacks:1,strikes:1,damage:4,exp:20,gold:0},w,h});}
/* monsters shuffle through their standing frames */
/* pictures hung on walls (levers, signs, torches): flat against the wall they belong to, at the size the game draws them over it. Scripts move them about, so they are looked at every time */
const hungAt=new WeakMap();
function updateHung(t){const W=ctx.world;if(!W||!W.hung)return;for(const h of W.hung){const o=h.o,n=h.n>1?Math.floor(t/110)%h.n:0,key=[o.x,o.y,o.dir&3,o.i,n].join();if(h.cur===key)continue;h.cur=key;const x=h.a.gx*16+o.x,y=h.a.gy*16+o.y,c=o.x>=0&&o.y>=0&&o.x<32&&o.y<32&&ctx.cellAt(x,y),P=c&&hungPic(h.file,n);if(!P){h.mesh.visible=false;continue;}
  const d=o.dir&3,[l,top,w,ht]=P.at,e=.03,x0=x*S,x1=x0+S,z0=-y*S,z1=z0-S,A=[[x0,z1+e],[x1-e,z1],[x1,z0-e],[x0+e,z0]][d],D=[[1,0],[0,1],[-1,0],[0,-1]][d],p=u=>[A[0]+D[0]*u*S,A[1]+D[1]*u*S],a=p(l),b=p(l+w),hi=WALL_H*(1-top),lo=WALL_H*(1-top-ht),V=[a[0],lo,a[1],b[0],lo,b[1],b[0],hi,b[1],a[0],lo,a[1],b[0],hi,b[1],a[0],hi,a[1]];
  h.mesh.geometry.setAttribute('position',new THREE.Float32BufferAttribute(V,3));h.mesh.geometry.computeBoundingSphere();h.mesh.material=mat('hung|'+h.file+'|'+n+'|'+ctx.artMode,()=>new THREE.MeshBasicMaterial({map:P.t,alphaTest:.5,side:THREE.DoubleSide}));h.mesh.visible=true;}}
/* a hung picture's texture, and where on the wall it lies: left, top, width and height as parts of the wall's own picture (both are drawn from the same corner) */
function hungPic(file,n){const w=ctx.getArt('f'+ctx.area.style+'1.fwl'),b=ctx.getArt(file);if(!w||!b)return null;const t=tex(file,n);if(!t)return null;if(hungAt.has(t))return {t,at:hungAt.get(t)};let at=null;
 try{const W=XEEN.bounds(XEEN.readSprite(w).frame(0)),B=XEEN.bounds(XEEN.readSprite(b).frame(n));at=[(B.x-W.x)/W.w,(B.y-W.y)/W.h,B.w/W.w,B.h/W.h];}catch(e){return null;}hungAt.set(t,at);return {t,at};}
function hangUp(root){const L=[];ctx.world.hung=L;if(ctx.area.outdoors)return;for(const a of ctx.area.mazes){const mob=a.maze.mob;if(!mob)continue;for(const o of mob.wallItems||[]){const id=mob.wallSprites[o.i];if(id===undefined)continue;
  const g=new THREE.BufferGeometry();g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,0,1,1,0,1],2));const m=new THREE.Mesh(g,mat('hung|none',()=>new THREE.MeshBasicMaterial({visible:false})));m.visible=false;root.add(m);const file=String(id).padStart(3,'0')+'.pic';L.push({a,o,file,n:Math.min(frameTotal(file),Math.max(1,ctx.swingOf(id))),mesh:m,cur:''});}}}
function updateAnim(t){updateHung(t);if(!ctx.world||!ctx.world.mons)return;const scale=S/168,div=ctx.artMode==='up2'?2:ctx.artMode==='up4'?4:1;
 for(const sp of ctx.world.mons.values()){const A=sp.userData.anim;if(!A)continue;let file=A.file,i;
  if(A.att&&t<A.att.until){file=A.att.file;i=Math.min(A.att.n-1,Math.floor((t-A.att.from)/110));}else{if(A.att){A.att=null;A.cur='x';}if(A.n<2&&A.cur!=='x'&&!sp.userData.glow&&!(sp.userData.stats&&sp.userData.stats.look))continue;i=XeenFightRules.picture(A.n,XeenFightRules.stands(sp.userData,Math.floor(t/130+A.phase)),sp.userData.stats&&sp.userData.stats.sways);}
  /* a special monster in its own colours, or a spell's for a moment (view-classic.js); a ghost lets what is behind it through */
  const look=ctx.lookOf(sp),key=file+i+'|'+look;if(key===A.cur)continue;A.cur=key;
  const tx=tex(file,i,look?{look}:{});if(!tx)continue;sp.material=mat('sp|'+file+'|'+i+'|'+look+'|'+ctx.artMode,()=>new THREE.SpriteMaterial(look>>8===3?{map:tx,transparent:true,opacity:.25+.12*(look&3),depthWrite:false}:{map:tx,alphaTest:0.5}));
  const w=tx.image.width*scale*A.k/div,h=tx.image.height*scale*A.k/div;sp.scale.set(w,h,1);sp.position.y=A.base+h/2;}}
function groundY(wx,wz){
 if(!ctx.world||!ctx.world.heights)return 0;const GW=ctx.world.hgw,fx=Math.max(0,Math.min(ctx.area.w*2-0.001,wx/S*2)),fy=Math.max(0,Math.min(ctx.area.h*2-0.001,-wz/S*2));
 const x=Math.floor(fx),y=Math.floor(fy),tx=fx-x,ty=fy-y,h=(xx,yy)=>ctx.world.heights[yy*GW+xx];
 return (h(x,y)*(1-tx)+h(x+1,y)*tx)*(1-ty)+(h(x,y+1)*(1-tx)+h(x+1,y+1)*tx)*ty;}
function darken(){const P=ctx.play();if(P.light&&ctx.scene.fog&&ctx.scene.background&&ctx.scene.background.getHex&&ctx.scene.background.getHex()===0){ctx.scene.fog.near=S*4;ctx.scene.fog.far=S*14;}P.light=0;}
/* Light: dark places show further (until the party rests) */
function lightUp(){if(ctx.scene.fog&&ctx.scene.background&&ctx.scene.background.getHex&&ctx.scene.background.getHex()===0){ctx.scene.fog.near=S*8;ctx.scene.fog.far=S*24;}}
/* torchlight: dungeons darken with distance and flicker a little; outdoors is left alone */
let fogBase=null;
function applyLight(t){if(!ctx.scene.fog)return;const modern=ctx.modernLooks&&ctx.modernLooks();if(!fogBase||fogBase.fog!==ctx.scene.fog)fogBase={fog:ctx.scene.fog,near:ctx.scene.fog.near,far:ctx.scene.fog.far,color:ctx.scene.fog.color.clone()};
 const dark=ctx.area&&!ctx.area.outdoors&&fogBase.color.r+fogBase.color.g+fogBase.color.b<.05;
 if(ctx.world)ctx.world.root.visible=!(ctx.SET.light==='c'&&!ctx.player.fly&&ctx.inTheDark());
 if(modern&&dark){ctx.scene.fog.near=S*30;ctx.scene.fog.far=S*60;return;}
 if(ctx.SET.light==='r'&&dark){const fl=Math.sin(t*.0071)*.18+Math.sin(t*.0173)*.1;ctx.scene.fog.near=S*1.2;ctx.scene.fog.far=S*(7.5+fl);ctx.scene.fog.color.setRGB(.035,.02,.008);}
 else{ctx.scene.fog.near=fogBase.near;ctx.scene.fog.far=fogBase.far;ctx.scene.fog.color.copy(fogBase.color);}}
return {buildWorld,frameTotal,darken,placeMonster,standUp,full,freeSlot,PLACES,sceneryOf,groundY,lightUp,passable,MOUNTAIN,applyLight,turnSky,roofOrSky,updateFacing,updateAnim,objFile,skyFile,upscale2x,get eye(){return EYE;}};}
root.XeenBuild3D={create};
})(window);
