/* Rabblings Engine: the mod loader, shared by every game (Master Rules, "Modding"). Our own code.
   A mod is data, never code: YAML that lays over the game's ruleset, plus its own levels, art and audio that the YAML
   points at by relative path. Nothing from a mod is ever run.

     MODS/
       bigger-monsters~1/   metadata.yaml (id, name, version, author, ruleset), monsters.yaml, art/...
       new-music~2/ ...
   The older single MOD folder (YAML files straight inside it) is still read, as one mod called MOD, and the load report
   says how to move it into MODS/<name>/.
   Loose files (picked or dropped on their own, not in a folder or zip) are put by the loading screen in a folder of their
   own, MODS/loose files/ (RabMods.LOOSE), and read like any other mod; the load report says how to give them a name. A
   file straight in MODS/ inside a zip or folder is outside any mod's folder and is left out, with the reason in words.

   The sizes (1 MB a YAML file, 64 MB an art, audio or replacement file, 512 MB a mod) are goals, not limits (Master
   Rules, "Fixed limits"): a file over one still loads, and the report names it and by how much.

     RabMods.order(names)          -> {list:[{name, base, num}], problems:[]}   (the load order, last wins)
     RabMods.merge(base, over)     -> base with over laid on it (neither is changed)
     RabMods.fromFiles(files)      -> sources from picked files or a folder (uses webkitRelativePath)
     RabMods.fromZip(blob, opt)    -> sources from a zip (needs RabZip; opt are its limits, as RabZip.open takes them)
     RabMods.loosePath(name)       -> where a loose file goes: MODS/loose files/<name>
     RabMods.load(sources, {ruleset:{version}, files:[known ruleset file names], yaml:RabYaml})
         -> {mods:[{id, name, version, folder, num, meta, yaml:{file:data}, resources:Map(path -> {size, read()})}], report:[...]}
     RabMods.apply(ruleset, mods)  -> {rules, report}   ruleset is {fileName: data}; files are matched by name
     RabMods.resource(mods, path)  -> the newest mod's resource at that path, or null
     RabMods.settings(mods, {options:{name:[allowed values]}, never:[names], sliders:[names]})
         -> {values:{name:value}, from:{name:the mod's name}, required:{name:the mod's name}, report:[...]}   what the mods' settings: blocks ask for. The last mod
            wins, and the report names every setting two of them disagreed on. slider: classic or rabblings sets all of sliders to 'c' or 'r' first (either word is good for one of them
            too). Groups are allowed (movement: { free: true }): an option is known by its full name, movement.free, or by its last part. never: what belongs to the player

   Merging: a list whose entries carry an id merges entry by entry: an existing id changes only the values written, a
   new id adds an entry, and an entry with delete: true removes that id. Maps merge key by key. Anything else replaces
   the default outright. */
(function(root){
'use strict';
const MB=1<<20,MAX_YAML=MB,MAX_RES=64*MB,MAX_MOD=512*MB;
const LOOSE='loose files',over=(n,g)=>{const m=(n-g)/MB;return (m<10?m.toFixed(1):Math.round(m))+' MB over';};
const isIdList=v=>Array.isArray(v)&&v.length>0&&v.every(e=>e&&typeof e==='object'&&!Array.isArray(e)&&'id' in e);
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);   /* a mod may use any word as a name, constructor and toString too */
const own=(o,k,v)=>{if(k==='__proto__')Object.defineProperty(o,k,{value:v,enumerable:true,configurable:true,writable:true});else o[k]=v;};
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v);
function merge(base,over){
  if(over==null)return base;if(base==null)return isIdList(over)?over.filter(e=>e.delete!==true):over;
  if(isIdList(over)&&Array.isArray(base)){const list=base.map(x=>plain(x)?Object.assign({},x):x);
    for(const e of over){const i=list.findIndex(x=>plain(x)&&x.id===e.id);
      if(e.delete===true){if(i>=0)list.splice(i,1);continue;}
      if(i>=0)list[i]=merge(list[i],e);else list.push(Object.assign({},e));}
    return list;}
  if(plain(base)&&plain(over)){const out=Object.assign({},base);for(const k of Object.keys(over))own(out,k,has(base,k)?merge(base[k],over[k]):over[k]);return out;}
  return over;}
function order(names){const list=[],problems=[];
  for(const name of names){const i=name.lastIndexOf('~');let base=name,num=null;
    if(i>=0){const d=name.slice(i+1);if(/^[0-9]+$/.test(d)){num=parseInt(d,10);base=name.slice(0,i);}
      else problems.push('The mod folder "'+name+'" ends in "~'+d+'", which is not a number. It loads with no stated place in the order.');}
    list.push({name,base,num});}
  const cp=(a,b)=>a<b?-1:a>b?1:0;
  list.sort((a,b)=>(a.num==null)!==(b.num==null)?(a.num==null?-1:1):a.num!==b.num?a.num-b.num:cp(a.name,b.name));
  return {list,problems};}
