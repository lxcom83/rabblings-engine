// Star Trail event script: the Dwarven Pit, fifth level, in its two states: BINGE6A (the basin drained, after the wheel
// on the level above was turned) and BINGE6B (the basin full of water). The program uses one handler for both.
// Decoded from the game's own program (STAR.EXE): the handler the dungeon handler table names for BINGE6A/6B (see
// FORMATS.md, "Story events in the program"). Texts by line number only (B6 = BINGE6.LTX). Squares are the clue book's
// names. Where we could not read the program exactly: OUR READING.
(function(root){
const B6=n=>'BINGE6.LTX#'+n,YES='ALL_SECT.LTX#1',NO='ALL_SECT.LTX#2';
const yesNo=(q,yes,fill,no)=>({ask:q,fill,options:[{text:YES,do:yes},{text:NO,do:no||[]}]});
const sq=(c,r)=>String.fromCharCode(65+c)+(19-r);
const range=(a,b)=>{const o=[];for(let i=a;i<=b;i++)o.push(i);return o;};

// ---- the steps into the basin (B12 and B7), flooded basin only. A sooty hero washes first (charisma back up by 2);
// then everyone must swim: a Dwarf refuses outright, others take a Swim test. The program leaves non-swimmers behind
// at the top of the basin; OUR READING: the lab keeps the party together and only shows the text.
const wash=[{if:'pit soot',do:[{pick:'any'},{say:B6(15),fill:['name','his','his']},{attr:'charisma',by:2,who:'all'},{unset:'pit soot'}]}];
const swim=[{unset:'pit5 nonswimmer'},{eachHero:[{ifClass:'Dwarf',do:[{say:B6(1),fill:['name']},{set:'pit5 nonswimmer'}],
  else:[{test:'Swim',mod:0,pass:[],fail:[{say:B6(2),fill:['name']},{set:'pit5 nonswimmer'}]}]}]},
  {if:'pit5 nonswimmer',do:[{say:B6(17)}]}];
const enterBasin=[{if:'pit5 in water',do:[],else:[...wash,...swim,{set:'pit5 in water'}]}];
const leaveBasin=[{unset:'pit5 in water'}];

// ---- diving in the basin: on each water square there is a 1 in 10 chance of something. Half of those: nothing seen.
// Otherwise something soft: it slips away (3 in 5), something grabs the diver and the party flees the water to B6
// (1 in 5), or, once, the magic waterskin. OUR READING: the diver is any non-Dwarf (Dwarves refuse the water) (1 in 5; after it is taken this counts as slipping away).
const slip=[{say:B6(5),fill:['name']}];
const grabbed=[{say:B6(6),fill:['name','him','He','He','he','name']},{say:B6(7)},{unset:'pit5 in water'},{move:'B6'}];
const skin=[{if:'pit5 waterskin',do:slip,else:[yesNo(B6(8),[{give:'waterskin (magic)'},{set:'pit5 waterskin'}],['name','his','he','he','name'])]}];
const dive=[{chance:10,do:[{pick:'notclass:Dwarf'},{chance:2,do:[{say:B6(3),fill:['name','he']}],
  else:[{say:B6(4),fill:['name','he','his']},{chance:5,do:grabbed,else:[{chance:4,do:skin,else:slip}]}]}]}];

// ---- the stone slab at E17 (drained basin): it takes 1d3+1 tries to give up; with a crowbar it comes away and shows
// a stairway down (E17 becomes model 9). OUR READING: the tries are drawn as "try again" prompts.
const lever=[{say:B6(14)},{set:'pit5 slab'},{cell:sq(4,2),model:9},{move:sq(4,3)}];
const tryAgain=n=>n<=0?[{pick:'best:Locks'},{say:B6(13),fill:['name']},
  {has:'crowbar',do:[{ask:[B6(0),B6(11)],options:[{text:YES,do:[{say:B6(10)}]},{text:B6(12),do:lever}]}]}]
  :[{has:'crowbar',do:[{ask:[B6(0),B6(11)],options:[{text:YES,do:[{say:B6(10)},...tryAgain(n-1)]},{text:B6(12),do:lever}]}],
    else:[yesNo([B6(0),B6(11)],[{say:B6(10)},...tryAgain(n-1)])]}];
const slab=[{if:'pit5 slab',do:[],else:[yesNo(B6(9),[{say:B6(10)},{chance:3,do:tryAgain(1),else:[{chance:2,do:tryAgain(2),else:tryAgain(3)}]}])]}];

// ---- the stairway under the slab leads to BINGE7 P18; the stairs up at A1 lead to BINGE5 K1.
const down=[{if:'pit6 leathers out',do:[{say:B6(20)}],else:[{move:'P18',map:'BINGE7'}]}];   // walled up while the leathers are out of their chest
const up=[{move:'K1',map:'BINGE5'}];

const water=[];for(let r=3;r<=16;r++)for(let c=2;c<=6;c++)water.push(sq(c,r));
const shared=[{at:['B13','B6'],on:'step',once:false,do:leaveBasin}];
const A={map:'BINGE6A',height:20,start:[],events:[...shared,
  {at:['E17'],on:'face',once:false,do:[{if:'pit5 slab',do:down,else:slab}]},
  {at:['E17'],on:'step',once:false,do:[{if:'pit5 slab',do:down,else:slab}]},
  {at:['A1'],on:'face',once:false,do:up}]};
const B={map:'BINGE6B',height:20,start:[],events:[...shared,
  {at:['B12','B7'],on:'step',once:false,do:enterBasin},
  {at:water,on:'step',once:false,do:dive},
  {at:['A1'],on:'face',once:false,do:up}]};
const reg=root.ROA2EVENT_SCRIPTS=root.ROA2EVENT_SCRIPTS||{};reg.BINGE6A=A;reg.BINGE6B=B;
if(typeof module!=='undefined'&&module.exports)module.exports={BINGE6A:A,BINGE6B:B};
})(typeof window!=='undefined'?window:globalThis);
