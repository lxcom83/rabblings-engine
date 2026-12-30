/* Damage by part, the flight games' shared standard (flight/damage.js, docs/DAMAGE-FORMAT.md "rabblings-damage/1"), with
   no game's files: node tests/damage.js   (every check is printed; -q prints only what fails)
   Our own planes' tables (flight/planes.js) and small hand-made ones. The die is thrown by a seeded generator, or by a
   list of throws set out in the check, so each check is the same every time. */
global.window=global;global.THREE=global.THREE||require('../lib/three/three.min.js');
const DM=require('../flight/damage.js'),PS=require('../flight/planes.js'),PL=require('../flight/plane.js'),Fi=require('../flight/fight.js');
let n=0,bad=0;const quiet=process.argv.includes('-q'),check=(ok,what)=>{n++;if(!ok){bad++;console.log('FAIL  '+what);}else if(!quiet)console.log('ok    '+what);};
/* a seeded die (mulberry32), and one that gives a set list of throws and then a fixed one */
const seeded=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const throws=(list,then)=>()=>list.length?list.shift():then;
const CAMEL='sopwith-camel',X=new THREE.Vector3(1,0,0),Y=new THREE.Vector3(0,1,0);
const bank=p=>Math.atan2(-X.clone().applyQuaternion(p.quat).y,Y.clone().applyQuaternion(p.quat).y);   /* to the right is positive */

/* every plane of ours has a table that reads, with its pilot */
{const bad0=PS.list.filter(p=>{const T=PS.parts(p.id);return !T||T.format!==DM.FORMAT||!T.parts.some(q=>q.kind==='crew'&&q.crew==='pilot');});
 check(!bad0.length,'each of our '+PS.list.length+' planes has a '+DM.FORMAT+' table with its pilot'+(bad0.length?' (not: '+bad0.map(p=>p.id).join(', ')+')':''));}

/* a round through one wing panel hits that panel and nothing else */
{const D=DM.create(PS.parts(CAMEL),{rng:throws([],.99)}),P=D.part('wing-upper-left-outer'),x=(P.min[0]+P.max[0])/2,y=(P.min[1]+P.max[1])/2;
 const r=D.shot([x,y,-30],[x,y,30],1),hurt=D.parts.filter(p=>p.damage>0).map(p=>p.id);
 check(r&&r.part.id==='wing-upper-left-outer'&&hurt.join()==='wing-upper-left-outer','a round along the chord of the upper left outer panel strikes that panel only ('+hurt.join()+')');
 check(D.sys['wing-left-outer']>0&&D.sys['aileron-left']>0&&D.sys['wing-right-outer']===0&&D.flight.liftL<1&&D.flight.liftR===1&&D.flight.power===1,'it costs the left wing a little lift and the left aileron a little, and nothing on the right or the engine');
 const D2=DM.create(PS.parts(CAMEL),{rng:throws([],.99)});check(D2.shot([x,y+3,-30],[x,y+3,30],1)===null&&D2.share===0,'a round passing a metre and more above the wing strikes nothing');
 const D3=DM.create(PS.parts(CAMEL),{rng:throws([.1],.99)});check(D3.shot([x,y,-30],[x,y,30],1)===null&&D3.share===0,'a rifle round may pass through the fabric (the die says it does): no harm');
 const D4=DM.create(PS.parts(CAMEL),{rng:throws([.1],.99)}),r4=D4.shot([x,y,-30],[x,y,30],6);check(r4&&r4.part.id==='wing-upper-left-outer','a shell bursts on the panel it strikes; it never passes through');}

