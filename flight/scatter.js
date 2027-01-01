/* Rabblings Engine, shared by the flight games (and any game over open land): great numbers of our scenery models
   (flight/models/scenery/, made by tools/rabblings_scenery.py) drawn with THREE.InstancedMesh, and knocked down. Our own code.

     RabScatter.load(THREE, base) -> Promise of a pack: the models in base (index.json, each <kind>.glb, the shared picture)
     RabScatter.create(THREE, o) -> S
       o: {heightAt(x, z)   the ground under a place, world metres (x east, z south)
           pack             the models (or S.models(pack) later); things are placed and hit before the models come
           cell (250)       metres a side of a piece of the world: only pieces near the camera are built, the rest dropped
           near (700), far (3500)   the copy drawn goes by how big the thing looks on the screen (render/detail.js): at
                            the normal view the near copy within near, the far copy (and its _lod2, if the pack has one)
                            beyond; through a zoomed view the near copy further off. Nothing beyond far (the haze);
                            instances shrink away over the last fifth, so the edge does not show
           detail           the page's RabDetail (else RabDetail.page()): its view and its scene budget
           quality()        'high' or 'low' (flight/look.js quality): Low thins the woods and hedges and draws less far
           wind (true)      the trees sway a little (in the vertex shader)
           hp(kind)         hit points by kind (a round does 100): default trees 500, hedges 250, buildings by size
           max (60000)      at most this many drawn at once, the nearest pieces first
           range(kind)      metres out to which that kind is drawn (else far): a gate is not seen from far off
           thin(distance)   the share of the trees drawn in a piece that far off (1 near): the woods thin with distance,
                            the same trees kept (each piece's in a fixed random order), hedges never thinned
           shader(sh, part) a game's own touch to the scenery's materials (the season on the leaves, snow on the roofs);
                            part: 's' swaying trees, 'w' wrecks, '' the rest}
     S.add(list)            placements [{id, kind, x, z, y, heading, scale, shade, target}] in world metres; heading in
                            degrees clockwise from north (the level's), y the height (else the ground's); shade multiplies
                            its colour; target: a ground target the game damages itself (S.hit passes it by)
     S.rule({id, fill(x0, z0, x1, z1, q) -> placements})   things made piece by piece as the pieces are built, the same
                            every time (q: 1, or the Low quality's share); RabScatter.fromLand turns the land generator's
                            woods and hedges (levels/landgen.js) into rules, from a level's scatter list
     S.update(camera, dt)   once a frame, between frames: pieces built and dropped, near and far copies chosen, the draws filled
     S.ready(x, z)          every piece about a place built at once (at the start)
     S.destroy(id | {x, z, radius, filter}, how) -> [{id, kind, x, y, z, how, target}]   knocked down: swapped for its wreck
                            (how 'wreck': a building's own wreck, a tree's burnt stump) or flattened and gone ('gone'); it
                            hides that one instance and adds one to the wreck draw, nothing more
     S.hit(a, b, power) -> null | {id, kind, at, destroyed, hp}   a round's path from a to b (THREE.Vector3s): the first
                            thing it meets loses power (100) of its hit points; at none left it is destroyed
     S.state() -> [{id, kind, how, x, y, z, h, s}]   everything knocked down, to keep;  S.restore(list) puts it back as it was
     S.stats() -> {draws, instances, near, far, lod2, wrecks, tris, cells, built}
     S.group, S.dispose()

   A game uses it so (flight/world.js does this for Rabblings Skies):
     const S = RabScatter.create(THREE, {heightAt, quality: () => Q.get()}); scene.add(S.group);
     S.add(level objects as placements); S.rule(RabScatter.fromLand(level.land, {kind: 'woods', on: 'forest', seed}, {warp}));
     RabScatter.load(THREE, 'flight/models/scenery/').then(p => S.models(p));   each frame: S.update(camera, dt)
   Another game's look (Red Baron 3D's or Aces' Rabblings look, say) can do the same without a level: a rule whose fill
   looks at its own ground pictures and returns trees where they are forest, e.g.
     S.rule({id: 'woods', fill: (x0, z0, x1, z1, q) => placesIn(x0, z0, x1, z1).filter(p => groundPictureAt(p.x, p.z) === 'forest')})
   and its buildings as S.add, their hits given to S.hit and S.destroy.

   One draw for each model and detail (near, far, _lod2, wreck): about 60 at most, however many trees. Each piece keeps its
   instances in its own arrays; the draws are refilled from them only when the pieces seen change. */
