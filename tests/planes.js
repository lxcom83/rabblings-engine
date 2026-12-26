/* Our own aircraft (flight/planes.js), each flown by the shared flight (flight/plane.js) against its published figures,
   with no game's files: node tests/planes.js   (-v lists every check)
   Each plane is put in the air straight and level at a set height and flown by a test pilot who only holds the wings
   level and a rate of climb or a speed. Its level top speed, its climb near the ground and the speed it stalls at must
   land near the published ones (8%); it must take off from grass and land on it again; and it must have the character
   it is known for against the others of its years. What it is "known for" is held to the published record: the rates of
   roll to NACA Report 755's standard and the pilots' accounts, the engines' twist to their published torque (and which
   way each propeller turns), the Camel's left and right turns to Arango's instrumented flights, the ceilings to the
   published ones with Munk's biplane factor (the sources are named in flight/planes.js). The Spitfire and the 109, which flew before the others came, are
   also held to the very numbers they were fitted to then. The Lancaster, a heavy bomber, is flown the same way but from
   a concrete runway, and its turrets' gunners are tried in a fight. */
global.window=global;global.THREE=global.THREE||require('../lib/three/three.min.js');
const F=require('./flight.js'),PL=F.PL,PS=require('../flight/planes.js'),MPH=PL.MPH,FPM=PL.FPM,KMH=1/3.6,DT=1/120;
const X=new THREE.Vector3(1,0,0),cl=v=>Math.max(-1,Math.min(1,v));
let n=0,bad=0;const loud=process.argv.includes('-v'),check=(ok,what)=>{n++;if(!ok){bad++;console.log('FAIL  '+what);}else if(loud)console.log('ok    '+what);};
const within=(got,want,share)=>Math.abs(got-want)<=want*share,GRASS=1.6,RUNWAY=1,H=300,pc=(a,b)=>(a>=b?'+':'')+((a/b-1)*100).toFixed(1)+'%';

/* the test pilot of tests/flight.js, with a lighter hand the faster the plane (the stick asks for load by the speed, so
   the same push that steadies a Camel throws a Mustang about) */
const fly=(p,o)=>{const i=F.pilot(p,o),k=Math.min(1,45/Math.max(1,p.speed));if(o.vy!==undefined)i.pitch=cl((o.vy-p.vel.y)*.15*k*k);else if(o.speed!==undefined)i.pitch=cl((p.speed-o.speed)*.08*k);return i;};
/* level and flat out at height h, from cruising speed: the speed it settles at, m/s */
function top(spec,h){const p=F.mk(spec,h,PL.model(spec).vc);for(let i=0;i<120*90;i++)p.step(DT,fly(p,{vy:(h-p.pos.y)*.2}),()=>-1e4);return p.speed;}
/* the height gained in 40 s at the best climbing speed, through sea level: m/s */
function climb(spec,h){h=h||0;const M=PL.model(spec),f=PL.perf(M,h),vy=f.vy,p=F.mk(spec,h-f.climb*30,vy);for(let i=0;i<120*20;i++)p.step(DT,fly(p,{speed:vy}),()=>-1e4);const y0=p.pos.y;for(let i=0;i<120*20;i++)p.step(DT,fly(p,{speed:vy}),()=>-1e4);return {rate:(p.pos.y-y0)/20,mid:(p.pos.y+y0)/2-h};}
/* level at height h, the engine shut and the height held for as long as the wing will carry it: the speed at which it lets go, m/s */
function stall(spec,h){const p=F.mk(spec,h,PL.model(spec).vs*1.5);let v=0;for(let i=0;i<120*90;i++){p.step(DT,fly(p,{vy:(h-p.pos.y)*.3,thr:0}),()=>-1e4);if(p.stalled||p.pos.y<h-6){v=p.speed;break;}}return v;}
/* from a standstill on grass: full throttle, the tail coming up by itself, the stick eased back at 1.15 times the stall, a
   steady climb to 60 m. Then down again: slowed to 1.3 times the stall, a steady descent on the throttle, power off and the stick coming
   back near the ground, rolling to a stop with the tail down (on the wheel brakes, for a plane that has them). -> {run, crashed, landRun, stopped, sink, touch} */
function circuit(spec,brakes,log,surface){const p=F.mk(spec,0,0),M=p.model,g=()=>0;p.pos.y=M.gear;p.onGround=true;p.surface=surface||GRASS;const out={run:-1,crashed:false,landRun:-1,stopped:false,sink:0,touch:0};let t=0;
  for(;t<120&&!p.crashed;t+=DT){let inp={pitch:0,roll:0,yaw:0,throttle:1};
    if(p.onGround){if(p.speed>M.vs*1.15)inp.pitch=.3;}else{if(out.run<0)out.run=Math.hypot(p.pos.x,p.pos.z);inp=fly(p,{vy:Math.min(3,M.rc*.5)});if(p.pos.y>60)break;}
    p.step(DT,inp,g);if(log&&Math.round(t/DT)%60===0)console.log('up',t.toFixed(1),(p.speed*3.6).toFixed(0),p.pos.y.toFixed(1),p.onGround,inp.pitch.toFixed(2));}
  if(p.crashed||out.run<0){out.crashed=p.crashed;return out;}
  let down=null,vy0=0,slow=false;for(t=0;t<300&&!p.crashed;t+=DT){const alt=p.pos.y-M.gear;let inp;
    if(p.onGround){if(down===null){down=Math.hypot(p.pos.x,p.pos.z);out.sink=vy0;out.touch=p.speed;}inp={pitch:brakes?.1:.7,roll:0,yaw:0,throttle:0,brake:brakes?1:0};if(p.speed<.05){out.stopped=true;break;}}
    else if(!slow){inp=fly(p,{vy:0,thr:0});if(p.speed<M.vs*1.32)slow=true;}          /* level, power off, until it is down to its approach speed */
    else if(alt>7)inp=fly(p,{vy:-2.5,thr:cl(.25+(M.vs*1.3-p.speed)*.08)});        /* down at 2.5 m/s, the throttle keeping the speed */
    else inp=fly(p,{vy:alt>1.5?-1.5:p.speed>M.vs*1.1?0:-.5,thr:0});               /* held off just above the grass until it is ready to sit down */
    vy0=-p.vel.y;p.step(DT,inp,g);if(log&&Math.round(t/DT)%120===0)console.log('dn',t.toFixed(1),(p.speed*3.6).toFixed(0),p.pos.y.toFixed(1),p.onGround,inp.pitch.toFixed(2),p.stalled);}
  out.crashed=p.crashed;if(down!==null)out.landRun=Math.hypot(p.pos.x,p.pos.z)-down;return out;}
