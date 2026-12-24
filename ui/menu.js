/* The Rabblings badge and the one menu it opens, shared by every game (Master Rules 1.9, "The Rabblings badge and menu").

   const menu = RabMenu.create({
     game: 'thunder', title: 'Thunderscape',
     skin: '../ui/skins/bronze/',                 // where the shared skin lives, seen from the game's page
     pause(), resume(),                           // hold the game still while the menu is open, and let it go again
     classic: () => true,                         // is the game showing the original's picture? (the badge keeps out of the way)
     picture: () => DOMRect,                      // the original's picture on screen, so the badge can sit in the margin beside it
     how: HOW,                                    // a RabOptions.game(...) object: the Classic / Rabblings slider (Stage 3 and on)
     controls: [{k:'forward', name:'Walk forward', keys:['ArrowUp','KeyW']}, ...],   // every action, with the game's own keys
     sound:  [{k, name, type:'range'|'toggle'|'choice', min, max, step, choices:[[v,label]], get(), set(v), why}],
     screen: [ ...the same kind of rows... ],
     saves: {list() -> [{id, name, when}], load(id), save?(), toFile?(id), fromFile?(File)},
     mods:  () -> {loaded:[name], report:[line]},
     ownMenu(), leave(),                          // the original's own menu, and back to the loading screen
     onApply(changed)                             // called after Apply, once everything has been set
   });
   menu.open(), menu.close(), menu.isOpen, menu.badge (the element)

   How it works:
   - The badge is the bronze letter badge (48 pixels; never under 28), top right. In Classic it sits in the margin beside the
     original's picture when there is room, and otherwise fades after a few seconds without input.
   - Opened by the badge, by the menu key (Backquote, the key left of 1, the same in every game, never remappable) or by a
     controller's menu button.
   - While open the game is paused and no key reaches it. Every change is a draft until Apply; Resume or Leave with
     changes not applied asks first, and putting them aside leaves the game as it was.
   - Controls are remapped by turning the player's key into the game's own key before the game sees it, so a game keeps its
     own key handling. Remaps are kept per game. */
