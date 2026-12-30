/* Thunderscape: the screens around the adventure, drawn the way the original draws them, on a 320x200 page of the game's
   own pictures (SHAPE/*.SHP) in its own palette. Our own code.
   new Front(art, io): art = {shp(name) -> shapes, font(name) -> font, pal (rgb 768), film(n) -> Smacker film}
   io = {show(screen), wait(ms), input(ms) -> event or null, skip() -> bool, sound(samples, rate) -> {stop()}}
   Events: {type:'move'|'down'|'up'|'key', x, y, button, key}. */
(function(root){
'use strict';
const u16=(b,o)=>b[o]|b[o+1]<<8,u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0;

/* SHP 1.10: u32 count at 4, then (u32 offset, u32 palette offset) each. A shape: u16 height-1, u16 width-1, u32, then the box that
   holds pixels (u32 left, top, right, bottom); each row is commands: 0 ends the row, 1 n skips n, an odd byte copies byte>>1 pixels,
   an even byte repeats the next byte byte>>1 times. */
function readShp(b){const n=u32(b,4),out=[];for(let i=0;i<n;i++){const o=u32(b,8+i*8);out.push(shape(b,o));}return out;}
function shape(b,o){const h=u16(b,o)+1,w=u16(b,o+2)+1,x0=u32(b,o+8),y0=u32(b,o+12),y1=u32(b,o+20),px=new Uint8Array(w*h);let a=o+24;
  for(let y=y0;y<=y1&&y<h;y++){let x=x0;for(;;){const c=b[a++];if(c===0||c===undefined)break;if(c===1){x+=b[a++];continue;}const k=c>>1;
      if(c&1){for(let i=0;i<k;i++)px[y*w+x++]=b[a++];}else{const v=b[a++];for(let i=0;i<k;i++)px[y*w+x++]=v;}}}
  return {w,h,px};}
/* fonts (*.FNT): u32 count at 4, u32 height at 8, u32 offsets from 16; a glyph is u32 width then height rows of pixels (0 clear) */
function readFont(b){const n=u32(b,4),h=u32(b,8),g=[];for(let i=0;i<n;i++){const o=u32(b,16+i*4);if(!o||o>=b.length){g.push(null);continue;}const w=u32(b,o);g.push({w,px:b.subarray(o+4,o+4+w*h)});}
  const width=s=>{let x=0;for(const ch of s){const c=g[ch.charCodeAt(0)&127];x+=c?c.w:4;}return x;};
  return {h,g,width,wrap(s,max){const out=[];for(const para of String(s).split('\n')){let line='';for(const word of para.split(' ')){const t=line?line+' '+word:word;if(width(t)>max&&line){out.push(line);line=word;}else line=t;}out.push(line);}return out;}};}

class Screen{constructor(){this.px=new Uint8Array(320*200);this.pal=new Uint8Array(768);this.fade=1;}
  clear(c){this.px.fill(c||0);}
  draw(s,x,y,solid){if(!s)return;for(let j=0;j<s.h;j++){const Y=y+j;if(Y<0||Y>=200)continue;for(let i=0;i<s.w;i++){const X=x+i,v=s.px[j*s.w+i];if(X<0||X>=320||(!v&&!solid))continue;this.px[Y*320+X]=v;}}}
  /* text in a font; map recolours the glyph's own colours (a font is drawn in a few fixed shades) */
  text(F,s,x,y,map,align){if(!F)return;if(align==='c')x-=F.width(s)>>1;else if(align==='r')x-=F.width(s);
    for(const ch of String(s)){const c=F.g[ch.charCodeAt(0)&127];if(!c){x+=4;continue;}
      for(let j=0;j<F.h;j++)for(let i=0;i<c.w;i++){const v=c.px[j*c.w+i];if(!v)continue;const X=x+i,Y=y+j;if(X<0||X>=320||Y<0||Y>=200)continue;this.px[Y*320+X]=map&&map[v]!==undefined?map[v]:v;}
      x+=c.w;}return x;}
  box(x,y,w,h,c){for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)if(i>=0&&i<320&&j>=0&&j<200)this.px[j*320+i]=c;}
  rgba(out){const P=this.pal,f=this.fade;for(let i=0;i<64000;i++){const v=this.px[i]*3;out[i*4]=P[v]*f;out[i*4+1]=P[v+1]*f;out[i*4+2]=P[v+2]*f;out[i*4+3]=255;}}}

/* where things sit on the original's screens (measured against the game running in DOSBox) */
const LAYOUT={
  menu:{bg:[12,30],eyes:[149,60,11],items:[[118,84,1],[96,96,3],[113,110,5],[111,123,7],[119,136,9]],choices:['start','load','create','intro','exit']},
};

class Front{constructor(art,io){this.art=art;this.io=io;this.S=new Screen();this.S.pal.set(art.pal);}
  show(){this.io.show(this.S);}
  async fade(to,ms){const from=this.S.fade,n=Math.max(1,Math.round(ms/30));for(let i=1;i<=n;i++){this.S.fade=from+(to-from)*i/n;this.show();await this.io.wait(30);}}

  /* a film: Smacker, with its own sound; any key or click skips it */
  async film(n){const F=this.art.film(n);if(!F)return;const S=this.S,io=this.io;let snd=null;
    try{if(F.hasAudio&&io.sound){const a=F.audio();snd=io.sound(a,F.rate);}}catch(e){}
    const t0=io.now?io.now():Date.now();S.fade=1;let big=false,agree=0;if(io.smooth)io.smooth(true);   /* (Rabblings look, both modes) films are scaled up smoothly, not in hard pixels */
    try{for(let f=0;f<F.frames;f++){if(io.skip())break;const due=t0+f*F.ms,now=io.now?io.now():Date.now();if(due-now>0)await io.wait(due-now);else if(now-due>F.ms*3)continue;
        const fr=F.frame(f),ins=Front.inset(fr);if(ins===big)agree=0;else if(++agree>=12||f===0){big=ins;agree=0;}   /* the size changes only once 12 frames in a row agree, so it does not jump */
        if(big)Front.double(fr.px,S.px);else S.px.set(fr.px.subarray(0,64000));S.pal.set(fr.pal);this.show();}}
    finally{if(snd)snd.stop();S.pal.set(this.art.pal);S.clear();this.show();if(io.smooth)io.smooth(false);}}
  /* Thunderscape's films draw most scenes as a 160x100 picture in the middle of a 320x200 frame (the original shows them
     doubled to fill the screen); a frame with nothing outside that middle is drawn twice the size */
  static inset(fr){const p=fr.px,pal=fr.pal,lit=i=>{const c=p[i]*3;return pal[c]+pal[c+1]+pal[c+2]>30;};
    for(let y=0;y<200;y++){const mid=y>=50&&y<150;for(let x=0;x<320;x++){if(mid&&x>=80&&x<240){x=239;continue;}if(lit(y*320+x))return false;}}return true;}
  static double(src,dst){for(let y=0;y<200;y++){const sy=50+(y>>1);for(let x=0;x<320;x++)dst[y*320+x]=src[sy*320+80+(x>>1)];}}

  /* the opening: the first film (SSI, the story so far, the title) */
  async boot(){await this.film(1);}

  /* the main menu: Start Game, Load/Save Game, Create Party, Introduction, Exit Game. The word under the pointer lights up. */
  async menu(){const L=LAYOUT.menu,I=this.art.shp('INTRO'),S=this.S,io=this.io;let hot=-1;
    const hit=(x,y)=>L.items.findIndex(([ix,iy,k])=>{const s=I[k];return s&&x>=ix&&x<ix+s.w&&y>=iy&&y<iy+s.h;});
    const draw=()=>{S.clear();S.draw(I[0],L.bg[0],L.bg[1]);if(hot>=0)S.draw(I[L.eyes[2]],L.eyes[0],L.eyes[1]);L.items.forEach(([x,y,k],i)=>S.draw(I[i===hot?k+1:k],x,y));this.show();};   /* the demon's eyes glow while a word is lit */
    draw();for(;;){const e=await io.input();if(!e)continue;
      if(e.type==='move'){const h=hit(e.x,e.y);if(h!==hot){hot=h;draw();}}
      else if(e.type==='down'){const h=hit(e.x,e.y);if(h>=0)return L.choices[h];}
      else if(e.type==='key'){if(e.key==='Escape')return null;const k={s:'start',l:'load',c:'create',i:'intro',e:'exit'}[e.key.toLowerCase()];if(k)return k;
        if(e.key==='ArrowDown'||e.key==='ArrowUp'){hot=((hot<0?-1:hot)+(e.key==='ArrowDown'?1:L.items.length-1))%L.items.length;draw();}
        if(e.key==='Enter'&&hot>=0)return L.choices[hot];}}}
}
const api={Front,Screen,readShp,readFont,LAYOUT};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.TSFront=api;
})(typeof self!=='undefined'?self:this);
