/* Rabblings Engine, shared by the flight games: a dogfight. Our own code, not any game's own combat rules.

     RabFlyFight.create(THREE, scene, {heightAt, hitGround, onKill}) -> {
       addPlane(plane, {side, model, ai, name, hp, skill, still, gunner, passive, lead, slot, route, sight})
                                                 plane from RabFlyPlane.plane (or a game's own); side: any name, planes on other sides are enemies
       step(dt, triggerDown)                     guns, bullets, hits, the AI's flying and shooting
       planes, bullets, kills, over              who is in the air; the player's kills; 'won', 'lost' or ''
     }
   Guns: two belts at 600 rounds a minute each, 820 m/s, every fourth round a tracer; a plane takes 24 hits (hp to change it).
   A plane may bring guns of its own (guns: [{n how many, rpm rounds a minute each, speed m/s, damage a round, x: [metres right
   of the middle, a gun each]}], as flight/planes.js lists them): each kind fires at its own rate from its own places, wing guns
   turned in to meet 250 m ahead, and a round takes its damage off what it hits. Many fast guns are drawn and worked out as at
   most twenty rounds a second a kind, each carrying its share of the damage, so six guns cost no more than two.
   An AI pilot fights the nearest enemy within its sight (3 km): lead pursuit with the same flight as the player's; it
   shoots in bursts when the enemy is close and nearly dead ahead (never through a friend); it breaks away when an enemy
   sits on its tail, levels out and climbs when the ground is near, climbs gently after a higher enemy when short of speed,
   eases the stick near the stall and lets go when stalled. Its skill, 0 to 1 (0.4 if not given), is how good the pilot is:
   the better, the more truly he leads his target, the sooner he sees an enemy behind, the harder he pulls, the nearer and
   straighter he waits before firing, and the less his aim wanders. A game may give its own skills for each of these
   (skills: {lead, see, pull, fire, aim}, each 0 to 1; one left out is skill), its own panic (panic: {chance(underFire)
   at each look about, time(underFire) in seconds}: he breaks away whoever is behind him; mind.panicked counts them) and
   its own persistence (persist: {after seconds, range m}: a foe chased that long and still farther is given up for a while). A gunner on a ring or in a turret leads a target by its
   velocity less his own plane's, since every round carries its plane's speed with it. With no enemy in sight it keeps its place on its
   leader (lead, slot: metres right, up and back of the leader), or flies its route (points), or circles.
     still    does not fly or shoot (a balloon on its cable; left alone, but by a plane whose bust (a Set) holds its unit); radius: how near a round must pass to hit (3.2 m)        passive  never seeks a fight: flies its route (loop: round again)
     gunner   a rear gunner: true (fires at enemies within 350 m behind), or a ring-mounted gun {n, rpm, speed, damage, range, at}
              (flight/planes.js gunner): bursts at attackers in its arc within its range (about 400 m), spread by skill; mind.track where it points.
              He sees, aims and fires from where he sits (at: metres right, up and back of the plane's middle)
              or several turrets [{n, rpm, speed, damage, range, at, turret, arc}] (flight/planes.js gunners, a heavy bomber's): each
              a ring-mounted gun of its own with its own man, bursts and aim, kept to its arc: 'tail' (astern, above and below),
              'top' (all round, above the wings), 'nose' (ahead); e.turrets[i].track where each points, .name its turret
     hitGround(a, b, shooter) is asked for each round's path
     onKill(victim, by)  when a plane is brought down                                     and ends the round if it says so
     noSmoke  true: the falling plane's own puffs are left to flight/fx.js, which draws its fire and smoke instead
   DAMAGE BY PART (flight/damage.js, docs/DAMAGE-FORMAT.md) is the standard: a plane added with parts (a "rabblings-damage/1"
   table: flight/planes.js makes ours, another source may give its own) is hit part by part. A round strikes the part
   whose box its path crosses, in the plane's own axes, and may pass through fabric; the part's damage reaches the flight
   (the plane's dmg, which flight/plane.js reads); fire, leaks, wounds and overload run each step. Such a plane is lost
   when its pilot is killed, a wing or the tail goes, the fuselage breaks or a fire is not put out; with no engine left
   an AI plane is DOWN (e.down: out of the fight, gliding to the ground, and counted for whoever did it). An AI pilot
   badly hurt breaks off; over the speed his airframe stands he throttles back and eases out; on fire he shuts the
   throttle and dives. A wounded gunner stops firing, a gun put out fires no more. hp is kept as what is left of all
   the plane will take, so a HUD or a rule that reads it still can.
     addPlane(..., {parts, rules, rng}) the table, rules of the caller's own to change ours (damage.js RULES), and a die
                                     of its own for damage (a test's seeded one; Math.random if left out)
     onDamage(e, events, by)         what has just happened to a plane, each event {kind, part, text} (text: a few words)
     burst(pos, damage, radius, by)  a shell burst or a blast in the air: the parts on that side of each plane near it
     e.dmg                           the plane's damage (damage.js create); e.fx {fire, leak, smoke} for flight/fx.js
   A plane with NO parts keeps the old simple rule, so many hits anywhere within its radius: that is the fallback, and it
   is what a game that gives no table still plays by. Two planes with parts that touch hurt each other on that side.
   REALISM (flight/realism.js, the player's own difficulty) is taken from create's o.realism, or set later (fight.realism =
   settings; read every step, so a change is felt at once). Without it the fight plays exactly as it always has. With it:
     the player's plane (each one not flown by the AI) has its flight model and torque set (plane.js assist, soft, torque);
     its fixed guns carry their rounds (rounds a gun from the planes.js guns entry, else (ours) half a minute of fire)
     and stop when empty, unless Rounds is Unlimited (e.ammo.left(), .full); they may jam in long bursts or under load
     (e.jammed); its fuel burns by the throttle over its endurance (opt.endurance minutes at full throttle, (ours) 90 if
     not given; e.fuel 0..1; empty, the engine stops), or never with Fuel Unlimited, when a holed tank no longer drains
     either; its pilot feels the load (e.crew: black, red, hands, from realism.js pilot), and his hands on the stick go
     in a blackout (the plane's hands); with Damage Off nothing hurts it (the ground still stops it); with Collisions Off
     no planes bump; and the enemy's pilots (planes on another side than the player's) have their skill moved by the
     Enemy skill setting, unless the game says realismSkill: false (it makes its own pilots from it). A game that keeps
     its own rounds or fuel (Earth Defence's cannon and its minutes of fuel) says ownAmmo or ownFuel, and follows the
     setting itself. */
