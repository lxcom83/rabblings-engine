/* Rabblings Engine: Aces of the Deep, the screen at sea on a tall or a wide display. Our own code.
   Original: the game's own 320 by 200 picture at its 4:3 shape, the spare space beside or under it holding the touch
   buttons. Rabblings: the 3D sea fills the window, with every station and every order as a button (the shared bronze
   skin's icons; each station button keeps a slot, data-art="A1.<station>", for its own picture when the art comes).
   The four stations that look at the sea show only the 3D view; the others show the game's own screen in the middle.
   RabAotdLayout.create(H) -> {update(), reset(), full(), view()}
     H: mode(), sea(), ui, how() (true: Rabblings), scr, view, resize(w, h), act(r), order(id), orders(), answerAbort(y) */
(function(root){
'use strict';
const STATIONS=[['control','Control','icons','settings','The control room'],['scope','Periscope','actions','inspect','Through the periscope'],['uzo','UZO','targeting','target-ranged','The surface aiming sight'],['bridge','Bridge','actions','guard','The bridge watch'],
  ['chart','Chart','icons','map','The tactical chart: tap a ship to read her, tap the water to steer there'],['nav','Navigate','icons','automap','The navigation map: tap a point to set a course'],['torpedo','Torpedoes','actions','shoot','The torpedo room'],['damage','Damage','actions','attack','Damage and repairs'],
  ['log','Radio','icons','journal','The radio log'],['notes','Notes','icons','inventory','The captain\'s notes'],['radio','Old log','icons','help','The older log'],['camera','Torpedo cam','icons','fullscreen','Follow the last torpedo']];
/* [id, words, hover] */
const ORDERS=[['periscope','Scope depth','Go to periscope depth'],['surface','Surface','Blow up to the surface'],['crash','Crash dive','Dive as fast as she can'],['scope','Scope up/down','Raise or lower the periscope'],
  ['slowdown','Slower','Telegraph one step down'],['speedup','Faster','Telegraph one step up'],['silent','Silent','Silent running, on or off'],['zoom','Zoom','Periscope and sight magnification'],
  ['port','Hard port','Rudder hard left'],['midships','Amidships','Rudder straight'],['stbd','Hard stbd','Rudder hard right'],['course','Steer to view','Turn to the way you are looking'],
  ['lock','Lock target','Lock on what is in the sight'],['fire','Fire','Fire a torpedo'],['timedown','Time -','Time goes slower'],['timeup','Time +','Time goes faster'],
  ['viewL','Look left','Turn the view left'],['viewR','Look right','Turn the view right'],['gun','Deck gun','Man the deck gun'],['all','Orders...','Every order there is']];
const THREE_D={scope:1,uzo:1,bridge:1,camera:1};
const CSS='#rsea{display:none;position:fixed;inset:0;z-index:2;pointer-events:none;font:12px/1.15 system-ui,sans-serif;color:#eadfc4}'+
 'body.rsea #rsea{display:block}body.rsea #keys#keys{display:none!important}#stage{background:radial-gradient(ellipse at center,#10171d,#000 75%)}'+
 'body.rsea #scr{outline:1px solid #6a5a36;z-index:1}'+
 '#rsea button{position:absolute;pointer-events:auto;touch-action:manipulation;background:#16120cd9;color:#eadfc4;border:1px solid #8a6a3a;border-radius:7px;padding:1px 2px;font:inherit;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;overflow:hidden}'+
 '#rsea button.on{background:#5a4420;border-color:#e8c878;color:#fff}#rsea button img{width:22px;height:22px;pointer-events:none}'+
 '#rtop{position:absolute;left:0;top:0;right:0;padding:5px 64px 5px 8px;background:#000a;font:13px system-ui,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
 '#rsight{position:absolute;pointer-events:none;display:none}#rsight.scope{display:block;border-radius:50%;box-shadow:0 0 0 2000px #000e;border:2px solid #000}#rsight.uzo{display:block}'+
 '#rsight.scope::before,#rsight.uzo::before{content:"";position:absolute;left:50%;top:15%;bottom:15%;width:1px;background:#000c}#rsight.scope::after,#rsight.uzo::after{content:"";position:absolute;top:50%;left:15%;right:15%;height:1px;background:#000c}'+
 '#rbrg{position:absolute;pointer-events:none;text-align:center;font:bold 14px system-ui,sans-serif;text-shadow:0 0 4px #000}'+
 '#rtoast{position:absolute;pointer-events:none;text-align:center;font-size:13px;text-shadow:0 0 4px #000}'+
 '#rmsg{position:absolute;pointer-events:auto;background:#1b1b24f2;border:1px solid #6a6a86;border-radius:10px;padding:10px 12px;text-align:center;font:14px/1.35 system-ui,sans-serif;box-sizing:border-box}'+
 '#rmsg[hidden]{display:none}#rsea #rmsg button{position:static;display:inline-flex;min-width:72px;min-height:44px;margin:8px 5px 0}'+
 '#rlook{position:absolute;pointer-events:auto;touch-action:none}';
function create(H){
  const doc=root.document,style=doc.createElement('style');style.textContent=CSS;doc.head.appendChild(style);
  const el=(id,tag,to)=>{const e=doc.createElement(tag||'div');if(id)e.id=id;(to||box).appendChild(e);return e;};
  const box=doc.createElement('div');box.id='rsea';doc.body.appendChild(box);
  const look=el('rlook'),sight=el('rsight'),top=el('rtop'),brg=el('rbrg'),toast=el('rtoast');
  const stations=STATIONS.map(([id,words,group,name,tip])=>{const b=el(null,'button');b.type='button';b.dataset.station=id;b.title=tip;const i=doc.createElement('img');i.alt='';i.dataset.art='A1.'+id;
    if(root.RabSkin)i.src=root.RabSkin.url(group,name);b.append(i,doc.createTextNode(words));b.onclick=()=>{const ui=H.ui;ui.station=id==='nav'?'chart':id;ui.nav=id==='nav';ui.navC=null;ui.menu=-1;ui.sub=null;};return b;});
  const orders=ORDERS.map(([id,words,tip])=>{const b=el(null,'button');b.type='button';b.dataset.order=id;b.title=tip;b.textContent=words;
    b.onclick=()=>{const P=H.sea();if(!P||P.over)return;if(id==='all')H.orders();else if(id==='scope')H.act({order:'scope',value:!P.world.boat.orders.scope});else H.order(id);};return b;});
  const msg=el('rmsg');msg.hidden=true;msg.setAttribute('role','alertdialog');
  let drag=null;look.addEventListener('pointerdown',e=>{drag=e.clientX;try{look.setPointerCapture(e.pointerId);}catch(x){}});
  look.addEventListener('pointermove',e=>{if(drag===null)return;H.ui.look+=(e.clientX-drag)/Math.max(200,root.innerWidth)*(H.ui.zoom>3?.3:1.6);drag=e.clientX;});
  look.addEventListener('pointerup',()=>{drag=null;});look.addEventListener('pointercancel',()=>{drag=null;});
  const on=()=>H.mode()==='sea'&&!!H.sea(),full=()=>on()&&H.how(),three=()=>full()&&!!THREE_D[H.ui.station];
  const place=(e,x,y,w,h)=>{e.style.left=x+'px';e.style.top=y+'px';e.style.width=w+'px';e.style.height=h+'px';};
  const picture=(x,y,W,Hh)=>{for(const c of [H.scr,H.view])place(c,x,y,W,Hh);};
  const fit43=(aw,ah)=>{const k=Math.max(.1,Math.min(aw/320,ah/240));return [Math.floor(320*k),Math.floor(240*k)];};
  /* Original: the picture at 4:3 with the touch buttons, where they are shown, clear of it */
  function classic(){const w=root.innerWidth,h=root.innerHeight,K=doc.getElementById('keys'),keys=!K.hidden&&root.getComputedStyle(K).display!=='none';
    K.style.cssText='';let [W,Hh]=fit43(w,h),x=(w-W)>>1,y=(h-Hh)>>1;
    if(keys&&h>w){Hh=Math.floor(Math.min(w*.75,h-120));W=Math.floor(Hh*4/3);x=(w-W)>>1;y=Math.max(0,Math.floor((h-Hh-108)/2));
      K.style.cssText='left:6px;right:6px;bottom:auto;top:'+(y+Hh+12)+'px;justify-content:center';}
    else if(keys){if((w-W)/2<60){[W,Hh]=fit43(w-64,h);y=(h-Hh)>>1;}x=Math.max(0,Math.min((w-W)>>1,w-64-W));
      K.style.cssText='left:auto;right:6px;bottom:6px;flex-direction:column;flex-wrap:wrap-reverse;max-height:'+(h-70)+'px';}
    picture(x,y,W,Hh);H.resize(Math.max(320,Math.min(W,1280)),Math.max(240,Math.min(Hh,960)));}
  /* Rabblings: the sea over the whole window, the buttons round it */
  function wide(){const w=root.innerWidth,h=root.innerHeight,tall=h>w,T=28,st=H.ui.station,in3d=!!THREE_D[st];let px,py,pw,ph;
    if(tall){const sw=(w-8)/6,sh=50,ow=(w-8)/4,oh=44,sy=h-2*sh-4,oy=sy-5*oh-4;
      stations.forEach((b,i)=>place(b,4+(i%6)*sw,sy+Math.floor(i/6)*sh,sw-3,sh-3));
      orders.forEach((b,i)=>place(b,4+(i%4)*ow,oy+Math.floor(i/4)*oh,ow-3,oh-3));
      px=0;py=T+2;pw=w;ph=oy-T-6;}
    else{const rows=Math.min(52,Math.floor((h-T-8)/6)),sw=62,ow=w<700?200:Math.max(240,Math.min(272,Math.floor(w*.28))),top0=58,oh=Math.min(48,Math.floor((h-top0-4)/5));   /* under the Rabblings badge */
      stations.forEach((b,i)=>place(b,4+(i%2)*sw,T+4+Math.floor(i/2)*rows,sw-3,rows-3));
      const ox=w-ow-4;orders.forEach((b,i)=>place(b,ox+(i%4)*(ow/4),top0+Math.floor(i/4)*oh,ow/4-3,oh-3));
      px=2*sw+8;py=T+2;pw=ox-px-4;ph=h-py-2;}
    const [W,Hh]=fit43(pw,ph),x=Math.floor(px+(pw-W)/2),y=Math.floor(py+(ph-Hh)/2);
    place(H.scr,x,y,W,Hh);place(H.view,0,0,w,h);H.scr.style.visibility=in3d?'hidden':'';
    place(look,px,py,pw,ph);look.style.display=in3d?'':'none';
    const d=Math.floor(Math.min(pw,ph)*.96);place(sight,Math.floor((w-d)/2),Math.floor((h-d)/2),d,d);   /* over the middle of the 3D view */
    sight.className=st==='scope'?'scope':st==='uzo'?'uzo':'';
    place(brg,px,py+4,pw,20);place(toast,px,py+26,pw,20);
    Object.assign(msg.style,{left:Math.floor(px+8)+'px',width:Math.floor(pw-16)+'px',top:'auto',bottom:Math.floor(h-py-ph+8)+'px'});
    H.resize(Math.min(w,1280),Math.round(Math.min(w,1280)*h/w));}
  let sig='';
  function update(){const f=full(),K=doc.getElementById('keys');doc.body.classList.toggle('rsea',f);
    const s=[f,on(),H.ui.station,!!H.ui.nav,root.innerWidth,root.innerHeight,K.hidden].join(' ');
    if(s!==sig){sig=s;H.scr.style.visibility='';if(f)wide();else classic();}
    if(!f){msg.hidden=true;msg.dataset.s='';return;}
    const P=H.sea(),ui=H.ui,in3d=!!THREE_D[ui.station],S=P.status(),B=P.world.boat,deg=v=>String(Math.round(((v*180/Math.PI)%360+360)%360)%360).padStart(3,'0');
    set(top,'Course '+S.course+' · '+S.kn+' kn · Depth '+S.depth+' m · x'+(P.speed||1)+' · Batt '+S.battery+'%'+(B.orders.telegraph?' · '+B.orders.telegraph:''));
    for(const b of stations){const id=b.dataset.station;b.classList.toggle('on',id==='nav'?ui.station==='chart'&&!!ui.nav:id===ui.station&&!ui.nav);}
    for(const b of orders)if(b.dataset.order==='silent')b.classList.toggle('on',!!P.silent);
    set(brg,in3d?'Looking '+deg(B.heading+(ui.look||0)):'');set(toast,in3d?ui.toast||'':'');
    /* the crew's words and the questions, on the stations where the game's own screen is not shown */
    let m=null;if(in3d){if(ui.ask)m=[ui.ask.title,[[ui.ask.yes,()=>H.answerAbort(true)],[ui.ask.no,()=>H.answerAbort(false)]]];
      else if(ui.endBox)m=[ui.endBox.text,[['OK',()=>{P.endWait=0;}]]];
      else if(ui.report)m=[(ui.report.title?ui.report.title+': ':'')+ui.report.text,[['OK',()=>{if(P.over)P.endWait=0;else ui.report=null;}]]];}
    const key=m?m[0]+'|'+m[1].map(x=>x[0]).join():'';
    if(msg.dataset.s!==key){msg.dataset.s=key;msg.textContent='';msg.hidden=!m;if(m){const p=doc.createElement('div');p.textContent=m[0];msg.appendChild(p);for(const [t,fn] of m[1]){const b=doc.createElement('button');b.type='button';b.textContent=t;b.onclick=fn;msg.appendChild(b);}}}}
  const set=(e,t)=>{if(e.textContent!==t)e.textContent=t;};
  return {update,reset(){sig='';},full,three,
    /* what the 3D view shows: null where it is the classic picture's own business */
    view(){if(!full())return null;const st=H.ui.station,B=H.sea().world.boat;return {mode:THREE_D[st]?st:B.depth>B.spec.periscopeDepth+1?'outside':'bridge'};}};}
root.RabAotdLayout={create,STATIONS,ORDERS};
})(typeof window!=='undefined'?window:globalThis);
