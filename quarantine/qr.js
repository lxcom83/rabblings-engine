/* Quarantine (Imagexcel / GameTek, 1994) in the Rabblings engine: reading the game's own files. Our own code.
   Format notes are in FORMATS.md. The player brings their own copy of the CD; nothing of the game is kept here. */
(function(root){
const u16=(b,o)=>b[o]|b[o+1]<<8,i16=(b,o)=>{const v=u16(b,o);return v>32767?v-65536:v;},s8=v=>v>127?v-256:v,u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0;

/* ---------- the CD image ----------
   A Nero image (.nrg, "NER5" at the end): a table of tracks. Track 1 is the data (2048-byte sectors, the ISO 9660 disc
   starts 150 sectors in); the rest are CD audio (2352-byte sectors, 16-bit little-endian stereo at 44100 a second). */
async function openNrg(blob){const read=async(o,n)=>new Uint8Array(await blob.slice(o,o+n).arrayBuffer());
  const tail=await read(blob.size-12,12);const be64=(b,o)=>Number(BigInt.asUintN(64,(BigInt(u32be(b,o))<<32n)|BigInt(u32be(b,o+4))));
  function u32be(b,o){return (b[o]<<24|b[o+1]<<16|b[o+2]<<8|b[o+3])>>>0;}
  if(String.fromCharCode(...tail.subarray(0,4))!=='NER5')throw new Error('not a Nero CD image');
  let o=be64(tail,4);const tracks=[];
  for(;;){const h=await read(o,8),tag=String.fromCharCode(...h.subarray(0,4)),n=u32be(h,4);if(tag==='END!'||!n&&tag!=='SINF'&&tag!=='MTYP')break;
    if(tag==='DAOX'){const d=await read(o+8,n);const first=d[20],last=d[21];let p=22;
      for(let t=first;t<=last;t++){const ss=d[p+12]<<8|d[p+13];tracks.push({n:t,sector:ss,mode:d[p+14],start:be64(d,p+18),index1:be64(d,p+26),end:be64(d,p+34)});p+=42;}}
    o+=8+n;if(tag==='END!')break;}
  return {tracks,data:()=>{const t=tracks.find(x=>x.sector===2048);return t?blob.slice(t.index1,t.end):null;},
    audio:n=>{const t=tracks.find(x=>x.n===n&&x.sector===2352);return t?blob.slice(t.index1,t.end):null;}};}

/* ---------- pictures ----------
   SPR: a count byte, then width and height bytes for each picture, then the pictures' bytes one after another.
   Wall pictures (64 x 64) are stored column by column. */
/* SPR: a count, then (width, height) bytes for each, then the pixels. The dashboard and screen pieces are kept in
   VGA's four planes (every fourth column together, one plane after another); the world's sprites are kept row by row. */
const PLANAR=/^(ASKFONT|BFONT4|FONT2|BODA\d+|CABFONT|COPYFONT|CWICON\d|INAMES|MAPICONS|MONI\d+|OPTIONC|OW\d+|PACK\d+|RADAR2|RICONS|SAVEFONT|UZISPR2|WAYP2|WHEELSPR|WRADAR\d+)$/i;
function unplane(w,h,raw){const q=w>>2,out=new Uint8Array(w*h);for(let p=0;p<4;p++)for(let y=0;y<h;y++)for(let x=0;x<q;x++)out[y*w+x*4+p]=raw[p*q*h+y*q+x];return out;}
function readSpr(b,name){const n=b[0],out=[],planar=name&&PLANAR.test(name);let o=1+2*n;
  for(let i=0;i<n;i++){const w=b[1+2*i],h=b[2+2*i],raw=b.subarray(o,o+w*h);out.push({w,h,px:planar&&w%4===0?unplane(w,h,raw):raw});o+=w*h;}return out;}
/* IMG: a GIF picture whose first six bytes say IMAGEX instead of GIF87a. Our own small GIF reader: palette and colour
   numbers, so pictures can be drawn in the game's colours. */
function readImg(b){let o=6;const W=u16(b,o),H=u16(b,o+2),f=b[o+4];o+=7;let pal=null;
  if(f&0x80){const n=3<<((f&7)+1);pal=b.slice(o,o+n);o+=n;}
  const px=new Uint8Array(W*H);
  while(o<b.length){const c=b[o++];if(c===0x3b)break;if(c===0x21){o++;while(b[o]){o+=b[o]+1;}o++;continue;}
    if(c!==0x2c)break;const x0=u16(b,o),y0=u16(b,o+2),w=u16(b,o+4),h=u16(b,o+6),lf=b[o+8];o+=9;
    if(lf&0x80){const n=3<<((lf&7)+1);pal=b.slice(o,o+n);o+=n;}const inter=lf&0x40;
    const mcs=b[o++];const data=[];while(b[o]){data.push(b.subarray(o+1,o+1+b[o]));o+=b[o]+1;}o++;
    const all=new Uint8Array(data.reduce((a,d)=>a+d.length,0));{let p=0;for(const d of data){all.set(d,p);p+=d.length;}}
    const idx=lzw(all,mcs,w*h);const rows=[];if(inter){for(const [s,st] of [[0,8],[4,8],[2,4],[1,2]])for(let y=s;y<h;y+=st)rows.push(y);}else for(let y=0;y<h;y++)rows.push(y);
    for(let r=0;r<h;r++){const y=rows[r];px.set(idx.subarray(r*w,r*w+w),(y0+y)*W+x0);}}
  return {w:W,h:H,px,pal};}
function lzw(d,mcs,n){const out=new Uint8Array(n),clear=1<<mcs,eoi=clear+1,pre=new Int16Array(4096),suf=new Uint8Array(4096),stk=new Uint8Array(4097);
  for(let i=0;i<clear;i++){pre[i]=-1;suf[i]=i;}
  let size=mcs+1,next=eoi+1,prev=-1,bit=0,p=0;const nbits=d.length*8;
  const first=c=>{while(pre[c]>=0)c=pre[c];return suf[c];};
  while(p<n&&bit+size<=nbits){let code=0;for(let i=0;i<size;i++,bit++)code|=((d[bit>>3]>>(bit&7))&1)<<i;
    if(code===clear){size=mcs+1;next=eoi+1;prev=-1;continue;}if(code===eoi)break;
    if(prev<0){out[p++]=suf[code];prev=code;continue;}
    let c,f;if(code<next){c=code;f=first(code);}else{c=prev;f=first(prev);}
    let sp=0;for(let x=c;x>=0;x=pre[x])stk[sp++]=suf[x];while(sp&&p<n)out[p++]=stk[--sp];if(code>=next&&p<n)out[p++]=f;
    if(next<4096){pre[next]=prev;suf[next]=f;next++;if(next===(1<<size)&&size<12)size++;}
    prev=code;}
  return out;}

/* ---------- a district ----------
   MAP: u16 width, u16 height, then a u16 for each square: bits 0-6 the block, bits 8-9 its quarter turns, the rest
   (bits 10-15) still being read.
   BLK (from the program's loader): u16 1, u16 128, then 128 entries of four u16 (floors, walls, style entries x 4,
   objects); then for each block in turn:
     floors: 18 bytes each: flag, floor picture, the picture's quarter turns, height (signed, x 4 + 20; smaller is higher),
             corner count (4), 0, then four corners of (x, y, 1) in 32-unit steps (a square is 512 across)
     walls:  18 bytes each: segment count, a copy of it, i16 step x, step y, height, start x, start y, foot height,
             i16 kind (below 0: each segment has its own style), then two bytes
     styles: four groups of entries (set, picture): set 0 is the floor sheet, 1-15 the district's wall sheets; floors use the
             first entries in order, then each wall one (or one per segment); then three more copies the loader skips
     objects: 12 bytes each: i16 x, y, height, sheet, picture, size */
function readMap(b){const w=u16(b,0),h=u16(b,2),t=new Uint16Array(w*h);for(let i=0;i<w*h;i++)t[i]=u16(b,4+2*i);return {w,h,t};}
function readBlk(b){if(u16(b,0)!==1)throw new Error('not a block file');const n=u16(b,2),E=[];for(let i=0;i<n;i++)E.push([u16(b,4+8*i),u16(b,6+8*i),u16(b,8+8*i),u16(b,10+8*i)]);
  let o=4+8*n;const out=[];
  for(const [a,nb,c,d] of E){const P=[],Wl=[],S=[],O=[];
    for(let i=0;i<a;i++){const v=[];for(let j=0;j<4;j++)v.push([b[o+6+3*j]*32,b[o+7+3*j]*32]);P.push({flag:b[o],tex:b[o+1],turn:b[o+2],z:s8(b[o+3])*4+20,v});o+=18;}
    for(let i=0;i<nb;i++){Wl.push({n:s8(b[o]),dx:i16(b,o+2),dy:i16(b,o+4),h:i16(b,o+6),x:i16(b,o+8),y:i16(b,o+10),z:i16(b,o+12),kind:i16(b,o+14),b16:b[o+16],b17:b[o+17]});o+=18;}
    for(let i=0;i<c/4;i++)S.push([b[o+2*i],b[o+2*i+1]]);o+=2*c;
    for(let i=0;i<d;i++){O.push({x:i16(b,o),y:i16(b,o+2),z:i16(b,o+4),sheet:i16(b,o+6),pic:i16(b,o+8),size:i16(b,o+10)});o+=12;}
    out.push({P,W:Wl,S,O,groups:4});}
  return out;}
/* the style a floor or wall uses, in a style group (0-3) */
function styles(B){const n=B.S.length/4;let k=B.P.length;const wall=[];for(const w of B.W){wall.push(k);k+=w.kind<0?Math.abs(w.n):1;}return {n,wall};}

/* the districts (names and order of play from the program: Old Kemo, Downtown Core, The Parklands, The Projects,
   The Wharf, The Underground): file name prefix, and their wall sheets, objects and floor and sky pictures (from the program's lists) */
const CITIES=[
 {id:'city',name:'Downtown Core',map:'CITY',walls:n=>'WALL'+n,objects:['OBJECTS'],floor:'FLOOR',sky:'SKY',no:0},
 {id:'kcity',name:'Old Kemo',map:'KCITY',walls:n=>'KWALL'+n,objects:['KOBJECTS'],floor:'KFLOOR',sky:'KSKY',no:1},
 {id:'pcity',name:'The Parklands',map:'PCITY',walls:n=>n<=6?'PWALL'+n:'POBJECT'+(n-6),objects:['POBJECT9'],floor:'PFLOOR',sky:'PSKY',no:2},
 {id:'jcity',name:'The Projects',map:'JCITY',walls:n=>'JWALL'+n,objects:['JOBJECTS'],floor:'JFLOOR',sky:'JSKY',no:3},
 {id:'wcity',name:'The Wharf',map:'WCITY',walls:n=>'WWALL'+n,objects:['WOBJECTS'],floor:'WFLOOR',sky:'WSKY',no:4},
 {id:'scity',name:'The Underground',map:'SCITY',walls:n=>'SWALL'+n,objects:['SOBJECTS'],floor:'SFLOOR',sky:'SKY',no:5}];

const api={openNrg,readSpr,unplane,PLANAR,readImg,readMap,readBlk,styles,CITIES,u16,i16};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.QR=api;
})(typeof window!=='undefined'?window:globalThis);
