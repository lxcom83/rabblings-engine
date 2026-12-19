// Star Trail event script: Lowangen (town map, 34 x 50), besieged by the Orcs. The market beggars, the magistracy
// (the Council and its donations), Master Eolan's stronghold (the hostages, the search for Agdan Dragenfeld and the way
// out of town), the exhibition break-in, the guard house at Eydal Bridge, the gates, Ailian Sevensprings, Vindaria,
// Black Jandora, Dragan's errands, the donation bowl and the bridge toll.
// Decoded from the game's own program (STAR.EXE): the town handler for Lowangen (stub 298) and its house scenes (stub 20,
// one entry a house; house n is entry n-3), the binary talk files' actions (stub 177: file, partner and state ->
// what the program does) and their helpers (stub 7). Texts by line number only (L = LOWANGEN.LTX; TLK lines are the
// talk file's own strings). Where we could not read the program exactly: OUR READING.
(function(root){
const L=n=>'LOWANGEN.LTX#'+n,YES='ALL_SECT.LTX#1',NO='ALL_SECT.LTX#2';
const sq=(c,r)=>String.fromCharCode(65+c)+(49-r);
const menu=(q,opts,fill)=>({ask:q,fill,options:opts.map(([t,d])=>({text:t,do:d}))});
const yesNo=(q,yes,no,fill)=>menu(q,[[YES,yes],[NO,no||[]]],fill);

// ---- the market (house 5): beggars on the first visit (DS:0xcf0), then 1 in 5 visits; else L12 ----
// OUR READING: giving means up to three ration packages, and 10 Bits for each one short.
const give=[{countItem:'ration package',atLeast:3,do:[{setCount:'lowangen rations',to:3}],else:[{setCount:'lowangen rations',to:0}]},
  {take:'ration package'},{take:'ration package'},{take:'ration package'}];
const beggarFight=[{say:L(10)},{fight:'MARKTHALLE'},{say:L(11)}];
const beggars=[menu(L(1),[[L(2),[]],[L(3),[menu(L(4),[
  [L(5),[...give,{ifCount:'lowangen rations',atLeast:3,do:[],else:[{money:-10}]},menu(L(7),[[L(8),[]],[L(9),beggarFight]])]],
  [L(6),beggarFight]])]]])];
const market=[{if:'lowangen beggars',do:[{chance:5,do:beggars,else:[{say:L(12)}]}],else:[{set:'lowangen beggars'},...beggars]}];

// ---- the magistracy (house 6): the announcements (L16-L19), then the Council's talk (LOW47) ----
const magistracy=[menu(L(13),[
  [L(14),[{say:L(16)},{say:L(17)},{say:L(18)},{say:L(19)},menu(L(20),[[L(21),[{talk:'LOW47.TLK'}]],[L(22),[]]])]],
  [L(15),[{talk:'LOW47.TLK'}]]])];

// ---- Master Eolan's stronghold (house 7): LOW48, partner by the quest state (DS:0xcf2 -> vars 'lowangen eolan') ----
// 0: the gate (partner 0); 1: Jandora's address (partner 1); 2: back from the swamp (partner 2 without Agdan, 3/4 with
// him: OUR READING for 3 vs 4, the program tests a bit of his record); 3 or 4: the way out through the tunnel.
const tunnel=[{say:L(86)},{say:L(87)},{set:'lowangen eolan done'},{road:103}];
const eolan=[{ifCount:'lowangen eolan',atLeast:3,do:tunnel,else:[
  {ifCount:'lowangen eolan',atLeast:2,do:[{setCount:'lowangen eolan',to:3},
    {ifNpc:5,do:[{talk:'LOW48.TLK',partner:4}],else:[{talk:'LOW48.TLK',partner:2}]}],else:[
   {ifCount:'lowangen eolan',atLeast:1,do:[{talk:'LOW48.TLK',partner:1},{ifCount:'lowangen eolan',atLeast:2,do:tunnel}],
    else:[{talk:'LOW48.TLK',partner:0}]}]}]}];
// the hostages come back (stub 7 0x669) / are lost
const kept=['kept:lowangen hostages:0','kept:lowangen hostages:1'];
const hostagesBack=[{diary:'LOW48.TLK#68',fill:kept},{rejoin:'lowangen hostages'}];
const agdanDelivered=[{npcLeaves:5},{diary:'LOW48.TLK#69'},...hostagesBack,{xp:120}];
const outOfTown=[{road:103}];
const LOW48={
  1:{6:[],9:[{say:'LOW48.TLK#19'},{wait:120}],11:[{eachHero:[{money:10}]}],14:[{eachHero:[{money:10}]}],
     12:[{chance:2,do:[{pick:'any'},{next:13}],else:[{next:16}]}],                 // OUR READING: who interrupts (s321:fce)
     15:[{ifParty:3,do:[{next:26}],else:[{next:25}]}],
     19:[{jail:{days:2,to:sq(28,13)}}],                                                                   // OUR READING: the dungeons
     22:[{pick:'chooser'},{leaveBehind:'lowangen hostages'},{pick:'chooser'},{leaveBehind:'lowangen hostages'},{diary:'LOW48.TLK#67',fill:kept}],
     24:[{give:'Lowangen key'},{setCount:'lowangen eolan',to:2},{diary:'LOW48.TLK#65'}],
     'fill:23':kept},
  2:{1:outOfTown,7:[{loseKept:'lowangen hostages'},...outOfTown],3:[{if:'lowangen agdan found',do:[{next:4}],else:[{next:6}]}],
     5:[...hostagesBack,{diary:'LOW48.TLK#66'},...outOfTown],8:hostagesBack,10:outOfTown},
  3:{0:agdanDelivered,5:outOfTown,3:[...hostagesBack,{diary:'LOW48.TLK#66'},...outOfTown],6:hostagesBack,8:outOfTown},
  4:{0:agdanDelivered,3:outOfTown}};

// The jail: s023:7f4(days) walks the party to the cell at column 28, row 13 of the town map, the guards take about
// a fifth of every pack on the way in, and the days pass there.
// ---- the Council (LOW47): donations of weapons or food; jail for jokers; rewards (stub 7 0x0, 0x12d, 0x25d) ----
const reward1=[{if:'lowangen reward 1',do:[{xp:1}],else:[{set:'lowangen reward 1'},{xp:10}]}];
const reward2=[{if:'lowangen reward 2',do:[{xp:2}],else:[{set:'lowangen reward 2'},{xp:20}]},{money:25000}];
const reward3=[{xp:100},{give:"Magistrate's document"},{set:'lowangen citizens'},{diary:'LOW47.TLK#13'}];
const byValue=(v,low,high)=>[{ifCount:v,atLeast:1,else:[{next:10}],do:[{ifCount:v,atLeast:low,else:[{next:6}],
  do:[{ifCount:v,atLeast:high,else:[{next:8}],do:[{has:"Magistrate's document",do:[{next:7}],else:[{next:8}]}]}]}]}];
const LOW47={0:{3:[{donate:'weapons',count:'lowangen weapons'},...byValue('lowangen weapons',2000,10000)],
  4:[{donate:'ration package',count:'lowangen food'},...byValue('lowangen food',50,200)],
  5:[{jail:{days:2,to:sq(28,13)}}],6:reward1,7:reward2,9:reward3,10:[{jail:{days:2,to:sq(28,13)}}]}};

// ---- Mistress Usdiane (LOW49): examining an artifact for a ducat. OUR READING: the lab does not identify items ----
const LOW49={0:{4:[{pick:'chooser'}],7:[{money:-100}]}};
// ---- Master Yendrion (LOW50): with the package (item 330) he sends you to Master Deringorn ----
const LOW50={0:{0:[{has:'package',do:[{next:4}],else:[{next:1}]}],5:[{set:'lowangen deringorn address'}]}};
// ---- the guard house at Eydal Bridge (house 12): too much food is surrendered (LOW53A) ----
const LOW53A={0:{2:[{confiscate:50}],4:[{confiscate:30}],5:[{confiscate:0}],9:[{jail:{days:2,to:sq(28,13)}}],10:[{guards:0}]}};
// ---- the gates (houses 13, 14; LOW54): the Orcish siege post (FIGHT.LST 149 / 150) ----
const LOW54={0:{6:[{if:'lowangen north gate',do:[{fight:'NORDTOR'}],else:[{fight:'SUEDTOR'}]},{say:'LOW54.TLK#13'}]}};
// ---- the Vinsalter (house 17; LOW58): translations for a ducat; Dragan's errand: he may come along (NPC 8) ----
const translate=[{ifMoney:100,else:[{next:9}],do:[{has:'#331',do:[{money:-100},{pick:'any'},{say:'LOW58.TLK#26',fill:['name','text:LOW58.TLK#23']},{diary:'LOW58.TLK#27',fill:['text:LOW58.TLK#23']},{next:10}],
  else:[{has:'#332',do:[{money:-100},{pick:'any'},{say:'LOW58.TLK#26',fill:['name','text:LOW58.TLK#24']},{diary:'LOW58.TLK#27',fill:['text:LOW58.TLK#24']},{next:10}],else:[{next:9}]}]}]}];
const LOW58={0:{0:[{if:'lowangen vinsalter errand',do:[{next:1}],else:[{next:2}]}],3:[{if:'lowangen vinsalter errand',do:[{next:4}],else:[{next:5}]}],
  8:translate,12:[{set:'lowangen vinsalter gone'}],14:[{set:'lowangen vinsalter gone'}],16:[{set:'lowangen vinsalter gone'}],
  13:[{pick:'best:charisma'},{test:'charisma',mod:4,pass:[{next:15}],fail:[{next:14}]}],
  17:[{set:'lowangen vinsalter gone'},{joins:8}]}};
// ---- Ailian Sevensprings (house 18; LOW59): the fight for the Salamander Stone (FIGHT.LST 163, 164; SPOIL 55) ----
const ailianWon=[{set:'lowangen ailian beaten'},{spoil:55}];
const LOW59={1:{7:[{fight:'GEB59UNV'},...ailianWon]},2:{4:[{fight:'GEB59VOR'},...ailianWon]}};
const ailian=[{if:'lowangen ailian beaten',do:[{spoil:55}],else:[
  {ifCount:'lowangen ailian',atLeast:3,do:[yesNo(L(0),[{fight:'GEB59VOR'},...ailianWon])],else:[
   {ifCount:'lowangen ailian',atLeast:2,do:[{setCount:'lowangen ailian',to:3},{talk:'LOW59.TLK',partner:2}],else:[
    {ifCount:'lowangen ailian',atLeast:1,do:[{setCount:'lowangen ailian',to:2},{talk:'LOW59.TLK',partner:1}],
     else:[{setCount:'lowangen ailian',to:1},{talk:'LOW59.TLK',partner:0},{diary:L(84)}]}]}]}]}];
// ---- Vindaria Leechbronn (house 19; LOW60): Sudran Alatzer's contact; a fight (FIGHT.LST 151/152), then SPOIL 0/1 ----
const LOW60={0:{0:[{setCount:'lowangen vindaria knocks',to:0}],1:[{setCount:'lowangen vindaria knocks',to:1}],2:[{setCount:'lowangen vindaria knocks',to:2}],
  3:[{ifCount:'lowangen vindaria knocks',atLeast:2,do:[{next:6}],else:[{ifCount:'lowangen vindaria knocks',atLeast:1,do:[{next:5}],else:[{next:4}]}]}],
  4:[{fight:'GEB60_U'},{diary:'LOW60.TLK#14'},{next:7}],5:[{fight:'GEB60_V'},{diary:'LOW60.TLK#14'},{next:7}],6:[{fight:'GEB60_V'},{diary:'LOW60.TLK#14'},{next:7}],
  8:[{set:'lowangen vindaria searched'},{ifCount:'lowangen vindaria knocks',atLeast:2,do:[{spoil:0}],else:[{spoil:1}]}]}};
const vindaria=[{if:'lowangen stone stolen',else:[{say:L(70)}],do:[{if:'lowangen vindaria searched',do:[{say:L(70)}],else:[{talk:'LOW60.TLK'}]}]}];
// ---- Black Jandora (house 20; LOW61): her price for Master Eolan's address: 300-500 ducats by the party's purse ----
const price=[{ifMoney:50000,do:[{setCount:'lowangen price',to:500}],else:[{ifMoney:40000,do:[{setCount:'lowangen price',to:400}],else:[{setCount:'lowangen price',to:300}]}]}];
const canPay=(yes,no)=>({ifMoney:{var:'lowangen price',times:100},do:[{next:yes}],else:[{next:no}]});
const paid=[{money:{var:'lowangen price',times:-100}},{setCount:'lowangen eolan',to:1},{diary:'LOW61.TLK#23'}];
const LOW61={0:{2:[{if:'lowangen jandora',do:[{next:7}],else:[{next:3}]}],11:[...price,canPay(17,12)],
    13:[{count:'lowangen price',by:-200},canPay(15,14)],16:[...paid],'fill:12':['count:lowangen price'],'fill:17':['count:lowangen price'],'fill:15':['count:lowangen price'],'fill:14':['count:lowangen price']},
  1:{3:[canPay(4,7),{count:'lowangen price',by:100}],6:[...paid,{unset:'lowangen jandora'}],'fill:4':['count:lowangen price'],'fill:7':['count:lowangen price']}};
const jandora=[{ifCount:'lowangen price',atLeast:1,do:[{talk:'LOW61.TLK',partner:1}],else:[{talk:'LOW61.TLK',partner:0}]}];
// ---- Dragan (house 21; LOW62, a text talk): three errands - fetch the Vinsalter (NPC 8), the brooch from the
// exhibition, Deringorn's package. His talk's action 1 gives the next errand; turning one in (L71) opens his
// condition 1 ("order executed": DS:0xd02) for one tip: 2 an inn (Brin, LOW65), 3 food (Raisha, LOW66), 4 Black
// Jandora (DS:0xcfd), 5 weapons (LOW67, DS:0xd00). While an errand is open he only says L116.
const errand=n=>({ifCount:'lowangen dragan',atLeast:n,else:[{setCount:'lowangen dragan',to:n}]});
const turnIn=(n,steps)=>[{say:L(71)},...steps,{set:'lowangen errand done'},{setCount:'lowangen dragan',to:n}];
const pending=(flag,n)=>({if:flag,do:[{ifCount:'lowangen dragan',atLeast:n+1,else:[{set:'lowangen pending'}]}]});
const dragan=[
  {ifCount:'lowangen dragan',atLeast:2,do:[{ifCount:'lowangen dragan',atLeast:3,else:[{if:'lowangen package delivered',do:turnIn(3,[])}]}],
   else:[{ifCount:'lowangen dragan',atLeast:1,do:[{has:'brooch',do:turnIn(2,[{take:'brooch'}])}],
    else:[{ifNpc:8,do:turnIn(1,[{npcLeaves:8}])}]}]},
  {unset:'lowangen pending'},pending('lowangen vinsalter errand',0),pending('lowangen brooch errand',1),pending('lowangen package errand',2),
  {if:'lowangen pending',do:[{say:L(116)}],else:[{talk:'LOW62.TLK'}]}];
const tip=f=>[{set:f},{unset:'lowangen errand done'}];
const draganActions={1:[{ifCount:'lowangen dragan',atLeast:2,do:[{if:'lowangen package errand',else:[{set:'lowangen package errand'},{give:'package'}]}],
    else:[{ifCount:'lowangen dragan',atLeast:1,do:[{set:'lowangen brooch errand'}],else:[{set:'lowangen vinsalter errand'}]}]}],
  2:tip('lowangen tip inn'),3:tip('lowangen tip food'),4:tip('lowangen jandora'),5:tip('lowangen tip weapons'),6:[{unset:'lowangen errand done'}]};
// ---- Master Deringorn (house 27; LOW68): the package; he does not like it (1-4 damage each) ----
const LOW68={0:{3:[{take:'package'},{set:'lowangen package delivered'}],6:[{take:'package'},{set:'lowangen package delivered'},{hurt:'1d4',who:'all'}]}};
const deringorn=[{if:'lowangen deringorn address',else:[{say:L(70)}],do:[{if:'lowangen package delivered',do:[{say:L(70)}],else:[{talk:'LOW68.TLK'},{diary:L(85)}]}]}];
// ---- traders (houses 25, 26; LOW66, LOW67) ----
// Raisha Rotenegger (house 25, LOW66) lets the party in when Dragan's or Brin's name is given, and then lays out her
// wares; the smith of house 26 (LOW67) deals in weapons. The program builds each trader a shop row of its own
// (stub 7 0x1015: price change, the price change she pays, what she deals in and how big her stock is).
const RAISHA1={price_change:200,price_change2:900,sells:'general',size:5,always:[],like:1},
      RAISHA2={price_change:300,price_change2:1400,sells:'general',size:8,always:[],like:2},
      SMITH66={price_change:150,price_change2:0,sells:'weapons',size:7,always:[],like:3};
const LOW66={0:{12:[{trader:RAISHA1}],13:[{trader:RAISHA2}]}},LOW67={0:{0:[{trader:SMITH66}]}};
// ---- house 23 (LOW64): a Charisma test at +5 ----
const LOW64={0:{2:[{pick:'best:charisma'},{test:'charisma',mod:5,pass:[{next:3}],fail:[{next:4}]}],3:[{set:'lowangen house 23 done'}]}};

// ---- the exhibition of art in craftsmanship (house 11): the brooch ----
const caughtByDay=[{diary:L(81)},menu(L(49),[[L(50),[{say:L(53)},{jail:{days:5,to:sq(28,13)}}]],[L(51),[{say:L(54)}]],[L(52),[{fight:'GEB52UNV'},{say:L(54)}]]])];
const noisy=n=>({count:'lowangen noise',by:n});
const leave=[{ifCount:'lowangen noise',atLeast:5,do:[{diary:L(82)},menu(L(56),[[L(57),[{say:L(59)},{jail:{days:5,to:sq(28,13)}}]],[L(58),[{fight:'GEB52VER'},{say:L(61)}]]])],
  else:[{diary:L(83)}]}];
const upstairs=[menu(L(41),[[L(42),[menu(L(44),[[L(45),[{give:'brooch'},{say:L(48)},...leave]],[L(46),[{say:L(47)},noisy(5),{give:'brooch'},...leave]]])]],[L(43),leave]])];
const inside=[{say:L(33)},menu(L(35),[[L(34),[{noise:'Stealth',count:'lowangen noise'},{say:L(36)},{say:L(37)},
  menu(L(39),[[L(38),[{noise:'Stealth',mod:4,count:'lowangen noise'},{say:L(40)},...upstairs]],[L(39),leave]])]],[L(35),leave]])];
const exhibition=[{if:'lowangen brooch errand',else:[{say:L(27)}],do:[{if:'lowangen brooch',do:[{say:L(27)}],else:[menu(L(27),[[L(29),[{ifNight:true,else:caughtByDay,do:[
  {setCount:'lowangen noise',to:0},{pick:'best:Locks'},{test:'Locks',mod:10,pass:[{say:L(31)},{set:'lowangen brooch'},...inside],
   fail:[noisy(1),menu(L(32),[[L(29),[{set:'lowangen brooch'},...inside]],[L(30),[]]])]}]}]],[L(30),[]]])]}]}];

// ---- the gatehouse of the fortress (house 15) and the market and trade office (house 16) ----
const gatehouse=[menu(L(65),[[L(66),[{fight:'GEB56'},{say:L(68)},{say:L(69)},{jail:{days:2,to:sq(28,13)}}]],[L(67),[{move:sq(5,6),face:3}]]])];
const office=[{say:L(64)}];
// ---- the donation bowl by the bridge and the bridge toll ----
// OUR READING: any gift pleases Phex... the program adds to god 8's favour; refusing costs 10.
const bowl=[yesNo(L(72),[menu(L(73),[[L(74),[{number:L(77),max:99},{money:{var:'input',times:-100}},{favour:8,by:10}]],
  [L(75),[{number:L(77),max:99},{money:{var:'input',times:-10}},{favour:8,by:10}]],[L(76),[{number:L(77),max:99},{money:{var:'input',times:-1}},{favour:8,by:10}]]])],
  [{favour:8,by:-10}])];
const toll=[menu(L(111),[[L(112),[{turn:2}]],[L(113),[{ifMoney:10,do:[{money:-10},{say:L(115)}],else:[{say:L(114)},{turn:2}]}]]])];

// ---- Gavron: the Salamander Stone is stolen, then the chase through the streets ----
// Once Master Eolan's business is done and the party still carries the Salamander Stone (DS:0xe3b), a thief takes it
// at the town's gates (squares (6,5) (5,6) (5,5) (6,6) (7,6) (6,7) and (9..12,42)) or outside the Order's castle
// ((28,4) (29,5) (30,4)) - stub 297 entry 4, which also takes item 252 and starts the seven-day countdown (DS:0xd5d,
// 0xd5e; L117 is the party's grumbling). The scene's own pictures and words are in a resource the lab does not read
// yet, so the lab says it in one line: OUR READING.
const theftSquares=[[6,5],[5,6],[5,5],[6,6],[7,6],[6,7],[9,42],[10,42],[11,42],[12,42],[28,4],[29,5],[30,4]].map(([c,r])=>sq(c,r));
const theft=[{if:'lowangen eolan done',do:[{has:'Salamander Stone',do:[
  {say:L(117),fill:['name']},{take:'Salamander Stone'},{take:'#252'},{set:'lowangen stone stolen'},{setCount:'gavron',to:0}]}]}];

// The tavern sighting (TAVERN.LTX 144-147, stub 361 0x820): of an evening in a Lowangen tavern, with the stone gone,
// Gavron looks in and runs. "After him!" starts the chase (DS:0xe84 = 1); shrugging it off ends it for good.
const T=n=>'TAVERN.LTX#'+n;
const sighting=[{if:'lowangen stone stolen',do:[{if:'gavron seen',do:[],else:[menu(T(144),[
  [T(145),[{set:'gavron seen'},{setCount:'gavron',to:1}]],
  [T(146),[{set:'gavron seen'},{set:'gavron given up'}]]])]}]}];

// The chase itself (stub 297 entry 0, run after every step while the state DS:0xe84 is 1..8). At each corner the party
// is moved on; keeping up is a Streetwise test at +5 by the hero at the back, and near the end a Stealth test at +2 by
// everyone. Catching him up ends in a street interrogation; shadowing him to the end leads to Ailian's house.
const caught=[{say:L(92)},menu(L(96),[
  [L(97),[menu(L(99),[[L(100),[{setCount:'gavron',to:20}]],[L(101),[{setCount:'gavron',to:0}]]])]],
  [L(98),[menu(L(107),[[L(100),[{setCount:'gavron',to:20}]],[L(101),[{setCount:'gavron',to:0}]]])]]]),
  {ifCount:'gavron',atLeast:20,do:[{say:L(102)},menu(L(103),[
    [L(104),[{say:L(105)},{say:L(106)}]],[L(101),[]]]),
    {set:'lowangen gavron told'},{setCount:'lowangen vindaria knocks',to:1},{setCount:'gavron',to:0}]}];
const corner=(to,next)=>[{move:to},{setCount:'gavron',to:next},{pick:'last'},
  {test:'Streetwise',mod:5,pass:[{say:L(108)}],fail:[
    {ifParty:3,do:[{ifParty:4,do:[{say:L(110),fill:['name','other']},{pick:'last'},{dismiss:true},{pick:'last'},{dismiss:true}],
      else:[{say:L(109),fill:['name']},{pick:'last'},{dismiss:true}]}],
     else:[{say:L(93)},{setCount:'gavron',to:0}]}]}];
const askChase=(prompt,to,next)=>[{move:to},{setCount:'gavron',to:next},menu(prompt,[[L(90),caught],[L(91),[]]])];
const chase=[{ifCount:'gavron',atLeast:1,do:[
  {ifCount:'gavron',atLeast:8,do:[{move:sq(26,11)},{setCount:'gavron',to:0},{setCount:'lowangen ailian',to:3},{say:L(95)}],else:[
  {ifCount:'gavron',atLeast:7,do:[{move:sq(23,13)},{setCount:'gavron',to:8},{noise:'Stealth',mod:2,count:'gavron noise'},
    {ifCount:'gavron noise',atLeast:3,do:[{say:L(93)},{setCount:'gavron',to:0}],else:[{say:L(108)}]},{setCount:'gavron noise',to:0}],else:[
  {ifCount:'gavron',atLeast:6,do:corner(sq(17,9),7),else:[
  {ifCount:'gavron',atLeast:5,do:askChase(L(94),sq(13,6),6),else:[
  {ifCount:'gavron',atLeast:4,do:corner(sq(12,12),5),else:[
  {ifCount:'gavron',atLeast:3,do:corner(sq(8,16),4),else:[
  {ifCount:'gavron',atLeast:2,do:corner(sq(11,20),3),else:askChase(L(89),sq(8,25),2)}]}]}]}]}]}]}]}];

// ---- the streets of Lowangen (L_STREET.TLK, stub 297 entries 1-3): of an evening, people follow a party carrying a
// lot of food (from two ration packages a head; certain from five), and patrols stop a party carrying many weapons
// (10 and up; certain from 25). The numbers of thieves (5-19) and guards (3-7) are rolled; the lab uses the battles'
// own groups (FIGHT.LST HOLDUP and PATROL): OUR READING.
const L_STREET={0:{3:[{fight:'HOLDUP'}],4:[{takeAll:'ration package'}]},
  1:{'fill:0':['count:lowangen guards'],'fill:1':['count:lowangen guards'],
     3:[{chance:3,do:[{next:4}],else:[{chance:2,do:[{next:5}],else:[{next:6}]}]}],
     4:[{guards:1}],5:[{guards:2}],6:[{confiscate:0},{confiscate:30}],7:[{confiscate:0}],
     8:[{fight:'PATROL'},{next:9}],9:[{guards:3}]}};
const street=[{setCount:'lowangen guards',dice:'1d5+2'},{if:'lowangen street quiet',do:[],else:[
  {countItem:'ration package',atLeast:2,per:'hero',do:[{countItem:'ration package',atLeast:5,per:'hero',
    do:[{talk:'L_STREET.TLK',partner:0}],else:[{chance:2,do:[{talk:'L_STREET.TLK',partner:0}]}]}],
   else:[{countItem:'weapons',atLeast:10,do:[{countItem:'weapons',atLeast:25,do:[{talk:'L_STREET.TLK',partner:1}],
     else:[{chance:2,do:[{talk:'L_STREET.TLK',partner:1}]}]}]}]}]}];

// which door is which place (column,row from the map's top-left -> place number in the town; houses are places 46-69,
// house n being place n+41): the town handler's own square table (stub 298)
const DOORS={'1,23':62,'2,14':1,'2,19':29,'3,12':20,'4,6':56,'4,15':13,'4,17':36,'4,23':23,'5,24':45,'6,4':54,'7,5':5,'7,10':49,'7,15':18,'7,19':24,'7,27':14,'8,10':49,'9,10':2,'9,14':70,'10,7':40,'11,11':57,'11,17':39,'11,27':44,'11,36':38,'12,1':68,'12,13':46,'12,17':9,'12,23':65,'12,43':55,'13,11':47,'13,12':47,'13,15':4,'13,19':43,'13,28':53,'13,32':12,'14,5':27,'17,5':67,'17,20':33,'17,44':25,'19,32':41,'19,37':8,'20,9':69,'21,34':3,'21,37':51,'21,38':19,'21,44':63,'21,48':66,'22,6':10,'22,7':42,'22,19':58,'22,26':64,'22,31':31,'23,10':11,'23,38':21,'24,1':50,'24,2':50,'24,8':6,'24,16':22,'24,22':15,'24,41':60,'25,5':35,'25,11':59,'26,38':34,'27,8':52,'27,15':28,'27,18':7,'27,25':26,'27,29':37,'27,37':32,'28,32':16,'29,3':48,'29,22':17,'30,21':61,'30,25':30};

const step=(squares,steps)=>({at:squares,on:'step',once:false,do:steps});
const script={map:'LOWANGEN',height:50,start:[],doors:DOORS,tavern:sighting,night:street,events:[step([sq(19,9)],bowl),step([sq(12,29)],toll),step(theftSquares,theft),step(['*'],chase)],
  houses:{5:market,6:magistracy,7:eolan,8:[{talk:'LOW49.TLK'}],9:[{talk:'LOW50.TLK'}],10:[{talk:'LOW51.TLK'}],11:exhibition,
    12:[{say:L(63)},{talk:'LOW53A.TLK'}],13:[{set:'lowangen north gate'},{talk:'LOW54.TLK'},{unset:'lowangen north gate'},{move:sq(6,5),face:0}],14:[{talk:'LOW54.TLK'},{move:sq(12,42),face:2}],
    15:gatehouse,16:office,17:[{if:'lowangen vinsalter gone',do:[{say:L(70)}],else:[{talk:'LOW58.TLK'}]}],18:ailian,19:vindaria,
    20:jandora,21:dragan,22:[{talk:'LOW63.TLK'}],23:[{if:'lowangen house 23 done',do:[{say:L(70)}],else:[{talk:'LOW64.TLK'}]}],24:[{talk:'LOW65.TLK'}],
    25:[{talk:'LOW66.TLK'}],26:[{if:'lowangen tip weapons',do:[{talk:'LOW67.TLK'}],else:[{say:L(70)}]}],27:deringorn},
  talkActions:{'LOW62.TLK':draganActions},talkConditions:{'LOW62.TLK':{1:'lowangen errand done'}},
  talks:{'LOW47.TLK':LOW47,'LOW47CD.TLK':LOW47,'LOW48.TLK':LOW48,'LOW49.TLK':LOW49,'LOW50.TLK':LOW50,'LOW53A.TLK':LOW53A,'LOW54.TLK':LOW54,
    'LOW58.TLK':LOW58,'LOW59.TLK':LOW59,'LOW60.TLK':LOW60,'LOW61.TLK':LOW61,'LOW64.TLK':LOW64,'LOW66.TLK':LOW66,'LOW67.TLK':LOW67,'LOW68.TLK':LOW68,'L_STREET.TLK':L_STREET},
  // using an item (the program's item-use code, stub 34): heather on a caught swamp rantz turns it back into Agdan
  // Dragenfeld (USE.LTX 99, 100), who joins (NPC 5); the rantz, the heather and the Noctrux document are used up.
  uses:{heather:[{has:'swamp rantzy',else:[{say:'USE.LTX#120'}],do:[{say:'USE.LTX#99'},{say:'USE.LTX#100'},{take:'swamp rantzy'},{take:'heather'},
    {take:'Noctrux-document'},{set:'lowangen agdan found'},{joins:5},{xp:350}]}]}};
(root.ROA2EVENT_SCRIPTS=root.ROA2EVENT_SCRIPTS||{})[script.map]=script;
if(typeof module!=='undefined'&&module.exports)module.exports=script;
})(typeof window!=='undefined'?window:globalThis);
