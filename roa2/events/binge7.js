// Star Trail event script: the Dwarven Pit, bottom level (map BINGE7): Ingerimm's forge, the Golem, the fire-tile
// corridor, the leathers that protect against the fire, the treasure chest and the Salamander Stone.
// Decoded from the game's own program (STAR.EXE): the handler the dungeon handler table names for BINGE7 (see FORMATS.md,
// "Story events in the program") and the routines it calls for the cistern, the patterned wall, the stone portal and
// the Golem. Texts by line number only (B7 = BINGE7.LTX, BX = BINGE.LTX). Squares are the clue book's names. Where we
// could not read the program exactly: OUR READING.
(function(root){
const B7=n=>'BINGE7.LTX#'+n,BX=n=>'BINGE.LTX#'+n,YES='ALL_SECT.LTX#1',NO='ALL_SECT.LTX#2';
const yesNo=(q,yes,fill,no)=>({ask:q,fill,options:[{text:YES,do:yes},{text:NO,do:no||[]}]});
const sq=(c,r)=>String.fromCharCode(65+c)+(19-r);
const LEATHERS=['leather pants','leather boots','leather vest'];

// ---- G16: a slab under the debris. A hero who passes Perception +5 finds it; two heroes whose strength together
// (plus 1d5-1) reaches 32 can lift it. Under it a casket: getting it out is an agility test +8 (pass: experience 10 each
// and SPOIL.DAT list 56, the red knife and coins; fail: 1d4+4 damage, experience 5, and the casket stays stuck for good).
const casket=[{if:'pit6 casket',do:[{spoil:56}],else:[{if:'pit6 stuck',do:[],else:[yesNo(B7(7),[
  {test:'agility',mod:8,pass:[{say:B7(8),fill:['name','him','other','his']},{xp:10},{set:'pit6 casket'},{wait:10},{spoil:56}],
    fail:[{say:B7(9),fill:['name','him','other','his','he','his','he','his']},{hurt:'1d4+4'},{xp:5},{set:'pit6 stuck'},{wait:10}]}])]}]}];
const lift=[{pick:'best:strength'},{pick:'next:strength',as:'other'},{ifPicked:'other',do:[{ifStat:'strength',who:['hero','other'],plus:'1d5-1',atLeast:32,
    do:[{say:B7(6),fill:['name','other']},{set:'pit6 slab'},{wait:5},...casket],
    else:[{say:B7(5),fill:['name','other']},{wait:5}]}],
  else:[{say:B7(4),fill:['name']}]}];
const slab=[{if:'pit6 slab',do:[{pick:'best:strength'},{pick:'next:strength',as:'other'},...casket],
  else:[{if:'pit6 slab found',do:[yesNo(B7(3),lift)],
    else:[{eachHero:[{test:'Perception',mod:5,pass:[{set:'pit6 slab found'},{wait:5},yesNo(B7(2),lift,['name'])]}],until:'pit6 slab found'}]}]}];

// ---- the fire tiles (M7-M5, N5, O5-O7). Entering from M8 or O8 the tiles glow; each hero without the stone medallion
// or the asthenil ring tests courage (+9, or +17 from the east side, one easier for every tile step taken so far);
// one who fails turns back. OUR READING: the lab keeps the party together, so it turns back as a whole.
// The bottom tile (N5) burns anyone not wearing all three leathers from the chest at S10 (they lose all their life),
// and kills the whole party if the Dwarves' god is angered (the treasure taken, the stone taken, or a favour under -2000).
const tileStep=[{count:'pit6 tiles',by:1}];
const courage=(from,text,mod)=>[{eachHero:[{heroHas:'stone medallion',do:[],else:[{heroHas:'asthenil ring',do:[],else:[
  {test:'courage',mod:{base:mod,count:'pit6 tiles',countBy:-1},fail:[{say:B7(13),fill:['name']},{set:'pit6 turned'}]}]}]}],until:'pit6 turned'},
  {if:'pit6 turned',do:[{unset:'pit6 turned'},{move:from}]}];
const westTile=[{if:'pit6 from west',do:[{say:B7(11)},...courage('M8',11,9)]},...tileStep];
const eastTile=[{if:'pit6 from west',do:[],else:[{say:B7(12)},...courage('O8',12,17)]},...tileStep];
const fire=[{say:B7(10)},{eachHero:[{hurtTo:0}]}];
const bottomTile=[{if:'pit6 curse',do:fire,else:[{ifCount:'pit favour',atLeast:-1999,do:[
  {eachHero:[{ifWearing:LEATHERS,do:[],else:[{heroHas:'asthenil ring',do:[],else:[{hurtTo:0}]}]}]}],else:fire}]},...tileStep];

// ---- S10: the chest with seven sets of leathers. Taking them out walls up the stairs at P17 (and the stairs from the
// level above end at a wall); putting them all back opens the way again.
const leathers=[{has:'leather pants',do:[yesNo(B7(18),[...LEATHERS.map(n=>({takeAll:n})),{if:'pit6 leathers out',do:[
    {unset:'pit6 leathers out'},{cell:sq(15,2),model:5},{say:B7(73)}]}])],
  else:[{has:'leather boots',do:[yesNo(B7(18),[...LEATHERS.map(n=>({takeAll:n})),{if:'pit6 leathers out',do:[
    {unset:'pit6 leathers out'},{cell:sq(15,2),model:5},{say:B7(73)}]}])]}]},
  {if:'pit6 plaque',do:[],else:[{say:B7(17)},{set:'pit6 plaque'}]},
  {if:'pit6 leathers out',do:[{spoil:57}],else:[{spoil:57},{has:'leather vest',do:[{set:'pit6 leathers out'},{cell:sq(15,2),model:2},{say:B7(74)}]}]}];

// ---- S3: the treasure. Pillaging it angers the god (the fire tiles then kill); coins given are added to the god's
// favour, and given back when the treasure is pillaged after all.
const treasure=[{if:'pit6 pillaged',do:[{spoil:58}],else:[{ask:B7(19),options:[
  {text:B7(20),do:[{set:'pit6 pillaged'},{set:'pit6 curse'},{ifCount:'pit6 gift',atLeast:1,do:[{say:B7(78),fill:['money:pit6 gift']},{money:{var:'pit6 gift'}}]},{spoil:58}]},
  {text:B7(21),do:[{ifParty:1,do:[{number:B7(22),max:'money/10',default:0},{count:'pit favour',by:'input'},{count:'pit6 gift',by:'input*10'},
    {money:{var:'input',times:-10}}]}]}]}]}];

// ---- S1: the Salamander Stone. While the Golem lives, taking it asks: swap it for the sword the Golem forged (the
// sword is given up) or just take it (the Golem warns; the god is angered). Either way the quest note is written.
const stone=[{if:'pit6 stone',do:[{if:'pit6 sword in chest',do:[{spoil:62}],else:[{say:B7(79)}]}],
  else:[{if:'pit6 golem dead',do:[{spoil:59},{set:'pit6 stone'}],else:[yesNo(B7(23),[{ask:B7(24),options:[
    {text:B7(25),do:[{take:'asthenil sword'},{set:'pit6 swapped'}]},
    {text:B7(26),do:[{say:B7(27)},{set:'pit6 curse'}]}]},{set:'pit6 stone'},{spoil:59},{say:B7(75)}])]}]}];

// ---- the Golem. He comes when the party walks into the forge hall (I3/J3/I2/J2) or touches the anvil (H6):
// attack (a fight with the Golem, MONSTER.DAT 98; beaten, he forges nothing and the god is angered), flee (to M9),
// or wait: with the stone medallion he lights the forge, and the heat kills anyone not wearing all three leathers.
// He then forges for five hours (OUR READING: the lab counts an hour per look at the anvil) and gives the asthenil
// sword, or puts it in the stone's chest if the stone was swapped.
const heat=[{eachHero:[{ifWearing:LEATHERS,do:[],else:[{say:B7(65),fill:['name','him','he','his','he','his']},{hurtTo:0}]}]}];
const fightGolem=[{fight:{like:'TRAP1',monsters:[[98,1]]}},{set:'pit6 golem dead'},{set:'pit6 forge done'},{set:'pit6 curse'}];
const golem=[{ask:B7(58),options:[
  {text:B7(59),do:fightGolem},
  {text:B7(60),do:[{move:'M9'}]},
  {text:B7(61),do:[{talk:'GOLEM2.TLK',partner:0},{if:'pit6 pledge',do:[{say:B7(62)},{say:B7(63)},{say:B7(64)},...heat,
    {ifParty:1,do:[{say:B7(67)},{say:B7(68)},{set:'pit6 forging'},{setCount:'pit6 forge',to:5}]}]}]}]}];
// The Golem's own words are GOLEM2.TLK (one partner). He asks for Ingerimm's pledge and the party holds out an item;
// only the stone medallion counts (the program compares item 316), and he keeps it. Anything else and he asks again.
const pledge=[{has:'stone medallion',do:[{take:'stone medallion'},{set:'pit6 pledge'}],else:[{next:4}]}];
const GOLEM2={0:{1:[{say:'GOLEM2.TLK#4'},...pledge],5:[{say:'GOLEM2.TLK#5'},...pledge]}};
const notStarted=(d)=>[{if:'pit6 forge done',do:[],else:[{if:'pit6 forging',do:[],else:[{if:'pit6 golem dead',do:[],else:d}]}]}];
const finish=[{if:'pit6 swapped',do:[{say:B7(70)},{set:'pit6 sword in chest'}],else:[{say:B7(71)},{give:'asthenil sword'}]},{say:B7(72)},
  {unset:'pit6 forging'},{set:'pit6 forge done'}];
const anvil=[...notStarted(golem),{if:'pit6 forging',do:[{count:'pit6 forge',by:-1},
  {ifCount:'pit6 forge',atLeast:1,do:[{say:B7(69)},{wait:60}],else:finish}]}];

// ---- G12: the cistern. Taste (fills the water skins; sooty heroes wash, charisma +2) or lift the grate (an agility
// test +2; a soaking is one chance in ten of the second illness, as the program rolls it). Leaving the grate off when
// asked costs the god's favour 10.
const cistern=[{if:'pit6 grate off',do:[],else:[{ask:B7(0),options:[
  {text:B7(31),do:[{wait:5},{fillSkins:true},{say:B7(33)},{if:'pit soot',do:[{pick:'any'},{say:B7(30),fill:['name','his','his']},{attr:'charisma',by:2,who:'all'},{unset:'pit soot'}]}]},
  {text:B7(32),do:[{wait:5},{pick:'any'},{test:'agility',mod:2,pass:[{say:B7(35),fill:['name']}],fail:[{say:B7(34),fill:['name']},{set:'pit6 wet'},{sicken:2,chance:10}]},
    {set:'pit6 grate off'},yesNo(B7(36),[{if:'pit6 wet',do:[],else:[{say:B7(37),fill:['name','he']},{set:'pit6 wet'},{sicken:2,chance:20}]},{say:B7(38)}])]}]}]},
  {if:'pit6 grate off',do:[yesNo(B7(39),[{pick:'any'},{if:'pit6 wet',do:[{say:B7(40),fill:['name','he']}],
    else:[{test:'agility',mod:2,pass:[{say:B7(42),fill:['name']}],fail:[{say:B7(41),fill:['name','him','he']},{sicken:2,chance:10}]}]},
    {unset:'pit6 grate off'},{unset:'pit6 wet'},{wait:5}],null,[{count:'pit favour',by:-10}])]}];

// ---- L9: the patterned wall. A torch held to the round spot burns it away (L9 becomes floor). OUR READING: the
// program lets the player pick the hero and the item; the lab takes whoever carries a torch.
const pattern=[{if:'pit6 wall open',do:[],else:[{has:'parchments',do:[{say:B7(45)}]},yesNo(B7(46),[{pick:'holder:torch'},
  {ifPicked:'hero',do:[{say:B7(49),fill:['name']},{set:'pit6 wall open'},{cell:sq(11,10),model:0}],else:[{say:B7(50)}]}])]}];

// ---- the stone portal: no mechanism and no Foramen opens it; after three tries the party knows it is trapped.
// OUR READING: which square is the portal (the level's one odd wall, F18).
const portal=[{ask:B7(51),options:[{text:B7(52),do:[{say:B7(54)},{count:'pit6 portal',by:1}]},
  {text:B7(53),do:[{pick:'chooser'},{say:B7(56)},{count:'pit6 portal',by:1}]}]},{ifCount:'pit6 portal',atLeast:3,do:[{say:B7(57)}]}];

// ---- the rat hole at R13 is an empty one (BINGE.LTX)
const ratHole=[{say:BX(3)},{ask:BX(19),options:[{text:BX(4),do:[{say:BX(7)}]},
  {text:BX(5),do:[{pick:'any'},{chance:3,do:[{say:BX(8),fill:['name','he','him']},{hurt:2}],else:[{say:BX(9),fill:['name','his']}]},{wait:5}]},
  {text:BX(6),do:[{has:'torch',do:[{chance:3,do:[{say:BX(17)}],else:[{say:BX(18)}]},{wait:5}],else:[{say:BX(20)}]}]}]}];

const script={map:'BINGE7',height:20,start:[],events:[
  {at:['G16'],on:'step',once:false,do:slab},
  {at:['M8'],on:'step',once:false,do:[{set:'pit6 from west'}]},
  {at:['O8'],on:'step',once:false,do:[{unset:'pit6 from west'}]},
  {at:['M7','M6','M5'],on:'step',once:false,do:westTile},
  {at:['O7','O6','O5'],on:'step',once:false,do:eastTile},
  {at:['N5'],on:'step',once:false,do:bottomTile},
  {at:['I3','I2','J3','J2'],on:'step',once:false,do:notStarted(golem)},
  {at:['H6'],on:'face',once:false,do:anvil},
  {at:['S10'],on:'face',once:false,do:leathers},
  {at:['S3'],on:'face',once:false,do:treasure},
  {at:['S1'],on:'face',once:false,do:stone},
  {at:['R16'],on:'face',once:false,do:[{chest:43}]},
  {at:['L15'],on:'face',once:false,do:[{chest:44}]},
  {at:['K14'],on:'face',once:false,do:[{chest:45}]},
  {at:['G12'],on:'face',once:false,do:cistern},
  {at:['L9'],on:'face',once:false,do:pattern},
  {at:['F18'],on:'face',once:false,do:portal},
  {at:['R13'],on:'face',once:false,do:ratHole},
  // N16: the double bearded key opens the block at N16 (it drops away)
  {at:['N16'],on:'face',once:false,do:[{if:'pit6 block',do:[],else:[{has:'double bearded key',do:[{pick:'holder:double bearded key'},
    {say:B7(16),fill:['name']},{set:'pit6 block'},{cell:'N16',model:0}]}]}]},
  // A16: the way out to the mountain, by the road at Finsterkoppen (OUR READING of where it comes out); the cave entry
  // collapses behind it (A16 then shows fallen rock, which only says there is no way back).
  {at:['A16'],on:'face',once:false,do:[{if:'pit6 collapsed',do:[{say:B7(29)}],else:[{say:B7(28)},{set:'pit6 collapsed'},{cell:'A16',model:22},{road:5}]}]},
  // P17: the stairs up to BINGE6A (open only once the slab there was lifted)
  {at:['P17'],on:'face',once:false,do:[{if:'pit5 slab',do:[{move:'E16',map:'BINGE6A'}]}]},
  // B18: the bottom of the chimney shaft: up to BINGE5. OUR READING: the rope descent from here is not decoded.
  {at:['B18'],on:'face',once:false,do:[{ask:BX(34),options:[{text:BX(35),do:[{wait:15},{say:BX(42)},{move:'C18',map:'BINGE5'}]}]}]}
],talks:{'GOLEM2.TLK':GOLEM2}};
(root.ROA2EVENT_SCRIPTS=root.ROA2EVENT_SCRIPTS||{})[script.map]=script;
if(typeof module!=='undefined'&&module.exports)module.exports=script;
})(typeof window!=='undefined'?window:globalThis);
