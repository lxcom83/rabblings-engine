/* Rabblings Engine: a game's clock, shared by every game. Every timer, animation frame and time reading of the page goes
   through it, so the Rabblings menu (ui/menu.js) can hold a whole game still (walks, blows, films, texts that wait) and let it
   go on exactly where it was. Our own code.
   Load it before every other script of the page. RabClock.pause() and resume(); while paused, performance.now() stands still
   for the game. RabClock.real has the page's own functions, for what must go on (controllers, the menu's own drawing).
   For the tests, install(w) works on any object that has the same functions. */
(function(root){
'use strict';
function install(w){const P=w.performance,real={now:P.now.bind(P),st:w.setTimeout.bind(w),ct:w.clearTimeout.bind(w),raf:w.requestAnimationFrame.bind(w)};
  let lost=0,at=null,id=1;const timers=new Map(),frames=new Map();const now=()=>(at==null?real.now():at)-lost;
  const arm=(k,t)=>{t.h=real.st(()=>{if(at!=null){t.h=null;return;}if(t.every==null)timers.delete(k);else{t.due=now()+t.every;arm(k,t);}t.f(...t.a);},Math.max(0,t.due-now()));};
  const add=(f,ms,a,every)=>{if(typeof f!=='function')throw new TypeError('a timer needs a function');const k=id++,t={f,a,every,due:now()+Math.max(0,+ms||0)};timers.set(k,t);if(at==null)arm(k,t);return k;};
  const clear=k=>{const t=timers.get(k);if(t){if(t.h!=null)real.ct(t.h);timers.delete(k);}};
  const ask=(k,f)=>real.raf(()=>{if(frames.get(k)!==f||at!=null)return;frames.delete(k);f(now());});
  P.now=now;w.setTimeout=(f,ms,...a)=>add(f,ms,a);w.clearTimeout=clear;w.setInterval=(f,ms,...a)=>add(f,ms,a,Math.max(1,+ms||0));w.clearInterval=clear;
  w.requestAnimationFrame=f=>{const k=id++;frames.set(k,f);if(at==null)ask(k,f);return k;};w.cancelAnimationFrame=k=>{frames.delete(k);};
  return {real,get paused(){return at!=null;},
    pause(){if(at!=null)return;at=real.now();for(const t of timers.values())if(t.h!=null){real.ct(t.h);t.h=null;}},
    /* one frame of every waiting drawing, with the clock still held (no time passes): an Apply seen behind the menu at once */
    once(){if(at==null)return;const fs=[...frames];frames.clear();for(const [,f] of fs){try{f(now());}catch(e){if(w.console)w.console.error(e);}}},
    resume(){if(at==null)return;lost+=real.now()-at;at=null;for(const [k,t] of timers)arm(k,t);for(const [k,f] of frames)ask(k,f);}};}
if(typeof module!=='undefined'&&module.exports)module.exports={install};else root.RabClock=install(root);
})(typeof window!=='undefined'?window:globalThis);
