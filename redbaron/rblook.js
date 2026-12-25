/* Rabblings Engine: Red Baron 3D, how the ground and the sky look. Our own code and our own made-up textures.

   Classic is the game as it was: its own ground pictures, plain light, a plain sky and the fog the page sets.
   Rabblings (the engine's Classic / Rabblings setting, ui/options.js, kept as 'rabblings.redbaron3d.how'):
     Ground  fine grain over the game's pictures near the plane (a noise texture made here, at three sizes), a little
             more colour, and soft cloud shadows that drift
     Sky     the engine's sky (render/sky.js: a sun, a gradient and drifting clouds), sunlight from where that sun
             stands so hills are lit on one side and dark on the other, haze that thickens to the horizon in the
             sky's own colour, and plain land carrying on beyond the map's edge

     RabRBLook.how                 the setting: how.mode() 'c' | 'r' | 'mix', how.all('c' | 'r'), how.choose('ground' | 'sky', 'c' | 'r')
     Planes  the same shapes and paint lit per pixel, a sheen on fabric and metal, smooth pictures, a soft shadow on the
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
const OPTS=[{k:'ground',name:'Ground',c:'Original',r:'Detailed',why:'Fine grain and drifting cloud shadows over the game\'s own ground pictures.'},
            {k:'sky',name:'Sky',c:'Plain',r:'Sun and clouds',why:'A sun, clouds and sunlit hills, with haze that thickens to the horizon.'},
            {k:'planes',name:'Planes',c:'Original',r:'Shaded',why:'Smooth light and sheen on the planes, soft shadows below them and a blurred propeller.'},
            {k:'effects',name:'Effects',c:'Plain',r:'Fire and smoke',why:'Burning planes trail fire and smoke, damaged engines smoke, the guns flash.'},
            {k:'cockpit',name:'Cockpit',c:'Original',r:'Smooth',why:'The cockpit\'s pictures enlarged four times and smoothed, sharp up close.'},
            {k:'screens',name:'Title',c:'Original',r:'Painted',why:'A painted Rabblings title picture after the game\'s own title.'}];
const FL=root.RabFlyLook||require('../flight/look.js');
let HOW=null,dirty=true,BTN=null;const label=()=>{if(BTN)BTN.label();};
const forced=(()=>{try{return new URLSearchParams(root.location.search).get('look');}catch(e){return null;}})();
if(root.RabOptions&&root.RabOptions.game){HOW=root.RabOptions.game('redbaron3d',OPTS,()=>{dirty=true;label();});if(forced==='r'||forced==='c')HOW.all(forced);}
const on=k=>!!(HOW&&HOW.get(k));
const HOUR=9.2,CLOUDS=.34,HAZE=.000042,FAR_R=52000;

const detail=FL.detail;
const ART=root.RabFlyArt||(typeof require!=='undefined'?require('../flight/art.js'):null);

/* the ground's Rabblings material: the same lit atlas, with grain, colour and cloud shadows worked into its colour */
function groundMaterial(THREE,land,U,CAM){const m=new THREE.MeshLambertMaterial({map:land.atlas.texture});
  const art=ART&&root.document?ART.textures(THREE):null,AON={value:art&&art.ready?1:0};if(art)art.onReady(()=>{AON.value=1;});
  m.onBeforeCompile=sh=>{sh.uniforms.uDet={value:detail(THREE)};sh.uniforms.uRab=U;sh.uniforms.uCam=CAM;   /* three.js does not give this kind of material the camera's place, so it has its own */
    sh.uniforms.uArtOn=AON;const C=k=>({value:new THREE.Vector3(...(ART?ART.MEAN[k]:[.5,.5,.5]))});
    for(const k of ['Grass','Fields','Forest','Mud','Water','Grain'])sh.uniforms['uArt'+k]={value:art?art[k.toLowerCase()]:null};
    for(const k of ['Grass','Fields','Forest','Mud','Water'])sh.uniforms['uM'+k]=C(k.toLowerCase());
    sh.vertexShader='varying vec3 vWp;\n'+sh.vertexShader.replace('#include <fog_vertex>','#include <fog_vertex>\n vWp=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader='varying vec3 vWp;uniform sampler2D uDet;uniform vec4 uRab;uniform vec3 uCam;uniform float uArtOn;\nuniform sampler2D uArtGrass,uArtFields,uArtForest,uArtMud,uArtWater,uArtGrain;uniform vec3 uMGrass,uMFields,uMForest,uMMud,uMWater;\n'+(ART?ART.groundGLSL:'vec3 rabArt(vec3 c,vec2 p,float d,float t){return c;}')+'\n'+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 {float dist=length(vWp-uCam),near=1.-smoothstep(200.,1600.,dist),mid=1.-smoothstep(2500.,11000.,dist);
  vec3 a=texture2D(uDet,vWp.xz*.0083).rgb,c=texture2D(uDet,vWp.zx*.00047).rgb;
  vec3 col=diffuseColor.rgb;if(uArtOn>.5)col=rabArt(col,vWp.xz,dist,uRab.w);float lum=dot(col,vec3(.3,.59,.11)),g=(a.r-.5)*.6*mid+(c.b-.5)*.3;
  if(near>.01){vec3 b=texture2D(uDet,vec2(vWp.x*.0331+vWp.z*.0191,vWp.z*.0331-vWp.x*.0191)+a.gb*.22).rgb;g+=(b.g-.5)*1.05*near;col*=1.-smoothstep(.6,.76,b.r)*.16*near;}
  col=mix(vec3(lum),col,1.08)*(1.+g*(1.1-.5*lum));
  float cs=smoothstep(.5,.68,texture2D(uDet,(vWp.xz+uRab.xy)*.000083).r);col*=1.-cs*uRab.z;
  diffuseColor.rgb=max(col,vec3(0.));}`);};
  m.customProgramCacheKey=()=>'rb-ground-rab-art';m.userData.art=AON;m.userData.artReady=()=>!!(art&&art.ready);return m;}

const lands=[];let lastT=0;
const ATM=FL.atmosphere({hour:HOUR,clouds:CLOUDS,haze:HAZE,seed:7,wind:[.004,.0022],sun:1.25,ground:0x4a4636,ambient:.78,name:'rb-beyond'}),lightsOf=FL.lights,restore=scene=>ATM.restore(scene);

/* once a frame, before it is drawn: land is the ground on show (flight/land.js), or null in the hangar, where the page's own
   lights and fog are put back. Done between frames because a piece swapped while three.js is drawing is missing from that frame. */
function frame(renderer,scene,camera,land,extra){const THREE=root.THREE,now=(root.performance?performance.now():Date.now())/1000,dt=Math.min(.1,Math.max(0,now-(lastT||now)));lastT=now;
  {const want=on('cockpit')?QUALITY:'';for(const c of camera.children){const P=c.userData&&c.userData.rbPit;if(P&&c.userData.crispOn!==want){c.userData.crispOn=want;P.crisp(!!want,want==='low');}}}   /* on Low the cockpit's pictures are enlarged twice, not four times */
  const X=extra||{};pixels(renderer);planes(THREE,scene,land,dt,X);
  for(let i=lands.length-1;i>=0;i--)if(!lands[i].land.group.parent){const L=lands.splice(i,1)[0];if(L.rab)L.rab.dispose();}   /* a map thrown away: its Rabblings material goes too */
  if(!land||!land.group.parent||!land.group.visible){restore(scene);return;}
  let S=lands.find(L=>L.land===land);if(!S){S={land,classic:land.material,rab:null,U:{value:new THREE.Vector4(0,0,.3,0)},CAM:{value:new THREE.Vector3()},sky:null,far:null,state:''};lands.push(S);}
  S.renderer=renderer;
  const sky=on('sky'),ground=on('ground'),want=(sky?'s':'')+(ground?'g':'');
  ATM.keepFog(scene);
  if(want!==S.state||dirty){S.state=want;dirty=false;SKY.label();
    if(ground&&!S.rab)S.rab=groundMaterial(THREE,land,S.U,S.CAM);land.setMaterial(ground?S.rab:S.classic);
    if(sky)ATM.ensure(S,THREE,land);
    ATM.show(S,sky);
    if(!sky)restore(scene);}
  if(sky&&S.sky){const L=ATM.light(S,THREE,scene,dt);art(S,THREE,scene,camera,dt,L);}else if(S.dome){S.dome.visible=false;S.clouds.visible=false;}
  if(S.rab&&S.rab.userData.art)S.rab.userData.art.value=S.rab.userData.artReady()&&QUALITY!=='low'?1:0;   /* our ground pictures are left out on Low, for phones */
  S.CAM.value.copy(camera.position);S.U.value.x+=dt*9;S.U.value.y+=dt*5;S.U.value.w+=dt;S.U.value.z=sky?.3:.2;
  const far=sky?FAR_R:scene.fog&&scene.fog.far?scene.fog.far:camera.far;land.update(camera,far);
  if(X.objects&&X.objects.userData.update)X.objects.userData.update(camera);}

/* the Rabblings sky pictures (flight/art.js): the panorama in place of the drawn sky once it has loaded, turned so its sun is where
   the sunlight comes from, the sunlight raised to the panorama's sun, the haze drawn towards its horizon, and a cloud layer above */
function art(S,THREE,scene,camera,dt,L){if(!ART||!root.document)return;
  if(!S.dome){S.dome=ART.dome(THREE);S.clouds=ART.cloudLayer(THREE);S.land.group.add(S.dome,S.clouds);}
  const o=S.dome.userData.use(SKY.get()),ok=!!o;S.dome.visible=ok;S.clouds.visible=ok;if(S.sky)S.sky.mesh.visible=!ok;if(!ok)return;
  const {sun,hemi}=lightsOf(scene),up=o.up*Math.PI/180;
  if(sun){const p=sun.position,az=Math.atan2(p.z,p.x),c=Math.cos(up);sun.position.set(Math.cos(az)*c,Math.sin(up),Math.sin(az)*c).multiplyScalar(1000);
    S.dome.userData.turn([sun.position.x,sun.position.y,sun.position.z]);sun.color.setRGB(o.sun[0],o.sun[1],o.sun[2]);sun.intensity*=o.power;}
  if(hemi){hemi.intensity*=o.ambient;if(o.sun[2]<.5)hemi.color.lerp(new THREE.Color(o.horizon[0],o.horizon[1],o.horizon[2]),.35);}
  const f=scene.fog;if(f&&f.isFogExp2){const H=o.horizon;f.color.setRGB(H[0],H[1],H[2]);if(f.color.convertSRGBToLinear)f.color.convertSRGBToLinear();}
  S.clouds.userData.style(o);S.clouds.userData.update(camera,dt,f?f.color:null);}

/* ---------- the sky's weather (Rabblings sky): Clear, Overcast or Evening, kept in the game's settings; a Sky button in the air ---------- */
const SKY=(()=>{const KEEP=root.RabOptions&&root.RabOptions.store?root.RabOptions.store('redbaron3d'):null,ALL=['clear','overcast','evening'],NAME={clear:'Clear',overcast:'Overcast',evening:'Evening'};
  let v=(()=>{try{const q=new URLSearchParams(root.location.search).get('sky');if(ALL.includes(q))return q;}catch(e){}const k=KEEP?KEEP.get('weather','clear'):'clear';return ALL.includes(k)?k:'clear';})();
  const label=()=>{const b=root.document&&document.getElementById('skyb');if(b){b.textContent=NAME[v];b.hidden=!on('sky');}};
  const next=()=>{v=ALL[(ALL.indexOf(v)+1)%ALL.length];if(KEEP)KEEP.set('weather',v);label();};
  if(root.document){const add=()=>{const bar=document.getElementById('flybar');if(!bar||document.getElementById('skyb'))return;const b=document.createElement('button');b.id='skyb';
      b.title='The weather in the Rabblings sky: Clear, Overcast or Evening. Press to change.';b.onclick=next;bar.append(b);label();};
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',add);else add();}
  return {get:()=>v,set(x){if(ALL.includes(x)){v=x;if(KEEP)KEEP.set('weather',v);label();}},next,label,ALL};})();

/* ---------- Quality: High or Low ---------- */
const QQ=FL.quality('redbaron3d');let QUALITY=QQ.get();
const pixels=renderer=>QQ.pixels(renderer);
function setQuality(q){QQ.set(q);QUALITY=QQ.get();if(BTN)BTN.qlabel();}

/* ---------- the planes and the effects ---------- */
let FX=null;const PL=new Map();let sunDir=[.4,.8,.3];
/* the planes on show: rbmodel.js marks each plane's group; they hang in the scene, or one level down (the hangar's stage, a page's wrapper) */
function planeGroups(scene){const out=[];const look=g=>{if(g.userData&&g.userData.rbPlane)out.push(g);};
  for(const c of scene.children){look(c);for(const d of c.children){look(d);if(d.children)for(const e of d.children)look(e);}}return out;}
function planes(THREE,scene,land,dt,X){const shaded=on('planes'),rich=on('effects'),low=QUALITY==='low';
  if(!FX&&root.RabFlyFx)FX=root.RabFlyFx.create(THREE,scene,{max:2400});
  const {sun}=lightsOf(scene);if(sun){const p=sun.position,l=p.length()||1;sunDir=[p.x/l,p.y/l,p.z/l];}
  const heightAt=land&&land.heightAt;
  for(const g of planeGroups(scene)){let P=PL.get(g);
    if(!P){P={disc:null,last:new THREE.Vector3(),speed:0,state:''};PL.set(g,P);g.getWorldPosition(P.last);
      const an=g.userData.animations&&g.userData.animations[0];if(an&&root.RabFlyFx){P.disc=root.RabFlyFx.propDisc(THREE,an.frames[0]);if(P.disc){P.disc.visible=false;g.add(P.disc);P.frames=an.frames;}}}
    P.used=true;const st=(shaded?'s':'')+(low?'l':'');if(st!==P.state){P.state=st;g.userData.rbPlane.shine(shaded,{phong:!low});}
    const w=g.getWorldPosition(new THREE.Vector3());if(dt>0&&!X.paused){const v=Math.min(120,w.distanceTo(P.last)/dt);P.speed+=(v-P.speed)*Math.min(1,dt*4);}P.last.copy(w);
    const spin=shaded&&P.disc&&land&&P.speed>12;   /* flying: the blades are a blur */
    if(P.disc){P.disc.visible=!!spin;if(spin){for(const f of P.frames)f.visible=false;P.disc.rotation.z+=dt*37;P.disc.material.opacity=Math.min(1,.55+P.speed/160);}}
    if(FX&&shaded&&!low&&heightAt){const r=(g.userData.rbPlane.radius||400)*g.getWorldScale(new THREE.Vector3()).x;FX.shadow(g,g,r*.85,heightAt,sunDir);}}
  for(const [g,P] of PL){if(!P.used){PL.delete(g);if(P.disc){g.remove(P.disc);P.disc.geometry.dispose();P.disc.material.dispose();}}P.used=false;}
  if(FX){FX.endShadows();/* Classic keeps the game's own puffs and nothing new */if(!rich&&X.fight)X.fight.noSmoke=false;FX.update(X.paused?0:dt,null,{fight:land&&rich?X.fight||null:null,heightAt,rich,paused:!!X.paused});}}

/* a button among the flight buttons, and the L key, to change the look in the air; and the Quality button */
const toggle=()=>{if(BTN)BTN.toggle();};
if(root.document&&HOW)BTN=FL.buttons(HOW,{title:'The look: Classic is the game as it was. Rabblings adds ground detail, a sun, clouds, haze, shaded planes, fire and smoke. Press to change (L, outside the cockpit).',
  quality:{get:()=>QUALITY,set:q=>{QQ.set(q);QUALITY=QQ.get();}},qtitle:'Quality. High: sharpest picture, buildings far off, shadows. Low: quicker on phones and older computers.',
  can:()=>!(root.RabRBPit&&root.RabRBPit.active)&&lands.some(L=>L.land.group.visible&&L.land.group.parent)});
const api={get how(){return HOW;},on,sky:SKY,OPTS,frame,detail,toggle,lands,get quality(){return QUALITY;},set quality(q){setQuality(q);},get fx(){return FX;},planes:PL};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBLook=api;
})(typeof window!=='undefined'?window:globalThis);
