/* Rabblings Engine: Aces of the Deep, the original's Nazi symbols left off. Our own code. The engine owner's rule (26
   December 2026): in the WW2 games no swastika, eagle-and-swastika, SS runes or Nazi flag is shown anywhere, on either
   side of the Classic / Rabblings slider, screenshots included. Historical markings are the player's own opt-in
   (the Rabblings menu's Markings: Plain / Historical, off by default and never moved by the slider: RabAotdMask.optIn).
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
  'subaces.bmp':{0:[[0.38,0.01,0.21,0.32,'flat'],[0.44,0.92,0.14,0.08,'flat']],1:[[0.31,0.01,0.22,0.27,'flat'],[0.42,0.85,0.15,0.15,'flat']],2:[[0.39,0.01,0.22,0.25,'flat'],[0.12,0.86,0.16,0.14,'flat']],3:[[0.45,0.01,0.20,0.31,'flat'],[0.48,0.90,0.14,0.10,'flat']],4:[[0.50,0.88,0.15,0.12,'flat']],5:[[0.27,0.01,0.22,0.30,'flat'],[0.24,0.86,0.16,0.14,'flat']],6:[[0.33,0.01,0.22,0.29,'flat'],[0.58,0.88,0.15,0.12,'flat']],7:[[0.55,0.01,0.22,0.31,'flat'],[0.60,0.88,0.15,0.12,'flat']],8:[[0.41,0.90,0.15,0.10,'flat']],9:[[0.39,0.01,0.22,0.31,'flat'],[0.43,0.88,0.15,0.12,'flat']],10:[[0.37,0.01,0.22,0.30,'flat'],[0.45,0.88,0.15,0.12,'flat']],11:[[0.38,0.01,0.24,0.25,'flat']],12:[[0.47,0.90,0.15,0.10,'flat']],13:[[0.27,0.01,0.22,0.28,'flat'],[0.37,0.88,0.15,0.12,'flat']],14:[[0.15,0.01,0.22,0.37,'flat'],[0.45,0.88,0.15,0.12,'flat']],15:[[0.54,0.88,0.15,0.12,'flat']],16:[[0.13,0.01,0.34,0.30,'flat'],[0.39,0.86,0.15,0.14,'flat']],17:[[0.25,0.01,0.22,0.30,'flat'],[0.35,0.86,0.15,0.14,'flat']],18:[[0.37,0.01,0.22,0.33,'flat'],[0.43,0.90,0.15,0.10,'flat']],19:[[0.38,0.01,0.24,0.25,'flat']]},   /* each commander's cap badge and collar cross, placed on each picture (round 10) */
  'doenitz.bmp':{0:[[.3,.08,.3,.16,'flat'],[.35,.82,.3,.18,'flat']],1:[[.3,.08,.3,.16,'flat'],[.35,.82,.3,.18,'flat']],2:[[.3,.08,.3,.16,'flat'],[.35,.82,.3,.18,'flat']]},
  'rankpart.bmp':{15:[[.65,.48,.16,.17,'flat']],16:[[.64,.45,.16,.17,'flat']],17:[[.66,.49,.15,.16,'flat']]},   /* the collar's cross: its middle only (round 13, placed on the uniform as now read) */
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
/* the CD's On-Line Manual's photographs (aotd/aotdolm.js; RESOURCE.000's pictures by number): every one the manual's pages
   show was looked over (28 Dec 2026, OLM_CHECKED). Caps' eagles, Knight's and Iron Crosses, breast eagles, the war badge's
   eagle, flags that may be the war ensign are filled from the colours round them (rectangles in shares of the picture's
   width and height); 'omit': mostly such a symbol (the Knight's Cross citations with their eagle, the war badge, a book
   cover under a swastika title, a photograph of Hitler, the Hall of Fame painting), not shown. A picture not looked over is
   not shown either. */
