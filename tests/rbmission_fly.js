/* Red Baron 3D: each mission flown headless by a script, to show it starts and can be won. Used by tests/redbaron.js.
   fly(kind, world, data, opts) -> the mission when it is over (mission.result), or null if it could not start.
     opts: plane, side, map, limit (s), target, home(M), specs, seed, career ({day, squadron}), die (s: the player is shot down then)
   flat() -> a flat world of our own with a front, for flying them without the game's files.
     node tests/rbmission_fly.js     flies every mission on that world, for both sides */
if(!global.THREE){global.window=global;global.THREE=require('../lib/three/three.min.js');}
const T=global.THREE,F=require('../redbaron/rbfly.js'),Fi=require('../flight/fight.js'),Mi=require('../redbaron/rbmission.js');
function fly(kind,world,data,o){o=o||{};let seed=o.seed||7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  const scene={add(){},remove(){}},hAt=world.t.heightAt,fight=Fi.create(T,scene,{heightAt:hAt});
  const specs=o.specs||[],spec=id=>specs[id]||{top:id<19?115:120,cruise:95,climb:1000};
  const me=F.plane(spec(o.plane));me.pos=new T.Vector3();me.quat=new T.Quaternion();const mine=fight.addPlane(me,{side:o.side,name:'player',hp:1e6});mine.ownStep=true;
  const spawn=(id,op)=>{const p=F.plane(spec(id));p.pos=op.pos.clone();p.quat=op.quat.clone();return fight.addPlane(p,Object.assign({},op,{ai:true}));};
  const M=Mi.start({THREE:T,scene,world,fight,me:mine,myId:o.plane,side:o.side,map:o.map||0,kind,target:o.target,data,spawn,names:o.names||[],specs:specs.length?specs:new Array(48).fill(null).map((x,i)=>spec(i)),has:()=>true,rnd,career:o.career,skillRules:o.skillRules,slider:o.slider,foes:o.foes,foePlane:o.foePlane,wingmen:o.wingmen,
    objectsOf:i=>world.files?Mi.layoutObjects(world.files,world.marks[i],world.t.place(world.marks[i].lat,world.marks[i].lon,world.marks[i].kindNo===0),hAt):null});
  const dt=1/60,fwd=new T.Vector3(),aimAt=(p,back,up)=>{/* sit behind p, pointing at it */const d=new T.Vector3(1,0,0).applyQuaternion(mine.aimQ||new T.Quaternion());
      const from=p.clone().add(back);me.pos.copy(from);const m=new T.Matrix4().lookAt(from,p,new T.Vector3(0,1,0));me.quat.setFromRotationMatrix(m);me.speed=50;};
  let t=0;const live=a=>a.filter(e=>!e.dead);
  while(!M.over&&t<o.limit){t+=dt;let fire=false;
    if(o.die&&t>=o.die&&!mine.dead){const f=fight.planes.find(q=>q.side!==o.side&&!q.still)||null;fight.hit(mine,f,1e9);}   /* a shoot-down, for the career's checks */
    const foes=fight.planes.filter(q=>q.side!==o.side&&!q.dead&&!q.still);
    if(!M.done){
      if(kind==='patrol'){const w=M.wps[M.wp];me.pos.lerp(w,.02);}
      else if(kind==='intercept'||kind==='balloon'){const a=live(kind==='balloon'?M.balloons:M.recon)[0];if(a){const b=a.p.quat?new T.Vector3(0,0,1).applyQuaternion(a.p.quat).multiplyScalar(110):new T.Vector3(0,0,110);if(kind==='balloon')b.set(0,15,120);aimAt(a.p.pos,b);fire=true;}}
      else if(kind==='escort'){const f=foes.find(q=>q.p.pos.distanceTo(live(M.escorts)[0]?live(M.escorts)[0].p.pos:me.pos)<6000);if(f){aimAt(f.p.pos,new T.Vector3(0,0,1).applyQuaternion(f.p.quat).multiplyScalar(100));fire=true;}else{const a=live(M.escorts)[0];if(a)me.pos.copy(a.p.pos).add(new T.Vector3(0,300,0));}}
      else{const g=M.ground.targets.filter(e=>!e.dead).sort((a,b)=>b.strength-a.strength)[0];
        if(g&&M.ground.bombs(mine)>0&&!M.ground.falling){/* a bomb from straight above, then the guns */me.pos.set(g.x,g.y+60,g.z);me.quat.identity();me.speed=0;M.drop();}
        else if(g&&!M.ground.falling){aimAt(new T.Vector3(g.x,g.y+Math.max(1,g.top*.4),g.z),new T.Vector3(40,70,90));fire=true;}}}
    else{/* done: home, well back over our side */const h=M.homeAt||(M.homeAt=o.home(M));me.pos.copy(h);me.quat.identity();for(const q of foes)if(q.p.pos.distanceTo(me.pos)<2000){q.p.pos.y+=0;q.p.pos.x+=3000;}}
    if(!me.crashed)me.step(dt,{pitch:0,roll:0,yaw:0,throttle:.8},hAt);if(me.crashed){me.crashed=false;me.pos.y=hAt(me.pos.x,me.pos.z)+800;}
    fight.step(dt,fire,{pitch:0,roll:0,yaw:0,throttle:.8});M.step(dt);}
  if(!M.over)M.finish();M.end();return M;}
function flat(){const marks=[],div=[];for(let lon=8;lon<=52;lon+=4){div.push({side:'german',nation:'german',lat:33,lon,name:'g'});div.push({side:'allied',nation:'british',lat:27,lon:lon+1,name:'a'});}
  for(const [kindNo,side,lat,lon,name] of [[3,'german',36,30,'Nordhof'],[3,'allied',23,28,'Southam'],[1,'allied',22,32,'Southam'],[1,'german',37,26,'Nordstadt'],[0,'allied',24,20,'Field A'],[0,'german',36,40,'Feld G'],[5,'german',35.5,22,'Werk'],[5,'allied',24,40,'Works']])
    marks.push({kindNo,kind:'?',side,lat,lon,name,layout:0});
  const t={heightAt:()=>0,place:(lat,lon)=>[lon*1000,-lat*1000],size:[60000,60000],centre:[30000,-30000]};
  return {world:{t,marks},data:{squadrons:[],pilots:[],strings:new Map(),briefs:new Map(),divisions:[div],service:[]}};}
module.exports={fly,flat};
if(require.main===module){const Mi2=require('../redbaron/rbmission.js'),w=flat();let bad=0,n=0;
  for(const kind of Mi2.KINDS.map(k=>k.id))for(const [plane,side] of [[10,'german'],[36,'allied']]){n++;const M=fly(kind,w.world,w.data,{plane,side,map:0,limit:900,target:3,home:M=>M.home.clone()});
    const ok=M&&M.result&&M.result.success;if(!ok)bad++;console.log((ok?'ok    ':'FAIL  ')+kind+' ('+side+'): '+(M&&M.result?M.result.lines[0]+' in '+Math.round(M.time)+' s':'no mission'));}
  console.log(bad?'missions: '+bad+' of '+n+' FAILED':'missions: all '+n+' flown and won');process.exit(bad?1:0);}
