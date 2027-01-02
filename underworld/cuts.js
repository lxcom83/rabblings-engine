/* Ultima Underworld films: the original's own animations (CUTS/CSxxx.Nyy, Deluxe Paint "LPF" pages),
   their control scripts (CSxxx.N00), the bitmap fonts (DATA/FONT*.SYS) and a player that runs a film on a canvas.
   Our own code, written from the published format notes; no original code is used. */
(function(root){
'use strict';
const u16=(b,o)=>b[o]|b[o+1]<<8,s16=(b,o)=>{const v=u16(b,o);return v>32767?v-65536:v;},u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0;

/* ---------- an animation file: header, palette, large pages, frames drawn over the last ---------- */
function readLPF(b){
  if(!b||b.length<0xb00||String.fromCharCode(b[0],b[1],b[2],b[3])!=='LPF ')return null;
  const pages=u16(b,6),w=u16(b,0x14),h=u16(b,0x16),rate=u16(b,0x44)||10;
  const pal=new Uint8Array(768);for(let i=0;i<256;i++){pal[i*3]=b[0x100+i*4+2];pal[i*3+1]=b[0x100+i*4+1];pal[i*3+2]=b[0x100+i*4];}
  const lp=[];for(let i=0;i<pages;i++){const o=0x500+i*6;lp.push({first:u16(b,o),count:u16(b,o+2),bytes:u16(b,o+4),at:0xb00+i*0x10000});}
  /* where each record lives (no more than the pages can hold: a damaged file may claim billions) */
  let most=1;for(const p of lp)if(p.at+8<=b.length)most=Math.max(most,p.first+u16(b,p.at+2)+1);const records=Math.min(u32(b,8),most);
  const rec=new Array(records);
  for(const p of lp){if(p.at+8>b.length)continue;const n=u16(b,p.at+2);let o=p.at+8+n*2;for(let k=0;k<n;k++){const len=u16(b,p.at+8+k*2);if(p.first+k<records)rec[p.first+k]={o,len};o+=len;}}
  const px=new Uint8Array(w*h);let at=-1;
  function apply(r){if(!r||r.len<4)return;let o=r.o;const flag=b[o+1];o+=4;if(flag){let x=u16(b,o-2);if(x&1)x++;o+=x;}
    let d=0;const end=w*h,stop=Math.min(b.length,r.o+r.len);
    for(;;){if(o>=stop)break;let c=b[o++];c=c>127?c-256:c;
      if(c>0){for(let i=0;i<c&&d<end;i++)px[d++]=b[o++];if(d>=end&&c)o+=0;}
      else if(c===0){const n=b[o++],v=b[o++];for(let i=0;i<n&&d<end;i++)px[d++]=v;}
      else{c&=127;if(c)d+=c;else{let l=u16(b,o);o+=2;if(l===0)break;if(l<32768)d+=l;else{l&=32767;if(l>=16384){const n=l-16384,v=b[o++];for(let i=0;i<n&&d<end;i++)px[d++]=v;}else{for(let i=0;i<l&&d<end;i++)px[d++]=b[o++];}}}}
      if(d>end)break;}}
  /* frame n, drawn in order; going back starts again from the first */
  function frame(n){n=Math.max(0,Math.min(records-1,n));if(n<at){px.fill(0);at=-1;}while(at<n){at++;apply(rec[at]);}return px;}
  /* DPaint keeps one extra record that turns the last frame back into the first; it is not a frame to show */
  const frames=records>1?records-1:records;
  /* start from a given picture as if it were frame n, the following frames' changes then drawn over it (the second game's
     "play from frame a" over a panorama: its ending's window glows and breaks, part 3 frames 10-48 drawn over the window) */
  function rebase(n,from){px.set(from.subarray(0,px.length));at=Math.max(-1,Math.min(records-1,n));}
  return {w,h,rate,pal,frames,frame,rebase};
}

/* ---------- a control script: frame, command, arguments ---------- */
const ARGS1=[2,0,2,1,2,1,0,1,2,1,1,1,1,3,2,0];
function readScript(b,uw2){const out=[];let o=0;const r=()=>{const v=s16(b,o);o+=2;return v;};
  while(o+4<=b.length){const frame=r(),cmd=r();let n;
    if(cmd===0x10){const a=[r(),r()];for(let i=0;i<a[1]*3;i++)a.push(r());out.push({frame,cmd,a});continue;}
    if(cmd===0x11){const a=[r(),r(),r(),r()];for(let i=0;i<a[3]*3;i++)a.push(r());out.push({frame,cmd,a});continue;}
    if(cmd<16)n=uw2&&cmd===5?0:ARGS1[cmd];else n={0x12:4,0x13:3,0x14:3,0x15:2,0x16:3,0x17:3,0x18:1,0x19:1,0x1a:1,0x1b:1}[cmd];
    if(n===undefined)break;const a=[];for(let i=0;i<n;i++)a.push(r());out.push({frame,cmd,a});}
  return out;}

/* ---------- bitmap fonts ---------- */
function readFont(b){if(!b||b.length<12)return null;const size=u16(b,2),space=u16(b,4),h=u16(b,6),row=u16(b,8);let maxw=u16(b,10);const n=Math.floor((b.length-12)/(size+1)),chars=[];
  for(let c=0;c<n;c++){const o=12+c*(size+1),w=b[o+size],bits=[];const wide=w>row*8;let bit=0;
    for(let y=0;y<h;y++){if(!wide)bit=y*row*8;const line=[];for(let x=0;x<w;x++,bit++){const by=o+(bit>>3);line.push(by<o+size?(b[by]>>(7-(bit&7)))&1:0);}bits.push(line);}
    chars.push({w,bits});if(w>maxw)maxw=w;}
  return {h,space,chars,gap:0,
    width(s){let x=0;for(const ch of s){const c=chars[ch.charCodeAt(0)];x+=ch===' '?space:c?c.w+this.gap:space;}return x;},
    draw(px,W,H,s,x0,y0,col){let x=x0;for(const ch of s){const c=chars[ch.charCodeAt(0)];if(ch===' '||!c){x+=space;continue;}for(let y=0;y<h;y++)for(let i=0;i<c.w;i++)if(c.bits[y][i]){const X=x+i,Y=y0+y;if(X>=0&&Y>=0&&X<W&&Y<H)px[Y*W+X]=col;}x+=c.w+this.gap;}return x;},
    wrap(s,maxw){const words=s.split(' '),lines=[];let cur=null;for(const w of words){const t=cur!==null?cur+' '+w:w;if(cur!==null&&cur.trim()&&this.width(t)>maxw){let k=0;while(cur.endsWith(' ')&&this.width(cur)>maxw){cur=cur.slice(0,-1);k++;}lines.push(cur.trimEnd());cur=' '.repeat(k)+w;}else cur=t;}if(cur&&cur.trim())lines.push(cur);return lines;}};}
    /* (a break at a double space: the original breaks at the last space whose row still fits, spaces included, and any spaces left start
       the next row: Ironwit (level 2) "blueprints?" / " Ach, me blueprints", where the row with its space is too wide; Biden (level 4)
       "area." / "Please listen", where it fits) */

/* ---------- which films there are ---------- */
const oct=n=>n.toString(8).padStart(3,'0'),oct2=n=>n.toString(8).padStart(2,'0');
function filmName(n,part){return 'CUTS/CS'+oct(n)+'.N'+oct2(part);}
/* the films each game plays, and when (see rulesets/underworld/<game>/rules.yaml "films") */

/* ---------- the player ---------- */
/* env: {files, text(block,i), font, canvas, voice(n) -> Promise (resolves when the line has been spoken), klang(), wait(ms), skip() -> bool} */
class Film{
  constructor(G,n,env){this.G=G;this.n=n;this.env=env;this.uw2=G.uw2;const f=G.files.get(filmName(n,0));this.script=f?readScript(f,this.uw2):[];this.block=0xc00+n;this.anim=null;this.text=[];this.fade=1;this.part=1;this.col=0;}
  /* the death films are drawn for the 3D view window of the game screen (they fill only part of the page); shown on their own, they are centred */
  open(part,film){const f=this.G.files.get(filmName(film==null?this.n:film,part));const a=readLPF(f);if(a){this.anim=a;this.part=part;this.based=false;this.filmNo=film==null?this.n:film;this.at=0;this.pal=a.pal;
      const px=a.frame(a.frames-1);let x0=a.w,y0=a.h,x1=-1,y1=-1;for(let i=0;i<a.w*a.h;i++)if(px[i]){const x=i%a.w,y=i/a.w|0;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
      a.frame(0);a.shift=x1>=0&&x0>a.w/4&&y0>a.h/4?[Math.round((320-(x1-x0+1))/2)-x0,Math.round((200-(y1-y0+1))/2)-y0]:null;}return !!a;}
  frameNow(){return this.anim?this.anim.frame(this.at):null;}
  /* the second game's panoramas: big pictures made of LBACKnnn.BYT pieces, scrolled under a 320x160 window */
  lback(n){const f=this.G.files.get('CUTS/LBACK'+String(n).padStart(3,'0')+'.BYT');return f||null;}
  canvasSet(w,h){this.release();this.based=false;if(w===320&&h===200){this.cv=null;return;}this.cv={w,h,win:Math.min(h,160),px:new Uint8Array(w*h),x:0,y:0,dir:-1,step:0};}
  /* positions count up from the bottom of the big picture, as DPaint's do */
  canvasPut(x,y,n){const c=this.cv,b=this.lback(n);if(!c||!b)return;const top=c.h-1-y;for(let j=0;j<200;j++){const Y=top+j;if(Y<0||Y>=c.h)continue;for(let i=0;i<320;i++){const X=x+i,v=b[j*320+i];if(X>=0&&X<c.w)c.px[Y*c.w+X]=v;}}}
  canvasView(x,y){this.release();const c=this.cv;if(!c)return;c.x=x;c.y=c.h-1-y;}
  canvasStep(){const c=this.cv;if(!c||c.dir<0)return;const d=[[0,-1],[1,0],[0,1],[-1,0]][c.dir];c.x=Math.max(0,Math.min(c.w-320,c.x+d[0]*c.step));c.y=Math.max(0,Math.min(c.h-c.win,c.y+d[1]*c.step));}   /* 0 up, 1 right, 2 down, 3 left */
  draw(){const c=this.env.canvas,x=c.getContext('2d');if(!this.img)this.img=x.createImageData(320,200);const d=this.img.data,pal=this.pal||new Uint8Array(768);
    const px=this.pixels();
    /* words: the big font, at the foot of the picture, centred, in the colour the script gives */
    if(this.text.length&&this.env.font){const F=this.env.font,lh=F.h+2;let y=200-6-this.text.length*lh;for(const l of this.text){F.draw(px,320,200,l,Math.round((320-F.width(l))/2),y,this.col);y+=lh;}}
    const k=Math.max(0,Math.min(1,this.fade));for(let i=0;i<64000;i++){const v=px[i]*3;d[i*4]=pal[v]*k;d[i*4+1]=pal[v+1]*k;d[i*4+2]=pal[v+2]*k;d[i*4+3]=255;}x.putImageData(this.img,0,0);}
  pixels(bare){if(this.held&&!bare)return this.held.slice();const px=new Uint8Array(320*200),a=bare?null:this.anim,c=this.cv;
    /* the second game's panoramas: the big picture's window, with the part file's picture (if it has one) over it, its colour 0 clear
       (the ending's throne room, stained glass and sunset are such pictures over their LBACK pieces; seen on DOSBox) */
    if(c){for(let y=0;y<c.win;y++){const Y=c.y+y;if(Y<0||Y>=c.h)continue;for(let i=0;i<320;i++)px[y*320+i]=c.px[Y*c.w+c.x+i];}
      if(a){const f=a.frame(Math.min(this.at,a.frames-1));if(this.based)px.set(f.subarray(0,64000));else for(let i=0;i<Math.min(64000,a.w*a.h);i++)if(f[i])px[i]=f[i];}}
    else if(a){const f=a.frame(this.at),[dx,dy]=a.shift||[0,0];for(let y=0;y<Math.min(200,a.h);y++){const Y=y+dy;if(Y<0||Y>=200)continue;for(let i=0;i<Math.min(320,a.w);i++){const X=i+dx;if(X>=0&&X<320)px[Y*320+X]=f[y*a.w+i];}}}
    const o=this.over;if(o){const f=o.a.frame(o.at);for(let i=0;i<64000;i++)if(f[i])px[i]=f[i];}
    return px;}
  async tick(ms){const E=this.env;if(ms>0&&this.sinceVoice!=null)this.sinceVoice++;for(let left=ms;left>0;left-=50){const s=E.skip();if(s==='line')this.hop=true;else if(s)throw 'skip';await E.wait(Math.min(50,left));}}
  /* panoramas step a frame at a time at the part file's own rate (seen on DOSBox: the ending's pan up the window, 160 steps of
     part 2 at 32 a second, takes 5 s; its pan along the sunset, 99 steps at 10 a second, 10 s) */
  release(){if(this.held){this.held=null;if(this.anim)this.pal=this.anim.pal;}}
  async playTo(f,loop){this.release();if(this.cv){const ms=this.anim?1000/Math.max(1,this.anim.rate):55;while(this.at<f){this.at++;this.canvasStep();this.draw();await this.tick(ms);}return;}
    const a=this.anim;if(!a)return;const step=1000/Math.max(1,a.rate);
    /* step on to frame f; a short animation loops round on the way (counting steps, so it always ends) */
    let n=f-this.at;while(n-->0){if(this.at+1>=a.frames){if(!loop)break;this.at=0;}else this.at++;this.draw();await this.tick(step);}if(loop&&f>=a.frames)this.at=f%a.frames;}
  /* a palette fade: measured in the original, the argument is how long it takes, about a third of a second each (0 is at once) */
  async fadeTo(v,rate){const ms=Math.max(0,rate||0)*350,steps=Math.max(1,Math.round(ms/55));const from=this.fade;for(let i=1;i<=steps;i++){this.fade=from+(v-from)*i/steps;this.draw();await this.tick(ms?55:0);}}
  /* a key or a click moves a film on: it ends the wait or the spoken line that is running, or the next one if the picture is moving; only
     Escape ends the whole film (UW.EXE's film loop) */
  hopped(){if(!this.hop)return false;this.hop=false;if(this.env.stopVoice)this.env.stopVoice();return true;}
  /* the picture stands still */
  async stand(sec){let ms=sec*1000;while(ms>0){const n=Math.min(55,ms);ms-=n;await this.tick(n);if(this.hopped())return;}}
  say(col,i){if(i<0){this.text=[];return;}const s=this.env.text(this.block,i)||'';this.col=col;const t=s.replace(/`/g,'"').replace(/''/g,'"').replace(/_/g,'');/* the second game keeps a line's trailing space when centring it, and breaks lines only where the text does (seen on DOSBox: "and it hath passed from us, " sits 3 pixels left) */
    const F=this.env.font,keep=l=>this.uw2?[l.replace(/^\s+/,'')]:F.wrap(l.trim(),300);   /* nor does it wrap: "I hope this letter finds thee in good health" runs the screen's width on one row */
    this.text=F?[].concat(...t.split('\n').map(keep)):t.split('\n');}
  async run(){const E=this.env;this.open(1);const f=this.script.find(c=>c.cmd===0xa||c.cmd===9);this.fade=f&&f.cmd===0xa?0:1;this.draw();   /* a film with no fade-in starts lit (the death skulls) */let speaking=Promise.resolve(),rep=null;const talk=()=>!E.speech||E.speech();
    try{for(let k=0;k<this.script.length;k++){const c=this.script[k],a=c.a;
      if(E.trace)E.trace(k,c,this.at);
      /* wait for the frame each command is stamped with; 999 means straight after the last, and commands stamped like the one that opened a new file belong to the old one */
      if(c.cmd!==7&&(this.anim||this.cv)&&c.frame<999&&!(this.opened!=null&&c.frame<=this.opened)&&c.frame>this.at)await this.playTo(c.frame,false);   /* (a repeat's stamp is its length, not a frame to wait for) */
      switch(c.cmd){
        case 0:this.say(a[0],a[1]);this.draw();break;
        case 0xd:this.say(a[0],a[1]);if(E.words&&!E.words(a[2]))this.text=[];   /* a spoken line: no words under the picture unless asked for */
          this.draw();
          /* the first game starts no new recording while one is still playing: the line goes on without its voice. Measured on
             DOSBox with a Sound Blaster, speech and music on, twice: the intro's line 3 comes as its segment's end has waited out
             28.VOC (line 4 comes 6.4 s after 28 began, 3.5 s of voice and 3.2 s of frames), and 29.VOC is never heard. Taken here as:
             a line asked for within a frame of the last recording ending gets no voice (the sound card still busy); no other line
             of the intro comes that soon after one (each other has a talking mouth's loops after its voice) */
          if(!this.uw2&&(this.vbusy||this.sinceVoice!=null&&this.sinceVoice<=1))break;
          if(!talk())break;
          speaking=E.voice(a[2]);{const sp=speaking;this.vbusy=true;this.sinceVoice=null;sp.then(()=>{if(speaking===sp){this.vbusy=false;this.sinceVoice=0;}});}break;
        case 3:await this.stand(a[0]*(a[0]>=999?.5:1));break;   /* a wait: a second a step (measured on DOSBox: the credits change page every 6.0 s on waits of 6; the death film holds 3.0-3.25 s on a wait of 3) */
        /* The first game's own film player (UW.EXE 0x722A9, its commands 0x72081 and 0x7203A), read: with no speech, command 4 plays
           to its frame and the picture then stands still for a[1] seconds, time to read the line; command 14 stands still at its frame:
           with speech until the line has been spoken, and a[1] whole seconds more; with none for a[0] seconds (it then replaces the
           hold of the command 4 before it). Checked against the intro recorded at 4 pictures a second (the second game's films use neither) */
        case 4:{await this.playTo(a[0],false);const n=this.script[k+1];if(!this.uw2&&!talk()&&a[1]>0&&!(n&&n.cmd===0xe))await this.stand(a[1]);break;}
        case 0xe:{let done=!talk(),e=0;if(!done){speaking.then(()=>done=true);await this.tick(0);while(!done){await this.tick(55);e+=55;if(this.hopped()){speaking=Promise.resolve();this.vbusy=false;this.sinceVoice=0;done=true;e=-1;}}if(e<0)break;}
          const until=(Math.floor(e/1000)+(talk()?a[1]:a[0]))*1000;if(until>e)await this.stand((until-e)/1000);break;}
        /* the end of a segment: frames count again from 0. In the second game it also opens the next part file (N01, N02, ...
           N07, N10, ... in octal), unless an open step came straight before it: the ending's eight segments are its eight
           part files in turn, and the intro's open steps (8) name the part its next segment plays, the parts after it
           following on (seen on DOSBox: the ending's scenes and their lengths, a[1] of each 8 matching the next part's frames) */
        /* the new part shows only from its first frame played: until then (through a fade) the screen keeps the last picture and
           its colours (seen on DOSBox: the ending's dark window fades out as it is, not the next scene's dome) */
        case 5:if(await this.loopWhile(speaking)){speaking=Promise.resolve();this.vbusy=false;this.sinceVoice=0;}if(this.uw2&&!(k>0&&this.script[k-1].cmd===8)){const px=this.pixels(),pal=this.pal;this.open(this.part+1,this.filmNo);this.held=px;this.pal=pal;}if(this.uw2)this.text=[];this.at=0;this.opened=null;break;   /* (its words go with the segment: the intro's "Ever thy friend" is gone when the fireworks start) */
        case 6:k=this.script.length;break;
        /* repeat: play the last n frames (n is the command's stamp) a[0] more times. Measured on DOSBox with the death film (36 frames
           at 10 a second, then the skull's eyes glint 5 frames at a time for about 5.8 s): it used to restart the whole film */
        case 7:{const A=this.anim;if(!A||A.frames<2)break;const n=Math.max(1,c.frame),end=this.at>0?this.at:A.frames-1,from=Math.max(0,end-n+1),ms=1000/Math.max(1,A.rate);
          for(let r=0;r<a[0];r++)for(let f=from;f<=end;f++){this.at=f;this.draw();await this.tick(ms);}this.at=end;break;}
        /* open a part: a[0] names the film whose part file it is, written as its octal file name read as a decimal number
           (0 is CS000, 1 CS001, 40 CS040): the first game's ending opens the intro's own Garamon (CS000.N01-N05) for its last
           scenes, as seen on DOSBox, and Garamon's dreams (CS030-CS041, scripts only) all use the intro's parts */
        case 8:{const part=a[1]===996?0:a[1];this.cv=null;this.over=null;this.opened=c.frame;const film=a[0]===996?null:parseInt(String(a[0]),8);
          this.open(a[0]===996?28+Math.floor(Math.random()*4):part,Number.isFinite(film)?film:null);this.draw();break;}
        case 9:await this.fadeTo(0,a[0]);this.text=[];break;
        case 0xa:await this.fadeTo(1,a[0]);break;
        case 0xf:E.klang&&E.klang();break;
        case 0x14:this.canvasSet(a[0],a[1]);if(this.cv)this.at=0;if(this.anim)this.pal=this.anim.pal;this.draw();break;   /* a panorama takes the colours of the part file playing with it */
        case 0x16:this.canvasPut(a[0],a[1],a[2]);break;
        case 0x15:this.canvasView(a[0],a[1]);this.at=0;this.draw();break;
        case 0x17:if(this.cv){this.cv.dir=a[0];this.cv.step=a[1];}break;
        case 0x13:{/* play the current animation from frame a to frame c, b timer ticks (1/18.2 s) a frame: the night falling, the fireworks */
          const A=this.anim;if(!A)break;const to=Math.min(A.frames-1,a[2]),ms=this.uw2?1000/Math.max(1,A.rate):55*Math.max(1,a[1]);
          /* (the second game steps these at the part's own rate: on DOSBox the intro's night, frames 8-80 of a part at 8 a second,
             falls in about 9.5 s, where b ticks a frame would make it 16 s; the ending's glow, 10 frames at 6 a second, took 2.5 s) */
          /* over a panorama the frames before a are not drawn: the picture now on the screen stands for frame a (seen on DOSBox) */
          /* in the second game the colours also turn, step by step over those frames, from those on the screen to the part file's
             own (seen on DOSBox: the ending's window glows from the pan's dim colours to part 3's bright ones in about 2.2 s, over
             frames 10-20 at 4 ticks, though the part's pictures do not change there); the intro's night falls the same way */
          const p0=new Uint8Array(this.pal||A.pal);
          this.release();if(this.uw2&&this.cv&&A.rebase){const now=this.pixels(true);A.rebase(Math.min(A.frames-1,a[0]),now);this.based=true;}
          const from=Math.min(A.frames-1,a[0]),span=Math.max(1,to-from),turn=()=>{if(!this.uw2)return;const q=(this.at-from)/span,p=new Uint8Array(768);for(let i=0;i<768;i++)p[i]=Math.round(p0[i]+(A.pal[i]-p0[i])*q);this.pal=p;};
          this.at=from;turn();this.draw();while(this.at<to){this.at++;turn();this.draw();await this.tick(ms);}if(this.uw2)this.pal=A.pal;break;}
        default:break;}}
      await this.loopWhile(speaking);}catch(e){if(e!=='skip')throw e;}
    E.stopVoice&&E.stopVoice();}
  /* keep the picture moving while a line is spoken */
  async loopWhile(p){let done=false;p.then(()=>done=true);const a=this.anim;while(!done){if(this.hopped())return true;if(this.cv){this.canvasStep();this.draw();await this.tick(55);continue;}if(a&&a.frames>1){this.at=(this.at+1)%a.frames;this.draw();}await this.tick(a?1000/Math.max(1,a.rate):50);}}
}

const Cuts={readLPF,readScript,readFont,filmName,Film};
if(typeof module!=='undefined'&&module.exports)module.exports=Cuts;else root.UWCuts=Cuts;
})(typeof self!=='undefined'?self:this);
