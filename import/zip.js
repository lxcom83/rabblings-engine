/* Rabblings Engine: reads .zip files (mods, and games that arrive zipped) without unpacking the whole thing. Our own code.
   Stored and deflated entries are read; deflate uses the browser's own DecompressionStream.
     RabZip.open(blob, {maxTotal, maxFile, maxRatio}) -> {entries:[{path, size, csize, method, dir, link, read(), blob(tick)}], problems:[]}
       read() -> Uint8Array;  blob(tick) -> Blob, unpacked as a stream, tick(bytes) told as it goes (for large entries)
   Safety (Master Rules, "Load order"): an entry whose path leaves the zip's own folder (.., a leading /, a drive
   letter), a link, or one that would unpack past the size caps is left out and named in problems; read() on it fails.
   Zip64, encrypted and split zips are refused in words.
     RabZip.make([{path, data: Uint8Array | string}]) -> Uint8Array   a plain zip of the files, stored (not packed), for
       the engine's own files (a game's ruleset to download); paths are cleaned as on reading, and one that is not safe
       is refused in words */
(function(root){
'use strict';
if(typeof module!=='undefined'&&module.exports&&!root.RabText)try{root.RabText=require('../lib/text.js');}catch(e){}
const u16=(b,o)=>b[o]|b[o+1]<<8,u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0;
const MB=1<<20;
function cleanPath(p){p=p.replace(/\\/g,'/');if(/^\/|^[A-Za-z]:/.test(p))return null;const parts=[];
  for(const s of p.split('/')){if(s===''||s==='.')continue;if(s==='..')return null;parts.push(s);}return parts.join('/');}
/* unpack, counting as it goes: it stops the moment the bytes pass what the entry says it holds (a zip bomb lies about that) */
async function inflate(bytes,limit){const DS=root.DecompressionStream;if(!DS)throw new Error('this browser cannot unpack zipped files');
  const rd=new Blob([bytes]).stream().pipeThrough(new DS('deflate-raw')).getReader(),parts=[];let n=0;
  for(;;){const {done,value}=await rd.read();if(done)break;n+=value.length;if(n>limit){try{await rd.cancel();}catch(e){}throw new Error('it unpacks to more than it says it holds');}parts.push(value);}
  const out=new Uint8Array(n);let o=0;for(const p of parts){out.set(p,o);o+=p.length;}return out;}
async function open(blob,opt){opt=opt||{};const maxTotal=opt.maxTotal||512*MB,maxFile=opt.maxFile||128*MB,maxRatio=opt.maxRatio||200;
  const size=blob.size,read=async(o,n)=>new Uint8Array(await blob.slice(o,o+n).arrayBuffer());
  if(size<22)throw new Error('this file is too small to be a zip');
  const tail=await read(Math.max(0,size-65557),Math.min(size,65557));let e=-1;
  for(let i=tail.length-22;i>=0;i--)if(tail[i]===0x50&&tail[i+1]===0x4b&&tail[i+2]===5&&tail[i+3]===6){e=i;break;}
  if(e<0)throw new Error('this file is not a zip, or it is damaged (no directory at its end)');
  const n=u16(tail,e+10),cdSize=u32(tail,e+12),cdOff=u32(tail,e+16);
  if(u16(tail,e+4)!==0||u16(tail,e+6)!==0)throw new Error('this zip is split across several files; join it into one first');
  if(n===0xffff||cdOff===0xffffffff)throw new Error('this zip uses the large-zip format (Zip64), which is not read yet');
  if(cdOff+cdSize>size)throw new Error('this zip is damaged: its directory points past the end of the file');
  if(n>65535||cdSize>64*MB)throw new Error('this zip lists more entries than a mod could need');
  const cd=await read(cdOff,cdSize),entries=[],problems=[];let o=0,total=0;
  for(let k=0;k<n;k++){if(o+46>cd.length||u32(cd,o)!==0x02014b50){problems.push('The zip directory is damaged after '+k+' entries; the rest are left out.');break;}
    const flags=u16(cd,o+8),method=u16(cd,o+10),csize=u32(cd,o+20),usize=u32(cd,o+24),nl=u16(cd,o+28),xl=u16(cd,o+30),cl=u16(cd,o+32),attr=u32(cd,o+38),loc=u32(cd,o+42);
    const nameB=cd.subarray(o+46,o+46+nl);o+=46+nl+xl+cl;
    const raw=flags&0x800?new TextDecoder().decode(nameB):(root.RabText?root.RabText.decode(nameB,'cp437'):String.fromCharCode(...nameB));   /* names not marked UTF-8 are in the old DOS code page */
    const dir=/\/$/.test(raw),path=cleanPath(raw),link=((attr>>>16)&0xF000)===0xA000;
    const ent={path:path||raw,size:usize,csize,method,dir,link,bad:null};
    if(!path)ent.bad='its path leaves the zip\'s own folder';
    else if(link)ent.bad='it is a link, and links are never followed';
    else if(flags&1)ent.bad='it is encrypted';
    else if(method!==0&&method!==8)ent.bad='it is packed in a way that is not read (method '+method+')';
    else if(!dir&&usize>maxFile)ent.bad='it is larger than '+Math.round(maxFile/MB)+' MB';
    else if(!dir&&csize>0&&usize/csize>maxRatio&&usize>MB)ent.bad='it would unpack to far more than its packed size';
    else if(!dir&&(total+=usize)>maxTotal)ent.bad='the zip would unpack to more than '+Math.round(maxTotal/MB)+' MB';
    if(ent.bad)problems.push(raw+' was left out: '+ent.bad+'.');
    ent.read=async()=>{if(ent.bad)throw new Error(raw+' was left out: '+ent.bad);if(dir)return new Uint8Array(0);
      const h=await read(loc,30);if(u32(h,0)!==0x04034b50)throw new Error(raw+': damaged entry in the zip');
      const data=await read(loc+30+u16(h,26)+u16(h,28),csize);const out=method===0?data:await inflate(data,Math.min(usize,maxFile));
      if(out.length!==usize)throw new Error(raw+': unpacked to the wrong size');return out;};
    /* blob(tick): the same as a Blob, unpacked as a stream (the browser may keep a large result on disk, not in memory);
       tick(bytesSoFar) is told as it goes, for a progress bar */
    ent.blob=async tick=>{if(ent.bad)throw new Error(raw+' was left out: '+ent.bad);if(dir)return new Blob([]);
      const h=await read(loc,30);if(u32(h,0)!==0x04034b50)throw new Error(raw+': damaged entry in the zip');
      const at=loc+30+u16(h,26)+u16(h,28),part=blob.slice(at,at+csize);
      if(method===0){if(part.size!==usize)throw new Error(raw+': damaged entry in the zip');if(tick)tick(usize);return part;}
      const DS=root.DecompressionStream;if(!DS)throw new Error('this browser cannot unpack zipped files');
      const lim=Math.min(usize,maxFile);let n=0;
      const count=new TransformStream({transform(c,ctl){n+=c.length;if(n>lim){ctl.error(new Error(raw+': it unpacks to more than it says it holds'));return;}if(tick)tick(n);ctl.enqueue(c);}});
      const out=await new Response(part.stream().pipeThrough(new DS('deflate-raw')).pipeThrough(count)).blob();
      if(out.size!==usize)throw new Error(raw+': unpacked to the wrong size');return out;};
    entries.push(ent);}
  return {entries:entries.filter(x=>!x.bad),problems};}
/* ---------- writing: a stored zip, with each file's CRC-32 ---------- */
let CRC=null;
function crc32(b){if(!CRC){CRC=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;CRC[n]=c>>>0;}}
  let c=0xffffffff;for(let i=0;i<b.length;i++)c=CRC[(c^b[i])&255]^(c>>>8);return (c^0xffffffff)>>>0;}
function make(files){const enc=s=>typeof s==='string'?new TextEncoder().encode(s):s,parts=[],dir=[];let off=0;
  const put=(a,o,v,n)=>{for(let i=0;i<n;i++)a[o+i]=(v>>>(8*i))&255;};
  for(const f of files){const path=cleanPath(String(f.path||''));if(!path)throw new Error(f.path+' is not a path a zip can hold');
    const name=enc(path),data=enc(f.data==null?'':f.data),crc=crc32(data),h=new Uint8Array(30);
    put(h,0,0x04034b50,4);put(h,4,20,2);put(h,6,0x800,2);put(h,8,0,2);put(h,14,crc,4);put(h,18,data.length,4);put(h,22,data.length,4);put(h,26,name.length,2);   /* 0x800: the name is UTF-8 */
    const c=new Uint8Array(46);put(c,0,0x02014b50,4);put(c,4,20,2);put(c,6,20,2);put(c,8,0x800,2);put(c,16,crc,4);put(c,20,data.length,4);put(c,24,data.length,4);put(c,28,name.length,2);put(c,42,off,4);
    parts.push(h,name,data);dir.push(c,name);off+=30+name.length+data.length;}
  let dlen=0;for(const d of dir)dlen+=d.length;const end=new Uint8Array(22);put(end,0,0x06054b50,4);put(end,8,files.length,2);put(end,10,files.length,2);put(end,12,dlen,4);put(end,16,off,4);
  const all=[...parts,...dir,end],out=new Uint8Array(all.reduce((a,x)=>a+x.length,0));let p=0;for(const x of all){out.set(x,p);p+=x.length;}return out;}
const api={open,cleanPath,make,crc32};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabZip=api;
})(typeof window!=='undefined'?window:globalThis);
