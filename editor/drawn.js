/* Drawn rooms for the map editor: rooms of any shape, made corner by corner, beside the square grid.
   No screen and no Three.js here, so it can be tested in node (tests/editor_drawn.js).

   A map may carry   m.drawn = { points:[[x,y]...], rooms:[{id, pts:[point numbers], holes:[[point numbers]...],
                                 floor, ceiling, surface, name?, light?}], walls:{'a-b':'wall'|'open'|'door'|'rail'} }
   Points are in squares, the same as the grid (x east, y south in memory), kept to 1/256 of a square.
   Heights are in steps and are whole-map heights (not counted from a storey).
   Two rooms that use the same two points one after the other share that side. A shared side is open unless walls says
   otherwise; a side with no room beyond it is a wall. A room standing inside another is a hole in the outer one.
   A room may also say how a game treats it: light (0 to 255), sky, wall and roof (picture names), glow (flicker, pulse,
   strobe or blink), secret, and moves: 'door' (shut until opened; key names the ward-stone it needs, held means only a
   trigger opens it), 'lift' (rides between its floor and low, in steps), 'crusher' (its ceiling comes down and goes back).
   m.drawn.triggers = [{id, when:'enter'|'use'|'take'|'clear', room?, thing?, group?, again?, does:[{act, rooms?, to?,
   group?, text?, after?}]}] are the things that happen: see TRIGGER below. m.drawn.mood = {fog, far, storm} sets the air.
   A room's outline is kept turning one way (area above zero) and its holes the other way, so the room's own floor is
   always on the same hand of every side.

     RabDrawn.addRoom(m, [[x,y]...], props)  -> {room} or {error:'words'}
     RabDrawn.split(m, [[x,y]...])           -> {room} or {error}       a line across one room makes two
     RabDrawn.movePoint / insertPoint / removePoint / deleteRoom / setWall / shape
     RabDrawn.faces(m)                       -> flat faces, like RabShape.faces, with .room and .surf
     RabDrawn.walker(m)                      -> {locate(x,y), move(pos,dx,dy,h), floor(r), ceil(r)} for test play
     RabDrawn.check(m, start)                -> problems in words
     RabDrawn.write(m) / read(m, saved)      -> the part of a map file that holds them */
(function(root){
'use strict';
const Q=256,snap=v=>Math.round(v*Q)/Q,EPS=1e-9;
const key=(a,b)=>a<b?a+'-'+b:b+'-'+a;
const KINDS=['wall','open','door','rail'],RAIL=1;      // a railing is a low wall, a metre high: seen over, never crossed
const fresh=()=>({points:[],rooms:[],walls:{}});
const of=m=>m.drawn||(m.drawn=fresh());
const has=m=>!!(m&&m.drawn&&m.drawn.rooms&&m.drawn.rooms.length);
const clone=o=>JSON.parse(JSON.stringify(o));
const newId=()=>'room'+Math.random().toString(36).slice(2,7);

// ---------- plain geometry ----------
const area=p=>{let a=0;for(let i=0,j=p.length-1;i<p.length;j=i++)a+=p[j][0]*p[i][1]-p[i][0]*p[j][1];return a/2;};
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const same=(a,b)=>Math.abs(a[0]-b[0])<EPS&&Math.abs(a[1]-b[1])<EPS;
const inPoly=(p,x,y)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;};
// is c on the line from a to b, strictly between the two ends?
const between=(a,b,c)=>Math.abs(cross(a,b,c))<EPS&&(c[0]-a[0])*(c[0]-b[0])+(c[1]-a[1])*(c[1]-b[1])<-EPS;
// do the two lines cross somewhere that is not a shared end? Lines lying along each other count when they overlap.
function crosses(a,b,c,d){const d1=cross(c,d,a),d2=cross(c,d,b),d3=cross(a,b,c),d4=cross(a,b,d);
  if(((d1>EPS&&d2<-EPS)||(d1<-EPS&&d2>EPS))&&((d3>EPS&&d4<-EPS)||(d3<-EPS&&d4>EPS)))return true;
  if(between(a,b,c)||between(a,b,d)||between(c,d,a)||between(c,d,b))return true;
  return (same(a,c)&&same(b,d))||(same(a,d)&&same(b,c));}
const nearSeg=(a,b,x,y)=>{const dx=b[0]-a[0],dy=b[1]-a[1],L=dx*dx+dy*dy,t=L?Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/L)):0,px=a[0]+dx*t,py=a[1]+dy*t;return {t,x:px,y:py,d:Math.hypot(x-px,y-py)};};

