/* Rabblings Engine: reads CD images (ISO 9660: .iso, or GOG's game.gog) without loading the whole disc. Our own code.
   Shared by any game that comes on a CD image. openIso(blob) gives {files: Map of "FOLDER/NAME.EXT" to {lba,size}, get(path)}. */
(function(root){
'use strict';
const SEC=2048;
async function openIso(blob){
  const read=async(o,n)=>new Uint8Array(await blob.slice(o,o+n).arrayBuffer());
  const pvd=await read(16*SEC,SEC);
  if(String.fromCharCode(...pvd.subarray(1,6))!=='CD001')throw new Error('this file is not a CD image');
  const u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0,files=new Map();
  async function walk(lba,size,path,depth){
    if(depth>8||size>4e6)return;                       /* a damaged disc must not send us round in circles */
    const d=await read(lba*SEC,size);
    for(let o=0;o<d.length;){const n=d[o];if(!n){o=(Math.floor(o/SEC)+1)*SEC;continue;}
      const len=d[o+32],name=String.fromCharCode(...d.subarray(o+33,o+33+len)).split(';')[0].toUpperCase();
      if(!(len===1&&d[o+33]<2)){const L=u32(d,o+2),S=u32(d,o+10);
        if(d[o+25]&2)await walk(L,S,path+name+'/',depth+1);else files.set(path+name,{lba:L,size:S});}
      o+=n;}
  }
  await walk(u32(pvd,158),u32(pvd,166),'',0);
  return {files,get:async p=>{const f=files.get(p.toUpperCase());return f?read(f.lba*SEC,f.size):null;}};
}
if(typeof module!=='undefined'&&module.exports)module.exports={openIso};else root.RabIso={openIso};
})(typeof self!=='undefined'?self:this);
