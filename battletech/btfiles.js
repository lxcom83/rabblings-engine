/* BattleTech: The Crescent Hawk's Inception (Westwood / Infocom, 1988): the original's files, read from the player's own copy, DOS or Amiga.
   Our own code; the formats were worked out from the files themselves and checked version against version (battletech/FORMATS.md).
     RabBT.unpack(bytes, at, end, big)  -> {data, used}      the game's packing
     RabBT.sheet(bytes)   -> {amiga, way, data, pal}          a .CMP or .ICN opened: which version it is from is told from the file itself
     RabBT.picture(bytes) -> {w:320, h:200, px, pal, amiga}   a full screen (.CMP): px colour numbers, pal 16 x [r,g,b]
     RabBT.tiles(bytes)   -> {n, px, pal, amiga, first}       16 x 16 tiles (.ICN) one after another; first: the number of the first one
     RabBT.map(bytes)     -> {w, h, tiles, head}              MAPn.MTP; tiles row by row
     RabBT.maps(bytes)    -> [map x 15]                       the Amiga's one MAPS file */
(function(root){
'use strict';
const A=(typeof module!=='undefined'&&module.exports)?require('../import/amiga.js'):root.RabAmiga;
/* 1-127: that many bytes follow as they are; 128-255: the next byte 256-n times; 0: a count of two bytes, then the byte it repeats */
function unpack(b,at,end,big){const out=[];let o=at;
  while(o<end){const c=b[o++];
    if(c===0){if(o+3>end)throw new Error('the packed picture stops in the middle');const n=big?b[o]<<8|b[o+1]:b[o]|b[o+1]<<8,v=b[o+2];o+=3;for(let i=0;i<n;i++)out.push(v);}
    else if(c<128){if(o+c>end)throw new Error('the packed picture stops in the middle');for(let i=0;i<c;i++)out.push(b[o++]);}
    else{if(o>=end)throw new Error('the packed picture stops in the middle');const v=b[o++];for(let i=c;i<256;i++)out.push(v);}
    if(out.length>70000)throw new Error('the packed picture never ends');}
  return {data:Uint8Array.from(out),used:o-at};}
const EGA=[[0,0,0],[0,0,170],[0,170,0],[0,170,170],[170,0,0],[170,0,170],[170,85,0],[170,170,170],[85,85,85],[85,85,255],[85,255,85],[85,255,255],[255,85,85],[255,85,255],[255,255,85],[255,255,255]];
/* DOS: length (little-endian), way, packed. Amiga: 16 colours, length (big-endian), way, packed. The length tells them apart.
   way 0: not packed at all, and laid out as on an Atari ST; 1: packed row by row; 2: packed column by column */
function sheet(b){const le=b[0]|b[1]<<8,be=b[32]<<8|b[33];
  if(b.length>35&&be===b.length-34){const pal=A.colours(b,0,16,true);if(b[34]!==1&&b[34]!==2)return {amiga:true,way:0,data:b.subarray(34),pal};return {amiga:true,way:b[34],data:unpack(b,35,b.length,true).data,pal};}
  if(b.length>3&&le===b.length-2&&(b[2]===1||b[2]===2))return {amiga:false,way:b[2],data:unpack(b,3,b.length,false).data,pal:EGA};
  throw new Error('this is not one of the game\'s pictures, or it is from a version that is not read');}
function picture(b){const s=sheet(b),w=320,h=200;if(s.data.length!==32000)throw new Error('the picture is '+s.data.length+' bytes long, not 32000');let px;
  if(s.amiga)px=A.planes(s.data,w,h,4,s.way===2?'columns':'planes');
  else{px=new Uint8Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<160;x++){const v=s.data[s.way===2?x*h+y:y*160+x];px[y*w+x*2]=v>>4;px[y*w+x*2+1]=v&15;}}
  return {w,h,px,pal:s.pal,amiga:s.amiga};}
function tiles(b){const s=sheet(b),d=s.data,n=Math.floor(d.length/128),px=new Uint8Array(n*256);
  if(!s.amiga)for(let i=0;i<n*128;i++){px[i*2]=d[i]>>4;px[i*2+1]=d[i]&15;}
  else px.set(A.planes(d,16,n*16,4,s.way?'planes':'words'));
  return {n,px,pal:s.pal,amiga:s.amiga,first:s.way?0:250-n};}   /* the Amiga's star chart leaves out the blank tiles the DOS one begins with */
const HEAD=541;
/* a map lies in the file as blocks of 8 x 8 tiles, block after block */
function grid(b,at,w,h){const t=new Uint8Array(w*h);let o=at;for(let by=0;by<h;by+=8)for(let bx=0;bx<w;bx+=8)for(let y=0;y<8;y++)for(let x=0;x<8;x++)t[(by+y)*w+bx+x]=b[o++];return t;}
function map(b){if(b.length===768)return {w:32,h:24,tiles:grid(b,0,32,24),head:null,chart:true};   /* the star chart: no heading */
  const w=b[3],h=b[4];if(!w||!h||w%8||h%8||b.length!==HEAD+w*h)throw new Error('this is not one of the game\'s maps');return {w,h,tiles:grid(b,HEAD,w,h),head:b.subarray(0,HEAD)};}
function maps(b){const out=[];let o=0;while(o<b.length){const left=b.length-o;if(left===768){out.push(map(b.subarray(o)));break;}const n=HEAD+b[o+3]*b[o+4];if(n>left||n===HEAD)throw new Error('the map file is damaged after map '+out.length);out.push(map(b.subarray(o,o+n)));o+=n;}return out;}
const api={unpack,sheet,picture,tiles,map,maps,EGA};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabBT=api;
})(typeof self!=='undefined'?self:this);
