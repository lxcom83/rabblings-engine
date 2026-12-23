/* World of Xeen heroes' conditions: the sixteen things that can be wrong with one, what they do to the seven statistics, what the hours do
   to them, wounds, unconsciousness and death. Read by us from the player's CD program (WORLD/XEEN.DAT, segment:offset): the list 1b98:0047
   and data 2ec0, statistics 1813:21b8 and 1b98:0414 (ages 47b4:0, 47b1:0), the hours 1b98:42fe, wounds 1813:2022, saving throws 2667:1392.
   A hero keeps them in m.cond by name; the number is how bad it is. Our own code. */
(function(root){
'use strict';
const NAMES=['cursed','heartbroken','weak','poisoned','diseased','insane','inlove','drunk','asleep','depressed','confused','paralysed','unconscious','dead','stone','eradicated'];
const WORDS={cursed:'cursed',heartbroken:'heartbroken',weak:'weak',poisoned:'poisoned',diseased:'diseased',insane:'insane',inlove:'in love',drunk:'drunk',asleep:'asleep',depressed:'depressed',confused:'confused',
 paralysed:'paralysed',unconscious:'unconscious',dead:'dead',stone:'turned to stone',eradicated:'eradicated'};
/* the worst of them, by number; 16: nothing wrong. No hit points left counts as unconscious (older saves have no more to say) */
function worst(m){const c=m.cond||{};for(let i=15;i>=0;i--)if(c[NAMES[i]]||(i===12&&m.hp<=0))return i;return 16;}
const gone=m=>{const w=worst(m);return w>=13&&w<=15;};        // dead, stone or eradicated: no rest or potion helps
const able=m=>{const w=worst(m);return w<8||w===9||w===10||w===16;};
/* what a hero's state does to a statistic (0 might, 1 intellect, 2 personality, 3 endurance, 4 speed, 5 accuracy, 6 luck); the dead have none to change */
const EFFECT={cursed:[0,0,0,0,0,0,-1],poisoned:[-1,0,0,0,-1,-1,0],diseased:[0,-1,-1,-1,0,0,0],insane:[1,-1,-1,0,1,-1,0],heartbroken:[-1,-1,-1,-1,-1,-1,-1],weak:[-1,-1,-1,-1,-1,-1,-1],inlove:[1,1,1,1,1,1,1],drunk:[-1,-1,1,-1,-1,-1,1]};
function statChange(m,i){const c=m.cond||{};if(c.dead||c.stone||c.eradicated)return 0;let t=0;for(const k in EFFECT)if(c[k])t+=EFFECT[k][i]*Number(c[k]);return t;}
/* age: the body fails, the mind ripens, luck does not care */
const AGES=[1,6,11,18,36,51,76,101,201],BODY=[-250,-50,-20,-10,0,-2,-5,-10,-20,-50],MIND=[-250,-50,-20,-10,0,2,5,10,20,50];
function ageChange(age,i){if(i>5)return 0;let k=0;while(k<9&&AGES[k]<=age)k++;return (i===1||i===2?MIND:BODY)[k];}
/* every eight hours (at midnight, 8 and 4). stat(m,i): the statistic as it is now; save(m,kind); rnd(a,b) */
function eightHours(ms,o){let died=false;for(const m of ms){const c=m.cond||(m.cond={}),n=k=>Number(c[k]||0),set=(k,v)=>{if(v>0)c[k]=v;else delete c[k];};
  if(!n('dead')&&!n('stone')&&!n('eradicated'))for(let i=0;i<7;i++)if(o.stat(m,i)<1){c.dead=1;died=true;break;}
  if(n('heartbroken')){set('heartbroken',n('heartbroken')+1);if(n('heartbroken')>10){delete c.heartbroken;c.depressed=1;}}
  for(const k of ['confused','asleep','paralysed','weak'])delete c[k];
  for(const [k,kind] of [['poisoned',3],['diseased',4]])if(n(k)){if(o.rnd(1,10)===1&&o.save(m,kind))delete c[k];else set(k,(n(k)*2)&255);}
  if(n('insane'))set('insane',(n('insane')+1)&255);
  for(const k of ['dead','stone','eradicated'])if(n(k))set(k,Math.min(255,n(k)+1));
  if(n('inlove')){set('inlove',n('inlove')+1);if(n('inlove')>10){delete c.inlove;c.heartbroken=1;}}
  if(n('drunk')){c.weak=n('drunk');delete c.drunk;}
  if(n('depressed'))set('depressed',(n('depressed')+1)%4);}
 return died;}
/* a little while passes: confusion and paralysis may lift */
function aWhile(ms,o){for(const m of ms){const c=m.cond;if(!c)continue;
  if(c.confused&&o.rnd(1,3)===1){if(o.save(m,0))delete c.confused;else c.confused=Math.max(1,Number(c.confused)-1);}
  if(c.paralysed&&o.rnd(1,5)===1){const v=Number(c.paralysed)-1;if(v>0)c.paralysed=v;else delete c.paralysed;}}}
/* a wound. Below nothing by more than the hero's whole strength is death; by ten or more (or dying) breaks the armour worn. Returns what became of them */
function wound(m,dmg,max){m.hp-=Math.max(0,dmg);let broken=m.hp<=-10,end='';const c=m.cond||(m.cond={});
 if(m.hp<1){if(m.hp+max<1){c.dead=c.dead||1;end='dead';broken=true;m.hp=Math.min(m.hp,0);}else{c.unconscious=1;end='unconscious';}
  if(broken)for(const g of (m.gear||[]))if(g.cat==='armour'&&g.worn&&g.v)g.bonus=(g.bonus||0)|128;}
 return end;}
/* healing up to a mark: whoever has hit points again wakes */
function heal(m,hp){if(gone(m))return;m.hp=hp;if(m.hp>0&&m.cond)delete m.cond.unconscious;}
/* a saving throw against ordinary things (0): the bonus for twice the hero's luck, and the level, against 20; against magic 1, fire 2, electricity 3, cold 4, poison 5, energy 6: that resistance against 40 */
function save(kind,luckBonus,level,resist,rnd){const v=kind?resist:luckBonus+level;return rnd(1,v+(kind?40:20))<=v;}
const XeenHealth={NAMES,WORDS,worst,gone,able,statChange,ageChange,eightHours,aWhile,wound,heal,save};
if(typeof module!=='undefined'&&module.exports)module.exports=XeenHealth;else root.XeenHealth=XeenHealth;
})(typeof self!=='undefined'?self:this);
