/* MechWarrior 2 module tests: node tests/mw2.js
   Uses only hand-made data (tests/mw2_fixture.js) and the rulesets in this repository, never game files. */
'use strict';
const fs=require('fs'),path=require('path'),root=path.join(__dirname,'..'),X=require('./mw2_fixture.js'),{P}=X;
const Y=require('../mod/yaml.js'),M=require('../mw2/mw2.js'),W=require('../mw2/mwworld.js'),G=require('../mw2/mwground.js'),O=require('../mw2/mwobj.js'),S=require('../mw2/mwsim.js'),A=require('../mw2/mwsound.js');
let n=0,bad=0;const ok=(c,m)=>{n++;if(!c){bad++;console.log('FAIL: '+m);}};
const yaml=f=>Y.parse(fs.readFileSync(path.join(root,'rulesets/mechwarrior2',f+'.yaml'),'utf8'));

/* ---------- the rulesets are whole ---------- */
const files={weapons:yaml('weapons'),rules:yaml('rules'),missions:yaml('missions'),behaviour:yaml('behaviour')},R={...files.rules,weapons:files.weapons.weapons,behaviour:files.behaviour};
for(const [f,d] of Object.entries(files))ok(d.format==='rabblings-ruleset'&&d.game==='mechwarrior2'&&d.version>=1,f+'.yaml says what it is');
ok(R.weapons.length>=30&&new Set(R.weapons.map(w=>w.id)).size===R.weapons.length,'every weapon has its own id');
ok(R.weapons.every(w=>[w.speed,w.damage,w.heat,w.range,w.recycle,w.life].every(v=>typeof v==='number'&&v>=0)),'every weapon has its numbers');
ok(files.missions.missions.length===54&&files.missions.missions.every(m=>files.missions.lists.some(l=>l.id===m.list)),'54 missions, each in a list');
for(const k of ['move','heat','weapons_rules','damage','objectives','pilots','sounds'])ok(R[k]&&typeof R[k]==='object','rules.yaml has '+k);

/* ---------- a made-up mission ---------- */
const T=R.weapons.find(w=>w.name==='MLASER').type;
const LEG=6,BODY=2;
function game(o){o=o||{};const chassis=P.file(P.obj(1,2),P.obj(2,3,{parent:1,pos:[0,0,0]}),P.part(1,BODY),P.part(2,7),P.gun(1,4),P.eye(1),P.turner(1),...(o.fixed?[]:[P.legs('TINYWALK')]));
  const bwd={TINY:chassis,HOME1:P.file(P.nav([0,0,0],'Home')),FOE1:P.file(P.nav([0,0,o.far||9000],'',{heading:180})),
    GOAL1:P.file(P.nav([30000,0,0],'Goal')),SHED1:P.file(P.obj(10,4,{pos:[6000,0,6000],draw:o.draw||0,kind:7}),P.obj(11,5,{pos:[6000,0,6000],kind:7}),P.gt([10,11],50,o.mask==null?2:o.mask,'Shed')),
    USER:P.file(P.mech(0,'Me')),THEM:P.file(P.mech(1,'Foe'))};
  for(const [k,v] of Object.entries(o.files||{}))bwd[k]=v;
  bwd.TESTMIS=P.file(P.planet(o.air),P.star([0,1]),P.form(),...['HOME1','FOE1','GOAL1','SHED1'].map(P.incl),...(o.land||[]),P.incl('USER'),...(o.alone?[]:[P.incl('THEM')]),
    P.orders(0,o.time==null?600:o.time,o.mine||[{kind:0x10,target:'HOME1',must:true},{kind:2,target:'THEM',must:true,needs:[['C',0,0]],text:'Destroy the foe'}]),P.orders(1,-1,o.theirs||[{kind:0x10,target:'FOE1'}]));
  const poly={A:X.box(-1,0,-1,1,2,1),BODY:X.box(-150,300,-150,150,700,150),LEGS:X.box(-120,0,-120,120,300,120),SHED:X.box(-500,0,-500,500,600,500),RUIN:X.box(-500,0,-500,500,80,500),HALL:X.box(-4000,0,-4000,4000,3000,4000,0,[0,2,5]),FLOOR:X.quad(-9000,-9000,9000,9000,0),ROOF:X.quad(-9000,-9000,9000,9000,2000),...o.poly};
  const prj=M.readPrj(X.prj({POLY:poly,MEK:{TINYMEK:X.mek({weapons:[[T,4],[T,5]],...o.mek})},BWD:bwd,ANIM:{WALK:X.w(8).b}})),log=[];
  /* the pretend chassis is found by name */
  const world=W.load(prj,'TESTMIS');for(const m of world.mechs){m.chassis=prj.find('BWD','TINY').id;}
  const sim=S.create(prj,world,{rules:R,seed:3,level:o.level,warm:true,tell:(k,e)=>log.push([k,e]),...o.sim});sim.log=log;return {prj,world,sim,log};}
const run=(s,sec)=>{for(let i=0;i<sec*10&&!s.over;i++)s.tick(100);};

