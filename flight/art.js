/* Rabblings Engine, shared by the flight games: the Rabblings art, our own pictures (made for Rabblings, kept in flight/art/),
   for the Rabblings look only. Classic never loads them. No game's files are in here.

     RabFlyArt.textures(THREE)      -> {ready, grass, fields, forest, mud, water, grain, sky, cloud, onReady(fn)}: loaded once, on first
                                     use, beside this script. Until they arrive (or if they cannot be fetched) ready is false and the
                                     look carries on without them.
     RabFlyArt.MEAN                 each ground picture's mean colour (sRGB 0..1), so a picture can lend its detail to the game's own
                                     colour without changing that colour on average
     RabFlyArt.groundGLSL           the fragment code that works the pictures into the game's ground colour (see rblook.js)
     RabFlyArt.SKIES                the skies, clear, overcast and evening: each panorama's file, where its sun stands (sunU across,
                                     up in degrees), its horizon colour (sRGB 0..1) and the light, cloud colour, cover and height to go with it
     RabFlyArt.dome(THREE)          a sky picture (a panorama made to wrap round) on a dome around the camera:
                                     dome.userData.use(name) -> that sky's settings once its picture is in (loaded on first use);
                                     dome.userData.turn(sunDir) turns it so its sun stands where the game's sunlight comes from
     RabFlyArt.runways(THREE, rects, o) concrete laid over a map's runways (the runway pictures), as a group
     RabFlyArt.skyLook(game, o)     the Rabblings sky with its Sky button, for any flight game (see below)
     RabFlyArt.cloudLayer(THREE)    a layer of drifting cloud over the map: layer.userData.update(camera, dt, fogColour),
                                     layer.userData.style(sky settings) */
