// Star Trail event script: the second level of the final dungeon (map FINAL2, 32 x 32): the servants' rooms (shelves,
// beds, tables, the well), the secret walls, the four skeleton guards whose amulet parts open the way down, and the
// cultists and creatures on guard.
// Decoded from the game's own program (STAR.EXE): the handler the dungeon handler table names for FINAL2 (see FORMATS.md,
// "Story events in the program"). Texts by line number only (F = FINAL.LTX). Squares are the clue book's names.
// Where we could not read the program exactly: OUR READING.
(function(root){
const F=n=>'FINAL.LTX#'+n,YES='ALL_SECT.LTX#1',NO='ALL_SECT.LTX#2';
const yesNo=(q,yes,fill,no)=>({ask:q,fill,options:[{text:YES,do:yes},{text:NO,do:no||[]}]});
const sq=(c,r)=>String.fromCharCode(65+c)+(31-r);
const once=(flag,steps,after)=>({if:flag,do:after||[],else:[{set:flag},...steps]});
const step=(squares,steps)=>({at:squares,on:'step',once:false,do:steps});
const face=(squares,steps)=>({at:squares,on:'face',once:false,do:steps});
const guards=(flag,monsters)=>[once(flag,[{fight:{like:'TRAP1',monsters}}])];

// the trap corridor (F125): everyone is hurt (1..6; OUR READING: 3..18 on the harder setting)
const trap=flag=>[once(flag,[{say:F(125)},{hurt:'1d6',who:'all'}])];

// the shelves of garden tools: a loot pile (SPOIL.DAT 50); looked over again, Perception +5 finds a bronze key in a boot
const shelves=[{if:'final2 shelves',do:[{if:'final2 bronze key',do:[{say:F(2)}],else:[{pick:'best:Perception'},
  {test:'Perception',mod:5,pass:[{say:F(1),fill:['name']},{give:'bronze key'},{set:'final2 bronze key'}],fail:[{say:F(2)}]}]}],
  else:[yesNo(F(0),[{set:'final2 shelves'},{spoil:50}])]}];
// the pitchers: Perception +5 finds dried whirlweed behind one of them
const pitchers=[{if:'final2 whirlweed',do:[{say:F(6)}],else:[{say:F(6)},{pick:'best:Perception'},
  {test:'Perception',mod:5,pass:[yesNo(F(7),[{give:'dried whirlweed'},{set:'final2 whirlweed'}])]}]}];
const find=(flag,line,item,money)=>[once(flag,[yesNo(F(line),[item?{give:item}:{money}])],[])];

// secret walls: Locks +20 at F29; Locks +10 and the bronze key at S14; the four amulet parts at \5
const wall1=[once('final2 wall 1',[{pick:'best:Locks'},{test:'Locks',mod:20,pass:[{say:F(11),fill:['name']},{cell:sq(5,2),model:9}],
  fail:[{say:F(17),fill:['name']},{unset:'final2 wall 1'}]}])];
const wall2=[once('final2 wall 2',[{pick:'best:Locks'},{test:'Locks',mod:10,pass:[{has:'bronze key',
    do:[{say:F(19),fill:['name']},{take:'bronze key'},{cell:sq(18,17),model:9}],else:[{say:F(18),fill:['name']},{unset:'final2 wall 2'}]}],
  fail:[{say:F(17),fill:['name']},{unset:'final2 wall 2'}]}])];
const wall3=[once('final2 wall 3',[{pick:'random'},{countItem:'amulet part',atLeast:4,do:[{say:F(21),fill:['name','name']},
  {takeAll:'amulet part'},{cell:sq(28,26),model:9}],else:[{say:F(20),fill:['name']},{unset:'final2 wall 3'}]}])];

// the skeleton guards: each one beaten freezes (F64) and leaves an amulet part; its alcove opens. OUR READING: the program
// takes a part back 75 steps after it was found (it crumbles) unless the wall at \5 has been opened by then; the lab
// lets the parts keep.
const skeleton=(flag,cell)=>[once(flag,[{fight:{like:'TRAP1',monsters:[[93,1]]}},{say:F(64)},{give:'amulet part'},
  ...(cell?[{cell,model:0}]:[])])];

const script={map:'FINAL2',height:32,start:[],events:[
  step([sq(4,23)],trap('final2 trap 1')),step([sq(5,23)],trap('final2 trap 2')),step([sq(6,23)],trap('final2 trap 3')),
  step([sq(7,23)],trap('final2 trap 4')),step([sq(8,23)],trap('final2 trap 5')),
  // guards: monsters 18 (x2), cultists 53-56, 19, 87, 94, 5, 39
  step([sq(28,5)],guards('final2 guard 1',[[18,2]])),
  step([sq(8,2)],guards('final2 guard 2',[[55,1],[94,2]])),
  step([sq(4,2)],guards('final2 guard 3',[[54,2],[19,1]])),
  step([sq(2,11)],guards('final2 guard 4',[[54,2]])),
  step([sq(7,13)],guards('final2 guard 5',[[53,2],[55,1],[19,1]])),
  step([sq(4,28)],guards('final2 guard 6',[[55,6],[56,3],[87,1]])),
  step([sq(11,23)],guards('final2 guard 7',[[5,2]])),
  step([sq(15,12)],guards('final2 guard 8',[[5,1]])),step([sq(15,28)],guards('final2 guard 9',[[5,1]])),
  step([sq(21,12)],guards('final2 guard 10',[[39,5]])),
  step([sq(23,29)],guards('final2 guard 11',[[55,2],[94,4]])),
  step([sq(28,27)],guards('final2 guard 12',[[55,3],[56,2],[87,1]])),
  step([sq(19,14)],skeleton('final2 skeleton 1',sq(25,16))),step([sq(30,13)],skeleton('final2 skeleton 2',sq(29,20))),
  step([sq(22,23)],skeleton('final2 skeleton 3')),step([sq(30,23)],skeleton('final2 skeleton 4',sq(25,23))),
  // stairs: up to the first level, down to the third
  face([sq(30,11)],[{move:'^11',map:'FINAL1'}]),
  face([sq(5,2)],wall1),face([sq(18,17)],wall2),face([sq(28,26)],wall3),
  face([sq(20,5),sq(20,7)],[{say:F(4)}]),
  face([sq(6,4),sq(8,8),sq(12,5),sq(9,7)],pitchers),
  face([sq(5,11)],find('final2 hook',14,'fishing hook')),face([sq(8,21)],find('final2 pelt',15,'otter pelt')),
  face([sq(9,27)],[once('final2 coins',[{say:F(9)},{money:200}],[{say:F(5)}])]),
  face([sq(5,27)],[{if:'final2 recipe',do:[{say:F(10)}],else:[{pick:'best:Perception'},{test:'Perception',mod:5,
    pass:[yesNo(F(16),[{give:'recipe for sleeping potion'},{set:'final2 recipe'}],['name'])],fail:[{say:F(10)}]}]}]),
  face([sq(5,30)],[{chest:1}]),face([sq(11,14)],[{chest:2}]),face([sq(11,17)],[{chest:3}]),face([sq(11,26)],[{chest:4}]),
  face([sq(17,20)],[{chest:5}]),face([sq(17,23)],[{chest:6}]),
  face([sq(14,6),sq(18,6),sq(16,8)],[{say:F(5)}]),
  face([sq(30,3)],shelves),
  // down to the last level: on arriving there the stranger steals the Stone (s115:17d arms it, s116:1054 plays it; F126, F127)
  face([sq(19,27)],[{move:'T2',map:'FINAL3'},{if:'final3 stone stolen',do:[],else:[{has:'#279',do:[{pick:'holder:#279',as:'other'},{pick:'any'},
    {set:'final3 stone stolen'},{say:F(126),fill:['name','other','otherHis']},{say:F(127)},{take:'#279'}]}]}]),
  // the well (F3): a drink, and the water skins are filled
  face([sq(25,7)],[yesNo(F(3),[{fillSkins:true}])])]};

if(typeof module==='object'&&module.exports)module.exports=script;
else (root.ROA2EVENT_SCRIPTS=root.ROA2EVENT_SCRIPTS||{})[script.map]=script;
})(this);
