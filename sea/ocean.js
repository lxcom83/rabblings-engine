/* Rabblings Engine, shared by any game on the open sea: the sea's waves for the physics, and the sea drawn. Our own code,
   our own sums (Gerstner waves) and our own made-up pictures. No game's files are in here.

   The waves (no THREE needed, for the physics and for node tests):
     RabOcean.spectrum(state, {wind, seed, n}) -> waves   state 0 (calm) .. 1 (a rough Atlantic sea, about 6 m waves);
                         wind the way the waves run (radians, 0 is +x, then towards +z); n waves (6, at most 8)
     RabOcean.seaState(beaufort) -> state 0..1            from the Beaufort number, 1..9
     RabOcean.displace(W, x, z, t) -> [dx, y, dz, nx, ny, nz, crest]   where the water that rests at (x, z) has moved to,
                         its surface normal, and crest 0..1 (1 where the wave is about to break, for foam)
     RabOcean.height(W, x, z, t) -> the surface's height (metres) over the place (x, z) itself
     RabOcean.Hs(W)      the significant wave height (metres), RabOcean.period(W) the peak period (seconds)
     RabOcean.rider({length, beam, draft}) -> {step(W, t, dt, x, z, heading) -> {heave, pitch, roll}, heave, pitch, roll}
                         how a hull rides the waves: heights under its bow, stern and sides, smoothed by its size, so a
                         short boat pitches more than a long ship. heading: radians, 0 towards -z (north), clockwise.
                         pitch: bow up is positive; roll: to starboard is positive.

   The sea drawn (THREE r128):
     RabOcean.create(THREE, scene, {quality: 'high' | 'low', reach, foam (the foam picture's address; flight/art/foam.jpg)}) -> sea with
       whitecaps, wakes, bow waves and torpedo tracks are the shared foam picture, at two sizes, masked by the crests and the sea state
       sea.waves(W)                   the waves to draw (the same as the physics')
       sea.update(camera, t, dt, env) once a frame. env: {sun: [x, y, z] towards the sun, sunColour, sky (the horizon's
                                      colour), zenith (THREE.Colors, linear as the scene's), fog: the scene's fog above
                                      water, light: 0..1 the daylight}
                                      -> {under, depth}: whether the camera is below the surface, and how deep
       sea.under                      the same, from the last update
       sea.mark(x, z, o)              a mark lying on the water: o {kind: 'foam' | 'oil', size, grow (m/s), life (s), alpha,
                                      vx, vz (drift, m/s)}: wakes, bow waves, splashes and oil slicks, all in one draw
       sea.bubbles(x, y, z, n, o)     bubbles under water that rise and burst at the surface: o {spread, size, rise}
       sea.stats() -> {marks, bubbles}
       sea.dispose()
     Below the surface the scene's fog is swapped for the sea's own (thicker and darker the deeper the camera), the sky
     is covered by the sea's colour (lighter above, black below), the surface is drawn from beneath (bright in the
     window straight up, dark where it mirrors the deep), and the game is told how much of the light is left (light). */
