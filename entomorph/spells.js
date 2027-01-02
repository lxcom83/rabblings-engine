/* Entomorph: spells, what flies, and what lasts. Every spell is a carried thing (names -5100 to -5124); its numbers are one row of spells.yaml.
   EntoSpells.add(S):
     S.cast(who, item, level, at)   begin: pay, turn to the target, start the picture row;  S.release(who)  let go
     yield* S.effectTick(i)         one step of something lasting (shield, poison, haste ...)
     S.effectOn(who, row) S.spellQuery(name, who) S.poison(who, count, dmg) S.unspell(effect) */
(function(root){
'use strict';
const T=typeof module!=='undefined'&&module.exports?require('./things.js'):root.EntoThings,{O,NONE,DX,DY,BACK}=T;
const CAST=[5,21,3,7],LO=[5,7,1,3,6,0,2,4],HI=[7,1,3,5,0,2,4,6],SIDE=[[7,4,5,6,0,1,2,3],[4,5,6,7,1,2,3,0]],BOUNCE={4:[7,5,3,2,1,0,4,6],5:[6,4,3,0,2,1,5,7],6:[5,7,1,0,2,3,6,4],7:[4,6,1,2,0,3,7,5]},SEC=72;

function add(S){const {w,sw,uw,b,sb,d,sd,on,off,has,kind,frame,face,four}=S,clamp=S.clampStep,rows=()=>S.R.spells;
  const rowOf=S.spellRow=name=>{const k=-(name+5100);return k>=0&&k<25?rows().findIndex(r=>r.id===name):-1;};
  const step=(i,n)=>frame(i,n,NONE,1,1),castRow=r=>CAST[r.flags>>6&3];
  S.effectOn=(who,row,from)=>{for(let i=from||0;i<1000;i++)if(kind[i]===2&&w(i,O.OWNER)===who&&b(i,O.SORT)===11&&w(i,O.SPELL)===row)return i;return NONE;};
  S.spellQuery=(s,who)=>{const o=S.find(who);S.reg.item=NONE;if(o===NONE)return 0;if(s===NONE){for(let i=0;i<1000;i++)if(kind[i]===2&&w(i,O.OWNER)===o&&b(i,O.SORT)===11)S.unspell(i);return 0;}
    if(s>=9996&&s<=9998){const c=[0,0x4000,0x8000][s-9996];for(let i=0;i<1000;i++)if(kind[i]===2&&w(i,O.OWNER)===o&&b(i,O.SORT)===11&&(rows()[w(i,O.SPELL)].flags&0xc000)===c){S.reg.item=i;return 1;}return 0;}
    const r=rowOf(-Math.abs(s));if(r<0)return 0;S.reg.item=S.effectOn(o,r);return S.reg.item!==NONE?1:0;};
  S.spellClass=i=>{const r=kind[i]===2?rowOf(w(i,O.NAME)):-1;if(r<0)return NONE;const c=rows()[r].flags&0xc000;return c===0?9996:c===0x4000?9997:9998;};
  const heads3=o=>S.allCarried(o,true);
  S.anySpell=(o,c)=>{const l=heads3(o).filter(i=>w(i,O.NAME)<=-5100&&w(i,O.NAME)>-5200&&S.spellClass(i)===c);return l.length?l[S.random(l.length)]:NONE;};

  /* a picture of a spell: anim 13 flying, 14 bursting, 15 being cast, 16 lasting */
  function sprite(own,row,anim,x,y,atHand,z){const r=rows()[row];let lev=0,look=0,q=[0,0,0,0],px=x,py=y;if(own!==NONE&&(own<0||!kind[own]))own=NONE;
    if(own!==NONE&&anim!==14){lev=(uw(own,O.F40)&96)>>5;look=uw(own,O.F40)&7;py=w(own,O.Y);px=w(own,O.X);q=has(own,O.F46,4)?S.rel(own,2):S.relState(own,2,castRow(r));z+=w(own,O.Z);}else atHand=0;
    const i=S.makeSprite(5,r.gfx,2,lev);if(i===NONE)return NONE;sw(i,O.OWNER,own);sw(i,O.F138,1);on(i,O.F40,0x280);on(i,O.F42,0x400c);on(i,O.F44,0x88);if(atHand){sw(i,O.X,q[1]+px);sw(i,O.Y,q[2]+py);z+=q[2]-q[0];}else{sw(i,O.X,x);sw(i,O.Y,y);}
    sw(i,O.Z,z+1);sw(i,O.SPELL,row);sw(i,140,-r.id);if(anim===13){sw(i,108,r.trail[0]);sw(i,110,r.trail[1]);sw(i,112,r.trail[2]);}else look=0;face(i,look);frame(i,0,anim,0,1);return i;}
  S.sprite=sprite;

  const octant=(x1,y1,x2,y2)=>{const dx=x2-x1,dy=y2-y1;return dx>=0?(dy>=0?(dx<dy?1:0):(dx<-dy?6:7)):dy>=0?(-dx<dy?2:3):(-dx<-dy?5:4);};
  S.aimAt=(me,x,y,lo,hi,see,things)=>{let best=10000000,at=NONE;for(const e of S.list){const o=e.i;if(o===me||has(o,O.F40,0x400)||kind[o]===4||kind[o]===2&&!things||w(o,O.AIM)!==1)continue;const X=w(o,O.X),Y=w(o,O.Y),q=(X-x)**2+(Y-y)**2;if(q>=best)continue;const k=octant(x,y,X,Y);if(!(lo<=hi?k>=lo&&k<=hi:k>=lo||k<=hi))continue;if(see&&!S.sight(x,y,X,Y,false))continue;best=q;at=o;}return at;};
  const around=(me,x,y,r)=>{const out=[];for(const e of S.list){const o=e.i;if(o!==me&&kind[o]===1&&!has(o,O.F40,0x400)&&w(o,O.AIM)===1&&(w(o,O.X)-x)**2+(w(o,O.Y)-y)**2<=r*r)out.push(o);}return out;};

  S.cast=(who,item,level,at)=>{if(who===NONE)return false;if(item<0){const c=S.carried(who,item);item=c?c.i:NONE;}if(item===NONE||!S.used(item)||w(item,O.OWNER)===NONE)return false;const own=w(item,O.OWNER),row=rowOf(w(item,O.NAME));if(row<0)return false;const r=rows()[row];
    if(who===8){const cost=r.cost+r.costLevel*level;if(w(8,O.MANA)<cost)return false;sw(8,O.MANA,w(8,O.MANA)-cost);}
    sw(item,O.SPELL,row|0x8000);sw(who,O.SPELL,item|0x8000);if(level===-1)level=w(item,152);sw(item,154,r.powerLevel*level+r.power);
    let g=NONE;if(at===0){if(own===8){const f=S.facing(8);g=S.aimAt(8,w(who,O.X),w(who,O.Y),LO[f],HI[f],true,false);}}else g=S.find(at);if(g!==NONE&&row!==18&&S.used(g))face(who,S.dirTo(own,g));sw(item,132,g);
    const start=()=>{if(!has(who,O.F46,4))frame(who,0,castRow(r),0,1);};
    if((r.flags&3)===1){const v=sprite(own,row,15,0,0,1,0);if(v!==NONE){sw(v,O.F40,uw(v,O.F40)&0xff9f|32);sw(v,90,r.castFrame);sw(v,92,0);sd(v,86,0);sw(v,84,r.castDo);sw(v,O.WAIT,r.castWait);if(!r.castFrame)start();S.sound(r.sounds[0],127,64,13);}}else start();return true;};

  function takeOff(i,row,flags){const r=rows()[row];if(r.flags&32){sw(i,84,r.castDo);sw(i,O.WAIT,r.castWait);sw(i,104,uw(i,O.F40)&7);sw(i,O.F40,uw(i,O.F40)&0xfff8);frame(i,0,15,0,1);}else{sw(i,O.WAIT,r.flyWait);sw(i,84,r.flyDo);}}
  function straight(i,g){if(g!==NONE&&S.used(g)){const y=w(i,O.Y),x=w(i,O.X),ty=w(g,O.Y),tx=w(g,O.X),dv=(a,c)=>Math.trunc(a/c);let ax=Math.abs(x-tx),ay=Math.abs(y-ty);const H=S.mapH,W=S.mapW;
      if(!ax){ax=x;ay=y>ty?0:H;}else if(!ay){ay=y;ax=x>tx?0:W;}else if(ax<=ay){const k=dv(ax*100,ay);if(y>ty){ay=0;ax=dv(y*k,100);}else{ay=H;ax=dv((H-y)*k,100);}ax=x>tx?x-ax:x+ax;}else{const k=dv(ay*100,ax);if(x>tx){ax=0;ay=dv(x*k,100);}else{ax=W;ay=dv((W-x)*k,100);}ay=y>ty?y-ay:y+ay;}
      sw(i,132,ax);sw(i,134,ay);}}
  function flyTo(i,tx,ty){const mx=w(i,90),my=w(i,92),x=w(i,O.X),y=w(i,O.Y);let dx,dy;if(has(i,O.F44,0x80)){const q=S.toward(x,y,tx,ty,mx,my);dx=clamp(q[0]-x,-mx,mx);dy=clamp(q[1]-y,-my,my);}else{dx=clamp(tx-x,-mx,mx);dy=clamp(ty-y,-my,my);const cx=Math.abs(tx-x)>mx,cy=Math.abs(ty-y)>my;if(cy&&!cx)dx=0;else if(cx&&!cy)dy=0;}return S.move(i,dy,dx,S.dirOf(x,y,tx,ty),-1,-1);}
  function fly(i,type){const f=S.facing(i),on1=()=>S.move(i,w(i,92)*DY[f],w(i,90)*DX[f],f,-1,-1);if(type===1){const g=w(i,132);return g===NONE||!S.used(g)?on1():flyTo(i,w(g,O.X),w(g,O.Y));}return w(i,132)||w(i,134)?flyTo(i,w(i,132),w(i,134)):on1();}

  S.release=who=>{if(kind[who]!==1)return;const item=uw(who,O.SPELL)&0x3fff;if(kind[item]!==2){sw(who,O.SPELL,0);return;}const row=uw(item,O.SPELL)&0x3fff,r=rows()[row],g=w(item,132),life=w(item,150),fl=w(item,156),P=w(item,154),file=w(item,158),entry=w(item,160);if(!r)return;if(fl&8){sw(item,158,0);sw(item,160,0);}
    on(who,O.SPELL,0x4000);sd(who,O.LAST,d(who,O.LAST)+(row?30:0));if((r.flags&3)===2){const v=sprite(who,row,15,0,0,1,0);if(v!==NONE){sw(v,O.F40,uw(v,O.F40)&0xff9f|32);sw(v,84,r.castDo);sw(v,O.WAIT,r.castWait);sw(v,92,0);sd(v,86,0);}}
    if(E[row]&&!(r.flags&8)){S.sound(r.sounds[0],127,64,13);E[row](item,who,P);}
    if(r.flags&16)return;const m=sprite(who,row,13,0,0,1,0);if(m===NONE)return;if(r.path===1)sw(m,132,g===NONE?NONE:S.find(g));else straight(m,g);takeOff(m,row,fl);sw(m,90,r.speed[0]);sw(m,92,r.speed[1]);sd(m,86,life||r.life);sw(m,158,file);sw(m,160,entry);sw(m,156,fl);sw(m,146,who);sw(m,154,P);S.sound(r.sounds[1],127,64,13);};

  /* ---- what a spell's pictures do ---- */
  const ready=i=>w(i,O.WAIT)+d(i,O.LAST)<S.now;
  function startOwner(i){const o=w(i,O.OWNER);if(o===NONE||!S.used(o)||has(o,O.F40,0x400)||has(o,O.F46,4))return;frame(o,0,castRow(rows()[uw(i,O.SPELL)&0x7fff]),0,1);}
  Object.assign(S.H,{
    6:function*(i,e){if(e!==1||!ready(i))return;if(w(i,O.FRAME)>=S.frames(i)-1){if(b(i,O.CLASS)===1){S.reg.other=w(i,O.OWNER);yield* S.trigger(i,w(i,158),w(i,160));}if(S.used(i))S.remove(i);}else{frame(i,1,-1,1,1);sd(i,O.LAST,S.now);}},
    7:(i,e)=>{if(e!==1||!ready(i))return;sw(i,92,w(i,92)+1);if(w(i,92)===w(i,90))startOwner(i);if(w(i,O.FRAME)>=S.frames(i)-1)S.remove(i);else{frame(i,1,-1,1,1);sd(i,O.LAST,S.now);}},
    9:(i,e)=>{if(e!==1||!ready(i))return;sw(i,92,w(i,92)+1);sd(i,O.LAST,S.now);if(w(i,92)===w(i,90))startOwner(i);const n=d(i,86);if(n===0){frame(i,1,-1,1,1);if(w(i,O.FRAME)>=S.frames(i)-1)sd(i,86,1);}else if(n<6){frame(i,n&1?-1:1,-1,1,1);sd(i,86,n+1);}else if(w(i,O.FRAME)===0)S.remove(i);else frame(i,-1,-1,1,1);},
    24:(i,e)=>{if(e!==1||!ready(i))return;sd(i,O.LAST,S.now);if(w(i,O.FRAME)>=S.frames(i)-1){const r=rows()[w(i,O.SPELL)];frame(i,0,13,0,1);sw(i,O.WAIT,r.flyWait);sw(i,84,r.flyDo);sw(i,O.F40,uw(i,O.F40)&0xfff8|w(i,104));}else step(i,1);},
    8:flight});

  function*hurt(i,g,P,file,entry,row){S.reg.me=i;S.reg.other=g;if(file){S.about(i);yield* S.run(file,entry);if(S.changed||!S.used(i)||!S.used(g))return;}if(E[row]&&rows()[row].flags&8){E[row](i,g,P);return;}S.reg.other=i;S.vars.GN[14]=1;yield* S.fire(g,3);}
  function*flight(i,e){if(e!==1||!ready(i))return;sd(i,O.LAST,S.now);sd(i,86,d(i,86)-1);const row=w(i,O.SPELL),r=rows()[row],own=w(i,O.OWNER),was=[w(i,O.X),w(i,O.Y)],P=w(i,154),file=uw(i,108)&0xfff,entry=w(i,110),lev=uw(i,O.F40)&96;let hit=0,cx=was[0],cy=was[1],last=NONE;
    if(d(i,86)<=0){hit=1;cx=w(i,O.X);cy=w(i,O.Y);}
    else{fly(i,r.path);step(i,1);if(row===19&&w(i,O.FRAME)===0)frame(i,2,NONE,1,1);const q=S.box(i,2),y=w(i,O.Y),p=S.screenBox(i),body=[y-4,p[1],w(i,O.H)-w(i,O.HY)+y+4,p[3]],f=S.facing(i);
      for(const g of S.struck(i,q,f===1||f===3?1:0,lev,body,0)){if(g===own||!S.used(g)||has(g,O.F40,0x200))continue;last=g;cy=f===1||f===3?w(i,O.Y):f===0||f===4||f===7?q[0]:q[2];cx=f===0||f===2?w(i,O.X):f===1||f===4||f===5?q[3]:q[1];/* the bolt's own front edge */
        let good=kind[g]!==4;if(own===8){if(!w(g,O.AIM))good=false;}else if(g!==8)good=false;if(good){yield* hurt(i,g,P,file,entry,row);if(S.changed||!S.used(i))return;}if(r.path!==2||good)hit=1;if(hit)break;}
      if(r.path===2){if(!hit){const c=S.box(i,0),o=own!==NONE&&kind[own]===1?own:NONE,k=o===NONE?0:uw(o,O.F40);if(o!==NONE)on(o,O.F40,0x200);if(S.blocked(c,i,2,2)){sw(i,132,0);sw(i,134,0);let nf;if(f<4)nf=SIDE[S.now+S.sinceStart&1][BACK[f]];else for(nf of BOUNCE[f]){const dy=w(i,92)*DY[nf],dx=w(i,90)*DX[nf];if(!S.blocked([c[0]+dy,c[1]+dx,c[2]+dy,c[3]+dx],i,2,2))break;}face(i,nf);}if(o!==NONE)sw(o,O.F40,k);}}
      else if(!hit&&!(w(i,156)&1)&&wall(i))hit=2;}
    if(!hit)return;if(hit===2||wall(i)){cx=was[0];cy=was[1];}const Z=w(i,O.Z),px=cx,py=cy;let bx=cx,by=cy;
    if(r.flags&4&&r.radius){const R=r.radius,to=own===8?999:8;for(let g=own===8?64:8;g<=to;g++){if(!S.used(g)||g===i||g===last||kind[g]!==1||has(g,O.F40,0x400)||g!==8&&!w(g,O.AIM))continue;const X=w(g,O.X),Y=w(g,O.Y);if((px-X)**2+(py-Y)**2>R*R||!S.sight(px,py,X,Y,true))continue;bx=X;by=Y;yield* hurt(i,g,P,file,entry,row);if(S.changed||!S.used(i))return;burst(own,row,X,Y-Z,Z);}
      const h=R>>1;let n=2,tries=100;while(n&&tries--){const X=px+S.random(2*h)-h,Y=py+S.random(2*h)-h;if((X-px)**2+(Y-py)**2<=h*h&&S.sight(px,py,X,Y,true)){burst(own,row,X,Y,Z);n--;}}}
    const s=[w(i,158),w(i,160),w(i,146)];S.remove(i);if(r.flags&4){const x=burst(own,row,bx,by,Z);if(x!==NONE){sw(x,158,s[0]);sw(x,160,s[1]);sw(x,146,s[2]);}}S.sound(r.sounds[2],127,64,14);}
  const wall=i=>S.cell(S.walkB,w(i,O.X)>>S.walkB.shift,w(i,O.Y)>>S.walkB.shift)===1,burst=(own,row,x,y,z)=>{const i=sprite(own,row,14,x,y,0,z);if(i!==NONE){sw(i,84,rows()[row].burstDo);sw(i,O.WAIT,rows()[row].burstWait);}return i;};

  /* ---- what lasts. `on` is laid on thing g with power P by src ---- */
  const task=(i,row,g)=>{S.drop(i);const t=S.task[i];t.state=row===13||row===14||row===10||row===18?38:35;t.a=0;t.b=row===9?2:1;t.c=g;t.d=0;return t;};
  S.lastOn=(i,row,g)=>task(i,row,g);
  function worn(row,g,z,wait){const i=sprite(g,row,16,w(g,O.X),w(g,O.Y)+1,0,z);if(i===NONE)return i;sw(i,O.WAIT,wait);sd(i,O.LAST,0);task(i,row,g);sb(i,O.SORT,11);sw(i,O.OWNER,g);S.riders=true;return i;}
  const more=(i,t)=>{sd(i,86,d(i,86)+t);sw(i,4,0);sb(i,O.DRAW,0);};
  function pair(row,g,z,wait,second){const a=sprite(g,row,16,w(g,O.X),w(g,O.Y)+2,0,z),c=sprite(g,row,16,w(g,O.X),w(g,O.Y)-2,0,z);if(a===NONE||c===NONE)return NONE;for(const k of [a,c]){off(k,O.F40,0x60);sw(k,O.WAIT,wait);sd(k,O.LAST,0);}sw(c,O.FRAME,second);task(a,row,g);sw(c,90,0);sw(c,92,-2);sb(a,O.SORT,11);sw(c,O.SPELL,0);sw(a,O.OWNER,g);sw(a,O.NEXT,c);sw(c,O.OWNER,a);S.riders=true;return a;}
  function hidden(row,g){const i=S.makeSprite(5,0,2,0);if(i===NONE)return i;sw(i,O.SPELL,row);sw(i,140,-rows()[row].id);sb(i,O.SET,127);sw(i,O.FRAME,0);on(i,O.F40,0x2200);on(i,O.F44,12);task(i,row,g);sb(i,O.SORT,11);sw(i,O.OWNER,g);return i;}
  const poison=(row,g,dmg,n)=>{if(kind[g]!==1)return;const o=S.effectOn(g,row);if(o===NONE){const i=hidden(row,g);if(i===NONE)return;sw(i,154,dmg);sw(i,90,n);sd(i,86,0);S.riders=true;}else{sw(o,90,w(o,90)+n);sw(o,154,Math.max(dmg,w(o,154)));if(!d(o,86))sd(o,86,S.now+SEC);}};
  S.poison=(g,n,dmg)=>poison(10,g,dmg,n);
  const E={
    9:(s,g,P)=>{const o=S.effectOn(g,9);if(o!==NONE)return more(o,P*SEC);const i=pair(9,g,-1,4,5);if(i!==NONE)sd(i,86,S.now+P*SEC);},
    11:(s,g,P)=>{const o=S.effectOn(g,11);if(o!==NONE)return more(o,P*SEC);const i=worn(11,g,44,6);if(i!==NONE)sd(i,86,S.now+P*SEC);},
    12:(s,g,P)=>{if(S.effectOn(g,12)!==NONE)return;const i=worn(12,g,20,6);if(i!==NONE){sb(i,O.DRAW,5);sw(i,154,P);}},
    13:(s,g,P)=>{const o=S.effectOn(g,13);if(o!==NONE){sd(o,86,d(o,86)+P*SEC);return;}let prev=NONE;for(let k=0;k<3;k++){const i=S.makeSprite(5,0,2,0);if(i===NONE)break;sw(i,O.SEQ,w(g,O.SEQ));sb(i,O.SET,b(g,O.SET));on(i,O.F40,0x200);on(i,O.F42,0x400c);on(i,O.F44,0x88);sw(i,O.X,w(g,O.X));sw(i,O.Y,w(g,O.Y));face(i,S.facing(g));sw(i,O.SPELL,13);sw(i,140,-rows()[13].id);sw(i,O.F138,1);
        if(k===0){sw(i,O.OWNER,g);sd(i,86,S.now+P*SEC);sb(i,O.SORT,11);task(i,13,g);sw(i,118,w(g,O.SX));sw(i,120,w(g,O.SY));sw(g,O.SX,12);sw(g,O.SY,12);}else{sw(i,O.OWNER,prev);sw(prev,O.NEXT,i);sd(i,86,0);}
        sb(i,O.DRAW,6);sw(i,4,2*k+4);sw(i,O.WAIT,6);sd(i,O.LAST,0);frame(i,w(g,O.FRAME),b(g,O.STATE),0,1);sw(i,O.SHADOW,0);prev=i;}frame(g,0,1,0,1);off(g,O.SPELL,0xc000);if(g===8)S.drop(8);},
    14:(s,g,P)=>{const o=S.effectOn(g,14);if(o!==NONE){sd(o,86,d(o,86)+(2*P+6)*SEC);return;}const i=hidden(14,g);if(i===NONE)return;sb(g,O.SORT,5);sw(g,4,1);for(let k=S.effectOn(g,13);k!==NONE&&S.used(k);k=w(k,O.NEXT)){sb(k,O.SORT,5);sw(k,4,1);}sw(i,154,Math.ceil(P/3)+1);sd(i,86,S.now+(2*P+6)*SEC);},
    15:(s,g,P)=>{S.health(g,P);if(S.effectOn(g,15)!==NONE)return;worn(15,g,0,8);frame(g,0,1,0,1);},
    16:(s,g,P)=>{const p=S.effectOn(g,10);if(p!==NONE){sw(p,154,w(p,154)-P);if(w(p,154)<=0)S.unspell(p);}if(S.effectOn(g,16)!==NONE)return;const i=worn(16,g,44,8);if(i!==NONE)sd(i,86,P);frame(g,0,1,0,1);},
    17:(s,g,P)=>{const o=S.effectOn(g,17);if(o!==NONE){sw(o,90,w(o,90)+P);if(!d(o,86))sd(o,86,S.now+SEC);sw(o,4,0);sb(o,O.DRAW,0);return;}const i=worn(17,g,4,6);if(i!==NONE){sw(i,90,P);sd(i,86,S.now+SEC);}},
    18:(s,g,P)=>{if(S.effectOn(g,18)!==NONE)return;const i=sprite(g,18,13,0,0,1,0);if(i===NONE)return;sw(i,O.WAIT,8);sd(i,O.LAST,0);sd(i,86,P);task(i,18,g);sb(i,O.SORT,11);sw(i,O.OWNER,g);sw(i,154,P);},
    20:(s,g,P)=>{const o=S.effectOn(g,20),t=(2*P+6)*SEC;if(o!==NONE){more(o,t);sw(o,154,Math.max(w(o,154),6*P+10));return;}const i=pair(20,g,16,8,8);if(i!==NONE){sw(i,154,40);sd(i,86,S.now+t);}},
    22:(s,g,P)=>{const o=S.effectOn(g,22),t=(2*P+10)*SEC;if(o!==NONE){more(o,t);sw(o,154,P);return;}const i=worn(22,g,44,6);if(i!==NONE){sw(i,154,P);sd(i,86,S.now+t);}},
    23:(s,g,P)=>{if(S.effectOn(g,23)===NONE){const i=worn(23,g,44,8);if(i!==NONE){frame(i,0,15,0,1);sw(i,92,0);}}const end=S.now+360;for(const o of around(g,w(g,O.X),w(g,O.Y),500)){if(S.effectOn(o,23)!==NONE)continue;const i=worn(23,o,36,8);if(i===NONE)continue;sw(i,92,1);sd(i,86,end);const m=w(o,144);if(m){sw(i,90,m);sw(o,144,7);S.task[o].in=S.task[o].out=null;S.act(o,24,0,110,20,0);}}},
    10:(s,g,P)=>{const h=P>>1;poison(10,g,h+1,h+2);},24:(s,g,P)=>{if(P<=1)poison(10,g,3,5);else if(P===2)poison(10,g,4,6);else poison(10,g,5,20);},
    21:(s,g,P)=>{if(kind[g]!==1)return;const o=S.effectOn(g,21);if(o!==NONE)return more(o,P*SEC);sw(g,O.WAIT,w(g,O.WAIT)*2);sw(g,O.ATTACK,w(g,O.ATTACK)*2);const i=worn(21,g,44,8);if(i!==NONE)sd(i,86,S.now+P*SEC);}};
  S.spellOn=(row,g,P)=>{if(E[row])E[row](NONE,g,P);};

  S.unspell=i=>{const row=w(i,O.SPELL),g=w(i,O.OWNER),ok=S.used(g);if(ok&&row===21){sw(g,O.WAIT,Math.trunc(w(g,O.WAIT)/2));sw(g,O.ATTACK,Math.trunc(w(g,O.ATTACK)/2));}else if(ok&&row===13){sw(g,O.SX,w(i,118));sw(g,O.SY,w(i,120));}
    else if(ok&&row===14){sb(g,O.SORT,0);sw(g,4,0);step(g,0);let n=0;for(let k=S.effectOn(g,13);k!==NONE&&S.used(k);k=w(k,O.NEXT)){sb(k,O.SORT,0);sw(k,4,2*n+4);step(k,0);n++;}if(g===8)S.vars.GN[21]=0;}
    else if(ok&&row===23&&w(i,92)===1&&w(g,144)===7)sw(g,144,w(i,90));
    S.drop(i);let k=i;while(k!==NONE&&S.used(k)){const n=w(k,O.NEXT);S.remove(k);k=n;}};
  const fadeOut=i=>{const n=w(i,O.NEXT),l=n!==NONE&&S.used(n)?[i,n]:[i];if(!w(i,4)){for(const k of l){sw(k,4,1);sb(k,O.DRAW,6);}return true;}if(w(i,4)<8){for(const k of l)sw(k,4,w(k,4)+1);return true;}S.unspell(i);return false;};
  const loop=(i,end)=>{const c=w(i,O.NEXT),two=c!==NONE&&S.used(c);if(w(i,O.FRAME)===end){sw(i,O.FRAME,0);if(two)sw(c,O.FRAME,end+1);step(i,0);if(two)step(c,0);}else{step(i,1);if(two)step(c,1);}};
  S.effectTick=function*(i){const row=uw(i,O.SPELL)&0x3fff,now=S.now,g=w(i,O.OWNER),late=now<d(i,O.LAST),next=()=>{sd(i,O.LAST,now+w(i,O.WAIT));S.riders=true;};
    if(!S.used(g)){S.unspell(i);return;}/* its bearer is gone (ours) */
    switch(row){
      case 9:case 20:if(late)return;if(now>=d(i,86)&&!fadeOut(i))return;loop(i,row===9?4:7);next();return;
      case 11:case 21:case 22:if(late)return;if(now>=d(i,86)){if(row!==11&&!w(i,4))sd(i,86,0);if(!fadeOut(i))return;}step(i,1);next();return;
      case 12:{if(late)return;if(w(i,O.FRAME)===S.frames(i)-1){S.unspell(i);return;}step(i,1);next();if(w(i,O.FRAME)!==3)return;const q=S.box(i,2),R=(q[3]-q[1]>>1)+10;for(const o of around(g,w(g,O.X),w(g,O.Y),R)){if(!S.used(o))continue;S.reg.other=i;S.vars.GN[14]=1;yield* S.fire(o,3);if(S.changed||!S.used(i))return;}return;}
      case 13:{if(late)return;if(d(i,86)&&d(i,86)<now){S.unspell(i);return;}sd(i,O.LAST,now+w(i,O.WAIT));let q=S.before;if(!q)return;q=Object.assign({},q);for(let k=i,n=0;k!==NONE&&S.used(k)&&n<5;k=w(k,O.NEXT),n++){const m={x:w(k,O.X),y:w(k,O.Y),frame:w(k,O.FRAME),state:b(k,O.STATE),face:S.facing(k)};
          if(m.x!==q.x||m.y!==q.y||m.frame!==q.frame||m.state!==q.state||m.face!==q.face){sw(k,O.X,q.x);sw(k,O.Y,q.y);sw(k,O.F40,uw(k,O.F40)&0xdff8|q.face);frame(k,q.frame,q.state,0,1);sw(k,O.SHADOW,0);q=m;}else if(!has(k,O.F40,0x2000)){on(k,O.F40,0x2000);step(k,0);}}return;}
      case 14:if(now>=d(i,86)){S.unspell(i);return;}if(g===8)S.vars.GN[21]=w(i,154);return;
      case 15:case 16:if(late)return;sd(i,O.LAST,now+w(i,O.WAIT));if(w(i,O.FRAME)>=S.frames(i)-1)S.unspell(i);else{step(i,1);S.riders=true;}return;
      case 17:if(late)return;if(w(i,90)>0){if(now>=d(i,86)){S.health(g,1);sw(i,90,w(i,90)-1);sd(i,86,now+SEC);}}else{if(!w(i,4))sd(i,86,0);if(!fadeOut(i))return;}step(i,1);next();return;
      case 18:if(late)return;sd(i,O.LAST,now+w(i,O.WAIT));if(w(i,O.FRAME)>=S.frames(i)-1)S.unspell(i);else{step(i,1);if(w(i,O.FRAME)===6)yield* S.blow(i,0,0,0,0);}return;
      case 23:if(!has(i,O.F40,0x2000)&&!late){sd(i,O.LAST,now+w(i,O.WAIT));if(w(i,O.FRAME)<S.frames(i)-1){step(i,1);S.riders=true;}else if(!w(i,92)){S.unspell(i);return;}else on(i,O.F40,0x2000);}if(w(i,92)===1&&now>=d(i,86))S.unspell(i);return;
      case 10:case 24:if(w(i,90)>0){if(now<d(i,86))return;S.reg.other=i;S.vars.GN[14]=1;yield* S.fire(g,3);if(S.changed||!S.used(i))return;sw(i,90,w(i,90)-1);sd(i,86,now+SEC);}else S.unspell(i);return;}};}

const api={add};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.EntoSpells=api;
})(typeof window!=='undefined'?window:globalThis);
