/* World of Xeen on a phone. One set of places for both ways of holding it and both looks: the original's own stone, cut at run time out of the player's
   files (nothing of it is kept or shipped), and the shared bronze skin. Tablets and computers are not touched. Our own code.
   Upright, from the top: purse, heroes, view, one line of words, and a dock with movement, actions and map. Sideways: heroes left, view, buttons right.
   The page and layout.js hand in what this needs (ctx); it reaches into nothing else of the page.
     const ph=XeenPhone.create(ctx); ph.on(), ph.viewRect(), ph.rect() (where the 320 by 200 frame lies), ph.place(), ph.draw(force), ph.mapSize(big), ph.heroes(i) */
(function(root){
'use strict';
const VIEW={x:8,y:8,w:216,h:132},CUT=232,TOP=148,TALL=52;   /* the frame's left part: the view with its stone (232 by 148), the faces under it (232 by 52) */
const FACES=[9,45,81,117,153,189];
/* ---------- the places, from the size of the window alone (tests/xeen.js tries many). look: 'stone' | 'bronze'; win: one of the original's windows is up ---------- */
function places(W,H,look,win){const up=H>=W,r=(x,y,w,h)=>({x:Math.round(x),y:Math.round(y),w:Math.round(w),h:Math.round(h)}),o={up,look};
 if(look==='bronze'){
  if(up){const pad=Math.max(168,Math.min(200,Math.floor(W*.505))),dock=pad+14,line=40,purse=56,her=84,x=pad+13,w=W-x-7,ah=104;
   o.padW=pad;o.purse=r(0,0,W-64,purse);o.badge=r(W-64,0,64,purse);o.heroes=r(0,purse,W,her);o.cols=6;o.dock=r(0,H-dock,W,dock);o.line=r(0,H-dock-line,W,line);o.view=r(0,purse+her,W,H-dock-line-purse-her);
   o.pad=r(7,H-dock+7,pad,pad);o.map=r(x,H-dock+8,w,pad-ah-6);o.acts=r(x,H-dock+8+pad-ah-2,w,ah);}
  else{const left=Math.min(132,Math.max(112,W*.155)),key=Math.max(48,Math.min(56,Math.floor((H-6-52-104-12-64)/2)-4)),padW=3*key+8,padH=2*(key+4)+Math.max(48,Math.round((padW-8)/2*164/260)),right=padW+12,line=34,ah=102;
   o.padW=padW;o.purse=r(0,0,left,58);o.heroes=r(0,58,left,H-58);o.cols=2;o.view=r(left,0,W-left-right,H-line);o.line=r(left,H-line,W-left-right,line);o.dock=r(W-right,0,right,H);
   const px=W-right+6,py=H-padH-5;o.pad=r(px,py,padW,padH);o.acts=r(px,py-ah-5,padW,ah);const mh=py-ah-5-6-5;o.map=mh>=44?r(px,6,padW-62,mh):null;o.badge=o.map?r(px+padW-58,6,58,mh):r(px,4,padW,Math.max(36,mh+4));}
  o.frame=null;}
 else{
  if(up){const purse=56,line=26,least=156;let u=W/CUT;const room=(H-purse-line-least)/(200*1.2);if(room<u)u=room;const w=CUT*u,x=(W-w)/2,hh=TALL*u*1.2,vh=TOP*u*1.2;
   o.u=u;o.heroes=r(x,purse,w,hh);o.purse=r(x,0,o.heroes.w-64,purse);o.badge=r(o.heroes.x+o.heroes.w-64,0,64,purse);o.cols=6;o.stone=r(x,purse+hh,w,vh);o.line=r(0,purse+hh+vh,W,line);o.dock=r(0,purse+hh+vh+line,W,H-purse-hh-vh-line);
   const d=o.dock;if(d.h>=300){const k=Math.min(64,Math.floor((d.h-22)/5)),aw=3*k,mw=Math.min(W-aw-18,Math.round(3*k*79/63/1.2));o.key=k;o.acts=r(6,d.y+6,aw,aw);o.map=r(aw+12+(W-aw-18-mw)/2,d.y+6,mw,Math.round(mw*63/79*1.2));o.pad=r((W-aw)/2,d.y+aw+14,aw,2*k);}
   else{const k=Math.max(48,Math.min(62,Math.floor((W-18)/6),Math.floor((d.h-8)/3)));o.key=k;o.pad=r(6,d.y+Math.round((d.h-2*k)/2),3*k,2*k);o.acts=r(W-6-3*k,d.y+Math.round((d.h-3*k)/2),3*k,3*k);o.map=null;}
   const fw=Math.min(W,(d.y-purse-hh-line)/.75);if(win){o.frame=r((W-fw)/2,purse+(hh+vh-fw*.75)/2,fw,fw*.75);o.heroes=null;}else o.frame=null;}   /* the whole frame has its own faces: the ones above it are left out then */
  else{const line=24,h=H-line,u=Math.min(h/(TOP*1.2),(W-120-3*48-12)/CUT),w=CUT*u,vh=TOP*u*1.2,left=Math.min(150,Math.max(108,(W-w)*.38)),right=W-left-w;
   o.u=u;o.purse=r(0,0,left,52);o.heroes=r(0,52,left,H-52);o.cols=2;o.stone=r(left,(h-vh)/2,w,vh);o.line=r(left,h,w,line);o.dock=r(left+w,0,right,H);
   const k=Math.max(48,Math.min(60,Math.floor((right-10)/3),Math.floor((H-64-12)/5))),x=left+w+(right-3*k)/2,py=H-2*k-4;o.key=k;o.pad=r(x,py,3*k,2*k);o.acts=r(x,py-3*k-6,3*k,3*k);const mh=py-3*k-6-6,mw=Math.min(3*k-56,mh*79/63/1.2);o.map=mw>=56?r(x,3,mw,mw*63/79*1.2):null;o.badge=o.map?r(o.map.x+o.map.w+4,3,o.acts.x+3*k-o.map.x-o.map.w-4,o.map.h):r(x,3,3*k,Math.max(36,mh));
   o.frame=null;if(win){const kw=Math.max(164,Math.min(230,W-h/.75-64)),fw=Math.min(W-kw,h/.75),fx=Math.max(0,Math.min(W-kw-fw,left/2));o.frame=r(fx,(h-fw*.75)/2,fw,fw*.75);o.heroes=null;o.purse=null;o.keys=r(W-kw,64,kw,H-64);o.badge=r(W-kw+(kw-64)/2,4,64,56);o.line=r(fx,h,fw,line);}}
  if(up)o.keys=o.dock;
  const s=o.stone,f=o.frame;o.view=f?r(f.x+VIEW.x*f.w/320,f.y+VIEW.y*f.h/200,VIEW.w*f.w/320,VIEW.h*f.h/200):r(s.x+VIEW.x*o.u,s.y+VIEW.y*o.u*1.2,VIEW.w*o.u,VIEW.h*o.u*1.2);}
 return o;}
const CSS=`
body.phone #bar,body.phone #touch,body.phone #lay-menu,body.phone #lay-wide,body.phone #cbt,body.phone #info{display:none!important}
#phone{position:absolute;inset:0;z-index:3;pointer-events:none;display:none;font:14px Georgia,"Times New Roman",serif;color:#efe2c4;user-select:none;-webkit-user-select:none}body.phone #phone{display:block}
#phone>*{position:absolute;box-sizing:border-box;pointer-events:auto}#phone>.see{pointer-events:none}#phone .hero,#phone .acts button,#phone .keys button,#phone .key{font:inherit;color:inherit;padding:0;margin:0;border:0;background:none;touch-action:manipulation;-webkit-tap-highlight-color:transparent;cursor:pointer}
#phone canvas{image-rendering:pixelated;display:block}
#phone .purse{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;align-content:center;gap:0 12px;font-size:15px;line-height:1.2;text-shadow:0 1px 2px #000}#phone .purse span{display:inline-flex;align-items:center;gap:4px}#phone .purse img{height:17px}#phone .purse b{flex:1 1 100%;text-align:center;font-weight:400;font-size:12px;color:#e8c98a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 6px}
#phone.side .purse{gap:0 7px;font-size:12px}#phone.side .purse img{height:12px}#phone.side .purse b{font-size:11px}
#phone .heroes{display:grid}#phone .hero{position:relative;overflow:hidden;min-width:0;min-height:0}
#phone .line{display:flex;align-items:center;justify-content:center;text-align:center;font-size:14px;padding:0 10px;line-height:1.15;overflow:hidden}
#phone .acts{display:grid;gap:4px}#phone .keys{display:flex;flex-wrap:wrap;justify-content:safe center;align-content:safe center;gap:4px;padding:4px 2px;overflow:auto}
body.phone #toast{left:var(--lx)!important;top:var(--ly)!important;width:var(--lw);height:var(--lh);max-width:none!important;transform:none;box-sizing:border-box;padding:0 8px;align-content:center;font:13px/1.15 Georgia,serif;border-radius:0;border-width:1px 0;overflow:auto;z-index:4;background:#1c150e;border-color:#8a6a3a}
body.phone #mini{left:var(--mx)!important;top:var(--my)!important;width:var(--mw)!important;height:var(--mh)!important;right:auto!important;bottom:auto!important;transform:none!important;z-index:4;border:0!important;pointer-events:none}body.phone.nomap:not(.map-big) #mini{display:none}
body.phone.map-big #mini{z-index:5!important;border:3px solid #8a6a3a!important;box-sizing:border-box}
#msg.open~#phone .acts,#msg.open~#phone .pad,#msg.open~#phone .mapbox{opacity:.35;filter:grayscale(.6);pointer-events:none}#msg.open~#phone .pad *{pointer-events:none}
body.phone #hit.left{background:linear-gradient(90deg,rgba(220,30,20,.33),transparent 10%)}body.phone #hit.right{background:linear-gradient(270deg,rgba(220,30,20,.33),transparent 10%)}body.phone #hit.back{background:linear-gradient(0deg,rgba(220,30,20,.33),transparent 12%)}
@media (prefers-reduced-motion:reduce){#phone .hero .hit{display:none}}
body.phone #hit{left:var(--vx);top:var(--v0);width:var(--vw);height:var(--vh);right:auto;bottom:auto}
body.phone:not(.lay-classic) #toast{border:8px solid transparent;border-image:url(ART/wide/panel-long.webp) 32 40 fill/9px 11px;background:#23221f;padding:0 4px;color:#ffe2a0}
body.phone.filming #phone>*:not(.keys),body.phone.filming #mini,body.phone.filming #view,body.phone.filming #lay-classic{visibility:hidden}body.phone.filming #phone{z-index:61}
body.phone #turnrail{top:var(--vy)!important;left:var(--vc)!important;max-width:var(--vw)}
#phone.bronze .purse,#phone.bronze .line{border:8px solid transparent;border-image:url(ART/wide/panel-long.webp) 32 40 fill/9px 11px}#phone.bronze .heroes{border:7px solid transparent;border-image:url(ART/wide/panel-short.webp) 40 48 fill/8px 9px;gap:0 3px}#phone.bronze.upright .badgebox{border:8px solid transparent;border-image:url(ART/wide/panel-long.webp) 32 40 fill/9px 11px}#phone.bronze.side .badgebox{border:6px solid transparent;border-image:url(ART/turn/slot.webp) 24 fill/8px}#phone.bronze .dock{border:8px solid transparent;border-image:url(ART/wide/panel-short.webp) 40 48 fill/11px 13px}
#phone.bronze .dockbg{background:#23221f}
#phone.bronze .hero{display:flex;flex-direction:column;align-items:stretch;justify-content:center;gap:2px}#phone.bronze .hero .pic{position:relative;flex:1 1 auto;min-height:0;border:4px solid transparent;border-image:url(ART/turn/slot.webp) 24 fill/5px;overflow:hidden}
#phone.side.bronze .hero .pic{flex:0 0 auto;aspect-ratio:1}#phone.bronze .hero .pic canvas{width:100%;height:100%;object-fit:contain}#phone.bronze .hero.ready .pic{border-image-source:url(ART/turn/slot-gold.webp)}#phone.bronze .hero.down canvas{filter:grayscale(1) brightness(.5)}
#phone.bronze .hero i{position:relative;display:block;flex:none;height:11px;background:#0e0c0a;border:1px solid #6a5434;border-radius:2px;overflow:hidden;font:600 9px/9px system-ui,sans-serif;text-align:center;color:#fff;text-shadow:0 0 2px #000}#phone.bronze .hero i u{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(#e0504a,#8a1c18)}#phone.bronze .hero i.sp u{background:linear-gradient(#5aaaf0,#1a4f9a)}#phone.bronze .hero i em{position:relative;font-style:normal}
#phone .hero img.cond{position:absolute;right:0;bottom:0;width:44%}#phone .hero .hit{position:absolute;inset:0;background:#d01a10;mix-blend-mode:screen;opacity:0}#phone .hero .dmg{position:absolute;left:0;right:0;top:20%;text-align:center;font:700 18px sans-serif;color:#ff5a40;text-shadow:0 0 3px #000,0 1px 2px #000}
#phone.bronze .acts button{border:5px solid transparent;border-image:url(ART/buttons/segment-off.webp) 26 fill/9px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;min-width:0;font-size:11px;line-height:1.05;text-shadow:0 1px 1px #000;overflow:hidden}#phone.bronze .acts button:active,#phone.bronze .acts button.on{border-image-source:url(ART/buttons/segment-on.webp);color:#1c140a;text-shadow:none}#phone .acts button img{height:22px;max-width:30px;object-fit:contain;pointer-events:none}
#phone.bronze .mapbox{border:6px solid transparent;border-image:url(ART/turn/slot.webp) 24 fill/8px}
body.phone:not(.lay-classic) #msg{left:var(--dx);top:auto;bottom:0;width:var(--dw);transform:none;min-height:var(--dh);max-height:76vh;box-sizing:border-box;border:0;border-radius:0;box-shadow:0 -4px 14px #000a;padding:16px 18px;color:#2c1d0c;font:16px/1.35 Georgia,serif;background:url(ART/panels/parchment-wide.webp) center/100% 100% no-repeat;z-index:6}
body.phone:not(.lay-classic) #msg h3{color:#6a2412;font-size:18px}
body.phone:not(.lay-classic) #msg button{border:9px solid transparent;border-image:url(ART/buttons/segment-off.webp) 26 fill/11px;border-radius:0;background:none;color:#efe2c4;min-height:48px;padding:0 8px;font:15px Georgia,serif;text-shadow:0 1px 1px #000;display:flex;align-items:center;justify-content:center;gap:6px}
body.phone:not(.lay-classic) #msg button:active{border-image-source:url(ART/buttons/segment-on.webp);color:#1c140a;text-shadow:none}body.phone #msg button img{height:26px}
#phone.stone .purse,#phone.stone .line{color:#f4e6b0;text-shadow:0 0 2px #000,0 1px 2px #000,0 0 4px #000}
#phone.stone .hero canvas,#phone.stone .key canvas,#phone.stone .keys canvas{width:100%;height:100%}#phone.stone .acts,#phone.stone .pad{gap:0;display:grid;grid-template-columns:repeat(3,1fr);touch-action:none}
#phone.stone .keys button{overflow:hidden}#phone.stone .keys button.word{min-width:140px;min-height:52px;border:2px solid #222;background:#77746e;color:#111;font-size:17px;box-shadow:inset 2px 2px 0 #aaa,inset -2px -2px 0 #444;padding:0 12px}
#heroes{position:fixed;inset:0;z-index:7;display:none;background:#171512;color:#efe2c4;font:15px/1.35 Georgia,"Times New Roman",serif;box-sizing:border-box}#heroes.open{display:flex;flex-direction:column}
#heroes .faces{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;padding:6px;border-bottom:2px solid #8a6a3a;background:#23221f}#heroes button{font:inherit;color:inherit;cursor:pointer;padding:0;border:0;background:none}
#heroes .faces button{border:4px solid transparent;border-image:url(ART/turn/slot.webp) 24 fill/5px;min-height:48px;min-width:0;aspect-ratio:1}#heroes .faces button.on{border-image-source:url(ART/turn/slot-gold.webp)}#heroes .faces canvas{width:100%;height:100%;image-rendering:pixelated;display:block;object-fit:contain}
#heroes .seat{grid-column:7;grid-row:1;border:7px solid transparent;border-image:url(ART/wide/panel-short.webp) 40 48 fill/8px 9px;min-width:0}
#heroes .page{flex:1;min-height:0;margin:6px;padding:16px 8px 14px 18px;background:url(ART/panels/parchment-tall.webp) center/100% 100% no-repeat;color:#2c1d0c}#heroes .sheet{height:100%;overflow:auto;padding-right:10px}
#heroes h2{margin:0;font-size:22px;color:#6a2412}#heroes .sub{margin:0 0 6px}#heroes h3{margin:10px 0 2px;font-size:14px;letter-spacing:.06em;color:#6a2412;border-bottom:1px solid #a88a5a;font-weight:700}#heroes .two{column-count:2;column-gap:18px}#heroes .two>div{break-inside:avoid;display:flex;justify-content:space-between;gap:6px;border-bottom:1px solid #d8c49a}#heroes .two b{color:#7a1c10}#heroes ul{margin:0;padding-left:18px}#heroes .ill{color:#a01c10;font-weight:700}
#heroes .foot{display:flex;gap:6px;padding:0 6px 6px}#heroes .foot button{flex:1;min-height:50px;border:9px solid transparent;border-image:url(ART/buttons/segment-off.webp) 26 fill/11px;text-shadow:0 1px 1px #000}#heroes .foot button.gold{border-image-source:url(ART/buttons/segment-on.webp);color:#1c140a;text-shadow:none;font-weight:700}
@media (orientation:landscape){#heroes.open{display:grid;grid-template-columns:132px 1fr;grid-template-rows:1fr auto}#heroes .faces{grid-row:1/3;grid-template-columns:repeat(2,1fr);grid-auto-rows:auto;align-content:center;gap:8px 4px;padding:6px;border-bottom:0;border-right:2px solid #8a6a3a}#heroes .seat{position:absolute;top:6px;right:6px;width:58px;height:58px;box-sizing:border-box}#heroes .page{margin-right:70px;padding:18px 14px 16px 26px;background-image:url(ART/panels/parchment-wide.webp)}#heroes .two{column-count:3}}
`;
function create(ctx){let el=null,P=null,sig='',look='',winSig='',placed='',pad=null,boxes={},heroAt=0,panel=null;
 const esc=t=>root.XeenSettings.esc(t),mk=(tag,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;return e;},put=(e,r)=>{if(!r){e.style.display='none';return;}e.style.display='';Object.assign(e.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'});};
 const art=(g,n)=>root.RabSkin?root.RabSkin.url(g,n):'../ui/skins/bronze/'+g+'/'+n+'.webp',ART=art('X','Y').replace(/\/X\/Y\.\w+$/,'');
 const fits=()=>matchMedia('(pointer:coarse)').matches&&Math.min(innerWidth,innerHeight)<=500,on=()=>fits()&&ctx.shown();
 const stone=()=>ctx.mode()==='classic',win=()=>stone()&&ctx.windowed(),measure=()=>places(innerWidth,innerHeight,stone()?'stone':'bronze',win());
 function build(){if(el)return;const st=document.createElement('style');st.textContent=CSS.replace(/ART/g,ART);document.head.appendChild(st);el=mk('div');el.id='phone';
  for(const k of ['bricks','dockbg','dock','purse','heroes','stonev','line','badgebox','mapbox','acts','pad','keys']){const e=boxes[k]=mk(k==='bricks'||k==='stonev'||k==='badgebox'?'canvas':'div',k);if(['bricks','dockbg','dock','stonev','line','purse','badgebox'].includes(k))e.classList.add('see');el.appendChild(e);}
  boxes.mapbox.onclick=()=>ctx.act(stone()?'panel':'map');document.body.appendChild(el);}
 /* ---------- where things are ---------- */
 const css=o=>{const s=document.body.style;for(const k in o)s.setProperty('--'+k,Math.round(o[k])+'px');};
 function place(){const yes=on(),was=document.body.classList.contains('phone');document.body.classList.toggle('phone',yes);if(!yes){if(pad)pad.release();placed='';ctx.badge(null);return false;}build();
  const now=stone()?'stone':'bronze',film=ctx.film();P=measure();document.body.classList.toggle('filming',film);
  if(film){const w=Math.min(innerWidth,innerHeight*4/3),h=w*.75,b=(innerHeight+h)/2;P.keys=P.up?{x:0,y:b,w:innerWidth,h:innerHeight-b}:null;P.film=true;put(boxes.keys,P.keys);placed='film';look='stone';el.className='stone';if(P.keys)windowKeys();ctx.badge(null);return false;}   /* the title's buttons lie below it, large enough for a thumb */
  const key=[innerWidth,innerHeight,now,!!P.frame,was].join();if(key===placed)return true;placed=[innerWidth,innerHeight,now,!!P.frame,true].join();el.className=now+(P.up?' upright':' side');look=now;sig='';winSig='';boxes.acts.dataset.sig='';
  const w=!!P.frame;put(boxes.badgebox,P.badge);put(boxes.purse,P.purse);put(boxes.heroes,P.heroes);put(boxes.line,P.line);put(boxes.dock,P.dock);put(boxes.dockbg,now==='bronze'?P.dock:null);put(boxes.stonev,now==='stone'&&!w?P.stone:null);put(boxes.keys,w?P.keys:null);put(boxes.pad,w?null:P.pad);put(boxes.acts,w?null:P.acts);put(boxes.mapbox,w?null:P.map);
  boxes.heroes.style.gridTemplateColumns='repeat('+P.cols+',1fr)';boxes.acts.style.gridTemplateColumns='repeat(3,1fr)';boxes.acts.style.gridAutoRows=now==='stone'?P.key+'px':'1fr';boxes.pad.style.gridAutoRows=now==='stone'?P.key+'px':'';
  const v=P.view;css({lx:P.line.x,ly:P.line.y,lw:P.line.w,lh:P.line.h,dx:P.up?0:v.x,dw:P.up?innerWidth:v.w,dh:P.up?P.dock.h:120,vy:v.y+4,vc:v.x+v.w/2,vw:v.w,vx:v.x,vh:v.h,v0:v.y});
  document.body.classList.toggle('nomap',!P.map||w);mapSize(false);bricks();movement();badge();setTimeout(ctx.resized,0);return true;}
 /* the Rabblings badge sits in the middle of its own box: the one beside the purse or the map, or the one of the heroes page */
 function badge(){if(!P||!on())return;let q=P.badge;if(panel&&panel.classList.contains('open')){const b=panel.querySelector('.seat').getBoundingClientRect();q={x:b.x,y:b.y,w:b.width,h:b.height};}ctx.badge(q,Math.min(48,Math.min(q.w,q.h)-12));}
 /* the small map lies in its frame, the big one over the view. Gives its size */
 function mapSize(big){if(!P)return null;const v=P.view,m=P.map;if(big){const n=Math.min(v.w,v.h)-8;css({mx:v.x+(v.w-n)/2,my:v.y+(v.h-n)/2,mw:n,mh:n});return [n,n];}
  if(!m)return [64,64];const q=look==='bronze'?6:0;css({mx:m.x+q,my:m.y+q,mw:m.w-2*q,mh:m.h-2*q});return [m.w-2*q,m.h-2*q];}
 /* ---------- stone: the frame of the player's own files, in pieces ---------- */
 function bricks(){const c=boxes.bricks;if(look!=='stone'){c.style.display='none';return;}put(c,{x:0,y:0,w:innerWidth,h:innerHeight});const k=2.2,W=c.width=Math.ceil(innerWidth/k),H=c.height=Math.ceil(innerHeight/k/1.2),g=c.getContext('2d'),f=ctx.frame();g.fillStyle='#3a3a3a';g.fillRect(0,0,W,H);
  if(f){for(let y=0,r=0;y<H;y+=7,r++)for(let x=-(r*37%56);x<W;x+=56)g.drawImage(f,20,192,56,7,x,y,56,7);g.fillStyle='rgba(0,0,0,.28)';g.fillRect(0,0,W,H);}
  const v=P.frame||P.stone,a=v.x/k,b=v.y/k/1.2;g.clearRect(Math.ceil(a),Math.ceil(b),Math.floor(a+v.w/k)-Math.ceil(a),Math.floor(b+v.h/k/1.2)-Math.ceil(b));}   /* the view shows through here */
 const cut=(c,f,x,y,w,h)=>{if(c.width!==w||c.height!==h){c.width=w;c.height=h;}const g=c.getContext('2d');g.clearRect(0,0,w,h);if(f)g.drawImage(f,x,y,w,h,0,0,w,h);return c;};
 function stoneKey(box,b){const e=mk('button','key'),c=mk('canvas');e.title=b.word;e.setAttribute('aria-label',b.word);const paint=d=>{const p=ctx.pic('main.icn',b.pic+(d?1:0));if(p)cut(c,p,0,0,p.width,p.height);};paint(false);e.appendChild(c);
  let down=false;const move=b.act.startsWith('key:')&&b.act.slice(4),set=(d,go)=>{if(d===down)return;down=d;paint(d);if(move)ctx.press(move,d);else if(go)ctx.act(b.act);};
  e.addEventListener('pointerdown',v=>{v.preventDefault();try{e.setPointerCapture(v.pointerId);}catch(x){}set(true);});e.addEventListener('pointerup',()=>set(false,true));e.addEventListener('pointercancel',()=>set(false));e.addEventListener('contextmenu',v=>v.preventDefault());e.addEventListener('click',v=>{if(v.detail===0){set(true);setTimeout(()=>set(false,true),90);}});box.appendChild(e);}
 /* ---------- movement and actions ---------- */
 function movement(){boxes.pad.textContent='';if(pad){pad.release();pad=null;}if(P.frame)return;
  if(look==='stone'){boxes.acts.textContent='';for(const b of ctx.buttons)stoneKey(b[3].startsWith('key:')?boxes.pad:boxes.acts,{act:b[3],pic:b[2],word:ctx.tips[b[3]]||b[3]});return;}
  boxes.pad.style.display='block';boxes.acts.textContent='';const MOVE={fwd:1,back:1,tl:1,tr:1,left:1,right:1};pad=root.RabTurnPad.create({parent:boxes.pad,form:P.up?'round':'keys',width:P.padW,hold:(id,d)=>{if(MOVE[id])ctx.press(id,d);else if(d)ctx.act(id);}});}
 function actions(){if(look!=='bronze'||P.frame||!pad)return;const A=ctx.actions(),s=JSON.stringify(A);if(boxes.acts.dataset.sig===s)return;boxes.acts.dataset.sig=s;boxes.acts.textContent='';pad.spare(A.spare);
  for(const a of A.list){const b=mk('button',a.on?'on':''),i=mk('img');i.src=art(...a.icon.split('/'));i.alt='';b.append(i,a.word);b.onclick=()=>ctx.act(a.id);boxes.acts.appendChild(b);}}
 /* the buttons of the original's window that is up, as large as a thumb: their pictures are cut from the picture on the screen */
 function windowKeys(){const L=ctx.windowButtons(),box=boxes.keys,s=JSON.stringify(L),same=s===winSig,seen=new Set();winSig=s;
  const K=L.filter(b=>b[4]&&(b[2]<=60||/^[A-Z]$/.test(b[4]))&&!(b[1]>=140&&b[0]<232&&/^F\d$/.test(b[4]))&&!seen.has(b[4])&&seen.add(b[4])).sort((a,b)=>/^line:/.test(a[4])-/^line:/.test(b[4]));   /* the lines of the hero's sheet, which can be touched on the sheet itself, come last */
  if(!same||!box.childElementCount){box.textContent='';if(!K.length&&P.film)return;if(!K.length){const b=mk('button','word');b.textContent='Go on';b.onclick=()=>ctx.key('Enter');box.appendChild(b);return;}
   let each=48;const w=P.keys.w-8,h=P.keys.h-8;for(let c=1;c<=K.length;c++)each=Math.max(each,Math.min(72,Math.floor(w/c)-4,Math.floor(h/Math.ceil(K.length/c))-4));for(const q of K){const b=mk('button');Object.assign(b.style,{width:Math.min(P.keys.w-14,Math.max(48,Math.round(each*q[2]/(q[3]*1.2))))+'px',height:each+'px'});b.appendChild(mk('canvas'));b.setAttribute('aria-label',String(q[4]));b.onpointerdown=e=>{e.preventDefault();ctx.key(q[4]);};box.appendChild(b);}}
  if(K.length){const o=ctx.windowCanvas(),f=ctx.frame();[...box.children].forEach((b,i)=>{const q=K[i],c=b.firstChild;cut(c,f,q[0],q[1],q[2],q[3]);if(o)c.getContext('2d').drawImage(o,q[0],q[1],q[2],q[3],0,0,q[2],q[3]);});}}
 /* ---------- what changes from moment to moment ---------- */
 function draw(force){if(!place())return;const pt=ctx.party(),pu=ctx.purse(),M=pt?pt.members:[];if(P.frame)windowKeys();actions();
  const s=JSON.stringify([M.map(m=>[m.slot,m.name,m.hp,m.maxHp,m.sp,m.maxSp,m.cond,ctx.ready(m)]),pu,ctx.where(),ctx.words(),look==='stone'?ctx.frameSig():ctx.numbers()]);if(s===sig&&!force)return;sig=s;const f=ctx.frame();
  {const i=(n,w)=>'<span><img alt="'+w+'" src="'+art('icons',n)+'">'+esc(pu[w])+'</span>';boxes.purse.innerHTML=i('gold','gold')+i('gems','gems')+i('food','food')+'<b>'+esc(ctx.where())+'</b>';}
  boxes.line.textContent=ctx.words();
  const H=boxes.heroes;if(H.childElementCount!==M.length||H.dataset.look!==look){H.textContent='';H.dataset.look=look;M.forEach((m,i)=>{const b=mk('button','hero');b.onclick=()=>{if(P.frame)ctx.key('F'+(i+1));else ctx.hero(i);};H.appendChild(b);});}
  M.forEach((m,i)=>{const b=H.children[i];b.setAttribute('aria-label',m.name);b.classList.toggle('ready',!!ctx.ready(m));b.classList.toggle('down',m.hp<=0);
   if(look==='stone'){let c=b.querySelector('canvas');if(!c)b.appendChild(c=mk('canvas'));cut(c,f,FACES[i],148,36,51);return;}
   if(!b.querySelector('.pic'))b.innerHTML='<span class="pic"><canvas width="32" height="32"></canvas></span><i class="hp"><u></u><em></em></i><i class="sp"><u></u><em></em></i>';
   const g=b.querySelector('canvas').getContext('2d'),p=ctx.face(m);g.clearRect(0,0,32,32);if(p)g.drawImage(p,0,0,32,32);const bar=(k,a,z)=>{const e=b.querySelector('i.'+k);e.style.visibility=z?'':'hidden';e.firstChild.style.width=Math.max(0,Math.min(100,z?a/z*100:0))+'%';e.lastChild.textContent=ctx.numbers()?a+'/'+z:'';};bar('hp',m.hp,m.maxHp);bar('sp',m.sp,m.maxSp);
   const ill=ctx.ill(m);let q=b.querySelector('img.cond');if(ill){if(!q){q=mk('img','cond');q.alt='';b.querySelector('.pic').appendChild(q);}q.src=art('conditions',ill);}else if(q)q.remove();});
  if(look==='stone'){const b=ctx.blank();if(P.badge.w>P.badge.h*.85)cut(boxes.badgebox,b,232,73,80,65);else cut(boxes.badgebox,b,9,147,36,45);   /* an empty slab of the frame, or an empty hero's place, whichever has the shape */
   if(!P.frame)cut(boxes.stonev,f,0,0,CUT,TOP);if(P.map&&!P.frame){let c=boxes.mapbox.firstChild;if(!c){c=mk('canvas');c.style.cssText='width:100%;height:100%';boxes.mapbox.appendChild(c);}cut(c,f,233,9,79,63);}}else boxes.mapbox.textContent='';}
 function hurt(m,dmg){if(!on()||!boxes.heroes)return;const M=(ctx.party()||{members:[]}).members,b=boxes.heroes.children[M.indexOf(m)];if(!b)return;const h=mk('span','hit'),d=mk('span','dmg');d.textContent=dmg;b.append(h,d);if(h.animate)h.animate([{opacity:.85},{opacity:0}],{duration:450});setTimeout(()=>{h.remove();d.remove();},900);}
 /* ---------- the heroes: faces on top, one tap changes hero; under them, on parchment, all the original's sheet knows ---------- */
 function heroes(i){if(!on())return false;build();if(!panel){panel=mk('div');panel.id='heroes';panel.innerHTML='<div class="faces"></div><div class="page"><div class="sheet"></div></div><div class="foot"></div>';document.body.appendChild(panel);
   addEventListener('keydown',e=>{if(!panel.classList.contains('open')||/^F1[0-2]$/.test(e.code))return;if(e.code==='Escape'||e.code==='KeyP')close();else{const f=/^F([1-6])$/.exec(e.code);if(f){heroAt=f[1]-1;sheet();}}e.stopImmediatePropagation();},true);}
  heroAt=i|0;panel.classList.add('open');ctx.opened(true);sheet();badge();return true;}
 function close(){if(panel&&panel.classList.contains('open')){panel.classList.remove('open');badge();ctx.opened(false);}}
 function sheet(){const M=(ctx.party()||{members:[]}).members;if(!M.length)return close();heroAt=Math.min(heroAt,M.length-1);const F=panel.querySelector('.faces'),S=panel.querySelector('.sheet'),X=panel.querySelector('.foot');F.textContent='';
  M.forEach((m,i)=>{const b=mk('button',i===heroAt?'on':''),c=mk('canvas');c.width=c.height=32;const p=ctx.face(m);if(p)c.getContext('2d').drawImage(p,0,0,32,32);b.setAttribute('aria-label',m.name);b.appendChild(c);b.onclick=()=>{heroAt=i;sheet();S.scrollTop=0;};F.appendChild(b);});F.appendChild(mk('div','seat'));
  const d=ctx.sheet(M[heroAt]),pair=([n,v,full])=>'<div><span>'+esc(n)+'</span><b>'+esc(v)+(full!=null&&full!==v?' / '+esc(full):'')+'</b></div>',list=(t,L,none)=>'<h3>'+t+'</h3>'+(L.length?'<ul>'+L.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'<div>'+none+'</div>'),two=L=>'<div class="two">'+L.map(pair).join('')+'</div>';
  S.innerHTML='<h2>'+esc(d.name)+'</h2><p class="sub">'+esc(d.who)+'</p><p class="sub'+(d.ill.length?' ill':'')+'">'+esc(d.ill.length?d.ill.join(', '):['Good condition',...d.gifts].join(', '))+'</p>'+two(d.main)+'<h3>Stats</h3>'+two(d.stats)+'<h3>Resistances</h3>'+two(d.resist)+list('Skills',d.skills,'None')+list('Worn',d.worn,'Nothing')+list('Carried',d.carried,'Nothing')+(d.caster?list('Spells',d.spells,'None'):'')+list('Awards',d.awards,'None')+'<h3>Party</h3>'+two(d.party);
  X.textContent='';for(const [w,f,gold] of [['Gear',()=>{close();ctx.gear(heroAt);}],['Quests',()=>{close();ctx.act('quests');}],['Close',close,true]]){const b=mk('button',gold?'gold':'');b.textContent=w;b.onclick=f;X.appendChild(b);}}
 return {on,place,draw,hurt,heroes,close,mapSize,release:()=>{if(pad)pad.release();},viewRect(){return measure().view;},rect(){const p=measure();if(p.look!=='stone')return null;const f=p.frame;if(f)return {x:f.x,y:f.y,w:f.w,h:f.h,sx:f.w/320,sy:f.h/200};const s=p.stone,u=p.u;return {x:s.x,y:s.y,w:320*u,h:240*u,sx:u,sy:u*1.2};},get open(){return !!panel&&panel.classList.contains('open');}};}
const api={create,places};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.XeenPhone=api;
})(typeof window!=='undefined'?window:globalThis);
