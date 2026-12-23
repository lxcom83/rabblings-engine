/* Rabblings engine: Quarantine's Save Game and Load Game screens (SAVESCR.IMG, LOADSCR.IMG, SAVEFONT.SPR).
   Our own code. Five places, as in the game; games are kept in this browser's storage. Up and down pick a place;
   on the save screen type a name and press Enter; on the load screen Enter loads; Esc goes back. */
(function(root){
'use strict';
const KEY='quarantine.saves.v1',N=5,X=30,Y0=46,STEP=24;
function all(){try{const a=JSON.parse(localStorage.getItem(KEY)||'[]');while(a.length<N)a.push(null);return a.slice(0,N);}catch(e){return new Array(N).fill(null);}}
function put(i,v){const a=all();a[i]=v;try{localStorage.setItem(KEY,JSON.stringify(a));}catch(e){}}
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
const api={scene,all,put,KEY};
if(typeof module!=='undefined')module.exports=api;else root.QSAVE=api;
})(typeof window!=='undefined'?window:globalThis);
