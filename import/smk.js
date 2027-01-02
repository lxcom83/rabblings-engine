/* Smacker films (.SMK, version 2): the intro films of Thunderscape (CINE/1.SMK, 2.SMK) and many other mid-90s games.
   Our own code, written from the published description of the format (multimedia.cx wiki). Shared by the engine.
   openSmk(bytes) -> {w, h, frames, fps, rate, channels, bits, frame(i) -> {px (indexed), pal (rgb 768)}, audio() -> Float32Array} */
(function(root){
'use strict';
const u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0;

/* bits are read lowest first */
class Bits{constructor(b,o,end){this.b=b;this.p=o*8;this.end=end*8;}
  bit(){if(this.p>=this.end)return 0;const v=this.b[this.p>>3]>>(this.p&7)&1;this.p++;return v;}
  n(k){let v=0;for(let i=0;i<k;i++)v|=this.bit()<<i;return v;}}

/* a small tree of 8-bit values: 1 = branch (0 side first), 0 = leaf followed by its 8-bit value */
function smallTree(B){if(!B.bit())return null;const t=[];(function grow(){const i=t.length;t.push(0);if(B.bit()){grow();const r=t.length;t[i]=-r;grow();}else t[i]=B.n(8)+1;})();B.bit();return t;}
/* walk: t[i] > 0 is a leaf (value+1); t[i] < 0 is a branch: its 0 side is the next entry, its 1 side starts at -t[i] */
function walk(t,B){if(!t)return 0;let i=0;for(;;){const v=t[i];if(v>0)return v-1;i=B.bit()?-v:i+1;}}
/* the header trees: 16-bit values built from two small trees, with three slots that remember recent values */
function bigTree(B,size){if(!B.bit())return null;const lo=smallTree(B),hi=smallTree(B),esc=[B.n(16),B.n(16),B.n(16)];
  const leaf=[],node=[],last=[-1,-1,-1];
  (function grow(){const i=node.length;node.push(0);if(B.bit()){grow();const r=node.length;node[i]=-r;grow();}else{let v=walk(lo,B)|walk(hi,B)<<8;const k=leaf.length;
      for(let e=0;e<3;e++)if(last[e]<0&&v===esc[e]){last[e]=k;v=0;break;}leaf.push(v);node[i]=k+1;}})();
  B.bit();for(let e=0;e<3;e++)if(last[e]<0){last[e]=leaf.length;leaf.push(0);}
  return {node,leaf,last};}
function bigGet(T,B){if(!T)return 0;const n=T.node;let i=0;for(;;){const v=n[i];if(v>0){const L=T.leaf,l=T.last,x=L[v-1];if(x!==L[l[0]]){L[l[2]]=L[l[1]];L[l[1]]=L[l[0]];L[l[0]]=x;}return x;}i=B.bit()?-v:i+1;}}
function bigReset(T){if(T)for(const k of T.last)T.leaf[k]=0;}

const RUN=[];for(let i=1;i<=59;i++)RUN.push(i);RUN.push(128,256,512,1024,2048);
const PAL=Array.from({length:64},(_,i)=>Math.round(i*255/63));

function openSmk(b){
  if(!(b[0]===83&&b[1]===77&&b[2]===75&&(b[3]===50||b[3]===52)))throw new Error('not a Smacker film');
  const w=u32(b,4),h=u32(b,8),frames=u32(b,12),fr=u32(b,16)|0,flags=u32(b,20),treeSize=u32(b,52),rateWord=u32(b,72);
  const ms=fr>0?fr:fr<0?-fr/100:100,ring=flags&1;
  const n=frames+ring,sizes=[],types=[];let o=104;for(let i=0;i<n;i++){sizes.push(u32(b,o)&~3);o+=4;}for(let i=0;i<n;i++)types.push(b[o++]);
  const B=new Bits(b,o,o+treeSize);const mmap=bigTree(B),mclr=bigTree(B),full=bigTree(B),type=bigTree(B);o+=treeSize;
  const starts=[];for(let i=0;i<n;i++){starts.push(o);o+=sizes[i];}
  const rate=rateWord&0xffffff,hasAudio=!!(rateWord&0x40000000),stereo=!!(rateWord&0x10000000),bits16=!!(rateWord&0x20000000);
  let px=new Uint8Array(w*h),pal=new Uint8Array(768),at=-1;
  function palette(f){let p=starts[f];const len=b[p]*4,end=p+len;p++;const old=pal.slice(),np=new Uint8Array(768);let i=0;
    while(i<256&&p<end){const t=b[p++];if(t&0x80){const c=(t&0x7f)+1;for(let k=0;k<c&&i<256;k++,i++)np.set(old.subarray(i*3,i*3+3),i*3);}
      else if(t&0x40){const c=(t&0x3f)+1,s=b[p++];for(let k=0;k<c&&i<256;k++,i++)np.set(old.subarray((s+k)*3,(s+k)*3+3),i*3);}
      else{np[i*3]=PAL[t&63];np[i*3+1]=PAL[b[p++]&63];np[i*3+2]=PAL[b[p++]&63];i++;}}
    pal=np;return end;}
  function skipAudio(f,p){for(let t=0;t<7;t++)if(types[f]&(2<<t))p+=u32(b,p);return p;}
  function video(p,end){const V=new Bits(b,p,end);bigReset(mmap);bigReset(mclr);bigReset(full);bigReset(type);
    const bw=w>>2,bh=h>>2,total=bw*bh;let blk=0;
    while(blk<total){const t=bigGet(type,V),kind=t&3,run=RUN[(t>>2)&63],extra=t>>8;
      for(let r=0;r<run&&blk<total;r++,blk++){const x=(blk%bw)*4,y=((blk/bw)|0)*4;let q=y*w+x;
        if(kind===0){const c=bigGet(mclr,V),hi=c>>8,lo=c&255;let m=bigGet(mmap,V);for(let j=0;j<4;j++,q+=w,m>>=4){for(let i=0;i<4;i++)px[q+i]=m>>i&1?hi:lo;}}
        else if(kind===1){for(let j=0;j<4;j++,q+=w){let v=bigGet(full,V);px[q+2]=v&255;px[q+3]=v>>8;v=bigGet(full,V);px[q]=v&255;px[q+1]=v>>8;}}
        else if(kind===3){for(let j=0;j<4;j++,q+=w)px.fill(extra,q,q+4);}}}}
  function step(f){let p=starts[f];const end=p+sizes[f];if(types[f]&1)p=palette(f);p=skipAudio(f,p);video(p,end);}
  function frame(i){i=Math.max(0,Math.min(frames-1,i));if(i<at){px.fill(0);pal=new Uint8Array(768);at=-1;}while(at<i){at++;step(at);}return {px,pal};}
  /* the sound: each frame may carry a packet; 8 or 16 bit, mono or stereo, as differences coded with small trees */
  function audio(){const ch=stereo?2:1,parts=[];let total=0;
    for(let f=0;f<frames;f++){if(!(types[f]&2))continue;let p=starts[f];if(types[f]&1)p+=b[p]*4;const len=u32(b,p),end=p+len;p+=4;const size=u32(b,p);p+=4;if(size>8<<20||end>b.length)continue;   /* no frame carries that much sound: the file is damaged */
      const A=new Bits(b,p,end);if(!A.bit()){parts.push(new Float32Array(size/(bits16?2:1)));total+=parts[parts.length-1].length;continue;}
      const st=A.bit(),wide=A.bit(),k=st?2:1;const trees=[];for(let i=0;i<k*(wide?2:1);i++)trees.push(smallTree(A));
      const count=size/(wide?2:1),out=new Float32Array(count),pred=[0,0];
      if(wide){for(let c=k-1;c>=0;c--){const v=A.n(16);const s=((v>>8)|(v&255)<<8);pred[c]=s<<16>>16;}}else{for(let c=k-1;c>=0;c--)pred[c]=A.n(8);}
      for(let c=0;c<k&&c<count;c++)out[c]=wide?pred[c]/32768:(pred[c]-128)/128;
      for(let i=k;i<count;i++){const c=i%k;if(wide){const lo=walk(trees[c*2],A),hi=walk(trees[c*2+1],A);pred[c]=(pred[c]+((lo|hi<<8)<<16>>16))<<16>>16;out[i]=pred[c]/32768;}
        else{pred[c]=(pred[c]+(walk(trees[c],A)<<24>>24))&255;out[i]=(pred[c]-128)/128;}}
      parts.push(out);total+=count;}
    const all=new Float32Array(total);let q=0;for(const a of parts){all.set(a,q);q+=a.length;}return all;}
  return {w,h,frames,fps:1000/ms,ms,rate,channels:stereo?2:1,hasAudio,frame,audio};}

const api={openSmk};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabSmk=api;
})(typeof self!=='undefined'?self:this);
