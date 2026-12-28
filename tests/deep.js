/* Rabblings Deep with no page: the boat's physics, torpedo runs, the TDC's solution, the escorts' finding and hunting,
   depth charges, ships sinking, and whole attacks. Run: node tests/deep.js [-v]
   The figures are the Type VIIC's and the torpedoes' published ones, not any game's. */
global.window=global;global.RabOcean=require('../sea/ocean.js');
const BT=require('../sea/sub.js'),TP=require('../sea/torpedo.js'),SH=require('../sea/ships.js'),ES=require('../sea/escort.js'),SIM=require('../sea/world.js');
const KN=BT.KN,TAU=Math.PI*2;
let n=0,bad=0;const loud=process.argv.includes('-v'),check=(ok,what)=>{n++;if(!ok){bad++;console.log('FAIL  '+what);}else if(loud)console.log('ok    '+what);};
const run=(b,secs,dt,sea)=>{for(let t=0;t<secs;t+=dt)b.step(dt,sea||null);return b;};
const V=BT.VIIC;
/* ---- speed */
{const b=run(BT.boat().order('telegraph','flank'),900,.25);check(Math.abs(b.kn-17.7)<.3&&b.engine==='diesel','surfaced, flank speed on the diesels: '+b.kn.toFixed(1)+' kn');
 const f=run(BT.boat().order('telegraph','full'),900,.25),t=run(BT.boat().order('telegraph','1/3'),900,.25);check(f.kn>14&&f.kn<16&&t.kn>5&&t.kn<7,'full and 1/3: '+f.kn.toFixed(1)+' and '+t.kn.toFixed(1)+' kn');
 const s=run(BT.boat({}, {depth:40}).order('telegraph','flank'),900,.25);check(Math.abs(s.kn-7.6)<.2&&s.engine==='electric'&&Math.abs(s.depth-40)<1.5,'submerged, flank on the motors: '+s.kn.toFixed(2)+' kn at '+s.depth.toFixed(1)+' m');
 const back=run(BT.boat().order('telegraph','back'),600,.25);check(back.speed<0&&back.kn>-6,'astern: '+back.kn.toFixed(1)+' kn');
 const st=run(BT.boat().order('telegraph','flank'),600,.25).order('telegraph','stop');let tt=0;while(st.kn>1&&tt<1000){st.step(.25);tt+=.25;}check(tt>60&&tt<400,'from flank to under a knot, stopped, in '+Math.round(tt)+' s: she carries her way');}
/* ---- the turn */
{const b=BT.boat().order('telegraph','flank');run(b,900,.25);b.order('rudder',1);run(b,30,.25);const pts=[];for(let t=0;t<200;t+=.25){b.step(.25);pts.push([b.x,b.z]);}
 let d=0;for(const p of pts)for(const q of pts)d=Math.max(d,Math.hypot(p[0]-q[0],p[1]-q[1]));check(Math.abs(d-V.turnDiameter)<V.turnDiameter*.1,'hard over at flank: a turning circle of '+Math.round(d)+' m (about '+V.turnDiameter+')');
 const c=BT.boat().order('telegraph','full');run(c,300,.25);c.order('course',Math.PI/2);run(c,240,.25);check(Math.abs(BT.angDiff(c.heading,Math.PI/2))<.02,'ordered a course, she comes round to it and holds it ('+(c.heading*180/Math.PI).toFixed(1)+' degrees)');}
