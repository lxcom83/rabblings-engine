/* Thunderscape: the painted frame and bar for the full screen (ours), drawn from the shared pieces in ui/skins/bone at the window's own
   sharpness, under the game's words and portraits. Places are the original's own 320 by 200 ones, so every click lands as before.
   new TSPainted(canvas) ; .draw(state, geo) where geo = {W, H, k, ky, dx} (window size, pixels to one of the original's, where its 320 begin) */
(function(root){
'use strict';
const me=document.currentScript&&document.currentScript.src,base=me?me.replace(/thunder\/painted\.js.*$/,'ui/skins/bone/'):'../ui/skins/bone/';
const FRAME='corner-tl corner-tr corner-bl corner-br top bottom side-left side-right head'.split(' ');   /* the owner's gargoyle frame, ui/skins/gargoyle */
const NAMES='compass portrait-empty button button-hi button-off tube tube-fill missile spell crouch map save options bag journal sound use run look attack guard hide shoot cast wait talk yes back'.split(' ');
/* the painted picture for each of the main combat icons (COMBAT.SHP numbers, combat.yaml); the others keep the game's own */
const COMBAT={37:'attack',109:'guard',57:'hide',1:'shoot',29:'cast',113:'wait',93:'talk',69:'yes',61:'back'};
const COMBAT_PICS=new Set(Object.values(COMBAT));
class Painted{constructor(c){this.c=c;this.g=c.getContext('2d');this.I={};this.left=NAMES.length+FRAME.length;this.faces=new Map();this.sig='';
    for(const n of NAMES.concat(FRAME.map(f=>'f/'+f))){const i=new Image();i.onload=()=>{this.left--;this.sig='';};i.onerror=()=>{this.failed=true;};i.src=n.slice(0,2)==='f/'?base.replace('/bone/','/gargoyle/')+n.slice(2)+'.webp':base+n+'.webp';this.I[n]=i;}}
  /* one of the game's pictures with its clear parts, drawn larger with its edges kept (render/upscale.js) */
  piece(shape,pal,key){if(!this.faces.has(key)){const c=document.createElement('canvas');c.width=shape.w;c.height=shape.h;const g=c.getContext('2d'),d=g.createImageData(shape.w,shape.h);for(let i=0;i<shape.w*shape.h;i++){const v=shape.px[i];if(v)d.data.set([pal[v*3],pal[v*3+1],pal[v*3+2],255],i*4);}g.putImageData(d,0,0);this.faces.set(key,root.RabUpscale?root.RabUpscale.apply(c,'scale4x'):c);}return this.faces.get(key);}
  get ready(){return !this.left&&!this.failed;}
  /* a portrait of the game's own, as a small canvas */
  face(shape,pal,key){if(!this.faces.has(key)){const c=document.createElement('canvas');c.width=shape.w;c.height=shape.h;const g=c.getContext('2d'),d=g.createImageData(shape.w,shape.h);for(let i=0;i<shape.w*shape.h;i++){const v=shape.px[i];d.data.set([pal[v*3],pal[v*3+1],pal[v*3+2],255],i*4);}g.putImageData(d,0,0);this.faces.set(key,c);}return this.faces.get(key);}
  draw(s,G){const c=this.c,g=this.g,I=this.I;if(!this.ready)return false;const dpr=Math.min(2,root.devicePixelRatio||1),W=Math.round(G.W*dpr),H=Math.round(G.H*dpr);
    const sig=JSON.stringify([W,H,s.frame,Math.round(s.mapZ||0),Math.round(s.facing*4),s.active,s.hot,s.down,s.on,s.buttons,s.party.map(p=>p&&[p.key,Math.round(p.f*100),p.hurt,p.dead]),s.combat&&[s.combat.key,Math.round(s.combat.f*100),s.combat.icons.map(i=>i&&[i.n,i.ok]),s.combat.hot,s.combat.down]]);if(sig===this.sig)return true;this.sig=sig;
    if(c.width!==W||c.height!==H){c.width=W;c.height=H;}g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,G.W,G.H);g.imageSmoothingQuality='high';const k=G.k,ky=G.ky,X=x=>(x+G.dx)*k,Y=y=>y*ky,w=G.W,h=G.H,u=h/200;
    const tileX=(i,x0,x1,y,hh)=>{const iw=i.width*hh/i.height;g.save();g.beginPath();g.rect(x0,y,x1-x0,hh);g.clip();for(let x=x0,n=0;x<x1;x+=iw,n++){if(n&1){g.save();g.translate(x+iw,y);g.scale(-1,1);g.drawImage(i,0,0,iw+1,hh);g.restore();}else g.drawImage(i,x,y,iw+1,hh);}g.restore();};
    const tileY=(i,x,y0,y1,ww)=>{const ih=i.height*ww/i.width;g.save();g.beginPath();g.rect(x,y0,ww,y1-y0);g.clip();for(let y=y0,n=0;y<y1;y+=ih,n++){if(n&1){g.save();g.translate(x,y+ih);g.scale(1,-1);g.drawImage(i,0,0,ww,ih+1);g.restore();}else g.drawImage(i,x,y,ww,ih+1);}g.restore();};
    /* the bar's back: dark wood under everything, right across with the frame, or only as wide as the original's without it */
    const bx0=s.frame?0:X(-3),bx1=s.frame?w:X(323),by=Y(165);const gr=g.createLinearGradient(0,by,0,h);gr.addColorStop(0,'#2a1f24');gr.addColorStop(.5,'#1a1317');gr.addColorStop(1,'#0e0a0c');g.fillStyle=gr;g.fillRect(bx0,by,bx1-bx0,h-by);
    /* the frame: t is one dot of the sheet it was cut from, so that every piece meets the next */
    const t=.17*u,F=n=>I['f/'+n],at=(n,x,y)=>g.drawImage(F(n),x,y,F(n).width*t,F(n).height*t),yb=Y(160)-10*t;
    if(s.frame){const yc=yb-130*t,x0=-10*t,y0=-8*t;tileX(F('top'),0,w,y0+t,F('top').height*t);
      for(const [n,m] of [['side-left',0],['side-right',1]]){const i=F(n),ww=i.width*t;tileY(i,m?w-ww+x0+13*t:x0+5*t,0,yb+40*t,ww);}
      at('corner-tl',x0,y0);at('corner-tr',w-x0-F('corner-tr').width*t,y0);tileX(F('bottom'),F('corner-bl').width*t-8*t,w-F('corner-br').width*t+8*t,yb,F('bottom').height*t);
      at('corner-bl',-5*t,yc);at('corner-br',w+5*t-F('corner-br').width*t,yc);}
    else tileX(F('bottom'),bx0,bx1,yb,F('bottom').height*t);
    /* the horned head over the corner map */
    if(s.mapZ){const ew=Math.min(s.mapZ*.82,F('head').width*t*1.1),eh=ew*F('head').height/F('head').width;g.drawImage(F('head'),w-1.5*u-s.mapZ/2-ew/2,h-1.5*u-s.mapZ-eh*.72,ew,eh);}
    /* the compass: a window let into the top beam, as the original's; the letters slide on the parchment as the party turns */
    {const cw=92*u,ch=(s.frame?10:11)*u,cx=X(160)-cw/2,cy=.9*u,b=1.1*u;g.fillStyle='#120b0d';g.fillRect(cx-b-.6*u,cy-b*.6,cw+2*b+1.2*u,ch+b*1.9);g.strokeStyle='#5d4340';g.lineWidth=.55*u;g.strokeRect(cx-b*.6,cy-b*.25,cw+b*1.2,ch+b*.9);
     g.drawImage(I.compass,190,72,500,72,cx,cy,cw,ch);const sh=g.createLinearGradient(cx,0,cx+cw,0);sh.addColorStop(0,'rgba(40,20,14,.75)');sh.addColorStop(.18,'rgba(40,20,14,.12)');sh.addColorStop(.82,'rgba(40,20,14,.12)');sh.addColorStop(1,'rgba(40,20,14,.75)');g.fillStyle=sh;g.fillRect(cx,cy,cw,ch);
     g.save();g.beginPath();g.rect(cx,cy,cw,ch);g.clip();g.textAlign='center';g.textBaseline='middle';const d=(450-s.facing*360/256)%360;
     ['N','NE','E','SE','S','SW','W','NW'].forEach((q,i)=>{const a=((i*45-d+540+360)%360)-180;if(Math.abs(a)>95)return;g.globalAlpha=Math.min(1,(95-Math.abs(a))/25);g.font='700 '+ch*(i%2?.5:.8)+'px Georgia,serif';g.fillStyle=q==='N'?'#8a1f12':'#2c1a10';g.fillText(q,cx+cw/2+a*cw*.0056,cy+ch*.6);});g.restore();g.globalAlpha=1;
     g.fillStyle='#c0261a';g.strokeStyle='#3a0a06';g.lineWidth=.3*u;g.beginPath();g.moveTo(cx+cw/2-1.3*u,0);g.lineTo(cx+cw/2+1.3*u,0);g.lineTo(cx+cw/2,2.5*u);g.closePath();g.fill();g.stroke();}
    /* a portrait: square, as the game's own, in a riveted rim; red for the one whose turn it is */
    const face=(x,f,active,hurt,dead)=>{const q=27.5*k,bx=X(x+13)-q/2,y0=Y(184)-q/2,r=q*.13,z=q-2*r;g.drawImage(I[active?'button-hi':f?'button':'button-off'],bx,y0,q,q);
      if(f){g.imageSmoothingEnabled=false;g.drawImage(f,bx+r,y0+r,z,z);g.imageSmoothingEnabled=true;}
      if(!f||dead){g.fillStyle=f?'rgba(18,14,18,.55)':'#1d181b';g.fillRect(bx+r,y0+r,z,z);g.globalAlpha=f?.8:.7;g.drawImage(I['portrait-empty'],60,120,162,190,bx+q*.22,y0+r,q*.56,z);g.globalAlpha=1;}
      else if(hurt){g.fillStyle='rgba(150,10,0,.22)';g.fillRect(bx+r,y0+r,z,z);}
      g.strokeStyle=active?'#d23324':'#0b0708';g.lineWidth=Math.max(1.5,(active?.8:.5)*k);g.strokeRect(bx+r,y0+r,z,z);};
    const tube=(x,f,off)=>{const th=29*ky,tw=th*147/805,tx=X(x+3)-tw/2,ty=Y(182.5)-th/2;g.fillStyle='rgba(8,8,12,.85)';g.fillRect(tx+tw*.2,ty+th*.15,tw*.6,th*.7);const fh=th*.68*Math.max(0,Math.min(1,f)),fi=I['tube-fill'];if(!off&&fh>0){const sy=fi.height*(.14+.86*(1-Math.max(0,Math.min(1,f))));g.drawImage(fi,0,sy,fi.width,fi.height-sy,tx+tw*.2,ty+th*.84-fh,tw*.6,fh);}g.drawImage(I.tube,tx,ty,tw,th);};
    const button=(n,x,y,wd,ht,st)=>{const q=Math.min(wd*k,ht*ky)*(s.combat&&typeof n!=='string'||COMBAT_PICS.has(n)?.93:.86),bx=X(x)+(wd*k-q)/2,y0=Y(y)+(ht*ky-q)/2+(st.down?u*.6:0);g.save();g.imageSmoothingEnabled=typeof n==='string';g.drawImage(typeof n==='string'?I[n]:n,bx,y0,q,q);if(st.off||st.down){g.fillStyle=st.off?'rgba(20,18,22,.72)':'rgba(0,0,0,.25)';g.fillRect(bx+q*.02,y0+q*.02,q*.96,q*.96);}else if(st.hot||st.on){g.fillStyle='rgba(255,240,200,.12)';g.fillRect(bx,y0,q,q);}g.restore();   /* shades laid over, not canvas filters, which some browsers lack */
      if(!st.off&&(st.hot||st.on)){g.save();g.strokeStyle=st.on?'#ffce5a':'#e2462a';g.shadowColor=g.strokeStyle;g.shadowBlur=5*u;g.lineWidth=Math.max(1.5,.9*u);g.strokeRect(bx+1,y0+1,q-2,q-2);g.restore();}};
    if(s.combat){const C=s.combat;face(20,C.face,true);for(const b of s.buttons)button(b.pic,b.x,b.y,b.w,b.h,{hot:s.hot===b.id,down:s.down===b.id,on:s.on&&s.on[b.id],off:b.off});tube(50,C.f);C.icons.forEach((ic,i)=>{if(ic)button(COMBAT[ic.n]||ic.pic,66+i*26,171,25,22,{off:!ic.ok,hot:C.hot===i,down:C.down===i});});return true;}
    for(let i=0;i<6;i++){const p=s.party[i];face(56+i*35,p&&p.face,s.active===i&&p,p&&p.hurt,p&&p.dead);tube(86+i*35,p?p.f:0,!p);}
    for(const b of s.buttons)button(b.pic,b.x,b.y,b.w,b.h,{hot:s.hot===b.id,down:s.down===b.id,on:s.on&&s.on[b.id],off:b.off});
    return true;}
  /* the corner map's rim of roots, on its own canvas of size z */
  rim(g,z,u){const i0=this.I['f/top'],t=7*u;for(const [x,y,r] of [[0,0,0],[z,0,1],[z,z,2],[0,z,3]]){g.save();g.translate(x,y);g.rotate(r*Math.PI/2);const i=i0,w=i.width*t/i.height;g.beginPath();g.rect(0,0,z,t);g.clip();for(let q=0;q<z;q+=w)g.drawImage(i,q,0,w+1,t);g.restore();}}}
/* the corner map: the squares seen round the party, north up. m = {w, seen, wallN(i), wallW(i), door(i), x, y, yaw, span (squares across), col: {floor, wall, door, party}} */
Painted.map=function(g,z,pad,m){const c=z/2,s=(z-2*pad)/m.span,X=x=>c+(x-m.x)*s,Y=y=>c+(y-m.y)*s,R=Math.ceil(m.span/2)+1,px=Math.floor(m.x),py=Math.floor(m.y),L=Math.max(1.5,s*.16);g.fillStyle='#0d0a0b';g.fillRect(0,0,z,z);g.save();g.beginPath();g.rect(pad,pad,z-2*pad,z-2*pad);g.clip();
  const each=f=>{for(let y=Math.max(0,py-R);y<=Math.min(m.w-1,py+R);y++)for(let x=Math.max(0,px-R);x<=Math.min(m.w-1,px+R);x++){const i=y*m.w+x;if(m.seen.has(i))f(x,y,i);}};
  each((x,y,i)=>{g.fillStyle=m.door(i)?m.col.door:m.col.floor;g.fillRect(X(x)-.3,Y(y)-.3,s+.6,s+.6);});g.strokeStyle=m.col.wall;g.lineWidth=L;g.lineCap='square';g.beginPath();
  each((x,y,i)=>{if(m.wallN(i)){g.moveTo(X(x),Y(y));g.lineTo(X(x+1),Y(y));}if(m.wallW(i)){g.moveTo(X(x),Y(y));g.lineTo(X(x),Y(y+1));}if(x+1<m.w&&m.wallW(i+1)){g.moveTo(X(x+1),Y(y));g.lineTo(X(x+1),Y(y+1));}if(y+1<m.w&&m.wallN(i+m.w)){g.moveTo(X(x),Y(y+1));g.lineTo(X(x+1),Y(y+1));}});g.stroke();
  g.translate(c,c);g.rotate(-m.yaw);g.fillStyle=m.col.party;g.strokeStyle='#1a0d08';g.lineWidth=1;const a=Math.max(5,s*.55);g.beginPath();g.moveTo(0,-a);g.lineTo(a*.7,a*.8);g.lineTo(0,a*.4);g.lineTo(-a*.7,a*.8);g.closePath();g.fill();g.stroke();g.restore();};
root.TSPainted=Painted;
})(window);
