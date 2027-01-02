/* World of Xeen map scripts: the game's tables and rules that the script runner in main.js needs.
   Kept apart from the runner so they can be read (and checked against the game) on their own.

   Where each table came from: read by us out of the player's own CD copy (WORLD/XEEN.DAT, the main program) with our own disassembler.
   Places are the program's segment:offset; "data" is its data segment, which starts at 0x4d890 in the file.
     WHO_ACTIONS      32 word pointers at data 29bc
     SOUNDS           6 far pointers at data 303c
     SKILLS           18 pointers at data 2f54          CONDITION_NAMES  16 pointers at data 2ec0
     valueWidth       the three number-reading tables in the give-and-take command (210b:0bb2) and its twins for the tests (210b:09bd)
     fallTarget       070d:0339 (Clouds) and 070d:03e0 (Darkside); Swords of Xeen's own program, 06e0:02da
     MIRROR_ENDINGS   210b:1874 to 210b:1906
     endingFor        op 30's handler (210b:2428); Greyhaven's stray one was tried in the original */
(function(root){
'use strict';
const TXT=(typeof module!=='undefined'&&module.exports)?require('../lib/text.js'):root.RabText;   /* old code pages */

/* "Who will search?" (op 32, WhoWill): the action words, by number */
const WHO_ACTIONS=['search','open','drink','mine','touch','read','learn','take','bang','steal','bribe','pay','sit','try','turn','bathe',
 'destroy','pull','descend','toss a coin','pray','join','act','play','push','rub','pick','eat','sign','close','look','try'];

/* command 40 plays one of these recorded sounds from the player's files */
const SOUNDS=['ahh','whereto','gulp','null','scream','laff1'];

/* the character skills, by number (Thievery 0 ... Danger Sense 17) */
const SKILLS=['Thievery','Arms Master','Astrologer','Body Builder','Cartographer','Crusader','Direction Sense','Linguist','Merchant',
 'Mountaineer','Navigator','Path Finder','Prayer Master','Prestidigitator','Swimmer','Tracker','Spot Secret Doors','Danger Sense'];

/* conditions, by the game's number; the engine's names for them (kept in m.cond) are in health.js, in the same order */
const CONDITION_NAMES=['cursed','heartbroken','weak','poisoned','diseased','insane','in love','drunk','asleep','depressed','confused',
 'paralysed','unconscious','dead','stone','eradicated'];
const ENGINE_CONDITION=['cursed','heartbroken','weak','poisoned','diseased','insane','inlove','drunk','asleep','depressed','confused','paralysed','unconscious','dead','stone','eradicated'];

/* how many bytes a value takes after a mode number (gold, experience: 4; time, gems, food: 2; the rest: 1) */
function valueWidth(mode){return (mode===16||mode===34||mode===100)?4:(mode===25||mode===35||mode===101||mode===106)?2:1;}

/* where a party lands when it falls off the clouds or the sky (no Levitate), by side and map: [map, x, y, facing or -1 for the way it was
   facing, and the side when it changes]. The fall itself hurts for 100 (stepSurface) */
const D=(list,to)=>list.map(d=>[d+25,to]);
const FALLS={
 clouds:new Map([...D([0,26,27,28,29],[24,11,9,-1]),...D([1,30,31,32,33],[12,6,15,-1]),...D([2,34,35,36,37,51,52,53],[15,4,12,-1]),
  ...D([40,41],[14,8,3,2]),...D([44,45],[1,8,7,0]),...D([49],[12,11,13,2]),...D([57,58,59],[5,12,7,0]),...D([60],[6,12,3,0])]),
 dark:new Map([...D([0],[89,2,14,-1]),...D([1],[109,13,14,-1]),...D([2],[112,13,3,-1]),...D([3],[92,2,3,-1]),...D([12,13],[14,10,2,-1]),
  ...D([16,17,18],[4,5,14,-1]),...D([20,21,22],[21,9,11,-1]),...D([24,25,26],[1,10,4,-1]),...D([28,29,30,31],[26,12,10,-1]),
  ...D([32,33,34,35],[3,4,9,-1]),...D([36,37,38,39],[16,2,7,-1]),...D([40,41,42,43],[23,10,9,-1]),...D([44,45,46,47],[13,2,10,-1]),
  ...D([103,104],[8,11,15,0,'clouds'])])};
function fallTarget(sideKey,maze,x,y){
 if(sideKey==='swords')return maze!==52?[49,7,0,0]:x===8&&y===7?[78,8,2,0]:[22,7,9,0];
 if(sideKey==='dark'&&maze>88&&maze<113)return [maze-88,x,y,-1];   /* a sky map drops to the land map below it */
 return FALLS[sideKey].get(maze)||(sideKey==='clouds'?[23,12,10,0]:[29,25,21,0]);}

/* the passwords to the magic mirrors (op 21 with type 0): read from DARK.CC's xeenmirr.txt / darkmirr.txt (32 bytes each:
   a name of up to 27 letters, the map, x, y, facing; 0,0 means the map's own arrival square) */
function readMirrors(b){const out=[];if(!b)return out;const s8=v=>v>127?v-256:v;
 for(let o=0;o+32<=b.length;o+=32){const n=TXT.cstr(b,o,'cp437',27);out.push({name:n.trim(),map:b[o+28],x:s8(b[o+29]),y:s8(b[o+30]),dir:s8(b[o+31])});}
 return out;}

/* the mirror numbers that end a game instead of carrying the party (the game's): by side */
const MIRROR_ENDINGS={dark:{33:'dark',34:'world',35:'clouds'},clouds:{40:'clouds',60:'dark',61:'world'}};

/* which game the ending command (op 30) wins, by side and map, or null where it does nothing. Swords of Xeen has a stray one just inside
   Greyhaven's gate (map 49): walked over and tried with the space bar in the original, nothing happens */
/* Swords' own party file names 49 at 5,0: solid ground outside Greyhaven's walls. The game's new game stands at 7,0, its gate, and nobody begins, wakes or is loaded anywhere else off the town's floor */
const GATE={map:49,x:7,y:0,dir:0};
function beginsAt(sideKey,p){return sideKey==='swords'&&p&&p.map===49&&p.x===5&&p.y===0?Object.assign({},GATE):{map:p.map,x:p.x,y:p.y,dir:p.dir};}
function endingFor(sideKey,maze){return sideKey==='swords'?(maze===49?null:'swords'):'clouds';}

root.XeenScript={GATE,beginsAt,endingFor,WHO_ACTIONS,SOUNDS,SKILLS,CONDITION_NAMES,ENGINE_CONDITION,valueWidth,fallTarget,readMirrors,MIRROR_ENDINGS};
if(typeof module!=='undefined')module.exports=root.XeenScript;
})(typeof window!=='undefined'?window:globalThis);