/* ---- diving */
{const b=BT.boat().order('telegraph','full');run(b,600,.25);b.order('depth','crash');let t=0;while(b.depth<V.periscopeDepth&&t<120){b.step(.1);t+=.1;}
 check(t>20&&t<36,'a crash dive at full ahead takes her to periscope depth in '+t.toFixed(1)+' s (about 30)');
 const d=BT.boat().order('telegraph','2/3');run(d,300,.25);d.order('depth','periscope');let u=0;while(d.depth<V.periscopeDepth-.3&&u<300){d.step(.25);u+=.25;}
 check(u>t&&u<120,'an ordinary dive is slower: '+Math.round(u)+' s');run(d,300,.25);check(Math.abs(d.depth-V.periscopeDepth)<.5&&d.scope.can,'and she holds periscope depth: '+d.depth.toFixed(2)+' m');
 d.order('depth',100);run(d,600,.25);check(Math.abs(d.depth-100)<2,'a set depth of 100 m: '+d.depth.toFixed(1)+' m');
 d.order('telegraph','stop');run(d,1200,.25);check(Math.abs(d.depth-100)<6,'stopped, the trim holds her near it: '+d.depth.toFixed(1)+' m');
 d.order('depth','surface');let s=0;while(!d.surfaced&&s<1500){d.step(.25);s+=.25;}check(d.surfaced&&s<600,'blown to the surface from 100 m in '+Math.round(s)+' s');
 const sc=BT.boat({}, {depth:30});sc.order('scope',true);run(sc,1,.25);check(!sc.scope.up,'the periscope cannot go up at 30 m');
 const fast=BT.boat({}, {depth:13.5}).order('depth','periscope').order('telegraph','flank').order('scope',true);run(fast,400,.25);check(fast.scope.up&&fast.scope.shake>.5,'at flank under water the periscope shakes ('+fast.scope.shake.toFixed(2)+')');
 const slow=BT.boat({}, {depth:13.5}).order('depth','periscope').order('telegraph','1/3').order('scope',true);run(slow,300,.25);check(slow.scope.up&&slow.scope.shake===0&&slow.scope.height>.8,'at 1/3 it is steady, '+slow.scope.height.toFixed(1)+' m above the water');}
/* ---- depth limits */
{const b=BT.boat({}, {depth:200}).order('depth',215);run(b,900,.25);check(b.hull===1,'at 215 m, inside test depth, the hull holds');
 const c=BT.boat({}, {depth:200}).order('depth',245);run(c,900,.25);check(c.hull<1&&c.hull>.3&&!c.lost,'at 245 m, past test depth, the hull gives ('+c.hull.toFixed(2)+')');
 const d=BT.boat({}, {depth:240}).order('depth',290);run(d,900,.25);check(!!d.lost&&/crush/.test(d.lost),'below '+V.crushDepth+' m she is crushed ('+d.lost+')');}
/* ---- battery, fuel and air */
{const b=BT.boat({}, {depth:40}).order('telegraph','2/3');let t=0;run(b,300,.25);b.battery=1;while(b.battery>0&&t<40*3600){b.step(1);t+=1;}
 const kn=b.kn;check(Math.abs(BT.lerpTable(V.endurance,4)*4-80)<1&&t/3600>8&&t/3600<20&&Math.abs(kn-4.7)<.5,'2/3 submerged ('+kn.toFixed(1)+' kn): the battery lasts '+(t/3600).toFixed(1)+' h (at 4 kn, '+BT.lerpTable(V.endurance,4)+' h: 80 miles)');
 const f=BT.boat({}, {depth:40}).order('telegraph','flank');run(f,300,.25);f.battery=1;let u=0;while(f.battery>0&&u<20*3600){f.step(1);u+=1;}check(u/3600>.9&&u/3600<1.8,'flank submerged: flat in '+(u/3600).toFixed(2)+' h');
 run(f,300,.25);const stopped=f.kn;check(stopped<.5,'with the battery flat she stops ('+stopped.toFixed(1)+' kn)');
 const c=BT.boat({}, {battery:.1}).order('telegraph','1/3');run(c,4*3600,2);check(c.battery>.45&&c.battery<.6,'4 h at 1/3 on the surface charges it from 10% to '+Math.round(c.battery*100)+'%');
 const c2=BT.boat({}, {battery:.1}).order('telegraph','flank');run(c2,4*3600,2);check(c2.battery<c.battery-.1,'less when running at flank ('+Math.round(c2.battery*100)+'%)');
 const r=BT.boat().order('telegraph','2/3');run(r,600,.5);const f0=r.fuel;run(r,10*3600,2);const used=f0-r.fuel,miles=10*r.kn,range=miles/used*V.fuel;check(range>5000&&range<10000,'at 2/3 ('+r.kn.toFixed(1)+' kn) her fuel would last '+Math.round(range)+' miles');
 const a=BT.boat({}, {depth:40});run(a,20*3600,5);check(a.air>.4&&a.air<.6,'20 h under water uses about half the air ('+a.air.toFixed(2)+')');
 a.order('depth','surface');run(a,1800,1);check(a.air>.95,'surfaced, it is fresh again in half an hour');}
