// Realms of Arkania 1 (Blade of Destiny): the game's own screen around the view.
// Everything is read from the player's copy: the frame picture, the icons, the letters, the clock.
// Positions and rules are described in FORMATS.md, "The screen".
(function(root,make){const m=typeof module!=='undefined'&&module.exports;const api=make(m?require('./roa1.js'):root.ROA1);if(m)module.exports=api;else root.ROA1FRAME=api;})(this,R=>{
'use strict';
const W=320,H=200;
const HERO_X=[3,46,89,132,175,218,275];                                        // left edge of each portrait; the seventh is the companion
const ICON_AT=[0,1,2,3,4,5,6,7,8].map(i=>({x:241+27*(i%3),y:57+27*(i/3|0)}));
const HOLE={x:16,y:2,w:208,h:135};
const ICON={heroes:0,dismiss:1,remove:2,load:3,save:4,quit:5,pray:6,give:7,leave:8,magic:11,split:12,eat:13,join:15,sleep:17,repair:18,room:19,talk:21,buy:22,sell:24,next:29,skill:25,heal:30,illness:31,poison:32,door:33,force:34,pick:35,info:37,chest:38,map:39,market:43,nojoin:45,lever:46,sound:53,camp:54,haggle:23,onward:26,backward:27,hero:28};
// The parts of the program: the 32 colours of the frame (a grey ramp after black) and the letter table
function findScreen(exe){const out={colours:null,letters:null};
  for(let i=0;i+96<=exe.length&&!out.colours;i++){if(exe[i]||exe[i+1]||exe[i+2]||exe[i+3]!==56)continue;let k=1;while(k<15&&exe[i+3*k]===60-4*k&&exe[i+3*k+1]===60-4*k&&exe[i+3*k+2]===60-4*k)k++;if(k===15&&exe[i+93]===60&&exe[i+94]===60&&exe[i+95]===60)out.colours=exe.slice(i,i+96);}
  for(let i=0;i+225<=exe.length;i++)if(exe[i]===32&&exe[i+1]===0&&exe[i+3]===65&&exe[i+4]===1&&exe[i+6]===66&&exe[i+7]===2&&exe[i+9]===67&&exe[i+10]===3&&exe[i+2]===6&&exe[i+5]<9){out.letters=new Map();for(let k=0;k<75;k++)out.letters.set(exe[i+3*k],{glyph:exe[i+3*k+1],w:exe[i+3*k+2]});break;}
  return out.colours&&out.letters?out:null;}
function openScreen(arc,found,faceColours){
  const u=R.unpack(arc.get('PLAYM_US')),palette=new Uint8Array(768);R.setColours(palette,0xe0,found.colours);if(faceColours)palette.set(faceColours.subarray(0,192),0);
  const objects=R.openNVF(arc.get('OBJECTS.NVF')),compass=R.openNVF(arc.get('COMPASS'));
  return {found,palette,base:u.slice(0,W*H),icons:arc.get('ICONS'),blanks:arc.get('BICONS'),font:arc.get('FONT6'),compass:[0,1,2,3].map(i=>compass.get(i)),sky:objects.get(12),hills:objects.get(13),sun:objects.get(14),moon:objects.get(15)};}
// Letters: capital glyphs of 8 rows; small letters look like capitals; a colon stands one point higher than it is drawn
const DOS={'Ä':0x8e,'Ö':0x99,'Ü':0x9a,'ß':0xe1};
const letter=(F,c)=>{const n=DOS[c]||c.charCodeAt(0);return F.found.letters.get(n)||F.found.letters.get(n>=97&&n<123?n-32:n)||{glyph:0,w:5};};
const widthOf=(F,s)=>{let w=0;for(const c of s.toUpperCase())w+=letter(F,c).w;return w;};
function write(F,px,s,x,y,colour){for(const c of s.toUpperCase()){const l=letter(F,c),up=c===':'?1:0;for(let r=0;r<7;r++){const bits=F.font[l.glyph*8+r+up]||0;for(let k=0;k<l.w&&k<8;k++)if(bits&128>>k&&x+k<W)px[(y+r)*W+x+k]=colour;}x+=l.w;}return x;}
const put=(px,p,x,y,add,x2=W,y2=H)=>{for(let r=0;r<p.h;r++)for(let c=0;c<p.w;c++){const v=p.pixels[r*p.w+c];if(v&&x+c<x2&&y+r<y2&&x+c>=0)px[(y+r)*W+x+c]=(v+add)&255;}};
const box=(px,x,y,x2,y2,v)=>{for(let r=y;r<=y2;r++)px.fill(v,r*W+x,r*W+x2+1);};
// The height of the sun or moon at step 0..79 of its way: half an ellipse over the hills
const height=p=>Math.round(20-19*Math.sqrt(Math.max(0,1-((p-40)/40)**2)));
// state: {view: RGBA 208x135, dir (0..3, or null for no compass), minutes, icons: nine numbers or null, line, heroes: [{face,name,life,lifeMax,astral,astralMax,away} or null]}
function compose(F,s){
  const px=F.base.slice(),pal=F.palette;
  for(let i=0;i<9;i++){const n=s.icons&&s.icons[i],at=ICON_AT[i],src=n===null||n===undefined?F.blanks:F.icons,o=(n===null||n===undefined?i:n)*576;for(let y=0;y<24;y++)for(let x=0;x<24;x++)px[(at.y+y)*W+at.x+x]=src[o+24*y+x];}
  if(s.dir!==null&&s.dir!==undefined)put(px,F.compass[s.dir],94,115,0);
  const t=s.minutes||0,night=t<420||t>1140,run=(t+(night?t<420?300:-1140:-420))/720,pos=Math.min(79,Math.floor(run*80));
  put(px,F.sky,241,31,0xe0,W,54);put(px,night?F.moon:F.sun,241+pos-2,31+height(pos),0xe0,W,54);put(px,F.hills,241,34,0xe0,W,54);
  box(px,3,140,316,153,0);if(s.line){let w=s.line;while(w&&widthOf(F,w)>307)w=w.slice(0,-1);write(F,px,w,6,143,255);}
  const grey=new Set();
  HERO_X.forEach((x,i)=>{const h=s.heroes&&s.heroes[i];box(px,x,190,x+41,197,0);box(px,x,157,x+31,188,0);box(px,x+33,157,x+39,188,0);if(!h)return;
    if(h.face)for(let r=0;r<32;r++)for(let c=0;c<32;c++)px[(157+r)*W+x+c]=h.face[32*r+c];if(h.away)grey.add(i);
    const n=h.name.split(' ')[0].slice(0,7),chosen=h.tint==='chosen';write(F,px,n,x+Math.max(0,43-widthOf(F,n)>>1),190,chosen?0xfc:h.tint||(h.away?0xe9:255));
    if(chosen)for(const [a,b] of [[156,189],[189,198]]){for(let c=x-1;c<=x+42;c++)px[a*W+c]=px[b*W+c]=0xfc;for(let r=a;r<=b;r++)px[r*W+x-1]=px[r*W+x+42]=0xfc;}
    const bar=(k,now,max,colour)=>{if(!max||now<=0)return;const len=now>=max?30:Math.max(1,Math.trunc(30*now/max));box(px,x+34+4*k,188-len,x+36+4*k,188,colour);};bar(0,h.life,h.lifeMax,0xf0);bar(1,h.astral,h.astralMax,0xf9);});
  if(s.over)s.over(px);
  const o=new Uint8ClampedArray(W*H*4);
  for(let i=0;i<W*H;i++){let c=px[i];o[4*i]=pal[3*c];o[4*i+1]=pal[3*c+1];o[4*i+2]=pal[3*c+2];o[4*i+3]=255;}
  if(night)for(let y=31;y<54;y++)for(let x=241;x<W;x++){const i=y*W+x,c=px[i];if(c>=0xfa&&c<=0xfc){o[4*i]=0;o[4*i+1]=0;o[4*i+2]=[105,97,113][c-0xfa];}}
  for(const i of grey)for(let r=0;r<32;r++)for(let c=0;c<32;c++){const q=4*((157+r)*W+HERO_X[i]+c),g=(o[q]*3+o[q+1]*6+o[q+2])/16;o[q]=o[q+1]=o[q+2]=g;}
  if(s.view)for(let y=0;y<HOLE.h;y++)for(let x=0;x<HOLE.w;x++){const i=(y+HOLE.y)*W+x+HOLE.x;if(px[i])continue;const j=4*(y*HOLE.w+x);o[4*i]=s.view[j];o[4*i+1]=s.view[j+1];o[4*i+2]=s.view[j+2];}
  return o;}
// What lies under a point of the screen
function hit(x,y){if(x>=240&&y<=20)return {menu:true};if(x>=240&&y<57)return {clock:true};
  for(let i=0;i<9;i++){const a=ICON_AT[i];if(x>=a.x&&x<a.x+24&&y>=a.y&&y<a.y+24)return {icon:i};}
  if(y>=157)for(let i=0;i<7;i++)if(x>=HERO_X[i]&&x<HERO_X[i]+42)return {hero:i};
  if(x>=HOLE.x&&x<HOLE.x+HOLE.w&&y>=HOLE.y&&y<HOLE.y+HOLE.h){const u=x-HOLE.x,v=y-HOLE.y;return {walk:u<52?'turn-left':u>=156?'turn-right':v>=88?'back':'forward'};}return {};}
// ---------- the green box with its choices ----------
// The eight colours of the box; both programs hold them in one row
function findBox(exe){for(let o=0;o+27<exe.length;o++)if(exe[o]===56&&exe[o+1]===48&&exe[o+2]===40&&exe[o+3]===56&&exe[o+4]===48&&exe[o+5]===16&&exe[o+18]===11&&exe[o+19]===25&&exe[o+20]===12)return exe.slice(o-3,o+21);return null;}
const boxColours=(palette,found)=>{R.setColours(palette,0xd8,found);palette.set([255,255,255],3*255);};
// Breaks a text into lines of a width; @ and a line break begin a new one. The space after a word has to fit as well
function wrap(F,text,width){const out=[];for(const part of text.split(/[@\n]/)){let now='';const all=part.split(' ').filter(Boolean);for(const [i,w] of all.entries()){const t=now?now+' '+w:w;if(now&&widthOf(F,i<all.length-1?t+' ':t)>width){out.push(now);now=w;}else now=t;}out.push(now);}while(out.length&&!out[out.length-1])out.pop();return out;}
// Where everything stands: rows of 8, the text's lines 7 apart. wide: how many middle parts of 32 lie between the ends of 16
function boxLayout(F,{text='',options=[],wide=3,cx=160,cy=100,extra=0,tint=null,shift=0}){const w=32*wide+32,lines=text?wrap(F,text,w-11):[],rows=lines.length+extra+options.length+2,x=cx-(w>>1),y=Math.max(0,cy-4*rows);
  return {x,y,w,h:8*rows,rows,lines,options,tint,shift,first:y+8*(lines.length+extra+1)};}
function drawBox(F,px,parts,L,chosen=0){const cut=(o,w,x,y)=>{for(let r=0;r<8;r++)for(let c=0;c<w;c++)if(y+r<H&&x+c<W)px[(y+r)*W+x+c]=parts[o+r*w+c];};
  for(let i=0;i<L.rows;i++){const last=i===L.rows-1,option=!last&&L.y+8*i>=L.first,[l,m,r]=!i?[0,0x380,0x80]:last?[0x280,0x580,0x300]:[option?0x200:0x100,0x480,0x180],y=L.y+8*i;cut(l,16,L.x,y);for(let x=L.x+16;x<L.x+L.w-16;x+=32)cut(m,32,x,y);cut(r,16,L.x+L.w-16,y);}
  L.lines.forEach((t,i)=>write(F,px,t,L.options.length?L.x+5:L.x+(L.w-widthOf(F,t)>>1)+(L.shift||0),L.y+7+7*i,255));
  L.options.forEach((t,i)=>{const [a,b]=t.split('~'),c=L.tint&&L.tint[i]||255;write(F,px,a,L.x+13,L.first+8*i,c);if(b)write(F,px,b,L.x+L.w-27,L.first+8*i,c);if(i===chosen)box(px,L.x+6,L.first+2+8*i,L.x+9,L.first+5+8*i,0xd9);});}
const optionAt=(L,x,y)=>{const i=Math.floor((y-L.first)/8);return x>=L.x&&x<L.x+L.w&&i>=0&&i<L.options.length?i:-1;};
return {findBox,boxColours,wrap,boxLayout,drawBox,optionAt,letter,findScreen,openScreen,compose,hit,widthOf,write,W,H,HOLE,ICON,HERO_X,ICON_AT,height};
});
