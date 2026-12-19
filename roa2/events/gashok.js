// Star Trail event script: Gashok (town map, 21 x 32): the hunt for the Order of Anathema, the fanatics who burnt the
// miller's mill. Valpor of Kuslik, who knows everyone; Erholt of Tiefhusen; Deregorn of Thunderbrook, their leader, whose
// house holds the order's document; and the ruins of the mill.
// Decoded from the game's own program (STAR.EXE): the handler the town handler table names for Gashok (see FORMATS.md,
// "Story events in the program"). Texts by line number only (G = GASHOK.LTX). Squares are the clue book's names; which
// house is whose follows the town's own directions (G54) and the town's house places. Where we could not read the
// program exactly: OUR READING.
(function(root){
const G=n=>'GASHOK.LTX#'+n,YES='ALL_SECT.LTX#1',NO='ALL_SECT.LTX#2';
const yesNo=(q,yes,fill,no)=>({ask:q,fill,options:[{text:YES,do:yes},{text:NO,do:no||[]}]});
const sq=(c,r)=>String.fromCharCode(65+c)+(31-r);
const menu=(q,opts)=>({ask:q,options:opts.map(([t,d])=>({text:t,do:d}))});

// a fight in the house (FIGHT.LST CITYLOTH), then the house may be searched (G44)
const fightAndSearch=(flag,found)=>[{fight:'CITYLOTH'},{set:flag},yesNo(G(44),[{wait:60},...found])];

// Valpor of Kuslik (house south-east of the market). He asks a fee for what he knows: G54 names Erholt and Deregorn.
// OUR READING: the program raises the fee by 2 ducats each visit; the lab asks 2 ducats.
const valporTalk=[menu(G(46),[
  [G(47),[menu(G(50),[[G(51),[{setCount:'gashok fee',to:2},{money:-200},{say:G(54),fill:['count:gashok fee']},{set:'gashok names'}]],
    [G(52),[{say:G(55)}]],[G(53),[]]])]],
  [G(48),[{say:G(56)}]],
  [G(49),[menu(G(57),[[G(58),[{say:G(61)}]],[G(59),[]],
    [G(60),[{if:'gashok names',do:[{say:G(62)}],else:[{setCount:'gashok fee',to:2},{money:-200},{say:G(54),fill:['count:gashok fee']},{set:'gashok names'}]}]]])]]])];
const valporMenu=q=>menu(q,[[G(41),fightAndSearch('gashok valpor beaten',[{say:G(45)}])],[G(42),valporTalk],[G(43),valporTalk]]);
const valpor=[{if:'gashok valpor beaten',do:[{say:G(69)}],else:[
  {if:'gashok valpor met',do:[valporMenu(G(91))],else:[{set:'gashok valpor met'},valporMenu(G(40))]}]}];

// Erholt of Tiefhusen (north-east of the market): an old man; accused, he shuts the door (G67) and the party may storm
// after him (G68). Searching finds his papers (G45), or later only a body (G92). Once Deregorn is dead: G94.
const erholt=[{if:'gashok erholt beaten',do:[{say:G(69)}],else:[{if:'gashok deregorn beaten',do:[{say:G(94)}]},
  menu(G(63),[[G(64),fightAndSearch('gashok erholt beaten',[{say:G(92)}])],
    [G(65),[{say:G(67)},yesNo(G(68),fightAndSearch('gashok erholt beaten',[{say:G(45)}]))]],
    [G(66),[{say:G(67)}]]])]}];

// Deregorn of Thunderbrook (at the market beside the temple of Praios), head of the order: at home only in the day
// (OUR READING of the program's time window). Unmasked he flees or fights (G79); his house holds the order's document
// (G80).
const deregornFight=fightAndSearch('gashok deregorn beaten',[{say:G(80)},{give:'document of the Anathematizer Order'},{xp:50}]);
const deregorn=[{if:'gashok deregorn beaten',do:[{say:G(78)}],else:[menu(G(70),[
  [G(71),[yesNo(G(79),deregornFight)]],
  [G(72),[menu(G(74),[[G(75),[]],[G(76),[yesNo(G(79),deregornFight)]],[G(77),[yesNo(G(79),deregornFight)]]])]],
  [G(73),[]]])]}];

// the ruins of the mill: three hours of searching (G85); the hero best at Perception sees that the fire was laid outside
// (G93)
const mill=[menu(G(82),[[G(83),[{wait:180},{pick:'best:Perception'},{say:G(85),fill:['name']},{test:'Perception',mod:0,
  pass:[{say:G(93),fill:['name']},{set:'gashok mill clue'}]}]],[G(84),[]]])];

// the first steps in Gashok: a crossbow bolt from ambush (G0) hits one hero for 15 points; the fanatics aim first at a
// Warlock, then a Silvan, Green or Ice Elf, a Magician or a Druid, otherwise anyone
const ambush=[{if:'gashok ambush',do:[],else:[{set:'gashok ambush'},{pick:'classes:Warlock,Silvan Elf,Green Elf,Ice Elf,Magician,Druid'},
  {say:G(0),fill:['name']},{hurt:15}]}];
// the market square, covered in ash (G1), the first time the party walks onto it
const ash=[{if:'gashok ash',do:[],else:[{set:'gashok ash'},{say:G(1)}]}];
// once the party has heard Artherion's story, a local bumps into them in the street at night (G23, G24): what he says
// about foreigners leads to the two honourable newcomers (G37-G39). OUR
// READING: the program waits for night and then gives three chances in ten per step; the lab has no clock and gives one
// chance in twenty per step.
const street=[{if:'gashok street',do:[],else:[{if:'artherion told',do:[{chance:20,do:[{set:'gashok street'},{say:G(23)},
  menu(G(24),[[G(25),[]],[G(26),[menu(G(28),[[G(29),[]],
    [G(30),[menu(G(33),[[G(34),[{say:G(37)}]],[G(35),[{say:G(38)}]],[G(36),[{say:G(39)}]]])]],
    [G(31),[{say:G(32)}]]])]],[G(27),[]]]),{set:'gashok foreigners'}]}]}]}];
// a night at an inn once the hunt has begun (the program counts days after the visits): a hero wakes at midnight (G2)
// and sees figures (G86); the one best at Ritual (+3) knows them for the Order of Anathema (G3), otherwise only sees
// the sun on their clothes (G4). They burn brushwood bundles (G5), and minutes later the fire is out (G87).
const burning=[{if:'gashok valpor met',do:[{if:'gashok burning',do:[],else:[{set:'gashok burning'},{pick:'random'},{say:G(2),fill:['name','he']},
  {pick:'best:Ritual'},{test:'Ritual',mod:3,pass:[{say:[G(86),G(3)],fill:['name']},{set:'gashok order seen'}],fail:[{say:[G(86),G(4)]},{set:'gashok sun seen'}]},
  {say:G(5)},{say:G(87)}]}]}];

// talk in the tavern about the fanatics (the program plays it the third time a tavern talk reaches it): G6, then the
// party may let it be (G7, G10), ask (G8) or boast (G9, G11: leave, G12; or G14, and he goes home, G21). Asked about the
// victims (G16): the miller Artherion, an Elf (G17, G81, G20; G89 ends it, G90 or G18 'it's your life' G15), alive
// in the badlands (G19, G22). OUR READING: the lab offers this talk in every Gashok tavern, once.
const fanatics=[{if:'gashok tavern talk',do:[],else:[{set:'gashok tavern talk'},{unset:'gashok go on'},menu(G(6),[[G(7),[{say:G(10)}]],[G(8),[{set:'gashok go on'}]],
  [G(9),[menu(G(11),[[G(12),[]],[G(13),[{set:'gashok go on'}]],[G(14),[{say:G(21)},{set:'gashok heard of artherion'}]]])]]]),
  {if:'gashok go on',do:[{set:'gashok heard of artherion'},menu(G(16),[[G(17),[{say:G(81)},menu(G(20),[[G(89),[]],[G(90),[{say:G(15)}]],[G(19),[{say:G(22)}]]])]],
    [G(18),[{say:G(15)}]],[G(19),[{say:G(22)}]]])]}]}];

const face=(squares,steps)=>({at:squares,on:'face',once:false,do:steps});
const step=(squares,steps)=>({at:squares,on:'step',once:false,do:steps});
const MARKET=[[10,11],[14,11],[15,12],[15,14],[14,16],[11,16],[10,14],[12,13]].map(([c,r])=>sq(c,r));
const script={map:'GASHOK',height:32,start:[],night:burning,tavern:fanatics,events:[
  step(MARKET,[...ambush,...ash,...street]),step(['*'],[...ambush,...street]),
  face([sq(15,26)],valpor),face([sq(16,7)],erholt),face([sq(8,15)],deregorn),face([sq(4,29)],mill)]};

if(typeof module==='object'&&module.exports)module.exports=script;
else (root.ROA2EVENT_SCRIPTS=root.ROA2EVENT_SCRIPTS||{})[script.map]=script;
})(this);
