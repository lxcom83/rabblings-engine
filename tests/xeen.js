// Xeen reader checks on hand-made files: node tests/xeen.js
const assert=require('assert'),X=require('../xeen/xeen.js'),FX=require('./xeen_fixture.js');
let n=0;const ok=(c,m)=>{assert(c,m);n++;};
ok(X.nameId('A')===65&&X.nameId('ab')===X.nameId('AB'),'names ignore case');
const cc=X.readCC(FX.cc(),'XEEN.CC'),cur=X.readCC(FX.cur(),'XEEN.CUR');
ok(cc.count===2&&cc.has('mm4.pal')&&cc.has('FTOWN1.FWL'),'archive index unscrambled');
ok(cur.xor===0&&cc.xor===0x35,'.CUR is plain, .CC is scrambled');
const p=X.readPalette(cc.get('mm4.pal'));ok(p[3*5]===Math.round(5*255/63)&&p[1]===255,'palette 0-63 to 0-255');
const sp=X.readSprite(cc.get('ftown1.fwl'));ok(sp.count===1,'one frame');
const f=sp.frame(0);ok(f&&f.w===5&&f.h===2,'frame size '+(f&&f.w)+'x'+(f&&f.h));
ok(f.index[0]===7&&f.index[1]===8&&f.index[2]===9&&f.index[4]===9,'plain pixels then a run');
ok(f.alpha[5]===0&&f.index[6]===4&&f.index[7]===5&&f.index[8]===4,'second line starts at x=1 with a two-colour pattern');
const side=X.readSide(cc,cur,'test');
ok(side.mazes.size===2,'two maps read');
const out=side.areas.find(a=>a.outdoors),ind=side.areas.find(a=>!a.outdoors);
ok(out&&out.w===16&&ind&&ind.style==='cstl','outdoor area and castle-style indoor area');
const q=X.square(side.mazes.get(25),5,5);ok(q.north===8&&q.east===0,'north wall at 5,5');
ok(X.square(side.mazes.get(1),0,0).surface===2,'outdoor surface grass');
const m=side.mazes.get(1).mob;ok(m.objectSprites[0]===7&&m.objects.length===1&&m.objects[0].x===3&&m.monsters.length===1&&m.monsters[0].y===7,'objects and monsters placed');
assert.throws(()=>X.readCC(new Uint8Array([1,0,0]),'x.cc'),/too small|not a Xeen/);n++;
/* a hand-made .voc: header, a sound block (rate byte 186 = 14286 a second, 8-bit), a continuation block, the end */
{const SND=require('../xeen/sound.js'),h=[...'Creative Voice File'].map(c=>c.charCodeAt(0));const v=new Uint8Array([...h,0x1a,26,0,0x0a,0x01,0x29,0x11,
 1,5,0,0,186,0,128,255,0, 2,2,0,0,128,128, 0]);const r=SND.readVoc(v);
 ok(r&&r.rate===14286&&r.samples.length===5&&r.samples[0]===0&&r.samples[1]>.99&&r.samples[2]===-1,'voc sound read');ok(SND.readVoc(new Uint8Array(30))===null,'not a voc');}
/* the party file: the size twice, then the heroes in marching order, and the clock */
{const w=FX.playable(),c=X.readCC(w.cur,'XEEN.CUR'),p=X.readParty(c.get('maze.chr'),c.get('maze.pty'));
 ok(p.members.map(m=>m.name).join()==='Test Mage,Test Cleric,Test Knight','every hero, in marching order');
 ok(p.day===1&&p.year===610&&p.minutes===480&&p.food===90&&p.gold===800&&p.gems===10,'clock, food and purse');
 ok(X.readCharacter(c.get('maze.chr'),1).book.length===39,'spell book flags');}
/* which ground stops a party (ground.js) */
{const G=require('../xeen/ground.js'),H=(...sk)=>sk.map(a=>{const s=[];for(const k of a)s[k]=1;return {skills:s};}),P=(h,w)=>G.skillsOf(h,w);
 const none=P(H([],[],[])),one=P(H([14],[],[])),all=P(H([14],[14],[14])),walk=P(H([],[]),true);
 ok(G.stops('water',null,none)==='shallow'&&G.stops('water',null,one)==='shallow'&&G.stops('water',null,all)===''&&G.stops('water',null,walk)==='','shallow water: every hero must swim, or Walk on Water');
 ok(G.stops('dwater',null,all)==='deep'&&G.stops('dwater',null,walk)==='','deep water: only Walk on Water');
 ok(G.stops('space',null,walk)==='edge'&&G.stops('grass',null,none)===''&&G.stops('lava',null,none)==='','the edge always stops, other ground never');
 ok(G.stops('grass','mount',P(H([9],[])))==='mountain'&&G.stops('grass','mount',P(H([9],[9])))===''&&G.stops('snow','snomnt',none)==='mountain','mountains: two Mountaineers');
 ok(G.stops('grass','dtree',P(H([11],[])))==='forest'&&G.stops('snow','dsnotree',P(H([11],[11])))===''&&['ltree','grass','palm','dedltree'].every(t=>G.stops('grass',t,none)===''),'thick forest: two Pathfinders; light growth stops no one');
 const g={surface:'grass'},w={surface:'water'},d={surface:'dwater'};
 ok(G.step(w,g,none,()=>[g,w,w,w])===''&&G.step(w,w,none,()=>[g,w,w,w])==='shallow'&&G.step(w,w,none,()=>[w,w,w,w])===''&&G.step(w,d,none,()=>[w,w,d,w])==='deep','a party left in the water can always wade out');
 ok(P([],false).swim===false,'an empty party does not swim');}
