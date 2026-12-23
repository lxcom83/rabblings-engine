/* Rabblings engine: the hovercab's dashboard (CAB.IMG with WHEELSPR, CABFONT, WAYP2, RADAR2). Our own code.
   Places were matched to the DOS game's screen. Colour 0 of CAB.IMG is the windscreen: the 3D view shows there. */
(function(root){
'use strict';
/* CABFONT glyphs: small cyan digits 0-9 (0..9), ':' 10, '$' 11; small green 13..22; small red 23..32;
   big green 54..63, big yellow 64..73, big red 74..83; bar pieces 84..127; the compass strip 128..159 (32 headings,
   N first, turning clockwise); small white digits 160..169. */
const G={cyan:0,colon:10,dollar:11,green:13,red:23,bigGreen:54,bigYellow:64,bigRed:74,compass:128,white:160};
function Cab(files){
  const {cab,wheel,font,wayp,radar}=files;
  const num=(S,base,v,digits,x,y,step)=>{let s=String(Math.max(0,Math.floor(v))).padStart(digits,'0').slice(-digits);for(let i=0;i<s.length;i++)S.spr(font[base+(+s[i])],x+i*step,y);};
  return {
    /* st: {money, time (seconds), armour 0..100, ammo, special, heading (radians, 0 = north, clockwise), steer -1..1,
       speed (mph), battery 0..1, wayText, wayKm, radar:[{x,y}] relative} */
    draw(S,st){
      S.pic(cab,0,0,{key:-1});
      /* steering wheel: 7 frames, 3 straight ahead */
      const f=Math.max(0,Math.min(6,3+Math.round((st.steer||0)*3)));if(wheel&&wheel[f])S.spr(wheel[f],89,153);
      /* money and the clock (bottom left screen) */
      S.spr(font[G.dollar],10,160);num(S,G.cyan,st.money||0,5,17,161,6);
      const m=Math.floor((st.time||0)/60)%100,sec=Math.floor(st.time||0)%60;num(S,G.cyan,m,2,16,169,6);S.spr(font[G.colon],28,169);num(S,G.cyan,sec,2,32,169,6);
      /* armour, top right: big digits, green while it holds, yellow, then red */
      const ar=Math.max(0,Math.min(100,Math.round(st.armour===undefined?100:st.armour)));const ab=ar>50?G.bigGreen:ar>25?G.bigYellow:G.bigRed;
      const as=String(ar);for(let i=0;i<as.length;i++)S.spr(font[ab+(+as[i])],265+(3-as.length+i)*8.5|0,6);
      num(S,G.cyan,st.special||0,3,272,28,4);
      /* the front guns' bullet count (top left screen, green) */
      num(S,G.green,st.ammo||0,3,104,11,4);
      /* compass: 32 headings */
      const h=((Math.round((st.heading||0)/(Math.PI*2)*32)%32)+32)%32;S.spr(font[G.compass+h],138,11);
      /* wayfinder (bottom right): the lit arrow towards the target, what it points at, and how far in km */
      const WA=[[280,157],[293,163],[302,171],[293,184],[280,190],[266,184],[256,171],[266,163]];
      if(wayp&&st.way){const w=st.way;if(w.arrow>=0&&wayp[w.arrow])S.spr(wayp[w.arrow],WA[w.arrow][0],WA[w.arrow][1]);
        const L={'REPAIR':16,'PICK UP':17,'WEAPON':18,'EXIT':19,'DROP OFF':20}[w.label];
        if(L!==undefined&&wayp[L])S.spr(wayp[L],270,172);else if(files.text)files.text(S,w.label,270,172);
        /* the distance: WAYP2 21 is the point, 22..31 the figures, four pixels apart */
        const km=Math.min(99.99,w.km||0).toFixed(2).padStart(5,'0');let x=270;for(const ch of km){const g=ch==='.'?21:22+(+ch);if(wayp[g])S.spr(wayp[g],x,178);x+=4;}}
      /* the passenger's camera (top left screen) */
      if(st.face)S.spr(st.face,98-(st.face.w>>1),26-(st.face.h>>1));
      /* radar dots */
      if(st.radar)for(const d of st.radar){const x=181+Math.round(d.x),y=17+Math.round(d.y);if(x>162&&x<200&&y>2&&y<32)S.rect(x,y,1,1,d.c||40);}
    }};}
const api={Cab,G};
if(typeof module!=='undefined')module.exports=api;else root.QCAB=api;
})(typeof window!=='undefined'?window:globalThis);
