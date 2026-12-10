/* Xeen combat, kept apart from the Xeen player so the way fights run can be swapped.
   Three ways to fight share the same rules (who hits, how hard, what a win is worth):
   classic  the 1990s way: a monster that reaches you starts the fight menu, and everyone takes turns
   turn     turn by turn in the world, as Might and Magic VI did it: monsters move only when you do,
            you can walk away, and the party acts when a monster is beside it (or when you press Enter)
   real     real time: monsters keep coming and swing on their own timers; Enter attacks with whoever is ready
   Also here: turning to face an attacker, the red marker that shows where a hit came from, and
   lining monsters up in front of the party for a classic fight.
   The page hands in everything this needs (ctx); nothing here reaches into the page. */
(function(){
'use strict';
const STYLES={c:'classic',r:'turn',x:'real'};
/* difficulty: the monsters' own Xeen numbers stay the baseline (a dragon is always a dragon);
   these only change what happens around them.
   engage  how close a monster must be before it comes for you (squares)
   pace    time between monster steps in real time (ms)
   swing   how long monsters wait between attacks (x)
   dmg     how hard their hits land (x)
   join    how far away other monsters still join a classic fight (squares; 1 = only those beside you)
   rest    how quickly the party recovers between swings in real time (x, lower is quicker)
   smart   whether monsters try to get round the party instead of queuing in front */
const DIFF={
 story:     {name:'Story',     engage:2,pace:900,swing:1.4, dmg:0.6, join:1,rest:0.8, smart:false},
 adventurer:{name:'Adventurer',engage:3,pace:750,swing:1.2, dmg:0.8, join:1,rest:0.9, smart:false},
 classic:   {name:'Classic',   engage:3,pace:650,swing:1,   dmg:1,   join:1,rest:1,   smart:false},
 expert:    {name:'Expert',    engage:4,pace:500,swing:0.85,dmg:1.15,join:2,rest:1.1, smart:true}};
function create(ctx){
 const {S,player,game}=ctx,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=()=>performance.now();
 const style=()=>STYLES[ctx.set('fight')]||'classic',D=()=>DIFF[ctx.set('diff')]||DIFF.classic;
 const here=()=>[Math.floor(player.x/S),Math.floor(-player.z/S)];
 const party=()=>{const P=ctx.play();return P&&P.party?P.party.members:[];};
 const up=()=>party().filter(m=>m.hp>0);

 // ---------- the rules (the same in every style; numbers are our own stand-ins until the game's are read) ----------
 const stat=(m,i)=>(m.stats[i]||{value:12}).value;
 function memberHit(m,f){const acc=stat(m,5),mig=stat(m,0);
  if(Math.random()*100>=Math.max(10,65+(acc-10)*2-f.st.ac))return 0;
  return Math.max(1,ctx.roll(ctx.weaponDie(m))+Math.max(0,Math.floor((mig-10)/2))+Math.floor(m.level/2));}
 function foeHit(f,m,blocking){
  if(Math.random()*100>Math.min(90,Math.max(10,(blocking?30:55)+Math.min(20,f.st.ac/4)-ctx.armourClass(m)*2)))return 0;
  let d=0;for(let s=0;s<Math.max(1,Math.min(10,f.st.strikes));s++)d+=ctx.roll(f.st.damage||2);d=Math.max(1,Math.round(d*D().dmg));return blocking?Math.ceil(d/2):d;}
 /* a monster in a fight; its wounds stay on it, so one you ran from is still hurt when you come back */
 function foeOf(sp){const u=sp.userData;if(u.hp===undefined)u.hp=Math.max(1,u.stats.hp);
  return {sp,name:u.stats.name,st:u.stats,get hp(){return u.hp;},set hp(v){u.hp=v;}};}
 function reward(foes){const P=ctx.play();let exp=0,gold=0;
  for(const f of foes){if(f.sp.userData.paid)continue;f.sp.userData.paid=true;exp+=f.st.exp||0;gold+=f.st.gold||0;}
  if(!exp&&!gold)return {exp,gold};P.exp=(P.exp||0)+exp;P.gold+=gold;const u=up();for(const m of u)m.exp=(m.exp||0)+Math.floor(exp/Math.max(1,u.length));
  return {exp,gold};}
 function hitMember(f,m,blocking){const dmg=foeHit(f,m,blocking);if(!dmg)return 0;m.hp=Math.max(0,m.hp-dmg);
  ctx.toast(f.name+' hits '+m.name+' for '+dmg+(m.hp<=0?' - '+m.name+' goes down!':''));return dmg;}
 function memberStrikes(m,f){const dmg=memberHit(m,f);if(!dmg){ctx.toast(m.name+' misses.');return;}
  ctx.hurtFoe(f,dmg,m.name+' hits',ctx.play());if(f.hp<=0&&style()!=='classic'){const r=reward([f]);if(r.exp||r.gold)ctx.toast('+'+r.exp+' experience'+(r.gold?', +'+r.gold+' gold':''));}}

 // ---------- where monsters are ----------
 const wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a;};
 const yawTo=sp=>Math.atan2(-(sp.position.x-player.x),-(sp.position.z-player.z));   /* the view looks along (-sin yaw, -cos yaw) */
 const offView=sp=>wrap(yawTo(sp)-player.yaw);
 const inView=sp=>Math.abs(offView(sp))<ctx.halfFov()*0.85;
 function nearFoes(r){const W=ctx.world;if(!W||!W.mons)return [];const [px,py]=here(),out=[];
  for(const sp of W.mons.values()){const u=sp.userData;if(!u.stats||u.dead||!sp.visible)continue;const d=Math.max(Math.abs(u.gx-px),Math.abs(u.gy-py));if(d<=r)out.push([d,sp]);}
  return out.sort((a,b)=>a[0]-b[0]).map(a=>a[1]);}
 function beside(sp){const u=sp.userData,[px,py]=here(),d=Math.abs(u.gx-px)+Math.abs(u.gy-py);return d===0||(d===1&&!ctx.wallBetween(u.gx,u.gy,px,py));}
/* Expert monsters go round: if the side of the party they would reach is taken, they head for a free side */
 function approach(sp,px,py){if(!D().smart){ctx.chase(sp,px,py);return;}const u=sp.userData,taken=new Set(nearFoes(1).filter(beside).map(s=>s.userData.gx+','+s.userData.gy));
  const sides=[[1,0],[-1,0],[0,1],[0,-1]].map(([x,y])=>[px+x,py+y]).filter(([x,y])=>!taken.has(x+','+y)&&!ctx.wallBetween(px,py,x,y));
  if(!sides.length){ctx.chase(sp,px,py);return;}sides.sort((a,b)=>(Math.abs(a[0]-u.gx)+Math.abs(a[1]-u.gy))-(Math.abs(b[0]-u.gx)+Math.abs(b[1]-u.gy)));
  const [tx,ty]=sides[0];if(tx===u.gx&&ty===u.gy)return;ctx.chase(sp,tx,ty)||ctx.chase(sp,px,py);}
 const ahead=list=>list.slice().sort((a,b)=>Math.abs(offView(a))-Math.abs(offView(b)));

 // ---------- turning to face, and the marker that shows where a hit came from ----------
 let turn=null,lastFoe=null,facedAt=0;
 function face(sp){let y=yawTo(sp);if(ctx.stepping())y=Math.round(y/(Math.PI/2))*(Math.PI/2);   /* square by square: face the nearest of the four ways */
  const d=wrap(y-player.yaw);if(Math.abs(d)<0.02)return Promise.resolve();if(turn)turn.res();
  return new Promise(res=>{turn={y0:player.yaw,y1:player.yaw+d,t:0,d:Math.min(0.45,0.16+Math.abs(d)*0.1),res};});}
 /* called every frame by the page; true while the view is turning (moving waits) */
 function frame(dt){if(!turn)return false;turn.t=Math.min(1,turn.t+dt/turn.d);const t=turn.t,e=t<.5?2*t*t:1-2*(1-t)**2;
  player.yaw=turn.y0+(turn.y1-turn.y0)*e;if(t>=1){const r=turn.res;turn=null;r();}return true;}
 function marker(sp){lastFoe=sp;if(inView(sp))return;const d=offView(sp),el=ctx.marker;if(!el)return;
  const way=Math.abs(d)>2.3?'back':d>0?'left':'right';el.className=way;el.textContent=way==='back'?'▼':way==='left'?'◀':'▶';
  if(el.animate)el.animate([{opacity:1},{opacity:1,offset:.35},{opacity:0}],{duration:1300});}
 /* a monster swings at the party */
 function attacked(sp){const out=!inView(sp);marker(sp);ctx.playAttack(sp);
  if(out&&ctx.set('face')==='c'&&style()!=='classic'&&now()-facedAt>1500){facedAt=now();face(sp);}}
 function faceKey(){if(game.busy&&!T.on)return;const sp=lastFoe&&!lastFoe.userData.dead&&lastFoe.visible?lastFoe:nearFoes(6)[0];if(sp)face(sp);else ctx.toast('No monsters nearby.');}

 // ---------- lining up in front of the party (classic look) ----------
 function lineUp(foes){const fx=-Math.sin(player.yaw),fz=-Math.cos(player.yaw),rx=Math.cos(player.yaw),rz=-Math.sin(player.yaw),kept=[];
  foes.forEach((f,i)=>{const sp=f.sp,u=sp.userData,row=i<3?0:1,n=row?Math.min(3,foes.length-3):Math.min(3,foes.length),col=(row?i-3:i)-(n-1)/2;
   const dist=(row?1.75:1.05)*S,off=col*0.5*S,x=player.x+fx*dist+rx*off,z=player.z+fz*dist+rz*off;
   kept.push([sp,sp.position.x,sp.position.z,u.anim?u.anim.base:0]);const base=ctx.groundY(x,z);sp.position.set(x,base+sp.scale.y/2,z);if(u.anim)u.anim.base=base;});
  return ()=>{for(const [sp,x,z,b] of kept){sp.position.x=x;sp.position.z=z;if(sp.userData.anim)sp.userData.anim.base=b;sp.position.y=b+sp.scale.y/2;}};}

 // ---------- classic: the fight menu ----------
 const fightText=foes=>'Enemies: '+foes.filter(f=>f.hp>0).map(f=>f.name+' ('+f.hp+' HP)').join(', ')+
  '\nParty: '+party().map(m=>m.name+' '+(m.hp>0?m.hp+'/'+m.maxHp:'down')).join(', ');
 async function classic(sprites){const P=ctx.play();if(!P.party||game.busy)return;game.busy=true;const gen=game.gen;let back=null;
  const extra=D().join>1?nearFoes(D().join).filter(sp=>!sprites.includes(sp)):[];
  const foes=ahead([...sprites,...extra]).slice(0,6).map(foeOf);
  try{
   if(ctx.set('face')==='c')await face(foes[0].sp);
   if(ctx.set('foes')==='c')back=lineUp(foes);
   await ctx.choose('Monsters attack!',foes.length+' '+(foes.length>1?'enemies':'enemy')+': '+[...new Set(foes.map(f=>f.name))].join(', ')+'.',['Fight']);
   let fled=false;
   while(gen===game.gen){
    const blocking=new Set();
    for(const m of party()){if(m.hp<=0)continue;if(!foes.some(f=>f.hp>0))break;
     const opts=['Fight',...(ctx.knownSpells(m).length?['Cast']:[]),'Block','Run'];let pick;
     for(;;){pick=opts[await ctx.choose(m.name+' ('+m.cls+')'+(m.maxSp?' · SP '+m.sp+'/'+m.maxSp:''),fightText(foes),opts,true)];if(gen!==game.gen)return;
      if(pick!=='Cast')break;const done=await ctx.castInFight(m,foes,P,gen);if(gen!==game.gen)return;if(done)break;}   /* Back from a spell returns to this menu */
     if(pick==='Run'){if(Math.random()<0.5){fled=true;break;}ctx.toast(m.name+' could not get away.');continue;}
     if(pick==='Block'){blocking.add(m);continue;}
     if(pick==='Cast'){await wait(300);continue;}
     const live=foes.filter(x=>x.hp>0);let f=live[0];
     if(live.length>1){const tr=await ctx.choose(m.name+': attack which?',fightText(foes),[...live.map(x=>x.name+' ('+x.hp+' HP)'),'Block instead']);if(gen!==game.gen)return;if(tr>=live.length){blocking.add(m);continue;}f=live[tr];}
     memberStrikes(m,f);await wait(250);if(gen!==game.gen)return;}
    if(fled){ctx.toast('The party runs away!');if(back){back();back=null;}ctx.runFrom(foes[0].sp);break;}
    if(!foes.some(f=>f.hp>0)){const r=reward(foes);await ctx.choose('Victory!','The party wins: +'+r.exp+' experience'+(r.gold?', +'+r.gold+' gold':'')+'.',['Carry on']);break;}
    for(const f of foes){if(f.hp<=0)continue;for(let a=0;a<Math.max(1,f.st.attacks);a++){const u=up();if(!u.length)break;
     const m=u[Math.floor(Math.random()*u.length)];attacked(f.sp);hitMember(f,m,blocking.has(m));await wait(450);if(gen!==game.gen)return;}}
    if(!up().length){if(back){back();back=null;}await ctx.partyFalls(gen);break;}}
  }finally{if(back)back();game.busy=false;}}

 // ---------- turn by turn in the world ----------
 const T={on:false,sq:'',free:false,busy:false};
 function endTurns(){if(!T.on)return;T.on=false;T.free=false;hud();ctx.toast('The fight is over.');}
 async function phase(fn){if(T.busy)return;T.busy=true;game.busy=true;const gen=game.gen;
  try{await fn(gen);}finally{T.busy=false;game.busy=false;hud();}}
 const nearText=()=>{const n=nearFoes(6),t=n.slice(0,4).map(sp=>{const f=foeOf(sp);return f.name+' ('+f.hp+' HP'+(beside(sp)?', beside you':'')+')';}).join(', ');return n.length>4?t+' and '+(n.length-4)+' more nearby':t;};
 async function partyTurn(gen){const P=ctx.play(),blocking=new Set();let walked=false;
  for(const m of party()){if(m.hp<=0)continue;const near=nearFoes(6);if(!near.length)break;const close=ahead(near.filter(beside));
   const opts=[...(close.length?['Fight']:[]),...(ctx.knownSpells(m).length?['Cast']:[]),'Block','Walk'];let pick;
   for(;;){pick=opts[await ctx.choose(m.name+' ('+m.cls+')'+(m.maxSp?' · SP '+m.sp+'/'+m.maxSp:''),'Monsters: '+nearText()+'\nParty: '+party().map(x=>x.name+' '+(x.hp>0?x.hp+'/'+x.maxHp:'down')).join(', ')+
     (close.length?'':'\nNothing is beside you: Walk lets you move, and monsters move as you do.'),opts,true)];if(gen!==game.gen)return;
    if(pick!=='Cast')break;const done=await ctx.castInFight(m,near.map(foeOf),P,gen);if(gen!==game.gen)return;if(done)break;}
   if(pick==='Walk'){walked=true;break;}
   if(pick==='Block'){blocking.add(m);continue;}
   if(pick==='Cast'){await wait(250);continue;}
   let sp=close[0];if(close.length>1){const tr=await ctx.choose(m.name+': attack which?','',[...close.map(s=>{const f=foeOf(s);return f.name+' ('+f.hp+' HP)';}),'Block instead']);if(gen!==game.gen)return;if(tr>=close.length){blocking.add(m);continue;}sp=close[tr];}
   memberStrikes(m,foeOf(sp));await wait(250);if(gen!==game.gen)return;}
  if(walked){T.free=true;return;}   /* walking away: monsters get their turn as you step */
  await monstersTurn(gen,blocking);}
 async function monstersTurn(gen,blocking=new Set()){const [px,py]=here();
  for(const sp of nearFoes(6)){if(gen!==game.gen)return;const u=sp.userData;if(u.dead)continue;
   if(beside(sp)){const f=foeOf(sp);for(let a=0;a<Math.max(1,f.st.attacks);a++){const ms=up();if(!ms.length)break;const m=ms[Math.floor(Math.random()*ms.length)];
     attacked(sp);hitMember(f,m,blocking.has(m));await wait(380);if(gen!==game.gen)return;}}
   else approach(sp,px,py);}
  if(!up().length){T.on=false;await ctx.partyFalls(gen);}}
 function turnTick(){if(T.busy)return true;
  if(!T.on){const n=nearFoes(D().engage);if(!n.length)return false;T.on=true;T.free=false;T.sq=here().join();
   ctx.toast('Turn by turn: monsters move only when you do.');if(ctx.set('face')==='c'&&!inView(n[0]))face(n[0]);hud();}
  if(!nearFoes(6).length){endTurns();return false;}
  const sq=here().join();if(sq!==T.sq){T.sq=sq;T.free=false;phase(g=>monstersTurn(g));return true;}   /* a step is a turn */
  if(!T.free&&nearFoes(1).some(beside))phase(partyTurn);
  return true;}

 // ---------- real time ----------
 const ready=new WeakMap(),R={moveAt:0,hudAt:0};
 const recovery=m=>Math.max(700,Math.min(2200,1600-(stat(m,4)-10)*40))*D().rest;   /* speed shortens the wait between swings */
 function realTick(t){const W=ctx.world;if(!W||!W.mons||!party().length)return true;const [px,py]=here(),move=t>=R.moveAt,dd=D();if(move)R.moveAt=t+dd.pace;
  for(const sp of W.mons.values()){const u=sp.userData;if(!u.stats||u.dead||!sp.visible)continue;const d=Math.max(Math.abs(u.gx-px),Math.abs(u.gy-py));if(d>6)continue;
   if(beside(sp)){if(!u.next||u.next<t-5000)u.next=t+500+Math.random()*600;
    if(t>=u.next){u.next=t+Math.max(900,2200/Math.max(1,u.stats.attacks))*dd.swing;const ms=up();if(ms.length){attacked(sp);hitMember(foeOf(sp),ms[Math.floor(Math.random()*ms.length)],false);}
     if(!up().length){game.busy=true;ctx.partyFalls(game.gen);return true;}}}
   else if(move&&d<=dd.engage+2)approach(sp,px,py);}
  if(t>=R.hudAt){R.hudAt=t+150;hud();}
  return true;}
 function attack(){const st=style();
  if(st==='turn'){if(T.on&&!T.busy){T.free=false;phase(partyTurn);}else if(!T.on)ctx.toast('No monsters nearby.');return;}
  if(st!=='real'||game.busy)return;
  const t=now(),m=up().find(x=>(ready.get(x)||0)<=t);if(!m){ctx.toast('Everyone is still recovering.');return;}
  const close=ahead(nearFoes(1).filter(beside));if(!close.length){ctx.toast('Nothing within reach.');return;}
  ready.set(m,t+recovery(m));memberStrikes(m,foeOf(close[0]));hud();}
 async function cast(){const st=style();if(st==='turn'){attack();return;}if(st!=='real'||game.busy)return;
  const t=now(),m=up().find(x=>(ready.get(x)||0)<=t&&ctx.knownSpells(x).length);if(!m){ctx.toast('No one ready can cast.');return;}
  game.busy=true;const gen=game.gen;try{if(await ctx.castInFight(m,nearFoes(6).map(foeOf),ctx.play(),gen))ready.set(m,now()+recovery(m));}finally{game.busy=false;}}

 // ---------- the strip along the bottom in turn and real-time fights ----------
 function hud(){const el=ctx.hud;if(!el)return;const st=style();const show=(st==='turn'&&T.on)||(st==='real'&&nearFoes(6).length);
  if(!show){el.style.display='none';return;}const t=now();
  el.innerHTML='<div class="h">'+(st==='turn'?'Turn by turn: monsters move when you do<span class="k"> · Enter: act · T: face</span><span class="tc"> · ⚔ act · ◎ face</span>':'Real time<span class="k"> · Enter: attack · K: cast · T: face</span><span class="tc"> · ⚔ attack · ◎ face</span>')+'</div>'+
   party().map(m=>{const r=(ready.get(m)||0)>t;return '<span class="'+(m.hp<=0?'down':r?'wait':'ok')+'">'+m.name+' '+(m.hp>0?m.hp+'/'+m.maxHp:'down')+(st==='real'&&m.hp>0?(r?' ○':' ●'):'')+'</span>';}).join('');
  el.style.display='block';}

 /* the page's monster clock asks first: true when this style moves the monsters itself */
 function tick(t){const st=style();if(st==='turn')return turnTick(t);if(st==='real')return realTick(t);return false;}
 /* monsters reached the party in the classic way */
 function start(sprites){if(style()==='classic')return classic(sprites);}
 function reset(){T.on=false;T.free=false;T.busy=false;hud();}
 return {DIFF,tick,start,classic,frame,attack,cast,faceKey,face,marker,reset,style,rules:{memberHit,foeHit},get turnOn(){return T.on;}};}
window.XeenCombat={create,DIFF};
})();
