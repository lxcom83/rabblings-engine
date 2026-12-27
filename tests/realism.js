/* The flight games' shared realism (flight/realism.js) and what flight/fight.js and flight/plane.js do with it, with no
   game's files: node tests/realism.js [-v]
   Each setting is flown or fought for and its effect measured: unlimited rounds never empty, a plane that cannot be hurt
   takes no damage, unlimited fuel never burns, a sustained hard pull blacks the pilot out and he comes back when it
   eases, Collisions Off lets two planes pass, the sun's glare, jams in long bursts, the Intermediate flight model between
   Easy and Authentic in a stall, Torque Off takes the swing away, the slider's places set the right settings, and the
   score factor. Also that our published figures (rulesets/flight/realism.yaml) are the code's. */
global.window=global;global.THREE=global.THREE||require('../lib/three/three.min.js');
const PL=require('../flight/plane.js'),PS=require('../flight/planes.js'),Fi=require('../flight/fight.js'),R=require('../flight/realism.js'),D=require('../flight/damage.js'),Y=require('../mod/yaml.js'),fs=require('fs'),path=require('path');
const V=process.argv.includes('-v');let n=0,bad=0;
const check=(ok,what)=>{n++;if(!ok){bad++;console.log('FAIL  '+what);}else if(V)console.log('ok    '+what);};
const scene={add(){},remove(){}},DT=1/120;
let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
const spec={top:115,cruise:95,climb:1100,weight:1450,wingArea:230,span:28,stall:48,gyro:.2,torque:1};   /* a rotary scout of our own, about a Camel */
const mk=(y,v)=>{const p=PL.plane(spec);p.pos=new THREE.Vector3(0,y,0);p.quat=new THREE.Quaternion();p.speed=v||p.model.vc;return p;};
const S=o=>R.normal(Object.assign({},R.PLACES[4],o));
const fightWith=(set,o)=>{seed=11;return Fi.create(THREE,scene,Object.assign({heightAt:()=>0,realism:set,rng:rnd},o||{}));};

/* ---- the settings themselves ---- */
check(R.SETTINGS.length===11&&['vulnerable','ammo','fuel','gforce','collisions','glare','jams','model','torque','instruments','skill'].every(k=>R.SETTINGS.some(x=>x.id===k)),'eleven settings: damage, rounds, fuel, g-force, collisions, glare, jams, flight model, torque, instruments and the enemy skill');
check(R.SETTINGS.every(x=>x.name.split(' ').length<=2&&x.tip&&(x.range||x.values.every(v=>v[1].split(' ').length<=2&&v[2]))),'every name and choice is a word or two, each with its explanation for the hover');
check(JSON.stringify(R.normal({ammo:'lots',skill:9}))===JSON.stringify(Object.assign({},R.PLACES[R.START],{skill:1})),'a bad setting takes the start\'s, a skill is held to 0..1');
/* ---- the slider's places ---- */
check(R.PLACES.length===5&&R.placeOf(R.preset(0))===0&&R.placeOf(R.preset(4))===4&&R.placeOf(S({glare:'off'}))===-1,'five places from Low to High; a setting changed alone is the player\'s own mix');
{const L=R.preset(0),H=R.preset(4);check(L.ammo==='unlimited'&&L.fuel==='unlimited'&&L.gforce==='off'&&L.collisions==='off'&&L.glare==='off'&&L.jams==='off'&&L.model==='easy'&&L.torque==='off'&&L.instruments==='readout'&&L.vulnerable==='on','Low: everything easy (and still hurt by the enemy)');
 check(H.ammo==='limited'&&H.fuel==='limited'&&H.gforce==='on'&&H.collisions==='on'&&H.glare==='on'&&H.jams==='on'&&H.model==='authentic'&&H.torque==='on'&&H.instruments==='dials','High: everything on, Authentic');
 const f=R.PLACES.map(p=>R.factor(p));check(f.every((x,i)=>!i||x>f[i-1])&&Math.abs(f[4]-1.16)<1e-9,'each place up scores more than the one below ('+f.map(x=>x.toFixed(2)).join(', ')+')');}
/* ---- the score factor ---- */
{const T=R.OURS;check(Math.abs(R.factor(S({}))-(T.enemy_skill[0]+T.enemy_skill[1]*.9))<1e-12,'High is only the enemy\'s skill');
 check(Math.abs(R.factor(S({vulnerable:'off',collisions:'off'}))/R.factor(S({}))-T.invulnerable)<1e-12,'a plane that cannot be hurt multiplies by its figure, and Collisions Off is not counted again');
 const RB={invulnerable:.1,ammo_unlimited:.8,fuel_unlimited:.95,fuel_times:2,model:{easy:.5}};check(Math.abs(R.factor(S({fuel:'unlimited',skill:0}),RB)-.95*.95)<1e-12,'a game\'s own figures: its fuel counted twice when it says so');}
