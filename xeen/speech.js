/* World of Xeen's spoken lines, from the player's own CD tracks (the MUSIC folder of GOG's copy: xeen02.ogg to xeen31.ogg are disc one, Clouds; xeen32.ogg to
   xeen60.ogg disc two, Darkside). The maps' scripts say which track and from when to when (command 60: read by us from the CD's program at 210b:23d0 and
   37b7:0857, and heard in DOSBox-X, which plays the same stretch of the same track). Nothing is read until a line is spoken. Our own code.
     const s=XeenSpeech.create({on:()=>true}); s.add(file); s.line('clouds',[23,111,4,219,9]); s.speaking(); s.stop() */
(function(root){
'use strict';
/* a time in the scripts: minutes, seconds and hundredths written as one number; tracks past 99 carry on past 65535 */
const clock=n=>Math.floor(n/10000)*60+Math.floor(n%10000/100)+n%100/100;
function where(side,p){let track=p[0],a=p[1]|p[2]<<8,b=p[3]|p[4]<<8;if(track>99){track-=100;if(a<60000)a+=65535;if(b<60000)b+=65535;}return {file:'xeen'+String(side==='dark'?track+30:track).padStart(2,'0')+'.ogg',from:Math.max(0,clock(a)-1/3),to:clock(b)};}   /* the drive starts a third of a second early */
function create(o){const files=new Map(),urls=new Map(),doc=root.document;let el=null,now=null,timer=0,turn=0,tries=0,menu=false;   /* now: what is being said: {to, begun} */
 function add(f){const n=(f.name||'').toLowerCase();if(!/^xeen\d\d\.ogg$/.test(n))return false;files.set(n,f);if(urls.has(n)){URL.revokeObjectURL(urls.get(n));urls.delete(n);}return true;}
 function stop(){turn++;now=null;clearTimeout(timer);if(el){try{el.pause();}catch(e){}}}
 /* the track goes on into the next line, so a line ends by the sound's own place in it, looked at when that ought to be reached. The game's clock has no say:
    it falls behind on a slow device and stands still on a hidden page, and the sound does neither */
 function watch(){clearTimeout(timer);const L=now;if(!L||!L.begun)return;const left=L.to-el.currentTime;if(left<=.01||el.ended||el.paused){stop();return;}timer=setTimeout(watch,Math.min(left*1000,500));}
 /* the Rabblings menu and a hidden page both hold a line where it is; with neither, it goes on (or begins, when its file came meanwhile) */
 function settle(){const L=now,mine=turn;if(!L||!L.ready)return;if(menu||doc&&doc.hidden){clearTimeout(timer);if(!el.paused)el.pause();return;}
  if(!L.begun){L.begun=true;el.currentTime=L.from;}if(!el.paused){watch();return;}const a=++tries,r=el.play();   /* a pause makes the browser refuse the play before it, and that can be told after the line has gone on again: only the latest counts */
  if(r&&r.then)r.then(()=>{if(mine===turn&&a===tries)watch();}).catch(()=>{if(mine===turn&&a===tries&&!menu&&!(doc&&doc.hidden))stop();});else watch();}
 if(doc&&doc.addEventListener)doc.addEventListener('visibilitychange',settle);
 function line(side,p){stop();if(!o.on()||(side!=='clouds'&&side!=='dark'))return false;const w=where(side,p),f=files.get(w.file);if(!f||w.to<=w.from)return false;const mine=turn;
  if(!urls.has(w.file))urls.set(w.file,URL.createObjectURL(f.bytes instanceof Uint8Array?new Blob([f.bytes],{type:'audio/ogg'}):f));el=el||new Audio();
  now={from:w.from,to:w.to};const go=()=>{if(mine===turn){now.ready=true;settle();}};
  if(el.dataset.file!==w.file){el.dataset.file=w.file;el.src=urls.get(w.file);}if(el.readyState>0)go();else el.addEventListener('loadedmetadata',go,{once:true});return true;}
 function hold(){menu=true;settle();}function go(){menu=false;settle();}
 return {hold,go,add,line,stop,speaking:()=>!!now&&!!now.begun&&!el.ended&&el.currentTime<now.to,get has(){return files.size;},get playing(){return el&&!el.paused?{file:el.dataset.file,at:el.currentTime}:null;}};}
const XeenSpeech={create,where};
if(typeof module!=='undefined'&&module.exports)module.exports=XeenSpeech;else root.XeenSpeech=XeenSpeech;
})(typeof self!=='undefined'?self:this);
