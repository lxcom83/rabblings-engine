// ---------- World of Xeen sound: the game's own .voc sound effects, read from the player's CC files ----------
// Our own code; the files are read by the engine's shared reader (audio/voc.js) and played by its mixer (audio/mixer.js). A .voc file ("Creative Voice File") is a header, then blocks: 1 = sound (rate byte, codec, 8-bit
// unsigned samples), 2 = more samples at the same rate, 9 = sound with its rate given in full, 0 = end.
// Which sound goes with what follows the game: each monster's attack sound is named in its record (xeen.mon),
// a blow that lands plays pow1-5.voc, a miss miss.voc, a hero going down unnh.voc.
(function(root){
'use strict';
const VOC=(typeof module!=='undefined'&&module.exports)?require('../audio/voc.js'):root.RabVOC;
/* the shared reader (audio/voc.js); null where there is no sound to be had from the bytes */
function readVoc(b){try{const v=VOC.readVoc(b);return v.samples.length?v:null;}catch(e){return null;}}
const LOUD=.43;   /* (game) beside the AdLib chips: see music.js */
/* get(name) -> a file's bytes; mixer: the page's one sound output (audio/mixer.js) */
function create(opts){const get=opts.get,mix=opts.mixer,known=new Map(),last=new Map(),going=new Set();let on=opts.on!==false;mix.soundOn=on;
 /* browsers start sound only from a tap, click or key (Safari only from the end of a tap), so keep listening until it runs */
 const EV=['pointerdown','pointerup','touchend','click','keydown'];
 function unlock(){mix.unlock();const c=mix.context();if(c&&c.state==='running')for(const e of EV)root.removeEventListener(e,unlock,true);}
 if(root.addEventListener)for(const e of EV)root.addEventListener(e,unlock,true);
 /* a sound's length in seconds, 0 when the files don't have it; the mixer is given it the first time */
 function learn(key,bytes){if(known.has(key))return known.get(key);let n=0;try{const v=readVoc(bytes());if(v){mix.add(key,v.samples,v.rate);n=v.samples.length/v.rate;}}catch(e){}known.set(key,n);return n;}
 const file=name=>learn(name,()=>get(name.toLowerCase()+'.voc'));
 function start(key,vol,secs){mix.unlock();const h=mix.play(key,{vol:(vol==null?1:vol)*LOUD});if(h){going.add(h);XeenClock.later(()=>going.delete(h),secs*1000+200);}return h;}
 /* the same sound over and over in a moment (six heroes struck at once) plays once; false when the files don't have it */
 function play(name,vol){if(!on||!name)return true;const t=XeenClock.now();if(t-(last.get(name)||0)<90)return true;const n=file(name);if(!n)return false;last.set(name,t);start(name,vol,n);return true;}
 /* how long a sound lasts, in seconds (0: not there, or sound is off) */
 const seconds=name=>on?file(name):0;
 /* one voice of a film: given the bytes itself, and can be stopped. {stop, seconds}, or null where there is no sound */
 function voice(key,bytes){if(!on)return null;const n=learn(key,bytes);if(!n)return null;const h=start(key,1,n);return h?{seconds:n,stop:()=>h.stop()}:null;}
 function setOn(v){on=!!v;mix.soundOn=on;if(!on){for(const h of going)h.stop();going.clear();}}
 function reset(){for(const k of known.keys())mix.remove(k);known.clear();}
 return {play,seconds,voice,setOn,reset,get on(){return on;}};}
const XeenSound={readVoc,create};
if(typeof module!=='undefined'&&module.exports)module.exports=XeenSound;else root.XeenSound=XeenSound;
})(typeof self!=='undefined'?self:this);
