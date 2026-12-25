// Star Trail event script: the Orcs' stronghold in the Blood Peaks, second level (map BLUT2): the dungeon cells,
// the spiders' caves, and the dead man with the Salamander Stone.
// Decoded from the game's own program (STAR.EXE): the handler the dungeon handler table names for BLUT2 and the
// routines shared by the three levels (see FORMATS.md, "Story events in the program"). Texts by line number only
// (B2 = BLUT2.LTX). Squares are the clue book's names (32 x 48 map). Where we could not read the program exactly:
// OUR READING.
(function(root){
const B2=n=>'BLUT2.LTX#'+n,YES='ALL_SECT.LTX#1',NO='ALL_SECT.LTX#2',B1=n=>'BLUT1.LTX#'+n;
const yesNo=(q,yes,fill,no)=>({ask:q,fill,options:[{text:YES,do:yes},{text:NO,do:no||[]}]});
const sq=(c,r)=>String.fromCharCode(65+c)+(47-r);
const once=(flag,steps,after)=>({if:flag,do:after||[],else:[{set:flag},...steps]});

// the alarm and guard rooms work as on the first level (Stealth of the party; three failures = full alert)
const alarm=[{count:'blut alarm',by:1},{ifCount:'blut alarm',atLeast:3,do:[once('blut alert',[{say:B1(10)}])]}];
const sneak=mod=>[{pick:'worst:Stealth'},{test:'Stealth',mod,fail:alarm}];

// two guards' posts (stub 324, 0x303 and 0x635) whose Orcs lose a key when they are beaten: the pliers key of the chest at F44
// and the golden spectacled key. Who stands there depends on the alarm and the hour.
const post=(flag,orcs,key,text)=>[{if:flag,do:[],else:[orcs,{set:flag},{say:B2(text)},{give:key}]}];
const orcs=monsters=>({fight:{like:'TRAP1',monsters}});
const pliers=post('blut2 post 1',{if:'blut alert',do:[orcs([[72,2],[26,2],[27,2]])],else:[{ifNight:true,do:[orcs([[72,1],[26,3],[2,2]])],else:[orcs([[2,2],[72,1],[27,2]])]}]},'pliers key',48);
const spectacled=post('blut2 post 2',{if:'blut alert',do:[orcs([[26,2],[27,2],[72,1]])],else:[orcs([[26,2],[27,2]])]},'spectacled key (golden)',46);

// pit traps: Perception +4 by the hero in front sees the seams; otherwise everyone falls (1..6 damage) and the pit
// stays open (the square shows the trap model, 13)
const pit=(flag,cell)=>[{if:flag,do:[{say:B2(23)},{wait:10}],else:[{pick:'best:Perception'},{test:'Perception',mod:4,
  pass:[{say:B2(22)}],fail:[{say:B2(24)},{hurt:'1d6',who:'all'},{wait:20},{set:flag},{cell,model:13}]}]}];
const rocks=(flag,mod,dmg)=>[once(flag,[{pick:'worst:Stealth'},{test:'Stealth',mod,fail:[{say:B2(26)},{hurt:dmg,who:'all'}]}])];

// the maggots' trash piles: one search in twenty finds something, four things in all
const maggots=[yesNo(B2(37),[{wait:10},{ifCount:'blut2 maggot finds',atLeast:4,do:[{say:B2(38)}],else:[{chance:20,do:[
  {ifCount:'blut2 maggot finds',atLeast:3,do:[{say:B2(39),fill:['text:'+B2(43)]},{give:'bronze flask'}],
   else:[{ifCount:'blut2 maggot finds',atLeast:2,do:[{say:B2(39),fill:['text:'+B2(42)]},{give:'golden key'}],
   else:[{ifCount:'blut2 maggot finds',atLeast:1,do:[{say:B2(39),fill:['text:'+B2(41)]},{give:'Orc jewelry'}],
   else:[{say:B2(39),fill:['text:'+B2(40)]},{give:'dagger'}]}]}]},{count:'blut2 maggot finds',by:1}],
  else:[{say:B2(38)}]}]}])];

// the hole in the ceiling at _23 (stepping under it): climb up (the party's Climb test +8; OUR READING: a failure costs 1..3 to everyone
// and 2 more to the one who slipped) to the third level, or look closer
const hole=[{ask:B2(31),options:[{text:B2(32),do:[{pick:'worst:Climb'},{test:'Climb',mod:8,pass:[{say:B2(110)},{move:'W2',map:'BLUT3'}],
    fail:[{say:B2(35)},{hurt:'1d3',who:'all'}]}]},{text:B2(33),do:[{wait:5},{say:B2(34)}]}]}];

// the dead man in the cell (B25/B24): the Salamander Stone sewn into his coat (once)
const deadMan=[{if:'blut2 stone',do:[{say:B2(58)}],else:[{say:B2(105)},{pick:'any'},{say:B2(106),fill:['name']},{say:B2(107)},
  {give:'#279'},{set:'blut2 stone'}]}];

// the spiders' nest at C22: destroy it (the nest square clears)
const nest=[{if:'blut2 nest',do:[],else:[yesNo(B2(91),[{wait:30},{say:B2(92)},{set:'blut2 nest'},{cell:sq(1,38),model:0}])]}];

const step=(squares,steps)=>({at:squares,on:'step',once:false,do:steps});
const face=(squares,steps)=>({at:squares,on:'face',once:false,do:steps});
const script={map:'BLUT2',height:48,start:[],events:[
  step([sq(16,13),sq(18,13),sq(20,13),sq(3,7),sq(3,23)],sneak(0)),
  step([sq(7,27)],sneak(-2)),
  step([sq(11,15),sq(9,15)],sneak(2)),
  step([sq(10,15)],sneak(4)),
  step([sq(16,11)],pliers),step([sq(10,13)],spectacled),
  step([sq(23,15)],[{say:B2(0)}]),
  step([sq(13,1)],[yesNo(B2(5),[{spoil:23}],null,[{say:B2(111)}])]),
  step([sq(15,2)],[{say:B2(21)}]),
  step([sq(10,7)],[yesNo(B2(6),[{wait:15},{say:B2(7)}])]),
  step([sq(16,7)],[yesNo(B2(6),[{wait:15},once('blut2 ring',[yesNo(B2(8),[{give:'ring (red)'}])])])]),
  step([sq(13,7)],[{say:B2(10)}]),
  step([sq(13,24)],pit('blut2 pit 1',sq(13,24))),step([sq(3,18)],pit('blut2 pit 2',sq(3,18))),step([sq(3,12)],pit('blut2 pit 3',sq(3,12))),
  step([sq(15,20)],[once('blut2 store',[{say:B2(25)}])]),
  step([sq(22,22)],rocks('blut2 rocks 1',-4,'1d3+2')),step([sq(26,26),sq(28,29)],rocks('blut2 rocks 2',-2,'1d4+3')),
  step([sq(14,34)],rocks('blut2 rocks 3',-4,'1d4+2')),step([sq(10,39),sq(11,39)],rocks('blut2 rocks 4',-4,'1d8+7')),
  step([sq(24,23)],[{if:'blut2 beetles',do:[],else:[yesNo(B2(27),[{say:B2(28)},{say:B2(29)},{set:'blut2 beetles'},{fight:{like:'TRAP1',monsters:[[11,2]]}}])]}]),
  step([sq(24,26)],[{say:B2(30)},{chance:5,do:[{fight:{like:'TRAP1',monsters:[[11,2]]}}]}]),
  step([sq(26,21),sq(23,29)],maggots),
  step([sq(30,24)],hole),
  step([sq(11,10)],[yesNo(B2(44),[{wait:10},{say:B2(45)}])]),
  step([sq(13,29)],[{say:B2(47)}]),
  step([sq(5,7),sq(5,17)],[{say:B2(58)}]),step([sq(5,11)],[{say:B2(50)}]),step([sq(5,21)],[{say:B2(51)}]),
  step([sq(1,17)],[once('blut2 amulet',[{say:B2(59)},{give:'mirror amulet'}],[{say:B2(58)}])]),
  step([sq(1,22),sq(1,23)],deadMan),
  // the two prisoners in the cells (BLUT.TLK, one partner each; stub 177 has them join the party): the Orc Thurazz of
  // the Brodi clan and the knight Praiodan vom Tann
  step([sq(1,13),sq(1,14)],[once('blut2 thurazz',[{talk:'BLUT.TLK',partner:0}])]),
  step([sq(1,19),sq(1,20)],[once('blut2 praiodan',[{talk:'BLUT.TLK',partner:1}])]),
  step([sq(1,16),sq(1,10),sq(1,7)],[{say:B2(49)}]),
  step([sq(17,24)],[once('blut2 spiders smelled',[{say:B2(82)},{pick:'best:Animal Lore'},{test:'Animal Lore',mod:6,pass:[{say:B2(83),fill:['name']}]}])]),
  step([sq(2,37)],nest),
  step([sq(1,38)],[once('blut2 alcove',[{say:B2(98)},{give:'gold jewelry'},{give:'arrow key (red)'}])]),
  // objects
  face([sq(20,1)],[{say:B2(109)},{move:'B29',map:'BLUT1'}]),
  face([sq(27,6)],[{say:B2(108)},{move:'Z29',map:'BLUT3'}]),
  face([sq(28,16)],[{say:B2(108)},{move:'W18',map:'BLUT3'}]),
  face([sq(28,18)],[{say:B2(109)},{move:'I13',map:'BLUT1'}]),
  face([sq(17,11)],[{chest:15}]),face([sq(19,16)],[{chest:16}]),face([sq(16,19)],[{say:B2(115)}]),face([sq(5,3)],[{chest:18}]),
  face([sq(10,18)],[{spoil:53}]),face([sq(27,2)],[{spoil:52}]),
  face([sq(1,26)],[yesNo(B2(52),[{wait:5},{say:B2(53)}])]),
  face([sq(4,29)],[{if:'blut2 stew',do:[{say:B2(56)}],else:[yesNo(B2(54),[{wait:15},{say:B2(55)},{set:'blut2 stew'}])]}]),
  face([sq(3,27)],[{if:'blut2 table',do:[],else:[yesNo(B2(57),[{give:'ration package'},{give:'tarnele'},{give:'knife',count:2},{give:'dagger'},{set:'blut2 table'}])]}])
],talks:{'BLUT.TLK':{0:{3:[{joins:1}]},1:{3:[{joins:3}]}}}};
(root.ROA2EVENT_SCRIPTS=root.ROA2EVENT_SCRIPTS||{})[script.map]=script;
if(typeof module!=='undefined'&&module.exports)module.exports=script;
})(typeof window!=='undefined'?window:globalThis);
