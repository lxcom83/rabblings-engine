// Realms of Arkania 2 (Star Trail): monsters, weapons, armour and a fight between a party and monsters.
// Written from our own notes in FORMATS.md ("Monsters, weapons and armour", "Fights"). No THREE needed.
// The default rules are the game's own (The Dark Eye, 3rd edition). Every number that changes how a fight goes is in
// DEFAULT_RULES, so a faster rule set can be a separate YAML option later without touching this code.
(function(root){
'use strict';
const u16=(b,o)=>b[o]|b[o+1]<<8, s8=x=>x>127?x-256:x;

// ---------- dice ----------
// A dice byte holds how many dice (high 4 bits) and which die (low 4 bits). 1 = d6, 2 = d20, 3 = d3. 4 and 5 are only
// used for a few casters' astral points and one boss; we have not worked out their sides yet.
const DIE_SIDES={1:6,2:20,3:3,4:4,5:100};
function dice(plus,code){const n=code>>4,k=code&15;return {count:k?n:0,sides:k?(DIE_SIDES[k]||null):0,code:k,plus};}
function diceText(d){if(!d.count)return String(d.plus);const s=d.sides?d.count+'d'+d.sides:d.count+'x(die '+d.code+')';
  return s+(d.plus>0?'+'+d.plus:d.plus<0?String(d.plus):'');}
function roll(d,rng){let t=d.plus;const sides=d.sides||6;for(let i=0;i<d.count;i++)t+=1+Math.floor(rng()*sides);return t;}

// ---------- monsters: MONSTER.DAT, 48 bytes per monster, one per name in MONNAMES.LTX ----------
const MONSTER_SIZE=48;
const MON_ATTR=['courage','wisdom','charisma','dexterity','agility','intuition','strength'];
function readMonsters(star,names){
  const m=star.get('MONSTER.DAT');if(!m||!m.length)throw new Error('MONSTER.DAT is missing from STAR.DAT.');
  const out=[];
  for(let i=1;(i+1)*MONSTER_SIZE<=m.length;i++){const o=i*MONSTER_SIZE,b=m.subarray(o,o+MONSTER_SIZE);
    const x={id:i,name:(names&&names[i])||'monster '+i,picture:b[1],armour:b[2],armed:!!b[3],attributes:{},
      life:dice(b[18],b[19]),astral:dice(b[20],b[21]),magic_resistance:dice(s8(b[22]),b[23]),experience:b[24],
      attacks:b[25],attack:b[26],parry:b[27],damage:dice(b[28],b[29]),damage2:dice(b[30],b[31]),move:b[32],
      magical:!!b[33],spell_list:b[34]===255?null:b[34],level:b[35],size:b[36],animal:!!b[37],treasure:b[46],special:b[47]};
    MON_ATTR.forEach((k,j)=>x.attributes[k]=dice(b[4+2*j],b[5+2*j]));
    if(u16(b,38))x.missile={shots:u16(b,38),damage:dice(b[40],b[41])};
    if(u16(b,42))x.thrown={count:u16(b,42),damage:dice(b[44],b[45])};
    out.push(x);}
  return out;}

// ---------- weapons and armour: two tables in STAR.EXE, found by pattern ----------
// Weapon rows are 8 bytes: d6 count, plus, strength threshold (99 = none), breakage (-99 = unbreakable),
// missile row (-1 = none), attack change, parry change, and the fighting picture. Armour rows follow, after a row of FF,
// as 2 bytes: armour (RS) and hindrance (BE). Items point at a row with their byte +5.
const SWORD=[1,4,14,2,0xff,0,0], CUDGEL=[1,1,14,6,0xff,0xff,0xfd];
function findWeaponTable(exe){
  outer:for(let o=0;o+16<exe.length;o++){for(let k=0;k<7;k++)if(exe[o+k]!==SWORD[k]||exe[o+8+k]!==CUDGEL[k])continue outer;return o;}
  return -1;}
function readArms(exe,items){
  const at=findWeaponTable(exe);if(at<0)throw new Error('The weapon table was not found in this STAR.EXE.');
  const weapons=[];let o=at;
  while(o+8<=exe.length&&!(exe[o]===0xff&&exe[o+1]===0xff&&exe[o+2]===0xff&&exe[o+3]===0xff)){const b=exe.subarray(o,o+8);
    weapons.push({damage:{count:b[0],sides:6,code:1,plus:b[1]},strength_over:b[2]===99?null:b[2],breakage:s8(b[3]),
      missile_row:s8(b[4]),attack:s8(b[5]),parry:s8(b[6]),picture:b[7]});o+=8;if(weapons.length>255)break;}
  while(o<exe.length&&exe[o]===0xff)o++;
  // The range table sits just before the weapons, after its own row of FF: 8-byte rows, one per missile row, of damage
  // changes for 7 distance bands (-99 = out of reach), then how hard it is to hit with.
  const rangedRows=Math.max(0,...weapons.map(w=>w.missile_row+1)),ranged=[];let ro=at-8-8*rangedRows;
  if(ro>=0&&exe[at-8]===0xff&&exe[at-1]===0xff)for(let k=0;k<rangedRows;k++,ro+=8)
    ranged.push({bands:[...exe.subarray(ro,ro+7)].map(s8),last:exe[ro+7]});
  const armourRows=Math.max(0,...items.filter(i=>(i.type&1)&&i.type!==0xffff).map(i=>i.row+1)), armour=[];
  for(let k=0;k<armourRows;k++)armour.push({armour:exe[o+2*k],hindrance:exe[o+2*k+1]});
  return {weapons,armour,ranged,weapon_table_at:at,armour_table_at:o};}

// ---------- the rules ----------
// The game's own rules (The Dark Eye, 3rd edition), as we read them. The faster option later only changes these numbers.
const DEFAULT_RULES={
  name:'original',
  attack_bonus:0,          // added to every attack value
  parry_bonus:0,           // added to every parry value
  always_hit:1,            // a d20 roll this low always hits
  always_miss:20,          // a d20 roll this high always misses
  parry_each_round:1,      // how many attacks a fighter may parry in one round
  hindrance_split:true,    // armour hindrance (BE) comes off attack and parry, half each (STAR.EXE: the parry half is rounded up)
  // --- a blow and a shot, read from STAR.EXE (roa2/FORMATS.md, "A blow, from the program")
  blow:'program',          // 'program': its own order of rolls; 'ours': the Rabblings one (glances, power blows, flanks)
  hero_attack:4,           // a hero strikes at this much more than the hero sheet says
  pressed_attack:2,        // whoever was struck at already this round is struck at +2 and cannot parry again
  fumbles:true,            // a 20 that a second roll confirms is a fumble: the weapon may break, the foe strike back, the fighter get hurt
  critical_from:2,         // a hero's roll under this (and one more for every two rounds gone) goes through armour, with d10 on top
  weapon_wear:true,        // a parry rolled exactly as the attack was wears the weapon, and may break it
  magic_shield:false,      // the spell Guardian soaks up damage: on in the Rabblings rules (ours; the original counts its points and never uses them)
  spell_proof:true,        // magical creatures are not hurt by weapons that are not
  computer_attack:2,computer_damage:2,   // the computer combat window: everyone hits easier and hurts twice as much
  strength_bonus:1,        // extra damage per point of strength over the weapon's threshold
  knocked_out_at:5,        // life at or below this: out of the fight (the manual: unconscious at 5 or fewer)
  max_rounds:200,
  // Bows and thrown weapons. The damage change per distance and the difficulty come from the game's range table.
  shot_bands:[2,4,6,9,15,20],   // the farthest square of each distance band
  missile_max_squares:10,  // the manual: missiles reach up to 10 squares
  ranged_base:'(wisdom + agility + strength) / 4',   // plus the skill; hit at or under it, less how hard the weapon is, 2 a band, and more for small foes
  // --- optional pacing upgrades (all off in 'original'; on in 'upgraded') — the combat_rules.yaml Lucas shared.
  // They kill the DSA3 "whiff-fest": parries chip instead of fully blocking, low rolls become power blows, flanks hurt,
  // and a beaten pack routs instead of being mopped up one by one.
  glancing_on_parry:false,     // a successful parry becomes a glancing hit instead of zero (natural 1 still fully blocks)
  glancing_weapon_mult:0.5,    // glancing damage, of (rolled damage - armour)
  glancing_shield_mult:0.25,   // (reserved — a shield parry glances less; shields aren't modelled separately yet)
  glancing_min:1,              // a glancing hit always does at least this
  power_blow:false,            // DSA3 master hit: a very low attack roll, confirmed by a second roll, bypasses parry+armour for max damage
  power_blow_roll_max:2,       // an attack roll at/under this can become a power blow
  power_blow_high_skill:14,    // at this attack value or more...
  power_blow_high_roll_max:3,  // ...the power-blow window widens to this
  facing_flanking:false,       // attacks from the flank (-3 PA, +1 AT) or rear (no parry, +2 AT) — positional battle only
  morale_rout:false,           // a monster pack whose total life falls below morale_hp_percent gives up (ends the mop-up)
  morale_hp_percent:35,
  // --- read from STAR.EXE (our own disassembly; notes in roa2/FORMATS.md, "Battle numbers from the program"):
  //   attack modes: the hero's mode (0 normal, 1 aggressive, 2 careful) becomes a bonus of +2 / 0 / -2 that is added to
  //   the attack value and taken off the parry value.
  mode_aggressive:{attack:2,parry:-2},
  mode_careful:{attack:-2,parry:2},
  //   guard: a guarding fighter parries at +3. Costs no points and ends the turn.
  guard_parry:3,
  //   turn order: there is no initiative roll. The two sides take turns; which side starts is a coin toss (unless the
  //   fight says who starts), and the side with more fighters able to act takes (more / fewer) turns in a row, so the
  //   turns are shared out evenly. Heroes act in party order, monsters in list order.
  turn_order:'sides',
  //   burden: 8 points, -1 at 50 x strength ounces carried, -2 more at 75 x, -2 more at 100 x; 110 x or more leaves 1.
  //   (Strength here is the hero's value plus its change.) Never more than 12.
  burden_steps:[[50,1],[75,2],[100,2]],burden_limit:110,max_points:12,
  //   and carrying item 340 (the second "sword" in ITEMS.LTX) anywhere costs one more point.
  heavy_item:340};
// GHunt's faster option: the same rules with easier hits and harder parries, so more swings land and fights end sooner.
// Pick it in the lab or in the YAML (combat_rules_presets). The original rules stay the default.
const RULE_PRESETS={original:DEFAULT_RULES,faster:{...DEFAULT_RULES,name:'faster',attack_bonus:3,parry_bonus:-4},
  // the shared combat_rules.yaml upgrades, all turned on
  // Rabblings combat: glancing parries, power blows, flanking and rear attacks, packs routing, a firmer guard.
  rabblings:{...DEFAULT_RULES,name:'rabblings',blow:'ours',magic_shield:true,glancing_on_parry:true,power_blow:true,facing_flanking:true,morale_rout:true,guard_bonus:3}};
// Rabblings with quicker fights (the Options toggle, on by default). Tuned again 25 Dec, once the original's own blow had
// been read from the program, on the game's first 40 battles (60 fights each): the original's rules win 58 in 100 in 11
// rounds, these win 57 in 7 to 8. Everyone hits easier (+3) and parries worse (-2), parries glance for three quarters,
// wider power-blow windows, and a pack routs below two fifths of its life.
RULE_PRESETS.upgraded={...RULE_PRESETS.rabblings,name:'upgraded',attack_bonus:3,parry_bonus:-2,glancing_weapon_mult:.75,
  power_blow_roll_max:3,power_blow_high_roll_max:4,morale_hp_percent:40};
// A hero's missile value: (wisdom + agility + strength) / 4, plus the missile or thrown skill.
function rangedValue(h,skill){const a=h.attributes;return Math.floor((a.wisdom.now+a.agility.now+a.strength.now)/4)+h.skills[skill];}
function bandOf(distance,rules){const k=rules.shot_bands.findIndex(d=>distance<=d);return k<0?rules.shot_bands.length:k;}

// ---------- fighters ----------
// From a hero (roa2chars readHero) or a monster (readMonsters). Rolls the monster's life.
function heroFighter(h,ctx){
  const {items,weapons,armour,rules}=ctx;const it=id=>items[id-1];
  let weapon=null,rs=0,be=0;
  for(const x of h.items){const i=it(x.item);if(!i||x.slot>14)continue;
    if(x.slot===3&&(i.type&2)&&weapons[i.row]&&i.group>=0&&i.group<=8)weapon={item:i,row:weapons[i.row],magic:!!(i.magic||x.magic),broken:!!x.broken};
    if((i.type&1)&&armour[i.row]){rs+=armour[i.row].armour;be+=armour[i.row].hindrance;}}
  if(!weapon&&ctx.standInWeapon){                         // lab stand-in: an unarmed hero gets a plain weapon for their best skill
    const best=[1,2,3,4,5,6].sort((a,b)=>h.skills[b]-h.skills[a])[0];
    const pick=items.find(i=>(i.type&2)&&i.group===best&&weapons[i.row]&&weapons[i.row].damage.count);
    if(pick)weapon={item:pick,row:weapons[pick.row],standIn:true};}
  if(weapon&&weapon.broken)weapon=null;                   // a broken weapon is no better than bare hands
  const shooter=weapon&&weapon.item.group>=7;            // with a bow or thrown weapon in hand, close fighting is bare-handed
  const skill=weapon&&!shooter?weapon.item.group:0;
  let bareAt=h.attack[0],barePa=h.parry[0];if(rules.hindrance_split){bareAt-=Math.floor(be/2);barePa-=Math.ceil(be/2);}
  let at=h.attack[skill]+(weapon&&!shooter?weapon.row.attack:0), pa=h.parry[skill]+(weapon&&!shooter?weapon.row.parry:0);
  if(rules.hindrance_split){at-=Math.floor(be/2);pa-=Math.ceil(be/2);}
  const st=h.attributes.strength.now, w=weapon&&weapon.row;
  const bonus=w&&w.strength_over!=null?Math.max(0,st-w.strength_over)*rules.strength_bonus:0;
  let missile=null;
  if(weapon&&w.missile_row>=0&&ctx.ranged&&ctx.ranged[w.missile_row]&&(weapon.item.group===7||weapon.item.group===8))
    missile={value:rangedValue(h,weapon.item.group)+rules.attack_bonus,damage:{...w.damage},bands:ctx.ranged[w.missile_row].bands,hard:ctx.ranged[w.missile_row].last,shots:99};
  const attributes={};for(const [k,v] of Object.entries(h.attributes))attributes[k]=v.now;
  return {name:h.name,side:'party',life:h.life,lifeMax:h.lifeMax,armour:rs,hindrance:be,missile,
    astral:h.astral||0,astralMax:h.astralMax||0,spells:h.spells,attributes,magic_resistance:h.magic_resistance||0,level:h.level,size:h.class===6?2:3,                          // a dwarf is a small target
   
    attack:at+rules.attack_bonus,parry:pa+rules.parry_bonus,attacks:1,
    damage:w&&!shooter?{...w.damage,plus:w.damage.plus+bonus}:{count:1,sides:6,code:1,plus:0},
    magicWeapon:!!(weapon&&weapon.magic),breakage:w&&!shooter?w.breakage:-99,bare:{attack:bareAt-at,parry:barePa-pa},
    swing:w&&!shooter?w.picture:0,farSwing:w&&w.picture>=4?w.picture:0,
    weapon:weapon?weapon.item.name+(weapon.standIn?' (lab stand-in)':''):'bare hands'};}
function monsterFighter(m,rules,rng,n){
  const life=roll(m.life,rng),astral=m.astral&&(m.astral.count||m.astral.plus)?roll(m.astral,rng):0,attributes={};
  for(const [k,v] of Object.entries(m.attributes||{}))attributes[k]=roll(v,rng);
  return {name:m.name+(n?' '+n:''),side:'monsters',life,lifeMax:life,astral,astralMax:astral,attributes,
    magic_resistance:m.magic_resistance?roll(m.magic_resistance,rng):0,level:m.level,armour:m.armour,hindrance:0,
    attack:m.attack+rules.attack_bonus,parry:m.parry+rules.parry_bonus,attacks:Math.max(1,m.attacks),
    damage:m.damage,damage2:m.damage2&&m.damage2.count?m.damage2:null,experience:m.experience,weapon:'claws or weapon',
    size:m.size||3,animal:!!m.animal,magical:!!m.magical,armed:!!m.armed,spell_list:m.spell_list,
    // A monster's bow or thrown weapons: the monster file gives shots and damage; it hits with its attack value. How far
    // they reach is (ours), the short bow's.
    missile:m.missile?{value:m.attack+rules.attack_bonus,damage:m.missile.damage,bands:[0,0,0,0,0,0,-99],shots:m.missile.shots}:
      m.thrown?{value:m.attack+rules.attack_bonus,damage:m.thrown.damage,bands:[0,0,0,0,-99,-99,-99],shots:m.thrown.count}:null};}

// A small seeded random number source, so a fight can be replayed.
function seeded(seed){let s=(seed>>>0)||1;return ()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};}

// ---------- one fight ----------
// Each round every fighter still standing, in a random order, attacks a random standing enemy. An attack hits on a d20 at
// or under the attack value; the defender, if it still has a parry left this round, parries on a d20 at or under its parry
// value. A hit that is not parried does its damage roll minus the defender's armour. The fight ends when one side is out.
function fight(party,monsters,opts={}){
  const rules={...DEFAULT_RULES,...(opts.rules||{})},rng=opts.rng||Math.random,log=[];
  const all=[...party,...monsters].map(f=>({...f}));
  const st={swings:0,hits:0,parried:0,missed:0,wounds:0,damage:0};
  const up=f=>f.life>rules.knocked_out_at, side=s=>all.filter(f=>f.side===s&&up(f));
  let round=0,routed=null;
  while(side('party').length&&side('monsters').length&&round<rules.max_rounds){
    round++;all.forEach(f=>f.parries=rules.parry_each_round);
    const order=all.filter(up).map(f=>[rng(),f]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
    for(const f of order){
      for(let a=0;a<f.attacks;a++){
        if(!up(f))break;const foes=side(f.side==='party'?'monsters':'party');if(!foes.length)break;
        const t=foes[Math.floor(rng()*foes.length)],r=1+Math.floor(rng()*20);st.swings++;
        const hit=r<=rules.always_hit||(r<rules.always_miss&&r<=f.attack);
        if(!hit){st.missed++;log.push([round,f.name,'misses',t.name]);continue;}
        const dmg=a===1&&f.damage2?f.damage2:f.damage;
        // power blow: a very low roll, confirmed by a second roll, bypasses parry and armour for maximum damage
        let power=false;
        if(rules.power_blow){const pbMax=f.attack>=rules.power_blow_high_skill?rules.power_blow_high_roll_max:rules.power_blow_roll_max;
          if(r<=pbMax){const c=1+Math.floor(rng()*20);power=(c===1)||(c<rules.always_miss&&c<=f.attack);}}
        if(!power&&t.parries>0){t.parries--;const p=1+Math.floor(rng()*20);
          if(p<rules.always_miss&&p<=t.parry){
            if(rules.glancing_on_parry&&p!==1){const sp=Math.max(rules.glancing_min,Math.floor((roll(dmg,rng)-t.armour)*rules.glancing_weapon_mult));
              t.life-=sp;st.damage+=sp;if(sp)st.wounds++;st.parried++;st.glanced=(st.glanced||0)+1;log.push([round,f.name,'glances',t.name,sp,t.life]);
              if(!up(t))log.push([round,t.name,t.life<=0?'dies':'falls',null]);continue;}
            st.parried++;log.push([round,f.name,'is parried by',t.name]);continue;}}
        st.hits++;const maxd=dmg.plus+dmg.count*(dmg.sides||6),sp=power?maxd:Math.max(0,roll(dmg,rng)-t.armour);
        t.life-=sp;st.damage+=sp;if(sp)st.wounds++;
        log.push([round,f.name,power?'lands a power blow on':'hits',t.name,sp,t.life]);
        if(!up(t))log.push([round,t.name,t.life<=0?'dies':'falls',null]);}}
    // morale: once a monster pack's total life drops below the threshold it gives up, instead of a long mop-up
    if(rules.morale_rout&&side('monsters').length){const grp=all.filter(f=>f.side==='monsters');
      const max=grp.reduce((a,f)=>a+(f.lifeMax||0),0),cur=grp.reduce((a,f)=>a+Math.max(0,f.life),0);
      if(max&&cur<max*rules.morale_hp_percent/100){routed='monsters';log.push([round,'The enemies','rout',null]);break;}}}
  const winner=routed==='monsters'?'party':routed==='party'?'monsters':
    side('party').length&&!side('monsters').length?'party':side('monsters').length&&!side('party').length?'monsters':'nobody';
  return {winner,rounds:round,log,stats:st,fighters:all.map(f=>({name:f.name,side:f.side,life:f.life,lifeMax:f.lifeMax}))};}

// Many fights with different dice, to see how long and how one-sided a match-up is.
function trial(makeParty,makeMonsters,opts={}){
  const n=opts.times||200,rng=opts.rng||seeded(opts.seed||1),res={party:0,monsters:0,nobody:0,rounds:0,swings:0,landed:0};
  for(let i=0;i<n;i++){const f=fight(makeParty(rng),makeMonsters(rng),{rules:opts.rules,rng});
    res[f.winner]++;res.rounds+=f.rounds;res.swings+=f.stats.swings;res.landed+=f.stats.wounds;}
  return {times:n,party_wins:res.party/n,monster_wins:res.monsters/n,average_rounds:res.rounds/n,
    swings_that_wound:res.swings?res.landed/res.swings:0};}

function describeMonster(m){
  const d={name:m.name,level:m.level,life:diceText(m.life),armour:m.armour,attack:m.attack,parry:m.parry,
    attacks:m.attacks,damage:diceText(m.damage),move:m.move,magic_resistance:diceText(m.magic_resistance),experience:m.experience};
  if(m.damage2.count)d.second_damage=diceText(m.damage2);
  if(m.astral.count||m.astral.plus)d.astral=diceText(m.astral);
  if(m.missile)d.missile={shots:m.missile.shots,damage:diceText(m.missile.damage)};
  if(m.thrown)d.thrown={count:m.thrown.count,damage:diceText(m.thrown.damage)};
  d.attributes={};for(const [k,v] of Object.entries(m.attributes))d.attributes[k]=diceText(v);
  if(m.animal)d.animal=true;
  return d;}

// Everything combat needs, for the YAML file: the rules in force, weapons and armour by item, and the monsters.
function combatYAMLParts(items,arms,monsters,rules){
  const weapons=[],armour=[];
  for(const i of items){if(i.type===0xffff)continue;
    if((i.type&2)&&arms.weapons[i.row]&&arms.weapons[i.row].damage.count){const w=arms.weapons[i.row];
      weapons.push({item:i.id,name:i.name,skill:i.group,damage:diceText(w.damage),strength_over:w.strength_over,
        breakage:w.breakage===-99?'unbreakable':w.breakage,attack:w.attack,parry:w.parry});}
    if((i.type&1)&&arms.armour[i.row])armour.push({item:i.id,name:i.name,armour:arms.armour[i.row].armour,hindrance:arms.armour[i.row].hindrance});}
  return {combat_rules:{...DEFAULT_RULES,...(rules||{})},weapons,armour,monsters:monsters.map(describeMonster)};}

const api={RULE_PRESETS,rangedValue,bandOf,combatYAMLParts,DEFAULT_RULES,MONSTER_SIZE,dice,diceText,roll,readMonsters,findWeaponTable,readArms,heroFighter,monsterFighter,
  seeded,fight,trial,describeMonster};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ROA2FIGHT=api;
})(typeof window!=='undefined'?window:globalThis);
