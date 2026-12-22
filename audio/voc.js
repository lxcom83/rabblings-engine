/* Creative Voice File (.VOC): the sound effects and speech of DOS games (Realms of Arkania 1 and 2, and others).
   readVoc(bytes) -> {rate, samples: Float32Array in -1..1}. 8-bit unsigned mono, as the Sound Blaster played it. */
(function(root){
'use strict';
const u16=(b,o)=>b[o]|b[o+1]<<8,u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0;
const MAX=48000*600;   // ten minutes at most: a damaged length can't ask for more
function readVoc(b){
  if(!b||b.length<26||String.fromCharCode(...b.subarray(0,19))!=='Creative Voice File')throw new Error('not a VOC sound');
  let o=u16(b,20),rate=0,total=0;const parts=[];
  while(o+4<=b.length){const t=b[o];if(t===0)break;const len=b[o+1]|b[o+2]<<8|b[o+3]<<16,d=o+4,end=Math.min(b.length,d+len);
    if(t===1&&end-d>=2){const tc=b[d];if(!rate)rate=Math.round(1000000/(256-tc));if(b[d+1]===0){parts.push(b.subarray(d+2,end));total+=end-d-2;}}
    else if(t===2){parts.push(b.subarray(d,end));total+=end-d;}
    else if(t===3&&end-d>=3){const n=u16(b,d)+1;if(!rate)rate=Math.round(1000000/(256-b[d+2]));parts.push(n);total+=n;}   // silence
    else if(t===9&&end-d>=12){if(!rate)rate=u32(b,d);if(b[d+4]===8&&b[d+5]===1){parts.push(b.subarray(d+12,end));total+=end-d-12;}}
    if(total>MAX)break;o=d+len;}
  if(!rate||rate<2000||rate>96000)rate=11025;
  const s=new Float32Array(Math.min(total,MAX));let k=0;
  for(const p of parts){if(typeof p==='number'){k+=p;continue;}for(let i=0;i<p.length&&k<s.length;i++)s[k++]=(p[i]-128)/128;}
  return {rate,samples:s};}
const api={readVoc};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabVOC=api;
})(typeof window!=='undefined'?window:globalThis);
