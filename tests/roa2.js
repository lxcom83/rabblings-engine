// Tests for roa2/roa2.js with hand-made miniature files. No game files are used.
//   node tests/roa2.js
const assert=require('assert'),R=require('../roa2/roa2.js');

// ---- tiny archive: u16 count, rows of {u16 kind, 14-byte name, u32 offset}, then the blocks ----
function dat(files){
  const head=Buffer.alloc(2+20*files.length);head.writeUInt16LE(files.length,0);let at=0;
  files.forEach(([name,data],i)=>{const o=2+20*i;head.writeUInt16LE(1,o);head.write(name,o+2,'latin1');head.writeUInt32LE(at,o+16);at+=data.length;});
  return new Uint8Array(Buffer.concat([head,...files.map(f=>f[1])]));}
const scramble=b=>Buffer.from(b.map((x,i)=>x^R.KEY[i&15]));
const s16=v=>{const b=Buffer.alloc(2);b.writeInt16LE(v);return b;},u16=v=>{const b=Buffer.alloc(2);b.writeUInt16LE(v);return b;};
// a model: n vertices (x,y,z, y down) and faces {tex,flags,corners:[[v,u,t]]} or {colour,flags,corners:[v]}
function model(verts,faces){const parts=[u16(verts.length),u16(faces.length)];
  for(const v of verts){if(v.frames){parts.push(s16(32767),s16(v.frames.length),s16(0));for(const f of v.frames)parts.push(...f.map(s16));}else parts.push(...v.map(s16));}
  for(const f of faces){parts.push(u16(f.corners.length),u16(f.flags));
    if(f.tex){parts.push(Buffer.from(f.tex+'\0','latin1'));for(const c of f.corners)parts.push(u16(c[0]),s16(c[1]),s16(c[2]));}
    else{const c=[].concat(f.colour,0,0).slice(0,3);parts.push(...c.map(u16));for(const c of f.corners)parts.push(u16(c));}}
  return scramble(Buffer.concat(parts));}
// a ROH picture: 28 bytes of text, 'ROH\0', last column, last row (the sizes less one), colours, palette, pixels
function roh(w,h,colours,px){return Buffer.concat([Buffer.from('(c) test picture, not real\x1a\0','latin1').subarray(0,28),Buffer.from('ROH\0','latin1'),
  u16(w-1),u16(h-1),u16(colours.length),Buffer.from(colours.flat()),Buffer.from(px)]);}

// models, in the game's units: a square is 172 wide, y runs down, the floor is at y=60
const H=86;
const FLOOR=model([[-H,60,-H],[H,60,-H],[H,60,H],[-H,60,H]],[{tex:'tile.raw',flags:0xAD,corners:[[0,0,0],[1,4,0],[2,4,4],[3,0,4]]}]);
const BLOCK=model([[-H,-80,-H],[H,-80,-H],[H,60,-H],[-H,60,-H],[-H,-80,H],[H,-80,H],[H,60,H],[-H,60,H]],[
  {tex:'wall.raw',flags:0x0D,corners:[[0,0,0],[1,2,0],[2,2,2],[3,0,2]]},{tex:'wall.raw',flags:0x0D,corners:[[4,0,0],[5,2,0],[6,2,2],[7,0,2]]},
  {tex:'wall.raw',flags:0x0D,corners:[[0,0,0],[4,2,0],[7,2,2],[3,0,2]]},{tex:'wall.raw',flags:0x0D,corners:[[1,0,0],[5,2,0],[6,2,2],[2,0,2]]},
  {colour:5,flags:0x40,corners:[0,1,5,4]}]);
// a door half: one wall on the -z side only, plus a moving corner and a second frame on the same corners
const DOOR=model([[-H,-80,-H],[H,-80,-H],[H,60,-H],{frames:[[-H,60,-H],[-H,50,-H]]}],[
  {tex:'wall.raw',flags:0x0D,corners:[[0,0,0],[1,2,0],[2,2,2],[3,0,2]]},{tex:'tile.raw',flags:0x0D,corners:[[0,0,0],[1,4,0],[2,4,4],[3,0,4]]},
  {tex:'tile.raw',flags:0x2D,corners:[[0,0,0]]}]);
const WATER=model([[-H,100,-H],[H,100,-H],[H,100,H],[-H,100,H]],[{tex:'tile.raw',flags:0x3C,corners:[[0,0,0],[1,4,0],[2,4,4],[3,0,4]]},{colour:[63,31,0],flags:0x04,corners:[0,1,2]}]);
const SKY=model([[-9000,-5000,-9000],[9000,-5000,-9000],[0,-5000,9000]],[{tex:'sky.raw',flags:0x09,corners:[[0,0,0],[1,2,0],[2,1,2]]}]);

// a 4 by 3 map: u16 columns, u16 rows, then squares (low byte: kind)
const W=4,Hh=3,cells=[2,2,2,2, 2,0,1,2, 3,0,0,2];
const MAD=Buffer.concat([u16(W),u16(Hh),...cells.map((k,i)=>u16(k|(i===5?0x0800:0)))]);
// kinds: model number, turn (+0x80 mark), flags. Kind 0 floor, 1 door turned once, 2 block, 3 water
const CYB=Buffer.alloc(768);[[0,0x00],[2,0x01],[1,0x80],[3,0x83]].forEach(([m,t],i)=>{CYB[3*i]=m;CYB[3*i+1]=t;});
const AIF=Buffer.concat([Buffer.from('AIF\x01','latin1'),Buffer.alloc(26),Buffer.alloc(768)]);AIF[30+15]=0xFF;AIF[30+16]=0x40|31;AIF[30+17]=0; // colour 5
const files=[['DUMMY',Buffer.alloc(0)],['T.MAD',MAD],['T.CYB',CYB],['T.DBG',Buffer.alloc(768)],['T.INF',Buffer.alloc(256)],['TPAL.AIF',AIF],
  ['FLOOR.3D',FLOOR],['BLOCK.3D',BLOCK],['DOOR.3D',DOOR],['WATER.3D',WATER],['BLUESKY.3D',SKY],['DUMMY',Buffer.alloc(0)]];
const star=R.openDat(dat(files));
const num=n=>files.findIndex(f=>f[0]===n);
const raw=R.openDat(dat([['TILE.RAW',roh(4,4,[[0,0,0],[63,32,0]],[0,1,1,0, 1,1,1,1, 0,0,1,1, 1,0,0,1])],['WALL.RAW',roh(2,2,[[10,20,30]],[0,0,0,0])],['SKY.RAW',roh(2,2,[[0,0,63]],[0,0,0,0])]]));

// ---- a pretend STAR.EXE: MZ header of 2 paragraphs, a level row, and its model list behind a far pointer ----
function exe(){const head=Buffer.alloc(32);head.write('MZ',0,'latin1');head.writeUInt16LE(2,8);
  const list=Buffer.concat([[0,'FLOOR.3D'],[1,'BLOCK.3D'],[254,'DUMMY'],[2,'DOOR.3D'],[3,'WATER.3D'],[4,'BLUESKY.3D']].map(([id,n])=>Buffer.concat([Buffer.from([id]),u16(num(n))])).concat([Buffer.from([255,0,0])]));
  const pad=Buffer.alloc(13,0xEE);                       // something before the row, so it is not at a round place
  const listAt=pad.length+18+5;                           // where the list sits, counted from the end of the header
  const row=Buffer.concat(['T.MAD','T.CYB','T.DBG','T.INF','TPAL.AIF','DUMMY'].map(n=>u16(num(n))).concat([u16(41),u16(listAt%16),u16(listAt>>4)]));
  return new Uint8Array(Buffer.concat([head,pad,row,Buffer.alloc(5),list]));}

// archive
assert.strictEqual(star.list.length,files.length);
assert(star.has('floor.3d')&&!star.has('NOPE.3D'),'names ignore capitals');
assert.strictEqual(star.get('DUMMY').length,0);
assert.strictEqual(star.get('T.MAD').length,MAD.length);
assert.throws(()=>R.openDat(new Uint8Array([200,0,1,2])),/not a Realms/);

// models
const fl=R.readModel(star.get('FLOOR.3D'));
assert.strictEqual(fl.verts.length,4);assert.deepStrictEqual(fl.verts[1].pos,[86,60,-86]);
assert.strictEqual(fl.faces[0].tex,'TILE.RAW');assert.deepStrictEqual(fl.faces[0].corners[2],{v:2,u:4,t:4});
const dr=R.readModel(star.get('DOOR.3D'));
assert.deepStrictEqual(dr.verts[3].frames,[[-86,60,-86],[-86,50,-86]],'moving corner keeps its frames');
assert.deepStrictEqual(dr.verts[3].pos,[-86,60,-86],'and stands at its first frame');
assert.strictEqual(dr.faces[2].corners.length,1,'one-corner faces (picture frames) are read');
const bl=R.readModel(star.get('BLOCK.3D'));assert.deepStrictEqual(bl.faces[4].colour,[5,0,0]);
assert.throws(()=>R.readModel(star.get('BLOCK.3D').subarray(0,30)),/cut short/);
assert.deepStrictEqual([...R.wallSides(bl)].sort(),['E','N','S','W']);assert.deepStrictEqual([...R.wallSides(dr)],['N']);
assert(R.blocking(bl)&&!R.blocking(dr)&&!R.blocking(fl),'blocks close 3+ sides');
assert(R.blocking(R.readModel(star.get('WATER.3D'))),'water below the floor blocks');

// pictures
const t=R.readTexture(raw.get('TILE.RAW'));
assert.strictEqual(t.w,4);assert.strictEqual(t.h,4);assert.strictEqual(t.lastX,3);assert.deepStrictEqual(t.colours[1],[255,129,0]);
const px=R.textureRGBA(t,true);assert.strictEqual(px[3],0,'colour 0 is clear when asked');assert.strictEqual(px[7],255);
assert.strictEqual(R.textureRGBA(t,false)[3],255);
assert.throws(()=>R.readTexture(new Uint8Array(40)),/ROH/);

// palette, map, kinds
const pal=R.readPalette(star.get('TPAL.AIF'));assert.deepStrictEqual([...pal.subarray(15,18)],[255,125,0],'6-bit colours, top bits dropped');
const m=R.readMap(star.get('T.MAD'));assert.strictEqual(m.w,4);assert.strictEqual(m.h,3);assert.strictEqual(m.cells[5],0x0800);
const k=R.readKinds(star.get('T.CYB'));assert.deepStrictEqual(k[3],{model:3,turn:3,mark:true,flags:0});assert.deepStrictEqual(k[1],{model:2,turn:1,mark:false,flags:0});

// levels from the pretend program
const levels=R.findLevels(exe(),star);
assert.strictEqual(levels.length,1);
const L=levels[0];assert.strictEqual(L.name,'T');assert.strictEqual(L.palette,'TPAL.AIF');assert(L.sky);
assert.deepStrictEqual(L.models.map(x=>x.id+':'+x.name),['0:FLOOR.3D','1:BLOCK.3D','2:DOOR.3D','3:WATER.3D','4:BLUESKY.3D'],'254 is skipped');
assert.throws(()=>R.findLevels(new Uint8Array(64),star),/DOS program/);

// building
const b=R.buildLevel(star,raw,L);
assert.strictEqual(b.w,4);assert.strictEqual(b.h,3);
assert.deepStrictEqual([...b.solid],[1,1,1,1, 1,0,2,1, 1,0,0,1],'blocks and water block (1), the shut door is 2, floors are open');
assert.strictEqual(b.movers.length,1);const mv=b.movers[0];
assert.deepStrictEqual([mv.column,mv.row,mv.name,mv.door,mv.frames],[2,1,'DOOR.3D',true,2],'the door has moving corners, so the page draws it');
const shut=mv.geometry(0).textured.get('WALL.RAW').pos,open=mv.geometry(1).textured.get('WALL.RAW').pos;
assert.strictEqual(shut.length,open.length,'every frame has the same triangles');
assert(shut.some((v,i)=>v!==open[i]),'and the moving corner moves');
assert.deepStrictEqual(b.missing,[]);
const tile=b.textured.get('TILE.RAW');
// floors on squares 5, 9, 10 (2 triangles each) + water on square 8. The door's tile face sits on the same corners as
// its wall, so it counts as a second frame of that picture and is not drawn.
assert.strictEqual(tile.pos.length/9,2*3+2);
assert.strictEqual(tile.clear0,true,'flag 0x10 (water) asks for see-through colour 0');
// the floor on column 1, row 1: x 86..258, y -60 (up is +), z 86..258 (south is +z)
const xs=[],zs=[];for(let i=0;i<6*3;i+=3){xs.push(tile.pos[i]);zs.push(tile.pos[i+2]);}
assert.strictEqual(Math.min(...xs),86);assert.strictEqual(Math.max(...xs),258);assert.strictEqual(tile.pos[1],-60);assert.strictEqual(Math.min(...zs),86);
// the door (turn 1) has its wall on the -z side, turned once: (x,z) -> (-z,x), so it ends up on the +x side
const wall=mv.geometry(0).textured.get('WALL.RAW');
const onPlane=(ax,v,ax2,lo,hi)=>{let n=0;for(let i=0;i<wall.pos.length;i+=9){const P=[0,3,6].map(k=>wall.pos.slice(i+k,i+k+3));
  if(P.every(p=>p[ax]===v&&p[ax2]>=lo&&p[ax2]<=hi))n++;}return n;};
assert.strictEqual(onPlane(0,430,2,86,258),2,'turned door wall on the east edge of its square');
assert.strictEqual(onPlane(0,258,2,86,258),0,'nothing on the door square\'s west edge');
assert.strictEqual(onPlane(2,86,0,258,430),0,'and not on its north edge, where it was before turning');
assert.strictEqual(b.hotspots.length,7,'the 0x40 face of each of the seven blocks is a click place');
assert.strictEqual(b.hotspots[0].id,5);
assert.strictEqual(b.flat.pos.length/9,1,'only the water\'s coloured face is drawn plain');
assert.deepStrictEqual(b.flat.col.slice(0,3),[1,125/255,0],'6-bit red, green, blue');
assert(b.sky&&b.sky.textured.get('SKY.RAW').pos.length===9,'the sky is kept apart');
assert(!b.textured.has('SKY.RAW'));
// start: an open square near the middle, looking down the longest open line
assert.deepStrictEqual([b.start.x,b.start.z],[172,172]);
assert.strictEqual(b.start.angle,Math.PI,'looks south: the first of the longest open lines');

// moving pictures, a face's back, and a decal: a model with frames FIRE1..3, a back face, and moss on a wall
const FX=model([[-H,-80,0],[H,-80,0],[H,60,0],[-H,60,0]],[
  {tex:'fire1.raw',flags:0x0D,corners:[[0,0,0],[1,2,0],[2,2,2],[3,0,2]]},{tex:'fire2.raw',flags:0x0D,corners:[[0]] },{tex:'fire3.raw',flags:0x0D,corners:[[0]]},
  {tex:'wall.raw',flags:0x0D,corners:[[3,0,2],[2,2,2],[1,2,0],[0,0,0]]},{tex:'moss.raw',flags:0x0D,corners:[[3,0,2],[2,2,2],[1,2,0],[0,0,0]]}]);
assert(R.sameTurn([1,2,3,4],[3,4,1,2])&&!R.sameTurn([1,2,3,4],[4,3,2,1]));
const star2=R.openDat(dat([['DUMMY',Buffer.alloc(0)],['T.MAD',Buffer.concat([u16(1),u16(1),u16(0)])],['T.CYB',Buffer.alloc(768)],['T.INF',(()=>{const b=Buffer.alloc(512,0);b.writeUInt16LE(0,0);b.writeUInt16LE(0,2);b.write('Temple of Test',4,'latin1');b.writeUInt16LE(0xFFFF,256);b.writeUInt16LE(0xFFFF,258);return b;})()],['FX.3D',FX]]));
const pic=c=>roh(2,2,[c],[0,0,0,0]);
const raw2=R.openDat(dat([['FIRE1.RAW',pic([63,0,0])],['FIRE2.RAW',pic([63,63,0])],['FIRE3.RAW',pic([63,32,0])],['WALL.RAW',pic([9,9,9])],['MOSS.RAW',pic([0,40,0])]]));
const b2=R.buildLevel(star2,raw2,{map:'T.MAD',kinds:'T.CYB',info:'T.INF',palette:null,models:[{id:0,file:star2.entry('FX.3D').index,name:'FX.3D'}]});
assert.deepStrictEqual([...b2.flicker.keys()],['FIRE1.RAW|FIRE2.RAW|FIRE3.RAW'],'one-corner faces after a face are its frames');
assert.strictEqual(b2.flicker.get('FIRE1.RAW|FIRE2.RAW|FIRE3.RAW').uv.length,3);
assert.deepStrictEqual([...b2.textured.keys()].sort(),['MOSS.RAW#front#over','WALL.RAW#front'],'the back is one-sided, the moss lies over the wall');
assert.deepStrictEqual(b2.places,[{x:0,y:0,name:'Temple of Test'}],'places from the .INF; unused rows skipped');

// ways between levels: stairs down on one level pair with stairs up on another of the same dungeon
const STDOWN=model([[-H,60,-H],[H,180,-H],[H,180,H]],[{colour:[1,1,1],flags:0x04,corners:[0,1,2]}]),STUP=model([[-H,60,-H],[H,-180,-H],[H,-180,H]],[{colour:[1,1,1],flags:0x04,corners:[0,1,2]}]);
const mad=(w,h,set)=>Buffer.concat([u16(w),u16(h),...Array.from({length:w*h},(_,i)=>u16(set[i]||0))]);
const cyb=Buffer.alloc(768);cyb[3]=1;cyb[6]=2;cyb[9]=3;   // kind 0 floor (model 0), 1 down stairs, 2 up stairs, 3 a hole
const HOLE=model([[-H,200,-H],[H,200,-H],[H,200,H]],[{colour:[1,1,1],flags:0x04,corners:[0,1,2]}]);
const star3=R.openDat(dat([['DUMMY',Buffer.alloc(0)],['DUN1.MAD',mad(5,5,{6:1,18:1,12:3})],['DUN2.MAD',mad(5,5,{7:2,13:1})],['DUN3.MAD',mad(5,5,{13:2})],['TOWN1.MAD',mad(5,5,{7:2})],
  ['DUN1.CYB',cyb],['DUN2.CYB',cyb],['DUN3.CYB',cyb],['TOWN.CYB',cyb],['FLOOR.3D',FLOOR],['STAIRD.3D',STDOWN],['STAIRU.3D',STUP],['HOLE.3D',HOLE]]));
