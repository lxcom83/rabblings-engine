/* Entomorph: Plague of the Darkfall (SSI/Cyberlore, 1995): reads the game's own files. Our own code, written from what the files hold and how
   the original behaves; FORMATS.md describes every layout. Nothing here needs a browser, so tests/entomorph.js runs it in Node.
     lib(bytes)            -> [Uint8Array]            a .LIB: numbered parts
     hlib(bytes)           -> [Uint8Array]            a picture library: numbered pictures
     picture(bytes)        -> {w, h, hy, hx, type, px, stride, mirrored, parts}
     anims(bytes)          -> [{pic}|{type, shadow, keepShadow, rows:[{boxes:[[y0,x0,y1,x1] x3], pics, shadows, dx, dy}]}]
     world(parts)          -> a whole world: {start, map, walkA, walkB, remap, shade, palette, tiles, sets, objects, paths}
     walk(bytes)           -> {rows, cols, shift, stride, bits}
     objects(bytes)        -> [{kind, data}] (1000 places)
     paths(bytes)          -> [{id, loop, points:[{x, y, file, entry, action, a, b}]}]
     font(bytes)           -> a Macintosh bitmap font: {ascent, descent, leading, glyph(code)}
     pbm(bytes)            -> {w, h, px, palette, cycles}
     sound(bytes)          -> {rate, pcm}             an effect (.MEL)
     packBits(bytes, n) / unpackBits(bytes, size)     how saved games are packed */
