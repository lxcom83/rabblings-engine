/* Rabblings Engine: game controllers (Bluetooth or USB) and button/key mapping, shared by every game in the engine.
   Our own code. It uses the browser's Gamepad API: pair the controller with the phone, tablet or computer as usual,
   open the game and press any button on the controller.

   A game calls RabPad.setup({game, actions, menus, look}):
     actions: [{id, label, key | keys | press/release | click, pad:['b0','a1-',...]}]
       key: the keyboard code the game already understands (the controller presses it for the game);
       press/release: called directly (for things done with the mouse, like firing); click: a CSS selector to click.
       pad: default controller inputs: 'bN' button N, 'aN-' / 'aN+' axis N pushed one way or the other
       (standard layout: b0 A/Cross, b1 B/Circle, b2 X/Square, b3 Y/Triangle, b4 LB/L1, b5 RB/R1, b6 LT/L2, b7 RT/R2,
        b8 View/Share, b9 Menu/Options, b10/b11 stick presses, b12-15 d-pad up/down/left/right;
        a0/a1 left stick, a2/a3 right stick).
     menus: CSS selectors of dialogs and panels; while one shows, the controller moves between its buttons
       (d-pad or left stick), A presses, B sends Escape. List them from lowest to highest priority.
     look(dx, dy): turn and tilt the view by these angles (radians); return false if the game cannot look freely
       right now, and the look stick then works the turn left / turn right actions instead.
     plain: true: a key held with Ctrl, Alt or Meta does nothing in the game (RabPad.withMod(event) says so for the game's own keys)
     an action with late:true was added after players had set their keys: it gives way to a key they gave to something else
     touch: {sel, display, css}: the game's on-screen buttons, so players can choose how they play (see below).
     longest: the most seconds one picture may count for when the look stick turns (.05); a game whose own frames count for more says so here
     active(): return false while the game is not being played (a start screen, an editor): the controller then only works menus.
   How you play: on-screen buttons can be Auto (shown on touch screens, hidden while a controller is connected), always
   shown, or off. The choice is kept for every game, or for one game if the player says so. Keyboard and mouse always work.
   Every game also gets "Controls" (View/Share by default), which opens the setup panel: RabPad.openSetup().
   Players change any button, stick or key there. Settings stay in this browser, per game and per controller,
   so each controller keeps its own layout. */
