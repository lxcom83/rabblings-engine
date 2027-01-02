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
  /* a column with offset 0 is empty (reading it read the header as pixels: the dotted line beside the bees) */
  const end=x=>{for(let k=x+1;k<offs.length;k++)if(offs[k])return offs[k];return b.length;};
  for(let x=0;x<w;x++){if(!offs[x])continue;let a=offs[x];const e=end(x);while(a+1<e){const hi=b[a],lo=b[a+1];if(hi<lo)break;runs.push([x,lo,b.subarray(a+2,a+3+hi-lo)]);H=Math.max(H,hi+1);a+=3+hi-lo;}}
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
/* doors, read in order as MAIN.EXE does (0x128a0, 0x10816): each record has the shared 0x19-byte head (0x10071: id, x, y, z,
   kind, ..., and at +0x15 a link that is not 0 when a script is kept with the door, read inline by 0x3599b in the TRIG record
   layout), then u16 +0x19, the picture name (10 bytes, its lump less 207 is the picture used, 0x10b0c), u16 front and back lump
   numbers, u16 flags, u16 +0x2b, bytes +0x2d..+0x30 (+0x2e: how far into the square the door stands, along y when flags bit
   0x10 is set, else along x, 0x10a35), u16 +0x31, u16 +0x33, bytes +0x35, +0x36 and 9 more. Records with scripts are longer,
   which is why searching for the head alone missed most doors and mistook script names for picture-less doors (31 Dec). */
function readDoors(b){const out=[];let o=0;const trigAt1=p=>trigAt(b,p);
 while(o+0x19+0x27<=b.length){const x=u16(b,o+2),y=u16(b,o+4),t={tag:'DOOR',kind:u16(b,o),x:x/64,y:y/64,z:u16(b,o+6),door:true,trigs:[]};let p=o+0x19;
  if(u32(b,o+0x15)){for(let n=0;n<32;n++){const [tr,q,next]=trigAt1(p);t.trigs.push(tr);p=q;if(!next)break;}}
  t.pic=asciiz(b,p+2,10);t.front=/^wall\d+$/.test(t.pic)?+t.pic.slice(4):u16(b,p+12)-207;{const s2=u16(b,p+26);t.back=s2>207?s2-207:t.front;}   /* both sides show the named picture unless +0x33 names another lump (0x10b0c) */t.flags=u16(b,p+16);t.off=b[p+21];t.alongY=!!(t.flags&0x10);t.neg=b[p+20]>127;t.speed=t.neg?256-b[p+20]:b[p+20];t.key=b[p+18];{const v=u16(b,p+24);t.lock=t.flags&4?-1:v>32767?v-65536:v;}t.sndOpen=1000+(b[p+28]||116);t.sndShut=1000+(b[p+29]||117);   /* the key's item number, how hard the lock is to pick (flags bit 4: cannot be), its sounds (0x10abc, 0x14b55-0x14b75, 0x150fc) */   /* +0x2d below 0: a sliding door goes the other way, a lifting one sinks (0x10a72, 0x2423a) */
  if(t.trigs.length)t.name=t.trigs[0].name;o=p+0x27;if(o<=b.length&&x<4096&&y<4096)out.push(t);}
 return out;}
/* objects, items and creatures, read in order as MAIN.EXE does (0x106bf, 0x10be2, 0x1116c): the shared head (with a script kept
   inline when its link at +0x15 is set, as for doors), then the record's own fields: 44 bytes for an object, 117 for an item,
   267 for a creature, which is followed by the items it carries (one for each of the eight slots at +0x52 that is set, 0x11a26).
   Each record is handed on as head + fields, so the field offsets below are those of a record with no script (31 Dec). */
