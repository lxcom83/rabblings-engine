/* Rabblings Engine: land made from a seed, for the land part of a Rabblings level (levels/level.js). Our own code.
   The same seed and settings always give the same land, to the last bit, in node and in any browser: everything is
   whole sums and our own random numbers, nothing from Math.random. It may become the map maker's Land mode.

     RabLandGen.generate({seed, size: [w, h], cell, water, height, hills, roughness, forest, fields, snow, origin})
                                    -> land: {size, cell, origin, water, heights (Float32Array of corners), types (Uint8Array of cells), typeNames}
       height     how tall the highest hills are, metres above the water (300)
       hills      how far apart the hills are, metres (9000);  roughness 0..1 (0.5)
       forest, fields   0..1: how much of the low ground is woods, and how much is farmed (0.3, 0.45)
       snow       metres above which the tops are snow (none)
     RabLandGen.river(land, points [[x, y]...], {width, depth, valley})   cuts a river below the water level along a line,
                                    with a wide valley (valley metres) let down towards it, and marks its cells water
     RabLandGen.flatten(land, {x, y, length, width, heading}, {margin, height}) -> the height it was made flat at:
                                    an airfield's ground, a town's square; the edges blend back into the land over margin metres
     RabLandGen.paint(land, shape, type)   shape {x, y, r} or {x, y, length, width, heading}: those cells become that type
     RabLandGen.houses(land, {x, y, r, seed, streets}) -> objects [{kind, x, y, heading, scale}] along a town's streets
     RabLandGen.trees(land, {x, y, r, seed, n, line, kind}) -> objects: a copse or a line of trees (kind: one kind, or a list)
     RabLandGen.village(land, {x, y, r, seed, roads, clear, n, keep, place}) -> objects (clear: lines to keep off, a railway): a village along the roads through it, a church
                                    by the main road in the middle, terraces and shops near it, cottages, farmhouses with barns
                                    and orchards further out; out.lanes: the side lanes it laid out ([[x, y]...] each)
     RabLandGen.woods(land, rect, {seed, on, edge, inside, trees, q, warp, avoid}) -> trees standing in the woods inside rect
                                    {x0, y0, x1, y1}: edge trees per m2 at a wood's edge, thinning to inside further in
     RabLandGen.hedges(land, rect, {seed, gap, trees, q, warp, avoid, block}) -> 10 m hedge pieces along the field edges in rect,
                                    with a gap now and then and a hedgerow tree here and there
       Both make the same things for the same seed whatever rect is asked: each tree or piece belongs to the one rect its
       middle is in, so a game can ask piece by piece as it draws (flight/scatter.js). warp(x, y) -> [x, y] is where the
       game's drawing looks up the land type for a place (its ground's edges wander, flight/world.js); avoid(x, y) true for
       a road, a runway, a house. q thins them (1: all, 0.35: a third), keeping a share of the same ones.
     RabLandGen.fieldBlock(i, j)    the field a cell belongs to: farmland comes in blocks about 700 by 500 m
     RabLandGen.rng(seed) -> () => 0..1, our own random numbers */