const OLM={30:[[0.65,0.09,0.06,0.14]],
  32:[[0.49,0.13,0.14,0.12],[0.41,0.79,0.17,0.17]],
  34:[[0.41,0.06,0.12,0.13],[0.3,0.06,0.1,0.11],[0.0,0.07,0.09,0.1]],
  56:[[0.43,0.09,0.14,0.1]],
  58:[[0.38,0.1,0.16,0.11]],
  96:[[0.37,0.07,0.22,0.17],[0.41,0.85,0.25,0.15]],
  100:'omit',
  104:[[0.42,0.13,0.14,0.12],[0.44,0.5,0.15,0.13]],
  106:[[0.42,0.86,0.17,0.12]],
  112:[[0.36,0.39,0.16,0.14],[0.14,0.64,0.18,0.13],[0.55,0.79,0.16,0.21],[0.14,0.77,0.16,0.2]],
  154:[[0.33,0.04,0.15,0.11],[0.09,0.51,0.15,0.12],[0.6,0.4,0.16,0.12],[0.44,0.54,0.13,0.12]],
  160:[[0.47,0.03,0.19,0.2],[0.51,0.74,0.13,0.15],[0.25,0.82,0.11,0.11]],
  166:[[0.42,0.0,0.18,0.13],[0.27,0.71,0.2,0.16]],
  172:[[0.92,0.44,0.08,0.13]],
  174:[[0.19,0.37,0.1,0.08],[0.47,0.36,0.1,0.08],[0.67,0.39,0.1,0.08]],
  188:[[0.0,0.13,0.26,0.13],[0.59,0.24,0.21,0.11]],
  204:[[0.83,0.0,0.1,0.15]],
  206:[[0.24,0.23,0.13,0.11],[0.69,0.05,0.18,0.14],[0.54,0.14,0.12,0.11]],
  270:[[0.6,0.21,0.11,0.08]],
  534:[[0.04,0.0,0.19,0.19],[0.76,0.0,0.2,0.19]],
  536:'omit',
  538:[[0.04,0.0,0.19,0.19],[0.76,0.0,0.2,0.19]],
  541:[[0.58,0.82,0.40,0.17]],
  543:[[0.79,0.0,0.13,0.09]],
  544:'omit',
  545:'omit',
  546:'omit',
  547:'omit',
  548:'omit',
  550:'omit',
  559:[[0.09,0.07,0.13,0.15]],
  604:[[0.26,0.0,0.09,0.08]]};
const OLM_CHECKED=new Set([30, 32, 34, 38, 40, 42, 44, 46, 48, 50, 52, 54, 55, 56, 58, 60, 62, 64, 66, 72, 74, 76, 78, 80, 84, 86, 88, 90, 92, 94, 96, 98, 99, 100, 102, 104, 106, 108, 110, 112, 114, 116, 118, 120, 122, 124, 126, 128, 130, 132, 134, 136, 138, 140, 142, 144, 146, 148, 150, 152, 154, 156, 158, 160, 162, 164, 166, 168, 170, 172, 174, 178, 180, 182, 184, 186, 188, 190, 192, 194, 196, 198, 200, 202, 204, 206, 208, 210, 220, 230, 240, 250, 270, 280, 283, 284, 287, 288, 289, 290, 403, 405, 410, 412, 419, 421, 423, 424, 425, 427, 428, 433, 435, 436, 450, 453, 507, 508, 509, 510, 511, 512, 513, 514, 516, 517, 519, 520, 521, 522, 523, 524, 526, 527, 528, 529, 530, 531, 532, 534, 535, 536, 537, 538, 539, 540, 541, 542, 543, 544, 545, 546, 547, 548, 550, 551, 552, 553, 554, 555, 556, 557, 558, 559, 560, 561, 562, 563, 564, 565, 600, 601, 602, 603, 604, 605, 606, 607, 608, 609, 610, 611, 612, 613, 615, 616, 617]);
/* the manual's whole screens (RESOURCE.000 kind 1: its menus' backgrounds, the maps, the interviewed commanders, the credits,
   the U-boat's two sides): all thirty looked over (28 Dec 2026): none shows a Nazi symbol; 1111 is another game's screen,
   not the manual's, and is not shown */
const OLM_SCREENS=new Set([1,2,3,4,5,6,7,10,12,20,21,22,23,24,25,26,27,28,40,41,42,43,44,45,46,47,111,300,301]);
const olmScreen=n=>OLM_SCREENS.has(n);
function photo(n,P){if(!OLM_CHECKED.has(n))return false;const m=OLM[n];if(m==='omit')return false;if(!m)return true;
  for(const [fx,fy,fw,fh] of m)rgbaFill(P,Math.round(fx*P.w),Math.round(fy*P.h),Math.max(1,Math.round(fw*P.w)),Math.max(1,Math.round(fh*P.h)));return true;}
/* a rectangle of an RGBA picture filled from its edges: each pixel the blend of the four edge pixels in its row and column,
   by nearness, then softened */
