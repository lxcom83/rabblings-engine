/* World of Xeen: which outdoor squares the party may step on, kept apart from the page so it can be tested on its own.
   Every rule here was tried in the original games (DOSBox, 23 December 2026), by walking a party with and without the skill:
     shallow water  only when every hero has the Swimmer skill, or walking on water          (Clouds and Swords)
     deep water     only when walking on water; swimmers are stopped                         (Clouds)
     dense forest   only with two or more Pathfinders                                        (Clouds, Darkside and Swords)
     mountains      only with two or more Mountaineers                                       (Clouds, Darkside and Swords)
   Light forest, tall grass, palms and dead trees never stop anyone (Swords). The edge of the world always does.
   Our own code. */
(function(root){
'use strict';
const SWIMMER=14,MOUNTAINEER=9,PATHFINDER=11;
const DENSE=/^d(sno)?tree$/,MOUNTAIN=/mnt|mount/;
/* heroes: the party (each with skills[]); walking: Walk on Water is active */
function skillsOf(heroes,walking){const h=heroes||[],n=k=>h.filter(m=>m.skills&&m.skills[k]).length;
 return {swim:h.length>0&&n(SWIMMER)===h.length,climb:n(MOUNTAINEER)>=2,path:n(PATHFINDER)>=2,walk:!!walking};}
/* why this square can't be entered: 'edge', 'shallow', 'deep', 'mountain', 'forest', or '' when it can */
function stops(surface,scenery,p){
 if(surface==='space')return 'edge';
 if(scenery&&MOUNTAIN.test(scenery))return p.climb?'':'mountain';
 if(scenery&&DENSE.test(scenery)&&!p.path)return 'forest';
 if(surface==='dwater')return p.walk?'':'deep';
 if(surface==='water')return p.walk||p.swim?'':'shallow';
 return '';}
/* a step from one square to the next. here/there: {surface, scenery}; around(): the squares beside the party.
   A party left standing in water it can no longer cross (the spell ended, or an old save) may always wade out: to a square it may
   stand on if one is beside it, otherwise through more of the same water, never from shallow into deep */
function step(here,there,p,around){const why=stops(there.surface,there.scenery,p);if(!why)return '';
 const stuck=stops(here.surface,here.scenery,p);if(!(stuck==='shallow'||stuck==='deep')||!(why==='shallow'||why==='deep'))return why;
 if(around().some(s=>s&&!stops(s.surface,s.scenery,p)))return why;
 return stuck==='shallow'&&why==='deep'?why:'';}
const WORDS={edge:'There is nothing beyond.',shallow:'The water stops you: every hero must know how to swim, or someone must cast Walk on Water.',
 deep:'The water is too deep to cross without Walk on Water.',forest:'The forest is too thick: it takes two Pathfinders to get through.',mountain:'The mountains stop you: it takes two Mountaineers to climb them.'};
const XeenGround={stops,step,skillsOf,WORDS,SWIMMER,MOUNTAINEER,PATHFINDER};
if(typeof module!=='undefined'&&module.exports)module.exports=XeenGround;else root.XeenGround=XeenGround;
})(typeof self!=='undefined'?self:this);
