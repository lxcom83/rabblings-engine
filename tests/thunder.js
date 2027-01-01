/* Thunderscape module tests: node tests/thunder.js
   Uses only hand-made data and the rulesets in this repository, never game files. */
'use strict';
global.window=global;
const fs=require('fs'),path=require('path'),root=path.join(__dirname,'..');
const Y=(()=>{const m=require('../mod/yaml.js');return m.parse?m:global.RabYaml;})();
const T=require('../thunder/thunder.js'),C=require('../thunder/combat.js'),S=require('../thunder/screens.js');
let n=0,bad=0;const ok=(c,m)=>{n++;if(!c){bad++;console.log('FAIL: '+m);}};
const yaml=f=>Y.parse(fs.readFileSync(path.join(root,'rulesets/thunderscape',f+'.yaml'),'utf8'));

/* the rulesets all read, and are whole */
const R={};for(const f of ['characters','spells','items','combat','party','levels','music','stores']){const d=yaml(f);ok(d.game==='thunderscape',f+'.yaml is a Thunderscape ruleset');if(f==='characters')R.characters=d;else if(f==='combat')R.combat=d;else Object.assign(R,d);}
ok(R.items.length>300&&R.spells.length===28&&R.party.length===4&&R.music.length===22&&R.stores.length===4,'rulesets are whole');
ok(R.party.every(p=>p.items.every(id=>R.items.some(i=>i.id===id))),'every starting item exists');
ok(R.companions.every(p=>p.items.every(id=>R.items.some(i=>i.id===id))),'every companion item exists');
ok(R.party.every(p=>(p.spells||[]).every(id=>R.spells.some(s=>s.id===id))),'every starting spell exists');
ok(Object.keys(R.combat.magic).every(id=>R.spells.some(s=>s.id===id)),'every spell effect names a real spell');
for(const [name,list] of Object.entries(R.combat.menus))ok(list.length===9,name+' menu has nine places');

/* starting equipment: weapon to the right hand, shield to the left, armour to its place, the bow to the pack */
const CB=new C.Combat(R);
{const g=R.party[0],e=C.equipFrom(g.items,CB.byId);ok(e.equip.right==='short_sword'&&e.equip.left==='small_shield'&&e.equip.chest==='leather_chest_armor'&&e.equip.feet==='leather_boots'&&e.equip.head==='leather_cap','Gonchar is dressed: '+JSON.stringify(e.equip));
 ok(e.pack.join()==='short_bow','the bow goes to the pack');
 const m={st:[g.str,g.dex,g.int,g.will,g.hlt],skills:g.skills,...e};
 /* the original shades these icons for Gonchar at the start (checked in DOSBox) */
 const main=CB.icons(m,'main',{}).map(i=>i&&i.ok),atk=CB.icons(m,'attack',{}).map(i=>i&&i.ok);
 ok(main.join()==='true,true,false,false,false,true,false,true,false','Gonchar main menu: '+main.join());
 ok(atk.join()==='true,true,true,false,false,true,false,true,true','Gonchar attack menu: '+atk.join());
 ok(CB.attacks(m)===1,'one attack under 150 skill');ok(CB.attacks({...m,skills:{sword:150}})===2,'two attacks at 150');
 ok(CB.chanceOf(m,'fast_talk')===15,'a skill below Dexterity works at Dexterity');
 /* the program's fight values and blows (combat.js; read from MAIN.EXE's code) */
 const V=CB.values(m);ok(V.hands[0].attack===50&&V.hands[0].blows===1&&V.hands[0].cap===12,'Gonchar: sword 50, one blow, damage at most 12');
 ok(V.hands[0].bonus[2]===13,'Strength above the sword\'s need adds to its damage: '+V.hands[0].bonus[2]);
 ok(V.defence[0]===25&&V.defence[1]===15,'defence: parry half the sword skill against blows, Dexterity against missiles: '+V.defence);
 ok(V.hands[1].type==='shield'&&V.hands[1].dice[1]===1,'the shield is the second hand, for a shield bash');
 {let lo=1e9;for(let i=0;i<2000;i++){const c=C.contest(40,8,10);lo=Math.min(lo,c.r);}ok(lo>=10-8,'each roll is at least a quarter of its size');}
 const cat={name:'Mountain Cat',fight:{hands:[{dice:[0,0,1,0,0,0,0,0,0],bonus:Array(9).fill(0),blows:2,attack:20},{dice:[1,0,0,0,0,0,0,0,0],bonus:Array(9).fill(0),blows:1,attack:15}],defence:[15,10],armour:[1,2,1,4,0,0,0,0,2]}};
 const A={name:'Gonchar',m,v:V,order:'standard'},D={name:'Mountain Cat',v:CB.monValues(cat)};const seen=new Set();let hits=0;
 for(let i=0;i<3000;i++){const r=CB.strike(A,D,0);if(r.hit){hits++;seen.add(r.damage);}}
 ok([...seen].every(d=>d===16||d===18),'a capped short sword through 1 armour, half again for cutting: 16, or 18 on a critical hit: '+[...seen]);
 ok(hits>2400,'Gonchar rarely misses a cat');
 const B={name:'Mountain Cat',v:CB.monValues(cat)},G={name:'Gonchar',m,v:V,order:'standard'};const t=CB.strike(B,G,0).text;
 ok(/^Mountain Cat attacks Gonchar and (misses\.|(critically )?hits in the (chest|leg|foot|head) (for \d+|but Gonchar is protected))$/.test(t),'worded as the program words it: '+t);}
{const d=R.party[1],e=C.equipFrom(d.items,CB.byId),m={st:[d.str,d.dex,d.int,d.will,d.hlt],skills:d.skills,spells:d.spells,...e};
 ok(!CB.icons(m,'attack',{})[4].ok,'no Mighty Blow with a hand axe (shaded in the original)');ok(CB.icons(m,'main',{})[4].ok,'Delias can cast');}