function readRecords(b,tag){const out=[],len={'OBJ ':44,'ITEM':117,'MON ':267}[tag];let o=0;
  const headAt=o=>{let p=o+0x19;const trigs=[];if(u32(b,o+0x15)){for(let n=0;n<32&&p<b.length;n++){const [tr,q,next]=trigAt(b,p);trigs.push(tr);p=q;if(!next)break;}}return [p,trigs];};
  const rec=(o,p,n)=>{const r=new Uint8Array(0x19+n);r.set(b.subarray(o,o+0x19),0);r.set(b.subarray(p,p+n),0x19);return r;};
  while(o+0x19<=b.length){const [p,trigs]=headAt(o);let e=p+len;if(e>b.length)break;const R={rec:rec(o,p,len),trigs};
   if(tag==='MON '){R.carry=[];for(let k=0;k<8;k++)if(u32(b,p+0x39+4*k)){const [q]=headAt(e);if(q+117>b.length)break;R.carry.push({rec:rec(e,q,117)});e=q+117;}}
   out.push(R);o=e;}
  return out;}
function trigAt(b,p){const t={flags:u16(b,p)};const next=u32(b,p+11);p+=35;let nm='';for(let k=0;k<40&&b[p+k];k++)nm+=String.fromCharCode(b[p+k]);t.name=nm;p+=40;
  const args=q=>{const a=[];for(let k=0;k<10;k++)a.push(u16(b,q+k*2));return a;};
  const hc=u32(b,p);p+=4;t.conds=[];if(hc)for(;;){t.conds.push({type:u16(b,p),a:args(p+2)});const more=u32(b,p+22);p+=26;if(!more||p>=b.length)break;}
  const he=u32(b,p);p+=8;t.events=[];if(he)for(;;){t.events.push({type:u16(b,p),a:args(p+2)});const more=u32(b,p+22);p+=30;if(!more||p>=b.length)break;}
  return [t,p,next];}
function readThings(C,glb){const out=C.DOOR?readDoors(C.DOOR.data):[];
  for(const tag of ['OBJ ','ITEM','MON ']){const c=C[tag];if(!c)continue;
    for(const R of readRecords(c.data,tag)){const b=R.rec,s=0;
      const x=u16(b,s+2),y=u16(b,s+4),z=u16(b,s+6);if(x>=4096||y>=4096)continue;
      const t={tag:tag.trim(),kind:u16(b,s),x:x/64,y:y/64,z,hflags:b[s+15]};   /* hflags: the head byte the program keeps at +0x13 (bit 0x80: a click on it counts as a person, 0x3ade6) */
      if(tag==='ITEM'){t.name=asciiz(b,s+0x19,22);t.pic=asciiz(b,s+0x2f,9);}
      else if(tag==='MON '){t.name=asciiz(b,s+0x19,20);t.gfx=u16(b,s+0x2f);t.snd=t.gfx;   /* the creature's sounds are SOUND/10000+n, 20000+n and 30000+n with n its THUNDER.GLB entry at +0x2f (the program reads both from +0x33 of the record in memory, 0x2ecf8, 0x68b7e); +0x46 how many squares off it notices the party (+0x50 in memory, read at 0x11109, checked at 0x2ebc6); +0x7b from how many squares off it attacks (0x2edd9): 1 for all but the last Anthrax, 2 */t.sight=b[s+0x46];t.reach=b[s+0x7b];t.exp=u16(b,s+0x48);t.hp=u16(b,s+0x4c);
        /* Fight values, as the program copies them into its fight records (checked in the running game): two hands (attacks),
           each with d6 dice for the nine kinds of damage at +0x8e/+0x97 and signed bonuses at +0xa0/+0xa9; blows per round
           +0xb6/+0xb8; attack skill per hand +0xba/+0xbc; defence against blows +0xbe and against missiles +0xc0; speed (initiative) +0xc2; armour
           against each kind of damage +0x7c.. (u16, 100 or more: unharmed by it). Mountain Cat: claws 2 blows of 1d6
           cutting and a 1d6 impaling bite, attack 20/15, defence 15/10. */
        {const i8=o=>{const v=b[s+o];return v>127?v-256:v;},hand=h=>({dice:[...Array(9)].map((_,j)=>b[s+0x8e+9*h+j]),bonus:[...Array(9)].map((_,j)=>i8(0xa0+9*h+j)),
          blows:b[s+0xb6+2*h],attack:u16(b,s+0xba+2*h)});
         t.fight={hands:[hand(0),hand(1)],defence:[u16(b,s+0xbe),u16(b,s+0xc0)],speed:u16(b,s+0xc2),armour:[...Array(9)].map((_,j)=>u16(b,s+0x7c+2*j)),flags:b[s+0xdb]};
         /* what else it can do: five slots, a kind (u16 at +0xc7) and a spell with it (+0xd1): 14 casts that spell, 1 passes it on with a blow
            that wounds; the program renumbers the spells as it loads (the 29 bytes at 0x10054: 8 and 9 are both Armor, 12 and 13 both Aid);
            29 is no spell but a chance of disease. +0xc5 its skill at casting (0x118d2, 0x6724e, 0x503bf) */
         const cast=[],touch=[];for(let k=0;k<5;k++){const kd=u16(b,s+0xc7+2*k),v=u16(b,s+0xd1+2*k);if(kd!==14&&kd!==1)continue;if(v>28){if(kd===1)touch.push('disease');continue;}(kd===14?cast:touch).push(v<=8?v:v<=12?v-1:v-2);}
         t.magic={skill:u16(b,s+0xc5),cast,touch};}}   /* +0x48 experience for beating it, +0x4a/+0x4c health now / most */   /* +0x2f: the creature's entry in THUNDER.GLB, which names its pictures */
      else if(b[s+0x1b]){t.pic=asciiz(b,s+0x1b,9);t.gi=u16(b,s+0x19);}
      else{/* no picture name: an unseen marker the scripts use (a person's standing place, a call point), named at +0x3c */t.marker=asciiz(b,s+0x3c,32);}
      if(R.trigs.length){t.trigs=R.trigs;t.script=R.trigs[0].name;}if(R.carry)t.carry=R.carry.map(c=>({name:asciiz(c.rec,0x19,22),pic:asciiz(c.rec,0x2f,9),kind:u16(c.rec,0)}));
      out.push(t);}}
  return out;}
