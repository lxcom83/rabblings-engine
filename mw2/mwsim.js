/* Rabblings engine: MechWarrior 2, the fight itself: walking, turning, jumping, heat, weapons, damage and the other
   pilots. Our own code. Rules marked (game) were read from the DOS program; those marked (ours) are stand-ins where
   the original's way is not read yet. All numbers come from the ruleset (rulesets/mechwarrior2/).
   Nothing here draws or makes a sound: things that happen are told through `tell`.
   Time runs in the game's ticks, 182 to a second; lengths in its units, 100 to a metre (game). */
(function(root){
'use strict';
const req=typeof require==='function'?require:()=>null;
const F=root.MW2||req('./mw2.js'),W=root.MWWORLD||req('./mwworld.js'),G=root.MWGROUND||req('./mwground.js'),O=root.MWOBJ||req('./mwobj.js'),L=root.MWPILOT||req('./mwpilot.js'),V=root.MWMOVE||req('./mwmove.js');
const TICK=182,RAD=Math.PI/180,FULL=0x400;
const clamp=(v,a,b)=>v<a?a:v>b?b:v,wrap=a=>{a%=360;return a>180?a-360:a<-180?a+360:a;};
/* the program's smoothing: x moves toward its goal by (goal - x) x time / rate */
const ease=(x,goal,dt,rate)=>x+(goal-x)*Math.min(1,dt/rate);
/* how the game measures a length: the longest side and a quarter of the other two */
const span=v=>{const a=Math.abs(v[0]),b=Math.abs(v[1]),c=Math.abs(v[2]),m=Math.max(a,b,c);return m+(a+b+c-m)/4;};
/* a small repeatable random source, so a saved or tested fight goes the same way */
function dice(seed){let s=(seed>>>0)||1;const f=()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};f.get=()=>s;f.set=v=>{s=(v>>>0)||1;};return f;}

/* ---------- walking (game) ----------
   A walk cycle's keys each add to a joint. The gait number picks which run of keys plays: 0 walk (also turning on the spot), 1 run, 2 backwards;
   -1 lets the legs come to rest. Changing gait goes to the key that holds the same pose in the other run and carries on
   from the one after it, which is why the sums come out even. */
function Gait(anim,tasks){const ch=[];if(anim)for(const t of tasks){if(t.type!==3||!t.node||t.node.rep>0)continue;const c=anim.channels[+t.args[2]];if(c)ch.push({node:t.node,c,base:+t.args[0]||42,lead:+t.args[1]>127,at:-1,left:0,rest:0});}
  const lead=ch.find(c=>c.lead)||ch[0]||null,K=anim?anim.keys:[];const S={now:-1,want:-1,pace:0,ticks:lead?lead.base:42,running:false,step:0,ch};
  let seen=-1,beat=42;const pace=b=>S.pace===1?b+(b>>1):S.pace===3?b-(b>>2):b;
  S.tick=(dt,offs)=>{if(!lead)return;if(!S.running){if(S.want===-1&&S.now===-1)return;S.running=true;S.ticks=pace(lead.base);}
    /* every joint sees the same gait and pace within a step; the leading joint's news counts from the next one */
    seen=S.now;beat=S.ticks;
    for(const c of ch){let t=dt,guard=0;for(;;){const d=c.left>0?c.rest*Math.min(1,t/c.left):c.rest;const o=offs.get(c.node)||{r:[0,0,0],p:[0,0,0]};offs.set(c.node,o);(c.c.axis>2?o.r:o.p)[c.c.axis%3]+=d;c.rest-=d;const was=c.left;c.left-=t;if(c.at<0){c.at=0;c.left=0;if(c.lead)S.now=0;}
        if(c.left>0||++guard>4)break;t=was>0?Math.max(0,t-was):0;next(c);if(c.at<0)break;if(t<=0&&c.left>0)break;}}};
  function next(c){const i=c.at,k=K[i];if(!k){c.at=-1;return;}c.at=i+1;c.left=Math.max(c.left+beat,1);let jump=null;const f=k.flags;
    if(f&0x40&&k.gait[1]===S.want)jump=k.gait[1];if(f&0x80&&S.want!==-1&&S.want!==seen)jump=k.gait[1];if(f&0x100&&S.want===-1)jump=k.gait[2];
    let went=false;
    if(jump!=null){const d=seen<jump?1:-1;let j=i+d;while(j>=0&&j<K.length&&!(K[j].flags&1&&K[j].gait[0]===jump))j+=d;
      if(j>=0&&j<K.length){while(j<K.length&&!(K[j].flags&0x200&&K[j].gait[3]===seen))j++;if(j+1<K.length){c.at=j+1;went=true;}}}
    if(!went&&f&0xc){let loop=true;if(f&4)loop=k.gait.some(g=>g!==-1&&g===S.want);if(loop){let j=i-1;while(j>=0&&!(K[j].flags&2))j--;if(j>=0){c.at=j;}}}
    if(!went&&f&0x400||c.at>=K.length){c.at=-1;c.left=0;c.rest=0;if(c.lead&&S.want===-1){S.running=false;S.now=-1;}return;}
    c.rest+=c.c.add[c.at];if(c.lead){if(went)S.now=jump;const fl=K[c.at].flags;if(fl&0x10)S.step|=1;if(fl&0x800)S.step|=2;S.ticks=pace(c.base);}}
  /* a save holds where every joint is, so a mech goes on in the middle of the same step */
  S.save=offs=>[S.now,S.want,S.pace,S.ticks,S.running?1:0,S.step,seen,beat,ch.map(c=>{const o=offs.get(c.node);return [c.at,c.left,c.rest,o?[...o.r,...o.p]:null];})];
  S.load=(d,offs)=>{if(!Array.isArray(d)||!Array.isArray(d[8])||d[8].length!==ch.length)return;[S.now,S.want,S.pace,S.ticks,,S.step,seen,beat]=d;S.running=!!d[4];
    ch.forEach((c,i)=>{const [at,left,rest,o]=d[8][i];c.at=at;c.left=left;c.rest=rest;if(o)offs.set(c.node,{r:o.slice(0,3),p:o.slice(3,6)});});};
  return S;}

/* one load is so many salvos, counted missile by missile (game) */
const load=r=>r&&r.ammo>0?r.ammo*(r.salvo||1):0;
const PLAIN={h:0,n:[0,1,0]};
function create(prj,world,o){const R=o.rules,tell=o.tell||(()=>{}),move=V.create(world);move.step(0);const ground=o.ground||G.create(prj,world,{moving:move.nodes.map(m=>m.node)}),rnd=dice(o.seed||1995),lie=world.carpet&&ground.model&&ground.model(world.carpet.poly);if(lie){const w=[0,2].map(c=>{let a=1e9,b=-1e9;for(const q of lie.blocks)for(let i=c;i<q.pos.length;i+=3){a=Math.min(a,q.pos[i]);b=Math.max(b,q.pos[i]);}return b-a;});move.lay(Math.max(...w));}const level=o.level==null?1:Math.max(0,Math.min(2,o.level|0));const S={units:[],shots:[],time:0,ground,world,rules:R,player:null,over:null,score:{kills:0,hits:0,shots:0,mechs:0,vehicles:0,starMechs:0,starVehicles:0,mates:0}};
  const planet=world.planet||{},gravity=(planet.gravity||1)*R.move.gravity,climbing=(planet.limit>0?planet.limit:R.move.air)/R.move.air_share,grip=(planet.grip>0?planet.grip:R.move.grip)/65536,heatRate=world.planet?world.planet.temperature:0;
  const weapons=new Map(R.weapons.map(w=>[w.type,w])),bodies=new Map();
  function body(id){if(!bodies.has(id)){const u=W.unit(prj,id),geo=prj.get('MGEO',u.geo||''),kind=u.group?u.group.kind:0;
      /* aircraft (5) and dropships (8) keep their body at the height their geometry record gives (game) */
      let lift=0;if((kind===5||kind===8)&&geo&&geo.length>=4){lift=F.i32(geo,0);for(const n of u.nodes)if(n.parent&&!n.parent.parent){n.pos=[n.pos[0],lift,n.pos[2]];if(n.local)n.local[7]=lift;}}
      const fine=u.nodes.filter(n=>n.rep<=0);const spheres=[];for(const n of fine){const m=n.poly>=0&&ground.model(n.poly);if(!m)continue;const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];let any=false;for(const b of ground.fine(m)){if(b.faces.every(f=>f.ix.length<3))continue;any=true;for(let i=0;i<b.pos.length;i++){const c=i%3;lo[c]=Math.min(lo[c],b.pos[i]);hi[c]=Math.max(hi[c],b.pos[i]);}}
          if(any)spheres.push({n,c:[(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,(lo[2]+hi[2])/2],r:Math.hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])/2*.75});}
      const part=new Map();for(const [s,ids] of u.sections)for(const i of ids)part.set(i,s);
      const twist=geo&&geo.length>=24?F.i32(geo,20)/65536:90,girth=geo&&geo.length>=28?F.i32(geo,24):0;const ab=u.anim!=null?prj.get('ANIM',u.anim):null;let anim=null;try{anim=ab&&F.readAnim(ab);}catch(e){}
      let rest=0;{const eye=u.eye;if(eye)rest=W.world(eye)[7];}
      const top=fine.find(n=>n.parent&&!n.parent.parent);
      bodies.set(id,{u,hip:top||null,lift,fine,spheres,part,twist,anim,eye:rest,hipY:geo&&geo.length>=4?F.i32(geo,0):Math.max(150,...spheres.map(s=>s.r)),girth:girth||Math.max(150,...spheres.map(s=>s.r)),radius:Math.max(150,...spheres.map(s=>s.r))});}return bodies.get(id);}
  const other=(a,b)=>side(a)!==side(b),side=u=>u.star===0||!(world.stars[u.star]||{enemy:1}).enemy?0:1;
  /* ---------- making a mech ---------- */
  function add(g,i){const B=body(g.chassis),mb=g.own||prj.get('MEK',g.mek>=0?g.mek:g.mekName)||prj.get('MEK',g.mekName);if(!mb)throw new Error('The design '+g.mekName+' is not in the archive.');const m=o.design&&o.design(g,i)||F.readMek(mb);const mine=o.player===undefined?i===0:o.player===i;const s=world.start[g.star]||{pos:[0,0,0],heading:0};
    const D=R.damage,mult=mine?D.armour_player:side(g)===0?D.armour_friend[level]:D.armour_enemy[level];
    const mates=world.mechs.filter(x=>x.star===g.star),heads=mates.filter(x=>x.leader),lost=g.leader&&heads.length>1&&heads[heads.length-1]!==g,place=lost?mates.indexOf(g)+2:heads.length>1&&g.leader?0:mates.indexOf(g),star=world.stars[g.star]||{},form=world.formations[(star.formation||'').toLowerCase()]||[{x:0,z:0,heading:0}],f=form[place]||{x:place*1500,z:-place*1500,heading:0};
    /* the leader stands where his star starts, facing as that place does; the others keep the formation's distances from him, but face
       the formation's own way, whichever way the star does (game: read beside it in every mission) */
    const c=Math.cos(s.heading*RAD),n=Math.sin(s.heading*RAD),lead=form[0]||f,fx=place?f.x-lead.x:0,fz=place?f.z-lead.z:0,x=lost?fx:s.pos[0]+fx*c+fz*n,z=lost?fz:s.pos[2]-fx*n+fz*c;/* of two leaders the later one leads; the first is left near the middle of the world (game) */
    const u={i,g,B,mek:m,star:g.star,place,name:(g.pilot||g.chassisName||'').trim(),mine,side:side(g),x,z,y:0,heading:place?f.heading:s.heading,vy:0,vx:0,vz:0,speed:0,throttle:0,goal:0,twist:0,twistGoal:0,tilt:0,tiltGoal:0,turn:0,input:{turn:0,jump:null,fire:false},
      grounded:true,fuel:R.move.jet_ticks,heat:0,heatWas:0,rate:0,power:o.warm?0:2,powerAt:o.warm?0:R.heat.start_ticks+rnd()*R.heat.start_spread,startedAt:0,override:false,dead:false,gone:0,seen:false,inspected:new Set(),target:-1,nav:-1,mobility:1,legs:0,ejected:false,autoEject:false,lock:0,jetsOut:false,offs:new Map(),gait:Gait(B.anim,B.u.tasks),ai:{home:[x,z]},
      sections:m.sections.map(q=>({id:q.id,armour:q.armour*mult,armourMax:q.armour*mult,rear:q.rear*mult,rearMax:q.rear*mult,internal:q.internal,internalMax:q.internal,present:true,slots:q.slots.slice(),lost:false})),
      weapons:m.weapons.map(w=>({...w,rule:weapons.get(w.type),ready:0,left:0,nextShot:0,out:false,shots:0,gun:w.section==null?2:w.section})).filter(w=>w.rule),ammo:m.ammo.map(a=>{const w=m.weapons.find(w=>w.id===a.weapon);return {id:a.id,weapon:a.weapon,left:w?load(weapons.get(w.type)):0};}),group:[],chain:0,still:m.walk<=0||B.u.anim==null,masc:false};
    /* listed and picked in two columns, left arm, torso and leg, then right; what sits in the middle joins the shorter one (game) */
    {const part=w=>w.section==null?2:w.section,left=[],right=[],over=[],last=[],rows=R.view.weapon_rows;/* a column holds so many; what is over comes next, and what sits in the head or the middle comes last; both and goes to the right while there is room (game) */
      for(const w of u.weapons){const c=[3,5,7].includes(part(w))?left:[1,4,6].includes(part(w))?right:null;(!c?last:c.length<rows?c:over).push(w);}for(const w of [...over,...last])(right.length<rows?right:left).push(w);left.forEach(w=>{w.column=0;});right.forEach(w=>{w.column=1;});/* they are counted across: one from the left column, one from the right (game) */u.weapons=[];for(let i=0;i<Math.max(left.length,right.length);i++)for(const w of [left[i],right[i]])if(w)u.weapons.push(w);}
    for(const w of u.weapons){if(w.rule.ammo<0)w.shots=-1;else w.shots=u.ammo.filter(a=>a.weapon===w.id).reduce((n,a)=>n+a.left,0)||(m.ammo.length?0:load(w.rule));}
    m.masc=m.sections.some(q=>q.slots.some(x=>x>=5000&&x<5010));m.sinks0=m.sinks;m.jump0=m.jump;
    for(const q of u.sections)if(!q.internalMax){q.internal=q.internalMax=Math.max(4,Math.ceil(m.tons/10))*mult;}
    /* a body of the second kind, a boat or a cart, starts on the plain whatever the land there does (game) */
    /* whoever walks starts at the height of the place and drops to the floor below it (game) */
    u.y=s.pos[1];if(B.u.anim!=null){const k=B.u.group?B.u.group.kind:1,f=k===2?0:ground.under(u.x,u.z,u.y).h;if(u.y>f&&(k===1||k===4))u.grounded=false;else u.y=f;}
    /* a place in the formation can fall inside a hill: there he stands, on the plain below it (game) */
    u.factor=m.walk*R.move.speed_per_point/65536/(gravity/R.move.gravity||1);S.units.push(u);if(mine)S.player=u;return u;}
  world.mechs.forEach((g,i)=>{try{add(g,i);}catch(e){tell('note',{text:e.message});}});

  /* ---------- where every part is right now ---------- */
  function pose(u){if(u.poseAt===S.time)return u.pose;const map=new Map();const base=W.mul(W.move(u.x,u.y,u.z),W.turn([0,u.heading,0]));
    for(const n of u.B.fine){const up=n.parent?map.get(n.parent)||base:base;map.set(n,W.mul(up,joint(u,n)));}u.pose=map;u.poseAt=S.time;return map;}
  /* The cockpit is another model on the same joints, so the pilot's eye is the outer one's (game: every frame lines up). */
  function pit(u){const P=pose(u),map=new Map();for(const n of u.B.u.pit||[])map.set(n,P.get(n.first)||W.mul(map.get(n.parent)||W.mul(W.move(u.x,u.y,u.z),W.turn([0,u.heading,0])),joint(u,n)));return map;}
  /* a mech hangs from its hips, right over its place and as high as its geometry record says, whatever its model's own hip says (game: read beside it, seen in three chassis) */
  function joint(u,n){const k=n.first||n,o2=u.offs.get(k);let r=n.rot,p=n===u.B.hip?[0,u.B.hipY,0]:n.pos;if(o2){r=[r[0]+o2.r[0],r[1]+o2.r[1],r[2]+o2.r[2]];p=[p[0]+o2.p[0],p[1]+o2.p[1],p[2]+o2.p[2]];}
    if(k===u.B.u.turners[0])r=[r[0]-u.tilt,r[1]+u.twist,r[2]];return W.mul(W.mul(W.move(p[0],p[1],p[2]),W.turn(r)),W.size(n.scale));}
  function eye(u){const e=u.B.u.eye,m=e&&pose(u).get(e);return m?[m[3],m[7],m[11]]:[u.x,u.y+u.B.eye,u.z];}
  /* a compass bearing and a climb to a spot */
  const bearing=(a,b)=>Math.atan2(b[0]-a[0],b[2]-a[2])/RAD,climb=(a,b)=>Math.atan2(b[1]-a[1],Math.hypot(b[0]-a[0],b[2]-a[2]))/RAD;
  const dir=(h,t)=>[Math.sin(h*RAD)*Math.cos(t*RAD),Math.sin(t*RAD),Math.cos(h*RAD)*Math.cos(t*RAD)];
  /* the middle of a unit's body. A few (a door, a big turret, aircraft) have nothing at the usual height: they take the nearest part */
  const chest=u=>{if(u.mid===undefined){u.mid=null;const c=[u.x,u.y+u.B.eye*.8,u.z],P=pose(u);let best=-60,at=null;for(const q of u.B.spheres){const p=W.apply(P.get(q.n),q.c),d=Math.hypot(p[0]-c[0],p[1]-c[1],p[2]-c[2])-q.r;if(d<=-60){at=null;best=-1e9;break;}if(at==null||d<best){best=d;at=p;}}
      if(at){const a=-u.heading*RAD,x=at[0]-u.x,z=at[2]-u.z;u.mid=[x*Math.cos(a)+z*Math.sin(a),at[1]-u.y,z*Math.cos(a)-x*Math.sin(a)];}}
    if(!u.mid)return [u.x,u.y+u.B.eye*.8,u.z];const a=u.heading*RAD,m=u.mid;return [u.x+m[0]*Math.cos(a)+m[2]*Math.sin(a),u.y+m[1],u.z+m[2]*Math.cos(a)-m[0]*Math.sin(a)];},dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
  const spot=t=>{const g=world.targets[t],n=g&&(g.nodes[0]);if(!n)return null;const b=ground.boxes.filter(b=>b.target===t&&b.on);if(b.length)return [0,1,2].map(k=>(Math.min(...b.map(q=>q.lo[k]))+Math.max(...b.map(q=>q.hi[k])))/2);const m=W.world(n);return [m[3],m[7]+150,m[11]];};

  /* ---------- moving (game) ---------- */
  function drive(u,dt){u.met=0;for(let n=Math.max(1,Math.ceil(dt/R.move.frame)),k=0;k<n;k++)move1(u,dt/n);}
  function move1(u,dt){const M=R.move,down=u.power!==0;let goal=down||u.dead||u.still?0:u.goal;/* standing, he shuffles forward at an eighth of his speed while he turns (game) */if(!goal&&u.input.turn&&!down&&!u.dead&&!u.still)goal=.125;
    /* told to go the other way he first finishes the stride he is in, at full pace (game) */
    if(goal*u.throttle<0&&Math.abs(u.throttle)>0x20)u.throttle=-u.throttle;u.throttle=ease(u.throttle,goal*FULL,dt,M.ease_throttle*TICK);
    const back=u.throttle<0,late=u.gait.now>=0&&(u.gait.now===2)!==back,aft=late?!back:back;let want=Math.abs(u.throttle)<0x20?0:Math.abs(u.throttle)*(aft?-M.reverse:1)*u.factor*u.mobility;const jet=!!u.input.jump&&u.fuel>0&&u.mek.jump>0&&!u.jetsOut&&!down&&!u.dead;u.jetting=jet;
    if(u.masc&&!u.down&&!jet&&!u.air)want*=M.masc;u.speed=ease(u.speed||0,want,dt,M.ease_speed*TICK);if(u.masc&&!u.power&&!u.dead){u.mascFor=(u.mascFor||0)+dt;if(u.mascFor>TICK&&rnd()<dt/TICK/M.masc_fails){u.masc=false;u.mek.masc=false;u.heat+=R.heat.masc_fails;tell('masc',{unit:u});}}else u.mascFor=0;
    const lim=u.B.twist;u.twistGoal=lim>=360?u.twistGoal:clamp(u.twistGoal,-lim,lim);u.tiltGoal=clamp(u.tiltGoal,-M.tilt_down,M.tilt_up);const rate=(u.mine?M.ease_twist_player:M.ease_twist_other)*TICK;
    if(!down){u.twist=lim>=360?u.twist+wrap(u.twistGoal-u.twist)*Math.min(1,dt/rate):ease(u.twist,u.twistGoal,dt,rate);u.tilt=ease(u.tilt,u.tiltGoal,dt,rate);}
    /* on his jets a mech turns twice as fast; in the air without them not at all */
    u.turn=ease(u.turn,down||u.still||u.air&&!jet?0:clamp(u.input.turn,-1,1),dt,M.ease_turn*TICK);
    const slow=jet?M.jet_turn:Math.cos(Math.min(M.turn_slow_limit,Math.abs(u.speed)*65536/M.turn_slow)*RAD);u.heading=(u.heading+u.turn*M.turn_rate*slow*dt/TICK+360)%360;
    const fx=Math.sin(u.heading*RAD),fz=Math.cos(u.heading*RAD),lift=M.jet_lift*u.mek.jump/Math.max(1,u.mek.walk)/65536,g=gravity/65536;
    if(jet){u.fuel=Math.max(0,u.fuel-dt);if(u.input.jump&&!u.power)u.heat+=u.mek.jump*R.heat.jet_per_point/65536*dt;}
    else if(!u.input.jump||u.power||u.dead){/* the tank fills only while he keeps off the jets (game) */const tank=M.jet_ticks*(u.mek.jump0?u.mek.jump/u.mek.jump0:1);if(u.fuel<tank&&!u.jetsOut)u.fuel=Math.min(tank,u.fuel+dt*M.jet_recharge);}
    if(u.still&&!u.dead&&u.grounded&&!u.vx&&!u.vz)return gait(u,dt);
    /* one that stands and has nowhere to go stays as it is, also inside a hill or in another's way (game) */
    if(u.grounded&&!jet&&!u.dead&&!want&&Math.abs(u.speed)<1/16&&!u.vx&&!u.vz&&!(u.rammer>=0)){const f=ground.under(u.x,u.z,u.y);if(Math.abs(f.h-u.y)<1&&Math.abs(f.n[0]*fx+f.n[2]*fz)<=grip){u.speed=0;return gait(u,dt);}}
    /* on its feet a mech is pulled toward the speed it walks at; in the air it keeps its way; only jets that push it sideways also hold it back (game) */
    const ox=u.vx,oy=u.vy,oz=u.vz;
    if(u.grounded&&!jet){const k=dt/Math.max(M.foothold,dt);u.vx+=(fx*u.speed-u.vx)*k;u.vz+=(fz*u.speed-u.vz)*k;u.vy=0;}
    else{if(!jet)u.vy-=g*dt;
      else if(u.input.jump==='up'&&!u.input.turn){/* straight up: the thinner the air, the slower the climb */u.vy+=(lift-g)*dt;if(u.vy>0)u.vy/=1+Math.max(0,lift-g)/climbing*dt;}
      else{/* sideways, or turning: he only stops falling, and turning he is not pushed either */if(u.vy>0)u.vy=Math.max(0,u.vy-g*dt);else if(u.grounded)u.vy=0;const p=u.input.jump,s=p==='forward'?[fx,fz]:p==='back'?[-fx,-fz]:p==='right'?[fz,-fx]:p==='left'?[-fz,fx]:null;if(s&&!u.input.turn){const h=Math.hypot(u.vx,u.vz),V=M.jet_reach*FULL*u.factor;if(h>0&&lift>0&&V>0){const a=(lift-lift/(3*V))/(V*V-.75*V),b=(lift-a*V*V)/V,k=1/(1+Math.max(0,a*h+b)*dt);u.vx*=k;u.vz*=k;}u.vx+=s[0]*lift*dt;u.vz+=s[1]*lift*dt;}}}
    if(Math.abs(u.vx)<1/16)u.vx=0;if(Math.abs(u.vz)<1/16)u.vz=0;
    const hip=u.B.hipY,old=[u.x,u.y+hip,u.z];u.vy0=u.vy;const step=[(ox+u.vx)/2*dt,(oy+u.vy)/2*dt,(oz+u.vz)/2*dt],pace=Math.hypot(u.vx,u.vy,u.vz);
    /* one whose reactor is off meets nothing on his way down: he falls through to the floor and takes all of it (game) */
    let at=down&&!u.dead?{p:[old[0]+step[0],old[1]+step[1],old[2]+step[2]],hit:null}:meets(u,old,step,pace);if(at.hit){const two=meets(u,old,[at.p[0]-old[0],at.p[1]-old[1],at.p[2]-old[2]],pace);if(two.hit){if(two.hit!==at.hit)two.p=old;u.vx*=2;u.vy*=2;u.vz*=2;two.n=at.n;}else two.p=at.p;two.hit=at.hit;two.n=at.n;at=two;}
    u.rammer=-1;if(at.hit&&!(at.n&&at.n[1]>M.wall)){const v=at.hit.B?at.hit:null,fast=span([ox,u.vy0,oz]);u.met=v?1:2;
      if(v&&v.dead&&!v.mine)shatter(v);else{knock(u,v?span([ox-v.vx,u.vy0-v.vy,oz-v.vz]):fast,at.way||at.n,v,at.hit);if(v&&v.i>u.i)v.rammer=u.i;}
      if(!u.bump&&!(v&&v.dead)){u.bump=1;tell('bump',{unit:u,way:at.way||at.n,fast,by:v?'mech':at.hit.target>=0?'thing':'land'});}}
    else if(!at.hit)u.bump=0;
    u.x=at.p[0];u.z=at.p[2];/* aircraft and boats (kind 2) keep their height above the plain, whatever lies below them (game: seen over ZACK's ship) */const f=u.B.u.group&&u.B.u.group.kind===2?PLAIN:ground.under(u.x,u.z,at.p[1]);let feet=at.p[1]-hip-f.h;if(at.hit&&at.n&&at.n[1]>M.wall&&feet<1000&&feet>-10000)feet=-1;
    const was=u.grounded;u.air=feet>Math.max(1,hip);
    if(feet<=0){const v=-u.vy;u.y=f.h;u.vy=0;u.grounded=true;if(!was&&v>M.fall_heard)tell('land',{unit:u,hard:v});if(u.dead&&v>5.385)shatter(u);if(v>M.fall_safe&&!o.soft)for(const s of [6,7])hurt(u,s,(v-M.fall_safe)*M.fall_harm,null);
      const s=f.n[0]*fx+f.n[2]*fz;if(Math.abs(s)>grip&&!u.still)u.speed+=g*s*dt;}
    else{u.y=at.p[1]-hip;u.grounded=false;}
    gait(u,dt);}
  /* one stride: against another mech or a ball of energy he is set beside it and thrown back; at a wall he comes off it at a quarter of his way */
  function meets(u,a,d,pace){const p=[a[0]+d[0],a[1]+d[1],a[2]+d[2]],r=u.B.girth;
    for(const v of S.units){if(v===u||v.gone||v.dead)continue;const c=[v.x,v.y+v.B.hipY,v.z],q=[p[0]-c[0],p[1]-c[1],p[2]-c[2]],L=span(q),far=r+v.B.girth;if(L>=far&&u.rammer!==v.i)continue;const n=L?q.map(x=>x/L):[0,0,1],s=Math.max(1,span([u.vx-v.vx,u.vy-v.vy,u.vz-v.vz])/2);u.vx=n[0]*s;u.vy=n[1]*s;u.vz=n[2]*s;return {p:c.map((x,k)=>x+n[k]*far),hit:v,n:[n[0],0,n[2]],way:n};}
    const b=ground.push(p,r);if(b){const c=b.ball.at,q=[p[0]-c[0],p[1]-c[1],p[2]-c[2]],L=span(q),n=L?q.map(x=>x/L):[0,0,1];u.vx=u.vy=u.vz=0;return {p:c.map((x,k)=>x+n[k]*(b.ball.r+r)),hit:b,n:[n[0],0,n[2]],way:n};}
    const D=Math.hypot(...d);if(D<1e-6)return {p,hit:null};const e=d.map(x=>x/D),up=Math.abs(e[1]),ext=up*u.B.hipY+(1-up)*r,h=ground.line(a,[a[0]+e[0]*(D+ext),a[1]+e[1]*(D+ext),a[2]+e[2]*(D+ext)],true);if(!h)return {p,hit:null};
    const n=h.n,k=2*(n[0]*e[0]+n[1]*e[1]+n[2]*e[2]),f=[e[0]-k*n[0],e[1]-k*n[1],e[2]-k*n[2]],go=h.t*(D+ext)-ext,rest=Math.max(0,D-go)/4;u.vx=-f[0]*pace/4;u.vy=-f[1]*pace/4;u.vz=-f[2]*pace/4;
    return {p:[a[0]+e[0]*go+f[0]*rest,a[1]+e[1]*go+f[1]*rest,a[2]+e[2]*go+f[2]*rest],hit:h.box||h,n};}
  /* walking, running or backwards; turning on the spot is a slow walk; a mech going from one to another says so before its legs do (game) */
  function gait(u,dt){const g=u.gait,t=u.throttle,a=Math.abs(t),turning=!u.air&&a<=0x20&&Math.abs(u.turn)>.15;u.strain=u.power?0:a;
    if(!u.air&&a>0x20){g.want=a>=0x300?1:0;g.pace=a<0x100?1:a<0x300?2:3;if(t<0)g.want=2;if(g.now===2&&g.pace>2)g.pace=2;}else if(turning){g.want=0;g.pace=1;}else{g.want=-1;g.pace=0;}
    if(u.mine){const was=u.gaitWas==null?-2:u.gaitWas,on=g.now!==g.want;if(on?g.now!==was:was!==-2){const again=g.now===0&&was===2;tell('gait',{unit:u,from:again?0:g.now+1,to:again?1:g.want+1});}u.gaitWas=on?g.now:-2;}
    g.tick(dt,u.offs);if(g.step){if(g.now>=0)tell('step',{unit:u,foot:g.step});g.step=0;}}

  /* running into something: past a safe speed it costs armour on the side that struck (game) */
  /* u ran into something at v units a tick; `way`: from it toward him. A mech over his head weighs on it by its tons; what he lands on
     goes to both legs; else by the side it is on. Buildings take whole points of it too */
  function knock(u,v,way,who,what){const D=R.damage;if(o.soft||u.still||v<=D.knock_safe)return;const n=(v-D.knock_safe)/D.knock_share*D.knock_harm;
    if(way[1]<-D.knock_over)hurt(u,0,who&&who.mek.tons&&u.mek.tons?Math.max(n,4*n*who.mek.tons/u.mek.tons):n,null);
    else if(way[1]>R.move.wall){hurt(u,6,n/2,null);hurt(u,7,n/2,null);}
    else{const a=wrap(Math.atan2(-way[0],-way[2])/RAD-u.heading-u.twist),flank=Math.abs(a)>=45&&Math.abs(a)<=135;hurt(u,a>0?flank?4:1:flank?5:3,n,null);}
    if(!who&&what&&what.target>=0&&n>=1)breakThing(what.target,Math.floor(n),u);}

  /* ---------- heat (game: rates, warning, shutdown and restart; ours: what an explosion does) ---------- */
  /* how far apart, the way the game reckons it */
  const far3=(p,q)=>{const d=[0,1,2].map(k=>Math.abs(p[k]-q[k])).sort((a,b)=>b-a);return d[0]+(d[1]+d[2])/4;};
  /* what burns on the land warms a mech that comes near: most at its middle, nothing at twice its ball and the mech's own size. What stands on a ruin only burns once that is one (game) */
  const fires=[];for(const n of world.nodes){if((n.draw&0xf0)!==0x10||n.poly<0||!R.heat.fire)continue;const m=ground.model(n.poly);if(!m)continue;const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const b of m.blocks)b.pos.forEach((v,i)=>{const c=i%3;lo[c]=Math.min(lo[c],v);hi[c]=Math.max(hi[c],v);});if(hi[0]<lo[0])continue;
    const k=n.scale||[1,1,1],mid=lo.map((v,c)=>(v+hi[c])/2);let whole=-1,ruin=-1;for(let q=n;q;q=q.parent)world.targets.forEach((t,i)=>{if(t.nodes[0]===q)whole=i;else if(t.nodes[1]===q)ruin=i;});fires.push({n,mid,whole,ruin,at:W.apply(W.world(n),mid),r:2*Math.hypot(...lo.map((v,c)=>(hi[c]-v)/2*k[c]))});}S.fires=fires;
  function warm(u,dt){for(const f of fires){if(f.whole>=0&&things[f.whole].dead||f.ruin>=0&&!things[f.ruin].dead)continue;if(f.n.parent)f.at=W.apply(W.world(f.n),f.mid);const d=far3([u.x,u.y+u.B.hipY,u.z],f.at),reach=f.r+u.B.girth;if(d<reach)u.heat+=(f.r-d*f.r/reach)*R.heat.fire/65536*dt;}}
  function cool(u,dt){const H=R.heat,q=u.mine?H.sink_rate[level]:H.sink_rate_other,sink=(Array.isArray(q)?q[heatRate<-30?0:heatRate>50?2:1]:q)*u.mek.sinks/65536*(u.power?2:1);
    if(u.mine&&o.cool){u.heat=u.rate=0;return;}if(!u.power)u.heat+=Math.abs(u.throttle)*sink/0x2800*dt;
    u.heat=Math.max(0,u.heat-sink*dt);u.rate=ease(u.rate,(u.heat-u.heatWas)/Math.max(dt,.001),dt,60);u.heatWas=u.heat;if(!u.dead&&!(u.mine&&o.cool))warm(u,dt);
    if(u.power===0){if(u.heat>H.shutdown&&!u.override){if(!u.overheat){u.overheat=S.time;tell('overheat',{unit:u});}else if(S.time-u.overheat>H.shutdown_delay)power(u,false);}else{if(u.heat<=H.shutdown)u.overheat=0;if(u.heat<=H.warning)u.warned=0;}
      if(u.heat>H.warning&&!u.warned){u.warned=1;tell('hot',{unit:u});}
      if(u.heat>H.explode&&u.override&&rnd()<dt/TICK/H.explode_odds)cookOff(u);u.hotFor=0;}
    /* shut down and still past the end of the scale for ten seconds: something goes up (game) */
    else if(u.heat>H.explode){u.hotFor=(u.hotFor||0)+dt;if(u.hotFor>H.explode_after){u.hotFor=0;cookOff(u);}}else u.hotFor=0;
    if(u.power===0){}
    else if(u.power===1&&S.time>=u.powerAt&&u.auto&&u.heat<H.warning)power(u,true);
    else if(u.power===2&&S.time>=u.powerAt){u.power=0;tell('powered',{unit:u});}}
  /* the first load of ammunition found goes up; a mech with none goes up itself (game) */
  function cookOff(u){if(u.dead||u.mine&&o.unhurt)return;tell('burst',{unit:u});for(let s=0;s<8;s++){const id=u.sections[s].slots.find(x=>x>=10000);if(id&&!u.sections[s].lost){explode(u,s,id,null);return;}}lose(u,2,null);}
  /* the pilot blows up his own mech (game) */
  S.scuttle=u=>{if(u.dead||u.mine&&o.unhurt)return false;lose(u,2,null);return true;};
  function power(u,on){if(u.dead)return;const H=R.heat;if(on){if(u.power!==1)return;u.power=2;u.startedAt=S.time;u.powerAt=S.time+H.start_ticks+rnd()*H.start_spread;tell('starting',{unit:u});}else if(u.power===0){u.power=1;u.turned=S.time;u.overheat=0;u.powerAt=S.time+H.restart_ticks;u.auto=!u.byHand;u.byHand=false;tell('shutdown',{unit:u});}}

  /* ---------- weapons (game: every number of theirs, one shot after another; ours: aiming spread and homing) ---------- */
  function shoot(u,w,aim){const r=w.rule;if(r.guard||w.out||w.ready>S.time||w.left||!w.shots||u.power||u.dead)return false;
    w.left=r.salvo;w.nextShot=S.time+r.between;/* the first shot too comes only after that pause (game) */w.aim=aim;w.locked=r.lock&&u.lock>=R.weapons_rules.lock_ticks&&(u.mine?u.target:u.ai.tgt)>=0;tell('fire',{unit:u,weapon:w});return true;}
  function volley(u){for(const w of u.weapons){if(w.rule.guard)continue;while(w.left>0&&S.time>=w.nextShot){if(w.out||u.dead){w.left=0;break;}if(w.shots===0){w.left=0;break;}if(w.shots>0&&!(u.mine&&o.endless)){w.shots--;const bin=u.ammo.find(a=>a.weapon===w.id&&a.left>0);if(bin)bin.left--;}if(w.left===w.rule.salvo)tell('salvo',{unit:u,weapon:w});w.left--;w.nextShot+=w.rule.between;u.heat+=w.rule.heat;w.ready=S.time+w.rule.recycle;launch(u,w);}}}
  /* a weapon that stands guard (game, the expansion's anti-missile system): it fires by itself once a missile of the other side is near and
     coming on. Every round takes one to five shots of its load; each missile it aims at either gets past it for good or is stopped at some
     distance drawn by lot, close in for certain */
  const A_=R.guard||{};
  function threats(u,f){const from=[u.x,u.y+u.B.hipY,u.z];for(const s of S.shots){if(s.done||!(A_.stops||[]).includes(s.rule.shot)||!other(s.unit,u))continue;const d=[0,1,2].map(k=>from[k]-s.at[k]),far=span(d);if(far<=A_.within&&f(s,far,d[0]*s.v[0]+d[1]*s.v[1]+d[2]*s.v[2]>0))return true;}return false;}
  function guard(u){for(const w of u.weapons){const r=w.rule;if(!r.guard||w.off||w.out||!w.shots||u.power||u.dead)continue;
      if(!w.left&&w.ready<=S.time&&threats(u,(s,far,on)=>on)){w.left=r.salvo;w.nextShot=S.time+r.between;tell('salvo',{unit:u,weapon:w});}
      while(w.left>0&&S.time>=w.nextShot){w.nextShot+=r.between;w.ready=S.time+r.recycle;const n=Math.min(w.left,1+Math.floor(rnd()*A_.round));w.left-=n;if(!(u.mine&&o.endless)&&w.shots>0){let k=Math.min(n,w.shots);w.shots-=k;for(const a of u.ammo)if(a.weapon===w.id&&k>0){const q=Math.min(k,a.left);a.left-=q;k-=q;}}
        threats(u,(s,far,on)=>{if(s.stop==null){const over=far-A_.sure;if(over>0&&!on)return false;s.stop=over<=0||rnd()*100>=A_.odds?0:over<100?A_.sure:A_.sure+Math.floor(rnd()*100)*Math.floor(over/100);}
          if(s.stop>0&&far<=s.stop){s.done=true;S.boom(s.rule.burst===F_.chips?-1:s.rule.burst,s.at.slice(),0);tell('stopped',{shot:s,unit:u});}return false;});
        if(!w.shots)w.left=0;}}}
  /* on or off at a key; says how it stands, or nothing where there is none */
  S.guard=u=>{let on=null;for(const w of u.weapons)if(w.rule.guard&&!w.out&&w.shots){w.off=!w.off;on=!w.off;}return on;};
  /* a target held within a weapon's reach and near the middle of the sight for two seconds is locked; lost for as long, it is lost (game) */
  function locking(u,dt){const Q=R.weapons_rules,t=u.mine?u.target:u.ai.tgt,g=t>=0?goalOf(t):null,racks=u.weapons.filter(w=>w.rule.lock&&!w.out&&w.shots);if(!g||!racks.length||u.lockOn!==t){u.lock=0;u.lockOn=t==null?-1:t;if(!g||!racks.length||!marked(t))return;}
    /* whoever carries a beacon is locked at once, near or far (game, the expansion) */
    if(marked(t)){if(u.lock<Q.lock_ticks&&u.mine)tell('locked',{unit:u});u.lock=2*Q.lock_ticks;return;}
    const e=eye(u),d=Math.hypot(g[0]-e[0],g[1]-e[1],g[2]-e[2]),held=racks.some(w=>d>=(w.rule.arc||0)&&d<=w.rule.range)&&Math.abs(wrap(bearing(e,g)-u.heading-u.twist))<Q.lock_angle&&Math.abs(climb(e,g)-sight(u))<Q.lock_angle;
    const was=u.lock>=Q.lock_ticks;if(held){u.lock=Math.min(2*Q.lock_ticks,u.lock+dt);if(was)u.lock=2*Q.lock_ticks;}else u.lock=Math.max(0,u.lock-dt);if(!was&&u.lock>=Q.lock_ticks){if(u.mine)tell('locked',{unit:u});}else if(was&&u.lock<Q.lock_ticks)u.lock=0;}
  const marked=i=>i>=0&&i<10000&&!!S.units[i].marked;
  /* the nozzles of his jets are the last two of the places his guns are named by (game) */
  S.nozzles=u=>u.B.u.guns.filter(g=>(g.section===6||g.section===7)&&g.node).sort((a,b)=>a.section-b.section).map(g=>pose(u).get(g.node)).filter(Boolean).map(m=>[m[3],m[7],m[11]]);
  const gunOf=(u,w)=>{const g=u.B.u.guns.find(g=>g.section===w.gun&&g.node&&g.node.rep<=0)||u.B.u.guns.find(g=>g.node&&g.node.rep<=0);return g&&pose(u).get(g.node)||null;};
  function gunAt(u,w){const m=gunOf(u,w);return m?[m[3],m[7],m[11]]:eye(u);}
  /* the sight slides down the glass by as much as the body tilts, so the guns point twice as far down (measured in the original) */
  const sight=u=>2*u.tilt;
  /* lengths as the game takes them: the longest side and a quarter of the other two */
  const rough=d=>{const q=d.map(Math.abs),m=Math.max(...q);return m+(q[0]+q[1]+q[2]-m)/4;};
  /* the guns meet as far off as the mech or target the sight rests on; with nothing there the distance drifts back to 500 metres (game) */
  function meeting(u,e,d){const Q=R.weapons_rules,m=u.meet||(u.meet=[Q.meet_rest,-1e9,Q.meet_rest,-1e9]),k=rough(d),far=Q.meet_far/k,h=first(u,e,[e[0]+d[0]*far,e[1]+d[1]*far,e[2]+d[2]*far]);
    m[0]=ease(m[0],Q.meet_rest,S.time-m[1],Q.meet_drift*TICK);m[1]=S.time;if(h&&(h.unit||h.box&&h.box.target>=0))m[0]=Math.max(Q.meet_near,h.t*Q.meet_far);m[2]=ease(m[2],m[0],S.time-m[3],Q.meet_ease*TICK);m[3]=S.time;const L=m[2]/k;return {at:[e[0]+d[0]*L,e[1]+d[1]*L,e[2]+d[2]*L],hit:h,dist:L};}
  const aimPoint=u=>meeting(u,eye(u),dir(u.heading+u.twist,sight(u)));
  function launch(u,w){const r=w.rule,from=gunAt(u,w),to=aimPoint(u).at;
    const L=rough([to[0]-from[0],to[1]-from[1],to[2]-from[2]])||1,d=[(to[0]-from[0])/L,(to[1]-from[1])/L,(to[2]-from[2])/L];
    /* missiles leave side by side, up to a metre off the middle, and fly on level with one another (game) */
    if(r.shot===3||r.shot===4){const off=Math.floor(rnd()*200)-100,[x,y,z]=d,k=rough([-z,0,x])||1,px=-z/k,pz=x/k;from[0]+=off*(px+y*pz);from[1]+=off*(z*px+x*pz);from[2]+=off*(pz-y*px);}
    const shot={at:from,v:d.map(v=>v*r.speed),left:r.life,unit:u,w,rule:r,home:w.locked?(u.mine?u.target:u.ai.tgt):-1,id:S.nextShot=(S.nextShot||0)+1,fresh:true};S.shots.push(shot);if(u.mine)S.score.shots++;tell('shot',{shot,gun:gunOf(u,w)});{const v=S.units[u.mine?u.target:u.ai.tgt];if(v&&v!==u&&S.other(u,v))pilots.warned(v,u,w);}}
  /* the first mech, building or ground on a line */
  function first(me,a,b){let best=ground.ray(a,b);const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],L2=d[0]*d[0]+d[1]*d[1]+d[2]*d[2]||1;
    for(const v of S.units){if(v===me||v.gone)continue;const c=chest(v),far=v.B.eye+v.B.radius+400,t0=clamp(((c[0]-a[0])*d[0]+(c[1]-a[1])*d[1]+(c[2]-a[2])*d[2])/L2,0,1);if(Math.hypot(a[0]+d[0]*t0-c[0],a[1]+d[1]*t0-c[1],a[2]+d[2]*t0-c[2])>far)continue;
      const P=pose(v),T=torn(v);for(const s of v.B.spheres){const part=v.B.part.get(s.n.id);if(T.has(s.n))continue;const m=P.get(s.n),q=W.apply(m,s.c),t=clamp(((q[0]-a[0])*d[0]+(q[1]-a[1])*d[1]+(q[2]-a[2])*d[2])/L2,0,1),off=Math.hypot(a[0]+d[0]*t-q[0],a[1]+d[1]*t-q[1],a[2]+d[2]*t-q[2]);
        if(off<s.r){const te=Math.max(0,t-Math.sqrt(s.r*s.r-off*off)/Math.sqrt(L2));if(!best||te<best.t)best={t:te,unit:v,part:part==null?2:part,node:s.n,score:off/s.r};}}}
    return best;}
  function fly(dt){for(const s of S.shots){if(s.done)continue;
      /* a homing shot is pushed toward its target by the difference between that way and its own (game) */
      if(s.home>=0){const t=goalOf(s.home);if(!t)s.home=-1;else{const L=Math.hypot(t[0]-s.at[0],t[1]-s.at[1],t[2]-s.at[2])||1,q=Math.hypot(...s.v)||1,k=R.weapons_rules.homing*dt,soft=s.rule.steer==='soft'?Math.min(1,dt/R.weapons_rules.homing_soft):1,p=s.push||(s.push=[0,0,0]);for(let c=0;c<3;c++){p[c]+=((t[c]-s.at[c])/L-s.v[c]/q-p[c])*soft;s.v[c]+=p[c]*k;}}}
      if(s.rule.drop&&s.home<0)s.v[1]-=R.move.gravity/65536*s.rule.drop*dt;const step=Math.min(dt,s.left),b=[s.at[0]+s.v[0]*step,s.at[1]+s.v[1]*step,s.at[2]+s.v[2]*step],hits=first(s.unit,s.at,b);s.was=s.at;s.fresh=false;
      /* the bare plain is no object: a shot that has met nothing and ended below both 0 and the ground there bursts on that ground (game) */
      let h=hits;if(!h&&b[1]<0){const y=ground.under(b[0],b[2],b[1]).h;if(y>b[1]){h={t:1,n:[0,1,0],box:null};b[1]=y;}}
      if(h){const at=[0,1,2].map(c=>s.at[c]+(b[c]-s.at[c])*h.t);s.at=at;s.done=true;const v=h.unit;if(s.unit.mine&&(v&&other(v,s.unit)||h.box&&h.box.target>=0))S.score.hits++;tell('hit',{shot:s,at,unit:v||null,box:h.box||null,section:h.section!=null?h.section:h.part!=null?h.part:-1});struck(s,at,v,h);
        if(v){const back=v.sections[h.part].rearMax>0&&Math.abs(wrap(Math.atan2(s.v[0],s.v[2])/RAD-v.heading))<90;if(s.rule.burn)v.heat+=s.rule.burn;if(s.rule.marks)v.marked=true;hurt(v,h.part,s.rule.damage,s.unit,back);}else if(h.box&&h.box.target>=0)breakThing(h.box.target,s.rule.damage,s.unit);}
      else{s.at=b;s.left-=step;if(s.left<=0){s.done=true;tell('spent',{shot:s});}}}
    S.shots=S.shots.filter(s=>!s.done);}
  /* ---------- blasts (game) ----------
     The world file keeps so many places for each kind; one is taken for as long as the kind lasts. When all are taken, or
     several of a kind stand close together, the next one is neither seen nor heard, and does nothing. The bigger kinds wear
     down every part of all mechs within reach for as long as they last. */
  const F_=R.effects,room={};for(const b of world.blasts.values()){(room[b.sound]=room[b.sound]||[]).push(ballOf(b.node));}S.blasts=[];
  /* the ball round a place's own picture; 0 where it has none */
  function ballOf(n){const m=n&&n.poly>=0&&ground.model(n.poly);if(!m)return 0;const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const b of m.blocks)b.pos.forEach((v,i)=>{lo[i%3]=Math.min(lo[i%3],v);hi[i%3]=Math.max(hi[i%3],v);});return hi[0]<lo[0]?0:Math.hypot(...lo.map((v,k)=>(hi[k]-v)/2))*(n.scale?n.scale[0]:1);}
  const of=(m,g)=>(m||{})['group_'+g];
  S.boom=(g,at,chips,on,node)=>{let b=null;if(g>=0){const L=S.blasts.filter(b=>b.g===g),all=room[g]||[],free=all.findIndex((x,i)=>!L.some(b=>b.place===i));if(free<0||!(F_.crowd||[]).includes(g)&&L.filter(b=>far3(b.at,at)<F_.apart).length>=F_.most)return false;
      b={g,at:at.slice(),left:of(F_.life,g)||0,place:free,size:of(F_.reach,g)?all[free]||of(F_.reach,g):0,age:0};
      if(on&&(F_.sticks||[]).includes(g)){b.on=on.i;b.node=node||null;b.off=[0,0,0];const a=-on.heading*RAD,x=at[0]-on.x,z=at[2]-on.z;b.off=[x*Math.cos(a)+z*Math.sin(a),at[1]-on.y,z*Math.cos(a)-x*Math.sin(a)];carry(b);}S.blasts.push(b);}
    tell('boom',{group:g,at:b?b.at:at,chips:chips||0});return true;};
  /* what is seen depends on what was hit: the ground, a thing, a mech, or the pilot's own body (game) */
  function struck(s,at,v,h){if(!F_)return;const g=s.rule.burst,H=of(F_.hits,g)||{},own=v&&v.mine&&h.part>=0&&h.part<4,what=v?(own&&H.own!=null?'own':'unit'):h.box&&h.box.target>=0?'thing':'ground';
    const n=g===F_.chips?(v?s.rule.type===7?16:4:what==='thing'?4:8):H.chips||0;S.boom(g===F_.chips||g<0?-1:H[what]!=null?H[what]:g,at,n,v,h.node);}
  /* what sticks to a mech sits on the joint of the part it hit, and goes with it (game) */
  function carry(b){const u=S.units[b.on],m=b.node&&pose(u).get(b.node);if(m){b.at[0]=m[3];b.at[1]=m[7];b.at[2]=m[11];return;}const a=u.heading*RAD,f=b.off;b.at[0]=u.x+f[0]*Math.cos(a)+f[2]*Math.sin(a);b.at[1]=u.y+f[1];b.at[2]=u.z+f[2]*Math.cos(a)-f[0]*Math.sin(a);}
  let burnt=0;
  function burn(dt){
    /* a dead mech burns for ten seconds: a blast here and there, or chips (game) */
    const far=()=>(rnd()+rnd()+rnd()-1.5)*1024;for(const u of S.units)if(u.dead&&!u.gone&&S.time-u.diedAt<R.damage.wreck_ticks&&rnd()<F_.burn_chance*20*dt/TICK){const at=[u.x+far(),u.y+u.B.hipY,u.z+far()];if(rnd()<F_.burn_share)S.boom(F_.burn,at);else S.boom(-1,at,4);}
    /* the harm is done a few times a second, as at the pace the original ran at: every time may break something in an open part (the pace is ours) */
    /* the smoke of the jets (game) */
    if(F_.jet!=null)for(const u of S.units)if(u.jetting&&!u.gone)for(const p of S.nozzles(u))S.boom(F_.jet,p);
    for(const b of S.blasts)if(b.on!=null)carry(b);
    burnt+=dt;const t=burnt;if(t<R.damage.splash_every)return;burnt=0;
    for(const b of S.blasts){
      const grow=of(F_.grows,b.g),r=grow?grow*b.age:b.size,much=of(F_.power,b.g),power=much==null?R.damage.splash:much/65536,hot=(of(F_.heats,b.g)||0)/65536,long=Math.min(t,b.left);b.left-=t;b.age+=t;if(!r)continue;
      for(const u of S.units)if(!u.gone&&far3([u.x,u.y+u.B.hipY,u.z],b.at)<r+u.B.girth){const n=power*(u.dead?2:1)*long;for(let k=0;k<8;k++)hurt(u,k,k?n:n/4,null);if(hot)u.heat+=hot*long;}
      /* things lose whole points, picture by picture: only the strongest blasts reach one (game) */
      const whole=Math.round(power*R.move.frame);if(whole>0)things.forEach((q,i)=>{if(q.dead)return;const m=S.markOf(10000+i);if(m&&far3(m.at,b.at)<r+m.size)breakThing(i,whole*long/R.move.frame,null);});}
    S.blasts=S.blasts.filter(b=>b.left>0);}
  /* ---------- damage (game: armour then structure, critical hits and what each part's loss does, the armour multipliers) ----------
     Armour goes first, then structure. Every hit that reaches the structure rolls for critical hits: each may break one
     thing carried in that part, or now and then the whole part. */
  /* a fallen mech can still be shot to pieces (game) */
  function hurt(u,s,n,by,back){if(u.gone)return;if(by&&!u.dead){u.lastHit={by,at:S.time};if(by.mine)by.hitting=u.i;}const D=R.damage;if(u.mine&&o.unhurt)return;
    if(s===2&&rnd()<D.side_share)s=1;   /* half the hits on the middle land on the right side, even when that is burnt out and they are wasted (game) */
    const q=u.sections[s];if(q.lost)return;   /* what is shot off or burnt out takes no more (game) */
    const k=back&&q.rearMax?'rear':'armour';const a=Math.min(q[k],n);q[k]-=a;n-=a;if(n<=0){tell('hurt',{unit:u,section:s,by});return;}if(!q.open){q.open=true;tell('breach',{unit:u,section:s,by});}q.internal-=n;tell('hurt',{unit:u,section:s,by,deep:true});
    if(q.internal<=0){lose(u,s,by);return;}
    for(let i=0;Math.floor(rnd()*5)>i&&!u.dead&&!q.lost;i++){const roll=Math.floor(rnd()*100);if(roll>=D.critical_percent||!q.slots.some(x=>x>0))continue;if(roll===D.critical_whole){lose(u,s,by);break;}critical(u,s,by);}}
  const slow=u=>{if(u.mobility>0)u.mobility=Math.max(R.damage.slowest,u.mobility-R.damage.slowed);};
  const flicker=(u,odds)=>{u.broken=(u.broken||new Array(24).fill(0)).map(x=>x||(rnd()<odds?1:0));};
  function critical(u,s,by){const D=R.damage,q=u.sections[s];let id=0;for(let k=0;k<20&&!id;k++){const free=q.slots.filter(x=>x>0&&x<8000||x>=10000);if(!free.length)return;id=free[Math.floor(rnd()*free.length)];}breakSlot(u,s,id,by);}
  function breakSlot(u,s,id,by){const D=R.damage,q=u.sections[s],say=(what,name)=>tell('critical',{unit:u,what,name});
    if(id>=10000){explode(u,s,id,by);return;}
    if(id<5000){q.slots=q.slots.map(x=>x===id?-id:x);const w=u.weapons.find(w=>w.id===id);if(w&&!w.out){w.out=true;say('weapon',w.rule.name);}return;}
    const at=q.slots.indexOf(id);if(at>=0)q.slots[at]=-id;const k=id-id%10;
    if(k===5000){u.mek.masc=false;u.masc=false;say('masc');}
    else if(k===5300||k===5350||k===5400||k===5450){flicker(u,D.flicker);say('arm');}
    else if(k===5500||k===5550||k===5600||k===5650){slow(u);say('leg');}
    else if(k===5700){flicker(u,D.flicker_sensors);say('sensors');}
    else if(k===5750){say('cockpit');die(u,by);}
    else if(k===5800){slow(u);u.jetsOut=true;u.fuel=0;say('gyro');}
    else if(k===5850){slow(u);say('engine');}
    else if(k===5900){say('life');if(hostile)die(u,by);}
    else if(k>=6000&&k<7000){u.mek.sinks=Math.max(0,u.mek.sinks-1);say('sink');}
    else if(k>=7000&&k<8000){const n=u.mek.jump;u.mek.jump=Math.max(0,n-1);u.fuel*=n?u.mek.jump/n:0;if(!u.mek.jump)u.jetsOut=true;say('jets');}}
  /* a load of ammunition goes up: what was left of it comes off the structure of that part (game) */
  function explode(u,s,id,by){const q=u.sections[s];q.slots=q.slots.map(x=>x===id?-id:x);const i=u.ammo.findIndex(a=>a.id===id),load=i>=0?u.ammo[i]:null,w=load&&u.weapons.find(w=>w.id===load.weapon);if(!w||load.left<=0)return;
    const n=load.left;u.ammo.splice(i,1);w.shots=Math.max(0,w.shots-n);tell('critical',{unit:u,what:'ammunition',name:w.rule.name,section:s});if(F_)S.boom(F_.ammunition,jointAt(u,s));q.internal-=n*w.rule.damage;if(q.internal<=0)lose(u,s,by);
    if(!u.dead&&(!u.mine||u.autoEject)&&!u.still)eject(u,by);}
  /* the pilot leaves: the mech is lost. In poison air or none he does not live (game) */
  const hostile=!!(world.planet&&world.planet.air===false);
  function eject(u,by){if(u.dead||u.ejected)return;if(u.mine&&hostile){tell('noair',{unit:u});die(u,by);return;}u.ejected=true;tell('eject',{unit:u});die(u,by);}
  /* the joints that are gone with the lost sections: each with all that hangs on it. A side torso stays where it is, burnt out, and only its arm comes off; the middle takes everything along (game) */
  function torn(u){const key=u.sections.map(q=>q.lost?1:0).join('');if(u.tornKey===key)return u.torn;const out=new Set(),off=new Set();
    for(const n of u.B.fine){const p=u.B.part.get(n.id);if(p!=null&&p>=0&&p!==1&&p!==3&&u.sections[p].lost)off.add(n);}
    for(const n of u.B.u.nodes)for(let k=n;k;k=k.parent)if(off.has(k)){out.add(n);break;}
    u.tornKey=key;u.torn=out;return out;}
  /* where a section sits, or the middle when it has no joint of its own */
  function jointAt(u,s){const P=pose(u),f=k=>u.B.fine.find(n=>u.B.part.get(n.id)===k&&P.get(n)),n=f(s)||f(2),m=n&&P.get(n);return m?W.apply(m,[0,0,0]):[u.x,u.y+u.B.hipY,u.z];}
  function lose(u,s,by){const q=u.sections[s];if(q.lost)return;if(s===0||s===2)u.going=true;   /* what breaks as a mech dies is not told */
    q.lost=true;q.internal=0;q.armour=0;q.rear=0;tell('lost',{unit:u,section:s,by});
    for(const w of u.weapons)if(w.section===s)w.out=true;for(const id of [...new Set(q.slots.filter(x=>x>0))])if(!u.dead&&!(id>=5700&&id<5900&&s===2)){if(id>=10000){q.slots=q.slots.map(x=>x===id?-id:x);u.ammo=u.ammo.filter(a=>{if(a.id!==id)return true;const w=u.weapons.find(w=>w.id===a.weapon);if(w&&w.shots>0)w.shots=Math.max(0,w.shots-a.left);return false;});}else breakSlot(u,s,id,by);}
    if(s===1)lose(u,4,by);if(s===3)lose(u,5,by);if(s===2)for(const k of [4,1,3,5,0])lose(u,k,by);if(s===0||s===2)die(u,by);else if(s>=6&&!u.still){u.legs++;if(u.legs>1){lose(u,0,by);lose(u,2,by);}else{u.mobility=0;tell('limp',{unit:u});}}}
  /* what the debriefing counts: what the player destroyed, what the whole star did, and friends lost (game) */
  function count(u,by){const C=S.score;if(u.star===0){if(!u.mine)C.mates++;return;}if(!by||by.star!==0||!other(u,by))return;const mech=!!u.B.anim&&!u.still;C[mech?'starMechs':'starVehicles']++;if(by.mine){C.kills++;C[mech?'mechs':'vehicles']++;}}
  /* a dead mech stays standing as it was, headless, till the end of the mission; it flies to pieces as soon as someone walks into it, or when it comes down hard (game) */
  function shatter(u){if(u.gone)return;u.gone=1;tell('shatter',{unit:u});}
  function die(u,by){if(u.dead)return;u.dead=true;u.diedAt=S.time;u.goal=0;u.input={turn:0};count(u,by);tell('die',{unit:u,by});if(F_)S.boom(F_.dead,[u.x,u.y+u.B.hipY,u.z]);}
  /* buildings and other things: hit points from the world file; a destroyed one shows its ruin (game) */
  const things=world.targets.map(t=>({hp:Math.max(1,t.hits),max:Math.max(1,t.hits),dead:false,inspected:new Set()}));S.things=things;
  /* a moving thing that is destroyed stops there, and its ruin lies on the spot */
  function settle(i){const t=things[i],[whole,ruin]=world.targets[i].nodes;if(t.at==null)t.at=S.time;if(whole&&move.stop(whole,t.at,ruin))ground.shift();}
  /* what is given no strength cannot be broken by itself; in the expansion a real building falls at the first hit (game) */
  function breakThing(i,n,by){const t=things[i];if(!t||t.dead||!world.targets[i].hits&&n!==Infinity)return;if(R.objectives.frail&&((world.targets[i].nodes[0]||{draw:0}).draw&0xf0)===0xb0)n=Infinity;t.hp-=n;if(t.hp>0)return;t.dead=true;t.hp=0;settle(i);ground.ruin(i);tell('ruin',{i,thing:world.targets[i],by});if(F_){const n=world.targets[i].nodes[0],at=spot(i);if(at)S.boom(n&&(n.draw&0xf0)===0xb0?F_.building:F_.thing,at,4);}
    /* the parts that are things of their own are lost with the whole (ours) */
    const whole=world.targets[i].nodes[0];world.targets.forEach((q,k)=>{if(k===i||things[k].dead)return;for(let n=q.nodes[0]&&q.nodes[0].parent;n;n=n.parent)if(n===whole){breakThing(k,Infinity,by);return;}});}

  /* ---------- objectives ---------- */
  const leader=s=>S.units.find(u=>u.star===s&&!u.place&&!u.dead)||S.units.find(u=>u.star===s&&!u.dead)||S.units.find(u=>u.star===s);
  const look={destroyed:t=>t.type==='mech'?S.units.some(u=>u.g===t.m&&u.dead):things[t.i]?things[t.i].dead:false,
    inspected:(t,s)=>t.type==='mech'?S.units.some(u=>u.g===t.m&&u.inspected.has(s)):t.type==='thing'?things[t.i].inspected.has(s):false,
    near(s,t){const u=s===0?S.player:leader(s);/* where his mech lies still counts for him (game) */if(!u||u.dead&&s)return false;let p,r=R.objectives.reach;if(t.type==='mech'){const v=S.units.find(v=>v.g===t.m);p=v&&[v.x,v.y,v.z];}else if(t.type==='thing')p=spot(t.i);else{p=t.n.pos;if(t.n.radius>0)r=t.n.radius;}const ok=!!p&&Math.hypot(u.x-p[0],u.y-p[1],u.z-p[2])<=r;if(ok&&s===0&&t.n&&t.n.active&&!t.n.been){t.n.been=true;tell('nav',{nav:t.n});}return ok;},
    playerLost:()=>S.player&&S.player.dead};
  /* a mech ordered to blow itself up (game): a wave runs out from where it stood, and as long as it lasts everything inside is worn down, itself too */
  look.blow=t=>{const u=S.units.find(u=>t.type==='mech'&&u.g===t.m);if(!u||u.dead)return;S.wave={at:[u.x,u.y,u.z],r:0,left:R.damage.blast_ticks};tell('wave',{unit:u});if(F_)S.boom(F_.blown_up,S.wave.at.slice());};
  function wave(dt){const w=S.wave,D=R.damage;if(!w)return;w.left-=dt;if(w.left<=0){S.wave=null;return;}w.r=Math.min(D.blast_reach,w.r+D.blast_speed*dt);
    const in_=(p,r)=>{const q=[0,1,2].map(k=>Math.abs(p[k]-w.at[k])).sort((a,b)=>b-a);return q[0]+(q[1]+q[2])/4<w.r+r;};
    for(const v of S.units)if(!v.dead&&!v.gone&&in_([v.x,v.y+v.B.hipY,v.z],v.B.girth))for(let k=0;k<8&&!v.dead;k++)hurt(v,k,D.blast_harm*dt*(k?1:.25),null);
    things.forEach((q,i)=>{if(q.dead)return;const s=spot(i);if(s&&in_(s,0))breakThing(i,D.blast_harm*dt,null);});}
  const orders=O.create(world,{star:0,look,tell:(k,e)=>{if(k==='won'||k==='lost'||k==='late')S.over=S.over||{how:k,at:S.time};tell('order',{how:k,e});}});S.orders=orders;S.move=move;

  /* ---------- one step ---------- */
  let dtNow=0;
  S.tick=ms=>{let left=Math.min(ms,250)/1000*TICK;while(left>0){const dt=Math.min(left,6);left-=dt;S.time+=dt;if(S.player&&!S.player.dead)aimPoint(S.player);
      for(const u of S.units){if(u.gone)continue;if(!u.mine)think(u,dt);else if(u.auto2){dtNow=dt;autopilot(u);}drive(u,dt);cool(u,dt);locking(u,dt);volley(u);guard(u);}
      {const p=S.player;if(p&&p.target>=0&&!S.holds(p.target,p.byEye))p.target=-1;}if(S.player)been(S.player);move.step(S.time,S.player&&S.player.x,S.player&&S.player.z);ground.shift();fly(dt);wave(dt);if(F_)burn(dt);orders.tick(S.time/TICK);}};
  /* the autopilot steers for the player, round what is in the way, at the speed he has set; only while something is in his way it sets its own.
     With no place chosen it takes the first he has not been to; from one it goes on to the next, and after the last it stops (game) */
  function autopilot(u){const l=S.navs();if(!l.length)return;if(!l[u.nav]){const i=l.findIndex(n=>!n.been);if(i<0)return;u.nav=i;u.target=-1;}
    let p=l[u.nav].pos;if(Math.hypot(p[0]-u.x,p[2]-u.z)<l[u.nav].radius){been(u);const n=(u.nav+1)%l.length;if(n<=u.nav){u.auto2=false;u.goal=0;u.input.turn=0;return;}u.nav=n;p=l[n].pos;}
    const a=u.ai;if(!a.way&&!a.side)u.hand=u.goal;S.pilots.follow(u,bearing([u.x,0,u.z],p),dtNow);}
  /* the player's places: those of his own star that are in use (game); he has been to one once he was within its radius with it chosen,
     or with an order to go there */
  S.navs=()=>world.navs.filter(n=>n.active&&n.star===0&&!(n.flags&1));
  function been(p){const n=p.target<0&&S.navs()[p.nav];if(n&&!n.been&&Math.hypot(n.pos[0]-p.x,n.pos[2]-p.z)<n.radius){n.been=true;tell('nav',{nav:n});}}
  /* what the signs of the chosen one need: its middle, its size (game: a unit's own number, or the ball round a thing), the ground it stands on */
  S.where=n=>W.world(n);
  S.markOf=i=>{if(i<10000){const v=S.units[i];return v&&!v.gone?{at:[v.x,v.y+v.B.hipY,v.z],size:v.B.girth,low:v.y,flags:v.g.flags==null?0x400:v.g.flags}:null;}
    const t=world.targets[i-10000];if(!t||!t.nodes[0])return null;const b=ground.boxes.filter(b=>b.target===i-10000&&b.on),lo=[0,1,2].map(k=>Math.min(...b.map(q=>q.lo[k]))),hi=[0,1,2].map(k=>Math.max(...b.map(q=>q.hi[k]))),at=spot(i-10000);
    return {at,size:b.length?Math.hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])/2:200,half:true,low:at[1],flags:t.flags,nodes:t.nodes};};
  /* its name; one marked so (0x100) stays unknown until it was inspected (game) */
  S.nameOf=i=>{const v=i<10000?S.units[i]:null,t=v?null:world.targets[i-10000],q=v||things[i-10000],f=v?v.g.flags||0:t.flags;if(f&0x100&&!q.inspected.has(0))return 'Unknown';return v?v.name||'Mech':t.name||'Installation';};
  S.formation=world.stars[0]&&world.stars[0].formation||'';S.goalOf=goalOf;function goalOf(i){if(i<0)return null;if(i>=10000){const t=things[i-10000];return t&&!t.dead?spot(i-10000):null;}const u=S.units[i];return u&&!u.dead&&!u.gone?chest(u):null;}
  /* what the player's targeting can hold: nothing dead, hidden (0x800) or further than its reach unless marked (0x1000); a list only holds
     the marked ones (0x400), and no mech whose reactor is off; what was picked by eye may be such a one (game) */
  S.holds=(i,eye)=>{const p=S.player,g=i>=0?goalOf(i):null;if(!g)return false;const v=i<10000?S.units[i]:null,f=v?v.g.flags==null?0x400:v.g.flags:world.targets[i-10000].flags;
    if(v===p||f&0x800||!eye&&(!(f&0x1400)||v&&v.power===1))return false;return !!(f&0x1000)||Math.hypot(g[0]-p.x,g[2]-p.z)<=R.objectives.targeting;};
  S.targets=()=>[...S.units.map(u=>u.i),...things.map((t,i)=>10000+i)].filter(i=>S.holds(i));
  S.kindOf=u=>{if(!u.kind){const n=String(u.g.chassisName||'').toUpperCase(),k=Object.keys(R.kinds||{}).find(k=>n.startsWith(k));u.kind=k?R.kinds[k]:'mech';}return u.kind;};
  S.sideOf=i=>{if(i<10000)return (world.stars[S.units[i].star]||{}).enemy>1&&S.units[i].star?2:S.units[i].side;return world.targets[i-10000]?world.owner(world.targets[i-10000]):2;};
  S.eject=u=>eject(u,null);
  /* throw the chosen weapon's ammunition overboard */
  S.jettison=u=>{const w=u.weapons[u.chain];if(!w||w.shots<=0||u.dead)return '';/* what lies in the bins can still go up (game) */w.shots=0;w.left=0;return w.rule.name;};
  S.inspect=()=>{const p=S.player,t=p.target;if(t<0)return null;const g=goalOf(t);if(!g||Math.hypot(g[0]-p.x,g[2]-p.z)>=R.objectives.inspect+S.markOf(t).size)return null;const q=t>=10000?things[t-10000]:S.units[t];q.inspected.add(0);return (t>=10000?world.targets[t-10000].inspected:S.units[t].g.name)||'';};
  Object.assign(S,{torn,jointAt,vary:v=>Object.assign(o,v),shoot,gunAt,power,hurt,die,eject,critical,breakSlot,cookOff,hostile,pose,pit,joint,eye,aimPoint,bearing,climb,wrap,other,breakThing,spot,chest,dir,rnd,first,TICK});
  /* the other pilots: mwpilot.js */
  const pilots=L.create(S,{R,behaviour:R.behaviour,orders,ground,level,tell,look}),think=pilots.think;S.pilots=pilots;S.gravity=gravity;
  const MOVING=['way','turned','turn','vx','vy','vz','grounded','slope','override','overheat','stuck','seenAt','speed','heatWas','rate','warned','bump','chain','masc','mascFor','hotFor','mobility','legs','ejected','autoEject','lock','lockOn','jetsOut','broken','ammo','rest','startedAt','meet','hitting','byEye','marked'];
  S.save=()=>({wave:S.wave?{at:S.wave.at.slice(),r:S.wave.r,left:S.wave.left}:null,given:{...S.given},briefed:!!S.briefed,told:S.told==null?null:S.told,shots:S.shots.filter(q=>!q.done).map(q=>[q.at,q.v,q.left,q.unit.i,q.unit.weapons.indexOf(q.w),q.home,q.push||null,q.stop==null?-1:q.stop]),time:S.time,formation:S.formation,been:world.navs.flatMap((n,i)=>n.been?[i]:[]),seed:rnd.get(),score:S.score,over:S.over,orders:orders.save(),things:things.map(t=>[t.hp,t.dead?1:0,[...t.inspected],t.at==null?null:t.at]),units:S.units.map(u=>({gait:u.gait.save(u.offs),turning:u.input.turn,mid:u.mid===undefined?0:u.mid,hitBy:u.lastHit&&u.lastHit.by?[u.lastHit.by.i,u.lastHit.at]:null,more:MOVING.map(k=>u[k]===undefined?null:u[k]),mind:pilots.save(u),aimAt:u.aimAt==null?-1:u.aimAt,twistGoal:u.twistGoal,tiltGoal:u.tiltGoal,x:u.x,y:u.y,z:u.z,heading:u.heading,throttle:u.throttle,goal:u.goal,heat:u.heat,fuel:u.fuel,power:u.power,powerAt:u.powerAt,dead:u.dead,diedAt:u.diedAt,gone:u.gone,twist:u.twist,tilt:u.tilt,nav:u.nav,target:u.target,awake:!!u.awake,jump:u.mek.jump,sinks:u.mek.sinks,masc:u.mek.masc?1:0,sections:u.sections.map(q=>[q.armour,q.rear,q.internal,q.lost?1:0,q.slots,q.open?1:0]),bins:u.ammo.map(a=>[a.id,a.weapon,a.left]),weapons:u.weapons.map(w=>[w.shots,w.out?1:0,w.ready,w.left,w.nextShot,w.left&&w.aim||null,w.locked?1:0,w.off?1:0]),seen:[...u.inspected]}))});
  S.load=d=>{if(!d||!Array.isArray(d.units)||d.units.length!==S.units.length)throw new Error('This save does not fit this mission.');S.given={...(d.given||{})};S.blasts=[];S.wave=d.wave&&Array.isArray(d.wave.at)&&d.wave.at.length===3?{at:d.wave.at.map(Number),r:+d.wave.r||0,left:+d.wave.left||0}:null;S.briefed=!!d.briefed;S.told=d.told==null?null:d.told;S.time=+d.time||0;move.step(S.time);ground.shift();S.formation=String(d.formation||'');world.navs.forEach((n,i)=>{n.been=Array.isArray(d.been)&&d.been.includes(i);});rnd.set(d.seed);S.score={...S.score,...(d.score||{})};S.over=d.over||null;orders.load(d.orders);d.things.forEach((v,i)=>{const t=things[i];if(!t)return;t.hp=v[0];t.inspected=new Set(v[2]);if(v[1]&&!t.dead){t.dead=true;t.at=v[3];settle(i);ground.ruin(i);tell('ruin',{i,thing:world.targets[i],quiet:true});}});
    d.units.forEach((v,i)=>{const u=S.units[i];for(const k of ['x','y','z','heading','throttle','goal','heat','fuel','power','powerAt','dead','diedAt','gone','twist','tilt','nav','target','awake'])u[k]=v[k];u.twistGoal=v.twistGoal==null?u.twist:v.twistGoal;u.tiltGoal=v.tiltGoal==null?u.tilt:v.tiltGoal;(v.more||[]).forEach((x,k)=>{u[MOVING[k]]=x===null?undefined:x;});pilots.load(u,v.mind);u.aimAt=v.aimAt==null?-1:v.aimAt;u.mek.jump=v.jump;u.mek.sinks=v.sinks;u.mek.masc=!!v.masc;v.sections.forEach((q,s)=>{const t=u.sections[s];[t.armour,t.rear,t.internal]=q;t.lost=!!q[3];t.slots=q[4].slice();t.open=!!q[5];});v.weapons.forEach((w,k)=>{const t=u.weapons[k];t.shots=w[0];t.out=!!w[1];t.ready=w[2];t.left=w[3]|0;t.nextShot=+w[4]||0;t.aim=w[5]||null;t.locked=!!w[6];t.off=!!w[7];});if(Array.isArray(v.bins))u.ammo=v.bins.map(a=>({id:+a[0],weapon:+a[1],left:Math.max(0,+a[2]||0)}));u.inspected=new Set(v.seen);u.input.turn=+v.turning||0;u.mid=v.mid===0?undefined:v.mid;u.lastHit=v.hitBy&&S.units[v.hitBy[0]]?{by:S.units[v.hitBy[0]],at:v.hitBy[1]}:undefined;u.gait.load(v.gait,u.offs);u.poseAt=-1;});S.shots=[];for(const q of Array.isArray(d.shots)?d.shots:[]){const u=S.units[q[3]],w=u&&u.weapons[q[4]];if(w)S.shots.push({at:q[0].slice(),v:q[1].slice(),left:+q[2]||0,unit:u,w,rule:w.rule,home:q[5],push:Array.isArray(q[6])?q[6].slice():undefined,stop:q[7]>=0?q[7]:undefined,id:S.nextShot=(S.nextShot||0)+1,fresh:true});}};
  return S;}
const api={create,Gait,dice,TICK,wrap};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.MWSIM=api;
})(typeof window!=='undefined'?window:globalThis);
