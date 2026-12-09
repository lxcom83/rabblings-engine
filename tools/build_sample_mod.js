// Builds the sample mod builder/samples/kilnworks-road/ (YAML files) — run: node tools/build_sample_mod.js
// The files are written the same way the map builder saves out, with comments for modders on top.
const fs=require('fs'),path=require('path');
const OUT=path.join(__dirname,'..','builder','samples','kilnworks-road');
const W=16,H=16;
function blank(id,name,style,wall){const m={id,name,style,wall,w:W,h:H,floor:Array(W*H).fill('.'),hw:Array(W*(H+1)).fill(0),vw:Array((W+1)*H).fill(0),links:{north:'',east:'',south:'',west:''},things:[]};
 for(let x=0;x<W;x++){m.hw[x]=1;m.hw[H*W+x]=1;}for(let y=0;y<H;y++){m.vw[y*(W+1)]=1;m.vw[y*(W+1)+W]=1;}return m;}
// a wall along a run of squares: side 'n' 'e' 's' 'w' of each square from (x,y) to (x2,y2)
function wall(m,x,y,x2,y2,side,v=1){for(let yy=Math.min(y,y2);yy<=Math.max(y,y2);yy++)for(let xx=Math.min(x,x2);xx<=Math.max(x,x2);xx++){
 if(side==='n')m.hw[(yy+1)*W+xx]=v;if(side==='s')m.hw[yy*W+xx]=v;if(side==='e')m.vw[yy*(W+1)+xx+1]=v;if(side==='w')m.vw[yy*(W+1)+xx]=v;}}
// a closed building: walls round the box, one door
function house(m,x,y,w,h,door){wall(m,x,y,x+w-1,y,'s');wall(m,x,y+h-1,x+w-1,y+h-1,'n');wall(m,x,y,x,y+h-1,'w');wall(m,x+w-1,y,x+w-1,y+h-1,'e');
 if(door){const [dx,dy,side]=door;wall(m,dx,dy,dx,dy,side,2);}}
function fill(m,x,y,x2,y2,f){for(let yy=y;yy<=y2;yy++)for(let xx=x;xx<=x2;xx++)m.floor[yy*W+xx]=f;}
function gridText(m){const rows=[];for(let y=m.h;y>=0;y--){let line='+';for(let x=0;x<m.w;x++)line+=['  ','--','==','XX'][m.hw[y*m.w+x]]+'+';rows.push(line);
  if(y>0){const yy=y-1;let l2='';for(let x=0;x<=m.w;x++){l2+=[' ','|',':','X'][m.vw[yy*(m.w+1)+x]];if(x<m.w)l2+=m.floor[yy*m.w+x]+' ';}rows.push(l2);}}return rows;}
