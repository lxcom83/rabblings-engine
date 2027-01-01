/* The flight games' shared plane and enemy pilots, and the Rabblings sky's cumulus, with no game's files: node tests/flight.js
   The figures below are the aircraft's own published ones (weights, wings, engines, speeds), not any game's.
   tests/redbaron.js uses the same trials on Red Baron 3D's planes when given the game's folder. */
global.window=global;global.THREE=global.THREE||require('../lib/three/three.min.js');
const PL=require('../flight/plane.js'),Fi=require('../flight/fight.js'),MPH=PL.MPH,FPM=PL.FPM;
const X=new THREE.Vector3(1,0,0),Y=new THREE.Vector3(0,1,0),Z=new THREE.Vector3(0,0,-1),cl=v=>Math.max(-1,Math.min(1,v));
const mk=(spec,y,v)=>{const p=PL.plane(spec);p.pos=new THREE.Vector3(0,y,0);p.quat=new THREE.Quaternion();if(v!==undefined)p.speed=v;return p;};
const bank=p=>Math.atan2(-X.clone().applyQuaternion(p.quat).y,Y.clone().applyQuaternion(p.quat).y);   /* to the right is positive */
const nose=p=>Math.asin(cl(Z.clone().applyQuaternion(p.quat).y)),heading=p=>{const f=Z.clone().applyQuaternion(p.quat);return Math.atan2(f.x,-f.z);};
/* a test pilot: holds a bank, and with the stick either a rate of climb, a speed, or a fixed pull */
function pilot(p,o){const inp={pitch:0,roll:cl(((o.bank||0)-bank(p))*3),yaw:0,throttle:o.thr===undefined?1:o.thr};
  if(o.speed!==undefined)inp.pitch=cl((p.speed-o.speed)*.08);else if(o.vy!==undefined)inp.pitch=cl((o.vy-p.vel.y)*.15);else if(o.pitch!==undefined)inp.pitch=o.pitch;return inp;}
const sea=()=>-1e4,DT=1/120;
/* level, flat out, wings held level, near sea level: the speed it settles at, mph */
function topSpeed(spec){const p=mk(spec,0,PL.model(spec).vc);for(let i=0;i<120*70;i++)p.step(DT,pilot(p,{vy:0}),sea);return p.speed/MPH;}
/* the height gained in 40 s at the best climbing speed, about sea level: feet a minute */
function climbRate(spec,h){const M=PL.model(spec),vy=PL.perf(M,h||0).vy,p=mk(spec,(h||0)-120,vy);for(let i=0;i<120*20;i++)p.step(DT,pilot(p,{speed:vy}),sea);const y0=p.pos.y;for(let i=0;i<120*40;i++)p.step(DT,pilot(p,{speed:vy}),sea);return (p.pos.y-y0)/40/FPM;}
/* a full turn from cruising speed, banked 75 degrees with the stick hard back: seconds, and the height lost */
function turnTime(spec,dir){const p=mk(spec,1000,PL.model(spec).vc);let turned=0,h0=heading(p),t=0;
  while(t<90&&Math.abs(turned)<2*Math.PI){p.step(DT,pilot(p,{bank:dir*1.3,pitch:1}),()=>0);let dh=heading(p)-h0;if(dh>Math.PI)dh-=2*Math.PI;if(dh<-Math.PI)dh+=2*Math.PI;turned+=dh;h0+=dh;t+=DT;}
  return {t,lost:1000-p.pos.y,speed:p.speed/MPH};}
