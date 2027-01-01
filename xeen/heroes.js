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
const CLASS_SKILL={Knight:1,Paladin:5,Sorcerer:4,Robber:0,Ninja:0,Druid:6,Ranger:11},RACE_SKILL={Human:14,Dwarf:17,Gnome:16};   // (game) skills a new hero starts with (480b:0, 480c:0; the ready-made heroes have the Dwarf's and the Gnome's the other way round)
/* bonus(statNumber): the hero's stat bonus from the game's table, for the statistic as it is now. o: {gear(attribute): what worn things add}
   (the game's sums, 1813:2992 and 345e:1e90 in the CD's WORLD/XEEN.DAT: Body Builders gain 1 a level, Prestidigitators, Prayer Masters and
   Astrologers 2, each in their own magic) */
const skilled=(m,k)=>!!(m.skills&&m.skills[k]),levelNow=m=>Math.max(0,(m.level|0)+(m.levelTemp|0));
function maxHp(m,bonus,o){return Math.max(0,Math.max(1,(HP[m.cls]||6)+bonus(3)+(HP_RACE[m.race]||0)+(skilled(m,3)?1:0))*levelNow(m)+(o&&o.gear?o.gear('hit_points'):0));}
function maxSp(m,bonus,o){const M=MAGIC[m.cls];if(!M)return 0;const R=SP_RACE[m.race]||{},both=M[0].length>1;
 const one=k=>{const v=Math.max(1,3+bonus(k==='s'?1:2)+(R[k]||0)+(skilled(m,both?2:k==='s'?13:12)?2:0))*levelNow(m);return M[1]>1?v>>1:v;};
 const t=[...M[0]].reduce((n,k)=>n+one(k),0);return Math.max(0,(both?t>>1:t)+(o&&o.gear?o.gear('spell_points'):0));}
/* experience from this level to the next: the class's number for levels 1 and 2, then double each time, and from level 12 the same for
   everyone. Training takes it away again */
function expNeeded(cls,level){return level>=12?1024000:(EXP[cls]||1500)*Math.pow(2,Math.max(0,level-2));}
/* all the experience a hero has ever earned, training's included (1813:0b46) */
const expTotal=(cls,level,exp)=>{const d=Math.max(0,(level|0)-1),b=EXP[cls]||1500;return (exp||0)+(!d?0:d<12?b*Math.pow(2,d-1):b*1024+(d-11)*1024000);};
/* the score at an ending: experience a head in ten thousands, then the hours and minutes played (210b:2461) */
const score=(heroes,seconds)=>{const n=Math.max(1,heroes.length),e=Math.floor(heroes.reduce((t,m)=>t+expTotal(m.cls,m.level,m.exp),0)/n);return Math.floor(e/10000)*100000+Math.floor(seconds/3600)*100+Math.floor(seconds%3600/60);};
const trainingCost=level=>10*level*level;
/* the level each training ground can teach up to, by side and map */
const TEACHES={clouds:{28:10,30:15,73:20},dark:{29:30,31:50,37:200,43:100},swords:{49:200,53:20,63:150,92:40}};   // (game) Swords' from its program, 1454:1e8e
/* what each tavern sells, read off its own words: enough food for so many days, for so much gold. A day is three rests, one food a hero each */
const TAVERNS={clouds:{28:[5,10],30:[20,50],49:[40,100]},dark:{29:[5,10],31:[20,100],37:[40,250]},swords:{49:[40,250],53:[5,50],63:[40,0],92:[20,100]}};
/* temples, read off their own screens for heroes of level 1 and 9: a gift, then what the town adds for healing wounds, lifting a curse,
   the dead or stoned, and the eradicated. Wounds cost 10 a level, each ailment 10 a level, a curse 20, death or stone 100 */
const TEMPLES={clouds:{28:[10,0,0,50],30:[25,10,100,100],49:[100,100,300,550],74:[0,0,0,50]},dark:{29:[10,0,0,50],31:[25,10,100,100],37:[50,20,200,150],43:[100,100,300,550]},swords:{49:[100,100,300,550],53:[10,0,0,50],63:[100,50,300,150],92:[25,10,100,100]}};
const temple=(side,map)=>(TEMPLES[side]||{})[map]||TEMPLES.clouds[28];
/* what healing this hero costs (curses apart). hurt: below full hit points or down; ailments: how many; stone */
function healCost(t,level,hurt,ailments,stone){return (stone?100*level+t[3]:0)+(hurt?10*level+t[1]:0)+10*level*ailments;}
const curseCost=(t,level)=>20*level+t[2];
const XeenHeroes={temple,healCost,curseCost,TEMPLES,TAVERNS,maxHp,maxSp,expNeeded,expTotal,score,trainingCost,TEACHES,CLASS_SKILL,RACE_SKILL,HP,EXP};
if(typeof module!=='undefined'&&module.exports)module.exports=XeenHeroes;else root.XeenHeroes=XeenHeroes;
})(typeof self!=='undefined'?self:this);
