/* Rabblings Engine, shared by the flight games: trials of a more modern look (branch rbgfx, proofs only). Our own code.
   Each trial is off unless asked for, by the page's address (?gfx=fields,grade,shadows or ?gfx=all, ?gfx=none) or
   kept in the browser (localStorage 'rabblings.gfx', the same words). Nothing here reads any game's files.

     RabFlyGfx.on(k)                 'fields' | 'grade' | 'shadows': is that trial on
     RabFlyGfx.fieldsGLSL            fragment code: rabFurrow(p) and rabFields(col, p, dist), a countryside of fields,
                                     hedgerows, tracks and copses laid over the game's own open land near the plane, at
                                     the size real fields are (strips 30 to 140 m wide, parcels 140 to 420 m), turned
                                     its own way in each stretch of country about 2 km across
     RabFlyGfx.kinds(THREE, ground, kindOf)   a small texture of the map's own squares, one texel a square: where the
                                     fields may go (open land, farmland, the grass beside roads and rivers), and where not
                                     (villages, aerodromes, trenches, the front's wrecked land). ground is the map as
                                     flight/land.js takes it ({n, nd, square(x, y)}); kindOf(pictureName) names its kind
     RabFlyGfx.before(renderer, scene, camera, land, o)   just before the frame is drawn: the grade (a filmic tone curve
                                     with a little colour) and the sun's shadows near the camera; land null (the hangar,
                                     the rooms) puts the plain picture back. o: {low (Low quality), planes, objects}
     RabFlyGfx.after(scene)          just after: the sun is put back where the rest of the page expects it
     RabFlyGfx.use({grade, shadows}) a game turns these on as its own look (Rabblings Skies does: the grade always,
                                     the shadows on High), whatever the address says
     RabFlyGfx.heightHaze(THREE, {base, scale})   the haze thins with height: thick in the valleys, clear high up
                                     (an exponential haze whose density halves every scale * 0.69 metres above base). Every
                                     material compiled after this call takes it; the haze at the ground is as before
     before(..., o.dusk)             0..1 how far into dusk or dawn: the fill light is kept up so the ground is not lost */
