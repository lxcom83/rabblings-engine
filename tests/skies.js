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
ok(PS.list.length===15&&PS.get('spitfire-ix').spec.top>PS.get('bf109g').spec.top&&PS.get('bf109g').figures.loaded<PS.get('spitfire-ix').figures.loaded,'the Spitfire IX is the faster near the ground, the 109 the lighter');

/* as the page does: the mission cast for an era (and a plane picked), every plane with its own guns, strength and parts (o.parts false: the old rule) */
function setup(M0,o){o=o||{};const M=PS.cast(M0,o.era,o.pick),scene={add(){},remove(){}},fight=Fi.create(T,scene,{heightAt:hAt});const pu=M.units.find(u=>u.id===M.player);
  const me=PL.plane(PS.spec(pu.type));me.type=pu.type;me.pos=new T.Vector3();me.quat=new T.Quaternion();const mine=fight.addPlane(me,{side:pu.side,name:'player',hp:o.hp||PS.get(pu.type).hp,guns:PS.get(pu.type).guns,parts:o.parts===false||o.hp?null:PS.parts(pu.type)});mine.ownStep=true;   /* (a player made too strong to lose, hp, keeps the old rule) */
  const spawn=(u,i,at)=>{const ty=u.types[i%u.types.length],p=PL.plane(PS.spec(ty));p.type=ty;p.pos=at.pos.clone();p.quat=at.quat.clone();p.speed=Math.min(at.speed||110,p.vmax*.85);return fight.addPlane(p,{side:u.side,ai:true,name:u.id+i,skill:u.skill,guns:PS.get(ty).guns,hp:PS.get(ty).hp,parts:o.parts===false?null:PS.parts(ty)});};   /* every plane hit part by part, as on the page */
  const S=SO.start({THREE:T,scene,fight,me:mine,mission:M,level:L,spawn,heightAt:hAt});return {S,fight,me,mine,M};}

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
  for(const [e,pick] of [['ww1','sopwith-camel'],['ww1','fokker-dr1'],['ww1','spad-xiii'],['ww1','fokker-d7'],['ww2','p51d'],['ww2','fw190a8']]){const g=setup(mission('free-flight'),{era:e,pick});let tt=0,o2=null;g.me.surface=1.6;
    while(tt<70){tt+=dt;const vs=g.me.vstall,inp={pitch:0,roll:0,yaw:0,throttle:1};if(g.me.speed>vs*1.3)inp.pitch=g.me.onGround?.5:Math.max(-1,Math.min(1,(.12-g.me.vel.y/g.me.speed)*3*Math.min(1,45/g.me.speed)));if(!g.me.onGround)inp.roll=Math.max(-1,Math.min(1,new T.Vector3(1,0,0).applyQuaternion(g.me.quat).y*3));   /* wings level against the engine's twist */
      g.me.step(dt,inp,hAt);if(!g.me.onGround&&o2===null)o2=tt;if(g.me.crashed)break;}
    ok(g.me.type===pick&&o2!==null&&o2<40&&!g.me.crashed&&g.me.pos.y-hAt(g.me.pos.x,g.me.pos.z)>80,'the '+PS.get(pick).short+' takes off from Ashby\'s grass too, in '+(o2||0).toFixed(1)+' s, and climbs to '+Math.round(g.me.pos.y-hAt(g.me.pos.x,g.me.pos.z))+' m');g.S.end();g.fight.clear();}
  ok(ah>150,'and climbs away: '+Math.round(ah)+' m above the ground after a minute');
  ok(!S.over&&!S.done,'a free flight is not won by flying');
  const mb=LV.find(L,'millbrook');me.pos.set(mb.x,hAt(mb.x,-mb.y)+500,-mb.y);for(let i=0;i<8;i++){me.step(.05,{throttle:.8},hAt);S.step(.05);}
  ok(S.judged.state.up==='done','flying over Millbrook is done');ok(/Ashby/.test(S.line()),'then the HUD says to land at Ashby: '+S.line().split('\n')[0]);
  /* down on the runway, stopped: the flight is over */
  const r=ash.runways[0];me.pos.set(r.x,hAt(r.x,-r.y)+me.model.gear,-r.y);me.quat.identity();me.speed=0;me.onGround=true;me.vel.set(0,0,0);
  for(let i=0;i<40&&!S.over;i++){me.step(.1,{throttle:0},hAt);S.step(.1);}
  ok(S.over&&S.result&&S.judged.state.home==='done','landed and stopped at Ashby, the flight ends: '+(S.result?S.result.lines.join(' '):''));S.end();fight.clear();}

