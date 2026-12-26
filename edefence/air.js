/* Rabblings Theatres of War: Earth Defence, the interception in the air: the ground under it, the sky for the hour, the
   UFO's own flying by its ruleset, the missiles and the UFOs' energy weapons. Our own code. Nothing here draws unless it
   is given a scene, so all of it runs in node for the tests.

     RabEDAir.levelFor(lat, lon, {low, seed}) -> {level, sea}   our generated land for that spot (levels/landgen.js), or the sea,
                                    the coast where our outlines (edefence/earth.js) put one; the map's middle is world (0, 0)
     RabEDAir.skyFor(date, lat, lon, roll) -> {sky: 'clear' | 'overcast' | 'evening', night 0..1, sunUp degrees, hour}
     RabEDAir.ufo(THREE, def, rules, {pos, heading, mode}) -> a UFO that flight/fight.js can carry as a plane (pos, quat, speed,
                                    step...), flying by its behaviour: cruise, evade, attack, flee; down (crash or land)
       u.link(entity, target)       its own fight entry and the plane it reacts to
       u.fall(dt, heightAt) -> 'impact' | 'landed' | null   once down, its fall or its forced landing
       u.shots                      what it has fired, for arms.bolt: [{from, dir, weapon}]; the caller empties it
       u.mode, u.escaped, u.hpFrac()
     RabEDAir.arms(THREE, scene, {fight, heightAt, onHit, onBlast}) -> A: {bolt(from, dir, weapon, shooter), launch(weapon, shooter,
                                    target, armour), step(dt, list of possible targets with armour), clear(), missiles, bolts}
     RabEDAir.seeker(shooter, target, weapon) -> {ok, why, dist, off}   can a missile see the target now (range, cone)
   Metres and seconds in the air; the UFOs' speeds in the ruleset are km/h. */
