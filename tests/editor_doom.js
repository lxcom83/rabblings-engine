/* Doom-engine maps in the map editor: a small WAD built by hand (tests/wad_fixture.js, no game files) is opened as drawn
   rooms, walked, saved and opened again. Run: node tests/editor_doom.js */
const E=require('../editor/model.js'),D=require('../editor/drawn.js'),G=require('../editor/games.js'),F=require('./wad_fixture.js');
const R={WAD:require('../import/doom/wad.js'),WADMESH:require('../import/doom/wadmesh.js'),RabDrawn:D};
let n=0;const ok=(c,m)=>{if(!c){console.error('FAILED: '+m);process.exit(1);}n++;};const near=(a,b,e=1e-6)=>Math.abs(a-b)<e;
(async()=>{
for(const [kind,bytes] of [['Doom',F.doomWad()],['Hexen',F.hexenWad()],['UDMF',F.udmfWad()]]){
  const {games,notes}=await G.open([{path:'folder/TEST.WAD',blob:{arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)}}],R);
  ok(games.length===1&&games[0].maps.length===1&&!notes.length,kind+': a .wad among the files is found, with its map listed '+JSON.stringify(notes));
  const P=await games[0].load([games[0].maps[0].key]),m=P.maps[0],dr=m.drawn;
  ok(m.game==='doom'&&m.model==='grid'&&D.has(m)&&m.storeys[0].surface.every(v=>!v),kind+': the map is drawn rooms over an empty grid');
  ok(dr.rooms.length===4,kind+': four rooms, one for each of the file\'s (got '+dr.rooms.length+')');
  const by=id=>dr.rooms.findIndex(r=>r.id===id),A=by('s0'),Dd=by('s1'),B=by('s2'),N=by('s3');
  ok(A>=0&&Dd>=0&&B>=0&&N>=0,kind+': each keeps the number it has in the file');
  ok(dr.rooms[A].holes.length===1&&dr.rooms[B].holes.length===1,kind+': the pillar is a hole in the hall, and the platform a hole in the yard');
  ok(m.grid===2&&m.step===.25&&dr.rooms[B].floor===4&&dr.rooms[B].ceiling===20,kind+': 64 units to a square and 8 to a step');
  ok(dr.rooms[Dd].name==='Door'&&dr.rooms[Dd].ceiling===15.5&&dr.rooms[Dd].moves==='door',kind+': the shut door is opened to just under the lowest ceiling beside it');
  ok(Object.values(dr.walls).filter(k=>k==='door').length===2,kind+': and both its faces are doors');
  ok(dr.rooms[N].moves==='lift'&&dr.rooms[B].sky===true&&dr.rooms[B].name==='Secret',kind+': the lift, the sky and the secret are marked');
  ok(P.start.map===m.id&&P.start.facing==='east'&&near(P.start.x+.5+P.start.dx,100/64+1,1e-3)&&near(P.start.y+.5+P.start.dy,(512-100)/64+1,1e-3),kind+': the party starts on the player\'s own spot, facing the same way');
  ok(D.locate(m,P.start.x+.5+P.start.dx,P.start.y+.5+P.start.dy)===A,kind+': which is in the hall');
  const T=m.storeys[0].things;if(kind==='Hexen')ok(T.every(t=>t.data&&t.data.type),kind+': things carry the number the file gave them (this test file uses Doom numbers, which Hexen does not know)');else ok(T.some(t=>t.kind==='monster'&&t.name==='Husk')&&T.some(t=>t.kind==='lamp')&&T.some(t=>/ward-stone/.test(t.name))&&!T.some(t=>/9999/.test(JSON.stringify(t))),kind+': monsters, lights and keys come in; a thing nobody knows is left out');
  ok(T.every(t=>E.inside(m,t.x,t.y)&&Math.abs(t.dx)<=.5&&Math.abs(t.dy)<=.5),kind+': every thing is on the plan, a square and a nudge');
  const faces=D.faces(m);ok(faces.filter(f=>f.k==='floor').length>=8&&faces.some(f=>f.k==='door')&&!faces.some(f=>f.k==='ceil'&&f.room===B&&!f.sky),kind+': floors, walls and doors are all there to draw');
  // walking: across the hall, round the pillar, through the door; the yard is 32 units up, which is too tall a step
  const W=D.walker(m,E.walkOf(m));let pos={x:P.start.x+.5+P.start.dx,y:P.start.y+.5+P.start.dy,r:A};const go=(dx,dy,k)=>{for(let i=0;i<k;i++){const q=W.move(pos,dx,dy,W.floor(pos.r));pos={x:q.x,y:q.y,r:q.r==null?pos.r:q.r};}};
  go(0,-.05,60);ok(pos.r===A&&D.locate(m,pos.x,pos.y)===A,kind+': the walker stays in the hall while walking north');
  pos={x:3.2,y:5.2,r:A};go(.05,0,80);ok(pos.x<200/64+1-.14,kind+': the pillar stops the walker (x '+pos.x.toFixed(2)+')');
  pos={x:8,y:(512-256)/64+1,r:A};go(.05,0,60);ok(pos.r===Dd,kind+': the opened door can be walked into');
  go(.05,0,80);ok(pos.r===Dd&&pos.x<640/64+1,kind+': and the yard beyond, a tall step up, cannot');
  const L=E.checkMaps(P,{});ok(L.some(q=>/cannot be reached/.test(q.text))&&!L.some(q=>/solid rock/.test(q.text)),kind+': the checker says the yard cannot be reached, and buries nobody');
  // saved as a game and opened again
  const P2=E.importFiles(E.exportFiles(P)),m2=P2.maps[0];ok(D.has(m2)&&JSON.stringify(D.write(m2))===JSON.stringify(D.write(m)),kind+': saved and opened again, the rooms are the same');
  ok(JSON.stringify(m2.walk)===JSON.stringify(m.walk)&&m2.storeys[0].things.length===T.length&&m2.storeys[0].things.every((t,i)=>t.dx===T[i].dx&&t.dy===T[i].dy&&t.name===T[i].name),kind+': and so are the walking rules and every thing\'s spot');
  // and it can be built on
  const r=D.addRoom(m,[[1,1],[3,1],[3,3],[1,3]].map(c=>[c[0]+12,c[1]+10]));ok(!r.error&&dr.rooms.length===5,kind+': a new room can be drawn beside the game\'s own');
}
// a map too wide for 64 units to a square is opened at 128
{const big=R.WAD.readWad(F.doomWad(),'BIG.WAD'),e=big.maps[0],raw=R.WAD.loadMap;R.WAD.loadMap=en=>{const mm=raw(en);for(const v of mm.vertices){v.x*=20;v.y*=20;}for(const t of mm.things){t.x*=20;t.y*=20;}return mm;};
  const got=G.doomMap(R,e);R.WAD.loadMap=raw;ok(got.units===256&&got.map.grid===8&&got.map.size[0]<=E.BIG&&got.notes.some(q=>/wide/.test(q))&&D.sound(got.map),'a very wide map is opened with bigger squares, and says so');}
// a file that is not a WAD is reported in words, and nothing else is disturbed
{const junk=new Uint8Array(64);const {games,notes}=await G.open([{path:'JUNK.WAD',blob:{arrayBuffer:async()=>junk.buffer}}],R);ok(!games.length&&notes.length===1&&/JUNK\.WAD/.test(notes[0]),'a broken .wad is refused in words: '+notes[0]);}
console.log('editor Doom maps: all '+n+' checks passed');})().catch(e=>{console.error(e);process.exit(1);});
