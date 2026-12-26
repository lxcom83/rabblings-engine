/* Rabblings Engine, shared by the flight games: foo fighters. Our own code, from the published accounts of the night
   fighter crews over the Rhine in 1944-45, not from any game.

   What they are: small balls of light (drawn larger than the foot or so they were said to be, so they read at a
   distance), orange, red, white, sometimes yellow or green, twinkling like Christmas-tree lights, now and then one
   flashing red and green. Mostly one or two; sometimes a loose group of up to ten; rarely five or six in a "T".
   They follow the plane and pace it at its own speed, off a wingtip or at 8 o'clock some 300 m back; or rise from the
   ground to its height and tail it for a minute or two; then peel off, fly level a while, and go out. They dart and turn
   as no plane can, so no one gets on their tail; chased, they keep their distance or vanish. They are never hostile,
   never shoot, never show on a map, radar or target list, and rounds pass through them: they are not in the fight at all.
   They light nothing. They make no sound.

     RabFoo.setting(mission's "foo", player's choice 'off' | 'on' | 'often', test ('never' ... 'always', from ?foo=))
       -> 'never' | 'rare' | 'often' | 'always'     the player's Off wins; then a test; then the mission's "never"; Often
                                                    raises "rare" to "often"; left out, "rare"
     RabFoo.sky({weather, hour, night}) -> 'clear' | 'overcast' | 'evening' | 'night'
                                                    night: a game with a night sky passes night: true (or weather 'night')
     RabFoo.chance(setting, sky) -> how likely an encounter is in one sortie (0 to 1)
     RabFoo.plan({era, weather, hour, night, setting, seed}) -> {era, sky, setting, dim, encounters: [{at, dur, count, shape, mode, station}]}
                                                    only the "ww2" era ever has any; the same seed gives the same plan
     RabFoo.create(THREE, scene, {plan, seed, heightAt(x, z), sky() (optional: the sky now, for its brightness)}) -> F {
       step(dt, plane)        plane: {pos, quat, speed, vel}: begins what the plan says when its time comes, flies the lights
       begin({count, shape, mode, station, dur})   an encounter now (a test, a picture)
       orbs                   the lights now: [{pos, vel, colour, life}]   (not in the fight: no hp, no side, nothing to hit)
       active, time, report() -> [{count, secs}], line() -> 'Foo fighters sighted: 3, 2 min' or ''
       points                 the one THREE.Points they are drawn with (additive, one draw)
       dispose()              all freed and taken out of the scene }
   One Points object of at most MAX lights, a glow texture made here in code (no art file), additive and unlit. */
