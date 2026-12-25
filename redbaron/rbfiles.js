/* Rabblings Engine: Red Baron 3D (Dynamix, 1997/98), reading the player's own files. Our own code, written from the files.
   Nothing of the game is stored with the engine: every byte here comes from the player's copy, in the page.

     RabRB.vol(bytes)               -> {names(), has(name), get(name) -> Uint8Array}   a VOL archive (rb.vol, 3dpatch.vol ...)
                                       names any case; entries packed with type 3 (LZH) are unpacked when asked for
     RabRB.lzh(src, outLen)          -> Uint8Array   the LZHUF compression of Okumura and Yoshizaki, as Dynamix used it
     RabRB.layers(vols)              -> the same three calls over several archives, the later ones winning (3dpatch over rb)
     RabRB.palette(bytes)            -> Uint8Array(1024) RGBA   a PPAL palette (.pal) or a RIFF PAL
     RabRB.bitmap(bytes)             -> {w, h, px: Uint8Array of palette indexes}   a PBMP picture or a Windows 8-bit BMP
     RabRB.materials(bytes)          -> [{kind: 'colour'|'bitmap'|'none', index, rgb, file, flags}]   a .dml material list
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
const U32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0,I32=(b,o)=>b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24,U16=(b,o)=>b[o]|b[o+1]<<8;
const tag=(b,o)=>String.fromCharCode(b[o],b[o+1],b[o+2],b[o+3]);
const F32=(()=>{const f=new Float32Array(1),u=new Uint8Array(f.buffer);return (b,o)=>{u[0]=b[o];u[1]=b[o+1];u[2]=b[o+2];u[3]=b[o+3];return f[0];};})();
const asBytes=x=>x instanceof Uint8Array?x:new Uint8Array(x.buffer?x.buffer:x,x.byteOffset||0,x.byteLength);

/* ---------- LZHUF: 4096-byte window, matches of 3 to 60, adaptive Huffman ---------- */
const N=4096,F=60,TH=2,NC=256-TH+F,T=NC*2-1,R=T-1,MAXF=0x8000;
const DCODE=new Uint8Array(256),DLEN=new Uint8Array(256);
(()=>{let i=0;const put=(v,n,l)=>{for(let k=0;k<n;k++){DCODE[i]=v;DLEN[i++]=l;}};put(0,32,3);for(let v=1;v<=3;v++)put(v,16,4);for(let v=4;v<=11;v++)put(v,8,5);for(let v=12;v<=23;v++)put(v,4,6);for(let v=24;v<=47;v++)put(v,2,7);for(let v=48;v<=63;v++)put(v,1,8);})();
function lzh(src,outLen){src=asBytes(src);const out=new Uint8Array(outLen),freq=new Uint32Array(T+1),prnt=new Int32Array(T+NC),son=new Int32Array(T),text=new Uint8Array(N+F-1);
  let sp=0,buf=0,len=0;
  const fill=()=>{while(len<=8){buf=(buf|(sp<src.length?src[sp++]:0)<<(8-len))&0xffff;len+=8;}};
  const bit=()=>{fill();const i=buf;buf=(buf<<1)&0xffff;len--;return (i>>15)&1;};
  const byte=()=>{fill();const i=buf;buf=(buf<<8)&0xffff;len-=8;return (i>>8)&0xff;};
  for(let i=0;i<NC;i++){freq[i]=1;son[i]=i+T;prnt[i+T]=i;}
  for(let i=0,j=NC;j<=R;i+=2,j++){freq[j]=freq[i]+freq[i+1];son[j]=i;prnt[i]=prnt[i+1]=j;}freq[T]=0xffff;prnt[R]=0;
  const reconst=()=>{let j=0;for(let i=0;i<T;i++)if(son[i]>=T){freq[j]=(freq[i]+1)>>1;son[j]=son[i];j++;}
    for(let i=0,j=NC;j<T;i+=2,j++){const f=freq[j]=freq[i]+freq[i+1];let k=j-1;while(f<freq[k])k--;k++;freq.copyWithin(k+1,k,j);freq[k]=f;son.copyWithin(k+1,k,j);son[k]=i;}
    for(let i=0;i<T;i++){const k=son[i];if(k>=T)prnt[k]=i;else prnt[k]=prnt[k+1]=i;}};
  const update=c=>{if(freq[R]===MAXF)reconst();c=prnt[c+T];
    do{const k=++freq[c];let l=c+1;if(k>freq[l]){while(k>freq[++l]);l--;freq[c]=freq[l];freq[l]=k;const i=son[c];prnt[i]=l;if(i<T)prnt[i+1]=l;const j=son[l];son[l]=i;prnt[j]=c;if(j<T)prnt[j+1]=c;son[c]=j;c=l;}}while((c=prnt[c])!==0);};
  const dchar=()=>{let c=son[R];while(c<T){c+=bit();c=son[c];}c-=T;update(c);return c;};
  const dpos=()=>{let i=byte();const c=DCODE[i]<<6;let j=DLEN[i]-2;while(j--)i=(i<<1)+bit();return c|(i&0x3f);};
  text.fill(32,0,N-F);let r=N-F,n=0;
  while(n<outLen){const c=dchar();if(c<256){out[n++]=c;text[r++]=c;r&=N-1;}else{const i=(r-dpos()-1)&(N-1),j=c-255+TH;for(let k=0;k<j&&n<outLen;k++){const x=text[(i+k)&(N-1)];out[n++]=x;text[r++]=x;r&=N-1;}}}
  out.used=sp;return out;}