/* ----- intercept: the raiders come, are found and shot down ----- */
function intercept(era,pick,want){const {S,fight,me,mine}=setup(mission('intercept'),{hp:1e6,era,pick});const foes=fight.planes.filter(q=>q.side!==mine.side),fast=me.vmax*.8;
  ok(me.type===want[0]&&foes.map(q=>q.p.type).join()===want[1],era+': the player in the '+PS.get(me.type).short+' meets the other side of the same years: '+foes.map(q=>PS.get(q.p.type).short).join(' and '));
  ok(me.speed<=me.vmax&&foes.every(q=>q.p.speed<=q.p.vmax),'nobody starts faster than his plane can fly');
  ok(foes.length===2&&foes.every(q=>q.route&&q.route.length>=3),'two raiders, each with its route to Millbrook and on');
  ok(foes.every(q=>q.dmg&&q.dmg.parts.length>10),'and each is hit part by part (flight/damage.js), as on the page');
  const dt=1/60;let t=0,met=null,fire=false;
  const aimAt=(p,back)=>{const from=p.clone().add(back);me.pos.copy(from);me.quat.setFromRotationMatrix(new T.Matrix4().lookAt(from,p,new T.Vector3(0,1,0)));me.speed=fast;};
  /* first the raiders fly their way alone, a minute: they head for the town */
  const mb=LV.find(L,'millbrook'),d0=Math.hypot(foes[0].p.pos.x-mb.x,-foes[0].p.pos.z-mb.y);
  while(t<60){t+=dt;me.pos.set(0,3000,0);me.quat.identity();me.speed=fast;fight.step(dt,false,{throttle:.8});S.step(dt);}
  const d1=Math.hypot(foes[0].p.pos.x-mb.x,-foes[0].p.pos.z-mb.y);ok(d1<d0-(era==='ww1'?1800:4000),'the raiders head for Millbrook by their route ('+Math.round(d0)+' m to '+Math.round(d1)+' m)');
  ok(foes.every(q=>!q.p.crashed&&q.p.pos.y-hAt(q.p.pos.x,q.p.pos.z)>300),'and keep well above the hills');
  /* then the player: behind the nearest, firing */
  while(!S.over&&t<600){t+=dt;const live=foes.filter(q=>!q.dead);if(live.length){const f=live[0];aimAt(f.p.pos,new T.Vector3(0,0,1).applyQuaternion(f.p.quat).multiplyScalar(140));fire=true;}else{fire=false;break;}
    me.step(dt,{throttle:.8},hAt);if(me.crashed){me.crashed=false;}fight.step(dt,fire,{throttle:.8});S.step(dt);}
  for(let i=0;i<20;i++){me.pos.set(0,3000,0);fight.step(.1,false,{throttle:.8});S.step(.1);}
  ok(foes.every(q=>q.dead)&&fight.kills===2,'both raiders shot down ('+fight.kills+' kills in '+Math.round(t)+' s)');
  ok(S.done&&/Both raiders are down/.test(S.said),'the mission is won and says so: '+S.said);
  S.finish();ok(S.result.success&&S.result.short==='won','the debrief: '+S.result.lines.join(' '));S.end();fight.clear();}
intercept('ww2',null,['spitfire-ix','bf109g,fw190a8']);intercept('ww1',null,['sopwith-camel','fokker-dr1,fokker-d7']);intercept('ww1','fokker-d7',['fokker-d7','sopwith-camel,spad-xiii']);
/* lost: the player shot down */
{const {S,fight,mine}=setup(mission('intercept'));fight.hit(mine,null,9999,'rear-fuselage');for(let i=0;i<10&&!S.over;i++){fight.step(.05,false,{throttle:.8});S.step(.3);}
  ok(S.over&&!S.result.success&&S.result.short==='lost','shot down, the intercept is lost: '+S.result.lines.join(' '));S.end();fight.clear();}
