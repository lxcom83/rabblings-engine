/* Rabblings engine: IFF files as PC games of the nineties used them: Deluxe Paint pictures with a byte to a dot, their turning colours, and the
   run-length packing (PackBits) they and many saved games use. Our own code, shared; nothing here needs a browser. Amiga pictures in bitplanes are
   import/amiga.js's.
     RabIff.chunks(bytes)          -> [{id, data}]     the parts of a FORM, in their order
     RabIff.pbm(bytes)             -> {w, h, px, palette (768 bytes), cycles: [{rate, back, first, count}]}     FORM PBM: rate: 16384 is 60 steps a second
     RabIff.packBits(bytes)        -> bytes            a count of 0..127: that many bytes and one more as they are; -1..-127: one byte repeated 1 minus the count
     RabIff.unpackBits(bytes, n)   -> n bytes */
(function(root){
'use strict';
const tag=(b,o)=>String.fromCharCode(b[o],b[o+1],b[o+2],b[o+3]);
const need=(b,n,what)=>{if(!b||b.length<n)throw new Error(what+' is cut short: this copy of the game looks damaged.');};
function chunks(b){need(b,12,'An IFF file');if(tag(b,0)!=='FORM')throw new Error('This is not an IFF file.');const out=[];let o=12;
  while(o+8<=b.length){const n=(b[o+4]<<24|b[o+5]<<16|b[o+6]<<8|b[o+7])>>>0;out.push({id:tag(b,o),data:b.subarray(o+8,Math.min(b.length,o+8+n))});o+=8+n+(n&1);}return out;}
function pbm(b){need(b,12,'A picture');if(tag(b,0)!=='FORM'||tag(b,8)!=='PBM ')throw new Error('This is not a picture of the kind expected.');const be=(o)=>b[o]<<8|b[o+1],b32=o=>(b[o]<<24|b[o+1]<<16|b[o+2]<<8|b[o+3])>>>0;
  let o=12,w=0,h=0,comp=0,palette=null,px=null;const cycles=[];
  while(o+8<=b.length){const t=tag(b,o),n=b32(o+4),d=o+8;
    if(t==='BMHD'){w=be(d);h=be(d+2);comp=b[d+10];if(w>8192||h>8192)throw new Error('This picture says it is larger than any can be: this copy of the game looks damaged.');}
    else if(t==='CMAP')palette=b.slice(d,d+768);
    else if(t==='CRNG'){const rate=be(d+2),fl=be(d+4),lo=b[d+6],hi=b[d+7];if(rate&&hi>lo&&fl&1)cycles.push({rate,back:!!(fl&2),first:lo,count:hi-lo+1});}
    else if(t==='BODY'){const s=w+(w&1);px=new Uint8Array(w*h);let q=d;const end=Math.min(b.length,d+n),line=new Uint8Array(s);
      for(let y=0;y<h;y++){let x=0;if(comp===1)while(x<s&&q<end){const c=b[q++]<<24>>24;if(c>=0){for(let i=0;i<=c&&x<s;i++)line[x++]=b[q++];}else if(c!==-128){const v=b[q++];for(let i=0;i<1-c&&x<s;i++)line[x++]=v;}}
        else while(x<s)line[x++]=b[q++];
        px.set(line.subarray(0,w),y*w);}}
    o=d+n+(n&1);}
  if(!px)throw new Error('A full picture has nothing in it: this copy of the game looks damaged.');return {w,h,px,palette,cycles};}
function packBits(b){const out=[];let i=0;while(i<b.length){if(i+1<b.length&&b[i]===b[i+1]){let n=2;while(n<128&&i+n<b.length&&b[i+n]===b[i])n++;out.push(1-n&255,b[i]);i+=n;}
    else{let n=1;while(n<127&&i+n<b.length&&!(i+n+2<b.length&&b[i+n]===b[i+n+1]&&b[i+n]===b[i+n+2]))n++;out.push(n-1);for(let k=0;k<n;k++)out.push(b[i+k]);i+=n;}}
  return Uint8Array.from(out);}
function unpackBits(b,size){const out=new Uint8Array(size);let o=0,i=0;while(i<b.length&&o<size){const c=b[i++]<<24>>24;if(c>=0){for(let k=0;k<=c&&o<size;k++)out[o++]=b[i++];}else if(c!==-128){const v=b[i++];for(let k=0;k<1-c&&o<size;k++)out[o++]=v;}}return out;}
const api={chunks,pbm,packBits,unpackBits};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabIff=api;
})(typeof self!=='undefined'?self:this);
