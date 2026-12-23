/* Builds rulesets/thunderscape/*.yaml from your own copy of Thunderscape.
   Usage: node tools/ts_ruleset.js <folder with MAIN.EXE> <folder with THUNDER.GLB (the CD's THUNDER folder)>
   Races, skills and spells come from MAIN.EXE's tables; items from THUNDER.GLB (GITM); archetypes from the rule book.
   Numbers we could not read from the game are marked "(ours)". Our own code. */
'use strict';
const fs=require('fs'),path=require('path');
const [exeDir,cdDir]=process.argv.slice(2);if(!exeDir||!cdDir){console.error('usage: node tools/ts_ruleset.js <game folder> <CD THUNDER folder>');process.exit(1);}
const E=fs.readFileSync(path.join(exeDir,'MAIN.EXE')),G=fs.readFileSync(path.join(cdDir,'THUNDER.GLB'));
const out=path.join(__dirname,'../rulesets/thunderscape');fs.mkdirSync(out,{recursive:true});
const u16=(b,o)=>b.readUInt16LE(o),i8=(b,o)=>b.readInt8(o),str=(b,o,n)=>{let s='';for(let i=0;i<n&&b[o+i];i++)s+=String.fromCharCode(b[o+i]);return s;};
const find=(b,s,from)=>b.indexOf(Buffer.from(s+'\0','latin1'),from||0);
const q=v=>Array.isArray(v)?'['+v.map(q).join(', ')+']':v&&typeof v==='object'?'{'+Object.entries(v).map(([k,x])=>k+': '+q(x)).join(', ')+'}':typeof v==='string'?JSON.stringify(v):String(v);
const list=(name,rows)=>name+':\n'+rows.map(r=>Object.entries(r).filter(([,v])=>v!==undefined).map(([k,v],i)=>(i?'    ':'  - ')+k+': '+q(v)).join('\n')).join('\n')+'\n';
/* each file's ruleset version: raised whenever what the tool writes into it changes */
const VERSIONS={'spells.yaml':3};
const save=(file,what,notes,body)=>{fs.writeFileSync(path.join(out,file),`# Thunderscape (World of Aden), vanilla ruleset: ${what}\n${notes.split('\n').map(l=>'# '+l).join('\n')}\n# Mods override any entry by its id, or add new ones.\nformat: "rabblings-ruleset"\nversion: ${VERSIONS[file]||2}
game: "thunderscape"\n\n${body}`);console.log(file,'written');};
const slug=s=>s.toLowerCase().replace(/'/g,'').replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');

/* ---------- skills, in the program's order (0xf5f6e, 20 bytes each) ---------- */
const skAt=find(E,'Fencing');const SK=[];for(let i=0;i<18;i++)SK.push(str(E,skAt+i*20,20));
const skId=n=>({'Axe/mace':'axe_mace','Pick pocket':'pick_pockets','Lock picking':'lock_picking','Fast talk':'fast_talk','See Secrets':'see_secrets','Cast spells':'cast_spells','Martial arts':'martial_arts','Pole arm':'pole_arm'})[n]||slug(n);
const skills=SK.map((n,i)=>({id:skId(n),name:n,base:i<11?'dex':'int',combat:i<11}));
/* ---------- races: names at 0xf5ed6 (11 bytes each); the five statistics' modifiers just before (8 x 5 signed bytes, added to 9) ---------- */
const rAt=find(E,'Human'),RN=[];for(let i=0;i<8;i++)RN.push(str(E,rAt+i*11,11));
const modAt=rAt-0x3e;const races=RN.map((n,i)=>{const m=[0,1,2,3,4].map(k=>i8(E,modAt+i*5+k));return {id:slug(n),name:n,str:9+m[0],dex:9+m[1],int:9+m[2],will:9+m[3],hlt:9+m[4]};});
/* ---------- archetypes, from the rule book; points seen in the original's quick characters ---------- */
const ARC=[['fighter','Fighter',['sword'],['axe_mace','bow','martial_arts'],['shield','firearms']],
 ['swashbuckler','Swashbuckler',['fencing'],['acrobatics','stealth'],['firearms','martial_arts','knife']],
 ['knight','Knight',['sword'],['axe_mace'],['merchant','cast_spells','shield']],
 ['ranger','Ranger',['sword','bow'],['stealth','cast_spells'],['acrobatics','see_secrets']],
 ['martial_artist','Martial Artist',['martial_arts'],['acrobatics','sword'],['stealth']],
 ['healer','Healer',['cast_spells'],['pole_arm'],['merchant','xenology']],
 ['wizard','Wizard',['cast_spells'],['pole_arm','xenology'],['merchant']],
 ['sorcerer','Sorcerer',['cast_spells'],['firearms','fencing'],['pole_arm','xenology']],
 ['rogue','Rogue',['fencing'],['stealth','acrobatics','pick_pockets','lock_picking'],['martial_arts','knife']],
 ['thief','Thief',['knife'],['stealth','acrobatics','pick_pockets','fast_talk'],['firearms','lock_picking']],
 ['monk','Monk',['martial_arts'],['acrobatics','cast_spells'],['stealth','merchant','pole_arm']]];