{const {world,sim}=game();ok(world.mechs.length===2&&sim.units.length===2&&!world.missing.length,'the mission comes together: '+world.missing.join());
 ok(sim.player&&sim.player.mine&&sim.units[1].side===1,'the first mech is the player, the other an enemy');
 ok(Math.hypot(sim.player.x,sim.player.z)<1&&Math.abs(sim.units[1].z-9000)<1,'each star starts at its own drop site');
 sim.units[1].z=sim.units[1].z+30000;run(sim,20);ok(!sim.over,'standing still wins nothing');
 ok(sim.units[1].aimAt===-1||!sim.log.some(l=>l[0]==='fire'),'an enemy with no order to fight leaves you alone');
 sim.die(sim.units[1],sim.player);run(sim,3);ok(sim.over&&sim.over.how==='won','destroying what the order names wins');}
{const {sim}=game({theirs:[{kind:0x10,target:'FOE1'},{kind:0x10000,star:1,needs:[['C',0,1]]}]});run(sim,5);ok(!sim.over,'another star\'s win does not end the player\'s mission');}
{const {sim}=game({theirs:[{kind:0x10,target:'FOE1'},{kind:2,target:'USER',needs:[['C',0,1]]}]});run(sim,25);ok(sim.log.some(l=>l[0]==='fire'&&l[1].unit===sim.units[1]),'an enemy ordered to attack does');}
{const {sim}=game({time:4});run(sim,8);ok(sim.over&&sim.over.how==='late','the time limit ends it');}
{const {sim}=game();sim.die(sim.player,null);run(sim,3);ok(sim.over&&sim.over.how==='lost','losing your mech loses the mission');}
/* what the letters in an order's needs mean */
{const mine=[{kind:0x10,target:'HOME1'},{kind:2,target:'THEM',time:2},{kind:0x200,time:1,must:true,needs:[['F',1,0]]},{kind:0x200,time:1,needs:[['S',1,0]]},{kind:0x200,time:1,needs:[['C',1,0]]}];
 const {sim}=game({mine});run(sim,8);const l=sim.orders.mine.list.map(e=>e.state),D=sim.orders.states;ok(l[1]===D.FAILED&&l[2]===D.DONE&&l[3]===D.WAIT&&l[4]===D.DONE,'F waits for a failure, S for a success, C for either: '+l.join());}
{const mine=[{kind:0x10,target:'HOME1'},{kind:0x100,target:'GOAL1',must:true}];const {sim}=game({mine});sim.player.heading=90;sim.player.goal=1;run(sim,60);ok(sim.over&&sim.over.how==='won','walking to a place reaches it');}
/* buildings */
{const mine=[{kind:0x10,target:'HOME1'},{kind:2,target:'SHED1',must:true}];for(const draw of [0,0xb0]){const {sim,world}=game({mine,draw});ok(!W.hidden(world.targets[0].nodes[0]),'a building drawn with mode '+draw+' is there');
  const p=sim.player,e=sim.eye(p),t=sim.spot(0);p.heading=Math.atan2(t[0]-e[0],t[2]-e[2])*180/Math.PI;p.tilt=p.tiltGoal=Math.atan2(t[1]-e[1],Math.hypot(t[0]-e[0],t[2]-e[2]))*90/Math.PI;
  for(let i=0;i<400&&!sim.over;i++){p.heat=0;for(const w of p.weapons)sim.shoot(p,w);sim.tick(100);}ok(sim.things[0].dead&&sim.over&&sim.over.how==='won','shots along the sight bring it down (mode '+draw+')');}}
{const mine=[{kind:0x10,target:'HOME1'},{kind:8,target:'SHED1',must:true}];let {sim}=game({mine,mask:8});sim.breakThing(0,1e9,sim.units[1]);ok(sim.things[0].dead,'a stray enemy shot can destroy what must be inspected');
 sim.breakThing(0,1e9,sim.player);run(sim,3);ok(!sim.over&&sim.things[0].dead,'once it is gone the order can no longer be met, but nothing ends');
 ({sim}=game({mine,mask:8}));sim.player.target=10000;ok(sim.inspect()==='crates','inspecting tells what is inside');run(sim,3);ok(sim.over&&sim.over.how==='won','and settles the order');}
{const {sim}=game({theirs:[{kind:0x10,target:'FOE1'},{kind:0x1000,target:'THEM',needs:[['C',0,1]]}]});run(sim,40);ok(sim.units[1].dead&&sim.over&&sim.over.how==='won','a mech ordered to blow itself up does');}
/* the ground */
{const {sim}=game({alone:true,mine:[{kind:0x10,target:'HOME1'}],land:[P.obj(20,7,{kind:5}),P.obj(21,8,{kind:5})]}),g=sim.ground;
 ok(g.height(0,0,600)===0&&g.height(0,0,null)===2000,'under a roof the floor is found, not the roof');
 ok(!g.ray([0,500,0],[5000,500,0])&&g.ray([0,3000,0],[0,500,0])&&!g.ray([0,500,0],[0,3000,0]),'a shot flies free under a roof and stops at the front of it, never at its back (game)');sim.player.goal=1;run(sim,5);ok(sim.player.z>3000&&sim.player.y===0,'and a mech walks under it');}
{const {sim}=game({alone:true,mine:[{kind:0x10,target:'HOME1'}],land:[P.obj(20,6,{kind:7})]});sim.player.goal=1;run(sim,12);ok(sim.player.z>5000,'a hall open at both ends can be walked through: '+Math.round(sim.player.z));
 const b=game({alone:true,mine:[{kind:0x10,target:'HOME1'}],land:[P.obj(20,6,{kind:7})]}).sim;b.player.x=12000;b.player.heading=270;b.player.goal=1;run(b,20);ok(b.player.x>2000,'but its wall stops him from outside: '+Math.round(b.player.x));}
/* how a mech moves (game) */
{const hall=(kind,o)=>P.obj(20,6,{kind,pos:[0,0,9000],...o});for(const [kind,stops,what] of [[7,true,'faces'],[0,true,'a box'],[1,true,'a box without a floor'],[-1,false,'nothing at all'],[4,false,'nothing at all']]){const {sim}=game({alone:true,mine:[{kind:0x10,target:'HOME1'}],poly:{WALL:X.box(-3000,0,-300,3000,3000,300)},land:[P.obj(20,9,{kind,pos:[0,0,6000]})]});sim.player.goal=1;run(sim,15);const h=!!sim.ground.ray([0,500,0],[0,500,9000]);
  ok(stops===(sim.player.z<6000)&&h===stops,'object kind '+kind+' is '+what+' to a mech and to a shot: '+Math.round(sim.player.z));}}
{const {sim}=game({alone:true,mine:[{kind:0x10,target:'HOME1'}],poly:{BLOCK:X.box(-3000,0,-3000,3000,3000,3000)},land:[P.obj(20,9,{kind:0})]}),g=sim.ground;ok(g.under(0,0,3500).h===3000&&g.under(0,0,2100).h===3000&&g.under(0,0,1900).h===0,'floors count within ten metres of a mech\'s middle, and below it');}
{const go=(slope,o)=>{const W2=8000,poly={HILL:X.model([[-W2,0,0],[W2,0,0],[W2,slope*W2,W2],[-W2,slope*W2,W2]],[[0,1,2,3]],0x4ef0)},{sim}=game({alone:true,mine:[{kind:0x10,target:'HOME1'}],poly,land:[P.obj(20,9,{kind:5,pos:[0,0,1000]})]});if(o)o(sim);return sim;};
 const flat=go(0),hill=go(.4),cliff=go(2);for(const s of [flat,hill,cliff]){s.player.goal=1;run(s,9);}ok(hill.player.y>1000&&hill.player.z<flat.player.z-300,'a hill is climbed, but slower: '+Math.round(flat.player.z)+', '+Math.round(hill.player.z));ok(cliff.player.y<700,'a cliff is not: '+Math.round(cliff.player.y));
 const down=go(.4,s=>{s.player.z=7000;s.player.y=2400;s.player.heading=180;});run(down,6);ok(down.player.z<6900,'standing on a steep hill he slides: '+Math.round(down.player.z));}
{const {sim}=game({alone:true,mine:[{kind:0x10,target:'HOME1'}]}),p=sim.player;p.goal=1;run(sim,6);const v=p.vz;p.goal=0;run(sim,.3);ok(v>5&&p.vz>v*.4&&p.vz<v,'he does not stop at once');run(sim,5);ok(Math.abs(p.vz)<.1,'but he does stop');
 if(p.mek.jump){const y=p.y;p.input.jump='up';run(sim,2);ok(p.y>y+300,'jets lift him: '+Math.round(p.y));const at=p.y,z=p.z;p.input.jump='forward';run(sim,2);ok(p.z>z+500&&p.y<=at+600,'sideways jets push but do not lift');p.input.jump=null;run(sim,12);ok(p.grounded&&p.y===0,'and he comes down');}}
{const {sim}=game({alone:true,mine:[{kind:0x10,target:'HOME1'}],poly:{PIT:X.quad(-3000,-3000,3000,3000,-1500)},land:[P.obj(20,9,{kind:5,pos:[20000,0,0]})]}),g=sim.ground;
 ok(g.height(20000,0)===-1500&&g.height(0,0)===0&&g.height(30000,0)===0,'the plain lies at 0, but a hollow in the land goes below it');
 const h=g.ray([20000,1000,-1000],[20000,-3000,-1000]);ok(h&&Math.abs(h.t-.625)<.01,'a shot into the hollow lands on its floor')}
{const land=[P.obj(20,4,{pos:[0,0,-20000],kind:0}),P.obj(21,5,{pos:[0,0,-20000],kind:7}),P.obj(22,9,{parent:20,pos:[0,0,29000],kind:6}),P.obj(23,4,{parent:20,pos:[3000,0,0],kind:0}),P.obj(24,5,{pos:[3000,0,-20000],kind:7}),P.gt([20,21],50,2,'Shield'),P.gt([23,24],50,2,'Part')],
  {sim}=game({alone:true,mine:[{kind:0x10,target:'HOME1'}],poly:{DOME:X.box(-3000,0,-3000,3000,3000,3000)},land}),i=sim.things.length-2,dome=sim.ground.boxes.find(b=>b.ball);
 ok(dome&&Math.abs(dome.ball.r-4500)<1,'an energy dome keeps a mech off as a ball round the middle of its box');sim.player.goal=1;run(sim,12);const z=sim.player.z;ok(z>2000&&z<5000,'so he stops outside its corners: '+Math.round(z));
 sim.breakThing(i,1e9,null);ok(!dome.on&&sim.things[i+1].dead,'the dome falls with its generator, and so do the parts standing on it');run(sim,12);ok(sim.player.z>z+3000,'and the way is free')}