(function(){
'use strict';
const STD=['A (Cross)','B (Circle)','X (Square)','Y (Triangle)','LB (L1)','RB (R1)','LT (L2)','RT (R2)','View (Share)','Menu (Options)','Left stick press','Right stick press','D-pad up','D-pad down','D-pad left','D-pad right','Home'];
const AXN=[['Left stick left','Left stick right'],['Left stick up','Left stick down'],['Right stick left','Right stick right'],['Right stick up','Right stick down']];
const LOOKS={right:[2,3],left:[0,1],off:null};
const lastAt=new WeakMap();let G={game:'engine',actions:[],menus:[],look:null,touch:null,active:null},A=[],pref=null,kpref=null,padKey='',active=-1,held={},menuWas=false,navT=0,navDir='',lastBtns={},panel=null,capture=null,started=false,toastEl=null,toastT=0,lastLookFalse=0;
const store={get(k){try{return JSON.parse(localStorage.getItem(k)||'null');}catch(e){return null;}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}};

/* ---------- names ---------- */
function bindName(b,gp){if(!b)return '';const n=+b.slice(1).replace(/[+-]$/,''),std=!gp||gp.mapping==='standard';
 if(b[0]==='b')return std&&STD[n]?STD[n]:'Button '+(n+1);
 const s=b.endsWith('-')?0:1;return std&&AXN[n]?AXN[n][s]:'Stick '+(n+1)+(s?' +':' -');}
function keyName(c){if(!c)return '';if(/^Key/.test(c))return c.slice(3);if(/^Digit/.test(c))return c.slice(5);
 return {ArrowUp:'Up arrow',ArrowDown:'Down arrow',ArrowLeft:'Left arrow',ArrowRight:'Right arrow',ShiftLeft:'Left Shift',ShiftRight:'Right Shift',ControlLeft:'Left Ctrl',ControlRight:'Right Ctrl',AltLeft:'Left Alt',Space:'Space',Enter:'Enter',Escape:'Escape',Tab:'Tab',Backspace:'Backspace'}[c]||c;}
function keyOf(code){if(/^Key/.test(code))return code.slice(3).toLowerCase();if(/^Digit/.test(code))return code.slice(5);
 return {Space:' ',Enter:'Enter',Escape:'Escape',ArrowUp:'ArrowUp',ArrowDown:'ArrowDown',ArrowLeft:'ArrowLeft',ArrowRight:'ArrowRight',ShiftLeft:'Shift',ShiftRight:'Shift',Tab:'Tab'}[code]||code;}
const padName=gp=>gp?gp.id.replace(/\(.*?Vendor.*?\)/i,'').replace(/\s+/g,' ').trim()||'Controller':'';

/* ---------- settings ---------- */
const defPad=()=>{const b={};for(const a of A)b[a.id]=(a.pad||[]).slice();return {binds:b,look:'right',speed:1,invert:false,dead:.25};};
function loadPad(gp){padKey=gp?gp.id:'';const p=store.get('rabpad:'+G.game+':'+padKey),d=defPad();
 pref=p?Object.assign(d,p,{binds:Object.assign(d.binds,p.binds||{})}):d;}
const savePad=()=>{if(pref)store.set('rabpad:'+G.game+':'+padKey,pref);};
const defKeys=a=>a.keys?a.keys.slice():a.key?[a.key]:[];
function loadKeys(){const p=store.get('rabkeys:'+G.game)||{};kpref={};for(const a of A)kpref[a.id]=p[a.id]?p[a.id].slice():defKeys(a);giveWay();}
/* an action marked late came after players had chosen their keys: where its usual key is one that a player gave to something else, it gives way and has none */
const gave=new Set();function giveWay(){for(const a of A){if(!a.late)continue;const d=defKeys(a);if(gave.delete(a.id)&&!(kpref[a.id]||[]).length)kpref[a.id]=d.slice();
 if(d.length&&JSON.stringify(kpref[a.id])===JSON.stringify(d)&&A.some(b=>b!==a&&d.some(k=>(kpref[b.id]||[]).includes(k)&&!defKeys(b).includes(k)))){kpref[a.id]=[];gave.add(a.id);}}}
/* a key pressed with Ctrl, Alt or Meta is the browser's, not the game's; unless the player has given one of those keys to an action */
const withMod=e=>!!(e.ctrlKey||e.altKey||e.metaKey)&&!e.rabpad&&!/^(Control|Alt|Meta|Shift|Arrow)/.test(e.code||'')&&!(kpref&&Object.values(kpref).some(l=>l.some(k=>/^(Control|Alt|Meta)/.test(k))));
const saveKeys=()=>{const o={};for(const a of A)if(!(gave.has(a.id)&&!kpref[a.id].length)&&JSON.stringify(kpref[a.id])!==JSON.stringify(defKeys(a)))o[a.id]=kpref[a.id];store.set('rabkeys:'+G.game,o);giveWay();};

/* ---------- how you play: on-screen buttons ---------- */
const TOUCH={auto:'Auto: hide them while a controller is on',on:'Always show them',off:'Off: controller, keyboard or mouse'};
function inputPref(){const own=store.get('rabinput:'+G.game);if(own&&own.touch)return {touch:own.touch,own:true};const all=store.get('rabinput')||{};return {touch:TOUCH[all.touch]?all.touch:'auto',own:false};}
function setInputPref(touch,own){if(own){store.set('rabinput:'+G.game,{touch});}else{store.set('rabinput',{touch});try{localStorage.removeItem('rabinput:'+G.game);}catch(e){}}applyTouch();}
let touchCss=null;
function applyTouch(){const T=G.touch;if(!T||!document.body)return;
 if(!touchCss){touchCss=document.createElement('style');document.head.appendChild(touchCss);}
 touchCss.textContent='body.rab-touch-off '+T.sel+'{display:none!important}body.rab-touch-on '+T.sel+'{display:'+(T.display||'flex')+'!important;'+(T.css||'')+'}';
 const m=inputPref().touch,b=document.body.classList;b.remove('rab-touch-on','rab-touch-off');
 if(m==='on')b.add('rab-touch-on');else if(m==='off'||pads().length)b.add('rab-touch-off');}

/* ---------- doing an action ---------- */
function sendKey(type,code){const e=new KeyboardEvent(type,{code,key:keyOf(code),bubbles:true,cancelable:true});e.rabpad=true;(document.body||document).dispatchEvent(e);}
/* an action can be held by the controller and by the keyboard at once: it lets go only when both have */
function down(a,src){src=src||'pad';const h=held[a.id]||(held[a.id]={});const was=h.pad||h.key;h[src]=true;if(was)return;if(a.press)a.press();else if(a.click){const el=document.querySelector(a.click);if(el&&el.getClientRects().length)el.click();}else if(a.key)sendKey('keydown',a.key);}
function up(a,src){src=src||'pad';const h=held[a.id];if(!h||!h[src])return;h[src]=false;if(h.pad||h.key)return;if(a.release)a.release();else if(a.key&&!a.press&&!a.click)sendKey('keyup',a.key);}
const releaseAll=()=>{for(const a of A){up(a,'pad');up(a,'key');}};

/* ---------- reading the controller ---------- */
function pads(){try{return [...(navigator.getGamepads?navigator.getGamepads():[])].filter(p=>p&&p.connected);}catch(e){return [];}}
function isOn(gp,b){if(!gp||!b)return false;const n=+b.slice(1).replace(/[+-]$/,'');
 if(b[0]==='b'){const x=gp.buttons[n];return !!x&&(x.pressed||x.value>.5);}
 const v=gp.axes[n]||0;return b.endsWith('-')?v<-Math.max(.5,pref.dead):v>Math.max(.5,pref.dead);}
function anyInput(gp){if(gp.buttons.some(b=>b.pressed||b.value>.5))return true;return gp.axes.some(v=>Math.abs(v)>.6);}
function firstInput(gp){for(let i=0;i<gp.buttons.length;i++){const b=gp.buttons[i];if(b.pressed||b.value>.5)return 'b'+i;}
 for(let i=0;i<gp.axes.length;i++){const v=gp.axes[i];if(Math.abs(v)>.7)return 'a'+i+(v<0?'-':'+');}return null;}
const onLookStick=b=>{const L=LOOKS[pref.look];return !!(L&&G.look&&b[0]==='a'&&L.includes(+b.slice(1,-1)));};

/* ---------- rumble (haptics) — works on Chromium with Xbox/DualSense-class pads; silent elsewhere ---------- */
function rumble(strong,weak,ms){try{const gp=pads().find(p=>p.index===active)||pads()[0];const act=gp&&gp.vibrationActuator;
 if(act&&act.playEffect)act.playEffect('dual-rumble',{duration:Math.max(0,ms==null?120:ms),strongMagnitude:Math.max(0,Math.min(1,strong==null?.5:strong)),weakMagnitude:Math.max(0,Math.min(1,weak==null?.5:weak))}).catch(()=>{});}catch(e){}}

/* ---------- menus: move between buttons ---------- */
const shown=el=>!!el&&el.getClientRects().length>0&&getComputedStyle(el).visibility!=='hidden';
function topMenu(){if(panel&&shown(panel))return panel;let m=null;for(const s of G.menus)for(const el of document.querySelectorAll(s))if(shown(el))m=el;return m;}
function items(box){return [...box.querySelectorAll('button,a[href],input[type=range],input[type=checkbox],select,label.btn,[data-pad]')].filter(e=>shown(e)&&!e.disabled&&!(e.closest('[hidden]')));}
function focusEl(el){for(const o of document.querySelectorAll('.rabpad-focus'))o.classList.remove('rabpad-focus');if(!el)return;el.classList.add('rabpad-focus');try{el.focus({preventScroll:true});}catch(e){}el.scrollIntoView({block:'nearest',inline:'nearest'});}
function current(box){const f=box.querySelector('.rabpad-focus');return f&&shown(f)&&box.contains(f)?f:null;}
function nav(box,dir){const list=items(box);if(!list.length)return;let cur=current(box);
 if(!cur){focusEl(list.find(e=>e.classList.contains('on'))||list[0]);return;}
 if(cur.type==='range'&&(dir==='left'||dir==='right')){const st=+cur.step||1;cur.value=Math.max(+cur.min,Math.min(+cur.max,+cur.value+(dir==='right'?st:-st)));cur.dispatchEvent(new Event('input',{bubbles:true}));cur.dispatchEvent(new Event('change',{bubbles:true}));return;}
 if(cur.tagName==='SELECT'&&(dir==='left'||dir==='right')){cur.selectedIndex=Math.max(0,Math.min(cur.options.length-1,cur.selectedIndex+(dir==='right'?1:-1)));cur.dispatchEvent(new Event('change',{bubbles:true}));return;}
 const r=cur.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let best=null,bs=1e9;
 for(const e of list){if(e===cur)continue;const q=e.getBoundingClientRect(),x=q.left+q.width/2-cx,y=q.top+q.height/2-cy;
  const along=dir==='up'?-y:dir==='down'?y:dir==='left'?-x:x,side=dir==='up'||dir==='down'?Math.abs(x):Math.abs(y);
  if(along<4)continue;const s=along+side*2;if(s<bs){bs=s;best=e;}}
 if(best)focusEl(best);}
function press(box){const cur=current(box);if(cur){const l=items(box);lastAt.set(box,{i:l.indexOf(cur),n:l.length,t:performance.now()});}if(!cur){nav(box,'down');return;}if(cur.tagName==='SELECT'){cur.focus();return;}cur.click();}
/* MODE_MENU_UI extras: LB/RB switch top-level tabs; X inspects/compares the focused item */
function padTabs(box){let els=[];if(G.tabs)els=[...document.querySelectorAll(G.tabs)];
 if(!els.length)els=[...box.querySelectorAll('[data-pad-tab],[role=tab]')];
 if(!els.length){const tc=box.querySelector('.tabs');if(tc)els=[...tc.querySelectorAll('button,a')];}
 return els.filter(shown);}
function cycleTab(box,d){const ts=padTabs(box);if(ts.length<2)return;let i=ts.findIndex(e=>e.classList.contains('on')||e.getAttribute('aria-selected')==='true');if(i<0)i=0;const n=ts[(i+d+ts.length)%ts.length];if(n){n.click();focusEl(null);}}
function inspectFocused(box){const cur=current(box);if(!cur)return;cur.dispatchEvent(new CustomEvent('rabpad-inspect',{bubbles:true}));const xs=cur.getAttribute('data-pad-x');if(xs){const t=document.querySelector(xs);if(t&&shown(t))t.click();}}

/* ---------- the loop ---------- */
let lastT=0;
const RAF=f=>window.RabClock?window.RabClock.real.raf(f):requestAnimationFrame(f);   /* a controller is read while the game is paused too (lib/clock.js) */
function frame(t){RAF(frame);const dt=Math.min(G.longest||.05,(t-lastT)/1000||0);lastT=t;const list=pads();
 if(!list.length){if(active!==-1){releaseAll();active=-1;}return;}
 let gp=list.find(p=>p.index===active);for(const p of list)if(p.index!==active&&anyInput(p)){gp=p;break;}
 if(!gp)gp=list[0];if(gp.index!==active||padKey!==gp.id){releaseAll();active=gp.index;loadPad(gp);if(panel&&shown(panel))drawPanel();}
 const was=lastBtns,now={};for(let i=0;i<gp.buttons.length;i++)now['b'+i]=isOn(gp,'b'+i);
 for(let i=0;i<gp.axes.length;i++){now['a'+i+'-']=isOn(gp,'a'+i+'-');now['a'+i+'+']=isOn(gp,'a'+i+'+');}lastBtns=now;
 const hit=b=>now[b]&&!was[b];
 if(capture&&capture.kind==='pad'){/* waiting for the player to press what they want */
  if(!capture.clear){if(!anyInput(gp))capture.clear=true;return;}const b=firstInput(gp);if(!b)return;
  const list2=pref.binds[capture.id]||(pref.binds[capture.id]=[]);if(capture.add){if(!list2.includes(b))list2.push(b);}else pref.binds[capture.id]=[b];
  savePad();capture=null;lastBtns=Object.assign({},now,{b0:true,b1:true});drawPanel();return;}
 const ctl=A.find(a=>a.id==='controls');if(ctl&&(pref.binds.controls||[]).some(hit)&&!(panel&&shown(panel))){releaseAll();openSetup();return;}
 const box=topMenu();
 /* always: an action that also works while a dialog is open (the Rabblings menu's own button) */
 if(box&&box!==panel&&(!G.active||G.active())){const a=A.find(a=>a.always&&a.press&&(pref.binds[a.id]||[]).some(hit));if(a){releaseAll();held[a.id]={pad:true};a.press();return;}}
 if(box){if(!menuWas){releaseAll();menuWas=true;focusEl(null);}
  if(!current(box)){const l=items(box),r=lastAt.get(box),keep=r&&t-r.t<700&&r.n===l.length&&l[r.i];   /* a dialog opens with its first button picked; one redrawn by a press keeps the place */
   if(l.length)focusEl(keep?l[r.i]:l.find(e=>e.classList.contains('on'))||l[0]);}
  const dirs={up:['b12','a1-'],down:['b13','a1+'],left:['b14','a0-'],right:['b15','a0+']};let dir='';for(const k in dirs)if(dirs[k].some(b=>now[b]))dir=k;
  if(dir&&(dir!==navDir||t>navT)){nav(box,dir);navT=t+(dir!==navDir?380:130);}navDir=dir;
  const use=A.find(a=>a.id==='use'),back=A.find(a=>a.id==='back');
  if(hit('b0')||(use&&(pref.binds.use||[]).filter(b=>b!=='b1').some(hit)))press(box);
  else if(hit('b1')||(back&&(pref.binds.back||[]).some(hit))){if(box===panel)closeSetup();else sendKey('keydown',box.dataset.padBack||'Escape');}
  if(hit('b4'))cycleTab(box,-1);else if(hit('b5'))cycleTab(box,1);
  if(hit('b2'))inspectFocused(box);
  return;}
 if(menuWas){menuWas=false;focusEl(null);}
 if(G.active&&!G.active()){releaseAll();return;}
 /* free looking with a stick */
 let lookX=false;const L=LOOKS[pref.look];
 if(L&&G.look){const dz=pref.dead,sh=v=>Math.abs(v)<dz?0:Math.sign(v)*((Math.abs(v)-dz)/(1-dz))**2;
  const x=sh(gp.axes[L[0]]||0),y=sh(gp.axes[L[1]]||0)*(pref.invert?-1:1),sp=2.6*pref.speed*dt;
  if(x||y){lookX=G.look(x*sp,y*sp*.7)!==false;if(!lookX)lastLookFalse=t;}else lookX=t-lastLookFalse>400;}
 for(const a of A){if(a.id==='controls')continue;let on=(pref.binds[a.id]||[]).some(b=>now[b]&&!onLookStick(b));
  if(!lookX&&L&&G.look&&(a.id==='turnL'||a.id==='turnR')){const v=gp.axes[L[0]]||0;if(a.id==='turnL'?v<-.6:v>.6)on=true;}
  if(on)down(a);else up(a);}}

/* ---------- keyboard: keys the player moved ---------- */
function onKey(e){if(e.rabpad||!kpref||e.code==='F10')return;   /* F10 opens the Rabblings menu in every game and is never given to anything else */if(capture&&capture.kind==='key'){if(e.type!=='keydown')return;e.preventDefault();e.stopImmediatePropagation();
  if(e.code!=='Escape'){const l=kpref[capture.id]||(kpref[capture.id]=[]);if(capture.add){if(!l.includes(e.code))l.push(e.code);}else kpref[capture.id]=[e.code];saveKeys();}
  capture=null;drawPanel();return;}
 if(panel&&shown(panel)){if(e.type==='keydown'&&e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();closeSetup();}return;}
 if(topMenu())return;if(G.plain&&e.type==='keydown'&&withMod(e))return;const t=e.target;if(t&&/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))return;
 for(const a of A){const mine=kpref[a.id]||[];if(!mine.includes(e.code))continue;if(a.key===e.code&&!a.press&&!a.click)return;   /* its own key: the game handles it */
  e.preventDefault();e.stopImmediatePropagation();if(e.repeat)return;if(e.type==='keydown')down(a,'key');else up(a,'key');return;}}
addEventListener('keydown',onKey,true);addEventListener('keyup',onKey,true);
addEventListener('blur',()=>releaseAll());
/* games fire haptics without coupling to this module: dispatchEvent(new CustomEvent('rab-rumble',{detail:{strong,weak,ms}})) */
addEventListener('rab-rumble',e=>{const d=(e&&e.detail)||{};rumble(d.strong,d.weak,d.ms);});

/* ---------- the setup panel ---------- */
const CSS=`.rabpad-focus{outline:3px solid #f0d890!important;outline-offset:2px}
#rabpad{position:fixed;inset:0;z-index:99999;background:rgba(5,4,10,.82);display:flex;align-items:center;justify-content:center;padding:10px;font:15px system-ui,sans-serif;color:#e8e0d0}
#rabpad .c{width:min(640px,100%);max-height:100%;overflow:auto;box-sizing:border-box;background:#1a1624;border:1px solid #4a4168;border-radius:12px;padding:14px 16px}
#rabpad h2{margin:0;font-size:19px;color:#f0d890;flex:1}#rabpad .top{display:flex;gap:8px;align-items:center;margin-bottom:8px}
#rabpad button{background:#3a3158;color:#fff;border:1px solid #6a5f8f;border-radius:7px;padding:7px 10px;font:inherit;cursor:pointer}
#rabpad button.on{background:#6a5a28;border-color:#f0d890}#rabpad .tabs{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:6px 0 10px}
#rabpad .note{font-size:13px;opacity:.8;margin:4px 0 10px;line-height:1.4}#rabpad .row{display:grid;grid-template-columns:1fr auto;gap:6px 10px;align-items:center;padding:7px 0;border-top:1px solid #2c2540}
#rabpad .row b{font-weight:600}#rabpad .chips{font-size:13px;color:#f0d890;opacity:.95;grid-column:1/2}#rabpad .row .bs{display:flex;gap:6px;grid-row:1/3;grid-column:2}
#rabpad .opts{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:10px 0}#rabpad .opts label{display:flex;flex-direction:column;gap:4px;font-size:13px;min-width:0}
#rabpad select{background:#241f33;color:#eee;border:1px solid #6a5f8f;border-radius:7px;padding:7px;font:inherit;width:100%;min-width:0}#rabpad input[type=range]{width:100%}
#rabpad h3{margin:12px 0 2px;font-size:15px;color:#f0d890}
#rabpad .wait{position:sticky;top:0;background:#6a5a28;color:#fff;border-radius:8px;padding:10px;margin-bottom:8px;text-align:center}
#rabpad .foot{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}
@media (max-width:480px){#rabpad .opts{grid-template-columns:1fr}#rabpad .row .bs button{padding:6px 8px}}
@media (pointer:coarse){#rabpad button,#rabpad select,#rabpad input[type=range]{min-height:44px;box-sizing:border-box}}`;
let tab='pad';
function openSetup(which){if(!started)return;if(which)tab=which;releaseAll();if(document.exitPointerLock&&document.pointerLockElement)document.exitPointerLock();
 if(!panel){const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);panel=document.createElement('div');panel.id='rabpad';document.body.appendChild(panel);
  panel.addEventListener('click',e=>{if(e.target===panel)closeSetup();});}
 const gp=pads().find(p=>p.index===active)||pads()[0];if(!pref)loadPad(gp);panel.style.display='flex';drawPanel();focusEl(panel.querySelector('.tabs .on'));}
