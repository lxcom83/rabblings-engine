// ---------- Ascension WAD import: reads the player's own Doom-engine map files, ships no maps, textures or sprites ----------
// Works like Marching Orders' NeoLemmix import. The player picks a .wad (or a .pk3 holding .wad maps) on their own device.
// We read the shapes (rooms, heights, doors, lifts, keys, monsters, exits) and rebuild them with Rabblings parts.
// The file's own art is only drawn if the player asks for it, and is never saved, uploaded or put in a map.
// Formats: Doom, Hexen and UDMF (text) maps. Games: Doom 1 and 2 fully; Heretic and Hexen things best effort.
(function(root){
'use strict';

// ---------- the file ----------
const MAP_LUMPS=new Set(['THINGS','LINEDEFS','SIDEDEFS','VERTEXES','SEGS','SSECTORS','NODES','SECTORS','REJECT','BLOCKMAP','BEHAVIOR','SCRIPTS','LEAFS','LIGHTS','MACROS','GL_VERT','GL_SEGS','GL_SSECT','GL_NODES','GL_PVS']);
function str8(u8,o){let s='';for(let i=0;i<8;i++){const c=u8[o+i];if(!c)break;s+=String.fromCharCode(c);}return s.toUpperCase();}

function readWad(bytes,label){
 const u8=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes),name=label||'This file';
 if(u8.length<12)throw new Error(name+' is too small to be a WAD.');
 const id=String.fromCharCode(u8[0],u8[1],u8[2],u8[3]);
 if(id!=='IWAD'&&id!=='PWAD')throw new Error(name+' is not a WAD file.');
 const dv=new DataView(u8.buffer,u8.byteOffset,u8.byteLength),n=dv.getInt32(4,true),dir=dv.getInt32(8,true);
 if(n<0||dir<0||dir+n*16>u8.length)throw new Error(name+' is damaged: its lump list runs past the end of the file.');
 const lumps=[];
 for(let i=0;i<n;i++){const o=dir+i*16,pos=dv.getInt32(o,true),size=dv.getInt32(o+4,true);lumps.push({name:str8(u8,o+8),pos,size,ok:pos>=0&&size>=0&&pos+size<=u8.length});}
 const wad={kind:id,label:name,lumps,bytes:u8,
  data(i){const l=lumps[i];if(!l||!l.ok)throw new Error(name+': part '+(l?l.name:i)+' is damaged.');return u8.subarray(l.pos,l.pos+l.size);},
  find(nm,from=0,to=lumps.length){for(let i=from;i<to;i++)if(lumps[i].name===nm)return i;return -1;},
  findLast(nm){for(let i=lumps.length-1;i>=0;i--)if(lumps[i].name===nm)return i;return -1;}};
 wad.maps=listMaps(wad);
 wad.game=guessGame(wad);
 return wad;}

function listMaps(wad){const L=wad.lumps,out=[];
 for(let i=0;i<L.length-1;i++){const nx=L[i+1].name;
  if(nx==='TEXTMAP'){const parts={TEXTMAP:i+1};let e=i+2;while(e<L.length&&L[e].name!=='ENDMAP'){parts[L[e].name]=e;e++;}out.push({name:L[i].name,format:'udmf',parts,wad});i=e;continue;}
  if(nx!=='THINGS')continue;
  const parts={};let e=i+1;while(e<L.length&&MAP_LUMPS.has(L[e].name)){parts[L[e].name]=e;e++;}
  if(parts.LINEDEFS===undefined||parts.SIDEDEFS===undefined||parts.VERTEXES===undefined||parts.SECTORS===undefined)continue;
  out.push({name:L[i].name,format:parts.BEHAVIOR!==undefined?'hexen':'doom',parts,wad});i=e-1;}
 return out;}

function guessGame(wad){
 if(wad.maps.some(m=>m.format==='hexen'))return 'hexen';
 if(wad.find('ENDTEXT')>=0)return 'heretic';  // Heretic's own file; add-on maps for Heretic can be set by hand (describe(map, {game}))
 return 'doom';}

// A .pk3 is a zip. Its maps live in maps/*.wad. Same reader as the Marching Orders NeoLemmix import (rabblings repo, maps/import.js).
async function zipEntries(file){const size=file.size,tail=Math.min(size,66000),buf=new DataView(await file.slice(size-tail).arrayBuffer());let eo=-1;
 for(let i=tail-22;i>=0;i--)if(buf.getUint32(i,true)===0x06054b50){eo=i;break;}if(eo<0)throw new Error(file.name+' is not a zip file.');
 const n=buf.getUint16(eo+10,true),cs=buf.getUint32(eo+12,true),co=buf.getUint32(eo+16,true);if(co===0xffffffff)throw new Error(file.name+' is too large to read.');
 const d=new DataView(await file.slice(co,co+cs).arrayBuffer()),dec=new TextDecoder(),out=[];let p=0;
 for(let i=0;i<n&&p+46<=d.byteLength;i++){if(d.getUint32(p,true)!==0x02014b50)break;const how=d.getUint16(p+10,true),csz=d.getUint32(p+20,true),nl=d.getUint16(p+28,true),xl=d.getUint16(p+30,true),cl=d.getUint16(p+32,true),off=d.getUint32(p+42,true),name=dec.decode(new Uint8Array(d.buffer,d.byteOffset+p+46,nl));p+=46+nl+xl+cl;
  if(name.endsWith('/'))continue;out.push({path:name,read:async()=>{const h=new DataView(await file.slice(off,off+30).arrayBuffer()),st=off+30+h.getUint16(26,true)+h.getUint16(28,true),b=file.slice(st,st+csz);if(how===0)return new Uint8Array(await b.arrayBuffer());if(how!==8)throw new Error('Unknown zip packing.');return new Uint8Array(await new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());}});}
 return out;}

// Opens what the player picked: one .wad, or a .pk3/.zip. Returns a list of WADs (a pk3 can hold several).
async function openFile(file){
 const head=new Uint8Array(await file.slice(0,4).arrayBuffer()),sig=String.fromCharCode(...head);
 if(sig==='IWAD'||sig==='PWAD')return [readWad(new Uint8Array(await file.arrayBuffer()),file.name)];
 if(sig==='PK\x03\x04'){const out=[];for(const e of await zipEntries(file))if(/\.wad$/i.test(e.path))out.push(readWad(await e.read(),file.name+' / '+e.path.split('/').pop()));
  if(!out.length)throw new Error(file.name+' has no .wad maps inside. Maps written only as loose UDMF text files are not read yet.');return out;}
 throw new Error(file.name+' is not a WAD or PK3 file.');}

// ---------- one map, read into plain lists ----------
const NONE=0xFFFF;
function loadMap(entry){
 const w=entry.wad,P=entry.parts,warn=[];
 if(entry.format==='udmf')return finish(readUdmf(new TextDecoder('latin1').decode(w.data(P.TEXTMAP)),warn),entry,warn);
 const hex=entry.format==='hexen',m={vertices:[],sectors:[],sides:[],lines:[],things:[]};
 const view=k=>{const b=w.data(P[k]);return [b,new DataView(b.buffer,b.byteOffset,b.byteLength)];};
 let [b,d]=view('VERTEXES');for(let o=0;o+4<=b.length;o+=4)m.vertices.push({x:d.getInt16(o,true),y:d.getInt16(o+2,true)});
 [b,d]=view('SECTORS');for(let o=0;o+26<=b.length;o+=26)m.sectors.push({floor:d.getInt16(o,true),ceil:d.getInt16(o+2,true),floorTex:str8(b,o+4),ceilTex:str8(b,o+12),light:d.getInt16(o+20,true),special:d.getUint16(o+22,true),tag:d.getUint16(o+24,true)});
 [b,d]=view('SIDEDEFS');for(let o=0;o+30<=b.length;o+=30)m.sides.push({xoff:d.getInt16(o,true),yoff:d.getInt16(o+2,true),upper:str8(b,o+4),lower:str8(b,o+12),middle:str8(b,o+20),sector:d.getUint16(o+28,true)});
 [b,d]=view('LINEDEFS');
 if(hex){for(let o=0;o+16<=b.length;o+=16)m.lines.push({v1:d.getUint16(o,true),v2:d.getUint16(o+2,true),flags:d.getUint16(o+4,true),special:b[o+6],args:[b[o+7],b[o+8],b[o+9],b[o+10],b[o+11]],front:d.getUint16(o+12,true),back:d.getUint16(o+14,true)});}
 else{for(let o=0;o+14<=b.length;o+=14)m.lines.push({v1:d.getUint16(o,true),v2:d.getUint16(o+2,true),flags:d.getUint16(o+4,true),special:d.getUint16(o+6,true),tag:d.getUint16(o+8,true),front:d.getUint16(o+10,true),back:d.getUint16(o+12,true)});}
 [b,d]=view('THINGS');
 if(hex){for(let o=0;o+20<=b.length;o+=20)m.things.push({tid:d.getInt16(o,true),x:d.getInt16(o+2,true),y:d.getInt16(o+4,true),z:d.getInt16(o+6,true),angle:d.getInt16(o+8,true),type:d.getUint16(o+10,true),flags:d.getUint16(o+12,true),special:b[o+14],args:[b[o+15],b[o+16],b[o+17],b[o+18],b[o+19]]});}
 else{for(let o=0;o+10<=b.length;o+=10)m.things.push({x:d.getInt16(o,true),y:d.getInt16(o+2,true),z:0,angle:d.getInt16(o+4,true),type:d.getUint16(o+6,true),flags:d.getUint16(o+8,true)});}
 for(const l of m.lines){if(l.front===NONE)l.front=-1;if(l.back===NONE)l.back=-1;}
 return finish(m,entry,warn);}

// UDMF: key = value; blocks like linedef { ... }. Only the fields we use are kept.
function readUdmf(text,warn){
 const m={vertices:[],sectors:[],sides:[],lines:[],things:[],namespace:'doom'};
 text=text.replace(/\/\*[\s\S]*?\*\//g,' ').replace(/\/\/[^\n]*/g,' ');
 const re=/\s*(?:([A-Za-z_][A-Za-z0-9_]*)\s*=\s*("(?:[^"\\]|\\.)*"|[^;]+?)\s*;|([A-Za-z_][A-Za-z0-9_]*)\s*\{([^}]*)\})/gy;
 const val=v=>{v=v.trim();if(v[0]==='"')return v.slice(1,-1).replace(/\\(.)/g,'$1');if(v==='true')return true;if(v==='false')return false;const n=Number(v);return Number.isFinite(n)?n:v;};
 let r;re.lastIndex=0;
 while(re.lastIndex<text.length&&(r=re.exec(text))){
  if(r[1]){if(r[1].toLowerCase()==='namespace')m.namespace=String(val(r[2])).toLowerCase();continue;}
  const kind=r[3].toLowerCase(),f={};r[4].replace(/([A-Za-z_][A-Za-z0-9_]*)\s*=\s*("(?:[^"\\]|\\.)*"|[^;]+?)\s*;/g,(_,k,v)=>{f[k.toLowerCase()]=val(v);return '';});
  const num=(k,def=0)=>typeof f[k]==='number'?f[k]:def,txt=k=>typeof f[k]==='string'?f[k].toUpperCase():'-',args=()=>[num('arg0'),num('arg1'),num('arg2'),num('arg3'),num('arg4')];
  if(kind==='vertex')m.vertices.push({x:num('x'),y:num('y')});
  else if(kind==='sector')m.sectors.push({floor:num('heightfloor'),ceil:num('heightceiling'),floorTex:txt('texturefloor'),ceilTex:txt('textureceiling'),light:num('lightlevel',160),special:num('special'),tag:num('id'),secret:!!f.secret});
  else if(kind==='sidedef')m.sides.push({xoff:num('offsetx'),yoff:num('offsety'),upper:txt('texturetop'),lower:txt('texturebottom'),middle:txt('texturemiddle'),sector:num('sector')});
  else if(kind==='linedef'){let flags=0;if(f.blocking)flags|=1;if(f.blockmonsters)flags|=2;if(f.twosided)flags|=4;if(f.dontpegtop)flags|=8;if(f.dontpegbottom)flags|=16;if(f.secret)flags|=32;if(f.dontdraw)flags|=128;if(f.repeatspecial)flags|=0x200;
   const act=f.playeruse?1:f.impact?3:f.playerpush?4:f.monstercross&&!f.playercross?2:f.missilecross?5:0;
   m.lines.push({v1:num('v1'),v2:num('v2'),flags,special:num('special'),tag:num('id'),args:args(),front:num('sidefront',-1),back:num('sideback',-1),udmfAct:act,udmfFlags:f});}
  else if(kind==='thing')m.things.push({tid:num('id'),x:num('x'),y:num('y'),z:num('height'),angle:num('angle'),type:num('type'),flags:(f.skill1||f.skill2?1:0)|(f.skill3?2:0)|(f.skill4||f.skill5?4:0)|(f.ambush?8:0)|(f.single===false?16:0),special:num('special'),args:args()});}
 if(re.lastIndex<text.trimEnd().length)warn.push('Part of the map text could not be read; the rest was used.');
 return m;}

// Range checks: a broken reference loses its line or side rather than the whole map.
function finish(m,entry,warn){
 m.name=entry.name;m.format=entry.format;m.game=entry.format==='hexen'?'hexen':entry.wad.game;
 if(m.format==='udmf')m.hexenSpecials=m.namespace!=='doom'&&m.namespace!=='heretic';else m.hexenSpecials=m.format==='hexen';
 const nv=m.vertices.length,ns=m.sides.length,nsec=m.sectors.length;let bad=0;
 for(const s of m.sides)if(s.sector<0||s.sector>=nsec){s.sector=-1;bad++;}
 m.lines=m.lines.filter(l=>{if(l.front>=ns||l.front>=0&&m.sides[l.front].sector<0)l.front=-1;if(l.back>=ns||l.back>=0&&m.sides[l.back].sector<0)l.back=-1;
  const ok=l.v1<nv&&l.v2<nv&&l.v1!==l.v2&&(l.front>=0||l.back>=0);if(!ok)bad++;return ok;});
 for(const l of m.lines)if(l.front<0&&l.back>=0){[l.v1,l.v2]=[l.v2,l.v1];l.front=l.back;l.back=-1;}
 if(bad)warn.push(bad+' broken line or side reference'+(bad>1?'s were':' was')+' left out.');
 if(!m.sectors.length||!m.lines.length)throw new Error(m.name+' has no rooms to build.');
 m.warnings=warn;
 return m;}

// ---------- what the map means, in Ascension terms ----------
// Each thing gets a role. The game decides which Rabblings creature or item fills each role (see ASCENSION_CAST).
const T=(role,kind,extra)=>Object.assign({role,kind},extra);
const DOOM_THINGS={
 1:T('start','player',{player:1}),2:T('start','player',{player:2}),3:T('start','player',{player:3}),4:T('start','player',{player:4}),11:T('start','versus'),14:T('marker','teleport-target'),
 3004:T('enemy','grunt',{attack:'ranged'}),9:T('enemy','soldier',{attack:'ranged'}),65:T('enemy','soldier',{attack:'ranged',rapid:true}),84:T('enemy','soldier',{attack:'ranged'}),
 3001:T('enemy','thrower',{attack:'both'}),3002:T('enemy','brute',{attack:'melee'}),58:T('enemy','brute',{attack:'melee',hidden:true}),
 3006:T('enemy','swarm',{attack:'melee',flies:true}),3005:T('enemy','floater',{attack:'both',flies:true}),71:T('enemy','floater',{attack:'spawn',flies:true}),
 69:T('enemy','heavy',{attack:'both'}),3003:T('enemy','heavy',{attack:'both',tier:2}),66:T('enemy','heavy',{attack:'both'}),67:T('enemy','heavy',{attack:'ranged'}),68:T('enemy','heavy',{attack:'ranged'}),
 64:T('enemy','raiser',{attack:'ranged'}),16:T('enemy','boss',{attack:'ranged'}),7:T('enemy','boss',{attack:'ranged'}),88:T('enemy','boss-heart'),89:T('marker','boss-spawner'),87:T('marker','spawn-spot'),72:T('enemy','oddity'),
 2014:T('heal','small'),2011:T('heal','medium'),2012:T('heal','large'),2013:T('heal','full'),83:T('heal','mega'),
 2015:T('ward','small'),2018:T('ward','medium'),2019:T('ward','large'),
 5:T('key','blue'),6:T('key','yellow'),13:T('key','red'),40:T('key','blue',{alt:true}),39:T('key','yellow',{alt:true}),38:T('key','red',{alt:true}),
 2005:T('weapon','slot1'),2001:T('weapon','slot3'),82:T('weapon','slot3',{alt:true}),2002:T('weapon','slot4'),2003:T('weapon','slot5'),2004:T('weapon','slot6'),2006:T('weapon','slot7'),
 2007:T('ammo','a',{n:1}),2048:T('ammo','a',{n:5}),2008:T('ammo','b',{n:1}),2049:T('ammo','b',{n:5}),2010:T('ammo','c',{n:1}),2046:T('ammo','c',{n:5}),2047:T('ammo','d',{n:1}),17:T('ammo','d',{n:5}),8:T('ammo','satchel'),
 2022:T('power','unharmed'),2023:T('power','strength'),2024:T('power','unseen'),2025:T('power','hazard-proof'),2026:T('power','map'),2045:T('power','sight'),
 2035:T('hazard','explosive')};
// decorations: light, column, tree, rock, gore, other (grouped by number ranges)
[2028,34,35,44,45,46,55,56,57,85,86,70].forEach(n=>DOOM_THINGS[n]=T('decor','light'));
[30,31,32,33,36,37,48].forEach(n=>DOOM_THINGS[n]=T('decor','column'));
[43,54].forEach(n=>DOOM_THINGS[n]=T('decor','tree'));DOOM_THINGS[47]=T('decor','rock');DOOM_THINGS[41]=T('decor','other');DOOM_THINGS[42]=T('decor','other');
[10,12,15,18,19,20,21,22,23,24,25,26,27,28,29,49,50,51,52,53,59,60,61,62,63,73,74,75,76,77,78,79,80,81].forEach(n=>DOOM_THINGS[n]=T('decor','gore'));

const HERETIC_THINGS={1:DOOM_THINGS[1],2:DOOM_THINGS[2],3:DOOM_THINGS[3],4:DOOM_THINGS[4],11:DOOM_THINGS[11],14:DOOM_THINGS[14],
 66:T('enemy','floater',{attack:'melee',flies:true}),5:T('enemy','floater',{attack:'ranged',flies:true}),68:T('enemy','grunt',{attack:'melee'}),69:T('enemy','grunt',{attack:'melee',hidden:true}),
 45:T('enemy','soldier',{attack:'ranged'}),46:T('enemy','soldier',{attack:'ranged',hidden:true}),64:T('enemy','soldier',{attack:'both'}),65:T('enemy','soldier',{attack:'both',hidden:true}),
 70:T('enemy','heavy',{attack:'ranged'}),90:T('enemy','brute',{attack:'melee'}),15:T('enemy','raiser',{attack:'ranged',flies:true}),92:T('enemy','heavy',{attack:'ranged'}),
 6:T('enemy','heavy',{attack:'ranged',flies:true,tier:2}),9:T('enemy','boss',{attack:'both'}),7:T('enemy','boss',{attack:'ranged'}),
 73:T('key','green'),79:T('key','blue'),80:T('key','yellow')};
const HEXEN_THINGS={1:DOOM_THINGS[1],2:DOOM_THINGS[2],3:DOOM_THINGS[3],4:DOOM_THINGS[4],11:DOOM_THINGS[11],14:DOOM_THINGS[14],9001:T('start','player',{player:5}),
 10030:T('enemy','grunt',{attack:'melee'}),107:T('enemy','soldier',{attack:'melee'}),115:T('enemy','soldier',{attack:'both'}),114:T('enemy','floater',{attack:'ranged',flies:true}),
 10060:T('enemy','floater',{attack:'ranged',flies:true}),8020:T('enemy','soldier',{attack:'ranged'}),34:T('enemy','floater',{attack:'both',flies:true}),10011:T('enemy','floater',{attack:'both',flies:true,hidden:true}),
 31:T('enemy','heavy',{attack:'melee'}),8080:T('enemy','heavy',{attack:'ranged'}),121:T('enemy','swarm',{attack:'melee'}),120:T('enemy','swarm',{attack:'ranged'}),
 254:T('enemy','heavy',{attack:'ranged',flies:true,tier:2}),10080:T('enemy','boss',{attack:'ranged'}),10200:T('enemy','boss',{attack:'ranged'}),
 10100:T('enemy','boss',{attack:'melee'}),10101:T('enemy','boss',{attack:'ranged'}),10102:T('enemy','boss',{attack:'ranged'}),
 3000:T('marker','moving-wall-anchor'),3001:T('marker','moving-wall-start'),3002:T('marker','moving-wall-start')};
for(let k=8030;k<=8039;k++)HEXEN_THINGS[k]=T('key','hexen-'+(k-8029));HEXEN_THINGS[8200]=T('key','hexen-11');

// Line actions. Doom: "<trigger><once|repeat> <action> [key]". D = use, acts on the sector behind; S = use, acts on tagged sectors.
const DOOM_LINES={};
('1 DR door,2 W1 door,3 W1 doorclose,4 W1 door,5 W1 floor,6 W1 crusher,7 S1 stairs,8 W1 stairs,9 S1 floor,10 W1 lift,11 S1 exit,12 W1 light,13 W1 light,14 S1 floor,15 S1 floor,'+
 '16 W1 door,17 W1 light,18 S1 floor,19 W1 floor,20 S1 floor,21 S1 lift,22 W1 floor,23 S1 floor,24 G1 floor,25 W1 crusher,26 DR door blue,27 DR door yellow,28 DR door red,29 S1 door,'+
 '30 W1 floor,31 D1 door,32 D1 door blue,33 D1 door red,34 D1 door yellow,35 W1 light,36 W1 floor,37 W1 floor,38 W1 floor,39 W1 teleport,40 W1 ceiling,41 S1 ceiling,42 SR doorclose,'+
 '43 SR ceiling,44 W1 ceiling,45 SR floor,46 GR door,47 G1 floor,48 -- scroll,49 S1 crusher,50 S1 doorclose,51 S1 secretexit,52 W1 exit,53 W1 lift,54 W1 stop,55 S1 floor,56 W1 floor,'+
 '57 W1 stop,58 W1 floor,59 W1 floor,60 SR floor,61 SR door,62 SR lift,63 SR door,64 SR floor,65 SR floor,66 SR floor,67 SR floor,68 SR floor,69 SR floor,70 SR floor,71 S1 floor,'+
 '72 WR ceiling,73 WR crusher,74 WR stop,75 WR doorclose,76 WR door,77 WR crusher,78 SR floor,79 WR light,80 WR light,81 WR light,82 WR floor,83 WR floor,84 WR floor,85 -- scroll,'+
 '86 WR door,87 WR lift,88 WR lift,89 WR stop,90 WR door,91 WR floor,92 WR floor,93 WR floor,94 WR floor,95 WR floor,96 WR floor,97 WR teleport,98 WR floor,99 SR door blue,'+
 '100 W1 stairs,101 S1 floor,102 S1 floor,103 S1 door,104 W1 light,105 WR door,106 WR door,107 WR doorclose,108 W1 door,109 W1 door,110 W1 doorclose,111 S1 door,112 S1 door,'+
 '113 S1 doorclose,114 SR door,115 SR door,116 SR doorclose,117 DR door,118 D1 door,119 W1 floor,120 WR lift,121 W1 lift,122 S1 lift,123 SR lift,124 W1 secretexit,125 W1 teleport,'+
 '126 WR teleport,127 S1 stairs,128 WR floor,129 WR floor,130 W1 floor,131 S1 floor,132 SR floor,133 S1 door blue,134 SR door red,135 S1 door red,136 SR door yellow,137 S1 door yellow,'+
 '138 SR light,139 SR light,140 S1 floor,141 W1 crusher,197 G1 exit,198 G1 secretexit').split(',').forEach(e=>{const [n,tr,act,key]=e.split(' ');DOOM_LINES[n]={tr,act,key:key||null};});
const TRIG={D:'use',S:'use',W:'walk',G:'shoot','-':'always'};
const BOOM_KEYS=['any','red','blue','yellow','red','blue','yellow','all'],BOOM_TRIG=['W1','WR','S1','SR','G1','GR','D1','DR'];
function doomLine(sp){
 if(sp>=0x2F80){const tr=BOOM_TRIG[sp&7];let act,key=null;
  if(sp>=0x6000)act='floor';else if(sp>=0x4000)act='ceiling';else if(sp>=0x3C00)act='door';else if(sp>=0x3800){act='door';key=BOOM_KEYS[(sp>>6)&7];}else if(sp>=0x3400)act='lift';else if(sp>=0x3000)act='stairs';else act='crusher';
  return {tr,act,key,boom:true};}
 return DOOM_LINES[sp]||null;}
// Hexen and ZDoom-style specials: the trigger comes from the line's flags, the target tag from arg0.
const HEX_ACT={10:'doorclose',11:'door',12:'door',13:'door',20:'floor',21:'floor',22:'floor',23:'floor',24:'floor',25:'floor',26:'stairs',27:'stairs',28:'floor',29:'floor',30:'floor',31:'stairs',32:'stairs',
 35:'floor',36:'floor',40:'ceiling',41:'ceiling',42:'crusher',43:'crusher',44:'stop',45:'crusher',60:'lift',61:'stop',62:'lift',63:'lift',64:'lift',65:'lift',66:'floor',67:'floor',68:'floor',69:'ceiling',
 70:'teleport',71:'teleport',74:'exit',75:'exit',80:'script',81:'script',82:'script',83:'script',84:'script',85:'script',
 1:'moving-wall',2:'moving-wall',3:'moving-wall',4:'moving-wall',5:'moving-wall',6:'moving-wall',7:'moving-wall',8:'moving-wall',243:'exit',244:'secretexit',202:'door',203:'door',206:'lift',207:'lift',208:'teleport',215:'teleport'};
const HEX_SPAC=['walk','use','walk-monster','shoot','push','projectile','use','use'];

function describe(m,opts={}){
 if(opts.game)m.game=opts.game;
 const things=m.game==='hexen'?HEXEN_THINGS:m.game==='heretic'?HERETIC_THINGS:DOOM_THINGS,unknownThings={},unsupported={};
 const ents=m.things.map((t,i)=>{const d=things[t.type];if(!d)unknownThings[t.type]=(unknownThings[t.type]||0)+1;
  const skill=m.format==='doom'||m.format==='udmf'?{easy:!!(t.flags&1),normal:!!(t.flags&2),hard:!!(t.flags&4)}:{easy:!!(t.flags&1),normal:!!(t.flags&2),hard:!!(t.flags&4)};
  return Object.assign({index:i,type:t.type,x:t.x,y:t.y,z:t.z||0,angle:t.angle,skill,ambush:!!(t.flags&8),together:m.format==='doom'?!!(t.flags&16):false,tid:t.tid||0},d||{role:'unknown',kind:'type-'+t.type});});
 const byTag=new Map();m.sectors.forEach((s,i)=>{if(!s.tag)return;if(!byTag.has(s.tag))byTag.set(s.tag,[]);byTag.get(s.tag).push(i);});
 const actions=[];
 m.lines.forEach((l,i)=>{if(!l.special)return;let a;
  if(m.hexenSpecials){const act=HEX_ACT[l.special];if(!act){unsupported[l.special]=(unsupported[l.special]||0)+1;return;}
   const spac=l.udmfAct!==undefined?l.udmfAct:(l.flags>>10)&7,repeat=!!(l.flags&0x200),tag=act==='exit'||act==='secretexit'||act==='script'||act==='moving-wall'?0:l.args[0];
   let key=null;if(l.special===13)key=l.args[3]?'lock-'+l.args[3]:null;if(l.special===83)key=l.args[4]?'lock-'+l.args[4]:null;
   const manual=(act==='door'||act==='lift')&&!tag;
   a={line:i,action:act==='exit'&&l.special===75?'exit':act,trigger:HEX_SPAC[spac]||'walk',repeat,key,tag,manual,special:l.special,args:l.args,unsupported:act==='script'||act==='moving-wall'};}
  else{const d=doomLine(l.special);if(!d){unsupported[l.special]=(unsupported[l.special]||0)+1;return;}
   const manual=d.tr[0]==='D';a={line:i,action:d.act,trigger:TRIG[d.tr[0]],repeat:d.tr[1]==='R',key:d.key,tag:manual?0:l.tag,manual,special:l.special,boom:!!d.boom};}
  a.sectors=a.manual?(l.back>=0?[m.sides[l.back].sector]:[]):a.tag?(byTag.get(a.tag)||[]):[];
  if(a.action==='scroll'){a.trigger='always';}
  actions.push(a);});
 const sectors=m.sectors.map((s,i)=>{const sp=s.special;let secret=!!s.secret,damage=0,light='steady';
  if(m.hexenSpecials){if(sp&1024)secret=true;damage=[0,5,10,20][(sp>>8)&3];}
  else if(sp>=32){if(sp&128)secret=true;damage=[0,5,10,20][(sp>>5)&3];}
  else{if(sp===9)secret=true;damage=sp===7?5:sp===5?10:sp===16||sp===4||sp===11?20:0;light=[1,2,3,4,12,13].includes(sp)?'flicker':sp===8?'glow':sp===17?'flicker':'steady';}
  return {index:i,secret,damage,light,surface:surfaceOf(s.floorTex),sky:isSky(s.ceilTex),floorSky:isSky(s.floorTex)};});
 const starts=ents.filter(e=>e.role==='start'&&e.kind==='player').sort((a,b)=>a.player-b.player);
 const count=(r)=>ents.filter(e=>e.role===r).length;
 const report={name:m.name,format:m.format,game:m.game,rooms:m.sectors.length,walls:m.lines.length,enemies:count('enemy'),keys:[...new Set(ents.filter(e=>e.role==='key').map(e=>e.kind))],
  exits:actions.filter(a=>a.action==='exit').length,secretExits:actions.filter(a=>a.action==='secretexit').length,secrets:sectors.filter(s=>s.secret).length,
  unknownThings,unsupportedSpecials:unsupported,scripted:actions.filter(a=>a.unsupported).length,hasStart:starts.length>0,warnings:m.warnings};
 if(!starts.length)report.warnings=report.warnings.concat('No player start: the player will be placed in the biggest room.');
 if(report.scripted)report.warnings=report.warnings.concat(report.scripted+' scripted or moving-wall triggers are not run yet; those doors and events stay still.');
 return {map:m,things:ents,actions,sectors,start:starts[0]||null,report};}

function isSky(n){return /^F_SKY/.test(n||'');}
// The floor's name tells us what it is made of, so we can swap in a Rabblings surface.
function surfaceOf(n){n=n||'';
 if(/NUKAGE|SLIME0[1-8]|FLTSLUD|X_00[1-4]/.test(n))return 'ooze';   // SLIME09-16 in Doom 2 are rock floors, not liquid
 if(/LAVA|FLATHUH|FLTLAVA|SLIME(09|1[012])|X_00[9]|X_01[01]/.test(n))return 'lava';
 if(/BLOOD/.test(n))return 'blood';
 if(/WATER|FWATER|SWATER|FLTWAWA|FLTFLWW|X_00[5-8]/.test(n))return 'water';
 return 'solid';}
// Wall names grouped into the material families Ascension paints with.
function materialOf(n){n=(n||'-').toUpperCase();
 if(n==='-'||n==='')return 'stone';if(/SKY/.test(n))return 'sky';
 if(/^SW[12]/.test(n))return 'switch';if(/DOOR|DOORTRAK|BIGDOOR|SPCDOOR|DORMETL|DRWOOD/.test(n))return 'door';
 if(/GRATE|BARS|MIDSPACE|MIDBRN|MIDVINE|BRNSMAL|BRNBIGC|WEB/.test(n))return 'bars';
 if(/BRICK|BRNSM|BRCK|BRKS|STONE[67]|BRN/.test(n))return 'brick';
 if(/WOOD|PANEL|WDGTH|CTYWD|FLTWOD|FLOOR0_[1-3]|FLAT5_[12]|CEIL1_1|WOOD/.test(n))return 'wood';
 if(/METAL|SUPPORT|SHAWN|STEP|PLAT|DOORSTOP|SILVER|FLAT23|CEIL5|FLOOR4|STEEL|IRON/.test(n))return 'metal';
 if(/COMP|TEK|SPACE|BRONZE|PIPE|LITE|CEIL3|TLITE|FLAT2[0-2]|GRAY[1-7]|STARG|STARTAN|SKSPINE|ICKWALL/.test(n))return 'carved';
 if(/MARB|GSTONE|ZIMMER|CRATE/.test(n))return /CRATE/.test(n)?'wood':'marble';
 if(/SKIN|FLESH|SP_FACE|SK_|BFALL|SFALL|GSTVINE|ROCK|ASH|GRASS|MFLR|RROCK|FLOOR6|ZZ/.test(n))return /ROCK|ASH|RROCK|FLOOR6/.test(n)?'rock':/GRASS|VINE/.test(n)?'moss':'flesh';
 if(/NUKAGE|SLIME|FWATER|LAVA|BLOOD|SFALL|BFALL/.test(n))return surfaceOf(n);
 return 'stone';}

// Default Rabblings stand-ins for each role. These are placeholders until the Ascension cast is decided.
const ASCENSION_CAST={
 enemy:{grunt:'Husk',soldier:'Ash-cultist',thrower:'Ember sprite',brute:'Mudhound',swarm:'Wisp swarm',floater:'Drifting eye',heavy:'Bound brute',raiser:'Grave-weaver',boss:'Demon lord','boss-heart':'Rift heart',oddity:'Strange being'},
 heal:{small:'Moss tuft',medium:'Healing herb',large:'Healing draught',full:'Wellspring flask',mega:'Wellspring flask'},
 ward:{small:'Ward chip',medium:'Ward charm',large:'Great ward'},
 key:'Ward-stone',weapon:'Glyph scroll',ammo:'Mana mote',power:'Shrine boon',hazard:'Volatile crystal',exit:'Rift portal',secretexit:'Hidden rift',teleport:'Waystone'};

const WAD={readWad,openFile,loadMap,describe,materialOf,surfaceOf,isSky,ASCENSION_CAST,DOOM_THINGS,HERETIC_THINGS,HEXEN_THINGS};
if(typeof module!=='undefined'&&module.exports)module.exports=WAD;else root.WAD=WAD;
})(typeof window!=='undefined'?window:globalThis);
