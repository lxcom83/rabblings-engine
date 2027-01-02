/* Entomorph: everything laid over the world while the game waits: talk and answers, still pictures, films, the backpack, the spell book, the
   menu behind the round button, the options, and the lists of saved games. All of it is painted on the same 640 x 480 picture as the world.
     EntoPanels.add(S, RabPaint8)      puts its own talk, panels and pictures in the place of the empty ones in sim.js, and gives:
     S.show()      -> what the player sees now, as a surface of colour numbers (its colours are S.screenPal)
     S.busyScreen  -> true while something covers the window, so nothing may be painted apart from it
     S.menu(m), S.options(), S.loadList(inGame), S.saveList(), S.film(n), S.message(n), S.background(n), S.typedKey()
   The host brings: host.saves {names(), read(slot), write(slot, {name, thumb, data}), thumb(slot)}, host.film(n) -> a film being played
   {frame() -> {w, h, px, pal, n, last} or null, stop()}, host.settings {sound, music, soundVol, musicVol, control}, host.apply(settings). */
(function(root){
'use strict';
const node=typeof module!=='undefined'&&module.exports,F=node?require('./formats.js'):root.EntoFormats,T=node?require('./things.js'):root.EntoThings,{O,NONE}=T;
const CLICK=88,BULLET='\xfa',BASE=390;

/* one line of a text that must fit: how many letters, how wide, where it starts; at = {now, next} is how far the lines are set in */
function takeLine(f,s,p,limit,at){let cut=-1,wide=0,x=0,n=0,stop=false,prev=32,before=0,q=p;const c0=s.charCodeAt(p),adv=c=>f.glyph(c).step;
  if(c0===123||c0===250){at.next=adv(c0);for(let k=p+1;s[k]===' ';k++)at.next+=adv(32);at.now=0;}
  while(q<s.length&&!stop){const c=s.charCodeAt(q);n++;before=x;if(c>32){x+=adv(c);if(limit-at.now<x)stop=true;}
    else{if(c===13){stop=true;if(prev>32){cut=n-1;wide=x;}at.next=0;}if(c===32){if(prev>32){cut=n-1;wide=x;}x+=adv(32);if(limit-at.now<x)stop=true;}}
    q++;prev=c;}
  if(q>=s.length&&prev>32&&!stop){cut=n;wide=x;}if(cut<0){cut=n;wide=before;}
  const o={from:p,n:cut,x:at.now,w:wide};p+=cut;while(p<s.length&&s.charCodeAt(p)<=32)p++;o.next=p;at.now=at.next;return o;}
function wrap(f,s,limit,from,most){const at={now:0,next:0},out=[];let p=from||0;while(p<s.length&&(!most||out.length<most)){const l=takeLine(f,s,p,limit,at);out.push(l);if(l.next<=p)break;p=l.next;}return {lines:out,end:p};}

function add(S,D){const {w,uw,b,has,kind,sw}=S,P=S.P=D.surface(640,480),R=S.R.play.panels;S.layers=[];S.still=null;S.full=null;S.busyScreen=false;
  const font=n=>{const k=S.fonts||(S.fonts=[]);return k[n]||(k[n]=F.font(S.libs.SYSFILE[n]));},big=()=>font(5),small=()=>font(3);S.font=font;
  const dark=n=>{const s=S.world&&S.world.shade;return s&&s.length>=256*(n+1)?s.subarray(256*n,256*n+256):null;};
  const shadeBox=(Q,y0,x0,y1,x1,n)=>{const t=dark(n);if(!t)return;y0=Math.max(0,y0);x0=Math.max(0,x0);y1=Math.min(480,y1);x1=Math.min(640,x1);for(let y=y0;y<y1;y++)for(let o=y*640+x0,e=y*640+x1;o<e;o++)Q.px[o]=t[Q.px[o]];};
  const label=(Q,y,x,s,c,sh)=>{if(sh!==0&&dark(0))Q.text(small(),y+2,x+2,s,dark(0));return Q.text(small(),y,x,s,c==null?108:c);};
  const viewClip=Q=>{const V=S.view;Q.setClip(V.y,V.x,V.y+V.h,V.x+V.w);};

  /* ---- what is on the screen ---- */
  let base=null;
  S.show=()=>{S.busyScreen=!!(S.full||S.layers.length||S.still||S.hold);if(S.full){S.full(P);return P;}if(S.hold||!S.world)return P;
    if(S.layers.length&&base)P.px.set(base);else{if(S.still){P.whole();P.put(S.still);}else S.paintWorld(P);S.paintPanel(P);if(S.layers.length)base=P.px.slice();}
    for(const l of S.layers)l(P);P.whole();return P;};
  S.redraw=()=>{base=null;};S.under=()=>S.layers.length?base:null;/* the picture without what lies over it */
  const lay=f=>{if(!S.layers.length)base=null;S.layers.push(f);return ()=>{const i=S.layers.indexOf(f);if(i>=0)S.layers.splice(i,1);};};

  /* ---- pressing ---- */
  let down=true;const flush=()=>{down=true;S.input.typed.length=0;};S.flush=flush;
  const held=()=>!!(S.input.buttons&1);
  const clicked=()=>{const d=held(),r=d&&!down;down=d;return r;};S.clicked=clicked;
  S.typedKey=()=>S.input.typed.length?S.input.typed.shift():0;const upper=k=>k>=97&&k<=122?k^32:k,over=(q,x,y)=>{const m=S.input;return m.x>=x+q[0]&&m.x<x+q[2]&&m.y>=y+q[1]&&m.y<y+q[3];},click=()=>S.sound(CLICK,127,64,NONE);
  /* the original's lists and boxes answer only to the mouse; the rules can let Esc, Enter, Y and N work there too */
  const extra=()=>!!S.R.play.menuKeys;
  const letGo=function*(){while(held())yield;};
  S.waitOrKey=function*(n){for(let i=0;i<n;i++){yield;const k=S.typedKey();if(k===32)return 1;if(k===27)return 2;}return 0;};

  /* ---- words ---- */
  const buf=S.words=[{t:'',picks:[]},{t:'',picks:[]}];
  S.say=(n,s,value)=>{const B=buf[n];s=String(s==null?'':s).slice(0,1021-B.t.length);if(!s)return;if(value!==undefined)B.picks.push({at:B.t.length,n:s.length});B.t+=s;};
  S.clearText=n=>{buf[n]={t:'',picks:[]};};
  /* where a box goes beside whoever speaks: sides 0-7 are north, north-east, east ... round to north-west */
  function place(h,W,who,side,win,A){const H=A[2]-A[0],B=A[3]-A[1];let y0=0,x0=0,s;if(who&&who!==9999&&S.used(who)){const c=S.cam;s=[w(who,32)-c.y,w(who,34)-c.x,w(who,36)-c.y,w(who,38)-c.x];}else{s=[0,0,H,B];if(win===1)side=7;}
    const half=v=>Math.trunc(v/2),mid=half(s[3]-s[1])+s[1];if(side===0||side===4)x0=mid-half(W);if(side>=1&&side<=3)x0=s[3]+4;if(side>=5)x0=s[1]+4-W;
    if(side>=3&&side<=5)y0=s[2]+4;if(side===0||side===1||side===7)y0=s[0]-h-4;if(side===2||side===6)y0=half(s[2]-s[0])-half(h)+s[0];
    if(x0+W>B-4)x0=B-4-W;if(x0<4)x0=4;if(y0+h>H-4)y0=H-4-h;if(y0<4)y0=4;return [y0+A[0],x0+A[1],y0+A[0]+h,x0+A[1]+W];}
  const area=()=>{const V=S.view;return [V.y,V.x,V.y+V.h,V.x+V.w];};
  /* a box of words, a page at a time; with answers in it, waits for one and returns its number */
  S.window=function*(win,most,width,clear,noWait,style,pic){const B=buf[win],s=B.t;let pick=0;if(!s)return 0;const f=big(),LH=f.leading+f.line,all=wrap(f,s,width-2),lines=Math.min(all.lines.length,most);let long=0;for(const l of all.lines)long=Math.max(long,l.x+l.w);
    const box=place(LH*lines+2,long+3&~1,win===1?8:S.speaker,win===1?4:S.corner,win,pic?pic.area:area()),rows=style===0?R.answer:style===1?R.speech:null,room=box[3]-box[1]-2;let p=0;
    while(p<s.length){const page=wrap(f,s,room,p,lines);let lit=B.picks.length?0:-1;
      /* where an answer can be pointed at: from its first letter to its last; the lines but the last count to the right edge, and so does an answer that ends the words; one that begins a line begins as far in as the line above it (game) */
      const hits=B.picks.map(k=>{let r=null;page.lines.forEach((l,i)=>{const a=Math.max(k.at,l.from),z=Math.min(k.at+k.n,l.from+l.n);if(z>a){if(!r)r=[k.at===l.from&&i?page.lines[i-1].x:l.x+f.width(s.slice(l.from,a)),i*LH,0,0];r[2]=l.x+f.width(s.slice(l.from,z));r[3]=(i+1)*LH;}});
        if(r&&k.at+k.n>=s.length){r[2]=-1;r[3]+=LH;}return r;});
      const undo=lay(Q=>{if(pic)pic.paint(Q);viewClip(Q);if(!pic)shadeBox(Q,box[0],box[1],box[2],box[3],1);Q.setClip(...box);
        page.lines.forEach((l,i)=>{const y=box[0]+f.ascent+1+i*LH,x=box[1]+1+l.x;if(y>=box[2])return;const t=s.slice(l.from,l.from+l.n).replace(/[\x00-\x1f]/g,'');Q.text(f,y+1,x+1,t,0);Q.text(f,y,x,t,rows||0);
          if(lit>=0){const k=B.picks[lit],a=Math.max(k.at,l.from),z=Math.min(k.at+k.n,l.from+l.n);if(z>a)Q.text(f,y,x+f.width(s.slice(l.from,a)),s.slice(a,z),1);}});Q.whole();});
      S.pointer=1;flush();yield* letGo();let act=S.input.keys&S.KEY.act,ox=-1,oy=-1,next=0;
      const over=()=>{const m=S.input,x=m.x-box[1],y=m.y-box[0];if(x<0||y<0||m.x>=box[3]||m.y>=box[2])return -1;
        return hits.findIndex(r=>{if(!r||y<r[1]||y>=r[3])return false;if(y<r[1]+LH)return x>=r[0]&&(r[3]>r[1]+LH||x<r[2]);return y<r[3]-LH||x<r[2];});};
      if(B.picks.length)for(;;){const m=S.input,k=m.keys&S.KEY.act,fresh=k&&!act;if(!k)act=0;let on=-1;if(m.x!==ox||m.y!==oy){ox=m.x;oy=m.y;on=over();if(on>=0)lit=on;}
          /* letting go of the key does not shorten the wait between two moves (game) */
          if(m.keys&(S.KEY.up|S.KEY.down)&&S.clock>next){next=S.clock+20;lit=Math.max(0,Math.min(B.picks.length-1,lit+(m.keys&S.KEY.up?-1:1)));}
          if(fresh||(clicked()&&over()===lit)){pick=lit;break;}yield;}
      else if(page.end<s.length||!noWait)for(;;){const k=S.input.keys&S.KEY.act;if(clicked()||(k&&!act))break;if(!k)act=0;yield;}
      if(page.end>=s.length&&noWait&&!B.picks.length)S.left=undo;else undo();
      p=page.end;if(B.picks.length)break;}
    if(S.left&&!noWait){S.left();S.left=null;}
    if(clear)S.clearText(win);flush();S.quiet|=1;/* back to the time of this step, not of this box: waits earlier in the same script do not count (game) */S.clock=S.now;return pick;};
  S.speak=function*(noWait,who,pos){let width=480;if(S.left){S.left();S.left=null;}if(pos>7){width=Math.max(32,pos&0xf8);pos&=7;}S.speaker=who;S.corner=pos;yield* S.window(0,5,width,1,noWait,1);yield* S.window(1,5,width,1,0,0);};
  S.yesNo=function*(){if(buf[1].t)S.say(1,'\r');S.say(1,BULLET+' Yes.',0);S.say(1,'\r');S.say(1,BULLET+' No.',1);const n=yield* S.window(1,10,280,1,0,0);return n===0;};
  S.setCounter=(k,v)=>{if(k)S.countB=v;else S.countA=v;const name=k?-5000:-5001,c=S.carried(8,name);let i=c?c.i:NONE;if(!c){S.shift(1,name,8,0);const n=S.carried(8,name);if(n)i=n.i;}if(i!==NONE&&i!=null){sw(i,O.COUNT,v);}};

  /* a picture with words on it, such as a letter or a sign */
  S.popup=function*(n){const V=S.view,A=S.anims[8],row=n<A.length?n:0,a=A[row],r=a.rows[0],v=(r?r.pics[0]:a.pic)&0x3fff,p=S.picture(8,v),y=Math.trunc((V.h-p.h)/2)+V.y,x=Math.trunc((V.w-p.w)/2)+V.x,q=r?r.boxes[0]:[0,0,p.h,p.w];
    const A0=[q[0]+y+p.hy,q[1]+x+p.hx,q[2]+y+p.hy,q[3]+x+p.hx];S.speaker=0;S.corner=7;yield* S.window(0,13,A0[3]-A0[1],1,0,3,{area:A0,paint:Q=>{Q.setClip(y,x,y+p.h,x+p.w);Q.blit(p,y+p.hy,x+p.hx,{});}});};

  /* ---- still pictures and films ---- */
  const lib=function*(n){return S.libs[n]||(S.libs[n]=F.lib(yield* S.read('ENGINE/'+n+'.LIB')));};S.lib=lib;
  S.closeStill=()=>{S.still=null;S.redraw();};
  const stamp=(Q,g,y,x)=>{const k=Q.clip;for(let j=0;j<g.h;j++){const Y=y+j;if(Y<k[0]||Y>=k[2])continue;for(let i=0;i<g.w;i++){const X=x+i;if(X>=k[1]&&X<k[3])Q.px[Y*640+X]=g.px[j*g.w+i];}}};S.stamp=stamp;
  S.cine=function*(n,how){if(n===9999)return;S.closeStill();const c=R.scenes[n-1];if(!c)return;if(c.film!=null){yield* S.film(c.film,true);return;}
    const g=F.pbm((yield* lib('PIC'))[c.picture]),V=S.view,to=g.palette||S.world.palette;if(!S.hold){S.paintWorld(P);S.paintPanel(P);}if(how===0)shadeBox(P,V.y,V.x,V.y+V.h,V.x+V.w,0);
    if(how===1)yield* S.fade(255,20,0);if(how===4)yield* S.fade(255,20,22);P.whole();if(c.clear)P.fill(0,0,480,640,0);else viewClip(P);stamp(P,g,Math.trunc((V.h-g.h)/2)+V.y,Math.trunc((V.w-g.w)/2)+V.x);S.still=P.grab(V.y,V.x,V.y+V.h,V.x+V.w);if(c.clear)S.still.dark=true;P.whole();S.redraw();
    if(how===1||how===4)yield* S.fadeTo(to,20);};
  S.transition=function*(t){S.closeStill();if(t===1){yield* S.fade(255,20,0);yield* S.fade(255,20,1);}if(t!==9999&&S.world)S.screenPal.set(S.world.palette);S.quiet|=1;};
  S.black=()=>{P.whole();P.fill(0,0,480,640,0);};const nothing=()=>{};
  S.film=function*(n,fades){const was=S.full;if(fades)yield* S.fadeTo(new Uint8Array(768),72);S.black();S.full=nothing;
    const m=S.host.film&&S.host.film(n);let snd=0;const L=(R.filmSounds||[]).filter(q=>q.film===n);if(m){flush();let last=-1;for(;;){const f=m.frame();if(f&&f.n!==last){last=f.n;const x=640-f.w>>1,y=480-f.h>>1;P.whole();stamp(P,f,y,x);S.screenPal.set(f.pal);
          for(const q of L)if(last>=q.from&&last<q.to){const h=S.host;if(q.once){if(q.done!==m){q.done=m;if(snd&&h.stop)h.stop(snd);snd=q.ids[0];if(h.play)h.play(snd,127,64);}}else if(!snd||!(h.playing&&h.playing(snd))){snd=q.ids[S.random(q.ids.length)];if(h.play)h.play(snd,127,64);}}}
        if(f&&f.last)break;if(S.input.typed.length||m.failed)break;yield;}
      if(m.stop)m.stop();const end=L.find(q=>q.hold);if(end)yield* S.pause(end.hold);flush();}
    if(fades){yield* S.fadeTo(new Uint8Array(768),72);S.black();}S.full=was;S.redraw();S.clock=S.now;};
  /* one of the game's full pictures, with its own colours */
  S.background=n=>{const g=F.pbm(S.libs.SYSFILE[n]);return g;};
  /* "Loading" or "Saving" in the middle of the window */
  S.message=(Q,n)=>{const L=F.hlib(S.libs.SYSFILE[15]),V=S.view;for(const k of [0,n]){const p=F.picture(L[k]);viewClip(Q);Q.blit(p,Math.trunc((V.h-p.h)/2)+V.y+p.hy*0,Math.trunc((V.w-p.w)/2)+V.x,{});}Q.whole();};

  /* ---- lists of buttons: {y, x, items:[{y,x,h,w,kind,flags,pic,group}], hook}: kind 0 button, 1 on-off, 2 one of a group; flags 1 on, 2 closes, 4 shut, 8 repeats ---- */
  S.menuHit=m=>{const q=S.input,x=q.x-m.x,y=q.y-m.y;return m.items.findIndex(i=>i.kind!==3&&x>=i.x&&x<i.x+i.w&&y>=i.y&&y<i.y+i.h);};
  S.chosen=(m,g)=>m.items.findIndex(i=>i.kind===2&&i.group===g&&i.flags&1);S.choose=(m,g,n)=>m.items.forEach((i,k)=>{if(i.kind===2&&i.group===g)i.flags=i.flags&~1|(k===n?1:0);});
  S.menu=function*(m){down=true;let rep=0,on=-1;for(;;){S.menuNow=m;S.menuAt=S.clock+1;/* what can be pressed, for a page that leads a controller from one to the next */yield;const q={hover:S.menuHit(m),key:S.typedKey(),hit:-1};if(clicked()){q.hit=on=q.hover;rep=S.clock+20;}else if(held()&&on>=0&&on===q.hover&&m.items[on].flags&8&&S.clock>=rep){q.hit=on;rep=S.clock+10;}if(!held())on=-1;
      if(m.hook)m.hook(q);m.hover=q.hover>=0&&!(m.items[q.hover].flags&4)?q.hover:-1;if(q.leave!=null)return q.leave;if(q.hit>=0){const i=m.items[q.hit];if(i.flags&4)continue;click();if(i.kind===1)i.flags^=1;else if(i.kind===2)S.choose(m,i.group,q.hit);if(i.flags&2)return q.hit;}}};
  const drawItem=(Q,m,i,n)=>S.uiPic(Q,10,m.x+i.x,m.y+i.y,i.pic,0,n);

  /* ---- options ---- */
  const OPT=[[122,51,29,22,1,0,23],[123,277,29,22,1,0,23],[125,91,17,16,0,10,25],[125,216,17,16,0,10,26],[127,107,13,109,0,2,24],[125,315,17,16,0,10,25],[125,440,17,16,0,10,26],[127,331,13,109,0,2,24],[193,108,26,62,2,0,22],[226,108,26,62,2,0,22],[259,109,26,62,2,0,22],[296,362,26,81,0,2,27]];
  S.options=function*(){const set=S.host.settings||(S.host.settings={sound:1,music:1,soundVol:127,musicVol:127,control:1}),m={y:30,x:66,items:OPT.map(q=>({y:q[0],x:q[1],h:q[2],w:q[3],kind:q[4],flags:q[5],pic:q[6],group:0}))},I=m.items,level=v=>Math.min(10,Math.ceil(v/13)),was=JSON.stringify(set);
    I[0].flags|=set.sound?1:0;I[1].flags|=set.music?1:0;for(const i of [2,3,5,6,4,7])I[i].flags|=2;S.choose(m,0,{3:8,1:9,2:10}[set.control]||-1);let lv=[level(set.soundVol),level(set.musicVol)];
    const undo=lay(Q=>{viewClip(Q);S.uiPic(Q,10,66,30,21,0,0);I.forEach((i,k)=>{if(k===4||k===7){const x=m.x+i.x,e=x+lv[k===4?0:1]*11;Q.setClip(m.y+i.y,x,m.y+i.y+i.h,e);drawItem(Q,m,i,0);Q.setClip(m.y+i.y,e,m.y+i.y+i.h,x+i.w);drawItem(Q,m,i,1);viewClip(Q);}else drawItem(Q,m,i,i.kind?i.flags&1:m.hover===k?1:0);});Q.whole();});
    const put=()=>{set.sound=I[0].flags&1;set.music=I[1].flags&1;const c=S.chosen(m,0);set.control=c<0?0:[3,1,2][c-8];S.control=set.control;set.soundVol=Math.min(127,lv[0]*13);set.musicVol=Math.min(127,lv[1]*13);if(S.host.apply)S.host.apply(set);};
    m.hook=q=>{if(extra()&&(q.key===27||q.key===13))q.leave=11;const now=JSON.stringify([I[0].flags&1,I[1].flags&1,S.chosen(m,0)]);if(m.last&&m.last!==now)put();m.last=now;};
    for(;;){const k=yield* S.menu(m);if(k===2)lv[0]=Math.max(0,lv[0]-1);else if(k===3)lv[0]=Math.min(10,lv[0]+1);else if(k===5)lv[1]=Math.max(0,lv[1]-1);else if(k===6)lv[1]=Math.min(10,lv[1]+1);else if(k===4||k===7){const x=m.x+I[k].x;lv[k===4?0:1]=Math.max(0,Math.min(10,Math.ceil((S.input.x-x)/11)));}put();if(k===11)break;}
    if(JSON.stringify(set)!==was&&S.host.keep)S.host.keep(set);undo();};

  /* ---- saved games ---- */
  const rowsOf=()=>Array.from({length:10},(_,i)=>[24+20*i,184,16,175,2,2,11]);
  function listMenu(L){const m={y:72,x:118,page:0,edit:-1,text:'',blink:0,thumb:null,names:[],items:[[165,47,26,81,0,2,1],[198,47,26,81,0,2,5],[41,365,12,23,0,10,7],[214,364,12,23,0,10,9],...rowsOf()].map(q=>({y:q[0],x:q[1],h:q[2],w:q[3],kind:q[4],flags:q[5],pic:q[6],group:0}))};
    m.read=()=>{const a=S.host.saves?S.host.saves.names():[];m.names=a.slice(m.page,m.page+10);while(m.names.length<10)m.names.push('');};
    m.paint=Q=>{const pic=(n,y,x)=>Q.blit(F.picture(L[n]),y,x,{});Q.whole();pic(0,m.y,m.x);m.items.forEach((i,k)=>{const y=m.y+i.y,x=m.x+i.x;if(k<4){pic(i.pic+(m.hover===k?1:0),y,x);return;}pic(i.pic+(i.flags&1),y,x);const e=k-4===m.edit,t=e?m.text:m.names[k-4];label(Q,y+10,x+4,t,108,0);if(e&&!((S.clock-m.blink)/25&1)){const c=x+small().width(t)+5;Q.fill(y,c,y+14,c+1,0);}});
      if(m.thumb)for(let j=0;j<90;j++)Q.px.set(m.thumb.subarray(j*130,j*130+130),(96+j)*640+142);};
    m.look=n=>{m.thumb=null;const t=n&&m.names[n-m.page]&&S.host.saves&&S.host.saves.thumb?S.host.saves.thumb(n):n===0&&m.names[0]&&S.host.saves&&S.host.saves.thumb?S.host.saves.thumb(0):null;if(!t||!t.px||t.px.length!==11700||!t.pal)return;const near=D.tables(S.screenPal).near,map=new Uint8Array(256);for(let i=0;i<256;i++)map[i]=near(t.pal[i*3],t.pal[i*3+1],t.pal[i*3+2]);m.thumb=t.px.map(c=>map[c]);};
    return m;}
  const turnPage=(m,k,after)=>{const s=S.chosen(m,0);if(k===2){if(s===4&&m.page>0){m.page=Math.max(0,m.page-9);m.read();}S.choose(m,0,4);after(0);}else{if(s===13&&m.page<20){m.page=Math.min(20,m.page+9);m.read();}S.choose(m,0,13);after(9);}};
  /* the list to load from: the number of the game chosen, or -1 */
  S.loadList=function*(inGame){const m=listMenu(F.hlib(S.libs.SYSFILE[10]));m.read();const undo=inGame?lay(m.paint):null,was=S.full;if(!inGame){S.black();S.full=Q=>{Q.whole();Q.fill(0,0,480,640,0);m.paint(Q);};yield* S.fadeTo(S.titlePal||S.screenPal,144);}
    m.hook=q=>{const s=S.chosen(m,0);m.items[0].flags=m.items[0].flags&~4|(s>=0&&m.names[s-4]?0:4);if(extra()&&q.key===27)q.leave=1;if(extra()&&q.key===13&&!(m.items[0].flags&4))q.leave=0;};let r=-1;
    for(;;){const k=yield* S.menu(m);if(k===1)break;if(k===0){const s=S.chosen(m,0);if(s>=4&&m.names[s-4]){r=m.page+s-4;break;}}else if(k===2||k===3)turnPage(m,k,i=>m.look(m.page+i));else m.look(m.page+k-4);}
    if(undo)undo();S.full=was;return r;};
  /* every fourth dot of the window, with its colours, to know a saved game by */
  S.thumb=()=>{const V=S.view,px=new Uint8Array(11700);if(!S.still)S.paintWorld(P);for(let y=0;y<90;y++)for(let x=0;x<130;x++)px[y*130+x]=P.px[(V.y+y*4)*640+V.x+x*4];return {px,pal:(S.world?S.world.palette:S.screenPal).slice()};};
  S.saveList=function*(shot){const m=listMenu(F.hlib(S.libs.SYSFILE[10]));m.items[0].pic=3;m.read();const map=shot&&shot.px;m.thumb=map||null;const undo=lay(m.paint),begin=i=>{m.edit=i;m.text=m.names[i]||'';m.blink=S.clock;};let r=null;
    m.hook=q=>{if(m.edit>=0){let c=q.key;if(c>=32&&c<=122&&m.text.length<31){m.text+=String.fromCharCode(c);if(small().width(m.text)>=167)m.text=m.text.slice(0,-1);m.blink=S.clock;}else if(c===8){m.text=m.text.slice(0,-1);m.blink=S.clock;}else if(c===13&&m.text)q.leave=0;}if(extra()&&q.key===27)q.leave=1;m.items[0].flags=m.items[0].flags&~4|(m.edit>=0&&m.text.length?0:4);};
    S.typing=()=>m.edit>=0?m.text:null;/* what is being written now, for a page that has to bring the letters itself */
    for(;;){const k=yield* S.menu(m);if(k===1)break;if(k===0){const s=S.chosen(m,0);if(s>=4&&m.text){r={slot:m.page+s-4,name:m.text};break;}}else if(k===2||k===3)turnPage(m,k,begin);else begin(k-4);}
    S.typing=null;undo();return r;};

  /* ---- the menu behind the round button: five mounds ---- */
  const MOUND=[[282,246,352,332,12],[180,446,265,529,14],[125,383,207,455,15],[153,222,241,310,16],[243,387,312,460,17]];
  S.sure=function*(){const m={y:170,x:199,items:[{y:77,x:35,h:26,w:63,kind:0,flags:2,pic:29},{y:77,x:129,h:26,w:81,kind:0,flags:2,pic:30}]},undo=lay(Q=>{Q.whole();S.uiPic(Q,10,199,170,28,0,0);m.items.forEach((i,k)=>drawItem(Q,m,i,m.hover===k?1:0));});
    m.hook=q=>{if(!extra())return;const k=upper(q.key);if(k===27||k===78)q.leave=1;if(k===89||k===13)q.leave=0;};const r=yield* S.menu(m);undo();return r===0;};
  /* a button of the foot opens, and holds its last picture */
  const openButton=function*(x,y,row){const o={n:1},undo=lay(Q=>{Q.setClip(y,x,y+66,x+67);S.uiPic(Q,10,x,y,row,0,o.n);Q.whole();});const a=S.anims[10][row],r=a.rows[0]?a.rows[0].pics:[a.pic];const step=()=>{if(o.n<r.length-1&&!(r[o.n]&0x4000)){o.n++;return true;}return false;};return {step,undo};};
  const gameMenu=function*(){flush();S.pointer=1;const key=yield* openButton(534,403,2);do{yield* S.pause(6);}while(key.step());
    const at=MOUND.map(()=>({next:S.clock+S.random(288),on:false,n:0}));let lit=-1,bare=false;const fresh=()=>{bare=false;for(const a of at){a.n=0;a.on=false;a.next=S.clock+S.random(288);}};const shape=k=>{const a=S.anims[10][MOUND[k][4]];return S.picture(10,(a.rows[0]?a.rows[0].pics[0]:a.pic)&0x3fff);};
    const undo=lay(Q=>{if(bare)return;viewClip(Q);S.uiPic(Q,10,60,30,18,0,0);MOUND.forEach((q,k)=>{const a=S.anims[10][q[4]],v=(a.rows[0]?a.rows[0].pics[at[k].n]||a.rows[0].pics[0]:a.pic)&0x3fff;Q.blit(S.picture(10,v),q[0],q[1],k===lit?{}:{mode:1,remap:S.R.unseen});});Q.whole();});
    const hot=()=>{const x=S.input.x,y=S.input.y;for(let k=0;k<5;k++){const q=MOUND[k];if(x<q[1]||x>=q[3]||y<q[0]||y>=q[2])continue;const p=shape(k),i=x-q[1],j=y-q[0];if(j<p.h&&i<p.stride&&p.px[j*p.stride+i]!==255)return k;}return over([141,405,203,467],0,0)?5:over([46,403,113,469],0,0)?6:over([534,403,601,469],0,0)?7:-1;};
    let out=0,done=false;while(!done){S.menuOpen=!bare;yield;const h=hot();lit=h<5?h:-1;at.forEach(a=>{if(S.clock<=a.next)return;if(a.on){if(++a.n>=4){a.n=0;a.on=false;a.next=S.clock+360+S.random(288);}else a.next=S.clock+10;}else{a.on=true;a.next=0;}});
      let c=clicked()?h:-1;const k=upper(S.typedKey());if(c<0){if(k===65)c=6;else if(k===83)c=5;else if(k===27)break;}if(c<0)continue;click();S.menuOpen=false;
      if(c===0)yield* S.options();else if(c===1){bare=true;const shot=S.shotNow||null,q=yield* S.saveList(shot);if(q){const m=lay(Q=>S.message(Q,2));yield* S.pause(4);let ok=true;try{const r=S.host.saves.write(q.slot,{name:q.name,thumb:shot,data:S.saveGame()});if(r===false)ok=false;}catch(e){ok=false;S.warn('The game could not be saved: '+(e.message||e));}m();if(!ok&&S.host.tell)S.host.tell('The game could not be saved. '+(S.host.saves.why||''));done=true;}}
      else if(c===2){bare=true;const n=yield* S.loadList(true);if(n>=0){const m=lay(Q=>S.message(Q,1));yield* S.pause(4);let d=null;try{d=S.host.saves.read(n);}catch(e){S.warn(e.message);}m();if(d){S.over=7;S.wanted=d;done=true;}else if(S.host.tell)S.host.tell('That saved game could not be read.');}}
      else if(c===3)done=true;else if(c===4){if(yield* S.sure()){S.over=1;done=true;}}else if(c===5){out=3;done=true;}else if(c===6){out=2;done=true;}else done=true;if(bare&&!done)fresh();flush();}
    S.menuOpen=false;undo();key.undo();return out;};

  /* ---- backpack and spell book: a drawer that slides up over the foot of the window ---- */
  const owned=spells=>{const l=[];for(const e of S.R.items){if(spells?e.id>-5100||e.id<-5200:e.id<=-5100)continue;const c=S.carried(8,e.id);if(c&&!has(c.i,46,1))l.push({i:c.i,e});}return l;};S.owned=owned;
  const cost=(e,i)=>{const s=S.R.spells.find(q=>q.id===e.id);return s?s.cost+s.costLevel*(Math.max(0,Math.min(9,w(i,118)))+1):0;};
  function drawer(spells){const d={list:owned(spells),row:0,up:0,shift:0,arrow:0,part:null};d.rows=spells?Math.max(1,Math.ceil(d.list.length/2)):Math.floor(d.list.length/6)+1;d.shown=Math.min(3,d.rows);d.high=d.shown*57+(spells?52:76);d.top=()=>BASE-d.up;
    const icon=q=>{const v=S.look(q.i,0);return S.picture(v[0],(S.anims[v[0]][v[1]].rows[0]?S.anims[v[0]][v[1]].rows[0].pics[0]:S.anims[v[0]][v[1]].pic)&0x3fff);};d.icon=icon;
    const mono=(Q,p,y,x)=>Q.blit(p,y,x,{mode:15,shade:dark(0)});
    const ui=(n)=>{const a=S.anims[10][20];const r=a.rows[0].pics;return S.picture(10,r[n]&0x3fff);};
    d.paint=Q=>{const Y=Math.round(d.top());Q.setClip(Y,86,BASE,560);S.uiPic(Q,10,86,Y,19,0,0);if(d.rows>3)S.uiPic(Q,10,528,Y+13,19,0,d.arrow===998?5:4);const y0=Y+31;
      for(let r=0;r<d.shown;r++)S.uiPic(Q,10,86,y0+57*r,19,0,1);const foot=y0+57*d.shown;S.uiPic(Q,10,86,foot,19,0,spells?2:3);if(d.rows>3)S.uiPic(Q,10,530,foot+4,19,0,d.arrow===999?7:6);
      const k=Q.clip;Q.setClip(Math.max(k[0],y0),86,Math.min(BASE,foot),560);const f=small();
      const n=spells?2:6,first=d.row*n-(d.shift<0?n:0),last=(d.row+d.shown)*n+(d.shift>0?n:0);for(let c=Math.max(0,first);c<Math.min(d.list.length,last);c++){const q=d.list[c],col=c%n,y=y0+57*(Math.floor(c/n)-d.row)+1-d.shift;
        if(!spells){const x=141+60*col,p=icon(q);mono(Q,p,y+27,x+27);Q.blit(p,y+25,x+25,{});const m=w(q.i,O.COUNT);if(m>1)label(Q,y+f.line,x,String(m));}
        else{const x=141+182*col,p=icon(q),L=Math.max(0,Math.min(9,w(q.i,118))),h=d.part&&d.part[0]===c?d.part[1]:-1;mono(Q,p,y+2,x+2);Q.blit(p,y,x,{});mono(Q,ui(0),y+14,x+72);mono(Q,ui(2),y+12,x+56);mono(Q,ui(4),y+12,x+160);Q.blit(ui(h===1?3:2),y+7,x+56,{});Q.blit(ui(h===2?5:4),y+7,x+160,{});
          const K=Q.clip,e=x+81+9*L;Q.setClip(K[0],K[1],K[2],Math.min(K[3],e));Q.blit(ui(0),y+9,x+72,{});Q.setClip(K[0],Math.max(K[1],e),K[2],K[3]);Q.blit(ui(1),y+9,x+72,{});Q.setClip(...K);label(Q,y+40,x+56,q.e.name);const t=String(cost(q.e,q.i));label(Q,y+40,x+162+(Math.max(0,14-f.width(t))>>1),t);}}
      if(!spells&&d.name){Q.setClip(Y,86,BASE,560);Q.fill(363,144,375,516,121);label(Q,373,144,d.name);}if(d.drag!=null&&d.drag>=0&&(d.moved=d.moved||S.input.x!==d.mx||S.input.y!==d.my)){Q.whole();const p=icon(d.list[d.drag]);Q.blit(p,S.input.y+d.dy,S.input.x+d.dx,{});}Q.whole();};
    d.slide=function*(open,key){let v=4,n=0;for(;;){const more=open?d.up<d.high:d.up>0;if(more){d.up=open?Math.min(d.high,d.up+v):Math.max(0,d.up-v);v+=1.5;}let k=false;if(open&&(n++&1))k=key.step();else k=open&&n<14;if(!more&&!k)break;yield* S.pause(4);}};
    d.scroll=function*(by){if(by<0?d.row<=0:d.row+3>=d.rows)return;for(let s=0;s<57;s+=6){d.shift=by*s;yield;}d.shift=0;d.row+=by;};
    d.hit=()=>{const x=S.input.x,y=S.input.y,Y=d.top();if(d.rows>3){if(x>=528&&x<545&&y>=Y+13&&y<Y+29)return 998;if(x>=532&&x<549&&y>=(spells?373:349)&&y<(spells?389:365))return 999;}const n=spells?2:6,W=spells?182:60,wide=spells?170:50;for(let c=d.row*n;c<Math.min(d.list.length,(d.row+d.shown)*n);c++){const x0=141+W*(c%n),y0=Y+31+57*(Math.floor(c/n)-d.row);if(x>=x0&&x<x0+wide&&y>=y0&&y<y0+50)return c;}return -1;};
    return d;}
  const foot=()=>over([534,403,601,469],0,0)?1:over([46,403,113,469],0,0)?2:over([141,405,203,467],0,0)?3:0;
  const backpack=function*(){flush();S.pointer=1;const key=yield* openButton(46,403,0),d=drawer(false),undo=lay(d.paint);yield* d.slide(true,key);flush();let out=0,pick=null;
    for(;;){yield;if(S.typedKey()===27)break;const h=d.hit();d.arrow=h;d.name=h>=0&&h<998?d.list[h].e.name:'';if(!clicked())continue;click();const f=foot();if(f===2)break;if(f){out=f;break;}if(h===998)yield* d.scroll(-1);else if(h===999)yield* d.scroll(1);else if(h>=0){pick=d.list[h].i;break;}}
    d.name='';yield* d.slide(false,key);undo();key.undo();if(pick!=null&&S.used(pick)){S.vars.GN[14]=11;yield* S.fire(pick,4);}return out;};
  const spellBook=function*(){flush();S.pointer=1;const hit=S.carried(8,-5106),blow=hit?hit.i:NONE;if(blow!==NONE)S.detach(blow);const key=yield* openButton(139,404,1),d=drawer(true),undo=lay(d.paint);yield* d.slide(true,key);flush();let out=0;
    for(;;){yield;if(S.typedKey()===27)break;const h=d.hit();let part=-1;d.arrow=h;if(h>=0&&h<998){const x=S.input.x-(141+182*(h%2)),y=S.input.y-(d.top()+31+57*((h>>1)-d.row));part=x<50?0:y>=12&&y<29&&x>=56?x<72?1:x>160?2:3:-1;}d.part=part>0?[h,part]:null;if(!clicked())continue;click();const f=foot();if(f===3)break;if(f){out=f;break;}
      if(h===998)yield* d.scroll(-1);else if(h===999)yield* d.scroll(1);else if(part>0){const i=d.list[h].i,l=w(i,118),to=part===1?Math.max(0,l-1):part===2?Math.min(9,l+1):Math.min(9,Math.floor((S.input.x-(141+182*(h%2)+72))/9));yield* letGo();sw(i,118,to);S.quickSlots();}
      else if(part===0){d.drag=h;d.moved=false;d.mx=S.input.x;d.my=S.input.y;d.dx=141+182*(h%2)-S.input.x;d.dy=d.top()+31+57*((h>>1)-d.row)-S.input.y;yield* letGo();const x=S.input.x,y=S.input.y,k=x>=222&&x<274&&y>=418&&y<470?0:x>=279&&x<331&&y>=418&&y<470?1:x>=336&&x<388&&y>=419&&y<471?2:-1;d.drag=null;if(k>=0){const i=d.list[h].i,old=[];for(let j=w(8,O.BAG1),n=0;j!==NONE&&S.used(j)&&n<200;j=w(j,O.NEXT),n++)if(j!==i&&w(j,4)===k+1)old.push(j);for(const j of [i,...old])S.detach(j);for(const j of old)S.putInto(j,8,2);sw(i,4,k+1);S.putInto(i,8,1);S.quickSlots();}}}
    yield* d.slide(false,key);undo();key.undo();if(blow!==NONE)S.putInto(blow,8,2);S.quickSlots();return out;};
  /* which: 1 the menu, 2 the backpack, 3 the spell book; returns what is opened next, or 0 */
  S.panel=function*(which){const shot=which===1?S.thumb():null;S.shotNow=shot;S.redraw();const r=yield* (which===1?gameMenu():which===2?backpack():spellBook());S.redraw();return r;};
  Object.assign(S,{lay,shadeBox,label,small,big,drawItem});}

const api={add,wrap,takeLine};
if(node)module.exports=api;else root.EntoPanels=api;
})(typeof window!=='undefined'?window:globalThis);