/* the ways in kept in the game program (places.js) */
{const L=require('../xeen/places.js');ok(L.find('clouds',23,5,13,10).to.join()==='clouds,33,7,1,0'&&L.find('clouds',23,8,10,12)===L.PYRAMID&&L.find('clouds',3,5,8,12)===L.PYRAMID&&L.find('dark',29,26,24,12).to[0]==='clouds'&&!L.find('dark',29,1,1,12),'special places');
 ok([36,37,38,39,40].every(k=>Object.values(L.PLACES.dark).some(p=>p.key===k)),'five Darkside town gates, five passes');
 ok(Object.keys(L.PLACES.clouds).length===17&&Object.keys(L.PLACES.dark).length===14&&L.find('dark',29,12,10,8).key===45&&L.find('dark',12,2,8,9).key===48,'every place in the game files has its entry (checked against them by hand)');}
/* doors.js, with the dice held still */
{const D=require('../xeen/doors.js'),at=v=>()=>v,H=(cls,race,level,has)=>({cls,race,level,skills:[has?1:0]});
 ok([1,2,3,4,5,6].every(n=>D.LOOK[n][2])&&[8,9,11,13].every(n=>!D.LOOK[n][2]),'which walls let you through');
 ok(D.SHUT[13].picked===1&&D.SHUT[9].picked===6&&!D.SHUT[8]&&!D.SHUT[11].picked,'what can be opened, and how');
 ok(D.thievery(H('Robber','Gnome',1,true))===42&&D.thievery(H('Ninja','Human',9,true))===33&&D.thievery(H('Robber','Gnome',30,false))===0,'thievery: class, race, level, and only with the skill');
 ok(D.bashes(28,40,at(12))&&!D.bashes(28,40,at(11))&&D.bashes(1,0,at(1)),'bashing');ok(D.picks(42,60,at(18)).open&&!D.picks(42,60,at(17)).open&&D.picks(0,10,at(1)).trap&&D.pickExp(40)===400,'picking');}
/* heroes.js: hand-made heroes against the manual's tables and what the original's training screens asked */
{const H=require('../xeen/heroes.js'),flat=()=>0,four=k=>k===3||k===1||k===2?4:0,h=(cls,race,level)=>({cls,race,level});
 ok(H.maxHp(h('Paladin','Human',1),four)===12&&H.maxHp(h('Knight','Half-orc',9),four)===144&&H.maxHp(h('Sorcerer','Elf',1),()=>-5)===1,'hit points: class, race, endurance, times level');
 ok(H.maxSp(h('Cleric','Human',9),four)===63&&H.maxSp(h('Sorcerer','Elf',1),four)===9&&H.maxSp(h('Paladin','Human',1),four)===3&&H.maxSp(h('Knight','Human',9),four)===0,'spell points: fighters get half, knights none');
 ok([['Paladin',1,2000],['Paladin',2,2000],['Knight',3,3000],['Ranger',4,8000],['Robber',5,8000],['Cleric',6,24000],['Sorcerer',7,64000],['Paladin',8,128000],['Knight',9,192000],['Paladin',10,512000],['Knight',11,768000],['Ranger',12,1024000],['Cleric',19,1024000]].every(([c,l,n])=>H.expNeeded(c,l)===n),'experience for the next level');
 ok([1,2,3,9,14].map(H.trainingCost).join()==='10,40,90,810,1960','training costs');
 const T=H.temple('clouds',28),R=H.temple('dark',31);
 ok(H.healCost(T,9,true,1,false)===180&&H.healCost(T,9,false,0,true)===950&&H.healCost(R,9,true,0,false)===100&&H.healCost(R,1,false,0,true)===200&&H.curseCost(T,9)===180&&H.curseCost(R,9)===280,'temple prices, as their screens showed them');}
{/* Swords' monsters lie in its program */const Pr=require('../xeen/program.js'),b=new Uint8Array(60*30+50),put=(o,t)=>{for(let i=0;i<t.length;i++)b[o+i]=t.charCodeAt(i);};for(let k=1;k<=25;k++){put(17+60*k,k===1?'Whirlwind':'Beast'+k);b[17+60*k+47]=k+100;}b.fill(200,17+60*26);
 const t=Pr.monsterTable(b),L=t&&X.readMonsters(t);ok(L&&L.length===26&&L[0].name===''&&L[1].name==='Whirlwind'&&L[25].image===125&&Pr.monsterTable(new Uint8Array(500))===null&&Pr.monsterTable(null)===null,'the monsters in Swords of Xeen\'s program are found, and nothing is made of a file without them');}
{const S=require('../xeen/script-data.js');ok(S.endingFor('swords',49)===null&&S.endingFor('swords',84)==='swords'&&S.endingFor('clouds',78)==='clouds','no false victory at Greyhaven\'s gate in Swords of Xeen');
 const at=(k,p)=>{const q=S.beginsAt(k,p);return [q.map,q.x,q.y,q.dir].join();};ok(at('swords',{map:49,x:5,y:0,dir:0})==='49,7,0,0'&&at('clouds',{map:28,x:2,y:4,dir:1})==='28,2,4,1'&&at('dark',{map:49,x:5,y:0,dir:0})==='49,5,0,0','Swords begins, and begins again after a defeat, at Greyhaven\'s gate, not outside its walls');}