/* a mech dies (game) */
{const {sim}=game(),e=sim.units[1],p=sim.player;e.z+=30000;const T=()=>sim.torn(e).size;ok(T()===0,'a whole mech has all its joints');sim.hurt(e,0,1e6,p);ok(e.dead&&e.sections[0].lost&&!e.sections[2].lost,'without its head a mech is dead');
 for(let i=0;i<20&&!e.sections[1].lost;i++)sim.hurt(e,1,1e6,p);ok(e.sections[1].lost&&e.sections[4].lost,'a side torso takes its arm along, even off a wreck');for(let i=0;i<20;i++)sim.hurt(e,2,1e6,p);ok(e.sections.slice(0,6).every(q=>q.lost)&&!e.gone,'and the middle takes everything');
 const all=e.B.fine.filter(n=>e.B.part.get(n.id)===2);ok(all.every(n=>sim.torn(e).has(n)),'with all that hangs on it');}
{const {sim}=game(),e=sim.units[1];e.z+=30000;sim.hurt(e,6,1e6,null);ok(!e.dead&&e.mobility===0,'one leg gone: it only turns');sim.hurt(e,7,1e6,null);ok(e.dead&&e.sections[2].lost,'both gone: it goes to pieces');}
/* places to go to (game) */
{const {sim,world}=game({alone:true,mine:[{kind:0x10,target:'HOME1'}]}),n=world.navs,all=n.length,one=n[0];for(const x of n){x.star=0;x.active=1;x.flags=0;x.been=false;}ok(sim.navs().length===all,'every live place of the player\'s star is shown');
 one.star=1;const a=sim.navs().length;one.star=0;one.active=0;const b=sim.navs().length;one.active=1;one.flags=1;const c=sim.navs().length;one.flags=0;ok(a===all-1&&b===all-1&&c===all-1,'another star\'s, a sleeping and a hidden one are not');
 one.radius=500;const p=sim.player;p.x=one.pos[0];p.z=one.pos[2];p.target=-1;p.nav=-1;sim.tick(20);ok(!one.been,'passing a place that is not chosen does not count');p.nav=0;sim.tick(20);ok(one.been&&sim.log.some(l=>l[0]==='nav'),'reaching the chosen one does');
 const d=JSON.parse(JSON.stringify(sim.save()));one.been=false;sim.load(d);ok(one.been,'and a save remembers it');}
/* moving, heat, saving */
{const {sim}=game();const p=sim.player;p.tiltGoal=-99;p.twistGoal=400;run(sim,3);ok(Math.abs(p.tilt+30)<.5&&p.twist<=90.01,'tilt and twist stop at their limits');
 p.twistGoal=0;p.tiltGoal=0;p.goal=1;run(sim,4);ok(p.speed>0&&p.z>500,'full throttle walks');const heat=p.heat;for(const w of p.weapons)sim.shoot(p,w);sim.tick(20);ok(p.heat<=heat,'a shot leaves a moment after the trigger');run(sim,.6);ok(p.heat>heat,'firing makes heat');
 const d=JSON.parse(JSON.stringify(sim.save())),b=game().sim;b.load(d);ok(JSON.stringify(b.save())===JSON.stringify(d),'saving a loaded battle gives the same save');ok(Math.abs(b.player.z-p.z)<1e-6&&b.time===sim.time,'a save comes back the same');
 for(let i=0;i<100;i++){sim.tick(50);b.tick(50);}ok(JSON.stringify(sim.save())===JSON.stringify(b.save()),'joints, shots, pilots and dice all go on alike after a load');if(process.env.V)console.log(sim.save().units.map((u,i)=>[u.x,u.z,b.save().units[i].x,b.save().units[i].z,u.speed]),sim.shots.length,b.shots.length);ok(JSON.stringify(sim.save().units.map(u=>[u.x,u.z]))===JSON.stringify(b.save().units.map(u=>[u.x,u.z])),'and plays on the same');
 let e='';try{b.load({units:[]});}catch(x){e=x.message;}ok(/does not fit/.test(e),'a save for another mission is refused in words');}
{const a=l=>game({level:l}).sim.units[0].sections[2].armour;ok(a(0)>0,'easy starts');const e=l=>game({level:l}).sim.units[1].sections[2].armour;ok(e(2)>e(0)&&e(0)===20*R.damage.armour_enemy[0],'difficulty 0 is easy, not the default');}
{const u=game({}).sim.units,own=q=>q.map(x=>[x.internal,x.internalMax]).join(),one=x=>x.mek.sections[2].internal;ok(u.every(x=>x.sections[2].internal===one(x)&&x.sections[2].internalMax===one(x)),'the structure behind the armour is not multiplied, only the armour is: '+own(u[1].sections));}
/* a walk cycle: changing gait again and again must not lift the body off its legs */
{const K=[[1,[0,-1,-1,-1],0],[2,[-1,-1,-1,-1],30],[0x240,[-1,1,-1,1],-30],[4,[0,1,-1,-1],0],[0x400,[-1,-1,-1,-1],0],[1,[1,-1,-1,-1],-7],[0x382,[-1,0,0,0],-30],[0,[-1,-1,-1,-1],50],[8,[-1,-1,-1,-1],-20]];
 const node={rep:-1,id:1},g=S.Gait({channels:[{no:1,axis:1,add:K.map(k=>k[2])}],keys:K.map(k=>({flags:k[0],gait:k[1]}))},[{type:3,node,args:['70','129','0']}]),off=new Map();let most=0;
 for(let i=0;i<4000;i++){g.want=i%97<50?0:1;g.pace=2;g.tick(10,off);most=Math.max(most,Math.abs((off.get(node)||{p:[0,0,0]}).p[1]));}ok(most<120,'the body stays on its legs through 80 changes of gait: '+Math.round(most));}

/* ---------- pictures and sounds ---------- */
{const c=M.readCel(new Uint8Array([2,0,1,0,7,255]));ok(c.w===2&&c.h===1&&c.px[1]===255,'a texture reads');
 const s=X.w(16+24+6);s.s(0,'1.10');s.i32(4,1);s.i32(8,16);s.i32(16+8,0);s.i32(16+12,0);s.i32(16+16,3);s.i32(16+20,0);s.b.set([1,1,4,9,3,5,0].slice(0,6),40);let r=null;try{r=M.readShapes(X.cat(s.b,new Uint8Array(4)));}catch(e){r=e.message;}ok(r[0]&&r[0].w===4&&r[0].on[0]===0&&r[0].px[1]===9&&r[0].px[2]===9&&r[0].px[3]===5,'a shape skips, repeats and copies');
 const f=X.w(14+3+4);f.s(0,'SFLX');f.i32(4,7);f.i32(8,3);f.u16(12,4);f.b.set([5,128,255,0,128,1,0],14);const a=A.read(f.b);ok(a.samples.length===12&&a.samples[1]>.9&&a.samples[5]>.9&&a.samples[9]===0,'a sound: plain bytes, the block again, silence');}

