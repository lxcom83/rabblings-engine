// ---------- Blade of Destiny: spells of heroes and monsters ----------
// Our own code from our own notes (FORMATS.md, "Spells"). What a spell costs, tests and reaches comes from tables in the
// player's own program; what it does is written here. No DOM. Spells are numbered 1 to 85 as in TEXT.LTX (106 + number).
(function(root){
'use strict';
const node=typeof module!=='undefined'&&module.exports,P=node?require('./roa1places.js'):root.ROA1PLACES;
const s8=v=>v>127?v-256:v,s16=(b,o)=>(b[o]|b[o+1]<<8)<<16>>16,trunc=Math.trunc,seq=n=>Array.from({length:n},(_,i)=>i);
const ROUND=9,MINUTE=90,HOUR=5400;                     // the program's clock: ticks in a battle round, a minute, an hour

// ---------- the program's tables ----------
function findMagic(exe){
  const b=exe instanceof Uint8Array?exe:new Uint8Array(exe),out={},row=(o,n)=>seq(n).map(k=>s8(b[o+k])),within=(v,a,z)=>v>=a&&v<=z;
  // 87 rows of 10: school, three attributes, cost, where, picture, target, far, resisted. Row 0 is empty, row 86 starts FF.
  const spell=o=>{const r=row(o,10);return within(r[0],0,5)&&within(r[1],0,6)&&within(r[2],0,6)&&within(r[3],0,6)&&(r[4]===-1||within(r[4],1,60))&&within(r[5],-1,1)&&within(r[6],0,4)&&within(r[7],0,4)&&within(r[8],0,1)&&within(r[9],0,1);};
  let p=-1;for(let o=42;o+1300<b.length;o++)if(b[o]===0&&b[o+860]===255&&b[o+4]===0&&seq(10).every(k=>b[o+k]===0)&&seq(85).every(i=>spell(o+10+10*i))){p=o;break;}
  if(p<0)return out;
  out.spells=seq(86).map(i=>{const r=row(p+10*i,10);return {id:i,school:r[0],tests:r.slice(1,4),cost:r[4],where:r[5],film:r[6],target:r[7],far:r[8]>0,resisted:!!r[9]};});
  // before it 7 wand spells of 6; after it the 12 groups (first spell, how many)
  out.wand=seq(7).map(i=>{const r=row(p-42+6*i,6);return {tests:r.slice(0,3),harder:r[3],cost:r[4],lasting:r[5]};});
  out.groups=seq(12).map(i=>({first:b[p+870+2*i],count:b[p+871+2*i]}));
  // monsters: 15 spells of 8 (cost, whom, far, three attributes, resisted, picture), then 11 lists of 5; row 1 costs 20 and helps a friend
  for(let o=p+900;o<p+2200;o++){const L=seq(15).map(i=>row(o+8*i,8));if(!L[0].every(v=>v===0)||!L.slice(1).every(r=>(r[0]===-1||within(r[0],1,40))&&within(r[1],0,3)&&within(r[2],0,5)&&within(r[3],0,6)&&within(r[4],0,6)&&within(r[5],0,6)&&within(r[6],0,1)&&within(r[7],0,2)))continue;
    const lists=seq(11).map(i=>row(o+120+5*i,5));if(!lists.every(r=>within(r[0],1,14)&&r.every(v=>within(v,-1,14))))continue;
    out.foes=L.map((r,i)=>({id:i,cost:r[0],whom:r[1],far:r[2]>0,tests:r.slice(3,6),resisted:!!r[6],film:r[7]}));out.lists=lists.map(r=>r.filter(v=>v>0));break;}
  // the 11 spells the computer picks from for a hero, a little after the things one can shoot across
  const low=[23,0,24,0,25,0,26,0];let n=-1;for(let o=p;o<b.length-300&&n<0;o++)if(b[o]===23&&low.every((v,i)=>b[o+i]===v))n=o;
  if(n>0)for(let o=n+56;o<n+140;o++)if(seq(11).every(i=>{const v=b[o+i];return v>0&&v<86&&out.spells[v].where>=0;})){out.auto=row(o,11);break;}
  // what ANALYZE can tell: item, how hard, line of SPELLTXT.LTX
  for(let o=n;o>0&&o+145<b.length;o++)if(seq(20).every(i=>within(s16(b,o+5*i),1,254)&&within(b[o+5*i+4],54,80)&&Math.abs(s16(b,o+5*i+2))<40)){out.known=[];for(let q=o;s16(b,q)>0&&out.known.length<40;q+=5)out.known.push({item:s16(b,q),harder:s16(b,q+2),line:b[q+4]});break;}
  return out;}

// ---------- changes that wear off ----------
const slotOf=(h,path)=>{let o=h;for(const k of path.slice(0,-1))o=o[k]=o[k]||{};return [o,path[path.length-1]];};
function change(h,path,amount,ticks){const [o,k]=slotOf(h,path);o[k]=(o[k]||0)+amount;(h.changes=h.changes||[]).push({path,amount,left:ticks});}
function tick(heroes,ticks){for(const h of heroes){if(!h.changes)continue;for(const c of h.changes)c.left-=ticks;for(const c of h.changes)if(c.left<=0){const [o,k]=slotOf(h,c.path);o[k]-=c.amount;}h.changes=h.changes.filter(c=>c.left>0);}}
function tickState(state,ticks){tick(state.heroes,ticks);for(const k of ['light','dark','noSpells'])if(state[k]>0)state[k]=Math.max(0,state[k]-ticks);}

// ---------- casting ----------
const d=(c,n)=>1+Math.floor(c.rnd()*n),between=(c,a,z)=>a+Math.floor(c.rnd()*(z-a+1)),roll=(c,n)=>{let t=0;for(let i=0;i<n;i++)t+=d(c,6);return t;};
const MAGE=9,caster=h=>h.class>=7;                     // witch, druid, mage and the elves
const pay=(c,cost)=>{const h=c.hero;if(h){if(h.class===MAGE&&(h.wand||0)>=4)cost=Math.max(0,cost-2);h.astral=Math.max(0,h.astral-Math.max(0,cost));}else c.unit.astral=Math.max(0,c.unit.astral-Math.max(0,cost));};
const half=(c,cost)=>cost===-1?between(c,5,10):Math.max(1,trunc(cost/2));
const resistanceOf=t=>t.hero?t.hero.magic_resistance||0:t.resistance;
const nameOf=t=>t.hero?t.hero.alias||t.hero.name:t.name,levelOf=c=>c.hero?c.hero.level:c.unit.level||1,astralOf=c=>c.hero?c.hero.astral:c.unit.astral;
const flag=(t,k,v)=>{if(t.hero&&(k==='stone'||k==='renegade'||k==='tame'))t.hero[k]=v;if('x' in t)t[k]=v;};
const has=(t,k)=>!!(t[k]||t.hero&&t.hero[k]);
const swingOf=(c,t)=>{const e=t.hero.items.find(i=>i.slot===P.SLOT.RIGHT),g=e&&c.items[e.item].weapon?c.items[e.item].group:0;return g<7?g:0;};
const both=(c,t,at,pa,ticks)=>{if(t.hero){const k=swingOf(c,t);if(at)change(t.hero,['attack',k],at,ticks);if(pa)change(t.hero,['parry',k],pa,ticks);}else{t.attack+=at;t.parry+=pa;}};

// What a spell does. Each returns nothing for the listed cost, a number for a cost of its own, FAIL if it goes wrong
// after all, or FREE if nothing happens. c.line and c.fill are the text to show from SPELLTXT.LTX.
const FAIL='fail',FREE='free',SELF=112,BONES=28,MUMMY=30;
const tell=(c,line,...fill)=>{c.line=line;c.fill=fill;};
const self=c=>c.target.hero&&c.target.hero===c.hero;
const enough=(c,cost)=>{if(astralOf(c)>=cost)return true;c.why='short';return false;};
const onFoe=(k,line)=>c=>{if(c.target.figure===BONES&&!c.target.hero)return FAIL;flag(c.target,k,true);tell(c,line,nameOf(c.target));};
const raise=(k,n)=>c=>{if(self(c)){tell(c,SELF);return FREE;}const a=c.target.hero.attributes[k];if(a.now>a.normal){tell(c,113,nameOf(c.target),'@'+n);return FREE;}change(c.target.hero,['attributes',k,'now'],2,2*HOUR);tell(c,101,nameOf(c.target),'@'+n);};
const nothing=c=>{c.dead=true;};
function harm(c,n,fire){const t=c.target;if(n<=0)return;if(t.hero&&fire&&t.hero.fireban>0)n=0;if(t.shield>0){const k=Math.min(n,t.shield);t.shield-=k;n-=k;}if(n>0)c.hurt(t,n);}
function crows(c){let n=0;const pa=Math.max(0,c.parry(c.target));for(let i=0;i<levelOf(c)+2;i++)if(d(c,20)<=8&&d(c,20)>pa)n++;c.points=n;harm(c,n);}
function calm(c){const t=c.target;if(!t.animal){tell(c,11,nameOf(t));return FREE;}const cost=t.experience;if(astralOf(c)<cost)return FAIL;flag(t,'tame',true);tell(c,9,nameOf(t));return cost;}
function lightning(c){const t=c.target;if(c.hero&&self(c)){tell(c,SELF);return FREE;}t.blind=3;tell(c,t.hero?86:85,nameOf(t));}
function rust(c){const t=c.target;if(c.hero&&self(c)){tell(c,SELF);return FREE;}
  if(!t.hero){if(t.animal){tell(c,89);return;}if(t.broken){tell(c,90);return;}t.broken=true;tell(c,91,nameOf(t));return;}
  const e=t.hero.items.find(i=>i.slot===P.SLOT.RIGHT);if(!e)return FAIL;if(e.flags&P.FLAG.BROKEN){tell(c,90);return;}if(!(e.wear>0))return FAIL;e.flags|=P.FLAG.BROKEN;tell(c,92,c.items[e.item].name,nameOf(t));}
function blast(c){if(c.hero&&self(c)){tell(c,SELF);return FREE;}const n=Math.min(astralOf(c),roll(c,3)+levelOf(c));harm(c,n);return n;}
function fire(c){const t=c.target;if(c.hero&&self(c)){tell(c,SELF);return FREE;}const top=c.hero?levelOf(c)+1:levelOf(c);let level=c.ask===undefined?top:Math.min(top,trunc(c.ask));if(!(level>0))return FREE;
  const n=Math.min(astralOf(c),roll(c,level)),hot=t.hero&&t.hero.fireban>0;harm(c,!t.hero&&t.figure===MUMMY?2*n:n,true);const melts=trunc(n/10);
  if(!hot){if(t.hero){const e=t.hero.items.find(i=>i.slot===P.SLOT.BODY);if(e&&c.armours&&c.items[e.item].armour)e.lost=Math.min(c.armours[c.items[e.item].row].armour,(e.lost||0)+melts);}else t.armour=Math.max(0,t.armour-melts);both(c,t,-trunc(level/2),-trunc(level/2),HOUR);}
  return n;}
function heavy(c){if(c.hero&&self(c)){tell(c,SELF);return FREE;}both(c,c.target,-3,0,c.hero?5*ROUND:HOUR);tell(c,c.target.hero?94:95,nameOf(c.target));}
function stone(c){if(c.hero&&self(c)){tell(c,SELF);return FREE;}flag(c.target,'stone',true);tell(c,103,nameOf(c.target));}
const SPELLS={
  1(c){const t=c.target;if(!has(t,'renegade'))return FAIL;if(self(c)){tell(c,0);return FREE;}const n=4*between(c,2,5);if(astralOf(c)<n)return FAIL;flag(t,'renegade',false);tell(c,1,nameOf(t));return n;},
  2:()=>FAIL,
  // the original takes the points for this shield and then forgets it; ours does what the spell promises
  3(c){const n=trunc(c.ask===undefined?10:c.ask);if(!(n>0))return FREE;if(!enough(c,n))return FREE;if(c.unit)c.unit.shield=(c.unit.shield||0)+n;tell(c,7);return n;},
  4(c){tell(c,3,nameOf(c.target));return 2;},           // no fight of the game has an illusion in it
  5(c){const t=c.target;if(has(t,'stone')){const n=5*d(c,10);if(astralOf(c)<n)return FAIL;flag(t,'stone',false);tell(c,4,nameOf(t));return n;}
    if(t.hero.changed){t.hero.changed=false;for(const k of Object.keys(t.hero.attributes).slice(0,7))t.hero.attributes[k].now++;tell(c,4,nameOf(t));return;}tell(c,5,nameOf(t));return FREE;},
  6(c){if(self(c)){tell(c,SELF);return FREE;}return onFoe('tied',6)(c);},
  7(c){if(c.target.animal){tell(c,8,nameOf(c.target));return FREE;}return onFoe('tame',9)(c);},
  8(c){const r=onFoe('renegade',10)(c);if(!r)c.target.turns=2;return r;},
  9:()=>FAIL,10(c){if(c.target.figure===BONES)return FAIL;c.target.attack-=2;c.target.parry-=2;return 8;},11:calm,
  12(c){const r=onFoe('scared',12)(c);if(!r)c.target.renegade=false;return r;},
  13:nothing,14:nothing,15:calm,16(c){if(self(c)){tell(c,SELF);return FREE;}return onFoe('asleep',13)(c);},17:onFoe('dancing',14),
  18:()=>FAIL,19:nothing,20:()=>FAIL,21:()=>FAIL,22:crows,
  23(c){const t=c.target;if(!t.dead){tell(c,15,nameOf(t));return FREE;}tell(c,16,nameOf(t));c.zombie(t);},
  24:()=>FAIL,25:nothing,26:nothing,
  27(c){const h=c.target.hero;if(h.quick>0)return FAIL;both(c,c.target,2,2,MINUTE);change(h,['quick'],1,MINUTE);tell(c,17,nameOf(c.target));},
  28(c){if(!c.openDoor||!c.openDoor()){c.dead=true;return;}c.hero.experience++;},
  29:nothing,30:nothing,31(c){if(!c.jump){tell(c,18);return;}return c.jump()?15:FREE;},32:()=>FAIL,
  33(c){const h=c.target.hero,open=h.lifeMax-c.lifeOf(c.target);let n=c.ask===undefined?trunc(open/2):trunc(c.ask);if(!(n>=0))return FREE;let cost=n<7?7:Math.min(open,n);n=Math.min(n,open);if(astralOf(c)<cost){cost=astralOf(c);n=Math.min(n,cost);}c.mend(c.target,n);c.points=n;return Math.max(1,cost);},
  34(c){if(self(c)){tell(c,20,nameOf(c.target));return FREE;}const open=c.target.hero.lifeMax-c.lifeOf(c.target),n=Math.max(0,Math.min(open,trunc(c.ask||0),trunc(astralOf(c)/2)));if(!n)return FREE;c.mend(c.target,n);c.points=n;return 2*n;},
  35(c){const h=c.target.hero,k=h.poisoned[0];if(!h.poisoned.length){tell(c,21,nameOf(c.target));return FREE;}const n=c.poison?c.poison.price[k]:10;if(astralOf(c)<n)return FAIL;h.poisoned=h.poisoned.slice(1);tell(c,22,nameOf(c.target));return n;},
  36(c){c.target.hero.deepSleep=1;tell(c,51,nameOf(c.target));},37(c){c.dead=true;return Math.max(0,trunc(c.ask||0))||FREE;},
  38(c){change(c.hero,['skills',P.SKILL.PERCEPTION],7,6*MINUTE);tell(c,24,nameOf(c));},
  39(c){const e=c.entry,k=e&&(c.T.known||[]).find(k=>k.item===e.item);let line=52;if(k){line=k.harder<=c.result?k.line:55;if(line!==55)e.flags|=128;}tell(c,53,nameOf(c),'#'+line);},
  40(c){c.reveal=c.target;},41(c){c.upcoming=true;},
  42(c){const e=c.entry;if(!e)return FREE;const magic=!!(e.flags&P.FLAG.MAGIC);if(magic)e.flags|=128;tell(c,magic?81:82,c.items[e.item].name);},
  43(c){c.dead=!c.lookAround;if(c.lookAround)c.lookAround(2);},44:nothing,
  45(c){c.unit.hidden=true;tell(c,83,nameOf(c),'%he');},46(c){c.unit.mirrored=true;tell(c,84,nameOf(c));},47:nothing,48:c=>c.knot()?undefined:FAIL,49:lightning,
  50(c){const n=c.ask===undefined?3:trunc(c.ask);if(!(n>=0&&n<=9))return FAIL;const cost=2*n+5;if(!enough(c,cost))return FREE;c.unit.doubled=n+1;tell(c,88,nameOf(c),'%him',n);return cost;},
  51:rust,52:blast,53:fire,54:heavy,55:crows,
  56(c){const n=d(c,20),t=c.target;both(c,t,5,-5,n*ROUND);change(t.hero,['power'],5,n*ROUND);tell(c,96,nameOf(t));return n;},
  57(c){change(c.target.hero,['skills',P.SKILL.THROWS],3,3*ROUND);change(c.target.hero,['skills',P.SKILL.SHOTS],3,3*ROUND);tell(c,97,nameOf(c.target));},
  58:nothing,59:nothing,60:()=>FAIL,61(c){change(c.target.hero,['magic_resistance'],2,HOUR);tell(c,98,nameOf(c.target));},
  62(c){const top=Math.min(9,trunc(Math.sqrt(astralOf(c)))),n=Math.min(top,c.ask===undefined?3:trunc(c.ask));if(!(n>0))return FREE;change(c.hero,['armourBonus'],n,5*MINUTE);tell(c,100,nameOf(c),n);return n*n;},
  63:raise('charisma',414),64(c){if(c.hero.fireban>0)return FREE;change(c.hero,['fireban'],1,c.hero.level*5*MINUTE);tell(c,102,nameOf(c));},
  65:raise('dexterity',415),66:raise('agility',416),67:raise('intuition',417),68:raise('strength',418),69:raise('wisdom',413),70:raise('courage',412),
  71:()=>FAIL,72:stone,73(c){const cost=Math.max(25,3*c.target.resistance);if(!enough(c,cost))return FREE;c.target.mushroom=true;tell(c,104,nameOf(c.target));return cost;},74:nothing,
  75(c){const n=trunc(c.ask===undefined?1:c.ask);if(!(n>0)||c.hero.unseen>0)return FREE;if(!enough(c,5*n))return FREE;change(c.hero,['unseen'],1,5*MINUTE*n);tell(c,106,nameOf(c),'%he');return 5*n;},
  76:nothing,77:nothing,
  78(c){const h=c.hero,find=id=>h.items.find(e=>e.item===id),lamp=find(P.THING.LAMP),oil=find(P.THING.OIL),torch=find(P.THING.TORCH);
    if(torch&&!(lamp&&c.entry===lamp)){P.lightTorch(h,torch);tell(c,108,nameOf(c));return d(c,20);}
    if(lamp){if(!oil){tell(c,120,nameOf(c));return FREE;}P.lightLamp(h,lamp,c.items);tell(c,119,nameOf(c));return d(c,20);}tell(c,121,nameOf(c));return FREE;},
  79:nothing,80(c){c.state.dark=(c.hero.level+3)*HOUR;tell(c,109);},81:nothing,82(c){c.state.light=(c.hero.level+3)*HOUR;tell(c,110);},83:nothing,
  84(c){for(const h of P.fit(c.state))change(h,['skills',P.SKILL.STEALTH],10,5*MINUTE);tell(c,111);return 5;},85:nothing};
// Spells that ask for a number first: the line of SPELLTXT.LTX with the question.
const ASKS={3:2,33:19,34:19,37:23,50:87,53:93,62:99,75:105},WITH_ITEM=[39,42];
// What the 14 spells of monsters do.
const FOES={
  1(c){const t=c.target,k=t.stone?'stone':t.mushroom?'mushroom':null;if(!k)return 2;const n=5*d(c,10);if(astralOf(c)<n)return astralOf(c);t[k]=false;tell(c,114,nameOf(t));return n;},
  2:c=>{flag(c.target,'tame',true);tell(c,115,nameOf(c.target));},3:c=>{flag(c.target,'renegade',true);tell(c,116,nameOf(c.target));},
  4:c=>{c.target.scared=true;flag(c.target,'renegade',false);tell(c,117,nameOf(c.target));},5:c=>{const t=c.target;t.turns++;t.attack++;t.parry++;t.moves*=2;},
  6(c){const t=c.target,open=t.lifeMax-t.life,n=Math.min(astralOf(c),open>=16?trunc(open/2):Math.min(open,7));t.life+=n;c.points=n;return n||FREE;},   // the original often heals nothing here by mistake
  7:lightning,8:rust,9:blast,10:fire,11:heavy,12(c){const t=c.target;t.attack+=5;t.parry-=5;t.power=(t.power||0)+5;return d(c,20);},
  13(c){const n=between(c,1,Math.max(1,Math.ceil(Math.sqrt(astralOf(c)))));c.unit.armour+=n;return n*n;},14:stone};

// The test: three attributes (and the skill) against three dice; the target's resistance makes it harder. Two 20s fail.
function test(c,spell,harder){const r=[d(c,20),d(c,20),d(c,20)];if(r.filter(v=>v===20).length>1&&c.hero)return -1;
  const have=spell.tests.reduce((n,k)=>n+(c.hero?P.value(c.hero,k):c.unit.attributes[k]),0);return have+(c.hero?c.hero.spells[spell.id-1]+(c.bonus||0):0)-harder-r[0]-r[1]-r[2]+1;}
const knows=(h,id)=>h.spells[id-1]>=-5;
// c: {T, state, items, rnd, hero or unit, target, ask, entry, bonus, hurt, mend, ...}. Returns {ok, why, cost, line, fill}.
function cast(c,id,harder=0){
  c.rnd=c.rnd||Math.random;c.state=c.state||{};const foe=!c.hero,s=foe?c.T.foes[id]:c.T.spells[id],act=(foe?FOES:SPELLS)[id];c.line=null;c.fill=[];c.why=null;c.dead=false;c.points=0;
  c.hurt=c.hurt||((t,n)=>{t.hero.life=Math.max(0,t.hero.life-n);if(!t.hero.life)t.hero.dead=true;});c.mend=c.mend||((t,n)=>{t.hero.life+=n;});c.lifeOf=c.lifeOf||(t=>t.hero?t.hero.life:t.life);c.parry=c.parry||(()=>0);
  const out=(ok,why,cost)=>{if(cost)pay(c,cost);return {ok,why,cost,line:c.line,fill:c.fill,points:c.points,dead:c.dead,reveal:c.reveal,upcoming:c.upcoming};};
  if(!s||!act)return out(false,'unknown',0);if(c.hero&&(!caster(c.hero)||!knows(c.hero,id)))return out(false,'unknown',0);
  if(s.cost>astralOf(c))return out(false,'short',0);
  if(c.target&&s.resisted){if(!foe&&c.target.mushroom)return out(false,'failed',half(c,s.cost));harder+=resistanceOf(c.target);}
  c.result=test(c,s,harder);if(c.result<=0||c.state.noSpells>0)return out(false,'failed',half(c,s.cost));
  const r=act(c);if(r===FAIL)return out(false,'failed',half(c,s.cost));if(r===FREE)return out(false,c.why||'nothing',0);return out(true,null,r===undefined?Math.max(1,s.cost):r);}
// The chance in percent that the test works, before the target's resistance.
function chance(h,s,harder=0,bonus=0){const have=s.tests.reduce((n,k)=>n+P.value(h,k),0)+h.spells[s.id-1]+bonus-harder;let n=0;for(let a=1;a<=20;a++)for(let b=1;b<=20;b++)for(let e=1;e<=20;e++)if((a===20)+(b===20)+(e===20)<2&&a+b+e<=have)n++;return Math.round(n/80);}
const usable=(h,T,fight)=>caster(h)?T.spells.filter(s=>s.id&&knows(h,s.id)&&(fight?s.where!==-1:s.where!==1)):[];

// Meditation turns life into astral points; mages need nothing for it, others a thonnys blossom.
function meditate(h,points,rnd=Math.random){const c={hero:h,rnd};let n=Math.max(0,Math.min(trunc(points),h.astralMax-h.astral));pay(c,1);const r=[d(c,20),d(c,20),d(c,20)];
  if(r.filter(v=>v===20).length>1||P.value(h,0)+P.value(h,2)+P.value(h,6)-r[0]-r[1]-r[2]+1<=0)return {ok:false,points:0};if(h.life<=n+8)n=Math.max(0,h.life-8);h.life-=n+3;h.astral=Math.min(h.astralMax,h.astral+n);return {ok:true,points:n};}
// The wand of a mage takes up to four spells in turn, each harder and for good a few astral points.
function chargeWand(h,T,state,rnd=Math.random){const k=h.wand||0,s=T.wand&&T.wand[k];if(h.class!==MAGE)return {ok:false,why:'mage'};if(!s||s.harder>=99)return {ok:false,why:'done'};if(h.astral<s.cost)return {ok:false,why:'short'};
  const c={hero:h,rnd},r=[d(c,20),d(c,20),d(c,20)],ok=r.filter(v=>v===20).length<2&&s.tests.reduce((n,a)=>n+P.value(h,a),0)-s.harder-r[0]-r[1]-r[2]+1>0;
  if(!ok){pay(c,trunc(s.cost/2));P.pass(state,120);return {ok:false,why:'failed'};}pay(c,s.cost);h.astralMax-=s.lasting;h.astral=Math.min(h.astral,h.astralMax);h.wand=k+1;P.pass(state,300);return {ok:true,number:k+1};}

// A line of SPELLTXT.LTX with its gaps filled. A gap may hold a word of TEXT.LTX ('@412'), another line of the same file
// ('#52') or a pronoun ('%he'); the game leaves out who is meant, so we write "they" and "them".
function phrase(lines,words,line,fill){const F=(fill||[]).map(v=>typeof v!=='string'?v:v[0]==='@'?words[+v.slice(1)]||'':v[0]==='#'?lines[+v.slice(1)]||'':v==='%he'?'THEY':v==='%him'?'THEM':v);
  const t=(lines[line]||'').replace(/%[sd]/g,()=>F.length?String(F.shift()):'');return t.replace(/THEY DOESN'T/g,"THEY DON'T").replace(/THEY BECOMES/g,'THEY BECOME').replace(/THEY AVOIDS/g,'THEY AVOID');}
// names, 1 to 85, start at line 107 of TEXT.LTX
const readNames=words=>words.slice(106,192);

const api={phrase,readNames,findMagic,cast,test,chance,usable,knows,caster,change,tick,tickState,meditate,chargeWand,SPELLS,FOES,ASKS,WITH_ITEM,ROUND,MINUTE,HOUR};
if(node)module.exports=api;else root.ROA1MAGIC=api;
})(typeof self!=='undefined'?self:this);
