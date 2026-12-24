/* Goods in Xeen: what each class may use, where a thing is worn, what turns up in treasure and at the smith's, and what buying, selling,
   identifying and repairing cost. All of it read by us from the player's CD program (WORLD/XEEN.DAT; places are its segment:offset):
     who may use what 345e:2876 (masks at data 2296)     where things are worn 3128:1243     making a thing 1b98:4c68 (tables 47b4:14 to 47c9:0)
     the smiths' stock 3128:0aa0 (counts 4815:4) and when it changes 1b98:5373     prices 345e:29dd     Enchant and Recharge 2b95:0c66, 0ba6
   A thing here: {cat, mat, id, bonus, worn}. weapons, armour, jewellery: mat the material, id the kind; other: mat the kind, id its power.
   bonus: low 6 bits a slayer (weapons) or charges (other), 64 cursed, 128 broken. Our own code. */
(function(root){
'use strict';
const CURSED=64,BROKEN=128,CATS=['weapons','armour','jewellery','other'];
/* one bit for each class from Archer on; a set bit forbids. Knights and Paladins use everything, and so does everyone jewellery and the rest */
const BIT={Archer:1,Cleric:2,Sorcerer:4,Robber:8,Ninja:16,Barbarian:32,Druid:64,Ranger:128};
const NO={weapons:[0,86,86,86,86,86,86,0,6,239,239,239,2,4,4,4,4,6,70,70,70,70,94,70,0,4,239,86,86,86,70,70,70,70,0],armour:[0,0,0,68,100,116,125,255,255,85,0,0,0,0]};
const ELDER={35:86,36:2,37:4,38:70,40:70};   // Swords of Xeen's six extra weapons, from its own program
function mayUse(cls,g){const t=NO[g.cat],b=BIT[cls];return !t||!b||!(((g.cat==='weapons'&&ELDER[g.id])||t[g.id]||0)&b);}
/* where a thing goes: 1 one hand, 13 both hands, 4 bow, 3 body, 2 shield, 5 helm, 9 boots, 10 cloak, 6 gauntlets, 8 ring, 12 belt, 7 medals, 11 round the neck */
function place(g){const i=g.id;if(g.cat==='weapons')return i<=17?1:i<=29||i>33?13:4;
 if(g.cat==='armour')return i<=7?3:i===8?2:i===9?5:i===10?9:i<=12?10:6;
 if(g.cat==='jewellery')return i===1?8:i===2?12:i<=7?7:11;return 0;}
/* what stops this hero from putting g on: null, {full:'ring'|'medal'} or {by: the thing in the way} */
function stops(gear,g){const p=place(g),same=x=>x!==g&&x.worn&&x.cat===g.cat;
 if(g.cat==='weapons'){if(p===4){const o=gear.find(x=>same(x)&&x.worn===4);return o?{by:o}:null;}
  const o=gear.find(x=>same(x)&&(x.worn===1||x.worn===13));if(o)return {by:o};
  if(p===13){const s=gear.find(x=>x.cat==='armour'&&x.worn===2);if(s)return {by:s};}return null;}
 if(p===8||p===7)return gear.filter(x=>same(x)&&x.worn===p).length>1?{full:p===8?'ring':'medal'}:null;
 const o=gear.find(x=>same(x)&&x.worn===p);if(o)return {by:o};
 if(p===2){const w=gear.find(x=>x.cat==='weapons'&&x.worn===13);if(w)return {by:w};}
 return null;}
/* ---------- making a thing ---------- */
const R=(...a)=>{const o=[[0,0]];for(let i=0;i<a.length;i+=2)o.push([a[i],a[i+1]]);return o;};   // by level: from, to
const ELEM=[R(1,3,2,5,3,6,4,7,5,8,8,8),R(1,3,2,5,3,6,4,7,6,7,7,7),R(1,2,1,3,2,4,3,5,4,5,5,5),R(1,2,1,3,2,4,3,4,4,5,5,5),R(1,3,2,5,3,6,4,7,5,8,8,8),R(1,1,1,1,1,2,2,2,2,3,3,3)],ELEM0=[0,8,15,20,25,33];
const ATTR=[R(1,4,2,5,3,6,4,7,6,10,10,10),R(1,3,2,5,3,6,4,7,5,8,8,8),R(1,3,2,5,3,6,4,7,5,8,8,8),R(1,3,2,5,3,6,4,7,5,8,8,8),R(1,2,1,3,2,4,3,5,4,6,6,6),R(1,2,2,3,3,4,4,5,5,6,6,6),
 R(1,2,1,3,2,4,3,4,4,5,5,5),R(1,2,1,3,2,4,3,5,4,6,6,6),R(1,2,1,3,2,4,3,4,4,5,5,5),R(1,2,1,4,3,6,5,8,7,10,10,10)],ATTR0=[0,10,18,26,34,40,46,51,57,62];
const METAL=[R(1,4,3,7,4,8,5,9,8,9,9,9),R(1,4,2,6,4,7,6,10,9,13,13,13)],POWER=[[0,0],[1,15],[16,30],[31,40],[41,50],[51,60],[61,73],[61,73]];
const upto=(v,list)=>{let i=0;while(i<list.length&&v>list[i])i++;return i;};
/* level 1 to 6. kind: 0 anything, 1 a weapon, 2 armour, 3 the lesser things; rnd(a,b): a whole number from a to b */
/* want: {cat, id} the very thing, for a script that names it; its material is thrown for all the same */
function make(level,kind,rnd,want){level|=0;if(level<1)return null;let who=rnd(1,100);const which=rnd(1,level>=6?80:100);if(kind===1)who=35;else if(kind===2)who=60;else if(kind===3)who=100;
 let cat,id;const w=()=>which<=30?rnd(1,6):which<=60?rnd(7,17):which<=85?rnd(18,29):rnd(30,33);
 if(level===1){if(who<=40){cat=0;id=w();}else if(who<=85){cat=1;id=rnd(1,7);}else{cat=3;id=rnd(1,9);}}
 else if(who<=35){cat=0;id=w();}
 else if(who<=60){cat=1;id=which<=70?rnd(1,7):8;}
 else{const t=[[10,1,9],[20,1,13],[35,2,1],[45,1,10],[55,1,11,12],[65,2,2],[75,2,3,7],[80,2,8,10],[1e9,3,1,9]].find(x=>which<=x[0]);cat=t[1];id=t[3]?rnd(t[2],t[3]):t[2];}
 if(want){cat=CATS.indexOf(want.cat);id=want.id;}
 const g={cat:CATS[cat],mat:0,id,bonus:0,worn:0,v:2},lv=Math.min(level,6),how=rnd(1,100);
 if(cat===3){const p=POWER[Math.min(level,7)];g.mat=id;g.id=rnd(p[0],p[1]);g.bonus=rnd(1,8)+2;return g;}
 if(level===1)return g;
 const sort=cat===2?(how<=20?3:how<=60?1:2):(how<=70?3:how<=98?1:2),r=rnd(1,100);
 if(sort===1){const i=upto(r,[25,45,60,75,95]);g.mat=ELEM0[i]+rnd(...ELEM[i][lv]);}
 else if(sort===2){const i=upto(r,[15,25,35,50,65,80,85,90,95]);g.mat=58+ATTR0[i]+rnd(...ATTR[i][lv]);}
 else{const i=level!==7&&r<=70?0:1;g.mat=36+(i?9:0)+rnd(...METAL[i][lv]);}
 if(cat===0&&rnd(1,20)===10)g.bonus=rnd(1,6);
 return g;}
/* ---------- the smiths. Four of them on each side; how many things of each level each one has; at most 8 of a kind ---------- */
const SMITHS={clouds:[28,30,73,49],dark:[29,31,37,43]};
const COUNTS={clouds:[[15,5,5,5],[5,10,5,5],[0,5,10,5],[0,0,0,5]],dark:[[10,5,0,5],[10,5,5,5],[0,5,5,10],[0,5,10,0]]};
function stock(side,slot,rnd){const s=side==='clouds'?'clouds':'dark',out={weapons:[],armour:[],jewellery:[],other:[]};
 for(let lv=0;lv<4;lv++)for(let n=COUNTS[s][lv][slot];n>0;n--){const g=make(lv+(s==='dark'&&slot>=2?3:1),0,rnd);if(g&&out[g.cat].length<8)out[g.cat].push(g);}
 return out;}
const smithOf=(side,map)=>Math.max(0,SMITHS[side==='clouds'?'clouds':'dark'].indexOf(map));
/* new goods when a day ending in 1 begins, or when more than a day passes at once */
const restocks=(day,min)=>day%10===1||min>1440;
/* ---------- what it costs. full: the thing's price (rules.js). merchant: the hero selling has that skill ---------- */
const cost=(full,what,merchant)=>Math.max(1,Math.floor(full/(what==='sell'?(merchant?1:2):what==='fix'?10:what==='identify'?100:1)));
/* Enchant: only a plain weapon or piece of armour; how strong: up to the caster's level / 5 + 1, at most 5 */
function enchant(g,level,rnd){if((g.cat!=='weapons'&&g.cat!=='armour')||g.mat||g.bonus||(g.cat==='weapons'&&g.id===34))return false;
 const m=make(Math.min(5,rnd(1,Math.floor(level/5)+1)),g.cat==='weapons'?1:2,rnd);g.mat=m.mat;g.bonus=m.bonus;return true;}
/* Recharge: not everything holds a charge (kinds 10 and up do not), nor does power 53 */
function recharge(g,rnd){if(g.cat!=='other'||g.mat>9||g.id===53||!g.id)return false;g.bonus=(g.bonus&~63)|Math.min(63,(g.bonus&63)+rnd(1,6));return true;}
/* what an elemental material keeps off when it is worn (armour, jewellery): by material number (data 20b4) */
const GUARD=[0,5,7,9,12,15,20,25,30,5,7,9,12,15,20,25,5,10,15,20,25,10,15,20,25,40,5,7,9,11,13,15,20,25,5,10,20];
const XeenGoods={GUARD,CURSED,BROKEN,CATS,mayUse,place,stops,make,stock,smithOf,restocks,cost,enchant,recharge};
if(typeof module!=='undefined'&&module.exports)module.exports=XeenGoods;else root.XeenGoods=XeenGoods;
})(typeof self!=='undefined'?self:this);
