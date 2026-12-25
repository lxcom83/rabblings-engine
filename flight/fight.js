/* Rabblings Engine, shared by the flight games: a dogfight. Our own code, not any game's own combat rules.

     RabFlyFight.create(THREE, scene, {heightAt, hitGround, onKill}) -> {
       addPlane(plane, {side, model, ai, name, hp, skill, still, gunner, passive, lead, slot, route, sight})
                                                 plane from RabFlyPlane.plane (or a game's own); side: any name, planes on other sides are enemies
       step(dt, triggerDown)                     guns, bullets, hits, the AI's flying and shooting
       planes, bullets, kills, over              who is in the air; the player's kills; 'won', 'lost' or ''
     }
   Guns: two belts at 600 rounds a minute each, 820 m/s, every fourth round a tracer; a plane takes 24 hits (hp to change it).
   An AI pilot fights the nearest enemy within its sight (3 km): lead pursuit with the same flight as the player's; it
   shoots in bursts when the enemy is inside 4 degrees and 380 m, its aim wandering more the worse its pilot (skill 0 to 1);
   it breaks away when an enemy sits on its tail, and pulls up when low. With no enemy in sight it keeps its place on its
   leader (lead, slot: metres right, up and back of the leader), or flies its route (points), or circles.
     still    does not fly or shoot (a balloon on its cable); radius: how near a round must pass to hit (3.2 m)        passive  never seeks a fight: flies its route (loop: round again)
     gunner   a rear gunner who fires at enemies close behind      hitGround(a, b, shooter) is asked for each round's path
     onKill(victim, by)  when a plane is brought down                                     and ends the round if it says so */
