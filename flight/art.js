/* Rabblings Engine, shared by the flight games: the Rabblings art, our own pictures (made for Rabblings, kept in flight/art/),
   for the Rabblings look only. Classic never loads them. No game's files are in here.

     RabFlyArt.textures(THREE)      -> {ready, grass, fields, forest, mud, water, grain, sky, cloud, onReady(fn)}: loaded once, on first
                                     use, beside this script. Until they arrive (or if they cannot be fetched) ready is false and the
                                     look carries on without them.
     RabFlyArt.MEAN                 each ground picture's mean colour (sRGB 0..1), so a picture can lend its detail to the game's own
                                     colour without changing that colour on average
     RabFlyArt.groundGLSL           the fragment code that works the pictures into the game's ground colour (see rblook.js)
     RabFlyArt.dome(THREE)          the sky picture (a panorama made to wrap round) on a dome around the camera;
                                     dome.userData.turn(sunDir) turns it so its sun stands where the game's sunlight comes from
     RabFlyArt.SUN_UP               how high the panorama's sun stands (radians), for the sunlight to match
     RabFlyArt.HORIZON              the panorama's colour at the horizon (sRGB 0..1), for the haze
     RabFlyArt.cloudLayer(THREE)    a layer of drifting cloud high over the map: layer.userData.update(camera, dt, fogColour) */
(function(root){
'use strict';
const BASE=(()=>{try{const s=root.document&&document.currentScript&&document.currentScript.src;if(s)return s.replace(/[^/]*$/,'')+'art/';}catch(e){}return 'flight/art/';})();
const FILES={grass:'grass.jpg',fields:'fields.jpg',forest:'forest.jpg',mud:'mud.jpg',water:'water.jpg',grain:'grain.jpg',sky:'sky-clear.jpg',cloud:'cloud-layer.jpg'};
const MEAN={grass:[82,93,46],fields:[115,106,72],forest:[48,59,36],mud:[92,80,64],water:[82,96,87]};
for(const k in MEAN)MEAN[k]=MEAN[k].map(v=>v/255);
const SUN_UP=35.5*Math.PI/180,SUN_U=.545,HORIZON=[183/255,194/255,203/255];
let T=null;
function textures(THREE){if(T)return T;const fns=[];let left=Object.keys(FILES).length,bad=false;
  T={ready:false,onReady(fn){if(T.ready)fn(T);else fns.push(fn);}};
  if(!THREE.TextureLoader||!root.document)return T;
  const L=new THREE.TextureLoader();
  for(const [k,f] of Object.entries(FILES)){T[k]=L.load(BASE+f,()=>{if(--left===0&&!bad){T.ready=true;for(const fn of fns.splice(0))fn(T);}},undefined,()=>{bad=true;});
    const t=T[k];t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;if('encoding' in t&&THREE.sRGBEncoding)t.encoding=THREE.sRGBEncoding;}
  T.sky.wrapT=THREE.ClampToEdgeWrapping;
  return T;}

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

const VERT='varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}';
function dome(THREE){const t=textures(THREE),u={uSky:{value:t.sky},uTurn:{value:0},uShow:{value:t.ready?1:0}};t.onReady(()=>{u.uShow.value=1;});
  const FRAG=`varying vec3 d;uniform sampler2D uSky;uniform float uTurn,uShow;
void main(){vec3 r=normalize(d);float a=atan(r.z,r.x)/6.2831853+.5+uTurn,v=.5+asin(clamp(r.y,-1.,1.))/3.1415927;
 vec4 c=texture2D(uSky,vec2(fract(a),clamp(v,.002,.998)));if(uShow<.5)discard;gl_FragColor=c;}`;
  const m=new THREE.Mesh(new THREE.SphereGeometry(1,48,24),new THREE.ShaderMaterial({vertexShader:VERT,fragmentShader:FRAG,uniforms:u,side:THREE.BackSide,depthWrite:false,depthTest:true,fog:false}));
  m.frustumCulled=false;m.renderOrder=-999;m.name='rab-sky-art';m.userData.noShadow=true;
  m.userData.ready=()=>u.uShow.value>.5;
  m.userData.turn=dir=>{const az=Math.atan2(dir[2],dir[0])/(2*Math.PI)+.5;u.uTurn.value=SUN_U-az;};
  return m;}

function cloudLayer(THREE,o={}){const t=textures(THREE),H=o.height||2300,R=o.reach||46000,u={uC:{value:t.cloud},uOff:{value:new THREE.Vector2()},uCam:{value:new THREE.Vector3()},uFog:{value:new THREE.Color(.8,.83,.86)},uShow:{value:t.ready?1:0},uR:{value:R},uTile:{value:o.tile||7000}};
  t.onReady(()=>{u.uShow.value=1;});
  const g=new THREE.PlaneGeometry(2*R,2*R,1,1);g.rotateX(-Math.PI/2);
  const mat=new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,fog:false,side:THREE.DoubleSide,
    vertexShader:'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:`varying vec3 vW;uniform sampler2D uC;uniform vec2 uOff;uniform vec3 uCam,uFog;uniform float uShow,uR,uTile;
void main(){if(uShow<.5)discard;vec3 c=texture2D(uC,vW.xz/uTile+uOff).rgb;float a=smoothstep(.12,.55,dot(c,vec3(.33)));
 float d=length(vW.xz-uCam.xz),fade=1.-smoothstep(uR*.45,uR,d);vec3 col=mix(c*1.05,pow(uFog,vec3(.4545)),smoothstep(0.,uR*.9,d)*.85);
 if(uCam.y>vW.y)col*=1.05;else col*=mix(.82,1.,a);gl_FragColor=vec4(col,a*fade*.92);}`});
  const m=new THREE.Mesh(g,mat);m.position.y=H;m.renderOrder=5;m.frustumCulled=false;m.name='rab-clouds-art';m.userData.noShadow=true;
  m.userData.update=(camera,dt,fog)=>{m.position.x=camera.position.x;m.position.z=camera.position.z;u.uCam.value.copy(camera.position);u.uOff.value.x+=dt*.0016;u.uOff.value.y+=dt*.0009;if(fog)u.uFog.value.copy(fog);};
  return m;}

const api={textures,MEAN,groundGLSL,dome,cloudLayer,SUN_UP,HORIZON,BASE};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyArt=api;
})(typeof window!=='undefined'?window:globalThis);
