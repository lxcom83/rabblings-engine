/* Rabblings Engine: Red Baron 3D, how the ground and the sky look. Our own code and our own made-up textures.

   Classic is the game as it was: its own ground pictures, plain light, a plain sky and the fog the page sets.
   Rabblings (the engine's Classic / Rabblings setting, ui/options.js, kept as 'rabblings.redbaron3d.how'):
     Ground  fine grain over the game's pictures near the plane (a noise texture made here, at three sizes), a little
             more colour, and soft cloud shadows that drift
     Sky     the engine's sky (render/sky.js: a sun, a gradient and drifting clouds), sunlight from where that sun
             stands so hills are lit on one side and dark on the other, haze that thickens to the horizon in the
             sky's own colour, and plain land carrying on beyond the map's edge

     Dials   our own dial faces and needles in the cockpit, on our own panel board, rim and sides (rbpit.js)
     Rooms   painted rooms and papers: the menu rooms' backdrops and the medal case (rbrooms.js), the hangar's back, the
             squadron office, map and letter paper, how he came down (rbmain.js, rbcareerui.js, the page's styles);
             Medals: our own medals and rank badges (rbcareerui.js)
     Title   our four opening paintings, in place of the game's opening film, then our painted title in place of the
             game's own (rbshell.js); Original shows the game's own title alone. One or the other, never both
     RabRBLook.watch(fn)           fn(set) on every change to the look; gives back a function that stops it
     Ground  also lays our ploughed field (art/field-ploughed.jpg) over the bare brown land near the plane, and our own
             seasons' ground (rbground.js) over the game's own for autumn, winter and spring
     Start (on the field or in the air) is not the look's: it is a realism choice, on the menu's Realism tab (rbmain.js)
     New art is ours (redbaron/art/README.md); each set joins one of these options, and Classic shows the game's own.

     RabRBLook.how                 the setting: how.mode() 'c' | 'r' | 'mix', how.all('c' | 'r'), how.choose('ground' | 'sky', 'c' | 'r')
     Planes  our own models for the types we have (rbmodels.js); the rest the same shapes and paint lit per pixel, a sheen on fabric and metal, smooth pictures, a soft shadow on the
             ground under a plane flying low, and the propeller a blurred disc at speed (rbmodel.js shine, flight/fx.js)
     Effects fire and black smoke behind a plane going down, smoke from a damaged engine, glowing flashes and sparks
             (flight/fx.js); Classic keeps small flashes, sparks and a burst where a plane comes down, and the fight's own puffs

     RabRBLook.frame(renderer, scene, camera, land, {objects, fight, paused})   the page calls this once a frame, before
                                   drawing: land is the ground on show (flight/land.js) or null in the hangar. It keeps the
                                   ground's pieces and the ground objects (at their detail for the distance) up with the
                                   camera and puts the look on; with null it gives the page its own lights back.
     RabRBLook.quality             'high' | 'low', the flight bar's Quality button (kept): Low draws one pixel to the
                                   screen's pixel (High up to two, 1.5 on phones), the planes' light per vertex and no
                                   shadows under them. Phones start on Low.
   The parts that are no one game's (the noise, the sky's light and haze, the land beyond the edge, Quality, the Look
   button) are flight/look.js, shared with Aces Over Europe. */
