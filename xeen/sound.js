// ---------- World of Xeen sound: the game's own .voc sound effects, read from the player's CC files ----------
// Our own code. A .voc file ("Creative Voice File") is a header, then blocks: 1 = sound (rate byte, codec, 8-bit
// unsigned samples), 2 = more samples at the same rate, 9 = sound with its rate given in full, 0 = end.
// Which sound goes with what follows the game: each monster's attack sound is named in its record (xeen.mon),
// a blow that lands plays pow1-5.voc, a miss miss.voc, a hero going down unnh.voc.
(function(root){
'use strict';
function readVoc(b){
 if(!b||b.length<26||String.fromCharCode(...b.subarray(0,19))!=='Creative Voice File')return null;
 let p=b[20]|b[21]<<8,rate=11025;const parts=[];
 while(p<b.length){const t=b[p];if(t===0)break;const len=b[p+1]|b[p+2]<<8|b[p+3]<<16,d=p+4;if(d+len>b.length+1)break;
  if(t===1){rate=Math.round(1000000/(256-b[d]));if(b[d+1]===0)parts.push(b.subarray(d+2,Math.min(b.length,d+len)));}
  else if(t===2)parts.push(b.subarray(d,Math.min(b.length,d+len)));
  else if(t===9){rate=b[d]|b[d+1]<<8|b[d+2]<<16|b[d+3]<<24;const bits=b[d+4],ch=b[d+5],codec=b[d+6]|b[d+7]<<8;if(bits===8&&ch===1&&codec===0)parts.push(b.subarray(d+12,Math.min(b.length,d+len)));}
  p=d+len;}
 let n=0;for(const q of parts)n+=q.length;if(!n)return null;const s=new Float32Array(n);let k=0;
 for(const q of parts)for(let i=0;i<q.length;i++)s[k++]=(q[i]-128)/128;
 return {rate:Math.max(3000,Math.min(48000,rate)),samples:s};}

function create(opts){
 const get=opts.get;let on=opts.on!==false,ac=null,master=null;const cache=new Map(),last=new Map();
 function audio(){if(!ac){try{ac=new (root.AudioContext||root.webkitAudioContext)();master=ac.createGain();master.gain.value=on?.7:0;master.connect(ac.destination);}catch(e){return null;}}
  if(ac.state==='suspended')ac.resume();return ac;}
 /* browsers start sound only from a tap, click or key (Safari only from the end of a tap), so keep listening until it runs */
 const EV=['pointerdown','pointerup','touchend','click','keydown'];
 function unlock(){const a=audio();if(a&&a.state==='running')for(const e of EV)root.removeEventListener(e,unlock,true);}
 if(root.addEventListener)for(const e of EV)root.addEventListener(e,unlock,true);
 function buffer(name){if(cache.has(name))return cache.get(name);let buf=null;
  try{const v=readVoc(get(name.toLowerCase()+'.voc'));const a=v&&audio();if(a){buf=a.createBuffer(1,v.samples.length,v.rate);buf.getChannelData(0).set(v.samples);}}catch(e){buf=null;}
  cache.set(name,buf);return buf;}
 /* the same sound over and over in a moment (six heroes struck at once) plays once; false when the files don't have it */
 function play(name,vol){if(!on||!name)return true;const t=performance.now();if(t-(last.get(name)||0)<90)return true;
  const a=audio();if(!a)return true;const buf=buffer(name);if(!buf)return false;last.set(name,t);const s=a.createBufferSource(),g=a.createGain();s.buffer=buf;g.gain.value=vol==null?1:vol;s.connect(g);g.connect(master);s.start();return true;}
 /* how long a sound lasts, in seconds (0: not there, or sound is off) */
 function seconds(name){if(!on)return 0;const b=buffer(name);return b?b.duration:0;}
 /* one voice of a film: given the bytes itself, and can be stopped. {stop, seconds}, or null where there is no sound */
 function voice(key,bytes){const a=on&&audio();if(!a)return null;let b=cache.get(key);if(b===undefined){b=null;try{const v=readVoc(bytes());if(v){b=a.createBuffer(1,v.samples.length,v.rate);b.getChannelData(0).set(v.samples);}}catch(e){}if(cache.size>200)cache.clear();cache.set(key,b);}if(!b)return null;
  const s=a.createBufferSource();s.buffer=b;s.connect(master);s.start();return {seconds:b.duration,stop(){try{s.stop();}catch(e){}}};}
 function setOn(v){on=!!v;if(master)master.gain.value=on?.7:0;}
 function reset(){cache.clear();}
 return {play,seconds,voice,setOn,reset,get on(){return on;}};}
const XeenSound={readVoc,create};
if(typeof module!=='undefined'&&module.exports)module.exports=XeenSound;else root.XeenSound=XeenSound;
})(typeof self!=='undefined'?self:this);
