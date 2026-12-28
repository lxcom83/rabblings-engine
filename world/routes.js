/* Rabblings Engine: the ways across a level's countryside as one network, and the traffic on it. Plain numbers, no
   Three.js, the same in node and in any browser; for every game over open land (the flight games draw it; the land games
   will drive and march over the same network). Our own code.

     const N = RabRoutes.network(level, plan)     level: a Rabblings level; plan: RabCountry.plan of it (world/country.js)
       N.nodes [{x, y}]   map metres;   N.edges [{a, b, len, mode ('road' | 'rail' | 'water'), way, kind, crossing, slow}]
                          a ford's edge is slow (vehicles cross at walking pace), a crossing's edge carries its id
       N.next(node, who) -> [[node, cost, edge]]  for RabNav.find: who is a mover's kind; a crossing takes only what it
                          was built for (its takes: troops, vehicles, trains, boats), and nothing while it is broken
       N.route(from, to, who) -> {nodes, len} or null     the quickest way;  N.nearest(x, y, mode) -> node
       N.broken(id, yes)  a crossing knocked out (or mended): routes go round it
       N.stats()
     const S = RabRoutes.traffic(N, {seed, era, rules, front: plan.front, frontDepth})
       S.movers [{id, kind, x, y, heading, speed, ...}]   lorries, staff cars, horse carts, columns of men, trains, barges
       S.step(dt, {x, y})  every mover on: those within near metres of the place every step, the rest a few times a
                           second (their time saved up), so a thousand cost little far off
       S.column(m) -> [{x, y, heading}]   a column's men, in fours, on its way behind its head
       S.train(m)  -> [{x, y, heading, kind}]   an engine and its wagons
       m.on       the kind of way a mover is on (road, lane, farmlane, rail, canal); m.held: waiting at the gates; m.atStation
   S.gates [{id, x, y, closed}]  the level crossings, shut while a train is near;  S.stations
   S.shells    WW1: [{gun: {x, y}, at: {x, y}, fired, lands}] the guns behind the lines firing into no man's land;
                   S.step fills it and the game draws the flash and the burst (and S.landed: those down this step)
   Kinds of mover (RULES.traffic): lorry, staff-car, cart (vehicles), column (troops), train (trains), barge (boats). */