(function(root){
'use strict';
const TREES=/^tree-|^hedge$/;
const DET=()=>root.RabDetail||(typeof require!=='undefined'?require('../render/detail.js'):null);
const DEF_HP={hedge:250,'tree-stump':300};
/* a mulberry32 for anything this file makes up itself */
function rng(seed){let a=(seed>>>0)||1;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};}

/* ---------- the models ---------- */
function load(THREE,base){base=base.replace(/\/?$/,'/');
  return fetch(base+'index.json').then(r=>{if(!r.ok)throw new Error('No scenery index at '+base+' ('+r.status+')');return r.json();}).then(idx=>{
    const tex=new THREE.TextureLoader().load(base+idx.picture);tex.flipY=false;if(THREE.sRGBEncoding)tex.encoding=THREE.sRGBEncoding;tex.anisotropy=4;
    const L=new THREE.GLTFLoader(),kinds={};
    return Promise.all(Object.keys(idx.models).map(k=>new Promise((ok,bad)=>L.load(base+idx.models[k].file,g=>{g.scene.updateMatrixWorld(true);const geo={};
      g.scene.traverse(n=>{if(!n.isMesh)return;const name=n.name.replace(/_\d+$/,''),part=name===k?'near':name===k+'_lod1'?'far':name===k+'_lod2'?'lod2':name===k+'_wreck'?'wreck':null;
        if(part&&!geo[part]){const gg=n.geometry.clone();gg.applyMatrix4(n.matrixWorld);geo[part]=gg;}});
      kinds[k]=Object.assign({info:idx.models[k]},geo);ok();},undefined,e=>bad(new Error('Could not load '+k+': '+(e&&e.message||e))))))).then(()=>{
      const no=Object.keys(kinds).filter(k=>!kinds[k].lod2);if(no.length&&DET())DET().note('scenery at '+base+': '+no.length+' of '+Object.keys(kinds).length+' kinds have no _lod2 yet; their far copy stands in');
      return {kinds,texture:tex,index:idx};});});}

function create(THREE,o){o=o||{};const T=THREE,C=o.cell||250,heightAt=o.heightAt||(()=>0),Q=o.quality||(()=>'high'),MAX=o.max||60000;
  const group=new T.Group();group.name='rab-scatter';
  const U={uT:{value:0},uFar:{value:o.far||3500},uCam:{value:new T.Vector3()}};   /* uCam: three uploads cameraPosition only for some materials, not Lambert */
  const cells=new Map(),rules=[],gone=new Map(),hp=new Map(),live=new Map();   /* live: id -> the record of a built instance */
  let pack=null,kinds=new Map(),qual=Q(),near=0,far=0,vis=[],dirty=true,wDirty=true,frame=0;
  const setRange=()=>{near=qual==='low'?(o.near||700)*.55:(o.near||700);far=qual==='low'?(o.far||3500)*.6:(o.far||3500);U.uFar.value=far;};setRange();
  const key=(i,j)=>i*100003+j;
  const cellAt=(i,j,make)=>{const k=key(i,j);let c=cells.get(k);if(!c&&make){c={i,j,fixed:[],built:false,kinds:null,recs:null,grid:null,y0:0,y1:0,off:new Map(),lv:new Map(),sl:new Map(),slot:k=>c.sl.get(k)};cells.set(k,c);}return c;};
  /* how big a kind is, from the pack's sizes (before the models come, a guess) */
  const RD=DET(),detail=()=>o.detail||(RD?RD.page():null);
  const SIZE={};const sizeOf=k=>{if(SIZE[k])return SIZE[k];const inf=pack&&pack.kinds[k]&&pack.kinds[k].info;const s=inf?inf.size:TREES.test(k)?[8,8,14]:[12,10,8];
    const tree=TREES.test(k)&&k!=='hedge';SIZE[k]={r:tree?Math.max(s[0],s[1])*.36:Math.max(s[0],s[1])/2,hw:s[0]/2,hd:s[1]/2,h:s[2],tree,trunk:tree?Math.max(.6,s[0]*.08):0,ball:Math.max(s[0],s[1],s[2])/2};return SIZE[k];};
  const hpOf=k=>o.hp?o.hp(k):DEF_HP[k]!=null?DEF_HP[k]:TREES.test(k)?500:Math.round(600+sizeOf(k).hw*sizeOf(k).hd*12);
  const wreckOf=k=>k==='hedge'||k==='tree-stump'?null:TREES.test(k)?'tree-stump':k;

  /* ---------- the draws: one InstancedMesh for each kind and detail ---------- */
  const mats={};
  function material(sway,wreck){const id=(sway?'s':'')+(wreck?'w':'');if(mats[id])return mats[id];
    const m=new T.MeshLambertMaterial({map:pack?pack.texture:null,vertexColors:true,side:wreck?T.DoubleSide:T.FrontSide});
    m.onBeforeCompile=sh=>{sh.uniforms.uT=U.uT;sh.uniforms.uFar=U.uFar;sh.uniforms.uCam=U.uCam;
      sh.vertexShader='uniform float uT,uFar;uniform vec3 uCam;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
#ifdef USE_INSTANCING
 vec3 ip=(modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xyz;
 transformed*=1.-smoothstep(uFar*.8,uFar,distance(ip,uCam));   /* shrink away before the edge */
 ${sway?'float sw=sin(uT*1.3+ip.x*.07+ip.z*.05)+.45*sin(uT*2.3+ip.z*.11+ip.x*.03);transformed.xz+=vec2(.8,.55)*sw*.0009*max(0.,transformed.y-1.5)*max(0.,transformed.y-1.5);':''}
#endif`);};
    if(o.shader){const ob=m.onBeforeCompile;m.onBeforeCompile=sh=>{ob(sh);o.shader(sh,id);};}
    m.customProgramCacheKey=()=>'rab-scatter-'+id+(o.shader?'-x':'');mats[id]=m;return m;}
  function kindOf(k){let K=kinds.get(k);if(K)return K;K={k,mesh:[null,null,null,null],cap:[0,0,0,0]};kinds.set(k,K);return K;}
  const PARTS=['near','far','wreck','lod2'],DRAW=[0,1,3];   /* the draws' slots: 0 near, 1 far (_lod1), 2 wreck, 3 _lod2 */
  /* the slot a detail level (0..3) of a kind is drawn from: no _lod2, the far copy; no far copy, the near */
  const slotFor=(k,lv)=>{const P=pack&&pack.kinds[k];if(!P)return 0;const RDx=DET(),have=[P.near,P.far,P.lod2],i=RDx?RDx.fallback(have,lv):lv?1:0;return i===2?3:Math.max(0,i);};
  /* the level of a kind in a piece that far off, by its size on the screen; at the normal view (60 degrees, 1080 lines)
     its near copy within near, as before; prev holds it past the switch */
  const T60=Math.tan(Math.PI/6);
  function levelOf(camera,k,d,prev){const D=detail(),R0=DET(),b=sizeOf(k).ball;if(!D)return d<near?0:1;
    const px=R0.pixelsAt(camera,d,b,D.height),ref=b*1080/(near*T60);
    return D.level(px,prev,{bias:ref/R0.SIZES.lod0});}
  function meshFor(K,lod,need){const P=pack&&pack.kinds[K.k],g=P&&(P[PARTS[lod]]||(lod===2&&K.k==='tree-stump'?P.near:null));if(!g)return null;   /* a tree's wreck: the stump's own model */
    if(K.mesh[lod]&&K.cap[lod]>=need)return K.mesh[lod];let cap=Math.max(64,K.cap[lod]);while(cap<need)cap*=2;
    let m=K.mesh[lod];if(!m){m=new T.InstancedMesh(g,material(TREES.test(K.k)&&lod!==2&&K.k!=='tree-stump'&&o.wind!==false,lod===2),cap);m.name='rab-'+K.k+'-'+PARTS[lod];m.frustumCulled=false;m.count=0;group.add(m);K.mesh[lod]=m;}
    else{m.instanceMatrix=new T.InstancedBufferAttribute(new Float32Array(cap*16),16);}
    m.instanceMatrix.setUsage&&m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(cap*3),3);K.cap[lod]=cap;return m;}

  /* ---------- placing ---------- */
  const tm=new T.Matrix4(),tq=new T.Quaternion(),tp=new T.Vector3(),ts=new T.Vector3(),Y=new T.Vector3(0,1,0);
  let auto=0;
  function add(list){for(const p of list){if(!p||!p.kind)continue;if(p.id==null)p.id='p'+(auto++);const c=cellAt(Math.floor(p.x/C),Math.floor(p.z/C),true);c.fixed.push(p);if(c.built){unbuild(c);}}dirty=true;}
  function rule(r){rules.push(r);for(const c of cells.values())if(c.built)unbuild(c);dirty=true;return r;}
  const compose=(x,y,z,hd,s,out,at)=>{tq.setFromAxisAngle(Y,-hd*Math.PI/180);tp.set(x,y,z);ts.set(s,s,s);tm.compose(tp,tq,ts);tm.toArray(out,at*16);};
  function build(c){const x0=c.i*C,z0=c.j*C,q=qual==='low'?.35:1;let list=c.fixed;
    if(rules.length){list=list.slice();for(const r of rules){const got=r.fill(x0,z0,x0+C,z0+C,q);for(const p of got)list.push(p);}}
    const by=new Map(),recs=[];let y0=1e9,y1=-1e9;
    for(const p of list){if(gone.has(p.id))continue;let b=by.get(p.kind);if(!b){b=[];by.set(p.kind,b);}b.push(p);}
    if(o.thin){const rk=p=>{let h=0;const id=String(p.id);for(let i=0;i<id.length;i++)h=Math.imul(h^id.charCodeAt(i),16777619)>>>0;return h;};for(const [k,b] of by)if(TREES.test(k)&&k!=='hedge')b.sort((a,c)=>rk(a)-rk(c));}
    c.kinds=new Map();
    for(const [k,ps] of by){const mt=new Float32Array(ps.length*16),cl=new Float32Array(ps.length*3),S=sizeOf(k);
      ps.forEach((p,n)=>{const y=p.y!=null?p.y:heightAt(p.x,p.z)-(S.tree?.15:0),s=p.scale||1;compose(p.x,y,p.z,p.heading||0,s,mt,n);
        const sh=p.shade||1;cl[n*3]=cl[n*3+1]=cl[n*3+2]=sh;
        const rec={p,k,n,x:p.x,y,z:p.z,s,r:S.r*s,h:S.h*s,c};recs.push(rec);live.set(p.id,rec);if(y<y0)y0=y;if(y+rec.h>y1)y1=y+rec.h;});
      c.kinds.set(k,{mt,cl,n:ps.length});}
    /* a grid of 50 m inside the piece, so a round looks only at what is near its path */
    const G=5,gs=C/G,grid=Array.from({length:G*G},()=>[]);for(const r of recs){const gi=Math.min(G-1,Math.max(0,Math.floor((r.x-x0)/gs))),gj=Math.min(G-1,Math.max(0,Math.floor((r.z-z0)/gs)));grid[gj*G+gi].push(r);}
    c.recs=recs;c.grid=grid;c.y0=recs.length?y0:heightAt(x0+C/2,z0+C/2);c.y1=recs.length?y1:c.y0;c.built=true;c.lv.clear();c.sl.clear();c.off.clear();}
  function unbuild(c){if(c.recs)for(const r of c.recs)if(live.get(r.p.id)===r)live.delete(r.p.id);c.built=false;c.kinds=null;c.recs=null;c.grid=null;c.off.clear();c.lv.clear();c.sl.clear();dirty=true;}

  /* ---------- once a frame ---------- */
  const fr=new T.Frustum(),pm=new T.Matrix4(),box=new T.Box3(),bmin=new T.Vector3(),bmax=new T.Vector3();
  function wanted(px,pz,R){const out=[],i0=Math.floor((px-R)/C),i1=Math.floor((px+R)/C),j0=Math.floor((pz-R)/C),j1=Math.floor((pz+R)/C);
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const dx=Math.max(i*C-px,0,px-(i+1)*C),dz=Math.max(j*C-pz,0,pz-(j+1)*C),d=Math.hypot(dx,dz);if(d>R)continue;
      const c=rules.length?cellAt(i,j,true):cellAt(i,j,false);if(c)out.push([d,c]);}
    out.sort((a,b)=>a[0]-b[0]);return out;}
  function update(camera,dt,budget){frame++;U.uT.value+=dt||0;U.uCam.value.copy(camera.position);
    if(Q()!==qual){qual=Q();setRange();for(const c of cells.values())if(c.built)unbuild(c);}
    const p=camera.position,want=wanted(p.x,p.z,far);let left=budget==null?6:budget;
    for(const [d,c] of want)if(!c.built&&(left-->0||d<C))build(c);
    if(frame%30===0)for(const c of cells.values())if(c.built){const dx=Math.max(c.i*C-p.x,0,p.x-(c.i+1)*C),dz=Math.max(c.j*C-p.z,0,p.z-(c.j+1)*C);if(Math.hypot(dx,dz)>far*1.3+C)unbuild(c);}
    if(!pack)return;
    camera.updateMatrixWorld();pm.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);fr.setFromProjectionMatrix(pm);
    const now=[];let total=0,changed=false;
    for(const [d,c] of want){if(!c.built||!c.recs.length)continue;bmin.set(c.i*C-30,c.y0-2,c.j*C-30);bmax.set((c.i+1)*C+30,c.y1+2,(c.j+1)*C+30);box.set(bmin,bmax);if(!fr.intersectsBox(box))continue;
      const dy=Math.max(c.y0-p.y,0,p.y-c.y1),dd=Math.hypot(d,dy);c.dist=dd;let n=0;for(const v of c.kinds.values())n+=v.n;if(total+n>MAX&&total)break;total+=n;
      /* each kind's level in this piece, by its size on the screen */
      for(const k of c.kinds.keys()){const was=c.lv.get(k),lv=levelOf(camera,k,dd,was);if(lv!==was){c.lv.set(k,lv);changed=true;}}
      now.push(c);}
    let same=!dirty&&!changed&&now.length===vis.length;if(same)for(let i=0;i<now.length;i++)if(now[i]!==vis[i]){same=false;break;}
    if(same&&(o.thin||o.range)){for(const c of now){const b=Math.floor((c.dist||0)/150);if(c.band!==b){c.band=b;same=false;}}}else for(const c of now)c.band=Math.floor((c.dist||0)/150);
    if(!same){vis=now;fill();}
    if(wDirty)fillWrecks(p);}
  /* how many of a kind's instances in a piece are drawn: none past its range, a share of the trees far off */
  const drawn=(c,k,v)=>{const d=c.dist||0;if(o.range){const r=o.range(k);if(r!=null&&d>r)return 0;}if(o.thin&&TREES.test(k)&&k!=='hedge'&&k!=='tree-stump'){const t=o.thin(d);if(t<1)return Math.ceil(v.n*Math.max(0,t));}return v.n;};
  function fill(){dirty=false;const counts=new Map();
    for(const c of vis){c.drawn=new Map();c.sl.clear();for(const [k,v] of c.kinds){const n=drawn(c,k,v);c.drawn.set(k,n);const sl=slotFor(k,c.lv.get(k)||0);c.sl.set(k,sl);if(!n)continue;let a=counts.get(k);if(!a){a=[0,0,0,0];counts.set(k,a);}a[sl]+=n;}}
    for(const K of kinds.values())for(const lod of DRAW)if(K.mesh[lod]&&!(counts.get(K.k)||[0,0,0,0])[lod]){K.mesh[lod].count=0;K.mesh[lod].visible=false;}
    const at=new Map();
    for(const [k,a] of counts){const K=kindOf(k);for(const lod of DRAW){if(!a[lod])continue;const m=meshFor(K,lod,a[lod]);if(!m)continue;m.count=a[lod];m.visible=true;at.set(k+lod,0);}}
    for(const c of vis){c.off.clear();
      for(const [k,v] of c.kinds){const lod=c.sl.get(k),K=kinds.get(k),m=K&&K.mesh[lod],n=c.drawn.get(k);if(!m||!n)continue;const off=at.get(k+lod);m.instanceMatrix.array.set(n<v.n?v.mt.subarray(0,n*16):v.mt,off*16);m.instanceColor.array.set(n<v.n?v.cl.subarray(0,n*3):v.cl,off*3);c.off.set(k,off);at.set(k+lod,off+n);}}
    for(const K of kinds.values())for(const lod of DRAW){const m=K.mesh[lod];if(m&&m.visible){m.instanceMatrix.updateRange.count=-1;m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;}}}
  /* the wrecks: few, drawn wherever they are within far */
  function fillWrecks(p){wDirty=false;const by=new Map();
    for(const g of gone.values()){if(g.how!=='wreck')continue;const wk=wreckOf(g.kind);if(!wk)continue;if(Math.hypot(g.x-p.x,g.z-p.z)>far*1.2)continue;let a=by.get(wk);if(!a){a=[];by.set(wk,a);}a.push(g);}
    for(const K of kinds.values())if(K.mesh[2]&&!by.has(K.k)){K.mesh[2].count=0;K.mesh[2].visible=false;}
    for(const [wk,list] of by){const K=kindOf(wk),m=meshFor(K,2,list.length);if(!m)continue;const burnt=wk==='tree-stump'?.42:.55;
      list.forEach((g,n)=>{compose(g.x,g.y,g.z,g.h,wk==='tree-stump'&&g.kind!=='tree-stump'?Math.max(.8,g.s*1.1):g.s,m.instanceMatrix.array,n);m.instanceColor.array[n*3]=m.instanceColor.array[n*3+1]=m.instanceColor.array[n*3+2]=burnt;});
      m.count=list.length;m.visible=true;m.instanceMatrix.updateRange.count=-1;m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;}}
  function ready(x,z){const want=wanted(x,z,far);for(const [d,c] of want)if(!c.built)build(c);dirty=true;}

  /* ---------- knocking down ---------- */
  function kill(r,how){const p=r.p,k=r.k;if(gone.has(p.id))return null;how=how||(k==='hedge'||k==='tree-stump'||(!TREES.test(k)&&pack&&pack.kinds[k]&&!pack.kinds[k].wreck)?'gone':'wreck');
    const g={id:p.id,kind:k,how,x:r.x,y:r.y,z:r.z,h:p.heading||0,s:r.s};gone.set(p.id,g);live.delete(p.id);r.dead=true;
    /* hide its one instance: in its piece's own arrays, and in the draw if it is in it now */
    const v=r.c.kinds&&r.c.kinds.get(k);if(v){v.mt.fill(0,r.n*16,r.n*16+16);const off=r.c.off.get(k);
      if(off!=null&&(!r.c.drawn||r.n<(r.c.drawn.get(k)||0))){const K=kinds.get(k),m=K&&K.mesh[r.c.sl.get(k)];if(m){m.instanceMatrix.array.fill(0,(off+r.n)*16,(off+r.n)*16+16);m.instanceMatrix.updateRange.count=-1;m.instanceMatrix.needsUpdate=true;}}}
    wDirty=true;return {id:p.id,kind:k,x:r.x,y:r.y,z:r.z,how,target:!!p.target,place:p.place};}
  function destroy(q,how){const out=[];
    if(typeof q==='string'||typeof q==='number'){const r=live.get(q);if(r){const h=kill(r,how);if(h)out.push(h);}
      else if(!gone.has(q)){/* not built: remember it, so it is down when its piece is built */for(const c of cells.values()){const p=c.fixed.find(f=>f.id===q);if(p){const S=sizeOf(p.kind);const g={id:q,kind:p.kind,how:how||(p.kind==='hedge'?'gone':'wreck'),x:p.x,y:p.y!=null?p.y:heightAt(p.x,p.z),z:p.z,h:p.heading||0,s:p.scale||1};gone.set(q,g);if(c.built)unbuild(c);wDirty=true;out.push({id:q,kind:p.kind,x:g.x,y:g.y,z:g.z,how:g.how,target:!!p.target});break;}}}
      return out;}
    const R=q.radius||10;for(let j=Math.floor((q.z-R-30)/C);j<=Math.floor((q.z+R+30)/C);j++)for(let i=Math.floor((q.x-R-30)/C);i<=Math.floor((q.x+R+30)/C);i++){
      const c=rules.length?cellAt(i,j,true):cellAt(i,j,false);if(!c)continue;if(!c.built)build(c);
      for(const r of c.recs){if(r.dead)continue;if(Math.hypot(r.x-q.x,r.z-q.z)>R+r.r*.6)continue;if(q.filter&&!q.filter(r.p))continue;const h=kill(r,how);if(h)out.push(h);}}
    return out;}
  /* a round's path: the first thing it meets (an upright cylinder for each: a tree's crown, a building's walls) */
  function hit(a,b,power){const x0=Math.min(a.x,b.x),x1=Math.max(a.x,b.x),z0=Math.min(a.z,b.z),z1=Math.max(a.z,b.z),ylo=Math.min(a.y,b.y);let best=null,bt=2;
    const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,l2=dx*dx+dz*dz||1e-9;
    for(let j=Math.floor((z0-30)/C);j<=Math.floor((z1+30)/C);j++)for(let i=Math.floor((x0-30)/C);i<=Math.floor((x1+30)/C);i++){const c=cellAt(i,j,false);if(!c||!c.built||ylo>c.y1)continue;
      const gs=C/5,g0=Math.max(0,Math.floor((x0-30-i*C)/gs)),g1=Math.min(4,Math.floor((x1+30-i*C)/gs)),h0=Math.max(0,Math.floor((z0-30-j*C)/gs)),h1=Math.min(4,Math.floor((z1+30-j*C)/gs));
      for(let gj=h0;gj<=h1;gj++)for(let gi=g0;gi<=g1;gi++)for(const r of c.grid[gj*5+gi]){if(r.dead||r.p.target)continue;
        let t=((r.x-a.x)*dx+(r.z-a.z)*dz)/l2;t=t<0?0:t>1?1:t;const px=a.x+dx*t-r.x,pz=a.z+dz*t-r.z,py=a.y+dy*t;
        const S=sizeOf(r.k),rad=S.tree?(py<r.y+r.h*.35?S.trunk*r.s:r.r):r.r;
        if(px*px+pz*pz>rad*rad||py<r.y-.5||py>r.y+r.h)continue;if(t<bt){bt=t;best=r;}}}
    if(!best)return null;const id=best.p.id;let left=(hp.has(id)?hp.get(id):hpOf(best.k))-(power==null?100:power);hp.set(id,left);
    const at=new T.Vector3(a.x+dx*bt,a.y+dy*bt,a.z+dz*bt);let destroyed=false;if(left<=0){kill(best);destroyed=true;hp.delete(id);}
    return {id,kind:best.k,at,destroyed,hp:Math.max(0,left),target:!!best.p.target};}
  /* ---------- keeping what was knocked down ---------- */
  const state=()=>[...gone.values()].map(g=>({id:g.id,kind:g.kind,how:g.how,x:+g.x.toFixed(1),y:+g.y.toFixed(1),z:+g.z.toFixed(1),h:Math.round(g.h),s:+g.s.toFixed(2)}));
  function restore(list){for(const g of list||[]){if(gone.has(g.id))continue;const r=live.get(g.id);if(r){kill(r,g.how);continue;}gone.set(g.id,Object.assign({},g));for(const c of cells.values())if(c.built&&c.fixed.some(f=>f.id===g.id))unbuild(c);}wDirty=true;dirty=true;}
  function clearDamage(){gone.clear();hp.clear();for(const c of cells.values())if(c.built)unbuild(c);wDirty=true;}
  /* a pack is this scenery's own (flight/world.js loads one for each world it builds): its shapes and its picture are
     given back to the graphics card when the scenery is disposed of, or at once if the pack arrives after that */
  let dead=false;
  function freePack(p){if(!p)return;for(const K of Object.values(p.kinds||{}))for(const part of PARTS)if(K&&K[part]&&K[part].dispose)K[part].dispose();if(p.texture&&p.texture.dispose)p.texture.dispose();}
  function models(p){if(dead){freePack(p);return;}pack=p;for(const k in SIZE)delete SIZE[k];for(const m of Object.values(mats)){m.map=p.texture;m.needsUpdate=true;}for(const c of cells.values())if(c.built)unbuild(c);dirty=true;wDirty=true;}
  if(o.pack)models(o.pack);
  function stats(){let draws=0,inst=0,nearN=0,farN=0,l2=0,wrecks=0,tris=0,built=0;
    for(const K of kinds.values())K.mesh.forEach((m,l)=>{if(!m||!m.visible||!m.count)return;draws++;inst+=m.count;if(l===0)nearN+=m.count;else if(l===1)farN+=m.count;else if(l===3)l2+=m.count;else wrecks+=m.count;const g=m.geometry;tris+=m.count*(g.index?g.index.count:g.attributes.position.count)/3;});
    for(const c of cells.values())if(c.built)built++;
    return {draws,instances:inst,near:nearN,far:farN,lod2:l2,wrecks,tris:Math.round(tris),cells:cells.size,built,down:gone.size,nearAt:Math.round(near),farAt:Math.round(far)};}
  function dispose(){dead=true;for(const K of kinds.values())for(let l=0;l<K.mesh.length;l++){const m=K.mesh[l];if(m){group.remove(m);if(m.geometry)m.geometry.dispose();m.dispose&&m.dispose();K.mesh[l]=null;K.cap[l]=0;}}
    for(const m of Object.values(mats))m.dispose();freePack(pack);pack=null;}
  return {group,add,rule,update,ready,destroy,hit,state,restore,clearDamage,models,stats,dispose,get cells(){return cells;},live,get gone(){return gone;},sizeOf,hpOf,get near(){return near;},get far(){return far;}};}