const ms=['FLOOR.3D','STAIRD.3D','STAIRU.3D','HOLE.3D'].map((n,id)=>({id,file:star3.entry(n).index,name:n}));
const lv=[['DUN1.MAD','DUN1.CYB'],['DUN2.MAD','DUN2.CYB'],['DUN3.MAD','DUN3.CYB'],['TOWN1.MAD','TOWN.CYB']].map(([map,kinds])=>({map,kinds,models:ms,name:map}));
assert.strictEqual(R.linkKind('F1STAIRS.3D'),'stairs');assert.strictEqual(R.linkKind('K4PIT.3D'),'hole');assert.strictEqual(R.linkKind('TRAVEL.3D'),'out');assert.strictEqual(R.linkKind('FLOOR.3D'),null);
R.linkLevels(star3,lv);
const at=(l,c,r)=>lv[l].links.find(x=>x.column===c&&x.row===r);
assert.deepStrictEqual([lv[0].group,lv[1].group,lv[3].group],['DUN','DUN','TOWN']);
assert.deepStrictEqual(at(0,1,1).to,{level:1,column:2,row:1,guess:false},'down at (1,1) meets up at (2,1), next to it');
assert.deepStrictEqual(at(1,2,1).to,{level:0,column:1,row:1,guess:false},'and back');
assert.deepStrictEqual(at(1,3,2).to,{level:2,column:3,row:2,guess:false},'level 2 down to level 3 on the same square');
assert.strictEqual(at(0,3,3).to,null,'a second down stair with no partner leads nowhere yet');
assert.deepStrictEqual(at(0,2,2).to,{level:1,column:2,row:2,fall:true},'a hole drops to the level the stairs go down to');
assert.strictEqual(at(3,2,1).to,null,'a town is its own group, so its stairs do not join the dungeon');
// ---- heroes and rule tables (roa2chars.js), with a made-up hero and made-up tables ----
const C=require('../roa2/roa2chars.js');
{
  const h=Buffer.alloc(C.HERO_SIZE);h.write('DSA VERSION',0,'latin1');h.write('Testa',0x12,'latin1');
  h[0x33]=9;h[0x34]=1;h[0x35]=170;h.writeUInt16LE(2000,0x36);h[0x38]=2;h[0x39]=3;h.writeUInt32LE(15000,0x3a);h.writeUInt32LE(1234,0x3e);
  for(let i=0;i<14;i++){h[0x46+3*i]=8+i%7;h[0x47+3*i]=8+i%7;}
  h.writeUInt16LE(30,0x70);h.writeUInt16LE(21,0x72);h.writeUInt16LE(40,0x74);h.writeUInt16LE(40,0x76);
  h[0x7a]=9;h[0x81]=7;h[0x11a]=2;h[0x11a+51]=0xFD;h[0x150]=5;h[0x150+84]=0xF6;h[0x1a6]=4;
  h.writeUInt16LE(1,0x1a8+3*27);h.writeUInt16LE(2,0x1a8+3*27+6);h.writeUInt16LE(2,0x1a8+22*27);
  const two=Buffer.concat([h,h]);const hs=C.readHeroes(new Uint8Array(two));
  assert.strictEqual(hs.length,2,'a hero file holds records back to back');
  const x=hs[0];
  assert.strictEqual(x.name,'Testa');assert.strictEqual(x.class,9);assert.ok(x.female);
  assert.deepStrictEqual([x.height,x.weight,x.god,x.level,x.experience,x.money],[170,2000,2,3,15000,1234]);
  assert.deepStrictEqual(x.attributes.courage,{now:8,normal:8,change:0});assert.strictEqual(x.attributes.violent_temper.now,14);
  assert.deepStrictEqual([x.lifeMax,x.life,x.astralMax,x.astral],[30,21,40,40]);
  assert.deepStrictEqual([x.attack[0],x.parry[0]],[9,7]);
  assert.deepStrictEqual([x.skills[0],x.skills[51],x.spells[0],x.spells[84],x.school],[2,-3,5,-10,4]);
  assert.deepStrictEqual(x.items,[{slot:3,item:1,extra:2},{slot:22,item:2,extra:0}]);
  assert.throws(()=>C.readHero(new Uint8Array(C.HERO_SIZE)),/not a Star Trail hero/);

  // GLOBLTXT.LTX: 231 strings; gods from 5, classes from 51 (male) and 63 (female), skills from 75, groups from 127,
  // spells from 134, spell groups from 219.
  const g=[];for(let i=0;i<231;i++)g.push('t'+i);g[5]='Praios';g[6]='Rondra';g[59]='Magician';g[71]='Magicienne';g[75]='Unarmed';g[127]='Combat';
  g[134]='Destructibo';g[219]='Antimagic';
  const sk=Buffer.alloc(13*52);sk[9*52]=1;const sp=Buffer.alloc(6*86);sp[2*86+1]=0xFE;
  const it=Buffer.alloc(3*14);it.writeUInt16LE(2,14+2);it[14+4]=3;it.writeUInt16LE(80,14+6);it.writeUInt16LE(85,14+8);it[14+10]=10;it[14+11]=19;
  const star=R.openDat(dat([['GLOBLTXT.LTX',Buffer.from(g.join('\0')+'\0','latin1')],['SKBVALS.DAT',sk],['SPBVALS.DAT',sp],['ITEMS.DAT',it],
    ['ITEMS.LTX',Buffer.from('empty hand..s\0sword..s\0kni.fe.ves\0','latin1')],['MONNAMES.LTX',Buffer.from(' \0Ogre..s.\0','latin1')]]));
  const rules=C.readRules(star);
  assert.strictEqual(rules.classes.length,12);assert.strictEqual(rules.classes[8].name,'Magician');
  assert.strictEqual(rules.classes[8].skills.Unarmed,1,'skill starting values: a row of 52 per class, after an empty row');
  assert.strictEqual(rules.classes[8].spells.Destructibo,-2,'spell starting values: a row of 86 per magic class, from the warlock');
  assert.ok(!rules.classes[0].spells,'only the six magic classes have spell values');
  assert.strictEqual(rules.skills[0].group,'Combat');assert.strictEqual(rules.spells[0].group,'Antimagic');
  assert.deepStrictEqual(rules.items[0],{id:1,name:'sword',plural:'swords',type:2,group:3,row:0,weight:80,price:850,common:19,magic:false});
  assert.deepStrictEqual(C.forms('kni.fe.ves'),{one:'knife',many:'knives'});
  assert.deepStrictEqual(rules.monsters,[{id:1,name:'Ogre'}]);
  const d=C.describeHero(x,rules);
  assert.strictEqual(d.class,'Magicienne');assert.strictEqual(d.god,'Rondra');assert.strictEqual(d.money,'12D 3S 4B');
  assert.deepStrictEqual(d.items,['sword','knife']);
  const y=C.rulesYAML(rules,[x]);
  assert.ok(/\nheroes:\n  - name: Testa\n    class: Magicienne\n/.test(y),'YAML lists the heroes');
  assert.ok(/\n  - id: 1\n    name: sword\n    plural: swords\n/.test(y),'YAML lists the items');
  assert.ok(/money: 12D 3S 4B/.test(y)&&/life: 21\/30/.test(y));
  assert.strictEqual(C.toYAML({a:'yes',b:'1.5',c:[1,2]}),'\na: "yes"\nb: "1.5"\nc: [1, 2]','words YAML would misread are quoted');
}
// ---- monsters, weapons, armour and fights (roa2combat.js) ----
const F=require('../roa2/roa2combat.js');
{
  const mon=Buffer.alloc(3*48),o=48;          // row 0 unused, row 1 a made-up monster, row 2 an empty one
  mon[o+1]=7;mon[o+2]=2;mon[o+3]=1;mon[o+4]=4;mon[o+5]=0x11;mon[o+18]=5;mon[o+19]=0x31;mon[o+22]=0xE4;mon[o+23]=0x41;
  mon[o+24]=8;mon[o+25]=1;mon[o+26]=9;mon[o+27]=5;mon[o+28]=2;mon[o+29]=0x11;mon[o+32]=8;mon[o+35]=1;mon[o+36]=3;
  mon.writeUInt16LE(10,o+38);mon[o+40]=4;mon[o+41]=0x11;mon[o+47]=2;
  const star=R.openDat(dat([['MONSTER.DAT',mon]]));const ms=F.readMonsters(star,[null,'Orc','Nobody']);
  assert.strictEqual(ms.length,2);const m=ms[0];
  assert.deepStrictEqual([m.name,m.armour,m.attack,m.parry,m.attacks,m.level,m.move,m.experience],['Orc',2,9,5,1,1,8,8]);
  assert.strictEqual(F.diceText(m.life),'3d6+5');assert.strictEqual(F.diceText(m.damage),'1d6+2');
  assert.strictEqual(F.diceText(m.magic_resistance),'4d6-28');assert.strictEqual(F.diceText(m.attributes.courage),'1d6+4');
  assert.deepStrictEqual(m.missile,{shots:10,damage:{count:1,sides:6,code:1,plus:4}});
  assert.strictEqual(F.describeMonster(m).damage,'1d6+2');
  assert.strictEqual(F.roll(F.dice(5,0x31),()=>0),8,'lowest roll of 3d6+5');assert.strictEqual(F.roll(F.dice(5,0x31),()=>0.999),23);

  // a pretend STAR.EXE: junk, the weapon table (sword, cudgel), a row of FF, then armour rows
  const exe=Buffer.concat([Buffer.alloc(33,7),Buffer.from([1,4,14,2,0xff,0,0,2, 1,1,14,6,0xff,0xff,0xfd,1, 0xff,0xff,0xff,0xff,0xff,0xff,0xff,0xff, 3,3, 5,4])]);
  const items=[{id:1,name:'sword',type:2,group:3,row:0},{id:2,name:'cudgel',type:2,group:1,row:1},{id:3,name:'leather harness',type:1,group:10,row:0},
    {id:4,name:'scale armor',type:1,group:10,row:1}];
  const arms=F.readArms(new Uint8Array(exe),items);
  assert.strictEqual(arms.weapon_table_at,33);assert.strictEqual(arms.weapons.length,2);
  assert.deepStrictEqual(arms.weapons[1],{damage:{count:1,sides:6,code:1,plus:1},strength_over:14,breakage:6,missile_row:-1,attack:-1,parry:-3,picture:1});
  assert.deepStrictEqual(arms.armour,[{armour:3,hindrance:3},{armour:5,hindrance:4}]);
  assert.throws(()=>F.readArms(new Uint8Array(40),items),/weapon table was not found/);

  // a hero with a sword in hand and scale armour: AT 12-0-2 = 10, PA 10-0-2 = 8, damage 1d6+4 plus 2 for strength 16 over 14
  const hero={name:'Testa',life:30,lifeMax:30,attack:[0,0,0,12,0,0,0],parry:[0,0,0,10,0,0,0],skills:[0,0,0,5,0,0,0],
    attributes:{strength:{now:16}},items:[{slot:3,item:1},{slot:10,item:4},{slot:17,item:3}]};
  const ctx={items,weapons:arms.weapons,armour:arms.armour,rules:F.DEFAULT_RULES};
  const h=F.heroFighter(hero,ctx);
  assert.deepStrictEqual([h.attack,h.parry,h.armour,h.hindrance,F.diceText(h.damage),h.weapon],[10,8,5,4,'1d6+6','sword'],'armour in the backpack does not count');
  const bare=F.heroFighter({...hero,items:[]},{...ctx,standInWeapon:true});assert.strictEqual(bare.weapon,'sword (lab stand-in)');
  const fast=F.heroFighter(hero,{...ctx,rules:{...F.DEFAULT_RULES,attack_bonus:3,parry_bonus:-4}});
  assert.deepStrictEqual([fast.attack,fast.parry],[13,4],'a different rule set only changes numbers');

  // fights replay the same with the same seed, and someone wins
  const mk=r=>[F.monsterFighter(m,F.DEFAULT_RULES,r,1),F.monsterFighter(m,F.DEFAULT_RULES,r,2)];
  const a=F.fight([h],mk(F.seeded(9)),{rng:F.seeded(4)}),b=F.fight([h],mk(F.seeded(9)),{rng:F.seeded(4)});
  assert.deepStrictEqual(a,b,'same seed, same fight');assert.ok(a.winner==='party'||a.winner==='monsters');
  assert.strictEqual(a.stats.swings,a.stats.missed+a.stats.parried+a.stats.hits);
  // a sure thing: AT 19 against PA 0, 1 life left above the knock-out line
  const weak=[{name:'Rat',side:'monsters',life:6,lifeMax:6,armour:0,attack:0,parry:0,attacks:1,damage:F.dice(1,0)}];
  const sure=F.fight([{...h,attack:19}],weak,{rng:()=>0.5});
  assert.deepStrictEqual([sure.winner,sure.rounds,sure.stats.hits],['party',1,1]);
  const t=F.trial(()=>[h],mk,{times:20,seed:3});assert.strictEqual(t.times,20);assert.ok(Math.abs(t.party_wins+t.monster_wins-1)<1e-9);
  const parts=F.combatYAMLParts(items,arms,[m]);
  assert.deepStrictEqual(parts.weapons[0],{item:1,name:'sword',skill:3,damage:'1d6+4',strength_over:14,breakage:2,attack:0,parry:0});
  assert.strictEqual(parts.combat_rules.name,'original');assert.strictEqual(parts.monsters[0].life,'3d6+5');
}
// ---- battles (roa2battle.js): unpacking, pictures, battlefields, a battle on the grid ----
const B=require('../roa2/roa2battle.js');
const SP=require('../roa2/roa2spells.js');
{
  // A tiny packer for the tests: bits in reading order -> 32-bit words from the end, lowest bit first.
  function pack(bitsInOrder,size,eff=[9,10,12,13]){
    const words=Math.ceil(bitsInOrder.length/32)||1,body=Buffer.alloc(words*4);
    bitsInOrder.forEach((v,i)=>{const w=words-1-(i>>5),bit=i&31;if(v){const o=w*4,cur=body.readUInt32BE(o);body.writeUInt32BE((cur|(1<<bit))>>>0,o);}});
    return new Uint8Array(Buffer.concat([Buffer.from(eff),body,Buffer.from([size>>16&255,size>>8&255,size&255,0])]));}
  const num=(v,k)=>Array.from({length:k},(_,i)=>(v>>(k-1-i))&1);
  const literals=bytes=>{const n=bytes.length;const out=[0];let c=n-1;while(c>=3){out.push(1,1);c-=3;}out.push(...num(c,2));
    for(let i=n-1;i>=0;i--)out.push(...num(bytes[i],8));return out;};
  assert.deepStrictEqual([...B.unpack(pack(literals([1,2,3,4,5]),5))],[1,2,3,4,5],'a run of plain bytes');
  // "abcabc": plain c, b, a (read from the end), then a copy of 3 bytes from 3 further on (kind 1: offset in 10 bits = 2)
  assert.strictEqual(Buffer.from(B.unpack(pack([...literals([97,98,99]),...num(1,2),...num(2,10)],6))).toString(),'abcabc');
  assert.throws(()=>B.unpack(new Uint8Array(4)),/too short/);
  assert.deepStrictEqual([...B.unrun(new Uint8Array([0xfd,7,1,9,8]),6)],[7,7,7,7,9,8],'byte runs: 253 repeats 4 times, 1 copies 2');

  const px=[0,1,2,0,3,4];const packed=pack(literals(px),6);
  // AIF, kind 3: header, u32 packed length minus 4, packed data, palette
  const aifHead=Buffer.alloc(30);aifHead.write('AIF',0,'latin1');aifHead[3]=1;aifHead.writeUInt16LE(3,4);aifHead.writeUInt16LE(3,6);aifHead.writeUInt16LE(2,8);
  const len=Buffer.alloc(4);len.writeUInt32LE(packed.length-4);const apal=Buffer.alloc(768,255);apal[3]=63;apal[4]=0;apal[5]=0;
  const aif=B.readAIF(new Uint8Array(Buffer.concat([aifHead,len,packed,apal])));
  assert.deepStrictEqual([aif.w,aif.h,[...aif.pixels]],[3,2,px]);assert.deepStrictEqual([...aif.palette.slice(3,6)],[255,0,0]);
  assert.strictEqual(aif.palette[6],255,'255 means not set');
  // ACE: two sequences, the first with one packed frame and one byte-run frame
  const frame=(w,h,kind,data,x=1,y=2)=>{const f=Buffer.alloc(14);f.writeUInt32LE(data.length,0);f.writeInt16LE(x,4);f.writeInt16LE(y,6);f.writeUInt16LE(w,8);f.writeUInt16LE(h,10);f[12]=kind;return Buffer.concat([f,data]);};
  const f1=frame(3,2,0x32,Buffer.concat([Buffer.from([0,0,0,0]),packed])),f2=frame(2,1,2,Buffer.from([0xff,5]));
  const aceHead=Buffer.alloc(8+32);aceHead.write('ACE',0,'latin1');aceHead[4]=1;aceHead[6]=2;aceHead.writeUInt32LE(40,24);
  aceHead.writeUInt32LE(40,8);aceHead.writeUInt16LE(9,12);aceHead.writeUInt16LE(20,14);aceHead.writeUInt16LE(30,16);aceHead.writeInt16LE(-8,18);aceHead.writeInt16LE(-25,20);aceHead[22]=2;
  const ace=B.readACE(new Uint8Array(Buffer.concat([aceHead,f1,f2,Buffer.alloc(768)])));
  const sq=ace.sequences[0];assert.deepStrictEqual([sq.id,sq.w,sq.h,sq.x,sq.y,sq.frames.length],[9,20,30,-8,-25,2]);
  assert.deepStrictEqual([...sq.frames[0].pixels],px);assert.deepStrictEqual([...sq.frames[1].pixels],[5,5]);
  // a file with one film has no table: width, height, frame count, then the frames
  const one=Buffer.alloc(14);one.write('ACE',0,'latin1');one[4]=1;one[6]=1;one[7]=3;one.writeUInt16LE(196,8);one.writeUInt16LE(96,10);one[12]=2;
  const film=B.readACE(new Uint8Array(Buffer.concat([one,f1,f2,Buffer.alloc(768)]))),fq=film.sequences[0];
  assert.deepStrictEqual([film.sequences.length,film.speed,fq.w,fq.h,fq.frames.length,fq.frames[1].x,[...fq.frames[1].pixels]],[1,3,196,96,2,1,[5,5]]);
  // facings: 0 down-right, 1 down-left, 2 up-left, 3 up-right on the screen (columns run down-right, rows up-right)
  assert.deepStrictEqual([B.faceOf(1,0),B.faceOf(0,-1),B.faceOf(-1,0),B.faceOf(0,1)],[0,1,2,3]);
  B.FACE.forEach(([c,r],f)=>assert.strictEqual(B.faceOf(c,r),f));
  // which film a fighter shows: standing 1 3 5 7, a hero's swing and parry by the weapon, monsters always 71 and 111
  {const set=[1,2,3,4,5,6,7,8,9,14,16,18,20,22,24,26,28,30,32,34,36,38,39,55,63,69,71,73,75,77,79,95,103,109,111,113,115,117,119,143,179,185,195,197].map(id=>({id}));
   const h=(swing,farSwing)=>({monster:null,swing,farSwing}),id=(...a)=>{const q=B.pose(set,...a);return q&&q.id;};
   assert.deepStrictEqual([0,1,2,3].map(f=>id(h(2),'stand',f)),[1,3,5,7]);assert.strictEqual(id(h(0,4),'stand',3),185,'a bow in hand');
   assert.deepStrictEqual([id(h(3),'swing',3),id(h(3),'parry',3),id(h(2),'swing',0),id(h(1),'parry',0),id(h(0),'swing',1)],[69,109,39,95,73],'axe, sword, staff, knife');
   assert.deepStrictEqual([id({monster:5,swing:3},'swing',2),id({monster:5},'parry',2)],[75,115]);
   assert.deepStrictEqual([id(h(0),'walk',1),id(h(0),'step',1),id(h(0),'turn',3),id(h(0),'fall'),id(h(0),'lie'),id(h(0),'magic',1)],[24,16,8,38,9,32]);
   assert.strictEqual(id({monster:5,status:{kind:'petrified'}},'stand',2),197);assert.strictEqual(id(h(5,5),'shot',0),143,'no throwing film: the bow\'s');}
  // a path in the original's films: two squares at a time where it runs straight, single steps round corners
  assert.deepStrictEqual(B.strides([[13,8],[13,7],[13,6],[13,5],[12,5],[11,5]]),[[0,2,1],[2,1,1],[3,2,2]]);assert.deepStrictEqual(B.strides([[1,1]]),[]);
  // where the battlefield's objects stand: found in the program by the pairs of pictures 73 to 76
  {const exe=Buffer.alloc(2000),at=700;for(let k=0;k<128;k++){exe.writeInt16LE(k===86?0:-k,at+4*k);exe.writeInt16LE(k+1,at+4*k+2);}[[3,5],[0,5],[-2,5],[0,4]].forEach(([x,y],k)=>{exe.writeInt16LE(x,at+4*(73+k));exe.writeInt16LE(y,at+4*(73+k)+2);});
   const o=B.objectOffsets(new Uint8Array(exe));assert.strictEqual(o.length,128);assert.deepStrictEqual([o[0],o[10],o[75],o[86]],[[0,1],[-10,11],[-2,5],[0,87]]);assert.strictEqual(B.objectOffsets(new Uint8Array(900)),null);assert.strictEqual(B.objectOffsets(null),null);}
  // NVF kind 3: count, sizes, pictures, colour count, palette
  const nvf=Buffer.alloc(3+8);nvf[0]=3;nvf.writeUInt16LE(1,1);nvf.writeUInt16LE(3,3);nvf.writeUInt16LE(2,5);nvf.writeUInt32LE(packed.length+4,7);
  const nv=B.readNVF(new Uint8Array(Buffer.concat([nvf,Buffer.alloc(4),packed,Buffer.from([0,1]),Buffer.alloc(768)])));
  assert.deepStrictEqual([nv.pictures.length,[...nv.pictures[0].pixels]],[1,px]);

  // a battlefield: all open but one object at (3,1) and the far corner off the field
  const field=Buffer.alloc(621);field.write('TESTFIELD',0,'latin1');field[20]=2;field[21+1*25+3]=52;field[21+23*25+24]=0xfe;
  const sl=Buffer.concat([Buffer.from([1,0]),field]);
  const fight=Buffer.alloc(216);fight.write('FSTTEST',0,'latin1');fight.writeUInt16LE(1,20);
  fight.set([7,2,1,3,0],22);fight.set([7,9,9,0,2],27);fight.set([1,1,1,0],122);fight.set([0,0,2,0],126);
  fight.writeUInt16LE(3,150);fight.writeUInt16LE(17,212);
  const star=R.openDat(dat([['SCENARIO.LST',sl],['FIGHT.LST',Buffer.concat([Buffer.from([1,0]),fight])]]));
  const fields=B.readScenarios(star),fights=B.readFights(star);
  assert.deepStrictEqual([fields[0].name,fields[0].background,fields[0].cells[28]],['TESTFIELD',2,52]);
  const fi=fights[0];assert.strictEqual(fi.scenario,0,'battlefields count from 1 in the battle list');
  assert.deepStrictEqual(fi.monsters,[{monster:7,column:2,row:1,facing:3,round:0},{monster:7,column:9,row:9,facing:0,round:2}]);
  assert.deepStrictEqual(fi.heroes.slice(0,2),[{column:1,row:1,facing:1,round:0},{column:0,row:0,facing:2,round:0}]);
  assert.deepStrictEqual([fi.items,fi.money.silver],[[3],17]);
  assert.deepStrictEqual(B.screenOf(0,0),{x:10,y:116});assert.deepStrictEqual(B.screenOf(1,0),{x:20,y:121});assert.deepStrictEqual(B.screenOf(0,1),{x:20,y:111});

  // the battle: hero at (1,1) next to a rat at (2,1); a second rat joins in round 2
  const rat={id:7,name:'Rat',picture:30,armour:0,attacks:1,attack:0,parry:0,move:3,life:F.dice(6,0),damage:F.dice(1,0),damage2:F.dice(0,0)};
  const defs=[];defs[6]=rat;
  const hero={name:'Testa',side:'party',life:30,lifeMax:30,armour:0,attack:19,parry:0,attacks:1,damage:F.dice(1,0x11),figure:4};
  const b=B.startBattle(fi,fields[0],[hero,{...hero,name:'Second'}],defs,{fight:F,rng:()=>0.01});
  assert.strictEqual(b.units.length,3,'the late rat waits');assert.strictEqual(b.waiting.length,1);
  const h=b.units[0];
  // moving: 8 steps along the grid lines, not onto the object at (3,1) or through the rat
  const reach=B.reach(b,h);assert.ok(!reach.has(1*25+3),'objects block');assert.ok(!reach.has(1*25+2),'people block');assert.ok(reach.has(9*25+1));
  assert.strictEqual(B.attack(b,h,b.units[2]),'critical');assert.strictEqual(b.units[2].life,3,'a 1 is a critical hit: 1d6+1 rolled low is 2, and 1 of d10 on top');
  assert.strictEqual(B.attack(b,h,b.units[2]),null,'one action per turn');
  assert.strictEqual(b.over,null,'the late rat still counts');
  B.endTurn(b,true);assert.strictEqual(b.round,2);assert.strictEqual(b.waiting.length,0,'the second rat joined in round 2');
  let guard=0;while(!b.over&&guard++<50)B.endTurn(b,true);assert.strictEqual(b.over,'party');
  // the program's blow, with the dice laid out (each number is what the die shows, and of how many sides)
  {const play=(dice,o={})=>{const q=dice.slice(),rng=()=>{if(!q.length)throw new Error('one roll too many');const [v,n]=q.shift();return (v-.5)/n;};let live=()=>.5;
      const foe={...rat,life:F.dice(30,0),attack:10,parry:o.pa==null?8:o.pa,armour:o.armour||0,damage:F.dice(2,0x11),magical:!!o.magical},d=[];d[6]=foe;const its=[{slot:3,item:1,...(o.wear?{wear:o.wear}:{})}];
      const b=B.startBattle({...fi,monsters:fi.monsters.slice(0,1)},fields[0],[{...hero,life:20,attack:o.at==null?8:o.at,parry:5,damage:F.dice(3,0x11),breakage:3,bare:{attack:-3,parry:-2},swing:3,items:its,...(o.hero||{})}],d,{fight:F,rules:o.rules,rng:()=>live()});
      const h=b.units[0],m=b.units.find(u=>u.side==='monsters');h.column=1;h.row=1;m.column=2;m.row=1;b.acted=new Set();b.mp=new Map();b.round=o.round||1;b.pressed=new Set(o.pressed?[m.id]:[]);if(o.quick)b.quick=true;live=rng;const res=B.attack(b,h,m);assert.strictEqual(q.length,0,'every die laid out was rolled');
      return {res,h,m,b,notes:b.ev.find(e=>e.k==='blow').dice.notes.map(n=>n.t+(n.dmg?' '+n.dmg:'')).join(', ')};};
    let x=play([[12,20],[9,20],[4,6]]);assert.deepStrictEqual([x.res,30-x.m.life],['hit',7],'attack 8 is 12 for a hero; 9 is over the parry of 8');assert.strictEqual(play([[13,20]]).res,'miss');
    x=play([[12,20],[8,20]]);assert.deepStrictEqual([x.res,x.notes],['parry','parry']);
    x=play([[1,20],[9,20],[4,6],[6,10]],{armour:5});assert.deepStrictEqual([x.res,30-x.m.life],['critical',13],'through the armour, d10 on top');assert.strictEqual(play([[2,20],[9,20],[4,6]],{armour:5}).res,'hit');assert.strictEqual(play([[2,20],[9,20],[4,6],[6,10]],{armour:5,round:3}).res,'critical','likelier every other round');
    x=play([[14,20],[4,6]],{pressed:true});assert.deepStrictEqual([x.res,30-x.m.life],['hit',7],'struck at already: +2, and no parry');
    assert.strictEqual(play([[20,20],[3,20]]).res,'miss','a 20 not confirmed only misses (12 - 9 = 3)');
    x=play([[20,20],[4,20],[1,11]]);assert.deepStrictEqual([x.res,x.notes,x.h.broken,x.h.attack,F.diceText(x.h.damage),x.h.items[0].broken],['fumble','fumble, break',true,5,'1d6',true]);
    x=play([[20,20],[4,20],[2,11],[10,20],[5,6]]);assert.deepStrictEqual([x.notes,x.h.life],['fumble, wound 7',13],'3 to 8: the foe strikes back');x=play([[20,20],[4,20],[7,11],[11,20]]);assert.strictEqual(x.h.life,20);
    x=play([[20,20],[4,20],[8,11],[5,6]]);assert.deepStrictEqual([x.notes,x.h.life],['fumble, self 5',15],'9 to 11: hurt by the own weapon');assert.strictEqual(play([[20,20],[4,20],[11,11]]).notes,'fumble','12: nothing more');
    x=play([[5,20],[20,20],[2,20],[8,11],[6,6],[1,6]]);assert.deepStrictEqual([x.res,x.notes,x.m.life],['hit','parry fumble, self 6, wound 4',20],'a fumbled parry, and the blow lands too');
    x=play([[8,20],[8,20],[12,12]],{wear:4});assert.deepStrictEqual([x.notes,x.h.broken],['parry, break',true],'12 + 4 is over 15');x=play([[8,20],[8,20]]);assert.strictEqual(x.h.items[0].wear,4,'worn a little');
    x=play([[12,20],[9,20],[4,6]],{magical:true});assert.deepStrictEqual([x.notes,x.m.life],['nothing',30]);x=play([[12,20],[9,20],[1,6]],{magical:true,hero:{magicWeapon:true}});assert.strictEqual(x.m.life,26);
    x=play([[14,20],[9,20],[1,6]],{quick:true});assert.strictEqual(x.m.life,22,'the computer combat window: +2, and twice as deep');
    x=play([[20,20],[8,20],[8,11],[2,6]],{rules:F.RULE_PRESETS.rabblings,at:9});assert.deepStrictEqual([x.res,x.notes],['fumble','fumble, self 2'],'fumbles are in the Rabblings rules too');
    // Guardian, Exposami, Witch's Knot
    {const SP=require('../roa2/roa2spells.js'),sp=(id,cost)=>({id,name:'s'+id,cost,when:1,test:['courage','courage','courage'],resisted:false});const go=(o,id,cost,opts)=>{const y=play([[13,20]],o),c=y.h;c.astral=30;c.level=2;c.attributes={courage:{now:18}};c.spells=Array(86).fill(18);y.b.rng=()=>.3;y.b.acted=new Set();return {y,c,r:SP.cast(y.b,c,sp(id,cost),c,opts||{})};};
      for(const ours of [false,true]){const {y,c,r}=go(ours?{rules:F.RULE_PRESETS.rabblings,at:7}:{},3,-1,{power:4});assert.strictEqual(r,'ok');assert.deepStrictEqual([c.astral,c.shield],[26,6]);const l=c.life;y.m.attack=19;y.b.acted=new Set();y.b.round=9;c.parry=0;c.armour=0;y.b.parried=new Map();y.b.rng=()=>.45;const res=B.attack(y.b,y.m,c);assert.strictEqual(res,'hit');assert.strictEqual(l-c.life>0,!ours,'soaked up only under the Rabblings rules');}
      const x=go({},41,5);x.y.b.waiting=[{name:'Rat'},{name:'Rat'}];assert.strictEqual(x.r,'ok');assert.ok(/nobody else/.test(x.y.b.log.map(l=>l.join(' ')).join()));assert.deepStrictEqual([x.c.astral,go({},48,4).c.astral],[25,26]);}
    {const y=play([[13,20]]);y.b.dice=null;y.b.breakWeapon(y.h);assert.strictEqual(y.h.broken,true,'a spell may break a weapon before the first blow');}
    // the chance shown is the chance there is: counted over many blows, under both sets of rules
    for(const rules of [F.RULE_PRESETS.original,F.RULE_PRESETS.rabblings])for(const [at,pa] of [[12,14],[8,10],[4,8],[14,20],[17,21]]){const y=play([[13,20]]),b=y.b,rng=F.seeded(9);b.rules=rules;b.rng=rng;b.S=null;Object.assign(y.h,{attack:at,armour:0,items:[],breakage:-99});Object.assign(y.m,{parry:pa,armour:0,breakage:-99,items:[]});let hurt=0,said=0;const N=6000;
      for(let i=0;i<N;i++){y.m.life=1e6;y.h.life=1e6;b.acted=new Set();b.pressed=new Set();b.parried=new Map();b.mp=new Map();b.round=1;b.over=null;y.h.column=1;y.m.column=2;if(!i)said=B.chance(b,y.h,y.m);const r=B.attack(b,y.h,y.m);if(['hit','critical','power','glance'].includes(r))hurt++;}
      assert.ok(Math.abs(hurt/N-said)<.025,rules.name+' '+at+'/'+pa+': said '+said.toFixed(3)+', was '+(hurt/N).toFixed(3));}}
  assert.strictEqual(B.heroFigure(3,true),5,'a she-warrior uses the sixth figure set');assert.strictEqual(B.heroFigure(12,false),18,'elves share one');
}
// ---- bows, thrown weapons and loot ----
{
  // range table: 8-byte rows just before the weapon table's own FF row
  const exe=Buffer.concat([Buffer.alloc(9,7),Buffer.from([1,0,0,0xff,0x9d,0x9d,0x9d,6, 2,2,1,0,0,0xff,0xfe,4, 0xff,0xff,0xff,0xff,0xff,0xff,0xff,0xff]),
    Buffer.from([1,4,14,2,0xff,0,0,2, 1,1,14,6,0xff,0xff,0xfd,1, 1,4,99,0,1,0,0,4, 0xff,0xff,0xff,0xff,0xff,0xff,0xff,0xff, 3,3])]);
  const items=[{id:1,name:'sword',type:2,group:3,row:0},{id:2,name:'cudgel',type:2,group:1,row:1},{id:3,name:'long bow',type:2,group:7,row:2},
    {id:4,name:'harness',type:1,group:10,row:0}];
  const arms=F.readArms(new Uint8Array(exe),items);
  assert.deepStrictEqual(arms.ranged,[{bands:[1,0,0,-1,-99,-99,-99],last:6},{bands:[2,2,1,0,0,-1,-2],last:4}]);
  const archer={name:'Archer',life:30,lifeMax:30,attack:[6,0,0,0,0,0,0],parry:[5,0,0,0,0,0,0],skills:[0,0,0,0,0,0,0,4,0],
    attributes:{strength:{now:12},wisdom:{now:13},agility:{now:15}},items:[{slot:3,item:3}]};
  const ctx={items,weapons:arms.weapons,armour:arms.armour,ranged:arms.ranged,rules:F.DEFAULT_RULES};
  const a=F.heroFighter(archer,ctx);
  assert.deepStrictEqual([a.weapon,a.attack,F.diceText(a.damage)],['long bow',6,'1d6'],'close up, a bow-holder fights bare-handed');
  assert.deepStrictEqual([a.missile.value,F.diceText(a.missile.damage),a.missile.bands[0]],[10+4,'1d6+4',2],'(13+15+12)/4 = 10, plus missile skill 4');
  assert.deepStrictEqual([1,2,3,4,5,7,10,16,20,21].map(d=>F.bandOf(d,F.DEFAULT_RULES)),[0,0,1,1,2,3,4,5,5,6]);

  const field={name:'OPEN',background:2,cells:new Uint8Array(600)};
  const fight={name:'T',scenario:0,monsters:[{monster:1,column:10,row:2,facing:0,round:0}],heroes:[{column:2,row:2,facing:0,round:0}],items:[3],
    money:{ducats:1,silver:2,copper:3}};
  const rat={name:'Rat',picture:30,armour:0,attacks:1,attack:0,parry:0,move:0,life:F.dice(6,0),damage:F.dice(1,0),damage2:F.dice(0,0)};
  const b=B.startBattle(fight,field,[{...a,side:'party'}],[rat],{fight:F,rng:()=>0.01});
  const [h,r]=b.units;
  assert.ok(B.canShoot(b,h,r),'8 squares away is band 2, in reach');
  assert.strictEqual(B.shoot(b,h,r),'hit');assert.strictEqual(r.life,6-(1+4),'1d6+4 rolled low, 8 squares is the fourth band: 0, no armour');
  assert.strictEqual(B.shoot(b,h,r),null,'one action per turn');
  assert.strictEqual(b.over,'party');assert.deepStrictEqual(B.loot(b,items),{items:['long bow'],money:'1D 2S 3B'});
  const far=B.startBattle({...fight,monsters:[{monster:1,column:24,row:20,facing:0,round:0}],heroes:[{column:0,row:0,facing:0,round:0}]},field,
    [{...F.heroFighter(archer,{...ctx,ranged:[arms.ranged[0],arms.ranged[0],arms.ranged[0]]}),side:'party'}],[rat],{fight:F,rng:()=>0.01});
  assert.ok(!B.canShoot(far,far.units[0],far.units[1]),'44 squares is past the last band');
  assert.strictEqual(B.loot(far,items),null,'no loot before winning');
}
// ---- spells ----
{
  // a spell table: junk, the all-zero row 0, 85 rows, then FF
  const rows=[Buffer.alloc(12)];
  for(let i=1;i<86;i++){const r=Buffer.alloc(12);r.set([1,1,4,6,0xff,1,0,3,1,0,154,0]);if(i===33)r.set([3,1,5,2,0xff,0,1,2,0,0,153,0]);
    if(i===16)r.set([5,1,2,2,8,1,0,3,1,1,146,0]);rows.push(r);}
  const exe=new Uint8Array(Buffer.concat([Buffer.from([9,9,9,9,9]),...rows,Buffer.from([0xff,0xff])]));
  assert.strictEqual(SP.findSpellTable(exe),5);
  const names=[];for(let i=1;i<86;i++)names.push('spell'+i);names[51]='Fulminictus';names[32]='Balm';names[15]='Sleep';
  const {spells}=SP.readSpells(exe,names);
  const fu=spells[51],balm=spells[32],sleep=spells[15];
  assert.deepStrictEqual([spells.length,fu.name,SP.testText(fu),fu.cost,fu.when,fu.target,fu.resisted],[85,'Fulminictus','KL/GE/KK',-1,1,3,false]);
  assert.deepStrictEqual([SP.testText(balm),balm.when,sleep.cost,sleep.resisted],['KL/IN/CH',0,8,true]);
  // the test (read from the program): three dice added up, against the three attributes and the spell value
  const dice=(...d)=>{let k=0;return ()=>(d[k++]-1)/20;};
  assert.deepStrictEqual(SP.spellTest([12,12,12],3,0,dice(14,13,12)),{ok:true,left:1,dice:[14,13,12]},'39 against 36 + 3');
  assert.strictEqual(SP.spellTest([12,12,12],3,0,dice(15,13,12)).ok,false,'40 is one too many');
  assert.strictEqual(SP.spellTest([12,12,12],-2,0,dice(19,5,10)).ok,true,'one bad die can be made up by the others');
  assert.strictEqual(SP.spellTest([12,12,12],18,0,dice(20,20,1)).ok,false,'two 20s always fail');
  assert.strictEqual(SP.spellTest([12,12,12],5,4,dice(13,13,12)).ok,false,'difficulty (magic resistance) comes off the value');
  // the chance shown is the exact one
  {const u={side:'party',spells:Array(85).fill(0),attributes:{courage:12,wisdom:12,charisma:12,dexterity:12,agility:12,intuition:12,strength:12}};let n=0;
   for(let a=1;a<21;a++)for(let c=1;c<21;c++)for(let d=1;d<21;d++)if(SP.spellTest([12,12,12],0,2,dice(a,c,d)).ok)n++;assert.strictEqual(SP.chance(u,spells[51],2,0),n/8000);}

  // in a battle: a mage next to a rat and a wounded friend
  const field={name:'OPEN',background:2,cells:new Uint8Array(600)};
  const fight={name:'T',scenario:0,monsters:[{monster:1,column:5,row:2,facing:0,round:0}],
    heroes:[{column:2,row:2,facing:0,round:0},{column:2,row:3,facing:0,round:0}],items:[],money:{ducats:0,silver:0,copper:0}};
  const rat={name:'Rat',picture:30,armour:3,attacks:1,attack:0,parry:0,move:0,life:F.dice(30,0),damage:F.dice(1,0),damage2:F.dice(0,0),
    magic_resistance:F.dice(2,0),level:1};
  const known=Array(85).fill(-20);known[51]=10;known[32]=10;known[15]=10;
  const mage={name:'Mage',side:'party',life:20,lifeMax:20,armour:0,attack:10,parry:8,attacks:1,damage:F.dice(1,0x11),astral:30,astralMax:30,
    attributes:{courage:12,wisdom:14,charisma:12,dexterity:12,agility:13,intuition:13,strength:12},spells:known,magic_resistance:3,level:1};
  const start=rng=>B.startBattle(fight,field,[mage,{...mage,name:'Friend',life:8,astral:0,astralMax:0}],[rat],{fight:F,rng,spellsModule:SP,spells});
  let b=start(()=>0.01);const [m,friend,r]=b.units;
  assert.deepStrictEqual(SP.castable(b,m,spells).map(s=>s.name),['Sleep','Balm','Fulminictus'],'known, usable in battle, affordable, with a battle effect');
  assert.strictEqual(B.castSpell(b,m,fu,r),'ok');
  assert.strictEqual(r.life,30-(3+1),'3d6 rolled low, plus the level; armour does not stop Fulminictus');
  assert.strictEqual(m.astral,30-4,'Fulminictus costs what it does');
  assert.strictEqual(B.castSpell(b,m,fu,r),null,'one action per turn');
  b=start(()=>0.01);assert.strictEqual(B.castSpell(b,b.units[0],balm,b.units[1]),'ok');
  assert.deepStrictEqual([b.units[1].life,b.units[0].astral],[20,18],'Balm heals 12 for 12 astral points');
  assert.strictEqual(B.castSpell(b,b.units[1],balm,b.units[0]),null,'no astral points, no spell');
  b=start(()=>0.01);assert.strictEqual(B.castSpell(b,b.units[0],sleep,b.units[2]),'ok');
  assert.strictEqual(b.units[2].status.kind,'asleep');b.rng=()=>0.99;B.autoTurn(b,b.units[2]);assert.deepStrictEqual(b.log.at(-1).slice(1,3),['Rat','is asleep']);
  b.tried=new Set();b.acted=new Set();b.rng=()=>0.1;B.autoTurn(b,b.units[2]);assert.strictEqual(b.units[2].status,null,'11 in 100 in round 1: awake again');
  b=start(()=>0.99);assert.strictEqual(B.castSpell(b,b.units[0],sleep,b.units[2]),'failed');
  assert.strictEqual(b.units[0].astral,30-4,'a failed spell costs half');
  assert.strictEqual(B.castSpell(b,b.units[1],balm,b.units[1]),null);
  // the others, one by one, on a wide open field: what each leaves behind (known at 10, dice always low)
  {const ex=new Uint8Array([...exe]);const by=(id,over)=>({...spells[id-1],when:1,cost:5,resisted:false,...over}),all=Array(85).fill(10);
   const M2={...mage,spells:all,astral:60,astralMax:60,level:3},go=(id,ti,over={},foe={},rng=()=>0.01)=>{const bb=B.startBattle({...fight,monsters:[{monster:1,column:3,row:2,facing:0,round:0}]},field,[M2,{...M2,name:'Friend',life:8}],[{...rat,attack:10,parry:10,armed:true,...foe}],{fight:F,rng,spellsModule:SP,spells});
     const res=B.castSpell(bb,bb.units[0],Object.assign(spells[id-1],by(id,over)),bb.units[ti]);return {bb,res,u:bb.units[0],f:bb.units[1],m:bb.units.find(x=>x.id==='m0')};};
   let q=go(27,1);assert.deepStrictEqual([q.f.attack,q.f.parry,q.f.attacks],[12,10,2],'Acceleratus');for(let i=0;i<10;i++){q.bb.over=null;B.newRound(q.bb);}assert.deepStrictEqual([q.f.attack,q.f.attacks,q.f.under.accelerated],[10,1,undefined],'and off after ten rounds');
   q=go(54,2);assert.strictEqual(q.m.attack,7,'Plumbumbarum');q=go(10,2);assert.deepStrictEqual([q.m.attack,q.m.parry],[8,8],'Confusion');
   q=go(53,2,{cost:-1});assert.deepStrictEqual([q.res,q.m.life,q.u.astral,q.m.attack],['ok',30-4,60-4,8],'Ignifaxius: level 4, 4d6 low; pays the damage; attack and parry -2');
   q=go(53,2,{cost:-1},{picture:27});assert.deepStrictEqual([q.m.life,q.u.astral],[30-8,60-4],'twice as much to the ice creature, for half');
   q=go(72,2);assert.strictEqual(q.m.status.kind,'petrified');assert.strictEqual(q.bb.over,'party','nobody left standing who could fight');
   q=go(7,2,{},{animal:true});assert.deepStrictEqual([q.res,q.m.status],['ok',undefined],'Bambaladam means nothing to animals');q=go(11,2,{cost:-1},{animal:true,experience:9});assert.deepStrictEqual([q.m.status.kind,q.u.astral],['pacified',51]);
   q=go(16,2,{},{picture:25});assert.deepStrictEqual([q.res,q.m.status],['failed',undefined],'the undead do not sleep');
   q=go(8,2);assert.deepStrictEqual([q.m.side,q.m.turned,q.bb.over],['party',true,'party'],'Evil Eye turns the last foe');
   q=go(62,0,{cost:-1});assert.deepStrictEqual([q.u.armour,q.u.astral],[3,51],'Magic Armor: 3 points for 9');
   q=go(46,1);assert.strictEqual(q.f.doubles,1);q=go(51,2);assert.ok(q.m.broken);q=go(34,1,{cost:-1});assert.deepStrictEqual([q.f.life,q.u.astral],[20,60-24],"Witch's Spit costs double");
   {const rec={};for(const k in M2.attributes)rec[k]={start:1,now:M2.attributes[k]};assert.strictEqual(SP.chance({...M2,attributes:rec},spells[51],0,0),SP.chance(M2,spells[51],0,0),"a hero's attributes may be records");}
   {const r=go(56,0,{cost:-1});const u0=r.u;assert.deepStrictEqual([u0.attack,u0.parry,u0.damage.plus],[15,3,6]);u0.attack=10;u0.parry=8;u0.damage=F.dice(1,0x11);SP.reapply(u0);assert.deepStrictEqual([u0.attack,u0.parry,u0.damage.plus],[15,3,6],'a new weapon gets it too');
    r.bb.over=null;r.bb.round=99;SP.wearOff(r.bb);assert.deepStrictEqual([u0.attack,u0.parry,u0.damage.plus],[10,8,1],'and it goes again');}
   {const r=go(7,2);const bb=r.bb;bb.over=null;bb.units[0].life=0;bb.units.push({...bb.units[1],id:'c9',ally:true,monster:5});bb.fled=[bb.units[1]];bb.units.splice(1,1);bb.units.find(x=>x.id==='m0').status=null;B.newRound(bb);assert.strictEqual(bb.over,'fled','who got away is alive, whatever an ally does');
    assert.deepStrictEqual(require('../roa2/roa2levels.js').battleExperience({...bb,units:[...bb.units,{...r.f,side:'party',life:9}]}).heroes,['Friend'],'a called creature takes no experience');}
   q=go(24,0,{cost:-1},{});assert.strictEqual(q.res,'failed','no elemental without its monster row');
   void ex;}
  // the computer's choice: heal a friend below a third of their life first, otherwise attack
  b=start(()=>0.01);b.units[1].life=6;assert.deepStrictEqual(SP.autoCast(b,b.units[0],spells).map(x=>x.name),['Balm','Friend']);
  b=start(()=>0.01);assert.deepStrictEqual(SP.autoCast(b,b.units[0],spells).map(x=>x.name),['Fulminictus','Rat']);
}
// ---- shops, inns, taverns, temples ----
{
  const T=require('../roa2/roa2towns.js');
  const sub=[];const put=(k,n,x)=>sub.push(k,n,x);
  // KVIRASIM's 9 places, then one row for each other town is enough to test the reading
  put(1,1,255);put(3,1,29);put(2,1,71);put(4,1,28);put(4,2,29);put(6,1,16);put(5,1,24);put(11,1,0);put(15,255,255);
  const row=(n,...v)=>{const b=Buffer.alloc(n);let o=0;for(const [w,x] of v){if(w===2)b.writeInt16LE(x,o);else b[o]=x;o+=w;}return b;};
  const shop=Buffer.concat([Buffer.alloc(13),row(13,[2,-20],[2,-20],[1,3],[1,10],[2,3],[2,0],[2,0],[1,1]),row(13,[2,30],[2,30],[1,2],[1,2],[2,0],[2,0],[2,0],[1,0]),Buffer.from([0xff,0xff])]);
  const inn=Buffer.concat([Buffer.alloc(6),row(6,[2,-30],[2,4],[1,100],[1,1]),Buffer.from([0xff,0xff,0,0,0,0])]);
  const tav=Buffer.concat([Buffer.alloc(7),row(7,[2,10],[2,6],[1,0],[2,0]),Buffer.from([0xff,0xff,0,0,0,0,0])]);
  const heal=Buffer.concat([Buffer.alloc(5),row(5,[2,50],[1,12],[1,0],[1,0]),Buffer.from([0xff,0xff,0,0,0])]);
  const smith=Buffer.concat([Buffer.alloc(4),row(4,[2,20],[1,15],[1,1]),Buffer.from([0xff,0xff,0,0])]);
  const star=R.openDat(dat([['SUBLOCS.DAT',Buffer.from(sub)],['SHOP.DAT',shop],['INN.DAT',inn],['TAVERN.DAT',tav],['HEALER.DAT',heal],['SMITH.DAT',smith],['TEMPLE.DAT',Buffer.from([0,1])]]));
  const t=T.readTowns(star);
  assert.strictEqual(t.covers,false,'the fixture only has the first town');
  assert.deepStrictEqual(t.towns.KVIRASIM,{first:0,count:9});assert.deepStrictEqual(t.towns.GASHOK,{first:9,count:22});
  assert.deepStrictEqual(t.places[1],{kind:'inn',code:3,number:1,extra:29});
  assert.deepStrictEqual(t.shops,[{id:1,price_change:-20,price_change2:-20,sells:'general',size:10,always:[3],flag:1},{id:2,price_change:30,price_change2:30,sells:'herbs',size:2,always:[],flag:0}]);
  assert.deepStrictEqual([t.inns[0].price_change,t.inns[0].quality,t.taverns[0].quality,t.healers[0].price_change,t.smiths[0].quality,t.temples],[-30,4,6,50,15,[{id:1,flag:1}]]);
  // linking: the square's high byte is the place's number in its town; without it, match by kind in .INF order
  const map={w:4,h:2,cells:new Uint16Array(8)};map.cells[1]=(4<<8)|7;
  const named=[{x:1,y:0,name:'Merchant <Somebody>'},{x:3,y:1,name:'Herbalist <Leafy>'},{x:2,y:1,name:'Castle'}];
  const L=T.linkPlaces(t,'KVIRASIM.MAD',map,named);
  assert.deepStrictEqual(L.map(l=>[l.name,l.place.kind,l.place.number,l.guessed]),[['Merchant <Somebody>','shop',1,false],['Herbalist <Leafy>','shop',2,true]]);
  assert.strictEqual(L[1].detail.sells,'herbs','a herbalist is matched to a herb shop');
  // stock: the shop's kind, commonness at least 20 - size, plus its always-stocked items; prices get the shop's change
  const items=[{id:1,name:'rope',type:128,price:100,common:12},{id:2,name:'lute',type:4,price:500,common:3},{id:3,name:'pants',type:1,price:30,common:20},
    {id:4,name:'sword',type:2,price:850,common:19},{id:5,name:'herb',type:52,price:40,common:20}];
  assert.deepStrictEqual(T.stock(t.shops[0],items),[{item:1,name:'rope',price:100},{item:3,name:'pants',price:30}]);
  assert.deepStrictEqual(T.stock(t.shops[1],items),[{item:5,name:'herb',price:60}]);
  assert.deepStrictEqual([T.money(1234),T.money(5),T.money(100),T.money(0)],['12D 3S 4B','5B','1D','0B']);
  // buying, selling, a night at the inn, the healer
  const party=[{name:'A',money:150,life:10,lifeMax:20,astral:0,astralMax:0,items:[{slot:3,item:4}]},{name:'B',money:20,life:5,lifeMax:30,astral:2,astralMax:10,items:[]}];
  assert.strictEqual(T.buy(party,party[1],{item:1,price:80}),'ok');assert.deepStrictEqual([party[0].money,party[1].money,party[1].items],[70,20,[{slot:15,item:1,extra:0}]],'paid by the richest');
  assert.strictEqual(T.buy(party,party[0],{item:2,price:500}),'not enough money');
  assert.strictEqual(T.sell(party[1],15,items),50);assert.deepStrictEqual([party[1].money,party[1].items],[70,[]]);
  assert.strictEqual(T.rest(party,t.inns[0],()=>0.99),140,'70 bits a head');assert.deepStrictEqual([party[0].life,party[1].life,party[1].astral],[16,11,8]);
  assert.strictEqual(T.heal(party,party[0],t.healers[0]),null,'nothing left to pay with');
  party[0].money=300;assert.strictEqual(T.heal(party,party[0],t.healers[0]),120);assert.strictEqual(party[0].life,20,'30 bits a point, 4 points');
}
// ---- conversations ----
{
  const K=require('../roa2/roa2talk.js'),T=require('../roa2/roa2towns.js');
  const topics=K.readTopics(Buffer.from('ELVES             "Elves"\r\nWEATHER "Weather"\r\nKVIRASIM "Kvirasim"\r\nZWERGENBINGE "Dwarven Pit"\r\nSECRET "Secret"\r\nGETOFF "End"\r\n','latin1'));
  assert.deepStrictEqual(topics.map(t=>t.key),['ELVES','WEATHER','KVIRASIM','ZWERGENBINGE','SECRET','GETOFF']);
  // standard lines: 80 fixed, Elves 20, Dwarves 20, Orcs 20, Weather/Lodge/Food/Travel 12 each, then one question per story topic
  const lines=[];for(let i=0;i<80;i++)lines.push('std'+i);for(let i=80;i<188;i++)lines.push('line'+i);lines.push('<Pit?>','<Secret?>','Dummy1');
  const std=K.readStandard(Buffer.from(lines.join('\0')+'\0','latin1'),topics);
  assert.deepStrictEqual([std.greetings[0],std.dontKnow[0],std.nothingMore[0],std.goodbyes[0],std.fedUp[15]],['std16','std32','std48','std64','std15']);
  assert.deepStrictEqual([std.questions.ELVES,std.lists.ELVES.true[0],std.lists.ELVES.false[7],std.questions.WEATHER[0],std.lists.WEATHER.true[0]],
    [['line80','line81','line82','line83'],'line84','line99','line140','line144']);
  assert.deepStrictEqual([std.questions.ZWERGENBINGE,std.questions.SECRET,std.questions.GETOFF],[['<Pit?>'],['<Secret?>'],undefined]);
  const text=['#  Action Buttons:','#    1 - Pit : Topic SECRET on','#    2 - Weather : throw them out','#  Condition Buttons:','#    1 - Pit asked','',
    '\tPIC 12','\tTOLERANCE   3','\tNAME   "Hilda Test"   # Priest (Dwarf female)','','\tTOPIC INTRO','\t0 0 "<Hello,"','\t\t"travellers.>"',
    '\tTOPIC ZWERGENBINGE','\t0 1 "<A holy place.>"','\t1 0 "<Here is more.>"','\t0 0 NOTMORE','\tTOPIC ELVES','\t0 0 LIST_TRUE','\tTOPIC SECRET','\t0 0 "<Psst.>"',
    '\tTOPIC WEATHER','\t0 2 "<Out!>"','\tEND'].join('\r\n');
  const t=K.parseTalk(text);
  assert.deepStrictEqual([t.picture,t.tolerance,t.name,t.role,t.order],[12,3,'Hilda Test','Priest (Dwarf female)',['INTRO','ZWERGENBINGE','ELVES','SECRET','WEATHER']]);
  assert.deepStrictEqual(t.topics.INTRO,[{condition:0,action:0,text:'<Hello, travellers.>'}],'quoted lines join');
  assert.deepStrictEqual(t.topics.ZWERGENBINGE[2],{condition:0,action:0,answer:'NOTMORE'});
  assert.deepStrictEqual([t.actions['1'],t.conditions['1'],K.unlocks(t)],['Pit : Topic SECRET on','Pit asked',{1:'SECRET'}]);
  const state={flags:{},unlocked:{}};
  const c=K.startTalk(t,std,topics,{rng:()=>0,state,hidden:K.hiddenTopics([t])});
  assert.strictEqual(c.lines[0].text,'<Hello, travellers.>');assert.deepStrictEqual(c.available(),['ZWERGENBINGE','ELVES','WEATHER'],'SECRET waits to be switched on');
  K.ask(c,'ZWERGENBINGE');assert.deepStrictEqual(c.lines.slice(1).map(l=>l.text),['<Pit?>','<A holy place.>','(story: Pit : Topic SECRET on)']);
  assert.ok(state.unlocked.SECRET);assert.ok(c.available().includes('SECRET'));
  K.ask(c,'ZWERGENBINGE');assert.strictEqual(c.lines.at(-1).text,'<Here is more.>','a row whose condition now holds comes first');
  K.ask(c,'ELVES');assert.deepStrictEqual(c.lines.slice(-2).map(l=>l.text),['line80','line84'],'standard question, then the true list');
  K.ask(c,'SECRET');assert.strictEqual(c.lines.at(-1).text,'std0','the fourth question is past the patience of 3');assert.ok(c.over);
  const d=K.startTalk(t,std,topics,{rng:()=>0,state,hidden:K.hiddenTopics([t])});
  K.ask(d,'ZWERGENBINGE');assert.strictEqual(d.lines.at(-1).text,'std48','she remembers what she said; NOTMORE gives a nothing-more line');assert.ok(!d.available().includes('ZWERGENBINGE'));
  K.ask(d,'WEATHER');assert.ok(d.over,'an action that throws the party out ends the talk');
  const e=K.startTalk({...t,topics:{...t.topics,INTRO:[]}},std,topics,{rng:()=>0});assert.strictEqual(e.lines[0].text,'std16','a standard greeting');
  K.leave(e);assert.strictEqual(e.lines.at(-1).text,'std64');
  // a talk's NAME finds its building: LOW33 is place 33 even when the map does not say so
  const t2=T.readTowns(R.openDat(dat([['SUBLOCS.DAT',Buffer.from([1,1,255, 4,1,0, 4,2,0, 3,1,0, 2,1,0, 6,1,0, 5,1,0, 11,1,0, 15,255,255])],['SHOP.DAT',Buffer.concat([Buffer.alloc(13),Buffer.from([0,0,0,0,3,5,0,0,0,0,0,0,0]),Buffer.from([0,0,0,0,3,5,0,0,0,0,0,0,0]),Buffer.from([0xff,0xff])])],
    ['INN.DAT',Buffer.from([0,0,0,0,0,0,0xff,0xff])],['TAVERN.DAT',Buffer.from([0,0,0,0,0,0,0,0xff,0xff])],['HEALER.DAT',Buffer.from([0,0,0,0,0,0xff,0xff])],['SMITH.DAT',Buffer.from([0,0,0,0,0xff,0xff])],['TEMPLE.DAT',Buffer.from([0,1])]])));
  const named=[{x:0,y:0,name:'Merchant <Ann>'},{x:1,y:0,name:'Merchant <Bo>'}];
  const L=T.linkPlaces(t2,'KVIRASIM',{w:2,h:1,cells:new Uint16Array(2)},named,[{place:3,name:'Bo'}]);
  assert.deepStrictEqual(L.map(l=>[l.name,l.place.id,l.by]),[['Merchant <Bo>',3,'name'],['Merchant <Ann>',2,'kind']]);
}

