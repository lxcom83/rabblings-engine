/* Rabblings Engine: on-screen movement for games that go by squares: walk, turn a quarter, sidestep, use. Shared by every grid dungeon. Our own code.
   Two forms, drawn with the shared skin (ui/skin.js): 'round', the wheel, for a phone held upright: walk up and down, sidestep at the sides, turn in the upper
   corners, use in the middle, two spare corners below. 'keys', six keys for a phone held sideways: turn left, forward, turn right over sidestep left, back,
   sidestep right, and two spare keys under them.

     const pad=RabTurnPad.create({
       parent,                     the element it is drawn in
       form: 'round' | 'keys',     width: 200   how wide it may be, in page pixels; never less than it takes for every key to be 48
       step(id)                    one step: at once, and again and again while the key is held; or
       hold(id, down)              for a game that walks for as long as a key is down
       first: 380, every: 190,     milliseconds before the first repeat, and between repeats (step only; use and the spare keys never repeat)
       words: {fwd:'March'},       other names for screen readers
       spare: [{id:'run', word:'Run', icon:'actions/move', on:false}, null] })   what the game puts on the two spare keys, or nothing: then they are blank and dead
     pad.element, pad.set({form, width}), pad.spare([a, b]) (at any time: walking and fighting may differ), pad.enable(id, on),
     pad.release() (let go of everything: a menu opens), pad.width, pad.height
   ids: fwd back tl tr (turn) left right (sidestep) use, and whatever the spare keys are given. Load ui/skin.js first. */
