/* Theatres of War: Earth Defence, a mod the player opens from their own computer. Our own code.
   A mod is a folder (or a handful of files) holding YAML rulesets, .glb models and pictures (.jpg, .png, .webp). Nothing is ever fetched from the web,
   listed or linked: only what the player picks is read, and nothing from it is run. The rulesets are laid over ours
   (edefence/rules.js), each file in name order, and a model whose name matches one a ruleset names (or one of ours) is
   used in its place.

     RabEDMods.collect(files) -> {name, yaml: [{name, text}], models: Map(key -> Blob), pictures: Map(key -> Blob), skipped: [...], refused: [...]}   (async)
        pictures: a picture named as one of ours (edefence/art.js key: 'title.jpg', 'edefence-E1-title.jpg') shows in its
        place; 'concept-<id>' and 'base-<id>' give a mod's own craft, UFO or base its picture
        files: what a file input gives (File objects, webkitRelativePath kept); metadata.yaml names the mod
        refused: models left out because they point at files outside themselves, each a line in plain words
     RabEDMods.apply(base, mod) -> {rules, changes, problems, lines, refused}   base: our ruleset as parsed; lines: a short
                                      list of what the mod changed, in words, for the screen. A mod that cannot be laid
                                      over ours at all (nested too deep to read) is refused whole: refused says why, and
                                      rules are ours as they were
     RabEDMods.glbOutside(bytes) -> null, or why the model is refused   bytes: the start of a .glb (ArrayBuffer or
                                      Uint8Array). A .glb carries its own shapes and pictures; one that names a file
                                      anywhere else (a web address, or any path) would make the page fetch it, so it is
                                      not used. Only "data:" (the file's own bytes written out) is let through.
     RabEDMods.manager(THREE) -> a THREE.LoadingManager for a mod's models: it lets the loader open only blob: (the
                                      file the player picked) and data: addresses, whatever the model asks for
     RabEDMods.keep(store, mod) / RabEDMods.kept(store) -> the mod's rulesets kept in the player's own settings
                                      (RabOptions.store), so the choice stays; its models are opened again with it */