/* levels: the table rises */
ok(R.levels.experience.every((v,i,a)=>!i||v>a[i-1]),'experience table rises');

/* shops sort goods onto their shelves */
const by=id=>R.items.find(i=>i.id===id);
ok(S.shelfOf(by('short_sword'))==='swords'&&S.shelfOf(by('hand_axe'))==='axes'&&S.shelfOf(by('short_bow'))==='guns'&&S.shelfOf(by('small_shield'))==='shields'&&S.shelfOf(by('leather_cap'))==='armour','shop shelves');

/* object pictures: column runs (top, bottom, pixels from the top down), drawn the right way up */
{const b=[];const push16=v=>b.push(v&255,v>>8);push16(0);push16(1);push16(6);/* centre, width 1, one column starting at byte 6 */b.push(2,0,7,8,9);b.push(0,1);/* run: rows 0-2 from the bottom, pixels 7 8 9 top-down */
 const s=T.readSprite(Uint8Array.from(b));ok(s.w===1&&s.h===3&&Array.from(s.px).join()==='7,8,9','a run reads from its top down: '+Array.from(s.px).join());}

/* a quick character, the program's way (gen.js quickRoll): rolls of 2d6+6 to the archetype's statistics in order, the
   skill pool shared by its percentages, its spells */
/* a creature's magic and reach out of its record, and what a picture set says of its walk (made-up bytes, not the game's) */
{const b=new Uint8Array(0x19+267),w=(o,v)=>{b[o]=v&255;b[o+1]=v>>8;};w(0,9);w(2,640);w(4,704);w(6,100);[...'Tester'].forEach((c,i)=>b[0x19+i]=c.charCodeAt(0));b[0x46]=10;b[0x7b]=2;w(0x4c,30);w(0xc5,6);
 [[14,24],[1,29],[14,9],[2,5],[1,3]].forEach(([k,v],i)=>{w(0xc7+2*i,k);w(0xd1+2*i,v);});
 const t=T.readThings({'MON ':{data:b}})[0];ok(t&&t.reach===2&&t.magic.skill===6,'a creature\'s reach and casting skill');
 ok(t.magic.cast.join()==='22,8','its spells, renumbered as the program loads them: '+t.magic.cast.join());ok(t.magic.touch.join()==='disease,3','what its blows pass on: '+t.magic.touch.join());
 const g=new Uint8Array(60);g[4]=77;[...'zzzwlk00'].forEach((c,i)=>g[6+i]=c.charCodeAt(0));g[18]=70;g[20]=45;g[24]=40;const P=T.readMonsterPictures(g);
 ok(P.get(77)==='zzzwlk00'&&P.speed.get(77)===70&&P.fly.get(77)===45&&P.tall.get(77)===40,'a picture set\'s speed, flying height and tallness');}
{const G=require('../thunder/gen.js').Gen;const g=Object.create(G.prototype);g.R=R;g.derive=()=>{};
 const race=R.characters.races.find(r=>r.id==='human'),c={race:'human',base:{}};for(const k of ['str','dex','int','will','hlt'])c.base[k]=race[k];
 let okRolls=true,okSkills=true;for(let i=0;i<300;i++){g.quickRoll(c,'wizard');const d=k=>c[k]-(c.base[k]-9);
  if(!(d('int')>=d('dex')&&d('dex')>=d('will')&&d('will')>=d('hlt')&&d('hlt')>=d('str')&&d('str')>=8&&d('int')<=18))okRolls=false;
  const tot=['str','dex','int','will','hlt'].reduce((a,k)=>a+d(k),0),pool=tot<74?180-tot:100;if(c.skills.cast_spells!==Math.trunc(50*pool/100))okSkills=false;}
 ok(okRolls,'a wizard\'s best roll goes to Intelligence, then Dexterity, Will, Health, Strength');ok(okSkills,'skills are shares of the pool');
 ok(c.spells.join()==='dispel,mana_bolt,charm','a wizard starts with Dispel, Mana Bolt and Charm');}
