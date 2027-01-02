/* Classic mode's fights in the world: which monsters stand in the party's square, their turn to walk and shoot, bows and spells sent down the way ahead,
   what falls and what is found. The screen is screens-fight.js, the rules fight-rules.js; everything of the page comes in ctx. Our own code. */
(function(root){
'use strict';
const STEP=[[0,1],[1,0],[0,-1],[-1,0]];
/* the three whose end Clouds remembers, by map and by their number in that map's own list of monsters ((game) 2667:046d: [306a] is the number in the map, the
   kind is looked up from it): the king of the Mad Dwarves, Count Draco, Lord Xeen. Flags set, quest ended, award for everyone */
const ENDS={'41:28':{flag:11},'29:27':{flag:104},'78:8':{flag:60,quest:23,award:42}};
/* and the beasts of the lake, Medin's Water Dragons, the first three of their map: leaving it with all of them gone sets his flag (1b98:5547) */
const LAKE=/^15:[0-2]$/,BEASTS=['clouds:15:0','clouds:15:1','clouds:15:2'];
function create(ctx){
 const FR=root.XeenFightRules,S=ctx.S,HL=root.XeenHealth,rnd=(a,b)=>a+Math.floor(Math.random()*(b-a+1));let escaped=false,gen0=0,hidden=new Set();
 const party=()=>((ctx.play().party||{}).members||[]),spot=()=>[Math.floor(ctx.player.x/S),Math.floor(-ctx.player.z/S)];
 /* in the order of the map's own list: the first three on a square are the ones that show and fight */
 const mons=()=>{const w=ctx.world();return w&&w.mons?[...w.mons.values()].filter(sp=>sp.userData.stats&&!sp.userData.dead&&(sp.visible||sp.userData.waits)).sort((a,b)=>a.userData.n-b.userData.n):[];};
 const foe=sp=>{const u=sp.userData;if(u.hp===undefined)u.hp=Math.max(1,u.stats.hp);return u.foe||(u.foe={sp,name:u.stats.name,st:u.stats,held:()=>!!u.held,get hp(){return u.hp;},set hp(v){u.hp=v;}});};
 const at=(x,y)=>mons().filter(sp=>sp.userData.gx===x&&sp.userData.gy===y);
 const here=()=>{const [x,y]=spot();return at(x,y).slice(0,3).map(foe);};
 /* monsters in the party's own square are drawn by the fight screen, not in the world; new ones in view wake up */
 function look(){const [x,y]=spot(),now=new Set(),wakes=new Set(ctx.spots().filter(s=>s.wakes).map(s=>s.x+','+s.y));for(const sp of mons()){const u=sp.userData;if(u.gx===x&&u.gy===y)now.add(sp);if(!u.awake&&wakes.has(u.gx+','+u.gy))u.awake=true;}
  for(const sp of hidden)if(!now.has(sp))sp.layers.enable(0);for(const sp of now)sp.layers.disable(0);hidden=now;}
 function show(){for(const sp of hidden)sp.layers.enable(0);hidden=new Set();}
 const clear=(x0,y0,x1,y1)=>{let x=x0,y=y0;while(x!==x1||y!==y1){const nx=x+Math.sign(x1-x),ny=nx!==x?y:y+Math.sign(y1-y);if(ctx.wallBetween(x,y,nx,ny))return false;x=nx;y=ny;}return true;};
 /* the monsters' turn; gives the ones that shoot */
 function turn(){const [x,y]=spot();look();const L=mons().filter(sp=>Math.abs(sp.userData.gx-x)<=4&&Math.abs(sp.userData.gy-y)<=4).map(sp=>{const u=sp.userData;return {sp,x:u.gx,y:u.gy,awake:u.awake,held:u.held>0,ranged:u.stats.ranged};});
  const shots=FR.turn({x,y,f:ctx.facing(),list:L,move:(m,nx,ny)=>ctx.moveMonster(m.sp,nx,ny),line:m=>clear(m.x,m.y,x,y),open:(m,mx,my,dx,dy)=>(dx||dy)?!ctx.wallBetween(mx,my,mx+dx,my+dy):false});
  /* (game) 1813:34b9: whoever is held tries to shake it off at the end of every turn of the monsters, his number against 1 to 50 more; only the sleep of dragons holds until a blow (2667:014a wakes the two kinds of sleeper) */
  for(const sp of mons()){const u=sp.userData;if(u.held>0&&!u.deep&&ctx.monSave(u.stats)){u.held=0;u.asleep=false;}}
  look();return shots.map(m=>foe(m.sp));}
 /* the flags are Clouds' own whichever side the party is on now; one that is set stays as it is, so this may be asked again and again */
 function remember(P,key){const at=String(key).replace(/^clouds:/,''),E=ENDS[at]||(LAKE.test(at)&&BEASTS.every(k=>k===key||(P.killed&&P.killed.has(k)))?{flag:56}:null);if(!E)return false;ctx.flags(P);const set=k=>{if(!P.marks.has(k))P.marks.set(k,new Set());return P.marks.get(k);};if(set(0x14).has(E.flag))return false;set(0x14).add(E.flag);if(E.quest)set(0x68).delete(E.quest);
  if(E.award)for(const h of (P.party||{members:[]}).members){h.awards=h.awards||[];if(!h.awards.includes(E.award))h.awards.push(E.award);}return true;}
 /* the sceptre is the party's from the moment Lord Xeen falls (2667:0607); what is shown among the finds is only its name */
 function sceptre(P){ctx.flags(P);if(!P.marks.has(0x15))P.marks.set(0x15,new Set());P.marks.get(0x15).add(90);P.qcount=P.qcount||{};P.qcount[90]=(P.qcount[90]|0)+1;}
 /* games played before 24 December 2026, in any way of fighting, did not remember them: put right whenever a saved game is loaded. Gives how many were owed */
 function owed(P){let n=0;if(!P||!P.killed||!P.marks||P.brought)return n;   /* brought: a save of the original's (wox.js), which remembers for itself */for(const k of P.killed)if(/^clouds:/.test(k)&&remember(P,k))n++;
  const won=(P.won&&P.won.clouds)||(P.marks.get(0x14)||new Set()).has(75);if(P.killed.has('clouds:78:8')&&!won&&!(P.marks.get(0x15)||new Set()).has(90)){sceptre(P);n++;if(P.loot&&P.loot.special)P.loot.special=P.loot.special.filter(v=>v!==90);}return n;}
 /* a monster falls, in every way of fighting: what it taught, what it leaves, and the few whose end the game remembers. Classic leaves it lying until no monster
    is in sight; in the other ways the party has it at once. Counted once for each monster; gives what it was worth */
 function fell(f){const P=ctx.play(),st=f.st,u=f.sp.userData,m=ctx.mapId();if(u.paid)return u.paid;const got=u.paid={exp:st.exp|0,gold:0,gems:0,things:[]},lies=ctx.lies();ctx.remove(f);FR.share(got.exp,lies&&world.fighting?world.fighting():party());P.exp=(P.exp||0)+got.exp;
  const L=lies?P.loot||(P.loot={gold:0,gems:0,items:[],special:[]}):{gold:0,gems:0,items:[],special:[]};if(ctx.side()==='clouds'){remember(P,u.key);if((st.index|0)===89){sceptre(P);(L.got=L.got||[]).push(90);}}   /* the sceptre goes by the kind */
  if(!(ctx.side()==='clouds'&&m===85)){const g=FR.leaves(st,rnd);L.gold+=g.gold;L.gems+=g.gems;got.gold=g.gold;got.gems=g.gems;if(g.item){const it=root.XeenGoods.make(g.item,0,rnd);if(it)L.items.push(it);}}
  if(!lies){P.gold=(P.gold|0)+L.gold;P.gems=(P.gems|0)+L.gems;got.things=[...(L.got||[]).map(v=>ctx.specialName(v)),...L.items.map(it=>ctx.keep(it))];}return got;}
 function wound(f,d){if(d>0&&f.sp.userData.asleep){f.sp.userData.held=0;f.sp.userData.asleep=false;}f.hp-=d;if(f.hp<=0){f.hp=0;ctx.fx.play(ctx.fx.N.kill);fell(f);}}
 const pow=(m,f)=>'pow'+Math.max(1,Math.min(5,Math.round(ctx.weaponDie(m)/2.4)));
 function hit(m,f,bow){const d=ctx.heroBlow(m,f.st,f.sp.userData.held>0,bow);ctx.sound(d?pow(m):'miss');ctx.fx.play(d?ctx.fx.N.blow+ +pow(m).slice(3):ctx.fx.N.miss);if(d)wound(f,d);return d;}
 function strike(f,m,blocking){const out=FR.strike(f.st,m,ctx.shieldOf(m,blocking));for(const b of out){ctx.fx.blow(f.st.dmgType);if(b.special)FR.brings(m,b.special);ctx.hurtHero(m,b.dmg);}ctx.draw();return out;}
 /* a spell at one monster or at all of them; gives the splashes */
 function zap(A,list){const out=[];for(const f of A.all?list:list.slice(0,1)){const h=A.hit(f.st,f),u=f.sp.userData;if(h.held){u.held=1;u.asleep=!!h.asleep;u.deep=!!h.deep;}if(h.dmg)wound(f,h.dmg);out.push([f,h.dmg||0]);}return out;}
 const attacks=n=>!ctx.onAll[n]&&!ctx.onOne[n]&&!(ctx.spells()[n]||{}).do&&!(ctx.spells()[n]||{}).buff;
 async function cast(m,n,f){if(ctx.onOne[n])return await ctx.castOnOne(m,n);if(!attacks(n))return await ctx.castWorld(m,n,true);const L=here();if(!L.length||!ctx.payFor(m,n))return false;world.kindOf=ctx.kindOf(n);world.harm=ctx.harmOf(n);const A=ctx.spellAttack(n,m),Z=zap(A,f?[f,...L.filter(x=>x!==f)]:L);if(A.far)beyond(A);ctx.draw();return Z;}
 /* (game) 1813:0337: what strikes everyone in sight goes on past the party's square, three more, until a wall */
 function beyond(A){let [x,y]=spot();const [dx,dy]=STEP[ctx.facing()];for(let i=0;i<3&&!(A.left&&!A.left.length);i++){if(ctx.wallBetween(x,y,x+dx,y+dy))return;x+=dx;y+=dy;for(const [f,d] of zap(A,at(x,y).slice(0,3).map(foe)))if(d>0)struck(f);}}
 const world={foes:here,still:()=>!escaped&&gen0===ctx.game.gen,look(f){const A=f.sp.userData.anim,t=XeenClock.now(),q=f.pose&&t<f.pose.until?f.pose:null,att=A.file.replace(/\.mon$/,'.att');
   /* its attack is the first three pictures of the .att file, the fourth is how it takes a blow */
   const lit=ctx.lookOf(f.sp);return q&&ctx.has(att)?{look:lit,file:att,frame:q.hurt?3:Math.min(2,Math.floor((t-q.from)/110))}:{look:lit,file:A.file,frame:FR.picture(A.n,FR.stands(f.sp.userData,Math.floor(t/130+A.phase)),f.st.sways)};},
  behind:()=>ctx.behind(),glow(f,kind){f.sp.userData.glow={kind,from:XeenClock.now()};},attackLook(f){const t=XeenClock.now();f.pose={from:t,until:t+330};},hurtLook(f,ms){const t=XeenClock.now();f.pose={hurt:true,from:t,until:t+ms};},voice:f=>ctx.sound(f.st.voc),strike,hit,cast,
  use:async(m,g)=>ctx.free(m,g,n=>cast(m,n,here()[0])),runChance:()=>ctx.runChance(),ran(){},
  fallen:(L=party())=>L.every(m=>{const w=HL.worst(m);return w>=11&&w<16;}),   /* L: only these heroes */
  async pass(n){ctx.passTime(n);look();},
  async round(){if(ctx.side()==='clouds')for(const f of here())if((f.st.index|0)===53)f.hp=f.st.hp;const s=turn();ctx.passTime(1);ctx.draw();return s;},
  async turn(d){ctx.turnBy(d);look();}};
 /* a fight with whoever stands in the party's square */
 async function fight(){if(ctx.game.busy)return;ctx.game.busy=true;ctx.game.fought=(ctx.game.fought|0)+1;escaped=false;const gen=gen0=ctx.game.gen;let r;look();ctx.noteFight();
  try{r=await ctx.screen().run(world);}finally{ctx.game.busy=false;look();ctx.draw();}
  if(gen!==ctx.game.gen||escaped){escaped=false;return;}
  if(r.end==='fallen'){show();ctx.game.busy=true;await ctx.partyFalls(gen);return;}
  if(r.end==='fled'){for(const m of r.left)if(!HL.able(m)){m.cond=m.cond||{};m.cond.dead=m.cond.dead||1;m.hp=0;}if(!r.left.length)ctx.play().loot=null;ctx.flee();look();ctx.save();return;}
  if(r.end==='won'){await spoils();ctx.save();ctx.after();return;}
  if(r.end)await ctx.panelSays(r.end);}
 /* gold, gems and things lie there until no monster is in sight */
 async function spoils(){const P=ctx.play(),L=P.loot;if(!L||!(L.gold||L.gems||L.items.length||L.special.length||(L.got||[]).length))return;const seen=new Set(ctx.spots().filter(s=>s.shown).map(s=>s.x+','+s.y));
  if(mons().some(sp=>seen.has(sp.userData.gx+','+sp.userData.gy)))return;   /* (game) 1b98:30e8: nobody has a place in the view, where walls hide what is behind them */P.loot=null;ctx.game.busy=true;P.gold+=L.gold;P.gems=(P.gems||0)+L.gems;for(const v of L.special)ctx.receive(v);try{const shown=ctx.screen().found(Object.assign({},L,{special:[...(L.got||[]),...L.special].map(v=>ctx.specialName(v))}),L.first==null?-1:L.first);ctx.save();await shown;}
  finally{ctx.game.busy=false;}ctx.draw();ctx.save();}
 /* what was left lying in Classic is picked up at once when the player goes over to another way of fighting. Gives the words for it, or '' */
 function collect(){const P=ctx.play(),L=P.loot;if(!lying())return '';P.loot=null;P.gold+=L.gold|0;P.gems=(P.gems||0)+(L.gems|0);for(const v of L.special)ctx.receive(v);const things=[...(L.got||[]),...L.special].map(v=>ctx.specialName(v)).concat(L.items.map(it=>ctx.keep(it)));ctx.draw();ctx.save();
  return 'The party picks up what was lying there: '+[L.gold&&L.gold+' gold',L.gems&&L.gems+(L.gems===1?' gem':' gems'),...things].filter(Boolean).join(', ')+'.';}
 const lying=()=>{const L=ctx.play().loot;return !!L&&!!(L.gold||L.gems||L.items.length||L.special.length||(L.got||[]).length);};
 /* the party has done something that takes a moment: the monsters' turn, shots, and a fight if any has come up. moved: came to a new square */
 async function moment(){if(ctx.game.busy||!ctx.world())return;const shots=turn();if(shots.length){ctx.game.busy=true;const gen=gen0=ctx.game.gen;let ok=true;try{await incoming(shots);if(gen===ctx.game.gen)ok=await ctx.screen().shots(world,shots);}finally{ctx.game.busy=false;}if(gen!==ctx.game.gen)return;if(!ok&&world.fallen()){ctx.game.busy=true;await ctx.partyFalls(gen);return;}}
  if(here().length){await fight();return;}if(lying())await spoils();}
 /* what the monsters send comes nearer a square at a time; the sound is the first one's */
 async function incoming(L){if(!L.length)return;const [x,y]=spot(),E=root.XeenEffects,k=L[0].st.dmgType|0,file='pow'+(E.SHOT_PIC[k]||12)+'.icn',gen=ctx.game.gen,at=L.slice(0,8).map(f=>Math.min(3,Math.max(Math.abs(f.sp.userData.gx-x),Math.abs(f.sp.userData.gy-y))));ctx.fx.play(E.SHOT[k]);
  try{for(let far=3;far>=0;far--){const on=at.map((d,lane)=>d>=far?lane:-1).filter(i=>i>=0);if(!on.length)continue;await ctx.fly(on.map(lane=>({lane,far,file,frame:[0,2,1,0][far],flip:lane&1})));if(gen!==ctx.game.gen)return;}}finally{ctx.fly(null);}}
 /* what flies ahead, as far as the original looks: the party's own square and three on, a picture for each, until a wall or until each(list) says it goes no
    further. lanes: whose arrows, or which eight streams (their pictures' place across the window) */
 /* (game) 2667:023c: whoever is struck from afar shows it for five beats, as in a fight */
 const struck=f=>{f.sp.userData.hurtUntil=XeenClock.now()+450;};
 async function ahead(lanes,pic,each){const [x,y]=spot(),[dx,dy]=STEP[ctx.facing()],file='pow'+pic+'.icn',gen=ctx.game.gen;let cx=x,cy=y;
  try{for(let i=0;i<4;i++){await ctx.fly(lanes().map(lane=>({lane,far:i,file,frame:[0,1,2,0][i],flip:lane&1})));if(gen!==ctx.game.gen)return;const L=at(cx,cy).slice(0,3).map(foe);if(L.length&&!each(L))return;if(i===3)return;if(ctx.wallBetween(cx,cy,cx+dx,cy+dy)){ctx.fx.play(ctx.fx.N.wall);return;}cx+=dx;cy+=dy;}}finally{ctx.fly(null);}}
 /* S: everyone with a bow lets fly. The original says nothing about it but its sounds */
 async function shoot(){if(ctx.game.busy)return;if(here().length){await fight();return;}let arrows=party().filter(m=>HL.able(m)).map(m=>[m,(m.gear||[]).find(g=>g.cat==='weapons'&&g.worn===4)]).filter(a=>a[1]);if(!arrows.length){ctx.fx.play(ctx.fx.N.no);return;}
  ctx.game.busy=true;ctx.fx.play(ctx.fx.N.arrow);try{await ahead(()=>arrows.map(([m])=>party().indexOf(m)),11,L=>{for(const f of L)arrows=arrows.filter(([m,b])=>{if(f.hp<=0)return true;const d=hit(m,f,b);if(d)struck(f);return !d;});return arrows.length>0;});}finally{ctx.game.busy=false;}
  ctx.passTime(1);await moment();ctx.draw();}
 /* a fight spell with nobody at hand flies ahead */
 async function shootSpell(m,n){if(!ctx.payFor(m,n))return false;const busy=ctx.game.busy,s=ctx.game.sent||[0,0];ctx.game.busy=true;const A=ctx.spellAttack(n,m);try{await ahead(()=>A.left?A.left.map(q=>q[1]):[0],s[1]|0,L=>{const harm=ctx.harmOf(n);for(const [f,d] of zap(A,L)){if(d>0)struck(f);if(d>0||!A.left)world.glow(f,harm);}return !!A.far&&!(A.left&&!A.left.length);});}finally{ctx.game.busy=busy;}ctx.passTime(1);
  ctx.game.busy=false;try{await moment();}finally{ctx.game.busy=busy;}return true;}
 return {fell,owed,collect,fight,moment,shoot,shootSpell,spoils,look,show,here,lying,at,facing:()=>{const [x,y]=spot(),[dx,dy]=STEP[ctx.facing()];for(let i=0;i<4;i++){const L=at(x+dx*i,y+dy*i);if(L.length)return L.map(foe);}return [];},escape(){escaped=true;},addLoot(L){const P=ctx.play();P.loot=Object.assign({gold:0,gems:0,items:[],special:[]},P.loot||{});P.loot.gold+=L.gold|0;P.loot.gems+=L.gems|0;P.loot.items.push(...(L.items||[]));if(L.first!=null)P.loot.first=L.first;}};}
root.XeenFightWorld={create,ENDS};
})(window);
