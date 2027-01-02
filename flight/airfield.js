/* Rabblings Engine, shared by the flight games: computer pilots taking off from a field and landing on one. Our own code.

     RabFlyAirfield.park(plane, {x, z, heading, heightAt})   sets a plane on the ground: on its wheels, tail down, still,
                                                             nose along heading (radians, 0 north, as fight.js turns: -z)
     RabFlyAirfield.takeoff(e, {heading, wait, climb, to})   gives a fight entry (flight/fight.js) a take-off: it waits
                                                             wait seconds, rolls with the throttle open, lifts off at its
                                                             speed, climbs straight ahead to climb metres over the ground
                                                             (150 if not given) and then turns for to (a point, optional)
     RabFlyAirfield.land(e, {x, z, heading, heightAt, cleared, done(e)})  gives it a landing at the place x, z. Not cleared
                                                             (cleared: false; set e.phase.cleared later) it circles the place
                                                             at its waiting height. Cleared, it comes down to the approach,
                                                             steers for a point on the line in that slides down to the place
                                                             as it nears, slows as it gets low, goes round again if it is
                                                             badly placed, flares, rolls out and stops; done(e) is called
                                                             then (a mission takes it away)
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
/* metres, metres a second, radians. wait, join, short, again: the circles flown (radius r, height h over the field, speed v):
   waiting for his turn; coming down to the approach; lined up too badly to go on; too high over the place. below: how low
   the approach begins. slide, turnIn, far: how far up the line the point steered for is (a share of the way left, and more
   the worse he is lined up, of far at most). slope, top: the height of the approach. low: the height kept until the last
   glide. speedAt: the speed at height h is speedAt * h^(1/4). off, across: the worst angle to the place, and off the line,
   he goes on with; grace: seconds before he is judged again; tries: after so many goes round he comes in from the other end (a
   hill under the way in), run metres on along the field */
const RULES={climb:150,rotate:1.18,climbAngle:.14,glide:.075,approach:1.22,flare:7,stop:1.2,wait:0,
  circle:{wait:{r:2500,h:400,v:40},join:{r:2500,h:180,v:40},short:{r:2200,h:85,v:40},again:{r:2200,h:90,v:60}},below:270,slide:.6,turnIn:.4,far:2250,slope:.055,top:150,low:60,speedAt:14,off:1.05,across:1.75,grace:20,tries:2,run:600};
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
  e.phase={kind:'land',stage:o.cleared===false?'wait':'join',cleared:o.cleared!==false,t:0,x:o.x,z:o.z,heading:h,fx:-Math.sin(h),fz:-Math.cos(h),ok:0,tries:0,done:o.done||null,R};e.passive=true;return e.phase;}
