/* Rabblings engine: opens .rar archives (RAR 5, what WinRAR has made since 2013) on the player's own device, in the same way as import/zip.js. Our own code:
   the layout after RARLAB's published notes; how the packing works is not in those notes, so it was written from general knowledge of the format and proved on
   archives made for the purpose. No unpacker's source was opened for it, and it only unpacks. Shared.
     await RabRar.open(file, {maxFile, maxTotal, maxRatio}) -> {entries: [{path, size, dir, read(progress) -> bytes, blob(progress) -> Blob}], problems: [words]}
         progress: optional, called with the bytes unpacked so far; maxFile, maxTotal, maxRatio: optional, as in import/zip.js: larger files, what goes over
         the total, and archives that would unpack to far more than their own size are left out, and said so
   Large files are unpacked in pieces into a Blob, which a browser may keep on disk, so a whole CD image can be read. Files packed together ("solid")
   are unpacked in their order once, and kept. Not read, and said so: older archives (RAR 4 and before), those with a password, those in several parts. */
(function(root){
'use strict';
const MOST=512<<20;/* no more memory than this to look back in */
const NC=306,DC=64,LDC=16,RC=44,MIB=1<<20;
let CRC=null;function crcTable(){if(CRC)return CRC;CRC=[];for(let k=0;k<8;k++)CRC.push(new Uint32Array(256));for(let i=0;i<256;i++){let c=i;for(let k=0;k<8;k++)c=c&1?0xedb88320^c>>>1:c>>>1;CRC[0][i]=c;}for(let i=0;i<256;i++)for(let k=1;k<8;k++)CRC[k][i]=CRC[k-1][i]>>>8^CRC[0][CRC[k-1][i]&255];return CRC;}
function crc(c,b){const T=crcTable(),[a0,a1,a2,a3,a4,a5,a6,a7]=T;let i=0;const n=b.length-7;for(;i<n;i+=8){c^=b[i]|b[i+1]<<8|b[i+2]<<16|b[i+3]<<24;c=a7[c&255]^a6[c>>>8&255]^a5[c>>>16&255]^a4[c>>>24]^a3[b[i+4]]^a2[b[i+5]]^a1[b[i+6]]^a0[b[i+7]];}for(;i<b.length;i++)c=a0[(c^b[i])&255]^c>>>8;return c;}

/* a table of codes: the first ten bits are looked up at once, longer ones go length by length */
function codes(len,from,count){const first=new Uint32Array(17),at=new Uint16Array(17),n=new Uint16Array(17),order=new Uint16Array(count),quick=new Uint16Array(1024);for(let i=0;i<count;i++)n[len[from+i]]++;n[0]=0;
  let code=0,sum=0;const begin=new Uint32Array(17);for(let l=1;l<16;l++){begin[l]=code;at[l]=sum;sum+=n[l];code+=n[l]<<15-l;first[l]=code;}first[16]=0x8000;if(code>0x8000)throw new Error('damaged');const next=at.slice();for(let i=0;i<count;i++){const l=len[from+i];if(l)order[next[l]++]=i;}
  for(let l=1;l<=10;l++)for(let k=0;k<n[l];k++){const s=(begin[l]>>5)+(k<<10-l),v=order[at[l]+k]<<4|l;for(let q=0;q<1<<10-l;q++)quick[s+q]=v;}
  return {first,at,begin,order,quick,sum};}

function unpacker(size){const ring=size,win=new Uint8Array(ring),mask=ring-1;let pos=0,done=0,total=0,tables=null,old=[0,0,0,0],lastLen=0,filters=[];
  const bits=new Uint8Array(20),lens=new Uint8Array(NC+DC+LDC+RC);
  /* one file: src gives the packed bytes in pieces; out takes the unpacked */
  async function file(src,want,solid,out,tick){if(!solid){tables=null;old=[0,0,0,0];lastLen=0;}filters=[];const start=total;let buf=new Uint8Array(0),p=0;
    const more=async n=>{while(buf.length-p<n){const b=await src();if(!b)break;const q=new Uint8Array(buf.length-p+b.length);q.set(buf.subarray(p));q.set(b,buf.length-p);buf=q;p=0;}};
    const give=(a,z)=>{/* a..z counted from the beginning of all */while(a<z){const s=a&mask,n=Math.min(z-a,ring-s);put(win.slice(s,s+n));a+=n;}};let made=0;
    const put=b=>{const left=want-made;if(left<=0)return;if(b.length>left)b=b.subarray(0,left);made+=b.length;out(b);};
    const flush=end=>{/* everything unpacked goes out, but what waits for the rest of a filter's stretch */
      while(filters.length){const f=filters[0];if(f.at>total)break;if(f.at>done){give(done,f.at);done=f.at;}if(f.at+f.n>total){if(!end)return;throw new Error('damaged');}const d=new Uint8Array(f.n);for(let a=f.at,o=0;o<f.n;){const s=a&mask,n=Math.min(f.n-o,ring-s);d.set(win.subarray(s,s+n),o);o+=n;a+=n;}filters.shift();put(undo(f,d,f.at-start));done=f.at+f.n;}
      if(filters.length&&filters[0].at<total)return;give(done,total);done=total;};
    let last=false,turn=0;
    while(!last){await more(8);if(buf.length-p<3)throw new Error('damaged');const fl=buf[p],sum=buf[p+1],nb=(fl>>3&3)+1;if(nb>3)throw new Error('damaged');let n=0,x=0x5a^fl;for(let i=0;i<nb;i++){n|=buf[p+2+i]<<8*i;x^=buf[p+2+i];}if((x&255)!==sum)throw new Error('damaged');p+=2+nb;last=!!(fl&64);await more(n+8);if(buf.length-p<n)throw new Error('damaged');
      block(buf,p,n,(fl&7)+1,!!(fl&128),()=>flush(false));p+=n;flush(false);if(tick&&++turn%8===0)await tick();if(last||total-start>=want)break;}
    flush(true);if(made!==want)throw new Error('damaged');}

  function block(b,p,n,lastBits,fresh,flush){let stop=total+2*MIB;let at=p*8;const end=(p+n-1)*8+lastBits,over=b.length;
    /* sixteen bits from here on; past the end they are nothing */
    const look=()=>{const o=at>>>3,s=at&7;return ((o<over?b[o]:0)<<16|(o+1<over?b[o+1]:0)<<8|(o+2<over?b[o+2]:0))>>>8-s&0xffff;};
    const read=k=>{let v=0;while(k>16){v=v*65536+look();at+=16;k-=16;}if(k){v=v*(1<<k)+(look()>>>16-k);at+=k;}return v;};
    const pick=T=>{const v=look()>>>1,q=T.quick[v>>>5];if(q){at+=q&15;return q>>>4;}for(let l=1;l<16;l++)if(v<T.first[l]){at+=l;const i=T.at[l]+(v-T.begin[l]>>>15-l);return i<T.sum?T.order[i]:0;}throw new Error('damaged');};
    if(fresh){for(let i=0;i<20;){const l=read(4);if(l===15){const z=read(4);if(!z)bits[i++]=15;else for(let k=0;k<z+2&&i<20;k++)bits[i++]=0;}else bits[i++]=l;}const B=codes(bits,0,20);
      for(let i=0;i<lens.length;){if(at>end+64)throw new Error('damaged');const c=pick(B);if(c<16)lens[i++]=c;else{let k=c&1?read(7)+11:read(3)+3;const v=c<18?(i?lens[i-1]:-1):0;if(v<0)throw new Error('damaged');while(k-->0&&i<lens.length)lens[i++]=v;}}
      tables={L:codes(lens,0,NC),D:codes(lens,NC,DC),W:codes(lens,NC+DC,LDC),R:codes(lens,NC+DC+LDC,RC)};}
    if(!tables)throw new Error('damaged');const {L,D,W,R}=tables,lq=L.quick;
    const length=s=>{if(s<8)return 2+s;const k=(s>>2)-1;return 2+((4|s&3)<<k)+read(k);},number=()=>{const k=read(2)+1;let v=0;for(let i=0;i<k;i++)v+=read(8)*2**(8*i);return v;};
    const copy=(len,dist)=>{if(dist>ring||dist<1)throw new Error('damaged');let s=pos-dist&mask;if(s+len<ring&&pos+len<ring){if(dist>=len)win.copyWithin(pos,s,s+len);else for(let i=0;i<len;i++)win[pos+i]=win[s+i];pos+=len;}else for(let i=0;i<len;i++){win[pos]=win[s];pos=pos+1&mask;s=s+1&mask;}total+=len;};
    while(at<end){let c,v,q;
      /* plain bytes come in rows: as many as there are, without leaving this small loop */
      for(;;){const o=at>>>3;v=((o+2<over?b[o]<<16|b[o+1]<<8|b[o+2]:look()<<8-(at&7))>>>9-(at&7))&0x7fff;q=lq[v>>>5];if(q&&q<4096){at+=q&15;win[pos]=q>>>4;pos=pos+1&mask;total++;if(at<end&&total<stop)continue;if(at<end){flush();stop=total+2*MIB;continue;}}break;}
      if(at>=end)break;if(q){at+=q&15;c=q>>>4;}else c=pick(L);
      if(c<256){win[pos]=c;pos=pos+1&mask;total++;}
      else if(c>=262){let len=length(c-262),d=pick(D),dist=1;if(d<4)dist+=d;else{const k=(d>>1)-1;dist+=(2|d&1)*2**k;if(k>=4){if(k>4)dist+=read(k-4)*16;dist+=pick(W);}else dist+=read(k);}if(dist>0x100){len++;if(dist>0x2000){len++;if(dist>0x40000)len++;}}old[3]=old[2];old[2]=old[1];old[1]=old[0];old[0]=dist;lastLen=len;copy(len,dist);}
      else if(c===256){const s=number(),n=number(),t=read(3),f={at:total+s,n,t,ch:t===0?read(5)+1:0};if(n>4*MIB||t>3||filters.length>8192)throw new Error('damaged');if(n)filters.push(f);}
      else if(c===257){if(lastLen)copy(lastLen,old[0]);}
      else{const k=c-258,d=old[k];for(let i=k;i>0;i--)old[i]=old[i-1];old[0]=d;lastLen=length(pick(R));copy(lastLen,d);}
      if(total>=stop){flush();stop=total+2*MIB;if(total-done>ring-3*MIB)throw new Error('damaged');}}}
  /* programs and sounds are turned into something that packs better first; this turns them back */
  function undo(f,d,from){const n=d.length;if(f.t===0){const o=new Uint8Array(n);let s=0;for(let c=0;c<f.ch;c++){let v=0;for(let i=c;i<n;i+=f.ch)o[i]=v=v-d[s++]&255;}return o;}
    const g=i=>(d[i]|d[i+1]<<8|d[i+2]<<16|d[i+3]<<24)|0,w=(i,v)=>{d[i]=v;d[i+1]=v>>8;d[i+2]=v>>16;d[i+3]=v>>24;};
    if(f.t<3){for(let i=0;i<n-4;){const b=d[i++];if(b===0xe8||f.t===2&&b===0xe9){const off=(i+from)%0x1000000,a=g(i);if(a<0){if((a+off|0)>=0)w(i,a+0x1000000);}else if((a-0x1000000|0)<0)w(i,a-off);i+=4;}}return d;}
    for(let i=0;i+3<n;i+=4)if(d[i+3]===0xeb){const v=(d[i]|d[i+1]<<8|d[i+2]<<16)-(from+i>>>2);d[i]=v;d[i+1]=v>>8;d[i+2]=v>>16;}return d;}
  return {file,ring};}

async function open(file,o){o=o||{};const bytes=async(a,z)=>new Uint8Array(await file.slice(a,Math.min(z,file.size)).arrayBuffer()),entries=[],problems=[];const sig=await bytes(0,8),S=[0x52,0x61,0x72,0x21,0x1a,7];
  if(S.some((v,i)=>sig[i]!==v))throw new Error('this is not a .rar archive');if(sig[6]!==1)throw new Error('this .rar is of an older kind (RAR 4 or before), which cannot be opened here. Unpack it first, or pack it again as .zip');
  let at=8,sum_=0;const all=[];for(let guard=0;at<file.size&&guard<100000;guard++){let h=await bytes(at,at+4096),p=4;
    const num=()=>{let v=0,m=1;for(let i=0;i<10;i++){const c=h[p++];if(c===undefined)throw new Error('this .rar is damaged');v+=(c&127)*m;if(!(c&128))return v;m*=128;}throw new Error('this .rar is damaged');};
    const n=num(),from=p,next=at+p+n;if(n>2*MIB)throw new Error('this .rar is damaged');if(from+n>h.length)h=await bytes(at,next);if(h.length<from+n)throw new Error('this .rar is cut short');if(((crc(-1,h.subarray(4,from+n))^-1)>>>0)!==((h[0]|h[1]<<8|h[2]<<16|h[3]<<24)>>>0))throw new Error('this .rar is damaged');
    const type=num(),fl=num(),extra=fl&1?num():0,data=fl&2?num():0;
    if(type===4)throw new Error('this .rar has a password, and cannot be opened here');if(type===1&&num()&1)throw new Error('this .rar is one of several parts, which cannot be opened here. Unpack it first');if(type===5)break;
    if(type===2){const ff=num(),size=num();num();if(ff&2)p+=4;let sum=null;if(ff&4){sum=(h[p]|h[p+1]<<8|h[p+2]<<16|h[p+3]<<24)>>>0;p+=4;}const info=num();num();const len=num(),path=new TextDecoder().decode(h.subarray(p,p+len)).replace(/\\/g,'/');p+=len;
      let secret=false;for(let q=from+n-extra;q<from+n;){p=q;const k=num(),b=p;if(num()===1)secret=true;q=b+k;if(!k)break;}
      const e={path,size,dir:!!(ff&1),sum,method:info>>7&7,solid:!!(info&64),dict:0x20000*2**(info>>10&15),version:info&63,at:next,packed:data,why:''};
      if(secret)e.why='has a password';else if(fl&24)e.why='lies in several parts';else if(e.version>0)e.why='is packed in a newer way';else if(ff&8)e.why='does not say how long it is';else if(o.maxFile&&size>o.maxFile)e.why='is too large';
      if(!e.dir&&!e.why){sum_+=size;if(o.maxTotal&&sum_>o.maxTotal)e.why='is more than can be unpacked at once ('+Math.round(o.maxTotal/MIB)+' MB)';else if(o.maxRatio&&size>MIB&&sum_>o.maxRatio*file.size)e.why='would unpack to far more than the archive\'s size';}all.push(e);}
    at=next+data;}
  const tick=async()=>{await new Promise(r=>root.setTimeout?root.setTimeout(r,0):r());};
  let U=null;const kept=new Map(),lost=new Map();
  /* as much to look back in as the archive asks for, but never more than there is to unpack */
  const room=(e,n)=>{let r=8*MIB;while(r<n&&r<e.dict)r*=2;if(r>MOST)throw new Error(e.path+' needs more memory to unpack than can be given here. Unpack it first');return r;};
  /* unpack one; what it leans on must have gone before */
  async function work(e,told,ring){let pos=e.at;const end=e.at+e.packed,src=async()=>{if(pos>=end)return null;const b=await bytes(pos,Math.min(end,pos+2*MIB));pos+=b.length;return b.length?b:null;};const pieces=[];let part=[],held=0,sum=-1,got=0;
    const out=b=>{sum=crc(sum,b);got+=b.length;part.push(b);held+=b.length;if(held>=8*MIB){pieces.push(new Blob(part));part=[];held=0;if(told)told(got);}};
    try{if(e.method===0){for(let b;(b=await src());)out(b);if(got!==e.size)throw new Error('damaged');}else{if(!e.solid||!U){if(e.solid)throw new Error('damaged');if(!U||U.ring<ring)U=unpacker(ring);}await U.file(src,e.size,e.solid,out,tick);}}
    catch(x){U=null;throw new Error(x.message==='damaged'?e.path+' is damaged in this .rar':x instanceof RangeError?e.path+' needs more memory than there is':x.message);}
    if(e.sum!=null&&((sum^-1)>>>0)!==e.sum)throw new Error(e.path+' is damaged in this .rar');return new Blob(pieces.concat(part));}
  let line=Promise.resolve();const files=all.filter(e=>!e.dir);
  /* one after the other, whoever asks; files that lean on earlier ones are unpacked from the first of their row, and all kept */
  const blob=(e,told)=>line=line.catch(()=>{}).then(async()=>{if(e.why)throw new Error(e.path+' '+e.why+', and cannot be unpacked here');if(kept.has(e))return kept.get(e);if(lost.has(e))throw new Error(lost.get(e));const i=files.indexOf(e);let a=i;while(a>0&&files[a].solid)a--;let z=i;while(z+1<files.length&&files[z+1].solid)z++;
    const row=files.slice(a,z+1),ring=room(row.reduce((m,f)=>f.dict>m.dict?f:m),row.reduce((n,f)=>n+f.size,0));if(a===z)return work(e,told,ring);
    /* once for the whole row, whatever comes of it: what cannot be had is remembered, and never tried again for each file after it */
    U=null;let stop='';for(const f of row){if(!stop&&f.why)stop=' leans on '+f.path+', which '+f.why+', and cannot be unpacked here';if(stop){lost.set(f,f.path+stop);continue;}
      try{kept.set(f,await work(f,f===e?told:null,ring));}catch(x){lost.set(f,x.message);if(!U)stop=' cannot be unpacked: '+f.path+', packed before it, is damaged';}}
    U=null;if(kept.has(e))return kept.get(e);throw new Error(lost.get(e));});
  for(const e of all){if(e.why)problems.push(e.path+' '+e.why+'.');entries.push({path:e.path,size:e.size,dir:e.dir,blob:told=>blob(e,told),read:async told=>new Uint8Array(await (await blob(e,told)).arrayBuffer())});}
  return {entries,problems};}
const api={open};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRar=api;
})(typeof self!=='undefined'?self:this);