/* the quickest full turn it can hold without losing speed or height, near the ground, by its fitted numbers: seconds */
function holdTurn(spec){const M=PL.model(spec);let best=0;for(let v=M.vs*1.02;v<M.vmax;v+=.25){const room=M.p*v/Math.hypot(v,M.vt)-M.k0*v*v*v;if(room<=0)continue;const n=Math.min(Math.sqrt(room*v/M.k1),v*v/(M.vs*M.vs),M.gl);if(n>1)best=Math.max(best,9.81*Math.sqrt(n*n-1)/v);}return best?2*Math.PI/best:99;}
/* a full turn from cruising speed, banked 75 degrees with the stick hard back and the feet going with the stick, as a
   pilot's do (rudder with aileron: the 1917 machines roll slowly on the ailerons alone and their pilots banked them with
   the rudder): seconds, the height lost, and the seconds to the first quarter of the circle */
function hardTurn(spec,dir){const p=F.mk(spec,1000,PL.model(spec).vc);let turned=0,h0=F.heading(p),t=0,q=0;
  while(t<90&&Math.abs(turned)<2*Math.PI){const i=F.pilot(p,{bank:dir*1.3,pitch:1});i.yaw=-i.roll;p.step(DT,i,()=>0);let dh=F.heading(p)-h0;if(dh>Math.PI)dh-=2*Math.PI;if(dh<-Math.PI)dh+=2*Math.PI;turned+=dh;h0+=dh;t+=DT;if(!q&&Math.abs(turned)>Math.PI/2)q=t;}
  return {t,lost:1000-p.pos.y,quarter:q};}
/* from level at cruise, the stick hard over (and the rudder, if asked: -1 is right rudder): the bank after a second,
   degrees, and the steady rate of roll between 20 and 50 degrees of bank, degrees a second */
function bankIn(spec,roll,yaw,secs){const p=F.mk(spec,1000,PL.model(spec).vc);for(let i=0;i<120*(secs||1);i++)p.step(DT,{pitch:0,roll,yaw:yaw||0,throttle:.9},()=>0);return F.bank(p)*57.3;}
function rollRate(spec){const p=F.mk(spec,1000,PL.model(spec).vc);let t=0,t20=-1;for(;t<30;t+=DT){p.step(DT,{pitch:0,roll:1,yaw:0,throttle:.9},()=>0);const b=F.bank(p)*57.3;if(t20<0&&b>=20)t20=t;if(b>=50)return 30/(t-t20);}return 0;}
/* a full roll from cruise: seconds */
function rollTime(spec){const p=F.mk(spec,1000,PL.model(spec).vc);let a=0,b0=F.bank(p),t=0;while(t<20&&Math.abs(a)<2*Math.PI){p.step(DT,{pitch:0,roll:1,yaw:0,throttle:.9},()=>0);let d=F.bank(p)-b0;if(d>Math.PI)d-=2*Math.PI;if(d<-Math.PI)d+=2*Math.PI;a+=d;b0+=d;t+=DT;}return t;}
/* hands off at full power from cruise for 8 s: how far the engine's twist has rolled it, degrees (left is negative) */
function twist(spec){const p=F.mk(spec,1000,PL.model(spec).vc);for(let i=0;i<120*8;i++)p.step(DT,{pitch:0,roll:0,yaw:0,throttle:1},()=>0);return F.bank(p)*57.3;}

const R={};
for(const P of PS.list){const s=P.spec,f=P.figures,M=PL.model(s),r=R[P.id]={};const nm=P.short;
  check(P.era==='ww1'||P.era==='ww2','the '+nm+' has its era ('+P.era+')');
  check(Array.isArray(P.guns)&&P.guns.length&&P.guns.every(g=>g.n>0&&g.rpm>0&&g.speed>300&&g.damage>0)&&P.hp>0,'the '+nm+' has its guns as the fight reads them: '+P.guns.map(g=>g.n+' x '+g.name).join(', '));
  /* the top speed, level, from cruise, at 300 m (the published sea-level figure; the thinner air there is worth under 1%) */
  r.top=top(s,H)/KMH;check(within(r.top,f.seaLevelSpeed,.08),'the '+nm+' flown level at '+H+' m settles at '+r.top.toFixed(0)+' km/h: published '+f.seaLevelSpeed+' ('+pc(r.top,f.seaLevelSpeed)+')');
  {const c=climb(s,0);r.climb=c.rate;check(within(c.rate,f.climb,.08)&&Math.abs(c.mid)<400,'the '+nm+' climbs through sea level at '+c.rate.toFixed(1)+' m/s: published '+f.climb+' ('+pc(c.rate,f.climb)+')');}
  r.stall=stall(s,H)/KMH;const want=f.stall/Math.sqrt(PL.sigma(H));check(r.stall>0&&within(r.stall,want,.08),'the '+nm+' held level with the engine shut lets go at '+r.stall.toFixed(0)+' km/h: published '+f.stall+' ('+pc(r.stall,want)+' for the height)');
  check(M.eta>.5&&M.eta<1.2,'the '+nm+': the power its figures ask for is about what its engine gives ('+Math.round(M.eta*100)+'% of '+f.power+' hp at the propeller)');
  const c=r.circuit=circuit(s,!P.fixedGear,false,P.runway?RUNWAY:GRASS);   /* a heavy bomber from concrete, the rest from grass */
  check(!c.crashed&&c.run>30&&c.run<(P.runway?1830:P.era==='ww1'?260:700),'the '+nm+' takes off from '+(P.runway?'a runway':'grass')+' in '+Math.round(c.run)+' m');
  check(!c.crashed&&c.stopped&&c.landRun>20&&c.landRun<(P.runway?1830:P.era==='ww1'?320:700),'and lands on it again, rolling '+Math.round(c.landRun)+' m to a stop'+(P.fixedGear?' on its skid':' on its brakes')+' (touching down at '+Math.round(c.touch/KMH)+' km/h, sinking '+c.sink.toFixed(1)+' m/s)');
  r.turnR=hardTurn(s,1);r.turnL=hardTurn(s,-1);r.hold=holdTurn(s);r.dive=F.diveSpeed(s)*MPH/KMH;r.roll=rollTime(s);r.twist=twist(s);r.climb4=PL.perf(M,4000).climb;r.ceil=PL.ceiling(M,.5);
  r.rate=rollRate(s);r.helix=r.rate/57.3*f.span/(2*M.vc);r.rudder=bankIn(s,0,-1);r.both=bankIn(s,1,-1);r.eta=M.eta;
  if(loud)console.log('      '+nm+': held turn '+r.hold.toFixed(1)+' s; hard turn right '+r.turnR.t.toFixed(1)+' s, left '+r.turnL.t.toFixed(1)+' s; rolls at '+r.rate.toFixed(0)+' deg/s on the ailerons (pb/2V '+r.helix.toFixed(3)+'), banks '+r.rudder.toFixed(0)+' deg in a second on the rudder alone, '+r.both.toFixed(0)+' with both; full roll '+r.roll.toFixed(1)+' s; dive '+r.dive.toFixed(0)+' km/h; twist '+r.twist.toFixed(0)+' deg; climb at 4,000 m '+r.climb4.toFixed(1)+' m/s; ceiling '+Math.round(r.ceil)+' m');}