// ---------- triangles: holes are joined to the outline by a cut, then ears are clipped ----------
function triangles(outer,holes){let P=outer.slice();if(area(P)<0)P.reverse();
  const rest=(holes||[]).map(h=>{h=h.slice();if(area(h)>0)h.reverse();return h;}).sort((a,b)=>Math.max(...b.map(p=>p[0]))-Math.max(...a.map(p=>p[0])));
  for(let hi=0;hi<rest.length;hi++){const h=rest[hi];let mi=0;for(let i=1;i<h.length;i++)if(h[i][0]>h[mi][0])mi=i;const M=h[mi];
    const blocked=(A,B)=>{const hit=(L)=>{for(let i=0,j=L.length-1;i<L.length;j=i++){const c=L[j],d=L[i];if(same(c,A)||same(d,A)||same(c,B)||same(d,B))continue;const d1=cross(c,d,A),d2=cross(c,d,B),d3=cross(A,B,c),d4=cross(A,B,d);if(d1*d2<0&&d3*d4<0)return true;if(between(A,B,c)||between(A,B,d))return true;}return false;};
      if(hit(P))return true;for(let k=hi;k<rest.length;k++)if(hit(rest[k]))return true;return false;};
    let best=-1,bd=Infinity;for(let k=0;k<P.length;k++){const p=P[k],d=(p[0]-M[0])**2+(p[1]-M[1])**2;if(d>=bd||d<EPS)continue;
      const a=P[(k+P.length-1)%P.length],b=P[(k+1)%P.length],turn=cross(a,p,b),inCone=turn>=0?cross(a,p,M)>=-EPS&&cross(p,b,M)>=-EPS:!(cross(a,p,M)<-EPS&&cross(p,b,M)<-EPS);
      if(inCone&&!blocked(M,p)){best=k;bd=d;}}
    if(best<0)continue;                                             // a hole that cannot be reached is left as floor
    const turn=h.slice(mi).concat(h.slice(0,mi));P=P.slice(0,best+1).concat(turn,[M],P.slice(best));}
  const out=[],idx=P.map((_,i)=>i);let guard=P.length*P.length+8;
  while(idx.length>3&&guard-->0){let cut=-1;
    for(let k=0;k<idx.length;k++){const a=P[idx[(k+idx.length-1)%idx.length]],b=P[idx[k]],c=P[idx[(k+1)%idx.length]];if(cross(a,b,c)<=EPS)continue;let ear=true;
      for(const q of idx){const p=P[q];if(same(p,a)||same(p,b)||same(p,c))continue;if(cross(a,b,p)>=-EPS&&cross(b,c,p)>=-EPS&&cross(c,a,p)>=-EPS){ear=false;break;}}
      if(ear){cut=k;break;}}
    if(cut<0){cut=0;for(let k=0;k<idx.length;k++){const a=P[idx[(k+idx.length-1)%idx.length]],b=P[idx[k]],c=P[idx[(k+1)%idx.length]];if(Math.abs(cross(a,b,c))<=EPS){cut=k;break;}}
      const a=P[idx[(cut+idx.length-1)%idx.length]],b=P[idx[cut]],c=P[idx[(cut+1)%idx.length]];if(Math.abs(cross(a,b,c))>EPS)out.push([a,b,c]);idx.splice(cut,1);continue;}
    out.push([P[idx[(cut+idx.length-1)%idx.length]],P[idx[cut]],P[idx[(cut+1)%idx.length]]]);idx.splice(cut,1);}
  if(idx.length===3&&Math.abs(cross(P[idx[0]],P[idx[1]],P[idx[2]]))>EPS)out.push([P[idx[0]],P[idx[1]],P[idx[2]]]);
  return out;}

// an outline that never meets or crosses itself
function simple(p){const n=p.length;if(new Set(p.map(c=>c[0]+','+c[1])).size!==n)return false;
  for(let i=0;i<n;i++){const a=p[i],b=p[(i+1)%n];for(let j=i+1;j<n;j++){const c=p[j],d=p[(j+1)%n];
    if(j===i+1||(i===0&&j===n-1)){const s=j===i+1?b:a,u=j===i+1?a:b,v=j===i+1?d:c;if(Math.abs(cross(s,u,v))<EPS&&(u[0]-s[0])*(v[0]-s[0])+(u[1]-s[1])*(v[1]-s[1])>0)return false;continue;}
    if(crosses(a,b,c,d))return false;}}return true;}

// ---------- looking things up ----------
const xy=(D,l)=>l.map(i=>D.points[i]);
const loopsOf=r=>[r.pts,...(r.holes||[])];
const inRoom=(D,r,x,y)=>{let c=false;for(const l of loopsOf(r))if(inPoly(xy(D,l),x,y))c=!c;return c;};
function locate(D,x,y,hint){if(hint!=null&&D.rooms[hint]&&inRoom(D,D.rooms[hint],x,y))return hint;for(let i=0;i<D.rooms.length;i++)if(inRoom(D,D.rooms[i],x,y))return i;return -1;}
// every side of every room, once for each room that has it: {a,b,room}; and who is across each
function sides(D){const list=[],by=new Map();D.rooms.forEach((r,room)=>{for(const l of loopsOf(r))for(let i=0;i<l.length;i++){const a=l[i],b=l[(i+1)%l.length];list.push({a,b,room});by.set(a+'>'+b,room);}});
  const across=(a,b)=>by.has(b+'>'+a)?by.get(b+'>'+a):-1;return {list,across,kind:(a,b)=>D.walls[key(a,b)]||(across(a,b)>=0?'open':'wall')};}
const pointAt=(D,x,y,tol=1e-6)=>{let best=-1,bd=tol;D.points.forEach((p,i)=>{const d=Math.hypot(p[0]-x,p[1]-y);if(d<=bd){bd=d;best=i;}});return best;};
function sideAt(D,x,y,tol){let best=null;for(const s of sides(D).list){const n=nearSeg(D.points[s.a],D.points[s.b],x,y);if(n.d<=tol&&(!best||n.d<best.d))best={...s,...n};}return best;}
const addPoint=(D,x,y)=>{x=snap(x);y=snap(y);const i=pointAt(D,x,y);if(i>=0)return i;D.points.push([x,y]);return D.points.length-1;};
// a point inside a room, well away from its sides: the middle of its biggest triangle
function middle(D,r){const t=triangles(xy(D,r.pts),(r.holes||[]).map(h=>xy(D,h)));let best=null,ba=0;for(const q of t){const a=Math.abs(cross(q[0],q[1],q[2]));if(a>ba){ba=a;best=q;}}return best?[(best[0][0]+best[1][0]+best[2][0])/3,(best[0][1]+best[1][1]+best[2][1])/3]:D.points[r.pts[0]];}