(function(root){
'use strict';
const RL=()=>root.RabEDRules||require('./rules.js'),Y=()=>root.RabYaml||require('../mod/yaml.js'),ART=()=>root.RabEDArt||require('./art.js');
const MAX_YAML=1<<20,MAX_GLB=32<<20,MAX_PIC=8<<20,MAX_KEEP=256<<10,MAX_GLB_JSON=8<<20;
/* ---------- a mod's model may not send the page anywhere ---------- */
const local=u=>/^data:/i.test(String(u).trim());
/* the start of a .glb: why it is not one, or how long its description is */
function glbHead(b){const v=new DataView(b.buffer,b.byteOffset,b.byteLength);
  if(b.length<20||v.getUint32(0,true)!==0x46546C67)return 'it is not a .glb model file';
  if(v.getUint32(4,true)!==2)return 'it is not a glTF 2 model';
  if(v.getUint32(16,true)!==0x4E4F534A)return 'its first part is not the model\'s description';
  const n=v.getUint32(12,true);return n>MAX_GLB_JSON?'its description is too large to check':n;}
function glbOutside(bytes){const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes),n=glbHead(b);if(typeof n==='string')return n;
  if(20+n>b.length)return 'the file is cut short';
  let js;try{js=JSON.parse(new TextDecoder('utf-8').decode(b.subarray(20,20+n)));}catch(e){return 'its description cannot be read';}
  /* every "uri" anywhere in the description, not only those of buffers and images: walked with a list, not by
     calling ourselves, so a description nested very deep cannot run the page out of stack */
  const todo=[js];let seen=0;
  while(todo.length){const x=todo.pop();if(!x||typeof x!=='object')continue;if(++seen>2e6)return 'its description is too large to check';
    if(Array.isArray(x)){for(const y of x)if(y&&typeof y==='object')todo.push(y);continue;}
    for(const k of Object.keys(x)){const y=x[k];if(k==='uri'&&y!=null&&!local(y))return 'it asks for a file outside itself ("'+String(y).slice(0,60)+'"), which this game never fetches';
      if(y&&typeof y==='object')todo.push(y);}}
  return null;}
async function glbCheck(file){try{const head=new Uint8Array(await file.slice(0,20).arrayBuffer()),n=glbHead(head);if(typeof n==='string')return n;
    return glbOutside(await file.slice(0,20+n).arrayBuffer());}catch(e){return 'it could not be read';}}
function manager(THREE){const m=new THREE.LoadingManager();
  m.setURLModifier(url=>{if(/^(blob:|data:)/i.test(String(url)))return url;throw new Error('A mod\'s model asked for "'+String(url).slice(0,80)+'". Mods\' models may not fetch anything, so it was not used.');});return m;}

const pathOf=f=>String(f.webkitRelativePath||f.relPath||f.name||'').replace(/\\/g,'/').replace(/^\/+/,'');
async function collect(files){const out={name:null,id:null,yaml:[],models:new Map(),pictures:new Map(),skipped:[],refused:[]};
  const list=[...files].map(f=>({f,p:pathOf(f)})).filter(x=>!/(^|\/)\.\.(\/|$)/.test(x.p)).sort((a,b)=>a.p.localeCompare(b.p));
  for(const {f,p} of list){const base=p.split('/').pop();
    if(/\.ya?ml$/i.test(base)){if(f.size>MAX_YAML){out.skipped.push(p+': larger than 1 MB, left out');continue;}const text=await f.text();
      if(/^metadata\.ya?ml$/i.test(base)){try{const m=Y().parse(text);if(m&&m.name)out.name=String(m.name);if(m&&m.id)out.id=String(m.id);}catch(e){out.skipped.push(p+': '+e.message);}continue;}
      out.yaml.push({name:p,text});}
    else if(/\.glb$/i.test(base)){if(f.size>MAX_GLB){out.skipped.push(p+': model larger than 32 MB, left out');continue;}
      const why=await glbCheck(f);if(why){out.refused.push('Model not used: '+base+': '+why+'. Ours stands in.');continue;}out.models.set(RL().modelKey(base),f);}
    else if(/\.(jpe?g|png|webp)$/i.test(base)){if(f.size>MAX_PIC){out.skipped.push(p+': picture larger than 8 MB, left out');continue;}
      let head;try{head=new Uint8Array(await f.slice(0,12).arrayBuffer());}catch(e){head=null;}
      if(!head||!ART().isPicture(head)){out.refused.push('Picture not used: '+base+': it is not a JPEG, PNG or WebP picture. Ours stands in.');continue;}out.pictures.set(ART().key(base),f);}
    else out.skipped.push(p+': not a .yaml ruleset, a .glb model or a picture, so not read');}
  if(!out.name){const top=list.length&&list[0].p.includes('/')?list[0].p.split('/')[0]:null;out.name=top||'Your mod';}
  if(!out.id)out.id=out.name.toLowerCase().replace(/[^a-z0-9]+/g,'-');
  return out;}
const SEC={crafts:'Craft',craftWeapons:'Weapon',ufos:'UFO',ufoWeapons:'UFO weapon',radars:'Radar',bases:'Base',regions:'Region',missions:'Mission'};
function apply(base,mod){const R=RL(),layers=[{name:'Earth Defence',rules:base}],problems=[];
  for(const y of mod.yaml||[]){try{layers.push({name:y.name,rules:R.parse(y.text,y.name)});}catch(e){problems.push(e.message);}}
  let b;try{b=R.build(layers);}
  catch(e){/* a ruleset nested thousands deep cannot be copied or laid over ours: the whole mod is refused and the rules are ours, untouched */
    const ours=R.build([layers[0]]),refused=e instanceof RangeError?'This mod cannot be used: its rules are nested too deep to read. Our own rules are in use.':'This mod cannot be used: '+e.message+' Our own rules are in use.';
    return {rules:ours.rules,changes:[],problems:ours.problems.concat(problems,[refused]),lines:[],refused};}
  const lines=[];
  for(const c of b.changes){if(c.kind==='setting'){lines.push(c.text);continue;}lines.push(c.kind==='added'?'Added: '+SEC[c.section]+' '+c.label+(c.from?' (from '+c.from+')':''):c.kind==='removed'?'Removed: '+SEC[c.section]+' '+c.label:'Changed: '+c.label+': '+c.detail);}
  /* models: a mod's model takes the place of ours of the same name, or gives a ruleset's new name its shape */
  const named=new Set([...b.rules.crafts.map(c=>c.model),...b.rules.ufos.flatMap(u=>[u.model,u.wreck])]);
  for(const k of (mod.models||new Map()).keys())lines.push((named.has(k)?'Model: ':'Model, not used by any ruleset: ')+k+'.glb');
  /* pictures: one of ours replaced, or a craft's, UFO's or base's own */
  const own=new Set(Object.keys(ART().FILES).concat(b.rules.crafts.map(c=>'concept-'+c.id),b.rules.ufos.map(u=>'concept-'+u.id),b.rules.bases.map(x=>'base-'+x.id)));
  for(const k of (mod.pictures||new Map()).keys())lines.push((own.has(k)?'Picture: ':'Picture, not used: ')+k);
  for(const r of mod.refused||[])lines.push(String(r));
  return {rules:b.rules,changes:b.changes,problems:problems.concat(b.problems),lines,refused:null};}
function keep(store,mod){if(!store)return false;const yaml=(mod.yaml||[]).map(y=>({name:y.name,text:y.text}));const size=yaml.reduce((a,y)=>a+y.text.length,0);
  if(size>MAX_KEEP){store.set('mod',null);return false;}store.set('mod',{name:mod.name,id:mod.id,yaml,models:[...(mod.models||new Map()).keys()],pictures:[...(mod.pictures||new Map()).keys()],refused:(mod.refused||[]).slice(0,50).map(String)});return true;}
function kept(store){const m=store&&store.get('mod',null);if(!m||!Array.isArray(m.yaml))return null;return {name:String(m.name||'Your mod'),id:String(m.id||'mod'),yaml:m.yaml,models:new Map(),pictures:new Map(),missing:Array.isArray(m.models)?m.models.map(String):[],missingPictures:Array.isArray(m.pictures)?m.pictures.map(String):[],refused:Array.isArray(m.refused)?m.refused.map(String):[]};}
const api={collect,apply,keep,kept,glbOutside,manager};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabEDMods=api;
})(typeof window!=='undefined'?window:globalThis);
