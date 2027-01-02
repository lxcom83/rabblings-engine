/* Entomorph: what things do. Every thing has one task at a time (walk to a place, follow, strike, wait, play a picture row, die ...); a script or a
   built-in behaviour gives it one with S.act, and S.tick carries it on. Also carried things, health, doors-of-picture and script "special" calls.
   EntoActs.add(S) gives a game state S (sim.js):
     S.act(who, code, a, b, c, d)   give a task (the codes are in FORMATS.md, "Tasks")
     yield* S.tick(i)               carry thing i on by one step of the clock;  S.attach()  those that ride on others
     yield* S.fire(i, slot)         one of a thing's four hooks: 1 all the time, 2 bumped, 3 hit or used, 4 the player's hand
     S.putInto, S.shift, S.wield, S.carried ...   things in packs;  S.health(i, delta)
     S.special(code, who, a, c)     the script's calls into the game */
(function(root){
'use strict';
const T=typeof module!=='undefined'&&module.exports?require('./things.js'):root.EntoThings,{O,NONE,ANY,DX,DY,BACK,FACE}=T;
const SIGN=[7,3,6,0,-1,2,4,1,5],TURN=[4,5,6,7,1,2,3,0],SIDE=[[7,4,5,6,0,1,2,3],[4,5,6,7,1,2,3,0],[3,0,1,2,7,4,5,6],[1,2,3,0,5,6,7,4]],sgn=v=>v<0?-1:v>0?1:0,s16=v=>v<<16>>16;

function add(S){const {w,sw,uw,b,sb,d,sd,on,off,has,kind,frame,face,four}=S,clamp=S.clampStep;
  const blank=()=>({state:0,a:0,b:0,c:0,d:0,doneFile:0,doneEntry:0,in:null,out:null,route:-1,fresh:false,gx:0,gy:0,avoid:0,start:0,hold:0,keep:null});
  S.task=Array.from({length:1001},blank);S.routes=Array.from({length:50},()=>({n:0,at:0,dir:0,seen:0,retry:0,pts:[]}));
  S.clearTasks=()=>{for(let i=0;i<=1000;i++)S.task[i]=blank();for(const r of S.routes){r.n=0;r.at=0;}};
  const due=i=>S.now-d(i,O.LAST)>w(i,O.WAIT),npc=i=>kind[i]===1,step=(i,n)=>frame(i,n,NONE,1,1),off2=(i,v)=>{on(i,O.F40,0x2400);S.dirty=true;};
  const freeRoute=t=>{if(t.route>=0&&t.route<50)S.routes[t.route].n=0;t.route=-1;t.fresh=false;};
  const drop=S.drop=i=>{const t=S.task[i];t.state=0;freeRoute(t);};
  const newRoute=t=>{t.avoid=0;const k=S.routes.findIndex(r=>r.n===0);t.route=k;t.fresh=k>=0;if(k>=0){S.routes[k].n=1;S.routes[k].seen=0;}};
  const everyone=who=>S.each(who).filter(i=>kind[i]===1||kind[i]===2);

  /* ---- health ---- */
  S.health=(i,v)=>{if(S.god&&i===8&&v<0)return;if(kind[i]===2)sw(i,154,Math.max(0,w(i,154)+v));else if(kind[i]===1)sw(i,O.HP,Math.min(Math.max(0,w(i,O.HP)+v),w(i,O.HPMAX)));};
  S.harder=(i,v)=>{if(i===8){const g=S.vars.GN[13];v=Math.trunc(g===0?v/2:g===1?v*3/4:g===3?v*3/2:g===4?v*5/3:v);}return v<=0?1:v;};
  S.setMax=(who,v)=>{for(const i of S.each12(who))if(npc(i)){const old=w(i,O.HPMAX);sw(i,O.HPMAX,v);if(v>old)S.health(i,v-old);else if(w(i,O.HP)>v)sw(i,O.HP,v);}};

  /* ---- carried things: a chain in each of a creature's three places, or inside a container ---- */
  const heads=i=>kind[i]===1?[O.BAG0,O.BAG1,O.BAG2]:kind[i]===2?[O.INSIDE]:[];
  S.inChain=(head,ref)=>{let n=0;while(head!==NONE&&head>=0){if(ref<0?w(head,O.NAME)===ref:head===ref)return [head,n];head=w(head,O.NEXT);n++;if(n>1000)break;}return null;};
  S.carried=(o,ref)=>{const h=heads(o);for(let s=h.length-1;s>=0;s--){const r=S.inChain(w(o,h[s]),ref);if(r)return {i:r[0],pos:r[1],slot:s};}return null;};
  S.allCarried=(o,back)=>{const out=[],H=heads(o);if(back)H.reverse();for(const h of H)for(let i=w(o,h),n=0;i!==NONE&&i>=0&&n<1000;i=w(i,O.NEXT),n++)out.push(i);return out;};
  function takeFrom(o,it,slot){if(o===NONE||it===NONE||o===it)return;if(npc(o))sw(o,O.HELD,w(o,O.HELD)-1);const h=heads(o)[slot];if(w(o,h)===it)sw(o,h,w(it,O.NEXT));else{let p=w(o,h);while(p!==NONE&&w(p,O.NEXT)!==it)p=w(p,O.NEXT);if(p!==NONE)sw(p,O.NEXT,w(it,O.NEXT));}sw(it,O.NEXT,NONE);sw(it,O.OWNER,NONE);}
  S.takeFrom=takeFrom;S.detach=it=>{const o=w(it,O.OWNER);if(kind[it]!==2||o===NONE)return;const r=S.carried(o,it);if(r)takeFrom(o,it,r.slot);};
  S.putInto=(it,o,slot)=>{on(it,O.F40,0x2400);S.dirty=true;sw(it,O.OWNER,o);sw(it,O.NEXT,NONE);if(kind[o]===2)slot=0;if(npc(o))sw(o,O.HELD,w(o,O.HELD)+1);const h=heads(o)[slot];if(h==null)return it;
    let e=w(o,h);if(e===NONE){sw(o,h,it);return it;}const n=w(it,O.NAME),stacks=n!==0&&(n<-5200||n>-5100);for(;;){if(stacks&&w(e,O.NAME)===n){sw(e,O.COUNT,w(e,O.COUNT)+w(it,O.COUNT));sw(e,152,w(e,152)+w(it,152));sw(it,O.OWNER,NONE);if(npc(o))sw(o,O.HELD,w(o,O.HELD)-1);S.remove(it);return e;}
      const x=w(e,O.NEXT);if(x===NONE)break;e=x;}sw(e,O.NEXT,it);return it;};
  /* the picture a thing has in a pack or on the ground: [set, row]; mode 0 pack, 1 ground, 2 kept in a pack */
  S.look=(i,mode)=>{let set=b(i,O.SET),n=w(i,O.SEQ);if(kind[i]!==1&&kind[i]!==2||set===5||set===0||set===6)return [set,n];let r=S.R.items.find(q=>q.id===w(i,O.NAME));
    if(mode===0){if(r){set=r.spell?7:9;n=r.icon;}}else if(r&&r.ground!==-1){n=r.ground;set=r.spell?7:9;}else if(mode===2){r=r||S.R.items[0];set=r.spell?7:9;n=r.icon;}return [set,n];};
  /* move up to n of a thing from one owner to another: `from` 0 makes new ones, `to` 9999 puts it on the ground */
  S.shift=(n,what,to,from)=>{let left=n,once=false;to=S.find(to);from=S.find(from);while(left!==0&&!once){let it=NONE;if(what===0x7fff)break;if(what>=0){from=w(what,O.OWNER);once=true;}
      if(from===0){it=S.clone(what);if(it!==NONE)sw(it,O.COUNT,n);left=0;}
      else{let at=null,x;if(from===NONE||S.find(what)===from){x=from===NONE?S.find(what):from;if(x!==NONE&&S.used(x)&&w(x,O.COUNT)<=left)S.detach(x);once=true;}else{at=S.carried(from,what);x=at?at.i:NONE;}
        if(x===NONE||!S.used(x)){once=true;}else if(w(x,O.COUNT)>left){sw(x,O.COUNT,w(x,O.COUNT)-left);it=S.clone(x);if(it!==NONE)sw(it,O.COUNT,left);left=0;}else{if(at)takeFrom(from,x,at.slot);it=x;left-=w(x,O.COUNT);}}
      if(it===NONE||to===0)continue;if(to!==NONE){S.reg.item=S.putInto(it,to,2);continue;}
      S.reg.item=it;off(it,O.F40,0x2500);S.dirty=true;sw(it,O.SEQ,S.look(it,1)[1]);sb(it,O.SET,S.look(it,1)[0]);if(from!==NONE&&S.used(from)){const A=S.boxState(from,0,0),r=S.relState(it,0,0);sw(it,O.X,A[3]+r[3]);sw(it,O.Y,A[2]+r[2]);}frame(it,0,-1,1,1);}
    return n-left;};
  S.wield=(what,who)=>{let last=NONE;for(const o of S.each(who)){if(!npc(o))continue;const r=what===0||what===NONE?{i:0}:S.carried(o,what);last=r?r.i:NONE;const held=w(o,O.BAG1);if(last===held||last===NONE)continue;if(last!==0)takeFrom(o,last,r.slot);
      let n=0;while(w(o,O.BAG1)!==NONE&&n++<200){const x=w(o,O.BAG1);takeFrom(o,x,1);S.putInto(x,o,2);}if(last===0)sw(o,O.BAG1,NONE);else S.putInto(last,o,1);}return last!==NONE;};
  S.holds=(who,k)=>{const o=S.find(who);if(k===9998){S.reg.item=o;return true;}if(k===NONE||o===NONE||!S.used(o))return false;let l;if(npc(o))l=S.allCarried(o);else{l=[];for(let i=o,n=0;i!==NONE&&n<1000;i=w(i,O.NEXT),n++)l.push(i);}
    const i=l[Math.max(1,k)-1];if(i==null)return false;S.reg.item=i;return true;};
  S.destroy=who=>{for(const i of S.each(who)){if(kind[i]===2)S.detach(i);if(kind[i]!==3)drop(i);S.remove(i);}};
  S.placeCopy=(tmpl,x,y,vis)=>{const i=S.clone(tmpl);if(i===NONE)return false;sw(i,O.X,x);sw(i,O.Y,y);S.set(i,O.F40,0x2000,!vis);frame(i,0,-1,1,1);S.dirty=true;return true;};
  S.search=(who,f1,f2,path,mode,val)=>{const o=S.find(who);let min=99999999,max=0,sum=0,cnt=0,eq=0,gt=0,lt=0;const test=i=>{let v=i;S.bad=false;for(const f of path){v=S.getField(v,f);if(S.bad)return;}min=Math.min(min,v);max=Math.max(max,v);sum=sum+v|0;cnt++;if(v===val)eq=1;if(v>val)gt=1;if(v<val)lt=1;};
    if(o!==NONE&&S.used(o)){if(!f1)test(o);else{const A=S.fieldAt(kind[o],f1),B=f2?S.fieldAt(kind[o],f2):A;if(A&&B)for(let p=A[0];p<=B[0];p+=2){const stack=[w(o,p)];let n=0;while(stack.length&&n++<2000){const i=stack.pop();if(i===NONE||i<0||!S.used(i))continue;test(i);if(kind[i]===2){stack.push(w(i,O.NEXT));stack.push(w(i,O.INSIDE));}}}}}
    return [min,max,sum,cnt,eq,gt,lt][mode]||0;};

  /* ---- small things scripts do ---- */
  S.putAt=(who,x,y)=>{const i=S.find(who);if(i===NONE||!S.used(i))return;if(kind[i]===3){const x0=w(i,20),y0=w(i,18);sw(i,22,x+w(i,22)-y0);sw(i,24,y+w(i,24)-x0);sw(i,20,x);sw(i,18,y);return;}sw(i,O.X,x);sw(i,O.Y,y);frame(i,0,-1,1,1);if(i===8){S.trailReset();S.trailPush(x,y);}};
  S.pose=(who,anim,dir,n,flag)=>{for(const i of everyone(who)){const a=anim===1&&flag&&has(i,O.F42,0x2000)?0:anim;if(dir>=0&&dir<8)sw(i,O.F40,uw(i,O.F40)&0xfff8|dir);if(n!==NONE)frame(i,n,a,0,1);else frame(i,0,a,1,1);}};
  S.copyLook=(from,to)=>{const a=S.find(from),c=S.find(to);if(a===NONE||c===NONE)return;const st=b(c,O.STATE);if(a===8&&c===8){sb(c,O.SET,0);sw(c,O.SEQ,0);}else{sb(c,O.SET,b(a,O.SET));sw(c,O.SEQ,w(a,O.SEQ));}frame(c,0,S.stateRow(c,st)===-1?0:st,1,1);};
  const grouped=g=>{const l=[];if(g>=16)for(let i=1;i<1000;i++)if((kind[i]===1||kind[i]===2)&&w(i,O.GROUP)===g)l.push(i);return l;};S.inGroup=(k,g)=>{const l=grouped(g);return l[Math.max(0,k)]==null?NONE:l[Math.max(0,k)];};S.groupSize=g=>grouped(g).length;
  S.nudge=(who,dir,n)=>{for(const i of everyone(who)){if(has(i,O.F40,0x400))continue;let k=dir===NONE?four(S.reg.me):dir;if(k>=4)k=k<6?1:3;if(b(i,O.STATE)<=1)frame(i,0,11,1,1);let left=n;while(left>0){const q=Math.min(left,8);if(S.move(i,DY[k]*q,DX[k]*q,NONE,-1,-1)<0)break;left-=q;}}};

  /* switches of a thing: [place, bits, kind of place for a region]. 0 and 1 are turned round, as in the original */
  const P={2:[40,0x200],4:[40,0x1000],5:[42,1],6:[42,2],7:[42,4],8:[42,0x4008],9:[80,0x1000],10:[42,0x40],11:[42,0x4000],12:[42,8],16:[44,2],18:[108,0x1000],19:[44,16],20:[42,0x2000],21:[44,8],22:[44,0x80],23:[44,0x100],25:[94,0x1000],26:[44,0x8000],27:[44,0x4000],28:[46,1],32:[42,16]},Q={17:0x40,29:0x10,30:0x20,31:0x80};
  S.setProp=(f,v,who)=>{if(f>32)return;for(const i of S.each(who)){const r=kind[i]===3;if(Q[f]){const o=r?2:49;sb(i,o,v?b(i,o)|Q[f]:b(i,o)&~Q[f]);continue;}if(f===3){if(r)sb(i,2,v?b(i,2)|8:b(i,2)&~8);else{if(v)drop(i);S.set(i,40,0x400,v);}S.dirty=true;continue;}if(r)continue;
      if(P[f]){S.set(i,P[f][0],P[f][1],v);if(f===32)S.dirty=true;}else if(f===0)S.set(i,40,0x80,!v);else if(f===1){S.set(i,40,0x2000,!v);frame(i,0,-1,1,1);}else if(f===13){off(i,42,0x8000);if(v)on(i,42,8);}
      else if(f===14||f===15){S.set(i,44,1,v);if(v&&kind[i]===1)sd(i,O.TIMER,S.now+(f===14?2:4));}else if(f===24){S.set(i,108,0x2000,v);off(i,108,0x1000);}}};
  S.getProp=(f,who,from)=>{let v=0;for(const i of S.each(who)){if(who<0&&i<from)continue;const r=kind[i]===3;if(Q[f]){v=b(i,r?2:49)&~Q[f]&255?1:0;continue;}if(f===3){v=r?(b(i,2)&8?1:0):has(i,40,0x400)?1:0;continue;}if(r){v=0;continue;}
      v=f===0?has(i,40,0x80):f===1?!has(i,40,0x2000):f===13?has(i,42,0x8000):f===24?has(i,108,0x2000):P[f]?has(i,P[f][0],P[f][1]):0;v=v?1:0;}return v;};

  /* ---- a short-lived picture on a thing, and the end of one that dies ---- */
  S.puff=(o,seq,dz)=>{const e=S.makeSprite(6,seq,2,uw(o,O.F40)>>5&3);if(e===NONE)return NONE;sw(e,O.Y,w(o,O.Y));sw(e,O.X,w(o,O.X));sw(e,O.Z,w(o,O.Z)+dz+1);sw(e,O.OWNER,o);sw(e,O.F138,1);on(e,O.F40,0x280);on(e,O.F42,0x400c);on(e,O.F44,0x88);sb(e,O.DRAW,1);frame(e,0,-1,1,1);return e;};
  function endOfDeath(i){const t=S.task[i];if(t.state!==26)return;const f=t.c,fx=t.a;drop(i);
    if(!(f&15)){on(i,O.F40,0x400);if(f&0x80f0){on(i,O.F40,0x200);sw(i,O.Z,0);}else if(t.keep){const k=t.keep;sb(i,O.SET,k.set);sb(i,O.STATE,k.state);sw(i,O.SEQ,k.seq);on(i,O.F40,0x2000);sw(i,O.Y,k.y);sw(i,O.X,k.x);sw(i,O.Z,k.z);}S.dirty=true;}
    else if(i!==8)S.destroy(i);
    if(f&0xf0&&S.used(fx))sb(fx,O.SORT,13);}

  /* ---- giving a task ---- */
  S.act=(who,code,p1,p2,p3,p4)=>{p1=p1||0;p2=p2||0;p3=p3||0;p4=p4||0;let any=false,at=0;
    /* the next of a group is sent to the next thing of the target's name, if there is one (game) */
    const target=()=>{const g=S.find(p1,at);if(p1<0)at=g===NONE?1000:g+1;return g;};
    for(const i of everyone(who)){const t=S.task[i];if(has(i,O.F40,0x400)&&code!==17)continue;
      if(code===19){t.in=p1?{file:p1&255,entry:p2&255,r:p3&0x3fff,blind:p3&0x4000,who:p4}:null;continue;}if(code===29){t.out=p1?{file:p1&255,entry:p2&255,r:p3&0x3fff,blind:p3&0x4000,who:p4}:null;continue;}
      if(t.state===26&&code!==17)continue;if(code===17){endOfDeath(i);if(!S.used(i))continue;}
      drop(i);let act=code;const plain=a=>{t.a=a;t.b=p2;t.c=p3;t.d=p4;t.hold=(p3&0xffff|p4<<16)|0;newRoute(t);t.gx=t.gy=0;};
      switch(code){
        case 15:if(!has(i,O.F40,0x1000))frame(i,NONE,0,1,1);plain(p1);break;
        case 17:act=0;if(i===8)S.pushing=0;break;
        case 18:{const g=target();if(g===NONE){act=0;break;}t.c=g;frame(i,0,0,1,1);newRoute(t);t.gx=t.gy=0;const r=S.rel(g,0),k=S.random(4);t.d=p2&255;t.d2=p3&255;t.a=k===1?r[3]:k===3?r[1]:r[1]+(r[3]-r[1]>>1);t.b=k===0?r[0]:k===2?r[2]:r[0]+(r[2]-r[0]>>1);t.state=18;t.doneFile=t.doneEntry=0;any=true;continue;}
        case 20:{if(p1===0x7fff)p1=12;t.a=p1;t.b=p2;off(i,O.F40,0x2000);face(i,p2);const q=p1>=NONE?NONE:p1&31;let end=p4,loop=0;frame(i,p3,q,0,1);const last=S.frames(i)-1;if(p3===NONE)p3=last;if(end===NONE)end=last;else if(end>=9000){end-=9000;if(end===NONE)end=last;loop=2;}
          t.c=(p3<end?1:0)|loop;t.d=end;if(p1&32)sb(i,O.TRIG,b(i,O.TRIG)|0x40);sd(i,O.LAST,S.now);if(p1&64)act=39;break;}
        case 21:{const it=w(i,O.BAG1);if(has(i,O.F46,4)){sd(i,O.READY,S.now+w(i,O.COOL));if(it!==NONE){S.cast(i,it,-1,p4===NONE?0:p4);S.release(i);}act=0;break;}
          t.a=p1;t.b=p2;t.c=p3;t.d=p4===NONE?0:p4;face(i,p1);if(it!==NONE)S.cast(i,it,-1,t.d);else{off(i,O.F40,0x2000);frame(i,0,2,0,1);sw(i,O.SPELL,0x8000);}sd(i,O.LAST,S.now);break;}
        case 23:{const g=target();if(g===NONE){act=0;break;}t.a=w(i,O.X)-w(g,O.X);t.b=w(i,O.Y)-w(g,O.Y);t.c=p3=g;t.d=p2;if(g===8)sw(g,132,i);S.riders=true;break;}
        case 24:t.a=p1;t.b=p2;t.c=p3;t.start=S.now;break;
        case 25:t.a=p1;t.b=p2||32000;if(!(p1&16))face(i,p1);if(!has(i,O.F40,0x1000))frame(i,0,0,1,1);sd(i,O.LAST,S.now);break;
        case 26:{t.c=p1;t.in=t.out=null;t.keep=null;if(p1&0xf0){const e=S.puff(i,(p1>>4&15)+5,0);t.a=e;if(e!==NONE){on(e,O.F40,0x400);sd(e,O.LAST,S.now);sw(e,O.WAIT,8);if(has(e,O.PIC,0x4000))on(i,O.F40,0x2000);}}
          else{if(S.stateRow(i,19)!==-1){frame(i,0,19,0,1);t.c|=0x8000;}else{t.keep={set:b(i,O.SET),state:b(i,O.STATE),seq:w(i,O.SEQ),y:w(i,O.Y),x:w(i,O.X),z:w(i,O.Z)};const q=S.screenBox(i);sb(i,O.SET,6);sw(i,O.SEQ,2);sw(i,O.X,q[1]+(q[3]-q[1]>>1));face(i,0);frame(i,0,0,0,1);}sd(i,O.LAST,S.now);off(i,O.F40,0x2000);}
          on(i,O.F40,0x400);off(i,O.F44,1);S.dirty=true;break;}
        case 27:break;case 28:t.a=p1;t.b=p2;break;
        case 30:t.a=p1;t.b=p2;t.c=b(i,O.SET)|b(i,O.STATE)<<8;t.d=w(i,O.SEQ);t.keep=uw(i,O.F40);sb(i,O.SET,6);if(p3===9996){sw(i,O.SEQ,1);S.sound(35,127,64,13);}else sw(i,O.SEQ,p3===9994||p3===9993?1:0);
          if(has(i,O.F40,0x2000)){sw(i,O.X,p1);sw(i,O.Y,p2);}off(i,O.F40,0x2400);S.dirty=true;face(i,0);frame(i,1,0,0,1);sd(i,O.LAST,S.now);break;
        case 32:{const k=S.pathIndex(p1);if(k!==NONE){const pt=S.world.paths[k],n=pt.points.length,s=has(i,O.PATHF,0x4000)?-1:1;let q=p2===NONE?w(i,O.POINT)+s:p2===ANY?w(i,O.POINT)-s:p2;if(q>=n)q=pt.loop?0:n-2;else if(q<0)q=pt.loop?n-1:1;p2=q;
            if(q>=0&&q<n){t.a=pt.points[q].x;t.b=pt.points[q].y;t.c=k;t.d=q;if(!has(i,O.F40,0x1000))frame(i,0,0,1,1);newRoute(t);t.gx=t.gy=0;if(b(i,O.CLASS)===0){sw(i,O.PATH,p1);sw(i,O.POINT,q);on(i,O.PATHF,0x8000);}}}break;}
        case 33:t.a=p1;t.b=p2;break;
        case 36:case 37:frame(i,0,code===36?17:18,0,1);t.c=p1;sd(i,O.LAST,S.now);break;
        default:{const g=target();if(g===NONE)act=0;frame(i,0,0,1,1);plain(g);}}
      /* as in the original, what became of the task for one of a name goes for the next of that name too */
      if(act!==code)code=act;t.state=act;t.doneFile=t.doneEntry=0;any=true;}
    return any;};

  /* ---- one step toward a place. Gives the way it went plus one, or less than nothing when something is in the way ---- */
  function stepTo(i,x,y,ref){const n=b(i,O.CLASS)===0&&npc(i),mx=n?w(i,O.SX):4,my=n?w(i,O.SY):4,px=w(i,O.X),py=w(i,O.Y);S.bumped=0;S.arrived=0;if(px===x&&py===y)return 0;let dx,dy,ax,ay,dir,other,alt=false;
    if(has(i,O.F44,0x80)){const q=S.toward(px,py,x,y,mx,my);dx=ax=clamp(q[0]-px,-mx,mx);dy=ay=clamp(q[1]-py,-my,my);let sx=sgn(x-px),sy=sgn(y-py);const X=Math.abs(x-px),Y=Math.abs(y-py);other=SIGN[(sx+1)*3+sy+1];if(X<=Y>>1)sx=0;else if(Y<=X>>1)sy=0;dir=SIGN[(sx+1)*3+sy+1];alt=dir!==other;}
    else{let k=(x<px?4:x>px?8:0)|(y<py?1:y>py?2:0);dx=clamp(x-px,-mx,mx);dy=clamp(y-py,-my,my);ax=dx;ay=dy;const cx=Math.abs(x-px)>mx,cy=Math.abs(y-py)>my;let k2=k;if(cy&&!cx){dx=0;k&=3;alt=true;}else if(cx&&!cy){dy=0;k&=12;alt=true;}dir=FACE[k];other=FACE[k2];}
    if(b(i,O.STATE)===1)frame(i,0,0,0,1);let tx=x,ty=y;if(ref!==NONE){ref&=0x7fff;tx=ty=-1;}if(has(i,O.F46,2))tx=ty=-1;
    const turns=S.pictureRows(i)>=4;let r=S.move(i,dy,dx,turns?dir:NONE,ty,tx);if(r<0&&alt&&!(S.bumped&&S.bumped===ref)){dir=other;r=S.move(i,ay,ax,turns?dir:NONE,ty,tx);}
    if(r===NONE)r=dir;if(S.arrived){if(b(i,O.STATE)===0)frame(i,0,1,0,1);if(r>=0)r++;}else if(r>=0){if(!has(i,O.F40,0x1000))frame(i,1,-1,1,1);sd(i,O.LAST,S.now);r++;}else frame(i,0,-1,1,1);S.stepDir=dir;return r;}
  S.stepTo=stepTo;const count=i=>npc(i)&&b(i,O.CLASS)===0?Math.trunc(80/Math.max(1,w(i,O.SX)+w(i,O.SY)>>1)):20;

  S.moveStep=i=>{const t=S.task[i],now=S.now;S.bumped=0;S.arrived=0;if(!(due(i)||t.avoid&0x8000||S.quick&&(w(i,O.WAIT)===3||w(i,O.WAIT)===6))||!t.state)return 0;let gx=0,gy=0,ref=NONE,pass=false;const px=w(i,O.X),py=w(i,O.Y);
    switch(t.state){
      case 11:case 31:case 34:{if(!S.used(t.a)){return 0;}const g=S.gap(S.boxState(i,0,0),S.boxState(t.a,0,0));ref=t.a;if(g.h<4&&g.v<4){const k=BACK[g.dir];gx=px+(4-g.h)*DX[k];gy=py+(4-g.v)*DY[k];t.hold=now+10;if(b(i,O.STATE))frame(i,0,0,0,1);}
        else if(g.h<16&&g.v<16||t.state===31){if(has(i,O.F44,2)){step(i,1);sd(i,O.LAST,now);}if(t.hold<now){if(!has(i,O.F44,2))frame(i,0,1,0,1);if(t.state===34)t.state=0;}if(t.route>=0)t.fresh=true;t.avoid=0;return i;}
        else{t.hold=now+10;if(b(i,O.STATE))frame(i,0,0,0,1);gx=w(t.a,O.X);gy=w(t.a,O.Y);}break;}
      case 13:if(!S.used(t.a))return -1;if(t.b===1)sw(i,O.Z,w(i,O.Z)+clamp(t.c-w(i,O.Z),-w(i,O.SY),w(i,O.SY)));gx=w(t.a,O.X);gy=w(t.a,O.Y);ref=t.a;break;
      case 15:gx=t.a;gy=t.b;if(t.c===2){const r=stepTo(i,gx,gy,NONE);if(r<0||S.arrived)drop(i);return r;}break;
      case 18:if(!S.used(t.c))return -1;gx=w(t.c,O.X)+t.a;gy=w(t.c,O.Y)+t.b;ref=t.c;break;
      case 25:{const k=t.a&7,dx=w(i,O.SX)*DX[k],dy=w(i,O.SY)*DY[k];t.b-=S.root(dx*dx+dy*dy);let r=S.move(i,dy,dx,NONE,-1,-1);if(t.b<=0)r=-1;if(r>=0){if(!has(i,O.F40,0x1000))frame(i,t.a&16?-1:1,-1,1,1);r++;}else frame(i,0,-1,1,1);sd(i,O.LAST,now);return r;}
      case 32:gx=t.a;gy=t.b;pass=!has(i,O.F44,0x4000);break;default:return 0;}
    const was=uw(i,O.F42);if(pass)on(i,O.F42,0x400c);const end=r=>{if(pass)sw(i,O.F42,was);return r;};if(t.route===-1)newRoute(t);const R=S.routes[t.route];let wp=null;
    if(!R){wp=[gx,gy];}/* no room for another route (ours): straight on */
    else{const own=has(i,O.F44,0x1000);
      if((gx!==t.gx||gy!==t.gy)&&!t.fresh){let ok=false;if(own){const p=S.route(px,py,gx,gy,uw(i,O.F42)&8,50,!(R.retry<now));if(p){R.n=p.length;R.at=0;R.pts=p;t.gx=gx;t.gy=gy;ok=true;}}if(!ok){t.fresh=true;t.avoid=0;R.retry=now+72;}}
      if(t.fresh){t.fresh=false;if((t.avoid&255)>2)on(i,O.F44,0x2000);
        else{const p=own?S.route(px,py,gx,gy,uw(i,O.F42)&8,50,false):null;if(p){R.n=p.length;R.at=0;R.pts=p;R.retry=now+72;t.gx=gx;t.gy=gy;wp=p[0];}
          else{let ok=false,q=[gx,gy];if(t.state===15){if(t.c===1)S.makeRoom(i,gx,gy,15);}else if(t.state!==32){if(S.sight(px,py,gx,gy,false))ok=true;else{q=[px,py];if(ref===8){const f=S.trailFollow(px,py,R.seen);R.seen=f.last;if(f.ok){ok=true;q=[f.x,f.y];}}}}
            if(!ok&&t.avoid===0){q=[gx,gy];ok=true;}if(ok){R.n=1;R.at=0;R.pts=[q];t.gx=gx;t.gy=gy;wp=q;}}}}
      else{wp=R.pts[R.at];const here=()=>{const q=S.box(i,0);return wp[0]>=q[1]&&wp[0]<q[3]&&wp[1]>=q[0]&&wp[1]<q[2];};
        if(!wp||px===wp[0]&&py===wp[1]||has(i,O.F44,0x200)&&here()){R.at++;if(R.at>=R.n){t.fresh=true;return end(0);}wp=R.pts[R.at]||wp;}}}
    let r=0,stuck=true;if(wp){r=stepTo(i,wp[0],wp[1],ref);if(r>=0||S.bumped&&S.bumped===ref)stuck=false;}
    if(stuck&&R){if(t.avoid===0){R.dir=wp?S.stepDir:S.facing(i);t.avoid=count(i);}
      else{let low=(t.avoid&255)-1;t.avoid=t.avoid&0x7f00|low&255;if(low===0){let ph=(t.avoid>>8)+1&3;if(R.dir<4)ph&=1;t.avoid=ph<<8|count(i);if(ph===0)R.dir=TURN[R.dir];}}
      let k=R.dir;const go=q=>{const f=uw(i,O.F44);off(i,O.F44,0x80);const v=stepTo(i,px0()+10*DX[q],py0()+10*DY[q],ref|0x8000);sw(i,O.F44,f);return v;},px0=()=>w(i,O.X),py0=()=>w(i,O.Y);
      if(has(i,O.F42,0x80)||(t.avoid&255)<2)r=go(k);else r=-3;
      if(has(i,O.F42,0x80))t.avoid=0;else if(r>0){if(r-1===k)t.avoid=0;}else{k=SIDE[t.avoid>>8&3][k];r=go(k);if(r<0)t.avoid|=0x8000;}
      if(t.route>=0)t.fresh=true;}
    else t.avoid=0;
    if(t.avoid===0)off(i,O.F44,0x2000);if(r<0&&has(i,O.F44,2)&&due(i)){step(i,1);sd(i,O.LAST,now);}return end(r);};

  /* ---- finding a way round: straight on along the line, and along the edge of what is in the way, first by one hand and then by the other ---- */
  const TU=[[1,2,3,0,1,2,3,0],[3,0,1,2,0,1,2,3]],DIR=(dx,dy)=>[[7,3,6],[0,0,2],[4,1,5]][dx+1][dy+1];
  S.route=(x0,y0,tx,ty,flag,max,straight)=>{x0>>=3;y0>>=3;const cx=tx>>3,cy=ty>>3,shut=(x,y)=>S.cell(S.walkA,x,y)||!flag&&S.cell(S.stand,x,y),see=(a,q)=>S.line(a[0],a[1],q[0],q[1],!!flag);
    const L=[];{let x=x0,y=y0,free=true,sx=0,sy=0;for(let n=0;n<2000&&L.length<50;n++){if(x===cx&&y===cy){L.push([x,y,sx,sy]);break;}sx=sgn(cx-x);sy=sgn(cy-y);const X=x+sx,Y=y+sy,c=shut(X,Y);if(c&&free){L.push([x,y,sx,sy]);free=false;}else if(!c&&!free){L.push([X,Y,sx,sy]);free=true;}x=X;y=Y;}}
    if(L.length===1&&L[0][0]===cx&&L[0][1]===cy)return [[cx*8,cy*8]];if(straight||!L.length)return null;
    for(let h=0;h<2;h++){let x=x0,y=y0,dx=sgn(cx-x),dy=sgn(cy-y),k=DIR(dx,dy),at=0,bounce=0,saved=0,follow=false,turns=0,c=h?0:1,ok=false;const out=[[x,y]],c0=c;let guard=0;
      const push=(a,q)=>{out.push([a,q]);return out.length<max;};
      run:while(guard++<20000){const old=[x,y];let hit=false,done=false;for(let i=at;i<L.length;i++)if(see(old,L[i])){at=i+1;x=L[i][0];y=L[i][1];dx=L[i][2];dy=L[i][3];k=DIR(dx,dy);hit=true;if(i===L.length-1)done=true;}
        if(hit){if(!push(old[0],old[1])||!push(x,y))break;if(done){ok=true;break;}c=c0;follow=false;bounce=0;}
        const X=x,Y=y;x+=dx;y+=dy;
        if(shut(x,y)){x=X;y=Y;const l=out[out.length-1];if((l[0]!==x||l[1]!==y)&&!push(x,y))break;bounce++;if(bounce<3){if(bounce===1)saved=k;else k=saved;k=TU[c][k];c^=1;}else if(bounce===3)k=BACK[saved];else if(saved<4){k=TU[c][saved];c^=1;bounce=0;}else break run;dx=DX[k];dy=DY[k];}
        else{const s=TU[h][k];if(!shut(x+DX[s],y+DY[s])){if(follow){if(!push(x,y))break;turns=0;k=s;dx=DX[k];dy=DY[k];}else{k=s;turns++;if(turns<=4){dx=DX[k];dy=DY[k];}else if(turns<=8){dx=dy=0;}else break;}c=c0;follow=false;}
          else{bounce=0;follow=true;if(!dx&&!dy){dx=DX[k];dy=DY[k];}}}}
      if(!ok)continue;const n=out.length;let W=1,r=2;while(r<n){const a=out[W-1];let p=out[r];for(let q=r;q<n;q++)if(see(a,out[q])){r=q;p=out[q];}out[W]=p;r++;W++;}
      return out.slice(0,Math.min(W,30)).map(q=>[q[0]*8,q[1]*8]);}
    return null;};

  /* ---- hooks ---- */
  S.fire=function*(i,slot){if(i===NONE||!S.used(i))return;const o=kind[i]===3?4:80+(slot-1)*14,f=uw(i,o);if(f&0x1000&&kind[i]!==3)return;const file=f&0xfff,e=w(i,o+2),h=uw(i,o+4)&0xfff;if((file||h)&&slot===3&&S.reg.other<1000&&S.used(S.reg.other))S.fromSide=four(S.reg.other);
    if(file){S.reg.me=i;S.about(i);yield* S.run(file,e);}if(h&&!S.changed&&S.used(i))yield* S.handler(h,i,slot);};
  S.handler=function*(n,i,e){const f=S.H[n];if(!f){return;}const g=f(i,e);if(g&&g.next)yield* g;};

  /* a blow: everything in reach of thing i's striking box gets its "hit" hook */
  S.blow=function*(i,file,entry,filter,mode){if(!S.used(i))return;const q=S.box(i,2),body=mode&1?q:S.boxState(i,0,0),f=four(i);if(!(mode&1)&&body[2]-body[0]>4){body[0]+=2;body[2]-=2;}let any=false;
    for(const o of S.struck(i,q,f===1||f===3?1:0,uw(i,O.F40)&96,body,filter||0)){if(!S.used(o)||kind[o]===4)continue;if(file){S.reg.other=o;S.reg.me=i;S.about(i);yield* S.run(file,entry);if(S.changed)return;}
      if(!any&&i===8)S.sound(1,127,64,4);any=true;S.reg.other=i;S.vars.GN[14]=1;yield* S.fire(o,3);if(S.changed||!S.used(i))return;}
    if(!any&&file){S.reg.other=NONE;S.reg.me=i;S.about(i);yield* S.run(file,entry);}};

  function lineUp(i,g,mx,my){const f=four(i),B=S.boxState(g,0,0),r=S.relState(i,2,2),hw=r[3]-r[1]>>1,tw=B[3]-B[1]>>1;let x,y;if(f===0||f===2)x=B[1]+tw-r[1]-hw;else x=f===1?B[1]+1-r[3]:B[3]-2-r[1];y=f===0?B[2]-2-r[0]:f===2?B[0]+1-r[2]:B[2]-r[2];
    let ok=true;const c=(v,m)=>{if(v<-m){ok=false;return -m;}if(v>m){ok=false;return m;}return v;},dx=c(x-w(i,O.X),mx),dy=c(y-w(i,O.Y),my);if(!due(i))return false;sd(i,O.LAST,S.now);if(S.move(i,dy,dx,NONE,-1,-1)<0)ok=true;step(i,1);return ok;}

  /* ---- carrying a task on ---- */
  const seen=(i,m)=>{if(S.more&&m===40)return S.more(w(i,O.X),w(i,O.Y),m);const V=S.view;return w(i,O.X)>=S.cam.x-m&&w(i,O.X)<S.cam.x+V.w+m&&w(i,O.Y)>=S.cam.y-m&&w(i,O.Y)<S.cam.y+V.h+m;};S.onScreen=seen;
  S.tick=function*(i){const t=S.task[i];if(has(i,O.F40,0x400)&&t.state!==26)return;const m138=uw(i,O.F138);if(m138&2&&!seen(i,40))return;const was42=uw(i,O.F42);
    if(t.in&&S.within(i,t.in.who,t.in.r,t.in.blind)){const q=t.in;S.reg.other=q.who>=0?q.who:S.found;t.in=null;yield* S.trigger(i,q.file,q.entry);if(S.changed||!S.used(i))return;}
    if(t.out&&!S.within(i,t.out.who,t.out.r,t.out.blind)){const q=t.out;S.reg.other=S.find(q.who);t.out=null;yield* S.trigger(i,q.file,q.entry);if(S.changed||!S.used(i))return;}
    const now=S.now,st=t.state;let idle=false,wait24=false;
    switch(st){
      case 0:if(!(uw(i,80)&0xfff)&&!(uw(i,84)&0xfff))return;idle=true;break;
      case 11:case 31:S.moveStep(i);break;case 34:S.moveStep(i);if(!t.state)drop(i);break;case 25:if(S.moveStep(i)<0)drop(i);break;
      case 15:if(w(i,O.X)===t.a&&w(i,O.Y)===t.b)drop(i);else S.moveStep(i);break;
      case 13:case 18:yield* closeIn(i,t);break;
      case 39:yield* S.blow(i,0,0,0,1);if(S.changed||!S.used(i))return;t.state=20;
      case 20:if(w(i,O.FRAME)===t.d){if(!(t.c&2))drop(i);else if(due(i)){sd(i,O.LAST,now);on(i,O.F40,0x2000);frame(i,0,NONE,1,1);t.c&=~2;if(t.a&32)sb(i,O.TRIG,b(i,O.TRIG)|0x40);}}
        else if(due(i)){sd(i,O.LAST,now);face(i,t.b);frame(i,t.c&1?1:-1,t.a>=NONE?NONE:t.a&31,1,1);if(t.a&32)sb(i,O.TRIG,b(i,O.TRIG)|0x40);if(t.a&64)yield* S.blow(i,0,0,0,1);}break;
      case 21:yield* strike(i,t);break;case 23:S.riders=true;break;
      case 24:wait24=true;if(t.a+t.start<now){drop(i);yield* S.trigger(i,t.b===255?999:t.b,t.c);}break;
      case 26:if(t.c&0xf0){const e=t.a;if(!S.used(e)){endOfDeath(i);break;}if(w(e,O.WAIT)+d(e,O.LAST)<=now){sd(e,O.LAST,now);if(w(e,O.FRAME)!==S.frames(e)-1){step(e,1);if(has(e,O.PIC,0x4000))on(i,O.F40,0x2000);}else endOfDeath(i);}}
        else if(now-d(i,O.LAST)>(w(i,O.SEQ)===2?2:8)){sd(i,O.LAST,now);if(w(i,O.FRAME)!==S.frames(i)-1)step(i,1);else endOfDeath(i);}if(!S.used(i))return;break;
      case 28:if(now-d(i,O.LAST)>8){if(w(i,O.FRAME)===1){drop(i);break;}sd(i,O.LAST,now);const f=four(i),q=t.b===4?-1:1,L=t.a;S.move(i,f===0?8*q:f===2?-8*q:0,f===1?-8*q:f===3?8*q:0,NONE,-1,-1);step(i,1);
        if(w(i,O.FRAME)===1&&S.used(L)){face(L,S.facing(L)===0?1:0);S.sound(w(L,132)||76,127,64,NONE);frame(L,0,NONE,1,1);S.reg.other=i;S.vars.GN[14]=0;yield* S.fire(L,3);}}break;
      case 30:if(now-d(i,O.LAST)>8){sd(i,O.LAST,now);if(w(i,O.FRAME)!==S.frames(i)-1)step(i,1);else if(w(i,O.X)===t.a&&w(i,O.Y)===t.b||t.a===NONE){if(t.a===NONE)on(i,O.F40,0x2400);S.dirty=true;sw(i,O.F40,uw(i,O.F40)&0x2480|t.keep&0x7f);sb(i,O.SET,t.c&255);sw(i,O.SEQ,t.d);frame(i,0,t.c>>8&255,0,1);drop(i);}
          else{sw(i,O.X,t.a);sw(i,O.Y,t.b);frame(i,0,NONE,0,1);S.sound(35,127,64,13);}}break;
      case 32:{let there=w(i,O.X)===t.a&&w(i,O.Y)===t.b;if(!there&&t.avoid&&has(i,O.F44,0x200)){const q=S.box(i,0);there=t.a>=q[1]&&t.a<q[3]&&t.b>=q[0]&&t.b<q[2];}if(!there){S.arrived=0;S.moveStep(i);there=!!S.arrived&&!has(i,O.F44,0x4000);}
        if(there){const pt=S.world.paths[t.c],q=pt&&pt.points[t.d];if(b(i,O.CLASS)===0)off(i,O.PATHF,0x8000);drop(i);if(!q)break;yield* S.trigger(i,q.file,q.entry);if(S.changed||!S.used(i))return;if(q.action)yield* arrive(i,pt,q);}break;}
      case 33:{const g=S.find(t.a);if(g!==NONE&&S.used(g)&&(t.b===1&&four(g)===1||t.b===0&&four(g)===0))drop(i);break;}
      case 36:case 37:if(due(i)){const last=S.frames(i)-1;if(w(i,O.FRAME)===last)drop(i);else{sd(i,O.LAST,now);step(i,1);if(w(i,O.FRAME)===last>>1){S.reg.other=i;S.vars.GN[14]=10;yield* S.fire(t.c,3);}}}break;
      case 35:S.riders=true;yield* S.effectTick(i);return;case 38:yield* S.effectTick(i);return;}
    if(S.changed||!S.used(i))return;
    if(idle||t.state===24&&was42&0x2000){if(uw(i,80)&0x1000)return;const file=t.state===24?0:uw(i,80)&0xfff,h=uw(i,84)&0xfff;if(!(m138&1)&&!seen(i,40))return;if(file)yield* S.trigger(i,file,w(i,82));if(h&&!S.changed&&S.used(i))yield* S.handler(h,i,1);return;}
    if(t.state===0){yield* S.trigger(i,t.doneFile===255?999:t.doneFile,t.doneEntry);if(S.changed||!S.used(i))return;if(t.state===0&&b(i,O.CLASS)===0&&b(i,O.STATE)===0&&!(uw(i,84)&0xfff))frame(i,0,1,1,1);}};

  function*closeIn(i,t){const hit=t.state===18,g=hit?t.c:t.a;if(!S.used(g)){drop(i);return;}const f=four(i),mine=()=>hit?S.boxState(i,2,2):S.box(i,0),B=S.boxState(g,0,0);let q=S.gap(mine(),B),pd=q.dir,xg=q.h;if(hit){pd=S.gap(S.boxState(i,0,0),B,true).dir;if(pd!==f)xg=1;}
    let ready=0,rx=0,ry=0;if(q.v<=0&&xg<=0){rx=w(i,O.SX);ry=w(i,O.SY);ready=2;}else{const x=w(i,O.X),y=w(i,O.Y);S.moveStep(i);if(S.bumped&&S.bumped===g){ready=1;if(hit){rx=w(i,O.SX)-Math.abs(w(i,O.X)-x)+1;ry=w(i,O.SY)-Math.abs(w(i,O.Y)-y)+1;sd(i,O.LAST,0);pd=S.gap(S.boxState(i,0,0),B).dir;}}}
    if(!ready)return;
    if(hit){if(S.now>d(i,O.READY)){const F=four(i);if(F!==pd&&pd!==BACK[F])face(i,pd);if(lineUp(i,g,rx,ry)){drop(i);if(t.d){S.reg.me=i;S.reg.other=g;S.about(i);yield* S.run(t.d,t.d2||0);}}}else if(has(i,O.F44,2)&&due(i)){step(i,1);sd(i,O.LAST,S.now);}return;}
    if(t.b!==1){drop(i);return;}if(t.c===w(i,O.Z)){drop(i);return;}if(ready===2&&due(i)){sd(i,O.LAST,S.now);sw(i,O.Z,w(i,O.Z)+clamp(t.c-w(i,O.Z),-w(i,O.SY),w(i,O.SY)));frame(i,has(i,O.F44,2)?1:0,NONE,1,1);}}

  function*strike(i,t){const a=b(i,O.STATE),now=S.now;if(!(a>=2&&a<=5||a===21))return;if(uw(i,O.SPELL)&0x4000){if(now-d(i,O.LAST)>2*w(i,O.COOL)){sd(i,O.LAST,now);off(i,O.SPELL,0xc000);frame(i,0,1,0,1);drop(i);S.reg.other=NONE;yield* S.trigger(i,t.b,t.c);}return;}
    if(now-d(i,O.LAST)<=w(i,O.ATTACK))return;sd(i,O.LAST,now);const last=S.frames(i)-1;if(w(i,O.FRAME)===Math.max(last-1,0)){sd(i,O.READY,now+w(i,O.COOL));if(a===5||a===21||a===3&&uw(i,O.SPELL)&0x8000)S.release(i);else{sw(i,O.SPELL,0);yield* S.blow(i,t.b,t.c,t.d,0);if(S.changed||!S.used(i))return;}}
    if(w(i,O.FRAME)===last)drop(i);else step(i,1);}

  /* those that ride on another thing, or are worn by it */
  S.attach=()=>{for(let p=0;p<S.list.length;p++){/* the live list, as in the original: a thing that changes places while it is carried can be passed over or met twice */let i=S.list[p].i;if(!S.used(i))continue;const t=S.task[i];if(t.state!==23&&t.state!==35||has(i,O.F40,0x400)||!S.used(t.c))continue;const M=t.c;let dx=t.a,dy=t.b,fl=t.d;
      if(w(M,O.X)-w(i,O.X)===dx&&w(M,O.Y)-w(i,O.Y)===dy&&!(fl&1&&S.facing(i)!==S.facing(M))&&!(fl&2&&w(i,O.FRAME)!==w(M,O.FRAME)))continue;if(fl&0x8000){t.d=fl&0x7fff;continue;}
      for(let n=0;n<20;n++){if(fl&1)sw(i,O.F40,uw(i,O.F40)&0xfff8|S.facing(M));sw(i,O.X,w(M,O.X)+dx);sw(i,O.Y,w(M,O.Y)+dy);if(fl&2)frame(i,w(M,O.FRAME),NONE,0,1);else frame(i,0,NONE,1,1);if(t.state!==35)break;const nx=w(i,O.NEXT);if(nx===NONE||!S.used(nx))break;i=nx;dx=w(i,90);dy=w(i,92);}}
    S.riders=false;};

  /* ---- walks along the paths of a world ---- */
  const nextPoint=S.nextPoint=i=>{const k=S.pathIndex(w(i,O.PATH));if(k===NONE)return;const P=S.world.paths[k],n=P.points.length;let q=w(i,O.POINT),s=has(i,O.PATHF,0x4000)?-1:1;const a=P.points[q]&&P.points[q].action;if(a===2||a===4)s=S.random(10)&1?1:-1;q+=s;if(q>=n){if(P.loop)q=0;else{q-=2;s=-1;}}else if(q<0){if(P.loop)q=n-1;else{q+=2;s=1;}}S.set(i,O.PATHF,0x4000,s!==1);S.act(i,32,w(i,O.PATH),q,0,0);};
  const samePoint=i=>{const P=S.pathOf(w(i,O.PATH));if(!P)return;let q=w(i,O.POINT);if(q>=P.points.length)q=0;else if(q<0)q=P.points.length-1;S.act(i,32,w(i,O.PATH),q,0,0);};
  function*arrive(i,P,q){const N=S.vars.GN,back=has(i,O.PATHF,0x4000);
    if(q.action===1||q.action===2){if(q.a){frame(i,0,1,1,1);S.act(i,24,q.a,999,19,0);}else nextPoint(i);}
    else if(q.action===3||q.action===4){frame(i,0,1,1,1);S.act(i,24,q.a+S.random(q.b-q.a),999,19,0);}
    else if(q.action===5||q.action===6){const g=S.find(q.a);S.reg.other=i;S.reg.me=g;if(q.action===5?back:!back){if(q.b===0){N[14]=2;yield* S.fire(g,3);}if(!S.changed&&S.used(i))nextPoint(i);}else{N[14]=3;yield* S.fire(g,3);if(!S.changed&&S.used(i)){S.act(i,33,g,1,0,0);S.task[i].doneFile=255;S.task[i].doneEntry=19;}}}
    else if(q.action===7){const g=S.find(q.a);S.reg.other=i;S.reg.me=g;if(q.b===0){N[14]=2;yield* S.fire(g,3);}}
    else if(q.action===8){if(q.b===NONE){let r;do r=S.random(P.points.length+1);while(r===w(i,O.POINT));sw(i,O.POINT,r);}else sw(i,O.POINT,q.b);if(q.a){frame(i,0,1,1,1);S.act(i,24,q.a,999,23,0);}else samePoint(i);}}

  /* ---- built-in behaviours of things. The original keeps them in a numbered table; a thing's hook names one ---- */
  const ready=i=>S.now>d(i,O.LAST)+w(i,O.WAIT),A=90,B=92,DIRN=86,stamp=i=>sd(i,O.LAST,S.now),show=(i,v)=>{if(v)off(i,O.F40,0x2080);else on(i,O.F40,0x2080);};
  const live=i=>{const f=w(i,O.FRAME);if(w(i,A)<=f&&f<=w(i,B))sb(i,O.TRIG,b(i,O.TRIG)|0x40);};
  const pingpong=(i,bottom)=>{const last=S.frames(i)-1;if(d(i,DIRN)===0){if(w(i,O.FRAME)>=last){step(i,-1);sd(i,DIRN,1);}else step(i,1);}else if(w(i,O.FRAME)<=0){bottom();sd(i,DIRN,0);}else step(i,-1);};
  const pause=(i,e,flags)=>{if(e===0){stamp(i);return;}if(e!==1)return;const now=S.now,act=()=>{if(flags&2)S.moveOut(8,0,i,-1,w(i,104),false);};if(uw(i,A)&0x8000){if(now>d(i,O.LAST)+(uw(i,A)&0x7fff)){off(i,A,0x8000);sd(i,DIRN,0);}else return;}else if(uw(i,B)&0x8000){if(now>d(i,O.LAST)+(uw(i,B)&0x7fff)){off(i,B,0x8000);sd(i,DIRN,1);}else return;}
    if(!ready(i))return;const last=S.frames(i)-1;if(d(i,DIRN)===0){if(flags&1&&has(i,O.F40,0x2000)){show(i,1);frame(i,0,-1,1,1);act();}else{if(w(i,O.FRAME)<last){step(i,1);act();}if(w(i,O.FRAME)===last)on(i,B,0x8000);}}
    else if(w(i,O.FRAME)>0){step(i,-1);act();if(w(i,O.FRAME)===0&&!(flags&1))on(i,A,0x8000);}else{if(flags&1&&!has(i,O.F40,0x2000))show(i,0);on(i,A,0x8000);}stamp(i);};
  const inRing=(i,r)=>(w(i,O.X)-w(8,O.X))**2+(w(i,O.Y)-w(8,O.Y))**2<=r*r;
  S.H={
    1:(i,e)=>{if(e===0)stamp(i);else if(e===1&&ready(i)){stamp(i);step(i,1);}},
    2:(i,e)=>{if(e===0){stamp(i);off(i,A,0x8000);}else if(e===1){if(uw(i,A)&0x8000){if(S.now>d(i,O.LAST)+(uw(i,A)&0x7fff)){step(i,1);stamp(i);off(i,A,0x8000);}}else if(ready(i)){stamp(i);step(i,1);if(w(i,O.FRAME)===0)on(i,A,0x8000);}}},
    3:(i,e)=>{if(e===0)stamp(i);else if(e===1&&ready(i)){stamp(i);pingpong(i,()=>step(i,1));}},
    4:(i,e)=>pause(i,e,0),5:(i,e)=>pause(i,e,1),14:(i,e)=>pause(i,e,3),
    10:(i,e)=>{if(e===0)stamp(i);else if(e===1&&ready(i)){stamp(i);const a=w(i,A),z=w(i,B),f=w(i,O.FRAME);if(a<=z){if(f<a||f>=z)frame(i,a,-1,0,0);else step(i,1);}else if(f>a||f<=z)frame(i,a,-1,0,0);else step(i,-1);}},
    11:(i,e)=>{if(e===0)stamp(i);else if(e===1&&ready(i)){stamp(i);const last=S.frames(i)-1,f=w(i,O.FRAME);if(d(i,DIRN)===0){if(f>=last){step(i,-1);sd(i,DIRN,1);}else if(has(i,O.F40,0x2000))show(i,1);else step(i,1);}else if(f<=0){if(!has(i,O.F40,0x2000))show(i,0);sd(i,DIRN,0);}else step(i,-1);live(i);}},
    12:(i,e)=>{if(e===0)stamp(i);else if(e===1&&ready(i)){stamp(i);pingpong(i,()=>step(i,1));live(i);}},
    13:function*(i,e){if(e===0){stamp(i);return;}if(e!==1||!ready(i))return;stamp(i);pingpong(i,()=>on(i,80,0x1000));if(w(i,A)&&w(i,B))live(i);if(w(i,O.FRAME)===w(i,120)&&d(i,DIRN)===d(i,114)){if(w(i,118)){const g=S.find(-w(i,118));if(g!==NONE&&kind[g]!==3)off(g,80,0x1000);}if(w(i,104))yield* S.run(w(i,104),w(i,106));}},
    15:function*(i,e){if(e!==1||!inRing(i,w(i,A)))return;if(w(i,B)&&inRing(i,w(i,B))){sw(i,84,uw(i,84)&0xf000);yield* S.trigger(i,110,20);return;}const it=w(i,O.BAG1);if(it===NONE)return;face(i,S.dirTo(i,8));if(!w(it,150))sw(it,150,Math.trunc(w(i,A)/10));sw(it,158,999);sw(it,160,16);sw(it,156,13);S.act(i,21,NONE,0,0,0);on(i,80,0x1000);},
    16:(i,e)=>{if(e!==1||kind[i]!==2)return;const o=w(i,O.OWNER);if(o===NONE||kind[o]!==1||(uw(o,84)&0xfff)!==15)return;off(o,80,0x1000);if(w(o,86))S.act(o,24,w(o,86),0,0,0);},
    17:function*(i,e){if(e!==1||kind[i]!==1)return;S.reg.found=i;sw(i,84,uw(i,84)&0xf000);yield* S.trigger(i,110,8);},
    18:function*(i,e){if(e!==1||kind[i]!==1||!inRing(i,w(i,A)))return;S.reg.found=i;sw(i,84,uw(i,84)&0xf000);const f=w(i,B),n=w(i,86);yield* S.trigger(i,110,44);if(f&&!S.changed)yield* S.trigger(i,f,n);},
    19:i=>nextPoint(i),20:(i,e)=>{if(e===1){sw(i,84,0);S.act(i,32,-w(i,90),w(i,92),0,0);}},23:i=>samePoint(i),
    21:(i,e)=>{if(e!==1||!ready(i))return;if(w(i,O.Z)>0){stamp(i);sd(i,90,d(i,90)+d(i,86)|0);sd(i,104,d(i,104)+d(i,114)|0);sw(i,O.X,d(i,90)>>16);sw(i,O.Z,d(i,104)>>16);step(i,1);sd(i,114,Math.max(d(i,114)-0x5000,-0x50000));const v=d(i,86);sd(i,86,v>0?Math.max(0,v-0x1000):Math.min(0,v+0x1000));}
      else if(S.random(100)<50){S.remove(i);S.bits--;}else{sw(i,84,22);sw(i,O.WAIT,20);stamp(i);sw(i,O.F40,uw(i,O.F40)&0xffe7|8);frame(i,0,7,0,1);}},
    22:(i,e)=>{if(e!==1||!ready(i))return;step(i,1);if(w(i,O.FRAME)===0){S.remove(i);S.bits--;}}};
  S.bits=0;
  /* small pieces flying off a thing */
  S.spray=(at,n,look)=>{at=S.find(at);if(at===NONE||kind[at]===3)return;const x=w(at,O.X),y=w(at,O.Y)+w(at,O.H)-w(at,O.HY),q=S.screenBox(at),z=w(at,O.Z)+(q[2]-q[0]>>1);if(!(x>=S.cam.x-40&&x<S.cam.x+S.view.w+40&&y>=S.cam.y-40&&y<S.cam.y+S.view.h+40))return;let own=0,ang=0,quad=0;for(let i=16;i<64;i++)if(kind[i]===2&&w(i,O.OWNER)===at&&b(i,O.SORT)===8)own++;
    const c=a=>Math.round(65536*Math.cos(a*Math.PI/180)),mul=(a,k)=>Math.floor(a*k/65536);
    for(let k=0;k<n&&S.bits<30&&own<5;k++){const o=S.makeSprite(5,0,2,0);if(o===NONE)continue;S.bits++;own++;on(o,O.F40,0x280);on(o,O.F44,12);sw(o,84,21);sb(o,O.SORT,8);sw(o,O.OWNER,at);const sx=quad===1||quad===2?-1:1,sy=quad>=2?-1:1,sp=()=>S.random(3)<<16|S.random(0xffff);const vx=mul(sp(),c(ang))*sx,vz=mul(sp(),c(90-ang))*sy;
      sw(o,O.X,x);sw(o,O.Y,y);sw(o,O.Z,z);sw(o,O.WAIT,2);sw(o,O.FRAME,S.random(5));sb(o,O.SET,6);sw(o,O.SEQ,look+3);sd(o,86,vx);sd(o,90,x<<16);sd(o,114,vz);sd(o,118,y<<16);sd(o,100,0);sd(o,104,z<<16);frame(o,0,6,1,1);ang+=50;if(ang>90){ang-=90;quad=quad+1&3;}}};

  /* ---- regions, plates and roofs ---- */
  S.lists=()=>{S.dirty=false;S.actors=[];S.zones=[];S.plates=[];S.glass=[];for(let i=0;i<1000;i++){const k=kind[i];if((k===1||k===2)&&!has(i,O.F40,0x400)){S.actors.push(i);if(k===2&&(b(i,O.SORT)===1||b(i,O.SORT)===4))S.plates.push(i);}if((k===1||k===2)&&has(i,O.F42,16)&&!has(i,O.F40,0x400)||k===3&&!(b(i,2)&8))S.zones.push(i);if((k===2||k===4)&&b(i,O.SORT)===6)S.glass.push(i);}};
  S.roof=(mode,group,keep)=>{S.vars.GN[19]=0;for(const e of S.list.slice()){const i=e.i;if(b(i,O.SORT)!==2||w(i,O.GROUP4)!==group)continue;if(mode===0)on(i,O.F40,0x2400);else if(mode===1)off(i,O.F40,0x2400);S.dirty=true;S.vars.GN[19]=group;if(keep)continue;
      let q;if(b(i,O.SET)===127)q=S.screenBox(i);else{const sq=S.seqOf(i),y=w(i,O.Y)-w(i,O.Z),x=w(i,O.X);if(sq&&sq.count)q=S.rel(i,0);else{const P=S.picture(b(i,O.SET),uw(i,O.PIC)&0x3fff);q=[P.hy,P.hx,P.h+P.hy,P.span+P.hx];/* of a picture in pieces, only the solid ones hide the ground (game) */const l=P.type===9&&P.parts?P.parts.filter(p=>S.picture(b(i,O.SET),p.n).type===0):[];if(l.length){q=[Math.min(...l.map(p=>p.dy))+P.hy,Math.min(...l.map(p=>p.dx))+P.hx,Math.max(...l.map(p=>p.dy))+16+P.hy,Math.max(...l.map(p=>p.dx))+16+P.hx];}}q=[q[0]+y,q[1]+x,q[2]+y,q[3]+x];}
      const up=v=>v&15?(v&0xfff0)+16:v,y0=up(q[0])>>4,x0=up(q[1])>>4,y1=q[2]>>4,x1=q[3]>>4;S.world.map.shut(y0,x0,y1,x1,mode!==0);
      for(const k of S.list){const o=k.i;if(kind[o]!==4&&!(kind[o]===2&&w(o,O.OWNER)===NONE)||b(o,O.SORT)===7)continue;const c=S.screenBox(o);if(c[0]>=q[0]&&c[2]<q[2]&&c[1]>=q[1]&&c[3]<q[3])S.set(o,O.F40,0x100,mode!==0);}}};
  const zoneAct=(n,state,i)=>{if(n===1){if(state===1)S.roof(0,w(i,14),w(i,16));else if(state===3||state===4)S.roof(1,w(i,14),w(i,16));}};
  S.zonesFresh=()=>{S.vars.GN[19]=0;for(let i=0;i<1000;i++){if(kind[i]===3){sb(i,2,b(i,2)&252);zoneAct(uw(i,8)&0xfff,4,i);}else if((kind[i]===1||kind[i]===2)&&has(i,O.F42,16)){sb(i,O.TRIG,b(i,O.TRIG)&252);zoneAct(uw(i,98)&0xfff,4,i);}}};
  S.zone=function*(a,type){if(b(a,O.CLASS)!==0)return;const q=S.boxState(a,0,0),cx=q[1]+(q[3]-q[1]>>1),cy=q[0]+(q[2]-q[0]>>1),was=w(a,O.REGION),bit=1<<type;let at=was;
    for(const i of S.zones.slice()){if(!S.used(i))continue;const r=kind[i]===3,F=uw(i,r?4:94);if(S.fight&&F&0x2000||!r&&has(i,O.F40,0x80))continue;if(!(F&0x8000&&type===0||F&0x4000&&type===1))continue;const c=r?[w(i,18),w(i,20),w(i,22),w(i,24)]:S.box(i,0),o=r?2:49,m=b(i,o),inside=cx>=c[1]&&cx<c[3]&&cy>=c[0]&&cy<c[2],had=a===8?!!(m&bit):was===i,state=inside?(had?2:1):had?3:0;
      if(state&&m&16<<state){const file=F&0xfff,e=w(i,r?6:96),h=uw(i,r?8:98)&0xfff;if(file){S.reg.other=a;S.reg.me=i;S.reg.anim=state;S.reg.x=c[1];S.reg.y=c[0];S.reg.frame=r?0:w(i,O.FRAME);yield* S.run(file,e);}if(S.changed)return;if(h)zoneAct(h,state,i);if(!S.used(i))continue;}
      if(state===1||state===2){sb(i,o,b(i,o)|bit);at=i;}else if(state===3){sb(i,o,b(i,o)&~bit);if(at===was)at=0;}}
    if(S.used(a))sw(a,O.REGION,at);};
  S.bump=function*(a){const o=S.bumped;if(!o||!S.used(o))return;if(o===8){S.reg.other=8;yield* S.fire(a,2);}else if(uw(o,94)&(a===8?0x8000:0x4000)){S.reg.other=a;yield* S.fire(o,2);}};
  S.press=function*(){for(const i of S.plates.slice()){if(!S.used(i))continue;const so=b(i,O.SORT),F=uw(i,108);if(has(i,O.F40,0x400)||F&0x1000)continue;const p=w(i,O.SLOT),q=S.box(i,0),lev=uw(i,O.F40)&96;let who=NONE;const on1=o=>o!==i&&(uw(o,O.F40)&96)===lev&&!has(o,O.F40,0x400)&&S.touches(q,o);
      if(so===4&&F&0x8000&&!(F&0x4000)){if(on1(8))who=8;}else for(const e of S.list){if(e.key<q[0]-30||e.key>q[2]+30)continue;const o=e.i;if(kind[o]===1?(o===8?!(F&0x8000):!(F&0x4000)):so===4||!w(o,148))continue;if(on1(o)){who=o;break;}}
      if(who!==NONE?w(i,118)<1:w(i,118)>0){sw(i,118,who!==NONE?1:0);frame(i,who!==NONE?1:0,NONE,0,1);S.reg.other=who;S.vars.GN[14]=0;yield* S.fire(i,3);if(S.changed)return;}}};

  /* ---- the script's calls into the game ---- */
  S.special=(code,o,a,c,M)=>{const N=S.vars.GN,L=S.vars.GL,i=S.find(o),ok=i!==NONE&&S.used(i);
    switch(code){
      case 1:case 2:S.later={file:a,entry:c&0x7fff,dark:code===2};return 1;
      case 3:for(const k of S.each12(o))if(npc(k)){sw(k,220,w(k,162));sw(k,222,w(k,164));if(a)sw(k,162,a);if(c)sw(k,164,c);}return 1;case 4:for(const k of S.each12(o))if(npc(k)){sw(k,162,w(k,220));sw(k,164,w(k,222));}return 1;
      case 5:if(ok)S.poison(i,a,c);return 1;
      case 6:{const old=N[7];N[7]=a;L[2]=S.now;if(!old){N[9]=w(8,54);N[10]=w(8,196);}else{sw(8,54,N[9]);sw(8,196,N[10]);}sw(8,54,w(8,54)+c);sw(8,196,w(8,196)+c);return 1;}
      case 7:if(i!==8&&ok){N[11]=a;sb(8,12,b(i,12));sw(8,16,w(i,16));}else{N[11]=0;sb(8,12,0);sw(8,16,0);}frame(8,0,-1,1,1);return 1;
      case 8:S.quiet=a?S.quiet&~2:S.quiet|2;return 1;case 9:if(o===-4000)S.act(o,23,8,1);else if(o===-4001)S.act(o,23,-200,1);return 1;
      case 10:return ok?S.moveOut(8,0,i,-1,a,kind[i]===3):0;
      case 11:for(const k of S.each12(o))if(npc(k)){if(a===1)face(k,w(k,228)&7);else{sw(k,40,w(k,228));sw(k,10,w(k,224));sw(k,8,w(k,226));frame(k,b(k,230),b(k,231),0,1);}}return 1;
      case 12:for(const k of S.each12(o))if(npc(k)){sw(k,224,w(k,10));sw(k,226,w(k,8));sw(k,228,w(k,40));sb(k,230,b(k,18));sb(k,231,b(k,13));}return 1;
      case 13:S.act(o,25,a,c);return 1;
      case 14:{const l=S.each(o).filter(k=>kind[k]!==3);for(const k of l)on(k,40,0x2400);S.dirty=true;let max=Math.min(c,l.length),min=Math.min(a,max);if(!l.length||!max)return 1;let n=min+S.random(max-min+1);while(n>0)for(const k of l){if(!n)break;if(S.random(10)<5){off(k,40,0x2400);n--;}}return 1;}
      case 15:{let q=[0,0,S.mapH,S.mapW];if(ok&&i!==0)q=kind[i]===3?[w(i,18),w(i,20),w(i,22),w(i,24)]:S.box(i,a);for(let k=0;k<4;k++)N[15+k]=q[k];return 1;}
      case 17:return ok&&kind[i]!==3?uw(i,84)&0xfff:0;case 18:for(let k=0;k<1000;k++)if(kind[k]===2&&w(k,164)===i&&b(k,12)===5)S.destroy(k);return 1;
      case 19:return ok&&npc(i)&&S.now>=d(i,200)?1:0;case 20:S.occupy();return 1;case 21:S.pose(o,1,a,c,1);return 1;case 22:{if(!ok)return 0;const q=S.screenBox(i);return q[3]>=S.cam.x-a&&q[1]<S.cam.x+a+S.view.w&&q[2]>=S.cam.y-a&&q[0]<S.cam.y+a+S.view.h?1:0;}
      case 23:{const n=a||3;if(n>4||!ok)return 1;S.kept=S.saveRegs();const f=kind[i]===3?4:80+(n-1)*14,file=uw(i,f)&0xfff;if(!file)return 1;S.reg.me=i;return {call:[file,w(i,f+2)]};}
      case 24:{const m=S.reg.me;if(!S.used(m))return 1;const q=kind[m]===3?[w(m,18),w(m,20),w(m,22),w(m,24)]:S.screenBox(m);for(const k of S.each12(o)){const p=S.screenBox(k);if(p[0]>=q[0]&&p[2]<q[2]&&p[1]>=q[1]&&p[3]<q[3])S.set(k,40,0x400,a);}S.dirty=true;return 1;}
      case 26:if(S.kept)S.loadRegs(S.kept);return 1;case 27:{const k=S.reg.found;if(ok&&S.used(k)&&kind[k]!==3){sw(k,10,w(k,10)-a+w(i,10));sw(k,8,w(k,8)-c+w(i,8));frame(k,0,-1,1,1);}return 1;}
      case 28:return S.act(o,31,8)?1:0;case 29:return S.act(o,15,a,c,1)?1:0;case 30:if(ok){if(!c)S.unstick(i,a);else S.makeRoom(i,w(i,10),w(i,8),a);}return 1;
      case 31:case 32:S.roof(code-31,a,c);return 1;case 33:return S.act(S.reg.found,13,o,1,a)?1:0;case 35:S.spray(o,a,c);return 1;
      case 36:return {wait:S.edge(o,a,c)};
      case 37:if(ok){const k=S.dirTo(8,i);frame(i,0,1,0,1);face(i,BACK[k]);frame(8,0,1,0,1);face(8,k);}return 1;/* turned after it is drawn: seen at the next picture, as in the original */
      case 38:{const y=w(i,136);for(let k=0;k<1000;k++){if(kind[k]!==1)continue;const is=v=>v!==0&&(v===i||v===y);if(is(w(k,246)))sw(k,246,0);if(is(w(k,244))){if(w(k,246)){sw(k,244,w(k,246));sw(k,246,0);}else sw(k,244,S.reg.r37);const g=S.find(w(k,244));if(S.task[k].state===18&&g!==NONE)S.task[k].c=g;}}return 1;}
      case 39:return S.pushing||0;case 40:for(let k=0;k<1000;k++)if((kind[k]===1||kind[k]===2||kind[k]===4)&&w(k,6)===a){off(k,40,0x2400);if(!c)on(k,40,0x2400);S.dirty=true;}return 1;case 41:return ok?i:NONE;
      case 42:return {wait:S.popup(a)};case 43:S.heroArms(a);return 1;case 44:{if(!ok)return 0;const r=S.blocked(S.boxState(i,0,0),i,0,1);S.reg.item=S.hitThing;return r?1:0;}case 45:S.setMax(o,a);return 1;
      case 46:S.reg.item=ok?S.anySpell(i,a):NONE;if(S.reg.item!==NONE)S.wield(S.reg.item,i);return 1;case 47:return ok?S.spellClass(i):NONE;case 48:S.dropMarked();return 1;
      case 49:N[20]=a;sw(8,170,uw(8,170)&~7|(a>0?3:1));return 1;case 50:S.setWindow(a);return 1;case 97:if(c===1)return 0;S.over=a>1?a:4;S.stopAll=true;return 1;case 98:S.over=1;return 1;}
    return 1;};}

const api={add};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.EntoActs=api;
})(typeof window!=='undefined'?window:globalThis);
