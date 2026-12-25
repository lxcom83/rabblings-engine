// Builds Ascension's show map, Cinderfall, with the map editor's own parts: the map model (editor/model.js) and its
// drawn rooms (editor/drawn.js). Every room goes in through RabDrawn.addRoom, the same call the Draw tool makes, so
// the result opens in the editor like any map drawn by hand.     node tools/build_cinderfall.js
// Squares are 2 m; heights are in steps of 25 cm. x runs east, y runs south, as the editor holds them.
const path=require('path'),fs=require('fs'),E=require('../editor/model.js'),Dr=require('../editor/drawn.js');
const m=E.newMap('Cinderfall',100,66);m.grid=2;m.step=.25;m.style='dungeon';m.game='ascension';m.walk={climb:.76,head:1.75,low:.4,high:1.75};
m.blurb='The Kiln-King has buried five crystals in his deepest works. Cross the gantry, run the crushers, wake the Great Kiln, and take them from him.';
for(let y=0;y<m.size[1];y++)for(let x=0;x<m.size[0];x++)E.clearSquare(m,0,x,y);   // nothing on the square grid: the drawn rooms are the whole map
const surf=(name,color)=>{m.surfaces.push({id:m.surfaces.length,name,blocks:false,color});return m.surfaces.length-1;};
const STONE=1,LAVA=3,BRICK=surf('Brick floor','#8a4a34'),CARVE=surf('Carved stone','#7d7468'),DIRT=surf('Dirt','#5a4636'),IRON=surf('Oven iron','#4a4038');
const ids={};
function room(id,pts,props){const r=Dr.addRoom(m,pts,Object.assign({id,surface:STONE,floor:0,ceiling:14},props));if(r.error)throw new Error(id+': '+r.error);ids[id]=r.room;return id;}
const rect=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
const things=m.storeys[0].things;
function thing(px,py,kind,name,data){const x=Math.floor(px),y=Math.floor(py);things.push(Object.assign({x,y,dx:+(px-x-.5).toFixed(4),dy:+(py-y-.5).toFixed(4),kind,name},data?{data}:{}));}
const mon=(px,py,name,data)=>thing(px,py,'monster',name,data),prop=(px,py,name,data)=>thing(px,py,name==='brazier'?'lamp':'prop',name,data);
const T=[];const trig=(name,when,what,does)=>T.push(Object.assign({id:'t'+(T.length+1),name,when,does},when==='enter'?{room:what}:when==='clear'?{group:what}:{thing:what}));

// ---------- 1. the arrival cave: quiet, a brazier either side, mana before the first fight ----------
room('arrival',rect(4,28,10,34),{name:'Arrival cave',ceiling:14,light:140,glow:'flicker',wall:'KBRICK',surface:DIRT});
prop(5,29,'brazier');prop(5,33,'brazier');prop(9,29,'mana');
room('door1',rect(10,30,11,32),{name:'Door',moves:'door',ceiling:11,wall:'KOVEN',light:140});

// ---------- 2. the gantry: a railed bridge over a lava hall; the middle span falls in behind you ----------
room('gantry1',rect(11,30,17,32),{name:'Gantry',ceiling:26,light:230,glow:'pulse',wall:'KOVEN',surface:IRON});
room('gantry2',rect(17,30,23,32),{name:'Gantry, the weak span',ceiling:26,light:230,glow:'pulse',wall:'KOVEN',surface:IRON});
room('gantry3',rect(23,30,33,32),{name:'Gantry',ceiling:26,light:230,glow:'pulse',wall:'KOVEN',surface:IRON});
room('lavaN',rect(11,22,33,30),{name:'Lava hall',floor:-6,ceiling:26,light:230,glow:'pulse',wall:'KOVEN',surface:LAVA});
room('ash2',rect(29,32,31,34),{name:'Ash step',floor:-4,ceiling:26,light:230,glow:'pulse',wall:'KOVEN',surface:DIRT});
room('ash1',rect(31,32,33,34),{name:'Ash step',floor:-2,ceiling:26,light:230,glow:'pulse',wall:'KOVEN',surface:DIRT});
room('lavaS',[[11,32],[29,32],[29,34],[33,34],[33,40],[11,40]],{name:'Lava hall',floor:-6,ceiling:26,light:230,glow:'pulse',wall:'KOVEN',surface:LAVA});
{const P=m.drawn.points,at=(x,y)=>Dr.pointAt(m,x,y),rail=(x0,y0,x1,y1)=>{const S=Dr.sides(m).list.filter(s=>{const a=P[s.a],b=P[s.b];return a[1]===y0&&b[1]===y0&&Math.min(a[0],b[0])>=x0&&Math.max(a[0],b[0])<=x1;});for(const s of S)Dr.setWall(m,s.a,s.b,'rail');};
 rail(11,30,17,30);rail(11,32,17,32);rail(23,30,33,30);rail(23,32,29,32);}
