/* Star Trail: poisons and burning lights, as the original's program runs them (read from STAR.EXE: overlay 166 for the
   course of a poison, 97 for giving and curing one, the resident clock for torches and lanterns; see FORMATS.md, "Poisons").
   A poison moves on every five minutes of the game's clock, a light every fifteen. A hero keeps
   h.poisons = {number: {state:'on'|'off', n, strength, agility, astral, set}}; 'off' is the time after a cure in which what
   it took comes back. Lines are POISON.LTX numbers. Works in the browser and in node. */
(function(root){
'use strict';
// level: how hard to treat and what the cure spell costs; healer: how much worse a healer's chance gets; name: GLOBLTXT.LTX
const POISONS=[null,{level:6,healer:-30,name:392},{level:5,healer:-25,name:393},{level:4,healer:-20,name:394},{level:5,healer:-25,name:395},{level:5,healer:-25,name:396},{level:4,healer:-20,name:397},{level:10,healer:-50,name:398},{level:12,healer:-60,name:399},{level:15,healer:-75,name:400}];
const [SHURIN,ARAX,FEAR,SLEEP,GLUE,TOADSTOOL,LOTUS,KUKRIS,BANE]=[1,2,3,4,5,6,7,8,9];
const NEGATIVE=7,MAGIC_CLASS=7,TORCH=22,LANTERN=249,DARK_LANTERN=25,TORCH_BURNS=10,LANTERN_BURNS=100;
const alive=h=>h.life>0,keys=h=>Object.keys(h.poisons||{}).map(Number).filter(k=>POISONS[k]&&h.poisons[k]&&typeof h.poisons[k]==='object').sort((a,b)=>a-b);
// attr changes a quality (never below 0) and says by how much it really did; back gives exactly that much back
const quality=(h,i)=>{const v=h.attributes&&h.attributes[Object.keys(h.attributes)[i]];return v&&typeof v==='object'?v:null;};
const attr=(h,i,n)=>{const v=quality(h,i);if(!v)return 0;const was=v.now;v.now=Math.max(0,v.now+n);return v.now-was;};
const back=(h,i,n)=>{const v=quality(h,i);if(v&&n)v.now-=n;};
const value=(h,i)=>{const v=h.attributes&&h.attributes[Object.keys(h.attributes)[i]];return v&&typeof v==='object'?v.now:1;};
const hurt=(h,n)=>{h.life=Math.max(0,h.life-Math.max(0,n));};
const FEARS=[0,...Array.from({length:7},(_,i)=>NEGATIVE+i)];
const fear=(h,p)=>{p.took=FEARS.map(i=>attr(h,i,i?2:-2));},calm=(h,p)=>FEARS.forEach((i,k)=>back(h,i,p.took?p.took[k]:i?2:-2));
const poisoned=h=>keys(h).find(k=>h.poisons[k].state==='on')||0;
// false: already in the blood, dead, or (bane dust) somebody without magic
function give(h,k){if(!alive(h)||!POISONS[k]||(h.poisons||{})[k]||k===BANE&&(h.class||0)<MAGIC_CLASS)return false;(h.poisons||(h.poisons={}))[k]={state:'on',n:0};return true;}
function cure(h){const k=poisoned(h);if(!k)return 0;Object.assign(h.poisons[k],{state:'off',n:0});return k;}
const cureAll=h=>{let n=0;while(cure(h))n++;return n;};
const drop=(h,k)=>{delete h.poisons[k];if(!keys(h).length)delete h.poisons;};
const asleep=h=>!!(h.poisons&&h.poisons[SLEEP]&&h.poisons[SLEEP].set);
// five minutes of every poison a hero has. log gets {who, line, by}
function step(h,rng,log){const d=(n,s,add)=>{let t=add||0;for(let i=0;i<n;i++)t+=1+Math.floor(rng()*s);return t;},say=(line,by)=>log.push({who:h,line,by});
  for(const k of keys(h)){if(!alive(h))return;const p=h.poisons[k],on=p.state==='on';
    if(k===SHURIN){if(on){hurt(h,d(1,6));if(p.n>=6&&alive(h)){if(value(h,6)>0){p.strength=(p.strength||0)+1;attr(h,6,-1);}if(value(h,4)>0){p.agility=(p.agility||0)+1;attr(h,4,-1);}}}
      // the program asks for "not n, divided by 12", so a point comes back only each time its counter is at 0: at the cure and every 128 steps
      else{if(!p.strength&&!p.agility){drop(h,k);continue;}if(p.n===0){if(p.strength){p.strength--;back(h,6,-1);}if(p.agility){p.agility--;back(h,4,-1);}}}}
    else if(k===ARAX){if(on){if(p.n>=2&&!p.set){p.set=1;p.strength=-attr(h,6,-2);p.agility=-attr(h,4,-2);say(4);}if(p.n>=120)p.state='off';}
      if(p.state==='off'){if(p.set){back(h,6,-p.strength);back(h,4,-p.agility);say(5);}drop(h,k);continue;}}
    else if(k===FEAR){if(on){if(!p.set){p.set=1;fear(h,p);say(6);}if(p.n>=7)p.state='off';}if(p.state==='off'){if(p.set){calm(h,p);say(7);}drop(h,k);continue;}}
    else if(k===SLEEP){if(on){if(!p.set){p.set=1;say(8);}if(p.n>=20)p.state='off';}if(p.state==='off'){if(p.set)say(9);drop(h,k);continue;}}
    else if(k===BANE){if(on){if(p.n>=d(3,6))p.state='off';const n=d(1,6,2);if((h.astral||0)>=n){h.astral-=n;p.astral=(p.astral||0)+n;say(10,n);}}
      if(p.state==='off'){if(!p.astral){drop(h,k);continue;}if(p.n%12===0){p.astral--;h.astral=Math.min(h.astralMax||0,(h.astral||0)+1);say(11);}}}
    else{const lasts=k===GLUE?d(2,6):k===TOADSTOOL?48:k===LOTUS?24:3;
      if(!on||k===GLUE&&p.n>=lasts){drop(h,k);continue;}
      if(k===GLUE){if(p.n%12===0)hurt(h,d(2,6,-3));}else if(k===TOADSTOOL){if(p.n%12===0)hurt(h,d(1,6,2));}else if(k===LOTUS)hurt(h,d(2,6));else hurt(h,d(50,6));
      if(p.n>=lasts){drop(h,k);continue;}}
    p.n=p.n>=127?0:p.n+1;}
  // nobody lives without any strength or agility
  if(h.poisons&&alive(h)&&(value(h,6)<=0||value(h,4)<=0)){settle(h);h.life=0;}}
// gives back everything the poisons took (when a hero dies of them, or is brought back)
function settle(h){for(const k of keys(h)){const p=h.poisons[k];if(k===FEAR){if(p.set)calm(h,p);}else{if(p.strength)back(h,6,-p.strength);if(p.agility)back(h,4,-p.agility);}}delete h.poisons;}
function pass(party,steps,rng=Math.random){const log=[];for(let i=0;i<steps;i++)for(const h of party)if(h.poisons){const was=alive(h);if(!was){settle(h);continue;}step(h,rng,log);if(!alive(h)){if(h.poisons)settle(h);log.push({who:h,line:44});}}return log;}
// quarters of an hour of light: a burnt torch is gone, an empty lantern goes dark
function burn(party,quarters){const out=[];if(quarters>0)for(const h of party)for(const x of [...h.items||[]]){if(x.item!==TORCH&&x.item!==LANTERN)continue;x.burn=(x.burn==null?x.item===TORCH?TORCH_BURNS:LANTERN_BURNS:x.burn)-quarters;
    if(x.burn<=0){out.push({who:h,item:x.item});if(x.item===TORCH)h.items.splice(h.items.indexOf(x),1);else{x.item=DARK_LANTERN;delete x.burn;}}}return out;}
const api={POISONS,TORCH_BURNS,LANTERN_BURNS,poisoned,asleep,give,cure,cureAll,settle,pass,burn};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ROA2POISON=api;
})(typeof window!=='undefined'?window:globalThis);
