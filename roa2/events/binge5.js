// Star Trail event script: the Dwarven Pit, fourth level (map BINGE5): the lava hole, the wheel and the brook, the
// glowing fur on the walls and the four statues.
// Decoded from the game's own program (STAR.EXE): the handler the dungeon handler table names for BINGE5 (see FORMATS.md,
// "Story events in the program"). Texts by line number only (B5 = BINGE5.LTX, BX = BINGE.LTX). Squares are the clue
// book's names. Where we could not read the program exactly: OUR READING.
(function(root){
const B5=n=>'BINGE5.LTX#'+n,BX=n=>'BINGE.LTX#'+n,YES='ALL_SECT.LTX#1',NO='ALL_SECT.LTX#2';
const yesNo=(q,yes,fill,no)=>({ask:q,fill,options:[{text:YES,do:yes},{text:NO,do:no||[]}]});
const sq=(c,r)=>String.fromCharCode(65+c)+(19-r);
const range=(a,b)=>{const o=[];for(let i=a;i<=b;i++)o.push(i);return o;};

// ---- the hole at C16: throw something in (the Dwarves' god takes it as an offering: +10 to the running score),
// or rappel down a little (rope). Fire powder wakes the lava: get out in time or everyone is burned (1d11+4).
const lava=[{say:B5(5)},{ask:B5(0),options:[
  {text:B5(6),do:[{move:sq(4,4)},{say:B5(8)}]},
  {text:B5(7),do:[{say:B5(9)},{hurt:'1d11+4',who:'all'}]}]}];
const throwIn=[{pick:'chooser'},{giveAway:B5(4),fill:['name'],worth:0,good:[],poor:[]},
  {ifGiven:'fire powder',do:[{count:'pit favour',by:10},...lava],else:[{count:'pit favour',by:10},{say:B5(10)}],none:[]}];
const rappel=[{pick:'holder:rope'},{say:B5(11),fill:['name','he']}];
const hole=[{has:'rope',do:[{ask:B5(0),options:[{text:B5(1),do:throwIn},{text:B5(2),do:rappel}]}],
  else:[yesNo(B5(1),throwIn)]}];            // OUR READING: the program words this "Do you want to throw something down the hole"

// ---- the wheel at K16 drains the brook (the program lays bridges and a dry bed) and changes where the stairs at L1
// lead (the lab's stairs are not changed). It cannot be turned back.
const drain=[{cell:[sq(1,8),sq(9,8),sq(10,18)],model:12},{cell:sq(10,8),model:13},
  {cell:range(2,8).map(c=>sq(c,8)).concat(range(9,17).map(r=>sq(10,r))),model:11}];
const wheel=[{pick:'any'},{if:'pit4 drained',do:[{say:B5(15),fill:['his','name']}],
  else:[yesNo(B5(13),[{say:B5(14),fill:['name']},{set:'pit4 drained'},...drain,{wait:5}],['name','his'])]}];

// ---- the brook while it flows: anyone sooty from the shaft washes it off (charisma back up by 2)
const wash=[{if:'pit4 drained',do:[],else:[{if:'pit soot',do:[{pick:'any'},{say:B5(29),fill:['name','his','his']},
  {attr:'charisma',by:2,who:'all'},{unset:'pit soot'}]}]}];

// ---- the glowing fur on the walls (G13/H13 and J13/K13; salt at I13). A hero who slips catches the fur on the hands;
// the other kind of wall takes it off again. OUR READING: the program keeps a stage per hero and the fur grows
// over time (BINGE.LTX lines 22-33); the lab keeps one mark for the party and does not grow it.
const torch=burn=>[yesNo(B5(17),[{has:'torch',do:burn,else:[{has:'lantern',do:burn,else:[{has:'tinderbox',do:burn,else:[{say:B5(28)}]}]}]}])];
const furWall=k=>{const catchIt=k===1?'pit4 fur A':'pit4 fur B',cures=k===1?'pit4 fur B':'pit4 fur A';
  const burn=k===1?[{say:B5(25)},{set:'pit4 burned'},{cell:[sq(9,6),sq(10,6)],model:1}]:[{say:B5(18)}];
  return [{if:cures,do:[{pick:'any'},{say:B5(16),fill:['name','his']},{unset:cures}],
    else:[{if:'pit4 burned',do:[],else:[{pick:'any'},{test:'agility',mod:2,
      fail:[{say:B5(19)},{say:B5(20),fill:['name','he','him']},{set:catchIt},
        ...(k===1?[{say:B5(26),fill:['his']}]:[{say:B5(21),fill:['his']},{has:'water skin',do:[yesNo(B5(22),[{say:B5(23),fill:['name','his']}])]}])],
      pass:[{say:B5(19)},...torch(burn)]}]}]}];};

// ---- the four statues at the fountain come alive: four Gargoyles (MONSTER.DAT 97 and 96). Beaten, they stay broken.
const statues=[{if:'pit4 statues',do:[],else:[{say:B5(27)},{fight:{like:'TRAP1',monsters:[[97,1],[96,3]]}},{set:'pit4 statues'},
  {cell:[sq(3,12),sq(5,12),sq(5,14),sq(3,14)],model:19}]}];

const script={map:'BINGE5',height:20,start:[],events:[
  {at:[sq(2,3)],on:'face',once:false,do:hole},
  {at:[sq(10,3)],on:'face',once:false,do:wheel},
  ...range(2,8).map(c=>({at:[sq(c,8)],on:'step',once:false,do:wash})),
  ...range(9,17).map(r=>({at:[sq(10,r)],on:'step',once:false,do:wash})),
  {at:[sq(6,6),sq(7,6)],on:'face',once:false,do:furWall(0)},
  {at:[sq(9,6),sq(10,6)],on:'face',once:false,do:furWall(1)},
  {at:[sq(8,6)],on:'face',once:false,do:[{say:B5(24)}]},
  {at:['D7','F7','D5','F5','E7','D6','F6','E5','E6'],on:'face',once:false,do:statues},
  // G16: six figures in worn leather attack (a Zombie and five undead Dwarves, MONSTER.DAT 115 and 95), once;
  // then what they leave lies there (SPOIL.DAT list 41)
  {at:[sq(6,3)],on:'step',once:false,do:[{if:'pit4 ambush',do:[{spoil:41}],
    else:[{say:B5(12)},{fight:{like:'TRAP1',monsters:[[115,1],[95,5]]}},{set:'pit4 ambush'},{spoil:41}]}]},
  // the rat hole at I19 (the healing potion; BINGE.LTX)
  {at:[sq(8,0)],on:'face',once:false,do:[{say:BX(3)},{ask:BX(19),options:[{text:BX(4),do:[{say:BX(7)}]},
    {text:BX(5),do:[{pick:'any'},{if:'pit4 potion',do:[{chance:3,do:[{say:BX(8),fill:['name','he','him']},{hurt:2}],
      else:[{say:BX(9),fill:['name','his']}]}],else:[{say:BX(16),fill:['name']},{give:'healing potion'},{set:'pit4 potion'}]},{wait:5}]},
    {text:BX(6),do:[{has:'torch',do:[{chance:3,do:[{say:BX(17)}],else:[{say:BX(18)}]},{wait:5}],else:[{say:BX(20)}]}]}]}]},
  // the chimney shaft (B18): up to BINGE4, down to BINGE7
  {at:[sq(1,1)],on:'face',once:false,do:[{ask:BX(34),options:[
    {text:BX(35),do:[{wait:15},{say:BX(42)},{move:'C18',map:'BINGE4'}]},
    {text:BX(36),do:[{wait:15},{say:BX(43)},{move:'C18',map:'BINGE7'}]}]}]}
]};
(root.ROA2EVENT_SCRIPTS=root.ROA2EVENT_SCRIPTS||{})[script.map]=script;
if(typeof module!=='undefined'&&module.exports)module.exports=script;
})(typeof window!=='undefined'?window:globalThis);
