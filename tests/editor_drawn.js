/* Drawn rooms in the map editor (editor/drawn.js): the part with no screen in it. Run: node tests/editor_drawn.js */
const E=require('../editor/model.js'),D=require('../editor/drawn.js');
let n=0;const ok=(c,m)=>{if(!c){console.error('FAILED: '+m);process.exit(1);}n++;};
const near=(a,b,e=1e-6)=>Math.abs(a-b)<e;
const blank=()=>{const m=E.newMap('Test',24,24);for(let y=0;y<24;y++)for(let x=0;x<24;x++)E.clearSquare(m,0,x,y);return m;};
const sq=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
const areaOf=t=>t.reduce((s,q)=>s+Math.abs((q[1][0]-q[0][0])*(q[2][1]-q[0][1])-(q[1][1]-q[0][1])*(q[2][0]-q[0][0]))/2,0);

// ---- making rooms ----
let m=blank();
ok(D.addRoom(m,[[1,1],[2,2]]).error===D.WORDS.few,'two corners are not a room');
ok(D.addRoom(m,[[1,1],[2,2],[3,3]]).error===D.WORDS.flat,'three corners in a line are not a room');
ok(D.addRoom(m,[[0,0],[4,4],[4,0],[0,4]]).error===D.WORDS.self,'an outline that crosses itself is refused');
ok(!D.has(m),'nothing was left behind by the refusals');
let r=D.addRoom(m,sq(2,2,6,4));ok(r.room===0&&m.drawn.points.length===4,'a square room is made from four corners');
ok(D.area(m.drawn.rooms[0].pts.map(i=>m.drawn.points[i]))>0,'its outline turns the kept way');
r=D.addRoom(m,sq(2,2,6,4).reverse().map(c=>[c[0]+10,c[1]]));ok(r.room===1&&D.area(m.drawn.rooms[1].pts.map(i=>m.drawn.points[i]))>0,'drawn the other way round, it is turned to match');
ok(D.locate(m,3,3)===0&&D.locate(m,13,3)===1&&D.locate(m,9,3)===-1,'a spot is found in the right room, or in none');
// a room beside the first shares its side
r=D.addRoom(m,sq(8,2,2,4));ok(r.room===2,'a room is drawn against another');
let S=D.sides(m);const shared=S.list.filter(s=>s.room===2&&S.across(s.a,s.b)===0);
ok(shared.length===1&&S.kind(shared[0].a,shared[0].b)==='open','the side they share is one side, and open');
ok(m.drawn.points.length===10,'the shared corners are used by both, not doubled');
// a corner landing part way along a side is added to that side
r=D.addRoom(m,[[4,6],[6,6],[6,8],[4,8]]);ok(r.room===3,'a room is drawn against the middle of a side');
ok(m.drawn.rooms[0].pts.length===6,'the long side gained the two corners that now sit on it');
S=D.sides(m);ok(S.list.filter(s=>s.room===3&&S.across(s.a,s.b)===0).length===1,'and the two rooms share that stretch');
ok(D.sound(m),'the map is sound after all that');
ok(D.addRoom(m,sq(5,3,6,2)).error===D.WORDS.cut,'a room that cuts across walls is refused');
ok(m.drawn.rooms.length===4&&D.sound(m),'and the refusal changed nothing');

