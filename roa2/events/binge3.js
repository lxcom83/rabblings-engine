// Star Trail event script: the Dwarven Pit, second level (map BINGE3).
// Decoded from the game's own program (STAR.EXE): this level's handler is the routine the dungeon handler table names for
// BINGE3 (see FORMATS.md, "Story events in the program"); the rat holes and the chimney shaft are routines all levels of
// the Pit share, with their texts in BINGE.LTX. Texts are the game's own, by line number (B3 = BINGE3.LTX, BX = BINGE.LTX).
// Squares are the clue book's names (column letter, row number counted from the bottom). `on:'step'` events run when the
// party walks onto the square; `on:'face'` ones when the party uses the object in front of it.
// Where we could not read the program exactly, the line says OUR READING.
(function(root){
const B3=n=>'BINGE3.LTX#'+n,BX=n=>'BINGE.LTX#'+n,YES='ALL_SECT.LTX#1',NO='ALL_SECT.LTX#2';
const yesNo=(q,yes,fill)=>({ask:q,fill,options:[{text:YES,do:yes},{text:NO,do:[]}]});
// the program names squares by column and row from the top; the clue book counts rows from the bottom (20 rows)
const sq=(c,r)=>String.fromCharCode(65+c)+(19-r);

// ---- the three crossbow traps (D1, J3, O1) ----
// Walking onto a trap square, a hero looks out for it (Perception, +8, easier for each trap already found: -3 for the
// first, -2 for the others). Found, the trap shows on the map and the hero learns from it. Traps 2 and 3 then shoot
// unless the lever at G6 (trap 2) is pulled, or unless the floor plate at F9 has not been pressed (trap 3).
const TRAPS={1:{found:'pit2 trap 1 found',at:[3,18]},2:{found:'pit2 trap 2 found',at:[9,16],sprung:'pit2 trap 2 passed'},
  3:{found:'pit2 trap 3 found',at:[14,18],sprung:'pit2 trap 3 passed'}};
const findTrap=n=>[{set:TRAPS[n].found},{cell:sq(...TRAPS[n].at),model:9}];
const lookOut=n=>[{if:TRAPS[n].found,do:[],else:[{pick:'any'},bonus(n,1,8)]}];
// the difficulty: 8, less 3 if trap 1 is found and 2 for each of traps 2 and 3
const bonus=(n,k,mod)=>k>3?spot(n,mod):{if:TRAPS[k].found,do:[bonus(n,k+1,mod-(k===1?3:2))],else:[bonus(n,k+1,mod)]};
function spot(n,mod){return {test:'Perception',mod,pass:[...findTrap(n),{xp:mod},{say:B3(2),fill:['name','name']}]};}   // OUR READING: xp = the test's difficulty
const shoot=n=>{const t=TRAPS[n];return {if:t.sprung,do:[],else:[
  {if:t.found,do:[{say:B3(4),fill:['name','his','him','he']}],
    else:[{test:'agility',mod:4,pass:[{say:B3(5),fill:['name','him','he','him']}],
      fail:[{say:B3(6),fill:['name','he','he']},{hurt:'1d6+6'}]}]},
  {set:t.sprung},...findTrap(n)]};};
const trap2Armed=[{if:'pit2 lever G6',do:[],else:[shoot(2)]}];
const trap3Armed=[{if:'pit2 floor plate',do:[shoot(3)],else:[]}];

// ---- the sealed room (Q8-S10): a block falls behind the party at S8; the air runs out unless they get out ----
const AIR=[{ifCount:'pit2 air',atLeast:1,do:[{count:'pit2 air',by:1},
  {ifCount:'pit2 air',atLeast:18,do:[{say:B3(61)},{hurt:'1d11+9',who:'all'}],
    else:[{ifCount:'pit2 air',atLeast:12,do:[{ifCount:'pit2 air',atLeast:13,do:[],else:[{say:B3(60)},{hurt:'1d11+9',who:'all'}]}],
      else:[{ifCount:'pit2 air',atLeast:5,do:[{ifCount:'pit2 air',atLeast:6,do:[],else:[{say:B3(59)},{hurt:'1d11+9',who:'all'}]}],else:[]}]}]}]}];
const startAir=[{setCount:'pit2 air',to:1}];
const blockFalls=[{if:'pit2 block',do:[],else:[{cell:'S7',model:14},{say:B3(7)},{set:'pit2 block'}]}];

// The crank mechanism on the east wall (T9).
const turnOn=n=>n?[{ask:B3(0),options:[{text:B3(13),do:[{say:B3(15),fill:['name']},...turnOn(n-1)]},{text:B3(14),do:lookClose}]}]
  :[{say:B3(15),fill:['name']}];
const out=[{setCount:'pit2 air',to:0},{set:'pit2 crank done'},{unset:'pit2 crank in'}];
const lookClose=[{pick:'best:Locks'},{say:B3(16),fill:['name']},{say:B3(17)},
  {has:'chain',do:[{pick:'holder:chain'},{say:B3(18),fill:['name']},{wait:120},{say:B3(19),fill:['name']},{take:'chain'},
      {cell:'Q11',model:0},...out],                                               // the far block goes up: Q11 is open
    else:[{has:'rope',do:[{pick:'holder:rope'},{say:B3(20),fill:['name','he']},{wait:300},
        {ifParty:2,do:[{say:B3(21),fill:['name','text:'+B3(22),'name']}],else:[{say:B3(21),fill:['name','text:'+B3(23),'name']}]},{take:'rope'},{move:'Q12'},...out],
      else:startAir}]}];
const crank=[{pick:'any'},{if:'pit2 crank done',do:[],else:[{if:'pit2 crank in',do:turnOn(4),
  else:[{ask:B3(0),options:[{text:B3(9),do:[{say:B3(11)}]},{text:B3(10),do:[
    {has:'crank',do:[{pick:'holder:crank'},{say:B3(12),fill:['name','he']},{take:'crank'},{set:'pit2 crank in'}],
      else:[{say:B3(24)},...startAir]}]}]}]}]}];

// ---- the lever at L12 drops the floor of the hall J13-M16 into a pit; five figures attack (FIGHT.LST TRAP1) ----
const pit=[];for(let r=3;r<7;r++)for(let c=9;c<13;c++)pit.push(sq(c,r));
const trapdoor=[{if:'pit2 trapdoor',do:[],else:[{say:B3(56)},{set:'pit2 trapdoor'},
  {cell:pit,model:15},{cell:'L12',model:18},{cell:'J13',model:17},{hurt:'1d2',who:'all'},{say:B3(57)},{fight:'TRAP1'}]}];
// Climbing the ramp out of the pit (J14 onto J13): the least agile hero tries; each slip makes the next try easier,
// and after four slips the ramp no longer throws anyone.
const climb=mod=>[{pick:'worst:agility'},{test:'agility',mod,pass:[],fail:[{count:'pit2 ramp slips',by:1},
  {say:B3(58),fill:['name','he','his']},{hurt:'1d2+2'},{move:'J14'}]}];
const ramp=[{if:'pit2 trapdoor',do:[{ifCount:'pit2 ramp slips',atLeast:4,do:[],else:[
  {ifCount:'pit2 ramp slips',atLeast:3,do:climb(-1),else:[{ifCount:'pit2 ramp slips',atLeast:2,do:climb(0),
    else:[{ifCount:'pit2 ramp slips',atLeast:1,do:climb(1),else:climb(2)}]}]}]}],else:[]}];

// ---- the Gnome Mumpitz in the chest at O18 ----
// The program keeps a score of how rude the party is (interrupting is fine; waiting, a poor present, not giving names
// and laughing add to it, attacking adds two). It decides where his spell sends the party afterwards.
const rude=n=>({count:'pit2 gnome rude',by:n});
const soften=[{say:B3(35)},rude(2),{set:'pit2 gnome attacked'}];           // OUR READING: the program also wears down
                                                                           // every weapon the party carries (not done here)
const present=[{pick:'chooser'},{giveAway:B3(41),fill:['name'],worth:500,good:[],poor:[rude(1)]},{say:B3(42),fill:['name']}];
const second=[{if:'pit2 gnome attacked',
  do:[{ask:B3(36),options:[{text:B3(37),do:[{say:B3(39)},rude(1)]},{text:B3(38),do:present}]}],
  else:[{ask:B3(36),options:[{text:B3(37),do:[{say:B3(39)},rude(1)]},{text:B3(38),do:present},{text:B3(33),do:soften}]}]}];
// where the spell puts the party: the game splits the party when the score is 1 or more; the lab keeps one party
// together and goes where the program puts the first group (OUR READING for the lab)
const sendAway=[{ifCount:'pit2 gnome rude',atLeast:3,do:[{move:'K18'}],
  else:[{ifCount:'pit2 gnome rude',atLeast:2,do:[{move:'J15',map:'BINGE2'}],else:[{move:'S6'}]}]}];
const gnome=[{wait:5},{say:B3(29)},
  {ask:B3(30),options:[{text:B3(31),do:[]},{text:B3(32),do:[{say:B3(34)}]},{text:B3(33),do:soften}]},
  ...second,
  {ask:B3(43),options:[{text:B3(44),do:[{say:B3(46)}]},{text:B3(37),do:[{say:B3(47)},rude(1)]},{text:B3(45),do:[{say:B3(48)},rude(2)]}]},
  {say:B3(49)},{say:B3(52)},
  {riddle:B3(53),answerFrom:B3(55),tries:3,pass:[{say:B3(54)},{give:'rich silver key'},{set:'pit2 riddle'}],fail:[{say:B3(55)}]},
  {say:B3(50)},...sendAway,{say:B3(51)},{set:'pit2 gnome'}];
const vialChest=[{if:'pit2 gnome',do:[{if:'pit2 riddle',do:[{say:B3(28)}],else:[{spoil:39}]}],
  else:[yesNo(B3(27),gnome)]}];

// ---- rat holes (shared by the Pit's levels; BINGE.LTX) ----
// Each hole: look, reach in, or hold a torch to it. Hole 1 (A16) holds a box with jewels and money, hole 2 (J9) a rat
// trap; once done, a hole only bites.
// OUR READING: where a hero is bitten or cut, the program also gives a sickness (not done here yet).
const bitten=[{say:BX(8),fill:['name','he','him']},{hurt:2}];
const hole=(n,flag)=>{const reach=n===1
  ? [{test:'dexterity',mod:3,pass:[{say:BX(10),fill:["name's",'he']},{give:'jewels'},{money:573},{set:flag}],
      fail:[{say:BX(11),fill:["name's",'he','he','him']},{hurt:2}]}]
  : [{test:'dexterity',mod:4,pass:[{say:BX(12),fill:['name','he','name','his']},{hurt:'1d4+2'},{set:flag},
        {ifParty:2,do:[{say:BX(14),fill:['name','name']}],else:[{say:BX(13),fill:['name']}]}],
      fail:[{say:BX(15),fill:['name','his','he','him']},{hurt:2}]}];
  const menu=k=>k?[{ask:BX(19),options:[
      {text:BX(4),do:[{say:BX(7)},...menu(k-1)]},
      {text:BX(5),do:[{pick:'any'},{if:flag,do:[{chance:3,do:bitten,else:[{say:BX(9),fill:['name','his']}]}],else:reach},{wait:5}]},
      {text:BX(6),do:[{has:'torch',do:[{chance:3,do:[{say:BX(17)}],else:[{say:BX(18)}]},{wait:5}],else:[{say:BX(20)}]}]}]}]:[];
  return [{say:BX(3)},...menu(3)];};

// ---- the chimney shaft at B18 (shared by the Pit's levels): iron clamps lead up to BINGE2 and down to BINGE4 ----
const shaft=[{ask:BX(34),options:[
  {text:BX(35),do:[{wait:15},{say:BX(42)},{move:'C18',map:'BINGE2'}]},
  {text:BX(36),do:[{wait:15},{say:BX(43)},{move:'C18',map:'BINGE4'}]}]}];

const script={map:'BINGE3',height:20,
start:[],
events:[
  // traps: stepping on, and examining a found trap
  {at:[sq(3,18)],on:'step',once:false,do:lookOut(1)},
  {at:[sq(9,16)],on:'step',once:false,do:[...lookOut(2),...trap2Armed]},
  {at:[sq(14,18)],on:'step',once:false,do:[...lookOut(3),...trap3Armed]},
  {at:[sq(3,18),sq(9,16),sq(15,18)],on:'face',once:false,do:[{pick:'any'},{say:B3(3),fill:['name']}]},
  // F9: the floor plate (it arms and disarms trap 3); G6: the lever that stops trap 2 (it says nothing)
  {at:[sq(5,10)],on:'step',once:false,do:[{pick:'any'},{if:'pit2 floor plate',do:[{unset:'pit2 floor plate'}],else:[{set:'pit2 floor plate'}]},
    {say:B3(1),fill:['name','his']}]},
  {at:[sq(6,13)],on:'face',once:false,do:[{if:'pit2 lever G6',do:[{unset:'pit2 lever G6'}],else:[{set:'pit2 lever G6'}]}]},
  // L12: the lever over the hall
  {at:[sq(11,7)],on:'face',once:false,do:trapdoor},
  // the ramp out of the pit
  {at:[sq(9,5)],on:'step',once:false,do:[{set:'pit2 ramp top'}]},
  {at:[sq(9,6)],on:'step',once:false,do:[{if:'pit2 ramp top',do:[{unset:'pit2 ramp top'},...ramp],else:[]}]},
  // Q16: the slab that does nothing (said once); Q18: the wardrobe (said once)
  {at:[sq(16,3)],on:'step',once:false,do:[{if:'pit2 slab',do:[],else:[{set:'pit2 slab'},{say:B3(25)}]}]},
  {at:[sq(16,1)],on:'face',once:false,do:[{if:'pit2 wardrobe',do:[],else:[{set:'pit2 wardrobe'},{wait:5},{say:B3(26)}]}]},
  // S8: the falling block; S7: the block once down; the room behind it and the crank at T9
  {at:[sq(18,11)],on:'step',once:false,do:blockFalls},
  {at:['S7'],on:'face',once:false,do:[{if:'pit2 block',do:[{say:B3(8)}],else:[]}]},
  {at:[sq(16,9),sq(16,10),sq(16,11),sq(17,9),sq(17,10),sq(17,11),sq(18,9),sq(18,10)],on:'step',once:false,do:AIR},
  {at:[sq(19,10)],on:'face',once:false,do:crank},
  // chests: D9, B14, D14, O13 are CHEST.DAT rows 36-39; O18 is the Gnome's chest
  {at:[sq(3,10)],on:'face',once:false,do:[{chest:36}]},{at:[sq(1,5)],on:'face',once:false,do:[{chest:37}]},
  {at:[sq(3,5)],on:'face',once:false,do:[{chest:38}]},{at:[sq(14,6)],on:'face',once:false,do:[{chest:39}]},
  {at:[sq(14,1)],on:'face',once:false,do:vialChest},
  // rat holes and the chimney
  {at:[sq(0,3)],on:'face',once:false,do:hole(1,'pit2 hole 1')},
  {at:[sq(9,10)],on:'face',once:false,do:hole(2,'pit2 hole 2')},
  {at:[sq(1,1)],on:'face',once:false,do:shaft}
]};
script.shaft=shaft;
(root.ROA2EVENT_SCRIPTS=root.ROA2EVENT_SCRIPTS||{})[script.map]=script;
if(typeof module!=='undefined'&&module.exports)module.exports=script;
})(typeof window!=='undefined'?window:globalThis);
