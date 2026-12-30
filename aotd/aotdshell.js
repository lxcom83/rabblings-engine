/* Rabblings Engine: Aces of the Deep, the menus drawn from the player's own files. Our own code.
   Every screen of the menus is one of the game's layouts (SHELL/SW/*.TEM, RabAotd.template), drawn on the picture and
   palette its .CRN names, with the game's own pictures (SHELLVOL.DYN) and fonts. The looks of the boxes, buttons and words
   (.XDF .DEF .ADF) are read where we have read them; where not, they are matched to the original's own screens, pixel by
   pixel (marked "(reading)" below and in aotd/ORIGINAL-VS-OURS.md). Plain JS, no DOM: node draws the same screens.

     RabAotdShell.assets(get) -> A          get(name) -> Uint8Array or null: a file of SHELLVOL.DYN or of SHELL/SW, any case
     RabAotdShell.layout(A, name) -> {id, name, scr, pal, items}   a screen's layout: name 'MAIN', 'SINGLE' ...
     RabAotdShell.draw(A, L, state, under) -> {px: Uint8Array(64000), pal: Uint8Array(1024)}
         state: {texts: {itemName or index: words}, picks: {item: index}, checks: {item: bool}, hover: index, down: index,
                 lists: {item: {rows: [words], top, sel}}, hide: [index]}; under: the screen a dialog is drawn over
     RabAotdShell.hit(L, x, y) -> item index or -1          which item a point of the 320 by 200 screen is on
     RabAotdShell.text(A, px, fontName, words, x, y, colours, o) -> width   words in one of the game's fonts
     RabAotdShell.measure(A, fontName, words) -> width
     RabAotdShell.LOOKS                                      the looks as drawn here, by kind and number
   A screen's palette shows only 256 colours; the RGBA picture is made by the page (or the tests) from px and pal. */
