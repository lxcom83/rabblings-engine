/* Rabblings Deep: the sound bus. No sounds are made yet: the game says here what should be heard, by name, so that real
   sounds (synthesised or recorded) can be hung on these hooks later without touching the game.

     RabDeepSound.NAMES                 every name the game uses (below)
     RabDeepSound.play(name, o)         a one-off: o {x, z (where), gain 0..1, dist (m from the listener)}
     RabDeepSound.loop(name, level)     a running sound at a level 0..1 (0 stops it): engines, the sea, the ping
     RabDeepSound.on(name | '*', fn)    a listener: fn(name, o or {level}); returns a function that removes it
     RabDeepSound.levels                each loop's level now; RabDeepSound.count  how often each one-off was played
     RabDeepSound.under(on)             the listener is under water (muffled) or not */
(function(root){
'use strict';
const NAMES={diesel:'The diesels, surfaced (loop)',electric:'The electric motors, submerged (loop)',sea:'Waves on the hull and the bridge (loop)',
  ping:'An escort\'s ASDIC ping on the hull',propeller:'Ships\' propellers through the hydrophones (loop)',depthcharge:'A depth charge going off',
  torpedo:'A torpedo leaving its tube',hit:'A torpedo hitting a ship',dud:'A torpedo striking without going off',sinking:'A ship breaking up and going down',
  creak:'The hull creaking under pressure',alarm:'The diving alarm',blow:'Ballast tanks blown',flood:'Ballast tanks flooding',
  gun:'An escort\'s gun firing',splash:'A shell landing near the boat',damage:'Damage to the boat',scope:'The periscope going up or down',click:'A button'};
const fns={},levels={},count={};let underwater=false;
function emit(n,o){for(const f of (fns[n]||[]))try{f(n,o);}catch(e){}for(const f of (fns['*']||[]))try{f(n,o);}catch(e){}}
const api={NAMES,levels,count,
  play(n,o){count[n]=(count[n]||0)+1;emit(n,Object.assign({under:underwater},o||{}));},
  loop(n,level){const l=Math.max(0,Math.min(1,+level||0));if(Math.abs((levels[n]||0)-l)<.01)return;levels[n]=l;emit(n,{level:l,loop:true,under:underwater});},
  on(n,f){(fns[n]||(fns[n]=[])).push(f);return ()=>{fns[n]=fns[n].filter(x=>x!==f);};},
  under(on){underwater=!!on;},
  stop(){for(const k in levels)api.loop(k,0);}};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabDeepSound=api;
})(typeof window!=='undefined'?window:globalThis);