// a source is {path:'MODS/x~1/monsters.yaml', size, read():Promise<Uint8Array>}
function fromFiles(files){return [...files].map(f=>({path:(f.webkitRelativePath||f.name).replace(/\\/g,'/'),size:f.size,read:async()=>new Uint8Array(await f.arrayBuffer())}));}
/* where the loading screen puts a file picked or dropped on its own */
const loosePath=name=>'MODS/'+LOOSE+'/'+String(name).replace(/\\/g,'/').split('/').pop();
/* opt: the zip reader's own limits (import/zip.js); the loading screen gives a mod the same room as a game */
async function fromZip(blob,opt){const Z=await root.RabZip.open(blob,opt);
  return {sources:Z.entries.filter(e=>!e.dir).map(e=>({path:e.path,size:e.size,read:e.read})),problems:Z.problems};}
const safe=p=>!/(^|\/)\.\.(\/|$)/.test(p)&&!/^\//.test(p)&&!/^[A-Za-z]:/.test(p);
async function load(sources,cfg){cfg=cfg||{};const Y=cfg.yaml||root.RabYaml,report=[],known=new Set((cfg.files||[]).map(s=>s.toLowerCase()));
  const groups=new Map();let legacy=false,loose=false;
  for(const s of sources){const p=s.path.replace(/\\/g,'/');if(!safe(p)){report.push(p+' was left out: its path leaves the mod\'s folder.');continue;}
    const parts=p.split('/');const k=parts.findIndex((x,i)=>i<=2&&/^mods?$/i.test(x));if(k<0)continue;
    const top=parts[k].toUpperCase();let folder,rest;
    if(top==='MODS'){if(parts.length<k+2||!parts[k+1])continue;
      if(parts.length===k+2){report.push(p+' was left out: it sits straight in MODS, not in a mod\'s own folder. Put it in MODS/<a name of your own>/.');continue;}
      folder=parts[k+1];rest=parts.slice(k+2).join('/');}
    else{folder='MOD';rest=parts.slice(k+1).join('/');legacy=true;}
    if(folder===LOOSE)loose=true;if(!groups.has(folder))groups.set(folder,[]);groups.get(folder).push({rest,src:s});}
  if(loose)report.push('Loose files were read as one mod called "'+LOOSE+'". To name it and set its place in the load order, put them in a folder MODS/<a name of your own>~<number>/.');
  if(legacy)report.push('An older MOD folder was found and read as one mod called MOD. To set its place in the load order, move its files into MODS/<a name of your own>~<number>/.');
  const O=order([...groups.keys()]);report.push(...O.problems);const mods=[];
  for(const o of O.list){const items=groups.get(o.name),mod={id:o.base,name:o.base,version:null,folder:o.name,num:o.num,meta:null,yaml:{},resources:new Map()};
    let total=0;const metaItem=items.find(x=>/^metadata\.ya?ml$/i.test(x.rest));
    if(metaItem){try{const m=Y.parse(new TextDecoder().decode(await metaItem.src.read()));if(plain(m)){mod.meta=m;if(m.id)mod.id=String(m.id);if(m.name)mod.name=String(m.name);if(m.version!=null)mod.version=String(m.version);}
        else report.push(o.name+'/metadata.yaml has nothing in it the loader can read.');}
      catch(e){report.push(o.name+'/metadata.yaml could not be read: '+e.message);}}
    else if(o.name!=='MOD'&&o.name!==LOOSE)report.push(o.name+' has no metadata.yaml, so it is listed by its folder name.');
    if(mod.meta&&mod.meta.ruleset!=null&&cfg.ruleset&&cfg.ruleset.version!=null&&String(mod.meta.ruleset)!==String(cfg.ruleset.version))
      report.push(mod.name+' was built on ruleset version '+mod.meta.ruleset+'; this game now uses version '+cfg.ruleset.version+'. Check it still does what you expect.');
    for(const it of items){if(it===metaItem)continue;
      if(/\.ya?ml$/i.test(it.rest)&&!it.rest.includes('/')){
        if(it.src.size>MAX_YAML)report.push(o.name+'/'+it.rest+' is '+over(it.src.size,MAX_YAML)+' the 1 MB a YAML file aims for. It is still read.');
        try{const d=Y.parse(new TextDecoder().decode(await it.src.read()));if(d==null||typeof d!=='object'){report.push(o.name+'/'+it.rest+' has nothing in it the loader can read.');continue;}
          const file=it.rest.replace(/\.yml$/i,'.yaml').toLowerCase();mod.yaml[file]=d;
          if(known.size&&!known.has(file))report.push(o.name+'/'+it.rest+' matches none of this game\'s ruleset files, so nothing reads it.');}
        catch(e){report.push(o.name+'/'+it.rest+' could not be read and was skipped: '+e.message);}continue;}
      if(it.src.size>MAX_RES)report.push(o.name+'/'+it.rest+' is '+over(it.src.size,MAX_RES)+' the 64 MB one file aims for. It is still used, but may be slow or not fit on a small device.');
      total+=it.src.size;mod.resources.set(it.rest.toLowerCase(),{size:it.src.size,read:it.src.read});}
    if(total>MAX_MOD)report.push(o.name+' is '+over(total,MAX_MOD)+' the 512 MB a mod aims for. It is still used, but may be slow or not fit on a small device.');
    mods.push(mod);}
  if(mods.length)report.unshift('Mods loaded, in the order applied (the last wins): '+mods.map(m=>m.name+(m.num!=null?' ~'+m.num:'')+(m.version?' (version '+m.version+')':'')).join(', ')+'.');
  return {mods,report};}
