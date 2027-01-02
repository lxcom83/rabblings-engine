/* Rabblings engine: MechWarrior 2, standing on the ground and bumping into things. Our own code.
   What an object is to a mech and to a shot goes by its kind (game):
     0  a box round it, square to the compass; its top can be stood on      1  the same box, but no floor
     2, 7  its faces, met only from their front                             5  land: its faces, and what is walked on
     6  a ball round the middle of its box, to its farthest corner           any other  nothing at all: walked and shot through
   The flat plain lies at height 0. Everything is kept in squares so that a look-up touches only what is near. */
(function(root){
'use strict';
const F=root.MW2||(typeof require==='function'?require('./mw2.js'):null),W=root.MWWORLD||(typeof require==='function'?require('./mwworld.js'):null);
function create(prj,world,o){o=o||{};const CELL=o.cell||4000,BAND=1000,land=new Map(),faces=new Map(),tops=new Map(),blocks=new Map(),boxes=[],balls=[];const key=(a,b)=>a*65537+b,cache=new Map();
  const model=id=>{if(!cache.has(id)){let m=null;const b=prj.get('POLY',id);try{m=b&&F.readModel(b);}catch(e){}cache.set(id,m);}return cache.get(id);};
  const fine=m=>{const near=Math.min(...m.blocks.map(b=>b.near>1?b.near:0));return m.blocks.filter(b=>(b.near>1?b.near:0)===near);};
  const put=(map,x0,z0,x1,z1,v)=>{const a=Math.floor(x0/CELL),b=Math.floor(x1/CELL),c=Math.floor(z0/CELL),d=Math.floor(z1/CELL);if((b-a+1)*(d-c+1)>40000)return;for(let i=a;i<=b;i++)for(let j=c;j<=d;j++){const k=key(i,j);if(!map.has(k))map.set(k,[]);map.get(k).push(v);}};
  /* parts that move are kept apart: they are looked at one by one, and shift() brings them up to date */
  const moving=new Set(o.moving||[]);for(const t of world.targets)if(moving.has(t.nodes[0])&&t.nodes[1])moving.add(t.nodes[1]);const loose=[],moves=n=>{for(let x=n;x;x=x.parent)if(moving.has(x))return true;return false;};
  /* a face knows its corners, the way its front looks, and the thing it belongs to (none for the land) */
  const face=(a,c,d,box)=>{const u=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],v=[d[0]-a[0],d[1]-a[1],d[2]-a[2]],n=[u[2]*v[1]-u[1]*v[2],u[0]*v[2]-u[2]*v[0],u[1]*v[0]-u[0]*v[1]],L=Math.hypot(...n);
    return L<1?null:{a,c,d,box,n:[n[0]/L,n[1]/L,n[2]/L],det:u[0]*v[2]-v[0]*u[2],x0:Math.min(a[0],c[0],d[0]),x1:Math.max(a[0],c[0],d[0]),z0:Math.min(a[2],c[2],d[2]),z1:Math.max(a[2],c[2],d[2])};};
  const none=[];let edge=[Infinity,Infinity,-Infinity,-Infinity];
  const owner=new Map();world.targets.forEach((t,i)=>{for(const n of t.nodes)if(n)owner.set(n,i);});
  const ruins=new Set(world.targets.map(t=>t.nodes[1]).filter(Boolean));
  for(const n of world.nodes){if(n.rep>0||n.poly<0||W.hidden(n)||(n.draw&0xf0)===0x10||world.blasts.has(n.id)&&world.blasts.get(n.id).node===n)continue;const m=model(n.poly);if(!m)continue;/* land marked as scenery alone bears nobody (game) */if(n.kind===5&&n.draw===0xc0)continue;const M=W.world(n,n.kind===5),solid=n.kind===0||n.kind===1?'box':n.kind===2||n.kind===7?'faces':n.kind===5?'land':n.kind===6?'ball':'';
    let lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];const points=[],tris=[],loosely=solid!=='land'&&moves(n);
    for(const b of fine(m)){if(b.faces.every(f=>f.ix.length<3))continue;const at=points.length;for(let i=0;i<b.pos.length;i+=3){const q=[b.pos[i],b.pos[i+1],b.pos[i+2]],p=W.apply(M,q);points.push(loosely?q:p);for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],p[k]);hi[k]=Math.max(hi[k],p[k]);}}
      if(solid==='land'||solid==='faces')for(const f of b.faces)for(let k=1;k+1<f.ix.length;k++)tris.push([f.ix[0]+at,f.ix[k]+at,f.ix[k+1]+at]);}
    if(!(lo[0]<=hi[0]))continue;
    if(solid==='land'){edge=[Math.min(edge[0],lo[0]),Math.min(edge[1],lo[2]),Math.max(edge[2],hi[0]),Math.max(edge[3],hi[2])];for(const t of tris){const f=face(points[t[0]],points[t[1]],points[t[2]],null);if(f)put(land,f.x0,f.z0,f.x1,f.z1,f);}continue;}
    const box={lo,hi,node:n,solid,target:owner.has(n)?owner.get(n):-1,ruin:ruins.has(n),on:!ruins.has(n)};boxes.push(box);if(loosely)box.points=points;
    if(solid==='ball'){const N=fine(m).flatMap(b=>b.faces.every(f=>f.ix.length<3)?[]:[...b.pos]),own=[0,1,2].map(k=>{let l=Infinity,h=-Infinity;for(let i=k;i<N.length;i+=3){l=Math.min(l,N[i]);h=Math.max(h,N[i]);}return (l+h)/2;}),c=W.apply(M,own);box.ball={own,at:c,r:Math.max(...points.map(p=>{const q=loosely?W.apply(M,p):p;return Math.hypot(q[0]-c[0],q[1]-c[1],q[2]-c[2]);}))};balls.push(box);continue;}
    if(!solid)continue;
    if(loosely){box.tris=tris;loose.push(box);continue;}
    if(solid==='box'){put(blocks,lo[0],lo[2],hi[0],hi[2],box);if(n.kind===0)put(tops,lo[0],lo[2],hi[0],hi[2],box);}
    else for(const t of tris){const f=face(points[t[0]],points[t[1]],points[t[2]],box);if(f)put(faces,f.x0,f.z0,f.x1,f.z1,f);}}
  const FLAT=[0,1,0];
  const over=(f,x,z)=>{if(x<f.x0||x>f.x1||z<f.z0||z>f.z1||Math.abs(f.det)<1)return null;const a=f.a,c=f.c,d=f.d,u=((x-a[0])*(d[2]-a[2])-(d[0]-a[0])*(z-a[2]))/f.det,v=((c[0]-a[0])*(z-a[2])-(x-a[0])*(c[2]-a[2]))/f.det;return u<-1e-6||v<-1e-6||u+v>1+1e-6?null:a[1]+u*(c[1]-a[1])+v*(d[1]-a[1]);};
  const each=(x,z,see)=>{const at=key(Math.floor(x/CELL),Math.floor(z/CELL));for(const f of land.get(at)||none)if(f.n[1]>0){const y=over(f,x,z);if(y!=null)see(y,f.n);}};
  const roofs=(x,z,see)=>{for(const l of [tops.get(key(Math.floor(x/CELL),Math.floor(z/CELL)))||none,loose])for(const b of l)if(b.on&&b.node.kind===0&&x>=b.lo[0]&&x<=b.hi[0]&&z>=b.lo[2]&&z<=b.hi[2])see(b.hi[1],FLAT);};
  /* what a body whose middle is at height y stands over (game): the highest floor within ten metres above or below that middle, else
     the highest one further down, else the plain. Gives its height and the way it faces */
  function under(x,z,y){let h=null,n=FLAT,low=null,m=FLAT;const see=(f,q)=>{if(Math.abs(f-y)<BAND){if(h==null||f>h){h=f;n=q;}}else if(f<y&&(low==null||f>low)){low=f;m=q;}};each(x,z,see);roofs(x,z,see);return h!=null?{h,n}:low!=null?{h:low,n:m}:{h:0,n:FLAT};}
  /* the highest ground at a spot that is not above `top`; with no `top` the land alone counts, not the roofs of buildings */
  function height(x,z,top){let h=null;const see=f=>{if((h==null||f>h)&&(top==null||f<=top))h=f;};each(x,z,see);if(top!=null)roofs(x,z,see);return h==null?0:h;}
  function shift(){for(const box of boxes){if(!box.points||!moves(box.node))continue;const M=W.world(box.node);if(box.at&&M.every((v,i)=>v===box.at[i]))continue;box.at=M;const P=box.points.map(p=>W.apply(M,p));for(let k=0;k<3;k++){box.lo[k]=Infinity;box.hi[k]=-Infinity;for(const p of P){if(p[k]<box.lo[k])box.lo[k]=p[k];if(p[k]>box.hi[k])box.hi[k]=p[k];}}
    if(box.ball)box.ball.at=W.apply(M,box.ball.own);else if(box.solid==='faces')box.faces=box.tris.map(([a,b,c])=>face(P[a],P[b],P[c],box)).filter(Boolean);}}
  /* where the line from a, going d, meets the front of a face (0 to 1), or 2 */
  function meet(f,a,d){const n=f.n,s=d[0]*n[0]+d[1]*n[1]+d[2]*n[2];if(s>-1e-9)return 2;const k=((f.a[0]-a[0])*n[0]+(f.a[1]-a[1])*n[1]+(f.a[2]-a[2])*n[2])/s;if(!(k>0&&k<=1))return 2;const p=[a[0]+d[0]*k-f.a[0],a[1]+d[1]*k-f.a[1],a[2]+d[2]*k-f.a[2]],i=Math.abs(n[0])>Math.abs(n[1])&&Math.abs(n[0])>Math.abs(n[2])?1:0,j=Math.abs(n[2])>=Math.abs(n[1])&&i===0?1:2;
    const e=[f.c[i]-f.a[i],f.c[j]-f.a[j]],g=[f.d[i]-f.a[i],f.d[j]-f.a[j]],D=e[0]*g[1]-e[1]*g[0];if(!D)return 2;const u=(p[i]*g[1]-p[j]*g[0])/D,v=(e[0]*p[j]-e[1]*p[i])/D;return u<-1e-7||v<-1e-7||u+v>1+1e-7?2:k;}
  /* the first thing on the way from a to b: {t (0 to 1), n (the way its face looks), box or null for the land}. A walker passes over the
     balls, which hold him off by themselves (push); a shot bursts on them. One that starts within a box or a ball goes out of it
     freely (ours: turrets stand in their mounts). The bare plain is no object here: shots that end below it are caught by the simulation (game) */
  function line(a,b,walker){let best=null;const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],L=Math.hypot(d[0],d[2]),n=Math.max(1,Math.ceil(L/(CELL*.5))),done=new Set(),seen=new Set();
    const flat=k=>{if(!k.on||seen.has(k))return;seen.add(k);let t0=0,t1=1,c0=-1;for(let c=0;c<3;c++){if(Math.abs(d[c])<1e-6){if(a[c]<k.lo[c]||a[c]>k.hi[c])return;continue;}let p=(k.lo[c]-a[c])/d[c],q=(k.hi[c]-a[c])/d[c];if(p>q)[p,q]=[q,p];if(p>t0){t0=p;c0=c;}t1=Math.min(t1,q);}if(c0>=0&&t0<=t1&&(!best||t0<best.t)){const m=[0,0,0];m[c0]=-Math.sign(d[c0]);best={t:t0,n:m,box:k};}};
    const near=k=>{for(let c=0;c<3;c++)if(Math.max(a[c],b[c])<k.lo[c]-1||Math.min(a[c],b[c])>k.hi[c]+1)return false;return true;};
    const side=f=>{if(f.box&&!f.box.on)return;const w=meet(f,a,d);if(w<=1&&(!best||w<best.t))best={t:w,n:f.n,box:f.box};};
    for(let i=0;i<=n;i++){const t=i/n;if(best&&t-1/n>best.t)break;const k=key(Math.floor((a[0]+d[0]*t)/CELL),Math.floor((a[2]+d[2]*t)/CELL));if(done.has(k))continue;done.add(k);for(const f of land.get(k)||none)side(f);for(const f of faces.get(k)||none)side(f);for(const q of blocks.get(k)||none)flat(q);}
    for(const k of loose)if(k.on){if(k.solid==='box')flat(k);else if(near(k))for(const f of k.faces||none)side(f);}
    if(!walker){const D=Math.hypot(...d);if(D)for(const k of balls)if(k.on){const c=k.ball.at,e=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],s=(e[0]*d[0]+e[1]*d[1]+e[2]*d[2])/D,q=e[0]*e[0]+e[1]*e[1]+e[2]*e[2]-k.ball.r*k.ball.r,w=s*s-q;if(q<=0||s<0||w<0)continue;const h=(s-Math.sqrt(w))/D;if(h<=1&&(!best||h<best.t))best={t:h,n:e.map(v=>-v/k.ball.r),box:k};}}
    return best;}
  const ray=(a,b)=>line(a,b,false);
  const span=(x,y,z)=>{x=Math.abs(x);y=Math.abs(y);z=Math.abs(z);const m=Math.max(x,y,z);return m+(x+y+z-m)/4;};
  /* a ball that a body of radius r at p has come into, or null */
  const push=(p,r)=>balls.find(b=>b.on&&span(p[0]-b.ball.at[0],p[1]-b.ball.at[1],p[2]-b.ball.at[2])<b.ball.r+r)||null;
  shift();
  return {shift,height,under,line,ray,push,boxes,edge,model,fine,/* what hangs on a destroyed thing goes with it: the energy dome over Gold's palace falls with its shield generator */
    ruin(i){const whole=world.targets[i].nodes[0];for(const b of boxes)if(b.target===i)b.on=b.ruin;else for(let n=b.node.parent;n;n=n.parent)if(n===whole)b.on=false;}};}
const api={create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.MWGROUND=api;
})(typeof window!=='undefined'?window:globalThis);
