/* Saved games from older versions of this player, put right as they are loaded. Each repair is done once and leaves its mark in the save. Our own code.
     XeenOldSaves.elder(play, done, refresh) -> how many weapons came back
   The six Elder weapons of Swords of Xeen: up to 24 December 2026 their chests gave a piece of armour in place of each (the weapon's number was read as armour),
   and the chests were used up. The people who wait for the weapons then waited for good, and the Source's guards could not be touched. */
(function(root){
'use strict';
/* chest: the square whose script gave it. weapon and mat: what lies there. armour: the number of the piece that came instead, of the same material.
   told: the line at Bec Du Lac's (map 55, 10,8) that is struck out once he has seen it. He never keeps the weapon */
const ELDER=[{chest:'95:6,1',weapon:35,mat:67,armour:0,told:9},{chest:'67:1,14',weapon:36,mat:103,armour:1,told:10},{chest:'73:11,4',weapon:37,mat:82,armour:2,told:11},
 {chest:'48:13,9',weapon:38,mat:90,armour:3,told:12},{chest:'29:6,5',weapon:39,mat:75,armour:4,told:13},{chest:'83:3,12',weapon:40,mat:97,armour:5,told:14}];
const ROOM=9,count=(m,cat)=>m.gear.filter(g=>g.cat===cat).length;
/* P: one adventure's play as kept; done: the used-up squares (a Set of 'swords:map:x,y' and '...#facing#line=command'); refresh(hero): what he wore has changed;
   name(g): what a thing in the pack is called */
function elder(P,done,refresh,name){if(!P||P.elder)return 0;P.elder=1;if(!P.party)return 0;let n=0;
 const heroes=[...P.party.members,...(P.roster||[])];for(const m of heroes)if(!m.gear)m.gear=[];if(!P.pack)P.pack=[];
 const lying=[P.loot,P.found].filter(L=>L&&L.items),things=()=>[...heroes.flatMap(m=>m.gear.map(g=>({g,m}))),...P.pack.filter(i=>i.g).map(i=>({g:i.g,i})),...lying.flatMap(L=>L.items.map(g=>({g})))];
 for(const E of ELDER){
  if(!done.has('swords:'+E.chest))continue;   /* the chest is still full: it gives the weapon itself, and a piece like the wrong one is an honest one */
  if([...done].some(k=>k.startsWith('swords:55:10,8#')&&k.includes('#'+E.told+'=')))continue;
  const all=things();if(all.some(({g})=>g.cat==='weapons'&&g.id===E.weapon))continue;
  const like=all.filter(({g})=>g.cat==='armour'&&g.id===E.armour&&g.mat===E.mat).sort((a,b)=>(a.g.bonus?1:0)-(b.g.bonus?1:0))[0];
  const g=like?like.g:{};const worn=g.worn;Object.assign(g,{cat:'weapons',id:E.weapon,mat:E.mat,bonus:0,worn:0,v:2});n++;
  const pack=()=>P.pack.push({name:name?name(g):'',g,level:1});
  if(!like){const m=P.party.members.find(m=>count(m,'weapons')<ROOM);if(m)m.gear.push(g);else pack();}   /* sold or thrown away */
  else if(like.i)like.i.name=name?name(g):like.i.name;
  else if(like.m){if(count(like.m,'weapons')>ROOM){like.m.gear.splice(like.m.gear.indexOf(g),1);const m=P.party.members.find(m=>m!==like.m&&count(m,'weapons')<ROOM);if(m)m.gear.push(g);else pack();}   /* nine of a kind is all anybody carries; the shared pack has no end */
   if(worn&&refresh)refresh(like.m);}}
 return n;}
const XeenOldSaves={ELDER,elder};
if(typeof module!=='undefined'&&module.exports)module.exports=XeenOldSaves;else root.XeenOldSaves=XeenOldSaves;
})(typeof self!=='undefined'?self:this);