/* ----- 1917-18: slow, light, and each its own animal ----- */
{const c=R['sopwith-camel'],s=R['spad-xiii'],d=R['fokker-dr1'],v=R['fokker-d7'],all=[c,s,d,v];
  check(all.every(r=>r.top>160&&r.top<225&&r.stall>65&&r.stall<100),'the four of 1917-18 fly between 160 and 225 km/h and stall between 65 and 100');
  /* (Arango's instrumented Camel: flown properly a full circle took much the same time each way, the difference being in
     the entry and in the nose dropping to the right and rising to the left; a Dr.I pilot gives 4 s against 5 for half a
     turn. So: quicker to the right, by a tenth to a quarter, not by the half it once was here) */
  {const gap=c.turnL.t/c.turnR.t-1,gd=d.turnL.t/d.turnR.t-1;
   check(gap>=.1&&gap<=.25&&c.turnR.quarter<c.turnL.quarter,'the Camel turns to the right quicker than to the left, by a tenth to a quarter and from the start ('+c.turnR.t.toFixed(1)+' against '+c.turnL.t.toFixed(1)+' s a full turn, '+Math.round(gap*100)+'%; the first quarter in '+c.turnR.quarter.toFixed(2)+' against '+c.turnL.quarter.toFixed(2)+' s)');
   check(gd>=.1&&gd<=.25,'and so does the Dr.I, whose rotary turns nearly as hard in a smaller aeroplane ('+d.turnR.t.toFixed(1)+' against '+d.turnL.t.toFixed(1)+' s, '+Math.round(gd*100)+'%)');
   const g=id=>PS.get(id).feel.gyro||0;check(g('fokker-dr1')>=g('sopwith-camel')*.75&&g('fokker-dr1')<g('sopwith-camel')&&['spad-xiii','fokker-d7','se5a','albatros-d5'].every(id=>!g(id)),'the Dr.I\'s gyroscope is about four fifths of the Camel\'s (its engine\'s published weight and speed), and the in-line engines have none');}
  check(c.turnR.lost>c.turnL.lost+10,'its nose drops in a right turn and rises in a left one ('+Math.round(c.turnR.lost)+' m lost against '+Math.round(c.turnL.lost)+')');
  /* the twist is the engine's torque at the propeller (published power over published propeller speed) against the wing:
     Camel 741 N m, Dr.I 653 on a smaller wing, D.VII 941 and more, SPAD XIII 995 through a gear that turns its propeller
     the other way. So the slow-turning in-lines twist harder than the rotaries, and the SPAD to the right */
  check(c.twist<-8&&d.twist<c.twist&&v.twist<d.twist&&s.twist>-v.twist,'hands off at full power each engine rolls its plane by its torque over its wing: the Camel '+c.twist.toFixed(0)+' degrees in 8 s (left), the Dr.I '+d.twist.toFixed(0)+', the D.VII '+v.twist.toFixed(0)+', and the SPAD XIII hardest of the four');
  check(s.twist>8,'and the SPAD XIII\'s geared engine, its propeller turning the other way, rolls it to the RIGHT ('+s.twist.toFixed(0)+' degrees)');
  /* the roll: NACA Report 755 puts the least a fighter should have at pb/2V 0.07 and found the good ones of 1940-45 at 0.07
     to 0.10; the 1917-18 accounts put these four at or under it, the Camel's ailerons the poorest and the Fokkers'
     balanced ones the best (they rolled at 0.14 to 0.25 here before) */
  check(all.every(r=>r.helix>.04&&r.helix<=.074),'on the ailerons alone none of the four rolls faster than the standard later fighters were built to, pb/2V 0.07 (Camel '+c.helix.toFixed(3)+', SPAD '+s.helix.toFixed(3)+', Dr.I '+d.helix.toFixed(3)+', D.VII '+v.helix.toFixed(3)+')');
  check(c.helix<s.helix&&c.helix<d.helix&&d.helix<v.helix&&s.helix<v.helix&&c.rate<s.rate&&c.rate<d.rate&&c.rate<v.rate,'the Camel\'s ailerons are the poorest of the four and the D.VII\'s the best ('+c.rate.toFixed(0)+' degrees a second; SPAD '+s.rate.toFixed(0)+', Dr.I '+d.rate.toFixed(0)+', D.VII '+v.rate.toFixed(0)+')');
  check(c.rudder>d.rudder&&d.rudder>s.rudder*2.5&&d.rudder>v.rudder*2.5,'the Camel answers the rudder quickest: '+c.rudder.toFixed(0)+' degrees of bank in a second on the rudder alone (Dr.I '+d.rudder.toFixed(0)+', SPAD '+s.rudder.toFixed(0)+', D.VII '+v.rudder.toFixed(0)+')');
  check(c.both>s.both*1.4&&c.both>v.both*1.4&&d.both>s.both*1.4&&d.both>v.both*1.4,'and with stick and rudder together the Camel and the Dr.I are over quickest ('+c.both.toFixed(0)+' and '+d.both.toFixed(0)+' degrees in a second; SPAD '+s.both.toFixed(0)+', D.VII '+v.both.toFixed(0)+')');
  check(c.turnR.t<s.turnR.t*.85&&c.turnR.t<v.turnR.t,'and to the right it turns inside the SPAD and the D.VII');
  const dt=Math.max(d.turnR.t,d.turnL.t),st=Math.min(s.turnR.t,s.turnL.t);
  check(dt<st*.9&&d.turnR.t+d.turnL.t<v.turnR.t+v.turnL.t-1,'the Dr.I turns inside the SPAD and the D.VII (a hard turn in '+d.turnR.t.toFixed(1)+' s to the right and '+d.turnL.t.toFixed(1)+' to the left; SPAD '+st.toFixed(1)+', D.VII '+v.turnR.t.toFixed(1)+')');
  check(d.climb>c.climb&&d.top<=c.top+2&&d.top<s.top-20&&d.top<v.top-8,'the Dr.I climbs better than the Camel and is the slow one with it ('+d.top.toFixed(0)+' km/h)');
  check(s.top>c.top+20&&s.top>d.top+20&&s.top>v.top+10,'the SPAD is the fastest of the four ('+s.top.toFixed(0)+' km/h)');
  check(s.dive>c.dive+25&&s.dive>d.dive+25&&s.dive>v.dive+8,'and out-dives them all ('+s.dive.toFixed(0)+' km/h after 12 s; Camel '+c.dive.toFixed(0)+', Dr.I '+d.dive.toFixed(0)+', D.VII '+v.dive.toFixed(0)+')');
  check(PL.model(PS.spec('spad-xiii')).gl>PL.model(PS.spec('sopwith-camel')).gl,'it is built to take more load than the others');
  check(st>Math.max(c.turnR.t,c.turnL.t)&&st>Math.max(v.turnR.t,v.turnL.t)&&s.hold>c.hold&&s.hold>d.hold&&s.hold>v.hold,'the SPAD is the heaviest of them in a turn, hard or held ('+s.hold.toFixed(1)+' s held; Camel '+c.hold.toFixed(1)+', Dr.I '+d.hold.toFixed(1)+', D.VII '+v.hold.toFixed(1)+')');
  check(v.climb4>c.climb4*1.5&&v.climb4>d.climb4*1.5&&v.climb4>s.climb4*1.2&&v.ceil>s.ceil,'the D.VII holds its climb at height ('+v.climb4.toFixed(1)+' m/s at 4,000 m; Camel '+c.climb4.toFixed(1)+', Dr.I '+d.climb4.toFixed(1)+', SPAD '+s.climb4.toFixed(1)+')');
  check(Math.abs(v.turnR.t/v.turnL.t-1)<.06&&Math.abs(v.turnR.lost-v.turnL.lost)<25,'and is docile: with no rotary engine it has no gyroscope, and turns nearly the same both ways ('+v.turnR.t.toFixed(1)+' and '+v.turnL.t.toFixed(1)+' s), its nose neither dropping nor rising with the way it goes');
  check(v.eta<=1.001,'the power its published speed and climb ask for is no more than its engine gives ('+Math.round(v.eta*100)+'% of '+PS.get('fokker-d7').figures.power+' hp; 103% of 230 before the biplane\'s span factor)');
  /* Munk's span factor: the Dr.I and the SPAD now reach the ceilings published for them (they stopped 600 and 270 m short) */
  check(Math.abs(d.ceil-6100)<150&&Math.abs(s.ceil-6650)<150&&Math.abs(c.ceil-5800)<150&&Math.abs(v.ceil-7000)<150,'the four reach their published ceilings (Camel '+Math.round(c.ceil)+' of 5,800 m, SPAD '+Math.round(s.ceil)+' of 6,650, Dr.I '+Math.round(d.ceil)+' of 6,100, D.VII '+Math.round(v.ceil)+' of 7,000)');
  check(PS.ofEra('ww1').every(p=>p.wings>=2&&Math.abs(p.spec.span/(p.figures.span*3.28084)-1.1)<.005)&&PS.get('fokker-dr1').wings===3&&PS.ofEra('ww2').every(p=>p.wings===1&&Math.abs(p.spec.span/(p.figures.span*3.28084)-1)<.005),'every biplane and the triplane has Munk\'s span factor of 1.1 for the drag of making lift, and no monoplane has');
  /* the D.VII flown into the stall on purpose keeps more of its lift's angle in hand than the thin-winged SPAD */
  check(PL.model(PS.spec('fokker-d7')).as>PL.model(PS.spec('spad-xiii')).as*1.2,'its thick wing stalls later than the SPAD\'s thin one');}
