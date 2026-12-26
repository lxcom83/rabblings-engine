/* Rabblings Engine, shared by the flight games: smoke, fire, flashes and sparks, a soft shadow under a plane near the
   ground, and a propeller's blur. Our own code and our own made-up pictures; nothing of any game's.

     RabFlyFx.create(THREE, scene, {max, order}) -> {   (order: added to the draws' render order, to draw them after a game's own see-through things)
       update(dt, camera, {fight, heightAt, rich, paused})  once a frame, before drawing. Reads the fight's own state
                     (flight/fight.js planes: p.pos, p.quat, hp, hp0, shots, dead, falling, still) and makes from it: a
                     flash at the guns for each round fired, sparks and bits where a round hits, thin smoke from a damaged
                     engine and dark smoke when badly hit, fire and black smoke trailing a plane going down, and a burst of
                     fire and a column of smoke where one hits the ground. A plane hit part by part (fight.js e.fx: fire,
                     leak, smoke) trails fire while it burns, smoke by its engine's damage, and a thin mist for a leak. rich false is the plain kind: small flashes and
                     sparks, a burst where a plane comes down, no damage smoke and no falling trail (the fight's own soft
                     puffs stay for that). With rich the fight's own puffs are turned off (fight.noSmoke) and these drawn
                     instead. Nothing else of the fight is changed.
       flash(pos, size), sparks(pos, vel, n), explode(pos, rich)   the same, by hand
       puff(pos, o), glow(pos, o)  one particle of smoke (or spray, steam) or of light, for a game's own fires and splashes:
                     o {life (s), size, to (its size at the end), col [r, g, b], alpha, vel [x, y, z], rise, drag, grav, spin}
       shadow(key, obj, radius, heightAt, sunDir)  a soft dark patch on the ground under obj (any Object3D), turned
                     with it and thrown along the sun, fading out as it climbs; call each frame for each plane that has one
       endShadows()  after the frame's shadow calls: patches not asked for this frame are hidden, and soon put away
       clear(), dispose(), stats() -> {smoke, glow, fires, shadows}
     }
     RabFlyFx.propDisc(THREE, frameGroup) -> a see-through disc the size of a propeller's frames, to stand in for the
                     turning blades at speed (the caller adds it beside the frames and shows it or them)

   Every particle is in one of two instanced billboard draws (smoke, and glow that adds light), so a sky full of smoke
   costs two draws. They take the scene's fog, and the glow fades in it rather than turning the fog's colour. */
