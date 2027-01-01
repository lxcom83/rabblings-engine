/* Rabblings Engine: Red Baron 3D, the career's mission orders, made the way the game's own mission generator makes them
   (Baron.exe 2.1.0.24: 0x4397d0 the day's planner, 0x439e20 the player's squadron, 0x43b1b0 a flight, FORMATS.md "The
   career's missions"). Our own code; every figure it goes by is in the ruleset (rulesets/redbaron/career.yaml, planner),
   none of the game's is written here. What is our own stand-in is marked (ours) there and here.
     RabRBPlan.sites({marks, divisions, geo, cell}) -> the map's places in the mission files' units (8 to the foot, x east
                                    and y north from the map's corner): every division of BRIGADEn.DAT, then every landmark
                                    of LNDMRKSn.DAT but the villages, each with its number as a waypoint names it
     RabRBPlan.make(o) -> a plan: the player's flight and the flights the program makes with it, as plain data
        o: {rules (career.yaml planner), squadrons (SQUADRON.DAT, each with its aerodrome that day: {sq, aero, planes}),
            sites, me: {squadron, side, plane, roster: [{no, rank, name, plane}], seat (his own entry)}, day, hour,
            offensive: {ours} or null, rnd,
            fixed: {home, target (two of sites), type, count} for a mission made in the builder: its own aerodrome, target, kind,
            size and minute in place of the throws}
     RabRBPlan.file(plan, pilot) -> the plan in the form rbsingle.js reads a mission into ({dat, mis}), for rbmission.js
                                    to fly and rbboard.js to brief, as a mission of the game's own
   No page in it. */