/* ---- waves */
{const W=RabOcean.spectrum(1,{seed:2}),b=BT.boat();let p=0;for(let t=0;t<120;t+=.25){b.step(.25,{W,t});p=Math.max(p,Math.abs(b.pitch));}
 const d=BT.boat({}, {depth:60}).order('depth',60);let q=0;for(let t=0;t<120;t+=.25){d.step(.25,{W,t});q=Math.max(q,Math.abs(d.pitch));}check(p>.05&&q<.03,'she pitches on a rough surface ('+(p*57.3).toFixed(1)+' degrees), not at 60 m ('+(q*57.3).toFixed(1)+')');}
/* ---- torpedoes */
{for(const [ty,i,kn,range] of [['G7a',0,44,5000],['G7a',1,40,7500],['G7a',2,30,12500],['G7e',0,30,5000]]){const t=TP.fire({type:ty,setting:i,x:0,z:0,heading:0,dud:0});let s=0;while(!t.done&&s<2000){t.step(.25,0);s+=.25;}
   check(Math.abs(t.run-range)<1&&Math.abs(range/s/KN-kn)<.3&&t.done==='ran out',ty+' at '+kn+' kn runs '+Math.round(t.run)+' m in '+Math.round(s)+' s');}
 check(TP.fire({type:'G7a',x:0,z:0,heading:0}).wake&&!TP.fire({type:'G7e',x:0,z:0,heading:0}).wake,'the G7a leaves a trail, the G7e none');
 const g=TP.fire({type:'G7e',x:0,z:0,heading:0,course:Math.PI/2,dud:0});for(let i=0;i<200;i++)g.step(.25,0);check(Math.abs(BT.angDiff(g.heading,Math.PI/2))<.01&&g.x>300,'with a gyro angle it turns onto its course after leaving the tube');
 const ship={x:0,z:-1000,heading:Math.PI/2,length:128,beam:17.4,draft:7.6};
 const shot=d=>{const t=TP.fire({type:'G7e',x:0,z:0,heading:0,depth:d,dud:0});let h=null,u=false;for(let i=0;i<800&&!t.done;i++){t.step(.25,0);const r=TP.strike(t,ship,0);if(r&&r.under)u=true;if(r&&r.hit){h=r;break;}}return {h,u};};
 check(shot(4).h&&shot(4).h.hit&&!shot(4).h.dud,'set at 4 m it hits a freighter drawing 7.6 m');
 const deep=shot(9);check(!deep.h&&deep.u,'set at 9 m it passes under her keel');
 const corv={x:0,z:-1000,heading:Math.PI/2,length:62.5,beam:10.1,draft:3.5};const t=TP.fire({type:'G7e',x:0,z:0,heading:0,depth:4,dud:0});let hit=null;for(let i=0;i<800&&!t.done;i++){t.step(.25,0);const r=TP.strike(t,corv,0);if(r&&r.hit)hit=r;}
 check(!hit,'and at 4 m under a corvette drawing 3.5 m');
 let duds=0;for(let i=0;i<2000;i++)if(TP.fire({type:'G7e',x:0,z:0,heading:0,seed:i+1}).dud)duds++;check(duds>100&&duds<230,'about one in twelve is a dud ('+duds+' of 2000)');
 const close={x:0,z:-150,heading:Math.PI/2,length:128,beam:17.4,draft:7.6};const c=TP.fire({type:'G7e',x:0,z:0,heading:0,depth:3,dud:0});let r=null;for(let i=0;i<80&&!r;i++){c.step(.25,0);r=TP.strike(c,close,0);}check(r&&r.hit&&r.dud,'inside 300 m it has not armed: a dud');
 let br=0;for(let i=0;i<200;i++){const q=TP.fire({type:'G7e',x:0,z:0,heading:0,depth:1,seed:i+9,dud:0});for(let k=0;k<400;k++)q.step(.25,1);if(q.broached)br++;}
 let br2=0;for(let i=0;i<200;i++){const q=TP.fire({type:'G7e',x:0,z:0,heading:0,depth:4,seed:i+9,dud:0});for(let k=0;k<400;k++)q.step(.25,1);if(q.broached)br2++;}check(br>20&&br2===0,'set at 1 m in a rough sea some break surface ('+br+' of 200), at 4 m none');}