(function(root){
'use strict';
const BASE=(()=>{try{const s=root.document&&document.currentScript&&document.currentScript.src;if(s)return s.replace(/[^/]*$/,'')+'art/';}catch(e){}return 'flight/art/';})();
const FILES={grass:'grass.jpg',fields:'fields.jpg',forest:'forest.jpg',mud:'mud.jpg',water:'water.jpg',grain:'grain.jpg',cloud:'cloud-layer.jpg'};
/* the skies: each panorama's sun (across, 0..1, and how high in degrees), its horizon colour, and how the day's light goes with it */
const SKIES={clear:{file:'sky-clear.jpg',sunU:.543,up:36.1,horizon:[183,194,204],sun:[1,.97,.9],power:1,ambient:1,cloud:[1,1,1],cover:1,height:2300},
  overcast:{file:'sky-overcast.jpg',sunU:.601,up:47.9,horizon:[147,154,159],sun:[.9,.92,.95],power:.38,ambient:.95,cloud:[.72,.74,.78],cover:1.6,height:1700},
  evening:{file:'sky-evening.jpg',sunU:.501,up:7,horizon:[151,109,74],sun:[1,.6,.32],power:.85,ambient:.62,cloud:[1,.74,.55],cover:.8,height:2600}};
for(const k in SKIES)SKIES[k].horizon=SKIES[k].horizon.map(v=>v/255);
const MEAN={grass:[82,93,46],fields:[115,106,72],forest:[48,59,36],mud:[92,80,64],water:[82,96,87]};
for(const k in MEAN)MEAN[k]=MEAN[k].map(v=>v/255);
let T=null;
function textures(THREE){if(T)return T;const fns=[];let left=Object.keys(FILES).length,bad=false;
  T={ready:false,onReady(fn){if(T.ready)fn(T);else fns.push(fn);}};
  if(!THREE.TextureLoader||!root.document)return T;
  const L=new THREE.TextureLoader();
  for(const [k,f] of Object.entries(FILES)){T[k]=L.load(BASE+f,()=>{if(--left===0&&!bad){T.ready=true;for(const fn of fns.splice(0))fn(T);}},undefined,()=>{bad=true;});
    const t=T[k];t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;if('encoding' in t&&THREE.sRGBEncoding)t.encoding=THREE.sRGBEncoding;}
  return T;}
const SK={};
function sky(THREE,name){if(SK[name])return SK[name];const o=SKIES[name]||SKIES.clear,R={ready:false,fns:[],o};SK[name]=R;
  if(!THREE.TextureLoader||!root.document)return R;
  R.tex=new THREE.TextureLoader().load(BASE+o.file,()=>{R.ready=true;for(const fn of R.fns.splice(0))fn(R);},undefined,()=>{R.failed=true;R.fns.length=0;});   /* a sky that cannot be fetched: the drawn sky stays */R.tex.wrapS=THREE.RepeatWrapping;R.tex.wrapT=THREE.ClampToEdgeWrapping;
  if('encoding' in R.tex&&THREE.sRGBEncoding)R.tex.encoding=THREE.sRGBEncoding;return R;}

/* the game's colour col (linear) at world place p: what it looks like is kept (a field stays a field where the game put it), and the
   picture whose colour it is closest to lends it its detail near the plane, the fields picture further off */
const groundGLSL=`
vec3 rabArt(vec3 col,vec2 p,float dist,float t){
  float lum=dot(col,vec3(.3,.59,.11)),mx=max(col.r,max(col.g,col.b)),mn=min(col.r,min(col.g,col.b)),sat=(mx-mn)/(mx+.02);
  float gr=col.g-max(col.r,col.b)*.92;
  float wW=smoothstep(.01,.06,col.b-max(col.r,col.g));
  float wF=smoothstep(-.01,.03,gr)*(1.-smoothstep(.035,.075,lum))*(1.-wW);
  float wG=smoothstep(-.02,.02,gr)*(1.-wF)*(1.-wW);
  float wM=max(0.,1.-wW-wF-wG);
  float n1=1.-smoothstep(300.,2600.,dist),n2=1.-smoothstep(3000.,16000.,dist);
  vec3 g=texture2D(uArtGrass,p/42.).rgb/uMGrass, f=(texture2D(uArtFields,p/1300.+.37).rgb+texture2D(uArtFields,mat2(.8,-.6,.6,.8)*p/1730.).rgb)*.5/uMFields,
       o=texture2D(uArtForest,p/260.).rgb/uMForest, m=texture2D(uArtMud,p/140.).rgb/uMMud,
       w=texture2D(uArtWater,p/240.+vec2(t*.004,t*.0025)).rgb/uMWater;
  vec3 r=vec3(1.);
  r=mix(r,mix(vec3(1.),g,n1)*mix(vec3(1.),f,n2*.45*(1.-n1*.6)),wG);
  r=mix(r,mix(vec3(1.),o,max(n1,n2*.6)),wF);
  r=mix(r,mix(vec3(1.),m,max(n1,n2*.5)),wM*(1.-smoothstep(.25,.5,lum)));
  r=mix(r,mix(vec3(1.),w,n2),wW);
  r=pow(r,vec3(1.6));float k=texture2D(uArtGrain,p/9.).g/.37;r*=mix(1.,k,n1*.35*(1.-smoothstep(60.,600.,dist)));
  return col*clamp(r,vec3(.25),vec3(2.2));}`;

/* concrete over the runways: rects [{x, y, len, wid, ang}] in the map's metres (x east, y north; the world's z is -y). Each strip
   is the runway picture repeated along it (one picture a width), with the runway-end picture at each end of a strip long enough
   to be a runway; drawn just above the flat ground, in two draws. -> a group, unlit (the Aces ground is), with its own fog */
let RW=null;
function runways(THREE,rects,o={}){if(!RW&&THREE.TextureLoader&&root.document){const L=new THREE.TextureLoader();RW={};for(const k of ['runway','runway-end']){const t=L.load(BASE+k+'.jpg');t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;if('encoding' in t&&THREE.sRGBEncoding)t.encoding=THREE.sRGBEncoding;RW[k]=t;}}
  const body={p:[],u:[]},end={p:[],u:[]},y0=o.y||.08;
  const quad=(B,r,s0,s1,v0,v1,y)=>{const c=Math.cos(r.ang),s=Math.sin(r.ang),hw=r.wid/2,pt=(a,b)=>{const X=r.x+c*a-s*b,Y=r.y+s*a+c*b;return [X,y,-Y];};
    const A=pt(s0,-hw),Bp=pt(s1,-hw),C=pt(s1,hw),D=pt(s0,hw);B.p.push(...A,...Bp,...C,...A,...C,...D);
    B.u.push(1,v0, 1,v1, 0,v1, 1,v0, 0,v1, 0,v0);};
  for(const r of rects){const h=r.len/2,runway=r.wid>=45&&r.len>=r.wid*6;quad(body,r,-h,h,0,r.len/r.wid,y0);
    if(runway){quad(end,r,h-r.wid,h,0,1,y0+.04);quad(end,Object.assign({},r,{ang:r.ang+Math.PI}),h-r.wid,h,0,1,y0+.04);   /* the far end: the same piece turned round, so it faces up and reads the other way */}}
  const g=new THREE.Group();g.name='rab-runways';
  for(const [B,k] of [[body,'runway'],[end,'runway-end']]){if(!B.p.length)continue;const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(B.p,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(B.u,2));
    const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:RW?RW[k]:null,color:o.colour||0xd8d8d8,polygonOffset:true,polygonOffsetFactor:-2-(k==='runway-end'?2:0),polygonOffsetUnits:-2}));m.renderOrder=1;m.userData.noShadow=true;g.add(m);}
  g.userData.tint=c=>{for(const m of g.children)m.material.color.copy(c).multiplyScalar(.85);};
  return g;}