/* ---- rounds ---- */
{const guns=[{n:2,rpm:600,speed:820,damage:1,x:[-.3,.3]}];
 for(const [ammo,want] of [['unlimited',true],['limited',false]]){const F=fightWith(S({ammo,jams:'off'})),p=mk(900),e=F.addPlane(p,{side:'a',guns});e.ownStep=true;const full=e.ammo.left();
   for(let i=0;i<120*80;i++)F.step(DT,true,{pitch:0,roll:0,yaw:0,throttle:1});const fired=e.shots;
   if(want)check(e.ammo.left()===full&&fired>1000,'unlimited rounds never empty: '+full+' still after 80 s of fire ('+fired+' drawn)');
   else check(e.ammo.left()===0&&full===600&&fired>0&&fired<700,'limited rounds run out: two guns of 300 (ours: half a minute each) and then nothing ('+fired+' drawn)');}}
/* ---- damage off ---- */
{const F=fightWith(S({vulnerable:'off'})),p=mk(900),parts=PS.parts('sopwith-camel');const me=F.addPlane(p,{side:'a',parts});me.ownStep=true;
 const a=PL.plane(spec);a.pos=new THREE.Vector3(0,900,40);a.quat=new THREE.Quaternion();const foe=F.addPlane(a,{side:'b',ai:true,skill:1});
 for(let i=0;i<60;i++){F.hit(me,foe,5);F.burst(p.pos.clone(),8,10,foe);}
 for(let i=0;i<120*5;i++){const g=new THREE.Vector3(0,900,-30);F.bullets.push({pos:g.clone(),start:g.clone(),vel:new THREE.Vector3(0,0,820),life:2,from:foe,dmg:3});F.step(DT,false,{pitch:0,roll:0,yaw:0,throttle:1});}
 check(me.dmg.share===0&&!me.dead&&me.hp===me.hp0,'Damage Off: rounds, hits and bursts take nothing off the plane');
 F.realism=S({});F.hit(me,foe,5);check(me.dmg.share>0,'and with it On the same hit hurts');}
/* ---- fuel ---- */
{for(const [fuel,mins] of [['unlimited',0],['limited',1]]){const F=fightWith(S({fuel})),p=mk(900),e=F.addPlane(p,{side:'a',endurance:mins||10});e.ownStep=true;
   for(let i=0;i<120*90;i++){p.step(DT,{pitch:0,roll:0,yaw:0,throttle:1},()=>-1e4);F.step(DT,false,{throttle:1});}
   if(fuel==='unlimited')check(e.fuel===1&&!p.dry&&p.power>.9,'unlimited fuel: the tanks are full after a minute and a half flat out');
   else check(e.fuel===0&&p.dry&&p.power<.05,'limited fuel: a plane of a minute\'s endurance runs dry, and its engine stops');}
 const F=fightWith(S({fuel:'unlimited'})),p=mk(900),me=F.addPlane(p,{side:'a',parts:PS.parts('sopwith-camel')});me.ownStep=true;
 const tank=me.dmg.parts.find(q=>q.kind==='tank');if(tank){for(let i=0;i<40&&!me.dmg.leak;i++)F.hit(me,null,1,tank.id);for(let i=0;i<120*60;i++)F.step(DT,false,{throttle:1});check(me.dmg.fuel===1,'and a holed tank does not drain with Fuel Unlimited');}}
/* ---- g-force ---- */
{const B=R.pilot(),on=S({});let t=0,dark=-1;for(;t<8;t+=DT){B.step(DT,6.5,on);if(B.black>=1&&dark<0)dark=t;}
 const handsGone=B.hands;let back=-1;for(let u=0;u<10;u+=DT){B.step(DT,1,on);if(B.black===0&&back<0)back=u;}
 check(dark>1&&dark<6&&handsGone===0,'a sustained 6.5 g blacks the pilot out in '+dark.toFixed(1)+' s and his hands go');
 check(back>0&&back<5&&B.hands===1,'and he comes back '+back.toFixed(1)+' s after the load eases');
 const C=R.pilot();for(let u=0;u<3;u+=DT)C.step(DT,-3,on);check(C.red>.9&&C.hands<1,'a hard push reddens the view');
 const E=R.pilot();for(let u=0;u<8;u+=DT)E.step(DT,6.5,S({gforce:'off'}));check(E.black===0&&E.hands===1,'G-force Off: nothing');
 /* in the fight: the plane's hands follow, so a held pull lets go by itself */
 const F=fightWith(S({})),p=mk(900,70),e=F.addPlane(p,{side:'a'});e.ownStep=true;let low=1;for(let i=0;i<120*12;i++){p.step(DT,{pitch:1,roll:.9,yaw:0,throttle:1},()=>0);F.step(DT,false,{});low=Math.min(low,p.hands);}
 check(low<.5&&e.crew.black===0&&p.hands===1,'in a fight a held hard turn blacks the player out and takes his hands off the stick (down to '+low.toFixed(2)+'); the load eases and he is back');}
