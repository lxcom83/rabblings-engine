// Realms of Arkania 2 (Star Trail): heroes and rule tables, read from the player's own copy.
// Written from our own notes in FORMATS.md ("Heroes and rule tables"). No THREE needed; works in the browser and in node.
(function(root){
'use strict';
const T437=(typeof module!=='undefined'&&module.exports)?require('./roa2text.js'):root.ROA2TEXT;  // DOS letters (umlauts); plain bytes if absent
const tch=x=>T437?T437.ch(x):String.fromCharCode(x);
const u16=(b,o)=>b[o]|b[o+1]<<8, u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0, s8=x=>x>127?x-256:x;
const latin1=b=>{let s='';for(const x of b)s+=tch(x);return s;};   // name kept; decodes code page 437
const cstr=(b,o,n)=>{let e=o;while(e<o+n&&b[e])e++;return latin1(b.subarray(o,e));};

const HERO_SIZE=1519;
const ATTRIBUTES=['courage','wisdom','charisma','dexterity','agility','intuition','strength',
  'superstition','acrophobia','claustrophobia','avarice','necrophobia','curiosity','violent_temper'];
const MELEE=7;          // unarmed, edged, pointed, swords, axes, polearms, two-handed: the skills with AT/PA values
const SPELLS=85, SKILLS=52;

// A text file (*.LTX) is a list of strings, each ending with a 0 byte.
function readTexts(bytes){const out=[];let s=0;for(let i=0;i<bytes.length;i++)if(!bytes[i]){out.push(latin1(bytes.subarray(s,i)));s=i+1;}
  if(s<bytes.length)out.push(latin1(bytes.subarray(s)));return out;}
// Item and monster names hold both forms: "kni.fe.ves" is knife / knives, "sword..s" is sword / swords.
function forms(t){const p=t.split('.');if(p.length<3)return {one:t,many:t};return {one:(p[0]+p[1]).trim(),many:(p[0]+p[2]).trim()};}

// One hero: the 6 ready-made ones are in CHARS1.DAT (6 records back to back), the people who can join are *.NPC in STAR.DAT.
function readHero(b){
  if(b.length<HERO_SIZE||cstr(b,0,12)!=='DSA VERSION')throw new Error('This is not a Star Trail hero.');
  const tri=i=>({now:b[0x46+3*i],normal:b[0x47+3*i],change:s8(b[0x48+3*i])});
  const h={name:cstr(b,0x12,16),alias:cstr(b,0x22,16),picture:u16(b,0x10),kind:b[0x32],class:b[0x33],female:!!b[0x34],
    height:b[0x35],weight:u16(b,0x36),god:b[0x38],level:b[0x39],experience:u32(b,0x3a),money:u32(b,0x3e),
    attributes:{},lifeMax:u16(b,0x70),life:u16(b,0x72),astralMax:u16(b,0x74),astral:u16(b,0x76),
    attack:[...b.subarray(0x7a,0x7a+MELEE)],parry:[...b.subarray(0x81,0x81+MELEE)],
    skills:[...b.subarray(0x11a,0x11a+SKILLS)].map(s8),spells:[...b.subarray(0x150,0x150+SPELLS)].map(s8),school:b[0x1a6],magic_resistance:s8(b[0x78]),items:[],
    // the seven illnesses: five bytes each from 0xc0, counted from 1 (block 0 is unused, like the rows of the DAT
    // tables). The first byte is 0 while the hero is well, 0xff once the illness has been caught and 1 while it runs
    // (stub 52 writes them). Their names are GLOBLTXT.LTX 44-50 and their signs CMASK.LTX 11-17.
    illnesses:[0,1,2,3,4,5,6].map(k=>{const o=0xc0+(k+1)*5;return {illness:k+1,state:b[o],days:b[o+1],hurt:b[o+2],worse:b[o+3],flags:b[o+4]};})};
  ATTRIBUTES.forEach((k,i)=>h.attributes[k]=tri(i));
  for(let s=0;s<31;s++){const o=0x1a8+s*27,id=u16(b,o);if(id){const x={slot:s,item:id,extra:u16(b,o+6)};if(b[o+4]&1)x.broken=true;if(b[o+4]&8)x.magic=true;if(b[o+4]&0x80)x.known=true;h.items.push(x);}}
  return h;}
function readHeroes(bytes){const out=[];for(let o=0;o+HERO_SIZE<=bytes.length;o+=HERO_SIZE)out.push(readHero(bytes.subarray(o,o+HERO_SIZE)));return out;}

// The rule tables in STAR.DAT. star is what ROA2.openDat returns.
function need(star,name){const b=star.get(name);if(!b||!b.length)throw new Error(name+' is missing from STAR.DAT.');return b;}
function readRules(star){
  const g=readTexts(need(star,'GLOBLTXT.LTX'));
  if(g.length<231||g[5]!=='Praios'&&g[5]!=='PRAIOS')throw new Error('GLOBLTXT.LTX is not laid out as expected.');
  const slice=(a,n)=>g.slice(a,a+n);
  const illnesses=slice(44,7);   // Tetanus .. Rabies, counted from 1
  const gods=slice(5,14), classMale=slice(51,12), classFemale=slice(63,12), skillNames=slice(75,SKILLS),
        skillGroupNames=slice(127,7), spellNames=slice(134,SPELLS), spellGroupNames=slice(219,12);
  // Skill groups, in the order the skills are listed (9 combat, 10 body, 7 social, 6 nature, 9 lore, 9 craft, 2 intuition).
  const skillGroupOf=[];[[0,9],[1,10],[2,7],[5,6],[3,9],[4,9],[6,2]].forEach(([grp,n])=>{for(let i=0;i<n;i++)skillGroupOf.push(grp);});
  // Spell groups follow the list order: antimagic 5, domination 12, demonology 6, elements 3, movement 6, healing 5,
  // clairvoyance 7, illusion 4, combat 9, communication 2, transformation 16, transmutation 10.
  const spellGroupOf=[];[5,12,6,3,6,5,7,4,9,2,16,10].forEach((n,grp)=>{for(let i=0;i<n;i++)spellGroupOf.push(grp);});
  const sk=need(star,'SKBVALS.DAT'), sp=need(star,'SPBVALS.DAT');
  const classes=classMale.map((name,i)=>{const c={id:i+1,name,female_name:classFemale[i],skills:{}};
    skillNames.forEach((s,k)=>c.skills[s]=s8(sk[(i+1)*SKILLS+k]));
    const m=i+1-7;          // spell starting values exist for the 6 magic classes: warlock, druid, magician and the three elves
    if(m>=0&&(m+1)*86<=sp.length){c.spells={};spellNames.forEach((s,k)=>c.spells[s]=s8(sp[m*86+1+k]));}
    return c;});
  // NEEDS.DAT: the per-class attribute requirements the original tests a rolled spread
  // against ("These basic values fit no character class"). 156 bytes = 13 records of 12,
  // record index = class id (0 unused). Each record is 6 entries of {attribute, value};
  // value 0 is an empty slot, bit 7 set means a MAXIMUM, clear means a MINIMUM.
  // Attribute order matches the hero record: 0-6 MU KL CH FF GE IN KK, 7-13 the negatives.
  let needs=null;
  try{const nd=star.get('NEEDS.DAT');
    if(nd&&nd.length>=156){needs=[];
      for(let c=0;c<13;c++){const o=c*12,r=[];
        for(let j=0;j<6;j++){const ai=nd[o+2*j],v=nd[o+2*j+1];
          if(v)r.push({attr:ai,max:!!(v&128),value:v&127});}
        needs.push(r);}}}catch(e){needs=null;}
  const itemNames=readTexts(need(star,'ITEMS.LTX')), it=need(star,'ITEMS.DAT'), items=[];
  for(let i=1;i*14+14<=it.length;i++){const o=i*14,f=forms(itemNames[i]||'');
    items.push({id:i,name:f.one,plural:f.many,type:u16(it,o+2),group:it[o+4],row:it[o+5],weight:u16(it,o+6),price:u16(it,o+8)*it[o+10],common:it[o+11],magic:!!it[o+12]});}
  const monsters=readTexts(need(star,'MONNAMES.LTX')).map((t,i)=>({id:i,name:forms(t).one})).filter(m=>m.id&&m.name);
  return {gods,illnesses,skillGroupNames,spellGroupNames,classes,needs,
    skills:skillNames.map((name,i)=>({id:i,name,group:skillGroupNames[skillGroupOf[i]]})),
    spells:spellNames.map((name,i)=>({id:i+1,name,group:spellGroupNames[spellGroupOf[i]]})),
    items,monsters};}

// A hero in words, using the rule tables for names.
function describeHero(h,rules){
  const c=rules.classes[h.class-1], item=id=>rules.items[id-1];
  const d={name:h.name,class:c?(h.female?c.female_name:c.name):'class '+h.class,sex:h.female?'female':'male',
    level:h.level,experience:h.experience,god:rules.gods[h.god-1]||'none',height_cm:h.height,weight_oz:h.weight,
    money:(h.money/100|0)+'D '+((h.money/10|0)%10)+'S '+(h.money%10)+'B',life:h.life+'/'+h.lifeMax,attributes:{}};
  if(h.astralMax)d.astral=h.astral+'/'+h.astralMax;
  for(const [k,v] of Object.entries(h.attributes))d.attributes[k]=v.now;
  d.attack_parry={};for(let i=0;i<MELEE;i++)d.attack_parry[rules.skills[i].name]=h.attack[i]+'/'+h.parry[i];
  d.skills={};rules.skills.forEach((s,i)=>{(d.skills[s.group]=d.skills[s.group]||{})[s.name]=h.skills[i];});
  if(h.astralMax){d.spells={};rules.spells.forEach((s,i)=>{if(h.spells[i]>-20)(d.spells[s.group]=d.spells[s.group]||{})[s.name]=h.spells[i];});}
  const ill=(h.illnesses||[]).filter(x=>x.state).map(x=>(rules.illnesses||[])[x.illness-1]||'illness '+x.illness);
  if(ill.length)d.illnesses=ill;
  d.items=h.items.map(x=>{const it=item(x.item);return it?it.name:'item '+x.item;});
  return d;}

// A small YAML writer: plain maps, lists, strings and numbers.
function toYAML(v,ind=''){
  const key=k=>/^[A-Za-z_][\w ]*$/.test(k)&&!/ $/.test(k)?k:JSON.stringify(k);
  const scalar=x=>typeof x==='number'||typeof x==='boolean'?String(x):x==null?'null':
    (/^[\w][\w .,'()\/!&+-]*$/.test(x)&&!/^(yes|no|true|false|null|on|off|[-+]?\d[\d.]*)$/i.test(x)&&!/[ ]$/.test(x)?x:JSON.stringify(x));
  if(Array.isArray(v)){if(!v.length)return '[]';
    if(v.every(x=>typeof x!=='object'||x===null))return '['+v.map(scalar).join(', ')+']';
    return v.map(x=>{const s=toYAML(x,ind+'  ');return '\n'+ind+'- '+s.replace(/^\n\s*/,'');}).join('');}
  if(v&&typeof v==='object'){const ks=Object.keys(v);if(!ks.length)return '{}';
    return ks.map(k=>{const x=v[k],s=toYAML(x,ind+'  ');return '\n'+ind+key(k)+':'+(x&&typeof x==='object'&&!(Array.isArray(x)&&x.every(y=>typeof y!=='object'))&&Object.keys(x).length?s:' '+s);}).join('');}
  return scalar(v);}
function rulesYAML(rules,heroes,extra){
  const out={game:'Realms of Arkania 2: Star Trail',rules:'The Dark Eye, 3rd edition (as the game uses it)',
    note:'Made from your own copy of the game. Keep it for yourself; it is not for sharing.',
    gods:rules.gods,classes:rules.classes,skills:rules.skills,spells:rules.spells,items:rules.items,monsters:rules.monsters};
  if(extra)Object.assign(out,extra);
  if(heroes)out.heroes=heroes.map(h=>describeHero(h,rules));
  return ('# Realms of Arkania 2 rules and heroes'+toYAML(out)+'\n').replace(/^\n/,'');}

// Worn gear. A hero record has 31 item places (the program walks 0 to 0x1e): 0-14 are worn, 15-30 are the pack. The heroes who join the party show
// that a piece of armour sits in the place named by its item group (0 head, 1 armour, 5 legs, 10 torso, 14 feet; we put
// shields, group 9, in place 9) and the weapon in hand in place 3. Two-handed weapons (group 6) leave no hand for a shield.
const PACK_FIRST=15,PACK_LAST=30,WEAPON_SLOT=3,SHIELD_SLOT=9;
const SLOT_NAMES={0:'head',1:'armour',3:'weapon hand',5:'legs',9:'shield',10:'torso',12:'arrows',14:'feet'};
function wornSlot(it){if(!it)return -1;if(it.type&1)return it.group>=0&&it.group<=14?it.group:-1;if(it.type&2)return it.group===0?12:WEAPON_SLOT;return -1;}   // arrows and bolts (group 0) have a place of their own
function freePackSlot(h){for(let s=PACK_FIRST;s<=PACK_LAST;s++)if(!h.items.some(x=>x.slot===s))return s;return -1;}
// Put on the item in pack place `slot`. Whatever was worn there goes to the pack place the item came from.
function wear(h,slot,items){const x=h.items.find(y=>y.slot===slot);if(!x||slot<PACK_FIRST)return {ok:false,why:'Not in the pack.'};
  const it=items[x.item-1],to=wornSlot(it);if(to<0)return {ok:false,why:'That cannot be worn.'};
  const hand=h.items.find(y=>y.slot===WEAPON_SLOT),handIt=hand&&items[hand.item-1];
  if(to===SHIELD_SLOT&&handIt&&handIt.group===6)return {ok:false,why:'Both hands are on the '+handIt.name+'.'};
  if(to===WEAPON_SLOT&&it.group===6&&h.items.some(y=>y.slot===SHIELD_SLOT))return {ok:false,why:'Take the shield off first: the '+it.name+' needs both hands.'};
  const old=h.items.find(y=>y.slot===to);if(old)old.slot=slot;x.slot=to;return {ok:true,slot:to};}
function takeOff(h,slot){const x=h.items.find(y=>y.slot===slot);if(!x||slot>=PACK_FIRST)return {ok:false,why:'Not worn.'};
  const to=freePackSlot(h);if(to<0)return {ok:false,why:'The pack is full.'};x.slot=to;return {ok:true,slot:to};}

// The ready-made heroes in CHARS1.DAT carry nothing; the game hands out starting gear when a party is made up in the
// temple. STAR.EXE has it as u16 item numbers: five things for everyone (water skin, two ration packages, a blanket,
// pants; shoes come on top), then four for each of the twelve classes (0xffff: nothing). Checked against the party file
// the running original keeps (24 Dec 2026): a woman with nothing for her upper body gets a shirt, a long bow comes with
// arrows, in place 12. readKit finds the table by its first row.
const KIT_MARK=[30,45,45,72,49],SHOES=50,SHIRT=48,ARROWS=[19,10,20];   // a bow, its arrows, how many
function readKit(exe){const at=o=>exe[o]|exe[o+1]<<8;if(exe)for(let o=0;o+106<=exe.length;o++){if(exe[o]!==30||!KIT_MARK.every((v,k)=>at(o+2*k)===v))continue;
    const rows=Array.from({length:12},(_,c)=>[0,1,2,3].map(k=>at(o+10+8*c+2*k)).filter(v=>v!==0xffff));if(rows.every(r=>r.length&&r.every(v=>v>0&&v<400)))return {everyone:[...KIT_MARK,SHOES],classes:rows};}
  return null;}
function giveRealKit(h,rules,kit){const items=rules.items,got=[],put=(id,more)=>{const it=items[id-1],w=wornSlot(it),on=w>=0&&!h.items.some(x=>x.slot===w),s=on?w:freePackSlot(h);if(!it||s<0)return;h.items.push({slot:s,item:id,extra:0,...more});got.push(it.name);};
  for(const id of kit.everyone)put(id);for(const id of kit.classes[h.class-1]||[]){put(id);if(id===ARROWS[0]){h.items.push({slot:12,item:ARROWS[1],extra:0,count:ARROWS[2]});got.push((items[ARROWS[1]-1]||{}).name);}}
  if(h.female&&!h.items.some(x=>x.slot===10))put(SHIRT);return got;}
// Without the program (or with a version this cannot read) a stand-in is given (STARTING_KIT, also in the YAML):
// clothes, a water skin and two ration packages for everyone, the cheapest proper weapon (price 1D 5S or more) of their
// best close-combat skill, and padded armour and a leather cap for the fighting classes.
const STARTING_KIT={everyone:['shirt','pants','shoes','water skin','ration package','ration package'],weapon_from_price:150,
  armour_classes:['Warrior','Thorwalian','Dwarf'],armour:['quilt armor','leather cap']};
function giveKit(h,rules,kit){if(!kit&&rules.kit)return giveRealKit(h,rules,rules.kit);kit=kit||STARTING_KIT;const items=rules.items,byName=n=>items.find(i=>i.name===n),add=it=>{const s=freePackSlot(h);if(it&&s>=0)h.items.push({slot:s,item:it.id});return s;};
  const got=[];const put=it=>{if(!it)return;const s=add(it);if(s<0)return;const w=wornSlot(it);if(w>=0&&!h.items.some(x=>x.slot===w))wear(h,s,items);got.push(it.name);};
  const best=[1,2,3,4,5,6].sort((a,b)=>(h.skills[b]||0)-(h.skills[a]||0))[0];
  put(items.filter(i=>(i.type&2)&&i.group===best&&i.price>=kit.weapon_from_price).sort((a,b)=>a.price-b.price)[0]);
  const cls=rules.classes[h.class-1];if(cls&&kit.armour_classes.includes(cls.name))for(const n of kit.armour)put(byName(n));
  for(const n of kit.everyone)put(byName(n));
  return got;}

// Is the hero ill, and with what? The program keeps each illness going by itself; the lab only keeps the fact.
const illnessesOf=h=>(h.illnesses||[]).filter(x=>x.state).map(x=>x.illness);
const cure=(h,k)=>{for(const x of h.illnesses||[])if(k==null||x.illness===k)x.state=0;};
const api={illnessesOf,cure,HERO_SIZE,STARTING_KIT,giveKit,readKit,PACK_FIRST,PACK_LAST,WEAPON_SLOT,SHIELD_SLOT,SLOT_NAMES,wornSlot,freePackSlot,wear,takeOff,ATTRIBUTES,readTexts,forms,readHero,readHeroes,readRules,describeHero,toYAML,rulesYAML};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ROA2CHARS=api;
})(typeof window!=='undefined'?window:globalThis);
