/* World of Xeen's spoken lines, from the player's own CD tracks: the MUSIC folder of GOG's copy (xeen02.ogg to xeen31.ogg are disc one, xeen32.ogg to xeen60.ogg
   disc two), or the sound tracks of his own disc images (ui/loadscreen.js hands them on; which disc is which is told by how long its tracks are, or by its name). The maps' scripts say which track and from when to when (command 60: read by us from the CD's program at 210b:23d0 and
   37b7:0857, and heard in DOSBox-X, which plays the same stretch of the same track). Nothing is read until a line is spoken. Our own code.
     const s=XeenSpeech.create({on:()=>true}); s.add(file); s.line('clouds',[23,111,4,219,9],28); s.speaking(); s.stop() */
(function(root){
'use strict';
/* a time in the scripts: minutes, seconds and hundredths written as one number; tracks past 99 carry on past 65535 */
const clock=n=>Math.floor(n/10000)*60+Math.floor(n%10000/100)+n%100/100;
/* (game) 09cc:000f: Clouds is played with disc one in the drive, the Darkside with disc two, but for these of its maps, for which the program asks for disc one again:
   there speak Ellinger (56, track 31) and the people of 73, 75, 86, 87, 126 and 129 */
const FIRST=new Set([53,54,55,56,73,74,75,76,77,83,84,85,86,87,88,125,126,127,129]);
const disc=(side,map)=>side==='dark'&&!FIRST.has(map)?2:1;
/* how long the tracks of the two discs are, from track 2 on, in seconds (measured); disc two's track 31 is on no copy we have */
const LONG=[[153,20,44,26,45,135,15,12,93,59,19,58,42,6,194,95,34,232,8,79,108,45,144,80,252,59,47,41,362,373],[168,66,78,115,180,84,161,141,183,86,90,128,174,30,99,135,193,205,36,145,54,267,182,203,229,30,95,17,274]];
/* tracks: a Map number -> File of plain samples; how many of them are as long as disc one's, and as disc two's */
const alike=t=>LONG.map(L=>{let n=0;for(const [k,f] of t)if(f.track&&f.track.raw&&L[k-2]&&Math.abs(f.size/176400-L[k-2])<4)n++;return n;});
function which(d,t){const [a,b]=alike(t);if(a!==b&&Math.max(a,b)>=3)return a>b?1:2;for(const s of [d.label,d.name]){const m=/(?:^|[^0-9])([12])(?![0-9])/.exec(s||'');if(m)return +m[1];}return 0;}
/* plain samples need a header before a browser plays them */
function wav(n){const b=new Uint8Array(44),v=new DataView(b.buffer),s=(o,t)=>{for(let i=0;i<t.length;i++)b[o+i]=t.charCodeAt(i);};s(0,'RIFF');v.setUint32(4,36+n,true);s(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,44100,true);v.setUint32(28,176400,true);v.setUint16(32,4,true);v.setUint16(34,16,true);s(36,'data');v.setUint32(40,n,true);return b;}
function where(side,p,map){let track=p[0],a=p[1]|p[2]<<8,b=p[3]|p[4]<<8;if(track>99){track-=100;if(a<60000)a+=65535;if(b<60000)b+=65535;}return {file:'xeen'+String(disc(side,map)===2?track+30:track).padStart(2,'0')+'.ogg',from:Math.max(0,clock(a)-1/3),to:clock(b)};}   /* the drive starts a third of a second early */
function create(o){const discs=new Map(),files=new Map(),urls=new Map(),doc=root.document;let el=null,now=null,timer=0,turn=0,tries=0,menu=false;   /* now: what is being said: {to, begun} */
 /* the tracks of the discs take their places once all of them are in; a file of the MUSIC folder goes before them */
 function place(){if(!discs.size)return;const L=[...discs].map(([d,t])=>[which(d,t),t]);discs.clear();const free=[1,2].filter(n=>!L.some(x=>x[0]===n));for(const x of L){const n=x[0]||(L.length===1&&x[1].size===29?2:free.shift());if(!n)continue;
   for(const [k,f] of x[1]){const nm='xeen'+String(n===2?k+30:k).padStart(2,'0')+'.ogg',had=files.get(nm);if(!had||had.track)files.set(nm,f);}}}
 function add(f){if(f.track){const d=f.track.disc;if(!discs.has(d))discs.set(d,new Map());discs.get(d).set(f.track.n,f);return true;}
  const n=(f.name||'').toLowerCase();if(!/^xeen\d\d\.ogg$/.test(n))return false;files.set(n,f);if(urls.has(n)){URL.revokeObjectURL(urls.get(n));urls.delete(n);}return true;}
 function stop(){turn++;now=null;clearTimeout(timer);if(el){try{el.pause();}catch(e){}}}
 /* the track goes on into the next line, so a line ends by the sound's own place in it, looked at when that ought to be reached. The game's clock has no say:
    it falls behind on a slow device and stands still on a hidden page, and the sound does neither */
 function watch(){clearTimeout(timer);const L=now;if(!L||!L.begun)return;const left=L.to-el.currentTime;if(left<=.01||el.ended||el.paused){stop();return;}timer=setTimeout(watch,Math.min(left*1000,500));}
 /* the Rabblings menu and a hidden page both hold a line where it is; with neither, it goes on (or begins, when its file came meanwhile) */
 function settle(){const L=now,mine=turn;if(!L||!L.ready)return;if(menu||doc&&doc.hidden){clearTimeout(timer);if(!el.paused)el.pause();return;}
  if(!L.begun){L.begun=true;el.currentTime=L.from;}if(!el.paused){watch();return;}const a=++tries,r=el.play();   /* a pause makes the browser refuse the play before it, and that can be told after the line has gone on again: only the latest counts */
  if(r&&r.then)r.then(()=>{if(mine===turn&&a===tries)watch();}).catch(()=>{if(mine===turn&&a===tries&&!menu&&!(doc&&doc.hidden))stop();});else watch();}
 if(doc&&doc.addEventListener)doc.addEventListener('visibilitychange',settle);
 function line(side,p,map){stop();place();if(!o.on()||(side!=='clouds'&&side!=='dark'))return false;const w=where(side,p,map),f=files.get(w.file);if(!f||w.to<=w.from)return false;const mine=turn;
  if(!urls.has(w.file))urls.set(w.file,URL.createObjectURL(f.track&&f.track.raw?new Blob([wav(f.size),f],{type:'audio/wav'}):f.bytes instanceof Uint8Array?new Blob([f.bytes],{type:'audio/ogg'}):f));el=el||new Audio();
  now={from:w.from,to:w.to};const go=()=>{if(mine===turn){now.ready=true;settle();}};
  if(el.dataset.file!==w.file){el.dataset.file=w.file;el.src=urls.get(w.file);}if(el.readyState>0)go();else el.addEventListener('loadedmetadata',go,{once:true});return true;}
 function hold(){menu=true;settle();}function go(){menu=false;settle();}
 return {hold,go,add,line,stop,speaking:()=>!!now&&!!now.begun&&!el.ended&&el.currentTime<now.to,get has(){place();return files.size;},get playing(){return el&&!el.paused?{file:el.dataset.file,at:el.currentTime}:null;}};}
const XeenSpeech={create,where,which,wav,LONG};
if(typeof module!=='undefined'&&module.exports)module.exports=XeenSpeech;else root.XeenSpeech=XeenSpeech;
})(typeof self!=='undefined'?self:this);