mon(31,31,'hollowed',{angle:180,wait:true});mon(32.2,30.6,'hollowed',{angle:180,wait:true});
for(const [x,y] of [[20,25],[26,24],[22,37]])mon(x,y,'cinderling',{group:'gantry',away:true});
for(const [x,y] of [[13,31],[15,30.6]])mon(x,y,'hollowed',{group:'gantry',away:true,angle:0});   // and two on the far side of the gap
prop(24.5,31,'mana');prop(32,33,'health');
trig('The gantry gives way','enter','gantry3',[{act:'quake'},{act:'say',text:'The gantry gives way behind you.'},{act:'floor',rooms:['gantry2'],to:-6,speed:6,after:.5},{act:'summon',group:'gantry',after:1.2}]);
room('door2',rect(33,30,34,32),{name:'Door',moves:'door',ceiling:11,wall:'KOVEN',light:150});

// ---------- 3. the crusher run: three crushers, something fast behind you, and a prize that answers back ----------
const run=(id,x0,x1,p)=>room(id,rect(x0,30,x1,32),Object.assign({name:'Crusher run',ceiling:12,light:120,wall:'KCARVE',surface:CARVE},p));
run('run0',34,37);run('crush1',37,39,{name:'Crusher',moves:'crusher',speed:3,light:150});run('run1',39,41);run('crush2',41,43,{name:'Crusher',moves:'crusher',speed:4,light:150});
run('run2',43,45);run('crush3',45,47,{name:'Crusher',moves:'crusher',speed:5,light:150});run('run3',47,50,{name:'Crystal alcove',light:150,glow:'flicker'});
for(const [x,y] of [[30,31],[31.5,30.6],[31.5,31.4]])mon(x,y,'gnawling',{group:'run',away:true});
trig('Something follows','enter','run1',[{act:'summon',group:'run'},{act:'say',text:'Something is running up behind you.'}]);
room('closetNd',rect(47,29.5,50,30),{name:'Closet door',moves:'door',held:true,ceiling:11,wall:'KCARVE',light:120});
room('closetN',rect(47,27,50,29.5),{name:'Closet',ceiling:11,light:90,wall:'KBRICK'});
room('closetSd',rect(47,32,50,32.5),{name:'Closet door',moves:'door',held:true,ceiling:11,wall:'KCARVE',light:120});
room('closetS',rect(47,32.5,50,35),{name:'Closet',ceiling:11,light:90,wall:'KBRICK'});
mon(48,28.2,'hollowed',{angle:270,wait:true,group:'closets'});mon(49.2,28.2,'hollowed',{angle:270,wait:true,group:'closets'});
mon(48,33.8,'hollowed',{angle:90,wait:true,group:'closets'});mon(49.2,33.8,'hollowed',{angle:90,wait:true,group:'closets'});
prop(49,31,'crystal',{id:'c1'});prop(48.5,27.6,'mana');prop(48.5,34.4,'health');
trig('The first crystal','take','c1',[{act:'open',rooms:['closetNd','closetSd']},{act:'wake',group:'closets',after:.4},{act:'say',text:'The walls open.'}]);
room('door3',rect(50,30,51,32),{name:'Door',moves:'door',ceiling:11,wall:'KOVEN',light:150});

// ---------- 4. the Great Kiln: a round hall, a lava pit, two lifts riding out to the island ----------
const cx=60,cy=31;
function round(R,a,b,c){const q=[[R,1],a,b,c,[1,R]],out=[];   // one quarter, mirrored round the middle, with a flat two squares wide on each side
  for(const [sx,sy,flip] of [[1,-1,false],[-1,-1,true],[-1,1,false],[1,1,true]]){const l=q.map(([x,y])=>[cx+sx*x,cy+sy*y]);if(flip)l.reverse();out.push(...l);}return out;}
