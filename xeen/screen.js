/* The original's 320 x 200 screen for Classic mode: its windows, lettering, pictures, buttons and keys, drawn from the player's own files.
   The screens themselves (screens-town.js, screens-hero.js ...) are written on top of this. How each part behaves was read from the
   game's program and checked against DOSBox. Our own code.
     const s=XeenScreen.create({art, program, pal, rect, face})   art(name) gives a file's bytes; rect() where the frame stands, in page pixels
     s.open(n) s.text(n,'...') s.draw(picture,frame,x,y) s.close(n) s.show()     then   const k=await s.key(ms)   a letter, 'Escape', 'F1' ... or null */
(function(root){
'use strict';
const W=320,H=200;
function create(ctx){
 const Pr=root.XeenProgram,px=new Uint8Array(W*H),on=new Uint8Array(W*H);
 let canvas=null,g=null,img=null,buttons=[],waiting=null,queue=[],depth=0,font=null,fontOf=null;const pics=new Map(),wins=[];
 const sized={},windows=n=>{if(sized[n])return sized[n];const w=Pr.WINDOWS[n],p=ctx.program();return n===36&&p.partyWindowY?[w[0],p.partyWindowY,w[2],w[3],w[4]]:n===23&&p.panelHeight?[w[0],w[1],w[2],p.panelHeight,w[4]]:w;};
 /* ---------- pictures ---------- */
 function sprite(name){let p=pics.get(name);if(p===undefined){const b=ctx.art(name);p=null;if(b)try{const S=root.XEEN.readSprite(b);p={count:S.count,f:[],get(i){return i in this.f?this.f[i]:(this.f[i]=S.frame(i));}};}catch(e){}if(p)pics.set(name,p);}return p;}
 /* o.clip: a window's inside; o.flip: mirrored; o.size: a part of the full size, 1 the whole; o.tint: every dot in one colour */
 function draw(name,i,x,y,o={}){const s=typeof name==='string'?sprite(name):name,f=s&&s.get(i);if(!f)return false;const k=o.size||1,c=o.box||[0,0,W,H],w=Math.round(f.w*k),h=Math.round(f.h*k);
  for(let yy=0;yy<h;yy++){const Y=y+yy;if(Y<c[1]||Y>=c[1]+c[3])continue;for(let xx=0;xx<w;xx++){const X=x+xx;if(X<c[0]||X>=c[0]+c[2])continue;
   const sx=k===1?xx:Math.min(f.w-1,Math.floor(xx/k)),sy=k===1?yy:Math.min(f.h-1,Math.floor(yy/k)),q=sy*f.w+(o.flip?f.w-1-sx:sx);if(!f.alpha[q])continue;let d=Y*W+X;if(o.look){d=root.XeenClassicView.dot(px,d,f.index[q],o.look,0,o.back||px);if(d<0)continue;}else px[d]=o.tint||f.index[q];on[d]=1;}}
  return true;}
 function raw(name){const b=ctx.art(name);if(!b||b.length<W*H)return false;px.set(b.subarray(0,W*H));on.fill(1);return true;}
 function fill(x,y,w,h,c){for(let Y=Math.max(0,y);Y<Math.min(H,y+h);Y++){px.fill(c,Y*W+Math.max(0,x),Y*W+Math.min(W,x+w));on.fill(1,Y*W+Math.max(0,x),Y*W+Math.min(W,x+w));}}
 function wipe(){px.fill(0);on.fill(0);}
 /* ---------- windows: opening one keeps what lay under it, closing puts that back ---------- */
 const PAPER=153,CURSOR=[124,126,127,126,124,32];   /* the little square that pulses where the next letter goes (3853:6318) */
 function box(n){const [x,y,w,h,m]=windows(n);return {l:x+m,t:y+m,r:x+w-m,b:y+h-m};}
 function edge(n){const [x,y,w,h]=windows(n),B=ctx.program().borders;
  const tile=(i,X,Y)=>{if(!B){for(let k=0;k<8;k++)for(let j=0;j<8;j++)if(Y+k<H&&X+j<W){px[(Y+k)*W+X+j]=(i===0||i===5?k<2:i>13?k>5:j<2)?144:160;on[(Y+k)*W+X+j]=1;}return;}
   const t=B[i];for(let q=0;q<64;q++)if(t[q]){const d=(Y+(q>>3))*W+X+(q&7);if(X+(q&7)<W&&d<W*H){px[d]=t[q];on[d]=1;}}};
  let X=x;tile(0,X,y);X+=8;for(let k=0,i=1;k<((w-9)>>3);k++,X+=8){tile(i,X,y);i=i===4?1:i+1;}tile(5,x+w-8,y);
  for(let k=0,i=6,Y=y+8;k<((h-9)>>3);k++,Y+=8){tile(i,x,Y);tile(i+4,x+w-8,Y);i=i===9?6:i+1;}
  X=x;tile(14,X,y+h-8);X+=8;for(let k=0,i=15;k<((w-9)>>3);k++,X+=8){tile(i,X,y+h-8);i=i===18?15:i+1;}tile(19,x+w-8,y+h-8);}
 function open(n){if(wins.some(w=>w.n===n))return;const [x,y,w,h]=windows(n),a=new Uint8Array(w*h),b=new Uint8Array(w*h);
  for(let r=0;r<h;r++){a.set(px.subarray((y+r)*W+x,(y+r)*W+x+w),r*w);b.set(on.subarray((y+r)*W+x,(y+r)*W+x+w),r*w);}wins.push({n,a,b});
  const c=box(n);if(windows(n)[4])edge(n);fill(c.l,c.t,c.r-c.l,c.b-c.t,PAPER);pen.x=c.l;pen.y=c.t;st.small=0;st.just=0;}
 function close(n){const i=wins.findIndex(w=>w.n===n);if(i<0)return;const s=wins.splice(i,1)[0],[x,y,w,h]=windows(n);
  for(let r=0;r<h;r++){px.set(s.a.subarray(r*w,r*w+w),(y+r)*W+x);on.set(s.b.subarray(r*w,r*w+w),(y+r)*W+x);}}
 /* the game gives window 28 a new place and size for each use */
 const size=(n,x,y,w,h,m=8)=>{sized[n]=[x,y,w,h,m];};
 const unsize=n=>{delete sized[n];};
 const isOpen=n=>wins.some(w=>w.n===n);
 /* ---------- lettering (the file 'fnt': 16 bytes a letter, two bits a dot; the second 128 letters are the small ones; widths from 4096) ---------- */
 const pen={x:0,y:0},st={ink:0,paper:PAPER,small:0,just:0};
 function getFont(){const b=ctx.art('fnt');if(b!==fontOf&&b){font=b;fontOf=b;}return font;}
 const wide=c=>c===32?(st.small?3:4):(font?font[4096+(c|st.small)]:6);
 function letter(c,x,y){const F=getFont();if(!F)return 6;if(c===103||c===112||c===113||c===121)y++;const o=(c|st.small)*16,I=(ctx.inks&&ctx.inks()||Pr.INKS)[st.ink]||[0,st.ink,st.ink,st.ink];
  for(let r=0;r<8;r++){let v=F[o+r*2]|F[o+r*2+1]<<8;for(let q=0;q<8;q++,v>>=2){const k=v&3;if(!k)continue;const X=x+q,Y=y+r;if(X>=0&&X<W&&Y>=0&&Y<H){px[Y*W+X]=I[k];on[Y*W+X]=1;}}}
  return F[4096+(c|st.small)];}
 /* a word by itself, for a button of ours: [colour, the first letter's, the shadow's] */
 const measure=t=>{getFont();const was=st.small;st.small=0;let n=0;for(const c of t)n+=wide(c.charCodeAt(0));st.small=was;return n;},ink=i=>{const I=(ctx.inks&&ctx.inks()||Pr.INKS)[i];return I?I[2]:i;};
 function write(t,x,y,[c,first=c,under]){const F=getFont();if(!F)return;for(const d of under===undefined?[0]:[1,0]){let X=x+d;for(let i=0;i<t.length;i++){const q=t.charCodeAt(i),o=q*16,Y0=y+d+(q===103||q===112||q===113||q===121?1:0);
   for(let r=0;r<8;r++){let v=F[o+r*2]|F[o+r*2+1]<<8;for(let k=0;k<8;k++,v>>=2)if(v&3){const Xk=X+k,Y=Y0+r;if(Xk>=0&&Xk<W&&Y>=0&&Y<H){px[Y*W+Xk]=d?under:i?c:first;on[Y*W+Xk]=1;}}}X+=F[4096+q];}}}
 /* write in a window. Marks: \x03 l c r side, \x04nnn clear nnn dots, \x07nnn paper, \x08c back over a letter, \x09nnn column, \n next line,
    \x0bnnn row, \x0cnn or \x0cd ink, \r clear the window, \x01 and \x02 large and small letters, \x06 a space that never breaks */
 function text(n,t){getFont();const B=box(n),p=pen,s=String(t);let i=0;   /* the pen, the ink and the side stay as the last line left them, as in the game */
 
  const num=k=>{let v=0;for(let j=0;j<k;j++){let c=s.charCodeAt(i++);if(c===32)c=48;if(!(c>=48&&c<=57))return null;v=v*10+c-48;}return v;};
  const next=()=>{while(s[i]===' ')i++;p.x=B.l;p.y+=st.small?9:10;return p.y+(st.small?8:9)<=B.b;};
  while(i<s.length){
   /* how much fits on this line */
   let j=i,x=st.just===1?B.l:p.x,over=false,small=st.small;const w0=c=>c===32?(small?3:4):(font?font[4096+(c|small)]:6);
   const step=()=>{if(j>=s.length)return false;const c=s.charCodeAt(j);if(c>32){x+=w0(c);j++;return true;}if(c===32){x+=4;j++;return true;}   /* (game) 3853:61d4: a space counts four dots in every size when a line is measured, and is three wide when small letters are written */
    if(c===8){if(s[j+1]===' '){x-=2;j+=2;return true;}return false;}if(c===12){j+=s[j+1]==='d'?2:3;return true;}return false;};
   while(step())if(x>=B.r){over=true;break;}
   let end=j;                 // [i,end) is written on this line
   if(over){let k=j-1;while(k>i&&s[k]!==' ')k--;if(s[k]!==' '){if(st.just!==2){if(p.x!==B.l){if(!next())return s.slice(i);continue;}end=Math.max(i+1,j-1);}else end=j;}else{while(k>i&&s[k-1]===' ')k--;end=k;}}
   if(st.just){let q=i,wd=0;while(q<end){const c=s.charCodeAt(q);if(c>=32){wd+=c===32?4:w0(c);q++;}else if(c===8){if(s[q+1]===' ')wd-=2;q+=2;}else if(c===12)q+=s[q+1]==='d'?2:3;else break;}
    if(st.just===2){if(p.x===B.l)p.x=B.r;p.x-=wd+1;}
    else p.x=p.x===B.l?Math.ceil((B.l+B.r+1-wd)/2):Math.ceil((2*p.x-wd)/2);}
   while(i<end){const c=s.charCodeAt(i);if(c>32){p.x+=letter(c,p.x,p.y);i++;}else if(c===32){p.x+=st.small?3:4;i++;}else if(mark())return s.slice(i);}
   if(over){if(st.just===2)continue;if(!next())return s.slice(i);continue;}
   if(i<s.length&&mark())return s.slice(i);}
  function mark(){const c=s.charCodeAt(i++);switch(c){
   case 13:fill(B.l,B.t,B.r-B.l,B.b-B.t,st.paper);p.x=B.l;p.y=B.t;break;
   case 1:st.small=0;break;case 2:st.small=128;break;
   case 3:{const q=s[i++];st.just=q==='r'?2:q==='c'?1:0;break;}
   case 4:{const w=num(3)||0;fill(st.just===2?p.x-w:p.x,p.y,w,st.small?8:9,st.paper);break;}
   case 6:p.x+=letter(32,p.x,p.y)||0;break;
   case 7:{const v=num(3);st.paper=v==null?PAPER:v;break;}
   case 8:{let q=s.charCodeAt(i++);if(q===32)p.x-=3;else{if(q===6)q=32;p.x-=wide(q);if(p.x<B.l)p.x=B.l;const o=(q|st.small)*16;for(let r=0;r<8;r++){let v=font?font[o+r*2]|font[o+r*2+1]<<8:0;for(let k=0;k<8;k++,v>>=2)if(v&3){const d=(p.y+r)*W+p.x+k;px[d]=st.paper;}}}if(p.x<B.l)p.x=B.l;break;}
   case 9:{const v=num(3)||0;p.x=Math.min(B.r,B.l+v);break;}
   case 10:if(!next())return true;break;   /* the page is full: what is left waits for the next one */
   case 11:{const v=num(3)||0;p.y=Math.min(B.b,B.t+v);break;}
   case 12:{if(s[i]==='d'){i++;st.ink=0;}else st.ink=num(2)||0;break;}
   default:}return false;}
  return '';}
 /* ---------- the picture on the page ---------- */
 function place(){if(!canvas)return;const r=ctx.rect();Object.assign(canvas.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'});lay();}
 function start(){if(depth++)return;if(!canvas){canvas=document.createElement('canvas');canvas.id=ctx.id||'xscreen';canvas.width=W;canvas.height=H;
   Object.assign(canvas.style,{position:'absolute',zIndex:ctx.id?60:7,imageRendering:'pixelated',touchAction:'none',display:'none'});document.body.appendChild(canvas);g=canvas.getContext('2d');img=g.createImageData(W,H);
   canvas.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();const r=canvas.getBoundingClientRect();press((e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height,e.pointerType==='touch'?12:0);});
   addEventListener('resize',place);}
  wipe();wins.length=0;queue=[];st.ink=0;st.paper=PAPER;st.small=0;st.just=0;place();canvas.style.display='block';addEventListener('keydown',onKey,true);document.body.classList.add('xscreen-on');}
 function stop(){if(--depth)return;canvas.style.display='none';removeEventListener('keydown',onKey,true);document.body.classList.remove('xscreen-on');buttons=[];lay();if(waiting){const w=waiting;waiting=null;w(null);}}
 function show(){const p=ctx.pal(),d=img.data;if(!p)return;for(let i=0,j=0;i<W*H;i++,j+=4){const c=px[i]*3;d[j]=p[c];d[j+1]=p[c+1];d[j+2]=p[c+2];d[j+3]=on[i]?255:0;}g.putImageData(img,0,0);}
 /* the same picture for somebody else's canvas */
 let spare=null;function blit(to){const p=ctx.pal();if(!p)return;if(!spare){spare=document.createElement('canvas');spare.width=W;spare.height=H;}const q=spare.getContext('2d'),im=q.createImageData(W,H),d=im.data;for(let i=0,j=0;i<W*H;i++,j+=4){if(!on[i])continue;const c=px[i]*3;d[j]=p[c];d[j+1]=p[c+1];d[j+2]=p[c+2];d[j+3]=255;}q.putImageData(im,0,0);to.drawImage(spare,0,0);}
 /* ---------- keys and the mouse. Buttons: [x,y,w,h,key]; a finger may land a little beside one ---------- */
 /* over the picture: the badge on our own button in the game's menus (wayin.js), and, with a controller connected, a place to choose for every button, so that
    input/pad.js can go from one to the next. The mouse and the finger go through to the picture but for our own button, which has its words on a hover */
 let layer=null,layerSig='';const pad=()=>!!(root.RabPad&&navigator.getGamepads&&[...navigator.getGamepads()].some(p=>p&&p.connected));
 function lay(){const P=depth>0&&canvas&&how!=='type'&&pad(),L=!canvas||depth<1?[]:P?(buttons.some(b=>b[4]!=null)?buttons.filter(b=>b[4]!=null&&!/^line:/.test(b[4])):how==='any'?[[0,0,W,H,'Enter']]:[]):buttons.filter(b=>b[6]&&b[6].badge);
  if(!L.length){if(layerSig){layerSig='';layer.style.display='none';layer.textContent='';}return;}
  const r=canvas.getBoundingClientRect(),sig=JSON.stringify([P,L,r.left,r.top,r.width,r.height]);if(sig===layerSig)return;layerSig=sig;if(!layer){layer=document.createElement('div');layer.className='xhot';canvas.after(layer);}
  layer.className='xhot'+(P?' pad':'');Object.assign(layer.style,{position:'absolute',pointerEvents:'none',display:'block',zIndex:canvas.style.zIndex,left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});layer.textContent='';const kx=r.width/W,ky=r.height/H;
  for(const b of L){const mine=!!(b[6]&&b[6].badge),e=document.createElement('button');e.type='button';e.dataset.id=e.dataset.key=b[4];e.setAttribute('aria-label',mine?'Rabblings':b[4]);if(!P&&!mine)e.tabIndex=-1;
   Object.assign(e.style,{position:'absolute',left:b[0]*kx+'px',top:b[1]*ky+'px',width:b[2]*kx+'px',height:b[3]*ky+'px',padding:0,margin:0,border:0,background:'none',pointerEvents:mine?'auto':'none',cursor:'pointer'});
   if(mine){const n=Math.max(28,Math.min(64,Math.round(b[3]*ky*.86)));e.textContent='Rabblings';root.RabMenu.mark(e,n);Object.assign(e.style,{display:'flex',alignItems:'center',justifyContent:'flex-start',fontSize:0,touchAction:'manipulation'});if(b[3]*ky<18&&document.body.classList.contains('phone'))e.firstChild.style.visibility='hidden';   /* too low a picture for a badge: the key under it has one */e.firstChild.style.margin='0 0 0 '+Math.max(0,Math.min(3*kx,28*kx-n))+'px';e.addEventListener('pointerdown',v=>v.stopPropagation());}
   e.onclick=()=>give(b[4]);layer.appendChild(e);}}
 setInterval(()=>{if(depth>0||layerSig)lay();},200);   /* a controller may come or go, and a film's picture makes room for the page's own buttons */
 /* how: 'any' (a film's picture that waits for any key), 'type' (letters are being typed), 'fight' or 'must' (no way back out of it but by its own buttons), for the phone's keys */
 let how='';function setButtons(list,h){buttons=list||[];how=h||'';lay();}
 function press(x,y,slack){let best=null,bd=1e9;for(const b of buttons){const dx=Math.max(b[0]-x,0,x-(b[0]+b[2]-1)),dy=Math.max(b[1]-y,0,y-(b[1]+b[3]-1)),d=Math.hypot(dx,dy);if(d<bd){bd=d;best=b;}}
  give(best&&bd<=slack&&best[4]!=null&&best[4]!==0?best[4]:'click:'+Math.floor(x)+','+Math.floor(y));}
 function give(k){if(waiting){const w=waiting;waiting=null;w(k);}else if(queue.length<4)queue.push(k);}
 let away=false;function onKey(e){if(away||(ctx.boxUp&&ctx.boxUp())||e.ctrlKey||e.metaKey||e.altKey||/^F(11|12)$/.test(e.key))return;if(['Shift','Control','Alt','Meta','CapsLock'].includes(e.key))return;e.preventDefault();e.stopImmediatePropagation();
  if(e.repeat&&!/^Arrow|Backspace/.test(e.key))return;give(e.key.length===1?(ctx.typing?e.key:e.key.toUpperCase()):e.key);}
 /* the next key, or null after ms (no ms: wait for it) */
 function key(ms){if(queue.length)return Promise.resolve(queue.shift());return new Promise(r=>{let t=0;const w=k=>{XeenClock.cancel(t);r(k);};waiting=w;if(ms!=null)t=XeenClock.later(()=>{if(waiting===w){waiting=null;r(null);}},ms);});}
 async function anyKey(){queue=[];for(;;){const k=await key();if(k)return k;}}
 /* type a line in a window, the way the game asks for names and sums */
 async function line(n,o={}){
  if(ctx.typeIn&&(pad()||matchMedia('(pointer:coarse)').matches)){away=true;try{const t=await ctx.typeIn(o);return t==null?null:String(t).slice(0,o.max||20).replace(o.digits?/[^0-9]/g:/^$/,'');}finally{away=false;}}   /* a phone has no keys: the page's own box brings up its keyboard */
  const max=o.max||20;let t=o.start||'';const at={...pen};const paint=c=>{const B=box(n),j=o.just||0;pen.x=at.x;pen.y=at.y;
   fill(B.l,at.y,B.r-B.l,9,PAPER);text(n,(j===1?'\x03c':'')+t);letter(CURSOR[c%6],pen.x,pen.y);show();};
  const were=buttons,wasHow=how;buttons=buttons.filter(b=>b[4]==='Escape'||b[4]==='Enter');how='type';   /* a click on an older question's Yes must not type a letter */
  ctx.typing=true;try{let c=0;for(;;){paint(c++);const k=await key(55);if(k===null)continue;if(k==='Enter'){return t;}if(k==='Escape')return null;if(k==='Backspace'){t=t.slice(0,-1);continue;}
    if(k.length===1&&t.length<max&&(!o.digits||/[0-9]/.test(k)))t+=k;if(o.names)t=t.toLowerCase().replace(/(^| )./g,x=>x.toUpperCase());}}finally{ctx.typing=false;buttons=were;how=wasHow;}}
 function reset(){pics.clear();font=fontOf=null;}
 /* how wide a word is in the small letters */
 const width=t=>{getFont();const was=st.small;st.small=128;let n=0;for(const c of t)n+=wide(c.charCodeAt(0));st.small=was;return n;};
 return {width,measure,write,ink,forget:()=>{wins.length=0;},start,stop,show,blit,size,unsize,windows,open,close,isOpen,text,draw,raw,fill,wipe,sprite,box,edge,setButtons,key,anyKey,line,reset,press,send:give,get buttons(){return buttons;},get how(){return how;},get on(){return depth>0;},px,mask:on,get canvas(){return canvas;},pen};}
root.XeenScreen={create};
})(window);