(function(root){
'use strict';
const LV=root.RabLevel||(typeof require!=='undefined'?require('./level.js'):null),TYPES=LV?LV.TYPES:['grass','fields','forest','mud','water','snow','sand','concrete','town','rock'];
const T=n=>TYPES.indexOf(n);
/* mulberry32: small, quick and the same everywhere */
function rng(seed){let a=(seed>>>0)||1;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};}
/* smooth value noise on a lattice, from a table made by the seed */
function noise2(seed){const r=rng(seed),N=256,P=new Uint16Array(N*2),V=new Float32Array(N);for(let i=0;i<N;i++){P[i]=i;V[i]=r()*2-1;}
  for(let i=N-1;i>0;i--){const j=Math.floor(r()*(i+1)),t=P[i];P[i]=P[j];P[j]=t;}for(let i=0;i<N;i++)P[N+i]=P[i];
  const s=t=>t*t*(3-2*t),at=(i,j)=>V[P[(P[i&255]+j)&511]&255];
  return (x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=s(x-i),v=s(y-j),a=at(i,j),b=at(i+1,j),c=at(i,j+1),d=at(i+1,j+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;};}
function fbm(n,x,y,oct,gain){let a=1,f=1,s=0,t=0;for(let k=0;k<oct;k++){s+=a*n(x*f+k*31.7,y*f-k*17.3);t+=a;a*=gain;f*=2.03;}return s/t;}

function generate(o){o=o||{};const seed=o.seed>>>0||1,[w,h]=o.size||[128,128],cell=o.cell||100,water=o.water==null?0:o.water,top=o.height==null?300:o.height,
  span=o.hills||9000,rough=o.roughness==null?.5:o.roughness,origin=o.origin||[0,0];
  const nH=noise2(seed),nW=noise2(seed+101),nF=noise2(seed+202),nR=noise2(seed+303),W1=w+1,heights=new Float32Array(W1*(h+1)),types=new Uint8Array(w*h);
  for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){const x=i*cell/span,y=j*cell/span;
    /* the ground warped a little by a second noise, so hills are not laid out on a grid */
    const wx=x+.4*nW(x*.7,y*.7),wy=y+.4*nW(x*.7+5.2,y*.7+1.3);
    const base=fbm(nH,wx,wy,6,.35+.25*rough),ridge=1-Math.abs(fbm(nR,wx*.6,wy*.6,4,.5));   /* ridges for a few sharper tops */
    let v=Math.max(0,base*.5+.5);v=v*v*(.7+.6*ridge*ridge);heights[j*W1+i]=water+4+top*v;}
  const nf=noise2(seed+404),slope=(i,j)=>{const a=heights[j*W1+i],b=heights[j*W1+i+1],c=heights[(j+1)*W1+i];return Math.hypot(b-a,c-a)/cell;};
  const fieldBlock=rng(seed+505);const blocks=new Map();   /* farmland in blocks a few cells across, each a field or a meadow */
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){const m=(heights[j*W1+i]+heights[j*W1+i+1]+heights[(j+1)*W1+i]+heights[(j+1)*W1+i+1])/4,s=slope(i,j),x=i*cell/span,y=j*cell/span,k=j*w+i;
    const wood=fbm(nF,x*2.2,y*2.2,4,.5)+(s-.08)*2;let t='grass';
    if(m<water)t='water';else if(m<water+1.5)t='sand';
    else if(o.snow&&m>o.snow+nf(x*4,y*4)*20)t='snow';else if(s>.45)t='rock';
    else if(wood>.5-(o.forest==null?.3:o.forest)*.8)t='forest';
    else{const bx=Math.floor((i+Math.floor(nf(x*3,y*3)*4))/7),by=Math.floor((j+Math.floor(nf(y*3,x*3)*4))/5),key=bx*7919+by;if(!blocks.has(key))blocks.set(key,fieldBlock());
      const b=blocks.get(key);t=s<.12&&b<(o.fields==null?.45:o.fields)?'fields':b>.975&&s<.1?'mud':'grass';}
    types[k]=T(t);}
  return {size:[w,h],cell,origin,water,heights,types,typeNames:TYPES.slice(),generator:{seed,height:top,hills:span,roughness:rough}};}

/* ---------- shaping by hand ---------- */
const W=L=>L.size[0]+1;
/* how far a place lies from a line of points, metres */
function distToLine(pts,x,y){let best=1e18;for(let k=0;k+1<pts.length;k++){const [ax,ay]=pts[k],[bx,by]=pts[k+1],dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy||1,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/l)),d=Math.hypot(x-ax-dx*t,y-ay-dy*t);if(d<best)best=d;}return best;}
/* a line made smooth (Catmull-Rom), so a river bends rather than turning corners */
function smooth(pts,step){if(pts.length<3)return pts.slice();const out=[];for(let k=0;k+1<pts.length;k++){const p0=pts[Math.max(0,k-1)],p1=pts[k],p2=pts[k+1],p3=pts[Math.min(pts.length-1,k+2)],n=Math.max(2,Math.ceil(Math.hypot(p2[0]-p1[0],p2[1]-p1[1])/(step||300)));
  for(let s=0;s<n;s++){const t=s/n,t2=t*t,t3=t2*t,f=(a,b,c,d)=>.5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t2+(-a+3*b-3*c+d)*t3);out.push([f(p0[0],p1[0],p2[0],p3[0]),f(p0[1],p1[1],p2[1],p3[1])]);}}
  out.push(pts[pts.length-1].slice());return out;}