(function(root){
'use strict';
const G=9.81,TAU=Math.PI*2,MAXW=8;
function rng(seed){let s=(Math.imul((seed>>>0)^0x9e3779b9,0x85ebca6b)^((seed>>>0)>>>13))>>>0||1;for(let i=0;i<4;i++){s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;}return ()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};}
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
/* a sea of n waves about one peak: longest first, spread about the wind, each a little shorter and lower */
const RATIO=[1,.71,.53,.37,.26,.17,.12,.085],SPREAD=[0,.38,-.46,.72,-.82,1.1,-1.25,.55];
function spectrum(state,o={}){const s=clamp(+state||0,0,1),n=clamp(o.n||6,1,MAXW),wind=o.wind===undefined?.6:o.wind,R=rng(o.seed||1234);
  const Hs=.22+5.8*Math.pow(s,1.6),Tp=2.6+7.6*Math.pow(s,.7),Lp=G*Tp*Tp/TAU,W=[];let sum=0;
  for(let i=0;i<n;i++){const L=Lp*RATIO[i],k=TAU/L,a=Math.pow(RATIO[i],.85-.3*s),d=wind+SPREAD[i]*(.8+.4*R());W.push({L,k,w:Math.sqrt(G*k),a,dx:Math.cos(d),dz:Math.sin(d),ph:R()*TAU,q:0});sum+=a*a;}
  const sc=Hs/(2*Math.SQRT2)/Math.sqrt(sum),steep=.3+.5*s;
  for(const w of W){w.a*=sc;w.q=steep/(w.k*w.a*n);}
  W.state=s;W.hs=Hs;W.tp=Tp;W.wind=wind;return W;}
const seaState=b=>clamp((clamp(+b||0,0,9)-1)/8,0,1);
function displace(W,x,z,t){let dx=0,y=0,dz=0,nx=0,ny=1,nz=0;
  for(const w of W){const f=w.k*(w.dx*x+w.dz*z)-w.w*t+w.ph,c=Math.cos(f),s=Math.sin(f),qa=w.q*w.a,ka=w.k*w.a;
    dx+=qa*w.dx*c;dz+=qa*w.dz*c;y+=w.a*s;nx-=w.dx*ka*c;nz-=w.dz*ka*c;ny-=w.q*ka*s;}
  const l=Math.hypot(nx,ny,nz)||1;return [dx,y,dz,nx/l,ny/l,nz/l,clamp((1-ny)*1.4-.35,0,1)];}
/* the height over (x, z): the water there has come from somewhere else, found by stepping back (three steps are plenty) */
function height(W,x,z,t){let px=x,pz=z,d;for(let i=0;i<3;i++){d=displace(W,px,pz,t);px=x-d[0];pz=z-d[2];}return displace(W,px,pz,t)[1];}
const Hs=W=>W.hs,period=W=>W.tp;
/* the surface's rise along (ux, uz), counting only waves that are long beside size (shorter ones a hull bridges) */
function slope(W,x,z,t,ux,uz,size){let s=0;for(const w of W){const k=Math.max(0,Math.min(1,(w.L/size-.4)/1.4));if(!k)continue;const f=w.k*(w.dx*x+w.dz*z)-w.w*t+w.ph;s+=k*w.k*w.a*Math.cos(f)*(w.dx*ux+w.dz*uz);}return s;}
function rider(o){const L=o.length||60,B=o.beam||8,tau=.5+Math.sqrt(L)/9,tauR=.7+Math.sqrt(B)/4;
  const r={heave:0,pitch:0,roll:0,first:true,
    step(W,t,dt,x,z,hd){const fx=Math.sin(hd),fz=-Math.cos(hd),rx=Math.cos(hd),rz=Math.sin(hd),a=L*.38,b=B*.5;
      const hb=height(W,x+fx*a,z+fz*a,t),hs=height(W,x-fx*a,z-fz*a,t),hp=height(W,x-rx*b,z-rz*b,t),hst=height(W,x+rx*b,z+rz*b,t),hc=height(W,x,z,t);
      const across=slope(W,x,z,t,rx,rz,B*3),along=slope(W,x,z,t,fx,fz,L);   /* the slope under her middle, across and along, of the waves long enough to lift her */
      const heave=(hb+hs+hp+hst+2*hc)/6,pitch=Math.atan2(hb-hs,2*a)*1.1+Math.atan(along)*clamp(40/L,0,.5),roll=clamp(-Math.atan(across)*clamp(9/B,.35,1.1)+Math.atan2(hp-hst,2*b)*.3,-.4,.4);
      if(r.first||!(dt>0)){r.heave=heave;r.pitch=pitch;r.roll=roll;r.first=false;}
      else{const k=1-Math.exp(-dt/tau),kr=1-Math.exp(-dt/tauR);r.heave+=(heave-r.heave)*k;r.pitch+=(pitch-r.pitch)*k;r.roll+=(roll-r.roll)*kr;}
      return r;}};
  return r;}

/* ---------------------------------------------------------------- the sea drawn */
const VS=`#define NW ${MAXW}
uniform vec4 uW[NW];uniform vec4 uP[NW];uniform float uT,uN;uniform vec3 uCtr,uCam;
varying vec3 vW,vN;varying float vCrest,vDist;
void main(){vec3 p=position+uCtr;p.y=0.;float dist=length(p.xz-uCam.xz),fadeAll=1.-smoothstep(uP[0].w*.7,uP[0].w,dist);
 vec3 o=vec3(p.x,0.,p.z),n=vec3(0.,1.,0.);float ny=0.;
 for(int i=0;i<NW;i++){if(float(i)>=uN)break;vec4 w=uW[i],q=uP[i];   /* w: dx, dz, k, omega; q: a, Q, phase, - */
  float L=6.2831853/w.z,fade=(1.-smoothstep(L*7.,L*22.,dist))*fadeAll,a=q.x*fade;
  float f=w.z*dot(w.xy,p.xz)-w.w*uT+q.z,c=cos(f),s=sin(f);
  o.x+=q.y*a*w.x*c;o.z+=q.y*a*w.y*c;o.y+=a*s;n.x-=w.x*w.z*a*c;n.z-=w.y*w.z*a*c;ny+=q.y*w.z*a*s;}
 n.y=1.-ny;vN=normalize(n);vCrest=ny;vW=o;vDist=dist;
 gl_Position=projectionMatrix*viewMatrix*vec4(o,1.);}`;
const FS=`uniform vec3 uCam,uSun,uSunC,uSky,uZen,uDeep,uFogC,uUFog;uniform float uFogD,uUnder,uUFogD,uT,uFoam,uLight,uFoamOn;uniform sampler2D uDet,uFoamT;
float foamPic(vec2 p,float t){   /* the foam picture at two sizes, one turned and drifting the other way, so its repeat does not show */
 float a=dot(texture2D(uFoamT,p/41.+vec2(t*.004,t*.0025)).rgb,vec3(.33)),b=dot(texture2D(uFoamT,mat2(.6,-.8,.8,.6)*p/97.-vec2(t*.002,-t*.003)).rgb,vec3(.33));
 return smoothstep(.42,.78,max(a,b*.95));}
varying vec3 vW,vN;varying float vCrest,vDist;
void main(){vec3 V=normalize(vW-uCam);float near=1.-smoothstep(40.,420.,vDist);
 vec3 n=vN;float foamN=.5;
 if(near>0.){/* ripples near the eye: two look-ups at different sizes and angles, so the picture's repeat does not show */
  vec3 d1=texture2D(uDet,vW.xz*.043+vec2(uT*.021,uT*.013)).rgb,d2=texture2D(uDet,mat2(.8,-.6,.6,.8)*vW.xz*.017-vec2(uT*.008,-uT*.011)).rgb;
  n=normalize(vN+vec3(d1.r+d2.g-1.,0.,d1.g+d2.r-1.)*.2*near);foamN=mix(.5,d1.b*.6+d2.b*.4,near);}
 float crest=smoothstep(.55,1.,vCrest*uFoam+(foamN-.5)*.25)*smoothstep(.3,.75,uFoam);
 if(uFoamOn>.5){/* whitecaps from the foam picture, where the crests break: little in a calm sea, much in a rough one */
  float cm=smoothstep(.25,.85,vCrest*(.35+uFoam))*smoothstep(.12,.7,uFoam)+uFoam*uFoam*.18;
  crest=cm>.01?min(1.,cm*1.5)*foamPic(vW.xz,uT)*(1.-smoothstep(900.,4000.,vDist)*.6):0.;}
 vec3 col;
 if(uUnder<.5){float cosv=max(dot(-V,n),0.),f1=1.-cosv,f2=f1*f1,fres=min(.02+.98*f2*f2*f1,.78);
  vec3 R=reflect(V,n);R.y=abs(R.y);vec3 sky=mix(uSky*.86,uZen,smoothstep(.02,.4,R.y));
  float sunUp=clamp(uSun.y*2.5,0.,1.),lit=.3+.7*uLight*(.55+.45*max(dot(n,uSun),0.));
  vec3 body=uDeep*lit*1.6+vec3(.0,.07,.065)*smoothstep(.25,.95,vCrest)*uLight;   /* light through the thin crests */
  col=mix(body,sky,fres);
  float sp=max(dot(R,uSun),0.),s60=pow(sp,60.),s600=s60*s60;s600*=s600;s600*=s600*s60*s60;col+=uSunC*(s600*1.4+s60*.1)*sunUp*(1.-crest);   /* the glint: sp^600 from sp^60 */
  col=mix(col,vec3(.86,.9,.92)*(.4+.6*uLight),crest*.85);
  float f=1.-exp(-uFogD*uFogD*vDist*vDist);col=mix(col,uFogC,f);}
 else{/* from beneath: the sky through the window straight up, the deep mirrored outside it */
  float c=dot(-V,-n),win=smoothstep(.62,.72,c);
  col=mix(uUFog*.55,mix(uSky,vec3(1.),.3)*(.6+.4*uLight),win);col=mix(col,vec3(.85),crest*.4*win);
  float f=1.-exp(-uUFogD*uUFogD*vDist*vDist);col=mix(col,uUFog,f);}
 gl_FragColor=vec4(col,1.);}`;
/* the marks on the water: each an instanced quad lying on the waves */
const MVS=`#define NW ${MAXW}
uniform vec4 uW[NW];uniform vec4 uP[NW];uniform float uT,uN;uniform vec3 uCam;
attribute vec4 iA;attribute vec4 iB;varying vec2 vUv,vP;varying float vA,vK,vDist,vSeed;
void main(){float c=cos(iA.w),s=sin(iA.w);vec2 q=mat2(c,s,-s,c)*position.xy*iA.z;vec3 p=vec3(iA.x+q.x,0.,iA.y+q.y);
 float dist=length(p.xz-uCam.xz);vec3 o=p;
 for(int i=0;i<NW;i++){if(float(i)>=uN)break;vec4 w=uW[i],qq=uP[i];float L=6.2831853/w.z,a=qq.x*(1.-smoothstep(L*7.,L*22.,dist));
  float f=w.z*dot(w.xy,p.xz)-w.w*uT+qq.z;o.x+=qq.y*a*w.x*cos(f);o.z+=qq.y*a*w.y*cos(f);o.y+=a*sin(f);}
 o.y+=.12;vP=p.xz;vUv=position.xy*.5+.5;vA=iB.x;vK=iB.y;vSeed=iB.z;vDist=dist;gl_Position=projectionMatrix*viewMatrix*vec4(o,1.);}`;
const MFS=`uniform sampler2D uDet,uFoamT;uniform vec3 uFogC;uniform float uFogD,uLight,uFoamOn;varying vec2 vUv,vP;varying float vA,vK,vDist,vSeed;
void main(){vec2 u=vUv-.5;float r=length(u)*2.;float n=texture2D(uDet,vUv*.6+vSeed).r,m=texture2D(uDet,vUv*1.7-vSeed*.7).g;
 float a=(1.-smoothstep(.55,1.,r+(n-.5)*.7))*vA;vec3 col;
 if(vK<.5){if(uFoamOn>.5){float f=dot(texture2D(uFoamT,vP/19.+vSeed*.3).rgb,vec3(.33)),g=dot(texture2D(uFoamT,mat2(.6,-.8,.8,.6)*vP/7.).rgb,vec3(.33));
   a*=smoothstep(.3,.7,max(f,g)+(1.-r)*.35);}else a*=smoothstep(.35,.62,m+(1.-r)*.25);col=vec3(.9,.93,.95)*(.45+.55*uLight);}
 else{a*=.8;col=mix(vec3(.02,.018,.015),vec3(.09,.07,.1),smoothstep(.4,.7,m));}
 float f=1.-exp(-uFogD*uFogD*vDist*vDist);col=mix(col,uFogC,f);if(a<.01)discard;gl_FragColor=vec4(col,a*(1.-f*.7));}`;
const BVS=`attribute vec4 iA;varying vec2 vUv;varying float vA;
void main(){vUv=position.xy*.5+.5;vA=fract(iA.w);vec4 mv=modelViewMatrix*vec4(iA.xyz,1.);mv.xy+=position.xy*(.03+.012*floor(iA.w));gl_Position=projectionMatrix*mv;}`;
const BFS=`uniform vec3 uC;varying vec2 vUv;varying float vA;
void main(){float r=length(vUv-.5)*2.;float a=(1.-smoothstep(.75,1.,r))*(.35+.65*smoothstep(.5,.9,r));if(a<.02)discard;gl_FragColor=vec4(uC,a*.75*min(1.,vA*3.));}`;

/* the grid: rings that widen as they go out, so each square is about as wide as it is long; a flat skirt out to the horizon */
function grid(THREE,segs,r0,R,skirt){const P=[],I=[];P.push(0,0,0);const f=Math.exp(TAU/segs);let r=r0,ring=0;
  const rings=[];while(r<R){rings.push(r);r*=f;}rings.push(R,skirt);
  for(const rr of rings){for(let s=0;s<segs;s++){const a=s/segs*TAU;P.push(Math.cos(a)*rr,0,Math.sin(a)*rr);}}
  for(let s=0;s<segs;s++)I.push(0,1+(s+1)%segs,1+s);
  for(ring=0;ring<rings.length-1;ring++){const a0=1+ring*segs,b0=a0+segs;for(let s=0;s<segs;s++){const s1=(s+1)%segs;I.push(a0+s,a0+s1,b0+s,a0+s1,b0+s1,b0+s);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),skirt*2);return g;}
/* a soft noise picture that repeats: the same kind as flight/look.js's (used when that is not loaded) */
function noise(THREE){if(root.RabFlyLook&&root.RabFlyLook.detail)return root.RabFlyLook.detail(THREE);
  const N=128,px=new Uint8Array(N*N*4),R=rng(99);for(let i=0;i<N*N*4;i++)px[i]=Math.floor(R()*256);const t=new THREE.DataTexture(px,N,N,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t;}

/* the shared foam picture (flight/art/foam.jpg, our own): loaded once; until it is in, or if it cannot be fetched, the noise stands in */
const ART=(()=>{try{const sc=root.document&&document.currentScript&&document.currentScript.src;if(sc)return sc.replace(/sea\/[^/]*$/,'flight/art/');}catch(e){}return '../flight/art/';})();
let FOAM=null;const FOAM_ON={value:0};
function foamTexture(THREE,url){if(FOAM)return FOAM;if(!THREE.TextureLoader||!root.document)return null;
  FOAM=new THREE.TextureLoader().load(url||ART+'foam.jpg',()=>{FOAM_ON.value=1;},undefined,()=>{FOAM_ON.value=0;});FOAM.wrapS=FOAM.wrapT=THREE.RepeatWrapping;FOAM.anisotropy=4;return FOAM;}
function create(THREE,scene,o={}){const Q=o.quality==='low'?'low':'high',reach=o.reach||(Q==='low'?4500:7000),segs=Q==='low'?72:128;
  const det=noise(THREE),wU=[],pU=[];for(let i=0;i<MAXW;i++){wU.push(new THREE.Vector4());pU.push(new THREE.Vector4());}
  const C=(r,g,b)=>new THREE.Color(r,g,b);
  const U={uW:{value:wU},uP:{value:pU},uT:{value:0},uN:{value:0},uCtr:{value:new THREE.Vector3()},uCam:{value:new THREE.Vector3()},uSun:{value:new THREE.Vector3(.3,.6,.2).normalize()},
    uSunC:{value:C(1,.95,.85)},uSky:{value:C(.6,.7,.8)},uZen:{value:C(.3,.45,.7)},uDeep:{value:C(.03,.1,.13)},uFogC:{value:C(.7,.75,.8)},uFogD:{value:0},
    uUFog:{value:C(.02,.12,.15)},uUFogD:{value:.03},uUnder:{value:0},uFoam:{value:0},uLight:{value:1},uDet:{value:det},uFoamT:{value:foamTexture(THREE,o.foam)||det},uFoamOn:FOAM_ON};
  const mat=new THREE.ShaderMaterial({uniforms:U,vertexShader:VS,fragmentShader:FS,side:THREE.DoubleSide,fog:false});
  const mesh=new THREE.Mesh(grid(THREE,segs,1.5,reach,reach*7),mat);mesh.frustumCulled=false;mesh.name='rab-ocean';mesh.renderOrder=0;scene.add(mesh);
  /* below the surface, the sea's colour all round in place of the sky */
  const abU={uUp:{value:C(.05,.25,.3)},uDown:{value:C(0,0,0)}};
  const abyss=new THREE.Mesh(new THREE.SphereGeometry(1,24,12),new THREE.ShaderMaterial({uniforms:abU,side:THREE.BackSide,depthWrite:false,fog:false,
    vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader:'uniform vec3 uUp,uDown;varying vec3 d;void main(){float y=normalize(d).y;gl_FragColor=vec4(mix(uUp,uDown,1.-smoothstep(-.75,0.,y)),1.);}'}));
  abyss.frustumCulled=false;abyss.renderOrder=-998;abyss.visible=false;abyss.name='rab-ocean-abyss';scene.add(abyss);
  /* beyond the grid's edge, below the horizon: the sea's colour far off, as the haze has it */
  const farU={uC:{value:C(.6,.7,.8)}};
  const far=new THREE.Mesh(new THREE.SphereGeometry(1,96,6,0,TAU,Math.PI/2-.0008,Math.PI/2+.0008),new THREE.ShaderMaterial({uniforms:farU,side:THREE.BackSide,depthWrite:false,fog:false,
    vertexShader:'void main(){vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',fragmentShader:'uniform vec3 uC;void main(){gl_FragColor=vec4(uC,1.);}'}));
  far.frustumCulled=false;far.renderOrder=-997;far.name='rab-ocean-far';scene.add(far);
  /* marks */
  const MAXM=Q==='low'?900:2200,mq=new THREE.PlaneGeometry(2,2),mg=new THREE.InstancedBufferGeometry();mg.index=mq.index;mg.setAttribute('position',mq.attributes.position);
  const MA=new Float32Array(MAXM*4),MB=new Float32Array(MAXM*4),aMA=new THREE.InstancedBufferAttribute(MA,4),aMB=new THREE.InstancedBufferAttribute(MB,4);
  for(const a of [aMA,aMB])a.setUsage(THREE.DynamicDrawUsage);mg.setAttribute('iA',aMA);mg.setAttribute('iB',aMB);mg.instanceCount=0;
  const mU={uW:U.uW,uP:U.uP,uT:U.uT,uN:U.uN,uCam:U.uCam,uDet:U.uDet,uFoamT:U.uFoamT,uFoamOn:U.uFoamOn,uFogC:U.uFogC,uFogD:U.uFogD,uLight:U.uLight};
  const mm=new THREE.Mesh(mg,new THREE.ShaderMaterial({uniforms:mU,vertexShader:MVS,fragmentShader:MFS,transparent:true,depthWrite:false,fog:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}));
  mm.frustumCulled=false;mm.renderOrder=1;mm.name='rab-ocean-marks';scene.add(mm);
  const marks=[];
  /* bubbles */
  const MAXB=Q==='low'?300:800,bq=new THREE.PlaneGeometry(2,2),bg=new THREE.InstancedBufferGeometry();bg.index=bq.index;bg.setAttribute('position',bq.attributes.position);
  const BA=new Float32Array(MAXB*4),aBA=new THREE.InstancedBufferAttribute(BA,4);aBA.setUsage(THREE.DynamicDrawUsage);bg.setAttribute('iA',aBA);bg.instanceCount=0;
  const bU={uC:{value:C(.75,.9,.95)}};
  const bm=new THREE.Mesh(bg,new THREE.ShaderMaterial({uniforms:bU,vertexShader:BVS,fragmentShader:BFS,transparent:true,depthWrite:false,fog:false}));bm.frustumCulled=false;bm.renderOrder=3;bm.name='rab-ocean-bubbles';scene.add(bm);
  const bubbles=[];let W=[],t=0,aboveFog=null;const underFog=new THREE.FogExp2(0x0a2a30,.03);
  const sea={mesh,under:false,depth:0,get W(){return W;},
    waves(w){W=w||[];U.uN.value=Math.min(MAXW,W.length);for(let i=0;i<U.uN.value;i++){const x=W[i];wU[i].set(x.dx,x.dz,x.k,x.w);pU[i].set(x.a,x.q,x.ph,0);}
      pU[0].w=reach*(Q==='low'?.9:.95);U.uFoam.value=W.state||0;},
    mark(x,z,o={}){if(marks.length>=MAXM)marks.shift();marks.push({x,z,size:o.size||4,grow:o.grow||0,life:o.life||40,age:0,alpha:o.alpha===undefined?.8:o.alpha,kind:o.kind==='oil'?1:0,rot:Math.random()*TAU,vx:o.vx||0,vz:o.vz||0,seed:Math.random()});},
    bubbles(x,y,z,n,o={}){const sp=o.spread||1;for(let i=0;i<n;i++){if(bubbles.length>=MAXB)bubbles.shift();bubbles.push({x:x+(Math.random()-.5)*sp,y:y+(Math.random()-.5)*sp,z:z+(Math.random()-.5)*sp,rise:(o.rise||.6)*(.6+Math.random()*.8),life:o.life||8,age:0,s:Math.random(),sz:Math.max(0,Math.min(250,Math.round(((o.size||.03+Math.random()*.09)*(.7+Math.random()*.6)-.03)/.012)))});}},
    stats:()=>({marks:marks.length,bubbles:bubbles.length}),
    height:(x,z)=>height(W,x,z,t),
    update(camera,time,dt,env={}){t=time;U.uT.value=t;const cp=camera.getWorldPosition?camera.getWorldPosition(new THREE.Vector3()):camera.position;
      U.uCam.value.copy(cp);const step=Q==='low'?6:3;U.uCtr.value.set(Math.round(cp.x/step)*step,0,Math.round(cp.z/step)*step);
      if(env.sun)U.uSun.value.set(env.sun[0],env.sun[1],env.sun[2]).normalize();
      const srgb=(u,c)=>{u.copy(c);if(u.convertLinearToSRGB)u.convertLinearToSRGB();};   /* the scene's colours are linear; these shaders work in the screen's own */
      if(env.sunColour)srgb(U.uSunC.value,env.sunColour);if(env.sky)srgb(U.uSky.value,env.sky);if(env.zenith)srgb(U.uZen.value,env.zenith);
      const light=env.light===undefined?1:env.light;U.uLight.value=light;
      const surf=height(W,cp.x,cp.z,t),depth=surf-cp.y,under=depth>0;sea.under=under;sea.depth=depth;U.uUnder.value=under?1:0;
      /* below: the light falls off with depth, the water closes in */
      const k=Math.exp(-Math.max(0,depth)/60)*(.2+.8*light);sea.light=under?k:1;
      U.uUFog.value.setRGB(.05*k+.006,.27*k+.012,.31*k+.016);U.uUFogD.value=.011+.008*(1-k);
      abU.uUp.value.copy(U.uUFog.value);abU.uDown.value.copy(U.uUFog.value).multiplyScalar(.12);
      bU.uC.value.setRGB(.5+.4*k,.7+.25*k,.75+.2*k);
      if(under){if(scene.fog!==underFog){aboveFog=scene.fog;scene.fog=underFog;}underFog.color.copy(U.uUFog.value);if(underFog.color.convertSRGBToLinear)underFog.color.convertSRGBToLinear();underFog.density=U.uUFogD.value;abyss.visible=true;mm.visible=false;}
      else{if(scene.fog===underFog)scene.fog=aboveFog;abyss.visible=false;mm.visible=true;}
      const f=env.fog||(!under?scene.fog:aboveFog);if(f){srgb(U.uFogC.value,f.color);U.uFogD.value=f.density||0;farU.uC.value.copy(U.uFogC.value);}far.visible=!under;
      /* marks age, spread and drift */
      let n=0;for(let i=marks.length-1;i>=0;i--){const m=marks[i];m.age+=dt;if(m.age>=m.life){marks.splice(i,1);continue;}m.size+=m.grow*dt;m.x+=m.vx*dt;m.z+=m.vz*dt;const d=Math.exp(-dt*.3);m.vx*=d;m.vz*=d;}
      for(const m of marks){const f2=m.age/m.life,a=m.alpha*Math.min(1,m.age*3+.3)*(1-f2)*(m.kind?1:(1-f2*.3));MA[n*4]=m.x;MA[n*4+1]=m.z;MA[n*4+2]=m.size;MA[n*4+3]=m.rot;MB[n*4]=a;MB[n*4+1]=m.kind;MB[n*4+2]=m.seed;n++;}
      mg.instanceCount=n;aMA.needsUpdate=aMB.needsUpdate=true;
      let b=0;for(let i=bubbles.length-1;i>=0;i--){const p=bubbles[i];p.age+=dt;p.y+=p.rise*dt;p.x+=Math.sin(p.age*3+p.s*9)*.1*dt;
        if(p.age>p.life||(p.y>-7&&p.y>height(W,p.x,p.z,t)-.1)){if(p.age<p.life&&!under&&Math.random()<.2)sea.mark(p.x,p.z,{size:.8,life:3,alpha:.5});bubbles.splice(i,1);}}
      for(const p of bubbles){BA[b*4]=p.x;BA[b*4+1]=p.y;BA[b*4+2]=p.z;BA[b*4+3]=p.sz+Math.max(.01,Math.min(.99,1-p.age/p.life));b++;}
      bg.instanceCount=b;aBA.needsUpdate=true;bm.visible=b>0;
      return {under,depth,light:sea.light};},
    dispose(){for(const m of [mesh,abyss,far,mm,bm]){scene.remove(m);m.geometry.dispose();m.material.dispose();}if(scene.fog===underFog)scene.fog=aboveFog;}};
  return sea;}

const api={spectrum,seaState,displace,height,Hs,period,rider,create,MAXW};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabOcean=api;
})(typeof window!=='undefined'?window:globalThis);
