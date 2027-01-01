// A map made in the map editor, turned into what Ascension plays (ascension/frommap.js), and the show map itself.
// No screen and no game files.      node tests/ascension_map.js
const path=require('path'),fs=require('fs'),R=path.join(__dirname,'..');
const E=require(R+'/editor/model.js'),Dr=require(R+'/editor/drawn.js'),F=require(R+'/ascension/frommap.js'),WM=require(R+'/import/doom/wadmesh.js');
let fails=0,n=0;const ok=(c,w)=>{n++;if(!c){fails++;console.log('FAILED: '+w);}};
// ---- a small map made here: two rooms, a door between, a railing, a thin wall, a lift, a crusher, a trigger ----
const m=E.newMap('Test',20,12);m.grid=2;m.step=.25;const rect=(a,b,c,d)=>[[a,b],[c,b],[c,d],[a,d]];
const add=(id,p,o)=>{const r=Dr.addRoom(m,p,Object.assign({id,floor:0,ceiling:12},o));if(r.error)throw new Error(id+': '+r.error);return r.room;};
add('a',rect(2,2,6,6),{light:200,wall:'KOVEN',glow:'flicker',ceiling:30});add('door',rect(6,3,7,5),{moves:'door',key:'red'});add('b',rect(7,2,11,6),{sky:true,secret:true});
add('lift',rect(11,3,13,5),{moves:'lift',low:-6,speed:2});add('lava',rect(13,2,17,6),{floor:-6,surface:3});add('crush',rect(7,6,9,8),{moves:'crusher'});add('c',rect(7,8,11,10),{});
add('thin',rect(2,6,6,10),{});
const P=m.drawn.points,side=(x0,y0,x1,y1)=>Dr.sides(m).list.find(s=>{const a=P[s.a],b=P[s.b];return (a[0]===x0&&a[1]===y0&&b[0]===x1&&b[1]===y1)||(a[0]===x1&&a[1]===y1&&b[0]===x0&&b[1]===y0);});
{const s=side(2,6,6,6);Dr.setWall(m,s.a,s.b,'wall');const r=side(13,3,13,5);Dr.setWall(m,r.a,r.b,'rail');}
m.drawn.triggers=Dr.cleanTriggers(m,[{when:'enter',room:'b',name:'In b',does:[{act:'floor',rooms:['c'],to:4,after:1},{act:'say',text:'Hello'},{act:'light',rooms:['a'],to:40},{act:'summon',group:'g'}]},
  {when:'take',thing:'k1',does:[{act:'open',rooms:['door']}]},{when:'enter',room:'nowhere',does:[{act:'say',text:'x'}]},{when:'clear',group:'g',does:[{act:'floor',rooms:['c']}]},{when:'bogus',does:[{act:'say',text:'x'}]}]);
