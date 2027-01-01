// Star Trail event script: the Orcs' stronghold in the Blood Peaks, third level (map BLUT3): the great hall, the
// smithy, the shrine of Gravesh and the Orcs' war flag.
// Decoded from the game's own program (STAR.EXE): the handler the dungeon handler table names for BLUT3 (see
// FORMATS.md, "Story events in the program"). Texts by line number only (B3 = BLUT3.LTX). Squares are the clue book's
// names (32 squares high). Where we could not read the program exactly: OUR READING.
(function(root){
const B3=n=>'BLUT3.LTX#'+n,YES='ALL_SECT.LTX#1',NO='ALL_SECT.LTX#2',B1=n=>'BLUT1.LTX#'+n;
const yesNo=(q,yes,fill,no)=>({ask:q,fill,options:[{text:YES,do:yes},{text:NO,do:no||[]}]});
const sq=(c,r)=>String.fromCharCode(65+c)+(31-r);
const once=(flag,steps,after)=>({if:flag,do:after||[],else:[{set:flag},...steps]});

const alarm=[{count:'blut alarm',by:1},{ifCount:'blut alarm',atLeast:3,do:[once('blut alert',[{say:B1(10)}])]}];
const sneak=mod=>[{pick:'worst:Stealth'},{test:'Stealth',mod,fail:alarm}];

// ---- the portals of the great hall (M10, E10): looking in is a Stealth test of the party; if it fails, someone was
// heard, and one time in twenty the hall comes out: a big fight with Orcs (MONSTER.DAT 27 and 72).
const hall=[{say:B3(50)},{pick:'worst:Stealth'},{test:'Stealth',mod:0,fail:[{say:B3(51),fill:['name']},{wait:10},
  {chance:20,do:[{say:B3(53)},{set:'blut alert'},{fight:{like:'TRAP1',monsters:[[27,5],[72,3],[27,3]]}}],else:[{say:B3(52)}]}]}];

// ---- the box with the copper scales: the mummified hand burns whoever takes it (1..10); the copper disk is safe
// and once it is gone the box holds the hand alone
const box=[{if:'blut3 copper disk',do:[{ask:B3(89),options:[{text:B3(22),do:[{pick:'chooser'},{say:B3(24),fill:['name','he']},{hurt:'1d10'}]},{text:NO,do:[]}]}],else:[{ask:B3(21),options:[{text:B3(22),do:[{pick:'chooser'},{say:B3(24),fill:['name','he']},{hurt:'1d10'}]},
  {text:B3(23),do:[{set:'blut3 copper disk'},{say:B3(25)},{give:'copper disk'}]}]}]}];

// ---- the shrine of Gravesh: take the mace (angers the Dwarves' god by 50) or smash the idol. A hero who knows the
// gods' rites (Ritual +4) remembers what the cult is about.
const shrine=[{if:'blut3 shrine',do:[],else:[{pick:'best:Ritual'},{test:'Ritual',mod:4,pass:[{say:[B3(5),B3(10)]}],fail:[{say:B3(5)}]},
  {ask:B3(0),options:[{text:B3(6),do:[{say:B3(8)},{give:'#298'},{count:'pit favour',by:-50},{set:'blut3 shrine'}]},
    {text:B3(7),do:[{say:B3(9)},{set:'blut3 shrine'}]}]}]}];

const step=(squares,steps)=>({at:squares,on:'step',once:false,do:steps});
const face=(squares,steps)=>({at:squares,on:'face',once:false,do:steps});
const script={map:'BLUT3',height:32,start:[],events:[
  // guard rooms (party Stealth)
  step([sq(28,17),sq(21,24),sq(16,27),sq(2,17),sq(15,15),sq(15,16),sq(15,19)],sneak(0)),
  step([sq(7,10),sq(9,10),sq(7,24)],sneak(-2)),
  step([sq(19,8)],sneak(2)),step([sq(24,3),sq(2,15)],sneak(2)),
  step([sq(15,14),sq(25,5)],sneak(3)),step([sq(16,25)],sneak(1)),
  step([sq(10,21),sq(6,21),sq(10,13),sq(6,13)],sneak(6)),
  step([sq(6,22),sq(7,22),sq(9,22),sq(10,22),sq(6,12),sq(7,12),sq(9,12),sq(10,12)],sneak(3)),
  step([sq(8,22),sq(8,12)],sneak(0)),
  step([sq(12,21),sq(4,21)],hall),
  step([sq(2,19)],[{pick:'random'},{say:B3(78),fill:['name']},{hurt:'1d8+7'}]),
  step([sq(13,6)],[once('blut3 smithy',[{say:B3(0)}])]),
  step([sq(10,2)],[yesNo(B3(11),[{wait:10},{say:B3(12)}])]),
  step([sq(21,3)],[{say:B3(15)}]),
  step([sq(22,2)],[{if:'blut3 hatchet',do:[],else:[yesNo(B3(16),[{give:'war axe'},{set:'blut3 hatchet'}])]}]),
  step([sq(25,7)],[once('blut3 carpets',[{say:B3(26)}])]),
  step([sq(24,27),sq(8,24),sq(24,28),sq(9,24)],[{say:B3(88)}]),
  // objects
  face([sq(26,10)],[{say:B3(29)}]),
  face([sq(24,19)],[once('blut3 whirlweed',[{say:B3(48)},{give:'whirlweed'}],[{say:B3(46)}])]),
  face([sq(6,18)],[once('blut3 brandy',[{say:B3(66)},{give:'brandy bottle'},{give:'sword'}],[{say:B3(46)}])]),
  face([sq(19,28)],[once('blut3 necklace 1',[{say:B3(58)},{give:'gold jewelry'}],[{say:B3(46)}])]),
  face([sq(13,16)],[once('blut3 necklace 2',[{say:B3(58)},{give:'gold jewelry'}],[{say:B3(46)}])]),
  face([sq(20,19)],[{pick:'random'},{say:B3(47),fill:['name']}]),
  face([sq(26,2)],[{say:B3(87)},{move:'[41',map:'BLUT2'}]),
  face([sq(22,14)],[{say:B3(87)},{move:'^31',map:'BLUT2'}]),
  face([sq(21,17)],[{chest:19}]),face([sq(24,17)],[{chest:20}]),face([sq(21,21)],[{chest:21}]),face([sq(17,29)],[{chest:22}]),
  face([sq(13,19)],[{chest:23}]),face([sq(18,20)],[{chest:24}]),face([sq(17,17)],[{chest:25}]),face([sq(15,10)],[{chest:26}]),
  face([sq(3,29)],[{spoil:51}]),face([sq(2,28)],[{chest:27}]),face([sq(18,1)],[{chest:28}]),
  face([sq(29,3)],[{chest:29}]),face([sq(28,6)],[{chest:30}]),face([sq(27,9)],[{chest:31}]),face([sq(9,1)],[{chest:32}]),
  face([sq(24,14)],[{say:B3(44)}]),
  face([sq(18,3)],[{if:'blut3 flag',do:[],else:[yesNo(B3(13),[{say:B3(14)},{set:'blut3 flag'}])]}]),
  // the ramp out: OUR READING: in the program the party leaves the stronghold here
  face([sq(1,16)],[{say:B3(75),fill:['text:'+B3(77)]}]),
  face([sq(12,25)],[{say:B3(59)}]),
  face([sq(8,14),sq(8,20)],[{say:B3(1)}]),
  face([sq(15,1)],[yesNo(B3(3),[{wait:5},{say:B3(4)}])]),
  face([sq(8,16)],[{ask:B3(60),options:[{text:B3(61),do:[{wait:5},{say:B3(63)}]},
    {text:B3(62),do:[{if:'blut3 ate',do:[{say:B3(65)}],else:[{wait:15},{say:B3(64)},{set:'blut3 ate'}]}]}]}]),
  face([sq(27,8)],shrine),
  face([sq(2,14),sq(4,16)],box)
]};
(root.ROA2EVENT_SCRIPTS=root.ROA2EVENT_SCRIPTS||{})[script.map]=script;
if(typeof module!=='undefined'&&module.exports)module.exports=script;
})(typeof window!=='undefined'?window:globalThis);