(function(root){
'use strict';
const MILE=8*5280;   /* the files' units to the mile (8 to the foot) */
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

/* ---------- the places ---------- */
function sites(o){const out=[],G=o.geo,cell=o.cell||1;if(!G)return out;const nDiv=(o.divisions||[]).length;
  const xy=(lat,lon)=>({x:Math.round((lon*G.kx+G.bx)*cell),y:Math.round((lat*G.ky+G.by)*cell)});
  (o.divisions||[]).forEach((d,i)=>{const p=xy(d.lat,d.lon);out.push({place:i,kind:6,side:d.side,x:p.x,y:p.y,ground:Math.round((d.height||0)*8),name:d.name,division:i});});
  (o.marks||[]).forEach((m,i)=>{if(m.kindNo===8&&!o.villages)return;const p=xy(m.lat,m.lon);out.push({place:nDiv+i,kind:m.kindNo,side:m.side,x:p.x,y:p.y,ground:Math.round((m.a||0)*8),name:m.name,landmark:i,id:m.id});});   /* (game) villages are no places of the planner's (0x4398f0) */
  return out;}

/* ---------- the throws, as the program makes them ---------- */
const between=(rnd,a,b)=>a+Math.floor(rnd()*(b-a+1));   /* (game) 0x439040: a whole number from a to b */
function pickWeighted(rnd,items,w){const sum=items.reduce((s,x)=>s+w(x),0);if(!(sum>0))return null;let r=rnd()*sum;for(const x of items){r-=w(x);if(r<0)return x;}return items[items.length-1];}

/* which side's place a mission flies to (0x43e5c0): a defence (mode 1) and the front's own support (mode 2 with infantry
   defence, attack support or barrage support) over his own side, everything else over the enemy's */
const overEnemy=(mode,type,P)=>!(mode===1||(mode===2&&P.own_front_types.includes(type)));
/* can a squadron's role fly what a template asks (0x43c4e0) */
const fits=(need,role,P)=>(P.needs[need]||[]).includes(role);

/* ---------- the route (0x510c50): the cheapest way over the places within reach of each other, then thinned ---------- */
function graph(S,P){const R=P.route.neighbour_miles*MILE;if(S._g)return S._g;const g=S.map(()=>[]);
  for(let i=0;i<S.length;i++)for(let j=i+1;j<S.length;j++){const d=dist(S[i],S[j]);if(d<=R&&d>0){g[i].push([j,d]);g[j].push([i,d]);}}S._g=g;return g;}
/* (reading) a leg near an enemy place costs more, as the program's (0x50ef50) does by each place's guns; which places the
   program arms and how strongly was not followed: ours arms the enemy's divisions and aerodromes (P.route.threat) */
function legCost(S,a,b,side,P){let c=dist(a,b);const T=P.route.threat,r=T.radius_miles*MILE;
  for(const s of [a,b])if(s.side!==side&&T.kinds.includes(s.kind))c*=1+T.factor;return c+(r?0:0);}
function path(S,from,to,side,P){const g=graph(S,P),n=S.length,cost=new Float64Array(n).fill(Infinity),prev=new Int32Array(n).fill(-1),done=new Uint8Array(n);
  const i0=S.indexOf(from),i1=S.indexOf(to);if(i0<0||i1<0)return null;cost[i0]=0;
  for(;;){let u=-1,b=Infinity;for(let i=0;i<n;i++)if(!done[i]&&cost[i]<b){b=cost[i];u=i;}if(u<0||u===i1)break;done[u]=1;
    for(const [v] of g[u]){const c=b+legCost(S,S[u],S[v],side,P);if(c<cost[v]){cost[v]=c;prev[v]=u;}}}
  if(!isFinite(cost[i1])){return [from,to];}   /* (ours) nothing joins them: straight there */
  const out=[];for(let u=i1;u>=0;u=prev[u])out.unshift(S[u]);return out;}
/* (game, 0x50fd20) a place on the way is kept as a waypoint unless the legs either side of it are short together: under
   ten miles, or under fifteen with either under five */
function thin(pts,P){const T=P.route,out=[pts[0]];for(let i=1;i<pts.length-1;i++){const d1=dist(out[out.length-1],pts[i]),d2=dist(pts[i],pts[i+1]),s=d1+d2;
    if(s<T.keep_miles*MILE)continue;if(s<T.keep_short_miles*MILE&&(d1<T.short_miles*MILE||d2<T.short_miles*MILE))continue;out.push(pts[i]);}
  out.push(pts[pts.length-1]);return out;}

/* ---------- heights and times ---------- */
/* (game, 0x5104d0) a height well over the ground is a round figure above the sea and shown as over the ground; a low one is
   so much over the ground, rounded up */
function roundAlt(alt,ground,P){const H=P.heights,step=H.round,over=alt-ground;if(over>=H.shown_over)return {alt:Math.floor((alt+step-1)/step)*step,agl:1};return {alt:ground+Math.ceil(over/step)*step,agl:0};}
/* (game, 0x50faf0) the seconds a leg takes: climbing at its rate and the climbing speed, coming down at its rate and the
   gliding speed, the rest at the cruising speed */
function legSeconds(a,b,P){const T=P.times,dh=(b.alt-a.alt)/8,d=Math.hypot(b.x-a.x,b.y-a.y)/8;
  if(dh>0){const c=dh*T.climb_s_per_ft;return d*T.climb_s_per_ft_along>c?(d-c*T.climb_ft_per_s)*T.cruise_s_per_ft+c:c;}
  if(dh<0){const c=-dh*T.descend_s_per_ft;return d*T.descend_s_per_ft_along>c?(d-c*T.descend_ft_per_s)*T.cruise_s_per_ft+c:c;}
  return d*T.cruise_s_per_ft;}

/* ---------- a flight ---------- */
const FT=8;
/* the waypoints of a flight from its aerodrome to its target and back (0x43b1b0, 0x50f1f0, 0x50fc30, 0x43d740) */
function route(o,P,rnd){const {S,home,target,side,type,mode,escortOf,most}=o,H=P.heights;
  const out=path(S,home,target,side,P)||[home,target],kept=thin(out,P);
  const tgtH=heightFor(P,type,mode,rnd),cruise=Math.max(tgtH,H.cruise_min);
  const W=[];const wp=(s,o2)=>Object.assign({place:s.place,x:s.x,y:s.y,ground:s.ground,ms:0,alt:s.ground,at:0,agl:0,enroute:0,leg:0,formation:0,action:14,hold:0},o2);
  W.push(wp(home,{alt:home.ground,at:1,leg:14,action:P.actions.takeoff}));
  W.push(wp(home,{alt:home.ground+H.climb_over,leg:0,action:14}));   /* (game) over the field, so high over it */
  let mid=kept.slice(1,-1);if(most>0&&mid.length>most){const a=mid;mid=Array.from({length:most},(_,i)=>a[Math.floor((i+.5)*a.length/most)]);}const n=mid.length;   /* most: the files hold thirty waypoints, out and home */
  mid.forEach((s,i)=>{const h=Math.max(s.ground+H.climb_over,Math.round(H.climb_over+home.ground+(cruise-home.ground)*(i+1)/(n+1)));W.push(wp(s,Object.assign({leg:0,action:14},roundAlt(h,s.ground,P))));});   /* (ours) climbing evenly to the height there */
  const act=actionFor(P,type,mode);W.push(wp(target,Object.assign({leg:0,action:act},roundAlt(Math.max(tgtH,target.ground+H.climb_over),target.ground,P))));
  if(escortOf==null){for(let i=n-1;i>=0;i--){const a=W[2+i];W.push(Object.assign({},a,{leg:1}));}   /* (game) home the same way */
    W.push(wp(home,{alt:home.ground+H.climb_over,at:1,leg:1,action:P.actions.land}));}
  return W;}
function heightFor(P,type,mode,rnd){const h=(P.heights.target.find(x=>x.types.includes(type))||P.heights.target[P.heights.target.length-1]).feet;const st=P.heights.round/FT;return between(rnd,Math.ceil(h[0]/st),Math.floor(h[1]/st))*st*FT;}
/* (game, 0x43b4fc) what is done at the target, by the template's mode and the mission's type */
function actionFor(P,type,mode){for(const r of P.actions.at_target)if((r.mode==null||r.mode.includes(mode))&&(r.types==null||r.types.includes(type)))return r.action;return 3;}
/* the times: each leg as long as it takes, the take-off's allowance first, a hold at the target as long as the type asks
   and the flight can stay (0x43d740), and the whole set out at the start */
function times(W,start,type,P,rnd){const T=P.times;let t=start;W[0].ms=t;t+=T.takeoff_s*1000;
  for(let i=1;i<W.length;i++){t+=Math.round(legSeconds(W[i-1],W[i],P))*1000;W[i].ms=t;if(i>1&&W[i].action!==14&&W[i].action!==P.actions.land&&W[i].hold===0&&P.holds.types.includes(type)){/* the target's hold */
      let tot=0;for(let j=1;j<W.length;j++)tot+=legSeconds(W[j-1],W[j],P);const room=P.holds.max_total_min*60-tot-T.takeoff_s,h=Math.min(between(rnd,P.holds.min_min,P.holds.max_min)*60,Math.max(0,room));W[i].hold=Math.round(h)*1000;t+=W[i].hold;}}
  return W;}
function shift(f,ms){for(const w of f.waypoints)w.ms+=ms;f.start=f.waypoints[0].ms;}

/* ---------- the plan ---------- */
function make(o){const P=o.rules,rnd=o.rnd||Math.random,S=o.sites||[],me=o.me,side=me.side,flights=[];
  const homeOf=sq=>S.find(s=>s.kind===0&&s.id===sq.aero)||null;
  const mySq=(o.squadrons||[]).find(x=>x.sq.id===me.squadron);if(!mySq)return null;const X=o.fixed||null,home=X?X.home:homeOf(mySq);if(!home)return null;
  const T=P.templates;
  /* the kind of mission (0x439e20): by the ruleset's weights for his side, then a place of a kind that has it, within
     reach; five tries, a kind not yet tried each time after the first */
  const col=side==='german'?0:1;let type=null,target=null,mode=null,tmpl=null;const tried=new Set();
  if(X){type=X.type;target=X.target;const q=T.filter(t=>t.type===type);tmpl=q.find(t=>t.kind===target.kind)||q[0]||T[0];mode=target.side===side?1:tmpl.mode===1?0:tmpl.mode;}   /* the builder's mission */
  for(let k=0;k<P.tries&&!target;k++){const kinds=P.weights.filter(w=>w.w[col]>0&&!tried.has(w.type));if(!kinds.length)break;const pick=pickWeighted(rnd,kinds,x=>x.w[col]);if(!pick)break;tried.add(pick.type);
    /* (game, 0x43a4b0) an escort goes where his side's two-seaters would: the places they are sent to, the escort's own sizes */
    const esc=pick.type===P.escort_type?T.find(t=>t.type===P.escort_type):null;
    const ok=esc?T.filter(t=>!fits(t.need,1,P)&&overEnemy(t.mode,t.type,P)).map(t=>Object.assign({},t,{type:pick.type,mode:2,min:esc.min,max:esc.max})):T.filter(t=>t.type===pick.type&&fits(t.need,mySq.sq.roleNo,P));
    const near=S.filter(s=>{const t=ok.find(x=>x.kind===s.kind);if(!t)return false;const enemy=overEnemy(t.mode,t.type,P);if(enemy!==(s.side!==side))return false;
      {const ft=(P.front_types||[]).find(x=>x.type===pick.type);if(ft&&!ft.when.includes(o.offensive?(o.offensive.ours?'ours':'theirs'):'none'))return false;}
      const d=dist(home,s);return d>=P.reach.min_miles*MILE&&d<=P.reach.max_miles*MILE;});
    if(!near.length)continue;target=near[Math.floor(rnd()*near.length)];tmpl=ok.find(x=>x.kind===target.kind);type=pick.type;mode=tmpl.mode;}
  if(!target)return null;
  /* the flight: so many planes as the template says (0x43b619), his squadron's machines, his squadron's pilots */
  const count=X?Math.max(1,X.count|0):Math.max(2,Math.min(between(rnd,tmpl.min,tmpl.max),P.flight_max,(me.roster||[]).filter(x=>x.status==='active').length+1));
  /* the escort's charge (0x43b0cc): a flight of his own side's two-seaters for the target */
  let charge=null;if(type===P.escort_type){const bs=(o.squadrons||[]).filter(x=>x.sq.side===side&&P.escorted_roles.includes(x.sq.roleNo)&&homeOf(x));if(bs.length){const b=bs[Math.floor(rnd()*bs.length)];
      const bt=T.find(t=>t.kind===target.kind&&!fits(t.need,1,P)&&fits(t.need,b.sq.roleNo,P))||{type:0,mode:2,min:2,max:4};
      charge={sq:b,home:homeOf(b),type:bt.type,mode:bt.mode,count:between(rnd,bt.min,Math.min(bt.max,P.flight_max))};}}
  const start0=Math.round(o.hour*3600000)+(X?0:between(rnd,0,P.times.start_window_min-1)*60000);   /* (game, 0x43d600) the hour, and up to half an hour on */
  const mk=(sq,hm,ty,md,n,tg,escortOf)=>{const W=times(route({S,home:hm,target:tg,side:sq.sq.side,type:ty,mode:md,escortOf,most:X?13:0},P,rnd),0,ty,P,rnd);
    const f={id:0,squadron:sq.sq.id,role:sq.sq.roleNo,side:sq.sq.side,type:ty,count:n,planes:[],seats:[],waypoints:W,target:tg.place,escort:null,start:0};
    const pl=sq.planes&&sq.planes.length?sq.planes:[me.plane];for(let i=0;i<n;i++){f.planes.push(pl[Math.min(pl.length-1,Math.floor(rnd()*pl.length))]);f.seats.push(-2);}
    flights.push(f);return f;};
  const mine=mk(mySq,home,type,mode,count,target,charge?0:null);mine.mine=true;
  /* who flies (reading): the squadron's pilots who are free, the highest rank leading; he is one of them */
  const free=(me.roster||[]).filter(x=>x.status==='active');const crew=[];for(const x of free.sort(()=>rnd()-.5))if(crew.length<count-1)crew.push(x);
  const all=crew.concat([me.seat]).sort((a,b)=>(b.rank|0)-(a.rank|0)||(a===me.seat?1:b===me.seat?-1:0));
  mine.crew=all.map(x=>x===me.seat?{player:true}:{no:x.no,name:x.name,rank:x.rank,ace:x.ace||null});mine.planes=all.map(x=>x===me.seat?me.plane:(x.plane!=null?x.plane:me.plane));
  /* (game) the builder's flight: he is its second plane, or its only one; the others his squadron's own */
  if(X){const at=count>1?1:0;mine.crew=Array.from({length:count},(_,i)=>i===at?{player:true}:null);mine.planes=mine.crew.map(()=>me.plane);}
  /* the counterpart (0x43a12e): what the other side does at the same place, timed to be there a few minutes before or after */
  const C=P.counterparts.find(c=>c.types.includes(type))||(X&&type!==P.escort_type?{mode:1,type:4}:null);   /* (ours) a builder's mission of a kind the program pairs with nothing meets an air patrol there, so the sky is not empty */
  if(C){const enemySide=side==='german'?'allied':'german';const opts=(o.squadrons||[]).filter(x=>x.sq.side===enemySide&&homeOf(x));
    const ty2=C.type!=null?C.type:C.pick[between(rnd,0,C.pick.length-1)],md2=C.mode;const tm=T.filter(t=>t.type===ty2&&t.kind===target.kind)[0]||T.find(t=>t.type===ty2)||{min:2,max:4};
    const cand=opts.filter(x=>T.some(t=>t.type===ty2&&fits(t.need,x.sq.roleNo,P))).sort((a,b)=>dist(homeOf(a),target)-dist(homeOf(b),target)).slice(0,P.counterpart_nearest);
    if(cand.length){const q=cand[Math.floor(rnd()*cand.length)],f2=mk(q,homeOf(q),ty2,md2,Math.min(between(rnd,tm.min,tm.max),P.flight_max),target,null);f2.counterpart=true;
      const tA=mine.waypoints.find(w=>w.place===target.place).ms,tB=f2.waypoints.find(w=>w.place===target.place).ms,off=between(rnd,P.counterpart_min_s,P.counterpart_max_s)*1000*(overEnemy(md2,ty2,P)?1:-1);
      shift(f2,tA-tB+off);}}
  if(charge){const b=mk(charge.sq,charge.home,charge.type,charge.mode,charge.count,target,null);b.charge=true;mine.escort=flights.indexOf(b);
    /* (reading) the escort meets its charge at its charge's aerodrome... ours: they arrive at the target together */
    const tA=mine.waypoints.find(w=>w.place===target.place).ms,tB=b.waypoints.find(w=>w.place===target.place).ms;shift(b,tA-tB);}
  /* the times of day: the player's flight at the start, the others where they fall, none before midnight */
  const t0=mine.waypoints[0].ms;for(const f of flights)shift(f,start0-t0);
  for(const f of flights)if(f.start<0)shift(f,-f.start);
  /* (game, 0x4395f0) the flights in the order they set out, numbered so */
  flights.sort((a,b)=>a.start-b.start);flights.forEach((f,i)=>{f.id=i;});if(charge)mine.escort=flights.findIndex(f=>f.charge);
  const pos=mine.crew.findIndex(c=>c&&c.player);
  const t=mine.waypoints.find(w=>w.place===target.place);
  return {version:1,day:o.day,map:o.map,hour:o.hour,type,mode,target:{place:target.place,kind:target.kind,name:target.name,side:target.side,miles:Math.ceil(dist(home,target)/MILE),ms:t?t.ms:0},
    home:{place:home.place,name:home.name},flightNo:flights.filter(f=>f.squadron===mine.squadron).indexOf(mine)+1,player:{flight:mine.id,position:pos},flights:flights.map(f=>{const g=Object.assign({},f);delete g.mine;return g;})};}

/* ---------- the plan as the files' mission ---------- */
const PLAYER=191;
function file(plan,pilot){if(!plan)return null;
  const extras=[];const flights=plan.flights.map(f=>{const seats=(f.crew||f.seats.map(()=>null)).map(c=>{if(!c)return -2;if(c.player)return PLAYER;if(c.ace&&c.ace.no!=null)return PLAYER+c.ace.no;
      const no=1000+extras.length;extras.push({no,surname:c.name?String(c.name).split(' ').slice(-1)[0]:'',first:c.name?String(c.name).split(' ').slice(0,-1).join(' '):'',name:c.name||'',rank:c.rank|0,skills:c.skills||null,roster:c.no});return PLAYER+no;});
    return {id:f.id,squadron:f.squadron,role:f.role,type:f.type,start:f.start,count:f.count,planes:f.planes.slice(),seats,pilots:seats.slice(),paint:[],target:f.target,escort:f.escort,waypoints:f.waypoints.map(w=>Object.assign({},w))};});
  return {dat:{flag:1,day:plan.julian||0,ms:Math.round((plan.hour||0)*36e5),map:plan.map|0,pilot:Object.assign({surname:pilot&&pilot.surname||'Doe',first:pilot&&pilot.first||'John',rank:pilot&&pilot.rank|0},{}),divisions:[],extras,career:true},
    mis:{stamp:new Uint8Array(8),player:{flight:plan.player.flight,position:plan.player.position},flights},plan};}

const api={sites,make,file,legSeconds,roundAlt,thin,MILE};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBPlan=api;
})(typeof window!=='undefined'?window:globalThis);
