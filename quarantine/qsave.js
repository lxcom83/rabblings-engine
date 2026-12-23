/* Rabblings engine: Quarantine's Save Game and Load Game screens (SAVESCR.IMG, LOADSCR.IMG, SAVEFONT.SPR).
   Our own code. Five places, as in the game; games are kept in this browser's storage. Up and down pick a place;
   on the save screen type a name and press Enter; on the load screen Enter loads; Esc goes back. */
(function(root){
'use strict';
const KEY='quarantine.saves.v1',N=5,X=30,Y0=46,STEP=24;
/* the five places are kept by the engine's shared saves (lib/saves.js): use(store) hands one in; games saved before
   that, under the old key, are brought into it once. Without a store, they stay in memory only. */
let store=null,mem=new Array(N).fill(null),notes=[];
function use(S){store=S;   // games under the old key are read in once, place by place
  if(S&&!localStorage.getItem('rabsave:moved:'+KEY)){try{const a=JSON.parse(localStorage.getItem(KEY)||'[]');a.forEach((v,i)=>{if(v&&i<N&&!S.list().some(x=>x.slot===String(i)))S.save(String(i),v,v.name);});localStorage.setItem('rabsave:moved:'+KEY,'1');}catch(e){}}}
function all(){if(!store)return mem.slice();notes=[];const out=[];for(let i=0;i<N;i++){const r=store.list().some(x=>x.slot===String(i))?store.load(String(i)):null;
    if(r&&!r.ok)notes.push('Place '+(i+1)+': '+r.error);else if(r&&r.notes&&r.notes.length)notes.push(...r.notes);out.push(r&&r.ok?r.data:null);}return out;}
function put(i,v){if(!store){mem[i]=v;return;}const r=store.save(String(i),v,v&&v.name);if(!r.ok)notes.push(r.error);}
function scene(mode,{img,font,onDone,make,load}){const slots=all();let sel=0,t=0,name=slots[0]?slots[0].name:'';
  const draw=(S)=>{S.setPal(img.pal);S.clear(0);S.pic(img,0,0);
    for(let i=0;i<N;i++){const s=slots[i];const txt=i===sel&&mode==='save'?name+(Math.floor(t*3)%2?'_':''):s?s.name:'EMPTY';
      S.text(font,txt.slice(0,16),X,Y0+i*STEP,{first:32,gap:-6,space:10});if(i===sel)S.rect(X,Y0+i*STEP+17,Math.max(20,S.measure(font,txt.slice(0,16),{first:32,gap:-6,space:10})),1,250);}
    S.bright=Math.min(1,t/0.3);};
  return {name:mode,tick(dt){t+=dt;},draw,
    key(e){if(e.code==='ArrowUp'){sel=(sel+N-1)%N;name=slots[sel]?slots[sel].name:'';}else if(e.code==='ArrowDown'){sel=(sel+1)%N;name=slots[sel]?slots[sel].name:'';}
      else if(e.code==='Escape')onDone();
      else if(e.code==='Enter'){if(mode==='save'){const v=make();v.name=(name||'GAME '+(sel+1)).toUpperCase();put(sel,v);slots[sel]=v;onDone();}else if(slots[sel])load(slots[sel]);}
      else if(mode==='save'){if(e.code==='Backspace')name=name.slice(0,-1);else if(e.key&&e.key.length===1&&/[ -~]/.test(e.key)&&name.length<16)name+=e.key.toUpperCase();}}};}
const api={scene,all,put,use,KEY,get notes(){return notes;}};
if(typeof module!=='undefined')module.exports=api;else root.QSAVE=api;
})(typeof window!=='undefined'?window:globalThis);
