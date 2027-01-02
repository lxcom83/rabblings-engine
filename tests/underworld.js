/* Underworld module tests: node tests/underworld.js
   Uses only hand-made data, never game files. Give a game folder to test against your own copy as well:
   node tests/underworld.js <folder with DATA, CRIT, SOUND and the EXE> uw1|uw2 */
'use strict';
const fs=require('fs'),path=require('path'),root=path.join(__dirname,'..'),UW=require('../underworld/uw.js'),W=require('../underworld/world.js'),RU=require('../underworld/rules.js'),{talk}=require('../underworld/conv.js'),{Game}=require('../underworld/game.js'),Y=require('../mod/yaml.js'),{openIso}=require('../import/iso.js');
let n=0,bad=0;const ok=(c,m)=>{n++;if(!c){bad++;console.log('FAIL: '+m);}};
const u16=v=>[v&255,v>>8&255],u32=v=>[v&255,v>>8&255,v>>16&255,v>>>24&255];
const rules=(g,mods)=>RU.load(RU.FILES.map(f=>[f+'.yaml',fs.readFileSync(path.join(root,'rulesets/underworld',g,f+'.yaml'),'utf8')]).concat(mods||[]),Y.parse,g);

/* pictures: a run of three words, then five of the same */
{const words=[3,1,2,3, 5,7],b=[];for(let i=0;i<words.length;i+=2)b.push(words[i]<<4|(words[i+1]||0));/* starts with a repeat count of 1 = skip */
 const w2=[1,...words],c=[];for(let i=0;i<w2.length;i+=2)c.push(w2[i]<<4|(w2[i+1]||0));ok(Array.from(UW.rle(Uint8Array.from(c),0,w2.length,4,8)).join()==='1,2,3,7,7,7,7,7','run-length picture');}
/* packing: eight plain bytes come back as they were */
ok(Array.from(UW.unpack(Uint8Array.from([0,0,0,0,255,1,2,3,4,5,6,7,8]))).join()==='1,2,3,4,5,6,7,8','UW2 packing, plain bytes');

/* rulesets: both load, mods change only what they name, wrong ones are refused */
for(const g of ['uw1','uw2']){const R=rules(g);ok(!R.notes.length,g+' ruleset has no loose ends: '+R.notes.join('; '));ok(R.objects.length>380&&R.creatures.length>50&&R.spells.length>60,g+' ruleset is whole');
 ok(R.spells.every(s=>!s.runes||[...s.runes].every(r=>RU.RUNES.includes(r))),g+' spells use real runes');const seen=new Set();ok(R.spells.every(s=>!s.runes||(!seen.has(s.runes)&&seen.add(s.runes))),g+' no two spells share runes');}
{const R=rules('uw1',[['m.yaml','format: "rabblings-ruleset"\nversion: 1\ngame: "uw1"\nweapons:\n  - id: "dagger"\n    slash: 50\n']]);ok(R.weapon.get(3).slash===50&&R.weapon.get(3).stab===5,'a mod changes one field and leaves the rest');
 const S=rules('uw1',[['m.yaml','format: "rabblings-ruleset"\ngame: "uw2"\nweapons:\n  - id: "dagger"\n    slash: 50\n']]);ok(S.weapon.get(3).slash===4&&S.notes.length===1,'a mod for the other game is left out');
 let e='';try{rules('uw1',[['x.yaml','weapons:\n  - id: "dagger"\n']]);}catch(x){e=x.message;}ok(/x\.yaml/.test(e),'a file that is no ruleset is named in the error');}