/* the speed reached in 12 s of a 40 degree dive from cruise, flat out: mph */
function diveSpeed(spec){const p=mk(spec,3000,PL.model(spec).vc);p.quat.setFromAxisAngle(X,-.7);for(let i=0;i<120*12;i++)p.step(DT,{pitch:0,roll:0,yaw:0,throttle:1},()=>0);return p.speed/MPH;}
/* a fight: the player's plane flown by a script, enemies with their own pilots; how the enemies fared */
function fight(mine,foes,script,secs,ground,skill){const g=ground||(()=>0),scene={add(){},remove(){}},F=Fi.create(THREE,scene,{heightAt:g});
  const a=mk(mine,900);const A=F.addPlane(a,{side:'a',name:'me'});A.ownStep=true;A.hp=1e9;
  const E=foes.map((s,i)=>{const p=PL.plane(s);p.pos=new THREE.Vector3((i?1:-1)*120,900+(i?40:-30),-1600);p.quat=new THREE.Quaternion().setFromAxisAngle(Y,Math.PI);return F.addPlane(p,{side:'b',ai:true,name:'foe'+i,skill});});
  const out={crashed:0,shot:0,stalled:0,n:0,shots:0,low:1e9,hits:0};
  for(let i=0;i<120*secs;i++){const inp=script(i/120,a);if(!a.crashed)a.step(DT,inp,g);F.step(DT,false,inp);
    for(const e of E){if(e.dead)continue;out.n++;if(e.p.stalled)out.stalled++;out.low=Math.min(out.low,e.p.pos.y-g(e.p.pos.x,e.p.pos.z));}}
  for(const e of E){out.shots+=e.shots;if(e.p.crashed)out.crashed++;else if(e.dead)out.shot++;}out.hits=1e9-A.hp;out.stalled/=Math.max(1,out.n);return out;}
const scripts={
  weave:(t,p)=>pilot(p,{bank:Math.sin(t/9),vy:0,thr:.8}),
  circle:(t,p)=>pilot(p,{bank:1.1,vy:0,thr:1}),
  climb:(t,p)=>pilot(p,{bank:Math.sin(t/14)*.6,vy:3,thr:1}),
  dive:(t,p)=>pilot(p,{bank:Math.sin(t/7)*.8,vy:p.pos.y>450?-8:0,thr:.6})};
const lib={PL,mk,pilot,bank,nose,heading,topSpeed,climbRate,turnTime,diveSpeed,fight,scripts};
if(require.main!==module){module.exports=lib;return;}

let n=0,bad=0;const loud=process.argv.includes('-v'),check=(ok,what)=>{n++;if(!ok){bad++;console.log('FAIL  '+what);}else if(loud)console.log('ok    '+what);};   /* -v lists every check */
const camel={top:113,cruise:92,climb:1085,weight:1453,wingArea:231,span:31.6,power:130,gyro:.14,torque:1.1,roll:.95},
  dr1={top:115,cruise:92,climb:1130,weight:1291,wingArea:201,span:30,power:110,gyro:.1,torque:1.5,roll:.7,yaw:1.8},
  spad7={top:119,cruise:100,climb:900,weight:1632,wingArea:192,span:29,power:150,clmax:.9,roll:.7},
  se5a={top:132,cruise:106,climb:1030,weight:1988,wingArea:244,span:30,power:200,clmax:1,roll:.75},
  plain={top:110,cruise:90,climb:1000};
/* fitted to its figures: on paper and then flown */
for(const [name,s] of [['a plain plane',plain],['the Camel',camel],['the Spad VII',spad7],['the S.E.5a',se5a]]){const M=PL.model(s),f=PL.perf(M,0);
  check(Math.abs(f.top/MPH-s.top)<.5&&Math.abs(f.climb/FPM-s.climb)<s.climb*.012,name+' is fitted to its top speed and climb ('+(f.top/MPH).toFixed(1)+' mph, '+Math.round(f.climb/FPM)+' ft/min)');
  const top=topSpeed(s),rc=climbRate(s);check(Math.abs(top-s.top)<s.top*.02,name+' flown level settles at its top speed ('+top.toFixed(1)+' of '+s.top+' mph)');
  check(Math.abs(rc-s.climb)<s.climb*.04,name+' flown at its best climbing speed climbs as it should ('+Math.round(rc)+' of '+s.climb+' ft/min)');
  if(s.power)check(M.eta>.5&&M.eta<.95,name+': the power the fit needs is what its engine and a propeller give ('+Math.round(M.eta*100)+'% of '+s.power+' hp)');}
