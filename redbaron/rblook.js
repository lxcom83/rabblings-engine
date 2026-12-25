/* Rabblings Engine: Red Baron 3D, how the ground and the sky look. Our own code and our own made-up textures.

   Classic is the game as it was: its own ground pictures, plain light, a plain sky and the fog the page sets.
   Rabblings (the engine's Classic / Rabblings setting, ui/options.js, kept as 'rabblings.redbaron3d.how'):
     Ground  fine grain over the game's pictures near the plane (a noise texture made here, at three sizes), a little
             more colour, and soft cloud shadows that drift
     Sky     the engine's sky (render/sky.js: a sun, a gradient and drifting clouds), sunlight from where that sun
             stands so hills are lit on one side and dark on the other, haze that thickens to the horizon in the
             sky's own colour, and plain land carrying on beyond the map's edge

     RabRBLook.how                 the setting: how.mode() 'c' | 'r' | 'mix', how.all('c' | 'r'), how.choose('ground' | 'sky', 'c' | 'r')
     RabRBLook.dress(THREE, land)  called by rbfly.js for each map's ground (flight/land.js): from then on, every frame
                                   the ground is drawn, its pieces are kept up with the camera and the look is put on
   The page is not asked to call anything each frame: a mesh that draws nothing rides in the ground's group, and three.js
   tells it as each frame is drawn (onBeforeRender), which gives the renderer, the scene and the camera; the work is
   then done straight after that frame. A second one in the
   scene puts the page's own lights back when no map is on show (the hangar). */
(function(root){
'use strict';
const OPTS=[{k:'ground',name:'Ground',c:'Original',r:'Detailed',why:'Fine grain and drifting cloud shadows over the game\'s own ground pictures.'},
            {k:'sky',name:'Sky',c:'Plain',r:'Sun and clouds',why:'A sun, clouds and sunlit hills, with haze that thickens to the horizon.'}];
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

const lands=[];let myFog=null,pageFog=null,saved=null,rootHook=null,lastT=0;
function lightsOf(scene){let sun=null,hemi=null;for(const c of scene.children){if(c.isDirectionalLight&&!sun)sun=c;if(c.isHemisphereLight&&!hemi)hemi=c;}return {sun,hemi};}
function restore(scene){if(saved){const {sun,hemi}=lightsOf(scene);if(sun){sun.color.copy(saved.sc);sun.intensity=saved.si;sun.position.copy(saved.sp);}if(hemi){hemi.color.copy(saved.hc);hemi.groundColor.copy(saved.hg);hemi.intensity=saved.hi;}saved=null;}
  if(myFog&&scene.fog===myFog)scene.fog=pageFog;}
function hookMesh(THREE,fn){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,0,0,0,0,0,0],3));
  const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false,depthTest:false,fog:false}));m.frustumCulled=false;m.renderOrder=-2000;m.onBeforeRender=fn;m.name='rb-look';return m;}
/* plain land beyond the map's edge, so the ground does not stop short of the horizon: a frame around the map, not under it */
function beyond(THREE,land){const [w,d]=land.size,R=260000,P=[],quad=(x0,z0,x1,z1)=>{P.push(x0,0,z0,x0,0,z1,x1,0,z1,x0,0,z0,x1,0,z1,x1,0,z0);};
  quad(-R,-d-R,w+R,-d);quad(-R,0,w+R,R);quad(-R,-d,0,0);quad(w,-d,w+R,0);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(new Array(P.length/3).fill([0,1,0]).flat(),3));
  const c=new THREE.Color(land.atlas.mean[0],land.atlas.mean[1],land.atlas.mean[2]);if(c.convertSRGBToLinear)c.convertSRGBToLinear();
  const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:c}));m.position.y=-1;m.name='rb-beyond';return m;}

function dress(THREE,land){const S={land,THREE,classic:land.material,rab:null,U:{value:new THREE.Vector4(0,0,.3,0)},CAM:{value:new THREE.Vector3()},sky:null,far:null,state:''};lands.push(S);
  /* told while the frame is being drawn; the work is done just after it, because a piece swapped or thrown away while
     three.js is in the middle of drawing is missing from that frame (its buffers are gone, its replacement not yet listed) */
  land.group.add(hookMesh(THREE,(renderer,scene,camera)=>{if(S.due)return;S.due=true;Promise.resolve().then(()=>{S.due=false;if(land.group.parent)frame(S,renderer,scene,camera);});}));return S;}
function frame(S,renderer,scene,camera){S.renderer=renderer;const THREE=S.THREE,land=S.land,now=(root.performance?performance.now():Date.now())/1000,dt=Math.min(.1,Math.max(0,now-(lastT||now)));lastT=now;
  if(!rootHook){rootHook=hookMesh(THREE,()=>{Promise.resolve().then(()=>{for(let i=lands.length-1;i>=0;i--)if(!lands[i].land.group.parent){const L=lands.splice(i,1)[0];if(L.rab)L.rab.dispose();}
      if(!lands.some(L=>L.land.group.visible&&L.land.group.parent))restore(scene);});});scene.add(rootHook);}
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
  S.CAM.value.setFromMatrixPosition(camera.matrixWorld);S.U.value.x+=dt*9;S.U.value.y+=dt*5;S.U.value.z=sky?.3:.2;
  land.update(camera,sky?FAR_R:scene.fog&&scene.fog.far?scene.fog.far:camera.far);}

/* a button among the flight buttons, and the L key, to change the look in the air */
function label(){const b=root.document&&document.getElementById('lookb');if(b&&HOW)b.textContent=HOW.mode()==='c'?'Classic':'Rabblings';}
function toggle(){if(HOW){HOW.all(HOW.mode()==='c'?'r':'c');label();}}
if(root.document&&HOW){const add=()=>{const bar=document.getElementById('flybar');if(!bar||document.getElementById('lookb'))return;const b=document.createElement('button');b.id='lookb';
    b.title='The look: Classic is the game as it was. Rabblings adds ground detail, a sun, clouds and haze. Press to change (L).';b.onclick=toggle;bar.append(b);label();};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',add);else add();
  root.addEventListener('keydown',e=>{if(e.code==='KeyL'&&!e.repeat&&lands.some(L=>L.land.group.visible&&L.land.group.parent)&&!/INPUT|SELECT|TEXTAREA/.test((e.target&&e.target.tagName)||''))toggle();});}
const api={get how(){return HOW;},OPTS,dress,detail,toggle,lands};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBLook=api;
})(typeof window!=='undefined'?window:globalThis);