const OUT=round(9,[8.25,3.5],[6.25,6.25],[3.5,8.25]),PIT=round(5.5,[5,2],[4,4],[2,5]);   // they start at the east flat's north end and go round by the north
const arc=(L,from,to)=>{const i=L.findIndex(p=>p[0]===from[0]&&p[1]===from[1]),o=[];for(let k=i;;k=(k+1)%L.length){o.push(L[k]);if(L[k][0]===to[0]&&L[k][1]===to[1])break;}return o;};
const kiln={ceiling:34,light:180,wall:'KOVEN',surface:BRICK};
room('sillW',rect(51,30,54.5,32),Object.assign({},kiln,{name:'Great Kiln'}));room('sillE',rect(65.5,30,69,32),Object.assign({},kiln,{name:'Great Kiln'}));
room('ringN',[...arc(OUT,[69,30],[51,30]),...arc(PIT,[65.5,30],[54.5,30]).reverse()],Object.assign({},kiln,{name:'Great Kiln, north walk'}));
room('ringS',[...arc(OUT,[51,32],[69,32]),...arc(PIT,[54.5,32],[65.5,32]).reverse()],Object.assign({},kiln,{name:'Great Kiln, south walk'}));
room('island',rect(58.5,29.5,61.5,32.5),{name:'The island',ceiling:34,light:220,glow:'flicker',wall:'KCARVE',surface:CARVE});
room('liftW',rect(54.5,30,58.5,32),{name:'Lift',moves:'lift',low:-5,speed:1,ceiling:34,light:180,wall:'KCARVE',surface:IRON});
room('liftE',rect(61.5,30,65.5,32),{name:'Lift',moves:'lift',low:-5,speed:1,ceiling:34,light:180,wall:'KCARVE',surface:IRON});
const pit={name:'Kiln pit',floor:-5,ceiling:34,light:240,glow:'pulse',wall:'KOVEN',surface:LAVA};
room('pitN',[...arc(PIT,[65.5,30],[54.5,30]),[58.5,30],[58.5,29.5],[61.5,29.5],[61.5,30]],pit);
room('pitS',[...arc(PIT,[54.5,32],[65.5,32]),[61.5,32],[61.5,32.5],[58.5,32.5],[58.5,32]],pit);
prop(60,31,'crystal',{id:'c2'});mon(60,30.2,'tallyman',{angle:180,wait:true});
mon(60,24,'kilnborn',{angle:270,wait:true});mon(66,36,'kilnborn',{angle:135,wait:true});mon(54,36,'kilnborn',{angle:45,wait:true});
mon(60,27.5,'cinderling',{wait:true});mon(60,34.5,'cinderling',{wait:true});
for(const [x,y] of [[53,31],[60,23.5],[67.5,31],[60,38.5],[55,25.5]])mon(x,y,'bloatmaw',{group:'kiln',away:true});
for(const [x,y] of [[52.6,27],[52.6,35],[67.4,27],[67.4,35]])prop(x,y,'brazier');
prop(56,24.2,'mana');prop(64,37.8,'mana');prop(64,24.2,'health');prop(56,37.8,'health');
trig('The Great Kiln wakes','take','c2',[{act:'quake'},{act:'say',text:'The Great Kiln wakes.'},{act:'summon',group:'kiln',after:1}]);

