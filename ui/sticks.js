/* Rabblings Engine: joysticks, HOTAS sets and gamepads, set up once for every game. Our own code.
   A browser only says "a pad with these axes and buttons", and a stick and throttle set reports its levers in whatever
   order its maker chose, so each one is set up here: which lever does what, which way round, where its middle really is
   (a worn or faulty stick can rest a little off centre and push the plane about on its own), how big a dead zone, and how
   gentle it is near the middle. Kept in the engine's settings for each device by its name, so it is the same in every game.

     RabSticks.read() -> {pitch, roll, yaw, throttle (0..1 or null: no lever for it), fire, buttons: [the pressed ones]}
                         pitch, roll, yaw -1..1 (pull back is up); the first device that is moved is the one used
     RabSticks.open()    the Stick panel: pick the device, see its levers move, Assign, Reverse, Centre, Range, Dead zone,
                         Curve, Reset. Every part is a button (phones and tablets too); the words say what each does on hover.
     RabSticks.button(bar, title)   a Stick button in a page's button bar that opens the panel
     RabSticks.ACTIONS   the things a lever or button can do */
(function(root){
'use strict';
const ACTIONS=[['roll','Roll','The stick left and right'],['pitch','Pitch','The stick forward and back'],['yaw','Rudder','The twist, the pedals or the rocker'],
               ['throttle','Throttle','The throttle lever'],['fire','Fire','The trigger: a button']];
let KEEP_=null;const KEEPf=()=>KEEP_||(KEEP_=root.RabOptions&&root.RabOptions.store?root.RabOptions.store('sticks'):null);   /* looked up late: options.js may load after this file */
const pads=()=>{try{return [...(navigator.getGamepads?navigator.getGamepads():[])].filter(Boolean);}catch(e){return [];}};
const key=p=>(p.id||'pad').slice(0,80);
/* a fresh device: a standard gamepad has a known layout; any other stick gets the usual joystick order, all changeable */
function fresh(p){const std=p.mapping==='standard',n=p.axes.length;
  return {axes:{roll:{i:0},pitch:{i:1},yaw:std?{i:2}:{i:n>5?5:n>3?3:-1},throttle:std?{i:-1}:{i:n>2?2:-1,rev:true}},fire:0,dead:.08,curve:.3,
          centre:new Array(n).fill(0),lo:new Array(n).fill(-1),hi:new Array(n).fill(1),std};}
let SET=null;
function load(){if(SET)return SET;try{const K=KEEPf();SET=K?JSON.parse(K.get('devices','{}')):{};}catch(e){SET={};}return SET;}
function save(){const K=KEEPf();if(K)try{K.set('devices',JSON.stringify(SET));}catch(e){}}
function cfg(p){const S=load(),k=key(p);if(!S[k])S[k]=fresh(p);const c=S[k];for(const a of ['centre','lo','hi'])while(c[a].length<p.axes.length)c[a].push(a==='centre'?0:a==='lo'?-1:1);return c;}
/* one lever, made true: the middle where it rests, the ends where it reaches, then the dead zone and the curve */
function value(p,c,name){const A=c.axes[name];if(!A||A.i<0||A.i>=p.axes.length)return null;const raw=p.axes[A.i]||0;
  if(name==='throttle'){const lo=c.lo[A.i],hi=c.hi[A.i];let t=(raw-lo)/((hi-lo)||2);t=Math.max(0,Math.min(1,t));return A.rev?1-t:t;}
  const m=c.centre[A.i],hi=c.hi[A.i],lo=c.lo[A.i];let v=raw>=m?(raw-m)/((hi-m)||1):(raw-m)/((m-lo)||1);v=Math.max(-1,Math.min(1,v));
  const d=c.dead;v=Math.abs(v)<d?0:Math.sign(v)*(Math.abs(v)-d)/(1-d);v=Math.sign(v)*(Math.abs(v)*(1-c.curve)+Math.abs(v)**3*c.curve);return A.rev?-v:v;}
let active=null;
function read(){const L=pads();if(!L.length)return {pitch:0,roll:0,yaw:0,throttle:null,fire:false,buttons:[],pad:null};
  let p=L.find(q=>key(q)===active)||null;
  for(const q of L){const c=cfg(q);if(q.axes.some((v,i)=>Math.abs(v-c.centre[i])>.35)||q.buttons.some(b=>b&&b.pressed)){p=q;active=key(q);break;}}   /* the one being used */
  p=p||L[0];const c=cfg(p);
  const fb=p.buttons[c.fire];const out={roll:value(p,c,'roll')||0,pitch:value(p,c,'pitch')||0,yaw:value(p,c,'yaw')||0,throttle:value(p,c,'throttle'),
    fire:!!(fb&&fb.pressed),buttons:p.buttons.map((b,i)=>b&&b.pressed?i:-1).filter(i=>i>=0),pad:p,std:c.std};
  return out;}

/* ---------- the panel ---------- */
let box=null,timer=0,waiting=null,ranging=null;
const css='#rabsticks{position:fixed;inset:0;z-index:90;background:#0009;display:flex;align-items:center;justify-content:center;font:15px system-ui,sans-serif;color:#e8e4da}'+
 '#rabsticks .in{background:#1d1a16f2;border:1px solid #6a5a40;border-radius:10px;padding:14px 16px;max-width:min(560px,94vw);max-height:90vh;overflow:auto;box-sizing:border-box}'+
 '#rabsticks h2{margin:0 0 8px;font-size:18px}#rabsticks .row{display:flex;gap:8px;align-items:center;margin:6px 0;flex-wrap:wrap}'+
 '#rabsticks button{background:#3a3226;color:#f1e7cf;border:1px solid #7a6a4c;border-radius:6px;padding:7px 12px;font:inherit;cursor:pointer;min-height:36px}#rabsticks button.on{background:#7a5a24}'+
 '#rabsticks .bar{position:relative;flex:1;min-width:120px;height:14px;background:#0006;border-radius:7px;overflow:hidden}#rabsticks .bar i{position:absolute;top:0;bottom:0;background:#d8b25a}'+
 '#rabsticks .bar b{position:absolute;top:0;bottom:0;width:2px;background:#fff8;left:50%}#rabsticks .nm{width:72px}#rabsticks select,#rabsticks input{font:inherit}';
const el=(t,a)=>Object.assign(document.createElement(t),a||{});
function open(){if(typeof document==='undefined')return;close();if(!document.getElementById('rabsticks-css'))document.head.append(el('style',{id:'rabsticks-css',textContent:css}));
  box=el('div',{id:'rabsticks'});const inn=el('div',{className:'in'});box.append(inn);document.body.append(box);
  box.addEventListener('pointerdown',e=>{if(e.target===box)close();});addEventListener('keydown',esc,true);draw(inn);timer=setInterval(()=>live(inn),60);}
function esc(e){if(e.key==='Escape'&&box){e.stopImmediatePropagation();close();}}
function close(){if(box){box.remove();box=null;}clearInterval(timer);waiting=ranging=null;removeEventListener('keydown',esc,true);}
function draw(inn){inn.innerHTML='';const L=pads();inn.append(el('h2',{textContent:'Stick'}));
  if(!L.length){inn.append(el('p',{textContent:'Press a button on your stick.',title:'Browsers only show a stick or pad to a page once one of its buttons has been pressed.'}));
    const b=el('button',{textContent:'Close'});b.onclick=close;inn.append(b);return;}
  const p=L.find(q=>key(q)===active)||L[0];active=key(p);const c=cfg(p);
  if(L.length>1){const s=el('select',{title:'Which stick or pad to set up'});L.forEach(q=>s.append(el('option',{value:key(q),textContent:key(q).slice(0,48),selected:key(q)===active})));s.onchange=()=>{active=s.value;draw(inn);};inn.append(s);}
  else inn.append(el('div',{textContent:key(p).slice(0,60),style:'opacity:.7;font-size:13px;margin-bottom:6px'}));
  for(const [k,label,tip] of ACTIONS){const r=el('div',{className:'row'});r.append(el('span',{className:'nm',textContent:label,title:tip}));
    if(k==='fire'){r.append(el('span',{textContent:'Button '+(c.fire+1),className:'which',style:'flex:1'}));}
    else{const bar=el('div',{className:'bar',title:'Where the lever is now, after the setup'});bar.append(el('i'),el('b'));bar.dataset.k=k;r.append(bar);}
    const as=el('button',{textContent:waiting===k?'Move it…':'Assign',className:waiting===k?'on':'',title:k==='fire'?'Press the button you want to fire with':'Move the lever you want for this, all the way one way'});
    as.onclick=()=>{waiting=waiting===k?null:k;base=p.axes.slice();draw(inn);};r.append(as);
    if(k!=='fire'){const A=c.axes[k];const rv=el('button',{textContent:'Reverse',className:A&&A.rev?'on':'',title:'Turn this lever the other way round'});rv.onclick=()=>{if(A){A.rev=!A.rev;save();draw(inn);}};r.append(rv);}
    inn.append(r);}
  const r1=el('div',{className:'row'});
  const ce=el('button',{textContent:'Centre',title:'Let go of the stick and press: where it rests now becomes its middle. Use this if the plane drifts with your hands off.'});
  ce.onclick=()=>{c.centre=p.axes.slice();save();toast(inn,'Middle set.');};
  const ra=el('button',{textContent:ranging?'Done':'Range',className:ranging?'on':'',title:'Press, move every lever to both ends, then press Done: the game learns how far each one reaches.'});
  ra.onclick=()=>{if(ranging){for(let i=0;i<p.axes.length;i++){if(ranging.hi[i]-ranging.lo[i]>.3){c.lo[i]=ranging.lo[i];c.hi[i]=ranging.hi[i];}}ranging=null;save();}else ranging={lo:p.axes.slice(),hi:p.axes.slice()};draw(inn);};
  const rs=el('button',{textContent:'Reset',title:'Back to how this stick started'});rs.onclick=()=>{load()[active]=fresh(p);save();draw(inn);};
  r1.append(ce,ra,rs);inn.append(r1);
  const slider=(label,tip,get,set,max)=>{const r=el('div',{className:'row',title:tip});r.append(el('span',{className:'nm',textContent:label}));
    const s=el('input',{type:'range',min:0,max:100,value:Math.round(get()/max*100),style:'flex:1'});s.oninput=()=>{set(+s.value/100*max);save();};r.append(s);inn.append(r);};
  slider('Dead zone','How far the stick moves before the plane answers: more if it drifts or twitches near the middle',()=>c.dead,v=>{c.dead=v;},.3);
  slider('Curve','Gentler near the middle for fine aiming, full at the ends',()=>c.curve,v=>{c.curve=v;},1);
  const cl=el('button',{textContent:'Close'});cl.onclick=close;inn.append(el('div',{className:'row'},),cl);inn.append(el('div',{className:'msg',style:'min-height:18px;opacity:.8'}));}
let base=null;
function toast(inn,t){const m=inn.querySelector('.msg');if(m){m.textContent=t;setTimeout(()=>{if(m.textContent===t)m.textContent='';},2200);}}
function live(inn){const L=pads(),p=L.find(q=>key(q)===active);if(!p){if(L.length&&!inn.querySelector('.bar'))draw(inn);return;}const c=cfg(p);
  if(ranging)for(let i=0;i<p.axes.length;i++){ranging.lo[i]=Math.min(ranging.lo[i],p.axes[i]);ranging.hi[i]=Math.max(ranging.hi[i],p.axes[i]);}
  if(waiting){if(waiting==='fire'){const b=p.buttons.findIndex(q=>q&&q.pressed);if(b>=0){c.fire=b;waiting=null;save();draw(inn);return;}}
    else{let best=-1,bd=.5;p.axes.forEach((v,i)=>{const d=Math.abs(v-(base?base[i]:0));if(d>bd){bd=d;best=i;}});
      if(best>=0){const A=c.axes[waiting]||(c.axes[waiting]={});A.i=best;A.rev=waiting==='throttle'?p.axes[best]<(base?base[best]:0):false;waiting=null;save();draw(inn);return;}}}
  for(const bar of inn.querySelectorAll('.bar')){const v=value(p,c,bar.dataset.k),i=bar.firstChild;
    if(v===null){i.style.left='0';i.style.width='0';bar.title='No lever set for this: press Assign';continue;}
    if(bar.dataset.k==='throttle'){i.style.left='0';i.style.width=(v*100)+'%';}else{i.style.left=(50+Math.min(0,v)*50)+'%';i.style.width=(Math.abs(v)*50)+'%';}}}
function button(bar,title){if(!bar||typeof document==='undefined'||bar.querySelector('.stickb'))return null;const b=el('button',{textContent:'Stick',className:'stickb',title:title||'Set up a joystick, a stick and throttle, or a gamepad'});b.onclick=open;bar.append(b);return b;}
const api={read,open,close,button,ACTIONS,value,fresh};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabSticks=api;
})(typeof window!=='undefined'?window:globalThis);
