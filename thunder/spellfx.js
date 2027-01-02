/* Thunderscape: the painted spell effects (ours), after the game's own picture sequences (SHAPE/*.SHP): the same story in the same time, but drawn
   over the whole window from its very edges. Art in ui/skins/spells.
   await TSSpells.play(name, {spell, seconds, back, box: () => [x, y, w, h], spot: () => [x, y, size]}) -> true if it was shown, false if the game's own should be */
(function(root){
'use strict';
const me=document.currentScript&&document.currentScript.src,base=me?me.replace(/thunder\/spellfx\.js.*$/,'ui/skins/spells/'):'../ui/skins/spells/';
const NAMES='lightning tendrils orb-fire orb-violet orb-acid orb-ice orb-burst orb-spiral flames fireball water crown wind-arcs wind-ring star star-gold skull-open skull-shut cloud drop splash net'.split(' ');
let I=null,left=0,failed=false,C=null;
function load(){if(I)return;I={};left=NAMES.length;for(const n of NAMES){const i=new Image();i.onload=()=>left--;i.onerror=()=>{if(i.again){failed=true;return;}i.again=true;setTimeout(()=>{i.src+='?again';},1500);};i.src=base+n+'.webp';I[n]=i;}}
const cl=(v,a,b)=>Math.max(a===undefined?0:a,Math.min(b===undefined?1:b,v)),seg=(p,a,b)=>cl((p-a)/(b-a)),ease=t=>t*t*(3-2*t),hill=(p,a,b,c,d)=>Math.min(seg(p,a,b),1-seg(p,c,d)),rnd=k=>{const s=Math.sin(k*127.1+11.7)*43758.5453;return s-Math.floor(s);};
/* which orb ends a bolt, and the colour its lightning takes */
const BOLT={fire_ball:['fire'],mana_bolt:['violet','#a060ff'],lightning_bolt:['burst'],acid_bolt:['acid','#70ff40'],poison_dart:['acid','#70ff40'],ice_missile:['ice','#70c8ff']};
const tinted=new Map();
function tint(n,col){if(!col)return I[n];const k=n+col;if(!tinted.has(k)){const i=I[n],c=document.createElement('canvas');c.width=i.width;c.height=i.height;const g=c.getContext('2d');g.drawImage(i,0,0);g.globalCompositeOperation='color';g.fillStyle=col;g.fillRect(0,0,c.width,c.height);g.globalCompositeOperation='destination-in';g.drawImage(i,0,0);tinted.set(k,c);}return tinted.get(k);}
function kit(g,w,h){const cx=w/2,cy=h*.43,K={cx,cy,
  /* a picture with its middle at x, y, W wide */
  put(i,x,y,W,o){o=o||{};const H=(o.h||W*i.height/i.width);if(!(W>0))return;g.save();g.globalAlpha=cl(o.a===undefined?1:o.a);if(!o.solid)g.globalCompositeOperation='lighter';g.translate(x,y);if(o.r)g.rotate(o.r);if(o.flip)g.scale(-1,1);g.drawImage(i,-W/2,-H/2,W,H);g.restore();},
  fill(col,a){if(a<=0)return;g.save();g.globalAlpha=cl(a);g.fillStyle=col;g.fillRect(0,0,w,h);g.restore();},
  glow(x,y,r,col,a){if(a<=0||r<=0)return;const q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,col+'1)');q.addColorStop(.45,col+'.55)');q.addColorStop(1,col+'0)');g.save();g.globalAlpha=cl(a);g.globalCompositeOperation='lighter';g.fillStyle=q;g.fillRect(x-r,y-r,2*r,2*r);g.restore();},
  /* light along the window's four edges */
  edge(col,a,d){if(a<=0)return;g.save();g.globalAlpha=cl(a);g.globalCompositeOperation='lighter';for(const [x0,y0,x1,y1,X,Y,W,H] of [[0,0,d,0,0,0,d,h],[w,0,w-d,0,w-d,0,d,h],[0,0,0,d,0,0,w,d],[0,h,0,h-d,0,h-d,w,d]]){const q=g.createLinearGradient(x0,y0,x1,y1);q.addColorStop(0,col+'.9)');q.addColorStop(.3,col+'.35)');q.addColorStop(1,col+'0)');g.fillStyle=q;g.fillRect(X,Y,W,H);}g.restore();},
  /* only what lies further than r from the middle */
  outside(r,f){g.save();g.beginPath();g.rect(0,0,w,h);if(r>0){g.moveTo(cx+r,cy);g.arc(cx,cy,r,0,Math.PI*2,true);}g.clip('evenodd');f();g.restore();}};return K;}
const far=(w,h)=>Math.hypot(w,h)/2;
/* each effect: p runs from 0 to 1 */
const FX={
 FIREBALL(g,w,h,p,o){const K=kit(g,w,h),[orb,col]=BOLT[o.spell]||BOLT.fire_ball,c=orb==='violet'?'rgba(150,80,255,':orb==='acid'?'rgba(90,220,40,':orb==='ice'?'rgba(90,180,255,':'rgba(255,120,30,',fl=.94+.06*Math.sin(p*13);   /* steady light: no quick flashing over a whole window */
  K.edge(c,hill(p,0,.3,.55,.8)*fl,h*.22);const a=hill(p,.2,.3,.66,.76);if(a>0)K.outside(far(w,h)*(1-ease(seg(p,.2,.5))),()=>{const i=tint('lightning',col),W=Math.max(w,h*1.5),j=Math.sin(p*16)*w*.004,m=p>.5;K.put(i,K.cx+j,h*.43,W*1.01,{h:h*1.02,a:a*fl,flip:!!m});});
  const s=p<.72?ease(seg(p,.42,.72)):1-ease(seg(p,.8,1));if(s>0){K.glow(K.cx,K.cy,h*.62*s,c,.55*s);K.put(I['orb-'+orb],K.cx,K.cy,h*.95*s,{r:p*3});}},
 ACIDRAIN(g,w,h,p){const K=kit(g,w,h),a=hill(p,0,.14,.82,1),c=I.cloud,H=h*.42,y=-H*(1-ease(seg(p,0,.16)))*1.05;K.fill('#04140a',a*.35);
  const n=Math.round(w/h*40);for(let i=0;i<n;i++){const t0=.12+rnd(i)*.6,t=(p-t0)/.11;if(t<0)continue;const d=.5+rnd(i+50)*.5,x=(i+.5+rnd(i+90)*.8-.4)/n*w,y1=h*(.55+.42*d),W=h*.055*d;if(t<1){const Y=h*.16+(y1-h*.16)*t*t;K.put(I.drop,x,Y-W*2,W,{solid:true,a:.95});}else if(t<2.1)K.put(I.splash,x,y1-h*.02*d,h*.26*d*(.5+.5*seg(t,1,1.5)),{solid:true,a:1-seg(t,1.5,2.1)});}
  g.save();g.globalAlpha=a;const W=H*c.width/c.height,sh=p*h*.12;for(let x=-W*.25-sh,k=0;x<w+W*.2;x+=W*.82,k++){g.save();if(k&1){g.translate(x+W,y);g.scale(-1,1);g.drawImage(c,0,0,W,H);}else g.drawImage(c,x,y,W,H);g.restore();}g.restore();K.fill('#dfe8ff',.16*Math.max(hill(p,.2,.215,.22,.3),hill(p,.55,.565,.57,.65)));},
 BARRIER(g,w,h,p){const K=kit(g,w,h),a=hill(p,0,.35,.65,1);K.edge('rgba(190,90,230,',a*(.85+.15*Math.sin(p*40)),h*.2);K.edge('rgba(255,210,255,',a*.8,h*.04);},
 BREATH(g,w,h,p){const K=kit(g,w,h),i=I.flames,up=ease(seg(p,0,.26))*(1-ease(seg(p,.34,.58)));if(up>0){K.edge('rgba(255,90,10,',up*.5,h*.3);for(let L=0;L<2;L++){const H=h*(L?.62:.85)*up*(.94+.06*Math.sin(p*60+L)),W=h*(L?1.9:2.5);g.save();g.globalCompositeOperation='lighter';g.globalAlpha=L?.95:.6;const o=((L?-1:1)*p*h*.9)%W;for(let x=-W*1.2+o,k=L;x<w+W;x+=W*.96,k++){g.save();if(k&1){g.translate(x+W,0);g.scale(-1,1);g.drawImage(i,0,h-H,W,H);}else g.drawImage(i,x,h-H,W,H);g.restore();}g.restore();}}
  const t=seg(p,.36,.96);if(t>0&&t<1){const q=ease(t),x=w*.5+Math.sin(q*Math.PI*.9)*w*.1*(1-q)+w*.62*q*q,y=h*(1.02-1.02*Math.sin(Math.min(1,q*1.25)*Math.PI/2)*.66)+h*.05*q,r=-Math.PI/2*(1-ease(seg(q,.25,.75))),W=h*(1.15-.55*q);K.glow(x+Math.cos(r)*W*.3,y+Math.sin(r)*W*.3,h*.45*(1-q*.4),'rgba(255,120,20,',.5);K.put(I.fireball,x,y,W,{r,a:hill(t,0,.08,.9,1)});}},
 DEATH(g,w,h,p){const K=kit(g,w,h),t=ease(seg(p,0,.45)),a=1-seg(p,.64,.8),W=Math.max(w,h*1.5);if(a>0){K.fill('#06240a',.5*t*a);g.save();g.globalAlpha=1;
    for(let L=0;L<2;L++){const k=1.9-.84*t+(L?.07*t:0),s=Math.sin(p*14+L*2)*.03;K.put(I.tendrils,K.cx,h*.5,W*k*1.02,{h:h*k*1.04,a:a*(L?.65*t:1),r:s,flip:!!L});}
    const c=hill(p,.3,.5,.7,.9);K.glow(K.cx,K.cy,h*.8*c,'rgba(190,255,150,',c);g.restore();}
  const z=ease(seg(p,.28,.56)),b=1-seg(p,.66,.78);if(z>0&&b>0){const op=p>.47,i=op?I['skull-open']:I['skull-shut'];K.put(i,K.cx,K.cy+h*.02*z,h*.4*z*(1+.05*Math.sin(p*50)*z),{solid:true,a:b});}
  const s=hill(p,.62,.76,.84,1);if(s>0)K.put(I['orb-acid'],K.cx,K.cy,h*.7*s,{r:p*4});},
 BURST(g,w,h,p,rays){const K=kit(g,w,h),t=seg(p,0,.34),b=hill(p,0,.3,.4,.62),s=p<.34?ease(t):1-ease(seg(p,.4,1));K.fill('#fff',b*.72);K.glow(K.cx,K.cy,far(w,h)*1.25*b,'rgba(235,240,255,',b);K.put(I['orb-burst'],K.cx,K.cy,h*(.35+(rays?2.6:2)*b)*Math.max(s,b),{r:rays?p*.8:0,a:s*1.3});K.put(I['orb-burst'],K.cx,K.cy,h*.85*s,{r:-p*1.5,a:s*1.4});},
 DISIN(g,w,h,p){FX.BURST(g,w,h,p,true);},FLASH(g,w,h,p){FX.BURST(g,w,h,p,false);},
 MAELSTOR(g,w,h,p){const K=kit(g,w,h),t=ease(seg(p,0,.36)),a=1-seg(p,.55,.74),i=I.water;
  if(a>0){const H=Math.max(h*.95,w*.34),y=h*.03+Math.sin(p*22)*h*.012,half=w/2*t,soft=h*.3;g.save();g.globalAlpha=a;g.drawImage(i,0,y,w,H);g.globalCompositeOperation='lighter';g.globalAlpha=a*.35;g.drawImage(i,-w*.01,y+h*.01*Math.sin(p*40),w*1.02,H);
    if(t<1){g.globalAlpha=1;g.globalCompositeOperation='destination-out';const L=half*1.12-soft*.6,q=g.createLinearGradient(L,0,L+soft,0),z=g.createLinearGradient(w-L,0,w-L-soft,0);for(const k of [q,z]){k.addColorStop(0,'rgba(0,0,0,0)');k.addColorStop(1,'#000');}g.fillStyle=q;g.fillRect(0,0,w/2,h);g.fillStyle=z;g.fillRect(w/2,0,w/2,h);}g.restore();}
  g.save();g.globalCompositeOperation='destination-over';K.fill('#02101e',.4*hill(p,0,.3,.6,1));g.restore();
  const c=hill(p,.34,.5,.66,.86);if(c>0){K.put(I.crown,K.cx,h*.82,h*(.7+.7*seg(p,.34,.7)),{a:c});K.glow(K.cx,h*.72,h*.5*c,'rgba(90,190,255,',.45*c);}
  const q=seg(p,.4,1);if(q>0)for(let k=0;k<60;k++){const v=.35+rnd(k)*.65,an=rnd(k+70)*Math.PI,x=K.cx+Math.cos(an)*h*.62*v*q*1.3,y=h*.8-Math.sin(an)*h*1.15*v*q+h*.95*q*q*v,r=h*.007*(1+rnd(k+9));g.save();g.globalAlpha=(1-seg(q,.55,1))*.9;g.fillStyle=k%3?'#9fe0ff':'#fff';g.beginPath();g.arc(x,y,r,0,7);g.fill();g.restore();}},
 TELEPORT(g,w,h,p){const K=kit(g,w,h),a=hill(p,0,.25,.75,1),s=p<.6?.12+.5*seg(p,0,.45)+2.4*ease(seg(p,.45,.66)):3*(1-ease(seg(p,.66,1)));K.edge('rgba(90,160,255,',a*(.8+.2*Math.sin(p*45)),h*.16);K.put(I['orb-spiral'],K.cx,K.cy,h*s,{r:p*9,a:1});K.glow(K.cx,K.cy,h*.9*hill(p,.45,.62,.68,1),'rgba(170,215,255,',1);},
 TWINKLE(g,w,h,p){const K=kit(g,w,h),n=26,a=hill(p,0,.1,.85,1);for(let k=0;k<n;k++){const ph=rnd(k)*.7,t=cl((p-ph)/.3),b=Math.sin(t*Math.PI);if(b<=0)continue;const an=rnd(k+20)*6.28,d=Math.sqrt(rnd(k+40));K.put(I.star,K.cx+Math.cos(an)*d*w*.34,K.cy+h*.04+Math.sin(an)*d*h*.34,h*(.14+.3*rnd(k+60))*b,{a:a*(.5+.5*b),r:t*.4});}},
 WEB(g,w,h,p){const K=kit(g,w,h),u=ease(seg(p,0,.45)),d=ease(seg(p,.52,.92)),W=Math.max(w*1.15,h*1.5),H=h*(.2+1.05*u)*(1-.84*d),y=h*(1.12-.66*u)+h*.5*d;K.put(I.net,K.cx+Math.sin(p*9)*w*.01,y,W*(.5+.5*u),{h:H,solid:true,a:hill(p,0,.05,.9,1),r:Math.sin(p*7)*.05});},
 WHIRL(g,w,h,p){const K=kit(g,w,h),t=ease(seg(p,0,.45)),r=p*9,a=1-seg(p,.42,.55);if(a>0){const s=far(w,h)*2.5*(1-t)+h*1.15*t;K.put(I['wind-arcs'],K.cx,K.cy,s,{r,a});K.put(I['wind-arcs'],K.cx,K.cy,s*.8,{r:r*1.2+2,a:a*.5});}
  const b=hill(p,.4,.52,.74,.88),q=1-.55*ease(seg(p,.55,.9));if(b>0){K.put(I['wind-ring'],K.cx,K.cy,h*1.2*q,{r:r*1.15,a:b});K.put(I['wind-ring'],K.cx,K.cy,h*.75*q,{r:r*1.6,a:b*.7});}
  const e=seg(p,.76,1);if(e>0)K.put(I['wind-arcs'],K.cx,K.cy,h*(.6+2.6*e),{r,a:(1-e)*.8});}};
FX.HEAL=FX.SPELL=FX.TWINKLE;
function spark(g,w,h,p,o){const K=kit(g,w,h),[x,y,z]=o.spot;K.glow(x,y,z*.85,'rgba(255,200,90,',.5*Math.sin(p*Math.PI));for(let k=0;k<14;k++){const t=cl((p-rnd(k)*.65)/.35),b=Math.sin(t*Math.PI);if(b>0)K.put(I['star-gold'],x+(rnd(k+20)-.5)*z*1.15,y+(rnd(k+40)-.5)*z*1.15-t*z*.2,z*(.35+.4*rnd(k+60))*b,{a:b});}}
/* how long each is shown at least, in seconds: the shortest of the game's own are over in a blink on a whole screen */
const LEAST={DISIN:.8,FLASH:.75,TWINKLE:1,HEAL:1,FIREBALL:1.1,SMLTWINK:.9};
let token=0;
async function play(name,o){load();if(left>0||failed||!(FX[name]||name==='SMLTWINK'&&o.spot&&o.spot()))return false;const me=++token;if(!C){C=document.createElement('canvas');C.id='fx';C.setAttribute('aria-hidden','true');document.body.appendChild(C);}
  const g=C.getContext('2d'),S=Math.max(LEAST[name]||.7,o.seconds||1)*1000;let t=0,last=performance.now();const sp=name==='SMLTWINK';
  try{for(;;){const [x,y,w,h]=sp?[0,0,innerWidth,innerHeight]:o.box(),q=Math.min(1,1400/Math.max(w,h))*Math.min(2,devicePixelRatio||1),W=Math.round(w*q),H=Math.round(h*q);if(C.width!==W||C.height!==H){C.width=W;C.height=H;}
    Object.assign(C.style,{position:'fixed',left:x+'px',top:y+'px',width:w+'px',height:h+'px',zIndex:sp?7:3,pointerEvents:'none',display:'block'});g.setTransform(q,0,0,q,0,0);g.clearRect(0,0,w,h);const p=Math.min(1,t/S),spot=sp&&o.spot();if(!sp||spot)(sp?spark:FX[name])(g,w,h,o.back?1-p:p,sp?{spot}:o);if(p>=1)break;
    await new Promise(r=>{let d=false;const go=()=>{if(!d){d=true;r();}};requestAnimationFrame(go);setTimeout(go,120);});if(me!==token||o.stop&&o.stop())break;const n=performance.now();t+=Math.min(250,n-last);last=n;}}
  catch(e){console.error(e);}
  if(me===token){C.style.display='none';g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,C.width,C.height);}return true;}
root.TSSpells={play,load,get ready(){return !!I&&left===0&&!failed;},draw(name,g,w,h,p,o){(name==='SMLTWINK'?spark:FX[name])(g,w,h,p,o||{});}};
})(window);