// ---------- is the whole thing still sound? ----------
// Every outline turns the right way and no two sides cross. `touched` (point numbers) keeps the work to what moved.
function sound(D,touched){const S=sides(D).list,seen=new Set(),E=[];for(const s of S){const k=key(s.a,s.b);if(!seen.has(k)){seen.add(k);E.push(s);}}
  for(const r of D.rooms){if(r.pts.length<3||new Set(r.pts).size!==r.pts.length)return false;if(area(xy(D,r.pts))<=EPS)return false;for(const h of r.holes||[]){if(h.length<3||area(xy(D,h))>=-EPS)return false;}}
  const used=new Map();for(const s of E)for(const i of [s.a,s.b]){const p=D.points[i],k=p[0]+','+p[1];if(used.has(k)&&used.get(k)!==i)return false;used.set(k,i);}
  const T=touched?new Set(touched):null;
  for(let i=0;i<E.length;i++){const e=E[i];if(T&&!T.has(e.a)&&!T.has(e.b))continue;const a=D.points[e.a],b=D.points[e.b];
    for(let j=0;j<E.length;j++){if(j===i||(!T&&j<i))continue;const f=E[j];if(crosses(a,b,D.points[f.a],D.points[f.b]))return false;}
    for(const k of used.values())if(k!==e.a&&k!==e.b&&between(a,b,D.points[k]))return false;}
  return true;}
// try a change; if it leaves the map unsound, put everything back and say no
function attempt(m,f,touched){const D=of(m),before=clone(D);const r=f(D);if(r===false||!sound(D,typeof touched==='function'?touched(D):touched)){m.drawn=before;return false;}return r===undefined?true:r;}
function tidy(D){const used=new Set();for(const r of D.rooms)for(const l of loopsOf(r))for(const i of l)used.add(i);const map=new Map();const pts=[];D.points.forEach((p,i)=>{if(used.has(i)){map.set(i,pts.length);pts.push(p);}});
  D.points=pts;for(const r of D.rooms){r.pts=r.pts.map(i=>map.get(i));if(r.holes){r.holes=r.holes.map(h=>h.map(i=>map.get(i)));if(!r.holes.length)delete r.holes;}}
  const live=new Set(sides(D).list.map(s=>key(s.a,s.b))),w={};for(const k in D.walls){const [a,b]=k.split('-').map(Number);if(!map.has(a)||!map.has(b))continue;const n=key(map.get(a),map.get(b));if(live.has(n))w[n]=D.walls[k];}D.walls=w;}

// ---------- changing ----------
function insertPoint(D,a,b,x,y){const n=addPoint(D,x,y);if(n===a||n===b)return n;
  for(const r of D.rooms)for(const l of loopsOf(r))for(let i=0;i<l.length;i++){const p=l[i],q=l[(i+1)%l.length];if((p===a&&q===b)||(p===b&&q===a)){l.splice(i+1,0,n);break;}}
  const k=key(a,b);if(D.walls[k]){D.walls[key(a,n)]=D.walls[k];D.walls[key(n,b)]=D.walls[k];delete D.walls[k];}return n;}
const clean=list=>{const p=[];for(const c of list||[]){const q=[snap(+c[0]),snap(+c[1])];if(!Number.isFinite(q[0])||!Number.isFinite(q[1]))continue;if(!p.length||!same(p[p.length-1],q))p.push(q);}return p;};
// corners of ours that sit on someone else's side are added to that side, and theirs on ours to ours
function weld(D,p,closed){for(const c of p){if(pointAt(D,c[0],c[1])>=0)continue;const s=sideAt(D,c[0],c[1],1e-7);if(s&&s.t>EPS&&s.t<1-EPS)insertPoint(D,s.a,s.b,c[0],c[1]);}
  const used=new Set();for(const r of D.rooms)for(const l of loopsOf(r))for(const i of l)used.add(i);
  const out=[];for(let i=0;i<p.length;i++){out.push(p[i]);if(!closed&&i===p.length-1)break;const a=p[i],b=p[(i+1)%p.length],on=[];for(const k of used)if(between(a,b,D.points[k]))on.push(D.points[k]);
    on.sort((u,v)=>Math.hypot(u[0]-a[0],u[1]-a[1])-Math.hypot(v[0]-a[0],v[1]-a[1]));for(const q of on)out.push(q.slice());}
  return out;}
const WORDS={few:'A room needs at least three corners.',flat:'Those corners make a line, not a room.',self:'The outline crosses itself.',cut:'A new room cannot cut across a wall. Draw it clear of the walls, or use Split to cut a room in two.',
  touch:'A room drawn inside another has to stand clear of its walls. To cut a room in two, use Split.',wrap:'A room cannot be drawn round one that touches its outline.',ends:'A split starts on one side of a room and ends on another side of the same room.',through:'A split has to stay inside the one room.'};