/* ----- 1917-18: the six that came next ----- */
{const c=R['sopwith-camel'],sp=R['spad-xiii'],d=R['fokker-dr1'],v=R['fokker-d7'],se=R['se5a'],bf=R['bristol-f2b'],re=R['re8'],a5=R['albatros-d5'],a3=R['albatros-d3'],dfw=R['dfw-c5'];
  const scouts=[c,sp,d,v,se,a5,a3],two=[re,dfw];
  check([se,bf,re,a5,a3,dfw].every(r=>r.top>150&&r.top<225&&r.stall>65&&r.stall<100),'the six new ones fly between 150 and 225 km/h and stall between 65 and 100');
  check(se.top>c.top+25&&se.top>=sp.top-5&&se.dive>c.dive+40&&se.dive>v.dive+30,'the S.E.5a is fast, with the SPAD ('+se.top.toFixed(0)+' km/h, SPAD '+sp.top.toFixed(0)+') and dives well ('+se.dive.toFixed(0)+' km/h)');
  check(se.rate<v.rate&&se.helix<=.074&&se.twist<-8&&Math.abs(se.turnR.t/se.turnL.t-1)<.06,'and steady: no quicker on the ailerons than the D.VII ('+se.rate.toFixed(0)+' degrees a second), no gyroscope, nearly the same turn both ways; its direct-drive engine twists it left like the rest ('+se.twist.toFixed(0)+' degrees in 8 s), not the SPAD\'s way: a gun platform');
  check(a5.rate<v.rate/1.2&&a5.rate<se.rate&&a5.rate<a3.rate&&a5.rate<c.rate,'the Albatros D.Va is a sluggish roller ('+a5.rate.toFixed(0)+' degrees a second; D.VII '+v.rate.toFixed(0)+', S.E.5a '+se.rate.toFixed(0)+', D.III '+a3.rate.toFixed(0)+', Camel '+c.rate.toFixed(0)+')');
  check([se,bf,re,a5,a3,dfw].every(r=>r.helix>.03&&r.helix<=.074),'none of the six rolls on its ailerons faster than the 0.07 standard ('+[se,bf,re,a5,a3,dfw].map(r=>r.helix.toFixed(3)).join(', ')+')');
  check(re.twist>4&&[se,bf,a5,a3,dfw].every(r=>r.twist<-4),'the R.E.8\'s geared engine turns a left-handed propeller and twists it to the right ('+re.twist.toFixed(0)+' degrees in 8 s); the other five go left');
  check(PL.model(PS.spec('albatros-d5')).gl<PL.model(PS.spec('spad-xiii')).gl,'and its frame is rated for less load than the SPAD\'s (its lower wing, which flight/damage.js can now break: tests/damage.js)');
  /* the limits: no published figure for any 1917-18 type, so ours, in the order of the types' published names for strength */
  {const L=id=>PS.get(id).limits,k=id=>L(id).vne/PS.get(id).figures.seaLevelSpeed;
   check(PS.ofEra('ww1').every(p=>p.limits&&p.limits.g>=5&&p.limits.g<=8&&p.limits.vne>p.figures.seaLevelSpeed*1.35&&p.spec.gLimit===p.limits.g&&Math.abs(p.spec.vne*1.609344-p.limits.vne)<1.5),'every plane of 1917-18 has its limits: a g and a speed not to be dived past, which reach the flight\'s spec');
   check(k('spad-xiii')>=2&&k('se5a')>=2&&k('fokker-d7')>k('sopwith-camel')&&k('sopwith-camel')>k('fokker-dr1')&&k('fokker-dr1')>k('albatros-d5')&&k('albatros-d3')<=k('albatros-d5'),'in the order of their names for strength in a dive: the SPAD and the S.E.5a (twice their top speed), the D.VII, the Camel, the Dr.I, and the Albatros least ('+['spad-xiii','se5a','fokker-d7','sopwith-camel','fokker-dr1','albatros-d5'].map(id=>k(id).toFixed(2)).join(', ')+')');
   check(L('albatros-d5').weak.lower<1&&L('albatros-d3').weak.lower<1&&L('fokker-dr1').weak.upper<1&&!L('spad-xiii').weak,'the Albatros\'s lower wing and the Dr.I\'s upper are their weak parts; the SPAD has none');
   check(dfw.dive<L('dfw-c5').vne&&sp.dive<L('spad-xiii').vne&&se.dive<L('se5a').vne&&v.dive<L('fokker-d7').vne&&a5.dive>L('albatros-d5').vne&&a3.dive>L('albatros-d3').vne,'twelve seconds of a 40 degree dive flat out is inside the limit of the SPAD, the S.E.5a and the D.VII, and past the Albatros\'s ('+a5.dive.toFixed(0)+' km/h against '+L('albatros-d5').vne+')');}
  check(a5.top>a3.top+5,'the D.Va is a little faster than the D.III ('+a5.top.toFixed(0)+' against '+a3.top.toFixed(0)+' km/h)');
  check(two.every(r=>r.rate<Math.min(...scouts.map(x=>x.rate))-3),'the R.E.8 and the DFW roll slowest of all ('+re.rate.toFixed(0)+' and '+dfw.rate.toFixed(0)+' degrees a second)');
  check(two.every(r=>r.top<Math.min(...scouts.map(x=>x.top))),'and are slower than every scout');
  check(bf.rate>re.rate/.7&&bf.rate>dfw.rate/.7&&bf.rate>=a5.rate&&bf.top>re.top+25&&bf.top>dfw.top+30,'the Bristol fights like a single-seater: it rolls like a scout ('+bf.rate.toFixed(0)+' degrees a second), and is far quicker than the other two-seaters ('+bf.top.toFixed(0)+' km/h)');
  check(dfw.climb>re.climb*1.6,'the DFW climbs much better than the R.E.8 ('+dfw.climb.toFixed(1)+' against '+re.climb.toFixed(1)+' m/s)');
  for(const id of ['bristol-f2b','re8','dfw-c5']){const g=PS.get(id).gunner;check(g&&g.n>0&&g.rpm>0&&g.speed>300&&g.range>=350&&g.range<=450,PS.get(id).short+' carries a gunner with a '+(g&&g.name)+' on a ring');}
  check(!PS.list.filter(p=>!['bristol-f2b','re8','dfw-c5'].includes(p.id)).some(p=>p.gunner),'and no single-seater has one');}
