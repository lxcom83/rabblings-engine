/* Rabblings Engine, shared by the submarine games: the escorts' hunt. How an escort finds the boat (by eye on the surface, by ASDIC under it, by its
   hydrophones hearing it), how it runs in and drops a pattern of depth charges, and what a charge does to the boat.
   Our own code, from the published workings of the period's gear. Plain JS.

     RabDeepEscort.sight(escort, boat, env) -> metres   how far off the boat can be seen from the escort now
     RabDeepEscort.asdic(escort, boat, env) -> metres   how far its ASDIC reaches the boat now (0: it cannot): it works only
                       under water, in a cone 80 degrees each side of the bow, worse at speed (deaf above 20 kn) and in a rough
                       sea; close in, the beam passes over a deep boat, so contact is lost in the last few hundred metres
     RabDeepEscort.hear(escort, boat, env) -> metres    how far its hydrophones hear the boat: the diesels, or the motors at
                       speed (silent running at 1/3 is hard to hear); its own speed and the sea drown it
       env: {light 0..1 (daylight), sea 0..1, vis 0..1 (the weather's visibility), masked (merchants near the boat),
             mods (a game's own detection figures, all optional: sight (share), radar (m at which a surfaced boat is found,
             0: none), radarScope (share of it for a raised periscope), aspect (share of the ASDIC's reach lost when the
             boat is end-on), third (noise share at 1/3 or slower), silent (noise share running silent), mask {hear, asdic}
             (shares when masked), deep {below (m), hear (share)})}
     RabDeepEscort.detect(escort, boat, env, dt, R) -> null | {via: 'sight' | 'asdic' | 'ear', x, z, depth, err}
                       a chance each second of finding it while it is within reach, better the nearer it is
     RabDeepEscort.hunt(escort, boat, env, dt, world) the escort's mind: on station, running in, dropping, opening out and
                       turning back, searching where the boat was last, giving up; world {charges, events, R, convoy, shoot}
     RabDeepEscort.charge(o) -> a depth charge: {x, z, y (its depth), set (the depth it is set to), t}, sinking 3 m/s
     RabDeepEscort.blast(charge, boat) -> {damage, shake, r}   by distance: the hull is broken within about 6 m, badly hurt
                       within 15 to 20, shaken out to 40, felt for a few hundred metres */
