/* Rabblings Engine: Aces Over Europe, the cockpit seen from the pilot's seat. Our own code, written from the game's files.
   Nothing of the game is stored here: the struts, the panel, the dials and their places come from the player's own copy.

     RabAcesPit.script(bytes)        -> {palette, views: [[{file, frame, x, y, flip}]]}   an aircraft's .TTM: the pictures each
                                        cockpit view is put together from; views[0] is the view ahead
     RabAcesPit.compose(files, id)   -> {w: 320, h: 200, px (palette indexes, 0 see-through), pal, gauges, borrowed}   the view ahead
                                        with its instrument faces on it; gauges from RabAces.gauges, each with its needle's pivot on
                                        the screen; borrowed names the aircraft whose panel a bomber without its own is given
     RabAcesPit.STAND_IN             -> those bombers and whose panel each has
     RabAcesPit.angle(kind, state)   -> where a needle points, degrees clockwise from twelve, or null for an instrument with no needle
                                        state: {mph, feet, climb (feet a minute), throttle 0..1, fuel 0..1}
     RabAcesPit.create(canvas, files, id) -> {draw(state), ok}   the page's hook: the cockpit on a canvas laid over the 3D view

   The game draws its cockpit in 2D on the 320 by 200 screen. A .TTM is a script of 16-bit codes, the low four bits the
   number of 16-bit arguments (15: a string, padded to an even length): F02F load a picture file into the chosen slot,
   1051 choose a slot, A504 x, y, picture, slot: draw it; A524 the same, mirrored left to right; 0FF0 ends a view.
   The first view that draws anything is the one ahead: struts, panel, gun sight. The .GAU then sets each instrument's
   face on it and gives its needle's pivot. The needles' sweeps are read by eye from the dials' own numbers; rpm follows
   the throttle and the fuel does not run down (the game's engine is not read yet). */
