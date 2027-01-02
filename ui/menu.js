/* Rabblings Engine: the Rabblings badge and the one menu it opens, shared by every game (Master Rules, "The Rabblings
   badge and menu"). Our own code. The badge sits in a corner of the game; pressing it (or its key, F10, or calling
   open()) pauses the game and opens the menu. Nothing changes until Apply is pressed; Apply takes effect at once.

     const menu = RabMenu.create({
       game: 'quarantine',            the game's short name
       title: 'Quarantine',           shown in the heading
       pause(), resume(),             the game stops everything, then carries on exactly where it was
       how,                           the game's RabOptions.game(...) (its Classic / Rabblings options); optional. how.waits(k), optional, gives a sentence
                                      when that choice could not take effect at once: it is shown before the player chooses. how.choose may return a sentence too.
                                      how.looks [{name, why, set:{option: 'c'|'r'}}], optional: whole looks to choose from in place of the slider
       settings: [{id, tab:'sound', label, type:'range'|'toggle'|'choice'|'action', min, max, step, options:[[value,label]],
                   get(), set(v), def, note, under, hide()}],     anything else the player may change; tab is 'how', 'controls' or 'sound'.
                                      hide(), optional: true while the row means nothing (it is left out, not greyed).
                                      type 'action' is something to do, not a setting: {id, tab, label, button (its word, default the label),
                                      act(), close} act() is called the moment its button is pressed, with the menu put away first (close:false keeps it open)
                                      turns(v), optional with under: 'r' or 'c' when choosing v also puts that option on or off, so that the player sees it at once.
                                      under: 'art' puts it behind a Customise button beside that option of `how`, on a page of its own, to keep the first page short
       realism: {settings, places, get(), set(s), start, names, placeOf(s), preset(i, s), score(s), off(id, s), tip}
                                      optional, the flight games (flight/realism.js menu() makes it): the player's own difficulty, on a
                                      Realism tab of its own, never on the Look slider. settings [{id, name, tip, values:[[value, word, tip]]}]
                                      each changeable alone; places [{id: value}] the Low-to-High slider's places, each setting every
                                      setting it names at once (a setting a place leaves out is kept as it is); get() the settings now;
                                      set(s) on Apply, the whole set at once, put into effect at once (mid-flight too). start: the place
                                      Back to defaults goes to. score(s), optional: a few words on what it is worth; off(id, s), optional:
                                      a sentence while that setting has no effect in this mix
       saves(box),                    optional: draws the game's saves, export and import into box
       mods: {list() -> [names], report() -> [sentences]},   optional: what is loaded
       ownMenu(),                     optional: opens the original game's own menu
       leave(),                       optional: leaves the game (default: back to the engine page). Called with the menu still open. Where the game could not be
                                      kept, return {why, file(), go()} (old: true where file() gives an older save, not this game; no file where there is none) instead of leaving: the menu says why and offers a file, Leave anyway, or staying
       cancel(),                      optional: the right mouse button was pressed and nothing of the game's own took it: go back one step, as Escape would.
                                      In every game the browser's own right-click menu stays shut, and the mouse's side buttons do not leave the page
       live(),                        optional: true while a multiplayer match is running, which cannot pause
       corner: 'tr'|'tl'|'br'|'bl',   where the badge sits (default top right)
       fade: true,                    the badge fades after a few seconds without input (for Classic screens with no margin)
       parent                         where to put the badge and menu (default document.body)
     }) -> {open(tab), close(), isOpen(), seat(box, size), badge, element}

   seat({x,y,w,h}, size) gives the badge a place of the game's own, in the page's pixels: all of the box answers to the finger, and the badge, size
   pixels across (48 if left out, never more than fits), sits exactly in its middle. The game draws whatever lies behind it. seat(null): back to the corner

   RabMenu.mark(button, size): a game's own menu gets one more button, in that menu's style, with the letter badge and the word
   Rabblings on it, which opens this menu; there in Classic and in Rabblings alike (29 December 2026). RabMenu.badgeSrc(name).

   The key that opens it is F10 in every game and cannot be remapped away. Key and button remapping itself is the
   shared set-up panel of input/pad.js, opened from the Controls tab. */
