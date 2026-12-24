// Star Trail event script: the Orcs' stronghold in the Blood Peaks, first level (map BLUT1).
// Decoded from the game's own program (STAR.EXE): the handler the dungeon handler table names for BLUT1 and the
// routines it shares with the other two levels (see FORMATS.md, "Story events in the program"). Texts by line number
// only (B1 = BLUT1.LTX). Squares are the clue book's names (the map is 32 squares wide; columns past Z are the
// characters after Z, as in roa2events.js toCell). Where we could not read the program exactly: OUR READING.
(function(root){
const B1=n=>'BLUT1.LTX#'+n,YES='ALL_SECT.LTX#1',NO='ALL_SECT.LTX#2';
const yesNo=(q,yes,fill,no)=>({ask:q,fill,options:[{text:YES,do:yes},{text:NO,do:no||[]}]});
const sq=(c,r)=>String.fromCharCode(65+c)+(31-r);
const once=(flag,steps,after)=>({if:flag,do:after||[],else:[{set:flag},...steps]});

// ---- the alarm. Sneaking past the guard rooms is a Stealth test of the party (the program tests the party as a
// whole; the lab tests the worst sneak); a failure, destroying things or pillaging raises the alarm count. At 3 the
// whole stronghold is on full alert (BLUT1 line 10) and the guard posts are fuller.
const alarm=[{count:'blut alarm',by:1},{ifCount:'blut alarm',atLeast:3,do:[once('blut alert',[{say:B1(10)}])]}];
const sneak=mod=>[{pick:'worst:Stealth'},{test:'Stealth',mod,fail:alarm}];
// The guard posts: Orcs (MONSTER.DAT 2 and 27) in numbers that depend on the alert and the time of day. OUR READING:
// the lab has no clock here and uses the daytime numbers.
const post=(flag,day,alert)=>[{if:flag,do:[],else:[{if:'blut alert',do:[{fight:{like:'TRAP1',monsters:alert}}],
  else:[{fight:{like:'TRAP1',monsters:day}}]},{set:flag}]}];

// ---- traps: the pit traps (Perception +4 by the hero in front sees it; otherwise 2..6 damage to all), the stone
// avalanches (the party's Stealth decides; OUR READING: the damage ranges), the crossbow slits (8..24 to all when
// passing from the north).
const pit=flag=>[once(flag,[{pick:'best:Perception'},{test:'Perception',mod:4,pass:[{say:B1(33)},{say:B1(35),fill:['name','name']}],
  fail:[{say:B1(34)},{hurt:'1d5+1',who:'all'},{wait:30}]}])];
const avalanche=(flag,mod,dmg)=>[once(flag,[{pick:'worst:Stealth'},{test:'Stealth',mod,fail:[{say:B1(37)},{hurt:dmg,who:'all'}]}])];
const slits=[{say:B1(114)},{if:'blut1 from north',do:[{say:B1(115)},{hurt:'1d17+7',who:'all'}]}];

// ---- straw beds: some hide money or things, some only filth.
const straw=(find)=>[{say:B1(1)},...find];
const strawFinds={
  [sq(21,2)]:[once('blut1 straw 1',[{say:B1(3)},{money:110}],[{say:B1(2)}])],
  [sq(13,2)]:[once('blut1 straw 2',[{say:B1(44)},{money:180}],[{say:B1(2)}])],
  [sq(10,8)]:[once('blut1 straw 3',[{say:B1(45)},{give:'Orc sabre'}],[{say:B1(2)}])],
  [sq(11,8)]:[once('blut1 straw 4',[{say:B1(46)},{give:'Orc jewelry'}],[{say:B1(2)}])],
  [sq(15,10)]:[once('blut1 straw 5',[{say:B1(49)},{give:'healing potion'}],[{say:B1(2)}])],
  [sq(16,11)]:[once('blut1 straw 6',[yesNo(B1(71),[{pick:'any'},{say:B1(72),fill:['name']},{give:'sabre'}])],[{say:B1(2)}])],
  [sq(15,7)]:[{pick:'any'},{say:B1(70),fill:['name','his']}],
  [sq(23,2)]:[{pick:'any'},{say:B1(4),fill:['name']}],[sq(16,7)]:[{pick:'any'},{say:B1(4),fill:['name']}],
  [sq(14,26)]:[{pick:'any'},{say:B1(4),fill:['name']}]};

// ---- stores: food, beer, wine and brandy, armour, weapons (SPOIL.DAT lists)
const store=(text,list)=>[yesNo(B1(text),[{spoil:list}])];
const stores={[sq(6,26)]:[11,5],[sq(6,27)]:[11,6],[sq(6,28)]:[11,7],[sq(2,26)]:[12,8],[sq(2,27)]:[12,9],[sq(2,28)]:[12,10],
  [sq(3,29)]:[13,11],[sq(4,29)]:[13,12],[sq(5,29)]:[13,13],[sq(12,13)]:[122,16],[sq(13,13)]:[92,17],[sq(14,13)]:[92,18],[sq(15,13)]:[92,19]};

// ---- the statue of Brazoragh: pillage (the Orc jewelry, once; raises the alarm), destroy (raises the alarm),
// tithe some ducats, or ignore it.
const statue=[{ask:B1(18),options:[
  {text:B1(19),do:[{if:'blut1 statue pillaged',do:[{say:B1(23)}],else:[{set:'blut1 statue pillaged'},...alarm,{give:'Orc jewelry'},{say:B1(24)},
    {ifCount:'blut1 tithe',atLeast:1,do:[{say:B1(124),fill:['count:blut1 tithe']},{money:{var:'blut1 tithe',times:100}},{setCount:'blut1 tithe',to:0}]}]}]},
  {text:B1(20),do:[{if:'blut1 statue broken',do:[{say:B1(25)}],else:[{set:'blut1 statue broken'},...alarm,{say:B1(26)}]}]},
  {text:B1(21),do:[{number:B1(27),max:'money/100',default:0},{count:'blut1 tithe',by:'input'},{money:{var:'input',times:-100}},{wait:5}]},
  {text:B1(22),do:[]}]}];

// ---- water: wells and troughs refresh the party and fill the water skins
const drink=text=>[yesNo(B1(text),[{wait:5},{fillSkins:true},{say:B1(52)}])];

// ---- the war dogs' cage: open it (a fight with four War Hounds, MONSTER.DAT 94) or stab them through the bars
// (one hero is bitten for 1d6+1)
const cage=[{if:'blut1 dogs out',do:[{say:B1(63)}],else:[{if:'blut1 dogs dead',do:[{say:B1(64)}],else:[{ask:B1(60),options:[
  {text:B1(61),do:[{set:'blut1 dogs out'},{fight:{like:'TRAP1',monsters:[[94,4]]}}]},
  {text:B1(62),do:[{set:'blut1 dogs dead'},{wait:5},{say:B1(66)},{chance:2,do:[{pick:'random'},{say:B1(65),fill:['name','his']},{hurt:'1d6+1'}]}]}]}]}]}];

// ---- the hay by the horse boxes: set fire to it (needs a torch, lantern or tinderbox); the smoke drives the party out
const fireUp=[{set:'blut1 hay burning'},{say:B1(83)},{move:sq(24,25)}];
const hay=[{if:'blut1 hay burning',do:[{say:B1(85)}],else:[{ask:B1(78),options:[{text:B1(79),do:[{has:'torch',do:fireUp,else:[{has:'lantern',do:fireUp,
  else:[{has:'tinderbox',do:fireUp,else:[{say:B1(82)}]}]}]}]},{text:B1(80),do:[]},{text:B1(81),do:[]}]}]}];

// ---- the stout barrel (P10) and the Ogres' brew (I5)
const stout=[{if:'blut1 barrel empty',do:[{say:B1(95)}],else:[yesNo(B1(94),[{wait:5},{pick:'any'},{if:'blut1 stout',do:[
  {say:B1(97),fill:['name','he','name','his']},{say:B1(98),fill:['name']},{say:B1(99)},{set:'blut1 barrel empty'}],
  else:[{say:B1(96),fill:['name','his']},{set:'blut1 stout'}]}])]}];
const ogreBrew=[{if:'blut1 brew',do:[{say:B1(111)}],else:[yesNo(B1(94),[{pick:'any'},{say:B1(112),fill:['name','his']},{set:'blut1 brew'}])]}];

// ---- the cauldrons: stew (K8) and fiery goulash (J8)
const cauldron=(text,look,eat)=>[{ask:B1(text),options:[{text:B1(101),do:[{say:B1(look)}]},
  {text:B1(102),do:[{if:'blut1 ate',do:[{say:B1(105)}],else:[{set:'blut1 ate'},{wait:15},{say:B1(eat)}]}]}]}];

// ---- the secret walls (L17, K11): a hero who passes Perception +10 spots a keyhole; the skeleton key or the cast iron
// key opens the wall
const keyhole=cell=>[{if:'blut1 open '+cell,do:[],else:[{pick:'best:Perception'},{test:'Perception',mod:10,pass:[
  {say:B1(119),fill:['name','name']},{has:'skeleton key',do:[{say:B1(121),fill:['name','name']},{set:'blut1 open '+cell},{cell,model:1}],
    else:[{has:'cast iron key',do:[{say:B1(121),fill:['name','name']},{set:'blut1 open '+cell},{cell,model:1}],else:[{say:B1(120)}]}]}]}]}];

// ---- the latrines (W2): one time in ten an Orc comes in; if he is beaten, his body can go down the shaft
const latrine=[once('blut1 latrine',[{say:B1(86)}]),{chance:10,do:[{fight:{like:'TRAP1',monsters:[[27,1]]}},
  {ask:B1(87),options:[{text:B1(88),do:[{say:B1(90)},{move:sq(22,30)}]},{text:B1(89),do:[]}]}]}];

const step=(squares,steps)=>({at:squares,on:'step',once:false,do:steps});
const face=(squares,steps)=>({at:squares,on:'face',once:false,do:steps});
const script={map:'BLUT1',height:32,start:[],events:[
  // guard rooms
  step([sq(27,4),sq(28,4),sq(27,5),sq(28,5)],[...sneak(2),...post('blut1 guard a',[[27,1]],[[27,1]])]),
  step([sq(21,5),sq(11,5),sq(20,27),sq(11,20)],sneak(0)),
  step([sq(4,4),sq(15,5),sq(24,26),sq(24,27),sq(25,25),sq(25,26)],sneak(1)),
  step([sq(18,9),sq(19,23),sq(22,25)],sneak(2)),
  step([sq(14,17)],[...sneak(2),...post('blut1 guard b',[[27,1]],[[27,1]])]),
  step([sq(14,16)],post('blut1 guard b',[[27,1]],[[27,1]])),
  // guard posts
  step([sq(29,2)],post('blut1 post 1',[[120,1]],[[120,4]])),
  step([sq(21,3)],post('blut1 post 2',[[2,2],[27,6]],[[2,6],[27,7]])),
  step([sq(15,3)],post('blut1 post 3',[[2,1],[27,7]],[[2,5],[27,9]])),
  step([sq(4,2)],post('blut1 post 4',[[2,1],[27,4]],[[2,1],[27,9]])),
  step([sq(16,9)],post('blut1 post 5',[[2,2],[27,5]],[[2,5],[27,7]])),
  // traps
  step([sq(7,15)],[{set:'blut1 from north'}]),step([sq(7,17)],[{unset:'blut1 from north'}]),step([sq(7,16)],slits),
  step([sq(19,5)],pit('blut1 pit 1')),step([sq(21,25)],pit('blut1 pit 2')),
  step([sq(3,7),sq(7,9),sq(3,12)],avalanche('blut1 avalanche 1',-5,'1d3+2')),
  step([sq(3,10),sq(6,12)],avalanche('blut1 avalanche 2',-1,'1d4+4')),
  step([sq(24,25)],[{pick:'best:Perception'},{test:'Perception',mod:4,pass:[once('blut1 tripwire',[{say:B1(75),fill:['name']}])],fail:alarm}]),
  // things on the floor and in rooms
  step([sq(9,10)],[{if:'blut1 helmet',do:[],else:[yesNo(B1(17),[{give:'pot helmet'},{set:'blut1 helmet'}])]}]),
  step([sq(26,12)],[yesNo(B1(55),[{spoil:14}])]),
  step([sq(23,15)],[once('blut1 dogs bark',[{say:B1(59)}])]),
  step([sq(24,14)],[yesNo(B1(67),[{wait:10},{say:B1(68)}])]),
  step([sq(26,14)],[{say:B1(69)}]),
  step([sq(23,21)],[{if:'blut1 ogre weapons',do:[],else:[yesNo(B1(73),[{wait:30},{say:B1(74)},{set:'blut1 ogre weapons'},...alarm])]}]),
  step([sq(22,29)],latrine),
  step([sq(16,18)],[yesNo(B1(92),[{spoil:15}])]),
  step([sq(17,23)],[once('blut1 hall',[{say:B1(93)}])]),
  // objects
  ...Object.keys(strawFinds).map(s=>face([s],straw(strawFinds[s]))),
  ...Object.keys(stores).map(s=>face([s],store(...stores[s]))),
  face([sq(29,2)],[{ask:B1(6),options:[{text:B1(7),do:[]},{text:B1(8),do:[once('blut1 weapons broken',[{say:B1(9)},...alarm])]}]}]),
  face([sq(30,28)],hay),face([sq(30,24),sq(30,26),sq(28,30),sq(29,30)],[{say:B1(77)}]),
  face([sq(1,1)],[{say:B1(5)},{move:'U29',map:'BLUT2'}]),
  face([sq(9,18)],[{say:B1(5)},{move:sq(29,18),map:'BLUT2'}]),
  face([sq(5,2)],[{chest:9}]),face([sq(9,4)],[{chest:10}]),face([sq(27,14)],[{chest:11}]),face([sq(5,23)],[{chest:12}]),face([sq(10,13)],[{chest:13}]),
  // the ramps out, back onto the roads. OUR READING: each comes out at the cave the roads lead in by (points 170, 171)
  face([sq(31,4)],[{say:B1(14),fill:['text:'+B1(16)]},{road:170}]),face([sq(31,25)],[{say:B1(14),fill:['text:'+B1(16)]},{road:171}]),
  face([sq(22,7),sq(25,8)],statue),
  face([sq(24,20),sq(16,20),sq(14,24)],[{say:B1(48)}]),face([sq(28,10)],[{say:B1(47)}]),face([sq(26,9)],[{say:B1(50)}]),
  face([sq(23,11)],drink(51)),face([sq(27,25)],drink(76)),face([sq(9,28)],drink(109)),
  face([sq(20,9),sq(24,7)],[yesNo(B1(53),[{say:B1(54)}])]),
  face([sq(19,15)],[{if:'blut1 dagger',do:[{say:B1(58)}],else:[yesNo(B1(56),[{say:B1(57)},{give:'dagger (heavy)'},{set:'blut1 dagger'},{count:'pit favour',by:-50}])]}]),
  face([sq(25,17),sq(26,17)],cage),
  face([sq(15,21)],stout),face([sq(8,26)],ogreBrew),
  face([sq(10,23)],cauldron(100,103,104)),face([sq(9,23)],cauldron(106,107,108)),
  face([sq(11,14)],keyhole(sq(11,14))),face([sq(10,20)],keyhole(sq(10,20)))
]};
(root.ROA2EVENT_SCRIPTS=root.ROA2EVENT_SCRIPTS||{})[script.map]=script;
if(typeof module!=='undefined'&&module.exports)module.exports=script;
})(typeof window!=='undefined'?window:globalThis);
