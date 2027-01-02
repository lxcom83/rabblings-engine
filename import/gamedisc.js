/* Rabblings engine: a player's files wherever they lie: the game's folder, a zip (or .rar, where import/rar.js is loaded) of it, or the image of its CD (.iso, .gog, .img, or .bin with its .cue).
   Nothing big is read before it is asked for, so films, voices and music cost no memory until they are heard. Our own code, shared.
     await RabGameDisc.open(files, {rank, longest, zip, iso, cue, decode}) -> D
         files:   [File] (a folder's files keep their folder, webkitRelativePath or .path), or a Map of NAME -> {size, read() -> bytes, blob?}
         rank:    optional, (path) -> number: where a name lies in several folders of the disc, the lowest goes first (else the disc's own order)
         longest: optional, seconds: no song is read further than this (1200)
         zip, iso, cue: optional, the readers (import/zip.js, iso.js, cue.js); found by themselves where they are loaded
         decode:  optional, (bytes) -> Int16Array: for songs that lie beside the game as files, as shops sell some CD games: TRACK02.OGG, track 3.mp3 ...
                  (.ogg, .mp3, .flac, .wav). The number is the CD's own. Found by itself in a browser. They are used when there is no track list
     D.has(path), D.size(path), await D.read(path) -> bytes | null     path: 'WORLDS/HOME.LIB' or just 'HOME.LIB', in any case; the last folder counts
     D.names()       every file's own name, upper case
     D.songs         [numbers] of the CD's sound tracks;   D.tracks: how many;   await D.track(n) -> Int16Array (stereo, 44100) | null
     D.image         the name of the disc image read, or ''
     D.said          [words] what could not be read */
(function(root){
'use strict';
const node=typeof module!=='undefined'&&module.exports,find=(own,name,file)=>own||root[name]||(node?require(file):null);
const DISC=/\.(BIN|IMG|ISO|GOG)$/;
const SONG=/\.(OGG|FLAC|MP3|WAV)$/i;
async function open(files,o){o=o||{};const iso=find(o.iso,'RabIso','./iso.js'),cue=find(o.cue,'RabCue','./cue.js'),zip=find(o.zip,'RabZip','./zip.js'),by=new Map(),said=[],discs=[],cues=[],blobs=new Map();let image=null,imageName='',tracks=[];
  const no=(n,e)=>said.push(n+': '+String(e.message||e).replace(/\.?$/,'.'));const put=(p,x)=>{const q=p.toUpperCase().replace(/\\/g,'/').split('/'),n=q.pop(),k=q.length?q.pop()+'/'+n:n;if(!by.has(k))by.set(k,x);if(!by.has(n))by.set(n,x);};
  const take=(p,x)=>{const n=p.toUpperCase().replace(/\\/g,'/').split('/').pop();if(DISC.test(n)&&x.size>1<<20)discs.push({n,x});else if(/\.CUE$/.test(n)&&x.size<1<<20)cues.push({n,x});put(p,x);if(x.blob)blobs.set(n,x.blob);};
  if(files instanceof Map)for(const [n,x] of files)take(n,x);
  else for(const f of files){if(/\.zip$/i.test(f.name)){if(!zip){said.push(f.name+' cannot be opened here. Unpack it first.');continue;}try{const Z=await zip.open(f);for(const e of Z.entries)if(!e.dir)take(e.path,{size:e.size,read:e.read});}catch(e){no(f.name,e);}}
    else if(/\.rar$/i.test(f.name)&&root.RabRar){try{const Z=await root.RabRar.open(f);for(const e of Z.entries)if(!e.dir)take(e.path,{size:e.size,read:e.read,unpack:e.blob});}catch(e){no(f.name,e);}}
    else if(/\.rar$|\.7z$/i.test(f.name))said.push(f.name+' cannot be opened here. Unpack it first, then choose the folder or the files in it.');
    else take(f.webkitRelativePath||f.path||f.name,{size:f.size,blob:f,read:async()=>new Uint8Array(await f.arrayBuffer())});}
  /* the largest image that can be read is the game's; the others may hold its sound tracks */
  discs.sort((a,b)=>b.x.size-a.x.size);
  for(const d of discs){if(image)break;try{if(!iso)throw new Error('CD images cannot be read here');const b=d.x.blob||(d.x.unpack?await d.x.unpack():new Blob([await d.x.read()])),D=await iso.openIso(b);blobs.set(d.n,b);image=b;imageName=d.n;
      let paths=[...D.files.keys()];if(o.rank)paths.sort((a,b)=>o.rank(a)-o.rank(b));for(const p of paths)put(p,{size:D.files.get(p).size,read:()=>D.get(p)});}
    catch(e){no(d.n,e);}}
  for(const c of cues)if(!tracks.length&&cue)try{tracks=cue.read(new TextDecoder('latin1').decode(await c.x.read()));}catch(e){no(c.n,e);}
  for(const d of discs)if(!blobs.has(d.n)&&tracks.some(t=>t.audio&&t.file===d.n))try{blobs.set(d.n,new Blob([await d.x.read()]));}catch(e){no(d.n,e);}
  const get=p=>{const q=p.toUpperCase().replace(/\\/g,'/').split('/'),n=q.pop();return q.length&&by.get(q.pop()+'/'+n)||by.get(n);};
  /* a track list may speak of its image by a name the player has changed since */
  const blob=n=>blobs.get(n)||(DISC.test(n)?image:null),loose=new Map();let songs=tracks.filter(t=>t.audio).map(t=>t.n);
  if(!songs.length){for(const k of by.keys()){const m=/^TRACK[ _-]?(\d{1,2})\.(OGG|FLAC|MP3|WAV)$/.exec(k);if(m&&+m[1]&&!loose.has(+m[1]))loose.set(+m[1],by.get(k));}songs=[...loose.keys()].sort((a,b)=>a-b);}
  const most=(o.longest||1200)*44100*4;
  return {said,image:imageName,songs,tracks:songs.length,has:p=>!!get(p),size:p=>{const x=get(p);return x?x.size:0;},names:()=>[...by.keys()].filter(k=>!k.includes('/')),read:async p=>{const x=get(p);return x?x.read():null;},
    async track(n){if(loose.size){const x=loose.get(n);return x?(o.decode||decoded)(await x.read()):null;}const t=tracks.find(q=>q.n===n&&q.audio);if(t&&SONG.test(t.file)){const x=get(t.file);return x?(o.decode||decoded)(await x.read()):null;}/* a track list may name packed songs */const b=cue&&cue.audio(tracks,n,blob);if(!b)return null;const s=new Uint8Array(await b.slice(0,most).arrayBuffer());return new Int16Array(s.buffer,0,s.byteLength>>2<<1);}};}
/* a song file, by the browser's own decoder, at the CD's rate */
async function decoded(b){const A=root.OfflineAudioContext||root.webkitOfflineAudioContext;if(!A)throw new Error('This browser cannot play the song files beside the game.');let q;try{q=await new A(2,1,44100).decodeAudioData(b.slice().buffer);}catch(e){throw new Error('This browser cannot play this song file.');}
  const L=q.getChannelData(0),R=q.numberOfChannels>1?q.getChannelData(1):L,s=new Int16Array(L.length*2);for(let i=0;i<L.length;i++){s[2*i]=Math.max(-1,Math.min(1,L[i]))*32767;s[2*i+1]=Math.max(-1,Math.min(1,R[i]))*32767;}return s;}
const api={open};
if(node)module.exports=api;else root.RabGameDisc=api;
})(typeof self!=='undefined'?self:this);
