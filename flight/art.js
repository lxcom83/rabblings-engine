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
                                     layer.userData.style(sky settings)
     RabFlyArt.cumulus(THREE, o)    heaped fair-weather clouds below that layer, puffs in one instanced draw (see below) */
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
/* the pictures repeat, and the eye finds the repeat (the same blotch every 42 m): each is read twice, the second turned and
   at another size, and a slow noise over the land says how much of each, so no two stretches show the same pattern */
float rabVN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  float a=fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453),b=fract(sin(dot(i+vec2(1.,0.),vec2(127.1,311.7)))*43758.5453),
        c=fract(sin(dot(i+vec2(0.,1.),vec2(127.1,311.7)))*43758.5453),d=fract(sin(dot(i+vec2(1.,1.),vec2(127.1,311.7)))*43758.5453);
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
vec3 rabNT(sampler2D t,vec2 uv){float k=smoothstep(.42,.58,rabVN(uv*.43+vec2(3.1,7.7)));   /* a sharp hand-over, so the detail is not dulled by the mix */
  return mix(texture2D(t,uv).rgb,texture2D(t,mat2(.6,-.8,.8,.6)*uv*1.37+vec2(.37,.11)).rgb,k);}
vec3 rabArt(vec3 col,vec2 p,float dist,float t){
  float lum=dot(col,vec3(.3,.59,.11)),mx=max(col.r,max(col.g,col.b)),mn=min(col.r,min(col.g,col.b)),sat=(mx-mn)/(mx+.02);
  float gr=col.g-max(col.r,col.b)*.92;
  float wW=smoothstep(.01,.06,col.b-max(col.r,col.g));
  float wF=smoothstep(-.01,.03,gr)*(1.-smoothstep(.035,.075,lum))*(1.-wW);
  float wG=smoothstep(-.02,.02,gr)*(1.-wF)*(1.-wW);
  float wM=max(0.,1.-wW-wF-wG);
  float n1=1.-smoothstep(300.,2600.,dist),n2=1.-smoothstep(3000.,16000.,dist);
  vec3 g=rabNT(uArtGrass,p/42.)/uMGrass, f=(texture2D(uArtFields,p/1300.+.37).rgb+texture2D(uArtFields,mat2(.8,-.6,.6,.8)*p/1730.).rgb)*.5/uMFields,
       o=rabNT(uArtForest,p/260.)/uMForest, m=rabNT(uArtMud,p/140.)/uMMud,
       w=texture2D(uArtWater,p/240.+vec2(t*.004,t*.0025)).rgb/uMWater;
  vec3 r=vec3(1.);
  r=mix(r,mix(vec3(1.),g,n1)*mix(vec3(1.),f,n2*.45*(1.-n1*.6)),wG);
  r=mix(r,mix(vec3(1.),o,max(n1,n2*.6)),wF);
  r=mix(r,mix(vec3(1.),m,max(n1,n2*.5)),wM*(1.-smoothstep(.25,.5,lum)));
  r=mix(r,mix(vec3(1.),w,n2),wW);
  r=pow(r,vec3(1.6));float k=rabNT(uArtGrain,p/9.).g/.37;
  r*=1.+(rabVN(p/1100.+vec2(11.,5.))-.5)*.16*(wG+wF*.5);   /* the lie of the land, light and dark a kilometre across, over the game's pictures' own repeat */
  r*=mix(1.,k,n1*.35*(1.-smoothstep(60.,600.,dist)));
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
 vec2 uv=vec2(fract(a),clamp(v,.002,.998));
#if defined(GL_EXT_shader_texture_lod) || __VERSION__ >= 300
 float b1=fract(a+.5),x1=dFdx(uv.x),x2=dFdx(b1),y1=dFdy(uv.x),y2=dFdy(b1);vec4 c=texture2DGradEXT(uSky,uv,vec2(abs(x1)<abs(x2)?x1:x2,dFdx(v)),vec2(abs(y1)<abs(y2)?y1:y2,dFdy(v)));   /* no smallest-mip line down the sky where the picture wraps */
#else
 vec4 c=texture2D(uSky,uv);
#endif
if(uShow<.5)discard;gl_FragColor=c;}`;
  const m=new THREE.Mesh(new THREE.SphereGeometry(1,48,24),new THREE.ShaderMaterial({vertexShader:VERT,fragmentShader:FRAG,uniforms:u,side:THREE.BackSide,depthWrite:false,depthTest:true,fog:false,extensions:{derivatives:true,shaderTextureLOD:true}}));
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

/* ---------- cumulus: fair-weather clouds, each a cluster of soft camera-facing puffs ----------
   cumulus(THREE, {seed, quality: 'high' | 'low'}) -> a mesh (one instanced draw for the puffs, one for the fog inside a cloud,
   both in a group) to add beside the dome; all sizes in metres. Its userData:
     field(sky name)            the clusters for that sky, made from the seed (the same seed and sky always give the same clouds)
     update(camera, dt, look)   once a frame: places, lights and sorts the puffs about the camera. look: {sky, k (the sky's
                                settings), sun: [x, y, z] towards the sun, fog: {colour (linear), density | near, far}, above (the
                                cloud deck's height)}
     count                      the puffs drawn last frame; clusters, the clusters in the field; inside, how far in a cloud
     dispose()                  takes it out of its parent and frees its geometry and materials (the puff picture is shared)
   The field is a square of side 2 x reach, tiled round the camera, so the clouds wrap as it flies; they drift on the wind and
   fade into the haze by reach. Low: a shorter reach, fewer clouds, fewer puffs. */
const CU={clear:{base:1150,n:110,size:1,tall:1,wind:[5,2.2],warm:.45,lit:1.02,shade:[.5,.56,.67],rim:.3,rimC:[1,.99,.95]},
  overcast:{base:780,n:130,size:1.45,tall:.85,wind:[7,3],lit:[.75,.77,.81],shade:[.53,.56,.61],rim:0,rimC:[1,1,1]},
  evening:{base:1350,n:30,size:1.2,tall:1,wind:[3,1.4],warm:.8,lit:1.06,shade:[.47,.4,.36],rim:1,rimC:[1,.76,.4]}};
const CQ={high:{reach:16000,puffs:2400,per:1},low:{reach:9500,puffs:700,per:.55}};
function rng(seed){let s=seed>>>0||1;return ()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};}
function hash(str){let h=2166136261;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}return h;}
/* the clusters of one sky: [{x, z (in the tile), w (across), h (tall), puffs: [{x, y, z (y above the base), r, rot, v, nx, ny, nz, hf}]}] */
function cumulusField(seed,name,quality){const C=CU[name]||CU.clear,Q=CQ[quality]||CQ.high,T=2*Q.reach,R=rng(hash(seed+':'+name+':cumulus')),out=[];
  const n=Math.max(1,Math.round(C.n*(T*T)/(32000*32000)));let total=0;
  for(let i=0;i<n;i++){const w=Math.max(300,Math.min(C.size>1?1650:1500,(300+1200*Math.pow(R(),1.3))*C.size)),h=Math.max(170,Math.min(750,w*(.28+.24*R())*C.tall)),
      squash=.55+.4*R(),ang=R()*Math.PI*2,ca=Math.cos(ang),sa=Math.sin(ang),np=Math.round(Math.max(7,Math.min(40,6+w/42))*Q.per),puffs=[];
    const towers=1+Math.floor(R()*3),tw=[];for(let t=0;t<towers;t++){const a=R()*6.283,d=R()*.5;tw.push([Math.cos(a)*d,Math.sin(a)*d*squash,.7+.3*R()]);}
    for(let j=0;j<np;j++){const base=j<np*.4;   /* the first puffs make the flat base, the rest the heaped tops */
      let u,v,q,y,r;
      if(base){const a=R()*6.283,d=Math.sqrt(R())*.92;u=Math.cos(a)*d;v=Math.sin(a)*d*squash;q=Math.hypot(u,v/squash);r=w*(.13+.08*R())*(1-.35*q);y=r*(.25+.25*R());}
      else{const t=tw[j%towers],a=R()*6.283,d=Math.pow(R(),.8)*.6;u=t[0]+Math.cos(a)*d;v=t[1]+Math.sin(a)*d*squash;q=Math.min(1,Math.hypot(u,v/squash));
        const top=h*t[2]*Math.pow(Math.max(0,1-q*q),.6);r=w*(.1+.09*R())*(1-.3*q);y=Math.max(r*.4,Math.min(h-r*.55,top*(.35+.65*R())));}
      const x=(u*ca-v*sa)*w*.5,z=(u*sa+v*ca)*w*.5;
      let nx=x,ny=y-h*.3,nz=z;const l=Math.hypot(nx,ny*1.4,nz)||1;
      puffs.push({x,y,z,r,rot:R()*6.283,v:Math.floor(R()*4),nx:nx/l,ny:ny*1.4/l,nz:nz/l,hf:Math.min(1,y/h)});}
    total+=puffs.length;out.push({x:R()*T,z:R()*T,w,h,puffs});}
  if(total>Q.puffs){const f=Q.puffs/total;for(const c of out)c.puffs.length=Math.max(7,Math.floor(c.puffs.length*f));}   /* within the budget */
  out.tile=T;out.reach=Q.reach;out.base=C.base;out.style=C;return out;}
let PUFF=null;
/* the puff picture, made here: four soft heaped blobs in a 2 x 2 sheet, alpha their thickness, red a little light and shade within */
function puffTexture(THREE){if(PUFF)return PUFF;const N=256,H=128,px=new Uint8Array(N*N*4),R=rng(77);
  const G=32,grid=[];for(let i=0;i<G*G;i++)grid.push(R());const vn=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy),g=(a,b)=>grid[((b&(G-1))*G)+(a&(G-1))];
    return g(i,j)*(1-sx)*(1-sy)+g(i+1,j)*sx*(1-sy)+g(i,j+1)*(1-sx)*sy+g(i+1,j+1)*sx*sy;};
  const vp=(x,y,P)=>{const i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy),g=(a,b)=>grid[((((b%P)+P)%P)*61+(((a%P)+P)%P)*37+P)%(G*G)];   /* the same, repeating every P */
    return g(i,j)*(1-sx)*(1-sy)+g(i+1,j)*sx*(1-sy)+g(i,j+1)*(1-sx)*sy+g(i+1,j+1)*sx*sy;};
  const fbm=(x,y)=>{let a=0,s=.5,f=1;for(let o=0;o<5;o++){a+=vn(x*f,y*f)*s;s*=.5;f*=2.03;}return a/.97;};
  const ss=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
  for(let v=0;v<4;v++){const ox=(v&1)*H,oy=(v>>1)*H,sh=v*7.3;
    for(let y=0;y<H;y++)for(let x=0;x<H;x++){const u=(x+.5)/H*2-1,w=(y+.5)/H*2-1,r=Math.hypot(u,w),n=fbm(u*2.2+sh,w*2.2+sh*.7),m=fbm(u*5+sh*1.3,w*5-sh);
      let a=ss(.98,.62,r+(n-.5)*.62+(m-.5)*.22)*(1-ss(.9,.99,r));a=1-Math.pow(1-a*(.9+.1*m),2.4);   /* thick inside, soft only at the fringe */
      const k=((oy+y)*N+ox+x)*4;px[k]=Math.round(255*Math.max(0,Math.min(1,.35+.9*(m-.5)+.5*(n-.5)+.4)));px[k+2]=px[k];px[k+3]=Math.round(255*a);}}
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){let t=0,sc=.5;for(let o=0,P=6;o<4;o++,P*=2,sc*=.5)t+=sc*vp(x/N*P,y/N*P,P);t/=.9375;px[(y*N+x)*4+1]=Math.round(255*Math.max(0,Math.min(1,(t-.5)*1.8+.5)));}   /* green: fine detail that tiles */
  PUFF=new THREE.DataTexture(px,N,N,THREE.RGBAFormat);PUFF.wrapS=PUFF.wrapT=THREE.RepeatWrapping;PUFF.magFilter=THREE.LinearFilter;PUFF.minFilter=THREE.LinearMipmapLinearFilter;PUFF.generateMipmaps=true;PUFF.needsUpdate=true;return PUFF;}
const CVS=`attribute vec3 iPos;attribute vec4 iA,iB;uniform vec3 uCam,uSun;uniform float uReach,uFogD,uFogN,uFogF;
varying vec2 vUv,vQ,vN;varying float vA,vSunP,vSR,vSU,vSC,vFog,vFwd,vY,vDet;
void main(){vec3 C=(modelMatrix*vec4(iPos,1.)).xyz;vec3 bk=uCam-C;bk=length(bk)>.001?normalize(bk):vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);vec3 rw=cross(vec3(0.,1.,0.),bk),rc=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);float rl=length(rw);vec3 rt=normalize(mix(rc,rw/max(rl,1e-4),smoothstep(.02,.25,rl)));rt=normalize(rt-bk*dot(rt,bk));vec3 up=cross(bk,rt);   /* each puff faces the eye but stays upright in the world, so it does not tilt when the plane banks */
 float c=cos(iA.y),s=sin(iA.y);vec2 q=mat2(c,s,-s,c)*position.xy;float r=iA.x;
 vec3 W=C+(rt*q.x+up*q.y)*r*1.3;vec3 toC=C-uCam;float d=length(toC),dh=length(toC.xz);
 vUv=(position.xy*.5+.5)*.5+vec2(mod(iA.z,2.),floor(iA.z/2.))*.5;vQ=q;vN=position.xy*.8+vec2(iA.y*.37,iA.y*.61);
 vA=iB.w*smoothstep(r*.45,r*1.25,d)*smoothstep(30.,60.,d)*(1.-smoothstep(uReach*.62,uReach*.97,dh));   /* no hard line as the camera comes through a puff; gone into the haze by the reach */
 vSunP=dot(iB.xyz,uSun);vSR=dot(rt,uSun);vSU=dot(up,uSun);vSC=dot(bk,uSun);vY=W.y;vDet=iA.w;
 vFwd=pow(max(dot(normalize(toC),uSun),0.),5.);
 vFog=uFogD>0.?1.-exp(-uFogD*uFogD*d*d):smoothstep(uFogN,uFogF,d);
 gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}`;
const CFS=`uniform sampler2D uTex;uniform vec3 uLit,uShade,uFogC,uRimC;uniform float uBase,uDepth,uRim;
varying vec2 vUv,vQ,vN;varying float vA,vSunP,vSR,vSU,vSC,vFog,vFwd,vY,vDet;
void main(){vec4 t=texture2D(uTex,vUv);float dn=texture2D(uTex,vN).g,rr=dot(vQ,vQ),z=sqrt(max(0.,1.-rr));
 float ns=vQ.x*vSR+vQ.y*vSU+z*vSC,L=clamp(.5+.5*(.45*vSunP+.75*ns),0.,1.);
 float low=smoothstep(uBase-uDepth*.1,uBase+uDepth,vY);L*=mix(.5,1.,low);L=mix(L,1.,smoothstep(.55,1.,vDet)*.15);L*=mix(.72,1.,sqrt(z))*(.88+.24*dn);   /* each puff a little darker at its rim: the heaps stand out from each other */
 vec3 col=mix(uShade,uLit,smoothstep(.08*uRim,1.-.12*uRim,L))*(.92+.2*(t.r-.5));
 col+=uRimC*uRim*smoothstep(.1,.8,ns)*pow(1.-z,1.5)*low*.7;   /* the sun's side of each heap rimmed with its light (gold in the evening) */
 col+=mix(uLit,uRimC,uRim)*vFwd*(1.-t.a)*(.55+.6*uRim);   /* light through the thin edges when looking towards the sun */
 float a=clamp(t.a+(dn-.5)*t.a*(1.-t.a)*2.4,0.,1.)*vA*smoothstep(uBase-8.,uBase+22.,vY);   /* a flat base */
 col=mix(col,uFogC,vFog);if(a<.004)discard;gl_FragColor=vec4(col,a);}`;
function cumulus(THREE,o={}){const quality=o.quality==='low'?'low':'high',Q=CQ[quality],MAX=Q.puffs+40,seed=String(o.seed||'rabblings');
  const quad=new THREE.PlaneGeometry(2,2),geo=new THREE.InstancedBufferGeometry();geo.index=quad.index;geo.setAttribute('position',quad.attributes.position);
  const P=new Float32Array(MAX*3),A=new Float32Array(MAX*4),B=new Float32Array(MAX*4);
  const aP=new THREE.InstancedBufferAttribute(P,3),aA=new THREE.InstancedBufferAttribute(A,4),aB=new THREE.InstancedBufferAttribute(B,4);
  for(const a of [aP,aA,aB])if(a.setUsage)a.setUsage(THREE.DynamicDrawUsage);geo.setAttribute('iPos',aP);geo.setAttribute('iA',aA);geo.setAttribute('iB',aB);geo.instanceCount=0;
  const u={uTex:{value:puffTexture(THREE)},uCam:{value:new THREE.Vector3()},uSun:{value:new THREE.Vector3(.4,.7,.3).normalize()},uReach:{value:Q.reach},uFogD:{value:0},uFogN:{value:0},uFogF:{value:1e9},
    uLit:{value:new THREE.Color(1,1,1)},uShade:{value:new THREE.Color(.55,.6,.68)},uFogC:{value:new THREE.Color(.75,.8,.85)},uBase:{value:1000},uDepth:{value:300},uRim:{value:0},uRimC:{value:new THREE.Color(1,1,1)}};
  const mat=new THREE.ShaderMaterial({uniforms:u,vertexShader:CVS,fragmentShader:CFS,transparent:true,depthWrite:false,fog:false});
  const m=new THREE.Mesh(geo,mat);m.frustumCulled=false;m.renderOrder=4;m.name='rab-cumulus';m.userData.noShadow=true;
  /* inside a cloud: a wash of white-grey 35 m in front of the camera, drawn first of the see-through things and writing its depth: what
     is nearer (a cockpit, its panel, your own plane in the chase view, a propeller's blur) still shows, what is further is hidden */
  const fu={uC:{value:new THREE.Color(.85,.87,.9)},uA:{value:0},uD:{value:35}};
  const fogM=new THREE.ShaderMaterial({uniforms:fu,transparent:true,depthWrite:false,fog:false,vertexShader:'uniform float uD;void main(){vec4 c=projectionMatrix*vec4(0.,0.,-uD,1.);gl_Position=vec4(position.xy*c.w,c.z,c.w);}',
    fragmentShader:'uniform vec3 uC;uniform float uA;void main(){gl_FragColor=vec4(uC,uA);}'});
  const fogQ=new THREE.Mesh(new THREE.PlaneGeometry(2,2),fogM);fogQ.frustumCulled=false;fogQ.renderOrder=-1000;fogQ.visible=false;fogQ.name='rab-cumulus-inside';m.add(fogQ);
  let F=null,fname='',drift=[0,0],inside=0;const at=new THREE.Vector3(),wp=new THREE.Vector3(),order=[],tmp=[];
  m.userData.field=name=>{if(name!==fname||!F){fname=name;F=cumulusField(seed,name,quality);m.userData.clusters=F.length;}return F;};
  m.userData.count=0;m.userData.inside=0;m.userData.quality=quality;
  m.userData.update=(camera,dt,look={})=>{const field=m.userData.field(look.sky||'clear'),C=field.style,T=field.tile,k=look.k;
    drift[0]=(drift[0]+dt*C.wind[0])%T;drift[1]=(drift[1]+dt*C.wind[1])%T;
    at.copy(camera.position);if(m.parent)m.parent.worldToLocal(at);   /* the parent may sit away from the world's origin (Aces' map does) */
    camera.getWorldPosition(wp);u.uCam.value.copy(wp);
    const base=field.base;m.position.set(0,0,0);wp.set(0,base,0);if(m.parent)m.parent.localToWorld(wp);u.uBase.value=wp.y;u.uDepth.value=320*C.tall;
    if(look.sun)u.uSun.value.set(look.sun[0],look.sun[1],look.sun[2]).normalize();
    /* light: the sky's sun on the sunny side, grey-blue (the sky's own) underneath; the overcast greyer and flatter */
    if(k){const s=k.sun;if(Array.isArray(C.lit))u.uLit.value.setRGB(C.lit[0],C.lit[1],C.lit[2]);else u.uLit.value.setRGB((1+(s[0]-1)*C.warm)*C.lit,(1+(s[1]-1)*C.warm)*C.lit,(1+(s[2]-1)*C.warm)*C.lit);
      u.uShade.value.setRGB(C.shade[0],C.shade[1],C.shade[2]);u.uRim.value=C.rim;u.uRimC.value.setRGB(C.rimC[0],C.rimC[1],C.rimC[2]);}
    const fg=look.fog;if(fg){u.uFogC.value.copy(fg.colour);if(u.uFogC.value.convertLinearToSRGB)u.uFogC.value.convertLinearToSRGB();u.uFogD.value=fg.density||0;u.uFogN.value=fg.near||0;u.uFogF.value=fg.far||1e9;}
    m.renderOrder=look.above&&u.uCam.value.y>look.above?4:6;   /* drawn after the cloud deck from below it (the deck is further off), before it from above */
    /* the clusters about the camera, back to front, their puffs roughly so too */
    order.length=0;const half=T/2,R2=field.reach*field.reach;
    for(const c of field){let dx=((c.x+drift[0]-at.x)%T+T+half)%T-half,dz=((c.z+drift[1]-at.z)%T+T+half)%T-half;const d2=dx*dx+dz*dz;
      if(d2>R2)continue;c.ox=at.x+dx;c.oz=at.z+dz;c.d2=d2+Math.pow(base+c.h*.5-at.y,2);order.push(c);}
    order.sort((a,b)=>b.d2-a.d2);let n=0,ins=0;
    for(const c of order){tmp.length=0;for(const p of c.puffs){const x=c.ox+p.x,y=base+p.y,z=c.oz+p.z,dd=(x-at.x)**2+(y-at.y)**2+(z-at.z)**2;p.dd=dd;tmp.push(p);
        if(dd<p.r*p.r){const f=1-Math.sqrt(dd)/p.r;if(f>ins)ins=f;}}
      tmp.sort((a,b)=>b.dd-a.dd);
      for(const p of tmp){if(n>=MAX)break;P[n*3]=c.ox+p.x;P[n*3+1]=base+p.y;P[n*3+2]=c.oz+p.z;A[n*4]=p.r;A[n*4+1]=p.rot;A[n*4+2]=p.v;A[n*4+3]=p.hf;B[n*4]=p.nx;B[n*4+1]=p.ny;B[n*4+2]=p.nz;B[n*4+3]=1;n++;}}
    geo.instanceCount=n;aP.needsUpdate=aA.needsUpdate=aB.needsUpdate=true;m.userData.count=n;
    if(at.y<base)ins=0;inside+=(Math.min(1,ins*2.2)-inside)*Math.min(1,dt*5);m.userData.inside=inside;
    fogQ.visible=inside>.01;fogM.depthWrite=inside>.35;   /* thinly in, far clouds still show through */
    fu.uA.value=Math.min(.94,inside*.94);fu.uC.value.setRGB(.86,.88,.9).lerp(u.uLit.value,.14).lerp(u.uShade.value,.2);};
  m.userData.dispose=()=>{if(m.parent)m.parent.remove(m);geo.dispose();quad.dispose();mat.dispose();fogQ.geometry.dispose();fogM.dispose();m.userData.disposed=true;};
  return m;}

/* the Rabblings sky for a flight game: the panorama in place of the drawn sky (render/sky.js) once its picture is in, turned so
   its sun is where the sunlight comes from, the sunlight raised to the panorama's sun and coloured for it, the haze drawn to its
   horizon, a cloud layer above; and a Sky button in the flight bar (#flybar) that changes the weather, kept in the game's settings.
   Below the deck, cumulus (see cumulus above), unless turned off with the Clouds button beside Sky (kept as 'cumulus').
     skyLook(game, {on: () => the Rabblings sky is on, lights: scene -> {sun, hemi}, quality: () => 'high' | 'low'})
       -> {apply(S, THREE, scene, camera, dt)   once a frame after the drawn sky's light (S: the look's record for a ground,
                                                with S.land and S.sky); hide(S) (the cumulus freed); dispose(S) (all freed,
                                                for a ground thrown away); get(); set(name); next(); label();
           cumulus() / cumulus(true | false)   whether the cumulus are on} */
function skyLook(game,o){const KEEP=root.RabOptions&&root.RabOptions.store?root.RabOptions.store(game):null,ALL=Object.keys(SKIES),NAME={clear:'Clear',overcast:'Overcast',evening:'Evening'};
  let v=(()=>{try{const q=new URLSearchParams(root.location.search).get('sky');if(ALL.includes(q))return q;}catch(e){}const k=KEEP?KEEP.get('weather','clear'):'clear';return ALL.includes(k)?k:'clear';})();
  let cu=(()=>{try{const q=new URLSearchParams(root.location.search).get('cumulus');if(q==='0'||q==='1')return q==='1';}catch(e){}return KEEP?KEEP.get('cumulus',true)!==false:true;})();
  const label=()=>{const d=root.document;if(!d)return;const b=d.getElementById('skyb');if(b){b.textContent=NAME[v];b.hidden=!o.on();}const c=d.getElementById('cumb');if(c){c.textContent=cu?'Clouds':'No clouds';c.hidden=!o.on();}};
  const set=x=>{if(ALL.includes(x)){v=x;if(KEEP)KEEP.set('weather',v);label();}},next=()=>set(ALL[(ALL.indexOf(v)+1)%ALL.length]);
  const cumulusOn=x=>{if(x!==undefined){cu=!!x;if(KEEP)KEEP.set('cumulus',cu);label();}return cu;};
  if(root.document){const add=()=>{const bar=document.getElementById('flybar');if(!bar||document.getElementById('skyb'))return;const b=document.createElement('button');b.id='skyb';
      b.title='The weather in the Rabblings sky: Clear, Overcast or Evening. Press to change.';b.onclick=next;bar.append(b);
      const c=document.createElement('button');c.id='cumb';c.title='Heaped clouds below the cloud deck, which you can fly through. Press to turn them on or off (off is quicker on slow phones).';c.onclick=()=>cumulusOn(!cu);bar.append(c);label();};
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',add);else add();}
  const freeCumulus=S=>{if(S.cumulus){S.cumulus.userData.dispose();S.cumulus=null;}};
  function hide(S){if(S.dome){S.dome.visible=false;S.clouds.visible=false;}freeCumulus(S);}
  function dispose(S){freeCumulus(S);for(const k of ['dome','clouds'])if(S[k]){if(S[k].parent)S[k].parent.remove(S[k]);S[k].geometry.dispose();S[k].material.dispose();S[k]=null;}}
  /* force (optional): a sky to show this once in place of the one chosen (a mission's weather), or null for none: the drawn
     sky (render/sky.js) shows instead, for the night and the twilight */
  function apply(S,THREE,scene,camera,dt,force){if(!root.document)return;
    if(!S.dome){S.dome=dome(THREE);S.clouds=cloudLayer(THREE);S.land.group.add(S.dome,S.clouds);}
    const k=force===null?null:S.dome.userData.use(force||v),ok=!!k;S.dome.visible=ok;S.clouds.visible=ok;if(S.sky)S.sky.mesh.visible=!ok;if(!ok){freeCumulus(S);return;}
    const {sun,hemi}=o.lights(scene),up=k.up*Math.PI/180;
    if(sun){const p=sun.position,az=Math.atan2(p.z,p.x),c=Math.cos(up);sun.position.set(Math.cos(az)*c,Math.sin(up),Math.sin(az)*c).multiplyScalar(1000);
      S.dome.userData.turn([sun.position.x,sun.position.y,sun.position.z]);sun.color.setRGB(k.sun[0],k.sun[1],k.sun[2]);sun.intensity*=k.power;}
    if(hemi){hemi.intensity*=k.ambient;if(k.sun[2]<.5)hemi.color.lerp(new THREE.Color(k.horizon[0],k.horizon[1],k.horizon[2]),.35);}
    const f=scene.fog;if(f&&f.isFogExp2){const H=k.horizon;f.color.setRGB(H[0],H[1],H[2]);if(f.color.convertSRGBToLinear)f.color.convertSRGBToLinear();}
    S.clouds.userData.style(k);S.clouds.userData.update(camera,dt,f?f.color:null);
    const q=o.quality?o.quality():'high';
    if(S.cumulus&&(!cu||S.cumulus.userData.quality!==q))freeCumulus(S);   /* turned off, or Quality changed: made again at the new size */
    if(cu){if(!S.cumulus){S.cumulus=cumulus(THREE,{seed:game,quality:q});S.land.group.add(S.cumulus);}
      const sp=sun?sun.position:null;S.cumulus.userData.update(camera,dt,{sky:v,k,sun:sp?[sp.x,sp.y,sp.z]:null,above:S.clouds.position.y,
        fog:f?{colour:f.color,density:f.isFogExp2?f.density:0,near:f.near,far:f.far}:null});}
    return k;}
  return {apply,hide,dispose,get:()=>v,set,next,label,cumulus:cumulusOn,ALL};}

const api={skyLook,textures,sky,SKIES,MEAN,groundGLSL,dome,cloudLayer,cumulus,cumulusField,puffTexture,CUMULUS:CU,runways,BASE};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyArt=api;
})(typeof window!=='undefined'?window:globalThis);
