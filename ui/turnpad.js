/* Rabblings Engine: on-screen movement for games that go by squares: walk, turn a quarter, sidestep, use. Shared by every grid dungeon. Our own code.
   Two forms, from the owner's drawings: 'block', nine keys in a rounded block, for a phone held upright
       turn left     forward   turn right
       sidestep left   use     sidestep right
       turn around    back     map
   and 'arc', six keys in a gentle arc, for a phone held sideways: turn left, forward, turn right over sidestep left, back, sidestep right.

     const pad=RabTurnPad.create({
       parent,                     the element it is drawn in
       form: 'block' | 'arc',      size: 60   one key, in page pixels; never less than 48
       step(id)                    one step: at once, and again and again while the key is held; or
       hold(id, down)              for a game that walks for as long as a key is down
       first: 380, every: 190,     milliseconds before the first repeat, and between repeats (step only; use, around and map never repeat)
       keys: {map:{word:'Camp', icon:'icons/rest'}, around:false},   what a game puts on a key instead (icon: skin group/name), or false to leave it out
       paint(button, id, state) }) a game's own pictures; left out, the shared skin's (ui/skin.js). state: 'up', 'down', 'off', 'over'
     pad.element, pad.set({form, size}), pad.enable(id, on), pad.release() (let go of everything: a menu opens), pad.width, pad.height
   ids: tl fwd tr / left use right / around back map. "around" is one press; the game makes two quarter turns of it. Load ui/skin.js first. */
