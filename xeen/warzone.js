/* The Warzone (service 6, on a map of its own): the Battle Master asks how strong and how many, sets the monsters loose, and counts the party's wins.
   Read by us from the player's CD program (23cd:23f4). The words come from the map's own text file and the program. Our own code.
   o: {texts, alive() monsters still up, rnd(a,b), party, say(name,text,ask), number(name,text), place(list of {type,x,y}), leave(map,x,y,dir)} */
(function(root){
'use strict';
const O=(typeof module!=='undefined'&&module.exports)?require('./ours.js'):root.XeenOurs,FACE=27;
/* which monsters come at level 1 to 10: seven kinds a level, a few left out */
function kind(level,rnd){let k=(level-1)*7+rnd(1,7);if(k>67)k-=3;if(k===59)k=60;if(k===28)k=29;return k;}
/* where each one starts; never inside the four posts */
function spot(rnd){const x=rnd(3,11);let y=rnd(2,10);if((x===5||x===10)&&(y===8||y===4))y=5;return [x,y];}
const nth=n=>n+(String(n).padStart(5,'0')[3]==='1'?'th':['th','st','nd','rd'][n%10]||'th');
async function visit(o){const W=o.word||((k,ours)=>ours),NAME=W('Battle Master',O.warMaster);const say=(t,ask)=>o.say(NAME,t,FACE,ask),T=o.texts;
 if(o.begun()){if(o.alive()){await say(T[4],false);return 'stay';}
  for(const m of o.party)m.arena=(m.arena|0)+1;for(const m of o.party){m.awards=m.awards||[];if(!m.awards.includes(9))m.awards.push(9);}
  await say(T[3].replace('%d%s',nth(o.party[0].arena)),false);o.end();return o.leave(28,7,6,1);}
 if(o.party.some(m=>(m.arena|0)>=99)){await say(W('You again?',O.warEnough),false);return o.leave(28,7,6,1);}
 if(!await say(T[0],true)){await say(T[1],false);return o.leave(6,12,4,3);}
 let level,count;do{level=await o.number(NAME,W('level of monsters',O.warLevel),FACE);if(!level)return 'stay';}while(level>10);
 do{count=await o.number(NAME,W('How many monsters',O.warCount),FACE);if(!count)return 'stay';}while(count>20);
 await say(T[2],false);const kinds=Array.from({length:5},()=>kind(level,o.rnd));o.begin(kinds,Array.from({length:count},()=>{const [x,y]=spot(o.rnd);return {i:o.rnd(0,4),x,y};}));return 'stay';}
const XeenWarzone={visit,kind,spot,nth};
if(typeof module!=='undefined'&&module.exports)module.exports=XeenWarzone;else root.XeenWarzone=XeenWarzone;
})(typeof self!=='undefined'?self:this);
