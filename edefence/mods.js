/* Rabblings Theatres of War: Earth Defence, a mod the player opens from their own computer. Our own code.
   A mod is a folder (or a handful of files) holding YAML rulesets and .glb models. Nothing is ever fetched from the web,
   listed or linked: only what the player picks is read, and nothing from it is run. The rulesets are laid over ours
   (edefence/rules.js), each file in name order, and a model whose name matches one a ruleset names (or one of ours) is
   used in its place.

     RabEDMods.collect(files) -> {name, yaml: [{name, text}], models: Map(key -> Blob), skipped: [...]}   (async)
        files: what a file input gives (File objects, webkitRelativePath kept); metadata.yaml names the mod
     RabEDMods.apply(base, mod) -> {rules, changes, problems, lines}   base: our ruleset as parsed; lines: a short list
                                      of what the mod changed, in words, for the screen
     RabEDMods.keep(store, mod) / RabEDMods.kept(store) -> the mod's rulesets kept in the player's own settings
                                      (RabOptions.store), so the choice stays; its models are opened again with it */
(function(root){
'use strict';
const RL=()=>root.RabEDRules||require('./rules.js'),Y=()=>root.RabYaml||require('../mod/yaml.js');
const MAX_YAML=1<<20,MAX_GLB=32<<20,MAX_KEEP=256<<10;
const pathOf=f=>String(f.webkitRelativePath||f.relPath||f.name||'').replace(/\\/g,'/').replace(/^\/+/,'');
async function collect(files){const out={name:null,id:null,yaml:[],models:new Map(),skipped:[]};
  const list=[...files].map(f=>({f,p:pathOf(f)})).filter(x=>!/(^|\/)\.\.(\/|$)/.test(x.p)).sort((a,b)=>a.p.localeCompare(b.p));
  for(const {f,p} of list){const base=p.split('/').pop();
    if(/\.ya?ml$/i.test(base)){if(f.size>MAX_YAML){out.skipped.push(p+': larger than 1 MB, left out');continue;}const text=await f.text();
      if(/^metadata\.ya?ml$/i.test(base)){try{const m=Y().parse(text);if(m&&m.name)out.name=String(m.name);if(m&&m.id)out.id=String(m.id);}catch(e){out.skipped.push(p+': '+e.message);}continue;}
      out.yaml.push({name:p,text});}
    else if(/\.glb$/i.test(base)){if(f.size>MAX_GLB){out.skipped.push(p+': model larger than 32 MB, left out');continue;}out.models.set(RL().modelKey(base),f);}
    else out.skipped.push(p+': not a .yaml ruleset or a .glb model, so not read');}
  if(!out.name){const top=list.length&&list[0].p.includes('/')?list[0].p.split('/')[0]:null;out.name=top||'Your mod';}
  if(!out.id)out.id=out.name.toLowerCase().replace(/[^a-z0-9]+/g,'-');
  return out;}
const SEC={crafts:'Craft',craftWeapons:'Weapon',ufos:'UFO',ufoWeapons:'UFO weapon',radars:'Radar',bases:'Base',regions:'Region',missions:'Mission'};
function apply(base,mod){const R=RL(),layers=[{name:'Earth Defence',rules:base}],problems=[];
  for(const y of mod.yaml||[]){try{layers.push({name:y.name,rules:R.parse(y.text,y.name)});}catch(e){problems.push(e.message);}}
  const b=R.build(layers),lines=[];
  for(const c of b.changes){if(c.kind==='setting'){lines.push(c.text);continue;}lines.push(c.kind==='added'?'Added: '+SEC[c.section]+' '+c.label+(c.from?' (from '+c.from+')':''):c.kind==='removed'?'Removed: '+SEC[c.section]+' '+c.label:'Changed: '+c.label+': '+c.detail);}
  /* models: a mod's model takes the place of ours of the same name, or gives a ruleset's new name its shape */
  const named=new Set([...b.rules.crafts.map(c=>c.model),...b.rules.ufos.flatMap(u=>[u.model,u.wreck])]);
  for(const k of (mod.models||new Map()).keys())lines.push((named.has(k)?'Model: ':'Model, not used by any ruleset: ')+k+'.glb');
  return {rules:b.rules,changes:b.changes,problems:problems.concat(b.problems),lines};}
function keep(store,mod){if(!store)return false;const yaml=(mod.yaml||[]).map(y=>({name:y.name,text:y.text}));const size=yaml.reduce((a,y)=>a+y.text.length,0);
  if(size>MAX_KEEP){store.set('mod',null);return false;}store.set('mod',{name:mod.name,id:mod.id,yaml,models:[...(mod.models||new Map()).keys()]});return true;}
function kept(store){const m=store&&store.get('mod',null);if(!m||!Array.isArray(m.yaml))return null;return {name:String(m.name||'Your mod'),id:String(m.id||'mod'),yaml:m.yaml,models:new Map(),missing:Array.isArray(m.models)?m.models:[]};}
const api={collect,apply,keep,kept};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabEDMods=api;
})(typeof window!=='undefined'?window:globalThis);