/* turning, speed and the dive */
{const c=turnTime(camel,1),cl_=turnTime(camel,-1),d=turnTime(dr1,1),s=turnTime(spad7,1),s5=turnTime(se5a,1);
 check(c.t<s.t*.9&&d.t<s.t*.9&&cl_.t<s.t,'the Camel and the Dr.I turn inside the Spad VII (a full turn in '+c.t.toFixed(1)+', '+d.t.toFixed(1)+' and '+s.t.toFixed(1)+' s)');
 check(c.t<cl_.t*.93,'the Camel turns quicker to the right than to the left ('+c.t.toFixed(1)+' against '+cl_.t.toFixed(1)+' s)');
 check(c.lost>cl_.lost+10,'and its nose drops in a right turn and rises in a left one ('+Math.round(c.lost)+' m lost against '+Math.round(cl_.lost)+')');
 const p=turnTime(plain,1),pl=turnTime(plain,-1);check(Math.abs(p.t-pl.t)<.05,'a plane with no rotary engine turns the same both ways');
 check(c.t>5&&c.t<12&&s.t>7&&s.t<20&&s5.t>7&&s5.t<20,'full turns take a believable time');
 const dc=diveSpeed(camel),ds=diveSpeed(spad7),d5=diveSpeed(se5a);check(ds>dc+8&&d5>dc+8,'the Spad VII and the S.E.5a out-dive the Camel ('+Math.round(ds)+' and '+Math.round(d5)+' against '+Math.round(dc)+' mph after 12 s)');
 check(topSpeed(spad7)>topSpeed(camel)+3&&topSpeed(se5a)>topSpeed(camel)+10,'and are faster on the level');}
/* speed lost in a hard turn and won back: energy only from the engine and height, only lost to drag */
{const p=mk(camel,2000,45);let e0=9.81*p.pos.y+p.speed*p.speed/2,up=0,seed=3;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/2147483648-1;};let inp={pitch:0,roll:0,yaw:0,throttle:0};
 for(let i=0;i<120*40;i++){if(i%60===0)inp={pitch:rnd(),roll:rnd(),yaw:rnd()*.5,throttle:0};p.step(DT,inp,()=>0);const e=9.81*p.pos.y+p.speed*p.speed/2;up=Math.max(up,e-e0);e0=Math.min(e0,e);}
 check(up<.5,'engine off, thrown about the sky, the plane never gains energy (most gained in a step '+up.toFixed(3)+' J a kg)');
 const a=mk(spad7,1000,45),b=mk(spad7,1000,45);for(let i=0;i<120*8;i++){a.step(DT,pilot(a,{vy:0}),()=>0);b.step(DT,pilot(b,{bank:1.2,vy:0}),()=>0);}
 check(b.speed<a.speed-2,'a hard level turn costs speed ('+Math.round(b.speed/MPH)+' against '+Math.round(a.speed/MPH)+' mph flying straight)');}
/* thin air */
{const M=PL.model(camel),c=PL.ceiling(M),sv=PL.ceiling(M,100*FPM);check(sv>4500&&sv<7500,'the Camel\'s ceiling comes out near the real one ('+Math.round(sv/.3048)+' ft)');
 check(PL.perf(M,3000).climb<PL.perf(M,0).climb*.7&&PL.perf(M,3000).stall>PL.perf(M,0).stall*1.1,'higher up it climbs worse and stalls faster');
 const rc=h=>{const vy=PL.perf(M,h).vy,p=mk(camel,h,vy);for(let i=0;i<120*90;i++)p.step(DT,pilot(p,{speed:vy}),()=>0);return p.pos.y-h;};
 const hi=rc(c+500),lo=rc(c*.5);check(hi<0&&lo>150,'above its ceiling it cannot climb, at half that height it can ('+Math.round(hi)+' m and +'+Math.round(lo)+' m in 90 s)');
 const set=PL.model(Object.assign({ceiling:15000},camel));check(Math.abs(PL.ceiling(set,100*FPM)/.3048-15000)<200,'a ceiling given is the ceiling flown');}
