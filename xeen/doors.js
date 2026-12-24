/* World of Xeen: what each wall number is, and opening the ones that are shut. Found by walking into, bashing and picking one of each kind in
   the original (DOSBox, 23 December 2026) and comparing its saves. Our own code.
   look: [picture file 1 or 2, frame, can the party walk through]. Frames of f<style>2.fwl: 0 shut door, 1 open door, 2 grate, 3 smashed hole,
   4-5 arches, 6 crest, 7 raised grate, 8 double door, 9 pillars.
   Tried: 1 2 4 5 let you through (5 looks like plain wall: a secret way), 8 never does, 9 11 13 only once opened; a smashed wall becomes 3,
   a picked grate 6, a picked door 1. Their pictures are the game's (the lists at 146c, 1203); whether 7 10 12 14 15 let you through is (ours), as no map we tried has them. */
(function(root){
'use strict';
const LOOK={1:[2,1,1],2:[2,9,1],3:[2,3,1],4:[2,0,1],5:[1,0,1],6:[2,7,1],7:[2,8,1],8:[1,0,0],9:[2,2,0],10:[2,6,0],11:[1,6,0],12:[1,1,0],13:[2,0,0],14:[2,4,1],15:[2,5,1]};
/* the shut ones: what they are called, which of the map's numbers says how strong they are, and what picking the lock turns them into */
const SHUT={13:{name:'door',strong:'door',picked:1},9:{name:'grate',strong:'grate',picked:6},11:{name:'wall',strong:'door'}};
const SMASHED=3,RACE_THIEF={Elf:10,Dwarf:5,Gnome:10,'Half-orc':-10};   // the manual's table
/* a hero's thievery: only with the skill (number 0). Robbers start at 30, Ninjas at 15, two more a level */
function thievery(m,gear){return m.skills&&m.skills[0]?Math.max(0,(m.level|0)*2+(m.cls==='Robber'?30:m.cls==='Ninja'?15:0)+(RACE_THIEF[m.race]||0)+(gear|0)):0;}
/* Read from the player's CD program (WORLD/XEEN.DAT). bash (2b95:1d39): the first two heroes who can act add up their might, and 1 to 30,
   against the wall's number; 2 hit points each, every try. pick (070d:0004, and chests 1b98:254e): one time in four the trap goes off first,
   then thievery and 1 to 20 against the lock; what it teaches is ten times the lock's number for every level of the hero */
const bashes=(might,strength,roll)=>might+roll(30)>=strength;
function picks(skill,lock,roll){const trap=roll(4)===1;return {trap,open:skill+roll(20)>=lock};}
const pickExp=(lock,level)=>10*lock*Math.max(1,level|0);
/* the things that hold treasure and have locks of their own: object pictures, by side */
const CHESTS={clouds:[16,58,73],dark:[15,16,58,73],swords:[15,16,58,73]};
const XeenDoors={CHESTS,LOOK,SHUT,SMASHED,thievery,bashes,picks,pickExp};
if(typeof module!=='undefined'&&module.exports)module.exports=XeenDoors;else root.XeenDoors=XeenDoors;
})(typeof self!=='undefined'?self:this);
