/* Rabblings Engine: Red Baron 3D (Dynamix, 1997/98), reading the player's own files. Our own code, written from the files.
   Nothing of the game is stored with the engine: every byte here comes from the player's copy, in the page.

     RabRB.vol(bytes)               -> {names(), has(name), get(name) -> Uint8Array}   a VOL archive (rb.vol, 3dpatch.vol ...)
                                       names any case; entries packed with type 3 (LZH) are unpacked when asked for
     RabRB.lzh(src, outLen)          -> Uint8Array   the LZHUF compression of Okumura and Yoshizaki, as Dynamix used it
                                       (it lives in dynamix/files.js, RabDyn, with the other Dynamix games' packing)
     RabRB.layers(vols)              -> the same three calls over several archives, the later ones winning (3dpatch over rb)
     RabRB.loose(map)                the loose files that replace archived ones (Map of lower-case name -> bytes), or null:
                                       as the program does, a loose file of an archived file's name is read in its place,
                                       from every archive opened (rb, lowres, 3dpatch, rbshell). A mod's files arrive so.
     RabRB.volHead(bytes) -> n       how many bytes from the start of an archive hold its index (read only those for names)
     RabRB.volNames(bytes)           -> [names]   the names in an archive's index, from those first bytes alone
     RabRB.palette(bytes)            -> Uint8Array(1024) RGBA   a PPAL palette (.pal) or a RIFF PAL
     RabRB.bitmap(bytes)             -> {w, h, px: Uint8Array of palette indexes}   a PBMP picture or a Windows 8-bit BMP
     RabRB.materials(bytes)          -> [{kind: 'colour'|'bitmap'|'none', index (palette) or rgb, file, flags}]   a .dml material list
     RabRB.shape(bytes)              -> {radius, centre, meshes: [...], nodes: [...]}   a 3Space 2.5 shape (.dts)
     RabRB.planeNames(bytes)         -> ['Fokker E.III', ...]   pnames.dat
     RabRB.PARTS                     -> the paint parts a plane's picture names stand for (from the game's own table)

   File layouts, as read from the files (see redbaron/FORMATS.md):
   VOL   'VOL ' u32, then blocks of [tag(4) u32 size|0x80000000]: 'volh', 'vols' (u32 used length, names), 'voli' (14-byte
         entries: u32 name offset, u32 offset, u32 size unpacked, u8 packing, u8 1). Each file is a 'VBLK' block; its size
         is the packed size.
   DTS   objects of [u16 type, u16 version 20, u32 size, body]. 101 shape and 71 group: 1, -1, 0, a bounding sphere
         (radius, x, y, z), a count, that many objects, then a draw order. 81 part: -1, 0, sphere, count, objects, order.
         43 mesh: 1, -1, 0, sphere, vertex count, texture point count, face count; vertices of position and normal
         (6 floats); texture points (2 floats); faces of 12 u32: four vertex indexes (a triangle repeats its last),
         four texture point indexes, the vertex that carries the face's normal, the material, the plane's distance, flags.
         120 point: -1, 0, 0, x, y, z. x is across, y forward, z up. */