/* the base creatures in THUNDER.GLB's GMON chunk (MAIN.EXE OpenGlobals 0x12a0c): u16 count, then creature records as on the maps;
   a script's event 15 spawns one by its place in this list (0x45e0d, the table at 0x11c234), e.g. GRAYMT_1's Bert (63) */
function readBaseMonsters(b){for(let i=0;i+10<b.length;i++)if(b[i]===71&&b[i+1]===77&&b[i+2]===79&&b[i+3]===78){const size=u32(b,i+6),d=b.subarray(i+12,i+10+size);
  try{return readThings({'MON ':{data:d}}).filter(t=>t.tag==='MON');}catch(e){return [];}}return [];}
function readGlobals(b){const names=[];let s='';for(let i=4;i<b.length;i++){const c=b[i];if(c>=97&&c<=122||c>=48&&c<=57&&s){s+=String.fromCharCode(c);}else{if(c===0&&s.length>=4&&/^[a-z]/.test(s))names.push(s);s='';}}return names;}
/* THUNDER.GLB object types: GOBJ holds a record per type laid out like a map object (number u16 at +0x19, picture name at +0x1b) and
   GOTX their names (u16 length, the name, the type number u16). A map marker named like a type (a person such as
   "Theros") stands as that type's picture. Returns {byId: number -> {pic, name}, byName: lower-case name -> number}. */
