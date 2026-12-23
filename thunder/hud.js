/* Thunderscape: the adventure screen's frame (SHAPE/ALL.SHP) drawn over the 3D view, as the original lays it out: pillars,
   gargoyles, the compass, the bar of six portraits with their health bars, and the six action buttons. Our own code.
   new Hud(art) ; hud.draw(screen, state) ; hud.hit(x, y) -> what is under the pointer. Positions measured in DOSBox. */
(function(root){
'use strict';
const L={top:[24,18,0],bottom:[25,0,166],left:[26,0,0],right:[27,302,0],garg:[[28,18,16],[29,237,16]],
  compass:{strip:37,win:[134,3,52,9],needle:[42,158,3],e:25.5},
  slot:{x:56,y:171,dx:35,w:28,h:26},bar:{shape:38,x:86,y:171},
  /* the action buttons: four pictures each (up, lit, down, off), where they sit, and what they do (rule book page 3) */
  buttons:[['missile',4,19,171],['spell',12,36,171],['crouch',16,28,185],['map',0,269,171],['options',8,286,171],['disk',20,278,185]]};
class Hud{constructor(art){this.A=art.shp('ALL');this.small=art.shp('SMALLPRT');this.font=art.font('SMALL');this.CB=art.shp('COMBAT');}
  /* st = {party:[{portrait, hp, maxhp}], active, facing (0-255, 0 east), hot / down (button id), on: {button id: lit}, text: [lines]} */
  draw(S,st){const A=this.A;S.px.fill(0);
    const put=(k,x,y)=>S.draw(A[k],x,y);put(...L.left);put(...L.right);put(...L.top);for(const g of L.garg)put(...g);
    /* the compass: the strip of letters slides under the window so the way the party faces sits under the needle */
    const C=L.compass,strip=A[C.strip],[wx,wy,ww,wh]=C.win;if(strip){const c=C.e+((st.facing|0)&255);for(let i=0;i<ww;i++){let sx=Math.round(c-ww/2+i)%strip.w;if(sx<0)sx+=strip.w;for(let j=0;j<wh&&j<strip.h;j++){const v=strip.px[j*strip.w+sx];if(v)S.px[(wy+j)*320+wx+i]=v;}}}
    put(C.needle[0],C.needle[1],C.needle[2]);
    put(...L.bottom);
    const P=st.party||[];for(let i=0;i<6;i++){const p=P[i],x=L.slot.x+i*L.slot.dx;if(p&&p.portrait!=null)S.draw(this.small[p.portrait],x,L.slot.y);this.bar(S,i,p&&p.maxhp?Math.max(0,p.hp)/p.maxhp:1,!p);}
    if(st.active!=null&&P[st.active]){const x=L.slot.x+st.active*L.slot.dx,y=L.slot.y;for(let i=0;i<28;i++)S.px[y*320+x+i]=S.px[(y+25)*320+x+i]=121;for(let j=0;j<26;j++)S.px[(y+j)*320+x]=S.px[(y+j)*320+x+27]=121;}
    for(const [id,k,x,y] of L.buttons){const on=st.on&&st.on[id],lit=on||st.hot===id;put(k+(st.down===id?2:0)+(lit?1:0),x,y);}   /* pictures: plain, lit (red), pressed, pressed and lit */
    this.words=[];
    if(st.text&&st.text.length&&this.font){/* the game's screen text in the 3D window: white with a black edge; answer words
       (the script's ~(n*word) marks) in gold. A line is a string or a list of {s, n} pieces; n marks an answer. */
      const F=this.font,SH={9:36,11:36},GOLD={9:114,11:115};let y=st.textY||118;
      for(const line of st.text){let x=20;for(const p of (typeof line==='string'?[{s:line}]:line)){S.text(F,p.s,x+1,y+1,SH);const x1=S.text(F,p.s,x,y,p.n?GOLD:null);
          if(p.n)this.words.push({n:p.n,x0:x,x1,y0:y-1,y1:y+F.h+1});x=x1;}y+=9;}}}
  /* the Combat Menu bar (COMBAT.SHP 0) over the bottom of the screen: the character giving orders, their health, nine
     icons (each icon's pictures: plain, lit, pressed, shaded), the gold name of the icon under the pointer, and the
     character's last order in the 3D window. c: {portrait, hp, maxhp, icons, hot, down, tip, order} */
  combat(S,c,B){const CB=this.CB,F=this.font;if(!CB||!CB[0])return;const [bx,by]=B.at||[0,164];S.draw(CB[0],bx,by);
    if(c.portrait!=null&&this.small[c.portrait])S.draw(this.small[c.portrait],...(B.portrait||[20,171]));
    const HB=this.A[L.bar.shape];if(HB){const [hx,hy]=B.health_bar||[50,171],keep=Math.round(HB.h*Math.max(0,Math.min(1,c.maxhp?c.hp/c.maxhp:1)));
      for(let j=0;j<HB.h;j++)for(let k=0;k<HB.w;k++)S.px[(hy+j)*320+hx+k]=j>=HB.h-keep?HB.px[j*HB.w+k]:16;}
    const [ix,iy]=B.first_icon||[66,171],step=B.icon_step||26;
    (c.icons||[]).forEach((ic,i)=>{if(!ic)return;const k=ic.icon+(ic.ok?(c.down===i?2:c.hot===i?1:0):3);if(CB[k])S.draw(CB[k],ix+i*step,iy);});
    if(F&&c.tip){const [tx,ty]=B.tip_at||[144,191];S.text(F,c.tip,tx+1,ty+1,{9:36,11:36});S.text(F,c.tip,tx,ty,{9:114,11:115});}
    if(F&&c.order){const [ox,oy]=B.order_text_at||[20,147];S.text(F,c.order,ox+1,oy+1,{9:36,11:36});S.text(F,c.order,ox,oy);}}
  /* which of the nine combat icons is at this point, or -1 */
  combatIcon(x,y,B){const [ix,iy]=(B&&B.first_icon)||[66,171],step=(B&&B.icon_step)||26;if(y<iy||y>=iy+23||x<ix)return -1;const i=Math.floor((x-ix)/step);return i<9&&(x-ix)%step<26?i:-1;}
  /* which answer word is under the pointer (screen pixels), or 0 */
  word(x,y){for(const w of this.words||[])if(x>=w.x0&&x<w.x1&&y>=w.y0&&y<w.y1)return w.n;return 0;}
  /* the blue health bar: the picture's own colours, cut down from the top as health falls */
  bar(S,i,f,empty){const B=this.A[L.bar.shape];if(!B)return;const x=L.bar.x+i*L.slot.dx,y=L.bar.y,keep=Math.round(B.h*f);
    for(let j=0;j<B.h;j++)for(let k=0;k<B.w;k++)S.px[(y+j)*320+x+k]=j>=B.h-keep?B.px[j*B.w+k]:16;}
  hit(x,y){for(const [id,k,bx,by] of L.buttons){const s=this.A[k];if(s&&x>=bx&&x<bx+s.w&&y>=by&&y<by+s.h)return {button:id};}
    if(y>=L.slot.y&&y<L.slot.y+L.slot.h){const i=Math.floor((x-L.slot.x)/L.slot.dx);if(i>=0&&i<6&&x-L.slot.x-i*L.slot.dx<L.slot.w)return {slot:i};}
    if(y>=166||x<18||x>=302)return {frame:true};return {view:true};}}
const api={Hud,LAYOUT:L};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.TSHud=api;
})(typeof self!=='undefined'?self:this);