/* ----- 1943-44 ----- */
{const sp=R['spitfire-ix'],me=R['bf109g'],p=R['p51d'],fw=R['fw190a8'];
  check(p.top>sp.top+40&&p.top>fw.top+20&&p.top>me.top+60,'the P-51D is the fastest near the ground ('+p.top.toFixed(0)+' km/h; Fw 190 '+fw.top.toFixed(0)+', Spitfire '+sp.top.toFixed(0)+', 109 '+me.top.toFixed(0)+')');
  /* the rates of roll at cruise against the wartime measurements: NACA Report 868, fig. 47 (50 lb stick force, 10,000 ft), read at
     each plane's cruise in indicated mph; the 109 is not in it */
  for(const [id,want,at] of [['spitfire-ix',84,'269 mph, the normal wing'],['p51d',94,'300 mph, the P-51B-1-NA'],['fw190a8',135,'284 mph']]){const P=PS.get(id),M=PL.model(P.spec),q=F.mk(P.spec,3000,M.vc/Math.sqrt(PL.sigma(3000)));let last=F.bank(q),turned=0;
    for(let i=0;i<120*3;i++){q.step(DT,{pitch:0,roll:1,yaw:0,throttle:1},()=>-1e4);const b=F.bank(q);let d=b-last;if(d<-Math.PI)d+=2*Math.PI;if(d>Math.PI)d-=2*Math.PI;last=b;if(i>=120)turned+=d;}
    const r=turned/2*57.2958;check(within(r,want,.05),P.short+': full aileron at cruise rolls at '+r.toFixed(0)+' degrees a second (NACA Report 868: about '+want+' at '+at+')');}
  check(fw.roll<sp.roll*.85&&fw.roll<p.roll*.85&&fw.roll<me.roll,'the Fw 190 rolls quickest, by far over the Spitfire and the P-51D ('+fw.roll.toFixed(1)+' s; Spitfire '+sp.roll.toFixed(1)+', P-51D '+p.roll.toFixed(1)+', 109 '+me.roll.toFixed(1)+')');
  check(sp.hold<p.hold*.9&&sp.hold<fw.hold*.9&&sp.hold<me.hold&&sp.climb>p.climb&&sp.climb>fw.climb,'the Spitfire turns inside and out-climbs both newcomers (a held turn in '+sp.hold.toFixed(1)+' s; P-51D '+p.hold.toFixed(1)+', Fw 190 '+fw.hold.toFixed(1)+', 109 '+me.hold.toFixed(1)+')');
  check(p.dive>sp.dive&&fw.dive>me.dive-15,'the P-51D out-dives the Spitfire ('+p.dive.toFixed(0)+' against '+sp.dive.toFixed(0)+' km/h)');}
