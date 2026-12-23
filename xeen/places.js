/* World of Xeen: the ways in that are kept in the game program instead of the map scripts (town service numbers 8 to 13): the Darkside's
   town gates, the towers, mines, tombs and pyramids. Every line was collected by walking a party into the place in the original CD
   version (DOSBox, 23 December 2026) and reading where its save then stood.
   from: 'map:x,y' on that side. to: side, map, x, y, facing (0 north, 1 east, 2 south, 3 west). key: the special item (its number in
   rulesets/xeen/items.yaml) without which nobody gets in; none: open to all. The original plays a short film at most of them; ours doesn't yet. */
(function(root){
'use strict';
const PLACES={
 clouds:{
  '23:5,13':{to:['clouds',33,7,1,0]},'23:7,15':{to:['clouds',34,7,30,2]},'18:9,1':{to:['clouds',35,1,12,1]},'18:1,1':{to:['clouds',36,7,1,0]},'14:9,9':{to:['clouds',37,1,4,1]},   // Dwarf Mines 1 to 5
  '24:10,9':{to:['clouds',51,7,12,2],key:2},      // Witch Tower
  '12:6,15':{to:['clouds',55,3,8,1],key:4},       // Tower of High Magic
  '15:4,13':{to:['clouds',59,11,8,3],key:3},      // Darzog's Tower
  '20:4,4':{to:['clouds',79,5,16,1],key:8},       // Ancient Temple of Yak
  '12:6,6':{to:['clouds',80,29,16,3],key:6},      // Tomb of a 1000 Terrors
  '8:11,9':{to:['clouds',81,1,17,1],key:7},       // Golem Dungeon
  '5:12,8':{to:['clouds',82,7,5,0],key:5},        // the Northern Sphinx
  '7:11,0':{to:['dark',113,7,4,0],key:47},        // Darkstone Tower
  '13:10,5':{to:['dark',117,7,4,0],key:46},       // Dragon Tower
  '19:3,4':{to:['dark',121,18,0,0],key:51},       // Dungeon of Death
  '2:11,9':{to:['dark',125,7,6,0],key:52},        // the Southern Sphinx
  '49:7,14':{to:['dark',52,2,2,0]}},              // Shangri-La's pyramid, to Castle Alamar's dungeon (every other Clouds pyramid: PYRAMID)
 dark:{
  '4:14,10':{to:['dark',29,15,31,2],key:36},'19:4,12':{to:['dark',31,31,16,3],key:37},'22:3,15':{to:['dark',33,0,3,1],key:38},'6:8,12':{to:['dark',35,15,8,3],key:39},'98:2,7':{to:['dark',37,7,0,0],key:40},   // Castleview, Sandcaster, Lakeside, Necropolis, Olympus
  '3:4,9':{to:['dark',57,11,8,3],key:41},'16:2,7':{to:['dark',61,7,12,2],key:42},'23:10,9':{to:['dark',65,3,8,1],key:43},'13:2,10':{to:['dark',69,7,4,0],key:44},   // the Great Towers: Western, Southern, Eastern, Northern
  '22:6,10':{to:['dark',78,8,14,2],key:49},       // Dungeon of Lost Souls
  '29:12,10':{to:['dark',53,11,8,3],key:45},      // Ellinger's Tower
  '12:2,8':{to:['dark',73,0,7,1],key:48},         // Temple of Bark
  '29:26,24':{to:['clouds',23,8,10,0]},           // Castleview's pyramid, to the one outside Vertigo
  '52:2,2':{to:['clouds',49,7,14,2]}}};           // Castle Alamar's dungeon, back to Shangri-La
PLACES.swords={
  '1:4,11':{to:['swords',53,8,1,0]},              // the City of Hart
  '7:9,7':{to:['swords',92,8,1,0],key:2},         // the City of Impery
  '43:5,5':{shut:true}};                          // nobody we sent was let in, whatever they carried; Sand Town's way in is a script on map 31
/* Clouds: any pyramid not named above comes out in Castleview */
const PYRAMID={to:['dark',29,25,21,0]};
function find(side,map,x,y,service){const p=(PLACES[side]||{})[map+':'+x+','+y];return p||(side==='clouds'&&service===12?PYRAMID:null);}
const XeenPlaces={find,PLACES,PYRAMID};
if(typeof module!=='undefined'&&module.exports)module.exports=XeenPlaces;else root.XeenPlaces=XeenPlaces;
})(typeof self!=='undefined'?self:this);
