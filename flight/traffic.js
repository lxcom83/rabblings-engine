/* Rabblings Engine, shared by the flight games: the traffic of world/routes.js drawn. Our own code and our own models
   (flight/models/traffic/, made by tools/rabblings_traffic.py, painted from the scenery's sheet).

     const D = RabFlyTraffic.create(THREE, {traffic, groundAt(x, z), heightAt(x, z), quality(), fx, crater(x, y, r), models})
       traffic   RabRoutes.traffic(...): its movers, columns, trains and shells
       fx        flight/fx.js's effects (smoke from the engines, the guns' flashes, the shells' bursts), or none
       crater    the world's own (flight/world.js W.crater): a shell's hole kept on the ground
     o.night()  0 by day .. 1 at night: the lorries', cars' and engines' lamps lit (masked, as the black-out had them in WW2)
     o.dusty()  0..1 how dry the ground is (the season's): dust behind what goes on a lane or a farm track
     o.detail   the page's RabDetail (else RabDetail.page()): which copy is drawn goes by its size on the screen (at
               the normal view the near copy within the range below, through a zoomed view further), with a kind's _lod2
               where the models have one, and the scene budget
     D.group;  D.update(camera, dt)   once a frame: the movers near enough drawn (a near, a far and a _lod2 copy, one draw
               for each kind and copy), a column's men marching (their legs swing in the shader), smoke from the engines, the guns
               firing and the shells bursting near the camera
     D.stats() -> {drawn, draws, men, shells};  D.loaded (a Promise);  D.dispose()
   Low draws them out to 2.5 km and no man nearer than 400 m (High: 6 km and 900 m). */