function river(L,pts,o){o=o||{};const wid=o.width||80,dep=o.depth||3,val=o.valley||1500,line=smooth(pts,200),w1=W(L),[w,h]=L.size,c=L.cell,ox=L.origin[0],oy=L.origin[1];
  for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){const x=ox+i*c,y=oy+j*c,d=distToLine(line,x,y);if(d>val+wid)continue;const k=j*w1+i,hNow=L.heights[k];
    if(d<wid/2+c*.5)L.heights[k]=L.water-dep*(1-Math.max(0,d-wid/2)/(c*.5+1)*.6);   /* the bed, and the corners just beside it under water too */
    else{/* the valley: the land let down towards a floor a little above the water, gently near the river, not at all a valley's width off */
      const t=Math.min(1,(d-wid/2-c*.5)/val),k2=t*t*(3-2*t),floor=L.water+1.5+t*12;L.heights[k]=Math.max(L.water+1.2,hNow>floor?floor+(hNow-floor)*k2:hNow);}}
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){const d=distToLine(line,ox+(i+.5)*c,oy+(j+.5)*c);if(d<wid/2+c*.5)L.types[j*w+i]=T('water');else if(d<wid/2+c*1.2&&L.types[j*w+i]!==T('forest'))L.types[j*w+i]=T('grass');}
  return line;}
/* a rectangle's own frame: how far along and across a place lies */
function inRect(r,x,y){const a=(r.heading||0)*Math.PI/180,ux=Math.sin(a),uy=Math.cos(a),dx=x-r.x,dy=y-r.y;return [dx*ux+dy*uy,dx*uy-dy*ux];}
function flatten(L,r,o){o=o||{};const m=o.margin==null?400:o.margin,w1=W(L),[w,h]=L.size,c=L.cell,ox=L.origin[0],oy=L.origin[1],hl=(r.length||r.r*2||200)/2,hw=(r.width||r.r*2||200)/2;
  let H=o.height;if(H==null){let s=0,n=0;for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){const [a,b]=inRect(r,ox+i*c,oy+j*c);if(Math.abs(a)<=hl&&Math.abs(b)<=hw){s+=L.heights[j*w1+i];n++;}}H=n?s/n:(LV?LV.heightAt({land:L},r.x,r.y):0);}
  H=Math.max(H,L.water+3);
  for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){const [a,b]=inRect(r,ox+i*c,oy+j*c),d=Math.max(Math.abs(a)-hl,Math.abs(b)-hw,0);if(d>m)continue;const t=m?d/m:1,k=t*t*(3-2*t),q=j*w1+i;L.heights[q]=H+(L.heights[q]-H)*k;}
  return H;}
function paint(L,s,type){const [w,h]=L.size,c=L.cell,ox=L.origin[0],oy=L.origin[1],t=typeof type==='number'?type:T(type);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){const x=ox+(i+.5)*c,y=oy+(j+.5)*c;let inside;
    if(s.r!=null&&s.length==null)inside=Math.hypot(x-s.x,y-s.y)<=s.r;else{const [a,b]=inRect(s,x,y);inside=Math.abs(a)<=s.length/2&&Math.abs(b)<=s.width/2;}
    if(inside)L.types[j*w+i]=t;}}
/* a town: streets out from its middle, houses along both sides facing the street, a church near the middle */
function houses(L,o){const r=rng(o.seed||1),out=[],n=o.streets||5,R=o.r||600,hAt=(x,y)=>LV?LV.heightAt({land:L},x,y):0;
  const free=(x,y,g)=>!out.some(e=>Math.hypot(e.x-x,e.y-y)<g)&&hAt(x,y)>L.water+1&&(!o.keep||o.keep(x,y));
  out.push({kind:'church',x:o.x+20,y:o.y+30,heading:Math.round(r()*360)});
  for(let s=0;s<n;s++){const a0=s/n*360+r()*30,len=R*(.6+r()*.4);let a=a0;
    for(let d=40;d<len;d+=22+r()*14){a+=(r()-.5)*8;const rad=a*Math.PI/180,sx=o.x+Math.sin(rad)*d,sy=o.y+Math.cos(rad)*d;
      for(const side of [-1,1]){if(r()<.18)continue;const off=14+r()*6,hx=sx+Math.cos(rad)*off*side,hy=sy-Math.sin(rad)*off*side;
        if(free(hx,hy,13))out.push({kind:r()<.08&&d>R*.4?'barn':'house',x:Math.round(hx),y:Math.round(hy),heading:Math.round((a+(side>0?90:270))%360),scale:+(0.85+r()*.4).toFixed(2)});}}}
  return out;}
