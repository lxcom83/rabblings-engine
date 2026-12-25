/* Aces Over Europe: each mission flown headless by a script, to show it starts and can be won. Used by tests/aces.js.
   fly(data, o) -> the mission when it is over (mission.result), or null if it could not start.
     o: {kind, side, myId, hist, target, seed, limit (seconds of flying)}
   flat() -> mission data of our own (a few places on each side of a line, no sentences), for flying them without the game's files.
     node tests/acesmission_fly.js     flies every kind on that data, for both sides */
if(!global.THREE){global.window=global;global.THREE=require('../lib/three/three.min.js');}
const T=global.THREE,Pl=require('../flight/plane.js'),Fi=require('../flight/fight.js'),Mi=require('../aces/aoemission.js');
function fly(data,o){o=o||{};let seed=o.seed||7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};rnd();rnd();rnd();
  const plan=Mi.plan(data,{kind:o.kind,side:o.side,myId:o.myId,hist:o.hist,target:o.target,rnd,day:o.day});if(!plan)return null;if(!plan.myId)plan.myId=o.myId;
  const scene={add(){},remove(){}},hAt=()=>0,fight=Fi.create(T,scene,{heightAt:hAt});
  const spec=id=>{const a=data.aircraft.find(x=>x.id===id);return {top:a&&a.top||380,cruise:(a&&a.top||380)*.75,climb:a&&a.climb||2500};};
  const me=Pl.plane(spec(plan.myId));me.pos=new T.Vector3();me.quat=new T.Quaternion();const mine=fight.addPlane(me,{side:plan.side,name:'player',hp:1e6});mine.ownStep=true;
  const spawn=(id,op)=>{const p=Pl.plane(spec(id));p.pos=op.pos.clone();p.quat=op.quat.clone();return fight.addPlane(p,Object.assign({},op,{ai:true}));};
  const M=Mi.start({THREE:T,scene,fight,me:mine,plan,data,heightAt:hAt,spawn,rnd});
  const dt=1/60,aimAt=(p,back)=>{const from=p.clone().add(back);me.pos.copy(from);me.quat.setFromRotationMatrix(new T.Matrix4().lookAt(from,p,new T.Vector3(0,1,0)));me.speed=50;};
  const behind=q=>new T.Vector3(0,0,1).applyQuaternion(q.p.quat).multiplyScalar(110),live=a=>a.filter(e=>!e.dead);let t=0,skips=0;
  while(!M.over&&t<(o.limit||900)){t+=dt;let fire=false;const foes=fight.planes.filter(q=>q.side!==plan.side&&!q.dead&&!q.still),near=d=>foes.filter(q=>q.p.pos.distanceTo(me.pos)<d)[0];
    if(!M.done){const w=M.wps[M.wp];
      if(M.aim==='sweep'||M.aim==='scramble'){const f=near(M.aim==='scramble'?1e9:9000);if(f){aimAt(f.p.pos,behind(f));fire=true;}else if(M.skip())skips++;else if(w)me.pos.lerp(w.pos,.02);}
      else if(M.aim==='intercept'){const a=live(M.raid).filter(e=>!e.through)[0];if(a){aimAt(a.p.pos,behind(a));fire=true;}}
      else if(M.aim==='escort'){const lead=live(M.bombers)[0],f=foes.find(q=>q.p.pos.distanceTo(lead?lead.p.pos:me.pos)<6000);
        if(f){aimAt(f.p.pos,behind(f));fire=true;}else if(lead){me.pos.copy(lead.p.pos).add(new T.Vector3(0,250,0));me.quat.copy(lead.p.quat);if(M.skip())skips++;}}
      else{const g=M.ground.targets.filter(e=>!e.dead&&e.group==='target').sort((a,b)=>b.strength-a.strength)[0];
        if(g&&M.ground.bombs(mine)>0&&!M.ground.falling){/* a bomb from straight above, then the guns */me.pos.set(g.x,g.y+60,g.z);me.quat.identity();me.speed=0;M.drop();}
        else if(g&&!M.ground.falling){aimAt(new T.Vector3(g.x,g.y+Math.max(1,g.top*.4),g.z),new T.Vector3(40,70,90));fire=true;}}}
    else{/* done: home */me.pos.set(M.home.x,800,-M.home.y);me.quat.identity();for(const q of foes)if(q.p.pos.distanceTo(me.pos)<2500)q.p.pos.x+=4000;}
    if(!me.crashed)me.step(dt,{pitch:0,roll:0,yaw:0,throttle:.8},hAt);if(me.crashed){me.crashed=false;me.pos.y=800;}
    fight.step(dt,fire,{pitch:0,roll:0,yaw:0,throttle:.8});M.step(dt);}
  if(!M.over)M.finish();M.skips=skips;M.end();fight.clear();return M;}
/* our own little map: allied places south of a line, german ones north of it, 25 km apart */
function flat(){const mk=(id,name,x,y,kind,owner)=>({id,name,x,y,kind,kindName:'',owners:[[1,owner]],side:()=>owner===1?'german':'allied'});
  const targets=[mk(1,'Southfield Airbase',0,0,1,69),mk(2,'Southam',6000,-4000,20,69),mk(3,'South Rail Yard',-8000,-2000,6,69),mk(4,'Nordfeld Airdrome',4000,25000,1,1),mk(5,'Nord Rail Yard',-3000,28000,6,1),mk(6,'Nordbruecke',9000,33000,8,1),mk(7,'Nordwerk',12000,22000,12,1)];
  const ac=(id,role,crew,top)=>({id,role,crew,top,climb:2800});
  return {targets,briefs:[],debriefs:[],plans:[],misc:[],histories:[],missions:[],pilots:[],vehicles:[],ships:[],
    aircraft:[ac('ME_109G','LUFTWAFFE FIGHTER',1,386),ac('FW_190A','LUFTWAFFE FIGHTER',1,408),ac('JU_88','LUFTWAFFE MEDIUM BOMBER',3,379),ac('SPIT_IX','RAF FIGHTER',1,416),ac('P51','U.S. ARMY AIR FORCE FIGHTER',1,437),ac('B17_G','U.S. ARMY AIR FORCE HEAVY BOMBER',10,287)]};}
module.exports={fly,flat};
if(require.main===module){const d=flat();let bad=0,n=0;
  for(const k of Mi.KINDS.map(k=>k.id).filter(k=>k!=='hist'))for(const [myId,side] of [['FW_190A','german'],['SPIT_IX','allied']]){n++;const t0=Date.now(),M=fly(d,{kind:k,side,myId,limit:1500});
    const ok=M&&M.result&&M.result.success;if(!ok)bad++;console.log((ok?'ok    ':'FAIL  ')+k+' ('+side+'): '+(M&&M.result?M.result.lines[0]+' in '+Math.round(M.time)+' s ('+(Date.now()-t0)+' ms) '+JSON.stringify(M.result.numbers):'no mission'));}
  console.log(bad?'missions: '+bad+' of '+n+' FAILED':'missions: all '+n+' flown and won');process.exit(bad?1:0);}
