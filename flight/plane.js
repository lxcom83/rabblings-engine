/* Rabblings Engine, shared by the flight games: one plane in the air. Our own code.

     RabFlyPlane.plane(spec) -> {pos, quat, speed, throttle, vmax, vstall, crashed, onGround, step(dt, input, groundAt)}
       spec: {top, cruise} in mph and {climb} in feet a minute, as most flight games' aircraft tables give them;
             {roll, pitch, yaw}, optional: how quickly it answers the stick and rudder, 1 an ordinary scout
       input: {pitch -1..1 (pull back is up), roll -1..1 (right), yaw -1..1, throttle 0..1}
       groundAt(x, z): the ground's height in metres under a point

   Metres throughout: x east, y up, z south. Speed along the nose follows thrust, drag and the climb or dive; the nose
   turns by the stick, the rudder and, when banked, the lift; below the stall the nose drops and the plane sinks.
   Thrust and drag are set so that the plane reaches its top speed flat out, cruises at its cruise speed and climbs at its
   climb rate. A game with its own flight model can give its own plane instead: anything with the same fields will fly. */
(function(root){
'use strict';
const MPH=0.44704,FPM=0.00508,G=9.81;
function plane(spec){spec=spec||{top:110,cruise:90,climb:1000};
  const vmax=Math.max(30,spec.top*MPH),vc=Math.max(vmax*.5,Math.min(vmax*.95,spec.cruise*MPH)),rc=Math.max(1,spec.climb*FPM);
  const C=rc*G/(vc*(vmax*vmax-vc*vc)),A=C*vmax*vmax,vstall=vmax*.42;
  const k=(v,lo,hi)=>Math.max(lo,Math.min(hi,v||1)),kr=k(spec.roll,.3,2),kp=k(spec.pitch,.3,2),ky=k(spec.yaw,.3,2.5);   /* how quickly this plane rolls, pitches and yaws, 1 an ordinary scout */
  const P={pos:new (root.THREE?root.THREE.Vector3:Object)(),speed:vc,throttle:.8,vmax,vstall,crashed:false,onGround:false,
    quat:null,vel:null,
    /* input: {pitch -1..1 (pull back is up), roll -1..1 (right), yaw -1..1, throttle 0..1} */
    step(dt,inp,groundAt){const T=root.THREE;if(P.crashed)return;const q=P.quat,fwd=new T.Vector3(0,0,-1).applyQuaternion(q),up=new T.Vector3(0,1,0).applyQuaternion(q),right=new T.Vector3(1,0,0).applyQuaternion(q);
      P.throttle=Math.max(0,Math.min(1,inp.throttle));const v=P.speed,ctrl=Math.min(1,v/vc),sin=fwd.y;
      /* speed: thrust less drag less the slope's share of gravity */
      P.speed=Math.max(0,v+(P.throttle*A-C*v*v-G*sin)*dt);
      /* turning: stick and rudder, weaker when slow; the lift turns a banked plane and holds the nose up if fast enough */
      const bank=Math.asin(Math.max(-1,Math.min(1,right.y))),lift=Math.min(1.25,(v/vstall)*(v/vstall)*.55);
      const pr=(inp.pitch*1.25*ctrl*kp)+(lift*Math.cos(bank)-up.y)*G/Math.max(15,v)*0;   /* level flight is held by the lift */
      const sag=v<vstall?(1-v/vstall)*1.2:0;   /* the stall: the nose falls */
      const rr=inp.roll*2.2*ctrl*kr,yr=inp.yaw*.45*ctrl*ky;
      const turnRate=G*Math.tan(Math.max(-1.2,Math.min(1.2,bank)))/Math.max(15,v)*Math.min(1,lift);   /* a banked plane turns */
      const dq=new T.Quaternion();
      dq.setFromAxisAngle(right,(pr-sag*Math.max(0,fwd.y+.6))*dt);q.premultiply(dq);
      dq.setFromAxisAngle(fwd,rr*dt);q.premultiply(dq);
      dq.setFromAxisAngle(up,yr*dt);q.premultiply(dq);
      dq.setFromAxisAngle(new T.Vector3(0,1,0),turnRate*dt);q.premultiply(dq);
      q.normalize();
      const f2=new T.Vector3(0,0,-1).applyQuaternion(q);let vy=0;if(v<vstall)vy=-(1-v/vstall)*8;   /* sinking when stalled */
      P.pos.addScaledVector(f2,P.speed*dt);P.pos.y+=vy*dt;
      const gh=groundAt?groundAt(P.pos.x,P.pos.z):0;if(P.pos.y<gh+1.5){P.pos.y=gh+1.5;if(P.speed>vstall*.7||f2.y<-.15)P.crashed=true;else{P.onGround=true;P.speed*=Math.pow(.6,dt);}}else P.onGround=false;}};
  return P;}
const api={plane,MPH,FPM,G};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyPlane=api;
})(typeof window!=='undefined'?window:globalThis);