(function(root){
'use strict';
function create(THREE,scene,o){const heightAt=o.heightAt,planes=[],bullets=[];let kills=0,over='';
  const tracerGeo=new THREE.BufferGeometry();const MAX=400,pos=new Float32Array(MAX*6);tracerGeo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  const tracers=new THREE.LineSegments(tracerGeo,new THREE.LineBasicMaterial({color:0xffe39a}));tracers.frustumCulled=false;scene.add(tracers);
  /* the glowing head of each tracer, a few pixels across whatever the distance, so it can be followed from the cockpit */
  const headGeo=new THREE.BufferGeometry(),hpos=new Float32Array(MAX*3);headGeo.setAttribute('position',new THREE.BufferAttribute(hpos,3));const heads=new THREE.Points(headGeo,new THREE.PointsMaterial({color:0xfff2b0,size:4,sizeAttenuation:false}));heads.frustumCulled=false;scene.add(heads);
  /* smoke: soft round puffs (a radial picture drawn here), not squares */
  const puffTex=(()=>{if(typeof document==='undefined')return null;const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,2,32,32,31);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);})();
  const smokeMat=new THREE.SpriteMaterial({color:0x333333,map:puffTex,transparent:true,opacity:.6,depthWrite:false}),smoke=[];
  const V=()=>new THREE.Vector3(),fwdOf=q=>new THREE.Vector3(0,0,-1).applyQuaternion(q);
  function addPlane(p,opt){const e={p,side:opt.side,model:opt.model,ai:!!opt.ai,name:opt.name||'',hp:opt.hp||24,hp0:opt.hp||24,cool:0,gcool:0,shots:0,hits:0,dead:false,fall:0,
      mind:{t:0,mode:'chase',burst:0,rest:0,err:new THREE.Vector3(),gb:0,gr:0},skill:opt.skill===undefined?.4:opt.skill,still:!!opt.still,gunner:!!opt.gunner,passive:!!opt.passive,
      lead:opt.lead||null,slot:opt.slot||null,route:opt.route||null,loop:!!opt.loop,wp:0,radius:opt.radius||3.2,sight:opt.sight||3000,ownStep:!!opt.ownStep,tag:opt.tag||''};planes.push(e);return e;}
  function fire(e,aimErr,dir){const f=dir?dir.clone().normalize():fwdOf(e.p.quat);if(aimErr)f.add(aimErr).normalize();const r=new THREE.Vector3(1,0,0).applyQuaternion(e.p.quat),u=new THREE.Vector3(0,1,0).applyQuaternion(e.p.quat);
    for(const s of dir?[0]:[-.35,.35]){const b={pos:e.p.pos.clone().addScaledVector(f,dir?3:1.5).addScaledVector(r,s).addScaledVector(u,-.05),vel:f.clone().multiplyScalar(820).addScaledVector(fwdOf(e.p.quat),e.p.speed),life:2,from:e,tracer:(e.shots++%4)===0};b.start=b.pos.clone();
      b.vel.x+=(Math.random()-.5)*6;b.vel.y+=(Math.random()-.5)*6;b.vel.z+=(Math.random()-.5)*6;bullets.push(b);}}
  const enemyOf=(e,q)=>q!==e&&!q.dead&&q.side!==e.side;
  /* the nearest enemy in sight; a passive plane seeks none, and balloons are left to those who were sent for them */
  function pick(e){if(e.passive)return null;let best=null,bd=e.sight;for(const q of planes){if(!enemyOf(e,q)||q.still)continue;const d=q.p.pos.distanceTo(e.p.pos);if(d<bd){bd=d;best=q;}}return best;}
  /* the AI's hands on the stick */
  function think(e,dt){const p=e.p,q=p.quat,inv=q.clone().invert(),M=e.mind;
    const alt=p.pos.y-heightAt(p.pos.x,p.pos.z),f=fwdOf(q);const inp={pitch:0,roll:0,yaw:0,throttle:.95};let shoot=false;
    M.look-=dt;if(!(M.look>0)||!M.foe||M.foe.dead){M.foe=pick(e);M.look=.5+Math.random()*.5;}
    const foe=M.foe;let aim,dist=1e9,to=null;
    if(foe){to=foe.p.pos.clone().sub(p.pos);dist=to.length();const lead=foe.p.pos.clone().addScaledVector(fwdOf(foe.p.quat),foe.p.speed*Math.min(1.5,dist/820));aim=lead.sub(p.pos);
      /* is an enemy behind me and pointing at me? then break */
      let behind=false;for(const o of planes){if(!enemyOf(e,o)||o.still)continue;const t=o.p.pos.clone().sub(p.pos),d=t.length();if(d<600&&fwdOf(o.p.quat).dot(t.clone().multiplyScalar(-1/d))>.9&&f.dot(t)/d<-.2){behind=true;break;}}
      M.t-=dt;if(behind&&M.t<=0){M.mode='break';M.t=2+Math.random()*2;M.dir=Math.random()<.5?-1:1;}else if(M.t<=0)M.mode='chase';}
    else{M.mode='cruise';
      if(e.lead&&!e.lead.dead){/* keep my place on the leader: right, up and back of him, as he is turned */const L=e.lead.p,sl=e.slot||{x:30,y:0,z:30},yq=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.atan2(-fwdOf(L.quat).x,-fwdOf(L.quat).z));
        const spot=new THREE.Vector3(sl.x,sl.y,sl.z).applyQuaternion(yq).add(L.pos);aim=spot.clone().addScaledVector(fwdOf(L.quat),80).sub(p.pos);
        const along=spot.clone().sub(p.pos).dot(fwdOf(L.quat));inp.throttle=Math.max(.35,Math.min(1,L.throttle+along*.01));}
      else if(e.route&&e.route.length){const w=e.route[Math.min(e.wp,e.route.length-1)],d=Math.hypot(w.x-p.pos.x,w.z-p.pos.z);if(d<350){if(e.wp<e.route.length-1)e.wp++;else if(e.loop)e.wp=0;else e.routeDone=true;}aim=w.clone().sub(p.pos);inp.throttle=.85;}
      else{/* circle gently where I am */aim=new THREE.Vector3(f.x,0,f.z).normalize().applyAxisAngle(new THREE.Vector3(0,1,0),.5).multiplyScalar(300);inp.throttle=.7;}}
    if(alt<220||(alt<450&&f.y<-.25))M.mode='climb';
    if(M.mode==='climb')aim=new THREE.Vector3(f.x,0,f.z).normalize().add(new THREE.Vector3(0,.6,0));
    if(M.mode==='break'){const r=new THREE.Vector3(1,0,0).applyQuaternion(q);aim=r.multiplyScalar(M.dir).add(new THREE.Vector3(0,-.15,0));}
    const l=aim.clone().applyQuaternion(inv).normalize();   /* where the aim lies from the cockpit: x right, y up, -z ahead */
    const off=Math.atan2(Math.hypot(l.x,l.y),-l.z);
    /* bank so the aim is overhead, then pull; when nearly on it, small corrections */
    let rollTo=off>.12?Math.atan2(l.x,l.y):0;const up=new THREE.Vector3(0,1,0).applyQuaternion(q);
    if(off<=.12){const r=new THREE.Vector3(1,0,0).applyQuaternion(q);rollTo=Math.atan2(r.y,up.y)*-1;}   /* level the wings */
    inp.roll=Math.max(-1,Math.min(1,rollTo*1.6));inp.pitch=Math.max(-1,Math.min(1,(l.y*3+(off>.12&&Math.abs(rollTo)<.6?off*1.5:0))));
    inp.yaw=Math.max(-1,Math.min(1,-l.x*2));
    if(p.speed<p.vstall*1.15){inp.pitch=Math.min(inp.pitch,-.2);inp.throttle=1;}
    if(foe){const ang=Math.acos(Math.max(-1,Math.min(1,f.dot(to)/dist)));
      /* bursts of about a second, then a pause; the aim wanders, less for a better pilot */
      M.rest-=dt;M.burst-=dt;if(M.burst<=0&&M.rest<=0&&M.mode==='chase'&&dist<380&&ang<.07){M.burst=.6+Math.random()*.8;const w=.1*(1.2-e.skill);M.err.set((Math.random()-.5)*w,(Math.random()-.5)*w,(Math.random()-.5)*w);}
      if(M.burst>0){shoot=true;if(M.burst<=dt)M.rest=1.2+Math.random()*1.5;}}
    return {inp,shoot};}
  /* a rear gunner: short bursts at the nearest enemy within 350 m and behind the wings, leading it a little */
  function gun(e,dt){const M=e.mind;M.gb-=dt;M.gr-=dt;if(M.gr>0&&M.gb<=0)return null;let best=null,bd=350;
    for(const q of planes){if(!enemyOf(e,q)||q.still)continue;const t=q.p.pos.clone().sub(e.p.pos),d=t.length();if(d<bd&&fwdOf(e.p.quat).dot(t)/d<.2){bd=d;best=q;}}
    if(!best){M.gb=0;return null;}if(M.gb<=0&&M.gr<=0){M.gb=.5+Math.random()*.6;M.gr=M.gb+1+Math.random()*1.5;}
    const at=best.p.pos.clone().addScaledVector(fwdOf(best.p.quat),best.p.speed*bd/820).sub(e.p.pos),w=.12*(1.2-e.skill);
    return at.normalize().add(new THREE.Vector3((Math.random()-.5)*w,(Math.random()-.5)*w,(Math.random()-.5)*w));}
  function hit(e,by,n){if(e.dead)return;e.hp-=n||1;if(by)by.hits++;if(e.hp<=0){e.dead=true;e.p.crashed=false;e.falling=true;if(e.still)e.p.speed=0;e.by=by||null;if(by&&!by.ai)kills++;if(o.onKill)o.onKill(e,by);}}
  function step(dt,trigger,playerInput){
    for(const e of planes){if(e.dead&&!e.falling)continue;
      if(e.falling){/* down it goes, trailing smoke */e.p.quat.premultiply(new THREE.Quaternion().setFromAxisAngle(fwdOf(e.p.quat),dt*1.2));e.p.pos.addScaledVector(fwdOf(e.p.quat),e.p.speed*dt);e.p.pos.y-=(20+e.fall*25)*dt;e.fall+=dt;
        if(Math.random()<dt*20){const s=new THREE.Sprite(smokeMat.clone());if(e.still&&Math.random()<.5)s.material.color.setHex(0xff8a2a);s.position.copy(e.p.pos);s.scale.setScalar(e.still?12:6);scene.add(s);smoke.push({s,t:0});}
        if(e.p.pos.y<heightAt(e.p.pos.x,e.p.pos.z)+1){e.falling=false;if(e.model)e.model.visible=false;}
        if(e.model){e.model.position.copy(e.p.pos);e.model.quaternion.copy(e.p.quat);}continue;}
      e.cool-=dt;e.gcool-=dt;let shoot=false,inp=playerInput;
      if(e.still){if(e.model){e.model.position.copy(e.p.pos);e.model.quaternion.copy(e.p.quat);}continue;}
      if(e.ai){const t=think(e,dt);inp=t.inp;shoot=t.shoot;}else shoot=trigger;
      if(e.ai||!e.ownStep)e.p.step(dt,inp,heightAt);
      if(e.p.crashed&&!e.dead){e.dead=true;e.hp=0;if(e.model)e.model.visible=false;if(o.onKill)o.onKill(e,null);}
      if(shoot&&e.cool<=0&&!e.dead){fire(e,e.ai?e.mind.err:null);e.cool=.1;}
      if(e.gunner&&e.gcool<=0&&!e.dead){const d=gun(e,dt);if(d){fire(e,null,d);e.gcool=.1;}}
      if(e.model){e.model.position.copy(e.p.pos);e.model.quaternion.copy(e.p.quat);}}
    /* bullets: a short step each frame, tested against each plane as a ball of 4 m */
    let n=0;for(let i=bullets.length-1;i>=0;i--){const b=bullets[i];b.life-=dt;const a=b.pos.clone();b.vel.y-=9.81*dt;b.pos.addScaledVector(b.vel,dt);
      let gone=b.life<=0||b.pos.y<heightAt(b.pos.x,b.pos.z);if(o.hitGround&&o.hitGround(a,b.pos,b.from))gone=true;
      if(!gone)for(const e of planes){if(e===b.from||e.dead)continue;const seg=b.pos.clone().sub(a),len=seg.length(),d=seg.clone().divideScalar(len||1),w=e.p.pos.clone().sub(a),t=Math.max(0,Math.min(len,w.dot(d))),c=a.clone().addScaledVector(d,t);
        if(c.distanceTo(e.p.pos)<e.radius){hit(e,b.from);gone=true;break;}}
      if(gone){bullets.splice(i,1);continue;}
      if(b.tracer&&n<MAX){/* a glowing streak 40 m long behind the round, never reaching back past the gun's muzzle */
        const back=Math.min(40,b.pos.distanceTo(b.start)),t0=b.pos.clone().addScaledVector(b.vel.clone().normalize(),-back);pos.set([t0.x,t0.y,t0.z,b.pos.x,b.pos.y,b.pos.z],n*6);hpos.set([b.pos.x,b.pos.y,b.pos.z],n*3);n++;}}
    tracerGeo.setDrawRange(0,n*2);tracerGeo.attributes.position.needsUpdate=true;headGeo.setDrawRange(0,n);headGeo.attributes.position.needsUpdate=true;
    for(let i=smoke.length-1;i>=0;i--){const s=smoke[i];s.t+=dt;s.s.scale.setScalar(6+s.t*8);s.s.material.opacity=Math.max(0,.6-s.t*.15);if(s.t>4){scene.remove(s.s);s.s.material.dispose();smoke.splice(i,1);}}
    const me=planes.find(q=>!q.ai);if(me&&me.dead)over='lost';else if(planes.filter(q=>me?q.side!==me.side:q.ai).every(q=>q.dead&&!q.falling))over='won';}
  function clear(){for(const s of smoke){scene.remove(s.s);s.s.material.dispose();}smoke.length=0;bullets.length=0;scene.remove(tracers);tracerGeo.dispose();scene.remove(heads);headGeo.dispose();heads.material.dispose();tracers.material.dispose();if(puffTex)puffTex.dispose();}
  return {addPlane,step,clear,planes,bullets,get kills(){return kills;},get over(){return over;},hit,setGround(f){o.hitGround=f;},set onKill(f){o.onKill=f;},get onKill(){return o.onKill;}};}
const api={create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyFight=api;
})(typeof window!=='undefined'?window:globalThis);
