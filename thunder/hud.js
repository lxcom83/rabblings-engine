/* Thunderscape: the adventure screen's frame (SHAPE/ALL.SHP) drawn over the 3D view, as the original lays it out: pillars,
   gargoyles, the compass, the bar of six portraits with their health bars, and the six action buttons. Our own code.
   new Hud(art) ; hud.draw(screen, state) ; hud.hit(x, y) -> what is under the pointer. Positions measured in DOSBox. */
(function(root){
'use strict';
const L={top:[24,18,0],bottom:[25,0,166],left:[26,0,0],right:[27,302,0],garg:[[28,18,16],[29,237,16]],
  compass:{strip:37,win:[134,3,52,9],needle:[42,158,3],e:25.5},
  housing:[118,202],plain:[40,92],end:18,   /* ours, for the full screen: the compass's part of the top piece (screen x), a plain stretch of it, and the plain end of the bottom piece */
  slot:{x:56,y:171,dx:35,w:28,h:26},bar:{shape:38,x:86,y:171},
  /* the action buttons: four pictures each (up, lit, down, off), where they sit, and what they do (rule book page 3) */
  buttons:[['missile',4,19,171],['spell',12,36,171],['crouch',16,28,185],['map',0,269,171],['disk',8,286,171],['options',20,278,185]]};   /* checked in DOSBox 29 Dec: the square at the top right opens Load/Save, the round 0 below opens Options */
class Hud{constructor(art){this.A=art.shp('ALL');this.small=art.shp('SMALLPRT');this.font=art.font('SMALL');this.CB=art.shp('COMBAT');this.SP=art.shp('SPELL');}
  /* st = {party:[{portrait, hp, maxhp}], active, facing (0-255, 0 east), hot / down (button id), on: {button id: lit}, text: [lines]} */
  draw(S,st){const A=this.A;S.px.fill(0);
    const put=(k,x,y)=>S.draw(A[k],x,y);if(st.painted);else if(st.wide)this.top(S);else{put(...L.left);put(...L.right);put(...L.top);for(const g of L.garg)put(...g);}
    /* the compass: the strip of letters slides under the window so the way the party faces sits under the needle */
    if(!st.painted){const C=L.compass,strip=A[C.strip],[wx,wy,ww,wh]=C.win;if(strip){const c=C.e+((st.facing|0)&255);for(let i=0;i<ww;i++){let sx=Math.round(c-ww/2+i)%strip.w;if(sx<0)sx+=strip.w;for(let j=0;j<wh&&j<strip.h;j++){const v=strip.px[j*strip.w+sx];if(v)S.px[(wy+j)*320+wx+i]=v;}}}
    put(C.needle[0],C.needle[1],C.needle[2]);
    put(...L.bottom);}
    const P=st.party||[];for(let i=0;i<6;i++){const p=P[i],x=L.slot.x+i*L.slot.dx;if(p&&p.portrait!=null&&!st.painted)S.draw(this.small[p.portrait],x,L.slot.y);if(!st.painted)this.bar(S,i,p&&p.maxhp?Math.max(0,p.hp)/p.maxhp:1,!p);
      if(p&&p.splat!=null&&this.A[40]&&this.font){/* a blow: the red splat on the portrait with the damage in white */const B=this.A[40];S.draw(B,x+3,L.slot.y+2);const t=String(p.splat);S.text(this.font,t,x+14-(this.font.width(t)>>1),L.slot.y+9);}}
    if(st.active!=null&&P[st.active]&&!st.painted){const x=L.slot.x+st.active*L.slot.dx,y=L.slot.y;for(let i=0;i<28;i++)S.px[y*320+x+i]=S.px[(y+25)*320+x+i]=121;for(let j=0;j<26;j++)S.px[(y+j)*320+x]=S.px[(y+j)*320+x+27]=121;}
    if(!st.painted)for(const [id,k,x,y] of L.buttons){const on=st.on&&st.on[id],lit=on||st.hot===id;put(k+(st.down===id?2:0)+(lit?1:0),x,y);}   /* pictures: plain, lit (red), pressed, pressed and lit */
    this.words=[];
    if(st.text&&st.text.length&&this.font){/* the game's screen text in the 3D window: white with a black edge; answer words
       (the script's ~(n*word) marks) in gold. A line is a string or a list of {s, n} pieces; n marks an answer. */
      const F=this.font,SH={9:36,11:36},GOLD={9:114,11:115};let y=st.textY||118;
      for(const line of st.text){let x=20;for(const p of (typeof line==='string'?[{s:line}]:line)){S.text(F,p.s,x+1,y+1,SH);const x1=S.text(F,p.s,x,y,p.n?GOLD:null);
          if(p.n)this.words.push({n:p.n,x0:x,x1,y0:y-1,y1:y+F.h+1});x=x1;}y+=9;}}
    if(st.entry&&this.font)this.ask(S,st.entry);}
  /* (ours) the full screen: only the compass's own part of the top piece sits over the view here; the frame is drawn round the whole window by frame() */
  top(S){const t=this.A[L.top[0]];if(!t)return;for(let y=0;y<t.h;y++)for(let x=L.housing[0];x<L.housing[1];x++){const v=t.px[y*t.w+x-L.top[1]];if(v)S.px[y*320+x]=v;}}
  /* the game's own frame round a window W wide (200 high): posts at both edges, horned skulls in the corners, and the top and bottom pieces
     carried out to the edges by repeating their plain stretch, every other one turned round so the ends meet. Returns W x 200 picture numbers */
  frame(W){if(this._f&&this._f.W===W)return this._f.px;const A=this.A,px=new Uint8Array(W*200),dx=(W-320)>>1;
    const put=(s,x,y,o)=>{if(!s)return;o=o||{};const a=o.a||0,b=o.b||s.w;for(let j=0;j<s.h;j++)for(let i=a;i<b;i++){const v=s.px[j*s.w+i],X=x+(o.flip?b-1-i:i-a),Y=y+j;if(v&&X>=0&&X<W&&Y>=0&&Y<200)px[Y*W+X]=v;}};
    const top=A[L.top[0]],bot=A[L.bottom[0]];
    /* top: the corner ends of the piece at the window's corners, its thin middle stretch repeated between them and the compass */
    const [h0,h1]=L.housing,half=h0-L.top[1],e0=top.w-half;const run=(from,to,a,b)=>{for(let x=from,k=0;x<to;x+=b-a,k++){const w=Math.min(b-a,to-x);put(top,x,0,k&1?{a:b-w,b,flip:true}:{a,b:a+w});}};
    run(18+L.plain[1],dx+h0,L.plain[0],L.plain[1]);run(dx+h1,W-18-L.plain[1],top.w-L.plain[1],top.w-L.plain[0]);put(top,18,0,{a:0,b:L.plain[1]});put(top,W-18-L.plain[1],0,{a:top.w-L.plain[1]});
    for(let x=dx-L.end,k=0;x>-L.end;x-=L.end,k++)put(bot,x,L.bottom[2],{a:0,b:L.end,flip:!(k&1)});
    for(let x=dx+320,k=0;x<W;x+=L.end,k++)put(bot,x,L.bottom[2],{a:bot.w-L.end,b:bot.w,flip:!(k&1)});
    put(A[L.left[0]],0,0);put(A[L.right[0]],W-18,0);put(A[L.garg[0][0]],18,16);put(A[L.garg[1][0]],W-18-65,16);
    this._f={W,px};return px;}
  /* a top corner of the game's frame, whole: the post's head, the long horns and the gargoyle under them, as one picture (side 0 left, 1 right) */
  corner(side){const w=98,h=37,px=new Uint8Array(w*h),x0=side?320-w:0,A=this.A;for(const [k,x,y] of [side?L.right:L.left,L.top,L.garg[side]]){const s=A[k];if(!s)continue;for(let j=0;j<s.h&&y+j<h;j++)for(let i=0;i<s.w;i++){const v=s.px[j*s.w+i],X=x+i-x0;if(v&&X>=0&&X<w)px[(y+j)*w+X]=v;}}
    return {w,h,px};}
  /* the box a riddle's answer is typed in (MAIN.EXE 0x6f175 the box, 0x6f1df the letters): 120 by 30, letters 8 in and 13 down, a winking mark after them */
  ask(S,e){const [x,y,w,h]=e.at,B=this.A[L.bar.shape],F=this.font;for(let j=0;j<h;j++)for(let i=0;i<w;i++){const ed=i<1||j<1||i>=w-1||j>=h-1,in2=!ed&&(i<2||j<2||i>=w-2||j>=h-2);S.px[(y+j)*320+x+i]=ed||in2&&(i+j)%2?115:36;}
    const x1=S.text(F,e.s,x+8,y+13,null);if(e.wink)for(let j=0;j<7;j++)for(let i=0;i<4;i++)S.px[(y+13+j)*320+x1+1+i]=114;}
  /* the Combat Menu bar (COMBAT.SHP 0) over the bottom of the screen: the character giving orders, their health, nine
     icons (each icon's pictures: plain, lit, pressed, shaded), the gold name of the icon under the pointer, and the
     character's last order in the 3D window. c: {portrait, hp, maxhp, icons, hot, down, tip, order} */
  combat(S,c,B,painted){const CB=this.CB,F=this.font;if(!CB||!CB[0])return;const [bx,by]=B.at||[0,164];if(!painted){S.draw(CB[0],bx,by);
    if(c.portrait!=null&&this.small[c.portrait])S.draw(this.small[c.portrait],...(B.portrait||[20,171]));
    const HB=this.A[L.bar.shape];if(HB){const [hx,hy]=B.health_bar||[50,171],keep=Math.round(HB.h*Math.max(0,Math.min(1,c.maxhp?c.hp/c.maxhp:1)));
      for(let j=0;j<HB.h;j++)for(let k=0;k<HB.w;k++)S.px[(hy+j)*320+hx+k]=j>=HB.h-keep?HB.px[j*HB.w+k]:16;}
    const [ix,iy]=B.first_icon||[66,171],step=B.icon_step||26;
    (c.icons||[]).forEach((ic,i)=>{if(!ic)return;const k=ic.icon+(ic.ok?(c.down===i?2:c.hot===i?1:0):3);if(CB[k])S.draw(CB[k],ix+i*step,iy);});}
    if(F&&c.tip){const [tx,ty]=B.tip_at||[144,191];S.text(F,c.tip,tx+1,ty+1,{9:36,11:36});S.text(F,c.tip,tx,ty,{9:114,11:115});}
    if(F&&c.order){const [ox,oy]=B.order_text_at||[20,147];S.text(F,c.order,ox+1,oy+1,{9:36,11:36});S.text(F,c.order,ox,oy);}}
  /* the Cast Spell panel (SPELL.SHP): the character's spells (the chosen one blue), mana, the chosen spell's cost and its
     power bar. p: {names, sel, top, mana, cost, power, steps, hot} */
  spell(S,p,B){const SP=this.SP,F=this.font;if(!SP||!SP[0])return;S.draw(SP[0],...B.at);
    const [lx,ly]=B.list_at,st=B.list_step||7,rows=B.list_rows||9;
    for(let i=0;i<rows&&p.top+i<p.names.length;i++){const k=p.top+i,y=ly+i*st;S.text(F,p.names[k],lx,y,k===p.sel?{9:228,11:230}:null);}
    for(const [id,b] of [['cast',B.cast],['exit',B.exit]]){const [x,y,k]=b;S.draw(SP[k+(p.hot===id?1:0)],x,y);}
    const num=(v,[x,y])=>{const t=String(v);S.text(F,t,x-(F.width(t)>>1),y);};num(p.mana,B.mana_at);num(p.cost,B.cost_at);
    const [bx,by,bk]=B.power_bar,bar=SP[bk];if(bar){const w=Math.max(1,Math.round(bar.w*(p.power-1)/Math.max(1,p.steps-1)));for(let j=0;j<bar.h;j++)for(let i=0;i<w;i++){const v=bar.px[j*bar.w+i];if(v)S.px[(by+j)*320+bx+i]=v;}
      const g=SP[B.gem||10];if(g)S.draw(g,bx+w+7,by+6);}}   /* the gem on the slider under the bar marks the power */
  /* what on the spell panel is at this point: 'cast', 'exit', 'lower', 'raise', a list row number, or null */
  spellHit(x,y,B,p){const inb=(b,w,h)=>x>=b[0]&&x<b[0]+w&&y>=b[1]&&y<b[1]+h;if(inb(B.cast,42,11))return 'cast';if(inb(B.exit,42,11))return 'exit';
    const r=(a)=>x>=a[0]&&x<a[2]&&y>=a[1]&&y<a[3];if(r(B.lower))return 'lower';if(r(B.raise))return 'raise';
    const [lx,ly]=B.list_at,st=B.list_step||7;if(x>=lx&&x<lx+110&&y>=ly&&y<ly+st*(B.list_rows||9)){const k=p.top+Math.floor((y-ly)/st);return k<p.names.length?k:null;}return null;}
  /* which of the nine combat icons is at this point, or -1 */
  combatIcon(x,y,B){const [ix,iy]=(B&&B.first_icon)||[66,171],step=(B&&B.icon_step)||26;if(y<iy||y>=iy+23||x<ix)return -1;const i=Math.floor((x-ix)/step);return i<9&&(x-ix)%step<26?i:-1;}
  /* which answer word is under the pointer (screen pixels), or 0 */
  word(x,y){for(const w of this.words||[])if(x>=w.x0&&x<w.x1&&y>=w.y0&&y<w.y1)return w.n;return 0;}
  /* the blue health bar: the picture's own colours, cut down from the top as health falls */
  bar(S,i,f,empty){const B=this.A[L.bar.shape];if(!B)return;const x=L.bar.x+i*L.slot.dx,y=L.bar.y,keep=Math.round(B.h*f);
    for(let j=0;j<B.h;j++)for(let k=0;k<B.w;k++)S.px[(y+j)*320+x+k]=j>=B.h-keep?B.px[j*B.w+k]:16;}
  hit(x,y){const wb=this.wide&&this.wide.buttons;if(wb){for(const b of wb)if(x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h)return {button:b.id,tip:b.tip};}else for(const [id,k,bx,by] of L.buttons){const s=this.A[k];if(s&&x>=bx&&x<bx+s.w&&y>=by&&y<by+s.h)return {button:id};}
    if(y>=L.slot.y&&y<L.slot.y+L.slot.h){const i=Math.floor((x-L.slot.x)/L.slot.dx);if(i>=0&&i<6&&x-L.slot.x-i*L.slot.dx<L.slot.w)return {slot:i};}
    const w=this.wide;if(w){if(y>=166&&(w.frame||x>=0&&x<320))return {frame:true};return {view:true};}
    if(y>=166||x<18||x>=302)return {frame:true};return {view:true};}}
const api={Hud,LAYOUT:L};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.TSHud=api;
})(typeof self!=='undefined'?self:this);
