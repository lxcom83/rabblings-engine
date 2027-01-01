// Star Trail event script: the roads. The game keeps an event for some of the road points (SECTION.DAT point numbers):
// the villages with their inns, temples, smithy and boats; the Orc camp before Lowangen and the Orc patrols that take
// the party prisoner; the Elf Artherion's forest and cabin; the mages who want the Salamander Stone; the castle ruins
// with the secret passage into besieged Lowangen; the caves into the Orcs' stronghold; the dead forest of the basilisk;
// and dead ends.
// Decoded from the game's own program (STAR.EXE): the travel routine's switch on the point reached (see FORMATS.md,
// "Road events"). Texts by line number only (P = POINT.LTX, P1 = POINT1.LTX, P2 = POINT2.LTX; the program picks the
// file by the point's number). Where we could not read the program exactly: OUR READING.
(function(root){
const P=n=>'POINT.LTX#'+n,P1=n=>'POINT1.LTX#'+n,P2=n=>'POINT2.LTX#'+n,YES='ALL_SECT.LTX#1',NO='ALL_SECT.LTX#2';
const yesNo=(q,yes,no)=>({ask:q,options:[{text:YES,do:yes},{text:NO,do:no||[]}]});
const menu=(q,opts)=>({ask:q,options:opts.map(([t,d])=>({text:t,do:d}))});
const once=(flag,steps,after)=>({if:flag,do:after||[],else:[{set:flag},...steps]});

// A village: its description and question (texts run together), the choices, and the one that walks on; after a visit
// the party is back in the street (the "back" text) and chooses again.
const village=(key,intro,back,choices,leave)=>{const done='road '+key+' left',seen='road '+key+' seen';
  const ask=q=>({ask:q,options:[...choices.map(([t,d])=>({text:t,do:d})),{text:leave,do:[{set:done}]}]});
  return [{unset:seen},{repeat:[{if:seen,do:[ask(back)],else:[{set:seen},ask(intro)]}],until:done},{unset:seen}];};

// boats: the skipper's price (in ducats) for the whole party; OUR READING: the program only has a boat some days
const boat=(to,ducats,on)=>[{ifMoney:ducats*100,do:[{money:-ducats*100},...(on||[]),{sail:to}],else:[{say:P2(55)}]}];
// trouble on the river (points 196 and 197, once in the game): the boat is holed (P1 22), mended for two hours, lands
// again (P1 23), and five brigands jump the party ashore (P1 26; battle FRP197_1). The skipper is gone (P1 27) and the
// party walks on from road point 48. OUR READING: the program says P1 27 only when its after-battle check fails, and
// we put the trouble on the boat from Svellmia to Tiefhusen, the leg of the Svellt the two points lie on.
const river=[{if:'boat trouble',do:[],else:[{set:'boat trouble'},{say:P1(22)},{wait:120},{say:P1(23)},{say:P1(26)},
  {fight:'FRP197_1'},{say:P1(27)},{road:48}]}];

const VILLAGES={
  // the Elf woman who sticks her head out of a cabin talks: FRP21B.TLK (Fiana Moonlight), the village's own talk file
  21:village('yrramis',P2(16),P2(16),[[P2(17),[{talk:'FRP21B.TLK'}]]],P2(18)),
  22:village('hillhouse',P2(19),P2(22),[[P2(20),[{visit:'inn'}]]],P2(21)),
  23:village('new lowangen',P2(23),P2(27),[[P2(24),[{visit:'temple'}]],[P2(25),[{visit:'inn'}]]],P2(26)),
  24:village('reichsend',P2(28),P2(32),[[P2(29),[{visit:'temple'}]],[P2(30),[{visit:'inn'}]]],P2(31)),
  25:village('nordhag',P2(33),P2(36),[[P2(34),[{visit:'inn'}]]],P2(35)),
  26:village('sibra',P2(37),P2(41),[[P2(38),[{visit:'temple'}]],[P2(39),[{visit:'inn'}]]],P2(40)),
  27:village('arsingen',P2(42),P2(45),[[P2(43),[{visit:'inn'}]]],P2(44)),
  28:village('svellmia',P2(46),P2(56),[[P2(47),[{visit:'inn'}]],
    [P2(48),[menu(P2(50),[[P2(51),boat('Tiefhusen',9,river)],[P2(52),boat('Hilvalla',12)],[P2(53),boat('Norhus',15)],[P2(54),[]]])]]],P2(49)),
  29:village('tsa temple',P2(57),P2(60),[[P2(58),[{visit:'temple'}]]],P2(59)),
  30:village('hilvalla',P2(61),P2(69),[[P2(62),[{visit:'inn'}]],
    [P2(63),[menu(P2(65),[[P2(66),boat('Norhus',5)],[P2(67),boat('Tiefhusen',3)],[P2(68),[]]])]]],P2(64)),
  31:village('norhus',P2(70),P2(77),[[P2(71),[{visit:'inn'}]],[P2(72),[menu(P2(74),[[P2(75),boat('Tiefhusen',6)],[P2(76),[]]])]]],P2(73)),
  32:village('hiltorp',P2(78),P2(83),[[P2(79),[{visit:'temple'}]],[P2(80),[{visit:'inn'}]],[P2(81),[{visit:'smith'}]]],P2(82))};

// The Orc camp in the forest before Lowangen (points 7 and 9): turn around, or go on through it. The four warriors
// stop the party (P2 8); fighting at those odds kills everyone (P2 15); going on, the Orcs search the baggage and let the
// party pass (P2 84-86; OUR READING: the program takes some items, the lab none).
const orcWarriors=[menu(P2(8),[[P2(9),[menu(P2(11),[[P2(12),[{say:P2(15)},{hurt:999,who:'all'},{end:true}]],[P2(13),[{turnBack:true}]],
    [P2(14),[{say:P2(84)},{say:P2(85)},{say:P2(86)}]]])]],[P2(10),[{turnBack:true}]]])];
const orcCamp=[menu(P2(0),[[P2(1),[{turnBack:true}]],[P2(2),[menu(P2(3),[[P2(4),orcWarriors],[P2(5),[{say:P2(7)},...orcWarriors]],[P2(6),[{turnBack:true}]]])]]])];

// Rorkvell, the Dwarf town the Orcs have taken (points 17, 18): the party must turn back
const rorkvell=[{say:P1(56)},{turnBack:true}];

// An Orc patrol surrounds the party (P 9, 10 with the captain's name, P 57 or P 58): surrender and be marched into the
// mountains (P 15-22), or fight and wake up blindfolded (P 14). Either way they end up prisoners in the Orcs' stronghold.
// OUR READING: the program puts them in a cell there; the lab puts them in the cell of BLUT2 where the dead man lies.
const captured=(name,march)=>[{say:P(9)},{say:P(10),fill:['text:'+P(name)]},menu(P(11),[[P(12),[...march.map(n=>({say:P(n)})),{say:P(22)},
  {move:'B24',map:'BLUT2'}]],[P(13),[{say:P(14)},{say:P(22)},{move:'B24',map:'BLUT2'}]]])];
const patrol1=captured(57,[15,16,17,18,19,20,21]),patrol2=captured(58,[15,16,17,18,1,20,21]);

// The mages who want the Salamander Stone (points 41 and 100): only while the party carries it. OUR READING: the
// program lets them take it when the battle goes badly; the lab plays the battle (FIGHT.LST FST024) only.
const mages=[{has:'#279',do:[once('road mages',[{fight:'FST024'}])],else:[{has:'#252',do:[once('road mages',[{fight:'FST024'}])]}]}];
// A companion who knows the land suggests the detour to the south-east (P 3)
// (OUR READING: the program checks for that companion; the lab says it once)
const detour=[once('road detour',[{say:P(3)}]),...mages];

// Artherion's forest: warning arrows (P 23-26), then attack the archers, flee, or wait (the next arrow strikes, P 27)
const archers=[once('road archers',[{say:P(23)},{say:P(24)},{pick:'random'},{say:P(25),fill:['name']},{say:P(26)},
  menu(P(11),[[P(31),[{fight:'FRP83_2A'}]],[P(32),[{turnBack:true}]],[P(33),[{pick:'random'},{say:P(27),fill:['name']},{hurt:'2d6'}]]])],[])];

// Artherion's cabin (point 87): the first meeting (P 35): the wrong words make him shoot (P 39) or send the party away
// (P 48); the right ones get his story of Gashok (P 49-53). Once Deregorn of Thunderbrook is dead he gives his sword and
// bow (P 55); after that the cabin is gone (P 56); otherwise P 54. OUR READING: which answers lead where.
const story=[{say:P(49)},{say:P(50)},{say:P(51)},{say:P(52)},{say:P(53)},{set:'artherion told'}];
const cabin=[{if:'artherion gave',do:[{say:P(56)}],else:[{if:'artherion met',do:[{if:'gashok deregorn beaten',
    do:[{if:'artherion told',do:[{say:P(55)},{give:'Sword of Artherion'},{give:'Bow of Artherion'},{set:'artherion gave'}],else:[{say:P(54)}]}],else:[{say:P(54)}]}],
  else:[{set:'artherion met'},menu(P(35),[
    [P(36),[menu(P(40),[[P(42),[{say:P(48)}]],[P(43),story],[P(44),[{say:P(48)}]]])]],
    [P(37),[menu(P(41),[[P(45),story],[P(46),story],[P(47),[{say:P(48)}]]])]],
    [P(38),[{say:P(39)},{pick:'random'},{hurt:'2d6'},{unset:'artherion met'}]]])]}]}];

// the castle ruins (point 103): the secret passage into besieged Lowangen needs the Lowangen key (P1 59)
const ruins=[{if:'road ruins seen',do:[menu(P1(52),[[P1(53),[{has:'Lowangen key',do:[{reach:'Lowangen'}],else:[{say:P1(59)}]}]],[P1(54),[]]])],
  else:[{set:'road ruins seen'},{say:P1(57)},{has:'Lowangen key',do:[menu(P1(52),[[P1(53),[{reach:'Lowangen'}]],[P1(54),[]]])]}]}];

// caves into the Orcs' stronghold in the Blood Peaks. OUR READING: which cave leads to which way into the stronghold
// (the program only hands a code to the main loop); the lab uses the stronghold's three ramps.
const hole=[{if:'road hole',do:[{say:P1(51)}],else:[menu(P1(58),[[P1(49),[{set:'road hole'},{move:'C15',map:'BLUT3'}]],[P1(50),[]]])]}];
const rockCave=[menu(P1(5),[[P1(43),[{move:'_27',map:'BLUT1'}]],[P1(44),[]]])];
const pathCave=[menu(P1(6),[[P1(45),[{move:'_6',map:'BLUT1'}]],[P1(46),[]]])];

// the dead forest (point 189): going on hurts everyone; from the hill the basilisk is seen, and no one survives (P1 17)
const basilisk=[menu(P1(15),[[P1(16),[{hurt:'1d3',who:'all'},{pick:'random'},{hurt:2},{hurt:'1d5',who:'all'},
  {ask:P1(19),fill:['name'],options:[{text:P1(20),do:[{say:P1(17)},{hurt:999,who:'all'},{end:true}]},{text:P1(21),do:[{turnBack:true}]}]}]],
  [P1(18),[{turnBack:true}]]])];

// the lake with the log cabin (point 183). OUR READING: the conversation inside (a binary talk file) is not played.
const lakeCabin=[menu(P1(7),[[P1(8),[{wait:60}]],[P1(9),[]]])];

// The edges of the Brinask swamp (points 44, 45, 97, 119, 132-134; P1 28): enter it, perhaps after a tithe to the gods
// (P1 33, 37, 38), or choose another path. Which swamp edge each point leads to is the reverse of the
// program's own table for leaving the swamp (events/nature.js). OUR READING: the program's tithe also earns the gods'
// favour, which this script does not count yet.
const tithe=[yesNo(P1(33),[{say:P1(37)},{pick:'chooser'},{number:P1(38),max:'money/10',default:1,fill:['name','god','purse']},{money:{var:'input',times:-10}},{wait:5}])];
const nat=(c,r)=>String.fromCharCode(65+c)+(39-r);   // a square of the swamp map (48 x 40), clue book style
const swamp=edge=>[menu(P1(28),[[P1(34),[...tithe,{move:edge,map:'NATURE'}]],[P1(35),[{turnBack:true}]]])];

const points={7:orcCamp,9:orcCamp,17:rorkvell,18:rorkvell,41:detour,48:[{say:P(6)}],65:[{say:P(8)}],66:patrol1,83:archers,
  87:cabin,44:swamp(nat(41,31)),45:swamp(nat(0,6)),97:swamp(nat(47,6)),119:swamp(nat(35,0)),132:swamp(nat(24,31)),133:swamp(nat(3,31)),134:swamp(nat(0,16)),100:mages,103:ruins,106:hole,114:[{say:P1(0)}],131:[{say:P1(3)},{turnBack:true}],142:[{say:P1(4)},{turnBack:true}],
  170:rockCave,171:pathCave,183:lakeCabin,187:patrol2,189:basilisk,...VILLAGES};
const script={map:'ROADS',points};

if(typeof module==='object'&&module.exports)module.exports=script;
else (root.ROA2EVENT_SCRIPTS=root.ROA2EVENT_SCRIPTS||{})[script.map]=script;
})(this);
