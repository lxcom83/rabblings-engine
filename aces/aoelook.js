/* Rabblings Engine: Aces Over Europe, how the ground, the sky and the aircraft look. Our own code and our own made-up textures.

   Classic is the game as it was: the map in the palette's own flat colours, plain light, a plain sky and the page's fog.
   Rabblings (the engine's Classic / Rabblings setting, ui/options.js, kept as 'rabblings.acesovereurope.how'):
     Ground   fine grain over the game's map near the plane, a little more colour, soft cloud shadows that drift, and the
              sea and rivers (the palette's water colour, marked in the map's pictures) rippling and catching the sun
     Sky      the engine's sky (render/sky.js: a sun, a gradient and drifting clouds), the aircraft and the map's buildings
              lit from where that sun stands, haze that thickens to the horizon in the sky's own colour, and plain land
              carrying on beyond the map's edge
     Planes   the same shapes and palette colours lit per pixel along the shapes' own smooth-shading normals, with a soft
              sheen (aoemodel.js shine), and a soft shadow on the ground under a plane flying low
     Effects  flashes at the guns, sparks where rounds hit, smoke from a damaged engine, fire and black smoke behind a plane
              going down, and a burst and a column of smoke where one comes down (flight/fx.js); Classic keeps the fight's own puffs
   The parts no one game owns (noise, sky light and haze, the land beyond, Quality, the Look button) are flight/look.js.

     RabAcesLook.how        the setting: how.mode() 'c' | 'r' | 'mix', how.all('c' | 'r'), how.choose(k, 'c' | 'r')
     RabAcesLook.frame(renderer, scene, camera, land, {fight, paused, far})   once a frame, before drawing: land is the map's
                            ground (flight/land.js) or null in the hangar, where the page's own lights and fog come back.
                            It keeps the ground's pieces up with the camera (within far, or the haze's reach).
     RabAcesLook.quality    'high' | 'low', the flight bar's Quality button (kept): Low draws one pixel to the screen's
                            pixel, the planes lit per corner and no shadows under them. Phones start on Low. */
