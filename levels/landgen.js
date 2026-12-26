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
     RabLandGen.trees(land, {x, y, r, seed, n}) -> objects: a copse or a line of trees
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
function trees(L,o){const r=rng(o.seed||1),out=[],n=o.n||20,hAt=(x,y)=>LV?LV.heightAt({land:L},x,y):0;
  for(let k=0;k<n;k++){let x,y;if(o.line){const t=k/(n-1||1);x=o.line[0][0]+(o.line[1][0]-o.line[0][0])*t+(r()-.5)*8;y=o.line[0][1]+(o.line[1][1]-o.line[0][1])*t+(r()-.5)*8;}
    else{const a=r()*Math.PI*2,d=Math.sqrt(r())*(o.r||60);x=o.x+Math.cos(a)*d;y=o.y+Math.sin(a)*d;}
    if(hAt(x,y)>L.water+1)out.push({kind:'tree',x:Math.round(x),y:Math.round(y),heading:Math.round(r()*360),scale:+(0.7+r()*.6).toFixed(2)});}
  return out;}

const api={generate,river,flatten,paint,houses,trees,smooth,distToLine,rng,noise2};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabLandGen=api;
})(typeof window!=='undefined'?window:globalThis);