/* the stall */
{const p=mk(plain,1000,40);let low=9,minV=99,sawStall=false,t=0;for(;t<60;t+=DT){p.step(DT,{pitch:0,roll:0,yaw:0,throttle:0},()=>0);minV=Math.min(minV,p.speed);if(p.stalled)sawStall=true;if(sawStall)low=Math.min(low,nose(p));if(sawStall&&p.speed>p.vstall*1.2)break;}
 check(sawStall&&low<-.12&&t<60,'engine off and hands off, it slows to the stall, the nose drops ('+Math.round(low*57.3)+' degrees) and it flies again');
 const q=mk(plain,1000,40);let maxBank=0,lowq=9;for(let i=0;i<120*30;i++){q.step(DT,{pitch:i>120*8?1:0,roll:0,yaw:0,throttle:0},()=>0);if(q.stalled){maxBank=Math.max(maxBank,Math.abs(bank(q)));lowq=Math.min(lowq,nose(q));}}
 check(maxBank>.25&&lowq<-.2&&q.pos.y<980,'held back into the stall, a wing drops and the nose falls ('+Math.round(maxBank*57.3)+' degrees of bank, nose '+Math.round(lowq*57.3)+')');
 const hard=o=>{const r=mk(Object.assign({},plain,o),1000,PL.model(plain).vs*1.5);let s=false;for(let i=0;i<120*2;i++){r.step(DT,{pitch:1,roll:0,yaw:0,throttle:1},()=>0);if(Math.abs(r.alpha)>r.model.as)s=true;}return s;};
 check(!hard({})&&hard({assist:false}),'a hard pull at speed stalls the wing only when the pilot\'s help is off');}
/* the rudder and the slip */
{const p=mk(plain,1000,40);for(let i=0;i<120*3;i++)p.step(DT,{pitch:0,roll:0,yaw:1,throttle:.8},()=>0);check(p.slip>.08&&heading(p)<-.05&&bank(p)<-.03,'left rudder slips the plane, swings it left and brings the left wing down');
 const a=mk(plain,1000,40),b=mk(plain,1000,40);for(let i=0;i<120*10;i++){a.step(DT,pilot(a,{vy:0,thr:.5}),()=>0);const k=pilot(b,{vy:0,thr:.5});k.yaw=1;k.roll=cl(k.roll+.5);b.step(DT,k,()=>0);}check(b.speed<a.speed-.5,'a slip costs speed');}