/* fight-rules.js, goods.js, health.js, spells.js, saves.js and program.js: hand-made heroes and monsters, the dice held still or seeded */
{const R=require('../xeen/fight-rules.js'),h=(cls,cond,o)=>Object.assign({cls,cond:cond||{},hp:10,level:1,gear:[]},o),hi=(a,b)=>b,lo=(a,b)=>a;
 ok(R.order([{speed:9,n:'a'},{speed:14,n:'b'},{speed:14,n:'c'},{speed:20,n:'d'}]).map(x=>x.n).join('')==='dbca','the quickest first, heroes before monsters as quick');
 const P=[h('Knight'),h('Cleric',{paralysed:1}),h('Sorcerer',{asleep:1}),h('Robber',{dead:1},{hp:0})];
 ok(R.targets({hates:4},P,lo)[0]===P[2]&&R.targets({hates:3},P,lo)[0]===P[0]&&R.targets({hates:15},P,lo).length===4&&R.targets({hates:16},P,hi)[0]!==P[3]&&!R.targets({hates:16},[P[1],P[3]],lo).length,'whom a monster goes for');
 const o={rnd:hi,ac:10,level:4,luck:()=>false,resists:()=>false,guard:()=>0,shield:0},st={strikes:2,damage:6,hitChance:40,dmgType:0};
 ok(R.strike(st,P[0],o).map(b=>b.dmg).join()==='12,12'&&R.strike(st,P[0],{...o,rnd:lo}).length===0,'a natural 20 strikes twice, a 1 not at all');
 {const PP=require('../xeen/program.js'),b=new Uint8Array(4000),put=(o,a)=>a.forEach((v,i)=>b[o+i]=v);put(100,[...'Borland C++ - Copyright'].map(c=>c.charCodeAt(0)));put(500,[0,0,237,0,225,0,0,0,235,0,70,0,52,0]);put(500-14+0x6e+72,[74,0]);put(500-14+0x12e+46,[120,0]);put(1500,[0xb1,6,0xd3,0xe6,0x81,0xc6,0,1]);const P=PP.read(b);ok(P.borders&&P.partyWindowY===74&&P.panelHeight===120,'the windows Swords places otherwise are read from its own program (party window, control panel)');}
 ok(R.sourceGuard('swords',2)&&R.sourceGuard('swords',147)&&!R.sourceGuard('swords',148)&&!R.sourceGuard('dark',2)&&R.onGuard(50,36,false)===80&&R.onGuard(50,40,true)===30&&R.onGuard(50,33,false)===0,'the guards of the Source fall to the Elder weapons only, which cut 30 deeper');
 ok(R.strike({...st,damage:1,strikes:1000,dmgType:1},P[0],{...o,rnd:lo})[0].dmg===1000&&R.strike({...st,dmgType:2},P[0],{...o,guard:k=>k==='fire'?5:0,shield:3})[0].dmg===4&&R.strike({...st,dmgType:2},P[0],{...o,guard:()=>99})[0].dmg===0,'elements always arrive, less what guards against them');
 {let mid=true;const roll=(a,b)=>{if(mid){mid=false;return 10;}return a;};ok(R.strike({...st,hitChance:8},P[0],{...o,ac:4,rnd:roll}).length===0,'armour stops a blow');}
 const v=h('Knight',{asleep:1},{gear:[{cat:'weapons',id:3,worn:1,bonus:0},{cat:'weapons',id:34,worn:0,bonus:0}]});ok(R.strike(st,v,{...o,rnd:lo}).length===1&&!v.cond.asleep,'a sleeper is always hit, and wakes');
 ok(R.brings(v,17)==='broken weapon'&&v.gear[0].bonus===128&&!v.gear[0].worn&&!v.gear[1].bonus&&R.brings(v,5)==='poisoned'&&R.brings(v,5)&&v.cond.poisoned===2&&R.brings(v,21)==='dead'&&v.hp===0,'what comes with a wound');
 const T=[h('Knight',null,{level:14,exp:0}),h('Knight',null,{level:15,exp:0}),h('Knight',{dead:1},{hp:0,exp:0})];R.share(101,T);ok(T.map(m=>m.exp).join()==='100,50,0','shares of experience');
 ok(R.leaves({gold:5,gems:1,drop:1},()=>10).item===1&&R.leaves({drop:1},()=>11).item===0&&R.leaves({drop:4},()=>100).item===4&&R.leaves({},()=>1).item===0,'what is left behind');
 const full=h('Knight',null,{gear:Array.from({length:9},()=>({cat:'other'}))});ok(R.finder([full,h('Knight',{dead:1}),h('Cleric')],'other',0)===2&&R.finder([full,h('Knight',{dead:1})],'other',-1)===1&&R.finder([full],'other',-1)===-1,'who takes what is found');
 const turn=(list,f,open)=>{const s=R.turn({x:10,y:10,f,list,open:open||(()=>true),line:()=>true,move(){}});return list.map(m=>m.x+','+m.y).join(' ')+(s.length?' shot '+s.length:'');},m=(x,y,o)=>Object.assign({x,y,awake:true},o);
 ok(turn([m(7,11),m(7,9)],3)==='7,10 7,10'&&turn([m(7,11)],0)==='8,11'&&turn([m(6,10)],3)==='6,10'&&turn([m(8,10,{awake:false})],3)==='8,10'&&turn([m(8,10,{held:true})],3)==='8,10','monsters come closer, the way the party faces deciding how (as in DOSBox)');
 ok(turn([m(8,10,{ranged:true})],3)==='9,10 shot 1'&&turn([m(9,10),m(10,9),m(10,11),m(11,10)],0).split('10,10').length===4&&turn([m(9,11)],0,(q,x,y,dx,dy)=>!dx)==='9,10','they shoot along rows, three to a square, and go round walls');
 ok([0,1,2,3,4,5].map(i=>R.picture(3,i,true)).join('')==='012101'&&[0,1,2,3].map(i=>R.picture(3,i)).join('')==='0120','there and back, or round and round');ok(R.inSight(0,3,0)&&!R.inSight(0,4,0)&&!R.inSight(1,0,0)&&R.inSight(2,3,0)&&!R.inSight(2,2,0)&&R.inSight(-3,1,3)&&!R.inSight(0,-1,0)&&!R.inSight(5,0,1),'what is in view');}
{const G=require('../xeen/goods.js'),H=require('../xeen/health.js'),S=require('../xeen/spells.js');let z=7;const rnd=(a,b)=>{z=(z*1103515245+12345)&0x7fffffff;return a+(z>>8)%(b-a+1);};
 let good=true;for(let i=0;i<4000;i++){const lv=1+i%6,g=G.make(lv,0,rnd);if(!g||!G.CATS.includes(g.cat)||g.cat==='weapons'&&(g.id<1||g.id>33)||g.cat==='armour'&&(g.id<1||g.id>13)||g.cat==='jewellery'&&(g.id<1||g.id>10)||g.cat!=='other'&&(g.mat<0||g.mat>130)||g.cat==='other'&&!(g.bonus>0)||lv===1&&g.cat!=='other'&&g.mat)good=false;}ok(good&&G.make(0,0,rnd)===null,'four thousand things made, every one real');
 ok(G.mayUse('Knight',{cat:'weapons',id:9})&&!G.mayUse('Sorcerer',{cat:'armour',id:7})&&G.mayUse('Sorcerer',{cat:'jewellery',id:1}),'who may use what');
 ok(G.mayUse('Sorcerer',{cat:'armour',id:1})&&!G.mayUse('Sorcerer',{cat:'armour',id:2})&&G.mayUse('Archer',{cat:'armour',id:3})&&G.mayUse('Ranger',{cat:'armour',id:9})&&!G.mayUse('Cleric',{cat:'armour',id:6})===true,'armour: everyone robes, a Sorcerer no scale armour, helms for all');
 const sh={cat:'armour',id:8,worn:2},two={cat:'weapons',id:20,worn:0},ring=()=>({cat:'jewellery',id:1,worn:8});ok(G.stops([sh,two],two).by===sh&&G.stops([ring(),ring()],{cat:'jewellery',id:1}).full==='ring'&&G.stops([ring()],{cat:'jewellery',id:1})===null,'one thing in the way of another');
 ok(G.cost(100,'sell')===50&&G.cost(100,'sell',true)===100&&G.cost(100,'fix')===10&&G.cost(100,'identify')===1&&G.cost(5,'identify')===1,'the smith\'s prices');
 const c={cat:'weapons',id:4,mat:0,bonus:0};ok(G.enchant(c,20,rnd)&&(c.mat>0)&&!G.enchant(c,20,rnd)&&!G.enchant({cat:'weapons',id:34,mat:0,bonus:0},20,rnd),'only plain things can be enchanted');
 const m={cls:'Knight',hp:8,cond:{},stats:[],gear:[{cat:'armour',id:2,worn:3,v:2,bonus:0}]};ok(H.wound(m,10,20)==='unconscious'&&m.hp===-2&&!m.gear[0].bonus&&H.wound(m,20,20)==='dead'&&m.gear[0].bonus===128&&H.gone(m)&&H.worst(m)===13,'down, then dead, and the armour with it');
 const p={cond:{poisoned:1,asleep:1,drunk:2},hp:5},e={stat:()=>10,save:()=>false,rnd:(a,b)=>b};H.eightHours([p],e);ok(p.cond.poisoned===2&&!p.cond.asleep&&p.cond.weak===2&&!p.cond.drunk,'eight hours: poison doubles, sleep ends, drink turns to weakness');
 ok(S.ON_ONE['Raise Dead'](m,20)&&!m.cond.dead&&m.hp>=1&&!S.ON_ONE['Raise Dead'](m,20),'the dead can be raised, once');}
{const V=require('../xeen/saves.js'),{memoryStore,fingerprint}=require('../lib/saves.js'),A=new Uint8Array(100).fill(1),B=new Uint8Array(100).fill(2),st=memoryStore(),hero=(lv,o)=>Object.assign({name:'H',hp:5,level:lv||1},o),G=(n,o,lv)=>JSON.stringify(Object.assign({v:2,at:5,plays:{clouds:{gold:n,playedMs:9e6,party:{members:[hero(lv)]}}}},o));
 /* what the pages before December 24 kept: an automatic game by the .CUR's own hash, and ten places */
 st.setItem('xeenlab-save:world:abc',G(11));st.setItem('xeenlab-slots:world',JSON.stringify([null,{name:'Old place',at:77,war:1,lvl:3}]));st.setItem('xeenlab-slots:world:1',G(22));
 const mk=(copy,same,o)=>V.create(Object.assign({copy:a=>a==='world'?copy:null,same:()=>same||[],old:()=>['xeenlab-save:world:zzz','xeenlab-save:world:abc'],whole:()=>'none',ruleset:()=>2,storage:st},o)),gold=t=>t&&JSON.parse(t).plays.clouds.gold;
 let s=mk(A);ok(gold(s.auto('world'))===11&&gold(s.data('world',1))===22&&s.list('world')[1].name==='Old place'&&s.list('world')[1].war===1&&s.list('world')[1].at===77&&st.getItem('xeenlab-save:world:abc'),'games of older versions are brought in, and the old ones kept');
 s.putAuto('world',G(12));s=mk(A);ok(gold(s.auto('world'))===12,'once only: a newer game is not lost to an older one');
 ok(s.put('world',2,'Before the tower',G(33),{war:1,lvl:4})&&s.list('world')[2].name==='Before the tower'&&s.list('world')[2].lvl===4&&gold(s.data('world',2))===33&&!s.list('swords').some(Boolean)&&!s.put('swords',1,'x',G(1)),'named places');
 const t=s.exportText('world','place3');let r=s.importText('world',t);ok(r.ok&&r.place===0&&gold(s.data('world',0))===33&&!s.importText('world','{}').ok&&!s.importText('world','not json').ok,'a game goes out to a file and comes back in');
 ok(mk(B).auto('world')===null&&mk(B).foreign('world').id===fingerprint(A)&&gold(mk(B,[fingerprint(A)]).auto('world'))===12,'another copy: the same player\'s comes along, a stranger\'s is only offered');
 const M=mk(A,[],{mods:()=>[{id:'m1',name:'One'}],ruleset:()=>2});M.putAuto('world',G(9));const W=mk(A,[],{ruleset:()=>3});W.auto('world');ok(/mods that are not loaded now: m1/.test(W.notes.join())&&/ruleset version 2/.test(W.notes.join()),'a game made with a mod or older rules says so');
 st.setItem('rabsave:xeen:'+fingerprint(A)+':place4','{broken');const w=mk(A);ok(w.list('world')[3].name&&w.data('world',3)===null&&/damaged/.test(w.error)&&st.getItem('rabsave:xeen:'+fingerprint(A)+':place4')==='{broken','a damaged one is named, and never thrown away');}
