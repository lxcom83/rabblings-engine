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
ok(R.items.length>300&&R.spells.length===28&&R.party.length===4&&R.music.length===22&&R.stores.length===3,'rulesets are whole');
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
 let low=1e9,high=0;for(let i=0;i<400;i++){const d=CB.damage(m,'standard',{armour:{cutting:0}});low=Math.min(low,d);high=Math.max(high,d);}ok(low>=1&&high<=Math.ceil(12*1.5)+2,'short sword damage in range: '+low+'-'+high);
 let tot=0,totM=0;for(let i=0;i<400;i++){tot+=CB.damage(m,'standard',{});totM+=CB.damage(m,'defensive',{});}ok(totM<tot,'a defensive attack does less damage');}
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

console.log(bad?bad+' of '+n+' failed':'all '+n+' passed');process.exit(bad?1:0);