(function(root){
'use strict';
const MAX=16,SETTINGS=['never','rare','often','always'];
/* a small seeded random (mulberry32); a seed may be a number or a word */
function rng(seed){let a=typeof seed==='number'?seed>>>0:0;if(typeof seed!=='number'){const s=String(seed==null?'foo':seed);for(let i=0;i<s.length;i++)a=Math.imul(a^s.charCodeAt(i),2654435761)>>>0;}
  return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
function setting(mission,player,test){if(player==='off')return 'never';if(SETTINGS.includes(test))return test;
  const m=SETTINGS.includes(mission)?mission:'rare';if(m==='never')return 'never';if(player==='often'&&m==='rare')return 'often';return m;}
function sky(o){o=o||{};if(o.night||o.weather==='night')return 'night';if(o.weather==='overcast')return 'overcast';if(o.weather==='evening')return 'evening';
  const h=o.hour;if(typeof h==='number'&&(h>=17.5||h<6.5))return 'evening';return 'clear';}
/* most likely in the evening and under cloud, and at night; rare in clear daylight */
const CHANCE={rare:{clear:.06,overcast:.2,evening:.3,night:.45},often:{clear:.3,overcast:.6,evening:.75,night:.9}};
const SECOND={rare:.15,often:.35,always:.5};
function chance(s,k){if(s==='always')return 1;if(!CHANCE[s])return 0;return CHANCE[s][k]==null?CHANCE[s].clear:CHANCE[s][k];}
/* how many, and in what shape: mostly one or two, sometimes a loose group of up to ten, rarely a T of five or six */
function shapeOf(r){const x=r();if(x<.47)return {count:1,shape:'single'};if(x<.82)return {count:2,shape:'pair'};
  if(x<.9)return {count:3+(r()<.5?1:0),shape:'loose'};if(x<.96)return {count:5+Math.floor(r()*6),shape:'loose'};return {count:5+(r()<.5?1:0),shape:'T'};}
function encounter(r,at){const c=shapeOf(r);const mode=c.shape==='single'||c.shape==='pair'?(r()<.35?'rise':'pace'):'pace';
  return {at,dur:60+Math.round(r()*120),count:c.count,shape:c.shape,mode,station:c.shape==='T'?'eight':r()<.55?'wing':'eight'};}
function plan(o){o=o||{};const era=o.era||'ww2',s=SETTINGS.includes(o.setting)?o.setting:'rare',k=sky(o),r=rng(o.seed==null?'foo':o.seed);
  const P={era,sky:k,setting:s,dim:k==='clear'?.55:k==='night'?1.15:1,encounters:[]};
  if(era!=='ww2'||s==='never')return P;
  if(r()>=chance(s,k))return P;
  const first=encounter(r,s==='always'?20:Math.round(120+r()*360));P.encounters.push(first);
  if(r()<(SECOND[s]||0))P.encounters.push(encounter(r,first.at+first.dur+180+Math.round(r()*420)));
  return P;}

/* the colours: orange, red, white, yellow, now and then green */
const COLOURS=[[1,.5,.12],[1,.2,.08],[1,.9,.75],[1,.8,.25],[.35,1,.45]],WEIGHT=[.35,.2,.2,.15,.1];
const RED=[1,.15,.08],GREEN=[.2,1,.35];
function pickColour(r,first){let x=r()*(first?.9:1);for(let i=0;i<WEIGHT.length;i++){x-=WEIGHT[i];if(x<0)return i;}return 0;}   /* first: an encounter's own colour, never green; green comes as an odd one out */

/* the glow: a soft halo in red, a small hot core in green; made here, 64 by 64, the same in a browser or headless */
function glowTexture(THREE){const N=64,d=new Uint8Array(N*N*4);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const dx=(x+.5)/N*2-1,dy=(y+.5)/N*2-1,r=Math.min(1,Math.hypot(dx,dy)),i=(y*N+x)*4,edge=Math.max(0,1-r);
    d[i]=Math.round(255*Math.min(1,Math.exp(-r*r*3.2)*edge*.85+Math.exp(-r*r*28)*.55));d[i+1]=Math.round(255*Math.max(0,Math.min(1,(.17-r)/.1)));d[i+2]=0;d[i+3]=255;}
  const t=new THREE.DataTexture(d,N,N,THREE.RGBAFormat);t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;return t;}
const VS='attribute vec3 aColor;attribute float aSize;uniform float uScale;uniform float uMin;varying vec3 vColor;varying float vK;\n'+
  'void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*mv;float z=max(1.0,-mv.z),px=aSize*uScale/z*(1.0+z/400.0);   /* a glow spreads in the air: further off, larger than its size alone */\n'+
  '  float s=aSize<=0.0?0.0:clamp(px,uMin,180.0);vK=aSize<=0.0?0.0:clamp(px/max(uMin,1.0),0.5,1.0);gl_PointSize=s;vColor=aColor;}';
/* far off, held at a few pixels, the light is dimmed instead of growing: a small spark, not a disc */
const FS='uniform sampler2D map;varying vec3 vColor;varying float vK;\n'+
  'void main(){vec4 t=texture2D(map,gl_PointCoord);vec3 hot=mix(vColor,vec3(1.0,0.97,0.9),0.75);\n'+
  '  vec3 c=vColor*t.r*vK*2.2+hot*t.g*1.3;gl_FragColor=vec4(c,1.0);}';

function create(THREE,scene,o){o=o||{};const P=o.plan||{encounters:[],dim:1,sky:'clear'},r=rng(o.seed==null?'foo-fly':String(o.seed)+'-fly'),heightAt=o.heightAt||(()=>0);
  const geo=new THREE.BufferGeometry(),pos=new Float32Array(MAX*3),col=new Float32Array(MAX*3),size=new Float32Array(MAX);
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('aColor',new THREE.BufferAttribute(col,3));geo.setAttribute('aSize',new THREE.BufferAttribute(size,1));
  const tex=glowTexture(THREE),mat=new THREE.ShaderMaterial({uniforms:{map:{value:tex},uScale:{value:600},uMin:{value:5}},vertexShader:VS,fragmentShader:FS,
    transparent:true,depthWrite:false,depthTest:true,blending:THREE.AdditiveBlending,fog:false});
  const points=new THREE.Points(geo,mat);points.frustumCulled=false;points.renderOrder=20;points.visible=false;points.name='foo-fighters';
  /* the size in pixels of a metre at one metre off, from the camera that draws them */
  const vsize=new THREE.Vector2();
  points.onBeforeRender=(ren,sc,cam)=>{if(!cam||!cam.isPerspectiveCamera)return;ren.getDrawingBufferSize(vsize);mat.uniforms.uScale.value=vsize.y*.5/Math.tan(cam.fov*Math.PI/360);mat.uniforms.uMin.value=Math.max(5,vsize.y/90);};
  if(scene)scene.add(points);
  const F={orbs:[],active:null,time:0,points,seen:[],disposed:false,targetable:false};
  const queue=(P.encounters||[]).slice().sort((a,b)=>a.at-b.at);
  const V=()=>new THREE.Vector3(),fw=V(),rt=V(),up=new THREE.Vector3(0,1,0),tg=V(),des=V(),dv=V(),tmp=V(),pv=V();
  /* the plane's level frame: forward and right along its heading, so the lights keep their place as it banks */
  function frame(pl){fw.set(0,0,-1).applyQuaternion(pl.quat);fw.y=0;if(fw.lengthSq()<1e-6)fw.set(0,0,-1);fw.normalize();rt.set(-fw.z,0,fw.x);
    if(pl.vel&&pl.vel.lengthSq()>1)pv.copy(pl.vel);else pv.set(0,0,-1).applyQuaternion(pl.quat).multiplyScalar(pl.speed||0);}
  const place=(out,pl,st)=>out.copy(pl.pos).addScaledVector(rt,st.r).addScaledVector(up,st.u).addScaledVector(fw,-st.b);
  /* where the group sits: off a wingtip, or at 8 o'clock some 300 m back */
  function anchor(kind,side,group){if(kind==='wing'){const d=group?130+r()*60:35+r()*35;return {r:side*d,u:-3+r()*10,b:-10+r()*25};}
    const d=(group?320:260)+r()*80,a=(240+(r()-.5)*20)*Math.PI/180;return {r:Math.sin(a)*d,u:-15+r()*35,b:-Math.cos(a)*d};}
  function begin(spec,pl){spec=Object.assign({count:1,shape:'single',mode:'pace',station:'wing',dur:90},spec||{});if(F.active)end(true);
    const n=Math.max(1,Math.min(MAX,spec.count|0)),side=spec.side||(r()<.5?-1:1),group=n>2,A=anchor(spec.station,side,group),ci=pickColour(r,true),list=[];
    /* the T faces the plane: its bar across the line of sight, its stem hanging down */
    const len=Math.hypot(A.r,A.b)||1,ar=-A.b/len,ab=A.r/len;
    for(let i=0;i<n;i++){let st;
      if(spec.shape==='T'){const bar=Math.max(3,n-2),k=i<bar?(i-(bar-1)/2)*24:0,dn=i<bar?0:(i-bar+1)*24;st={r:A.r+ar*k,u:A.u+10-dn,b:A.b+ab*k};}
      else if(n===2){st={r:A.r+(i?side*18:0),u:A.u+(i?5:0),b:A.b+(i?14:0)};}
      else if(n>2){st={r:A.r+(r()-.5)*110,u:A.u+(r()-.5)*45,b:A.b+(r()-.5)*110};}
      else st={r:A.r,u:A.u,b:A.b};
      const flash=r()<.08,c=flash?0:r()<.75?ci:pickColour(r);
      list.push({i,st,st0:Object.assign({},st),pos:V(),vel:V(),colour:COLOURS[c].slice(),flash,ph:r()*6.28,w1:2+r()*3,w2:7+r()*6,life:0,fade:1/(1.5+r()*1.5),
        dart:3+r()*8,darting:0,aim:0,mode:spec.mode==='rise'?'rise':'pace',climb:28+r()*16,peel:null,gone:false});}
    const E={spec,t:0,dur:spec.dur,orbs:list,chased:0,count:n,peeled:false};
    if(pl){frame(pl);for(const b of list){if(b.mode==='rise'){/* ahead and off to the side, low over the ground */
          place(b.pos,pl,{r:side*(170+r()*80)+(b.st.r-A.r)*.5,u:0,b:-(650+r()*200)-(b.st.b-A.b)*.5});b.pos.y=heightAt(b.pos.x,b.pos.z)+4+r()*8;b.vel.set(0,b.climb*.3,0);}
        else{/* faded in a little further out than their place, coming in */tmp.set(b.st.r*1.4,b.st.u+20,b.st.b*1.4);place(b.pos,pl,{r:tmp.x,u:tmp.y,b:tmp.z});b.vel.copy(pv);}}}
    F.active=E;F.orbs=list;points.visible=true;return E;}
  function end(){const E=F.active;if(!E)return;F.seen.push({count:E.count,secs:Math.round(E.t*10)/10});F.active=null;F.orbs=[];points.visible=false;for(let i=0;i<MAX;i++)size[i]=0;geo.attributes.aSize.needsUpdate=true;}
  /* all of them go out at once: winked out, or a quick fade */
  function vanish(E,quick){for(const b of E.orbs){b.gone=true;b.fade=quick?1/.25:1/(.6+r()*.8);}}
  function step(dt,pl){if(F.disposed||!pl)return;F.time+=dt;
    if(!F.active&&queue.length&&F.time>=queue[0].at)begin(queue.shift(),pl);
    const E=F.active;if(!E){return;}E.t+=dt;frame(pl);
    if(!E.peeled&&E.t>=E.dur){E.peeled=true;const turn=(r()<.5?-1:1)*(35+r()*35)*Math.PI/180,c=Math.cos(turn),s=Math.sin(turn),sp=Math.max(40,pl.speed||0)*(.9+r()*.4);
      /* peel off together: away to one side, level, at about the plane's speed, for a while; then out */
      const hx=fw.x*c-fw.z*s,hz=fw.x*s+fw.z*c;for(const b of E.orbs){b.peel={x:hx*sp,z:hz*sp,t:6+r()*9,wink:r()<.35};b.mode='peel';}}
    let alive=0;const k=1-Math.exp(-dt*1.1);
    for(const b of E.orbs){
      /* coming and going */
      if(b.gone)b.life=Math.max(0,b.life-dt*b.fade);else b.life=Math.min(1,b.life+dt*b.fade);
      if(b.gone&&b.life<=0)continue;alive++;
      if(b.mode==='rise'){/* straight up from the ground to the plane's height, then fall in behind */
        des.set(b.vel.x*(1-k),b.climb,b.vel.z*(1-k));b.vel.lerp(des,Math.min(1,dt*2));b.pos.addScaledVector(b.vel,dt);
        if(b.pos.y>=pl.pos.y+b.st.u-25||E.t>45){b.mode='pace';b.st={r:b.st.r,u:b.st.u,b:b.st.b};}continue;}
      if(b.mode==='peel'){des.set(b.peel.x,0,b.peel.z);dv.subVectors(des,b.vel);const a=40*dt;if(dv.length()>a)dv.setLength(a);b.vel.add(dv);b.pos.addScaledVector(b.vel,dt);
        b.peel.t-=dt;if(b.peel.t<=0&&!b.gone){b.gone=true;b.fade=b.peel.wink?1/.08:1/(1.5+r()*2);}continue;}
      /* pacing: a spring to its place beside the plane on top of the plane's own velocity, with far more push than any plane has */
      const wob=b.st,w=E.t;place(tg,pl,{r:wob.r+Math.sin(w*.37+b.ph)*6,u:wob.u+Math.sin(w*.51+b.ph*1.7)*4,b:wob.b+Math.sin(w*.29+b.ph*.6)*6});
      des.subVectors(tg,b.pos).multiplyScalar(.9);if(des.length()>260)des.setLength(260);des.add(pv);dv.subVectors(des,b.vel);const A=(b.darting>0?160:55)*dt;if(dv.length()>A)dv.setLength(A);b.vel.add(dv);
      b.pos.addScaledVector(b.vel,dt);
      /* now and then a dart, sudden and fast, and back */
      b.darting=Math.max(0,b.darting-dt);b.dart-=dt;if(b.dart<=0){b.dart=(E.count>2?8:4)+r()*9;b.darting=1+r();b.push=V().set(r()-.5,(r()-.5)*.6,r()-.5).normalize().multiplyScalar(200+r()*200);b.pushT=.25+r()*.2;}
      if(b.pushT>0){b.pushT-=dt;b.vel.addScaledVector(b.push,dt);}   /* some 20 to 40 g for a moment: no plane turns like it */
      /* shy: the nose held on one for a moment, and the whole group stands off further, or is gone */
      tmp.subVectors(b.pos,pl.pos);const d=tmp.length();dv.set(0,0,-1).applyQuaternion(pl.quat);
      if(d<1300&&tmp.dot(dv)/d>Math.cos(9*Math.PI/180))b.aim+=dt;else b.aim=Math.max(0,b.aim-dt*.5);
      if(b.aim>.8&&!b.gone){b.aim=0;E.chased++;
        if(E.chased>=3||r()<.25)vanish(E,r()<.5);
        else for(const q of E.orbs){const m=Math.min(1.7,1100/Math.max(1,Math.hypot(q.st.r,q.st.b)));q.st={r:q.st.r*m,u:q.st.u+20,b:q.st.b*m+60};q.darting=1.5;
          q.push=V().subVectors(q.pos,pl.pos).setY(0).normalize().multiplyScalar(400);q.pushT=.35;}}}
    if(!alive)end();draw();}
  /* the buffer: each light's place, its colour twinkling, its size */
  function draw(){const E=F.active,k0=typeof o.sky==='function'?o.sky():P.sky,dim=k0==='clear'?.55:k0==='night'?1.15:k0?1:P.dim;let n=0;
    if(E)for(const b of E.orbs){if(n>=MAX)break;const t=F.time;
      let tw=.78+.12*Math.sin(t*b.w1+b.ph)+.1*Math.sin(t*b.w2+b.ph*2.3);if(Math.sin(t*1.3+b.ph*5)>.96)tw*=.45;   /* a Christmas-tree flicker */
      const c=b.flash?(Math.floor(t*2+b.ph)%2?RED:GREEN):b.colour,I=tw*b.life*dim;
      pos[n*3]=b.pos.x;pos[n*3+1]=b.pos.y;pos[n*3+2]=b.pos.z;col[n*3]=c[0]*I;col[n*3+1]=c[1]*I;col[n*3+2]=c[2]*I;size[n]=b.life>0?(dim<1?6:7.5)*(.9+.15*tw):0;n++;}
    for(let i=n;i<MAX;i++)size[i]=0;geo.setDrawRange(0,MAX);geo.attributes.position.needsUpdate=true;geo.attributes.aColor.needsUpdate=true;geo.attributes.aSize.needsUpdate=true;}
  F.step=step;F.begin=(spec,pl)=>{const E=begin(spec,pl);draw();return E;};F.end=end;F.vanish=()=>{if(F.active)vanish(F.active,true);};
  F.report=()=>F.seen.concat(F.active?[{count:F.active.count,secs:Math.round(F.active.t*10)/10}]:[]);
  F.line=()=>{const s=F.report().filter(x=>x.secs>0);if(!s.length)return '';return 'Foo fighters sighted: '+s.map(x=>x.count+', '+Math.max(1,Math.round(x.secs/60))+' min').join('; ');};
  F.dispose=()=>{if(F.disposed)return;F.disposed=true;F.active=null;F.orbs=[];if(points.parent)points.parent.remove(points);geo.dispose();mat.dispose();tex.dispose();};
  F.plan=P;return F;}

const api={setting,sky,chance,plan,create,rng,glowTexture,SETTINGS,MAX,COLOURS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFoo=api;
})(typeof window!=='undefined'?window:globalThis);
