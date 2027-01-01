/* Rabblings Engine, shared by the submarine games: torpedoes and the torpedo data computer (TDC). Our own code, from the published figures. Plain JS.

     RabDeepTorpedo.TYPES   G7a (steam: 44, 40 or 30 kn for 5, 7.5 or 12.5 km, and a trail of bubbles)
                            G7e (electric: 30 kn for 5 km, no trail); both a 280 kg warhead, armed after 300 m
     RabDeepTorpedo.fire({type, setting, x, z, heading, course, depth, seed, dud}) -> torpedo
       course is the gyro's course (radians); the torpedo leaves along heading and turns onto it. depth its running
       depth (m). torpedo.step(dt, seaState) -> moves it; t.run (m run), t.done (why it stopped), t.broached
     RabDeepTorpedo.strike(t, ship, seaState) -> null | {hit: true, dud, under, x, z, at (-1 stern .. 1 bow)}
                            whether the torpedo meets a ship this step: ship {x, z, heading, length, beam, draft}
                            (passing under the keel when it runs deeper than the draught)
     RabDeepTorpedo.solve(own, target, speed, o) -> {course, gyro, time, range, x, z, ok, why}
                            the firing solution: own {x, z, heading}, target {x, z, course, speed (m/s)}, the
                            torpedo's speed (m/s); o {stern, reach (m), max gyro (radians, 90 degrees)}
     RabDeepTorpedo.tdc({seed}) -> the computer: lock(id, truth), observe(dt, truth, own, zoom), estimate() ->
                            {x, z, range, bearing, course, speed, error}, solution(own, torpedo speed, o), lost()
       It estimates the target's range, speed and course from what is seen: rough at first (a fair guess by eye),
       better the longer it is watched and the higher the zoom, as a crew working the stadimeter and plot would. */