(function(root){
'use strict';
const OPTS=[{k:'ground',start:'r',name:'Ground',c:'Original',r:'Detailed',why:'Fine grain and drifting cloud shadows over the game\'s own ground pictures, and our own ground for autumn, winter and spring.'},
            {k:'sky',start:'r',name:'Sky',c:'Plain',r:'Sun and clouds',why:'A sun, clouds and sunlit hills, with haze that thickens to the horizon.'},
            {k:'planes',start:'r',name:'Planes',c:'Original',r:'New models',why:'Our own detailed models for the types we have made, in their first paint. Other planes, and a squadron\'s own paint, keep the game\'s shapes with smooth light and sheen. Soft shadows below them all and a blurred propeller.'},
            {k:'effects',start:'r',name:'Effects',c:'Plain',r:'Fire and smoke',why:'Burning planes trail fire and smoke, damaged engines smoke, the guns flash.'},
            {k:'cockpit',start:'r',name:'Cockpit',c:'Original',r:'Smooth',why:'The cockpit\'s pictures enlarged four times and smoothed, sharp up close.'},
            {k:'dials',start:'r',name:'Dials',c:'Original',r:'Brass',why:'Our own brass-rimmed dial faces and needles in place of the game\'s, each where the game puts it and at its size, set in our own panel board of wood or metal with a leather rim. A dial we have not drawn yet stays the game\'s.'},
            {k:'screens',start:'r',name:'Title',c:'Original',r:'Painted',why:'Four painted opening pictures in place of the game\'s opening film, and a painted title picture in place of the game\'s own.'},
            {k:'rooms',start:'r',name:'Rooms',c:'Plain',r:'Painted',why:'Painted rooms and papers: the menu rooms and the medal case, the hangar behind the aircraft, the squadron office, map paper under the brief, letter paper, and a picture of how a pilot came down.'},
            {k:'medals',start:'r',name:'Medals',c:'Names',r:'Pictures',why:'Our own drawn medals and rank badges beside their names on the career\'s screens.'},
            {k:'fade',start:'r',name:'Sound fade',c:'Original',r:'Smooth',why:'Sounds fade away steadily with distance. The original\'s rule lets a quiet sound die out part-way and grow loud again near the edge of its range, so a far engine can sound as near as a close one.'}];
const FL=root.RabFlyLook||require('../flight/look.js');
let HOW=null,dirty=true,BTN=null;const WATCH=[];   /* told of every change to the look (rbshell.js: the title shown changes with it) */const label=()=>{if(BTN)BTN.label();};
const forced=(()=>{try{return new URLSearchParams(root.location.search).get('look');}catch(e){return null;}})();
const rooms=set=>{if(root.document&&document.body)document.body.classList.toggle('rbrooms',!!set&&set.rooms==='r');};   /* the page's painted papers (index.html's styles) */
if(root.RabOptions&&root.RabOptions.game){HOW=root.RabOptions.game('redbaron3d',OPTS,set=>{dirty=true;label();rooms(set);for(const f of WATCH.slice())try{f(set);}catch(e){console.warn(e);}});if(forced==='r'||forced==='c')HOW.all(forced);}
const on=k=>!!(HOW&&HOW.get(k));
const HOUR=9.2,CLOUDS=.34,HAZE=.000042,FAR_R=52000;

const detail=FL.detail;
const DAY=()=>root.RabFlyDay||(typeof require!=='undefined'?(()=>{try{return require('../flight/daylight.js');}catch(e){return null;}})():null);
const ART=root.RabFlyArt||(typeof require!=='undefined'?require('../flight/art.js'):null);

/* the ground's Rabblings material: the same lit atlas, with grain, colour and cloud shadows worked into its colour */
function groundMaterial(THREE,land,U,CAM){const m=new THREE.MeshLambertMaterial({map:land.atlas.texture});
  /* the shared countryside (world/country.js, flight/country.js) on the game's open land and fields: a trial, only on the
     Rabblings side's Ground and only when asked for (?gfx=country): see COUNTRY below */
  const FK=land.front||null;   /* the living front (FRONT below) */
  const CO=COUNTRY(THREE,land);if(CO)m.defines=Object.assign({},CO.defines());
  const art=ART&&root.document?ART.textures(THREE):null,AON={value:art&&art.ready?1:0};if(art)art.onReady(()=>{AON.value=1;});
  m.onBeforeCompile=sh=>{sh.uniforms.uDet={value:detail(THREE)};sh.uniforms.uRab=U;sh.uniforms.uCam=CAM;   /* three.js does not give this kind of material the camera's place, so it has its own */
    sh.uniforms.uArtOn=AON;const GX=root.RabFlyGfx,FON=!!(GX&&GX.on('fields'));sh.uniforms.uKind={value:land.kinds||null};sh.uniforms.uKindM={value:new THREE.Vector4(land.ground?1/land.ground.cell:0,land.ground?land.ground.n:1,land.ground?land.ground.nd:1,land.kinds&&FON?1:0)};sh.uniforms.uSunG=SUNG;sh.uniforms.uArtMud0={value:art?art.mud:null};U.kindM=sh.uniforms.uKindM;const C=k=>({value:new THREE.Vector3(...(ART?ART.MEAN[k]:[.5,.5,.5]))});
    for(const k of ['Grass','Fields','Forest','Mud','Water','Grain'])sh.uniforms['uArt'+k]={value:art?art[k.toLowerCase()]:null};
    for(const k of ['Grass','Fields','Forest','Mud','Water'])sh.uniforms['uM'+k]=C(k.toLowerCase());
    {const F=plough(THREE);if(F)F.onReady(t=>{sh.uniforms.uArtMud.value=t;sh.uniforms.uMMud.value.set(...PLOUGH_MEAN);});}   /* bare brown land: our ploughed field */
    if(CO)Object.assign(sh.uniforms,CO.uniforms,CO.ground);
    if(FK)Object.assign(sh.uniforms,FK.ground,FK.cut.uniforms,{uFGrass:{value:land.frontGrass}});
    sh.vertexShader='varying vec3 vWp;\n'+sh.vertexShader.replace('#include <fog_vertex>','#include <fog_vertex>\n vWp=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader='varying vec3 vWp;uniform sampler2D uDet;uniform vec4 uRab;uniform vec3 uCam;uniform float uArtOn;\nuniform sampler2D uArtGrass,uArtFields,uArtForest,uArtMud,uArtWater,uArtGrain;uniform vec3 uMGrass,uMFields,uMForest,uMMud,uMWater;\n'+(CO?'uniform sampler2D uWt;uniform vec4 uMap;uniform float uCell;\n'+CO.glsl+'\n':'')+(GFXF()?root.RabFlyGfx.fieldsGLSL+'\n':'')+(FK?'uniform sampler2D uFGrass;\n'+FK.cut.glsl+'\n'+FK.glsl+'\n':'')+(ART?(GFXF()?ART.groundGLSL.replace('rabNT(uArtGrass,p/42.)','rabNT(uArtGrass,p/7.)').replace('rabNT(uArtMud,p/140.)','rabMud(p)'):ART.groundGLSL):'vec3 rabArt(vec3 c,vec2 p,float d,float t){return c;}')+'\n'+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 {float dist=length(vWp-uCam),near=1.-smoothstep(200.,1600.,dist),mid=1.-smoothstep(2500.,11000.,dist);
  vec3 a=texture2D(uDet,vWp.xz*.0083).rgb,c=texture2D(uDet,vWp.zx*.00047).rgb;
  vec3 col=diffuseColor.rgb;${FK?'if(rabCut(vWp)>.5)discard;col=rabFrontGame(col,vWp.xz,uFGrass,'+land.ground.cell.toFixed(3)+');':''}if(uArtOn>.5)col=rabArt(col,vWp.xz,dist,uRab.w);${FK?'col=rabFront(col,vWp.xz,dist,uDet);':''}${CO?'if(uArtOn>.5){vec2 mp=vec2(vWp.x,-vWp.z);col=rabCountry(col,col,mp,dist,mp/uMap.zw,vec3(0.,1.,0.));}':GFXF()?'if(uArtOn>.5)col=rabFields(col,vWp.xz,dist);':''}float lum=dot(col,vec3(.3,.59,.11)),g=(a.r-.5)*.6*mid+(c.b-.5)*.3;
  if(near>.01){vec3 b=texture2D(uDet,vec2(vWp.x*.0331+vWp.z*.0191,vWp.z*.0331-vWp.x*.0191)+a.gb*.22).rgb;g+=(b.g-.5)*1.05*near;col*=1.-smoothstep(.6,.76,b.r)*.16*near;}
  col=mix(vec3(lum),col,1.08)*(1.+g*(1.1-.5*lum));
  float cs=smoothstep(.5,.68,texture2D(uDet,(vWp.xz+uRab.xy)*.000083).r);col*=1.-cs*uRab.z;
  diffuseColor.rgb=max(col,vec3(0.));}`);};
  m.customProgramCacheKey=()=>'rb-ground-rab-art'+(FK?'-front':'')+(CO?'-country':GFXF()?'-fields':'');m.userData.art=AON;m.userData.artReady=()=>!!(art&&art.ready);return m;}

/* our ploughed field (redbaron/art/field-ploughed.jpg) for the ground's bare brown land, in place of the shared mud picture */
const ART_DIR=(()=>{try{const x=root.document&&[...document.scripts].find(s=>/rblook\.js/.test(s.src));if(x)return x.src.replace(/[^/]*$/,'')+'art/';}catch(e){}return 'art/';})();
const PLOUGH_MEAN=[81/255,67/255,52/255];let PL_T=null;
function plough(THREE){if(PL_T)return PL_T;if(!root.document||!THREE.TextureLoader)return null;const fns=[];let t=null,ready=false;
  t=new THREE.TextureLoader().load(ART_DIR+'field-ploughed.jpg',()=>{ready=true;for(const f of fns.splice(0))f(t);});t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;if('encoding' in t&&THREE.sRGBEncoding)t.encoding=THREE.sRGBEncoding;
  PL_T={onReady(f){if(ready)f(t);else fns.push(f);},get ready(){return ready;},texture:t};return PL_T;}
const GFXF=()=>!!(root.RabFlyGfx&&root.RabFlyGfx.on('fields')),SUNG={value:null};
/* ?gfx=country: the shared countryside's fields, hedges, tracks, crops by the season and woods on the game's open land.
   Its scripts are fetched only then; until they are in, and in Classic, nothing changes */
const CWANT=()=>!!(root.RabFlyGfx&&root.RabFlyGfx.on('country'));
if(root.document&&CWANT()&&!root.RabFlyCountry){const B=(()=>{const x=[...document.scripts].find(q=>/rblook\.js/.test(q.src));return x?x.src.replace(/[^/]*$/,'')+'../':'../';})();
  let chain=Promise.resolve();for(const f of ['levels/level.js','levels/landgen.js','world/country.js','flight/country.js'])chain=chain.then(()=>new Promise(ok=>{if(f==='levels/level.js'&&root.RabLevel||f==='levels/landgen.js'&&root.RabLandGen)return ok();const sc=document.createElement('script');sc.src=B+f;sc.onload=sc.onerror=()=>ok();document.head.appendChild(sc);}));
  chain.then(()=>{for(const L of lands)if(L.rab&&!L.land.country){L.rab.dispose();L.rab=null;}dirty=true;});}
function COUNTRY(THREE,land){if(!CWANT()||!root.RabFlyCountry||!root.RabRBGround||!land.ground)return null;if(land.country)return land.country;
  try{const s=String(land.season||(land.ground&&land.ground.season)||'s')[0];land.country=root.RabFlyCountry.forGround(THREE,land.ground,root.RabRBGround.kindOf,{season:s==='f'?'autumn':s==='w'?'winter':'summer',era:'ww1',quality:()=>'high'});}catch(e){console.warn('No countryside:',e.message);land.country=null;}
  return land.country;}
/* the living front (rbfront.js reads where the map has it, flight/country.js front draws it): no man's land wandering along
   the game's own band, its trenches, wire and shell holes. Part of the Rabblings Ground; Classic shows the game's band */
function FRONT(THREE,land){if(land.front!==undefined)return land.front;const C=root.RabFlyCountry,F=root.RabRBFront,G=land.ground,Gd=root.RabRBGround;if(!C||!F||!Gd||!G||!root.RabCountry)return null;land.front=null;
  try{const R=F.read(G,Gd.kindOf);if(!R)return null;
    const g=G.picture('generic2.bmp')||G.picture('generic1.bmp');if(!g)return null;
    const t=new THREE.DataTexture(g.rgba,g.w,g.h,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;land.frontGrass=t;
    const s=String(land.season||(land.ground&&land.ground.season)||'s')[0],small=Math.min(root.innerWidth||1024,root.innerHeight||768)<700;
    const K=C.front(THREE,R.lines,{size:[G.n*G.cell,G.nd*G.cell],heightAt:land.heightAt,mask:R.mask,raw:true,ok:(x,y)=>!R.wet(x,y),season:s==='f'?'autumn':s==='w'?'winter':'summer',seed:1917,rules:F.RULES,
      quality:()=>QUALITY==='low'?'low':small?'medium':'high'});
    K.group.name='rab-front';land.group.add(K.group);land.front=K;}
  catch(e){console.warn('The front could not be laid out: '+e.message);}
  return land.front;}
const lands=[];let lastT=0;
const ATM=FL.atmosphere({hour:HOUR,clouds:CLOUDS,haze:HAZE,seed:7,wind:[.004,.0022],sun:1.25,ground:0x4a4636,ambient:.78,name:'rb-beyond'}),lightsOf=FL.lights,restore=scene=>ATM.restore(scene);

/* once a frame, before it is drawn: land is the ground on show (flight/land.js), or null in the hangar, where the page's own
   lights and fog are put back. Done between frames because a piece swapped while three.js is drawing is missing from that frame. */
function frame(renderer,scene,camera,land,extra){const THREE=root.THREE,now=(root.performance?performance.now():Date.now())/1000,dt=Math.min(.1,Math.max(0,now-(lastT||now)));lastT=now;
  {const want=on('cockpit')?QUALITY:'';for(const c of camera.children){const P=c.userData&&c.userData.rbPit;if(P&&c.userData.crispOn!==want){c.userData.crispOn=want;P.crisp(!!want,want==='low');}}}   /* on Low the cockpit's pictures are enlarged twice, not four times */
  const X=extra||{};pixels(renderer);planes(THREE,scene,land,dt,X,camera,renderer);
  for(let i=lands.length-1;i>=0;i--)if(!lands[i].land.group.parent){const L=lands.splice(i,1)[0];if(L.day)L.day.clear(scene);if(L.rab)L.rab.dispose();if(L.land.front){L.land.front.dispose();L.land.frontGrass.dispose();}SKY.dispose(L);}   /* a map thrown away: its Rabblings material goes too */
  if(!land||!land.group.parent||!land.group.visible){restore(scene);for(const L of lands)if(L.day)L.day.clear(scene);return;}
  let S=lands.find(L=>L.land===land);if(!S){S={land,classic:land.material,rab:null,U:{value:new THREE.Vector4(0,0,.3,0)},CAM:{value:new THREE.Vector3()},sky:null,far:null,state:''};lands.push(S);}
  S.renderer=renderer;if(GFXF()&&!land.kinds&&land.ground&&root.RabRBGround){if(!SUNG.value)SUNG.value=new THREE.Vector3(.5,.5,0);land.kinds=root.RabFlyGfx.kinds(THREE,land.ground,root.RabRBGround.kindOf);}
  if(SUNG.value){const {sun}=lightsOf(scene);if(sun){const p=sun.position,l=Math.hypot(p.x,p.z)||1,t=Math.max(.25,p.y/l);SUNG.value.set(p.x/l/t,p.z/l/t,0);}}
  const sky=on('sky'),ground=on('ground'),want=(sky?'s':'')+(ground?'g':'');
  ATM.keepFog(scene);
  if(want!==S.state||dirty){S.state=want;dirty=false;SKY.label();
    if(ground)FRONT(THREE,land);if(land.front)land.front.group.visible=ground;
    if(ground&&!S.rab)S.rab=groundMaterial(THREE,land,S.U,S.CAM);land.setMaterial(ground?S.rab:S.classic);
    if(sky)ATM.ensure(S,THREE,land);
    ATM.show(S,sky);
    if(!sky)restore(scene);}
  /* the mission's hour, weather and season (flight/daylight.js, from rbsim.js): the drawn sky set to the hour; by day the
     panorama (overcast in cloudy weather), at night and in the twilight the drawn sky with its moon and stars */
  const C=X.sim||null,DL=C&&DAY()?DAY().light(C):null;
  if(C&&S.sky){S.sky.hour=DAY().skyHour(C);S.sky.clouds=DAY().cover(C);}
  if(sky&&S.sky){const L=ATM.light(S,THREE,scene,dt);const force=DL?(DL.night>.02||DL.height<.18?null:C.weather>=3?'overcast':undefined):undefined;
    if(force===null){SKY.hide(S);S.sky.mesh.visible=true;}else SKY.apply(S,THREE,scene,camera,dt,force);}else SKY.hide(S);
  if(C&&DAY()){if(!S.day)S.day=DAY().create(THREE);S.day.apply(scene,camera,C,{classic:!sky,low:QUALITY==='low',sheet:sky?null:X.sheet||null});}else if(S.day)S.day.clear(scene);
  if(S.rab&&S.rab.userData.art)S.rab.userData.art.value=S.rab.userData.artReady()&&QUALITY!=='low'&&!(X.sim&&X.sim.ground!=='s')?1:0;   /* our ground pictures are left out on Low, for phones, and in autumn and winter (our summer grass over snow and leaves) */
  S.CAM.value.copy(camera.position);S.U.value.x+=dt*9;S.U.value.y+=dt*5;S.U.value.w+=dt;S.U.value.z=sky?.3:.2;
  const far=sky?FAR_R:scene.fog&&scene.fog.far?scene.fog.far:camera.far;land.update(camera,far);
  if(ground&&land.front){if(SUNG.value)land.front.ground.uFSun.value=SUNG.value.x;else{const {sun}=lightsOf(scene);if(sun)land.front.ground.uFSun.value=sun.position.x/(Math.hypot(sun.position.x,sun.position.z)||1);}
    land.front.update(camera,dt,renderer);}
  if(X.objects&&X.objects.userData.update)X.objects.userData.update(camera);}

/* the Rabblings sky pictures and the Sky button (Clear, Overcast, Evening): flight/art.js, shared by the flight games */
const SKY=ART&&ART.skyLook?ART.skyLook('redbaron3d',{on:()=>on('sky'),lights:lightsOf,quality:()=>QUALITY}):{get:()=>'clear',label(){},apply(){},hide(){},dispose(){}};
const art=(S,THREE,scene,camera,dt)=>SKY.apply(S,THREE,scene,camera,dt);

/* ---------- Quality: High or Low ---------- */
const QQ=FL.quality('redbaron3d');let QUALITY=QQ.get();
const pixels=renderer=>QQ.pixels(renderer);
function setQuality(q){QQ.set(q);QUALITY=QQ.get();if(BTN)BTN.qlabel();}

/* ---------- the planes and the effects ---------- */
let FX=null;const PL=new Map();let sunDir=[.4,.8,.3];
/* the planes on show: rbmodel.js marks each plane's group; they hang in the scene, or one level down (the hangar's stage, a page's wrapper) */
function planeGroups(scene){const out=[];const look=g=>{if(g.userData&&g.userData.rbPlane)out.push(g);};
  for(const c of scene.children){look(c);for(const d of c.children){look(d);if(d.children)for(const e of d.children)look(e);}}return out;}
function planes(THREE,scene,land,dt,X,camera,renderer){const shaded=on('planes'),rich=on('effects'),low=QUALITY==='low';
  if(!FX&&root.RabFlyFx)FX=root.RabFlyFx.create(THREE,scene,{max:2400});
  const {sun}=lightsOf(scene);if(sun){const p=sun.position,l=p.length()||1;sunDir=[p.x/l,p.y/l,p.z/l];}
  const heightAt=land&&land.heightAt;
  for(const g of planeGroups(scene)){let P=PL.get(g);
    if(!P){P={disc:null,last:new THREE.Vector3(),speed:0,state:''};PL.set(g,P);g.getWorldPosition(P.last);
      /* a disc for each propeller (two on the twin-engined planes) */
      P.discs=[];P.frames=[];for(const an of (root.RabFlyFx&&g.userData.animations)||[]){const d=root.RabFlyFx.propDisc(THREE,an.frames[0]);if(d){d.visible=false;d.userData.rabDisc=true;g.add(d);P.discs.push(d);P.frames.push(...an.frames);}}
      P.disc=P.discs[0]||null;}
    P.used=true;const st=(shaded?'s':'')+(low?'l':'');if(st!==P.state){P.state=st;g.userData.rbPlane.shine(shaded,{phong:!low});}
    const w=g.getWorldPosition(new THREE.Vector3());if(dt>0&&!X.paused){const v=Math.min(120,w.distanceTo(P.last)/dt);P.speed+=(v-P.speed)*Math.min(1,dt*4);}P.last.copy(w);
    const E=g.userData.entry,ours=!!(root.RabRBModels&&root.RabRBModels.step(g,{want:shaded,low,mine:!!(X.fight&&E&&E===X.fight.planes[0]),camera,height:renderer.domElement.clientHeight||1080,dt,paused:!!X.paused,entry:E||null}));   /* our own model, where we have one (rbmodels.js) */
    const spin=!ours&&shaded&&P.disc&&land&&P.speed>12;   /* flying: the blades are a blur */
    for(const d of P.discs){d.visible=!!spin;if(spin){d.rotation.z+=dt*37;d.material.opacity=Math.min(1,.55+P.speed/160);}}if(spin)for(const f of P.frames)f.visible=false;
    if(FX&&shaded&&!low&&heightAt&&!(root.RabFlyGfx&&root.RabFlyGfx.on('shadows'))){const r=(g.userData.rbPlane.radius||400)*g.getWorldScale(new THREE.Vector3()).x;FX.shadow(g,g,r*.85,heightAt,sunDir);}}
  for(const [g,P] of PL){if(!P.used){PL.delete(g);for(const d of P.discs||[]){g.remove(d);d.geometry.dispose();d.material.dispose();}}P.used=false;}
  if(FX){FX.endShadows();/* Classic keeps the game's own puffs and nothing new */if(!rich&&X.fight)X.fight.noSmoke=false;FX.update(X.paused?0:dt,null,{fight:land&&rich?X.fight||null:null,heightAt,rich,paused:!!X.paused});}}

/* a button among the flight buttons, and the L key, to change the look in the air; and the Quality button */
const toggle=()=>{if(BTN)BTN.toggle();};
if(root.document&&HOW)BTN=FL.buttons(HOW,{title:'The look: Classic is the game as it was. Rabblings adds ground detail, a sun, clouds, haze, shaded planes, fire and smoke. Press to change.',
  quality:{get:()=>QUALITY,set:q=>{QQ.set(q);QUALITY=QQ.get();}},qtitle:'Quality. High: sharpest picture, buildings far off, shadows. Low: quicker on phones and older computers.',
  can:()=>!(root.RabRBKeys&&root.RabRBKeys.flying)&&!(root.RabRBPit&&root.RabRBPit.active)&&lands.some(L=>L.land.group.visible&&L.land.group.parent)});   /* in the air L is the game's own key (a landmark's target, rbkeys.js) */
const api={get how(){return HOW;},on,watch:f=>{WATCH.push(f);return ()=>{const i=WATCH.indexOf(f);if(i>=0)WATCH.splice(i,1);};},sky:SKY,OPTS,ART:ART_DIR,get plough(){return PL_T;},frame,detail,toggle,lands,get quality(){return QUALITY;},set quality(q){setQuality(q);},get fx(){return FX;},planes:PL};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBLook=api;
})(typeof window!=='undefined'?window:globalThis);
