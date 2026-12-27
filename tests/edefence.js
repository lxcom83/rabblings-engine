/* Earth Defence's rules, globe and air logic, with no page: the ruleset read and checked, mods laid over it (extends,
   delete, a change field by field), radar detection, the month's missions, an interception's outcome, and in the air the
   UFOs' behaviour, missiles and energy weapons. Our own data only.   node tests/edefence.js */
'use strict';
const assert=require('assert'),fs=require('fs'),path=require('path');
global.THREE=require('../lib/three/three.min.js');
global.RabYaml=require('../mod/yaml.js');global.RabLevel=require('../levels/level.js');global.RabLandGen=require('../levels/landgen.js');
global.RabEarth=require('../edefence/earth.js');global.RabEDRules=require('../edefence/rules.js');
const R=global.RabEDRules,E=global.RabEarth,Sim=require('../edefence/sim.js'),Air=require('../edefence/air.js'),Mods=require('../edefence/mods.js');
global.RabFlyPlane=require('../flight/plane.js');const Fight=require('../flight/fight.js');
let n=0;const ok=(name,f)=>{try{f();n++;}catch(e){console.error('FAIL',name,'\n',e);process.exitCode=1;}};
const ROOT=path.join(__dirname,'..'),base=R.parse(fs.readFileSync(path.join(ROOT,'edefence/rules/default.yaml'),'utf8'),'default.yaml');
const ours=R.build([{name:'ours',rules:base}]),rules=ours.rules;global.EDRULES=rules;

ok('our ruleset reads with no problems',()=>{assert.deepStrictEqual(ours.problems,[]);assert.strictEqual(base.format,R.FORMAT);
  assert.deepStrictEqual(rules.crafts.map(c=>c.id),['kestrel','heron']);assert.deepStrictEqual(rules.ufos.map(u=>u.size),['small','medium','large','huge']);
  assert.ok(rules.missions.length>=4&&rules.bases.length>=4&&rules.regions.length>=6);});
ok('every model our ruleset names is in edefence/models',()=>{for(const m of [...rules.crafts.map(c=>c.model),...rules.ufos.flatMap(u=>[u.model,u.wreck])])
  assert.ok(fs.existsSync(path.join(ROOT,'edefence/models',m+'.glb')),m);});
ok('defaults are filled in and numbers read from text',()=>{const c=R.check({crafts:[{id:'x',topSpeed:'1200'}],ufos:[{id:'u',size:'nonsense'}]}).rules;
  assert.strictEqual(c.crafts[0].topSpeed,1200);assert.strictEqual(c.crafts[0].transitSpeed,1800);assert.strictEqual(c.crafts[0].role,'interceptor');
  assert.strictEqual(c.ufos[0].size,'small');assert.strictEqual(c.ufos[0].model,'ufo-mote');assert.strictEqual(c.ufos[0].wreck,'ufo-mote-wreck');});
ok('a broken reference is named in plain words and left out',()=>{const r=R.check({ufos:[{id:'u',weapons:['nope']}],missions:[{id:'m',ufo:'ghost'}],crafts:[{id:'c',loadout:{cannon:'zap'}}]});
  assert.ok(r.problems.some(p=>/nope/.test(p)));assert.ok(r.problems.some(p=>/ghost/.test(p)));assert.ok(r.problems.some(p=>/zap/.test(p)));assert.strictEqual(r.rules.missions.length,0);});
ok('a wrong format is refused',()=>assert.throws(()=>R.parse('format: "something-else/2"\n','x.yaml'),/not rabblings-ruleset/));
ok('the plane spec: km/h in, mph out, a jet that climbs like one',()=>{const s=R.planeSpec(rules.crafts[0]);assert.strictEqual(s.top,Math.round(1450/1.609344));assert.ok(s.climb>40000);
  const P=global.RabFlyPlane.model(s);assert.ok(Math.abs(P.vmax-1450/3.6)<1);});
ok('armour: the cannon round less the armour, never under a tenth',()=>{assert.strictEqual(R.afterArmour(4,1),3);assert.strictEqual(R.afterArmour(4,9),.4);
  const g=R.gunsOf(rules.crafts[0],rules,3);assert.strictEqual(g[0].damage,1);assert.strictEqual(g[0].rpm,1700);
  const L=R.loadout(rules.crafts[0],rules);assert.deepStrictEqual(L.missiles.map(m=>[m.weapon.id,m.left]),[['skylark',2],['longbow',2]]);assert.strictEqual(L.cannonLeft,180);});

/* ---------- layering ---------- */
ok('a mod changes only the fields it writes',()=>{const r=R.layer(base,{crafts:[{id:'kestrel',topSpeed:1600}]},'m');const k=r.rules.crafts.find(c=>c.id==='kestrel');
  assert.strictEqual(k.topSpeed,1600);assert.strictEqual(k.hp,60);assert.strictEqual(k.loadout.cannon,'cannon-27');
  assert.strictEqual(r.changes[0].kind,'changed');assert.match(r.changes[0].text,/topSpeed 1450 \u2192 1600/);assert.strictEqual(base.crafts[0].topSpeed,1450,'ours is not changed');});
ok('a nested map merges key by key',()=>{const r=R.layer(base,{ufos:[{id:'mote',behaviour:{fleeAt:.2}}]},'m');const u=r.rules.ufos.find(x=>x.id==='mote');assert.strictEqual(u.behaviour.fleeAt,.2);assert.strictEqual(u.behaviour.kind,'scout');});
ok('extends copies an entry, then the new fields win',()=>{const r=R.build([{rules:base},{name:'m',rules:{ufos:[{id:'g',extends:'warden',hp:7}]}}]);const g=r.rules.ufos.find(x=>x.id==='g');
  assert.strictEqual(g.hp,7);assert.strictEqual(g.model,'ufo-warden');assert.deepStrictEqual(g.weapons,['pulse']);assert.strictEqual(r.changes[0].kind,'added');});
ok('extends of something missing is said, and starts from nothing',()=>{const r=R.layer(base,{ufos:[{id:'g',extends:'nothing'}]},'m');assert.ok(r.problems.some(p=>/nothing/.test(p)));});
ok('delete: true takes an entry away; a top-level delete list too',()=>{let r=R.layer(base,{missions:[{id:'raid',delete:true}]},'m');assert.ok(!r.rules.missions.some(m=>m.id==='raid'));
  r=R.layer(base,{delete:{ufos:['bastion'],missions:['assault']}},'m');assert.ok(!r.rules.ufos.some(u=>u.id==='bastion'));assert.strictEqual(r.changes.filter(c=>c.kind==='removed').length,2);
  r=R.layer(base,{delete:{ufos:['ghost']}},'m');assert.ok(r.problems.some(p=>/ghost/.test(p)));});
