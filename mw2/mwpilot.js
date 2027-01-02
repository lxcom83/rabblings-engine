/* Rabblings engine: MechWarrior 2, the other pilots. Our own code, after the rules read from the DOS program: what each
   pilot is doing (a task), when it goes over to another one, the moves it picks from in a fight and when it pulls the
   trigger. The numbers are in rulesets/mechwarrior2/rules.yaml under "pilots"; those marked (ours) there are ours.
   An order says how watchful those under it are: 0 they take on whom they see, 1 only whoever fights them, 2 nobody.
   A pilot has five numbers of his own in the mission's file: aim (1 best to 5), how far he may go from his post, how near an
   enemy alerts him, how far he sees (metres), and skill (1 best to 5).
     const M = MWPILOT.create(S, {R, orders, ground, level, tell, look}); M.think(unit, dt); */
(function(root){
'use strict';
const TICK=182,RAD=Math.PI/180;
const clamp=(v,a,b)=>v<a?a:v>b?b:v,wrap=a=>{a%=360;return a>180?a-360:a<-180?a+360:a;};
/* tasks */
const T={IDLE:'idle',CHASE:'chase',FIGHT:'fight',RUN:'run',FOLLOW:'follow',GUARD:'guard',GOTO:'goto',HOLD:'hold',NOTHING:'nothing'};
/* moves in a fight (game) */
const APPROACH=0,CIRCLE=1,CHARGE=2,ZIGZAG=3,JUMP=4,LEAP=5,RAM=6,BACKOFF=7,RUSH=8,HOP=9,DODGE=10,SIDEJET=11,WANDER=12;
/* the state a save has to keep, all plain values */
const KEEP=['task','tgt','nav','post','home','kept','flags','free','list','book','event','fire','scan','scanAt','scanWay','move','last','until','began','spot','spotAt','flip','next','shoot','gun','probe','way','side','slow','pend','phase','back','onto','slot','was','brake','jetting','far'];
function create(S,o){const R=o.R,A=R.pilots,{ground,orders,tell}=o,rnd=S.rnd,roll=n=>Math.floor(rnd()*n);
  const M100=100,far=v=>v<0?0:(v||A.default_distance)*M100;
  /* an aim number of 100 and more names one of the champions the program knows by itself (game: Ghost Bear's Legacy) */
  const mind=u=>{const g=u.g.ai||[],c=g[0]>=100?(A.champions||[]).find(q=>q.number===g[0]):null;return {champion:c||null,stand:c&&c.stand||0,volley:!!(c&&c.volley),moves:c&&c.moves||null,aim:c?c.aim:g[0]>0?g[0]:A.default_aim,leash:g[1]<0?Infinity:far(g[1]),alert:far(g[2]),sight:far(g[3]),skill:c?c.skill:g[4]>0?g[4]:A.default_skill};};
  const traits=new Map(),trait=u=>{if(!traits.has(u.i))traits.set(u.i,mind(u));return traits.get(u.i);};
  /* only mechs jump, dodge and stand off at buildings; vehicles and aircraft have moves of their own (game) */
  const isMech=u=>S.kindOf(u)==='mech'&&!u.still;
  /* who never had a gun counts as fit; only one whose guns are all gone or empty does not (game) */
  const armed=u=>!u.weapons.length||u.weapons.some(w=>!w.out&&w.shots);
  /* he looks at the middle of a building, or at the hips of a mech (game) */
  const at=t=>{if(t==null||t<0)return null;const p=S.goalOf(t),v=t<10000&&S.units[t];return p&&v?[v.x,v.y+(v.B.anim?v.B.hipY:p[1]-v.y),v.z]:p;};
  const flat=(u,p)=>Math.hypot(p[0]-u.x,p[2]-u.z);
  const width=t=>t>=10000?600:S.units[t].B.radius;
  const leader=u=>S.units.find(v=>v.star===u.star&&!v.place&&!v.dead&&!v.gone)||S.units.find(v=>v.star===u.star&&!v.dead&&!v.gone);
  /* ---------- what he is doing, and with whom ----------
     A target is a mech (its number), a thing (10000 and more) or a place {x,z,r}; a.tgt is the first two, a.nav the last. */
  const B=o.behaviour,none={tgt:-1,nav:null},mech=i=>({tgt:i,nav:null}),mineOf=a=>({tgt:a.tgt,nav:a.nav||null});
  const mates=u=>S.units.filter(v=>v.star===u.star&&!v.dead&&!v.gone),live=v=>v&&!v.dead&&!v.gone;
  const own=q=>q.nav?q.nav.r||B.way_radius:B.reach;
  const reachOf=(u,q)=>{if(q.nav)return Math.hypot(q.nav.x-u.x,q.nav.z-u.z);const p=at(q.tgt);return p?flat(u,p):-1;};
  const same=(a,b)=>a&&b&&a.x===b.x&&a.z===b.z;
  function leave(u){const a=u.ai;if(a.task===T.FIGHT&&a.flags&16&&!at(a.tgt))radio(u,10);if(a.task===T.CHASE&&a.flags&16&&!at(a.tgt))radio(u,10);a.flags&=~16;}
  /* over to something else: `put` keeps what he was doing, else what he had kept is forgotten (game) */
  function set(u,task,q,put){const a=u.ai,was=a.task,l=leader(u);q=q||none;
    a.kept=put?[was,a.tgt,a.nav||null]:null;
    leave(u);if(task===T.FOLLOW&&l===u){task=T.IDLE;q=none;}
    if(u.star===0&&task!==T.FIGHT)a.flags&=3;
    if(task===T.CHASE){a.fire=S.time+roll(B.start_delay[0])*B.start_delay[1];if(was===T.GUARD&&!a.home)a.home={x:u.x,z:u.z,r:B.way_radius};}
    if(task===T.RUN||task===T.NOTHING)a.flags=1;
    a.task=task;a.tgt=q.tgt;a.nav=q.nav;
    if(task===T.GUARD){const p=q.nav?[q.nav.x,0,q.nav.z]:at(q.tgt),r=q.nav?q.nav.r||B.way_radius:q.tgt>=10000?B.guard_thing:B.guard_mech;a.post=p?{x:p[0]-r,z:p[2],r:B.way_radius,mid:[p[0],p[2]],wide:r,side:0}:{x:u.x,z:u.z,r:B.way_radius};}
    if(was!==task||!(task===T.FIGHT)){a.move=a.last=-1;a.pend=-1;a.until=0;}
    a.scan=0;a.scanAt=0;a.book=a.list;u.aimAt=a.tgt;
    if(task===T.HOLD||task===T.NOTHING){if(u.power!==1){if(!u.power)S.power(u,false);u.power=1;u.powerAt=1e12;u.auto=false;}u.rest=true;}
    else if(u.rest){u.rest=false;if(u.power===1)S.power(u,true);}}
  /* ---------- orders ---------- */
  const id=t=>t.type==='mech'?S.units.findIndex(u=>u.g===t.m):t.type==='thing'?10000+t.i:-1;
  const spotOf=t=>t.type==='nav'?{tgt:-1,nav:{x:t.n.pos[0],z:t.n.pos[2],r:t.n.radius||0}}:mech(id(t));
  const current=star=>{const st=orders.stars[star];return st&&st.current>=0?st.list[st.current]:null;};
  const stance=e=>e?(e.stance===1?2:e.stance===2?1:0):0;   /* 1 he starts nothing but answers, 2 he does not even answer */
  const listFor=(u,kind)=>(B.orders['kind_'+kind]||[])[leader(u)===u?0:1]||'everyone';
  /* a new order: all of the star drop what they do; the leader stands, the others follow him, or all lie still (game) */
  function ordered(star,e){const kind=e?e.kind:0x200,all=S.units.filter(v=>v.star===star&&!v.mine&&live(v)),start=B.start['kind_'+kind];
    for(const u of all){const a=u.ai;ready4(u);a.list=listFor(u,kind);if(star===0&&S.briefed)continue;
      if(!a.kept){if(start)set(u,start==='off'?T.HOLD:T.NOTHING,none);else set(u,T.FOLLOW,none);}
      a.flags=a.flags&~3|64|stance(e);a.home=null;}
    if(star===0&&kind!==0x10)S.briefed=true;}
  /* is this target of the order seen to already? */
  const closed=(star,e,t)=>{const L=o.look;switch(e.kind){case 1:case 2:case 4:return t.type!=='nav'&&L.destroyed(t);case 8:case 0x20:return L.inspected(t,star);case 0x100:return L.near(star,t);default:return t.type!=='nav'&&L.destroyed(t);}};
  /* the leader sends one of his for the first target that has not enough on it: someone who stands or follows, last himself (game) */
  function assign(u,e){if(!e||B.together.includes(e.kind))return;const task=B.does['kind_'+e.kind],all=mates(u),need=e.shape||all.length;
    for(const t of e.targets){if(closed(u.star,e,t))continue;const q=spotOf(t),on=all.filter(v=>{const a=v.ai;return (q.nav?same(a.nav,q.nav):a.tgt===q.tgt)&&(task==='chase'?a.task===T.CHASE||a.task===T.FIGHT&&e.kind!==8:a.task===TASKS[task]);}).length;
      if(on>=need)continue;
      let v=all.find(w=>w!==u&&(w.ai.task===T.IDLE||w.ai.task===T.FOLLOW&&armed(w)));if(!v){if(u.ai.task!==T.IDLE||!armed(u))return;v=u;}
      const a=v.ai;a.list=listFor(v,e.kind);if(task==='blow'){if(o.look.blow)o.look.blow({type:'mech',m:v.g});}
      else if(task&&!a.kept)set(v,TASKS[task],q);a.flags|=64|stance(e);return;}}
  /* an enemy was seen: of a guarding star all go for him, else the one whose weight is nearest his (game) */
  const idleHand=v=>v.ai.task!==T.CHASE&&v.ai.task!==T.FIGHT&&armed(v)&&v.ai.free;
  function alarm(l,i){const e=current(l.star),foe=S.units[i];if(!live(foe))return;const all=mates(l).filter(v=>!v.mine);
    if(e&&e.kind===4){for(const v of all)if(idleHand(v))set(v,T.CHASE,mech(i),true);return;}
    let best=null,d=0x7fff;for(const v of all){if(v===l||v.ai.flags&3||!idleHand(v))continue;const q=Math.abs(v.mek.tons-foe.mek.tons);if(q<d){d=q;best=v;}}
    if(!best&&!l.mine&&!(l.ai.flags&3)&&idleHand(l))best=l;if(best){set(best,T.CHASE,mech(i),true);best.ai.flags=best.ai.flags&~64|32;}}
  /* ---------- whom he sees ---------- */
  const neutral=v=>((S.world.stars[v.star]||{}).enemy|0)>1;
  const isFoe=(u,v)=>v!==u&&live(v)&&S.other(u,v)&&!neutral(v);
  const onHim=(u,i)=>S.units.find(v=>v!==u&&!v.mine&&live(v)&&v.star===u.star&&v.ai.tgt===i&&(v.ai.task===T.FIGHT||v.ai.task===T.CHASE));
  /* the nearest one yet, going through them in order, that no star mate is busy with; a star without an order sees nobody (game) */
  function sees(u,r){const e=current(u.star);if(!e||u.ai.flags&3)return -1;let best=-1,d=Infinity;
    for(const v of S.units){if(!isFoe(u,v))continue;const q=flat(u,[v.x,0,v.z]);if(q>=d)continue;d=q;if(e.kind===4||!onHim(u,v.i))best=v.i;}
    return best>=0&&flat(u,[S.units[best].x,0,S.units[best].z])<r?best:-1;}
  /* whoever fights him is answered; a mate who came for that one unordered is let go again (game) */
  const fights=v=>v.mine?v.hitting==null?-1:v.hitting:v.ai.task===T.FIGHT?v.ai.tgt:-1;
  function answer(u){const a=u.ai;if(a.flags&1)return;const v=S.units.find(v=>live(v)&&S.other(u,v)&&fights(v)===u.i);if(!v)return;
    if(a.task===T.GOTO&&a.home&&same(a.nav,a.home)||(a.task===T.CHASE||a.task===T.FIGHT)&&a.tgt===v.i)return;
    const m=onHim(u,v.i);if(m){if(m.ai.flags&64)return;set(m,T.IDLE,none);}
    set(u,T.CHASE,mech(v.i),true);}
  /* ---------- the rules one by one, the order's list first ---------- */
  const TASKS={idle:T.IDLE,chase:T.CHASE,fight:T.FIGHT,run:T.RUN,follow:T.FOLLOW,guard:T.GUARD,go:T.GOTO,off:T.HOLD,dead_quiet:T.NOTHING};
  const BOOK=new Map();
  function rulesOf(name,task){const key=name+' '+task;if(!BOOK.has(key)){const out=[],had=new Set();for(const n of name==='everyone'?['everyone']:[name,'everyone'])for(const r of B.lists[n]||[]){if(TASKS[r[0]]!==task)continue;const k=r[1]+' '+r[2];if(had.has(k))continue;had.add(k);out.push(r);}BOOK.set(key,out);}return BOOK.get(key);}
  function whom(u,w,found){const a=u.ai;switch(w){case 'mine':return mineOf(a);case 'home':return a.home?{tgt:-1,nav:a.home}:null;case 'found':return found;case 'leader':{const l=u.star===0&&live(S.player)?S.player:leader(u);return l?mech(l.i):null;}
    case 'way':{const e=current(u.star),t=e&&e.targets.find(t=>t.type==='nav');if(t)return spotOf(t);const n=u.star===0&&S.player&&S.navs()[S.player.nav];return n?{tgt:-1,nav:{x:n.pos[0],z:n.pos[2],r:n.radius||0}}:null;}default:return null;}}
  function rules(u){const a=u.ai,t=trait(u);
    for(const [,cond,who,far,act,next,then] of rulesOf(a.book||'everyone',a.task)){let hit=null;
      const r=q=>far==='own'?own(q):far==='sight'?t.sight:far==='alert'?t.alert:far==='leash'?t.leash:far==='none'?0:far*M100;
      if(cond==='sees'){const i=sees(u,r(none));if(i>=0)hit=mech(i);}
      else if(cond==='gone'){if(!a.nav&&!at(a.tgt)){hit=mineOf(a);if(a.tgt>=0)radio(u,5);}}
      else if(cond==='near'||cond==='far'){const q=whom(u,who);if(q){const d=reachOf(u,q),k=r(q);if(d>=0&&(cond==='near'?d<Math.max(100,k):d>k))hit=q;}}
      if(!hit)continue;
      if(cond==='near'&&hit.nav&&a.home&&same(hit.nav,a.home))a.home=null;
      if(act==='tell'){const l=u.star===0?null:leader(u);if(l){if(l.ai.event==null)l.ai.event=hit.tgt;}else if(S.told==null)S.told=hit.tgt;continue;}
      if(act==='forget')a.kept=null;let put=a.kept;
      if(act==='back'&&a.kept){const k=a.kept;set(u,k[0],{tgt:k[1],nav:k[2]});return;}
      if(act==='keep')put=a.kept||[a.task,a.tgt,a.nav||null];
      const q=next==='idle'?none:whom(u,then,hit)||none;set(u,TASKS[next],q);if(act==='keep')a.kept=put;return;}}
  function ready4(u){const a=u.ai;if(a.task)return;Object.assign(a,{task:T.IDLE,tgt:-1,nav:null,flags:0,free:u.star!==0,kept:null,home:null,list:'everyone',book:'everyone',side:roll(2)?1:-1,move:-1,last:-1,next:S.time+rnd()*A.think});}
  /* what he makes up his mind about at each look */
  function mind2(u){const a=u.ai,st=orders.stars[u.star];
    const e=current(u.star),key=e?e.i:-1;S.given=S.given||{};if(S.given[u.star]!==key){S.given[u.star]=key;ordered(u.star,e);}
    answer(u);rules(u);if(u.dead)return;
    if(u.star===0){if(S.told!=null){const i=S.told;S.told=null;const l=live(S.player)?S.player:u;alarm(l,i);}return;}
    if(leader(u)===u){if(a.event!=null){const i=a.event;a.event=null;alarm(u,i);}if(st)assign(u,e);}}
  /* ---------- what the player tells his star (game) ---------- */
  function radio(u,line){if(u.star===0&&!u.mine)tell('radio',{unit:u,line});}
  const TELL={attack:[T.CHASE,1],defend:[T.GUARD,3],join:[T.FOLLOW,2],shutdown:[T.NOTHING,9]};
  function command(list,what,all){const p=S.player;if(!p)return;let q=none;
    if(what==='attack'||what==='defend'){if(!at(p.target))return;q=mech(p.target);}else if(what==='join')q=mech(p.i);
    for(const u of list){if(!live(u)||u.mine||q.tgt===u.i)continue;const a=u.ai;ready4(u);
      if(what==='free'){a.free=!a.free;a.flags&=~3;continue;}
      a.flags=0;set(u,TELL[what][0],q,what!=='defend');
      if(what==='attack')a.flags|=17;else{if(what==='join')a.free=false;a.flags|=18;}}
    if(TELL[what]&&list.some(live))tell('radio',{unit:all?null:list[0],line:TELL[what][1]});}
  /* the word for what he does, as the command computer shows it (game) */
  const NAMED=['chase','fight','run','guard'];/* and whom: seen with chase and guard (game) */
  const status=u=>{const a=u.ai;if(!live(u))return 'Destroyed';if(u.power===1)return 'Shutdown';return ({idle:'Idle',chase:'Targeting',fight:'Engaging',run:'Disengaging',follow:'In Formation',guard:'Defending',goto:'En Route',hold:'Silent',nothing:'Shutdown'}[a.task]||'None')+(NAMED.includes(a.task)&&a.tgt>=0?' '+S.nameOf(a.tgt):'');};
  /* ---------- a fight's moves (game: which follow which, how long each lasts, what ends it) ---------- */
  const ready=(u,heat)=>u.mek.jump>0&&!u.jetsOut&&u.fuel>=6&&u.heat<heat,skilled=(u,n)=>trait(u).skill<=n;
  const off=(u,p)=>wrap(S.bearing([u.x,0,u.z],p)-u.heading);
  /* he could shoot from where he is; or could if he hung as high as the other stands */
  const hidden=(u,p)=>a10k(u)<0&&!clear(u,p)&&p[1]-800>u.y,a10k=u=>u.ai.tgt>=10000?1:-1;
  const above=(u,p)=>{const h=ground.ray([u.x,p[1],u.z],p);return !h||h.t>.96;};
  function choose(u,p){const a=u.ai;let m=-1;
    if(a.pend!=null&&a.pend>=0){m=a.pend;a.pend=-1;begin(u,m,p);return;}
    if(isMech(u)){
      if(u.met){begin(u,DODGE,p);return;}
      if(a.tgt>=10000){begin(u,APPROACH,p);return;}   /* at buildings he only walks up, stands and shoots */
      if(ready(u,A.jump_heat)&&skilled(u,A.jump_skill)&&hidden(u,p)&&above(u,p)){if(a.last===APPROACH){begin(u,HOP,p);return;}begin(u,roll(2)?RUSH:APPROACH,p);return;}}
    for(let n=0;n<20&&m<0;n++){
      if(!isMech(u))m=(A.other_moves||{})[S.kindOf(u)]||APPROACH;
      else if(a.last==null||a.last<0)m=roll(6);else{const l=(trait(u).moves||(u.mek.jump>0?A.moves_jump:A.moves))[a.last]||[APPROACH];m=l[roll(l.length)];}
      if(a.last===JUMP&&a.onto){m=LEAP;break;}
      if(m===JUMP&&!(ready(u,A.jump_heat)&&skilled(u,A.jump_skill)))m=-1;}
    if(m<0)m=APPROACH;
    if(m===JUMP&&Math.abs(off(u,p))>u.B.twist)m=APPROACH;if(m===ZIGZAG&&u.B.twist<A.zigzag_twist)m=CHARGE;if(m===LEAP&&u.grounded&&!(a.last===JUMP&&a.onto))m=APPROACH;
    begin(u,m,p);}
  /* places round someone, seen from where he faces: 0 before him, 4 at his right hand, 8 behind, 12 at his left */
  const RING=[[0,1],[.5,1],[1,1],[1,.5],[1,0],[1,-.5],[1,-1],[.5,-1],[0,-1],[-.5,-1],[-1,-1],[-1,-.5],[-1,0],[-1,.5],[-1,1],[-.5,1]];
  function ring(u,p,k,far){const v=u.ai.tgt<10000&&S.units[u.ai.tgt],h=v?v.heading*RAD:0,s=Math.sin(h),c=Math.cos(h),[x,z]=RING[k].map(q=>q*far);return [p[0]+c*x+s*z,p[2]-s*x+c*z];}
  /* where to circle to: at the side of his guns, further round when he is already there; a place taken by a mate is passed over */
  function side(u){const a=u.ai,v=S.units[a.tgt];if(!v)return 2*(2+roll(5));const taken=k=>S.units.some(w=>w!==u&&!w.dead&&!w.gone&&w.ai.tgt===a.tgt&&w.ai.move===CIRCLE&&w.ai.slot===2*k);
    let k=Math.round(((off(v,[u.x,0,u.z])+360)%360)/45)%8;
    if(k===0){k=roll(2)?2:6;if(taken(k))k=8-k;}else if(k===1)k=3;else if(k===7)k=5;else if(k>4){k=[6,5,4].find(q=>!taken(q))||4;}else k=[2,3,4].find(q=>!taken(q))||4;return 2*k;}
  function begin(u,m,p){const a=u.ai,s=TICK;a.move=m;a.began=S.time;a.spot=null;a.spotAt=0;a.phase=0;a.flip=roll(2)?1:-1;a.was=null;
    const long={[APPROACH]:s*(8+roll(5)),[CIRCLE]:s*20,[JUMP]:s*5,[RUSH]:s*(10+roll(11)),[SIDEJET]:s*2,[WANDER]:s*100};
    a.until=S.time+(long[m]||s*50);
    if(m===BACKOFF)a.spot=ring(u,p,flat(u,p)<A.back_close?(roll(2)?4:12):(roll(2)?3:15),A.back_off);
    if(m===DODGE){a.back=!(u.met===2&&a.last===DODGE);a.until=S.time+s*(a.back?8:4);}}
  function end(u){const a=u.ai;a.last=a.move;a.move=-1;}
  const walk=(d,stop)=>d>stop*2?1:d<=stop?0:.8;
  /* where to go and how fast; null when the move is over */
  function manoeuvre(u,p,dt){const a=u.ai,d=flat(u,p),b=S.bearing([u.x,0,u.z],p),err=Math.abs(wrap(b-u.heading)),jumping=a.move===JUMP||a.move===LEAP||a.move===HOP||a.move===SIDEJET;
    /* nothing left to shoot with: jump on him, run into him or run away */
    if(isMech(u)&&!armed(u)&&!jumping&&a.move!==RAM){if(roll(4)&&a.last!==LEAP&&ready(u,40)){end(u);a.pend=JUMP;a.onto=true;return null;}if(roll(2)&&skilled(u,1)){end(u);a.pend=RAM;return null;}set(u,T.RUN,mineOf(a));return null;}
    /* walked into something */
    if(S.time>=a.until||isMech(u)&&u.met&&a.move!==DODGE&&a.move!==RUSH&&!jumping){end(u);return null;}
    const closing=a.was==null?0:(a.was-d)/dt;a.was=d;
    switch(a.move){
      case APPROACH:{const near=trait(u).stand||A.stop_within;if(d<(near>A.stop_within?near:A.too_near)&&isMech(u)){end(u);a.pend=DODGE;return null;}return {to:b,want:walk(d,near),jets:true};}
      case CIRCLE:{if(!a.spot||S.time>=a.spotAt){a.spotAt=S.time+3*TICK;if(!a.phase||!a.spot){a.slot=side(u);a.phase=0;}a.spot=ring(u,p,a.slot,A.circle);}
        const q=[a.spot[0],0,a.spot[1]],far=flat(u,q);if(!a.phase){const w=walk(far,A.circle_near);if(w||err<=5)return {to:S.bearing([u.x,0,u.z],q),want:w,jets:true};a.phase=1;}
        if(far>A.too_near)a.phase=0;return {to:b,want:0,jets:true};}
      case CHARGE:case ZIGZAG:{if(a.move===ZIGZAG&&S.time>=a.spotAt){a.spotAt=S.time+3*TICK;a.flip=-a.flip;}if(d<=Math.min(1,closing/A.look_speed)*A.charge_end){end(u);return null;}return {to:b,want:walk(d,A.charge_to),sway:a.move===ZIGZAG?a.flip*A.zigzag_turn:0,jets:true};}
      case JUMP:if(u.y>=p[1]+A.jump_above||u.fuel<=0){end(u);return null;}return {to:null,want:0,jet:'up'};
      case LEAP:{if(S.time>a.began&&(u.grounded||u.met)||u.fuel<=0||a.phase===2&&u.grounded){a.onto=false;end(u);return null;}if(a.phase===2)return {to:null,want:0};
        if(d<=A.leap_over){if(a.jetting)a.phase++;a.jetting=false;return {to:null,want:0};}
        a.jetting=true;const behind=err>u.B.twist&&err<3*u.B.twist,fast=closing>(d>A.leap_far?36:9);return {to:null,want:0,jet:fast!==behind?'back':'forward'};}
      case RAM:if(Math.hypot(d,p[1]-u.y)<=A.ram_within){o.look.blow({type:'mech',m:u.g});return null;}return {to:b,want:1};
      case BACKOFF:{const q=[a.spot[0],0,a.spot[1]],far=flat(u,q);if(far<=A.back_near){end(u);return null;}return {to:S.bearing([u.x,0,u.z],q),want:walk(far,A.back_near),jets:true};}
      /* walking backwards, guns on him */
      case RUSH:if(u.met&&S.time>a.began+dt){end(u);return null;}return {to:b,want:-1};
      case DODGE:return {to:b,want:a.back?-1:1};
      case HOP:{if(a.phase===0){if(ready(u,40)&&hidden(u,p))return {to:null,want:0,jet:'up'};a.phase=1;a.spotAt=S.time+TICK;if(ready(u,A.jump_heat)&&!roll(4)){end(u);a.pend=LEAP;return null;}}
        if(a.phase===1){if(S.time<=a.spotAt)return {to:b,want:0,jet:'up',near:true};a.phase=2;}if(u.grounded){end(u);return null;}return {to:null,want:0};}
      case SIDEJET:return {to:null,want:u.goal,jet:a.flip>0?'forward':'left'};
      /* round and round him by four places to the west, south, east and north; they are set anew every eight seconds when he got away (game) */
      default:{const r=a.tgt>=10000?B.guard_thing:B.guard_mech;if(!a.spot||S.time>=a.spotAt){if(!a.spot||d>A.stop_within){a.spot=[p[0],p[2]];a.slot=0;}a.spotAt=S.time+8*TICK;}
        const [i,j]=[[-1,0],[0,-1],[1,0],[0,1]][a.slot],q=[a.spot[0]+i*r,0,a.spot[1]+j*r],far=flat(u,q);if(far<=B.way_radius)a.slot=(a.slot+1)%4;return {to:S.bearing([u.x,0,u.z],q),want:walk(far,B.way_radius)};}}}
  /* ---------- finding a way round (game) ----------
     Once a second he looks along four lines, each further round than the last, as far as he goes in a while. For every one that is
     blocked he turns a little more, away from the middle of the thing he met first; what he passes at his side keeps him off a little
     longer. Until he sees it is clear he pays no heed to where he wanted to go. */
  const LOOKS=[[0,1],[.5,1],[1,1],[1,.5]];
  function blocked(u,k,side,far,aside){const s=Math.sin(u.heading*RAD),c=Math.cos(u.heading*RAD),x=LOOKS[k][0]*side*far,z=LOOKS[k][1]*far,o=aside?side*(u.B.girth-1):0,a=[u.x+c*o,u.y+u.B.hipY,u.z-s*o],h=ground.ray(a,[a[0]+c*x+s*z,a[1],a[2]-s*x+c*z]);if(!h)return null;const N=h.box&&h.box.node;if(h.n[1]>=A.look_floor&&(!N||N.kind===0||N.kind===5)||N&&(N.draw>>4&15)===5)return 'open';return {h,x:a[0]+(c*x+s*z)*h.t,z:a[2]+(c*z-s*x)*h.t};}
  function steer(u,to,want,dt){const a=u.ai,off=wrap(to-u.heading),turn=clamp(Math.floor(off)/A.turn_full,-1,1)*A.turn_most;   /* in whole degrees (game) */
    if(want<0){u.input.turn=turn;u.goal=want;return;}
    if(want>0||a.side){
      if(a.side&&S.time<(a.probe||0))return;   /* till the next look he keeps on as he was */
      if(S.time>=(a.probe||0)){let way=0,k=0,open=false;if(!a.side||!a.far)a.far=A.look_far*Math.max(A.look_least,Math.hypot(u.vx,u.vz)/A.look_speed*(isMech(u)?1:.5));const far=a.far;
        for(;k<4;k++){const q=blocked(u,k,a.side||1,far);if(q==='open')open=true;if(!q||open)break;if(!a.side){const b=q.h.box,m=b?[(b.lo[0]+b.hi[0])/2,(b.lo[2]+b.hi[2])/2]:[q.x,q.z];a.side=wrap(S.bearing([u.x,0,u.z],[m[0],0,m[1]])-u.heading)>=0?-1:1;}way+=a.side*A.way_turn;}
        if(!k&&!open&&a.side){if(Math.abs(off)<1)a.side=0;else if((blocked(u,1,-a.side,far,true)||0).h)way+=a.side*A.way_side;}
        a.way=way;a.slow=k>0;a.probe=S.time+A.look_again[a.side?1:0];}
      if(a.way){u.input.turn=clamp(a.way,-A.turn_most,A.turn_most);u.goal=a.slow?.25:1;return;}}
    /* the harder he turns the slower he goes, and half as fast when hot; standing he shuffles round */
    if(want>0){if(Math.abs(turn)>.044)want=Math.max(.1,1-Math.abs(turn)*2/3);if(u.heat>A.heat)want=Math.max(.1,want/2);}else if(Math.abs(off)>5)want=.1;
    u.input.turn=turn;u.goal=want;}
  /* the player's own mech on its autopilot: the same way round things, else at the speed he set (game) */
  function follow(u,to,dt){const a=u.ai,off=wrap(to-u.heading),want=u.hand||0;steer(u,to,want,dt);if(!a.way&&!a.side){u.goal=want;u.input.turn=clamp(Math.floor(off)/A.turn_full,-1,1)*A.turn_most;}}
  /* ---------- aiming and firing (game) ---------- */
/* from the middle of his body to the middle of the target nothing else may be in the way, friend or foe (game) */
  function clear(u,p){const h=S.first(u,[u.x,u.y+u.B.hipY,u.z],p),t=u.mine?u.target:u.ai.tgt;return !h||h.t>.995||(h.unit?h.unit.i===t:!!h.box&&t>=10000&&h.box.target===t-10000);}
  function gunnery(u,p,dt){const a=u.ai,t=trait(u),from=[u.x,u.y+u.B.hipY,u.z],d=Math.hypot(p[0]-from[0],p[2]-from[2]),b=S.bearing(from,p);
    const bear=wrap(b-u.heading),rise=S.climb(from,p);
    /* he works the stick in small steps, cut off toward the middle, and reckons from the middle of his body though his sight is higher (game) */
    u.twistGoal=clamp(Math.trunc(bear/A.twist_step)*A.twist_step,-u.B.twist,u.B.twist);u.tiltGoal=Math.trunc(rise/A.tilt_step)*A.tilt_step/2;
    if(u.power||S.time<(a.shoot||0)||S.time<(a.fire||0))return;const n=roll(t.aim+1);a.shoot=S.time+Math.max(A.frame,n*22);
    if(n||Math.abs(bear-u.twist)>=A.aim_within)return;const v=a.tgt<10000&&S.units[a.tgt];if(!(v&&v.mine)&&roll(3))return;
    const k=u.weapons.length;if(!k)return;for(let i=1;i<=k;i++){const j=((a.gun|0)+i)%k,w=u.weapons[j],r=w.rule;if(w.out||w.left||w.ready>S.time||!w.shots||d<(r.arc||0)||d>r.range||r.damage<=0||u.heat+r.heat*r.salvo>=A.heat)continue;
      if(t.volley){const all=u.weapons.filter(q=>!q.out&&!q.left&&q.ready<=S.time&&q.shots&&q.rule.damage>0);if(u.heat+all.reduce((s,q)=>s+q.rule.heat*q.rule.salvo,0)>=A.heat)return;if(rnd()*(r.recycle/91+1)>=1)continue;a.gun=j;for(const q of all)S.shoot(u,q,{foe:a.tgt,dist:d});return;}
      if(rnd()*(r.recycle/91+1)>=1)continue;if(t.skill<=A.careful&&!clear(u,p))return;a.gun=j;if(r.lock&&t.aim<=4&&!roll(t.aim+2)){u.lock=R.weapons_rules.lock_ticks;}
      S.shoot(u,w,{foe:a.tgt,dist:d});return;}}
  /* someone fires a homing missile or a particle gun at him: a good pilot with jets hops out of the way, two times in three (game) */
  function warned(u,by,w){if(u.mine||u.dead||!isMech(u)||!w||!(w.rule.lock||w.rule.type===21)||!skilled(u,2)||!roll(3)||u.ai.pend===JUMP||!ready(u,A.heat))return;const a=u.ai;
    if(a.task!==T.FIGHT||Math.abs(wrap(off(by,[u.x,0,u.z])-by.twist))>=15||!clear(by,[u.x,u.y+u.B.hipY,u.z]))return;
    if(roll(3)){const back=((off(u,[by.x,0,by.z])+360)%360)/90|0;let f=back===3?-1:1;
      for(let n=0;n<2;n++,f=-f){const s=Math.sin(u.heading*RAD),c=Math.cos(u.heading*RAD),from=[u.x,u.y+u.B.hipY,u.z],to=f>0?[u.x+s*5000,from[1],u.z+c*5000]:[u.x-c*5000,from[1],u.z+s*5000];if(!ground.ray(from,to)){end(u);begin(u,SIDEJET,at(a.tgt)||[by.x,by.y,by.z]);a.flip=f;return;}}}
    if(skilled(u,A.jump_skill))a.pend=JUMP,a.until=0;}
  /* on his way he lets the body swing from side to side (game) */
  function scan(u){const a=u.ai,c=B.scan,n=u.goal?c.walking:c.standing;if(!a.scanAt||S.time+n<a.scanAt)a.scanAt=S.time+n;if(S.time<a.scanAt)return;
    a.scan=(a.scan||0)+(a.scanWay?c.step:-c.step);if(Math.abs(a.scan)>c.most)a.scanWay=!a.scanWay;a.scanAt=S.time+n;u.twistGoal=clamp(a.scan,-u.B.twist,u.B.twist);}
  /* ---------- once a step ---------- */
  function think(u,dt){if(u.dead)return;const a=u.ai;u.input.jump=null;u.masc=false;ready4(u);
    if(S.time>=a.next){a.next=S.time+A.think;mind2(u);u.aimAt=a.tgt;}
    if(u.power){if(u.power===1&&u.auto==null&&!u.rest)S.power(u,true);u.input.turn=0;u.goal=0;return;}
    const p=at(a.tgt);let to=null,want=0,sway=0;
    if(a.task===T.FIGHT&&p){let m=null;if(!u.still){if(a.move<0||a.move==null)choose(u,p);m=manoeuvre(u,p,dt);if(!m&&a.task===T.FIGHT){choose(u,p);m=manoeuvre(u,p,dt);}}
      sway=m&&m.sway||0;
      if(m){to=m.to;want=m.want;if(m.jet&&u.fuel>0)u.input.jump=m.jet;else if(isMech(u)&&!m.jet)catches(u,m,to);}
      gunnery(u,p,dt);}
    else if(a.task===T.CHASE&&p){/* he shoots as soon as anything reaches (game) */to=S.bearing([u.x,0,u.z],p);want=1;gunnery(u,p,dt);if(isMech(u))catches(u,{},to);}
    else if(a.task===T.RUN&&p){u.twistGoal=0;u.tiltGoal=0;to=S.bearing(p,[u.x,0,u.z]);want=1;}
    else if(a.task===T.GOTO||a.task===T.GUARD||a.task===T.FOLLOW){let q=a.task===T.GUARD?a.post:a.nav;
      /* a guard starts west of what he guards, then walks to and fro between its south and its north (game) */
      if(a.task===T.GUARD&&q&&q.mid&&!u.still&&Math.hypot(q.x-u.x,q.z-u.z)<=q.r){q.side=q.side===-1?1:-1;q.x=q.mid[0];q.z=q.mid[1]+q.side*q.wide;}
     
      if(a.task===T.FOLLOW){const l=u.star===0&&live(S.player)?S.player:leader(u);q=null;if(l&&l!==u){const f=form(u,l);q={x:f[0],z:f[1],r:B.way_radius};}}
      else if(!q){const p=at(a.tgt);if(p)q={x:p[0],z:p[2],r:B.reach};}
      u.tiltGoal=0;if(isMech(u))scan(u);if(q){to=S.bearing([u.x,0,u.z],[q.x,0,q.z]);want=walk(Math.hypot(q.x-u.x,q.z-u.z),q.r||B.way_radius);}}
    else if(a.task!==T.FIGHT){u.twistGoal=u.tiltGoal=0;}
    if(u.still||to==null){u.input.turn=0;u.goal=0;}else{steer(u,to,want,dt);if(sway&&!a.way)u.input.turn=clamp(u.input.turn+sway,-1,1);}}
  /* falling fast he lets the jets catch him; and good pilots hop round when they have to turn further than the body twists (game) */
  function catches(u,m,to){const low=u.y<A.catch_below;if(u.fuel>0&&u.mek.jump>0&&low&&(u.vy<-A.catch_from||u.ai.brake&&u.vy<-A.catch_to)){u.ai.brake=true;u.input.jump='up';return;}u.ai.brake=false;
    if(m.jets&&to!=null&&u.grounded&&!u.ai.side&&skilled(u,A.jump_skill)&&ready(u,A.jump_heat)&&Math.abs(wrap(to-u.heading))>=u.B.twist)u.input.jump='up';}
  function form(u,l){const w=S.world,name=u.star===0?S.formation:(w.stars[u.star]||{}).formation,f=(w.formations[String(name||'').toLowerCase()]||[])[u.place]||{x:u.place*2000,z:-2000},k=l.place?(w.formations[String(name||'').toLowerCase()]||[])[l.place]||{x:0,z:0}:{x:0,z:0},c=Math.cos(l.heading*RAD),n=Math.sin(l.heading*RAD),x=f.x-k.x,z=f.z-k.z;return [l.x+x*c+z*n,l.z-x*n+z*c];}
  const save=u=>KEEP.map(k=>u.ai[k]===undefined?null:u.ai[k]),load=(u,d)=>{if(Array.isArray(d))d.forEach((v,i)=>{u.ai[KEEP[i]]=v===null?undefined:v;});};
  return {think,follow,command,status,warned,trait,armed,save,load,TASK:T};}
const api={create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.MWPILOT=api;
})(typeof window!=='undefined'?window:globalThis);
