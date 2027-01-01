/* Rabblings Engine: Input test, shared by every game (and input/test.html, with no game). Our own code.
   A small overlay, live: every device the browser gives (its name, number, layout kind, every axis with a bar and its
   number, every button lit while pressed, the hat), the keys held, and what the game ends up with (roll, pitch, yaw,
   throttle, fire, looking, the actions fired), each with where it came from. Copy puts a text snapshot on the clipboard
   to paste to us. Off on a device: the engine stops reading it (kept in this browser, every game).
   On: the Rabblings menu's Controls tab (Input test), the Stick panel's Input test button, ?debug=input in the address,
   or RabInputDebug.open(). Games tell it what the plane or player got: RabInputDebug.final({roll, pitch, ...}, source)
   and RabInputDebug.action(name); input/pad.js and ui/sticks.js report their own. */
(function(root){
'use strict';
if(typeof document==='undefined')return;
const OFFKEY='rabblings.devices.off',ONKEY='rabblings.inputdebug';
const offList=()=>{try{return JSON.parse(localStorage.getItem(OFFKEY)||'[]');}catch(e){return [];}};
function setOff(id,off){const L=offList().filter(x=>x!==id);if(off)L.push(id);try{localStorage.setItem(OFFKEY,JSON.stringify(L));}catch(e){}root.__rabDevOff=L;}
root.__rabDevOff=offList();
const keys=new Set(),acts=[];let fin=null,finSrc='',box=null,timer=0,full=false;
addEventListener('keydown',e=>{keys.add(e.code+(e.rabpad||e.rabstick?' (from a controller)':''));},true);
addEventListener('keyup',e=>{keys.delete(e.code);keys.delete(e.code+' (from a controller)');},true);
addEventListener('blur',()=>keys.clear());
const pads=()=>{try{return [...(navigator.getGamepads?navigator.getGamepads():[])].filter(Boolean);}catch(e){return [];}};
const f2=v=>(v>=0?' ':'')+(+v).toFixed(2);
function action(name){acts.unshift({name:String(name),t:performance.now()});acts.length=Math.min(acts.length,8);}
function final(o,src){fin=o;finSrc=src||'';}
const css='#rabinputdebug{position:fixed;right:8px;top:8px;z-index:99990;width:min(430px,96vw);max-height:80vh;overflow:auto;background:rgba(14,12,10,.88);color:#eee;border:1px solid #7a6a4c;border-radius:8px;font:12px ui-monospace,Menlo,Consolas,monospace;box-sizing:border-box}'+
 '#rabinputdebug.full{inset:0;width:auto;max-height:none;border-radius:0;font-size:14px}#rabinputdebug .hd{display:flex;gap:6px;align-items:center;padding:4px 6px;background:#2a241c;cursor:move;position:sticky;top:0;touch-action:none}'+
 '#rabinputdebug .hd b{flex:1;font:600 13px system-ui,sans-serif}#rabinputdebug button{background:#3a3226;color:#f1e7cf;border:1px solid #7a6a4c;border-radius:5px;padding:4px 8px;font:12px system-ui,sans-serif;cursor:pointer;min-height:30px}'+
 '#rabinputdebug .bd{padding:6px 8px}#rabinputdebug .dev{border-top:1px solid #4a4030;padding:5px 0}#rabinputdebug .dev.off{opacity:.45}#rabinputdebug .row{display:flex;gap:6px;align-items:center;margin:1px 0}'+
 '#rabinputdebug .bar{position:relative;flex:1;height:9px;background:#0008;border-radius:4px;overflow:hidden}#rabinputdebug .bar i{position:absolute;top:0;bottom:0;background:#d8b25a}#rabinputdebug .bar s{position:absolute;top:0;bottom:0;width:1px;background:#fff6;left:50%}'+
 '#rabinputdebug .btns span{display:inline-block;min-width:20px;text-align:center;margin:1px;padding:1px 2px;border-radius:3px;background:#333}#rabinputdebug .btns span.on{background:#e0b040;color:#000}'+
 '#rabinputdebug h4{margin:6px 0 2px;font:600 12px system-ui,sans-serif;color:#e8c878}#rabinputdebug .src{opacity:.75}';
function el(t,a,txt){const e=document.createElement(t);if(a)for(const k in a)e.setAttribute(k,a[k]);if(txt!=null)e.textContent=txt;return e;}
function open(o){o=o||{};full=!!o.full;if(!full)try{localStorage.setItem(ONKEY,'1');}catch(e){}if(box){box.classList.toggle('full',full);return;}
  if(!document.getElementById('rabinputdebug-css')){const s=el('style',{id:'rabinputdebug-css'});s.textContent=css;document.head.append(s);}
  box=el('div',{id:'rabinputdebug',role:'dialog','aria-label':'Input test'});if(full)box.classList.add('full');
  const hd=el('div',{class:'hd'});hd.append(el('b',null,'Input test'));
  const cp=el('button',{title:'Copy a text snapshot of every device, its raw values, the layout in use and what the game gets, to paste to us','data-k':'copy'},'Copy');cp.onclick=()=>copy(cp);
  const x=el('button',{title:'Close the input test','data-k':'close'},'Close');x.onclick=close;hd.append(cp);if(!full)hd.append(x);
  const bd=el('div',{class:'bd'});box.append(hd,bd);document.body.append(box);
  /* moved by its title bar; it never takes the game's clicks elsewhere */
  let drag=null;hd.addEventListener('pointerdown',e=>{if(e.target.tagName==='BUTTON'||full)return;const r=box.getBoundingClientRect();drag=[e.clientX-r.left,e.clientY-r.top];hd.setPointerCapture(e.pointerId);});
  hd.addEventListener('pointermove',e=>{if(!drag)return;box.style.left=Math.max(0,e.clientX-drag[0])+'px';box.style.top=Math.max(0,e.clientY-drag[1])+'px';box.style.right='auto';});
  hd.addEventListener('pointerup',()=>{drag=null;});
  draw(bd);
  /* the game held still while it is up, as under the Rabblings menu; not when the page opens it by itself */
  if(!full&&!o.auto&&root.RabMenu&&root.RabMenu.hold)root.RabMenu.hold('input',close);
  const RT=root.RabClock&&root.RabClock.real;if(RT){const tick=()=>{draw(bd);timer=RT.st(tick,100);};timer=RT.st(tick,100);}else timer=setInterval(()=>draw(bd),100);}
function close(){const was=!!box;if(box){box.remove();box=null;}if(root.RabClock)root.RabClock.real.ct(timer);else clearInterval(timer);try{localStorage.removeItem(ONKEY);}catch(e){}if(was&&root.RabMenu&&root.RabMenu.release)root.RabMenu.release('input');}
const isOn=()=>!!box;
function bar(v,lever){const b=el('div',{class:'bar'}),i=el('i');if(Math.abs(v)>1.05){i.style.width='0';}else if(lever){i.style.left='0';i.style.width=((v+1)/2*100)+'%';}else{i.style.left=(50+Math.min(0,v)*50)+'%';i.style.width=(Math.abs(v)*50)+'%';}b.append(i,el('s'));return b;}
function draw(bd){const S=root.RabSticks,L=pads(),off=root.__rabDevOff||[];bd.innerHTML='';
  bd.append(el('h4',null,'Devices ('+L.length+')'));if(!L.length)bd.append(el('div',null,'None. Press a button on the stick or pad.'));
  for(const p of L){const d=el('div',{class:'dev'+(off.includes(p.id)?' off':'')}),c=S&&S.cfg?S.cfg(p):null;
    const top=el('div',{class:'row'});top.append(el('b',{style:'flex:1;word-break:break-all'},'#'+p.index+' '+p.id));
    const ob=el('button',{'data-k':'off'+p.index,title:off.includes(p.id)?'Read this device again':'Stop the engine reading this device (in every game, until turned back on)'},off.includes(p.id)?'On':'Off');ob.onclick=()=>{setOff(p.id,!off.includes(p.id));};top.append(ob);d.append(top);
    d.append(el('div',{class:'src'},'layout: '+(p.mapping||'(none)')+(c?' · '+(c.kind==='gamepad'?'Gamepad':'Flight stick')+' · '+(c.own||c.preset)+(c.chosen?' (chosen)':' (auto)'):'')+(S&&S.leversOf&&S.leversOf(p)&&S.leversOf(p).size?' · levers '+[...S.leversOf(p)].join(','):'')));
    p.axes.forEach((v,i)=>{const r=el('div',{class:'row'});r.append(el('span',{style:'width:52px'},'axis '+i),bar(v,false),el('span',{style:'width:64px;text-align:right'},Math.abs(v)>1.05?f2(v)+' hat':f2(v)));d.append(r);});
    const bs=el('div',{class:'btns'});p.buttons.forEach((b,i)=>{bs.append(el('span',{class:b&&(b.pressed||b.value>.5)?'on':''},String(i+1)));});d.append(bs);
    if(S&&S.hatOf&&c&&c.hat){const h=S.hatOf(p);d.append(el('div',null,'hat: '+(h?h.name:'middle')));}
    bd.append(d);}
  bd.append(el('h4',null,'Keys held'),el('div',{class:'keys'},keys.size?[...keys].join(' '):'(none)'));
  if(S&&S.read){const J=S.read();bd.append(el('h4',null,'Stick setup gives'));
    for(const k of ['roll','pitch','yaw','throttle']){const v=J[k],r=el('div',{class:'row'});r.append(el('span',{style:'width:64px'},k),v==null?el('span',{style:'flex:1'},'(no lever)'):bar(k==='throttle'?v*2-1:v,k==='throttle'),el('span',{style:'width:44px;text-align:right'},v==null?'':f2(v)));bd.append(r);
      const src=(J.src&&J.src[k])||[];if(src.length)bd.append(el('div',{class:'src'},'  from '+src.join(' + ')));}
    bd.append(el('div',null,'throttle rate '+f2(J.thrRate||0)+' · fire '+(J.fire?'ON':'off')+' · look '+f2(J.look.x)+','+f2(J.look.y)+' · hat '+(J.hat?J.hat.name:'-')),
      el('div',{class:'src'},'held: '+(Object.keys(J.held||{}).join(' ')||'(none)')));}
  if(fin){bd.append(el('h4',null,'Game gets'+(finSrc?' ('+finSrc+')':'')));bd.append(el('div',{class:'fin'},Object.keys(fin).filter(k=>typeof fin[k]!=='object').map(k=>k+' '+(typeof fin[k]==='number'?f2(fin[k]):fin[k])).join(' · ')));
    if(fin.note)bd.append(el('div',{class:'src'},fin.note));}
  const now=performance.now(),A=acts.filter(a=>now-a.t<4000);if(A.length)bd.append(el('h4',null,'Actions'),el('div',null,A.map(a=>a.name).join(' · ')));}
function snapshot(){const S=root.RabSticks,L=pads(),out=['Rabblings input test '+new Date().toISOString(),'page: '+location.pathname,'browser: '+navigator.userAgent,''];
  for(const p of L){const c=S&&S.cfg?S.cfg(p):null;out.push('device #'+p.index+' '+p.id+' mapping='+(p.mapping||'none')+((root.__rabDevOff||[]).includes(p.id)?' OFF':''));
    out.push('  axes: '+p.axes.map((v,i)=>i+'='+(+v).toFixed(3)).join(' '));out.push('  buttons pressed: '+(p.buttons.map((b,i)=>b&&b.pressed?i+1:0).filter(Boolean).join(' ')||'none'));
    if(c)out.push('  layout: '+JSON.stringify({kind:c.kind,preset:c.preset,own:c.own,chosen:c.chosen,axes:c.axes,hat:c.hat,btn:c.btn,dead:c.dead,curve:c.curve,levers:c.levers}));}
  if(S&&S.read){const J=S.read();out.push('','stick setup gives: '+JSON.stringify({roll:J.roll,pitch:J.pitch,yaw:J.yaw,throttle:J.throttle,thrRate:J.thrRate,fire:J.fire,look:J.look,hat:J.hat&&J.hat.name,held:J.held,src:J.src}));}
  if(fin)out.push('game gets'+(finSrc?' ('+finSrc+')':'')+': '+JSON.stringify(fin));out.push('keys held: '+([...keys].join(' ')||'none'));return out.join('\n');}
function copy(btn){const t=snapshot(),done=()=>{if(btn){btn.textContent='Copied';setTimeout(()=>{btn.textContent='Copy';},1500);}};root.__rabLastSnapshot=t;
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(done,()=>fallback(t,done));else fallback(t,done);}
function fallback(t,done){const a=el('textarea');a.value=t;a.style.cssText='position:fixed;left:0;top:0;width:90vw;height:40vh;z-index:99999';document.body.append(a);a.select();let ok=false;try{ok=document.execCommand('copy');}catch(e){}if(ok){a.remove();done();}else{a.title='Copy this text';setTimeout(()=>a.remove(),20000);}}
root.RabInputDebug={open,close,isOn,final,action,snapshot,setOff,offList};
const want=/[?&]debug=input\b/.test(location.search)||(()=>{try{return localStorage.getItem(ONKEY)==='1';}catch(e){return false;}})();
if(want){const go=()=>open({auto:true});if(document.body)go();else addEventListener('DOMContentLoaded',go);}
})(window);