/* a panel shot away rolls the plane towards it */
{const roll=(lose,secs)=>{const p=PL.plane(PS.spec(CAMEL));p.pos=new THREE.Vector3(0,1500,0);p.quat=new THREE.Quaternion();p.speed=p.model.vc;
   const D=DM.create(PS.parts(CAMEL),{rng:throws([],.99)});for(const id of lose)D.hit(id,999);p.dmg=D.flight;
   for(let i=0;i<120*secs;i++)p.step(1/120,{pitch:0,roll:0,yaw:0,throttle:.8},()=>-1e4);return {bank:bank(p),D};};
 const sound=roll([],3),left=roll(['wing-upper-left-outer','wing-lower-left-outer'],3),right=roll(['wing-upper-right-outer','wing-lower-right-outer'],3);
 check(left.D.part('wing-upper-left-outer').gone&&left.D.flight.liftL<left.D.flight.liftR&&!left.D.lost,'both left outer panels shot away: the left wing gives less lift, and the plane flies on ('+left.D.flight.liftL.toFixed(2)+' of '+left.D.flight.liftR.toFixed(2)+')');
 check(left.bank<sound.bank-.3&&right.bank>sound.bank+.3,'hands off, it rolls to the side that lost them (3 s: '+left.bank.toFixed(2)+' and '+right.bank.toFixed(2)+' rad, sound '+sound.bank.toFixed(2)+')');
 const inner=DM.create(PS.parts(CAMEL),{rng:throws([],.99)});inner.hit('wing-upper-left-inner',999);check(inner.lost==='wing'&&inner.part('wing-upper-left-outer').gone,'the inner panel shot away takes the outer one with it and the wing is gone');}

/* the engine: full power up to the point set, then less in step */
{const D=DM.create(PS.parts(CAMEL),{rng:throws([],.99)}),E=D.part('engine-1'),free=D.rules.engine.free,ev=[];
 ev.push(...D.hit('engine-1',E.strength*(free-.05)));const p1=D.flight.power;
 ev.push(...D.hit('engine-1',E.strength*.35));const p2=D.flight.power,want=1-(free+.3-free)/(1-free);
 check(p1===1&&Math.abs(p2-want)<1e-9,'an engine hurt to '+Math.round((free-.05)*100)+'% gives full power; to '+Math.round((free+.3)*100)+'% it gives '+Math.round(p2*100)+'% (rules.engine.free '+free+')');
 check(ev.some(e=>e.kind==='engine'&&e.text==='Engine hit'),'and the pilot is told "Engine hit"');
 D.hit('engine-1',E.strength);check(D.flight.power===0&&D.disabled&&!D.lost,'shot to pieces it gives nothing: the plane is disabled but not lost');
 const R=DM.create(PS.parts(CAMEL),{rng:throws([],.99),rules:{engine:{free:.5}}});R.hit('engine-1',E.strength*.45);check(R.flight.power===1,'the caller\'s rules change the point set (free 0.5: 45% damage, full power)');}

/* a holed tank: a leak, and the tank runs dry within its time */
{const D=DM.create(PS.parts(CAMEL),{rng:throws([],.99)}),ev=D.hit('tank',999);
 check(ev.some(e=>e.text==='Fuel leak')&&D.leak,'the tank shot through: "Fuel leak"');
 let t=0,dry=0,all=[];const [lo,hi]=D.rules.leak.empty;while(t<hi+20){all.push(...D.step(.5,{g:1,speed:40,stall:20,throttle:1}));t+=.5;if(!dry&&D.fuel<=0)dry=t;}
 check(dry>=lo&&dry<=hi+.5&&all.some(e=>e.kind==='dry'),'it empties in '+dry+' s (rules: '+lo+' to '+hi+' s) and says "Out of fuel"');
 check(D.flight.power===0&&D.disabled,'with the tank dry the engine stops');}

