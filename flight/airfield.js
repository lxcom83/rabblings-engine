/* Rabblings Engine, shared by the flight games: computer pilots taking off from a field and landing on one. Our own code.

     RabFlyAirfield.park(plane, {x, z, heading, heightAt})   sets a plane on the ground: on its wheels, tail down, still,
                                                             nose along heading (radians, 0 north, as fight.js turns: -z)
     RabFlyAirfield.takeoff(e, {heading, wait, climb, to})   gives a fight entry (flight/fight.js) a take-off: it waits
                                                             wait seconds, rolls with the throttle open, lifts off at its
                                                             speed, climbs straight ahead to climb metres over the ground
                                                             (150 if not given) and then turns for to (a point, optional)
     RabFlyAirfield.land(e, {x, z, heading, heightAt, gate, done(e)})  gives it a landing on the field at x, z: it flies to a
                                                             point gate metres out on the line in (2500), comes down the
                                                             approach at its approach speed, flares, rolls out and
                                                             stops; done(e) is called then (a mission takes it away)
     RabFlyAirfield.think(e, dt, heightAt) -> {inp, shoot} or null   the stick while a take-off or landing is under way;
                                                             null when there is none (the fight's own AI flies). fight.js
                                                             asks this first, when this file is loaded
     RabFlyAirfield.leave(fight, e)                          takes a plane that has landed out of the fight and hides it
     RabFlyAirfield.RULES                                    our figures (a game's ruleset may give its own: rules option)

   How the plane flies on the ground is flight/plane.js's (rolling, the tail rising, lifting off, touching down, the
   crash if it comes down too hard or not level). What is here is only the pilot's hands. Take-off is into the heading
   given; a game that knows its fields' own take-off direction gives it. Every stage is written on e.phase ({kind,
   stage, t}) so a test or a HUD can follow it. */
(function(root){
'use strict';
const RULES={climb:150,rotate:1.18,climbAngle:.14,gate:2500,glide:.07,approach:1.32,flare:9,stop:1.2,wait:0};
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const T=()=>root.THREE;
function yawQ(h,pitch){const THREE=T(),q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),h);if(pitch)q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),pitch));return q;}
/* the heading (radians, as yawQ takes it) of the way from a to b, on the map */
const headingTo=(ax,az,bx,bz)=>Math.atan2(-(bx-ax),-(bz-az));
function park(p,o){const THREE=T(),g=o.heightAt?o.heightAt(o.x,o.z):0,M=p.model||{gear:1.5,ga:.19};
  p.pos.set(o.x,g+(M.gear||1.5),o.z);p.quat=p.quat||new THREE.Quaternion();p.quat.copy(yawQ(o.heading,M.ga||.19));p.speed=0;p.throttle=0;p.power=0;p.onGround=true;p.crashed=false;
  if(p.vel)p.vel.set(0,0,0);return p;}
function rules(e,o){return Object.assign({},RULES,e&&e.airRules||{},o&&o.rules||{});}
function takeoff(e,o){o=o||{};const R=rules(e,o);e.phase={kind:'takeoff',stage:o.wait>0?'wait':'roll',t:0,wait:o.wait||R.wait,heading:o.heading,climb:o.climb||R.climb,to:o.to||null,R};return e.phase;}
function land(e,o){const R=rules(e,o),p=e.p.pos,h=o.heading!=null?o.heading:headingTo(p.x,p.z,o.x,o.z);
  const gate=o.gate||R.gate,fx=-Math.sin(h),fz=-Math.cos(h);   /* the line in: along heading, the gate behind the field */
  e.phase={kind:'land',stage:'gate',t:0,x:o.x,z:o.z,heading:h,gx:o.x-fx*gate,gz:o.z-fz*gate,fx,fz,done:o.done||null,R};e.passive=true;return e.phase;}
/* the plane's own axes and angles */
function axes(p){const THREE=T(),q=p.quat,f=new THREE.Vector3(0,0,-1).applyQuaternion(q),r=new THREE.Vector3(1,0,0).applyQuaternion(q),u=new THREE.Vector3(0,1,0).applyQuaternion(q);
  return {f,r,u,bank:Math.atan2(r.y,u.y),pitch:Math.asin(clamp(f.y,-1,1)),yaw:Math.atan2(-f.x,-f.z)};}
const wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a;};
/* wings to a bank that turns onto a heading, nose to a pitch: the stick for it (small, steady hands) */
function hold(p,A,heading,pitch,o){const err=wrap(heading-A.yaw),bankTo=clamp(err*1.6,-(o&&o.bank||.5),o&&o.bank||.5);
  const roll=clamp((bankTo-A.bank)*-2.2,-1,1);   /* roll right (+) lowers the right wing: bank as atan2(r.y, u.y) goes down */
  const pull=clamp((pitch-A.pitch)*4+Math.abs(A.bank)*.5,-1,1),yaw=clamp(err*1.2,-1,1)*.5;return {roll,pitch:pull,yaw};}