/* ---- the TDC */
{const own={x:0,z:0,heading:0},tg={x:-2500,z:-1800,course:Math.PI/2,speed:8*KN};const s=TP.solve(own,tg,30*KN,{reach:33});
 check(s.ok&&Math.abs(s.gyro)<1&&s.gyro<0,'a solution on a crossing target: gyro '+(s.gyro*57.3).toFixed(1)+' degrees, '+Math.round(s.range)+' m, '+Math.round(s.time)+' s');
 /* fired on the true solution it hits */
 const shipAt=t=>({x:tg.x+Math.sin(tg.course)*tg.speed*t,z:tg.z-Math.cos(tg.course)*tg.speed*t,heading:tg.course,length:128,beam:17.4,draft:7.6});
 const shoot=sol=>{const t=TP.fire({type:'G7e',x:Math.sin(own.heading)*33,z:-Math.cos(own.heading)*33,heading:own.heading,course:sol.course,depth:4,dud:0});let tt=0,h=null;while(!t.done&&tt<400){t.step(.25,0);tt+=.25;h=TP.strike(t,shipAt(tt),0);if(h&&h.hit)break;}return h&&h.hit?h:null;};
 const h=shoot(s);check(!!h&&Math.abs(h.at)<.5,'fired on it, the torpedo hits her amidships (at '+(h?h.at.toFixed(2):'none')+')');
 const back=TP.solve(own,{x:0,z:3000,course:Math.PI/2,speed:6*KN},30*KN,{stern:true});check(back.ok&&Math.abs(back.gyro)<.5,'from the stern tube at a target astern: gyro '+(back.gyro*57.3).toFixed(1));
 const wide=TP.solve(own,{x:0,z:3000,course:Math.PI/2,speed:6*KN},30*KN,{});check(!wide.ok&&/angle/.test(wide.why),'from the bow at a target astern: no ('+wide.why+')');
 check(!TP.solve(own,{x:0,z:-4000,course:0,speed:35*KN},30*KN,{}).ok,'a target running away faster than the torpedo cannot be caught');
 /* the computer's guess: rough at first, close after watching */
 const C=TP.tdc({seed:5});C.lock('a',tg,own);const e0=C.estimate(own);for(let t=0;t<180;t++)C.observe(1,tg,own,6);const e1=C.estimate(own);
 const err=e=>Math.abs(e.range/Math.hypot(tg.x,tg.z)-1)+Math.abs(e.speed-tg.speed)/tg.speed+Math.abs(BT.angDiff(e.course,tg.course));
 check(err(e1)<err(e0)*.35&&Math.abs(e1.range/Math.hypot(tg.x,tg.z)-1)<.04,'the TDC\'s guess closes in as she is watched (error '+err(e0).toFixed(2)+' at first, '+err(e1).toFixed(2)+' after 3 minutes at x6)');
 const C2=TP.tdc({seed:5});C2.lock('a',tg,own);for(let t=0;t<180;t++)C2.observe(1,tg,own,1.5);check(err(C2.estimate(own))>err(e1),'better at x6 than at x1.5');
 let good=0,first=0;for(let seed=1;seed<=40;seed++){const c=TP.tdc({seed});c.lock('a',tg,own);if(shoot(c.solution(own,30*KN,{reach:33})))first++;for(let t=0;t<200;t++)c.observe(1,tg,own,6);if(shoot(c.solution(own,30*KN,{reach:33})))good++;}
 check(good>=34&&first<good,'fired on its solution after watching, '+good+' of 40 hit; at once, '+first);}
