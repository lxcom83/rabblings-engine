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
                                   shadows under them. Phones start on Low. */
(function(root){
'use strict';
const OPTS=[{k:'ground',name:'Ground',c:'Original',r:'Detailed',why:'Fine grain and drifting cloud shadows over the game\'s own ground pictures.'},
            {k:'sky',name:'Sky',c:'Plain',r:'Sun and clouds',why:'A sun, clouds and sunlit hills, with haze that thickens to the horizon.'},
            {k:'planes',name:'Planes',c:'Original',r:'Shaded',why:'Smooth light and sheen on the planes, soft shadows below them and a blurred propeller.'},
            {k:'effects',name:'Effects',c:'Plain',r:'Fire and smoke',why:'Burning planes trail fire and smoke, damaged engines smoke, the guns flash.'}];
let HOW=null,dirty=true;
const forced=(()=>{try{return new URLSearchParams(root.location.search).get('look');}catch(e){return null;}})();
if(root.RabOptions&&root.RabOptions.game){HOW=root.RabOptions.game('redbaron3d',OPTS,()=>{dirty=true;label();});if(forced==='r'||forced==='c')HOW.all(forced);}
const on=k=>!!(HOW&&HOW.get(k));
const HOUR=9.2,CLOUDS=.34,HAZE=.000042,FAR_R=52000;

/* a noise texture that repeats without a seam: three different noises in red, green and blue */
let DET=null;
function detail(THREE){if(DET)return DET;const N=256,px=new Uint8Array(N*N*4);let seed=20261225;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  for(let ch=0;ch<3;ch++){const f=new Float32Array(N*N);let amp=1,tot=0;
    for(const cells of [8,16,32,64,128]){const g=new Float32Array(cells*cells);for(let i=0;i<g.length;i++)g[i]=rnd();const s=cells/N;
      for(let y=0;y<N;y++){const fy=y*s,y0=fy|0,ty=fy-y0,wy=ty*ty*(3-2*ty),ya=(y0%cells)*cells,yb=((y0+1)%cells)*cells;
        for(let x=0;x<N;x++){const fx=x*s,x0=fx|0,tx=fx-x0,wx=tx*tx*(3-2*tx),xa=x0%cells,xb=(x0+1)%cells;
          f[y*N+x]+=amp*((g[ya+xa]*(1-wx)+g[ya+xb]*wx)*(1-wy)+(g[yb+xa]*(1-wx)+g[yb+xb]*wx)*wy);}}
      tot+=amp;amp*=.6;}
    let m=0,v=0;for(let i=0;i<f.length;i++)m+=f[i];m/=f.length;for(let i=0;i<f.length;i++)v+=(f[i]-m)**2;v=Math.sqrt(v/f.length);
    for(let i=0;i<f.length;i++)px[i*4+ch]=Math.max(0,Math.min(255,Math.round(127.5+(f[i]-m)/v*46)));}
  for(let i=0;i<N*N;i++)px[i*4+3]=255;
  DET=new THREE.DataTexture(px,N,N,THREE.RGBAFormat);DET.wrapS=DET.wrapT=THREE.RepeatWrapping;DET.magFilter=THREE.LinearFilter;DET.minFilter=THREE.LinearMipmapLinearFilter;DET.generateMipmaps=true;DET.anisotropy=4;DET.needsUpdate=true;return DET;}

/* the ground's Rabblings material: the same lit atlas, with grain, colour and cloud shadows worked into its colour */
function groundMaterial(THREE,land,U,CAM){const m=new THREE.MeshLambertMaterial({map:land.atlas.texture});
  m.onBeforeCompile=sh=>{sh.uniforms.uDet={value:detail(THREE)};sh.uniforms.uRab=U;sh.uniforms.uCam=CAM;   /* three.js does not give this kind of material the camera's place, so it has its own */
    sh.vertexShader='varying vec3 vWp;\n'+sh.vertexShader.replace('#include <fog_vertex>','#include <fog_vertex>\n vWp=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader='varying vec3 vWp;uniform sampler2D uDet;uniform vec4 uRab;uniform vec3 uCam;\n'+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 {float dist=length(vWp-uCam),near=1.-smoothstep(200.,1600.,dist),mid=1.-smoothstep(2500.,11000.,dist);
  vec3 a=texture2D(uDet,vWp.xz*.0083).rgb,c=texture2D(uDet,vWp.zx*.00047).rgb;
  vec3 col=diffuseColor.rgb;float lum=dot(col,vec3(.3,.59,.11)),g=(a.r-.5)*.6*mid+(c.b-.5)*.3;
  if(near>.01){vec3 b=texture2D(uDet,vec2(vWp.x*.0331+vWp.z*.0191,vWp.z*.0331-vWp.x*.0191)+a.gb*.22).rgb;g+=(b.g-.5)*1.05*near;col*=1.-smoothstep(.6,.76,b.r)*.16*near;}
  col=mix(vec3(lum),col,1.08)*(1.+g*(1.1-.5*lum));
  float cs=smoothstep(.5,.68,texture2D(uDet,(vWp.xz+uRab.xy)*.000083).r);col*=1.-cs*uRab.z;
  diffuseColor.rgb=max(col,vec3(0.));}`);};
  m.customProgramCacheKey=()=>'rb-ground-rab';return m;}

const lands=[];let myFog=null,pageFog=null,saved=null,lastT=0;
function lightsOf(scene){let sun=null,hemi=null;for(const c of scene.children){if(c.isDirectionalLight&&!sun)sun=c;if(c.isHemisphereLight&&!hemi)hemi=c;}return {sun,hemi};}
function restore(scene){if(saved){const {sun,hemi}=lightsOf(scene);if(sun){sun.color.copy(saved.sc);sun.intensity=saved.si;sun.position.copy(saved.sp);}if(hemi){hemi.color.copy(saved.hc);hemi.groundColor.copy(saved.hg);hemi.intensity=saved.hi;}saved=null;}
  if(myFog&&scene.fog===myFog)scene.fog=pageFog;}
/* plain land beyond the map's edge, so the ground does not stop short of the horizon: a frame around the map, not under it */
function beyond(THREE,land){const [w,d]=land.size,R=260000,P=[],quad=(x0,z0,x1,z1)=>{P.push(x0,0,z0,x0,0,z1,x1,0,z1,x0,0,z0,x1,0,z1,x1,0,z0);};
  quad(-R,-d-R,w+R,-d);quad(-R,0,w+R,R);quad(-R,-d,0,0);quad(w,-d,w+R,0);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(new Array(P.length/3).fill([0,1,0]).flat(),3));
  const c=new THREE.Color(land.atlas.mean[0],land.atlas.mean[1],land.atlas.mean[2]);if(c.convertSRGBToLinear)c.convertSRGBToLinear();
  const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:c}));m.position.y=-1;m.name='rb-beyond';return m;}

/* once a frame, before it is drawn: land is the ground on show (flight/land.js), or null in the hangar, where the page's own
   lights and fog are put back. Done between frames because a piece swapped while three.js is drawing is missing from that frame. */
function frame(renderer,scene,camera,land,extra){const THREE=root.THREE,now=(root.performance?performance.now():Date.now())/1000,dt=Math.min(.1,Math.max(0,now-(lastT||now)));lastT=now;
  const X=extra||{};pixels(renderer);planes(THREE,scene,land,dt,X);
  for(let i=lands.length-1;i>=0;i--)if(!lands[i].land.group.parent){const L=lands.splice(i,1)[0];if(L.rab)L.rab.dispose();}   /* a map thrown away: its Rabblings material goes too */
  if(!land||!land.group.parent||!land.group.visible){restore(scene);return;}
  let S=lands.find(L=>L.land===land);if(!S){S={land,classic:land.material,rab:null,U:{value:new THREE.Vector4(0,0,.3,0)},CAM:{value:new THREE.Vector3()},sky:null,far:null,state:''};lands.push(S);}
  S.renderer=renderer;
  const sky=on('sky'),ground=on('ground'),want=(sky?'s':'')+(ground?'g':'');
  if(scene.fog&&scene.fog!==myFog)pageFog=scene.fog;
  if(want!==S.state||dirty){S.state=want;dirty=false;
    if(ground&&!S.rab)S.rab=groundMaterial(THREE,land,S.U,S.CAM);land.setMaterial(ground?S.rab:S.classic);
    if(sky&&!S.sky&&root.RabSky){S.sky=root.RabSky.create({scene:land.group,THREE},{hour:HOUR,clouds:CLOUDS,seed:7,wind:[.004,.0022]});S.far=beyond(THREE,land);land.group.add(S.far);}
    if(S.sky){S.sky.mesh.visible=sky;S.far.visible=sky;}
    if(!sky)restore(scene);}
  if(sky&&S.sky){S.sky.update(dt);const L=S.sky.light(),{sun,hemi}=lightsOf(scene);
    if(!saved&&(sun||hemi))saved={sc:sun&&sun.color.clone(),si:sun&&sun.intensity,sp:sun&&sun.position.clone(),hc:hemi&&hemi.color.clone(),hg:hemi&&hemi.groundColor.clone(),hi:hemi&&hemi.intensity};
    if(sun){sun.color.set(L.sun.colour);sun.intensity=L.sun.power*1.25;sun.position.set(L.sun.dir[0],L.sun.dir[1],L.sun.dir[2]).multiplyScalar(1000);}
    if(hemi){hemi.color.set(L.ambientColour);hemi.groundColor.set(0x4a4636);hemi.intensity=L.ambient*.78;}
    if(!myFog)myFog=new THREE.FogExp2(0xffffff,HAZE);myFog.color.set(L.fog);if(scene.fog!==myFog&&scene.fog)scene.fog=myFog;}
  S.CAM.value.copy(camera.position);S.U.value.x+=dt*9;S.U.value.y+=dt*5;S.U.value.z=sky?.3:.2;
  const far=sky?FAR_R:scene.fog&&scene.fog.far?scene.fog.far:camera.far;land.update(camera,far);
  if(X.objects&&X.objects.userData.update)X.objects.userData.update(camera);}

/* ---------- Quality: High or Low ---------- */
const KEEP=root.RabOptions&&root.RabOptions.store?root.RabOptions.store('redbaron3d'):null,coarse=!!(root.matchMedia&&root.matchMedia('(pointer:coarse)').matches);
let QUALITY=(()=>{try{const q=new URLSearchParams(root.location.search).get('quality');if(q==='low'||q==='high')return q;}catch(e){}return KEEP?KEEP.get('quality',coarse?'low':'high'):'high';})();
function pixels(renderer){const dpr=root.devicePixelRatio||1,want=QUALITY==='low'?1:Math.min(coarse?1.5:2,dpr);if(Math.abs(renderer.getPixelRatio()-want)>.01){const s=renderer.getSize(new root.THREE.Vector2());renderer.setPixelRatio(want);renderer.setSize(s.x,s.y,false);}}
function setQuality(q){QUALITY=q==='low'?'low':'high';if(KEEP)KEEP.set('quality',QUALITY);qlabel();}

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

/* a button among the flight buttons, and the L key, to change the look in the air */
function label(){const b=root.document&&document.getElementById('lookb');if(b&&HOW)b.textContent=HOW.mode()==='c'?'Classic':HOW.mode()==='r'?'Rabblings':'Mixed';}
function qlabel(){const b=root.document&&document.getElementById('qualb');if(b)b.textContent=QUALITY==='low'?'Low':'High';}
function toggle(){if(HOW){HOW.all(HOW.mode()==='c'?'r':'c');label();}}
if(root.document&&HOW){const add=()=>{const bar=document.getElementById('flybar');if(!bar||document.getElementById('lookb'))return;const b=document.createElement('button');b.id='lookb';
    b.title='The look: Classic is the game as it was. Rabblings adds ground detail, a sun, clouds, haze, shaded planes, fire and smoke. Press to change (L, outside the cockpit).';b.onclick=toggle;bar.append(b);label();
    const q=document.createElement('button');q.id='qualb';q.title='Quality. High: sharpest picture, buildings far off, shadows. Low: quicker on phones and older computers.';q.onclick=()=>setQuality(QUALITY==='low'?'high':'low');bar.append(q);qlabel();};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',add);else add();
  root.addEventListener('keydown',e=>{if(e.code==='KeyL'&&!e.repeat&&!(root.RabRBPit&&root.RabRBPit.active)&&lands.some(L=>L.land.group.visible&&L.land.group.parent)&&!/INPUT|SELECT|TEXTAREA/.test((e.target&&e.target.tagName)||''))toggle();});}
const api={get how(){return HOW;},OPTS,frame,detail,toggle,lands,get quality(){return QUALITY;},set quality(q){setQuality(q);},get fx(){return FX;},planes:PL};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBLook=api;
})(typeof window!=='undefined'?window:globalThis);