/* spells working on someone (MAIN.EXE, read 29 Dec): Strength adds to Str, Armor to armour against impaling, crushing and
   cutting, Haste adds blows (at most 8) to each hand that strikes, Slow takes them away, never below none */
{const g=R.party[0],e=C.equipFrom(g.items,CB.byId),m={st:[g.str,g.dex,g.int,g.will,g.hlt],skills:g.skills,...e};
 const v0=CB.values(m);m.cond={strengthened:2};const v1=CB.values(m);
 ok(v1.hands[0].bonus.some((b,j)=>b===v0.hands[0].bonus[j]+2&&v0.hands[0].dice[j]>0),'Strength 2 adds 2 to the weapon\'s damage bonus through Str');
 const a0=CB.partArmour({equip:m.equip},0,1);ok(CB.partArmour({equip:m.equip,cond:{armored:3}},0,1)===a0+3&&CB.partArmour({equip:m.equip,cond:{armored:3}},0,3)===CB.partArmour({equip:m.equip},0,3),'Armor adds to crushing armour, not to fire');
 const H=[{blows:2},{blows:0}];C.speeds(H,{hasted:12});ok(H[0].blows===10&&H[1].blows===0,'Haste adds at most 8 blows, and none to a hand that does not strike');
 const H2=[{blows:3},{blows:1}];C.speeds(H2,{slowed:2});ok(H2[0].blows===1&&H2[1].blows===0,'Slow takes blows away, never below none');}
/* rising a level (gen.js levelUp), as checked in DOSBox: the box's Exit, then combat points (skills 0-11) where a click
   gives one and a right click takes one back no lower than the start, Exit with points left (lost), then the other
   skills (12-17), then one spell to learn among those not known whose minimum the caster reaches */
ok(R.levels.spell_by_level===1&&R.levels.skill_auto===undefined,'levels.yaml: one spell a level, no automatic skill points');
{const G=require('../thunder/gen.js').Gen;const g=Object.create(G.prototype);g.R=R;
 const P={w:151,h:151,px:new Uint8Array(151*151)},S={px:new Uint8Array(64000),draw(){},text(){return 0;}};
 const ev=[];const io={input:async()=>ev.shift()||{type:'key',key:'Enter'},poll:async()=>ev.length?ev.shift():null};
 g.S=S;g.F={io,show(){},art:{shp:()=>[]}};g.I=[];g.I[27]=P;g.small=[];g.font={width:()=>0};g.drawSheet=()=>{};
 const at=(r)=>({x:60,y:50+15+r*10+2});const down=(r,b)=>({type:'down',button:b||0,...at(r)}),up={type:'up'},exit={type:'down',button:0,x:20+110,y:50+130};
 const c={name:'Test',skills:{sword:50,see_secrets:10,cast_spells:25},spells:['heal']};
 // box Exit; sword +1 three times, -1 once, then -1 twice more (floor 50); Exit; See Secrets +1; Exit; Mana Bolt then a second pick (Armor); Exit
 ev.push({type:'down',button:0,x:30+15,y:30+45},down(1),up,down(1),up,down(1),up,down(1,2),up,down(1,2),up,down(1,2),up,down(1,2),up,exit,down(2),up,exit,down(3),down(5),exit);
 g.levelUp([c],0,{level:2,combat:5,other:3,cast:25}).then(()=>{
  ok(c.skills.sword===50,'right clicks stop at the value the step began with: '+c.skills.sword);
  ok(c.skills.see_secrets===11,'other points go to the other skills: '+c.skills.see_secrets);
  ok(c.spells.join()==='heal,mana_bolt','one spell learned, the second pick ignored: '+c.spells.join());
  const c2={name:'T2',skills:{sword:50},spells:[]};ev.push({type:'down',button:0,x:45,y:75},down(1),up,down(1),up,exit,exit);
  return g.levelUp([c2],0,{level:2,combat:5,other:3,cast:0}).then(()=>{ok(c2.skills.sword===52,'each click gives one point: '+c2.skills.sword);ok(c2.spells.length===0,'no spell step without Cast spells');});
 }).then(()=>{console.log(bad?bad+' of '+n+' failed':'all '+n+' passed');process.exit(bad?1:0);});}

