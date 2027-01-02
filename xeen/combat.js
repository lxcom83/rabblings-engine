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
const esc=t=>window.XeenSettings.esc(t);
const STYLES={c:'classic',r:'mm6',x:'mm6'};
/* difficulty: the monsters' own Xeen numbers stay the baseline (a dragon is always a dragon);
   these only change what happens around them.
   engage  how close a monster must be before it comes for you (squares)
   pace    time between monster steps in real time (ms)
   swing   how long monsters wait between attacks (x)
   dmg     how hard their hits land (x)
   join    how far away other monsters still join a classic fight (squares; 1 = only those beside you)
   rest    how quickly the party recovers between swings in real time (x, lower is quicker)
   smart   whether monsters try to get round the party instead of queuing in front
   all     whether those that go for everybody in the original (its data, hates 15) strike the whole party in both of our ways to fight too */
/* (ours) in real time who strikes everybody waits this many times longer for the next go: they act far oftener than a round of the original lets them.
   Measured against it: six Devils and a party of level 18, hurt 920 points there, 1839 here without the wait, 881 with it (Classic).
   Taking turns needs none: there everyone has a go a round, as below */
const ALLWAIT=2;
const DIFF={
 story:     {name:'Story',     engage:2,pace:900,swing:1.4, dmg:0.6, join:1,rest:0.8, smart:false,all:false},
 adventurer:{name:'Adventurer',engage:3,pace:750,swing:1.2, dmg:0.8, join:1,rest:0.9, smart:false,all:false},
 classic:   {name:'Classic',   engage:3,pace:650,swing:1,   dmg:1,   join:1,rest:1,   smart:false,all:true},
 expert:    {name:'Expert',    engage:4,pace:500,swing:0.85,dmg:1.15,join:2,rest:1.1, smart:true, all:true}};