function closeSetup(){capture=null;if(panel)panel.style.display='none';focusEl(null);lastBtns.b1=true;lastBtns.b0=true;}
function el(tag,attrs,kids){const e=document.createElement(tag);for(const k in attrs||{}){if(k==='on')e.onclick=attrs.on;else if(k==='text')e.textContent=attrs.text;else e.setAttribute(k,attrs[k]);}for(const c of kids||[])e.appendChild(c);return e;}
function drawPanel(){if(!panel)return;const keep=current(panel),keepId=keep&&keep.dataset.k;panel.innerHTML='';const gp=pads().find(p=>p.index===active);
 const c=el('div',{class:'c'});panel.appendChild(c);
 c.appendChild(el('div',{class:'top'},[el('h2',{text:'Controls'+(G.title?' · '+G.title:'')}),el('button',{text:'Close','data-k':'close',on:closeSetup})]));
 c.appendChild(el('div',{class:'tabs'},[el('button',{text:'Controller','data-k':'tpad',class:tab==='pad'?'on':'',on:()=>{tab='pad';capture=null;drawPanel();}}),el('button',{text:'Keyboard','data-k':'tkey',class:tab==='key'?'on':'',on:()=>{tab='key';capture=null;drawPanel();}})]));
 if(capture)c.appendChild(el('div',{class:'wait',text:capture.kind==='pad'?'Press a button or push a stick on your controller for "'+capture.label+'"…':'Press a key for "'+capture.label+'" (Escape to cancel)'}));
 {const ip=inputPref();   /* shown everywhere: the menu page sets it for every game */
  const tsel=el('select',{'data-k':'touch'},Object.keys(TOUCH).map(v=>{const o=el('option',{value:v,text:TOUCH[v]});if(ip.touch===v)o.selected=true;return o;}));
  tsel.onchange=()=>setInputPref(tsel.value,inputPref().own);
  const scope=el('button',{'data-k':'scope',text:ip.own?'Kept for this game only':'Kept for every game',on:()=>{const p=inputPref();setInputPref(p.touch,!p.own);drawPanel();}});
  c.appendChild(el('h3',{text:'How you play'}));
  c.appendChild(el('div',{class:'opts'},[el('label',{},[document.createTextNode('On-screen buttons'),tsel])].concat(G.touch?[el('label',{},[document.createTextNode('This choice is'),scope])]:[])));
  c.appendChild(el('h3',{text:tab==='pad'?'Controller buttons':'Keyboard keys'}));}
 if(tab==='pad'){
  c.appendChild(el('p',{class:'note',text:gp?'Controller: '+padName(gp)+(gp.mapping==='standard'?'':' (an unusual layout: buttons show by number; set each one below)')+'. This layout is kept for this controller in this game.':'No controller found. Pair it with this device by Bluetooth (or plug it in), then press any button on it. Changes here apply to whichever controller you use next.'}));
  for(const a of A){const bs=(pref.binds[a.id]||[]);const row=el('div',{class:'row'},[el('b',{text:a.label}),
   el('div',{class:'bs'},[el('button',{text:'Change','data-k':'c'+a.id,on:()=>{capture={kind:'pad',id:a.id,label:a.label,clear:false};drawPanel();}}),el('button',{text:'Add','data-k':'a'+a.id,on:()=>{capture={kind:'pad',id:a.id,label:a.label,add:true,clear:false};drawPanel();}}),el('button',{text:'Clear','data-k':'x'+a.id,on:()=>{pref.binds[a.id]=[];savePad();drawPanel();}})]),
   el('div',{class:'chips',text:bs.length?bs.map(b=>bindName(b,gp)).join(' · '):'(nothing)'})]);c.appendChild(row);}
  if(G.look){const sel=el('select',{'data-k':'look'},['right','left','off'].map(v=>{const o=el('option',{value:v,text:{right:'Right stick',left:'Left stick',off:'Off (stick moves the turn buttons)'}[v]});if(pref.look===v)o.selected=true;return o;}));
   sel.onchange=()=>{pref.look=sel.value;savePad();};
   const sp=el('input',{type:'range',min:'0.3',max:'3',step:'0.1',value:String(pref.speed),'data-k':'speed'});sp.oninput=()=>{pref.speed=+sp.value;savePad();};
   const inv=el('button',{text:'Up/down: '+(pref.invert?'inverted':'normal'),'data-k':'inv',on:()=>{pref.invert=!pref.invert;savePad();drawPanel();}});
   const dz=el('input',{type:'range',min:'0.05',max:'0.6',step:'0.05',value:String(pref.dead),'data-k':'dead'});dz.oninput=()=>{pref.dead=+dz.value;savePad();};
   c.appendChild(el('div',{class:'opts'},[el('label',{},[document.createTextNode('Look around with'),sel]),el('label',{},[document.createTextNode('Look speed'),sp]),
    el('label',{},[document.createTextNode('Stick dead zone (raise it if the view drifts)'),dz]),el('label',{},[document.createTextNode('Looking up and down'),inv])]));}
  c.appendChild(el('p',{class:'note',text:'In menus and messages: d-pad or left stick moves, A (Cross) picks, B (Circle) goes back.'}));
  c.appendChild(el('div',{class:'foot'},[el('button',{text:'Reset this controller','data-k':'reset',on:()=>{pref=defPad();savePad();drawPanel();}}),el('button',{text:'Done','data-k':'done',on:closeSetup})]));}
 else{c.appendChild(el('p',{class:'note',text:'Pick other keys for any action. The usual keys keep working unless you give them to something else.'}));
  for(const a of A){const ks=kpref[a.id]||[];c.appendChild(el('div',{class:'row'},[el('b',{text:a.label}),
   el('div',{class:'bs'},[el('button',{text:'Change','data-k':'k'+a.id,on:()=>{capture={kind:'key',id:a.id,label:a.label};drawPanel();}}),el('button',{text:'Add','data-k':'ka'+a.id,on:()=>{capture={kind:'key',id:a.id,label:a.label,add:true};drawPanel();}}),el('button',{text:'Reset','data-k':'kr'+a.id,on:()=>{kpref[a.id]=defKeys(a);saveKeys();drawPanel();}})]),
   el('div',{class:'chips',text:ks.length?ks.map(keyName).join(' · '):'(none)'})]));}
  c.appendChild(el('div',{class:'foot'},[el('button',{text:'Reset all keys','data-k':'kreset',on:()=>{for(const a of A)kpref[a.id]=defKeys(a);saveKeys();drawPanel();}}),el('button',{text:'Done','data-k':'done',on:closeSetup})]));}
 const back=keepId&&panel.querySelector('[data-k="'+keepId+'"]');if(back)focusEl(back);}

