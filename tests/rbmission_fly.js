/* Red Baron 3D: each mission flown headless by a script, to show it starts and can be won. Used by tests/redbaron.js.
   fly(kind, world, data, opts) -> the mission when it is over (mission.result), or null if it could not start. */
const T=global.THREE,F=require('../redbaron/rbfly.js'),Fi=require('../flight/fight.js'),Mi=require('../redbaron/rbmission.js');
function fly(kind,world,data,o){o=o||{};let seed=o.seed||7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  const scene={add(){},remove(){}},hAt=world.t.heightAt,fight=Fi.create(T,scene,{heightAt:hAt});
  const specs=o.specs||[],spec=id=>specs[id]||{top:id<19?115:120,cruise:95,climb:1000};
  const me=F.plane(spec(o.plane));me.pos=new T.Vector3();me.quat=new T.Quaternion();const mine=fight.addPlane(me,{side:o.side,name:'player',hp:1e6});mine.ownStep=true;
  const spawn=(id,op)=>{const p=F.plane(spec(id));p.pos=op.pos.clone();p.quat=op.quat.clone();return fight.addPlane(p,Object.assign({},op,{ai:true}));};
  const M=Mi.start({THREE:T,scene,world,fight,me:mine,myId:o.plane,side:o.side,map:o.map||0,kind,target:o.target,data,spawn,names:o.names||[],specs:specs.length?specs:new Array(48).fill(null).map((x,i)=>spec(i)),has:()=>true,rnd,
    objectsOf:i=>world.files?Mi.layoutObjects(world.files,world.marks[i],world.t.place(world.marks[i].lat,world.marks[i].lon,world.marks[i].kindNo===0),hAt):null});
  const dt=1/60,fwd=new T.Vector3(),aimAt=(p,back,up)=>{/* sit behind p, pointing at it */const d=new T.Vector3(1,0,0).applyQuaternion(mine.aimQ||new T.Quaternion());
      const from=p.clone().add(back);me.pos.copy(from);const m=new T.Matrix4().lookAt(from,p,new T.Vector3(0,1,0));me.quat.setFromRotationMatrix(m);me.speed=50;};
  let t=0;const live=a=>a.filter(e=>!e.dead);
  while(!M.over&&t<o.limit){t+=dt;let fire=false;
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
module.exports={fly};
