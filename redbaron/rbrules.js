/* Rabblings Engine: Red Baron 3D, the game's ruleset in the page. Our own code.
   The rules the import plays by are rulesets/redbaron/*.yaml (Master Rules, "Rulesets"): read at every start with the
   engine's own reader (mod/yaml.js), with the mods the player loaded in Step 2 of the loading screen laid over them the
   engine's standard way (mod/mods.js: a MODS folder, one folder a mod, a file of a ruleset file's name lays over it, lists
   merge by id). Nothing here knows a rule: redbaron/rbcareer.js plays by what this hands it.

     RabRBRules.FILES                      the ruleset's files: ['career.yaml']
     RabRBRules.ruleset                    {version, files} for the loading screen's mod checks (version filled in when read)
     RabRBRules.read(texts, mods, check)   -> {rules:{file: data}, version, report:[]}: texts is {file: YAML text}; a mod that
                                           leaves a file the game cannot play by is left off that file, and the report says so
     RabRBRules.load(mods)                 -> Promise of the same, the files fetched from ../rulesets/redbaron/ (once)
     RabRBRules.career(mods)               -> Promise of career.yaml as the career wants it (throws in plain words)
     RabRBRules.replacements(mods)         -> [[FILE NAME, file]] a mod's other files, for Red Baron's own kind of mod (files
                                           that replace the game's): each has arrayBuffer(), as a picked file has */
(function(root){
'use strict';
const FILES=['career.yaml'],ruleset={version:null,files:FILES.slice()};
const Y=()=>root.RabYaml||(typeof require!=='undefined'?require('../mod/yaml.js'):null),M=()=>root.RabMods||(typeof require!=='undefined'?require('../mod/mods.js'):null);
/* the checks a file must pass to be played by: the career's own */
const CHECKS={'career.yaml':r=>{const K=root.RabRBCareer||(typeof require!=='undefined'?require('./rbcareer.js'):null);return K?K.check(r):[];}};
function read(texts,mods,checks){checks=checks||CHECKS;const base={},report=[];let version=0;
  for(const f of FILES){if(texts[f]==null)throw new Error('The game\'s rules ('+f+') could not be read.');
    try{base[f]=Y().parse(texts[f]);}catch(e){throw new Error('The game\'s rules ('+f+') could not be read: '+e.message);}
    const bad=checks[f]?checks[f](base[f]):[];if(bad.length)throw new Error('The game\'s rules ('+f+') are not right: '+bad.slice(0,3).join(' '));
    version=Math.max(version,+(base[f]&&base[f].version)||0);}
  let rules=base;
  if(mods&&mods.length){const A=M().apply(base,mods);report.push(...A.report);rules=A.rules;
    for(const f of FILES){const bad=checks[f]?checks[f](rules[f]):[];
      if(bad.length){report.push('The mods loaded leave '+f+' unplayable, so the game\'s own is used: '+bad.slice(0,2).join(' '));rules=Object.assign({},rules,{[f]:base[f]});}}}
  return {rules,version,report};}
let texts=null;
async function load(mods){if(!texts){const t={};for(const f of FILES){let r;try{r=await fetch('../rulesets/redbaron/'+f);}catch(e){r=null;}
      if(!r||!r.ok)throw new Error('The game\'s rules ('+f+') could not be read. Check your connection and load the page again.');t[f]=await r.text();}texts=t;}
  const out=read(texts,mods);ruleset.version=out.version;return out;}
async function career(mods){return (await load(mods)).rules['career.yaml'];}
function replacements(mods){const out=[];for(const m of mods||[])for(const [path,r] of m.resources||[]){const n=String(path).split('/').pop().toUpperCase();
    out.push([n,{name:n,size:r.size,arrayBuffer:async()=>{const b=await r.read();return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);}}]);}return out;}
const api={FILES,ruleset,read,load,career,replacements};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBRules=api;
})(typeof window!=='undefined'?window:globalThis);
