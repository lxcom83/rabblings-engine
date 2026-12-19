// Star Trail event script: Finster, the Dwarves' town above the Pit. The program has two handlers for the one map
// (FINSTER.MAD): the town outside the Dwarves' gate (level FINSTER) and the Dwarves' own halls behind it (level
// BINGE1). Decoded from the game's own program (STAR.EXE): the two handlers the handler table names for them (see
// FORMATS.md, "Story events in the program"). Texts by line number only (F = FINSTER.LTX). Squares are the clue book's
// names (this map is 32 squares high). Where we could not read the program exactly: OUR READING.
(function(root){
const F=n=>'FINSTER.LTX#'+n,YES='ALL_SECT.LTX#1',NO='ALL_SECT.LTX#2';
const yesNo=(q,yes,fill,no)=>({ask:q,fill,options:[{text:YES,do:yes},{text:NO,do:no||[]}]});

// ---- the Dwarves' wrath. Telling the gate guards that the Pit's key (the rich golden key) was given back while still
// carrying it starts it; the program then lets it grow (OUR READING: the lab grows it by one each time the party
// passes the gate again; the program checks on every step, the lab on the squares by the gate). At 2 armed Dwarves gather; at 3 they kill the party.
const wrath=[{ifCount:'finster wrath',atLeast:3,do:[{say:F(14)},{eachHero:[{hurtTo:0}]}],
  else:[{ifCount:'finster wrath',atLeast:2,do:[{say:F(13)}]}]}];
const growWrath=[{ifCount:'finster wrath',atLeast:1,do:[{count:'finster wrath',by:1}]}];

// ---- the gate (U20) from the town: no Elves (Green, Ice or Silvan), Warlocks or Druids may pass. OUR READING: the
// program skips heroes carrying a mark it keeps per hero (record byte 0xbe, bit 3); the lab does not.
const banned=(cls,line)=>[{pick:'class:'+cls},{ifPicked:'hero',do:[{say:F(8)},{say:F(line),fill:['name']},{set:'finster refused'}]}];
const gateIn=[{unset:'finster refused'},
  ...banned('Silvan Elf',9),{if:'finster refused',do:[],else:banned('Green Elf',9)},{if:'finster refused',do:[],else:banned('Ice Elf',9)},
  {if:'finster refused',do:[],else:banned('Warlock',10)},{if:'finster refused',do:[],else:banned('Druid',11)},
  {if:'finster refused',do:[],else:[{say:F(8)},{say:F(17)},...growWrath,{move:'U19',map:'BINGE1'}]}];

// ---- the gate from inside: whoever still carries the Pit's key is asked whether it was given back.
const gateOut=[{has:'rich golden key',do:[{ask:F(15),options:[
    {text:YES,do:[{ifCount:'finster wrath',atLeast:1,do:[],else:[{setCount:'finster wrath',to:1}]},{move:'U21',map:'FINSTER'}]},
    {text:NO,do:[{say:F(16)}]}]}],
  else:[{move:'U21',map:'FINSTER'}]}];

// ---- the temple (U14): the priest wants the Pit's key back on its hook.
const temple=[{has:'rich golden key',do:[yesNo(F(19),[{take:'rich golden key'},{say:F(20)},{setCount:'finster wrath',to:0}],null,[{say:F(21)}])]}];

// ---- the door at C31: the stairs down into the mountain, to the Pit's first level (BINGE2 J18), a 15 minute climb.
const stairs=[yesNo(F(18),[{wait:15},{move:'J18',map:'BINGE2'}],null,[{move:'C30'}])];

// ---- which door is which place: the town handler's own four squares (stub 13 entry 0, the "use" branch). While the
// Dwarves are angry (DS:0xd71) only the last of them still opens; the others answer F1 and three hours pass, and any
// other door answers F0 ("no answer to your knocking") - in the CD version a place numbered 14 opens instead
// (DS:0x20a2 is the CD flag, the same one that picks LOW47CD over LOW47 in Lowangen). The lab only links the four.
const DOORS={'18,8':2,'21,21':3,'18,29':7,'30,12':10};

const town={map:'FINSTER',height:32,start:[],doors:DOORS,events:[
  {at:['U20'],on:'face',once:false,do:gateIn},
  {at:['U21','U22','T21','V21'],on:'step',once:false,do:wrath}]};
const halls={map:'BINGE1',height:32,start:[],events:[
  {at:['U20'],on:'face',once:false,do:gateOut},
  {at:['U14'],on:'face',once:false,do:temple},
  {at:['C31'],on:'face',once:false,do:stairs},
  {at:['U19','U18','T19','V19'],on:'step',once:false,do:wrath}]};
const reg=root.ROA2EVENT_SCRIPTS=root.ROA2EVENT_SCRIPTS||{};reg.FINSTER=town;reg.BINGE1=halls;
if(typeof module!=='undefined'&&module.exports)module.exports={FINSTER:town,BINGE1:halls};
})(typeof window!=='undefined'?window:globalThis);