function create(ctx){
 const {S,player,game}=ctx,wait=ms=>new Promise(r=>XeenClock.later(r,ms)),now=()=>XeenClock.now();
 const style=()=>STYLES[ctx.set('fight')]||'classic',D=()=>DIFF[ctx.set('diff')]||DIFF.classic;
 const here=()=>[Math.floor(player.x/S),Math.floor(-player.z/S)];
 const party=()=>{const P=ctx.play();return P&&P.party?P.party.members:[];};
 const up=()=>party().filter(m=>m.hp>0);
 /* paralysed or stone heroes are alive but can't act */
 const able=m=>m.hp>0&&(!ctx.canAct||ctx.canAct(m));

 // ---------- the rules (the same in every style). The game's own come from the page; the numbers here are (ours), used only when the ruleset will not load ----------
 const stat=(m,i)=>(m.stats[i]||{value:12}).value;
 function memberHit(m,f){const acc=stat(m,5),mig=stat(m,0);
  const B=k=>ctx.buff?ctx.buff(k):0,C=m.cond||{};   /* Bless: better aim; Heroism, Holy Bonus: harder blows; a curse spoils aim, confusion wastes blows */
  if(C.confused&&Math.random()<.3)return 0;
  if(ctx.gameRules&&ctx.gameRules()&&ctx.heroBlow)return ctx.heroBlow(m,f);   /* the game's own rule */
  if(Math.random()*100>=Math.max(10,65+(acc-10)*2+B('bless')*5-(C.cursed?10:0)+(f.sp&&f.sp.userData.held>0?20:0)-f.st.ac))return 0;   /* a held monster is easier to hit */
  return Math.max(1,(ctx.weaponRoll?ctx.weaponRoll(m):ctx.roll(ctx.weaponDie(m)))+B('hero')+B('holy')+Math.max(0,Math.floor((mig-10)/2))+Math.floor(m.level/2));}
 function foeHit(f,m,blocking){
  if(ctx.gameRules&&ctx.gameRules()&&f.st.hitChance!=null&&ctx.monsterStrike)return ctx.monsterStrike(f.st,m,blocking,D().dmg);   /* the game's own rule (fight-rules.js), what comes with the wound included */
  if(ctx.gameRules&&ctx.gameRules()&&f.st.hitChance!=null){   /* the game's own rule (rulesets/xeen/characters.yaml) */
   const R=ctx.rand,hc=f.st.hitChance|0,sh=ctx.buff?ctx.buff('shield'):0;
   const blow=()=>{const n=f.st.strikes|0,dm=Math.max(1,f.st.damage|0);if(dm===1)return n;let d=0;for(let s=0;s<n;s++)d+=R(1,dm);return d;};   /* one roll per strike (Lord Xeen: 1000 strikes of 1) */
   let d=0;
   if(!(f.st.dmgType|0)){const v=R(1,20);if(v===1)return 0;if(v===20)d+=blow();   /* a natural 20 lands, and may land again */
    if(v+Math.floor(hc/4)+R(1,Math.max(1,hc))>=ctx.armourClass(m)+(blocking?Math.floor((m.level||1)/2)+15:10))d+=blow();}
   else d=blow();
   return Math.max(0,Math.round(d*D().dmg)-sh);}
  if(Math.random()*100>Math.min(90,Math.max(10,(blocking?30:55)+Math.min(20,f.st.ac/4)-ctx.armourClass(m)*2)))return 0;
  let d=0;for(let s=0;s<Math.max(1,Math.min(10,f.st.strikes));s++)d+=ctx.roll(f.st.damage||2);d=Math.max(1,Math.round(d*D().dmg));const sh=ctx.buff?ctx.buff('shield'):0;if(sh)d=Math.max(1,Math.round(d*Math.max(.4,1-sh*.08)));return blocking?Math.ceil(d/2):d;}   /* shields soften every blow */
 /* a monster in a fight; its wounds stay on it, so one you ran from is still hurt when you come back */
 /* a held monster (asleep, tamed, hypnotized) tries a saving throw at each of its goes; it gives up the go if it fails */
 function stays(u){if(!(u.held>0))return false;if(u.deep)return true;   /* the sleep of dragons lasts until a blow */u.held--;if(!u.held||(ctx.monSave&&ctx.monSave(u.stats))){u.held=0;u.asleep=false;ctx.toast((u.stats.name||'The monster')+' comes to its senses.');return false;}return true;}
 function foeOf(sp){const u=sp.userData;if(u.hp===undefined)u.hp=Math.max(1,u.stats.hp);
  return {sp,name:u.stats.name,st:u.stats,get hp(){return u.hp;},set hp(v){u.hp=v;}};}
 /* what those who fell were worth: given as each one fell (fight-world.js, fell); here only the words for it */
 function reward(foes){const r={exp:0,gold:0,gems:0,things:[]};for(const f of foes){const p=f.sp.userData.paid;if(!p||!p.things)continue;r.exp+=p.exp;r.gold+=p.gold;r.gems+=p.gems;r.things.push(...p.things);}
  r.text=[r.exp&&'+'+r.exp+' experience',r.gold&&'+'+r.gold+' gold',r.gems&&'+'+r.gems+(r.gems===1?' gem':' gems'),...r.things.map(t=>'found: '+t)].filter(Boolean).join(', ');return r;}
 const sfx=(n,v)=>{if(ctx.sound)ctx.sound(n,v);};
 /* a blow that lands sounds heavier the bigger the weapon (pow1-5.voc); spells sound of their kind */
 const SPELL_SFX=['pow1','spell001','fire','elecspel','splash3','hiss','photon'];
 function powOf(m){const d=ctx.weaponDie?ctx.weaponDie(m):4;return 'pow'+Math.max(1,Math.min(5,Math.round((d||4)/2.4)));}
 function hitMember(f,m,blocking,quiet){const dmg=foeHit(f,m,blocking);if(!dmg)return 0;if(ctx.hurtHero)ctx.hurtHero(m,dmg);else m.hp=Math.max(0,m.hp-dmg);if(m.hp>0&&ctx.afflict&&!(ctx.monsterStrike&&ctx.gameRules&&ctx.gameRules()))ctx.afflict(m,f.st.special);if(ctx.heroHurt)ctx.heroHurt(m,dmg);
  if(!quiet)ctx.toast(f.name+' hits '+m.name+' for '+dmg+(m.hp<=0?' - '+m.name+' goes down!':''));return dmg;}
 /* those who go for everybody: whom they strike is the original's own rule (fight-rules.js, targets), the ones who are down with the rest; each hero has
    his own roll, saving throw, armour and protections. One line, one sound, every struck face */
 const FR=()=>window.XeenFightRules,strikesAll=f=>!!D().all&&!!FR()&&(f.st.hates|0)===15;
 function hitAll(f,blocking){const hit=[],fell=[];for(const m of FR().targets(f.st,party(),ctx.rand)){const was=m.hp>0,d=hitMember(f,m,!!blocking&&blocking.has(m),true);if(d&&was)hit.push(m.name+' '+d);if(was&&m.hp<=0)fell.push(m.name);}
  ctx.toast(hit.length?f.name+' hits '+hit.join(', ')+(fell.length?' - down: '+fell.join(', '):''):f.name+' misses everyone.');return hit.length;}
 function memberStrikes(m,f){let dmg=memberHit(m,f);if(dmg&&ctx.resisted&&!(ctx.gameRules&&ctx.gameRules()))dmg=ctx.resisted(f.st,0,dmg);   /* physical resistance */
  if(dmg&&f.sp&&f.sp.userData.asleep){f.sp.userData.held=0;f.sp.userData.asleep=false;}   /* a blow wakes a sleeper */
  if(!dmg){sfx('miss');ctx.toast(m.name+' misses.');return;}sfx(powOf(m));
  ctx.hurtFoe(f,dmg,m.name+' hits',ctx.play());if(f.hp<=0&&style()!=='classic'){const r=reward([f]);if(r.text)ctx.toast(r.text);}}

 // ---------- where monsters are ----------
 const wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a;};
 const yawTo=sp=>Math.atan2(-(sp.position.x-player.x),-(sp.position.z-player.z));   /* the view looks along (-sin yaw, -cos yaw) */
 const offView=sp=>wrap(yawTo(sp)-player.yaw);
 const inView=sp=>Math.abs(offView(sp))<ctx.halfFov()*0.85;
 function nearFoes(r){const W=ctx.world;if(!W||!W.mons)return [];const [px,py]=here(),out=[];
  for(const sp of W.mons.values()){const u=sp.userData;if(!u.stats||u.dead||!sp.visible)continue;const d=Math.max(Math.abs(u.gx-px),Math.abs(u.gy-py));if(d<=r)out.push([d,sp]);}
  return out.sort((a,b)=>a[0]-b[0]).map(a=>a[1]);}
 /* within reach in a Day of the Destroyer fight: any of the eight squares around the party (corners too, unless walls
    close off both ways round), for heroes and monsters alike. The fight menu keeps Xeen's own four sides (beside). */
 function reach(sp){const u=sp.userData,[px,py]=here(),dx=u.gx-px,dy=u.gy-py;if(Math.abs(dx)>1||Math.abs(dy)>1)return false;if(!dx&&!dy)return true;
  const W=ctx.wallBetween;if(!dx||!dy)return !W(u.gx,u.gy,px,py);
  return (!W(px,py,u.gx,py)&&!W(u.gx,py,u.gx,u.gy))||(!W(px,py,px,u.gy)&&!W(px,u.gy,u.gx,u.gy));}
 function beside(sp){const u=sp.userData,[px,py]=here(),d=Math.abs(u.gx-px)+Math.abs(u.gy-py);return d===0||(d===1&&!ctx.wallBetween(u.gx,u.gy,px,py));}
