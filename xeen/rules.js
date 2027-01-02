// ---------- Xeen rules: the vanilla ruleset (rulesets/xeen/*.yaml) with any mods laid over it ----------
// The player asks this file for numbers (weapon damage, armour, prices, spell costs) instead of keeping its own.
// Mods come through the engine's shared loader (mod/mods.js). Our own code.
(function(root){
'use strict';
const FILES=['items','spells','monsters','characters'],M=(typeof module!=='undefined'&&module.exports)?require('../mod/mods.js'):root.RabMods;
const empty=()=>({items:null,spells:null,monsters:null,characters:null,loaded:false,version:null});
const WORLD=empty(),SWORDS=empty();let R=WORLD,BASE=null;   /* Swords of Xeen: World of Xeen's rules with its own files laid over (rulesets/xeen-swords) */
const newest=set=>Math.max(1,...Object.values(set).map(d=>d&&+d.version||0));
/* read the rulesets as they ship; mods are laid over them by lay(). Gives what could not be read, in words */
async function load(base){const Y=root.RabYaml,bad=[];
 const get=async f=>{let r;try{r=await fetch(base+f+'.yaml?v=20270102xe');if(!r.ok)throw new Error('the server answered '+r.status);return Y.parse(await r.text());}catch(e){bad.push('The rules in '+f.split('/').pop()+'.yaml could not be read: '+e.message+'.');return null;}};
 const read=async(dir,names)=>{const got=await Promise.all(names.map(f=>get(dir+f))),out={};names.forEach((f,i)=>{if(got[i])out[f+'.yaml']=got[i];});return out;};
 BASE={world:await read('',FILES),swords:await read('../xeen-swords/',['items','spells','monsters'])};lay([]);return bad;}
/* what a mod may put in place of what: the same kind of thing as the shipped rules have there. shape(list) is every kind of value each field of its entries takes */
const kindOf=v=>v===null?'nothing':Array.isArray(v)?'a list':typeof v==='object'?'a group of settings':{number:'a number',string:'words',boolean:'true or false'}[typeof v]||typeof v,plain=v=>!!v&&typeof v==='object'&&!Array.isArray(v),odd=v=>typeof v==='number'&&!isFinite(v);
/* v against samples of the shipped rules. Gives v without what does not fit (undefined when nothing is left), and says what was left out */
function fit(v,samples,at,say){const want=[...new Set(samples.map(kindOf))],drop=()=>{say(at+' should be '+want.join(' or ')+', not '+(odd(v)?'an endless number':kindOf(v))+'; it was left out');};if(!samples.length)return odd(v)?drop():v;if(!want.includes(kindOf(v))||odd(v))return drop();
 if(plain(v)){const S=samples.filter(plain),out={};for(const k of Object.keys(v)){if(k==='delete'||k==='aliases'||k==='retired'){out[k]=v[k];continue;}const r=fit(v[k],S.filter(x=>k in x).map(x=>x[k]),at+(at?', ':'')+k,say);if(r!==undefined)out[k]=r;}return out;}
 if(Array.isArray(v)){const S=samples.filter(Array.isArray).flat(),ids=S.some(x=>plain(x)&&'id' in x),out=[];for(let i=0;i<v.length;i++){const e=v[i],nm=plain(e)&&e.id!=null?'"'+e.id+'"':'entry '+(i+1);if(ids&&!(plain(e)&&(typeof e.id==='string'||typeof e.id==='number'))){say(at+', '+nm+' has no id; it was left out');continue;}const r=fit(e,S,at+', '+nm,say);if(r!==undefined)out.push(r);else if(!ids)return undefined;}if(ids&&!out.length){if(!v.length)say(at+' is an empty list, which changes nothing');return undefined;}return out;}
 return v;}
function fitting(mod,set,said){const yaml={};for(const f in mod.yaml){if(!(f in set)){yaml[f]=mod.yaml[f];continue;}let n=0;const r=fit(mod.yaml[f],[set[f]],'',t=>{if(n++<8)said.push(mod.name+'/'+f+': '+t.replace(/^,? ?/,'')+'.');});if(n>8)said.push(mod.name+'/'+f+': and '+(n-8)+' more like that.');if(r!==undefined)yaml[f]=r;}return Object.assign({},mod,{yaml});}
/* lay mods over the shipped rules (mod/mods.js; the last wins). A mod whose metadata names a game ('xeen' or 'xeen-swords') is for that one only. Gives the loader's remarks */
function lay(mods){if(!BASE)return [];const said=[],use=g=>(mods||[]).filter(m=>!m.meta||m.meta.game==null||String(m.meta.game)===g);
 const both=Object.assign({},BASE.world);for(const f in BASE.swords)both[f]=M.merge(both[f],BASE.swords[f]);
 for(const [into,set,g,ver] of [[WORLD,BASE.world,'xeen',newest(BASE.world)],[SWORDS,both,'xeen-swords',newest(BASE.swords)]]){const A=M.apply(set,use(g).map(m=>fitting(m,set,said)));said.push(...A.report);
  for(const f of FILES)into[f]=A.rules[f+'.yaml']||null;into.version=ver;into.loaded=!!into.items&&(into===WORLD||!!BASE.swords['items.yaml']);into.byId=null;}
 return [...new Set(said)];}
const version=a=>(a==='swords'?SWORDS:WORLD).version;
/* a monster's numbers as the ruleset (and any mod) has them, laid over what the player's own files say. side: 'clouds', 'dark' or 'swords' */
const FIELDS={name:'name',experience:'exp',hit_points:'hp',armour_class:'ac',speed:'speed',attacks:'attacks',strikes:'strikes',damage:'damage',damage_type:'dmgType',special:'special',to_hit:'hitChance',ranged:'ranged',kind:'kind',resist:'resist',
 gold:'gold',gems:'gems',item_drop:'drop',flying:'flying',picture:'image',attack_sound:'voc',hates:'hates',sways:'sways',look:'look',growl:'growl'};
function monsters(side,list){const S=side==='swords'?SWORDS:WORLD;if(!S.monsters||!S.monsters.monsters)return list;const at=new Map(S.monsters.monsters.map(m=>[m.id,m]));
 return list.map((m,i)=>{const r=at.get(side+'_'+i);if(!r)return m;const o=Object.assign({},m);for(const k in FIELDS)if(r[k]!=null)o[FIELDS[k]]=r[k];return o;});}
/* which game's numbers to answer with: 'swords', or World of Xeen's */
function use(game){R=game==='swords'&&SWORDS.loaded?SWORDS:WORLD;}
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
root.XeenRules={load,lay,use,version,monsters,FILES,item,material,power,slayer,statBonus,weaponDamage,armourValue,price,spell,spellCost,get data(){return R;}};
})(typeof self!=='undefined'?self:this);