function addRoom(m,list,props={}){let p=clean(list);if(p.length>1&&same(p[0],p[p.length-1]))p.pop();if(p.length<3)return {error:WORDS.few};if(p.every(c=>Math.abs(cross(p[0],p[1],c))<EPS))return {error:WORDS.flat};if(!simple(p))return {error:WORDS.self};if(Math.abs(area(p))<=1/(Q*Q))return {error:WORDS.flat};
  const before=clone(of(m)),fail=w=>{m.drawn=before;return {error:w};},D=of(m);
  p=weld(D,p,true);if(area(p)<0)p.reverse();
  if(!simple(p))return fail(WORDS.self);
  const S=sides(D);for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];for(const s of S.list){const c=D.points[s.a],d=D.points[s.b];if((same(a,c)&&same(b,d))||(same(a,d)&&same(b,c)))continue;const d1=cross(c,d,a),d2=cross(c,d,b),d3=cross(a,b,c),d4=cross(a,b,d);if(((d1>EPS&&d2<-EPS)||(d1<-EPS&&d2>EPS))&&((d3>EPS&&d4<-EPS)||(d3<-EPS&&d4>EPS)))return fail(WORDS.cut);if(between(a,b,c)||between(a,b,d)||between(c,d,a)||between(c,d,b))return fail(WORDS.cut);}}
  const t=triangles(p,[]);if(!t.length)return fail(WORDS.flat);const mid=[(t[0][0][0]+t[0][1][0]+t[0][2][0])/3,(t[0][0][1]+t[0][1][1]+t[0][2][1])/3],C=locate(D,mid[0],mid[1]);
  const pts=p.map(c=>addPoint(D,c[0],c[1])),room={id:newId(),pts,floor:0,ceiling:10,surface:1,...props};
  if(C>=0){const outer=D.rooms[C],mine=new Set(pts);for(const l of loopsOf(outer))if(l.some(i=>mine.has(i)))return fail(WORDS.touch);
    const keep=[],take=[];for(const h of outer.holes||[])(inPoly(p,...D.points[h[0]])?take:keep).push(h);outer.holes=keep.concat([pts.slice().reverse()]);if(take.length)room.holes=take;room.floor=props.floor??outer.floor;room.ceiling=props.ceiling??outer.ceiling;room.surface=props.surface??outer.surface;}
  else{const mine=new Set(pts),holes=[];D.rooms.forEach(r=>{const [mx,my]=middle(D,r);if(!inPoly(p,mx,my))return;if(r.pts.some(i=>mine.has(i)))holes.push(null);else holes.push(r.pts.slice().reverse());});
    if(holes.includes(null))return fail(WORDS.wrap);const top=holes.filter(h=>!holes.some(o=>o!==h&&inPoly(xy(D,o),...D.points[h[0]])));if(top.length)room.holes=top;}
  D.rooms.push(room);if(!sound(D,pts)){return fail(WORDS.cut);}return {room:D.rooms.length-1};}
function split(m,list){const p0=clean(list);if(p0.length<2)return {error:WORDS.ends};const before=clone(of(m)),fail=w=>{m.drawn=before;return {error:w};},D=of(m);
  const p=weld(D,p0,false),A=p[0],B=p[p.length-1],ia=pointAt(D,A[0],A[1]),ib=pointAt(D,B[0],B[1]);if(ia<0||ib<0||ia===ib)return fail(WORDS.ends);
  const R=D.rooms.findIndex(r=>r.pts.includes(ia)&&r.pts.includes(ib)&&(p.length>2?inRoom(D,r,(p[0][0]+p[1][0])/2,(p[0][1]+p[1][1])/2):inRoom(D,r,(A[0]+B[0])/2,(A[1]+B[1])/2)));if(R<0)return fail(WORDS.ends);
  const r=D.rooms[R],inner=p.slice(1,-1);for(const c of inner)if(pointAt(D,c[0],c[1])>=0||!inRoom(D,r,c[0],c[1]))return fail(WORDS.through);
  const mid=inner.map(c=>addPoint(D,c[0],c[1])),i=r.pts.indexOf(ia),j=r.pts.indexOf(ib),n=r.pts.length,walk=(from,to)=>{const l=[];for(let k=from;;k=(k+1)%n){l.push(r.pts[k]);if(k===to)break;}return l;};
  const one=walk(i,j).concat(mid.slice().reverse()),two=walk(j,i).concat(mid);if(one.length<3||two.length<3)return fail(WORDS.ends);
  if(area(xy(D,one))<=EPS||area(xy(D,two))<=EPS)return fail(WORDS.through);
  const holes=r.holes||[],h1=[],h2=[];for(const h of holes)(inPoly(xy(D,one),...D.points[h[0]])?h1:h2).push(h);
  const other={...clone(r),id:newId(),pts:two};delete other.holes;if(h2.length)other.holes=h2;r.pts=one;if(h1.length)r.holes=h1;else delete r.holes;D.rooms.push(other);
  if(!sound(D,one.concat(two)))return fail(WORDS.through);
  /* what happened in the one room now happens in both halves: steps work both, and walking into either sets off the same */
  for(const t of (D.triggers||[]).slice()){for(const d of t.does||[])if(d.rooms&&d.rooms.includes(r.id))d.rooms.push(other.id);if(t.when==='enter'&&t.room===r.id)D.triggers.push({...clone(t),id:newId(),room:other.id});}
  return {room:D.rooms.length-1,from:R};}