/* damage by part in the sortie: a raider put down with his engine shot out counts as down; the player getting home hurt is told what was hit */
{const {S,fight,mine}=setup(mission('intercept'));const foes=fight.planes.filter(q=>q.side!==mine.side);fight.hit(foes[0],mine,999,'engine-1');
  ok(foes[0].down&&!foes[0].dead&&S.facts.dead('raiders')===1&&fight.kills===1,'a raider with his engine shot out is down: one of the two counted, and the kill is the player\'s');
  fight.hit(mine,foes[1],1,'tailplane-left');fight.hit(mine,foes[1],999,'tank');S.finish();const l=S.result.lines.find(x=>/^You got home damaged/.test(x));
  ok(l&&/Fuel tank leaking/.test(l)&&S.result.plane&&S.result.plane.share>0&&/Fuel/.test(S.result.plane.summary),'ended hurt, the debrief says what was hit: "'+l+'"');S.end();fight.clear();}
/* the game reads nothing of another game: no path in its own files leads outside its own folders and the shared ones */
{const own=['skies/index.html','skies/skmain.js','flight/world.js','flight/sortie.js','flight/planes.js','flight/planemodel.js','levels/level.js','levels/mission.js','levels/landgen.js'];
  for(const f of own){const t=fs.readFileSync(path.join(__dirname,'..',f),'utf8');ok(!/redbaron|aces\/|dynamix|RabRB|RabAces|RabDyn/.test(t),f+' names no other game\'s folder or reader');}}
/* ----- a flight that is over gives back what it made: balloons, and each plane's copy of its model ----- */
{const BA=require('../flight/balloon.js'),PM=require('../flight/planemodel.js'),inScene=new Set(),sc={add(o){inScene.add(o);},remove(o){inScene.delete(o);}};
  const F2=Fi.create(T,sc,{heightAt:()=>0}),before=inScene.size,gone=new Set();
  const e=BA.add(T,sc,F2,{pos:new T.Vector3(0,600,0),quat:new T.Quaternion(),side:'red',rounds:40,heightAt:()=>0}),g=e.balloon.g,cable=e.balloon.cable,geos=new Set(),mats=new Set();
  g.traverse(o=>{if(o.geometry)geos.add(o.geometry);for(const m of [].concat(o.material||[]))mats.add(m);});geos.add(cable.geometry);mats.add(cable.material);
  for(const x of [...geos,...mats])x.addEventListener('dispose',ev=>gone.add(ev.target));
  ok(inScene.has(g)&&inScene.has(cable)&&geos.size>=5,'a balloon in the scene: its envelope, lobes, band, basket, lines and cable ('+geos.size+' shapes, '+mats.size+' paints)');
  BA.remove(sc,[e]);
  ok(!inScene.has(g)&&!inScene.has(cable)&&inScene.size===before,'removed, the balloon and its cable are out of the scene');
  ok([...geos].every(x=>gone.has(x))&&[...mats].every(x=>gone.has(x)),'and every shape and paint of it is given back');
  BA.remove(sc,[e]);ok(true,'removing it twice is no error');F2.clear();
  /* a plane model's copy: its paints and its propeller's blur disc are its own; the shapes and pictures are the template's */
  const tex=new T.DataTexture(new Uint8Array(4),1,1),tm=new T.MeshStandardMaterial({map:tex}),tpl=new T.Group(),body=new T.Mesh(new T.BoxGeometry(8,1,6),tm),prop=new T.Mesh(new T.BoxGeometry(.1,2,.2),tm);body.name='body';prop.name='prop';prop.position.set(0,0,-3);tpl.add(body,prop);
  const copy=PM.make(T,tpl,{}),disc=copy.getObjectByName('prop-disc'),own=[],shared=[body.geometry,prop.geometry,tex,tm],freed=new Set();
  copy.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material))own.push(m);});own.push(disc.geometry);
  for(const x of own.concat(shared))x.addEventListener('dispose',ev=>freed.add(ev.target));
  PM.dispose(copy);
  ok(disc&&own.length>=4&&own.every(x=>freed.has(x)),'a plane\'s copy of its model disposed of: its own paints and its blur disc are given back ('+own.length+')');
  ok(shared.every(x=>!freed.has(x)),'the template\'s shapes, picture and paint, which other copies share, are left alone');
  PM.dispose(null);PM.dispose(copy);ok(true,'nothing, or the same copy twice, is no error');}
console.log('skies: all '+n+' checks passed');
