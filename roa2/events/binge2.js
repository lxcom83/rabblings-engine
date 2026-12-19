// Star Trail event script: the Dwarven Pit, first level (map BINGE2), below Finsterkoppen.
// Decoded from the game's own program (STAR.EXE): this level's handler is the routine the dungeon handler table names for
// BINGE2 (see FORMATS.md, "Story events in the program"). Texts are the game's own, by line number (B2 = BINGE2.LTX;
// the program's yes/no box is shown with ALL_SECT.LTX lines 1 and 2). Squares are the clue book's names (column letter,
// row number counted from the bottom). `on:'step'` events run when the party walks onto the square; `on:'face'` ones when
// the party stands in front of the object on that square and uses it, which is how the program calls them.
// Where we could not read the program exactly, the line says OUR READING.
(function(root){
const B2=n=>'BINGE2.LTX#'+n,YES='ALL_SECT.LTX#1',NO='ALL_SECT.LTX#2';
const yesNo=(q,yes,fill)=>({ask:q,fill,options:[{text:YES,do:yes},{text:NO,do:[]}]});

// The skeleton's leather bag: an empty potion bottle (glass flask) and a scrap of vellum (the runish document).
const takeBottle=[{wait:5},yesNo(B2(28),[{give:'glass flask'},{set:'pit bottle'}])];
const takeVellum=[{give:'runish document'},{set:'pit vellum'}];
const bag=[{wait:5},{if:'pit vellum',
  do:[{if:'pit bottle',do:[{say:B2(25)}],else:[{say:B2(24)},yesNo(B2(26),takeBottle)]}],
  else:[{if:'pit bottle',do:[{say:B2(23)},yesNo(B2(27),takeVellum)],
    else:[{say:B2(22)},{ask:B2(0),options:[{text:B2(26),do:takeBottle},{text:B2(27),do:takeVellum}]}]}]}];

// Pushing a brazier aside: the heroes try in turn; the first who fails an agility test jams a finger (no harm done).
const shiftBrazier=[{wait:5},yesNo(B2(34),[
  {pick:'worst:agility'},{test:'agility',mod:0,pass:[],fail:[{say:B2(35),fill:['name','his']}]},
  {wait:5},{pick:'any'},{say:B2(36),fill:['name']}])];

// Taking the ring from the embers: Physical Control, then courage +4, then agility +4; every failure burns.
const grabRing=[{test:'Physical Control',mod:0,
  fail:[{say:B2(41),fill:['name','his']},{say:B2(45)},{hurt:'1d2+2'}],
  pass:[{test:'courage',mod:4,
    fail:[{say:B2(42),fill:['name','his']},{say:B2(45)},{hurt:1}],
    pass:[{test:'agility',mod:4,
      fail:[{say:B2(43),fill:['name','his','he','he']},{say:B2(45)},{hurt:'1d3+3'}],
      pass:[{say:B2(44),fill:['his','name']},{say:B2(45)},{give:'asthenil ring'},{set:'pit ring'},
        {hurt:'1d3+3'},{xp:10},                                   // OUR READING: the program gives this hero 10 of something
        {say:B2(46)}]}]}]}];
const tryAgain=n=>n?[{if:'pit ring',do:[],else:[yesNo(B2(39),[{say:B2(40)},{pick:'chooser'},...grabRing,...tryAgain(n-1)])]}]:[];
const sift=[{wait:5},{pick:'best:Perception'},{test:'Perception',mod:0,
  pass:[{if:'pit ring',do:[{say:B2(37)}],else:[{say:B2(38),fill:['name','he','he']},yesNo(B2(39),[...grabRing,...tryAgain(3)])]}],
  fail:[{say:B2(37)}]}];

// The rock altar (O10 and P10). Coins lie in its right-hand hollow; taking them angers the god, tithing pleases him.
// 'pit favour' is the program's running score for this (tithe in silver, +100 for the torches, -1000 for taking coins).
const takeCoins=[{wait:5},{ifCount:'pit altar coins',atLeast:1,
  do:[{say:B2(2),fill:['money:pit altar coins']},{say:B2(1)},{count:'pit favour',by:-1000},{set:'pit grumble'},{money:{var:'pit altar coins'}},{setCount:'pit altar coins',to:0}],
  else:[{say:B2(3)}]}];
const tithe=[{wait:5},{number:B2(4),max:'money/10',default:100},
  {count:'pit favour',by:'input'},{count:'pit altar coins',by:'input*10'},{money:{var:'input',times:-10}}];
// The vision: a hero who carries the asthenil ring and steps up to the altar is taken to the smith's hall. Up to three
// times the others may act; if nobody does, the hero dreams on and wakes later.
const watch=n=>n?[{say:B2(54)},{say:B2(55)},{say:B2(56),fill:['name']},
  {ask:B2(65),fill:['name'],options:[
    {text:B2(66),fill:['name'],do:[{say:B2(68),fill:['name']},{say:B2(59)},{say:B2(60),fill:['his','his','name','self']}]},
    {text:B2(67),fill:['name'],do:[{say:B2(68),fill:['name']},{say:B2(61),fill:['name']},{say:B2(62),fill:['name','his']}]},
    {text:B2(48),do:[...takeCoins,{say:B2(63),fill:['name','his','his']}]},
    {text:B2(49),do:[...tithe,...watch(n-1)]}]}]
  :[{say:B2(57),fill:['name','name']},{wait:30},{say:B2(58),fill:['name','he']}];
const vision=[{say:B2(50),fill:['his','name']},{say:B2(51),fill:['name']},{say:B2(52),fill:['name','he']},{say:B2(53),fill:['name']},
  ...watch(3),{if:'pit vision',do:[],else:[{set:'pit vision'},{xp:10}]}];        // OUR READING: 10 of something, once

// The chimney shaft at B18 (a routine all levels of the Pit share; texts in BINGE.LTX). This is its top: climbing up
// ends at a stone slab, where a loose stone hides SPOIL.DAT list 35; coming back down covers everyone in soot
// (charisma -2, once per hero in the program; OUR READING: we do it once for the party). Down leads to BINGE3.
const BX=n=>'BINGE.LTX#'+n;
const soot=[{wait:10},{say:BX(41)},{if:'pit soot',do:[],else:[{attr:'charisma',by:-2,who:'all'},{set:'pit soot'}]}];
const shaft=[{ask:BX(34),options:[
  {text:BX(35),do:[{wait:15},{ask:BX(37),options:[{text:BX(38),do:soot},{text:BX(39),do:[{wait:5},{pick:'any'},
    {if:'pit slab stone',do:[],else:[{say:BX(40),fill:['name']},{xp:5},{set:'pit slab stone'}]},{spoil:35},...soot]}]}]},
  {text:BX(36),do:[{wait:15},{say:BX(43)},{move:'C18',map:'BINGE3'}]}]}];

const light=item=>({has:item,do:[{say:B2(81)},{set:'pit torches'},{count:'pit favour',by:100}]});

const script={map:'BINGE2',height:20,
start:[{setCount:'pit altar coins',to:200}],   // OUR READING: what the hollow holds at first is kept in the saved game
events:[
  // the main portal, from outside (M15) and inside (N15): the rich golden key lets you in, the rich silver key out.
  // The key sticks in the lock and comes back the next time you stand at the portal.
  {at:['M15'],on:'face',once:false,do:[
    {if:'pit golden key stuck',do:[{give:'rich golden key'},{unset:'pit golden key stuck'}]},
    {has:'rich golden key',do:[{say:B2(11)},{say:B2(12)},yesNo(B2(13),[
        {move:'M14'},{say:B2(14)},{take:'rich golden key'},{set:'pit golden key stuck'},
        {if:'pit silver key stuck',do:[{give:'rich silver key'},{unset:'pit silver key stuck'}]}])],
      else:[{say:B2(7)},{has:'lockpicks',do:[{say:B2(8)}]},{say:B2(10)}]}]},   // line 9 (Foramen) needs the spell check
  {at:['N15'],on:'face',once:false,do:[
    {if:'pit silver key stuck',do:[{give:'rich silver key'},{unset:'pit silver key stuck'}]},
    {has:'rich silver key',do:[yesNo(B2(15),[
        {move:'N16'},{say:B2(16)},{take:'rich silver key'},{set:'pit silver key stuck'},
        {if:'pit golden key stuck',do:[{give:'rich golden key'},{unset:'pit golden key stuck'}]}])],
      else:[{say:B2(7)},{has:'lockpicks',do:[{say:B2(8)}]},{say:B2(10)}]}]},
  // M12: the skeleton in front of the main portal
  {at:['M12'],on:'face',once:false,do:[{ask:B2(17),options:[
    {text:B2(18),do:[{wait:5},{say:B2(21)}]},{text:B2(19),do:bag},{text:B2(20),do:[]}]}]},
  // R11: the sculpture of Ingerimm in its alcove
  {at:['R11'],on:'face',once:false,do:[yesNo(B2(29),[{wait:5},{say:B2(30)}])]},
  // R18: the brazier with the ring; the other braziers of the same kind
  {at:['R18'],on:'face',once:false,do:[{ask:B2(31),options:[{text:B2(32),do:shiftBrazier},{text:B2(33),do:sift}]}]},
  {at:['L18','F16','B10','D10','F10','M10','R10'],on:'face',once:false,do:[{ask:B2(31),options:[
    {text:B2(32),do:shiftBrazier},{text:B2(33),do:[{wait:5},{say:B2(37)}]}]}]},
  // O10, P10: the rock altar
  {at:['O10','P10'],on:'face',once:false,do:[{say:B2(47)},{pick:'holder:asthenil ring'},
    {has:'asthenil ring',do:vision,else:[{ask:B2(0),options:[{text:B2(48),do:takeCoins},{text:B2(49),do:tithe}]}]}]},
  // Q1: the giant hammer and anvil
  {at:['Q1'],on:'face',once:false,do:[{ask:B2(0),options:[{text:B2(69),do:[{wait:5},{say:B2(71)}]},{text:B2(70),do:[{wait:5},{say:B2(72)}]}]}]},
  // N0: the stone relief of Ingerimm (in the north wall, faced from N1), its runes and torches
  {at:['N0'],on:'face',once:false,do:[{ask:B2(73),options:[
    {text:B2(74),do:[{wait:5},{say:B2(77)}]},
    {text:B2(75),do:[{wait:5},{pick:'holder:runish document'},{has:'runish document',do:[{say:B2(79),fill:['name']}],
      else:[{pick:'best:Read/Write'},{say:B2(78),fill:['name']}]}]},
    {text:B2(76),do:[{if:'pit torches',do:[{say:B2(82)}],else:[{has:'torch',do:light('torch').do,
      else:[{has:'lantern',do:light('lantern').do,else:[{has:'tinderbox',do:light('tinderbox').do,else:[{say:B2(80)}]}]}]}]}]}]}]},
  // the hall before the altar: something sharp underfoot, every time (OUR READING: the program tests every hero and
  // takes the one who failed worst; we take the least agile)
  {at:['O16','P16','O15','P15','P14','O13','P13','O12','P12'],on:'step',once:false,do:[
    {pick:'worst:agility'},{test:'agility',mod:0,pass:[],fail:[{test:'agility',mod:-3,pass:[],
      fail:[{say:B2(83),fill:['name','his']},{hurt:2},{wait:5},{pick:'any'},{say:B2(84),fill:['name']}]}]}]},
  // D7: the corner with rusted tools (SPOIL.DAT list 36); H7: rotted picks and junk (list 37)
  {at:['D7'],on:'step',once:false,do:[{if:'pit tools',do:[{spoil:36}],else:[yesNo(B2(85),[{wait:5},{set:'pit tools'},{spoil:36}])]}]},
  {at:['H7'],on:'step',once:false,do:[{if:'pit junk',do:[{spoil:37}],else:[yesNo(B2(86),[{wait:5},{set:'pit junk'},{spoil:37}])]}]},
  // B12: the rotten chest with the wolf trap; what is left in it is SPOIL.DAT list 38
  {at:['B12'],on:'face',once:false,do:[{if:'pit trap chest',do:[{spoil:38}],else:[yesNo(B2(87),[
    {pick:'holder:lockpicks'},{has:'lockpicks',do:[{say:B2(89),fill:['name','he']},{take:'lockpicks'}],else:[{pick:'any'},{say:B2(88),fill:['name','he']}]},
    {wait:5},{say:B2(90),fill:['name','his','his']},{hurt:'1d2+2'},{sicken:1,chance:10},{wait:5},{say:B2(91),fill:['name']},{set:'pit trap chest'},{spoil:38}])]}]},
  // B16, B15, B13: chests, CHEST.DAT rows 33, 34 and 35
  {at:['B18'],on:'face',once:false,do:shaft},
  {at:['B16'],on:'face',once:false,do:[{chest:33}]},{at:['B15'],on:'face',once:false,do:[{chest:34}]},{at:['B13'],on:'face',once:false,do:[{chest:35}]}
]};
(root.ROA2EVENT_SCRIPTS=root.ROA2EVENT_SCRIPTS||{})[script.map]=script;
if(typeof module!=='undefined'&&module.exports)module.exports=script;
})(typeof window!=='undefined'?window:globalThis);