function rgbaFill(P,x0,y0,w,h){const W=P.w,H=P.h,d=P.rgba;x0=Math.max(0,x0);y0=Math.max(0,y0);const x1=Math.min(W-1,x0+w),y1=Math.min(H-1,y0+h);
  const at=(x,y,c)=>d[(Math.min(H-1,Math.max(0,y))*W+Math.min(W-1,Math.max(0,x)))*4+c];
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const l=x-x0+1,r=x1-x+1,t=y-y0+1,b=y1-y+1,wl=1/l,wr=1/r,wt=1/t,wb=1/b,s=wl+wr+wt+wb;
    for(let c=0;c<3;c++)d[(y*W+x)*4+c]=(at(x0-1,y,c)*wl+at(x1+1,y,c)*wr+at(x,y0-1,c)*wt+at(x,y1+1,c)*wb)/s;d[(y*W+x)*4+3]=255;}
  for(let pass=0;pass<2;pass++)for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)for(let c=0;c<3;c++){let s=0,n=0;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const X=x+i,Y=y+j;if(X<0||Y<0||X>=W||Y>=H)continue;s+=d[(Y*W+X)*4+c];n++;}d[(y*W+x)*4+c]=s/n;}}
let api_setPal;
/* the ceremonies' films (round 10): the crosses' centres (each frame: the box round the brightest part of the film's lower part,
   its middle quarter filled with the frame's own darkest colour), the rank film's breast eagle and collar cross (fixed boxes) */
const FILM_CROSS={'medal.dda':.45,'cross2.dda':.57,'clover2.dda':.57,'swords2.dda':.57,'diamond.dda':.57};
const FILM_BOX={'rank.dda':[[84,107,59,26],[176,41,14,16]]};   /* round 13, on the film as now read (x from its box's left, 22 on the screen): the
   breast eagle whole, the collar cross's middle only (as the medals' crosses) */
function film(name,D){name=String(name).toLowerCase();if(api.optIn||!D||!D.frames)return D;const W=D.w,H=D.h;
  const dark=f=>{const c=new Map();for(const v of f)c.set(v,(c.get(v)||0)+1);let best=f[0],n=-1;for(const [v,k] of c)if(k>n){n=k;best=v;}return best;};
  if(FILM_BOX[name])for(const f of D.frames){const d=dark(f);for(const [x,y,w,h] of FILM_BOX[name]){const at=(i,j)=>i>=0&&j>=0&&i<W&&j<H?f[j*W+i]:d,o=f.slice();
      for(let j=y;j<Math.min(H,y+h);j++)for(let i=x;i<Math.min(W,x+w);i++){const l=i-x+1,r=x+w-i,t=j-y+1,b=y+h-j,m=Math.min(l,r,t,b);   /* each pixel takes the colour just outside the box's nearest edge */
        f[j*W+i]=m===l?o[j*W+x-1]!==undefined&&x>0?o[j*W+x-1]:d:m===r?at(x+w,j):m===t?at(i,y-1):at(i,y+h);}}}
  if(FILM_CROSS[name]!==undefined){const y0=Math.floor(H*FILM_CROSS[name]);for(const f of D.frames){const d=dark(f);
      let x0=W,x1=-1,ya=H,yb=-1,n=0;for(let y=y0;y<H;y++)for(let x=0;x<W;x++){const v=f[y*W+x];if(v&&v!==d&&lum(v)>LUM_T){n++;if(x<x0)x0=x;if(x>x1)x1=x;if(y<ya)ya=y;if(y>yb)yb=y;}}
      if(n<8)continue;const cx=(x0+x1)>>1,cy=(ya+yb)>>1,r=Math.max(3,Math.round(Math.min(x1-x0,yb-ya)*.13));
      for(let y=cy-r;y<=cy+r;y++)for(let x=cx-r;x<=cx+r;x++)if(x>=0&&y>=0&&x<W&&y<H)f[y*W+x]=d;}}
  return D;}
let LUMS=null,LUM_T=1e9;const lum=v=>LUMS?LUMS[v]:0;
api_setPal=pal=>{LUMS=new Float32Array(256);let mx=0;for(let i=0;i<256;i++){LUMS[i]=pal[i*4]*.3+pal[i*4+1]*.59+pal[i*4+2]*.11;mx=Math.max(mx,LUMS[i]);}LUM_T=mx*.45;};
const api={screen,picture,fill,LIST,photo,OLM,OLM_CHECKED,OLM_SCREENS,olmScreen,film,filmPal:p=>api_setPal(p),optIn:false};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAotdMask=api;
})(typeof window!=='undefined'?window:globalThis);