const movePoint=(m,i,x,y)=>attempt(m,D=>{if(!D.points[i])return false;D.points[i]=[snap(x),snap(y)];},[i]);
const moveRoom=(m,r,dx,dy)=>attempt(m,D=>{const R=D.rooms[r];if(!R)return false;const set=new Set(R.pts);for(const h of R.holes||[])for(const i of h)set.add(i);for(const i of set)D.points[i]=[snap(D.points[i][0]+dx),snap(D.points[i][1]+dy)];});
const addCorner=(m,a,b,x,y)=>{const D=of(m),n=nearSeg(D.points[a],D.points[b],x,y);if(n.t<.02||n.t>.98)return -1;let got=-1;return attempt(m,d=>{got=insertPoint(d,a,b,n.x,n.y);})?got:-1;};
const removePoint=(m,i)=>attempt(m,D=>{for(const r of D.rooms)for(const l of loopsOf(r)){const k=l.indexOf(i);if(k<0)continue;if(l.length<=3)return false;l.splice(k,1);}tidy(D);});
function deleteRoom(m,r){const D=of(m),X=D.rooms[r];if(!X)return false;const mine=X.pts.slice().sort((a,b)=>a-b).join(',');
  for(const o of D.rooms){if(o===X||!o.holes)continue;const k=o.holes.findIndex(h=>h.slice().sort((a,b)=>a-b).join(',')===mine);if(k>=0){o.holes.splice(k,1);for(const h of X.holes||[])o.holes.push(h);if(!o.holes.length)delete o.holes;break;}}
  D.rooms.splice(r,1);tidy(D);return true;}
// A side between two rooms is open unless told otherwise. A side with nothing drawn beyond it is a wall; opened, it
// lets onto the square grid beside it.
function setWall(m,a,b,kind){const D=of(m),k=key(a,b),n=sides(D).list.filter(s=>key(s.a,s.b)===k).length;if(!n||!KINDS.includes(kind))return false;
  if(kind===(n>1?'open':'wall'))delete D.walls[k];else D.walls[k]=kind;return true;}
// the sides of grid squares that a drawn room opens onto: f(x,y,d) is true where the grid should leave its wall out
function gaps(m){const set=new Set();if(has(m)){const D=m.drawn,S=sides(D);for(const s of S.list){if(S.across(s.a,s.b)>=0||S.kind(s.a,s.b)==='wall'||S.kind(s.a,s.b)==='rail')continue;const A=D.points[s.a],B=D.points[s.b];
      if(A[1]===B[1]&&Number.isInteger(A[1])){const Y=A[1];for(let x=Math.ceil(Math.min(A[0],B[0]));x+1<=Math.max(A[0],B[0]);x++){set.add(x+','+(Y-1)+',2');set.add(x+','+Y+',0');}}
      if(A[0]===B[0]&&Number.isInteger(A[0])){const X=A[0];for(let y=Math.ceil(Math.min(A[1],B[1]));y+1<=Math.max(A[1],B[1]);y++){set.add((X-1)+','+y+',1');set.add(X+','+y+',3');}}}}
  return (x,y,d)=>set.has(x+','+y+','+d);}
// ready shapes to drop in: a square, a many-sided round room, a corridor
function shape(kind,x,y,w=4,h=4){x=snap(x);y=snap(y);if(kind==='round'){const n=12,r=w/2,o=[];for(let i=0;i<n;i++){const a=i/n*Math.PI*2;o.push([snap(x+Math.cos(a)*r),snap(y+Math.sin(a)*r)]);}return o;}
  if(kind==='corridor'){w=Math.max(w,2);h=1;}return [[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]].map(c=>[snap(c[0]),snap(c[1])]);}

// ---------- surfaces ----------
function faces(m){const out=[];if(!has(m))return out;const D=m.drawn,G=m.grid,H=m.step,S=sides(D);
  D.rooms.forEach((r,room)=>{const f=r.floor*H,c=r.ceiling*H;if(c<=f)return;
    for(const t of triangles(xy(D,r.pts),(r.holes||[]).map(h=>xy(D,h)))){const up=cross(t[0],t[1],t[2])>0?[t[0],t[2],t[1]]:t;      // seen from above
      out.push({k:'floor',room,surf:r.surface,p:[...up,up[2]].map(q=>[q[0]*G,f,q[1]*G]),uv:[...up,up[2]].map(q=>[q[0],q[1]])});
      const dn=up.slice().reverse();out.push({k:'ceil',room,surf:r.surface,sky:!!r.sky,p:[...dn,dn[2]].map(q=>[q[0]*G,c,q[1]*G]),uv:[...dn,dn[2]].map(q=>[q[0],q[1]])});}
    for(const l of loopsOf(r))for(let i=0;i<l.length;i++){const a=l[i],b=l[(i+1)%l.length],A=D.points[a],B=D.points[b],len=Math.hypot(B[0]-A[0],B[1]-A[1]),o=S.across(a,b),kind=S.kind(a,b);
      const quad=(k,lo,hi)=>{if(hi-lo<.004)return;out.push({k,room,a,b,p:[[A[0]*G,lo,A[1]*G],[B[0]*G,lo,B[1]*G],[B[0]*G,hi,B[1]*G],[A[0]*G,hi,A[1]*G]],uv:[[0,lo/G],[len,lo/G],[len,hi/G],[0,hi/G]]});};
      if(kind==='wall'){quad('wall',f,c);continue;}
      if(o<0){if(kind==='door')quad('door',f,c);if(kind==='rail')quad('half',f,Math.min(c,f+RAIL));continue;}
      const O=D.rooms[o],of2=O.floor*H,oc=O.ceiling*H;
      if(oc<=of2){quad('wall',f,c);continue;}
      if(of2>f)quad('step',f,Math.min(of2,c));if(oc<c)quad('step',Math.max(oc,f),c);
      if(kind==='door'&&room<o)quad('door',Math.max(f,of2),Math.min(c,oc));
      if(kind==='rail'&&room<o)quad('half',Math.max(f,of2),Math.min(c,oc,Math.max(f,of2)+RAIL));}});
  return out;}

