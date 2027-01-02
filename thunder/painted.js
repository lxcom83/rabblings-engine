/* Thunderscape: the painted frame and bar for the full screen (ours), drawn from the shared pieces in ui/skins/bone and gargoyle at the window's own
   sharpness, under the game's words and portraits. Places are the original's own 320 by 200 ones, so every click lands as before.
   new TSPainted(canvas) ; .draw(state, geo) where geo = {W, H, k, ky, dx} (window size, pixels to one of the original's, where its 320 begin) */
(function(root){
'use strict';
const me=document.currentScript&&document.currentScript.src,base=me?me.replace(/thunder\/painted\.js.*$/,'ui/skins/bone/'):'../ui/skins/bone/';
const FRAME='corner-tl corner-tr corner-bl corner-br top bottom side-left side-right head compass slate'.split(' ');   /* the owner's gargoyle frame, ui/skins/gargoyle */
const ORDERS=[53,121,101,5,33,77,117,45,81,97,17,73,105,41,21,9,13,89,85,65];   /* the choices under attack, defend and the others, by the same numbers */
const NAMES='portrait-empty button button-hi button-off tube tube-fill missile spell crouch map save options bag journal sound use run look attack guard hide shoot cast wait talk yes back'.split(' ').concat(ORDERS.map(n=>'order-'+n));
/* the painted picture for each of the main combat icons (COMBAT.SHP numbers, combat.yaml) */
const COMBAT={37:'attack',109:'guard',57:'hide',1:'shoot',29:'cast',113:'wait',93:'talk',69:'yes',61:'back'};for(const n of ORDERS)COMBAT[n]='order-'+n;
const COMBAT_PICS=new Set(Object.values(COMBAT));
class Painted{constructor(c){this.c=c;this.g=c.getContext('2d');this.I={};this.left=NAMES.length+FRAME.length;this.faces=new Map();this.sig='';
    for(const n of NAMES.concat(FRAME.map(f=>'f/'+f))){const i=new Image();i.onload=()=>{this.left--;this.sig='';};i.onerror=()=>{if(i.again){this.failed=true;return;}i.again=true;setTimeout(()=>{i.src+='?again';},1500);};i.src=n.slice(0,2)==='f/'?base.replace('/bone/','/gargoyle/')+n.slice(2)+'.webp':base+n+'.webp';this.I[n]=i;}}
  get ready(){return !this.left&&!this.failed;}
  /* a portrait of the game's own, as a small canvas */
  face(shape,pal,key){if(!this.faces.has(key)){const c=document.createElement('canvas');c.width=shape.w;c.height=shape.h;const g=c.getContext('2d'),d=g.createImageData(shape.w,shape.h);for(let i=0;i<shape.w*shape.h;i++){const v=shape.px[i];d.data.set([pal[v*3],pal[v*3+1],pal[v*3+2],255],i*4);}g.putImageData(d,0,0);this.faces.set(key,c);}return this.faces.get(key);}
  draw(s,G){const c=this.c,g=this.g,I=this.I;if(!this.ready)return false;const dpr=Math.min(2,root.devicePixelRatio||1),W=Math.round(G.W*dpr),H=Math.round(G.H*dpr);
    const sig=JSON.stringify([W,H,s.frame,Math.round(s.mapZ||0),Math.round(s.facing*4),s.active,s.hot,s.down,s.on,s.buttons,s.party.map(p=>p&&[p.key,Math.round(p.f*100),p.hurt,p.dead]),s.combat&&[s.combat.key,Math.round(s.combat.f*100),s.combat.icons.map(i=>i&&[i.n,i.ok]),s.combat.hot,s.combat.down]]);if(sig===this.sig)return true;this.sig=sig;
    if(c.width!==W||c.height!==H){c.width=W;c.height=H;}g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,G.W,G.H);g.imageSmoothingQuality='high';const k=G.k,ky=G.ky,X=x=>(x+G.dx)*k,Y=y=>y*ky,w=G.W,h=G.H,u=h/200;
    const tileX=(i,x0,x1,y,hh)=>{const iw=i.width*hh/i.height;g.save();g.beginPath();g.rect(x0,y,x1-x0,hh);g.clip();for(let x=x0,n=0;x<x1;x+=iw,n++){if(n&1){g.save();g.translate(x+iw,y);g.scale(-1,1);g.drawImage(i,0,0,iw+1,hh);g.restore();}else g.drawImage(i,x,y,iw+1,hh);}g.restore();};
    const tileY=(i,x,y0,y1,ww)=>{const ih=i.height*ww/i.width;g.save();g.beginPath();g.rect(x,y0,ww,y1-y0);g.clip();for(let y=y0,n=0;y<y1;y+=ih,n++){if(n&1){g.save();g.translate(x,y+ih);g.scale(1,-1);g.drawImage(i,0,0,ww,ih+1);g.restore();}else g.drawImage(i,x,y,ww,ih+1);}g.restore();};
    /* the frame round the window: t is one dot of the sheet it was cut from, so that every piece meets the next */
    const t=.115*u,F=n=>I['f/'+n],at=(n,x,y)=>g.drawImage(F(n),x,y,F(n).width*t,F(n).height*t);
    if(s.frame){const x0=-12*t,y0=-12*t,yb=h-84*t,yc=yb-130*t;tileX(F('top'),0,w,y0-t,F('top').height*t);
      for(const [n,m] of [['side-left',0],['side-right',1]]){const i=F(n),ww=i.width*t;tileY(i,m?w-ww-x0-6*t:x0+6*t,0,yb+40*t,ww);}
      at('corner-tl',x0,y0);at('corner-tr',w-x0-F('corner-tr').width*t,y0);tileX(F('bottom'),0,w,yb,F('bottom').height*t);at('corner-bl',-7*t,yc);at('corner-br',w+7*t-F('corner-br').width*t,yc);}
    /* the bar: slate behind the buttons, no wider than what stands on it, with a narrow beam over it and a post at each end */
    {const fx=s.combat?[17,305]:[15,307],l=Math.min(fx[0],...s.buttons.map(b=>b.x))-3,rr=Math.max(fx[1],...s.buttons.map(b=>b.x+b.w))+3,bx0=X(l),bx1=X(rr),by=Y(167),bw=bx1-bx0,sl=F('slate'),q=Math.max(bw/sl.width,(h-by)/sl.height*1.6),t2=.075*u,pw=F('side-left').width*t2;this.panel=[l,rr];
      g.save();g.beginPath();g.rect(bx0,by,bw,h-by);g.clip();g.drawImage(sl,bx0,by-(h-by)*.3,sl.width*q,sl.height*q);const gr=g.createLinearGradient(0,by,0,h);gr.addColorStop(0,'rgba(20,8,12,.5)');gr.addColorStop(.3,'rgba(24,12,16,.12)');gr.addColorStop(1,'rgba(0,0,0,.35)');g.fillStyle=gr;g.fillRect(bx0,by,bw,h-by);g.restore();
      tileY(F('side-left'),bx0-pw*.62,by,h,pw);tileY(F('side-right'),bx1-pw*.34,by,h,F('side-right').width*t2);const th=F('bottom').height*t2;tileX(F('bottom'),bx0-pw*.5,bx1+pw*.5,by-th*.62,th);}
    /* the horned head over the corner map */
    if(s.mapZ){const ew=Math.min(s.mapZ*.72,70*u),eh=ew*F('head').height/F('head').width;g.drawImage(F('head'),w-1.5*u-s.mapZ/2-ew/2,h-1.5*u-s.mapZ-eh*.72,ew,eh);}
    /* the compass: horned and bound in roots, hung over the top beam as the original's; the letters slide on the parchment as the party turns */
    {const cw=92*u;Painted.compass(g,F('compass'),X(160)-cw/2,-4.6*u,cw,s.facing);}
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
  rim(g,z,u){const i0=this.I['f/top'],t=4.4*u;for(const [x,y,r] of [[0,0,0],[z,0,1],[z,z,2],[0,z,3]]){g.save();g.translate(x,y);g.rotate(r*Math.PI/2);const i=i0,w=i.width*t/i.height;g.beginPath();g.rect(0,0,z,t);g.clip();for(let q=0;q<z;q+=w)g.drawImage(i,q,0,w+1,t);g.restore();}}}
/* the compass cw wide at x0, y0 */
Painted.compass=function(g,i,x0,y0,cw,facing){const k2=cw/i.width,u=cw/112,cx=x0+150*k2,cy=y0+70*k2,pw=580*k2,ch=94*k2;g.drawImage(i,x0,y0,cw,i.height*k2);
  g.save();g.beginPath();g.rect(cx+14*k2,cy,pw-28*k2,ch);g.clip();g.textAlign='center';g.textBaseline='middle';const d=(450-facing*360/256)%360;
  ['N','NE','E','SE','S','SW','W','NW'].forEach((q,i)=>{const a=((i*45-d+540+360)%360)-180;if(Math.abs(a)>85)return;g.globalAlpha=Math.min(1,(85-Math.abs(a))/25);g.font='700 '+ch*(i%2?.5:.82)+'px Georgia,serif';g.fillStyle=q==='N'?'#7a170c':'#26150d';g.fillText(q,cx+pw/2+a*pw*.0056,cy+ch*.57);});g.restore();
  const q=cx+pw/2,y1=cy-3*k2;g.fillStyle='#c0261a';g.strokeStyle='#3a0a06';g.lineWidth=.3*u;g.beginPath();g.moveTo(q-1.3*u,y1);g.lineTo(q+1.3*u,y1);g.lineTo(q,y1+2.6*u);g.closePath();g.fill();g.stroke();};
/* the corner map: the squares seen round the party, north up. m = {w, seen, wallN(i), wallW(i), door(i), x, y, yaw, span (squares across), col: {floor, wall, door, party}} */
Painted.map=function(g,z,pad,m){const c=z/2,s=(z-2*pad)/m.span,X=x=>c+(x-m.x)*s,Y=y=>c+(y-m.y)*s,R=Math.ceil(m.span/2)+1,px=Math.floor(m.x),py=Math.floor(m.y),L=Math.max(1.5,s*.16);g.fillStyle='#0d0a0b';g.fillRect(0,0,z,z);g.save();g.beginPath();g.rect(pad,pad,z-2*pad,z-2*pad);g.clip();
  const each=f=>{for(let y=Math.max(0,py-R);y<=Math.min(m.w-1,py+R);y++)for(let x=Math.max(0,px-R);x<=Math.min(m.w-1,px+R);x++){const i=y*m.w+x;if(m.seen.has(i))f(x,y,i);}};
  each((x,y,i)=>{g.fillStyle=m.door(i)?m.col.door:m.col.floor;g.fillRect(X(x)-.3,Y(y)-.3,s+.6,s+.6);});g.strokeStyle=m.col.wall;g.lineWidth=L;g.lineCap='square';g.beginPath();
  each((x,y,i)=>{if(m.wallN(i)){g.moveTo(X(x),Y(y));g.lineTo(X(x+1),Y(y));}if(m.wallW(i)){g.moveTo(X(x),Y(y));g.lineTo(X(x),Y(y+1));}if(x+1<m.w&&m.wallW(i+1)){g.moveTo(X(x+1),Y(y));g.lineTo(X(x+1),Y(y+1));}if(y+1<m.w&&m.wallN(i+m.w)){g.moveTo(X(x),Y(y+1));g.lineTo(X(x+1),Y(y+1));}});g.stroke();
  g.translate(c,c);g.rotate(-m.yaw);g.fillStyle=m.col.party;g.strokeStyle='#1a0d08';g.lineWidth=1;const a=Math.max(5,s*.55);g.beginPath();g.moveTo(0,-a);g.lineTo(a*.7,a*.8);g.lineTo(0,a*.4);g.lineTo(-a*.7,a*.8);g.closePath();g.fill();g.stroke();g.restore();};
Painted.COMBAT=COMBAT;root.TSPainted=Painted;
})(window);
