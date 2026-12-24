// ---------- Realms of Arkania 2 (Star Trail) file reader: reads the player's own game files, ships no art or maps ----------
// Our own code, written from our own notes in FORMATS.md. Nothing from the game is in this repository:
// the player picks their game folder on their own device, and the files are read in this page only.
// No drawing here (no THREE): buildLevel hands back plain arrays that a page turns into meshes.
(function(root){
'use strict';
const T437=(typeof module!=='undefined'&&module.exports)?require('./roa2text.js'):root.ROA2TEXT;  // DOS letters (umlauts); plain bytes if absent
const tch=x=>T437?T437.ch(x):String.fromCharCode(x);

const u16=(b,o)=>b[o]|b[o+1]<<8, s16=(b,o)=>{const v=u16(b,o);return v&0x8000?v-0x10000:v;},
  u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0;
const str=(b,o,n)=>{let s='';for(let i=0;i<n&&b[o+i];i++)s+=tch(b[o+i]);return s;};
const six=v=>((v&63)*255/63)|0;   // VGA colours are 6-bit; the top two bits carry flags we do not use

// ---------- the archives (STAR.DAT, RAW.DAT, FX.DAT, ...) ----------
// u16 count, then count rows of 20 bytes: u16 kind, 14-byte name, u32 offset from the end of the table.
// A block runs to the next block's offset (the last to the end of the file).
function openDat(bytes){
  const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes),n=u16(b,0),base=2+20*n;
  if(n<1||base>b.length)throw new Error('This is not a Realms of Arkania archive.');
  const list=[];
  for(let i=0;i<n;i++){const o=2+i*20;list.push({index:i,kind:u16(b,o),name:str(b,o+2,14),offset:u32(b,o+16)});}
  for(let i=0;i<n;i++){const end=i+1<n?list[i+1].offset:b.length-base;list[i].size=Math.max(0,end-list[i].offset);
    if(base+list[i].offset+list[i].size>b.length)throw new Error('This archive is cut short.');}
  const byName=new Map();for(const e of list){const k=e.name.toUpperCase();if(!byName.has(k)||!byName.get(k).size)byName.set(k,e);}
  const entry=k=>typeof k==='number'?list[k]:byName.get(String(k).toUpperCase());
  return {list,
    has:k=>!!entry(k),
    entry,
    get(k){const e=entry(k);return e?b.subarray(base+e.offset,base+e.offset+e.size):null;}};}

// ---------- 3D models (*.3D in STAR.DAT) ----------
// Each file is scrambled with a 16-byte repeating XOR key, counted from its first byte.
const KEY=[0x57,0xAF,0x5F,0xBF,0x7F,0xFE,0xFC,0xF9,0xF3,0xE6,0xCD,0x9A,0x35,0x6A,0xD5,0xAB];
function unscramble(b){const o=new Uint8Array(b.length);for(let i=0;i<b.length;i++)o[i]=b[i]^KEY[i&15];return o;}

// u16 vertex count, u16 face count, the vertices, then the faces.
// Vertex: s16 x,y,z (y points down). x=32767 starts a moving vertex: y = number of frames, z unused, then that many x,y,z.
// Face: u16 corner count, u16 flags. Flag 8: textured, then the picture's file name (ends with a 0 byte) and per corner
// u16 vertex, s16 u, s16 v (in the picture's own pixels). Without flag 8: three u16 values, then u16 vertex per corner;
// with flag 0x40 that is an invisible click place numbered by the first value, otherwise a 6-bit red, green, blue face. Faces with 1 or 2 corners only name extra frames for a moving picture.
function readModel(raw,scrambled=true){
  const b=scrambled?unscramble(raw):raw;if(b.length<4)throw new Error('model too short');
  const nv=u16(b,0),nf=u16(b,2),verts=[],faces=[];let p=4;
  const need=n=>{if(p+n>b.length)throw new Error('model cut short');};
  for(let i=0;i<nv;i++){need(6);const x=s16(b,p),y=s16(b,p+2),z=s16(b,p+4);p+=6;
    if(x===32767){const fr=[];need(6*y);for(let k=0;k<y;k++,p+=6)fr.push([s16(b,p),s16(b,p+2),s16(b,p+4)]);verts.push({pos:fr[0]||[0,0,0],frames:fr});}
    else verts.push({pos:[x,y,z]});}
  for(let i=0;i<nf;i++){need(4);const n=u16(b,p),flags=u16(b,p+2);p+=4;
    if(flags&8){let e=p;while(e<b.length&&b[e])e++;if(e>=b.length)throw new Error('model cut short');
      const tex=str(b,p,e-p).toUpperCase();p=e+1;const c=[];need(6*n);
      for(let k=0;k<n;k++,p+=6)c.push({v:u16(b,p),u:s16(b,p+2),t:s16(b,p+4)});
      faces.push({flags,tex,corners:c});}
    else{need(6+2*n);const colour=[u16(b,p),u16(b,p+2),u16(b,p+4)];p+=6;const c=[];
      for(let k=0;k<n;k++,p+=2)c.push({v:u16(b,p)});faces.push({flags,colour,corners:c});}}
  for(const f of faces)for(const c of f.corners)if(c.v>=verts.length)throw new Error('face uses a missing corner');
  return {verts,faces};}

// ---------- pictures (*.RAW in RAW.DAT): the "ROH" format ----------
// 28 bytes of copyright text, 'ROH\0', u16 last column, u16 last row, u16 colour count, that many 6-bit RGB colours,
// then (last column + 1) * (last row + 1) colour numbers, row by row from the top. The two sizes are the highest pixel
// numbers, not counts: a 168-pixel-wide wall says 167, and its faces' u values run 0 to 167. The file ends with the pixels.
function readTexture(b){
  let m=-1;for(let i=0;i+4<=Math.min(b.length,64);i++)if(b[i]===82&&b[i+1]===79&&b[i+2]===72&&b[i+3]===0){m=i;break;}
  if(m<0)throw new Error('not a ROH picture');
  const lastX=u16(b,m+4),lastY=u16(b,m+6),n=u16(b,m+8),pal=m+10,px=pal+3*n,w=lastX+1,h=lastY+1;
  if(px+w*h>b.length)throw new Error('picture cut short');
  const colours=[];for(let i=0;i<n;i++)colours.push([six(b[pal+3*i]),six(b[pal+3*i+1]),six(b[pal+3*i+2])]);
  return {w,h,lastX,lastY,colours,pixels:b.subarray(px,px+w*h)};}
// rgba: colour 0 is see-through when clear0 is set (leaves, webs, fences, grilles)
function textureRGBA(t,clear0){const o=new Uint8ClampedArray(t.w*t.h*4);
  for(let i=0;i<t.w*t.h;i++){const k=t.pixels[i],c=t.colours[k]||[255,0,255];o[i*4]=c[0];o[i*4+1]=c[1];o[i*4+2]=c[2];o[i*4+3]=clear0&&k===0?0:255;}
  return o;}

// ---------- palettes (*.AIF holding a palette): 'AIF\1', header to byte 30, then 256 6-bit RGB colours ----------
function readPalette(b){if(!b||b.length<798||str(b,0,3)!=='AIF')return null;const p=new Uint8Array(768);for(let i=0;i<768;i++)p[i]=six(b[30+i]);return p;}

// ---------- maps (*.MAD): u16 columns, u16 rows, then rows*columns u16 squares, row by row ----------
// Low byte: the square's kind (a row in the level's .CYB table). High byte: kept, not yet understood (events?).
function readMap(b){const w=u16(b,0),h=u16(b,2);if(!w||!h||4+2*w*h>b.length)throw new Error('map cut short');
  const cells=new Uint16Array(w*h);for(let i=0;i<w*h;i++)cells[i]=u16(b,4+2*i);return {w,h,cells};}

// ---------- square kinds (*.CYB): 256 rows of 3 bytes: model number, turn, flags ----------
// turn: low 2 bits are quarter turns (x,z -> -z,x each), 0x80 not yet understood (houses, trees and water have it,
// palisades do not). flags: not yet understood.
function readKinds(b){const k=[];for(let i=0;i<256;i++){const o=3*i;k.push({model:b[o]|0,turn:(b[o+1]|0)&3,mark:!!((b[o+1]|0)&0x80),flags:b[o+2]|0});}return k;}

// ---------- the level table in STAR.EXE ----------
// Rows of 18 bytes: u16 STAR.DAT numbers of the .MAD, .CYB, .DBG and .INF files, the palette and the automap's
// pictures (.NVF: one 16 x 16 picture for each square number), a u16 we do not use (the level's song), then a far pointer (offset, segment) to the level's model list. The list is rows of
// (u8 model number, u16 STAR.DAT number of a .3D file), ending at model number 255; number 254 is a gap.
// We find the rows by looking for four file numbers that name .MAD, .CYB, .DBG and .INF, so no fixed places are needed.
function findLevels(exe,star){
  const e=exe instanceof Uint8Array?exe:new Uint8Array(exe);
  if(e[0]!==0x4D||e[1]!==0x5A)throw new Error('This is not a DOS program (STAR.EXE).');
  const head=u16(e,8)*16,L=star.list,ext=i=>i<L.length?L[i].name.toUpperCase().split('.').pop():'';
  const out=[],seen=new Set();
  for(let p=0;p+18<=e.length;p++){
    if(ext(u16(e,p))!=='MAD'||ext(u16(e,p+2))!=='CYB'||ext(u16(e,p+4))!=='DBG'||ext(u16(e,p+6))!=='INF')continue;
    const lst=head+u16(e,p+16)*16+u16(e,p+14);if(lst<=0||lst>=e.length)continue;
    const models=[];let q=lst,ok=true;
    while(q+3<=e.length&&e[q]!==255){const id=e[q],f=u16(e,q+1);q+=3;if(id===254)continue;
      if(ext(f)!=='3D'){ok=false;break;}models.push({id,file:f,name:L[f].name});if(models.length>255){ok=false;break;}}
    if(!ok||!models.length)continue;
    const key=u16(e,p)+'/'+u16(e,p+2);if(seen.has(key))continue;seen.add(key);
    const nm=i=>L[i].name.toUpperCase();
    out.push({map:nm(u16(e,p)),kinds:nm(u16(e,p+2)),info:nm(u16(e,p+6)),palette:u16(e,p+8)<L.length?nm(u16(e,p+8)):null,tiles:u16(e,p+10)<L.length?nm(u16(e,p+10)):null,models,
      sky:models.some(m=>/SKY/i.test(m.name))});}
  // name them by their map, adding the kinds file where two levels share a map (Finsterkoppe town and its mine)
  const count=new Map();for(const l of out)count.set(l.map,(count.get(l.map)||0)+1);
  for(const l of out){const base=l.map.replace(/\.MAD$/,'');l.name=count.get(l.map)>1?base+' ('+l.kinds.replace(/\.CYB$/,'')+')':base;}
  return out;}

// ---------- building a level ----------
const CELL=172;
// Which sides of its square a model closes off with an upright wall: a face standing on the square's edge.
function wallSides(m){const s=new Set();
  for(const f of m.faces){if(!(f.flags&8)||f.corners.length<3)continue;const P=f.corners.map(c=>m.verts[c.v].pos);
    const ys=P.map(p=>p[1]);if(Math.max(...ys)-Math.min(...ys)<40)continue;
    if(Math.max(...ys)<=-40)continue;   // it hangs above everyone's head (the low passages of the Dwarves' city, B1HOUSE4)
    for(const [ax,sg,name] of [[0,1,'E'],[0,-1,'W'],[2,1,'S'],[2,-1,'N']])if(P.every(p=>p[ax]*sg>=CELL/2-4))s.add(name);}
  return s;}

// A square blocks the way when its model closes three or more sides with walls (houses, wall blocks, palisades),
// or when it is a pit: water and holes whose faces sink below the floor (y 60).
// The Pit's brook is waded and its basin is climbed down into (the program has events for standing in both).
const WADED=/^K5BROOK|^K5BRIDG|^K6FLOOR|^K6WATER/i;
function blocking(m,name){if(name&&WADED.test(name))return false;if(wallSides(m).size>=3)return true;
  for(const f of m.faces){if(f.corners.length<3)continue;if(f.corners.every(c=>m.verts[c.v].pos[1]>=80)&&f.corners.every(c=>Math.abs(m.verts[c.v].pos[0])<=90&&Math.abs(m.verts[c.v].pos[2])<=90)){
    const xs=f.corners.map(c=>m.verts[c.v].pos[0]),zs=f.corners.map(c=>m.verts[c.v].pos[2]);if(Math.max(...xs)-Math.min(...xs)>100&&Math.max(...zs)-Math.min(...zs)>100)return true;}}
  return false;}

// ---------- places (*.INF): up to 100 rows of 256 bytes: u16 column, u16 row, the place's name (ends at a 0 byte) ----------
// Towns list their temples, taverns, inns, shops and healers here; unused rows start with 0xFFFF.
// The square's high byte (in the .MAD) also marks these buildings and other places, such as the market.
function readPlaces(b){const out=[];if(!b)return out;
  for(let o=0;o+256<=b.length;o+=256){const x=u16(b,o),y=u16(b,o+2);if(x===0xFFFF||y===0xFFFF)continue;
    const name=str(b,o+4,120).trim();if(name&&/^[ -~]+$/.test(name))out.push({x,y,name});}
  return out;}

// Models with moving corners: doors and secret walls (16 frames, opened by the player) and things that move by
// themselves (trees in the wind, buoys, brooks). A door is told apart by its name.
const isDoorName=n=>/DOOR|SEC|GATE|BLOCK/i.test(n);
const frameCount=m=>Math.max(1,...m.verts.map(v=>v.frames?v.frames.length:1));

// emit one model into a sink {textured, flat, flicker, hotspots}, turned and moved to its square, at a frame
function emitter(raw,missing){
  const texSize=new Map(),size=name=>{if(!texSize.has(name)){let s=null;const b=raw&&raw.get(name);if(b){try{const t=readTexture(b);s=[Math.max(1,t.lastX),Math.max(1,t.lastY)];}catch(e){}}if(!s)missing.add(name);texSize.set(name,s);}return texSize.get(name);};
  return function emit(m,ox,oz,turn,frame,sink){
    const rot=p=>{let x=-p[0],z=p[2];for(let k=0;k<turn;k++){const t=x;x=-z;z=t;}return [ox+x,-p[1],oz+z];};
    const at=v=>v.frames?v.frames[Math.min(frame,v.frames.length-1)]:v.pos;
    const used=new Set(),F=m.faces;
    for(let i=0;i<F.length;i++){const f=F[i];if(f.corners.length<3||used.has(i))continue;
      const P=f.corners.map(c=>rot(at(m.verts[c.v])));
      if(f.flags&0x40){if(sink.hotspots)sink.hotspots.push({model:m.name,id:f.colour[0],corners:P});continue;}  // a place to click, not drawn
      if(!(f.flags&8)){const c=f.colour.map(v=>six(v)/255);for(let k=1;k+1<P.length;k++)for(const j of [0,k+1,k]){sink.flat.pos.push(...P[j]);sink.flat.col.push(...c);}continue;}
      // frames of a moving picture: later faces on the very same corners, and the one- or two-corner faces right after
      // (the same corners in the opposite order are the face's back, with its own picture: both are drawn one-sided)
      const key=f.corners.map(c=>c.v).sort((x,y)=>x-y).join(','),order=f.corners.map(c=>c.v).join(','),frames=[f];let backed=false;
      for(let j=0;j<F.length;j++){const g=F[j];if(j===i||!(g.flags&8)||g.corners.length<3)continue;
        if(g.corners.map(c=>c.v).sort((x,y)=>x-y).join(',')!==key)continue;
        if(!sameTurn(g.corners.map(c=>c.v),f.corners.map(c=>c.v)))backed=true;
        else if(j>i&&stem(g.tex)===stem(f.tex)){frames.push(g);used.add(j);}}
      // a different picture on the same corners, the same way round, lies on top (moss on a wall): drawn in front
      const over=F.slice(0,i).some(g=>(g.flags&8)&&g.corners.length>=3&&sameTurn(g.corners.map(c=>c.v),f.corners.map(c=>c.v))&&stem(g.tex)!==stem(f.tex));
      for(let j=i+1;j<F.length&&F[j].corners.length<3;j++)if(F[j].flags&8){frames.push(F[j]);used.add(j);}
      const sizes=frames.map(g=>size(g.tex));if(!sizes[0])continue;
      const uvOf=(g,s,j)=>{const c=g.corners.length>=3?g.corners[j]:f.corners[j];return [c.u/s[0],c.t/s[1]];};
      if(frames.every(g=>g.tex===f.tex))frames.length=1;
      if(frames.length===1){const gk=f.tex+(backed?'#front':'')+(over?'#over':'');let g=sink.textured.get(gk);if(!g){g={tex:f.tex,front:backed,over,pos:[],uv:[],clear0:false};sink.textured.set(gk,g);}if(f.flags&0x10)g.clear0=true;
        for(let k=1;k+1<P.length;k++)for(const j of [0,k+1,k]){g.pos.push(...P[j]);g.uv.push(...uvOf(f,sizes[0],j));}}
      else{const names=frames.map((g,k)=>sizes[k]?g.tex:f.tex),fk=names.join('|');let g=sink.flicker.get(fk);
        if(!g){g={frames:names,pos:[],uv:names.map(()=>[]),clear0:false};sink.flicker.set(fk,g);}if(f.flags&0x10)g.clear0=true;
        for(let k=1;k+1<P.length;k++)for(const j of [0,k+1,k]){g.pos.push(...P[j]);frames.forEach((h,q)=>g.uv[q].push(...uvOf(h,sizes[q]||sizes[0],j)));}}}};}
// true when two corner lists go round the same way (one is a rotation of the other)
const stem=n=>n.replace(/\.RAW$/,'').replace(/\d+$/,'');   // SMOKE2, SMOKE3 -> SMOKE: frames of one picture
function sameTurn(a,b){if(a.length!==b.length)return false;const k=b.indexOf(a[0]);if(k<0)return false;return a.every((v,i)=>v===b[(k+i)%b.length]);}
const newSink=()=>({textured:new Map(),flat:{pos:[],col:[]},flicker:new Map(),hotspots:[]});

// buildLevel(star, raw, level) -> plain arrays, in game units, y up:
//   textured: Map(key -> {tex, front, pos:[], uv:[], clear0}); front: draw one-sided (counter-clockwise faces the viewer); over: lies on another face, draw in front
//   flat: {pos:[], col:[]}   flicker: Map(key -> {frames:[picture names], pos:[], uv:[[] per frame], clear0}) moving pictures (water, fire)
//   movers: [{cell, column, row, name, door, frames, geometry(frame) -> sink}] models with moving corners, drawn by the page
//   hotspots: [{model, id, corners}] the invisible click places (doors, chests, wells)
//   places: [{x, y, name}] named buildings from the .INF   sky: a sink or null (centred on the viewer by the page)
//   solid: Uint8Array(w*h): 1 blocks, 2 a closed door   start: {x,z,angle}   missing: names not found
// World x = column*172 - model x (a model's own x runs west: with it the other way every house front came out
// mirrored against the original, whose temple in Kvirasim has its door on the left), world y = -model y (up), world z = row*172 + model z (south). The game's
// axes are east, down, south; flipping only y gives three.js the same layout, not a mirror image. Checked against the
// clue book's town maps, and by houses: with this turn direction 787 of 790 house fronts face a street.
function buildLevel(star,raw,level){
  const map=readMap(star.get(level.map)),kinds=readKinds(star.get(level.kinds));
  const pal=level.palette?readPalette(star.get(level.palette)):null;
  const models=new Map(),missing=new Set(),blocks=new Map();
  for(const m of level.models){try{const r=readModel(star.get(m.file));models.set(m.id,{...r,name:m.name});blocks.set(m.id,blocking(r,m.name));}catch(e){missing.add(m.name);}}
  const emit=emitter(raw,missing),sink=newSink(),solid=new Uint8Array(map.w*map.h),movers=[];
  const isSky=id=>{const m=models.get(id);return m&&/SKY/i.test(m.name);};
  // level.cellModels: {square index: model} for squares the game's events have changed (a floor dropped, a wall opened)
  const changed=level.cellModels||{};
  for(let r=0;r<map.h;r++)for(let c=0;c<map.w;c++){const i=r*map.w+c,k0=kinds[map.cells[i]&255],k=changed[i]!=null?{...k0,model:changed[i]}:k0,m=models.get(k.model);
    if(changed[i]!=null?(m&&wallSides(m).size>=3):blocks.get(k.model))solid[i]=1;
    if(!m||isSky(k.model))continue;
    const n=frameCount(m);
    if(n>1){const door=isDoorName(m.name);if(door)solid[i]=2;
      movers.push({cell:i,column:c,row:r,name:m.name,door,frames:n,geometry:f=>{const s=newSink();emit(m,c*CELL,r*CELL,k.turn,f,s);return s;}});
      continue;}
    emit(m,c*CELL,r*CELL,k.turn,0,sink);}
  let sky=null;const sk=level.models.find(m=>/SKY/i.test(m.name));
  if(sk&&models.has(sk.id)){sky=newSink();emit(models.get(sk.id),0,0,0,0,sky);}
  const places=readPlaces(star.get(level.info)).filter(p=>p.x<map.w&&p.y<map.h);
  // start: the open square nearest the middle (the game's own start squares come from its scripts, not read yet)
  let best=-1,bd=1e9;const cx=(map.w-1)/2,cz=(map.h-1)/2;
  for(let r=1;r<map.h-1;r++)for(let c=1;c<map.w-1;c++){const i=r*map.w+c;if(solid[i])continue;
    const kind=kinds[map.cells[i]&255];if(!models.has(kind.model))continue;
    const open=[i-1,i+1,i-map.w,i+map.w].filter(j=>solid[j]!==1).length;if(open<2)continue;   // a shut door counts as a way on
    const d=(c-cx)**2+(r-cz)**2;if(d<bd){bd=d;best=i;}}
  // face the longest open view: angle 0 looks north (up the map), then west, south, east (three.js turns left for +angle)
  let angle=0;if(best>=0){let far=-1;const c0=best%map.w,r0=Math.floor(best/map.w);
    for(const [k,dc,dr] of [[0,0,-1],[1,-1,0],[2,0,1],[3,1,0]]){let n=0,c=c0+dc,r=r0+dr;
      while(c>=0&&r>=0&&c<map.w&&r<map.h&&!solid[r*map.w+c]){n++;c+=dc;r+=dr;}if(n>far){far=n;angle=k*Math.PI/2;}}}
  const start=best<0?{x:0,z:0,angle:0}:{x:(best%map.w)*CELL,z:Math.floor(best/map.w)*CELL,angle};
  return {w:map.w,h:map.h,cell:CELL,map,kinds,textured:sink.textured,flat:sink.flat,flicker:sink.flicker,hotspots:sink.hotspots,
    movers,places,sky,solid,start,models,missing:[...missing],palette:pal,floorY:-60};}

// ---------- ways between levels ----------
// The game's own links are in its program code, which we do not read. We link levels by their stair models instead:
// a stair going down (its model reaches below the floor) leads to the level of the same dungeon that has a stair going
// up on the same square or next to it, and back. Checked on the dwarf mine, the final dungeon and the Blood Peaks:
// the stairs of one level sit on or beside the stairs of the next. Holes, pits and chasms drop you to the level below.
// Exits, gates and the towns' travel squares lead out to the overland map, which is not built yet.
const LINK_KINDS=[[/STAI/,'stairs'],[/HOLE|PIT|ABYSS|FALLIN/,'hole'],[/TELE/,'teleport'],[/EXIT|TRAVEL|PORTAL|PORT0/,'out']];
function linkKind(name){for(const [re,k] of LINK_KINDS)if(re.test(name))return k;return null;}
const groupOf=l=>l.kinds.replace(/\.CYB$/,'').replace(/\d.*$/,'');
function levelLinks(star,l){const m=readMap(star.get(l.map)),k=readKinds(star.get(l.kinds)),out=[];const ext=new Map();
  for(const x of l.models){const kind=linkKind(x.name.toUpperCase());if(!kind)continue;let dir=null;
    if(kind==='stairs'){try{const md=readModel(star.get(x.file)),ys=md.verts.map(v=>v.pos[1]);dir=Math.max(...ys)>=150?'down':Math.min(...ys)<=-150?'up':null;}catch(e){}}
    ext.set(x.id,{kind,dir,name:x.name});}
  for(let i=0;i<m.cells.length;i++){const e=ext.get(k[m.cells[i]&255].model);if(e)out.push({column:i%m.w,row:Math.floor(i/m.w),kind:e.kind,dir:e.dir,model:e.name});}
  return {w:m.w,h:m.h,cells:m.cells,kinds:k,links:out};}
// linkLevels(star, levels): sets level.links = [{column,row,kind,dir,model,to:{level,column,row}|null}]
function linkLevels(star,levels){
  const info=levels.map(l=>{try{return levelLinks(star,l);}catch(e){return {links:[]};}});
  levels.forEach((l,i)=>{l.links=info[i].links;l.group=groupOf(l);});
  for(const l of levels)for(const s of l.links)s.to=null;
  const near=(a,b)=>Math.max(Math.abs(a.column-b.column),Math.abs(a.row-b.row));
  const downs=i=>levels[i].links.filter(s=>s.kind==='stairs'&&s.dir==='down'&&!s.to),ups=i=>levels[i].links.filter(s=>s.kind==='stairs'&&s.dir==='up'&&!s.to);
  const join=(i,s,j,t,guess)=>{s.to={level:j,column:t.column,row:t.row,guess};t.to={level:i,column:s.column,row:s.row,guess};};
  const pairsOf=fn=>{const out=[];levels.forEach((l,i)=>levels.forEach((o,j)=>{if(i!==j&&l.group===o.group)fn(i,j,out);}));return out;};
  // 1. two or more stairs line up after shifting one map against the other (the Blood Peaks' levels sit at different places in their maps)
  for(const p of pairsOf((i,j,out)=>{const D=downs(i),U=ups(j);const tried=new Set();
      for(const s of D)for(const t of U){const dc=t.column-s.column,dr=t.row-s.row,key=dc+','+dr;if(tried.has(key))continue;tried.add(key);
        const m=[];for(const a of D){const b=U.find(b=>!m.some(x=>x[1]===b)&&Math.max(Math.abs(b.column-a.column-dc),Math.abs(b.row-a.row-dr))<=1);if(b)m.push([a,b]);}
        if(m.length>=2)out.push({n:m.length,i,j,m});}}).sort((a,b)=>b.n-a.n))
    if(p.m.every(([s,t])=>!s.to&&!t.to))for(const [s,t] of p.m)join(p.i,s,p.j,t,false);
  // 2. single stairs on the same square or next to it, nearest first
  for(const p of pairsOf((i,j,out)=>{for(const s of downs(i))for(const t of ups(j)){const d=near(s,t);if(d<=1)out.push({d,i,s,j,t});}}).sort((a,b)=>a.d-b.d))
    if(!p.s.to&&!p.t.to)join(p.i,p.s,p.j,p.t,false);
  // 3. a guess: two levels left with the same number of unpaired stairs, down on one and up on the other, are paired nearest first
  for(const p of pairsOf((i,j,out)=>{const D=downs(i),U=ups(j);if(D.length&&D.length===U.length&&levels.filter((o,k)=>k!==i&&k!==j&&o.group===levels[i].group&&ups(k).length).length===0)
      for(const s of D)for(const t of U)out.push({d:near(s,t),i,s,j,t});}).sort((a,b)=>a.d-b.d))
    if(!p.s.to&&!p.t.to)join(p.i,p.s,p.j,p.t,true);
  // holes drop to the level the down stairs lead to, onto the same spot
  levels.forEach(l=>{const below=l.links.find(s=>s.dir==='down'&&s.to);for(const s of l.links)if(s.kind==='hole'&&below)s.to={level:below.to.level,column:s.column,row:s.row,fall:true};});
  return levels;}

const api={linkLevels,linkKind,sameTurn,readPlaces,blocking,openDat,unscramble,readModel,readTexture,textureRGBA,readPalette,readMap,readKinds,findLevels,buildLevel,wallSides,CELL,KEY};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ROA2=api;
})(typeof window!=='undefined'?window:globalThis);
