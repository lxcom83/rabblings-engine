// Realms of Arkania 2 (Star Trail): the spell table and spells in battles.
// Written from our own notes in FORMATS.md ("Spells"). No THREE needed; works in the browser and in node.
// The spell table (tests, cost, when it can be cast, whom it is aimed at) is read from the player's STAR.EXE, and so are the
// monsters' own spells and which monster knows which. What each spell does was read from the program's routine for it and
// written down as numbers in BATTLE_SPELLS (and in the YAML ruleset); lines marked (ours) are not read yet.
(function(root){
'use strict';
const s8=x=>x>127?x-256:x;
const ATTR=['courage','wisdom','charisma','dexterity','agility','intuition','strength'];
const SHORT=['MU','KL','CH','FF','GE','IN','KK'];
const ROW=12, COUNT=86;            // row 0 is the unused spell 0; 85 spells follow; a row starting with FF ends the table
// which of the heroes' spells each of the monsters' 14 is
const MONSTER_AS=[0,5,7,8,12,27,33,49,51,52,53,54,56,62,72];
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
  // The monsters' spells follow 0x42c bytes on: rows of 10 (cost, target, reach, three attributes, resisted, own side, group),
  // row 0 unused, 14 spells; then lists of 5, one for each kind of caster (byte 34 of a MONSTER.DAT row; 255 ends a list).
  const mt=at+0x42c,monster_spells=[],spell_lists=[];
  if(mt+0xfa<=exe.length&&!exe[mt]&&exe[mt+1]===0){for(let i=1;i<=14;i++){const b=exe.subarray(mt+i*10,mt+i*10+10);
      monster_spells.push({id:i,as:MONSTER_AS[i],cost:s8(b[0]),target:b[1],reach:b[2],test:[b[3],b[4],b[5]].map(k=>ATTR[k]),resisted:!!b[6]});}
    for(let i=0;i<13;i++)spell_lists.push({id:i,spells:[...exe.subarray(mt+0x96+5*i,mt+0x9b+5*i)].filter(x=>x!==255)});}
  return {spells:out,spell_table_at:at,monster_spells,spell_lists};}
const testText=s=>s.test.map(a=>SHORT[ATTR.indexOf(a)]).join('/');

// ---------- the spell rules (read from STAR.EXE, stubs 302, 127 to 130, 98 and 120; FORMATS.md, "Spells") ----------
// The test: three d20 added up, plus the difficulty (the target's magic resistance), less the caster's spell value. It
// works when that is no more than the three attributes added up. Two 20s always fail. Monsters have no spell value.
const DEFAULT_SPELL_RULES={
  failed_cast_cost:0.5,       // a failed spell still costs half its astral points, rounded down (1 stays 1)
  failed_variable_cost:'5-10',// a spell whose cost depends on what it does: 5 to 10
  worst_value:-5,             // nobody can cast a spell they know worse than this
  monster_astral:5,           // a monster needs this many astral points to try
  recover_most:50,            // the best chance in a hundred of shaking a spell off, however long the fight has lasted
  hero_wakes:74,              // a sleeping hero's chance in a hundred to wake at their turn
  dark:-4,                    // attack and parry in the dark
  auto_min_chance:0.3,        // (ours) the computer playing a hero only casts what works at least this often
  cast_bonus:0};
function spellTest(attrs,value,difficulty,rng){
  const d=[0,0,0].map(()=>1+Math.floor(rng()*20));
  if(d.filter(x=>x===20).length>=2)return {ok:false,left:0,dice:d,botch:true};
  const left=attrs[0]+attrs[1]+attrs[2]+value-difficulty-d[0]-d[1]-d[2]+1;return {ok:left>0,left:Math.max(0,left),dice:d};}

// What a spell does in a battle.
//   target: foe (anywhere), near (a foe on the next square), friend (oneself or somebody on the next square), other (a friend,
//   not oneself), self, corpse. cost: only for spells whose table row says "it depends".
//   status: what the target is, with recover: at each of its turns the target shakes it off with this many in a hundred plus
//   one for each round fought; or rounds: turns lost. bad_for: who is immune (undead: half the cost is lost; animals: nothing).
//   change: added to the target's numbers, for so many rounds (a round is 9 ticks of the game's clock); 0 is the whole fight.
//   ask: the caster chooses how much to put in, from..to; each: astral points for one; or square: the number squared.
const BATTLE_SPELLS={
  1:{does:'cure',cures:'dominated',target:'friend',cost:'8-20'},                                            // Domination
  3:{does:'guardian',target:'self',ask:[1,999],each:1},                                                    // Guardian: the original counts the points and never uses them
  4:{does:'dispel',target:'near'},                                                                          // Illusion
  5:{does:'cure',cures:'petrified',target:'friend',cost:'5-50'},                                            // Transformation
  6:{does:'status',status:'tied',recover:5,target:'foe',bad_for:'undead'},                                  // Ball and Chain
  7:{does:'status',status:'pacified',recover:5,target:'near',bad_for:'undead',not_on:'animals'},            // Bambaladam
  8:{does:'status',status:'dominated',recover:2,target:'near',bad_for:'undead',attacks:2},                  // Evil Eye
  9:{does:'status',status:'fleeing',target:'near',not_on:'animals'},                                        // Great Need
  10:{does:'change',change:{attack:-2,parry:-2},rounds:0,target:'near',bad_for:'undead'},                   // Confusion
  11:{does:'status',status:'pacified',recover:5,target:'near',only_on:'animals',cost:'experience'},         // Master of Animals
  12:{does:'status',status:'fleeing',target:'near',bad_for:'undead and magical'},                           // Horriphobus
  15:{does:'status',status:'pacified',recover:5,target:'near',only_on:'animals',cost:'experience'},         // Meekness
  16:{does:'status',status:'asleep',recover:10,wakes_when_hurt:true,target:'foe',bad_for:'undead'},         // Somnigravis
  17:{does:'status',status:'dancing',recover:5,target:'near',bad_for:'undead'},                             // Dance!
  18:{does:'demon',demon:'heshthot',target:'self',needs:13},                                                // Blood & Furor
  21:{does:'demon',demon:'zant',target:'self',needs:13},                                                    // Heptagon
  22:{does:'crows',target:'foe'},                                                                           // Summon Crows
  23:{does:'raise',monster:16,target:'corpse'},                                                             // Skeletarius
  24:{does:'demon',demon:'elemental',target:'self',needs:13},                                               // Conjure Elemental
  27:{does:'change',change:{attack:2,parry:2,attacks:1,fast:1},rounds:10,target:'friend',once:'accelerated',
    monsters:{attack:1,parry:1,attacks:1,fast:1}},  // Acceleratus
  33:{does:'heal',target:'friend',each:1,least:7},                                                          // Balm of Roond
  34:{does:'heal',target:'other',each:2,least:0},                                                           // Witch's Spit
  40:{does:'look',target:'near'},                                                                           // Attributes
  45:{does:'change',change:{unseen:1},rounds:0,target:'self',once:'unseen'},                                // Chameleony
  46:{does:'double',target:'friend'},                                                                       // Duplication
  49:{does:'status',status:'blinded',rounds:3,target:'foe'},                                                // Lightning
  50:{does:'change',change:{attacks:1},rounds:'asked',target:'self',ask:[1,20],start:5,each:2,once:'shadow'},  // Darkness' Power
  51:{does:'break',target:'foe'},                                                                           // Iron Rust
  41:{does:'scout',target:'self'},                                                                          // Exposami
  48:{does:'nothing',target:'self'},                                                                        // Witch's Knot: no effect in the original
  52:{does:'damage',dice:'3d6',level:true,target:'foe'},                                                    // Fulminictus
  53:{does:'fire',target:'foe',ask:[1,'level + 1']},                                                        // Ignifaxius
  54:{does:'change',change:{attack:-3},rounds:0,target:'foe'},                                              // Plumbumbarum
  55:{does:'crows',target:'foe',item:140},                                                                  // Terror Broom
  56:{does:'change',change:{attack:5,parry:-5,damage:5},rounds:'3-22',cost:'rounds',target:'friend',once:'raging'},  // Terror Power
  57:{does:'change',change:{missile:5},rounds:5,target:'friend',once:'sharp'},                              // Accurate Eye
  61:{does:'change',change:{magic_resistance:2},rounds:0,target:'friend'},                                  // Arcano
  62:{does:'change',change:{armour:1},rounds:50,target:'self',ask:[1,9],square:true},                       // Magic Armor
  63:{does:'attribute',attribute:'charisma',add:2,target:'other'},64:{does:'change',change:{fire_guard:1},rounds:0,target:'self',once:'fire_guard'},  // Increase CH, Fire's Bane
  65:{does:'attribute',attribute:'dexterity',add:2,target:'other'},66:{does:'attribute',attribute:'agility',add:2,target:'other'},
  67:{does:'attribute',attribute:'intuition',add:2,target:'other'},68:{does:'attribute',attribute:'strength',add:2,target:'other'},
  69:{does:'attribute',attribute:'wisdom',add:2,target:'other'},70:{does:'attribute',attribute:'courage',add:2,target:'other'},
  72:{does:'status',status:'petrified',recover:2,target:'foe'},                                             // Paralyze
  73:{does:'status',status:'toadstool',recover:2,target:'near',cost:'resistance'},                          // Salother
  80:{does:'dark',target:'self'}};                                                                          // Darkness
// attack and parry of somebody under a spell; "none" is 0 and no parry at all
const UNDER={blinded:-6,tied:-2,dancing:-5,petrified:'none',toadstool:'none'};
// these creatures come when called: MONSTER.DAT numbers
const CALLED={heshthot:[4,17],zant:80,elemental:82};
const UNDEAD=[25,63],ICE=27;                 // pictures: skeletons and mummies; the creature fire hurts twice as much
const AMULET=264,FIRE_ITEMS=[286,220];       // an amulet that turns domination away; what halves a monster's fire and Fulminictus

const dist=(a,t)=>Math.abs(a.column-t.column)+Math.abs(a.row-t.row);
const one=(rng,n)=>1+Math.floor(rng()*n),between=(rng,a,z)=>a+Math.floor(rng()*(z-a+1));
const range=(t,rng)=>{const m=/^(\d+)-(\d+)$/.exec(String(t));return m?between(rng,+m[1],+m[2]):+t;};
function rollText(t,rng){const m=/^(\d+)d(\d+)$/.exec(t);let s=0;for(let i=0;i<+m[1];i++)s+=one(rng,+m[2]);return s;}
const carries=(u,ids)=>(u.items||[]).some(x=>ids.includes(x.item));
// a hero's attributes are records {start, now, ...}; a monster's are plain numbers
const attr=(u,a)=>{const v=u.attributes[a];return v&&typeof v==='object'?v.now:v||0;};
const isUndead=u=>UNDEAD.includes(u.figure)&&u.monster!=null;
const valueOf=(u,s)=>u.monster!=null?0:u.spells[s.id-1];
// what a caster may put in, and what is put in when nobody was asked: [least, most, usual]
function power(u,e){if(!e.ask)return null;const per=e.each||1,most0=e.ask[1]==='level + 1'?(u.level||1)+1:e.ask[1];let most=most0;
  if(e.square){while(most>1&&most*most>u.astral)most--;}else if(e.each)most=Math.min(most0,Math.floor((u.astral-(e.start||0))/per));
  most=Math.max(e.ask[0],most);const usual=e.square?Math.min(3,most):e.each?Math.min(5,most):Math.max(1,Math.min(most,Math.round(u.astral/3.5)));return [e.ask[0],most,usual];}

// Spells this unit could cast now (known well enough, for battles, enough astral points, something to do in a battle).
function castable(b,u,spells){
  if(!u.astral||!spells)return [];const sr={...DEFAULT_SPELL_RULES,...(b.spellRules||{})};
  return spells.filter(s=>{const e=BATTLE_SPELLS[s.id];if(!e)return false;
    if(u.monster!=null)return u.astral>=Math.max(sr.monster_astral,s.cost);
    if(s.when<0||!(u.spells&&u.spells[s.id-1]>=sr.worst_value))return false;
    if(e.item&&!carries(u,[e.item]))return false;
    return u.astral>=Math.max(1,s.cost,e.needs||0,(e.start||0)+(e.each&&e.ask?e.each:0));});}
function canTarget(b,u,s,t){const e=BATTLE_SPELLS[s.id];if(!e||!t)return false;
  if(e.target==='corpse')return t.side!==u.side&&t.monster!=null&&!b.alive(b,t);
  if(!b.alive(b,t))return false;const near=dist(u,t)===1,friend=t.side===u.side;
  if(e.target==='self')return t===u;
  if(e.target==='foe')return !friend;if(e.target==='near')return !friend&&near;
  if(!friend||!(t===u||near)||(e.target==='other'&&t===u))return false;
  if(e.does==='heal')return t.life<t.lifeMax;if(e.does==='cure')return !!t.status&&t.status.kind===e.cures;
  return true;}

// changes that wear off: kept in b.timed and taken back when their round comes (0: not in this fight)
const PLAIN=['attack','parry','armour','attacks','magic_resistance','unseen','fire_guard'];
function apply1(t,c,only){for(const k of Object.keys(c)){const v=c[k];if(only&&!only.includes(k))continue;
    if(PLAIN.includes(k))t[k]=(t[k]||0)+v;
    else if(k==='damage')t.damage={...t.damage,plus:t.damage.plus+v};
    else if(k==='missile'){if(t.missile)t.missile.value+=v;}
    else if(k==='fast'){t.slow=t.move;t.move=Math.min(12,t.move*2);}}}
// what lies on a fighter is kept in t.mods, so that a new weapon or armour in hand gets it again
function reapply(t){for(const c of t.mods||[])apply1(t,c,['attack','parry','armour','attacks','damage','missile']);}
function change(b,t,c,rounds){apply1(t,c);(t.mods||(t.mods=[])).push(c);
  if(b.mp&&c.fast)b.mp.delete(t.id);
  if(rounds)(b.timed||(b.timed=[])).push({id:t.id,until:b.round+rounds,c});}
function wearOff(b){if(!b.timed)return;const due=b.timed.filter(x=>x.until<=b.round);b.timed=b.timed.filter(x=>x.until>b.round);
  for(const x of due){const t=b.units.find(q=>q.id===x.id);if(!t)continue;const back={};for(const k of Object.keys(x.c))if(k!=='fast')back[k]=-x.c[k];apply1(t,back);t.mods=(t.mods||[]).filter(m=>m!==x.c);
    if(x.c.fast&&t.slow){t.move=t.slow;t.slow=0;}if(x.once)t.under&&delete t.under[x.once];}}
const ONE=c=>c>1?'s':'';
const IS={tied:'cannot move',pacified:'will not attack any more',dominated:'fights on the other side',fleeing:'panics and runs',asleep:'falls asleep',dancing:'dances as if possessed',blinded:'is blinded',petrified:'is petrified',toadstool:'is a toadstool now'};
function setStatus(b,t,e){const was=t.status;if(was&&was.kind==='dominated'&&e.status!=='dominated')freed(b,t);
  t.status={kind:e.status,rounds:e.rounds||null,recover:e.recover||0,wakes:!!e.wakes_when_hurt};
  if(e.status==='dominated'){t.home=t.home||t.side;t.side=t.side==='party'?'monsters':'party';t.turned=true;if(e.attacks&&t.monster!=null)t.attacks=e.attacks;}}
function freed(b,t){if(t.home){t.side=t.home;t.home=null;t.turned=false;}t.status=null;}
// shaking a spell off, once a round, at the start of the target's turn
function recover(b,t){const st=t.status;if(!st)return true;const sr={...DEFAULT_SPELL_RULES,...(b.spellRules||{})};
  if(st.rounds!=null){if(st.rounds--<=0){t.status=null;return true;}return false;}
  const hero=t.monster==null,chance=hero?(st.kind==='asleep'?sr.hero_wakes:0):st.recover?Math.min(sr.recover_most,b.round+st.recover):0;
  if(one(b.rng,100)<=chance){if(st.kind==='dominated')freed(b,t);else t.status=null;b.log.push([b.round,t.name,'is free of the spell',null]);return true;}
  return st.kind==='dominated';}
const wake=t=>{if(t.status&&t.status.wakes)t.status=null;};
const under=t=>t.status&&UNDER[t.status.kind]||0;

function call(b,id,friend,near,by){const def=b.monsterDefs&&b.monsterDefs[id-1];if(!def||!b.newMonster)return null;return b.newMonster(b,def,friend,near,(by||near).side);}
// Cast one spell in a battle. Returns 'ok', 'failed' or null (not allowed). opts.power: what the caster chose to put in.
function cast(b,u,s,t,opts={}){
  const sr={...DEFAULT_SPELL_RULES,...(b.spellRules||{})},e=BATTLE_SPELLS[s.id],rng=b.rng;
  if(!e||!canTarget(b,u,s,t))return null;
  const say=(...x)=>b.log.push([b.round,...x]),monster=u.monster!=null,name=s.name;
  const P=power(u,e),put=P?Math.max(P[0],Math.min(P[1],opts.power||P[2])):0;
  let pay=s.cost>0?s.cost:0;
  const lose=n=>{u.astral=Math.max(0,u.astral-n);say(u.name,'fails to cast '+name+' at',t.name);return 'failed';};
  const half=n=>n>=2?Math.floor(n*sr.failed_cast_cost):n;
  const failCost=()=>s.cost>0?half(s.cost):P?half(e.square?put*put:(e.start||0)+put*(e.each||1)):range(sr.failed_variable_cost,rng);
  // things that stop a spell before anything is rolled for
  if(e.once&&t.under&&t.under[e.once]){say(u.name,'casts '+name+' for nothing on',t.name);return 'ok';}
  if(e.only_on==='animals'&&!t.animal||e.not_on==='animals'&&t.animal){say(u.name,'casts '+name+' for nothing at',t.name);return 'ok';}
  const difficulty=s.resisted&&t.side!==u.side?(t.magic_resistance||0):0,attrs=s.test.map(a=>attr(u,a)),value=valueOf(u,s)+(monster?0:sr.cast_bonus||0);
  const test=mod=>spellTest(attrs,value,difficulty+mod,rng).ok;
  if(e.does!=='demon'&&!test(0))return lose(failCost());
  if(e.bad_for&&(isUndead(t)||e.bad_for.includes('magical')&&t.magical))return lose(failCost());
  if(e.does==='cure'){pay=range(e.cost,rng);if(pay>u.astral)return lose(half(pay));if(e.cures==='dominated')freed(b,t);else t.status=null;say(u.name,'casts '+name+':',t.name+' is free of the spell');}
  else if(e.does==='damage'||e.does==='fire'){
    let sp=e.does==='fire'?rollText(put+'d6',rng):rollText(e.dice,rng)+(e.level?u.level||0:0);
    if(monster&&carries(t,FIRE_ITEMS))sp=Math.floor(sp/2);if(e.does==='damage'||!monster)sp=Math.min(sp,u.astral);
    let twice=false;if(e.does==='fire'){if(t.figure===ICE&&t.monster!=null&&!monster){sp*=2;twice=true;}if(t.fire_guard)sp=Math.floor(sp/2);if(monster)sp=Math.min(sp,u.astral);}
    sp=Math.min(sp,Math.max(0,t.life-b.rules.knocked_out_at));pay=twice?Math.floor(sp/2):sp;t.life-=sp;wake(t);hurt(b,u,t);
    if(e.does==='fire'){const w=Math.floor(put/2);change(b,t,{armour:-Math.min(t.armour,Math.floor(sp/10)),attack:-Math.min(Math.max(0,t.attack),w),parry:-Math.min(Math.max(0,t.parry),w)},0);}
    say(u.name,'casts '+name+' at',t.name,sp,t.life);if(!b.alive(b,t))say(t.name,t.life<=0?'dies':'falls',null);}
  else if(e.does==='crows'){const n=(u.level||0)+2;let sp=1;for(let i=0;i<n;i++)if(one(rng,20)<=8&&one(rng,20)>t.armour)sp++;
    sp=Math.min(sp,Math.max(0,t.life-b.rules.knocked_out_at));t.life-=sp;wake(t);hurt(b,u,t);say(u.name,'sends '+n+' crows at',t.name,sp,t.life);if(!b.alive(b,t))say(t.name,t.life<=0?'dies':'falls',null);}
  else if(e.does==='status'){
    if(e.cost==='experience'){pay=t.experience||0;if(pay>u.astral)return lose(u.astral);}
    if(e.cost==='resistance'){pay=Math.max(25,3*(t.magic_resistance||0));if(pay>u.astral){say(u.name,'has too few astral points for '+name,null);return 'ok';}}
    if(t.monster==null&&['dominated','fleeing','pacified'].includes(e.status)&&carries(t,[AMULET]))say(t.name,'is not touched by '+name,null);
    else{setStatus(b,t,e);say(u.name,'casts '+name+':',t.name+' '+IS[e.status]);}}
  else if(e.does==='change'){let c={...(monster&&e.monsters||e.change)},r=e.rounds;if(r==='asked')r=put;else if(typeof r==='string')r=range(r,rng);
    if(e.cost==='rounds')pay=Math.min(r,u.astral);if(P){pay=e.square?put*put:(e.start||0)+put*e.each;if(e.square)c={armour:put};}
    if(monster)r=0;change(b,t,c,r);if(e.once){(t.under||(t.under={}))[e.once]=true;if(r)b.timed[b.timed.length-1].once=e.once;}
    say(u.name,'casts '+name+' on',t.name+(r?' ('+r+' rounds)':''));}
  else if(e.does==='attribute'){const v=t.attributes[e.attribute];t.attributes={...t.attributes,[e.attribute]:v&&typeof v==='object'?{...v,now:v.now+e.add}:v+e.add};say(u.name,'casts '+name+' on',t.name+' ('+e.attribute+' +'+e.add+')');}
  else if(e.does==='double'){if((t.doubles||0)>=2){say(t.name,'has been doubled twice already',null);return 'ok';}t.doubles=(t.doubles||0)+1;say(u.name,'casts '+name+':','there are '+(t.doubles+1)+' of '+t.name);}
  else if(e.does==='look')say(t.name,'has attack '+t.attack+', parry '+t.parry+', armour '+t.armour+', magic resistance '+(t.magic_resistance||0)+', life '+t.life+' of '+t.lifeMax+', astral '+(t.astral||0),null);
  else if(e.does==='dispel'){pay=2;say(t.name,'is no illusion',null);}
  else if(e.does==='break'){if(!t.armed&&t.monster!=null)say(t.name,'has no weapon to break',null);else if(t.broken)say(t.name,'has a broken weapon already',null);
    else if(t.monster==null&&b.breakWeapon){if(!b.breakWeapon(t))say(t.name,'has a weapon that cannot break',null);}
    else{t.broken=true;t.damage={count:1,sides:6,code:1,plus:(t.mods||[]).reduce((n,c)=>n+(c.damage||0),0)};say(t.name,'has a broken weapon',null);}}      // (ours) what is left hits like a fist
  // what it soaks up is used by the Rabblings rules only (magic_shield)
  else if(e.does==='guardian'){pay=put;t.shield=(t.shield||0)+put+(u.level||0);say(u.name,'casts '+name+(b.rules.magic_shield?': the next '+t.shield+' points of damage are soaked up':''),null);}
  else if(e.does==='scout'){const n={};for(const w of b.waiting||[]){const k=w.name||(w.def&&w.def.name)||((b.monsterDefs||[])[w.monster-1]||{}).name||'?';n[k]=(n[k]||0)+1;}const L=Object.keys(n).map(k=>n[k]+' '+k);say(u.name,L.length?'sees more on the way: '+L.join(', '):'sees that nobody else is coming',null);}
  else if(e.does==='nothing')say(u.name,'casts '+name+', and nothing happens',null);
  else if(e.does==='dark'){b.dark=true;say('Darkness','covers all around',null);}
  else if(e.does==='heal'){let n=monster?7:Math.min(opts.power||1e9,t.lifeMax-t.life,Math.floor(u.astral/e.each));
    n=Math.min(n,t.lifeMax-t.life);pay=monster?s.cost>0?s.cost:7:Math.max(e.least,n*e.each);if(pay>u.astral)pay=u.astral;t.life+=n;
    say(u.name,'casts '+name+' on',t.name+' (+'+n+' life, now '+t.life+')');}
  else if(e.does==='raise'){const c=call(b,e.monster,true,t,u);if(!c)return lose(half(pay));b.units.splice(b.units.indexOf(t),1);say(c.name,'rises and fights for',u.name);}
  else if(e.does==='demon'){
    const D=e.demon,no=(what,n)=>{u.astral=Math.max(0,u.astral-n);say(u.name,what,null);return 'failed';};
    const come=(id,friend,n)=>{const c=call(b,id,friend,u);if(!c)return no('calls, and nothing comes',n);u.astral=Math.max(0,u.astral-n);say(c.name,friend?'comes and fights for':'comes, and attacks',u.name);return 'ok';};
    if(b.units.length>=26)return no('cannot call anything more',13);
    if(D==='elemental'){if(!test(2))return no('calls an elemental, and nothing comes',13);return u.astral<18?no('cannot hold the elemental',13):come(CALLED.elemental,true,18);}
    if(D==='heshthot'){const w=one(rng,2),id=CALLED.heshthot[w-1];if(!test(w+4))return one(rng,6)<5?no('calls a demon, and nothing comes',7):come(CALLED.zant,false,13);
      if(test(w-2))return u.astral<33?no('cannot hold the Heshthot',13):come(id,true,33);
      return one(rng,6)<4?no('cannot hold the Heshthot: it goes home',13):come(id,false,13);}
    if(!test(6)){const d=one(rng,6);if(d<4)return no('calls a demon, and nothing comes',13);if(d<6)return come(CALLED.zant,false,13);
      const lost=Math.min(between(rng,2,40),(u.astralMax||1)-1);u.astralMax-=lost;if(u.spells)u.spells[s.id-1]=Math.max(-18,u.spells[s.id-1]-5);
      return no('calls an arch demon, who takes '+lost+' astral points for ever',26);}
    if(test(0))return u.astral<37?no('cannot hold the Zant',13):come(CALLED.zant,true,37);
    return one(rng,6)<4?no('cannot hold the Zant: it goes home',13):come(CALLED.zant,false,13);}
  u.astral=Math.max(0,u.astral-pay);return 'ok';}
// a dominated creature hurt by the side it fights for comes to its senses
function hurt(b,by,t){if(t.home&&t.monster!=null&&by.side===t.side)freed(b,t);}

// How likely a cast is to work: every throw of the three dice counted.
const WAYS=(()=>{const n=new Array(61).fill(0);for(let a=1;a<21;a++)for(let c=1;c<21;c++)for(let d=1;d<21;d++)if((a===20)+(c===20)+(d===20)<2)n[a+c+d]++;return n;})();
function chance(u,s,difficulty,bonus){const e=BATTLE_SPELLS[s.id],most=s.test.reduce((n,a)=>n+attr(u,a),0)+valueOf(u,s)+(u.monster==null?bonus||0:0)-difficulty-(e&&e.does==='demon'?6:0);
  let n=0;for(let k=3;k<=60&&k<=most;k++)n+=WAYS[k];return n/8000;}
// The computer's choice for a caster. A monster picks one of its spells at random, up to five times, and takes the first
// with somebody to cast it at; a hero played by the computer (ours): heal, else what hurts or stops the nearest foe.
function wants(b,u,s,t){const e=BATTLE_SPELLS[s.id],k=t.status&&t.status.kind;
  if(e.does==='heal')return t.life<=t.lifeMax/2||t.life<10;
  if(e.does==='cure')return true;if(e.does==='status')return !k&&!(e.bad_for&&isUndead(t))&&!(e.only_on==='animals'&&!t.animal)&&!(e.not_on==='animals'&&t.animal)&&!(t.monster==null&&e.status!=='asleep'&&['dominated','fleeing','pacified'].includes(e.status)&&t.life<t.lifeMax/4);
  if(e.does==='break')return !t.broken&&(t.armed||t.monster==null);
  if(e.does==='change')return !(e.once&&t.under&&t.under[e.once])&&!(e.change.attack<0&&t.attack<=6)&&!(e.change.armour&&t.armour>=8);
  return k!=='petrified'&&k!=='toadstool';}
function autoCast(b,u,spells){
  const sr={...DEFAULT_SPELL_RULES,...(b.spellRules||{})};
  if(u.monster!=null&&!u.turned){const can=castable(b,u,spells);if(!can.length||u.astral<sr.monster_astral)return null;
    for(let i=0;i<5;i++){const s=can[Math.floor(b.rng()*can.length)],to=b.units.filter(t=>canTarget(b,u,s,t)&&wants(b,u,s,t)).sort((x,y)=>dist(u,x)-dist(u,y));
      if(to.length)return [s,to[0]];}
    return null;}
  const min=sr.auto_min_chance,can=castable(b,u,spells).filter(s=>chance(u,s,0,sr.cast_bonus)>=min);if(!can.length)return null;
  const heal=can.find(s=>BATTLE_SPELLS[s.id].does==='heal');
  if(heal){const hurtOnes=b.units.filter(t=>t.side===u.side&&b.alive(b,t)&&t.life<t.lifeMax/3&&canTarget(b,u,heal,t));if(hurtOnes.length)return [heal,hurtOnes[0]];}
  const pref=[52,53,72,16,49,12,7,54],foes=b.units.filter(t=>t.side!==u.side&&b.alive(b,t)&&!t.status).sort((x,y)=>dist(u,x)-dist(u,y));
  for(const id of pref){const s=can.find(x=>x.id===id);if(!s)continue;
    const t=foes.find(f=>canTarget(b,u,s,f)&&wants(b,u,s,f)&&(!s.resisted||chance(u,s,Math.max(0,f.magic_resistance||0),sr.cast_bonus)>=min));if(t)return [s,t];}
  return null;}
// what a spell does, in a few words, for the spell list
function describe(s,u){const e=BATTLE_SPELLS[s.id];if(!e)return null;
  const who={foe:'One foe',near:'A foe next to you',friend:'You or a friend next to you',other:'A friend next to you',self:'You (choose yourself)',corpse:'A dead foe'}[e.target];
  const c=e.change||{},P=u&&power(u,e),N={attack:'attack',parry:'parry',armour:'armour',attacks:'attacks a round',damage:'damage',missile:'aim',magic_resistance:'magic resistance'};
  const what=e.does==='damage'?e.dice.toUpperCase()+' + level damage, no armour; you pay what it does':e.does==='fire'?(P?P[2]:1)+'D6 damage, no armour; you pay what it does':
    e.does==='crows'?'crows, about '+Math.round(1+((u&&u.level||1)+2)*.3)+' damage':e.does==='status'?IS[e.status]:e.does==='heal'?'life back, '+e.each+' astral for each'+(e.least?', at least '+e.least:''):
    e.does==='change'?(Object.keys(c).filter(k=>N[k]).map(k=>N[k]+' '+(c[k]>0?'+':'')+(k==='armour'&&P?P[2]:c[k])).join(', ')||(c.unseen?'hard to see: foes hit less often':'half damage from fire')):
    e.does==='attribute'?e.attribute+' +'+e.add:e.does==='double'?'a double beside them: foes hit half as often':e.does==='demon'?'calls '+(e.demon==='elemental'?'a fire elemental':'a demon')+'; it may turn on you':
    e.does==='raise'?'rises as an undead and fights for you':e.does==='cure'?'ends '+(e.cures==='petrified'?'petrification':'domination'):e.does==='look'?'shows its numbers':e.does==='dark'?'darkness: everybody fights worse':e.does==='guardian'?'soaks up damage: '+(P?P[2]:5)+' points and your level (Rabblings rules; the original never uses it)':e.does==='scout'?'names the foes still on their way':e.does==='nothing'?'no effect, as in the original':e.does==='break'?'weapon breaks':'shows whether it is real';
  return who+': '+what;}
const kindOf=s=>{const d=(BATTLE_SPELLS[s.id]||{}).does;return ['damage','fire','crows'].includes(d)?'harm':['heal','cure'].includes(d)?'heal':'control';};

function spellsYAML(spells){
  return spells.map(s=>{const d={id:s.id,name:s.name,test:testText(s),cost:s.cost>0?s.cost:'varies',when:WHEN[s.when]};
    if(s.resisted)d.magic_resistance=true;if(BATTLE_SPELLS[s.id])d.in_battle=BATTLE_SPELLS[s.id];return d;});}

// The faster option for spells: +2 to every cast (failure costs and magic resistance unchanged, so mages are not overpowered).
const SPELL_PRESETS={original:DEFAULT_SPELL_RULES,get faster(){return {...DEFAULT_SPELL_RULES,cast_bonus:2};}};
const api={reapply,SPELL_PRESETS,power,recover,wearOff,under,freed,hurt,describe,kindOf,UNDER,CALLED,MONSTER_AS,chance,ATTR,findSpellTable,readSpells,testText,DEFAULT_SPELL_RULES,spellTest,BATTLE_SPELLS,castable,canTarget,cast,autoCast,spellsYAML};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ROA2SPELLS=api;
})(typeof window!=='undefined'?window:globalThis);