(function(root){
'use strict';
const BASE=(()=>{try{const s=root.document&&document.currentScript&&document.currentScript.src;if(s)return s.replace(/[^/]*$/,'')+'models/traffic/';}catch(e){}return 'flight/models/traffic/';})();
const KINDS=['lorry','staff-car','cart','locomotive','wagon','barge','marcher'];
const DET=()=>root.RabDetail||(typeof require!=='undefined'?require('../render/detail.js'):null);
const RANGE={high:{far:6000,near:700,men:900},medium:{far:4500,near:550,men:650},low:{far:2500,near:350,men:400}};
function create(THREE,o){const T=THREE,S=o.traffic,Q=o.quality||(()=>'high'),G=o.groundAt||o.heightAt,H=o.heightAt||o.groundAt,fx=o.fx||null;
  const group=new T.Group();group.name='rab-traffic';const U={uT:{value:0}};
  const mats=[],meshes={},geos={};let ready=false,texRef=null;
  function material(walk){const m=new T.MeshLambertMaterial({vertexColors:true});
    if(walk)m.onBeforeCompile=sh=>{sh.uniforms.uT=U.uT;sh.vertexShader='uniform float uT;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
#ifdef USE_INSTANCING
 { vec3 ip=instanceMatrix[3].xyz;float ph=uT*6.6+fract(sin(dot(ip.xz,vec2(12.9898,78.233)))*43758.5)*.6+(fract(ip.x*.37)>.5?3.14159:0.);
   float leg=max(0.,.88-transformed.y)/.88,side=transformed.x<0.?1.:-1.;transformed.z+=sin(ph)*side*leg*.32;
   float arm=step(.95,transformed.y)*step(transformed.y,1.45)*step(.27,abs(transformed.x));transformed.z-=sin(ph)*side*arm*.1;transformed.y+=abs(cos(ph))*.03; }
#endif`);};
    m.customProgramCacheKey=()=>'rab-traffic'+(walk?'-walk':'');mats.push(m);return m;}
  const loaded=(root.document&&T.GLTFLoader?fetch((o.models||BASE)+'index.json').then(r=>r.ok?r.json():Promise.reject(new Error('no traffic models'))).then(idx=>{
      const tex=new T.TextureLoader().load((o.models||BASE)+idx.picture);texRef=tex;tex.flipY=false;if(T.sRGBEncoding)tex.encoding=T.sRGBEncoding;
      const L=new T.GLTFLoader();return Promise.all(Object.keys(idx.models).map(k=>new Promise(ok=>L.load((o.models||BASE)+idx.models[k].file,g=>{g.scene.updateMatrixWorld(true);
        g.scene.traverse(n=>{if(!n.isMesh)return;const nm=n.name.replace(/_\d+$/,''),part=nm===k?0:nm===k+'_lod1'?1:nm===k+'_lod2'?2:-1;if(part<0)return;const gg=n.geometry.clone();gg.applyMatrix4(n.matrixWorld);(geos[k]||(geos[k]=[]))[part]=gg;});ok();},undefined,()=>ok()))))
        .then(()=>{const no=KINDS.filter(k=>geos[k]&&!geos[k][2]);if(no.length&&DET())DET().note('traffic: '+no.length+' of '+KINDS.length+' kinds have no _lod2 yet; their far copy stands in');
          for(const m of mats)m.map=tex;tex.needsUpdate=true;mats.forEach(m=>{m.needsUpdate=true;});ready=true;
          /* every kind's draws made now, empty: the scene holds the same things whatever passes by */
          for(const k of KINDS)for(const lod of [0,1,2]){const M=meshFor(k,lod,k==='marcher'?512:64);if(M)M.count=0;}});}):Promise.resolve()).catch(e=>{console.warn('Traffic:',e.message);});
  const walkM=material(true),plainM=material(false);
  function meshFor(k,lod,n){const key=k+lod;let m=meshes[key];const g=geos[k]&&geos[k][lod];if(!g)return null;
    if(!m||m.userData.cap<n){let cap=m?m.userData.cap:32;while(cap<n)cap*=2;if(m){group.remove(m);}m=new T.InstancedMesh(g,k==='marcher'&&lod===0?walkM:plainM,cap);m.userData.cap=cap;m.frustumCulled=false;m.name='rab-traffic-'+k+'-'+lod;group.add(m);meshes[key]=m;}
    return m;}
  /* the copy drawn: by the thing's size on the screen; its near copy within R.near at the normal view (60 degrees, 1080
     lines), as before. lv: the level last frame, kept for each mover (and each man of a column), so it does not flicker */
  const RD=DET(),detail=()=>o.detail||(RD?RD.page():null),T60=Math.tan(Math.PI/6),ball={},held=new WeakMap();
  const ballOf=k=>{if(ball[k])return ball[k];const g=geos[k]&&geos[k][0];if(!g)return 3;if(!g.boundingSphere)g.computeBoundingSphere();return ball[k]=g.boundingSphere.radius||3;};
  const slotOf=(k,lv)=>{const g=geos[k]||[];return RD?Math.max(0,RD.fallback([g[0],g[1],g[2]],lv)):lv?1:0;};
  function levelOf(camera,k,d,near,key,i){const D=detail();if(!D||!RD)return d<near?0:1;const b=ballOf(k),px=RD.pixelsAt(camera,d,b,D.height),ref=b*1080/(near*T60);
    let h=held.get(key);if(!h){h=[];held.set(key,h);}const lv=D.level(px,h[i],{bias:ref/RD.SIZES.lod0});h[i]=lv;return slotOf(k,lv);}
  const mt=new T.Matrix4(),q=new T.Quaternion(),Y=new T.Vector3(0,1,0),pv=new T.Vector3(),sv=new T.Vector3(1,1,1);
  let smokeT=0,stats={drawn:0,draws:0,men:0,shells:0};
  function update(camera,dt){U.uT.value+=dt||0;const R=RANGE[Q()]||RANGE.high,cx=camera.position.x,cy=camera.position.y,cz=camera.position.z,lists={};
    const put=(k,lod,x,y,h,lift)=>{const z=-y,g=(lift==='water'?H(x,z)-.35:G(x,z)+(lift||.3));pv.set(x,g,z);q.setFromAxisAngle(Y,-h*Math.PI/180);mt.compose(pv,q,sv);(lists[k+lod]||(lists[k+lod]={k,lod,a:[]})).a.push(mt.toArray());};
    smokeT+=dt||0;const puffNow=smokeT>.22;if(puffNow)smokeT=0;let drawn=0,men=0;
    const night=o.night?o.night():0,dusty=o.dusty?o.dusty():0;
    /* a lamp: a small glow ahead of a vehicle, two for a lorry or a car, one on an engine's front; dust behind on a track */
    const lamps=(m,d,ahead,side,h)=>{if(night<.3||!fx||d>3500)return;const a=m.heading*Math.PI/180,fx0=Math.sin(a),fy0=Math.cos(a),rx=fy0,ry=-fx0;
      for(const sd of side){const x=m.x+fx0*ahead+rx*sd,y=m.y+fy0*ahead+ry*sd;fx.glow(new T.Vector3(x,G(x,-y)+h,-y),{life:.08,size:d<600?.9:1.6+d/1500,col:[1,.86,.6],alpha:Math.min(1,night)*.9});}};
    const dust=(m,d,back)=>{if(!fx||!puffNow||dusty<.2||d>1800||!m.path||m.held||m.dwell>0)return;if(m.on!=='lane'&&m.on!=='farmlane')return;const a=m.heading*Math.PI/180,x=m.x-Math.sin(a)*back,y=m.y-Math.cos(a)*back;
      fx.puff(new T.Vector3(x,G(x,-y)+.8,-y),{life:3.5,size:1.4,to:6,col:[.62,.55,.44],alpha:.35*dusty,rise:.5,drag:.6});};
    /* how far off, the camera's height over the ground counted */
    const far3=(x,y,dh)=>{const up=Math.max(0,cy-G(x,-y)-(dh||0));return Math.hypot(x-cx,-y-cz,up);};
    for(const m of S.movers){const d=Math.hypot(m.x-cx,-m.y-cz);if(d>R.far)continue;const d3=far3(m.x,m.y),lod=m.kind==='column'||m.kind==='train'?0:levelOf(camera,m.kind,d3,R.near,m,0);
      if(m.kind==='column'){if(d>R.men+200)continue;let i=0;for(const p of S.column(m)){const dd=Math.hypot(p.x-cx,-p.y-cz);i++;if(dd>R.men)continue;put('marcher',levelOf(camera,'marcher',far3(p.x,p.y),R.men*.45,m,i),p.x,p.y,p.heading,.25);men++;}drawn++;continue;}
      if(m.kind==='train'){const parts=S.train(m);let i=0;for(const p of parts)put(p.kind,levelOf(camera,p.kind,d3,R.near,m,i++),p.x,p.y,p.heading,.5);drawn+=parts.length;lamps(m,d,5.3,[0],1.9);
        if(fx&&puffNow&&d<3000&&m.path){const a=m.heading*Math.PI/180,x=m.x+Math.sin(a)*4.2,y=m.y+Math.cos(a)*4.2;fx.puff(new T.Vector3(x,G(x,-y)+4.6,-y),{life:5,size:1.4,to:7,col:[.82,.82,.84],alpha:.55,rise:2.2,drag:.4});}continue;}
      put(m.kind,lod,m.x,m.y,m.heading,m.kind==='barge'?'water':.3);drawn++;
      if(m.kind==='lorry')lamps(m,d,3.5,[-.7,.7],1.0);else if(m.kind==='staff-car')lamps(m,d,2.35,[-.55,.55],.85);else if(m.kind==='barge')lamps(m,d,-8,[0],2.9);
      if(m.kind==='lorry'||m.kind==='cart'||m.kind==='staff-car')dust(m,d,m.kind==='cart'?3:3.6);}
    let draws=0;for(const k of KINDS)for(const lod of [0,1,2]){const L=lists[k+lod],mesh=meshes[k+lod];if(!L){if(mesh)mesh.count=0;continue;}if(!ready)continue;const M=meshFor(k,lod,L.a.length);if(!M)continue;
      L.a.forEach((a,i)=>M.instanceMatrix.array.set(a,i*16));M.count=L.a.length;M.instanceMatrix.needsUpdate=true;draws++;}
    /* the guns firing and the shells bursting, near enough to see */
    let sh=0;if(fx){const t=S.time;for(const s of S.shells){if(s.fired>t-(dt||0)-1e-6&&Math.hypot(s.gun.x-cx,-s.gun.y-cz)<9000){const p=new T.Vector3(s.gun.x,H(s.gun.x,-s.gun.y)+2,-s.gun.y);fx.flash(p,4);fx.puff(p,{life:3,size:2,to:8,col:[.75,.74,.72],alpha:.45,rise:1.2});}}
      for(const s of S.landed){const d=Math.hypot(s.at.x-cx,-s.at.y-cz);if(d>8000)continue;sh++;const p=new T.Vector3(s.at.x,H(s.at.x,-s.at.y)+1,-s.at.y);fx.explode(p,d<2500);
        for(let i=0;i<3;i++)fx.puff(p.clone().add(new T.Vector3((i-1)*2,i*3,0)),{life:7+i*2,size:4,to:16,col:[.32,.29,.26],alpha:.6,rise:2.5,drag:.3});
        if(o.crater&&d<4000)o.crater(s.at.x,s.at.y,2.5+2.5*Math.abs(Math.sin(s.at.x*.37+s.at.y*.11)),false);   /* not kept: the guns fire every flight */}}
    stats={drawn,draws,men,shells:sh};}
  function dispose(){for(const k in meshes){group.remove(meshes[k]);meshes[k].dispose&&meshes[k].dispose();}for(const k in geos)for(const g of geos[k])g&&g.dispose();for(const m of mats)m.dispose();if(texRef)texRef.dispose();}
  return {group,update,dispose,get loaded(){return loaded;},stats:()=>stats};}
const api={create,KINDS,RANGE};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyTraffic=api;
})(typeof window!=='undefined'?window:globalThis);