{ // overland travel: a made-up road net of three sections and a 2 x 2 picture
  const TR=require('../roa2/roa2travel.js'),u=(...a)=>Buffer.from(new Uint16Array(a).buffer);
  const routes=Buffer.concat([u(0,0),u(0xffff,0xffff),u(1,1,5,1),u(0xffff,0xffff),u(5,1,5,9),u(0xffff,0xffff),u(1,1,1,20,5,20)]);
  const sec=Buffer.from([1,2,0,0,0,0,10,1,0,0, 2,3,0,0,0,0,25,1,0,0, 1,3,0,0,0,0,40,1,0,0]);
  const pic=Buffer.concat([Buffer.alloc(6),u(2,2),Buffer.alloc(20),Buffer.from([0,1,1,0]),Buffer.alloc(768)]);
  const star=R.openDat(dat([['ROUTES.DAT',routes],['SECTION.DAT',sec],['ORKLAND.AIF',pic]]));
  const r=TR.readRoutes(star);assert.ok(r.matched);assert.strictEqual(r.sections.length,3);
  assert.deepStrictEqual(r.sections[1].line,[[5,1],[5,9]]);assert.strictEqual(r.sections[2].miles,40);
  const m=TR.readOverland(star);assert.deepStrictEqual([m.w,m.h,m.pixels[1]],[2,2,1]);
  const way=TR.route(r.sections,[1],[3]);assert.strictEqual(way.miles,35);assert.deepStrictEqual(way.steps.map(s=>s.section.id),[0,1]);
  assert.deepStrictEqual(TR.routeLine(TR.route(r.sections,[3],[2])),[[5,9],[5,1]]);
  assert.strictEqual(TR.route(r.sections,[1],[9]),null);
  const party=[{name:'Ann',life:10,lifeMax:12,items:[{slot:15,item:7},{slot:16,item:7}]},{name:'Bo',life:5,lifeMax:5,items:[]}];
  const j=TR.journey(party,{miles:61},[{id:7,name:'ration package'}]);
  assert.strictEqual(j.days,3);assert.deepStrictEqual(j.log,['Day 1: Bo goes hungry.','Day 2: Bo goes hungry.','Day 3: Ann, Bo go hungry.']);
  assert.deepStrictEqual([party[0].life,party[0].items.length,party[1].life],[11,0,2]);
}

