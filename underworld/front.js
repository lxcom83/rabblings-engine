/* Ultima Underworld front end, drawn as the original draws it: the opening screens, the title film, the main menu
   and character creation, all from the player's own game files, on a 320x200 screen. Our own code.
   The screen is a plain pixel buffer (so tests can draw it without a browser); the page shows it on a canvas. */
(function(root){
'use strict';
const Cuts=typeof require!=='undefined'?require('./cuts.js'):root.UWCuts;

/* ---------- a 320x200 screen with one palette ---------- */
class Screen{
  constructor(){this.px=new Uint8Array(64000);this.pal=new Uint8Array(768);this.fade=1;}
  clear(c){this.px.fill(c||0);}
  bitmap(b){if(b)this.px.set(b.px.subarray(0,64000));}
  blit(p,x,y,solid){if(!p)return;for(let j=0;j<p.h;j++){const Y=y+j;if(Y<0||Y>=200)continue;for(let i=0;i<p.w;i++){const v=p.px[j*p.w+i],X=x+i;if((v||solid)&&X>=0&&X<320)this.px[Y*320+X]=v;}}}
  copy(from,x,y,w,h){for(let j=0;j<h;j++)for(let i=0;i<w;i++){const o=(y+j)*320+x+i;this.px[o]=from[o];}}
  text(F,s,x,y,col,align){if(!F)return;s=String(s);const w=F.width(s);if(align==='c')x=Math.round(x-w/2);else if(align==='r')x=x-w;F.draw(this.px,320,200,s,x,y,col);return w;}
  rgba(out){const p=this.pal,k=Math.max(0,Math.min(1,this.fade));for(let i=0;i<64000;i++){const v=this.px[i]*3;out[i*4]=p[v]*k;out[i*4+1]=p[v+1]*k;out[i*4+2]=p[v+2]*k;out[i*4+3]=255;}return out;}
}

/* where things sit on the original's screens (measured against the original running in DOSBox) */
const LAYOUT={
  menu:{items:[[98,81],[81,104],[72,128],[85,153]],cycle:[64,127,83]},   /* the first game's gold shimmer: palette 64 to 127 turns a step every 83 ms */
  menu2:{cycle:null},
  chargen:{
    text:73,                                  /* palette 3 colour of the writing */
    name:[79,10],sex:[17,21],cls:[143,21],    /* header: name in the middle, sex at the left, class at the right */
    stats:{label:93,value:138,y:[49,67,85,103]},
    skills:{label:30,value:106,y:[132,143,154,165],max:5},
    body:[43,47],                             /* centre-top of the body picture in its box */
    panel:{x:240,mid:103,step:20,promptGap:17,promptX:-4},
    heads:{x:222,y:[4,43,82,121,160]},
    nameField:[165,92],pal:3},
  chargen2:{text:196,pal:0,body:[47,47],focusFirst:true}};   /* the second game changes only these */

/* ---------- the front end of one game ---------- */
class Front{
  /* io: {show(screen), wait(ms), input() -> next event {type:'click',x,y}|{type:'key',key}|{type:'move',x,y}, skip() -> bool, voice(n), stopVoice(), music(name) } */
  constructor(G,R,io){this.G=G;this.R=R;this.io=io;this.uw2=G.uw2;this.S=new Screen();this.font={};this.pics={};}
  F(name){if(!(name in this.font)){const f=this.G.files.get('DATA/'+name+'.SYS');this.font[name]=f?Cuts.readFont(f):null;}return this.font[name];}
  pal(n){const p=this.G.pals[n]||this.G.pals[0];this.S.pal=p;}
  show(){this.io.show(this.S);}
  async fade(to,ms){const from=this.S.fade,n=Math.max(1,Math.round(ms/30));for(let i=1;i<=n;i++){this.S.fade=from+(to-from)*i/n;this.show();await this.io.wait(30);}}
  async hold(ms){const t=Date.now();while(Date.now()-t<ms){if(this.io.skip())return true;await this.io.wait(30);}return false;}

  /* the opening: the publisher and maker screens, then the title film */
  async boot(){const G=this.G,S=this.S,shots=this.uw2?[[6,5],[7,5]]:[['PRES1',5],['PRES2',5]];
    for(const [b,p] of shots){const bm=G.bitmap(b);if(!bm)continue;this.pal(p);S.bitmap(bm);S.fade=0;await this.fade(1,400);if(await this.hold(1800))break;await this.fade(0,400);}
    S.clear();S.fade=1;this.show();const t=(this.R.films||{}).title;if(t!=null)await this.film(t,true);}

  /* a film, on this screen */
  async film(n,quiet){if(typeof n==='string')n=parseInt(n,8);const io=this.io,S=this.S;const f=new Cuts.Film(this.G,n,{canvas:null,font:this.F('FONTBIG'),text:(b,i)=>this.G.text.get(b,i),
      voice:k=>quiet||k>=999?io.wait(200).then(()=>0):io.voice(k),stopVoice:()=>io.stopVoice&&io.stopVoice(),klang:()=>io.sfx&&io.sfx('klang'),wait:ms=>io.wait(ms),skip:()=>io.skip(),trace:io.trace,speech:()=>!quiet&&(!io.speech||io.speech()),words:k=>quiet||k>=999||!io.words||io.words(k)});
    f.draw=function(){S.pal=this.pal||S.pal;S.px.set(this.pixels());
      /* words at the foot: rows F.h + 1 apart ending 4 above the foot; in the second game F.h apart ending 2 above (measured on DOSBox) */
      if(this.text.length&&this.env.font){const F=this.env.font,u2=this.uw2,lh=F.h+(u2?0:1);let y=200-(u2?2:4)-this.text.length*lh;for(const l of this.text){if(u2)S.text(F,l,(320-F.width(l))>>1,y,this.col);else S.text(F,l,160,y,this.col,'c');y+=lh;}}
      S.fade=this.fade;io.show(S);};
    /* with no voice, a line stays as long as it takes to read */
    /* a spoken line lasts as long as its recording; a line with no recording (999) is timed by the script's own frames */
    const v=f.env.voice;f.env.voice=k=>k>=999?Promise.resolve():v(k);
    await f.run();S.fade=1;}

  /* the first game's end, after the ending film (seen on DOSBox, from a save a square short of the last trigger on level 9):
     WIN1.BYT, "Congratulations", until a key or click; then WIN2.BYT, the same scroll empty, with what the player did, until a
     key or click; then the main menu (no credits). Both in palette 7, the words in FONTCHAR colour 92; every place below measured
     word by word against the original's screen: four lines centred on x 160 from y 19, 10 apart; the six values in two columns
     (labels at x 80 and 190, numbers from x 125 and 235, rows from 59); the twenty skills three to a row (labels at 50, 124, 198,
     numbers ending at 120, 194, 268, rows from 89) */
  /* the second game's end is the same, seen on DOSBox from a save beside Nystul with story clock 1 at 16, quest 64 set and the
     horn in the pack: after his last words the ending film (002), then BYT.ARK 8 ("Congratulations") and 9 (the empty scroll)
     in palette 0, the words in colour 82, three lines from y 28 ("A level 1 Fighter freed Castle British", "after 0 days
     imprisoned within the Jewel.", strings 202-205 of block 1); the values and skills sit exactly where the first game's do;
     then the credits film and the main menu (page.js) */
  async won(P){const G=this.G,S=this.S,F=this.F('FONTCHAR'),T=i=>G.text.get(2,i)||'',t1=i=>G.text.get(1,i)||'',R=this.R,u2=this.uw2,a=u2?G.bitmap(8):G.bitmap('WIN1'),b=u2?G.bitmap(9):G.bitmap('WIN2');if(!a||!b)return;
    const key=async()=>{for(;;){const e=await this.io.input(0);if(e&&(e.type==='click'||e.type==='key'))return;}};
    this.pal(u2?0:7);S.bitmap(a);S.fade=0;await this.fade(1,300);await key();
    S.bitmap(b);const ink=u2?82:92,ci=Math.max(0,R.classes.findIndex(c=>c.id===P.cls)),days=Math.floor(P.time/1440);
    const lines=u2?[P.name,t1(202)+P.level+' '+T(23+ci)+' '+t1(203),t1(204)+days+t1(205)]:[P.name,t1(187)+P.level+' '+T(23+ci),t1(188),t1(189)+days+t1(190)];
    const top=u2?-1:0;   /* the second game's screen sits a row higher throughout, and its second line 2 pixels right of centre (measured) */
    lines.forEach((l,i)=>S.text(F,l,160+(u2&&i===1?2:0),(u2?28:19)+i*10,ink,'c'));
    [[T(17),P.str],[T(20),P.maxhp],[T(18),P.dex],[T(21),P.maxmana],[T(19),P.int],[T(22),P.exp|0]].forEach(([l,v],i)=>{const x=i&1?190:80,y=59+top+(i>>1)*10;S.text(F,l,x,y,ink);S.text(F,String(v),x+45,y,ink);});
    R.skills.forEach((k,i)=>{const c=i%3,y=89+top+Math.floor(i/3)*10;S.text(F,T(31+i),50+c*74,y,ink);S.text(F,String(P.skills[k.id]|0),120+c*74,y,ink,'r');});
    this.show();await key();S.fade=1;}

  /* the main menu: returns 'intro', 'create', 'credits' or 'journey' */
  async menu(){const G=this.G,S=this.S,L=LAYOUT.menu.items,btn=G.gr('OPBTN');const bg=this.uw2?G.bitmap(5):G.bitmap('OPSCR');
    const M=Object.assign({},LAYOUT.menu,this.uw2?LAYOUT.menu2:{}),base=this.G.pals[this.uw2?0:2],cyc=M.cycle;let turn=0,t0=Date.now();
    let hot=-1;const draw=()=>{if(cyc){const [a,z,ms]=cyc,n=z-a+1,pal=new Uint8Array(base);turn=Math.floor((Date.now()-t0)/ms)%n;for(let i=0;i<n;i++){const from=a+((i-turn)%n+n)%n;pal.set(base.subarray(from*3,from*3+3),(a+i)*3);}S.pal=pal;}else S.pal=base;S.bitmap(bg);L.forEach(([x,y],i)=>S.blit(btn[i*2+(i===hot?1:0)],x,y));this.show();};
    const at=(x,y)=>L.findIndex(([bx,by],i)=>{const p=btn[i*2];return p&&x>=bx&&x<bx+p.w&&y>=by&&y<by+p.h;});
    S.fade=0;draw();await this.fade(1,300);
    for(;;){const e=await this.io.input(cyc?cyc[2]:0);if(!e){draw();continue;}if(e.type==='move'){const h=at(e.x,e.y);if(h!==hot){hot=h;draw();}}
      else if(e.type==='click'){const h=at(e.x,e.y);if(h>=0){hot=h;draw();await this.io.wait(120);return ['intro','create','credits','journey'][h];}}
      else if(e.type==='key'){if(e.key==='ArrowDown'){hot=(hot+1)%4;draw();}else if(e.key==='ArrowUp'){hot=(hot+3)%4;draw();}else if(e.key==='Enter'&&hot>=0)return ['intro','create','credits','journey'][hot];else if(e.key==='Escape')return null;}}}

  /* Journey Onward: the saved games, one a line, on the menu's picture; returns the one picked or -1 */
  async journey(names){const G=this.G,S=this.S,F=this.F('FONTBIG'),bg=this.uw2?G.bitmap(5):G.bitmap('OPSCR'),pal=G.pals[this.uw2?0:2];
    const near=(r,g,b)=>{let best=1,d=1e9;for(let i=1;i<256;i++){const e=(pal[i*3]-r)**2+(pal[i*3+1]-g)**2+(pal[i*3+2]-b)**2;if(e<d){d=e;best=i;}}return best;},red=near(200,24,24),gold=near(250,210,80);
    const lh=F.h+4,top=Math.round(112-names.length*lh/2);let hot=-1;
    const draw=()=>{S.pal=pal;S.bitmap(bg);names.forEach((n,i)=>S.text(F,n,160,top+i*lh,i===hot?gold:red,'c'));this.show();};
    const at=(x,y)=>{const i=Math.floor((y-top)/lh);return i>=0&&i<names.length?i:-1;};draw();
    for(;;){const e=await this.io.input();if(e.type==='move'){const h=at(e.x,e.y);if(h!==hot){hot=h;draw();}}else if(e.type==='click'){const h=at(e.x,e.y);if(h>=0)return h;}else if(e.type==='key'&&e.key==='Escape')return -1;}}

  /* character creation, step by step as the original asks; returns the choices for Game.newPlayer, or null */
  async create(game){const G=this.G,S=this.S,R=this.R,C=Object.assign({},LAYOUT.chargen,this.uw2?LAYOUT.chargen2:{}),F=this.F('FONTCHAR'),btn=G.gr('CHRBTNS'),bg=this.uw2?G.bitmap(1):G.bitmap('CHARGEN');
    const o={female:false,left:false,easy:false,cls:null,face:0,name:'',skills:{},rolled:null};
    const T=i=>G.text.get(2,i);
    const skillName=id=>{const i=R.skills.findIndex(k=>k.id===id);return i>=0?T(31+i):id;};
    const clsName=id=>{const i=R.classes.findIndex(k=>k.id===id);return i>=0?T(23+i):'';};
    const base=()=>{this.pal(C.pal);S.bitmap(bg);const col=C.text;
      if(o.name)S.text(F,o.name,C.name[0],C.name[1],col,'c');
      if(o.sexSet)S.text(F,T(o.female?10:9),C.sex[0],C.sex[1],col);
      if(o.cls)S.text(F,clsName(o.cls),C.cls[0],C.cls[1],col,'r');
      const r=o.rolled;if(r){[[T(17),r.str],[T(18),r.dex],[T(19),r.int],[T(20),r.vit]].forEach(([l,v],i)=>{S.text(F,l,C.stats.label,C.stats.y[i],col);S.text(F,v,C.stats.value,C.stats.y[i],col,'r');});
        r.order.slice(0,C.skills.max+3).forEach((s,i)=>{const y=C.skills.y[0]+i*(C.skills.y[1]-C.skills.y[0]);S.text(F,skillName(s),C.skills.label,y,col);S.text(F,r.skills[s],C.skills.value,y,col,'r');});}
      if(o.faceSet){const body=btn[17+o.face+(o.female?5:0)];if(body)S.blit(body,C.body[0]-(body.w>>1),C.body[1]);}};
    /* a question with buttons on the right; returns the index picked */
    const ask=async(prompt,labels)=>{const P=C.panel,h=P.promptGap+labels.length*P.step,top=Math.round(P.mid-h/2),bw=btn[0]?btn[0].w:67,bh=btn[0]?btn[0].h:16;let hot=C.focusFirst?0:-1;
      const rects=labels.map((l,i)=>[P.x-(bw>>1)-1,top+P.promptGap+i*P.step,bw,bh]);
      const draw=()=>{base();S.text(F,prompt,P.x+(P.promptX||0),top,C.text,'c');labels.forEach((l,i)=>{const [x,y]=rects[i];S.blit(btn[0],x,y,true);if(i===hot)S.blit(btn[1],x,y);S.text(F,l,P.x-1,y+3,C.text,'c');});this.show();};
      draw();for(;;){const e=await this.io.input();const at=e.x!=null?rects.findIndex(([x,y,w,h])=>e.x>=x&&e.x<x+w&&e.y>=y&&e.y<y+h):-1;
        if(e.type==='move'&&at!==hot){hot=at;draw();}
        if(e.type==='click'&&at>=0){hot=at;draw();await this.io.wait(150);return at;}
        if(e.type==='key'&&e.key==='Escape')return -1;}};
    const pickFace=async()=>{const heads=btn.slice(7,17),H=C.heads;const rects=[];
      base();for(let i=0;i<5;i++){const p=heads[i+(o.female?5:0)];if(!p)continue;S.blit(btn[3],H.x,H.y[i],true);S.blit(p,H.x,H.y[i]);rects.push([H.x,H.y[i],p.w,p.h]);}this.show();
      for(;;){const e=await this.io.input();if(e.type==='click'){const i=rects.findIndex(([x,y,w,h])=>e.x>=x&&e.x<x+w&&e.y>=y&&e.y<y+h);if(i>=0)return i;}if(e.type==='key'&&e.key==='Escape')return -1;}};
    const askName=async()=>{let s='';const field=btn[6],[fx,fy]=C.nameField;
      const draw=()=>{base();if(field)S.blit(field,fx-(field.w>>1)+72,fy,true);S.text(F,T(7)+s,fx-(field?field.w>>1:0)+72+3,fy+3,C.text);this.show();};draw();
      /* the device's keyboard comes up for the name (io.typing), and a click or tap on the name's field finishes it, as Enter does */
      const inField=e=>field&&e.x>=fx-(field.w>>1)+72&&e.x<fx+(field.w>>1)+72&&e.y>=fy&&e.y<fy+field.h,done=v=>{this.io.typing&&this.io.typing(false);return v;};this.io.typing&&this.io.typing(true);
      for(;;){const e=await this.io.input();if(e.type==='click'){if(inField(e)&&s.trim())return done(s.trim());this.io.typing&&this.io.typing(true);continue;}if(e.type!=='key')continue;if(e.key==='Enter'&&s.trim())return done(s.trim());if(e.key==='Escape')return done(null);if(e.key==='Escape')return null;if(e.key==='Backspace')s=s.slice(0,-1);else if(e.key.length===1&&s.length<15&&F.width(s+e.key)<120)s+=e.key;draw();}};
    S.fade=0;base();await this.fade(1,250);
    for(;;){Object.assign(o,{sexSet:false,faceSet:false,cls:null,rolled:null,name:'',skills:{}});
      let k=await ask(T(1),[T(9),T(10)]);if(k<0)return null;o.female=k===1;o.sexSet=true;
      k=await ask(T(2),[T(11),T(12)]);if(k<0)return null;o.left=T(11+k)===T(this.uw2?12:11);
      k=await ask(T(3),R.classes.map(c=>clsName(c.id)));if(k<0)return null;o.cls=R.classes[k].id;o.rolled=game.roll1(o.cls,null);
      const lists=game.choices(o.cls);for(let i=0;i<lists.length;i++){k=await ask(T(4),lists[i].map(skillName));if(k<0)return null;o.skills[i]=lists[i][k];game.pickSkill(o.rolled,lists[i][k]);}
      k=await pickFace();if(k<0)return null;o.face=k;o.faceSet=true;
      k=await ask(T(6),[T(13),T(14)]);if(k<0)return null;o.easy=k===1;
      const nm=await askName();if(nm===null)return null;o.name=nm;
      k=await ask(T(8),[T(15),T(16)]);if(k<0)return null;if(k===0)return o;}}
}

const Front_={Screen,Front,LAYOUT};
if(typeof module!=='undefined'&&module.exports)module.exports=Front_;else root.UWFront=Front_;
})(typeof self!=='undefined'?self:this);
