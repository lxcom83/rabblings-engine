// ---------- Realms of Arkania 1 (Blade of Destiny) file reader: reads the player's own game files, ships no art or maps ----------
// Our own code, written from our own notes in FORMATS.md. Nothing from the game is in this repository:
// the player picks their game folder on their own device, and the files are read in this page only.
// No drawing on screen here: the view functions hand back 208 x 135 pictures as colour numbers plus a palette.
(function(root){
'use strict';
const u16=(b,o)=>b[o]|b[o+1]<<8, s16=(b,o)=>(u16(b,o)<<16)>>16, u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0, s8=v=>v>127?v-256:v;
// The game's texts use the DOS character set (code page 437); only the letters its languages need are listed.
const DOS={0x81:'ü',0x82:'é',0x84:'ä',0x85:'à',0x87:'ç',0x88:'ê',0x8a:'è',0x8e:'Ä',0x90:'É',0x94:'ö',0x99:'Ö',0x9a:'Ü',0xe1:'ß'};
const chars=b=>{let s='';for(const c of b)s+=DOS[c]||String.fromCharCode(c);return s;};
const cstr=(b,o,n)=>{let e=o;while(e<o+n&&e<b.length&&b[e])e++;return chars(b.subarray(o,e));};

// ---------- the archive (SCHICK.DAT, BLADE.DAT) ----------
// It holds no names, only u32 start places, one per file, straight from byte 0. A file runs to the next one's start.
// The program asks for files by number. These are the names it uses for those numbers.
const TOWN_FILES=('THORWAL SERSKE BREIDA PEILINEN ROVAMUND NORDVEST KRAVIK SKELELLE MERSKE EFFERDUN TJOILA RUKIAN ANGBODIR AUPLOG VILNHEIM BODON '+
  'OBERORKE PHEXCAER GROENVEL FELSTEYN EINSIEDL ORKANGER CLANEGH LISKOR THOSS TJANSET ALA ORVIL OVERTHOR ROVIK HJALSING GUDDASUN KORD TREBAN ARYN '+
  'RUNINSHA OTTARJE SKJAL PREM DASPOTA RYBON LJASDAHL VARNHEIM VAERMHAG TYLDON VIDSAND BRENDHIL MANRIN FTJOILA FANGBODI HJALLAND RUNIN').split(' ');
const DUNGEON_FILES='SHIP F046 F051 F061 F076 F094 F100 F108 F126 F129 F131 OBER PREM THORWAL FINAL'.split(' ');
const FILE_NAMES=(()=>{const L=[];
  const at=(i,s)=>s.split(' ').forEach((n,k)=>{L[i+k]=n;});
  at(0,'PLAYM_UK KDBACK.DAT KCBACK.DAT KLBACK.DAT KSBACK.DAT KARTE.DAT BICONS OBJECTS.NVF LROUT.DAT SROUT.DAT HSROUT.DAT FONT6 FONT8 GGSTS.NVF TEXT.LTX ICONS MONSTER MONSTER.TAB COMPASS MAPTEXT.LTX ZUSTA_UK FIGHTTXT.LTX ANIS ANIS.TAB MFIGS MFIGS.TAB');
  TOWN_FILES.forEach((t,i)=>{L[26+i]=t+'.DAT';L[78+i]=t+'.LTX';});
  at(130,'TAVERN.TLK SPSTAR.NVF GUERTEL.NVF HAFEN.LTX FACE.NVF HYGBACK.NVF HYGGELIK.NVF SKULL.NVF OUTRO1.NVF OUTRO2.NVF OUTRO3.NVF TOWNPAL.DAT THORWAL.XMI SUMMARY.XMI TEMPLE.XMI TERMS.XMI SMITH.XMI INN.XMI HEALER.XMI CAMP.XMI VICTORY.XMI SAMPLE.AD ATTIC POPUP.DAT FILE154 FILE155');
  at(156,'F092.TLK HERBERG.TLK FILE158 DASPOTA1.TLK DASPOTA2.TLK DASPOTA3.TLK INFO1.TLK INFO2.TLK INFO3.TLK INFO4.TLK INFO5.TLK INFO6.TLK INFO7.TLK SCHMIED.TLK GHANDEL.TLK KHANDEL.TLK WHANDEL.TLK F115.TLK EREMIT.TLK HYGGELIK.TLK');
  at(176,'WEAPONS.NVF BUCH.DAT SPELLOBJ.NVF IN_HEADS.NVF TEMPICON SHIPSL.NVF STONESL.NVF MARBLESL.NVF TFLOOR1.NVF TDIVERSE.NVF HOUSE1.NVF HOUSE2.NVF HOUSE3.NVF HOUSE4.NVF FEATURE.LTX FEATURE1.LTX FEATURE2.LTX FEATURE3.LTX FEATURE4.LTX FEATURE5.LTX FEATURE6.LTX FEATURE7.LTX FEATURE8.LTX FIGHTOBJ.NVF SCENARIO.LST KDLBACK.DAT KCLBACK.DAT KLLBACK.DAT KSLBACK.DAT FIGHT.LST SKARTE.NVF GAMES.NAM');
  at(208,'ITEMNAME MONNAMES THORWAL1.LTX THORWAL2.LTX DUNGEON.XMI COMBAT.XMI PLAYM_US ZUSTA_US ANI.DAT WEAPANI.DAT MONSTER.DAT BSKILLS.DAT ITEMS.DAT CHARTEXT.LTX SPELLTXT.LTX WONDER.LTX STRASSE.LTX NSC.LTX');
  at(226,'NARIELL.NPC HARIKA.NPC CURIAN.NPC ARDORA.NPC GARSVIK.NPC ERWO.NPC FINGER.NVF LTURM.NVF WFIGS WFIGS.TAB SPLASHES.DAT FEATURE9.LTX PHEX1.LTX PHEX2.LTX WILD.LTX WAFFINFO.LTX');
  DUNGEON_FILES.forEach((d,i)=>{L[242+i]=d+'.DNG';L[257+i]=d+'.DDT';L[272+i]=d+'.DTX';});
  at(287,'TFLOOR2.NVF STORY.LTX');for(let i=1;i<=18;i++)L[288+i]='FX'+i+'.VOC';L[307]='OUTRO.XMI';
  return L;})();
function openArchive(bytes){
  const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
  const n=Math.min(FILE_NAMES.length,(b.length>>2)-1);
  const bad=()=>{throw new Error('This is not the Blade of Destiny archive (SCHICK.DAT or BLADE.DAT).');};
  if(n<FILE_NAMES.length)bad();
  const list=[];
  const first=u32(b,0);if(first<4*n||first>b.length)bad();
  for(let i=0;i<n;i++){const start=u32(b,4*i);let end=0;
    for(let k=i+1;4*k<first&&!end;k++)end=u32(b,4*k);      // 0 marks a file this copy does not have
    if(!end)end=b.length;
    if(start&&(start<first||end<start||end>b.length))bad();
    list.push({index:i,name:FILE_NAMES[i],offset:start,size:start?end-start:0});}
  const byName=new Map(list.map(e=>[e.name,e])),entry=k=>typeof k==='number'?list[k]:byName.get(String(k).toUpperCase());
  const arc={list,entry,has:k=>!!entry(k),get(k){const e=entry(k);return e?b.subarray(e.offset,e.offset+e.size):null;}};
  return arc;}
// The numbers above come from the German CD version. This checks that a copy numbers its files the same way.
function checkArchive(arc){
  const wrong=[],size=k=>arc.entry(k).size,ok=(name,t)=>{if(!t)wrong.push(name);};
  ok('ITEMS.DAT',size('ITEMS.DAT')&&size('ITEMS.DAT')%12===0);
  ok('MONSTER.DAT',size('MONSTER.DAT')&&size('MONSTER.DAT')%44===0);
  ok('NARIELL.NPC',size('NARIELL.NPC')===HERO_SIZE);
  for(const k of ['HOUSE1.NVF','TDIVERSE.NVF','STONESL.NVF'])ok(k,size(k)>7&&(arc.get(k)[0]&0x7f)<=5);
  const lst=(k,row)=>{const b=arc.get(k);ok(k,b.length>2&&2+u16(b,0)*row<=b.length);};lst('FIGHT.LST',216);lst('SCENARIO.LST',621);
  DUNGEON_FILES.forEach(d=>ok(d+'.DNG',size(d+'.DNG')&&size(d+'.DNG')%320===0));
  TOWN_FILES.forEach(t=>{const L=BIG_TOWNS.has(TOWN_FILES.indexOf(t)+1)?576:320;ok(t+'.DAT',size(t+'.DAT')>=L);});
  return wrong;}

// ---------- unpacking ----------
// PowerPacker-style: u32 length, 4 bytes of offset widths, the packed bits, then u24 (big-endian) unpacked size and
// a count of bits to skip. Bits are taken from the end backwards, lowest first; the output fills from its end too.
function unpack(b){
  if(b.length<12)throw new Error('packed data is too short');
  const widths=b.subarray(4,8),end=b.length-4,size=b[end]<<16|b[end+1]<<8|b[end+2],out=new Uint8Array(size);
  let p=end,cur=0,left=0;
  const take=n=>{let v=0;while(n--){if(!left){if(--p<8)throw new Error('packed data is cut short');cur=b[p];left=8;}v=v<<1|cur&1;cur>>=1;left--;}return v;};
  take(b[end+3]);
  let o=size;const put=v=>{if(o<=0)throw new Error('packed data is too long');out[--o]=v;};
  while(o>0){
    if(!take(1)){let run=1,x;do{x=take(2);run+=x;}while(x===3);while(run--)put(take(8));if(o<=0)break;}
    const k=take(2);let len=k+2,back;
    if(k===3){back=take(take(1)?widths[3]:7);let x;do{x=take(3);len+=x;}while(x===7);}else back=take(widths[k]);
    if(o+back>=size)throw new Error('packed data points outside its output');
    while(len--)put(out[o+back]);}
  return out;}
// Runs: 7F n v is n times v, anything else is one pixel. Runs never cross the end of a row.
function unrun(b,w,h){
  const out=new Uint8Array(w*h);let p=0,o=0;
  while(o<out.length){if(p>=b.length)throw new Error('run data is cut short');
    const v=b[p++];if(v!==0x7f)out[o++]=v;else{const n=b[p++],c=b[p++];out.fill(c,o,o+n);o+=n;}}
  return out;}

// ---------- picture sets (*.NVF) ----------
// u8 kind, u16 count. Even kinds: one u16 width and height for all; odd kinds: one pair per picture.
// 0, 1 plain pixels; 2, 3 packed and 4, 5 runs, both with a u32 stored length per picture.
// After the last picture some sets have a palette: u16 how many colours, then 3 bytes per colour, 6 bits each.
function openNVF(b){
  const kind=b[0]&0x7f,n=u16(b,1),pics=[];
  if(kind>5||!n)throw new Error('This is not an NVF picture set.');
  const own=kind&1,stored=kind>=2,row=(own?4:0)+(stored?4:0),table=own?3:7;let at=table+row*n;
  for(let i=0;i<n;i++){const r=own?table+row*i:3,w=u16(b,r),h=u16(b,r+2),len=stored?u32(b,own?r+4:table+4*i):w*h;
    pics.push({w,h,offset:at,size:len});at+=len;}
  if(at>b.length)throw new Error('This picture set is cut short.');
  const cache=[];
  return {kind,count:n,pics,colours:b.length-at>4?u16(b,at):0,
    // colours: how many; the program always takes them from the very end of the file
    palette:colours=>b.subarray(b.length-3*colours),
    // The program keeps the number in range rather than failing, so this does too.
    get(i){i=Math.max(0,Math.min(n-1,i));if(!cache[i]){const p=pics[i],d=b.subarray(p.offset,p.offset+p.size);
      let pixels=kind<2?d:kind<4?unpack(d):unrun(d,p.w,p.h);
      if(pixels.length<p.w*p.h)throw new Error('picture '+i+' is too short');
      cache[i]={w:p.w,h:p.h,pixels};}return cache[i];}};}

// ---------- texts (*.LTX, *.DTX, ITEMNAME, MONNAMES) ----------
// Strings one after another, each ending in a 0 byte.
function readTexts(b){const out=[];let s=0;for(let i=0;i<b.length;i++)if(!b[i]){out.push(chars(b.subarray(s,i)));s=i+1;}
  if(s<b.length)out.push(chars(b.subarray(s)));return out;}

// ---------- towns (*.DAT + *.LTX) ----------
const BIG_TOWNS=new Set([1,18,39]);          // Thorwal, Phexcaer and Prem are 32 squares wide, the others 16
const TOWN_NAMES=('Thorwal|Serske|Breida|Peilinen|Rovamund|Nordvest|Kravik|Skelellen|Merske|Efferdun|Tjoila|Rukian|Angbodirtal|Auplog|Vilnheim|Bodon|Oberorken|Phexcaer|'+
  'Groenvelden|Felsteyn|Hermit\'s lake|Orkanger|Clanegh|Liskor|Thoss|Tjanset|Ala|Orvil|Overthorn|Rovik|Hjalsingor|Guddasunden|Kord|Treban|Aryn|Runinshaven|Ottarje|Skjal|Prem|'+
  'Daspota|Rybon|Ljasdahl|Varnheim|Vaermhag|Tyldon|Vidsand|Brendhil|Manrin|Tjoila ferry|Angbodirtal ferry|Hjalland farm|Runin lighthouse').split('|');
const TILE={STREET:0,TEMPLE:1,HOUSE1:2,HOUSE4:5,WATER:6,GRASS:7,SIGN:8,BLACK_FINGER:9,LIGHTHOUSE:10};
// A square is one byte: its high half picks the kind, its low two bits the side the door is on. The four kinds of
// house and grass share the high halves in pairs, so the kinds are ranges, not simply the high half.
const TILE_TOP=[0x00,0x0f,0x1f,0x3f,0x5f,0x7f,0x9f,0xaf,0xbf,0xcf,0xdf,0xef];
const townTile=v=>{let i=0;while(i<12&&TILE_TOP[i]<v)i++;return Math.max(0,i-1);};
const PLACE={2:'temple',3:'tavern',4:'healer',5:'shop',7:'inn',8:'smith',9:'market',10:'citizen',11:'harbour',12:'signpost',13:'informer',14:'dungeon',16:'house',17:'special'};
function readTown(arc,number){
  const f=TOWN_FILES[number-1];if(!f)throw new Error('There is no town '+number+'.');
  const b=arc.get(f+'.DAT'),texts=readTexts(arc.get(f+'.LTX')),w=BIG_TOWNS.has(number)?32:16,places=[];
  if(b.length<w*16+64)throw new Error(f+'.DAT is cut short.');
  // after the squares: 64 bytes for the small map (which squares were seen), then 6 bytes per place, FFFF ends
  for(let o=w*16+64;o+6<=b.length&&u16(b,o)!==0xffff;o+=6){const xy=u16(b,o),type=b[o+2],data=u16(b,o+4);
    const p={x:xy>>8,y:xy&255,type,kind:PLACE[type]||'place',index:b[o+3],data};
    if(type===11||type===12)p.arrive={x:data>>8,y:data&15,dir:data>>4&3};
    else if([3,4,5,7,8,17].includes(type))p.name=texts[data]||'';
    places.push(p);}
  return {number,name:TOWN_NAMES[number-1],w,h:16,cells:b.slice(0,w*16),places,texts,
    placeAt:(x,y)=>places.find(p=>p.x===x&&p.y===y)||null};}

// ---------- dungeons (*.DNG squares, *.DDT fights, doors and stairs, *.DTX texts) ----------
const DUNGEON_NAMES=['Ship of the dead','Derelict inn','Cave of the spiders','Cave of the wolves','Cave of the goblins','Daspota treasure cave','Ruin of the black mage','Orc dwelling',
  'Shrine of the Nameless One','Dragon\'s lair','Pirate cave','Dwarven fortress','Abandoned mine','Old castle under Thorwal','Hyggelik\'s ruin'];
const DUNGEON_START=[[9,11,0,2],[1,1,2,0],[1,8,1,0],[7,14,0,0],[6,14,0,0],[13,14,0,0],[1,13,0,0],[1,14,1,0],[7,14,0,0],[1,3,1,0],[7,14,0,0],[13,14,0,0],[7,14,0,0],[1,14,3,0],[1,11,1,0]];   // x, y, facing, level
const DTILE={FLOOR:0,DOOR:1,OPEN_DOOR:2,DOWN:3,UP:4,HOLE_ABOVE:5,PIT:6,BLOCK:7,CHEST:8,BROKEN_DOOR:9,MOVING_WALL:10,ONE_WAY:11,FALSE_WALL:12,WALL:15};
const dungeonTile=v=>v>>4;
const place=p=>({level:p>>12,x:p>>8&15,y:p&15,dir:p>>4&3});     // the program's "place" number
function readDungeon(arc,number){
  const f=DUNGEON_FILES[number-1];if(!f)throw new Error('There is no dungeon '+number+'.');
  const d=arc.get(f+'.DNG'),t=arc.get(f+'.DDT'),levels=[];
  for(let o=0;o+256<=d.length;o+=320)levels.push(d.slice(o,o+256));
  if(!levels.length)throw new Error(f+'.DNG is cut short.');
  const doorsAt=4+u16(t,0),stairsAt=4+u16(t,2),fights=[],doors=[],stairs=[];
  for(let o=4;o+14<=doorsAt&&u16(t,o)!==0xffff;o+=14)
    fights.push({...place(u16(t,o)),fight:u16(t,o+2),flee:[4,6,8,10].map(k=>place(u16(t,o+k))),experience:u16(t,o+12)});
  for(let o=doorsAt;o+5<=stairsAt&&u16(t,o)!==0xffff;o+=5)doors.push({...place(u16(t,o)),force:s8(t[o+2]),pick:s8(t[o+3]),spell:s8(t[o+4])});
  for(let o=stairsAt;o+4<=t.length&&u16(t,o)!==0xffff;o+=4){const from=place(u16(t,o)),a=t[o+2],c=t[o+3],step=a&0x40?2:1;
    stairs.push({level:from.level,x:from.x,y:from.y,to:{level:from.level+(a&0x80?step:-step),x:a&15,y:c&15,dir:c>>4&3}});}
  const start=DUNGEON_START[number-1],at=(L,l,x,y)=>L.find(p=>p.level===l&&p.x===x&&p.y===y)||null;
  return {number,name:DUNGEON_NAMES[number-1],w:16,h:16,levels,fights,doors,stairs,texts:readTexts(arc.get(f+'.DTX')),
    style:number===1?0:[2,7,9,11,12,13,14,15].includes(number)?1:2,       // 0 ship's wood, 1 dressed stone, 2 cave
    start:{x:start[0],y:start[1],dir:start[2],level:start[3]},
    stairAt:(l,x,y)=>at(stairs,l,x,y),fightAt:(l,x,y)=>at(fights,l,x,y),doorAt:(l,x,y)=>at(doors,l,x,y)};}

// ---------- walking ----------
const DX=[0,1,0,-1],DY=[-1,0,1,0];        // north, east, south, west; y grows southwards
// null: no way. {x,y}: walked there. {place}: that square is a building and you are at its door.
function stepTown(town,x,y,dir,forward){
  const d=forward>0?dir:(dir+2)&3,nx=x+DX[d],ny=y+DY[d];
  if(nx<0||ny<0||nx>=town.w||ny>=town.h)return null;
  const v=town.cells[ny*town.w+nx],k=townTile(v);
  if(k===TILE.STREET||k===TILE.GRASS||k===TILE.SIGN)return {x:nx,y:ny,place:town.placeAt(nx,ny)};
  if(forward>0&&k>=TILE.TEMPLE&&k<=TILE.HOUSE4&&((v&3)-dir&3)===2)return {x,y,enters:true,place:town.placeAt(nx,ny)||{x:nx,y:ny,kind:'house',type:16,name:''}};
  return null;}
function stepDungeon(dungeon,level,x,y,dir,forward){
  const d=forward>0?dir:(dir+2)&3,nx=x+DX[d],ny=y+DY[d];
  if(nx<0||ny<0||nx>15||ny>15)return null;
  const v=dungeon.levels[level][ny*16+nx],k=v>>4;
  if(k===DTILE.ONE_WAY){if(forward>0?!(v&1<<dir):false)return null;}          // the program only checks this going forwards
  else if([DTILE.WALL,DTILE.DOOR,DTILE.MOVING_WALL,DTILE.CHEST,DTILE.BLOCK].includes(k))return null;
  return {x:nx,y:ny};}

// ---------- tables in the program (SCHICKM.EXE, BLADEM.EXE) ----------
// Which picture goes where in the view is worked out by tables in the program. They are read from the player's copy
// and found by what they look like, so any version will do whose tables have the same shape.
const CELLS=(()=>{const c=[];for(const [far,half] of [[0,1],[1,2],[2,3],[3,3],[4,3]])for(let s=-half;s<=half;s++)c.push([s,far]);return c;})();   // 29 squares in sight: sideways, ahead
const pairs=(b,o,n)=>Array.from({length:n},(_,i)=>[s16(b,o+4*i),s16(b,o+4*i+2)]);
const bytesOf=(b,o,n)=>Array.from(b.subarray(o,o+n),s8);
// a recipe: up to three pictures, each s16 x, s16 y, u16 number (FFFF none; 8000 mirrored; 4000 only seen from its own side)
const recipes=(b,o,n)=>Array.from({length:n},(_,i)=>[0,6,12].map(k=>o+18*i+k).map(q=>({x:s16(b,q),y:s16(b,q+2),pic:u16(b,q+4)})));
const isOrder=(L,n)=>L.length===n&&new Set(L).size===n&&L.every(v=>v>=0&&v<n);
function findTables(exe){
  const b=exe instanceof Uint8Array?exe:new Uint8Array(exe),out={town:null,dungeon:null};
  const okIndex=(L,n)=>L.every(v=>v===-1||v>0&&v<=n);
  for(let i=0;i+2555<=b.length;i++){                 // 12 kind limits, 8 x 29 recipe numbers, 4 x 29 places, 101 recipes, 29 order
    if(b[i]!==0||b[i+1]!==0x0f||!TILE_TOP.every((v,k)=>b[i+k]===v))continue;
    const pick=Array.from({length:8},(_,k)=>bytesOf(b,i+12+29*k,29)),order=bytesOf(b,i+2526,29);
    if(!isOrder(order,29)||!pick.every(L=>okIndex(L,101)))continue;
    out.town={pick,house:pairs(b,i+244,29),sign:pairs(b,i+360,29),inn:pairs(b,i+476,29),ground:pairs(b,i+592,29),recipes:recipes(b,i+708,101),order};break;}
  const D=4752+220+352;                              // 3 x 88 recipes, 10 x 22 recipe numbers, 4 x 22 places, then 22 order
  for(let i=D;i+22<=b.length;i++){
    if(b[i+21]!==1||b[i]<15||b[i]>21)continue;const order=bytesOf(b,i,22);if(!isOrder(order,22))continue;
    const q=i-352-220,pick=Array.from({length:10},(_,k)=>bytesOf(b,q+22*k,22));if(!pick.every(L=>okIndex(L,88)))continue;
    out.dungeon={pick,places:Array.from({length:4},(_,k)=>pairs(b,i-352+88*k,22)),recipes:[0,1,2].map(k=>recipes(b,[q-4752,q-1584,q-3168][k],88)),order};break;}   // stored wood, cave, dressed
  return out;}

// ---------- the view ----------
const VIEW_W=208,VIEW_H=135;
// The byte on every square in sight. Off the map it is open ground in towns and wall in dungeons (B0 is both), or
// water if the map's edge is water.
function lookAround(cells,w,h,x,y,dir){
  return CELLS.map(([s,a])=>{const cx=x+DX[dir]*a-DY[dir]*s,cy=y+DY[dir]*a+DX[dir]*s,ix=Math.max(0,Math.min(w-1,cx)),iy=Math.max(0,Math.min(h-1,cy)),v=cells[iy*w+ix];
    return ix===cx&&iy===cy?v:v===0xa0?v:0xb0;});}
// Which squares are hidden behind solid ones: a square shows if a straight line from the eye to any of nine points in it is
// free. The eye stands behind the middle of our own square, as the pictures are drawn. (Our own method; the program has a
// long list of special cases for the same job. With the eye there, both give the same view nearly everywhere.)
const EYE=-.75;
function visible(vals,solid){
  const at=(s,a)=>{const i=CELLS.findIndex(c=>c[0]===s&&c[1]===a);return i>=0&&solid(vals[i]);};
  return CELLS.map(([s,a])=>{if(a===0)return true;
    for(const ds of [-.48,0,.48])for(const da of [-.48,0,.48]){const tx=s+ds,ty=a+da-EYE,n=Math.ceil(Math.hypot(tx,ty)*24);let free=true;
      for(let k=1;k<n&&free;k++){const cs=Math.round(tx*k/n),ca=Math.round(EYE+ty*k/n);if(ca>=0&&(cs||ca)&&!(cs===s&&ca===a)&&at(cs,ca))free=false;}
      if(free)return true;}
    return false;});}
function blit(dst,pic,x,y,clear,mirror){
  const cut=x<0?-x:0;                                // columns lost at the left edge
  const top=y<0?-y:0,w=Math.min(pic.w-cut,VIEW_W-Math.max(0,x)),h=Math.min(pic.h,VIEW_H-y);
  if(w<=0||x>=VIEW_W||y>=VIEW_H)return;
  for(let r=top;r<h;r++)for(let c=0;c<w;c++){
    // 'late': the dungeon code cuts first and mirrors after, the town code mirrors first
    const sc=mirror==='late'?cut+w-1-c:mirror?pic.w-1-(cut+c):cut+c,v=pic.pixels[r*pic.w+sc];
    if(v!==clear)dst[(y+r)*VIEW_W+Math.max(0,x)+c]=v;}}
const setColours=(pal,from,six)=>{for(let i=0;i<six.length;i++)pal[from*3+i]=(six[i]&63)*255/63|0;};

// Pictures for a town. The program leaves out the kind of house the town has least of, to save memory, and shows a
// neighbouring kind instead; that is part of how each town looks, so it is kept.
function townArt(arc,town){
  const count=[0,0,0,0];for(const v of town.cells){const k=townTile(v);if(k===1||k===4)count[2]++;else if(k>=2&&k<=5)count[k-2]++;}
  count[count.indexOf(Math.min(...count))]=0;
  const set=count.map((n,i)=>n?openNVF(arc.get('HOUSE'+(i+1)+'.NVF')):null);
  for(let i=0;i<4;i++)if(!set[i])set[i]=i?set[i-1]:set[1];
  for(let i=3;i>=0;i--)if(!set[i])set[i]=set[i+1]||openNVF(arc.get('HOUSE1.NVF'));
  const ground=openNVF(arc.get(arc.entry('TFLOOR2.NVF').size?'TFLOOR2.NVF':'TFLOOR1.NVF')),sky=openNVF(arc.get('TDIVERSE.NVF')),palette=new Uint8Array(768);
  setColours(palette,0,ground.palette(32));setColours(palette,128,sky.palette(64));
  const lazy=n=>{let s;return ()=>s||(s=openNVF(arc.get(n)));};
  return {houses:set,ground,sky,palette,finger:lazy('FINGER.NVF'),lighthouse:lazy('LTURM.NVF')};}
const PICK_OF_TILE=[null,2,0,1,2,3,4,4,5,6,7];         // kind of square -> which recipe list
function drawTown(tables,art,town,x,y,dir){
  const T=tables.town,out=new Uint8Array(VIEW_W*VIEW_H),vals=lookAround(town.cells,town.w,town.h,x,y,dir);
  const sky=art.sky.get(0);blit(out,sky,0,0,-1);blit(out,art.ground.get(0),0,sky.h,-1);
  const see=visible(vals,v=>{const k=townTile(v);return k>=2&&k<=5;});
  const recipe=i=>{const L=T.pick[PICK_OF_TILE[townTile(vals[i])]],n=L?L[i]:-1;return n>0?T.recipes[n-1]:null;};
  for(const i of T.order){const k=townTile(vals[i]);if((k!==6&&k!==7)||!see[i])continue;const r=recipe(i);
    if(r&&r[0].pic!==0xffff){const [px,py]=T.ground[i];const n=r[0].pic;blit(out,art.ground.get((n&0x3fff)+(k===7?15:0)),px+r[0].x,py+r[0].y,0,!!(n&0x8000));}}
  for(const i of T.order){const v=vals[i],k=townTile(v);if(!k||k===6||k===7||!see[i])continue;const r=recipe(i);if(!r)continue;
    const [px,py]=(k===8?T.sign:k===9||k===10?T.inn:T.house)[i],turn=(v&3)-dir&3;     // turn: 2 = its door faces us, 1 and 3 = the sides
    const building=k>=1&&k<=5;let set=k>=2&&k<=5?art.houses[k-2]:k===1?art.houses[2]:k===9?art.finger():k===10?art.lighthouse():art.sky;
    const put=(p,n,s)=>blit(out,s.get(n&0x3fff),px+p.x,py+p.y,128,!!(n&0x8000));
    if(r[0].pic!==0xffff){let n=r[0].pic,s=set;if(turn===2&&building){if(k===1){n-=5;s=art.sky;}else n-=10;}put(r[0],n,s);}
    if(r[1].pic!==0xffff){let n=r[1].pic;if(turn===1&&!(n&0x8000)&&building||turn===3&&n&0x8000)n-=10;put(r[1],n,set);}
    if(r[2].pic!==0xffff)put(r[2],r[2].pic,set);}
  return {w:VIEW_W,h:VIEW_H,pixels:out,palette:art.palette};}

function dungeonArt(arc,dungeon){const set=openNVF(arc.get(['SHIPSL.NVF','MARBLESL.NVF','STONESL.NVF'][dungeon.style])),palette=new Uint8Array(768);
  setColours(palette,128,set.palette(64));return {set,palette,style:dungeon.style};}
const DPICK={15:0,10:0,11:0,6:1,5:2,4:3,3:4,7:5,1:6,2:7,9:8,8:9};
// odd: flips at every step, which makes the floor seem to move
function drawDungeon(tables,art,dungeon,level,x,y,dir,odd){
  const T=tables.dungeon,out=new Uint8Array(VIEW_W*VIEW_H),cells=dungeon.levels[level],vals=lookAround(cells,16,16,x,y,dir),set=art.set;
  blit(out,set.get(0),0,0,-1,!!odd);blit(out,set.get(dir&1?2:1),0,79,-1,!!odd);
  const see=visible(vals,v=>v>>4===15||v>>4===1);
  const put=(px,py,n)=>{const m=n&0x8000;n&=0x3fff;if(!odd&&n>=8&&n<=19)n+=n<14?6:-6;blit(out,set.get(n),px,py,128,m?'late':false);};
  for(const i of T.order){if(!see[i])continue;const v=vals[i],k=v>>4,L=T.pick[DPICK[k]],n=L?L[i]:-1;if(n<=0)continue;
    const [px,py]=T.places[k===6?2:k===5?3:k===4||k===3?1:0][i];
    for(const p of T.recipes[art.style][n-1]){if(p.pic===0xffff||p.pic&0x4000&&((v&3)+2&3)!==dir)continue;put(px+p.x,py+p.y,p.pic);}}
  // standing in an open doorway with a wall straight ahead: the frame is drawn over it
  const here=vals[1]>>4;if((here===2||here===9)&&vals[5]>>4===15)put([0x3e,0x4e,0x28][art.style],0,0x36);
  return {w:VIEW_W,h:VIEW_H,pixels:out,palette:art.palette};}
function toRGBA(v,clear=-1){const o=new Uint8ClampedArray(v.w*v.h*4);for(let i=0;i<v.w*v.h;i++){const c=v.pixels[i];o[4*i]=v.palette[3*c];o[4*i+1]=v.palette[3*c+1];o[4*i+2]=v.palette[3*c+2];o[4*i+3]=c===clear?0:255;}return o;}

// ---------- moving pictures (ANIS, ANIS.TAB) and heads ----------
// ANIS.TAB: 37 u32, where each picture starts. A picture: u32 main picture, u32 trailer, u16 w, u8 h, u8 parts, u32 per part.
// Trailer: 4 bytes unknown, u8 colours, u8 packed, then the colours. A part: 4 letters, u16 x, u8 y, u8 h, u16 w, u8 turns back,
// u8 frames, u32 per frame (packed: only the first counts, all frames in one lump), u16 steps, steps of (u16 frame from 1, u16 time).
function readFilm(arc,n){const T=arc.get('ANIS.TAB'),A=arc.get('ANIS'),t=new DataView(T.buffer,T.byteOffset,T.length),o=t.getUint32(4*(n-1),true),b=A.subarray(o,n<T.length/4?t.getUint32(4*n,true):A.length),v=new DataView(b.buffer,b.byteOffset,b.length);
  const u32=p=>v.getUint32(p,true),u16=p=>v.getUint16(p,true),end=u32(4),packed=b[end+5],colours=b[end+4],w=u16(8),h=b[10],open=(p,size)=>packed?unpack(b.subarray(p,p+u32(p))):b.slice(p,p+size);
  const film={w,h,palette:new Uint8Array(768),pixels:open(u32(0),w*h),parts:[]};setColours(film.palette,0,b.subarray(end+6,end+6+3*colours));
  for(let i=0;i<b[11];i++){const p=u32(12+4*i),part={name:String.fromCharCode(...b.subarray(p,p+4)).replace(/\0.*/,''),x:u16(p+4),y:b[p+6],h:b[p+7],w:u16(p+8),back:!!b[p+10],frames:[],steps:[]},count=b[p+11],size=part.w*part.h;
    const all=packed?open(u32(p+12)):null;for(let k=0;k<count;k++)part.frames.push(packed?all.subarray(k*size,(k+1)*size):open(u32(p+12+4*k),size));
    const q=p+12+4*count;for(let k=0;k<u16(q);k++)part.steps.push({frame:u16(q+2+4*k)-1,time:u16(q+4+4*k)});film.parts.push(part);}
  return film;}
// heads of people one talks to: 32 x 32 bytes each; their colours are the portrait colours of the program
function readHead(arc,n){const b=arc.get('IN_HEADS.NVF');return n>=0&&(n+1)*1024<=b.length?b.subarray(n*1024,n*1024+1024):null;}

// ---------- rule tables ----------
// Names keep both forms: "sword..s" is sword / swords, "kni.fe.ves" is knife / knives.
function forms(t){const p=(t||'').split('.');return p.length<3?{one:t||'',many:t||''}:{one:p[0]+p[1],many:p[0]+p[2]};}
// Rolled numbers: top 4 bits how many dice, next 4 which die, low byte (signed) what to add.
function dice(v){const n=v>>12,die=[4,6,20,3][v>>8&15]||4,add=s8(v&255);return {n,die,add,text:(n?n+'d'+die:'')+(add>0&&n?'+':'')+(add||!n?add:'')};}
function readItems(arc){const b=arc.get('ITEMS.DAT'),names=readTexts(arc.get('ITEMNAME')),out=[];
  for(let i=0;12*i+12<=b.length;i++){const o=12*i,f=b[o+2],n=forms(names[i]);
    out.push({id:i,name:n.one,plural:n.many,picture:u16(b,o),armour:!!(f&1),weapon:!!(f&2),usable:!!(f&4),food:!!(f&8),stacks:!!(f&16),herb:!!(f&32),personal:!!(f&64),
      group:b[o+3],row:b[o+4],weight:u16(b,o+5),unit:b[o+7],base:u16(b,o+8),price:b[o+7]*u16(b,o+8),rarity:b[o+10],magic:!!b[o+11]});}
  return out;}
function readMonsters(arc){const b=arc.get('MONSTER.DAT'),names=readTexts(arc.get('MONNAMES')),out=[];
  for(let i=0;44*i+44<=b.length&&b[44*i]!==255;i++){const o=44*i,n=forms(names[i]);
    out.push({id:b[o],name:n.one,plural:n.many,picture:b[o+1],armour:b[o+2],attributes:Array.from({length:7},(_,k)=>dice(u16(b,o+3+2*k))),
      life:dice(u16(b,o+17)),astral:dice(u16(b,o+19)),resistance:dice(u16(b,o+21)),experience:b[o+23],attacks:b[o+24],attack:b[o+25],parry:b[o+26],
      damage:[dice(u16(b,o+27)),dice(u16(b,o+29))],move:Math.min(10,b[o+31]),magicOnly:!!b[o+32],spells:s8(b[o+33]),level:b[o+34],size:b[o+35],animal:!!b[o+36],
      shots:b[o+37],shotDamage:dice(u16(b,o+38)),throws:b[o+40],throwDamage:dice(u16(b,o+41)),fleesAt:b[o+43]});}
  return out;}
const HERO_SIZE=1754,ATTRIBUTES=['courage','wisdom','charisma','dexterity','agility','intuition','strength','superstition','acrophobia','claustrophobia','avarice','necrophobia','curiosity','violent_temper'];
// Heroes: *.CHR in the game folder and the six people who can join (*.NPC in the archive) are the same 1754 bytes.
function readHero(b){
  if(b.length<HERO_SIZE)throw new Error('This is not a Blade of Destiny hero.');
  const h={name:cstr(b,0,16),alias:cstr(b,16,16),class:b[0x21],female:b[0x22]===1,height:b[0x23],weight:u16(b,0x24),god:b[0x26],level:b[0x27],experience:u32(b,0x28),money:u32(b,0x2c),
    attributes:{},lifeMax:s16(b,0x5e),life:s16(b,0x60),astralMax:s16(b,0x62),astral:s16(b,0x64),magic_resistance:s8(b[0x66]),
    attack:bytesOf(b,0x68,7),parry:bytesOf(b,0x6f,7),skills:bytesOf(b,0x108,52),spells:bytesOf(b,0x13e,85),school:b[0x194],wand:b[0x195],npc:b[0x89],place:b[0x8a],stone:!!(b[0xaa]&4),lifeLost:s8(b[0x7a]),hunger:b[0x7f],thirst:b[0x80],equipped:!!(b[0x7c]&1),dead:!!(b[0xaa]&1),items:[],
    ill:Array.from({length:8},(_,i)=>i&&b[0xae+5*i]===255?i:0).filter(Boolean),poisoned:Array.from({length:10},(_,i)=>i&&b[0xd6+5*i]===255?i:0).filter(Boolean),portrait:{w:32,h:32,pixels:b.slice(0x2da,0x2da+1024)}};
  ATTRIBUTES.forEach((k,i)=>{const o=0x34+3*i;h.attributes[k]={normal:s8(b[o]),now:s8(b[o+1]),change:s8(b[o+2])};});
  for(let s=0;s<23;s++){const o=0x196+14*s,id=u16(b,o);if(id)h.items.push({slot:s,item:id,count:u16(b,o+2),flags:u16(b,o+4),wear:s8(b[o+6]),lost:b[o+7],burn:s8(b[o+8])});}
  return h;}
// A saved game (*.GAM): the 20 first bytes, then the program's own notes (STATE_SIZE bytes: where the party is, the clock,
// what has happened), 4 more, one empty hero and the heroes in the order they were made. 0x8a in a hero is their place, 1 to 7.
const NOTES=20,STATE={dir:9,x:16,y:18,kind:44,town:51,dungeon:58,level:65,clock:135,weekday:139,day:140,month:141,year:142,favour:0x41a};
function readGame(b){const heroes=[];let p=-1;
  const likely=o=>b[o+0x21]>=1&&b[o+0x21]<=12&&b[o+16]>=32&&s16(b,o+0x5e)>0&&s16(b,o+0x60)<=s16(b,o+0x5e)&&b[o+0x27]>=1&&b[o+0x27]<=20&&b[o+0x26]<=14&&Array.from({length:7},(_,k)=>b[o+0x34+3*k]).every(v=>v>0&&v<=30);
  if(b.length>=6502+HERO_SIZE)for(p=6502;p+HERO_SIZE<=b.length;p+=HERO_SIZE)if(likely(p))heroes.push(readHero(b.subarray(p,p+HERO_SIZE)));
  if(!heroes.length)throw new Error('There are no heroes in this saved game.');
  const n=k=>b[NOTES+STATE[k]],g={heroes:heroes.filter(h=>h.place).sort((a,c)=>a.place-c.place),others:heroes.filter(h=>!h.place),dir:n('dir'),x:u16(b,NOTES+STATE.x),y:u16(b,NOTES+STATE.y),kind:n('kind'),town:n('town'),dungeon:n('dungeon'),level:n('level'),
    minutes:Math.floor(u32(b,NOTES+STATE.clock)/90),weekday:n('weekday'),day:n('day'),month:n('month'),year:n('year'),favour:{}};
  for(let i=1;i<15;i++)g.favour[i]=u32(b,NOTES+STATE.favour+4*i);return g;}

// ---------- battles ----------
// Both lists have the same rows as Star Trail's, so roa2/roa2battle.js can read them through this archive too.
function readFights(arc){const b=arc.get('FIGHT.LST'),out=[];
  for(let i=0;i<u16(b,0);i++){const o=2+216*i,f={index:i,name:cstr(b,o,19),scenario:u16(b,o+20)-1,monsters:[],heroes:[],items:[]};
    for(let k=0;k<20;k++){const q=o+22+5*k;if(b[q])f.monsters.push({monster:b[q],column:b[q+1],row:b[q+2],facing:b[q+3],round:b[q+4]});}
    for(let k=0;k<7;k++){const q=o+122+4*k;f.heroes.push({column:b[q],row:b[q+1],facing:b[q+2],round:b[q+3]});}
    for(let k=0;k<30;k++){const id=u16(b,o+150+2*k);if(id)f.items.push(id);}
    f.money=u16(b,o+210)*100+u16(b,o+212)*10+u16(b,o+214);out.push(f);}
  return out;}

// ---------- talks (*.TLK) ----------
// u32 length of the two tables, u16 people, then 38 bytes a person: u16 where their states start (in the state table),
// u16 unused, u16 their first text, 30 bytes name, u16 picture. States are 8 bytes: u16 text (top bit: the program does
// something here; FFFF no text), three answers and the three states they lead to (255 ends). Texts follow.
// The five everyday talks (inn, smith and the three shops) have every text in four versions one after another.
function readTalk(b,versions=1){
  const len=u32(b,0),n=u16(b,4),states=6+38*n,texts=readTexts(b.subarray(6+len)),people=[];
  if(6+len>b.length||38*n>len)throw new Error('This is not a talk file.');
  for(let i=0;i<n;i++){const o=6+38*i,at=states+u16(b,o),first=u16(b,o+4);
    people.push({name:cstr(b,o+6,30),picture:s16(b,o+36),state(k,rnd=Math.random,fixed=false){const q=at+8*k;if(q+8>6+len)return null;const t=u16(b,q),answers=[],text=id=>texts[first+versions*id+(versions>1&&!fixed?Math.floor(rnd()*versions):0)]||'';
      for(let a=0;a<3;a++)if(b[q+2+a])answers.push({text:text(b[q+2+a]),goto:b[q+5+a],id:b[q+2+a]});
      return {text:t===0xffff?null:text(t&0x7fff),id:t===0xffff?-1:t&0x7fff,acts:t===0xffff||!!(t&0x8000),answers,next:b[q+5]};}});}
  return people;}

const EVERYDAY=['HERBERG.TLK','SCHMIED.TLK','GHANDEL.TLK','KHANDEL.TLK','WHANDEL.TLK'];
const api={EVERYDAY,FILE_NAMES,TOWN_FILES,TOWN_NAMES,DUNGEON_FILES,DUNGEON_NAMES,TILE,DTILE,CELLS,VIEW_W,VIEW_H,HERO_SIZE,ATTRIBUTES,openArchive,checkArchive,unpack,unrun,openNVF,readTexts,
  readTown,townTile,stepTown,readDungeon,dungeonTile,stepDungeon,findTables,lookAround,visible,townArt,drawTown,dungeonArt,drawDungeon,toRGBA,setColours,
  readFilm,readHead,dice,forms,readItems,readMonsters,readHero,readGame,readFights,readTalk};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ROA1=api;
})(typeof self!=='undefined'?self:this);
