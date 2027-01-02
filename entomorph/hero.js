/* Entomorph: the hero and one step of the game: what the player presses, walking, striking, pushing and pulling, using things, the quick spell
   slots, and then everybody else's turn. EntoHero.add(S) gives a game state S (sim.js):
     yield* S.pass()        one step of the game;   S.quickSlots()  which spells lie in the three slots;   S.setSwings(mask)
     S.pointer              which pointer the original would show: 0 arrow, 2-9 walking, 10-17 looking, 18 ball, 19 busy, 21-28 hand
     S.over                 set by scripts or by the menu when the game ends */
(function(root){
'use strict';
const T=typeof module!=='undefined'&&module.exports?require('./things.js'):root.EntoThings,{O,NONE,BACK,FACE}=T;
const SIDES=[[7,4],[4,5],[5,6],[6,7],[0,1],[1,2],[2,3],[3,0]];
/* what lies where at the foot of the screen: [left, top, right, bottom] */
const FOOT=[[534,403,601,469],[46,403,113,469],[141,405,203,467],[222,418,274,470],[279,418,331,470],[336,419,388,471]];

function add(S){const {w,sw,uw,b,sb,d,sd,on,off,has,kind,frame,four}=S,H=8,busyState=()=>{const s=b(H,O.STATE);return s>=2&&s<=5||s===21;};
  S.foot=FOOT;S.slots=[null,null,null];S.slotMask=0;S.swings=0;S.pointer=18;
  S.quickSlots=()=>{S.slotMask=0;S.slots=[null,null,null];for(let i=w(H,O.BAG1),n=0;i!==NONE&&S.used(i)&&n<200;i=w(i,O.NEXT),n++){if(!w(i,4))sw(i,4,1);const k=w(i,4)-1;if(k<0||k>2)continue;S.slots[k]={i,look:S.look(i,0),level:w(i,118)+1};S.slotMask|=1<<k;}const c=S.carried(H,-5106);S.chop=c?c.i:NONE;if(c)S.slotMask|=8;S.redraw();};
  S.setSwings=m=>{if(m&16){m=0;S.mostSwing=0;}else{m&=3;S.mostSwing=S.R.play.swing.most;}S.swings=m;};
  S.heroArms=n=>{n=Math.max(0,Math.min(3,n));S.heroLook(n);sw(H,140,n);sw(H,170,uw(H,170)&0xfff8|(n>0?3:1));const c=S.carried(H,-5106);if(n>0){if(!c)S.shift(1,-5106,H,0);}else if(c)S.destroy(c.i);S.vars.GN[20]=n;S.quickSlots();};

  /* ---- striking ---- */
  const ended=()=>{if(S.task[H].state===27)S.drop(H);};
  function*swing(start){let fresh=false,last=S.frames(H);const now=S.now;
    if(start){S.act(H,27,0,0,0,0);if(S.swinging===2&&S.slotMask&8)S.cast(H,S.chop,S.vars.GN[20],0);else{frame(H,0,S.swinging+1,0,1);sw(H,O.SPELL,0x8000);}sd(H,O.LAST,now);last=S.frames(H);fresh=true;}
    else{if(d(H,O.LAST)+w(H,O.ATTACK)>=now)return;sd(H,O.LAST,now);if(has(H,O.SPELL,0x4000)){off(H,O.SPELL,0xc000);ended();return;}const s=b(H,O.STATE),end=w(H,O.FRAME)===last-1;
      if(s===5||s===21||s===3){if(end)S.release(H);else frame(H,1,NONE,1,1);}else if(end){frame(H,0,1,0,1);sw(H,O.SPELL,0);ended();}else{frame(H,1,NONE,1,1);fresh=true;}}
    if(fresh&&w(H,O.FRAME)===last-2){S.vars.GN[2]=b(H,O.STATE)-1;yield* S.blow(H,0,0,0,0);}}

  /* ---- hands ---- */
  /* asks a thing whether it lets itself be used in some way: 4 pushed, 5 pulled, 6 and 7 before each step, 8 and 9 after it */
  const may=function*(i,ev,x,y,sort){const N=S.vars.GN,file=uw(i,122)&0xfff,h=uw(i,126)&0xfff;N[1]=1;N[14]=ev;if(file){S.reg.me=i;S.reg.other=H;S.about(i);if(sort!==3){S.reg.x=x;S.reg.y=y;}yield* S.run(file,w(i,124));}if(h)yield* S.handler(h,i,ev);return N[1];};
  /* stand rightly beside a thing to take hold of it: close enough and facing it, or not at all */
  function lineUp(i){const f=four(H),R=S.R.play.hero.reach+(b(i,O.SORT)===3?S.R.play.hero.ease||0:0),r=S.relState(H,2,8),B=S.box(i,2),C=S.box(i,0),z=w(i,O.Z),X=w(H,O.X),Y=w(H,O.Y),A=Math.abs,mid=(a,c)=>a+(c-a>>1);B[0]-=z;B[2]-=z;let dx,dy,mx,my;
    if(has(i,O.F42,[0x400,0x800,0x100,0x200][f]))return false;
    if(f===0){if(A(Y-C[2])>=A(Y-C[0]))return false;dx=mid(B[1],B[3])-X;dy=B[2]-(Y+r[0]);my=A(r[0])+R;mx=R;}
    else if(f===2){if(A(Y-C[0])>=A(Y-C[2]))return false;dx=mid(B[1],B[3])-X;dy=B[0]-(Y+r[2]);my=A(r[0])+R;mx=R;}
    else{dy=mid(B[0],B[2])-(Y+mid(r[0],r[2]));my=R;if(f===1){if(A(X-C[1])>=A(X-C[3]))return false;dx=B[1]-(X+r[3]);mx=A(r[3])+R;}else{if(A(X-C[3])>=A(X-C[1]))return false;dx=B[3]-(X+r[1]);mx=A(r[1])+R;}}
    if(A(dx)>mx||A(dy)>my)return false;const q=S.boxState(H,0,0);q[0]+=dy;q[2]+=dy;q[1]+=dx;q[3]+=dx;if(S.blocked(q,H,0,1))return false;sw(H,O.X,X+dx);sw(H,O.Y,Y+dy);frame(H,0,NONE,1,1);return true;}
  /* (ours, only with the rule ease) a lever or a door a little to the side of where he looks; he is put in front of it when he takes hold */
  function beside(){const most=S.R.play.hero.ease|0,at=four(H)&1?O.Y:O.X,was=w(H,at);let g=0;for(let d=4;d<=most&&!g;d+=4)for(const q of [-d,d]){sw(H,at,was+q);const i=S.usable(S.boxState(H,2,0),H)[1];sw(H,at,was);if(i&&b(i,O.SORT)===3){g=i;break;}}return g;}
  const letGo=()=>{S.charge=0;S.buttons=0;S.quiet|=1;};
  function*useOrStrike(){const [who,what]=S.usable(S.boxState(H,2,0),H),N=S.vars.GN,foe=i=>{const v=w(i,O.AIM);return v===1||v===2;};let g=0,hostile=false;if(who){g=who;hostile=foe(who);}if(what&&!g){g=what;hostile=foe(what);}
    if(!g&&S.R.play.hero.ease)g=beside();
    const strike=S.swinging&&!has(H,170,16)&&!busyState();
    if(!g){if(strike)yield* swing(true);return;}
    if(hostile&&S.swinging){if(strike)yield* swing(true);return;}
    if(S.swinging||hostile)return;
    const c=b(g,O.SORT);
    if(c===7){N[1]=1;S.reg.other=H;yield* S.fire(g,4);if(!N[1]){letGo();return;}}
    if(S.changed)return;
    /* sort 10 was meant to answer too, but the original asks it wrongly, so it never does (game) */
    if(c===9){N[1]=1;N[14]=10;S.reg.other=H;yield* S.fire(g,4);if(!N[1]){letGo();return;}S.act(H,36,g,0,0,0);}
    else if(c!==3){S.reg.other=H;N[14]=0;yield* S.fire(g,3);}
    letGo();if(S.changed||!S.used(g))return;
    const sort=b(g,O.SORT),fl=uw(g,O.F42);let way=0;
    if(sort===3){if(fl&1&&S.facing(g)===1||fl&2&&S.facing(g)===0){const a=S.rel(g,2);sw(g,O.F40,uw(g,O.F40)^1);const z=S.rel(g,2);sw(g,O.F40,uw(g,O.F40)^1);const dx=a[1]-z[1],dy=a[0]-z[0],f=four(H);way=f===0?(dy>0?4:dy<0?5:0):f===2?(dy>0?5:dy<0?4:0):f===1?(dx>0?5:dx<0?4:0):dx<0?5:dx>0?4:0;}}
    else way=fl&1?4:fl&2?5:0;
    if(!way)return;if(!(yield* may(g,way,0,0,sort))||S.changed||!S.used(g))return;const st=way===4?8:9;if(!lineUp(g)||b(H,O.STATE)===st)return;
    if(sort===3){frame(H,0,st,0,1);S.act(H,28,g,way,0,0);}else{frame(H,2,st,0,1);S.pushing=g;}sd(H,O.LAST,S.now);}

  /* one step of pushing or pulling: the thing goes half as far as a step, and the hero as far as the thing went */
  function*haul(dir,dx,dy){const i=S.pushing,f=S.facing(H),push=dir===f||SIDES[f].includes(dir),bk=BACK[f];if(!push&&!(dir===bk||SIDES[bk].includes(dir)))return;const st=push?8:9;
    if(b(H,O.STATE)!==st){if(has(i,O.F42,push?1:2)&&(!push||(yield* may(i,4,0,0,0)))&&!S.changed)frame(H,2,st,0,1);return;}
    if(!(yield* may(i,push?6:7,dy>>1,dx>>1,0))||S.changed||!S.used(i))return;const keep=uw(i,O.F40),was=[w(i,O.X),w(i,O.Y),w(H,O.X),w(H,O.Y)];
    on(H,O.F40,0x200);S.pushed=i;const r=S.move(i,dy>>1,dx>>1,NONE,-1,-1);S.pushed=0;off(H,O.F40,0x200);
    if(r<0)frame(H,2,NONE,0,1);
    else{const my=w(i,O.Y)-was[1],mx=w(i,O.X)-was[0],k44=uw(H,O.F44);on(i,O.F40,0x200);on(H,O.F44,0x80);const r2=S.move(H,my,mx,NONE,-1,-1);sw(H,O.F44,k44);
      if(r2>=0&&w(H,O.Y)-was[3]===my&&w(H,O.X)-was[2]===mx){if(w(H,O.FRAME)<S.frames(H)-1)frame(H,1,NONE,1,1);else frame(H,3,NONE,0,1);if(!(S.host.playing&&S.host.playing(75)))S.sound(75,127,64,8);}
      else{sw(H,O.X,was[2]);sw(H,O.Y,was[3]);frame(H,2,NONE,0,1);sw(i,O.X,was[0]);sw(i,O.Y,was[1]);frame(i,0,NONE,1,1);}
      sw(i,O.F40,keep);}
    yield* may(i,push?8:9,0,0,0);}

  /* ---- quick slots: hold one down to put more into the spell ---- */
  S.pipsNow=()=>{const c=S.R.play.charge;if(!S.slotAt){if(S.slotUntil&&S.slotUntil<S.now){S.slotUntil=0;S.pips=0;}return;}S.pips=Math.min(c.most,(S.now-S.slotAt>>5)+1);};
  function letFly(k){const c=S.R.play.charge;if(!(S.slotMask>>k&1)||uw(H,170)&48||busyState())return;if(S.pips){const s=S.slots[k];if(s&&S.cast(H,s.i,S.pips===1?s.level:S.pips-1,0)){S.act(H,27,0,0,0,0);sd(H,O.LAST,S.now);}}S.slotAt=0;S.slotUntil=S.now+c.keep;}
  S.castLevel=()=>{const s=S.slots[S.slotHeld];return S.pips===0?0:S.pips===1?(s?s.level:1):S.pips-1;};
  const hold=k=>{S.slotAt=S.now;S.slotUntil=0;S.slotHeld=k;};

  /* ---- everybody's turn ---- */
  function*turns(){let seen=false;const c=S.cam,V=S.view;for(let i=8;i<1000;i++){const k=kind[i];if(k!==1&&k!==2)continue;S.bumped=0;yield* S.tick(i);if(S.changed)return;if(kind[i]!==1)continue;
      if(d(i,234)&&S.now>d(i,234)){sd(i,234,0);sw(i,144,w(i,232));}
      if(i!==H&&!has(i,O.F40,0x400)){if(w(i,O.AIM)===1&&w(i,144)!==3&&w(i,36)>c.y&&w(i,32)<V.h+c.y&&w(i,38)>c.x&&w(i,34)<V.w+c.x){S.fight|=1;seen=true;}
        if(has(i,O.F42,0x20)){yield* S.zone(i,1);if(S.changed)return;yield* S.bump(i);if(S.changed)return;}}
      if(kind[i]&&has(i,O.F44,1)&&S.now>d(i,O.TIMER))off(i,O.F44,1);}
    if(S.riders)S.attach();if(seen)S.calm=S.now+S.R.play.health.calmAfter;else if(S.now>S.calm)S.fight=0;}

  /* ---- one step ---- */
  S.pass=function*(){const I=S.input,G=S.vars,A=S.KEY;let box=S.boxState(H,1,0),idle=()=>{G.GL[3]=S.now+S.R.play.hero.idle;};
    if(S.changed){S.changed=false;S.quiet|=1;S.ask.last=0;G.GL[3]=S.clock+S.R.play.hero.idle;}
    S.stopAll=false;S.lists();let key=I.typed.length?I.typed.shift():0;if(key===281)key=149;if(key>=97&&key<=122)key^=32;
    S.now=S.clock;S.ask.prio=0;S.quick=0;const mouse=S.control!==0,keys=I.keys;let heldAct=!!(S.prevKeys|S.buttons&1),heldMove=!!(S.buttons&2);S.buttons=mouse?I.buttons:0;
    const press=S.buttons&1,strikeKey=keys&A.act;let act=strikeKey|press,move=S.buttons&2;heldAct=heldAct&&!!act;heldMove=heldMove&&!!move;if(S.control===2){if(move&&!heldMove)S.toggled^=2;move=S.toggled;}
    const flags=uw(H,170);S.before={x:w(H,O.X),y:w(H,O.Y),frame:w(H,O.FRAME),state:b(H,O.STATE),face:S.facing(H)};S.setSwings(flags|1);
    /* the foot of the screen */
    let hit=0,mx=mouse?I.x:-1,my=mouse?I.y:-1,point=0;if(!I.field)FOOT.forEach((q,k)=>{if(!hit&&mx>=q[0]&&mx<q[2]&&my>=q[1]&&my<q[3]&&(k<3||S.slotMask>>(k-3)&1))hit=k+1;});if(hit)point=1;if(!press||heldAct)hit=0;
    if(key===27)hit=1;else if(!S.held){if(key===65)hit=2;else if(key===83)hit=3;}else if(hit!==1)hit=0;
    if(hit&&hit<4){S.sound(88,127,64,NONE);let next=hit;while(next){I.typed.length=0;next=yield* S.panel(next);if(S.over)return;}S.buttons=S.charge=0;S.clock=S.now;if(S.changed)return;act=0;heldAct=false;S.redraw();}
    else if(hit>=4&&!(flags&48)){hold(hit-4);S.quiet|=4;}
    if(S.quiet){if(!act){S.quiet&=~1;if(!heldAct)S.quiet&=~4;}if(S.quiet){S.charge=S.swinging=0;act=0;if(!(S.quiet&4))heldAct=false;}}
    if(!heldAct&&!S.pushing&&S.charge&&!(flags&16)){let n=S.charge;while(n&&!(S.swings>>(n-1)&1))n--;S.swinging=n||S.swinging;S.charge=0;S.byKeys=S.prevKeys;}else{S.swinging=0;S.byKeys=strikeKey;}
    if(act&&!S.pushing&&!(flags&16)){if(!S.charge){S.charge=1;S.chargeAt=S.now;}else if(S.charge<S.mostSwing&&S.chargeAt+S.R.play.swing.strongAfter<S.now){S.charge++;S.chargeAt=S.now;}}
    S.prevKeys=strikeKey;S.bumped=0;const V=S.view,inside=I.field||my>=V.y&&my<V.y+V.h&&mx>=V.x&&mx<V.x+V.w,wx=mx+S.cam.x-V.x,wy=my+S.cam.y-V.y;
    let doing=S.task[H].state;if(doing===27)doing=0;const busy=()=>doing||has(H,O.F40,0x400)||uw(H,80)&0xfff||S.held;
    /* which way: the right button walks towards the pointer, or the arrow keys */
    let out=0,turn=0,dirs=0,dx=0,dy=0;const SX=w(H,O.SX),SY=w(H,O.SY),side=(q)=>(wy<q[0]?1:wy>q[2]?2:0)|(wx<q[1]?4:wx>q[3]?8:0);
    if(mouse){out=side(heldMove?box:[box[0]+6,box[1],box[2],box[3]]);if(!out)turn=side([box[0]-(heldMove?5:0),box[1]+6,box[2]-5,box[3]-6]);}
    if(move){dirs=out;dy=out&1?-SY:out&2?SY:0;dx=out&4?-SX:out&8?SX:0;}else{turn=0;if(keys&A.up){dy=-SY;dirs=1;}else if(keys&A.down){dy=SY;dirs=2;}if(keys&A.left){dx=-SX;dirs=4;}else if(keys&A.right){dx=SX;dirs=8;}}
    let face=0;if(dirs)face=FACE[dirs];else if(turn)face=FACE[turn];if(!point)point=dirs?(move?face+2:18):turn?18:out?FACE[out]+10:18;
    const hk=S.hook;if(hk.file&&hk.every+hk.last<S.now){hk.last=S.now;S.reg.face=dirs||turn?face:NONE;S.reg.anim=heldAct?2:act?1:0;S.reg.x=S.cam.x;S.reg.y=S.cam.y;S.reg.me=H;yield* S.run(hk.file,hk.entry);}
    if(has(H,O.SPELL,0x4000)&&dirs){off(H,O.SPELL,0xc000);ended();}
    const due=()=>w(H,O.WAIT)+d(H,O.LAST)<S.now;
    if(uw(H,O.SPELL)&0xc000){if(busyState()&&S.task[H].state===27)yield* swing(false);else if(!(uw(H,O.SPELL)&0x3fff)){sw(H,O.SPELL,0);ended();}idle();}
    else if(dirs&&!busy()){if(due()){sd(H,O.LAST,S.now);if(S.pushing&&(dx||dy))yield* haul(face,dx,dy);
        else{const back=(S.facing(H)^face)===2;if(back&&!S.strafe){sw(H,O.F40,uw(H,O.F40)&0xfff8|face);frame(H,0,0,1,1);}
          else if(S.move(H,dy,dx,back?NONE:face,-1,-1)<0)frame(H,0,1,1,1);else{frame(H,1,0,1,1);S.quick=1;}}
        if(!S.changed)yield* S.bump(H);}idle();}
    else if(!S.pushing){if(S.task[H].state||S.held)idle();else if((b(H,O.STATE)!==1||turn)&&due()){if(turn&&!(S.strafe&&(S.facing(H)^face)===2))sw(H,O.F40,uw(H,O.F40)&0xfff8|face);sd(H,O.LAST,S.now);frame(H,0,1,0,1);idle();}}
    else if(due()){sd(H,O.LAST,S.now);frame(H,0,NONE,0,1);idle();}
    if(!S.changed){
      if(!dirs&&!out&&point!==1)point=18;if(busy())point=19;if(inside&&point>=10&&point<18&&S.pickAt(wx,wy))point+=11;S.pointer=point;
      if(!busy()&&S.slotMask&&!S.quiet&&!(flags&48)){if(!S.slotAt){for(let k=0;k<3;k++)if(S.slotMask>>k&1&&keys&A.slot1<<k){hold(k);break;}}else if(S.slotMask>>S.slotHeld&1&&!(keys&A.slot1<<S.slotHeld))letFly(S.slotHeld);}
      if((act&&!heldAct||S.swinging)&&!busy()){if(S.pushing){S.pushing=0;S.quiet=0;}
        else{if(!dirs&&!S.byKeys&&!S.strafe){const q=side([box[0]+6,box[1],box[2],box[3]]);if(q){S.face(H,FACE[q]);frame(H,0,NONE,1,1);}}yield* useOrStrike();}}}
    const left=S.changed;if(!S.changed){S.pipsNow();yield* turns();if(!S.changed)yield* S.zone(H,0);}
    if(!S.changed){S.panStep();if(S.follow&&S.look304(H,false))S.pan.there=true;if(S.pan.there){const p=Object.assign({},S.pan);S.pan.there=false;S.pan.obj=NONE;S.pan.file=0;if(p.file)yield* S.trigger(p.obj,p.file,p.entry);}
      if(!S.changed)yield* S.press();}
    if(!left){if(G.GN[7]&&S.now-G.GL[2]>G.GN[7]){G.GN[7]=0;sw(H,O.WAIT,G.GN[9]);sw(H,O.ATTACK,G.GN[10]);}if(S.now>G.GL[4]){sw(H,O.MANA,Math.min(w(H,O.MANA)+1,w(H,O.MANAMAX)));G.GL[4]=S.now+G.GL[5];}S.soundStep();}
    if(key){if(key===68){S.sound(88,127,64,NONE);S.strafe=!S.strafe;}else if(key===273)S.frozenBars=!S.frozenBars;}};
}

const api={add,FOOT};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.EntoHero=api;
})(typeof window!=='undefined'?window:globalThis);
