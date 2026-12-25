/* Rabblings Engine: saved games, shared by every game. Our own code.
   Three tiers (see the Master Rules, "Saves"): the local store in this browser (always the source of truth), a save
   file the player can export and import, and later account sync. Only the first two live here.

   Saves are keyed by game plus a short fingerprint of one small identifying file from the player's copy, so they are
   found again however the folder is chosen. A save carries its version, the ruleset version and the mods that were
   loaded, so an old save can be brought forward and a bug report can be reproduced.

     RabSaves.fingerprint(bytes) -> 16 hex digits (not a security hash; it only tells copies apart)
     const S = RabSaves.open({game, id, version, migrate:{1:fn,...}, ruleset:{version}, mods:[{id,name,version}],
                              storage})          storage defaults to the browser's localStorage
       S.list()                -> [{slot, label, saved, version}] newest first
       S.save(slot, data, label)
       S.load(slot)            -> {ok:true, data, meta, notes:[]} or {ok:false, error, meta}  (never throws, never deletes)
       S.remove(slot)
       S.exportText(slot)      -> the save as a file's text (JSON);  S.exportName(slot) -> a file name for it
       S.importText(text, slot)-> {ok, slot, error}
       S.exportFile(slot)      -> {name, blob} for the page to offer as a download, or null
       S.download(slot)        -> the browser saves the .rabsave file (no screen of its own; a game's button calls it)
       S.importFile(file, slot)-> Promise of {ok, slot, error}: a .rabsave file the player chose (8 MB at most)
       S.others()              -> saves of this game made from another copy or release: [{id, slot, label, saved}]
       S.adopt(id, slot, newSlot) copies one of those into this copy's saves
       S.unsaved()             -> after a save that did not fit: {name, blob} of that very game, for a file; otherwise null
       S.temporary             -> true where the browser keeps nothing: these saves are gone with the page
       S.legacy(key, slot, label, convert) brings a save from an older storage key in, once, and keeps the old one
   A migration migrate[v] turns version v data into version v+1. */
(function(root){
'use strict';
const FORMAT='rabblings-save',PREFIX='rabsave:',MAX_FILE=8*1024*1024;
function fingerprint(b){let h1=0x811c9dc5,h2=0x01000193^b.length;
  for(let i=0;i<b.length;i++){h1=Math.imul(h1^b[i],0x01000193)>>>0;h2=Math.imul(h2^b[i]^(i&255),0x5bd1e995)>>>0;}
  return (h1>>>0).toString(16).padStart(8,'0')+(h2>>>0).toString(16).padStart(8,'0');}
function memoryStore(){const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),
  key:i=>[...m.keys()][i]??null,get length(){return m.size;}};}
