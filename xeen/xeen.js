// ---------- World of Xeen reader: reads the player's own game files, ships nothing from the game ----------
// Our own code, written from the file layouts as we found them in the player's files (see xeen/FORMATS.md).
// Reads: CC and CUR archives, palettes, sprites, maps (maze .dat), map contents (.mob) and the monster list.
(function(root){
'use strict';

// ---------- archives (.CC game data, .CUR starting state) ----------
// Names are not stored, only a 16-bit number made from the name.
function nameId(name){name=String(name).toUpperCase();let t=name.charCodeAt(0)&0xFFFF;
 for(let i=1;i<name.length;i++){t=((t<<9)|(t>>>7))&0xFFFF;t=(t+name.charCodeAt(i))&0xFFFF;}return t;}

function readCC(bytes,label){
 const u8=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes),name=label||'This file';
 if(u8.length<10)throw new Error(name+' is too small to be a Xeen archive.');
 const n=u8[0]|u8[1]<<8;if(!n||2+n*8>u8.length)throw new Error(name+' is not a Xeen archive (or is damaged).');
 // the index is scrambled with a simple rolling key
 const ix=new Uint8Array(n*8);let k=0xAC;
 for(let i=0;i<ix.length;i++){const b=u8[2+i];ix[i]=((((b<<2)|(b>>>6))&0xFF)+k)&0xFF;k=(k+0x67)&0xFF;}
 const entries=new Map();let bad=0;
 for(let i=0;i<n;i++){const o=i*8,id=ix[o]|ix[o+1]<<8,pos=ix[o+2]|ix[o+3]<<8|ix[o+4]<<16,size=ix[o+5]|ix[o+6]<<8;
  if(pos+size>u8.length){bad++;continue;}entries.set(id,{pos,size});}
 if(bad>n/4)throw new Error(name+' is not a Xeen archive (or is damaged).');
 // game data (.CC) is also scrambled byte by byte; the starting state (.CUR) is not
 const xor=/\.CUR$/i.test(name)?0:0x35;
 return {label:name,count:n,entries,xor,
  has(nm){return entries.has(nameId(nm));},
  getId(id){const e=entries.get(id);if(!e)return null;const out=u8.slice(e.pos,e.pos+e.size);if(xor)for(let i=0;i<out.length;i++)out[i]^=xor;return out;},
  get(nm){const e=entries.get(nameId(nm));if(!e)return null;const out=u8.slice(e.pos,e.pos+e.size);if(xor)for(let i=0;i<out.length;i++)out[i]^=xor;return out;}};}

// ---------- the CD version's disc image (GAME1.GOG): an ordinary CD-ROM image, whose GAME folder holds the CD's own XEEN.CC and DARK.CC ----------
// at(offset, length) gives a piece of the file, so a 40 MB image is not read whole. Returns [{name, bytes}] for the names asked for.
async function readDisc(at,want){
 const head=await at(0,16),raw=head[0]===0&&head[1]===255&&head[10]===255&&head[11]===0,SZ=raw?2352:2048,SKIP=raw?(head[15]===2?24:16):0;   // raw sectors carry a header round their 2048 bytes
 const read=async(lba,size)=>{const n=Math.ceil(size/2048),b=await at(lba*SZ,n*SZ),out=new Uint8Array(n*2048);if(!raw)return b.subarray(0,size);for(let i=0;i<n;i++)out.set(b.subarray(i*SZ+SKIP,i*SZ+SKIP+2048),i*2048);return out.subarray(0,size);};
 const u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0,vol=await read(16,2048);
 if(String.fromCharCode(...vol.subarray(1,6))!=='CD001')throw new Error('This is not a CD-ROM image.');
 const out=[],dirs=[[u32(vol,158),u32(vol,166)]];
 for(let d=0;d<dirs.length&&d<64;d++){const b=await read(...dirs[d]);
  for(let p=0;p<b.length;){const n=b[p];if(!n){p=(Math.floor(p/2048)+1)*2048;continue;}const name=String.fromCharCode(...b.subarray(p+33,p+33+b[p+32])).split(';')[0].toUpperCase(),lba=u32(b,p+2),size=u32(b,p+10);
   if(b[p+32]>1||name>' '){if(b[p+25]&2)dirs.push([lba,size]);else if(want.includes(name)&&!out.some(o=>o.name===name))out.push({name,bytes:await read(lba,size)});}p+=n;}}
 return out;}

// ---------- palette: 256 colours, 0-63 per channel ----------
function readPalette(b){const p=new Uint8Array(768);for(let i=0;i<768;i++)p[i]=Math.min(255,Math.round((b[i]&63)*255/63));return p;}

// ---------- sprites ----------
// A sprite file is a list of frames; each frame is one or two picture pieces ("cells") drawn on top of each other.
const STEPS=[0,1,1,1,2,2,3,3,0,-1,-1,-1,-2,-2,-3,-3];
function readSprite(b){
 if(!b||b.length<6)throw new Error('A picture in these files is damaged.');
 const n=b[0]|b[1]<<8,frames=[];
 for(let i=0;i<n;i++){const o=2+i*4;if(o+4>b.length)break;frames.push([b[o]|b[o+1]<<8,b[o+2]|b[o+3]<<8]);}
 function cell(off,put){
  if(off+8>b.length)return [0,0];
  const xo=b[off]|b[off+1]<<8,w=b[off+2]|b[off+3]<<8,yo=b[off+4]|b[off+5]<<8,h=b[off+6]|b[off+7]<<8;let p=off+8,y=yo;
  while(y<yo+h&&p<b.length){
   const len=b[p++];
   if(len===0){y+=b[p++]+1;continue;}          // run of empty lines
   let x=xo+b[p++],used=1;
   while(used<len&&p<b.length){
    const op=b[p++];used++;const cmd=op>>5,n5=op&31;
    if(cmd<2){for(let i=0;i<=op;i++)put(x++,y,b[p++]);used+=op+1;}                       // plain pixels
    else if(cmd===2){const c=b[p++];used++;for(let i=0;i<n5+3;i++)put(x++,y,c);}            // one colour repeated
    else if(cmd===3){const back=b[p]|b[p+1]<<8;p+=2;const q=p-back;used+=2;   // distance counts back from after the two bytes (checked against the real game)
    for(let i=0;i<n5+4;i++)put(x++,y,b[q+i]);} // copy earlier bytes
    else if(cmd===4){const c1=b[p++],c2=b[p++];used+=2;for(let i=0;i<n5+2;i++){put(x++,y,c1);put(x++,y,c2);}} // two colours alternating
    else if(cmd===5){x+=n5+1;}                                                              // see-through gap
    else{const n3=op&7,s=(op>>2)&14;let c=b[p++];used++;for(let i=0;i<n3+3;i++){put(x++,y,c&255);c+=STEPS[s+(i&1)];}} // colour ramp
   }
   y++;}
  return [xo+w,yo+h,yo,xo,w];}
 return {count:frames.length,frames,
  // returns {w,h,index:Uint8Array,alpha:Uint8Array} or null for an empty frame
  /* one: just the first (0) or the second (1) of a frame's two pictures */
  frame(i,one){let f=frames[i];if(!f)return null;if(one!=null){if(one&&(!f[1]||f[1]===f[0]))return null;f=[f[one],0];}const px=[];const put=(x,y,c)=>{if(x>=0&&y>=0&&x<1024&&y<1024)px.push(x,y,c);};
   let [w,h,top,left,wide]=cell(f[0],put);if(f[1]&&f[1]!==f[0]){const [w2,h2]=cell(f[1],put);w=Math.max(w,w2);h=Math.max(h,h2);}
   if(w>1024||h>1024){w=0;h=0;}   // a damaged header (one INTRO.CC picture claims 29955 x 29959): size it from the pixels drawn instead
   if(!px.length)return null;
   for(let i=0;i<px.length;i+=3){w=Math.max(w,px[i]+1);h=Math.max(h,px[i+1]+1);}
   const index=new Uint8Array(w*h),alpha=new Uint8Array(w*h);
   for(let i=0;i<px.length;i+=3){const o=px[i+1]*w+px[i];index[o]=px[i+2];alpha[o]=255;}
   return {w,h,index,alpha,top:top|0,left:Math.min(1023,left|0),wide:Math.min(1023-Math.min(1023,left|0),wide|0)};}};}   /* top: how far down its first line starts; left and wide: where its own frame lies (it is mirrored and shrunk about that) */

// RGBA pixels for a frame, with optional crop of the drawn area
function frameRGBA(fr,pal){const out=new Uint8ClampedArray(fr.w*fr.h*4);
 for(let i=0;i<fr.w*fr.h;i++){if(!fr.alpha[i])continue;const c=fr.index[i]*3;out[i*4]=pal[c];out[i*4+1]=pal[c+1];out[i*4+2]=pal[c+2];out[i*4+3]=255;}return out;}
function bounds(fr){let x0=fr.w,y0=fr.h,x1=-1,y1=-1;
 for(let y=0;y<fr.h;y++)for(let x=0;x<fr.w;x++)if(fr.alpha[y*fr.w+x]){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
 return x1<0?null:{x:x0,y:y0,w:x1-x0+1,h:y1-y0+1};}

// ---------- maps ----------
// Each map file covers 16 x 16 squares and names the maps to its north, east, south and west.
const TERRAIN=['town','cave','towr','cstl','dung','scfi'];
const SURFACES=['water','dirt','grass','snow','swamp','lava','desert','road','dwater','tflr','sky','croad','sewer','cloud','scortch','space'];
const OUTDOOR_WALLS=[null,'mount','ltree','dtree','grass','snotree','dsnotree','snomnt','dedltree','mount','lavamnt','palm','dmount','dedltree','dedltree','dedltree'];
function mazeName(id){return 'maze'+(id>=100?'x':'0')+String(id%1000).padStart(3,'0');}
function readMaze(b,id){
 if(!b||b.length<830)return null;
 const u16=o=>b[o]|b[o+1]<<8;
 const wall=new Uint16Array(256);for(let i=0;i<256;i++)wall[i]=u16(i*2);
 const m={id,wall,cell:b.slice(512,768),number:u16(768),
  north:u16(770),east:u16(772),south:u16(774),west:u16(776),flags:u16(778),flags2:u16(780),
  wallTypes:Array.from(b.slice(782,798)),surfaceTypes:Array.from(b.slice(798,814)),floorType:b[814]};
 m.outdoors=!!(m.flags2&0x8000);m.dark=!!(m.flags2&0x4000);   // dark: the game shows nothing at all here without a Light spell
 m.style=TERRAIN[b[826]]||'town';   // indoor wall style
 m.locks={pick:b[818],grate:b[821],door:b[822],trap:b[825],chest:b[819],run:b[823]};   /* how hard this map's locks, chests and doors are (doors.js; thin walls go by the door's number), and how likely the party is to get away from a fight here, in a hundred. 820: not seen in use */
 m.run=[b[815],b[824]];m.wallKind=b[826];   // where Time Distortion (and running from a fight) puts the party on this map
 return m;}
// one square: walls are 4 bits each (west, south, east, north from low to high); y grows northward
function square(m,x,y){const v=m.wall[y*16+x],c=m.cell[y*16+x];
 return {raw:v,west:v&15,south:(v>>4)&15,east:(v>>8)&15,north:(v>>12)&15,
  surface:v&15,env:(v>>4)&15,feature:(v>>8)&15,   // outdoor meaning of the same bits
  flags:c,floor:c&7};}   // the low 3 bits pick the surface (as the 3D floor reads them); bit 3 and up are flags

// .mob: which objects and monsters stand where (positions may run into neighbouring maps)
function readMob(b){
 if(!b||b.length<48)return null;
 // 16 slots each, kept in place: a record's index points at its slot, and an empty slot (255) can sit between used ones
 const list=o=>Array.from(b.slice(o,o+16),v=>v===255?undefined:v);
 const out={objectSprites:list(0),monsterTypes:list(16),wallSprites:list(32),objects:[],monsters:[],wallItems:[]};
 let p=48;const s8=v=>v>127?v-256:v;
 for(const key of ['objects','monsters','wallItems']){
  while(p+4<=b.length){if(b[p]===255&&b[p+1]===255&&b[p+2]===255&&b[p+3]===255){p+=4;break;}
   out[key].push({x:s8(b[p]),y:s8(b[p+1]),i:b[p+2],dir:b[p+3]});p+=4;}}
 return out;}

// monster list (xeen.mon / dark.mon): 60 bytes each: name (16), experience (4 bytes at 16), hit points (2 at 20), armour 22, speed 23,
// attacks 24, strikes (2 at 26), damage per strike 28, gold (2 at 42), picture number 47
function readMonsters(b){const out=[];if(!b)return out;
 for(let o=0;o+60<=b.length;o+=60){let nm='';for(let i=0;i<16&&b[o+i];i++)nm+=String.fromCharCode(b[o+i]);
  out.push({name:nm,index:o/60,image:b[o+47],exp:(b[o+16]|b[o+17]<<8|b[o+18]<<16|b[o+19]<<24)>>>0,hp:b[o+20]|b[o+21]<<8,ac:b[o+22],speed:b[o+23],attacks:b[o+24],
   strikes:b[o+26]|b[o+27]<<8,damage:b[o+28],dmgType:b[o+29],special:b[o+30],hitChance:b[o+31],ranged:!!b[o+32],look:b[o+49],kind:b[o+33],hates:b[o+25],resist:Array.from(b.slice(o+34,o+41)),gold:b[o+42]|b[o+43]<<8,gems:b[o+44],sways:!!b[o+48],drop:b[o+45],flying:!!b[o+46],growl:b[o+50],voc:(()=>{let v='';for(let i=51;i<60&&b[o+i];i++)v+=String.fromCharCode(b[o+i]);return v;})()});}   /* voc: the attack sound's name */   /* dmgType: 0 physical, 1 magic, 2 fire, 3 lightning, 4 cold, 5 poison, 6 energy; ranged: shoots from afar */
 return out;}

// ---------- map events (maze*.evt) and their text (aaze*.txt) ----------
// each line: length, x, y, direction (0-3, 4 = any), line number, command, then the command's bytes.
// lines on one square form a small program; x,y count from the map's corner and may run past 15.
function readEvents(b){const out=[];if(!b)return out;let p=0;const s8=v=>v>127?v-256:v;
 while(p<b.length){const n=b[p];if(n<5||p+1+n>b.length)break;
  out.push({x:s8(b[p+1]),y:s8(b[p+2]),dir:b[p+3],line:b[p+4],op:b[p+5],p:Array.from(b.slice(p+6,p+1+n))});p+=1+n;}
 return out;}
function readTexts(b){if(!b)return [];let s='';for(const v of b)s+=String.fromCharCode(v);return s.split('\0').map(cleanText);}
// the game marks colours and columns with a control character and digits; keep just the words
/* the same words with their lettering codes, for the original's own windows */
function readRaw(b){if(!b)return [];let s='';for(const v of b)s+=String.fromCharCode(v);return s.split('\0');}
function cleanText(t){return t.replace(/\x03[clr]/g,'').replace(/\n?\t\d{3}/g,' ').replace(/[\x01-\x09\x0b-\x1f]\d{0,3}/g,'').trim();}
function textName(id){return 'aaze'+(id>=100?'x':'0')+String(id%1000).padStart(3,'0')+'.txt';}

// ---------- the party (maze.chr: 30 characters of 354 bytes; maze.pty: who is in the party, where, money) ----------
const CLASSES=['Knight','Paladin','Archer','Cleric','Sorcerer','Robber','Ninja','Barbarian','Druid','Ranger'];
const RACES=['Human','Elf','Dwarf','Gnome','Half-orc'];
const STATS=['Might','Intellect','Personality','Endurance','Speed','Accuracy','Luck'];
/* one character record (354 bytes) of MAZE.CHR; null for an empty place */
function readCharacter(chr,k){const u16=(b,o)=>b[o]|b[o+1]<<8,o=k*354;   /* town: the map of the tavern where a hero not in the party waits, and its side */
 if(!chr||o+354>chr.length)return null;
 let name='';for(let j=0;j<16&&chr[o+j];j++)name+=String.fromCharCode(chr[o+j]);if(!name.trim())return null;
 return {slot:k,town:u16(chr,o+340),townSide:chr[o+18]?'dark':'clouds',name,female:!!chr[o+16],race:RACES[chr[o+17]]||'?',cls:CLASSES[chr[o+19]]||'?',
  stats:STATS.map((n,j)=>({name:n,value:chr[o+20+j*2]})),level:chr[o+35],hp:(u16(chr,o+342)<<16)>>16,sp:u16(chr,o+344),
  /* skills (18 at 39), awards (64 at 57: low and high nibble), experience (4 at 348), the year of birth (2 at 346) */
  skills:Array.from(chr.slice(o+39,o+57)).map(v=>v?1:0),awards:Array.from(chr.slice(o+57,o+121)).flatMap((v,i)=>[[i,v&15],[i+64,v>>4]]).filter(a=>a[1]).map(a=>a[0]),
  /* how well it withstands fire, electricity, cold, poison, energy and magic (from 311, two bytes each: its own, and for now), by the scripts' numbers 52 to 57 */
  res:Object.fromEntries([0,4,2,6,8,10].map((q,i)=>[52+i,chr[o+311+q]])),bornDay:chr[o+37]||1,
  exp:(chr[o+348]|chr[o+349]<<8|chr[o+350]<<16|chr[o+351]<<24)>>>0,born:u16(chr,o+346),
  /* the spell book: 39 flags at 121, in the order of the school's list */
  book:Array.from(chr.slice(o+121,o+160)),ready:chr[o+164],quickDo:chr[o+165]&3,
  /* belongings: weapons at 166, armour 202, jewellery 238, other things 274; 9 slots of 4 bytes: material, item (from 1), bonus, worn (0 = carried) */
  gear:['weapons','armour','jewellery','other'].map((cat,c)=>{const g=[];for(let s=0;s<9;s++){const q=o+166+c*36+s*4;if(chr[q+1])g.push({cat,mat:chr[q],id:chr[q+1],bonus:chr[q+2],worn:chr[q+3],v:2});}return g;}).flat()};}
/* everyone in MAZE.CHR: the game's ready-made adventurers wait at the inns */
function readRoster(chr){const out=[];if(!chr)return out;for(let k=0;k*354+354<=chr.length;k++){const c=readCharacter(chr,k);if(c)out.push(c);}return out;}
function readParty(chr,pty){if(!chr||!pty)return null;
 const u16=(b,o)=>b[o]|b[o+1]<<8,u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0,s8=v=>v>127?v-256:v,members=[];
 /* the size stands twice (bytes 0 and 1), then the heroes' numbers in marching order. Day, year, minutes since midnight and food: checked against the game's own Info and Quick Reference screens */
 for(let i=0;i<pty[0]&&i<8;i++){const c=readCharacter(chr,pty[2+i]);if(c)members.push(c);}
 return {members,dir:pty[10]&3,x:s8(pty[11]),y:s8(pty[12]),map:pty[13],gold:u32(pty,638),gems:u32(pty,642),day:u16(pty,612),year:u16(pty,614),minutes:u16(pty,616),food:u16(pty,618)};}

// ---------- a side of the world: all its maps, joined into areas ----------
function readSide(cc,cur,label){
 const mazes=new Map();
 for(let id=1;id<256;id++){const b=cur.get(mazeName(id)+'.dat');const m=b&&readMaze(b,id);
  if(m&&m.number===id){m.mob=readMob(cur.get(mazeName(id)+'.mob'));mazes.set(id,m);}}
 // join maps that point at each other into areas laid out on a grid
 const placed=new Map(),areas=[];
 for(const [id,m] of mazes){if(placed.has(id))continue;
  if(!m.outdoors&&!m.wall.some(v=>v))continue;   // empty slot
  const area={id,outdoors:m.outdoors,style:m.style,mazes:[]},q=[[id,0,0]];placed.set(id,area);
  while(q.length){const [i,gx,gy]=q.pop(),mm=mazes.get(i);area.mazes.push({id:i,gx,gy,maze:mm});
   for(const [k,dx,dy] of [['north',0,1],['east',1,0],['south',0,-1],['west',-1,0]]){const j=mm[k],n=mazes.get(j);
    if(n&&!placed.has(j)&&n.outdoors===mm.outdoors&&!area.mazes.some(a=>a.gx===gx+dx&&a.gy===gy+dy)&&!q.some(a=>a[1]===gx+dx&&a[2]===gy+dy)){placed.set(j,area);q.push([j,gx+dx,gy+dy]);}}}
  const minx=Math.min(...area.mazes.map(a=>a.gx)),miny=Math.min(...area.mazes.map(a=>a.gy));
  for(const a of area.mazes){a.gx-=minx;a.gy-=miny;}
  area.w=(Math.max(...area.mazes.map(a=>a.gx))+1)*16;area.h=(Math.max(...area.mazes.map(a=>a.gy))+1)*16;
  areas.push(area);}
 areas.sort((a,b)=>(b.outdoors-a.outdoors)||(b.mazes.length-a.mazes.length)||(a.id-b.id));
 return {label,cc,cur,mazes,areas};}

const XEEN={readDisc,readParty,readCharacter,readRoster,CLASSES,RACES,STATS,readEvents,readTexts,readRaw,cleanText,textName,nameId,readCC,readPalette,readSprite,frameRGBA,bounds,readMaze,readMob,readMonsters,readSide,square,mazeName,TERRAIN,SURFACES,OUTDOOR_WALLS};
if(typeof module!=='undefined'&&module.exports)module.exports=XEEN;else root.XEEN=XEEN;
})(typeof self!=='undefined'?self:this);