/* the land generator's woods and hedges (levels/landgen.js) as a rule, from an entry of a level's scatter list:
   {kind: 'woods', on, seed, edge, inside, trees} or {kind: 'hedges', seed, gap, trees}; a plain {kind, on, per_cell, seed}
   puts that many of a kind in each cell of that land type. o: {warp, avoid} in map metres (x east, y north) */
function fromLand(land,entry,o){o=o||{};const G=root.RabLandGen||require('../levels/landgen.js'),LV=root.RabLevel||require('../levels/level.js');
  const rect=(x0,z0,x1,z1)=>({x0,y0:-z1,x1,y1:-z0}),W=p=>({id:p.id,kind:p.kind,x:p.x,z:-p.y,heading:p.heading,scale:p.scale,shade:p.shade});
  const opt=q=>Object.assign({},entry,{q,warp:o.warp,avoid:o.avoid});
  if(entry.kind==='woods')return {id:'woods-'+entry.seed,fill:(x0,z0,x1,z1,q)=>G.woods(land,rect(x0,z0,x1,z1),opt(q)).map(W)};
  if(entry.kind==='hedges')return {id:'hedges-'+entry.seed,fill:(x0,z0,x1,z1,q)=>G.hedges(land,rect(x0,z0,x1,z1),opt(q)).map(W)};
  /* so many a cell: each cell's own, from its own number */
  const t=(land.typeNames||LV.TYPES).indexOf(entry.on),kinds=[].concat(entry.kinds||entry.kind);
  return {id:entry.kind+'-'+entry.seed,fill:(x0,z0,x1,z1,q)=>{const out=[],[w,h]=land.size,c=land.cell,R=rect(x0,z0,x1,z1);
    for(let j=Math.max(0,Math.floor((R.y0-land.origin[1])/c));j<=Math.min(h-1,Math.floor((R.y1-land.origin[1])/c));j++)for(let i=Math.max(0,Math.floor((R.x0-land.origin[0])/c));i<=Math.min(w-1,Math.floor((R.x1-land.origin[0])/c));i++){
      if(land.types[j*w+i]!==t)continue;const r=rng((entry.seed||1)*1000003+j*w+i);const n=Math.floor(entry.per_cell)+(r()<entry.per_cell%1?1:0);
      for(let k=0;k<n;k++){const x=land.origin[0]+(i+r())*c,y=land.origin[1]+(j+r())*c,kind=kinds[Math.floor(r()*kinds.length)],hd=r()*360,s=.75+r()*.5,keep=r();
        if(x<R.x0||x>=R.x1||y<R.y0||y>=R.y1||keep>q)continue;if(o.avoid&&o.avoid(x,y))continue;if(LV.heightAt({land},x,y)<land.water+.5)continue;
        out.push({id:entry.kind+entry.seed+':'+i+':'+j+':'+k,kind,x,z:-y,heading:hd,scale:s,shade:.85+keep*.25});}}
    return out;}};}

const api={create,load,fromLand,rng,TREES};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabScatter=api;
})(typeof window!=='undefined'?window:globalThis);
