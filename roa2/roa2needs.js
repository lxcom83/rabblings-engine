/* Star Trail: hunger and thirst, as the original's program keeps them (read from STAR.EXE, stubs 98, 99, 135 and 153;
   see FORMATS.md, "Hunger and thirst"). Both run from 0 (sated) to 100. Works in the browser and in node.
   Every hour a standing hero gets hungrier by 2 and thirstier by 4; asleep, by 0 and 1. Past 90 the hero eats or drinks
   by themselves if anybody in the party has something. At 100 every hour awake costs a life point. A camp feeds
   everyone hungrier than 60 and thirstier than 70. What food is worth stands in ITEMS.DAT (kind 8: byte 4 is 1 for food
   and 0 for drink, byte 5 how much). A water skin holds two drinks. */
(function(root){
'use strict';
const NEEDS={hunger_per_hour:2,thirst_per_hour:4,asleep_divides_by:3,eat_above:90,drink_above:90,camp_eat_above:60,camp_drink_above:70,
  starving_costs:1,meal:90,           // an inn's or a tavern's meal takes 90 off both
  water_skin:30,skin_drinks:2,empty_bottle:31,beer:23,bread_bag:184,magic_skin:185};
const cl=v=>Math.max(0,Math.min(100,v));
const init=h=>{if(h.hunger==null)h.hunger=0;if(h.thirst==null)h.thirst=0;return h;};
const alive=h=>h.life>0;
const packs=(first,party)=>[first,...party.filter(h=>h!==first&&alive(h))];
const food=(items,x)=>{const it=items[x.item-1];return it&&it.type===8?it:null;};
const has=(party,id)=>party.some(h=>alive(h)&&h.items.some(x=>x.item===id));
// one ration (or any other food) out of a pack: {from, name} or null
function eat(h,party,items){init(h);for(const o of packs(h,party)){let k=-1;o.items.forEach((x,i)=>{const f=food(items,x);if(f&&f.group===1&&x.item!==NEEDS.bread_bag&&k<0)k=i;});
    if(k>=0){const f=food(items,o.items[k]);o.items.splice(k,1);h.hunger=cl(h.hunger-f.row);return {from:o,name:f.name};}}return null;}
function drink(h,party,items){init(h);for(const o of packs(h,party)){
    // water first (a skin is only half as good empty), then beer and wine
    const list=o.items.filter(x=>{const f=food(items,x);return f&&f.group===0&&x.item!==NEEDS.magic_skin&&!(x.item===NEEDS.water_skin&&(x.used||0)>=NEEDS.skin_drinks);});
    const x=list.find(q=>q.item===NEEDS.water_skin)||list[0];if(!x)continue;const f=food(items,x);
    if(x.item===NEEDS.water_skin)x.used=(x.used||0)+1;else o.items.splice(o.items.indexOf(x),1);
    h.thirst=cl(h.thirst-f.row);return {from:o,name:f.name};}return null;}
const fillSkins=party=>{let n=0;for(const h of party)for(const x of h.items)if(x.item===NEEDS.water_skin&&x.used){delete x.used;n++;}return n;};
// hours pass. Returns what happened: [{who, kind:'eat'|'drink'|'hungry'|'thirsty', from, name}]
function pass(party,hours,items,opt={}){const out=[],told=new Set();for(let t=0;t<hours;t++)for(const h of party.filter(alive)){init(h);const div=opt.asleep?NEEDS.asleep_divides_by:1;
      if(has(party,NEEDS.bread_bag))h.hunger=0;
      else{if(h.hunger>NEEDS.eat_above){const r=eat(h,party,items);if(r)out.push({who:h,kind:'eat',...r});}
        if(h.hunger<100)h.hunger=cl(h.hunger+Math.trunc(NEEDS.hunger_per_hour/div));
        else{if(!opt.asleep)h.life-=NEEDS.starving_costs;if(!told.has(h.name+'h')){told.add(h.name+'h');out.push({who:h,kind:'hungry'});}}}
      if(has(party,NEEDS.magic_skin))h.thirst=0;
      else{if(h.thirst>NEEDS.drink_above){const r=drink(h,party,items);if(r)out.push({who:h,kind:'drink',...r});}
        if(h.thirst<100)h.thirst=cl(h.thirst+Math.trunc(NEEDS.thirst_per_hour/div));
        else{if(!opt.asleep)h.life-=NEEDS.starving_costs;if(!told.has(h.name+'t')){told.add(h.name+'t');out.push({who:h,kind:'thirsty'});}}}
      if(h.life<0)h.life=0;}
  return out;}
// making camp: whoever is hungry enough eats, whoever is thirsty enough drinks
function camp(party,items){const out=[];for(const h of party.filter(alive)){init(h);if(h.hunger>NEEDS.camp_eat_above){const r=eat(h,party,items);if(r)out.push({who:h,kind:'eat',...r});}
    if(h.thirst>NEEDS.camp_drink_above){const r=drink(h,party,items);if(r)out.push({who:h,kind:'drink',...r});}}return out;}
const meal=party=>{for(const h of party.filter(alive)){init(h);h.hunger=cl(h.hunger-NEEDS.meal);h.thirst=cl(h.thirst-NEEDS.meal);}};
const api={NEEDS,init,eat,drink,fillSkins,pass,camp,meal};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ROA2NEEDS=api;
})(typeof window!=='undefined'?window:globalThis);