{ // on the road: skill table, skill tests, camp jobs, supper, night and sleep
  const K=require('../roa2/roa2camp.js');
  const rows=[];for(let i=0;i<52;i++)rows.push(i<9?[0,0,0,1]:[1,5,4,2]);rows[29]=[1,5,3,3];
  const exe=new Uint8Array(Buffer.concat([Buffer.from('MZ junk'),Buffer.from(rows.flat()),Buffer.from([0,9,9,10,19,7,26,6,32,9,41,9,50,2]),Buffer.alloc(4)]));
  const tests=K.readSkillTests(exe);assert.strictEqual(K.findSkillTable(exe),7);assert.strictEqual(tests[0].test,null);
  assert.deepStrictEqual(tests[29].test,['wisdom','intuition','dexterity']);assert.strictEqual(tests[29].tries,3);assert.strictEqual(K.testText(tests[29]),'WI/IN/DX');
  const seq=v=>{let i=0;return ()=>v[i++%v.length];},die=n=>(n-1)/20+0.001;
  const attrs={wisdom:{now:12},intuition:12,dexterity:12,agility:12};
  const hero=(name,sk)=>({name,life:10,lifeMax:20,astral:0,astralMax:0,attributes:attrs,skills:sk,items:[]});
  const a=hero('Ann',{29:3}),b=hero('Bo',{29:0});
  assert.deepStrictEqual(K.skillTest(a,tests[29],0,seq([die(14),die(12),die(10)])),{ok:true,left:4,dice:[14,12,10]});
  assert.strictEqual(K.skillTest(b,tests[29],0,seq([die(19),die(19),die(19)])).ok,false);
  assert.strictEqual(K.skillTest(b,tests[29],0,seq([die(20),die(1),die(20)])).ok,false);
  const R={...K.CAMP_RULES,hunt_skill:29,herb_skill:29,guard_skill:29,guard_shifts:1};
  assert.deepStrictEqual(K.defaultJobs([b,a,hero('Cy',{29:1})],tests,R),{Ann:'hunt',Cy:'herbs',Bo:'watch'});
  const items=[{id:5,name:'ration package',type:24},{id:7,name:'whirlweed',type:52,common:3},{id:8,name:'dried whirlweed',type:52}];
  assert.deepStrictEqual(K.herbList(items),[{id:7,name:'whirlweed',weight:3}]);
  a.items.push({slot:15,item:5});const sup=K.supper([a,b],items,{});
  assert.deepStrictEqual([a.fed,b.fed,a.items.length,sup.hungry],[true,false,0,['Bo']]);
  // hunting: 3 points left gives 1 + 3/3 = 2 rations, 4 points left 2 more; quiet nights (no fight, thief or visitor)
  const n=K.night([a,b],{Ann:'hunt',Bo:'watch'},{rng:seq([die(12),die(12),die(12),0.99]),rules:{...R,guard_doze_chance:0},tests,texts:{},items,herbs:[]});
  a.skills[29]=4;
  const n2=K.night([a,b],{Ann:'hunt'},{rng:seq([die(12),die(12),die(12),0.99]),rules:R,tests,texts:{},items,herbs:[]});
  assert.strictEqual(a.items.filter(x=>x.item===5).length,2+2);assert.strictEqual(n2.fight,null);assert.ok(n.log.includes('Bo keeps guard!'));
  // a night fight is picked from the night list only if the battle exists
  const n3=K.night([a,b],{},{rng:seq([0]),rules:{...R,night_fight_chance:1,night_fights:['X','RFIGHT01']},tests,texts:{},items,fights:['RFIGHT01'],herbs:[]});
  assert.strictEqual(n3.fight,'RFIGHT01');assert.strictEqual(n3.surprised,true);
  const sl=K.sleep([a,b],{rng:seq([0.5])});assert.deepStrictEqual([a.life,b.life],[14,10]);assert.deepStrictEqual(sl.log,['Ann recovers 4 life.']);
  assert.strictEqual(K.fill('%s finds %d portion%s','Ann',2,'s'),'Ann finds 2 portions');
}