// ---------- 5. north, the crypt: dark, a shrine by the door, an altar that strobes, and the door shuts ----------
room('doorN',rect(59,21,61,22),{name:'Door',moves:'door',ceiling:11,wall:'KCARVE',light:120});
room('hallN',rect(59,17,61,21),{name:'Crypt stair',ceiling:11,light:60,wall:'KBRICK',surface:CARVE});
room('crypt',rect(52,5,68,17),{name:'The crypt',floor:-2,ceiling:13,light:36,wall:'KCARVE',roof:'KCARVE',surface:CARVE});
for(const [i,[x,y]] of [[56,8.5],[64,8.5],[56,13.5],[64,13.5]].entries()){room('plinth'+i,rect(x-.75,y-.75,x+.75,y+.75),{name:'Plinth',floor:1,ceiling:13,light:150,glow:'flicker',wall:'KCARVE',surface:CARVE});prop(x,y,'brazier');}
room('altar',rect(59,6,61,8),{name:'Altar',floor:0,ceiling:13,light:210,glow:'strobe',wall:'KCARVE',surface:CARVE});
prop(60,7,'crystal',{id:'c3'});prop(60,15.4,'shrine');prop(53.5,6.5,'health');prop(66.5,16,'health');
mon(54,11,'gnawling',{angle:0,wait:true});mon(66,11,'gnawling',{angle:180,wait:true});
for(const [x,y] of [[53.5,15.5],[66.5,15.5],[53.5,6.5],[66.5,6.5],[60,11]])mon(x,y,'weaveleech',{group:'crypt',away:true});
trig('The crypt shuts','take','c3',[{act:'shut',rooms:['doorN']},{act:'light',rooms:['crypt','hallN'],to:0},{act:'say',text:'The door shuts. Something stirs in the dark.'},{act:'summon',group:'crypt',after:1.2}]);
trig('The crypt is quiet','clear','crypt',[{act:'open',rooms:['doorN']},{act:'light',rooms:['crypt','hallN'],to:96},{act:'say',text:'The door opens again.'}]);

// ---------- 6. south, the foundry: a stair that climbs out of the floor to a gallery, a lever, a warden ----------
room('doorS',rect(59,40,61,41),{name:'Door',moves:'door',ceiling:11,wall:'KCARVE',light:150});
room('hallS',rect(59,41,61,44),{name:'Foundry passage',ceiling:11,light:130,wall:'KBRICK',surface:BRICK});
const fo={ceiling:30,light:150,wall:'KOVEN',surface:BRICK};
room('foundry',rect(50,44,68,56),Object.assign({},fo,{name:'The foundry',glow:'flicker'}));
room('landing',rect(68,44,70,46),Object.assign({},fo,{name:'Stair foot'}));
const steps=[];for(let k=0;k<8;k++)steps.push(room('step'+k,rect(68,46+k*1.25,70,47.25+k*1.25),Object.assign({},fo,{name:'Stair, step '+(k+1),surface:IRON})));
room('gallery',rect(50,56,70,60),Object.assign({},fo,{name:'The gallery',floor:18,ceiling:32,light:170}));
{const P=m.drawn.points;for(const s of Dr.sides(m).list){const a=P[s.a],b=P[s.b];if(a[1]===56&&b[1]===56&&Math.max(a[0],b[0])<=68&&s.room===ids.gallery)Dr.setWall(m,s.a,s.b,'rail');}}
room('secretd',rect(60,60,62,60.5),{name:'A loose wall',moves:'door',hidden:true,floor:18,ceiling:27,wall:'KOVEN',light:150});
room('secret',rect(58,60.5,64,63),{name:'Founder\'s cache',floor:18,ceiling:27,light:120,glow:'flicker',wall:'KBRICK',secret:true});
prop(59,62,'mana');prop(61,62,'mana');prop(63,62,'health');prop(61,61.6,'brazier');
for(const [x,y] of [[54,48],[58,52],[64,48],[62,53]])mon(x,y,'kilnborn',{angle:90,wait:true});
for(const [x,y] of [[56,57.5],[60,57.5],[64,57.5]])mon(x,y,'hollowed',{angle:90,wait:true});
mon(53,58,'warden',{angle:0,wait:true});
prop(51,57,'lever',{id:'gate'});prop(51,59,'crystal',{id:'c4'});prop(66,58.5,'health');prop(51.5,45.5,'mana');prop(66.5,45.5,'health');prop(51,54.5,'brazier');prop(67,54.5,'brazier');
for(const [x,y] of [[60,42.5],[55,46],[65,46],[60,50]])mon(x,y,'gnawling',{group:'back',away:true});
trig('The stair rises','enter','foundry',[{act:'say',text:'A stair grinds up out of the floor.',after:.8},...steps.map((s,k)=>({act:'floor',rooms:[s],to:2*(k+1),speed:1.5,after:.8+k*.25}))]);
trig('The lever','use','gate',[{act:'open',rooms:['gateE']},{act:'quake'},{act:'say',text:'A gate grinds open in the Great Kiln.'},{act:'summon',group:'back',after:1.5}]);