/* ---------- connect notice ---------- */
function note(t){if(!toastEl){toastEl=document.createElement('div');toastEl.style.cssText='position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:99998;background:rgba(20,16,32,.95);border:1px solid #8a7a3a;color:#f0d890;border-radius:8px;padding:8px 14px;font:14px system-ui,sans-serif;max-width:90vw;text-align:center;pointer-events:none';document.body.appendChild(toastEl);}
 toastEl.textContent=t;toastEl.style.display='block';clearTimeout(toastT);toastT=setTimeout(()=>toastEl.style.display='none',4500);}
addEventListener('gamepadconnected',e=>{if(!started)return;applyTouch();const gp=e.gamepad;const c=pref&&padKey===gp.id?pref:(store.get('rabpad:'+G.game+':'+gp.id)||defPad());
 const b=(c.binds&&c.binds.controls||[])[0];note(padName(gp)+' connected.'+(b?' '+bindName(b,gp)+' opens the button setup.':'')+(G.touch&&inputPref().touch==='auto'?' On-screen buttons are hidden while it is connected.':''));});
addEventListener('gamepaddisconnected',e=>{if(!started)return;setTimeout(applyTouch,50);note(padName(e.gamepad)+' disconnected.');});

/* ---------- start ---------- */
function setup(o){G=Object.assign({game:'engine',actions:[],menus:[],look:null,touch:null,active:null},o||{});
 A=G.actions.filter(a=>a.id!=='controls').concat([{id:'controls',label:'Controls setup',press:()=>openSetup(),pad:['b8']}]);
 loadKeys();loadPad(pads()[0]||null);if(document.body)applyTouch();else addEventListener('DOMContentLoaded',applyTouch);if(!started){started=true;RAF(frame);}}
window.RabPad={setup,inputPref,setInputPref,openSetup,closeSetup,setLook:f=>{G.look=f;},rumble,get prefs(){return pref;},get keys(){return kpref;},withMod,bindName,keyName,
 get mode(){return topMenu()?'menu':(G.active&&!G.active())?'idle':'game';},
 _test:{firstInput,isOn,topMenu,nav,get held(){return held;}}};
/* convenience haptic presets: RabRumble.hit() / .crit() / .bump(), or RabRumble(strong,weak,ms) */
window.RabRumble=Object.assign(rumble,{hit:()=>rumble(.45,.2,90),crit:()=>rumble(1,.85,240),bump:()=>rumble(.25,.1,40)});
})();
