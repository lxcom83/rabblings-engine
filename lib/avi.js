/* Rabblings Engine: AVI films, shared by every game. Our own code, written from the formats' public descriptions.
   Red Baron 3D's SIERRA.AVI (Cinepak pictures, Microsoft ADPCM sound) is the first user.

     RabAVI.open(bytes) -> {w, h, fps, frames, codec ('cvid', 'iv41' ...), canPlay, audio: {format, channels, rate} | null,
                            next() -> Uint8ClampedArray RGBA of the next frame (null at the end), reset(),
                            sound() -> {rate, channels: [Float32Array ...]} | null}
   canPlay is false for pictures packed in a way read here only by name (Indeo 4, 'iv41', as Red Baron 3D's INTRO.AVI):
   their sound can still be had.

   AVI: RIFF 'AVI ', LIST 'hdrl' (avih; LIST 'strl' per stream: strh with its kind, handler, scale and rate; strf with
   the picture's or the sound's form), LIST 'movi' with chunks 'NNdc'/'NNdb' (pictures of stream NN) and 'NNwb' (sound),
   perhaps inside LIST 'rec '. Numbers little-endian, chunks kept to even lengths.
   Cinepak ('cvid'), big-endian: a frame is [u8 flags, u24 length, u16 width, u16 height, u16 strips], then each strip
   [u16 id, u16 length, u16 top, u16 left, u16 bottom, u16 right] and its chunks [u8 id, u24 length]. 0x20 to 0x27 are
   codebooks: bit 1 the one-vector (V1) book else the four-vector (V4) one, bit 0 only some entries (32-bit masks say
   which), bit 2 grey (4 bytes an entry, else 6: four Y, then U and V signed). 0x30 a picture of 4x4 blocks each V1 or V4
   (one mask bit each), 0x31 the same where a first bit says whether the block changes at all, 0x32 all V1.
   A V1 block is one entry, each of its Y doubled; a V4 block four entries, one a corner. Colour: R = Y + 2V,
   G = Y - U/2 - V (the halving towards 0), B = Y + 2U. A strip whose top is 0 lies under the one before; a frame without flag 1 begins each
   strip with the codebooks of the strip above it.
   Microsoft ADPCM (format 2): blocks of [a predictor number, delta, sample 1, sample 2] for each channel, the two
   samples played first (2 then 1), then 4-bit codes, high half first, the channels taking turns. */