(function(root){
'use strict';
const R=root.RabAotd||require('./aotdfiles.js');
const MK=root.RabAotdMask||require('./aotdmask.js');   /* the original's Nazi symbols left off, on both sides (aotd/aotdmask.js) */
const W=320,H=200;
/* ---- the looks. Boxes (.XDF): the frame's sides and its fill; buttons (.DEF): three rings of bevel, a face and the
   words' colours; words (.ADF): a font and the colours of its four shades. The colours here were matched to the
   original's screens (reading); the fonts and the fills are the files' own. */
const LOOKS={
  box:{2020:{top:193,side:180,bottom:188,fill:176},2030:{rings:[[188,183,176,183],[186,181,178,181]],fill:180},1002:{top:162,side:157,bottom:144,fill:162},
       1003:{top:167,side:157,bottom:144,fill:157},1004:{top:162,side:158,bottom:144,fill:158},3030:{top:-1,side:-1,bottom:-1,fill:-1}},
  button:{1004:{invisible:true},2020:{font:'sw_btn.fnt',engraved:true,dx:1,rings:[[198,200,201,200],[201,199,198,199],[198,200,201,200]],face:199,ink:[0,201,200,198],down:{rings:[[201,200,198,200],[198,199,201,199],[201,200,198,200]],face:198,ink:[0,198,201,201]}},
          2000:{font:'sw_sml4.fnt',dx:1,rings:[[198,200,201,200],[201,199,198,199],[198,200,201,200]],face:199,ink:[0,201,200,198],down:{rings:[[201,200,198,200],[198,199,201,199],[201,200,198,200]],face:198,ink:[0,198,199,201]}},
          2030:{font:'sw_sym.fnt',rings:[[198,200,201,200],[201,199,198,199]],face:199,ink:[0,201,201,201],down:{rings:[[201,200,198,200],[198,199,201,199]],face:198,ink:[0,198,198,198]}},
          3000:{font:'sw_sml4.fnt',rings:[[176,184,191,184]],face:180,ink:[0,188,185,178],down:{rings:[[191,184,176,184]],face:184,ink:[0,191,187,181]}},
          2002:{font:'sw_sml4.fnt',check:true,ink:[0,188,184,178]}},
  words:{3000:{font:'sw_bigm.fnt',dy:1,ink:[0,182,176,186]},1000:{font:'sw_sml4.fnt',dy:1,top:2,ink:[0,188,184,178]},1020:{font:'sw_sml4.fnt',ink:[0,186,180,193]},
         1040:{font:'proof.fnt',ink:[0,190,176,185]},3100:{font:'sw_med.fnt',ink:[0,180,193,185]},3110:{font:'sw_btn.fnt',ink:[0,182,176,186]},
         3200:{font:'sw_medm.fnt',dy:3,ink:[0,190,194,181],asIf:22},4000:{font:'chalk.fnt',ink:[0,232,217,232]},4010:{font:'calendar.fnt',ink:[0,211,174,211]},4020:{font:'bignum.fnt',ink:[0,211,174,211]}}};
function assets(get){const cache=new Map(),A={get,cache};
  const one=(k,f)=>{if(cache.has(k))return cache.get(k);let v=null;try{v=f();}catch(e){v=null;}cache.set(k,v);return v;};
  const file=n=>{n=String(n||'').toLowerCase();if(!n)return null;return get(n)||get(n.toUpperCase());};
  A.file=file;
  A.font=n=>one('f:'+n,()=>{const b=file(n);return b?R.font(b):null;});
  A.pal=n=>one('p:'+n,()=>{n=String(n).toLowerCase();if(!/\.pal$/.test(n))n+='.pal';const b=file(n);return b?R.palette(b):null;});
  A.scr=n=>one('s:'+n,()=>{n=String(n).toLowerCase();if(!n)return null;if(!/\.scr$/.test(n))n+='.scr';const b=file(n);if(!b)return null;const S=R.screen(b);MK.screen(n,S.px);return S;});
  A.pics=n=>one('b:'+n,()=>{const b=file(n);if(!b)return null;return R.pictures(b).map((P,k)=>MK.picture(n,k,P)?P:Object.assign({},P,{px:new Uint8Array(P.w*P.h).fill(P.kind==='scn'?255:0)}));});
  A.words=n=>one('w:'+n,()=>{n=String(n).toLowerCase();if(!/\.st#$/.test(n))n+='.st#';const b=file(n);return b?R.strings(b):null;});
  return A;}
function layout(A,name){return A.cache.get('l:'+name)||(()=>{const base=String(name).toUpperCase().replace(/\.TEM$/,''),t=A.file(base+'.tem');if(!t)return null;
  const T=R.template(t),c=A.file(base+'.crn'),C=c?R.screenFile(c):{scr:'',pal:''};const L={id:T.id,name:base,scr:C.scr,pal:C.pal,items:T.items};A.cache.set('l:'+name,L);return L;})();}
/* ---- drawing on palette indexes */
function rect(px,x,y,w,h,c){if(c<0)return;for(let j=Math.max(0,y);j<Math.min(H,y+h);j++)for(let i=Math.max(0,x);i<Math.min(W,x+w);i++)px[j*W+i]=c;}
function ring(px,x,y,w,h,[top,left,bottom,right]){rect(px,x,y,w,1,top);rect(px,x,y+h-1,w,1,bottom);rect(px,x,y+1,1,h-2,left);rect(px,x+w-1,y+1,1,h-2,right);}
function blit(px,P,x,y,o){if(!P)return;const key=o&&o.key!==undefined?o.key:P.kind==='scn'?255:0;
  for(let j=0;j<P.h;j++){const yy=y+j;if(yy<0||yy>=H)continue;for(let i=0;i<P.w;i++){const xx=x+i;if(xx<0||xx>=W)continue;const v=P.px[j*P.w+i];if(v===key)continue;px[yy*W+xx]=v;}}}
function measure(A,fname,words){const F=A.font(fname);if(!F)return 0;let w=0;for(const ch of String(words)){const g=F.glyph(ch.charCodeAt(0));w+=g?g.w:0;}return w;}
/* words in a font: a colour font's shades 1 to 3 take ink[1..3]; a one-bit font takes ink[1] */
function text(A,px,fname,words,x,y,ink,o){const F=A.font(fname);if(!F)return 0;o=o||{};let cx=x;const clip=o.clip||[0,0,W,H];
  for(const ch of String(words)){const g=F.glyph(ch.charCodeAt(0));if(!g)continue;
    for(let j=0;j<F.h;j++){const yy=y+j;if(yy<clip[1]||yy>=clip[3])continue;for(let i=0;i<g.w;i++){const v=g.px[j*g.w+i];if(!v)continue;const xx=cx+i;if(xx<clip[0]||xx>=clip[2])continue;const c=F.kind==='mono'||F.kind==='fixed'?ink[1]:v<4?ink[v]:v;if(c>0)px[yy*W+xx]=c;}}
    cx+=g.w;}
  return cx-x;}
function fontOf(A,f){const F=A.font(f);return F||A.font('sw_sml4.fnt');}
/* a one-bit font engraved, as the big buttons are (SW_BTN.DEF): drawn three times, its shadow a pixel down, its dark
   edge a pixel up, then its face (reading, matched to the original's screens) */
function engraved(A,px,fname,wd,x,y,ink,clip){text(A,px,fname,wd,x,y+1,[0,ink[3]],{clip});text(A,px,fname,wd,x,y-1,[0,ink[1]],{clip});return text(A,px,fname,wd,x,y,[0,ink[2]],{clip});}
/* a button's words start at floor((w-1)/2) - floor(tw/2) in its place (round 17: the one rule that fits every button on the
   original's main, single mission, career, hall of fame and top score screens) */
function words(A,px,look,wd,it,clip){const F=fontOf(A,look.font);if(!F)return;const fn=A.font(look.font)?look.font:'sw_sml4.fnt';const tw=measure(A,fn,wd);
  const centred=it.flags&1,x=(look.button?it.x+Math.floor((it.w-1)/2)-Math.floor(tw/2):centred?it.x+Math.floor((it.w-tw)/2):it.x)+(look.dx||0),y=look.top!==undefined&&it.h>=11&&it.h<=14?it.y+look.top:it.y+Math.floor(((look.asIf&&it.h>look.asIf?look.asIf:it.h)-F.h)/2)+(look.dy||0);   /* the big titles (3200) sit as in a place 22 tall when theirs is taller (seen: Patrol Summary 24 tall, SINGLE MISSION 25, WAR PATROL 22: each word's top 6 under the place's) */   /* the small labels sit two down in places 11 to 14 tall (as seen in DOSBox) */
  const c=clip||[it.x,it.y,it.x+it.w,it.y+it.h];if(look.engraved)engraved(A,px,fn,wd,x,y,look.ink,c);else text(A,px,fn,wd,x,y,look.ink,{clip:c});}
function draw(A,L,state,under){state=state||{};const px=new Uint8Array(W*H);let pal=A.pal(L.pal)||new Uint8Array(1024);
  if(under&&under.px)px.set(under.px);
  const S=L.scr?A.scr(L.scr):null;if(S)px.set(S.px);if(under&&under.pal&&!L.scr)pal=A.pal(L.pal)?pal:under.pal;
  const hide=new Set(state.hide||[]),T=state.texts||{},tx=(it,i,d)=>T[it.name+'#'+i]!==undefined?T[it.name+'#'+i]:T[i]!==undefined?T[i]:T[it.name]!==undefined&&it.type!==1?T[it.name]:d;
  L.items.forEach((it,i)=>{if(hide.has(i))return;
    if(it.type===4||it.type===5){const P=A.pics(it.file),p=P&&(P[it.frame||0]||P[0]);if(p)blit(px,p,it.x+Math.floor((it.w-p.w)/2),it.y+Math.floor((it.h-p.h)/2));}   /* centred in its place, rounded down (as seen in DOSBox) */
    else if(it.type===8){const B=LOOKS.box[it.look]||LOOKS.box[2020];if(B.fill<0)return;rect(px,it.x,it.y,it.w,it.h,B.fill);if(B.rings)B.rings.forEach((r,k)=>ring(px,it.x+k,it.y+k,it.w-2*k,it.h-2*k,r));else ring(px,it.x,it.y,it.w,it.h,[B.top,B.side,B.bottom,B.side]);}   /* 2030 sunken, two rings (as seen in DOSBox) */
    else if(it.type===6){rect(px,it.x,it.y+Math.floor(it.h/2),it.w>it.h?it.w:1,it.w>it.h?1:it.h,it.colour||168);}
    else if(it.type===2){const K=Object.assign({},LOOKS.words[it.look]||LOOKS.words[1000]);const wd=tx(it,i,/^(This should not be here|War patrol briefing|Dialog Title|Ship description|SHIP NAME)$/.test(it.text||'')?'':it.text||'');if(wd)words(A,px,K,wd,it,[it.x,it.y,Math.min(W,it.x+it.w+40),it.y+it.h+2]);}
    else if(it.type===1||it.type===17||it.type===14){const B=LOOKS.button[it.look]||LOOKS.button[it.type===17?3000:2000],dn=state.down===i||(it.type===14&&false);
      if(B.invisible)return;   /* 1004: a place to press over a picture, drawn by the picture itself (VPBUTTON.BMP's pad) */
      const off=state.disabled&&state.disabled.includes(it.name);
      if(it.type===14&&(it.flags===2||it.flags===3)){   /* the realism screen's boxes (as seen in DOSBox): a 14 pixel box to tick, beside a button of 119 (flags 2 the box on the left, 3 on the right) */
        const on=state.checks&&state.checks[it.name]!==undefined?state.checks[it.name]:it.checked,left=it.flags===2,bx=left?it.x:it.x+121,by=it.y+2,ux=left?it.x+18:it.x;
        rect(px,bx,by,14,1,196);rect(px,bx+1,by,12,1,194);rect(px,bx,by+13,14,1,187);for(let k=1;k<13;k++){rect(px,bx,by+k,1,1,198);rect(px,bx+13,by+k,1,1,198);}
        ring(px,bx+1,by+1,12,12,[196,196,196,196]);ring(px,bx+2,by+2,10,10,[187,198,194,198]);rect(px,bx+3,by+3,8,8,196);
        if(on){const X=['PPAJJAPP','PPPAAPPP','APPPPPPA','JAPPPPAJ','JAPPPPAJ','APPPPPPA','PPPAAPPP','PPAJJAPP'];for(let j=0;j<8;j++)for(let i=0;i<8;i++){const c=X[j][i];if(c!=='J')rect(px,bx+3+i,by+3+j,1,1,c==='P'?202:180);}}
        const U=LOOKS.button[2000],V=dn&&U.down?Object.assign({},U,U.down):U;rect(px,ux,it.y,119,it.h,V.face);V.rings.forEach((r,k)=>ring(px,ux+k,it.y+k,119-2*k,it.h-2*k,r));
        words(A,px,{button:true,font:V.font,engraved:V.engraved,dx:V.dx||0,dy:V.dy||0,ink:V.ink},it.text,{x:ux,y:it.y,w:119,h:it.h,flags:1},[ux+1,it.y+1,ux+118,it.y+it.h-1]);return;}
      if(B.check){const on=state.checks&&state.checks[it.name]!==undefined?state.checks[it.name]:it.checked;const bx=it.x,by=it.y+Math.floor((it.h-9)/2);
        rect(px,bx,by,9,9,180);ring(px,bx,by,9,9,[176,176,191,191]);if(on){for(let k=0;k<5;k++){rect(px,bx+2+k,by+2+k,1,1,146);rect(px,bx+6-k,by+2+k,1,1,146);}}
        const K={font:'sw_sml4.fnt',ink:B.ink};words(A,px,K,it.text,{x:bx+12,y:it.y,w:it.w-12,h:it.h,flags:0});return;}
      const V=dn&&B.down?Object.assign({},B,B.down):B;rect(px,it.x,it.y,it.w,it.h,V.face);V.rings.forEach((r,k)=>ring(px,it.x+k,it.y+k,it.w-2*k,it.h-2*k,r));
      let wd=it.type===17?(state.picks&&state.picks[it.name]!==undefined?((A.words(it.list)||[])[state.picks[it.name]]||it.text):it.text):tx(it,i,it.text||'');
      if(wd)words(A,px,{button:true,font:V.font,engraved:V.engraved,dx:V.dx||0,dy:V.dy||0,ink:off?[0,198,197,198]:state.hover===i&&!dn?V.ink.map((c,k)=>k===2&&c>0?c+1:c):V.ink},wd,Object.assign({},it,{flags:1}),[it.x+1,it.y+1,it.x+it.w-1,it.y+it.h-1]);}
    else if(it.type===9){const Ls=state.lists&&state.lists[it.name];if(!Ls)return;const F=fontOf(A,'sw_sml4.fnt'),rh=it.look===1010?9:F?F.h:10;   /* 1010 the tight list (rows of 9, as seen in DOSBox) */
      Ls.rows.slice(Ls.top||0).forEach((r,k)=>{const y=it.y+1+k*rh,sel=(Ls.top||0)+k===Ls.sel;if(y+rh>it.y+it.h+1)return;if(sel)rect(px,it.x,y,it.w,rh,176);text(A,px,'sw_sml4.fnt',r,it.x+3,y,sel?[0,187,182,193]:[0,188,184,178],{clip:[it.x,it.y,it.x+it.w,it.y+it.h+1]});});}   /* a row lit pale, its words dark (as seen in DOSBox) */
    else if(it.type===15){const wd=tx(it,i,'');rect(px,it.x,it.y,it.w,it.h,180);text(A,px,'sw_sml4.fnt',wd+(state.caret===i?'_':''),it.x+2,it.y+1,[0,188,176,178],{clip:[it.x,it.y,it.x+it.w,it.y+it.h]});}});
  if(state.after)state.after(px,pal);
  return {px,pal};}
function hit(L,x,y,kinds){kinds=kinds||[1,14,17,9,15];for(let i=L.items.length-1;i>=0;i--){const it=L.items[i];if(!kinds.includes(it.type))continue;if(x>=it.x&&y>=it.y&&x<it.x+it.w&&y<it.y+it.h)return i;}return -1;}
/* the picture as RGBA, for the page or a test */
function rgba(D,out){out=out||new Uint8ClampedArray(W*H*4);for(let i=0;i<W*H;i++){const c=D.px[i]*4;out[i*4]=D.pal[c];out[i*4+1]=D.pal[c+1];out[i*4+2]=D.pal[c+2];out[i*4+3]=255;}return out;}
const api={assets,layout,draw,hit,text,measure,rect,ring,blit,rgba,LOOKS,W,H};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAotdShell=api;
})(typeof window!=='undefined'?window:globalThis);
