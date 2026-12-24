/* The game's own clock. Everything in World of Xeen that takes time (steps, monsters, fights, films, windows that wait) asks this one, so that
   the Rabblings menu can hold all of it still and let it go on from the very same moment: hold() stops it, go() carries on. Our own code.
     XeenClock.now()  milliseconds, as performance.now(), but standing still while held
     frame(ms)        a new picture begins. Until the next, the clock goes on by ms at most: a device too slow for that many pictures sees everything
                      slow down alike, the party and what hunts it, and a page that was hidden goes on where it was. Without ms: no limit (films keep to their sound)
     at(t)            the game time that belongs to a moment of performance.now(), such as an event's timeStamp
     later(fn, ms) -> id, cancel(id)   as setTimeout and clearTimeout; what is left of the wait is kept while held */
(function(root){
'use strict';
/* game time runs on from the last mark, but never further than the longest frame: what happens between two pictures of a slow device is that much game time and no more */
const real=()=>performance.now();let base=real(),mark=base,most=Infinity,held=false,n=0;const L=new Map(),at=r=>held?base:base+Math.min(most,Math.max(0,r-mark)),now=()=>at(real());
const arm=(id,w)=>{w.h=setTimeout(()=>{if(w.due-now()>1){arm(id,w);return;}L.delete(id);w.fn();},Math.max(w.h?8:0,w.due-now()));};   /* not due yet, for the clock has waited for a picture: look again */
const XeenClock={now,at,get held(){return held;},
 frame(ms){if(held)return;base=now();mark=real();most=ms>0?ms:Infinity;},
 later(fn,ms){const id=++n,w={fn,due:now()+(+ms||0),h:0};L.set(id,w);if(!held)arm(id,w);return id;},
 cancel(id){const w=L.get(id);if(w){clearTimeout(w.h);L.delete(id);}},
 hold(){if(held)return;base=now();held=true;for(const w of L.values()){clearTimeout(w.h);w.h=0;}},
 go(){if(!held)return;held=false;mark=real();for(const [id,w] of [...L].sort((a,b)=>a[1].due-b[1].due))arm(id,w);}};
if(typeof module!=='undefined'&&module.exports)module.exports=XeenClock;else root.XeenClock=XeenClock;
})(typeof self!=='undefined'?self:this);
