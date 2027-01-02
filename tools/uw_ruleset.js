/* Builds rulesets/underworld/<game>/*.yaml from your own copy of Ultima Underworld I or II.
   Usage: node tools/uw_ruleset.js <folder with DATA, CRIT, SOUND and the EXE> uw1|uw2
   Tables come from OBJECTS.DAT, COMOBJ.DAT, CMB.DAT and SKILLS.DAT; names from STRINGS.PAK; spell runes from the manuals;
   what each spell and item does, and the numbers in rules.yaml, are written here. Our own code.
   This made the first version of the files. Version 2 was then corrected by hand against the originals (see the comments in the
   yaml files), so this never writes over a file that is there: give a third argument, an empty folder, to write a fresh set to compare. */
'use strict';
const fs=require('fs'),path=require('path'),UW=require('../underworld/uw.js');
const [dir,game,to]=process.argv.slice(2);if(!dir||!/^uw[12]$/.test(game||'')){console.error('usage: node tools/uw_ruleset.js <game folder> uw1|uw2');process.exit(1);}
const uw2=game==='uw2',files=new Map();
for(const s of ['DATA','CRIT'])for(const f of fs.readdirSync(path.join(dir,s)))files.set(s+'/'+f.toUpperCase(),new Uint8Array(fs.readFileSync(path.join(dir,s,f))));
{const e=uw2?'UW2.EXE':'UW.EXE';if(fs.existsSync(path.join(dir,e)))files.set(e,new Uint8Array(fs.readFileSync(path.join(dir,e))));}
const G=UW.openGame(files,uw2),out=to?path.resolve(to):path.join(__dirname,'../rulesets/underworld',game);fs.mkdirSync(out,{recursive:true});
const title=uw2?'Ultima Underworld II':'Ultima Underworld';
const q=v=>Array.isArray(v)?'['+v.map(q).join(', ')+']':v&&typeof v==='object'?'{'+Object.entries(v).map(([k,x])=>k+': '+q(x)).join(', ')+'}':typeof v==='string'?JSON.stringify(v):String(v);
const list=(name,rows)=>name+':\n'+rows.map(r=>Object.entries(r).filter(([,v])=>v!==undefined).map(([k,v],i)=>(i?'    ':'  - ')+k+': '+q(v)).join('\n')).join('\n')+'\n';
const save=(file,what,notes,body)=>{if(fs.existsSync(path.join(out,file))){console.log(file,'is there already: left alone');return;}fs.writeFileSync(path.join(out,file),`# ${title}, vanilla ruleset: ${what}\n${notes.split('\n').map(l=>'# '+l).join('\n')}\n# Mods override any entry by its id, or add new ones.\nformat: "rabblings-ruleset"\nversion: 1\ngame: "${game}"\n\n${body}`);console.log(file,'written');};
const nice=i=>G.text.get(4,i).split('&')[0].replace(/^[a-zA-Z]*_/,'').trim();
const used=new Set(),ids=[];for(let i=0;i<464;i++){const n=nice(i);if(!n){ids.push(null);continue;}let s=n.toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');if(used.has(s))s+='_'+i;used.add(s);ids.push(s);}

/* what happens when the player uses a thing (the engine knows these words; see rulesets/underworld/README.md) */
const USE={};const u=(w,...n)=>n.forEach(i=>{USE[i]=w;});
u('container',...Array.from({length:14},(_,i)=>128+i),142,349,350,347);u('rune_bag',143);u('light',144,145,146,147,148,149,150,151);u('wand',152,153,154,155);
u('eat',...Array.from({length:8},(_,i)=>176+i));u('read',...Array.from({length:16},(_,i)=>304+i).filter(i=>i!==(uw2?314:315)&&!(uw2&&i>=315)));u('map',uw2?314:315);
u('rune',...Array.from({length:24},(_,i)=>232+i));u('lockpick',257);u('key',...Array.from({length:14},(_,i)=>i===0?(uw2?258:256):257+i).filter(i=>i!==257));
u('door',...Array.from({length:16},(_,i)=>320+i));u('switch',353,354,...Array.from({length:16},(_,i)=>368+i));u('shrine',343);u('bedroll',289);u('fishing_pole',299);u('instrument',291,292);u('leeches',293);u('oil',301);u('anvil',215);u('rock_hammer',296);u('pole',216);u('fountain',457,302);
if(!uw2){u('plant',290);u('silver_tree',458);}
if(uw2){u('key_gem',280,281,282,283,284,285,286,287);u('eat',184,185,186,190,191,192,217);u('drink',187,188,189);u('potion',225,226,227,228,229,230,231);u('bed',359);u('portal_gem',360);u('moonstone',294);}
else{u('eat',184,185,192,206,207,212,217,283);u('drink',186,189,190);u('potion',187,188);u('spike',295);u('moonstone',294);u('drink',191);}
const c=G.com;
save('objects.yaml','every kind of object','num: the number the maps use. mass is in tenths of a stone; height and radius in map units (a square is 8 wide, 32 high units make one square).\nuse: what happens when the player uses it.',
 list('objects',ids.map((id,i)=>id&&{id,num:i,name:nice(i),plural:G.text.get(4,i).includes('&')?G.text.get(4,i).split('&')[1].trim():undefined,mass:c[i].mass,height:c[i].height,radius:c[i].radius,take:!!c[i].take,container:c[i].container?true:undefined,value:c[i].value,owned:c[i].own?true:undefined,quality_class:c[i].qclass,quality_type:c[i].qtype,shows_quality:c[i].look?true:undefined,use:USE[i],
  nutrition:i>=176&&i<192?(G.obj.food[i-176]>127?G.obj.food[i-176]-256:G.obj.food[i-176]):undefined}).filter(Boolean)));
const O=G.obj,SK={3:'sword',4:'axe',5:'mace',6:'unarmed'};
save('equipment.yaml','weapons, armour, lights and containers','slash, bash, stab: damage of each blow. charge_min, charge_max, charge_speed: how the blow builds up while held.\nslot: body legs hands feet head finger shield. protection is taken off each blow that lands there.',
 list('weapons',O.melee.map((m,i)=>({id:ids[i],skill:SK[m.skill],slash:m.slash,bash:m.bash,stab:m.stab,charge_min:m.min,charge_max:m.max,charge_speed:m.speed,durability:m.durability})))+'\n'+
 list('missile_weapons',[24,25,26,31].map(i=>ids[i]&&nice(i)?{id:ids[i],ammo:ids[O.ranged[i-16].ammo]||ids[16],damage:{24:6,25:10,26:14,31:16}[i]}:null).filter(Boolean))+'\n'+
 list('armour',O.armour.map((a,i)=>ids[32+i]&&{id:ids[32+i],slot:{1:'body',3:'legs',4:'hands',5:'feet',8:'head',9:'finger'}[a.slot]||'shield',protection:a.protection,durability:a.durability}).filter(Boolean))+'\n'+
 list('lights',[144,145,146,147].map((n,k)=>({id:ids[n],lit:ids[n+4],brightness:O.lights[k+4].brightness,minutes:O.lights[k+4].duration*10})))+'\n'+
 list('containers',O.containers.map((k,i)=>({id:ids[128+i],capacity:k.capacity,accepts:{0:'runes',1:'arrows',2:'scrolls',3:'food',4:'keys'}[k.accepts]||'any'})))+'\n'+
 list('combine',G.combine.filter(k=>ids[k.a]&&ids[k.b]&&ids[k.make]).map(k=>({a:ids[k.a],b:ids[k.b],makes:ids[k.make],uses_a:!!k.useA,uses_b:!!k.useB}))));
const cat={0:'ethereal',1:'humanoid',2:'flying',3:'swimming',4:'creeping',5:'crawling',0x11:'golem',0x51:'human'};
const REM=uw2?{2:219+1,4:219,6:220,8:221,10:222,12:223,14:223}:{2:217,4:218,6:219,8:220,10:221,12:222,14:223};
save('creatures.yaml','creatures','num: the number the maps use. attacks: to_hit, damage and chance (out of 100) of each kind of blow. speed is the walking speed, 0 to 12.\nremains: what is left behind. race: creatures of one race stand together when one is attacked.',
 list('creatures',O.critters.map((m,i)=>ids[64+i]&&m.hp?{id:ids[64+i],num:64+i,name:nice(64+i),level:m.level,hit_points:m.hp,strength:m.strength,dexterity:m.dexterity,intelligence:m.intelligence,armour:m.level?m.armour.map(a=>a===255?m.level:a):[0,0,0],defence:m.defence,to_hit:m.equip,attacks:m.attacks.filter(a=>a.chance).map(a=>({to_hit:a.hit,damage:a.damage,chance:a.chance})),speed:m.speed,poison:m.poison,kind:cat[m.category]||'ethereal',race:m.race,experience:m.exp,remains:REM[m.remains]?ids[REM[m.remains]]:undefined}:null).filter(Boolean)));

/* spells: runes and circle from the manuals; "does" is one of the engine's effects */
const N=(id,name,runes,circle,does,o)=>Object.assign({id,name,runes,circle,does},o||{});
const S1=[N('create_food','Create Food','IMY',1,'create',{makes:['piece_of_meat','loaf_of_bread','piece_of_cheese','apple']}),N('light','Light','IL',1,'light',{power:4,seconds:480}),N('magic_arrow','Magic Arrow','OJ',1,'missile',{power:8,picture:'magic'}),N('resist_blows','Resist Blows','BIS',1,'armour',{power:2,seconds:240}),N('stealth','Stealth','SH',1,'stealth',{power:1,seconds:240}),
 N('cause_fear','Cause Fear','QC',2,'fear',{seconds:20}),N('detect_monster','Detect Monster','WM',2,'detect'),N('lesser_heal','Lesser Heal','IBM',2,'heal',{power:8}),N('rune_of_warding','Rune of Warding','IJ',2,'ward'),N('slow_fall','Slow Fall','RDP',2,'slow_fall',{seconds:180}),
 N('conceal','Conceal','BSL',3,'stealth',{power:2,seconds:180}),N('lightning','Electrical Bolt','OG',3,'missile',{power:16,picture:'lightning'}),N('night_vision','Night Vision','QL',3,'light',{power:5,seconds:480}),N('speed','Speed','RTP',3,'speed',{seconds:120}),N('strengthen_door','Strengthen Door','SJ',3,'spike_door'),
 N('heal','Heal','IM',4,'heal',{power:20}),N('levitate','Levitate','HP',4,'levitate',{seconds:120}),N('poison','Poison','NM',4,'poison',{power:8}),N('remove_trap','Remove Trap','AJ',4,'remove_trap'),N('resist_fire','Flameproof','SF',4,'fireproof',{seconds:240}),
 N('cure_poison','Cure Poison','AN',5,'cure_poison'),N('fireball','Fireball','PF',5,'missile',{power:24,burst:1.5,picture:'fire'}),N('missile_protection','Missile Protection','GSP',5,'missile_shield',{seconds:240}),N('name_enchantment','Name Enchantment','OWY',5,'identify'),N('open','Open','EY',5,'open'),
 N('daylight','Daylight','VIL',6,'light',{power:6,seconds:900}),N('gate_travel','Gate Travel','VRP',6,'gate'),N('greater_heal','Greater Heal','VIM',6,'heal',{power:255}),N('paralyze','Paralyze','AEP',6,'paralyse',{seconds:15}),N('telekinesis','Telekinesis','OPY',6,'telekinesis',{seconds:120}),
 N('ally','Ally','IMR',7,'charm',{seconds:120}),N('confusion','Confusion','VAW',7,'confuse',{seconds:30}),N('fly','Fly','VHP',7,'fly',{seconds:180}),N('invisibility','Invisibility','VSL',7,'stealth',{power:4,seconds:180}),N('reveal','Reveal','OAQ',7,'reveal'),
 N('flame_wind','Flame Wind','FH',8,'wind',{power:30,picture:'fire'}),N('freeze_time','Freeze Time','AT',8,'freeze_time',{seconds:20}),N('iron_flesh','Iron Flesh','IVS',8,'armour',{power:8,seconds:300}),N('roaming_sight','Roaming Sight','OPW',8,'map_area',{power:20}),N('tremor','Tremor','VPY',8,'wind',{power:14,picture:'rock'}),
 N('leap','Leap','UP',2,'leap',{seconds:120,hidden:true}),N('curse','Curse','AS',1,'curse',{hidden:true}),N('thick_skin','Thick Skin','IS',4,'armour',{power:4,seconds:240,hidden:true}),N('water_walk','Water Walk','YP',4,'water_walk',{seconds:180,hidden:true}),N('smite_undead','Smite Undead','ACM',5,'smite_undead',{power:60,hidden:true}),N('sheet_lightning','Sheet Lightning','VOG',6,'wind',{power:22,picture:'lightning',hidden:true}),N('summon_monster','Summon Monster','KM',6,'summon',{hidden:true}),N('armageddon','Armageddon','VKC',8,'armageddon',{hidden:true})];
const S2=[N('bounce','Bouncing','UDP',1,'slow_fall',{seconds:120,hidden:true}),N('create_food','Create Food','IMY',1,'create',{makes:['piece_of_meat','loaf_of_bread','piece_of_cheese','apple']}),N('detect_trap','Detect Trap','WJ',1,'detect_trap'),N('light','Light','IL',1,'light',{power:4,seconds:480}),N('locate','Locate','BWE',1,'locate',{hidden:true}),N('luck','Luck','BOI',1,'luck',{seconds:240}),N('magic_arrow','Magic Arrow','OJ',1,'missile',{power:8,picture:'magic'}),N('resist_blows','Resist Blows','BIS',1,'armour',{power:2,seconds:240}),
 N('cause_fear','Cause Fear','QC',2,'fear',{seconds:20}),N('deadly_seeker','Deadly Seeker','OWJ',2,'missile',{power:14,homing:true,picture:'magic'}),N('dispel_hunger','Dispel Hunger','QMY',2,'feed',{power:120,hidden:true}),N('leap','Leaping','UP',2,'leap',{seconds:120}),N('lesser_heal','Lesser Heal','IBM',2,'heal',{power:8}),N('rune_of_flame','Rune of Flame','IFJ',2,'ward',{power:20}),N('slow_fall','Slow Fall','RDP',2,'slow_fall',{seconds:180}),N('valor','Valor','QAC',2,'valor',{power:6,seconds:180,hidden:true}),
 N('bleeding','Bleeding','JM',3,'poison',{power:10}),N('cure_poison','Cure Poison','AN',3,'cure_poison'),N('dispel_rune','Dispel Rune','AJO',3,'remove_trap'),N('lightning','Lightning','OG',3,'missile',{power:16,picture:'lightning'}),N('night_vision','Night Vision','QL',3,'light',{power:5,seconds:480}),N('repel_undead','Repel Undead','AKC',3,'fear',{undead:true,seconds:30,hidden:true}),N('speed','Speed','RTP',3,'speed',{seconds:120}),N('water_walk','Water Walk','YP',3,'water_walk',{seconds:180}),
 N('flameproof','Flameproof','SF',4,'fireproof',{seconds:240}),N('frost','Frost','IAF',4,'wind',{power:14,picture:'ice',hidden:true}),N('heal','Heal','IM',4,'heal',{power:20}),N('missile_protection','Missile Protection','GSP',4,'missile_shield',{seconds:240}),N('poison_weapon','Poison Weapon','NJY',4,'poison_weapon',{power:6,seconds:120}),N('remove_trap','Remove Trap','AJ',4,'remove_trap'),N('study_monster','Study Monster','WM',4,'study'),N('thick_skin','Thick Skin','IS',4,'armour',{power:4,seconds:240,hidden:true}),
 N('fireball','Fireball','PF',5,'missile',{power:24,burst:1.5,picture:'fire'}),N('levitate','Levitate','UHP',5,'levitate',{seconds:120}),N('mending','Mending','RSY',5,'mend',{hidden:true}),N('name_enchantment','Name Enchantment','OWY',5,'identify'),N('open','Open','EY',5,'open'),N('rune_of_stasis','Rune of Stasis','ITJ',5,'paralyse',{seconds:15,hidden:true}),N('smite_undead','Smite Undead','ACM',5,'smite_undead',{power:60}),N('telekinesis','Telekinesis','OPY',5,'telekinesis',{seconds:120}),
 N('charm','Charm','QRW',6,'charm',{seconds:180}),N('daylight','Daylight','VIL',6,'light',{power:6,seconds:900}),N('gate_travel','Gate Travel','VRP',6,'gate'),N('greater_heal','Greater Heal','VIM',6,'heal',{power:255}),N('invisibility','Invisibility','VSL',6,'stealth',{power:4,seconds:180}),N('map_area','Map Area','WE',6,'map_area',{power:12,hidden:true}),N('paralyze','Paralyze','AEP',6,'paralyse',{seconds:15}),N('sheet_lightning','Sheet Lightning','VOG',6,'wind',{power:22,picture:'lightning'}),
 N('enchant_item','Enchantment','VOY',7,'enchant',{hidden:true}),N('mass_confusion','Mass Confusion','VAW',7,'confuse',{seconds:30}),N('portal','Portal','VEY',7,'gate'),N('reveal','Reveal','OAQ',7,'reveal'),N('shockwave','Shockwave','JH',7,'wind',{power:20,picture:'rock'}),N('summon_demon','Summon Demon','KAM',7,'summon',{hidden:true}),N('tremor','Tremor','VPY',7,'wind',{power:14,picture:'rock',hidden:true}),
 N('armageddon','Armageddon','VKC',8,'armageddon',{hidden:true}),N('flame_wind','Flame Wind','FH',8,'wind',{power:30,picture:'fire'}),N('fly','Fly','VHP',8,'fly',{seconds:180}),N('freeze_time','Freeze Time','AT',8,'freeze_time',{seconds:20}),N('iron_flesh','Iron Flesh','IVS',8,'armour',{power:8,seconds:300}),N('restoration','Restoration','VM',8,'restore'),N('roaming_sight','Roaming Sight','OPW',8,'map_area',{power:20}),N('smite_foe','Smite Foe','VJM',8,'missile',{power:120,picture:'magic',hidden:true})];
const X=[N('increase_mana','Increase Mana','',0,'mana',{power:5}),N('mana_boost','Mana Boost','',0,'mana',{power:12}),N('regain_mana','Regain Mana','',0,'mana',{power:25}),N('restore_mana','Restore Mana','',0,'mana',{power:255}),N('enhanced_heal','Enhanced Heal','',0,'heal',{power:35}),N('regeneration','Regeneration','',0,'regen',{seconds:300}),N('mana_regeneration','Mana Regeneration','',0,'mana_regen',{seconds:300}),N('hallucination','Hallucination','',0,'hallucinate',{seconds:60}),N('cursed','Cursed','',0,'curse'),N('poison_resistance','Poison Resistance','',0,'poison_proof',{seconds:240}),N('haste','Haste','',0,'speed',{seconds:120}),N('mass_paralyze','Mass Paralyze','',0,'paralyse',{seconds:15}),N('acid','Acid','',0,'missile',{power:12,picture:'magic'}),N('candlelight','Candlelight','',0,'light',{power:2,seconds:480}),N('magic_lantern','Magic Lantern','',0,'light',{power:4,seconds:480}),N('sunlight','Sunlight','',0,'light',{power:7,seconds:900}),N('burning_match','Burning Match','',0,'light',{power:1,seconds:480})];
const b6=G.text.block(6),S=(uw2?S2:S1).concat(X.filter(x=>!(uw2?S2:S1).some(s=>s.id===x.id))),norm=s=>s.toLowerCase().replace('invisibilty','invisibility').replace(/[^a-z]/g,'');
const alias={leaping:'leap',bounce:'bouncing',haste:uw2?'':'haste',electricalbolt:'lightning'};
for(const s of S){const mine=new Set([norm(s.name),s.id.replace(/_/g,'')]);if(s.id==='leap'){mine.add('leap');mine.add('leaping');}if(s.id==='lightning')mine.add('electricalbolt');if(s.id==='bounce')mine.add('bounce');if(s.id==='confusion')mine.add('massconfusion');s.enchant=b6.map((n,i)=>mine.has(norm(n))?i:-1).filter(i=>i>=0);}
save('spells.yaml','spells','runes: first letters of the rune stones, in order. circle: 1 to 8; costs three mana a circle and needs a level of at least twice the circle, less one.\ndoes: the effect (see rulesets/underworld/README.md); power and seconds set its strength. hidden: not in the manual.\nenchant: numbers of the same spell on enchanted things and in traps.',list('spells',S));
const SKN=['attack','defence','unarmed','sword','axe','mace','missile','mana','lore','casting','traps','search','track','sneak','repair','charm','picklock','acrobat','appraise','swimming'];
const b2=G.text.block(2),CL=['fighter','mage','bard','tinker','druid','paladin','ranger','shepherd'];
save('characters.yaml','classes, skills and mantras','stats: strength, dexterity and intelligence before the dice; spare points are shared out at random.\nskills: one line for each step of making a character. A step with one skill is given; with more, the player picks.\nmantras: chanted at a shrine. A mantra with several skills raises some of them.',
 'skill_roll:            # a skill given when making a character: stat / per + a number from low to high (ours, fitted to rolls in the original)\n  per: '+(uw2?2:5)+'\n  low: '+(uw2?-6:-1)+'\n  high: '+(uw2?3:6)+'\n  again: 2             # picking a skill you already have adds this\n  always: [attack, defence]   # every class starts with these, before any choice (as the original shows)\n\n'+list('classes',G.classes.map((k,i)=>({id:CL[i],name:b2[23+i],strength:k.stats[0],dexterity:k.stats[1],intelligence:k.stats[2],spare:k.stats[3],skills:k.pick.map(p=>p.map(x=>SKN[x]))})))+'\n'+
 list('skills',SKN.map((s,i)=>({id:s,name:b2[31+i],stat:['strength','strength','strength','strength','strength','strength','strength','intelligence','intelligence','intelligence'][i]||'dexterity'})))+'\n'+
 list('mantras',(uw2?[]:SKN.map((s,i)=>({id:b2[51+i].toLowerCase().trim(),skills:[s]}))).concat([{id:'summ ra',skills:SKN.slice(0,7)},{id:'mu ahm',skills:['mana','lore','casting']},{id:'om cah',skills:SKN.slice(10)}])));
save('rules.yaml','the rules of play','These are the numbers to change first when tuning the game. Those marked (ours) are stand-ins of our own until the\ngame\'s exact rule has been read from its program; the rest come from the game or its manual.',
`start:
  level: ${uw2?0:0}            # counted from 0
  square: ${uw2?'[19, 48]':'[32, 2]'}
  facing: 0           # degrees, 0 = north, 90 = east (both games start facing north)
  items: []           # object ids to begin with

movement:             # squares a second; walk, run, back and turn measured in the original under DOSBox
  walk: 1.0           # with the walk key (Shift): you stop at ledges
  run: 3.0            # forward, as the game's own W key does
  back: 0.62
  swim: 1.7           # (ours)
  turn: 2.05          # turns a second, in radians (about 117 degrees)
  jump: 3.1
  gravity: 9.5
  step_up: 0.32       # one height step is 0.25; two need a jump
  eye_height: 0.62
  body_radius: 0.17
  body_height: 0.75
  reach: 2.2

carry:                # what you can carry, in tenths of a stone: base + strength x per (read from the original's saves)
  base: ${uw2?300:0}
  per: ${uw2?13:20}

vitality:
  base: 30            # vitality = base + strength x level / per
  per: 5
mana:
  per: 8              # mana = (mana skill + 1) x intelligence / per

experience: [0, 50, 100, 150, 250, 400, 600, 900, 1300, 1800, 2400, 3200, 4200, 5400, 7000, 9000]   # (ours) points needed for each level

combat:
  roll: 30            # d30 + attack score - defence score: below 16 misses, 29 or more is a telling blow
  hit_from: 16
  crit_from: 29
  crit_damage: 2
  creature_reach: 1.05
  player_reach: 1.35
  notice: 8           # squares
  creature_pause: 1.4 # seconds between a creature's blows (ours)
  creature_tick: 0.155 # first game: seconds per fighting step; a creature in reach swings one step in four and lands it five steps on, about 1.4 s between blows (ours, fitted to the original)
  draw_base: 0.12     # how fast the arm draws back: base + charge_speed / draw_by, in full draws a second (ours)
  draw_by: 26
  spare_strength: 14  # a creature's strength / this is added to its damage; the player's strength / this to his (ours)
  easy_damage: 0.6    # damage taken when playing on Easy (ours)

survival:             # hunger, sleep, healing, poison and swimming follow the program itself (underworld/survive.js)
  hunger_start: 192   # the original's own start
  hunger_max: 255     # nothing more can be eaten past this
  lava_damage: 6      # (ours)

sounds:               # game event: the original's sound effect (its number in SOUND/SOUNDS.DAT); a list picks in turn
  step: [1, 2]        # Step2, two pitches
  swim: 5             # Splash
  land: 15            # Thud
  door: 11            # Door
  door_shut: 12       # Doorslam
  lock: 19            # Click
  locked: 19
  switch: 19
  take: 7             # Clink
  swing: 10           # Whoosh
  miss: 10
  hit: [3, 4]         # Hit
  block: 17           # Klang
  hurt: 6             # Cry
  die: 6
  cast: 16            # Spell
  spell_wait: 21      # spell not ready yet
  spell_fail: 22
  teleport: 20        # Port
  rumble: 18          # Rumble
  bow: 9              # Thwang
  water: 0            # running water nearby
  rat: 14             # Skitter
  bat: 23             # Flutter
  snake: 13           # Slither
  level: null         # (no effect in the original)
  notice: null

music:                # songs from SOUND/ (the AdLib versions, as our synthesiser plays the AdLib instruments)
  title: ${uw2?'"UWA01"':'"AW01"'}
  explore: ${uw2?'["UWA02", "UWA03", "UWA04", "UWA05", "UWA06", "UWA07", "UWA10", "UWA11", "UWA12", "UWA13", "UWA14", "UWA15", "UWA16", "UWA17"]':'["AW02", "AW03", "AW04"]   # Dark Abyss, Descent, Wanderer'}
  combat: ${uw2?'["UWA30", "UWA31"]':'["AW05", "AW06"]      # Battlefield, Combat'}
  injured: ${uw2?'null':'"AW07"'}
  victory: ${uw2?'null':'"AW11"'}
  death: ${uw2?'null':'"AW12"'}
  map: ${uw2?'null':'"AW15"            # Maps & Legends'}

films:                # the original's films, by their file names (CUTS/CSnnn.Nxx); change or drop any of these; write each in quotes, as a number like 012 would be read differently
  title: "011"
  intro: ${uw2?'["000", "001"]':'["000"]'}
  credits: "012"
  ending: ${uw2?'"002"':'"001"'}
  death: "403"${uw2?'\n  dreams: ["030", "031", "032", "033", "034", "035", "036"]   # dreams while you sleep: the first four as the story goes on, the rest by chance':`
  tyball_dies: "002"   # when Tyball falls
  arial_thanks: "003"
  sapling: "402"   # dying with a silver tree planted
  dreams: ["030", "031", "032", "033", "034", "035", "036", "037", "040", "041"]   # Garamon's visits while you sleep: the first four in order, the rest by chance`}

story:                # how the story events play; our choices where the original's exact rule is not known
${uw2?`  gem_returns: true        # dying away from Britannia wakes you by the great blackrock gem (string 361)
  gem_free_choice: false   # true: touching the gem lets you pick any world, lit or not
  timer_tick: 1            # (ours) seconds in one tick of a timer trigger`:`  silver_tree: true        # a planted silver tree brings you back when you die; "once" uses it up, false turns it off`}

world:
  picture_scale: 64   # picture dots to a square
  # how light falls off comes from the game's own SHADES.DAT. To change it, add here
  # shades: [[start, rate, reach, lead], ...] for lights 0 (none) to 7 (sunlight): darkness (0 to 15) is
  # start + rate x (squares away + lead/8) / 10, and nothing shows beyond reach squares. (Checked against the original.)
`);
if(uw2){/* the worlds behind the blackrock gem, in the order of the gem's faces (game strings 76-83, Tomb before Pits), each with the
   square the gem brings you to (from the Underworld Exporter project's source, MIT licence, (c) 2017 Hank Morgan). Britannia comes first: no face of its own. */
 const W=[['castle','Castle of Lord British',0,null],['prison_tower','The Prison Tower',8,[33,32]],['killorn_keep','Killorn Keep',16,[27,34]],['ice_caverns','The Ice Caverns',24,[18,39]],['talorus','Talorus',32,[32,31]],['academy','The Scintillus Academy',40,[4,38]],['tomb','The Tomb of Praecor Loth',48,[32,32]],['pits','The Pits of Carnage',56,[59,20]],['void','The Ethereal Void',68,[33,4]]];
 const at=n=>{const L=G.level(n);let best=null;for(let l=0;l<80;l++){const K=G.level(l);if(!K)continue;for(const o of K.things)if(o.id===385&&o.z-1===n&&(l!==n||!best)){const t=L.tiles[o.owner*64+o.quality];if(t.type)best=[o.quality,o.owner];}}if(!best){const i=L.tiles.findIndex(t=>t.type===1);best=[i&63,i>>6];}return best;};
 fs.appendFileSync(path.join(out,'rules.yaml'),'\n'+list('worlds',W.filter(w=>G.hasLevel(w[2])).map(([id,name,level,sq])=>({id,name,level,square:sq||at(level)}))));
 fs.appendFileSync(path.join(out,'rules.yaml'),`
gem:                  # the great blackrock gem in the castle sewers (level 5)
  # which worlds' faces can carry you, by story clock 1 (x_clock 1 goes up as the story moves on): below each number, these faces (0 = Prison Tower ... 7 = Ethereal Void)
  open_by_clock: [[4, [0]], [8, [0, 1, 2]], [13, [0, 1, 2, 3, 4, 6]], [999, [0, 1, 2, 3, 4, 5, 6, 7]]]
  # the stepping stones round the gem (trap 55): the spot inside the square -> the face used when variable 6 is 0, and when it is not
  pads: [[[2, 7], [5, 6]], [[7, 3], [4, 6]], [[5, 6], [0, 0]], [[7, 4], [1, 2]], [[6, 0], [3, 4]], [[1, 6], [5, 7]]]
`);}
const H={door_frame:['#5a4636','#46352a','#31241c'],bridge:['#6a4c30','#4e3620'],bench:['#6d4a2c','#543820','#3c2816'],small_boulder:['#6f6c68'],medium_boulder:['#6f6c68'],large_boulder:['#6f6c68'],arrow:['#7a5a38'],beam:['#5e4028'],pillar:['#8a8a8a'],shrine:['#c0b060','#907c38','#5c4c20'],gravestone:['#8c8c90','#606064'],moongate:['#4060ff'],table:['#6d4a2c','#543820','#3c2816'],chest:['#7a5230','#b89040','#3c2816'],nightstand:['#6d4a2c','#543820'],barrel:['#7a5230','#5a5a60','#3c2816'],chair:['#6d4a2c','#543820','#3c2816'],bed:['#6d4a2c','#7a2430','#d8d0c0'],blackrock_gem:['#1c1c2c','#30304c','#4c4c70'],shelf:['#6d4a2c','#543820'],painting:['#b89040','#6d4a2c']};
const M=[['bridge',356,2,'tmobj',30],['bench',336,3],['small_boulder',342,5],['medium_boulder',341,6],['large_boulder',339,7],['large_boulder_b',340,7],['arrow',337,8],['bolt',338,8],['beam',345,9],['pillar',352,10,'tmobj',0],['shrine',343,11],['gravestone',357,19,'tmobj',28],['moongate',346,23],['table',344,24,'tmobj',32],['chest',349,25],['nightstand',350,26],['barrel',347,27],['chair',348,28,'tmobj',38]].concat(uw2?[['painting',355,13,'tmobj',42],['bed',359,29],['blackrock_gem',360,30],['shelf',361,31,'tmobj',36]]:[]);
save('models.yaml','3D models','model: which shape inside the game\'s program to draw. colours: the game\'s own colours for the plain faces (read from its program); each face picks one by number.\npicture: a picture file and number for the faces that carry one (pillars, bridges and stones add their own number).',
 list('models',M.map(([id,num,m,pic,n])=>{const pc=(G.models[m]&&G.models[m].colours||[]).filter(c=>c>0),pal=G.pals[0],hex=c=>'#'+[0,1,2].map(k=>pal[c*3+k].toString(16).padStart(2,'0')).join('');return {id,num,model:m,colours:pc.length?pc.map(hex):(H[id]||H[id.replace('_b','')]||H.arrow),picture:pic?[pic,n]:undefined};})));