(function(root){
'use strict';
const KMH=1/3.6;
const E=()=>root.RabEarth||require('./earth.js'),G=()=>root.RabLandGen||require('../levels/landgen.js'),RL=()=>root.RabEDRules||require('./rules.js');
/* ---------- the ground ---------- */
function levelFor(lat,lon,o){o=o||{};const Ea=E(),seed=o.seed||Ea.seed(lat,lon),size=o.low?150:200,cell=180,half=size*cell/2;
  const arid=Math.abs(lat)>14&&Math.abs(lat)<34,cold=Math.abs(lat)>58;
  const r=G().rng(seed);const height=200+Math.round(r()*700);
  const land=G().generate({seed,size:[size,size],cell,water:0,height,hills:7000+r()*6000,roughness:.45+r()*.2,forest:arid?.08:cold?.5:.35,fields:arid?.25:cold?.1:.45,snow:cold?Math.max(60,height*.45):null,origin:[-half,-half]});
  /* land or sea from our outlines, sampled on a coarse grid and smoothed, its edge broken by a wobble so a coast is no ruler line */
  const kmLat=111.2,kmLon=111.2*Math.max(.15,Math.cos(lat*Math.PI/180)),S=8,n=Math.ceil(size/S)+1,mask=new Float32Array(n*n);let any=0,all=1;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=-half+i*S*cell,y=-half+j*S*cell,on=Ea.landAt(lat+y/1000/kmLat,lon+x/1000/kmLon)?1:0;mask[j*n+i]=on;any|=on;all&=on;}
  const W1=size+1,water=land.water,TY=land.typeNames,T=k=>TY.indexOf(k);
  if(!all){for(let j=0;j<=size;j++)for(let i=0;i<=size;i++){const fi=i/S,fj=j/S,i0=Math.min(n-2,Math.floor(fi)),j0=Math.min(n-2,Math.floor(fj)),a=fi-i0,b=fj-j0;
      let m=mask[j0*n+i0]*(1-a)*(1-b)+mask[j0*n+i0+1]*a*(1-b)+mask[(j0+1)*n+i0]*(1-a)*b+mask[(j0+1)*n+i0+1]*a*b;
      m+=.18*Math.sin(i*.21+seed%7)*Math.cos(j*.17+seed%5)+.08*Math.sin((i+j)*.53);
      const q=j*W1+i,h=land.heights[q];
      if(!any)land.heights[q]=water-35;
      else if(m<.5)land.heights[q]=water-4-60*Math.min(1,(.5-m)*3);
      else{const k=Math.min(1,(m-.5)*4);land.heights[q]=water+1.5+(h-water-1.5)*k*k*(3-2*k);}}
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){const q=j*W1+i,hs=[land.heights[q],land.heights[q+1],land.heights[q+W1],land.heights[q+W1+1]],lo=Math.min(...hs),hi=Math.max(...hs);
      if(lo<water)land.types[j*size+i]=T('water');else if(lo<water+4)land.types[j*size+i]=T('sand');}}
  /* the land eases down towards the map's edges, so the plain country beyond meets it without a cliff */
  for(let j=0;j<=size;j++)for(let i=0;i<=size;i++){const q=j*W1+i,h=land.heights[q];if(h<=water+6)continue;const d=Math.min(i,j,size-i,size-j)*cell,t=Math.min(1,d/4000),k=t*t*(3-2*t);land.heights[q]=water+6+(h-water-6)*k;}
  if(arid)for(let k=0;k<land.types.length;k++)if(land.types[k]===T('grass')&&((k*2654435761)>>>0)%3===0)land.types[k]=T('sand');
  const level={format:'rabblings-level/1',id:'ed-'+seed,name:'Interception at '+lat.toFixed(1)+', '+lon.toFixed(1),author:'Rabblings',land,lines:[],places:[],objects:[],points:[],areas:[],
    scatter:any?[{kind:'woods',on:'forest',seed:seed+1,edge:.012,inside:.003,trees:cold?{'tree-pine':5,'tree-oak':1}:{'tree-oak':4,'tree-beech':3,'tree-pine':2}},
      {kind:'hedges',on:'fields',seed:seed+3,gap:.15,trees:.05},{kind:'tree',on:'grass',per_cell:.15,seed:seed+2}]:[]};
  /* a village or two on low, dry ground: something for a wreck to land among */
  if(any&&!o.low){const R2=G().rng(seed+9);for(let k=0;k<2;k++){for(let t=0;t<12;t++){const x=(R2()-.5)*half*1.4,y=(R2()-.5)*half*1.4,i=Math.floor((x+half)/cell),j=Math.floor((y+half)/cell);
      if(land.types[j*size+i]!==T('water')&&land.heights[j*W1+i]>water+3&&land.heights[j*W1+i]<water+height*.5){try{level.objects.push(...G().village(land,{x,y,r:420,seed:seed+k*17,roads:[[[x-900,y],[x+900,y+200]]],n:22}));}catch(e){}break;}}}}
  let wet=0,ew=0,en=0;for(const t of land.types)if(t===T('water'))wet++;
  for(let k=0;k<size;k++)for(const q of [k,(size-1)*size+k,k*size,k*size+size-1]){en++;if(land.types[q]===T('water'))ew++;}
  return {level,sea:wet/land.types.length,edgeSea:ew/en,seed};}
/* ---------- the sky for the hour ---------- */
function skyFor(date,lat,lon,roll){const Ea=E(),up=Ea.sunUp(date,lat,lon),hour=Ea.solarHour(date,lon);
  const sky=up<12?'evening':(roll==null?.3:roll)<.25?'overcast':'clear';const night=up>-2?0:Math.min(1,(-2-up)/10);return {sky,night,sunUp:up,hour};}
