/* Rabblings engine: Quarantine's Save Game and Load Game screens (SAVESCR.IMG, LOADSCR.IMG, SAVEFONT.SPR).
   Our own code. Five places, as in the game; games are kept in this browser's storage. Up and down pick a place;
   on the save screen type a name and press Enter; on the load screen Enter loads; Esc goes back. */
(function(root){
'use strict';
const KEY='quarantine.saves.v1',N=5,X=30,Y0=46,STEP=24;
/* the five places are kept by the engine's shared saves (lib/saves.js): use(store) hands one in; games saved before
   that, under the old key, are brought into it once. Without a store, they stay in memory only. */
let store=null,mem=new Array(N).fill(null),notes=[];
const good=v=>v&&typeof v==='object'&&typeof v.name==='string'&&v.st&&typeof v.st==='object';
function use(S){store=S;notes=[];if(!S)return;
  /* games saved before, under the old key, come in once, place by place; a damaged one is named and left where it was */
  let old=null;try{old=JSON.parse(localStorage.getItem(KEY)||'null');}catch(e){notes.push('The games saved before could not be read; they have been left as they were.');}
  if(Array.isArray(old)&&!localStorage.getItem('rabsave:moved:'+KEY)){let all=true;
    old.forEach((v,i)=>{if(v==null||i>=N)return;if(!good(v)){notes.push('An older saved game in place '+(i+1)+' is damaged and was not brought in.');return;}
      if(S.list().some(x=>x.slot===String(i))){notes.push('An older saved game for place '+(i+1)+' was not brought in, because that place is already used.');all=false;return;}
      const r=S.save(String(i),v,v.name);if(!r.ok){notes.push(r.error);all=false;}});
    if(all)try{localStorage.setItem('rabsave:moved:'+KEY,'1');}catch(e){}}}
/* the five places; an empty one offers a game saved from another copy or release of Quarantine (marked so) */
function all(){if(!store)return mem.slice();const out=[];const others=store.others();
  for(let i=0;i<N;i++){const has=store.list().some(x=>x.slot===String(i)),r=has?store.load(String(i)):null;
    if(r&&!r.ok){notes.push('Place '+(i+1)+': '+r.error);out.push({name:'CANNOT BE READ',broken:true});continue;}
    if(r&&r.notes&&r.notes.length)notes.push(...r.notes);
    if(r&&good(r.data)){out.push(r.data);continue;}
    const o=others.find(x=>x.slot===String(i));out.push(o?{name:(o.label||'GAME').slice(0,9)+' (OTHER)',other:o}:null);}
  return out;}
function put(i,v){if(!store){mem[i]=v;return;}const r=store.save(String(i),v,v&&v.name);if(!r.ok)notes.push(r.error);}
/* a game from another copy is copied into this copy's place before it loads */
function take(i,v){if(!v||v.broken)return null;if(!v.other)return v;const r=store.adopt(v.other.id,v.other.slot,String(i));if(!r.ok){notes.push(r.error);return null;}const l=store.load(String(i));return l.ok&&good(l.data)?l.data:null;}
function scene(mode,{img,font,onDone,make,load}){const slots=all();let sel=0,t=0,name=slots[0]&&!slots[0].other&&!slots[0].broken?slots[0].name:'';
  const draw=(S)=>{S.setPal(img.pal);S.clear(0);S.pic(img,0,0);
    for(let i=0;i<N;i++){const s=slots[i];const txt=i===sel&&mode==='save'?name+(Math.floor(t*3)%2?'_':''):s?String(s.name||''):'EMPTY';
      S.text(font,txt.slice(0,16),X,Y0+i*STEP,{first:32,gap:-6,space:10});if(i===sel)S.rect(X,Y0+i*STEP+17,Math.max(20,S.measure(font,txt.slice(0,16),{first:32,gap:-6,space:10})),1,250);}
    S.bright=Math.min(1,t/0.3);};
  return {name:mode,tick(dt){t+=dt;},draw,
    key(e){if(e.code==='ArrowUp'){sel=(sel+N-1)%N;name=slots[sel]&&!slots[sel].other&&!slots[sel].broken?slots[sel].name:'';}else if(e.code==='ArrowDown'){sel=(sel+1)%N;name=slots[sel]&&!slots[sel].other&&!slots[sel].broken?slots[sel].name:'';}
      else if(e.code==='Escape')onDone();
      else if(e.code==='Enter'){if(mode==='save'){const v=make();v.name=(name||'GAME '+(sel+1)).toUpperCase();put(sel,v);slots[sel]=v;onDone();}else if(slots[sel]){const v=take(sel,slots[sel]);if(v)load(v);}}
      else if(mode==='save'){if(e.code==='Backspace')name=name.slice(0,-1);else if(e.key&&e.key.length===1&&/[ -~]/.test(e.key)&&name.length<16)name+=e.key.toUpperCase();}}};}
const api={scene,all,put,use,take,KEY,get notes(){return notes;},get store(){return store;}};
if(typeof module!=='undefined')module.exports=api;else root.QSAVE=api;
})(typeof window!=='undefined'?window:globalThis);