/* fire: it starts by the die, spreads to the fuselage, is lost at its time unless put out by a dive with the fuel shut off */
{const mk=()=>DM.create(PS.parts(CAMEL),{rng:throws([0,0],.99)}),F=mk(),ev=F.hit('engine-1',1);
 check(F.fire&&ev.some(e=>e.text==='Engine on fire'),'an engine hit, the die low: "Engine on fire"');
 for(let t=0;t<12;t+=.5)F.step(.5,{g:1,speed:40,stall:20,throttle:1});
 check(F.part('rear-fuselage').damage>0&&F.part('engine-1').damage>1&&!F.lost,'after 12 s at full throttle it has spread to the fuselage and is burning the engine');
 let lostAt=0;for(let t=12;t<F.rules.fire.lost+2&&!F.lost;t+=.5){F.step(.5,{g:1,speed:40,stall:20,throttle:1});lostAt=t+.5;}
 check(F.lost==='fire'&&lostAt<=F.rules.fire.lost+.5,'left burning, the plane is lost at '+lostAt+' s ('+F.lost+'; rules: '+F.rules.fire.lost+' s)');
 const O=mk();O.hit('engine-1',1);let out=null;for(let t=0;t<30&&!out;t+=.5){const e=O.step(.5,{g:1,speed:20*O.rules.fire.dive*1.2,stall:20,throttle:0}).find(x=>x.kind==='fireout');if(e)out=t;}
 check(out!==null&&!O.fire&&!O.lost&&O.engines[0].running===false,'throttle shut and diving fast, the fire goes out ("Fire out", at '+out+' s) and the engine with it');
 const S=mk();S.hit('engine-1',1);for(let t=0;t<20;t+=.5)S.step(.5,{g:1,speed:20*1.2,stall:20,throttle:0});check(S.fire,'throttle shut but too slow a glide: it still burns');
 const N=DM.create(PS.parts(CAMEL),{rng:throws([],.99)});N.hit('engine-1',1);check(!N.fire,'the die high: an engine hit and no fire');}

/* the pilot: a light wound slows his hands for a while, a serious one takes his reach, a second kills him */
{const D=DM.create(PS.parts(CAMEL),{rng:throws([.9],.99)}),W=D.rules.wounds;let ev=D.hit('pilot',1);
 check(D.pilot.wound==='light'&&D.flight.stick===W.lightStick&&ev[0].text==='Pilot wounded','a light wound: "Pilot wounded", his hands slower ('+D.flight.stick+')');
 for(let t=0;t<W.lightSecs+1;t+=.5)D.step(.5,{});check(D.flight.stick===1,'after '+W.lightSecs+' s his hands are back');
 const S=DM.create(PS.parts(CAMEL),{rng:throws([W.dead+.01,W.dead+.01],.99)});ev=S.hit('pilot',1);
 check(S.pilot.wound==='serious'&&S.flight.reach===W.seriousReach&&S.hurt&&ev[0].text==='Pilot badly wounded','a serious wound: "Pilot badly wounded", he cannot move the stick as far ('+S.flight.reach+') and breaks off');
 ev=S.hit('pilot',1);check(S.pilot.wound==='dead'&&S.lost==='pilot'&&ev.some(e=>e.text==='Pilot killed'),'a second serious wound kills him: "Pilot killed", and the plane is lost');
 /* (grace 0, so the path across the cockpit meets the pilot alone) */
 const tight=Object.assign({},PS.parts(CAMEL),{grace:0}),B=DM.create(tight,{rng:throws([.1],.99)}),pl=B.part('pilot'),y=(pl.min[1]+pl.max[1])/2,z=(pl.min[2]+pl.max[2])/2;
 check(B.shot([-30,y,z],[30,y,z],1)===null&&!B.pilot.wound,'a round across the cockpit may be stopped by what is in the way (the die low: one in '+Math.round(1/W.spared)+')');
 const B2=DM.create(tight,{rng:throws([.99,.9],.99)}),r2=B2.shot([-30,y,z],[30,y,z],1);check(r2&&r2.part.id==='pilot'&&B2.pilot.wound==='light','the die high, it finds him');}