{ // gear: wearing, taking off and the starting kit
  const items=[{id:1,name:'shirt',type:1,group:10,price:20},{id:2,name:'quilt armor',type:1,group:10,price:500},{id:3,name:'shield',type:1,group:9,price:250},
    {id:4,name:'short sword',type:2,group:3,price:450},{id:5,name:'two-handed sword',type:66,group:6,price:1350},{id:6,name:'rope',type:128,group:0,price:50},
    {id:7,name:'knife',type:2,group:3,price:50},{id:8,name:'leather cap',type:1,group:0,price:400}];
  const h={name:'Ann',class:1,skills:{3:5,6:2},items:[{slot:15,item:1},{slot:16,item:2},{slot:17,item:3},{slot:18,item:5},{slot:19,item:6}]};
  assert.deepStrictEqual([C.wornSlot(items[0]),C.wornSlot(items[2]),C.wornSlot(items[4]),C.wornSlot(items[5])],[10,9,3,-1]);
  assert.ok(C.wear(h,15,items).ok);assert.ok(C.wear(h,16,items).ok);       // armour goes on, the shirt goes back to place 16
  assert.deepStrictEqual(h.items.find(x=>x.item===1).slot,16);assert.deepStrictEqual(h.items.find(x=>x.item===2).slot,10);
  assert.ok(C.wear(h,17,items).ok);assert.strictEqual(C.wear(h,18,items).ok,false); // shield on: no two-handed sword
  assert.strictEqual(C.wear(h,19,items).ok,false);                         // rope is not worn
  assert.ok(C.takeOff(h,9).ok);assert.ok(C.wear(h,18,items).ok);assert.strictEqual(C.wear(h,h.items.find(x=>x.item===3).slot,items).ok,false);
  const k={name:'Bo',class:1,skills:{3:5,2:1},items:[]},got=C.giveKit(k,{items,classes:[{name:'Warrior'}]},{everyone:['shirt'],weapon_from_price:100,armour_classes:['Warrior'],armour:['quilt armor','leather cap']});
  assert.deepStrictEqual(got,['short sword','quilt armor','leather cap','shirt']);
  assert.deepStrictEqual(k.items.map(x=>x.slot).sort((a,b)=>a-b),[0,3,10,15]);
  // the original's own gear, from the table in the program: made here, with a false start before it
  {const exe=Buffer.alloc(400),o=60,row=(c,...v)=>[0,1,2,3].forEach(k=>exe.writeUInt16LE(v[k]==null?0xffff:v[k],o+10+8*c+2*k));exe[10]=30;[30,45,45,72,49].forEach((v,k)=>exe.writeUInt16LE(v,o+2*k));for(let c=0;c<12;c++)row(c,14);row(2,1,14,53);row(9,19,14);
   const kit=C.readKit(new Uint8Array(exe));assert.deepStrictEqual([kit.everyone,kit.classes[2],kit.classes[0]],[[30,45,45,72,49,50],[1,14,53],[14]]);assert.strictEqual(C.readKit(new Uint8Array(200)),null);assert.strictEqual(C.readKit(null),null);
   const all=Array.from({length:80},(_,i)=>({id:i+1,name:'i'+(i+1),type:0}));Object.assign(all[0],{type:2,group:3});Object.assign(all[13],{type:2,group:2});Object.assign(all[18],{type:2,group:7});Object.assign(all[9],{type:2,group:0});assert.strictEqual(C.wornSlot(all[9]),12,'arrows go in their own place');for(const [id,g] of [[53,10],[48,10],[49,5],[50,14]])Object.assign(all[id-1],{type:1,group:g});
   const who=(cls,female)=>{const x={class:cls,female,skills:{},items:[]};C.giveKit(x,{items:all,classes:[],kit});return x.items.map(q=>q.slot+':'+q.item+(q.count?'x'+q.count:'')).sort((a,b)=>parseInt(a)-parseInt(b)).join(' ');};
   assert.strictEqual(who(3,true),'3:1 5:49 10:53 14:50 15:30 16:45 17:45 18:72 19:14','a warrior: sword and harness on, the dagger in the pack');
   assert.strictEqual(who(10,true),'3:19 5:49 10:48 12:10x20 14:50 15:30 16:45 17:45 18:72 19:14','a bow with its arrows, and a shirt');assert.strictEqual(who(10,false).includes('10:48'),false,'no shirt for him');}
}

{ // rule presets: the original rules stay the default; faster only moves attack, parry and casting
  const F=require('../roa2/roa2combat.js'),SP=require('../roa2/roa2spells.js');
  assert.strictEqual(F.RULE_PRESETS.original,F.DEFAULT_RULES);assert.strictEqual(F.DEFAULT_RULES.attack_bonus,0);
  const fast=F.RULE_PRESETS.faster,diff=Object.keys(fast).filter(k=>fast[k]!==F.DEFAULT_RULES[k]).sort();
  assert.deepStrictEqual(diff,['attack_bonus','name','parry_bonus']);assert.deepStrictEqual([fast.attack_bonus,fast.parry_bonus],[3,-4]);
  const sd=SP.SPELL_PRESETS.faster;assert.strictEqual(SP.DEFAULT_SPELL_RULES.cast_bonus,0);assert.strictEqual(sd.cast_bonus,2);
  assert.strictEqual(sd.failed_cast_cost,SP.DEFAULT_SPELL_RULES.failed_cast_cost);
  const u={side:'party',spells:[0],attributes:{courage:11,wisdom:11,charisma:11}},s={id:1,test:['courage','wisdom','charisma']};
  assert.ok(SP.chance(u,s,0,2)>SP.chance(u,s,0,0));
}