/* ---------- VOL ---------- */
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
    get(n){n=String(n).toLowerCase();const e=E.get(n);if(!e)return null;if(cache.has(n))return cache.get(n);
      let out;if(e.comp===0)out=b.subarray(e.off,e.off+e.size);else if(e.comp===3)out=lzh(b.subarray(e.off,e.off+e.packed),e.size);else throw new Error(n+' is packed in a way this reader does not know ('+e.comp+').');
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
  if(b[0]===66&&b[1]===77){const off=U32(b,10),w=I32(b,18),hh=I32(b,22),h=Math.abs(hh),bits=U16(b,28),stride=(w+3)&~3;if(bits!==8)throw new Error('Only 8-bit pictures are read here.');
    const px=new Uint8Array(w*h);for(let y=0;y<h;y++){const src=off+(hh>0?h-1-y:y)*stride;px.set(b.subarray(src,src+w),y*w);}
    const pal=new Uint8Array(1024);for(let i=0;i<256;i++){pal[i*4]=b[54+i*4+2];pal[i*4+1]=b[54+i*4+1];pal[i*4+2]=b[54+i*4];pal[i*4+3]=255;}return {w,h,px,pal};}
  throw new Error('This picture is in a form this reader does not know.');}

/* ---------- material lists ---------- */
function materials(bytes){const b=asBytes(bytes);if(U16(b,0)!==30||U16(b,2)!==20)throw new Error('This material list could not be read.');
  const n=U32(b,8),out=[];let p=16;
  /* each record is [31, 20, size] and that many bytes, kept to two-byte alignment: u32 kind (2 colour, 3 bitmap), u32,
     u32 flags, three u32, u32 index, u32 name length, the name */
  for(let i=0;i<n&&p+8<=b.length;i++){if(U16(b,p)!==31||U16(b,p+2)!==20)break;const s=U32(b,p+4),q=p+8,kind=U32(b,q);let m={kind:'none'};
    if(kind===2)m={kind:'colour',index:b[q+4],rgb:[b[q+4],b[q+5],b[q+6]],flags:b[q+7]};
    else if(kind===3){const nl=Math.min(U32(b,q+28),s-32);m={kind:'bitmap',file:String.fromCharCode(...b.subarray(q+32,q+32+nl)).replace(/\0[\s\S]*$/,'').toLowerCase(),flags:U32(b,q+8),index:U32(b,q+24)};}
    out.push(m);p=q+s+(s&1);}
  return out;}

/* ---------- 3Space 2.5 shapes ---------- */
function shape(bytes){const b=asBytes(bytes);if(U16(b,2)!==20||(U16(b,0)!==101&&U16(b,0)!==100))throw new Error('This shape could not be read.');
  if(U16(b,0)===100)return {old:true,meshes:[],nodes:[]};
  const meshes=[],points=[],sprites=[];
  const sphere=o=>({r:F32(b,o),x:F32(b,o+4),y:F32(b,o+8),z:F32(b,o+12)});
  function obj(p,part,depth){const t=U16(b,p),size=U32(b,p+4),body=p+8,end=body+size;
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
    return end;}   /* 110 and the older 40 and 70 are not drawn yet */
  obj(0,null,0);
  return {radius:F32(b,20),centre:[F32(b,24),F32(b,28),F32(b,32)],meshes,points,sprites};}

/* pnames.dat: a dated header, then 84-byte records with the name at their start; record k names shape 03 kk */
function planeNames(bytes){const b=asBytes(bytes),out=[],REC=84;let start=-1;
  for(let i=20;i<b.length-4;i++){let ok=true;for(let k=0;k<4;k++)if(b[i+k]<32||b[i+k]>126)ok=false;if(ok&&b[i-1]===0){start=i;break;}}
  if(start<0)return out;for(let p=start;p+REC<=b.length+REC-1&&p<b.length;p+=REC){let e=p;while(e<b.length&&b[e])e++;out.push(String.fromCharCode(...b.subarray(p,e)).trim());}return out;}
/* the game's dated tables (lndmrks*.dat, lo*.dat ...): 20 bytes of date and time, u16 count, u16 record size, then the
   records from byte 99 */
function table(bytes){const b=asBytes(bytes),n=U16(b,20),size=U16(b,22),out=[];for(let r=0;r<n&&99+(r+1)*size<=b.length;r++)out.push(b.subarray(99+r*size,99+(r+1)*size));return out;}
/* lndmrks0.dat to lndmrks4.dat, one for each map: kind (0 town, 1 city, 2 aerodrome, 3 rail yard, 4 bridge, 5 factory,
   7 and 8 villages), its layout, its side (0 German, 1 Allied), latitude, longitude, two more numbers, the name */
const LANDMARK=['town','city','aerodrome','railyard','bridge','factory','?','village','village'];
function landmarks(bytes){return table(bytes).map(r=>({id:U32(r,0),kind:LANDMARK[r[5]]||'?',kindNo:r[5],layout:r[6],side:r[7]?'allied':'german',lat:F32(r,8),lon:F32(r,12),a:F32(r,16),b:F32(r,20),name:String.fromCharCode(...r.subarray(24,r.indexOf(0,24)<0?r.length:r.indexOf(0,24))).trim()}));}
/* lo01xx00.dat and lo02xxyy.dat: a layout of ground objects about a landmark: the shape (class and number: shape
   cc nn 80 00.dts), x, y, z (feet, our reading) and its heading in degrees */
function layout(bytes){return table(bytes).filter(r=>r.length>=20).map(r=>({cls:r[1],no:r[2],x:F32(r,4),y:F32(r,8),z:F32(r,12),heading:F32(r,16)}));}
const PARTS={fus:0,uwt:1,uwb:2,mwt:3,mwb:4,lwt:5,lwb:6,rud:7,wel:8,elt:9,elb:10};

const api={vol,lzh,layers,palette,bitmap,materials,shape,planeNames,landmarks,layout,table,PARTS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRB=api;
})(typeof window!=='undefined'?window:globalThis);
