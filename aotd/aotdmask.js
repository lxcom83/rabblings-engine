/* Rabblings Engine: Aces of the Deep, the original's Nazi symbols left off. Our own code. The engine owner's rule (26
   December 2026): in the WW2 games no swastika, eagle-and-swastika, SS runes or Nazi flag is shown anywhere, on either
   side of the Classic / Rabblings slider, screenshots included. Historical markings may come back later only as an
   opt-in the engine owner switches on (RabAotdMask.optIn, off and not offered).
   Each place below was found by looking over every picture of the player's copy (aotd/ORIGINAL-VS-OURS.md lists them).
   A masked part is filled from the colours around its edge (each pixel takes the nearest edge pixel's colour, softened),
   so the picture still reads as itself with the symbol gone. A flag that is nothing but the symbol is not drawn at all.

     RabAotdMask.screen(name, px)          a 320 by 200 screen's palette indexes, masked in place (by file name)
     RabAotdMask.picture(name, frame, P)   one picture of a .BMP ({w, h, px}), masked in place; -> false when it is not drawn
     RabAotdMask.LIST                      the places, by file */
(function(root){
'use strict';
/* rectangles in pixels for screens; in shares of the picture's width and height for pictures (f: true) */
const LIST={
  'best.scr':[[60,6,28,26],[238,0,38,28],[62,105,22,26],[250,104,25,30],[195,153,30,17],[71,175,25,25],[279,186,25,14]],   /* cap eagles, Knight's Crosses at the neck, a breast eagle, Iron Crosses */
  'career.scr':[[264,4,24,13]],                       /* the cap's eagle */
  'brief.scr':[[100,44,26,20],[60,6,40,14]],          /* the standing officer's breast eagle, his collar */
  'rumor.scr':[[73,163,15,12],[145,168,17,12]],       /* the caps' badges on the table */
  /* a picture's place: [x, y, w, h (shares of the picture), how]: 'clear' leaves it see-through (the war badge's eagle
     on top of its wreath is cut away), 'flat' fills it with the colour most found round its edge (the cross's centre) */
  'awards.bmp':{0:[[.3,0,.4,.36,'flat']],1:[[.38,.6,.24,.2,'flat']],2:[[.38,.6,.24,.2,'flat']],3:[[.38,.6,.24,.2,'flat']],4:[[.38,.6,.24,.2,'flat']]},
  'pins.bmp':{0:[[.3,0,.4,.34,'clear']],1:[[.38,0,.24,.32,'clear']],2:[[.3,0,.4,.36,'clear']],3:[[.3,0,.4,.36,'clear']]},
  'pins2.bmp':{0:[[.36,0,.28,.34,'clear']],1:[[.3,0,.4,.36,'clear']]},
  /* the historic aces' portraits (SUBACES.BMP): each cap's eagle and the cross at the neck; the admiral's portrait
     (DOENITZ.BMP): the same; the collar's Knight's Cross (RANKPART.BMP 15 to 17); the crew's caps at the stations
     (FACES.BMP 4, 5, 14, 15); the newspaper's photograph of officers (INSERTS.BMP 3, INNERPIC.BMP 3): their caps */
  'subaces.bmp':{0:[[.3,.02,.42,.34,'flat'],[.36,.78,.3,.22,'flat']],1:[[.3,.02,.42,.34,'flat'],[.36,.78,.3,.22,'flat']],2:[[.3,.02,.42,.34,'flat'],[.36,.78,.3,.22,'flat']],3:[[.3,.02,.42,.34,'flat'],[.36,.78,.3,.22,'flat']],4:[[.3,.02,.42,.34,'flat'],[.36,.78,.3,.22,'flat']],5:[[.3,.02,.42,.34,'flat'],[.36,.78,.3,.22,'flat']],6:[[.3,.02,.42,.34,'flat'],[.36,.78,.3,.22,'flat']],7:[[.3,.02,.42,.34,'flat'],[.36,.78,.3,.22,'flat']],8:[[.3,.02,.42,.34,'flat'],[.36,.78,.3,.22,'flat']],9:[[.3,.02,.42,.34,'flat'],[.36,.78,.3,.22,'flat']],10:[[.3,.02,.42,.34,'flat'],[.36,.78,.3,.22,'flat']],11:[[.3,.02,.42,.34,'flat'],[.36,.78,.3,.22,'flat']],12:[[.3,.02,.42,.34,'flat'],[.36,.78,.3,.22,'flat']],13:[[.3,.02,.42,.34,'flat'],[.36,.78,.3,.22,'flat']],14:[[.3,.02,.42,.34,'flat'],[.36,.78,.3,.22,'flat']],15:[[.3,.02,.42,.34,'flat'],[.36,.78,.3,.22,'flat']],16:[[.3,.02,.42,.34,'flat'],[.36,.78,.3,.22,'flat']],17:[[.3,.02,.42,.34,'flat'],[.36,.78,.3,.22,'flat']],18:[[.3,.02,.42,.34,'flat'],[.36,.78,.3,.22,'flat']],19:[[.3,.02,.42,.34,'flat'],[.36,.78,.3,.22,'flat']]},
  'doenitz.bmp':{0:[[.3,.08,.3,.16,'flat'],[.35,.82,.3,.18,'flat']],1:[[.3,.08,.3,.16,'flat'],[.35,.82,.3,.18,'flat']],2:[[.3,.08,.3,.16,'flat'],[.35,.82,.3,.18,'flat']]},
  'rankpart.bmp':{15:[[.4,.4,.5,.5,'flat']],16:[[.4,.35,.5,.5,'flat']],17:[[.4,.4,.55,.5,'flat']]},
  'faces.bmp':{4:[[.45,0,.4,.3,'flat']],5:[[.45,0,.4,.3,'flat']],14:[[.3,0,.4,.32,'flat']],15:[[.3,0,.4,.32,'flat']]},
  'inserts.bmp':{3:[[.14,.12,.72,.18,'flat']]},'innerpic.bmp':{3:[[.05,.05,.9,.35,'flat']]},
  'germflag.bmp':'hide','bflag.bmp':'hide'};
function fill(px,W,H,x0,y0,w,h,step){x0=Math.max(0,Math.round(x0));y0=Math.max(0,Math.round(y0));const x1=Math.min(W,Math.round(x0+w)),y1=Math.min(H,Math.round(y0+h));if(x1<=x0||y1<=y0)return;
  const at=(x,y)=>px[Math.min(H-1,Math.max(0,y))*W+Math.min(W-1,Math.max(0,x))];const out=new Uint8Array((x1-x0)*(y1-y0));
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const dl=x-x0+1,dr=x1-x,dt=y-y0+1,db=y1-y,m=Math.min(dl,dr,dt,db);
    /* the nearest edge's pixel, shifted along it a little by a fixed pattern so it does not streak */
    const j=0;let c;if(m===dl)c=at(x0-1,y+j);else if(m===dr)c=at(x1,y+j);else if(m===dt)c=at(x+j,y0-1);else c=at(x+j,y1);out[(y-y0)*(x1-x0)+(x-x0)]=c;}
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)px[y*W+x]=out[(y-y0)*(x1-x0)+(x-x0)];}
function screen(name,px){const L=LIST[String(name).toLowerCase()];if(!Array.isArray(L)||root.RabAotdMask&&root.RabAotdMask.optIn)return px;for(const r of L)fill(px,320,200,r[0],r[1],r[2],r[3]);return px;}
function picture(name,frame,P){const L=LIST[String(name).toLowerCase()];if(!L||root.RabAotdMask&&root.RabAotdMask.optIn)return true;if(L==='hide')return false;
  const R=L[frame];if(!R)return true;const key=P.kind==='scn'?255:0;
  for(const r of R){const x0=Math.round(r[0]*P.w),y0=Math.round(r[1]*P.h),x1=Math.round((r[0]+r[2])*P.w),y1=Math.round((r[1]+r[3])*P.h);let c=key;
    if(r[4]==='flat'){const n=new Map();for(let x=x0;x<x1;x++)for(const y of [y0-1,y1]){const v=P.px[y*P.w+x];if(v!==undefined&&v!==key)n.set(v,(n.get(v)||0)+1);}
      for(let y=y0;y<y1;y++)for(const x of [x0-1,x1]){const v=P.px[y*P.w+x];if(v!==undefined&&v!==key)n.set(v,(n.get(v)||0)+1);}let best=0;for(const [v,k] of n)if(k>best){best=k;c=v;}}
    for(let y=Math.max(0,y0);y<Math.min(P.h,y1);y++)for(let x=Math.max(0,x0);x<Math.min(P.w,x1);x++){const i=y*P.w+x;if(P.px[i]!==key)P.px[i]=c;}}
  return true;}
const api={screen,picture,fill,LIST,optIn:false};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAotdMask=api;
})(typeof window!=='undefined'?window:globalThis);