(function(root){
'use strict';
const LEAST=48,GAP=4,MOVES=['tl','fwd','tr','left','back','right'],WORDS={fwd:'Forward',back:'Back',tl:'Turn left',tr:'Turn right',left:'Step left',right:'Step right',use:'Use'},
 PIC={tl:'key-turn-left',fwd:'key-forward',tr:'key-turn-right',left:'key-left',back:'key-back',right:'key-right',spare0:'key-spare-l',spare1:'key-spare-r'};
/* the wheel (touch/turn-pad), in parts of its width: the four keys, the compass, and the corners, whose reach runs over the ring to its outer edge */
const A=.357,B=.643,R=.49,RIN=.215,WHEEL={fwd:[A,0,B-A,.305],back:[A,.695,B-A,.305],left:[0,A,.305,B-A],right:[.695,A,.305,B-A],use:[.305,.305,.39,.39]};
const corner=(sx,sy)=>{const e=Math.sqrt(R*R-(.5-A)*(.5-A)),lo=.5-e,box=[sx<0?lo:B,sy<0?lo:B,A-lo,A-lo],P=[];const a0=Math.atan2(.5-A,e),a1=Math.PI/2-a0;
 for(let i=0;i<=8;i++){const a=a0+(a1-a0)*i/8;P.push([.5+sx*R*Math.cos(a),.5+sy*R*Math.sin(a)]);}
 const b0=Math.acos(Math.min(1,(.5-A)/RIN)),near=RIN>(.5-A)*Math.SQRT2;if(near)for(let i=0;i<=4;i++){const a=b0+(Math.PI/2-2*b0)*i/4;P.push([.5+sx*RIN*Math.cos(a),.5+sy*RIN*Math.sin(a)]);}else P.push([.5+sx*(.5-A),.5+sy*(.5-A)]);
 return {box,poly:P.map(([x,y])=>[(x-box[0])/box[2],(y-box[1])/box[3]])};};
const CORNERS={tl:corner(-1,-1),tr:corner(1,-1),spare0:corner(-1,1),spare1:corner(1,1)};
/* where each key lies, in page pixels: {id:[x, y, w, h]}, width, height */
function places(form,width){const o={};
 if(form==='keys'){const s=Math.max(LEAST,Math.floor(((width||160)-2*GAP)/3)),W=3*s+2*GAP,sw=(W-2*GAP)/2,sh=Math.max(LEAST,Math.round(sw*164/260));
  [['tl','fwd','tr'],['left','back','right']].forEach((row,j)=>row.forEach((id,i)=>{o[id]=[i*(s+GAP),j*(s+GAP),s,s];}));o.spare0=[0,2*(s+GAP),sw,sh];o.spare1=[W-sw,2*(s+GAP),sw,sh];o.width=W;o.height=2*(s+GAP)+sh;return o;}
 const W=Math.max(Math.ceil(LEAST/(B-A)),Math.round(width||200));for(const id in WHEEL)o[id]=WHEEL[id].map(v=>v*W);for(const id in CORNERS)o[id]=CORNERS[id].box.map(v=>v*W);o.width=o.height=W;return o;}
/* held down: a step at once, then again and again until it is let go. later/cancel: the game's own clock, if it has one */
function repeater(o){const held=new Map(),later=o.later||((f,ms)=>setTimeout(f,ms)),cancel=o.cancel||(t=>clearTimeout(t));
 const again=(id,ms)=>held.set(id,later(()=>{if(!held.has(id))return;o.step(id);if(held.has(id))again(id,o.every||190);},ms));
 return {down(id){if(held.has(id))return;held.set(id,0);o.step(id);if(held.has(id)&&MOVES.includes(id))again(id,o.first||380);},up(id){if(!held.has(id))return;cancel(held.get(id));held.delete(id);},stop(){for(const id of [...held.keys()])this.up(id);},get held(){return [...held.keys()];}};}
let styled=false;
function style(){if(styled)return;styled=true;const s=document.createElement('style');s.textContent='.rab-turnpad{position:relative;touch-action:none;user-select:none;-webkit-user-select:none;filter:drop-shadow(0 2px 3px #000)}'+
 '.rab-turnpad button{position:absolute;box-sizing:border-box;padding:0;margin:0;border:0;background:0 0/100% 100% no-repeat;cursor:pointer;touch-action:none;-webkit-tap-highlight-color:transparent}'+
 '.rab-turnpad button.over{filter:brightness(1.12)}.rab-turnpad button.down{filter:brightness(1.4);transform:translateY(1px) scale(.97)}.rab-turnpad button.lit{filter:brightness(1.3) sepia(.35) saturate(1.5)}.rab-turnpad button.off{filter:grayscale(.8) brightness(.6)}.rab-turnpad button.dead{cursor:default;pointer-events:none;visibility:hidden}.rab-turnpad[data-form=keys] button.dead{visibility:visible}'+
 '.rab-turnpad button img{position:absolute;pointer-events:none;object-fit:contain;transform:translate(-50%,-50%)}.rab-turnpad button img.turn{filter:brightness(1.75) contrast(1.05) drop-shadow(0 0 2px #000) drop-shadow(0 0 2px #000)}.rab-turnpad button:focus-visible{outline:2px solid #f0d890}';document.head.appendChild(s);}
function create(o){style();const el=document.createElement('div');el.className='rab-turnpad';el.setAttribute('role','group');el.setAttribute('aria-label','Movement');
 let form=o.form||'round',width=o.width,at=null,spare=[null,null];const keys={},off=new Set(),down=new Set(),rep=o.step?repeater(o):null,url=(g,n)=>root.RabSkin?root.RabSkin.url(g,n):'../ui/skins/bronze/'+g+'/'+n+'.webp';
 const nameOf=k=>k.startsWith('spare')?spare[+k[5]]&&spare[+k[5]].id:k,look=(k,over)=>{const b=keys[k],q=k.startsWith('spare')?spare[+k[5]]:{};b.classList.toggle('dead',!q);b.classList.toggle('off',off.has(nameOf(k)));b.classList.toggle('down',down.has(k));b.classList.toggle('over',!!over&&!down.has(k));b.classList.toggle('lit',!!(q&&q.on)&&!down.has(k));};
 const press=k=>{const id=nameOf(k);if(!id||off.has(id)||down.has(k))return;down.add(k);look(k);keys[k].sent=id;if(rep)rep.down(id);else o.hold(id,true);},let_go=k=>{if(!down.delete(k))return;look(k);const id=keys[k].sent;if(rep)rep.up(id);else o.hold(id,false);};
 for(const k of [...MOVES,'use','spare0','spare1']){const b=keys[k]=document.createElement('button');b.type='button';b.dataset.pad=k;
  b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();try{b.setPointerCapture(e.pointerId);}catch(x){}press(k);});for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>let_go(k));
  b.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')look(k,true);});b.addEventListener('pointerleave',()=>look(k));b.addEventListener('contextmenu',e=>e.preventDefault());
  b.addEventListener('click',e=>{if(e.detail===0){press(k);setTimeout(()=>let_go(k),90);}});   /* from a keyboard or a screen reader: one step */
  el.appendChild(b);}
 const name=(b,w)=>{b.title=w;b.setAttribute('aria-label',w);};for(const k of [...MOVES,'use'])name(keys[k],(o.words&&o.words[k])||WORDS[k]);
 function setSpare(L){for(const k of ['spare0','spare1'])let_go(k);spare=[0,1].map(i=>(L&&L[i])||null);spare.forEach((q,i)=>{const b=keys['spare'+i];b.textContent='';b.disabled=!q;name(b,q?q.word:'');if(q&&q.icon){const im=document.createElement('img'),j=q.icon.indexOf('/');im.src=url(q.icon.slice(0,j),q.icon.slice(j+1));im.alt='';im.draggable=false;im.onerror=()=>im.remove();b.appendChild(im);}look('spare'+i);});icons();}
 /* the wheel's own turning arrows are dark at a phone's size, and the most used: the skin's lie over them, lighter */
 for(const [k,n] of [['tl','turn-left'],['tr','turn-right']]){const im=document.createElement('img');im.className='turn';im.src=url('touch',n);im.alt='';im.draggable=false;im.onerror=()=>im.remove();keys[k].appendChild(im);}
 /* on the wheel a spare key's sign stands on the slate, not in the middle of its reach, which goes out over the ring */
 function icons(){for(const k of ['tl','tr']){const im=keys[k].firstChild,p=at[k],W=at.width;if(!im||!im.style)continue;im.style.display=form==='round'?'':'none';if(form==='round')Object.assign(im.style,{left:((k==='tr'?.742:.258)*W-p[0])+'px',top:(.262*W-p[1])+'px',width:W*.175+'px',height:W*.175+'px'});}
  for(let i=0;i<2;i++){const im=keys['spare'+i].firstChild;if(!im||!im.style||!at)continue;const p=at['spare'+i],W=at.width;if(form==='round')Object.assign(im.style,{left:((i?.757:.243)*W-p[0])+'px',top:(.735*W-p[1])+'px',width:W*.15+'px',height:W*.15+'px'});else Object.assign(im.style,{left:'50%',top:'47%',width:'44%',height:'58%'});}}
 function lay(){at=places(form,width);el.style.width=at.width+'px';el.style.height=at.height+'px';el.dataset.form=form;const wheel=form==='round';el.style.background=wheel?'url("'+url('touch','turn-pad')+'") 0 0/100% 100% no-repeat':'';
  for(const k in keys){const b=keys[k],p=at[k];b.style.display=p?'':'none';if(!p)continue;Object.assign(b.style,{left:p[0]+'px',top:p[1]+'px',width:p[2]+'px',height:p[3]+'px'});
   if(wheel){b.style.background='url("'+url('touch','turn-pad')+'") '+-p[0]+'px '+-p[1]+'px/'+at.width+'px '+at.width+'px no-repeat';b.style.clipPath=CORNERS[k]?'polygon('+CORNERS[k].poly.map(([x,y])=>(x*100).toFixed(1)+'% '+(y*100).toFixed(1)+'%').join(',')+')':k==='use'?'circle(50%)':'inset(0 round '+at.width*.04+'px)';}
   else{b.style.background='url("'+url('touch',PIC[k]||'')+'") 0 0/100% 100% no-repeat';b.style.clipPath='';if(k==='use')b.style.display='none';}look(k);}icons();}
 lay();setSpare(o.spare);if(o.parent)o.parent.appendChild(el);const release=()=>{for(const k of [...down])let_go(k);};if(root.addEventListener)root.addEventListener('blur',release);
 return {element:el,set(n){release();form=n.form||form;width=n.width||width;lay();},spare:setSpare,enable(id,on){if(on)off.delete(id);else off.add(id);for(const k in keys)if(nameOf(k)===id){if(!on)let_go(k);keys[k].disabled=!on;look(k);}},release,get width(){return at.width;},get height(){return at.height;},get form(){return form;}};}
const api={create,places,repeater,CORNERS,WORDS,LEAST};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabTurnPad=api;
})(typeof window!=='undefined'?window:globalThis);
