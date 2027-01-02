/* Thunderscape: the painted frame and bar for the full screen (ours), drawn from the shared pieces in ui/skins/bone at the window's own
   sharpness, under the game's words and portraits. Places are the original's own 320 by 200 ones, so every click lands as before.
   new TSPainted(canvas) ; .draw(state, geo) where geo = {W, H, k, ky, dx} (window size, pixels to one of the original's, where its 320 begin) */
(function(root){
'use strict';
const me=document.currentScript&&document.currentScript.src,base=me?me.replace(/thunder\/painted\.js.*$/,'ui/skins/bone/'):'../ui/skins/bone/';
const NAMES='corner-tl corner-tr top side compass needle portrait portrait-on portrait-hurt portrait-empty tube tube-fill missile spell crouch map journal options attack guard hide shoot cast wait talk yes back'.split(' ');
/* the painted picture for each of the main combat icons (COMBAT.SHP numbers, combat.yaml); the others keep the game's own */
const COMBAT={37:'attack',109:'guard',57:'hide',1:'shoot',29:'cast',113:'wait',93:'talk',69:'yes',61:'back'};
class Painted{constructor(c){this.c=c;this.g=c.getContext('2d');this.I={};this.left=NAMES.length;this.faces=new Map();this.sig='';
    for(const n of NAMES){const i=new Image();i.onload=()=>{this.left--;this.sig='';};i.onerror=()=>{this.failed=true;};i.src=base+n+'.webp';this.I[n]=i;}}
  get ready(){return !this.left&&!this.failed;}
  /* a portrait of the game's own, as a small canvas */
  face(shape,pal,key){if(!this.faces.has(key)){const c=document.createElement('canvas');c.width=shape.w;c.height=shape.h;const g=c.getContext('2d'),d=g.createImageData(shape.w,shape.h);for(let i=0;i<shape.w*shape.h;i++){const v=shape.px[i];d.data.set([pal[v*3],pal[v*3+1],pal[v*3+2],255],i*4);}g.putImageData(d,0,0);this.faces.set(key,c);}return this.faces.get(key);}
  draw(s,G){const c=this.c,g=this.g,I=this.I;if(!this.ready)return false;const dpr=Math.min(2,root.devicePixelRatio||1),W=Math.round(G.W*dpr),H=Math.round(G.H*dpr);
    const sig=JSON.stringify([W,H,s.frame,Math.round(s.facing*4),s.active,s.hot,s.down,s.on,s.party.map(p=>p&&[p.key,Math.round(p.f*100),p.hurt,p.dead]),s.combat&&[s.combat.key,Math.round(s.combat.f*100),s.combat.icons.map(i=>i&&[i.n,i.ok]),s.combat.hot,s.combat.down]]);if(sig===this.sig)return true;this.sig=sig;
    if(c.width!==W||c.height!==H){c.width=W;c.height=H;}g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,G.W,G.H);g.imageSmoothingQuality='high';const k=G.k,ky=G.ky,X=x=>(x+G.dx)*k,Y=y=>y*ky,w=G.W,h=G.H,u=h/200;
    const tileX=(i,x0,x1,y,hh)=>{const iw=i.width*hh/i.height;g.save();g.beginPath();g.rect(x0,y,x1-x0,hh);g.clip();for(let x=x0,n=0;x<x1;x+=iw,n++){if(n&1){g.save();g.translate(x+iw,y);g.scale(-1,1);g.drawImage(i,0,0,iw+1,hh);g.restore();}else g.drawImage(i,x,y,iw+1,hh);}g.restore();};
    const tileY=(i,x,y0,y1,ww)=>{const ih=i.height*ww/i.width;g.save();g.beginPath();g.rect(x,y0,ww,y1-y0);g.clip();for(let y=y0,n=0;y<y1;y+=ih,n++){if(n&1){g.save();g.translate(x,y+ih);g.scale(1,-1);g.drawImage(i,0,0,ww,ih+1);g.restore();}else g.drawImage(i,x,y,ww,ih+1);}g.restore();};
    /* the bar's back: dark wood under everything, right across with the frame, or only as wide as the original's without it */
    const bx0=s.frame?0:X(-3),bx1=s.frame?w:X(323),by=Y(165);const gr=g.createLinearGradient(0,by,0,h);gr.addColorStop(0,'#2a1f24');gr.addColorStop(.5,'#1a1317');gr.addColorStop(1,'#0e0a0c');g.fillStyle=gr;g.fillRect(bx0,by,bx1-bx0,h-by);
    if(s.frame){tileX(I.top,0,w,-1.5*u,9*u);tileY(I.side,-1*u,0,by,9*u);g.save();g.translate(w+1*u,0);g.scale(-1,1);tileY(I.side,0,0,by,9*u);g.restore();}
    tileX(I.top,bx0,bx1,by-4.5*u,9*u);
    if(s.frame){const q=62*u;g.drawImage(I['corner-tl'],-6*u,-6*u,q,q);g.drawImage(I['corner-tr'],w+6*u-q,-6*u,q,q);}
    /* the compass: the letters slide on the parchment as the party turns */
    {const cw=118*k,ch=cw*I.compass.height/I.compass.width,cx=X(160)-cw/2,cy=-2*u;g.drawImage(I.compass,cx,cy,cw,ch);g.save();g.beginPath();g.rect(cx+cw*.19,cy+ch*.25,cw*.62,ch*.45);g.clip();g.textAlign='center';g.textBaseline='middle';const d=(450-s.facing*360/256)%360;
     ['N','NE','E','SE','S','SW','W','NW'].forEach((t,i)=>{const a=((i*45-d+540+360)%360)-180;if(Math.abs(a)>80)return;g.globalAlpha=Math.min(1,(80-Math.abs(a))/25);g.font='700 '+ch*(i%2?.2:.33)+'px Georgia,serif';g.fillStyle=t==='N'?'#8a1f12':'#3a2410';g.fillText(t,cx+cw/2+a*cw*.0052,cy+ch*.485);});g.restore();g.globalAlpha=1;
     const nh=ch*.36;g.drawImage(I.needle,cx+cw/2-nh*.39,cy+ch*.02,nh*.78,nh);}
    const oval=(x,key,img,face,active,hurt,dead)=>{const ow=27*k,oh=ow*428/282,ox=X(x+14)-ow/2,oy=Y(182.5)-oh/2;const pic=face?(active?I['portrait-on']:hurt?I['portrait-hurt']:I.portrait):I['portrait-empty'];g.drawImage(pic,ox,oy,ow,oh);
      if(face){g.save();g.beginPath();g.ellipse(ox+ow*.5,oy+oh*.523,ow*.305,oh*.325,0,0,7);g.clip();const fh=oh*.68,fw=Math.max(ow*.62,fh*face.width/face.height/1.2);g.imageSmoothingEnabled=false;g.drawImage(face,ox+ow/2-fw/2,oy+oh*.523-fh/2,fw,fh);g.imageSmoothingEnabled=true;
        const v=g.createRadialGradient(ox+ow/2,oy+oh*.5,ow*.12,ox+ow/2,oy+oh*.52,oh*.36);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.6)');g.fillStyle=v;g.fillRect(ox,oy,ow,oh);if(dead){g.fillStyle='rgba(18,14,18,.55)';g.fillRect(ox,oy,ow,oh);g.globalAlpha=.75;g.drawImage(I['portrait-empty'],58,120,165,210,ox+ow*.2,oy+oh*.28,ow*.6,oh*.5);g.globalAlpha=1;}if(active){g.strokeStyle='rgba(230,50,30,.9)';g.lineWidth=Math.max(1.5,.5*k);g.beginPath();g.ellipse(ox+ow*.5,oy+oh*.523,ow*.31,oh*.33,0,0,7);g.stroke();}g.restore();}};
    const tube=(x,f,off)=>{const th=33*ky,tw=th*147/805,tx=X(x+2.5)-tw/2,ty=Y(182.5)-th/2;g.fillStyle='rgba(8,8,12,.85)';g.fillRect(tx+tw*.2,ty+th*.15,tw*.6,th*.7);const fh=th*.68*Math.max(0,Math.min(1,f)),fi=I['tube-fill'];if(!off&&fh>0){const sy=fi.height*(.14+.86*(1-Math.max(0,Math.min(1,f))));g.drawImage(fi,0,sy,fi.width,fi.height-sy,tx+tw*.2,ty+th*.84-fh,tw*.6,fh);}g.drawImage(I.tube,tx,ty,tw,th);};
    const button=(n,x,y,wd,ht,st)=>{const q=Math.min(wd*k,ht*ky),bx=X(x)+(wd*k-q)/2,y0=Y(y)+(ht*ky-q)/2+(st.down?u*.6:0);g.save();g.imageSmoothingEnabled=typeof n==='string';g.drawImage(typeof n==='string'?I[n]:n,bx,y0,q,q);if(st.off||st.down){g.fillStyle=st.off?'rgba(20,18,22,.72)':'rgba(0,0,0,.25)';g.fillRect(bx+q*.02,y0+q*.02,q*.96,q*.96);}else if(st.hot||st.on){g.fillStyle='rgba(255,240,200,.12)';g.fillRect(bx,y0,q,q);}g.restore();   /* shades laid over, not canvas filters, which some browsers lack */
      if(!st.off&&(st.hot||st.on)){g.save();g.strokeStyle=st.on?'#ffce5a':'#e2462a';g.shadowColor=g.strokeStyle;g.shadowBlur=5*u;g.lineWidth=Math.max(1.5,.9*u);g.strokeRect(bx+1,y0+1,q-2,q-2);g.restore();}};
    if(s.combat){const C=s.combat;oval(20,C.key,null,C.face,true);tube(50,C.f);C.icons.forEach((ic,i)=>{if(ic)button(COMBAT[ic.n]||ic.pic,66+i*26,171,25,22,{off:!ic.ok,hot:C.hot===i,down:C.down===i});});return true;}
    for(let i=0;i<6;i++){const p=s.party[i];oval(56+i*35,p&&p.key,null,p&&p.face,s.active===i&&p,p&&p.hurt,p&&p.dead);tube(86+i*35,p?p.f:0,!p);}
    for(const [id,n,x,y] of s.buttons)button(n,x-1,y-1,18,15,{hot:s.hot===id,down:s.down===id,on:s.on&&s.on[id]});
    return true;}}
root.TSPainted=Painted;
})(window);
