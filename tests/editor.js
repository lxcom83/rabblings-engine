// The map editor's document (editor/model.js): run with node tests/editor.js
'use strict';
const assert=require('assert'),fs=require('fs'),path=require('path'),E=require('../editor/model.js'),Y=require('../mod/yaml.js');
const dir=path.join(__dirname,'..');
{ // walls belong to both squares; rooms; walking
 const m=E.newMap('T',6,6),st=m.storeys[0];assert.strictEqual(E.getEdge(m,0,0,0,0),'#');assert.strictEqual(E.getEdge(m,0,2,2,1),'.');
 E.setEdge(m,0,2,2,1,'G');assert.strictEqual(st.edges[E.at(m,2,2)],'.G..');assert.strictEqual(st.edges[E.at(m,3,2)],'...G');
 assert.ok(!E.canStep(m,0,2,2,1));assert.ok(E.canStep(m,0,2,2,1,{gates:true}));assert.ok(!E.canStep(m,0,0,0,3),'off the map without a link');
 E.room(m,0,1,1,3,3,2);assert.strictEqual(E.getEdge(m,0,2,2,1),'.','walls inside a new room go');assert.strictEqual(E.getEdge(m,0,3,2,1),'#');assert.strictEqual(E.getEdge(m,0,4,2,3),'#');
 E.raise(m,0,2,2,2);assert.ok(E.canStep(m,0,2,3,0),'half a metre up');E.raise(m,0,2,2,1);assert.ok(!E.canStep(m,0,2,3,0));assert.ok(E.canStep(m,0,2,2,2),'down is always possible');
 E.tilt(m,0,1,3,0,4);assert.strictEqual(E.floorAt(m,0,1,3,0,0),1);assert.strictEqual(E.floorAt(m,0,1,3,1,1),0);
 E.clearSquare(m,0,2,2);assert.ok(E.solid(m,0,2,2));}
const files=(d,l)=>{const f={};for(const n of l)f[n]=fs.readFileSync(path.join(d,n),'utf8');return f;};
const sd=path.join(dir,'builder/samples/kilnworks-road'),sample=files(sd,JSON.parse(fs.readFileSync(path.join(sd,'files.json'))));
{ // the sample game: opened, written out and opened again, it is the same game
 assert.deepStrictEqual(E.checkGame(sample).filter(x=>x.bad),[]);const P=E.importFiles(sample),out=E.exportFiles(P);
 for(const f of Object.keys(sample).filter(f=>/^maps/.test(f)))assert.deepStrictEqual(JSON.stringify(Y.parse(out[f]).grid),JSON.stringify(Y.parse(sample[f]).grid),f+': same walls and floors');
 const Q=E.importFiles(out);Q.id=P.id;assert.deepStrictEqual(Q,P);assert.ok(!Object.values(out).join('').includes('detail:'),'a plain map writes nothing extra');
 assert.deepStrictEqual(E.checkMaps(P).filter(x=>x.bad),[]);}
{ // everything the older grid cannot say survives the YAML
 const P=E.newGame(9,7),m=P.maps[0];m.storeys.push(E.storeyOf('gallery',12,63,0));E.room(m,1,2,2,5,4,3);E.raise(m,0,4,4,1);E.raise(m,1,3,3,2);E.raise(m,0,1,1,3,true);E.tilt(m,0,3,3,2,2);E.setEdge(m,0,4,4,1,'h');E.setEdge(m,0,4,4,0,'S');E.setEdge(m,0,8,3,1,'h');
 m.storeys[0].diag={[E.at(m,6,2)]:'/',[E.at(m,7,2)]:'\\'};m.storeys[0].surface[E.at(m,8,6)]=0;
 m.storeys[0].things.push({x:1,y:1,kind:'monster',name:'gnawling',note:'boss: "big"'},{x:1,y:1,kind:'monster',name:'gnawling'},{x:2,y:5,kind:'lever',name:'Lever',words:'Pull it?',target:{x:4,y:4}},{x:3,y:5,kind:'doorway',name:'Doorway',ask:'Up?',to:m.id,tx:3,ty:3,ts:1},{x:5,y:5,kind:'teleport',name:'Teleport',tx:3,ty:2,ts:1},{x:6,y:6,kind:'event',name:'trap',note:'later'});
 m.storeys[1].things.push({x:3,y:3,kind:'key',name:'Iron key',note:'upstairs'});
 const Q=E.importFiles(E.exportFiles(P));Q.id=P.id;const by=t=>JSON.stringify([t.kind,t.x,t.y,t.name,t.note]);for(const G of [P,Q])for(const s of G.maps[0].storeys)s.things.sort((a,b)=>by(a)<by(b)?-1:1);
 assert.deepStrictEqual(Q,P);assert.deepStrictEqual(E.checkGame(E.exportFiles(P)).filter(x=>x.bad),[]);}
