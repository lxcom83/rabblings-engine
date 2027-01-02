/* Underworld: the painted bars for a wide screen (full-screen view only, after the owner's two concept pictures, 2 Jan 2027): six verbs down
   the left, the compass on top, the flasks bottom left, the message scroll with the movement dial in the middle, spells and things bottom
   right, and the other pages on the right edge. Our own code, drawn with the shared bronze skin (ui/skins/bronze/wide).
   UWWide.create({game, view, running, show, panel, icon, key(code, down), msg, count, plain, use(o), cast(spell), spells(), menu, store}) ->
   {on, verb, fit(), frame(), digit(n), setOn(v)} */
(function(root){
'use strict';
const el=(t,o,...k)=>{const e=document.createElement(t);Object.assign(e,o||{});for(const c of k)e.append(c);return e;};
const VERBS=[['options','Menu (Esc)'],['talk','Talk'],['grab','Pick up'],['look','Look'],['attack','Fight'],['use','Use']],SLOTS=5;
const me=document.currentScript&&document.currentScript.src,base=me?me.replace(/underworld\/wide\.js.*$/,'ui/skins/bronze/'):'../ui/skins/bronze/',pic=n=>'url("'+base+n+'.webp")';
const CSS=`
#wide{position:absolute;inset:0;pointer-events:none;display:none;--u:1px;font-family:Georgia,"Times New Roman",serif}
body.uwwide #wide{display:block}body.uwwide #bars,body.uwwide #compass,body.uwwide #tools,body.uwwide #touch{display:none!important}
#wide button{pointer-events:auto;border:0;padding:0;margin:0;min-height:0;background:none;color:#f3e2b8;cursor:pointer;border-radius:calc(7*var(--u))}
#wide .tile{width:calc(70*var(--u));height:calc(59*var(--u));background-size:100% 100%;box-shadow:0 calc(2*var(--u)) calc(7*var(--u)) rgba(0,0,0,.6);filter:brightness(.92)}
#wide .tile:hover{filter:brightness(1.25)}#wide .tile:active{transform:translateY(1px)}#wide .tile.on{outline:calc(2*var(--u)) solid #ffcf66;box-shadow:0 0 calc(14*var(--u)) rgba(255,180,60,.75);filter:brightness(1.2)}
#wide .verbs{position:absolute;left:max(calc(10*var(--u)),env(safe-area-inset-left));top:calc(50% - 60*var(--u));transform:translateY(-50%);display:grid;gap:calc(6*var(--u))}
#wide .pages{position:absolute;right:max(calc(10*var(--u)),env(safe-area-inset-right));top:calc(50% - 60*var(--u));transform:translateY(-50%);display:grid;gap:calc(6*var(--u))}
#wide .dialbar{position:absolute;left:50%;top:0;transform:translateX(-50%);width:calc(350*var(--u));height:calc(62*var(--u));background:${pic('panels/compass-ruler-blank')} center/100% 100%}
#wide .dialbar canvas{position:absolute;left:5%;top:27%;width:90%;height:46%}
#wide .vit{position:absolute;left:0;bottom:0;width:calc(250*var(--u));height:calc(147*var(--u))}
#wide .vit i{position:absolute;inset:0;background:${pic('wide/vitals')} 0 0/100% 100%}#wide .vit i.e{background-image:${pic('wide/vitals-empty')}}
#wide .vit b{position:absolute;bottom:2.6%;height:10.5%;width:25%;display:flex;align-items:center;justify-content:center;font:700 calc(13.5*var(--u))/1 Georgia,serif;color:#f6e6c8;text-shadow:0 1px 2px #000;white-space:nowrap}#wide .vit b.h{left:16.8%}#wide .vit b.m{left:58%}#wide .vit.sick i.h{filter:hue-rotate(95deg)}
#wide .scr{position:absolute;left:50%;bottom:0;transform:translateX(-50%);width:calc(600*var(--u));height:calc(96*var(--u));background:${pic('wide/scroll')} 0 0/100% 100%;filter:drop-shadow(0 2px 6px rgba(0,0,0,.6))}
#wide .dial{position:absolute;left:50%;bottom:calc(92*var(--u));transform:translateX(-50%);width:calc(112*var(--u));height:calc(112*var(--u));background:${pic('touch/turn-pad')} 0 0/100% 100%;opacity:.88;border-radius:50%}#wide .dial:hover{opacity:1}
#wide .dial button{position:absolute;border-radius:calc(10*var(--u))}#wide .dial button:hover{background:rgba(255,210,110,.25)}#wide .dial button:active{background:rgba(255,210,110,.45)}
#wide .dragon{position:absolute;bottom:calc(88*var(--u));width:calc(118*var(--u));height:calc(106*var(--u));background-size:100% 100%;filter:drop-shadow(0 2px 5px rgba(0,0,0,.6))}#wide .dragon.l{left:calc(50% - 162*var(--u));background-image:${pic('wide/dragon-left')}}#wide .dragon.r{left:calc(50% + 44*var(--u));background-image:${pic('wide/dragon-right')}}
#wide .tab{position:absolute;right:0;top:calc(50% - 222*var(--u));width:calc(176*var(--u));height:calc(58*var(--u));background:${pic('wide/tab')} 0 0/100% 100%;font:700 calc(16*var(--u))/1 Georgia,serif;text-shadow:0 1px 2px #000;padding:0 calc(20*var(--u)) 0 calc(44*var(--u))!important}#wide .tab:hover{background-image:${pic('wide/tab-hi')}}
#wide .stone{display:none}body.uwstone #wide .stone{display:block}#wide .stone i{position:absolute;filter:brightness(.74)}
#wide .stone .t{left:0;right:0;top:0;height:calc(40*var(--u));background:${pic('wide/stone-top')} 50% 0/auto 100%}#wide .stone .b{left:0;right:0;bottom:0;height:calc(104*var(--u));background:${pic('wide/stone-bottom')} 50% 0/auto 100%}
#wide .stone .l,#wide .stone .r{top:0;bottom:0;width:calc(92*var(--u));background:${pic('wide/stone-side')} 0 50%/100% auto;right:0}#wide .stone .l{right:auto;left:0;transform:scaleX(-1)}#wide .stone .c{width:calc(100*var(--u));height:calc(60*var(--u));background:${pic('wide/stone-block')} 0 0/100% 100%;top:0}#wide .stone .c.b2{top:auto;bottom:0;height:calc(112*var(--u))}
body.uwstone #wide .dialbar{top:calc(-4*var(--u))}
#wide .belts{position:absolute;right:max(calc(10*var(--u)),env(safe-area-inset-right));bottom:calc(8*var(--u));display:grid;gap:calc(5*var(--u))}
#wide .belt{display:flex;gap:calc(4*var(--u));padding:calc(6*var(--u));border:calc(1.5*var(--u)) solid #8a6a3a;border-radius:calc(8*var(--u));background:rgba(22,20,20,.86)}
#wide .belt button{position:relative;width:calc(50*var(--u));height:calc(50*var(--u));background:${pic('turn/slot')} 0 0/100% 100%;display:flex;align-items:center;justify-content:center}#wide .belt button:hover{background-image:${pic('turn/slot-gold')}}#wide .belt button.no{opacity:.45}
#wide .belt canvas,#wide .belt img{width:66%;height:66%;object-fit:contain;image-rendering:pixelated}#wide .belt em{position:absolute;left:12%;top:8%;font:700 calc(11*var(--u))/1 Georgia,serif;color:#ffe2a0;text-shadow:0 1px 2px #000,0 0 3px #000}#wide .belt s{position:absolute;right:11%;bottom:8%;font:700 calc(11*var(--u))/1 Georgia,serif;color:#fff;text-decoration:none;text-shadow:0 1px 2px #000,0 0 3px #000}
#wide .belt .rn{font:700 calc(13*var(--u))/1 Georgia,serif;color:#bfe3ff;text-shadow:0 0 6px #3a8cff}
body.uwwide #log{bottom:calc(11*var(--u,1px));width:calc(524*var(--u,1px));max-height:calc(74*var(--u,1px));font:600 calc(15.5*var(--u,1px))/1.28 Georgia,"Times New Roman",serif;text-align:left;z-index:2}body.uwwide #log>div{color:#3a2410!important;text-shadow:none!important;opacity:1!important;background:none!important;padding:0!important;margin:0!important}body.uwwide #log>div:not(:nth-last-child(-n+3)){display:none}body.uwwide #log>div.cut{visibility:hidden}
body.uwwide #held{bottom:calc(214*var(--u,1px))}body.uwwide #buffs2{display:flex}
#buffs2{position:absolute;left:calc(8*var(--u));bottom:calc(152*var(--u));display:flex;gap:5px;flex-wrap:wrap;max-width:calc(260*var(--u))}#wide #buffs2 button{font:600 calc(11*var(--u))/1.2 Georgia,serif;padding:calc(3*var(--u)) calc(8*var(--u));background:rgba(22,20,20,.86);border:1px solid #8a6a3a}`;
function create(c){
  const hud=document.getElementById('hud');if(!hud)return null;document.head.append(el('style',{textContent:CSS}));const B=el('div',{id:'wide'}),api={on:false,verb:null};
  const tile=(n,t,f)=>{const b=el('button',{type:'button',className:'tile',title:t,onclick:e=>{e.stopPropagation();b.blur();f(b);}});b.setAttribute('aria-label',t);b.style.backgroundImage=pic('wide/verb-'+n);return b;};
  /* the verbs: one stays lit and is what a click on the view then does; pressed again it goes out, and a click does what fits the thing */
  const vs=VERBS.map(([n,t])=>tile(n,t,b=>{if(n==='options')return c.show('menu');api.verb=api.verb===n?null:n;vs.forEach((q,i)=>q.classList.toggle('on',VERBS[i][0]===api.verb));}));
  const inv=el('button',{type:'button',className:'tab',title:'Bag (I)',textContent:'Bag',onclick:e=>{e.stopPropagation();inv.blur();c.show('bag');}});
  {const i=n=>el('i',{className:n}),c1=i('c'),c2=i('c'),c3=i('c b2'),c4=i('c b2');c1.style.left=c3.style.left=c2.style.right=c4.style.right=0;B.append(el('div',{className:'stone'},i('l'),i('r'),i('t'),i('b'),c1,c2,c3,c4));}
  B.append(el('div',{className:'verbs'},...vs),inv,el('div',{className:'pages'},tile('person','Character (C)',()=>c.show('char')),tile('book','Magic (R)',()=>c.show('magic')),tile('map','Map (M)',()=>c.show('map'))));
  const strip=el('canvas',{width:630,height:57});B.append(el('div',{className:'dialbar'},strip));
  const eH=el('i',{className:'h'}),eM=el('i',{className:'m'}),tH=el('b',{className:'h'}),tM=el('b',{className:'m'}),vit=el('div',{className:'vit'},el('i',{className:'e'}),eH,eM,tH,tM);B.append(vit,el('div',{id:'buffs2'}));
  B.append(el('div',{className:'scr'}));
  /* the dial: hold to walk or turn, as the keys do */
  const D=el('div',{className:'dial'});for(const [k,t,x,y,w,h] of [['KeyW','Forward',33,1,34,32],['KeyS','Back',33,67,34,32],['ArrowLeft','Turn left',1,33,32,34],['ArrowRight','Turn right',67,33,32,34],['KeyE','Use',35,35,30,30]]){const b=el('button',{type:'button',title:t});b.setAttribute('aria-label',t);Object.assign(b.style,{left:x+'%',top:y+'%',width:w+'%',height:h+'%'});
    const up=()=>{if(b._d){b._d=false;c.key(k,false);}};b.onpointerdown=e=>{e.preventDefault();e.stopPropagation();b._d=true;try{b.setPointerCapture(e.pointerId);}catch(x){}c.key(k,true);};b.onpointerup=b.onpointercancel=b.onlostpointercapture=up;b.oncontextmenu=e=>e.preventDefault();D.append(b);}B.append(el('div',{className:'dragon l'}),el('div',{className:'dragon r'}),D);
  const sp=el('div',{className:'belt'}),it=el('div',{className:'belt'}),belts=el('div',{className:'belts'},sp,it);B.append(belts);hud.prepend(B);
  /* the two belts: what the player put there (kept by kind of thing), or else the first things that fit */
  let kept=c.store.get('belt');kept=kept&&typeof kept==='object'?kept:{};const list=g=>kept[g]||(kept[g]={i:[],s:[]});
  api.pin=(g,o)=>{const l=list(g).i,k=l.indexOf(o.id);if(k>=0)l[k]=null;else{let n=l.findIndex(x=>x==null);if(n<0)n=l.length<SLOTS?l.length:SLOTS-1;l[n]=o.id;}c.store.set('belt',kept);sig='';};api.pinned=(g,o)=>list(g).i.includes(o.id);
  api.pinSpell=(g,s)=>{const l=list(g).s,k=l.indexOf(s.id);if(k>=0)l[k]=null;else{let n=l.findIndex(x=>x==null);if(n<0)n=l.length<SLOTS?l.length:SLOTS-1;l[n]=s.id;}c.store.set('belt',kept);sig='';};api.pinnedSpell=(g,s)=>list(g).s.includes(s.id);
  function things(){const g=c.which(),l=list(g).i,pack=c.things(),out=[];for(let i=0;i<SLOTS;i++)out.push(l[i]!=null?pack.find(o=>o.id===l[i])||null:null);for(const o of pack){const k=out.findIndex((x,i)=>!x&&l[i]==null);if(k<0)break;if(!out.some(x=>x&&x.id===o.id)&&c.useful(o))out[k]=o;}return out;}
  function spells(){const g=c.which(),l=list(g).s,all=c.spells(),out=[];for(let i=0;i<SLOTS;i++)out.push(l[i]!=null?all.find(s=>s.id===l[i])||null:null);for(const s of all){const k=out.findIndex((x,i)=>!x&&l[i]==null);if(k<0)break;if(!out.some(x=>x&&x.id===s.id))out[k]=s;}return out;}
  let sig='',cur={i:[],s:[]};
  function redraw(){const P=c.game().P,I=things(),S=spells(),n=I.map(o=>o?o.id+':'+c.count(o):'-').join()+'|'+S.map(s=>s?s.id+(P.mana>=s.cost):'-').join()+c.which();if(n===sig)return;sig=n;cur={i:I,s:S};
    it.innerHTML='';I.forEach((o,i)=>{const b=el('button',{type:'button',title:o?c.plain(o):'Empty: choose a thing in the bag, then "On the belt"',onclick:e=>{e.stopPropagation();b.blur();if(o)c.use(o);}},el('em',{textContent:i+1}));if(o){b.append(c.icon(o));const k=c.count(o);if(k>1)b.append(el('s',{textContent:k}));}it.append(b);});
    sp.hidden=!S.some(Boolean);sp.style.display=sp.hidden?'none':'';sp.innerHTML='';S.forEach((s,i)=>{const b=el('button',{type:'button',className:s&&P.mana<s.cost?'no':'',title:s?s.name+', '+s.cost+' mana':'Empty',onclick:e=>{e.stopPropagation();b.blur();if(s)c.cast(s);}},el('em',{textContent:(i+6)%10}));if(s)b.append(c.rune(s),el('s',{textContent:s.cost}));sp.append(b);});}
  /* 1 to 5: the things, 6 to 0: the spells */
  api.digit=n=>{if(!api.on)return false;if(n>=1&&n<=5){const o=cur.i[n-1];if(o)c.use(o);}else{const s=cur.s[(n+4)%10];if(s)c.cast(s);}return true;};
  const g=strip.getContext('2d');let yaw=NaN,vs2='';
  function compass(y){const d=((y*180/Math.PI)%360+360)%360;if(Math.abs(d-yaw)<.2)return;yaw=d;const W=630,H=57;g.clearRect(0,0,W,H);g.textAlign='center';g.textBaseline='middle';['N','NE','E','SE','S','SW','W','NW'].forEach((t,i)=>{let a=((i*45-d+540)%360)-180;if(Math.abs(a)>95)return;const big=i%2===0;g.globalAlpha=Math.max(0,Math.min(1,(95-Math.abs(a))/22));g.font='700 '+(big?42:25)+'px Georgia,serif';g.fillStyle=t==='N'?'#8a1f12':'#3a2410';g.fillText(t,W/2+a*3.3,H/2+2);});g.globalAlpha=1;}
  api.frame=()=>{if(!api.on)return;const P=c.game()&&c.game().P;if(!P)return;compass(P.yaw);const s=[P.hp,P.maxhp,P.mana,P.maxmana,!!P.poison].join();if(s!==vs2){vs2=s;const lv=f=>(86.2-43.2*Math.max(0,Math.min(1,f)))+'%';eH.style.clipPath='inset('+lv(P.hp/Math.max(1,P.maxhp))+' 50% 0 0)';eM.style.clipPath='inset('+lv(P.mana/Math.max(1,P.maxmana))+' 0 0 50%)';tH.textContent='HP '+P.hp+'/'+P.maxhp;tM.textContent='MP '+P.mana+'/'+P.maxmana;vit.classList.toggle('sick',!!P.poison);}
    if((api._t=(api._t||0)+1)%12===0){redraw();
      {const L=document.getElementById('log'),R=[...L.children].slice(-3).reverse();let h=0;R.forEach((d,i)=>{h+=d.offsetHeight;d.classList.toggle('cut',i>0&&h>L.clientHeight+2);});}   /* a line that does not fit whole is not shown */
      const b=document.getElementById('buffs2'),q=P.spells.map(x=>x.name+(x.left<15)).join();if(b.dataset.s!==q){b.dataset.s=q;b.innerHTML='';for(const x of P.spells)b.append(el('button',{type:'button',textContent:x.name+(x.left<15?' (fading)':''),title:'Tap to end it',onclick:()=>{P.spells=P.spells.filter(z=>z!==x);}}));}}};
  /* shown over the full-screen view of a window wide and tall enough, and not where fingers need the touch pad */
  api.fit=()=>{const was=api.on,w=innerWidth,h=innerHeight,ok=c.wanted()&&!document.body.classList.contains('uwclassic')&&w/h>1.25&&w>=900&&h>=460&&!matchMedia('(pointer:coarse)').matches;api.on=ok;document.body.classList.toggle('uwwide',ok);document.body.classList.toggle('uwstone',ok&&!!(c.stone&&c.stone()));const u=Math.max(.62,Math.min(w/1344,h/756));hud.style.setProperty('--u',u+'px');B.style.setProperty('--u',u+'px');if(!ok&&api.verb){api.verb=null;vs.forEach(q=>q.classList.remove('on'));}sig='';vs2='';yaw=NaN;if(was&&!ok)document.getElementById('log').innerHTML='';};   /* the scroll's kept words go with the scroll */
  addEventListener('resize',api.fit);api.fit();return api;}
root.UWWide={create};
})(window);