// ---- a room inside a room ----
m=blank();D.addRoom(m,sq(0,0,12,12),{floor:0,ceiling:12});
r=D.addRoom(m,sq(4,4,2,2),{floor:2});ok(r.room===1&&m.drawn.rooms[0].holes.length===1,'a room drawn inside another becomes a hole in it');
ok(m.drawn.rooms[1].ceiling===12,'and takes the outer room\'s ceiling unless told otherwise');
ok(D.locate(m,5,5)===1&&D.locate(m,1,1)===0,'standing in the inner room is not standing in the outer one');
ok(D.addRoom(m,[[0,0],[3,0],[3,3],[0,3]]).error===D.WORDS.touch,'an inner room touching the outer walls is refused');
let t=D.triangles(m.drawn.rooms[0].pts.map(i=>m.drawn.points[i]),m.drawn.rooms[0].holes.map(h=>h.map(i=>m.drawn.points[i])));
ok(near(areaOf(t),144-4),'the outer floor is cut into triangles that leave the hole out (area '+areaOf(t)+')');
D.addRoom(m,sq(8,8,2,2));t=D.triangles(m.drawn.rooms[0].pts.map(i=>m.drawn.points[i]),m.drawn.rooms[0].holes.map(h=>h.map(i=>m.drawn.points[i])));
ok(near(areaOf(t),144-8),'and with two holes');
ok(D.deleteRoom(m,1)&&m.drawn.rooms.length===2&&m.drawn.rooms[0].holes.length===1&&D.locate(m,5,5)===0,'deleting an inner room gives its floor back to the outer one');
// a room drawn round an existing one
m=blank();D.addRoom(m,sq(5,5,2,2));r=D.addRoom(m,sq(2,2,8,8));ok(r.room===1&&m.drawn.rooms[1].holes&&m.drawn.rooms[1].holes.length===1&&D.sound(m),'a room drawn round another holds it as a hole');

// ---- a line across ----
m=blank();D.addRoom(m,sq(0,0,8,4),{floor:1,surface:1});
ok(D.split(m,[[4,0],[4,2]]).error===D.WORDS.ends,'a split that stops in the middle of the room is refused');
r=D.split(m,[[4,0],[4,4]]);ok(r.room===1&&m.drawn.rooms.length===2,'a line across a room makes two');
ok(m.drawn.rooms[1].floor===1&&m.drawn.rooms[0].id!==m.drawn.rooms[1].id,'the new room keeps the heights and has its own name');
ok(D.locate(m,2,2)!==D.locate(m,6,2)&&D.locate(m,2,2)>=0&&D.locate(m,6,2)>=0,'each half is its own room');
S=D.sides(m);ok(S.list.filter(s=>S.across(s.a,s.b)>=0).length===2,'and the cut is one open side between them');
r=D.split(m,[[0,2],[2,1],[4,2]]);ok(!r.error&&m.drawn.rooms.length===3&&D.sound(m),'a bent line splits a room too');

// ---- corners ----
m=blank();D.addRoom(m,sq(2,2,4,4));D.addRoom(m,sq(6,2,4,4));
const c=D.pointAt(m,6,2);ok(D.movePoint(m,c,6.5,1.5)&&D.locate(m,6.3,1.9)>=0,'a shared corner moves for both rooms');
const before=JSON.stringify(m.drawn);ok(!D.movePoint(m,D.pointAt(m,2,2),9,5)&&JSON.stringify(m.drawn)===before,'a move that would cross a wall is refused and nothing changes');
const a=D.pointAt(m,2,2),b=D.pointAt(m,2,6);const k=D.addCorner(m,a,b,2,4);ok(k>=0&&m.drawn.rooms[0].pts.length===5,'a corner is added part way along a wall');
ok(D.movePoint(m,k,1,4)&&D.locate(m,1.5,4)===0,'and can be pulled out to change the room\'s shape');
ok(D.removePoint(m,k)&&m.drawn.rooms[0].pts.length===4&&D.sound(m),'and taken out again');
ok(!D.removePoint(m,D.pointAt(m,2,2))||m.drawn.rooms[0].pts.length>=3,'a room never drops under three corners');
{const mm=blank();D.addRoom(mm,sq(2,2,4,4));ok(D.moveRoom(mm,0,3,1)&&D.locate(mm,8,6)===0&&D.locate(mm,2.5,2.5)===-1,'a whole room can be moved');}