/* ---- collisions ---- */
{const run=coll=>{const F=fightWith(S({collisions:coll,vulnerable:'on'})),T=PS.parts('sopwith-camel');
   const a=mk(900),b=PL.plane(spec);b.pos=new THREE.Vector3(0,900,-200);b.quat=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI);b.speed=a.speed;
   const A=F.addPlane(a,{side:'a',parts:T}),B=F.addPlane(b,{side:'a',parts:T,passive:true,ai:true});A.ownStep=true;
   for(let i=0;i<120*3;i++){a.step(DT,{pitch:0,roll:0,yaw:0,throttle:1},()=>0);b.pos.addScaledVector(new THREE.Vector3(0,0,1),b.speed*DT);F.step(DT,false,{});}return A.dmg.share+B.dmg.share;};
 const on=run('on'),off=run('off');check(on>0&&off===0,'two planes flown into each other: hurt with Collisions On ('+on.toFixed(2)+'), they pass with it Off');
 const F=fightWith(S({collisions:'off'})),g=F.ground(()=>30,()=>0);check(g(0,0)===0,'and the ground under a plane is the bare ground, without the buildings on it');F.realism=S({});check(g(0,0)===30,'With Collisions On the buildings are solid');}
/* ---- glare ---- */
{const sun=new THREE.Vector3(.3,.5,-.8).normalize(),at=a=>new THREE.Vector3(Math.sin(a),0,-Math.cos(a)).applyAxisAngle(new THREE.Vector3(1,0,0),0);
 const g0=R.glare(sun,sun),side=new THREE.Vector3().copy(sun).applyAxisAngle(new THREE.Vector3(0,1,0),.6);
 check(g0>.95&&R.glare(side,sun)===0&&R.glare(new THREE.Vector3(0,0,-1),sun)<g0,'the glare: a white-out looking at the sun, nothing well away from it');
 const eye=new THREE.Vector3(),there=sun.clone().multiplyScalar(800).add(new THREE.Vector3(10,0,0)),elsewhere=new THREE.Vector3(800,0,0);
 check(R.inSun(eye,there,sun)&&!R.inSun(eye,elsewhere,sun),'a plane close by the sun is lost in it, one elsewhere is not');
 check(R.glare(sun,new THREE.Vector3(0,-1,0))===0,'and no glare with the sun down');}
/* ---- jams ---- */
{const long=jams=>{const G={};seed=3;for(let t=0;t<120;t+=1/60)R.jamStep(G,1/60,!G.jam,1,S({jams}),rnd);return {n:G.jams||0,G};};
 const on=long('on'),off=long('off');check(on.n>=2&&off.n===0,'held on the trigger for two minutes the guns jam ('+on.n+' times) with Jams On, never with it Off');
 const short=()=>{const G={};let k=0;seed=5;for(let t=0;t<120;t+=1/60){const fire=(t%4)<1;if(R.jamStep(G,1/60,fire,1,S({}),rnd))k++;}return k;};check(short()===0,'one-second bursts with rests between do not jam');
 const G={};let k=0,cleared=false;seed=9;for(let t=0;t<200&&!cleared;t+=1/60){const was=G.jam>0;R.jamStep(G,1/60,true,1,S({}),rnd);if(was&&!(G.jam>0))cleared=true;}check(cleared,'a jam clears after a while');
 /* in the fight: the player's guns stop while jammed */
 const F=fightWith(S({jams:'on',ammo:'unlimited'})),p=mk(900),e=F.addPlane(p,{side:'a',guns:[{n:2,rpm:600,speed:820,damage:1,x:[-.3,.3]}]});e.ownStep=true;let seen=false,quiet=0;
 for(let i=0;i<120*120;i++){const b=F.bullets.length;F.step(DT,true,{});if(e.jammed){seen=true;if(F.bullets.length<=b)quiet++;}}check(seen&&quiet>100,'and in a fight a jammed gun fires nothing until it clears');}