(function(root){
'use strict';
const KN=1852/3600,TAU=Math.PI*2,clamp=(v,a,b)=>v<a?a:v>b?b:v;
const angDiff=(a,b)=>{let d=(a-b)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;return d;};
const SINK=3.05,LETHAL=6,HEAVY=20,SHAKE=45;
const NOM={};
function eyes(e,b,env){if(b.lost)return 0;const L=env.light===undefined?1:env.light,vis=env.vis===undefined?1:env.vis,sea=env.sea||0;
  const day=600+8400*L;   /* a surfaced boat: about 9 km by day, a few hundred metres on a dark night */
  if(b.surfaced||b.depth<b.spec.draft+2.5)return day*vis*(1-.45*sea)*(1+.5*(1-L)*b.wake());   /* at night her wake shows her */
  if(b.scope&&b.scope.up)return (80+1300*L)*vis*(1-.6*sea)*(1+b.scope.shake*1.5+(b.kn>3?.5:0));   /* a periscope and its feather */
  return 0;}
/* by eye, or by radar where a game's part of the war gives the escort one (env.mods.radar: night and day alike, a rough sea's clutter cuts it) */
function sight(e,b,env){const M=env.mods||NOM,v=eyes(e,b,env)*(M.sight===undefined?1:M.sight);if(!(M.radar>0)||b.lost)return v;
  const top=b.surfaced||b.depth<b.spec.draft+2.5,r=top?M.radar:(b.scope&&b.scope.up?M.radar*(M.radarScope===undefined?.15:M.radarScope):0);
  return Math.max(v,r*(1-.4*(env.sea||0)));}
/* a game's own ASDIC (env.mods.asdic, Aces of the Deep's SUBSIM.EXE 0x16774 and 0x36D2C): the boat below 4.5 m, seen at
   no steeper than 25 degrees down; the reach between its least (end-on, along the surface) and its most (beam-on) by the
   boat's aspect, the steeper the more; the weather cuts it, and so does the water stirred by explosions near the escort
   or the boat (0x38D98: each fading over 4 minutes and 2,500 m) */
function stirred(o,env){const G=(env.mods&&env.mods.asdic)||{},S=G.stir_s||240,R=G.stir_m||2500;let k=0;for(const x of env.blasts||[]){const age=(env.time||0)-x.t,d=Math.hypot(o.x-x.x,o.z-x.z);if(age<0||age>=S||d>=R)continue;k+=(1-age/S)*(1-d/R);}return Math.min(1,k);}
function asdicGame(e,b,env,G){if(b.lost||b.surfaced||b.depth<(G.below_m||4.5))return 0;const dx=b.x-e.x,dz=b.z-e.z,d=Math.hypot(dx,dz),dep=Math.atan2(b.depth,d);
  if(dep>(G.steepest_deg||25)*Math.PI/180)return 0;const brg=Math.atan2(dx,-dz),aspect=Math.abs(Math.sin(angDiff(brg,b.heading)));
  const lo=G.least_m||227.27,hi=G.most_m||2500,A=lo+(G.steep_m||2272.73)*Math.sin(dep),E=A+(hi-A)*aspect,wx=1-(env.sea||0)*(G.weather_cut===undefined?.5:G.weather_cut);
  return (lo+(E-lo)*wx)*(1-stirred(e,env))*(1-stirred(b,env));}
function asdic(e,b,env){const M0=env.mods||NOM;if(M0.asdic){const kn=e.speed/KN,slow=M0.asdic.deaf_kn?(kn<=M0.asdic.deaf_kn?1:0):kn<=12?1:clamp(1-(kn-12)/8,0,1);   /* deaf at speed: a game's own speed (deaf_kn), else ours */
    const brg=Math.atan2(b.x-e.x,-(b.z-e.z)),off=Math.abs(angDiff(brg,e.heading));if(off>(M0.asdic.cone_deg||80)*Math.PI/180&&!(e.ai&&e.ai.contact))return 0;return asdicGame(e,b,env,M0.asdic)*slow;}
  if(b.lost||b.surfaced||b.depth<b.spec.draft+3)return 0;const kn=e.speed/KN,sea=env.sea||0;
  const brg=Math.atan2(b.x-e.x,-(b.z-e.z)),off=Math.abs(angDiff(brg,e.heading));if(off>80*Math.PI/180)return 0;
  const slow=kn<=12?1:clamp(1-(kn-12)/8,0,1),reach=2400*slow*(1-.65*sea)*(1-clamp(b.depth/700,0,.5));
  const d=Math.hypot(b.x-e.x,b.z-e.z),over=90+b.depth*.9;if(d<over)return 0;   /* close in, the beam passes over her */
  const M=env.mods||NOM,endOn=Math.abs(Math.cos(angDiff(b.heading,brg)));   /* 1 when she points at or away from the escort */
  return reach*(1-(M.aspect||0)*endOn)*(env.masked&&M.mask&&M.mask.asdic!==undefined?M.mask.asdic:1);}
/* a game's own hydrophones (env.mods.hydro, Aces of the Deep's SUBSIM.EXE 0x16F20): only a boat deeper than 7.5 m; the
   reach from a table by her speed, less the same table's figure for her depth (so a slow or a deep boat is not heard),
   cut by water stirred by explosions as the ASDIC is */
function hearGame(e,b,env,G){if(b.lost||b.surfaced||b.depth<=(G.below_m||7.5))return 0;const T=G.reach_cm,n=T.length-1;
  const vi=Math.min(n,(Math.round(Math.abs(b.speed)*100)+16)>>5),di=Math.min(n,Math.trunc((400+b.depth*100)/800));
  return Math.max(0,(T[vi]-T[di])/100)*(1-stirred(e,env))*(1-stirred(b,env));}
function hear(e,b,env){const kn=e.speed/KN,sea=env.sea||0,own=clamp(1-kn/20,.1,1),M=env.mods||NOM;let k=1;
  if(M.hydro&&M.hydro.reach_cm){if(env.masked&&M.mask&&M.mask.hear!==undefined)k*=M.mask.hear;return hearGame(e,b,env,M.hydro)*own*k;}   /* the listener's own speed and the merchants' masking: ours and the manual's */
  const t=b.orders&&b.orders.telegraph;if(M.third!==undefined&&(t==='1/3'||t==='stop'||t==='back'))k*=M.third;
  if(b.silent&&M.silent!==undefined)k*=M.silent;if(env.masked&&M.mask&&M.mask.hear!==undefined)k*=M.mask.hear;
  if(M.deep&&b.depth>(M.deep.below||200))k*=M.deep.hear===undefined?1:M.deep.hear;
  return 4500*b.noise()*own*(1-.55*sea)*k;}
function g(R){let s=0;for(let i=0;i<4;i++)s+=R();return (s-2)/.577;}
function detect(e,b,env,dt,R){const d=Math.hypot(b.x-e.x,b.z-e.z),rnd=R||Math.random;let best=null;
  const tryIt=(via,reach,rate,err)=>{if(!(reach>0)||d>reach)return;const p=1-Math.exp(-dt*rate*(1-Math.pow(d/reach,2)*.85));if(rnd()<p&&(!best||err<best.err))best={via,err};};
  tryIt('sight',sight(e,b,env),.25,25);
  const M=env.mods||NOM;if(M.asdic){/* a game's pings (Aces of the Deep: one each 5 s, a beam 4 degrees each side, stepped 5 degrees
       about where it is aimed; astern 15 degrees each side, half the pings are lost): aimed at a contact it holds, else swept */
    const G=M.asdic,A=e.ai||{};e._ping=(e._ping||0)+dt;const every=G.ping_s||5;
    while(e._ping>=every){e._ping-=every;const reach=asdic(e,b,env);if(!(reach>0)||d>reach)continue;
      const brg=Math.atan2(b.x-e.x,-(b.z-e.z)),rel=Math.abs(angDiff(brg,e.heading)),aimed=A.contact&&A.mode!=='station';
      let p=aimed?(G.held||.9):(2*(G.beam_deg||4))/(2*(G.cone_deg||80));if(rel>Math.PI-(G.astern_deg||15)*Math.PI/180)p*=.5;
      if(rnd()<p&&(!best||45<best.err))best={via:'asdic',err:45};}}
  else tryIt('asdic',asdic(e,b,env),.5,45);tryIt('ear',hear(e,b,env),.12,Math.max(150,d*.2));
  if(!best)return null;const er=best.err;
  return {via:best.via,x:b.x+g(rnd)*er,z:b.z+g(rnd)*er,depth:best.via==='sight'?b.depth:Math.max(15,b.depth+g(rnd)*(best.via==='asdic'?22:40)),err:er,heading:b.heading,kn:b.kn};}
function charge(o){return {x:o.x,z:o.z,y:o.y||0,set:clamp(o.set||30,15,o.deepest||170),t:0,done:false,by:o.by};}   /* o.deepest: the deepest a charge can be set (a game's period's) */
function blast(c,b){const r=Math.hypot(c.x-b.x,c.y-b.depth,c.z-b.z);let damage=0;
  if(r<LETHAL)damage=.95;else if(r<HEAVY)damage=.12+.5*Math.pow(1-(r-LETHAL)/(HEAVY-LETHAL),1.5);else if(r<SHAKE)damage=.1*Math.pow(1-(r-HEAVY)/(SHAKE-HEAVY),2);
  return {damage,shake:clamp(1-r/300,0,1),r};}
/* the hunt */
function hunt(e,b,env,dt,W){if(e.gone||e.flood>.25)return;const A=e.ai||(e.ai={mode:'station',t:0});A.t+=dt;A.cool=Math.max(0,(A.cool||0)-dt);
  const R=W.R||Math.random,c=b.lost?null:detect(e,b,env,dt,R);
  if(c){const first=!A.contact||A.mode==='station'||A.mode==='search';A.contact=Object.assign(c,{age:0});A.lastSeen=0;if(first)W.events.push({type:'detected',by:e.id,via:c.via,x:e.x,z:e.z});
    if(A.mode==='station'||A.mode==='search'){A.mode='attack';A.t=0;}}
  else if(A.contact){A.contact.age+=dt;A.lastSeen=(A.lastSeen||0)+dt;}
  const kn=e.spec.top;
  /* a surfaced boat in sight: the gun, and a ram if she is close */
  if(c&&c.via==='sight'&&b.surfaced){const d=Math.hypot(b.x-e.x,b.z-e.z);A.gun=(A.gun||0)+dt;if(A.gun>6&&d<4500){A.gun=0;if(W.shoot)W.shoot(e,d);}}
  if(A.mode==='attack'&&A.contact){const C=A.contact,dx=C.x-e.x,dz=C.z-e.z,d=Math.hypot(dx,dz);
    /* run in at a speed the ASDIC can still work at, flat out for the last stretch; lead her a little */
    const lead=Math.min(d,400)/(12*KN)*C.kn*KN*.6,ax=C.x+Math.sin(C.heading)*lead,az=C.z-Math.cos(C.heading)*lead;
    e.steer(Math.atan2(ax-e.x,-(az-e.z)),d>900?Math.min(15,kn):Math.min(kn,18));
    if(b.surfaced&&c&&d<160)e.steer(Math.atan2(b.x-e.x,-(b.z-e.z)),kn);   /* ram */
    if(!b.surfaced&&d<70+C.depth*.25&&A.cool<=0&&(e.charges||0)>0){A.mode='drop';A.t=0;A.drop={n:0,set:C.depth,x:C.x,z:C.z};}
    if(A.lastSeen>240){A.mode='search';A.t=0;}}
  else if(A.mode==='drop'){const P=A.drop,n=e.spec.pattern||5;
    /* a pattern: one each side from the throwers, the rest rolled off the stern a few seconds apart, set about the depth guessed */
    while(P.n<n&&A.t>=P.n*3.2){const back=-e.length/2,fx=Math.sin(e.heading),fz=-Math.cos(e.heading),rx=Math.cos(e.heading),rz=Math.sin(e.heading);
      const side=P.n===1?-1:P.n===2?1:0,throw_=side?55:0,set=P.set+[0,-12,12,-20,20,0,8,-8,15,-15][P.n]*(P.set>60?1.6:1);
      W.charges.push(charge({x:e.x+fx*back+rx*side*throw_,z:e.z+fz*back+rz*side*throw_,set,by:e.id,deepest:W.deepest}));e.charges--;P.n++;W.events.push({type:'drop',by:e.id});}
    e.steer(e.heading,kn>20?20:kn);
    if(P.n>=n&&A.t>n*3.2+2){A.mode='open';A.t=0;A.cool=70;}}
  else if(A.mode==='open'){e.steer(e.heading,Math.min(kn,16));if(A.t>60){A.mode=A.contact&&A.lastSeen<120?'attack':'search';A.t=0;}}
  else if(A.mode==='search'){const C=A.contact||W.alarm;if(!C){A.mode='station';return;}
    /* sweep about where she was, widening, slow enough to listen */
    const r=200+A.t*2.2,a=A.t/50+(e.length%7),tx=C.x+Math.cos(a)*r,tz=C.z+Math.sin(a)*r;e.steer(Math.atan2(tx-e.x,-(tz-e.z)),10);
    if(A.t>1500){A.mode='station';A.contact=null;A.t=0;}}
  else if(A.mode==='station'&&W.alarm&&!A.contact){const d=Math.hypot(W.alarm.x-e.x,W.alarm.z-e.z);if(d<W.alarm.reach){A.mode='search';A.t=0;A.contact={x:W.alarm.x,z:W.alarm.z,depth:60,kn:0,heading:0,age:0};A.lastSeen=0;}}}
const api={sight,eyes,asdic,asdicGame,stirred,hear,hearGame,detect,charge,blast,hunt,SINK,LETHAL,HEAVY};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabSeaEscort=root.RabDeepEscort=api;
})(typeof window!=='undefined'?window:globalThis);
