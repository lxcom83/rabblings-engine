/* World of Xeen's spoken lines, from the player's own CD tracks (the MUSIC folder of GOG's copy: xeen02.ogg to xeen31.ogg are disc one, Clouds; xeen32.ogg to
   xeen60.ogg disc two, Darkside). The maps' scripts say which track and from when to when (command 60: read by us from the CD's program at 210b:23d0 and
   37b7:0857, and heard in DOSBox-X, which plays the same stretch of the same track). Nothing is read until a line is spoken. Our own code.
     const s=XeenSpeech.create({on:()=>true}); s.add(file); s.line('clouds',[23,111,4,219,9]); s.speaking(); s.stop() */
(function(root){
'use strict';
/* a time in the scripts: minutes, seconds and hundredths written as one number; tracks past 99 carry on past 65535 */
const clock=n=>Math.floor(n/10000)*60+Math.floor(n%10000/100)+n%100/100;
function where(side,p){let track=p[0],a=p[1]|p[2]<<8,b=p[3]|p[4]<<8;if(track>99){track-=100;if(a<60000)a+=65535;if(b<60000)b+=65535;}return {file:'xeen'+String(side==='dark'?track+30:track).padStart(2,'0')+'.ogg',from:Math.max(0,clock(a)-1/3),to:clock(b)};}   /* the drive starts a third of a second early */
function create(o){const files=new Map(),urls=new Map();let el=null,until=0,timer=0,turn=0,due=null,waiting=false;
 function add(f){const n=(f.name||'').toLowerCase();if(!/^xeen\d\d\.ogg$/.test(n))return false;files.set(n,f);if(urls.has(n)){URL.revokeObjectURL(urls.get(n));urls.delete(n);}return true;}
 function stop(){turn++;due=null;XeenClock.cancel(timer);until=0;if(el){try{el.pause();}catch(e){}}}
 function line(side,p){stop();if(!o.on()||(side!=='clouds'&&side!=='dark'))return false;const w=where(side,p),f=files.get(w.file);if(!f||w.to<=w.from)return false;const mine=turn;
  if(!urls.has(w.file))urls.set(w.file,URL.createObjectURL(f.bytes instanceof Uint8Array?new Blob([f.bytes],{type:'audio/ogg'}):f));el=el||new Audio();
  const go=()=>{if(mine!==turn)return;if(XeenClock.held){due=go;return;}   /* its file came while the Rabblings menu was open: it begins when the game goes on */
   el.currentTime=w.from;const r=el.play();if(r&&r.catch)r.catch(()=>{if(mine===turn&&!XeenClock.held)until=0;});until=XeenClock.now()+(w.to-w.from)*1000;timer=XeenClock.later(()=>{if(mine===turn)stop();},(w.to-w.from)*1000);};
  if(el.dataset.file!==w.file){el.dataset.file=w.file;el.src=urls.get(w.file);}if(el.readyState>0)go();else el.addEventListener('loadedmetadata',go,{once:true});return true;}
 /* the Rabblings menu holds a line where it is, and lets it go on */
 function hold(){waiting=!!el&&!el.paused;if(waiting)el.pause();}function go(){if(due){const f=due;due=null;waiting=false;f();return;}if(waiting&&until){const r=el.play();if(r&&r.catch)r.catch(()=>{});}waiting=false;}
 return {hold,go,add,line,stop,speaking:()=>XeenClock.now()<until,get has(){return files.size;},get playing(){return el&&!el.paused?{file:el.dataset.file,at:el.currentTime}:null;}};}
const XeenSpeech={create,where};
if(typeof module!=='undefined'&&module.exports)module.exports=XeenSpeech;else root.XeenSpeech=XeenSpeech;
})(typeof self!=='undefined'?self:this);
