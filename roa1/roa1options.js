// Blade of Destiny: how it plays (the shared ui/options.js panel), the difficulty's battle rules and the spoken spells.
// Loaded after the page's own scripts and the shared audio and difficulty modules.
'use strict';
// ---- How it plays (ui/options.js): Classic is Blade of Destiny exactly as made; each Rabblings way is chosen here ----
const ROA1_OPTS=[
 {k:'speech',name:'Spoken spells',c:'Silent, as the original',r:'Casters speak the spell they cast',
  why:'Blade of Destiny had no speech. With the spoken spells, a hero casting in battle speaks the spell\'s formula in a man\'s or a woman\'s voice, '
     +'taken from Star Trail, the next game in the trilogy (add SPEECH.DAT from its DATA folder). The two games number their spells the same way.'}];
const ROA1_LEVELS=Object.fromEntries(Object.entries(ROA2DIFF.LEVELS).map(([k,v])=>[k,{...v,why:k==='classic'?'Blade of Destiny exactly as it was made.':v.why.replace(/Star Trail/g,'Blade of Destiny')}]));
const OPT=RabOptions.create({key:'roa1lab-options',opts:ROA1_OPTS,difficulty:{levels:ROA1_LEVELS,order:ROA2DIFF.ORDER,start:'classic'},onChange:()=>{if(BF)BF.b.rules=rulesNow();}});
$('optsbtn').onclick=()=>{const p=$('optpanel');p.hidden=!p.hidden;if(!p.hidden)OPT.draw(p);};
// the battle rules: the chosen preset, then the difficulty (heroes' attack and parry, the monsters' share of their life)
function rulesNow(){const base=B.PRESETS[$('frules').value]||B.PRESETS.original,D=ROA2DIFF.get(OPT.set.diff);
  if(D===ROA2DIFF.LEVELS.classic)return base;
  return {...base,name:base.name+'+'+OPT.set.diff,attack_bonus:base.attack_bonus+D.hAT,parry_bonus:base.parry_bonus+D.hPA,monster_life_part:base.monster_life_part*D.mLife};}
// spoken spells: Star Trail's MSPnn / FSPnn are the formulas of spell nn, the same numbers as here (DISPELL, 86, has none)
let speechDat=null;
function speakSpell(id,female){if(OPT.set.speech!=='r'||!(id>=1&&id<=85))return;
  try{if(!speechDat){const b=(G.extra||{})['SPEECH.DAT'];if(!b)return;speechDat=ROA2.openDat(b);}
    const v=RabVOC.readVoc(speechDat.get((female?'FSP':'MSP')+String(id).padStart(2,'0')+'.VOC'));MIX.unlock();MIX.sound(v.samples,v.rate,'speech');}catch(e){console.warn('speech',e);}}
