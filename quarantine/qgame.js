/* Rabblings engine: Quarantine's game rules for driving a fare. Our own code.
   A waving person stops the cab ("PASSENGER PICKUP"); pull up beside them and stop, and they get in and ask.
   Y (or Enter) takes the fare, N (or E) turns it down; E also throws a passenger out on the way.
   The wayfinder points at where they want to go; the meter starts at the fare and ticks down; arrive and stop to be
   paid what is left on the meter. Rules a modder might change are in RULES (and the YAML ruleset). */
(function(root){
'use strict';
const SQ=8;
const RULES={hailRange:3,pickRange:1.1,stopSpeed:0.6,fareMin:20,farePerSquare:4,ticksPerSecond:1,minTrip:6,maxTrip:22,arriveRange:1.2,
  runOverSpeed:2.0,runOverRange:0.45};
function Game(D,things,talk,{rand=Math.random,say,face,sound=()=>{}}={}){
  const st={money:10,armour:100,ammo:250,fare:null,meter:0,target:null,label:'FOR HIRE',kills:0,asked:null};
  function pickTarget(cam){for(let k=0;k<60;k++){const a=rand()*Math.PI*2,d=(RULES.minTrip+rand()*(RULES.maxTrip-RULES.minTrip))*SQ,x=cam.x+Math.sin(a)*d,z=cam.z+Math.cos(a)*d;
    const g=D.groundAt(x,z,99);if(g!=null&&Math.abs(g)<0.05)return {x,z};}return {x:cam.x+4*SQ,z:cam.z};}
  function tick(dt,P){
    const speed=Math.abs(P.vel);
    /* people near the road wave; a waving one comes back into the cab's reach */
    for(const t of things.list){if(t.kind!=='ped')continue;const d=Math.hypot(t.x-P.x,t.z-P.z);
      if(t.state==='walk'&&t.fare&&!st.fare&&d<RULES.hailRange*SQ){t.state='wave';say('PASSENGER PICKUP');sound(['TAXI1','TAXI2','TAXI3','TAXI4','TAXI8'][Math.floor(rand()*5)]);}
      if(t.state==='wave'&&(st.fare||d>RULES.hailRange*SQ*1.6))t.state='walk';
      /* running people over */
      if((t.state==='walk'||t.state==='wave')&&speed>RULES.runOverSpeed&&d<RULES.runOverRange+0.3){t.state='dead';t.dead=0;st.kills++;sound(['AARGH1','AARGH2','AARGH3'][Math.floor(rand()*3)]);}}
    /* pulling up beside a waving one */
    if(!st.fare&&!st.asked){const w=things.list.find(t=>t.state==='wave'&&Math.hypot(t.x-P.x,t.z-P.z)<RULES.pickRange*SQ);
      if(w&&speed<RULES.stopSpeed){st.asked=w;w.state='ride';sound('CARDOOR');w.who=talk[Math.floor(rand()*talk.length)];if(face)face(w);say(w.who.lines[0]);say('Y TO TAKE THE FARE, N TO TURN IT DOWN');}}
    if(st.fare){st.meter=Math.max(0,st.meter-RULES.ticksPerSecond*dt);
      if(st.meter===0&&!st.fare.grumbled){st.fare.grumbled=true;say(st.fare.who.lines[3]);}
      const d=Math.hypot(st.target.x-P.x,st.target.z-P.z);
      if(d<RULES.arriveRange*SQ&&speed<RULES.stopSpeed){const pay=Math.round(st.meter);st.money+=pay;say(st.fare.who.lines[st.meter>0?4:5]);if(pay){say('FARE PAID $'+pay);sound('TING');}
        drop(P);}}}
  function drop(P){const f=st.fare;if(!f)return;f.x=P.x+1;f.z=P.z;f.state='walk';f.fare=false;st.fare=null;st.target=null;st.label='FOR HIRE';st.meter=0;if(face)face(null);}
  function key(e,P){
    if(st.asked){const w=st.asked;
      if(e.code==='KeyY'||e.code==='Enter'){st.asked=null;st.fare=w;st.target=pickTarget(P);const dist=Math.hypot(st.target.x-P.x,st.target.z-P.z)/SQ;
        st.meter=Math.round(RULES.fareMin+dist*RULES.farePerSquare);st.label='DROP OFF';say(w.who.lines[2]);return true;}
      if(e.code==='KeyN'||e.code==='KeyE'){st.asked=null;say(w.who.lines[1]);w.state='walk';w.fare=false;w.x=P.x+1;w.z=P.z;if(face)face(null);return true;}}
    if(st.fare&&e.code==='KeyE'){say(st.fare.who.lines[5]);sound('EJECT3');drop(P);return true;}
    return false;}
  /* the wayfinder: distance in km (a square is about 50 m, as the DOS game's figures run) and which of 8 arrows */
  /* the map sets the wayfinder on a garage (while no passenger is aboard) */
  function setTarget(b){if(st.fare)return;st.target={x:b.x,z:b.z};st.label=b.kind==='weapon'?'WEAPON':b.kind==='repair'?'REPAIR':'EXIT';}
  function way(P){if(!st.target)return {label:st.label,km:0,arrow:-1};const dx=st.target.x-P.x,dz=st.target.z-P.z,km=Math.hypot(dx,dz)/SQ*0.05;
    const ang=Math.atan2(dx,-dz)+P.yaw;const k=((Math.round(ang/(Math.PI/4))%8)+8)%8;return {label:st.label,km,arrow:k,target:st.target};}
  return {st,tick,key,way,setTarget,RULES,drop};}
const api={Game,RULES};
if(typeof module!=='undefined')module.exports=api;else root.QGAME=api;
})(typeof window!=='undefined'?window:globalThis);