/* Expert monsters go round: if the side of the party they would reach is taken, they head for a free side */
 function approach(sp,px,py){if(!D().smart){ctx.chase(sp,px,py);return;}const u=sp.userData,taken=new Set(nearFoes(1).filter(beside).map(s=>s.userData.gx+','+s.userData.gy));
  const sides=[[1,0],[-1,0],[0,1],[0,-1]].map(([x,y])=>[px+x,py+y]).filter(([x,y])=>!taken.has(x+','+y)&&!ctx.wallBetween(px,py,x,y));
  if(!sides.length){ctx.chase(sp,px,py);return;}sides.sort((a,b)=>(Math.abs(a[0]-u.gx)+Math.abs(a[1]-u.gy))-(Math.abs(b[0]-u.gx)+Math.abs(b[1]-u.gy)));
  const [tx,ty]=sides[0];if(tx===u.gx&&ty===u.gy)return;ctx.chase(sp,tx,ty)||ctx.chase(sp,px,py);}
 const ahead=list=>list.slice().sort((a,b)=>Math.abs(offView(a))-Math.abs(offView(b)));

 // ---------- turning to face, and the marker that shows where a hit came from ----------
 let turn=null,lastFoe=null,facedAt=0;
 function face(sp){if(ctx.cancelStep)ctx.cancelStep();let y=yawTo(sp);if(ctx.stepping())y=Math.round(y/(Math.PI/2))*(Math.PI/2);   /* square by square: face the nearest of the four ways */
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
  if(out&&ctx.set('face')==='c'&&style()!=='classic'&&!M.turns&&now()-facedAt>1500&&!(ctx.moving&&ctx.moving())&&now()-(M.movedAt||0)>2500){facedAt=now();face(sp);}}
 function faceKey(){if(game.busy)return;const sp=lastFoe&&!lastFoe.userData.dead&&lastFoe.visible?lastFoe:nearFoes(6)[0];if(sp)face(sp);else ctx.toast('No monsters nearby.');}

 // ---------- lining up in front of the party (classic look) ----------
 function lineUp(foes){const fx=-Math.sin(player.yaw),fz=-Math.cos(player.yaw),rx=Math.cos(player.yaw),rz=-Math.sin(player.yaw),kept=[];
  foes.forEach((f,i)=>{const sp=f.sp,u=sp.userData,row=i<3?0:1,n=row?Math.min(3,foes.length-3):Math.min(3,foes.length),col=(row?i-3:i)-(n-1)/2;
   const dist=(row?1.75:1.05)*S,off=col*0.5*S,x=player.x+fx*dist+rx*off,z=player.z+fz*dist+rz*off;
   kept.push([sp,sp.position.x,sp.position.z,u.anim?u.anim.base:0]);const base=ctx.groundY(x,z);sp.position.set(x,base+sp.scale.y/2,z);if(u.anim)u.anim.base=base;});
  return ()=>{for(const [sp,x,z,b] of kept){sp.position.x=x;sp.position.z=z;if(sp.userData.anim)sp.userData.anim.base=b;sp.position.y=b+sp.scale.y/2;}};}

 // ---------- classic: the fight menu ----------
 const NOWAY='There is nowhere to run to.';
 const fightText=foes=>'Enemies: '+foes.filter(f=>f.hp>0).map(f=>f.name+' ('+f.hp+' HP)').join(', ')+
  (ctx.heroesShown&&ctx.heroesShown()?'':'\nParty: '+party().map(m=>m.name+' '+(m.hp>0?m.hp+'/'+m.maxHp:'down')).join(', '));   /* on a phone they stand right above, with their numbers */
 async function classic(sprites){const P=ctx.play();if(!P.party||game.busy)return;if(ctx.noteFight)ctx.noteFight();game.busy=true;const gen=game.gen;let back=null;M.menu=true;
  const extra=D().join>1?nearFoes(D().join).filter(sp=>!sprites.includes(sp)):[];
  const foes=ahead([...sprites,...extra]).slice(0,6).map(foeOf);M.foes=foes;
  try{
   if(ctx.set('face')==='c')await face(foes[0].sp);
   if(ctx.set('foes')==='c')back=lineUp(foes);
   await ctx.choose('Monsters attack!',foes.length+' '+(foes.length>1?'enemies':'enemy')+': '+[...new Set(foes.map(f=>f.name))].join(', ')+'.',['Fight']);
   let fled=false;
   while(gen===game.gen){
    const blocking=new Set();M.escaped=false;
    for(const m of party()){if(!able(m))continue;if(!foes.some(f=>f.hp>0))break;
     const opts=['Fight',...(ctx.knownSpells(m).length?['Cast']:[]),'Block','Flee'];let pick;
     for(;;){pick=opts[await ctx.choose(m.name+' ('+m.cls+')'+(m.maxSp?' · SP '+m.sp+'/'+m.maxSp:''),fightText(foes),opts,true)];if(gen!==game.gen)return;
      if(pick==='Flee'&&!ctx.runWay(foes.filter(f=>f.hp>0).map(f=>f.sp))){ctx.toast(NOWAY);continue;}if(pick!=='Cast')break;const done=await ctx.castInFight(m,foes,P,gen);if(gen!==game.gen)return;if(done)break;}
     if(M.escaped)break;   /* Time Distortion took the party out of the fight */   /* Back from a spell returns to this menu */
     if(pick==='Flee'){if(Math.random()<0.5){fled=true;break;}ctx.toast(m.name+' could not get away.');continue;}
     if(pick==='Block'){blocking.add(m);continue;}
     if(pick==='Cast'){await wait(300);continue;}
     const live=foes.filter(x=>x.hp>0);let f=live[0];
     if(live.length>1){const tr=await ctx.choose(m.name+': attack which?',fightText(foes),[...live.map(x=>x.name+' ('+x.hp+' HP)'),'Block instead']);if(gen!==game.gen)return;if(tr>=live.length){blocking.add(m);continue;}f=live[tr];}
     memberStrikes(m,f);await wait(250);if(gen!==game.gen)return;}
    if(M.escaped){M.escaped=false;if(back){back();back=null;}break;}
    if(fled){if(back){back();back=null;}const way=ctx.runWay(foes.filter(f=>f.hp>0).map(f=>f.sp));ctx.toast(way?'The party runs away!':NOWAY);if(!way){fled=false;continue;}ctx.runTo(way);break;}
    if(!foes.some(f=>f.hp>0)){const r=reward(foes);await ctx.choose('Victory!','The party wins: '+(r.text||'nothing more')+'.',['Carry on']);break;}
    for(const f of foes){if(f.hp<=0)continue;for(let a=0;a<Math.max(1,f.st.attacks);a++){const u=up();if(!u.length)break;
     if(a===0&&stays(f.sp.userData))break;if(f.sp.userData.held>0)break;
     const m=u[Math.floor(Math.random()*u.length)];attacked(f.sp);if(strikesAll(f))hitAll(f,blocking);else hitMember(f,m,blocking.has(m));await wait(450);if(gen!==game.gen)return;}}
    if(!up().length){if(back){back();back=null;}await ctx.partyFalls(gen);break;}}
  }finally{if(back)back();game.busy=false;M.menu=false;M.foes=null;}}

 // ---------- Day of the Destroyer style (Might and Magic VI), the Rabblings way to fight ----------
 /* Real time: monsters come at you from where they are, archers and casters hang back and shoot, and each
    hero acts when ready (Enter or a click attacks with whoever is ready, K casts), then recovers.
    Q pauses into turns: time stands still, every hero acts once, then the monsters take their turn.
    Damage, hit chances and monster numbers are the same rules as the fight menu. */
 const ready=new WeakMap(),glides=new Map();
 const M={guard:new Map(),turns:false,phase:'party',acted:new Set(),moveAt:0,hudAt:0,sq:'',target:null,pick:null};
 let fx=null;const FX=()=>fx||(fx=window.RabFX&&ctx.camera?RabFX.create({THREE:window.THREE,scene:ctx.scene,camera:ctx.camera,viewRect:ctx.viewRect}):null);
 const recovery=m=>Math.max(700,Math.min(2200,1600-(stat(m,4)-10)*40))*D().rest;   /* speed shortens the wait between swings */
 const monRec=u=>Math.max(500,Math.min(2600,2600-(u.stats.speed||15)*35))*D().swing*(strikesAll({st:u.stats})?ALLWAIT:1);   /* the game's own speed number (4 for a zombie, 35 for a ninja) */
 const SPELL_FX={'Magic Arrow':1,'Sparks':3,'Lightning Bolt':3,'Fire Ball':2,'Cold Ray':4,'Implosion':6,'Moon Ray':6,'Holy Word':6,'Energy Blast':6,'Flying Fist':1,'Acid Spray':5,'Frost Bite':4,'Toxic Cloud':5,'Shrapmetal':1,'Fiery Flail':2,'Poison Volley':5,'Incinerate':2,'Mega Volts':3,'Inferno':2,'Star Burst':6,'Sun Ray':6,'Prismatic Light':6,'Finger of Death':6,'Elemental Storm':6,'Deadly Swarm':5,'Dancing Sword':1,'Mass Distortion':6,'Insect Spray':5};
 /* turn-based: heroes and monsters share one queue; whoever's next go comes soonest acts. now: who has the go; had: who has had one this round */
 const Q={at:new Map(),clock:0,cur:null,timer:0,held:false,ending:false,now:null,had:new Set()};
 /* taking turns goes by rounds, as the original's fights do (2667:26b5): a go each for heroes and monsters, however quick; the difficulty alone makes one
    side's come round sooner. Whoever shoots does so from three squares at most and walks up all the same (1813:25d1) */
 const ROUND=1100,SHOT=3,goOf=()=>ROUND*D().rest,monGo=()=>ROUND*D().swing;
 /* how much of the wait for the next go is still to come, 1 to 0, in real time or by turns. Turning turns on or off carries it over, so that nobody gains or loses a go by it */
 const waitOf=a=>{const left=a.userData?((a.userData.next||0)-now())/monRec(a.userData):((ready.get(a)||0)-now())/recovery(a);return Math.max(0,Math.min(1,left));},turnOf=a=>(a.userData?monGo():goOf())/1000;
 const isReady=m=>able(m)&&(M.turns?m===Q.cur:(ready.get(m)||0)<=now());
 function who(){if(M.turns)return Q.cur&&able(Q.cur)?Q.cur:null;if(M.pick&&up().includes(M.pick)&&isReady(M.pick))return M.pick;return up().find(isReady)||null;}
 const dist=sp=>{const u=sp.userData,[px,py]=here();return Math.max(Math.abs(u.gx-px),Math.abs(u.gy-py));};
 const far=sp=>Math.hypot(sp.position.x-player.x,sp.position.z-player.z)/S;
 /* nothing solid between the party and a monster: walk the squares between them */
 function clear(sp){const u=sp.userData;let [x,y]=here(),n=0;
  while((x!==u.gx||y!==u.gy)&&n++<24){let nx=x,ny=y;if(Math.abs(u.gx-x)>=Math.abs(u.gy-y))nx+=Math.sign(u.gx-x);else ny+=Math.sign(u.gy-y);
   if(ctx.wallBetween(x,y,nx,ny))return false;x=nx;y=ny;}return true;}
 /* what may strike the party may be struck back: round a corner either way about, though the straight look past it is shut */
 const open=sp=>reach(sp)||clear(sp);
 /* the monster under the crosshair: in front, in sight, nearest the middle of the view */
 function aim(){let best=null,bs=1e9;for(const sp of nearFoes(9)){const o=Math.abs(offView(sp));if(o>0.32||!open(sp))continue;const sc=o*4+far(sp)*.15;if(sc<bs){bs=sc;best=sp;}}return best;}
 const eye=()=>{const v=new THREE.Vector3();ctx.camera.getWorldPosition(v);v.y-=0.25;return v;};
 const mid=sp=>sp.position.clone();
 /* monsters glide from square to square instead of jumping */
 function glideStep(sp,px,py){const u=sp.userData,gx=u.gx,gy=u.gy,fx0=sp.position.x,fz0=sp.position.z;approach(sp,px,py);
  if(u.gx===gx&&u.gy===gy)return;glides.set(sp,{fx:fx0,fz:fz0,tx:sp.position.x,tz:sp.position.z,t:0,d:Math.max(.3,D().pace/1000*.9)});sp.position.x=fx0;sp.position.z=fz0;}
 function stepGlides(dt){for(const [sp,g] of glides){g.t=Math.min(1,g.t+dt/g.d);const x=g.fx+(g.tx-g.fx)*g.t,z=g.fz+(g.tz-g.fz)*g.t;
  sp.position.x=x;sp.position.z=z;const b=ctx.groundY(x,z);if(sp.userData.anim)sp.userData.anim.base=b;sp.position.y=b+sp.scale.y/2;if(g.t>=1)glides.delete(sp);}}
 function partyHit(f,m,sp){if(M.fallen||m.hp<=0)return;attacked(sp);const all=strikesAll(f),guards=h=>(M.guard.get(h)||0)>now(),d=all?hitAll(f,{has:guards}):hitMember(f,m,guards(m));if(d){const F=FX();if(F)F.hurt();}else if(!all)ctx.toast(f.name+' misses '+m.name+'.');
  if(!up().length){M.fallen=true;if(M.turns)leaveTurns();game.busy=true;ctx.partyFalls(game.gen);return;}
  if(M.turns&&Q.cur&&!able(Q.cur)){Q.cur=null;XeenClock.cancel(Q.timer);Q.timer=XeenClock.later(advance,300);}}   /* the hero whose turn it was went down */
 function monsterShoots(sp){const f=foeOf(sp),ms=up(),F=FX();if(!ms.length||!F)return;const m=ms[Math.floor(Math.random()*ms.length)];
  ctx.playAttack(sp);marker(sp);const gen=game.gen;
  const ep=M.escapes|0;F.shot(mid(sp),()=>eye(),f.st.dmgType|0,9*S/4,()=>{if(gen!==game.gen||ep!==(M.escapes|0)||sp.userData.dead||M.fallen||(game.busy&&!Q.held))return;   /* a shot in the air misses a party that has slipped away */
  const u2=up();if(!u2.length)return;partyHit(f,u2.includes(m)?m:u2[Math.floor(Math.random()*u2.length)],sp);});}
 /* a hero's blow or arrow lands (or doesn't) */
 function lands(sp,dmg,m,kind,spell,note){if(spell&&ctx.harmOf)sp.userData.glow={kind:ctx.harmOf(spell),from:XeenClock.now()};const F=FX(),f=foeOf(sp);if(sp.userData.dead||!sp.visible)return;
  if(!spell&&dmg&&ctx.resisted&&!(ctx.gameRules&&ctx.gameRules()))dmg=ctx.resisted(f.st,0,dmg);   /* weapons: the monster's physical resistance (the game's rule does it in the blow) */
  if(note){if(note.held){sp.userData.held=Math.max(sp.userData.held||0,note.held);sp.userData.asleep=!!note.asleep;sp.userData.deep=!!note.deep;sp.userData.next=now()+monRec(sp.userData);}if(note.text){ctx.toast(m.name+'\'s '+spell+': '+f.name+' '+note.text);if(!dmg){if(F)F.float(mid(sp),note.short||'','#9fd0ff');return;}}}
  if(dmg&&sp.userData.asleep){sp.userData.held=0;sp.userData.asleep=false;}   /* a blow wakes a sleeper */
  if(F)F.burst(mid(sp),dmg?kind:-1);sfx(!dmg?'miss':spell?SPELL_SFX[kind|0]||'pow1':powOf(m));if(!dmg){if(F)F.float(mid(sp),'miss','#cfc8b8');ctx.toast(m.name+' misses the '+f.name+'.');return;}
  if(F)F.float(mid(sp),String(dmg),'#ffd860');if(f.hp-dmg<=0&&F)F.sink(sp);else if(F&&F.flinch)F.flinch(sp);
  ctx.hurtFoe(f,dmg,spell?m.name+'\'s '+spell+' hits':m.name+' hits',ctx.play());if(f.hp<=0){const r=reward([f]);if(r.text)XeenClock.later(()=>ctx.toast(r.text),600);}}
 function shotHit(m,f,die){if(ctx.gameRules&&ctx.gameRules()&&ctx.heroBlow){const b=(m.gear||[]).find(g=>g.cat==='weapons'&&g.worn===4);if(b)return ctx.heroBlow(m,f,b);}const acc=stat(m,5);if(Math.random()*100>=Math.max(10,60+(acc-10)*3-f.st.ac))return 0;return Math.max(1,ctx.roll(die)+Math.floor(m.level/2));}
 /* the shield up until this hero's next go; or try to get the party away, by the fight menu's rule: one time in two (the strip's Block and Run, wide.js). Neither is free: both take the hero's go, the shield is down again when his next one comes, and nobody runs from what is not upon him */
 function block(){const m=who();if(style()!=='mm6'||game.busy||!m)return;used(m);M.guard.set(m,M.turns?Infinity:now()+recovery(m));ctx.toast(m.name+' blocks.');}
 function flee(){const m=who();if(style()!=='mm6'||game.busy||!m)return;const L=nearFoes(1).filter(reach);if(!L.length){ctx.toast('Nobody is upon you yet: just walk away.');return;}
  const way=ctx.runWay(L);if(!way){ctx.toast(NOWAY);return;}   /* nothing is lost by asking */
  if(Math.random()<.5){leaveTurns();ctx.toast('The party runs away!');ctx.runTo(way);}else{used(m);ctx.toast(m.name+' could not get away.');}}
 function used(m){M.guard.delete(m);M.pick=null;if(M.turns)heroDone(m);else ready.set(m,now()+recovery(m));hud();}
 /* quiet: a mouse-look click; with nothing to hit it just looks around and says nothing */
 function attack(at,quiet){if(style()!=='mm6'){return;}if(game.busy)return;
  if(quiet&&!at&&!M.target&&!aim())return;
  const m=who();if(!m){ctx.toast(M.turns?'Everyone has acted this turn.':'Everyone is still recovering.');return;}
  const sp=at||M.target||aim();if(!sp){if(!quiet)ctx.toast('Nothing to attack ahead.');return;}if(!open(sp)){ctx.toast('Something is in the way.');return;}
  const f=foeOf(sp);
  if(reach(sp)){used(m);ctx.playSwing&&ctx.playSwing();lands(sp,memberHit(m,f),m,0);return;}
  const bow=ctx.bowDie(m),F=FX();
  if(!bow){ctx.toast(m.name+' can\'t reach that far'+(up().some(x=>x!==m&&ctx.bowDie(x))?' (a bow would).':'.'));return;}
  used(m);const gen=game.gen;if(F)F.shot(eye(),()=>sp.visible?mid(sp):null,0,16*S/4,()=>{if(gen===game.gen)lands(sp,shotHit(m,f,bow),m,0);});
  else lands(sp,shotHit(m,f,bow),m,0);}
 /* K: choose a spell; it becomes this hero's Quick Spell and is cast at once */
 async function cast(){if(style()!=='mm6'||game.busy)return;
  const m=[who(),...(M.turns?[]:up().filter(isReady))].find(x=>x&&ctx.knownSpells(x).length);if(!m){ctx.toast(M.turns?'This hero knows no spells.':'No one ready can cast.');return;}
  const ks=ctx.knownSpells(m),SP=ctx.spells();game.busy=true;let r;
  try{r=await ctx.choose(m.name+': cast which spell?','It becomes '+m.name+'\'s Quick Spell (right-click). SP '+m.sp+'/'+m.maxSp,[...ks.map(n=>n+' ('+(ctx.spCost?ctx.spCost(n,m):SP[n].sp)+' SP)'),'Back']);}finally{game.busy=false;}
  if(r>=ks.length)return;m.quick=ks[r];M.pick=m;quick();}
 /* right-click: the ready hero casts their Quick Spell at the monster clicked (or under the crosshair). Spells always hit. */
 /* spell and hero: an item's power, used by the hero who is up */
 function quick(at,spell,hero){if(style()!=='mm6'||game.busy)return;if(hero&&!isReady(hero)){ctx.toast(hero.name+(M.turns?' must wait for their turn.':' isn\'t ready yet.'));return;}const m=hero||who();if(!m){ctx.toast(M.turns?'Wait for a hero\'s turn.':'Everyone is still recovering.');return;}
  const SP=ctx.spells(),n=spell||m.quick||null;
  if(!n){ctx.toast(m.name+' has no Quick Spell yet: choose one under Cast.');return;}
  const sp=SP[n];if(!sp){ctx.toast('The effect of '+n+' is not in yet.');return;}const cost=ctx.spCost?ctx.spCost(n,m):sp.sp;
  /* a spell for one of the heroes goes to whoever needs it most */
  const one=ctx.onOne&&ctx.onOne[n];if(one){const need={'Cure Poison':'poisoned','Suppress Poison':'poisoned','Cure Disease':'diseased','Suppress Disease':'diseased','Cure Paralysis':'paralysed','Stone to Flesh':'stone','Raise Dead':'dead','Resurrect':'eradicated','Revitalize':'weak'}[n];
   const w=need?party().find(x=>x.cond&&x.cond[need]):party().filter(x=>x.hp<x.maxHp&&!ctx.gone(x)).sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)[0];if(!w){ctx.toast('No one needs '+n+'.');return;}
   if(!ctx.payFor(m,n))return;ctx.toast(one(w,w.maxHp,ctx.casterNow(m))||n+' does nothing for '+w.name+'.');used(m);if(window.xeenLayout)xeenLayout.draw(true);return;}
  if((ctx.onAll&&ctx.onAll[n])||sp.do||sp.buff){if(game.busy)return;game.busy=true;return Promise.resolve(ctx.castWorld(m,n,true)).then(ok=>{if(ok)used(m);}).finally(()=>{game.busy=false;});}
  if(m.sp<cost){ctx.toast(m.name+' hasn\'t the spell points for '+n+'.');return;}
  const atk=ctx.spellAttack?ctx.spellAttack(n,m):{all:!!sp.all,roll:()=>ctx.dice(sp.all||sp.one)};
  const tg=atk.all?nearFoes(9).filter(x=>open(x)&&inView(x)):[at||M.target||aim()].filter(x=>x&&open(x));
  if(!tg.length){ctx.toast('Nothing in sight to cast '+n+' at.');return;}
  if(ctx.payFor&&!ctx.payFor(m,n))return;if(!ctx.payFor)m.sp-=cost;used(m);const kind=SPELL_FX[n]!==undefined?SPELL_FX[n]:1,F=FX(),gen=game.gen;
  for(const x of tg){const fx=foeOf(x),h=atk.hit?atk.hit(fx.st,fx):{dmg:atk.roll()},dmg=h.dmg;if(F)F.shot(eye(),()=>x.visible?mid(x):null,kind,12*S/4,()=>{if(gen===game.gen)lands(x,dmg,m,kind,n,h);});else lands(x,dmg,m,kind,n,h);}}
 /* the monster under a point on the screen (a click or a tap with a free pointer) */
 let ray=null;
 function pickAt(cx,cy){if(!ctx.camera||!window.THREE)return null;ray=ray||new THREE.Raycaster();const r=ctx.viewRect();
  const v=new THREE.Vector2((cx-r.x)/r.w*2-1,-((cy-r.y)/r.h)*2+1);ray.setFromCamera(v,ctx.camera);ray.camera=ctx.camera;
  const hit=ray.intersectObjects(nearFoes(12).filter(x=>x.visible),false)[0];return hit?hit.object:null;}
 function hover(sp){M.hover=sp||null;}
 /* Q: time stands still; heroes and monsters act one at a time, soonest first; Q again for real time */
 function holdBusy(){if(!game.busy){game.busy=true;Q.held=true;}}
 function releaseBusy(){if(Q.held){game.busy=false;Q.held=false;}}
 function toggleTurns(){if(style()!=='mm6')return;if(M.turns){if(game.busy&&!Q.held)return;   /* not from behind a menu */leaveTurns();ctx.toast('Real time.');hud();return;}if(game.busy)return;
  M.turns=true;Q.at.clear();for(const a of [...Q.had])if(!waitOf(a))Q.had.delete(a);for(const [m,till] of M.guard)if(till>now())M.guard.set(m,Infinity);Q.step=Math.max(0,M.moveAt-now());Q.now=null;Q.clock=0;Q.cur=null;Q.ending=false;M.sq=here().join();ctx.toast(document.body.classList.contains('rab-bronze')?'By turns now: time stands still.':'Turn-based: time stands still. Heroes and monsters act in turn, a go each a round. '+(ctx.set('keys')==='r'?'Enter':'B')+' for real time.');advance();}
 /* back to real time. Whoever has had a go goes on waiting for the next one, heroes and monsters alike; over: there is nobody left to fight, and nobody waits */
 function leaveTurns(over){XeenClock.cancel(Q.timer);if(M.turns){for(const [a,at] of Q.at){const w=over?0:Math.max(0,Math.min(1,(at-Q.clock)/turnOf(a)));if(a.userData)a.userData.next=now()+w*monRec(a.userData);else ready.set(a,now()+w*recovery(a));}
   for(const m of [...M.guard.keys()])if(waitOf(m))M.guard.set(m,ready.get(m));else M.guard.delete(m);M.moveAt=now()+(Q.step||0);if(over)Q.had.clear();}
  M.turns=false;Q.now=null;Q.cur=null;Q.ending=false;releaseBusy();}
 /* a step in turn-based mode spends the party's turn (as the game's action points do): every ready hero is marked done,
    and control passes to the monsters, so you can edge away but not simply outrun them */
 function endPartyTurn(){if(Q.ending)return;Q.ending=true;for(const m of up()){Q.at.set(m,Q.clock+goOf()/1000);Q.had.delete(m);Q.had.add(m);}Q.cur=null;hud();XeenClock.cancel(Q.timer);Q.timer=XeenClock.later(advance,120);}
 function actors(){const dd=D(),out=up().filter(able);for(const sp of nearFoes(dd.engage+3))if(open(sp))out.push(sp);return out;}
 /* a monster nobody has met yet begins somewhere in the round. Whoever was away (out of sight, paralysed, dead) has missed those goes and comes in now, not once for each */
 function nextOf(a){if(!Q.at.has(a)){const u=a.userData;Q.at.set(a,Q.clock+(u&&(!u.next||u.next<now()-5000)?Math.random():waitOf(a))*turnOf(a));}if(a!==Q.cur&&Q.at.get(a)<Q.clock)Q.at.set(a,Q.clock);return Q.at.get(a);}
 /* the round as the row of turns shows it: who has had a go, whose go it is, who is still to come */
 function round(){const all=order(),there=a=>all.includes(a),n=Q.now&&there(Q.now)?Q.now:null,gone=[...Q.had].filter(a=>a!==n&&there(a)),left=all.filter(a=>a!==n&&!Q.had.has(a)),L=[...gone.map(a=>[a,'had']),...(n?[[n,'now']]:[]),...left.map(a=>[a,''])],at=Math.max(0,Math.min(gone.length-2,L.length-8));return L.slice(at,at+8);}
 function order(){return actors().map(a=>[nextOf(a),a]).sort((x,y)=>x[0]-y[0]).map(x=>x[1]);}
 function advance(){XeenClock.cancel(Q.timer);if(!M.turns)return;const all=order(),a=all[0];
  if(!a||!all.some(x=>x.userData)||!up().length){leaveTurns(!nearFoes(D().engage+3).some(sp=>!sp.userData.dead&&sp.visible));if(up().length)ctx.toast('No monsters near: back to real time.');hud();return;}
  Q.clock=Q.at.get(a);if(Q.had.has(a))Q.had.clear();Q.now=a;   /* the first to come round again begins the next round */
  if(!a.userData){M.guard.delete(a);Q.cur=a;Q.ending=false;releaseBusy();hud();return;}   /* a hero: a fresh party turn, wait for the player */
  Q.cur=null;holdBusy();hud();
  const gen=game.gen;Q.timer=XeenClock.later(()=>{if(!M.turns||gen!==game.gen)return;if(game.busy&&!Q.held){Q.timer=null;Q.timer=XeenClock.later(advance,400);return;}monsterActs(a);Q.had.add(a);Q.at.set(a,Q.clock+monGo()/1000);Q.timer=XeenClock.later(advance,450);},280);}
 function monsterActs(sp){const u=sp.userData;if(u.dead||!sp.visible)return;if(stays(u))return;const [px,py]=here();
  if(reach(sp)){const f=foeOf(sp);for(let a=0;a<Math.max(1,f.st.attacks);a++){const gen=game.gen,ep=M.escapes|0;XeenClock.later(()=>{const ms=up();if(gen===game.gen&&ep===(M.escapes|0)&&(M.turns||!game.busy&&reach(sp))&&!u.dead&&ms.length)partyHit(f,ms[Math.floor(Math.random()*ms.length)],sp);},a*250);}}
  else if(u.stats.ranged&&dist(sp)<=SHOT&&clear(sp)){monsterShoots(sp);if(dist(sp)>1)glideStep(sp,px,py);}
  else glideStep(sp,px,py);}
 function heroDone(m){Q.had.add(m);Q.at.set(m,Q.clock+goOf()/1000);Q.cur=null;hud();XeenClock.cancel(Q.timer);Q.timer=XeenClock.later(advance,250);}
 /* X: the hero whose turn it is lets the go pass */
 function waitTurn(){if(!M.turns||!Q.cur)return;ctx.toast(Q.cur.name+' waits.');heroDone(Q.cur);}
 function tickMM6(t){const W=ctx.world;if(!W||!W.mons||!party().length){if(M.turns)leaveTurns();if(t>=M.hudAt){M.hudAt=t+200;hud();}return true;}
  if(t>=M.hudAt){M.hudAt=t+200;hud();}
  if(ctx.standing())return true;   /* the party has not stirred since the game began */
  if(M.turns){const sq=here().join();if(sq!==M.sq){M.sq=sq;endPartyTurn();}return true;}   /* a step spends the party's turn, then the monsters act */
  {const sq=here().join();if(sq!==M.sq)M.movedAt=now();M.sq=sq;}const [px,py]=here(),dd=D(),move=t>=M.moveAt;if(move)M.moveAt=t+dd.pace;
  for(const sp of W.mons.values()){const u=sp.userData;if(!u.stats||u.dead||!sp.visible)continue;const d=dist(sp);if(d>dd.engage+3)continue;
   if(u.held>0){if(!u.next||t>=u.next){u.next=t+monRec(u);if(stays(u))continue;}else continue;}   /* asleep or held by a spell: it misses its goes */
   if(d>dd.engage&&!clear(sp))continue;   /* farther off, it has to see you to come */
   if(reach(sp)){if(!u.next||u.next<t-5000)u.next=t+500+Math.random()*600;
    if(t>=u.next){u.next=t+monRec(u);const ms=up();if(ms.length)partyHit(foeOf(sp),ms[Math.floor(Math.random()*ms.length)],sp);if(!up().length)return true;}}
   else if(u.stats.ranged&&d<=6&&clear(sp)){if(!u.next||u.next<t-8000)u.next=t+900+Math.random()*1400;
    if(t>=u.next){u.next=t+monRec(u)*1.4;monsterShoots(sp);}
    else if(move&&d>3&&!glides.has(sp))glideStep(sp,px,py);}   /* archers and casters keep their distance */
   else if(move&&!glides.has(sp))glideStep(sp,px,py);}
  return true;}

 // ---------- the turn-order strip across the top in turn-based (sheet N art) ----------
 const thumbs=new Map();
 function thumbOf(a){if(!a.userData){return ctx.faceOf?ctx.faceOf(a):null;}
  const img=a.material&&a.material.map&&a.material.map.image;if(!img||!img.width)return null;
  let c=thumbs.get(img);if(c)return c;
  /* crop to the picture's opaque part so small monsters still fill the slot */
  const w=img.width,h=img.height,t=document.createElement('canvas');t.width=w;t.height=h;const tg=t.getContext('2d');tg.drawImage(img,0,0);
  let x0=w,y0=h,x1=-1,y1=-1;try{const d=tg.getImageData(0,0,w,h).data;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(d[(y*w+x)*4+3]>40){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}}catch(e){}
  if(x1<0){x0=0;y0=0;x1=w-1;y1=h-1;}const cw=x1-x0+1,ch=y1-y0+1,k=Math.min(48/cw,48/ch);
  c=document.createElement('canvas');c.width=c.height=48;const g=c.getContext('2d');g.imageSmoothingEnabled=false;
  g.drawImage(t,x0,y0,cw,ch,(48-cw*k)/2,(48-ch*k)/2,cw*k,ch*k);thumbs.set(img,c);return c;}
 let rail=null;
 function railShow(){const on=style()==='mm6'&&M.turns&&ctx.shown();
  if(!on){if(rail)rail.style.display='none';document.body.classList.remove('turnrail');return;}
  if(!rail){rail=document.createElement('div');rail.id='turnrail';document.body.appendChild(rail);}
  const url=n=>window.RabSkin?RabSkin.url('turn',n):'';rail.style.backgroundImage='url('+url('rail')+')';
  rail.style.top='8px';   /* messages move down below the strip */
  document.body.classList.add('turnrail');document.body.style.setProperty('--railb',Math.round(rail.getBoundingClientRect().bottom+20)+'px');
  const list=round(),sig=list.map(([a,k])=>k+(a.uuid||a.name)+(a.userData?'':thumbOf(a)?'+':'-')).join('|');if(sig===rail.dataset.sig&&rail.style.display!=='none')return;rail.dataset.sig=sig;rail.innerHTML='';
  list.forEach(([a,k])=>{const mon=!!a.userData,s=document.createElement('div');s.className='slot'+(k?' '+k:'')+(mon?' mon':'');
   s.style.backgroundImage='url('+url(k==='now'?(mon?'slot-red':'slot-gold'):'slot')+')';s.title=(mon?a.userData.stats.name:a.name)+(k==='had'?': has had a go':'');
   const t=thumbOf(a);if(t){const c=t.cloneNode?document.createElement('canvas'):null;if(c){c.width=t.width;c.height=t.height;c.getContext('2d').drawImage(t,0,0);s.appendChild(c);}}
   const n=document.createElement('b');n.textContent=mon?a.userData.stats.name:a.name;s.appendChild(n);rail.appendChild(s);});
  rail.style.display=list.length?'flex':'none';document.body.style.setProperty('--railb',Math.round(rail.getBoundingClientRect().bottom+20)+'px');}

 // ---------- the strip along the bottom in a Day of the Destroyer fight ----------
 /* monsters close enough to get at the party (no resting, the strip shows) */
 function threat(){return nearFoes(D().engage+1).some(sp=>!sp.userData.dead&&open(sp));}
 function hud(){railShow();const el=ctx.hud;if(!el)return;const show=style()==='mm6'&&(M.turns||threat()),B=document.body.classList,frame=B.contains('lay-classic')&&B.contains('lay-on');
  /* in Xeen's frame a light round the face tells whose turn it is */
  {const at=show&&frame?party().indexOf(who()):-1;for(const f of document.querySelectorAll('#lay-classic .lay-hot[data-face]'))f.classList.toggle('acts',+f.dataset.face===at);}
  if(!show){el.style.display='none';if(M.inFight&&!M.quietAt)M.quietAt=now();if(M.quietAt&&now()-M.quietAt>10000)M.inFight=false;return;}M.quietAt=0;const act=who();
  /* the key reminders show for the first few fights, then step aside (Might and Magic VI shows none) */
  if(!M.inFight){M.inFight=true;M.fights=(+window.XeenSettings.get('fights',0)||0)+1;window.XeenSettings.keep('fights',M.fights);}
  if(!frame||!((M.fights||1)<=3||M.turns)){el.style.display='none';return;}   /* the bronze screens say it in their own strip */
  el.innerHTML='<div class="h">'+(M.turns?(Q.cur?esc(Q.cur.name)+'\'s turn':'The monsters act'):'Real time<span class="k">&nbsp;· '+(ctx.set('keys')==='r'?'A':'Enter')+' attacks</span><span class="tc">&nbsp;· tap a monster</span>')+'</div>';   /* the faces and gems are there already */
  el.style.display='block';}

 /* called every frame by the page; true while the view is turning (moving waits) */
 function frame(dt){if(style()==='mm6'){stepGlides(dt);const F=FX();if(F){const show=(!game.busy||Q.held)&&ctx.shown();M.target=show?(M.hover&&M.hover.visible&&!M.hover.userData.dead?M.hover:aim()):null;
   const f=M.target?foeOf(M.target):null;F.aim(M.target,f?Math.max(0,f.hp/Math.max(1,f.st.hp)):0,f?f.name:'',!!f&&!reach(M.target)&&!(who()&&ctx.bowDie(who())));F.crosshair(show,!!M.target);F.update(dt);}}
  else if(fx){fx.crosshair(false);fx.aim(null);fx.update(dt);}
  return turnFrame(dt);}
 /* the page's monster clock asks first: true when this style moves the monsters itself */
 function tick(t){return style()==='mm6'?tickMM6(t):false;}
 /* monsters reached the party in the classic way */
 function start(sprites){if(style()==='classic')return classic(sprites);}
 function reset(){leaveTurns();Q.at.clear();for(const [sp,g] of glides){sp.position.x=g.tx;sp.position.z=g.tz;}glides.clear();M.hover=null;M.target=null;M.pick=null;M.fallen=false;if(fx)fx.clear();hud();}
 function pick(m){if(m&&m.hp>0){M.pick=m;hud();}}
 /* Tab in Day of the Destroyer keys: the next ready hero (portraits show who) */
 function nextHero(){const r=up().filter(isReady);if(!r.length){ctx.toast('No one is ready yet.');return;}if(M.turns&&r.length<2){ctx.toast('It is '+r[0].name+'\'s turn.');return;}const i=r.indexOf(M.pick||who());M.pick=r[(i+1)%r.length];ctx.toast(M.pick.name+' is up.');hud();}
 /* Time Distortion: the fight is left behind */
 function escape(){M.escapes=(M.escapes|0)+1;M.escaped=style()!=='mm6';if(M.turns)leaveTurns();M.inFight=0;M.target=null;hud();}
 return {block,flee,reaches:reach,ways:L=>ctx.runWay(L),get menuOn(){return !!M.menu;},get foes(){return M.foes;},DIFF,threat,nextHero,who,escape,inFight:()=>style()==='mm6'&&(M.turns||threat()),target:()=>M.target||aim(),tick,start,classic,frame,attack,cast,quick,wait:waitTurn,pickAt,hover,faceKey,face,marker,reset,style,toggleTurns,isReady,pick,rules:{memberHit,foeHit,monRec},get turnOn(){return M.turns;}};}
window.XeenCombat={create,DIFF};
})();