const q=v=>JSON.stringify(String(v));
// ---- the maps ----
const town=blank('kilnworks_town','Kilnworks Town','town',1);
house(town,2,9,4,4,[3,9,'s']);house(town,10,9,4,4,[11,9,'s']);house(town,6,13,4,2,[7,13,'s']);
fill(town,2,2,5,4,'"');fill(town,11,3,13,5,'~');
town.vw[2*(W+1)+W]=0;town.vw[3*(W+1)+W]=0;   // an opening in the east wall onto the Ash Road
town.links.east='ash_road';
town.things.push({type:'sign',x:2,y:2,text:'Welcome to Kilnworks. This little town is the sample game that comes with the map builder: open it in the builder to see how each part is made.'});
town.things.push({type:'sign',x:4,y:8,text:'The Old Kiln lies through the door of the house to the north-west. The gnawlings have moved in.'});
town.things.push({type:'door',x:3,y:10,ask:'Climb down into the Old Kiln?',to:'old_kiln',tx:1,ty:1});
town.things.push({type:'sign',x:11,y:10,text:'An empty house. Modders: put your own story here.'});
town.things.push({type:'object',x:12,y:6,art:'crystals'});
const kiln=blank('old_kiln','The Old Kiln','dungeon',2);
wall(kiln,0,3,12,3,'n');wall(kiln,3,4,3,12,'e');wall(kiln,3,12,14,12,'n');wall(kiln,7,4,7,10,'e');wall(kiln,11,6,11,12,'w');
wall(kiln,7,11,7,12,'e');wall(kiln,7,7,7,7,'e',3);wall(kiln,11,9,11,9,'w',2);   // the gate into the middle room needs the key
wall(kiln,13,3,13,3,'n');wall(kiln,15,3,15,3,'n');wall(kiln,14,3,14,3,'n',3);   // the way north is shut by a gate the lever opens
fill(kiln,8,4,10,6,'L');fill(kiln,13,0,15,2,'#');
kiln.things.push({type:'sign',x:1,y:2,text:'The air is hot. Something gnaws in the dark.'});
kiln.things.push({type:'door',x:1,y:0,ask:'Climb back up to the town?',to:'kilnworks_town',tx:3,ty:8});
kiln.things.push({type:'monster',x:5,y:2,who:'gnawling'},{type:'monster',x:9,y:2,who:'gnawling'},{type:'monster',x:5,y:8,who:'kilnborn'},{type:'monster',x:13,y:8,who:'warden'});
kiln.things.push({type:'object',x:13,y:14,art:'crystals'});
// triggers: a key opens the first gate, a lever behind it opens the second, a plate wakes a spawner, a teleport takes you back
kiln.things.push({type:'lever',x:12,y:1,target:{x:14,y:3}});
kiln.things.push({type:'sign',x:11,y:1,text:'A lever. A lever opens or shuts the gates around the square it is linked to: this one works the gate to the north-east.'});
kiln.things.push({type:'plate',x:6,y:14,target:{x:8,y:14}},{type:'spawner',x:8,y:14,who:'gnawling',count:2});
kiln.things.push({type:'key',x:1,y:8,name:'Kiln key'});
kiln.things.push({type:'sign',x:1,y:11,text:'A key glints further down the passage. Each key opens one gate: try the gate into the room behind the lava.'});
kiln.things.push({type:'teleport',x:5,y:10,tx:1,ty:1});
kiln.things.push({type:'sign',x:5,y:8,text:'A quiet room. The glowing square to the north is a teleport: it takes you back to the ladder.'});
kiln.things.push({type:'sign',x:13,y:14,text:'You found the kiln crystal. In a full game a story step would give it to you here.'});
const road=blank('ash_road','The Ash Road','outdoor',3);
fill(road,0,0,15,15,'"');fill(road,0,2,15,3,'.');fill(road,6,8,9,11,'~');fill(road,12,10,14,13,'#');
road.vw[2*(W+1)]=0;road.vw[3*(W+1)]=0;
road.links.west='kilnworks_town';
road.things.push({type:'sign',x:1,y:2,text:'The Ash Road runs east to the hills. This map is linked to the town by its west edge: walk off it to go back.'});
road.things.push({type:'monster',x:10,y:6,who:'cinderling'},{type:'monster',x:4,y:12,who:'weaveleech'});
const maps=[town,kiln,road];
const start={map:'kilnworks_town',x:2,y:1,facing:'north'};
// ---- writing ----
const out={};
out['game.yaml']=`# Kilnworks Road: the sample game for the Rabblings Engine map builder.
# Open it in the builder (Open the sample game), change anything, and Save out to get your own copy.
# game.yaml names the game and says where the party starts. Every map is listed under maps.
format: "rabblings-mod"
version: 1
name: "Kilnworks Road"
author: "Rabblings"
# where the party begins: a map id, a square (x from the west edge, y from the south edge) and a facing
start:
  map: ${q(start.map)}
  x: ${start.x}
  y: ${start.y}
  facing: ${q(start.facing)}
maps:
${maps.map(m=>'  - '+q(m.id)).join('\n')}
`;
for(const m of maps){
 const events=m.things.filter(t=>t.type==='sign'||t.type==='door'||t.type==='lever'||t.type==='plate');
 out['maps/'+m.id+'.yaml']=`# ${m.name}
# style: dungeon (with a ceiling), town (open sky) or outdoor
# wall_art: which wall picture, 0 cracked stone, 1 brick, 2 kiln oven, 3 earth, 4 carved
# links: the map you reach by walking off each edge ("" = no way through)
# grid: a picture of the map. Corners are +, walls are - and |, doors are == and :, gates are XX and X
# keys open one gate each; spawners wake when a lever or plate works their square (or when stepped on, if nothing is linked);
# teleports send the party to another square on this map
#   floors: . floor, ~ water, L lava, " grass, # solid rock
# monsters and objects use the Rabblings art names (gnawling, kilnborn, warden, cinderling, weaveleech, crystals ...)
id: ${q(m.id)}
name: ${q(m.name)}
style: ${q(m.style)}
wall_art: ${m.wall}
size:
  - ${m.w}
  - ${m.h}
links:
  north: ${q(m.links.north)}
  east: ${q(m.links.east)}
  south: ${q(m.links.south)}
  west: ${q(m.links.west)}
keys:${m.things.filter(t=>t.type==='key').map(t=>`\n  - name: ${q(t.name)}\n    x: ${t.x}\n    y: ${t.y}`).join('')||' []'}
spawners:${m.things.filter(t=>t.type==='spawner').map(t=>`\n  - type: ${q(t.who)}\n    count: ${t.count}\n    x: ${t.x}\n    y: ${t.y}`).join('')||' []'}
teleports:${m.things.filter(t=>t.type==='teleport').map(t=>`\n  - x: ${t.x}\n    y: ${t.y}\n    to:\n      - ${t.tx}\n      - ${t.ty}`).join('')||' []'}
monsters:${m.things.filter(t=>t.type==='monster').map(t=>`\n  - type: ${q(t.who)}\n    x: ${t.x}\n    y: ${t.y}`).join('')||' []'}
objects:${m.things.filter(t=>t.type==='object').map(t=>`\n  - art: ${q(t.art)}\n    x: ${t.x}\n    y: ${t.y}`).join('')||' []'}
grid:
${gridText(m).map(r=>'  - '+q(r)).join('\n')}
`;
 out['events/'+m.id+'.yaml']=`# Story steps for ${m.name}. Each entry runs when the party steps onto its square (at: x, y).
# say: shows words. ask: a yes or no question. if: no / then: stop ends it on a No. move: goes to a map and square.
# kind: lever or plate, with work: x, y, opens or shuts the gates around that square, wakes its spawner, or turns its teleport on or off.
${events.map(t=>t.type==='lever'?`- at:\n    - ${t.x}\n    - ${t.y}\n  kind: "lever"\n  steps:\n    - ask: "Pull the lever?"\n    - if: "no"\n      then: "stop"\n    - work:\n        - ${t.target.x}\n        - ${t.target.y}`:t.type==='plate'?`- at:\n    - ${t.x}\n    - ${t.y}\n  kind: "plate"\n  once: true\n  steps:\n    - say: "Click! Something shifts."\n    - work:\n        - ${t.target.x}\n        - ${t.target.y}`:t.type==='sign'?`- at:\n    - ${t.x}\n    - ${t.y}\n  steps:\n    - say: ${q(t.text)}`:`- at:\n    - ${t.x}\n    - ${t.y}\n  steps:\n    - ask: ${q(t.ask)}\n    - if: "no"\n      then: "stop"\n    - move:\n        map: ${q(t.to)}\n        x: ${t.tx}\n        y: ${t.ty}`).join('\n')}
`;}
fs.mkdirSync(path.join(OUT,'maps'),{recursive:true});fs.mkdirSync(path.join(OUT,'events'),{recursive:true});
for(const [f,t] of Object.entries(out))fs.writeFileSync(path.join(OUT,f),t);
fs.writeFileSync(path.join(OUT,'files.json'),JSON.stringify(Object.keys(out),null,1));
console.log('wrote',Object.keys(out).length,'files to',OUT);