function readObjectTypes(b){const byId=new Map(),byName=new Map(),byKind=new Map();if(!b)return {byId,byName,byKind};
  const find=tag=>{for(let i=0;i+4<b.length;i++)if(b[i]===tag.charCodeAt(0)&&b[i+1]===tag.charCodeAt(1)&&b[i+2]===tag.charCodeAt(2)&&b[i+3]===tag.charCodeAt(3))return i;return -1;};
  const g=find('GOBJ');if(g>=0){const end=g+10+u32(b,g+6);for(let r=g+4;r+0x30<=end;r++){if(b[r+8]!==7)continue;const id=u16(b,r+0x19),pic=asciiz(b,r+0x1b,9);if(id&&id<1000&&pic.length>=3){if(!byKind.has(u16(b,r)))byKind.set(u16(b,r),{id,pic});if(!byId.has(id)){byId.set(id,{pic,name:''});r+=0x24;}}}}   /* byKind: by the record's own kind (u16 at +0), as event 93 names them */
  const t=find('GOTX');if(t>=0){const end=t+10+u32(b,t+6);let o=t+12;while(o+2<end){const n=u16(b,o);if(!n||n>40)break;const nm=asciiz(b,o+2,n),id=u16(b,o+2+n);o+=4+n;
    if(!byId.has(id))byId.set(id,{pic:'',name:nm});else byId.get(id).name=nm;if(!byName.has(nm.toLowerCase()))byName.set(nm.toLowerCase(),id);}}
  return {byId,byName,byKind};}
/* THUNDER.GLB keeps each creature's pictures: an entry number (u16) just before its first frame's name, e.g. "sctwlk00".
   Map monster records point at that number (+0x2f). Returns entry number -> frame name. */
function readMonsterPictures(b){const out=new Map();out.fly=new Map();out.speed=new Map();out.tall=new Map();if(!b)return out;
  const low=c=>c>=97&&c<=122;
  for(let i=2;i+12<b.length;i++){if(low(b[i-1]))continue;for(const L of [3,4]){let ok=true;for(let q=i;q<i+L;q++)if(!low(b[q]))ok=false;if(!ok)continue;const j=i+L;
    const w=String.fromCharCode(b[j],b[j+1],b[j+2]);if(w!=='wlk'&&w!=='dth'&&w!=='atk')continue;let k=j+3;while(k<j+7&&(b[k]>=48&&b[k]<=57||low(b[k])))k++;
    if(b[k]!==0||k===j+3)continue;let nm='';for(let q=i;q<k;q++)nm+=String.fromCharCode(b[q]);out.set(u16(b,i-2),nm);out.fly.set(u16(b,i-2),b[i+14]);out.speed.set(u16(b,i-2),b[i+12]);out.tall.set(u16(b,i-2),b[i+18]);i=k;break;}}
  return out;}   /* fly: the set's byte +0x10, how far above the floor its creature is drawn (MAIN.EXE 0x119db). The loader (0x11a9a) reads ten bytes of name, a u16, then eight bytes kept at +0xe, 0xf, 0x11..0x16:
   speed: units walked in 24 ticks of the 50-a-second timer (0x45184, 0x56282), 70 for most, 40 to 60 for the slow ones; tall: its height, +0x15 */
/* monster name to its picture set: best guesses from the names (the game keeps the link elsewhere, not yet found) */
const MONPIC={'Mountain Cat':'mnt','Troll':'trl','Troll Warrior':'trl','Dark Dwarf':'dwf','Ogre Tribesman':'ogr','Smoke Demon':'smk','Skeleton':'skl','Skeletal Warrior':'skw','Skeletal Fury':'skw','Zombie':'zom','Wraith':'wth','Gargoyle':'grg','Giant Bee':'bee','Basilisk':'liz','Nightmare':'ngt','Netherbeast':'bst','Floating Brain':'brn','Floating Intellect':'brn','Copper Steam Golem':'glc','Manite Steam Golem':'glm','Silver Steam Golem':'gls','Steel Steam Golem':'gli','Sewer Rat':'brt','Chaos Rat':'brt','Fetid Rat':'brt','Giant Scorpion':'scr','Satyr':'sct','Giant Maggot':'gmg','Shadow Demon':'smk','Wraith ':'wrt','Fallen One':'fct','Damned One':'nmr','Grimalkin':'yct','Carrion Worm':'gmg','Mantis Warrior':'inow','Worker Mantis':'ino','Greater Dragonet':'fir','Corrupted Knight':'wmg','Jailer':'ogr'};
/* CD images (GOG's game.gog, or a plain ISO) are read by the engine's shared import/iso.js */
/* the game's numbered map list (from the program): teleports name maps by these numbers, 1 = Gray Mountains */
const MAPS=['GRAYMT_1','TROLLCAV','KEEP1','KEEP2','KEEP3','BOWELS1','BOWELS2','MINES1','MINES2','MINES3','CITY1','CITY2','CAVES1','CAVES2','CAVES3','CATACOMB','SEWERS','RADIANT1','RADIANT2','RADIANT3','RADIANT4','CAVES3X'];
/* TRIG: a 64x64 u32 grid (non-zero = the square has triggers), then the triggers back to back:
   u16 kind, u32, u32, u8, u32 next-on-same-square, u32, 16 bytes, 40-byte name, u32 has-conditions,
   conditions (u16 type, 20 bytes, u32 more), u32 has-events, u32, events (u16 type, 20 bytes, u32 more, u32).
   Squares take their triggers column by column (x outer, y inner); square 63,63 keeps shared ones that others call. */
