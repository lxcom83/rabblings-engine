// Realms of Arkania 1 (Blade of Destiny): the intro film.
// The pictures come from the player's INTRODAT.DIR and INTRODAT.VOL. The order, the places and the clock of the film
// are described in FORMATS.md, "The intro"; they were measured from the running game.
(function(root){const api=(()=>{'use strict';
const WIDTH=320,HEIGHT=200;
// ---------- the files ----------
function openDisk(dir,vol){const files=new Map(),mark=[12,...'introdat.vol'].map(c=>typeof c==='string'?c.charCodeAt(0):c);
  for(let i=13;i+20<=dir.length;i++){if(!mark.every((c,k)=>dir[i+k]===c))continue;const n=dir[i-13];if(!n||n>12)continue;const name=String.fromCharCode(...dir.subarray(i-12,i-12+n)).toUpperCase(),o=i+13;
    const at=(dir[o]|dir[o+1]<<8|dir[o+2]<<16|dir[o+3]<<24)>>>0,size=dir[o+4]|dir[o+5]<<8;if(at+size<=vol.length&&!files.has(name))files.set(name,vol.subarray(at,at+size));}
  if(!files.size)throw new Error('INTRODAT.DIR holds no list of files.');return files;}
// A picture: 27 signature bytes, two more, width-1, height-1, a byte, the number of colours, then packed bytes:
// 128+n = n bytes as they are, n = the next byte n times. The palette comes first, then the pixels, high bits first.
function readPicture(b){if(b.length<35||b[26]!==26)throw new Error('This is not an intro picture.');const w=(b[29]|b[30]<<8)+1,h=(b[31]|b[32]<<8)+1,c=b[33]||256,bits=c<=2?1:c<=4?2:c<=16?4:8,out=new Uint8Array(3*c+Math.ceil(w*h*bits/8));
  let i=34,o=0;while(i<b.length&&o<out.length){const k=b[i++];if(k&128){for(let n=k&127;n--;)out[o++]=b[i++];}else{out.fill(b[i++],o,Math.min(out.length,o+k));o+=k;}}
  const pixels=new Uint8Array(w*h),palette=new Uint8Array(768);for(let k=0;k<3*c;k++)palette[k]=(out[k]&63)*255/63|0;
  for(let p=0;p<w*h;p++)pixels[p]=bits===8?out[3*c+p]:out[3*c+(p*bits>>3)]>>8-bits-p*bits%8&(1<<bits)-1;return {w,h,pixels,palette};}
// ---------- drawing ----------
const clamp=v=>v<0?0:v>1?1:v,ramp=(t,a,b)=>clamp((t-a)/(b-a));
const screen=()=>{const s=new Uint8ClampedArray(WIDTH*HEIGHT*4);for(let i=3;i<s.length;i+=4)s[i]=255;return s;};
function dot(s,x,y,pal,c,light){if(x<0||y<0||x>=WIDTH||y>=HEIGHT)return;const o=4*(y*WIDTH+x);s[o]=pal[3*c]*light;s[o+1]=pal[3*c+1]*light;s[o+2]=pal[3*c+2]*light;}
// box [x,y,w,h] of picture p at X,Y; colour 0 is see-through unless solid; nothing outside the window
function lay(s,p,[x,y,w,h],X,Y,light=1,solid=false,win=[0,0,WIDTH,HEIGHT]){for(let r=0;r<h;r++){const yy=Y+r;if(yy<win[1]||yy>=win[1]+win[3])continue;for(let c=0;c<w;c++){const xx=X+c;if(xx<win[0]||xx>=win[0]+win[2])continue;const v=p.pixels[(y+r)*p.w+x+c];if(v||solid)dot(s,xx,yy,p.palette,v,light);}}}
// ---------- letters ----------
const SHEETS={small:{file:'FNT16.ULI',step:17,rows:["abcdefghijklmnopqr","stuvwxyz\u00e4\u00f6\u00fc\ufb01\ufb02><\u203a\u2039?","!,\"().'0123456789A","BCDEFGHIJKLMNOPQRS","TUVWXYZ\u00c4\u00d6\u00dc-"],high:18},
  capital:{file:'FNT32_1.ULI',step:33,rows:["ABCDEFGHI","JKLMNOPQR","STUVWXYZ\u00c4","\u00d6\u00dc-"],high:33,down:5},lower:{file:'FNT32_2.ULI',step:33,rows:["abcdefghi","jklmnopqr","stuvwxyz\u00e4","\u00f6\u00fc\ufb01\ufb02><\u203a\u2039?","!,\"().'01","23456789"],high:33}};
function letters(pictures){const L={small:new Map(),big:new Map()};for(const k in SHEETS){const S=SHEETS[k],p=pictures(S.file),to=k==='small'?L.small:L.big;
    S.rows.forEach((row,r)=>[...row].forEach((ch,i)=>{const x0=i*S.step,y0=r*S.high+(S.down||0),h=S.high-1-(S.down||0)-(k==='small'&&r>2?2:0);let a=99,b=-1;for(let y=y0;y<y0+h&&y<p.h;y++)for(let x=x0;x<x0+S.step&&x<p.w;x++)if(p.pixels[y*p.w+x]){a=Math.min(a,x-x0);b=Math.max(b,x-x0);}if(b>=0)to.set(ch,{p,x:x0+a,y:y0,w:b-a+1,h});}));}return L;}
// Gold from light to dark, by height in the line
const GOLD=[[0,240,222,146],[.12,239,207,65],[.25,239,176,4],[.5,215,113,0],[.75,140,60,0],[1,56,23,0]];
const gold=u=>{let i=0;while(i<GOLD.length-2&&u>GOLD[i+1][0])i++;const a=GOLD[i],b=GOLD[i+1],f=clamp((u-a[0])/(b[0]-a[0]));return [1,2,3].map(k=>a[k]+(b[k]-a[k])*f);};
function measure(font,text,gap,space){let w=0;for(const c of text){const g=font.get(c);w+=g?g.w+gap:space;}return w-gap;}
function words(s,font,text,top,light,big){if(light<=0)return;const gap=big?2:1,space=big?17:10;let x=Math.round((WIDTH-measure(font,text,gap,space))/2);const H=big?32:16;
  for(const c of text){const g=font.get(c);if(!g){x+=space;continue;}for(let r=0;r<g.h;r++){const [R,G,B]=gold(clamp(r/H));for(let k=0;k<g.w;k++)if(g.p.pixels[(g.y+r)*g.p.w+g.x+k]){const X=x+k,Y=top+r;if(X<0||X>=WIDTH||Y<0||Y>=HEIGHT)continue;const o=4*(Y*WIDTH+X);s[o]=R*light;s[o+1]=G*light;s[o+2]=B*light;}}x+=g.w+gap;}}
// ---------- the story ----------
const TICK=1/35;                                                               // the film's clock: two pictures of the 70 Hz screen
const step=(t,len,n)=>Math.floor(t/TICK/len+1e-6)%n;
const PANEL=[0,0,160,160];
const SAIL=[14,18,18,14,10,7,3,3,6,10];                                        // how the ship rides the ten pictures of the sea
const noisy=(t,seed)=>{let k=Math.floor(t/TICK/6),v=Math.sin(k*12.9898+seed*78.233)*43758.5453;return v-Math.floor(v);};
const SCENES=[
  {pic:'I01',text:'T01',long:32.7,draw(put,t){put([203,131,71,23],Math.round(71.5-1.75*t),10);put([242,76,35,11],Math.round(174.8-4.375*t),46);put([206,158,73,40],0,26);put([160,24*step(t,8,3),160,22],0,138);put([170,76,39,37],Math.round(154.6-8.75*t),102);}},
  {pic:'I02',text:'T02',long:28.3,draw(put,t){walk(put,t,35);const k=step(t,4,4);put([[160,0,63,34],[160,34,62,33],[160,67,64,34],[160,101,64,36]][k],[89,88,89,92][k],[115,116,115,113][k]);const o=step(t,4,4);put([[239,0,45,56],[239,58,49,54],[239,113,54,56],[160,140,48,54]][o],0,[88,90,88,89][o]);front(put,t,35);}},
  {pic:'I03_01',more:'I03_02',text:'T03',long:32.7,high:126,draw(put,t,more){const k=step(t,6,10),rise=SAIL[(k+4)%10];more([228,8,9,13],87,114+[1,1,1,2,2,2,1,1,0,0][k]);more([277,0,41,31],117,95+[4,3,2,1,0,0,1,2,3,4][k]);
      more([225,32,95,108],2,21+(rise-3>>1));more([179,98,28,55],50,68+rise);if(k<7)put([[0,126],[0,161],[160,0],[160,35],[160,70],[160,105],[160,140]][k].concat(160,34),0,126);else more([0,35*(k-7),160,34],0,126);}},
  {pic:'I04',text:'T04',long:45.3,draw(put,t){put([224,20+44*step(t,4,3),46,44],114,0);put(step(t,8,2)?[240,0,11,20]:[224,0,13,20],34,121);step(t,12,2)?put([160,58,46,41],26,65):put([160,0,62,58],1,39);const k=[2,0,2,0,3,1,3,1][step(t,8,8)];put([[270,0,26,53],[297,0,23,53],[270,53,26,53],[297,53,23,53]][k],k&1?73:66,3);}},
  {pic:'I05',text:'T05',long:32.3,draw(put,t){const k=step(t,8,10);if(k<6)put([[0,165,16,14],[17,165,28,17],[46,165,18,11],[65,165,20,14],[86,165,17,9],[104,165,15,8]][k],[123,119,126,127,127,128][k],[92,88,95,91,98,98][k]);const a=[1,2,1,2,1,1,1,2,0,0][k];put([[160,0,106,72],[161,72,118,60],[160,133,115,50]][a],[26,25,23][a],[2,42,43][a]);}},
  {pic:'I06',text:'T06',long:30.5,draw(put,t){walk(put,t,17.5);const k=step(t,6,4);put([[160,54,77,55],[237,54,83,55],[160,110,77,50],[237,110,83,56]][k],[0,-3,0,-4][k],[95,94,95,94][k]);put([[160,0,28,54],[196,0,28,54],[224,0,28,54],[258,0,28,54]][k],[116,121,122,120][k],[94,95,94,95][k]);front(put,t,17.5);}},
  {pic:'I07',text:'T07',long:32.5,draw(put,t){noisy(t/3,1)<.55?put([160,0,71,55],14,105):put([160,56,73,61],15,99);noisy(t/2,2)<.55?put([160,118,60,28],22,46):put([160,147,58,28],24,46);put(noisy(t,3)<.5?[232,0,17,16]:[250,0,17,15],93,53);}},
  {pic:'I08',text:'T08',long:38.9,draw(){}},
  {pic:'I09',text:'T09',long:46.6,draw(put,t){put([160,41*step(t,4,4),28,40],58,90);put([189,29*[0,2,1][step(t,8,3)],29,28],0,71);}},
  {pic:'I10',text:'T10',long:30.5,draw(put,t){put([160,10*step(t,6,3),160,9],0,135);put(noisy(t/3,4)<.75?[160,30,20,19]:[181,30,20,19],20,53);put(noisy(t/12,5)<.45?[160,50,22,22]:noisy(t/1.5,6)<.5?[183,50,22,22]:[206,50,22,22],102,51);}},
];
// Grass that passes: light tufts behind the walkers at half the speed of the dark blades in front
function walk(put,t,v){const s=Math.floor(t*v/2)%40;for(let x=-s;x<160;x+=40)put([239,169,40,31],x,114,true);}
function front(put,t,v){const s=Math.floor(t*v)%80;for(let x=-s;x<160;x+=80)put([0,160,80,40],x,120);}
const SLIDE=2.8,SCROLL=8.75;
// The lens at both ends of the text: how far from its place each line is taken
const LENS=(()=>{const L=new Int8Array(200);[11,10,9,9,8,7,7,6,5,5,4,4,3,3,3,2,2,1,1,1,1,1].forEach((v,i)=>{L[20+i]=v;});[1,1,1,1,2,2,2,3,3,3,4,4,5,5,6,7,7,8,9,9].forEach((v,i)=>{L[160+i]=-v;});return L;})();
// Two columns of text come one after the other
const columns=p=>{const L=[];for(let c=0;c*160<p.w;c++){let used=-1;for(let y=0;y<p.h;y++)for(let x=c*160;x<Math.min(p.w,c*160+157);x++)if(p.pixels[y*p.w+x])used=y;if(used>=0)L.push({x:c*160,rows:used+1});}return L;};
function scene(s,S,A,t){const pic=A(S.pic+'.ULI'),more=S.more&&A(S.more+'.ULI'),T=A(S.text+'.ULI'),long=lengthOf(S),light=ramp(t,0,SLIDE)*(1-ramp(t,long-.7,long));
  const X=Math.max(0,Math.round(320-140*t)),Y=20-Math.round(X*.495*Math.abs(Math.sin(Math.PI*X/128))),win=[X,Y,160,160];
  lay(s,pic,[0,0,160,S.high||160],X,Y,light,true,win);
  const putter=p=>(b,x,y,solid)=>lay(s,p,b,X+x,Y+y,light,solid,win);S.draw(putter(pic),t,more&&putter(more));
  const from=t-SLIDE;if(from<0)return;const roll=Math.floor(from*SCROLL),glow=ramp(from,0,2.8)*(1-ramp(t,long-.7,long)),C=S.cols||(S.cols=columns(T));
  for(let y=20;y<180;y++){let r=y-155+LENS[y]+roll,c=0;while(c<C.length-1&&r>=C[c].rows+17){r-=C[c].rows+17;c++;}if(r<0||r>=T.h||r>=C[c].rows)continue;
    for(let x=0;x<157;x++)if(T.pixels[r*T.w+C[c].x+x]){const v=(205+42*Math.sin(x*.16+y*.09+t*1.7)*Math.cos(x*.05-y*.21-t))*glow,o=4*(y*WIDTH+163+x);if(163+x<WIDTH)s[o]=s[o+1]=s[o+2]=v;}}}
const lengthOf=S=>S.long;
// ---------- the titles ----------
const fade=(t,a,b,c,d)=>ramp(t,a,b)*(1-ramp(t,c,d));
const MORPH=[[[0,0,80,100],119,50],[[80,0,100,100],110,53],[[192,0,128,100],97,55],[[0,100,144,100],89,53],[[144,100,176,100],71,55]];
function titles(s,A,L,t){
  if(t<7){const p=A('USLOGO.ULI'),z=Math.min(1,.05+.3*t),light=1-ramp(t,6.2,6.6);if(light)for(let y=0;y<HEIGHT;y++)for(let x=0;x<WIDTH;x++){const u=Math.round(160+(x-160)/z),v=Math.round(100+(y-100)/z);if(u>=0&&u<p.w&&v>=0&&v<p.h&&p.pixels[v*p.w+u])dot(s,x,y,p.palette,p.pixels[v*p.w+u],light);}words(s,L.big,'presents',80,ramp(t,6.7,7.2),true);return;}
  if(t<10){words(s,L.big,'presents',80,1-ramp(t,9.1,9.6),true);return;}
  if(t<20){const light=fade(t,10.1,11.8,19,19.6),text=fade(t,10.9,11.7,15,16.2),k=t<14.8?0:Math.min(4,1+Math.floor((t-14.8)/.17)),[b,x,y]=MORPH[k];lay(s,A('LOGOMORP.ULI'),b,x,y,light);words(s,L.small,'An attic Entertainment Software',12,text);words(s,L.small,'production',29,text);words(s,L.small,'in cooperation with',153,text);return;}
  if(t<32.6){const p=A('REALMS.ULI'),q=t+2,light=ramp(q,21.5,26.9)*(1-ramp(q,33.7,34.5)),A0=28*(1-ramp(q,27.7,28.2)),D=Math.max(0,24.5*(28.3-q));for(let y=0;y<HEIGHT;y++){const v=Math.round(y-D+A0*Math.sin(.11*(y-135)+6.4*(q-25.1)+1.9));if(v<0||v>=p.h)continue;for(let x=0;x<WIDTH;x++){const c=p.pixels[v*p.w+x];if(c)dot(s,x,y,p.palette,c,light);}}return;}
  if(t<38){const l=fade(t,32.6,33.4,36.8,37.8);words(s,L.small,'Part 1 of the',58,l);words(s,L.big,'Northern Reaches',80,l,true);words(s,L.big,'Trilogy',112,l,true);return;}
  const p=A('DSAART.ULI'),q=t+2,light=1-ramp(q,52.3,56),high=Math.max(0,48*(45.95-q));                         // the painting drops in like a cloth, its right edge first
  for(let x=0;x<WIDTH;x++){const u=q-(264-x)/240-40.44,h=q<40.1?200:Math.round(high*Math.abs(Math.sin(Math.PI*u/2.18)));for(let y=0;y+h<HEIGHT;y++){const c=p.pixels[(y+h)*p.w+x];if(c)dot(s,x,y,p.palette,c,light);}}
  if(q>48){const b=A('TLOGO.ULI'),k=ramp(q,48,48.6);for(let y=0;y<HEIGHT;y++){if((y*7%16)/16>=k&&k<1)continue;for(let x=0;x<WIDTH;x++){const c=b.pixels[y*b.w+x];if(c)dot(s,x,y,b.palette,c,light);}}}}
// ---------- the names at the end ----------
// Every byte is hidden behind a counter that grows by 85; _0 starts small lines, _1 large ones, @ ends a page.
const WIDE={0x81:'\u00fc',0x84:'\u00e4',0x94:'\u00f6',0x8e:'\u00c4',0x99:'\u00d6',0x9a:'\u00dc'};
function readNames(b){let t='';for(let i=0;i<b.length;i++){const c=b[i]^85*i&255;t+=WIDE[c]||String.fromCharCode(c);}const pages=[[]];let big=false;
  for(let l of t.split('\r\n')){if(l==='#')break;if(l==='@'){pages.push([]);continue;}if(l[0]==='_'){big=l[1]==='1';l=l.slice(2);}pages[pages.length-1].push({text:l,big});}return pages.filter(p=>p.length);}
const staying=p=>3+.8*p.length;
function names(s,L,pages,t){let i=0;while(i<pages.length&&t>=staying(pages[i]))t-=staying(pages[i++]);if(i>=pages.length)return;const p=pages[i],light=fade(t,.2,.8,staying(p)-.7,staying(p)-.1);let y=100-p.reduce((n,l)=>n+(l.big?40:24),0)/2;
  for(const l of p){if(l.text)words(s,l.big?L.big:L.small,l.text,Math.round(y)+(l.big?5:1),light,l.big);y+=l.big?40:24;}}
const TITLES=54.5,PAUSE=1.2;
function film(disk){const cache={},A=n=>{if(!cache[n]){if(!disk.has(n))throw new Error(n+' is missing.');cache[n]=readPicture(disk.get(n));}return cache[n];};const L=letters(A),starts=[];let at=TITLES+1;for(const S of SCENES){starts.push(at);at+=lengthOf(S)+PAUSE;}
  const pages=disk.has('CREDITS_')?readNames(disk.get('CREDITS_')):[],end=at;at+=pages.reduce((n,p)=>n+staying(p),0);
  const list=SCENES.map(S=>({...S,cols:null}));
  return {length:at,starts,at(t){if(t<0||t>=at)return null;const s=screen();if(t<TITLES){titles(s,A,L,t);return {rgba:s,song:'DSA.XMI'};}if(t>=end){names(s,L,pages,t-end);return {rgba:s,song:'INTRO.XMI'};}let i=0;while(i<list.length-1&&t>=starts[i+1])i++;const u=t-starts[i];if(u>=0&&u<lengthOf(list[i]))scene(s,list[i],A,u);return {rgba:s,song:'INTRO.XMI'};}};}
return {WIDTH,HEIGHT,openDisk,readPicture,readNames,film,letters,measure,words,SCENES};})();
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ROA1INTRO=api;})(this);