(function(root){
'use strict';
/* a soft puff: a few round lumps, our own noise */
function puffPicture(THREE){const N=64,px=new Uint8Array(N*N*4);let seed=91;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  const lumps=[];for(let i=0;i<9;i++){const a=rnd()*6.283,r=rnd()*.3;lumps.push([.5+Math.cos(a)*r,.5+Math.sin(a)*r,.2+rnd()*.16]);}
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=(x+.5)/N,v=(y+.5)/N;let d=0;for(const [cx,cy,cr] of lumps){const q=Math.hypot(u-cx,v-cy)/cr;if(q<1)d=Math.max(d,(1-q*q));}
    const edge=Math.max(0,1-Math.hypot(u-.5,v-.5)*2),a=Math.pow(Math.min(1,d*1.1),1.6)*Math.min(1,edge*1.6),q=(y*N+x)*4;px[q]=px[q+1]=px[q+2]=255;px[q+3]=Math.round(a*255);}
  const t=new THREE.DataTexture(px,N,N,THREE.RGBAFormat);t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;}
const VS=`attribute vec3 iPos;attribute vec4 iCol;attribute vec2 iSR;varying vec2 vUv;varying vec4 vCol;varying float vD;
void main(){vUv=position.xy*.5+.5;vCol=iCol;vec4 mv=modelViewMatrix*vec4(iPos,1.);float c=cos(iSR.y),s=sin(iSR.y);mv.xy+=mat2(c,s,-s,c)*position.xy*iSR.x;vD=-mv.z;gl_Position=projectionMatrix*mv;}`;
const FS=glow=>`uniform sampler2D uMap;uniform vec3 fogColor;uniform float fogNear,fogFar,fogDensity;varying vec2 vUv;varying vec4 vCol;varying float vD;
void main(){float a=${glow?'smoothstep(1.,.0,length(vUv-.5)*2.)':'texture2D(uMap,vUv).a'}*vCol.a*smoothstep(1.5,7.,vD);if(a<.004)discard;
 float f=0.;
 #ifdef USE_FOG
 #ifdef FOG_EXP2
 f=1.-exp(-fogDensity*fogDensity*vD*vD);
 #else
 f=smoothstep(fogNear,fogFar,vD);
 #endif
 #endif
 ${glow?'gl_FragColor=vec4(vCol.rgb*a*(1.-f),1.);':'gl_FragColor=vec4(mix(vCol.rgb,fogColor,f),a);'}}`;

function pool(THREE,scene,max,glow,map){const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);
  const P=new Float32Array(max*3),C=new Float32Array(max*4),S=new Float32Array(max*2);
  const aP=new THREE.InstancedBufferAttribute(P,3),aC=new THREE.InstancedBufferAttribute(C,4),aS=new THREE.InstancedBufferAttribute(S,2);for(const a of [aP,aC,aS])a.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('iPos',aP);g.setAttribute('iCol',aC);g.setAttribute('iSR',aS);g.instanceCount=0;
  const m=new THREE.ShaderMaterial({uniforms:Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog),{uMap:{value:map}}),vertexShader:VS,fragmentShader:FS(glow),transparent:true,depthWrite:false,fog:true,
    blending:glow?THREE.AdditiveBlending:THREE.NormalBlending});
  const mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=glow?3:2;mesh.visible=false;scene.add(mesh);
  /* the particles: place, velocity, age, life, size from and to, colour, alpha, spin, rise, drag, fall */
  const L={n:0,max,mesh,x:new Float32Array(max*3),v:new Float32Array(max*3),col:new Float32Array(max*3),age:new Float32Array(max),life:new Float32Array(max),s0:new Float32Array(max),s1:new Float32Array(max),
    a0:new Float32Array(max),rot:new Float32Array(max),spin:new Float32Array(max),rise:new Float32Array(max),drag:new Float32Array(max),grav:new Float32Array(max)};
  const ONE=['age','life','s0','s1','a0','rot','spin','rise','drag','grav'],THREEK=['x','v','col'];
  L.add=(x,y,z,o)=>{let i=L.n;if(i>=max){/* full: the one nearest its end goes */let b=-1;for(let k=0;k<max;k++){const f=L.age[k]/L.life[k];if(f>b){b=f;i=k;}}}else L.n++;
    L.x[i*3]=x;L.x[i*3+1]=y;L.x[i*3+2]=z;const v=o.vel;L.v[i*3]=v?v[0]:0;L.v[i*3+1]=v?v[1]:0;L.v[i*3+2]=v?v[2]:0;L.age[i]=0;L.life[i]=o.life;L.s0[i]=o.size;L.s1[i]=o.to===undefined?o.size:o.to;
    L.col[i*3]=o.col[0];L.col[i*3+1]=o.col[1];L.col[i*3+2]=o.col[2];L.a0[i]=o.alpha===undefined?1:o.alpha;L.rot[i]=Math.random()*6.283;L.spin[i]=(Math.random()-.5)*(o.spin||.6);L.rise[i]=o.rise||0;L.drag[i]=o.drag===undefined?1.5:o.drag;L.grav[i]=o.grav||0;};
  L.step=(dt,wind)=>{for(let i=0;i<L.n;i++){L.age[i]+=dt;if(L.age[i]>=L.life[i]){const j=--L.n;if(i!==j){for(const k of ONE)L[k][i]=L[k][j];for(const k of THREEK)for(let c=0;c<3;c++)L[k][i*3+c]=L[k][j*3+c];}i--;continue;}
      const d=Math.exp(-L.drag[i]*dt);for(let c=0;c<3;c++){L.v[i*3+c]=L.v[i*3+c]*d+wind[c]*(1-d);L.x[i*3+c]+=L.v[i*3+c]*dt;}L.v[i*3+1]+=(L.rise[i]-L.grav[i])*dt;L.rot[i]+=L.spin[i]*dt;}};
  L.upload=()=>{for(let i=0;i<L.n;i++){const f=L.age[i]/L.life[i];P[i*3]=L.x[i*3];P[i*3+1]=L.x[i*3+1];P[i*3+2]=L.x[i*3+2];
      const fade=glow?(1-f)*(1-f):Math.min(1,f*8)*(1-f);C[i*4]=L.col[i*3];C[i*4+1]=L.col[i*3+1];C[i*4+2]=L.col[i*3+2];C[i*4+3]=L.a0[i]*fade;
      S[i*2]=L.s0[i]+(L.s1[i]-L.s0[i])*Math.sqrt(f);S[i*2+1]=L.rot[i];}
    g.instanceCount=L.n;for(const a of [aP,aC,aS]){a.needsUpdate=true;a.updateRange={offset:0,count:Math.max(1,L.n)*a.itemSize};}mesh.visible=L.n>0;};
  L.dispose=()=>{scene.remove(mesh);g.dispose();m.dispose();};return L;}

