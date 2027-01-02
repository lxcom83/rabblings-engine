/* Rabblings Engine: reads CD images without loading the whole disc. Our own code, shared by any game that comes on a CD.
     RabIso.openIso(blob)  an ISO 9660 image: a plain 2048-byte .iso, or a raw 2352-byte image such as GOG's game.gog
                           -> {files: Map "FOLDER/NAME.EXT" -> {lba, size}, get(path) -> Uint8Array | null, raw:bool,
                               blob(path) -> Blob | null  (points into the image: nothing is read until the Blob is)}
                           label: the disc's name; sectors: how many the disc says it has (what lies after them in the image is sound)
     RabIso.openNrg(blob)  a Nero image (.nrg): -> {tracks:[{n, sector, mode, start, index1, end}], data() -> Blob of the
                           data track, audio(n) -> Blob of audio track n (16-bit stereo 44.1 kHz samples)}
     RabIso.open(blob)     either of the above: -> {files, get, audio(n)}  (audio is null where the image has none) */
(function(root){
'use strict';
const SEC=2048;
const u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0;
async function openIso(blob){
  const rd=async(o,n)=>new Uint8Array(await blob.slice(o,o+n).arrayBuffer());
  let ss=SEC,so=0;
  const plain=await rd(16*SEC+1,5);
  if(String.fromCharCode(...plain)!=='CD001'){const raw=await rd(16*2352+25,5);if(String.fromCharCode(...raw)==='CD001'){ss=2352;so=24;}
    else{const raw16=await rd(16*2352+17,5);if(String.fromCharCode(...raw16)==='CD001'){ss=2352;so=16;}else throw new Error('this file is not a CD image');}}
  const sec=async(n,count)=>{if(ss===SEC)return rd(n*SEC,count*SEC);const raw=await rd(n*ss,count*ss),out=new Uint8Array(count*SEC);
    for(let i=0;i<count;i++)out.set(raw.subarray(i*ss+so,i*ss+so+SEC),i*SEC);return out;};
  const read=async(off,len)=>{if(ss===SEC)return rd(off,len);const first=Math.floor(off/SEC),n=Math.ceil((off+len)/SEC)-first;const b=await sec(first,n);return b.subarray(off-first*SEC,off-first*SEC+len);};
  const pvd=await sec(16,1),files=new Map(),seen=new Set();let reads=0;
  async function walk(lba,size,path,depth){
    /* a damaged disc must not send us round in circles: each folder is read once, and only so many in all */
    if(depth>8||size>4e6||seen.has(lba)||++reads>4096||files.size>200000)return;seen.add(lba);
    const d=await read(lba*SEC,size);
    for(let o=0;o<d.length;){const n=d[o];if(!n){o=(Math.floor(o/SEC)+1)*SEC;continue;}
      if(o+33>d.length)break;
      const len=d[o+32],name=String.fromCharCode(...d.subarray(o+33,o+33+len)).split(';')[0].toUpperCase();
      if(!(len===1&&d[o+33]<2)){const L=u32(d,o+2),S=u32(d,o+10);
        if(d[o+25]&2)await walk(L,S,path+name+'/',depth+1);else files.set(path+name,{lba:L,size:S});}
      o+=n;}
  }
  await walk(u32(pvd,158),u32(pvd,166),'',0);
  /* blob(path): the file as a Blob that points into the image, nothing copied until it is read (a plain image is one
     slice; a raw image is its sectors' 2048-byte payloads joined) */
  const blobOf=p=>{const f=files.get(String(p).toUpperCase());if(!f)return null;
    if(ss===SEC)return blob.slice(f.lba*SEC,f.lba*SEC+f.size);
    const parts=[];for(let s=f.lba,left=f.size;left>0;s++){const n=Math.min(SEC,left);parts.push(blob.slice(s*ss+so,s*ss+so+n));left-=n;}return new Blob(parts);};
  return {files,raw:ss!==SEC,label:String.fromCharCode(...pvd.subarray(40,72)).trim(),sectors:u32(pvd,80),blob:blobOf,get:async p=>{const f=files.get(p.toUpperCase());return f?read(f.lba*SEC,f.size):null;}};
}
async function openNrg(blob){const read=async(o,n)=>new Uint8Array(await blob.slice(o,o+n).arrayBuffer());
  const be32=(b,o)=>(b[o]<<24|b[o+1]<<16|b[o+2]<<8|b[o+3])>>>0,be64=(b,o)=>be32(b,o)*4294967296+be32(b,o+4);
  if(blob.size<12)throw new Error('this file is too small to be a Nero CD image');
  const tail=await read(blob.size-12,12);
  if(String.fromCharCode(...tail.subarray(0,4))!=='NER5')throw new Error('this is not a Nero CD image (.nrg), or it is an old kind that is not read');
  let o=be64(tail,4);const tracks=[];
  for(let guard=0;guard<256&&o+8<=blob.size;guard++){const h=await read(o,8),tag=String.fromCharCode(...h.subarray(0,4)),n=be32(h,4);
    if(tag==='END!')break;
    if(tag==='DAOX'){if(n>22+42*100)throw new Error('this Nero CD image is damaged: its track list is too long');const d=await read(o+8,n);const first=d[20],last=d[21];let p=22;
      for(let t=first;t<=last&&p+42<=d.length;t++){tracks.push({n:t,sector:d[p+12]<<8|d[p+13],mode:d[p+14],start:be64(d,p+18),index1:be64(d,p+26),end:be64(d,p+34)});p+=42;}}
    o+=8+n;}
  if(!tracks.length)throw new Error('this Nero CD image lists no tracks');
  return {tracks,data:()=>{const t=tracks.find(x=>x.sector===2048);return t?blob.slice(t.index1,t.end):null;},
    audio:n=>{const t=tracks.find(x=>x.n===n&&x.sector===2352);return t?blob.slice(t.index1,t.end):null;}};}
async function open(blob){
  if(/\.nrg$/i.test(blob.name||'')||(blob.size>12&&String.fromCharCode(...new Uint8Array(await blob.slice(blob.size-12,blob.size-8).arrayBuffer()))==='NER5')){
    const N=await openNrg(blob),d=N.data();if(!d)throw new Error('this Nero CD image has no data track');const I=await openIso(d);return Object.assign(I,{audio:N.audio,tracks:N.tracks});}
  const I=await openIso(blob);return Object.assign(I,{audio:null});}
const api={openIso,openNrg,open};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabIso=api;
})(typeof self!=='undefined'?self:this);
