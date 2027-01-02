/* Entomorph: the screens before and after the game: the opening, the title and its five buttons, the name and how hard it is to be, the
   credits, and the endings.
     EntoFront.add(S)          after EntoPanels
     S.start(S.program({intro:true}))     runs the whole thing until the player leaves; S.playing is true while a game is on */
(function(root){
'use strict';
const node=typeof module!=='undefined'&&module.exports,F=node?require('./formats.js'):root.EntoFormats,Draw=node?require('../render/paint8.js'):root.RabPaint8;
const BLACK=new Uint8Array(768),TITLE=16;

function add(S){const P=S.P,wait=S.waitOrKey,none=()=>{},C=()=>S.R.play.panels.credits;let back=null;S.playing=false;
  const load=function*(){yield* S.lib('SYSFILE');yield* S.lib('PIC');if(!S.anims[10])yield* S.loadShared([]);};
  const picture=(L,n)=>F.picture(L[n]),put=(Q,L,n,y,x)=>Q.blit(picture(L,n),y,x,{});
  const music=n=>{if(S.host.music)S.host.music(n);S.track=n;};
  const keep=()=>{back=P.px.slice();},from=()=>{P.whole();P.px.set(back);};

  /* ---- title ---- */
  const TB=[[322,145],[322,326],[355,145],[355,326],[387,235]];
  const title=function*(intro){S.full=none;yield* S.fadeTo(BLACK,50);if(intro){S.black();const g=S.background(21);S.stamp(P,g,0,0);if((yield* (function*(){yield* S.fadeTo(g.palette,144);return yield* wait(576);})()))intro=2;yield* S.fadeTo(BLACK,72);if(intro===1){yield* S.film(1);yield* S.fadeTo(BLACK,72);S.black();}}
    for(;;){if(intro===1){music(0);yield* S.film(0);yield* S.fadeTo(BLACK,72);}S.black();const g=S.background(8),L=F.hlib(S.libs.SYSFILE[9]);S.stamp(P,g,10,640-g.w>>1);keep();const full=S.titlePal=g.palette.slice(),dim=full.slice();dim.fill(0,75,117);music(TITLE);
      const m={y:0,x:0,items:TB.map(q=>({y:q[0],x:q[1],h:27,w:157,kind:0,flags:2,pic:0}))};const draw=()=>{from();put(P,L,0,240,70);m.items.forEach((i,k)=>put(P,L,2*k+(m.hover===k?2:1),i.y,i.x));};
      if(intro===1){S.input.typed.length=0;yield* S.fadeTo(dim,72);let k=yield* wait(144);if(!k){yield* S.fadeTo(full,144);/* the board comes up from top to bottom, its lower edge see-through in nine bands */const near=Draw.tables(full);for(let y=231;y<467&&!k;y+=2){for(let n=0;n<9;n++){const Y=y+2*n;P.setClip(Y,70,Y+2,569);P.fill(Y,70,Y+2,569,0);if(n<1){put(P,L,0,240,70);m.items.forEach((i,j)=>put(P,L,2*j+1,i.y,i.x));}else{const how={mode:63,level:n-1,tables:near};P.blit(picture(L,0),240,70,how);m.items.forEach((i,j)=>P.blit(picture(L,2*j+1),i.y,i.x,how));}}P.whole();k=S.typedKey();yield;}}S.screenPal.set(full);}
      else{draw();yield* S.fadeTo(full,72);}
      S.pointer=20;S.full=draw;m.hook=q=>{if(S.R.play.menuKeys&&q.key===27)q.leave=4;};const r=(yield* S.menu(m))+1;S.full=none;draw();yield* S.fadeTo(BLACK,72);if(r===3){intro=1;continue;}if(r===4){yield* credits();intro=0;continue;}if(r===5)music(0);return r;}};

  /* ---- name and how hard: five grubs ---- */
  S.askName=function*(){S.full=none;yield* S.fadeTo(BLACK,72);S.black();const g=S.background(16),L=F.hlib(S.libs.SYSFILE[17]);S.stamp(P,g,0,0);keep();S.titlePal=g.palette;const X=[160,216,271,326,381],LB=[[178,105],[235,106],[290,106],[346,104],[400,104]];let name='',blink=S.clock;
    const m={y:0,x:0,items:[[426,380,26,82,0,2,20],[426,552,26,82,0,2,22],...X.map((y,k)=>[y,49,50,49,2,0,4*k])].map(q=>({y:q[0],x:q[1],h:q[2],w:q[3],kind:q[4],flags:q[5],pic:q[6],group:0}))},f=S.big();S.choose(m,0,2+(S.difficulty==null?2:S.difficulty));
    const draw=()=>{from();const c=S.chosen(m,0);m.items.forEach((i,k)=>put(P,L,i.pic+(k<2?(m.hover===k?1:0):i.flags&1),i.y,i.x));LB.forEach((q,k)=>put(P,L,4*k+2+(c===k+2?1:0),q[0],q[1]));put(P,L,24,23,247);P.text(f,47,255,name,194);if(!((S.clock-blink)/25&1)){const x=247+f.width(name)+9;P.fill(31,x,47,x+1,0);}};
    m.hook=q=>{const c=q.key;if(c>=32&&c<=122&&name.length<19&&!(c===32&&!name)){name+=String.fromCharCode(c);if(f.width(name)>=152)name=name.slice(0,-1);blink=S.clock;}else if(c===8){name=name.slice(0,-1);blink=S.clock;}else if(c===13&&name)q.leave=0;else if(c===27)q.leave=1;m.items[0].flags=m.items[0].flags&~4|(name?0:4);};
    m.items[0].flags|=4;draw();S.full=draw;yield* S.fadeTo(g.palette,144);let r;S.typing=()=>name;do r=yield* S.menu(m);while(r>1);S.typing=null;S.full=none;draw();if(r===1){yield* S.fadeTo(BLACK,72);return null;}return {name,difficulty:S.chosen(m,0)-2};};

  /* ---- credits: they roll up inside a frame until Quit; space stops them ---- */
  const credits=function*(){const L=F.hlib(S.libs.SYSFILE[18]),f=S.small(),LH=f.line;let s='';for(const q of S.libs.SYSFILE[19])if(q!==10)s+=String.fromCharCode(q);
    const lines=s.split('\r').map(t=>{const o={};let side='C',set=0;t=t.replace(/^\^([^^]*)\^/,(_,k)=>{for(const q of k){if(q>='1'&&q<='3')set=+q-1;else side=q.toUpperCase();}return '';});o.t=t.replace(/[\x00-\x1f]/g,'');o.side=side;o.set=set;return o;});
    S.full=none;S.black();const who=S.random(3)+3,m={y:0,x:0,items:[{y:346,x:424,h:26,w:81,kind:0,flags:2,pic:1}]};let up=0,still=false,next=S.clock+2;const TOP=110,END=340,X0=142,W=208,CR=C(),all=lines.length*LH;
    const draw=()=>{P.whole();P.fill(0,0,480,640,0);put(P,L,0,30,66);put(P,L,who,88,403);put(P,L,m.hover===0?2:1,346,424);P.setClip(TOP,X0,END,X0+W);P.fill(TOP,X0,END,X0+W,CR.back);const y0=END-up;lines.forEach((l,i)=>{const y=y0+i*LH;if(y>END||y+LH<TOP||!l.t)return;const w=f.width(l.t),x=l.side==='L'?X0:l.side==='R'?X0+W-w:X0+(W-w>>1);
          const tint=CR.sets[l.set]||CR.sets[0],row=k=>{const Y=y+k;return tint[Math.max(0,Math.min(8,Y<118?Y-110:339-Y))];},cols=Array.from({length:LH},(_,k)=>row(k));P.text(f,y+f.ascent+1,x+1,l.t,CR.back-1);P.text(f,y+f.ascent,x,l.t,cols);});P.whole();};
    m.hook=q=>{if(q.key===32)still=!still;if(q.key===27)q.leave=0;if(!still&&S.clock>=next){next=S.clock+2;up++;if(up>all+END-TOP)up=0;}};draw();S.full=draw;yield* S.fadeTo(S.creditPal(),72);yield* S.menu(m);S.full=none;draw();yield* S.fadeTo(BLACK,72);};
  S.creditPal=()=>{for(const b of F.hlib(S.libs.SYSFILE[0]))if(b.length>=780)return b.slice(12,780);return S.titlePal;};

  /* ---- endings ---- */
  const tick=function*(n){for(let i=0;i<n;i++){yield;if(S.clicked()||S.input.typed.length)return true;}return false;};
  S.ending=function*(how){S.closeStill();if(how===4){S.hold=false;yield* S.pause(216);yield* S.cine(16,1);music(TITLE);S.flush();yield* tick(720);S.closeStill();}
    else if(how===5){yield* S.fadeTo(BLACK,72);S.black();S.full=none;music(11);const L=S.libs.PIC,g=F.pbm(L[17]),t0=S.clock;const at=x=>{for(let y=0;y<g.h;y++)P.px.set(g.px.subarray(y*g.w+x,y*g.w+x+640),(y+140)*640);};at(0);yield* S.fadeTo(g.palette,72);while(S.clock<t0+720)yield;
      for(let x=4;x<=g.w-640;x+=4){at(x);yield* S.pause(4);}yield* S.pause(144);const h=F.pbm(L[18]);yield* S.fadeTo(BLACK,72);S.black();S.stamp(P,h,140,0);yield* S.fadeTo(h.palette,72);S.flush();yield* tick(720);yield* S.fadeTo(BLACK,72);}
    else if(how===6){yield* S.fadeTo(BLACK,72);S.full=none;const g=F.pbm(S.libs.PIC[19]);S.stamp(P,g,S.view.y,S.view.x);yield* S.fadeTo(g.palette,72);yield* S.voice('19_2');yield* S.fadeTo(BLACK,72);}
    S.full=none;};

  /* ---- all of it ---- */
  S.program=function*(o){o=o||{};yield* load();let intro=o.intro?1:0;for(;;){let saved=o.saved||null,fresh=o.fresh||null;o.saved=o.fresh=null;
      if(!saved&&!fresh){const r=yield* title(intro);intro=0;if(r===5)return;if(r===1){fresh=yield* S.askName();if(!fresh)continue;}else{const n=yield* S.loadList(false);if(n<0){yield* S.fadeTo(BLACK,72);continue;}saved=S.host.saves.read(n);if(!saved){if(S.host.tell)S.host.tell('That saved game could not be read.');continue;}}}
      while(saved||fresh){yield* S.fadeTo(BLACK,saved&&S.playing?0:72);S.black();S.setWindow(2);const pal=S.creditPal();S.message(P,1);S.full=none;yield* S.fadeTo(pal,72);S.pointer=19;S.over=0;S.wanted=null;S.playing=true;
        const g=saved?S.loadGame(saved):S.newGame(fresh);S.hold=true;for(;;){if(!S.hold&&S.full===none)S.full=null;const r=g.next();if(r.done)break;yield;}
        saved=fresh=null;if(S.over===7&&S.wanted)saved=S.wanted;else{S.hold=S.over===1;if(S.over!==1)yield* S.ending(S.over);}S.playing=!!saved;}
      yield* S.fadeTo(BLACK,72);S.full=none;S.hold=true;S.black();if(o.once)return;}};}

const api={add};
if(node)module.exports=api;else root.EntoFront=api;
})(typeof window!=='undefined'?window:globalThis);
