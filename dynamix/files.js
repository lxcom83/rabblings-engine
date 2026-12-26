/* Rabblings Engine: what the Dynamix games' files have in common (Red Baron 3D, Aces Over Europe, later Aces of the Pacific).
   Our own code, written from the files. Nothing of any game is stored with the engine.

     RabDyn.unpack(kind, src, outLen) -> Uint8Array   Dynamix's packing numbers: 0 none, 1 run-length, 2 LZW, 3 LZHUF.
                                         The same numbers are used by the chunks of the DOS games (the byte before the
                                         length) and by the entries of the Windows games' VOL archives.
     RabDyn.rle(src, outLen)          -> Uint8Array   1: a count byte; with its top bit set the next byte is repeated
                                         (count less 128) times, else that many bytes follow as they are
     RabDyn.lzw(src, outLen)          -> Uint8Array   2: LZW, codes of 9 to 12 bits read low bit first, 256 starts afresh
     RabDyn.lzh(src, outLen)          -> Uint8Array   3: the LZHUF of Okumura and Yoshizaki as Dynamix used it
     RabDyn.chunks(bytes)             -> [{tag, data, group, path}]   the DOS games' tagged chunks, groups walked into:
                                         path is 'BMP/INF', 'SCR/VGA' and so on
     RabDyn.packed(chunkData)         -> Uint8Array   a packed chunk's bytes unpacked: u8 kind, u32 length, the stream
     RabDyn.U16 I16 U32 I32 F32 tag asBytes text     little-endian readers used by every game's own reader

   Layouts, as read from the files:
   Chunk   three letters and a colon, u32 size; the size's top bit marks a group whose body is more chunks.
   Packed  u8 kind, u32 unpacked length, then the stream.
   LZW     starts at 9 bits with 257 codes known (256 is "start afresh"). A code that reaches 2^bits widens the codes by
           one bit, up to 12. The writer worked in blocks of eight codes: after "start afresh" the rest of the block of
           eight codes of the width in use is skipped. Checked on every packed chunk of Aces Over Europe (319).
   LZHUF   4096-byte window filled with spaces, matches of 3 to 60, adaptive Huffman, no length at the front. */
(function(root){
'use strict';
const U32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0,I32=(b,o)=>b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24,U16=(b,o)=>b[o]|b[o+1]<<8,I16=(b,o)=>(b[o]|b[o+1]<<8)<<16>>16;
const tag=(b,o)=>String.fromCharCode(b[o],b[o+1],b[o+2],b[o+3]);
const F32=(()=>{const f=new Float32Array(1),u=new Uint8Array(f.buffer);return (b,o)=>{u[0]=b[o];u[1]=b[o+1];u[2]=b[o+2];u[3]=b[o+3];return f[0];};})();
const asBytes=x=>x instanceof Uint8Array?x:new Uint8Array(x.buffer?x.buffer:x,x.byteOffset||0,x.byteLength);
const text=(b,o,max)=>{let e=o;const end=max===undefined?b.length:Math.min(b.length,o+max);while(e<end&&b[e])e++;let s='';for(let i=o;i<e;i++)s+=String.fromCharCode(b[i]);return s;};

/* ---------- 1: run-length ---------- */
function rle(src,outLen){src=asBytes(src);const out=new Uint8Array(outLen);let p=0,o=0;
  while(o<outLen&&p<src.length){const c=src[p++];if(c&0x80){const v=src[p++];for(let k=c&0x7f;k--&&o<outLen;)out[o++]=v;}else for(let k=c;k--&&o<outLen&&p<src.length;)out[o++]=src[p++];}
  out.used=p;out.got=o;return out;}

/* ---------- 2: LZW ---------- */
const DAMAGED='This file is damaged: its packed data cannot be unpacked.';
/* the most a packed part may say it unpacks to. The largest in the games read here is half a megabyte; a damaged length
   can say four gigabytes, and room is made for all of it before a byte is read. */
const MAX_OUT=64<<20;
function lzw(src,outLen){src=asBytes(src);const out=new Uint8Array(outLen),pre=new Uint16Array(4096),suf=new Uint8Array(4096),stk=new Uint8Array(4097);
  let bp=0,w=9,next=257,prev=-1,first=0,o=0,cnt=0;const end=src.length*8;
  while(o<outLen&&bp+w<=end){let code=0;for(let i=0;i<w;i++,bp++)code|=((src[bp>>3]>>(bp&7))&1)<<i;cnt+=w;
    if(code===256){const blk=w*8,r=cnt%blk;if(r)bp+=blk-r;w=9;next=257;prev=-1;cnt=0;continue;}
    if(prev<0){out[o++]=code;first=code;prev=code;continue;}
    let c=code,sp=0;if(code>=next){stk[sp++]=first;c=prev;}
    /* a code's chain is never longer than the table. In a damaged stream a chain can lead back into itself and never
       reach a plain byte: the reader would turn for ever. It stops and says so. */
    while(c>255){if(sp>=4096)throw new Error(DAMAGED);stk[sp++]=suf[c];c=pre[c];}
    first=c;stk[sp++]=c;while(sp&&o<outLen)out[o++]=stk[--sp];
    if(next<4096){pre[next]=prev;suf[next]=first;next++;if(next===(1<<w)&&w<12){w++;cnt=0;}}
    prev=code;}
  out.used=(bp+7)>>3;out.got=o;return out;}

/* ---------- 3: LZHUF: 4096-byte window, matches of 3 to 60, adaptive Huffman ---------- */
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

function unpack(kind,src,outLen){src=asBytes(src);if(!(outLen>=0)||outLen>MAX_OUT)throw new Error('This file is damaged: a packed part says it unpacks to '+(outLen>MAX_OUT?Math.round(outLen/1048576)+' MB':'no length at all')+'.');if(kind===0)return src.subarray(0,outLen);if(kind===1)return rle(src,outLen);if(kind===2)return lzw(src,outLen);if(kind===3)return lzh(src,outLen);
  throw new Error('This is packed in a way this reader does not know ('+kind+').');}
function packed(d){d=asBytes(d);if(d.length<5)throw new Error('A packed chunk is too short.');return unpack(d[0],d.subarray(5),U32(d,1));}

/* ---------- the DOS games' tagged chunks ---------- */
function chunks(bytes,out,p,end,path){const b=asBytes(bytes);out=out||[];p=p||0;end=end===undefined?b.length:end;path=path||'';
  while(p+8<=end){if(b[p+3]!==58)break;const t=String.fromCharCode(b[p],b[p+1],b[p+2]);let s=U32(b,p+4);const group=s>>>31===1;s&=0x7fffffff;if(p+8+s>end)s=end-p-8;
    out.push({tag:t,path:path+t,data:b.subarray(p+8,p+8+s),group});if(group)chunks(b,out,p+8,p+8+s,path+t+'/');p+=8+s;}
  return out;}

const api={unpack,rle,lzw,lzh,packed,chunks,U16,I16,U32,I32,F32,tag,asBytes,text};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabDyn=api;
})(typeof window!=='undefined'?window:globalThis);
