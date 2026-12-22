// Realms of Arkania difficulty: an easier (or harder) Star Trail, on top of whichever combat rules are chosen.
// Tuned by simulation: a 3-monster fight the ready-made party wins 41-64% of the
// time on Classic is won about 82-91% on Adventurer, about 17-36% on Expert, and nearly always on Story.
// Same four steps as the Xeen player. Classic changes nothing at all, so the game's own balance stays the default.
// It is applied to the fighters after they are built, never to the heroes themselves, so a save made on one level
// plays the same on any other and nothing about a hero is changed for good.
(function(root){
'use strict';
const LEVELS={
  //            monsters: life x, attack/parry +, damage +      heroes: attack/parry +   extra life healed each night
  story:     {name:'Story',     why:'For the tale. Monsters are weaker and slower to land a blow, and nights heal far more; your heroes rarely fall.',
              mLife:0.7, mAT:-2,mPA:-2,mDmg:-1,  hAT:+2,hPA:+1,  restLife:4},
  adventurer:{name:'Adventurer',why:'Easier fights and quicker healing, but a careless party can still be beaten.',
              mLife:0.9, mAT:-1,mPA:0, mDmg:0,   hAT:+1,hPA:0,   restLife:2},
  classic:   {name:'Classic',   why:'Star Trail exactly as it was made: The Dark Eye rules, and famously unforgiving.',
              mLife:1,   mAT:0, mPA:0, mDmg:0,   hAT:0, hPA:0,   restLife:0},
  expert:    {name:'Expert',    why:'Tougher, harder-hitting monsters, for parties that know the game well.',
              mLife:1.1, mAT:+1,mPA:0, mDmg:0,   hAT:0, hPA:0,   restLife:0}};
const ORDER=['story','adventurer','classic','expert'];
const get=k=>LEVELS[k]||LEVELS.classic;

const shift=(d,n)=>d&&n?{...d,plus:(d.plus||0)+n}:d;
// A monster fighter (from ROA2FIGHT.monsterFighter, or a battle unit built from one). Changes it in place and returns it.
function monster(f,k){const D=get(k);if(D===LEVELS.classic||!f)return f;
  if(D.mLife!==1){f.life=Math.max(1,Math.round(f.life*D.mLife));f.lifeMax=Math.max(1,Math.round(f.lifeMax*D.mLife));}
  f.attack+=D.mAT;f.parry+=D.mPA;
  f.damage=shift(f.damage,D.mDmg);if(f.damage2)f.damage2=shift(f.damage2,D.mDmg);
  if(f.missile){f.missile={...f.missile,value:f.missile.value+D.mAT,damage:shift(f.missile.damage,D.mDmg)};}
  return f;}
// A hero fighter (from ROA2FIGHT.heroFighter). Life is the hero's own and is never touched.
function hero(f,k){const D=get(k);if(D===LEVELS.classic||!f)return f;
  f.attack+=D.hAT;f.parry+=D.hPA;if(f.missile)f.missile={...f.missile,value:f.missile.value+D.hAT};return f;}
// After a night's sleep: the extra life the easier levels give back, to heroes who are alive, fed and not ill.
function rest(party,k,isIll){const D=get(k),log=[];if(!D.restLife)return log;
  for(const h of party){if(!(h.life>0)||h.fed===false||(isIll&&isIll(h)))continue;
    const l=Math.min(D.restLife,h.lifeMax-h.life);if(l>0){h.life+=l;log.push(h.name+' recovers '+l+' more life ('+D.name+').');}}
  return log;}

const api={LEVELS,ORDER,get,monster,hero,rest};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ROA2DIFF=api;
})(this);