{ // experience and levels
  const L=require('../roa2/roa2levels.js');
  assert.deepStrictEqual([2,3,4,5,6].map(l=>L.forLevel(l)),[5000,15000,30000,50000,75000]);   // the manual's table
  assert.deepStrictEqual([L.levelFor(0),L.levelFor(4999),L.levelFor(5000),L.levelFor(105800),L.levelFor(685600)],[1,1,2,7,17]);
  const alive=(b,u)=>u.life>5,b={alive,units:[{side:'party',name:'Ann',life:20},{side:'party',name:'Bo',life:3},
    {side:'monsters',name:'Orc',life:0,experience:8},{side:'monsters',name:'Ogre',life:2,experience:20},{side:'monsters',name:'Rat',life:9,experience:1}]};
  assert.deepStrictEqual(L.battleExperience(b),{total:1400,each:1400,heroes:['Ann']});
  const tri=v=>({now:v,normal:v,change:0});
  const h={name:'Ann',class:3,level:1,experience:0,life:10,lifeMax:20,astral:0,astralMax:0,skills:[3,0],spells:[],attack:[7,7],parry:[6,6],
    attributes:{courage:tri(12),wisdom:tri(10),superstition:tri(6),avarice:tri(3)}};
  assert.deepStrictEqual(L.award([h],['Ann'],5000),['Ann can rise to level 2.']);
  const seq=v=>{let i=0;return ()=>v[i++%v.length];};
  const r=L.levelUp(h,{attribute:'courage',negatives:['superstition','avarice']},{rng:seq([0.5,0.99,0.99,0.0,0.0]),tests:[{id:0,name:'Unarmed',tries:1},{id:1,name:'Edged',tries:2}],rules:{...L.LEVEL_RULES,skill_tries:{default:2}}});
  assert.strictEqual(h.level,2);assert.deepStrictEqual([h.attributes.courage.now,h.attributes.superstition.now,h.attributes.avarice.now],[13,5,2]);
  assert.deepStrictEqual([r.life,h.lifeMax,h.life],[4,24,14]);
  assert.deepStrictEqual(r.skills,['Unarmed','Edged']);   // 6+6 > 3, then 1+1 > 0; each raise goes to the lower of attack and parry
  assert.deepStrictEqual([h.skills[0],h.attack[0],h.parry[0],h.skills[1],h.parry[1]],[4,7,7,1,7]);
  assert.strictEqual(L.levelUp(h,{},{rng:Math.random,tests:[]}),null);   // not enough experience for level 3
  const m={...h,class:9,level:1,experience:5000,astralMax:20,astral:20,lifeMax:20,life:20,spells:[0]};
  L.levelUp(m,{attribute:'wisdom',negatives:[],astral:6},{rng:seq([0.0]),tests:[]});assert.deepStrictEqual([m.lifeMax,m.astralMax],[22,26]);
}
// ---- story events: the step runner (roa2/roa2events.js) with made-up texts, heroes and loot lists ----
{
  const E=require('../roa2/roa2events.js');
  // SPOIL.DAT: lists of u16 byte length + (u16 item, u16 count) pairs
  const sp=E.readSpoils(new Uint8Array(Buffer.concat([u16(4),u16(2),u16(3),u16(8),u16(1),u16(1),u16(2),u16(5)])));
  assert.deepStrictEqual(sp,[[{item:2,count:3}],[{item:1,count:1},{item:2,count:5}]]);
  assert.strictEqual(E.moneyText(234),'2 Ducats, 3 Silver Crowns, 4 Bits');assert.strictEqual(E.moneyText(100),'1 Ducat');
  const T={'X.LTX#0':'Look: %s.','X.LTX#1':'How much?','X.LTX#2':'You took %s.','SPOIL.LTX#0':'Nothing.','SPOIL.LTX#1':'You find'};
  const hero=(name,agility,items)=>({name,life:10,lifeMax:10,money:500,skills:[],attributes:{agility:{now:agility}},items});
  const party=[hero('Ann',14,[]),hero('Bo',8,[{slot:15,item:1}])];
  const ctx={party,rng:()=>0.99,texts:r=>T[r],tests:[],items:[{id:1,name:'key'},{id:2,name:'torch'}],flags:new Set(),spoils:sp,log:[]};
  const steps=[{setCount:'coins',to:30},{pick:'worst:agility'},{say:'X.LTX#0',fill:['name']},{pick:'holder:key'},{say:'X.LTX#0',fill:['name']},
    {number:'X.LTX#1',max:'money/10',default:100},{count:'coins',by:'input*10'},{money:{var:'input',times:-10}},
    {move:'B2'},{ifCount:'coins',atLeast:50,do:[{say:'X.LTX#2',fill:['money:coins']}],else:[]},{spoil:1},{spoil:1}];
  const g=E.run(steps,ctx),seen=[];let r=g.next();
  while(!r.done){const y=r.value;seen.push(y.kind+':'+(y.text||y.to||y.max));r=g.next(y.kind==='number'?7:undefined);}
  assert.deepStrictEqual(seen,['say:Look: Bo.','say:Look: Bo.','number:How much?','move:B2','say:You took 1 Ducat.','say:You find key, 5 x torch.','say:Nothing.']);
  assert.strictEqual(ctx.vars.coins,100);assert.strictEqual(party[0].money+party[1].money,930);   // 7 silver = 70 bits paid
  // map changes, other levels, typed answers, presents, chances, party size, attributes, possessive and text fills
  const T2={'Y.LTX#0':'%s reaches in.','Y.LTX#1':'Riddle?','Y.LTX#2':'<Horse, you fools.>','Y.LTX#3':'Give what?','Y.LTX#4':'%s and%s','Y.LTX#5':' friends'};
  const p2=[hero('Cy',10,[{slot:15,item:1},{slot:16,item:2}]),hero('Di',10,[])];p2[0].attributes.charisma={now:12};p2[1].attributes.charisma={now:9};
  const c2={party:p2,rng:()=>0,texts:r=>T2[r],tests:[],items:[{id:1,name:'key',price:600},{id:2,name:'torch',price:5}],flags:new Set(),log:[]};
  const st=[{cell:['A1','B1'],model:15},{move:'C18',map:'OTHER'},{pick:'any'},{say:'Y.LTX#0',fill:["name's"]},
    {riddle:'Y.LTX#1',answerFrom:'Y.LTX#2',tries:2,pass:[{set:'right'}],fail:[]},
    {giveAway:'Y.LTX#3',worth:500,good:[{set:'good'}],poor:[]},{chance:3,do:[{set:'lucky'}]},
    {ifParty:2,do:[{say:'Y.LTX#4',fill:['name','text:Y.LTX#5']}]},{attr:'charisma',by:-2,who:'all'}];
  const g2=E.run(st,c2),seen2=[];let r2=g2.next(),answers={text:['cow','HORSE '],item:[0]};
  while(!r2.done){const y=r2.value;seen2.push(y.kind+':'+(y.text||y.to||y.cells)+(y.map?'@'+y.map:'')+(y.model!=null?'='+y.model:''));
    r2=g2.next(y.kind in answers?answers[y.kind].shift():undefined);}
  assert.deepStrictEqual(seen2,['cell:A1,B1=15','move:C18@OTHER',"say:Cy's reaches in.",'text:Riddle?','text:Riddle?','item:Give what?','say:Cy and friends']);
  assert.deepStrictEqual([...c2.flags].sort(),['good','lucky','right']);
  assert.deepStrictEqual(p2[0].items,[{slot:16,item:2}]);assert.deepStrictEqual(p2.map(h=>h.attributes.charisma.now),[10,7]);
  // classes, worn items, putting items back, attributes added up, counts in test mods, texts joined in a question
  const p3=[hero('Ed',10,[{slot:2,item:1},{slot:3,item:2}]),hero('Fa',10,[{slot:15,item:1}])];
  p3[0].class=6;p3[1].class=1;p3[0].attributes.strength={now:16};p3[1].attributes.strength={now:15};
  const c3={party:p3,rng:()=>0,texts:r=>({'Z.LTX#0':'Do you want to','Z.LTX#1':'lift it?'})[r],tests:[],classes:[{id:6,name:'Dwarf'}],
    items:[{id:1,name:'vest'},{id:2,name:'boots'}],flags:new Set(),vars:{n:2},log:[]};
  const st3=[{pick:'any'},{ifClass:'Dwarf',do:[{set:'dwarf'}]},{ifWearing:['vest','boots'],do:[{set:'worn'}]},{heroHas:'boots',do:[{set:'has'}]},
    {pick:'next:strength',as:'other'},{ifStat:'strength',who:['hero','other'],plus:'1d5-1',atLeast:31,do:[{set:'lifted'}]},
    {test:'agility',mod:{base:3,count:'n',countBy:-1},pass:[{set:'agile'}]},{ask:['Z.LTX#0','Z.LTX#1'],options:[]},{takeAll:'vest'}];
  const g3=E.run(st3,c3);let r3=g3.next(),asked='';while(!r3.done){if(r3.value.kind==='ask')asked=r3.value.text;r3=g3.next(0);}
  assert.deepStrictEqual([...c3.flags].sort(),['agile','dwarf','has','lifted','worn']);assert.strictEqual(asked,'Do you want to lift it?');
  assert.deepStrictEqual(p3.map(h=>h.items.length),[1,0]);
}
// astral points, losses for good, and the combination lock numbers read from a made-up program image
{
  const E=require('../roa2/roa2events.js');
  const h={name:'Gi',life:20,lifeMax:30,astral:10,astralMax:12,attributes:{},items:[]};
  const c={party:[h],hero:h,rng:()=>0,texts:()=>'',tests:[],items:[],flags:new Set(),vars:{},log:[]};
  const g=E.run([{ifAstral:5,do:[{set:'caster'}]},{lower:'astralMax',by:4},{lower:'lifeMax',by:15}],c);while(!g.next().done);
  assert.deepStrictEqual([[...c.flags],h.astralMax,h.astral,h.lifeMax,h.life],[['caster'],8,8,15,15]);
  const c4={party:[{name:'Ha',money:150},{name:'Ib',money:100}],rng:()=>0,texts:()=>'',tests:[],items:[],flags:new Set(),vars:{fee:2},log:[]};
  const g4=E.run([{ifMoney:{var:'fee',times:100},do:[{set:'rich'}]},{ifMoney:300,do:[{set:'richer'}]}],c4);while(!g4.next().done);
  assert.deepStrictEqual([...c4.flags],['rich']);
  // a village loop: visit the inn twice, then a boat; turning back ends the steps
  const c5={party:[{name:'Jo',money:2000,life:5}],rng:()=>0,texts:r=>r,tests:[],items:[],flags:new Set(),vars:{},log:[]};
  const vil=[{repeat:[{ask:'Q',options:[{text:'inn',do:[{visit:'inn'}]},{text:'boat',do:[{sail:'Hilvalla'}]},{text:'on',do:[{set:'gone'}]}]}],until:'gone'},{set:'after'}];
  const g5=E.run(vil,c5),seen5=[];let r5=g5.next(),picks=[0,0,1];while(!r5.done){const y=r5.value;seen5.push(y.kind+(y.place?':'+y.place:'')+(y.to?':'+y.to:''));r5=g5.next(y.kind==='ask'?picks.shift():undefined);}
  assert.deepStrictEqual(seen5,['ask','visit:inn','ask','visit:inn','ask','sail:Hilvalla']);assert.ok(!c5.flags.has('after'));
  const c6={...c5,flags:new Set(),ended:false},g6=E.run([{turnBack:true},{set:'x'}],c6),y6=g6.next().value;g6.next();
  assert.strictEqual(y6.kind,'back');assert.ok(!c6.flags.has('x'));
  const cmp=(n,j)=>[0x81,0x7e,0xfa,n&255,n>>8,j,2],exe=new Uint8Array([0,1,2,...cmp(11,0x74),...cmp(22,0x74),...cmp(300,0x74),...cmp(4,0x75),9]);
  assert.deepStrictEqual([0,1,2,3].map(i=>E.exeString(exe,'STAR.EXE#lock:'+i)),['11','22','300','4']);
}
// facing, turning, the gods' favour and leaving a level onto the roads
{
  const E=require('../roa2/roa2events.js');
  const c={party:[{name:'Ka',life:9}],rng:()=>0.6,texts:r=>r,tests:[],items:[],flags:new Set(),vars:{},log:[],facing:()=>3};
  const st=[{ifFacing:0,do:[{set:'north'}],else:[{move:'B2',face:'random'}]},{turn:6},{favour:'all',by:-20},{favour:9,by:-15},{road:44},{set:'after'}];
  const g=E.run(st,c),seen=[];let r=g.next();while(!r.done){seen.push(JSON.stringify(r.value));r=g.next();}
  assert.deepStrictEqual(seen,['{"kind":"move","to":"B2","face":2}','{"kind":"turn","by":2}','{"kind":"road","point":44}']);
  assert.deepStrictEqual([c.vars['favour 1'],c.vars['favour 9'],c.vars['favour 14'],c.flags.has('after')],[-20,-35,-20,false]);
}
// two heroes changing places, a spell outside battle, and a hero left behind
{
  const E=require('../roa2/roa2events.js');
  const a={name:'La',life:9,astral:10,astralMax:10},b={name:'Mo',life:9,astral:0},c={party:[a,b],hero:a,other:b,rng:()=>0,texts:r=>r,tests:[],items:[],flags:new Set(),vars:{},log:[],castSpell:()=>true};
  const g=E.run([{swap:true},{hurt:2},{swap:true},{cast:'Meekness',cost:6,pass:[{set:'calm'}]},{say:'%s and %s',fill:['name','other']},{swap:true},{dismiss:true}],c);
  let r=g.next(),said='';while(!r.done){if(r.value.kind==='say')said=r.value.text;r=g.next();}
  assert.deepStrictEqual([b.life,a.astral,c.flags.has('calm'),said,c.party.map(h=>h.name)],[7,4,true,'La and Mo',['La']]);
}
// a binary talk file (hand-made): one partner, a question with two answers, a code state with a hook, hostages
{
  const E=require('../roa2/roa2events.js'),T=require('../roa2/roa2talk.js');
  const strs=['Hello %s','Yes','No','Bye','The Host',''],text=Buffer.from(strs.join('\0'),'latin1');
  const st=[[0,0,1,2,0,1,3,0],[0xff,0xff,0,0,0,2,0,0],[3,0x80,0,0,0,0xff,0,0],[3,0,0,0,0,0xff,0,0]];
  const b=new Uint8Array(Buffer.concat([u16(1),Buffer.from([0,0,0,0]),u16(0),u16(4),u16(7),u16(1),u16(st.length),Buffer.from(st.flat()),u16(text.length),u16(strs.length),text]));
  assert.ok(T.isBinaryTalk(b)&&!T.isTalk(b));const t=T.parseBinaryTalk(b);
  assert.deepStrictEqual([t.partners[0].name,t.partners[0].states[0].answers,t.partners[0].states[1].action,t.strings[4]],[4,[{text:1,to:1},{text:2,to:3}],true,'The Host']);
  const party=[{name:'Ana',life:5,items:[]},{name:'Bo',life:5,items:[]},{name:'Cy',life:5,items:[]}];
  const c={party,rng:()=>0,texts:r=>r,tests:[],items:[],flags:new Set(),vars:{},log:[],binaryTalk:()=>t,
    talkHooks:()=>({1:[{set:'hooked'},{next:2}],2:[{pick:'any'},{leaveBehind:'kept'},{say:'%s stays',fill:['kept:kept:0']}]})};
  const g=E.run([{talk:'X.TLK'},{set:'after'},{rejoin:'kept'}],c),seen=[];let r=g.next();
  while(!r.done){seen.push(r.value.kind+':'+(r.value.text||''));r=g.next(r.value.kind==='ask'?0:undefined);}
  assert.deepStrictEqual(seen,['title:The Host','ask:Hello Ana','say:Bye','say:Ana stays']);
  assert.deepStrictEqual([c.flags.has('hooked'),c.flags.has('after'),party.map(h=>h.name)],[true,true,['Bo','Cy','Ana']]);
  // a text talk's condition and action tied to flags by the page
  const tt=T.parseTalk('NAME "Pat"\nTOPIC TRAVEL\n0 1 "first"\n1 4 "secret"\nEND\n');const acts=[];
  const cv=T.startTalk(tt,{greetings:['hi'],questions:{},lists:{},dontKnow:['?'],nothingMore:['-'],fedUp:['!'],goodbyes:['b']},[],{cond:n=>n===1?true:null,onAction:a=>acts.push(a)});
  T.ask(cv,'TRAVEL');assert.deepStrictEqual([cv.lines[cv.lines.length-2].text,acts],['secret',[4]]);
}
// ---- illnesses: catching one, what it does to a night's rest, and a cure ----
{
  const C=require('../roa2/roa2chars.js'),E=require('../roa2/roa2events.js'),TW=require('../roa2/roa2towns.js'),CP=require('../roa2/roa2camp.js');
  const hero={name:'Ana',life:20,lifeMax:30,money:10000,items:[],attributes:{},skills:[],illnesses:[]};
  const c={party:[hero],rng:()=>0,texts:r=>r==='CMASK.LTX#12'?'%s is tired and weak!':'',tests:[],items:[],flags:new Set(),vars:{},log:[]};
  for(const r of E.run([{sicken:2,chance:100}],c));
  assert.deepStrictEqual([C.illnessesOf(hero),c.log],[[2],['Ana is tired and weak!']]);
  // a second roll of the same illness changes nothing, and a chance of 0 never catches
  for(const r of E.run([{sicken:2,chance:100},{sicken:3,chance:0}],c));
  assert.deepStrictEqual([C.illnessesOf(hero),c.log.length],[[2],1]);
  // the night: an ill hero loses a life point instead of getting any back, at an inn or in camp
  TW.rest([hero],{price_change:0},()=>0.5);
  assert.strictEqual(hero.life,19);
  CP.sleep([hero],{rng:()=>0.5});
  assert.strictEqual(hero.life,18);
  // cured, the night heals again
  C.cure(hero,2);
  assert.deepStrictEqual(C.illnessesOf(hero),[]);
  CP.sleep([hero],{rng:()=>0.5});
  assert.ok(hero.life>18);
}
{ // --- art decoders: the 0x7f escape-RLE ---
  const A=require('../roa2/roa2art.js');
  // 0x7f n v repeats v EXACTLY n times (not n+1). Getting this wrong fills the
  // buffer but over-produces and shears every image, which is what made the
  // character art decode to black frames.
  assert.deepStrictEqual([...A.unrle(new Uint8Array([0x7f,5,0xaa,0x01]),6)],[0xaa,0xaa,0xaa,0xaa,0xaa,0x01]);
  // a blank row of a 128-wide picture is encoded as 127 repeats plus one literal
  assert.strictEqual(A.unrle(new Uint8Array([0x7f,0x7f,0x00,0x00]),128).length,128);
  assert.strictEqual([...A.unrle(new Uint8Array([0x7f,0x7f,0x00,0x00]),128)].filter(v=>v!==0).length,0);
  // it stops at the requested size and never runs past the end of its input
  assert.deepStrictEqual([...A.unrle(new Uint8Array([0x7f,200,0x09]),3)],[9,9,9]);
  assert.deepStrictEqual([...A.unrle(new Uint8Array([1,2]),4)],[1,2,0,0]);
  // rgba(): index 0 is transparent, the magenta key is dropped, other indices come through
  const pal=new Uint8Array(768);pal[3]=255;pal[4]=0;pal[5]=255;pal[6]=10;pal[7]=20;pal[8]=30;
  const px=A.rgba({w:3,h:1,pixels:new Uint8Array([0,1,2])},pal);
  assert.deepStrictEqual([px[3],px[7],px[11]],[0,0,255]);
  assert.deepStrictEqual([px[8],px[9],px[10]],[10,20,30]);
}
{ // --- per-picture palettes: DUALPALS.DAT ---
  const A=require('../roa2/roa2art.js');
  // a minimal kind-4 NVF: 2 pictures of 2x2, each four literal pixels, then the trailer
  const mk=()=>{const head=[4, 2,0, 2,0, 2,0];
    const lens=[4,0,0,0, 4,0,0,0];
    const blocks=[1,2,3,0, 3,2,1,0];
    const trail=[0,0].concat(new Array(768).fill(0));
    return new Uint8Array([...head,...lens,...blocks,...trail]);};
  // DUALPALS: 13 x 96 bytes, 6-bit values sign-extended (>=32 carries the top two bits).
  const six=v=>v<32?v:(v|192);
  const pals=new Uint8Array(13*96);
  pals[96*1+0]=six(60);pals[96*1+1]=six(12);pals[96*1+2]=six(0);   // picture 1, colour 0
  const star={get:n=>n==='DUALPICS.NVF'?mk():n==='DUALPALS.DAT'?pals:null};
  const figs=A.classFigures(star);
  assert.strictEqual(figs.pictures.length,2);
  // picture N's palette starts at N*96, and 6-bit values scale by 255/63
  const p1=A.figurePalette(figs,1);
  assert.deepStrictEqual([p1[0],p1[1],p1[2]],[242,48,0]);
  // picture 0 was left at zero, so it must NOT pick up picture 1's colours
  const p0=A.figurePalette(figs,0);
  assert.deepStrictEqual([p0[0],p0[1],p0[2]],[0,0,0]);
  // with DUALPALS absent, fall back to the file's own trailer palette rather than throwing
  const bare={get:n=>n==='DUALPICS.NVF'?mk():null};
  const f2=A.classFigures(bare);
  assert.ok(f2&&f2.palette,'should fall back to the trailer palette');
  assert.ok(A.figurePalette(f2,1),'fallback palette should still be returned');
  assert.strictEqual(A.figurePalette(null,1),null);
  // a short DUALPALS attaches what it can and falls back for the rest
  const shortPals=new Uint8Array(96);
  const f3=A.classFigures({get:n=>n==='DUALPICS.NVF'?mk():n==='DUALPALS.DAT'?shortPals:null});
  assert.ok(A.figurePalette(f3,1),'short table must not break picture 1');
  // bad headers must return null, never throw
  assert.strictEqual(A.readNVF24(new Uint8Array(4)),null);
  assert.strictEqual(A.readNVF24(new Uint8Array([4,0,0,0,0,0,0])),null);
  const huge=new Uint8Array(2000);huge[0]=4;huge[1]=1;huge[3]=255;huge[4]=255;huge[5]=255;huge[6]=255;
  assert.strictEqual(A.readNVF24(huge),null,'an absurd w*h must be refused, not allocated');
}
console.log('roa2 tests passed');

// difficulty: classic changes nothing; easier levels weaken monsters and help heroes; hero life is never touched
{const assert=require('assert'),D=require('../roa2/roa2difficulty.js');
 const mk=()=>({life:20,lifeMax:20,attack:10,parry:8,damage:{count:1,sides:6,plus:2},missile:{value:9,damage:{count:1,sides:6,plus:0}}});
 assert.deepStrictEqual(D.monster(mk(),'classic'),mk());
 const e=D.monster(mk(),'story');assert.strictEqual(e.life,14);assert.strictEqual(e.attack,8);assert.strictEqual(e.damage.plus,1);assert.strictEqual(e.missile.value,7);
 const x=D.monster(mk(),'expert');assert.strictEqual(x.life,22);assert.strictEqual(x.attack,11);
 const h=D.hero({life:30,attack:10,parry:9},'adventurer');assert.deepStrictEqual([h.life,h.attack,h.parry],[30,11,9]);
 assert.strictEqual(D.get('nonsense').name,'Classic');
 const P=[{name:'A',life:10,lifeMax:30},{name:'B',life:0,lifeMax:30},{name:'C',life:29,lifeMax:30,fed:true},{name:'D',life:5,lifeMax:30,fed:false}];
 D.rest(P,'story');assert.deepStrictEqual(P.map(p=>p.life),[14,0,30,5]);
 assert.strictEqual(D.rest(P,'classic').length,0);
 console.log('roa2 difficulty tests passed');}

// difficulty reaches monsters that join a battle late (battle.waiting), not just the first wave
{const assert=require('assert'),D=require('../roa2/roa2difficulty.js');
 const battle={units:[{side:'monsters',life:20,lifeMax:20,attack:10,parry:5,damage:{count:1,sides:6,plus:0}}],
   waiting:[{side:'monsters',life:20,lifeMax:20,attack:10,parry:5,damage:{count:1,sides:6,plus:0}}]};
 for(const u of [...battle.units,...(battle.waiting||[])])if(u.side==='monsters')D.monster(u,'story');
 assert.strictEqual(battle.waiting[0].life,14);assert.strictEqual(battle.waiting[0].attack,8);
 console.log('roa2 late-monster difficulty test passed');}

// game text is DOS code page 437; the 0xF0-0xF4 formatting marks stay one invisible character each
{const assert=require('assert'),T=require('../roa2/roa2text.js'),C=require('../roa2/roa2chars.js');
 assert.strictEqual(T.cp437([0x48,0x94,0x76]),'Höv');assert.strictEqual(T.ch(0xe1),'ß');assert.strictEqual(T.ch(0x81),'ü');
 const t=C.readTexts(new Uint8Array([0x47,0x72,0x75,0xe1,0x65,0,0x25,0x64,0xf0,0x58,0]));
 assert.deepStrictEqual(t,['Gruße','%d\u200bX']);
 console.log('roa2 text tests passed');}
{ // --- every packed byte used, every pixel filled (a picture that merely looks right is not proof) ---
 const assert=require('assert'),B=require('../roa2/roa2battle.js'),A=require('../roa2/roa2art.js');let left=null;const t=(k,u,w)=>{left=[k,u,w];};B.meter.tally=t;A.meter.tally=t;
 for(const M of [B,A]){assert.deepStrictEqual([...M.unrle(new Uint8Array([0x7f,3,9,1]),4)],[9,9,9,1]);assert.deepStrictEqual(left,['unrle',0,0]);
  M.unrle(new Uint8Array([0x7f,3,9,1,1]),4);assert.deepStrictEqual(left,['unrle',1,0],'a byte too many is noticed');
  M.unrle(new Uint8Array([0x7f,2,9]),4);assert.deepStrictEqual(left,['unrle',0,2],'a short picture is noticed');}
 assert.deepStrictEqual([...B.unrun(new Uint8Array([1,5,6,254,7]),5)],[5,6,7,7,7]);assert.deepStrictEqual(left,['unrun',0,0]);
 B.meter.tally=A.meter.tally=null;
 // a one-sequence ACE and a figure set, both with a 0x7f frame
 const frame=Buffer.alloc(14+4);frame.writeUInt32LE(4,0);frame.writeInt16LE(-2,4);frame.writeInt16LE(3,6);frame.writeUInt16LE(2,8);frame.writeUInt16LE(2,10);frame[12]=1;frame.set([0x7f,3,9,1],14);
 const one=Buffer.alloc(14);one.write('ACE');one[4]=1;one[6]=1;one[7]=3;one.writeUInt16LE(2,8);one.writeUInt16LE(2,10);one.writeUInt16LE(1,12);
 const d=A.readDoll(new Uint8Array(Buffer.concat([one,frame,Buffer.alloc(768)])));assert.deepStrictEqual([d.frames.length,d.frames[0].x,d.frames[0].y,[...d.frames[0].pixels]],[1,-2,3,[9,9,9,1]]);
 const two=Buffer.alloc(8+32);two.write('ACE');two[4]=1;two[6]=2;for(const i of [0,1]){two.writeUInt32LE(40+18*i,8+16*i);two[8+16*i+14]=1;}
 const s=B.readACE(new Uint8Array(Buffer.concat([two,frame,frame,Buffer.alloc(768)])));assert.deepStrictEqual(s.sequences.map(q=>[...q.frames[0].pixels]),[[9,9,9,1],[9,9,9,1]],'0x7f frames are not blank');
 console.log('roa2 byte-exact tests passed');}
{ // --- hunger and thirst ---
 const assert=require('assert'),N=require('../roa2/roa2needs.js');const items=[];items[29]={name:'water skin',type:8,group:0,row:50};items[44]={name:'ration package',type:8,group:1,row:60};
 const hero=o=>({name:'A',life:20,items:[],...o});
 let h=hero();N.pass([h],10,items);assert.deepStrictEqual([h.hunger,h.thirst],[20,40]);
 N.pass([h],6,items,{asleep:true});assert.deepStrictEqual([h.hunger,h.thirst],[20,46],'asleep: nothing and one');
 h=hero({hunger:92,items:[{item:45}]});let r=N.pass([h],1,items);assert.deepStrictEqual([r[0].kind,h.hunger,h.items.length],['eat',34,0]);
 h=hero({hunger:100,thirst:100});N.pass([h],3,items);assert.strictEqual(h.life,14,'one for hunger and one for thirst an hour');
 N.pass([h],3,items,{asleep:true});assert.strictEqual(h.life,14,'asleep nobody starves');
 h=hero({thirst:80,items:[{item:30}]});N.camp([h],items);assert.deepStrictEqual([h.thirst,h.items[0].used],[30,1]);
 h.thirst=95;N.drink(h,[h],items);h.thirst=95;assert.strictEqual(N.drink(h,[h],items),null,'a skin holds two drinks');assert.strictEqual(N.fillSkins([h]),1);assert.ok(N.drink(h,[h],items));
 h=hero({hunger:95,items:[{item:N.NEEDS.bread_bag}]});N.pass([h],5,items);assert.strictEqual(h.hunger,0);
 const x=hero({life:0});N.pass([x],5,items);assert.ok(!x.hunger,'the dead do not get hungry');
 console.log('roa2 hunger and thirst tests passed');}
{ // --- the ruleset: writing, reading back, laying a mod over it ---
 const assert=require('assert'),U=require('../roa2/roa2rules.js'),Y=require('../mod/yaml.js'),fs=require('fs'),path=require('path');
 const T=()=>({rules:{items:[{id:1,name:'Dagger',price:50},{id:2,name:'"Odd": name',price:7}]},monsters:[{id:1,name:'Orc',life:{count:3,sides:6,code:1,plus:4},names:{'Green Elf':20}}],needs:{hunger_per_hour:2}});
 const a=T(),files=U.write(a);const yaml=t=>(Y.parse||Y.read||Y.load)(t);
 for(const f of Object.keys(files)){const q=U.apply(a,yaml(files[f]),f);assert.deepStrictEqual([q.changed,q.errors],[0,[]],f+' written and read back changes nothing');}
 const m=U.apply(a,yaml('monsters:\n  - id: 1\n    life: "2d6+1"\n  - id: 2\n    like: 1\n    name: "Big Orc"\nitems:\n  - id: 1\n    price: "cheap"\n  - id: 2\n    delete: true\nneeds:\n  hunger_per_hour: 1\nnonsense:\n  a: 1\n'),'my.yaml');
 assert.deepStrictEqual([a.monsters[0].life.count,a.monsters[1].name,a.monsters[1].life.plus,a.needs.hunger_per_hour,a.rules.items[0].price,a.rules.items.length],[2,'Big Orc',1,1,50,2]);
 assert.strictEqual(m.errors.length,3,'a bad price, a delete that is not allowed, an unknown part: '+m.errors.join(' | '));
 assert.throws(()=>U.diceIn('2d7'),/d3, d4, d6, d20 or d100/);
 const dir=path.join(__dirname,'../rulesets/startrail');for(const f of U.FILES){const d=yaml(fs.readFileSync(path.join(dir,f+'.yaml'),'utf8'));assert.strictEqual(d.game,'star-trail',f);assert.strictEqual(d.version,U.VERSION);}
 // hostile or broken mods: named, and nothing leaks
 for(const [t,re] of [['monsters:\n  - id: 1\n    life: "999999999d6"\n',/100 dice/],['monsters:\n  - id: 1\n    name: null\n',/must be text/],['monsters:\n  - id: 1\n    names: 5\n',/group/]]){const q=U.apply(a,yaml(t),'x');assert.ok(q.errors.length===1&&re.test(q.errors[0]),t+' -> '+q.errors);}
 {const k={battleSpells:{},rules:{}},q=U.apply(k,{battle_spells:[{id:'__proto__',polluted:'yes'},{id:3,constructor:{x:1}}]},'x');assert.strictEqual(q.errors.length,2);assert.strictEqual({}.polluted,undefined);}
 console.log('roa2 ruleset tests passed');}