/* the automatic place never goes from one game to another without the first being put aside, and nothing broken is kept or let in */
{const V=require('../xeen/saves.js'),{memoryStore}=require('../lib/saves.js'),A=new Uint8Array(100).fill(3),H=(lv,o)=>Object.assign({name:'H',hp:5,level:lv},o),game=(gid,lv,at,o)=>Object.assign({v:2,at,gid,side:'clouds',map:28,done:[],plays:{clouds:{gold:lv,playedMs:9e6,party:{members:[H(lv)]},marks:{__map:[[21,{__set:[1]}]]}}}},o),T=x=>JSON.stringify(x);
 const st=memoryStore(),mk=()=>V.create({copy:()=>A,storage:st}),lv=t=>t&&JSON.parse(t).plays.clouds.gold;let s=mk();
 ok(s.putAuto('world',T(game('a',9,1)))&&s.putAuto('world',T(game('a',10,2)))&&!s.asides('world').length,'one game saved again and again stays in its place');
 ok(s.putAuto('world',T(game('b',2,3)))&&s.asides('world').length===1&&s.asides('world')[0].lvl===10&&lv(s.auto('world'))===2,'another game: the first is put aside');
 s.putAuto('world',T(game('c',3,4)));ok(s.asides('world').map(x=>x.lvl).sort().join()==='10,2','and a third does not push the first out');
 s.putAuto('world',T(game('b',1,5)));s.putAuto('world',T(game('d',1,6)));ok(s.asides('world').filter(x=>x.gid==='b')[0].lvl===2,'a game put aside twice keeps the further of the two');
 {const t2=memoryStore(),z=V.create({copy:()=>A,storage:t2}),o=game('old5',8,1);o.plays.clouds.playedMs=4000;const y=game('new',1,2);y.plays.clouds.playedMs=4000;z.putAuto('world',T(o));z.putAuto('world',T(y));z.putAuto('world',T(game('b',1,3)));ok(z.asides('world').map(x=>x.lvl).join()==='8','an old version\'s game counts however short its clock; a new one of a few seconds does not');}
 for(let i=0;i<30;i++)s.putAuto('world',T(game('n'+i,1,10+i)));ok(s.asides('world').length===20&&s.asides('world').some(x=>x.lvl===10)&&/least of them/.test(s.said),'when all twenty places are taken the least goes, never the best, and it is said');
 const L=s.loads('world');ok(L.length===21&&L[0].slot==='auto'&&L.every(Boolean),'the Load menu lists the automatic game and those put aside');s.put('world',4,'Mine',T(game('q',5,99)),{lvl:5});ok(s.loads('world')[4].name==='Mine'&&s.list('world').filter(Boolean).length===1,'in the empty places only');
 const f=T(game('z',7,50)),before=T([...Array(st.length).keys()].map(i=>[st.key(i),st.getItem(st.key(i))]));
 const lain=(k,v)=>{const g=game('z',1,1);g.plays.clouds[k]=v;return g;};ok(V.problem(lain('loot',{gold:5,gems:1,items:[{cat:'weapons',id:1}],special:[90]}))===null&&V.problem(lain('loot',null))===null,'finds lying there are no damage');
 const bad={'loot in words':lain('loot',{gold:'much',gems:0,items:[],special:[]}),'loot without a list':lain('loot',{gold:1,gems:0,items:5,special:[]}),'loot of numbers':lain('loot',{gold:1,gems:0,items:[7],special:[]}),'loot, special':lain('loot',{gold:1,gems:0,items:[]}),'found':lain('found',{gold:1,gems:{},items:[],special:[]}),'found, a list':lain('found',[]),'no game':{},'a list for the games':{plays:[]},'nobody':(()=>{const g=game('z',1,1);g.plays.clouds.party.members=[];return g;})(),'party of numbers':(()=>{const g=game('z',1,1);g.plays.clouds.party.members=5;return g;})(),'a hero without a name':(()=>{const g=game('z',1,1);delete g.plays.clouds.party.members[0].name;return g;})(),'hit points in words':(()=>{const g=game('z',1,1);g.plays.clouds.party.members[0].hp='many';return g;})(),
  'marks':(()=>{const g=game('z',1,1);g.plays.clouds.marks={};return g;})(),'marks of marks':(()=>{const g=game('z',1,1);g.plays.clouds.marks={__map:[[1,7]]};return g;})(),'edits':(()=>{const g=game('z',1,1);g.plays.clouds.edits={};return g;})(),'done':game('z',1,1,{done:5}),'side':game('z',1,1,{side:'moon'}),'a world':{at:1,plays:{moon:{}}},'place':game('z',1,1,{lx:'here'}),'gold':(()=>{const g=game('z',1,1);g.plays.clouds.gold=null;g.plays.clouds.gems=[];return g;})(),'a set':(()=>{const g=game('z',1,1);g.plays.clouds.seen={__set:4};return g;})()};
 for(const k in bad){const w=V.problem(bad[k]);ok(/^This saved game is damaged: .{8,}\.$/.test(w||'')&&!s.putAuto('world',T(bad[k]))&&!s.importText('world',T({format:'rabblings-save',game:'xeen',version:1,data:{save:bad[k]}})).ok,'refused in words, and not kept: '+k);}
 ok(before===T([...Array(st.length).keys()].map(i=>[st.key(i),st.getItem(st.key(i))])),'and nothing kept here changed');
 const key=[...Array(st.length).keys()].map(i=>st.key(i)).find(k=>/:auto$/.test(k));st.setItem(key,'{broken');s=mk();ok(s.putAuto('world',f)&&st.getItem(key+'-damaged')==='{broken'&&lv(s.auto('world'))===7,'a damaged automatic game is moved out of the way, not thrown away');
 const full=memoryStore();s=V.create({copy:()=>A,storage:full});s.putAuto('world',T(game('a',9,1)));const set=full.setItem;full.setItem=(k,v)=>{if(/aside/.test(k))throw new Error('quota');set(k,v);};ok(!s.putAuto('world',T(game('b',1,2)))&&/could not be put aside/.test(s.error)&&lv(s.auto('world'))===9,'no room to put a game aside: it is not written over, and that is said');}
{const F=require('../xeen/film.js'),H=require('../xeen/heroes.js');ok(F.KEEP.every((m,i)=>m.toString(2).split('1').length-1===16-i)&&F.KEEP[0]===0xffff&&F.KEEP[15]===0x8000,'a picture drawn small keeps fewer dots');
 /* a damaged packed picture ends with an error in words, and never hangs */
 const b=new Uint8Array(300);for(let t=0;t<200;t++){for(let i=0;i<b.length;i++)b[i]=(i*31+t*17+(i*i*t))&255;let e=null,o=null;try{o=F.unpack(b);}catch(x){e=x;}assert(o||/ends too early/.test(e.message));}ok(true,'damaged film pictures');
 const z=F.unpack(Uint8Array.from([7,7,0,0,0]));ok(z.length===0,'an empty one');
 ok(H.expTotal('Knight',1,50)===50&&H.expTotal('Knight',2,0)===1500&&H.expTotal('Knight',3,10)===3010&&H.score([{cls:'Knight',level:5,exp:0},{cls:'Knight',level:5,exp:0}],3661)===100101&&H.score([{cls:'Sorcerer',level:4,exp:3000}],7200)===100200,'the final score');}
{const I=require('../xeen/screens-inn.js');let z=5;const rnd=(a,b)=>{z=(z*1103515245+12345)&0x7fffffff;return a+(z>>8)%(b-a+1);};let good=true;for(let i=0;i<300;i++){const d=I.throwDice(rnd);good=good&&d.v.length===7&&d.v.every(v=>v>=3&&v<=21)&&d.open.length===10&&d.open.some(Boolean);}ok(good,'dice for a new hero always leave a class open');
 ok(I.OPEN[0]([15,3,3,3,3,3,3])&&!I.OPEN[0]([14,3,3,3,3,3,3])&&I.OPEN[9]([3,12,12,12,12,3,3])&&!I.OPEN[8]([3,15,14,3,3,3,3]),'who may be what');}
{const Q=require('../xeen/program.js');ok(Q.fmt('%s has %lu%% %02u|%+d|%3d','Tyro',5,7,3,-1)==='Tyro has 5% 07|+3| -1'&&Q.say(Q.read(null),'x','ours')==='ours','the program\'s lettering codes, and our words without it');}
/* saves from before the Elder weapons came as weapons */
{const E=require('../xeen/old-saves.js'),arm=(id,mat,worn)=>({cat:'armour',id,mat,bonus:0,worn:worn||0,v:2}),sword=()=>({cat:'weapons',id:1,mat:0,bonus:0,worn:0,v:2}),hero=(...g)=>({gear:g}),all=['95:6,1','67:1,14','73:11,4','48:13,9','29:6,5','83:3,12'].map(k=>'swords:'+k);
 const has=(P,n)=>[...P.party.members,...(P.roster||[])].flatMap(m=>m.gear).concat((P.pack||[]).map(i=>i.g)).filter(g=>g.cat==='weapons'&&g.id===n).length,size=P=>[...P.party.members,...(P.roster||[])].reduce((n,m)=>n+m.gear.length,0)+P.pack.length;
 {let told=0;const P={party:{members:[hero(arm(0,67)),hero(arm(1,103,3))]},roster:[hero(arm(4,75))],pack:[{name:'x',g:arm(5,97)}]},n=E.elder(P,new Set(all.filter(k=>!/48:/.test(k))),()=>told++);
  ok(n===5&&[35,36,37,39,40].every(k=>has(P,k)===1)&&has(P,38)===0&&size(P)===5&&told===1&&P.party.members[1].gear.every(g=>!g.worn),'the Elder weapons an older version gave as armour: held, worn, at the inn, in the pack, sold: each is there once, and none comes from a full chest');
  P.party.members[0].gear=[];ok(E.elder(P,new Set(all))===0&&has(P,35)===0,'and only once in a game');}
 {const P={party:{members:[hero(arm(3,90,1))]},pack:[]};ok(E.elder(P,new Set())===0&&P.party.members[0].gear[0].cat==='armour'&&P.party.members[0].gear[0].worn===1,'honest armour of the same kind stays what it is while the chest is full');}
 {const P={party:{members:[hero(...Array.from({length:9},sword),arm(0,67))]},pack:[]};E.elder(P,new Set(all));ok(has(P,35)===1&&P.party.members[0].gear.length===9&&P.pack.length===6,'with every place taken they go to the shared pack');}
 {const P={party:{members:[hero(arm(0,67))]},pack:[]};E.elder(P,new Set([...all,...[9,10,11,12,13,14].map(l=>'swords:55:10,8#2#'+l+'=0')]));ok([35,36,37,38,39,40].every(k=>!has(P,k)),'nor for one Bec Du Lac has already seen');}
 {const P={party:{members:[hero({cat:'weapons',id:35,mat:67,bonus:0,worn:1,v:2},arm(0,67))]},pack:[]};E.elder(P,new Set(['swords:95:6,1']));ok(has(P,35)===1&&P.party.members[0].gear[1].cat==='armour','one that is there already is not doubled');}}
{const W=require('../xeen/speech.js').where,near=(a,b)=>Math.abs(a-b)<.001;const a=W('clouds',[23,111,4,219,9]),b=W('dark',[22,30,0,14,9]),c=W('dark',[102,1,0,100,0]);
 ok(a.file==='xeen23.ogg'&&near(a.from,11.35-1/3)&&near(a.to,25.23)&&b.file==='xeen52.ogg'&&b.from===0&&near(b.to,23.18)&&c.file==='xeen32.ogg'&&near(c.from,6*60+55.36-1/3),'where a spoken line lies on the discs (the first as DOSBox-X played it)');
 const S=require('../xeen/speech.js'),f=(n,s)=>({size:s*176400,track:{n,raw:true}}),T=d=>new Map([2,3,4,5].map(n=>[n,f(n,S.LONG[d][n-2]+1)])),H=S.wav(1000),v=new DataView(H.buffer);
 ok(W('dark',[31,0,0,1,0],56).file==='xeen31.ogg'&&W('dark',[30,0,0,1,0],86).file==='xeen30.ogg'&&W('dark',[30,0,0,1,0],18).file==='xeen60.ogg'&&W('clouds',[5,0,0,1,0],56).file==='xeen05.ogg','some maps of the Darkside speak from disc one, Ellinger among them');
 ok(S.which({name:'x.bin'},T(0))===1&&S.which({label:'DISC1',name:'x'},T(1))===2&&S.which({label:'NEW_WORLD_2_WORLD_OF_XEEN',name:'x'},new Map())===2&&S.which({label:'',name:'Xeen (Disc 1).bin'},new Map())===1&&S.which({label:'XEEN',name:'cd.bin'},new Map())===0,'which disc is which: by how long its tracks are, else by its name');
 ok(H.length===44&&v.getUint32(4,true)===1036&&v.getUint32(40,true)===1000&&v.getUint32(28,true)===176400,'the header before plain samples');}
{const D=require('../xeen/doors.js'),m={noPass:7},s={noPass:6};ok(!D.stops(4,m)&&!D.stops(6,m)&&D.stops(6,s)&&D.stops(7,m)&&D.stops(8,{}),'a map says from which wall on the party is stopped');
 ok(D.breaks(8,m,0x8880)&&D.breaks(11,m,0)&&D.breaks(13,m,0)&&!D.breaks(8,m,0x8888)&&!D.breaks(8,m,null)&&![7,14,15].some(t=>D.breaks(t,m,0))&&!D.breaks(4,m,0),'plain walls can be bashed in too, but not rock nor the ways out');
 ok(D.strength(9,{grate:30,door:50})===30&&D.strength(8,{grate:30,door:50})===50&&D.strength(11,undefined)===0&&D.bashes(0,D.strength(11,{}),()=>1),'a grate has its own strength, all else the door\'s; on a map that gives none a wall falls at once');
 const V=require('../xeen/view-classic.js').XeenClassicView,q=(top,h,gaps)=>({top,h,gaps}),L=(...a)=>[...V.shrunk(...a)].map((n,r)=>n<0?'':r+':'+n).filter(Boolean).join(' ');
 ok(L(q(0,16,[]),0x8888)==='0:0 4:1 8:2 12:3'&&L(q(0,16,[[7,1]]),0x8888)==='0:0 4:1 8:3 12:3'&&L(q(0,16,[[5,1]]),0x8888)==='0:0 4:1 8:2 12:3'&&L(q(0,16,[[5,1]]),0x8888,true)==='0:0 4:1 8:3 12:3'&&L(q(0,16,[[3,2]]),0x8888)==='0:0 8:2 12:3','a shrunken picture: after empty lines the next row lands a line too low, in some routines however late it comes');}