/* ----- 1942-45: the heavy bomber ----- */
{const L=R['lancaster-b1'],P=PS.get('lancaster-b1'),ids=['spitfire-ix','bf109g','p51d','fw190a8'],fighters=ids.map(id=>R[id]),M=PL.model(PS.spec('lancaster-b1'));
  check(P.heavy&&P.runway&&P.engines===4&&P.figures.power===4*1280&&P.hp>3*Math.max(...ids.map(id=>PS.get(id).hp)),'the Lancaster is a heavy bomber on four engines of 1,280 hp, takes far more punishment than a fighter, and wants a runway');
  check(fighters.every(f=>L.top<f.top-100)&&fighters.every(f=>L.roll>f.roll*2.5)&&fighters.every(f=>L.hold>f.hold*1.5),'it is far slower than every fighter of its years ('+L.top.toFixed(0)+' km/h), slow to roll ('+L.roll.toFixed(1)+' s) and wide in a turn ('+L.hold.toFixed(1)+' s held)');
  check(fighters.every(f=>L.climb<f.climb/3)&&Math.abs(L.ceil-P.figures.ceiling)<150&&L.climb4>1,'it climbs slowly, but its blown engines hold their power: still '+L.climb4.toFixed(1)+' m/s at 4,000 m, to a ceiling of '+Math.round(L.ceil)+' m (published '+P.figures.ceiling+')');
  check(M.gl<=3&&fighters.every(f=>L.circuit.run>f.circuit.run*2.5),'its frame is rated for 3 g, and it uses several times a fighter\'s run to get off ('+Math.round(L.circuit.run)+' m of runway)');
  const G=P.gunners;
  check(!P.gunner&&Array.isArray(G)&&G.length===2&&G.every(g=>g.n>0&&g.rpm>0&&g.speed>300&&g.range>=350&&g.range<=450&&g.turret&&g.arc&&g.at.length===3)&&P.guns[0].n+G.reduce((a,g)=>a+g.n,0)===8,
    'eight Brownings in three turrets: the nose pair on the trigger, the tail ('+G[0].n+') and mid-upper ('+G[1].n+') turrets with gunners of their own');
  check(!PS.foes('fw190a8').some(p=>p.heavy)&&PS.foes('lancaster-b1').map(p=>p.id).sort().join()==='bf109g,fw190a8','a bomber is not sent up as a fighter; its own foes are the other side\'s fighters');
  /* its gunners at work (flight/fight.js): the bomber flies on by itself, an enemy is held at a place from it for six seconds */
  const Fi=require('../flight/fight.js'),V=(x,y,z)=>new THREE.Vector3(x,y,z);
  const trial=off=>{const F2=Fi.create(THREE,{add(){},remove(){}},{heightAt:()=>0}),b=F.mk(PS.spec('lancaster-b1'),1500,M.vc),t=F.mk(PS.spec('fw190a8'),1500,M.vc);
    const B=F2.addPlane(b,{side:'blue',ai:true,passive:true,gunner:G,skill:.6,hp:P.hp,radius:P.radius}),T=F2.addPlane(t,{side:'red',hp:1e9});T.ownStep=true;const at=[];
    for(let i=0;i<120*6;i++){t.pos.copy(b.pos).add(off);t.quat.copy(b.quat);t.speed=b.speed;const n0=F2.bullets.length;F2.step(DT,false,{});for(let k=n0;k<F2.bullets.length;k++)if(F2.bullets[k].from===B)at.push(F2.bullets[k].start.clone().sub(b.pos));}
    return {B,shots:B.shots,tail:B.turrets[0],top:B.turrets[1],aft:at.filter(v=>v.z>8).length,mid:at.filter(v=>v.z<=8).length};};
  {const r=trial(V(0,-25,250));check(r.B.turrets.length===2&&!r.B.rear&&!r.B.gunner&&r.tail.name==='tail'&&r.top.name==='dorsal','the fight gives the bomber a gunner to each turret behind the nose');
    check(r.tail.track&&!r.top.track&&r.aft>12&&r.mid===0,'an enemy astern and a little low is the tail gunner\'s alone: '+r.aft+' rounds from the tail in six seconds, none from the mid-upper');
    check(r.tail.track.z>.9&&r.tail.track.y<0,'and the tail turret points at him, astern and down');}
  {const r=trial(V(60,170,-120));check(r.top.track&&!r.tail.track&&r.mid>10&&r.aft===0,'one above and ahead is the mid-upper gunner\'s alone ('+r.mid+' rounds)');}
  {const r=trial(V(0,90,230));check(r.top.track&&r.tail.track&&r.mid>10&&r.aft>12,'one high astern has both turrets on him ('+r.aft+' rounds from the tail, '+r.mid+' from the mid-upper)');}
  /* each gunner aims from where he sits, not from the bomber's middle: the tail turret is 13 m astern of it, so a fighter
     close in off the quarter lies in a different direction from there (27 degrees off the tail from the middle, 33 from
     the turret), and aimed from the middle every round passed 5 m wide of it */
  {const R0=Math.random;let seed=5;Math.random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
    try{const F2=Fi.create(THREE,{add(){},remove(){}},{heightAt:()=>0}),b=F.mk(PS.spec('lancaster-b1'),1500,M.vc),t=F.mk(PS.spec('fw190a8'),1500,M.vc),off=V(30,4,60);
      const B=F2.addPlane(b,{side:'blue',ai:true,passive:true,gunner:[G[0]],skill:1,hp:P.hp,radius:P.radius}),T=F2.addPlane(t,{side:'red',hp:1e9});T.ownStep=true;let fromTail=0,n=0;
      for(let i=0;i<120*12;i++){t.pos.copy(off).applyQuaternion(b.quat).add(b.pos);t.quat.copy(b.quat);t.speed=b.speed;const n0=F2.bullets.length;F2.step(DT,false,{});
        for(let k=n0;k<F2.bullets.length;k++)if(F2.bullets[k].from===B){n++;const s0=F2.bullets[k].start.clone().sub(b.pos).applyQuaternion(b.quat.clone().invert());if(s0.z>11&&s0.z<16)fromTail++;}}
      const tr=B.turrets[0].track.clone().applyQuaternion(b.quat.clone().invert()),ang=Math.atan2(tr.x,tr.z)*57.3;
      check(n>100&&fromTail===n&&B.hits/B.shots>.6,'a fighter 60 m astern of the bomber\'s middle and 30 m out is hit by the tail gunner: his rounds leave from the turret, 13 m astern, and '+Math.round(B.hits/B.shots*100)+'% of '+B.shots+' strike');
      check(Math.abs(ang-Math.atan2(30,60-13.2)*57.3)<4,'and his turret points along the line from the turret to the fighter ('+ang.toFixed(0)+' degrees off the tail; from the bomber\'s middle it would be '+(Math.atan2(30,60)*57.3).toFixed(0)+')');}finally{Math.random=R0;}}
  {const r=trial(V(0,-80,-240));check(!r.top.track&&!r.tail.track&&r.shots===0,'and one ahead and below is in nobody\'s arc: that is the nose turret\'s, on the pilot\'s trigger');}
  /* the two-seaters' single ring is as it was: one gunner, no turrets */
  {const F2=Fi.create(THREE,{add(){},remove(){}},{heightAt:()=>0}),e=F2.addPlane(F.mk(PS.spec('re8'),900,40),{side:'blue',ai:true,gunner:PS.get('re8').gunner});check(e.gunner&&e.rear&&e.rear.range===400&&e.turrets===null&&e.rear.arc==='','a two-seater keeps its one ring gunner as before');}}
