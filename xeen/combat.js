/* Xeen combat, kept apart from the Xeen player so the way fights run can be swapped.
   Two ways to fight share the same rules (who hits, how hard, what a win is worth):
   classic  the 1990s way: a monster that reaches you starts the fight menu, and everyone takes turns
   mm6      the Day of the Destroyer way (Might and Magic VI): real time in the world, monsters come from where
            they are and archers shoot from afar, heroes act when ready and then recover; Q pauses into turns
   Also here: turning to face an attacker, the red marker that shows where a hit came from, and
   lining monsters up in front of the party for a classic fight. Effects come from fx/fx.js.
   The page hands in everything this needs (ctx); nothing here reaches into the page. */
(function(){
'use strict';
const STYLES={c:'classic',r:'mm6',x:'mm6'};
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
 function turnFrame(dt){if(!turn)return false;turn.t=Math.min(1,turn.t+dt/turn.d);const t=turn.t,e=t<.5?2*t*t:1-2*(1-t)**2;
  player.yaw=turn.y0+(turn.y1-turn.y0)*e;if(t>=1){const r=turn.res;turn=null;r();}return true;}
 function marker(sp){lastFoe=sp;if(inView(sp))return;const d=offView(sp),el=ctx.marker;if(!el)return;
  const way=Math.abs(d)>2.3?'back':d>0?'left':'right';el.className=way;el.textContent=way==='back'?'▼':way==='left'?'◀':'▶';
  if(el.animate)el.animate([{opacity:1},{opacity:1,offset:.35},{opacity:0}],{duration:1300});}
 /* a monster swings at the party */
 function attacked(sp){const out=!inView(sp);marker(sp);ctx.playAttack(sp);
  if(out&&ctx.set('face')==='c'&&style()!=='classic'&&!M.turns&&now()-facedAt>1500){facedAt=now();face(sp);}}
 function faceKey(){if(game.busy)return;const sp=lastFoe&&!lastFoe.userData.dead&&lastFoe.visible?lastFoe:nearFoes(6)[0];if(sp)face(sp);else ctx.toast('No monsters nearby.');}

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

 // ---------- Day of the Destroyer style (Might and Magic VI), the Rabblings way to fight ----------
 /* Real time: monsters come at you from where they are, archers and casters hang back and shoot, and each
    hero acts when ready (Enter or a click attacks with whoever is ready, K casts), then recovers.
    Q pauses into turns: time stands still, every hero acts once, then the monsters take their turn.
    Damage, hit chances and monster numbers are the same rules as the fight menu. */
 const ready=new WeakMap(),glides=new Map();
 const M={turns:false,phase:'party',acted:new Set(),moveAt:0,hudAt:0,sq:'',target:null,pick:null};
 let fx=null;const FX=()=>fx||(fx=window.RabFX&&ctx.camera?RabFX.create({THREE:window.THREE,scene:ctx.scene,camera:ctx.camera,viewRect:ctx.viewRect}):null);
 const recovery=m=>Math.max(700,Math.min(2200,1600-(stat(m,4)-10)*40))*D().rest;   /* speed shortens the wait between swings */
 const isReady=m=>m.hp>0&&(M.turns?M.phase==='party'&&!M.acted.has(m):(ready.get(m)||0)<=now());
 function who(){if(M.pick&&isReady(M.pick))return M.pick;return up().find(isReady)||null;}
 const dist=sp=>{const u=sp.userData,[px,py]=here();return Math.max(Math.abs(u.gx-px),Math.abs(u.gy-py));};
 const far=sp=>Math.hypot(sp.position.x-player.x,sp.position.z-player.z)/S;
 /* nothing solid between the party and a monster: walk the squares between them */
 function clear(sp){const u=sp.userData;let [x,y]=here(),n=0;
  while((x!==u.gx||y!==u.gy)&&n++<24){let nx=x,ny=y;if(Math.abs(u.gx-x)>=Math.abs(u.gy-y))nx+=Math.sign(u.gx-x);else ny+=Math.sign(u.gy-y);
   if(ctx.wallBetween(x,y,nx,ny))return false;x=nx;y=ny;}return true;}
 /* the monster under the crosshair: in front, in sight, nearest the middle of the view */
 function aim(){let best=null,bs=1e9;for(const sp of nearFoes(9)){const o=Math.abs(offView(sp));if(o>0.32||!clear(sp))continue;const sc=o*4+far(sp)*.15;if(sc<bs){bs=sc;best=sp;}}return best;}
 const eye=()=>{const v=new THREE.Vector3();ctx.camera.getWorldPosition(v);v.y-=0.25;return v;};
 const mid=sp=>sp.position.clone();
 /* monsters glide from square to square instead of jumping */
 function glideStep(sp,px,py){const u=sp.userData,gx=u.gx,gy=u.gy,fx0=sp.position.x,fz0=sp.position.z;approach(sp,px,py);
  if(u.gx===gx&&u.gy===gy)return;glides.set(sp,{fx:fx0,fz:fz0,tx:sp.position.x,tz:sp.position.z,t:0,d:Math.max(.3,D().pace/1000*.9)});sp.position.x=fx0;sp.position.z=fz0;}
 function stepGlides(dt){for(const [sp,g] of glides){g.t=Math.min(1,g.t+dt/g.d);const x=g.fx+(g.tx-g.fx)*g.t,z=g.fz+(g.tz-g.fz)*g.t;
  sp.position.x=x;sp.position.z=z;const b=ctx.groundY(x,z);if(sp.userData.anim)sp.userData.anim.base=b;sp.position.y=b+sp.scale.y/2;if(g.t>=1)glides.delete(sp);}}
 function partyHit(f,m,sp){attacked(sp);const d=hitMember(f,m,false);if(d){const F=FX();if(F)F.hurt();}else ctx.toast(f.name+' misses '+m.name+'.');
  if(!up().length){M.turns=false;game.busy=true;ctx.partyFalls(game.gen);}}
 function monsterShoots(sp){const f=foeOf(sp),ms=up(),F=FX();if(!ms.length||!F)return;const m=ms[Math.floor(Math.random()*ms.length)];
  ctx.playAttack(sp);marker(sp);const gen=game.gen;
  F.shot(mid(sp),()=>eye(),f.st.dmgType|0,9*S/4,()=>{if(gen!==game.gen||sp.userData.dead)return;partyHit(f,m,sp);});}
 /* a hero's blow or arrow lands (or doesn't) */
 function lands(sp,dmg,m,kind){const F=FX(),f=foeOf(sp);if(sp.userData.dead||!sp.visible)return;
  if(F)F.burst(mid(sp),dmg?kind:-1);if(!dmg){if(F)F.float(mid(sp),'miss','#cfc8b8');ctx.toast(m.name+' misses the '+f.name+'.');return;}
  if(F)F.float(mid(sp),String(dmg),'#ffd860');if(f.hp-dmg<=0&&F)F.sink(sp);
  ctx.hurtFoe(f,dmg,m.name+' hits',ctx.play());if(f.hp<=0){const r=reward([f]);if(r.exp||r.gold)setTimeout(()=>ctx.toast('+'+r.exp+' experience'+(r.gold?', +'+r.gold+' gold':'')),600);}}
 function shotHit(m,f,die){const acc=stat(m,5);if(Math.random()*100>=Math.max(10,60+(acc-10)*3-f.st.ac))return 0;return Math.max(1,ctx.roll(die)+Math.floor(m.level/2));}
 function used(m){M.pick=null;if(M.turns){M.acted.add(m);if(!up().some(x=>!M.acted.has(x)))monsterTurn();}else ready.set(m,now()+recovery(m));hud();}
 function attack(){if(style()!=='mm6'){return;}if(game.busy||(M.turns&&M.phase!=='party'))return;
  const m=who();if(!m){ctx.toast(M.turns?'Everyone has acted this turn.':'Everyone is still recovering.');return;}
  const sp=M.target||aim();if(!sp){ctx.toast('Nothing to attack ahead.');return;}
  const f=foeOf(sp);
  if(far(sp)<=1.6&&clear(sp)){used(m);ctx.playSwing&&ctx.playSwing();lands(sp,memberHit(m,f),m,0);return;}
  const bow=ctx.bowDie(m),F=FX();
  if(!bow){ctx.toast(m.name+' can\'t reach that far'+(up().some(x=>x!==m&&ctx.bowDie(x))?' (a bow would).':'.'));return;}
  used(m);const gen=game.gen;if(F)F.shot(eye(),()=>sp.visible?mid(sp):null,0,16*S/4,()=>{if(gen===game.gen)lands(sp,shotHit(m,f,bow),m,0);});
  else lands(sp,shotHit(m,f,bow),m,0);}
 async function cast(){if(style()!=='mm6'||game.busy||(M.turns&&M.phase!=='party'))return;
  const m=[who(),...up().filter(isReady)].find(x=>x&&ctx.knownSpells(x).length);if(!m){ctx.toast('No one ready can cast.');return;}
  game.busy=true;const gen=game.gen;let done=false;try{done=await ctx.castInFight(m,nearFoes(9).filter(clear).map(foeOf),ctx.play(),gen);}finally{game.busy=false;}
  if(done&&gen===game.gen)used(m);}
 /* Q: time stands still and the party and monsters take turns, or back to real time */
 function toggleTurns(){if(style()!=='mm6'||game.busy)return;M.turns=!M.turns;M.acted.clear();M.phase='party';M.sq=here().join();
  ctx.toast(M.turns?'Turn-based: time stands still. Each hero acts once, then the monsters move. Q for real time.':'Real time.');hud();}
 function monsterTurn(){M.phase='monsters';hud();const [px,py]=here(),dd=D();let k=0;
  for(const sp of nearFoes(dd.engage+3)){const u=sp.userData;if(u.dead)continue;const d=dist(sp);if(d>dd.engage&&!clear(sp))continue;
   if(beside(sp)){const f=foeOf(sp);for(let a=0;a<Math.max(1,f.st.attacks);a++){const at=k++;setTimeout(()=>{if(u.dead||!M.turns)return;const ms=up();if(ms.length)partyHit(f,ms[Math.floor(Math.random()*ms.length)],sp);},250+at*350);}}
   else if(u.stats.ranged&&d<=6&&clear(sp)){const at=k++;setTimeout(()=>{if(!u.dead&&M.turns)monsterShoots(sp);},250+at*350);}
   else glideStep(sp,px,py);}
  setTimeout(()=>{M.acted.clear();M.phase='party';hud();},Math.max(800,450+k*350));}
 function tickMM6(t){const W=ctx.world;if(!W||!W.mons||!party().length)return true;
  if(t>=M.hudAt){M.hudAt=t+200;hud();}
  if(M.turns){const sq=here().join();if(sq!==M.sq){M.sq=sq;if(M.phase==='party'&&nearFoes(D().engage+3).length)monsterTurn();}return true;}   /* a step is a turn */
  M.sq=here().join();const [px,py]=here(),dd=D(),move=t>=M.moveAt;if(move)M.moveAt=t+dd.pace;
  for(const sp of W.mons.values()){const u=sp.userData;if(!u.stats||u.dead||!sp.visible)continue;const d=dist(sp);if(d>dd.engage+3)continue;
   if(d>dd.engage&&!clear(sp))continue;   /* farther off, it has to see you to come */
   if(beside(sp)){if(!u.next||u.next<t-5000)u.next=t+500+Math.random()*600;
    if(t>=u.next){u.next=t+Math.max(900,2200/Math.max(1,u.stats.attacks))*dd.swing;const ms=up();if(ms.length)partyHit(foeOf(sp),ms[Math.floor(Math.random()*ms.length)],sp);if(!up().length)return true;}}
   else if(u.stats.ranged&&d<=6&&clear(sp)){if(!u.next||u.next<t-8000)u.next=t+900+Math.random()*1400;
    if(t>=u.next){u.next=t+Math.max(1600,3200/Math.max(1,u.stats.attacks))*dd.swing;monsterShoots(sp);}
    else if(move&&d>3&&!glides.has(sp))glideStep(sp,px,py);}   /* archers and casters keep their distance */
   else if(move&&!glides.has(sp))glideStep(sp,px,py);}
  return true;}

 // ---------- the strip along the bottom in a Day of the Destroyer fight ----------
 function hud(){const el=ctx.hud;if(!el)return;const show=style()==='mm6'&&(M.turns||nearFoes(D().engage+1).length>0);
  if(!show){el.style.display='none';return;}const act=who();
  el.innerHTML='<div class="h">'+(M.turns?(M.phase==='party'?'Turn-based: your heroes\' turn':'Turn-based: the monsters\' turn'):'Real time')+
   '<span class="k"> · Enter/click: attack · K: cast · Q: '+(M.turns?'real time':'turns')+' · T: face</span><span class="tc"> · ⚔ attack · ◎ face</span></div>'+
   party().map(m=>{const r=isReady(m);return '<span class="'+(m.hp<=0?'down':r?'ok':'wait')+(m===act?' act':'')+'">'+(m===act?'▸':'')+m.name+' '+(m.hp>0?m.hp+'/'+m.maxHp:'down')+(m.hp>0?(r?' ●':' ○'):'')+'</span>';}).join('');
  el.style.display='block';}

 /* called every frame by the page; true while the view is turning (moving waits) */
 function frame(dt){if(style()==='mm6'){stepGlides(dt);const F=FX();if(F){const show=!game.busy&&ctx.shown();M.target=show?aim():null;
   const f=M.target?foeOf(M.target):null;F.aim(M.target,f?Math.max(0,f.hp/Math.max(1,f.st.hp)):0,f?f.name:'');F.crosshair(show,!!M.target);F.update(dt);}}
  else if(fx){fx.crosshair(false);fx.aim(null);fx.update(dt);}
  return turnFrame(dt);}
 /* the page's monster clock asks first: true when this style moves the monsters itself */
 function tick(t){return style()==='mm6'?tickMM6(t):false;}
 /* monsters reached the party in the classic way */
 function start(sprites){if(style()==='classic')return classic(sprites);}
 function reset(){M.turns=false;M.acted.clear();M.phase='party';glides.clear();if(fx)fx.clear();hud();}
 function pick(m){if(m&&m.hp>0){M.pick=m;hud();}}
 return {DIFF,tick,start,classic,frame,attack,cast,faceKey,face,marker,reset,style,toggleTurns,isReady,pick,rules:{memberHit,foeHit},get turnOn(){return M.turns;}};}
window.XeenCombat={create,DIFF};
})();
