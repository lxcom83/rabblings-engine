// Realms of Arkania 2 (Star Trail): experience and new levels. Written from our own notes in FORMATS.md ("Experience and
// levels") and the game manual (p. 43: experience table and what a new level gives). Works in the browser and in node.
(function(root){
'use strict';
const POSITIVE=['courage','wisdom','charisma','dexterity','agility','intuition','strength'];
const NEGATIVE=['superstition','acrophobia','claustrophobia','avarice','necrophobia','curiosity','violent_temper'];
const CLASS_NAMES=['Jester','Hunter','Warrior','Rogue','Thorwalian','Dwarf','Warlock','Druid','Magician','Green Elf','Ice Elf','Silvan Elf'];

// The manual's table (level 2 at 5,000, 3 at 15,000, 4 at 30,000, 5 at 50,000, 6 at 75,000) is 2,500 x level x
// (level - 1). The people who join the party fit the same rule far beyond level 6 (Korima level 7 at 105,800,
// Ingramosch level 17 at 685,600), so we use it for every level.
const LEVEL_RULES={
  experience_for_level:'2500 x level x (level - 1)',
  monster_experience_scale:50,   // stand-in: MONSTER.DAT byte 24 is small (Orc 8, Ogre 20); times 50 matches the hero table's scale
  share:'split between the heroes still standing',
  life_up:'1d6',                 // the manual: life up by up to 6 points
  magic_points:8,                // the manual: magic users get up to 8 points to share between life and astral
  attribute_up:1,                // the manual: one positive attribute +1...
  negative_down:2,               // ...and the negative attributes down by 2 points in all
  skill_tries:{default:20,Magician:15},                       // the manual: skill increase attempts per level
  spell_tries:{Magician:40,Druid:25,Warlock:25,'Green Elf':20,'Ice Elf':20,'Silvan Elf':20},
  raise_roll:'2d6 above the value (3d6 from 10 up)',          // The Dark Eye 3rd edition increase roll
  max_value:18};

const forLevel=(level,r=LEVEL_RULES)=>2500*level*(level-1);
function levelFor(ep){let l=1;while(forLevel(l+1)<=ep)l++;return l;}
const className=h=>CLASS_NAMES[h.class-1]||'';
const isCaster=h=>(h.astralMax||0)>0;
const dice=(n,rng)=>{let s=0;for(let i=0;i<n;i++)s+=1+Math.floor(rng()*6);return s;};
const nowOf=v=>v&&typeof v==='object'?v.now:v;

// Experience from a won battle: the monsters that fell, scaled, shared between the heroes still standing.
// Monsters that ran away in a rout (Rabblings combat) count as beaten, so that option never costs experience.
function battleExperience(b,rules=LEVEL_RULES){
  const fallen=b.units.filter(u=>u.side!=='party'&&(b.routed||!b.alive(b,u))),standing=b.units.filter(u=>u.side==='party'&&u.monster==null&&!u.ally&&b.alive(b,u));
  const total=fallen.reduce((a,u)=>a+(u.experience||0),0)*rules.monster_experience_scale;
  return {total,each:standing.length?Math.floor(total/standing.length):0,heroes:standing.map(u=>u.name)};}
function award(party,names,ep){const log=[];for(const h of party)if(names.includes(h.name)){h.experience=(h.experience||0)+ep;
  if(levelFor(h.experience)>h.level)log.push(h.name+' can rise to level '+levelFor(h.experience)+'.');}return log;}
const canLevel=h=>levelFor(h.experience||0)>h.level;

// One level up. choice: {attribute, negatives:[names, one per point], astral: points of the magic share to astral}.
// Skill and spell tries are spent on the skills and spells the hero is best at (the ones they use), up to the
// skill table's tries per skill (tests[i].tries) and 3 per spell.
function levelUp(h,choice,ctx){const {rng,tests,rules=LEVEL_RULES}=ctx,log=[];if(!canLevel(h))return null;
  h.level++;log.push(h.name+' reaches level '+h.level+'.');
  const a=choice.attribute&&h.attributes[choice.attribute];
  if(a&&POSITIVE.includes(choice.attribute)){if(typeof a==='object'){a.now+=rules.attribute_up;a.normal+=rules.attribute_up;}else h.attributes[choice.attribute]+=rules.attribute_up;
    log.push(choice.attribute+' +'+rules.attribute_up+'.');}
  for(const n of (choice.negatives||[]).slice(0,rules.negative_down)){const v=h.attributes[n];if(!v||!NEGATIVE.includes(n))continue;
    if(typeof v==='object'){if(v.normal>2){v.now--;v.normal--;}}else if(v>2)h.attributes[n]--;log.push(n.replace('_',' ')+' -1.');}
  let life,astral=0;
  if(isCaster(h)){const ast=Math.max(0,Math.min(rules.magic_points,choice.astral==null?Math.floor(rules.magic_points/2):choice.astral));
    astral=ast;life=rules.magic_points-ast;}else life=dice(1,rng);
  h.lifeMax+=life;h.life+=life;if(astral){h.astralMax+=astral;h.astral+=astral;}
  log.push('Life +'+life+(astral?', astral +'+astral:'')+'.');
  const cls=className(h),raise=(value)=>value<rules.max_value&&dice(value<10?2:3,rng)>value;
  // skills. A sub-class auto-level track may pass choice.skillFocus (skill ids to raise first); without it the
  // order is unchanged — the skills the hero is already best at, exactly as before.
  let tries=rules.skill_tries[cls]||rules.skill_tries.default;const up=[];
  const focus=(choice.skillFocus||[]).filter(id=>id<h.skills.length),focusSet=new Set(focus);
  const rest=tests.filter(t=>t.id<h.skills.length&&!focusSet.has(t.id)).map(t=>t.id).sort((x,y)=>(h.skills[y]||0)-(h.skills[x]||0));
  const skillOrder=[...focus,...rest];
  for(const id of skillOrder){if(tries<=0)break;const max=Math.max(1,tests[id].tries||1);
    for(let k=0;k<max&&tries>0;k++){tries--;if(raise(h.skills[id])){h.skills[id]++;up.push(tests[id].name);
      if(id<7&&h.attack&&h.parry){if(h.attack[id]<=h.parry[id])h.attack[id]++;else h.parry[id]++;}break;}}}
  if(up.length)log.push('Skills up: '+up.join(', ')+'.');
  // spells
  let st=rules.spell_tries[cls]||0;const sup=[];
  if(st&&h.spells){const order=h.spells.map((v,i)=>i).sort((x,y)=>h.spells[y]-h.spells[x]);
    for(const i of order){if(st<=0)break;for(let k=0;k<3&&st>0;k++){st--;if(raise(h.spells[i])){h.spells[i]++;sup.push(i);break;}}}}
  if(sup.length)log.push(sup.length+' spell'+(sup.length>1?'s':'')+' up.');
  return {log,life,astral,skills:up,spells:sup};}

// A default choice for the computer: raise the attribute the class leans on, lower the worst negative ones.
function defaultChoice(h){const pos=POSITIVE.filter(k=>h.attributes[k]!=null).sort((x,y)=>nowOf(h.attributes[y])-nowOf(h.attributes[x]));
  const neg=NEGATIVE.filter(k=>h.attributes[k]!=null).sort((x,y)=>nowOf(h.attributes[y])-nowOf(h.attributes[x]));
  return {attribute:pos[0],negatives:[neg[0],neg[0]],astral:isCaster(h)?4:0};}

const api={POSITIVE,NEGATIVE,CLASS_NAMES,LEVEL_RULES,forLevel,levelFor,battleExperience,award,canLevel,levelUp,defaultChoice};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ROA2LEVELS=api;
})(this);
