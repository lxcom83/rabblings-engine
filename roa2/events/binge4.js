// Star Trail event script: the Dwarven Pit, third level (map BINGE4): the old mine with its dump car, forge and graves.
// Decoded from the game's own program (STAR.EXE): the handler the dungeon handler table names for BINGE4 and the
// overlay it continues in (see FORMATS.md, "Story events in the program"). Texts by line number only (B4 = BINGE4.LTX,
// BX = BINGE.LTX). Squares are the clue book's names. Where we could not read the program exactly: OUR READING.
(function(root){
const B4=n=>'BINGE4.LTX#'+n,BX=n=>'BINGE.LTX#'+n,YES='ALL_SECT.LTX#1',NO='ALL_SECT.LTX#2';
const yesNo=(q,yes,fill,no)=>({ask:q,fill,options:[{text:YES,do:yes},{text:NO,do:no||[]}]});
const sq=(c,r)=>String.fromCharCode(65+c)+(19-r);

// ---- the dump car (C9) on its track along row 9 to the buffer at Q9 ----
// Grease it (cart-grease) and one hero rides while the others push. Three times the hero may jump off (agility, harder
// the faster the car goes; a bad landing hurts); a hero who stays on crashes into the buffer and is left with 4 life.
// The program moves the rider; the lab moves the whole party there (OUR READING for the lab).
const jump=(n,rest)=>[yesNo(B4(13),[{test:'agility',mod:Math.floor(n/3),pass:[{say:B4(14)}],fail:[{say:B4(15)},{hurt:Math.floor(n/3)}]},
    {xp:n},{say:B4(16)},{move:sq(n,9)}],['name'],rest)];
const crash=[{say:B4(16)},{move:sq(16,9)},{say:B4(17),fill:['name','His','he']},{hurtTo:4},{xp:30}];
const ride=[{take:'cart-grease'},{say:B4(12),fill:['name']},{cell:sq(2,10),model:14},{set:'pit3 car gone'},
  ...jump(6,jump(9,jump(13,crash)))];
const car=[{if:'pit3 car gone',do:[],else:[
  {if:'pit3 car seen',do:[],else:[{set:'pit3 car seen'},{say:B4(8)}]},
  {has:'cart-grease',do:[{pick:'holder:cart-grease'},yesNo(B4(9),[{say:B4(10),fill:['name']},yesNo(B4(11),ride)])]}]}];

// ---- digging: rubble on the floor and collapsed tunnel walls; shovels decide how long it takes ----
// One shovel (or two but only one hero): one digger, long; two shovels: two diggers, half the time. The square is
// cleared (model 1, the plain floor).
const dig=(spot,mins)=>[{has:'shovel',do:[{pick:'holder:shovel'},{pick:'second',as:'other'},
  {countItem:'shovel',atLeast:2,do:[{ifParty:2,do:[{say:B4(61),fill:['name','other']},{say:B4(62)},{wait:mins/2},{xp:2}],
      else:[{say:B4(60),fill:['name']},{say:B4(62)},{wait:mins},{xp:3}]}],
    else:[{say:B4(60),fill:['name']},{say:B4(62)},{wait:mins},{xp:3}]},
  {cell:spot,model:1}],else:[{say:B4(59)},{wait:10}]}];
const RUBBLE=[[9,1],[13,1],[3,2],[13,3],[15,4],[8,5],[10,5],[13,5],[1,6],[2,7]];
const TUNNEL=[[10,1],[11,1],[12,1],[1,3],[2,3],[1,4],[13,4],[14,4],[1,5],[9,5]];
// D15 and D13: the tunnel cannot be cleared; whoever tries is nearly hit (the first three tries teach something)
const hopeless=[{pick:'any'},{wait:20},{test:'agility',mod:0,
  pass:[{say:[B4(65),B4(66)],fill:['name']},{ifCount:'pit3 tries',atLeast:3,do:[],else:[{xp:5},{count:'pit3 tries',by:1}]}],
  fail:[{say:[B4(65),B4(67)],fill:['name']},{hurt:'1d3+3'},{ifCount:'pit3 tries',atLeast:3,do:[],else:[{xp:10},{count:'pit3 tries',by:1}]}]}];

// ---- the pit at L5, its lever at K6 and the jump across ----
// The lever lays a floor over the pit (and takes it away again). Jumping: one hero tries (agility +5, +3 on a rope);
// with a rope the others then climb across on it. A hero who falls without a rope dies.
// OUR READING for the lab: the party crosses together after a good jump; fetching the body is not done.
const pitLever=[{if:'pit3 pit closed',do:[{unset:'pit3 pit closed'},{cell:sq(11,14),model:19}],
  else:[{set:'pit3 pit closed'},{cell:sq(11,14),model:0}]}];
const land=side=>[{move:side},side===sq(12,14)?{unset:'pit3 west'}:{set:'pit3 west'}];
const across=side=>[{if:'pit3 pit closed',do:[],else:[yesNo(B4(39),[{pick:'chooser'},
  {has:'rope',do:[yesNo(B4(41),[{say:B4(42),fill:['name','his','name']},{set:'pit3 roped'}],['name'],[{say:B4(43),fill:['name']}])]},
  {if:'pit3 roped',do:[{test:'agility',mod:3,pass:[{say:B4(44),fill:['name']},{say:B4(45),fill:['name']},{unset:'pit3 roped'},...land(side)],
      fail:[{say:B4(46),fill:['name']},{hurt:'1d2'},{unset:'pit3 roped'}]}],
    else:[{test:'agility',mod:5,pass:[{say:B4(44),fill:['name']},...land(side)],fail:[{say:B4(47),fill:['name']},{hurtTo:0}]}]}])]}];

// ---- the graves (E7-G7, B6, E5-G5): take the war axe or dig up the dead; the ground shakes. Both anger the
// Dwarves' god: the program lowers a running score by 100 and 300 (we keep it as 'pit favour', OUR READING that
// it is the same score as the altar's on level 1)
const grave=spot=>[{if:'pit3 grave '+spot,do:[],else:[
  {if:'pit3 axe '+spot,do:[],else:[{say:B4(50)},yesNo(B4(51),[{count:'pit favour',by:-100},{give:'hatchet'},
    {cell:spot,model:24},{say:B4(53)},{set:'pit3 axe '+spot}])]},
  yesNo(B4(52),[{count:'pit favour',by:-300},{cell:spot,model:0},{say:B4(54)},{set:'pit3 grave '+spot}])]}];
const GRAVES=[[4,12],[5,12],[6,12],[1,13],[4,14],[5,14],[6,14]];

// ---- the ceiling beams in L12: once, someone may spot the rotten beam (Perception +6); a beam then falls on
// each hero in turn (1 in 10, or 1 in 20 when warned) until one is hit, who dodges or not (agility -2)
const fall=[{test:'agility',mod:-2,pass:[{say:B4(71),fill:['name']}],
  fail:[{say:B4(69),fill:['name']},{hurt:'1d5+3'},{say:B4(70),fill:['name','he']}]},{xp:10},{set:'pit3 beams'}];
const beams=[{if:'pit3 beams',do:[],else:[{pick:'best:Perception'},{test:'Perception',mod:6,
  pass:[{xp:10},{say:B4(68),fill:['name']},{set:'pit3 warned'}],fail:[]},
  {eachHero:[{if:'pit3 warned',do:[{chance:20,do:fall}],else:[{chance:10,do:fall}]}],until:'pit3 beams'}]}];

const script={map:'BINGE4',height:20,start:[],events:[
  {at:[sq(2,10)],on:'face',once:false,do:car},
  {at:[sq(1,10)],on:'face',once:false,do:[{say:B4(5)}]},
  {at:[sq(16,10)],on:'face',once:false,do:[{if:'pit3 car gone',do:[{say:B4(6)}],else:[{say:B4(7)}]}]},
  ...RUBBLE.map(([c,r])=>({at:[sq(c,r)],on:'face',once:false,do:[yesNo(B4(58),dig(sq(c,r),90))]})),
  ...TUNNEL.map(([c,r])=>({at:[sq(c,r)],on:'face',once:false,do:[yesNo(B4(63),dig(sq(c,r),180))]})),
  {at:[sq(3,4),sq(3,6)],on:'face',once:false,do:[yesNo(B4(64),hopeless)]},
  // the pit: walking up to it from the west (J5, K5) or east (M5, N5) decides which side the jump lands on
  {at:[sq(9,14),sq(10,14)],on:'step',once:false,do:[{set:'pit3 west'}]},
  {at:[sq(12,14),sq(13,14)],on:'step',once:false,do:[{unset:'pit3 west'}]},
  {at:[sq(11,14)],on:'face',once:false,do:[{if:'pit3 west',do:across(sq(12,14)),else:across(sq(10,14))}]},
  {at:[sq(10,13)],on:'face',once:false,do:pitLever},
  ...GRAVES.map(([c,r])=>({at:[sq(c,r)],on:'face',once:false,do:grave(sq(c,r))})),
  // the altar of Tordol (B3): Ancient Tongues +4, one easier for each Dwarf in the party
  {at:[sq(1,16)],on:'face',once:false,do:[yesNo(B4(55),[{pick:'best:Anc. Tongues'},{test:'Anc. Tongues',mod:{base:4,per:'Dwarf',by:-1},
      pass:[{say:B4(57),fill:['name','he']}],fail:[{say:B4(56)}]}])]},
  // the skeleton (R14) and its scraps of vellum (once)
  {at:[sq(17,5)],on:'face',once:false,do:[{if:'pit3 vellum',do:[],else:[{pick:'any'},{say:B4(35),fill:['name']},{say:B4(36)},
      {say:B4(37),fill:['name']},{set:'pit3 vellum'}]}]},
  // the latrine (H12): a remark about Dwarves earns a look from the Dwarf in the party
  {at:[sq(7,7)],on:'step',once:false,do:[{say:B4(3)},{pick:'class:Dwarf',as:'other'},{pick:'notclass:Dwarf'},
      {ifPicked:'other',do:[{ifPicked:'hero',do:[{say:B4(4),fill:['name','other']}]}]}]},
  // the ore pile (O7) and the ore chute (O8): the most curious hero climbs it and slides to the next room
  {at:[sq(14,12)],on:'face',once:false,do:[{ask:B4(0),options:[{text:B4(20),do:[{give:'lump of ore'},{say:B4(22)}]},
      {text:B4(21),do:[{wait:10},{say:B4(23)}]}]}]},
  {at:[sq(14,11)],on:'face',once:false,do:[{ifParty:2,do:[yesNo(B4(18),[{pick:'best:curiosity'},{say:B4(19),fill:['name','he','he','he']},
      {move:sq(14,13)}])]}]},
  // the forge (Q1): tongs on the anvil, or stuck in its chimney; the wall of tools on the way (R1)
  {at:[sq(16,18)],on:'face',once:false,do:[{chance:2,do:[{pick:'best:Instrument'},{say:B4(29),fill:['name']},{wait:5},
      {ifParty:2,do:[{pick:'second',as:'other'},{say:B4(30),fill:['other','he','name']}]}],
    else:[{pick:'best:curiosity'},{say:B4(31),fill:['name']},{ifParty:2,do:[{wait:5},{say:B4(32),fill:['name']}],
      else:[{wait:30},{say:B4(33),fill:['name']}]}]}]},
  {at:[sq(17,18)],on:'step',once:false,do:[{ask:B4(24),options:[{text:B4(25),do:[{say:B4(27)}]},{text:B4(26),do:[{say:B4(28)}]}]}]},
  // chests (O1, M3, M1: CHEST.DAT rows 40-42) and the loot at B12 (SPOIL.DAT list 40)
  {at:[sq(14,18)],on:'face',once:false,do:[{chest:40}]},{at:[sq(12,16)],on:'face',once:false,do:[{chest:41}]},
  {at:[sq(12,18)],on:'face',once:false,do:[{chest:42}]},
  {at:[sq(1,7)],on:'step',once:false,do:[{spoil:40}]},
  {at:[sq(11,7)],on:'step',once:false,do:beams},
  // the chimney shaft (B18): up to BINGE3, down to BINGE5
  {at:[sq(1,1)],on:'face',once:false,do:[{ask:BX(34),options:[
    {text:BX(35),do:[{wait:15},{say:BX(42)},{move:'C18',map:'BINGE3'}]},
    {text:BX(36),do:[{wait:15},{say:BX(43)},{move:'C18',map:'BINGE5'}]}]}]}
]};
(root.ROA2EVENT_SCRIPTS=root.ROA2EVENT_SCRIPTS||{})[script.map]=script;
if(typeof module!=='undefined'&&module.exports)module.exports=script;
})(typeof window!=='undefined'?window:globalThis);
