/* Path-finding for creatures: the way from here to there round walls, up stairs, over bridges, and through doors they can open.
   One search serves every kind of map: a map only says which places join. Our own code.
     RabNav.find({from, to, next(node) -> [[node, cost, how]], guess(node, to), key, limit}) -> {path:[node], how, cost, whole} or null
                                        whole: false when there is no way and the path goes to the nearest place that can be reached
     const N = RabNav.squares({w, h, size, storeys, open(s, x, y, d) -> null | {s, x, y, cost, how}})    any map of squares (d: 0 N, 1 E, 2 S, 3 W)
     N.path({s,x,y}, {s,x,y}, {may(how), cut}) -> [{s,x,y,how}]      cut: straight across open floor, not square by square (true by default)
     N.flow([{s,x,y}]) -> F; F.next(s,x,y) -> {s,x,y} or null, F.steps(s,x,y)     one map for a whole crowd after the same quarry
     RabNav.ofWorld(W, {x0,z0,x1,z1, size:.5, radius, height, step, drop})    finds the floors of any solid world (world/solid.js) by itself
     N.at(x, y, z) -> {s,x,y} the square a body stands in; N.point(sq) -> {x,y,z}
     const G = RabNav.walker(N, {speed, reach}); G.go(target); const v = G.step(b, dt) -> {vx, vz, done, how}   steers a body along its way */