/* ---------- damaged files end in words, never a hang ---------- */
{const full=X.prj({POLY:{A:X.box(0,0,0,1,1,1)},MEK:{M:X.mek()},BWD:{HOME1:P.file(P.nav([0,0,0],'Home')),MIS:P.file(P.star([0,1]),P.incl('HOME1'),P.obj(1,1),P.obj(2,1,{parent:1}),P.gt([1,2],5,2,'x'),P.mech(0,'Me'),P.orders(0,60,[{kind:0x10,target:'HOME1'}]))}});
 const two=n=>{const b=new Uint8Array(n);return b;},font=X.w(16+4+4+4);font.s(0,'1.');font.i32(4,1);font.i32(8,2);font.i32(16,20);font.i32(20,2);const shape=X.w(48);shape.s(0,'1.10');shape.i32(4,1);shape.i32(8,16);shape.i32(32,3);
 const anim=X.w(8+8+8+16);anim.i32(0,1);anim.i32(4,2);const snd=X.w(40);snd.s(0,'SFLX');snd.i32(8,4);snd.u16(12,8);const wav=X.w(60);wav.s(0,'RIFF');wav.s(12,'data');wav.i32(16,40);
 const kinds={archive:[full,b=>{const p=M.readPrj(b);if(p.get('BWD','MIS'))W.load(p,'MIS');for(const e of p.list('POLY'))M.readModel(p.get('POLY',e.id));}],model:[X.box(0,0,0,1,1,1),M.readModel],design:[X.mek(),M.readMek],world:[P.file(P.star([0,1]),P.obj(1,1),P.nav([0,0,0],'a'),P.orders(0,5,[{kind:2}])),b=>M.parse(b)],
   font:[font.b,M.readFont],shape:[shape.b,M.readShapes],walk:[anim.b,M.readAnim],texture:[new Uint8Array([2,0,2,0,1,2,3,4]),M.readCel],palette:[two(768),M.readPalette],shades:[two(4096),M.readLuma],sound:[snd.b,A.read],wave:[wav.b,A.read]};
 let seed=7;const rnd=k=>(seed=seed*1103515245+12345&0x7fffffff)%k;
 for(const [name,[good,read]] of Object.entries(kinds)){let err='',slow=0,mute='';const go=b=>{const t=Date.now();try{read(b);}catch(e){if(!(e instanceof Error)||!/[a-z]{3,} [a-z]/i.test(e.message)||/undefined|not a function|Cannot|Invalid|out of bounds|Out of|call stack/i.test(e.message))mute=mute||String(e.message);}slow=Math.max(slow,Date.now()-t);};
  try{read(good);}catch(e){err=e.message;}ok(!err,name+' reads when whole: '+err);
  let empty=false;try{read(new Uint8Array(0));}catch(e){empty=/ /.test(e.message);}ok(empty,name+': an empty file is refused in words');
  for(let i=1;i<Math.min(good.length,260);i++)go(good.subarray(0,i));
  for(let i=0;i+4<=Math.min(good.length,200);i+=2){for(const v of [[255,255],[255,255,255,255],[255,255,255,127]]){const b=good.slice();b.set(v,i);go(b);}}
  for(let i=0;i<300;i++){const b=good.slice();for(let k=0;k<1+rnd(8);k++)b[rnd(b.length)]=rnd(256);go(b);}
  ok(!mute,name+': every failure is a sentence, not a crash: '+mute);ok(slow<1500,name+': nothing hangs ('+slow+' ms at worst)');}
 /* files that name each other */
 const loop=M.readPrj(X.prj({BWD:{AA:P.file(P.incl('BB')),BB:P.file(P.incl('AA'))}}));let e='';try{W.load(loop,'AA');}catch(x){e=x.message;}ok(/circle/.test(e),'world files that name each other are refused: '+e);
 const many={};for(let i=0;i<20;i++)many['F'+i]=P.file(...Array(8).fill(P.incl('F'+(i+1))));many.F20=P.file();const t=Date.now();e='';try{W.load(M.readPrj(X.prj({BWD:many})),'F0');}catch(x){e=x.message;}ok(/too many/.test(e)&&Date.now()-t<3000,'and so is a flood of them: '+e);}
/* ---------- moving parts of a world ---------- */
{const V=require('../mw2/mwmove.js'),part=(type,args,o)=>{const n={id:1,rep:-1,parent:null,pos:[0,0,0],rot:[0,0,0],scale:[1,1,1],...o};n.local=W.local(n);const task={type,node:n,args};n.tasks=[task];return {world:{tasks:[task],paths:new Map([['way',{keys:[{pos:[0,0,0],rot:[0,0,0],ticks:100},{pos:[1000,0,0],rot:[0,0,0],ticks:100},{pos:[1000,0,1000],rot:[0,0,0],ticks:200}]}]])},n};},
  at=(type,args,t,o)=>{const {world,n}=part(type,args,o),v=V.create(world);v.step(t);return n.local;},near=(a,b)=>Math.abs(a-b)<1;
 /* it runs after a point that moves evenly, and lacks a little (game) */const SO=.27*182,run1=t=>10*(t-SO+SO*Math.exp(-t/SO)),end=run1(100);
 let m=at(5,['oneshot','norotate','way'],50);ok(near(m[3],run1(50))&&near(m[11],0),'a path is followed a little behind: '+m[3]);m=at(5,['oneshot','norotate','WAY'],5000);ok(near(m[3],1000+(end-1000)*Math.exp(-100/SO))&&near(m[11],end),'a one time path stops where it is when its time is up');
 m=at(5,['loop','norotate','way'],300);ok(m[3]>500&&m[3]<950&&m[11]>500&&m[11]<950,'a loop goes back from the last place to the first');m=at(5,['repeat','norotate','way'],250);ok(near(m[3],run1(50))&&near(m[11],0),'a repeated path starts over');
 m=at(5,['oneshot','rotate','way'],90);ok(near(m[2]*100,100*Math.sin(Math.PI/2*(1-Math.exp(-90/SO)))),'with "rotate" a thing turns to the way it goes');ok(near(at(5,['oneshot','norotate','way'],90)[10]*100,100),'without it, it does not');
 m=at(0,['0','90','0','2'],182);ok(near(m[2]*1000,707),'a steady turn: 90 degrees in 2 seconds is 45 after one');m=at(2,['1000','4','1'],182);ok(near(m[3],1000)&&near(m[11],-1000),'a circle: a quarter of the way round');
 ok(V.create(part(5,['loop','rotate','nowhere']).world).nodes.length===0&&V.create(part(1,['12','300']).world).lights[0].list.join()==='12,44','a path that is missing moves nothing; a light has its colours');
 const land=[P.obj(20,4,{pos:[0,0,20000],kind:7}),P.obj(21,5,{pos:[0,0,20000],kind:7}),P.path('tram',[[[0,0,20000],[0,0,0],182],[[9000,0,20000],[0,0,0],182]]),P.task(5,20,'oneshot,norotate,tram'),P.gt([20,21],50,2,'Tram')],{sim}=game({land}),i=sim.things.length-1,x=()=>sim.spot(i)[0];
 ok(near(x(),0),'the tram waits at its first place');sim.tick(100);run(sim,.4);const was=x();ok(was>2000&&was<6000,'and carries its walls along: '+Math.round(was));ok(sim.ground.ray([was,300,10000],[was,300,30000])&&!sim.ground.ray([-3000,300,10000],[-3000,300,30000]),'shots meet it where it is');
 sim.breakThing(i,1e9,sim.player);const stop=x();run(sim,1);ok(near(x(),stop)&&Math.abs(stop-was)<200,'destroyed, its ruin lies where it was hit');
 const b=game({land}).sim;b.load(JSON.parse(JSON.stringify(sim.save())));ok(near(b.spot(i)[0],stop),'and still does after a load');}

