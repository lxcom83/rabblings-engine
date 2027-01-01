/* Rabblings Engine, shared by the flight games: a flight's plan as its leader flies it. Formations that change from one
   waypoint to the next, and waypoints held for a time (a patrol, a loiter) before the flight moves on. Our own code.

     RabFlyPlan.slots(formation, n, {spacing, unit}) -> [null, {x, y, z}, ...]   where each plane of a flight of n keeps
              station, in metres right, up and back of the leader (flight/fight.js slot). formation: {slots: [{ref,
              bearing, elev, dist}]}: for the second plane on, the plane it keeps station on (0 the leader), the bearing
              from that plane's nose (degrees, clockwise: 90 abreast to the right, 180 straight behind), how far above
              (degrees) and how far off (in unit metres: 0.3048 when the distances are feet, as Red Baron's are),
              times spacing. A place the formation has no slot for goes in trail behind the last that has one (ours).
     RabFlyPlan.FORMATIONS                our own few, in that form, for a game that has none (vic, echelon, line, trail)
     RabFlyPlan.tick(e, dt)               a fight entry's time at the waypoint it is holding (fight.js calls it each step)
     RabFlyPlan.follow(e, dt) -> {aim, throttle, holding}   the way to fly a route whose points may carry hold (seconds):
              to each point in turn; at a point with a hold, round it (a circle of orbit metres, ours: 700) until the
              time is up, then on. Fight.js uses it for a route with any hold, and keeps its own for the rest.
     RabFlyPlan.formationAt(e)            the index of the route point the plane is on its way to or holding at
   Nothing here is any one game's: a game gives its own formations (Red Baron's are read from its FORMATNS.DAT) and its
   own holds (a waypoint's time). */
(function(root){
'use strict';
const D=Math.PI/180;
/* our own formations, for games with none of their own (distances in metres) */
const FORMATIONS={
  vic:{name:'vic',slots:[{ref:0,bearing:135,elev:-4,dist:30},{ref:0,bearing:-135,elev:-4,dist:30},{ref:1,bearing:135,elev:-4,dist:30},{ref:2,bearing:-135,elev:-4,dist:30}]},
  echelon:{name:'echelon right',slots:[{ref:0,bearing:135,elev:-4,dist:30},{ref:1,bearing:135,elev:-4,dist:30},{ref:2,bearing:135,elev:-4,dist:30}]},
  line:{name:'line abreast',slots:[{ref:0,bearing:90,elev:0,dist:40},{ref:0,bearing:-90,elev:0,dist:40},{ref:1,bearing:90,elev:0,dist:40}]},
  trail:{name:'in trail',slots:[{ref:0,bearing:180,elev:-4,dist:40},{ref:1,bearing:180,elev:-4,dist:40},{ref:2,bearing:180,elev:-4,dist:40}]}};
function slots(F,n,o){o=o||{};const unit=o.unit||1,k=(o.spacing||1)*unit,out=[null];const S=(F&&F.slots)||[];
  for(let i=1;i<n;i++){const s=S[i-1];let base={x:0,y:0,z:0},sl;
    if(s){const b=out[s.ref|0]||{x:0,y:0,z:0},h=s.dist*k*Math.cos(s.elev*D);base=b;sl={x:h*Math.sin(s.bearing*D),y:s.dist*k*Math.sin(s.elev*D),z:-h*Math.cos(s.bearing*D)};}
    else{base=out[i-1]||{x:0,y:0,z:0};sl={x:0,y:-1,z:(o.trail||40)};}   /* (ours) no slot for this place: in trail behind the one before */
    out.push({x:base.x+sl.x,y:base.y+sl.y,z:base.z+sl.z});}
  return out;}
/* the time at a held waypoint runs on while the flight fights; when it is up the flight is on its way to the next */
function tick(e,dt){if(!e.holding)return;e.held=(e.held||0)+dt;const R=e.route,w=R&&R[Math.min(e.wp|0,R.length-1)];
  if(w&&e.held>=(w.hold||0)){e.holding=false;e.held=0;if(e.wp<R.length-1)e.wp++;else if(e.loop)e.wp=0;else e.routeDone=true;}}
function formationAt(e){return e.route?Math.min(e.wp|0,e.route.length-1):0;}
function follow(e,dt){const THREE=root.THREE,p=e.p.pos,R=e.route,i=Math.min(e.wp|0,R.length-1),w=R[i],d=Math.hypot(w.x-p.x,w.z-p.z),orbit=w.orbit||700;
  const next=()=>{e.holding=false;e.held=0;if(e.wp<R.length-1)e.wp++;else if(e.loop)e.wp=0;else e.routeDone=true;};
  if(!e.holding&&d<350+(w.hold>0?orbit*.6:0)){if(w.hold>0){e.holding=true;e.held=0;}else next();}
  if(e.holding&&e.held>=w.hold)next();
  if(e.holding){/* round the point, keeping orbit metres off it, at its height (left about, ours) */const rx=p.x-w.x,rz=p.z-w.z,L=Math.hypot(rx,rz)||1,ux=rx/L,uz=rz/L,tx=-uz,tz=ux,pull=(L-orbit)/orbit;
    const aim=new THREE.Vector3(tx-ux*pull*1.5,0,tz-uz*pull*1.5).normalize().multiplyScalar(400);aim.y=(w.y-p.y)*.6;return {aim,throttle:.75,holding:true};}
  return {aim:new THREE.Vector3(w.x-p.x,w.y-p.y,w.z-p.z),throttle:.85,holding:false};}
const api={FORMATIONS,slots,tick,follow,formationAt};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyPlan=api;
})(typeof window!=='undefined'?window:globalThis);