(function(root){
'use strict';
const ALL=['fields','grade','shadows'];
const want=(()=>{let s=null;try{s=new URLSearchParams(root.location.search).get('gfx');}catch(e){}
  if(s==null){try{s=root.localStorage.getItem('rabblings.gfx');}catch(e){}}
  if(!s||s==='none')return new Set();return new Set(s==='all'?ALL:s.split(',').map(x=>x.trim()));})();
const forced=new Set();const on=k=>want.has(k)||forced.has(k);
function use(o){for(const k of ALL){if(o&&o[k])forced.add(k);else if(o&&o[k]===false)forced.delete(k);}}

/* ---------- the fields ---------- */
const fieldsGLSL=`
uniform sampler2D uKind,uArtMud0;uniform vec4 uKindM;uniform vec3 uSunG;
float gH(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 gH2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float gN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gH(i),gH(i+vec2(1.,0.)),f.x),mix(gH(i+vec2(0.,1.)),gH(i+1.),f.x),f.y);}
mat2 gR(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
/* a stretch of country about 2 km across with its own lie of the fields: the nearest of a jittered grid of points */
vec4 gRegion(vec2 p){vec2 g=p/2100.,gi=floor(g);float b=9.,s=9.;vec2 id=vec2(0.);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 c=gi+vec2(float(i),float(j));vec2 o=c+.15+.7*gH2(c);float d=length(g-o);if(d<b){s=b;b=d;id=c;}else if(d<s)s=d;}
  return vec4(id,(s-b)*1050.,gH(id)*3.14159);}
/* where p falls in its field: x the field's own number, y metres to the parcel's edge, z metres to the strip's edge,
   w 1 where the parcel is hedged */
vec4 gField(vec2 p,vec4 R){vec2 q=gR(R.w)*p;float H=mix(150.,280.,gH(R.xy+3.1));float row=floor(q.y/H);
  float W=mix(170.,430.,gH(vec2(row,R.x+5.)));float qx=q.x+gH(vec2(row,7.+R.y))*W;float ci=floor(qx/W);vec2 cell=vec2(ci,row)+R.xy*57.;
  vec2 lc=vec2((qx/W-ci)*W,(q.y/H-row)*H);float ns=floor(1.+gH(cell)*3.99);float sw=W/ns,si=floor(lc.x/sw),sx=lc.x-si*sw;
  float eP=min(min(lc.x,W-lc.x),min(lc.y,H-lc.y)),eS=min(sx,sw-sx);
  return vec4(gH(cell*1.31+si*7.7),eP,eS,step(.35,gH(cell+11.)));}
float gHedge(vec2 p,vec4 R,vec4 F,float pw){float w=3.+2.2*gN(p/6.);float t=smoothstep(.25,.45,gN(p/13.+F.x*9.));   /* gaps between the trees */
  float h=F.w*(1.-smoothstep(w-pw,w+pw,F.y))*t;return h*min(1.,w/pw);}
vec2 rabFurrow(vec2 p){vec4 R=gRegion(p);vec4 F=gField(p,R);float a=R.w+(F.x>.5?1.5708:0.);return (gR(a)*p)/11.;}
float gAllow(vec2 p){vec2 cu=vec2(p.x,-p.y)*uKindM.x;return texture2D(uKind,(floor(cu)+.5)/uKindM.yz).r*uKindM.w;}
vec3 rabMud(vec2 p){vec2 cu=vec2(p.x,-p.y)*uKindM.x;if(texture2D(uKind,(floor(cu)+.5)/uKindM.yz).b>.5)return uMMud;   /* a railway's bed is not ploughed either */
  if(gAllow(p)>.01)return texture2D(uArtMud,rabFurrow(p)).rgb;if(texture2D(uKind,(floor(cu)+.5)/uKindM.yz).g>.5)return texture2D(uArtMud0,p/90.).rgb*vec3(.76,.7,.64);return uMMud;}   /* the front's churned earth is not ploughed: the shared mud there */
vec3 rabFields(vec3 col,vec2 p,float dist){
  float allow=gAllow(p);
  float fade=1.-smoothstep(4500.,11000.,dist);if(allow<.01||fade<.01)return col;
  float lum=dot(col,vec3(.3,.59,.11)),gr=col.g-max(col.r,col.b)*.92,water=smoothstep(.01,.05,col.b-max(col.r,col.g));
  float green=smoothstep(-.025,.015,gr)*(1.-water)*(allow>.9?1.:smoothstep(.04,.07,lum));   /* in woods, hills and lakes only on their open grass */
  float pw=.25+dist*.0016;   /* about how much ground one pixel covers */
  vec2 pq=p+(vec2(gN(p/70.),gN(p/70.+9.))-.5)*7.;vec4 R=gRegion(pq),F=gField(pq,R);float id=F.x,k=fade*allow;
  float v=.9+.2*gH(vec2(id*91.,3.)),s=clamp(lum/.093,.75,1.3)*v;vec3 m;
  if(id<.28)m=col*v;                                                /* meadow: the game's own grass */
  else if(id<.47)m=vec3(.24,.18,.065)*s;                            /* wheat, ripe */
  else if(id<.55)m=vec3(.31,.24,.085)*s;                           /* stubble, cut */
  else if(id<.68){m=vec3(.045,.078,.028)*s;float r=sin(dot(gR(R.w)*p,vec2(0.,6.2832/2.4)));m*=1.-.14*r*(1.-smoothstep(.4,1.2,pw));}   /* beet or potatoes, in rows */
  else if(id<.78)m=vec3(.11,.15,.045)*s;                            /* young green crop */
  else if(id<.88)m=vec3(.16,.13,.055)*s;                            /* fallow, going brown */
  else m=mix(texture2D(uArtMud,rabFurrow(p)).rgb,vec3(.085,.058,.036),.45)*s;                  /* ploughed */
  m*=.92+.16*gN(p/38.+id*17.);                                      /* each field a little uneven */
  float edge=1.-smoothstep(.8,.8+pw,min(F.z,F.y));m=mix(m,vec3(.2,.17,.1)*s,edge*.55*min(1.,1.6/pw));   /* the headland between strips */
  vec3 c=mix(col,m,green*k);
  /* copses: small woods here and there in the open country */
  float cop=smoothstep(.835,.845,gN(p/150.+R.xy*3.)+.06*gN(p/9.)-.03);
  /* hedgerows round some parcels, and their shadows thrown along the sun */
  float hg=gHedge(p,R,F,pw);vec2 ps=p+uSunG.xy*6.;vec4 Rs=gRegion(ps),Fs=gField(ps,Rs);float sh=gHedge(ps,Rs,Fs,pw);
  float tree=max(hg,cop)*green*k;vec3 crown=vec3(.028,.045,.016)*(.6+.8*gN(p/4.))*(.8+.4*gN(p/23.));
  c*=1.-.45*max(sh,smoothstep(.835,.845,gN(ps/150.+Rs.xy*3.)+.06*gN(ps/9.)-.03))*green*k*(1.-tree);
  c=mix(c,crown,tree);
  /* the farm tracks where two stretches of country meet */
  float tr=(1.-smoothstep(2.2-pw*.5,2.2+pw,R.z))*min(1.,2.2/pw)*green*k*(1.-tree);c=mix(c,vec3(.19,.16,.105)*clamp(lum/.093,.75,1.3),tr*.8);
  return c;}`;

function kinds(THREE,G,kindOf){const n=G.n,nd=G.nd,px=new Uint8Array(n*nd*4);const VAL={open:255,fields:255,scarred:255,road:255,rail:255};   /* rivers, woods, lakes and hills stay the game's own: their light speckle is not open grass */
  const memo=new Map(),FRONT={trench:256,wrecked:256,scarred:256};for(let y=0;y<nd;y++)for(let x=0;x<n;x++){const s=G.square(x,y),key=s&&s.key;let v=memo.get(key);if(v===undefined){{const k=kindOf(key);v=(VAL[k]||0)|(FRONT[k]||0)|(k==='rail'?1<<16:0);}memo.set(key,v);}const i=(y*n+x)*4;px[i]=v&255;px[i+1]=v&256?255:0;px[i+2]=v>>16?255:0;px[i+3]=255;}
  const t=new THREE.DataTexture(px,n,nd,THREE.RGBAFormat);t.magFilter=t.minFilter=THREE.NearestFilter;t.generateMipmaps=false;t.needsUpdate=true;return t;}

/* ---------- the grade: a filmic curve (ACES, fitted) eased with the plain picture, a touch more colour and warmth ---------- */
let gradeDone=false;
function gradeChunk(THREE){if(gradeDone)return;gradeDone=true;const C=THREE.ShaderChunk;
  C.tonemapping_pars_fragment=C.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',
   `vec3 CustomToneMapping( vec3 color ) { color *= toneMappingExposure;
     vec3 a = ( color * ( 2.51 * color + 0.03 ) ) / ( color * ( 2.43 * color + 0.59 ) + 0.14 );
     vec3 c = mix( color, a, 0.8 );
     float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
     c = mix( vec3( l ), c, 0.94 );
     c *= mix( vec3( 0.96, 0.98, 1.05 ), vec3( 1.04, 1.0, 0.94 ), smoothstep( 0.0, 0.6, l ) );
     return clamp( c, 0.0, 1.0 ); }`);}

/* ---------- the sun's shadows, near the camera ---------- */
let shadowOn=false,saved=null,lastSet=null;const dir=[.4,.8,.3];
function lightsOf(scene){let sun=null,hemi=null;for(const c of scene.children){if(c.isDirectionalLight&&!sun)sun=c;if(c.isHemisphereLight&&!hemi)hemi=c;}return {sun,hemi};}
let tick=0;
function mark(obj,cast,recv){obj.traverse(m=>{if(!m.isMesh||m.userData.noShadow)return;const tr=m.material&&(Array.isArray(m.material)?m.material.some(x=>x.transparent):m.material.transparent);m.castShadow=cast&&!tr;m.receiveShadow=recv;});}
function before(renderer,scene,camera,land,o){o=o||{};const THREE=root.THREE,fly=!!land;
  const grade=fly&&on('grade');gradeChunk(THREE);
  const tm=grade?THREE.CustomToneMapping:THREE.NoToneMapping;if(renderer.toneMapping!==tm){renderer.toneMapping=tm;}
  renderer.toneMappingExposure=grade?1.0:1;
  const {sun,hemi}=lightsOf(scene);
  if(grade&&sun&&hemi&&!o.keepLight){saved=saved||{};saved.si=sun.intensity;saved.hi=hemi.intensity;const dk=Math.max(0,Math.min(1,o.dusk||0));sun.intensity*=1.3-.2*dk;hemi.intensity*=.72+.5*dk;}   /* more sun, less flat fill; at dusk the fill kept up */
  const sh=fly&&on('shadows')&&!o.low&&sun;
  if(renderer.shadowMap.enabled!==!!sh){renderer.shadowMap.enabled=!!sh;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.needsUpdate=true;
    scene.traverse(m=>{if(m.material){for(const x of Array.isArray(m.material)?m.material:[m.material])x.needsUpdate=true;}});}
  if(sun)sun.castShadow=!!sh;
  if(sh){const S=sun.shadow;if(S.mapSize.x!==2048){S.mapSize.set(2048,2048);if(S.map){S.map.dispose();S.map=null;}}
    const B=160;Object.assign(S.camera,{left:-B,right:B,top:B,bottom:-B,near:100,far:4200});S.camera.updateProjectionMatrix();S.bias=-.0004;S.normalBias=.04;
    /* the sun's direction: as the page last set it (a point, its distance from the middle of the world) */
    const p=sun.position;if(!lastSet||p.x!==lastSet[0]||p.y!==lastSet[1]||p.z!==lastSet[2]){const l=p.length()||1;dir[0]=p.x/l;dir[1]=p.y/l;dir[2]=p.z/l;}
    const f=new THREE.Vector3(0,0,-1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())),c=camera.getWorldPosition(new THREE.Vector3()).addScaledVector(f,40);
    saved=saved||{};saved.sp=[p.x,p.y,p.z];sun.target.position.copy(c);sun.position.set(c.x+dir[0]*2000,c.y+dir[1]*2000,c.z+dir[2]*2000);sun.target.updateMatrixWorld();sun.updateMatrixWorld();
    if(land&&land.group)for(const m of land.group.children)if(m.isMesh){m.receiveShadow=true;m.castShadow=false;}
    if((tick++%30)===0){if(o.objects)mark(o.objects,true,true);for(const g of o.planes||[])mark(g,true,true);}}
  return {shadows:!!sh,grade};}