const VERT='varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}';
function dome(THREE){const u={uSky:{value:null},uTurn:{value:0},uShow:{value:0}};let cur=null,sunU=.5;
  const FRAG=`varying vec3 d;uniform sampler2D uSky;uniform float uTurn,uShow;
void main(){vec3 r=normalize(d);float a=atan(r.z,r.x)/6.2831853+.5+uTurn,v=.5+asin(clamp(r.y,-1.,1.))/3.1415927;
 vec4 c=texture2D(uSky,vec2(fract(a),clamp(v,.002,.998)));if(uShow<.5)discard;gl_FragColor=c;}`;
  const m=new THREE.Mesh(new THREE.SphereGeometry(1,48,24),new THREE.ShaderMaterial({vertexShader:VERT,fragmentShader:FRAG,uniforms:u,side:THREE.BackSide,depthWrite:false,depthTest:true,fog:false}));
  m.frustumCulled=false;m.renderOrder=-999;m.name='rab-sky-art';m.userData.noShadow=true;
  /* use(name): show that sky once its picture is in (the last one stays up meanwhile); -> its settings, or null before any is in */
  m.userData.use=name=>{const R=sky(THREE,name);if(cur!==R&&m.userData.want!==R){const take=()=>{if(m.userData.want===R){cur=R;u.uSky.value=R.tex;sunU=R.o.sunU;u.uShow.value=1;}};m.userData.want=R;if(R.ready)take();else if(!R.failed)R.fns.push(take);}return cur?cur.o:null;};
  m.userData.turn=dir=>{const az=Math.atan2(dir[2],dir[0])/(2*Math.PI)+.5;u.uTurn.value=sunU-az;};
  return m;}