function think(e,dt,heightAt){const P=e.phase;if(!P)return null;const p=e.p,A=axes(p),R=P.R,vs=p.vs||p.vstall||20,g=heightAt?heightAt(p.pos.x,p.pos.z):0,agl=p.pos.y-g;P.t+=dt;
  const inp={pitch:0,roll:0,yaw:0,throttle:0,brake:0};
  if(P.kind==='takeoff'){
    if(P.stage==='wait'){if(P.t>=P.wait){P.stage='roll';P.t=0;}return {inp,shoot:false};}
    if(P.stage==='roll'){inp.throttle=1;inp.yaw=clamp(wrap(P.heading-A.yaw)*3,-1,1);   /* the rudder keeps him straight (left is +) */
      inp.pitch=p.speed>vs*R.rotate?.45:p.speed>vs*.5?-.15:0;   /* the tail up, then off */
      if(!p.onGround&&agl>3){P.stage='climb';P.t=0;}return {inp,shoot:false};}
    if(P.stage==='climb'){const s=hold(p,A,P.heading,R.climbAngle,{bank:.12});Object.assign(inp,s);inp.throttle=1;
      if(p.speed<vs*1.3)inp.pitch=Math.min(inp.pitch,(p.speed/vs-1.2)*3);
      if(agl>=P.climb){e.phase=null;e.tookOff=true;if(P.to&&e.route==null&&!e.lead)e.route=[P.to];}return {inp,shoot:false};}}
  if(P.kind==='land'){const tx=P.x,tz=P.z,dist=(p.pos.x-tx)*P.fx+(p.pos.z-tz)*P.fz,side=(p.pos.x-tx)*-P.fz+(p.pos.z-tz)*P.fx;   /* dist: along the line in (minus before the field), side: off it, to the right */
    const want=vs*R.approach;
    if(P.stage==='gate'){/* to the gate, at the approach's height there */const gx=P.gx,gz=P.gz,d=Math.hypot(gx-p.pos.x,gz-p.pos.z),h=headingTo(p.pos.x,p.pos.z,gx,gz),gh=(heightAt?heightAt(gx,gz):g)+R.gate*R.glide;
      const s=hold(p,A,h,clamp((gh-p.pos.y)/Math.max(400,d)*1.5,-.08,.1),{bank:.6});Object.assign(inp,s);inp.throttle=clamp(.55+(want*1.15-p.speed)*.06,.15,1);
      if(d<450||(dist>-R.gate*1.1&&dist<-200&&Math.abs(side)<350&&Math.abs(wrap(P.heading-A.yaw))<.5)){P.stage='final';P.t=0;}return {inp,shoot:false};}
    if(P.stage==='final'){/* down the line: aim at the field along the glide, the speed by the throttle */const ahead=Math.max(60,-dist),aimY=g+(-dist)*R.glide,h=P.heading+clamp(side/Math.max(250,ahead)*1.2,-.35,.35);
      const glide=clamp((aimY-p.pos.y)/180-R.glide,-.16,.05);const s=hold(p,A,h,glide+.02,{bank:.3});Object.assign(inp,s);inp.throttle=clamp(.32+(want-p.speed)*.08,0,1);
      if(agl<R.flare){P.stage='flare';P.t=0;}if(dist>900){P.stage='gate';P.gx=tx-P.fx*R.gate;P.gz=tz-P.fz*R.gate;}return {inp,shoot:false};}
    if(P.stage==='flare'){/* wings level, the throttle shut, the nose held up so it settles */const vy=p.vel?p.vel.y:0,wantVy=-clamp(agl*.22,.4,2.2);
      inp.roll=clamp(A.bank*2.5,-1,1);inp.yaw=clamp(wrap(P.heading-A.yaw)*.8,-1,1)*.3;inp.pitch=clamp((wantVy-vy)*.35+(A.pitch<-.02?.3:0),-.3,.8);inp.throttle=0;
      if(p.onGround){P.stage='roll';P.t=0;}return {inp,shoot:false};}
    if(P.stage==='roll'){inp.throttle=0;inp.pitch=.6;inp.brake=1;inp.yaw=clamp(wrap(P.heading-A.yaw)*2,-1,1);   /* the stick back: the tail down and the skid dragging */
      if(p.speed<R.stop){P.stage='stopped';e.landed=true;e.phase=null;if(P.done)P.done(e);}return {inp,shoot:false};}}
  return null;}
function leave(fight,e){const i=fight&&fight.planes?fight.planes.indexOf(e):-1;if(i>=0)fight.planes.splice(i,1);e.gone=true;if(e.model)e.model.visible=false;}
const api={RULES,park,takeoff,land,think,leave,headingTo,axes};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyAirfield=api;
})(typeof window!=='undefined'?window:globalThis);