function trees(L,o){const r=rng(o.seed||1),out=[],n=o.n||20,hAt=(x,y)=>LV?LV.heightAt({land:L},x,y):0,ks=[].concat(o.kind||'tree');
  for(let k=0;k<n;k++){let x,y;if(o.line){const t=k/(n-1||1);x=o.line[0][0]+(o.line[1][0]-o.line[0][0])*t+(r()-.5)*8;y=o.line[0][1]+(o.line[1][1]-o.line[0][1])*t+(r()-.5)*8;}
    else{const a=r()*Math.PI*2,d=Math.sqrt(r())*(o.r||60);x=o.x+Math.cos(a)*d;y=o.y+Math.sin(a)*d;}
    const kind=ks[Math.floor(r()*ks.length)];if(hAt(x,y)>L.water+1)out.push({kind,x:Math.round(x),y:Math.round(y),heading:Math.round(r()*360),scale:+(0.7+r()*.6).toFixed(2)});}
  return out;}


/* ---------- villages, woods and hedges ---------- */
const H32=(a,b,c,d)=>{let x=(Math.imul(a|0,73856093)^Math.imul(b|0,19349663)^Math.imul(c|0,83492791)^Math.imul(d|0,2654435761))>>>0;x=Math.imul(x^x>>>15,2246822507)>>>0;return (x^x>>>13)>>>0;};
/* how big each building of a village is: [along the street, back from it], metres (the models in flight/models/scenery) */
const FOOT={cottage:[7.4,7],'cottage-b':[7.4,7],farmhouse:[14.5,7.5],terrace:[18.4,8.3],shop:[7.6,11.5],church:[33.4,12.7],barn:[20.5,13.7],'tree-orchard':[5,5]};
function along(line){const d=[0];for(let k=1;k<line.length;k++)d.push(d[k-1]+Math.hypot(line[k][0]-line[k-1][0],line[k][1]-line[k-1][1]));return d;}
/* the point and the way a line runs at distance s along it */
function at(line,d,s){s=Math.max(0,Math.min(d[d.length-1],s));let k=1;while(k<d.length-1&&d[k]<s)k++;const a=line[k-1],b=line[k],L=d[k]-d[k-1]||1,t=(s-d[k-1])/L;return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,(b[0]-a[0])/L,(b[1]-a[1])/L];}
const heading=(dx,dy)=>Math.round(((Math.atan2(dx,dy)*180/Math.PI)%360+360)%360);
function village(L,o){const r=rng(o.seed||1),out=[],lanes=[],R=o.r||500,N=o.n||60,hAt=(x,y)=>LV?LV.heightAt({land:L},x,y):0;
  const roads=(o.roads||[]).map(p=>smooth(p,120)).filter(l=>distToLine(l,o.x,o.y)<R).sort((a,b)=>distToLine(a,o.x,o.y)-distToLine(b,o.x,o.y));
  const clear=(o.clear||[]).map(p=>smooth(p,120)),taken=[],all=()=>roads.concat(lanes,clear);let nb=0;
  /* a building's footprint, turned to its heading: its corners and the middles of its sides */
  const rect=(x,y,hd,f,m)=>{const a=hd*Math.PI/180,fx=Math.sin(a),fy=Math.cos(a),rx=fy,ry=-fx,hw=f[0]/2+m,hh=f[1]/2+m;return {x,y,ax:[[rx,ry],[fx,fy]],h:[hw,hh],pts:[[-1,-1],[1,-1],[1,1],[-1,1],[0,-1],[0,1],[-1,0],[1,0],[0,0]].map(([u,v])=>[x+rx*hw*u+fx*hh*v,y+ry*hw*u+fy*hh*v])};};
  const apart=(A,B)=>{for(const R of [A,B])for(const [ux,uy] of R.ax){const pr=Q=>{let lo=1e18,hi=-1e18;for(const p of Q.pts.slice(0,4)){const d=p[0]*ux+p[1]*uy;if(d<lo)lo=d;if(d>hi)hi=d;}return [lo,hi];};const [a0,a1]=pr(A),[b0,b1]=pr(B);if(a1<b0||b1<a0)return true;}return false;};
  const free=(R)=>R.pts.every(([x,y])=>hAt(x,y)>L.water+1.5&&(!o.keep||o.keep(x,y))&&all().every(l=>distToLine(l,x,y)>4.5))&&taken.every(t=>apart(t,R));
  const put=(kind,x,y,hd,extra)=>{const f=FOOT[kind]||[8,8],R=rect(x,y,hd,f,kind==='tree-orchard'?.2:1.2);if(!free(R))return false;taken.push(R);
    if(kind!=='tree-orchard')nb++;out.push(Object.assign({kind,x:Math.round(x),y:Math.round(y),heading:hd,scale:kind==='church'?1:+(0.94+r()*.12).toFixed(2)},o.place?{place:o.place}:{},extra||{}));return true;};
  /* a street: buildings down both sides of a line, facing it, from s0 outward to s1 (s1 < s0 runs back) */
  const street=(line,d,s0,s1,lane,most)=>{const dir=s1>s0?1:-1,stop=nb+most;
    for(const side of [-1,1]){let s=s0+dir*(lane?12:8+r()*10);const half=nb+Math.ceil((stop-nb)/2);
      while(dir>0?s<s1:s>s1){if(nb>=N||nb>=(side<0?half:stop))break;const [px,py,ux,uy]=at(line,d,s),dc=Math.hypot(px-o.x,py-o.y)/R;if(dc>1.05)break;
        const pick=r(),kind=lane?(pick<.75?(pick<.4?'cottage':'cottage-b'):'farmhouse'):dc<.3?(pick<.22?'terrace':pick<.4?'shop':pick<.72?'cottage':'cottage-b'):dc<.7?(pick<.4?'cottage':pick<.76?'cottage-b':pick<.86?'terrace':'farmhouse'):(pick<.45?'farmhouse':pick<.75?'cottage':'cottage-b');
        const f=FOOT[kind],nx=-uy*side,ny=ux*side,off=5+2+r()*(dc<.3?1.5:5)+f[1]/2;
        const cx=px+ux*dir*f[0]/2+nx*off,cy=py+uy*dir*f[0]/2+ny*off,hd=heading(-nx,-ny);
        if(put(kind,cx,cy,hd)){
          if(kind==='farmhouse'&&r()<.75){const bo=off+f[1]/2+17;put('barn',px+ux*dir*f[0]/2+nx*bo,py+uy*dir*f[0]/2+ny*bo,(hd+90)%360);}
          if((kind==='cottage'||kind==='cottage-b'||kind==='farmhouse')&&r()<.45){const go=off+f[1]/2+6;for(let t=0;t<2+Math.floor(r()*3);t++)put('tree-orchard',cx+nx*(go+r()*9)+ux*(r()-.5)*f[0],cy+ny*(go+r()*9)+uy*(r()-.5)*f[0],Math.round(r()*360));}
          s+=dir*(f[0]+(dc<.3?1+r()*3:3+r()*(4+dc*16)));}
        else s+=dir*6;}}};
  if(!roads.length){roads.push([[o.x-R,o.y],[o.x+R,o.y]]);}
  /* the arms: each road out from the middle, each way it goes on for a while */
  const arms=[];for(const l of roads){const d=along(l);let best=0,bd=1e18;for(let s=0;s<=d[d.length-1];s+=5){const p=at(l,d,s),q=Math.hypot(p[0]-o.x,p[1]-o.y);if(q<bd){bd=q;best=s;}}
    for(const dir of [1,-1]){const room=dir>0?d[d.length-1]-best:best;if(room>80)arms.push({l,d,best,dir,room});}}
  /* the church by the main road at the middle, its long side to the road */
  {const A=arms[0]||{l:roads[0],d:along(roads[0]),best:0},[px,py,ux,uy]=at(A.l,A.d,A.best+(A.dir||1)*12),side=r()<.5?-1:1,nx=-uy*side,ny=ux*side;
    put('church',px+nx*(5+4+12.7/2),py+ny*(5+4+12.7/2),heading(-nx,-ny));}
  /* two lanes, off two of the arms a little way out */
  for(let k=0;k<2&&arms.length;k++){const A=arms[(k*2+1)%arms.length],s=A.best+A.dir*(60+r()*Math.min(160,A.room*.5)),[lx,ly,lux,luy]=at(A.l,A.d,s),sd=k?-1:1,len=R*(.35+r()*.3),a=(r()-.5)*.5;
    const vx=-luy*sd*Math.cos(a)+lux*Math.sin(a),vy=lux*sd*Math.cos(a)+luy*Math.sin(a);lanes.push([[lx,ly],[lx+vx*len*.5+(r()-.5)*20,ly+vy*len*.5+(r()-.5)*20],[lx+vx*len,ly+vy*len]].map(p=>p.map(Math.round)));}
  const per=Math.ceil(N*.72/Math.max(1,arms.length));
  for(const A of arms)street(A.l,A.d,A.best,A.best+A.dir*Math.min(A.room,R*1.1),false,per);
  for(const l of lanes){const sl=smooth(l,60),d=along(sl);street(sl,d,0,d[d.length-1],true,N);}
  out.lanes=lanes;return out;}