/* ---------- more rules of moving things ---------- */
{const V=require('../mw2/mwmove.js'),n={id:1,rep:-1,parent:null,pos:[0,0,0],rot:[0,0,0],scale:[1,1,1],kids:[]};n.local=W.local(n);n.tasks=[{type:2,node:n,args:['1000','4','1']},{type:2,node:n,args:['500','4','1']}];const v=V.create({tasks:n.tasks,paths:new Map()});v.step(182);
 ok(v.nodes.length===1&&Math.abs(n.local[3]-1500)<1&&Math.abs(n.local[11]+1500)<1,'a thing with two circles flies both at once');}
/* ---------- backwards ---------- */
{const {sim:q}=game({alone:true,mine:[{kind:0x10,target:'HOME1'}]});const p=q.player;p.goal=-.5;const z=p.z;run(q,8);ok(p.z<z-300,'he walks backwards: '+Math.round(p.z-z));const back=p.speed;p.goal=0;run(q,6);const at=p.z;run(q,2);ok(back<0&&Math.abs(p.z-at)<1,'and stands still again');}
/* ---------- aircraft ---------- */
{const {sim:q}=game({alone:true,mine:[{kind:0x10,target:'HOME1'}],land:[P.obj(20,7,{kind:5,pos:[0,0,0]})]}),p=q.player;const lift=k=>{p.B.u={...p.B.u,group:{...(p.B.u.group||{}),kind:k}};p.y=0;p.x=p.z=0;run(q,1);return p.y;};
 ok(lift(2)===0,'what flies keeps its height, whatever lies below it');}
/* ---------- weapons in their two columns, throwing ammunition away, leaving the mech ---------- */
{const id=n=>R.weapons.find(w=>w.name===n).type,{sim}=game({air:true,mek:{weapons:[[id('SRM6'),4],[id('MLASER'),5],[id('SLASER'),0],[id('LRM20'),1]]}}),p=sim.player;
 ok(p.weapons.map(w=>w.rule.name+w.column).join()==='MLASER0,SRM61,LRM201,SLASER1','left arm first, then the right, the head last: '+p.weapons.map(w=>w.rule.name+w.column).join());
 const srm=p.weapons.findIndex(w=>w.rule.name==='SRM6');p.weapons[srm].shots=5;p.chain=srm;ok(sim.jettison(p)==='SRM6'&&p.weapons[srm].shots===0&&sim.jettison(p)==='','ammunition is thrown overboard once');
 /* a salvo of twenty uses up twenty of the hundred and twenty missiles of a load, not a hundred and twenty */
 const l=p.weapons.findIndex(w=>w.rule.name==='LRM20'),w=p.weapons[l],one=w.rule.ammo*w.rule.salvo;ok(one===120&&w.shots%one===0&&w.shots>0,'a load is so many salvos: '+w.shots);const had=w.shots;for(let i=0;i<200&&p.power;i++)sim.tick(100);w.ready=0;sim.shoot(p,w);for(let i=0;i<60;i++)sim.tick(50);ok(had-w.shots===20,'one salvo, twenty missiles gone: '+(had-w.shots));
 p.ammo=[{id:10001,weapon:w.id,left:7},{id:10002,weapon:w.id,left:120}];w.shots=127;w.ready=0;w.left=0;sim.shoot(p,w);for(let i=0;i<60;i++)sim.tick(50);ok(p.ammo.map(a=>a.left).join()==='0,107'&&w.shots===107,'the first bin is emptied first: '+p.ammo.map(a=>a.left));const c=JSON.parse(JSON.stringify(sim.save())).units[0].bins;ok(c.map(a=>a[2]).join()==='0,107','the bins are saved');
 p.chain=0;ok(sim.jettison(p)==='','a laser has none to throw');sim.eject(p);run(sim,3);ok(p.ejected&&p.dead&&sim.log.some(l=>l[0]==='eject')&&sim.over&&sim.over.how==='lost','ejecting ends the mission');
 const v=game().sim;v.eject(v.player);ok(!v.player.ejected&&v.player.dead&&v.log.some(l=>l[0]==='noair'),'where there is no air it is death');}

/* ---------- a pilot's career ---------- */
{const C=require('../mw2/mwcareer.js'),SHELL=yaml('shell'),c=C.create(SHELL,files.missions.missions),p=c.pilot('Anna <b>','wolf',()=>0),first=c.next(p);
 ok(first&&first.list==='wolf'&&p.honor===SHELL.honor.start[0],'a new pilot stands before the first mission of the clan');
 const f={won:true,level:1,orders:[{rank:1,state:'done'},{rank:2,state:'done'}],mates:0,mechs:2,vehicles:1,mass:60,most:75,hits:9,shots:10,kills:2},q=c.score(f);ok(q.honor>0&&!q.why&&q.lines.some(l=>l.count===15),'a mission won brings honor, and more for a light star');
 ok(c.score({...f,won:false}).honor===0&&c.score({...f,altered:true}).honor===0&&c.score({...f,cool:true}).honor===0,'none for a loss, for altered reality or without heat');
 ok(c.settle(p,first,{...f,won:false}).moved!==true&&p.mission===0,'a loss keeps the pilot where he is');ok(c.settle(p,first,f).moved&&p.mission===1&&p.kills===4,'a win moves him on');const h=p.honor;c.settle(p,first,f);ok(p.honor===h&&p.mission===1,'an old mission flown again earns nothing');
 ok(c.mend({name:'X',clan:'nobody'})===null&&c.mend({name:'Y',clan:'wolf',mission:9999,rank:99,honor:'x'}).mission<=files.missions.missions.length&&c.mend(null)===null,'a spoiled record is mended or refused');
 const get=c.files({star:[{file:'tiny',design:'A',pilot:'Me'},{file:'tiny',design:'B',pilot:'You'}],foes:[{file:'tiny',design:'C'}],skill:3,level:1}),u=get('USERSTAR'),e=get('EN01STAR');ok(u.length===2&&u[0].v.control===0&&u[1].v.control===2&&e[0].v.star===1&&get('OTHER')===null,'stars are handed to a mission as world files');}

/* ---------- the mech lab ---------- */
{const B=require('../mw2/mwbuild.js'),LAB=yaml('lab'),base={...M.readMek(X.mek({weapons:[[T,4]],walk:4,sinks:10})),tons:50},D=B.open(base,LAB,'TEST');const m=D.mass();
 ok(m.most===5000&&m.used>0&&m.engine===LAB.engines.find(e=>e.rating>=200).mass,'an engine weighs what its table says');D.setEndo(true);ok(D.mass().internal===m.internal/2&&D.pool.length>0,'endo steel halves the frame and wants room');
 const was=D.weapons.length;ok(D.addWeapon(T)===''&&D.weapons.length===was+1&&D.dropWeapon(D.weapons[was])===''&&D.weapons.length===was,'weapons come and go');ok(/ /.test(D.addWeapon(999))&&/ /.test(D.setJets(99))&&/ /.test(D.setSinks(1))&&/ /.test(D.speed(99)),'what does not fit is refused in words');
 D.setEndo(false);D.fill();const back=M.readMek(D.write());ok(back.tons===undefined||back.weapons.length===was,'a design is written so that it reads again');}