(function(root){
'use strict';
const FL=root.RabFlyLook||require('../flight/look.js');
const OPTS=[{k:'ground',name:'Ground',c:'Original',r:'Detailed',why:'Fine grain, drifting cloud shadows and a sea that catches the sun, over the game\'s own map.'},
            {k:'sky',name:'Sky',c:'Plain',r:'Sun and clouds',why:'A sun, clouds and sunlit aircraft, with haze that thickens to the horizon.'},
            {k:'planes',name:'Planes',c:'Original',r:'Shaded',why:'Smooth light and a soft sheen on the aircraft, and their shadows below them.'},
            {k:'effects',name:'Effects',c:'Plain',r:'Fire and smoke',why:'Burning aircraft trail fire and smoke, damaged engines smoke, the guns flash.'}];
let HOW=null,dirty=true,BTN=null;const label=()=>{if(BTN)BTN.label();};
const forced=(()=>{try{return new URLSearchParams(root.location.search).get('look');}catch(e){return null;}})();
if(root.RabOptions&&root.RabOptions.game){HOW=root.RabOptions.game('acesovereurope',OPTS,()=>{dirty=true;label();});if(forced==='r'||forced==='c')HOW.all(forced);}
const on=k=>!!(HOW&&HOW.get(k));
/* the map is drawn at about 1 to 2.6 of life, so the haze reaches further than Red Baron's */
const HOUR=8.8,CLOUDS=.3,HAZE=.000021,FAR_R=95000;
const ATM=FL.atmosphere({hour:HOUR,clouds:CLOUDS,haze:HAZE,seed:11,wind:[.003,.0018],sun:.8,ground:0x46503c,ambient:.66,unlit:true,name:'aces-beyond'});

/* the ground's Rabblings material, one an atlas page: the map's own colours (unlit, as Classic), with grain, colour and
   cloud shadows worked in, the light of the sky's sun, and on the water (the pictures' alpha 0) ripples and glints */
const ART=root.RabFlyArt||(typeof require!=='undefined'?require('../flight/art.js'):null);
function groundMaterial(THREE,page,U){const m=new THREE.MeshBasicMaterial({map:page.texture});
  const art=ART&&root.document?ART.textures(THREE):null,AON={value:art&&art.ready?1:0};if(art)art.onReady(()=>{AON.value=1;});
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{uDet:{value:FL.detail(THREE)},uRab:U.rab,uCam:U.cam,uSun:U.sun,uSunC:U.sunC,uTint:U.tint,uArtOn:AON});
    for(const k of ['Grass','Fields','Forest','Mud','Water','Grain'])sh.uniforms['uArt'+k]={value:art?art[k.toLowerCase()]:null};
    for(const k of ['Grass','Fields','Forest','Mud','Water'])sh.uniforms['uM'+k]={value:new THREE.Vector3(...(ART?ART.MEAN[k.toLowerCase()]:[.5,.5,.5]))};
    sh.vertexShader='varying vec3 vWp;\n'+sh.vertexShader.replace('#include <fog_vertex>','#include <fog_vertex>\n vWp=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader='varying vec3 vWp;uniform sampler2D uDet;uniform vec4 uRab;uniform vec3 uCam,uSun,uSunC,uTint;uniform float uArtOn;\nuniform sampler2D uArtGrass,uArtFields,uArtForest,uArtMud,uArtWater,uArtGrain;uniform vec3 uMGrass,uMFields,uMForest,uMMud,uMWater;\n'+(ART?ART.groundGLSL:'vec3 rabArt(vec3 c,vec2 p,float d,float t){return c;}')+'\n'+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 {float water=smoothstep(.75,.15,diffuseColor.a);diffuseColor.a=1.;
  float dist=length(vWp-uCam),near=1.-smoothstep(300.,2400.,dist),mid=1.-smoothstep(3000.,16000.,dist);
  vec3 a=texture2D(uDet,vWp.xz*.0061).rgb,c=texture2D(uDet,vWp.zx*.00031).rgb;
  vec3 col=diffuseColor.rgb;if(uArtOn>.5&&water<.5)col=rabArt(col,vWp.xz*2.6,dist*2.6,uRab.w);   /* the map is drawn at about 1 to 2.6 of life: our pictures at their own size */
  float lum=dot(col,vec3(.3,.59,.11)),g=((a.r-.5)*.5*mid+(c.b-.5)*.28)*(1.-water*.7);
  if(near>.01){vec3 b=texture2D(uDet,vec2(vWp.x*.0251+vWp.z*.0141,vWp.z*.0251-vWp.x*.0141)+a.gb*.22).rgb;g+=(b.g-.5)*.8*near*(1.-water);col*=1.-smoothstep(.6,.76,b.r)*.12*near*(1.-water);}
  col=mix(vec3(lum),col,1.1)*(1.+g*(1.1-.5*lum));
  if(water>.01){float t=uRab.w;vec2 p=vWp.xz;
   float w1=texture2D(uDet,p*.0017+vec2(t*.0021,t*.0013)).g,w2=texture2D(uDet,p.yx*.0043-vec2(t*.0035,-t*.0026)).b,w3=texture2D(uDet,p*.019+vec2(t*.011,t*.007)).r;
   vec3 nrm=normalize(vec3((w1-.5)*.3+(w3-.5)*.2*near,1.,(w2-.5)*.3+(w3-.5)*.2*near));vec3 V=normalize(vWp-uCam),R=reflect(V,nrm);
   float s=max(dot(R,uSun),0.),sheen=pow(s,12.)*.1,glint=pow(s,500.)*.45+smoothstep(.8,.88,w3)*pow(s,140.)*.3*near;
   col=mix(col,col*(.94+.14*(w1+w2-1.)),water);col+=uSunC*(sheen+glint)*water*(1.-smoothstep(20000.,70000.,dist)*.7);}
  float cs=smoothstep(.5,.68,texture2D(uDet,(vWp.xz+uRab.xy)*.00006).r);col*=1.-cs*uRab.z;
  diffuseColor.rgb=max(col*uTint,vec3(0.));}`);};
  m.customProgramCacheKey=()=>'aces-ground-rab-art';m.userData.art=AON;m.userData.artReady=()=>!!(art&&art.ready);return m;}

const lands=[];let lastT=0;const lc={position:null,far:0};
function frame(renderer,scene,camera,land,extra){const THREE=root.THREE,now=(root.performance?performance.now():Date.now())/1000,dt=Math.min(.1,Math.max(0,now-(lastT||now)));lastT=now;
  const X=extra||{};QQ.pixels(renderer);planes(THREE,scene,land,dt,X);
  for(let i=lands.length-1;i>=0;i--){let g=lands[i].land.group,inScene=false;while(g){if(g===scene){inScene=true;break;}g=g.parent;}   /* a map no longer in the scene (its world taken out) */
    if(!inScene){const L=lands.splice(i,1)[0];if(L.rab)for(const m of L.rab)m.dispose();if(L.rw)L.rw.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});if(L.dome){L.dome.geometry.dispose();L.dome.material.dispose();L.clouds.geometry.dispose();L.clouds.material.dispose();}}}   /* a map thrown away: its Rabblings materials go too */
  if(!land||!land.group.parent||!land.group.visible){ATM.restore(scene);return;}
  let S=lands.find(L=>L.land===land);if(!S){S={land,classic:land.materials,rab:null,U:{rab:{value:new THREE.Vector4(0,0,.28,0)},cam:{value:new THREE.Vector3()},sun:{value:new THREE.Vector3(.4,.8,.3).normalize()},sunC:{value:new THREE.Color(1,.95,.85)},tint:{value:new THREE.Color(1,1,1)}},sky:null,far:null,state:''};lands.push(S);}
  const sky=on('sky'),ground=on('ground'),want=(sky?'s':'')+(ground?'g':'');
  ATM.keepFog(scene);
  if(want!==S.state||dirty){S.state=want;dirty=false;
    if(ground&&!S.rab)S.rab=land.pages.map(P=>groundMaterial(THREE,P,S.U));land.setMaterial(ground?S.rab:S.classic);
    if(sky){ATM.ensure(S,THREE,land);if(S.far&&!S.landColour){S.landColour=true;const p=X.pal;if(p)S.far.material.color.setRGB(p[0x61*4]/255,p[0x61*4+1]/255,p[0x61*4+2]/255).convertSRGBToLinear();}}
    ATM.show(S,sky);
    if(!sky)ATM.restore(scene);SKY.label();}
  const U=S.U;
  if(S.rab)for(const m of S.rab)if(m.userData.art)m.userData.art.value=m.userData.artReady()&&QQ.get()!=='low'?1:0;   /* our ground pictures are left out on Low, for phones */
  /* the Rabblings ground lays our own concrete over the runways (flight/art.js), beside the map, not in it */
  if(ground&&!S.rw&&root.RabFlyArt&&root.document&&land.runways&&land.runways.length&&land.group.parent){S.rw=RabFlyArt.runways(THREE,land.runways);land.group.parent.add(S.rw);}
  if(S.rw){S.rw.visible=ground;if(ground)S.rw.userData.tint(U.tint.value);}
  if(sky&&S.sky){const L=ATM.light(S,THREE,scene,dt),K=SKY.apply(S,THREE,scene,camera,dt);U.sun.value.set(L.sun.dir[0],L.sun.dir[1],L.sun.dir[2]).normalize();U.sunC.value.set(L.sun.colour).multiplyScalar(L.sun.power);
    /* the map's colours carry their own light: the sky only warms or cools them a little */
    const t=new THREE.Color(L.ambientColour).multiplyScalar(L.ambient).add(new THREE.Color(L.sun.colour).multiplyScalar(L.sun.power*Math.max(0,L.sun.dir[1]))),k=(t.r+t.g+t.b)/3||1;U.tint.value.setRGB(.55+.45*t.r/k,.55+.45*t.g/k,.55+.45*t.b/k);
    if(K){U.tint.value.lerp(new THREE.Color(K.sun[0],K.sun[1],K.sun[2]),.25).multiplyScalar(.72+.28*Math.min(1,K.power));if(S.sky)U.sun.value.set(...(()=>{const {sun}=FL.lights(scene);const p=sun?sun.position.clone().normalize():new THREE.Vector3(.35,.85,.4);return [p.x,p.y,p.z];})());}}
  else if(S.dome)SKY.hide(S);
  if(!(sky&&S.sky)){U.sun.value.set(.35,.85,.4).normalize();U.sunC.value.setRGB(1,.96,.88);U.tint.value.setRGB(1,1,1);}
  U.cam.value.copy(camera.position);U.rab.value.x+=dt*9;U.rab.value.y+=dt*5;U.rab.value.z=sky?.26:.18;U.rab.value.w+=X.paused?0:dt;
  const far=X.far||(sky?FAR_R:scene.fog&&scene.fog.far?scene.fog.far:camera.far),g=land.group.getWorldPosition(new THREE.Vector3());
  lc.position=camera.position.clone().sub(g);land.update(lc,far);}

/* the Rabblings sky pictures and the Sky button (Clear, Overcast, Evening): flight/art.js, shared by the flight games */
const SKY=ART&&ART.skyLook?ART.skyLook('acesovereurope',{on:()=>on('sky'),lights:FL.lights}):{get:()=>'clear',label(){},apply(){return null;},hide(){}};

/* ---------- Quality ---------- */
const QQ=FL.quality('acesovereurope');

/* ---------- the planes and the effects ---------- */
let FX=null;const PL=new Map();let sunDir=[.4,.8,.3];
function planeGroups(scene){const out=[];const look=g=>{if(g.userData&&g.userData.acesPlane)out.push(g);};
  for(const c of scene.children){look(c);for(const d of c.children){look(d);if(d.children)for(const e of d.children)look(e);}}return out;}
function planes(THREE,scene,land,dt,X){const shaded=on('planes'),rich=on('effects'),low=QQ.get()==='low';
  if(!FX&&root.RabFlyFx)FX=root.RabFlyFx.create(THREE,scene,{max:2400});
  const {sun}=FL.lights(scene);if(sun){const p=sun.position,l=p.length()||1;sunDir=[p.x/l,p.y/l,p.z/l];}
  const heightAt=land&&land.heightAt?()=>0:null;
  for(const g of planeGroups(scene)){let P=PL.get(g);if(!P){P={state:''};PL.set(g,P);}P.used=true;
    const st=(shaded?'s':'')+(low?'l':'');if(st!==P.state){P.state=st;(root.RabAcesModel||require('./aoemodel.js')).shine(THREE,g,shaded,{phong:!low});}
    if(FX&&shaded&&!low&&heightAt&&g.visible){const r=(g.userData.radius||5)*g.getWorldScale(new THREE.Vector3()).x;FX.shadow(g,g,r*.85,heightAt,sunDir);}}
  for(const [g,P] of PL){if(!P.used)PL.delete(g);P.used=false;}
  if(FX){FX.endShadows();/* Classic keeps the fight's own puffs and nothing new */if(!rich&&X.fight)X.fight.noSmoke=false;FX.update(X.paused?0:dt,null,{fight:land&&rich?X.fight||null:null,heightAt,rich,paused:!!X.paused});}}

if(root.document&&HOW)BTN=FL.buttons(HOW,{title:'The look: Classic is the game as it was. Rabblings adds a sun, clouds, haze, a sea that catches the light, shaded aircraft, fire and smoke. Press to change (L).',
  quality:QQ,qtitle:'Quality. High: sharpest picture, smooth light on the aircraft, shadows. Low: quicker on phones and older computers.',
  can:()=>lands.some(L=>{let g=L.land.group;if(!g.visible)return false;while(g.parent)g=g.parent;return !!g.isScene;})});
const api={get how(){return HOW;},sky:SKY,OPTS,frame,lands,get quality(){return QQ.get();},set quality(q){QQ.set(q);if(BTN)BTN.qlabel();},get fx(){return FX;},planes:PL,toggle:()=>{if(BTN)BTN.toggle();}};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAcesLook=api;
})(typeof window!=='undefined'?window:globalThis);
