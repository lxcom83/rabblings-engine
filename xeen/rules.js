// ---------- Xeen rules: the vanilla ruleset (rulesets/xeen/*.yaml) with any mods laid over it ----------
// The player asks this file for numbers (weapon damage, armour, prices, spell costs) instead of keeping its own.
// Mods override entries by id (later mods win) or add new ones. Our own code.
(function(root){
'use strict';
const FILES=['items','spells','monsters','characters'];
const WORLD={items:null,spells:null,monsters:null,characters:null,loaded:false};
let SWORDS=null,R=WORLD;   /* Swords of Xeen: the same rules with its own few changes laid over (rulesets/xeen-swords) */
/* lay a mod's lists over the base, entry by entry, matched by id */
function overlay(base,mod){if(!mod)return base;if(!base)return mod;const out=Object.assign({},base);
 for(const k of Object.keys(mod)){const a=base[k],b=mod[k];
  if(Array.isArray(a)&&Array.isArray(b)&&b.every(x=>x&&typeof x==='object'&&'id' in x)){const list=a.map(x=>Object.assign({},x));
   for(const e of b){const i=list.findIndex(x=>x.id===e.id);if(i>=0)list[i]=Object.assign(list[i],e);else list.push(e);}out[k]=list;}
  else if(a&&b&&typeof a==='object'&&typeof b==='object'&&!Array.isArray(a))out[k]=Object.assign({},a,b);else out[k]=b;}
 return out;}
async function load(base,mods){const Y=root.RabYaml,R=WORLD;
 const get=async f=>{try{const r=await fetch(base+f+'.yaml');return r.ok?Y.parse(await r.text()):null;}catch(e){return null;}};
 const got=await Promise.all(FILES.map(get));FILES.forEach((f,i)=>R[f]=got[i]);const own=await Promise.all(['items','spells'].map(f=>get('../xeen-swords/'+f)));
 for(const m of (mods||[]))for(const f of FILES)if(m[f])R[f]=overlay(R[f],m[f]);
 R.loaded=!!R.items;SWORDS=Object.assign({},R,{items:overlay(R.items,own[0]),spells:overlay(R.spells,own[1]),loaded:R.loaded&&!!own[0]});return R;}
/* which game's numbers to answer with: 'swords', or World of Xeen's */
function use(game){R=game==='swords'&&SWORDS?SWORDS:WORLD;}
const find=(list,id)=>list?list.find(x=>x.id===id)||null:null;
const CAT={weapons:'weapons',armour:'armour',jewellery:'accessories',other:'other'};
function item(cat,id){return R.items?find(R.items[CAT[cat]],id):null;}
function material(id){return id&&R.items?find(R.items.materials,id):null;}
/* a weapon's damage: its dice, plus a metal's bonus (elemental materials add their own kind of damage, returned apart) */
function weaponDamage(g){const w=item('weapons',g.id);if(!w)return null;const m=material(g.mat);
 return {dice:w.damage.dice,sides:w.damage.sides,bonus:(m&&m.metal?m.damage:0)+(g.v?0:(g.bonus||0)&63),element:m&&m.element?{kind:m.element,amount:m.damage}:null};}
function armourValue(g){const a=item('armour',g.id);if(!a)return null;const m=material(g.mat);return a.armour_class+(m&&m.metal?m.armour_class:0)+(g.v?0:(g.bonus||0)&63);}   /* the game's items (v: 2) hold no bonus there; our older treasure keeps its +bonus */
function slayer(g){if(!g||!g.v||g.cat!=='weapons'||!R.items||!R.items.weapon_slayers)return null;return find(R.items.weapon_slayers,(g.bonus||0)&63);}
/* a price as the game works it out: the base price changed by a metal (wooden a tenth ... gold and up many times), with
   elemental and attribute materials adding their worth. Selling fetches half. */
/* other items carry a power: their material is the kind (rod, wand, potion ...), their item number the power, their bonus the charges */
function power(g){if(!g||g.cat!=='other'||!(g.mat>=1)||!R.items||!R.items.item_powers)return null;const p=find(R.items.item_powers,g.id);if(!p)return null;
 const s=p.spell<76?spell(p.spell):null;return {name:p.name,spell:s?s.name:null,charges:(g.bonus||0)&63};}
function price(g){if(!g)return 0;
 /* the kind's price and the power's (both the game's) */
 if(power(g)){const k=item('other',g.mat),p=find(R.items.item_powers,g.id);return Math.max(1,(k?k.price:0)+(p&&p.price||0));}
 const it=item(g.cat,g.id);if(!it)return 0;let p=it.price||0;const m=material(g.mat);
 if(m){if(m.metal){const k=[0.1,0.25,0.5,0.75][m.id-37];p=k!==undefined?Math.floor(p*k):p*m.price_factor;}
  else if(m.element)p+=m.price_add||0;else if(m.attribute)p+=(m.bonus||0)*100;}
 return Math.max(1,p);}
/* a stat's bonus (the game's table): -5 for a stat under 3 ... +20 at 250 and over */
function statBonus(v){const T=R.characters&&R.characters.stat_bonus;if(!T)return Math.floor(((v|0)-10)/2);let i=0;while(i<23&&T.thresholds[i]<=v)i++;return T.bonuses[i]|0;}
function spell(idOrName){if(!R.spells)return null;return typeof idOrName==='number'?find(R.spells.spells,idOrName):R.spells.spells.find(s=>s.name===idOrName)||null;}
function spellCost(s,level){if(!s)return 0;return s.spell_points!=null?s.spell_points:(s.spell_points_per_level||0)*Math.max(1,level||1);}
root.XeenRules={load,use,overlay,item,material,power,slayer,statBonus,weaponDamage,armourValue,price,spell,spellCost,get data(){return R;}};
})(typeof self!=='undefined'?self:this);