/* the field a cell belongs to (flight/world.js colours its crops by it) */
function fieldBlock(i,j){return [Math.floor(i/7+.3*Math.sin(j*.21)),Math.floor(j/5)];}
/* a land type's share at a place, as a game's ground blends it: between cell middles, looked up where warp says */
function share(L,t,x,y,warp){const [qx,qy]=warp?warp(x,y):[x,y],[w,h]=L.size,c=L.cell,fx=(qx-L.origin[0])/c-.5,fy=(qy-L.origin[1])/c-.5,i=Math.floor(fx),j=Math.floor(fy),u=fx-i,v=fy-j;
  const is=(a,b)=>{a=a<0?0:a>=w?w-1:a;b=b<0?0:b>=h?h-1:b;return L.types[b*w+a]===t?1:0;};
  return (is(i,j)*(1-u)+is(i+1,j)*u)*(1-v)+(is(i,j+1)*(1-u)+is(i+1,j+1)*u)*v;}
function anyNear(L,t,rect,m){const [w,h]=L.size,c=L.cell,i0=Math.max(0,Math.floor((rect.x0-m-L.origin[0])/c)),i1=Math.min(w-1,Math.floor((rect.x1+m-L.origin[0])/c)),j0=Math.max(0,Math.floor((rect.y0-m-L.origin[1])/c)),j1=Math.min(h-1,Math.floor((rect.y1+m-L.origin[1])/c));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)if(L.types[j*w+i]===t)return true;return false;}
function pickKind(trees,u){const ks=Object.keys(trees),tot=ks.reduce((a,k)=>a+trees[k],0);let s=u*tot;for(const k of ks){s-=trees[k];if(s<=0)return k;}return ks[ks.length-1];}
function woods(L,rect,o){o=o||{};const t=T(o.on||'forest'),out=[],edge=o.edge||1/60,inside=o.inside||1/250,q=o.q==null?1:o.q,seed=o.seed||1,trees=o.trees||{'tree-oak':4,'tree-beech':3,'tree-pine':2};
  if(!anyNear(L,t,rect,L.cell*2.5))return out;
  const s=1/Math.sqrt(edge);   /* one chance of a tree in each square of this side, on a grid of the whole map */
  for(let gj=Math.floor(rect.y0/s);gj<=Math.floor(rect.y1/s);gj++)for(let gi=Math.floor(rect.x0/s);gi<=Math.floor(rect.x1/s);gi++){
    const r=rng(H32(seed,gi,gj,7)),x=(gi+r())*s,y=(gj+r())*s;if(x<rect.x0||x>=rect.x1||y<rect.y0||y>=rect.y1)continue;
    const f=share(L,t,x,y,o.warp);if(f<=.5)continue;const e=Math.min(1,(f-.5)/.38),k=e*e*(3-2*e),dens=edge+(inside-edge)*k;
    if(r()>dens/edge*q)continue;if(o.avoid&&o.avoid(x,y))continue;
    out.push({id:'w'+seed+':'+gi+':'+gj,kind:pickKind(trees,r()),x:Math.round(x*10)/10,y:Math.round(y*10)/10,heading:Math.round(r()*360),scale:+(0.72+r()*.5).toFixed(2),shade:+(0.84+r()*.3).toFixed(2)});}
  return out;}