function after(scene){const {sun,hemi}=lightsOf(scene);if(!saved)return;
  if(sun&&saved.sp){sun.position.set(...saved.sp);lastSet=saved.sp.slice();sun.target.position.set(0,0,0);sun.target.updateMatrixWorld();}
  if(sun&&saved.si!=null){sun.intensity=saved.si;}if(hemi&&saved.hi!=null)hemi.intensity=saved.hi;saved=null;}

/* ---------- haze that thins with height ---------- */
let hazeDone=false;
function heightHaze(THREE,o){if(hazeDone)return;hazeDone=true;o=o||{};const C=THREE.ShaderChunk,base=(o.base||0).toFixed(1),sc=(o.scale||1100).toFixed(1);
  C.fog_pars_vertex=C.fog_pars_vertex.replace('varying float fogDepth;','varying float fogDepth;\n varying float fogY;');
  C.fog_vertex=C.fog_vertex.replace('fogDepth = - mvPosition.z;','fogDepth = - mvPosition.z;\n fogY = ( mvPosition.xyz * mat3( viewMatrix ) ).y;');
  C.fog_pars_fragment=C.fog_pars_fragment.replace('varying float fogDepth;','varying float fogDepth;\n varying float fogY;');
  /* the haze met along the way from the eye: the density's mean over the heights the way passes through */
  C.fog_fragment=C.fog_fragment.replace('float fogFactor = 1.0 - exp( - fogDensity * fogDensity * fogDepth * fogDepth );',
   `float hc = ( cameraPosition.y - ${base} ) / ${sc}, hp = ( cameraPosition.y + fogY - ${base} ) / ${sc}, dh = hp - hc;
    float ec = exp( - max( hc, -1.0 ) ), mean = abs( dh ) < 0.01 ? ec : ( ec - exp( - max( hp, -1.0 ) ) ) / dh;
    float fd = fogDepth * clamp( mean, 0.42, 1.6 );
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * fd * fd );
    fogFactor = max( fogFactor, smoothstep( 16000.0, 55000.0, fogDepth ) * 0.88 );   /* far off the land always goes into the haze, high up too: no edge to the world */`);}
const api={on,use,ALL,fieldsGLSL,kinds,before,after,heightHaze,get wanted(){return [...want];}};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyGfx=api;
})(typeof window!=='undefined'?window:globalThis);