ok('deleting a UFO a mission still sends drops that mission, in words',()=>{const r=R.build([{rules:base},{name:'m',rules:{delete:{ufos:['harrow']}}}]);
  assert.ok(!r.rules.missions.some(m=>m.ufo==='harrow'));assert.ok(r.problems.some(p=>/harrow/.test(p)));});
ok('later layers win',()=>{const r=R.build([{rules:base},{name:'a',rules:{crafts:[{id:'kestrel',hp:70}]}},{name:'b',rules:{crafts:[{id:'kestrel',hp:80}]}}]);assert.strictEqual(r.rules.crafts[0].hp,80);});

/* ---------- the test mod, as the page reads it ---------- */
const FIX=path.join(ROOT,'tests/fixtures/edefence-mod');
const fakeFiles=()=>{const out=[];const walk=(d,rel)=>{for(const f of fs.readdirSync(d)){const p=path.join(d,f),r=rel+'/'+f;if(fs.statSync(p).isDirectory())walk(p,r);else{const b=fs.readFileSync(p);
  out.push(fakeFile(f,r.slice(1),b));}}};walk(FIX,'/edefence-mod');return out;};
/* a pretend File: what the page's file input gives, as far as the mod reader uses it */
const fakeFile=(name,rel,b)=>({name,webkitRelativePath:rel,size:b.length,text:async()=>Buffer.from(b).toString('utf8'),arrayBuffer:async()=>new Uint8Array(b).buffer,
  slice:(a,z)=>({arrayBuffer:async()=>new Uint8Array(Buffer.from(b).subarray(a,z)).buffer})});
