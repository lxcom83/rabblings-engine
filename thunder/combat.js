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

/* ---------- the program's own fight rules (read from MAIN.EXE's code and checked in the running game) ----------
   Every fighter has two hands (a second weapon, or the shield for a shield bash), each with an attack value, a number of
   blows, d6 dice and bonuses for nine kinds of damage, and a cap on damage; and two defences, against blows and against
   missiles. A blow is a contest: the attacker rolls one die the size of the attack, the defender one the size of the
   defence; each roll is at least a quarter of its size. The blow lands when the attack roll is higher; it is a critical
   hit when it is more than ten times the defence roll (four times when aiming for the vitals). */
const DT=['impaling','crushing','cutting','fire','cold','death','electricity','acid','poison'];
const die=s=>s>0?1+Math.floor(Math.random()*s):1;
const dice=(n,s)=>{let t=0;for(let i=0;i<n;i++)t+=die(s);return t;};
const q=(a,b)=>Math.trunc(a/b);   /* the program divides toward zero */
function contest(a,d,mul,fl){fl=fl||4;let ra=die(a),rd=die(d);if(ra<q(a,fl))ra=q(a,fl);if(rd<q(d,fl))rd=q(d,fl);return {r:ra-rd,crit:ra>rd&&mul*rd<ra};}
/* the order numbers' meanings in the program, by our order ids */
const ORDER_TEXT={backstab:'%a backstabs %d ',shield_bash:'%a attacks %d with %p shield ',berserk:'%a attacks %d with berserk fury ',close_combat:'%a steps in on %d and attacks ',
 mighty_blow:'%a delivers %d a mighty blow ',kick:'%a wheels and kicks %d ',vitals:'%a aims for %d vitals ',shoot:'%a shoots %d ',missile_vitals:'%a attacks %d aiming for its head ',
 stop_thrust:'%a attacks %d but %d has %p weapon braced and counter attacks '};
const PARTS=['chest','leg','foot','head'];
Combat.prototype.dtypes=DT;
/* the difficulty setting (0-100, 50 normal) scales numbers as the program does: a creature's attack and defence, and how
   rare critical hits are (forMonster: the number is on the creature's side) */
Combat.prototype.scale=function(v,forMonster){const d=this.difficulty==null?50:this.difficulty;
 if(d>50)return forMonster?q(v*50,2*d):q(d*v*2,50);return forMonster?q((150-d)*v,100):q((d+50)*v,100);};
/* a party member's fight values, as the program sets them at the start of each round */
Combat.prototype.values=function(m){const sk=id=>this.skill(m,id),St=m.st[0],Dx=m.st[1];
 const H=[0,1].map(()=>({type:null,range:0,attack:0,blows:0,dice:Array(9).fill(0),bonus:Array(9).fill(0),cap:0}));
 const V={hands:H,defence:[Dx,Dx],defType:[null,null],shield:0,party:true};
 H[0].attack=Dx;H[0].blows=1;H[0].dice[1]=1;H[0].bonus[1]=Math.max(-4,Math.min(6,St-10));
 if(Dx<=sk('martial_arts')){H[0].type='martial_arts';H[0].range=1;H[0].bonus[1]+=q(sk('martial_arts'),25);}
 const r=this.hand(m,'right'),l=this.hand(m,'left');const w0=r&&r.kind==='weapon'?r:null,w1=l&&l.kind==='weapon'?l:null,sh=l&&l.kind==='shield'?l:null;
 [w0,w1].forEach((w,k)=>{if(!w)return;const h=H[k];h.type=w.skill||'sword';h.range=w.ranged?3:w.reach?1:0;h.cap=w.max_damage|0;
  h.dice=DT.map(t=>w.damage&&w.damage[t]?w.damage[t][0]|0:0);h.bonus=DT.map(t=>w.damage&&w.damage[t]?w.damage[t][1]|0:0);
  const sd=St-(w.strength|0);h.dice.forEach((d,j)=>{if(d>0)h.bonus[j]+=sd;});});
 if(sh){V.shield=sh.defence|0;if(!w1){const h=H[1];h.type='shield';h.range=1;h.dice=Array(9).fill(0);h.bonus=Array(9).fill(0);h.dice[1]=Math.max(1,q(V.shield,15));}}
 for(let k=0;k<2;k++){if(sh&&sk('shield')>V.defence[k]){V.defence[k]=sk('shield');V.defType[k]='shield';}
  if(sk('acrobatics')>V.defence[k]){V.defence[k]=q(sk('acrobatics')*2,3);V.defType[k]='acrobatics';}}
 const dual=!!(w0&&w1),N=this.N,f=(k,d)=>N[k]==null?d:N[k];
 H.forEach((h,k)=>{if(!h.type){h.blows=k?0:1;return;}const s=sk(h.type);h.attack=dual?Math.trunc(s*f('dual_weapons',.667)+1e-9):s;
  h.blows=q(h.attack,h.type==='martial_arts'?(this.N.extra_attack_every_martial||75):(this.N.extra_attack_every||150))+1;
  if(h.range<1){const p=V.defType[k]==='fencing'?q(h.attack*2,3):Math.trunc(h.attack*f('parry',.5));if(p>V.defence[0]){V.defence[0]=p;V.defType[0]=h.type;}}});
 if(!H[1].type)H[1].blows=0;return V;};