/* the program's own tables for a quick character (MAIN.EXE, found next to the archetype names' use): the order its five
   rolls go to the statistics (best first), the share of the skill pool each skill gets, and the spells it starts with */
const STO=['str','dex','int','will','hlt'],SKN=['fencing','sword','axe_mace','bow','shield','martial_arts','pole_arm','knife','firearms','stealth','acrobatics','pick_pockets','lock_picking','fast_talk','see_secrets','merchant','xenology','cast_spells'];
const SPN=['heal','strength','dispel','sleep','mana_bolt','cure_poison','charm'];
const ordAt=E.indexOf(Buffer.from([0,0,1,0,4,0,3,0,2,0,1,0,0,0,4,0,2,0,3,0])),shAt=E.indexOf(Buffer.from([0,60,10,10,5,10,0,0,5,0,0,0,0,0,0,0,0,0,50])),spAt0=ordAt-88;
const archetypes=ARC.map(([id,name,p,s,o],i)=>({id,name,primary:p,secondary:s,other:o,
  stat_order:[0,1,2,3,4].map(k=>STO[E.readInt16LE(ordAt+i*10+k*2)]),
  skill_share:Object.fromEntries(SKN.map((k,j)=>[k,E[shAt+i*18+j]]).filter(([,v])=>v)),
  spells:SPN.filter((k,j)=>E[spAt0+i*8+j])}));
save('characters.yaml','races, archetypes, skills and making characters',
 'Races: the five statistics a new character starts with (Str, Dex, Int, Will, Hlt), read from MAIN.EXE.\nArchetypes: the rule book\'s skill lists for quick characters. Skills: in the program\'s order; base: the statistic a skill falls back on.',
 list('skills',skills)+'\n'+list('races',races)+'\n'+list('archetypes',archetypes)+`
making:
  detailed_stat_points: 25      # rule book: points to place on a detailed character's statistics
  stat_above_base: 8            # (game) no statistic can go more than this above the race's start
  stat_below_base: 5            # (game) a statistic can be lowered this far below it, for a point back
  detailed_skill_points: 100    # rule book
  skill_most_at_start: 75       # rule book: the most one skill can have when made
  detailed_gold: 500            # rule book
  quick_roll: [2, 6, 6]         # (game) a quick character rolls five times 2d6+6, best first into the archetype's stat_order, plus the race's adds
  quick_pool: [74, 180, 100]    # (game) skill pool: 180 less the five rolls' total when that is under 74, else 100; each skill gets its skill_share percent
  hp_from: "hlt"                # health points start at Health
  mana_from: "int"              # mana starts at Intelligence
  party_size: 4                 # characters you make; up to 6 with those who join
`);
/* ---------- spells: 0xf6576, 64 bytes each ---------- */
const spAt=find(E,'Heal');
/* (game) each spell's picture: a name from the program's list of eight-letter names (spell +0x37), shown frame by frame
   with the frame times in its table (50ths of a second, 36 a spell) */
