// Realms of Arkania 1 (Blade of Destiny): making heroes, by the rules of the game's own generator.
// The numbers (what an archetype needs, where its skills start, life, height, purse ...) are read from the player's GEN.EXE,
// its texts and pictures from DSAGEN.DAT. FORMATS.md, "The character generator", says how.
(function(root){'use strict';
const node=typeof module!=='undefined'&&module.exports,R=node?require('./roa1.js'):root.ROA1;
const seq=n=>Array.from({length:n},(_,i)=>i),trunc=Math.trunc,s8=v=>v<<24>>24,GOOD=7,SKILLS=52,SPELLS=86;
// classes 1 to 12 in the program's order; 7 to 12 know magic
const JESTER=1,WITCH=7,DRUID=8,MAGE=9,ELVES=10,TEXT={classes:17,women:271,attributes:32,schools:48,gods:56,skillGroups:86,skills:95,illusion:164,communication:166,spells:168};
const SKILL_GROUPS=[[0,9,1],[9,10,2],[19,7,2],[32,9,3],[41,9,2],[26,6,2],[50,2,1]];   // first, how many, by how much a new hero may raise one

// ---------- the generator's files ----------
// DSAGEN.DAT: rows of 12 letters and where the file begins, an empty row at the end
function openFiles(b){const u32=o=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0,list=[];for(let o=0;b[o]&&o+16<=b.length;o+=16){let n='';for(let i=0;i<12&&b[o+i];i++)n+=String.fromCharCode(b[o+i]);list.push({name:n,at:u32(o+12)});}
  if(!list.length||list.some((f,i)=>f.at>b.length||i&&f.at<list[i-1].at))throw new Error('This is not DSAGEN.DAT.');
  return {list,get(n){const i=list.findIndex(f=>f.name===n);return i<0?null:b.slice(list[i].at,i+1<list.length?list[i+1].at:b.length);}};}
// GEN.EXE: all tables lie one after the other; the list of the first spell group is what we look for
function findGen(b){const mark=[1,0,2,0,3,0,4,0,5,0,42,0,255,255,7,0,12,0];let at=-1;for(let o=0;o+3500<b.length&&at<0;o++)if(mark.every((v,i)=>b[o+i]===v))at=o-0x247;
  if(at<0)return null;const u8=o=>b[at+o],i8=o=>s8(b[at+o]),u16=o=>b[at+o]|b[at+o+1]<<8,words=(o,n)=>seq(n).map(i=>u16(o+2*i)),out={classes:[null]};
  for(let c=1;c<=12;c++){const magic=c>=WITCH;out.classes[c]={id:c,magic,needs:seq(4).map(k=>({attribute:u8(0x30b+8*c+2*k),value:u8(0x30c+8*c+2*k)&127,most:u8(0x30c+8*c+2*k)>127})).filter(n=>n.most||n.value>1),
    skills:seq(SKILLS).map(k=>i8(0x373+SKILLS*c+k)),spells:magic?seq(SPELLS).map(k=>i8(0x3bd+SPELLS*c+k)):null,life:u16(0x81b+2*c),astral:u16(0x835+2*c),height:[u8(0x84f+2*c),u8(0x850+2*c)],light:u8(0x869+c),resistance:i8(0x876+c),
    skillTries:u8(0x9c0+c),spellTries:magic?u8(0x9c6+c):0,swap:magic?u8(0x9cc+c):0,purse:[],skillPlan:words(0xade+50*c,25),spellPlan:magic?words(0xaf2+90*c,45):[]};
    for(let o=u16(0x98d+4*c),k=0;k<20;k++,o+=6){out.classes[c].purse.push({roll:u16(o),low:u16(o+2),high:u16(o+4)});if(u16(o)>=20)break;}}
  out.origin=seq(SPELLS).map(k=>u8(0x94+5*k));out.groups=seq(12).map(k=>({first:u16(0x2e7+4*k),count:u16(0x2e9+4*k)})).slice(0,9);
  // two groups no magician can choose as his lore: illusions and talking to spirits
  out.groups.push({first:45,count:4},{first:58,count:2});
  out.schools=seq(9).map(k=>({spells:words(0x9da+29*k,u8(0x9d9+29*k)),plus:words(0x9e8+29*k,u8(0x9d9+29*k))}));
  const heads=seq(11).map(k=>({man:u8(0xf85+k),woman:u8(0xf91+k)}));out.heads=c=>{const k=Math.min(c,10)-1;return {man:[heads[k].man,heads[k].woman-1],woman:[heads[k].woman,heads[k+1].man-1]};};
  const ok=out.classes.slice(1).every(c=>c.life>=15&&c.life<=60&&c.astral<=60&&c.height[0]>100&&c.height[1]>c.height[0]&&c.needs.every(n=>n.attribute<14)&&c.skills.every(v=>v>-30&&v<=12)&&c.purse.length);return ok?out:null;}

// ---------- the rules ----------
const dice=(rnd,a,b)=>a+Math.floor(rnd()*(b-a+1));
// An empty sheet. simple: the short way, on which the program spends all tries itself.
function begin(tables,{simple=false,rnd=Math.random}={}){return {tables,rnd,simple,name:'',female:false,class:0,attributes:Array(14).fill(0),turned:Array(14).fill(0),rolled:0,god:0,school:0,log:[]};}
const ready=g=>g.rolled>=14;
// The next number to give to an attribute: seven good ones from 8 to 13, then seven bad ones from 2 to 7
const next=g=>g.roll!==undefined?g.roll:g.roll=g.rolled<GOOD?dice(g.rnd,8,13):dice(g.rnd,2,7);
function give(g,k){if(ready(g)||g.attributes[k]||(k<GOOD)!==(g.rolled<GOOD))return false;g.attributes[k]=next(g);delete g.roll;g.rolled++;return true;}
function reroll(g){Object.assign(g,{attributes:Array(14).fill(0),turned:Array(14).fill(0),rolled:0,class:0,god:0});delete g.roll;delete g.hero;}
const fits=(a,c)=>c.needs.every(n=>n.most?a[n.attribute]<=n.value:a[n.attribute]>=n.value);
const choices=g=>ready(g)?g.tables.classes.filter(c=>c&&fits(g.attributes,c)).map(c=>c.id):[];
// The gift of a god is added to the attributes after the archetype is known; it does not help to reach one
// One good attribute goes up or down, and two points of bad ones with it. Whatever went up can not come down again.
const room=(g,way)=>seq(GOOD).reduce((n,i)=>{const k=GOOD+i;return g.turned[k]===-way?n:n+(way>0?Math.max(0,8-g.attributes[k]):Math.max(0,g.attributes[k]-2));},0);
function canTurn(g,k,way){const v=g.attributes[k];if(!ready(g)||g.turned[k]===-way)return false;return k<GOOD?(way>0?v<13:v>8)&&room(g,way)>=2:(way>0?v<8:v>2);}
function turn(g,k,way){if(k<GOOD){if(g.owed||!canTurn(g,k,way))return false;g.attributes[k]+=way;g.turned[k]=way;g.owed=2*way;g.class=0;delete g.hero;return true;}
  if(!g.owed||Math.sign(g.owed)!==way||!canTurn(g,k,way))return false;g.attributes[k]+=way;g.turned[k]=way;g.owed-=way;return true;}
// The quick way: an archetype first, and dice that are bent until they fit it. They are a little worse than rolled ones.
function quick(g,c){reroll(g);const D=g.tables.classes[c];for(let i=0;i<14;i++){let v=i<GOOD?dice(g.rnd,8,13):dice(g.rnd,2,7);if(i<GOOD?v>8:v<7)v+=i<GOOD?-1:1;g.attributes[i]=v;}
  for(const n of D.needs){const v=g.attributes[n.attribute];if(n.most?v>n.value:v<n.value)g.attributes[n.attribute]=n.value;}g.rolled=14;return D;}

// What the twelve gods give to those born under them: skills by number, courage (0) or charisma (2)
const GIFTS=[{attribute:0},{skills:[3]},{skills:[14]},{skills:[44]},{skills:[24]},{skills:[32]},{skills:[26,7]},{attribute:2},{skills:[49,13]},{skills:[45,46]},{skills:[37]},{skills:[20,16,47]}];
const round5=n=>trunc(n/5)+(n%5>=3?1:0);
function basis(a){return round5(a[5]+a[6]+a[4]);}
// Attack and parry for the seven kinds of weapon: the base and the skill, shared between them
function weapons(base,skills){const attack=[],parry=[];for(let i=0;i<7;i++){const s=skills[i],half=trunc(Math.abs(s)/2),odd=Math.abs(s)%2;attack.push(s<0?base-half:base+half+odd);parry.push(s<0?base-half-odd:base+half);}return {attack,parry};}
// Makes the hero of an archetype. school: which of nine arcane lores a magician chose
function become(g,c,school=0){if(!ready(g)||g.owed)return null;const D=g.tables.classes[c],rnd=g.rnd;if(!D||!fits(g.attributes,D))return null;g.class=c;g.school=school;
  const god=g.god=dice(rnd,1,12),gift=GIFTS[god-1],a=g.attributes.slice(),skills=D.skills.slice(),spells=D.spells?D.spells.slice():Array(SPELLS).fill(0);if(gift.attribute!==undefined)a[gift.attribute]++;
  if(c===MAGE){const s=g.tables.schools[school];s.spells.forEach((k,i)=>{spells[k]+=s.plus[i];});}
  for(const k of gift.skills||[])skills[k]++;const base=basis(g.attributes),w=weapons(base,skills);   // the resistance below comes before the god's gift
  const height=dice(rnd,...D.height),roll=dice(rnd,1,20),p=D.purse.find(p=>p.roll>=roll)||D.purse[D.purse.length-1];
  g.hero={class:c,female:g.female,god,height,weight:(height-D.light)*40,money:10*dice(rnd,p.low,p.high),a,skills,spells,base,...w,life:D.life,astral:D.astral,resistance:trunc((g.attributes[0]+g.attributes[1]+1)/3)-2*g.attributes[7]+D.resistance,
    skillTries:D.skillTries,spellTries:D.spellTries,swap:D.swap,failed:{},raised:{},failedSpell:{},raisedSpell:{}};
  if(g.simple)spend(g);return g.hero;}
// Tries for skills become tries for spells or the other way round, once and as many as the archetype allows
function swap(g,toSkills,n){const h=g.hero;n=Math.max(0,Math.min(n,h.swap,toSkills?h.spellTries:h.skillTries));if(!n)return 0;h.swap-=n;h.skillTries+=toSkills?n:-n;h.spellTries+=toSkills?-n:n;return n;}
// A magician may give ten tries for 3 to 8 astral points
function deepen(g){const h=g.hero;if(h.class!==MAGE||h.deepened||h.spellTries<10)return 0;h.deepened=true;h.spellTries-=10;const n=dice(g.rnd,3,8);h.astral+=n;return n;}
const skillLimit=k=>SKILL_GROUPS.find(([f,n])=>k>=f&&k<f+n)[2];
// Witches learn the spells of witches faster, elves those of elves, magicians theirs and most of all those of their school
function spellLimit(g,k){const c=g.hero.class,o=g.tables.origin[k];if(c===MAGE)return g.tables.schools[g.school].spells.includes(k)?3:o===1?2:1;return c===WITCH&&o===3||c===DRUID&&o===0||c>=ELVES&&o===2?2:1;}
const why=(h,failed,raised,k,limit,tries)=>tries<=0?'tries':(raised[k]||0)>=limit?'limit':(failed[k]||0)>=3?'failed':null;
const skillBar=(g,k)=>why(g.hero,g.hero.failed,g.hero.raised,k,skillLimit(k),g.hero.skillTries),spellBar=(g,k)=>why(g.hero,g.hero.failedSpell,g.hero.raisedSpell,k,spellLimit(g,k),g.hero.spellTries);
// One try: a number from 2 to 12 must be higher than the skill is. Three failures end it.
function attempt(g,values,failed,raised,k){if(dice(g.rnd,2,12)>values[k]){values[k]++;failed[k]=0;raised[k]=(raised[k]||0)+1;return true;}failed[k]=(failed[k]||0)+1;return false;}
function raiseSkill(g,k,free){const h=g.hero;if(!free&&skillBar(g,k)||h.skillTries<=0)return null;h.skillTries--;const ok=attempt(g,h.skills,h.failed,h.raised,k);if(ok&&k<7){if(h.attack[k]>h.parry[k])h.parry[k]++;else h.attack[k]++;}return ok;}
function raiseSpell(g,k,free){const h=g.hero;if(!free&&spellBar(g,k)||h.spellTries<=0)return null;h.spellTries--;return attempt(g,h.spells,h.failedSpell,h.raisedSpell,k);}
// One point from parry to attack (way 1) or back, for weapons whose skill is above zero, never below the base
function shift(g,k,way){const h=g.hero,from=way>0?h.parry:h.attack,to=way>0?h.attack:h.parry;if(h.skills[k]<=0||from[k]<=h.base)return false;from[k]--;to[k]++;return true;}
// The program's own way to spend all tries: down its list, each until it is raised or has failed three times
function spend(g){const h=g.hero,D=g.tables.classes[h.class],one=(k,bar,raise)=>{for(;;){if((bar[k]||0)>=3)return;const r=raise(g,k,true);if(r===null||r)return;}};
  for(const k of D.skillPlan){if(h.skillTries<=0)break;one(k,h.failed,raiseSkill);}let plan=D.spellPlan;
  if(h.class===MAGE){const s=g.tables.schools[g.school].spells,f=g.tables.groups[g.school],own=f?seq(f.count).map(i=>f.first+i):[];plan=[...s,...own,0x52,0x31,0x35,0x21,0x4f,...s,...s];while(plan.length<45)plan.push(dice(g.rnd,1,85));}
  for(const k of plan){if(h.spellTries<=0)break;if(k<SPELLS)one(k,h.failedSpell,raiseSpell);}}

// The finished hero in the shape of readHero() of roa1.js. picture: 32 x 32 pixels
function finish(g,picture){const h=g.hero;if(!h||!g.name.trim())return null;const attributes={};R.ATTRIBUTES.forEach((k,i)=>{attributes[k]={normal:h.a[i],now:h.a[i],change:0};});const name=g.name.trim().toUpperCase().slice(0,15);
  return {name,alias:name,class:h.class,female:g.female,height:h.height,weight:h.weight,god:h.god,level:1,experience:0,money:h.money,attributes,lifeMax:h.life,life:h.life,astralMax:h.astral,astral:h.astral,magic_resistance:h.resistance,base:h.base,attack:h.attack.slice(),parry:h.parry.slice(),
    skills:h.skills.slice(),spells:h.spells.slice(1,86),school:h.class===MAGE?g.school:0,wand:0,npc:0,place:0,stone:false,lifeLost:0,hunger:0,thirst:0,equipped:false,dead:false,items:[],ill:[],poisoned:[],skillTries:h.skillTries,spellTries:h.spellTries,portrait:picture?{w:32,h:32,pixels:Uint8Array.from(picture)}:null};}
// The hero as a file the original game takes as well (1754 bytes)
function writeHero(h){const b=new Uint8Array(R.HERO_SIZE),w=(o,v)=>{b[o]=v&255;b[o+1]=v>>8&255;},d=(o,v)=>{w(o,v&65535);w(o+2,v>>>16);},text=(o,s)=>{for(let i=0;i<Math.min(15,s.length);i++)b[o+i]=s.charCodeAt(i);};
  text(0,h.name);text(16,h.alias||h.name);b[0x21]=h.class;b[0x22]=h.female?1:0;b[0x23]=h.height;w(0x24,h.weight);b[0x26]=h.god;b[0x27]=h.level;d(0x28,h.experience);d(0x2c,h.money);
  R.ATTRIBUTES.forEach((k,i)=>{const a=h.attributes[k];b[0x34+3*i]=a.normal;b[0x35+3*i]=a.now;b[0x36+3*i]=a.change||0;});w(0x5e,h.lifeMax);w(0x60,h.life);w(0x62,h.astralMax);w(0x64,h.astral);b[0x66]=h.magic_resistance;
  b[0x67]=h.base!==undefined?h.base:round5(['intuition','strength','agility'].reduce((n,k)=>n+(h.attributes[k]||{normal:0}).normal,0));for(let i=0;i<7;i++){b[0x68+i]=h.attack[i];b[0x6f+i]=h.parry[i];}for(let i=0;i<SKILLS;i++)b[0x108+i]=h.skills[i];for(let i=0;i<85;i++)b[0x13e+i]=h.spells[i]||0;
  b[0x88]=1;b[0x13c]=h.skillTries||0;b[0x193]=h.spellTries||0;b[0x194]=h.school||0;b[0x195]=h.wand||0;b[0x7a]=h.lifeLost||0;b[0x7f]=h.hunger||0;b[0x80]=h.thirst||0;b[0x7c]=h.equipped?1:0;b[0xaa]=(h.dead?1:0)|(h.stone?4:0);
  for(const e of h.items||[]){const o=0x196+14*e.slot;if(e.slot>22)continue;w(o,e.item);w(o+2,e.count);w(o+4,e.flags);b[o+6]=e.wear||0;b[o+7]=e.lost||0;b[o+8]=e.burn||0;}
  if(h.portrait)b.set(h.portrait.pixels.subarray?h.portrait.pixels.subarray(0,1024):Uint8Array.from(h.portrait.pixels).subarray(0,1024),0x2da);return b;}

// ---------- pictures ----------
const PICTURES=['','DGAUKLER','DJAEGER','DKRIEGER','DSTREUNE','DTHORWAL','DZWERG','DHEXE','DDRUIDE','DMAGIER','DAELF','DFELF','DWELF'];
// The figure beside the sheet: 128 x 184 pixels and 32 colours behind them
function figure(files,c){const b=files.get((PICTURES[c]||'DMENGE')+'.DAT');if(!b)return null;const p=R.unpack(b);if(!p||p.length<128*184)return null;const palette=new Uint8Array(768);R.setColours(palette,0,p.slice(128*184+2,128*184+2+96));return {w:128,h:184,pixels:p.slice(0,128*184),palette};}
const heads=files=>R.openNVF(files.get('HEADS.DAT'));

const api={openFiles,findGen,begin,ready,next,give,reroll,choices,fits,canTurn,room,turn,quick,become,swap,deepen,raiseSkill,raiseSpell,skillBar,spellBar,skillLimit,spellLimit,shift,spend,finish,writeHero,figure,heads,weapons,basis,GIFTS,SKILL_GROUPS,TEXT,MAGE,WITCH};
if(node)module.exports=api;else root.ROA1GEN=api;
})(typeof self!=='undefined'?self:this);