// ---------- walking, for test play ----------
// Positions are in squares. A walker is a small circle (walk.radius metres, 0.3 unless told): it slides along what it cannot pass, steps up small rises,
// drops off any ledge and needs head room. walk: {climb, head} in metres, as for the grid.
function walker(m,walk={}){const D=m.drawn,H=m.step,S=sides(D),climb=walk.climb??.65,head=walk.head??1.1,R=(walk.radius??.3)/m.grid;
  const seen=new Set(),E=[];for(const s of S.list){const k=key(s.a,s.b);if(seen.has(k))continue;seen.add(k);const a=D.points[s.a],b=D.points[s.b];E.push({a,b,left:s.room,right:S.across(s.a,s.b),kind:S.kind(s.a,s.b),ia:s.a,ib:s.b,x0:Math.min(a[0],b[0]),x1:Math.max(a[0],b[0]),y0:Math.min(a[1],b[1]),y1:Math.max(a[1],b[1])});}
  const fl=r=>D.rooms[r].floor*H,ce=r=>D.rooms[r].ceiling*H;
  const hit=(A,B,e)=>{const d1=cross(e.a,e.b,A),d2=cross(e.a,e.b,B),d3=cross(A,B,e.a),d4=cross(A,B,e.b);return d1*d2<0&&d3*d4<0;};
  // may a walker at height h, standing at x,y, go over this side? beyond(e,x,y) answers for a side that lets onto the grid
  function open(e,x,y,h,beyond){if(e.kind==='wall'||e.kind==='rail')return false;const side=cross(e.a,e.b,[x,y]),from=side>=0?e.left:e.right,to=side>=0?e.right:e.left;
    if(to<0)return !!(beyond&&beyond(e,x,y));if(ce(to)-fl(to)<head-1e-6)return false;
    if(from<0)return fl(to)-h<=climb+1e-6;
    if(fl(to)-Math.max(h,fl(from))>climb+1e-6)return false;return Math.min(ce(from),ce(to))-Math.max(fl(from),fl(to))>=head-1e-6;}
  function move(pos,dx,dy,h,beyond){const far=Math.hypot(dx,dy)+R+.05,shut=E.filter(e=>pos.x>e.x0-far&&pos.x<e.x1+far&&pos.y>e.y0-far&&pos.y<e.y1+far&&!open(e,pos.x,pos.y,h,beyond)),P0=[pos.x,pos.y],stay={x:pos.x,y:pos.y,r:pos.r,stuck:true};let x=pos.x+dx,y=pos.y+dy;
    for(let n=0;n<4;n++){let any=false;for(const e of shut){const q=nearSeg(e.a,e.b,x,y),through=hit(P0,[x,y],e);if(q.d>=R&&!through)continue;any=true;
        if(through||(q.t>0&&q.t<1)){const ex=e.b[0]-e.a[0],ey=e.b[1]-e.a[1],l=Math.hypot(ex,ey)||1;let nx=-ey/l,ny=ex/l;if(cross(e.a,e.b,P0)<0){nx=-nx;ny=-ny;}const d=(x-e.a[0])*nx+(y-e.a[1])*ny;x+=(R-d)*nx;y+=(R-d)*ny;}
        else{let nx=x-q.x,ny=y-q.y,L=Math.hypot(nx,ny);if(L<1e-9){nx=pos.x-q.x;ny=pos.y-q.y;L=Math.hypot(nx,ny)||1;}x=q.x+nx/L*R;y=q.y+ny/L*R;}}
      if(!any)break;}
    for(const e of shut)if(nearSeg(e.a,e.b,x,y).d<R-1e-3||hit(P0,[x,y],e))return stay;
    const r=locate(D,x,y,pos.r);return {x,y,r:r<0?null:r};}
  return {move,locate:(x,y,hint)=>{const r=locate(D,x,y,hint);return r<0?null:r;},floor:fl,ceil:ce,edges:E,open};}