/* overload: a sound airframe stands its limit times "ultimate"; a weakened wing breaks well inside it */
{const G=7,R=DM.RULES,run=(D,g,secs)=>{const ev=[];for(let t=0;t<secs;t+=.05)ev.push(...D.step(.05,{g,speed:40,stall:20,throttle:1}));return ev;};
 const S=DM.create(PS.parts(CAMEL),{rng:seeded(7),limits:{g:G,vne:0}});const ev=run(S,G*R.overload.ultimate*.99,60);
 check(!ev.some(e=>e.kind==='break')&&S.share===0&&!S.lost,'a sound Camel held at '+(G*R.overload.ultimate*.99).toFixed(1)+' g for a minute (limit '+G+', stands '+R.overload.ultimate+' times it): nothing breaks');
 const S2=DM.create(PS.parts(CAMEL),{rng:seeded(8),limits:{g:G,vne:0}});run(S2,G*1.2,60);check(S2.share===0,'nor at the fifth over the limit a hard pull can reach for a moment ('+(G*1.2).toFixed(1)+' g)');
 let broke=0;for(let k=0;k<10;k++){const W=DM.create(PS.parts(CAMEL),{rng:seeded(100+k),limits:{g:G,vne:0}});W.hit('wing-upper-left-inner',W.part('wing-upper-left-inner').strength*.8);const e=run(W,G,10);if(e.some(x=>x.kind==='break'))broke++;}
 check(broke>=9,'a wing root shot to 80% breaks at the limit ('+G+' g) within 10 s ('+broke+' in 10)');
 const C=DM.create(PS.parts(CAMEL),{rng:seeded(5),limits:{g:G,vne:0}}),ce=run(C,G*R.overload.ultimate*R.overload.creak*1.05,5);check(ce.some(e=>e.text==='The wings creak'),'near what it stands the wings creak, a warning');
 const V=DM.create(PS.parts(CAMEL),{rng:seeded(9),limits:{g:G,vne:80}});let vl=[];for(let t=0;t<30&&!V.lost;t+=.05)vl.push(...V.step(.05,{g:1,speed:80*1.3,stall:20,throttle:1}));
 check(vl.some(e=>e.kind==='flutter')&&V.flight.ailL<1,'dived well past the speed not to be passed, the ailerons flutter and a wing fails');}

/* a table from outside: read, checked, and used in place of ours */
{const T={format:'rabblings-damage/1',name:'Test kite',hp:10,grace:0,parts:[
   {id:'pilot',kind:'crew',box:[[-.3,0,0],[.3,1,.6]]},
   {id:'left-wing',kind:'wing',box:[[-5,0,-.5],[-.3,.2,.5]],strength:4,vital:true,links:[{system:'wing-left-outer',share:.5},{system:'aileron-left',share:1}]},
   {id:'right-wing',kind:'wing',box:[[.3,0,-.5],[5,.2,.5]],strength:4,vital:true,links:[{system:'wing-right-outer',share:.5},{system:'aileron-right',share:1}]},
   {id:'motor',kind:'engine',box:[[-.4,-.4,-1.5],[.4,.4,-.5]],strength:2,links:[{system:'engine-1',share:1}]}],rules:{engine:{free:0}}};
 check(DM.validate(T).length===0,'a hand-made table with four parts reads');
 const t=PS.parts(CAMEL,T);check(t.name==='Test kite'&&PS.parts(CAMEL).parts.length===4,'given for the Camel, it is the Camel\'s table from then on');
 const D=DM.create(PS.parts(CAMEL),{rng:throws([],.99)});D.shot([3,.1,-20],[3,.1,20],1);check(D.part('right-wing').damage===1&&D.flight.ailR===.75&&D.flight.ailL===1,'a round through its right wing hurts that wing, and its link (share 1) takes a quarter of the right aileron with a quarter of its strength ('+D.flight.ailR+' left)');
 D.hit('motor',1);check(Math.abs(D.flight.power-.5)<1e-9,'its own rules stand (engine.free 0: half the engine\'s strength, half the power)');
 D.hit('left-wing',4);check(D.lost==='wing','a vital wing shot away loses the plane');
 PS.parts(CAMEL,null);check(PS.parts(CAMEL).parts.length>10,'and parts(id, null) gives ours back');
 const no=Object.assign({},T,{parts:T.parts.slice(1)}),odd=Object.assign({},T,{parts:T.parts.concat([{id:'x',kind:'engine',box:[[0,0,0],[1,1,1]],links:[{system:'engine-9',share:1}]}])});
 check(DM.validate(no).some(s=>/pilot/.test(s))&&DM.validate(odd).some(s=>/not known/.test(s))&&DM.validate({format:'other',parts:T.parts}).some(s=>/format/.test(s)),'a table without its pilot, with a system not known or in another format is refused, in words');
 let thrown='';try{DM.read(no);}catch(e){thrown=e.message;}check(/cannot be used/.test(thrown),'and read() says so: "'+thrown.slice(0,60)+'..."');}

