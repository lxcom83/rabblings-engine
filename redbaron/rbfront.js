/* Rabblings Engine: Red Baron 3D, where its map puts the front. Our own code.

     RabRBFront.read(G, kindOf, o) -> {lines: [{points: [[x, y]] (map metres, x east, y north), half: [metres]}],
                                       mask: {n, nd, data}, rivers(x, y)} or null where the map has no front
   G: the ground as rbfly.js gives it; kindOf: the kind of each of its pictures (rbground.js). The game draws the front as a
   band of bare churned land ('wrecked' pictures) with its two lines of trenches ('trench') inside and shell-torn fields
   ('scarred') along its edges. The line is the band's middle (the mask thinned to a skeleton, its longest run in each
   piece), half how far the churned land reaches from it, and mask where the game's pictures are its front's. The shared
   front (flight/country.js front) makes a living one of these. */
(function(root){
'use strict';
const CORE={wrecked:1,trench:1},FRONT={wrecked:1,trench:1,scarred:1};
/* grow (v = 1) or shrink (v = 0) a mask by one cell, four ways */
function step(m,w,h,v){const o=m.slice();for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(m[i]===v)continue;if((x&&m[i-1]===v)||(x<w-1&&m[i+1]===v)||(y&&m[i-w]===v)||(y<h-1&&m[i+w]===v))o[i]=v;}return o;}
/* Zhang and Suen's thinning */
function thin(src,w,h){const m=src.slice();for(let x=0;x<w;x++)m[x]=m[(h-1)*w+x]=0;for(let y=0;y<h;y++)m[y*w]=m[y*w+w-1]=0;
  let on=[];for(let i=0;i<m.length;i++)if(m[i])on.push(i);
  for(let changed=true;changed;){changed=false;for(const pass of [0,1]){const drop=[];for(const i of on){if(!m[i])continue;
        const p=[m[i-w],m[i-w+1],m[i+1],m[i+w+1],m[i+w],m[i+w-1],m[i-1],m[i-w-1]];let b=0,a=0;for(let k=0;k<8;k++){b+=p[k];if(!p[k]&&p[(k+1)%8])a++;}
        if(b<2||b>6||a!==1)continue;if(pass?p[0]*p[2]*p[6]||p[0]*p[4]*p[6]:p[0]*p[2]*p[4]||p[2]*p[4]*p[6])continue;drop.push(i);}
      for(const i of drop)m[i]=0;if(drop.length)changed=true;}on=on.filter(i=>m[i]);}
  return m;}
/* the longest run through each piece of a skeleton: the farthest dot from any dot, then the farthest from that */
function traces(m,w,h,least){const seen=new Uint8Array(w*h),out=[],N=[-w-1,-w,-w+1,-1,1,w-1,w,w+1];
  const far=s=>{const from=new Map([[s,-1]]),q=[s];for(let k=0;k<q.length;k++){const i=q[k];for(const d of N){const j=i+d;if(m[j]&&!from.has(j)){from.set(j,i);q.push(j);}}}return {end:q[q.length-1],from,all:q};};
  for(let i=0;i<w*h;i++){if(!m[i]||seen[i])continue;const a=far(i);for(const j of a.all)seen[j]=1;if(a.all.length<least)continue;const b=far(a.end),path=[];for(let j=b.end;j>=0;j=b.from.get(j))path.push(j);if(path.length>=least)out.push(path);}
  return out;}
function read(G,kindOf,o){o=o||{};const n=G.n,nd=G.nd,cell=G.cell,kinds=new Map(),kind=(x,y)=>{const s=G.square(x,y);if(!s)return null;let k=kinds.get(s.key);if(k===undefined)kinds.set(s.key,k=kindOf(s.key));return k;};
  let core=new Uint8Array(n*nd);const mask=new Uint8Array(n*nd),water=new Set();let count=0;
  for(let y=0;y<nd;y++)for(let x=0;x<n;x++){const k=kind(x,y),i=y*n+x;if(CORE[k]){core[i]=1;count++;}if(FRONT[k])mask[i]=255;if(k==='river'||k==='lake')water.add(i);}
  if(count<200)return null;
  /* the rivers cut the band: closed over before thinning */
  let c=core;for(let k=0;k<5;k++)c=step(c,n,nd,1);for(let k=0;k<5;k++)c=step(c,n,nd,0);
  /* how far each dot of the closed band is from its edge, in cells (two sweeps) */
  const E=new Float32Array(n*nd);for(let i=0;i<n*nd;i++)E[i]=c[i]?1e9:0;
  for(let y=1;y<nd-1;y++)for(let x=1;x<n-1;x++){const i=y*n+x;E[i]=Math.min(E[i],E[i-1]+1,E[i-n]+1,E[i-n-1]+1.414,E[i-n+1]+1.414);}
  for(let y=nd-2;y>0;y--)for(let x=n-2;x>0;x--){const i=y*n+x;E[i]=Math.min(E[i],E[i+1]+1,E[i+n]+1,E[i+n+1]+1.414,E[i+n-1]+1.414);}
  const lines=traces(thin(c,n,nd),n,nd,30).map(path=>{const raw=path.map(i=>[(i%n+.5)*cell,(((i/n)|0)+.5)*cell]),half=path.map(i=>Math.max(3,Math.min(18,E[i]))*cell);
    /* smoothed over some 3 km, then every 3rd cell */
    const mean=(a,i,r,f)=>{let s=0,k=0;for(let j=Math.max(0,i-r);j<=Math.min(a.length-1,i+r);j++){s+=f(a[j]);k++;}return s/k;};
    const points=[],hw=[];for(let i=0;i<raw.length;i+=3){const r=Math.min(6,i,raw.length-1-i);points.push([mean(raw,i,r,p=>p[0]),mean(raw,i,r,p=>p[1])]);hw.push(mean(half,i,8,v=>v));}
    const e=raw[raw.length-1],l=points[points.length-1];if(Math.hypot(e[0]-l[0],e[1]-l[1])>10){points.push(e);hw.push(hw[hw.length-1]);}
    return {points,half:hw};}).filter(l=>l.points.length>3);
  if(!lines.length)return null;
  /* a trench stops at water: where the map's picture there is a river or a lake, and that spot of the picture is blue */
  const pics=new Map(),wet=(x,y)=>{const ix=Math.floor(x/cell),iy=Math.floor(y/cell);if(ix<0||iy<0||ix>=n||iy>=nd)return true;if(!water.has(iy*n+ix))return false;
    const s=G.square(ix,iy);let P=pics.get(s.key);if(P===undefined)pics.set(s.key,P=G.picture(s.key));if(!P)return false;const u=x/cell-ix,v=y/cell-iy,[a,b,,d]=s.uv,U=a[0]+(b[0]-a[0])*u+(d[0]-a[0])*v,V=a[1]+(b[1]-a[1])*u+(d[1]-a[1])*v;
    const p=(Math.max(0,Math.min(P.h-1,(1-V)*P.h|0))*P.w+Math.max(0,Math.min(P.w-1,U*P.w|0)))*4;return P.rgba[p+2]>P.rgba[p]+6&&P.rgba[p+2]>P.rgba[p+1]-12;};
  return {lines,mask:{n,nd,data:mask},wet};}
/* how this game's front is laid: its two fire trenches far enough apart to see from a plane, as the game's own are drawn */
const RULES={trenches:{no_mans_land:[650,1250],support:[140,300],reserve:[520,900],communication:420,wire:[20,45],wire_width:14,bay:8}};
const api={read,thin,traces,RULES};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBFront=api;
})(typeof window!=='undefined'?window:globalThis);