(function(root){
'use strict';
/* the blank keys cut from the owner's drawing, by form, in reading order. null until they are in the skin: the keys are then buttons/tile with shapes of ours.
   To swap them in: block:'touch/key-c-', arc:'touch/key-b-' */
const BLANKS={block:null,arc:null},AROUND=null;   /* AROUND: 'touch/turn-around' when it is there; until then the turning arrow with 180 under it */
const ROWS={block:[['tl','fwd','tr'],['left','use','right'],['around','back','map']],arc:[['tl','fwd','tr'],['left','back','right']]},IDS=ROWS.block.flat(),LEAST=48,GAP=4,ONCE=['use','around','map'];
const KEYS={fwd:['Forward','touch/forward'],back:['Back','touch/back'],tl:['Turn left','touch/turn-left'],tr:['Turn right','touch/turn-right'],left:['Step left','touch/left'],right:['Step right','touch/right'],use:['Use','touch/use'],around:['Turn around',AROUND||'touch/turn-left'],map:['Map','icons/map']};
const TILE={up:'tile',down:'tile-down',off:'tile-off',over:'tile-hi'};
const ROUND={tl:'74% 8px 8px 8px',tr:'8px 74% 8px 8px',around:'8px 8px 8px 74%',map:'8px 8px 74% 8px',fwd:'26% 26% 8px 8px',back:'8px 8px 26% 26%',left:'26% 8px 8px 26%',right:'8px 26% 26% 8px',use:'8px'};
/* where each key lies, in page pixels: {id:[x, y, size, degrees it leans]}, width, height */
function places(form,size,without){const s=Math.max(LEAST,Math.round(size||60)),g=GAP,o={},no=new Set(without||[]);
 if(form==='arc'){const lean=9,side=Math.round(s*.24),apart=Math.round(s*.17)+g;   /* the outer keys lean outwards and hang lower, as fingers do */
  const pad=Math.round(s*.08);ROWS.arc.forEach((row,j)=>row.forEach((id,i)=>{const in_=j?Math.round(s*.1):0;o[id]=[pad+i*(s+apart)+(i===0?in_:i===2?-in_:0),pad+j*(s+g+Math.round(s*.09))+(i===1?0:side),s,(i-1)*lean];}));
  o.width=3*s+2*apart+2*pad;o.height=2*s+g+Math.round(s*.09)+side+2*pad;}
 else{ROWS.block.forEach((row,j)=>row.forEach((id,i)=>{o[id]=[i*(s+g),j*(s+g),s,0];}));o.width=o.height=3*s+2*g;}
 for(const id of no)delete o[id];return o;}
/* held down: a step at once, then again and again until it is let go. later/cancel: the game's own clock, if it has one */
function repeater(o){const held=new Map(),later=o.later||((f,ms)=>setTimeout(f,ms)),cancel=o.cancel||(t=>clearTimeout(t));
 const again=(id,ms)=>held.set(id,later(()=>{if(!held.has(id))return;o.step(id);if(held.has(id))again(id,o.every||190);},ms));
 return {down(id){if(held.has(id))return;held.set(id,0);o.step(id);if(held.has(id)&&!ONCE.includes(id))again(id,o.first||380);},up(id){if(!held.has(id))return;cancel(held.get(id));held.delete(id);},stop(){for(const id of [...held.keys()])this.up(id);},get held(){return [...held.keys()];}};}
let styled=false;
function style(){if(styled)return;styled=true;const s=document.createElement('style');s.textContent='.rab-turnpad{position:relative;touch-action:none;user-select:none;-webkit-user-select:none}'+
 '.rab-turnpad button{position:absolute;box-sizing:border-box;padding:0;margin:0;border:0;background:none;cursor:pointer;touch-action:none;-webkit-tap-highlight-color:transparent;color:#efe2c4;font:600 10px/1.1 Georgia,serif;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden}'+
 '.rab-turnpad button.ours{border:3px solid #a8743c;background:#2c3034 center/132% 132% no-repeat;box-shadow:0 0 0 1px #120c06,inset 0 0 0 1px #4a2f14,inset 0 2px 3px rgba(255,255,255,.18),0 2px 4px #000}'+
 '.rab-turnpad button.ours.over{border-color:#d8a45a}.rab-turnpad button.ours.down{border-color:#f0c878;box-shadow:0 0 0 1px #120c06,inset 0 2px 8px #000,0 0 7px #f0a848}.rab-turnpad button.ours.off{border-color:#5a4a38}'+
 '.rab-turnpad button.blank{background:center/100% 100% no-repeat}.rab-turnpad button.blank.over{filter:brightness(1.12)}.rab-turnpad button.blank.down{filter:brightness(1.35)}.rab-turnpad button.blank.off{filter:grayscale(.7) brightness(.65)}'+
 '.rab-turnpad button img{width:58%;height:58%;object-fit:contain;pointer-events:none;display:block}.rab-turnpad button.down img{transform:translateY(1px) scale(.95);filter:brightness(1.3)}.rab-turnpad button.off img{opacity:.45}.rab-turnpad button small{font-size:9px;pointer-events:none}'+
 '.rab-turnpad button:focus-visible{outline:2px solid #f0d890;outline-offset:1px}';document.head.appendChild(s);}
function create(o){style();const el=document.createElement('div');el.className='rab-turnpad';el.setAttribute('role','group');el.setAttribute('aria-label','Movement');
 const mine=o.keys||{},without=IDS.filter(id=>mine[id]===false),B={},off=new Set(),down=new Set();let form=o.form||'block',size=o.size||60,at=null;
 const word=id=>(mine[id]&&mine[id].word)||KEYS[id][0],icon=id=>(mine[id]&&mine[id].icon)||KEYS[id][1],rep=o.step?repeater(o):null;
 const url=n=>{const i=n.indexOf('/'),g=n.slice(0,i),p=n.slice(i+1);return root.RabSkin?root.RabSkin.url(g,p):'../ui/skins/bronze/'+g+'/'+p+'.webp';};
 const look=(id,over)=>{const b=B[id],st=off.has(id)?'off':down.has(id)?'down':over?'over':'up',blank=BLANKS[form];for(const k of ['off','down','over'])b.classList.toggle(k,st===k);if(o.paint){o.paint(b,id,st);return;}
  b.classList.toggle('blank',!!blank);b.classList.toggle('ours',!blank);b.style.borderRadius=blank?'0':form==='block'?ROUND[id]:'10px';b.style.backgroundImage='url("'+(blank?url(blank+(ROWS[form].flat().indexOf(id)+1)):url('buttons/'+TILE[st]))+'")';};
 const press=id=>{if(off.has(id)||down.has(id))return;down.add(id);look(id);if(rep)rep.down(id);else o.hold(id,true);},let_go=id=>{if(!down.delete(id))return;look(id);if(rep)rep.up(id);else o.hold(id,false);};
 for(const id of IDS){if(without.includes(id))continue;const b=B[id]=document.createElement('button');b.type='button';b.dataset.pad=id;b.title=word(id);b.setAttribute('aria-label',word(id));
  if(!o.paint){const i=document.createElement('img');i.src=url(icon(id));i.alt='';i.draggable=false;i.onerror=()=>{b.textContent=word(id);};b.appendChild(i);if(id==='around'&&!AROUND&&!(mine.around&&mine.around.icon)){const t=document.createElement('small');t.textContent='180\u00b0';b.appendChild(t);}}
  b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();try{b.setPointerCapture(e.pointerId);}catch(x){}press(id);});
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>let_go(id));
  b.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&!down.has(id))look(id,true);});b.addEventListener('pointerleave',()=>{if(!down.has(id))look(id);});b.addEventListener('contextmenu',e=>e.preventDefault());
  b.addEventListener('click',e=>{if(e.detail===0){press(id);setTimeout(()=>let_go(id),90);}});   /* from a keyboard or a screen reader: one step */
  el.appendChild(b);}
 function lay(){at=places(form,size,without);el.style.width=at.width+'px';el.style.height=at.height+'px';el.dataset.form=form;
  for(const id in B){const p=at[id],b=B[id];b.style.display=p?'':'none';if(p){Object.assign(b.style,{left:p[0]+'px',top:p[1]+'px',width:p[2]+'px',height:p[2]+'px',transform:p[3]?'rotate('+p[3]+'deg)':''});look(id);}}}
 lay();if(o.parent)o.parent.appendChild(el);const release=()=>{for(const id of [...down])let_go(id);};if(root.addEventListener)root.addEventListener('blur',release);
 return {element:el,set(n){release();form=n.form||form;size=n.size||size;lay();},enable(id,on){if(!B[id])return;if(on)off.delete(id);else{let_go(id);off.add(id);}B[id].disabled=!on;look(id);},release,redraw(){for(const id in B)look(id);},get width(){return at.width;},get height(){return at.height;},get form(){return form;}};}
const api={create,places,repeater,KEYS,BLANKS,LEAST};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabTurnPad=api;
})(typeof window!=='undefined'?window:globalThis);