ok(m.drawn.triggers.length===2,'triggers that watch a room that is not there, do nothing whole, or have an unknown cause are dropped ('+m.drawn.triggers.length+')');
m.drawn.mood={fog:'#102030',far:60,storm:true,sky:['#000000','#ffffff'],junk:1};
const T=m.storeys[0].things;T.push({x:3,y:3,kind:'monster',name:'gnawling',data:{group:'g',away:true,angle:90}},{x:8,y:3,dx:.25,dy:-.25,kind:'monster',name:'bloatmaw',data:{wait:true}},{x:4,y:4,kind:'prop',name:'crystal',data:{id:'k1'}},{x:4,y:3,kind:'prop',name:'ward-stone red'},{x:5,y:5,kind:'prop',name:'a thing nobody knows'});
const game={start:{map:m.id,storey:0,x:3,y:4,facing:'east'}};
const file=JSON.parse(JSON.stringify(E.mapFile(game,m))),L=F.level(file),M=L.map,I=L.info;
ok(M.sectors.length===8&&M.format==='rabblings','every drawn room is a room of the level');
const sec=id=>m.drawn.rooms.findIndex(r=>r.id===id);
ok(M.vertices[m.drawn.rooms[0].pts[0]].x===2*64&&M.vertices[m.drawn.rooms[0].pts[0]].y===(12-2)*64,'a square is 64 units, and north is up');
ok(M.sectors[sec('a')].ceil===240&&M.sectors[sec('lava')].floor===-48,'a step is 8 units');
ok(M.sectors[sec('door')].ceil===M.sectors[sec('door')].floor&&I.parts.find(p=>p.s===sec('door')).open===96&&I.parts.find(p=>p.s===sec('door')).key==='red','a door starts shut and remembers how high it opens and what it needs');
ok(I.parts.find(p=>p.s===sec('lift')).low===-48&&I.parts.find(p=>p.s===sec('crush')).low===8&&I.parts.length===3,'a lift knows its low end, a crusher stops just above the floor');
ok(M.sectors[sec('b')].ceilTex==='F_SKY1'&&I.sectors[sec('b')].sky&&I.sectors[sec('b')].secret,'sky and secret rooms are marked');
ok(M.sectors[sec('lava')].floorTex==='KLAVA'&&I.sectors[sec('lava')].damage>0&&I.sectors[sec('a')].damage===0,'a lava floor is drawn as lava and hurts');
ok(M.sectors[sec('a')].light===200&&M.sectors[sec('a')].special===17&&M.sectors[sec('b')].light===176,'light and its flicker carry over; a room with none gets the usual');
const {loops,broken,repaired}=WM.sectorLoops(M);ok(!broken&&!repaired&&loops.every(l=>l.length>=1),'every room has a closed outline for the game to floor');
ok(loops.every((l,i)=>l.every(q=>{let a=0;for(let k=0,j=q.length-1;k<q.length;j=k++)a+=(q[j].x-q[k].x)*(q[j].y+q[k].y);return a<0;})),'and each outline runs the way the game expects');
ok(I.blocks.length===2&&I.blocks.filter(b=>b.solid).length===1,'a thin wall and a railing are both sides nobody crosses; only the wall stops a spell');
ok(M.lines.filter(l=>l.back<0&&[l.v1,l.v2].every(v=>M.vertices[v].y===(12-6)*64&&M.vertices[v].x>=128&&M.vertices[v].x<=384)).length===2,'a thin wall is a wall on both its faces');
ok(M.lines.some(l=>l.back>=0&&M.sides[l.front].middle==='KRAIL'&&(l.flags&1)),'a railing is drawn as one');
ok(M.sides.some(s=>s.sector===sec('a')&&s.upper==='KDOOR'&&s.center),'the face of a door is the door picture, centred');
ok(M.sides.some(s=>s.band&&s.band.pic==='KMOUTH'&&s.middle==='KBRICK')&&M.sides.some(s=>s.foot==='KFOOT')&&M.sides.some(s=>s.lip==='KRISER'),'oven walls get a row of mouths, plain brick walls a foot, steps a lip');
const tr=I.triggers[0];ok(tr.sector===sec('b')&&tr.does[0].to===32&&tr.does[0].after===1&&tr.does[0].sectors[0]===sec('c')&&tr.does[2].to===40,'a trigger names its rooms by number; heights are in units and light is left as it is');
ok(I.actions.length===1&&[sec('door'),sec('lift'),sec('crush'),sec('c')].every(s=>I.actions[0].sectors.includes(s))&&!I.actions[0].sectors.includes(sec('a')),'every room that can move is listed, so the game keeps it as its own piece');
ok(I.things.length===4&&I.things[0].away&&I.things[0].group==='g'&&I.things[1].ambush&&I.things[1].x===(8.75)*64&&I.things[1].y===(12-3.25)*64,'things keep their spot, their group and how they start; a thing nobody knows is left out');
ok(I.things[2].id==='k1'&&I.things[3].type===F.THINGS['ward-stone red'],'and their trigger names');
ok(I.start&&I.start.x===3.5*64&&I.start.y===(12-4.5)*64&&I.start.angle===0,'the start faces east as the editor set it');
ok(JSON.stringify(I.mood)===JSON.stringify({fog:'#102030',far:60,storm:true,sky:['#000000','#ffffff']}),'the air carries over, and only what is known');
// saved and opened again by the editor, it plays the same
const again=E.gameOfMap(JSON.parse(JSON.stringify(file))),L2=F.level(E.mapFile(again,again.maps[0]));
ok(JSON.stringify(L2.map.sectors)===JSON.stringify(M.sectors)&&JSON.stringify(L2.info.triggers)===JSON.stringify(I.triggers)&&JSON.stringify(L2.info.parts)===JSON.stringify(I.parts)&&L2.map.lines.length===M.lines.length&&JSON.stringify(L2.info.start)===JSON.stringify(I.start),'opened and saved again in the editor, the level is the same');
ok((()=>{try{F.level({size:[4,4],storeys:[{things:[]}]});return false;}catch(e){return /drawn rooms/.test(e.message);}})(),'a map with no drawn rooms is refused in plain words');
// the checker: floors that triggers move and lifts count as ways through
{const q=E.newMap('Reach',20,12);q.grid=2;q.step=.25;q.walk={climb:.76,head:1.75};const A=(id,p,o)=>Dr.addRoom(q,p,Object.assign({id,floor:0,ceiling:40},o));
 A('s',rect(2,2,6,6));A('step',rect(6,3,8,5));A('top',rect(8,2,12,6),{floor:6});A('lift',rect(2,6,4,8),{moves:'lift',low:-10});A('deep',rect(2,8,6,11),{floor:-10});
 ok(Dr.check(q,0).some(n=>/top|room 3/i.test(n.text)),'a room up a wall too high to climb is reported');
 q.drawn.triggers=Dr.cleanTriggers(q,[{when:'enter',room:'s',does:[{act:'floor',rooms:['step'],to:3}]}]);
 ok(Dr.check(q,0).length===0,'but not once a trigger raises a step to it, nor a room only a lift goes down to: '+Dr.check(q,0).map(n=>n.text).join(' | '));
 q.drawn.rooms.find(r=>r.id==='lift').low=5;ok(Dr.check(q,0).some(n=>/lift/i.test(n.text)),'a lift with nowhere lower to go is reported');}