(function(root){
'use strict';
const D=root.RabDyn||require('../dynamix/files.js'),A=()=>root.RabAces||require('./aoefiles.js');
function script(bytes){const c=D.chunks(bytes).find(c=>c.tag==='TT3');if(!c)throw new Error('This cockpit script could not be read.');const u=D.packed(c.data),views=[],slots={};let p=0,slot=0,cur=[],palette=null;
  while(p+2<=u.length){const op=D.U16(u,p),n=op&15;p+=2;let a=[],s=null;if(n===15){s=D.text(u,p);p+=s.length+1;if(p&1)p++;}else for(let i=0;i<n;i++,p+=2)a.push(D.I16(u,p));
    if(op===0xf05f)palette=s.toLowerCase();else if(op===0x1051)slot=a[0];else if(op===0xf02f)slots[slot]=s.toLowerCase();
    else if((op===0xa504||op===0xa524)&&slots[a[3]])cur.push({file:slots[a[3]],frame:a[2],x:a[0],y:a[1],flip:op===0xa524});
    else if(op===0x0ff0){if(cur.length)views.push(cur);cur=[];}}
  if(cur.length)views.push(cur);return {palette,views};}
/* the five bombers other than the Mosquitos are not flown by the player in the game and have no cockpit of their own
   (no .TTM, .GAU or palette of theirs in any archive, checked). They are given the panel of the nearest aircraft that
   has one, from the game's own pictures: the Allied ones the twin-engined Mosquito VI's, the Ju 88 the twin-engined
   Me 262's (its German dials), each without the fighter's gun sight. */
const STAND_IN={JU_88:'ME_262',B26:'MOS_VI',B25_D:'MOS_VI',B17_G:'MOS_VI',B24_J:'MOS_VI'};
function compose(files,id){const R=A();let n=String(id).toLowerCase(),borrowed=null;
  if(!files.get(n+'.ttm')){const s=STAND_IN[String(id).toUpperCase()];if(!s||!files.get(s.toLowerCase()+'.ttm'))throw new Error('This aircraft has no cockpit of its own.');borrowed=s.toLowerCase();n=borrowed;}
  const sc=script(files.get(n+'.ttm')),px=new Uint8Array(64000),cache=new Map();
  const pics=f=>{if(!cache.has(f)){let P=[];try{P=R.pictures(files.get(f));}catch(e){}cache.set(f,P);}return cache.get(f);};
  const blit=(p,x,y,flip)=>{if(!p)return;for(let r=0;r<p.h;r++){const Y=y+r;if(Y<0||Y>=200)continue;for(let c=0;c<p.w;c++){const v=p.px[r*p.w+(flip?p.w-1-c:c)],X=x+c;if(v&&v!==255&&X>=0&&X<320)px[Y*320+X]=v;}}};
  for(const d of sc.views[0]||[])if(!(borrowed&&/^sight/.test(d.file)))blit(pics(d.file)[d.frame],d.x,d.y,d.flip);
  let g={list:[]};try{g=R.gauges(files.get(n+'.gau'));}catch(e){}
  for(const q of g.list){const P=pics(q.file);blit(P[q.frame]||P[0],q.x,q.y,false);q.px=q.x+q.cx;q.py=q.y+q.cy;}
  /* behind the panel the game shows nothing of the world: under the coaming (the first thing drawn in a column from row 85 down) what is still empty is black (colour 1 here, 0 being see-through) */
  for(let x=0;x<320;x++){let y=85;while(y<200&&!px[y*320+x])y++;for(;y<200;y++)if(!px[y*320+x])px[y*320+x]=1;}
  let pal=null;try{pal=R.palette(files.get(sc.palette||'aces.pal'));}catch(e){pal=R.palette(files.get('aces.pal'));}
  return {w:320,h:200,px,pal,gauges:g.list,script:sc,borrowed};}
/* the dials, read by eye: speed 0 at twelve and 500 mph most of the way round; rpm 0 to 100 in 300 degrees; height one turn
   to 10,000 feet; climb level at nine o'clock, 6,000 feet a minute a half turn up or down; fuel full at twelve, empty at six */
function angle(kind,s){if(kind===5)return Math.max(0,Math.min(520,s.mph||0))*.63;if(kind===2||kind===6)return (15+85*(s.throttle||0))*3;if(kind===3)return ((s.feet||0)%10000)*.036;
  if(kind===0)return 270+Math.max(-170,Math.min(170,(s.climb||0)/1000*28));if(kind===16)return 180-180*(s.fuel===undefined?1:s.fuel);return null;}
function create(canvas,files,id){let C=null;try{C=compose(files,id);}catch(e){return {ok:false,draw(){}};}
  canvas.width=320;canvas.height=200;const ctx=canvas.getContext('2d'),base=ctx.createImageData(320,200);
  for(let i=0;i<64000;i++){const c=C.px[i];base.data[i*4]=C.pal[c*4];base.data[i*4+1]=C.pal[c*4+1];base.data[i*4+2]=C.pal[c*4+2];base.data[i*4+3]=c?255:0;}
  function draw(s){ctx.putImageData(base,0,0);ctx.lineWidth=1;
    for(const q of C.gauges){const a=angle(q.kind,s);if(a===null||!q.cx)continue;const len=Math.max(4,Math.min(q.cx,q.cy)-6),r=a*Math.PI/180,c=q.colour;
      ctx.strokeStyle='rgb('+C.pal[c*4]+','+C.pal[c*4+1]+','+C.pal[c*4+2]+')';ctx.beginPath();ctx.moveTo(q.px+.5,q.py+.5);ctx.lineTo(q.px+.5+Math.sin(r)*len,q.py+.5-Math.cos(r)*len*.83);ctx.stroke();}}   /* the screen's pixels are taller than wide */
  return {ok:true,draw,cockpit:C};}
const api={script,compose,angle,create,STAND_IN};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAcesPit=api;
})(typeof window!=='undefined'?window:globalThis);