// ---- walls between rooms ----
m=blank();D.addRoom(m,sq(0,0,4,4));D.addRoom(m,sq(4,0,4,4));const p1=D.pointAt(m,4,0),p2=D.pointAt(m,4,4);
ok(D.setWall(m,p1,p2,'wall')&&D.sides(m).kind(p1,p2)==='wall','the open side between two rooms can be made a wall');
ok(D.setWall(m,p1,p2,'door')&&D.sides(m).kind(p1,p2)==='door','or a door');
ok(D.setWall(m,p1,p2,'rail')&&D.faces(m).filter(f=>f.k==='half').length===1&&D.walker(m).move({x:3,y:2,r:0},1.5,0,0).x<4,'or a railing: seen over, and never crossed');
ok(D.setWall(m,p1,p2,'open')&&!Object.keys(m.drawn.walls).length,'and opened again, which is how it began');

// ---- surfaces ----
m=blank();D.addRoom(m,sq(0,0,4,4),{floor:0,ceiling:12});D.addRoom(m,sq(4,0,4,4),{floor:2,ceiling:8});
let F=D.faces(m);const kinds=k=>F.filter(f=>f.k===k).length;
ok(kinds('floor')===4&&kinds('ceil')===4,'each square room has a floor and a ceiling of two triangles');
ok(kinds('wall')===6,'six outer walls for two rooms side by side');
ok(kinds('step')===2,'the higher floor and the lower ceiling next door each show as a step face');
ok(F.every(f=>f.p.length===4&&f.p.every(q=>q.length===3&&q.every(Number.isFinite))),'every face is four whole points');
const stepUp=F.find(f=>f.k==='step'&&f.room===0&&f.p[0][1]===0);ok(stepUp&&near(stepUp.p[2][1],2*m.step),'the step up is as tall as the difference in floors');

// ---- walking ----
m=blank();D.addRoom(m,sq(0,0,4,4),{floor:0,ceiling:12});D.addRoom(m,sq(4,0,4,4),{floor:2,ceiling:16});D.addRoom(m,sq(8,0,4,4),{floor:8,ceiling:16});D.addRoom(m,sq(0,4,4,4),{floor:0,ceiling:3});
let W=D.walker(m);let pos={x:2,y:2,r:0};
const go=(dx,dy,steps,h)=>{for(let i=0;i<steps;i++){const q=W.move(pos,dx,dy,h==null?W.floor(pos.r):h);pos={x:q.x,y:q.y,r:q.r==null?pos.r:q.r};}};
go(-.1,0,40);ok(near(pos.x,.15,1e-3)&&pos.r===0,'a walker stops a little short of a wall (x '+pos.x+')');
go(0,-.1,40);ok(near(pos.y,.15,1e-3)&&near(pos.x,.15,1e-3),'and is held in a corner');
pos={x:2,y:2,r:0};go(.1,0,30);ok(pos.r===1&&pos.x>4.5,'a small step up is taken in stride');
go(.1,0,40);ok(pos.r===1&&near(pos.x,7.85,1e-3),'a tall step up stops the walker');
pos={x:10,y:2,r:2};go(-.1,0,30);ok(pos.r===1,'but any drop can be walked off');
pos={x:2,y:2,r:0};go(0,.1,40);ok(pos.r===0&&near(pos.y,3.85,1e-3),'a room too low to stand in cannot be entered');
pos={x:2,y:2,r:0};go(.07,.1,60);ok(near(pos.y,3.85,1e-3)&&pos.x>3,'a walker slides along a wall it meets at a slant');
D.setWall(m,D.pointAt(m,4,0),D.pointAt(m,4,4),'wall');W=D.walker(m);pos={x:2,y:2,r:0};go(.1,0,40);ok(pos.r===0&&near(pos.x,3.85,1e-3),'a side made into a wall stops the walker');
// a fast walker does not pass through a wall
pos={x:2,y:2,r:0};{const q=W.move(pos,5,0,0);ok(q.x<4&&(q.r===0||q.stuck),'one great stride does not go through a wall');}

