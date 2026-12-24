// Star Trail event script: the first level under the house (map FINAL1, 32 x 22): the Troll, the skull ornaments whose
// hooks hold the iron gate up, the madman's thorn tree and its flame key, the branch walls, the blue gong disk, Hesinde's
// offering, the frozen fountain and the warrioress in the ice, the wardrobes, the black statue and the false walls.
// Decoded from the game's own program (STAR.EXE): the handler the dungeon handler table names for FINAL1 (see FORMATS.md,
// "Story events in the program"). Texts by line number only (F = FINAL.LTX). Squares are the clue book's names.
// Where we could not read the program exactly: OUR READING.
(function(root){
const F=n=>'FINAL.LTX#'+n,YES='ALL_SECT.LTX#1',NO='ALL_SECT.LTX#2';
const yesNo=(q,yes,fill,no)=>({ask:q,fill,options:[{text:YES,do:yes},{text:NO,do:no||[]}]});
const sq=(c,r)=>String.fromCharCode(65+c)+(21-r);
const once=(flag,steps,after)=>({if:flag,do:after||[],else:[{set:flag},...steps]});
const step=(squares,steps)=>({at:squares,on:'step',once:false,do:steps});
const face=(squares,steps)=>({at:squares,on:'face',once:false,do:steps});

// the Troll that sleeps in the first passage (TROLL_FIGHT in FIGHT.LST). OUR READING: the program first lets the hero
// with the best of one attribute try to slip by; the lab always wakes him.
const troll=[once('final1 troll',[{say:F(103)},{fight:'TROLL_FIGHT'}])];

// the two skull ornaments: a Perception look, then a hero puts a finger in each eye socket and holds the hooks. While a
// hero holds them the iron gate can be pushed up. Walking on past the skulls makes the holder let go (F84).
const skull=[{if:'final1 hooks held',do:[yesNo(F(81),[{pick:'chooser'},{say:F(82),fill:['name','name']}])],else:[
  {pick:'random'},{test:'Perception',mod:8,fail:[{say:F(75),fill:['name']}],pass:[{say:F(76),fill:['name']},
    {pick:'random'},{test:'Perception',mod:12,fail:[{say:F(77),fill:['name']}],pass:[{say:F(78),fill:['name','him','name','he']},
      yesNo(F(79),[{say:F(83)},{pick:'chooser'},{say:F(80),fill:['name','name']},{set:'final1 hooks held'},{wait:5}])]}]}]}];
const letGo=[{if:'final1 hooks held',do:[{unset:'final1 hooks held'},{say:F(84),fill:['name','his']}]}];

// the iron gate (menu F67: push up / pick the lock / Foramen)
const gate=[{if:'final1 gate up',do:[],else:[{ask:F(67),options:[
  {text:F(68),do:[{if:'final1 hooks held',do:[{say:F(74)},{set:'final1 gate up'},{cell:sq(19,1),model:13}],else:[{say:F(73)}]}]},
  {text:F(69),do:[{say:F(71)}]},{text:F(70),do:[{say:F(72)}]}]}]}];
// going through: the gate crashes down behind the party (F65), afterwards F66. OUR READING: the program leaves the hero who
// held the hooks on the other side (the party splits); the lab keeps the party together.
const gateFalls=[{if:'final1 gate up',do:[{unset:'final1 gate up'},{unset:'final1 hooks held'},{cell:sq(19,1),model:22},
  once('final1 gate fell',[{say:F(65)}],[{say:F(66)}])]}];

// the madman's thorn tree: whoever looks is pricked and grows tired (F88; OUR READING: the program also makes the hero
// sick); the flame key in it takes Sleight of Hand +10 (F92), a failure stings again (F91)
const tree=[{if:'final1 flame key',do:[],else:[{say:F(86)},yesNo(F(87),[
  once('final1 tree looked',[{pick:'random'},{say:F(88),fill:['name','his','he']},{hurt:4},{wait:5}]),
  yesNo(F(89),[{say:F(90)},{pick:'chooser'},{test:'Sleight of Hand',mod:10,
    pass:[{say:F(92),fill:['name']},{give:'flame key'},{set:'final1 flame key'}],
    fail:[{say:F(91),fill:['name','he','his']},{hurt:3}]}])])]}];

// the walls of branches: pull one twice in vain (F93), the third time a wall opens (F95); after that the next step there
// makes the false section vanish (F96/F97)
const branches=[{ifCount:'final1 branches',atLeast:2,do:[once('final1 branch wall',[{say:F(95)},{cell:sq(27,2),model:0}])],
  else:[{count:'final1 branches',by:1},{say:F(93)}]}];
const wallGone=[{if:'final1 branch wall',do:[once('final1 wall vanished',[{say:F(96)},{say:F(97)},{cell:sq(27,2),model:0}])]}];

// the blue disk (a gong): at one spot only a soft sound (F99, F100); elsewhere the first strike brings the guards
// (cultist warriors and hunters: monsters 100 and 119), later strikes only noise (F102)
const disk=(soft)=>[yesNo(F(98),soft?[yesNo(F(99),[{say:F(100)}])]:[
  once('final1 gong',[{say:F(101)},{fight:{like:'TRAP1',monsters:[[100,4],[119,2]]}}],[{say:F(102)}])])];

// Hesinde's offering: astral points (F104) or, refused, life points (F106); refusing both: F115
const offering=[once('final1 hesinde',[yesNo(F(104),[{say:F(105)},{pick:'chooser'},{ifAstral:1,
    do:[{say:F(108),fill:['name','his','he']},{lower:'astralMax',by:4},{attr:'wisdom',by:1},{xp:50}],
    else:[{say:F(107)},{hurt:'1d6'}]}],
  null,[yesNo(F(106),[{say:F(105)},{pick:'chooser'},{say:F(109),fill:['name','his','he','his']},{lower:'lifeMax',by:7},
    {attr:'wisdom',by:2},{xp:50}],null,[{say:F(115)},{unset:'final1 hesinde'},{wait:5}])])])];

// the frozen fountain: a hero touches the ice (F113) and thaws the warrioress inside (F114, OUR READING: the program
// then plays a short scene and she leaves); afterwards the fountain gives a drink (F112) or is dry (F111)
const fountain=[{if:'final1 warrioress',do:[{say:F(111)}],else:[yesNo(F(110),[{pick:'random'},{say:F(113),fill:['name','he','his','he','he','his']},{sicken:6,chance:20},
  {say:F(114)},{set:'final1 warrioress'},{xp:20},{wait:30}])]}];

// the room of the three misshapen forms. OUR READING: the program carries a hero off and puts the party at U4.
const forms=[once('final1 forms',[{say:F(117)},{move:sq(21,17)}])];

// the flame key opens the door at T4 and sticks in the lock (F118); the guards behind it come (monsters 64 and 119), and
// one of them carries a document (F85)
const keyDoor=[{has:'flame key',do:[once('final1 key door',[{say:F(118)},{take:'flame key'},
  {fight:{like:'TRAP1',monsters:[[64,2],[119,3]]}},{say:F(85)},{give:'#346'},{cell:sq(1,12),model:13}])]}];

// false walls (F120): the hero in play sees through them
const falseWall=(flag,cell)=>[once(flag,[{pick:'best:Perception'},{say:F(120),fill:['name']},{cell,model:7}])];

// the black statue in its alcove (F121): its statuette can be taken
const statue=[once('final1 statuette',[{say:F(121)},{give:'black statuette'}])];

// the wardrobes: two loot piles (SPOIL.DAT 60 and 61)
const wardrobe=n=>[{spoil:n}];

const script={map:'FINAL1',height:22,start:[],events:[
  step([sq(1,6)],troll),
  step([sq(16,2),sq(17,1),sq(17,2),sq(17,3)],letGo),
  // patrols: cultists (54), warriors (100) and hunters (119)
  step([sq(8,6),sq(8,7)],[once('final1 patrol 1',[{fight:{like:'TRAP1',monsters:[[54,1],[100,1],[119,1]]}}])]),
  step([sq(14,6),sq(14,7)],[once('final1 patrol 2',[{fight:{like:'TRAP1',monsters:[[54,1],[100,1],[119,1]]}}])]),
  // cave spiders
  step([sq(24,8),sq(25,8),sq(26,8),sq(25,7)],[once('final1 spiders 1',[{fight:{like:'TRAP1',monsters:[[38,4],[39,3],[39,4]]}}])]),
  step([sq(1,1),sq(1,2),sq(2,1)],[once('final1 spiders 2',[{fight:{like:'TRAP1',monsters:[[37,3],[39,2]]}}])]),
  step([sq(1,12),sq(2,12),sq(3,12),sq(2,13),sq(3,13),sq(1,14),sq(2,14),sq(3,14)],fountain),
  step([sq(17,17),sq(17,18),sq(17,19)],forms),
  step([sq(18,1),sq(19,2),sq(20,2),sq(21,1)],gateFalls),
  step([sq(27,1),sq(27,2),sq(27,3)],wallGone),
  // back up into the house in Tjolmar
  // (after the last battle that is the end of the story: s117:86c)
  face([sq(28,0)],[yesNo(F(116),[{if:'final3 last battle',do:[{ending:'won'}],else:[{move:'F12',map:'TJOLMAR'}]}])]),
  face([sq(30,20)],[{move:'^20',map:'FINAL2'}]),
  face([sq(19,1)],gate),
  face([sq(15,1),sq(15,3)],skull),
  face([sq(17,2)],tree),
  face([sq(27,1),sq(27,3)],branches),
  face([sq(13,0)],disk(true)),face([sq(10,0),sq(10,3),sq(12,3)],disk(false)),
  face([sq(5,13)],offering),
  face([sq(2,8)],[{chest:46}]),face([sq(17,20)],[{chest:47}]),
  face([sq(7,3)],wardrobe(60)),face([sq(7,2)],wardrobe(61)),
  face([sq(28,15)],falseWall('final1 false wall 1',sq(28,15))),
  face([sq(24,17)],falseWall('final1 false wall 2',sq(24,17))),
  face([sq(19,17)],keyDoor),
  face(['F8','K8','K6','K4'],statue)]};

if(typeof module==='object'&&module.exports)module.exports=script;
else (root.ROA2EVENT_SCRIPTS=root.ROA2EVENT_SCRIPTS||{})[script.map]=script;
})(this);