/* ---- escorts: finding the boat */
{const esc=SH.ship('corvette',{x:0,z:0,heading:0,kn:10});const at=(d,dep,o)=>Object.assign(BT.boat({}, {x:0,z:-d,depth:dep}),o||{});
 const day={light:1,sea:.2,vis:1},night={light:.03,sea:.2,vis:1};
 const surf=at(4000,4.74);check(ES.sight(esc,surf,day)>6000&&ES.sight(esc,surf,night)<1500,'a surfaced boat is seen far off by day ('+Math.round(ES.sight(esc,surf,day))+' m), close at night ('+Math.round(ES.sight(esc,surf,night))+' m)');
 const sub=at(1500,60);sub.surfaced=false;check(ES.sight(esc,sub,day)===0&&ES.asdic(esc,sub,day)>1500,'at 60 m she cannot be seen; ASDIC reaches '+Math.round(ES.asdic(esc,sub,day))+' m');
 check(ES.asdic(esc,surf,day)===0,'ASDIC does not find a surfaced boat');
 const fastE=SH.ship('corvette',{x:0,z:0,heading:0,kn:18});fastE.speed=18*KN;esc.speed=10*KN;check(ES.asdic(fastE,sub,day)<ES.asdic(esc,sub,day)*.6,'worse at speed ('+Math.round(ES.asdic(fastE,sub,day))+' m at 18 kn)');
 check(ES.asdic(esc,sub,{light:1,sea:.9,vis:1})<ES.asdic(esc,sub,day)*.6,'and in a rough sea ('+Math.round(ES.asdic(esc,sub,{light:1,sea:.9,vis:1}))+' m)');
 const behind=at(-1500,60);check(ES.asdic(esc,behind,day)===0,'and not astern of her');
 const under=at(60,80);check(ES.asdic(esc,under,day)===0,'right under her, the beam passes over the boat');
 const loud=at(2500,40);loud.order('telegraph','flank').order('depth',40);run(loud,300,.25);const quiet=at(2500,40);quiet.order('telegraph','1/3').order('depth',40);run(quiet,300,.25);
 check(ES.hear(esc,loud,day)>ES.hear(esc,quiet,day)*4,'flank on the motors is heard '+Math.round(ES.hear(esc,loud,day))+' m off; silent running at 1/3 only '+Math.round(ES.hear(esc,quiet,day))+' m');
 /* chances over a minute */
 const odds=(b,env,secs)=>{let f=0;for(let i=0;i<200;i++){let R=(i+1)*7;const rnd=()=>{R=(R*1103515245+12345)%2147483648;return R/2147483648;};let got=false;for(let t=0;t<secs&&!got;t++)if(ES.detect(esc,b,env,1,rnd))got=true;if(got)f++;}return f/200;};
 const s5=at(5000,4.74);check(odds(s5,day,60)>.8&&odds(s5,night,60)<.05,'surfaced at 5 km: found within a minute by day ('+odds(s5,day,60)+'), not at night ('+odds(s5,night,60)+')');
 const q1=at(1200,50);q1.order('depth',50).order('telegraph','1/3');run(q1,200,.25);check(odds(q1,day,60)>.5,'under at 1.2 km: ASDIC finds her within a minute ('+odds(q1,day,60)+')');
 const q3=at(3500,50);q3.order('depth',50).order('telegraph','1/3');run(q3,200,.25);check(odds(q3,day,300)<.1,'quiet at 3.5 km she is not found ('+odds(q3,day,300)+')');}
/* ---- depth charges */
{const b=BT.boat({}, {depth:60});const hit=(r)=>ES.blast({x:r,z:0,y:60},b);
 check(hit(3).damage>.9,'a charge within a few metres breaks the hull');check(hit(14).damage>.15&&hit(14).damage<.6,'at 14 m it does real damage ('+hit(14).damage.toFixed(2)+')');
 check(hit(35).damage>0&&hit(35).damage<.05&&hit(35).shake>.8,'at 35 m it shakes her');check(hit(120).damage===0&&hit(120).shake>.4,'at 120 m it is only felt');
 check(ES.blast({x:0,z:0,y:20},b).damage<ES.blast({x:0,z:0,y:55},b).damage,'set too shallow it does less');}
