/* Rabblings Engine, shared by the flight games: a dogfight. Our own code, not any game's own combat rules.

     RabFlyFight.create(THREE, scene, {heightAt}) -> {
       addPlane(plane, {side, model, ai, name, skill})   plane from RabFlyPlane.plane (or a game's own); side: any name, planes on other sides are enemies
       step(dt, triggerDown)                     guns, bullets, hits, the enemy's flying and shooting
       planes, bullets, kills, over              who is in the air; the player's kills; 'won', 'lost' or ''
     }
   Guns: two belts at 600 rounds a minute each, 820 m/s, every fourth round a tracer; a plane takes 24 hits.
   The enemy: lead pursuit with the same flight as the player's; it shoots in bursts when the player is inside 4 degrees
   and 380 m (never through a friend); it breaks away when the player sits on its tail, levels out and climbs when the ground is near, climbs gently after a higher enemy when short of speed, eases
   the stick near the stall and lets go when stalled. addPlane's skill, 0 to 1 (0.4 if not given), is how good the pilot
   is: the better, the more truly he leads his target, the sooner he sees an enemy behind, the harder he pulls, the nearer
   and straighter he waits before firing, and the less his aim wanders. */
(function(root){
'use strict';
function create(THREE,scene,o){const heightAt=o.heightAt,planes=[],bullets=[];let kills=0,over='';
  const tracerGeo=new THREE.BufferGeometry();const MAX=400,pos=new Float32Array(MAX*6);tracerGeo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  const tracers=new THREE.LineSegments(tracerGeo,new THREE.LineBasicMaterial({color:0xffe39a}));tracers.frustumCulled=false;scene.add(tracers);
  /* the glowing head of each tracer, a few pixels across whatever the distance, so it can be followed from the cockpit */
  const headGeo=new THREE.BufferGeometry(),hpos=new Float32Array(MAX*3);headGeo.setAttribute('position',new THREE.BufferAttribute(hpos,3));const heads=new THREE.Points(headGeo,new THREE.PointsMaterial({color:0xfff2b0,size:4,sizeAttenuation:false}));heads.frustumCulled=false;scene.add(heads);
  const smokeMat=new THREE.SpriteMaterial({color:0x333333,transparent:true,opacity:.6,depthWrite:false}),smoke=[];
  const V=()=>new THREE.Vector3(),fwdOf=q=>new THREE.Vector3(0,0,-1).applyQuaternion(q);
  function addPlane(p,opt){const e={p,side:opt.side,model:opt.model,ai:!!opt.ai,name:opt.name||'',hp:24,cool:0,shots:0,dead:false,fall:0,mind:{t:0,mode:'chase',burst:0,rest:0,err:new THREE.Vector3()},skill:opt.skill===undefined?.4:opt.skill};planes.push(e);return e;}
  function fire(e,aimErr){const f=fwdOf(e.p.quat);if(aimErr)f.add(aimErr).normalize();const r=new THREE.Vector3(1,0,0).applyQuaternion(e.p.quat),u=new THREE.Vector3(0,1,0).applyQuaternion(e.p.quat);
    for(const s of [-.35,.35]){const b={pos:e.p.pos.clone().addScaledVector(f,1.5).addScaledVector(r,s).addScaledVector(u,-.05),vel:f.clone().multiplyScalar(820+e.p.speed),life:2,from:e,tracer:(e.shots++%4)===0};b.start=b.pos.clone();
      b.vel.x+=(Math.random()-.5)*6;b.vel.y+=(Math.random()-.5)*6;b.vel.z+=(Math.random()-.5)*6;bullets.push(b);}}
  /* the enemy's hands on the stick */
  function think(e,dt){const p=e.p,me=planes.find(q=>!q.ai&&!q.dead),q=p.quat,inv=q.clone().invert();
    const alt=p.pos.y-heightAt(p.pos.x,p.pos.z),f=fwdOf(q);const inp={pitch:0,roll:0,yaw:0,throttle:1};let shoot=false;
    if(!me){/* nobody left to fight: wings level and a gentle climb for home */
      const r=new THREE.Vector3(1,0,0).applyQuaternion(q),u=new THREE.Vector3(0,1,0).applyQuaternion(q),bank=Math.atan2(r.y,u.y);inp.roll=Math.max(-1,Math.min(1,bank*2.5));
      inp.pitch=Math.abs(bank)<1.1?Math.max(-1,Math.min(1,((alt<300?.2:.05)-Math.asin(Math.max(-1,Math.min(1,f.y))))*3)):0;return {inp,shoot};}
    const to=me.p.pos.clone().sub(p.pos),dist=to.length(),sk=Math.max(0,Math.min(1,e.skill)),lead=me.p.pos.clone().addScaledVector(fwdOf(me.p.quat),me.p.speed*Math.min(1.5,dist/820)*(.7+.3*sk));   /* a green pilot aims too little ahead */
    let aim=lead.sub(p.pos);
    /* is the player behind me and pointing at me? then break */
    const behind=fwdOf(me.p.quat).dot(to.clone().multiplyScalar(-1/dist))>.9&&f.dot(to)/dist<-.2&&dist<600;
    e.mind.t-=dt;if(behind&&e.mind.t<=0&&Math.random()<dt*(.35+4*sk)){   /* a good pilot sees it sooner */e.mind.mode='break';e.mind.t=2+Math.random()*2;e.mind.dir=Math.random()<.5?-1:1;}else if(e.mind.t<=0)e.mind.mode='chase';
    /* the ground: too low, or going down so fast that it is seconds away, and the pilot levels out and climbs gently */
    const vs=p.vs||p.vstall,vy=p.vel&&p.vel.y!==undefined?p.vel.y:f.y*p.speed,down=vy<-1?alt/-vy:99;
    if(alt<200||down<7||(alt<450&&f.y<-.25))e.mind.mode='climb';
    if(e.mind.mode==='climb')aim=new THREE.Vector3(f.x,0,f.z).normalize().add(new THREE.Vector3(0,alt<120?.3:.18,0));
    /* a pilot short of speed does not point his nose far above the horizon after a higher enemy: he climbs to him */
    else if(e.mind.mode==='chase'&&p.speed<vs*1.7){const h=Math.hypot(aim.x,aim.z),top=h*(p.speed<vs*1.3?.08:.3);if(aim.y>top)aim.y=top;}
    if(e.mind.mode==='break'){const r=new THREE.Vector3(1,0,0).applyQuaternion(q);aim=r.multiplyScalar(e.mind.dir).add(new THREE.Vector3(0,-.15,0));}
    const l=aim.clone().applyQuaternion(inv).normalize();   /* where the aim lies from the cockpit: x right, y up, -z ahead */
    const off=Math.atan2(Math.hypot(l.x,l.y),-l.z);
    /* bank so the aim is overhead, then pull; when nearly on it, small corrections */
    let rollTo=off>.12?Math.atan2(l.x,l.y):0;const up=new THREE.Vector3(0,1,0).applyQuaternion(q);
    if(off<=.12){const r=new THREE.Vector3(1,0,0).applyQuaternion(q);rollTo=Math.atan2(r.y,up.y);}   /* level the wings */
    inp.roll=Math.max(-1,Math.min(1,rollTo*1.6));inp.pitch=Math.max(-1,Math.min(1,(l.y*3+(off>.12&&Math.abs(rollTo)<.6?off*1.5:0))));
    inp.yaw=Math.max(-1,Math.min(1,-l.x*2));
    /* climbing away from the ground: wings level first, then the nose to a gentle climb */
    if(e.mind.mode==='climb'){const r=new THREE.Vector3(1,0,0).applyQuaternion(q),bank=Math.atan2(r.y,up.y);inp.roll=Math.max(-1,Math.min(1,bank*2.5));inp.yaw=0;
      inp.pitch=Math.abs(bank)<1.1?Math.max(-1,Math.min(1,((alt<120?.3:.16)-Math.asin(Math.max(-1,Math.min(1,f.y))))*3)):0;}
    inp.pitch=Math.min(inp.pitch,.6+.4*sk);   /* and pulls harder */
    /* short of speed he eases the stick, and stalled he lets go, levels the wings and lets the nose fall */
    if(p.speed<vs*1.5)inp.pitch=Math.min(inp.pitch,Math.max(-.15,(p.speed/vs-1.25)*4));
    if(p.speed<vs*1.2||p.stalled){inp.throttle=1;if(p.stalled||p.speed<vs*1.08){const r=new THREE.Vector3(1,0,0).applyQuaternion(q);inp.roll=Math.max(-1,Math.min(1,Math.atan2(r.y,up.y)*2));inp.yaw=0;inp.pitch=Math.min(inp.pitch,alt>60?-.2:0);}}
    const ang=Math.acos(Math.max(-1,Math.min(1,f.dot(to)/dist)));
    /* bursts of about a second, then a pause; the aim wanders, less for a better pilot */
    const M=e.mind;M.rest-=dt;M.burst-=dt;if(M.burst<=0&&M.rest<=0&&e.mind.mode==='chase'&&dist<470-190*sk&&ang<.095-.045*sk){M.burst=.6+Math.random()*.8;   /* the green pilot fires from too far and too wide */const w=.1*(1.2-e.skill);M.err.set((Math.random()-.5)*w,(Math.random()-.5)*w,(Math.random()-.5)*w);}
    if(M.burst>0){shoot=true;if(M.burst<=dt)M.rest=(1.2+Math.random()*1.5)*(1.4-.6*sk);
      for(const o of planes){if(o===e||o.dead||o.side!==e.side)continue;const w=o.p.pos.clone().sub(p.pos),along=w.dot(f);if(along>0&&along<dist+60&&w.lengthSq()-along*along<144){shoot=false;break;}}}   /* not through a friend */
    return {inp,shoot};}
  function hit(e,by){if(e.dead)return;e.hp--;if(e.hp<=0){e.dead=true;e.p.crashed=false;e.falling=true;if(by&&!by.ai)kills++;}}
  function step(dt,trigger,playerInput){
    for(const e of planes){if(e.dead&&!e.falling)continue;
      if(e.falling){/* down it goes, trailing smoke */e.p.quat.premultiply(new THREE.Quaternion().setFromAxisAngle(fwdOf(e.p.quat),dt*1.2));e.p.pos.addScaledVector(fwdOf(e.p.quat),e.p.speed*dt);e.p.pos.y-=(20+e.fall*25)*dt;e.fall+=dt;
        if(Math.random()<dt*20){const s=new THREE.Sprite(smokeMat.clone());s.position.copy(e.p.pos);s.scale.setScalar(6);scene.add(s);smoke.push({s,t:0});}
        if(e.p.pos.y<heightAt(e.p.pos.x,e.p.pos.z)+1){e.falling=false;if(e.model)e.model.visible=false;}
        if(e.model){e.model.position.copy(e.p.pos);e.model.quaternion.copy(e.p.quat);}continue;}
      e.cool-=dt;let shoot=false,inp=playerInput;
      if(e.ai){const t=think(e,dt);inp=t.inp;shoot=t.shoot;}else shoot=trigger;
      if(e.ai||!e.ownStep)e.p.step(dt,inp,heightAt);
      if(e.p.crashed&&!e.dead){e.dead=true;e.hp=0;if(e.model)e.model.visible=false;}
      if(shoot&&e.cool<=0&&!e.dead){fire(e,e.ai?e.mind.err:null);e.cool=.1;}
      if(e.model){e.model.position.copy(e.p.pos);e.model.quaternion.copy(e.p.quat);}}
    /* bullets: a short step each frame, tested against each plane as a ball of 4 m */
    let n=0;for(let i=bullets.length-1;i>=0;i--){const b=bullets[i];b.life-=dt;const a=b.pos.clone();b.vel.y-=9.81*dt;b.pos.addScaledVector(b.vel,dt);
      let gone=b.life<=0||b.pos.y<heightAt(b.pos.x,b.pos.z);
      if(!gone)for(const e of planes){if(e===b.from||e.dead)continue;const seg=b.pos.clone().sub(a),len=seg.length(),d=seg.clone().divideScalar(len||1),w=e.p.pos.clone().sub(a),t=Math.max(0,Math.min(len,w.dot(d))),c=a.clone().addScaledVector(d,t);
        if(c.distanceTo(e.p.pos)<3.2){hit(e,b.from);gone=true;break;}}
      if(gone){bullets.splice(i,1);continue;}
      if(b.tracer&&n<MAX){/* a glowing streak 40 m long behind the round, never reaching back past the gun's muzzle */
        const back=Math.min(40,b.pos.distanceTo(b.start)),t0=b.pos.clone().addScaledVector(b.vel.clone().normalize(),-back);pos.set([t0.x,t0.y,t0.z,b.pos.x,b.pos.y,b.pos.z],n*6);hpos.set([b.pos.x,b.pos.y,b.pos.z],n*3);n++;}}
    tracerGeo.setDrawRange(0,n*2);tracerGeo.attributes.position.needsUpdate=true;headGeo.setDrawRange(0,n);headGeo.attributes.position.needsUpdate=true;
    for(let i=smoke.length-1;i>=0;i--){const s=smoke[i];s.t+=dt;s.s.scale.setScalar(6+s.t*8);s.s.material.opacity=Math.max(0,.6-s.t*.15);if(s.t>4){scene.remove(s.s);s.s.material.dispose();smoke.splice(i,1);}}
    const me=planes.find(q=>!q.ai);if(me&&me.dead)over='lost';else if(planes.filter(q=>q.ai).every(q=>q.dead&&!q.falling))over='won';}
  function clear(){for(const s of smoke){scene.remove(s.s);s.s.material.dispose();}smoke.length=0;bullets.length=0;scene.remove(tracers);tracerGeo.dispose();scene.remove(heads);headGeo.dispose();heads.material.dispose();tracers.material.dispose();}
  return {addPlane,step,clear,planes,bullets,get kills(){return kills;},get over(){return over;},hit};}
const api={create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyFight=api;
})(typeof window!=='undefined'?window:globalThis);