/* the ground */
{const p=mk(plain,1.5,0);p.onGround=true;let off=-1;for(let i=0;i<120*40;i++){p.step(DT,{pitch:0,roll:0,yaw:0,throttle:1},()=>0);if(off<0&&!p.onGround)off=Math.hypot(p.pos.x,p.pos.z);}
 check(off>40&&off<350&&p.pos.y>15&&!p.crashed,'flat out from a standstill it runs, lifts its tail and flies off ('+Math.round(off)+' m of run)');
 const q=mk(plain,1.5,0);q.onGround=true;for(let i=0;i<120*20;i++)q.step(DT,{pitch:0,roll:0,yaw:0,throttle:0},()=>0);check(q.onGround&&q.speed<.01&&Math.abs(q.pos.y-1.5)<.01,'engine off it sits where it is');
 const l=mk(plain,30,PL.model(plain).vs*1.3);let down=-1;for(let i=0;i<120*150&&!l.crashed;i++){const alt=l.pos.y-1.5,inp=pilot(l,{vy:alt>5?-2.5:-.6,thr:alt>5?.25:0});if(l.onGround){inp.pitch=.6;inp.throttle=0;if(down<0)down=Math.hypot(l.pos.x,l.pos.z);}l.step(DT,inp,()=>0);if(l.onGround&&l.speed<.01)break;}
 const run=Math.hypot(l.pos.x,l.pos.z)-down;check(!l.crashed&&l.onGround&&l.speed<.01&&run>30&&run<400,'a gentle landing rolls to a stop on the wheels and the skid ('+Math.round(run)+' m of run)');
 const d=mk(plain,30,50);d.quat.setFromAxisAngle(X,-.6);for(let i=0;i<120*5&&!d.crashed;i++)d.step(DT,{pitch:0,roll:0,yaw:0,throttle:1},()=>0);check(d.crashed,'diving into the ground is a crash');
 const w=mk(plain,12,30);w.quat.setFromAxisAngle(Z,.9);for(let i=0;i<120*20&&!w.crashed&&!w.onGround;i++)w.step(DT,pilot(w,{bank:.9,vy:-2,thr:.3}),()=>0);check(w.crashed,'so is touching down on a wingtip');
 const s=mk(plain,1.5,0);s.onGround=true;for(let i=0;i<120*4;i++)s.step(DT,{pitch:0,roll:0,yaw:1,throttle:.5},()=>0);check(heading(s)<-.2&&heading(s)>-1.5&&s.onGround,'on the ground the rudder steers');}
/* big steps are cut down, so a slow frame cannot blow the flight up */
{const p=mk(camel,1000,40);for(let i=0;i<300;i++)p.step(.1,pilot(p,{bank:1.2,pitch:1}),()=>0);check(isFinite(p.speed)&&p.speed>10&&p.speed<90&&isFinite(p.pos.y),'steps of a tenth of a second fly the same plane');}
/* the enemy's pilots: they fly, fight, keep off the ground and out of the stall */
{let seed=11;const R=Math.random;Math.random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 const hills=(x,z)=>120+90*Math.sin(x/700)*Math.cos(z/900);let crashed=0,stalled=0,runs=0,shots=0,hits=0;
 for(const [mine,foes] of [[camel,[spad7,se5a]],[se5a,[camel,dr1]],[plain,[plain,plain]]])for(const k of Object.keys(scripts)){const r=fight(mine,foes,scripts[k],150,k==='dive'?hills:null);crashed+=r.crashed;stalled+=r.stalled;shots+=r.shots;hits+=r.hits;runs++;
   if(r.crashed)console.log('      (an enemy crashed against a player flying the '+k+')');}
 /* three kinds of pilot */
 {const tally=sk=>{let h=0,c=0;seed=23;for(const k of ['weave','circle','dive']){const r=fight(camel,[spad7,se5a],scripts[k],150,null,sk);h+=r.hits;c+=r.crashed;}return {h,c};},nov=tally(.15),vet=tally(.5),ace=tally(.9);
  check(ace.h>vet.h&&vet.h>nov.h*1.2&&nov.h>0&&nov.c+vet.c+ace.c===0,'an ace hits more than a veteran, and a veteran more than a novice ('+ace.h+', '+vet.h+' and '+nov.h+' hits in the same fights), and none of them crashes');}
 Math.random=R;check(crashed===0,'in '+runs+' fights of two and a half minutes no enemy flies into the ground');
 check(stalled/runs<.06,'and they are stalled little of the time ('+(stalled/runs*100).toFixed(1)+'%)');
 check(shots>2000&&hits>200,'they get their guns on the player ('+shots+' rounds, '+hits+' hits)');
 /* with the player down, they fly on */
 const scene={add(){},remove(){}},F=Fi.create(THREE,scene,{heightAt:()=>0}),a=mk(plain,900),A=F.addPlane(a,{side:'a'});A.ownStep=true;A.dead=true;
 const e=mk(plain,400);F.addPlane(e,{side:'b',ai:true});for(let i=0;i<120*60;i++)F.step(DT,false,{pitch:0,roll:0,yaw:0,throttle:0});check(!e.crashed&&e.pos.y>400,'with nobody left to fight they climb away, not into the ground');}