/* in the fight: a round from the fight's own guns finds the part; a plane with no table keeps the old rule */
{const scene={add(){},remove(){}},F=Fi.create(THREE,scene,{heightAt:()=>-1e4}),mk=()=>{const p=PL.plane(PS.spec(CAMEL));p.pos=new THREE.Vector3(0,1000,0);p.quat=new THREE.Quaternion();p.speed=0;return p;};
 let die=.99;const said=[];F.onDamage=(e,ev)=>said.push(...ev.map(x=>x.text));
 const A=F.addPlane(mk(),{side:'a',parts:PS.parts(CAMEL),rng:()=>die});A.ownStep=true;const shooter={ai:true,hits:0};
 const P=A.dmg.part('wing-upper-left-outer'),x=(P.min[0]+P.max[0])/2,y=1000+(P.min[1]+P.max[1])/2,b={pos:new THREE.Vector3(x,y,-20),vel:new THREE.Vector3(0,0,800),life:2,from:shooter,dmg:6};b.start=b.pos.clone();F.bullets.push(b);
 for(let i=0;i<10;i++)F.step(1/120,false,{pitch:0,roll:0,yaw:0,throttle:0});
 check(A.struck==='wing-upper-left-outer'&&A.dmg.part('wing-upper-left-outer').damage===6&&shooter.hits===1,'a shell from the fight\'s guns strikes the panel its path crosses ('+A.struck+')');
 check(A.hp<A.hp0&&A.hp===A.hp0*(1-A.dmg.share)&&A.p.dmg===A.dmg.flight,'the plane\'s hp follows what is left of it, and the flight reads its damage');
 die=0;F.hit(A,null,999,'pilot');check(A.dead&&said.includes('Pilot killed'),'damage put on the pilot by name: the plane is lost, and onDamage told it ("Pilot killed")');
 const B=F.addPlane(mk(),{side:'b'});B.ownStep=true;check(!B.dmg&&B.hp===24,'a plane added with no table has no parts and 24 hits (the old rule)');
 for(let i=0;i<23;i++)F.hit(B,null,1);check(!B.dead&&B.hp===1,'23 hits anywhere and it flies on');F.hit(B,null,1);check(B.dead,'the 24th brings it down');
 const C=F.addPlane(mk(),{side:'c',hp:5});C.ownStep=true;const c2={pos:new THREE.Vector3(0,1000,-20),vel:new THREE.Vector3(0,0,800),life:2,from:shooter,dmg:2};c2.start=c2.pos.clone();F.bullets.push(c2);
 for(let i=0;i<10;i++)F.step(1/120,false,{pitch:0,roll:0,yaw:0,throttle:0});check(C.hp===3,'a round through its ball takes its damage off the old hits (5 to '+C.hp+')');
 const E=F.addPlane(mk(),{side:'e',ai:true,parts:PS.parts(CAMEL)});F.hit(E,shooter,999,'engine-1');check(E.down&&!E.dead,'an AI plane with its engine shot out is down: out of the fight, gliding, not yet fallen');}

/* a part that goes with another without ever being hit itself: its links count whole, and no figure the flight reads is NaN
   (the player's plane once flew off to nowhere after a wing took its neighbours with it) */
{const box=[[-1,-1,-1],[1,1,1]],D=DM.create({format:'rabblings-damage/1',name:'t',parts:[
   {id:'spar',kind:'wing',box,strength:1,falls:['outer']},{id:'outer',kind:'wing',side:'left',box,strength:5,links:[{system:'wing-left-outer',share:.5},{system:'aileron-left',share:.5}]},
   {id:'pilot',kind:'crew',crew:'pilot',box,strength:0}]},{rng:()=>.99});
 D.hit('spar',9);check(D.part('outer').gone&&Object.values(D.flight).every(Number.isFinite)&&D.flight.liftL<1&&D.flight.ailL===.5,'a part taken off with another, never hit itself, passes its links on as numbers');}
console.log(bad?'damage: '+bad+' of '+n+' FAILED':'damage: all '+n+' checks passed');process.exit(bad?1:0);