(function(root){
'use strict';
const node=typeof module!=='undefined'&&module.exports,Iff=node?require('../import/iff.js'):root.RabIff,Mac=node?require('../import/macfont.js'):root.RabMacFont;
const dv=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
const u16=(b,o)=>b[o]|b[o+1]<<8,s16=(b,o)=>(b[o]|b[o+1]<<8)<<16>>16,u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0,s32=(b,o)=>b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24;
const tag=(b,o,n)=>String.fromCharCode(...b.subarray(o,o+(n||4)));
function need(b,n,what){if(!b||b.length<n)throw new Error(what+' is cut short: this copy of the game looks damaged.');}

function lib(b){need(b,4,'A library file');const n=u32(b,0);if(n>4096||4+8*n>b.length)throw new Error('This is not one of the game\'s library files.');
  const out=[];for(let i=0;i<n;i++){const o=u32(b,4+8*i),l=u32(b,8+8*i);if(o+l>b.length)throw new Error('Part '+i+' of a library file is cut short: this copy of the game looks damaged.');out.push(b.subarray(o,o+l));}return out;}
function hlib(b){need(b,16,'A picture library');if(tag(b,0)!=='HLIB')throw new Error('This is not one of the game\'s picture libraries.');
  const n=u16(b,8);need(b,16+4*(n+1),'A picture library');const out=[];
  for(let i=0;i<n;i++){const a=u32(b,16+4*i),z=u32(b,20+4*i);out.push(b.subarray(Math.min(a,b.length),Math.min(Math.max(a,z),b.length)));}return out;}

/* a picture: twelve bytes of header, height first, then rows of colour numbers. Kinds: 5 = plain with see-through colours, 9 = put together
   from other pictures of the same library, 8 = a palette. The rows are as wide as a multiple of four. */
function picture(b){if(!b.length)return {h:0,w:0,hy:0,hx:0,type:0,stride:0,span:0,mirrored:false,px:new Uint8Array(0)};need(b,12,'A picture');const h=u16(b,0),type=b[7]&15,stride=b[6]*4,p={h,hy:s16(b,2),hx:s16(b,4),type,stride,w:stride,span:s16(b,8),mirrored:!!(b[11]&0x80),px:b.subarray(12)};
  if(type===9){p.parts=[];const n=b[13];for(let i=0;i<n;i++){const o=12+6*i;p.parts.push({n:b[o],dy:s16(b,o+2),dx:s16(b,o+4)});}}
  else if(type===5&&p.px.length<stride*h)throw new Error('A picture is cut short: this copy of the game looks damaged.');
  return p;}
/* some pictures lie mirrored in the file, with a mark that says so: turned the right way round before they are used for things in the world */
function upright(p){if(!p.mirrored)return p;const W=p.stride,q=Object.assign({},p,{mirrored:false});if(p.hx>=0&&p.hx<=W)q.hx=W-p.hx;if(p.type===5||p.type===0){const s=p.px,d=q.px=new Uint8Array(s.length);for(let y=0;y<p.h;y++)for(let x=0;x<W;x++)d[y*W+x]=s[y*W+W-1-x];}return q;}

function anims(b){need(b,4,'An animation table');const n=u16(b,2),out=[];need(b,4+8*n,'An animation table');
  for(let i=0;i<n;i++){const o=4+8*i,off=u16(b,o),rows=u16(b,o+2),size=u16(b,o+4),type=b[o+6],fl=b[o+7];
    if(!rows){out.push({pic:off,type,rows:[],count:0});continue;}
    const s={pic:0,type,count:rows,shadow:!!(fl&1),keepShadow:!!(fl&2),rows:[]};
    for(let r=0;r<rows;r++){const q=off+r*size;need(b,q+26,'An animation table');const N=u16(b,q+24);need(b,q+26+2*N,'An animation table');
      const box=k=>[0,2,4,6].map(j=>s16(b,q+k*8+j)),row={boxes:[box(0),box(1),box(2)],pics:[],shadows:null,dx:0,dy:0};
      for(let f=0;f<N;f++)row.pics.push(u16(b,q+26+2*f));
      if(s.shadow){const z=q+26+2*N;need(b,z+4+2*N,'An animation table');row.dx=s16(b,z);row.dy=s16(b,z+2);row.shadows=[];for(let f=0;f<N;f++)row.shadows.push(u16(b,z+4+2*f));}
      s.rows.push(row);}
    out.push(s);}
  return out;}

function walk(b){need(b,10,'A walking map');const rows=u16(b,0),cols=u16(b,2),stride=u16(b,8);need(b,10+rows*stride,'A walking map');
  return {rows,cols,shift:u16(b,4),stride,bits:b.slice(10,10+(rows+8)*stride)};}/* eight rows more: at the lower edge the original goes on reading what follows in the file (game) */
function map(b){need(b,18,'A map');const w=u16(b,0),h=u16(b,2),bits=u16(b,12);need(b,18+w*h*2,'A map');const cells=new Uint16Array(w*h);
  for(let i=0;i<w*h;i++)cells[i]=u16(b,18+2*i);/* open or shut the ground of whole cells, where a roof hides or shows it: shut cells are not drawn */
  /* one cell of a row at the least, however narrow (game) */
  const shut=(y0,x0,y1,x1,on)=>{const a=Math.min(x0,x1),z=Math.max(x0,x1,a+1);for(let y=Math.max(0,Math.min(y0,y1));y<Math.min(h,Math.max(y0,y1));y++)for(let x=Math.max(0,a);x<Math.min(w,z);x++){const i=y*w+x;if(!(cells[i]&0x7800))cells[i]=cells[i]&0x7fff|(on?0x8000:0);}};
  return {w,h,bits,mask:(1<<bits)-1,cells,shut};}

const SIZE=[0,260,168,26,80];
function objects(b){need(b,8006,'An object table');const out=[];for(let i=0;i<1000;i++){const o=6+8*i,at=u32(b,o),kind=u16(b,o+6);
    if(!kind||kind>4){out.push(null);continue;}need(b,at+SIZE[kind],'An object table');out.push({kind,data:b.slice(at,at+SIZE[kind])});}
  return out;}
function paths(b){const n=b&&b.length>=4?u16(b,0):0,out=[];
  for(let i=0;i<n;i++){const o=u16(b,4+4*i);need(b,o+6,'A path');const c=u16(b,o),p={id:s16(b,o+2),flags:u16(b,o+4),points:[]};need(b,o+6+16*c,'A path');
    for(let k=0;k<c;k++){const q=o+6+16*k;p.points.push({x:s16(b,q),y:s16(b,q+2),file:u16(b,q+6),entry:u16(b,q+8),action:u16(b,q+10),a:s16(b,q+12),b:s16(b,q+14)});}
    p.loop=!!(p.flags&1);out.push(p);}
  return out;}

function world(L){if(!L||L.length<12)throw new Error('A world file has too few parts: this copy of the game looks damaged.');
  const d=L[0];need(d,64,'A world file');if(tag(d,4,8)!=='GRP2WLD2')throw new Error('This is not one of the game\'s world files.');const at=i=>u32(d,12+8*i),len=i=>u32(d,16+8*i),part=i=>d.subarray(at(i),at(i)+len(i));
  const st=part(0),tiles=hlib(L[1]);need(tiles[0],780,'A palette');
  const sets=[];for(let s=0;s<4;s++)sets.push({pics:L[2+2*s].length>=16?hlib(L[2+2*s]):[],anims:L[3+2*s].length>=4?anims(L[3+2*s]):[]});
  /* the map runs to the end of its rows whatever the stored length says (two worlds store another) */
  return {start:{file:u16(st,0),entry:u16(st,2)},map:map(d.subarray(at(1))),walkA:walk(d.subarray(at(2))),walkB:walk(d.subarray(at(3))),
    shade:part(4),remap:part(5),palette:tiles[0].slice(12,780),tiles,sets,objects:objects(L[10]),paths:paths(L[11])};}

function sound(b){need(b,24,'A sound');const rate=s32(b,4);return {rate:rate>0?rate:11025,pcm:b.subarray(24)};}

/* the game keeps a name and a list before each font's own record; its curly brackets are letters 210 and 211 */
function font(b){const n=b[0],k=u16(b,1+n);return Mac.read(b,{at:1+n+2*k,swap:{123:210,125:211}});}
const pbm=Iff.pbm,packBits=Iff.packBits,unpackBits=Iff.unpackBits;

const api={u16,s16,u32,s32,dv,lib,hlib,picture,upright,anims,walk,map,objects,paths,world,font,pbm,sound,packBits,unpackBits,SIZE};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.EntoFormats=api;
})(typeof window!=='undefined'?window:globalThis);