function cloudLayer(THREE,o={}){const t=textures(THREE),H=o.height||2300,R=o.reach||46000,u={uC:{value:t.cloud},uOff:{value:new THREE.Vector2()},uCam:{value:new THREE.Vector3()},uFog:{value:new THREE.Color(.8,.83,.86)},uShow:{value:t.ready?1:0},uR:{value:R},uTile:{value:o.tile||7000},uTint:{value:new THREE.Color(1,1,1)},uCover:{value:1}};
  t.onReady(()=>{u.uShow.value=1;});
  const g=new THREE.PlaneGeometry(2*R,2*R,1,1);g.rotateX(-Math.PI/2);
  const mat=new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,fog:false,side:THREE.DoubleSide,
    vertexShader:'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:`varying vec3 vW;uniform sampler2D uC;uniform vec2 uOff;uniform vec3 uCam,uFog;uniform float uShow,uR,uTile,uCover;uniform vec3 uTint;
void main(){if(uShow<.5)discard;vec3 t=texture2D(uC,vW.xz/uTile+uOff).rgb;float l=dot(t,vec3(.33)),a=clamp(smoothstep(.1,.5,l)*uCover,0.,1.);   /* the picture is white clouds on black: its brightness is how thick the cloud is, never its colour, so no dark rims */
 vec3 c=uTint*mix(.8,1.04,smoothstep(.35,.95,l));
 float d=length(vW.xz-uCam.xz),fade=(1.-smoothstep(uR*.45,uR,d))*mix(.25,1.,smoothstep(60.,420.,abs(uCam.y-vW.y)));vec3 col=mix(c*1.05,pow(uFog,vec3(.4545)),smoothstep(0.,uR*.9,d)*.85);
 if(uCam.y>vW.y)col*=1.05;else col*=mix(.82,1.,a);gl_FragColor=vec4(col,a*fade*.92);}`});
  const m=new THREE.Mesh(g,mat);m.position.y=H;m.renderOrder=5;m.frustumCulled=false;m.name='rab-clouds-art';m.userData.noShadow=true;
  const at=new THREE.Vector3();m.userData.update=(camera,dt,fog)=>{at.copy(camera.position);if(m.parent)m.parent.worldToLocal(at);m.position.x=at.x;m.position.z=at.z;   /* its parent may sit away from the world's origin (Aces' map does) */
  u.uCam.value.copy(camera.position);u.uOff.value.x+=dt*.0016;u.uOff.value.y+=dt*.0009;if(fog)u.uFog.value.copy(fog);};
  m.userData.style=o=>{if(!o)return;m.position.y=o.height;u.uTint.value.setRGB(o.cloud[0],o.cloud[1],o.cloud[2]);u.uCover.value=o.cover;};
  return m;}

/* the Rabblings sky for a flight game: the panorama in place of the drawn sky (render/sky.js) once its picture is in, turned so
   its sun is where the sunlight comes from, the sunlight raised to the panorama's sun and coloured for it, the haze drawn to its
   horizon, a cloud layer above; and a Sky button in the flight bar (#flybar) that changes the weather, kept in the game's settings.
     skyLook(game, {on: () => the Rabblings sky is on, lights: scene -> {sun, hemi}})
       -> {apply(S, THREE, scene, camera, dt)   once a frame after the drawn sky's light (S: the look's record for a ground,
                                                with S.land and S.sky); hide(S); get(); set(name); next(); label()} */
function skyLook(game,o){const KEEP=root.RabOptions&&root.RabOptions.store?root.RabOptions.store(game):null,ALL=Object.keys(SKIES),NAME={clear:'Clear',overcast:'Overcast',evening:'Evening'};
  let v=(()=>{try{const q=new URLSearchParams(root.location.search).get('sky');if(ALL.includes(q))return q;}catch(e){}const k=KEEP?KEEP.get('weather','clear'):'clear';return ALL.includes(k)?k:'clear';})();
  const label=()=>{const b=root.document&&document.getElementById('skyb');if(b){b.textContent=NAME[v];b.hidden=!o.on();}};
  const set=x=>{if(ALL.includes(x)){v=x;if(KEEP)KEEP.set('weather',v);label();}},next=()=>set(ALL[(ALL.indexOf(v)+1)%ALL.length]);
  if(root.document){const add=()=>{const bar=document.getElementById('flybar');if(!bar||document.getElementById('skyb'))return;const b=document.createElement('button');b.id='skyb';
      b.title='The weather in the Rabblings sky: Clear, Overcast or Evening. Press to change.';b.onclick=next;bar.append(b);label();};
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',add);else add();}
  function hide(S){if(S.dome){S.dome.visible=false;S.clouds.visible=false;}}
  function apply(S,THREE,scene,camera,dt){if(!root.document)return;
    if(!S.dome){S.dome=dome(THREE);S.clouds=cloudLayer(THREE);S.land.group.add(S.dome,S.clouds);}
    const k=S.dome.userData.use(v),ok=!!k;S.dome.visible=ok;S.clouds.visible=ok;if(S.sky)S.sky.mesh.visible=!ok;if(!ok)return;
    const {sun,hemi}=o.lights(scene),up=k.up*Math.PI/180;
    if(sun){const p=sun.position,az=Math.atan2(p.z,p.x),c=Math.cos(up);sun.position.set(Math.cos(az)*c,Math.sin(up),Math.sin(az)*c).multiplyScalar(1000);
      S.dome.userData.turn([sun.position.x,sun.position.y,sun.position.z]);sun.color.setRGB(k.sun[0],k.sun[1],k.sun[2]);sun.intensity*=k.power;}
    if(hemi){hemi.intensity*=k.ambient;if(k.sun[2]<.5)hemi.color.lerp(new THREE.Color(k.horizon[0],k.horizon[1],k.horizon[2]),.35);}
    const f=scene.fog;if(f&&f.isFogExp2){const H=k.horizon;f.color.setRGB(H[0],H[1],H[2]);if(f.color.convertSRGBToLinear)f.color.convertSRGBToLinear();}
    S.clouds.userData.style(k);S.clouds.userData.update(camera,dt,f?f.color:null);return k;}
  return {apply,hide,get:()=>v,set,next,label,ALL};}

const api={skyLook,textures,sky,SKIES,MEAN,groundGLSL,dome,cloudLayer,runways,BASE};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyArt=api;
})(typeof window!=='undefined'?window:globalThis);