/* warzone.js, played through with answers written down */
const WZ=(async()=>{const W=require('../xeen/warzone.js');ok([1,2,3,4,11,12,13,21,112].map(W.nth).join()==='1st,2nd,3rd,4th,11th,12th,13th,21st,112th','first, second ... twelfth');
 ok([1,2,3,4,5,6,7,8,9,10].every(l=>[1,2,3,4,5,6,7].every(d=>{const k=W.kind(l,()=>d);return k>=1&&k<=67&&k!==59&&k!==28;})),'the monsters of every level');ok(W.spot((a,b)=>b===11?5:8).join()==='5,5','no one starts inside a post');
 const said=[],P=[{name:'A'},{name:'B',arena:3}];let up=false,on=false,answers=[7,99,3];const o={texts:['fight?','go','begin','the %d%s time','not yet'],rnd:(a,b)=>a,party:P,begun:()=>on,alive:()=>up,end:()=>{on=false;},say:async(n,t,f,ask)=>{said.push(t);return ask;},number:async()=>answers.shift(),begin:(k,L)=>{on=up=true;said.push(k.length+' kinds '+L.length);},leave:(...a)=>a.join()};
 await W.visit(o);await W.visit(o);up=false;const went=await W.visit(o);ok(said.join('|')==='fight?|begin|5 kinds 3|not yet|the 1st time'&&went==='28,7,6,1'&&P[0].arena===1&&P[1].arena===4&&P[0].awards.join()==='9','a war game from start to finish');})();
