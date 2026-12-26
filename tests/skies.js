/* Rabblings Skies: its two missions flown headless by a script, on its own level, with no game's files: node tests/skies.js
   The player's plane is moved by the script (as tests/acesmission_fly.js does for Aces); everyone else flies by the shared
   AI and flight. Also: a take-off from the runway by the plane's own flight, the planes' published figures, and that the
   game reads nothing outside its own folders. */
global.window=global;global.THREE=require('../lib/three/three.min.js');
const T=THREE,fs=require('fs'),path=require('path'),LV=global.RabLevel=require('../levels/level.js'),MI=global.RabMission=require('../levels/mission.js');
const PL=require('../flight/plane.js'),PS=require('../flight/planes.js'),Fi=require('../flight/fight.js'),SO=require('../flight/sortie.js');
let n=0;const ok=(c,m)=>{if(!c){console.error('FAILED: '+m);process.exit(1);}n++;if(process.argv.includes('-v'))console.log('ok  '+m);};
const dir=path.join(__dirname,'..','skies'),L=LV.parse(fs.readFileSync(path.join(dir,'levels','vale.json'),'utf8')),hAt=(x,z)=>LV.heightAt(L,x,-z);
const mission=f=>MI.parse(fs.readFileSync(path.join(dir,'missions',f+'.json'),'utf8'));

/* the planes fly to their published figures */
for(const p of PS.list){const M=PL.model(p.spec),pf=PL.perf(M,0);
  ok(Math.abs(pf.top/PL.MPH-p.spec.top)<4,p.short+': top speed at sea level '+Math.round(pf.top/PL.MPH)+' mph, as published ('+p.spec.top+')');
  ok(Math.abs(pf.climb/PL.FPM-p.spec.climb)<p.spec.climb*.05,p.short+': climb '+Math.round(pf.climb/PL.FPM)+' ft/min, as published ('+p.spec.climb+')');}
ok(PS.get('spitfire-ix').spec.top>PS.get('bf109g').spec.top&&PS.get('bf109g').figures.loaded<PS.get('spitfire-ix').figures.loaded,'the Spitfire IX is the faster near the ground, the 109 the lighter');

function setup(M,o){o=o||{};const scene={add(){},remove(){}},fight=Fi.create(T,scene,{heightAt:hAt});const pu=M.units.find(u=>u.id===M.player);
  const me=PL.plane(PS.spec(pu.type));me.pos=new T.Vector3();me.quat=new T.Quaternion();const mine=fight.addPlane(me,{side:pu.side,name:'player',hp:o.hp||24});mine.ownStep=true;
  const spawn=(u,i,at)=>{const p=PL.plane(PS.spec(u.type));p.pos=at.pos.clone();p.quat=at.quat.clone();p.speed=at.speed||110;return fight.addPlane(p,{side:u.side,ai:true,name:u.id+i,skill:u.skill});};
  const S=SO.start({THREE:T,scene,fight,me:mine,mission:M,level:L,spawn,heightAt:hAt});return {S,fight,me,mine};}

/* ----- free flight: off the runway by the plane's own flight, over Millbrook, and down again at Ashby ----- */
{const {S,fight,me,mine}=setup(mission('free-flight'));const ash=LV.find(L,'ashby');
  ok(me.onGround&&me.speed===0&&Math.hypot(me.pos.x-ash.x,-me.pos.z-ash.y)<800,'free flight starts on the runway at Ashby, standing');
  ok(S.brief.length>2&&/Ashby/.test(S.brief.join(' ')),'the brief is the mission\'s own text');
  const dt=1/120;let t=0,off=null;
  /* a test pilot: full throttle, tail up, rotate at 1.3 times the stall, then a steady climb */
  while(t<60){t+=dt;const vs=me.vstall,inp={pitch:0,roll:0,yaw:0,throttle:1};if(me.speed>vs*1.3)inp.pitch=me.onGround?.5:Math.max(-1,Math.min(1,(.15-me.vel.y/me.speed)*3));
    me.step(dt,inp,hAt);fight.step(dt,false,inp);S.step(dt);if(!me.onGround&&off===null)off=t;if(me.crashed)break;}
  const ah=me.pos.y-hAt(me.pos.x,me.pos.z);
  ok(off!==null&&off<30&&!me.crashed,'the Spitfire takes off from the runway by its own flight, in '+(off||0).toFixed(1)+' s');
  ok(ah>150,'and climbs away: '+Math.round(ah)+' m above the ground after a minute');
  ok(!S.over&&!S.done,'a free flight is not won by flying');
  const mb=LV.find(L,'millbrook');me.pos.set(mb.x,hAt(mb.x,-mb.y)+500,-mb.y);for(let i=0;i<8;i++){me.step(.05,{throttle:.8},hAt);S.step(.05);}
  ok(S.judged.state.up==='done','flying over Millbrook is done');ok(/Ashby/.test(S.line()),'then the HUD says to land at Ashby: '+S.line().split('\n')[0]);
  /* down on the runway, stopped: the flight is over */
  const r=ash.runways[0];me.pos.set(r.x,hAt(r.x,-r.y)+me.model.gear,-r.y);me.quat.identity();me.speed=0;me.onGround=true;me.vel.set(0,0,0);
  for(let i=0;i<40&&!S.over;i++){me.step(.1,{throttle:0},hAt);S.step(.1);}
  ok(S.over&&S.result&&S.judged.state.home==='done','landed and stopped at Ashby, the flight ends: '+(S.result?S.result.lines.join(' '):''));S.end();fight.clear();}

