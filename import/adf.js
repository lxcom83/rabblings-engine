/* Rabblings Engine: reads Amiga floppy disks kept as .adf images. Our own code, shared by any game that came on Amiga disks.
   Written from the published layout of AmigaDOS disks (old and fast file system), 512-byte blocks, all numbers big-endian.
     RabAdf.open(bytes)     -> {name, kind:'OFS'|'FFS'|'NDOS', boot:bool, files: Map "FOLDER/NAME" (upper case) -> {name, size, date, head},
                                get(path) -> Uint8Array | null, problems:[text], blocks}
                            a disk that keeps no files of its own (NDOS: the game reads the disk track by track) has an empty list;
                            .blocks is always the raw disk, and track(n) its 11 (or 22) blocks of 512
     RabAdf.is(bytes)       true when it has the size of an Amiga disk */
(function(root){
'use strict';
const BS=512,u32=(b,o)=>(b[o]<<24|b[o+1]<<16|b[o+2]<<8|b[o+3])>>>0,i32=(b,o)=>b[o]<<24|b[o+1]<<16|b[o+2]<<8|b[o+3];
const is=b=>b.length===901120||b.length===1802240;
/* names are Latin-1 */
const text=(b,o,max)=>{let s='';const n=Math.min(b[o],max);for(let i=1;i<=n;i++)s+=String.fromCharCode(b[o+i]);return s;};
/* a block's longs add up to nothing when it is sound */
function sound(b,n){let t=0;for(let o=n*BS;o<(n+1)*BS;o+=4)t=(t+u32(b,o))>>>0;return t===0;}
function open(b){if(!is(b))throw new Error('this is not an Amiga disk image (.adf): it should be 901,120 bytes long');
  const N=b.length/BS,rootAt=N/2,files=new Map(),problems=[],D={name:'',kind:'NDOS',boot:false,files,problems,blocks:b,track:n=>b.subarray(n*(N/160)*BS,(n+1)*(N/160)*BS),get};
  const dos=b[0]===68&&b[1]===79&&b[2]===83;let fast=!!(b[3]&1);
  {let t=0;for(let o=0;o<1024;o+=4)if(o!==4){t+=u32(b,o);if(t>4294967295)t=t-4294967295;}D.boot=dos&&((~t)>>>0)===u32(b,4)&&u32(b,12)!==0;}
  const R=rootAt*BS;if(u32(b,R)!==2||i32(b,R+BS-4)!==1){if(!dos)return D;problems.push('the disk has no list of files where one should be');return D;}
  D.kind=fast?'FFS':'OFS';D.name=text(b,R+BS-80,30);if(!sound(b,rootAt))problems.push('the list of files is damaged');
  const seen=new Set();
  function folder(at,path,depth){if(depth>16)return;for(let i=0;i<72;i++){let n=u32(b,at*BS+24+i*4);
    while(n){if(n>=N||seen.has(n)){problems.push('a file list goes in a circle or off the disk in '+(path||'the top folder'));break;}seen.add(n);
      const o=n*BS,kind=i32(b,o+BS-4),name=text(b,o+BS-80,30),p=path+name;if(u32(b,o)!==2){problems.push(p+': not a file or folder');break;}if(!sound(b,n))problems.push(p+': its heading is damaged');
      if(kind===2)folder(n,p+'/',depth+1);else if(kind===-3)files.set(p.toUpperCase(),{name:p,size:u32(b,o+BS-188),head:n,date:[u32(b,o+BS-92),u32(b,o+BS-88),u32(b,o+BS-84)]});
      n=u32(b,o+BS-16);}}}
  folder(rootAt,'',0);
  function get(path){const f=files.get(String(path).toUpperCase());if(!f)return null;/* a damaged disk may claim any size: no file is larger than its disk */
    const size=Math.min(f.size,b.length),out=new Uint8Array(size);let w=0,h=f.head;const was=new Set();
    while(h&&w<size){if(h>=N||was.has(h)){problems.push(f.name+': its parts go in a circle');break;}was.add(h);const o=h*BS,n=Math.min(72,u32(b,o+8));
      for(let i=0;i<n&&w<size;i++){const d=u32(b,o+BS-204-i*4);if(!d||d>=N){problems.push(f.name+': a part lies off the disk');return out.subarray(0,w);}
        let a=d*BS,len=Math.min(BS,size-w);if(!fast){if(u32(b,a)!==8||!sound(b,d))problems.push(f.name+': part '+(was.size-1)*72+i+' is damaged');len=Math.min(488,u32(b,a+12),size-w);a+=24;}
        out.set(b.subarray(a,a+len),w);w+=len;}
      h=u32(b,o+BS-8);}
    if(w<f.size)problems.push(f.name+': only '+w+' of '+f.size+' bytes are there');return out.subarray(0,w);}
  return D;}
const api={open,is};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAdf=api;
})(typeof self!=='undefined'?self:this);