/* a hand-made level: a room of 6 x 6, a step, a slope, a diagonal and a pit */
function level(){const tiles=[];for(let i=0;i<4096;i++)tiles.push({type:0,floor:15,light:0,ftex:0,wtex:0,first:0,door:0,nomagic:0});const T=(x,y,t,f)=>Object.assign(tiles[y*64+x],{type:t,floor:f});
 for(let y=10;y<16;y++)for(let x=10;x<16;x++)T(x,y,1,8);T(12,15,1,9);T(13,15,1,10);T(10,10,4,8);T(15,12,1,2);T(16,13,8,8);T(17,13,1,9);
 const things=[];for(let i=0;i<1024;i++)things.push({i,id:0,flags:0,enchant:0,doordir:0,invis:0,isq:0,tex:0,z:0,heading:0,x:3,y:3,quality:40,next:0,owner:0,link:0});
 return {tiles,things,no:0,tex:{walls:new Array(48).fill(0),floors:new Array(10).fill(0),doors:[0,0,0,0,0,0],ceil:0}};}
{const w=new W.World(level());ok(w.stand(11.5,11.5,2,.17,.75,.32)===2,'stands on the floor');ok(w.stand(9.9,11.5,2,.17,.75,.32)===null,'not in a wall');ok(w.stand(10.2,10.2,2,.05,.75,.32)===null&&w.stand(10.8,10.8,2,.05,.75,.32)===2,'diagonal wall');
 ok(w.stand(12.5,15.5,2,.17,.75,.32)!==null&&w.stand(13.5,15.5,2,.17,.75,.32)===null,'climbs one step, not two');const p={x:15.5,y:13.5,z:2};w.move(p,1.6,0,.17,.75,.32);ok(p.x>17&&Math.abs(p.floor-2.25)<.01,'walks up a slope: '+p.x+' '+p.floor);
 const f=w.faces();ok(f.length>60&&f.every(q=>q.p.length===4&&q.p.flat().every(isFinite)),'every face is whole');}

/* a hand-made game around it */
function fake(uw2){return {uw2:!!uw2,level:n=>n<2?Object.assign(level(),{no:n}):null,hasLevel:n=>n<2,terrainF:()=>0,terrainW:()=>0,text:{get:(b,i)=>b===4?'a_thing '+i:b+':'+i,block:()=>[]},conv:n=>n===5?{code:CODE,strings:1,vars:4,imports:[{name:'babl_menu',id:0,func:true},{name:'npc_attitude',id:1,func:false}]}:null,files:new Map()};}
/* say 7; menu of strings 8 and 9; set attitude to the answer; end */
const CODE=Uint16Array.from([0x16,7,0x27, 0x16,2,0x16,8,0x20, 0x16,3,0x16,9,0x20, 0x16,4,0x16,0,0x20, 0x16,2,0x16,0,0x14,0,0x18,0x18, 0x16,1,0x24,0x20, 0x26]);
function game(setup){const G=fake(),g=new Game(G,rules('uw1'),{msg:m=>g.log.push(m)});g.log=[];g.R=Object.assign({},g.R,{start:{level:0,square:[11,12],facing:90}});if(setup)setup(G);g.newPlayer({cls:'fighter',name:'Test'});return g;}
{const g=game(),P=g.P;for(let i=0;i<60;i++)g.step(1/30,{fwd:1,walk:true});ok(P.x>13&&Math.abs(P.y-12.5)<.01,'walks east');for(let i=0;i<200;i++)g.step(1/30,{fwd:1,walk:true});ok(P.z===2&&P.x<15.2,'stops at the ledge when walking: '+P.x);for(let i=0;i<60;i++)g.step(1/30,{fwd:1,run:true});ok(P.z<1&&P.hp<P.maxhp,'running goes over it, and the fall hurts: '+P.z);}
{const g=game(),P=g.P,k=g.make(256);k.owner=9;g.give(k);const d=g.make(320),l=g.make(271);d.heading=0;l.flags=1;l.link=512+9;d.kids=[l];g.put(d,13.45,12.45,2);
 ok(g.door(d)&&d.id===328&&!(l.flags&1),'the right key opens a locked door');const s=g.save();ok(JSON.parse(s).L[0].l.length>0,'the save holds the change');g.restore(s);ok(g.save()===s||JSON.stringify(JSON.parse(g.save()).L)===JSON.stringify(JSON.parse(s).L),'a save comes back the same');ok(g.P.pack[0].id===256&&g.P.pack[0].owner===9,'the key is still in the pack');}
{const g=game(),P=g.P,T=g.L.things,tr=T[600],tp=T[601];Object.assign(tr,{id:416,flags:2,quality:12,owner:12,link:601,isq:0,z:64});Object.assign(tp,{id:385,quality:14,owner:14,z:2});g.L.tiles[12*64+12].list.push(tr);for(let i=0;i<40&&g.no===0;i++)g.step(1/30,{fwd:1});ok(g.no===1&&Math.floor(P.x)===14&&Math.floor(P.y)===14,'a step trigger sets off a teleport to the next level');}
{const g=game(),n=g.spawn(67,13,12.5,1);n.npc.whoami=5;g.talkTo(n);let v=g.talkStep();ok(v.say==='1:7','the script speaks: '+JSON.stringify(v));v=g.talkStep();ok(v.menu&&v.menu.length===2,'and offers two answers');v=g.talkStep(1);ok(v.said==='1:9','the second is chosen');g.talkStep();ok(!g.conv&&n.npc.attitude===2,'and changes the mood');}
{const g=game(),P=g.P;P.level=10;P.maxmana=P.mana=60;P.skills.casting=30;P.runes=['I','M','B'];P.shelf=['I','B','M'];P.hp=5;g.cast();ok(P.hp>5&&P.mana===54,'In Bet Mani heals for six mana');const n=g.spawn(67,13,12.5,0);P.yaw=Math.PI/2;g.effect(g.R.spellId.get('fireball'),{});for(let i=0;i<40;i++)g.stepShots(1/30);ok(n.act==='dying','a fireball fells a rat');}