function apply(ruleset,mods){const rules=Object.assign({},ruleset),report=[];
  for(const m of mods||[])for(const f of Object.keys(m.yaml)){const k=Object.keys(rules).find(x=>x.toLowerCase()===f)||f;
    try{rules[k]=merge(rules[k],m.yaml[f]);}catch(e){report.push(m.name+'/'+f+' could not be applied: '+e.message);}}
  return {rules,report};}
function resource(mods,path){path=String(path).replace(/\\/g,'/').replace(/^\.?\//,'').toLowerCase();
  for(let i=(mods||[]).length-1;i>=0;i--){const r=mods[i].resources.get(path);if(r)return r;}return null;}
/* the settings: blocks of the mods' metadata.yaml, in load order (Master Rules, "Mod settings"). Nothing is put into effect here: the game does that, and keeps the player's own apart */
function settings(mods,o){const opts=o.options||{},never=new Set(o.never||[]),out={values:{},from:{},required:{},report:[]},say=t=>out.report.push(t),word=v=>v==='classic'?'c':v==='rabblings'?'r':v;
  const known=p=>has(opts,p)?p:has(opts,p.split('.').pop())?p.split('.').pop():null,mine=p=>never.has(p)||p.split('.').some(x=>never.has(x));
  for(const m of mods||[]){const S=m.meta&&m.meta.settings;if(S==null)continue;const at=(g,k)=>m.folder+'/metadata.yaml'+(g&&g.__lines&&has(g.__lines,k)?', line '+g.__lines[k]:'');
    if(!plain(S)){say(m.folder+'/metadata.yaml: settings: should be a group of names and values, so it was left out.');continue;}
    const put=(k,v)=>{if(has(out.values,k)&&out.values[k]!==v)say('Two mods disagree on the setting '+k+': '+out.from[k]+' asks for '+out.values[k]+', '+m.name+' for '+v+'. '+m.name+' is loaded later, so it wins.');out.values[k]=v;out.from[k]=m.name;};
    if(has(S,'slider')){const v=word(S.slider);if(v==='c'||v==='r')for(const k of o.sliders||[])put(k,v);else say(at(S,'slider')+': slider is classic or rabblings, not '+JSON.stringify(S.slider)+'; it was left out.');}
    (function walk(g,pre){for(const k of Object.keys(g)){if(!pre&&(k==='slider'||k==='required'))continue;const p=pre+k;if(mine(p)){say(at(g,k)+': '+p+' is the player\'s own to choose, so it was left out.');continue;}
      if(plain(g[k])&&!has(opts,p)){walk(g[k],p+'.');continue;}const n=known(p);if(!n){say(at(g,k)+': this game has no setting called '+p+'; it was left out.');continue;}
      const v=opts[n].includes(g[k])?g[k]:word(g[k]);if(!opts[n].includes(v)){say(at(g,k)+': '+p+' cannot be '+JSON.stringify(g[k])+' (it is '+opts[n].join(', ')+'); it was left out.');continue;}put(n,v);}})(S,'');
    for(const r of [].concat(!has(S,'required')||S.required==null?[]:S.required)){const n=typeof r==='string'?known(r):null;if(!n||mine(String(r))||!has(out.values,n))say(at(S,'required')+': '+JSON.stringify(r)+' is not one of the settings this mod makes, so it cannot be required.');else out.required[n]=m.name;}}
  return out;}
const api={settings,LOOSE,loosePath,order,merge,fromFiles,fromZip,load,apply,resource,isIdList};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabMods=api;
})(typeof window!=='undefined'?window:globalThis);
