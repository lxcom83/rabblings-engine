// Rabblings engine — shared sprite/texture upscalers. Pure canvas in, canvas out, no THREE needed.
// Several options so the look can be tuned per game and per taste (Xeen already had one; this generalises it).
// Modes: 'orig' (nearest, raw pixels) · 'smooth' (bilinear) · 'scale2x'/'scale4x' (EPX/Scale2x — keeps hard edges,
// rounds the stair-steps). More algorithms (xBR, HQx) can slot in behind the same apply() call later.
(function(root){
'use strict';
const MODES=[['orig','Original pixels'],['smooth','Smooth (bilinear)'],['scale2x','Scale2x (crisp)'],['scale4x','Scale4x (crisp)']];

function canvasOf(img){ // accept a canvas or an image/bitmap
  if(img.getContext)return img;
  const c=document.createElement('canvas');c.width=img.width;c.height=img.height;c.getContext('2d').drawImage(img,0,0);return c;}

// EPX / Scale2x: each pixel becomes 2x2; a sub-pixel copies a neighbour only where a clean diagonal edge is found.
function scale2x(src){
  const w=src.width,h=src.height,sd=src.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data;
  const out=document.createElement('canvas');out.width=w*2;out.height=h*2;
  const octx=out.getContext('2d'),od=octx.createImageData(w*2,h*2),o=od.data;
  const at=(x,y)=>((y<0?0:y>=h?h-1:y)*w+(x<0?0:x>=w?w-1:x))*4;
  const key=(x,y)=>{const i=at(x,y);return sd[i]*16777216+sd[i+1]*65536+sd[i+2]*256+sd[i+3];};
  const put=(X,Y,si)=>{const i=(Y*(w*2)+X)*4;o[i]=sd[si];o[i+1]=sd[si+1];o[i+2]=sd[si+2];o[i+3]=sd[si+3];};
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const P=at(x,y),A=at(x,y-1),B=at(x+1,y),C=at(x-1,y),D=at(x,y+1);
    const kA=key(x,y-1),kB=key(x+1,y),kC=key(x-1,y),kD=key(x,y+1);
    let e0=P,e1=P,e2=P,e3=P;
    if(kC===kA&&kC!==kD&&kA!==kB)e0=A;
    if(kA===kB&&kA!==kC&&kB!==kD)e1=B;
    if(kD===kC&&kD!==kB&&kC!==kA)e2=C;
    if(kB===kD&&kB!==kA&&kD!==kC)e3=D;
    put(2*x,2*y,e0);put(2*x+1,2*y,e1);put(2*x,2*y+1,e2);put(2*x+1,2*y+1,e3);}
  octx.putImageData(od,0,0);return out;}

function bilinear(src,factor){const f=factor||2,w=src.width,h=src.height;
  const out=document.createElement('canvas');out.width=w*f;out.height=h*f;const c=out.getContext('2d');
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(src,0,0,w*f,h*f);return out;}

// apply(image|canvas, mode) → a canvas at the mode's resolution.
function apply(img,mode){const src=canvasOf(img);
  if(mode==='smooth')return bilinear(src,2);
  if(mode==='scale2x')return scale2x(src);
  if(mode==='scale4x')return scale2x(scale2x(src));
  return src; /* 'orig' */}

/* The same choice of picture style for every game's Rabblings menu (ui/menu.js, a `settings` entry): some like one, some another.
   get() -> 'orig', 'scale2x', 'scale4x' or 'smooth'; set(v) keeps it and shows it, with the game's Pictures option on Sharper
   (on Original for 'orig'). under: the name of that option, so that it sits behind its Customise button. */
const STYLES=[['orig','Original'],['scale2x','Crisp'],['scale4x','Finer'],['smooth','Smooth']];
const styleOf=v=>STYLES.some(s=>s[0]===v&&v!=='orig')?v:'scale2x';
function setting(o){return {id:o.id||'pictureStyle',tab:o.under?'how':'sound',under:o.under,label:o.label||'Picture style',type:'choice',options:o.styles||STYLES,def:o.def||'orig',turns:o.turns||(v=>v==='orig'?'c':'r'),get:o.get,set:o.set,
  note:o.note||'How pictures are made larger. Crisp rounds the corners and keeps hard edges, Finer does it twice, Smooth blends the pixels.'};}
const api={MODES,STYLES,styleOf,setting,apply,scale2x,bilinear};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabUpscale=api;
})(typeof window!=='undefined'?window:globalThis);
