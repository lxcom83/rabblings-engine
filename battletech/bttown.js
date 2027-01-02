/* BattleTech: The Crescent Hawk's Inception: what each tile of its towns is, for raising them in 3D (render/town3d.js). Our own code; learnt by looking at the tile sheet
   and the town maps of the player's own copy. RabBTTown.kinds[tile], and .ruined[tile] for the sheet of the town after the attack; RabBTTown.flat(tile): 0: plain ground; 1: a thing that stands on grass; 2: under a house; 3: rubble. Its dots need not be drawn then. */
(function(root){
'use strict';
const kinds=[],set=(l,k)=>{for(const t of l)kinds[t]={...k};},roof=(l,top,wall,more)=>set(l,{part:'roof',top,wall,...more}),wall=(l,w)=>set(l,{part:'wall',wall:w});
roof([121],'metal','salmon');roof([115,116,117,118,119,120,122,123,124,125,126],'metal','salmon');roof([218,219,220],'metal','grey');
roof([232,96,127,128,129,136,137,138,139,140,142,144,145,146],'concrete','glass');roof([130,131,132,133,134],'concrete','girder');
roof([233,234,241,226,246],'concrete','blue');roof([247],'concrete','blue',{thing:'vents'});roof([191],'concrete','white');roof([189,201],'concrete','glass',{thing:'vents',free:true});roof([231],'concrete','blue',{thing:'crane'});roof([202],'concrete','blue',{thing:'box',free:true});
roof([150],'deck','glass',{thing:['pipes','box','pipes','vents'],free:true});roof([228,114],'deck','glass',{thing:['pipes','crane','box'],free:true});roof([222,223,227],'deck','tan');roof([221],'deck','tan',{thing:'dish_big',dx:8,dy:8});
roof([182],'grid','glass');roof([177],'concrete','glass',{thing:'dish'});roof([170],'pad','glass');roof([164,165,166,168,171,172,173,174,175],'concrete','glass',{thing:'vault'});roof([155],'concrete','red',{thing:['dome','dome','dome_mast']});
wall([135,141,161,162,163,167,169,178,179,180,181,183,184],'glass');wall([85,86,103,185,208,209,224,225,235,236,237,238,239,240,242,243,244,245,248,249],'blue');wall([190,192,193,194,195,196,197,198,199,200,203,204,205,206,207],'white');
wall([92,94,97,98,99,100,101,102,108,109,110,143],'red');wall([147,148,149,151,152],'tan');
set([104,186,210,211,213,214,216],{part:'low',low:9,top:'redroof',wall:'red'});set([156,157,158],{part:'low',low:5,top:'redroof',wall:'red'});set([95,160,187,188],{part:'low',low:5,top:'bluedeck',wall:'blue'});
set([87,88,89,90,91],{part:'low',low:3.5,top:'concrete',wall:'grey',crowd:1});set([153,154],{thing:'gate'});set([105,111,112,113],{thing:'pylon',post:true});set([106],{wire:1});set([107],{wire:2});set([93],{thing:'tent'});set([229,230],{thing:'bunker'});
/* after the attack the first town has a sheet of its own, on which many numbers show something else: rubble (drawn as broken earth), burnt-out rooms, broken walls */
const whole=kinds.slice(),ruined=kinds.map(k=>k&&{...k}),rubble=new Set([81,83,93,135,105,212,217,220,111,113]);
{const again=(l,k)=>{for(const t of l)ruined[t]=k?{...k}:undefined;};again(rubble);again([87,88,89,159],{part:'wall',wall:'tan'});again([90,107,209],{part:'wall',wall:'blue'});again([131,132,133,134,176],{part:'wall',wall:'glass'});again([91,92,211],{part:'low',low:5,top:'redroof',wall:'red'});
  again([115,116,117,118,119,120,121,122,123,124,125,126,127,128,129,130,215,227],{part:'low',low:3.5,top:'deck',wall:'grey'});again([106],{part:'roof',top:'grid',wall:'glass'});again([164],{part:'roof',top:'pad',wall:'glass'});again([177,202,231],{part:'roof',top:'concrete',wall:'glass'});again([222],{part:'roof',top:'deck',wall:'tan'});again([218,219],{thing:'pylon'});}
const flat=t=>!kinds[t]?0:kinds[t].part?2:1,flatRuined=t=>rubble.has(t)?3:!ruined[t]?0:ruined[t].part?2:1;
const api={kinds:whole,ruined,flat,flatRuined};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabBTTown=api;
})(typeof self!=='undefined'?self:this);