/* the Rabblings sky's cumulus (flight/art.js): seeded, wrapping round the camera, fewer on Low, freed when done */
{const ART=require('../flight/art.js'),F=(sk,q,seed)=>ART.cumulusField(seed||'redbaron3d',sk,q||'high'),puffs=f=>f.reduce((n,c)=>n+c.puffs.length,0);
 const a=F('clear'),b=F('clear');check(JSON.stringify(a)===JSON.stringify(b)&&JSON.stringify(a)!==JSON.stringify(F('clear','high','acesovereurope')),'the same game and sky always give the same clouds, another game other ones');
 const cl=F('clear'),ov=F('overcast'),ev=F('evening'),mean=f=>f.reduce((n,c)=>n+c.w,0)/f.length;
 check(ov.length>cl.length&&cl.length>ev.length*2&&mean(ov)>mean(cl)*1.2&&ov.base<cl.base,'overcast has more, larger and lower clouds than clear, the evening few ('+ov.length+', '+cl.length+' and '+ev.length+')');
 check([cl,ov,ev].every(f=>f.every(c=>c.w>=300&&c.w<=1650&&c.h>=170&&c.h<=750&&c.puffs.every(p=>p.y>0&&p.y<=c.h&&p.r>10))),'each cloud is 300 to 1650 m across and up to a few hundred metres tall, its puffs above its flat base');
 const lo=F('clear','low');check(puffs(lo)<puffs(cl)*.45&&lo.reach<cl.reach&&puffs(cl)<=2400&&puffs(F('overcast'))<=2400,'Low has fewer puffs and a shorter reach ('+puffs(lo)+' against '+puffs(cl)+', '+lo.reach/1000+' against '+cl.reach/1000+' km)');
 const top=new THREE.Group();top.position.set(5000,0,-3000);const par=new THREE.Group();top.add(par);
 const m=ART.cumulus(THREE,{seed:'redbaron3d'}),cam=new THREE.PerspectiveCamera(60,1.6,1,1e5);par.add(m);
 const look={sky:'clear',k:ART.SKIES.clear,sun:[.4,.7,.3]},at=(x,y,z)=>{cam.position.set(x,y,z);cam.updateMatrixWorld();top.updateMatrixWorld(true);m.userData.update(cam,0,look);
   const g=m.geometry,P=g.attributes.iPos.array,out=[];for(let i=0;i<g.instanceCount;i++){const w=new THREE.Vector3(P[i*3],P[i*3+1],P[i*3+2]);par.localToWorld(w);out.push([w.x-x,w.y,w.z-z]);}return out.sort((a,b)=>a[0]-b[0]||a[2]-b[2]);};
 const T=m.userData.field('clear').tile,here=at(1000,900,2000),there=at(1000+T,900,2000-3*T);
 const same=(A,B)=>A.length===B.length&&A.every((p,i)=>Math.abs(p[0]-B[i][0])+Math.abs(p[1]-B[i][1])+Math.abs(p[2]-B[i][2])<.05);
 check(here.length>200&&same(here,there),'the clouds wrap: a whole field\'s width away the same clouds stand about the camera ('+here.length+' puffs, field '+T/1000+' km)');
 check(here.every(([x,,z])=>Math.hypot(x,z)<=cl.reach+1700),'and none is drawn beyond the reach');
 const moved=at(1000+T*.3,900,2000);check(!same(moved,here)&&m.userData.count===m.geometry.instanceCount,'flying on, other clouds come round');
 {const f=m.userData.field('clear');let c=null;for(const q of f)if(q.ox!==undefined&&(!c||q.puffs.length>c.puffs.length))c=q;const p=c.puffs.reduce((a,b)=>b.r>a.r?b:a),w=new THREE.Vector3(c.ox+p.x,f.base+p.y,c.oz+p.z);par.localToWorld(w);
  cam.position.copy(w);cam.updateMatrixWorld();for(let i=0;i<20;i++)m.userData.update(cam,.1,look);const inn=m.userData.inside;cam.position.y+=3000;cam.updateMatrixWorld();for(let i=0;i<20;i++)m.userData.update(cam,.1,look);
  check(inn>.5&&m.userData.inside<.05,'inside a cloud the view goes white-grey, out of it clear again ('+inn.toFixed(2)+')');}
 const low=ART.cumulus(THREE,{seed:'redbaron3d',quality:'low'});par.add(low);cam.position.set(1000,900,2000);cam.updateMatrixWorld();low.userData.update(cam,0,look);check(low.userData.count<m.userData.count*.5,'on Low fewer are drawn ('+low.userData.count+' against '+m.userData.count+')');
 let freed=0;m.geometry.addEventListener('dispose',()=>freed++);m.material.addEventListener('dispose',()=>freed++);m.userData.dispose();low.userData.dispose();
 check(freed===2&&!par.children.length,'and freed, they leave the scene and their geometry and material go');}
