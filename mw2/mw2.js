/* MechWarrior 2: 31st Century Combat file reader for the Rabblings Engine (see FORMATS.md). Our own code, written from
   studying the files of the DOS release (version 1.0, July 1995) and how that release's program uses them.
   Reads MW2.PRJ (the archive), models, textures, palettes, shade tables, fonts, shape pictures, sounds, mech designs,
   walk cycles and the BWD world files. Nothing from the game is stored here: players load their own files.
   Every reader checks its lengths and fails with a sentence. */
(function(root){
'use strict';
const u8=(b,o)=>b[o],u16=(b,o)=>b[o]|b[o+1]<<8,i16=(b,o)=>(b[o]|b[o+1]<<8)<<16>>16,i32=(b,o)=>b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24,u32=(b,o)=>i32(b,o)>>>0;
const tag=(b,o,n)=>{let s='';for(let i=o;i<o+(n||4);i++)if(b[i])s+=String.fromCharCode(b[i]);return s;};
const asciiz=(b,o,n)=>{let s='';for(let i=o;i<o+n&&i<b.length&&b[i];i++)s+=String.fromCharCode(b[i]);return s;};
/* text and names are often kept as 256 minus the letter: a name whose first byte is above 0x80 is one of those */
const negated=(b,o,n)=>{let s='';const neg=b[o]>0x80;for(let i=o;i<o+n&&i<b.length&&b[i];i++)s+=String.fromCharCode(neg?256-b[i]:b[i]);return s;};
const need=(b,o,n,what)=>{if(!b||o<0||n<0||o+n>b.length)throw new Error(what+' is cut short.');};

/* ---------- MW2.PRJ ----------
   'PROJ', then 24-byte section records at 0x1a: type, index offset and length, symbol offset and length. An index has its
   capacity at +16 and (offset, length) pairs from +22; each points at a DATA record whose payload starts at +62. The file
   also holds old copies that no index names, so records are only ever found through an index. */
function readPrj(b){
  need(b,0,0x1a+24,'MW2.PRJ');if(tag(b,0)!=='PROJ')throw new Error('This is not a MechWarrior 2 archive (MW2.PRJ).');
  const types=new Map();let count=0;
  for(let o=0x1a;o+24<=b.length;o+=24){const t=tag(b,o);if(!/^[A-Z0-9]{2,4}$/.test(t))break;const io=u32(b,o+4),il=u32(b,o+8);
    if(t==='FREE')continue;need(b,io,24,'The index of '+t+' in MW2.PRJ');if(tag(b,io)!=='INDX')break;
    const cap=u16(b,io+16),ids=new Map(),names=new Map();
    for(let i=1;i<cap;i++){const p=io+22+i*8;if(p+8>io+8+il||p+8>b.length)break;const off=u32(b,p),len=u32(b,p+4);if(!off||!len)continue;
      if(len<62||off+len>b.length||tag(b,off)!=='DATA'||u16(b,off+24)!==i)continue;
      const file=asciiz(b,off+46,14).toUpperCase(),e={type:t,id:i,file,off:off+62,len:len-62};ids.set(i,e);if(!names.has(file.replace(/\..*/,'')))names.set(file.replace(/\..*/,''),e);count++;}
    types.set(t,{ids,names});}
  if(!types.size)throw new Error('MW2.PRJ has no sections that can be read.');
  const find=(t,k)=>{const s=types.get(t);if(!s)return null;return typeof k==='number'?s.ids.get(k)||null:s.names.get(String(k).toUpperCase().replace(/\..*/,''))||null;};
  return {count,types,find,get:(t,k)=>{const e=find(t,k);return e?b.subarray(e.off,e.off+e.len):null;},
    list:t=>types.has(t)?[...types.get(t).ids.values()]:[]};}

/* ---------- models (.WTB) ----------
   One or more blocks: 'WTBO', checksum, name (its _N ending is the distance from which that level of detail is used),
   counts, type; 16-byte points (x, y, z, then u, v in texture pixels); faces of 12 bytes, or 18 when over 4 corners. */
function readModel(b){const blocks=[];let p=0;
  while(p+32<=b.length&&tag(b,p)==='WTBO'){const chk=i32(b,p+4),name=negated(b,p+8,16),nv=u16(b,p+24),nf=u16(b,p+26),type=u16(b,p+28);let o=p+32,s=0;
    need(b,o,nv*16,'A model');const pos=new Int32Array(nv*3),uv=new Int16Array(nv*2),faces=[],M=0x100000;
    for(let i=0;i<nv;i++,o+=16){const x=i32(b,o),y=i32(b,o+4),z=i32(b,o+8),u=i16(b,o+12),v=i16(b,o+14);pos.set([x,y,z],i*3);uv.set([u,v],i*2);s=(((s+x|0)+y|0)+z|0)+u+v|0;s%=M;}
    for(let i=0;i<nf;i++){need(b,o,12,'A model');const c=u16(b,o),n=u16(b,o+2),ix=[];if(n>7)throw new Error('A model has a face with '+n+' corners.');need(b,o,n>4?18:12,'A model');
      for(let k=0;k<Math.max(n,4);k++){const w=u16(b,o+4+2*k);if(k<n){if(w>=nv)throw new Error('A model face names a corner that is not there.');ix.push(w);}s+=w;}
      s=(s+c+n)%M;faces.push({c,ix});o+=n>4?18:12;}
    const lod=/_(\d+)\s*$/.exec(name);blocks.push({name,type,pos,uv,faces,near:lod?+lod[1]:0,ok:s===chk});p=o;}
  if(!blocks.length)throw new Error('This is not a MechWarrior 2 model.');
  return {blocks,used:p};}

/* ---------- pictures ---------- */
function readCel(b){need(b,0,4,'A texture');const w=u16(b,0),h=u16(b,2);need(b,4,w*h,'A texture');return {w,h,px:b.subarray(4,4+w*h),used:4+w*h};}   /* 255 is clear */
function readPalette(b){need(b,0,768,'A palette');const out=new Uint8Array(768);for(let i=0;i<768;i++){const v=b[i]&63;out[i]=v<<2|v>>4;}return out;}
function readLuma(b){need(b,0,4096,'A shade table');return b.subarray(0,4096);}   /* 16 shades of 256 colours; the last is the colour itself */
/* fonts: '1.', letters, height, clear colour, then an offset per letter to (u32 width, pixels) */
function readFont(b){need(b,0,16,'A font');if(b[0]!==0x31||b[1]!==0x2e)throw new Error('This is not a MechWarrior 2 font.');
  const n=u32(b,4),h=u32(b,8);if(n>256||h>64)throw new Error('This font has impossible sizes.');need(b,16,n*4,'A font');const chars=[];
  for(let i=0;i<n;i++){const o=u32(b,16+i*4);need(b,o,4,'A font');const w=u32(b,o);if(w>64)throw new Error('This font has impossible sizes.');need(b,o+4,w*h,'A font');chars.push({w,px:b.subarray(o+4,o+4+w*h)});}
  return {h,clear:u32(b,12)&255,chars};}
/* shape tables: '1.10', count, (offset, palette offset) pairs. A shape: bounds (height and width less one), hot spot,
   then its box from the hot spot, then rows of runs: 0 ends a row, 1 skips, even repeats, odd copies */
function readShapes(b){need(b,0,8,'A shape table');if(tag(b,0)!=='1.10')throw new Error('This is not a MechWarrior 2 shape table.');
  const n=u32(b,4);if(n>4096)throw new Error('This shape table has an impossible size.');need(b,8,n*8,'A shape table');const out=[];
  for(let i=0;i<n;i++){const o=u32(b,8+i*8);need(b,o,24,'A shape');const x0=i32(b,o+8),y0=i32(b,o+12),x1=i32(b,o+16),y1=i32(b,o+20),w=x1-x0+1,h=y1-y0+1;
    if(w<1||h<1||w>2048||h>2048){out.push({x:0,y:0,w:0,h:0,px:new Uint8Array(0),on:new Uint8Array(0)});continue;}
    const px=new Uint8Array(w*h),on=new Uint8Array(w*h);let p=o+24,y=0,x=0;
    while(y<h){need(b,p,1,'A shape');const c=b[p++];if(c===0){y++;x=0;}
      else if(c===1){need(b,p,1,'A shape');x+=b[p++];}
      else if(c&1){const k=c>>1;need(b,p,k,'A shape');for(let j=0;j<k;j++,x++)if(x<w){px[y*w+x]=b[p+j];on[y*w+x]=1;}p+=k;}
      else{const k=c>>1;need(b,p,1,'A shape');const v=b[p++];for(let j=0;j<k;j++,x++)if(x<w){px[y*w+x]=v;on[y*w+x]=1;}}}
    const pal=u32(b,8+i*8+4);out.push({x:x0,y:y0,w,h,px,on,pal,end:p,tall:u16(b,o),wide:u16(b,o+2)});}
  return out;}

/* ---------- mech designs (.MEK) ---------- */
const SECTIONS=['head','right_torso','centre_torso','left_torso','right_arm','left_arm','right_leg','left_leg'];
function readMek(b){need(b,0,0x158,'A mech design');const m={tons:u32(b,0),walk:u32(b,4),jump:u32(b,8),sinks:u32(b,12),sections:[],weapons:[],ammo:[]};
  const nw=u32(b,16),na=u32(b,20);if(nw>64||na>64)throw new Error('A mech design has impossible counts.');
  for(let s=0;s<8;s++){const o=0x18+s*40,slots=[],n=Math.min(12,u16(b,o+36));for(let i=0;i<12;i++)slots.push(u16(b,o+12+i*2));m.sections.push({id:SECTIONS[s],armour:u32(b,o),rear:u32(b,o+4),internal:u32(b,o+8),slots:slots.slice(0,n),present:u16(b,o+38)});}
  need(b,0x158,(nw+na)*8,'A mech design');let o=0x158;
  const at=id=>{const s=m.sections.findIndex(x=>x.slots.includes(id));return s<0?null:s;};
  for(let i=0;i<nw;i++,o+=8){const id=u32(b,o);m.weapons.push({id,type:Math.floor(id/100),section:at(id)});}
  for(let i=0;i<na;i++,o+=8)m.ammo.push({id:u32(b,o),weapon:u32(b,o+4),section:at(u32(b,o))});
  m.name=asciiz(b,o,Math.max(0,Math.min(49,b.length-o))).replace(/[\r\n]+/g,' ').trim();return m;}

/* ---------- movement (.3DI) ----------
   channels, keys; each channel: number, axis (0 1 2 move x y z, 3 4 5 turn x y z), then what every key ADDS to that joint
   (units, or 65536ths of a degree); then per key its flags and four gait numbers */
function readAnim(b){need(b,0,8,'A walk cycle');const nc=i32(b,0),nk=i32(b,4);if(nc<0||nk<0||nc>256||nk>1024)throw new Error('A walk cycle has impossible sizes.');
  need(b,8,nc*(8+4*nk)+8*nk,'A walk cycle');const channels=[],keys=[];let o=8;
  for(let c=0;c<nc;c++){const add=new Float64Array(nk),axis=i32(b,o+4);for(let k=0;k<nk;k++)add[k]=axis>2?i32(b,o+8+4*k)/65536:i32(b,o+8+4*k);channels.push({no:i32(b,o),axis,add});o+=8+4*nk;}
  for(let k=0;k<nk;k++,o+=8)keys.push({flags:u32(b,o),gait:[0,1,2,3].map(i=>b[o+4+i]<<24>>24)});
  return {channels,keys,used:o};}

/* ---------- BWD world files ---------- */
function readChunks(b){need(b,0,12,'A world file');if(tag(b,0)!=='BWD')throw new Error('This is not a MechWarrior 2 world file.');const out=[];let p=12;
  while(p+8<=b.length){const l=u32(b,p+4);if(l<8||p+l>b.length)throw new Error('A world file has a damaged part ('+(tag(b,p)||'unnamed')+').');out.push({tag:tag(b,p),d:b.subarray(p,p+l)});p+=l;}
  return out;}
const vec=(d,o,k)=>[i32(d,o)*(k||1),i32(d,o+4)*(k||1),i32(d,o+8)*(k||1)],DEG=1/65536;
const READ={
  INCL:d=>({id:i16(d,8),name:asciiz(d,10,10)}),
  OBJ:d=>({id:i16(d,8),parent:i16(d,10),kind:i16(d,12),scale:vec(d,14),rot:vec(d,26,DEG),pos:vec(d,38),flags:u16(d,50),draw:u32(d,52),poly:i16(d,56),name:asciiz(d,58,2)}),
  BLK:d=>({at:vec(d,8),size:vec(d,20)}),BLKX:d=>({scale:vec(d,8),rot:vec(d,20,DEG),pos:vec(d,32)}),
  PALG:d=>{const ids=[];for(let o=8;o+2<=d.length&&ids.length<20;o+=2)ids.push(i16(d,o));return {ids};},
  LITO:d=>({obj:i16(d,8)}),LITE:d=>({light:vec(d,16),ambient:i16(d,28),mode:i16(d,30),fog:i32(d,32)}),
  PLNT:d=>({gravity:i32(d,8)*DEG,day:i32(d,20),temperature:i32(d,36),air:i32(d,56)!==0,pale:i32(d,60)!==0,flash:d.length>67&&i32(d,64)===0,noSky:d.length>71&&i32(d,68)!==0,noGround:d.length>75&&i32(d,72)!==0,noHaze:d.length>79&&i32(d,76)!==0,limit:i32(d,40),grip:i32(d,52),high:i32(d,44),low:i32(d,48)}),VIEW:d=>({a:i32(d,8),far:i32(d,12)}),INIT:d=>({clock:i32(d,16)}),
  LTBL:d=>({id:i16(d,8),name:asciiz(d,10,14)}),MUSI:d=>({track:i16(d,8),name:asciiz(d,10,14)}),HRZM:d=>({colour:i32(d,8),height:i32(d,12)}),GNDM:d=>({colour:i32(d,8)}),SKYM:d=>({colour:i32(d,8)}),
  BMPJ:d=>({id:i16(d,8),name:asciiz(d,10,10)}),BMID:d=>({tex:i16(d,8)}),BSEC:d=>({tex:i16(d,8),ticks:i16(d,10)}),BMEN:d=>({tex:i16(d,8),mode:i16(d,10)}),
  STAR:d=>{const stars=[];for(let o=8;o+24<=d.length;o+=24)stars.push({texture:i32(d,o),enemy:u8(d,o+4),formation:asciiz(d,o+8,16)});return {stars};},
  ASND:d=>({id:i16(d,8),name:asciiz(d,10,d.length-10)}),
  PTBL:d=>{const keys=[];for(let o=72;o+28<=d.length;o+=28)keys.push({pos:vec(d,o),rot:[0,4,8].map(i=>i32(d,o+12+i)),ticks:i32(d,o+24)});return {name:asciiz(d,8,64),keys};},
  FTBL:d=>{const at=[];for(let o=24;o+12<=d.length&&at.length<5;o+=12)at.push({x:i32(d,o),z:i32(d,o+4),heading:i32(d,o+8)*DEG});return {name:asciiz(d,8,16),at};},
  AFFL:d=>({texture:i32(d,8)}),
  NAVP:d=>({pos:vec(d,8),heading:i32(d,20)*DEG,active:i16(d,24),flags:u16(d,26),star:i16(d,30),radius:u16(d,32)*100,mask:u16(d,34),name:asciiz(d,36,d.length-36).trim()}),
  GPS:d=>({flags:u16(d,34),mek:i16(d,8),chassis:i16(d,10),star:u8(d,12),leader:u8(d,13),control:u8(d,14),ai:[0,1,2,3,4,5,6,7].map(i=>i16(d,16+2*i)),chassisName:asciiz(d,36,9),mekName:asciiz(d,45,9),pilot:asciiz(d,54,22),name:asciiz(d,76,24)}),
  GT:d=>({ids:[0,1,2,3,4,5,6,7].map(i=>i16(d,8+2*i)),hits:i16(d,24),mask:u16(d,26),flags:i16(d,28),name:asciiz(d,32,22),inspected:asciiz(d,54,22)}),
  TSK:d=>{const s=asciiz(d,14,d.length-14),k=s.indexOf(';');return {type:i16(d,8),rate:i32(d,10),obj:k>0?parseInt(s,10):null,args:s.slice(k+1).split(',')};},
  ANIM:d=>({id:i16(d,8),name:asciiz(d,10,10)}),POFO:d=>({obj:i16(d,8),section:i16(d,10)}),EYEO:d=>({obj:i16(d,8)}),THNG:d=>({obj:i16(d,8)}),OBJL:d=>({obj:i16(d,8),section:i16(d,10)-1}),
  GP:d=>({id:i16(d,8),kind:i16(d,10)}),BTHG:d=>({obj:i16(d,8),kind:i16(d,10)}),SCRG:d=>({obj:i16(d,8)}),CLIM:d=>({hush:i16(d,12)}),HUDF:d=>({id:i16(d,8),name:asciiz(d,10,10)}),MGDF:d=>({id:i16(d,8),name:asciiz(d,10,10)}),XPLO:d=>({obj:i16(d,8),tex:i16(d,10),sound:i16(d,12)}),
  ORDR:d=>({text:d.subarray(8)}),HTXT:d=>({text:asciiz(d,8,d.length-8)}),MTBL:d=>readObjectives(d)};
/* a star's orders: its number, time limit in seconds, the sounds for the end, then a 151-byte record for each objective.
   when: S the other objective succeeded, F it failed, C it is closed either way; all: every one of them, else any one */
function readObjectives(d){const star=i32(d,8),time=i32(d,12),list=[];
  for(let o=0x26;o+151<=d.length;o+=151){const needs=[];for(let i=0;i<8;i++){const p=o+10+4*i,c=String.fromCharCode(d[p]);if('CFS'.includes(c)&&d[p+1]!==255)needs.push({when:c,no:d[p+1],star:u16(d,p+2)});}
    list.push({kind:u32(d,o),visible:d[o+4]===0x56,all:d[o+6]===1,needs,time:i32(d,o+0x2a),mandatory:d[o+0x2f]===0x4d,rank:d[o+0x2e],shape:d[o+0x30],stance:d[o+0x31],
      won:asciiz(d,o+0x34,9),lost:asciiz(d,o+0x3f,9),target:asciiz(d,o+0x4a,9).toUpperCase(),star:i16(d,o+0x53),no:i16(d,o+0x55),text:negated(d,o+0x57,64).trim()});}
  return {star,time,won:asciiz(d,0x12,9),lost:asciiz(d,0x1d,9),list};}
function parse(b){return readChunks(b).map(c=>{const f=READ[c.tag];const o={tag:c.tag,d:c.d};if(f)try{o.v=f(c.d);}catch(e){o.bad=e.message;}return o;});}

const api={readPrj,readModel,readCel,readPalette,readLuma,readFont,readShapes,readMek,readAnim,readChunks,readObjectives,parse,negated,asciiz,SECTIONS,u16,i16,i32,u32,tag};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.MW2=api;
})(typeof window!=='undefined'?window:globalThis);