// ---------- 7. east, the yard: open sky and a storm, a gate that slams, pillars that sink, the Kiln-King ----------
room('gateE',rect(69,30,70,32),{name:'The yard gate',moves:'door',held:true,ceiling:13,wall:'KCARVE',light:160});
room('passE',rect(70,30,74,32),{name:'Gate passage',ceiling:13,light:140,wall:'KCARVE',surface:CARVE});
prop(72,30.6,'shrine');prop(72,31.5,'health');   // filled up before the last fight
const yd={ceiling:56,sky:true,light:150,wall:'KCARVE',surface:DIRT};
room('court',[[74,26],[77,21.5],[77,40.5],[74,36]],Object.assign({},yd,{name:'Gate court'}));   // the gate slams only once the player is past this, too far in to run back out under it
room('yard',[[77,21.5],[78,20],[86,18],[94,21],[97,31],[94,41],[86,44],[78,42],[77,40.5]],Object.assign({},yd,{name:'The Kiln-King\'s yard'}));
for(const [i,[x,y]] of [[80,26],[80,36],[89,25],[89,37]].entries()){room('pillar'+i,rect(x-1.25,y-1.25,x+1.25,y+1.25),{name:'Pillar',floor:20,ceiling:56,sky:true,light:150,wall:'KCARVE',surface:CARVE});mon(x,y,'bloatmaw',{group:'pillars',wait:true});}
room('plinthK',rect(84.25,30.25,85.75,31.75),{name:'The crystal\'s plinth',floor:16,ceiling:56,sky:true,light:220,glow:'pulse',wall:'KCARVE',surface:CARVE});
prop(85,31,'crystal',{id:'c5'});
room('dais',rect(93,29.5,95.5,32.5),{name:'Rift dais',floor:2,ceiling:56,sky:true,light:230,glow:'pulse',wall:'KCARVE',surface:CARVE});
prop(94.6,31,'rift');
for(const [x,y] of [[82,22],[82,40],[91,31],[87,20.5]])mon(x,y,'kilnborn',{group:'wave',angle:180,wait:true});
mon(92,24,'hollowed',{group:'wave',angle:180,wait:true});mon(92,38,'hollowed',{group:'wave',angle:180,wait:true});
mon(88,31,'kilnking',{group:'king',away:true,angle:180});
for(const [x,y] of [[76,27],[76,35],[86,42.5],[86,19.5]])prop(x,y,'mana');for(const [x,y] of [[78,31],[94,22.5],[94,39.5],[80,22],[80,40]])prop(x,y,'health');
for(const [x,y] of [[75.2,29],[75.2,33],[92.4,28.6],[92.4,33.4]])prop(x,y,'brazier');
trig('The gate slams','enter','yard',[{act:'shut',rooms:['gateE']},{act:'say',text:'The gate slams. The yard wakes.'},{act:'wake',group:'wave',after:.6}]);
trig('The pillars sink','clear','wave',[{act:'quake'},{act:'say',text:'The pillars sink. The Kiln-King comes.'},{act:'floor',rooms:['pillar0','pillar1','pillar2','pillar3'],to:0,speed:1.5},{act:'wake',group:'pillars',after:1},{act:'summon',group:'king',after:2.5}]);
trig('The Kiln-King falls','clear','king',[{act:'quake'},{act:'floor',rooms:['plinthK'],to:0,speed:1},{act:'open',rooms:['gateE']},{act:'say',text:'The last crystal sinks within reach.'}]);

m.drawn.triggers=Dr.cleanTriggers(m,T);if(m.drawn.triggers.length!==T.length)throw new Error('a trigger was refused: '+m.drawn.triggers.length+' of '+T.length);
m.drawn.mood={fog:'#2a1410',far:95,storm:true,sky:'kiln'};
// ---------- check it the way the editor does, then save it the way the editor does ----------
const P={format:'rabblings-mod',version:1,id:'cinderfall',name:'Cinderfall',author:'Rabblings',start:{map:m.id,storey:0,x:7,y:31,dx:0,dy:-.5,facing:'east'},maps:[m]};
const startRoom=Dr.locate(m,7.5,31);const notes=Dr.check(m,startRoom);for(const n of notes)console.log('note:',n.text);
const out=E.mapFile(P,m);const file=path.join(__dirname,'..','ascension','maps','cinderfall.json');fs.writeFileSync(file,JSON.stringify(out));
console.log('wrote',file,'rooms',m.drawn.rooms.length,'points',m.drawn.points.length,'things',things.length,'triggers',T.length,'notes',notes.length);