/* ---------- the front end's archives ---------- */
{const H=require('../mw2/mwarch.js'),put=list=>{const h=X.w(4+4*list.length);h.i32(0,list.length);let o=h.b.length;list.forEach((b,i)=>{h.i32(4+4*i,o);o+=b.length;});return X.cat(h.b,...list);},le=n=>{const x=X.w(4);x.i32(0,n);return x.b;};
 const a=H.open(put([X.cat(le(6),new Uint8Array([0b0111,65,66,67,0,0])),new Uint8Array([49,46,0,0,9])]));ok(String.fromCharCode(...a.get(0))==='ABCABC','a packed entry repeats what came before');ok(a.get(1).length===5,'lettering is not packed');
 const t=(s)=>[...s].map(c=>c.charCodeAt(0)).concat(0),g=H.page(new Uint8Array([0,1,...t('Title'),0,2,...t('Words'),0,4,3,0,...t('More'),0,3,2,0,0,255]));ok(g.title==='Title'&&g.parts.length===3&&g.parts[1].link===2&&g.parts[2].picture===1,'a page has its title, words, links and pictures');
 for(const f of [()=>H.open(new Uint8Array(3)),()=>H.open(X.cat(le(9),new Uint8Array(9))),()=>H.unpack(le(1<<30)),()=>H.unpack(le(50)),()=>H.pcx(new Uint8Array(2000)),()=>H.page(new Uint8Array([9,9]))]){let e='';try{f();}catch(x){e=x.message;}ok(/[a-z]+ [a-z]+/.test(e)&&!/undefined/.test(e),'a spoiled archive is refused in words: '+e);}
 const big=put([X.cat(le(200),new Uint8Array(120))]);let seed=5,mute='';for(let i=0;i<600;i++){const b=big.slice();for(let k=0;k<4;k++)b[(seed=seed*1103515245+12345&0x7fffffff)%b.length]=seed>>8;try{const q=H.open(b);for(let j=0;j<q.count;j++)q.get(j);}catch(x){if(!/[a-z]{3,} [a-z]/i.test(x.message)||/undefined|Cannot|not a function/.test(x.message))mute=x.message;}}ok(!mute,'and never crashes: '+mute);}

/* ---------- what blasts and fires do to those near them ---------- */
{const pass=t=>{for(let i=0;i<t*10;i++)s.tick(100);},again=(o,f)=>{const g=game(o),log=[];f(g.world,g.prj);const s=S.create(g.prj,g.world,{rules:R,seed:3,warm:true,tell:(k,e)=>log.push([k,e])});s.log=log;return s;},node={poly:-1,draw:0};
 const some=w=>{for(const [g,n] of [[0,9],[3,2],[13,9]])for(let i=0;i<n;i++)w.blasts.set(g*100+i,{obj:g*100+i,sound:g,tex:0,node});},s=again({alone:true},some),p=s.player,sum=u=>u.sections.map(q=>q.armour+q.rear+q.internal),far=[p.x+50000,p.y,p.z];
 const was=sum(p);ok(s.boom(3,far)&&s.boom(3,far)&&!s.boom(3,far),'a blast needs a free place in the world file');ok(!s.boom(7,far),'a kind without places is not there at all');
 ok(s.boom(0,far)&&s.boom(0,far)&&s.boom(0,far)&&!s.boom(0,far)&&s.boom(0,[far[0]+900,far[1],far[2]]),'no more than three of a kind at one spot');pass(1);ok(sum(p).every((v,k)=>v===was[k]),'far off it does nothing');
 pass(2);ok(s.boom(3,far),'its place is free again when it is over');s.blasts.length=0;s.boom(0,[p.x,p.y+300,p.z]);pass(3);ok(sum(p).every((v,k)=>v===was[k]),'the hit of a laser hurts nothing round it');
 s.boom(3,[p.x,p.y+300,p.z]);pass(3);const lost=was.map((v,k)=>v-sum(p)[k]),one=R.effects.life.group_3*R.damage.splash;ok(Math.abs(lost[7]-one)<.001&&Math.abs(lost[0]-one/4)<.001,'that of a missile wears down every part, the head a quarter as much: '+lost.map(v=>v.toFixed(2)).join());
 const q=again({alone:true},w=>{const n=w.nodes.find(n=>n.poly>=0&&!n.parent);w.nodes.push({...n,draw:0x10,pos:[0,0,0],kids:[],tasks:[]});});ok(q.fires.length===1,'a fire on the land is found');const heat=(x)=>{q.player.x=q.fires[0].at[0]+x;q.player.z=q.fires[0].at[2];q.player.heat=50;q.player.throttle=0;q.tick(30);return q.player.heat;};ok(heat(0)>heat(90000),'it warms a mech that stands in it');}

/* ---------- how a star works together ---------- */
{const files={USER:P.file(P.mech(0,'Me'),P.mech(0,'Mate')),THEM:P.file(P.mech(1,'Foe'),P.mech(1,'Foe two'))},hunt=[{kind:2,target:'USER'}],is=(s,i)=>s.units[i].ai.task;
 const g=game({files,theirs:hunt}),s=g.sim;run(s,3);const foes=s.units.filter(u=>u.star===1);
 ok(foes.some(u=>['chase','fight'].includes(u.ai.task)&&u.ai.tgt<2),'an enemy star ordered to destroy goes for its target');
 const q=game({files,far:60000}).sim,m=q.units[1],P1=q.pilots;run(q,2);ok(q.units.length===4&&is(q,1)==='follow','a star mate follows the player');q.player.target=q.units[2].i;q.player.byEye=true;q.units[2].g.flags=0x1400;P1.command([m],'attack');ok(m.ai.task==='chase'&&m.ai.tgt===q.units[2].i&&P1.status(m)==='Targeting '+q.nameOf(q.units[2].i),'told to attack, he goes for the player\'s target');
 ok(q.log.some(l=>l[0]==='radio'&&l[1].unit===m&&l[1].line===1),'and says so');q.die(q.units[2],q.player);run(q,1);ok(m.ai.task==='follow'&&q.log.some(l=>l[0]==='radio'&&l[1].line===5),'that one gone he reports it and comes back');
 P1.command([m],'shutdown',true);run(q,1);ok(m.power===1&&P1.status(m)==='Shutdown'&&q.log.some(l=>l[0]==='radio'&&!l[1].unit&&l[1].line===9),'told to shut down he does');P1.command([m],'join');ok(m.power===2&&m.ai.task==='follow','and starts again to join the formation');
 q.player.target=-1;P1.command([m],'attack');ok(m.ai.task==='follow','without a target the order to attack does nothing');const kept=q.save();ok(JSON.stringify(kept)===JSON.stringify((b=>{b.load(JSON.parse(JSON.stringify(kept)));return b.save();})(game({files,far:60000}).sim)),'what a star is doing is saved');
 const w=game({files,far:60000,theirs:[{kind:0x10,target:'FOE1'},{kind:4,target:'FOE1',needs:[['C',0,1]]}]}).sim;run(w,12);const guards=w.units.filter(u=>u.star===1);ok(guards.some(u=>u.ai.task==='guard'),'a star ordered to defend posts a guard');
 w.player.x=guards[0].x;w.player.z=guards[0].z-20000;w.units[1].x=w.player.x;w.units[1].z=w.player.z;run(w,2);ok(guards.every(u=>['chase','fight'].includes(u.ai.task)),'and all of it goes for whoever comes');
 /* the player's targeting */
 const t=game({far:200000}).sim,F=t.units[1];ok(!t.targets().includes(1)&&!t.holds(1,true),'nothing is targeted further off than the targeting reaches');F.x=t.player.x;F.z=t.player.z+9000;F.g.flags=0x400;ok(t.targets().includes(1),'near by it is');F.power=1;ok(!t.targets().includes(1)&&t.holds(1,true),'one with its reactor off is only found by eye');F.power=0;F.g.flags=0xc00;ok(!t.holds(1,true),'and a hidden one never');}