(async()=>{
const mod=await Mods.collect(fakeFiles());
ok('the test mod is collected: its name, one ruleset, one model',()=>{assert.strictEqual(mod.name,'Gleaner test mod');assert.strictEqual(mod.yaml.length,1);assert.deepStrictEqual([...mod.models.keys()],['ufo-gleaner']);});
const M=Mods.apply(base,mod);
ok('and laid over ours: the craft tweak, the new UFO with its model, a mission added and one removed',()=>{assert.deepStrictEqual(M.problems,[]);
  const k=M.rules.crafts.find(c=>c.id==='kestrel'),g=M.rules.ufos.find(u=>u.id==='gleaner');assert.strictEqual(k.topSpeed,1600);assert.strictEqual(k.hp,75);
  assert.strictEqual(g.model,'ufo-gleaner');assert.strictEqual(g.hp,200);assert.strictEqual(g.combatSpeed,1100);assert.deepStrictEqual(g.weapons,['pulse'],'the rest from the Warden');
  assert.ok(M.rules.missions.some(m=>m.id==='gleaning'));assert.ok(!M.rules.missions.some(m=>m.id==='raid'));
  assert.deepStrictEqual(M.lines,['Changed: ED-2 Kestrel: topSpeed 1450 \u2192 1600, hp 60 \u2192 75','Added: UFO Gleaner (from warden)','Added: Mission Gleaning','Removed: Mission Raid','Model: ufo-gleaner.glb']);});
ok('the mod is kept in the player\'s settings and read back',()=>{const st={v:{},get(k,f){return k in this.v?this.v[k]:f;},set(k,x){this.v[k]=x;}};assert.ok(Mods.keep(st,mod));
  const back=Mods.kept(st);assert.strictEqual(back.name,'Gleaner test mod');assert.deepStrictEqual(back.missing,['ufo-gleaner']);assert.deepStrictEqual(Mods.apply(base,back).rules.ufos.find(u=>u.id==='gleaner').hp,200);});
{const r=await Mods.collect([{name:'notes.txt',size:3,text:async()=>'hi'},{name:'x.yaml',webkitRelativePath:'m/../x.yaml',size:3,text:async()=>'a: 1'}]);
  ok('files that are not ours are skipped in words',()=>{assert.strictEqual(r.yaml.length,0);assert.ok(r.skipped.some(s=>/notes\.txt/.test(s)));});}

/* ---------- the Earth ---------- */
ok('land and sea from our outlines',()=>{for(const [a,b] of [[-33.9,151],[51.5,-.1],[39.7,-105],[23,10],[55.7,37.6],[-10,-55]])assert.ok(E.landAt(a,b),a+','+b);
  for(const [a,b] of [[-20,-140],[30,-40],[-20,80],[35,18],[60,-86]])assert.ok(!E.landAt(a,b),a+','+b);});
ok('distances and moving along the ground',()=>{assert.ok(Math.abs(E.distance({lat:0,lon:0},{lat:0,lon:90})-10007.5)<1);const p=E.move({lat:0,lon:0},90,1000);assert.ok(Math.abs(p.lat)<1e-6&&Math.abs(E.distance({lat:0,lon:0},p)-1000)<1e-6);
  const t=E.toward({lat:10,lon:10},{lat:20,lon:30},50);assert.ok(Math.abs(E.distance({lat:10,lon:10},t)-50)<1e-6);});
ok('the sun: over the equator near noon UTC at the March equinox, and the hour by longitude',()=>{const d=new Date(Date.UTC(1999,2,21,12)),s=E.sun(d);assert.ok(Math.abs(s.lat)<1&&Math.abs(s.lon)<5,JSON.stringify(s));
  assert.ok(Math.abs(E.solarHour(d,90)-18)<.4);assert.ok(E.sunUp(d,0,0)>80);assert.ok(E.sunUp(d,0,180)<-80);});

/* ---------- radar and the month ---------- */
ok('radar sees a UFO in range by its chance, never one out of range',()=>{const S=Sim.create(rules,{base:'highland'}),near={uid:1,type:'harrow',lat:52,lon:0},far={uid:2,type:'harrow',lat:-30,lon:140};
  assert.strictEqual(Sim.detect(S,rules,near,.39),true);assert.strictEqual(Sim.detect(S,rules,near,.61),false,'long range: 0.4; short range does not reach 600 km... it does: 0.6');
  assert.strictEqual(Sim.detect(S,rules,far,0),false);
  const sneaky={uid:3,type:'mote',lat:57,lon:-3};assert.strictEqual(Sim.detect(S,rules,sneaky,.41),true);assert.strictEqual(Sim.detect(S,rules,sneaky,.43),false,'stealth 0.3 takes 0.6 to 0.42');});
ok('a month runs: UFOs come, radar sees some, the clock stops when it does, the month ends with a report',()=>{const S=Sim.create(rules,{seed:5});let seen=0,spawned=0,report=null,stops=0;
  for(let i=0;i<5000&&!report;i++){const ev=Sim.step(S,rules,60);for(const e of ev){if(e.kind==='spawn')spawned++;if(e.kind==='detected'){seen++;stops++;}if(e.kind==='month')report=e.report;}}
  assert.ok(spawned>10,'spawned '+spawned);assert.ok(seen>0);assert.ok(report&&report.label==='March 1999',JSON.stringify(report));assert.ok(typeof report.rating==='string');});
ok('missions keep to their months and their start',()=>{const S=Sim.create(rules,{seed:1});const m=rules.missions.find(x=>x.id==='assault');assert.strictEqual(m.from,2);
  for(let i=0;i<24*25;i++)for(const e of Sim.step(S,rules,60))if(e.kind==='spawn')assert.notStrictEqual(e.type,'bastion','no assault in the first month');});
/* an interception on the globe, then flown and judged */
const scenario=()=>{const S=Sim.create(rules,{base:'southern-cross',seed:3});const u=Sim.spawn(S,rules,rules.missions.find(m=>m.id==='survey'));
  Object.assign(u,{lat:-31,lon:150,detected:true,seen:true,path:[{lat:-31,lon:150},{lat:-31,lon:149.9,stay:600}],wp:0});return {S,u};};
ok('launching: in range and ready, then out to contact',()=>{const {S,u}=scenario(),c=S.crafts[0];assert.ok(Sim.launch(S,rules,c.uid,u.uid).ok);assert.strictEqual(c.status,'out');
  assert.strictEqual(Sim.launch(S,rules,c.uid,u.uid).ok,false,'not twice');assert.match(Sim.launch(S,rules,S.crafts[2].uid,u.uid).why,/transport/);
  let contact=null;for(let i=0;i<200&&!contact;i++)for(const e of Sim.step(S,rules,1))if(e.kind==='contact')contact=e;assert.ok(contact&&contact.craft===c.uid);assert.strictEqual(c.status,'engaged');
  assert.ok(E.distance(c,u)<=rules.game.engageRange+1);assert.ok(c.fuel<rules.crafts[0].fuel);});
ok('out of range is refused in words',()=>{const S=Sim.create(rules,{base:'southern-cross'}),u={uid:99,type:'mote',lat:51,lon:0,detected:true,trail:[]};S.ufos.push(u);assert.match(Sim.launch(S,rules,S.crafts[0].uid,99).why,/Out of range/);});
ok('outcome: shot down over land is a crash site, recovery pending, and the score',()=>{const {S,u}=scenario(),c=S.crafts[0];Sim.launch(S,rules,c.uid,u.uid);c.status='engaged';
  const ev=Sim.resolve(S,rules,c.uid,{outcome:'down',hp:40,at:{lat:-31,lon:150},cannonLeft:20,missiles:{skylark:1}});
  assert.strictEqual(S.sites.length,1);assert.strictEqual(S.sites[0].status,'recovery pending');assert.strictEqual(S.sites[0].kind,'crash');assert.strictEqual(S.month.score,140);assert.strictEqual(S.ufos.length,0);
  assert.strictEqual(c.status,'returning');assert.strictEqual(c.hp,40);assert.ok(ev.some(e=>e.kind==='down'));
  for(let i=0;i<60*24;i++)Sim.step(S,rules,1);assert.strictEqual(c.status,'ready','home, mended and rearmed');assert.strictEqual(c.hp,60);});
ok('outcome: down at sea is lost at sea; a Harrow forced down is a landed site',()=>{let {S,u}=scenario();Sim.launch(S,rules,S.crafts[0].uid,u.uid);Sim.resolve(S,rules,S.crafts[0].uid,{outcome:'down',at:{lat:-31,lon:160}});
  assert.strictEqual(S.sites[0].kind,'sunk');assert.strictEqual(S.sites[0].status,'lost at sea');
  ({S,u}=scenario());u.type='harrow';Sim.launch(S,rules,S.crafts[0].uid,u.uid);Sim.resolve(S,rules,S.crafts[0].uid,{outcome:'down',at:{lat:-31,lon:150}});assert.strictEqual(S.sites[0].kind,'landed');});
ok('outcome: escaped is lost to us and costs half its score; the craft heads home',()=>{const {S,u}=scenario(),c=S.crafts[0];Sim.launch(S,rules,c.uid,u.uid);Sim.resolve(S,rules,c.uid,{outcome:'escaped',hp:60});
  assert.strictEqual(S.ufos.length,0);assert.strictEqual(S.month.score,-70);assert.strictEqual(c.status,'returning');assert.strictEqual(S.sites.length,0);});
ok('outcome: our craft lost costs its price and is gone; the UFO flies on',()=>{const {S,u}=scenario(),c=S.crafts[0];Sim.launch(S,rules,c.uid,u.uid);Sim.resolve(S,rules,c.uid,{outcome:'lost',hp:0,ufoHp:90});
  assert.strictEqual(c.status,'lost');assert.strictEqual(S.month.score,-45);assert.strictEqual(S.month.losses,1);assert.strictEqual(S.ufos[0].hp,90);});
ok('bingo fuel brings a craft home',()=>{const {S,u}=scenario(),c=S.crafts[0];Sim.launch(S,rules,c.uid,u.uid);c.fuel=10;Object.assign(u,{lat:-25,lon:140});let b=false;
  for(let i=0;i<30&&!b;i++)for(const e of Sim.step(S,rules,1))if(e.kind==='bingo')b=true;assert.ok(b);assert.strictEqual(c.status,'returning');});
ok('a save is plain data',()=>{const {S}=scenario();assert.deepStrictEqual(JSON.parse(JSON.stringify(S)),S);});

/* ---------- in the air ---------- */
ok('the ground for a spot: land at Sydney, all sea in the Pacific, the same every time',()=>{const a=Air.levelFor(-33.6,150.7,{low:true}),b=Air.levelFor(-33.6,150.7,{low:true}),c=Air.levelFor(-20,-140,{low:true});
  assert.ok(a.sea<.6,'sea '+a.sea);assert.strictEqual(c.sea,1);assert.deepStrictEqual(Array.from(a.level.land.heights.slice(0,50)),Array.from(b.level.land.heights.slice(0,50)));
  assert.deepStrictEqual(global.RabLevel.validate(a.level),[]);});
ok('the sky by the hour there',()=>{const noon=new Date(Date.UTC(1999,2,21,2)),dusk=new Date(Date.UTC(1999,2,21,8)),mid=new Date(Date.UTC(1999,2,21,14));
  assert.notStrictEqual(Air.skyFor(noon,-33.6,150.7,.9).sky,'evening');assert.strictEqual(Air.skyFor(dusk,-33.6,150.7).sky,'evening');assert.ok(Air.skyFor(mid,-33.6,150.7).night>.9);});
/* a small fight, stepped by hand: our craft and one UFO */
function duel(ufoId,o){o=o||{};const rules=o.rules||global.EDRULES,F=Fight.create(THREE,new THREE.Scene(),{heightAt:()=>0}),craft=rules.crafts[0],def=rules.ufos.find(u=>u.id===ufoId);
  const me=global.RabFlyPlane.plane(R.planeSpec(craft));me.pos=new THREE.Vector3(0,2000,3000);me.quat=new THREE.Quaternion();me.speed=300;
  const mine=F.addPlane(me,{side:'ed',name:'me',hp:craft.hp,guns:R.gunsOf(craft,rules,def.armour)});mine.ownStep=true;
  const u=Air.ufo(THREE,def,rules,{pos:new THREE.Vector3(0,2000,0),heading:o.heading||0});const ue=F.addPlane(u,{side:'ufo',ai:true,passive:true,hp:def.hp,radius:def.radius});u.link(ue,mine);
  const A=Air.arms(THREE,null,{fight:F,heightAt:()=>0});const D={fired:0,F,me,mine,u,ue,A,def,craft,run(secs,each){const dt=1/30;for(let t=0;t<secs;t+=dt){if(each)each(t);me.step(dt,{pitch:0,roll:0,yaw:0,throttle:1},()=>0);F.step(dt,false,{});
    for(const s of u.shots){A.bolt(s.from,s.dir,s.weapon,ue);D.fired++;}u.shots.length=0;A.step(dt,[{e:mine,armour:craft.armour},{e:ue,armour:def.armour}]);if(ue.dead)u.fall(dt,()=>0);}}};return D;}
ok('a scout runs: evades when close, flees at its escape speed and gets away',()=>{const D=duel('mote');D.run(3);assert.strictEqual(D.u.mode,'evade');
  D.F.hit(D.ue,D.mine,15);D.run(2);assert.strictEqual(D.u.mode,'flee');D.run(30);assert.ok(D.u.escaped,'escaped at '+Math.round(D.u.pos.distanceTo(D.me.pos))+' m');assert.ok(D.u.speed>900);});
ok('a scout never fires; an attacker turns and fires back',()=>{let D=duel('mote');D.run(6);assert.strictEqual(D.fired,0);
  D=duel('bastion');D.run(40);const fired=D.fired;assert.strictEqual(D.u.mode,'attack');assert.ok(fired>3,'fired '+fired);
  const sure=R.build([{rules:base},{name:'t',rules:{ufoWeapons:[{id:'lance',accuracy:1},{id:'hammer',accuracy:1}]}}]).rules;D=duel('bastion',{rules:sure});D.run(20);assert.ok(D.mine.hp<D.mine.hp0,'aimed true, its bolts hit us: '+D.mine.hp);});
ok('a harvester fights back once hit',()=>{const D=duel('warden');D.run(4);assert.strictEqual(D.fired,0);D.F.hit(D.ue,D.mine,1);D.run(6);assert.ok(D.fired>0);});
ok('a missile locks, tracks and hits a UFO flying straight',()=>{const D=duel('harrow');D.u.mode='cruise';D.u.def=Object.assign({},D.def,{behaviour:Object.assign({},D.def.behaviour,{evade:0})});
  const w=rules.craftWeapons.find(x=>x.id==='skylark');D.me.quat.setFromUnitVectors(new THREE.Vector3(0,0,-1),D.u.pos.clone().sub(D.me.pos).normalize());assert.ok(Air.seeker(D.me,D.u,w).ok);
  D.A.launch(w,D.mine,D.ue);const hp=D.ue.hp;D.run(6);assert.strictEqual(D.A.missiles.length,0);assert.strictEqual(hp-D.ue.hp,R.afterArmour(40,5));});
ok('a missile cannot see behind or too near',()=>{const D=duel('harrow'),w=rules.craftWeapons.find(x=>x.id==='skylark');D.me.quat.setFromUnitVectors(new THREE.Vector3(0,0,-1),new THREE.Vector3(0,0,1));
  assert.strictEqual(Air.seeker(D.me,D.u,w).why,'cone');D.me.pos.set(0,2000,100);D.me.quat.setFromUnitVectors(new THREE.Vector3(0,0,-1),new THREE.Vector3(0,0,-1));assert.strictEqual(Air.seeker(D.me,D.u,w).why,'close');});
ok('cannon through the fight, less the armour; a UFO shot down falls and hits the ground',()=>{const D=duel('mote');D.me.pos.set(0,2000,500);D.me.quat.identity();D.u.vel.set(0,0,-1);D.u.mode='flee';
  D.F.hit(D.ue,D.mine,D.ue.hp+1);assert.ok(D.ue.dead);D.u.down();let r=null;for(let i=0;i<30*60&&!r;i++){D.F.step(1/30,false,{});r=D.u.fall(1/30,()=>0);}assert.strictEqual(r,'impact');assert.strictEqual(D.u.pos.y,0);});
ok('a ship that lands when beaten settles intact',()=>{const D=duel('harrow');D.F.hit(D.ue,D.mine,D.ue.hp+1);D.u.down();let r=null;for(let i=0;i<30*120&&!r;i++){D.F.step(1/30,false,{});r=D.u.fall(1/30,()=>0);}assert.strictEqual(r,'landed');});

/* ---------- what the release review found ---------- */
/* a hand-made .glb: a description (JSON) and a few bytes; images: the uri of each picture it names */
const glb=(js,bin)=>{let j=Buffer.from(JSON.stringify(js));j=Buffer.concat([j,Buffer.alloc((4-j.length%4)%4,0x20)]);const b=bin||Buffer.alloc(8),h=Buffer.alloc(12),c1=Buffer.alloc(8),c2=Buffer.alloc(8);
  h.writeUInt32LE(0x46546C67,0);h.writeUInt32LE(2,4);h.writeUInt32LE(12+8+j.length+8+b.length,8);c1.writeUInt32LE(j.length,0);c1.writeUInt32LE(0x4E4F534A,4);c2.writeUInt32LE(b.length,0);c2.writeUInt32LE(0x004E4942,4);
  return Buffer.concat([h,c1,j,c2,b]);};
const DOT='data:image/png;base64,iVBORw0KGgo=';
ok('a model that names a file outside itself is refused in plain words; one that carries its own is not',()=>{
  const out=u=>Mods.glbOutside(glb({asset:{version:'2.0'},images:[{uri:u}],buffers:[{byteLength:8}]}));
  assert.match(out('http://example.invalid/pixel.png?who=player'),/asks for a file outside itself/);assert.match(out('//example.invalid/a.png'),/outside itself/);
  assert.match(out('textures/paint.png'),/outside itself/,'a path beside the model is outside it too');assert.match(out('blob:http://x/1'),/outside itself/);assert.match(out(' javascript:alert(1)'),/outside itself/);
  assert.strictEqual(out(DOT),null);assert.strictEqual(out('DATA:image/png;base64,AAAA'),null);
  assert.match(Mods.glbOutside(glb({asset:{version:'2.0'},buffers:[{byteLength:8,uri:'https://example.invalid/shape.bin'}]})),/outside itself/,'a buffer');
  assert.match(Mods.glbOutside(glb({asset:{version:'2.0'},extensions:{SOME_ext:{sources:[{deeper:{uri:'http://example.invalid/x'}}]}}})),/outside itself/,'a uri anywhere, not only in images and buffers');
  assert.strictEqual(Mods.glbOutside(glb({asset:{version:'2.0'},buffers:[{byteLength:8}],images:[{bufferView:0,mimeType:'image/png'}]})),null,'pictures inside the file');
  assert.match(Mods.glbOutside(Buffer.from('{"asset":{"version":"2.0"}}        ')),/not a \.glb/);assert.match(Mods.glbOutside(glb({asset:{version:'2.0',generator:'x'.repeat(200)}}).subarray(0,60)),/cut short/);
  let deep='1';for(let i=0;i<200000;i++)deep='['+deep+']';const j=Buffer.from('{"asset":{},"x":'+deep+',"images":[{"uri":"http://example.invalid/a"}]}'),h=Buffer.alloc(20);h.writeUInt32LE(0x46546C67,0);h.writeUInt32LE(2,4);h.writeUInt32LE(20+j.length,8);h.writeUInt32LE(j.length,12);h.writeUInt32LE(0x4E4F534A,16);
  const r=Mods.glbOutside(Buffer.concat([h,j]));assert.ok(typeof r==='string'&&r.length>0,'nested 200,000 deep: refused, not a crash: '+r);});
ok('our own models carry everything inside themselves',()=>{const dir=path.join(ROOT,'edefence/models');for(const f of fs.readdirSync(dir).filter(f=>/\.glb$/.test(f)))assert.strictEqual(Mods.glbOutside(fs.readFileSync(path.join(dir,f))),null,f);});
{const bad=glb({asset:{version:'2.0'},images:[{uri:'http://example.invalid/pixel.png'}]}),good=glb({asset:{version:'2.0'},images:[{uri:DOT}]});
  const m=await Mods.collect([fakeFile('ed-kestrel.glb','m/ed-kestrel.glb',bad),fakeFile('ufo-mote.glb','m/ufo-mote.glb',good),fakeFile('notes.glb','m/notes.glb',Buffer.from('hello, not a model at all'))]);
  ok('the mod reader leaves such a model out and says so in the mod\'s change list',()=>{assert.deepStrictEqual([...m.models.keys()],['ufo-mote']);assert.strictEqual(m.refused.length,2);
    const lines=Mods.apply(base,m).lines;assert.ok(lines.some(l=>/^Model not used: ed-kestrel\.glb: it asks for a file outside itself/.test(l)&&/never fetches/.test(l)),lines.join(' | '));
    assert.ok(lines.some(l=>/^Model not used: notes\.glb: it is not a \.glb model file/.test(l)));assert.ok(lines.includes('Model: ufo-mote.glb'));
    const st={v:{},get(k,f){return k in this.v?this.v[k]:f;},set(k,x){this.v[k]=x;}};Mods.keep(st,m);assert.deepStrictEqual(st.v.mod.models,['ufo-mote'],'and it is not kept as one of the mod\'s models');});}
ok('the loader for a mod\'s models opens the picked file and data: only',()=>{const mods=[],T={LoadingManager:function(){this.setURLModifier=f=>{mods.push(f);};}};Mods.manager(T);const f=mods[0];
  assert.strictEqual(f('blob:http://127.0.0.1/abc'),'blob:http://127.0.0.1/abc');assert.strictEqual(f(DOT),DOT);
  for(const u of ['http://example.invalid/a.png','https://example.invalid/a.bin','//example.invalid/a','models/a.png','/a.png','file:///etc/hosts'])assert.throws(()=>f(u),/may not fetch anything/,u);});

/* two interceptors at one UFO */
const pair=()=>{const {S,u}=scenario();u.ends=S.t+1e6;u.path[1].stay=1e6;const [a,b]=S.crafts;assert.ok(Sim.launch(S,rules,a.uid,u.uid).ok&&Sim.launch(S,rules,b.uid,u.uid).ok);
  let ev=[];for(let i=0;i<400&&!ev.some(e=>e.kind==='contact');i++)ev=Sim.step(S,rules,1);assert.ok(ev.some(e=>e.kind==='contact'&&e.craft===a.uid),'the first makes contact');return {S,u,a,b};};
const run=(S,hours)=>{for(let i=0;i<hours*12;i++)Sim.step(S,rules,5);};
ok('two craft sent at one UFO, the first breaks off: the second goes on after it, and is never left engaged for good',()=>{const {S,u,a,b}=pair();
  Sim.resolve(S,rules,a.uid,{outcome:'broke',hp:50});assert.strictEqual(a.status,'returning');assert.strictEqual(b.status,'out','following it again');assert.strictEqual(b.target,u.uid);
  const ev=Sim.step(S,rules,1);assert.ok(ev.some(e=>e.kind==='contact'&&e.craft===b.uid),'and it makes contact in its turn');
  run(S,24*17);assert.deepStrictEqual(S.crafts.map(c=>c.status),['ready','ready','ready'],'left alone for days, both are home');});
ok('the UFO gets away from the first, or is shot down by it: the second heads home',()=>{for(const outcome of ['escaped','down']){const {S,a,b}=pair();
    const ev=Sim.resolve(S,rules,a.uid,{outcome,hp:50,at:{lat:-31,lon:150}});assert.strictEqual(b.status,'returning',outcome);assert.strictEqual(b.target,null);assert.ok(ev.some(e=>e.kind==='home'&&e.craft===b.uid),outcome);
    run(S,48);assert.strictEqual(b.status,'ready',outcome);}});
ok('the first is lost: the second still goes in',()=>{const {S,u,a,b}=pair();Sim.resolve(S,rules,a.uid,{outcome:'lost',hp:0});assert.strictEqual(a.status,'lost');assert.strictEqual(b.status,'out');assert.strictEqual(b.target,u.uid);});
ok('a UFO that finishes its mission while a craft is left engaged sends it home; settle does the same by hand',()=>{const {S,u,a,b}=pair();u.ends=S.t;Sim.step(S,rules,5);
    assert.ok(!S.ufos.includes(u));for(const c of [a,b]){assert.notStrictEqual(c.status,'engaged');assert.strictEqual(c.target,null);}
  const P=pair();P.S.ufos.length=0;assert.strictEqual(Sim.settle(P.S),2);assert.deepStrictEqual([P.a.status,P.b.status],['returning','returning']);
  const Q=pair();assert.strictEqual(Sim.settle(Q.S),2);assert.deepStrictEqual([Q.a.status,Q.b.status],['out','out']);});
ok('an engaged craft can be recalled',()=>{const {S,b}=pair();Sim.recall(S,b.uid);assert.strictEqual(b.status,'returning');assert.strictEqual(b.target,null);});

/* a kept game carried on under other rules */
const MODG='ufos:\n  - id: gleaner\n    extends: warden\n    name: "Gleaner"\nmissions:\n  - id: gleaning\n    ufo: gleaner\n    perMonth: 40\ncrafts:\n  - id: hawk\n    extends: kestrel\n    name: "Hawk"\n    short: "Hawk"\nbases:\n  - id: southern-cross\n    crafts: ["hawk", "kestrel"]\n';
const modded=()=>{const r=Mods.apply(base,{yaml:[{name:'m.yaml',text:MODG}]});assert.deepStrictEqual(r.problems,[]);const S=Sim.create(r.rules,{base:'southern-cross',seed:5});
  const g=Sim.spawn(S,r.rules,r.rules.missions.find(m=>m.id==='gleaning')),w=Sim.spawn(S,r.rules,r.rules.missions.find(m=>m.id==='survey'));
  for(const u of [g,w])Object.assign(u,{lat:-31,lon:150,detected:true,seen:true,ends:S.t+1e6});
  assert.ok(Sim.launch(S,r.rules,S.crafts[0].uid,g.uid).ok);assert.ok(Sim.launch(S,r.rules,S.crafts[1].uid,g.uid).ok);return {S:JSON.parse(JSON.stringify(S)),g,w,rules:r.rules};};
ok('a game kept under a mod and carried on without it: nothing throws, whatever the rules lack',()=>{const {S,g}=modded();assert.deepStrictEqual(S.crafts.map(c=>c.type),['hawk','kestrel']);
  assert.ok(S.ufos.some(u=>u.type==='gleaner'));const ev=[];for(let i=0;i<600;i++)ev.push(...Sim.step(S,rules,5));   /* not fitted first: the look-ups themselves must hold */
  assert.ok(!S.ufos.some(u=>u.type==='gleaner'),'the UFO of a type these rules lack is gone');assert.ok(ev.some(e=>e.kind==='left'&&e.ufo===g.uid&&e.cost===0),'and cost nothing');
  assert.strictEqual(S.crafts[1].target,null);assert.notStrictEqual(S.crafts[1].status,'out');
  const S2=modded().S;S2.ufos.push({uid:999,type:'warden',detected:true,lat:-31,lon:150,path:[{lat:-31,lon:150},{lat:-31,lon:150,stay:9}],wp:0,wait:0,ends:1e9,trail:[]});S2.crafts[0].status='ready';
  const l=Sim.launch(S2,rules,S2.crafts[0].uid,999);assert.strictEqual(l.ok,false);assert.match(l.why,/not in the rules in use/);
  S2.crafts[0].status='engaged';S2.crafts[0].target=999;assert.doesNotThrow(()=>Sim.resolve(S2,rules,S2.crafts[0].uid,{outcome:'lost',hp:0}));
  const S3=modded().S;S3.crafts[1].status='engaged';assert.doesNotThrow(()=>Sim.resolve(S3,rules,S3.crafts[1].uid,{outcome:'down',hp:10}),'a UFO type the rules lack, shot down');assert.ok(!S3.ufos.some(u=>u.type==='gleaner'));});
ok('Continue fits the kept game to the rules: what they lack is left out, and said shortly',()=>{const {S,w}=modded(),f=Sim.fit(S,rules);assert.strictEqual(f.ok,true);assert.strictEqual(f.ufos,1);assert.strictEqual(f.crafts,1);
  assert.strictEqual(f.text,'The rules in use do not have 1 UFO and 1 craft from the kept game: left out.');assert.deepStrictEqual(S.crafts.map(c=>c.type),['kestrel']);assert.deepStrictEqual(S.ufos.map(u=>u.uid),[w.uid]);
  assert.strictEqual(S.crafts[0].status,'returning','its target was the UFO left out: it comes home');assert.strictEqual(S.crafts[0].target,null);
  for(let i=0;i<300;i++)Sim.step(S,rules,5);
  const same=modded(),g=Sim.fit(same.S,same.rules);assert.deepStrictEqual([g.ok,g.ufos,g.crafts,g.text],[true,0,0,''],'under its own rules nothing is left out');
  const eng=modded();eng.S.crafts[0].status='engaged';Sim.fit(eng.S,eng.rules);assert.strictEqual(eng.S.crafts[0].status,'out','a craft kept in the middle of a fight follows its UFO again');
  for(const junk of [null,7,'x',{},{crafts:[],ufos:[]},{crafts:'no',ufos:[],base:{lat:0,lon:0},t:0,start:0}]){const r=Sim.fit(junk,rules);assert.strictEqual(r.ok,false);assert.match(r.why,/cannot be read/);}
  const thin={crafts:[{uid:1,type:'kestrel',lat:0,lon:0,status:'ready'},null,{type:'kestrel'}],ufos:[7,{uid:2,type:'mote',lat:1,lon:1,path:null,wp:0}],base:{lat:0,lon:0},t:0,start:0};
  assert.strictEqual(Sim.fit(thin,rules).ok,true);assert.strictEqual(thin.crafts.length,1);assert.doesNotThrow(()=>{for(let i=0;i<50;i++)Sim.step(thin,rules,5);});});

/* mods that would freeze or bloat the game */
const timed=f=>{const t0=Date.now();f();return Date.now()-t0;};
ok('a line with a very long run of spaces in the middle is read at once',()=>{const Y=global.RabYaml;let r;
  assert.ok(timed(()=>{r=Y.parse('a: 1'+' '.repeat(1<<20)+'b\nc: 2   \n');})<1500);assert.strictEqual(r.c,2);assert.ok(/^1 +b$/.test(r.a));
  assert.ok(timed(()=>{assert.throws(()=>Y.parse(' '.repeat(1<<20)+'x'),/line 1/);})<1500);
  assert.deepStrictEqual(Y.parse('a: 1   \nb:\t\n  - 2\t \n'),{a:1,b:[2]},'spaces and tabs at a line\'s end are still dropped');
  /* a name every object already has, in a YAML ruleset: read as the map editor's files need it read (tests/editor.js), and nothing of it reaches the rules or any other object */
  const y=Mods.apply(base,{yaml:[{name:'m.yaml',text:'game:\n  __proto__:\n    polluted: 1\n    escapePenalty: 9\ncrafts:\n  - id: kestrel\n    __proto__:\n      polluted: 1\n      hp: 999\n'}]});
  assert.strictEqual(({}).polluted,undefined);assert.strictEqual(y.rules.game.polluted,undefined);assert.strictEqual(y.rules.game.escapePenalty,rules.game.escapePenalty);assert.strictEqual(y.rules.crafts[0].hp,rules.crafts[0].hp);assert.strictEqual(y.rules.crafts[0].polluted,undefined);});
ok('a mod of forty thousand entries is laid over ours quickly',()=>{const text='crafts:\n'+Array.from({length:40000},(_,i)=>'  - id: c'+i+'\n    hp: 5\n').join('');let r;
  const ms=timed(()=>{r=Mods.apply(base,{yaml:[{name:'m',text}]});});assert.strictEqual(r.rules.crafts.length,40002);assert.strictEqual(r.lines.length,40000);assert.ok(ms<4000,'took '+ms+' ms');
  const L=R.layer({crafts:[{id:'a',hp:1},{id:'b',hp:2},{id:'a',hp:3}]},{delete:{crafts:['a']},crafts:[{id:'b',hp:5},{id:'c',extends:'b'},{id:'b',delete:true},{id:'d',extends:'b'},{id:5,hp:1},{id:'5',hp:2}]},'m');
  assert.deepStrictEqual(L.rules.crafts,[{id:'a',hp:3},{id:'c',hp:5},{id:'d'},{id:'5',hp:2}],'by id, in order, as before');assert.ok(L.problems.some(p=>/"d" extends "b", which is not there/.test(p)));});
ok('a mod\'s words never reach into our tables: size "constructor", ids and settings named like an object\'s own parts',()=>{
  const r=Mods.apply(base,{yaml:[{name:'m.yaml',text:'ufos:\n  - id: odd\n    name: "Odd"\n    size: constructor\n  - id: toString\n    name: "T"\n  - id: constructor\n    extends: mote\ncraftWeapons:\n  - id: hasOwnProperty\n    kind: missile\nvalueOf:\n  a: 1\n'}]});
  const u=r.rules.ufos.find(x=>x.id==='odd');assert.deepStrictEqual([u.size,u.radius,u.model,u.wreck],['small',6,'ufo-mote','ufo-mote-wreck']);
  for(const id of ['toString','constructor'])assert.ok(!r.rules.ufos.some(x=>x.id===id),id);assert.ok(!r.rules.craftWeapons.some(x=>x.id==='hasOwnProperty'));
  assert.strictEqual(r.problems.filter(p=>/cannot be used as an id/.test(p)).length,3);assert.ok(r.problems.some(p=>/"valueOf" cannot be used as a setting/.test(p)));
  const j=Mods.apply(base,{yaml:[{name:'m.json',text:'{"__proto__":{"polluted":1},"game":{"__proto__":{"polluted":1},"constructor":{"prototype":{"polluted":1}}},"crafts":[{"id":"kestrel","__proto__":{"polluted":1}},{"id":"__proto__","hp":1}]}'}]});
  assert.strictEqual(({}).polluted,undefined);assert.strictEqual(j.rules.game.polluted,undefined);assert.strictEqual(j.rules.crafts[0].polluted,undefined);assert.ok(!j.rules.crafts.some(c=>c.id==='__proto__'));
  assert.strictEqual(R.own(R.SIZES,'small'),true);for(const k of ['constructor','__proto__','toString',null,undefined,{}])assert.strictEqual(R.own(R.SIZES,k),false);});
ok('a mod nested thousands deep is refused in plain words and the rules stay ours',()=>{for(const depth of [5000,150000]){const text='{"game":'+'{"a":'.repeat(depth)+'1'+'}'.repeat(depth)+',"crafts":[{"id":"kestrel","hp":999}]}';let r;
    assert.doesNotThrow(()=>{r=Mods.apply(base,{yaml:[{name:'deep.json',text}]});},'depth '+depth);
    if(r.refused){assert.match(r.refused,/nested too deep to read/);assert.deepStrictEqual(r.rules,rules,'exactly our rules');assert.deepStrictEqual(r.lines,[]);assert.ok(r.problems.includes(r.refused));}
    else assert.ok(r.problems.some(p=>/nested too deep to read/.test(p)),'or the file itself was left out, in the same words');
    assert.strictEqual(r.rules.crafts.find(c=>c.id==='kestrel').hp,rules.crafts.find(c=>c.id==='kestrel').hp,'half a mod is never applied');}
  let s='';for(let i=0;i<60000;i++)s+='[';assert.throws(()=>R.parse('a: '+s,'deep.yaml'),/deep\.yaml: /);});
ok('a mission asking for thousands of flights a month flies the most allowed, and the kept game stays small',()=>{
  const r=Mods.apply(base,{yaml:[{name:'m',text:'missions:\n  - id: flood\n    name: "Flood"\n    ufo: mote\n    perMonth: 10000\n    waypoints: 50\n    duration: 10000\n'}]});
  assert.strictEqual(r.rules.missions.find(m=>m.id==='flood').perMonth,R.MAX_PER_MONTH);assert.ok(r.problems.some(p=>/Flood asks for 10000 flights a month; the most is 60/.test(p)),r.problems.join('|'));
  const many=Mods.apply(base,{yaml:[{name:'m',text:'missions:\n'+Array.from({length:400},(_,i)=>'  - id: f'+i+'\n    ufo: mote\n    perMonth: 60\n    waypoints: 50\n    duration: 10000\n').join('')}]});
  const S=Sim.create(many.rules,{seed:3});for(let i=0;i<288*40;i++)Sim.step(S,many.rules,5);
  assert.ok(S.ufos.length<=R.MAX_UFOS,'UFOs in the sky: '+S.ufos.length);assert.ok(S.month.lines.length<=200);const kb=JSON.stringify(S).length/1024;assert.ok(kb<1500,'kept game '+Math.round(kb)+' kB');});
/* ---------- our pictures, the campaign's end, the UFOs met ---------- */
const Art=require('../edefence/art.js');
ok('every picture we name is in edefence/art, and named so a mod can stand in for it',()=>{for(const f of Object.values(Art.FILES)){const p=path.join(ROOT,'edefence/art',f);assert.ok(fs.existsSync(p),f);assert.ok(fs.statSync(p).size<300000,f);assert.ok(Art.isPicture(fs.readFileSync(p).subarray(0,12)),f);}
  assert.strictEqual(Object.keys(Art.FILES).length,30);for(const b of rules.bases)assert.ok(Art.FILES['base-'+b.id],b.id);for(const x of rules.crafts.concat(rules.ufos))assert.ok(Art.FILES['concept-'+x.id],x.id);
  assert.strictEqual(Art.key('edefence-E1-title.jpg'),'title');assert.strictEqual(Art.key('art/Title.PNG'),'title');assert.strictEqual(Art.key('edefence-concept-gleaner.webp'),'concept-gleaner');assert.strictEqual(Art.key('E30-pilot-02.jpg'),'pilot-02');
  assert.strictEqual(Art.url('title',null,'x/'),'x/art/edefence-E1-title.jpg');assert.strictEqual(Art.url('title',new Map([['title','blob:1']]),'x/'),'blob:1');assert.strictEqual(Art.url('constructor',null,''),null);
  assert.deepStrictEqual(['down','escaped','lost','broke'].map(Art.outcome),['target-down','got-away','pilot-down','got-away']);});
ok('radar meeting a UFO opens its file, and a kept game from before has its UFOs met worked out',()=>{const S=Sim.create(rules,{seed:5});assert.deepStrictEqual(S.met,[]);
  for(let i=0;i<5000&&!S.met.length;i++)for(const e of Sim.step(S,rules,60))if(e.kind==='detected')assert.ok(S.met.includes(e.type));assert.ok(S.met.length>0);
  const old=JSON.parse(JSON.stringify(S));delete old.met;old.sites=[{uid:99,ufo:'harrow',lat:0,lon:0}];assert.ok(Sim.fit(old,rules).ok);assert.ok(old.met.includes('harrow'));});
ok('the campaign: won after its months with the score held, lost under loseAt, lost with every interceptor gone',()=>{
  assert.strictEqual(rules.game.months,12);assert.strictEqual(rules.game.winAt,0);assert.strictEqual(rules.game.loseAt,-1000);
  const run=(S,r)=>{let ev=null;for(let i=0;i<24*31*14&&!S.over;i++)for(const e of Sim.step(S,r,60))if(e.kind==='campaign')ev=e;return ev;};
  const quiet=Mods.apply(base,{yaml:[{name:'q',text:'missions:\n'+rules.missions.map(m=>'  - id: '+m.id+'\n    delete: true\n').join('')}]}).rules;
  let S=Sim.create(quiet,{seed:2});let e=run(S,quiet);assert.ok(e&&e.won&&S.over.won,'won: '+JSON.stringify(S.over));assert.strictEqual(S.history.length,12);
  assert.deepStrictEqual(Sim.step(S,quiet,600),[]);const t=S.t;Sim.step(S,quiet,600);assert.strictEqual(S.t,t,'nothing more happens once it is over');
  S=Sim.create(quiet,{seed:2});S.total=-1500;e=run(S,quiet);assert.ok(e&&!e.won&&/-1000/.test(e.why));assert.strictEqual(S.history.length,1);
  S=Sim.create(rules,{seed:4});const u=Sim.spawn(S,rules,rules.missions[0]);u.detected=true;const ks=S.crafts.filter(c=>c.type==='kestrel');
  for(const c of ks){c.status='engaged';c.target=u.uid;}const a=Sim.resolve(S,rules,ks[0].uid,{outcome:'lost',hp:0});assert.ok(!a.some(x=>x.kind==='campaign'));assert.strictEqual(S.over,null);
  const b=Sim.resolve(S,rules,ks[1].uid,{outcome:'lost',hp:0});assert.ok(b.some(x=>x.kind==='campaign'&&!x.won));assert.ok(/interceptor/.test(S.over.why));
  const months0=R.build([{name:'o',rules:base},{name:'m',rules:{game:{months:0}}}]).rules;assert.strictEqual(months0.game.months,0);});
(async()=>{const jpg=fs.readFileSync(path.join(ROOT,'edefence/art/edefence-E9-won.jpg'));
  const m=await Mods.collect([fakeFile('title.jpg','m/title.jpg',jpg),fakeFile('concept-gleaner.png','m/concept-gleaner.png',Buffer.from('<svg onload=alert(1)> not a picture')),fakeFile('base-nowhere.jpg','m/base-nowhere.jpg',jpg)]);
  ok('a mod\'s picture is taken by its name, one that is not a picture is refused, and the list says which are used',()=>{assert.deepStrictEqual([...m.pictures.keys()],['base-nowhere','title']);
    assert.ok(m.refused.some(r=>/Picture not used: concept-gleaner\.png/.test(r)));const a=Mods.apply(base,m);assert.ok(a.lines.includes('Picture: title'));assert.ok(a.lines.includes('Picture, not used: base-nowhere'));
    const store={v:{},get(k,d){return k in this.v?this.v[k]:d;},set(k,x){this.v[k]=x;}};Mods.keep(store,m);assert.deepStrictEqual(Mods.kept(store).missingPictures,['base-nowhere','title']);});
  console.log('edefence: '+n+' checks passed');})();
})();