/* the CD's own archives, out of a disc image */
(async()=>{await WZ;const cc=FX.playable().cc,img=FX.disc([['README.TXT',new Uint8Array([1,2,3])],['XEEN.CC',cc]]);const {openIso}=require('../import/iso.js'),im=await openIso(new Blob([img])),k=[...im.files.keys()].find(p=>p.endsWith('/XEEN.CC')),got=await im.get(k);
 ok(Buffer.compare(Buffer.from(got),Buffer.from(cc))===0&&X.readCC(got,'XEEN.CC').has('mm4.pal'),'an archive read from a CD image by the shared reader');
 {const O=require('../tools/xeen_options.js');ok(O.text()===require('fs').readFileSync(O.OUT,'utf8'),'the published list of options is the one the panel has (tools/xeen_options.js writes it)');}
 /* ids are for good: every list a mod can reach has them, and none twice */
 {const Y=require('../mod/yaml.js'),fs=require('fs');let lists=0;for(const d of ['xeen','xeen-swords'])for(const f of fs.readdirSync(__dirname+'/../rulesets/'+d).filter(f=>/yaml$/.test(f))){const D=Y.parse(fs.readFileSync(__dirname+'/../rulesets/'+d+'/'+f,'utf8'));for(const k in D){const L=D[k];if(!Array.isArray(L)||!L.length||typeof L[0]!=='object')continue;lists++;ok(L.every(e=>e.id!=null)&&new Set(L.map(e=>e.id)).size===L.length,d+'/'+f+' '+k+': every entry has its own id');}}ok(lists>5,'lists looked at');}
 let n0=0;
{/* the phone screens: nothing over anything else, every key a thumb wide, on every size of phone, both ways round, in both looks */
 const {places}=require('../xeen/phone.js'),over=(a,b)=>a&&b&&a.x<b.x+b.w-1&&b.x<a.x+a.w-1&&a.y<b.y+b.h-1&&b.y<a.y+a.h-1;let tried=0;const TABLETS=[[600,960],[600,1024],[744,1133],[768,1024],[800,1280],[810,1080],[820,1180],[834,1194],[1024,1366],[712,1138],[753,1037]];
 for(const [s,l] of [[260,640],[280,740],[300,640],[320,568],[320,640],[330,700],[345,700],[356,780],[360,560],[360,640],[375,667],[390,664],[390,844],[390,797],[390,750],[412,915],[430,932],[430,814],...TABLETS])for(const [W,H] of [[s,l],[l,s]])for(const look of ['bronze','stone'])for(const win of [false,true]){if(s>500&&(W>H||look==='bronze'))continue;   /* tablets: only the stone, upright */
  const p=places(W,H,look,win&&look==='stone'),badge=p.badge,in_=r=>!r||(r.x>=-1&&r.y>=-1&&r.x+r.w<=W+1&&r.y+r.h<=H+1),at=W+'x'+H+' '+look+(p.frame?' window':'');
  const body=p.frame?[p.purse,p.heroes,p.frame,p.keys,p.line]:[p.purse,p.heroes,p.stone||p.view,p.line,p.pad,p.acts,p.map,p.wait,p.quick];tried++;
  const bad=[];body.forEach((a,i)=>{if(!in_(a))bad.push('outside '+i);body.forEach((b,j)=>{if(j>i&&over(a,b))bad.push(i+' over '+j);});if(over(a,badge))bad.push('badge over '+i);});if(!in_(badge)||badge.w<48||badge.h<36)bad.push('badge box '+JSON.stringify(badge));
  /* the badge's box is in line with its neighbours: upright beside the purse and over the heroes, sideways beside the map and over the buttons */
  {const R=r=>r.x+r.w,B=r=>r.y+r.h,h=p.heroes,m=p.map;if(p.up?badge.y!==p.purse.y||B(badge)!==B(p.purse)||badge.x!==R(p.purse)||(h&&R(badge)!==R(h))||(h&&B(badge)!==h.y):p.frame?Math.abs(badge.x+badge.w/2-p.keys.x-p.keys.w/2)>1:R(badge)!==R(p.pad)||(m?badge.y!==m.y||B(badge)!==B(m)||m.x!==p.acts.x||badge.x-R(m)!==4:badge.x!==p.acts.x))bad.push('badge box out of line '+JSON.stringify([badge,p.purse,h,m,p.acts]));}
  if(H>=W?W<320:false){tried--;continue;}   /* no phone is that narrow upright */
  if(look==='stone'&&!p.frame&&[p.wait,p.quick].some(r=>r.w<44||r.h<44))bad.push('Wait or Quick too small '+JSON.stringify([p.wait,p.quick]));
  if(p.view.h<110||p.view.w<(W<600&&W>H?150:190))bad.push('view '+p.view.w+'x'+p.view.h);if(!p.frame&&look==='stone'&&p.key<48)bad.push('key '+p.key);if(!p.frame&&look==='bronze'&&((p.acts.w-4*((p.actCols||3)-1))/(p.actCols||3)<(W<360?44:48)||(p.actCols?(p.acts.h-8)/3:(p.acts.h-4)/2)<48))bad.push('actions '+p.acts.w+'x'+p.acts.h);
  if(bad.length)console.log('   ',at,bad.join(', '));if(bad.length)n0++;}
 {const half=v=>Math.abs(v*2-Math.round(v*2))<.03,bad=[];for(const [W,H] of TABLETS)for(const win of [false,true]){const p=places(W,H,'stone',win),q=win?[p.frame.w/320,p.frame.h/200]:[p.stone.w/232,p.stone.h/148,p.map.w/79,p.acts.w/72,p.acts.h/60];if(!q.every(half)||q[1]/q[0]<1.1||q[1]/q[0]>1.34||(!win&&(p.acts.x-p.map.x-p.map.w>12||p.map.x-p.pad.x>p.pad.w+12)))bad.push(W+'x'+H+' '+q);}ok(!bad.length,'an upright tablet: every dot of the stone a whole or half pixel, the keys close together '+bad.join('; '));}
 ok(!n0,'the phone screens at '+tried+' sizes: nothing overlaps, everything inside');}
console.log('xeen tests passed:',n);})().catch(e=>{console.error(e);process.exitCode=1;});