/* ---------- Ghost Bear's Legacy: the same code, its own rules laid over ---------- */
const later=[];
{const T2=require('../mw2/mwtitles.js'),read=f=>fs.promises.readFile(path.join(root,'rulesets',f),'utf8');
 ok(T2.which({find:(t,n)=>n==='BASSBRF2'})===T2.GBL&&T2.which({find:()=>null})===T2.BASE,'the expansion is known by its own first mission');
 later.push(Promise.all([T2.load(T2.BASE,read),T2.load(T2.GBL,read)]).then(([a,b])=>{const A2=T2.rules(a),B2=T2.rules(b);
  ok(A2.missions.length===54&&A2.weapons.length===R.weapons.length,'the first game\'s rules come through unchanged');
  ok(B2.missions.filter(m=>m.list==='bear'||m.list==='blood').length===22&&B2.missions.every(m=>B2.lists.some(l=>l.id===m.list))&&!B2.missions.some(m=>m.id==='wolf_yell'),'the expansion has its own missions only');
  ok(B2.weapons.length>A2.weapons.length&&B2.lab.chassis.length>A2.lab.chassis.length,'and more weapons and mechs');
  ok(B2.move&&B2.damage.reactor!==undefined===(A2.damage.reactor!==undefined)&&B2.shell.rooms&&!A2.shell.rooms,'what it does not name stays, and only it has rooms');
  const f={won:true,level:1,orders:[{rank:1,shown:true,at:75,state:'done',text:'A'},{rank:2,shown:true,at:-1,state:'',text:'B'},{rank:4,shown:true,at:-1,state:'',text:'C'},{rank:1,shown:true,at:10,state:'done',text:'D'},{rank:0,shown:false,at:3,state:'done',text:'E'}],mates:1,mechs:3,ownMechs:1,vehicles:2,ownVehicles:0,mass:60,most:80,hits:1,shots:4,kills:1};
  const C=require('../mw2/mwcareer.js');for(const [Q,first,friends] of [[A2,2,'Wingman Deaths:'],[B2,1,'Friendly Unit Deaths:']]){const c=C.create(Q.shell,Q.missions),q=c.score(f),t=c.sheet(f,q,777),has=w=>t.find(r=>r[0]&&r[0][1]===w);
   ok(t.slice(first,first+4).map(r=>r[2][1]).join('')==='DACB'&&t[first][0][1]==='00:10'&&t[first+2][0][1]==='DNF'&&t[first+3][3][1]==='Failed','orders stand by the clock, the unsettled last, turned round');
   ok(has(friends)[3][1]==='-4000'&&!has('Secondary Objective Completed:')&&has('Enemy Mechs Destroyed:').map(x=>x[1]).join()==='Enemy Mechs Destroyed:,1,3,750','his own kills and the star\'s stand apart, and what did not happen is left out');
   ok(has('Career Honor:')[1][1]==='777'&&!c.sheet(f,q,null).some(r=>r[0]&&r[0][1]==='Career Honor:'),'only a career shows its honor');
   const lost={...f,won:false,orders:[]},l=c.sheet(lost,c.score(lost),null);ok(/NO HONOR/.test(l[l.length-1][0][1])&&!l.some(r=>r[0]&&(r[0][1]===friends||r[0][1]==='Mission Honor:')),'a loss says so and counts no honor');}
  /* what a player notices at the end of a mission */
  for(const [Q,kind] of [[A2,'Primary Objective'],[B2,'Primary']]){const c=C.create(Q.shell,Q.missions),g={...f,won:false,left:true,orders:[{rank:1,shown:true,at:-1,state:'',text:'Destroy Plant            at Nav'}]},l=c.sheet(g,c.score(g),5),r=l.find(r=>r[2]&&/Plant/.test(r[2][1]));
   ok(r[2][1]==='Destroy Plant at Nav'&&r[1][1]===kind,'an order\'s words stand close together: '+r.map(x=>x[1]).join('|'));ok(!l.some(r=>r[0]&&/NO HONOR/.test(r[0][1])),'who breaks off is not told that he failed');}
  /* the command computer and the front end's sounds */
  for(const Q of [A2,B2]){ok(Q.formations.length===6&&Q.formations.every(q=>q.id&&q.name&&q.said&&/^BET/.test(q.voice))&&Q.sounds.menu&&Q.sounds.list&&Q.voices.formation,'six formations, each with its voice');
   const N=Q.shell.sounds,pair=q=>q===0||q==null||Array.isArray(q)&&q.length>=2&&q[0]>0&&q[1]>0&&q[1]<=127;ok(Object.values(N.rooms).every(r=>pair(r.loop)&&pair(r.once)&&Object.values(r.loops||{}).every(pair)),'every room\'s sound has its number and its loudness');}
  ok(A2.shell.sounds.tunes.wolf.length===3&&!B2.shell.sounds.tunes.other,'the clan halls have tunes, the expansion\'s rooms have none');
  const c=C.create(B2.shell,B2.missions),L=B2.lab,code=L.chassis[0].code+'00STD';
  const own=c.muster({stars:[{designs:['XXX00STD'],most:3,given:1,tons:75}],about:''},L,'Me'),one=c.muster({stars:[{designs:[code,code,code],most:1,given:1,tons:75}],about:''},L,'Me');
  {const P={name:'Me',clan:B2.shell.clans[0].id,mission:1,room:B2.shell.rooms[1].id,star:[{design:code,file:L.chassis[0].file},{design:'x<y',file:'z'}]},q=c.mend(P),z=c.mend({...P,room:'cellar',star:5});ok(q.room===P.room&&q.star.length===1&&q.star[0].design===code&&!z.room&&!z.star,'a pilot of the expansion wakes in his own room, with his own mechs');}
  ok(own.open&&own.star.length===1&&!one.open&&one.star.length===1&&one.bench.length===3,'a mission that names no mech lets him bring his own; the others wait on the bench');}));}