(async()=>{ // --- casting outside a battle ---
 const assert=require('assert'),M=require('../roa2/roa2magic.js');const at=()=>({courage:{start:12,now:12},wisdom:{start:12,now:12},charisma:{start:12,now:12},dexterity:{start:12,now:12},agility:{start:12,now:12},intuition:{start:12,now:12},strength:{start:12,now:12}});
 const h={name:'Mage',level:3,life:20,lifeMax:30,astral:30,astralMax:40,attributes:at(),spells:Array(85).fill(5)},f={name:'Bo',level:1,life:10,lifeMax:30,astral:10,astralMax:10,attributes:at(),spells:[]};
 const said=[];let works=true,who=f,n=5,clock=600;const io={say:async t=>{said.push(t);},number:async()=>n,pick:async()=>who,line:(k,...a)=>k+':'+a.join('/'),clock:()=>clock,test:()=>works};
 const go=(id,cost)=>M.cast(h,{id,name:'s'+id,cost,when:0},[h,f],io);
 assert.strictEqual(await go(33,-1),'ok');assert.deepStrictEqual([f.life,h.astral],[15,23],'Balm: 5 life, at least 7 points');
 assert.strictEqual(await go(34,-1),'ok');assert.deepStrictEqual([f.life,h.astral],[20,13],"Witch's Spit costs double");who=h;assert.strictEqual(await go(34,-1),null,'never oneself');who=f;
 works=false;assert.strictEqual(await go(33,-1),'failed');assert.deepStrictEqual([f.life,h.astral],[20,10]);works=true;
 assert.strictEqual(await go(68,7),'ok');assert.deepStrictEqual([f.attributes.strength.now,h.astral],[14,3]);M.wearOff([f],clock+119);assert.strictEqual(f.attributes.strength.now,14);M.wearOff([f],clock+120);assert.deepStrictEqual([f.attributes.strength.now,f.raised],[12,undefined]);
 assert.strictEqual(await go(68,7),'poor');h.astral=20;n=9;assert.strictEqual(await go(13,6),'ok');assert.deepStrictEqual([f.astral,h.astral],[1,23],'Astral Theft');
 h.astral=20;assert.strictEqual(await go(28,6),'ok');assert.strictEqual(h.astral,20,'no use here: free');assert.strictEqual(await go(86,-1),null);
 // the ten that need a thing, the map or the clock
 {const I=[{id:1,name:'sword',type:2},{id:2,name:'shield',plural:'shields',type:64},{id:22,name:'burning torch'},{id:54,name:'arrow',plural:'arrows',type:16},{id:65,name:'torch'},{id:162,name:'crown',magic:true},{id:185,name:'waterskin',magic:true},{id:25,name:'lantern'},{id:41,name:'oil'}];
  let nth=0,well=5,st={},jumped=0,un=0;Object.assign(io,{items:I,other:k=>'g'+k,choose:async(t,L,name)=>{said.push(t+'>'+L.map(name).join(','));return nth<0?null:L[nth];},rnd:k=>k,state:st,test:()=>well,dungeon:0,teleport:async()=>{jumped++;return true;},uncover:k=>{un=k;},party:6});
  const last=()=>said[said.length-1],set=(...L)=>{h.items=L.map(i=>typeof i==='object'?i:{slot:9,item:i});h.astral=60;};
  set({slot:9,item:54,count:20},2);assert.strictEqual(await go(2,-1),'ok');assert.deepStrictEqual([last(),h.items.length,h.astral],['260:The arrows/ve',1,10]);assert.strictEqual(await go(2,-1),null,'a shield like that stays');assert.strictEqual(last(),'261:the shield');nth=-1;assert.strictEqual(await go(2,-1),null);nth=0;
  set();assert.strictEqual(await go(31,-1),null);assert.strictEqual(last(),'18:');io.dungeon=3;assert.strictEqual(await go(31,-1),'ok');assert.deepStrictEqual([jumped,h.astral],[1,40]);io.dungeon=10;assert.strictEqual(await go(31,-1),'ok');assert.deepStrictEqual([jumped,h.astral,last()],[1,20,'271:Mage']);
  set(162);assert.strictEqual(await go(39,4),'ok');assert.deepStrictEqual([last(),h.items[0].known,h.astral],['53:Mage/150:@54:',true,56]);well=1;delete h.items[0].known;await go(39,4);assert.deepStrictEqual([last(),h.items[0].known],['53:Mage/150:@55:',undefined]);set(1);await go(39,4);assert.strictEqual(last(),'53:Mage/52:');
  well=0;assert.strictEqual(await go(39,4),'failed');well=5;set(185);await go(42,3);assert.strictEqual(last(),'151:');set(162);await go(42,3);assert.strictEqual(last(),'81:The crown');set(1);await go(42,3);assert.strictEqual(last(),'82:the sword');
  set();await go(43,8);assert.deepStrictEqual([un,h.astral],[2,52]);n=10;set();assert.strictEqual(await go(74,-1),'ok');assert.deepStrictEqual([st.water_until,h.astral,last()],[610,18,'222:10']);
  n=3;set();who=f;assert.strictEqual(await go(75,-1),'ok');assert.deepStrictEqual([f.invisible_until,h.astral],[615,45]);assert.strictEqual(await go(75,-1),null,'already');
  set(310,310);await go(76,4);assert.deepStrictEqual([h.items.map(x=>x.item),h.astral],[[309,309],56]);await go(76,4);assert.strictEqual(h.astral,54,'nothing spoiled: 2 points');
  set(65);await go(78,-1);assert.deepStrictEqual([h.items[0].item,h.items[0].burn,h.astral],[22,10,40]);set(25);assert.strictEqual(await go(78,-1),null);assert.strictEqual(last(),'120:Mage');set(25,41);await go(78,-1);assert.deepStrictEqual(h.items.map(x=>x.item),[249,42]);set();await go(78,-1);assert.strictEqual(last(),'121:Mage');
  set();assert.strictEqual(await go(84,5),'ok');assert.strictEqual(st.silent_until,605);assert.strictEqual(await go(84,5),null);assert.strictEqual(last(),'226:');}
 console.log('roa2 outside magic tests passed');})();
{ // --- roads: known ones, the ways out of a point, towns' gates, and heroes kept in a file ---
 const assert=require('assert'),T=require('../roa2/roa2travel.js'),L=(...p)=>p;
 const sec=(id,a,b,dirA,dirB,miles,c,d,flag,line)=>({id,a,b,dirA,dirB,miles,c,d,way:3,e:0,flag,line});
 const S=[sec(0,1,2,4,0,20,1,1,1,L([50,0],[50,10],[50,20])),sec(1,2,3,2,6,30,4,5,0,L([50,20],[60,20],[70,20])),sec(2,2,4,2,6,10,3,8,0,L([50,20],[55,30],[60,40]))];
 assert.deepStrictEqual([T.isKnown(S[0]),T.isKnown(S[1]),T.isKnown(S[1],[1])],[true,false,true]);
 const W=T.waysFrom(S,2);assert.deepStrictEqual(W.map(w=>[w.section.id,w.reversed,w.to]).sort(),[[0,true,1],[1,false,3],[2,false,4]].sort());assert.strictEqual(new Set(W.map(w=>w.dir)).size,3,'two roads the same way each get a direction');
 assert.deepStrictEqual(T.pointAt(S,3),[86,40]);assert.strictEqual(T.pointAt(S,99),null);assert.deepStrictEqual(T.alongAt(S[0],false,10),[66,30,1]);assert.deepStrictEqual(T.alongAt(S[0],true,0),[66,40,0]);
 assert.deepStrictEqual([[0,-9],[9,-9],[9,0],[9,9],[0,9],[-9,9],[-9,0],[-9,-9]].map(p=>T.heading([[0,0],p])),[0,1,2,3,4,5,6,7]);
 assert.deepStrictEqual(T.roadOf(S[1]),{land:4,quality:5,landPicture:3,roadPicture:2});assert.strictEqual(T.roadOf(S[2]).roadPicture,null,'a river has no road');
 assert.strictEqual(T.speedOf(S[0],1,false).pace,4);assert.strictEqual(T.speedOf(S[0],3,false).pace,3,'rain slows the horse');assert.ok(T.speedOf(S[0],0,true).miles>T.speedOf(S[0],0,false).miles);
 const G=[[5,0],[10,9],[0,9]],P=[[0,40],[20,0],[40,40]];assert.deepStrictEqual([0,1,2].map(i=>T.matchGate(G,P,i,false)),[1,2,0]);assert.deepStrictEqual([0,1,2].map(i=>T.matchGate(G,P,i,true)),[2,0,1]);
 const R=require('../ui/roster.js'),RR=require('../roa2/roa2roster.js');
 const rules={classes:[{id:1,name:'Jester'}],gods:['Praios','Rondra'],skills:[],spells:[],items:[{id:7,name:'Dagger'}]},A=RR.adapter({rules,ready:[],level:()=>'novice',onLevel(){},heads:()=>null,figures:()=>null});
 const at={};for(const k of ['courage','wisdom','charisma','dexterity','agility','intuition','strength','superstition','acrophobia','claustrophobia','avarice','necrophobia','curiosity','violent_temper'])at[k]={now:9,normal:9,change:0};
 const hero={name:'Bo <b>',class:1,female:true,god:2,level:1,life:20,lifeMax:25,attributes:at,skills:[3],spells:[],items:[{slot:15,item:7},{slot:15,item:7},{slot:16,item:999}],evil:'<script>',portraitImage:'data:image/png;base64,AAAA'};
 const text=R.pack([{id:'abc12345',game:'startrail',made:'x',hero},{id:'q',game:'doom',hero},{id:'z',game:'startrail',hero:{...hero,class:9}},{id:'y',game:'startrail',hero:{...hero,attributes:{}}},{id:'w1w1w1',game:'startrail',hero:{...hero,portraitImage:'https://example.com/x.png',life:'9e9'}}]);
 const u=R.unpack(text,A);assert.strictEqual(u.heroes.length,2);assert.strictEqual(u.left.length,3);const h=u.heroes[0].hero;
 assert.deepStrictEqual([h.name,h.female,h.god,h.life,h.skills[0],h.skills.length,h.items,h.evil,h.portraitImage],['Bo <b>',true,2,20,3,52,[{slot:15,item:7,extra:0}],undefined,'data:image/png;base64,AAAA']);
 assert.strictEqual(u.heroes[1].hero.portraitImage,undefined,'no pictures from the internet');assert.strictEqual(u.heroes[1].hero.life,25,'words are not numbers');
 for(const bad of ['','{','{}','[]','null','{"format":"rabblings-heroes","version":9,"heroes":[]}','{"format":"rabblings-heroes","version":1,"heroes":{}}'])assert.throws(()=>R.unpack(bad,A));
 assert.deepStrictEqual(R.unpack('{"format":"rabblings-heroes","version":1,"heroes":[null,5,{"hero":[]}]}',A).heroes,[]);
 console.log('roa2 roads and hero file tests passed');}

{ // instant battle: the ground, the points, the chance, the matching, and heroes and creatures on either side
  const I=require('../roa2/roa2instant.js'),P=require('../roa2/roa2points.js'),B=require('../roa2/roa2battle.js'),K=require('../roa2/roa2combat.js'),SP=require('../roa2/roa2spells.js'),G=B.GRID,cells=new Uint8Array(G.columns*G.rows);
  for(let r=0;r<G.rows;r++)cells[r*G.columns+20]=60;                         // a wall: nobody may start behind it
  const base={scenario:0,heroes:[0,1,2,3,4,5,6].map(i=>({column:3+i%3,row:8+(i/3|0),facing:0,round:0})),monsters:[{monster:9,column:14,row:9,facing:0,round:0}]},ids=Array(20).fill(2),f=I.setUp(base,{cells},20,ids),at=m=>m.column+','+m.row;
  assert.strictEqual(f.monsters.length,20);assert.strictEqual(f.heroes.length,20);assert.ok(f.instant);
  assert.strictEqual(new Set([...f.monsters,...f.heroes].map(at)).size,40,'one to a square');
  assert.ok(f.monsters.every(m=>m.column<20&&f.heroes.every(h=>Math.abs(h.column-m.column)+Math.abs(h.row-m.row)>=3)));
  assert.strictEqual(I.setUp(base,{cells:cells.map((v,i)=>i%G.columns>8||i>=G.columns*12?60:0)},20,ids),null,'no room');
  { const g=I.setUp(base,{cells},[true,false,false,false],[{monster:2,behind:true},2,2,2]),near=(a,l)=>Math.min(...l.map(b=>Math.abs(a.column-b.column)+Math.abs(a.row-b.row)));
    assert.ok(near(g.heroes[0],g.monsters)>=Math.max(...g.heroes.slice(1).map(h=>near(h,g.monsters)))-1,'archers and casters stand behind');assert.strictEqual(g.monsters[0].behind,undefined); }
  assert.strictEqual(I.chance(500,500,5),.5);assert.ok(I.chance(600,500,5)>.6&&I.chance(500,600,5)<.4);assert.strictEqual(I.chance(5,0,5),1);assert.strictEqual(I.chance(0,5,5),0);
  assert.ok(Math.abs(I.measured(0,0,.7)-.7)<1e-9);assert.ok(I.measured(300,300,.1)>.95);
  const h={name:'A',level:1,attack:10,parry:8,armour:2,life:30,lifeMax:30,astral:0,astralMax:0,magic_resistance:0,damage:{count:1,sides:6,plus:4},attacks:1};let n=0;const rng=()=>(n=(n*16807+11)%2147483647)/2147483647;
  for(const k of ['original','rabblings']){const w=P[k].hero,v=x=>I.heroPoints({...h,...x},w),b=v({});
    assert.strictEqual(P[k].points[2],100,'an ordinary Orc is 100');for(const x of [{attack:14},{armour:5},{lifeMax:60},{damage:{count:1,sides:6,plus:8}},{magic:{52:3}}])assert.ok(v(x)>b,k+' '+JSON.stringify(x)+' counts');
    // more of anything never costs points
    for(let a=2;a<20;a+=3)for(let q=0;q<16;q+=3)for(let r=0;r<10;r+=3)for(const m of [null,{value:a,damage:{count:1,sides:6,plus:5}}]){const x={attack:a,parry:q,armour:r,missile:m},o=v(x);for(const y of [{attack:a+1},{parry:q+1},{armour:r+1},{lifeMax:33},{level:9}])assert.ok(v({...x,...y})>=o,k+' '+JSON.stringify([x,y]));}
    const cands=[...Object.keys(P[k].points).map(id=>({v:P[k].points[id]/100,back:id%5===0,id:+id})),{v:6,back:true,once:true,p:1},{v:7,back:false,once:true,p:2}];
    for(const t of [300,1400,6000]){const o=I.muster(cands,t,w,rng);assert.ok(o.list.length>=1&&o.list.length<=I.MOST&&Math.abs(o.all-t)<t*.12,k+' '+t+' '+o.all);for(const c of o.list)if(c.once)assert.strictEqual(o.list.filter(x=>x===c).length,1,'a hero comes once');}
    assert.strictEqual(I.muster(cands.filter(c=>c.v>1),10,w,rng).list.length,1,'always somebody');assert.strictEqual(I.muster([],10,w,rng),null);
    const A={...h,missile:{value:12,damage:{count:1,sides:6,plus:4}}},m=x=>I.heroMember(x,w),t=I.armyPoints([m(h),m(h),m(A)],w);assert.strictEqual(t.all,t.sum+t.bonus);assert.ok(t.bonus>0,'fighters with an archer behind them');assert.strictEqual(I.armyPoints([m(h),m(h)],w).bonus,0);}
  { const w=P.original.hero,help={v:1,help:6,back:true},man={v:4,help:0,back:false},one=I.armyPoints([help],w),with4=I.armyPoints([help,man,man,man,man],w);
    assert.ok(with4.each[0]>one.each[0]*1.5,'help is worth more beside fighters');assert.ok(one.bonus===0&&with4.bonus>0);assert.strictEqual(with4.all,with4.sum+with4.bonus);const o=I.muster([help,man],1500,w,rng);assert.ok(Math.abs(I.armyPoints(o.list,w).all-o.all)<8,'matching and score agree'); }
  // creatures on our side are ours to move, heroes among the foes are the computer's
  const def=(id,x)=>({id,name:'C'+id,picture:1,attack:10,parry:6,armour:1,attacks:1,life:{count:0,sides:6,plus:15},astral:{count:0,sides:6,plus:0},damage:{count:1,sides:6,plus:2},damage2:null,magic_resistance:0,level:1,move:6,spell_list:null,...x}),M=[1,2,3].map(i=>def(i)),
    X={fight:K,monsters:M,fields:[{cells}],rules:{...K.DEFAULT_RULES,morale_rout:true},options:{}};
  const d=I.deploy(X,[h,2,3],[1,{...h,name:'B'},h],base,rng),b=B.startBattle(d.fight,X.fields[0],d.team,M,{fight:K,rules:X.rules,rng}),who=id=>b.units.find(u=>u.id===id);
  assert.deepStrictEqual(b.units.map(u=>[u.id,u.side,u.monster==null]),[['h0','party',true],['h1','party',false],['h2','party',false],['m0','monsters',false],['m1','monsters',true],['m2','monsters',true]]);
  assert.ok(B.own(who('h1'))&&!B.own(who('m1')));assert.strictEqual(who('h1').name,'C2');
  who('h0').life=who('h1').life=-20;assert.ok(!B.check(b),'a creature of ours still stands');who('m0').life=who('m1').life=-20;who('m2').life=8;B.newRound(b);assert.ok(!b.over,'no pack gives up in an instant battle');
  who('m2').life=-20;assert.strictEqual(B.check(b),'party');
  { const c=B.startBattle(I.deploy(X,[2],[1],base,rng).fight,X.fields[0],I.deploy(X,[2],[1],base,rng).team,M,{fight:K,rules:X.rules,rng}),u=c.units[0],v=c.units[1];
    const x=c.newMonster(c,M[2],true,v,'monsters'),y=c.newMonster(c,M[2],true,u,'party'),z=c.newMonster(c,M[2],false,v,'monsters');assert.deepStrictEqual([x.side,y.side,z.side],['monsters','party','party']);assert.ok(!B.own(y)&&!B.own(z));
    v.life=-20;assert.strictEqual(B.check(c),'party','what was called does not keep a fallen side in the fight'); }
  // the same army on both sides is an even fight, and a trial leaves the fighters as they were
  { const team=[h,{...h,name:'B'},2,2],was=JSON.stringify(team);let w=0;for(let i=0;i<600;i++)w+=I.trial(X,team,team,base,rng);assert.ok(w>240&&w<360,'even: '+w);assert.strictEqual(JSON.stringify(team),was); }
  // running away is not half a win: with the last of ours gone the fight is lost
  { const armed={...h,items:[{slot:3,item:1}],breakage:3,bare:{attack:-3,parry:-2},swing:3},team=[armed,armed,armed],was=JSON.stringify(team);let broke=0;const real=B.startBattle;B.startBattle=(...x)=>{const b=real(...x);b.breakWeapon(b.units[0]);broke+=b.units[0].items.some(x=>x.broken);return b;};
    try{for(let i=0;i<20;i++)I.trial(X,team,[2,2],base,rng);}finally{B.startBattle=real;}assert.ok(broke>0);assert.strictEqual(JSON.stringify(team),was,'trial fights leave the heroes\' own weapons whole'); }
  { const real=B.startBattle;B.startBattle=(...x)=>({over:'fled'});try{assert.strictEqual(I.trial(X,[2],[1],base,rng),0);}finally{B.startBattle=real;} }
  console.log('roa2 instant battle tests passed');
}

