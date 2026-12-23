/* Thunderscape in the Rabblings engine: the Combat Menu's rules. Our own code.
   Menus, names and numbers come from rulesets/thunderscape/combat.yaml (rule book numbers, and our own where the rule
   book is silent); items from items.yaml. Each round every standing character is given an order from the menu along
   the bottom bar; then the orders are carried out in turn, then the creatures beside the party strike back. */
(function(){
const roll=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
const SMALL=new Set(['knife','fencing']);   /* close combat: knives, dirks and stilettos (rule book); short swords too, as in the original */

/* items a character starts with go where they belong: the first weapon to the right hand, a shield or a second
   one-handed weapon to the left, armour to its place; everything else into the pack */
function equipFrom(list,byId){const equip={},pack=[];
 for(const id of list||[]){const it=byId.get(id);if(!it){continue;}
  if(it.kind==='weapon'&&!it.ranged){if(!equip.right){equip.right=id;if(it.hands===2)equip.left='(two hands)';continue;}if(!equip.left&&it.hands!==2&&!/shield/.test(id)){equip.left=id;continue;}}
  if(it.kind==='shield'&&!equip.left){equip.left=id;continue;}
  if(it.kind==='armour'){const s=armourSlot(it);if(s&&!equip[s]){equip[s]=id;continue;}}
  pack.push(id);}
 if(equip.left==='(two hands)')delete equip.left;return {equip,pack};}
function armourSlot(it){const n=(it.id+' '+it.name).toLowerCase();if(it.slot==='neck')return 'neck';if(/ring\b/.test(n)&&it.slot!=='body')return null;
 if(/boot/.test(n))return 'feet';if(/leg/.test(n))return 'legs';if(/cap|coif|helm|hat|casque/.test(n))return 'head';if(/chest|cuirass|plate|robe|armou?r/.test(n))return 'chest';return null;}

class Combat{
 constructor(R){this.R=R;this.C=R.combat||{};this.N=this.C.numbers||{};this.byId=new Map((R.items||[]).map(i=>[i.id,i]));}
 item(id){return id&&this.byId.get(id)||null;}
 hand(m,side){return this.item(m.equip&&m.equip[side]);}
 weapon(m){const r=this.hand(m,'right');if(r&&r.kind==='weapon')return r;const l=this.hand(m,'left');return l&&l.kind==='weapon'?l:null;}
 skill(m,id){return (m.skills&&m.skills[id])|0;}
 /* the rule book: a combat skill below Dexterity works at Dexterity */
 chanceOf(m,id){return Math.max(this.skill(m,id),m.st[1]);}
 weaponSkill(m){const w=this.weapon(m);return w?(w.skill||'sword'):'martial_arts';}
 /* can this character use this menu entry now? */
 ok(m,e,ctx){if(!e||!e.id)return false;const n=e.needs||{};const w=this.weapon(m);
  if(n.skill&&!this.skill(m,n.skill))return false;
  if(n.weapon_in_hand&&!w)return false;
  if(n.weapon_skill&&!(w&&w.skill===n.weapon_skill))return false;
  if(n.crushing_weapon&&!(w&&w.damage&&w.damage.crushing&&w.skill==='axe_mace'))return false;
  if(n.shield_in_hand&&!(this.hand(m,'left')&&this.hand(m,'left').kind==='shield'))return false;
  if(n.small_weapon&&!(w&&(SMALL.has(w.skill)||/short|dagger|dirk|stiletto|knife|gauche/i.test(w.name))))return false;
  if(n.ranged_in_hand&&!(this.hand(m,'right')&&this.hand(m,'right').ranged))return false;
  if(n.spells&&!((m.spells&&m.spells.length)||this.skill(m,'cast_spells')))return false;
  if(n.last_order&&!(m.lastOrder&&m.lastOrder!=='none'))return false;
  if(n.not_first&&!(ctx&&ctx.canGoBack))return false;
  if(n.hidden&&!m.hidden)return false;
  return true;}
 menu(name){return (this.C.menus&&this.C.menus[name])||[];}
 /* the nine icons of a menu for one character: picture number (shaded when it can't be used), its name, what it does */
 icons(m,name,ctx){return this.menu(name).slice(0,9).map(e=>{if(!e||!e.id)return null;const ok=this.ok(m,e,ctx);return {id:e.id,icon:e.icon,tip:ok?e.tip:'',ok,menu:e.menu||null};});}
 orderName(id){return (this.C.order_names&&this.C.order_names[id||'none'])||id||'Do Nothing';}
 attacks(m){const s=this.weaponSkill(m),k=s==='martial_arts'?(this.N.extra_attack_every_martial||100):(this.N.extra_attack_every||150);return 1+Math.floor(this.skill(m,s)/k);}
 /* chance to hit, in percent, before the foe's own defence */
 hitChance(m,kind,foe,round){const N=this.N;let c=this.chanceOf(m,this.weaponSkill(m));
  if(kind==='berserk')c*=N.berserk_hit||2;if(kind==='vitals'||kind==='missile_vitals')c*=N.vitals_hit||.5;if(kind==='defensive')c*=N.defensive_hit||.5;
  if(kind==='kick')c=this.chanceOf(m,'martial_arts');
  if(m.aim)c*=1+(N.aim_bonus||.5)*m.aim;
  if(foe&&foe.feinted===round)c*=N.feint_help||1.25;
  c-=foe&&foe.defence||0;return Math.max(N.hit_floor||5,Math.min(N.hit_cap||95,Math.round(c)));}
 /* damage of one blow: the weapon's dice (d6 each) plus its bonus for each kind of damage, Strength's bonus, the
    order's multiplier, then the foe's armour (stops 1 to its rating) and the rule book's after-armour bonuses */
 damage(m,kind,foe){const N=this.N,w=this.weapon(m);let parts=[];
  if(kind==='kick'){const [a,b]=N.kick_damage||[2,12];parts=[['crushing',roll(a,b)]];}
  else if(w&&w.damage){for(const [t,[d,p]] of Object.entries(w.damage)){let n=p|0;for(let i=0;i<(d|0);i++)n+=roll(1,6);parts.push([t,n]);}}
  else parts=[['crushing',roll(1,3)]];
  const [s0,per]=N.strength_damage||[16,3];const sb=Math.max(0,Math.floor((m.st[0]-s0)/per));
  let mul=1;if(kind==='mighty_blow')mul=N.mighty_blow_damage||3;if(kind==='vitals'||kind==='missile_vitals')mul=N.vitals_damage||2;if(kind==='defensive')mul=N.defensive_damage||.5;if(kind==='backstab')mul=N.backstab_damage||5;
  let total=0;for(const [t,n0] of parts){let n=Math.max(1,Math.round((n0+sb)*mul));if(w&&w.max_damage)n=Math.min(n,Math.round(w.max_damage*mul));
   const ar=foe&&foe.armour&&foe.armour[t]||0;n-=ar?roll(1,ar):0;if(n<=0)continue;
   if(t==='impaling')n=Math.round(n*(N.impaling_after_armour||2));else if(t==='cutting')n=Math.round(n*(N.cutting_after_armour||1.5));total+=n;}
  return total;}
 /* how well a character keeps a creature's blow off: parry with half the weapon skill, block with the shield skill,
    dodge with two thirds of acrobatics, whichever is best; then the order's own effect */
 guard(m){const N=this.N;const w=this.weapon(m),l=this.hand(m,'left');let g=0;
  if(w)g=Math.max(g,this.chanceOf(m,w.skill||'sword')*(N.parry||.5));
  if(l&&l.kind==='shield')g=Math.max(g,this.chanceOf(m,'shield')*(N.block||1)+(l.defence|0)/10);
  if(this.skill(m,'acrobatics'))g=Math.max(g,this.chanceOf(m,'acrobatics')*(m.order==='dodge'?1:(N.dodge||.667)));
  if(m.order==='defensive')g*=N.defensive_guard||1.5;if(m.order==='close_combat')g*=N.close_combat_guard||.75;if(m.order==='berserk')g/=N.berserk_be_hit||1.5;
  if(m.order==='shield_bash'&&l&&l.kind==='shield')g=w?this.chanceOf(m,w.skill||'sword')*(N.parry||.5):0;
  return g;}
 /* a blow lands on one body part (the program's list: chest, leg, foot, head); that part's armour stops 1 to its rating */
 part(){const r=Math.random();return r<.5?'chest':r<.75?'legs':r<.85?'feet':'head';}
 armour(m,part){const it=this.item(m.equip&&m.equip[part]);return it&&it.protection||{impaling:0,crushing:0,cutting:0};}
}
const api={Combat,equipFrom,armourSlot};
if(typeof module!=='undefined')module.exports=api;else window.TSCombat=api;
})();
