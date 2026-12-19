// Star Trail event script: the last level (map FINAL3, 32 x 32): the temple of the Nameless God, its combination lock,
// the riddle statue, the desks and secret walls, the three teleporters, the guards, and the last battle for the
// Salamander Stone.
// Decoded from the game's own program (STAR.EXE): the handler the dungeon handler table names for FINAL3 and the shared
// routines of the final dungeon (see FORMATS.md, "Story events in the program"). Texts by line number only
// (F = FINAL.LTX). Squares are the clue book's names. Where we could not read the program exactly: OUR READING.
(function(root){
const F=n=>'FINAL.LTX#'+n,YES='ALL_SECT.LTX#1',NO='ALL_SECT.LTX#2';
const yesNo=(q,yes,fill,no)=>({ask:q,fill,options:[{text:YES,do:yes},{text:NO,do:no||[]}]});
const sq=(c,r)=>String.fromCharCode(65+c)+(31-r);
const once=(flag,steps,after)=>({if:flag,do:after||[],else:[{set:flag},...steps]});
const step=(squares,steps)=>({at:squares,on:'step',once:false,do:steps});
const face=(squares,steps)=>({at:squares,on:'face',once:false,do:steps});
const guards=(flag,monsters)=>[once(flag,[{fight:{like:'TRAP1',monsters}}])];

// the combination lock: the hero best at Perception reads it (F55) and the player types a number. Any of the four numbers
// the program accepts opens the door (F56); they are read from the player's STAR.EXE, never stored here. A wrong number
// brings the disembodied laughter (F58, then F57).
const lock=[{if:'final3 lock open',do:[],else:[{pick:'best:Perception'},
  {riddle:F(55),fill:['name'],answerFrom:['STAR.EXE#lock:0','STAR.EXE#lock:1','STAR.EXE#lock:2','STAR.EXE#lock:3'],tries:1,
    pass:[{set:'final3 lock open'},{cell:sq(22,29),model:19},{say:F(56)}],
    fail:[{if:'final3 laughed',do:[{say:F(57)}],else:[{set:'final3 laughed'},{say:F(58)}]}]}]}];

// the statue that asks a name (F32): the answer is the program's own text (DS:3332). Right: the wall at \27 opens (F34);
// wrong: two Fire Spirits (F35)
const statue=[{if:'final3 statue',do:[],else:[{riddle:F(32),answerFrom:'STAR.EXE#ds:3332',tries:1,
  pass:[{set:'final3 statue'},{cell:sq(28,4),model:0},{say:F(34)}],
  fail:[{say:F(35)},{fight:{like:'TRAP1',monsters:[[82,2]]}}]}]}];

// the desk with the secret compartment: Perception +5 finds it (F60); opening it takes Locks +15, else a poisoned needle
// (F61, 1..6; OUR READING: the program also poisons the hero); inside a strong healing potion (F62). Again: F59.
const desk=[{if:'final3 compartment',do:[{pick:'random'},{say:F(59),fill:['name']}],else:[{pick:'best:Perception'},
  {test:'Perception',mod:5,fail:[{say:F(29)}],pass:[{say:F(60),fill:['name','he']},{set:'final3 compartment'},
    {test:'Locks',mod:15,pass:[],fail:[{say:F(61),fill:['name','his']},{hurt:'1d6'}]},
    yesNo(F(62),[{give:'strong healing potion'}])]}]}];

// secret doors that are found but hard to open (F22); Locks +12 opens them (F24), otherwise F23
const secret=(flag,cell)=>[{if:flag,do:[],else:[{pick:'best:Perception'},yesNo(F(22),[{pick:'best:Locks'},{test:'Locks',mod:12,
  pass:[{set:flag},{say:F(24),fill:['name']},{cell,model:14}],fail:[{say:F(23),fill:['name','he']}]}],['name'])]}];

// the teleporters: each sends the party at random to one of the other two
const tele=(a,b)=>[{chance:2,do:[{move:a}],else:[{move:b}]}];
const T1=sq(11,19),T2=sq(18,22),T3=sq(30,25);

// the last battle beside the Salamander Stone. Its number, 0x493, is no FIGHT.LST row: the program builds the battle
// itself (stub 223) - a field of its own, Ingramos (the second of the people who can join) at the party's side, and
// four creatures of MONSTER.DAT row 99, the Combat Magician, three of them by column 3 row 16 and the fourth at
// column 12 row 12. OUR READING: the lab fights them on a borrowed field, and the program's own sprite for them
// (0x9f, against 0x42 for the sorcerer in the swamp) is not read. Won: the Salamander Stone, the passages open, and
// the scene with the stranger (F126, F127), who takes the Stone. The game is won.
const finale=[once('final3 last battle',[{joins:2},{fight:{like:'TRAP1',monsters:[[99,4]]}},{npcLeaves:2},
  {give:'Salamander Stone'},{cell:sq(21,4),model:0},{cell:sq(23,8),model:0},
  {pick:'random'},{say:F(126),fill:['name']},{say:F(127)},{take:'Salamander Stone'},{set:'game won'}])];

// the demon column at B1: a secret compartment holds a magic helmet and a dragon claw (F36). The hero best at Animal Lore
// names it (F37), and another hero is struck with terror (F38) and will not go on. The party may beat the hero along
// (F43; 1..6 damage), talk the hero round (F49: Charisma, +4 and 2 harder each time; F51 works, F52 not yet, F53 the
// talker gets hit, 1..6, and with a Violent Temper test hits back, F54, 1..10), cast Meekness (F44: 6 astral points;
// F45 works, F46 not, F47 nobody can cast) or leave the hero behind (F48). Until one works the choice comes back.
// OUR READING: the program picks the frightened hero by a rule of its own (we take a random other hero) and its
// 'leave behind' may keep the hero where they stand; here the hero leaves the party.
const calmed={set:'final3 calmed'};
const talk=[{say:F(49),fill:['name']},{pick:'chooser',as:'other'},{wait:1},{swap:true},
  {test:'charisma',mod:{base:4,count:'final3 talks',countBy:2},pass:[{say:F(51),fill:['name','other']},calmed],
   fail:[{ifCount:'final3 talks',atLeast:2,do:[{say:F(53),fill:['other','otherHe','name']},{hurt:'1d6'},
     {test:'violent_temper',mod:{base:-2,count:'final3 talks',countBy:2},pass:[{say:F(54),fill:['name','other']},{swap:true},{hurt:'1d10'},{swap:true}]}],
     else:[{say:F(52),fill:['other','otherHe']}]}]},
  {count:'final3 talks',by:1},{swap:true}];
const meek=[{say:F(44)},{pick:'chooser',as:'other'},{swap:true},{ifAstral:6,do:[{cast:'Meekness',cost:6,pass:[{swap:true},{say:F(45),fill:['name']},calmed],
  fail:[{swap:true},{say:F(46),fill:['name']}]}],else:[{swap:true},{say:F(47),fill:['name']}]}];
const claw=[{if:'final3 claw',do:[{say:F(27)}],else:[{set:'final3 claw'},{give:'helmet'},{give:'dragon claw'},{say:F(36),fill:['name','name']},
  {pick:'best:Animal Lore'},{say:F(37),fill:['name']},
  {ifParty:2,do:[{pick:'second'},{unset:'final3 calmed'},
    {repeat:[{ask:F(38),fill:['name','he','his','he'],options:[
      {text:F(39),fill:['name','him'],do:[{say:F(43),fill:['name']},{hurt:'1d6'},calmed]},
      {text:F(40),fill:['name'],do:talk},
      {text:F(41),fill:['name'],do:meek},
      {text:F(42),fill:['name'],do:[{say:F(48),fill:['name','his']},{dismiss:true},calmed]}]}],until:'final3 calmed'}]}]}];

const script={map:'FINAL3',height:32,start:[],events:[
  step([sq(21,29)],lock),
  step([T1],tele(T2,T3)),step([T2],tele(T3,T1)),step([T3],tele(T1,T2)),
  step([sq(22,8),sq(24,8),sq(23,7),sq(23,9)],finale),
  // guards: Skeleton Warriors (93), hunters (116), zombies (115, 16), 17, sorcerers (49), magicians and priests (46, 57,
  // 56, 58), and one special foe (103)
  step([sq(23,29)],guards('final3 guard 1',[[93,3]])),
  step([sq(25,28)],guards('final3 guard 2',[[116,6]])),
  step([sq(21,25)],guards('final3 guard 3',[[115,2]])),
  step([sq(4,29)],guards('final3 guard 4',[[93,2]])),
  step([sq(27,21)],guards('final3 guard 5',[[115,3],[116,2]])),
  step([sq(11,23)],guards('final3 guard 6',[[93,2],[116,4]])),
  step([sq(19,19)],guards('final3 guard 7',[[115,2],[16,2]])),
  step([sq(19,14)],guards('final3 guard 8',[[17,1]])),
  step([sq(8,12)],guards('final3 guard 9',[[49,1]])),
  step([sq(7,2)],guards('final3 guard 10',[[46,1],[57,2]])),
  step([sq(7,4)],guards('final3 guard 11',[[46,1],[57,2]])),
  step([sq(13,1)],guards('final3 guard 12',[[58,4],[56,2]])),
  step([sq(14,29)],guards('final3 guard 13',[[103,1]])),
  step([sq(14,12)],guards('final3 guard 14',[[49,1]])),
  // stairs up to the second level
  face([sq(19,27)],[{move:'T3',map:'FINAL2'}]),
  face([sq(1,11)],[{say:F(28)}]),face([sq(1,5)],desk),
  face([sq(1,1),sq(5,1),sq(6,1),sq(1,3),sq(7,8),sq(3,9),sq(9,10),sq(3,12)],[{say:F(29)}]),
  face([sq(17,14)],secret('final3 secret 1',sq(17,14))),face([sq(12,11)],secret('final3 secret 2',sq(12,11))),
  face([sq(6,23)],statue),
  face([sq(9,1),sq(8,6)],[{say:F(30)}]),face([sq(14,6)],[{say:F(25)}]),face([sq(1,30)],claw),
  face([sq(9,29)],[{say:F(31)}])]};

if(typeof module==='object'&&module.exports)module.exports=script;
else (root.ROA2EVENT_SCRIPTS=root.ROA2EVENT_SCRIPTS||{})[script.map]=script;
})(this);
