/* Rabblings Engine, shared by the submarine games: the realism settings at sea, the naval sibling of flight/realism.js
   (Master Rules, "Realism in the flight games": the player's own difficulty, kept apart from the Classic / Rabblings
   slider, kept per device per game). Our own code. A game that had such settings shows its own screen for them and
   sets these (Aces of the Deep: REALISM.TEM, its eight boxes, the Combat Level and the Sailing Model, and the factor that
   counts them, rulesets/aotd/realism.yaml); one that had none shows the shared list.

     RabSeaRealism.SETTINGS        [{id, words}]: the boxes every submarine game may offer
     RabSeaRealism.factor(rules, s) -> per cent   s {boxes: {id: true}, combat, sailing}; rules: the game's shares
     RabSeaRealism.load(game, rules) -> s       RabSeaRealism.save(game, s)   kept through ui/options.js's store */
(function(root){
'use strict';
const SETTINGS=[{id:'limited-ammo',words:'Limited ammo'},{id:'dud-torpedoes',words:'Dud torpedoes'},{id:'slow-reload',words:'Slow reload'},{id:'realistic-repairs',words:'Realistic repairs'},
  {id:'limited-battery',words:'Limited battery'},{id:'limited-fuel',words:'Limited fuel'},{id:'vulnerable-boat',words:'Vulnerable boat'},{id:'limited-visibility',words:'Limited visibility'}];
function factor(R,s){R=R||{};s=s||{};let f=100;(R.boxes||[]).forEach(b=>{if(!(s.boxes&&s.boxes[b.id]))f=Math.trunc(f*b.off_percent/100);});
  f=Math.trunc(f*((R.combat_level||[])[s.combat|0]||100)/100);f=Math.trunc(f*((R.sailing_model||[])[s.sailing|0]||100)/100);return Math.max(R.least_factor||1,f);}
function start(R){const d=((R&&R.defaults)||[]).find(x=>x.id===(R&&R.start))||{boxes:[],combat:0,sailing:0};return {boxes:Object.fromEntries((d.boxes||[]).map(b=>[b,true])),combat:d.combat|0,sailing:d.sailing|0};}
function load(game,R){const K=root.RabOptions&&root.RabOptions.store?root.RabOptions.store(game):null,v=K&&K.get('realism',null);return v&&typeof v==='object'&&v.boxes?v:start(R);}
function save(game,s){const K=root.RabOptions&&root.RabOptions.store?root.RabOptions.store(game):null;if(K)K.set('realism',s);}
const api={SETTINGS,factor,start,load,save};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabSeaRealism=api;
})(typeof window!=='undefined'?window:globalThis);
