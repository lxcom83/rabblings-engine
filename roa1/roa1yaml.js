// Realms of Arkania 1 (Blade of Destiny): the rules and values of the player's copy as a YAML file for modders.
// Nothing here holds game data: every number and name is read from the files the player opened.
(function(root){
'use strict';
const title=t=>String(t||'').replace(/\n/g,' ').trim().toLowerCase().replace(/(^|[ -])\p{L}/gu,c=>c.toUpperCase());
// A small YAML writer: plain maps, lists, strings and numbers.
const plain=x=>typeof x==='number'||typeof x==='boolean'?String(x):x===null||x===undefined?'null':/^[\w][\w .,'()\/!&+-]*$/.test(x)&&!/^(yes|no|true|false|null|on|off|y|n|[-+]?\d[\d.]*)$/i.test(x)&&!/ $/.test(x)?x:JSON.stringify(x);
const key=k=>/^[A-Za-z_][\w ]*$/.test(k)&&!/ $/.test(k)&&!/^(yes|no|true|false|null|on|off|y|n)$/i.test(k)?k:JSON.stringify(k);
const flat=v=>Array.isArray(v)&&v.every(x=>typeof x!=='object'||x===null);
function toYAML(v,ind=''){if(Array.isArray(v)){if(flat(v))return '['+v.map(plain).join(', ')+']';return v.map(x=>'\n'+ind+'- '+toYAML(x,ind+'  ').replace(/^\n\s*/,'')).join('');}
  if(v&&typeof v==='object'){const L=Object.entries(v).filter(e=>e[1]!==undefined);if(!L.length)return '{}';return L.map(([k,x])=>{const s=toYAML(x,ind+'  ');return '\n'+ind+key(k)+':'+(s[0]==='\n'?s:' '+s);}).join('');}return plain(v);}
const NEEDS=['Courage','Wisdom','Charisma','Dexterity','Agility','Intuition','Strength'];
const three=t=>t.map(i=>NEEDS[i]||i);
// x: {items, monsters, fights, places, magic, heroes, battle, travel, texts, names (of the spells), rules, party}
function rules(x){const w=x.texts,item=i=>x.items[i]?title(x.items[i].name):i,out={game:'Realms of Arkania 1: Blade of Destiny',rules:'The Dark Eye, 3rd edition (as the game uses it)',note:'Made from your own copy of the game. Keep it for yourself; it is not for sharing.'};
  if(x.rules)out.combat_rules=x.rules.now;if(x.rules)out.combat_rule_presets=x.rules.presets;
  out.items=x.items.filter(i=>i.name).map(i=>{const o={id:i.id,name:title(i.name),weight:i.weight,price:i.price,rarity:i.rarity};if(i.stacks)o.stacks=true;if(i.magic)o.magic=true;if(i.food)o.food=true;if(i.herb)o.herb=true;
    const a=i.weapon&&x.battle.weapons&&x.battle.weapons[i.row];if(a){o.weapon={damage:(a.dice?a.dice+'d6':'0')+(a.add?(a.add>0?'+':'')+a.add:''),strength:a.strength,breaks:a.breaks,attack:a.attack,parry:a.parry};const r=a.ranged>=0&&x.battle.ranged[a.ranged];if(r)o.weapon.range={damage_by_distance:r.bands,harder:r.harder};}
    const p=i.armour&&x.battle.armours&&x.battle.armours[i.row];if(p)o.armour={protection:p.armour,burden:p.burden};return o;});
  out.monsters=x.monsters.filter(m=>m.name).map(m=>({id:m.id,name:title(m.name),level:m.level,armour:m.armour,attributes:Object.fromEntries(m.attributes.map((d,i)=>[NEEDS[i],d.text])),life:m.life.text,astral:m.astral.text,magic_resistance:m.resistance.text,attack:m.attack,parry:m.parry,attacks:m.attacks,damage:m.damage.slice(0,Math.max(1,m.attacks)).map(d=>d.text),move:m.move,experience:m.experience,size:m.size,magic_weapons_only:m.magicOnly||undefined}));
  if(x.magic&&x.magic.spells)out.spells=x.magic.spells.map(s=>({id:s.id,name:x.names&&x.names[s.id]||undefined,tests:three(s.tests),cost:s.cost<0?"varies":s.cost,resisted:s.resisted||undefined,at_a_distance:s.far||undefined}));
  if(x.magic&&x.magic.foes)out.monster_spells=x.magic.foes.map(s=>({id:s.id,tests:three(s.tests),cost:Math.abs(s.cost),resisted:s.resisted||undefined}));
  const P=x.places;if(P&&P.skills){out.skills=P.skills.map((s,i)=>({id:i,name:title(w[48+i]),tests:s.test.some(Boolean)?three(s.test):undefined,tries_for_a_level:s.tries}));
    out.shops=P.shops.map((s,i)=>({id:i,kind:['','weapons','herbs','goods'][s.kind]||s.kind,price_percent:s.price,rarity:s.rarity,also:s.extra&&s.extra.length?s.extra.map(item):undefined}));
    out.inns=P.inns.map((s,i)=>({id:i,quality:s.quality,price:s.price}));out.taverns=P.taverns.map((s,i)=>({id:i,quality:s.quality,price:s.price}));out.healers=P.healers.map((s,i)=>({id:i,quality:s.quality,price:s.price}));out.smiths=P.smiths.map((s,i)=>({id:i,quality:s.quality,price:s.price}));}
  const H=x.heroes;if(H&&H.levels){out.experience_for_level=Array.from(H.levels);out.recipes=(H.recipes||[]).map(r=>({makes:item(r.makes),parts:r.parts.map(item),harder:r.harder,astral:r.astral,hours:r.hours}));out.herbs=(H.herbs||[]).map(h=>({name:item(h.item),chance:h.chance,most:h.most,harder:h.harder}));}
  const V=x.travel;if(V&&V.roads){const town=n=>title(w[235+n])||n;out.roads=V.roads.map((r,i)=>r&&{id:i,from:town(r.from),to:town(r.to),miles:r.miles,speed:r.speed,meetings:r.meetings,fights:r.fights}).filter(Boolean);out.sea_ways=V.sea.map(r=>({from:town(r.from),to:town(r.to),miles:r.miles}));}
  out.battles=x.fights.map((f,i)=>({id:i,name:f.name,field:f.scenario,monsters:f.monsters.map(m=>({monster:x.monsters.find(v=>v.id===m.monster)?title(x.monsters.find(v=>v.id===m.monster).name):m.monster,column:m.column,row:m.row,facing:m.facing,round:m.round||undefined})),loot:f.items.map(item),money:f.money}));
  if(x.party)out.party=x.party.map(h=>({name:title(h.name),class:title(w[9+h.class]),female:!!h.female,level:h.level,life:h.lifeMax,astral:h.astralMax,things:h.items.map(e=>item(e.item)+(e.count>1?' x'+e.count:''))}));
  return out;}
const write=x=>'# Realms of Arkania 1 rules, places and battles'+toYAML(rules(x))+'\n';
const api={toYAML,rules,write};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ROA1YAML=api;
})(this);