/* ----- a gunner leads by how his target moves against his own plane (flight/fight.js gun) -----
   His rounds leave with his own plane's speed added, so a pursuer keeping station on him, at his own speed, stands
   still in his sights and must be shot at where it is. (He led by the pursuer's whole speed over the ground, and every
   round went wide of one that was not dead astern.) */
{const Fi=require('../flight/fight.js'),V=(x,y,z)=>new THREE.Vector3(x,y,z),R=Math.random;
  /* the two-seater flies on by itself; the pursuer is held at a place from it (metres right, up and astern), flying as it flies */
  const station=(id,gunner,off,skill,secs)=>{let seed=7;Math.random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
    try{const F2=Fi.create(THREE,{add(){},remove(){}},{heightAt:()=>0}),sp=PL.model(PS.spec(id)).vc,b=F.mk(PS.spec(id),1500,sp),t=F.mk(PS.spec('fokker-d7'),1500,sp);
      const B=F2.addPlane(b,{side:'blue',ai:true,passive:true,gunner,skill,hp:1e9}),T=F2.addPlane(t,{side:'red',hp:1e9});T.ownStep=true;let speed=0,n=0;
      for(let i=0;i<120*secs;i++){t.pos.copy(off).applyQuaternion(b.quat).add(b.pos);t.quat.copy(b.quat);t.speed=b.speed;F2.step(DT,false,{});speed+=b.speed;n++;}
      return {shots:B.shots,hits:B.hits,rate:B.shots?B.hits/B.shots:0,speed:speed/n};}finally{Math.random=R;}};
  const pc=r=>Math.round(r.rate*100)+'% of '+r.shots+' rounds at '+Math.round(r.speed/MPH)+' mph';
  for(const id of ['bristol-f2b','re8','dfw-c5']){const g=PS.get(id).gunner,up=station(id,g,V(0,90,150),1,30),side=station(id,g,V(90,0,150),1,30),left=station(id,g,V(-90,0,150),1,30);
    check(up.shots>100&&up.rate>.6,PS.get(id).short+': a pursuer keeping station 150 m astern and 90 m above, at the gunner\'s own speed, is hit by a good gunner ('+pc(up)+')');
    check(side.shots>100&&side.rate>.6&&left.rate>.6,'and one 150 m astern and 90 m out to either side ('+pc(side)+'; '+pc(left)+')');}
  {const g=PS.get('bristol-f2b').gunner,far=station('bristol-f2b',g,V(150,30,150),1,30),nov=station('bristol-f2b',g,V(90,0,150),.3,30),ace=station('bristol-f2b',g,V(90,0,150),1,30);
    check(far.rate>.4,'and one well out on the quarter, 150 m back and 150 m out ('+pc(far)+')');
    check(nov.rate<ace.rate*.5&&nov.rate>0,'a green gunner still spreads his fire: skill, not the lead, sets them apart ('+pc(nov)+' against '+pc(ace)+')');}
  {const old=station('re8',true,V(80,40,180),1,30);check(old.shots>100&&old.rate>.3,'the plain yes-or-no gunner (a game\'s own two-seater) leads the same way ('+pc(old)+')');}
  {const G=PS.get('lancaster-b1').gunners,r=station('lancaster-b1',G,V(40,60,250),1,30);check(r.shots>500&&r.rate>.2,'and a bomber\'s turrets: a fighter high on the quarter at the bomber\'s own speed is hit ('+pc(r)+')');}}
/* ----- the Spitfire and the 109 fly exactly as they did before the others came: the numbers they were fitted to (but for
   the Spitfire's roll, set on 27 December 2026 from NACA Report 868 by the engine owner's decision) ----- */
{const pin={'spitfire-ix':{vmax:150.20544,vc:120.25376,vs:38.89248,rc:23.901400000000002,as:0.2617993877991494,mass:3400.1284055200003,p:429.65512090545724,k0:0.00010985831647515476,k1:1802.1483618153463,vt:75.10272,inc:0.017465372277311375,kr:.667,kp:1.15,ky:1,gyro:0,torque:.6,dihedral:6,gl:6,gear:1.55,ga:0.20943951023931953},
    'bf109g':{vmax:141.71168,vc:113.54816,vs:44.25696,rc:16.997680000000003,as:0.2617993877991494,mass:3147.9310478,p:324.2836962835089,k0:0.00009661425007576699,k1:2139.1899488716235,vt:70.85584,inc:0.02541771436501089,kr:.95,kp:1,ky:1,gyro:0,torque:.6,dihedral:6.5,gl:6,gear:1.45,ga:0.20943951023931953}};
  for(const id in pin){const M=PL.model(PS.spec(id)),w=pin[id];for(const k in w)check(Math.abs(M[k]-w[k])<=Math.abs(w[k])*1e-12,PS.get(id).short+': '+k+' is as it was ('+M[k]+')');}}
/* ----- sides and eras ----- */
{check(PS.ofEra('ww1').length===10&&PS.ofEra('ww2').length===5&&PS.ofEra('ww2').filter(p=>!p.heavy).length===4,'ten planes of 1917-18, and of 1943-44 four fighters and a heavy bomber');
  check(PS.ofEra('ww1').filter(p=>p.side==='blue').length===5&&PS.ofEra('ww1').filter(p=>p.side==='red').length===5,'WW1: five planes a side');
  check(PS.ofEra('ww2').filter(p=>p.side==='blue'&&!p.heavy).length===2&&PS.ofEra('ww2').filter(p=>p.side==='red'&&!p.heavy).length===2,'WW2: two fighters a side');
  check(PS.foes('sopwith-camel').map(p=>p.id).sort().join()==='albatros-d3,albatros-d5,dfw-c5,fokker-d7,fokker-dr1'&&PS.foes('fw190a8').map(p=>p.id).sort().join()==='p51d,spitfire-ix','a plane\'s foes are the other side of its own years');
  const M=PS.cast({player:'me',units:[{id:'me',kind:'plane',type:{ww1:'sopwith-camel',ww2:'spitfire-ix'}},{id:'them',kind:'plane',type:'foe',count:2}]},'ww1','fokker-d7');
  check(M.era==='ww1'&&M.units[0].type==='fokker-d7'&&M.units[1].types.join()==='sopwith-camel,spad-xiii,se5a,bristol-f2b,re8','a mission cast for 1917-18 with the player in a D.VII meets the Allied machines of those years');
  const N=PS.cast({player:'me',units:[{id:'me',kind:'plane',type:{ww1:'sopwith-camel',ww2:'spitfire-ix'}},{id:'them',kind:'plane',type:'foe',count:2}]},'ww2','sopwith-camel');
  check(N.units[0].type==='spitfire-ix'&&N.units[1].types.join()==='bf109g,fw190a8','a plane of the wrong years is not taken: the era\'s own is flown');}