(function(root){
'use strict';
const D=root.RabDyn||require('../dynamix/files.js');   /* the packing, and the byte readers, shared by the Dynamix games */
const {U32,I32,U16,tag,F32,asBytes,lzh}=D;

/* ---------- VOL ---------- */
let LOOSE=null;
function loose(map){LOOSE=map&&map.size?map:null;return LOOSE?LOOSE.size:0;}
function volHead(bytes){const b=asBytes(bytes);if(b.length<8||tag(b,0)!=='VOL ')throw new Error('This is not a Red Baron archive (it does not begin with VOL).');return 8+(U32(b,4)&0x7fffffff);}
function volNames(bytes){const b=asBytes(bytes);if(tag(b,0)!=='VOL ')throw new Error('This is not a Red Baron archive (it does not begin with VOL).');
  let p=8,names=null;const out=[];
  while(p+8<=b.length){const t=tag(b,p),sz=U32(b,p+4)&0x7fffffff;
    if(t==='vols'){const used=U32(b,p+8);names=b.subarray(p+12,p+12+used);}
    else if(t==='voli'){if(!names)break;for(let q=p+8;q+14<=Math.min(b.length,p+8+sz);q+=14){const no=U32(b,q),off=U32(b,q+4),size=U32(b,q+8);if(no>=names.length||!off&&!size)continue;
        let e=no;while(e<names.length&&names[e])e++;out.push(String.fromCharCode(...names.subarray(no,e)).toLowerCase());}break;}
    else if(t!=='volh')break;
    p+=8+sz;}
  return out;}
function vol(bytes){const b=asBytes(bytes);if(tag(b,0)!=='VOL ')throw new Error('This is not a Red Baron archive (it does not begin with VOL).');
  let p=8,names=null;const E=new Map();
  while(p+8<=b.length){const t=tag(b,p),sz=U32(b,p+4)&0x7fffffff;
    if(t==='vols'){const used=U32(b,p+8);names=b.subarray(p+12,p+12+used);}
    else if(t==='voli'){if(!names)throw new Error('The archive has its index before its names.');
      for(let q=p+8;q+14<=p+8+sz;q+=14){const no=U32(b,q),off=U32(b,q+4),size=U32(b,q+8),comp=b[q+12];if(no>=names.length||!off&&!size)continue;
        let e=no;while(e<names.length&&names[e])e++;const name=String.fromCharCode(...names.subarray(no,e)).toLowerCase();
        if(off+8>b.length||tag(b,off)!=='VBLK')continue;E.set(name,{off:off+8,packed:U32(b,off+4)&0x7fffffff,size,comp});}
      break;}
    else if(t!=='volh')break;
    p+=8+sz;}
  const cache=new Map();
  return {names:()=>[...E.keys()],has:n=>E.has(String(n).toLowerCase()),
    get(n){n=String(n).toLowerCase();const e=E.get(n);if(!e)return null;if(LOOSE&&LOOSE.has(n))return LOOSE.get(n);if(cache.has(n))return cache.get(n);
      let out;if(e.comp===0)out=b.subarray(e.off,e.off+e.size);else if(e.comp===3)out=lzh(b.subarray(e.off,e.off+e.packed),e.size);else throw new Error(n+' is packed in a way this reader does not know ('+e.comp+').');   /* Dynamix's packing numbers (RabDyn.unpack): only none and LZHUF are in Red Baron 3D's archives */
      if(out.length<50000)cache.set(n,out);return out;},
    info:n=>E.get(String(n).toLowerCase())||null};}
function layers(list){list=list.filter(Boolean);const find=n=>{for(let i=list.length-1;i>=0;i--)if(list[i].has(n))return list[i];return null;};
  return {names:()=>[...new Set(list.flatMap(v=>v.names()))],has:n=>!!find(n),get:n=>{const v=find(n);return v?v.get(n):null;}};}

/* ---------- pictures and palettes ---------- */
function palette(bytes){const b=asBytes(bytes),out=new Uint8Array(1024);let data=null;
  if(tag(b,0)==='PPAL'){let p=8;while(p+8<=b.length){const t=tag(b,p),s=U32(b,p+4);if(t==='data'){data=b.subarray(p+8,p+8+1024);break;}p+=8+s;}}
  else if(tag(b,0)==='RIFF'&&tag(b,8)==='PAL '){data=b.subarray(24,24+1024);}
  if(!data||data.length<1024)throw new Error('This palette could not be read.');
  for(let i=0;i<256;i++){out[i*4]=data[i*4];out[i*4+1]=data[i*4+1];out[i*4+2]=data[i*4+2];out[i*4+3]=255;}return out;}
function bitmap(bytes){const b=asBytes(bytes);
  /* PBMP: 'head' (version, width, height, bit depth, attributes), 'data' rows kept to four-byte widths, then smaller copies */
  if(tag(b,0)==='PBMP'){let p=8,w=0,h=0,data=null;while(p+8<=b.length){const t=tag(b,p),s=U32(b,p+4);if(t==='head'){w=U32(b,p+12);h=U32(b,p+16);}else if(t==='data'&&!data)data=b.subarray(p+8,p+8+s);p+=8+s;}
    const stride=(w+3)&~3;if(!data||data.length<stride*(h-1)+w)throw new Error('This picture could not be read.');
    let px=data;if(stride!==w){px=new Uint8Array(w*h);for(let y=0;y<h;y++)px.set(data.subarray(y*stride,y*stride+w),y*w);}else px=data.subarray(0,w*h);return {w,h,px};}
  if(b[0]===66&&b[1]===77){const off=U32(b,10),w=I32(b,18),hh=I32(b,22),h=Math.abs(hh),bits=U16(b,28),stride=(w+3)&~3;
    if(bits===24||bits===32){/* a mod's true-colour picture (PLas has one): its colours as they are, in rgba; px all 1, so nothing in it is see-through */
      const B=bits/8,st=(w*B+3)&~3,rgba=new Uint8Array(w*h*4);for(let y=0;y<h;y++){const src=off+(hh>0?h-1-y:y)*st;for(let x=0;x<w;x++){const i=src+x*B,o=(y*w+x)*4;rgba[o]=b[i+2];rgba[o+1]=b[i+1];rgba[o+2]=b[i];rgba[o+3]=255;}}
      return {w,h,px:new Uint8Array(w*h).fill(1),rgba};}
    if(bits!==8)throw new Error('Only 8-, 24- and 32-bit pictures are read here.');
    const px=new Uint8Array(w*h);for(let y=0;y<h;y++){const src=off+(hh>0?h-1-y:y)*stride;px.set(b.subarray(src,src+w),y*w);}
    const pal=new Uint8Array(1024);for(let i=0;i<256;i++){pal[i*4]=b[54+i*4+2];pal[i*4+1]=b[54+i*4+1];pal[i*4+2]=b[54+i*4];pal[i*4+3]=255;}return {w,h,px,pal};}
  throw new Error('This picture is in a form this reader does not know.');}

/* ---------- material lists ---------- */
function materials(bytes){const b=asBytes(bytes);if(U16(b,0)!==30||U16(b,2)!==20)throw new Error('This material list could not be read.');
  const n=U32(b,8),out=[];let p=16;
  /* each record is [31, 20, size] and that many bytes, kept to two-byte alignment: u32 kind (1 a palette colour, 2 a colour
     of its own, 3 bitmap), u32, u32 flags, then for 1 a u32 palette index at 16, for 2 red, green, blue at 20 to 22; for 3
     three u32, u32 index, u32 name length, the name. Every plane's struts, booms, wires and fittings are of kind 1 */
  for(let i=0;i<n&&p+8<=b.length;i++){if(U16(b,p)!==31||U16(b,p+2)!==20)break;const s=U32(b,p+4),q=p+8,kind=U32(b,q);let m={kind:'none'};
    if(kind===1&&s>=20)m={kind:'colour',index:b[q+16],rgb:null,flags:U32(b,q+8)};
    else if(kind===2&&s>=23)m={kind:'colour',index:null,rgb:[b[q+20],b[q+21],b[q+22]],flags:U32(b,q+8)};
    else if(kind===3){const nl=Math.min(U32(b,q+28),s-32);m={kind:'bitmap',file:String.fromCharCode(...b.subarray(q+32,q+32+nl)).replace(/\0[\s\S]*$/,'').toLowerCase(),flags:U32(b,q+8),index:U32(b,q+24)};}
    out.push(m);p=q+s+(s&1);}
  return out;}

/* ---------- 3Space 2.5 shapes ---------- */
function shape(bytes){const b=asBytes(bytes);if(U16(b,2)!==20||(U16(b,0)!==101&&U16(b,0)!==100))throw new Error('This shape could not be read.');
  const old=U16(b,0)===100;   /* the older form: whole numbers where the newer has floats (see below) */
  const meshes=[],points=[],sprites=[];
  const sphere=o=>old?{r:I32(b,o),x:I32(b,o+4),y:I32(b,o+8),z:I32(b,o+12)}:{r:F32(b,o),x:F32(b,o+4),y:F32(b,o+8),z:F32(b,o+12)};
  function obj(p,part,depth){const t=U16(b,p),size=U32(b,p+4),body=p+8,end=body+size;
    if(end>b.length)throw new Error('This shape could not be read.');
    /* the older mesh (40): -1, 0, a sphere, vertex, texture point and face counts, all whole numbers; vertices of position
       (units) and normal (1 is 65536), texture points (1 is 65536), faces of seven words: four u16 vertices, four u16 texture
       points, u16 the vertex whose normal is the face's, u16 material, i32 plane distance, i32 flags */
    if(t===40){const nv=U32(b,body+24),nt=U32(b,body+28),nf=U32(b,body+32);let q=body+36;if(q+nv*24+nt*8+nf*28!==end)throw new Error('A mesh in this shape is not the length it says.');
      const pos=new Float32Array(nv*3),nor=new Float32Array(nv*3),uv=new Float32Array(nt*2),FX=65536;
      for(let i=0;i<nv;i++,q+=24){pos[i*3]=I32(b,q);pos[i*3+1]=I32(b,q+4);pos[i*3+2]=I32(b,q+8);nor[i*3]=I32(b,q+12)/FX;nor[i*3+1]=I32(b,q+16)/FX;nor[i*3+2]=I32(b,q+20)/FX;}
      for(let i=0;i<nt;i++,q+=8){uv[i*2]=I32(b,q)/FX;uv[i*2+1]=I32(b,q+4)/FX;}
      const faces=[];for(let i=0;i<nf;i++,q+=28)faces.push({v:[U16(b,q),U16(b,q+2),U16(b,q+4),U16(b,q+6)],t:[U16(b,q+8),U16(b,q+10),U16(b,q+12),U16(b,q+14)],n:U16(b,q+16),mat:U16(b,q+18),d:I32(b,q+20),flags:U32(b,q+24)});
      if(faces.some(f=>f.v.some(x=>x>=nv)||nt&&f.t.some(x=>x>=nt)))throw new Error('A mesh in this shape points past its own vertices.');
      meshes.push({part,depth,sphere:sphere(body+8),pos,nor,uv,faces,old:true});return end;}
    /* the older shape (100) and group (70): -1, 0, a sphere, a count, then that many objects (and what follows them, not read) */
    if(t===100||t===70){const n=U32(b,body+24);let q=body+28;for(let i=0;i<n;i++){if(q+8>end||U16(b,q+2)!==20)break;q=obj(q,part,depth+1);}return end;}
    if(t===43){const nv=U32(b,body+28),nt=U32(b,body+32),nf=U32(b,body+36);let q=body+40;if(q+nv*24+nt*8+nf*48>end||end>b.length)throw new Error('This shape could not be read.');
      const pos=new Float32Array(nv*3),nor=new Float32Array(nv*3),uv=new Float32Array(nt*2);
      for(let i=0;i<nv;i++,q+=24){pos[i*3]=F32(b,q);pos[i*3+1]=F32(b,q+4);pos[i*3+2]=F32(b,q+8);nor[i*3]=F32(b,q+12);nor[i*3+1]=F32(b,q+16);nor[i*3+2]=F32(b,q+20);}
      for(let i=0;i<nt;i++,q+=8){uv[i*2]=F32(b,q);uv[i*2+1]=F32(b,q+4);}
      const faces=[];for(let i=0;i<nf;i++,q+=48)faces.push({v:[U32(b,q),U32(b,q+4),U32(b,q+8),U32(b,q+12)],t:[U32(b,q+16),U32(b,q+20),U32(b,q+24),U32(b,q+28)],n:U32(b,q+32),mat:U32(b,q+36),d:F32(b,q+40),flags:U32(b,q+44)});
      if(q!==end)throw new Error('A mesh in this shape is not the length it says.');
      meshes.push({part,depth,sphere:sphere(body+12),pos,nor,uv,faces});return end;}
    if(t===120){points.push({part,x:F32(b,body+12),y:F32(b,body+16),z:F32(b,body+20)});return end;}
    if(t===110){sprites.push({part,frame:U32(b,body+24),material:U32(b,body+28),size:U32(b,body+32)});return end;}   /* a flat picture facing the eye: smoke, fire, flashes */
    if(t===101||t===71||t===81){const h=t===81?28:32,n=U32(b,body+h-4);let q=body+h;const me=t===81?{sphere:sphere(body+8),index:-1}:null;
      for(let i=0;i<n;i++){if(q+8>end||U16(b,q+2)!==20)break;q=obj(q,me||part,depth+1);}
      return end;}
    return end;}
  obj(0,null,0);
  if(old)return {radius:I32(b,16),centre:[I32(b,20),I32(b,24),I32(b,28)],meshes,points,sprites,old:true};
  return {radius:F32(b,20),centre:[F32(b,24),F32(b,28),F32(b,32)],meshes,points,sprites};}

/* pnames.dat: a dated header, then 84-byte records with the name at their start; record k names shape 03 kk */
function planeNames(bytes){const b=asBytes(bytes),out=[],REC=84;let start=-1;
  for(let i=20;i<b.length-4;i++){let ok=true;for(let k=0;k<4;k++)if(b[i+k]<32||b[i+k]>126)ok=false;if(ok&&b[i-1]===0){start=i;break;}}
  if(start<0)return out;for(let p=start;p+REC<=b.length+REC-1&&p<b.length;p+=REC){let e=p;while(e<b.length&&b[e])e++;out.push(String.fromCharCode(...b.subarray(p,e)).trim());}return out;}
/* the game's dated tables (lndmrks*.dat, lo*.dat ...): 20 bytes of date and time, u16 count, u16 record size, more of the
   header, then the records from byte 100 (every one of them in both VOLs is exactly 100 + count x size long) */
function table(bytes){const b=asBytes(bytes),n=U16(b,20),size=U16(b,22),out=[];for(let r=0;r<n&&100+(r+1)*size<=b.length;r++)out.push(b.subarray(100+r*size,100+(r+1)*size));return out;}
/* lndmrks0.dat to lndmrks4.dat, one for each map, records of 63 bytes: u32 id, u8, kind, layout, side (0 German, 1 Allied),
   float latitude, float longitude, float ground height (feet), float, the name. The kinds by the game's own words for them
   (mission.dat 200 to 208): 0 aerodrome (its id is its number in aerostr.dat, the one SQUADRON.DAT names), 1 city,
   2 supply dump, 3 rail yard, 4 bridge, 5 factory, 6 regiment, 7 town, 8 village. A landmark of kind KK and layout NN is set
   out by lo02 KK NN.dat. */
const LANDMARK=['aerodrome','city','supply dump','railyard','bridge','factory','regiment','town','village'];
function landmarks(bytes){return table(bytes).map(r=>({id:U32(r,0),kind:LANDMARK[r[4]]||'?',kindNo:r[4],layout:r[5],side:r[6]?'allied':'german',lat:F32(r,7),lon:F32(r,11),a:F32(r,15),heading:F32(r,19),name:String.fromCharCode(...r.subarray(23,r.indexOf(0,23)<0?r.length:r.indexOf(0,23))).trim()}));}
/* aerolane.dat: where planes land and park at an aerodrome, a record of 200 bytes for each aerodrome layout (the landmark's
   layout number): the heading planes land on (degrees), twelve places to touch down (x, y feet), the heading they take off
   on, twelve places to stand before it; each plane has the place of its seat in its flight. All are about the field's
   middle and turned with it (the landmark's heading, clockwise). A layout no aerodrome has is all zeros: null */
function lanes(bytes){const spots=(r,o)=>Array.from({length:12},(_,i)=>[F32(r,o+i*8),F32(r,o+4+i*8)]);
  return table(bytes).map(r=>{if(r.length<200)return null;const a=spots(r,4),b=spots(r,104);return a.concat(b).every(p=>!p[0]&&!p[1])?null:{land:{heading:F32(r,0),spots:a},stand:{heading:F32(r,100),spots:b}};});}
/* lo01xx00.dat and lo02xxyy.dat: a layout of ground objects about a landmark, records of 20 bytes: the shape's class and
   number (u8 each: shape cc nn 80 00.dts, and the object cc x 100 + nn in entystrs.dat), u8, then x, y, z (feet) and the
   heading in degrees as floats at 3, 7, 11 and 15, and a last byte */
function layout(bytes){return table(bytes).filter(r=>r.length>=19).map(r=>({cls:r[0],no:r[1],x:F32(r,3),y:F32(r,7),z:F32(r,11),heading:F32(r,15)}));}
const PARTS={fus:0,uwt:1,uwb:2,mwt:3,mwb:4,lwt:5,lwb:6,rud:7,wel:8,elt:9,elb:10};

/* the program's own dialog words (Baron.exe's resources, type 5, by number): the sentences in a dialog, in its order (the
   End Flight boxes 148 to 150 say why the flight may end); none when the program is not among the files */
function dialogWords(bytes,id){try{const b=asBytes(bytes),v=new DataView(b.buffer,b.byteOffset,b.byteLength),U=o=>v.getUint32(o,true),H=o=>v.getUint16(o,true);
  const pe=U(0x3c);if(U(pe)!==0x4550)return [];const ns=H(pe+6),opt=pe+24,so=opt+H(pe+20),rva=U(opt+(H(opt)===0x20b?112:96)+16);
  let sec=null;for(let i=0;i<ns;i++){const o=so+40*i,va=U(o+12),sz=Math.max(U(o+8),U(o+16));if(rva>=va&&rva<va+sz){sec={va,raw:U(o+20)};break;}}if(!sec)return [];
  const at=r=>r-sec.va+sec.raw,base=at(rva),dir=(o,want)=>{const n=H(o+12)+H(o+14);for(let i=0;i<n;i++){const e=o+16+8*i,nm=U(e),off=U(e+4);if(want==null||(!(nm&0x80000000)&&nm===want))return off;}return null;};
  let d=dir(base,5);if(d==null)return [];d=dir(base+(d&0x7fffffff),id);if(d==null)return [];d=dir(base+(d&0x7fffffff),null);if(d==null)return [];
  const de=base+d,o=at(U(de)),n=U(de+4),out=[];let cur='';
  for(let i=o;i+1<o+n;i+=2){const c=H(i);if(c>=32&&c<127)cur+=String.fromCharCode(c);else{if(cur.length>3&&/ /.test(cur)&&/[.?!]$/.test(cur))out.push(cur);cur='';}}
  return out;}catch(e){return [];}}
const api={dialogWords,vol,loose,volHead,volNames,lzh,layers,palette,bitmap,materials,shape,planeNames,landmarks,lanes,layout,table,PARTS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRB=api;
})(typeof window!=='undefined'?window:globalThis);
