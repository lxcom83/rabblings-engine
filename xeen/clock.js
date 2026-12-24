/* The game's own clock. Everything in World of Xeen that takes time (steps, monsters, fights, films, windows that wait) asks this one, so that
   the Rabblings menu can hold all of it still and let it go on from the very same moment: hold() stops it, go() carries on. Our own code.
     XeenClock.now()  milliseconds, as performance.now(), but standing still while held
     later(fn, ms) -> id, cancel(id)   as setTimeout and clearTimeout; what is left of the wait is kept while held */
(function(root){
'use strict';
const real=()=>performance.now();let lost=0,at=0,held=false,n=0;const L=new Map();
const now=()=>(held?at:real())-lost;
const arm=(id,w)=>{w.h=setTimeout(()=>{L.delete(id);w.fn();},Math.max(0,w.due-now()));};
const XeenClock={now,get held(){return held;},
 later(fn,ms){const id=++n,w={fn,due:now()+(+ms||0),h:0};L.set(id,w);if(!held)arm(id,w);return id;},
 cancel(id){const w=L.get(id);if(w){clearTimeout(w.h);L.delete(id);}},
 hold(){if(held)return;at=real();held=true;for(const w of L.values())clearTimeout(w.h);},
 go(){if(!held)return;lost+=real()-at;held=false;for(const [id,w] of [...L].sort((a,b)=>a[1].due-b[1].due))arm(id,w);}};
if(typeof module!=='undefined'&&module.exports)module.exports=XeenClock;else root.XeenClock=XeenClock;
})(typeof self!=='undefined'?self:this);