// a room cut in two keeps what happened in it, in both halves; a step with no height is dropped, not sent to 0; names the editor's own list uses are known
{const q=E.newMap('Split',20,12);q.grid=2;q.step=.25;Dr.addRoom(q,rect(2,2,10,6),{id:'big'});Dr.addRoom(q,rect(12,2,14,4),{id:'gate',moves:'door',held:true});
 q.drawn.triggers=Dr.cleanTriggers(q,[{when:'enter',room:'big',does:[{act:'light',rooms:['big'],to:50},{act:'floor',rooms:['big'],to:null},{act:'say',text:'hi'}]}]);
 ok(q.drawn.triggers[0].does.length===2,'a step to move a floor with no height given is dropped');
 ok(Dr.check(q,0).some(n=>/nothing does/.test(n.text)),'a door only a trigger can open, with no trigger that opens it, is reported');
 const r=Dr.split(q,[[6,2],[6,6]]);ok(!r.error&&q.drawn.triggers.length===2&&q.drawn.triggers.every(t=>t.does[0].rooms.length===2)&&new Set(q.drawn.triggers.map(t=>t.room)).size===2,'splitting a room leaves its trigger on both halves, and its steps working both');
 q.storeys[0].things.push({x:3,y:3,kind:'prop',name:'crystals'},{x:4,y:3,kind:'lamp',name:'torch'},{x:5,y:3,kind:'prop',name:'Iron key'});const L=F.level(q);
 ok(L.info.things.map(t=>t.kind).join()==='crystal,brazier'&&L.info.report.warnings.length===1&&/Iron key/.test(L.info.report.warnings[0]),'crystals and torch are known by those names too, and what is left out is said');}
// ---- the show map ----
const cf=JSON.parse(fs.readFileSync(R+'/ascension/maps/cinderfall.json','utf8')),C=F.level(cf),g=E.gameOfMap(JSON.parse(JSON.stringify(cf))),cm=g.maps[0];
ok(cm.drawn.rooms.length===C.map.sectors.length&&C.map.sectors.length>=60,'Cinderfall opens in the editor with every room ('+C.map.sectors.length+')');
ok(Dr.check(cm,Dr.locate(cm,g.start.x+.5,g.start.y+.5)).length===0,'the editor\'s checker finds nothing wrong with it');
{const s=WM.sectorLoops(C.map);ok(!s.broken&&!s.repaired,'every one of its rooms has a closed outline');}
const foes=C.info.things.filter(t=>t.role==='enemy'),groups=new Set(foes.map(t=>t.group).filter(Boolean));
ok(C.info.things.filter(t=>t.kind==='crystal').length===5&&C.info.things.filter(t=>t.kind==='rift').length===1,'it has five crystals and one rift');
ok(foes.filter(t=>!t.away).every(t=>Math.hypot(t.x-C.info.start.x,t.y-C.info.start.y)>12*64),'nothing hostile stands within twelve squares of its start');
ok(foes.filter(t=>t.away).every(t=>C.info.triggers.some(q=>q.does.some(d=>d.act==='summon'&&d.group===t.group))),'every monster that comes in later has a trigger that brings it');
ok(C.info.triggers.filter(q=>q.when==='clear').every(q=>groups.has(q.group))&&C.info.triggers.filter(q=>q.when==='take'||q.when==='use').every(q=>C.info.things.some(t=>t.id===q.thing)),'every trigger watches a group or a thing that is on the map');
ok(C.info.parts.filter(p=>p.kind==='door'&&p.held).every(p=>C.info.triggers.some(q=>q.does.some(d=>d.act==='open'&&d.sectors.includes(p.s)))),'every door that will not open by hand has a trigger that opens it');
{const kinds=[...new Set(foes.map(t=>t.kind))];ok(kinds.length>=8,'it uses '+kinds.length+' kinds of monster');}
console.log(fails?fails+' of '+n+' checks FAILED':'ascension maps: all '+n+' checks passed');process.exit(fails?1:0);