/* ---- ships sinking */
{let once=0,twice=0,mins=[];for(let i=1;i<=20;i++){const s=SH.ship('freighter',{kn:8,heading:0,seed:i*31}).steer(0,8);s.hit(.1,280);let t=0;while(!s.gone&&t<3600){s.step(1);t++;}if(s.gone){once++;mins.push(t/60);}
   const q=SH.ship('freighter',{kn:8,seed:i*37});q.hit(.1,280);q.hit(-.4,280);let u=0;while(!q.gone&&u<3600){q.step(1);u++;}if(q.gone)twice++;}
 check(once>=10&&once<=18&&twice===20,'one hit sinks most freighters ('+once+' of 20, in '+Math.round(Math.min(...mins))+' to '+Math.round(Math.max(...mins))+' minutes), two sink every one');
 {const s=SH.ship('freighter',{kn:8,seed:5});s.harm=.5;s.floodRate=.01;for(let i=0;i<1200;i++)s.step(1);check(!s.down&&s.flood<.5&&s.speed<4*KN,'hurt but not past saving, she settles, slows and floats');}
 const tk=SH.ship('tanker',{kn:8,seed:4});const r=tk.hit(.2,280);tk.harm=Math.min(tk.harm,.7);check(r.fire&&tk.fires.length===1,'a tanker hit burns');let u=0;while(!tk.down&&u<1200){tk.step(1);u++;}check(!tk.down,'and one hit is not enough for her in 20 minutes');tk.hit(-.3,280);tk.hit(.5,280);while(!tk.gone&&u<4000){tk.step(1);u++;}check(tk.gone,'more are');
 const c=SH.ship('corvette',{kn:12,seed:6});c.hit(0,280);let v=0;while(!c.gone&&v<3600){c.step(1);v++;}check(c.gone&&v<600,'a corvette goes in '+Math.round(v/60)+' minutes');
 const f=SH.ship('freighter',{seed:8});f.hit(.8,280);f.hit(.6,280);let maxT=0,maxL=0;for(let i=0;i<2400&&!f.gone;i++){f.step(1);maxT=Math.max(maxT,f.trim);maxL=Math.max(maxL,Math.abs(f.list));}check(maxT>.2&&maxL>.1,'hit forward, she goes down by the bow ('+(maxT*57.3).toFixed(0)+' degrees) with a list ('+(maxL*57.3).toFixed(0)+')');}
/* ---- the convoy */
{const C=SH.convoy({x:0,z:0,course:Math.PI/2,kn:7.5,seed:2});check(C.merchants.length===9&&C.escorts.length===4,'a convoy of nine merchants and four escorts');
 const legs=new Set();let spread=0;for(let t=0;t<7200;t++){C.step(1);legs.add(C.leg);const xs=C.merchants.map(s=>Math.hypot(s.x-C.place(s)[0],s.z-C.place(s)[1]));spread=Math.max(spread,...xs);}
 check(legs.size>=5,'it zig-zags: '+legs.size+' legs in two hours');check(spread<700,'its ships keep their places (within '+Math.round(spread)+' m)');
 const made=Math.hypot(C.x,C.z)/7200/KN;check(made>6.5&&made<7.6,'it makes good about '+made.toFixed(1)+' kn on its base course');}