/* a small CD image */
(async()=>{const S=2048,d=new Uint8Array(S*22),put=(o,b)=>d.set(b,o),rec=(name,lba,size,dir)=>{const nm=[...name].map(c=>c.charCodeAt(0)),l=33+nm.length+(nm.length%2?0:1),r=new Uint8Array(l);r[0]=l;r.set(u32(lba),2);r.set(u32(size),10);r[25]=dir?2:0;r[32]=nm.length;r.set(nm,33);return r;};
 put(16*S,[1,...'CD001'].map(c=>typeof c==='string'?c.charCodeAt(0):c));put(16*S+156,rec('\0',18,S,true));let o=18*S;for(const r of [rec('\0',18,S,true),rec('\x01',18,S,true),rec('UW',19,S,true)]){put(o,r);o+=r.length;}o=19*S;for(const r of [rec('\0',19,S,true),rec('\x01',18,S,true),rec('A.TXT;1',20,5,false)]){put(o,r);o+=r.length;}put(20*S,[...'hello'].map(c=>c.charCodeAt(0)));
 const iso=await openIso(new Blob([d]));ok(String.fromCharCode(...await iso.get('uw/a.txt'))==='hello','reads a file in a folder on a CD image');
 const [dir,which]=process.argv.slice(2);if(dir){const files=new Map();for(const s of ['DATA','CRIT','SOUND'])for(const f of fs.readdirSync(path.join(dir,s)))files.set(s+'/'+f.toUpperCase(),new Uint8Array(fs.readFileSync(path.join(dir,s,f))));const e=which==='uw2'?'UW2.EXE':'UW.EXE';files.set(e,new Uint8Array(fs.readFileSync(path.join(dir,e))));
  const G=UW.openGame(files,which==='uw2'),R=rules(which);let miss=0,lv=0,end=0;for(let i=0;i<64;i++){const c=G.crit.get(i);if(!c)continue;for(const a of ['idle','walk','ready','attack1','die'])for(let v=0;v<8;v++)for(const f of c.anim(a,v))if(!c.frame(f))miss++;}ok(!miss,'every creature picture reads');
  for(let i=0;i<G.levels;i++){const L=G.level(i);if(!L)continue;lv++;ok(new W.World(L).faces().length>10,'level '+(i+1)+' builds');}ok(lv===(which==='uw2'?33:9)||lv>8,'levels: '+lv);
  for(let k=0;k<G.convCount;k++){if(!G.conv(k))continue;for(let r=0;r<3;r++){const h={globals:()=>null,getVar:n=>/name$/.test(n)?'Avatar':1,setVar(){},keep(){end++;},female:()=>false,offered:()=>[],handle:()=>1,giveToNpc:()=>0,offer:()=>0,demand:()=>0,judge:()=>'',count:()=>1,log:m=>ok(false,m),call:()=>0};const it=talk(G,k,h);let x=it.next(),q=0;while(!x.done&&q++<400)x=it.next(x.value.menu?Math.floor(Math.random()*x.value.menu.length):x.value.ask?'hello':undefined);}}ok(end>90,'talks run to their end: '+end);
  const g=new Game(G,R,{});g.newPlayer({cls:'mage'});g.P.easy=true;for(let i=0;i<9000;i++){if(i%90===0)g.P.yaw+=(Math.random()-.5)*3;g.step(1/30,{fwd:1,run:i%200<90,jump:i%77===0});if(g.P.dead){g.P.dead=false;g.P.hp=30;}}ok(isFinite(g.P.x)&&g.tile(g.P.x,g.P.y).type>0,'five minutes of wandering stays in the level');}
 
/* Step 2 mods: the shared loader lays them over the game's files; an older mod file's header never replaces the game's own */
{const MODS=require('../mod/mods.js');const base={};for(const f of RU.FILES)base[f+'.yaml']=Y.parse(fs.readFileSync(path.join(root,'rulesets/underworld/uw2',f+'.yaml'),'utf8'));
 const list=[{name:'old',meta:null,yaml:{'equipment.yaml':{format:'rabblings-ruleset',version:1,game:'uw1',weapons:[{id:'dagger',slash:9}]}}},
             {name:'plain',meta:null,yaml:{'equipment.yaml':{format:'rabblings-ruleset',version:1,weapons:[{id:'dagger',slash:7}]}}},
             {name:'other',meta:{game:'uw1'},yaml:{'equipment.yaml':{weapons:[{id:'dagger',slash:3}]}}}];
 const F=RU.forGame(list,'uw2'),A=MODS.apply(base,F.mods);let R=null;try{R=RU.load(Object.entries(A.rules),d=>d,'uw2');}catch(e){}
 ok(R&&R.weapons.find(w=>w.id==='dagger').slash===7,'mods for the other game are left out; an older header does not break the game');
 ok(F.notes.length===1&&/left out/.test(F.notes[0]),'a mod file for the other game is named in the notes');}

/* a thing still in the air when the game is saved or the level changes comes down and is kept */
{const count=g=>{let n=0;for(const L of g.levels.values())for(const t of L.tiles)for(const o of t.list)if(o.id===256)n++;return n;};
 const thrown=()=>{const g=game(),k=g.make(256);g.give(k);const it=g.split(k,1);g.shoot({x:g.P.x+.5,y:g.P.y,z:g.P.z+.5,yaw:Math.PI/2,pitch:0,speed:2,power:0,picture:'object',id:it.id,thing:it,grav:4,thrown:true,rad:0});return g;};
 let g=thrown();ok(count(g)===0&&!g.all().some(o=>o.id===256),'a thrown thing is in the air');const s=g.save();ok(count(g)===1&&!g.shots.length,'saving brings a thrown thing down');g.restore(s);ok(count(g)===1,'and the save holds it');
 g=thrown();g.enter(1,11.5,11.5,0);ok(count(g)===1,'changing level keeps a thrown thing on the level it was thrown on');}
/* a trigger that was used up stays used up after loading; a save without that list still loads */
{const g=game(),T=g.L.things;Object.assign(T[600],{id:416,link:0});const lv=g.G.level.bind(g.G);g.G.level=n=>{const l=lv(n);if(l)Object.assign(l.things[600],{id:416,link:601});return l;};
 const s=g.save();g.restore(s);ok(g.L.things[600].link===0,'a used trigger stays used after loading');const o=JSON.parse(s);for(const k in o.L)delete o.L[k].u;g.restore(JSON.stringify(o));ok(g.L.things[600].link===601,'an older save loads');}
/* skills, experience and lessons by the programs' rules */
{const g=game(),P=g.P,ids=g.R.skills.map(x=>x.id);P.str=P.dex=P.int=20;P.skills.sword=0;ok(g.advance('sword')&&P.skills.sword>=1&&P.skills.sword<=2,'a skill rises by 1 or 2');
 P.skills.sword=30;ok(!g.advance('sword')&&P.skills.sword===30,'not past 30');P.str=10;P.skills.axe=21;ok(!g.advance('axe'),'nor once over twice its stat');
 P.xp=0;P.exp=0;P.xpPoints=0;P.level=1;P.points=0;g.gain(499);ok(P.level===1&&P.exp===49,'just short of the second level');g.gain(1);ok(P.level===2&&P.points===1,'the second level at 50, with a skill point');
 g.gain(5);const x0=P.xp;P.level=9;g.gain(100);ok(P.xp-x0===51,'half and one where you are stronger than the place');P.level=2;g.gain(-100);ok(P.xp===x0+51-100&&P.level===2,'experience lost, never a level');
 const old=game();old.P.exp=150;delete old.P.xp;old.P.level=4;old.gain(0);old.gain(10);ok(old.P.xp>=1500&&old.P.level===4,'an older save keeps its experience');ok(ids.length===20,'twenty skills');}
{const {install}=require('../underworld/special.js');class F{};install(F);const mk=(who,id,no)=>{const g=new F(),n={i:7,id:id||100,fx:5,fy:5,npc:{whoami:who,hp:0,attitude:0,goal:5}};Object.assign(g,{G:{uw2:true},no:no||0,P:{quest:{},xclock:[],vars:[],wear:{}},R:{mon:new Map([[100,{hit_points:30,race:1}]])},L:{things:[],tiles:Array.from({length:4096},()=>({list:[]}))},ui:{changed(){},log(){}},npcs:()=>[n],gain(x){this.got=x;},talkTo(k){this.spoke=k;},weapon:()=>g.w0,lift(){},bury(){}});return [g,n];};
 let [g,n]=mk(47);ok(g.fallen(n,false)&&g.P.quest[64]===1&&g.spoke===n,'Mors Gotha speaks, and her fall is known');[g,n]=mk(47,100,16);ok(!g.fallen(n,false)&&!g.P.quest[64],'but not in Killorn Keep');
 [g,n]=mk(138);ok(!g.fallen(n,false)&&n.npc.hp===9,'the castle people do not die');[g,n]=mk(128);ok(!g.fallen(n,false)&&g.got===50&&g.fallen(n,false),'Fissif gives in once');
 [g,n]=mk(145);ok(!g.fallen(n,false)&&n.npc.hp===1,'the Listener lives on');g.w0={id:10};ok(g.fallen(n,false)&&g.w0.id===199&&g.P.quest[11]===1,'until the jewelled dagger');
 [g,n]=mk(99);g.P.arena=[7];ok(g.fallen(n,true)&&g.P.quest[129]===7&&!g.P.arena&&g.P.xclock[14]===7,'a win in the Pits is counted');
 [g,n]=mk(102);const C={npc:n};ok(g.pitTalk(C,[0])===0&&C.arena[0]===7&&g.pitTalk(C,[4])===0,'a challenge waits for the end of the talk');g.P.arena=C.arena;g.P.quest[129]=5;g.fled(false);ok(g.P.quest[129]===0&&n.npc.attitude===1&&g.pitTalk(C,[1])===1&&g.pitTalk(C,[1])===0,'running away costs the record');}
/* a damaged film claiming four thousand million pictures is read at once */
{const C=require('../underworld/cuts.js'),b=new Uint8Array(0xb00+64);b.set([76,80,70,32]);b.set([1,0,255,255,255,255],6);b.set([4,0,4,0],0x14);const t=Date.now(),a=C.readLPF(b);ok(a&&a.frames<10&&Date.now()-t<500,'a damaged film does not hang');}

/* the second game's whole story leans on these (read from UW2.EXE; each once stopped it dead) */
if(dir&&which==='uw2'){const files=new Map();for(const s of ['DATA','CRIT'])for(const f of fs.readdirSync(path.join(dir,s)))files.set(s+'/'+f.toUpperCase(),new Uint8Array(fs.readFileSync(path.join(dir,s,f))));files.set('UW2.EXE',new Uint8Array(fs.readFileSync(path.join(dir,'UW2.EXE'))));
 const G=UW.openGame(files,true),R=rules('uw2'),{Game}=require('../underworld/game.js'),said=[],g=new Game(G,R,{msg:t=>said.push(t)});g.newPlayer({});const P=g.P,who=w=>g.npcs().find(n=>n.npc.whoami===w);P.maxload=9999;
 g.enter(15,27.5,32.5,0);ok(g.talkTo(who(6))===true,'the Bishop speaks, though he has an errand');g.conv=null;
 g.enter(4,28.5,41.5,0);const big=g.L.things[1017],key=g.make(283);g.give(key);ok(big.id===360&&!g.fuse(key)&&!g.gemFaces(),'an untreated key gem does nothing');key.owner=1;P.xclock[1]=5;
 ok(g.fuse(key)&&g.gemFaces()===8&&P.xclock[1]===6&&P.xclock[2]===1&&P.vars[6]===3,'a treated one lights its face, and the fourth moves the story');const six=g.make(286);six.owner=1;g.give(six);g.fuse(six);ok(g.gemFaces()===40,'the Pits and the Tomb change places');
 {const seen=new Set();P.xclock[1]=8;for(let i=0;i<300;i++){g.trap({id:387,quality:54,owner:0,next:0},28,39,null,0);seen.add(P.vars[6]);}ok(!seen.has(3)&&!seen.has(5)&&!seen.has(6)&&seen.has(0)&&seen.has(4),'the gem turns to faces the story has reached and no others');}
 P.xclock[3]=3;g.effect(R.spells.find(s=>s.id==='iron_flesh'),{});ok(P.xclock[3]===3,'Iron Flesh does nothing to wet mud');P.xclock[3]=4;g.effect(R.spells.find(s=>s.id==='iron_flesh'),{});ok(P.xclock[3]===5,'it hardens baked mud');
 g.enter(68,21.5,52.3,0);P.xclock[1]=13;const jar=g.make(278);g.put(jar,21.5,52.8,0);g.broken(jar);ok(P.xclock[3]===6&&P.xclock[1]===14&&P.quest[105]===1,'the air daemon goes into you');
 P.xclock[3]=0;P.hp=30;const jar2=g.make(278);g.put(jar2,21.5,52.8,0);g.broken(jar2);ok(P.hp<=0||P.dead,'without the glaze it kills');P.hp=P.maxhp;P.dead=false;
 const rod=g.make(274);Object.assign(rod,{isq:1,enchant:1,link:576});let c=0;for(let l=8;l<72;l++){if(!G.hasLevel(l))continue;g.enter(l,32.5,32.5,0);const m=g.L.things.find(o=>o&&o.id===53&&o.doordir&&o.tx!==undefined);if(m){g.enter(l,m.tx+.5,m.ty+.5,0);g.use(rod);c++;}}
 {P.wear={head:null,body:g.make(35),hands:g.make(38),legs:g.make(41),feet:g.make(44),shield:g.make(60)};for(const k in P.wear)if(P.wear[k])P.wear[k].quality=63;
  const v=i=>((R.wear.get(i).protection*63)>>6)+1;ok(g.armourAt(0)===v(35)+v(60)&&g.armourAt(1)===v(38)+v(60)&&g.armourAt(2)===v(41)+v(44)&&g.armourAt(3)===0,'each piece of armour guards its own place, the shield body and arms');
  let hurt=0;const foe=g.spawn(64,P.x+1,P.y,0);for(let i=0;i<400;i++){P.hp=P.maxhp=200;P.dead=false;g.strikePlayer(foe,R.mon.get(64),undefined);g.strikePlayer(foe,R.mon.get(64),{to_hit:40,damage:60,chance:100},100);hurt+=P.hp<200;}ok(hurt>0,'blows land on you, armoured');}
 ok(c===8&&P.quest[128]===255&&P.quest[14]===1,'Altara\'s rod breaks the mark in each of the eight worlds');}

/* the second game's scheduled events (scd.js), over a hand-made block */
{const SCD=require('../underworld/scd.js');class F{};SCD.install(F);
 const mk=()=>{const g=new F();const n1={id:80,act:'idle',fx:10.5,fy:10.5,npc:{whoami:7,attitude:1,goal:1,gtarg:0,xhome:10,yhome:10}};
  g.no=2;g.P={x:40,y:40,yaw:0,vars:new Array(256).fill(0),quest:{},xclock:new Array(32).fill(0)};g.R={mon:new Map([[80,{race:2}]])};
  g.L={things:[],tiles:Array.from({length:4096},()=>({type:1,list:[],ftex:0,floor:0}))};g.L.tiles[10*64+10].list.push(n1);
  g.npcs=()=>[n1];g.lift=n=>{for(const t of g.L.tiles){const i=t.list.indexOf(n);if(i>=0)t.list.splice(i,1);}};g.put=(n,x,y)=>{n.fx=x;n.fy=y;g.L.tiles[Math.floor(y)*64+Math.floor(x)].list.push(n);};
  g.w={floorH:()=>0};g.ui={log(){},changed(){},sound(){}};g.G={uw2:true};g.n1=n1;return g;};
 const block=rows=>{const d=new Uint8Array(324+rows.length*16);d[0]=rows.length;rows.forEach((r,i)=>d.set(r,324+i*16));return d;};
 /* at clock 2 on level 3: set who-am-I 7's attitude to 0 and delete the row; at clock 5, any level: variable 4 = 9 */
 let g=mk();g.G.scd={get:b=>b===1?block([[2,0,3,1,8,0,7,0],[5,0,255,0,9,4,0,2,9]]):null};
 g.P.xclock[1]=1;g.scdRun(1);ok(g.n1.npc.attitude===1,'no event before its time');
 g.P.xclock[1]=2;g.scdRun(1);ok(g.n1.npc.attitude===0&&g._scd[1][0]===1,'an event runs at its time and a one-off row is deleted');
 g.P.xclock[1]=5;g.scdRun(1);ok(g.P.vars[4]===9,'a variable is set by a scheduled row');
 ok(g.P.scd&&typeof g.P.scd[1]==='string','changed blocks are kept for the save');
 g=mk();g.no=3;g.G.scd={get:b=>b===1?block([[2,0,3,1,8,0,7,0]]):null};g.P.xclock[1]=2;g.scdRun(1);ok(g.n1.npc.attitude===1,'a row for another level waits');
 /* move people only out of the player's sight unless told otherwise */
 g=mk();g.G.scd={get:b=>b===2?block([[1,0,3,0,2,20,20,0,7,0,0,0]]):null};g.P.xclock[2]=1;g.P.x=20.5;g.P.y=15.5;g.P.yaw=0;g.scdRun(1);
 ok(g.n1.fx===10.5,'a move the player would see does not happen');
 g.P.yaw=Math.PI;g._scd=null;g.P.scd=null;g.scdRun(1);ok(g.n1.fx===20.5&&g.n1.npc.xhome===20,'a move out of sight happens');
 ok(SCD.transform(5,7,5)===0&&SCD.transform(4,7,5)===5&&SCD.transform(3,6,2)===12,'variable operations');}
/* a door kept open in the game's own data is stored three quarters of a square up; its frame stands on the floor, open or shut */
{const {Game}=require('../underworld/game.js'),f=Game&&Game.prototype.doorUp;ok(f&&f({id:334,flags:4,z:120},{floor:12})===24&&f({id:326,flags:4,z:120},{floor:12})===24&&f({id:326,flags:0,z:120},{floor:12})===0&&f({id:334,flags:0,z:96},{floor:12})===0,'an open door\'s frame stands on the floor');}
/* food, rest and the clock (survive.js), and the dream plant */
{const {Game}=require('../underworld/game.js'),R=rules('uw1'),mr=Math.random,said=[];const g=Object.create(Game.prototype);Object.assign(g,{G:{uw2:false,text:{get:()=>''}},R,ui:{msg:t=>said.push(t),changed(){},flash(){},sound(){},ending(){},film(){},shake(){}},no:0,L:{tiles:[]},
  P:{str:20,int:15,hp:10,maxhp:40,mana:0,maxmana:20,skills:{mana:12,swimming:0},hunger:200,unfed:64,fatigue:64,drink:0,poison:3,time:0,spells:[],quest:{},xclock:[],vars:[],pack:[],wear:{},x:5.5,y:5.5,z:0,maxload:200}});g.npcs=()=>[];g.all=()=>[];g.liquid=()=>'';g.load=()=>0;g.died=()=>{};
 const P=g.P;Math.random=()=>.5;g.turn20();ok(P.poison===3&&P.hunger===200,'nothing happens in the first twenty seconds');g.turn20();g.turn20();ok(P.poison===2&&P.hp===7&&P.mana===1,'each minute poison bites and wears off, and mana comes back');
 for(let i=3;i<24;i++)g.turn20();ok(P.hunger===195&&P.fatigue===65&&P.hp===5,'each eighth minute you hunger, tire and mend');
 ok(!g.feed(80)&&P.hunger===195&&g.feed(20)&&P.hunger===215&&P.hp===13,'no more than 255 goes in; food mends');
 P.hp=20;g.sleep(1);ok(P.time===9*60&&P.hp===40&&P.fatigue===0&&P.hunger===215-40&&P.mana>1,'a night in a bedroll');
 ok(g.dream(1)==='032'&&g.dream(1)==='033','dreams come in order, the second of them only from level 2 down');g.no=1;ok(g.dream(1)==='031','and then');g.no=0;
 Math.random=()=>0;P.str=3;P.drink=60;P.hp=30;g.ambush=()=>true;const o={id:190,quality:40};g.consume=()=>true;g.eat(o,{name:'port',use:'drink',nutrition:-8});ok(P.drink===63-16,'strong drink fells the weak');Math.random=mr;}
/* your own blows and shots, and the second game's timers, by the program's sums (game.js) */
{const {Game}=require('../underworld/game.js'),R=rules('uw1'),mr=Math.random,g=Object.create(Game.prototype);Object.assign(g,{G:{uw2:false},R,P:{str:27,skills:{unarmed:10},spells:[],wear:{}}});
 const sw=R.weapon.get(4),fist=R.weapon.get(15);ok(g.blowPips(fist,'slash')===12&&g.blowPips(sw,'slash')===sw.slash+3,'a blow is the weapon and a ninth of your strength, or your fists');
 Math.random=()=>.999;ok(g.blowRoll(14,{charge_min:64,charge_max:128},1)===14&&g.blowRoll(14,{charge_min:64,charge_max:128},0)===7,'dice of six and what is left, by the charge');Math.random=mr;
 for(const q of ['uw1','uw2']){const M=rules(q);ok(['sling sling_stone','bow arrow','crossbow crossbow_bolt','jeweled_bow arrow'].every(k=>{const [w,a]=k.split(' ');return M.missile_weapons.find(z=>z.id===w).ammo===a;}),q+' each bow takes its own missiles');}
 const hit=[],T=Object.create(Game.prototype);Object.assign(T,{P:{x:10.5,y:10.5,spells:[],wear:{}},L:{timers:[{z:31,flags:2,tx:12,ty:10},{z:41,flags:2,tx:3,ty:17},{z:42,flags:2,tx:10,ty:10},{z:1,flags:2,tx:18,ty:10}]},trigger(o){hit.push(o.z);}});
 for(let i=0;i<128;i++)T.timers(.25);const c=z=>hit.filter(h=>h===z).length;ok(c(31)===4&&c(41)===3&&c(42)===2&&c(1)===0,'timers go by quarter seconds, 128 to a round, within eight squares: '+[c(31),c(41),c(42),c(1)]);}
/* a save from before 2 January 2027: the key gems used on the great gem */
{const {Game}=require('../underworld/game.js'),g=Object.create(Game.prototype);Object.assign(g,{G:{uw2:true},levels:new Map(),ui:{changed(){}}});g.level=()=>({tiles:[],things:[],world:{}});
 g.restore(JSON.stringify({v:1,game:'uw2',uid:1,L:{},no:0,P:{x:1,y:1,pack:[],wear:{},poison:20,faces:1|8|32}}));const P=g.P;ok(P.quest[130]===(1|8|64)&&P.xclock[2]===3&&P.xclock[1]===1&&P.poison===15&&!P.faces,'an older save keeps its gems, the Tomb and the Pits the right way round');
 g.restore(JSON.stringify({v:1,game:'uw2',uid:1,L:{},no:0,P:{x:1,y:1,pack:[],wear:{},poison:0,quest:{130:9},xclock:[0,5,2]}}));ok(g.P.quest[130]===9&&g.P.xclock[1]===5&&g.P.xclock[2]===2,'and a newer one is left alone');}
console.log(bad?bad+' of '+n+' checks failed':'all '+n+' checks passed');process.exit(bad?1:0);})();