/* ----- intercept: the raiders come, are found and shot down ----- */
function intercept(seed){const {S,fight,me,mine}=setup(mission('intercept'),{hp:1e6});const foes=fight.planes.filter(q=>q.side!==mine.side);
  ok(foes.length===2&&foes.every(q=>q.route&&q.route.length>=3),'two raiders, each with its route to Millbrook and on');
  const dt=1/60;let t=0,met=null,fire=false;
  const aimAt=(p,back)=>{const from=p.clone().add(back);me.pos.copy(from);me.quat.setFromRotationMatrix(new T.Matrix4().lookAt(from,p,new T.Vector3(0,1,0)));me.speed=120;};
  /* first the raiders fly their way alone, a minute: they head for the town */
  const mb=LV.find(L,'millbrook'),d0=Math.hypot(foes[0].p.pos.x-mb.x,-foes[0].p.pos.z-mb.y);
  while(t<60){t+=dt;me.pos.set(0,3000,0);me.quat.identity();me.speed=120;fight.step(dt,false,{throttle:.8});S.step(dt);}
  const d1=Math.hypot(foes[0].p.pos.x-mb.x,-foes[0].p.pos.z-mb.y);ok(d1<d0-4000,'the raiders head for Millbrook by their route ('+Math.round(d0)+' m to '+Math.round(d1)+' m)');
  ok(foes.every(q=>!q.p.crashed&&q.p.pos.y-hAt(q.p.pos.x,q.p.pos.z)>300),'and keep well above the hills');
  /* then the player: behind the nearest, firing */
  while(!S.over&&t<600){t+=dt;const live=foes.filter(q=>!q.dead);if(live.length){const f=live[0];aimAt(f.p.pos,new T.Vector3(0,0,1).applyQuaternion(f.p.quat).multiplyScalar(140));fire=true;}else{fire=false;break;}
    me.step(dt,{throttle:.8},hAt);if(me.crashed){me.crashed=false;}fight.step(dt,fire,{throttle:.8});S.step(dt);}
  for(let i=0;i<20;i++){me.pos.set(0,3000,0);fight.step(.1,false,{throttle:.8});S.step(.1);}
  ok(foes.every(q=>q.dead)&&fight.kills===2,'both raiders shot down ('+fight.kills+' kills in '+Math.round(t)+' s)');
  ok(S.done&&/Both raiders are down/.test(S.said),'the mission is won and says so: '+S.said);
  S.finish();ok(S.result.success&&S.result.short==='won','the debrief: '+S.result.lines.join(' '));S.end();fight.clear();}
intercept(1);
/* lost: the player shot down */
{const {S,fight,mine}=setup(mission('intercept'));fight.hit(mine,null,99);for(let i=0;i<10&&!S.over;i++){fight.step(.05,false,{throttle:.8});S.step(.3);}
  ok(S.over&&!S.result.success&&S.result.short==='lost','shot down, the intercept is lost: '+S.result.lines.join(' '));S.end();fight.clear();}
/* the game reads nothing of another game: no path in its own files leads outside its own folders and the shared ones */
{const own=['skies/index.html','skies/skmain.js','flight/world.js','flight/sortie.js','flight/planes.js','flight/planemodel.js','levels/level.js','levels/mission.js','levels/landgen.js'];
  for(const f of own){const t=fs.readFileSync(path.join(__dirname,'..',f),'utf8');ok(!/redbaron|aces\/|dynamix|RabRB|RabAces|RabDyn/.test(t),f+' names no other game\'s folder or reader');}}
console.log('skies: all '+n+' checks passed');