// ---------- the checker ----------
function check(m,startRoom){const out=[];if(!has(m))return out;const D=m.drawn,W=walker(m,m.walk||{}),name=(r,i)=>r.name||'Drawn room '+(i+1);
  D.rooms.forEach((r,i)=>{if(r.ceiling<=r.floor)out.push({bad:false,room:i,text:name(r,i)+' has its ceiling at or under its floor, so nobody can stand in it.'});});
  {const ids=new Set(D.rooms.map(r=>r.id));for(const t of D.triggers||[]){const nm=t.name||TRIGGER.when[t.when]||'A trigger';if(t.when==='enter'&&!ids.has(t.room))out.push({bad:false,text:nm+': the room it watches is no longer on the map.'});for(const d of t.does||[]){for(const r of d.rooms||[])if(!ids.has(r))out.push({bad:false,text:nm+': a room it works is no longer on the map.'});
      if(['open','shut','floor','ceiling','light','stop'].includes(d.act)&&!(d.rooms&&d.rooms.length))out.push({bad:false,text:nm+': the step "'+TRIGGER.act[d.act]+'" has no rooms chosen, so it will not be saved.'});if((d.act==='summon'||d.act==='wake')&&!d.group)out.push({bad:false,text:nm+': the step "'+TRIGGER.act[d.act]+'" names no group, so it will not be saved.'});}
     if((t.when==='use'||t.when==='take')&&!t.thing)out.push({bad:false,text:nm+': it names no thing, so it will not be saved.'});if(t.when==='clear'&&!t.group)out.push({bad:false,text:nm+': it names no group, so it will not be saved.'});}
   D.rooms.forEach((r,i)=>{if(r.moves==='door'&&r.held&&!(D.triggers||[]).some(t=>(t.does||[]).some(d=>d.act==='open'&&(d.rooms||[]).includes(r.id))))out.push({bad:false,room:i,text:name(r,i)+' is a door that only opens when something opens it, and nothing does.'});});
   D.rooms.forEach((r,i)=>{if(r.moves==='lift'&&!(Number.isFinite(+r.low)&&+r.low<r.floor))out.push({bad:false,room:i,text:name(r,i)+' is a lift with nowhere lower to go: give it a low height under its floor.'});});}
  if(startRoom==null||startRoom<0)return out;
  /* what can be reached counts the map as it stands and as it ends up: floors and ceilings where triggers send them, lifts at the bottom of their ride */
  const after={drawn:{points:D.points,walls:D.walls,rooms:D.rooms.map(r=>Object.assign({},r,r.moves==='lift'&&Number.isFinite(+r.low)?{floor:+r.low}:null))}};for(const k of ['grid','step','size','walk','surfaces'])after[k]=m[k];
  {const at=new Map(D.rooms.map((r,i)=>[r.id,i]));for(const t of D.triggers||[])for(const d of t.does||[])if(d.act==='floor'||d.act==='ceiling')for(const id of d.rooms||[])if(at.has(id)&&Number.isFinite(+d.to))after.drawn.rooms[at.get(id)][d.act]=+d.to;}
  const states=[W],moved=after.drawn.rooms.some((r,i)=>r.floor!==D.rooms[i].floor||r.ceiling!==D.rooms[i].ceiling);if(moved)states.push(walker(after,m.walk||{}));
  const got=new Set([startRoom]);let grew=true;
  while(grew){grew=false;for(const V of states){const todo=[...got];while(todo.length){const r=todo.pop();for(const e of V.edges){if(e.left!==r&&e.right!==r)continue;const to=e.left===r?e.right:e.left;if(to<0||got.has(to)||e.kind==='wall'||e.kind==='rail')continue;
      const F=V.floor,C=V.ceil;if(C(to)<=F(to)||F(to)-F(r)>(m.walk&&m.walk.climb||.65)+1e-6||Math.min(C(r),C(to))-Math.max(F(r),F(to))<(m.walk&&m.walk.head||1.1)-1e-6)continue;got.add(to);todo.push(to);grew=true;}}}}
  D.rooms.forEach((r,i)=>{if(!got.has(i)&&r.ceiling>r.floor&&!r.moves)out.push({bad:false,room:i,text:name(r,i)+' cannot be reached from the start.'});});return out;}

// ---------- in a map file: y counts up from the south there, as everything else in a map file does ----------
const EXTRA=['name','light','sky','wall','roof','moves','low','key','held','hidden','glow','secret','speed'];
/* What can happen in a map, in the words the editor shows. when: what sets it off. act: what it does. */
const TRIGGER={when:{enter:'Someone walks into a room',use:'Someone uses a thing',take:'Someone takes a thing',clear:'A group of monsters is beaten'},
  act:{open:'Open doors',shut:'Shut doors',floor:'Move floors to a height',ceiling:'Move ceilings to a height',summon:'Bring in a group of monsters',wake:'Wake a group of monsters',say:'Show some words',light:'Set the light',quake:'Shake the ground',stop:'Stop a lift or crusher'}};
const GLOWS=['flicker','pulse','strobe','blink'],MOVES=['door','lift','crusher'];
function cleanTriggers(D,list){const ids=new Set(D.rooms.map(r=>r.id)),out=[],str=(v,n=80)=>String(v==null?'':v).replace(/[\x00-\x1f]/g,' ').trim().slice(0,n),num=v=>v!=null&&v!==''&&Number.isFinite(+v)?+(+v).toFixed(4):undefined;
  for(const t of Array.isArray(list)?list:[]){if(!t||typeof t!=='object'||!TRIGGER.when[t.when])continue;const q={id:str(t.id,40)||newId(),when:t.when};
    if(t.name)q.name=str(t.name,60);if(t.when==='enter'){if(!ids.has(String(t.room)))continue;q.room=String(t.room);}else if(t.when==='clear'){if(!str(t.group,40))continue;q.group=str(t.group,40);}else{if(!str(t.thing,40))continue;q.thing=str(t.thing,40);}
    if(t.again)q.again=true;q.does=[];
    for(const d of Array.isArray(t.does)?t.does:[]){if(!d||typeof d!=='object'||!TRIGGER.act[d.act])continue;const e={act:d.act};
      if(d.rooms!=null){const r=(Array.isArray(d.rooms)?d.rooms:String(d.rooms).split(/\s+/)).map(String).filter(x=>ids.has(x));if(r.length)e.rooms=r;}
      for(const k of ['to','after','speed'])if(num(d[k])!==undefined)e[k]=num(d[k]);if(d.group)e.group=str(d.group,40);if(d.text)e.text=str(d.text,120);
      if(['open','shut','floor','ceiling','light','stop'].includes(e.act)&&!e.rooms)continue;if(['floor','ceiling','light'].includes(e.act)&&e.to===undefined)continue;if(['summon','wake'].includes(e.act)&&!e.group)continue;if(e.act==='say'&&!e.text)continue;
      q.does.push(e);}
    if(q.does.length)out.push(q);}
  return out;}