(function(root){
'use strict';
class Heap{constructor(){this.a=[];}get size(){return this.a.length;}push(v,k){const a=this.a;let i=a.length;a.push([k,v]);while(i){const p=(i-1)>>1;if(a[p][0]<=k)break;a[i]=a[p];i=p;a[i]=[k,v];}}pop(){const a=this.a,t=a[0],l=a.pop();if(a.length){let i=0;const n=a.length;for(;;){let c=2*i+1;if(c>=n)break;if(c+1<n&&a[c+1][0]<a[c][0])c++;if(a[c][0]>=l[0])break;a[i]=a[c];i=c;}a[i]=l;}return t[1];}}
function find(q){const key=q.key||(n=>n),guess=q.guess||(()=>0),K0=key(q.from),K1=key(q.to),G=new Map([[K0,0]]),back=new Map(),done=new Set(),H=new Heap(),limit=q.limit||20000;H.push(q.from,guess(q.from,q.to));let best=q.from,bg=guess(q.from,q.to),n=0,end=null;
  while(H.size&&n<limit){const c=H.pop(),k=key(c);if(done.has(k))continue;done.add(k);n++;if(k===K1){end=c;break;}const g=G.get(k),h=guess(c,q.to);if(h<bg){bg=h;best=c;}
    for(const [m,cost,how] of q.next(c)){const j=key(m);if(done.has(j))continue;const v=g+cost;if(v<(G.has(j)?G.get(j):Infinity)){G.set(j,v);back.set(j,[c,how]);H.push(m,v+guess(m,q.to));}}}
  const whole=!!end;let c=end||best;if(!whole&&key(c)===K0)return null;const path=[c],how=[];while(key(c)!==K0){const [p,w]=back.get(key(c));how.unshift(w);path.unshift(p);c=p;}return {path,how,cost:G.get(key(path[path.length-1])),whole};}
const D=[[0,-1],[1,0],[0,1],[-1,0]];
function squares(o){const w=o.w,h=o.h,S=o.storeys||1,size=o.size||1,id=(s,x,y)=>(s*h+y)*w+x,of=i=>({s:Math.floor(i/(w*h)),x:i%w,y:Math.floor(i/w)%h}),good=n=>n.x>=0&&n.y>=0&&n.x<w&&n.y<h&&n.s>=0&&n.s<S;
  const link=(s,x,y,d)=>{const r=o.open(s,x,y,d);if(!r)return null;if(r===true)return {s,x:x+D[d][0],y:y+D[d][1],cost:1};const q={s:r.s==null?s:r.s,x:r.x==null?x+D[d][0]:r.x,y:r.y==null?y+D[d][1]:r.y,cost:r.cost||1,how:r.how||''};return good(q)?q:null;};
  function next(may){return i=>{const n=of(i),out=[],L=[];for(let d=0;d<4;d++){const r=link(n.s,n.x,n.y,d);L[d]=r&&(!may||!r.how||may(r.how))?r:null;if(L[d])out.push([id(r.s,r.x,r.y),r.cost,r.how]);}
      /* corners may be cut only where both ways round are plain floor */
      if(o.corners!==false)for(let d=0;d<4;d++){const e=(d+1)%4,a=L[d],b=L[e];if(!a||!b||a.how||b.how||a.cost>1||b.cost>1)continue;const p=link(a.s,a.x,a.y,e),q=link(b.s,b.x,b.y,d);if(p&&q&&!p.how&&!q.how&&p.s===q.s&&p.x===q.x&&p.y===q.y&&p.cost===1&&q.cost===1)out.push([id(p.s,p.x,p.y),1.4142,'']);}
      if(o.extra)for(const r of o.extra(n.s,n.x,n.y)||[])if(good(r)&&(!may||!r.how||may(r.how)))out.push([id(r.s,r.x,r.y),r.cost||1,r.how||'']);return out;};}
  /* is it plain floor all the way across, wide enough for a body: every square the line passes is walked in turn */
  function straight(a,b){if(a.s!==b.s)return false;let x=a.x,y=a.y,s=a.s;const dx=b.x-x,dy=b.y-y,nx=Math.abs(dx),ny=Math.abs(dy),sx=dx>0?1:3,sy=dy>0?2:0;let i=0,j=0;const go=d=>{const r=link(s,x,y,d);if(!r||r.how||r.cost>1||r.s!==s)return false;x=r.x;y=r.y;return true;};
    while(i<nx||j<ny){const u=(1+2*i)*ny,v=(1+2*j)*nx;if(u===v){const ox=x,oy=y;if(!go(sx)||!go(sy))return false;x=ox;y=oy;if(!go(sy)||!go(sx))return false;i++;j++;}else if(u<v){if(!go(sx))return false;i++;}else{if(!go(sy))return false;j++;}}return true;}
  const guess=(a,b)=>{const p=of(a),q=of(b),dx=Math.abs(p.x-q.x),dy=Math.abs(p.y-q.y);return Math.max(dx,dy)+.4142*Math.min(dx,dy)+Math.abs(p.s-q.s)*.5;};
  function path(a,b,q){q=q||{};if(!good(a)||!good(b))return null;const r=find({from:id(a.s||0,a.x,a.y),to:id(b.s||0,b.x,b.y),next:next(q.may),guess,limit:q.limit||w*h*S});if(!r)return null;let P=r.path.map((n,i)=>({...of(n),how:i?r.how[i-1]||'':''}));
    if(q.cut!==false){const out=[P[0]];let i=0;while(i<P.length-1){let j=Math.min(P.length-1,i+24);for(;j>i+1;j--){let plain=true;for(let k=i+1;k<=j;k++)if(P[k].how){plain=false;break;}if(plain&&straight(P[i],P[j]))break;}out.push(P[j]);i=j;}P=out;}P.whole=r.whole;P.cost=r.cost;return P;}
  function flow(goals,q){q=q||{};const from=new Map(),dist=new Float32Array(w*h*S).fill(Infinity),to=new Int32Array(w*h*S).fill(-1),H=new Heap(),nx=next(q.may);
    /* who can step to whom, turned round, so one-way drops are followed the right way */
    for(let i=0;i<dist.length;i++){if(o.solid&&o.solid(...Object.values(of(i))))continue;for(const [m,c] of nx(i)){let l=from.get(m);if(!l)from.set(m,l=[]);l.push([i,c]);}}
    for(const g of goals)if(good(g)){const i=id(g.s||0,g.x,g.y);dist[i]=0;H.push(i,0);}while(H.size){const i=H.pop();for(const [m,c] of from.get(i)||[]){const v=dist[i]+c;if(v<dist[m]-1e-6){dist[m]=v;to[m]=i;H.push(m,v);}}}
    return {next(s,x,y){const t=to[id(s,x,y)];return t<0?null:of(t);},steps:(s,x,y)=>dist[id(s,x,y)]};}
  return {w,h,storeys:S,size,path,flow,straight,find:(a,b,q)=>path(a,b,q),
    at:o.at||((x,y,z)=>({s:0,x:Math.floor(x/size),y:Math.floor(z/size)})),point:o.point||(n=>({x:(n.x+.5)*size,y:0,z:(n.y+.5)*size}))};}
/* the floors of any solid world, found by feeling downwards square by square: up to six floors above each other */
function ofWorld(W,o){const size=o.size||.5,w=Math.max(1,Math.ceil((o.x1-o.x0)/size)),h=Math.max(1,Math.ceil((o.z1-o.z0)/size)),R=o.radius==null?.3:o.radius,tall=o.height||1.7,step=o.step||.45,drop=o.drop==null?step:o.drop,top=o.top==null?200:o.top,bottom=o.bottom==null?-50:o.bottom,cos=Math.cos((o.slope||50)*Math.PI/180),S=o.storeys||6,F=[];
  const wide=(x,y,z)=>{const m=y+Math.min(tall*.5,step+.35);for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]])if(W.ray(x,m,z,a,0,b,R))return false;return true;};
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){const x=o.x0+(i+.5)*size,z=o.z0+(j+.5)*size,L=[];let y=top;for(let n=0;n<24&&L.length<S;n++){const r=W.ray(x,y,z,0,-1,0,y-bottom);if(!r)break;if(r.ny>=cos){const up=W.ray(x,r.y+.02,z,0,1,0,tall);if(!up&&wide(x,r.y,z))L.push(r.y);}y=r.y-.02;}F.push(L.reverse());}
  /* a square's floors are numbered from the bottom, so a storey is only a place in its own list */
  const list=(x,y)=>x<0||y<0||x>=w||y>=h?null:F[y*w+x];
  const N=squares({w,h,size,storeys:S,solid:(s,x,y)=>!(F[y*w+x].length>s),open(s,x,y,d){const A=list(x,y),X=x+D[d][0],Y=y+D[d][1],B=list(X,Y);if(!A||A.length<=s||!B)return null;const a=A[s];let best=-1,bd=1e9;B.forEach((b,i)=>{const u=b-a;if(u>step||u<-drop)return;const k=Math.abs(u);if(k<bd){bd=k;best=i;}});if(best<0)return null;const b=B[best],m=Math.max(a,b)+step*.5+.1,px=o.x0+(x+.5)*size,pz=o.z0+(y+.5)*size;if(W.ray(px,m,pz,D[d][0],0,D[d][1],size))return null;return {s:best,x:X,y:Y,cost:1,how:b-a<-step?'drop':''};},
    at(x,y,z){const X=Math.floor((x-o.x0)/size),Y=Math.floor((z-o.z0)/size);let best=null,bd=1e9;for(let r=0;r<=2&&!best;r++)for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){if(Math.max(Math.abs(i),Math.abs(j))!==r)continue;const L=list(X+i,Y+j);if(L)L.forEach((f,s)=>{const k=Math.abs(f-y)+(i*i+j*j)*.1;if(Math.abs(f-y)<1.2+r*.4&&k<bd){bd=k;best={s,x:X+i,y:Y+j};}});}return best;},
    point:n=>({x:o.x0+(n.x+.5)*size,y:F[n.y*w+n.x][n.s],z:o.z0+(n.y+.5)*size})});N.floors=F;return N;}
