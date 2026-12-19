// Star Trail event script: the swamp (map NATURE): herbs, the bodies in the water, snakes, the witch's houses and
// the burnt tower, and the creatures that live there.
// Decoded from the game's own program (STAR.EXE): the handler the dungeon handler table names for NATURE (see
// FORMATS.md, "Story events in the program"). Texts by line number only (N = NATURE.LTX). Squares are the clue
// book's names (48 x 40 map). Where we could not read the program exactly: OUR READING.
(function(root){
const N=n=>'NATURE.LTX#'+n,YES='ALL_SECT.LTX#1',NO='ALL_SECT.LTX#2';
const yesNo=(q,yes,fill,no)=>({ask:q,fill,options:[{text:YES,do:yes},{text:NO,do:no||[]}]});
const sq=(c,r)=>String.fromCharCode(65+c)+(39-r);
const once=(flag,steps,after)=>({if:flag,do:after||[],else:[{set:flag},...steps]});
// a group of creatures, once per spot. OUR READING: where the program rolls the number (1d6, 1d4...) the lab rolls it
// once as written here.
const lurk=(flag,monsters)=>[once(flag,[{fight:{like:'TRAP1',monsters}}])];

// herbs: the hero best at Herb Lore (+5 for the belmart) finds them
const herb=(flag,line,item,count,mod)=>[once(flag,[{pick:'best:Herb Lore'},{test:'Herb Lore',mod:mod||0,pass:[{say:N(line),fill:['name']},{give:item,count}],
  fail:[{unset:flag}]}])];

// kvill adders in the water (four places, once each): one in seven; Perception +3 sees it in time, otherwise the hero
// is bitten (1..4; OUR READING: the program may also poison, not done here)
const snake=flag=>[once(flag,[{chance:7,do:[{pick:'random'},{test:'Perception',mod:3,pass:[{say:N(4),fill:['name']}],
  fail:[{say:N(5),fill:['name']},{hurt:'1d4'}]}],else:[{unset:flag}]}])];

// the twenty heather plants by the water: look, pull one out (the number the player picks; one of them is special)
const heather=[{ask:N(9),options:[{text:N(10),do:[{say:N(15)}]},
  {text:N(11),do:[{number:N(13),max:20,default:1},{say:N(15)},{has:'swamp rantzy',do:[{say:N(16)}]}]},{text:N(12),do:[]}]}];

// a body in the muddy water: one in two, the hero with the most necrophobia is shaken (1..6)
const body=[{pick:'random'},{say:N(2),fill:['name']},{chance:2,do:[{pick:'best:necrophobia'},{say:N(3),fill:['name']},{hurt:'1d6'}]}];

// the ways out of the swamp: each edge leads back onto the roads at its own road point (the program's table: 44, 45,
// 97, 119, 132, 133, 134). Staying, the party turns round.
const leave=point=>[yesNo(N(21),[{set:'swamp left'},{road:point}],null,[{turn:2}])];
const EXITS=[[41,31,44],[0,6,45],[47,6,97],[35,0,119],[24,31,132],[3,31,133],[0,16,134]];

// ---- the Lizard Men's village and the crone's cabin (SWAMP.TLK, two partners; the program's actions are in stub 177) ----
// Partner 0 are the Lizard Men of the village at P23: on the first visit the chief speaks (text 7 of NATURE.LTX first),
// and the talk ends for good once the party has sworn to leave them in peace (DS:0xd54) or insulted them (DS:0xd53).
// Once the egg-eating monster in the middle of the swamp is dead (DS:0xd55) they wait for the party with their thanks.
const LIZARDS={0:[{if:'swamp lizards sworn',do:[{next:255}],else:[{if:'swamp lizards angered',do:[{next:255}],
    else:[{if:'swamp monster dead',do:[{next:8}],else:[{next:1}]}]}]}],
  2:[{set:'swamp lizards sworn'}],4:[{set:'swamp lizards angered'}],
  // their thanks: the program plays a resource we do not read and half an hour passes. OUR READING: the text alone.
  9:[{wait:30}]};
// Partner 1 is the crone in the cabin at B12. She only talks once Master Eolan has sent the party into the swamp; she
// asks for the sorcerer's crystal ball (DS:0xd56), and brings it back she turns on the party (FIGHT.LST HEXE_FIGHT).
const CRONE={0:[{if:'swamp witch dead',do:[{next:255}],else:[{ifCount:'lowangen eolan',atLeast:2,do:[
      {if:'swamp witch asked',do:[{has:'crystal ball',do:[{next:8}],else:[{next:7}]}],else:[{next:1}]}],else:[{next:7}]}]}],
  6:[{set:'swamp witch asked'}],7:[{say:'SWAMP.TLK#24'}],
  9:[{fight:'HEXE_FIGHT'},{set:'swamp witch dead'}]};

const step=(squares,steps)=>({at:squares,on:'step',once:false,do:steps});
const face=(squares,steps)=>({at:squares,on:'face',once:false,do:steps});
const script={map:'NATURE',height:40,start:[],events:[
  step([sq(40,29)],[once('swamp bridge 1',[{cell:sq(41,30),model:4}])]),
  step([sq(39,28)],[once('swamp bridge 2',[{cell:sq(41,29),model:4}])]),
  step([sq(45,29)],herb('swamp loneberry',0,'four-leaf loneberry',5)),
  step([sq(20,9)],herb('swamp belmart',1,'belmart leaf',1,5)),
  step([sq(2,15)],[once('swamp gulmond',[{say:N(6)},{give:'gulmond leaf'}])]),
  step([sq(12,25)],snake('swamp snake 1')),step([sq(24,23)],snake('swamp snake 2')),
  step([sq(33,26)],snake('swamp snake 3')),step([sq(36,25)],snake('swamp snake 4')),
  // the Lizard Men's village: the chief's welcome and their talk, then their thanks once the monster is dead
  step([sq(15,16)],[{if:'swamp village',do:[{if:'swamp monster dead',do:[once('swamp village thanks',[{talk:'SWAMP.TLK',partner:0}])]}],
    else:[{set:'swamp village'},{say:N(7)},{talk:'SWAMP.TLK',partner:0}]}]),
  // the egg-eating monster in the middle of the swamp, once the village has asked for help
  step([sq(28,17),sq(28,16)],[{if:'swamp village',do:[{if:'swamp monster dead',do:[],else:[{fight:{like:'TRAP1',monsters:[[114,1]]}},{set:'swamp monster dead'}]}]}]),
  // the rantzes on the way to Agdan, while Master Eolan's errand is running (three of them; FIGHT.LST SUMPF12)
  step([sq(29,8),sq(30,8)],[{ifCount:'lowangen eolan',atLeast:2,do:[once('swamp rantz fight',[{fight:{like:'SUMPF12',monsters:[[81,3]]}}])]}]),
  step([sq(1,29)],[once('swamp garden',[{pick:'best:Herb Lore'},{say:N(8),fill:['name']},{spoil:3}])]),
  step([sq(11,30)],[once('swamp cart',[{say:N(17)},{spoil:2}])]),
  step([sq(1,22)],[once('swamp path',[{pick:'best:Perception'},{test:'Perception',mod:5,pass:[{say:N(18),fill:['name']},{cell:sq(1,23),model:2},{wait:60}],
    fail:[{unset:'swamp path'}]}])]),
  step([sq(11,4)],heather),
  // creatures
  step([sq(39,27)],lurk('swamp rantzy 1',[[81,2]])),step([sq(20,19)],lurk('swamp rantzy 2',[[81,2]])),
  step([sq(39,1)],lurk('swamp rantzy 3',[[81,2]])),step([sq(4,5)],lurk('swamp rantzy 4',[[81,2]])),
  step([sq(14,22)],lurk('swamp rantzy 5',[[81,2]])),
  step([sq(1,9)],lurk('swamp goblins 1',[[25,3]])),step([sq(4,13)],lurk('swamp goblins 2',[[25,3]])),
  step([sq(18,25)],lurk('swamp zombies 1',[[16,3]])),step([sq(9,25)],lurk('swamp zombies 2',[[16,3]])),
  step([sq(45,14)],lurk('swamp zombies 3',[[115,2]])),
  step([sq(32,12)],lurk('swamp orcs 1',[[27,3]])),step([sq(4,19)],lurk('swamp orcs 2',[[27,2]])),step([sq(6,1)],lurk('swamp orcs 3',[[27,2]])),
  step([sq(37,16)],lurk('swamp orcs 4',[[72,2]])),
  step([sq(20,2)],lurk('swamp goblins 3',[[25,3],[27,2]])),step([sq(28,2)],lurk('swamp mixed',[[16,3],[27,2]])),
  // objects
  face([sq(46,2),sq(32,21),sq(10,30)],body),
  face([sq(43,28)],[{chest:7}]),
  face([sq(42,23)],[{fight:{like:'TRAP1',monsters:[[115,2]]}}]),
  face([sq(1,27)],[{talk:'SWAMP.TLK',partner:1}]),
  // the sorcerer's tower: only once the crone has asked for his crystal ball does the door give way, and then to the
  // sorcerer himself - battle 0x495, which is no FIGHT.LST row either: the program (stub 14) puts one creature of
  // MONSTER.DAT row 99, a Combat Magician, on a field of its own. OUR READING: the lab fights him on a borrowed field.
  face([sq(41,7)],[{if:'swamp witch asked',do:[{if:'swamp tower burnt',do:[{say:N(20)}],
    else:[{fight:{like:'TRAP1',monsters:[[99,1]]}},{set:'swamp tower burnt'}]}],else:[{say:N(23)}]}]),
  ...EXITS.map(([c,r,p])=>face([sq(c,r)],leave(p)))
],talks:{'SWAMP.TLK':{0:LIZARDS,1:CRONE}}};
(root.ROA2EVENT_SCRIPTS=root.ROA2EVENT_SCRIPTS||{})[script.map]=script;
if(typeof module!=='undefined'&&module.exports)module.exports=script;
})(typeof window!=='undefined'?window:globalThis);
