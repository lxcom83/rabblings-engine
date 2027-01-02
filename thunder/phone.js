/* Thunderscape: the phone and tablet layout (ours). The game's view keeps the top (held upright) or the middle (on its side); the party, the
   buttons, a walking pad and a small map sit round it as large things to press, from the same painted art as the full screen.
   TSPhone.room() -> null, or where the view goes; tmain.js asks in fit(). TSPhone.sync(facing) after every screen drawing.
   It uses tmain.js's own functions (hudButton, cPick, openSheet and so on), so a press does just what the button on the screen does. */
(function(root){
'use strict';
const me=document.currentScript&&document.currentScript.src,UI=me?me.replace(/thunder\/phone\.js.*$/,'ui/skins/'):'../ui/skins/',pic=n=>'url("'+UI+n+'.webp")';
const coarse=()=>!!(root.matchMedia&&root.matchMedia('(pointer:coarse)').matches);
const wanted=()=>{const v=SET.get('phone','auto');return v==='on'||v!=='off'&&coarse();};
const ACTS=[['use','Use'],['bag','Bag'],['spell','Spell'],['missile','Shoot'],['crouch','Crouch'],['run','Run'],['map','Map'],['journal','Journal'],['disk','Save'],['options','Options']],IMG={disk:'save'};
/* the orders' names, short enough for under a button (combat.yaml's ids; its own words are read out to a screen reader) */
const ORDER={attack:'Attack',defend:'Defend',stealth:'Stealth',missile:'Shoot',spell:'Spell',inventory:'Items',talk:'Talk',repeat:'Repeat',back:'Back',standard:'Standard',berserk:'Berserk',vitals:'Vitals',feint:'Feint',mighty_blow:'Mighty',shield_bash:'Bash',kick:'Kick',close_combat:'Close',defensive:'Careful',stop_thrust:'Thrust',dodge:'Dodge',flee:'Flee',ready:'Ready',hide:'Hide',backstab:'Backstab',shoot:'Shoot',missile_vitals:'Vitals',aim:'Aim',confuse:'Confuse',parlay:'Parlay',bribe:'Bribe'};
const PAD=[['ArrowLeft','turnl','Turn left'],['KeyW','fwd','Walk'],['ArrowRight','turnr','Turn right'],['KeyA','left','Step left'],['KeyS','bk','Step back'],['KeyD','right','Step right']];
const ARROW={fwd:'M12 4 20 14H15V20H9V14H4Z',bk:'M12 20 4 10H9V4H15V10H20Z',left:'M4 12 14 4V9H20V15H14V20Z',right:'M20 12 10 20V15H4V9H10V4Z',turnl:'M9 3 2 9 9 15V11H13A3 3 0 0 1 13 17H8V21H13A7 7 0 0 0 13 7H9Z',turnr:'M15 3 22 9 15 15V11H11A3 3 0 0 0 11 17H16V21H11A7 7 0 0 1 11 7H15Z'};
const CSS=`#phone{position:fixed;inset:0;z-index:5;pointer-events:none;font-family:Georgia,serif;color:#d8c29a;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
#phone[hidden]{display:none}#phone>*{position:absolute;box-sizing:border-box}#phone button{font:inherit;color:inherit;margin:0;padding:0;border:0;background:none;touch-action:none;pointer-events:auto;-webkit-tap-highlight-color:transparent}
#phone .back{background:linear-gradient(rgba(30,18,22,.25),rgba(0,0,0,.45)),${pic('gargoyle/slate')} 50% 0/cover}
#phone .beam{background:${pic('gargoyle/top')} 0 50%/auto 128%;box-shadow:0 2px 5px #000}#phone .sill{background:${pic('gargoyle/bottom')} 0 50%/auto 100%}
#phone .garg{pointer-events:none}
#phone .set{display:grid;justify-content:center;align-content:center;gap:var(--g)}
#phone .tile{display:flex;flex-direction:column;align-items:center;width:var(--c)}#phone .tile i{display:block;width:var(--b);height:var(--b);background-size:100% 100%;border-radius:calc(var(--b)*.08)}
#phone .tile span{font-size:var(--f);line-height:1.15;white-space:nowrap;text-shadow:0 1px 1px #000}
#phone .tile.off{opacity:.35}#phone .tile.on i{box-shadow:0 0 0 2px #ffce5a,0 0 9px #ffce5a}#phone .press i,#phone .press.key{transform:translateY(2px);filter:brightness(1.25)}
#phone .key{width:var(--k);height:var(--k);background:${pic('bone/button')} 0 0/100% 100%!important}#phone .key svg{width:56%;height:56%;margin:22%;fill:#3b2a20;display:block}
#phone .who{position:relative;width:var(--p);height:calc(var(--p)*1.16)}#phone .who i{position:absolute;left:0;top:0;width:var(--p);height:var(--p);background:${pic('bone/button')} 0 0/100% 100%}#phone .who.on i{background-image:${pic('bone/button-hi')}}#phone .who.none i{background-image:${pic('bone/button-off')}}
#phone .who canvas{position:absolute;left:13%;top:11.2%;width:74%;height:63.8%;image-rendering:pixelated}#phone .who.dead canvas{filter:grayscale(1) brightness(.45)}
#phone .who b{position:absolute;left:6%;right:6%;bottom:0;height:11%;background:#0c0a10;border:1px solid #55433f;border-radius:3px;overflow:hidden;box-sizing:border-box}#phone .who u{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(#8fe2ff,#2c8fc4)}#phone .who.hurt u{background:linear-gradient(#ff9a80,#c03020)}
#phone .who em{position:absolute;left:0;right:0;top:25%;text-align:center;font:bold calc(var(--p)*.34) Georgia,serif;color:#fff;text-shadow:0 0 5px #c00,0 0 3px #c00,0 1px 2px #000}
#phone .sheet{z-index:3;pointer-events:auto;background:rgba(22,15,18,.97);border:2px solid #5d4340;border-radius:6px;display:flex;flex-direction:column;gap:6px;padding:8px;overflow:hidden}#phone .sheet[hidden]{display:none}
#phone .sheet .list{overflow:auto;touch-action:pan-y;display:grid;gap:5px;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));align-content:start;flex:1}
#phone .sheet button{min-height:44px;padding:6px 10px;font-size:16px;line-height:1.2;border:1px solid #6b504a;border-radius:5px;background:linear-gradient(#43322f,#2a1e1f);touch-action:manipulation}#phone .sheet button.on{border-color:#ffce5a;color:#ffe3a0;background:linear-gradient(#6a3026,#3c1a17)}#phone .sheet .row{display:flex;gap:6px;align-items:center;justify-content:center}#phone .sheet .row>*{flex:1;text-align:center}
#phone canvas.map{pointer-events:auto;touch-action:none}
body.phone #touch,body.phone #hudmap{display:none!important}`;
let R=null,E=null,sig='',sheetSig='',mapS='',compS='';
const el=(t,c,p)=>{const e=document.createElement(t);if(c)e.className=c;(p||E.root).appendChild(e);return e;};
function build(){const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);E={root:document.createElement('div')};E.root.id='phone';E.root.hidden=true;document.body.appendChild(E.root);
  for(const n of ['under','lside','rside'])E[n]=el('div','back');E.beam=el('div','beam');E.sill=el('div','sill');
  E.gl=el('img','garg');E.gr=el('img','garg');E.gl.alt=E.gr.alt='';E.gl.src=UI+'gargoyle/corner-tl.webp';E.gr.src=UI+'gargoyle/corner-tr.webp';
  E.comp=el('canvas');E.party=el('div','set');E.acts=el('div','set');E.pad=el('div','set');E.map=el('canvas','map');E.sheet=el('div','sheet');E.sheet.hidden=true;
  E.map.setAttribute('aria-label','Map');E.map.addEventListener('pointerdown',e=>{e.preventDefault();if(canPause())openMap();});
  for(const [code,cls,name] of PAD){const b=el('button','key',E.pad);b.type='button';b.setAttribute('aria-label',name);b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+ARROW[cls]+'"/></svg>';hold(b,code);}
  addEventListener('blur',letGo);document.addEventListener('visibilitychange',letGo);E.root.addEventListener('contextmenu',e=>e.preventDefault());}
/* a walking button: held down while any finger is on it */
const held=new Set();
function letGo(){for(const c of held)keys[c]=false;held.clear();if(E)for(const b of E.pad.querySelectorAll('.press'))b.classList.remove('press');}
function hold(b,code){b.addEventListener('pointerdown',e=>{e.preventDefault();audio();try{b.setPointerCapture(e.pointerId);}catch(x){}if(busy&&hudState.onText)return;keys[code]=true;held.add(code);b.classList.add('press');});
  const up=()=>{if(held.delete(code))keys[code]=false;b.classList.remove('press');};for(const n of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(n,up);}
/* a press: fn on lifting the finger; long (if given) when it is held for half a second */
let touched=0;   /* when a finger went down on a button: the buttons are not made anew under it */
function press(b,fn,long){let t=0,live=false;b.addEventListener('pointerdown',e=>{e.preventDefault();audio();live=true;touched=performance.now();try{b.setPointerCapture(e.pointerId);}catch(x){}b.classList.add('press');if(long)t=setTimeout(()=>{if(live&&b.isConnected){live=false;touched=0;b.classList.remove('press');long();}},500);});
  const end=go=>e=>{clearTimeout(t);touched=0;b.classList.remove('press');if(live&&go){const r=b.getBoundingClientRect();if(e.clientX>r.left-12&&e.clientX<r.right+12&&e.clientY>r.top-12&&e.clientY<r.bottom+12)fn();}live=false;};b.addEventListener('pointerup',end(true));b.addEventListener('pointercancel',end(false));}
const box=(e,x,y,w,h)=>Object.assign(e.style,{left:Math.round(x)+'px',top:Math.round(y)+'px',width:Math.round(w)+'px',height:Math.round(h)+'px'});
const vars=(e,o)=>{for(const k in o)e.style.setProperty('--'+k,Math.round(o[k]*10)/10+'px');};
/* where everything goes: v = [x, y, w, h] the view as seen; the picture under it is 200 lines high and the view shows the first 168, the bar's place being ours */
function plan(){const W=innerWidth,H=innerHeight,tall=H>W*1.05;
  if(tall){const bar=Math.round(Math.min(W*.1,H*.055)),vw=W,full=Math.min(W*.75,(H-bar)*.5*200/168),vh=Math.round(full*.84);return {tall,W,H,bar,v:[0,bar,vw,vh],full};}
  const col=Math.max(128,Math.min(210,W*.19)),bar=Math.round(H*.075),full=Math.min((H*.8-bar)*200/168,(W-2*col)*.75),vh=Math.round(full*.84);return {tall,W,H,bar,col,v:[Math.round(col),bar,W-2*Math.round(col),vh],full};}
function room(){const on=!!(wanted()&&HUD&&$('front').hidden);document.body.classList.toggle('phone',on);if(!on){R=null;if(E)E.root.hidden=true;letGo();return null;}
  if(!E){build();if(root.TSSpells)TSSpells.load();}const typing=document.activeElement&&/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName);if(!R||!typing)R=plan();   /* the phone's keyboard coming up must not turn the layout over */
  sig=sheetSig=mapS=compS='';R.screen=!!hudState.screen;
  if(hudState.screen){const k=Math.min(R.W/4,R.H/3),w=Math.floor(k*4),h=Math.floor(k*3);return {x:(R.W-w)>>1,y:R.tall?Math.round((R.H-h)*.3):(R.H-h)>>1,w,h,units:320,seen:200,screen:true};}
  place();const [x,y,w,h]=R.v;return {x,y,w,h:Math.round(R.full),units:Math.max(320,Math.round(240*w/R.full/2)*2),seen:168};}
function place(){const {W,H,bar,v:[x,y,w,h],tall}=R,b=y+h,sill=Math.round(Math.min(w*.05,26)),g=Math.min(w*.3,h*.62),gh=g*242/476,t=g/476;
  box(E.beam,x,0,w,bar);box(E.sill,x,b-sill*.35,w,sill);box(E.gl,x-10*t,Math.max(0,bar-64*t),g,gh);box(E.gr,x+w-g+10*t,Math.max(0,bar-64*t),g,gh);
  box(E.under,x,b,w,H-b);E.lside.hidden=E.rside.hidden=tall;const dpr=Math.min(3,devicePixelRatio||1),cw=Math.min(w*.56,bar*5.4),ch=cw*237/880;box(E.comp,x+(w-cw)/2,Math.max(-ch*.14,(bar-ch)/2),cw,ch);E.comp.width=cw*dpr;E.comp.height=ch*dpr;
  const top=b+sill*.65;let map;
  if(tall){const A=H-top,u=Math.min(W/390,A/392),e=Math.min(26*u,(A-392*u)/4);vars(E.party,{p:Math.min((W-28)/6.15,58*u),g:4*u});E.party.style.gridTemplateColumns='repeat(6,auto)';box(E.party,0,top+2*u+e*.6,W,70*u);
    const c=Math.min((W-16)/5,74*u*Math.min(1.3,W/390/u));vars(E.acts,{c,b:46*u,f:Math.max(10,12*u),g:5*u});E.acts.style.gridTemplateColumns='repeat(5,auto)';E.acts.style.columnGap='0px';box(E.acts,0,top+76*u+e*1.6,W,132*u);
    const y2=top+212*u+e*2.4,k=Math.min(66*u,(W*.56)/3);vars(E.pad,{k,g:4*u,c:k,b:k*.82,f:Math.max(10,12*u)});E.pad.style.gridTemplateColumns='repeat(3,auto)';box(E.pad,6*u,y2,3*k+10*u,H-y2-6*u);map=Math.min(W-3*k-34*u,H-y2-10*u);box(E.map,W-map-10*u,y2+(H-y2-6*u-map)/2,map,map);}
  else{const cw2=x;box(E.lside,0,0,x,H);box(E.rside,x+w,0,W-x-w,H);const k=Math.min((cw2-14)/3,H*.17),ph=Math.min((H-top-4)/1.16,(w-30)/6.1);vars(E.party,{p:ph,g:4});E.party.style.gridTemplateColumns='repeat(6,auto)';box(E.party,x,top,w,H-top);
    vars(E.pad,{k,g:3,c:k,b:k*.84,f:10.5});E.pad.style.gridTemplateColumns='repeat(3,auto)';box(E.pad,2,H-2*k-12,cw2-4,2*k+8);map=Math.min(cw2-12,H-2*k-22);box(E.map,(cw2-map)/2,5,map,map);
    const ab=Math.min((cw2-14)/3,(H-46)/4-15);vars(E.acts,{c:(cw2-8)/3,b:ab,f:10.5,g:3});E.acts.style.gridTemplateColumns='repeat(3,auto)';E.acts.style.columnGap='0px';box(E.acts,x+w+2,42,cw2-4,H-44);}
  E.map.width=E.map.height=Math.round(map*dpr);E.mapZ=map;E.dpr=dpr;}
function canvasOf(shape){const c=document.createElement('canvas');c.width=shape.w;c.height=shape.h;const g=c.getContext('2d'),d=g.createImageData(shape.w,shape.h),p=hudS.pal;for(let i=0;i<shape.w*shape.h;i++){const v=shape.px[i];d.data.set([p[v*3],p[v*3+1],p[v*3+2],255],i*4);}g.putImageData(d,0,0);return c;}
function tile(par,img,label,o){const b=el('button','tile'+(o.off?' off':'')+(o.on?' on':''),par);b.type='button';b.setAttribute('aria-label',o.tip||label);const i=el('i','',b);if(typeof img==='string')i.style.backgroundImage=pic('bone/'+img);else i.style.backgroundImage='url('+img.toDataURL()+')',i.style.imageRendering='pixelated';el('span','',b).textContent=label;if(!o.off)press(b,o.fn,o.long);return b;}
function panel(){const C=hudState.combat,F=!!C,pick=F&&!C.resolving,who=pick&&fight?fight.who:F?-1:hudState.active|0,now=performance.now(),sl=party.map(m=>m.splatUntil>now&&m.splat!=null?m.splat:'');
  const s=JSON.stringify([F,pick,who,party.map((m,i)=>[m.portrait,m.hp,m.max,sl[i]]),hudState.on,pick?C.icons.map(i=>i&&[i.icon,!!i.ok]):0,canPause()]);if(s===sig||touched&&performance.now()-touched<1500)return;touched=0;sig=s;
  E.party.textContent='';for(let i=0;i<6;i++){const m=party[i],b=el('button','who'+(m?'':' none')+(m&&who===i?' on':'')+(m&&m.hp<=0?' dead':'')+(m&&m.hp<m.max*.3?' hurt':''),E.party);b.type='button';el('i','',b);if(!m)continue;b.setAttribute('aria-label',m.name||'');
    if(HUD.small[m.portrait])b.appendChild(canvasOf(HUD.small[m.portrait]));const u=el('u','',el('b','',b));u.style.width=100*Math.max(0,Math.min(1,m.max?m.hp/m.max:0))+'%';if(sl[i]!=='')el('em','',b).textContent=sl[i];
    press(b,()=>{if(busy||fight)return;if((hudState.active|0)===i)openSheet(i);else hudState.active=i;},()=>{if(!busy&&!fight)openSheet(i);});}
  E.acts.textContent='';
  if(F)(pick?C.icons:[]).forEach((ic,i)=>{if(ic)tile(E.acts,(root.TSPainted&&TSPainted.COMBAT[ic.icon])||(HUD.CB[ic.icon]?canvasOf(HUD.CB[ic.icon]):'button'),ORDER[ic.id]||'',{tip:ic.tip||ORDER[ic.id],off:!ic.ok,fn:()=>cPick(i)});});
  else for(const [id,label] of ACTS)tile(E.acts,IMG[id]||id,label,{on:hudState.on[id],fn:()=>hudButton(id)});
  for(const t of E.pad.querySelectorAll('.tile'))t.remove();for(const k of E.pad.querySelectorAll('.key'))k.hidden=F,k.style.display=F?'none':'';
  if(F)for(const id of ['map','journal','options'])tile(E.pad,id,ACTS.find(a=>a[0]===id)[1],{off:!canPause(),fn:()=>hudButton(id)});}
function shape(low){const [x,y,w,h]=R.v,S=E.sheet.style;if(low&&!R.tall)Object.assign(S,{left:x+6+'px',width:w-12+'px',top:'auto',bottom:'4px',height:'auto',maxHeight:'40%'});
  else Object.assign(S,{bottom:'auto',maxHeight:'',height:'auto'}),box(E.sheet,R.tall?4:x+6,R.tall?y+h+Math.min(w*.05,26)*.65:y+4,R.tall?w-8:w-12,R.tall?R.H-y-h-Math.min(w*.05,26)*.65-4:R.H-y-8);}
/* answers, spells and "go on" as large buttons: they press the same spots on the game's own screen */
function sheet(){const p=hudState.spell,T=!p&&hudState.onText&&!hudState.entry,words=T&&hudState.text?hudState.text.flatMap(l=>typeof l==='string'?[]:l.filter(x=>x.n)):[];
  const s=p?'s'+[p.names.length,p.sel,p.power,p.cost,p.mana]:words.length?'w'+JSON.stringify(words.map(w=>[w.n,w.s])):'';if(s===sheetSig)return;const was=sheetSig;sheetSig=s;const S=E.sheet;if(!s){S.hidden=true;S.textContent='';return;}
  const keep=p&&was[0]==='s'&&S.querySelector('.list')?S.querySelector('.list').scrollTop:0,but=(par,t,fn,on)=>{const b=el('button',on?'on':'',par);b.type='button';b.textContent=t;b.onclick=fn;return b;};S.hidden=false;S.textContent='';
  const L=el('div','list',S);
  if(!p){for(const w of words)but(L,w.s.trim(),()=>{const q=(HUD.words||[]).find(x=>x.n===w.n);if(q&&hudState.onText)hudState.onText((q.x0+q.x1)>>1,(q.y0+q.y1)>>1);});
    shape(true);return;}
  shape(false);
  const B=RULES.combat.spell_panel,rows=B.list_rows||9,st=B.list_step||7,at=(x,y)=>{if(hudState.onSpell)hudState.onSpell(x,y);},mid=a=>at((a[0]+a[2])>>1,(a[1]+a[3])>>1);
  p.names.forEach((n,i)=>but(L,n,()=>{p.top=Math.max(0,Math.min(Math.max(0,p.names.length-rows),i));at(B.list_at[0]+4,B.list_at[1]+(i-p.top)*st+2);},i===p.sel));L.scrollTop=keep;
  const r=el('div','row',S);but(r,'−',()=>mid(B.lower)).setAttribute('aria-label','Less power');el('span','',r).textContent='Power '+p.power+' · '+p.cost+' of '+p.mana+' mana';but(r,'+',()=>mid(B.raise)).setAttribute('aria-label','More power');
  const q=el('div','row',S);but(q,'Cast',()=>at(B.cast[0]+4,B.cast[1]+4));but(q,'Cancel',()=>at(B.exit[0]+4,B.exit[1]+4));}
function map(){const z=E.mapZ,S=seen[mapNo]||new Set(),s=[z,mapNo,S.size,Math.round(P.x*12),Math.round(P.y*12),Math.round(P.yaw*30),doorObjs.length,worldN].join();if(s===mapS||!M||!root.TSPainted)return;mapS=s;const g=E.map.getContext('2d');g.setTransform(E.dpr,0,0,E.dpr,0,0);
  TSPainted.map(g,z,z*.05,{...mapWalls(),seen:S,x:P.x,y:P.y,yaw:P.yaw,span:13,col:{floor:'#5b4b40',wall:'#d8c29a',door:'#9c3a22',party:'#ffd257'}});const i=beam();if(!i){mapS='';return;}
  const t=z*.085;for(let r=0;r<4;r++){g.save();g.translate(z/2,z/2);g.rotate(r*Math.PI/2);g.translate(-z/2,-z/2);g.beginPath();g.rect(0,0,z,t);g.clip();const w=i.width*t/i.height;for(let x=0;x<z;x+=w)g.drawImage(i,x,0,w+1,t);g.restore();}}
const art={};const load=n=>{let i=art[n];if(!i){i=art[n]=new Image();i.src=UI+n+'.webp';}return i.complete&&i.naturalWidth?i:null;},beam=()=>load('gargoyle/top');
function compass(a){const i=load('gargoyle/compass'),c=E.comp,s=[c.width,Math.round(a*2),!!i].join();if(!i||s===compS&&c.dataset.w===String(c.width))return;compS=s;c.dataset.w=c.width;const g=c.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,c.width,c.height);TSPainted.compass(g,i,0,0,c.width,a);}
function sync(a){if(!R&&wanted()&&HUD&&$('front').hidden)fit();   /* a sheet or a film is over: the window may have changed under it */
  if(!R||!E)return;const sc=!!hudState.screen,off=!HUD||!$('front').hidden;if(sc!==R.screen){letGo();fit();}E.root.hidden=sc||off;if(sc||off)return;if(busy&&held.size&&hudState.onText)letGo();panel();sheet();map();compass(a);}
root.TSPhone={room,sync,get view(){return R?R.v:[0,0,innerWidth,innerHeight];},face(i){const b=E&&E.party.children[i];if(!b)return null;const r=b.getBoundingClientRect();return [r.left+r.width/2,r.top+r.width/2,r.width];},get on(){return !!R;}};
})(window);