/* ----- the heavy bomber in Air's own missions: where it may be chosen, and the words for its start in the air ----- */
{const fs=require('fs'),path=require('path'),mission=f=>JSON.parse(fs.readFileSync(path.join(__dirname,'..','skies','missions',f),'utf8')),free=mission('free-flight.json'),icpt=mission('intercept.json'),Lanc=PS.get('lancaster-b1');
  const talksOfTakeOff=M=>[M.about].concat(M.brief).some(l=>/take off|on the field|full throttle to take off/i.test(l));
  const C=PS.cast(free,'ww2','lancaster-b1'),me=C.units[0];
  check(me.type==='lancaster-b1'&&me.start.air===true&&me.start.alt===600&&C.airStarted===true,'free flight in the Lancaster: its runway start becomes a start in the air over the field');
  check(!talksOfTakeOff(C)&&/in the air over Ashby Field/.test(C.about)&&/in the air over Ashby Field/.test(C.brief[0])&&/wheels up/.test(C.brief[0]),'and the words say so: nothing of taking off or standing on the field ('+C.about+')');
  check(C.brief.length>=4&&C.brief.some(l=>/Millbrook/.test(l))&&C.brief.some(l=>/End finishes/.test(l)),'the rest of the brief is kept: where things lie, the bombs, End');
  const S=PS.cast(free,'ww2','spitfire-ix');check(!S.airStarted&&!S.units[0].start.air&&S.about===free.about&&S.brief.join()===free.brief.join()&&talksOfTakeOff(S),'a fighter still takes off from Ashby, in the words as written');
  check(!PS.cast(free,'ww2',null).airStarted&&!PS.cast(free,'ww1','sopwith-camel').airStarted,'and so does whatever the mission itself gives');
  const bare=JSON.parse(JSON.stringify(free));delete bare.airStart;const B=PS.cast(bare,'ww2','lancaster-b1');
  check(B.airStarted&&/^You start in the air over the field, wheels up/.test(B.brief[0])&&B.brief.length===free.brief.length+1&&B.about===free.about,'a mission with no words of its own for an air start gets one plain line ahead of its brief');
  check(PS.fits(Lanc,free)&&!PS.fits(Lanc,icpt)&&PS.ofEra('ww2').filter(p=>!p.heavy).every(p=>PS.fits(p,free)&&PS.fits(p,icpt)),'the Lancaster may be chosen for the free flight and not for the Intercept (two enemy fighters to shoot down); every fighter for both');
  const I=PS.cast(icpt,'ww2','lancaster-b1');check(I.units[0].type==='spitfire-ix'&&!I.airStarted&&I.units[1].types.join()==='bf109g,fw190a8','asked for all the same, the Intercept is flown in its own fighter');
  check(PS.fits(Lanc,{player:'me',units:[{id:'me',side:'blue',kind:'plane'},{id:'w',side:'blue',kind:'plane'},{id:'b',side:'red',kind:'balloon'}]})&&!PS.fits(null,free),'a wingman or a balloon is no one to dogfight');}
/* a blown engine holds its power to its rated height (flight/plane.js rated, ratedTop): flown level there, flat out, each
   makes its top speed of the figures (2%), and at sea level the same as before */
for(const P of PS.list.filter(q=>q.spec.supercharged)){const M=PL.model(P.spec),h=P.figures.topAt,p=F.mk(P.spec,h,PL.perf(M,h).top*.97);
  for(let i=0;i<120*120;i++)p.step(DT,fly(p,{vy:(h-p.pos.y)*.2}),()=>-1e4);
  check(P.spec.rated>0&&within(p.speed*3.6,P.figures.top,.02),P.short+': flown level at its rated height ('+h+' m) it makes '+Math.round(p.speed*3.6)+' km/h ('+P.figures.top+' in its figures, '+pc(p.speed*3.6,P.figures.top)+')');}
/* damage by part: every plane's table (flight/damage.js, from its size and layout) */
{const DM=require('../flight/damage.js');
  for(const P of PS.list){const T=PS.parts(P.id),L=P.layout||{},has=k=>T.parts.filter(q=>q.kind===k),inside=q=>q.min.every((v,i)=>v>=-P.figures.span/2-.5&&q.max[i]<=Math.max(P.figures.span,P.figures.length)/2+P.figures.length);
    const crew=(P.gunner?1:0)+(P.gunners||[]).length,eng=L.engines?L.engines.length:1,tanks=has('tank'),wingRoot=has('wing').filter(q=>q.vital);
    check(T&&DM.validate(DM.build(PS.shapeOf(P))).length===0&&has('crew').filter(q=>q.crew==='pilot').length===1,P.short+': its damage table reads, with one pilot');
    check(has('crew').filter(q=>q.crew==='gunner').length===crew&&has('engine').length===eng&&has('propeller').length===eng,P.short+': a part for each gunner ('+crew+'), engine and propeller ('+eng+')');
    check(tanks.length>=(L.tanks||['ahead-of-pilot']).length&&has('radiator').length===(L.radiators||[]).reduce((a,k)=>a+(k==='fuselage-sides'||k==='under-wings'?2:k==='under-engines'?eng:1),0),P.short+': its tanks where the layout puts them ('+(L.tanks||[]).join(', ')+')'+(L.radiators?' and radiators ('+L.radiators.join(', ')+')':''));
    const pilot=has('crew').find(q=>q.crew==='pilot'),eye=P.eye||[0,.95,.25];check(eye[0]>=pilot.min[0]&&eye[0]<=pilot.max[0]&&eye[2]>=pilot.min[2]&&eye[2]<=pilot.max[2]&&wingRoot.length>=2&&T.parts.every(inside),P.short+': the pilot sits where his eye is, each wing has a vital root, and every box lies within the airframe');
    const D=DM.create(T,{limits:{g:T.limits.g,vne:T.limits.vne}});check(D.share===0&&D.flight.power===1&&D.flight.liftL===1&&!D.hurt&&D.limits.g>0,P.short+': sound to begin with, with its g limit ('+D.limits.g+')');}}
console.log(bad?'planes: '+bad+' of '+n+' FAILED':'planes: all '+n+' checks passed');process.exit(bad?1:0);
