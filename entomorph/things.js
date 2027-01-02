/* Entomorph: the things of a world and how they stand, move and find each other. A thing is a record of up to 260 bytes, kept with the places
   the game's own files and saved games use, so a file part can be laid in as it is. FORMATS.md names the places.
   EntoThings.add(S) gives a game state S (sim.js) these parts:
     S.w(i,o) S.sw(i,o,v)   a signed 16-bit place of thing i;  S.b/S.sb a byte;  S.d/S.sd 32 bits
     S.kind[i]              0 free, 1 creature, 2 item, 3 region, 4 effect
     frame(i,n,state,rel,sort)   show a picture;  move(i,dy,dx,face,ty,tx)  one step, with sliding;  blocked(...)
     find(name) each(name)  names are negative numbers, places are 0 and up;  near, gap, sight, toward, push ... */
(function(root){
'use strict';
const NONE=9999,ANY=9998,DX=[0,1,0,-1,1,1,-1,-1],DY=[-1,0,1,0,-1,1,1,-1],BACK=[2,3,0,1,6,7,4,5],FACE=[0,0,2,0,3,7,6,0,1,4,5],SIZE=[0,260,168,26,80],REC=260;
/* where things are kept in a record */
const O={ID:0,CLASS:2,SORT:3,GROUP4:4,GROUP:6,Y:8,X:10,SET:12,STATE:13,ROW:14,SEQ:16,FRAME:18,Z:20,PIC:22,H:24,W:26,HY:28,HX:30,BOX:32,F40:40,F42:42,F44:44,F46:46,DRAW:48,TRIG:49,SLOT:50,SPELL:52,WAIT:54,LAST:56,
  SHADOW:60,SDX:64,SDY:66,SBOX:68,TIMER:76,T1:80,T2:94,T3:108,T4:122,NAME:136,F138:138,AIM:142,COUNT:144,HP:146,HPMAX:150,XP:152,MANA:158,MANAMAX:160,SX:162,SY:164,NEXT:162,OWNER:164,INSIDE:166,ATTACK:196,COOL:198,READY:200,BAG0:210,BAG1:212,BAG2:214,HELD:216,BLOCKER:218,PATH:238,POINT:240,PATHF:242,FOE:244,FOE2:246,REGION:250};
const clamp=(v,a,b)=>v<a?a:v>b?b:v;

function add(S){
  const N=1001,T=S.T=new Uint8Array(N*REC),V=new DataView(T.buffer);S.kind=new Uint8Array(N);S.list=[];S.count=0;S.cur=NONE;S.trail={head:0,tail:0,n:0,x:new Int16Array(30),y:new Int16Array(30)};
  S.w=(i,o)=>V.getInt16(i*REC+o,true);S.sw=(i,o,v)=>V.setInt16(i*REC+o,v,true);S.uw=(i,o)=>V.getUint16(i*REC+o,true);S.b=(i,o)=>T[i*REC+o];S.sb=(i,o,v)=>{T[i*REC+o]=v;};S.d=(i,o)=>V.getInt32(i*REC+o,true);S.sd=(i,o,v)=>V.setInt32(i*REC+o,v,true);
  const {w,sw,b,sb,uw}=S,on=(i,o,m)=>{sw(i,o,uw(i,o)|m);},off=(i,o,m)=>{sw(i,o,uw(i,o)&~m);};S.on=on;S.off=off;S.set=(i,o,m,v)=>v?on(i,o,m):off(i,o,m);S.has=(i,o,m)=>(uw(i,o)&m)!==0;
  S.used=i=>i>=0&&i<1000&&S.kind[i]!==0;

  /* ---- pictures ---- */
  const seqOf=i=>{const A=S.anims[b(i,O.SET)];return A&&A[w(i,O.SEQ)]||null;};S.seqOf=seqOf;
  const base=(q,st)=>{const k=S.R.motion[q.type];const v=k&&k.starts[st];return v==null?-1:v;},dirs=(q,st)=>{const k=S.R.motion[q.type],v=k&&k.dirs[st];return v||4;};
  const four=i=>{const d=w(i,O.F40)&7;if(d<4)return d;if(uw(i,O.F40)&0x800)return d===4||d===7?0:2;return d<6?1:3;};S.four=four;
  S.facing=i=>w(i,O.F40)&7;
  function count(i){const q=seqOf(i);return b(i,O.SET)===127||!q?0:q.count;}
  S.pictureRows=count;
  function frames(i){if(b(i,O.SET)===127)return 1;const q=seqOf(i);if(!q||!q.count)return 1;if(b(i,O.STATE)===12)return q.rows.reduce((n,r)=>n+r.pics.length,0);
    let d=w(i,O.F40)&7;if(d>=4)d=d<6?1:3;if(d>=q.count)d=q.count-1;const r=q.rows[w(i,O.ROW)+d];return r?r.pics.length:1;}S.frames=frames;
  S.stateRow=(i,st)=>{const q=seqOf(i);if(b(i,O.SET)===127||!q||!q.count)return st===0?0:-1;return base(q,st);};
  function relOf(i,k,row,q){let d;const st=b(i,O.STATE);if(st===12)d=0;else{d=w(i,O.F40)&7;if(d>=dirs(q,st))d=four(i);}if(row+d>=q.count)d=0;const r=q.rows[row+d];return r?r.boxes[k].slice():[0,0,0,0];}
  function rel(i,k){if(b(i,O.SET)===127)return [0,0,w(i,O.H),w(i,O.W)];const q=seqOf(i);if(!q||!q.count){const y=w(i,O.Y),x=w(i,O.X);return [k===0?0:w(i,O.BOX)-y,w(i,O.BOX+2)-x,w(i,O.BOX+4)-y,w(i,O.BOX+6)-x];}
    return relOf(i,k,w(i,O.ROW),q);}
  function relState(i,k,st){const q=seqOf(i);if(b(i,O.SET)===127||!q||!q.count)return rel(i,k);let row=base(q,st);if(row<0)row=0;
    if(st===12){const r=q.rows[row];return r?r.boxes[k].slice():[0,0,0,0];}return relOf(i,k,row,q);}
  const at=(i,r)=>{const y=w(i,O.Y),x=w(i,O.X);return [r[0]+y,r[1]+x,r[2]+y,r[3]+x];};
  S.rel=rel;S.relState=relState;S.box=(i,k)=>at(i,rel(i,k||0));S.boxState=(i,k,st)=>at(i,relState(i,k,st));
  S.screenBox=i=>[w(i,O.BOX),w(i,O.BOX+2),w(i,O.BOX+4),w(i,O.BOX+6)];

  function frame(i,n,state,relative,sort){const set=b(i,O.SET);let shadow=0,dx=0,dy=0;
    if(set!==127){const q=seqOf(i);let pic=0;
      if(q){if(!q.count){pic=q.pic;n=0;}
        else{let d=w(i,O.F40)&7;if(state!==-1&&state!==NONE&&state!=null){const s=base(q,state);if(s!==-1){sw(i,O.ROW,s);sb(i,O.STATE,state);}}
          if(d>=dirs(q,b(i,O.STATE)))d=four(i);if(d>=q.count)d=q.count-1;let row,local;
          const wrap=N=>{if(relative)n+=w(i,O.FRAME);if(n===ANY)n=N-1;else if(N>0){n%=N;if(n<0)n+=N;}else n=0;};
          if(b(i,O.STATE)===12){let N=0;for(const r of q.rows)N+=r.pics.length;sw(i,O.ROW,0);wrap(N);local=n;let k=0;while(k<q.count-1&&local>=q.rows[k].pics.length){local-=q.rows[k].pics.length;k++;}sw(i,O.ROW,k);row=q.rows[k];}
          else{row=q.rows[w(i,O.ROW)+d]||q.rows[0];wrap(row.pics.length);local=n;}
          pic=row.pics[local]||0;if(q.shadow){shadow=row.shadows[local]||0;if(shadow&&!q.keepShadow)shadow|=pic&0x8000;dx=row.dx;dy=row.dy;}}}
      const P=S.picture(set,pic&0x3fff);sw(i,O.PIC,pic);sw(i,O.H,P.h);sw(i,O.W,P.w);sw(i,O.HY,P.hy);sw(i,O.HX,pic&0x8000?P.w-P.hx:P.hx);}
    else if(relative)n=(w(i,O.FRAME)+n)&255;
    sw(i,O.FRAME,n);const y0=w(i,O.Y)-w(i,O.Z)-w(i,O.HY),x0=w(i,O.X)-w(i,O.HX);sw(i,O.BOX,y0);sw(i,O.BOX+4,y0+w(i,O.H));sw(i,O.BOX+2,x0);sw(i,O.BOX+6,x0+w(i,O.W));
    sw(i,O.SHADOW,shadow);if(shadow){const P=S.picture(set,(shadow&0x3fff)-1),hx=shadow&0x8000?P.w-P.hx:P.hx,a=w(i,O.Y)-P.hy+dy,c=w(i,O.X)-hx+dx;sw(i,O.SDX,dx);sw(i,O.SDY,dy);sw(i,O.SBOX,a);sw(i,O.SBOX+2,c);sw(i,O.SBOX+4,a+P.h);sw(i,O.SBOX+6,c+P.span);}
    if(sort)resort(i);}
  S.frame=frame;
  S.face=(i,d)=>{if(d===NONE)return;sw(i,O.F40,uw(i,O.F40)&0xfff8|d&7);const p=w(i,O.SLOT);if(p>=0&&p<S.list.length&&S.list[p].i===i)S.list[p].box=S.box(i,0);};

  /* ---- who stands in front of whom: one list in order of depth ---- */
  function key(i){const f=uw(i,O.F40),l=f>>3&3;let k=w(i,O.Y);if(l===0)k+=w(i,O.H)-w(i,O.HY);else if(l===1)k-=w(i,O.HY)+80;return k+3000*(f>>5&3);}
  function resort(i){if(w(i,O.SLOT)<0)return;const L=S.list;let p=w(i,O.SLOT);const k=key(i);if(p>=L.length||L[p].i!==i){p=L.length;L.push({key:0x7d00,i,box:null});sw(i,O.SLOT,p);}
    const e=L[p];e.box=S.box(i,0);if(e.key===k)return;const down=k<e.key;e.key=k;
    if(down)while(p>0&&L[p-1].key>k){L[p]=L[p-1];sw(L[p].i,O.SLOT,p);p--;}else while(p<L.length-1&&L[p+1].key<k){L[p]=L[p+1];sw(L[p].i,O.SLOT,p);p++;}
    L[p]=e;sw(i,O.SLOT,p);}
  S.resort=resort;
  function rebuild(){const L=S.list=[];for(let i=0;i<1000;i++){const k=S.kind[i];if(k!==1&&k!==2&&k!==4)continue;if(b(i,O.SORT)===6){sw(i,O.SLOT,-1);continue;}
      const K=key(i);let a=0,n=L.length;while(n>0&&a<L.length){let h=n>>1;const c=L[a+h].key;if(K===c){n=h;break;}if(K>c){a+=h+1;if(!(n&1)&&h)h--;}n=h;}
      a+=n;if(a<L.length&&K>L[a].key)a++;L.splice(a,0,{key:K,i,box:null});}
    L.forEach((e,p)=>{sw(e.i,O.SLOT,p);e.box=S.box(e.i,0);});S.dirty=true;}
  S.rebuild=rebuild;

  /* ---- making and unmaking ---- */
  function slotIn(range){const [a,z]=range===0?[16,64]:range===1?[9,16]:[64,1000];for(;;){for(let i=a;i<z;i++)if(!S.kind[i])return i;if(range!==0||!S.freeEffects())return NONE;}}
  S.make=(kind,range)=>{const i=slotIn(range);if(i===NONE)return NONE;T.fill(0,i*REC,i*REC+REC);S.kind[i]=kind;S.count++;if(kind!==3){sw(i,O.ID,i);sb(i,O.CLASS,kind===1?0:kind===2?1:2);sw(i,O.SLOT,1001);}
    if(kind===1)for(const o of [O.BAG0,O.BAG1,O.BAG2])sw(i,o,NONE);if(kind===2)for(const o of [O.NEXT,O.OWNER,O.INSIDE])sw(i,o,NONE);return i;};
  S.makeSprite=(set,seq,layer,level)=>{const fx=set===126;if(fx)set=2;let i=NONE;
    if(set<=1){i=S.make(1,2);if(i!==NONE){sw(i,O.SX,6);sw(i,O.SY,6);sw(i,O.WAIT,6);}}
    else if(set===5||set===6)i=S.make(2,0);
    else if(set<=4||set===127){i=S.make(fx?4:2,2);if(i!==NONE&&!fx){sb(i,O.SORT,set===3?2:set===4?6:0);sw(i,O.COUNT,1);if(set===3||set===4)level=2;if(set===127){sw(i,O.H,20);sw(i,O.W,20);}}}
    if(i===NONE)return i;sw(i,O.X,S.cam.x+160);sw(i,O.Y,S.cam.y+100);sw(i,O.SEQ,seq);sw(i,O.F40,layer<<3|level<<5);sb(i,O.SET,set);sw(i,O.SLOT,b(i,O.SORT)===6?-1:1001);
    if(!fx)for(const o of [81,95,109,123])sb(i,o,b(i,o)|0x80);return i;};
  S.clone=id=>{let src=id;if(id<0){src=S.find(id);if(src===NONE){const i=S.make(2,2);if(i!==NONE){sw(i,O.NAME,id);sw(i,O.COUNT,1);sb(i,O.SET,2);}return i;}}
    const k=S.kind[src];if(!k)return NONE;const i=S.make(k,2);if(i===NONE)return i;T.copyWithin(i*REC,src*REC,src*REC+SIZE[k]);if(k===2){sw(i,O.NEXT,NONE);sw(i,O.OWNER,NONE);}if(k===1){for(const o of [O.BAG0,O.BAG1,O.BAG2])sw(i,o,NONE);sw(i,O.HELD,0);}
    if(k!==3){sw(i,O.ID,i);sw(i,O.SLOT,1001);}return i;};
  S.remove=i=>{const k=S.kind[i];if(!k)return;const p=k!==3?w(i,O.SLOT):-1;S.kind[i]=0;S.count--;if(p>=0&&p<S.list.length&&S.list[p].i===i){S.list.splice(p,1);for(let q=p;q<S.list.length;q++)sw(S.list[q].i,O.SLOT,q);}S.dirty=true;};
  S.dropMarked=one=>{let any=false;for(let i=0;i<1000;i++)if(S.kind[i]===2&&b(i,O.SORT)===13){S.remove(i);any=true;}return any;};
  S.dropBits=owner=>{let any=false;for(let i=16;i<64;i++)if(S.kind[i]===2&&b(i,O.SORT)===8&&(owner===NONE||owner===0||w(i,O.OWNER)===owner)){S.remove(i);any=true;}return any;};
  S.freeEffects=()=>S.dropMarked()||S.dropBits(NONE);

  /* ---- finding by name ---- */
  const nameOf=i=>S.kind[i]===3?w(i,O.ID):w(i,O.NAME);
  S.find=(name,from)=>{if(name>=0){S.cur=name>=1000?NONE:name;return name;}for(let i=from||0;i<1000;i++)if(S.kind[i]>=1&&S.kind[i]<=3&&nameOf(i)===name){S.cur=i;return i;}return NONE;};
  /* the original's two ways of going on to the next: `each` takes regions too, `each12` only its first find may be one */
  S.each=name=>{if(name>=0)return S.used(name)?[name]:[];const out=[];for(let i=0;i<1000;i++)if(S.kind[i]>=1&&S.kind[i]<=3&&nameOf(i)===name)out.push(i);return out;};
  S.next=(name,from)=>{if(name>=0)return NONE;for(let i=from===NONE?0:from;i<1000;i++)if((S.kind[i]===1||S.kind[i]===2)&&w(i,O.NAME)===name){S.cur=i;return i;}return NONE;};
  S.each12=name=>{const out=[];let i=S.find(name);while(i!==NONE&&i<1000){if(S.kind[i])out.push(i);i=S.next(name,i+1);}return out;};

  /* ---- walking maps ---- */
  const bit=(m,cx,cy)=>(m.bits[cy*m.stride+(cx>>3)]>>(7-(cx&7)))&1;S.cell=(m,cx,cy)=>cx<0||cy<0||cx>=m.cols||cy>=m.rows?1:bit(m,cx,cy);
  function cells(m,x0,y0,x1,y1){if(x0<=0||x0>=m.cols||y0<=0||y0>=m.rows)return true;for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(bit(m,x,y))return true;return false;}
  S.cells=cells;const hits=(q,m)=>cells(m,q[1]>>m.shift,q[0]>>m.shift,q[3]>>m.shift,q[2]>>m.shift);S.hits=hits;
  S.paint=(m,x0,y0,x1,y1,v)=>{x0=Math.max(0,x0);y0=Math.max(0,y0);x1=Math.min(x1,m.cols-1);y1=Math.min(y1,m.rows-1);for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const o=y*m.stride+(x>>3),k=128>>(x&7);if(v)m.bits[o]|=k;else m.bits[o]&=~k;}};
  /* where things stand, for seeing past them: made on entering a world, and when a script asks */
  S.occupy=()=>{const m=S.stand;m.bits.fill(0);for(const e of S.actors){const i=e;if(S.kind[i]!==2)continue;const f=uw(i,O.F40);if(f&0x660||w(i,O.Z)>=60||(f>>3&3)===1||uw(i,O.F44)&4)continue;const q=S.box(i,0);S.paint(m,q[1]>>3,q[0]>>3,q[3]>>3,q[2]>>3,1);}};
  S.stand={rows:750,cols:512,shift:3,stride:64,bits:new Uint8Array(750*64)};

  function clear(y0,x0,y1,x1,air){return !cells(S.walkA,x0,y0,x1,y1)&&(air||!cells(S.stand,x0,y0,x1,y1));}
  function line(x0,y0,x1,y1,air){const v=(x,a,b)=>clear(Math.min(a,b),x,Math.max(a,b),x,air),h=(y,a,b)=>clear(y,Math.min(a,b),y,Math.max(a,b),air);
    if(x0===x1)return v(x0,y0,y1);if(y0===y1)return h(y0,x0,x1);const ax=Math.abs(x1-x0),ay=Math.abs(y1-y0);let ok,run;
    if(ay>ax){let x,y,e,s;if(y0<y1){x=x0;y=y0;e=y1;s=x0<x1?1:-1;}else{x=x1;y=y1;e=y0;s=x1<x0?1:-1;}let d=2*ax-ay;ok=v(x,y,y);run=y+1;
      while(y<e&&ok){y++;if(d<0){d+=2*ax;if(d>=0){ok=v(x,run,y);run=y+1;}}else{x+=s;d+=2*(ax-ay);if(d>=0){ok=v(x,y,y);run=y+1;}}}
      if(ok&&y>run)ok=v(x,run,y-1);return ok;}
    let x,y,e,s;if(x0<x1){x=x0;y=y0;e=x1;s=y0<y1?1:-1;}else{x=x1;y=y1;e=x0;s=y1<y0?1:-1;}let d=2*ay-ax;ok=h(y,x,x);run=x+1;
    while(x<e&&ok){x++;if(d<0){d+=2*ay;if(d>=0){ok=h(y,run,x);run=x+1;}}else{y+=s;d+=2*(ay-ax);if(d>=0){ok=h(y,x,x);run=x+1;}}}
    if(ok&&run<x)ok=h(y,run,x);return ok;}
  S.line=line;S.sight=(x0,y0,x1,y1,air)=>line(x0>>3,y0>>3,x1>>3,y1>>3,!!air);
  /* one step along the straight line to a place, no further than mx, my. Straight down has no limit, as in the original */
  S.toward=(x,y,tx,ty,mx,my)=>{if(x===tx)return [x,y<ty?(y-ty<=my?ty:y+my):Math.abs(y-ty)<=my?ty:y-my];if(y===ty)return [x<tx?(tx-x<=mx?tx:x+mx):Math.abs(x-tx)<=mx?tx:x-mx,y];
    const ax=Math.abs(tx-x),ay=Math.abs(ty-y),X=x,Y=y,sx=x<tx?1:-1,sy=y<ty?1:-1;
    if(ay>ax){let d=2*ax-ay;while(y!==ty&&Math.abs(y-Y)<my&&Math.abs(x-X)<mx){y+=sy;if(d<0)d+=2*ax;else{x+=sx;d+=2*(ax-ay);}}}
    else{let d=2*ay-ax;while(x!==tx&&Math.abs(y-Y)<my&&Math.abs(x-X)<mx){x+=sx;if(d<0)d+=2*ay;else{y+=sy;d+=2*(ay-ax);}}}return [x,y];};

  /* ---- distances ---- */
  S.within=(a,name,r,blind)=>{const s=S.find(a);S.found=NONE;S.best=0x7fffffff;if(s===NONE||!S.used(s))return false;const air=w(s,O.Z)>=60,sx=w(s,O.X),sy=w(s,O.Y),half=uw(s,O.F44)&0x40,f=half?four(s):0;let best=0x7fffffff,at=NONE;
    const test=t=>{const x=w(t,O.X),y=w(t,O.Y);if(half&&!(f===0?y<=sy:f===2?y>=sy:f===1?x>=sx:x<=sx))return;const d=(x-sx)**2+(y-sy)**2;if(d<=r*r&&d<best&&(blind||S.sight(sx,sy,x,y,air))){best=d;at=name>=0?s:t;}};
    if(name>=0){if(S.used(name))test(name);}else for(const t of S.each(name))if(t!==s)test(t);
    S.best=best;S.found=at;S.cur=at;return at!==NONE;};
  /* touching but not overlapping: the original compares a value it never set. It comes out large up-down and 0 sideways, or is what the call just before it left (keep) */
  let left=[22960,0];S.gap=(A,B,keep)=>{let v,h,[ov,oh]=keep?left:[22960,0],vd,hd;if(A[0]<B[2]&&A[2]>=B[0]){v=0;ov=Math.min(A[2],B[2])-Math.max(A[0],B[0]);vd=A[0]>B[0]?0:2;}else{const p=Math.abs(B[0]-A[2]),q=Math.abs(A[0]-B[2]);if(p<q){v=p;vd=2;}else{v=q;vd=0;}}
    if(A[1]<B[3]&&A[3]>=B[1]){h=0;oh=Math.min(A[3],B[3])-Math.max(A[1],B[1]);hd=A[1]>B[1]?3:1;}else{const p=Math.abs(B[1]-A[3]),q=Math.abs(A[1]-B[3]);if(p<q){h=p;hd=1;}else{h=q;hd=3;}}
    left=[ov,oh];const mid=(q,a)=>q[a]+(q[a+2]-q[a]>>1),cx=mid(B,1)-mid(A,1),cy=mid(B,0)-mid(A,0),up=!v&&!h?ov<oh:!v?false:!h?true:h<=v,dir=up?vd:hd,xs=cx===0?dir:cx<0?3:1,ys=cy===0?dir:cy<0?0:2;return {h,v,dir,dir2:up?xs:ys,max:Math.max(h,v)};};
  S.apart=(a,name)=>{const B=i=>{const q=S.screenBox(i);q[0]+=w(i,O.HY);return q;};a=S.find(a);let best=NONE,at=NONE;S.cur=NONE;if(a===NONE)return best;const A=B(a);
    if(name>=0){if(S.used(name)){const g=S.gap(A,B(name)).max;if(g<best){best=g;at=name;}}}else for(const i of S.each(name))if(i!==a&&S.kind[i]!==3){const g=S.gap(A,B(i)).max;if(g<best){best=g;at=i;}}
    S.cur=at;return best;};
  S.root=n=>{if(n<=4)return 1;let l=Math.floor(Math.sqrt(n));while(l*l<n)l++;while((l-1)*(l-1)>=n)l--;return l-1;};
  S.dirOf=(x1,y1,x2,y2)=>{const ax=Math.abs(x1-x2),ay=Math.abs(y1-y2);let k=0;if((ax>>1)<ay||ax<10)k|=y1<y2?2:y1>y2?1:0;if((ay>>1)<ax||ay<10)k|=x1<x2?8:x1>x2?4:0;return FACE[k];};
  S.dirTo=(a,bn)=>{const B=S.find(bn),A=S.find(a);if(B===NONE||A===NONE)return 0;const q=S.kind[B]===3?[w(B,18),w(B,20),w(B,22),w(B,24)]:S.boxState(B,0,0),x=w(A,O.X),y=w(A,O.Y);let k=0;if(y<q[0])k|=2;else if(y>q[2])k|=1;if(x<q[1]-20)k|=8;else if(x>q[3]+20)k|=4;
    if(!k)k=(y<w(B,O.Y)?2:1)|(x<w(B,O.X)?8:4);return FACE[k];};
  S.nearPoint=(id,p,r,blind)=>{const P=S.pathOf(p);S.best=0x7fffffff;const s=S.find(id);if(!P||s===NONE)return 0;const sx=w(s,O.X),sy=w(s,O.Y),air=w(s,O.Z)>=60,half=uw(s,O.F44)&0x40&&four(s)===0;let best=0x7fffffff,at=0;
    P.points.forEach((q,k)=>{if(half&&q.y>sy)return;const d=(q.x-sx)**2+(q.y-sy)**2;if(d<=r*r&&d<best&&(blind||S.sight(sx,sy,q.x,q.y,air))){best=d;at=k+1;}});S.best=best;return at;};
  S.pathIndex=v=>{const P=S.world.paths;if(v>=0)return v<P.length?v:NONE;const i=P.findIndex(p=>p.id===v);return i<0?NONE:i;};S.pathOf=v=>{const i=S.pathIndex(v);return i===NONE?null:S.world.paths[i];};

  /* ---- bumping ---- */
  function touches(q,i){const p=w(i,O.SLOT),e=S.list[p]&&S.list[p].i===i?S.list[p].box:S.box(i,0);S.lastBox=e;if(!(q[0]<e[2]&&q[1]<e[3]&&q[2]>e[0]&&q[3]>e[1]))return false;if(uw(i,O.F42)&0x40||b(i,O.SET)===127)return true;
    const pic=uw(i,O.PIC),P=S.picture(b(i,O.SET),pic&0x3fff);if(P.type!==5)return false;const s=S.screenBox(i),c=[Math.max(e[0],s[0]),Math.max(e[1],s[1]),Math.min(e[2],s[2]),Math.min(e[3],s[3])];
    if(!(q[0]<c[2]&&q[2]>c[0]&&q[1]<c[3]&&q[3]>c[1]))return false;const y0=Math.max(q[0],c[0])-s[0],y1=Math.min(q[2],c[2])-s[0],x0=Math.max(q[1],c[1])-s[1],x1=Math.min(q[3],c[3])-s[1],W=P.stride,fl=pic&0x8000;
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(P.px[y*W+(fl?W-1-x:x)]<254)return true;return false;}
  S.touches=touches;
  S.blocked=(q,i,mode,walls)=>{let hit=false;S.hitThing=NONE;S.hitBox=null;const lev=uw(i,O.F40)&96,z=w(i,O.Z);
    if(mode!==1)for(const e of S.list){if(hit||e.key>=q[2]+320)break;const c=e.box;if(!(q[1]<c[3]&&q[3]>c[1]&&q[0]<c[2]&&q[2]>c[0]))continue;const f=uw(e.i,O.F40);if((f&96)!==lev||e.i===i||f&0x400||mode===2&&uw(e.i,O.F44)&8||z-w(e.i,O.Z)>=60)continue;
      S.hitBox=c;S.hitThing=e.i;if(!(f&0x200))hit=true;if(uw(e.i,O.F42)&0x8000)walls=0;}
    if(!hit&&(q[0]<0||q[2]>S.mapH||q[1]<0||q[3]>S.mapW))hit=true;if(!hit&&walls&1)hit=hits(q,S.walkA);if(!hit&&walls&2)hit=hits(q,S.walkB);return hit;};

  /* one step. Returns the way it went (or 9999 when no turning was asked), -1 blocked, -2 blocked by S.bumped */
  S.move=(i,dy,dx,face,ty,tx)=>{const was=uw(i,O.F40)&7,f42=uw(i,O.F42),f44=uw(i,O.F44),z=w(i,O.Z),tests=(f42&0x5008)!==0x4008,noItems=!!(f42&8)||(f44&0x2800)===0x2800,noFolk=!!(f42&0x4000)||(f44&0x2400)===0x2400,again=i===8||!!(f42&3);
    let walls=!(f42&4),ry=dy,rx=dx,ok=true,dir=face;S.bumped=0;S.arrived=0;
    outer:for(;;){dir=face;const ax=Math.abs(dx),ay=Math.abs(dy);let tries=dy!==0&&dx!==0&&face!==NONE?3:1,keep=0;ok=false;
      while(tries>0){if(dx&&dy&&!(f44&0x80)){if(i!==S.pushing&&i!==8&&b(i,O.CLASS)!==1){if(dx<-1)dx++;else if(dx>1)dx--;}if(dy<-1)dy++;else if(dy>1)dy--;}
        if(!(f44&0x10))S.face(i,dir);
        const r=relState(i,0,0),Y=w(i,O.Y)+dy,X=w(i,O.X)+dx,F=[r[0]+Y,r[1]+X,r[2]+Y,r[3]+X],Q=F.slice();ok=true;
        /* 1: arrived at what it was going to; 0: nothing or simply blocked */
        const meet=(o,note)=>{const f=uw(o,O.F40);if(f&0x480||(f&96)!==(uw(i,O.F40)&96)||o===i||z-w(o,O.Z)>=60||!touches(F,o))return 0;const g=uw(o,O.F42),e=S.lastBox;
          if(b(o,O.CLASS)!==2&&!(f&0x80)&&!(g&16)){S.bumped=o;if(note&&b(i,O.CLASS)===0)sw(i,O.BLOCKER,o);}
          if(!(f&0x200)){if(ty>=e[0]-ay&&ty<e[2]+ay&&tx>=e[1]-ax&&tx<e[3]+ax){S.arrived=o;dx=dy=0;return 1;}ok=false;return 0;}
          if(walls&&(g&0x8000||i===8&&uw(o,O.F44)&0x100)){if(Q[1]>=e[1]&&Q[3]<=e[3]){if(Q[0]<e[0])Q[2]=e[0];else Q[0]=e[2]+1;if(Q[0]>=Q[2]){walls=false;return 0;}}
            if(Q[0]>=e[0]&&Q[2]<=e[2]){if(Q[1]<e[1])Q[3]=e[1];else Q[1]=e[3]+1;if(Q[1]>=Q[3])walls=false;}}return 0;};
        const kindOk=o=>{const k=S.kind[o];return k===2||k===4?!noItems:k===1?!noFolk:false;};
        if(tests){if(f42&0x1000){if(meet(8,false))break;}
          else{let done=false;const last=w(i,O.BLOCKER);if(b(i,O.CLASS)===0&&last!==NONE&&S.used(last)&&kindOk(last)&&meet(last,true))break;
            const lo=w(i,O.Y)-320,hi=w(i,O.Y)+320,L=S.list;for(let p=0;p<L.length&&ok&&!done;p++){const e=L[p];if(e.key<lo)continue;if(e.key>=hi)break;const c=e.box;if(!(F[0]<c[2]&&F[2]>c[0]&&F[1]<c[3]&&F[3]>c[1]))continue;if(kindOk(e.i)&&meet(e.i,true))done=true;}}}
        if(!S.arrived&&noFolk){const f=uw(8,O.F40);if(!(f&0x480)&&(f&96)===(uw(i,O.F40)&96)&&i!==8&&z-w(8,O.Z)<60&&touches(F,8)&&!(f&0x200)){const e=S.lastBox;if(ty>=e[0]-ay&&ty<e[2]+ay&&tx>=e[1]-ax&&tx<e[3]+ax){S.arrived=8;dx=dy=0;break;}}}
        if(ok&&(Q[0]<0||Q[2]>S.mapH||Q[1]<0||Q[3]>S.mapW))ok=false;
        if(walls&&ok&&hits(Q,S.walkA))ok=false;
        if(ok){sw(i,O.X,w(i,O.X)+dx);sw(i,O.Y,w(i,O.Y)+dy);resort(i);break;}
        tries--;if(tries===2){keep=dy;dy=0;dir=dx>0?1:3;}else{dx=0;dy=keep;dir=dy>0?2:0;}}
      if(!again||ok)break;const less=v=>v>=-1&&v<=1?0:v>0?Math.max(v-2,1):Math.min(v+2,-1);dy=ry=less(ry);dx=rx=less(rx);if(!dy&&!dx)break outer;}
    const y0=w(i,O.Y)-w(i,O.HY),x0=w(i,O.X)-w(i,O.HX);sw(i,O.BOX,y0);sw(i,O.BOX+4,y0+w(i,O.H));sw(i,O.BOX+2,x0);sw(i,O.BOX+6,x0+w(i,O.W));
    if(ok){if(i===8)S.trailPush(w(i,O.X),w(i,O.Y));return face===NONE?NONE:dir;}
    if(i!==8)S.face(i,was);return S.bumped?-2:-1;};

  /* where the hero has walked, for those who follow */
  const R=S.trail;S.trailReset=()=>{R.head=R.tail=R.n=0;for(const p of S.routes)p.seen=0;};
  S.trailPush=(x,y)=>{R.head=(R.head+1)%30;R.x[R.head]=x;R.y[R.head]=y;if(R.head===R.tail)R.tail=(R.tail+1)%30;R.n=R.n+1&0xffff;};
  S.trailFollow=(x,y,last)=>{if(R.head===R.tail)return {ok:false,x,y,last};let k=R.head,seq=R.n;for(;;){const X=R.x[k],Y=R.y[k];if(X!==x&&Y!==y&&(X-x)**2+(Y-y)**2<=40000&&S.sight(x,y,X,Y,false))return {ok:true,x:X,y:Y,last:seq};
      seq--;if(last>seq)return {ok:false,x:X,y:Y,last};k=k?k-1:29;if(k===R.tail)return {ok:false,x:R.x[k],y:R.y[k],last};}};

  /* ---- pushing out of the way ---- */
  function shove(i,f,q,mask){const c=f===-1?S.box(i,0):S.boxState(i,0,f),over=()=>c[1]<q[3]&&c[3]>=q[1]&&c[0]<q[2]&&c[2]>=q[0];if(!over())return 0;let res=1;
    while(mask&&res===1){let best=-5000,way=0;const tr=(m,v,n)=>{if(mask&m&&v>best){best=v;way=n;}};tr(1,q[0]-c[0],0);tr(4,c[2]-q[2],2);tr(8,q[1]-c[1],3);tr(2,c[3]-q[3],1);if(best===-5000)break;
      let dy=0,dx=0;if(way===0)dy=q[0]-c[2]-1;else if(way===1)dx=q[3]-c[1]-1;else if(way===2)dy=q[2]-c[0]+1;else dx=q[1]-c[3]+1;mask&=~(1<<way);c[0]+=dy;c[2]+=dy;c[1]+=dx;c[3]+=dx;
      if(!S.blocked(c,i,0,1)){sw(i,O.Y,w(i,O.Y)+dy);sw(i,O.X,w(i,O.X)+dx);frame(i,0,-1,1,1);res=2;}}
    return res;}
  S.shove=shove;S.moveOut=(i,f,other,f2,mask,region)=>shove(i,f,region?[w(other,18),w(other,20),w(other,22),w(other,24)]:f2===-1?S.box(other,0):S.boxState(other,0,f2),mask);
  S.unstick=(i,mask)=>{if(S.blocked(S.boxState(i,0,0),i,0,1)&&S.hitThing!==NONE)S.moveOut(i,0,S.hitThing,-1,mask,false);};
  S.makeRoom=(i,x,y,mask)=>{const r=relState(i,0,0),X=w(i,O.X),Y=w(i,O.Y),A=[r[0]+y,r[1]+x,r[2]+y,r[3]+x],B=[r[0]+Y,r[1]+X,r[2]+Y,r[3]+X],near=A[2]>=B[0]&&A[0]<=B[2]&&A[1]<=B[3]&&A[3]>=B[1],q=near?[Math.min(A[0],B[0]),Math.min(A[1],B[1]),Math.max(A[2],B[2]),Math.max(A[3],B[3])]:A;
    if(S.blocked(q,i,0,0)){const o=S.hitThing;if(o!==NONE&&S.kind[o]===1)shove(o,-1,q,mask);}};

  /* what a hand reaches, and what a blow lands on */
  S.usable=(q,i)=>{const a=S.boxState(i,0,0),f=four(i),lev=uw(i,O.F40)&96,z=w(i,O.Z);let who=0,what=0;for(const e of S.list){if(who||what)break;const o=e.i;if(S.kind[o]===4)continue;const g=uw(o,O.F40),t=uw(o,O.T3);if(g&0x400||(g&96)!==lev||z-w(o,O.Z)>=60||o===i)continue;
      if(!((t&0xfff)&&!(t&0x1000)||uw(o,O.F42)&3))continue;const s=b(o,O.SORT);if(s===1||s===4||S.fight&&t&0x2000)continue;if((f===1||f===3)&&!(e.box[0]<=a[2]&&e.box[2]>=a[0]))continue;const c=S.box(o,1);
      if(c[2]>=q[0]&&c[0]<=q[2]&&c[3]>=q[1]&&c[1]<=q[3]){if(b(o,O.CLASS)===0)who=o;else what=o;}}return [who,what];};
  S.struck=function*(i,q,mode,lev,q2,filter){const z=w(i,O.Z);for(let p=0;p<S.list.length;p++){const o=S.list[p].i;/* the live list, as in the original: one thrown back further down it is met again */if(!S.kind[o])continue;if(filter<0&&w(o,O.NAME)!==filter||filter>0&&o!==filter)continue;if(i===8&&(S.kind[o]===1||S.kind[o]===2)&&!w(o,O.AIM))continue;const f=uw(o,O.F40);
      if(f&0x400||(f&96)!==lev||z-w(o,O.Z)>=60||o===i||uw(o,O.F44)&8)continue;const c=S.boxState(o,0,0);if(mode&1&&!(c[0]<q2[2]&&c[2]>=q2[0]))continue;if(c[0]<q[2]&&c[2]>=q[0]&&c[1]<q[3]&&c[3]>=q[1])yield o;}};
  S.pickAt=(x,y)=>{let at=0;for(const e of S.list){const o=e.i,q=S.screenBox(o),s=b(o,O.SORT);if(b(o,O.CLASS)===2||uw(o,O.F40)&0x2500||uw(o,O.T3)&0x1000)continue;if(y>=q[0]&&y<q[2]&&x>=q[1]&&x<q[3]&&(s===9||s===10||s===12||s===7||s===3||uw(o,O.F42)&3))at=o;}return at;};
  S.clampStep=clamp;}

const api={add,O,NONE,ANY,DX,DY,BACK,FACE,SIZE,REC};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.EntoThings=api;
})(typeof window!=='undefined'?window:globalThis);