// ---- the checker ----
m=blank();D.addRoom(m,sq(0,0,4,4));D.addRoom(m,sq(4,0,4,4),{floor:20,ceiling:30});D.addRoom(m,sq(10,10,2,2));
let L=D.check(m,0);ok(L.length===2&&L.every(q=>/cannot be reached/.test(q.text)),'rooms the start cannot reach are named');
m.drawn.rooms[0].ceiling=0;ok(D.check(m,-1).some(q=>/ceiling at or under/.test(q.text)),'a room with no height is named');

// ---- opening onto the grid ----
m=blank();E.room(m,0,0,0,3,3,1);D.addRoom(m,sq(4,0,4,4));const g1=D.pointAt(m,4,0),g2=D.pointAt(m,4,4);
ok(!D.gaps(m)(3,1,1),'a drawn wall beside the grid is a wall');
ok(D.setWall(m,g1,g2,'open')&&D.gaps(m)(3,1,1)&&D.gaps(m)(4,2,3)&&!D.gaps(m)(3,5,1),'opened, it tells the grid which of its walls to leave out');
ok(!D.faces(m).some(f=>f.k==='wall'&&f.a!=null&&D.key(f.a,f.b)===D.key(g1,g2)),'and draws no wall there itself');
W=D.walker(m);pos={x:5,y:2,r:0};{const q=W.move(pos,-1.5,0,0,()=>true);ok(q.r===null&&q.x<4,'a walker may leave by it when the grid beyond lets them');const q2=W.move(pos,-1.5,0,0,()=>false);ok(q2.r===0,'and not when it does not');
  const q3=W.move({x:3.5,y:2,r:null},.9,0,0);ok(q3.r===0,'and may come in by it from the grid');}

// ---- saving and opening ----
m=blank();D.addRoom(m,sq(0,0,12,12),{floor:1,ceiling:14,name:'Hall'});D.addRoom(m,sq(4,4,2,2),{floor:3});D.addRoom(m,sq(12,2,3.5,2.25));D.setWall(m,D.pointAt(m,12,2),D.pointAt(m,12,4.25),'door');
const saved=D.write(m);ok(saved.points.every(s=>typeof s==='string')&&saved.rooms[0].name==='Hall'&&saved.walls.length===1,'drawn rooms are written as plain lists');
ok(saved.points[0]==='0 24','with y counted up from the south, as in the rest of a map file');
const m2=blank();ok(D.read(m2,JSON.parse(JSON.stringify(saved)))&&JSON.stringify(D.write(m2))===JSON.stringify(saved),'and read back the same');
ok(JSON.stringify(m2.drawn.points)===JSON.stringify(m.drawn.points)&&m2.drawn.rooms[0].holes.length===1,'point for point');
ok(!D.read(blank(),{points:['0 0','1 1'],rooms:[{corners:'0 1 5'}]}),'a file naming a corner that is not there is refused');
ok(!D.read(blank(),{points:['0 0','4 4','4 0','0 4'],rooms:[{corners:'0 1 2 3'}]}),'and so is one whose outline crosses itself');
{const mm=blank();ok(D.read(mm,{points:['0 0','0 4','4 4','4 0'],rooms:[{corners:'0 1 2 3'}]})&&D.sound(mm),'one drawn the other way round is put right');}
ok(!D.read(blank(),null)&&!D.read(blank(),{points:'x',rooms:[]})&&!D.read(blank(),{points:['a b'],rooms:[{corners:'0 0 0'}]}),'nonsense is refused in words, not with a crash');

// ---- shapes ----
m=blank();ok(!D.addRoom(m,D.shape('round',10,10,6)).error&&m.drawn.rooms[0].pts.length===12,'a round room is twelve corners');
ok(!D.addRoom(m,D.shape('square',3,3,4,4)).error&&!D.addRoom(m,D.shape('corridor',18,3,6)).error&&D.sound(m),'a square and a corridor drop in too');
{const b=D.bounds(m);ok(b.x0<=1&&b.x1>=21&&b.y1>=13,'the reach of the drawn rooms is known');}