(function(root){
'use strict';
const KN=1852/3600,TAU=Math.PI*2,clamp=(v,a,b)=>v<a?a:v>b?b:v;
const TYPES={G7a:{name:'G7a',why:'Steam: fast, long-ranged, leaves a trail of bubbles',settings:[{kn:44,range:5000},{kn:40,range:7500},{kn:30,range:12500}],wake:true,warhead:280,arm:300},
  G7e:{name:'G7e',why:'Electric: no trail to give it away, slower and shorter',settings:[{kn:30,range:5000}],wake:false,warhead:280,arm:300}};
function rng(seed){let s=(Math.imul((seed>>>0)^0x9e3779b9,0x85ebca6b)^((seed>>>0)>>>13))>>>0||7;for(let i=0;i<4;i++){s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;}return ()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};}
const angDiff=(a,b)=>{let d=(a-b)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;return d;};
let NEXT=1;
/* o.spec: a game's own torpedo in TYPES' shape ({name, settings: [{kn, range}], wake, warhead, arm}) instead of a name */
function fire(o){const T=o.spec||TYPES[o.type]||TYPES.G7e,set=T.settings[clamp(o.setting|0,0,T.settings.length-1)],R=rng(o.seed||Math.floor(Math.random()*1e9));
  const t={id:NEXT++,type:T.name,wake:T.wake,speed:set.kn*KN,range:set.range,arm:T.arm,x:o.x,z:o.z,heading:o.heading,course:o.course===undefined?o.heading:o.course,
    depth:clamp(o.depth===undefined?3:o.depth,.5,15),run:0,done:null,broached:false,dud:R()<(o.dud===undefined?.08:o.dud),R,px:o.x,pz:o.z,prem:R()<(o.premature||0)?(T.arm||300)+R()*Math.max(1,set.range*.5-(T.arm||300)):Infinity,   /* o.premature: the share that go off on the way (a game's own) */
    step(dt,sea){if(t.done)return t;t.px=t.x;t.pz=t.z;const d=t.speed*dt,turn=t.run<STRAIGHT?0:clamp(angDiff(t.course,t.heading),-d/TURN_R,d/TURN_R);   /* runs straight 12 m, then turns on a 95 m radius */
      t.heading+=turn;t.x+=Math.sin(t.heading)*d;t.z-=Math.cos(t.heading)*d;t.run+=d;
      /* set too shallow in a rough sea, it may break the surface and run wild */
      if(!t.broached&&t.depth<2.5&&(sea||0)>.45&&R()<dt*.004*(sea*10)*(2.5-t.depth)){t.broached=true;t.course=t.heading+(R()-.5)*1.2;}
      if(t.run>=t.prem){t.done='premature';return t;}
      if(t.run>=t.range){t.done='ran out';const over=t.run-t.range;t.x-=Math.sin(t.heading)*over;t.z+=Math.cos(t.heading)*over;t.run=t.range;}return t;}};
  return t;}
/* the torpedo's way this step against the ship's hull, a box of its length and beam, turned to its heading */
function strike(t,s,sea){if(t.done)return null;const c=Math.cos(s.heading),sn=Math.sin(s.heading);
  const local=(x,z)=>{const dx=x-s.x,dz=z-s.z;return [dx*sn-dz*c,dx*c+dz*sn];};   /* along the ship (bow positive), across */
  const a=local(t.px,t.pz),b=local(t.x,t.z),L=s.length/2,W=s.beam/2+.5;
  /* the first point of the step inside the box */
  let hit=-1;for(let i=0;i<=8;i++){const k=i/8,u=a[0]+(b[0]-a[0])*k,v=a[1]+(b[1]-a[1])*k;if(Math.abs(u)<=L*Math.max(.35,1-Math.pow(Math.abs(v)/W,2)*.6)&&Math.abs(v)<=W){hit=k;break;}}
  if(hit<0)return null;const u=a[0]+(b[0]-a[0])*hit,x=t.px+(t.x-t.px)*hit,z=t.pz+(t.z-t.pz)*hit;
  const draft=s.draft*(s.sunk?Math.max(.2,1-s.sunk):1)+(s.extraDraft||0);
  if(t.depth>draft-.3&&!t.broached)return {hit:false,under:true,x,z,at:u/L};   /* under the keel */
  const dud=t.dud||t.run<t.arm;t.done=dud?'dud':'hit';return {hit:true,dud,under:false,x,z,at:clamp(u/L,-1,1)};}
/* the course that meets the target. The torpedo leaves from reach metres ahead (or astern), runs 12 m straight and turns on a
   95 m radius onto its gyro course, so the meeting is worked out from where the turn ends, a few times over */
const STRAIGHT=12,TURN_R=95;
function intercept(px,pz,t0,tg,speed){const vx=Math.sin(tg.course)*tg.speed,vz=-Math.cos(tg.course)*tg.speed,tx=tg.x+vx*t0,tz=tg.z+vz*t0,rx=tx-px,rz=tz-pz;
  const A=vx*vx+vz*vz-speed*speed,Bq=2*(rx*vx+rz*vz),Cq=rx*rx+rz*rz;let time;
  if(Math.abs(A)<1e-9)time=-Cq/Bq;else{const D=Bq*Bq-4*A*Cq;if(D<0)return null;const r=[(-Bq-Math.sqrt(D))/(2*A),(-Bq+Math.sqrt(D))/(2*A)].filter(v=>v>0);if(!r.length)return null;time=Math.min(...r);}
  if(!(time>0)||!isFinite(time))return null;return {time,x:tx+vx*time,z:tz+vz*time};}
function solve(own,tg,speed,o={}){const stern=!!o.stern,reach=o.reach===undefined?30:o.reach,maxG=o.maxGyro||Math.PI/2,ax=stern?own.heading+Math.PI:own.heading;
  const ox=own.x+Math.sin(ax)*reach,oz=own.z-Math.cos(ax)*reach;
  let px=ox,pz=oz,t0=0,course=ax,I=null;
  for(let it=0;it<5;it++){I=intercept(px,pz,t0,tg,speed);if(!I)return {ok:false,why:it?'no course meets it':'too fast to catch'};
    course=Math.atan2(I.x-px,-(I.z-pz));const g=angDiff(course,ax),s=Math.sign(g)||1,th=Math.abs(g);
    /* the end of the straight and the turn */
    const sx=ox+Math.sin(ax)*STRAIGHT,sz=oz-Math.cos(ax)*STRAIGHT,cx=sx+Math.cos(ax)*TURN_R*s,cz=sz+Math.sin(ax)*TURN_R*s,a0=ax-s*Math.PI/2;
    const ex=cx+Math.sin(a0+s*th)*TURN_R,ez=cz-Math.cos(a0+s*th)*TURN_R;px=ex;pz=ez;t0=(STRAIGHT+TURN_R*th)/speed;}
  course=Math.atan2(I.x-px,-(I.z-pz));const gyro=angDiff(course,ax),time=t0+I.time,range=time*speed;
  const r={ok:true,course:(course+TAU)%TAU,gyro,time,range,x:I.x,z:I.z,stern};
  if(Math.abs(gyro)>maxG){r.ok=false;r.why='angle past '+Math.round(maxG*180/Math.PI)+'°: turn the boat';}
  if(o.maxRange&&range>o.maxRange){r.ok=false;r.why='out of range';}
  return r;}
/* the computer: what it knows of the target is the truth with errors that shrink as it is watched */
function tdc(o={}){const R=rng(o.seed||4242),g=()=>{let s=0;for(let i=0;i<6;i++)s+=R();return (s-3)/Math.sqrt(.5);};   /* about normal, spread 1 */
  let T=null;
  const C={get id(){return T?T.id:null;},
    skill:{err:o.err===undefined?1:o.err,learn:o.learn===undefined?1:o.learn},   /* a game's: the errors' size on locking and how fast watching shrinks them */
    /* skill.game: a game's own errors thrown once on locking and kept (Aces of the Deep's SUBSIM.EXE 0x3AD7C): {range, speed,
       course (the largest of each: shares and radians), near (m: none closer), far (m: full there), scale}; each a throw
       from nothing up to its largest, by the range; cap: the guessed speed no more than this share of her top speed (truth.top, m/s) */
    lock(id,truth,own){const q=C.skill.err,G=C.skill.game;
      if(G){const d=own?Math.hypot(truth.x-own.x,truth.z-own.z):G.far,k=d<=(G.near||0)?0:Math.min(1,d/G.far)*(G.scale===undefined?1:G.scale);
        T={id,watch:0,eR:R()*G.range*k,eS:R()*G.speed*k*truth.speed,eC:R()*G.course*k,fixed:true,truth:Object.assign({},truth),seen:0,zoom:1,cap:G.cap&&truth.top?truth.top*G.cap:Infinity};if(own)C.observe(0,truth,own,1);return C;}
      T={id,watch:0,eR:g()*.18*q,eS:g()*2.2*KN*q,eC:g()*.38*q,truth:Object.assign({},truth),seen:0,zoom:1};if(own)C.observe(0,truth,own,1);return C;},
    unlock(){T=null;},
    /* watched: the errors shrink with time (faster at the higher zoom), the guess carries on from the last sight when it is out of view */
    observe(dt,truth,own,zoom){if(!T)return;T.truth=Object.assign({},truth);T.own={x:own.x,z:own.z};T.seen=0;if(T.fixed){T.watch+=dt;T.zoom=zoom||1;return;}   /* a game's fixed errors do not shrink */const z=zoom||1,k=dt*(z>3?1/35:1/90)*C.skill.learn;T.watch+=dt;
      T.eR*=Math.exp(-k*(z>3?1.3:.8));T.eS*=Math.exp(-k);T.eC*=Math.exp(-k);
      const floor=(z>3?.025:.06)*Math.min(1,C.skill.err);if(Math.abs(T.eR)<floor*.5)T.eR=floor*.5*Math.sign(T.eR||1);T.zoom=z;},
    unseen(dt){if(T){T.seen+=dt;const c=T.truth.course+T.eC,sp=Math.min(T.cap||Infinity,Math.max(0,T.truth.speed+T.eS)),vx=Math.sin(c)*sp,vz=-Math.cos(c)*sp;   /* reckoned on from the guess, so the guess drifts */T.truth.x+=vx*dt;T.truth.z+=vz*dt;}},
    lost:()=>!T||T.seen>600,
    estimate(own){if(!T)return null;const o=own||T.own||{x:0,z:0},tr=T.truth,dx=tr.x-o.x,dz=tr.z-o.z,range=Math.hypot(dx,dz),bearing=Math.atan2(dx,-dz);
      const er=range*(1+T.eR),x=o.x+Math.sin(bearing)*er,z=o.z-Math.cos(bearing)*er;
      return {id:T.id,x,z,range:er,bearing:(bearing+TAU)%TAU,course:((tr.course+T.eC)%TAU+TAU)%TAU,speed:Math.min(T.cap||Infinity,Math.max(0,tr.speed+T.eS)),watch:T.watch,
        error:{range:T.eR,speed:T.eS,course:T.eC}};},
    solution(own,speed,o){const e=C.estimate(own);if(!e)return {ok:false,why:'no target'};const s=solve(own,e,speed,o);s.est=e;return s;}};
  return C;}
const api={TYPES,KN,fire,strike,solve,tdc,angDiff};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabSeaTorpedo=root.RabDeepTorpedo=api;
})(typeof window!=='undefined'?window:globalThis);