function readTriggers(b){const grid=[];for(let i=0;i<4096;i++)grid.push(u32(b,i*4));let o=16384;const T=[];
  const args=o=>{const a=[];for(let k=0;k<10;k++)a.push(u16(b,o+k*2));return a;};
  while(o+79<=b.length){const t={flags:u16(b,o),next:u32(b,o+11),head:[u32(b,o+2),u32(b,o+6),b[o+10],u32(b,o+15)],what:[u32(b,o+19),u32(b,o+23),u32(b,o+27),u32(b,o+31)]};o+=19+16;let nm='';for(let k=0;k<40&&b[o+k];k++)nm+=String.fromCharCode(b[o+k]);t.name=nm;o+=40;
    const hc=u32(b,o);o+=4;t.conds=[];if(hc)for(;;){t.conds.push({type:u16(b,o),a:args(o+2)});const more=u32(b,o+22);o+=26;if(!more)break;}
    const he=u32(b,o);o+=8;t.events=[];if(he)for(;;){t.events.push({type:u16(b,o),a:args(o+2)});const more=u32(b,o+22);o+=30;if(!more)break;}
    T.push(t);}
  const cells=[];for(let i=0;i<4096;i++)if(grid[i])cells.push(i);cells.sort((p,q)=>(p&63)-(q&63)||(p>>6)-(q>>6));
  let k=0;for(const c of cells){while(k<T.length){T[k].x=c&63;T[k].y=c>>6;k++;if(!T[k-1].next)break;}}
  return T.filter(t=>t.x!==undefined);}
/* TTXT: u16 id, u16 length, text. ~(n*Word) marks an answer button */
/* the map's screen texts, through the engine's shared code-page decoder */
const TXT=(typeof module!=='undefined'&&module.exports)?require('../lib/text.js'):root.RabText;
function readTexts(b){const out=new Map();let o=0;while(o+4<=b.length){const id=u16(b,o),n=u16(b,o+2);out.set(id,TXT.decode(b,'cp437',o+4,Math.min(b.length,o+4+n)));o+=4+n;}return out;}
/* CUBE: 56-byte blocks (lifts, steps, levers, plaques, doors). id (shared by the pieces a script moves together), x, y, z (bottom),
   width and depth in bytes, bottom and top flats, four side walls (north, east, south, west), and a height (the difference of two
   u16s, or the side picture's height when that is 0). */
function readCubes(b){const out=[];if(!b)return out;for(let o=0;o+56<=b.length;o+=56){const v=k=>u16(b,o+k);
  const z=v(6)<32768?v(6):v(6)-65536,h=((v(26)-v(24))<<16>>16);
  out.push({id:v(0),x:v(2)/64,y:v(4)/64,z,sx:b[o+8]/64,sy:b[o+10]/64,bot:v(12),top:v(14),sides:[v(16),v(18),v(20),v(22)],h,flags:b[o+28]});}
 return out;}
const api={readBaseMonsters,readObjectTypes,readMonsterPictures,readCubes,readDat,readPalette,readFlat,readWall,readSprite,readMap,readChunks,readThings,readGlobals,MONPIC,MAPS,readTriggers,readTexts};
if(typeof module!=='undefined')module.exports=api;else root.THUNDER=api;
})(this);
