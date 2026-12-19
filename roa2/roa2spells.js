// Realms of Arkania 2 (Star Trail): the spell table and spells in battles.
// Written from our own notes in FORMATS.md ("Spells"). No THREE needed; works in the browser and in node.
// The spell table (tests, cost, when it can be cast, whom it is aimed at) is read from the player's STAR.EXE. What each
// spell does in a battle lives in the game's code, so BATTLE_SPELLS below is our own reading of the rules, kept in one
// place (and in the YAML file) so it can be tuned.
(function(root){
'use strict';
const s8=x=>x>127?x-256:x;
const ATTR=['courage','wisdom','charisma','dexterity','agility','intuition','strength'];
const SHORT=['MU','KL','CH','FF','GE','IN','KK'];
const ROW=12, COUNT=86;            // row 0 is the unused spell 0; 85 spells follow; a row starting with FF ends the table
const WHEN={'-1':'outside battles','0':'any time','1':'battles only'};

// Found by its shape, not by a fixed place: an all-zero row, then 85 rows of tests 0-6, a when-byte of -1/0/1 and a
// non-zero group byte, then FF.
function findSpellTable(exe){
  for(let o=0;o+COUNT*ROW<exe.length;o++){
    if(exe[o+COUNT*ROW]!==0xff)continue;let ok=true;
    for(let k=0;k<ROW&&ok;k++)if(exe[o+k])ok=false;
    for(let i=1;i<COUNT&&ok;i++){const r=o+i*ROW;
      if(exe[r]>6||exe[r+1]>6||exe[r+2]>6||exe[r+3]>6||![0,1,0xff].includes(exe[r+5])||exe[r+11]||!exe[r+10]||!(exe[r+4]===0xff||exe[r+4]<40))ok=false;}
    if(ok)return o;}
  return -1;}
function readSpells(exe,names){
  const at=findSpellTable(exe);if(at<0)throw new Error('The spell table was not found in this STAR.EXE.');
  const out=[];
  for(let i=1;i<COUNT;i++){const b=exe.subarray(at+i*ROW,at+i*ROW+ROW);
    out.push({id:i,name:(names&&names[i-1])||'spell '+i,origin:b[0],test:[b[1],b[2],b[3]].map(k=>ATTR[k]),
      cost:s8(b[4]),when:s8(b[5]),aim:b[6],target:b[7],flag:b[8],resisted:!!b[9],group:b[10]});}
  return {spells:out,spell_table_at:at};}
const testText=s=>s.test.map(a=>SHORT[ATTR.indexOf(a)]).join('/');

// ---------- the spell rules ----------
// The Dark Eye 3rd edition test, as we understand it: three d20, one against each tested attribute. Each point a die
// rolls over its attribute is paid from the caster's spell value (after the difficulty). With a value below 0, every die
// must instead come in that many points under its attribute. Two 1s always work, two 20s always fail.
const DEFAULT_SPELL_RULES={
  failed_cast_cost:0.5,       // a failed spell still costs this share of its astral points (rounded up)
  failed_variable_cost:2,     // ...and this much for a spell whose cost depends on what it does
  monster_spell_value:'5 + level',  // stand-in: monsters have no spell values in MONSTER.DAT that we know of
  monster_spell:52,           // stand-in: casting monsters use Fulminictus until we find their spell lists
  movement_cost:5,
  auto_min_chance:0.3,
  cast_bonus:0};       // the computer only casts a spell that works at least this often           // the manual: casting costs 5 movement points and ends the caster's turn
function spellTest(attrs,value,difficulty,rng){
  const d=[0,0,0].map(()=>1+Math.floor(rng()*20));
  const ones=d.filter(x=>x===1).length,twenties=d.filter(x=>x===20).length;
  if(twenties>=2)return {ok:false,left:0,dice:d,botch:true};
  if(ones>=2)return {ok:true,left:Math.max(0,value-difficulty),dice:d};
  let points=value-difficulty,ok=true;
  if(points<0){for(let k=0;k<3;k++)if(d[k]>attrs[k]+points)ok=false;return {ok,left:0,dice:d};}
  for(let k=0;k<3;k++)if(d[k]>attrs[k])points-=d[k]-attrs[k];
  return {ok:points>=0,left:Math.max(0,points),dice:d};}

// What a spell does in a battle (our reading; the numbers are stand-ins until we find the game's own).
//   damage: dice (ignores armour unless armour:true); cost 'damage' means the caster pays what the spell does.
//   dice_per: the caster buys d6 at this many astral points each, up to max_dice.
//   status: the target loses its turns for this many rounds (sleep ends when it is hurt).
//   attack: a change to the target's attack value for the rest of the battle.
//   heal: the caster heals an ally next to them (or themselves), 1 astral point per life point.
const BATTLE_SPELLS={
  52:{does:'damage',dice:'2d6',add_left:true,cost:'damage'},              // Fulminictus
  53:{does:'damage',dice_per:2,max_dice:6,armour:true},                   // Ignifaxius
  49:{does:'status',status:'dazzled',rounds:1},                           // Lightning
  16:{does:'status',status:'asleep',rounds:10,wakes_when_hurt:true},      // Somnigravis
  72:{does:'status',status:'paralysed',rounds:5},                         // Paralyze
  12:{does:'status',status:'afraid',rounds:3},                            // Horriphobus
  7:{does:'status',status:'charmed',rounds:3},                            // Bambaladam
  54:{does:'attack',attack:-3},                                           // Plumbumbarum
  33:{does:'heal',touch:true}};                                           // Balm of Roond
const dist=(a,t)=>Math.abs(a.column-t.column)+Math.abs(a.row-t.row);
function rollText(t,rng){const m=/^(\d+)d(\d+)$/.exec(t);let s=0;for(let i=0;i<+m[1];i++)s+=1+Math.floor(rng()*+m[2]);return s;}

// Spells this unit could cast now at this target (known, in battle, enough astral points, effect known).
function castable(b,u,spells){
  if(!u.astral||!spells)return [];
  return spells.filter(s=>{const e=BATTLE_SPELLS[s.id];if(!e||s.when<0)return false;
    if(u.side==='party'&&!(u.spells&&u.spells[s.id-1]>-20))return false;
    const min=s.cost>0?s.cost:e.dice_per||1;return u.astral>=min;});}
function canTarget(b,u,s,t){const e=BATTLE_SPELLS[s.id];if(!e||!b.alive(b,t))return false;
  if(e.does==='heal')return t.side===u.side&&t.life<t.lifeMax&&(t===u||dist(u,t)===1);
  return t.side!==u.side;}

// Cast one spell in a battle. Returns 'ok', 'failed' or null (not allowed). b.alive and b.roll come from roa2battle.
function cast(b,u,s,t,opts={}){
  const sr={...DEFAULT_SPELL_RULES,...(b.spellRules||{})},e=BATTLE_SPELLS[s.id],rng=b.rng;
  if(!e||!canTarget(b,u,s,t))return null;
  const attrs=s.test.map(a=>u.attributes[a]);
  const value=(u.side==='party'?u.spells[s.id-1]:5+(u.level||0))+(sr.cast_bonus||0);
  const difficulty=(s.resisted&&t.side!==u.side?Math.max(0,t.magic_resistance||0):0);
  const res=spellTest(attrs,value,difficulty,rng);
  if(!res.ok){const pay=s.cost>0?Math.ceil(s.cost*sr.failed_cast_cost):sr.failed_variable_cost;
    u.astral=Math.max(0,u.astral-pay);b.log.push([b.round,u.name,'fails to cast '+s.name+' at',t.name]);return 'failed';}
  let pay=s.cost>0?s.cost:0;
  if(e.does==='damage'){let sp;
    if(e.dice_per){const n=Math.min(e.max_dice,Math.floor(u.astral/e.dice_per));sp=0;for(let i=0;i<n;i++)sp+=1+Math.floor(rng()*6);pay=n*e.dice_per;}
    else sp=rollText(e.dice,rng)+(e.add_left?res.left:0);
    if(e.cost==='damage'){sp=Math.min(sp,u.astral);pay=sp;}
    if(e.armour)sp=Math.max(0,sp-t.armour);
    t.life-=sp;wake(t);b.log.push([b.round,u.name,'casts '+s.name+' at',t.name,sp,t.life]);
    if(!b.alive(b,t))b.log.push([b.round,t.name,t.life<=0?'dies':'falls',null]);}
  else if(e.does==='status'){t.status={kind:e.status,rounds:e.rounds,wakes:!!e.wakes_when_hurt};
    b.log.push([b.round,u.name,'casts '+s.name+': '+t.name+' is '+e.status,null]);}
  else if(e.does==='attack'){t.attack+=e.attack;b.log.push([b.round,u.name,'casts '+s.name+' on',t.name+' (attack '+(e.attack>0?'+':'')+e.attack+')']);}
  else if(e.does==='heal'){const n=Math.min(t.lifeMax-t.life,u.astral);t.life+=n;pay=n;
    b.log.push([b.round,u.name,'casts '+s.name+' on',t.name+' (+'+n+' life, now '+t.life+')']);}
  u.astral=Math.max(0,u.astral-pay);return 'ok';}
function wake(t){if(t.status&&t.status.wakes)t.status=null;}

// How likely a cast is to work (counted over fixed dice, so it never uses up the battle's own dice).
function chance(u,s,difficulty,bonus){
  const value=(u.side==='party'?u.spells[s.id-1]:5+(u.level||0))+(bonus||0),attrs=s.test.map(a=>u.attributes[a]);
  let x=12345,ok=0;const r=()=>{x=(x*1103515245+12345)>>>0;return (x>>>8)/16777216;};
  for(let i=0;i<300;i++)if(spellTest(attrs,value,difficulty,r).ok)ok++;return ok/300;}
// The computer's choice for a caster: heal an ally in trouble, otherwise the first spell in its order of preference at
// the nearest foe, skipping spells it is unlikely to manage (below min_chance).
function autoCast(b,u,spells){
  const sr={...DEFAULT_SPELL_RULES,...(b.spellRules||{})},min=sr.auto_min_chance;
  const can=castable(b,u,spells).filter(s=>chance(u,s,0,sr.cast_bonus)>=min);if(!can.length)return null;
  const heal=can.find(s=>BATTLE_SPELLS[s.id].does==='heal');
  if(heal){const hurt=b.units.filter(t=>t.side===u.side&&b.alive(b,t)&&t.life<t.lifeMax/3&&canTarget(b,u,heal,t));
    if(hurt.length)return [heal,hurt[0]];}
  const pref=[52,53,72,16,49,12,7,54];
  const foes=b.units.filter(t=>t.side!==u.side&&b.alive(b,t)&&!t.status).sort((x,y)=>dist(u,x)-dist(u,y));
  for(const id of pref){const s=can.find(x=>x.id===id);if(!s||!foes.length)continue;
    const t=foes.find(f=>!s.resisted||chance(u,s,Math.max(0,f.magic_resistance||0))>=min);if(t)return [s,t];}
  return null;}

function spellsYAML(spells){
  return spells.map(s=>{const d={id:s.id,name:s.name,test:testText(s),cost:s.cost>0?s.cost:'varies',when:WHEN[s.when]};
    if(s.resisted)d.magic_resistance=true;if(BATTLE_SPELLS[s.id])d.in_battle=BATTLE_SPELLS[s.id];return d;});}

// The faster option for spells: +2 to every cast (failure costs and magic resistance unchanged, so mages are not overpowered).
const SPELL_PRESETS={original:DEFAULT_SPELL_RULES,faster:{...DEFAULT_SPELL_RULES,cast_bonus:2}};
const api={SPELL_PRESETS,chance,ATTR,findSpellTable,readSpells,testText,DEFAULT_SPELL_RULES,spellTest,BATTLE_SPELLS,castable,canTarget,cast,autoCast,spellsYAML};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ROA2SPELLS=api;
})(typeof window!=='undefined'?window:globalThis);
