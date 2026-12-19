// Star Trail event script: Tiefhusen (town map, 42 x 41): Hensger, the red-haired guide on the meadow who, for a fee
// he makes up as you talk, leads the party at dawn into the vaults under the old Phex temple; the closed temple; the
// harbour the Orcs have shut.
// Decoded from the game's own program (STAR.EXE): the handler the town handler table names for Tiefhusen (see
// FORMATS.md, "Story events in the program"). Texts by line number only (T = TIEFHUS.LTX). Squares are the clue book's
// names. Where we could not read the program exactly: OUR READING.
(function(root){
const T=n=>'TIEFHUS.LTX#'+n,YES='TIEFHUS.LTX#68',NO='TIEFHUS.LTX#69';
const sq=(c,r)=>String.fromCharCode(65+c)+(40-r);
const menu=(q,opts)=>({ask:q,options:opts.map(([t,d])=>({text:t,do:d}))});
const fee=n=>({count:'hensger fee',by:n});

// the price: every answer moves Hensger's fee (in ducats) up or down; at least 1. Agreed and paid: T54; too little money:
// T53 (come back tomorrow with it; the deal stands); refused: the fee rises by 20 (T78).
const price=[{ifCount:'hensger fee',atLeast:1,do:[],else:[{setCount:'hensger fee',to:1}]},
  {ask:T(52),fill:['count:hensger fee'],options:[
    {text:YES,do:[{ifMoney:{var:'hensger fee',times:100},do:[{money:{var:'hensger fee',times:-100}},{say:T(54)},{set:'hensger paid'}],
      else:[{say:T(53)},{set:'hensger agreed'}]}]},
    {text:NO,do:[fee(20),{say:T(78)}]}]}];
const deal=menu(T(43),[[T(49),[fee(10),...price]],[T(50),price],[T(51),[]]]);
// the last answer: brushing him off makes an enemy of him (T48), otherwise the talk turns to the price
const last=q=>menu(q,[[q===T(40)?T(44):T(45),[{say:T(48)},{set:'hensger offended'}]],
  [q===T(40)?T(45):T(46),[fee(10),deal]],[q===T(40)?T(46):T(47),[deal]]]);
const hostile=[last(T(40))],about=[last(T(42))],howMuch=[last(T(41))];
const talk=[{say:T(23)},{setCount:'hensger fee',to:0},menu(T(24),[
  [T(25),[fee(20),menu(T(28),[[T(29),[fee(30),...hostile]],[T(30),about],[T(31),[fee(-15)]]])]],
  [T(26),[fee(10),menu(T(32),[[T(34),howMuch],[T(35),[fee(20),...hostile]],[T(36),about]])]],
  [T(27),[fee(30),menu(T(33),[[T(37),[fee(35),...about]],[T(38),[fee(-10)]],[T(39),[fee(30),...hostile]]])]]])];

// paid: at dawn Hensger leads the party to the temple ruin (T55): go in, or argue (T59: play along or get away). Down
// below he leaves them alone in the vault (T58, T79). OUR READING: the program waits for the next sunrise; the lab goes
// at once.
const goIn=[{say:T(58)},{set:'hensger led'},{move:'Q9',map:'PHEXTEMP'},{say:T(79)}];
const dawn=[{ask:[T(55)],options:[{text:T(56),do:goIn},{text:T(57),do:[{ask:[T(59)],options:[{text:T(60),do:goIn},{text:T(61),do:[]}]}]}]}];

// the old drunk in the tavern (the program's tavern routine calls this town's scene): buy him a drink (T1, 1 heller)
// or not (T2, T3). Each round (1 heller each, when the party has it) he tells more (T4-T16), unless the party leaves
// (T18, T20, T22). Hearing him out is what brings Hensger to the meadow. OUR READING: the program offers him in the
// town's tavern; the lab offers him in every Tiefhusen tavern.
const round=[{ifMoney:1,do:[{money:-1}]}];
const drunk=[{if:'tiefhusen drunk',do:[],else:[menu(T(0),[[T(1),[...round,{say:T(4)},{say:T(5)},
  menu(T(6),[[T(17),[...round,{say:T(7)},{say:T(8)},menu(T(9),[[T(19),[...round,{say:T(10)},{say:T(11)},
    menu(T(12),[[T(21),[...round,{say:T(13)},{say:T(14)},{say:T(15)},{say:T(16)},{set:'tiefhusen drunk'}]],[T(22),[]]])]],[T(20),[]]])]],[T(18),[]]])]],
  [T(2),[{say:T(3)}]]])]}];
const hensger0=[{if:'hensger offended',do:[{say:T(77)}],else:[{if:'hensger paid',do:[{if:'hensger led',do:[{say:T(75)}],else:dawn}],else:[{if:'hensger agreed',do:price,else:talk}]}]}];
// Hensger lies on the meadow only once the drunk has told his tale
const hensger=[{if:'tiefhusen drunk',do:hensger0}];

const step=(squares,steps)=>({at:squares,on:'step',once:false,do:steps});
const face=(squares,steps)=>({at:squares,on:'face',once:false,do:steps});
// a night at a Tiefhusen inn after Hensger was offended (the program's inn routine calls this town's night scene): he
// takes his revenge. Bailiffs wait in the room (T62-T64): the party is wanted for a crime, tied up (T65), loses 2..10
// life each and is carted off to Gashok (town 2, square O20 by the market), where the bailiffs leave it asleep in a
// room at the inn (T65). Otherwise a band of Orcs bursts in (T66) and their
// officer does not fall for any trick (T67): the party dies. OUR READING: which of the two follows a byte the program
// also uses for its pictures; we take the arrest when the party lacks the Order of Anathema's document (the murder
// in Gashok is then unproven) and the Orcs when it has it.
const night=[{if:'hensger offended',do:[{has:'document of the Anathematizer Order',
  do:[{say:T(66)},{say:T(67)},{hurt:999,who:'all'}],
  else:[{say:T(62)},{say:T(63)},{say:T(64)},{say:T(65)},{hurt:'1d9+1',who:'all'},{set:'tiefhusen arrested'},{move:'O20',map:'GASHOK'}]}]}];
const script={map:'TIEFHUS',height:41,start:[],night,tavern:drunk,events:[
  step([sq(28,7)],hensger),
  step([sq(14,9)],[{say:T(73)}])]};

if(typeof module==='object'&&module.exports)module.exports=script;
else (root.ROA2EVENT_SCRIPTS=root.ROA2EVENT_SCRIPTS||{})[script.map]=script;
})(this);
