/* Rabblings Engine: Aces of the Deep, the world seen: sea, sky, ships, aircraft, torpedoes and the blasts, from the
   bridge, the periscope or the binoculars. Our own code. Classic draws the game's own shapes (SIM/SHAPES.VOL, through
   aotd/aotdmodel.js) in the colours of the weather's palette, on a flat sea and a plain sky in the palette's own colours,
   as the original does (its own SEA.BMP over the sea and SKY.BMP round the sky); Rabblings draws the shared sea (sea/ocean.js) and sky (render/sky.js), and our own Sea models
   (deep/models) where we have one for that kind of ship, the game's own shape where we do not (aotd/ORIGINAL-VS-OURS.md).

     RabAotdView.create(THREE, canvas, {G, vol (SHAPES.VOL), pal (the weather's palette), ramps, rabblings, models: base path, seaPic, skyPic (SEA.BMP, SKY.BMP)})
       -> V: {frame(P, cam), resize(w, h), setLook(rabblings, pal), dispose()}
       cam: {mode: 'bridge' | 'scope' | 'uzo' | 'outside', look (radians off the bow), zoom, pitch}  */
(function(root){
'use strict';
const TAU=Math.PI*2;
const GLB={viic:'uboat-type-viic',ixc:'uboat-type-ixc',freighter:'ship-freighter',troopship:'ship-freighter',tanker:'ship-tanker',corvette:'ship-corvette-flower',sloop:'ship-corvette-flower',destroyer:'ship-destroyer',frigate:'ship-destroyer','patrol boat':'ship-trawler-armed'};
function create(THREE,canvas,o){o=o||{};const G=o.G,A=root.RabAotd,M=root.RabAotdModel;
  const renderer=new THREE.WebGLRenderer({canvas,antialias:false,preserveDrawingBuffer:true,alpha:true});renderer.setPixelRatio(1);if('outputEncoding' in renderer&&THREE.sRGBEncoding)renderer.outputEncoding=THREE.sRGBEncoding;   /* the shapes' colours are linear (aotdmodel.js), shown as the palette's own */
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,1.6,.5,40000);
  const amb=new THREE.AmbientLight(0xffffff,.55),sun=new THREE.DirectionalLight(0xffffff,.8);sun.position.set(.4,1,.3);scene.add(amb,sun);
  let rab=!!o.rabblings,pal=o.pal,sea=null,flat=null,sky=null;const models=new Map(),cache=new Map(),glb=new Map();
  const col=(r,g,b)=>new THREE.Color(r/255,g/255,b/255);
  /* the palette's own sky and sea: the colours the original paints them in clear weather, found again in whatever weather's
     palette is in use by their place in it (reading: the same places hold the sky and sea in every weather) */
  function near(p,rgb){let best=0,bd=1e9;for(let i=0;i<256;i++){const d=(p[i*4]-rgb[0])**2+(p[i*4+1]-rgb[1])**2+(p[i*4+2]-rgb[2])**2;if(d<bd){bd=d;best=i;}}return best;}
  const clearPal=o.clearPal||pal;const SKY=clearPal?near(clearPal,[73,166,215]):0,SEA_FAR=clearPal?near(clearPal,[32,109,130]):0,SEA_NEAR=clearPal?near(clearPal,[24,93,117]):0;
  const raw=i=>pal?col(pal[i*4],pal[i*4+1],pal[i*4+2]):col(80,120,150);   /* the background is not encoded by the renderer: kept as it is */
  const pc=i=>{const c=pal?col(pal[i*4],pal[i*4+1],pal[i*4+2]):col(80,120,150);return c.convertSRGBToLinear?c.convertSRGBToLinear():c;};   /* the palette is sRGB; the renderer works in linear */
  function look(){if(sea){sea.dispose();sea=null;}if(flat){scene.remove(flat);flat=null;}if(sky&&sky.dispose){sky.dispose();}sky=null;
    for(const m of models.values())scene.remove(m.g);models.clear();
    if(rab&&root.RabOcean){sea=root.RabOcean.create(THREE,scene,{quality:'low'});scene.background=col(150,180,205);scene.fog=new THREE.Fog(0xa8b8c4,2000,30000);
      if(root.RabSky)try{const grp=new THREE.Group();scene.add(grp);sky=root.RabSky.create({scene:grp,THREE},{hour:12,clouds:.3,seed:7});}catch(e){sky=null;}}
    else{scene.background=raw(SKY);scene.fog=new THREE.Fog(pc(SEA_FAR),800,18000);
      /* the original's own sea and sky (SIM/AOD.DYN SEA.BMP's first picture, 160 by 160, laid over the flat sea; SKY.BMP, 64 by
         160, round the sky) in the weather's palette when the page gives them (o.seaPic, o.skyPic); else the palette's own colours */
      const tex=(pic,rep)=>{if(!pic||!pal)return null;const d=new Uint8Array(pic.w*pic.h*4);for(let i=0;i<pic.w*pic.h;i++){const c=pic.px[i]*4;d[i*4]=pal[c];d[i*4+1]=pal[c+1];d[i*4+2]=pal[c+2];d[i*4+3]=255;}
        const T=new THREE.DataTexture(d,pic.w,pic.h,THREE.RGBAFormat);T.needsUpdate=true;T.magFilter=THREE.NearestFilter;T.minFilter=THREE.LinearFilter;if(THREE.sRGBEncoding)T.encoding=THREE.sRGBEncoding;
        if(rep){T.wrapS=T.wrapT=THREE.MirroredRepeatWrapping;   /* mirrored: SEA.BMP's rows do not meet at its wrap (128 at the top, 114 at the foot), and plain repeating drew a faint line every 64 m, one seen in the periscope (round 12) */
          T.repeat.set(rep,rep);T.generateMipmaps=true;T.minFilter=THREE.LinearMipmapLinearFilter;}T.flipY=false;return T;};
      const seaT=tex(o.seaPic,80000/(o.seaTileM||64)),skyT=tex(o.skyPic);
      const g=new THREE.PlaneGeometry(80000,80000,64,64);g.rotateX(-Math.PI/2);flat=   /* in 64 by 64 pieces: one quad drew a light seam along its diagonal (UVs in the thousands) */ new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:seaT?0xffffff:pc(SEA_NEAR),map:seaT||null,fog:true}));flat.userData.tex=!!seaT;scene.add(flat);
      if(skyT){const sg=new THREE.SphereGeometry(30000,24,12,0,TAU,0,Math.PI/2);sky={mesh:new THREE.Mesh(sg,new THREE.MeshBasicMaterial({map:skyT,side:THREE.BackSide,fog:false,depthWrite:false})),dispose(){scene.remove(this.mesh);}};sky.mesh.renderOrder=-1;scene.add(sky.mesh);}}}
  look();
  function shapeModel(n){const name=(G.shapes[n]||'')+'.dts';if(cache.has(name))return cache.get(name).clone();let g=null;
    try{const b=o.vol&&o.vol.get(name);if(b){g=M.build(THREE,A.shape(b),{pal,ramps:o.ramps,baked:true});}}catch(e){g=null;}
    if(!g){g=new THREE.Mesh(new THREE.BoxGeometry(8,6,60),new THREE.MeshLambertMaterial({color:0x555555}));}
    cache.set(name,g);return g.clone();}
  function rabModel(kind,fallback){const f=GLB[kind];if(!f||!THREE.GLTFLoader)return null;if(!glb.has(f)){glb.set(f,null);new THREE.GLTFLoader().load((o.models||'../deep/models/')+f+'.glb',gl=>{gl.scene.traverse(q=>{if(/^(collision|walk)$/.test(q.name))q.visible=false;});glb.set(f,gl.scene);},undefined,()=>{});}const s=glb.get(f);return s?s.clone():null;}
  function modelFor(key,spec,kind){let m=models.get(key);if(m&&m.rab===rab&&!(m.wait&&glb.get(GLB[kind])))return m;if(m)scene.remove(m.g);
    let g=rab?rabModel(kind):null,wait=false;if(rab&&!g&&GLB[kind]){wait=true;}if(!g)g=shapeModel(spec.shape);
    /* our models are made to the ship's length; the game's to its own: either is drawn at the length the tables give */
    const bb=new THREE.Box3().setFromObject(g),len=Math.max(1,bb.max.z-bb.min.z),k=(spec.length||len)/len;g.scale.setScalar(k);
    /* our model's own eyes (eye_bridge, eye_uzo, eye_periscope: the model's bow is -z), at the model's length scale: metres forward, up, to starboard */
    let eyes=null;if(rab&&!wait){eyes={};for(const nm of ['bridge','uzo','periscope']){const q=g.getObjectByName('eye_'+nm);if(q)eyes[nm]={fwd:-q.position.z*k,up:q.position.y*k,side:q.position.x*k};}}
    const wrap=new THREE.Group();wrap.add(g);wrap.rotation.order='YXZ';scene.add(wrap);m={g:wrap,rab,wait,eyes};models.set(key,m);return m;}
  const torps=[],splashes=[];
  const splashGeo=new THREE.CylinderGeometry(4,9,1,8,1,true),splashMat=new THREE.MeshBasicMaterial({color:0xe8f0f4,transparent:true,opacity:.85,side:THREE.DoubleSide,fog:true});
  let ownEyes=null;
  function frame(P,cam){const W=P.world,B=W.boat,seen=new Set();const t=W.time;
    if(sea){sea.waves(W.W);}
    for(const s of W.ships){if(s.gone)continue;const m=modelFor(s.id,s.spec,s.spec.cls||s.kind);seen.add(s.id);
      m.g.position.set(s.x,-(s.extraDraft||0)*.6+(s.heave||0),s.z);m.g.rotation.set(-(s.pitch||0)+(s.trim||0),-s.heading,(s.roll||0)+(s.list||0));}
    for(const p of W.planes){const key='plane:'+p.id;const spec=G.planes.find(q=>q.name===p.name)||{shape:27,length:18};const m=modelFor(key,spec,'plane');seen.add(key);m.g.position.set(p.x,p.alt,p.z);m.g.rotation.set(0,-p.heading,0);}
    /* the own boat, seen from outside or from her bridge */
    {const key='own';const spec={shape:[43,43,44,44,44,45,45][P.type]||44,length:B.spec.length};const m=modelFor(key,spec,P.type>=5?'ixc':'viic');ownEyes=m.eyes;seen.add(key);m.g.position.set(B.x,-(B.depth-B.spec.draft)+(B.heave||0),B.z);m.g.rotation.set(-(B.pitch||0),-B.heading,B.roll||0);m.g.visible=cam.mode==='outside'||cam.mode==='bridge';}
    for(const [k,m] of models)if(!seen.has(k)){scene.remove(m.g);models.delete(k);}
    /* torpedoes' trails, and the blasts of shells, charges and hits as columns of spray */
    let ti=0;for(const tp of W.torps){if(tp.done)continue;let m=torps[ti];if(!m){m=new THREE.Mesh(new THREE.BoxGeometry(1.2,.3,30),new THREE.MeshBasicMaterial({color:0xd8ecf0,transparent:true,opacity:tp.wake?.8:.15}));scene.add(m);torps.push(m);}
      m.visible=true;m.position.set(tp.x-Math.sin(tp.heading)*15,.05,tp.z+Math.cos(tp.heading)*15);m.rotation.set(0,-tp.heading,0);ti++;}
    for(;ti<torps.length;ti++)torps[ti].visible=false;
    for(const e of W.events){if(e._v)continue;e._v=1;if(/^(hit|depthcharge|gun|shell hit|dud)$/.test(e.type)){const m=new THREE.Mesh(splashGeo,splashMat);m.position.set(e.x,0,e.z);m.userData={t0:t,big:e.type==='hit'?3:e.type==='depthcharge'?2:e.type==='gun'?.6:1};scene.add(m);splashes.push(m);}}
    for(let i=splashes.length-1;i>=0;i--){const m=splashes[i],a=t-m.userData.t0;if(a>8||a<0){scene.remove(m);splashes.splice(i,1);continue;}const h=Math.sin(Math.min(1,a/4)*Math.PI)*12*m.userData.big;m.scale.set(m.userData.big,Math.max(.01,h),m.userData.big);m.position.y=h/2;}
    /* the eye */
    const head=B.heading+(cam.look||0);let eyeY=(cam.mode==='bridge'?(rab?8.5:5):5.5)-(B.depth-B.spec.draft),fov=55;   /* the bridge: Classic two metres over the deck, the foredeck filling the screen's foot as the original's (seen in DOSBox); Rabblings above the tower's rim */
    if(cam.mode==='scope'){eyeY=B.surfaced?7:B.scope.up?Math.max(.4,B.scope.height):-2;fov=cam.zoom>3?7:28;}else if(cam.mode==='uzo'){fov=7.5;}
    if(cam.mode==='camera'){/* the torpedo camera: behind the last torpedo running, else behind the boat */const tp=[...W.torps].reverse().find(t=>!t.done),fx=tp?tp.x:B.x,fz=tp?tp.z:B.z,hd=tp?tp.heading:B.heading;
      camera.position.set(fx-Math.sin(hd)*30,4,fz+Math.cos(hd)*30);camera.lookAt(fx+Math.sin(hd)*200,0,fz-Math.cos(hd)*200);}
    else if(cam.mode==='outside'){const d=B.spec.length*1.4;camera.position.set(B.x-Math.sin(head)*d,18,B.z+Math.cos(head)*d);camera.lookAt(B.x,0,B.z);}
    else{/* Rabblings: the bridge and UZO from the model's own eyes, the periscope along the boat at its eye (its height the game's own); else today's figures */
      let fwd=cam.mode==='bridge'?4:-2,side=0;const E=rab&&ownEyes&&ownEyes[cam.mode==='scope'?'periscope':cam.mode];
      if(E){fwd=E.fwd;if(cam.mode!=='scope'){eyeY=E.up-(B.depth-B.spec.draft);side=E.side;}}
      const sx=Math.cos(B.heading),sz=Math.sin(B.heading);
      camera.position.set(B.x+Math.sin(B.heading)*fwd+sx*side,eyeY+(B.heave||0)*.5,B.z-Math.cos(B.heading)*fwd+sz*side);camera.rotation.order='YXZ';camera.rotation.set((cam.pitch||0)+(cam.mode==='bridge'&&rab?-.04:0),-head,cam.mode==='scope'?0:(B.roll||0)*.5);}
    if(cam.full&&camera.aspect<1)fov=Math.min(100,2*Math.atan(Math.tan(fov*Math.PI/360)*.8/camera.aspect)*180/Math.PI);   /* a tall screen: most of the width kept */
    camera.fov=fov;
    /* Classic: the horizon where the original's lies on each station's screen (as seen in DOSBox: the periscope's at about 83 of 200, a little under the cross, the UZO's at 93, the bridge's at 99) */
    camera.clearViewOffset();camera.updateProjectionMatrix();
    {const C=!rab&&!cam.full&&{scope:83,uzo:93,bridge:99}[cam.mode];if(C)camera.projectionMatrix.elements[9]=2*C/200-1;camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();}   /* the frustum shifted (setViewOffset drew a seam band) */

    if(sea){sea.update(camera,t,1/30,{sun:[.4,.8,.3],light:P.light?P.light:1});}
    if(flat){flat.position.set(camera.position.x,0,camera.position.z);}
    const L=W.light?W.light():1,dim=Math.max(.08,L);amb.intensity=.55*dim;sun.intensity=.8*dim;
    if(!rab){scene.background=raw(SKY).multiplyScalar(Math.max(.05,L));scene.fog.color=pc(SEA_FAR).multiplyScalar(Math.max(.05,L));if(flat)flat.material.color=flat.userData.tex?new THREE.Color(1,1,1).multiplyScalar(Math.max(.05,L)):pc(SEA_NEAR).multiplyScalar(Math.max(.05,L));
      if(sky&&sky.mesh){sky.mesh.position.set(camera.position.x,0,camera.position.z);sky.mesh.material.color.setScalar(Math.max(.05,L));}}
    renderer.render(scene,camera);}
  /* the vehicle preview's model, turning (the menus' VEHICLE screen): the game's own shape by its name, on its own */
  const pv={scene:new THREE.Scene(),name:null,g:null,cam:new THREE.PerspectiveCamera(30,3.2,1,5000)};pv.scene.add(new THREE.AmbientLight(0xffffff,.6));{const l=new THREE.DirectionalLight(0xffffff,.8);l.position.set(.5,1,.4);pv.scene.add(l);}
  function preview(name,t,back,vw){if(pv.name!==name){if(pv.g)pv.scene.remove(pv.g);pv.g=null;pv.name=name;let g=null;try{const b=o.vol&&o.vol.get(name+'.dts');if(b)g=M.build(THREE,A.shape(b),{pal:o.clearPal||pal,ramps:o.ramps,baked:true,bright:true});}catch(e){g=null;}
      if(g){const bb=new THREE.Box3().setFromObject(g),c=bb.getCenter(new THREE.Vector3()),sz=bb.getSize(new THREE.Vector3());g.position.sub(c);pv.g=new THREE.Group();pv.g.add(g);pv.g.userData.r=Math.max(sz.x,sz.y,sz.z);pv.scene.add(pv.g);}}
    pv.scene.background=back||o.previewBack||new THREE.Color(0x30343c);   /* back: the screen itself with the original's own ground (SHELL VPBACK.BMP) in the window, from the page */if(pv.g){/* as the original's (seen in DOSBox): broadside, the bow to the right, to the scale of the screen's 100 m bar (287 pixels), its middle 32 pixels over the screen's; the pad turns it, + and - bring it near and far */
      vw=vw||{yaw:0,pitch:0,zoom:1};pv.g.rotation.set(vw.pitch||0,vw.yaw||0,0,'YXZ');pv.cam.fov=30;const h0=320/camera.aspect,f=h0/2/Math.tan(15*Math.PI/180),D=f*100/287/(vw.zoom||1),el=8*Math.PI/180;   /* f in the screen's columns (its 320 across) */
      pv.cam.position.set(D*Math.cos(el),D*Math.sin(el),0);pv.cam.lookAt(0,0,0);const h=320/camera.aspect;pv.cam.setViewOffset(320,h,0,h/2-52*h/200,320,h);}
    pv.cam.aspect=camera.aspect;pv.cam.updateProjectionMatrix();renderer.render(pv.scene,pv.cam);return !!pv.g;}
  return {frame,preview,renderer,scene,camera,resize(w,h){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();},
    setLook(r,p){rab=!!r;if(p)pal=p;cache.clear();look();},get rabblings(){return rab;}};}
const api={create,GLB};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAotdView=api;
})(typeof window!=='undefined'?window:globalThis);