/* turn a direction toward another by an angle, about the axis between them (up, if they are opposite) */
let AX=null;function turnTo(cur,want,a){if(!AX)AX=new cur.constructor();AX.crossVectors(cur,want);if(AX.lengthSq()<1e-8)AX.set(0,1,0);cur.applyAxisAngle(AX.normalize(),a).normalize();return cur;}
/* ---------- a UFO in the air ---------- */
function ufo(THREE,def,rules,o){o=o||{};const V=()=>new THREE.Vector3();
  const u={def,pos:(o.pos||V()).clone(),quat:new THREE.Quaternion(),vel:V(),speed:def.combatSpeed*KMH*.6,throttle:1,vmax:def.escapeSpeed*KMH,vstall:20,vs:20,crashed:false,onGround:false,
    mode:o.mode||'cruise',beh:o.behaviour||def.behaviour.kind,escaped:false,shots:[],t:0,fought:0,yaw:(o.heading||0)*Math.PI/180,bank:0,spin:0,jink:V(),jt:0,think:0,hpAt:null,angry:0,isUfo:true};
  u.vel.set(Math.sin(u.yaw),0,-Math.cos(u.yaw)).multiplyScalar(u.speed);
  const weapons=def.weapons.map(id=>rules.ufoWeapons.find(w=>w.id===id)).filter(Boolean).map(w=>({w,cool:1+Math.random()*2,left:0}));
  const turret=def.size==='large'||def.size==='huge',cone=turret?Math.PI:def.size==='medium'?1.0:.7;   /* big ships have turrets; a saucer's emitters aim within a cone ahead */
  let ent=null,tgt=null;u.link=(e,t)=>{ent=e;tgt=t;u.hp0=e.hp0;u.hpAt=e.hp;};
  u.hpFrac=()=>ent?Math.max(0,ent.hp)/ent.hp0:1;
  const want=V(),tmp=V(),away=V();
  function decide(dt){const T=tgt&&!tgt.dead?tgt.p:null,B=def.behaviour,hf=u.hpFrac();
    if(u.mode==='flee'||u.mode==='down')return;
    if(hf<=B.fleeAt||(B.fleeAfter>0&&u.fought>B.fleeAfter)){u.mode='flee';return;}
    if(!T){u.mode='cruise';return;}
    const d=T.pos.distanceTo(u.pos);if(d<6000)u.fought+=dt;
    if(u.hpAt!=null&&ent&&ent.hp<u.hpAt-1e-6)u.angry=8+Math.random()*7;u.hpAt=ent?ent.hp:null;u.angry=Math.max(0,u.angry-dt);
    const armed=weapons.length>0;
    if(u.beh==='attack'&&armed)u.mode=d<500&&!turret?'evade':'attack';
    else if(u.beh==='harvester')u.mode=u.angry>0&&armed?'attack':d<2500?'evade':'cruise';
    else if(u.beh==='supply')u.mode=d<1500&&!armed?'evade':'cruise';
    else u.mode=d<3000?'evade':'cruise';}
  function steer(dt,heightAt){const T=tgt&&!tgt.dead?tgt.p:null,ag=def.agility;let sp=def.combatSpeed*KMH;
    const alt=u.pos.y-(heightAt?heightAt(u.pos.x,u.pos.z):0);
    if(u.mode==='cruise'){want.set(Math.sin(u.yaw),0,-Math.cos(u.yaw));if(u.beh!=='supply'){u.yaw+=Math.sin(u.t*.21)*.12*dt*ag;}sp*=.6;
      const mid=(def.altitude[0]+def.altitude[1])/2;want.y=Math.max(-.2,Math.min(.2,(mid-alt)/2000));}
    else if(u.mode==='evade'){u.jt-=dt;if(u.jt<=0){u.jt=1.2+Math.random()*2*(1.2-def.behaviour.evade);u.jink.set(Math.random()-.5,(Math.random()-.5)*.7,Math.random()-.5).normalize();}
      away.copy(u.pos).sub(T?T.pos:u.pos);away.y=0;if(away.lengthSq()<1)away.set(1,0,0);away.normalize();want.copy(away).multiplyScalar(.6).addScaledVector(u.jink,.4+def.behaviour.evade*.8);}
    else if(u.mode==='attack'&&T){const d=T.pos.distanceTo(u.pos);tmp.copy(T.pos).addScaledVector(T.vel||V(),Math.min(2,d/1500)).sub(u.pos);
      if(d<450&&!turret){away.copy(u.pos).sub(T.pos).normalize();want.copy(away).add(new THREE.Vector3(-away.z,.2,away.x));}
      else if(turret){want.copy(tmp).normalize();want.y*=.3;sp*=d<2500?.5:1;}
      else{want.copy(tmp).normalize();if(u.vel.clone().normalize().dot(want)<0)sp*=.55;}}   /* slows to come round tighter */
    else if(u.mode==='flee'){away.copy(u.pos).sub(T?T.pos:new THREE.Vector3(u.pos.x-1,u.pos.y,u.pos.z));away.y=0;if(away.lengthSq()<1)away.set(0,0,-1);away.normalize();want.copy(away);want.y=.35;sp=def.escapeSpeed*KMH;}
    if(alt<150)want.y=Math.max(want.y,.5);if(alt>def.altitude[1]*1.6&&u.mode!=='flee')want.y=Math.min(want.y,-.2);
    want.normalize();
    /* turn the path toward what it wants, as quickly as its agility lets it; speed up or slow down likewise */
    const cur=tmp.copy(u.vel).normalize(),ang=Math.acos(Math.max(-1,Math.min(1,cur.dot(want)))),maxT=.85*ag*dt;
    if(ang>1e-4)turnTo(cur,want,Math.min(ang,maxT));
    u.speed+=Math.max(-80*ag*dt,Math.min(80*ag*dt,sp-u.speed));u.vel.copy(cur).multiplyScalar(u.speed);
    const ny=Math.atan2(cur.x,-cur.z);let dy=ny-u.yaw;while(dy>Math.PI)dy-=2*Math.PI;while(dy<-Math.PI)dy+=2*Math.PI;u.yaw=ny;u.bank+=(Math.max(-.5,Math.min(.5,-dy/dt*.35||0))-u.bank)*Math.min(1,dt*3);}
  function pose(){const long=def.size==='large';const e=new THREE.Euler(long?Math.asin(Math.max(-1,Math.min(1,u.vel.y/Math.max(1,u.speed)))):0,-u.yaw,long?u.bank*.6:u.bank,'YXZ');u.quat.setFromEuler(e);}
  function fire(dt){const T=tgt&&!tgt.dead?tgt.p:null;if(!T||u.mode==='flee'||u.mode==='down')return;if(u.beh==='scout')return;
    if(u.beh==='harvester'&&!(u.angry>0)&&u.mode!=='attack')return;
    const to=tmp.copy(T.pos).sub(u.pos),d=to.length(),fw=u.vel.clone().normalize();
    for(const W of weapons){W.cool-=dt;if(d>W.w.range)continue;if(Math.acos(Math.max(-1,Math.min(1,fw.dot(to)/d)))>cone)continue;
      if(W.cool<=0){W.left=W.w.burst;W.cool=60/W.w.rate;}
      if(W.left>0&&(W.bt=(W.bt||0)-dt)<=0){W.left--;W.bt=.12;const lead=T.pos.clone().addScaledVector(T.vel||V(),d/W.w.speed).sub(u.pos).normalize(),err=(1-W.w.accuracy)*.05;
        lead.x+=(Math.random()-.5)*err*2;lead.y+=(Math.random()-.5)*err*2;lead.z+=(Math.random()-.5)*err*2;u.shots.push({from:u.pos.clone(),dir:lead.normalize(),weapon:W.w});}}}
  u.step=(dt,inp,heightAt)=>{if(u.crashed||u.mode==='down')return;u.t+=dt;u.think-=dt;if(u.think<=0){u.think=.4;decide(.4);}steer(dt,heightAt);u.pos.addScaledVector(u.vel,dt);pose();fire(dt);
    u.spin+=dt*(u.mode==='flee'?3:1.2);
    if(u.mode==='flee'&&tgt&&u.pos.distanceTo(tgt.p.pos)>(o.escapeAt||12000))u.escaped=true;};
  /* down: a crash is a steep, rolling glide to the ground; a forced landing a slow settle onto it */
  let fv=null,land=false,sink=0;
  u.down=()=>{u.mode='down';land=def.downed==='land';fv=u.vel.clone();if(land){fv.multiplyScalar(.35);}else fv.y=Math.min(fv.y,-10);u.shots.length=0;};
  u.fall=(dt,heightAt)=>{if(!fv||u.crashed)return null;if(u._p){u.pos.copy(u._p);}else u._p=u.pos.clone();const r=fallStep(dt,heightAt);u._p.copy(u.pos);return r;};
  function fallStep(dt,heightAt){const g=heightAt(u.pos.x,u.pos.z);
    if(land){fv.multiplyScalar(1-Math.min(1,dt*.4));fv.y=-Math.max(4,Math.min(40,(u.pos.y-g)*.15));u.pos.addScaledVector(fv,dt);u.spin+=dt*.4;
      u.bank*=1-Math.min(1,dt);pose();const lowY=g+(o.rest||def.radius*.35);if(u.pos.y<=lowY){u.pos.y=lowY;u.crashed=true;u.onGround=true;return 'landed';}return null;}
    fv.y-=9.81*.7*dt;fv.x*=1-dt*.08;fv.z*=1-dt*.08;u.pos.addScaledVector(fv,dt);sink+=dt;u.bank+=dt*.5;u.spin+=dt*4;
    const e=new THREE.Euler(Math.min(.6,sink*.15),-u.yaw,Math.sin(sink*1.3)*.4+u.bank*.2,'YXZ');u.quat.setFromEuler(e);
    if(u.pos.y<=g+1){u.pos.y=g;u.crashed=true;return 'impact';}return null;}
  pose();return u;}
