/* Rabblings Engine: Red Baron 3D, the machine guns on the ground along the front. Our own code; the rule was read from the
   program (Baron.exe 0x4fcb50 to 0x4fe2a5: the ground forces' guns, entities 08 01 Allied and 08 05 German), its figures in
   rulesets/redbaron/sky.yaml, ground_guns.

     RabRBGuns.create({THREE, fight, rules, aim}) -> {add({x, y, z, side}), step(dt, at), guns, count, firing()}
       add    a gun where a layout stands it; step moves every gun within rules.awake of at (the player) on
       aim    the game's own slider for how well the other side shoots, 0 to 1 (1: as the program has it at its hardest)

   What it does (certain): a gun looks for an enemy plane within a mile and between 10 and 85 degrees up, and takes a few
   seconds to lay on it; it fires bursts of one to three seconds at 500 rounds a minute, with a pause that grows with the
   distance; the round leaves at 1750 feet a second. Each time it starts on a plane, or has not fired for 2.5 seconds, the gun points up to
   eight degrees off, and the aim closes on where the plane will be at 1.6 a second, wandering a fifth of a degree. */
(function(root){
'use strict';
const RULES={range:5280,low:10,high:85,lay:7,burst:[1,2],pause:3,pause_foot:.001,rpm:500,speed:1750,life:2.9,base:8,noise:.18,converge:1.6,reset:2.5,keep:[5,23],awake:18480,muzzle:5,damage:1};
const FT=.3048,DEG=Math.PI/180;
function create(o){const T=o.THREE,fight=o.fight,R=Object.assign({},RULES,o.rules||{}),rnd=o.rnd||Math.random,guns=[],wild=(1-Math.max(0,Math.min(1,o.aim==null?1:o.aim)))*2+1;let clock=0;
  const range=R.range*FT,speed=R.speed*FT;
  function add(g){const e={p:{pos:new T.Vector3(g.x,g.y+R.muzzle*FT,g.z),speed:0,quat:new T.Quaternion()},side:g.side,ai:true,ground:true,name:g.side==='german'?'a German machine gun':'an Allied machine gun',hits:0,shots:0,
      foe:null,t:0,keep:0,on:false,az:0,el:0,at:-99,acc:0,gone:g.gone||null};guns.push(e);return e;}
  const el=(d)=>Math.atan2(d.y,Math.hypot(d.x,d.z));
  const sees=(e,q)=>{if(q.dead||q.down||q.side===e.side||q.still)return false;const d=q.p.pos.clone().sub(e.p.pos),L=d.length();if(L>range)return false;const a=el(d)/DEG;return a>=R.low&&a<=R.high;};
  function pick(e){let b=null,bd=1e18;for(const q of fight.planes){if(!sees(e,q))continue;const d=q.p.pos.distanceToSquared(e.p.pos);if(d<bd){bd=d;b=q;}}return b;}
  function step(dt,at){clock+=dt;const aw=(R.awake*FT)**2;
    for(const e of guns){if(at){const dx=at.x-e.p.pos.x,dz=at.z-e.p.pos.z;if(dx*dx+dz*dz>aw){e.on=false;e.foe=null;continue;}}if(e.gone&&e.gone()){e.on=false;e.foe=null;continue;}
      e.keep-=dt;if(!e.foe||e.keep<=0||!sees(e,e.foe)){e.seek=(e.seek||0)-dt;if(e.foe||e.seek<=0){e.seek=.5;const was=e.foe;e.foe=pick(e);if(e.foe&&e.foe!==was){e.on=false;e.t=R.lay;e.keep=R.lay+R.keep[0]+rnd()*(R.keep[1]-R.keep[0]);}else if(e.foe)e.keep=R.keep[0]+rnd()*(R.keep[1]-R.keep[0]);}}
      if(!e.foe){e.on=false;continue;}
      e.t-=dt;const q=e.foe,d=q.p.pos.clone().sub(e.p.pos),L=d.length();
      if(e.t<=0){e.on=!e.on;if(e.on)e.t=R.burst[0]+rnd()*R.burst[1];else{const p=R.pause+L/FT*R.pause_foot;e.t=p+rnd()*p;}}
      if(!e.on)continue;
      /* where the plane will be when the round comes, and the drop on the way */
      const tf=L/speed,v=q.p.vel&&q.p.vel.lengthSq()>1?q.p.vel:new T.Vector3(0,0,-1).applyQuaternion(q.p.quat).multiplyScalar(q.p.speed||0),w=d.addScaledVector(v,tf);w.y+=4.905*tf*tf;
      const az=Math.atan2(w.x,w.z)/DEG,up=el(w)/DEG,a=rnd()*2-1,b=rnd()*2-1;
      if(clock-e.at>R.reset){e.az=az+a*R.base;e.el=up+b*R.base;}
      else{const k=Math.min(1,R.converge*dt);e.az+=(Math.atan2(Math.sin((az-e.az)*DEG),Math.cos((az-e.az)*DEG))/DEG+a*R.noise*wild)*k;e.el+=(up-e.el+b*R.noise*wild)*k;}
      e.at=clock;if(e.el<R.low||e.el>R.high)continue;
      e.acc+=dt*R.rpm/60;while(e.acc>=1){e.acc--;const c=Math.cos(e.el*DEG),f=new T.Vector3(Math.sin(e.az*DEG)*c,Math.sin(e.el*DEG),Math.cos(e.az*DEG)*c);
        const r={pos:e.p.pos.clone(),vel:f.multiplyScalar(speed),life:R.life,from:e,dmg:R.damage,tracer:(e.shots++%4)===0};r.start=r.pos.clone();fight.bullets.push(r);}}}
  return {add,step,guns,get count(){return guns.length;},firing:()=>guns.filter(g=>g.on)};}
const api={create,RULES};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBGuns=api;
})(typeof window!=='undefined'?window:globalThis);