const PNAMES=find(E,'ACIDRAINBARRIER'),PICS=[];for(let k=0;k<13;k++)PICS.push(str(E,PNAMES+k*8,8));const PICT=E.indexOf(Buffer.from([4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4]))-3*0x24;const TG={1:'one_ally',2:'party',3:'one_foe',4:'close_foes',5:'all_foes'};const spells=[];
for(let i=0;i<28;i++){const o=spAt+i*64,n=str(E,o,20);if(!n||n==='Do Nothing')break;
  const KIND=['heal','destroy','enhance','paralyse','sleep','damage','charm','none','none','speed','blind','dispel','banish'];
  const dice=[...E.slice(o+0x22,o+0x2b)],bonus=[...E.slice(o+0x2b,o+0x34)];const sp={id:slug(n),name:n,cost:u16(E,o+25),cost_more:u16(E,o+27),min_skill:u16(E,o+29),bonus_every:u16(E,o+31),target:TG[E[o+33]]||String(E[o+33]),kind:KIND[E[o+0x3a]]||String(E[o+0x3a]),lasts:[E[o+0x34],E.readInt16LE(o+0x35)],picture:PICS[E[o+0x37]]||undefined,picture_ticks:E[PICT+i*0x24]};
  if(dice.some(x=>x))sp.dice=dice;if(bonus.some(x=>x))sp.bonus=bonus;spells.push(sp);}
save('spells.yaml','spells','cost: mana to cast; cost_more: mana for each step of extra power; min_skill: Cast spells needed to learn it;\nbonus_every: skill points above the minimum that make it stronger; target: who it works on;\nkind: what the program does with it (+0x3a); lasts: how long its condition lasts, [a, b] (+0x34, +0x35): a x b x the\npower level, in ticks of 50 a second (see combat.yaml conditions); dice and bonus: d6s and adds for the nine kinds of damage, in the\nprogram\'s order (impaling, crushing, cutting, fire, cold, death, electricity, acid, poison); for healing spells the first\nis the healing dice and the last the poison cure. Read from MAIN.EXE.',list('spells',spells));
/* ---------- items: THUNDER.GLB chunk GITM ---------- */
/* the program's nine kinds of damage, in its order: d6 dice for each at +0x3f, bonus at +0x48; armour: u16 for each at +0x3f */
const DTYPES=['impaling','crushing','cutting','fire','cold','death','electricity','acid','poison'];
let o=0,gitm=null;while(o+10<=G.length){const tag=G.toString('latin1',o,o+4),size=G.readUInt32LE(o+6);if(tag==='GITM'){gitm=o+10;break;}o+=10+size;}
const n=u16(G,gitm),KIND={1:'armour',2:'weapon',3:'misc',5:'shield',6:'potion',8:'wand'},SKILL={16:'sword',5:'fencing',8:'knife',1:'axe_mace',12:'pole_arm',2:'bow',6:'firearms',14:'shield'},SLOT={1:'hand',3:'head',4:'legs',5:'feet',6:'chest',7:'neck',9:'finger'};
const used=new Set(),items=[];const ITEMS_FOR_PEOPLE=items;
for(let i=0;i<n;i++){const r=gitm+2+i*142,name=str(G,r+0x19,22);if(!name)continue;let id=slug(name);if(used.has(id))id+='_'+i;used.add(id);
  const k=u16(G,r+0x3d),kind=KIND[k]||'other',it={id,num:i,name,picture:str(G,r+0x2f,10),kind,cost:G.readUInt32LE(r+0x77),weight:u16(G,r+0x75),slot:SLOT[G[r+0x7b]],creation_shop:!!(G[r+0x7f]&1),shops:[1,2,3,4,5,6,7].filter(b=>G[r+0x7f]>>b&1),doll:u16(G,r+0x3b)};if(!it.shops.length)delete it.shops;
  if(kind==='weapon'){const T=DTYPES,dice=T.map((t,j)=>G[r+0x3f+j]),plus=T.map((t,j)=>i8(G,r+0x48+j));
    it.damage={};T.forEach((t,j)=>{if(dice[j]||plus[j])it.damage[t]=[dice[j],plus[j]];});it.max_damage=G[r+0x57];it.strength=G[r+0x58];it.hands=G[r+0x52]===2?2:1;it.ranged=G[r+0x53]===3;if(G[r+0x53]===1)it.reach=true;it.skill=SKILL[G[r+0x69]];}
  else if(kind==='armour'){it.protection={};DTYPES.slice(0,7).forEach((t,j)=>{const v=u16(G,r+0x3f+2*j);if(v||j<3)it.protection[t]=v;});}
  else if(kind==='shield'){it.defence=u16(G,r+0x41);it.skill='shield';}
  /* potions and scrolls: +0x3f the spell they cast, +0x41 how strong. The item numbers count two places the program's
     spell table does not have where it stands: one after Armor (9, unknown) and Cure Disease at 12 (the table keeps it
     last). Every scroll named for its spell fits this. */
  else if(kind==='potion'){const s=G[r+0x3f],cd=spells.findIndex(x=>x.id==='cure_disease'),j=s<=8?s:s===9?-1:s<12?s-1:s===12?cd:s-2;
    if(j>=0&&spells[j])it.spell=spells[j].id;else it.spell_number=s;if(G[r+0x41])it.power=G[r+0x41];}
  items.push(it);}