(function(root){
'use strict';
const DMG=()=>root.RabFlyDamage||(typeof require!=='undefined'?(()=>{try{return require('./damage.js');}catch(e){return null;}})():null);
const RL=()=>root.RabFlyRealism||(typeof require!=='undefined'?(()=>{try{return require('./realism.js');}catch(e){return null;}})():null);
/* take-off and landing (flight/airfield.js) and a flight's plan, holds and formations (flight/flightplan.js), when loaded */
const opt=(g,f)=>()=>root[g]||(typeof require!=='undefined'?(()=>{try{return require(f);}catch(e){return null;}})():null),AIR=opt('RabFlyAirfield','./airfield.js'),PLAN=opt('RabFlyPlan','./flightplan.js');
const airOf=y=>Math.sqrt(Math.pow(Math.max(.2,1-2.25577e-5*Math.max(-500,y)),4.2559));   /* true speed to what the airspeed indicator shows */
function create(THREE,scene,o){const heightAt=o.heightAt,planes=[],bullets=[];let kills=0,over='',T=0;
  let REAL=o.realism&&RL()?RL().normal(o.realism):null;const rnd=o.rng||Math.random;
  const tracerGeo=new THREE.BufferGeometry();const MAX=400,pos=new Float32Array(MAX*6);tracerGeo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  const tracers=new THREE.LineSegments(tracerGeo,new THREE.LineBasicMaterial({color:0xffe39a}));tracers.frustumCulled=false;scene.add(tracers);
  /* the glowing head of each tracer, a few pixels across whatever the distance, so it can be followed from the cockpit */
  const headGeo=new THREE.BufferGeometry(),hpos=new Float32Array(MAX*3);headGeo.setAttribute('position',new THREE.BufferAttribute(hpos,3));const heads=new THREE.Points(headGeo,new THREE.PointsMaterial({color:0xfff2b0,size:4,sizeAttenuation:false}));heads.frustumCulled=false;scene.add(heads);
  /* smoke: soft round puffs (a radial picture drawn here), not squares */
  const puffTex=(()=>{if(typeof document==='undefined')return null;const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,2,32,32,31);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);})();
  const smokeMat=new THREE.SpriteMaterial({color:0x333333,map:puffTex,transparent:true,opacity:.6,depthWrite:false}),smoke=[];
  const V=()=>new THREE.Vector3(),fwdOf=q=>new THREE.Vector3(0,0,-1).applyQuaternion(q);
  /* a plane's velocity as every round here inherits it: its speed along its nose */
  const velOf=p=>fwdOf(p.quat).multiplyScalar(p.speed||0);
  function addPlane(p,opt){const e={p,side:opt.side,model:opt.model,ai:!!opt.ai,name:opt.name||'',hp:opt.hp||24,hp0:opt.hp||24,cool:0,gcool:0,shots:0,hits:0,dead:false,fall:0,
      mind:{t:0,mode:'chase',burst:0,rest:0,err:new THREE.Vector3(),gb:0,gr:0},skill:opt.skill===undefined?.4:opt.skill,skills:opt.skills||null,panic:opt.panic||null,persist:opt.persist||null,still:!!opt.still,gunner:!!opt.gunner&&!Array.isArray(opt.gunner),rear:opt.gunner&&typeof opt.gunner==='object'&&!Array.isArray(opt.gunner)?rearGun(opt.gunner):null,passive:!!opt.passive,
      turrets:Array.isArray(opt.gunner)?opt.gunner.map(g=>({rear:rearGun(g),name:g.turret||'',gb:0,gr:0,cool:0,trackFoe:null,track:null})):null,
      lead:opt.lead||null,slot:opt.slot||null,route:opt.route||null,loop:!!opt.loop,wp:0,radius:opt.radius||3.2,sight:opt.sight||3000,ownStep:!!opt.ownStep,tag:opt.tag||'',
      guns:opt.guns&&opt.guns.length?opt.guns.map(g=>{const rate=Math.max(.5,(g.n||1)*(g.rpm||600)/60),r=Math.min(rate,20);return {every:1/r,dmg:(g.damage||1)*rate/r,speed:g.speed||820,x:(g.x&&g.x.length?g.x:[0]).slice(),k:0,cool:0,n:g.n||1,rpm:g.rpm||600,damage:g.damage||1};}):null};
    e.mv=e.guns?e.guns[0].speed:820;
    if(e.guns)opt.guns.forEach((g,i)=>{const G=e.guns[i];G.per=Math.max(.5,G.n*G.rpm/60)*G.every;G.full=G.left=(g.rounds>0?g.rounds:G.rpm*.5)*G.n;});   /* (ours) half a minute of fire a gun, where the table gives no belt */
    else e.belt={full:600,left:600,per:2};   /* the plain pair of guns: two belts of 300 (ours) */
    e.ammo={get full(){return e.guns?e.guns.reduce((a,g)=>a+g.full,0):e.belt.full;},left:()=>Math.max(0,Math.round(e.guns?e.guns.reduce((a,g)=>a+(g.out?0:g.left),0):e.belt.left))};
    if(!e.ai&&!e.still){e.crew=RL()?RL().pilot():null;e.fuel=1;e.endurance=Math.max(60,(opt.endurance>0?opt.endurance:90)*60);e.invuln=!!(REAL&&REAL.vulnerable==='off');}
    e.skill0=e.skill;
    /* damage by part, for a plane that brings its parts */
    if(opt.parts){const D=DMG();if(D){e.dmg=D.create(opt.parts,{rules:opt.rules||o.rules,rng:opt.rng||o.rng,limits:opt.parts.limits?{g:opt.parts.limits.g||0,vne:opt.parts.limits.vne||0}:{g:p.model&&p.model.gl||0,vne:p.model&&p.model.vne||0}});   /* the table's own limits if it has them (0: none), else the flight model's */p.dmg=e.dmg.flight;e.fx={fire:false,leak:false,smoke:0};e.reach=Math.max(e.radius,e.dmg.reach);}}
    planes.push(e);return e;}
  /* one fixed gun put out for good: a barrel taken from a kind that still has one, on the side that was hit if it can be */
  function gunOut(e,side){if(!e.guns){e.noGuns=true;return;}const sg=side==='left'?-1:side==='right'?1:0;let G=null,k=-1;
    for(const g of e.guns){if(g.out)continue;const i=g.x.findIndex(x=>sg?x*sg>=.6:Math.abs(x)<.6);if(i>=0){G=g;k=i;break;}}
    if(!G){G=e.guns.find(g=>!g.out);k=0;}if(!G)return;G.x.splice(k,1);G.n--;if(G.n<=0||!G.x.length){G.out=true;return;}
    const rate=Math.max(.5,G.n*G.rpm/60),r=Math.min(rate,20);G.every=1/r;G.dmg=G.damage*rate/r;}
  /* who did how much to a plane, and when: e.dealt is a Map from the attacker to {share (of all it will take), rounds, best}.
     A blow is what one attacker does within a second; best is the largest of its share times the clock then. credit(e): who
     a kill is put down to when the caller asks for it by shares (o.credit 'largest'): the blow latest and largest together */
  function note(e,by,d){if(!by||by===e||e.dead)return;if(!e.dealt)e.dealt=new Map();let L=e.dealt.get(by);if(!L){L={share:0,rounds:0,best:0,blow:0,at:-9};e.dealt.set(by,L);}L.rounds++;
    if(d>0){L.share+=d;if(T-L.at>1)L.blow=0;L.blow+=d;L.at=T;L.best=Math.max(L.best,L.blow*T);}}
  function credit(e,by){if(o.credit!=='largest'||!e.dealt)return by;let b=by,m=0;for(const [q,L] of e.dealt)if(q.side!==e.side||q===by){if(L.best>m){m=L.best;b=q;}}return b;}
  /* after anything has happened to a plane with parts: its hp follows, its guns and gunners, and whether it is lost or down */
  function after(e,by,events){const D=e.dmg;if(!D)return;if(by)e.lastBy=by;note(e,by,D.taken-(e.noted||0));e.noted=D.taken;e.hp=e.hp0*(1-D.share);
    while(D.gunsHit.length)gunOut(e,D.gunsHit.shift());
    e.fx.fire=!!D.fire;e.fx.leak=D.leak&&D.fuel>0;e.fx.smoke=Math.max(...D.engines.map(E=>E.damage));
    if(events&&events.length&&o.onDamage)o.onDamage(e,events,by||null);
    if(D.lost&&!e.dead)kill(e,by||e.lastBy||null);
    else if(D.disabled&&e.ai&&!e.down&&!e.dead){e.down=true;e.by=credit(e,by||e.lastBy||null);if(e.by&&!e.by.ai)kills++;e.counted=true;if(o.onKill)o.onKill(e,e.by);}}
  function kill(e,by){if(e.dead)return;e.dead=true;e.hp=Math.min(e.hp,0);e.p.crashed=false;e.falling=true;if(e.still)e.p.speed=0;if(!e.counted){by=credit(e,by||null);e.by=by;if(by&&!by.ai)kills++;e.counted=true;if(o.onKill)o.onKill(e,by);}}
  /* a shell burst or a blast in the air */
  function burst(pos,n,radius,by){radius=radius>0?radius:10;const inv=new THREE.Quaternion();for(const e of planes){if(e.dead||e.invuln)continue;const d=e.p.pos.distanceTo(pos);if(d>radius+(e.reach||e.radius))continue;
      if(e.dmg){const l=pos.clone().sub(e.p.pos).applyQuaternion(inv.copy(e.p.quat).invert());after(e,by||null,e.dmg.burst([l.x,l.y,l.z],n,radius));}else{const k=1/(1+(d/radius*3)*(d/radius*3));hit(e,by||null,n*k);}}}
  /* a rear gun of its own (flight/planes.js gunner: {n, rpm, speed, damage, range, at: metres right, up and back of the
     middle}): its rate, muzzle speed and reach; a boolean gunner keeps the old 350 m and 820 m/s */
  function rearGun(g){const rate=Math.max(.5,(g.n||1)*(g.rpm||550)/60);return {every:1/Math.min(rate,20),dmg:(g.damage||1)*rate/Math.min(rate,20),speed:g.speed||745,range:g.range||400,at:g.at||[0,.6,1],arc:g.arc||''};}
  /* a plane's own guns: one round from the next gun of its kind, turned in a little to meet the others 250 m ahead */
  function fireGun(e,g,aimErr){const q=e.p.quat,f=fwdOf(q),r=new THREE.Vector3(1,0,0).applyQuaternion(q),u=new THREE.Vector3(0,1,0).applyQuaternion(q),x=g.x[g.k++%g.x.length];
    if(aimErr)f.add(aimErr);f.addScaledVector(r,-x/250).normalize();
    const b={pos:e.p.pos.clone().addScaledVector(f,1.5).addScaledVector(r,x).addScaledVector(u,-.05),vel:f.clone().multiplyScalar(g.speed).addScaledVector(fwdOf(q),e.p.speed),life:2,from:e,dmg:g.dmg,tracer:(e.shots++%4)===0};b.start=b.pos.clone();
    b.vel.x+=(Math.random()-.5)*6;b.vel.y+=(Math.random()-.5)*6;b.vel.z+=(Math.random()-.5)*6;bullets.push(b);}
  function fire(e,aimErr,dir){const f=dir?dir.clone().normalize():fwdOf(e.p.quat);if(aimErr)f.add(aimErr).normalize();const r=new THREE.Vector3(1,0,0).applyQuaternion(e.p.quat),u=new THREE.Vector3(0,1,0).applyQuaternion(e.p.quat);
    for(const s of dir?[0]:[-.35,.35]){const b={pos:e.p.pos.clone().addScaledVector(f,dir?3:1.5).addScaledVector(r,s).addScaledVector(u,-.05),vel:f.clone().multiplyScalar(820).addScaledVector(fwdOf(e.p.quat),e.p.speed),life:2,from:e,tracer:(e.shots++%4)===0};b.start=b.pos.clone();
      b.vel.x+=(Math.random()-.5)*6;b.vel.y+=(Math.random()-.5)*6;b.vel.z+=(Math.random()-.5)*6;bullets.push(b);}}
  const enemyOf=(e,q)=>q!==e&&!q.dead&&!q.down&&q.side!==e.side;
  /* the nearest enemy in sight; a passive plane seeks none, and balloons are left to those who were sent for them */
  function pick(e){if(e.passive)return null;let best=null,bd=e.sight;for(const q of planes){if(!enemyOf(e,q)||(q.still&&!(e.bust&&e.bust.has(q.unit))))continue;const d=q.p.pos.distanceTo(e.p.pos);if(d<bd){bd=d;best=q;}}return best;}
  /* the AI's hands on the stick */
  function think(e,dt){const p=e.p,q=p.quat,inv=q.clone().invert(),M=e.mind;
    {const FP=PLAN();if(FP)FP.tick(e,dt);const AF=e.phase?AIR():null;if(AF){const r=AF.think(e,dt,heightAt);if(r)return r;}}   /* on the ground, taking off or landing: airfield.js has the stick */
    const alt=p.pos.y-heightAt(p.pos.x,p.pos.z),f=fwdOf(q);const inp={pitch:0,roll:0,yaw:0,throttle:1};let shoot=false;const sk=Math.max(0,Math.min(1,e.skill));
    const S=e.skills||{},sa=k=>S[k]==null?sk:Math.max(0,Math.min(1,S[k]));   /* a game's own skills for each part, where it gives them */
    /* a plane with parts, hurt: with no engine he glides down, wings level; on fire he shuts the throttle and dives */
    const D=e.dmg||null,vs0=p.vs||p.vstall;
    if(D&&(e.down||D.fire)){const r=new THREE.Vector3(1,0,0).applyQuaternion(q),u=new THREE.Vector3(0,1,0).applyQuaternion(q),bank=Math.atan2(r.y,u.y),want=D.fire&&!e.down?vs0*2.1:vs0*1.35;
      inp.throttle=0;inp.roll=Math.max(-1,Math.min(1,bank*2.5));inp.pitch=Math.abs(bank)<1.1?Math.max(-1,Math.min(alt<60?.5:.35,(p.speed-want)*.06)):0;M.mode='down';return {inp,shoot:false};}
    M.look-=dt;let looked=false;if(!(M.look>0)||!M.foe||M.foe.dead||M.foe.down){const was=M.foe;M.foe=pick(e);if(M.foe&&M.foe===M.quit&&M.quitT>0)M.foe=null;if(M.foe!==was)M.chased=0;M.look=.5+Math.random()*.5;looked=true;}
    /* a game's own rule: after chasing one enemy so long, he gives him up if he is still far off (persist: {after, range}) */
    if(e.persist&&M.foe){M.chased=(M.chased||0)+dt;if(M.chased>e.persist.after&&M.foe.p.pos.distanceTo(p.pos)>e.persist.range){M.quit=M.foe;M.quitT=e.persist.after;M.foe=null;M.chased=0;}}
    if(M.quitT>0)M.quitT-=dt;
    const foe=M.foe;let aim,dist=1e9,to=null;
    if(foe){to=foe.p.pos.clone().sub(p.pos);dist=to.length();const lead=foe.p.pos.clone().addScaledVector(fwdOf(foe.p.quat),foe.p.speed*Math.min(1.5,dist/e.mv)*(.7+.3*sa('lead')));aim=lead.sub(p.pos);   /* a green pilot aims too little ahead */
      /* (His fixed guns point where he flies, so his rounds' own share of his speed lies along his aim and this lead by the
         foe's whole velocity points nearly true: a little long, by his speed over the round's. The gunner's lead, below,
         is by relative velocity. The same was tried here, both as relative velocity and as the exact time of flight, and
         each upset the order of the three kinds of pilot that tests/flight.js holds (ace, veteran, novice), so it stays.) */
      /* is an enemy behind me and pointing at me? then break */
      let behind=false;for(const o of planes){if(!enemyOf(e,o)||o.still)continue;const t=o.p.pos.clone().sub(p.pos),d=t.length();if(d<600&&fwdOf(o.p.quat).dot(t.clone().multiplyScalar(-1/d))>.9&&f.dot(t)/d<-.2){behind=true;break;}}
      M.t-=dt;if(behind&&M.t<=0&&Math.random()<dt*(.35+4*sa('see'))){   /* a good pilot sees it sooner */M.mode='break';M.t=2+Math.random()*2;M.dir=Math.random()<.5?-1:1;}else if(M.t<=0)M.mode='chase';
      /* a game's own panic (panic: {chance(underFire) at each look about, time(underFire) seconds}): he breaks away, whoever is behind him */
      if(e.panic&&looked&&M.mode!=='break'&&Math.random()<e.panic.chance(behind)){M.mode='break';M.panicked=(M.panicked||0)+1;M.t=e.panic.time(behind);M.dir=Math.random()<.5?-1:1;}}
    else{M.mode='cruise';
      if(e.lead&&!e.lead.dead){/* keep my place on the leader: right, up and back of him, as he is turned */const L=e.lead.p,sl=e.slot||{x:30,y:0,z:30},yq=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.atan2(-fwdOf(L.quat).x,-fwdOf(L.quat).z));
        const spot=new THREE.Vector3(sl.x,sl.y,sl.z).applyQuaternion(yq).add(L.pos);aim=spot.clone().addScaledVector(fwdOf(L.quat),80).sub(p.pos);
        const along=spot.clone().sub(p.pos).dot(fwdOf(L.quat));inp.throttle=Math.max(.35,Math.min(1,L.throttle+along*.01));}
      else if(e.route&&e.route.length&&PLAN()&&e.route.some(w=>w.hold>0)){const g=PLAN().follow(e,dt);aim=g.aim;inp.throttle=g.throttle;}   /* a route with a waypoint held for a time */
      else if(e.route&&e.route.length){const w=e.route[Math.min(e.wp,e.route.length-1)],d=Math.hypot(w.x-p.pos.x,w.z-p.pos.z);if(d<350){if(e.wp<e.route.length-1)e.wp++;else if(e.loop)e.wp=0;else e.routeDone=true;}aim=w.clone().sub(p.pos);inp.throttle=.85;}
      else{/* nobody to fight and nowhere to go: wings level and a gentle climb */
        const r=new THREE.Vector3(1,0,0).applyQuaternion(q),u=new THREE.Vector3(0,1,0).applyQuaternion(q),bank=Math.atan2(r.y,u.y);inp.roll=Math.max(-1,Math.min(1,bank*2.5));
        inp.pitch=Math.abs(bank)<1.1?Math.max(-1,Math.min(1,((alt<300?.2:.05)-Math.asin(Math.max(-1,Math.min(1,f.y))))*3)):0;return {inp,shoot};}}
    /* the ground: too low, or going down so fast that it is seconds away, and the pilot levels out and climbs gently */
    const vs=p.vs||p.vstall,vy=p.vel&&p.vel.y!==undefined?p.vel.y:f.y*p.speed,down=vy<-1?alt/-vy:99;
    if(alt<200||down<7||(alt<450&&f.y<-.25))M.mode='climb';
    if(M.mode==='climb')aim=new THREE.Vector3(f.x,0,f.z).normalize().add(new THREE.Vector3(0,alt<120?.3:.18,0));
    /* a pilot short of speed does not point his nose far above the horizon after a higher enemy: he climbs to him */
    else if(M.mode==='chase'&&p.speed<vs*1.7){const h=Math.hypot(aim.x,aim.z),top=h*(p.speed<vs*1.3?.08:.3);if(aim.y>top)aim.y=top;}
    /* a balloon hangs where it is: passed, or come too close to bear on, he flies straight on and comes in at it again */
    if(foe&&foe.still&&M.mode!=='climb'&&M.mode!=='break'){const on=f.dot(to)/Math.max(1,dist);if(!M.out&&(dist<130||dist<600&&on<.6))M.out=true;if(M.out&&dist>1100)M.out=false;
      if(M.out){M.mode='chase';aim=new THREE.Vector3(f.x,0,f.z).normalize();aim.y=Math.max(-.1,Math.min(.15,(foe.p.pos.y-p.pos.y)*.002));}}else M.out=false;
    if(M.mode==='break'){const r=new THREE.Vector3(1,0,0).applyQuaternion(q);aim=r.multiplyScalar(M.dir).add(new THREE.Vector3(0,-.15,0));}
    /* badly hurt, he breaks off: away from his enemy and gently down for speed, and he does not shoot */
    const home=!!(D&&D.hurt&&foe&&M.mode!=='climb');if(home){M.mode='home';aim=new THREE.Vector3(p.pos.x-foe.p.pos.x,0,p.pos.z-foe.p.pos.z);if(aim.lengthSq()<1)aim.set(f.x,0,f.z);aim.normalize();aim.y=alt>500?-.08:.03;}
    const l=aim.clone().applyQuaternion(inv).normalize();   /* where the aim lies from the cockpit: x right, y up, -z ahead */
    const off=Math.atan2(Math.hypot(l.x,l.y),-l.z);
    /* bank so the aim is overhead, then pull; when nearly on it, small corrections */
    let rollTo=off>.12?Math.atan2(l.x,l.y):0;const up=new THREE.Vector3(0,1,0).applyQuaternion(q);
    if(off<=.12){const r=new THREE.Vector3(1,0,0).applyQuaternion(q);rollTo=Math.atan2(r.y,up.y);}   /* level the wings */
    inp.roll=Math.max(-1,Math.min(1,rollTo*1.6));inp.pitch=Math.max(-1,Math.min(1,(l.y*3+(off>.12&&Math.abs(rollTo)<.6?off*1.5:0))));
    inp.yaw=Math.max(-1,Math.min(1,-l.x*2));
    /* climbing away from the ground: wings level first, then the nose to a gentle climb */
    if(M.mode==='climb'){const r=new THREE.Vector3(1,0,0).applyQuaternion(q),bank=Math.atan2(r.y,up.y);inp.roll=Math.max(-1,Math.min(1,bank*2.5));inp.yaw=0;
      inp.pitch=Math.abs(bank)<1.1?Math.max(-1,Math.min(1,((alt<120?.3:.16)-Math.asin(Math.max(-1,Math.min(1,f.y))))*3)):0;}
    inp.pitch=Math.min(inp.pitch,.6+.4*sa('pull'));   /* and pulls harder */
    if(D){/* a shot-about wing is flown gently; near the speed his airframe stands he shuts the throttle and eases out of the dive */
      if((D.flight.shake||D.flight.liftL<.93||D.flight.liftR<.93)&&M.mode!=='climb')inp.pitch=Math.min(inp.pitch,.3);   /* (but not when the ground is near: then he pulls as he must) */
      const vne=D.limits.vne,ve=p.speed*airOf(p.pos.y);if(vne>0&&ve>vne*.88){inp.throttle=0;if(f.y<-.05){const r=new THREE.Vector3(1,0,0).applyQuaternion(q),bank=Math.atan2(r.y,up.y);inp.roll=Math.max(-1,Math.min(1,bank*2.5));inp.yaw=0;inp.pitch=Math.abs(bank)<1?.3:0;}}}
    /* short of speed he eases the stick, and stalled he lets go, levels the wings and lets the nose fall */
    if(p.speed<vs*1.5)inp.pitch=Math.min(inp.pitch,Math.max(-.15,(p.speed/vs-1.25)*4));
    if(p.speed<vs*1.2||p.stalled){inp.throttle=1;if(p.stalled||p.speed<vs*1.08){const r=new THREE.Vector3(1,0,0).applyQuaternion(q);inp.roll=Math.max(-1,Math.min(1,Math.atan2(r.y,up.y)*2));inp.yaw=0;inp.pitch=Math.min(inp.pitch,alt>60?-.2:0);}}
    if(foe&&!home){const ang=Math.acos(Math.max(-1,Math.min(1,f.dot(to)/dist)));
      /* bursts of about a second, then a pause; the aim wanders, less for a better pilot */
      M.rest-=dt;M.burst-=dt;if(M.burst<=0&&M.rest<=0&&M.mode==='chase'&&!M.out&&dist<470-190*sa('fire')&&ang<.095-.045*sa('fire')){M.burst=.6+Math.random()*.8;   /* the green pilot fires from too far and too wide */const w=.1*(1.2-sa('aim'));M.err.set((Math.random()-.5)*w,(Math.random()-.5)*w,(Math.random()-.5)*w);}
      if(M.burst>0){shoot=true;if(M.burst<=dt)M.rest=(1.2+Math.random()*1.5)*(1.4-.6*sa('fire'));
        for(const o of planes){if(o===e||o.dead||o.side!==e.side)continue;const w=o.p.pos.clone().sub(p.pos),along=w.dot(f);if(along>0&&along<dist+60&&w.lengthSq()-along*along<144){shoot=false;break;}}}}   /* not through a friend */
    return {inp,shoot};}
  /* a rear gunner: short bursts at the nearest enemy within 350 m and behind the wings, leading it a little */
  /* a ring-mounted gun (e.rear): its arc is the half behind the wings and above the tail (no shooting down through his own
     tail or forward through the propeller); it follows the nearest attacker in that arc within its range, so the model's
     ring can turn with it (mind.track, a direction in the world, or null). A better gunner waits less, fires longer bursts
     and spreads them less. */
  /* a bomber's turret (T, one of e.turrets) is the same gunner with a mind and an arc of his own */
  /* He sees, measures and aims from where he sits (seatOf: his ring or turret, R.at), not from the plane's middle: a
     bomber's tail turret is 13 m behind it, and aimed from the middle its rounds passed wide of anyone close in. (A plain
     yes-or-no gunner has no place of his own and keeps the middle.) */
  const seatOf=(e,R)=>R&&R.at?new THREE.Vector3(R.at[0],R.at[1],R.at[2]).applyQuaternion(e.p.quat).add(e.p.pos):e.p.pos;
  function gun(e,dt,T){const M=T||e.mind,R=T?T.rear:e.rear,seat=seatOf(e,R);M.gb-=dt;M.gr-=dt;const range=R?R.range:350;let best=null,bd=range;
    if(R&&M.gr>0&&M.gb<=0&&M.trackFoe&&!M.trackFoe.dead){best=M.trackFoe;bd=best.p.pos.distanceTo(seat);if(bd>range*1.2)best=null;}   /* resting between bursts, he keeps the gun on his man */
    if(!best){const f=fwdOf(e.p.quat),u=new THREE.Vector3(0,1,0).applyQuaternion(e.p.quat);
      for(const q of planes){if(!enemyOf(e,q)||q.still)continue;const t=q.p.pos.clone().sub(seat),d=t.length();if(d>=bd)continue;const fd=f.dot(t)/d;
        if(R&&R.arc){const ud=u.dot(t)/d;if(R.arc==='top'?ud<.08:R.arc==='tail'?fd>-.35:R.arc==='nose'?fd<.5:fd>=.2)continue;}   /* a turret keeps to its own arc */
        else{if(fd>=.2)continue;
        if(R&&u.dot(t)/d<-.35&&fd<-.5)continue;}bd=d;best=q;}}   /* low behind is under his own tail */
    M.trackFoe=best;
    if(!best){M.gb=0;M.track=null;return null;}
    const sk=Math.max(0,Math.min(1,e.skill)),sp=R?R.speed:820;
    /* the lead: his round leaves with his own plane's speed added to it (fireRear, fire), so what he must allow for is how
       the target moves against his own plane: its velocity less his. (Leading by the target's whole velocity sent every
       round wide of a pursuer keeping station off to one side or above.) */
    const at=best.p.pos.clone().addScaledVector(velOf(best.p).sub(velOf(e.p)),bd/sp*(R?.6+.4*sk:1)).sub(seat).normalize();M.track=at.clone();
    if(M.gr>0&&M.gb<=0)return null;
    if(M.gb<=0&&M.gr<=0){M.gb=R?.4+Math.random()*(.4+.6*sk):.5+Math.random()*.6;M.gr=M.gb+(R?(1.4-.8*sk):1)+Math.random()*1.5;}
    const w=.12*(1.2-e.skill);
    return at.add(new THREE.Vector3((Math.random()-.5)*w,(Math.random()-.5)*w,(Math.random()-.5)*w));}
  /* one round from the ring, from the gunner's cockpit */
  function fireRear(e,d,R0){const R=R0||e.rear,q=e.p.quat,f=d.clone().normalize(),at=seatOf(e,R).clone();
    const b={pos:at.addScaledVector(f,2),vel:f.clone().multiplyScalar(R.speed).addScaledVector(fwdOf(q),e.p.speed),life:2,from:e,dmg:R.dmg,tracer:(e.shots++%4)===0};b.start=b.pos.clone();
    b.vel.x+=(Math.random()-.5)*6;b.vel.y+=(Math.random()-.5)*6;b.vel.z+=(Math.random()-.5)*6;bullets.push(b);}
  /* damage from outside the fight's own rounds (a game's missile, a rule of its own). A plane with parts takes it on
     the part named, or on one chosen by the throw of a die; a plane with none loses so many of its hits (the old rule) */
  function hit(e,by,n,part){if(e.dead||e.invuln)return;if(by)by.hits++;
    if(e.dmg){after(e,by,part?e.dmg.hit(part,n||1):e.dmg.spread(n||1));return;}
    e.hp-=n||1;if(e.hp<=0)kill(e,by);}
  const meOf=()=>planes.find(q=>!q.ai&&!q.still)||null;
  /* the player's settings on his own plane, each step: the flight model, torque, his body, fuel; and the enemy's skill */
  function realism(e,dt,shoot){const S=REAL,p=e.p;if(!S||!RL())return shoot;
    if(e.ai){const me=meOf();if(o.realismSkill!==false&&me&&e.side!==me.side)e.skill=RL().skill(e.skill0,S);return shoot;}
    if(e.still)return shoot;RL().plane(p,S);
    if(e.crew){e.crew.step(dt,p.g,S);p.hands=e.crew.hands;}
    if(S.fuel==='unlimited'||o.ownFuel){e.fuel=1;p.dry=false;if(e.dmg)e.dmg.keepFuel=true;}
    else{if(e.dmg)e.dmg.keepFuel=false;if(!p.onGround||(p.power||0)>.05)e.fuel=Math.max(0,e.fuel-dt*(.25+.75*Math.max(0,Math.min(1,p.power||0)))/e.endurance);p.dry=e.fuel<=0;}
    e.invuln=S.vulnerable==='off';
    /* the guns: rounds and jams */
    const kinds=e.guns||[e.belt];let any=false,jam=true;
    for(const G of kinds){if(G.out)continue;const has=S.ammo==='unlimited'||o.ownAmmo||G.left>0,j=RL().jamStep(G,dt,!!shoot&&has,p.g,S,rnd);G.hold=!has||j;if(!G.hold)any=true;if(!j)jam=false;}
    e.jammed=jam&&kinds.some(G=>!G.out&&G.jam>0);return shoot&&any;}
  /* a computer pilot's hands for the player's own plane (an autopilot): what think() would do with him, as a stick with fire.
     His skills, route, lead and phase are read from his own entry, as any pilot's are; the caller sets them */
  function pilot(e,dt){const t=think(e||meOf(),dt);return Object.assign({},t.inp,{fire:!!t.shoot});}
  function step(dt,trigger,playerInput){T+=dt;
    for(const e of planes){if(e.dead&&!e.falling)continue;
      if(e.falling){/* down it goes, trailing smoke */e.p.quat.premultiply(new THREE.Quaternion().setFromAxisAngle(fwdOf(e.p.quat),dt*1.2));e.p.pos.addScaledVector(fwdOf(e.p.quat),e.p.speed*dt);e.p.pos.y-=(20+e.fall*25)*dt;e.fall+=dt;
        if(!o.noSmoke&&Math.random()<dt*20){const s=new THREE.Sprite(smokeMat.clone());if(e.still&&Math.random()<.5)s.material.color.setHex(0xff8a2a);s.position.copy(e.p.pos);s.scale.setScalar(e.still?12:6);scene.add(s);smoke.push({s,t:0});}
        if(e.p.pos.y<heightAt(e.p.pos.x,e.p.pos.z)+1){e.falling=false;if(e.model)e.model.visible=false;}
        if(e.model){e.model.position.copy(e.p.pos);e.model.quaternion.copy(e.p.quat);}continue;}
      e.cool-=dt;e.gcool-=dt;if(e.guns)for(const g of e.guns)g.cool-=dt;let shoot=false,inp=playerInput;
      if(e.still){if(e.model){e.model.position.copy(e.p.pos);e.model.quaternion.copy(e.p.quat);}continue;}
      if(e.ai){const t=think(e,dt);inp=t.inp;shoot=t.shoot;}else shoot=trigger;
      if(REAL)shoot=realism(e,dt,shoot);
      if(e.ai||!e.ownStep)e.p.step(dt,inp,heightAt);
      /* damage by part, each step: fire, leaks, the coolant, and what the load and the speed do to a hurt airframe */
      if(e.dmg&&!e.dead&&!e.invuln){const p=e.p,i2=inp||{};after(e,null,e.dmg.step(dt,{g:p.g,speed:(p.speed||0)*airOf(p.pos.y),stall:p.model?p.model.vs:p.vstall,throttle:i2.throttle,onGround:p.onGround}));if(e.dead)continue;}
      if(e.p.crashed&&!e.dead){e.dead=true;e.hp=0;if(e.model)e.model.visible=false;
        if(!e.counted){/* a plane with parts that was hurt (a fair share of it, badly enough to break off, or a part shot away) and then came down is his who hurt it */const by=e.dmg&&(e.dmg.share>.15||e.dmg.hurt||e.dmg.parts.some(q=>q.gone))?credit(e,e.lastBy||null):null;e.by=by;if(by&&!by.ai)kills++;e.counted=true;if(o.onKill)o.onKill(e,by);}}
      if(e.down||(e.dmg&&e.dmg.pilot.wound==='dead'))shoot=false;
      const spend=G=>{if(REAL&&!e.ai&&REAL.ammo!=='unlimited'&&!o.ownAmmo)G.left=Math.max(0,G.left-G.per);};
      if(shoot&&!e.dead&&e.guns){for(const g of e.guns)if(g.cool<=0&&!g.out&&!g.hold){fireGun(e,g,e.ai?e.mind.err:null);spend(g);g.cool=Math.max(g.cool+g.every,0);}}
      else if(shoot&&e.cool<=0&&!e.dead&&!e.noGuns&&!(e.belt&&e.belt.hold)){fire(e,e.ai?e.mind.err:null);if(e.belt)spend(e.belt);e.cool=.1;}
      const crewOut=i=>!!(e.dmg&&e.dmg.crew[i]&&e.dmg.crew[i].out)||e.down;
      if(e.gunner&&!e.dead&&!crewOut(0)&&(e.rear||e.gcool<=0)){const d=gun(e,dt);if(d&&e.gcool<=0){if(e.rear){fireRear(e,d);e.gcool=Math.max(e.gcool+e.rear.every,0);}else{fire(e,null,d);e.gcool=.1;}}}
      if(e.turrets&&!e.dead)for(let ti=0;ti<e.turrets.length;ti++){const T=e.turrets[ti];if(crewOut(ti)){T.track=null;continue;}T.cool-=dt;const d=gun(e,dt,T);if(d&&T.cool<=0){fireRear(e,d,T.rear);T.cool=Math.max(T.cool+T.rear.every,0);}}
      if(e.model){e.model.position.copy(e.p.pos);e.model.quaternion.copy(e.p.quat);}}
    /* bullets: a short step each frame, tested against each plane as a ball of 4 m */
    let n=0;for(let i=bullets.length-1;i>=0;i--){const b=bullets[i];b.life-=dt;const a=b.pos.clone();b.vel.y-=9.81*dt;b.pos.addScaledVector(b.vel,dt);
      let gone=b.life<=0||b.pos.y<heightAt(b.pos.x,b.pos.z);if(o.hitGround&&o.hitGround(a,b.pos,b.from))gone=true;
      if(!gone)for(const e of planes){if(e===b.from||e.dead)continue;const seg=b.pos.clone().sub(a),len=seg.length(),d=seg.clone().divideScalar(len||1),w=e.p.pos.clone().sub(a),t=Math.max(0,Math.min(len,w.dot(d))),c=a.clone().addScaledVector(d,t);
        if(e.invuln){if(c.distanceTo(e.p.pos)<e.radius){gone=true;break;}continue;}   /* Damage Off: the round stops, and does nothing */
        if(e.dmg){/* a plane with parts: the round's path in the plane's own axes, against its parts' boxes; it may pass through */
          if(c.distanceTo(e.p.pos)>=e.reach)continue;const inv=e.p.quat.clone().invert(),la=a.clone().sub(e.p.pos).applyQuaternion(inv),lb=b.pos.clone().sub(e.p.pos).applyQuaternion(inv);
          const r=e.dmg.shot([la.x,la.y,la.z],[lb.x,lb.y,lb.z],b.dmg||1,b.incendiary?{incendiary:true}:null);if(r){if(b.from)b.from.hits++;e.struck=r.part.id;after(e,b.from,r.events);gone=true;break;}continue;}
        if(c.distanceTo(e.p.pos)<e.radius){hit(e,b.from,b.dmg);gone=true;break;}}
      if(gone){bullets.splice(i,1);continue;}
      if(b.tracer&&n<MAX){/* a glowing streak 40 m long behind the round, never reaching back past the gun's muzzle */
        const back=Math.min(40,b.pos.distanceTo(b.start)),t0=b.pos.clone().addScaledVector(b.vel.clone().normalize(),-back);pos.set([t0.x,t0.y,t0.z,b.pos.x,b.pos.y,b.pos.z],n*6);hpos.set([b.pos.x,b.pos.y,b.pos.z],n*3);n++;}}
    tracerGeo.setDrawRange(0,n*2);tracerGeo.attributes.position.needsUpdate=true;headGeo.setDrawRange(0,n);headGeo.attributes.position.needsUpdate=true;
    for(let i=smoke.length-1;i>=0;i--){const s=smoke[i];s.t+=dt;s.s.scale.setScalar(6+s.t*8);s.s.material.opacity=Math.max(0,.6-s.t*.15);if(s.t>4){scene.remove(s.s);s.s.material.dispose();smoke.splice(i,1);}}
    /* two planes with parts that touch: each is struck on the side the other is on */
    if(!(REAL&&REAL.collisions==='off'))for(let i=0;i<planes.length;i++){const A=planes[i];if(!A.dmg||A.dead||A.still)continue;for(let j=i+1;j<planes.length;j++){const B=planes[j];if(!B.dmg||B.dead||B.still)continue;
        if(A.p.onGround&&B.p.onGround)continue;const d=A.p.pos.distanceTo(B.p.pos);if(d>(A.dmg.reach+B.dmg.reach)*.3||(A.bump>0&&B.bump>0))continue;A.bump=B.bump=1;
        for(const [X,Y] of [[A,B],[B,A]]){if(X.invuln)continue;const l=Y.p.pos.clone().sub(X.p.pos).applyQuaternion(X.p.quat.clone().invert());after(X,Y,X.dmg.burst([l.x,l.y,l.z],X.hp0*.5,4));}}
      if(A.bump>0)A.bump-=dt;}
    const me=planes.find(q=>!q.ai);if(me&&me.dead)over='lost';else{const foes=planes.filter(q=>me?q.side!==me.side:q.ai);if(foes.length&&foes.every(q=>(q.dead&&!q.falling)||q.down))over='won';}}   /* no enemies (free flight) is no win */
  function clear(){for(const s of smoke){scene.remove(s.s);s.s.material.dispose();}smoke.length=0;bullets.length=0;scene.remove(tracers);tracerGeo.dispose();scene.remove(heads);headGeo.dispose();heads.material.dispose();tracers.material.dispose();if(puffTex)puffTex.dispose();}
  return {addPlane,step,pilot,clear,planes,bullets,get kills(){return kills;},get over(){return over;},hit,burst,set onDamage(f){o.onDamage=f;},get onDamage(){return o.onDamage;},setGround(f){o.hitGround=f;},set onKill(f){o.onKill=f;},set credit(v){o.credit=v;},set noSmoke(v){o.noSmoke=!!v;},get onKill(){return o.onKill;},get realism(){return REAL;},set realism(v){REAL=v&&RL()?RL().normal(v):null;for(const e of planes){if(e.ai||e.still)continue;e.invuln=!!(REAL&&REAL.vulnerable==='off');if(!REAL){e.p.hands=1;e.p.dry=false;for(const G of e.guns||[e.belt])G.hold=false;}}},
    /* the ground a plane flies over for Collisions: with buildings on it, or bare when they are off */
    ground(withObjects,bare){return (x,z)=>REAL&&REAL.collisions==='off'&&bare?bare(x,z):withObjects(x,z);}};}
const api={create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyFight=api;
})(typeof window!=='undefined'?window:globalThis);
