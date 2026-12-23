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
{const S=require('../xeen/script-data.js');ok(S.endingFor('swords',49)===null&&S.endingFor('swords',84)==='swords'&&S.endingFor('clouds',78)==='clouds','no false victory at Greyhaven\'s gate in Swords of Xeen');}
/* the CD's own archives, out of a disc image */
(async()=>{const cc=FX.playable().cc,img=FX.disc([['README.TXT',new Uint8Array([1,2,3])],['XEEN.CC',cc]]);let read=0;const got=await X.readDisc(async(o,k)=>{read+=k;return img.subarray(o,o+k);},['XEEN.CC','DARK.CC']);
 ok(got.length===1&&got[0].name==='XEEN.CC'&&Buffer.compare(Buffer.from(got[0].bytes),Buffer.from(cc))===0&&X.readCC(got[0].bytes,'XEEN.CC').has('mm4.pal'),'an archive read from a CD image');ok(read<img.length,'without reading the whole image');
 await assert.rejects(()=>X.readDisc(async(o,k)=>new Uint8Array(k),['XEEN.CC']),/not a CD-ROM image/);n++;
 console.log('xeen tests passed:',n);})().catch(e=>{console.error(e);process.exitCode=1;});
