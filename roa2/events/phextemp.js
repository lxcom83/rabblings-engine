// Star Trail event script: the hidden temple of Phex (map PHEXTEMP): Hensger's trap, the riddle plate, the offering
// bowl, the skeleton guards and the meeting at the statue.
// Decoded from the game's own program (STAR.EXE): the handler the dungeon handler table names for PHEXTEMP, and the
// scene routine it calls at the statue (see FORMATS.md, "Story events in the program"). Texts by line number only
// (P = PHEXTEMP.LTX); the riddle's answers are read from the program's own data (STAR.EXE#ds:...), not stored here.
// Squares are the clue book's names (37 squares high). Where we could not read the program exactly: OUR READING.
(function(root){
const P=n=>'PHEXTEMP.LTX#'+n,YES='ALL_SECT.LTX#1',NO='ALL_SECT.LTX#2';
const yesNo=(q,yes,fill,no)=>({ask:q,fill,options:[{text:YES,do:yes},{text:NO,do:no||[]}]});
const sq=(c,r)=>String.fromCharCode(65+c)+(36-r);
const once=(flag,steps,after)=>({if:flag,do:after||[],else:[{set:flag},...steps]});
const fight=(flag,monsters)=>[once(flag,[{fight:{like:'TRAP1',monsters}}])];

// ---- the scrolls. Taking the first (L18) lowers a trellis and four Skeleton Warriors (MONSTER.DAT 93) come; the
// second (M12) the party is warned about, but takes it anyway.
const scroll1=[{if:'phex scroll 1',do:[],else:[yesNo(P(2),[{give:'recipe for money crapper'},{set:'phex scroll 1'},{pick:'any'},
  {say:P(42),fill:['name']},{say:P(43)},{fight:{like:'TRAP1',monsters:[[93,4]]}},{cell:sq(11,22),model:7}])]}];
const scroll2=[{if:'phex scroll 2',do:[],else:[yesNo(P(47),[{pick:'random'},{say:P(48),fill:['name']},{give:'recipe for magic potion'},
  {set:'phex scroll 2'},{pick:'random'},{say:P(49),fill:['name']},{pick:'random'},{say:P(50),fill:['name']}])]}];

// ---- the pit at C16: Perception +7 by the hero in front; otherwise that hero falls (1..6)
const pit=[once('phex pit',[{pick:'any'},{test:'Perception',mod:7,pass:[{say:P(3),fill:['name','name']}],fail:[{say:P(4),fill:['name']},{hurt:'1d6'}]}])];

// ---- the bolts in the corridor at W25, walking west (until the offering was made): 2..12 to each hero
const bolts=[{if:'phex from east',do:[{if:'phex offered',do:[],else:[{say:P(29)},{hurt:'2d6',who:'all'},
  {ifParty:1,do:[],else:[{say:P(30)}]}]}]}];

// ---- the secret doors: the hero with the best Perception may find each (OUR READING: one test +10 for all of them;
// the program uses +10, +15 or +20 and, for some, needs the riddle or the three fields solved first)
const secret=cell=>[{if:'phex open '+cell,do:[],else:[{pick:'best:Perception'},{test:'Perception',mod:10,
  pass:[{say:P(52),fill:['name']},{set:'phex open '+cell},{cell,model:0},{xp:10}],fail:[{say:P(40),fill:['name']}]}]}];

// ---- the offering bowl: ducats in (50 in all opens the hidden door at R30), or pilfer it (the god throws the party
// about: 2..12 damage to everyone, and they land on \7)
const bowl=[{ask:P(34),options:[
  {text:P(35),do:[{number:P(45),max:'money/100',default:0},{count:'phex offering',by:'input'},{money:{var:'input',times:-100}},
    {ifCount:'phex offering',atLeast:50,do:[once('phex offered',[{pick:'random'},{say:P(39),fill:['name']},{cell:sq(17,6),model:14}])],else:[{say:P(46)}]}]},
  {text:P(36),do:[{pick:'random'},{say:P(37),fill:['name']},{say:P(38)},{hurt:'2d6',who:'all'},{move:sq(27,29),face:'random'}]}]}];

// ---- the riddle plate at Q22. The right answers are read from the program; a wrong one brings four Golems.
const riddle=[{if:'phex riddle',do:[],else:[{riddle:P(53),answerFrom:['STAR.EXE#ds:337e','STAR.EXE#ds:3385','STAR.EXE#ds:338e','STAR.EXE#ds:3394'],tries:1,
  pass:[{say:P(54)},{set:'phex riddle'}],fail:[{say:P(55)},{fight:{like:'TRAP1',monsters:[[98,4]]}}]}]}];

// ---- the meeting at the statue ([33): the young priest, the High Priest and Hensger (the program's scene in stub 5).
// Throwing the traitor about, or drawing weapons at the end, starts battle ALTAR (FIGHT.LST row 165) and Hensger stays offended
// (the Tiefhusen script answers him so later). Just waiting is disrespect in Phex' temple: every god's favour drops by
// 20 and Phex' (god 9) by 15 more (OUR READING of the program's 14 favour counters). Bowing does nothing more.
const brawl=[{set:'hensger offended'},{fight:'ALTAR'}];
const meeting=[once('phex meeting',[{say:P(5)},{say:P(6)},{ask:P(7),options:[
    {text:P(8),do:[...brawl,{end:true}]},{text:P(9),do:[]},{text:P(10),do:[{say:P(11)},{favour:'all',by:-20},{favour:9,by:-15}]}]},
  ...[12,13,14,15,16,17,18,19,20,21,22,23,24].map(n=>({say:P(n)})),
  {ask:P(25),options:[{text:P(26),do:[{set:'phex left'}]},{text:P(27),do:[...brawl]}]}])];

// ---- the stairs up at _33: the hatch opens into Tiefhusen, U12, facing south. OUR READING: the program also takes item
// 170 (the deposit receipt) from the party here.
const leave=[{take:'deposit receipt'},{move:'U12',map:'TIEFHUS',face:2}];

// ---- the teleporter at V8: whoever steps on it facing anything but north lands on X6, facing any way
const tele=[{ifFacing:0,do:[],else:[{move:sq(23,30),face:'random'}]}];

// ---- the Poltergeist. Opening the chest with Phex' helmet puts him in the corridor (DS:0xea0 = 1) and starts a
// counter; a spell thrown at him only makes him worse (P69). When the counter runs out (the program counts 2000 of its
// own ticks; OUR READING: the lab counts steps) he takes Phex' helmet and shield back and vanishes. The program picks
// between P62-P65 by who carries them and says P66 when nobody does; the lab says P66 for all of them (OUR READING).
const GHOST_STEPS=20;
const ghost=[{say:'PHEXTEMP.LTX#66'},{take:"Phex' helmet"},{take:"Phex' shield"},{cell:sq(26,17),model:0},{unset:'phex ghost'}];

const step=(squares,steps)=>({at:squares,on:'step',once:false,do:steps});
const face=(squares,steps)=>({at:squares,on:'face',once:false,do:steps});
const script={map:'PHEXTEMP',height:37,start:[],events:[
  step([sq(11,18)],scroll1),step([sq(12,24)],scroll2),step([sq(2,20)],pit),
  step([sq(23,11)],[{set:'phex from east'}]),step([sq(21,11)],[{unset:'phex from east'}]),step([sq(22,11)],bolts),
  step([sq(26,3)],meeting),step([sq(21,28)],tele),
  // three squares turn the party round
  step([sq(31,29),sq(33,29),sq(35,26)],[{turn:2}]),
  step([sq(37,12),sq(37,13)],[once('phex east wall',[{cell:[sq(29,11),sq(30,11),sq(31,11)],model:0}])]),
  // the guards: Mummies, Skeletons, Priests and Skeleton Warriors, each group once
  step([sq(14,29)],fight('phex guard 1',[[8,2],[45,3]])),
  step([sq(9,31)],fight('phex guard 2',[[45,2]])),
  step([sq(2,30)],fight('phex guard 3',[[8,2],[45,4]])),
  step([sq(7,25),sq(8,25),sq(9,25)],fight('phex priests',[[58,6],[59,1]])),
  step([sq(10,14)],fight('phex guard 5',[[57,2]])),step([sq(10,10)],fight('phex guard 6',[[57,2]])),
  step([sq(2,14)],fight('phex guard 7',[[33,2],[45,2]])),
  step([sq(28,13)],fight('phex guard 8',[[57,3],[58,1]])),
  step([sq(21,1)],fight('phex guard 9',[[57,3],[58,3],[59,1]])),
  step([sq(18,20)],fight('phex guard 10',[[116,2],[45,2]])),
  ...[[26,29],[27,30],[28,29],[27,28]].map(([c,r],k)=>step([sq(c,r)],[once('phex crypt '+k,[{fight:{like:'TRAP1',monsters:[[116,2],[93,1]]}},
    {count:'phex crypts',by:1},{ifCount:'phex crypts',atLeast:4,do:[{cell:sq(26,27),model:0}]}])])),
  // objects
  face([sq(12,26)],[{if:'phex supplies',do:[{say:P(1)}],else:[yesNo(P(0),[{give:'ration package',count:10},{set:'phex supplies'}])]}]),
  face([sq(8,30)],[once('phex hensger door',[{pick:'random'},{say:P(28),fill:['name']},{cell:sq(8,30),model:0}])]),
  face([sq(1,9),sq(5,9)],[{say:P(31)},{chance:3,do:[{pick:'best:necrophobia'},{say:P(32),fill:['name','his','His']},{hurt:'1d6'}]}]),
  face([sq(3,10)],[once('phex boron',[{pick:'random'},{say:P(33),fill:['name']},{fight:{like:'TRAP1',monsters:[[93,4]]}},{say:P(41)},{give:'key (blue)'}])]),
  face([sq(25,5),sq(27,5)],[{say:P(44)}]),
  face([sq(29,14)],bowl),
  face([sq(8,25)],[...fight('phex priests',[[58,6],[59,1]]),{chest:8}]),
  // the chest with Phex' helmet (CHEST.DAT 48): once it is opened the Poltergeist (model 20) stands in the way at [19
  // and the party realise it was too easy
  face([sq(26,19)],[{chest:48},{if:'chest 48 open',do:[once('phex too easy',[{cell:sq(26,17),model:20},{pick:'random'},{say:P(61),fill:['name','name']},
    {set:'phex ghost'},{setCount:'phex ghost steps',to:0}])]}]),
  face([sq(26,17)],[{if:'phex ghost',do:[{pick:'random'},{say:P(67),fill:['name']}]}]),
  step(['*'],[{if:'phex ghost',do:[{count:'phex ghost steps',by:1},{ifCount:'phex ghost steps',atLeast:GHOST_STEPS,do:ghost}]}]),
  face([sq(16,14)],riddle),
  face([sq(30,3)],leave),
  ...[[12,23],[6,26],[4,2],[4,24],[7,13],[17,6],[21,2],[26,8]].map(([c,r])=>face([sq(c,r)],secret(sq(c,r))))
]};
(root.ROA2EVENT_SCRIPTS=root.ROA2EVENT_SCRIPTS||{})[script.map]=script;
if(typeof module!=='undefined'&&module.exports)module.exports=script;
})(typeof window!=='undefined'?window:globalThis);
