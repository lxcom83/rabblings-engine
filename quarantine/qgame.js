/* Rabblings engine: Quarantine's game rules for driving a fare. Our own code.
   A waving person stops the cab ("PASSENGER PICKUP"); pull up beside them and stop, and they get in and ask.
   Y (or Enter) takes the fare, N (or E) turns it down; E also throws a passenger out on the way.
   The wayfinder points at where they want to go; the meter starts at the fare and ticks down; arrive and stop to be
   paid what is left on the meter. Rules a modder might change are in RULES (and the YAML ruleset). */
(function(root){
'use strict';
const SQ=8;
const RULES={hailRange:3,pickRange:1.1,stopSpeed:0.6,fareMin:0,farePerSquare:1,latePerSecond:10,timeFactor:1.1,allowPercent:[70,140,55,90,100],minTrip:6,maxTrip:22,arriveRange:1.2,
  runOverSpeed:2.0,runOverRange:0.45,jobEvery:2,jobTime:150,bombTime:120,bombRange:1.5,jobPay:100,jobPayStep:50};
function Game(D,things,talk,opts={}){const {rand=Math.random,say,face,sound=()=>{}}=opts;opts.seed=opts.seed||1;
  const st={money:10,armour:100,ammo:250,fare:null,meter:0,target:null,label:'FOR HIRE',kills:0,asked:null};
  function pickTarget(cam){for(let k=0;k<60;k++){const a=rand()*Math.PI*2,d=(RULES.minTrip+rand()*(RULES.maxTrip-RULES.minTrip))*SQ,x=cam.x+Math.sin(a)*d,z=cam.z+Math.cos(a)*d;
    const g=D.groundAt(x,z,99);if(g!=null&&Math.abs(g)<0.05)return {x,z};}return {x:cam.x+4*SQ,z:cam.z};}
  function tick(dt,P){
    const speed=Math.abs(P.vel);
    /* people near the road wave; a waving one comes back into the cab's reach */
    for(const t of things.list){if(t.kind!=='ped')continue;const d=Math.hypot(t.x-P.x,t.z-P.z);
      if(t.state==='walk'&&t.fare&&!st.fare&&!st.job&&d<RULES.hailRange*SQ){t.state='wave';say('PASSENGER PICKUP');sound(['TAXI1','TAXI2','TAXI3','TAXI4','TAXI8'][Math.floor(rand()*5)]);}
      if(t.state==='wave'&&(st.fare||d>RULES.hailRange*SQ*1.6))t.state='walk';
      /* running people over */
      if((t.state==='walk'||t.state==='wave')&&speed>RULES.runOverSpeed&&d<RULES.runOverRange+0.3){t.state='dead';t.dead=0;st.kills++;sound(['AARGH1','AARGH2','AARGH3'][Math.floor(rand()*3)]);}}
    /* pulling up beside a waving one */
    if(!st.fare&&!st.asked&&!st.job){const w=things.list.find(t=>t.state==='wave'&&Math.hypot(t.x-P.x,t.z-P.z)<RULES.pickRange*SQ);
      if(w&&speed<RULES.stopSpeed){st.asked=w;w.state='ride';sound('CARDOOR');if(face)face(w);
        if(!st.job&&st.sinceJob>=RULES.jobEvery&&jobs[st.jobsDone]&&offerJob(w,P)){st.sinceJob=0;}else{w.job=null;w.who=talk[Math.floor(rand()*talk.length)];say(w.who.lines[0]);say('Y TO TAKE THE FARE, N TO TURN IT DOWN');}}}
    /* (game) the meter holds the fare until the time allowed runs out, then loses $10 a second */
    if(st.fare){st.fare.time=(st.fare.time||0)+dt;if(st.fare.time>st.fare.allow){const before=Math.floor(st.fare.time-dt-st.fare.allow),now=Math.floor(st.fare.time-st.fare.allow);
        if(now>before||before<0&&now>=0)st.meter=Math.max(0,st.meter-RULES.latePerSecond*(now-Math.max(before,-1)));}
      if(st.fare.time>st.fare.allow&&!st.fare.grumbled){st.fare.grumbled=true;say(st.fare.who.lines[3]);}   /* (ours) when the grumble is said */
      const d=Math.hypot(st.target.x-P.x,st.target.z-P.z);
      if(d<RULES.arriveRange*SQ&&speed<RULES.stopSpeed){const pay=Math.round(st.meter);st.money+=pay;say(st.fare.who.lines[st.fare.time<=st.fare.allow?4:5]);if(pay){say('FARE PAID $'+pay);sound('TING');}st.sinceJob++;
        drop(P);}}}
  function drop(P){const f=st.fare;if(!f)return;f.x=P.x+1;f.z=P.z;f.state='walk';f.fare=false;st.fare=null;st.target=null;st.label='FOR HIRE';st.meter=0;if(face)face(null);}
  function key(e,P){
    if(st.asked){const w=st.asked;
      if(e.code==='KeyY'||e.code==='Enter'){st.asked=null;st.fare=w;st.target=pickTarget(P);const dist=Math.hypot(st.target.x-P.x,st.target.z-P.z)/SQ;
        /* (game) the fare is the straight distance in squares, give or take a little; the time allowed is 1.1 seconds a
           square times the district's percentage (GAME.ENC) */
        const r=Math.floor(rand()*16);st.meter=Math.max(0,Math.round(RULES.fareMin+dist*RULES.farePerSquare+(r-7)*dist*RULES.farePerSquare/256));
        w.allow=Math.trunc(Math.trunc(dist*RULES.timeFactor*10)/10*((RULES.allowPercent[opts.district|0]??100))/100);w.time=0;st.label='DROP OFF';say(w.who.lines[2]);return true;}
      if(e.code==='KeyN'||e.code==='KeyE'){st.asked=null;say(w.who.lines[1]);w.state='walk';w.fare=false;w.x=P.x+1;w.z=P.z;if(face)face(null);return true;}}
    if(st.fare&&e.code==='KeyE'){say(st.fare.who.lines[5]);sound('EJECT3');drop(P);return true;}
    return false;}
  /* the wayfinder: distance in km (a square is about 50 m, as the DOS game's figures run) and which of 8 arrows */
  /* the map sets the wayfinder on a garage (while no passenger is aboard) */
  function setTarget(b){if(st.fare)return;st.target={x:b.x,z:b.z};st.label=b.kind==='weapon'?'WEAPON':b.kind==='repair'?'REPAIR':'EXIT';}
  function way(P){if(!st.target)return {label:st.label,km:0,arrow:-1};const dx=st.target.x-P.x,dz=st.target.z-P.z,km=Math.hypot(dx,dz)/SQ*0.05;
    const ang=Math.atan2(dx,-dz)+P.yaw;const k=((Math.round(ang/(Math.PI/4))%8)+8)%8;return {label:st.label,km,arrow:k,target:st.target};}
  /* ---------- missions: each district's FARE?.ENC, in order; A and B are two ways of telling the same job ---------- */
  const jobs=[];for(const m of (opts.missions||[])){const base=m.name.replace(/\s*[AB]$/,'').replace(/\s+\d?[AB]$/,'');let j=jobs.find(x=>x.base===base);if(!j){j={base,code:m.code,tells:[]};jobs.push(j);}j.tells.push(m);if(!j.code&&m.code)j.code=m.code;}
  st.job=null;st.jobsDone=0;st.sinceJob=0;st.exitOpen=jobs.length===0;
  const kindOf=code=>{const d=code?+code[0]:7;return d===5?'bomb':(d===3||d===1)?'hit':'deliver';};
  function jobPlace(j,P){/* where the job leads: a fixed spot for the district and the code's second figure (ours) */
    const k=(j.code?+j.code[1]:0)+jobs.indexOf(j)*3;const r=(Math.sin(k*12.9898+opts.seed*78.233)*43758.5453)%1;const a=Math.abs(r)*Math.PI*2;
    for(let d=12;d<26;d+=2){const x=P.x+Math.sin(a)*d*SQ,z=P.z+Math.cos(a)*d*SQ,g=D.groundAt(x,z,99);if(g!=null&&Math.abs(g)<0.05)return {x,z};}return pickTarget(P);}
  function offerJob(w,P){const j=jobs[st.jobsDone];if(!j)return false;const tell=j.tells[Math.floor(rand()*j.tells.length)];w.who=tell;w.job=j;say(tell.lines[0]);say('Y TO TAKE THE JOB, N TO TURN IT DOWN');return true;}
  function startJob(w,P){const j=w.job,tell=w.who,kind=kindOf(j.code);st.job={j,tell,kind,w,t:kind==='bomb'?RULES.bombTime:RULES.jobTime};st.target=jobPlace(j,P);
    st.label=kind==='hit'?'PICK UP':'DROP OFF';say(tell.lines[2]);if(tell.lines.length>5)say(tell.lines[3]);
    if(kind==='hit'&&opts.spawnTargets){const n=/FIVE|5 /.test(tell.lines.join(' '))?5:2;st.job.targets=opts.spawnTargets(st.target,n);}}
  function endJob(ok,P){const J=st.job;if(!J)return;const L=J.tell.lines;say(ok?L[4]:L[L.length-1]);
    if(ok){st.jobsDone++;const pay=RULES.jobPay+st.jobsDone*RULES.jobPayStep;st.money+=pay;say('JOB DONE $'+pay);sound('TING');
      if(st.jobsDone>=jobs.length){st.exitOpen=true;say('THE EXIT GARAGES ARE OPEN');}}
    if(J.w){J.w.state='walk';J.w.fare=false;J.w.job=null;J.w.x=P.x+1;J.w.z=P.z;}
    st.job=null;st.target=null;st.label='FOR HIRE';if(face)face(null);if(J.kind==='bomb'&&!ok){st.armour=0;}}
  function jobTick(dt,P){const J=st.job;if(!J)return;J.t-=dt;const speed=Math.abs(P.vel),d=Math.hypot(st.target.x-P.x,st.target.z-P.z);
    if(J.kind==='deliver'&&d<RULES.arriveRange*SQ&&speed<RULES.stopSpeed){endJob(J.t>0,P);return;}
    if(J.kind==='hit'&&J.targets&&J.targets.every(t=>t.state==='dead')){endJob(true,P);return;}
    if(J.t<=0&&J.kind!=='deliver'){endJob(false,P);}}
  return {st,tick(dt,P){tick(dt,P);jobTick(dt,P);},key(e,P){
      if(st.asked&&st.asked.job&&(e.code==='KeyY'||e.code==='Enter')){const w=st.asked;st.asked=null;startJob(w,P);return true;}
      if(st.asked&&st.asked.job&&(e.code==='KeyN'||e.code==='KeyE')){const w=st.asked;st.asked=null;say(w.who.lines[1]);w.state='walk';w.fare=false;w.job=null;w.x=P.x+1;w.z=P.z;if(face)face(null);return true;}
      if(st.job&&st.job.kind==='bomb'&&e.code==='KeyE'){const d=Math.hypot(st.target.x-P.x,st.target.z-P.z);sound('EJECT3');endJob(d<RULES.bombRange*SQ,P);return true;}
      if(st.job&&e.code==='KeyE'){sound('EJECT3');endJob(false,P);return true;}
      return key(e,P);},
    way,setTarget,RULES,drop,jobs,offerJob};}
const api={Game,RULES};
if(typeof module!=='undefined')module.exports=api;else root.QGAME=api;
})(typeof window!=='undefined'?window:globalThis);
