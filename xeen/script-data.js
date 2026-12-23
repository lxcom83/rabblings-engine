/* World of Xeen map scripts: the game's tables and rules that the script runner in index.html needs.
   Kept apart from the runner so they can be read (and checked against the game) on their own.
   Facts about the original game; the numbers follow how ScummVM records the game's own code. */
(function(root){
'use strict';

/* "Who will search?" (op 32, WhoWill): the action words, by number */
const WHO_ACTIONS=['search','open','drink','mine','touch','read','learn','take','bang','steal','bribe','pay','sit','try','turn','bathe',
 'destroy','pull','descend','toss a coin','pray','join','act','play','push','rub','pick','eat','sign','close','look','try'];

/* the character skills, by number (Thievery 0 ... Danger Sense 17) */
const SKILLS=['Thievery','Arms Master','Astrologer','Body Builder','Cartographer','Crusader','Direction Sense','Linguist','Merchant',
 'Mountaineer','Navigator','Path Finder','Prayer Master','Prestidigitator','Swimmer','Tracker','Spot Secret Doors','Danger Sense'];

/* conditions, by the game's number, and the engine's names for the ones it keeps (dead and eradicated are 0 hit points) */
const CONDITION_NAMES=['cursed','heartbroken','weak','poisoned','diseased','insane','in love','drunk','asleep','depressed','confused',
 'paralysed','unconscious','dead','stone','eradicated'];
const ENGINE_CONDITION={0:'cursed',3:'poisoned',4:'diseased',10:'confused',11:'paralysed',14:'stone'};

/* how many bytes a value takes after a mode number (gold, experience: 4; time, gems, food: 2; the rest: 1) */
function valueWidth(mode){return (mode===16||mode===34||mode===100)?4:(mode===25||mode===35||mode===101||mode===106)?2:1;}

/* where a party lands when it falls off the clouds or the sky (no Levitate), by side and map: [map, x, y, facing or -1] */
function fallTarget(sideKey,maze,x,y){
 if(sideKey==='swords'){if(maze!==52)return [49,7,0,-1];if(x===8&&y===7)return [78,8,2,-1];return [22,7,9,-1];}
 const d=maze-25;
 if(sideKey==='clouds'){
  if([0,26,27,28,29].includes(d))return [24,11,9,-1];
  if([1,30,31,32,33].includes(d))return [12,6,15,-1];
  if([2,34,35,36,37,51,52,53].includes(d))return [15,4,12,2];
  if([40,41].includes(d))return [14,8,3,-1];
  if([44,45].includes(d))return [1,8,7,0];
  if(d===49)return [12,11,13,2];
  if([57,58,59].includes(d))return [5,12,7,0];
  if(d===60)return [6,12,3,0];
  return [23,12,10,0];}
 /* Darkside: the sky maps above the land drop to the land map below them */
 if(maze>88&&maze<114)return [maze-88,x,y,-1];
 const T=[[[0],89,2,14],[[1],109,13,14],[[2],112,13,3],[[3],92,2,3],[[12,13],14,10,2],[[16,17,18],4,5,14],[[20,21,22],21,9,11],
  [[24,25,26],1,10,4],[[28,29,30,31],26,12,10],[[32,33,34,35],3,4,9],[[36,37,38,39],16,2,7],[[40,41,42,43],23,10,9],[[44,45,46,47],13,2,10]];
 for(const [ds,m,fx,fy] of T)if(ds.includes(d))return [m,fx,fy,-1];
 if(d===103||d===104)return [8,11,15,0,'clouds'];
 if(d===105)return [24,11,9,-1];if(d===106)return [12,6,15,-1];if(d===107)return [15,4,12,-1];
 return [29,25,21,0];}

/* the passwords to the magic mirrors (op 21 with type 0): read from DARK.CC's xeenmirr.txt / darkmirr.txt (32 bytes each:
   a name of up to 27 letters, the map, x, y, facing; 0,0 means the map's own arrival square) */
function readMirrors(b){const out=[];if(!b)return out;const s8=v=>v>127?v-256:v;
 for(let o=0;o+32<=b.length;o+=32){let n='';for(let i=0;i<27&&b[o+i];i++)n+=String.fromCharCode(b[o+i]);out.push({name:n.trim(),map:b[o+28],x:s8(b[o+29]),y:s8(b[o+30]),dir:s8(b[o+31])});}
 return out;}

/* the mirror numbers that end a game instead of carrying the party (the game's): by side */
const MIRROR_ENDINGS={dark:{33:'dark',34:'world',35:'clouds'},clouds:{40:'clouds',60:'dark',61:'world'}};

/* which game the ending command (op 30) wins, by side and map, or null where it does nothing. Swords of Xeen has a stray one just inside
   Greyhaven's gate (map 49): walked over and tried with the space bar in the original, nothing happens */
function endingFor(sideKey,maze){return sideKey==='swords'?(maze===49?null:'swords'):'clouds';}

root.XeenScript={endingFor,WHO_ACTIONS,SKILLS,CONDITION_NAMES,ENGINE_CONDITION,valueWidth,fallTarget,readMirrors,MIRROR_ENDINGS};
if(typeof module!=='undefined')module.exports=root.XeenScript;
})(typeof window!=='undefined'?window:globalThis);
