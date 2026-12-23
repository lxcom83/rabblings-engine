/* World of Xeen heroes: hit points, spell points, levels and what training asks. The class and race tables are the games' own (their
   manuals print them); how they combine was checked against all twelve ready-made heroes of World of Xeen and Swords of Xeen, and training
   was read off the original's own training screens at levels 1 to 20 (DOSBox, 23 December 2026). Our own code. */
(function(root){
'use strict';
const HP={Knight:10,Paladin:8,Archer:7,Cleric:5,Sorcerer:4,Robber:8,Ninja:7,Barbarian:12,Druid:6,Ranger:9};   // hit points a level
const HP_RACE={Human:0,Elf:-2,Dwarf:1,Gnome:-1,'Half-orc':2};
const SP_RACE={Elf:{s:2},Dwarf:{s:-1,c:-1},Gnome:{s:1,c:1},'Half-orc':{s:-2,c:-2}};                       // spell points a level, sorcerer and cleric magic
const MAGIC={Cleric:['c',1],Paladin:['c',2],Sorcerer:['s',1],Archer:['s',2],Druid:['cs',1],Ranger:['cs',2]};   // which magic; the fighters among them get half
const EXP={Knight:1500,Paladin:2000,Archer:2000,Cleric:1500,Sorcerer:2000,Robber:1000,Ninja:1500,Barbarian:1500,Druid:1500,Ranger:2000};
const CLASS_SKILL={Knight:1,Paladin:5,Sorcerer:4,Robber:0,Ninja:0,Druid:6,Ranger:11},RACE_SKILL={Human:14,Dwarf:16,Gnome:17};   // skills a new hero starts with
/* bonus(statNumber): the hero's stat bonus from the game's table */
function maxHp(m,bonus){return Math.max(1,(HP[m.cls]||6)+(HP_RACE[m.race]||0)+bonus(3))*Math.max(1,m.level|0);}
function maxSp(m,bonus){const M=MAGIC[m.cls];if(!M)return 0;const R=SP_RACE[m.race]||{},one=k=>Math.max(1,3+bonus(k==='s'?1:2)+(R[k]||0));
 let v=[...M[0]].reduce((t,k)=>t+one(k),0)/M[0].length;v=Math.floor(v/M[1]);return Math.max(1,v)*Math.max(1,m.level|0);}
/* experience from this level to the next: the class's number for levels 1 and 2, then double each time, and from level 12 the same for
   everyone. Training takes it away again */
function expNeeded(cls,level){return level>=12?1024000:(EXP[cls]||1500)*Math.pow(2,Math.max(0,level-2));}
const trainingCost=level=>10*level*level;
/* the level each training ground can teach up to, by side and map */
const TEACHES={clouds:{28:10,30:15,73:20}};
const XeenHeroes={maxHp,maxSp,expNeeded,trainingCost,TEACHES,CLASS_SKILL,RACE_SKILL,HP,EXP};
if(typeof module!=='undefined'&&module.exports)module.exports=XeenHeroes;else root.XeenHeroes=XeenHeroes;
})(typeof self!=='undefined'?self:this);