(function(root){
'use strict';
let G_,N_,C_;const GEN=()=>root.RabLandGen||G_||(G_=require('../levels/landgen.js')),NAV=()=>root.RabNav||N_||(N_=require('./nav.js')),CK=()=>root.RabCountry||C_||(C_=require('./country.js'));
const TAKES={lorry:'vehicles','staff-car':'vehicles',cart:'vehicles',column:'troops',train:'trains',barge:'boats'};
const MODE={lorry:'road','staff-car':'road',cart:'road',column:'road',train:'rail',barge:'water'};
const RULES={near:4000,far_step:.5,front_clear:500,station:{stop:[25,60],at:14},level_crossing:{train_near:350,wait_at:24},
  movers:{lorry:{n:36,speed:9,ways:['road','lane']},'staff-car':{n:12,speed:13,ways:['road']},cart:{n:36,speed:2.4,ways:['farmlane','lane','road']},
    column:{n:8,speed:1.4,men:[32,64],ways:['road','lane'],prefer:{lane:.5}},train:{n:3,speed:13,wagons:[5,12],ways:['rail']},barge:{n:4,speed:1.3,ways:['canal']}},
  artillery:{every:280,behind:[1400,2600],rate:.35,flight:[6,14]}};

function network(level,plan){const nodes=[],edges=[],adj=[],broken=new Set();
  const grid=new Map(),G=8,key=(x,y)=>Math.floor(x/G)*100003+Math.floor(y/G);
  /* a node at a place: one already there (within 3 m) is the same node, so ways that meet share it */
  const node=(x,y)=>{const i0=Math.floor(x/G),j0=Math.floor(y/G);for(let j=j0-1;j<=j0+1;j++)for(let i=i0-1;i<=i0+1;i++){const a=grid.get(i*100003+j);if(a)for(const n of a){const p=nodes[n];if(Math.hypot(p.x-x,p.y-y)<3)return n;}}
    const n=nodes.length;nodes.push({x,y});adj.push([]);const k=key(x,y);let a=grid.get(k);if(!a)grid.set(k,a=[]);a.push(n);return n;};
  const lines=(level.lines||[]).concat(plan?plan.lines:[]).filter(l=>/^(road|lane|rail|canal)$/.test(l.kind));
  const W=lines.map(l=>({l,mode:l.kind==='rail'?'rail':l.kind==='canal'?'water':'road',P:GEN().smooth(l.points,l.kind==='lane'?40:l.kind==='canal'?12:120)}));
  /* where ways of one mode cross or end on another, a shared point in both */
  const cuts=W.map(()=>[]);
  for(let a=0;a<W.length;a++)for(let b=a+1;b<W.length;b++){if(W[a].mode!==W[b].mode)continue;for(const X of CK().crossings(W[a].P,W[b].P)){cuts[a].push([X.sa,X.x,X.y]);cuts[b].push([X.sb,X.x,X.y]);}}
  const BX=W.map(w=>{let x0=1e18,y0=1e18,x1=-1e18,y1=-1e18;for(const [x,y] of w.P){if(x<x0)x0=x;if(y<y0)y0=y;if(x>x1)x1=x;if(y>y1)y1=y;}return [x0-30,y0-30,x1+30,y1+30];});
  for(let a=0;a<W.length;a++){const P=W[a].P;for(const e of [P[0],P[P.length-1]])for(let b=0;b<W.length;b++){if(a===b||W[a].mode!==W[b].mode)continue;const B=BX[b];if(e[0]<B[0]||e[0]>B[2]||e[1]<B[1]||e[1]>B[3])continue;const q=CK().nearestOn(W[b].P,e[0],e[1]);
      if(q.d>.5&&q.d<30){cuts[b].push([q.s,q.x,q.y]);cuts[a].push([e===P[0]?0:1e12,q.x,q.y]);}}}
  /* the crossings each way passes, by where along it they are */
  const cr=plan?plan.crossings:[];
  W.forEach((w,wi)=>{const d=CK().lengths(w.P),Ln=d[d.length-1],marks=[];
    for(let k=0;k<w.P.length;k++)marks.push([d[k],w.P[k][0],w.P[k][1]]);
    for(const c of cuts[wi])marks.push([Math.min(Ln,c[0]),c[1],c[2]]);
    marks.sort((a,b)=>a[0]-b[0]);
    const mine=cr.filter(c=>c.way===w.l.id||(w.mode==='water'&&c.over===w.l.id)||(c.kind==='level-crossing'&&false)).map(c=>({c,s:CK().nearestOn(w.P,c.x,c.y).s}));
    let prev=null,ps=0;for(const [s,x,y] of marks){const n=node(x,y);if(prev!=null&&n!==prev){const len=Math.max(.1,s-ps),mid=(s+ps)/2;
        const hit=w.mode==='water'?null:mine.find(m=>Math.abs(m.s-mid)<(m.c.length||20)/2+len/2);
        const e={a:prev,b:n,len,mode:w.mode,way:w.l.id,kind:w.l.farm?'farmlane':w.l.kind,crossing:hit?hit.c.id:null,takes:hit?hit.c.takes:null,slow:hit&&hit.c.kind==='ford'?.3:1};
        const ei=edges.length;edges.push(e);adj[prev].push(ei);adj[n].push(ei);}if(n!==prev){prev=n;ps=s;}}});
  const SPEED={road:1,lane:.7,farmlane:.5,rail:1,canal:1};
  function next(n,who,ways){const out=[],mode=MODE[who]||'road',tk=TAKES[who];for(const ei of adj[n]){const e=edges[ei];if(e.mode!==mode)continue;if(ways&&!ways.includes(e.kind))continue;
      if(e.crossing){if(broken.has(e.crossing))continue;if(e.takes&&!e.takes.includes(tk))continue;}
      if(e.blocked)continue;
      const o=e.a===n?e.b:e.a;out.push([o,e.len/((SPEED[e.kind]||1)*e.slow),ei]);}return out;}
  function route(from,to,who,ways){const r=NAV().find({from,to,next:n=>next(n,who,ways),guess:(a,b)=>Math.hypot(nodes[a].x-nodes[b].x,nodes[a].y-nodes[b].y),limit:60000});if(!r||!r.whole)return null;
    let len=0;for(let k=1;k<r.path.length;k++)len+=Math.hypot(nodes[r.path[k]].x-nodes[r.path[k-1]].x,nodes[r.path[k]].y-nodes[r.path[k-1]].y);return {nodes:r.path,len};}
  function nearest(x,y,mode){let best=-1,bd=1e18;edges.forEach(e=>{if(mode&&e.mode!==mode)return;for(const n of [e.a,e.b]){const d=Math.hypot(nodes[n].x-x,nodes[n].y-y);if(d<bd){bd=d;best=n;}}});return best;}
  const stats=()=>{const by={};for(const e of edges)by[e.mode]=(by[e.mode]||0)+e.len;return {nodes:nodes.length,edges:edges.length,km:Object.fromEntries(Object.entries(by).map(([k,v])=>[k,Math.round(v/100)/10])),crossings:new Set(edges.filter(e=>e.crossing).map(e=>e.crossing)).size};};
  return {nodes,edges,adj,next,route,nearest,broken:(id,yes)=>{if(yes===false)broken.delete(id);else broken.add(id);},isBroken:id=>broken.has(id),stats};}

/* ---------- the traffic ---------- */
function traffic(N,o){o=o||{};const R=CK().merge(JSON.parse(JSON.stringify(RULES)),o.rules||null),rnd=CK().rng((o.seed||1)*7919+13),movers=[],shells=[],landed=[];
  /* the front: no way through no man's land and its trenches is used (the ways there are blocked) */
  /* every way within the belt (both ends and along it, every mode: the canal crosses the lines too) */
  const BELT=(R.front_clear||500);
  if(o.frontDepth)for(const e of N.edges){const a=N.nodes[e.a],b=N.nodes[e.b],n=Math.max(1,Math.ceil(e.len/40));
    for(let k=0;k<=n;k++){const t=k/n;if(Math.abs(o.frontDepth(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,BELT+100))<BELT){e.blocked=true;break;}}}
  /* the network in pieces that join (each mode on its own, the blocked ways left out): a mover keeps to the big ones */
  /* for each kind of mover, the pieces of the network its own ways make */
  const COMP={};function compOf(k){if(COMP[k])return COMP[k];const ways=R.movers[k].ways||[],comp=new Int32Array(N.nodes.length).fill(-1),size=[];
    for(let n0=0;n0<N.nodes.length;n0++){if(comp[n0]>=0||!N.adj[n0].length)continue;const c=size.length;let q2=0;const st=[n0];comp[n0]=c;
      while(st.length){const n=st.pop();q2++;for(const ei of N.adj[n]){const e=N.edges[ei];if(e.blocked||!ways.includes(e.kind))continue;const q=e.a===n?e.b:e.a;if(comp[q]<0){comp[q]=c;st.push(q);}}}size.push(q2);}
    return COMP[k]={comp,size};}
  const cache={};const byWay=k=>cache[k]||(cache[k]=N.edges.map((e,i)=>i).filter(i=>{const e=N.edges[i],{comp,size}=compOf(k);return (R.movers[k].ways||[]).includes(e.kind)&&!e.blocked&&size[comp[e.a]]>=40;}));
  const byComp={};const inComp=(k,c)=>{const key=k+'|'+c;return byComp[key]||(byComp[key]=byWay(k).filter(i=>compOf(k).comp[N.edges[i].a]===c));};
  /* a place on its ways (in the big pieces, the longest most often: a mover starts where the most way is) */
  const pickNode=(k,within)=>{const list=within==null?byWay(k):inComp(k,compOf(k).comp[within]);if(!list.length)return -1;const e=N.edges[list[Math.floor(rnd()*list.length)]];return rnd()<.5?e.a:e.b;};
  /* a destination on a kind of way the mover likes (a column: a village lane half the time, billets) */
  const pickDest=(k,at)=>{const pf=R.movers[k].prefer;if(pf)for(const [wk,ch] of Object.entries(pf))if(rnd()<ch){const list=inComp(k,compOf(k).comp[at]).filter(i=>N.edges[i].kind===wk);if(list.length){const e=N.edges[list[Math.floor(rnd()*list.length)]];return rnd()<.5?e.a:e.b;}}return pickNode(k,at);};
  function plan(m){/* a new journey: somewhere 2 to 15 km off that it can reach */for(let t=0;t<6;t++){const to=pickDest(m.kind,m.at);if(to<0||to===m.at)continue;const d=Math.hypot(N.nodes[to].x-N.nodes[m.at].x,N.nodes[to].y-N.nodes[m.at].y);if(d<(m.kind==='column'||m.kind==='cart'?800:2000)&&t<5)continue;
      const r=N.route(m.at,to,m.kind,R.movers[m.kind].ways);if(r&&r.nodes.length>1){m.path=r.nodes;m.k=0;m.s=0;m.wait=0;return true;}}
    m.path=null;m.wait=20+rnd()*40;return false;}
  let id=0;for(const k of Object.keys(R.movers)){const M=R.movers[k];for(let i=0;i<M.n;i++){const at=pickNode(k);if(at<0)break;
      const m={id:k+':'+(id++),kind:k,at,x:N.nodes[at].x,y:N.nodes[at].y,heading:0,speed:M.speed*(.85+.3*rnd()),path:null,k:0,s:0,wait:rnd()*10,saved:0,trail:[],
        men:k==='column'?Math.round(M.men[0]+rnd()*(M.men[1]-M.men[0])):0,wagons:k==='train'?Math.round(M.wagons[0]+rnd()*(M.wagons[1]-M.wagons[0])):0};
      plan(m);
      /* spread along their first journey, so they are not all at the junctions at the start */
      if(m.path){const len=seg(m),go=rnd()*Math.min(len*8,3000);advance(m,go);}
      movers.push(m);}}
  function seg(m){const a=N.nodes[m.path[m.k]],b=N.nodes[m.path[m.k+1]];return Math.hypot(b.x-a.x,b.y-a.y)||.1;}
  function advance(m,d){let n=0;while(d>0&&m.path&&n++<400){const L=seg(m),left=L-m.s;if(d<left){m.s+=d;d=0;}else{d-=left;m.k++;m.s=0;m.at=m.path[m.k];if(m.k>=m.path.length-1){m.path=null;m.wait=m.kind==='train'?40:m.kind==='barge'?60:5+rnd()*25;break;}}}
    if(m.path){const a=N.nodes[m.path[m.k]],b=N.nodes[m.path[m.k+1]],L=seg(m),t=m.s/L,nx=a.x+(b.x-a.x)*t,ny=a.y+(b.y-a.y)*t;m.heading=Math.atan2(b.x-a.x,b.y-a.y)*180/Math.PI;m.x=nx;m.y=ny;}
    else{m.x=N.nodes[m.at].x;m.y=N.nodes[m.at].y;}
    /* the way behind it, for a column's men and a train's wagons */
    if(m.kind==='column'||m.kind==='train'){const t=m.trail,last=t[0];if(!last||Math.hypot(last[0]-m.x,last[1]-m.y)>2){t.unshift([m.x,m.y]);const keep=m.kind==='column'?Math.ceil(m.men/4*1.8/2)+4:Math.ceil((m.wagons+1)*8/2)+4;if(t.length>keep)t.length=keep;}}}
  function behind(m,d){/* the place d metres back along its trail */let acc=0,p=[m.x,m.y];for(const q of m.trail){const l=Math.hypot(q[0]-p[0],q[1]-p[1]);if(acc+l>=d){const t=(d-acc)/(l||1);return [p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,Math.atan2(p[0]-q[0],p[1]-q[1])*180/Math.PI];}acc+=l;p=q;}return [p[0],p[1],m.heading];}
  function column(m){const out=[],rows=Math.ceil(m.men/4);for(let r=0;r<rows;r++){const [x,y,h]=behind(m,r*1.8+1),a=h*Math.PI/180,rx=Math.cos(a),ry=-Math.sin(a);
      for(let f=0;f<4&&r*4+f<m.men;f++){const o=(f-1.5)*.8;out.push({x:x+rx*o,y:y+ry*o,heading:h,i:r*4+f});}}return out;}
  function train(m){const out=[{x:m.x,y:m.y,heading:m.heading,kind:'locomotive'}];for(let w=0;w<m.wagons;w++){const [x,y,h]=behind(m,9+w*7.6);out.push({x,y,heading:h,kind:'wagon'});}return out;}
  /* the guns: behind each side's reserve, every few hundred metres along the front, firing into no man's land */
  const guns=[];if(o.front&&o.front.points){const P=o.front.points,d=CK().lengths(P),A=R.artillery;for(let s=A.every/2;s<d[d.length-1];s+=A.every*(.6+.8*rnd())){const [x,y,ux,uy]=CK().pointAt(P,d,s);
      for(const si of [1,-1]){const b=A.behind[0]+(A.behind[1]-A.behind[0])*rnd();guns.push({x:x-uy*b*si,y:y+ux*b*si,side:si,s,next:rnd()*30});}}}
  /* the stations a train stops at, the level crossings road traffic waits at while a train is near */
  const STN=(o.stations||[]).map(s=>({id:s.id,x:s.x,y:s.y})),LX=(o.crossings||[]).filter(c=>c.kind==='level-crossing').map(c=>({id:c.id,x:c.x,y:c.y,closed:false}));
  const trains=()=>movers.filter(m=>m.kind==='train');
  let time=0;
  function step(dt,at){time+=dt;landed.length=0;const nr=R.near;
    /* the gates: shut while a train is within reach of the crossing */
    const gates=()=>{for(const g of LX){g.closed=trains().some(t=>Math.hypot(t.x-g.x,t.y-g.y)<R.level_crossing.train_near);}};gates();
    for(const m of movers){const near=!at||Math.hypot(m.x-at.x,m.y-at.y)<nr;m.saved+=dt;if(!near&&m.saved<R.far_step)continue;const t=m.saved;m.saved=0;
      if(!m.path){m.wait-=t;if(m.wait<=0)plan(m);continue;}
      if(m.dwell>0){m.dwell-=t;continue;}   /* at a station, or at the gates */
      if(m.kind==='train'){for(const st of STN)if(m.stopped!==st.id&&Math.hypot(m.x-st.x,m.y-st.y)<R.station.at){m.stopped=st.id;m.dwell=R.station.stop[0]+(R.station.stop[1]-R.station.stop[0])*rnd();m.atStation=st.id;break;}
        if(m.dwell>0)continue;m.atStation=null;}
      else if(MODE[m.kind]==='road'){let held=false;const a=m.heading*Math.PI/180;for(const g of LX){if(!g.closed)continue;const dx=g.x-m.x,dy=g.y-m.y,d=Math.hypot(dx,dy);
          if(d<R.level_crossing.wait_at&&d>3&&dx*Math.sin(a)+dy*Math.cos(a)>0){held=true;break;}}
        if(held){m.dwell=1;m.held=true;continue;}m.held=false;}
      let sp=m.speed;if(m.path&&m.k<m.path.length-1){/* slow at a ford */const ei=N.adj[m.path[m.k]].find(i=>{const e=N.edges[i];return (e.a===m.path[m.k]&&e.b===m.path[m.k+1])||(e.b===m.path[m.k]&&e.a===m.path[m.k+1]);});if(ei!=null){const e=N.edges[ei];m.on=e.kind;if(e.crossing&&N.isBroken(e.crossing)){m.path=null;m.wait=2;continue;}sp*=e.slow;}}
      advance(m,sp*t);if(m.stopped){const st=STN.find(q=>q.id===m.stopped);if(st&&Math.hypot(m.x-st.x,m.y-st.y)>200)m.stopped=null;}}
    /* the guns: each fires now and then; its shell lands some seconds later somewhere in no man's land */
    for(const g of guns){g.next-=dt;if(g.next>0)continue;g.next=(1/R.artillery.rate)*(.5+rnd())*guns.length/40;
      const [x,y,ux,uy]=CK().pointAt(o.front.points,CK().lengths(o.front.points),Math.max(0,g.s+(rnd()-.5)*700)),off=(rnd()-.5)*240;
      const fl=R.artillery.flight[0]+(R.artillery.flight[1]-R.artillery.flight[0])*rnd();shells.push({gun:{x:g.x,y:g.y},at:{x:x-uy*off,y:y+ux*off},fired:time,lands:time+fl});}
    for(let i=shells.length-1;i>=0;i--)if(shells[i].lands<=time){landed.push(shells[i]);shells.splice(i,1);}
    gates();return landed;}
  return {movers,guns,shells,landed,step,column,train,gates:LX,stations:STN,get time(){return time;},rules:R};}

const api={network,traffic,RULES,TAKES,MODE};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRoutes=api;
})(typeof window!=='undefined'?window:globalThis);
