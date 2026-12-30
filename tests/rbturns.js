/* Red Baron 3D's ground: each square's picture laid the way the game lays it (its quarter turns), checked by how well the
   game's own pictures meet their neighbours at every edge of the shores, roads, rails and rivers. Measured 30 Dec 2026:
   laid right the edges differ by 19.6 to 21.4 (mean of |R|+|G|+|B| over the edge pixels; the railway's own pictures are turned from another start); the old table gave 24
   to 26, the worst of the 32 ways a turn could be read, which stood the shore pieces on end.
     node tests/rbturns.js <the game's Data folder> */
global.window=global;global.THREE=require('../lib/three/three.min.js');
const fs=require('fs'),path=require('path'),R=require('../redbaron/rbfiles.js'),TED=require('../redbaron/rbted.js'),F=require('../redbaron/rbfly.js');
const dir=process.argv[2]||process.env.RB3D_DATA;if(!dir||!fs.existsSync(dir)){console.log('rbturns: skipped (no game Data folder)');process.exit(0);}
const D=f=>new Uint8Array(fs.readFileSync(path.join(dir,f)));
const rb=R.vol(D('rb.vol')),p3=R.vol(D('3dpatch/3dpatch.vol')),all=R.layers([rb,p3]),pal=R.palette(rb.get('summer.pal'));
let fails=0;const check=(ok,w)=>{console.log((ok?'ok    ':'FAIL  ')+w);if(!ok)fails++;};
const want=/^(coast[1-9]|road|srail|river[36]|rivera)/,N=16;
for(const [file,limit] of [['BARON0.TED',21.8],['BARON1.TED',20.1],['BARON4.TED',21.9]]){
  const map=TED.read(D(file)),G=F.ground(all,map,{pal}),g=map.grid(4),pics=new Map(),pic=k=>{if(!pics.has(k))pics.set(k,G.picture(k));return pics.get(k);};
  const at=(x,y)=>x<0||y<0||x>=g.n||y>=g.nd||g.m[y*g.n+x]===255?null:G.square(x,y);
  const px=(P,q,s,t)=>{const c=q.uv,A=(1-s)*(1-t),B=s*(1-t),C=s*t,Dd=(1-s)*t,u=c[0][0]*A+c[1][0]*B+c[2][0]*C+c[3][0]*Dd,v=c[0][1]*A+c[1][1]*B+c[2][1]*C+c[3][1]*Dd;
    const X=Math.min(P.w-1,Math.max(0,Math.floor(u*P.w))),Y=Math.min(P.h-1,Math.max(0,Math.floor((1-v)*P.h))),i=(Y*P.w+X)*4;return P.rgba.subarray(i,i+3);};
  let sum=0,n=0;
  for(let y=0;y<g.nd;y++)for(let x=0;x<g.n;x++){const A=at(x,y);if(!A)continue;for(const [dx,dy] of [[1,0],[0,1]]){const B=at(x+dx,y+dy);if(!B||(!want.test(A.key)&&!want.test(B.key)))continue;
    if(A.key===B.key&&/^coast00/.test(A.key))continue;const PA=pic(A.key),PB=pic(B.key);if(!PA||!PB)continue;n++;
    for(let i=0;i<N;i++){const u=(i+.5)/N,e=.5/64,a=dx?px(PA,A,1-e,u):px(PA,A,u,1-e),b=dx?px(PB,B,e,u):px(PB,B,u,e);sum+=Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])+Math.abs(a[2]-b[2]);}}}
  const m=sum/n/N;check(m<limit,file+': the shores, roads, rails and rivers meet their neighbours (edge difference '+m.toFixed(1)+', under '+limit+', over '+n+' edges)');}
console.log('rbturns: '+(fails?fails+' failed':'all passed'));process.exit(fails?1:0);