function hedges(L,rect,o){o=o||{};const out=[],[w,h]=L.size,c=L.cell,ox=L.origin[0],oy=L.origin[1],q=o.q==null?1:o.q,seed=o.seed||1,gap=o.gap==null?.12:o.gap,tr=o.trees==null?.07:o.trees,block=o.block||fieldBlock;
  const F=T('fields'),G=T('grass'),warp=o.warp,inv=(x,y)=>{if(!warp)return [x,y];let px=x,py=y;for(let k=0;k<4;k++){const [qx,qy]=warp(px,py);px+=x-qx;py+=y-qy;}return [px,py];};
  const ok=(a,b,ia,ja,ib,jb)=>{if(!((a===F||a===G)&&(b===F||b===G)&&(a===F||b===F)))return false;if(a!==b)return true;const A=block(ia,ja),B=block(ib,jb);return A[0]!==B[0]||A[1]!==B[1];};
  const m=c*2,i0=Math.max(0,Math.floor((rect.x0-m-ox)/c)),i1=Math.min(w-1,Math.floor((rect.x1+m-ox)/c)),j0=Math.max(0,Math.floor((rect.y0-m-oy)/c)),j1=Math.min(h-1,Math.floor((rect.y1+m-oy)/c));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const a=L.types[j*w+i];
    for(const dir of [0,1]){const ib=dir?i:i+1,jb=dir?j+1:j;if(ib>=w||jb>=h)continue;const b=L.types[jb*w+ib];if(!ok(a,b,i,j,ib,jb))continue;
      const r=rng(H32(seed,i,j,dir+11));if(r()<.18)continue;   /* now and then a field edge with no hedge at all */
      /* the edge runs between the two cells' middles' halfway line, as the ground blends them */
      const X0=ox+(dir?i:i+1)*c+(dir?0:0),Y0=oy+(dir?j+1:j)*c,n=Math.round(c/10);
      for(let k=0;k<n;k++){const g0=dir?[X0+k*10,Y0]:[X0,Y0+k*10],g1=dir?[X0+(k+1)*10,Y0]:[X0,Y0+(k+1)*10];
        const [ax,ay]=inv(g0[0]+(dir?0:0),g0[1]),[bx,by]=inv(g1[0],g1[1]),mx=(ax+bx)/2,my=(ay+by)/2,gp=r(),tp=r(),tk=r(),ts=r();
        if(mx<rect.x0||mx>=rect.x1||my<rect.y0||my>=rect.y1)continue;if(gp<gap)continue;if(o.avoid&&o.avoid(mx,my))continue;
        if(q<1&&(H32(seed,i,j,k*2+dir)%1000)/1000>q)continue;
        const len=Math.hypot(bx-ax,by-ay);
        out.push({id:'h'+seed+':'+i+':'+j+':'+dir+':'+k,kind:'hedge',x:Math.round(mx*10)/10,y:Math.round(my*10)/10,heading:(heading(bx-ax,by-ay)+270)%360,scale:+Math.max(.8,Math.min(1.35,len/10)).toFixed(2),shade:+(0.88+gp*.2).toFixed(2)});
        if(tp<tr)out.push({id:'t'+seed+':'+i+':'+j+':'+dir+':'+k,kind:tk<.5?'tree-oak':tk<.8?'tree-beech':'tree-poplar',x:Math.round(mx*10)/10,y:Math.round(my*10)/10,heading:Math.round(ts*360),scale:+(0.7+ts*.45).toFixed(2),shade:+(0.85+tk*.25).toFixed(2)});}}}
  return out;}

const api={generate,river,flatten,paint,houses,trees,village,woods,hedges,fieldBlock,share,smooth,distToLine,rng,noise2,FOOT};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabLandGen=api;
})(typeof window!=='undefined'?window:globalThis);