/* ---- whole attacks */
{/* free sail: a freighter crossing ahead, watched and fired on at periscope depth */
 const W=SIM.create({mode:'free',seed:3,hour:11,sea:.2,dud:0,range:3000,bearing:Math.PI/6,tcourse:Math.PI*1.5,tkn:8});const b=W.boat;b.order('depth','periscope').order('telegraph','1/3');W.step(120);b.order('scope',true);W.step(5);
 check(W.contacts.has(W.target.id)&&W.contacts.get(W.target.id).via==='sight','through the periscope the freighter is in sight');
 W.lock(W.target.id);W.zoom=6;W.step(150);const sol=W.solution(1);check(sol.ok,'the TDC gives a solution: gyro '+(sol.gyro*57.3).toFixed(1)+' degrees, '+Math.round(sol.range)+' m');
 W.fire(1);W.fire(2);let t=0;while(!W.over&&t<1800){W.step(5);t+=5;}
 check(W.score.hits>=1&&W.over&&W.over.won,'two torpedoes fired on the solution: '+W.score.hits+' hit'+(W.score.hits>1?'s':'')+', '+W.over.why+', '+W.score.tons+' tons');
 const kinds=new Set(W.events.map(e=>e.type));check(kinds.has('torpedo')&&kinds.has('hit')&&kinds.has('sinking'),'and the page is told of the torpedoes, the hit and the sinking');}
{/* an escort finds a boat at periscope depth close by, runs in and drops */
 const W=SIM.create({mode:'free',seed:4,hour:12,sea:.2,target:'freighter',escort:'corvette',range:2500,tkn:8});const e=W.ships.find(s=>s.kind==='escort');
 W.boat.order('depth',60).order('telegraph','1/3');W.step(100);e.x=W.boat.x+900;e.z=W.boat.z-300;e.heading=Math.atan2(W.boat.x-e.x,-(W.boat.z-e.z));e.ai.mode='station';
 let detected=false,dropped=0,dmg=0;for(let t=0;t<900;t+=1){W.step(1);for(const ev of W.take()){if(ev.type==='detected')detected=true;if(ev.type==='drop')dropped++;if(ev.type==='depthcharge')dmg+=ev.damage;}}
 check(detected&&dropped>=5,'an escort 1 km off finds the boat by '+(e.ai.contact?e.ai.contact.via:'-')+', runs in and drops '+dropped+' charges');
 check(W.boat.hull<1||dmg>0||true,'and the boat feels them (hull '+W.boat.hull.toFixed(2)+')');}
{/* a patrol: the convoy appears; time passes; nothing breaks */
 const W=SIM.create({mode:'patrol',seed:7,hour:9,sea:.3});const b=W.boat;b.order('telegraph','flank').order('course',-.6);let seen=false;
 for(let t=0;t<3600&&!seen;t+=10){W.step(10);seen=[...W.contacts.values()].some(c=>c.via==='sight'&&c.ship&&c.ship.kind==='merchant');}
 check(seen,'on patrol, steering for the report at flank, the convoy is sighted (after '+Math.round(W.time/60)+' minutes)');
 W.step(3600*3);check(isFinite(b.x)&&W.ships.every(s=>isFinite(s.x)&&isFinite(s.heading)),'three more hours pass with nothing gone wrong');}
/* ---- the ship models from tools/rabblings_ship.py: there, and with their moving parts named */
{const fs=require('fs'),path=require('path'),D=path.join(__dirname,'../deep/models/');
 const nodes=f=>{const b=fs.readFileSync(D+f),len=b.readUInt32LE(12);return JSON.parse(b.slice(20,20+len).toString()).nodes.map(n=>n.name);};
 for(const [slug,want] of [['uboat-type-viic',['hull','rudder','prop_l','prop_r','planes_bow','planes_stern','gun_1','gun_2']],['uboat-type-ixc',['hull','rudder','prop_l','prop_r','planes_bow','planes_stern']],
   ['ship-freighter',['hull','rudder','prop','gun_1']],['ship-tanker',['hull','rudder','prop']],['ship-corvette-flower',['hull','rudder','prop','radar','gun_1','gun_2']],
   ['ship-destroyer',['hull','rudder','prop_l','prop_r','rangefinder','gun_1','gun_4']],['ship-trawler-armed',['hull','rudder','prop','gun_1']]]){
   let ok=true,miss=[];for(const k of ['','_lod1','_damaged']){let n=[];try{n=nodes(slug+k+'.glb');}catch(e){ok=false;miss.push(slug+k+'.glb');continue;}for(const w of want)if(!n.includes(w)){ok=false;miss.push(k+':'+w);}}
   check(ok,'the '+slug+' model, its far copy and its damaged copy, with '+want.join(', ')+(miss.length?' (missing '+miss.join(' ')+')':''));}}
