/* Rabblings engine: Quarantine's 320x200 screen. Our own code.
   An indexed picture with a palette, drawn to a canvas. Colour 0 of a sprite is see-through; the screen can fade
   to black like the game's palette fades, and the 3D view shows through wherever a "hole" colour is left. */
(function(root){
'use strict';
const W=320,H=200;
function Screen(canvas){
  const g=canvas.getContext('2d'),img=g.createImageData(W,H);
  const s={px:new Uint8Array(W*H),pal:new Uint8Array(768),bright:1,hole:-1,canvas,
    clear(c=0){s.px.fill(c);},
    setPal(p){s.pal.set(p.subarray?p.subarray(0,768):p);},
    /* a whole picture (IMG or FLI frame) at x,y */
    pic(p,x=0,y=0,opt={}){const {w,h,px}=p,key=opt.key===undefined?-1:opt.key;
      for(let j=0;j<h;j++){const yy=y+j;if(yy<0||yy>=H)continue;
        for(let i=0;i<w;i++){const xx=x+i;if(xx<0||xx>=W)continue;const v=px[j*w+i];if(v===key)continue;s.px[yy*W+xx]=v;}}},
    /* a sprite: colour 0 is see-through */
    spr(p,x,y){if(p)s.pic(p,x,y,{key:0});},
    rect(x,y,w,h,c){for(let j=Math.max(0,y);j<Math.min(H,y+h);j++)s.px.fill(c,j*W+Math.max(0,x),j*W+Math.min(W,x+w));},
    /* text in one of the game's sprite fonts; glyph = character code - first. Returns the width drawn. */
    text(font,str,x,y,opt={}){if(!font)return 0;const first=opt.first===undefined?32:opt.first,gap=opt.gap===undefined?1:opt.gap,space=opt.space||4;let cx=x;
      for(const ch of str){const k=ch.charCodeAt(0)-first;const p=font[k];if(ch===' '||!p){cx+=space;continue;}
        if(opt.colour!==undefined){for(let j=0;j<p.h;j++)for(let i=0;i<p.w;i++)if(p.px[j*p.w+i]&&x>=0){const xx=cx+i,yy=y+j;if(xx>=0&&xx<W&&yy>=0&&yy<H)s.px[yy*W+xx]=opt.colour;}}
        else s.spr(p,cx,y);cx+=p.w+gap;}
      return cx-x;},
    measure(font,str,opt={}){if(!font)return 0;const first=opt.first===undefined?32:opt.first,gap=opt.gap===undefined?1:opt.gap,space=opt.space||4;let w=0;
      for(const ch of str){const p=font[ch.charCodeAt(0)-first];w+=ch===' '||!p?space:p.w+gap;}return w;},
    present(){const d=img.data,b=s.bright,P=s.pal,X=s.px,hole=s.hole;
      for(let i=0;i<W*H;i++){const v=X[i],o=i*4;if(v===hole){d[o+3]=0;continue;}d[o]=P[v*3]*b;d[o+1]=P[v*3+1]*b;d[o+2]=P[v*3+2]*b;d[o+3]=255;}
      g.putImageData(img,0,0);}};
  return s;}
const api={Screen,W,H};
if(typeof module!=='undefined')module.exports=api;else root.QSCREEN=api;
})(typeof window!=='undefined'?window:globalThis);