function cleanMood(o){if(!o||typeof o!=='object')return null;const q={};if(/^#[0-9a-f]{6}$/i.test(o.fog||''))q.fog=o.fog.toLowerCase();if(Number.isFinite(+o.far)&&+o.far>=8&&+o.far<=400)q.far=+o.far;if(o.storm)q.storm=true;if(o.sky==='kiln')q.sky='kiln';else if(Array.isArray(o.sky)&&o.sky.length>=2&&o.sky.every(c=>/^#[0-9a-f]{6}$/i.test(c)))q.sky=o.sky.slice(0,4).map(c=>c.toLowerCase());return Object.keys(q).length?q:null;}        // moves: a door, lift or floor that a game moves, so the checker leaves it be
function write(m){if(!has(m))return null;const D=m.drawn,h=m.size[1],n=v=>+(+v).toFixed(4);
  const o={points:D.points.map(p=>n(p[0])+' '+n(h-p[1])),rooms:D.rooms.map(r=>{const q={id:r.id,corners:r.pts.join(' '),floor:n(r.floor),ceiling:n(r.ceiling),surface:r.surface};if(r.holes&&r.holes.length)q.holes=r.holes.map(l=>l.join(' '));for(const k of EXTRA)if(r[k]!=null&&r[k]!==''&&r[k]!==false)q[k]=r[k];return q;})};
  const w=Object.keys(D.walls).map(k=>k.replace('-',' ')+' '+D.walls[k]);if(w.length)o.walls=w;const t=cleanTriggers(D,D.triggers);if(t.length)o.triggers=t;const md=cleanMood(D.mood);if(md)o.mood=md;return o;}
function read(m,o){if(!o||typeof o!=='object'||!Array.isArray(o.points)||!Array.isArray(o.rooms))return false;const h=m.size[1],nums=s=>String(s).trim().split(/\s+/).map(Number);
  const D=fresh();D.points=o.points.map(s=>{const [x,y]=nums(s);return [snap(x),snap(h-y)];});if(D.points.some(p=>!Number.isFinite(p[0])||!Number.isFinite(p[1])))return false;
  const ok=l=>l.length>=3&&l.every(i=>Number.isInteger(i)&&i>=0&&i<D.points.length);
  for(const r of o.rooms){if(!r||typeof r!=='object')continue;const pts=nums(r.corners);if(!ok(pts))continue;const q={id:String(r.id||newId()),pts,floor:Number.isFinite(+r.floor)?+r.floor:0,ceiling:Number.isFinite(+r.ceiling)?+r.ceiling:10,surface:Number.isInteger(+r.surface)&&m.surfaces[+r.surface]?+r.surface:1};
    const holes=(Array.isArray(r.holes)?r.holes:[]).map(nums).filter(ok);if(holes.length)q.holes=holes;for(const k of EXTRA)if(r[k]!=null&&typeof r[k]!=='object')q[k]=r[k];D.rooms.push(q);}
  for(const s of Array.isArray(o.walls)?o.walls:[]){const [a,b,k]=String(s).trim().split(/\s+/);if(KINDS.includes(k)&&D.points[+a]&&D.points[+b])D.walls[key(+a,+b)]=k;}
  // a file made by hand may have its outlines turning the wrong way: put them right, then refuse what is still broken
  for(const r of D.rooms){if(area(xy(D,r.pts))<0)r.pts.reverse();for(const l of r.holes||[])if(area(xy(D,l))>0)l.reverse();}
  D.rooms=D.rooms.filter(r=>{const o=xy(D,r.pts);if(!simple(o)||area(o)<=EPS)return false;if(r.holes){r.holes=r.holes.filter(l=>simple(xy(D,l))&&area(xy(D,l))<-EPS);if(!r.holes.length)delete r.holes;}return true;});
  if(!D.rooms.length)return false;{const t=cleanTriggers(D,o.triggers);if(t.length)D.triggers=t;const md=cleanMood(o.mood);if(md)D.mood=md;}m.drawn=D;tidy(D);return true;}
// the plan has to hold every drawn room: how far they reach
// rooms that came in a map file as they are held in memory: checked the same way as any others
function adopt(m){try{const w=write(m);if(!w)return false;m.drawn=null;return read(m,w);}catch(e){return false;}}
function bounds(m){if(!has(m))return null;let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;const D=m.drawn,used=new Set();for(const r of D.rooms)for(const l of loopsOf(r))for(const i of l)used.add(i);for(const i of used){const p=D.points[i];x0=Math.min(x0,p[0]);y0=Math.min(y0,p[1]);x1=Math.max(x1,p[0]);y1=Math.max(y1,p[1]);}return {x0,y0,x1,y1};}
function shift(m,dx,dy){if(!m.drawn)return;for(const p of m.drawn.points){p[0]=snap(p[0]+dx);p[1]=snap(p[1]+dy);}}

const api={Q,snap,key,KINDS,WORDS,TRIGGER,GLOWS,MOVES,cleanTriggers:(m,l)=>cleanTriggers(of(m),l),of,has,fresh,area,triangles,loopsOf,inRoom,locate:(m,x,y,hint)=>has(m)?locate(m.drawn,x,y,hint):-1,sides:m=>sides(of(m)),pointAt:(m,x,y,tol)=>pointAt(of(m),x,y,tol),sideAt:(m,x,y,tol)=>sideAt(of(m),x,y,tol),
  middle:(m,r)=>middle(m.drawn,m.drawn.rooms[r]),sound:m=>sound(of(m)),addRoom,split,movePoint,moveRoom,addCorner,removePoint,deleteRoom,setWall,gaps,shape,faces,simple,walker,check,write,read,adopt,bounds,shift,RAIL,xy:(m,l)=>xy(m.drawn,l),tidy:m=>tidy(of(m))};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabDrawn=api;
})(typeof window!=='undefined'?window:globalThis);