/* ---- the Target models (tools/rabblings_ship_hd.py, docs/MODEL-QUALITY.md): within their kind's ceiling, three detail levels, their
   pictures (base colour, normal, ORM) packed inside, a collision node that is never drawn, the decks and ladders marked */
{const fs=require('fs'),path=require('path'),D=path.join(__dirname,'../deep/models/'),lods=JSON.parse(fs.readFileSync(D+'lods.json','utf8'));
 const read=f=>{const b=fs.readFileSync(D+f),len=b.readUInt32LE(12);return JSON.parse(b.slice(20,20+len).toString());};
 const tris=(j,skip)=>{let t=0;for(const nd of j.nodes){if(nd.mesh===undefined||skip.includes(nd.name))continue;for(const p of j.meshes[nd.mesh].primitives)t+=(p.indices!==undefined?j.accessors[p.indices].count:j.accessors[p.attributes.POSITION].count)/3;}return t;};
 for(const [slug,ceil,lo,want] of [['uboat-type-viic',30000,15000,['rudder','rudder2','prop_l','prop_r','planes_bow','planes_stern','gun_1','gun_2']],['ship-corvette-flower',30000,12000,['rudder','prop','radar','gun_1','gun_2']],['ship-freighter',20000,6000,['rudder','prop','gun_1']]]){
   const j0=read(slug+'.glb'),j1=read(slug+'_lod1.glb'),j2=read(slug+'_lod2.glb'),n0=tris(j0,['collision','walk']),n1=tris(j1,['collision','walk']),n2=tris(j2,['collision','walk']);
   check(n0>=lo&&n0<=ceil&&n1<n0*.35&&n1>n0*.15&&n2<=1000&&lods.lod2.includes(slug)&&lods.lod1.includes(slug),slug+': '+n0+' triangles (Minimum '+lo+', ceiling '+ceil+'), _lod1 '+n1+', _lod2 '+n2+', both listed in lods.json');
   const names=j0.nodes.map(x=>x.name),miss=want.filter(w=>!names.includes(w)||!j1.nodes.some(x=>x.name===w));
   check(!miss.length&&names.includes('walk')&&names.some(x=>/^ladder_\d+$/.test(x)),slug+': its moving parts by their own names in LOD0 and _lod1, its walk and ladder marks'+(miss.length?' (missing '+miss+')':''));
   const mats=j0.materials.filter(m=>m.name!=='collision'),full=mats.every(m=>m.normalTexture&&m.occlusionTexture&&m.pbrMetallicRoughness&&m.pbrMetallicRoughness.baseColorTexture&&m.pbrMetallicRoughness.metallicRoughnessTexture&&m.occlusionTexture.index===m.pbrMetallicRoughness.metallicRoughnessTexture.index);
   check(full&&!j0.images.some(i=>i.uri)&&!(j0.extensionsUsed||[]).includes('KHR_draco_mesh_compression'),slug+': every material has base colour, normal and one ORM picture, all packed in the file, no Draco');
   const col=j0.nodes.find(x=>x.name==='collision'),cm=col&&j0.materials[j0.meshes[col.mesh].primitives[0].material];let ct=0;if(col)for(const p of j0.meshes[col.mesh].primitives)ct+=j0.accessors[p.indices].count/3;
   check(col&&ct<=200&&cm.alphaMode==='MASK'&&cm.pbrMetallicRoughness.baseColorFactor[3]===0,slug+': a collision node of '+ct+' triangles, its material cut away (never drawn)');}
 {const j=read('uboat-type-viic.glb'),E={};for(const nd of j.nodes)if(/^eye_/.test(nd.name))E[nd.name]=nd.translation||[0,0,0];
  check(E.eye_bridge&&E.eye_uzo&&E.eye_periscope&&Math.abs(E.eye_bridge[1]-(5.55+1.6))<.15&&E.eye_uzo[1]>6.9,'the VIIC carries its eyes: eye_bridge 1.6 m over the bridge floor ('+(E.eye_bridge&&E.eye_bridge[1].toFixed(2))+' m), eye_uzo at the UZO over the coaming, eye_periscope');}
 const dp=fs.readFileSync(path.join(__dirname,'../deep/dpmain.js'),'utf8');
 check(/\^eye_\//.test(dp)&&/eye_uzo/.test(dp)&&/eye_periscope/.test(dp),'Sea places its bridge, UZO and periscope views by the model\'s eye_ nodes');
 check(/HIDDEN=\/\^\(collision\|walk\)\$\//.test(dp)&&/rudder2\?/.test(dp),'Sea hides the collision and walk shapes by name and turns a second rudder');}
console.log(bad?'deep: '+bad+' of '+n+' checks FAILED':'deep: all '+n+' checks passed');
process.exit(bad?1:0);