for(const n of ['roa2','xeen','thunder']){ // the three big maps, as files and through YAML
 const j=JSON.parse(fs.readFileSync(path.join(dir,'editor',n+'.json'))),P=E.gameOfMap(j),m=P.maps[0];assert.ok(m.storeys[0].things.every(t=>t.kind!=='start'));
 const back=E.mapFile(P,m);assert.deepStrictEqual([back.size,back.storeys[0].edges,back.storeys[0].floor],[j.size,j.storeys[0].edges,j.storeys[0].floor]);
 const Q=E.importFiles(E.exportFiles(P)),q=Q.maps[0];assert.deepStrictEqual([q.storeys[0].floor,q.storeys[0].surface,q.storeys[0].ceiling,q.grid,q.surfaces.length],[m.storeys[0].floor,m.storeys[0].surface,m.storeys[0].ceiling,m.grid,m.surfaces.length],n);
 assert.strictEqual(q.storeys[0].things.length,m.storeys[0].things.length);assert.deepStrictEqual([Q.start.x,Q.start.y],[P.start.x,P.start.y]);const t=Date.now();E.checkMaps(P);assert.ok(Date.now()-t<1500);}
{ // resizing keeps the numbers people see, and what points at things
 const P=E.newGame(8,8),m=P.maps[0];m.storeys[0].things.push({x:2,y:5,kind:'lever',name:'L',target:{x:3,y:4}});const g=E.gameY(m,5),s=E.gameY(m,P.start.y);E.resize(P,m,12,10);const t=m.storeys[0].things[0];
 assert.deepStrictEqual([m.size,E.gameY(m,t.y),t.target.y-t.y,E.gameY(m,P.start.y),m.storeys[0].surface.length],[[12,10],g,-1,s,120]);E.resize(P,m,4,4);assert.strictEqual(m.storeys[0].things.length,1);assert.strictEqual(E.resize(P,m,4,4),false);}
{ // the live checker, and its repairs
 const P=E.newGame(8,8),m=P.maps[0],a={gnawling:{walk:['a']},crystals:{angles:['b']}};assert.deepStrictEqual(E.checkMaps(P,a),[]);
 E.room(m,0,5,1,6,2,1);let c=E.checkMaps(P,a);assert.ok(/4 of 64/.test(c[0].text));E.setEdge(m,0,5,2,2,'G');assert.deepStrictEqual(E.checkMaps(P,a),[],'a gate can be opened');
 m.storeys[0].things.push({x:1,y:1,kind:'monster',name:'dragon'},{x:2,y:2,kind:'doorway',to:'nowhere',tx:0,ty:0},{x:3,y:3,kind:'lever',target:{x:1,y:1}},{x:4,y:4,kind:'sign',text:' '},{x:4,y:5,kind:'lever',target:{x:5,y:2}});m.links.north='gone';
 c=E.checkMaps(P,a);assert.strictEqual(c.length,5);assert.ok(c[0].bad&&!c[4].bad);for(let k=0;k<9;k++){const f=E.checkMaps(P,a).find(x=>x.fix);if(!f)break;f.fix();}
 assert.deepStrictEqual(E.checkMaps(P,a).map(x=>x.text),['A lever is not joined to anything. Select it and pick the gate, spawner or teleport it works.']);
 const n=E.newMap('B',6,6);P.maps.push(n);assert.ok(E.checkMaps(P,a).some(x=>/Nobody can get/.test(x.text)));m.links.north=n.id;E.checkMaps(P,a).find(x=>/walled off/.test(x.text)).fix();assert.strictEqual(m.storeys[0].edges.filter((e,i)=>i<8&&e[0]==='.').length,1,'the repair makes one gap');assert.ok(!E.checkMaps(P,a).some(x=>/Nobody|walled/.test(x.text)));m.storeys[0].things=[];assert.ok(E.deleteMap(P,m.id));assert.strictEqual(P.start.map,n.id);assert.ok(!E.deleteMap(P,n.id));}
{ // undo: a drag is one step
 const d={v:0};let doc=d;const h=E.history(()=>doc);doc.v=1;h.commit();h.begin();doc.v=2;h.commit();doc.v=3;h.end();doc=h.undo();assert.strictEqual(doc.v,1);doc=h.undo();assert.strictEqual(doc.v,0);assert.strictEqual(h.undo(),null);doc=h.redo();doc=h.redo();assert.strictEqual(doc.v,3);
 h.begin();assert.ok(!h.end());assert.ok(h.canUndo&&!h.canRedo);}
{ // files that are broken or hostile
 for(const j of [null,{},{format:'rabblings-map/1',model:'sector'},{format:'rabblings-map/1',size:[1e9,2]},{format:'rabblings-map/1',size:[4,4]}])assert.throws(()=>E.gameOfMap(j));
 const P=E.newGame(5,5),f=E.exportFiles(P),k=Object.keys(f).find(x=>/^maps/.test(x));f[k]+='detail:\n  grid: "x"\n  surfaces: 5\n  ground:\n    floor:\n      - "9 9"\n    slopes:\n      - "99 1 1 1 1 1"\n    things:\n      - 5\n      - kind: "event"\n        x: 77\n        y: 1\n    __proto__:\n      polluted: 1\n  storeys:\n    - 4\n    - base: 3\n';
 const Q=E.importFiles(f);assert.strictEqual(({}).polluted,undefined);assert.strictEqual(Q.maps[0].storeys[0].things.length,0);assert.strictEqual(Q.maps[0].storeys.length,2);}
{ // storeys: stairs, and a room drawn over the top of them keeps them open
 const P=E.newGame(16,16),m=P.maps[0];E.room(m,0,2,8,8,13,1);E.setEdge(m,0,5,13,2,'D');const r=E.stairs(P,m,0,{x:3,y:13},{x:3,y:10});assert.deepStrictEqual([r.s,r.x,r.y,m.storeys.length],[1,3,9,2]);
 assert.strictEqual(E.getEdge(m,0,3,13,2),'#','stairs never take a wall away');E.room(m,1,2,3,9,10,1);assert.ok(E.opening(m,1,3,10));assert.strictEqual(E.getEdge(m,1,3,10,1),'h');assert.deepStrictEqual(E.checkMaps(P),[],'still climbed');
 assert.strictEqual(E.pave(m,1,3,10,1),false);let c={s:0,x:4,y:13};for(const d of [3,0,0,0,0])c=E.step(m,c.s,c.x,c.y,d);assert.deepStrictEqual(c,{s:1,x:3,y:9});
 E.hole(m,1,7,5);assert.ok(E.opening(m,1,7,5));E.setEdge(m,1,7,5,0,'.');assert.deepStrictEqual(E.step(m,1,7,4,2),{s:0,x:7,y:5},'an open edge drops you');assert.ok(E.pave(m,1,7,5,1));assert.deepStrictEqual(E.step(m,1,7,4,2),{s:1,x:7,y:5});
 const k=E.addStorey(P,m,0,true);assert.strictEqual(k,0);assert.strictEqual(P.start.storey,1);E.room(m,0,1,1,3,3,1);assert.ok(/Nobody can get to "Cellar"/.test(E.checkMaps(P)[0].text));E.deleteStorey(P,m,0);assert.strictEqual(P.start.storey,0);
 const Q=E.importFiles(E.exportFiles(P));Q.id=P.id;assert.deepStrictEqual(Q.maps[0].storeys.map(q=>q.stair||0),m.storeys.map(q=>q.stair||0));}
{ // every ready-made piece, every way round, leaves a map with nothing wrong; four turns are no turn; outer walls stay
 const R=require('../editor/pieces.js');for(const d of R.list){let p=R.get(d.id);const first=JSON.stringify(p);for(let r=0;r<8;r++){const P=E.newGame(16,16),m=P.maps[0];E.pastePiece(P,m,0,5,5,p);assert.deepStrictEqual(E.checkMaps(P),[],d.id+' turned '+r);p=E.turnPiece(p,r===3);if(r===2)p=p;}p=R.get(d.id);for(let r=0;r<4;r++)p=E.turnPiece(p);assert.strictEqual(JSON.stringify(p),first,d.id);}
 const P=E.newGame(8,8),m=P.maps[0],a=E.copyArea(m,0,2,2,4,4);E.pastePiece(P,m,0,6,6,a);assert.strictEqual(E.getEdge(m,0,7,7,1),'#');}
{ // the example in docs/MODDING.md means what the guide says
 const md=fs.readFileSync(path.join(dir,'docs/MODDING.md'),'utf8'),ex=/```yaml\n(detail:[\s\S]*?)```/.exec(md)[1],P=E.newGame(4,4),f=E.exportFiles(P),k=Object.keys(f).find(x=>/^maps/.test(x));f[k]+=ex;assert.deepStrictEqual(E.checkGame(f),[]);const m=E.importFiles(f).maps[0],st=m.storeys[0];
 assert.deepStrictEqual([st.floor[3],E.getEdge(m,0,2,2,0),E.getEdge(m,0,3,3,1),st.corners[E.at(m,1,2)],st.diag[E.at(m,0,2)],m.storeys[1].id,m.storeys[1].base],[2,'h','S',[2,2,0,0],'/','gallery',12]);}
{ // a light goes out in a game's files and comes back as it was
 const P=E.newGame(6,6),m=P.maps[0];m.storeys[0].things.push({x:2,y:3,kind:'lamp',name:'crystal'});const f=E.exportFiles(P);assert.deepStrictEqual(E.checkGame(f),[]);const t=E.importFiles(f).maps[0].storeys[0].things.find(t=>t.kind==='lamp');assert.deepStrictEqual([t.x,t.y,t.name],[2,3,'crystal']);}
{ // no more storeys than a file may hold, and what is built opens again
 const P=E.newGame(6,6),m=P.maps[0];let k=0;while(k<60&&E.addStorey(P,m,m.storeys.length-1)>=0)k++;assert.strictEqual(m.storeys.length,E.TALL);assert.strictEqual(E.importFiles(E.exportFiles(P)).maps[0].storeys.length,E.TALL);assert.strictEqual(E.ladder(P,m,E.TALL-1,2,2),E.FULL);}
{ // files from other people
 const j=E.mapFile(E.newGame(6,6),E.newGame(6,6).maps[0]);j.surfaces[1].color='red;position:fixed;background:url(https://elsewhere/x)';j.name='Two\nlines: [x';j.storeys[0].things.push({x:1,y:1,kind:'lever'},{x:2,y:1,kind:'teleport'});
 const P=E.gameOfMap(j);assert.strictEqual(P.maps[0].surfaces[1].color,undefined);const f=E.exportFiles(P);assert.deepStrictEqual(E.checkGame(f),[]);E.importFiles(f);
 const big={...j,size:[200,200]};assert.throws(()=>E.gameOfMap(big),/at most 128/);assert.throws(()=>E.gameOfMap({...j,storeys:Array(50).fill(j.storeys[0])}),/at most 41/);}
(async()=>{ { // a zip that lies about its size
 const z=require('zlib').deflateRawSync(Buffer.alloc(3e7,97)),n=Buffer.from('game.yaml'),h=Buffer.alloc(30),c=Buffer.alloc(46),e=Buffer.alloc(22);h.writeUInt32LE(0x04034b50,0);h.writeUInt16LE(8,8);h.writeUInt32LE(z.length,18);h.writeUInt32LE(10,22);h.writeUInt16LE(n.length,26);c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(8,10);c.writeUInt32LE(z.length,20);c.writeUInt32LE(10,24);c.writeUInt16LE(n.length,28);e.writeUInt32LE(0x06054b50,0);e.writeUInt16LE(1,10);e.writeUInt32LE(46+n.length,12);e.writeUInt32LE(30+n.length+z.length,16);const b=Buffer.concat([h,n,z,c,n,e]);await assert.rejects(E.readZip(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)),/too big once unpacked/);}
 const f=E.exportFiles(E.newGame(6,6)),z=E.makeZip(f);assert.deepStrictEqual(await E.readZip(await z.arrayBuffer()),f);console.log('editor tests passed');})();
