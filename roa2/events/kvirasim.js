// Star Trail event script: Kvirasim (town map, 23 x 25): the start of the adventure. On the market the Elvish
// ambassador Elsurion Starlight greets the party (K1; K0 and K5 are the speakers' names), takes it to the tavern <Lovely Meadow> (K2) and asks it to
// find the Salamander Stone (K3); as soon as he has gone, the merchant Sudran Alatzer (K5) makes his own offer (K6,
// K7). Both meetings go into the diary (K4, K8). Between the boxes the two talking scenes play (as the original does:
// ELSUR1/2.BOB with SEQUENCE.LTX lines 0-8, ALATZ1/2.BOB with lines 10-17, each with its voice). A day passes and the party stands at L15, facing west.
// Decoded from the game's own program (STAR.EXE): the town handler for Kvirasim (stub 291, entry 8) and its scene
// routine (0x460). Texts by line number only (K = KVIRASIM.LTX). Squares are the clue book's names.
(function(root){
const K=n=>'KVIRASIM.LTX#'+n;
const sq=(c,r)=>String.fromCharCode(65+c)+(24-r);
// the market squares (the program's list; byte DS:0xd5f says the meeting has happened)
const MARKET=[[14,7],[15,7],[15,8],[16,7],[14,8],[14,9],[15,9],[13,8],[15,6],[15,10]].map(([c,r])=>sq(c,r));
const meeting=[{if:'kvirasim elsurion',do:[],else:[{set:'kvirasim elsurion'},
  {say:K(1),face:2},{say:K(2)},{scene:'ELSURION'},{say:K(3),face:2,who:K(0)},{diary:K(4)},{say:K(6),face:3},{scene:'ALATZER'},{say:K(7),face:3,who:K(5)},{diary:K(8)},
  {wait:1440},{move:sq(11,9),face:3}]}];
const step=(squares,steps)=>({at:squares,on:'step',once:false,do:steps});
const script={map:'KVIRASIM',height:25,start:[],events:[step(MARKET,meeting)]};
(root.ROA2EVENT_SCRIPTS=root.ROA2EVENT_SCRIPTS||{})[script.map]=script;
if(typeof module!=='undefined'&&module.exports)module.exports=script;
})(typeof window!=='undefined'?window:globalThis);
