/* Rabblings engine: a 256-colour picture to paint on, for games that were drawn that way: pictures with see-through colours, shadows that darken what is
   under them, swapped colours, glass and fading, letters and their shadow. Our own code, shared; no browser needed. A page shows the finished picture
   with render/field2d.js, or as it likes. Places are given down first, then across.
     const S=RabPaint8.surface(640,480)     {w, h, px, clip:[y0,x0,y1,x1]}
     S.setClip(y0,x0,y1,x1), S.whole(), S.fill(y0,x0,y1,x1,colour), S.grab(y0,x0,y1,x1) -> piece, S.put(piece, y, x)
     S.blit(picture, y, x, how)            picture: {w, h, stride, hy, hx (the dot that stands on y, x), px, type, parts}; type 5: colours 254 and 255 are special
                                           (below), 0: every dot is drawn, 9: put together from parts [{n, dy, dx}], which how.find(n) gives
                                           how: {mode, flip, remap, shade, level, tables, find}
     S.text(font, y, x, string, colour|rows, back)   font: as import/macfont.js gives; 256 colours = a table that changes what is underneath (shadow).
                                           y is the line the letters stand on -> the x after it
     RabPaint8.tables(palette)             the colour finder for fading pictures: {near(r,g,b), blend}
   Modes: 0 plain; 1 swapped colours, colour 254 is shadow; 3 plain, colour 254 is shadow; 15 all of it is shadow; 31 swap the colours underneath;
   63 see-through by level 0..8. Colour 255 is never drawn. (The numbers are those of Entomorph, for which it was made.) */
(function(root){
'use strict';
function surface(w,h){const px=new Uint8Array(w*h),S={w,h,px,clip:[0,0,h,w]};
  S.setClip=(y0,x0,y1,x1)=>{S.clip=[Math.max(0,y0|0),Math.max(0,x0|0),Math.min(h,y1|0),Math.min(w,x1|0)];};
  S.whole=()=>{S.clip=[0,0,h,w];};
  S.fill=(y0,x0,y1,x1,c)=>{const k=S.clip;y0=Math.max(y0,k[0]);x0=Math.max(x0,k[1]);y1=Math.min(y1,k[2]);x1=Math.min(x1,k[3]);for(let y=y0;y<y1&&x0<x1;y++)px.fill(c,y*w+x0,y*w+x1);};
  S.grab=(y0,x0,y1,x1)=>{y0=Math.max(0,y0);x0=Math.max(0,x0);y1=Math.min(h,y1);x1=Math.min(w,x1);const W=Math.max(0,x1-x0),H=Math.max(0,y1-y0),d=new Uint8Array(W*H);for(let y=0;y<H;y++)d.set(px.subarray((y0+y)*w+x0,(y0+y)*w+x0+W),y*W);return {y:y0,x:x0,w:W,h:H,px:d};};
  S.put=(p,y,x)=>{const k=S.clip,Y=y==null?p.y:y,X=x==null?p.x:x,a=Math.max(0,k[1]-X),b=Math.min(p.w,k[3]-X);if(b>a)for(let j=Math.max(0,k[0]-Y),n=Math.min(p.h,k[2]-Y);j<n;j++)px.set(p.px.subarray(j*p.w+a,j*p.w+b),(Y+j)*w+X+a);};
  S.blit=(p,y,x,how)=>{if(!p||!p.h||!p.w)return;how=how||{};const flip=!!how.flip,hx=flip?p.w-p.hx:p.hx,mode=how.mode||0,k=S.clip;y-=p.hy;x-=hx;
    if(p.type===9){for(const q of p.parts)S.blit(how.find(q.n),y+q.dy,x+q.dx,how);return;}
    if(p.type!==5&&p.type!==0)return;
    const solid=p.type===0,s=p.px,W=p.stride,y0=Math.max(0,k[0]-y),y1=Math.min(p.h,k[2]-y),x0=Math.max(0,k[1]-x),x1=Math.min(p.w,k[3]-x),R=how.remap,D=how.shade,T=how.tables,lut=mode===63?LEVELS[how.level|0]:null;
    for(let j=y0;j<y1;j++){let o=(y+j)*w+x+x0;for(let i=x0;i<x1;i++,o++){const c=s[j*W+(flip?W-1-i:i)];
        if(solid){px[o]=c;continue;}if(c===255)continue;
        switch(mode){case 0:px[o]=c;break;case 1:px[o]=c===254?(D?D[px[o]]:px[o]):R?R[c]:c;break;case 3:px[o]=c===254?(D?D[px[o]]:px[o]):c;break;
          case 15:if(D)px[o]=D[px[o]];break;case 31:if(R)px[o]=R[px[o]];break;case 63:if(c<254)px[o]=T?T.blend(c,px[o],lut):c;break;default:px[o]=c;}}}};
  S.text=(f,y,x,str,col,back)=>{const k=S.clip,top=y-f.ascent,tab=col.length===256;for(let i=0;i<str.length;i++){const c=str.charCodeAt(i)&255,g=f.glyph(c);
      if(back!=null&&back!==255)for(let j=0;j<f.line;j++){const Y=top+j;if(Y>=k[0]&&Y<k[2])for(let q=Math.max(k[1],x),e=Math.min(k[3],x+g.step);q<e;q++)px[Y*w+q]=back;}
      if(c!==32)for(let j=0;j<g.h;j++){const Y=top+j;if(Y<k[0]||Y>=k[2])continue;const v=typeof col==='number'?col:col[Math.min(j,col.length-1)];for(let q=0;q<g.w;q++)if(g.px[j*g.w+q]){const X=x+g.off+q;if(X>=k[1]&&X<k[3])px[Y*w+X]=tab?col[px[Y*w+X]]:v;}}
      x+=g.step;}return x;};
  return S;}

/* nine fading strengths: how much of what is underneath comes through, 10% to 90% */
const LEVELS=[];for(let n=0;n<9;n++){const t=new Int16Array(512),p=10*(n+1);for(let i=0;i<256;i++){t[i]=Math.trunc(i*p/100);t[511-i]=-Math.trunc(i*p/100);}LEVELS.push(t);}
function tables(pal){let cube=null;
  /* sixteen steps of each colour, each answered with the nearest of the first 254 colours */
  function build(){cube=new Uint8Array(4096);for(let r=0;r<16;r++)for(let g=0;g<16;g++)for(let b=0;b<16;b++){let best=1e9,at=0;const R=r*16+8,G=g*16+8,B=b*16+8;for(let i=0;i<254;i++){const x=pal[i*3]-R,y=pal[i*3+1]-G,z=pal[i*3+2]-B,d=x*x+y*y+z*z;if(d<best){best=d;at=i;}}cube[r<<8|g<<4|b]=at;}}
  return {blend(s,d,lut){if(!cube)build();const v=k=>{const S=pal[s*3+k],D=pal[d*3+k];return (S+lut[(D-S)&511])>>4&15;};return cube[v(0)<<8|v(1)<<4|v(2)];},
    near(r,g,b){let best=1e9,at=0;for(let i=0;i<254;i++){const x=pal[i*3]-r,y=pal[i*3+1]-g,z=pal[i*3+2]-b,d=3*x*x+4*y*y+2*z*z;if(d<best){best=d;at=i;}}return at;}};}

const api={surface,tables,LEVELS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabPaint8=api;
})(typeof self!=='undefined'?self:this);
