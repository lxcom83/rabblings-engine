// Realms of Arkania — level-1 character generator for game-mode party creation.
// Produces a hero object with the same shape as ROA2CHARS.readHero, so the sheet,
// combat, camp and level-up all accept it. Attributes are weighted toward the chosen
// sub-class Build; class starting skills/spells come from the rules tables; gear is
// handed out by ROA2CHARS.giveKit. Works in the browser (window.ROA2CREATE) and node.
(function(root){
'use strict';
const POS=['courage','wisdom','charisma','dexterity','agility','intuition','strength'];
const NEG=['superstition','acrophobia','claustrophobia','avarice','necrophobia','curiosity','violent_temper'];
const ATTR_DSA={MU:'courage',KL:'wisdom',CH:'charisma',FF:'dexterity',GE:'agility',IN:'intuition',KK:'strength'};
// caster classes by 1-based id: Warlock 7, Druid 8, Magician 9, Green/Ice/Silvan Elf 10/11/12
const CASTER=new Set([7,8,9,10,11,12]);
const ELF=new Set([10,11,12]);

// Per-class generation tables, read out of STAR.EXE's data segment by disassembling the
// character-generation code. Index 0 is unused; 1..12 are the class ids. These are the
// game's own numbers, not a calibration: every one reproduces all six ready-made heroes
// exactly. File offsets in STAR.EXE (DGROUP is at image paragraph 0x247E, so DS:x is at
// file 0x265E0+x):
//   MR class bonus  DS:0x3280  file 0x29860   13 signed bytes
//   life points     DS:0x5CA2  file 0x2C282   13 int16
//   astral points   DS:0x5CBC  file 0x2C29C   13 int16
//   height min/max  DS:0x5CD6  file 0x2C2B6   13 pairs of bytes, cm
//   weight base     DS:0x5CF0  file 0x2C2D0   13 bytes
const CLS={                              // lp  ap  mrBonus  height cm   weight base
  1:{lp:30,ap:0, mr:+2,h:[150,188],wb:120},   // Jester
  2:{lp:30,ap:0, mr: 0,h:[155,170],wb:110},   // Hunter
  3:{lp:30,ap:0, mr: 0,h:[165,205],wb:100},   // Warrior
  4:{lp:30,ap:0, mr:+2,h:[156,194],wb:110},   // Rogue
  5:{lp:30,ap:0, mr:-2,h:[167,210],wb:100},   // Thorwalian
  6:{lp:40,ap:0, mr:+2,h:[130,140],wb: 90},   // Dwarf
  7:{lp:25,ap:25,mr:+2,h:[154,188],wb:120},   // Warlock
  8:{lp:30,ap:25,mr:+2,h:[154,188],wb:110},   // Druid
  9:{lp:25,ap:30,mr:+2,h:[164,197],wb:110},   // Magician
 10:{lp:25,ap:25,mr:+3,h:[170,204],wb:120},   // Green Elf
 11:{lp:30,ap:25,mr:+4,h:[160,194],wb:120},   // Ice Elf
 12:{lp:25,ap:25,mr:+3,h:[170,210],wb:120}};  // Silvan Elf

// Starting money, from the table STAR.EXE walks at file 0x100A6D: roll d20, take the first
// record whose threshold is >= the roll, then money = rand(lo,hi) * 10 Heller.
// lo/hi below are in silver (pre-multiplication). Table at DS:0x5F32, pointers into DGROUP.
// Checked against all six ready-made heroes: Gorm 2000, Viraya 300, Calissa 0, Mirena 160,
// Iris 400, Norat 0 all fall in their class's bands. Hunters and Rogues are usually broke;
// a Dwarf starts rich.
const MONEY={
  1:[[14,5,5],[19,100,100],[20,300,300]],                                   // Jester
  2:[[1,1,1],[20,0,0]],                                                     // Hunter
  3:[[2,1,1],[4,20,20],[7,50,50],[10,30,30],[18,200,200],[20,1000,1000]],   // Warrior
  4:[[10,0,0],[17,2,2],[18,5,5],[20,10,10]],                                // Rogue
  5:[[9,10,10],[13,100,100],[19,200,200],[20,500,500]],                     // Thorwalian
  6:[[7,100,100],[16,200,200],[19,300,300],[20,1200,1200]],                 // Dwarf
  7:[[20,1,20]],                                                            // Warlock
  8:[[14,0,1],[15,1,6],[16,2,12],[18,1,20],[19,10,60],[20,10,200]],         // Druid
  9:[[3,1,6],[13,10,60],[16,10,200],[19,20,400],[20,5,1000]],               // Magician
 10:[[4,1,6],[6,1,20],[13,10,60],[19,10,200],[20,20,400]],                  // Green Elf
 11:[[1,1,6],[20,1,20]],                                                    // Ice Elf
 12:[[14,1,6],[19,1,20],[20,10,60]]};                                       // Silvan Elf

// The game reads an attribute as normal+change (its permanent value), not the "now" value,
// for every derived figure.
const perm=(a,k)=>{const x=a[k];return x?(x.normal||0)+(x.change||0):0;};

// Magic resistance, exactly as STAR.EXE computes it (the routine at file 0x5D168 is the
// ONLY place the game ever writes this field):
//   trunc((courage + wisdom + level) / 3) - 2*superstition + classBonus
// Superstition is the hidden negative attribute shown as SN, and it is what makes two
// magicians of similar talent differ by 4 points of resistance.
function magicResistance(h){const C=CLS[h.class]||CLS[3],a=h.attributes;
  return Math.trunc((perm(a,'courage')+perm(a,'wisdom')+(h.level||1))/3)-2*perm(a,'superstition')+C.mr;}

// Endurance (Ausdauer) = CURRENT life points + strength, so it falls as a hero is wounded.
// Taken from the two sprintf sites that build the character sheet (file 0xB8FC0, 0xB9096).
function endurance(h){return (h.life||0)+perm(h.attributes,'strength');}

function makeHero(rules, classId, buildDef, opts){
  opts=opts||{}; const rng=opts.rng||Math.random;
  const ri=(a,b)=>a+Math.floor(rng()*(b-a+1));
  const cls=rules.classes[classId-1];
  const SUB=root.ROA2SUBCLASS||opts.subclass;
  const CHARS=root.ROA2CHARS||opts.chars;
  const h={name:opts.name||cls.name,alias:'',picture:opts.picture||0,kind:0,class:classId,female:!!opts.female,
    height:ri(160,190),weight:ri(60,95),god:opts.god||1,level:1,experience:opts.experience||0,money:0,
    attributes:{},lifeMax:0,life:0,astralMax:0,astral:0,attack:[],parry:[],
    skills:new Array(52).fill(0),spells:new Array(85).fill(0),school:0,magic_resistance:1,items:[],
    illnesses:[1,2,3,4,5,6,7].map(k=>({illness:k,state:0,days:0,hurt:0,worse:0,flags:0})),from:'created',
    subclass:opts.buildKey||'classic'};
  // --- attributes, exactly as the original's MANUAL generation does it ---
  // Seven positives are rolled rand(8,13) and seven negatives rand(2,7), then the PLAYER
  // assigns each roll to an attribute of their choice ("Use roll %d for which attribute?",
  // GENTEXT 17). That assignment step, not the dice, is what makes a good character --
  // putting the lowest negative roll on Superstition is worth up to 8 points of magic
  // resistance. Automatic mode instead rolls 8..12 and 3..7 and assigns in fixed order,
  // which is why the game warns it gives worse values; we follow manual mode.
  // The spread must satisfy the class's NEEDS.DAT requirements; the original lets you
  // re-roll freely ("New Basic Values"), so that is what we do.
  const pri=((buildDef&&buildDef.priority_attributes)||[]).map(c=>ATTR_DSA[c]).filter(Boolean);
  const ALL=POS.concat(NEG);
  const reqs=(rules.needs&&rules.needs[classId])||[];
  const reqOf=k=>reqs.find(r=>ALL[r.attr]===k)||null;
  const fits=()=>reqs.every(r=>{const v=h.attributes[ALL[r.attr]].now;
    return r.max?(v<=r.value):(v>=r.value);});

  const assign=()=>{
    const posRolls=POS.map(()=>ri(8,13)).sort((a,b)=>b-a);   // best first
    const negRolls=NEG.map(()=>ri(2,7)).sort((a,b)=>a-b);    // lowest first
    // positives: the class's own minimums come first (hardest first), then the Build's
    // priorities, then whatever is left.
    const posOrder=[];
    POS.slice().map(k=>({k,r:reqOf(k)})).filter(x=>x.r&&!x.r.max)
       .sort((a,b)=>b.r.value-a.r.value).forEach(x=>posOrder.push(x.k));
    pri.forEach(k=>{if(POS.includes(k)&&!posOrder.includes(k))posOrder.push(k);});
    POS.forEach(k=>{if(!posOrder.includes(k))posOrder.push(k);});
    posOrder.forEach((k,i)=>{const v=posRolls[i];h.attributes[k]={now:v,normal:v,change:0};});
    // negatives: anything the class caps takes the lowest rolls, and so does Superstition
    // even when uncapped, because it is the one that drives magic resistance. Attributes
    // the class demands a MINIMUM of (a Jester's superstition, a Rogue's avarice) take the
    // highest rolls instead.
    const lowFirst=[],highFirst=[];
    NEG.forEach(k=>{const r=reqOf(k);
      if(r&&r.max)lowFirst.push({k,v:r.value});
      else if(r&&!r.max)highFirst.push({k,v:r.value});});
    lowFirst.sort((a,b)=>a.v-b.v);
    highFirst.sort((a,b)=>b.v-a.v);
    const negOrder=lowFirst.map(x=>x.k);
    if(!negOrder.includes('superstition')&&!highFirst.some(x=>x.k==='superstition'))
      negOrder.push('superstition');
    NEG.forEach(k=>{if(!negOrder.includes(k)&&!highFirst.some(x=>x.k===k))negOrder.push(k);});
    highFirst.forEach(x=>negOrder.push(x.k));          // these get the tail: the highest rolls
    negOrder.forEach((k,i)=>{const v=negRolls[i];h.attributes[k]={now:v,normal:v,change:0};});};

  assign();
  for(let tries=0;tries<200&&!fits();tries++)assign();
  // If the dice never obliged, nudge the offending attributes to the limit -- the same
  // thing the original's automatic mode does when it clamps a spread to the class.
  if(!fits())reqs.forEach(r=>{const a=h.attributes[ALL[r.attr]];
    if(r.max&&a.now>r.value){a.now=a.normal=r.value;}
    else if(!r.max&&a.now<r.value){a.now=a.normal=r.value;}});
  // --- skills from the class table, then bump the Build's focus skills ---
  rules.skills.forEach((s,i)=>{h.skills[i]=(cls.skills&&cls.skills[s.name])||0;});
  // The original spends skill-increase attempts during generation, so a ready-made hero
  // sits above its bare class table: measured across the game's own six, 14-19 points
  // (usually 17) over 12-16 skills, never more than +2 on any one. Spend the same budget,
  // the Build's focus skills first so the sub-class still reads clearly.
  let budget=ri(14,19);
  const focus=(buildDef&&buildDef.level_up_focus&&SUB&&SUB.focusIds)
    ? SUB.focusIds(buildDef,rules.skills.map((s,i)=>({id:i,name:s.name}))).filter(id=>id>=0&&id<h.skills.length)
    : [];
  const inFocus=new Set(focus);
  for(const id of focus){if(budget<2)break;h.skills[id]+=2;budget-=2;}
  const rest=h.skills.map((v,i)=>i).filter(i=>!inFocus.has(i)).sort((a,b)=>h.skills[b]-h.skills[a]);
  for(const id of rest){if(budget<=0)break;h.skills[id]+=1;budget--;}
  // --- spells for caster classes ---
  if(CASTER.has(classId)&&cls.spells){rules.spells.forEach((s,i)=>{h.spells[i]=cls.spells[s.name]||0;});}
  // --- derived figures, straight from the game's own tables and formulas ---
  h.alias=h.alias||h.name;   // the game's own heroes carry the name as the alias
  const C=CLS[classId]||CLS[3];
  // the game sets these straight from its class tables -- no attribute term at all
  h.lifeMax=h.life=C.lp;
  h.astralMax=h.astral=C.ap;
  h.height=ri(C.h[0],C.h[1]);
  h.weight=(h.height-C.wb)*40;              // ounces, exactly as STAR.EXE computes it
  h.magic_resistance=magicResistance(h);    // depends on the attributes rolled above
  h.endurance=h.enduranceMax=endurance(h);
  // --- attack/parry (7 melee groups), tiered by class, with a nudge where the weapon skill is good ---
  const tier=CASTER.has(classId)?(ELF.has(classId)?1:0):2;   // 0 pure caster, 1 elf, 2 fighter
  const baseAT=[5,7,9][tier], basePA=[4,6,8][tier];
  for(let g=0;g<7;g++){h.attack[g]=baseAT+ri(0,2);h.parry[g]=basePA+ri(0,2);
    if(h.skills[g]>=4){h.attack[g]+=1;h.parry[g]+=1;}}
  // --- gear: the game's own starting-kit giver picks & equips a weapon by best skill, plus armour for fighters ---
  if(CHARS&&CHARS.giveKit){try{CHARS.giveKit(h,rules);}catch(e){}}
  {const roll=ri(1,20),bands=MONEY[classId]||MONEY[3];
   const band=bands.find(b=>roll<=b[0])||bands[bands.length-1];
   h.money=ri(band[1],band[2])*10;}
  return h;}

const api={makeHero,magicResistance,endurance,CLS,MONEY,POS,NEG,CASTER,ELF,ATTR_DSA};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ROA2CREATE=api;
})(this);