function turnAbout(P){P.x+=P.fx*P.R.run;P.z+=P.fz*P.R.run;P.heading=wrap(P.heading+Math.PI);P.fx=-P.fx;P.fz=-P.fz;P.ok=0;}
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
  if(P.kind==='land'){const tx=P.x,tz=P.z,dist=(p.pos.x-tx)*P.fx+(p.pos.z-tz)*P.fz,way=Math.hypot(p.pos.x-tx,p.pos.z-tz),gT=heightAt?heightAt(tx,tz):g;   /* dist: along the line in (minus before the place) */
    const V=Math.max(1,p.speed),top=(p.vmax||60)*.85,slow=vs*R.approach;
    /* fly: a height over the sea, a speed and a heading. The path is held by the stick, the speed by the throttle */
    const fly=(y,v,h,bank,sink,down)=>{const s=hold(p,A,h,0,{bank}),vy=p.vel?p.vel.y:V*Math.sin(A.pitch),err=y-p.pos.y,want=clamp(err*.25-(down||0),-Math.min(sink||9,V*.3),V>slow?Math.min(3.5,V*.09):0);
      s.pitch=clamp((want-vy)/V*3.2+Math.abs(A.bank)*.45+(1/Math.max(.5,Math.cos(A.bank))-1)*.8,-.6,V<slow?.25:.8);Object.assign(inp,s);
      inp.throttle=clamp(.42+(clamp(v,slow,top)-V)*.09+want*.07,0,1);};
    /* round the place, at c.r from it: straight in from far off, straight out from close by; the height is over the higher of the field and what lies ahead */
    const round=c=>{const to=headingTo(p.pos.x,p.pos.z,tx,tz),off=Math.PI/2*(1+clamp((c.r-way)/400,-1,1)),side=wrap(A.yaw-to)>=0?1:-1;let gr=Math.max(g,gT);if(heightAt)for(const k of [250,600,1000])gr=Math.max(gr,heightAt(p.pos.x+A.f.x*k,p.pos.z+A.f.z*k));
      fly(gr+c.h,c.v,to+side*off,.8);};
    /* placed well enough to come in: the place not too far round from the way in, and he not turned too far off it */
    const miss=Math.abs(wrap(A.yaw-P.heading)),good=()=>miss<R.across&&Math.abs(wrap(P.heading-headingTo(p.pos.x,p.pos.z,tx,tz)))<R.off;
    if(P.stage==='wait'){if(!P.cleared){round(R.circle.wait);return {inp,shoot:false};}P.stage='join';P.t=0;}
    if(P.stage==='join'){if(p.pos.y-gT<R.below){P.stage='approach';P.t=0;P.ok=0;}else{round(R.circle.join);return {inp,shoot:false};}}
    if(P.stage==='again'||P.stage==='short'){if(way>R.circle[P.stage].r*.6&&good()){P.stage='approach';P.t=0;P.ok=R.grace;}else{round(R.circle[P.stage]);return {inp,shoot:false};}}
    if(P.stage==='approach'){const hT=p.pos.y-gT;
      if(P.t>P.ok&&way<R.far*1.3&&!(hT<R.low*1.1&&miss<.5&&way<R.low/R.glide)){   /* not on the last glide, when the place goes by under him */if(!good()){P.stage='short';P.t=0;round(R.circle.short);return {inp,shoot:false};}P.ok=P.t+R.grace;}
      if(way<60&&hT>16||dist>350&&miss<.6&&way<900){P.stage='again';P.t=0;if(++P.tries%R.tries===0)turnAbout(P);round(R.circle.again);return {inp,shoot:false};}
      /* the point steered for: up the line by part of the way left, and further the worse he is lined up */
      const up=Math.min(R.far,R.slide*way+R.turnIn*Math.sin(miss/2)*Math.min(R.far,way+400)),ax=tx-P.fx*up,az=tz-P.fz*up;
      const off=(p.pos.x-tx)*-P.fz+(p.pos.z-tz)*P.fx,last=way<R.low/R.glide&&miss<.9&&Math.abs(off)<Math.max(40,-dist*.4),   /* the last glide: on the line in, and near */
        h=last?Math.max(0,-dist)*R.glide:Math.min(R.top,Math.max(R.low,R.slope*up)),aim=hT<15?P.heading+clamp(off/250,-.12,.12):headingTo(p.pos.x,p.pos.z,ax,az);
      fly((last?gT:Math.max(gT,g))+h,Math.min(R.speedAt*Math.pow(Math.max(1,agl),.25),miss<.5?slow*(1+Math.max(0,way-500)/1400):99),aim,hT<25?.2:.7,Math.max(1.6,hT*.09),last?V*R.glide:0);
      if(agl<R.flare&&last){P.stage='flare';P.t=0;}return {inp,shoot:false};}
    if(P.stage==='flare'){/* wings level, the throttle shut, the nose held up so it settles */const vy=p.vel?p.vel.y:0,wantVy=-clamp(agl*.22,.4,2.2);
      inp.roll=clamp(A.bank*2.5,-1,1);inp.yaw=clamp(wrap(P.heading-A.yaw)*.8,-1,1)*.3;inp.pitch=clamp((wantVy-vy)*.35+(A.pitch<-.02?.3:0),-.3,.8);inp.throttle=0;
      if(V<vs*1.02&&vy<-1)inp.throttle=.5;   /* dropping: a touch of engine */
      if(agl>R.flare*2.5){P.stage='again';P.t=0;if(++P.tries%R.tries===0)turnAbout(P);}
      if(p.onGround){P.stage='roll';P.t=0;}return {inp,shoot:false};}
    if(P.stage==='roll'){if(!p.onGround&&agl>(p.model&&p.model.gear||1.5)+.5){P.stage='flare';return {inp,shoot:false};}   /* bounced: settle it again */
      inp.throttle=0;inp.pitch=p.speed>vs*.9?-.3:.6;inp.brake=p.speed>vs*.9?.3:1;inp.yaw=clamp(wrap(P.heading-A.yaw)*2,-1,1);   /* held down while it could still fly, then the stick back: the tail down and the skid dragging */
      if(p.speed<R.stop){P.stage='stopped';e.landed=true;e.phase=null;if(P.done)P.done(e);}return {inp,shoot:false};}}
  return null;}
function leave(fight,e){const i=fight&&fight.planes?fight.planes.indexOf(e):-1;if(i>=0)fight.planes.splice(i,1);e.gone=true;if(e.model)e.model.visible=false;}
const api={RULES,park,takeoff,land,think,leave,headingTo,axes,hold};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyAirfield=api;
})(typeof window!=='undefined'?window:globalThis);
