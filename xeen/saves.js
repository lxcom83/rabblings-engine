/* Where World of Xeen and Swords of Xeen keep their games: the engine's shared saves (lib/saves.js), one automatic game and ten named places for each of the two.
   This file only knows what an older version of this page kept under which name, and which copies of the game belong to the same player. Our own code.
     const s=XeenSaves.create({copy(a) -> bytes of the small file a copy is known by (its .CUR), or null; same(a) -> fingerprints of the player's other copies of it;
       old(a) -> names the automatic game had before, newest way first; whole() -> the name before that; ruleset, mods(), storage})     a: 'world' or 'swords'
     s.auto(a), s.putAuto(a,text)     s.list(a), s.put(a,i,name,text,{war,lvl}), s.data(a,i)     s.away(a,text) puts a game aside     s.foreign(a), s.adopt(a,id)
     s.exportText(a,slot), s.exportName(a,slot), s.importText(a,text)     s.notes: what the last game read had to say, s.error: why the last one could not be read */
(function(root){
'use strict';
const R=(typeof module!=='undefined'&&module.exports)?require('../lib/saves.js'):root.RabSaves;
const PLACES=10,GAME={world:'xeen',swords:'xeen-swords'},place=i=>'place'+(i+1);
function create(o){const st=o.storage||localStorage,get=k=>{try{return st.getItem(k);}catch(e){return null;}},open=new Map(),S={notes:[],error:''};
 const bring=v=>{if(typeof v==='string')v=JSON.parse(v);return v&&v.plays?{save:v}:null;};
 /* the store for one adventure and the copy of it that is loaded. Games of older versions come in the first time; the old ones stay where they were */
 function store(a){const b=o.copy(a);if(!b)return null;const id=R.fingerprint(b),mods=o.mods?o.mods():[],key=a+id+mods.map(m=>m.id).join();if(open.has(key))return open.get(key);
  const T=R.open({game:GAME[a],id,version:1,ruleset:o.ruleset?{version:o.ruleset(a)}:null,mods,storage:st});open.set(key,T);
  const has=s=>T.list().some(x=>x.slot===s),kin=new Set(o.same?o.same(a):[]);
  if(!has('auto'))for(const k of o.old?o.old(a):[])if(T.legacy(k,'auto','Automatic',bring))break;
  if(!has('auto')&&o.whole)try{const v=JSON.parse(get(o.whole())||'null');if(v&&v.plays){const mine=k=>(k==='swords'?'swords':'world')===a;if(Object.keys(v.plays).some(mine)){for(const k of Object.keys(v.plays))if(!mine(k))delete v.plays[k];T.save('auto',{save:v},'Automatic');}}}catch(e){}
  let names=[];try{names=JSON.parse(get('xeenlab-slots:'+a)||'[]')||[];}catch(e){}
  for(let i=0;i<PLACES;i++)if(names[i]&&!has(place(i)))T.legacy('xeenlab-slots:'+a+':'+i,place(i),names[i].name,v=>{const d=bring(v);if(d)Object.assign(d,{at:names[i].at,war:names[i].war,lvl:names[i].lvl});return d;});
  if(!has('aside'))T.legacy('xeenlab-backup:'+a,'aside','Put aside',bring);
  for(const x of T.others())if(kin.has(x.id)&&!has(x.slot))T.adopt(x.id,x.slot);   /* the player's other copy of the same game */
  return T;}
 function read(a,slot){const T=store(a);S.notes=[];S.error='';if(!T||!T.list().some(x=>x.slot===slot))return null;const r=T.load(slot);if(!r.ok||!r.data||!r.data.save){S.error=r.error||'That save can\'t be read.';return null;}S.notes=r.notes||[];return r.data;}
 const text=d=>d&&JSON.stringify(d.save),write=(a,slot,t,label,more)=>{const T=store(a);if(!T)return false;const r=T.save(slot,Object.assign({save:JSON.parse(t)},more),label);if(!r.ok)S.error=r.error;return r.ok;};
 /* what is in each place: {name, at, war, lvl} or null */
 function list(a){const T=store(a),out=Array(PLACES).fill(null);if(!T)return out;for(const x of T.list()){const m=/^place(\d+)$/.exec(x.slot);if(!m||+m[1]<1||+m[1]>PLACES)continue;const r=x.broken?null:T.load(x.slot),d=r&&r.ok&&r.data||{};
   out[+m[1]-1]={name:x.label||'Unnamed',at:d.at||Date.parse(x.saved)||0,war:d.war,lvl:d.lvl};}return out;}
 return Object.assign(S,{PLACES,list,auto:a=>text(read(a,'auto')),putAuto:(a,t)=>write(a,'auto',t,'Automatic'),away:(a,t)=>write(a,'aside',t,'Put aside'),
  put:(a,i,name,t,more)=>write(a,place(i),t,String(name).slice(0,20),Object.assign({at:Date.now()},more)),data:(a,i)=>text(read(a,place(i))),
  /* a game kept with a copy this page has not been told belongs to the same player: {id, saved} of the newest, or null */
  foreign(a){const T=store(a);if(!T)return null;return T.others().filter(x=>x.slot==='auto').sort((p,q)=>String(q.saved).localeCompare(String(p.saved)))[0]||null;},
  adopt(a,id){const T=store(a);if(!T)return false;let ok=false;for(const x of T.others())if(x.id===id&&!T.list().some(y=>y.slot===x.slot)){const r=T.adopt(id,x.slot);if(x.slot==='auto')ok=r.ok;}return ok;},
  exportText:(a,slot)=>{const T=store(a);return T&&T.exportText(slot);},exportName:(a,slot)=>{const T=store(a);return T?T.exportName(slot):'';},
  /* a save file: into the first empty place, or beside them where there is none. {ok, place, error} */
  importText(a,t){const T=store(a);if(!T)return {ok:false,error:'Add your game files first.'};const L=list(a),i=L.findIndex(x=>!x);if(i<0)return {ok:false,error:'All ten places are full. Save over one of them first, or this file has nowhere to go.'};
   const r=T.importText(t,place(i));if(r.ok&&!read(a,place(i))){T.remove(place(i));return {ok:false,error:'That file is not a saved game of this game.'};}return r.ok?{ok:true,place:i,notes:r.notes}:r;}});}
const XeenSaves={create,PLACES};
if(typeof module!=='undefined'&&module.exports)module.exports=XeenSaves;else root.XeenSaves=XeenSaves;
})(typeof self!=='undefined'?self:this);
