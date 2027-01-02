/* The film player for Xeen's own films: a 320 x 200 picture of 256 colours, the drawing, scrolling, fading, sound and timing steps the game's film
   program has, and nothing of the films themselves. The scenes (films-*.js) are written on top of it, everything they show or play is read from the
   player's files (INTRO.CC, XEEN.CC, DARK.CC, SWRD.CC). How each step behaves was read by us from the CD's WORLD\XEEN.EXE. Our own code.
     const f=XeenFilm.create({get(name)->bytes, song(name,bytes), hush(ms), voice, fx, rect, program, digital()})
     await f.run(scene)     scene is async f=>{...}; ends early when the player skips it.   */
(function(root){
'use strict';
const W=320,H=200,TICK=1000/18.2065,REFRESH=1000/70.086;
/* pictures drawn smaller: which of every 16 dots stay, for sizes 0 (all) to 15 (XEEN.EXE 0f91:179c) */
const KEEP=[0xffff,0xffef,0xefef,0xefee,0xeeee,0xeeae,0xaeae,0xaeaa,0xaaaa,0xaa8a,0x8a8a,0x8a88,0x8888,0x8880,0x8080,0x8000];
const RANK=KEEP.map(m=>{const r=[0];for(let i=0;i<1024;i++)r.push(r[i]+((m>>(15-(i&15)))&1));return r;});
/* a packed full picture (.frm): two bytes the window starts filled with, the size (high byte first), then an adaptive Huffman code with
   repeats from the last 4096 bytes (the scheme known as LZHUF; the tables and constants are the ones in XEEN.EXE 0f91:a602) */
function unpack(b,limit=70000){
 const N=4096,SYM=314,T=SYM*2-1,ROOT=T-1,freq=new Uint32Array(T+1),up=new Int32Array(T+SYM),kid=new Int32Array(T);
 for(let i=0;i<SYM;i++){freq[i]=1;kid[i]=i+T;up[i+T]=i;}
 for(let i=0,j=SYM;j<=ROOT;i+=2,j++){freq[j]=freq[i]+freq[i+1];kid[j]=i;up[i]=up[i+1]=j;}
 freq[T]=0xffffffff;up[ROOT]=0;
 const size=Math.min(limit,b[2]<<8|b[3]),out=new Uint8Array(size),ring=new Uint8Array(N);for(let i=0;i<N-60;i++)ring[i]=b[i&1];
 let p=4,left=0,cur=0,r=N-60,n=0;const bit=()=>{if(!left){if(p>=b.length+4)throw new Error('A film picture in these files ends too early.');cur=b[p++]|0;left=8;}left--;return cur>>left&1;};
 const rebuild=()=>{let j=0;for(let i=0;i<T;i++)if(kid[i]>=T){freq[j]=(freq[i]+1)>>1;kid[j]=kid[i];j++;}
  for(let i=0,k=SYM;k<T;i+=2,k++){const f=freq[i]+freq[i+1];let q=k-1;while(f<freq[q])q--;q++;for(let m=k;m>q;m--){freq[m]=freq[m-1];kid[m]=kid[m-1];}freq[q]=f;kid[q]=i;}
  for(let i=0;i<T;i++){const k=kid[i];up[k]=i;if(k<T)up[k+1]=i;}};
 const count=c0=>{if(freq[ROOT]===0x8000)rebuild();let c=up[c0+T];do{const k=++freq[c];let l=c+1;if(k>freq[l]){while(k>freq[l+1])l++;freq[c]=freq[l];freq[l]=k;const i=kid[c],j=kid[l];up[i]=l;if(i<T)up[i+1]=l;kid[l]=i;up[j]=c;if(j<T)up[j+1]=c;kid[c]=j;c=l;}}while((c=up[c]));};
 const place=()=>{let v=0;for(let i=0;i<8;i++)v=v<<1|bit();   /* the high six bits of a distance, 3 to 8 bits long; then the low six */
  const g=v<32?[0,3]:v<80?[1+((v-32)>>4),4]:v<144?[4+((v-80)>>3),5]:v<192?[12+((v-144)>>2),6]:v<240?[24+((v-192)>>1),7]:[48+v-240,8];
  let x=v;for(let k=g[1]-2;k>0;k--)x=x<<1|bit();return g[0]<<6|(x&63);};
 while(n<size){let c=kid[ROOT];while(c<T)c=kid[c+bit()];c-=T;count(c);
  if(c<256){out[n++]=ring[r]=c;r=(r+1)&(N-1);}
  else{let i=(r-place()-1)&(N-1);for(let k=c-253;k>0&&n<size;k--){const v=ring[i];i=(i+1)&(N-1);out[n++]=ring[r]=v;r=(r+1)&(N-1);}}}
 return out;}
const FILM_INKS={5:31,11:66,38:25,39:49};   /* the film program's own inks where they are not the game's (0f91:16fc) */
const SKIP={skip:true};
function create(o){
 const INKS=root.XeenProgram.INKS.map((c,i)=>i in FILM_INKS?[0,FILM_INKS[i],FILM_INKS[i],FILM_INKS[i]]:c);
 const now=()=>XeenClock.now()*api.speed;   /* tests may run the clock faster */
 const s=root.XeenScreen.create({art:n=>file(n),program:o.program,pal:()=>shown,rect:o.rect,typeIn:o.typeIn,boxUp:o.boxUp,id:'xfilm',inks:()=>api.own?null:INKS}),px=s.px,mask=s.mask;
 let goal=new Uint8Array(768),shown=new Uint8Array(768),back=new Uint8Array(W*H),backMask=new Uint8Array(W*H),scroll=[null,null],marked=0,pics=new Map(),low=171,skipping=true,words=null,ticker=null,line='',lost=new Set(),voices=new Map();
 function file(n){const b=o.get(n);if(!b)lost.add(n);return b;}
 const ticks=()=>Math.floor(now()/TICK);
 const scale=l=>{const p=new Uint8Array(768);for(let i=0;i<768;i++){const v=goal[i]*l>>7;p[i]=v<<2|v>>4;}return p;};
 async function nap(ms){let end=XeenClock.now()+ms/api.speed;for(;;){if(api.dead)throw SKIP;const k=await s.key(Math.max(0,end-XeenClock.now()));if(k!==null)hit(k);if(XeenClock.now()>=end)return;}}
 let keys=[];function hit(k){if(skipping)throw SKIP;keys.push(k);}
 async function fade(from,to,step){for(let l=from;;){shown=scale(l);s.show();await nap(REFRESH);if(l===to)return;l=from<to?Math.min(to,l+step):Math.max(to,l-step);}}
 function sprite(n){let p=pics.get(n);if(p===undefined){const b=file(n);p=null;if(b)try{const S=root.XEEN.readSprite(b),f=[];p={count:S.count,get:(i,k)=>{const n=k==null?i:i+'/'+k;return n in f?f[n]:(f[n]=S.frame(i,k));}};}catch(e){}pics.set(n,p);}return p;}
 function piece(q,x,y,small,how){if(!q)return;const R=RANK[small],K=KEEP[small],top=how&0x4000?17:0,bot=how&0x4000?low:H;let dx=0;
   if(small){let a=W,b=0;for(let k=0;k<q.w;k++)for(let r=0;r<q.h;r++)if(q.alpha[r*q.w+k]){if(k<a)a=k;b=k+1;break;}dx=Math.max(0,(b-a)-(R[b]-R[a]))>>1;}
   /* hanging over the top: the game leaves out one line fewer than it should, and takes a run of empty lines for one (0f91:5922) */
   if(how&0x800&&!small&&y+q.top<0){const bare=r=>{for(let c=0,o=r*q.w;c<q.w;c++)if(q.alpha[o+c])return false;return true;};let r=q.top;for(let n=-(y+q.top)-1;n>0;n--){if(bare(r)){while(r<q.h&&bare(r))r++;}else r++;}y=-r;}
   for(let r=0;r<q.h;r++){if(small&&!(K>>(15-(r&15))&1))continue;const Y=y+R[r];if(Y<top||Y>=bot)continue;
    for(let c=0,o=r*q.w;c<q.w;c++,o++){if(!q.alpha[o]||(small&&!(K>>(15-(c&15))&1)))continue;const X=x+dx+R[c];if(X>=0&&X<W){px[Y*W+X]=q.index[o];mask[Y*W+X]=1;}}}}
 const f={OFF:0x800,LOW:0x4000,ticks,
  /* pictures and colours */
  pal(n){const b=file(n);if(b&&b.length>=768)for(let i=0;i<768;i++)goal[i]=b[i]&63;},
  raw(n){const b=file(n);if(b&&b.length>=W*H)px.set(b.subarray(0,W*H));else if(!b)px.fill(0);mask.fill(1);},
  frm(n){let p=pics.get(n);if(!p){const b=file(n);p=b?unpack(b):null;pics.set(n,p);}if(p)px.set(p.subarray(0,W*H));mask.fill(1);},
  keep(){back.set(px);backMask.set(mask);},back(){px.set(back);mask.set(backMask);},black(){px.fill(0);mask.fill(1);},forget(){pics.clear();},forgetOne(n){pics.delete(n);},
  /* a frame of a picture at x,y; small: 0 full size to 15; how: OFF may hang over the sides, LOW only rows 17 to the lower edge set by floor() */
  draw(n,i,x,y,small=0,how=0){const S=typeof n==='string'?sprite(n):n;if(!S)return;if(small||(how&0x800&&y<0)){piece(S.get(i,0),x,y,small,how);piece(S.get(i,1),x,y,small,how);}else piece(S.get(i),x,y,0,how);},
  frames:n=>{const S=sprite(n);return S?S.count:0;},floor(v){low=v;},
  /* two pictures side by side (hold 0 and 1), looked at n dots along; or one above the other, n rows down */
  hold(i){scroll[i]=px.slice();},
  along(n){const a=scroll[0],b=scroll[1]||a;if(!a)return;for(let r=0;r<H;r++){px.set(a.subarray(r*W+n,r*W+W),r*W);px.set(b.subarray(r*W,r*W+n),r*W+W-n);}},
  down(n){const a=scroll[0],b=scroll[1]||a;if(!a)return;px.set(a.subarray(n*W),0);px.set(b.subarray(0,n*W),(H-n)*W);},
  drop(){scroll=[null,null];},
  /* show what was drawn, in the colours of the moment */
  show(){s.show();},
  async fadeIn(n){if(n>=0x80){shown=scale(128);s.show();}else await fade(0,128,n);},async fadeOut(n){await fade(128,0,n);},
  /* time: 18.2 ticks a second, counted from mark() */
  mark(){marked=ticks();},since:()=>ticks()-marked,
  async wait(n){while(f.since()<n)await nap(Math.max(1,(marked+n)*TICK-now()));},
  key(){const k=keys.shift();return k||null;},clearKeys(){keys=[];s.setButtons([],'any');},async breath(){await nap(1);},
  async press(){f.clearKeys();const was=skipping;skipping=false;try{while(!keys.length)await nap(50);}finally{skipping=was;s.setButtons([]);}return keys.shift();},
  /* sound: one voice at a time, a new one stops the last; playing() is false at once where there is none, as with no sound card in the original */
  voc(n){f.quiet();const v=o.voice(n,()=>file(n));if(v){api.voice={stop:v.stop,until:now()+v.seconds*1000};}},
  playing:()=>!!api.voice&&now()<api.voice.until,quiet(){if(api.voice){api.voice.stop();api.voice=null;}},
  fx:n=>o.fx(n),song(n){const b=file(n);if(b)o.song(n,b);},hush(ms){o.hush(ms);},volume(v){o.volume(v/0x5f);},
  /* what is being said, a line running along under the picture. The game shows it only where it has no digital sound */
  say(k,at=1,most=1000){if(!words){const b=file('special.bin');words=b?root.RabText.decode(b).split('\0'):[];}line=(words[k]||'').slice(0,most);ticker=line?at:0;f.marked=ticks();},
  saying:()=>ticker!==0&&ticker!==null,start(v){ticker=v;if(!v)line='';},
  tell(){if(o.digital()){ticker=0;f.show();return;}
   if(line&&ticks()-f.marked>1){ticker=(ticker+1)%line.length;f.marked=ticks();}
   const a=Math.max(0,ticker-40);f.draw('box.vga',0,36,189);f.print(0,'\x0c35\x03c\x0b190\t000'+line.slice(a,ticker));f.show();},
  digital:()=>o.digital(),
  print(n,t){s.pen.x=s.box(n).l;s.pen.y=s.box(n).t;s.text(n,t);},room(n,x,y,w,h,m){s.size(n,x,y,w,h,m);},
  words:(piece,ours)=>root.XeenProgram.say(o.words(),piece,ours),fmt:root.XeenProgram.fmt,rnd:(a,b)=>a+Math.floor(Math.random()*(b-a+1)),lost,
  /* a part the player cannot skip (a last page to read), or one that can be */
  async steady(fn){const was=skipping;skipping=false;keys=[];try{await fn(f);}finally{skipping=was;s.setButtons([]);}},
  async part(fn){try{await fn(f);return true;}catch(e){if(e!==SKIP)throw e;f.quiet();o.fx(0);return false;}}};
 const api={speed:1,voice:null,dead:false,f,get on(){return s.on;},screen:s,get shown(){return shown;},
  /* way.whole: keys do not cut it short. way.own: the game's own inks, not the film program's. way.over: drawn over what is on the screen already, in the colours of palette way.pal */
  async run(scene,way={}){api.dead=false;api.own=!!way.own;lost.clear();pics.clear();words=null;ticker=0;keys=[];low=171;skipping=!way.whole;scroll=[null,null];goal.fill(0);shown=new Uint8Array(768);s.start();px.fill(0);mask.fill(way.over?0:1);if(way.over){f.pal(way.pal);shown=scale(128);}s.show();
   try{return await f.part(scene);}finally{f.quiet();o.fx(0);pics.clear();scroll=[null,null];s.stop();}},
  end(){api.dead=true;}};
 return api;}
const XeenFilm={create,unpack,KEEP};
if(typeof module!=='undefined'&&module.exports)module.exports=XeenFilm;else root.XeenFilm=XeenFilm;
})(typeof self!=='undefined'?self:this);