let SHADOW_TEX=null,DISC_TEX=null;
/* a plane's shadow from overhead: wings across, the body along, softened */
function shadowPicture(THREE){if(SHADOW_TEX)return SHADOW_TEX;const N=64,px=new Uint8Array(N*N*4);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=(x+.5)/N*2-1,v=(y+.5)/N*2-1,wing=Math.max(0,1-Math.abs(v+.25)/.3)*Math.max(0,1-Math.abs(u)**4),tail=Math.max(0,1-Math.abs(v-.8)/.12)*Math.max(0,1-Math.abs(u)/.35),body=Math.max(0,1-Math.abs(u)/.13)*Math.max(0,1-Math.abs(v)/.95);
    const r=Math.min(1,Math.max(wing,tail,body)*1.8),q=(y*N+x)*4;px[q]=px[q+1]=px[q+2]=0;px[q+3]=Math.round(r*255);}
  SHADOW_TEX=new THREE.DataTexture(px,N,N,THREE.RGBAFormat);SHADOW_TEX.magFilter=THREE.LinearFilter;SHADOW_TEX.minFilter=THREE.LinearMipmapLinearFilter;SHADOW_TEX.generateMipmaps=true;SHADOW_TEX.needsUpdate=true;return SHADOW_TEX;}

function create(THREE,scene,o={}){const max=o.max||2400,map=puffPicture(THREE),smoke=pool(THREE,scene,max,false,map),glow=pool(THREE,scene,Math.round(max*.6),true,map);if(o.order){smoke.mesh.renderOrder+=o.order;glow.mesh.renderOrder+=o.order;}
  const seen=new WeakMap(),fires=[],wind=[3,0,1.5],tv=new THREE.Vector3(),eng=new THREE.Vector3(),fw=new THREE.Vector3(),rt=new THREE.Vector3(),up=new THREE.Vector3();let lastFight=null;
  const R=(a,b)=>a+Math.random()*(b-a);
  function flash(p,size,rich){glow.add(p.x,p.y,p.z,{life:.07,size,to:size*.6,col:[1,.8,.42],spin:0});if(rich)glow.add(p.x,p.y,p.z,{life:.035,size:size*.4,col:[1,1,.9]});}
  function sparks(p,vel,n,rich){for(let i=0;i<n;i++){const s=R(12,38),a=R(0,6.283),b=R(-1,1),c=Math.sqrt(1-b*b);glow.add(p.x,p.y,p.z,{life:R(.18,.45),size:R(.2,.35),to:.08,col:[1,R(.55,.85),.3],vel:[vel[0]+Math.cos(a)*c*s,vel[1]+b*s,vel[2]+Math.sin(a)*c*s],drag:.8,grav:9.8});}
    if(!rich)return;for(let i=0;i<3;i++)smoke.add(p.x,p.y,p.z,{life:R(1,1.8),size:R(.12,.25),col:[.12,.1,.08],vel:[vel[0]+R(-9,9),vel[1]+R(-3,8),vel[2]+R(-9,9)],drag:.3,grav:9.8,spin:8});
    smoke.add(p.x,p.y,p.z,{life:1.2,size:.7,to:2.4,col:[.55,.53,.5],alpha:.45,vel:[vel[0]*.6,vel[1]*.6,vel[2]*.6],drag:2});}
  function explode(p,rich,vel,big){const n=rich?34:12,v=vel||[0,0,0],k=big?2:1;
    for(let i=0;i<n;i++){const s=R(4,rich?26:16)*k,a=R(0,6.283),b=R(-.2,1),c=Math.sqrt(1-b*b);glow.add(p.x,p.y+1,p.z,{life:R(.4,1),size:R(2,rich?5:3.5)*k,to:.6,col:[1,R(.45,.7),.18],vel:[v[0]*.3+Math.cos(a)*c*s,b*s,v[2]*.3+Math.sin(a)*c*s],drag:2.2,rise:2});}
    for(let i=0;i<(rich?14:5);i++){const a=R(0,6.283),s=R(2,9);smoke.add(p.x,p.y+1,p.z,{life:R(3,6),size:R(3,5)*k,to:R(10,16)*k,col:[.13,.12,.11],alpha:.75,vel:[Math.cos(a)*s,R(2,8),Math.sin(a)*s],drag:1.2,rise:1.5});}
    if(rich)for(let i=0;i<10;i++){const a=R(0,6.283),s=R(8,24);smoke.add(p.x,p.y+1,p.z,{life:R(1.5,3),size:R(.2,.45),col:[.1,.08,.06],vel:[Math.cos(a)*s,R(6,20),Math.sin(a)*s],drag:.3,grav:9.8,spin:9});}
    fires.push({x:p.x,y:p.y,z:p.z,t:0,life:rich?24:8,acc:0,rich});}
  /* a trail laid along the way the plane came this frame, one puff every `gap` metres, so it is unbroken at any speed */
  function trail(S,key,from,to,gap,make){const d=from.distanceTo(to);S[key]=(S[key]||0)+d;let k=0;while(S[key]>=gap&&k<40){S[key]-=gap;tv.lerpVectors(from,to,d>0?Math.max(0,Math.min(1,1-S[key]/d)):1);make(tv);k++;}if(S[key]>gap)S[key]=0;}
  function update(dt,camera,O={}){const fight=O.fight,rich=O.rich!==false,paused=!!O.paused,h=O.heightAt;if(fight!==lastFight){clearParticles();lastFight=fight;}
    if(fight)fight.noSmoke=rich;   /* the fight's own puffs only where these do not stand in for them */
    if(fight&&!paused&&dt>0)for(const e of fight.planes){const p=e.p;if(!p||!p.pos||!p.quat)continue;let S=seen.get(e);
      if(!S){S={hp:e.hp,shots:e.shots||0,dead:e.dead,falling:e.falling,at:p.pos.clone(),eng:p.pos.clone()};seen.set(e,S);continue;}
      const hp0=e.hp0||24;fw.set(0,0,-1).applyQuaternion(p.quat);rt.set(1,0,0).applyQuaternion(p.quat);up.set(0,1,0).applyQuaternion(p.quat);
      const vel=[(p.pos.x-S.at.x)/dt,(p.pos.y-S.at.y)/dt,(p.pos.z-S.at.z)/dt];
      /* the guns: fight.js fires from 1.5 m ahead, 0.35 m each side */
      if((e.shots||0)>S.shots&&!e.dead){for(const s of [-.35,.35]){tv.copy(p.pos).addScaledVector(fw,1.9).addScaledVector(rt,s).addScaledVector(up,-.05);flash(tv,rich?.9:.55,rich);}
        if(rich&&Math.random()<.5){tv.copy(p.pos).addScaledVector(fw,1.6);smoke.add(tv.x,tv.y,tv.z,{life:.6,size:.25,to:1,col:[.8,.78,.74],alpha:.25,vel:[vel[0]*.8,vel[1]*.8,vel[2]*.8],drag:3});}}
      if(e.hp<S.hp){const n=Math.min(4,S.hp-e.hp),rr=e.still?6:2;for(let i=0;i<n;i++){tv.copy(p.pos);tv.x+=R(-rr,rr);tv.y+=R(-.6,.6)*rr/2;tv.z+=R(-rr,rr);sparks(tv,vel,rich?8:3,rich);}}
      const frac=Math.max(0,e.hp)/hp0;eng.copy(p.pos).addScaledVector(fw,e.still?0:1.2);const was=S.eng;
      /* a plane hit part by part (fight.js e.fx): on fire though still flying, its engine's own smoke, a leak's thin mist */
      const X=e.fx||null,burning=!!(X&&X.fire)&&!e.dead;
      if(rich&&(e.falling||burning)){/* on fire, going down or not yet */const k=e.still?2.5:1;
        trail(S,'f',was,eng,1.1,q=>glow.add(q.x+R(-.3,.3)*k,q.y+R(-.3,.3)*k,q.z+R(-.3,.3)*k,{life:R(.25,.45),size:R(1.4,2.2)*k,to:.5,col:[1,R(.42,.62),.15],vel:[vel[0]*.15,vel[1]*.15+2,vel[2]*.15],drag:3}));
        trail(S,'s',was,eng,1.6,q=>smoke.add(q.x,q.y,q.z,{life:R(4,6),size:R(1.2,1.8)*k,to:R(8,12)*k,col:[.1,.095,.09],alpha:.7,vel:[vel[0]*.1,vel[1]*.1,vel[2]*.1],drag:1.6,rise:.6}));
        if(e.still&&Math.random()<dt*30)glow.add(p.pos.x+R(-4,4),p.pos.y+R(-3,3),p.pos.z+R(-4,4),{life:R(.3,.6),size:R(3,5),to:1,col:[1,R(.4,.6),.12],vel:[0,4,0]});}
      else if(rich&&!e.dead&&!e.still&&X&&X.leak&&!(X.smoke>.3)&&frac>=.3)trail(S,'s',was,eng,2.2,q=>smoke.add(q.x,q.y,q.z,{life:1.6,size:.5,to:2.6,col:[.86,.87,.88],alpha:.2,vel:[vel[0]*.1,vel[1]*.1,vel[2]*.1],drag:1.8}));
      else if(rich&&!e.dead&&!e.still&&(X?X.smoke>.3||frac<.3:frac<.6)){const bad=X?X.smoke>.6||frac<.3:frac<.3;
        trail(S,'s',was,eng,bad?1.8:2.6,q=>smoke.add(q.x,q.y,q.z,{life:bad?3.5:2.4,size:bad?1:.7,to:bad?6:3.5,col:bad?[.2,.19,.18]:[.5,.49,.47],alpha:bad?.55:.32,vel:[vel[0]*.1,vel[1]*.1,vel[2]*.1],drag:1.8,rise:.3}));
        if(bad&&Math.random()<dt*6)glow.add(eng.x,eng.y,eng.z,{life:.2,size:R(.6,1.1),to:.3,col:[1,.5,.15]});}
      if(e.dead&&!e.falling&&(!S.dead||S.falling)){const g=h?h(p.pos.x,p.pos.z):p.pos.y;tv.set(p.pos.x,Math.min(Math.max(p.pos.y,g),g+4),p.pos.z);explode(tv,rich,vel,e.still);}
      else if(e.dead&&!S.dead&&e.falling){tv.copy(p.pos);sparks(tv,vel,rich?16:6,rich);if(rich)for(let i=0;i<8;i++)glow.add(tv.x+R(-1,1),tv.y+R(-1,1),tv.z+R(-1,1),{life:R(.3,.7),size:R(2,3.5),to:.5,col:[1,R(.45,.65),.15],vel:[vel[0]*.5,vel[1]*.5,vel[2]*.5],drag:2});}   /* shot down: the fire takes hold */
      S.hp=e.hp;S.shots=e.shots||0;S.dead=e.dead;S.falling=e.falling;S.at.copy(p.pos);S.eng.copy(eng);}
    if(!paused){for(let i=fires.length-1;i>=0;i--){const F=fires[i];F.t+=dt;F.acc+=dt*(F.rich?7:2.5)*(1-F.t/F.life);
        while(F.acc>=1){F.acc--;smoke.add(F.x+R(-2,2),F.y+R(0,2),F.z+R(-2,2),{life:R(6,9),size:R(2,3),to:R(12,18),col:[.14,.13,.12],alpha:F.rich?.55:.4,vel:[0,R(3,5),0],drag:.6,rise:.4});
          if(F.rich&&F.t<F.life*.6)glow.add(F.x+R(-1.5,1.5),F.y+R(0,1),F.z+R(-1.5,1.5),{life:R(.3,.6),size:R(1.5,3),to:.5,col:[1,R(.4,.6),.12],vel:[0,R(2,5),0],drag:1});}
        if(F.t>=F.life)fires.splice(i,1);}
      smoke.step(dt,wind);glow.step(dt,[0,0,0]);}
    smoke.upload();glow.upload();}
  /* shadows */
  const shadows=new Map();let shadowMat=null;const q0=new THREE.Quaternion(),eu=new THREE.Euler();
  function shadow(key,obj,radius,heightAt,sun){if(!shadowMat)shadowMat=new THREE.MeshBasicMaterial({map:shadowPicture(THREE),transparent:true,depthWrite:false,color:0x000000,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
    let S=shadows.get(key);if(!S){const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),shadowMat.clone());m.rotation.order='YXZ';m.renderOrder=1;scene.add(m);S={m,idle:0};shadows.set(key,S);}S.used=true;
    obj.getWorldPosition(tv);const g=heightAt(tv.x,tv.z),alt=tv.y-g,far=Math.max(70,radius*28);let vis=obj.visible;for(let q=obj.parent;q&&vis;q=q.parent)vis=q.visible;
    if(alt>far||alt<-3||!vis){S.m.visible=false;return;}
    const sx=sun&&sun[1]>.15?-sun[0]/sun[1]:0,sz=sun&&sun[1]>.15?-sun[2]/sun[1]:0,a=Math.max(0,alt),x=tv.x+sx*a,z=tv.z+sz*a,gy=heightAt(x,z);
    eu.setFromQuaternion(obj.getWorldQuaternion(q0),'YXZ');const f=Math.max(0,1-alt/far);
    S.m.visible=true;S.m.position.set(x,gy+.3,z);S.m.rotation.set(-Math.PI/2,eu.y,0);
    const span=radius*2*(1+alt/far*.6);S.m.scale.set(span,span*.8,1);S.m.material.opacity=.6*Math.pow(f,1.3);}
  function endShadows(){for(const [k,S] of shadows){if(!S.used){S.m.visible=false;if(++S.idle>120){scene.remove(S.m);S.m.geometry.dispose();S.m.material.dispose();shadows.delete(k);}}else S.idle=0;S.used=false;}}
  function clearParticles(){smoke.n=0;glow.n=0;fires.length=0;}
  function clear(){clearParticles();smoke.upload();glow.upload();for(const S of shadows.values()){scene.remove(S.m);S.m.geometry.dispose();S.m.material.dispose();}shadows.clear();}
  function dispose(){clear();smoke.dispose();glow.dispose();map.dispose();}
  return {update,flash:(p,s)=>flash(p,s||.8,true),puff:(p,o)=>smoke.add(p.x,p.y,p.z,o),glow:(p,o)=>glow.add(p.x,p.y,p.z,o),sparks:(p,v,n)=>sparks(p,v||[0,0,0],n||6,true),explode:(p,rich)=>explode(p,rich!==false),shadow,endShadows,clear,dispose,
    stats:()=>({smoke:smoke.n,glow:glow.n,fires:fires.length,shadows:shadows.size})};}