/* ---------- missiles and energy bolts ---------- */
function seeker(sh,tg,w){const to=tg.pos.clone().sub(sh.pos),d=to.length(),fw=new (to.constructor)(0,0,-1).applyQuaternion(sh.quat),off=Math.acos(Math.max(-1,Math.min(1,fw.dot(to)/(d||1))))*180/Math.PI;
  if(d>w.range)return {ok:false,why:'range',dist:d,off};if(d<w.minRange)return {ok:false,why:'close',dist:d,off};if(off>w.seeker)return {ok:false,why:'cone',dist:d,off};return {ok:true,dist:d,off};}
function arms(THREE,scene,o){o=o||{};const missiles=[],bolts=[],R=RL();const MAXB=300;let draw=null;
  if(scene){const g=new THREE.BufferGeometry(),p=new Float32Array(MAXB*6),c=new Float32Array(MAXB*6);g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('color',new THREE.BufferAttribute(c,3));
    const L=new THREE.LineSegments(g,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));L.frustumCulled=false;
    const hg=new THREE.BufferGeometry(),hp=new Float32Array(MAXB*3),hc=new Float32Array(MAXB*3);hg.setAttribute('position',new THREE.BufferAttribute(hp,3));hg.setAttribute('color',new THREE.BufferAttribute(hc,3));
    /* a soft glow round each bolt, its size in metres, so a near one is a bright ball and a far one still a point */
    const gt=(()=>{const N=64,c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d'),r=g.createRadialGradient(N/2,N/2,1,N/2,N/2,N/2);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.25,'rgba(255,255,255,.8)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,N,N);return new THREE.CanvasTexture(c);})();
    const H=new THREE.Points(hg,new THREE.PointsMaterial({size:9,map:gt,sizeAttenuation:false,vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));H.frustumCulled=false;
    const tg=new THREE.BufferGeometry(),tp=new Float32Array(16*40*6),tc=new Float32Array(16*40*6);tg.setAttribute('position',new THREE.BufferAttribute(tp,3));tg.setAttribute('color',new THREE.BufferAttribute(tc,3));
    const TR=new THREE.LineSegments(tg,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.8,depthWrite:false}));TR.frustumCulled=false;
    const mg=new THREE.CylinderGeometry(.12,.12,3,6);mg.rotateX(Math.PI/2);const mm=new THREE.MeshLambertMaterial({color:0xe8e8e4,emissive:0x222222});
    const GL=new THREE.Points(hg,new THREE.PointsMaterial({size:24,map:gt,sizeAttenuation:true,vertexColors:true,transparent:true,depthWrite:false}));GL.frustumCulled=false;
    scene.add(L,H,TR,GL);draw={L,H,TR,GL,gt,mg,mm,meshes:[]};}
  const col=h=>{const n=parseInt(h.slice(1),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];};
  function bolt(from,dir,w,shooter){if(bolts.length>=MAXB)bolts.shift();bolts.push({pos:from.clone().addScaledVector(dir,(shooter&&shooter.p&&shooter.p.def?shooter.p.def.radius:4)+2),vel:dir.clone().multiplyScalar(w.speed),life:w.range/w.speed,dmg:w.damage,from:shooter,c:col(w.look.colour),size:w.look.size});}
  function launch(w,shooter,target){const p=shooter.p,fw=new THREE.Vector3(0,0,-1).applyQuaternion(p.quat),dn=new THREE.Vector3(0,-1,0).applyQuaternion(p.quat);
    const m={w,from:shooter,target:w.guided?target:null,pos:p.pos.clone().addScaledVector(dn,1.2),vel:fw.clone().multiplyScalar((p.speed||0)+60),speed:(p.speed||0)+60,life:w.range/w.speed*1.4,t:0,spoofed:false,trail:[],c:col(w.look.colour),dead:false};
    if(draw){m.mesh=new THREE.Mesh(draw.mg,draw.mm);scene.add(m.mesh);}missiles.push(m);return m;}
  const tmp=new THREE.Vector3(),seg=new THREE.Vector3();
  function hitTest(a,b,pos,r){seg.copy(b).sub(a);const len=seg.length()||1;seg.divideScalar(len);tmp.copy(pos).sub(a);const t=Math.max(0,Math.min(len,tmp.dot(seg)));return a.clone().addScaledVector(seg,t).distanceTo(pos)<r;}
  function step(dt,targets){const F=o.fight;
    for(let i=missiles.length-1;i>=0;i--){const m=missiles[i];m.t+=dt;m.life-=dt;const a=m.pos.clone();
      m.speed=Math.min(m.w.speed,m.speed+m.w.speed*1.6*dt);
      const T=m.target&&!m.target.dead?m.target:null;
      if(T&&!m.spoofed&&m.t>.25){const tp=T.p,d=tp.pos.distanceTo(m.pos),lead=tp.pos.clone().addScaledVector(tp.vel||tmp.set(0,0,0),Math.min(4,d/Math.max(100,m.speed)));
        const want=lead.sub(m.pos).normalize(),cur=m.vel.clone().normalize(),ang=Math.acos(Math.max(-1,Math.min(1,cur.dot(want)))),mx=m.w.turn*Math.PI/180*dt;
        if(ang>1e-5)turnTo(cur,want,Math.min(ang,mx));m.vel.copy(cur).multiplyScalar(m.speed);
        /* a UFO jinking away may shake it off, once, as it closes */
        if(d<900&&!m.tried&&tp.isUfo&&(tp.mode==='evade'||tp.mode==='flee')){m.tried=true;if(Math.random()<tp.def.behaviour.evade*.35*Math.min(1.2,tp.def.agility))m.spoofed=true;}
        if(ang>Math.PI/2.2&&d>200)m.spoofed=true;}   /* it has gone past and cannot turn back */
      else m.vel.normalize().multiplyScalar(m.speed);
      m.pos.addScaledVector(m.vel,dt);
      let gone=m.life<=0;const gh=o.heightAt?o.heightAt(m.pos.x,m.pos.z):-1e9;if(m.pos.y<gh){gone=true;if(o.onBlast)o.onBlast(m.pos.clone(),false);}
      if(!gone)for(const t of targets){if(t.e===m.from||t.e.dead)continue;const r=Math.max(9,(t.e.radius||4)*1.2);if(hitTest(a,m.pos,t.e.p.pos,r)){gone=true;const dmg=R.afterArmour(m.w.damage,t.armour);if(F)F.hit(t.e,m.from,dmg);if(o.onHit)o.onHit(t.e,m.pos.clone(),dmg,'missile');break;}}
      m.trail.push(m.pos.clone());if(m.trail.length>40)m.trail.shift();
      if(gone){m.dead=true;if(m.mesh){scene.remove(m.mesh);m.mesh=null;}missiles.splice(i,1);}
      else if(m.mesh){m.mesh.position.copy(m.pos);m.mesh.lookAt(tmp.copy(m.pos).add(m.vel));}}
    for(let i=bolts.length-1;i>=0;i--){const b=bolts[i];b.life-=dt;const a=b.pos.clone();b.pos.addScaledVector(b.vel,dt);let gone=b.life<=0;
      if(o.heightAt&&b.pos.y<o.heightAt(b.pos.x,b.pos.z)){gone=true;if(o.onBlast)o.onBlast(b.pos.clone(),true);}
      if(!gone)for(const t of targets){if(t.e===b.from||t.e.dead||(b.from&&t.e.side===b.from.side))continue;if(hitTest(a,b.pos,t.e.p.pos,Math.max(7,t.e.radius||4))){gone=true;const dmg=R.afterArmour(b.dmg,t.armour);if(F)F.hit(t.e,b.from,dmg);if(o.onHit)o.onHit(t.e,b.pos.clone(),dmg,'bolt');break;}}
      if(gone)bolts.splice(i,1);}
    if(draw){const P=draw.L.geometry.attributes.position,C=draw.L.geometry.attributes.color,HP=draw.H.geometry.attributes.position,HC=draw.H.geometry.attributes.color;let n=0;
      for(const b of bolts){if(n>=MAXB)break;const v=b.vel.clone().normalize(),t0=b.pos.clone().addScaledVector(v,-12*b.size);P.setXYZ(n*2,t0.x,t0.y,t0.z);P.setXYZ(n*2+1,b.pos.x,b.pos.y,b.pos.z);
        C.setXYZ(n*2,b.c[0]*.2,b.c[1]*.2,b.c[2]*.2);C.setXYZ(n*2+1,b.c[0],b.c[1],b.c[2]);HP.setXYZ(n,b.pos.x,b.pos.y,b.pos.z);HC.setXYZ(n,b.c[0],b.c[1],b.c[2]);n++;}
      draw.L.geometry.setDrawRange(0,n*2);draw.H.geometry.setDrawRange(0,n);P.needsUpdate=C.needsUpdate=HP.needsUpdate=HC.needsUpdate=true;
      const TP=draw.TR.geometry.attributes.position,TC=draw.TR.geometry.attributes.color;let k=0;
      for(const m of missiles.slice(-16))for(let j=1;j<m.trail.length;j++){const s=j/m.trail.length,a=m.trail[j-1],b=m.trail[j];TP.setXYZ(k*2,a.x,a.y,a.z);TP.setXYZ(k*2+1,b.x,b.y,b.z);
        TC.setXYZ(k*2,.5*s,.5*s,.52*s);TC.setXYZ(k*2+1,.55*s,.55*s,.57*s);k++;}
      draw.TR.geometry.setDrawRange(0,k*2);TP.needsUpdate=TC.needsUpdate=true;}}
  function clear(){for(const m of missiles)if(m.mesh)scene.remove(m.mesh);missiles.length=0;bolts.length=0;if(draw){for(const x of [draw.L,draw.H,draw.TR,draw.GL]){scene.remove(x);x.geometry.dispose();x.material.dispose();}draw.gt.dispose();draw.mg.dispose();draw.mm.dispose();draw=null;}}
  return {bolt,launch,step,clear,missiles,bolts};}
const api={levelFor,skyFor,ufo,arms,seeker,KMH};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabEDAir=api;
})(typeof window!=='undefined'?window:globalThis);