/* ---- the flight model in a stall ---- */
{const stallOf=model=>{const p=mk(900,40);const set=S({model,torque:'on'});R.plane(p,set);let low=900,roll=0,spun=0;
   for(let i=0;i<120*10;i++){p.step(DT,{pitch:1,roll:0,yaw:.6,throttle:1},()=>0);low=Math.min(low,p.pos.y);if(p.stalled)spun++;}return {lost:900-low,stalled:spun/120};};
 const a=stallOf('authentic'),m=stallOf('intermediate'),e=stallOf('easy');
 check(a.lost>m.lost&&m.lost>e.lost,'held hard back and with rudder, slow: Authentic loses most height ('+a.lost.toFixed(0)+' m), Intermediate less ('+m.lost.toFixed(0)+'), Easy least ('+e.lost.toFixed(0)+')');
 check(a.stalled>=m.stalled&&m.stalled>e.stalled,'and stays stalled longest ('+a.stalled.toFixed(1)+', '+m.stalled.toFixed(1)+' and '+e.stalled.toFixed(1)+' s)');}
/* ---- torque ---- */
{const swing=torque=>{const p=mk(900,40);R.plane(p,S({torque,model:'authentic'}));const h0=new THREE.Vector3(0,0,-1);let roll=0;
   for(let i=0;i<120*4;i++)p.step(DT,{pitch:.3,roll:0,yaw:0,throttle:1},()=>0);const f=new THREE.Vector3(0,0,-1).applyQuaternion(p.quat),r=new THREE.Vector3(1,0,0).applyQuaternion(p.quat);return {yaw:Math.abs(Math.atan2(f.x,-f.z)),bank:Math.abs(r.y)};};
 const on=swing('on'),off=swing('off');check(on.yaw+on.bank>.05&&off.yaw<on.yaw*.2&&off.bank<on.bank*.2,'a rotary at full power, pulling: its nose swings and it rolls with Torque On ('+on.yaw.toFixed(2)+', '+on.bank.toFixed(2)+'), hardly at all Off ('+off.yaw.toFixed(3)+', '+off.bank.toFixed(3)+')');}
/* ---- the enemy's skill ---- */
{const F=fightWith(S({skill:.9})),me=F.addPlane(mk(900),{side:'a'});me.ownStep=true;const f=F.addPlane(mk(900),{side:'b',ai:true,skill:.4}),w=F.addPlane(mk(900),{side:'a',ai:true,skill:.4});F.step(DT,false,{});
 check(f.skill>.6&&w.skill===.4,'Enemy skill raises the enemy\'s pilots ('+f.skill.toFixed(2)+'), not the player\'s wingmen');F.realism=S({skill:.5});F.step(DT,false,{});check(Math.abs(f.skill-.4)<1e-9,'and the middle of it leaves them as the mission made them');
 const G=Fi.create(THREE,scene,{heightAt:()=>0}),q=G.addPlane(mk(900),{side:'a'});q.ownStep=true;const p0=mk(900,30);G.addPlane(p0,{side:'b',ai:true});for(let i=0;i<10;i++)G.step(DT,false,{});check(q.crew&&q.crew.black===0&&q.p.hands==null&&G.realism===null,'with no realism given the fight is as it always was');}
/* ---- kept per game ---- */
{const mem={};global.localStorage={getItem:k=>k in mem?mem[k]:null,setItem:(k,v)=>{mem[k]=String(v);}};require('../ui/options.js');
 check(JSON.stringify(R.load('testgame'))===JSON.stringify(R.PLACES[R.START]),'nothing kept: the start place');R.save('testgame',S({glare:'off'}));
 check(R.load('testgame').glare==='off'&&R.load('othergame').glare===R.PLACES[R.START].glare&&mem['rabblings.testgame.settings'],'kept for that game only, in its own settings key');}
/* ---- our published figures are the code's ---- */
{const y=Y.parse(fs.readFileSync(path.join(__dirname,'..','rulesets','flight','realism.yaml'),'utf8'));
 check(JSON.stringify(y.score)===JSON.stringify(R.OURS),'rulesets/flight/realism.yaml\'s score figures are the code\'s');
 check(y.places.length===5&&y.places.every((p,i)=>JSON.stringify(R.normal(p))===JSON.stringify(R.PLACES[i]))&&y.start===R.START,'and its places and start');}
console.log((bad?'FAILED ':'')+(n-bad)+' of '+n+' realism checks passed');if(bad)process.exit(1);