{ // the clock that holds the whole game still while the Rabblings menu is open (lib/clock.js)
  let T=0,id=0;const q=new Map(),fr=new Map(),w={performance:{now:()=>T},setTimeout:(f,ms)=>{q.set(++id,{f,at:T+ms});return id;},clearTimeout:k=>q.delete(k),requestAnimationFrame:f=>{fr.set(++id,f);return id;}};
  const C=require('../lib/clock.js').install(w),go=ms=>{for(const end=T+ms;T<end;){T++;for(const [k,t] of [...q])if(t.at<=T){q.delete(k);t.f();}for(const [k,f] of [...fr]){fr.delete(k);f(T);}}};
  let one=0,many=0,frames=0,gone=0,said='';w.setTimeout((a,b)=>{one++;said=a+b;},100,'a','b');w.setInterval(()=>many++,40);const x=w.setTimeout(()=>gone++,50);(function f(){frames++;w.requestAnimationFrame(f);})();
  go(30);w.clearTimeout(x);C.pause();const t=w.performance.now(),n=frames;go(5000);assert.deepStrictEqual([w.performance.now(),one,many,frames],[t,0,0,n],'nothing moves while paused');
  let late=0;w.setTimeout(()=>late++,20);C.pause();C.resume();C.resume();assert.strictEqual(w.performance.now(),t,'and it goes on from there');go(25);assert.deepStrictEqual([one,many,late,gone],[0,1,1,0]);assert.ok(frames>n);
  go(60);assert.deepStrictEqual([one,said],[1,'ab']);const per=frames;go(10);assert.ok(frames-per<=11,'one frame at a time after a pause');
  for(let i=0;i<5;i++){C.pause();C.resume();}const b=frames;go(10);assert.ok(frames-b<=11,'however often it was paused');console.log('roa2 clock tests passed'); }

// ---------- poisons, lights and using things ----------
(async()=>{const assert=require('assert'),P=require('../roa2/roa2poison.js'),U=require('../roa2/roa2use.js'),A=['courage','wisdom','charisma','dexterity','agility','intuition','strength','superstition','acrophobia','claustrophobia','avarice','necrophobia','curiosity','violent_temper'];
 const hero=o=>({name:'Gorm',class:3,life:50,lifeMax:60,astral:20,astralMax:20,level:1,items:[],skills:Array(52).fill(3),attributes:Object.fromEntries(A.map(k=>[k,{now:10,normal:10}])),...o}),v=(h,k)=>h.attributes[k].now,mid=()=>.5;   // d6 = 4
 let h=hero();assert.ok(P.give(h,1));assert.ok(!P.give(h,1),'once in the blood');assert.ok(!P.give(h,9),'bane dust: magic folk only');P.pass([h],6,mid);assert.deepStrictEqual([h.life,v(h,'strength')],[26,10]);P.pass([h],2,mid);assert.deepStrictEqual([h.life,v(h,'strength'),v(h,'agility')],[18,8,8],'shurin: weaker after half an hour');
 P.cure(h);P.pass([h],1,mid);assert.deepStrictEqual([v(h,'strength'),v(h,'agility'),h.life],[9,9,18]);P.pass([h],127,mid);assert.strictEqual(v(h,'strength'),9);P.pass([h],1,mid);assert.strictEqual(v(h,'strength'),10);P.pass([h],1,mid);assert.ok(!h.poisons,'gone when all has come back');
 h=hero();P.give(h,1);P.pass([h],99,mid);assert.strictEqual(h.life,0);assert.strictEqual(v(h,'strength'),10,'the dead get their values back');
 h=hero();P.give(h,2);let log=P.pass([h],3,mid);assert.deepStrictEqual([log[0].line,v(h,'strength'),v(h,'agility'),h.life],[4,8,8,50]);log=P.pass([h],118,mid);assert.deepStrictEqual([log[0].line,v(h,'strength'),!!h.poisons],[5,10,false],'arax: ten hours');
 h=hero();P.give(h,3);log=P.pass([h],1,mid);assert.deepStrictEqual([log[0].line,v(h,'courage'),v(h,'violent_temper')],[6,8,12]);P.cure(h);log=P.pass([h],1,mid);assert.deepStrictEqual([log[0].line,v(h,'courage'),v(h,'superstition'),!!h.poisons],[7,10,10,false]);
 h=hero();P.give(h,4);P.pass([h],1,mid);assert.ok(P.asleep(h));log=P.pass([h],20,mid);assert.ok(!P.asleep(h)&&log[0].line===9);
 h=hero();P.give(h,7);P.pass([h],2,mid);assert.strictEqual(h.life,34,'lotus: 2d6 each time');h=hero();P.give(h,8);P.pass([h],1,mid);assert.strictEqual(h.life,0,'kukris');h=hero({class:8});P.give(h,9);P.pass([h],1,mid);assert.strictEqual(h.astral,14);
 h=hero();for(let k=1;k<9;k++)P.give(h,k);P.cureAll(h);assert.strictEqual(P.poisoned(h),0);
 h=hero({items:[{slot:15,item:22,burn:10},{slot:16,item:249}]});P.burn([h],9);assert.strictEqual(h.items[0].burn,1);P.burn([h],1);assert.deepStrictEqual(h.items.map(x=>x.item),[249],'a torch lasts two and a half hours');P.burn([h],90);assert.deepStrictEqual(h.items[0],{slot:16,item:25},'a lantern a day and an hour');
 const T={60:52,63:52,62:52,123:52,125:52,145:36,154:36,180:36,55:36,65:4,25:4,41:4,85:4,22:4,249:4,45:24,30:8,1:2,151:36,341:36},items=Object.keys(T).map(k=>({id:+k,name:'i'+k,type:T[k],group:[45].includes(+k)?1:T[k]===52?0:1,row:+k===45?50:100}));items.find(i=>i.id===30).group=0;
 let said=[],ans=0,clock=600;const io={say:async t=>{said.push(t);},line:(n,...a)=>n+':'+a.join('/'),other:n=>'g'+n,items,clock:()=>clock,rng:mid,ask:async()=>ans,him:()=>'he',freeSlot:h=>{for(let s=15;s<31;s++)if(!h.items.some(x=>x.slot===s))return s;return -1;}};
 const go=async(id,o,more=[])=>{h=hero(o);h.items=[id,...more].map((item,i)=>({slot:15+i,item,extra:0}));said=[];return U.use(h,h.items[0],io);},has=()=>h.items.map(x=>x.item);
 assert.strictEqual(await go(145),'used');assert.deepStrictEqual([h.life,has(),said[0].slice(0,5)],[60,[31],'44:10']);h=hero({life:20});h.items=[{slot:15,item:60,count:3}];await U.use(h,h.items[0],io);assert.deepStrictEqual([h.life,h.items[0].count],[24,2]);
 await go(63);assert.strictEqual(v(h,'strength'),12);const g=h;assert.strictEqual(await U.use(g,(g.items.push({slot:20,item:63}),g.items[0]),io),'used');assert.strictEqual(v(g,'strength'),12,'twice does nothing more');
 assert.strictEqual(await go(62),'no');assert.deepStrictEqual([said[0],has()],['34:',[62]]);assert.strictEqual(await go(1),'no');assert.strictEqual(said[0],'1:The i1');
 h=hero();P.give(h,1);h.items=[{slot:15,item:180}];await U.use(h,h.items[0],io);assert.strictEqual(P.poisoned(h),0);h=hero();P.give(h,7);h.items=[{slot:15,item:180}];said=[];await U.use(h,h.items[0],io);assert.ok(P.poisoned(h)===7&&/^89/.test(said[0]),'too strong for the antidote');
 ans=0;await go(55);assert.deepStrictEqual([P.poisoned(h),has()],[1,[31]]);ans=1;assert.strictEqual(await go(55),'no');ans=-1;assert.strictEqual(await go(55),null);
 await go(154);assert.strictEqual(said[0],'48:');await go(154,{class:8,astral:5});assert.strictEqual(h.astral,15);
 assert.strictEqual(await go(65),'no');assert.strictEqual(said[0],'25:Gorm','no tinderbox');assert.strictEqual(await go(65,{},[85]),'used');assert.deepStrictEqual([h.items[0].item,h.items[0].burn],[22,10]);assert.strictEqual(await go(25,{},[85]),'no');assert.strictEqual(said[0],'24:Gorm');await go(25,{},[85,41]);assert.deepStrictEqual([has(),h.items[0].burn],[[249,85,42],100]);await go(249,{},[41]);assert.strictEqual(h.items[0].burn,100);
 ans=1;await go(85,{},[65,25,41]);assert.deepStrictEqual(has(),[85,22,25,41]);await go(45,{hunger:70});assert.deepStrictEqual([h.hunger,has()],[20,[]]);await go(30,{thirst:100});assert.deepStrictEqual([h.thirst,h.items[0].used],[0,1]);
 await go(151);assert.strictEqual(v(h,'agility'),15);P.give(h,2);P.pass([h],3,mid);U.plain(h);assert.deepStrictEqual([v(h,'agility'),v(h,'strength'),h.poisons,h.raised],[10,10,undefined,undefined],'a hero file takes no passing effects along');
 // whatever overlaps, everything comes back to what it was; damaged poisons and names are harmless
 {let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;for(let t=0;t<1500;t++){h=hero();h.life=h.lifeMax=1e6;h.class=9;for(const a of A)h.attributes[a].now=h.attributes[a].normal=1+Math.floor(rnd()*12);const was=A.map(a=>v(h,a));let clock=0;
   for(let i=0;i<14;i++){const r=rnd();if(r<.5)P.give(h,1+Math.floor(rnd()*7));else{h.items=[{slot:15,item:r<.7?147+Math.floor(rnd()*7):226+Math.floor(rnd()*7)}];await U.use(h,h.items[0],{...io,clock:()=>clock});}
     const n=Math.floor(rnd()*9);clock+=5*n;P.pass([h],n,rnd);require('../roa2/roa2magic.js').wearOff([h],clock);if(h.life<=0)break;}
   U.plain(h);assert.deepStrictEqual(A.map(a=>v(h,a)),was,'round '+t);}
  h=hero();h.poisons={3:null,12:{state:'on',n:0},x:{state:'on'}};P.pass([h],3,mid);assert.strictEqual(P.poisoned(h),0);assert.strictEqual(h.life,50);
  h=hero();h.raised=[{attribute:'__proto__',add:5},null];U.plain(h);assert.strictEqual(({}).now,undefined);}
 console.log('roa2 poison and use tests passed');})().catch(e=>{console.error(e);process.exit(1);});

// ---------- chests ----------
{const assert=require('assert'),E=require('../roa2/roa2events.js'),P=require('../roa2/roa2poison.js'),names=['Locks'],items=[];const it=(id,name)=>{items[id-1]={id,name,type:0};};it(35,'lockpicks');it(1,'sword');it(54,'arrow');it(302,'pliers key');it(266,'skeleton key');it(120,'copper disk');
 const hero=(name,o)=>({name,class:3,life:40,astral:0,astralMax:0,money:0,items:[],attributes:{strength:{now:12},violent_temper:{now:0}},...o});
 const play=(c,answers,o={})=>{const party=o.party||[hero('Gorm'),hero('Norat',{class:9,astral:30,astralMax:30})],ctx={party,rng:()=>.5,texts:r=>r.startsWith('CHEST')?'#'+r.split('#')[1]+' %s %s %s %s':'Return',tests:[{id:1,name:'Locks',test:[1]}],items,flags:o.flags||new Set(),vars:o.vars||{},skillTest:(h,t,mod)=>({ok:!!o.skill,mod:(ctx.mod=mod)}),spellTest:(h,id,mod)=>{ctx.mod=mod;return !!o.spell;}};
  const g=E.openChest({row:5,money:3,extra:0,lock:null,trap:null,kind:4,items:[{item:1,count:1},{item:54,count:20}],...c},ctx),out=[];let r=g.next();while(!r.done){out.push(r.value.kind==='say'?r.value.text.split(' ')[0]:r.value.kind);r=g.next(r.value.kind==='say'?undefined:answers.shift());}return {out:out.join(' '),party,ctx};};
 let x=play({},[0]);assert.strictEqual(x.out,'ask #6','strength 12 is not the 15 it takes');assert.strictEqual(JSON.parse(x.ctx.vars['chest 5']).tries,1);
 x=play({kind:1},[0,0,0,12,1]);assert.strictEqual(x.out,'ask ask ask number ask #26');assert.deepStrictEqual([x.party[0].items.length,x.party[0].money,x.ctx.flags.has('chest 5')],[13,30,false],'eight arrows wait, three silver');
 x=play({kind:1},[0,8],{vars:x.ctx.vars,flags:x.ctx.flags,party:x.party});assert.strictEqual(x.out,'ask number #27');assert.ok(x.ctx.flags.has('chest 5'));assert.strictEqual(play({},[],{flags:x.ctx.flags}).out,'#3');
 assert.strictEqual(play({},[1]).out,'ask #1','no lockpicks');const thief=()=>[hero('Gorm',{items:[{slot:15,item:35}]})];x=play({},[1,2],{party:thief(),skill:true});assert.deepStrictEqual([x.out,x.ctx.mod],['ask ask #26',8]);assert.strictEqual(play({},[1],{party:thief()}).out,'ask #2');
 x=play({},[2,2],{spell:true});assert.deepStrictEqual([x.out,x.ctx.mod,x.party[1].astral],['ask ask #26',10,24]);x=play({},[2]);assert.deepStrictEqual([x.out,x.party[1].astral],['ask #5',27]);assert.strictEqual(play({},[2],{party:thief()}).out,'ask #4');
 x=play({trap:2},[0]);assert.deepStrictEqual([x.out,x.party[0].life],['ask #14',28]);x=play({trap:2},[0],{vars:x.ctx.vars});assert.deepStrictEqual([x.out,x.party[0].life],['ask #13',40],'once only');
 x=play({trap:4},[2]);assert.deepStrictEqual([x.out,P.poisoned(x.party[1])],['ask #22',9]);assert.strictEqual(play({trap:4},[0]).out,'ask #13');
 assert.strictEqual(play({kind:13,extra:302},[0]).out,'ask #6','no key, no way in');assert.strictEqual(play({kind:13,extra:302},[2],{party:[hero('Gorm',{items:[{slot:15,item:302}]})]}).out,'#16 ask #26');
 assert.strictEqual(play({lock:0,trap:4},[3]).out,'#25 ask');x=play({lock:0,kind:10},[0,2],{party:[hero('Gorm',{attributes:{strength:{now:20},violent_temper:{now:0}}})]});assert.strictEqual(x.out,'#25 ask ask #26','no skeleton key is to be had: ours, a hard way in');
 assert.strictEqual(play({kind:13,extra:306},[1,2],{party:thief(),skill:true}).ctx.mod,18,'nor an iron key');assert.ok(x.ctx.flags.has('chest 5 open')&&!play({},[3]).ctx.flags.has('chest 5 open'));
 // the keys that are to be had are given where the program gives them, and by their right names
 {const B=JSON.stringify(require('../roa2/events/blut2.js')),C=JSON.stringify(require('../roa2/events/blut3.js'));assert.ok(B.includes('"give":"pliers key"')&&B.includes('"give":"spectacled key (golden)"')&&C.includes('"give":"copper disk"'));}
 assert.strictEqual(play({lock:0},[2],{party:[hero('A',{items:[{slot:15,item:266},{slot:16,item:120}]})]}).out,'#23 ask #26');assert.strictEqual(play({lock:1},[]).out,'#28');assert.strictEqual(play({lock:1},[2],{vars:{'lowangen eolan':2}}).out,'ask #26');
 x=play({},[0],{party:[hero('Gorm',{attributes:{strength:{now:9},violent_temper:{now:12}}})]});assert.deepStrictEqual([x.out,x.party[0].life],['ask #6 #8',38],'a kick');assert.strictEqual(play({},[3]).out,'ask');
 console.log('roa2 chest tests passed');}
// every script of the page at least reads as one (a stray quote in a help line once stopped the whole game)
{const fs=require('fs'),path=require('path'),vm=require('vm'),D=path.join(__dirname,'../roa2');for(const d of [D,path.join(D,'events')])for(const f of fs.readdirSync(d).filter(f=>/\.js$/.test(f)))new vm.Script(fs.readFileSync(path.join(d,f),'utf8'),{filename:f});
 const h=fs.readFileSync(path.join(D,'roa2lab.html'),'utf8');for(const m of h.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(m[1],{filename:'roa2lab.html'});console.log('roa2 scripts read');}