function walker(N,o){o=o||{};let path=null,i=0,goal=null,stuck=0,lx=0,lz=0,asked=0;const g={get path(){return path;},get goal(){return goal;},go(t){goal=t;path=null;},stop(){goal=null;path=null;},
  step(b,dt){if(!goal)return {vx:0,vz:0,done:true,how:''};asked-=dt;const to=goal.position||goal;if(!path||asked<=0&&o.follow!==false){const a=N.at(b.x,b.y,b.z),c=N.at(to.x,to.y||0,to.z);asked=(o.think||.7)*(1+.3*Math.random());if(!a||!c)return {vx:0,vz:0,done:false,how:'lost'};path=N.path(a,c,{may:o.may});i=1;if(!path)return {vx:0,vz:0,done:false,how:'lost'};}
    const reach=o.reach||.35;if(Math.hypot(to.x-b.x,to.z-b.z)<(o.near||reach)&&Math.abs((to.y||0)-b.y)<1.2){return {vx:0,vz:0,done:true,how:''};}
    let p=i<path.length?N.point(path[i]):path.whole?to:null;if(!p)return {vx:0,vz:0,done:false,how:'end'};let dx=p.x-b.x,dz=p.z-b.z,d=Math.hypot(dx,dz);while(d<reach&&i<path.length){i++;p=i<path.length?N.point(path[i]):to;dx=p.x-b.x;dz=p.z-b.z;d=Math.hypot(dx,dz);}
    if(Math.hypot(b.x-lx,b.z-lz)<dt*(o.speed||2)*.15){stuck+=dt;if(stuck>.8){path=null;stuck=0;}}else stuck=0;lx=b.x;lz=b.z;const v=(o.speed||2)/Math.max(d,1e-3);return {vx:dx*v,vz:dz*v,done:false,how:i<path.length?path[i].how:''};}};return g;}
const api={find,squares,ofWorld,walker};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabNav=api;
})(typeof window!=='undefined'?window:globalThis);
