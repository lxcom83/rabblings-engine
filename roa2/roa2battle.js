// Realms of Arkania 2 (Star Trail): the game's own battles. Battle list (FIGHT.LST), battlefields (SCENARIO.LST),
// packed pictures (backgrounds *.AIF, figures *.ACE, battlefield objects FIGHTOBJ.NVF) and a turn-based battle on the grid.
// Written from our own notes in FORMATS.md ("Battles"). No DOM or THREE needed; the lab draws what this returns.
(function(root){
'use strict';
const T437=(typeof module!=='undefined'&&module.exports)?require('./roa2text.js'):root.ROA2TEXT;  // DOS letters (umlauts); plain bytes if absent
const tch=x=>T437?T437.ch(x):String.fromCharCode(x);
const u16=(b,o)=>b[o]|b[o+1]<<8, u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0, s16=(b,o)=>(u16(b,o)<<16)>>16;
const cstr=(b,o,n)=>{let e=o,s='';while(e<o+n&&b[e])s+=tch(b[e++]);return s;};

// ---------- unpacking ----------
// For the tests and tools/roa2_bytes.js: told after each picture how many bytes were left unread and unwritten.
const meter={tally:null},tally=(kind,unread,unwritten)=>{if(meter.tally)meter.tally(kind,unread,unwritten);};
// Packed pictures use PowerPacker-style packing: 4 table bytes (offset widths), the packed bits, and 4 closing bytes
// (24-bit unpacked size, big-endian, then bits to skip). The bits are read from the end backwards, 32 at a time, lowest
// bit first; the output is written from its end backwards.
function unpack(b){
  const n=b.length;if(n<8)throw new Error('packed data too short');
  const eff=[b[0],b[1],b[2],b[3]],size=b[n-4]<<16|b[n-3]<<8|b[n-2],out=new Uint8Array(size);
  let p=n-4,buf=0,left=0;
  const bit=()=>{if(!left){p-=4;if(p<4)throw new Error('packed data is cut short');buf=(b[p]<<24|b[p+1]<<16|b[p+2]<<8|b[p+3])>>>0;left=32;}
    const v=buf&1;buf>>>=1;left--;return v;};
  const bits=k=>{let r=0;for(let i=0;i<k;i++)r=r<<1|bit();return r;};
  bits(b[n-1]);let o=size;
  while(o>0){
    if(!bit()){let c=1,x;do{x=bits(2);c+=x;}while(x===3);
      for(let i=0;i<c&&o>0;i++)out[--o]=bits(8);if(o<=0)break;}
    const x=bits(2);let c=x+2,off;
    if(x===3){off=bits(bit()?eff[3]:7);let y;do{y=bits(3);c+=y;}while(y===7);}else off=bits(eff[x]);
    for(let i=0;i<c&&o>0;i++){const s=o+off;if(s>=size)throw new Error('packed data points outside its output');out[o-1]=out[s];o--;}}
  tally('unpack',p-4,o);return out;}
// Byte runs (frame kind 2): a count byte n; 0..127 copies the next n+1 bytes, 128..255 repeats the next byte 257-n times.
function unrun(b,size){const out=new Uint8Array(size);let i=0,o=0;
  while(i<b.length&&o<size){const n=b[i++];if(n<128){for(let k=0;k<=n&&o<size;k++)out[o++]=b[i++];}else{const v=b[i++];for(let k=0;k<257-n&&o<size;k++)out[o++]=v;}}
  tally('unrun',b.length-i,size-o);return out;}
// The 0x7f escape (kind 1): 7f, a count n, a value: the value n times. Any other byte is itself. What is missing at the end is blank.
function unrle(b,size){const out=new Uint8Array(size);let i=0,o=0;
  while(i<b.length&&o<size){const c=b[i++];if(c===0x7f){const n=b[i++],v=b[i++];for(let k=0;k<n&&o<size;k++)out[o++]=v;}else out[o++]=c;}
  tally('unrle',b.length-i,size-o);return out;}
const pal6=(b,o)=>{const p=new Uint8Array(768);for(let i=0;i<768;i++)p[i]=b[o+i]===255?255:(b[o+i]&63)*255/63|0;return p;};

// AIF picture: "AIF\1", u16 kind (3 = packed), u16 width, u16 height, ..., 30-byte header; packed: u32 length L, then
// L+4 bytes of packed data, then the 768-byte palette (6-bit; 255 means "not set by this picture").
function readAIF(b){
  if(cstr(b,0,3)!=='AIF')throw new Error('not an AIF picture');
  const kind=u16(b,4),w=u16(b,6),h=u16(b,8);
  if(kind===3){const L=u32(b,30);return {w,h,pixels:unpack(b.subarray(34,34+L+4)),palette:pal6(b,34+L+4)};}
  // kind 2 (TALKMASK, CMASK1): byte runs from byte 30, the palette last
  if(kind===2)return {w,h,pixels:unrun(b.subarray(30,b.length-768),w*h),palette:pal6(b,b.length-768)};
  // kind 1 (DRAGON_1): the 0x7f escape from byte 30, the palette last
  if(kind===1)return {w,h,pixels:unrle(b.subarray(30,b.length-768),w*h),palette:pal6(b,b.length-768)};
  if(kind===0)return {w,h,pixels:b.slice(30+768,30+768+w*h),palette:pal6(b,30)};
  throw new Error('AIF kind '+kind+' is not read yet');}

// ACE figure set: "ACE\0", u16 version, u8 sequence count, u8 speed; then 16 bytes per sequence: u32 offset, u16 id,
// u16 width, u16 height, s16 hotspot x, s16 hotspot y, u8 frames, u8 unused. Each frame: u32 packed length L,
// s16 x, s16 y, u16 width, u16 height, u8 kind (0x32 packed, 2 byte runs, 1 the 0x7f escape), u8 unknown, then L bytes (packed: u32 length again, then the packed pixels). Palette: last 768 bytes.
function readACEFrame(b,o){const L=u32(b,o),w=u16(b,o+8),h=u16(b,o+10),mode=b[o+12];let pixels;
  try{pixels=mode===2?unrun(b.subarray(o+14,o+14+L),w*h):mode===1?unrle(b.subarray(o+14,o+14+L),w*h):unpack(b.subarray(o+18,o+14+L));}catch(err){pixels=new Uint8Array(w*h);}
  if(pixels.length<w*h){const p=new Uint8Array(w*h);p.set(pixels);pixels=p;}
  return {x:s16(b,o+4),y:s16(b,o+6),w,h,pixels,end:o+14+L};}
function readACE(b){
  if(cstr(b,0,3)!=='ACE')throw new Error('not an ACE figure set');
  const n=b[6],seqs=[];
  // a file with a single film has no table: u16 width, u16 height, u8 frames, u8 play mode, then the frames
  if(n===1){let o=14;const s={id:0,w:u16(b,8),h:u16(b,10),x:0,y:0,frames:[]};for(let f=0;f<b[12];f++){const g=readACEFrame(b,o);s.frames.push(g);o=g.end;}
    return {sequences:[s],speed:b[7],palette:pal6(b,b.length-768)};}
  for(let i=0;i<n;i++){const e=8+16*i;let o=u32(b,e);const s={id:u16(b,e+4),w:u16(b,e+6),h:u16(b,e+8),x:s16(b,e+10),y:s16(b,e+12),frames:[]};
    for(let f=0;f<b[e+14];f++){const g=readACEFrame(b,o);s.frames.push(g);o=g.end;}
    seqs.push(s);}
  return {sequences:seqs,speed:b[7],palette:pal6(b,b.length-768)};}

// NVF picture set (kinds 3 and 1; 1 is below): u8 kind, u16 count, then per picture u16 width, u16 height, u32 length; then the
// pictures (u32 length, packed pixels); then u16 colour count and a 768-byte palette.
function readNVF(b){
  // kind 1 (the fonts FONT.NVF, FONT2.NVF): per picture u16 width, u16 height; then the pictures as raw bytes; then the palette
  if(b[0]===1){const n=u16(b,1),pics=[];let o=3+4*n;
    for(let i=0;i<n;i++){const w=u16(b,3+4*i),h=u16(b,5+4*i);if(o+w*h>b.length)throw new Error('NVF picture cut short');
      pics.push({w,h,pixels:b.slice(o,o+w*h)});o+=w*h;}
    return {pictures:pics,palette:o+770<=b.length?pal6(b,o+2):null};}
  // kind 0 (ICONS.NVF, BICONS.NVF, MOUSE.NVF): u16 count, u16 width, u16 height, then the pictures as raw bytes, all one size
  if(b[0]===0){const n=u16(b,1),w=u16(b,3),h=u16(b,5),pics=[];let o=7;
    for(let i=0;i<n;i++){pics.push({w,h,pixels:b.slice(o,o+w*h)});o+=w*h;}
    return {pictures:pics,palette:o+770<=b.length?pal6(b,o+2):null};}
  // kind 2 (HEADS.NVF): u16 count, u16 width, u16 height, then u32 length per picture; each picture packed like kind 3
  if(b[0]===2){const n=u16(b,1),w=u16(b,3),h=u16(b,5),pics=[];let o=7+4*n;
    for(let i=0;i<n;i++){const L=u32(b,7+4*i);pics.push({w,h,pixels:unpack(b.subarray(o+4,o+L))});o+=L;}
    return {pictures:pics,palette:o+770<=b.length?pal6(b,o+2):null};}
  // kind 4 (WEATHER, LANDS, STREETS, HORSE0-4.NVF): like kind 2, all one size, but run-length packed as in kind 5
  if(b[0]===4){const n=u16(b,1),w=u16(b,3),h=u16(b,5),pics=[];if(7+4*n>b.length||w*h>1e6)throw new Error('NVF picture cut short');let o=7+4*n;
    for(let i=0;i<n;i++){const L=u32(b,7+4*i),src=b.subarray(o,o+L),px=new Uint8Array(w*h);let j=0,q=0;
      while(j<src.length&&q<px.length){const c=src[j++];if(c===0x7f){const k=src[j++],v=src[j++];for(let t=0;t<k&&q<px.length;t++)px[q++]=v;}else px[q++]=c;}
      pics.push({w,h,pixels:px});o+=L;}
    return {pictures:pics,palette:o+770<=b.length?pal6(b,o+2):null};}
  // kind 5 (TIMEDISP.NVF): like kind 3, but each picture is run-length packed: 0x7f, count, colour repeats; any other byte is itself
  if(b[0]===5){const n=u16(b,1),pics=[];let o=3+8*n;
    for(let i=0;i<n;i++){const w=u16(b,3+8*i),h=u16(b,5+8*i),L=u32(b,7+8*i),src=b.subarray(o,o+L),px=new Uint8Array(w*h);let j=0,q=0;
      while(j<src.length&&q<px.length){const c=src[j++];if(c===0x7f){const k=src[j++],v=src[j++];for(let t=0;t<k&&q<px.length;t++)px[q++]=v;}else px[q++]=c;}
      pics.push({w,h,pixels:px});o+=L;}
    return {pictures:pics,palette:o+770<=b.length?pal6(b,o+2):null};}
  if(b[0]!==3)throw new Error('NVF kind '+b[0]+' is not read yet');
  const n=u16(b,1),pics=[];let o=3+8*n;
  for(let i=0;i<n;i++){const w=u16(b,3+8*i),h=u16(b,5+8*i),L=u32(b,7+8*i);pics.push({w,h,pixels:unpack(b.subarray(o+4,o+L))});o+=L;}
  return {pictures:pics,palette:pal6(b,o+2)};}

// ---------- battlefields and battles ----------
const W=25,H=24,OFF_FIELD=0xfe,OBJECT_BASE=50;
const BACKGROUNDS=['DUNGBACK.AIF','CITYBACK.AIF','LANDBACK.AIF','SHIPBACK.AIF'];
// SCENARIO.LST: u16 count, then 621-byte battlefields: name (20 bytes), background (0 dungeon, 1 town, 2 land, 3 ship),
// then 25 x 24 squares, row by row. 0 is open ground, FE is off the field, 50 and up is battlefield object (value - 50) in FIGHTOBJ.NVF.
function readScenarios(star){
  const b=star.get('SCENARIO.LST');if(!b||!b.length)throw new Error('SCENARIO.LST is missing from STAR.DAT.');
  const n=u16(b,0),size=(b.length-2)/n|0,out=[];
  for(let i=0;i<n;i++){const o=2+i*size;out.push({index:i,name:cstr(b,o,20),background:b[o+20],cells:b.slice(o+21,o+21+W*H)});}
  return out;}
// FIGHT.LST: u16 count, then 216-byte battles: name (20), u16 battlefield (counting from 1), 20 monsters of 5 bytes
// (monster number, column, row, facing, round it joins), 7 hero places of 4 bytes (column, row, facing, round),
// 30 u16 items left behind, then u16 ducats, silver, copper (our reading; not checked in play).
function readFights(star){
  const b=star.get('FIGHT.LST');if(!b||!b.length)throw new Error('FIGHT.LST is missing from STAR.DAT.');
  const n=u16(b,0),size=216,out=[];
  for(let i=0;i<n;i++){const o=2+i*size,f={index:i,name:cstr(b,o,20),scenario:u16(b,o+20)-1,monsters:[],heroes:[],items:[]};
    for(let k=0;k<20;k++){const q=o+22+5*k;if(b[q])f.monsters.push({monster:b[q],column:b[q+1],row:b[q+2],facing:b[q+3],round:b[q+4]});}
    for(let k=0;k<7;k++){const q=o+122+4*k;f.heroes.push({column:b[q],row:b[q+1],facing:b[q+2],round:b[q+3]});}
    for(let k=0;k<30;k++){const id=u16(b,o+150+2*k);if(id)f.items.push(id);}
    f.money={ducats:u16(b,o+210),silver:u16(b,o+212),copper:u16(b,o+214)};
    out.push(f);}
  return out;}

// Where a square's middle is on the 320 x 200 battle picture: columns run down-right, rows up-right.
const screenOf=(c,r)=>({x:10+10*c+10*r,y:116+5*c-5*r});
// Where the battlefield objects (FIGHTOBJ.NVF) stand on their square: STAR.EXE has two i16 numbers for each of the first
// 128 pictures, how far right and how far down. The picture's left edge is the square's middle - half its width + the
// first, its lower edge the middle + the second. Checked pixel for pixel against the original (fight FST000, 24 Dec 2026).
const OBJECT_MARK=[3,5,0,5,-2,5,0,4];   // pictures 73 to 76, to find the table by
function objectOffsets(exe){const at=o=>s16(exe,o);if(exe)for(let i=292;i+16<exe.length;i++){if(exe[i]!==3||exe[i+2]!==5)continue;if(OBJECT_MARK.every((v,k)=>at(i+2*k)===v))return Array.from({length:128},(_,k)=>[at(i-292+4*k),at(i-290+4*k)]);}
  return null;}
// Figure sets in STAR.DAT, in archive order from M_GAUKLE.ACE: a monster's picture number counts in this list,
// heroes use the first 20 (male and female of each class; the three elves share one).
function figureFiles(star){const i=star.list.findIndex(e=>/^M_GAUKLE\.ACE$/i.test(e.name));
  return i<0?[]:star.list.slice(i).filter(e=>/\.ACE$/i.test(e.name)).map(e=>e.name);}
const HERO_FIGURE=[0,1,2,3,4,5,6,7,8,9,9,9];       // class 1..12 -> pair in the list (x2, +1 for women)
// Which way a fighter faces: 0 down-right (a column on), 1 down-left (a row back), 2 up-left, 3 up-right: clockwise on the
// screen. Read off a film of the original (24 Dec 2026): the figures' films and FIGHT.LST both count this way.
const FACE=[[1,0],[0,-1],[-1,0],[0,1]];
const faceOf=(dc,dr)=>Math.abs(dc)>=Math.abs(dr)?(dc>=0?0:2):(dr>0?3:1);
// The films of a figure (ACE sequence numbers), each with one for every facing, two apart:
//   1 standing (179 with a bow or crossbow, 187 with a spear), 2 half way round to the next facing, 14 one step,
//   22 two steps, 30 struck by magic, 38 falling (one film), 9 lying (one), 195 turned to stone (one apart),
//   119 casting, 167 drinking; striking and parrying by the weapon in hand, the last byte of STAR.EXE's weapon rows:
//   0 knife or bare hands 71 / 111, 1 staff or mace 55 / 95, 2 sword 39 / 79, 3 axe 63 / 103; 4 bow 143, 5 thrown 135,
//   6 spear 151. Monsters strike with 71 and parry with 111. (Seen in the film: 1, 2, 14, 22, 32, 69, 75, 103, 125, 185;
//   the others are told by what they show.)
const SWING=[71,55,39,63,143,135,151],PARRY=[111,95,79,103];
function pose(set,u,kind,f){if(!set)return null;f=((f||0)%4+4)%4;const one=ids=>{for(const i of ids){const q=set.find(x=>x.id===i);if(q)return q;}return null;},s=u&&u.swing||0,far=u&&u.farSwing;
  switch(kind){case 'stand':return u&&u.status&&u.status.kind==='petrified'?one([195+f,1+2*f]):one(far===4?[179+2*f,1+2*f]:far===6?[187+2*f,1+2*f]:[1+2*f])||set[f]||set[0];
    case 'turn':return one([2+2*f]);case 'step':return one([14+2*f,22+2*f]);case 'walk':return one([22+2*f]);
    case 'swing':return one([(u&&u.monster==null?SWING[s]||71:71)+2*f,71+2*f,55+2*f]);case 'shot':return one([(SWING[far]||143)+2*f,143+2*f,71+2*f]);
    case 'parry':return one([(u&&u.monster==null?PARRY[s]||111:111)+2*f,111+2*f]);case 'magic':return one([30+2*f]);case 'cast':return one([119+2*f,159+2*f,71+2*f]);
    case 'drink':return one([167+2*f]);case 'fall':return one([38]);case 'lie':return one([9]);}
  return null;}
// how a path is walked: two squares in one film where the way goes straight on, single steps between; [from, squares, facing]
function strides(path){const out=[];let i=0;while(i<path.length-1){const d=k=>faceOf(path[k+1][0]-path[k][0],path[k+1][1]-path[k][1]);const f=d(i),two=i+2<path.length&&d(i+1)===f;out.push([i,two?2:1,f]);i+=two?2:1;}return out;}
const heroFigure=(cls,female)=>HERO_FIGURE[(cls||3)-1]*2+(female?1:0);

// ---------- a battle on the grid ----------
const STEPS=[[1,0],[-1,0],[0,1],[0,-1]];          // moving and hitting go along the grid lines only (the manual)
function openSquare(field,c,r){return c>=0&&r>=0&&c<W&&r<H&&field.cells[r*W+c]===0;}
// a hero's movement points, as STAR.EXE works them out: 8, fewer the more they carry for their strength
function heroPoints(h,R,opts){const base=opts.heroMove||8;if(!opts.items||!h.items||!h.attributes)return base;
  const w=h.items.reduce((a,x)=>a+((opts.items[x.item-1]||{}).weight||0),0),A=h.attributes.strength||{};
  const st=(A.normal!=null?A.normal+(A.change||0):A.now)||10;let p=base;
  for(const [k,n] of (R.burden_steps||[]))if(w>=st*k)p-=n;
  if(R.burden_limit&&w>=st*R.burden_limit)p=1;
  if(p>1&&R.heavy_item&&h.items.some(x=>x.item===R.heavy_item))p--;   // carrying this one item anywhere costs a point (STAR.EXE)
  return Math.min(R.max_points||12,Math.max(1,p));}
function makeBattle(fight,field,party,monsterDefs,opts){
  const F=opts.fight,rules={...F.DEFAULT_RULES,...(opts.rules||{})},rng=opts.rng||Math.random;
  const units=[],waiting=[];
  // anybody can stand on either side (the Instant Battle): a creature among the party's fighters comes with its number in
  // `monster`, a hero among the foes as the `hero` of their place, a fighter ready made
  party.slice(0,Math.max(7,fight.heroes.length)).forEach((h,i)=>{const p=fight.heroes[i];if(!p)return;
    units.push({...h,id:'h'+i,column:p.column,row:p.row,facing:p.facing,move:h.monster!=null?h.move||6:heroPoints(h,rules,opts),figure:h.figure,joins:p.round});});
  fight.monsters.forEach((m,i)=>{if(m.hero){units.push({...m.hero,side:'monsters',id:'m'+i,column:m.column,row:m.row,facing:m.facing,move:heroPoints(m.hero,rules,opts),joins:0});return;}
    const def=monsterDefs[m.monster-1];if(!def)return;
    const u={...F.monsterFighter(def,rules,rng,0),id:'m'+i,name:def.name,column:m.column,row:m.row,facing:m.facing,move:def.move||6,
      figure:def.picture,monster:m.monster,joins:m.round};
    (m.round?waiting:units).push(u);});
  const b={fight,field,rules,rng,units,waiting,round:1,log:[],over:null,acted:new Set(),mp:new Map(),ev:[]};
  units.filter(u=>u.joins).forEach(u=>{u.joins=0;});b.monsterDefs=monsterDefs;b.newMonster=(...x)=>newMonster(F,...x);b.tried=new Set();
  return b;}
// a creature called into the fight: it stands on the nearest open square and acts from the next round on
// (friend: it fights for the side of its caller, by itself)
function newMonster(F,b,def,friend,by,side){let at=null;for(let r=0;r<H;r++)for(let c=0;c<W;c++){if(!openSquare(b.field,c,r)||occupied(b,c,r))continue;
    const d=Math.abs(c-by.column)+Math.abs(r-by.row);if(!at||d<at.d)at={c,r,d};}
  if(!at)return null;b.called=(b.called||0)+1;
  const u={...F.monsterFighter(def,b.rules,b.rng,0),id:'c'+b.called,name:def.name,column:at.c,row:at.r,facing:by.facing||0,move:def.move||6,figure:def.picture,monster:def.id,joins:0};
  side=side||'party';u.side=friend?side:side==='party'?'monsters':'party';if(friend||u.side==='party')u.ally=true;b.units.push(u);b.acted.add(u.id);return u;}
const alive=(b,u)=>u.life>b.rules.knocked_out_at;
// under a spell that takes the turn away; a dominated fighter still acts, for the other side
const held=u=>!!(u.status&&u.status.kind!=='dominated');
// who the player moves: the heroes, not creatures fighting for them and not a hero under somebody else's will
const own=u=>u.side==='party'&&!u.ally&&!u.turned;
// what darkness and spells do to an attack or a parry
// Movement points (MP), as in the original's battle menu (FIGHT.LTX: "What are you going to do? You have %d MP left",
// "Move (1/F)", "Attack (3)", "Cast Spell (5)", "Use Item (3)", "Change Weapon (2)", "Drop Item (1)"): each round a
// fighter has their move value in points; walking costs 1 a square and every action its own cost. Attacking, casting,
// using an item and guarding end the fighter's turn; changing weapons and dropping things do not. The pool size and
// which actions end the turn are our reading, still to be checked against the program.
const MP_COST={move:1,attack:3,shoot:3,cast:5,item:3,weapon:2,drop:1,guard:0,exchange:2};
const mpOf=(b,u)=>b.acted.has(u.id)?0:(b.mp&&b.mp.has(u.id)?b.mp.get(u.id):u.move);
const spend=(b,u,n)=>{if(!b.mp)b.mp=new Map();b.mp.set(u.id,Math.max(0,mpOf(b,u)-n));};
const canPay=(b,u,what)=>mpOf(b,u)>=MP_COST[what];
const occupied=(b,c,r,except)=>b.units.some(u=>u!==except&&alive(b,u)&&u.column===c&&u.row===r);
// Squares a unit can reach this turn, with the steps to each: open ground, not through anyone.
function reach(b,u,budget){const most=budget==null?mpOf(b,u):budget;
  const key=(c,r)=>r*W+c,dist=new Map([[key(u.column,u.row),{c:u.column,r:u.row,d:0,from:null}]]),q=[[u.column,u.row]];
  while(q.length){const [c,r]=q.shift(),cur=dist.get(key(c,r));if(cur.d>=most)continue;
    for(const [dc,dr] of STEPS){const nc=c+dc,nr=r+dr,k=key(nc,nr);
      if(dist.has(k)||!openSquare(b.field,nc,nr)||occupied(b,nc,nr,u))continue;dist.set(k,{c:nc,r:nr,d:cur.d+1,from:key(c,r)});q.push([nc,nr]);}}
  return dist;}
const adjacent=(a,t)=>Math.abs(a.column-t.column)+Math.abs(a.row-t.row)===1;
function foesNextTo(b,u){return b.units.filter(t=>t.side!==u.side&&alive(b,t)&&adjacent(u,t));}
function faceTo(u,t){u.facing=faceOf(t.column-u.column,t.row-u.row);}
function moveTo(b,u,c,r){const R=reach(b,u),d=R.get(r*W+c);if(!d)return false;
  const path=[];for(let q=d;q;q=q.from!=null?R.get(q.from):null)path.unshift([q.c,q.r]);
  if(path.length>1){const a=path[path.length-2];u.facing=faceOf(c-a[0],r-a[1]);}u.column=c;u.row=r;spend(b,u,d.d*MP_COST.move);
  if(b.ev&&path.length>1)b.ev.push({k:'move',id:u.id,path});b.log.push([b.round,u.name,'moves',null]);guardStrikes(b,u);return true;}
// Where the attacker stands relative to the target's facing (FACE): front, flank or rear.
function arcOf(u,t){const face=FACE[t.facing||0];const dc=u.column-t.column,dr=u.row-t.row;
  const v=Math.abs(dc)>=Math.abs(dr)?[Math.sign(dc),0]:[0,Math.sign(dr)];const d=v[0]*face[0]+v[1]*face[1];
  return d>0?'front':d<0?'rear':'flank';}
// One blow. Two ways, by rules.blow: the program's own (strikeProgram), or the Rabblings one (strikeOurs), where a flank
// (-3 PA, +1 AT) or rear (no parry, +2 AT) shifts the odds, a low confirmed roll is a power blow (bypasses parry and
// armour, max damage), and a parry glances for chip damage instead of fully blocking. Fumbles, wear and magical foes are in both.
// What happened is told in b.dice.notes, in order: {t:'fumble'|'parry fumble'|'break'|'wound'|'self'|'miss'|'parry'|'nothing', who, by, dmg}.
function strike(b,u,t){const was=t.life,wasU=u.life;b.dice={notes:[]};const res=(b.rules.blow==='ours'?strikeOurs:strikeProgram)(b,u,t);
  if(b.ev){b.ev.push({k:'blow',id:u.id,tid:t.id,res,dmg:Math.max(0,was-t.life),self:Math.max(0,wasU-u.life),dice:b.dice,round:b.round});for(const x of [t,u])if(!alive(b,x))b.ev.push({k:'die',id:x.id,out:x.life>0});}
  if(!b.quick)(b.pressed||(b.pressed=new Set())).add(t.id);return res;}
const d20=b=>1+Math.floor(b.rng()*20),dn=(b,n)=>1+Math.floor(b.rng()*n),note=(b,t,who,by,dmg)=>{if(!b.dice)b.dice={notes:[]};(b.dice.notes||(b.dice.notes=[])).push({t,who:who&&who.id,by:by&&by.id,dmg:dmg||0});};
// a wound: twice as deep in the computer combat window
// what a Guardian spell still soaks up (Rabblings rules)
function soak(b,t,n){if(!(n>0&&t.shield>0&&b.rules.magic_shield))return n;const s=Math.min(n,t.shield);t.shield-=s;return n-s;}
function wound(b,u,t,n,kind){if(b.quick)n*=b.rules.computer_damage||1;n=soak(b,t,n);if(n<=0){note(b,'nothing',t,u);return 0;}t.life-=n;wake(t);if(b.S&&u!==t)b.S.hurt(b,u,t);note(b,kind||'wound',t,u,n);
  if(typeof window!=='undefined'&&window.RabRumble)window.RabRumble.hit();b.log.push([b.round,u.name,u===t?'gets hurt':'hits',u===t?null:t.name,n,t.life]);
  if(!alive(b,t))b.log.push([b.round,t.name,t.life<=0?'dies':'falls',null]);return n;}
const proof=(b,u,t)=>!!(b.rules.spell_proof&&t.magical&&t.monster!=null&&u.monster==null&&!u.magicWeapon);
const harm=(b,u,t)=>proof(b,u,t)?0:Math.max(0,b.F.roll(u.damage,b.rng)-t.armour);
const helpless=(b,t)=>!!(b.S&&b.S.under(t)==='none');
// a hero's weapon breaks: from here on it is bare hands, until a smith has mended it
const weaponIn=u=>(u.items||[]).find(x=>x.slot===3);
function breakWeapon(b,u){if(u.monster!=null||u.broken||u.breakage==null||u.breakage===-99)return false;const x=weaponIn(u);if(x)x.broken=true;u.broken=true;u.breakage=-99;u.magicWeapon=false;u.attack+=(u.bare||{attack:0}).attack;u.parry+=(u.bare||{parry:0}).parry;
  u.damage={count:1,sides:6,code:1,plus:(u.mods||[]).reduce((n,c)=>n+(c.damage||0),0)};u.swing=0;u.weapon='bare hands';note(b,'break',u);b.log.push([b.round,u.name,'has a broken weapon',null]);return true;}
function wear(b,u){if(!b.rules.weapon_wear||u.monster!=null||u.broken||u.breakage==null||u.breakage===-99)return;const x=weaponIn(u),n=x&&x.wear!=null?x.wear:u.breakage;
  if(n>3&&dn(b,12)+n>15){breakWeapon(b,u);return;}if(x&&n<20)x.wear=n+1;}
// u fumbled the attack, or t the parry (parry true): 2 to 12, all as likely. 2: the attacker's weapon breaks; 3 to 8: the other one
// gets a blow in; 9 to 11: the fumbler is hurt; 12: nothing more
function fumble(b,who,other,parry,value){note(b,parry?'parry fumble':'fumble',who,other);b.log.push([b.round,who.name,parry?'fumbles the parry against':'fumbles the attack on',other.name]);const k=1+dn(b,11);
  if(k===2){if(!parry)breakWeapon(b,who);}else if(k<=8){if(alive(b,other)&&!helpless(b,other)&&d20(b)<=value){const n=harm(b,other,who);if(n>0)wound(b,other,who,n);}}else if(k<=11)wound(b,who,who,dn(b,6),'self');}
// the numbers a blow is rolled against: at, and pa (null: no parry)
function odds(b,u,t){const R=b.rules,S=b.S,low=w=>w==='none'?0:w,dark=b.dark&&S?S.DEFAULT_SPELL_RULES.dark:0,ours=R.blow==='ours',pressed=!!(b.pressed&&b.pressed.has(t.id));let at=u.attack+modeOf(b,u,'attack')+dark,pa=t.parry+modeOf(b,t,'parry')+dark,can=true;
  if(S){const w=S.under(t);if(w==='none')can=false;pa+=low(w);at+=low(S.under(u));if(t.unseen)at-=5;}
  const guarding=b.guarding&&b.guarding.has(t.id);if(guarding)pa+=(R.guard_parry||0)+(R.guard_bonus||0);if(u.monster==null)at+=R.hero_attack||0;
  if(ours){if(R.facing_flanking){const w=arcOf(u,t);if(w==='flank'){at+=1;pa-=3;}else if(w==='rear'){at+=2;can=false;}}if((b.parried.get(t.id)||0)>=R.parry_each_round+(guarding?1:0))can=false;}
  else if(pressed){at+=R.pressed_attack||0;can=false;}
  at=Math.floor(at/(1+(t.doubles||0)))+(b.quick?R.computer_attack||0:0);return {at,pa:can?Math.max(0,pa):null};}
function strikeProgram(b,u,t){faceTo(u,t);const R=b.rules,{at,pa}=odds(b,u,t),a=d20(b),D=b.dice;D.at=at;D.atRoll=a;D.dmgText=b.F.diceText?b.F.diceText(u.damage):'';D.armour=t.armour;
  if(R.fumbles&&a===20&&d20(b)>at-9){if(!helpless(b,t))fumble(b,u,t,false,odds(b,t,u).at-(t.monster==null?R.hero_attack||0:0));else{note(b,'miss',u,t);}return 'fumble';}
  if(a>at){note(b,'miss',u,t);b.log.push([b.round,u.name,'misses',t.name]);return 'miss';}
  if(pa!=null){const p=d20(b);D.pa=pa;D.paRoll=p;b.parried.set(t.id,(b.parried.get(t.id)||0)+1);
    if(R.fumbles&&p===20&&d20(b)>pa-7){D.paFumble=true;fumble(b,t,u,true,at);if(!alive(b,t))return 'hit';}
    else if(p<=pa){note(b,'parry',t,u);b.log.push([b.round,u.name,'is parried by',t.name]);if(p===a){wear(b,u);wear(b,t);}return 'parry';}}
  const crit=u.monster==null&&t.monster!=null&&a<(R.critical_from||0)+Math.floor((b.round-1)/2),raw=b.F.roll(u.damage,b.rng)+(crit?dn(b,10):0);D.raw=raw;D.critical=crit;if(crit)D.armour=0;
  wound(b,u,t,proof(b,u,t)?0:Math.max(0,crit?raw:raw-t.armour));return crit?'critical':'hit';}
// the attack mode's change to attack or parry (the manual's Character Options)
const modeOf=(b,u,k)=>{const m=u.mode==='aggressive'?b.rules.mode_aggressive:u.mode==='careful'?b.rules.mode_careful:null;return m&&m[k]||0;};
function strikeOurs(b,u,t){const R=b.rules;faceTo(u,t);
  const {at,pa}=odds(b,u,t),a=d20(b),D=b.dice;D.at=at;D.atRoll=a;D.dmgText=b.F.diceText?b.F.diceText(u.damage):'';D.armour=t.armour;
  if(R.fumbles&&a>=R.always_miss&&!helpless(b,t)&&d20(b)>at-9){fumble(b,u,t,false,odds(b,t,u).at-(t.monster==null?R.hero_attack||0:0));return 'fumble';}
  if(!(a<=R.always_hit||(a<R.always_miss&&a<=at))){note(b,'miss',u,t);b.log.push([b.round,u.name,'misses',t.name]);return 'miss';}
  let power=false;
  if(R.power_blow){const pbMax=at>=R.power_blow_high_skill?R.power_blow_high_roll_max:R.power_blow_roll_max;
    if(a<=pbMax){const c=d20(b);power=(c===1)||(c<R.always_miss&&c<=at);}}
  if(!power&&pa!=null){b.parried.set(t.id,(b.parried.get(t.id)||0)+1);
    const p=d20(b);D.pa=pa;D.paRoll=p;
    if(R.fumbles&&p>=R.always_miss&&d20(b)>pa-7){D.paFumble=true;fumble(b,t,u,true,at);if(!alive(b,t))return 'hit';}
    else if(p<R.always_miss&&p<=pa){if(p===a){wear(b,u);wear(b,t);}
      if(R.glancing_on_parry&&p!==1){const sp=soak(b,t,(proof(b,u,t)?0:Math.max(R.glancing_min,Math.floor((b.F.roll(u.damage,b.rng)-t.armour)*R.glancing_weapon_mult)))*(b.quick?R.computer_damage||1:1));
        t.life-=sp;if(sp)wake(t);note(b,sp?'wound':'nothing',t,u,sp);if(sp&&typeof window!=='undefined'&&window.RabRumble)window.RabRumble.hit();b.log.push([b.round,u.name,'glances',t.name,sp,t.life]);
        if(!alive(b,t))b.log.push([b.round,t.name,t.life<=0?'dies':'falls',null]);return 'glance';}
      note(b,'parry',t,u);b.log.push([b.round,u.name,'is parried by',t.name]);return 'parry';}}
  const maxd=u.damage.plus+u.damage.count*(u.damage.sides||6),raw=power?maxd:b.F.roll(u.damage,b.rng),sp=soak(b,t,(proof(b,u,t)?0:power?maxd:Math.max(0,raw-t.armour))*(b.quick?R.computer_damage||1:1));D.raw=raw;D.power=power;
  t.life-=sp;if(sp){wake(t);if(b.S)b.S.hurt(b,u,t);}note(b,sp?'wound':'nothing',t,u,sp);if(sp&&typeof window!=='undefined'&&window.RabRumble)(power?window.RabRumble.crit():window.RabRumble.hit());
  b.log.push([b.round,u.name,power?'lands a power blow on':'hits',t.name,sp,t.life]);
  if(!alive(b,t))b.log.push([b.round,t.name,t.life<=0?'dies':'falls',null]);return power?'power':'hit';}
// the chance that a blow or a shot at t lands, 0 to 1, by the same rules (for the card over a fighter)
const share=v=>Math.max(0,Math.min(20,v))/20;
function chance(b,u,t,far){if(far){const s=shotOdds(b,u,t);return s.dodge==null?share(Math.max(1,Math.min(19,s.at))):share(s.at)*(1-share(s.dodge));}
  const R=b.rules,{at,pa}=odds(b,u,t);
  // the program's: a 20 counts as any other roll unless it turns into a fumble
  if(R.blow!=='ours'){const top=(v,less)=>share(Math.min(19,v))+(v>=20?(1-(R.fumbles?share(20-(v-less)):0))/20:0);return top(at,9)*(pa==null?1:1-top(pa,7));}
  // ours: a power blow skips the parry, and a glancing one still hurts
  const hit=Math.max(R.always_hit,Math.min(R.always_miss-1,at)),most=at>=R.power_blow_high_skill?R.power_blow_high_roll_max:R.power_blow_roll_max,power=R.power_blow?Math.min(hit,most)/20*share(Math.max(1,Math.min(19,at))):0;
  const stopped=pa==null?0:R.glancing_on_parry?share(Math.min(1,pa)):share(Math.min(19,pa));return power+(hit/20-power)*(1-stopped);}
// A shot or throw at someone further away, as the program does it. A hero hits with a d20 at or under the missile value, less
// how hard the weapon is, 2 a distance band, and easier at larger foes (2 a size); 1 always hits, 20 never. Damage gets the
// band's change, then armour comes off. A monster hits with its attack value, and a hero may still duck: (courage + agility +
// intuition) / 4. Nobody parries a shot. Out of reach (-99) means no shot.
function shotOdds(b,u,t){const m=u.missile,band=b.F.bandOf(Math.abs(u.column-t.column)+Math.abs(u.row-t.row),b.rules),S=b.S,low=w=>w==='none'?0:w,A=t.attributes||{},v=k=>{const x=A[k];return x&&typeof x==='object'?x.now:x||0;};
  if(u.monster==null)return {band,at:m.value-(m.hard||0)-2*band+2*(t.size||3),dodge:null};
  return {band,at:Math.max(0,m.value+(S?low(S.under(u)):0)+(b.dark&&S?S.DEFAULT_SPELL_RULES.dark:0)),dodge:t.monster==null&&!helpless(b,t)?Math.floor((v('courage')+v('agility')+v('intuition'))/4):0};}
function canShoot(b,u,t){if(!u.missile||u.missile.shots<=0||!alive(b,t)||t.side===u.side||adjacent(u,t))return false;
  const band=b.F.bandOf(Math.abs(u.column-t.column)+Math.abs(u.row-t.row),b.rules),m=u.missile.bands[Math.min(6,band)];
  return band<=6&&m!==-99&&Math.abs(u.column-t.column)+Math.abs(u.row-t.row)<=(b.rules.missile_max_squares||99);}
function shoot(b,u,t){
  if(!alive(b,u)||held(u)||b.acted.has(u.id)||!canShoot(b,u,t)||!canPay(b,u,'shoot'))return null;b.acted.add(u.id);faceTo(u,t);u.missile.shots--;const was=t.life;
  let hit='miss';const ev=()=>{if(b.ev){b.ev.push({k:'shot',id:u.id,tid:t.id,res:hit,dmg:Math.max(0,was-t.life)});if(!alive(b,t))b.ev.push({k:'die',id:t.id});}};
  const s=shotOdds(b,u,t),a=d20(b),hits=s.dodge==null?a===1||a<20&&a<=s.at:a<=s.at&&d20(b)>s.dodge;
  if(!hits){b.log.push([b.round,u.name,'shoots and misses',t.name]);ev();check(b);return 'miss';}
  hit='hit';const sp=soak(b,t,(proof(b,u,t)?0:Math.max(0,b.F.roll(u.missile.damage,b.rng)+u.missile.bands[s.band]-t.armour))*(b.quick?b.rules.computer_damage||1:1));t.life-=sp;if(sp)wake(t);if(sp&&typeof window!=='undefined'&&window.RabRumble)window.RabRumble.hit();
  b.log.push([b.round,u.name,'shoots',t.name,sp,t.life]);if(!alive(b,t))b.log.push([b.round,t.name,t.life<=0?'dies':'falls',null]);
  ev();check(b);return 'hit';}
const wake=t=>{if(t.status&&t.status.wakes)t.status=null;};
// Spells (roa2spells): the battle's spell list is b.spells; a monster knows the spells of its list (b.monsterSpells).
function spellsOf(b,u){if(!b.S||!b.spells)return [];if(u.monster==null)return b.spells;
  const M=b.monsterSpells,L=M&&u.spell_list!=null&&M.lists[u.spell_list];if(!u.astral||!L)return [];
  return u.book||(u.book=L.spells.map(i=>M.spells[i-1]).filter(Boolean).map(s=>({...s,id:s.as,name:(b.spells.find(x=>x.id===s.as)||{}).name||'a spell'})));}
function castSpell(b,u,s,t,opts){if(b.acted.has(u.id)||held(u)||!alive(b,u)||!spellsOf(b,u).includes(s)||!b.S.castable(b,u,[s]).length||!canPay(b,u,'cast'))return null;
  const was=t&&t.life;const res=b.S.cast(b,u,s,t,opts);
  if(res){b.acted.add(u.id);if(b.ev&&t){b.ev.push({k:'cast',id:u.id,tid:t.id,spell:s.name,dmg:Math.max(0,was-t.life),heal:Math.max(0,t.life-was)});if(!alive(b,t))b.ev.push({k:'die',id:t.id});}
    if(b.onCast)try{b.onCast(u,s);}catch(e){}}check(b);return res;}
// Guard: in the original's battle menu, with no cost shown; it ends the fighter's turn. What else it does in the
// original is not found yet. Under the Rabblings rules (rules.guard_bonus) a guarding fighter gets that much parry and
// one more parry until the round ends; the original rules have no bonus.
function guard(b,u){if(b.acted.has(u.id)||!alive(b,u))return false;b.acted.add(u.id);
  (b.guarding||(b.guarding=new Set())).add(u.id);(b.lying||(b.lying=new Set())).add(u.id);b.log.push([b.round,u.name,'guards',null]);return true;}
// a guard strikes at the first foe who steps next to them (once a round)
function guardStrikes(b,mover){if(!b.lying)return;for(const g of b.units){if(!b.lying.has(g.id)||g.side===mover.side||!alive(b,g)||!alive(b,mover)||!adjacent(g,mover))continue;
  b.lying.delete(g.id);b.log.push([b.round,g.name,'strikes from guard at',mover.name]);strike(b,g,mover);check(b);}}
// Wait (in the manual's menu): the fighter acts later this round, once
function wait(b,u){if(!b.order||b.acted.has(u.id)||(b.waited&&b.waited.has(u.id)))return false;(b.waited||(b.waited=new Set())).add(u.id);
  const i=b.order.indexOf(u.id);if(i>=0){b.order.splice(i,1);b.order.push(u.id);}b.log.push([b.round,u.name,'waits',null]);return true;}
// Flee: a hero who steps off the edge of the field leaves the fight for good (the manual)
function atEdge(b,u){return STEPS.some(([dc,dr])=>{const c=u.column+dc,r=u.row+dr;return c<0||r<0||c>=W||r>=H||b.field.cells[r*W+c]===OFF_FIELD;});}
function flee(b,u){if(!alive(b,u)||b.acted.has(u.id)||!atEdge(b,u))return false;b.acted.add(u.id);b.units.splice(b.units.indexOf(u),1);(b.fled||(b.fled=[])).push(u);
  b.log.push([b.round,u.name,'flees the fight',null]);if(b.ev)b.ev.push({k:'flee',id:u.id});check(b);return true;}
// Use Item: a potion from the pack (the manual: 3 points, ends the turn). What each potion does, from STAR.EXE:
// healing 10 life, strong healing 1d20+10, super healing 40; magic 10 astral, strong magic 30 astral (magic potions
// only for the magic classes, 7 and up). Never above the hero's maximum.
const POTIONS={'healing potion':{life:'10'},'strong healing potion':{life:'1d20+10'},'super healing potion':{life:'40'},
  'magic potion':{astral:'10',magic:true},'strong magic potion':{astral:'30',magic:true}};
const LEFT_HAND=9;   // the left hand (where a shield is carried); the manual: a character can use any item held in the left hand
function exchangeItem(b,u,x){if(!alive(b,u)||b.acted.has(u.id)||!canPay(b,u,'exchange')||!x)return false;const held=u.items.find(y=>y.slot===LEFT_HAND);
  const from=x.slot;if(held)held.slot=from;x.slot=LEFT_HAND;spend(b,u,MP_COST.exchange);b.log.push([b.round,u.name,'takes an item in hand',null]);if(b.onRefit)try{b.onRefit(u);}catch(e){}return true;}
function useItem(b,u,x,name){if(!alive(b,u)||b.acted.has(u.id)||!canPay(b,u,'item'))return null;const P=POTIONS[name];if(!P||!x||x.slot!==LEFT_HAND)return null;
  const roll=t=>{const m=/^(?:(\d+)d(\d+))?\+?(\d+)?$/.exec(t);let s=+(m[3]||0);for(let i=0;i<+(m[1]||0);i++)s+=1+Math.floor(b.rng()*+m[2]);return s;};
  let txt='';if(P.life){const g=Math.min(u.lifeMax-u.life,roll(P.life));u.life+=g;txt=g+' life';if(b.ev)b.ev.push({k:'heal',id:u.id,heal:g});}
  const cls=u.class!=null?u.class:(u.hero&&u.hero.class)||0;
  if(P.astral&&u.astralMax&&!(P.magic&&cls<7)){const g=Math.min(u.astralMax-u.astral,roll(P.astral));u.astral+=g;txt=g+' astral';}
  if(!txt)txt='no effect';const i=u.items.indexOf(x);if(i>=0)u.items.splice(i,1);b.acted.add(u.id);b.log.push([b.round,u.name,'drinks a '+name+' ('+txt+')',null]);return txt;}
function attack(b,u,t){if(!alive(b,u)||held(u)||!adjacent(u,t)||!alive(b,t)||b.acted.has(u.id)||!canPay(b,u,'attack'))return null;b.acted.add(u.id);let res=strike(b,u,t);
  for(let k=1;k<(u.attacks||1)&&alive(b,t)&&alive(b,u);k++){const d=u.damage;if(u.damage2&&k===1)u.damage=u.damage2;res=strike(b,u,t)||res;u.damage=d;}
  check(b);return res;}
// A foe turned to stone or into a toadstool, or fighting for the heroes, is out of it: the heroes have won when nobody else stands.
const out=u=>!!(u.status&&(u.status.kind==='petrified'||u.status.kind==='toadstool'));
function check(b){const up=s=>b.units.some(u=>alive(b,u)&&!out(u)&&(s==='party'?own(u):u.side===s&&!u.turned&&!(b.fight.instant&&u.ally)))||(s==='monsters'&&b.waiting.length);
  // Heroes who got away save the party. When nobody got away and all who stand are stone or under a foe's will, the program calls it lost.
  if(!up('party'))b.over=b.fled&&b.fled.some(u=>(u.monster==null||b.fight.instant)&&(u.home||u.side)==='party'&&alive(b,u))?'fled':'monsters';else if(!up('monsters'))b.over='party';
  if(b.over&&b.S)for(const u of b.units)if(u.monster==null&&u.turned)b.S.freed(b,u);return b.over;}
function tryRecover(b,u){if(!u.status||!b.S||b.tried&&b.tried.has(u.id))return;(b.tried||(b.tried=new Set())).add(u.id);b.S.recover(b,u);}
// in panic: away from the foes to the nearest edge, and off the field
function runAway(b,u){const edge=(c,r)=>Math.min(c,r,W-1-c,H-1-r);if(atEdge(b,u)){b.units.splice(b.units.indexOf(u),1);if(u.monster==null||b.fight.instant)(b.fled||(b.fled=[])).push(u);
    b.log.push([b.round,u.name,'runs from the fight',null]);if(b.ev)b.ev.push({k:'flee',id:u.id});b.acted.add(u.id);check(b);return;}
  let best=null;for(const s of reach(b,u).values()){const o=[[0,1],[0,-1],[1,0],[-1,0]].some(([x,y])=>{const c=s.c+x,r=s.r+y;return c<0||r<0||c>=W||r>=H||b.field.cells[r*W+c]===OFF_FIELD;}),v=o?-100+s.d:edge(s.c,s.r)*4-s.d*.1;if(!best||v<best.v)best={...s,v};}
  if(best&&(best.c!==u.column||best.r!==u.row))moveTo(b,u,best.c,best.r);b.acted.add(u.id);}
// A computer turn for one unit: step towards the nearest standing enemy, then hit one next to it.
function autoTurn(b,u){
  if(!alive(b,u)||b.over)return;
  tryRecover(b,u);if(u.status&&u.status.kind==='fleeing')return runAway(b,u);
  if(held(u)){b.log.push([b.round,u.name,'is '+(u.status.kind==='toadstool'?'a toadstool':u.status.kind),null]);b.acted.add(u.id);return;}
  if(b.S&&u.astral&&!(b.noMagic&&u.side==='party')){const pick=b.S.autoCast(b,u,spellsOf(b,u));
    if(pick&&(pick[1].side===u.side||!foesNextTo(b,u).length||u.side==='monsters'||b.fight.instant)&&castSpell(b,u,pick[0],pick[1]))return;}
  if(!foesNextTo(b,u).length&&u.missile){const shots=b.units.filter(t=>canShoot(b,u,t)).sort((x,y)=>
      (Math.abs(x.column-u.column)+Math.abs(x.row-u.row))-(Math.abs(y.column-u.column)+Math.abs(y.row-u.row)));
    if(shots.length){shoot(b,u,shots[0]);return;}}
  if(!foesNextTo(b,u).length){const foes=b.units.filter(t=>t.side!==u.side&&alive(b,t));if(!foes.length)return;
    const d=reach(b,u),mp=mpOf(b,u),keep=MP_COST.attack;let best=null;
    for(const s of d.values()){let near=1e9;for(const f of foes)near=Math.min(near,Math.abs(f.column-s.c)+Math.abs(f.row-s.r));
      const strikes=near===1&&s.d<=mp-keep;   // next to a foe with points left to hit it
      if(!best||(strikes&&!best.strikes)||(strikes===best.strikes&&(near<best.near||(near===best.near&&s.d<best.d))))best={...s,near,strikes};}
    if(best&&(best.c!==u.column||best.r!==u.row))moveTo(b,u,best.c,best.r);if(!alive(b,u)||b.over){b.acted.add(u.id);return;}}
  const next=foesNextTo(b,u);if(next.length){next.sort((x,y)=>x.life-y.life);attack(b,u,next[0]);}
  b.acted.add(u.id);}
// The round: everyone acts once. STAR.EXE has no initiative roll: the sides take turns. Which side starts is a coin
// toss each round (the fight could also set fight.first 'party' or 'monsters' for round 1; not read from the files yet); then the side with more fighters still to act takes
// (more / fewer) turns in a row, at least one, so the turns are shared out evenly; a side with nobody left hands over.
// Heroes go in party order, monsters in list order. The whole round's order is worked out at its start (the fight
// order strip shows it) and again for the rest of the round whenever someone falls.
function sideOrder(b,party,monsters,side){const P=[...party],M=[...monsters],out=[];
  while(P.length||M.length){side=side==='party'?'monsters':'party';
    const mine=side==='party'?P:M,theirs=side==='party'?M:P;if(!mine.length)continue;
    const n=!theirs.length?mine.length:mine.length<=theirs.length?1:Math.floor(mine.length/theirs.length);
    for(let k=0;k<n&&mine.length;k++)out.push(mine.shift());}
  return out;}
function startRound(b){const R=b.rules,up=b.units.filter(u=>alive(b,u));
  if(R.turn_order==='sides'){const first=b.round===1&&b.fight&&b.fight.first||(b.rng()<.5?'party':'monsters');
    b.order=sideOrder(b,up.filter(u=>u.side==='party').map(u=>u.id),up.filter(u=>u.side!=='party').map(u=>u.id),first==='party'?'monsters':'party');}
  else{const die=R.initiative_die||20;
    const roll=up.map(u=>({id:u.id,v:1+Math.floor(b.rng()*die)+(u.initiative||0),p:u.side==='party'?1:0}));
    roll.sort((x,y)=>y.v-x.v||y.p-x.p);b.order=roll.map(x=>x.id);}
  b.turnAt=0;b.waited=new Set();b.orderCount=up.length;return b.order;}
// someone fell (or fled) mid-round: share out the rest of the round again from the new counts, as the program does.
// A run of turns already under way finishes first (the program counts the run down before it looks at the sides again).
function reshare(b){if(b.rules.turn_order!=='sides'||!b.order)return;const live=b.units.filter(u=>alive(b,u)).length;if(live===b.orderCount)return;b.orderCount=live;
  const all=[...b.units,...(b.fled||[])],byId=id=>all.find(x=>x.id===id);
  // the fighter at turnAt counts as the last one if they have acted, or fell (or fled) during their own turn
  const at=b.order[b.turnAt],au=at!=null?byId(at):null,atDone=!!au&&(b.acted.has(at)||!b.units.includes(au)||!alive(b,au));
  const lastId=atDone?at:b.order[b.turnAt-1],last=lastId!=null?byId(lastId):null;
  const cut=atDone?b.turnAt+1:b.turnAt,done=b.order.slice(0,cut);
  const waited=b.waited?[...b.waited]:[];
  const rest=b.order.slice(cut).map(byId).filter(u=>u&&b.units.includes(u)&&alive(b,u)&&!b.acted.has(u.id)&&!waited.includes(u.id));
  const late=b.order.slice(cut).filter(id=>waited.includes(id)).map(byId).filter(u=>u&&b.units.includes(u)&&alive(b,u)&&!b.acted.has(u.id));
  const side=last?(last.side==='party'?'party':'monsters'):'monsters',run=[];
  // the rest of the run in progress: the units straight after, on the same side, in the old order
  if(last){for(const id of b.order.slice(cut)){const u=byId(id);if(!u||waited.includes(id))continue;if((u.side==='party')!==(side==='party'))break;
      if(rest.includes(u))run.push(u);}}
  const others=rest.filter(u=>!run.includes(u));
  b.order=[...done,...run.map(u=>u.id),...sideOrder(b,others.filter(u=>u.side==='party').map(u=>u.id),others.filter(u=>u.side!=='party').map(u=>u.id),side),...late.map(u=>u.id)];}
function current(b){if(!b.order)startRound(b);reshare(b);while(b.turnAt<b.order.length){const u=b.units.find(x=>x.id===b.order[b.turnAt]);if(u&&alive(b,u)&&!b.acted.has(u.id))return u;b.turnAt++;}return null;}
function upNext(b,n){if(!b.order)startRound(b);reshare(b);const out=[];for(let i=b.turnAt;i<b.order.length&&out.length<n;i++){const u=b.units.find(x=>x.id===b.order[i]);if(u&&alive(b,u)&&!b.acted.has(u.id)&&!out.includes(u))out.push(u);}return out;}
function finishTurn(b,u){if(u)b.acted.add(u.id);return current(b);}
function runUntilHero(b,autoParty){for(let g=0;g<100000&&!b.over;g++){const u=current(b);
    if(!u){newRound(b);continue;}
    tryRecover(b,u);if(own(u)&&!autoParty&&!u.status)return u;
    autoTurn(b,u);b.acted.add(u.id);}
  return null;}
// End of the round: whoever has not acted yet acts (heroes too if autoParty, otherwise they lose their turn), then
// a new round starts (and late monsters join if their square is free).
function endTurn(b,autoParty){
  if(b.over)return b.over;if(!b.order)startRound(b);
  for(let u=current(b);u&&!b.over;u=current(b)){if(own(u)&&!autoParty)b.acted.add(u.id);else{autoTurn(b,u);b.acted.add(u.id);}}
  return newRound(b);}
function newRound(b){if(b.over)return b.over;
  b.round++;b.acted=new Set();b.parried=new Map();b.pressed=new Set();b.guarding=new Set();b.mp=new Map();b.waited=new Set();
  b.tried=new Set();if(b.S)b.S.wearOff(b);
  for(const u of [...b.waiting])if(u.joins<=b.round&&!occupied(b,u.column,u.row)){b.units.push(u);b.waiting.splice(b.waiting.indexOf(u),1);b.log.push([b.round,u.name,'joins',null]);
    b.pack=b.units.filter(x=>x.side==='monsters'&&alive(b,x));}   // a fresh wave starts a new pack: earlier dead no longer count
  // morale: a monster pack beaten below the threshold routs, ending the mop-up (party win). Never while reinforcements
  // are still due; and after a wave joins, only the pack as it stood then counts.
  if(b.rules.morale_rout&&!b.fight.instant&&!b.over&&!b.waiting.length){const grp=b.pack||b.units.filter(u=>u.side==='monsters');
    const max=grp.reduce((a,u)=>a+(u.lifeMax||0),0),cur=grp.reduce((a,u)=>a+Math.max(0,u.life),0);
    if(grp.length&&max&&cur<max*b.rules.morale_hp_percent/100){b.over='party';b.routed=true;b.log.push([b.round,'The enemies','rout',null]);}}
  if(b.lying)b.lying.clear();startRound(b);
  if(b.round>b.rules.max_rounds)b.over='nobody';
  return check(b);}
// What the party finds after winning: the battle's items and money (our reading of FIGHT.LST).
function loot(b,items){if(b.over!=='party')return null;const m=b.fight.money;
  return {items:b.fight.items.map(id=>{const it=items&&items[id-1];return it?it.name:'item '+id;}),money:m.ducats+'D '+m.silver+'S '+m.copper+'B'};}
function startBattle(fight,field,party,monsterDefs,opts){const b=makeBattle(fight,field,party,monsterDefs,opts);b.breakWeapon=u=>breakWeapon(b,u);b.F=opts.fight;b.parried=new Map();
  b.S=opts.spellsModule||null;b.spells=opts.spells||null;b.spellRules=opts.spellRules||null;b.monsterSpells=opts.monsterSpells||null;b.alive=alive;check(b);return b;}

const api={FACE,faceOf,pose,strides,own,tryRecover,held,meter,unrle,loot,shoot,canShoot,unrun,unpack,readAIF,readACE,readNVF,readScenarios,readFights,screenOf,objectOffsets,figureFiles,heroFigure,BACKGROUNDS,OBJECT_BASE,OFF_FIELD,
  GRID:{columns:W,rows:H},startBattle,check,castSpell,spellsOf,reach,moveTo,attack,guard,wait,flee,atEdge,chance,odds,breakWeapon,useItem,exchangeItem,LEFT_HAND,POTIONS,heroPoints,autoTurn,mpOf,canPay,MP_COST,startRound,current,upNext,finishTurn,runUntilHero,newRound,endTurn,sideOrder,foesNextTo,alive,openSquare};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ROA2BATTLE=api;
})(typeof window!=='undefined'?window:globalThis);