/* a creature's, from its record (thunder.js readThings) */
Combat.prototype.monValues=function(f){const F=f.fight||{};const H=(F.hands||[]).map(h=>({type:'creature',range:0,attack:this.scale(h.attack|0,false),blows:h.blows|0,dice:h.dice.slice(),bonus:h.bonus.slice(),cap:0}));
 while(H.length<2)H.push({attack:0,blows:0,dice:Array(9).fill(0),bonus:Array(9).fill(0),cap:0});
 return {hands:H,defence:(F.defence||[10,10]).map(v=>this.scale(v,false)),shield:0,armour:F.armour||Array(9).fill(0),party:false};};
/* one blow. A and D: {name, v (values), order, m (a party member) or f (a creature), pronoun}. Returns what happened
   and the message, worded as the program words it */
Combat.prototype.strike=function(A,D,hand,o){const N=this.N,f=(k,d)=>N[k]==null?d:N[k],C=(a,d,m)=>contest(a,d,m,f('roll_floor',4)),h=A.v.hands[hand]||A.v.hands[0];o=o||A.order||'standard';
 let att=h.attack,mul=this.scale(f('critical',10),!A.v.party);const missile=h.range>1;let def=D.v.defence[missile?1:0];
 if(A.v.party){if(o==='close_combat')def=Math.trunc(def*f('close_combat_defence',.5));else if(o==='mighty_blow')att=Math.max(0,att-def);else if(o==='defensive')att=Math.trunc(att*f('defensive_attack',.5));
  else if(o==='vitals'||o==='missile_vitals'){att=Math.max(0,att-def);mul=this.scale(f('critical_vitals',4),false);}else if(o==='berserk')att=Math.trunc(att*f('berserk_attack',1.5));}
 if(D.v.party){const d0=D.order;if(d0==='berserk')def=Math.trunc(def*f('berserk_defence',.5));else if(d0==='defensive')def=Math.trunc(def*f('defensive_defence',1.5));else if(d0==='dodge')def=Math.trunc(def*f('dodge_defence',2));
  if(D.v.shield){const k=f('shield_block_critical',5),b=C(this.skill(D.m,'shield'),att,k);if(b.r>0)def+=b.crit?D.v.shield*k:D.v.shield;}}
 if(A.feint)def=Math.max(1,def-A.feint);
 const c=C(att,def,mul);let open=(ORDER_TEXT[o]||'%a attacks %d ').replace(/%a/g,A.name).replace(/%d/g,D.name).replace(/%p/g,A.pronoun||'his');
 if(c.r<=0)return {hit:false,text:open+'and misses.'};
 const bp=f('body_part',[5,2,2,1]),part=D.v.party?(r=>r<=bp[0]?0:r<=bp[0]+bp[1]?1:r<=bp[0]+bp[1]+bp[2]?3:2)(die(10)):0;
 const n=this.blowDamage(A,D,h,o,c.crit,part);
 let text=open+(c.crit?'and critically hits':'and hits');
 if(n<=0)text+=D.v.party?' in the '+PARTS[part]+' but '+D.name+' is protected':' but '+D.name+' is protected';
 else text+=D.v.party?' in the '+PARTS[part]+' for '+n:' for '+n;
 return {hit:true,crit:c.crit,part:PARTS[part],damage:Math.max(0,n),text};};
/* damage of a blow that landed: the worst of impaling, crushing and cutting, plus every other kind added on */
Combat.prototype.blowDamage=function(A,D,h,o,crit,part){const N=this.N,f=(k,d)=>N[k]==null?d:N[k],kd=f('kick_damage',[2,6]),arm=j=>D.v.party?this.partArmour(D.m,part,j):(D.v.armour[j]|0);
 let phys=0,total=0;
 for(let j=0;j<3;j++){if(arm(j)>=100)continue;let n=o==='kick'?(j===1?dice(kd[0],kd[1]):0):o==='stop_thrust'?h.dice[j]*6:dice(h.dice[j],6);
  if(n>0){n+=h.bonus[j];if(n<0)n=1;}if(h.cap&&h.cap<n)n=h.cap;if(n<=0)continue;
  if(o==='backstab')n=Math.trunc(n*f('backstab_damage',4));else if(o==='mighty_blow')n*=3;else if((o==='vitals'||o==='missile_vitals')&&crit){const r=dice(3,6);n=r>13?n*(r-12):n*2;}
  if(n>0&&!crit){const a=arm(j);if(a)n-=die(a);}
  if(j===0)n=D.v.party?n:Math.trunc(n*f('impaling_vs_creatures',2));else if(j===2)n=Math.trunc(n*f('cutting_after_armour',1.5));
  if(n>phys)phys=n;}
 if(phys>0)total=phys;
 for(let j=3;j<9;j++){if(arm(j)>=100)continue;let n=dice(h.dice[j],6)+h.bonus[j];if(n<0)n=1;
  if(n>0&&!crit){const a=arm(j);if(a)n-=die(a);}if(n>0){total+=n;if(j===8)D.poisoned=(D.poisoned|0)+n;}}
 return total;};
/* armour worn over a body part, for one kind of damage */
Combat.prototype.partArmour=function(m,part,j){const slot=['chest','legs','feet','head'][part];const it=this.item(m.equip&&m.equip[slot]);return it&&it.protection&&it.protection[DT[j]]|0;};
/* Feint: the feinter's attack against the foe's; the foe's defence against blows falls by half the result, against
   missiles by all of it (and rises when the feint fails), never below 1 */
Combat.prototype.feint=function(A,D){const c=contest(A.v.hands[0].attack,D.v.hands[0].attack,5);
 D.v.defence[0]=Math.max(1,D.v.defence[0]-q(c.r,2));D.v.defence[1]=Math.max(1,D.v.defence[1]-c.r);return c.r>0;};
const api={Combat,equipFrom,armourSlot,contest,DT};
if(typeof module!=='undefined')module.exports=api;else window.TSCombat=api;
})();