// ---- many rooms: a ring of twenty round a middle one, then moves at random never leave it unsound ----
m=blank();{let seed=7;const rnd=()=>(seed=(seed*1103515245+12345)&0x7fffffff)/0x7fffffff;
  for(let i=0;i<5;i++)for(let j=0;j<4;j++)D.addRoom(m,sq(i*4,j*4,4,4));ok(m.drawn.rooms.length===20&&m.drawn.points.length===30,'twenty rooms in a block share thirty corners');
  let moved=0;for(let k=0;k<300;k++){const i=Math.floor(rnd()*30),p=m.drawn.points[i];if(D.movePoint(m,i,p[0]+(rnd()-.5)*3,p[1]+(rnd()-.5)*3))moved++;if(!D.sound(m)){ok(false,'a move left the map unsound');}}
  ok(moved>20&&D.sound(m),'three hundred corner moves at random ('+moved+' allowed) never leave the map unsound');
  const tot=m.drawn.rooms.reduce((s,r)=>s+areaOf(D.triangles(r.pts.map(i=>m.drawn.points[i]),[])),0),real=m.drawn.rooms.reduce((s,r)=>s+D.area(r.pts.map(i=>m.drawn.points[i])),0);ok(near(tot,real,1e-6),'and every bent room still cuts into triangles of its full area');}
// ---- in a game: saved, opened, resized, checked ----
{const P=E.newGame(20,20),M=P.maps[0];D.addRoom(M,[[20,4],[26,4],[28,8],[24,11],[20,8]],{floor:2,ceiling:14,name:'Odd hall'});D.addRoom(M,sq(22,5,1,1),{floor:4});
  const files=E.exportFiles(P);ok(/drawn:/.test(files['maps/'+M.id+'.yaml'])&&/Odd hall/.test(files['maps/'+M.id+'.yaml']),'a game\'s map file holds its drawn rooms in plain words');
  const P2=E.importFiles(files),M2=P2.maps[0];ok(D.has(M2)&&JSON.stringify(D.write(M2))===JSON.stringify(D.write(M)),'and a game saved and opened again has the same drawn rooms');
  const one=E.readMap(JSON.parse(JSON.stringify(E.mapFile(P,M)))).map;ok(D.has(one)&&JSON.stringify(D.write(one))===JSON.stringify(D.write(M))&&JSON.stringify(one.drawn.points)===JSON.stringify(M.drawn.points),'a single map file keeps them too');
  const bad=JSON.parse(JSON.stringify(E.mapFile(P,M)));bad.drawn.rooms[0].pts=[0,1,99];{const got=E.readMap(bad).map;ok(got.drawn.rooms.length===1&&D.sound(got),'a map file with one broken drawn room opens without that room, and does not crash');}
  {const worse=JSON.parse(JSON.stringify(E.mapFile(P,M)));worse.drawn={points:'no',rooms:7};ok(!D.has(E.readMap(worse).map),'and one whose drawn part is nonsense opens with none');}
  const y0=M.drawn.points[0][1];E.resize(P,M,20,26);ok(M.drawn.points[0][1]===y0+6&&D.sound(M),'making the plan taller keeps drawn rooms where they stand on the ground');
  P.start={map:M.id,storey:0,x:25,y:13,facing:'north'};ok(D.locate(M,25.5,13.5)===0,'(the start is put in the drawn hall)');
  let L=E.checkMaps(P,{});ok(!L.some(q=>/starts inside solid rock/.test(q.text)),'a start standing in a drawn room is not called buried');
  D.addRoom(M,sq(30,20,2,2));L=E.checkMaps(P,{});ok(L.some(q=>/cannot be reached from the start/.test(q.text)&&q.room===2),'the game\'s checker names a drawn room nobody can reach');
  M.storeys[0].things.push({x:25,y:14,kind:'monster',name:'gnawling'});ok(!E.checkMaps(P,{}).some(q=>/inside solid rock/.test(q.text)),'a monster standing in a drawn room is not called buried either');}
console.log('editor drawn rooms: all '+n+' checks passed');