/* its CD: the list of tracks and the image */
{const C=require('../import/cue.js'),t=C.read('FILE "x\\GAME.BIN" BINARY\r\n  TRACK 01 MODE1/2352\r\n    INDEX 01 00:00:00\r\n  TRACK 02 AUDIO\r\n    INDEX 00 00:00:10\r\n    INDEX 01 00:00:12\r\n  TRACK 03 AUDIO\r\n    INDEX 01 00:00:14\r\n');
 ok(t.length===3&&t[1].audio&&!t[0].audio&&t[1].file==='GAME.BIN'&&t[1].start===12*2352,'a .cue is read');const b=new Blob([new Uint8Array(20*2352)]);
 ok(C.audio(t,2,()=>b).size===2*2352&&C.audio(t,3,()=>b).size===6*2352&&C.audio(t,1,()=>b)===null&&C.audio(t,9,()=>b)===null,'a song ends where the next begins');ok(C.read('nonsense\nINDEX 01 99').length===0,'nonsense holds no tracks');
 later.push(require('../mw2/mwdisc.js').open(new Map([['A.TXT',{size:3,read:()=>new Uint8Array([1,2,3])}],['BAD.ISO',{size:2<<20,read:()=>new Uint8Array(2<<20)}]])).then(async d=>{ok(d.has('A.TXT')&&(await d.read('A.TXT')).length===3&&await d.read('B')===null&&await d.track(2)===null,'files in a folder are found without a disc');ok(d.said.length===1&&/[a-z]+ [a-z]+/i.test(d.said[0])&&!/undefined/.test(d.said[0]),'a spoiled disc is refused in words: '+d.said);}));}

/* ---------- found while bringing the expansion in, and true of both games ---------- */
{const alone={alone:true,mine:[{kind:0x10,target:'HOME1'}]};
 const t=game({fixed:true}).sim,F=t.units[1],at=[F.x,F.z];F.goal=1;F.input.turn=1;run(t,5);ok(F.x===at[0]&&F.z===at[1],'what has no way of walking stays where it is');
 const h=game({files:{SHED1:P.file(P.obj(10,4,{pos:[6000,0,6000],kind:7}),P.gt([10],0,2,'Shed'))}}).sim;h.breakThing(0,1e9,h.player);ok(!h.things[0].dead,'a thing with no hits of its own cannot be broken');
 const d=game(alone).sim,p=d.player;p.y=20000;p.grounded=false;const armour=u=>u.sections.reduce((n,q)=>n+q.armour,0),was=armour(p);p.power=1;run(d,9);ok(p.y<20&&armour(p)<was,'who drops with his reactor off hurts his legs: '+(was-armour(p)));
 const a=game(alone).sim,q=a.player;q.y=20000;q.grounded=false;q.vz=20;run(a,1);ok(q.y<20000&&Math.abs(q.vz-20)<.01,'in the air nothing holds him back: '+q.vz);
 const j=game({...alone,mek:{jump:3}}).sim.player;ok(j.fuel>0,'a mech with jets has fuel for them');}
{const s=game({...{alone:true,mine:[{kind:0x10,target:'HOME1'}]},mek:{jump:3}}).sim,p=s.player,full=p.fuel;p.input.jump='up';run(s,1);const less=p.fuel;let low=less,rose=false;for(let i=0;i<300;i++){s.tick(100);if(p.input.jump&&p.fuel>low+1e-6)rose=true;low=Math.min(low,p.fuel);}ok(less<full&&!rose,'the tank does not fill while the key is held');p.input.jump=null;run(s,10);ok(p.fuel>low,'and does when it is let go');}
/* the mech lab's arms */
{const B=require('../mw2/mwbuild.js'),LAB=yaml('lab'),D=B.open({...M.readMek(X.mek({weapons:[[T,2]],walk:4,sinks:10})),tons:50},LAB,'TEST');for(const s of [4,5])for(const w of ['hand','lower'])D.actuator(s,w,false);
 ok(/lower/.test(D.actuator(4,'hand',true))&&D.actuator(4,'lower',true)===''&&D.actuator(4,'hand',true)===''&&D.parts[4].slots.includes(5401)&&D.parts[4].slots.includes(5451)&&!D.hasActuator(5,'lower'),'lower arm and hand are what the game calls them, and a hand hangs on its arm');
 ok(D.run()===Math.floor(3*D.walk()/2)+1&&LAB.makers.length===79&&LAB.makers.includes(D.maker()),'how fast it runs and who made its engine');}

/* the films of the first game's rooms: every entry has a name, and a place on the 640 x 480 picture */
{const FM=yaml('shell').films,all=[];(function walk(q){if(!q||typeof q!=='object')return;if(q.film)all.push(q);for(const v of Object.values(q))walk(v);})(FM);
 ok(all.length>50&&all.every(q=>/^[A-Z0-9%]{4,8}$/.test(q.film)&&Array.isArray(q.at)&&q.at.length===2&&q.at[0]>=0&&q.at[0]<640&&q.at[1]>=0&&q.at[1]<480),'every film of a room has a name and a place: '+all.length);
 ok(['wolf','falcon'].every(c=>FM[c].landing.length===2&&FM[c].ending.length===2&&FM[c].register.length===1&&FM[c].landing[0]!==FM[c].landing[1])&&FM.wolf.landing[0]===FM.falcon.landing[1],'each clan has its landing and its ending, and the other\'s in its stead');
 const E=yaml('shell').grievance_clans;ok(E.every(c=>FM.emblems[c.id]),'every clan of the trials has its emblem');
 /* the player of them: round, once, one after another, standing still until wanted */
 const g0=globalThis,keep={document:g0.document,RabSmk:g0.RabSmk,performance:g0.performance};let now=1000;const ctx={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}},drawn=[];
 g0.document={createElement:()=>({getContext:()=>ctx})};g0.RabSmk={openSmk:b=>({w:1,h:1,frames:b[0],fps:10,hasAudio:false,frame:i=>{drawn.push(b[1]*100+i);return {px:[0],pal:[0,0,0]};}})};Object.defineProperty(g0,'performance',{value:{now:()=>now},configurable:true,writable:true});
 new Function('window',require('fs').readFileSync(require('path').join(__dirname,'../mw2/mwrooms.js'),'utf8'))(g0);
 const F=g0.MWROOMS.films({o:{fetch:async n=>n==='A.SMK'?[4,1]:n==='B.SMK'?[3,2]:null},g:{drawImage(){}},W:640,H:480,show(){}}),at=(c,t)=>{now=1000+t;drawn.length=0;c.paint();return drawn.slice();};
 later.push((async()=>{const loop=F.clip({film:'A',at:[0,0]}),once=F.clip({film:'A',at:[0,0],once:true}),two=F.clip({film:'A',at:[0,0],then:{film:'B',at:[0,0]}}),still=F.clip({film:'A',at:[0,0],still:true}),none=F.clip({film:'NONE',at:[0,0]});for(const c of [loop,once,two,still,none])c.paint();for(const c of [loop,two,none])await c.wait();two.paint();await null;await new Promise(r=>setTimeout(r,5));
   at(loop,0);ok(at(loop,550).join()==='101','a film that goes round begins again');at(once,0);ok(at(once,550).join()==='103'&&once.done(),'one that runs once stands at its last picture');
   at(two,0);at(two,450);await new Promise(r=>setTimeout(r,5));ok(at(two,600).pop()===200,'the next comes on top when the first is through');ok(at(still,900).join()==='100','one that waits shows its first picture');still.pause(false);ok(at(still,1100).join()==='102','and goes on when it is wanted');still.pause(true);ok(at(still,3000).join()==='102','and stands where it was');
   ok(at(none,0).length===0&&none.done(),'a film that is not there is passed over');for(const k of Object.keys(keep))if(k==='performance')Object.defineProperty(g0,k,{value:keep[k],configurable:true,writable:true});else g0[k]=keep[k];})());}
Promise.all(later).catch(e=>ok(false,e.stack)).then(()=>{console.log(bad?bad+' of '+n+' failed':'all '+n+' passed');process.exit(bad?1:0);});
