/* Rabblings engine: MechWarrior 2, the player's files wherever they lie: a folder, or the CD's image (.bin, .iso) with
   its list of tracks (.cue). Big files (films, large pictures) are read when they are asked for, never before. Our own code.
     await MWDISC.open(by) -> {has(NAME), read(NAME) -> Uint8Array | null, names(), track(n) -> Int16Array | null, said}
       by: Map of NAME -> {size, read() -> bytes, blob?}; said: what could not be read, in words */
(function(root){
'use strict';
const node=typeof module!=='undefined'&&module.exports,I=()=>node?require('../import/iso.js'):root.RabIso,Q=()=>node?require('../import/cue.js'):root.RabCue;
const LONGEST=15*60*44100*4;                       /* no song is longer than a quarter of an hour */
async function open(by){const at=new Map(),said=[];let image=null,imageName='',tracks=[];
  for(const [n,x] of by)at.set(n,{size:x.size,read:x.read});
  const blobs=n=>{const x=by.get(n);if(x&&x.blob)return x.blob;return image&&/\.(BIN|IMG|GOG|ISO)$/.test(n)?image:null;};
  const discs=[...by].filter(([n,x])=>/\.(BIN|IMG|ISO|GOG)$/.test(n)&&x.size>1<<20).sort((a,b)=>b[1].size-a[1].size);
  for(const [n,x] of discs){try{const b=x.blob||new Blob([await x.read()]),D=await I().openIso(b);image=b;imageName=n;
      /* the same name may lie in several folders of a disc: the game's own folder goes first */
      for(const p of [...D.files.keys()].sort((a,b)=>rank(a)-rank(b))){const f=D.files.get(p),s=p.split('/').pop();if(!at.has(s))at.set(s,{size:f.size,read:()=>D.get(p)});}break;}
    catch(e){said.push(n+': '+e.message+'.');}}
  for(const [n,x] of by)if(/\.CUE$/.test(n)&&x.size<1<<20&&!tracks.length)try{tracks=Q().read(new TextDecoder('latin1').decode(await x.read()));}catch(e){said.push(n+': '+e.message+'.');}
  if(image)said.length=0;
  return {said,image:imageName,has:n=>at.has(n),size:n=>at.has(n)?at.get(n).size:0,names:()=>[...at.keys()],read:async n=>{const x=at.get(n);return x?x.read():null;},
    songs:tracks.filter(t=>t.audio).map(t=>t.n),
    async track(n){const b=Q()&&Q().audio(tracks,n,blobs);if(!b)return null;const s=new Uint8Array(await b.slice(0,LONGEST).arrayBuffer());return new Int16Array(s.buffer,0,s.byteLength>>2<<1);}};}
const rank=p=>/^(GBL|MECH2|MW2)\//.test(p)?0:/^SMK\//.test(p)?1:p.includes('/')?3:2;
const api={open};
if(node)module.exports=api;else root.MWDISC=api;
})(typeof window!=='undefined'?window:globalThis);