/* a propeller's blur: a pale disc the size of its frames, darker towards the tips, with faint arcs of blade */
function propDisc(THREE,frame){const box=new THREE.Box3();
  frame.traverse(m=>{if(m.isMesh&&m.geometry){m.geometry.computeBoundingBox();box.union(m.geometry.boundingBox);}});
  if(box.isEmpty())return null;const c=box.getCenter(new THREE.Vector3()),s=box.getSize(new THREE.Vector3()),r=Math.max(s.x,s.y)/2;if(!(r>0))return null;
  if(!DISC_TEX){const N=128,px=new Uint8Array(N*N*4);for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=(x+.5)/N*2-1,v=(y+.5)/N*2-1,d=Math.hypot(u,v),a=Math.atan2(v,u),q=(y*N+x)*4;
      const arc=.5+.5*Math.cos(a*2),k=d>1?0:Math.min(1,(1-d)*14)*(.12+.42*d*d+.16*arc*d)*(d<.12?.4:1);px[q]=px[q+1]=px[q+2]=34;px[q+3]=Math.round(Math.min(1,k)*255);}
    DISC_TEX=new THREE.DataTexture(px,N,N,THREE.RGBAFormat);DISC_TEX.magFilter=THREE.LinearFilter;DISC_TEX.minFilter=THREE.LinearMipmapLinearFilter;DISC_TEX.generateMipmaps=true;DISC_TEX.needsUpdate=true;}
  const m=new THREE.Mesh(new THREE.CircleGeometry(r,40),new THREE.MeshBasicMaterial({map:DISC_TEX,transparent:true,depthWrite:false,side:THREE.DoubleSide}));
  m.position.copy(c);m.renderOrder=2;m.userData.radius=r;return m;}

const api={create,propDisc};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyFx=api;
})(typeof window!=='undefined'?window:globalThis);
