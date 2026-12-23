/* Thunderscape file reader for the Rabblings Engine (see FORMATS.md). Our own code, written from studying the files.
   Reads THUNDER.DAT (lump archive), palettes, floors, walls, sprites, and the 64x64 MAP files.
   Nothing from the game is stored here: players load their own files. */
(function(root){
const u16=(b,o)=>b[o]|b[o+1]<<8, u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0;

/* THUNDER.DAT: u16 count, u32 directory offset; entries of (u32 offset, u32 size, u32 name offset from the directory) */
function readDat(b){
  const n=u16(b,0),dir=u32(b,2),lumps=[],byName=new Map();
  for(let i=0;i<n;i++){const e=dir+i*12,off=u32(b,e),size=u32(b,e+4),no=u32(b,e+8);let s='';
    for(let k=dir+no;k<b.length&&b[k];k++)s+=String.fromCharCode(b[k]);
    const l={name:s,off,size,data:size?b.subarray(off,off+size):null};lumps.push(l);if(!byName.has(s.toLowerCase()))byName.set(s.toLowerCase(),l);}
  return {lumps,get:n=>{const l=byName.get(n.toLowerCase());return l&&l.data;},section:(a)=>{const s=lumps.findIndex(l=>l.name==='start'+a),e=lumps.findIndex(l=>l.name==='end'+a);return s<0?[]:lumps.slice(s+1,e).filter(l=>l.size);}};
}
/* palette: 768 bytes of 6-bit VGA colour */
function readPalette(p){const out=new Uint8Array(768);for(let i=0;i<768;i++)out[i]=Math.min(255,p[i]*4+(p[i]>>4));return out;}
/* floors and ceilings: 64x64 bytes */
function readFlat(b){return {w:64,h:64,px:b.subarray(0,4096)};}
/* walls: u16 height/4, 64 column offsets, then 64 columns of pixels, top to bottom */
function readWall(b){const h=u16(b,0)*4,px=new Uint8Array(64*h);
  for(let x=0;x<64;x++){const o=130+x*h;for(let y=0;y<h;y++)px[y*64+x]=b[o+y];}return {w:64,h,px};}
/* sprites: u16 centre, u16 width, column offsets; each column holds runs of (top, bottom, pixels), rows counted from the bottom; 0 is clear */
function readSprite(b){const cx=u16(b,0),w=u16(b,2),offs=[];for(let x=0;x<w;x++)offs.push(u16(b,4+x*2));offs.push(b.length);
  const runs=[];let H=1;
  for(let x=0;x<w;x++){let a=offs[x];while(a+1<offs[x+1]){const hi=b[a],lo=b[a+1];if(hi<lo)break;runs.push([x,lo,b.subarray(a+2,a+3+hi-lo)]);H=Math.max(H,hi+1);a+=3+hi-lo;}}
  const px=new Uint8Array(w*H);for(const [x,lo,p] of runs){const hi=lo+p.length-1;for(let i=0;i<p.length;i++)px[(H-1-(hi-i))*w+x]=p[i];}   /* each run's pixels go from its top down */
  return {w,h:H,cx,px,clear:0};}
/* maps: tagged chunks (4-byte tag, u16 version, u32 size). MAP holds the size and 5 byte layers;
   MAPC ceiling, MAPF floor, MAP1 underside of a slab, MAP2 top of a slab: each a u16 picture, u16 height and a byte per square;
   MAPN / MAPW: the wall on each square's north and west edge: u16 picture each side, u16 bottom, 2 bytes, u16 picture offset, u16 height.
   Then OBJ, DOOR, ITEM, MON, TTXT, TRIG. Heights count in wall pixels; a square is 64 wide (256 in object positions). */
function readChunks(b){const out={};let o=0;while(o+10<=b.length){const tag=String.fromCharCode(b[o],b[o+1],b[o+2],b[o+3]),size=u32(b,o+6);out[tag]={ver:u16(b,o+4),data:b.subarray(o+10,o+10+size)};o+=10+size;}return out;}
function layers(b,spec){const out={};let o=0;for(const [n,t] of spec){const a=new Uint16Array(4096);for(let i=0;i<4096;i++)a[i]=t==='w'?u16(b,o+i*2):b[o+i];out[n]=a;o+=t==='w'?8192:4096;}return out;}
function readMap(b){
  if(String.fromCharCode(b[0],b[1],b[2],b[3])!=='MAP ')throw new Error('Not a Thunderscape map.');
  const C=readChunks(b),m=C['MAP '].data,w=u16(m,0),h=u16(m,2);
  const L=Object.assign({},layers(m.subarray(4),[['m0','b'],['m1','b'],['m2','b'],['m3','b'],['m4','b']]));
  for(const [tag,p] of [['MAPC','c'],['MAPF','f'],['MAP1','u'],['MAP2','t']])Object.assign(L,layers(C[tag].data,[[p+'Pic','w'],[p+'Z','w'],[p+'X','b']]));
  for(const [tag,p] of [['MAPN','n'],['MAPW','w']])Object.assign(L,layers(C[tag].data,[[p+'A','w'],[p+'B','w'],[p+'Z','w'],[p+'F1','b'],[p+'F2','b'],[p+'Off','w'],[p+'H','w']]));
  return {w,h,L,chunks:C};
}
/* objects, items, doors, monsters: records start u16 kind, u16 x, u16 y, u16 z (positions 64 to a square, like heights),
   then 07 00/01 00 00 00 and two in-game pointers; objects and doors carry a THUNDER.GLB index at +0x19, items and
   monsters a name at +0x19 (items also their picture name at +0x2f). Records vary in length, so they are found by that header. */
function asciiz(b,o,max){let s='';for(let i=o;i<o+max&&b[i]>=32&&b[i]<127;i++)s+=String.fromCharCode(b[i]);return s;}
function readThings(C,glb){const out=[];
  for(const tag of ['OBJ ','ITEM','MON ','DOOR']){const c=C[tag];if(!c)continue;const b=c.data;
    for(let s=0;s+0x40<=b.length;s++){if(b[s+8]!==7||b[s+9]>1||b[s+10]||b[s+11]||b[s+12])continue;
      const x=u16(b,s+2),y=u16(b,s+4),z=u16(b,s+6);if(x>=4096||y>=4096||(!x&&!y))continue;
      const t={tag:tag.trim(),kind:u16(b,s),x:x/64,y:y/64,z};
      if(tag==='ITEM'){t.name=asciiz(b,s+0x19,22);t.pic=asciiz(b,s+0x2f,9);}
      else if(tag==='MON '){t.name=asciiz(b,s+0x19,20);t.gfx=u16(b,s+0x2f);t.exp=u16(b,s+0x48);t.hp=u16(b,s+0x4c);
        /* Fight values, as the program copies them into its fight records (checked in the running game): two hands (attacks),
           each with d6 dice for the nine kinds of damage at +0x8e/+0x97 and signed bonuses at +0xa0/+0xa9; blows per round
           +0xb6/+0xb8; attack skill per hand +0xba/+0xbc; defence against blows +0xbe and against missiles +0xc0; speed (initiative) +0xc2; armour
           against each kind of damage +0x7c.. (u16, 100 or more: unharmed by it). Mountain Cat: claws 2 blows of 1d6
           cutting and a 1d6 impaling bite, attack 20/15, defence 15/10. */
        {const i8=o=>{const v=b[s+o];return v>127?v-256:v;},hand=h=>({dice:[...Array(9)].map((_,j)=>b[s+0x8e+9*h+j]),bonus:[...Array(9)].map((_,j)=>i8(0xa0+9*h+j)),
          blows:b[s+0xb6+2*h],attack:u16(b,s+0xba+2*h)});
         t.fight={hands:[hand(0),hand(1)],defence:[u16(b,s+0xbe),u16(b,s+0xc0)],speed:u16(b,s+0xc2),armour:[...Array(9)].map((_,j)=>u16(b,s+0x7c+2*j)),flags:b[s+0xdb]};}}   /* +0x48 experience for beating it, +0x4a/+0x4c health now / most */   /* +0x2f: the creature's entry in THUNDER.GLB, which names its pictures */
      else if(tag==='DOOR'&&b[s+0x1b]===119){/* doors: front picture by name (wallN) at +0x1b, front and back as picture numbers at +0x25 and +0x27
         (lump numbers; the walls start at 207), a flags byte at +0x29. The square's corner is x, y. */
        t.pic=asciiz(b,s+0x1b,9);t.front=u16(b,s+0x25)-207;t.back=u16(b,s+0x27)-207;t.flags=b[s+0x29];t.door=true;}
      else if(b[s+0x1b]){t.pic=asciiz(b,s+0x1b,9);t.gi=u16(b,s+0x19);}
      else{/* no picture name: an unseen marker the scripts use (a person's standing place, a call point), named at +0x3c */t.marker=asciiz(b,s+0x3c,32);}
      out.push(t);s+=0x20;}}
  return out;}
function readGlobals(b){const names=[];let s='';for(let i=4;i<b.length;i++){const c=b[i];if(c>=97&&c<=122||c>=48&&c<=57&&s){s+=String.fromCharCode(c);}else{if(c===0&&s.length>=4&&/^[a-z]/.test(s))names.push(s);s='';}}return names;}
/* THUNDER.GLB object types: GOBJ holds a record per type laid out like a map object (number u16 at +0x19, picture name at +0x1b) and
   GOTX their names (u16 length, the name, the type number u16). A map marker named like a type (a person such as
   "Theros") stands as that type's picture. Returns {byId: number -> {pic, name}, byName: lower-case name -> number}. */
function readObjectTypes(b){const byId=new Map(),byName=new Map();if(!b)return {byId,byName};
  const find=tag=>{for(let i=0;i+4<b.length;i++)if(b[i]===tag.charCodeAt(0)&&b[i+1]===tag.charCodeAt(1)&&b[i+2]===tag.charCodeAt(2)&&b[i+3]===tag.charCodeAt(3))return i;return -1;};
  const g=find('GOBJ');if(g>=0){const end=g+10+u32(b,g+6);for(let r=g+4;r+0x30<=end;r++){if(b[r+8]!==7)continue;const id=u16(b,r+0x19),pic=asciiz(b,r+0x1b,9);if(id&&id<1000&&pic.length>=3&&!byId.has(id)){byId.set(id,{pic,name:''});r+=0x24;}}}
  const t=find('GOTX');if(t>=0){const end=t+10+u32(b,t+6);let o=t+12;while(o+2<end){const n=u16(b,o);if(!n||n>40)break;const nm=asciiz(b,o+2,n),id=u16(b,o+2+n);o+=4+n;
    if(!byId.has(id))byId.set(id,{pic:'',name:nm});else byId.get(id).name=nm;if(!byName.has(nm.toLowerCase()))byName.set(nm.toLowerCase(),id);}}
  return {byId,byName};}
/* THUNDER.GLB keeps each creature's pictures: an entry number (u16) just before its first frame's name, e.g. "sctwlk00".
   Map monster records point at that number (+0x2f). Returns entry number -> frame name. */
function readMonsterPictures(b){const out=new Map();if(!b)return out;
  const low=c=>c>=97&&c<=122;
  for(let i=2;i+12<b.length;i++){if(low(b[i-1]))continue;for(const L of [3,4]){let ok=true;for(let q=i;q<i+L;q++)if(!low(b[q]))ok=false;if(!ok)continue;const j=i+L;
    const w=String.fromCharCode(b[j],b[j+1],b[j+2]);if(w!=='wlk'&&w!=='dth'&&w!=='atk')continue;let k=j+3;while(k<j+7&&(b[k]>=48&&b[k]<=57||low(b[k])))k++;
    if(b[k]!==0||k===j+3)continue;let nm='';for(let q=i;q<k;q++)nm+=String.fromCharCode(b[q]);out.set(u16(b,i-2),nm);i=k;break;}}
  return out;}
/* monster name to its picture set: best guesses from the names (the game keeps the link elsewhere, not yet found) */
const MONPIC={'Mountain Cat':'mnt','Troll':'trl','Troll Warrior':'trl','Dark Dwarf':'dwf','Ogre Tribesman':'ogr','Smoke Demon':'smk','Skeleton':'skl','Skeletal Warrior':'skw','Skeletal Fury':'skw','Zombie':'zom','Wraith':'wth','Gargoyle':'grg','Giant Bee':'bee','Basilisk':'liz','Nightmare':'ngt','Netherbeast':'bst','Floating Brain':'brn','Floating Intellect':'brn','Copper Steam Golem':'glc','Manite Steam Golem':'glm','Silver Steam Golem':'gls','Steel Steam Golem':'gli','Sewer Rat':'brt','Chaos Rat':'brt','Fetid Rat':'brt','Giant Scorpion':'scr','Satyr':'sct','Giant Maggot':'gmg','Shadow Demon':'smk','Wraith ':'wrt','Fallen One':'fct','Damned One':'nmr','Grimalkin':'yct','Carrion Worm':'gmg','Mantis Warrior':'inow','Worker Mantis':'ino','Greater Dragonet':'fir','Corrupted Knight':'wmg','Jailer':'ogr'};
/* the GOG copy ships the CD as one raw image (game.gog, 2352-byte sectors, data at +24); older copies may be plain 2048-byte ISOs.
   Read only the directory, then hand back a function that pulls one file out on demand. */
async function openImage(file){
  const rd=async(off,len)=>new Uint8Array(await file.slice(off,off+len).arrayBuffer());
  let ss=2352,so=24;const probe=await rd(16*2352+24,6);if(String.fromCharCode(...probe.subarray(1,6))!=='CD001'){ss=2048;so=0;}
  const sec=async(n,count=1)=>{const out=new Uint8Array(count*2048);if(ss===2048)out.set(await rd(n*2048,count*2048));else{const raw=await rd(n*ss,count*ss);for(let i=0;i<count;i++)out.set(raw.subarray(i*ss+so,i*ss+so+2048),i*2048);}return out;};
  const pvd=await sec(16);if(String.fromCharCode(...pvd.subarray(1,6))!=='CD001')throw new Error('This does not look like the Thunderscape CD image.');
  const files=new Map();
  async function walk(lba,size,path,depth){if(depth>6)return;const d=await sec(lba,Math.ceil(size/2048));let i=0;
    while(i<size){const L=d[i];if(!L){i=(Math.floor(i/2048)+1)*2048;continue;}
      const elba=u32(d,i+2),esz=u32(d,i+10),fl=d[i+25],nl=d[i+32];let nm='';for(let k=0;k<nl;k++)nm+=String.fromCharCode(d[i+33+k]);i+=L;
      if(nm==='\0'||nm==='\x01')continue;nm=nm.split(';')[0].toUpperCase();
      if(fl&2)await walk(elba,esz,path+nm+'/',depth+1);else files.set(path+nm,{lba:elba,size:esz});}}
  await walk(u32(pvd,156+2),u32(pvd,156+10),'',0);
  const get=async name=>{const e=files.get(name);if(!e)return null;return (await sec(e.lba,Math.ceil(e.size/2048))).subarray(0,e.size);};
  return {files,get};}
/* the game's numbered map list (from the program): teleports name maps by these numbers, 1 = Gray Mountains */
const MAPS=['GRAYMT_1','TROLLCAV','KEEP1','KEEP2','KEEP3','BOWELS1','BOWELS2','MINES1','MINES2','MINES3','CITY1','CITY2','CAVES1','CAVES2','CAVES3','CATACOMB','SEWERS','RADIANT1','RADIANT2','RADIANT3','RADIANT4','CAVES3X'];
/* TRIG: a 64x64 u32 grid (non-zero = the square has triggers), then the triggers back to back:
   u16 kind, u32, u32, u8, u32 next-on-same-square, u32, 16 bytes, 40-byte name, u32 has-conditions,
   conditions (u16 type, 20 bytes, u32 more), u32 has-events, u32, events (u16 type, 20 bytes, u32 more, u32).
   Squares take their triggers column by column (x outer, y inner); square 63,63 keeps shared ones that others call. */
function readTriggers(b){const grid=[];for(let i=0;i<4096;i++)grid.push(u32(b,i*4));let o=16384;const T=[];
  const args=o=>{const a=[];for(let k=0;k<10;k++)a.push(u16(b,o+k*2));return a;};
  while(o+79<=b.length){const t={next:u32(b,o+11)};o+=19+16;let nm='';for(let k=0;k<40&&b[o+k];k++)nm+=String.fromCharCode(b[o+k]);t.name=nm;o+=40;
    const hc=u32(b,o);o+=4;t.conds=[];if(hc)for(;;){t.conds.push({type:u16(b,o),a:args(o+2)});const more=u32(b,o+22);o+=26;if(!more)break;}
    const he=u32(b,o);o+=8;t.events=[];if(he)for(;;){t.events.push({type:u16(b,o),a:args(o+2)});const more=u32(b,o+22);o+=30;if(!more)break;}
    T.push(t);}
  const cells=[];for(let i=0;i<4096;i++)if(grid[i])cells.push(i);cells.sort((p,q)=>(p&63)-(q&63)||(p>>6)-(q>>6));
  let k=0;for(const c of cells){while(k<T.length){T[k].x=c&63;T[k].y=c>>6;k++;if(!T[k-1].next)break;}}
  return T.filter(t=>t.x!==undefined);}
/* TTXT: u16 id, u16 length, text. ~(n*Word) marks an answer button */
function readTexts(b){const out=new Map();let o=0;while(o+4<=b.length){const id=u16(b,o),n=u16(b,o+2);let s='';for(let k=0;k<n;k++)s+=String.fromCharCode(b[o+4+k]);out.set(id,s);o+=4+n;}return out;}
/* CUBE: 56-byte blocks (lifts, steps, levers, plaques, doors). id (shared by the pieces a script moves together), x, y, z (bottom),
   width and depth in bytes, bottom and top flats, four side walls (north, east, south, west), and a height (the difference of two
   u16s, or the side picture's height when that is 0). */
function readCubes(b){const out=[];if(!b)return out;for(let o=0;o+56<=b.length;o+=56){const v=k=>u16(b,o+k);
  const z=v(6)<32768?v(6):v(6)-65536,h=((v(26)-v(24))<<16>>16);
  out.push({id:v(0),x:v(2)/64,y:v(4)/64,z,sx:b[o+8]/64,sy:b[o+10]/64,bot:v(12),top:v(14),sides:[v(16),v(18),v(20),v(22)],h,flags:b[o+28]});}
 return out;}
const api={readObjectTypes,readMonsterPictures,readCubes,readDat,readPalette,readFlat,readWall,readSprite,readMap,readChunks,readThings,readGlobals,MONPIC,openImage,MAPS,readTriggers,readTexts};
if(typeof module!=='undefined')module.exports=api;else root.THUNDER=api;
})(this);