/* realism set mid-flight (the Rabblings menu's Realism tab, Apply): each setting put into effect alone, at once, and nothing else with it */
{const RL=require('../flight/realism.js'),scene={add(){},remove(){}},base=RL.normal(RL.PLACES[3]);
 const flyWith=(S,secs,hands)=>{const F=Fi.create(THREE,scene,{heightAt:()=>-1e4,realism:base});const a=mk(camel,1500,PL.model(camel).vc);a.quat.setFromAxisAngle(Y,0);const A=F.addPlane(a,{side:'a',name:'me'});A.ownStep=true;
   F.step(DT,false,{pitch:0,roll:0,yaw:0,throttle:1});F.realism=S;const h0=heading(a),b0=bank(a);for(let i=0;i<120*secs;i++){a.step(DT,{pitch:0,roll:0,yaw:0,throttle:1},()=>-1e4);F.step(DT,false,{pitch:0,roll:0,yaw:0,throttle:1});}return {F,A,a,turn:heading(a)-h0,roll:bank(a)-b0};};
 for(const X of RL.SETTINGS){const alt=X.range?(base.skill>.5?0:1):X.values.map(v=>v[0]).find(v=>v!==base[X.id]),S=Object.assign({},base,{[X.id]:alt}),r=flyWith(S,.05);
   const got=r.F.realism,diff=Object.keys(got).filter(k=>got[k]!==base[k]);check(diff.length===1&&diff[0]===X.id,'mid-flight, '+X.name+' alone is put into effect, nothing else ('+diff+')');}
 /* what the player feels: torque on, hands off at full power, the Camel's engine twists her left; Torque off on Apply, and she flies straight */
 const on=flyWith(base,6),off=flyWith(Object.assign({},base,{torque:'off'}),6);
 check(on.a.torque===1&&off.a.torque===0,'Torque applied mid-flight reaches the plane at once (on '+on.a.torque+', off '+off.a.torque+')');
 check(Math.abs(off.turn)+Math.abs(off.roll)<Math.abs(on.turn)+Math.abs(on.roll),'with Torque off she holds her line better than with it on (turn '+(on.turn*57.3).toFixed(1)+' to '+(off.turn*57.3).toFixed(1)+' degrees, roll '+(on.roll*57.3).toFixed(1)+' to '+(off.roll*57.3).toFixed(1)+')');
 const ez=flyWith(Object.assign({},base,{model:'easy'}),.05);check(ez.a.assist===true&&on.a.assist===false,'the Easy flight model applied mid-flight keeps the pilot\'s hand off the stall at once');}
console.log(bad?'flight: '+bad+' of '+n+' FAILED':'flight: all '+n+' checks passed');process.exit(bad?1:0);