(function(root){
'use strict';
const padSetup=()=>!!(root.RabPad&&root.RabPad.openSetup&&root.RabPad.hasSetup!==false);
const TABS=[['how','How it plays'],['realism','Realism'],['controls','Controls'],['sound','Sound and screen'],['saves','Saves'],['mods','Mods'],['manual','Manual'],['test','Testing']];
const KEY='F10';
/* ---- the part with no page in it, so it can be tested: what is waiting to be applied ---- */
function pending(){const m=new Map();return {
  put(id,now,v){if(v===now)m.delete(id);else m.set(id,v);},get:(id,now)=>m.has(id)?m.get(id):now,has:id=>m.has(id),get size(){return m.size;},
  clear(){m.clear();},each(f){for(const [k,v] of m)f(k,v);}};}
/* the slider: the first n options on Rabblings, the rest on Classic; null when the choices are the player's own mix */
function levelOf(keys,val){let n=0;for(const k of keys){if(val(k)==='r')n++;else break;}return keys.every((k,i)=>(i<n)===(val(k)==='r'))?n:null;}
/* realism (cfg.realism): the slider's place for a set of settings, or -1 when the mix is the player's own; a place put on a set */
const same=(a,b)=>typeof a==='number'&&typeof b==='number'?Math.abs(a-b)<.01:a===b;
function realPlace(R,s){if(R.placeOf)return R.placeOf(s);const L=R.places||[];for(let i=0;i<L.length;i++){const p=L[i];if(R.settings.every(S=>!(S.id in p)||same(p[S.id],s[S.id])))return i;}return -1;}
function realPreset(R,i,s){if(R.preset)return R.preset(i,s);const L=R.places||[];return Object.assign({},s,L[Math.max(0,Math.min(L.length-1,i|0))]||{});}
/* a number shown on the nearest of its choices (an enemy skill of .6 on Veteran) */
function nearest(values,v){if(typeof v!=='number')return v;let b=v,bd=1e9;for(const [x] of values)if(typeof x==='number'&&Math.abs(x-v)<bd){bd=Math.abs(x-v);b=x;}return b;}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
/* what holds a game still: its menu, and the panels opened over it (the Stick panel, the Input test). The game's pause() is called
   for the first of them and resume() when the last has gone, so they nest. RabMenu.hold(who, close) / release(who) from a panel */
const MENUS=[];
const api_hold=(who,close)=>{for(const m of MENUS)m.hold(who,close);},api_release=who=>{for(const m of MENUS)m.release(who);},
  api_swap=(a,b,close)=>{for(const m of MENUS)m.swap(a,b,close);},api_isOpen=()=>MENUS.some(m=>m.isOpen());
let styled=false;
function style(){if(styled)return;styled=true;const s=document.createElement('style');s.textContent=
 '.rab-badge{position:fixed;z-index:9000;width:48px;height:48px;padding:0;border:0;background:none;cursor:pointer;transition:opacity .4s;filter:drop-shadow(0 0 1px #f4e6c0) drop-shadow(0 1px 2px #000)}'+
 '.rab-badge img{width:100%;height:100%;display:block}.rab-badge.tr{top:8px;right:8px}.rab-badge.tl{top:8px;left:8px}.rab-badge.br{bottom:8px;right:8px}.rab-badge.bl{bottom:8px;left:8px}.rab-badge.seated{display:flex;align-items:center;justify-content:center;right:auto;bottom:auto}.rab-badge.seated img{flex:none}.rab-badge.away{opacity:0}.rab-badge.away,.rab-badge.waking{pointer-events:none}'+
 '@media (pointer:coarse){.rab-badge{width:56px;height:56px}.rab-menu .rab-mtabs button{min-height:44px!important}.rab-tip::after{content:"";position:absolute;inset:-12px}}'+   /* a small question mark, and a thumb's room round it */
 '.rab-menu{position:fixed;inset:0;z-index:9001;background:rgba(8,6,4,.78);display:flex;align-items:center;justify-content:center;font:16px/1.45 Georgia,"Times New Roman",serif;color:#efe2c4}'+
 '.rab-menu[hidden]{display:none}.rab-menu *{box-sizing:border-box}.rab-mbox{width:min(760px,96vw);max-height:94vh;display:flex;flex-direction:column;background:#221a12;border:2px solid #8a6a3a;border-radius:10px;box-shadow:0 0 0 1px #000,0 10px 40px #000}'+
 '.rab-mhead{display:flex;align-items:center;gap:12px;padding:10px 14px;border-bottom:1px solid #5a4528}.rab-mhead img{width:96px;height:96px}.rab-mhead img.rab-mhead-s{display:none}.rab-mhead b{font-size:1.25em;color:#f0d890}.rab-mhead span{opacity:.8;font-size:.9em}'+
 '.rab-mtabs{display:flex;flex-wrap:wrap;gap:4px;padding:8px 10px 0}.rab-menu button{font:inherit;color:inherit;cursor:pointer;background:#33261a;border:1px solid #8a6a3a;border-radius:6px;padding:8px 12px;min-height:40px}'+
 '.rab-menu button:focus-visible{outline:2px solid #f0d890;outline-offset:1px}.rab-mtabs button{border-radius:6px 6px 0 0;border-bottom:0}.rab-mtabs button.on,.rab-seg button.on{background:#c9a04a;color:#1c140a;font-weight:700}'+
 '.rab-mbody{padding:12px 14px;overflow:auto;flex:1;min-height:220px;border-top:1px solid #5a4528}.rab-mrow{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:8px 0;border-bottom:1px solid #3a2c1c}'+
 '.rab-mrow select{background:#241c12;color:#f1e7cf;border:1px solid #7a6a4c;border-radius:6px;padding:6px;font:inherit;max-width:100%;min-height:36px}.rab-mrow>b{flex:1 1 160px;font-weight:600}.rab-mrow.changed>b::after{content:" (not applied)";font-weight:400;color:#f0b860;font-size:.85em}.rab-mwhy{flex:1 1 100%;opacity:.75;font-size:.88em}'+
 '.rab-seg{display:flex;flex-wrap:wrap}.rab-seg button{border-radius:0}.rab-seg button:first-child{border-radius:6px 0 0 6px}.rab-seg button:last-child{border-radius:0 6px 6px 0;border-left:0}'+
 '.rab-ends{display:flex;justify-content:space-between;font-size:.9em;color:#f0d890}.rab-menu input[type=range]{width:100%;accent-color:#c9a04a;height:28px}.rab-mrow input[type=range]{flex:1 1 180px;width:auto}'+
 '.rab-tip{position:relative;display:inline-block;width:22px;height:22px;min-height:0!important;line-height:18px;margin-left:8px;padding:0!important;border:1px solid #8a6a3a!important;border-image:none!important;border-radius:50%!important;background:#2a1f14!important;color:#f0d890!important;font-size:13px;font-weight:700;text-shadow:none!important;vertical-align:middle;cursor:help}'+
 '.rab-pop{position:fixed;z-index:5;max-width:min(320px,calc(100vw - 16px));padding:8px 10px;background:#17110b;border:1px solid #c9a04a;border-radius:6px;color:#efe2c4;font:400 14px/1.4 Georgia,serif;box-shadow:0 6px 18px #000;pointer-events:none}.rab-pop[hidden]{display:none}'+
 '.rab-slider{margin:2px 0 10px}.rab-shead{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.rab-shead>b{flex:0 0 9.5em;font-weight:700;color:#f0d890;font-size:1.05em}.rab-sl{flex:1 1 220px;min-width:0}'+
 '.rab-menu .rab-ends button{min-height:34px;padding:0 8px;font-size:.92em}.rab-ends{align-items:center;gap:4px}.rab-mrow.rab-realrow>b{flex:0 0 9.5em}.rab-mrow.rab-idle>b{opacity:.7}'+
 '.rab-mnote{opacity:.8;font-size:.9em;margin:6px 0}.rab-mbar{display:flex;flex-wrap:wrap;gap:6px;padding:10px 14px;border-top:1px solid #5a4528}.rab-mbar .sp{flex:1}'+
 '.rab-mbar .rab-apply.need{background:#c9a04a;color:#1c140a;font-weight:700}.rab-mbar .rab-leave{background:#6a2218;border-color:#a8483a}.rab-mbar .rab-resume{background:#4a3a22;font-weight:700}'+
 '.rab-mask{padding:10px 14px;background:#3a2414;border-top:1px solid #a8483a}.rab-mask[hidden]{display:none}.rab-mask button{margin:6px 6px 0 0}'+
 /* a short screen (a phone on its side): the heading smaller and the rows given what is left, so Apply and Resume stay on the screen */
 '@media (max-height:520px){.rab-mhead{padding:4px 12px}.rab-mhead img{display:none}.rab-mhead img.rab-mhead-s{display:block;width:48px;height:48px}.rab-mbody{min-height:60px;padding:6px 12px}.rab-mtabs{padding-top:4px}.rab-mbar{padding:6px 12px}.rab-mbox{max-height:98vh}}';

 /* the bronze menu kit (ui/skins/bronze): each piece is stretched from its middle, so its corners stay sharp at any size */
 const u=(g,n)=>'url("'+piece(g,n)+'")',bi=(g,n,sl,w)=>'border-style:solid;border-color:transparent;border-width:'+w+';border-image:'+u(g,n)+' '+sl+' fill / '+w+' stretch;background:none;';
 s.textContent+='.rab-menu button{'+bi('buttons','segment-off','26','11px')+'border-radius:0;color:#efe2c4;padding:4px 10px;min-height:44px;text-shadow:0 1px 1px #000}'+
 '.rab-menu button:hover{filter:brightness(1.15)}.rab-menu button:disabled{filter:grayscale(.6) brightness(.7);cursor:default}'+
 '.rab-seg button.on,.rab-ends button.on,.rab-mbar .rab-apply.need{'+bi('buttons','segment-on','26','11px')+'color:#1c140a;text-shadow:none;font-weight:700}.rab-seg button:first-child,.rab-seg button:last-child{border-radius:0}.rab-seg button:last-child{border-left:11px solid transparent}.rab-seg{gap:2px}'+
 '.rab-mtabs{gap:2px;padding:8px 14px 0}.rab-mtabs button{'+bi('buttons','tab-off','14 34 8 34','8px 18px 4px 18px')+'border-radius:0;min-height:42px;padding:2px 6px}.rab-mtabs button.on{'+bi('buttons','tab-on','14 34 8 34','8px 18px 4px 18px')+'color:#1c140a;text-shadow:none;font-weight:700}'+
 '.rab-mbar .rab-leave{'+bi('buttons','wide-red','30 34','13px 16px')+'color:#fff0e0}.rab-mbar .rab-resume{'+bi('buttons','wide-gold','30 34','13px 16px')+'color:#1c140a;text-shadow:none;font-weight:700}'+
 '.rab-mrow{'+bi('pieces','row','18 24','8px 12px')+'margin:6px 0;padding:4px 6px;border-bottom-style:solid}.rab-mrow.changed{'+bi('pieces','row-on','18 24','8px 12px')+'}.rab-mrow.changed>b,.rab-mrow.changed .rab-mwhy{color:#fff0c8;text-shadow:0 1px 1px #000}.rab-mrow.changed>b::after{color:#fff0c8}.rab-mrow.changed .rab-mwhy{opacity:.9}'+
 '.rab-menu input[type=range]{-webkit-appearance:none;appearance:none;background:none;height:44px;accent-color:auto;outline:none}.rab-menu input[type=range]:focus-visible{outline:1px solid #c9a04a;outline-offset:2px}'+
 '.rab-menu input[type=range]::-webkit-slider-runnable-track{height:16px;border-style:solid;border-color:transparent;border-width:0 14px;border-image:'+u('pieces','slider-track')+' 0 34 fill / 0 14px stretch}'+
 '.rab-menu input[type=range]::-moz-range-track{height:16px;border-style:solid;border-color:transparent;border-width:0 14px;border-image:'+u('pieces','slider-track')+' 0 34 fill / 0 14px stretch;background:none}'+
 '.rab-menu input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:22px;height:40px;margin-top:-12px;border:0;background:'+u('pieces','slider-handle-hi')+' center/contain no-repeat;cursor:grab}'+
 '.rab-menu input[type=range]::-moz-range-thumb{width:22px;height:40px;border:0;border-radius:0;background:'+u('pieces','slider-handle-hi')+' center/contain no-repeat;cursor:grab}'+
 '.rab-mbox{border-width:3px;border-color:#a8813f;box-shadow:0 0 0 1px #000,inset 0 0 0 1px #4a3620,0 10px 40px #000}.rab-mask{'+bi('pieces','row','18 24','8px 12px')+'}';
 document.head.appendChild(s);}
function piece(group,name){return root.RabSkin&&root.RabSkin.url?root.RabSkin.url(group,name):'../ui/skins/bronze/'+group+'/'+name+'.webp';}
const badgeSrc=name=>piece('buttons',name);

function create(cfg){style();const parent=cfg.parent||document.body,H=cfg.how||null,S=cfg.settings||[],P=pending(),R=cfg.realism&&cfg.realism.settings?cfg.realism:null;
  /* realism: what it would be with the changes not yet applied (kept apart from the look's, 'real:' against 'how:') */
  const rnow=()=>Object.assign({},R.get()),rmix=()=>{const o=rnow();for(const X of R.settings)o[X.id]=P.get('real:'+X.id,o[X.id]);return o;},
    rput=s=>{const now=rnow();for(const X of R.settings)if(X.id in s)P.put('real:'+X.id,now[X.id],same(s[X.id],now[X.id])?now[X.id]:s[X.id]);};
  const hk=H&&H.opts?H.opts.filter(o=>o.slider!==false).map(o=>o.k):[],hval=k=>P.get('how:'+k,H.set[k]);
  let shown=false,tab=null,said='',sub=null;   /* sub: the option whose Customise page is open */
  const holders=new Map(),fromMenu=new Set();let acting=false;
  function hold(who,close){if(!holders.size)try{if(cfg.pause)cfg.pause();}catch(e){console.error(e);}holders.set(who,close||null);if(acting&&who!=='menu')fromMenu.add(who);}
  function release(who){if(!holders.has(who))return;if(fromMenu.delete(who)&&!shown)open();   /* a panel opened from the menu goes back to it */
    holders.delete(who);if(!holders.size)try{if(cfg.resume)cfg.resume();}catch(e){console.error(e);}}
  /* one panel hands over to another (the Stick panel to the Input test) */
  function swap(a,b,close){if(!holders.has(a))return;hold(b,close);if(fromMenu.delete(a))fromMenu.add(b);release(a);}
  /* a panel opened by the menu: the game is held right through, never let go between the two */
  function toPanel(f){hold('act');acting=true;try{shut();f();}finally{acting=false;fromMenu.delete('act');release('act');}}
  /* with a panel up and no menu, Escape closes the panel and the game's keys do nothing (the panel's own handling comes first) */
  addEventListener('keydown',e=>{if(shown||!holders.size||e.code==='F10')return;const top=[...holders.values()].pop();if(!top)return;e.stopImmediatePropagation();if(e.code==='Escape'){e.preventDefault();top();}},true);
  const under=k=>S.filter(s=>s.under===k),apart=s=>!!(s.under&&hk.includes(s.under));
  /* ---- the badge ---- */
  const badge=document.createElement('button');badge.type='button';badge.className='rab-badge '+(cfg.corner||'tr');badge.title='Rabblings menu ('+KEY+')';badge.setAttribute('aria-label','Rabblings menu');
  badge.innerHTML='<img alt="" src="'+esc(badgeSrc('menu-badge-letter'))+'">';parent.appendChild(badge);badge.onclick=()=>open();
  let seatAt='';
  function seat(r,size){const key=r?[r.x,r.y,r.w,r.h,size].join():'';if(key===seatAt)return;seatAt=key;const s=badge.style,i=badge.firstChild.style;badge.classList.toggle('seated',!!r);
    if(!r){s.left=s.top=s.width=s.height='';i.width=i.height='';return;}const n=Math.min(size||48,r.w,r.h);Object.assign(s,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'});i.width=i.height=n+'px';}
  const RW=typeof window!=='undefined'?window:globalThis,RT=RW.RabClock&&RW.RabClock.real,setTimeout=RT?RT.st:RW.setTimeout.bind(RW),clearTimeout=RT?RT.ct:RW.clearTimeout.bind(RW);   /* the menu's own timers go on while the game is held still (lib/clock.js) */
  let idle=0,woke=0;const wake=()=>{if(badge.classList.contains('away')){badge.classList.add('waking');clearTimeout(woke);woke=setTimeout(()=>badge.classList.remove('waking'),400);}badge.classList.remove('away');   /* the press that brings it back belongs to what lies under it */
    if(cfg.fade){clearTimeout(idle);idle=setTimeout(()=>{if(!shown)badge.classList.add('away');},4000);}};
  if(cfg.fade){for(const ev of ['mousemove','touchstart','keydown'])addEventListener(ev,wake,{passive:true,capture:true});wake();}
  /* ---- the menu ---- */
  const el=document.createElement('div');el.className='rab-menu';el.hidden=true;el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','Rabblings menu');
  el.innerHTML='<div class="rab-mbox"><div class="rab-mhead"><img alt="" src="'+esc(badgeSrc('menu-badge-full'))+'"><img alt="" class="rab-mhead-s" src="'+esc(badgeSrc('menu-badge-letter'))+'"><div><b>'+esc(cfg.title||'Rabblings menu')+'</b><br><span class="rab-mstate"></span></div></div>'+
    '<div class="rab-mtabs" role="tablist"></div><div class="rab-mbody"></div><div class="rab-mask" hidden></div>'+
    '<div class="rab-mbar"><button class="rab-apply">Apply</button><button class="rab-defs">Back to defaults</button><span class="sp"></span>'+
    '<button class="rab-own">The game\'s own menu</button><button class="rab-leave">Leave game</button><button class="rab-resume">Resume</button></div></div>';
  parent.appendChild(el);const q=s=>el.querySelector(s),body=q('.rab-mbody');
  const pop=document.createElement('div');pop.className='rab-pop';pop.hidden=true;el.appendChild(pop);let tipFor=null;
  function tip(w){tipFor=w;pop.hidden=!w;if(!w)return;pop.textContent=w.dataset.tip;pop.style.left=pop.style.top='0';const r=w.getBoundingClientRect(),p=pop.getBoundingClientRect();
    pop.style.left=Math.max(8,Math.min(r.left,innerWidth-p.width-8))+'px';pop.style.top=(r.bottom+6+p.height>innerHeight-8?Math.max(8,r.top-6-p.height):r.bottom+6)+'px';}
  body.addEventListener('scroll',()=>tip(null));el.addEventListener('pointerdown',e=>{if(!e.target.closest('.rab-tip'))tip(null);});
  const has={how:!!(H&&hk.length)||S.some(s=>s.tab==='how'),realism:!!R||S.some(s=>s.tab==='realism'),controls:padSetup()||!!root.RabSticks||!!root.RabInputDebug||S.some(s=>s.tab==='controls'),sound:S.some(s=>s.tab==='sound'&&!apart(s)),saves:typeof cfg.saves==='function',mods:!!cfg.mods,manual:typeof cfg.manual==='function',test:S.some(s=>s.tab==='test')};
  const tabs=TABS.filter(([k])=>has[k]);   /* a tab a game has nothing for is left out, not shown greyed */
  q('.rab-own').hidden=typeof cfg.ownMenu!=='function';
  for(const [k,name] of tabs){const b=document.createElement('button');b.textContent=name;b.dataset.t=k;b.setAttribute('role','tab');b.onclick=()=>show(k);q('.rab-mtabs').appendChild(b);}
  function mark(){const n=P.size;q('.rab-apply').classList.toggle('need',n>0);q('.rab-apply').disabled=!n;
    q('.rab-mstate').textContent=(cfg.live&&cfg.live()?'Match still running. ':'Paused. ')+(n?n+' change'+(n===1?'':'s')+' not applied.':said);}
  function tipFrom(text,sign){const w=document.createElement('button');w.type='button';w.className='rab-tip';w.textContent=sign;w.setAttribute('aria-label',text);w.dataset.tip=text;let was=false;w.onpointerdown=()=>{was=tipFor===w;};w.onclick=e=>{if(was&&e.pointerType!=='mouse')tip(null);else tip(w);was=false;};w.onpointerenter=e=>{if(e.pointerType==='mouse')tip(w);};w.onpointerleave=e=>{if(e.pointerType==='mouse')tip(null);};w.onfocus=()=>{if(w.matches(':focus-visible'))tip(w);};w.onblur=()=>tip(null);return w;}
  const byMod=t=>{const w=tipFrom(t,'M');w.classList.add('rab-bymod');return w;};   /* a setting a mod has made: whose choice it is, in the popup */
  function row(label,changed,why){const r=document.createElement('div');r.className='rab-mrow'+(changed?' changed':'');const b=document.createElement('b');b.textContent=label;r.appendChild(b);
    if(why)b.appendChild(tipFrom(why,'?'));return r;}
  function seg(pairs,cur,pick){const d=document.createElement('div');d.className='rab-seg';for(const [v,l,t] of pairs){const b=document.createElement('button');b.textContent=l;if(v===cur)b.className='on';if(t)b.title=t;b.dataset.value=String(v);b.onclick=()=>pick(v);d.appendChild(b);}return d;}
  /* a slider of its own, with its name and hover tip above it: the Look slider and the Realism slider are never one */
  /* its name and tip on the left and the slider beside them, so a controller's d-pad goes from the one to the other */
  /* marks: [[value, word, tip]] along the slider, each a button that puts the slider there (a tap, or a controller's d-pad and A) */
  function head(name,tipText,marks,sl,at){const h=document.createElement('div');h.className='rab-shead';const b=document.createElement('b');b.textContent=name;b.appendChild(tipFrom(tipText,'?'));
    const w=document.createElement('div');w.className='rab-sl';const ends=document.createElement('div');ends.className='rab-ends';
    for(const [v,word,t] of marks){const m=document.createElement('button');m.type='button';m.textContent=word;m.title=t||word;m.dataset.mark=v;if(v===at)m.className='on';   /* lit only where the settings are exactly that place, not for the player's own mix */
      m.onclick=()=>{const pf=m.classList.contains('rabpad-focus');sl.value=v;sl.oninput();sl.onchange();const x=body.querySelector('[data-'+(sl.dataset.real?'real':'look')+'=slider]'),y=x&&x.closest('.rab-sl').querySelector('[data-mark="'+v+'"]');if(y){y.focus();if(pf)y.classList.add('rabpad-focus');}};ends.appendChild(m);}
    w.append(ends,sl);h.append(b,w);return h;}
  function realTab(){const mix=rmix(),L=R.places||[],at=realPlace(R,mix);
    if(L.length>1){const sl=document.createElement('input');sl.type='range';sl.min=0;sl.max=L.length-1;sl.step=1;sl.dataset.real='slider';sl.setAttribute('aria-label','Realism, Low to High');
      let near=at;if(near<0){let bd=-1;L.forEach((p,i)=>{const k=R.settings.filter(X=>X.id in p&&same(p[X.id],mix[X.id])).length;if(k>bd){bd=k;near=i;}});}sl.value=near;
      sl.oninput=()=>{rput(realPreset(R,+sl.value,rmix()));said='';mark();};sl.onchange=()=>{const pf=sl.classList.contains('rabpad-focus');draw();const x=body.querySelector('[data-real=slider]');if(x){x.focus();if(pf)x.classList.add('rabpad-focus');}};   /* a controller keeps its place */
      const note=document.createElement('p');note.className='rab-mnote';note.dataset.real='note';
      note.textContent=(at<0?'Your own mix.':(R.names&&R.names[at])?R.names[at]+'.':at===0?'Low.':at===L.length-1?'High.':'Place '+(at+1)+' of '+L.length+'.')+(R.score?' '+R.score(mix):'');
      const word=i=>(R.names&&R.names[i])||(i===0?'Low':i===L.length-1?'High':String(i+1));
      const h=head('Realism',R.tip||'Your own difficulty: how the planes fly and fight. Low to High sets every setting at once; then change any one below. It never changes the look.',
        L.map((p,i)=>[i,word(i),'Realism: '+word(i)+(R.score?'. '+R.score(realPreset(R,i,mix)):'')]),sl,at);
      const box=document.createElement('div');box.className='rab-slider rab-real-slider';box.append(h,note);body.appendChild(box);}
    for(const X of R.settings){if(X.hide&&X.hide())continue;const v=nearest(X.values,mix[X.id]),r=row(X.name,P.has('real:'+X.id),X.tip);r.dataset.real=X.id;r.classList.add('rab-realrow');
      const off=R.off&&R.off(X.id,mix);if(off){const w=tipFrom(off,'!');w.classList.add('rab-wait');r.firstChild.appendChild(w);r.classList.add('rab-idle');}
      r.appendChild(seg(X.values,v,x=>{P.put('real:'+X.id,rnow()[X.id],same(x,rnow()[X.id])?rnow()[X.id]:x);said='';draw();const b=body.querySelector('[data-real="'+X.id+'"] .rab-seg .on');if(b)b.focus();}));body.appendChild(r);}}
  /* an option put on its classic way takes back the finer choices, not yet applied, that would have turned it on again */
  function quiet(k,v){if(v==='c')for(const s of S)if(s.under===k&&s.turns&&P.has('set:'+s.id)){const now=s.get();P.put('set:'+s.id,now,now);}}
  function setting(s){if(s.type==='action'){const r=row(s.label,false,s.note),b=document.createElement('button');b.type='button';b.textContent=s.button||s.label;b.className='rab-act';b.dataset.act=s.id;b.onclick=()=>{if(s.close===false)s.act();else if(s.id==='stick'||s.panel)toPanel(s.act);else{shut();s.act();}};r.appendChild(b);return r;}   /* something to do, not to keep: done at once, the menu put away first */
    const now=s.get(),v=P.get('set:'+s.id,now),r=row(s.label,P.has('set:'+s.id),s.note),by=s.from&&s.from(),put=x=>{P.put('set:'+s.id,now,x);const t=s.under&&s.turns&&hk.includes(s.under)&&s.turns(x);if(t)P.put('how:'+s.under,H.set[s.under],t);said='';draw();};if(by)r.firstChild.appendChild(byMod(by));
    if(s.type==='range'){const i=document.createElement('input');i.type='range';i.min=s.min==null?0:s.min;i.max=s.max==null?10:s.max;i.step=s.step||1;i.value=v;i.setAttribute('aria-label',s.label);
      const o=document.createElement('span');o.textContent=v;i.oninput=()=>{o.textContent=i.value;};i.onchange=()=>put(+i.value);r.append(i,o);}
    else if(s.type==='choice')r.appendChild(seg(s.options,v,put));
    else r.appendChild(seg([[false,'Off'],[true,'On']],!!v,put));
    return r;}
  function draw(){tip(null);body.innerHTML='';for(const b of q('.rab-mtabs').children)b.className=b.dataset.t===tab?'on':'';
    q('.rab-defs').hidden=!(tab==='how'||(tab==='realism'&&R)||S.some(s=>s.tab===tab&&'def' in s));
    if(sub){const o=H.opts.find(x=>x.k===sub),r=document.createElement('div'),b=document.createElement('button'),t=document.createElement('b');r.style.cssText='display:flex;align-items:center;gap:12px;margin-bottom:6px';b.textContent='Back';b.className='rab-back';b.onclick=()=>back();t.textContent=o.name;r.append(b,t);body.appendChild(r);for(const s of under(sub))if(!(s.hide&&s.hide()))body.appendChild(setting(s));mark();return;}
    if(tab==='how'&&H&&hk.length){   /* the slider is always kept, and always first */
      if(H.looks){/* a game with whole looks of its own (Classic, 2D, 3D): one choice in the slider's place, each a set of the switches below it */
        const at=H.looks.findIndex(l=>hk.every(k=>hval(k)===(l.set[k]||'c'))),r=row('Look',hk.some(k=>P.has('how:'+k)),H.looks.map(l=>l.name+': '+l.why).join(' ')+' It is the same game underneath.');
        r.appendChild(seg(H.looks.map((l,i)=>[i,l.name]),at,i=>{for(const k of hk){const v=H.looks[i].set[k]||'c';P.put('how:'+k,H.set[k],v);quiet(k,v);}said='';draw();const b=body.querySelector('[data-look=looks] .rab-seg .on');if(b)b.focus();}));r.dataset.look='looks';body.appendChild(r);
      }else{const sl=document.createElement('input');sl.type='range';sl.min=0;sl.max=hk.length;sl.step=1;sl.dataset.look='slider';sl.setAttribute('aria-label','Look, Classic to Rabblings');const n=levelOf(hk,hval);
      sl.value=n===null?hk.filter(k=>hval(k)==='r').length:n;sl.oninput=()=>{hk.forEach((k,i)=>P.put('how:'+k,H.set[k],i<+sl.value?'r':'c'));hk.forEach((k,i)=>quiet(k,i<+sl.value?'r':'c'));said='';mark();};sl.onchange=()=>{const pf=sl.classList.contains('rabpad-focus');draw();const x=body.querySelector('[data-look=slider]');if(x){x.focus();if(pf)x.classList.add('rabpad-focus');}};   /* redrawn when the drag ends, so the slider is not replaced under the player's hand */
      const note=document.createElement('p');note.className='rab-mnote';note.textContent=n===null?'Your own mix.':n===0?'Classic.':n===hk.length?'Full Rabblings.':n+' of '+hk.length+' on.';
      const lh=head('Look','How the game looks and what modern help it adds: Classic is the game as it was, Rabblings our improvements. It never changes your realism'+(R?' (the Realism tab).':'.'),[[0,'Classic','Every option as the original'],[hk.length,'Rabblings','Every option of ours on']],sl,n);
      const lbox=document.createElement('div');lbox.className='rab-slider rab-look-slider';lbox.append(lh,note);body.appendChild(lbox);}
      for(const o of H.opts){const hold=(H.waits&&H.waits(o.k))||'',r=row(o.name,P.has('how:'+o.k),o.why),by=H.from&&H.from(o.k);if(by)r.firstChild.appendChild(byMod(by));if(hold){const w=tipFrom(hold,'!');w.classList.add('rab-wait');r.firstChild.appendChild(w);r.addEventListener('pointerover',e=>{if(e.pointerType==='mouse'&&!e.target.closest('.rab-tip'))tip(w);});r.addEventListener('pointerleave',()=>{if(tipFor===w)tip(null);});}   /* what has to wait says so before it is chosen */
        const more=under(o.k);if(more.length){const b=document.createElement('button');b.textContent='Customise';b.className='rab-more';if(more.some(s=>P.has('set:'+s.id)))r.classList.add('changed');b.onclick=()=>{sub=o.k;draw();body.scrollTop=0;body.querySelector('.rab-back').focus();};r.appendChild(b);}
        r.appendChild(seg([['c',o.c],['r',o.r]],hval(o.k),v=>{P.put('how:'+o.k,H.set[o.k],v);quiet(o.k,v);said='';draw();if(hold){const w=body.querySelector('[data-opt="'+o.k+'"] .rab-wait');if(w)tip(w);}}));r.dataset.opt=o.k;body.appendChild(r);}}
    if(tab==='realism'&&R)realTab();
    for(const s of S)if(s.tab===tab&&!apart(s)&&!(s.hide&&s.hide()))body.appendChild(setting(s));
    if(tab==='controls'&&root.RabSticks&&root.RabSticks.describe){const d=root.RabSticks.describe();   /* the stick or pad's type (ui/sticks.js): chosen by itself, changeable */
      const r=row('Stick layout',false,d?'The layout of '+d.name+': a ready-made one (Auto picks it by the device\'s name) or one of your own. Change any lever or button in the Stick panel.':'No stick or pad found: press a button on it.');
      if(d){const sel=document.createElement('select');sel.setAttribute('aria-label','Stick layout');for(const o of root.RabSticks.choices(d.pad)){const op=document.createElement('option');op.value=o.id;op.textContent=o.label;if(o.id===d.choice)op.selected=true;sel.appendChild(op);}
        sel.onchange=()=>{root.RabSticks.choose(d.pad,sel.value);draw();};r.appendChild(sel);}
      body.appendChild(r);
      if(!S.some(s=>s.tab==='controls'&&s.id==='stick')){const r2=row('Stick',false,'Assign each lever and button, centre, range, dead zone, curve.'),b=document.createElement('button');b.textContent='Set up';b.onclick=()=>toPanel(()=>root.RabSticks.open());r2.appendChild(b);body.appendChild(r2);}}
    if(tab==='controls'&&root.RabInputDebug){const D=root.RabInputDebug,r=row('Input test',false,'Shows every stick, pad and key live, and what the game reads from each, in a small window over the game. Copy there puts a snapshot on the clipboard to send us.');
      r.appendChild(seg([[false,'Off'],[true,'On']],D.isOn(),v=>{if(v)D.open();else D.close();draw();}));body.appendChild(r);}
    if(tab==='controls'&&padSetup()){const r=row('Keys and buttons',false,'Change any key, controller button or on-screen button. '+KEY+' always opens this menu.');
      const b=document.createElement('button');b.textContent='Change';b.onclick=()=>root.RabPad.openSetup();r.appendChild(b);body.appendChild(r);}
    if(tab==='saves')cfg.saves(body);
    if(tab==='manual')cfg.manual(body);   /* ui/manual.js */
    if(tab==='mods'){const list=(cfg.mods.list&&cfg.mods.list())||[],rep=(cfg.mods.report&&cfg.mods.report())||[];const p=document.createElement('p');
      p.textContent=list.length?'Loaded, in order (the last wins):':'No mods loaded. Add them on the loading screen.';body.appendChild(p);
      if(list.length){const ol=document.createElement('ol');for(const m of list){const li=document.createElement('li');li.textContent=m;ol.appendChild(li);}body.appendChild(ol);}
      if(cfg.mods.meant&&cfg.mods.layered&&cfg.mods.layered()){const r=row('Mod settings',false,'The settings these mods ask for, marked M on the other tabs. Yours are kept and come back when the mods are gone. This puts back any you have changed since.'),b=document.createElement('button');b.type='button';b.className='rab-act';b.dataset.act='meant';b.textContent='As the mod';b.onclick=()=>{cfg.mods.meant();said='Applied.';draw();};r.appendChild(b);body.appendChild(r);}
      if(rep.length){const ul=document.createElement('ul');ul.className='rab-mnote';for(const m of rep){const li=document.createElement('li');li.textContent=m;ul.appendChild(li);}body.appendChild(ul);}}
    mark();}
  function back(){const k=sub;sub=null;draw();const b=body.querySelector('[data-opt="'+k+'"] .rab-more');if(b){b.focus();b.scrollIntoView({block:'nearest'});}}
  function show(k){const was=tab;sub=null;tab=tabs.some(t=>t[0]===k)?k:(tabs[0]&&tabs[0][0])||null;draw();if(tab!==was)body.scrollTop=0;}   /* a tab opens at its top, its slider first */
  /* Apply means now: every waiting change is put into effect, and kept, the moment it is pressed */
  function apply(){const errs=[],later=new Set(),real=R&&R.settings.some(X=>P.has('real:'+X.id))?rmix():null;P.each((id,v)=>{try{if(id.startsWith('real:'))return;if(id.startsWith('how:')){const r=H.choose(id.slice(4),v);if(typeof r==='string')later.add(r);}else{const s=S.find(x=>'set:'+x.id===id);if(s)s.set(v);}}catch(e){errs.push(e.message||String(e));}});
    if(real)try{const r=R.set(real);if(typeof r==='string')later.add(r);}catch(e){errs.push(e.message||String(e));}   /* the realism as one whole set, at once */
    P.clear();said=errs.length?'Something could not be changed: '+errs.join(' '):later.size?[...later].join(' '):'Applied.';draw();
    if(RT&&RW.RabClock&&RW.RabClock.paused&&RW.RabClock.once)RT.raf(()=>RT.raf(()=>RW.RabClock.once()));}   /* held still: one frame drawn so the change shows behind the menu now */
  function defaults(){if(tab==='realism'&&R&&!sub&&(R.places||[]).length){const st=R.start==null?0:R.start;const d=realPreset(R,typeof st==='function'?st():st,rnow());for(const X of R.settings)if('def' in X)d[X.id]=X.def;rput(d);}
    if(tab==='how'&&!sub)for(const k of (H.opts||[]).map(o=>o.k))P.put('how:'+k,H.set[k],'c');for(const s of S)if((sub?s.under===sub:apart(s)?tab==='how':s.tab===tab)&&'def' in s)P.put('set:'+s.id,s.get(),s.def);said='';draw();}
  function ask(then,what){const a=q('.rab-mask');a.hidden=false;a.innerHTML='';const p=document.createElement('div');p.textContent=P.size+' change'+(P.size===1?'':'s')+' not applied.';a.appendChild(p);
    for(const [l,f] of [['Apply',()=>{apply();a.hidden=true;then();}],['Discard',()=>{P.clear();a.hidden=true;then();}],['Back',()=>{a.hidden=true;}]]){const b=document.createElement('button');b.textContent=l;b.onclick=f;a.appendChild(b);}
    a.querySelector('button').focus();}
  const padOpen=()=>{const p=document.getElementById('rabpad');return !!(p&&getComputedStyle(p).display!=='none');};   /* the controls set-up panel takes the keys while it is open */
  /* while the menu is open, key presses go to the menu only: the game never sees them */
  function keys(e){if(document.getElementById('rabmanual'))return;   /* a manual lies open over the menu: its keys are its own (ui/manual.js) */
    if(heldKey&&e.code===heldKey){if(e.type==='keydown'&&e.repeat){e.preventDefault();e.stopImmediatePropagation();return;}if(e.type!=='keypress')heldKey='';}
    if(e.code===KEY){e.preventDefault();e.stopImmediatePropagation();if(e.type==='keydown'&&!e.repeat&&!padOpen()){if(shown)close();else open();}return;}
    if(!shown||padOpen())return;e.stopImmediatePropagation();
    if(e.type==='keydown'&&e.code==='Escape'){e.preventDefault();if(tipFor)tip(null);else if(sub&&q('.rab-mask').hidden)back();else{close();if(!shown)heldKey=e.code;}}}
  /* the mouse is the game's: no browser menu on the right button (but in a box to type in, and on a link), and no leaving the page with the side buttons */
  addEventListener('contextmenu',e=>{const t=e.target;if(t&&t.closest&&t.closest('input:not([type=range]),textarea,[contenteditable],a[href]'))return;const taken=e.defaultPrevented;e.preventDefault();if(e.pointerType==='touch'||taken)return;
    if(shown){if(tipFor)tip(null);else if(sub&&q('.rab-mask').hidden)back();else close();}else if(cfg.cancel&&!padOpen())cfg.cancel(e);});
  for(const ev of ['mousedown','mouseup','auxclick'])addEventListener(ev,e=>{if(e.button===3||e.button===4)e.preventDefault();},true);
  document.documentElement.style.overscrollBehavior='none';
  /* a key held a little too long after it closed the menu says nothing to the game behind it */
  let heldKey='';
  for(const ev of ['keydown','keyup','keypress'])addEventListener(ev,keys,true);
  function open(t){if(shown){if(t)show(t);return;}shown=true;said='';badge.classList.remove('away');hold('menu');
    if(document.pointerLockElement&&document.exitPointerLock)document.exitPointerLock();el.hidden=false;show(t||tab||(tabs[0]&&tabs[0][0]));q('.rab-resume').focus();}
  function shut(){tip(null);q('.rab-mask').hidden=true;el.hidden=true;shown=false;release('menu');wake();}
  function close(){if(!shown)return;if(P.size)ask(shut,'Resume with them or without them?');else shut();}
  q('.rab-apply').onclick=apply;q('.rab-defs').onclick=defaults;q('.rab-resume').onclick=close;
  q('.rab-own').onclick=()=>{const go=()=>{shut();cfg.ownMenu();};if(P.size)ask(go,'Open the game\'s own menu with them or without them?');else go();};
  /* the game could not be kept: nobody leaves without knowing it */
  function stuck(s,filed){const a=q('.rab-mask');a.hidden=false;a.innerHTML='';const p=document.createElement('div'),say=s.old?'Last save to a file':'Save it to a file';
    p.textContent=filed===undefined?s.why:!filed?'The file could not be made. '+s.why:s.old?'Your last save is on its way to a file. What has happened since is not in it.':'Your game is on its way to a file. Check that it arrived before you leave.';a.appendChild(p);
    for(const [l,f] of [...(s.file?[[filed?say+' again':say,()=>stuck(s,s.file()!==false)]]:[]),[filed&&!s.old?'Leave':'Leave anyway',()=>{a.hidden=true;shut();s.go();}],['Stay',()=>{a.hidden=true;}]]){const b=document.createElement('button');b.textContent=l;b.onclick=f;a.appendChild(b);}
    a.querySelector('button').focus();}
  q('.rab-leave').onclick=()=>{const go=()=>{if(typeof cfg.leave==='function'){const s=cfg.leave();if(s&&s.why)stuck(s);else shut();}else location.href='../index.html';};if(P.size)ask(go,'Leave with them or without them?');else go();};
  const api_={open,close,isOpen:()=>shown,held:()=>holders.size>0,hold,release,swap,seat,badge,element:el,get waiting(){return P.size;}};MENUS.push(api_);return api_;}
/* The Saves tab and leaving, for a game that keeps its saves with lib/saves.js. slots: [[slot, 'name'], ...]; store() -> its RabSaves, or null;
   can() -> may be saved now; save(slot) -> '' or what went wrong; load(slot): called with the menu closed; playing() -> a game is on.
   last: the place that leaving saves into (it is listed too). -> {tab(box), leave()} for create's saves and leave. menu() -> what create gave. */
function savesFor(o){const last=o.last||'last',el=(t,x)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;return e;},btn=(x,f,off)=>{const b=el('button',x);b.type='button';b.disabled=!!off;b.onclick=f;return b;};
  const label=r=>o.label?o.label(r):r.label;
  function tab(box,said){box.textContent='';const S=o.store(),note=el('p',said||'');note.className='rab-mnote';note.setAttribute('role','status');if(!S){note.textContent='Choose your game files first.';box.appendChild(note);return;}
    const L=new Map(S.list().map(r=>[r.slot,r])),can=o.can(),ask=(q,yes,go)=>{tab(box,q+' ');const n=box.querySelector('.rab-mnote');n.append(btn(yes,go),' ',btn('Back',()=>tab(box)));n.scrollIntoView({block:'nearest'});};
    if(!said&&o.playing()&&!can)note.textContent='The game cannot be saved just now.';box.appendChild(note);
    /* a long list shows the places in use and the next free one */
    const free0=o.slots.find(s=>!L.has(String(s[0]))),shownSlots=o.slots.length>12?o.slots.filter(s=>L.has(String(s[0]))||s===free0):o.slots;
    for(const [slot,name] of [...shownSlots,...(L.has(last)&&!o.slots.some(s=>s[0]===last)?[[last,'Last left']]:[])]){const r=L.get(String(slot)),row=el('div');row.className='rab-mrow';const d=el('span',r?[label(r),r.saved&&new Date(r.saved).toLocaleString()].filter(Boolean).join(', '):'Empty');d.style.cssText='flex:2 1 170px;opacity:.85;font-size:.9em';row.append(el('b',name),d);
      const put=()=>{const e=o.save(slot);tab(box,e||'Saved.');};if(String(slot)!==last)row.append(btn('Save',()=>r?ask('Save over '+name+'?','Save',put):put(),!can));
      if(r){row.append(btn('Load',()=>{const m=o.menu();m.close();if(!m.isOpen())o.load(slot);},r.broken),btn('To file',()=>{const x=S.download(String(slot));if(!x.ok)tab(box,x.error);}));if(o.original&&!r.broken){const b=btn(o.original.button,()=>{const q=S.load(String(slot));let w=null;try{w=q.ok?o.original.write(q.data):{error:q.error};}catch(e){w={error:e.message};}if(w.error)return tab(box,w.error);const a=el('a');a.href=URL.createObjectURL(w.blob);a.download=w.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);tab(box,w.said||'');});b.title=o.original.why||'';row.append(b);}}box.appendChild(row);}
    /* the original's own saved games, out of the player's folder */const spare=()=>o.slots.find(s=>!L.has(String(s[0]))),bring=b=>{const free=spare();if(!free)return tab(box,'Every place is taken. Put one in a file and save over it.');let d=null;try{d=o.original.read(b);}catch(e){return tab(box,e.message);}const x=S.save(String(free[0]),d,o.original.label(d));tab(box,x.ok?'Added as '+free[1]+'.':x.error||'The game could not be saved.');};
    if(o.original)for(const q of o.original.found()){const row=el('div');row.className='rab-mrow';const d=el('span','From the original');d.style.cssText='flex:2 1 170px;opacity:.85;font-size:.9em';row.append(el('b',q.name),d,btn('Bring in',()=>bring(q.bytes)));box.appendChild(row);}
    const f=el('input');f.type='file';f.accept='.rabsave,.json,application/json';f.hidden=true;if(o.original)f.accept='';f.onchange=()=>{const own=f.files[0];if(own&&o.original&&o.original.is(own)){own.arrayBuffer().then(b=>bring(new Uint8Array(b)));return;}const free=o.slots.find(s=>!L.has(String(s[0])));if(!f.files[0])return;if(!free){tab(box,'Every place is taken. Put one in a file and save over it.');return;}
      S.importFile(f.files[0],String(free[0])).then(r=>tab(box,r.ok?'Added as '+free[1]+'.':r.error));};const row=el('div');row.className='rab-mrow';row.append(f,btn('Open a file',()=>f.click()));box.appendChild(row);}
  /* leaving keeps the game. Where that cannot be done, the file offered is the game as it is now, or says that it is an older save */
  function leave(){const go=()=>{location.href=o.home||'../index.html';};if(!o.playing())return go();const S=o.store();
    if(!o.can()){const r=S&&S.list().find(x=>!x.broken);return r?{why:'This cannot be saved just now. Leave, and you go on from your last save.',old:true,file:()=>S.download(r.slot).ok,go}:{why:'This cannot be saved just now, and there is no earlier save. Leave, and this game is lost.',go};}
    const bad=o.save(last);if(!bad)return S&&S.temporary?{why:'This browser does not keep saved games, so this one would be lost.',file:()=>S.download(String(last)).ok,go}:go();
    return {why:bad,file:S&&S.unsaved&&S.unsaved()?()=>S.downloadUnsaved().ok:null,go};}
  return {tab,leave};}
/* the way in from a game's own menu (Master Rules, "The Rabblings badge and menu", 29 December 2026): one more button in the
   original's own menu, in that menu's own style, with the letter badge on it and the word Rabblings. button is the game's own
   button, already styled as its others; size the badge's size in pixels (never under 28). The game's onclick opens its RabMenu */
function mark(button,size){if(!button||typeof document==='undefined')return button;const n=Math.max(28,size||28),i=document.createElement('img');i.alt='';i.draggable=false;i.src=badgeSrc('menu-badge-letter');i.className='rab-inbadge';
  i.style.cssText='width:'+n+'px;height:'+n+'px;vertical-align:middle;margin:-4px 6px -4px 0;flex:none;pointer-events:none';const t=button.textContent.trim()||'Rabblings';button.textContent='';button.append(i,document.createTextNode(t));
  button.classList.add('rab-in');button.dataset.rabblings='1';if(!button.title)button.title='The Rabblings menu: how it plays, controls, sound and screen ('+KEY+')';return button;}
/* comparison pictures only (Master Rules, "Compare the graphics"): hides every Rabblings badge on the page while on; the menu key still
   works. Never left on for players: it is not stored anywhere and is off whenever the page is opened */
function hideBadge(on){if(typeof document==='undefined')return false;let st=document.getElementById('rab-hidebadge');
  if(on&&!st){st=document.createElement('style');st.id='rab-hidebadge';st.textContent='.rab-badge{visibility:hidden!important}';document.head.appendChild(st);}
  else if(!on&&st)st.remove();return !!on;}
const api={hold:api_hold,release:api_release,swap:api_swap,isOpen:api_isOpen,create,savesFor,pending,levelOf,realPlace,realPreset,nearest,same,mark,hideBadge,badgeSrc:n=>badgeSrc(n||'menu-badge-letter'),KEY,TABS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabMenu=api;
})(typeof window!=='undefined'?window:globalThis);
