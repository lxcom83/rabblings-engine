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
const TEACHES={clouds:{28:10,30:15,73:20},dark:{29:30,31:50,37:200,43:100},swords:{49:200,53:20,92:30}};   // Hart taught at 19 and not at 29, Impery at 29 and not at 49
/* what each tavern sells, read off its own words: enough food for so many days, for so much gold. A day is three rests, one food a hero each */
const TAVERNS={clouds:{28:[5,10],30:[20,50],49:[40,100]},dark:{29:[5,10],31:[20,100],37:[40,250]},swords:{49:[40,250],53:[5,50],92:[20,100]}};
/* temples, read off their own screens for heroes of level 1 and 9: a gift, then what the town adds for healing wounds, lifting a curse,
   the dead or stoned, and the eradicated. Wounds cost 10 a level, each ailment 10 a level, a curse 20, death or stone 100 */
const TEMPLES={clouds:{28:[10,0,0,50],30:[25,10,100,100],49:[100,100,300,550],74:[0,0,0,50]},dark:{29:[10,0,0,50],31:[25,10,100,100],37:[50,20,200,150],43:[100,100,300,550]},swords:{49:[100,100,300,550]}};
const temple=(side,map)=>(TEMPLES[side]||{})[map]||TEMPLES.clouds[28];
/* what healing this hero costs (curses apart). hurt: below full hit points or down; ailments: how many; stone */
function healCost(t,level,hurt,ailments,stone){return (stone?100*level+t[3]:0)+(hurt?10*level+t[1]:0)+10*level*ailments;}
const curseCost=(t,level)=>20*level+t[2];
const XeenHeroes={temple,healCost,curseCost,TEMPLES,TAVERNS,maxHp,maxSp,expNeeded,trainingCost,TEACHES,CLASS_SKILL,RACE_SKILL,HP,EXP};
if(typeof module!=='undefined'&&module.exports)module.exports=XeenHeroes;else root.XeenHeroes=XeenHeroes;
})(typeof self!=='undefined'?self:this);
