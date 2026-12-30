/* Rabblings Engine: Aces of the Deep, the careers kept with the shared saves (lib/saves.js; Master Rules, "Saves"). Our own
   code. A career is one save, its place (0 to 9, the original's ten) the save's slot, so it goes to a .rabsave file and
   back through the Rabblings menu's Saves tab. The original's own GAMEnn.SAV is written apart (aotdfiles.careerSaveWrite).
   No DOM: node runs it in the tests.

     RabAotdSaves.create(S (RabSaves.open), keep) -> {list(), set(list), taken(i), get(i), valid(data), S}
       list()    the careers by place, holes where there is none
       set(list) writes what changed, removes what was cleared; -> '' or what went wrong, in words
       taken(i)  true where a save is there that cannot be read (never written over unasked)
   Careers kept the old way (the page's own store, key 'careers') are moved in once; the old copy stays. */
(function(root){
'use strict';
const num=v=>typeof v==='number'&&Number.isFinite(v);
/* a career from a file is the player's own, but it is text from outside: the fields the screens work with must be what they say */
function valid(d){return !!d&&typeof d==='object'&&!Array.isArray(d)&&typeof d.name==='string'&&d.name.length<=64&&Number.isInteger(d.type)&&d.type>=0&&d.type<7&&
  ['day','tons','score','rank','number','flotilla','base','period'].every(k=>num(d[k]))&&
  (d.sunk===undefined||Array.isArray(d.sunk)&&d.sunk.every(q=>q&&typeof q==='object'))&&(d.log===undefined||Array.isArray(d.log))&&
  (d.saveBytes===undefined||Array.isArray(d.saveBytes)&&d.saveBytes.length<100000&&d.saveBytes.every(v=>Number.isInteger(v)&&v>=0&&v<256));}
function create(S,keep){
  const places=()=>S.list().map(r=>r.slot).filter(s=>/^\d{1,3}$/.test(s)).map(Number);
  const read=i=>{const r=S.load(String(i));return r.ok&&valid(r.data)?r.data:null;};
  const taken=i=>S.list().some(r=>r.slot===String(i))&&!read(i);
  const list=()=>{const out=[];for(const i of places()){const d=read(i);if(d)out[i]=d;}return out;};
  function set(l){let err='';const have=places(),n=Math.max(l.length,have.length?Math.max(...have)+1:0);
    for(let i=0;i<n;i++){const c=l[i],old=read(i);if(c){if(old&&JSON.stringify(old)===JSON.stringify(c))continue;const r=S.save(String(i),c,c.name+', U-'+c.number);if(!r.ok)err=r.error;}
      else if(old)S.remove(String(i));}
    return err;}
  if(keep&&!keep.get('careersShared')){const old=keep.get('careers');if(Array.isArray(old)){const l=list();let ok=true;old.forEach((c,i)=>{if(!c||!valid(c))return;let k=i;while(l[k]||taken(k))k++;l[k]=c;});ok=!set(l);if(ok)keep.set('careersShared',1);}else keep.set('careersShared',1);}
  return {list,set,taken,get:read,valid,S};}
const api={create,valid};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAotdSaves=api;
})(typeof window!=='undefined'?window:globalThis);