(function(root){
'use strict';
const MENU_KEY='Backquote',MENU_KEY_NAME='` (the key left of 1)';
/* every sound context the page makes is noted, so the menu can hold them all still while it is open (load this file
   before the game's own scripts) */
const ACS=[];for(const n of ['AudioContext','webkitAudioContext']){const A=root[n];if(!A||A.__rab)continue;
  const W=function(...a){const c=new A(...a);ACS.push(c);return c;};W.prototype=A.prototype;W.__rab=1;try{Object.setPrototypeOf(W,A);}catch(e){}root[n]=W;}
let heldACS=[];
const holdSound=on=>{if(on){heldACS=ACS.filter(c=>c.state==='running');for(const c of heldACS)try{c.suspend();}catch(e){}}
  else{for(const c of heldACS)try{if(c.state==='suspended')c.resume();}catch(e){}heldACS=[];}};
const css=skin=>`
.rab-badge{position:fixed;z-index:9000;width:48px;height:48px;padding:0;border:0;border-radius:50%;cursor:pointer;
 background:url(${skin}buttons/menu-badge-letter.webp) center/contain no-repeat;
 filter:drop-shadow(0 0 1.5px rgba(255,240,210,.95)) drop-shadow(0 1px 2px rgba(0,0,0,.6));transition:opacity .6s,transform .1s}
.rab-badge:hover{transform:scale(1.06);filter:drop-shadow(0 0 2px #fff3c8) brightness(1.15)}
.rab-badge:active{transform:scale(.96);filter:drop-shadow(0 0 1.5px #fff3c8) brightness(.9)}
.rab-badge:focus-visible{outline:2px solid #f3d27a;outline-offset:3px}
.rab-badge.faded{opacity:0;pointer-events:none}
@media (pointer:coarse){.rab-badge{width:56px;height:56px}}
.rab-menu-back{position:fixed;inset:0;z-index:9001;background:rgba(6,6,10,.72);display:flex;align-items:center;justify-content:center;
 font:15px/1.35 Georgia,'Times New Roman',serif;color:#e9dcc0}
.rab-menu{width:min(760px,96vw);max-height:94vh;display:flex;flex-direction:column;background:linear-gradient(#232833,#1a1e27);
 border:3px solid #8a6a3a;border-radius:10px;box-shadow:0 0 0 1px #2a1d0e,inset 0 0 0 1px #c9a160,0 12px 40px rgba(0,0,0,.7)}
.rab-menu header{display:flex;align-items:center;gap:12px;padding:10px 16px 4px}
.rab-menu header i{width:64px;height:64px;flex:none;background:url(${skin}buttons/menu-badge-full.webp) center/contain no-repeat}
.rab-menu header b{font-size:22px;letter-spacing:.04em;color:#f1d79a}
.rab-menu header small{display:block;color:#b8a47c;font-size:13px}
.rab-tabs{display:flex;flex-wrap:wrap;gap:4px;padding:6px 12px 0}
.rab-tabs button{flex:1 1 0;min-width:0;padding:0 10px;height:38px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border:0;color:#d9c79f;font:inherit;cursor:pointer;background:url(${skin}buttons/tab-off.webp) center/100% 100%}
.rab-tabs button.on{background-image:url(${skin}buttons/tab-on.webp);color:#fff1c8}
.rab-body{flex:1;overflow:auto;padding:12px 18px;border-top:1px solid #6b5230;min-height:220px}
.rab-body h4{margin:12px 0 4px;color:#f1d79a;font-size:15px;font-weight:normal}
.rab-body .why{color:#b8a47c;font-size:13px;margin-bottom:4px}
.rab-body .note{color:#cdbb92;font-size:13px;margin:8px 0}
.rab-seg{display:flex;flex-wrap:wrap;gap:6px}
.rab-seg button,.rab-small{min-height:34px;padding:4px 14px;border:0;color:#d9c79f;font:inherit;font-size:14px;cursor:pointer;
 background:url(${skin}buttons/segment-off.webp) center/100% 100%}
.rab-seg button.on{background-image:url(${skin}buttons/segment-on.webp);color:#fff1c8}
.rab-row{display:flex;align-items:center;gap:10px;min-height:44px;padding:4px 14px;margin:4px 0;background:url(${skin}pieces/row.webp) center/100% 100%}
.rab-row.on{background-image:url(${skin}pieces/row-on.webp)}
.rab-row span{flex:1}
.rab-row input[type=range]{width:200px;accent-color:#c9a160}
.rab-key{min-width:46px;height:40px;padding:0 8px;border:0;color:#f1e3c0;font:13px/40px inherit;cursor:pointer;background:url(${skin}pad/key-wide.webp) center/100% 100%}
.rab-key.wait{background-image:url(${skin}pad/key-wait.webp);color:#fff}
.rab-slider{position:relative;height:56px;margin:4px 6px 0}
.rab-slider .track{position:absolute;left:0;right:0;top:16px;height:24px;background:url(${skin}pieces/slider-track.webp) center/100% 100%}
.rab-slider .notch{position:absolute;top:12px;width:8px;height:32px;margin-left:-4px;background:url(${skin}pieces/slider-notch.webp) center/contain no-repeat}
.rab-slider .handle{position:absolute;top:2px;width:30px;height:54px;margin-left:-15px;background:url(${skin}pieces/slider-handle.webp) center/contain no-repeat}
.rab-slider input{position:absolute;inset:0;width:100%;opacity:0;cursor:pointer;margin:0}
.rab-slider:hover .handle,.rab-slider input:focus-visible+.handle{background-image:url(${skin}pieces/slider-handle-hi.webp)}
.rab-ends{display:flex;justify-content:space-between;color:#cdbb92;font-size:13px}
.rab-warn{display:flex;gap:8px;align-items:flex-start}.rab-warn i{flex:none;width:20px;height:20px;background:url(${skin}pieces/mark-warn.webp) center/contain no-repeat}
.rab-foot{display:flex;flex-wrap:wrap;gap:6px;padding:10px 12px;border-top:1px solid #6b5230;justify-content:flex-end}
.rab-foot button{min-width:112px;height:42px;padding:0 10px;border:0;font:inherit;font-size:14px;cursor:pointer;color:#f1e3c0;background:url(${skin}buttons/segment-off.webp) center/100% 100%}
.rab-foot button.gold{background-image:url(${skin}buttons/wide-gold.webp);color:#2a1a08}
.rab-foot button.resume{background-image:url(${skin}buttons/segment-on.webp)}
.rab-foot button.red{background-image:url(${skin}buttons/wide-red.webp)}
.rab-foot button:disabled{opacity:.45;cursor:default}
.rab-foot .gap{flex:1}
.rab-ask{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(6,6,10,.6)}
.rab-ask div{max-width:420px;padding:18px;background:#1d222c;border:2px solid #8a6a3a;border-radius:8px}
.rab-ask p{margin:0 0 12px}
`;
const keyName=c=>{if(!c)return '—';const m={ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',Space:'Space',Enter:'Enter',Escape:'Esc',
 ShiftLeft:'Shift',ShiftRight:'R Shift',ControlLeft:'Ctrl',ControlRight:'R Ctrl',AltLeft:'Alt',AltRight:'R Alt',Backspace:'Backspace',Tab:'Tab',
 PageUp:'Pg Up',PageDown:'Pg Dn',Home:'Home',End:'End',Insert:'Ins',Delete:'Del',Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',
 Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',Backslash:'\\'};
 if(m[c])return m[c];if(/^Key./.test(c))return c.slice(3);if(/^Digit./.test(c))return c.slice(5);if(/^Numpad/.test(c))return 'Num '+c.slice(6);return c;};
/* the key value a game would see for its own key, for handlers that read e.key */
const keyValue=c=>{const m={ArrowUp:'ArrowUp',ArrowDown:'ArrowDown',ArrowLeft:'ArrowLeft',ArrowRight:'ArrowRight',Space:' ',Enter:'Enter',Escape:'Escape',
 Backspace:'Backspace',Tab:'Tab',Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',Backslash:'\\',
 PageUp:'PageUp',PageDown:'PageDown',Home:'Home',End:'End',Insert:'Insert',Delete:'Delete'};
 if(m[c])return m[c];if(/^Key./.test(c))return c.slice(3).toLowerCase();if(/^Digit./.test(c))return c.slice(5);if(/^F\d+$/.test(c))return c;
 if(/^(Shift|Control|Alt|Meta)/.test(c))return c.replace(/(Left|Right)$/,'');return c;};

function create(cfg){
  const skin=cfg.skin||'../ui/skins/bronze/',game=cfg.game;
  const store=root.RabOptions?root.RabOptions.store(game):{get:(n,f)=>f,set:()=>{}};
  if(!document.getElementById('rab-menu-css')){const s=document.createElement('style');s.id='rab-menu-css';s.textContent=css(skin);document.head.appendChild(s);}
  const HOWC=()=>typeof cfg.how==='function'?cfg.how():cfg.how;   /* the slider's options (a RabOptions.game object), or a function giving it */
  const acts=cfg.controls||[];
  /* With the shared controller module (input/pad.js) the actions, keys and controller buttons are its own: it does the
     remapping, and this tab only shows and changes them. Without it, the menu remaps keys itself (below). */
  const PAD=()=>cfg.pad&&root.RabPad&&root.RabPad.started&&root.RabPad.keys?root.RabPad:null;
  const C={
    list:()=>{const R=PAD();return R?R.actions.map(a=>({k:a.id,name:a.label})):acts;},
    keys:k=>{const R=PAD();if(R)return (R.keys[k]||[]).slice(0,2);const a=acts.find(x=>x.k===k);return a?keysOf(a,remap):[];},
    defKeys:k=>{const R=PAD();if(R)return R.defaultKeys(k).slice(0,2);const a=acts.find(x=>x.k===k);return a?a.keys.slice(0,2):[];},
    pads:k=>{const R=PAD();return R&&R.prefs?(R.prefs.binds[k]||[]).slice(0,2):null;},
    defPads:k=>{const R=PAD();return R?R.defaultPad(k).slice(0,2):[];},
  };
  /* remaps: {action: [code, code]} for the actions the player changed; the rest keep the game's own keys */
  let remap=(()=>{const v=store.get('keys',null);return v&&typeof v==='object'?v:{};})();
  const keysOf=(a,map)=>(map[a.k]||a.keys).slice(0,2);
  /* player's key -> the game's own key, built from the applied remaps */
  let toGame=new Map(),blocked=new Set();
  function buildMap(){toGame=new Map();blocked=new Set();
    for(const a of acts){if(!remap[a.k])continue;const own=a.keys,mine=keysOf(a,remap);
      mine.forEach((c,i)=>{if(c&&!own.includes(c))toGame.set(c,own[Math.min(i,own.length-1)]);});}}
  /* The game's own keys are never taken away: its own screens (shops, lists, the original's menus) still need them. A key the
     player gives to another action does that action instead. */
  buildMap();

  /* ---------- the badge ---------- */
  const badge=document.createElement('button');badge.className='rab-badge';badge.type='button';
  badge.setAttribute('aria-label','Rabblings menu: settings, controls, sound, saves ('+MENU_KEY_NAME+')');badge.title='Menu ('+MENU_KEY_NAME+')';
  badge.onclick=e=>{e.stopPropagation();open();};
  for(const t of ['mousedown','mouseup','pointerdown','pointerup','touchstart','touchend','wheel','contextmenu'])badge.addEventListener(t,e=>e.stopPropagation());
  document.body.appendChild(badge);
  let idle=0,faded=false;
  function place(){if(hidden){badge.style.display='none';return;}badge.style.display='';
    const W=innerWidth,size=badge.offsetWidth||48,pad=8,classic=cfg.classic?!!cfg.classic():false;let x=W-size-pad,y=pad,inMargin=true;
    if(classic&&cfg.picture){const r=cfg.picture();if(r&&r.width){const right=W-r.right,top=r.top;
      if(right>=size+2*pad){x=r.right+(right-size)/2;y=Math.max(pad,top);}              // the margin right of the picture
      else if(top>=size+2*pad){x=r.right-size-pad;y=(top-size)/2;}                       // the margin above it
      else inMargin=false;}}
    badge.style.left=Math.round(x)+'px';badge.style.top=Math.round(y)+'px';
    const fade=classic&&!inMargin&&!isOpen&&performance.now()-idle>3000;if(fade!==faded){faded=fade;badge.classList.toggle('faded',fade);}}
  const wake=()=>{idle=performance.now();if(faded)place();};
  for(const t of ['mousemove','pointerdown','touchstart','keydown'])addEventListener(t,wake,{capture:true,passive:true});
  addEventListener('resize',place);setInterval(place,500);idle=performance.now();

  /* ---------- keys: the menu key, remaps, and nothing to the game while the menu is open ---------- */
  let waiting=null;   // {act, slot} while a new key is awaited
  addEventListener('keydown',e=>{
    if(isOpen){e.stopImmediatePropagation();
      if(waiting){e.preventDefault();if(e.code===MENU_KEY||e.code==='Escape'){waiting=null;draw();return;}
        if(waiting.pad){return;}
        const d=draft.keys[waiting.act.k]||(draft.keys[waiting.act.k]=C.keys(waiting.act.k));
        /* a key can do one thing: take it from any other action first */
        for(const a of C.list()){const ks=draft.keys[a.k]||C.keys(a.k);const i=ks.indexOf(e.code);if(i>=0&&!(a.k===waiting.act.k&&i===waiting.slot)){draft.keys[a.k]=ks.slice();draft.keys[a.k][i]='';}}
        d[waiting.slot]=e.code;waiting=null;draw();return;}
      if(e.code===MENU_KEY||e.code==='Escape'){e.preventDefault();askResume();}
      return;}
    if(e.code===MENU_KEY&&!e.repeat){e.preventDefault();e.stopImmediatePropagation();open();return;}
    if(e.isTrusted&&!PAD()&&(toGame.has(e.code)||blocked.has(e.code)))swap(e);},true);
  addEventListener('keyup',e=>{if(isOpen){e.stopImmediatePropagation();return;}if(e.code===MENU_KEY){e.stopImmediatePropagation();return;}
    if(e.isTrusted&&!PAD()&&(toGame.has(e.code)||blocked.has(e.code)))swap(e);},true);
  for(const t of ['keypress'])addEventListener(t,e=>{if(isOpen)e.stopImmediatePropagation();},true);
  function swap(e){e.preventDefault();e.stopImmediatePropagation();const c=toGame.get(e.code);if(!c)return;   // a game key the player moved elsewhere does nothing
    const ev=new KeyboardEvent(e.type,{code:c,key:keyValue(c),bubbles:true,cancelable:true,repeat:e.repeat,shiftKey:e.shiftKey,ctrlKey:e.ctrlKey,altKey:e.altKey,metaKey:e.metaKey});
    (e.target&&e.target.dispatchEvent?e.target:document).dispatchEvent(ev);}
  /* a controller's menu button (Stage 4 adds the rest of the pad) */
  root.RabMenuToggle=t=>{if(isOpen){askResume();return;}if(t)tab=t;open();};
  let padWas=false,padClear=false;(function poll(){try{const ps=[...(navigator.getGamepads?navigator.getGamepads():[])].filter(Boolean);
    if(isOpen&&waiting&&waiting.pad&&root.RabPad){const gp=ps[0];if(gp){const b=root.RabPad.firstInput(gp);
        if(!b)padClear=true;else if(padClear&&b!=='b9'){const k=waiting.act.k,d=draft.pads[k]||(draft.pads[k]=C.pads(k)||[]);
          for(const a of C.list()){const bs=draft.pads[a.k]||C.pads(a.k)||[];const i=bs.indexOf(b);if(i>=0&&!(a.k===k&&i===waiting.slot)){draft.pads[a.k]=bs.slice();draft.pads[a.k][i]='';}}
          d[waiting.slot]=b;waiting=null;draw();}}}
    else if(!root.RabPad){let down=false;for(const p of ps)if(p.buttons[9]&&p.buttons[9].pressed)down=true;if(down&&!padWas)root.RabMenuToggle();padWas=down;}}catch(e){}
    requestAnimationFrame(poll);})();

  /* ---------- the menu ---------- */
  let isOpen=false,hidden=false,tab='how',back=null,draft=null,howDraft=null;
  const TABS=[['how','How it plays',()=>!!HOWC()],['controls','Controls',()=>C.list().length>0],['sound','Sound and screen',()=>!!((cfg.sound&&cfg.sound.length)||(cfg.screen&&cfg.screen.length))],
    ['saves','Saves',()=>!!cfg.saves],['mods','Mods',()=>!!cfg.mods]];
  const shown=()=>TABS.filter(t=>t[2]());
  function fresh(){draft={keys:{},pads:{},rows:new Map(),touch:null};howDraft=HOWC()?Object.assign({},HOWC().set):null;}
  const rows=()=>[...(cfg.sound||[]),...(cfg.screen||[])];
  const rowVal=r=>draft.rows.has(r.k)?draft.rows.get(r.k):r.get();
  function changes(){const out=[];for(const r of rows())if(draft.rows.has(r.k)&&draft.rows.get(r.k)!==r.get())out.push(r.k);
    for(const k in draft.keys)if(JSON.stringify(draft.keys[k])!==JSON.stringify(C.keys(k)))out.push('keys');
    for(const k in draft.pads)if(JSON.stringify(draft.pads[k])!==JSON.stringify(C.pads(k)))out.push('pads');
    if(draft.touch&&root.RabPad&&draft.touch!==root.RabPad.inputPref().touch)out.push('touch');
    if(howDraft)for(const k in howDraft)if(howDraft[k]!==HOWC().set[k])out.push('how');return [...new Set(out)];}
  function open(){if(isOpen)return;isOpen=true;fresh();if(!shown().some(t=>t[0]===tab))tab=(shown()[0]||['how'])[0];
    try{cfg.pause&&cfg.pause();}catch(e){console.error(e);}
    if(!cfg.noPause)holdSound(true);
    if(document.exitPointerLock)try{document.exitPointerLock();}catch(e){}
    back=document.createElement('div');back.className='rab-menu-back';
    for(const t of ['mousedown','mouseup','click','pointerdown','pointerup','wheel','contextmenu','touchstart','touchend','touchmove'])back.addEventListener(t,e=>e.stopPropagation());
    document.body.appendChild(back);draw();place();}
  function close(){if(!isOpen)return;isOpen=false;waiting=null;if(back)back.remove();back=null;
    if(!cfg.noPause)holdSound(false);
    try{cfg.resume&&cfg.resume();}catch(e){console.error(e);}idle=performance.now();place();}
  function apply(){const ch=changes();
    for(const r of rows())if(draft.rows.has(r.k)){const v=draft.rows.get(r.k);if(v!==r.get())try{r.set(v);}catch(e){console.error(e);}}
    const R=PAD();
    if(R){if(Object.keys(draft.keys).length)R.setKeys(draft.keys);if(Object.keys(draft.pads).length)R.setBinds(draft.pads);}
    else if(Object.keys(draft.keys).length){for(const k in draft.keys){const a=acts.find(x=>x.k===k);if(!a)continue;
        const v=draft.keys[k];if(JSON.stringify(v)===JSON.stringify(a.keys))delete remap[k];else remap[k]=v.slice();}
      store.set('keys',remap);buildMap();}
    if(draft.touch&&root.RabPad)root.RabPad.setInputPref(draft.touch,false);
    if(howDraft){for(const k in howDraft)if(howDraft[k]!==HOWC().set[k]){if(k==='diff'&&HOWC().difficulty)HOWC().difficulty(howDraft[k]);else HOWC().choose(k,howDraft[k]);}}
    fresh();try{cfg.onApply&&cfg.onApply(ch);}catch(e){console.error(e);}draw();}
  function ask(text,choices){const a=document.createElement('div');a.className='rab-ask';const d=document.createElement('div');const p=document.createElement('p');p.textContent=text;d.appendChild(p);
    const row=document.createElement('div');row.className='rab-seg';for(const [l,f] of choices){const b=document.createElement('button');b.textContent=l;b.onclick=()=>{a.remove();f&&f();};row.appendChild(b);}
    d.appendChild(row);a.appendChild(d);back.querySelector('.rab-menu').style.position='relative';back.querySelector('.rab-menu').appendChild(a);}
  function askResume(then){const go=then||close;if(!changes().length){go();return;}
    ask('Some changes have not been applied yet.',[['Apply them',()=>{apply();go();}],['Put them aside',()=>{fresh();go();}],['Stay in the menu',null]]);}
  const el=(t,c,txt)=>{const e=document.createElement(t);if(c)e.className=c;if(txt!=null)e.textContent=txt;return e;};
  function draw(){if(!back)return;const keepScroll=back.querySelector('.rab-body');const sc=keepScroll?keepScroll.scrollTop:0;back.innerHTML='';
    const m=el('div','rab-menu');m.setAttribute('role','dialog');m.setAttribute('aria-label','Rabblings menu');
    const h=el('header');h.appendChild(el('i'));const ht=el('div');ht.appendChild(el('b',null,(typeof cfg.title==='function'?cfg.title():cfg.title)||'Game'));
    ht.appendChild(el('small',null,cfg.noPause?'The game carries on while this menu is open.':'Paused. Nothing moves until you resume.'));h.appendChild(ht);m.appendChild(h);
    const tabs=el('div','rab-tabs');for(const [k,l] of shown()){const b=el('button',tab===k?'on':'',l);b.onclick=()=>{tab=k;waiting=null;draw();};tabs.appendChild(b);}m.appendChild(tabs);
    const body=el('div','rab-body');m.appendChild(body);
    ({how:drawHow,controls:drawControls,sound:drawSound,saves:drawSaves,mods:drawMods}[tab]||(()=>{}))(body);
    const f=el('div','rab-foot');const ch=changes();
    const bA=el('button','gold','Apply');bA.disabled=!ch.length;bA.onclick=apply;
    const bD=el('button',null,'Back to defaults');bD.onclick=()=>defaults();
    f.append(bA,bD);
    if(cfg.ownMenu){const b=el('button',null,"The game's own menu");b.onclick=()=>askResume(()=>{close();try{cfg.ownMenu();}catch(e){console.error(e);}});f.appendChild(b);}
    f.appendChild(el('span','gap'));
    if(cfg.leave){const b=el('button','red','Leave game');b.onclick=()=>askResume(()=>ask('Leave the game? Anything not saved is lost.',[['Leave',()=>{close();cfg.leave();}],['Stay',null]]));f.appendChild(b);}
    const bR=el('button','resume','Resume');bR.onclick=()=>askResume();f.appendChild(bR);
    m.appendChild(f);back.appendChild(m);const nb=back.querySelector('.rab-body');if(nb)nb.scrollTop=sc;}
  function defaults(){if(tab==='controls'){for(const a of C.list()){draft.keys[a.k]=C.defKeys(a.k);if(PAD())draft.pads[a.k]=C.defPads(a.k);}}
    else if(tab==='sound'){for(const r of rows())if('def' in r)draft.rows.set(r.k,r.def);}
    else if(tab==='how'&&howDraft){const H=HOWC();for(const o of H.opts||[])howDraft[o.k]=o.def||'c';}
    draw();}
  function drawHow(b){const H=HOWC(),all=H.opts||[],opts=all.filter(o=>o.slide!==false);   /* an option with slide:false has its own row only */
    const lvl=()=>{let n=0;for(const o of opts){if(howDraft[o.k]==='r')n++;else break;}return opts.every((o,i)=>(i<n)===(howDraft[o.k]==='r'))?n:null;};
    const ends=el('div','rab-ends');ends.append(el('span',null,'Classic'),el('span',null,'Full Rabblings Engine'));b.appendChild(ends);
    const s=el('div','rab-slider');s.appendChild(el('div','track'));const n=opts.length;
    for(let i=0;i<=n;i++){const t=el('div','notch');t.style.left=(n?i/n*100:0)+'%';s.appendChild(t);}
    const r=el('input');r.type='range';r.min=0;r.max=n;r.step=1;const L=lvl();r.value=L===null?opts.filter(o=>howDraft[o.k]==='r').length:L;
    r.setAttribute('aria-label','How it plays, from Classic to the full Rabblings Engine');
    const hd=el('div','handle');hd.style.left=(n?r.value/n*100:0)+'%';
    r.oninput=()=>{opts.forEach((o,i)=>{howDraft[o.k]=i<+r.value?'r':'c';});draw();};s.append(r,hd);b.appendChild(s);
    b.appendChild(el('div','note',(lvl()===null?'Your own mix. ':'')+(n?'':'Nothing to change yet.')));
    if(H.levels){b.appendChild(el('h4',null,'Difficulty'));const lv=H.levels;const cur=lv[howDraft.diff]||{};if(cur.why||H.levelsWhy)b.appendChild(el('div','why',cur.why||H.levelsWhy));
      const g=el('div','rab-seg');for(const k of H.order||Object.keys(lv)){const x=el('button',howDraft.diff===k?'on':'',lv[k].name);x.onclick=()=>{howDraft.diff=k;draw();};g.appendChild(x);}b.appendChild(g);}
    for(const o of all){b.appendChild(el('h4',null,o.name));if(o.why)b.appendChild(el('div','why',o.why));const g=el('div','rab-seg');
      for(const [v,l] of [['c','Classic: '+o.c],['r','Rabblings: '+o.r],...(o.x?[['x','Rabblings: '+o.x]]:[])]){const x=el('button',howDraft[o.k]===v?'on':'',l);x.onclick=()=>{howDraft[o.k]=v;draw();};g.appendChild(x);}
      b.appendChild(g);}}
  function drawControls(b){const R=PAD();
    b.appendChild(el('div','note','Choose a key'+(R?' or a controller button':'')+', then press the new one. Esc leaves it as it was. The menu key, '+MENU_KEY_NAME+(R?', and the controller\'s Menu button,':'')+' always open this menu and cannot be changed.'+(R?'':' The game\'s own keys still work too.')));
    if(R){const head=el('div','rab-row');head.style.background='none';head.append(el('span',null,''),el('b',null,'Keyboard'));const pc=el('b',null,'Controller');pc.style.marginLeft='40px';head.appendChild(pc);b.appendChild(head);}
    for(const a of C.list()){const on=waiting&&waiting.act.k===a.k;const row=el('div','rab-row'+(on?' on':''));row.appendChild(el('span',null,a.name));
      const ks=draft.keys[a.k]||C.keys(a.k);for(let i=0;i<2;i++){const c=ks[i]||'';const w=on&&!waiting.pad&&waiting.slot===i;
        const k=el('button','rab-key'+(w?' wait':''),w?'press a key':keyName(c));k.setAttribute('aria-label',a.name+', key '+(i+1)+': '+(c?keyName(c):'none'));
        k.onclick=()=>{waiting={act:a,slot:i};draw();};row.appendChild(k);}
      if(R){const ps=draft.pads[a.k]||C.pads(a.k)||[];const g=el('span');g.style.flex='none';g.style.marginLeft='14px';
        for(let i=0;i<2;i++){const c=ps[i]||'';const w=on&&waiting.pad&&waiting.slot===i;
          const k=el('button','rab-key'+(w?' wait':''),w?'press a button':(c?R.bindName(c):'—'));k.style.fontSize='11px';k.style.minWidth='86px';
          k.setAttribute('aria-label',a.name+', controller '+(i+1)+': '+(c?R.bindName(c):'none'));k.onclick=()=>{padClear=false;waiting={act:a,slot:i,pad:true};draw();};g.appendChild(k);}
        row.appendChild(g);}
      b.appendChild(row);}
    const u=el('button','rab-small','Back to the usual controls');u.onclick=()=>{for(const a of C.list()){draft.keys[a.k]=C.defKeys(a.k);if(R)draft.pads[a.k]=C.defPads(a.k);}waiting=null;draw();};
    const p=el('div');p.style.marginTop='10px';p.appendChild(u);b.appendChild(p);
    if(root.RabPad&&root.RabPad.touchChoices){b.appendChild(el('h4',null,'On-screen buttons (touch screens)'));const cur=draft.touch||root.RabPad.inputPref().touch;const g=el('div','rab-seg');
      for(const [k,l] of Object.entries(root.RabPad.touchChoices)){const x=el('button',cur===k?'on':'',l);x.onclick=()=>{draft.touch=k;draw();};g.appendChild(x);}b.appendChild(g);}}
  function drawRow(b,r){const row=el('div','rab-row');row.appendChild(el('span',null,r.name));const v=rowVal(r);
    if(r.type==='toggle'){const g=el('div','rab-seg');for(const [x,l] of [[true,'On'],[false,'Off']]){const btn=el('button',!!v===x?'on':'',l);btn.onclick=()=>{draft.rows.set(r.k,x);draw();};g.appendChild(btn);}row.appendChild(g);}
    else if(r.type==='choice'){const g=el('div','rab-seg');for(const [x,l] of r.choices){const btn=el('button',v===x?'on':'',l);btn.onclick=()=>{draft.rows.set(r.k,x);draw();};g.appendChild(btn);}row.appendChild(g);}
    else{const i=el('input');i.type='range';i.min=r.min??0;i.max=r.max??100;i.step=r.step??1;i.value=v;i.setAttribute('aria-label',r.name);
      const out=el('b',null,String(v));i.oninput=()=>{draft.rows.set(r.k,+i.value);out.textContent=i.value;const ap=back.querySelector('.rab-foot .gold');if(ap)ap.disabled=!changes().length;};row.append(i,out);}
    b.appendChild(row);if(r.why)b.appendChild(el('div','why',r.why));}
  function drawSound(b){if(cfg.sound&&cfg.sound.length){b.appendChild(el('h4',null,'Sound'));for(const r of cfg.sound)drawRow(b,r);}
    if(cfg.screen&&cfg.screen.length){b.appendChild(el('h4',null,'Screen'));for(const r of cfg.screen)drawRow(b,r);}}
  function drawSaves(b){const S=cfg.saves;let list=[];try{list=S.list()||[];}catch(e){b.appendChild(el('div','note','The saves could not be read: '+(e.message||e)));}
    if(S.save){const x=el('button','rab-small','Save the game now');x.onclick=async()=>{try{await S.save();draw();}catch(e){b.appendChild(el('div','note','Not saved: '+(e.message||e)));}};b.appendChild(x);}
    if(!list.length)b.appendChild(el('div','note','No saves yet.'));
    for(const s of list){const row=el('div','rab-row');row.appendChild(el('span',null,s.name+(s.when?' · '+s.when:'')));
      const l=el('button','rab-small','Load');l.onclick=()=>askResume(()=>{close();try{S.load(s.id);}catch(e){console.error(e);}});row.appendChild(l);
      if(S.toFile){const f=el('button','rab-small','Save to a file');f.onclick=()=>{try{S.toFile(s.id);}catch(e){console.error(e);}};row.appendChild(f);}
      b.appendChild(row);}
    if(S.fromFile){const i=el('input');i.type='file';i.style.display='none';i.onchange=async()=>{const f=i.files&&i.files[0];if(!f)return;
        try{await S.fromFile(f);b.appendChild(el('div','note','Loaded '+f.name+' into the saves.'));draw();}catch(e){const w=el('div','note rab-warn');w.append(el('i'),el('span',null,'That file could not be read: '+(e.message||e)));b.appendChild(w);}};
      const x=el('button','rab-small','Load from a file');x.onclick=()=>i.click();const p=el('div');p.style.marginTop='10px';p.append(x,i);b.appendChild(p);}}
  function drawMods(b){let m={loaded:[],report:[]};try{m=cfg.mods()||m;}catch(e){}
    if(!m.loaded||!m.loaded.length)b.appendChild(el('div','note','No mods are loaded. Mods are chosen on the loading screen, step 2.'));
    else{b.appendChild(el('h4',null,'Loaded, in the order they apply'));m.loaded.forEach((n,i)=>{const r=el('div','rab-row');r.appendChild(el('span',null,(i+1)+'. '+n));b.appendChild(r);});}
    if(m.report&&m.report.length){b.appendChild(el('h4',null,'Load report'));for(const line of m.report){const w=el('div','note rab-warn');w.append(el('i'),el('span',null,line));b.appendChild(w);}}}
  place();
  return {open,close,get isOpen(){return isOpen;},badge,keyName,refresh:place,
    hide(v){hidden=!!v;place();},   // only for our own screenshots of the original (Master Rules: the badge is hidden in comparison pictures)
    keysFor:k=>{const a=acts.find(x=>x.k===k);return a?keysOf(a,remap):[];}};
}
root.RabMenu={create,MENU_KEY,keyName};
})(typeof window!=='undefined'?window:globalThis);