(function(root){
'use strict';
const u16=(b,o)=>b[o]|b[o+1]<<8,u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0,i16=(b,o)=>{const v=u16(b,o);return v>32767?v-65536:v;};
const B16=(b,o)=>b[o]<<8|b[o+1],B24=(b,o)=>b[o]<<16|b[o+1]<<8|b[o+2],B32=(b,o)=>(b[o]<<24|b[o+1]<<16|b[o+2]<<8|b[o+3])>>>0;
const tag=(b,o)=>String.fromCharCode(b[o],b[o+1],b[o+2],b[o+3]);
const ADAPT=[230,230,230,230,307,409,512,614,768,614,512,409,307,230,230,230];
const COEF=[[256,0],[512,-256],[0,0],[192,64],[240,0],[460,-208],[392,-232]];

function open(bytes){const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
  if(tag(b,0)!=='RIFF'||tag(b,8)!=='AVI ')throw new Error('not an AVI film');
  const streams=[],video=[],sound=[];let cur=null;
  function walk(p,end){while(p+8<=end){const id=tag(b,p),size=u32(b,p+4),d=p+8,e=Math.min(end,d+size);
    if(id==='LIST'){walk(d+4,e);}
    else if(id==='strh'){cur={kind:tag(b,d),handler:tag(b,d+4).toLowerCase(),scale:u32(b,d+20),rate:u32(b,d+24)};streams.push(cur);}
    else if(id==='strf'&&cur){cur.fmt=b.subarray(d,e);}
    else if(/^\d\d(dc|db|wb)$/.test(id)){const n=+id.slice(0,2),s=streams[n];if(s&&s.kind==='vids')video.push(b.subarray(d,e));else if(s&&s.kind==='auds')sound.push(b.subarray(d,e));}
    else if(id==='idx1')break;
    p=d+size+(size&1);}}
  walk(12,b.length);
  const vs=streams.find(s=>s.kind==='vids'),as=streams.find(s=>s.kind==='auds');if(!vs)throw new Error('this AVI has no pictures');
  const vf=vs.fmt,w=vf?u32(vf,4):0,h=vf?Math.abs(u32(vf,8)|0):0,comp=vf?tag(vf,16).toLowerCase():vs.handler;
  const codec=comp==='cvid'||vs.handler==='cvid'?'cvid':(comp.trim()||vs.handler);
  const fps=vs.scale?vs.rate/vs.scale:15;
  let audio=null;if(as&&as.fmt){const f=as.fmt;audio={format:u16(f,0),channels:u16(f,2),rate:u32(f,4),align:u16(f,12),bits:u16(f,14),fmt:f};}
  const rgba=new Uint8ClampedArray(w*h*4);for(let i=3;i<rgba.length;i+=4)rgba[i]=255;
  /* the codebooks of up to 32 strips: entries of Y0..Y3 then R, G, B offsets kept ready */
  const books=[];const book=()=>({v1:new Int16Array(256*7),v4:new Int16Array(256*7)});
  function cinepak(f){if(f.length<10)return;const flags=f[0],n=B16(f,8);let p=10,y0=0;
    for(let s=0;s<n&&p+12<=f.length;s++){if(!books[s])books[s]=book();const B=books[s];
      if(s>0&&!(flags&1)){B.v1.set(books[s-1].v1);B.v4.set(books[s-1].v4);}
      const size=B16(f,p+2);let top=B16(f,p+4),bottom=B16(f,p+8);const left=B16(f,p+6),right=B16(f,p+10);
      if(!top){top=y0;bottom=y0+B16(f,p+8);}y0=bottom;
      const end=Math.min(f.length,p+size);let q=p+12;
      while(q+4<=end){const id=f[q],cs=B24(f,q+1),ce=Math.min(end,q+cs);let d=q+4;if(cs<4)break;
        if(id>=0x20&&id<=0x27){const cb=id&2?B.v1:B.v4,n6=id&4?4:6,sel=id&1;let flag=0,mask=0;
          for(let i=0;i<256;i++){if(sel){mask>>>=1;if(!mask){if(d+4>ce)break;flag=B32(f,d);d+=4;mask=0x80000000;}}
            if(!sel||(flag&mask)){if(d+n6>ce)break;const o=i*7;for(let k=0;k<4;k++)cb[o+k]=f[d+k];
              if(n6===6){const u=f[d+4]>127?f[d+4]-256:f[d+4],v=f[d+5]>127?f[d+5]-256:f[d+5];cb[o+4]=2*v;cb[o+5]=-((u/2)|0)-v;cb[o+6]=2*u;}else{cb[o+4]=cb[o+5]=cb[o+6]=0;}
              d+=n6;}}}
        else if(id>=0x30&&id<=0x32){let flag=0,mask=0;
          outer:for(let y=top;y<bottom;y+=4)for(let x=left;x<right;x+=4){
            if(id===0x31){mask>>>=1;if(!mask){if(d+4>ce)break outer;flag=B32(f,d);d+=4;mask=0x80000000;}if(!(flag&mask))continue;}
            let v4=false;if(id!==0x32){mask>>>=1;if(!mask){if(d+4>ce)break outer;flag=B32(f,d);d+=4;mask=0x80000000;}v4=!!(flag&mask);}
            if(v4){if(d+4>ce)break outer;for(let k=0;k<4;k++){const o=f[d+k]*7,bx=x+(k&1)*2,by=y+(k>>1)*2;for(let j=0;j<4;j++)put(bx+(j&1),by+(j>>1),B.v4,o,j);}d+=4;}
            else{if(d+1>ce)break outer;const o=f[d++]*7;for(let j=0;j<16;j++){const px=j&3,py=j>>2;put(x+px,y+py,B.v1,o,(py>>1)*2+(px>>1));}}}}
        q+=cs;}
      p+=size||end;}}
  function put(x,y,cb,o,k){if(x>=w||y>=h)return;const Y=cb[o+k],i=(y*w+x)*4;rgba[i]=Y+cb[o+4];rgba[i+1]=Y+cb[o+5];rgba[i+2]=Y+cb[o+6];}
  let n=0;
  const canPlay=codec==='cvid';
  return {w,h,fps,frames:video.length,codec,canPlay,audio:audio&&{format:audio.format,channels:audio.channels,rate:audio.rate},
    next(){if(!canPlay||n>=video.length)return null;cinepak(video[n++]);return rgba;},reset(){n=0;},get frame(){return n;},
    sound(){if(!audio||!sound.length)return null;return decodeSound(audio,sound);}};}

function decodeSound(a,chunks){const C=a.channels||1,out=[];let total=0;
  if(a.format===1){const bytes=a.bits===16?2:1;for(const c of chunks)total+=Math.floor(c.length/bytes/C);for(let k=0;k<C;k++)out.push(new Float32Array(total));let i=0;
    for(const c of chunks){const n=Math.floor(c.length/bytes/C);for(let s=0;s<n;s++,i++)for(let k=0;k<C;k++){const o=(s*C+k)*bytes;out[k][i]=bytes===2?i16(c,o)/32768:(c[o]-128)/128;}}
    return {rate:a.rate,channels:out};}
  if(a.format!==2)return null;
  const f=a.fmt,align=a.align,per=f.length>=20?u16(f,18):(align-7*C)*2/C+2;let coef=COEF;
  if(f.length>=22){const nc=u16(f,20);if(nc&&f.length>=22+nc*4){coef=[];for(let i=0;i<nc;i++)coef.push([i16(f,22+i*4),i16(f,24+i*4)]);}}
  let blocks=0;for(const c of chunks)blocks+=Math.ceil(c.length/align);for(let k=0;k<C;k++)out.push(new Float32Array(blocks*per));let at=0;
  const pr=new Array(C),dl=new Array(C),s1=new Array(C),s2=new Array(C);
  for(const c of chunks)for(let p=0;p+7*C<=c.length;p+=align){const e=Math.min(c.length,p+align);let q=p;
    for(let k=0;k<C;k++)pr[k]=coef[Math.min(coef.length-1,c[q++])];for(let k=0;k<C;k++){dl[k]=i16(c,q);q+=2;}
    for(let k=0;k<C;k++){s1[k]=i16(c,q);q+=2;}for(let k=0;k<C;k++){s2[k]=i16(c,q);q+=2;}
    for(let k=0;k<C;k++){out[k][at]=s2[k]/32768;out[k][at+1]=s1[k]/32768;}let i=at+2,ch=0;
    const nib=(k,v)=>{const sv=v>7?v-16:v;let pred=(((s1[k]*pr[k][0]+s2[k]*pr[k][1])/256)|0)+sv*dl[k];pred=pred<-32768?-32768:pred>32767?32767:pred;s2[k]=s1[k];s1[k]=pred;dl[k]=Math.max(16,(ADAPT[v]*dl[k])>>8);return pred/32768;};
    for(;q<e&&i<at+per;q++){const hi=c[q]>>4,lo=c[q]&15;
      if(C===1){out[0][i++]=nib(0,hi);if(i<at+per)out[0][i++]=nib(0,lo);}
      else{out[0][i]=nib(0,hi);out[1][i]=nib(1,lo);i++;}}
    at+=per;}
  return {rate:a.rate,channels:out.map(x=>x.subarray(0,at))};}

const api={open,decodeSound};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAVI=api;
})(typeof window!=='undefined'?window:globalThis);