let passing=null;
function browserStore(){try{const s=root.localStorage;s.setItem('rabsave:test','1');s.removeItem('rabsave:test');return s;}catch(e){passing=passing||Object.assign(memoryStore(),{temporary:true});return passing;}}
const okName=s=>String(s).replace(/[^A-Za-z0-9 ._-]/g,'').slice(0,60)||'save';
function open(cfg){
  if(!cfg||!cfg.game)throw new Error('a save store needs the game name');
  const st=cfg.storage||browserStore(),game=String(cfg.game),id=String(cfg.id||'any'),version=cfg.version|0||1,migrate=cfg.migrate||{};
  const base=PREFIX+game+':',key=slot=>base+id+':'+slot;
  const keys=()=>{const out=[];for(let i=0;i<st.length;i++){const k=st.key(i);if(k&&k.startsWith(base))out.push(k);}return out;};
  const read=k=>{try{return JSON.parse(st.getItem(k));}catch(e){return undefined;}};
  function wrap(data,label){return {format:FORMAT,game,id,version,saved:new Date().toISOString(),label:label==null?'':String(label),
    ruleset:cfg.ruleset?{version:cfg.ruleset.version??null}:null,mods:(cfg.mods||[]).map(m=>({id:m.id,name:m.name,version:m.version??null})),data};}
  function bring(rec){const notes=[];let v=rec.version|0,d=rec.data;
    if(v>version)return {error:'This save was made by a newer version of the game (save version '+v+', this one reads up to '+version+').'};
    while(v<version){const f=migrate[v];if(!f)return {error:'This save is version '+v+' and there is no way yet to bring it up to version '+version+'.'};
      try{d=f(d);}catch(e){return {error:'This save is version '+v+' and could not be brought up to date: '+e.message};}v++;notes.push('Brought forward from save version '+(v-1)+'.');}
    const had=(rec.mods||[]).map(m=>m.id),now=(cfg.mods||[]).map(m=>m.id);
    const gone=had.filter(m=>!now.includes(m));if(gone.length)notes.push('This save was made with mods that are not loaded now: '+gone.join(', ')+'.');
    if(rec.ruleset&&cfg.ruleset&&rec.ruleset.version!=null&&cfg.ruleset.version!=null&&rec.ruleset.version!==cfg.ruleset.version)
      notes.push('This save was made with ruleset version '+rec.ruleset.version+'; the game now uses '+cfg.ruleset.version+'.');
    return {data:d,notes};}
  function check(rec){if(!rec||typeof rec!=='object')return 'This is not a saved game.';
    if(rec.format!==FORMAT)return 'This is not a Rabblings saved game.';
    if(rec.game!==game)return 'This save belongs to another game ('+rec.game+').';return null;}
  let failed=null;
  const hand=f=>{const u=URL.createObjectURL(f.blob),a=document.createElement('a');a.href=u;a.download=f.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);return {ok:true,name:f.name};};
  const S={temporary:!!st.temporary,
    unsaved(){return failed?{name:okName(game+' '+(failed.label||'save'))+'.rabsave',blob:new Blob([JSON.stringify(failed,null,1)],{type:'application/json'})}:null;},
    downloadUnsaved(){const f=S.unsaved();return f?hand(f):{ok:false,error:'There is nothing waiting to be saved.'};},
    list(){const out=[];for(const k of keys()){if(!k.startsWith(base+id+':'))continue;const r=read(k);const slot=k.slice((base+id+':').length);
      out.push(r&&typeof r==='object'?{slot,label:typeof r.label==='string'?r.label.slice(0,60):'',saved:typeof r.saved==='string'?r.saved:'',version:r.version|0}:{slot,label:'(this save cannot be read)',saved:'',version:0,broken:true});}
      return out.sort((a,b)=>String(b.saved).localeCompare(String(a.saved)));},
    save(slot,data,label){const rec=wrap(data,label);try{st.setItem(key(slot),JSON.stringify(rec));failed=null;return {ok:true};}
      catch(e){failed=rec;return {ok:false,error:'The game could not be saved in this browser: its room for saved games may be full.'};}},
    load(slot){const raw=st.getItem(key(slot));if(raw==null)return {ok:false,error:'There is no save in slot '+slot+'.'};
      let rec;try{rec=JSON.parse(raw);}catch(e){return {ok:false,error:'The save in slot '+slot+' is damaged and cannot be read. It has been kept.'};}
      const bad=check(rec);if(bad)return {ok:false,error:bad,meta:rec};
      const b=bring(rec);if(b.error)return {ok:false,error:b.error,meta:rec};return {ok:true,data:b.data,meta:rec,notes:b.notes};},
    remove(slot){st.removeItem(key(slot));},
    exportText(slot){const raw=st.getItem(key(slot));if(raw==null)return null;try{return JSON.stringify(JSON.parse(raw),null,1);}catch(e){return raw;}},
    exportName(slot){const r=read(key(slot))||{};return okName(game+' '+(r.label||slot))+'.rabsave';},
    importText(text,slot){let rec;try{rec=JSON.parse(text);}catch(e){return {ok:false,error:'That file is not a saved game.'};}
      const bad=check(rec);if(bad)return {ok:false,error:bad};const b=bring(rec);if(b.error)return {ok:false,error:b.error};
      rec.id=id;rec.label=String(rec.label==null?'':typeof rec.label==='object'?'':rec.label).slice(0,60);rec.saved=String(rec.saved||'').slice(0,40);   /* a file's own label and date are only ever short text */
      slot=slot==null?'import-'+Date.now():slot;try{st.setItem(key(slot),JSON.stringify(rec));}catch(e){return {ok:false,error:'The save could not be kept in this browser: its room for saved games may be full.'};}
      return {ok:true,slot,notes:b.notes};},
    exportFile(slot){const t=S.exportText(slot);if(t==null)return null;return {name:S.exportName(slot),blob:new Blob([t],{type:'application/json'})};},
    download(slot){const f=S.exportFile(slot);if(!f)return {ok:false,error:'There is no save in that place.'};
      if(typeof document==='undefined')return {ok:false,error:'Saving a file needs a browser page.'};
      return hand(f);},
    async importFile(file,slot){if(!file)return {ok:false,error:'No file was chosen.'};
      if(file.size>MAX_FILE)return {ok:false,error:(file.name||'That file')+' is larger than a saved game can be (8 MB).'};
      let t;try{t=await file.text();}catch(e){return {ok:false,error:(file.name||'That file')+' could not be read.'};}
      const r=S.importText(t,slot);if(!r.ok&&file.name)r.error=file.name+': '+r.error;return r;},
    others(){const out=[];for(const k of keys()){const rest=k.slice(base.length),i=rest.indexOf(':');const kid=rest.slice(0,i);if(kid===id)continue;
      const r=read(k);out.push({id:kid,slot:rest.slice(i+1),label:r&&r.label||'',saved:r&&r.saved||''});}return out;},
    adopt(other,slot,newSlot){const raw=st.getItem(base+other+':'+slot);if(raw==null)return {ok:false,error:'That save is no longer there.'};return S.importText(raw,newSlot==null?slot:newSlot);},
    legacy(oldKey,slot,label,convert){const done=PREFIX+'moved:'+oldKey;if(st.getItem(done))return false;const raw=st.getItem(oldKey);if(raw==null)return false;
      let d;try{d=JSON.parse(raw);}catch(e){d=raw;}if(convert)try{d=convert(d);}catch(e){return false;}
      if(d==null)return false;const r=S.save(slot,d,label);if(r.ok)st.setItem(done,'1');return r.ok;}};
  return S;}
const api={open,fingerprint,memoryStore,FORMAT};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabSaves=api;
})(typeof window!=='undefined'?window:globalThis);
