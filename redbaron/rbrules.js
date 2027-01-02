/* Rabblings Engine: Red Baron 3D, the game's ruleset in the page. Our own code.
   The rules the import plays by are rulesets/redbaron/*.yaml (Master Rules, "Rulesets"): read at every start with the
   engine's own reader (mod/yaml.js), with the mods the player loaded in Step 2 of the loading screen laid over them the
   engine's standard way (mod/mods.js: a MODS folder, one folder a mod, a file of a ruleset file's name lays over it, lists
   merge by id). Nothing here knows a rule: redbaron/rbcareer.js plays by what this hands it.

     RabRBRules.FILES                      the ruleset's files: ['career.yaml', 'skill.yaml', 'realism.yaml', 'sky.yaml']
     RabRBRules.sky(mods)                  -> Promise of sky.yaml as read (weather, seasons, formations, take-off), or null
     RabRBRules.ruleset                    {version, files} for the loading screen's mod checks (version filled in when read)
     RabRBRules.read(texts, mods, check)   -> {rules:{file: data}, version, report:[]}: texts is {file: YAML text}; a mod that
                                           leaves a file the game cannot play by is left off that file, and the report says so
     RabRBRules.load(mods)                 -> Promise of the same, the files fetched from ../rulesets/redbaron/ (once)
     RabRBRules.career(mods)               -> Promise of career.yaml as the career wants it (throws in plain words)
     RabRBRules.skill(mods)                -> Promise of skill.yaml as read, or null when it cannot be
     RabRBRules.realism(mods)              -> Promise of realism.yaml as read (the slider's places, the start), or null
     RabRBRules.checkRealism(r)            -> what is wrong with a realism.yaml, in words ([] when nothing)
     RabRBRules.replacements(mods)         -> [[FILE NAME, file]] a mod's other files, for Red Baron's own kind of mod (files
                                           that replace the game's): each has arrayBuffer(), as a picked file has */
(function(root){
'use strict';
const FILES=['career.yaml','skill.yaml','realism.yaml','sky.yaml'],NEED=['career.yaml'],ruleset={version:null,files:FILES.slice()};   /* without skill.yaml the fight plays by its own one figure */
const Y=()=>root.RabYaml||(typeof require!=='undefined'?require('../mod/yaml.js'):null),M=()=>root.RabMods||(typeof require!=='undefined'?require('../mod/mods.js'):null);
/* the checks a file must pass to be played by: the career's own */
const CHECKS={'career.yaml':r=>{const K=root.RabRBCareer||(typeof require!=='undefined'?require('./rbcareer.js'):null);return K?K.check(r):[];},
  'skill.yaml':r=>{const K=root.RabRBSkill||(typeof require!=='undefined'?require('./rbskill.js'):null);return K?K.check(r):[];},
  'sky.yaml':r=>{const K=root.RabRBSim||(typeof require!=='undefined'?require('./rbsim.js'):null);return K?K.check(r):[];},
  'realism.yaml':r=>checkRealism(r)};
/* realism.yaml: five places, each a whole set of the shared settings, and where the slider starts */
function checkRealism(r){const out=[],F=root.RabFlyRealism||(typeof require!=='undefined'?(()=>{try{return require('../flight/realism.js');}catch(e){return null;}})():null);
  if(!r||typeof r!=='object')return ['realism.yaml is not a set of rules.'];
  if(!Array.isArray(r.places)||r.places.length<2)out.push('realism.yaml needs its places, Low to High.');
  else if(F)r.places.forEach((p,i)=>{for(const S of F.SETTINGS){const v=p&&p[S.id];if(S.range?!(typeof v==='number'&&v>=0&&v<=1):!S.values.some(x=>x[0]===v))out.push('realism.yaml place '+(i+1)+' has no right '+S.id+'.');}});
  if(!(Number.isInteger(r.start)&&Array.isArray(r.places)&&r.start>=0&&r.start<r.places.length))out.push('realism.yaml needs start, one of its places.');
  return out;}
function read(texts,mods,checks){checks=checks||CHECKS;const base={},report=[];let version=0;
  for(const f of FILES){if(texts[f]==null){if(!NEED.includes(f))continue;throw new Error('The game\'s rules ('+f+') could not be read.');}
    try{base[f]=Y().parse(texts[f]);}catch(e){throw new Error('The game\'s rules ('+f+') could not be read: '+e.message);}
    const bad=checks[f]?checks[f](base[f]):[];if(bad.length)throw new Error('The game\'s rules ('+f+') are not right: '+bad.slice(0,3).join(' '));
    version=Math.max(version,+(base[f]&&base[f].version)||0);}
  let rules=base;
  if(mods&&mods.length){const A=M().apply(base,mods);report.push(...A.report);rules=A.rules;
    for(const f of FILES){if(base[f]==null)continue;const bad=checks[f]?checks[f](rules[f]):[];
      if(bad.length){report.push('The mods loaded leave '+f+' unplayable, so the game\'s own is used: '+bad.slice(0,2).join(' '));rules=Object.assign({},rules,{[f]:base[f]});}}}
  return {rules,version,report};}
let texts=null;
async function load(mods){if(!texts){const t={};for(const f of FILES){let r;try{r=await fetch('../rulesets/redbaron/'+f+'?v=20270102z');}catch(e){r=null;}
      if((!r||!r.ok)&&!NEED.includes(f))continue;if(!r||!r.ok)throw new Error('The game\'s rules ('+f+') could not be read. Check your connection and load the page again.');t[f]=await r.text();}texts=t;}
  const out=read(texts,mods);ruleset.version=out.version;return out;}
async function career(mods){return (await load(mods)).rules['career.yaml'];}
/* skill.yaml as the fight wants it, or null (the fight then plays by its own one figure) */
async function skill(mods){try{return (await load(mods)).rules['skill.yaml']||null;}catch(e){return null;}}
async function sky(mods){try{return (await load(mods)).rules['sky.yaml']||null;}catch(e){return null;}}
async function realism(mods){try{return (await load(mods)).rules['realism.yaml']||null;}catch(e){return null;}}
function replacements(mods){const out=[];for(const m of mods||[])for(const [path,r] of m.resources||[]){const n=String(path).split('/').pop().toUpperCase();
    out.push([n,{name:n,size:r.size,arrayBuffer:async()=>{const b=await r.read();return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);}}]);}return out;}
const api={FILES,ruleset,read,load,career,skill,sky,realism,checkRealism,replacements};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBRules=api;
})(typeof window!=='undefined'?window:globalThis);
