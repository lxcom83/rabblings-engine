// Star Trail event script: Tjolmar (town map, 30 x 25): the door of the Dwarf's house where Ingramosch used to live,
// the way into the final dungeon.
// Decoded from the game's own program (STAR.EXE): the handler the town handler table names for Tjolmar (see FORMATS.md,
// "Story events in the program"). Texts by line number only (T = TJOLMAR.LTX). Squares are the clue book's names.
// Where we could not read the program exactly: OUR READING.
(function(root){
const T=n=>'TJOLMAR.LTX#'+n,YES='ALL_SECT.LTX#1',NO='ALL_SECT.LTX#2';
const yesNo=(q,yes,fill,no)=>({ask:q,fill,options:[{text:YES,do:yes},{text:NO,do:no||[]}]});
const sq=(c,r)=>String.fromCharCode(65+c)+(24-r);

// breaking the door down: the party forces its way in and is put on the first level under the house. OUR READING: a
// hero who joined the party on the way (not one of the player's own) refuses and leaves (T27); the lab only says so.
const breakIn=[{ask:[T(11)],options:[{text:T(12),do:[{set:'tjolmar door broken'},{pick:'random'},
  {move:'\\20',map:'FINAL1'}]},{text:T(13),do:[]}]}];
const breakInFinal=[{move:'\\20',map:'FINAL1'}];

// the Dwarf at the door (the party carries the Salamander Stone): three answers, then a second question. Asking for Ingramosch: "he doesn't live here anymore"
// (T10); being rude: "bug off" (T8); the truth: "go to the temple" (T9). After any of them the party may break the door.
const dwarf=[{ask:T(0),options:[
  {text:T(1),do:[{say:T(10)},...breakIn]},
  {text:T(2),do:[{ask:T(4),options:[{text:T(5),do:[{say:T(10)},...breakIn]},{text:T(6),do:[]},{text:T(7),do:[{say:T(8)},...breakIn]}]}]},
  {text:T(3),do:[{say:T(9)},...breakIn]}]}];

// without the Salamander Stone nobody answers and the door is sealed by magic (T14, T15): Analyze (10 astral points)
// shows a powerful lock spell (T24); Foramen (2) cannot break it (T25). Only with the Stone (its power is felt at the
// door, T0) does the Dwarf open.
const sealed=[yesNo(T(14),[{say:T(15)},{ask:T(17),options:[
  {text:T(18),do:[{say:T(21)},{pick:'chooser'},{ifAstral:10,do:[{say:T(24),fill:['name']},{wait:10}],else:[{say:T(23),fill:['name']}]}]},
  {text:T(19),do:[{say:T(21)},{pick:'chooser'},{ifAstral:2,do:[{say:T(25),fill:['name','he']}],else:[{say:T(23),fill:['name']}]}]},
  {text:T(20),do:[]}]}])];

const face=(squares,steps)=>({at:squares,on:'face',once:false,do:steps});
const script={map:'TJOLMAR',height:25,start:[],events:[
  face([sq(5,10)],[{if:'tjolmar door broken',do:breakInFinal,else:[{has:'Salamander Stone',do:dwarf,else:sealed}]}])]};

if(typeof module==='object'&&module.exports)module.exports=script;
else (root.ROA2EVENT_SCRIPTS=root.ROA2EVENT_SCRIPTS||{})[script.map]=script;
})(this);