save('items.yaml','items','Read from THUNDER.GLB (GITM). damage: [d6 dice, plus] for each kind of damage; max_damage and strength as in the rule book\'s tables;\nprotection: points of each kind of damage armour stops; spell and power: what a potion or scroll casts, and how strongly (+0x3f, +0x41); creation_shop: offered when you make a detailed character (shop 0);\nshops: the shops that sell it (script event 59 n; the program stocks shop n with every item that has bit n);\ndoll: its picture on the paper doll (PAPRDOLL.SHP) and in the pouches (ICON.SHP).',list('items',items));

/* ---------- the starting party and companions ----------
   MAIN.EXE: the four default characters' statistics are a 20-byte block (Str Dex Int Will Hlt each) found by its values,
   followed by their starting items, seven item numbers each (0xffff = none). The names are the program's own list.
   Portraits were matched against the original's screens. Companions who join through scripts (event 83) follow. */
{const items=new Map(ITEMS_FOR_PEOPLE.map(i=>[i.num,i.id]));
 const blk=E.indexOf(Buffer.from([21,15,11,10,17,15,14,15,17,13]));const party=[];
 const NAMES=['Gonchar','Delias','Fylo','Turoc Luckrider'],RACE=['jurak','human','goreaux','faerkin'],GEN=['m','m','m','f'],ARCH=['fighter','healer','wizard','thief'],PORT=[11,2,15,36];
 /* skills: as the running game holds them after Start Game (read from its memory in DOSBox, 23 Dec) */
 const SKL=[{sword:50,axe_mace:10,bow:10,shield:10,see_secrets:10},{axe_mace:20,shield:5,see_secrets:10,merchant:10,xenology:30,cast_spells:25},{pole_arm:12,knife:11,merchant:10,xenology:10,cast_spells:57},{fencing:25,martial_arts:5,firearms:5,stealth:15,acrobatics:5,pick_pockets:10,lock_picking:10,fast_talk:10,see_secrets:15}];
/* spells: as their spell lists show them in the original (Delias and Fylo); how many a caster knows depends on Intelligence (rule book) */
 const SPL=[[],['cure_poison','heal'],['flash','mana_bolt','sleep'],[]];
 for(let i=0;i<4;i++){const st=[...E.slice(blk+i*5,blk+i*5+5)];const it=[];for(let k=0;k<7;k++){const v=u16(E,blk+20+i*14+k*2);if(v!==0xffff)it.push(items.get(v)||v);}
  party.push({id:slug(NAMES[i]),name:NAMES[i],race:RACE[i],gender:GEN[i],archetype:ARCH[i],portrait:PORT[i],str:st[0],dex:st[1],int:st[2],will:st[3],hlt:st[4],skills:SKL[i],spells:SPL[i],items:it});}
 /* Companions, as the program's join routine (script event 83 n) makes them: statistics and items from its tables (5
    bytes, then 6 item numbers, for each of the ten), and the rest as the routine sets them: race, sex, skills, health,
    mana, portrait and level, with experience 100 more than the level's need. Read from MAIN.EXE, 23 Dec. */
 const ct=E.indexOf(Buffer.from([0xff,0xff,18,12,11,14,19]))+2;
 const RACES=['none','monster','human','elf','faerkin','jurak','rapacian','goreaux','dwarf','ferran','troll','golem'];
 const SKO=['fencing','sword','axe_mace','bow','shield','martial_arts','pole_arm','knife','firearms','stealth','acrobatics','pick_pockets','lock_picking','fast_talk','see_secrets','merchant','xenology','cast_spells'];
 const sk=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[SKO[(k-0xc0)/2],v]));
 const EXP=[500,1000,1500,2500,4000,6500,10500,17000,27500],need=n=>n<9?EXP[n]:EXP[8]+(n-8)*15000;
 const JOIN=[
  ['Theros',9,1,{0xc2:62,0xc4:45,0xc8:28,0xc6:21,0xe0:15,0xde:12},59,33,48,5,3],
  ['Bert',10,1,{0xc4:71,0xca:43,0xe0:11},64,17,53,4,2],
  ['Bert',10,1,{0xc4:71,0xca:43,0xe0:11},64,17,53,4,2],
  ['Selene',3,2,{0xca:73,0xce:160,0xd2:100,0xe2:117,0xe0:24,0xdc:19},96,123,56,12,10],
  ['Prototype 17',11,1,{0xc4:180},210,0,54,15,13],
  ['Prototype 17 Omega',11,1,{0xd0:350,0xc6:350,0xca:300,0xe2:175},400,250,55,30,28],
  ['Drazil',6,1,{0xc2:120,0xcc:300,0xde:75,0xdc:60,0xd2:45,0xc8:90,0xc4:90},301,0,50,20,18],
  ['Arghaan',8,1,{0xc4:350,0xdc:90,0xd0:110,0xde:35,0xc2:100},289,0,52,20,18],
  ['Tophet',2,1,{0xc2:380,0xc8:182,0xd2:100,0xe0:151,0xc6:187},247,0,51,28,26],
  ['Ashak',5,1,{0xc4:580,0xc2:276,0xc8:189,0xe2:347,0xca:291},506,385,49,35,33]];
 const comp=JOIN.map(([name,race,sex,skills,hp,mp,portrait,level,ei],i)=>{const st=[...E.slice(ct+i*5,ct+i*5+5)];const it=[];
  for(let k=0;k<6;k++){const v=u16(E,ct+50+i*12+k*2);if(v!==0xffff)it.push(items.get(v)||v);}
  return {id:slug(name)+(i===2?'_2':''),name,number:i+1,race:RACES[race],gender:sex===2?'f':'m',portrait,str:st[0],dex:st[1],int:st[2],will:st[3],hlt:st[4],
   skills:sk(skills),spells:[],items:it,hp,maxhp:hp,mp,maxmp:mp,level,exp:need(ei)+100};});
 save('party.yaml','the starting party and companions','Default party: statistics and starting items from MAIN.EXE; portraits matched against the original.\nCompanions: people who can join (script event 83 uses their number), as the program\'s join routine makes them.',
  list('party',party)+'\n'+list('companions',comp));}

/* ---------- music: MAIN.EXE keeps three CD tracks for each map (explore, explore again, fight), found by its values ---------- */
{const at=E.indexOf(Buffer.from([2,3,16,2,3,16,8,9,22]));const maps=['GRAYMT_1','TROLLCAV','KEEP1','KEEP2','KEEP3','BOWELS1','BOWELS2','MINES1','MINES2','MINES3','CITY1','CITY2','CAVES1','CAVES2','CAVES3','CATACOMB','SEWERS','RADIANT1','RADIANT2','RADIANT3','RADIANT4','CAVES3X'];
 const rows=maps.map((m,i)=>({map:m,explore:E[at+i*3],explore_next:E[at+i*3+1],fight:E[at+i*3+2]}));
 save('music.yaml','music','CD tracks (MUSIC/TrackNN.ogg in the GOG version) for each map, read from MAIN.EXE: explore plays first, then explore_next, in turn; fight plays during combat.',list('music',rows));}
