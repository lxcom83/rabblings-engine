/* Rabblings Engine: Red Baron 3D, our own ground for the seasons (the Rabblings side of the look's Ground option). Our own
   code and our own pictures (redbaron/art/ground/, made with Gemini for us: redbaron/art/README.md).

     RabRBGround.load(season, files, pal) -> Promise of a layer {names(), has(name), get(name)} for RabRB.layers, laid over
                                     the game's own pictures for 'fall', 'winter' or 'spring', or null
     RabRBGround.SETS                which of our pictures there are, by kind and season
     RabRBGround.kindOf(name)        the kind of ground a picture of the game's summer list is: village, road, river, rail,
                                     trench, wrecked (the front's churned land), open, fields, woods, lake (and the woods
                                     with streams), hills, aero (an aerodrome), scarred (the partly wrecked land), or null
     RabRBGround.mask(kind, rgba, w, h)   where a summer picture's road, river, rails or trench lines are: 0 to 1 a pixel
     RabRBGround.masks(rgba, w, h)   where a summer picture's woods, water, bare rock and shell holes are, and its light
     RabRBGround.compose(kind, w, h, {base, way, water, mask, masks, woods, front, part})   a picture of ours: RGBA
     RabRBGround.part(kind, n)       which part of our picture the kind's nth picture takes
     RabRBGround.up(m, w, h, W, H)   a mask made larger, smoothly, wrapping round its edges
     RabRBGround.bmp(rgba, w, h)     the same as a true-colour BMP, as the ground's reader (rbfiles.js) takes it

   The game's ground is a set of square pictures, one a cell of the map, and the map says which goes where: its roads,
   rivers, rails and the edges of its woods run from one cell's picture into the next. Our pictures cannot know those
   courses, so:
     village, wrecked   our picture, a part of it, in the game's picture's place
     road, river, rail  a field of ours, with the road, the water or the rails laid where the game's summer picture of the
                        same place has them (found from its colours in the player's own copy), in our surface or colour
     trench             our wrecked ground, the game's trench lines from its summer picture cut into it
     open, fields       our grass or our fields, whole (they tile, as the game repeats a cell's picture), with our woods
                        wherever the game's summer picture has trees
     woods, lake, hills our grass, our woods where the game has trees, our water where it has water, and on the hills
                        its bare rock in its own light, in the season's colour (snow on it in winter)
     aero               our aerodrome's grass, lighter and darker where the game's summer picture is (its mown field)
     scarred            our grass, our woods, and our wrecked ground where the game has shell holes and churned earth
   The season's list and the summer list name their pictures in the same order (sbaron.dml, fbaron.dml, wbaron.dml), so the
   summer picture of a season's picture is the one at the same place. Ours are made four times the game's size (256 for
   its 64), the masks drawn larger smoothly. What we cannot make (no summer picture to follow) stays the game's own. */
(function(root){
'use strict';
/* our pictures, by kind and season (tools/redbaron_art.py cuts them): every kind in every season since 28 Dec 2026 */
const ALL=['fall','winter','spring'],KINDS=['village','road','river','rail','trench','wrecked','open','fields','woods','lake','hills','aero','scarred'];
const SETS=Object.fromEntries(KINDS.map(k=>[k,ALL.slice()]));
const FILE={village:'village',road:'road',river:'river',rail:'rail',trench:'front',wrecked:'front',open:'open',fields:'fields',woods:'open',lake:'open',hills:'open',aero:'aero',scarred:'open'};
const MIXED=new Set(['open','fields','woods','lake','hills','aero','scarred']);   /* made from the masks() of the summer picture */
const LIST={fall:'fbaron',winter:'wbaron',spring:'sbaron'};
/* the game's summer pictures by kind (sbaron.dml): river5 is woods with streams through them, made as a lake is; sdevas0 is
   fields under the shell holes, sdevas1 to 3 grass and more of the front each */
/* the autumn and winter lists call the same pictures by other names (fbaron, wbaron): each back to its summer name */
function summer(n){return n.replace(/^(autumn0?|snow[23])$/,'generic1').replace(/^(?:sn|a)?river([124])f?$/,'rivera$1').replace(/^(?:sn|a)?river([356])f?$/,'river$1')
  .replace(/^(avillg|svillg)0?/,'villag').replace(/^snforst/,'forest').replace(/^snfarm$/,'farm1').replace(/^snomansl$/,'nomansla').replace(/^strench/,'trench')
  .replace(/^(?:sn|a)(devas|rail|aero)/,'s$1').replace(/^(?:sn|a)(mtn)0?/,'$10').replace(/^(?:sn|a)(farm|road|forest|lake)/,'$1');}
function kindOf(n){n=summer(String(n).toLowerCase().replace(/\.bmp$/,''));
  if(/^villag/.test(n))return 'village';if(/^road\d/.test(n))return 'road';if(/^(rivera\d|river[346])$/.test(n))return 'river';if(/^srail/.test(n))return 'rail';
  if(/^trench\d/.test(n))return 'trench';if(n==='nomansla'||n==='sdevas4')return 'wrecked';
  if(/^generic\d/.test(n))return 'open';if(/^farm\d/.test(n))return 'fields';if(/^forest\d/.test(n))return 'woods';if(/^lake\d/.test(n)||n==='river5')return 'lake';
  if(/^mtn\d/.test(n))return 'hills';if(/^saero\d?$/.test(n))return 'aero';if(/^sdevas[0-3]$/.test(n))return 'scarred';return null;}
const BASE=(()=>{try{const s=root.document&&[...document.scripts].find(x=>/rbground\.js/.test(x.src));if(s)return s.src.replace(/[^/]*$/,'')+'art/ground/';}catch(e){}return 'art/ground/';})();

/* ---- where the features are on a summer picture ---- */
/* a box blur of radius r: wrapping round the picture's edges as a cell's own repeats do, or with cl held at them (a
   summer picture's woods and water carry on into its neighbour, not round to its far side); a running sum, row then column */
const box=(m,w,h,r,cl)=>{const o=new Float32Array(w*h),t=new Float32Array(w*h),n=2*r+1,ix=(k,N)=>cl?Math.max(0,Math.min(N-1,k)):((k%N)+N)%N;
  for(let y=0;y<h;y++){const R=y*w;let s=0;for(let k=-r;k<=r;k++)s+=m[R+ix(k,w)];for(let x=0;x<w;x++){t[R+x]=s/n;s+=m[R+ix(x+r+1,w)]-m[R+ix(x-r,w)];}}
  for(let x=0;x<w;x++){let s=0;for(let k=-r;k<=r;k++)s+=t[ix(k,h)*w+x];for(let y=0;y<h;y++){o[y*w+x]=s/n;s+=t[ix(y+r+1,h)*w+x]-t[ix(y-r,h)*w+x];}}return o;};
function mask(kind,px,w,h){const m=new Float32Array(w*h),L=new Float32Array(w*h);
  for(let i=0;i<w*h;i++){const r=px[i*4],g=px[i*4+1],b=px[i*4+2];L[i]=.3*r+.59*g+.11*b;
    m[i]=kind==='river'?(b>r+6&&b>g-12?1:0):kind==='road'?(r>g+3&&L[i]>60?1:0):kind==='rail'?(r>=g-4?1:0):0;}
  if(kind==='trench'){const bl=box(L,w,h,4);for(let i=0;i<w*h;i++)m[i]=L[i]<bl[i]*.72?1:0;}
  /* the odd stray pixel of a picture's speckle is not a road: a pixel counts where most of its neighbours agree */
  const n=box(m,w,h,1),keep=kind==='rail'?.5:kind==='trench'?.34:.4;for(let i=0;i<w*h;i++)m[i]=n[i]>=keep?1:0;
  return box(m,w,h,1);}
/* the open land's masks: woods (dark green), water (blue), bare rock (grey, on the hills), shell holes and churned earth
   (brown), each 0 to 1 a pixel, and the picture's light against its own mean (for the aerodromes' mown field) */
function masks(px,w,h){const N=w*h,F=new Float32Array(N),W=new Float32Array(N),K=new Float32Array(N),C=new Float32Array(N),L=new Float32Array(N);
  for(let i=0;i<N;i++){const r=px[i*4],g=px[i*4+1],b=px[i*4+2],l=.3*r+.59*g+.11*b,sat=Math.max(r,g,b)-Math.min(r,g,b);L[i]=l;
    const wat=b>r+6&&b>g-12;W[i]=wat?1:0;F[i]=!wat&&l<88&&g>r+6?1:0;K[i]=!wat&&sat<34&&l>64?1:0;C[i]=!wat&&r>=g-2&&sat>=20&&l<120?1:0;}
  const sm=(m,keep)=>{const n=box(m,w,h,1,1);for(let i=0;i<N;i++)m[i]=n[i]>=keep?1:0;return box(m,w,h,1,1);},mean=box(L,w,h,6,1),rel=new Float32Array(N);
  for(let i=0;i<N;i++)rel[i]=Math.max(-.12,Math.min(.12,(L[i]-mean[i])/Math.max(40,mean[i])));
  return {F:sm(F,.5),W:sm(W,.4),K:sm(K,.5),C:sm(C,.4),rel:box(rel,w,h,1,1),L};}
/* a mask made larger, smoothly (bilinear), held at its edges (cl) or wrapping round them */
function up(m,w,h,W,H,cl){if(W===w&&H===h)return m;const o=new Float32Array(W*H),ix=(k,N)=>cl?Math.max(0,Math.min(N-1,k)):((k%N)+N)%N;
  for(let y=0;y<H;y++){const fy=(y+.5)*h/H-.5,y0=Math.floor(fy),ty=fy-y0,a=ix(y0,h),b=ix(y0+1,h);
    for(let x=0;x<W;x++){const fx=(x+.5)*w/W-.5,x0=Math.floor(fx),tx=fx-x0,c=ix(x0,w),d=ix(x0+1,w);
      o[y*W+x]=(m[a*w+c]*(1-tx)+m[a*w+d]*tx)*(1-ty)+(m[b*w+c]*(1-tx)+m[b*w+d]*tx)*ty;}}return o;}
/* ---- our picture for one of the game's ---- */
/* the part of our picture a game picture takes: [left, top, width, height] as shares of it. A village or the wrecked ground
   is a whole stretch of land in our picture, so each of the game's pictures of it takes its own part, at about the size of
   land that picture covers (313 m a village's or a trench's cell, 626 m the open wrecked ground's) */
const PART={village:.32,trench:.34,wrecked:.5,scarred:.5};
function part(kind,i){const s=PART[kind];if(!s)return [0,0,1,1];const k=i*0.6180339887%1,j=i*0.7548776662%1;   /* spread over the picture, a different part each */
  return kind==='village'?[.18+k*(.64-s),.18+j*(.64-s),s,s]:[k,j,s,s];}   /* the village's houses are in the middle of its picture */
/* our picture at (x, y), shares of it, smoothly between its pixels, wrapping round */
const samp=(P,x,y)=>{const fx=x*P.w-.5,fy=y*P.h-.5,x0=Math.floor(fx),y0=Math.floor(fy),tx=fx-x0,ty=fy-y0,W=P.w,H=P.h,q=P.px,
  X0=((x0%W)+W)%W,X1=(X0+1)%W,Y0=((y0%H)+H)%H,Y1=(Y0+1)%H,a=(Y0*W+X0)*4,b=(Y0*W+X1)*4,c=(Y1*W+X0)*4,d=(Y1*W+X1)*4;
  const A=(1-tx)*(1-ty),Bw=tx*(1-ty),C=(1-tx)*ty,D=tx*ty;return [q[a]*A+q[b]*Bw+q[c]*C+q[d]*D,q[a+1]*A+q[b+1]*Bw+q[c+1]*C+q[d+1]*D,q[a+2]*A+q[b+2]*Bw+q[c+2]*C+q[d+2]*D];};
const mixc=(c,f,a)=>a<=0?c:[c[0]*(1-a)+f[0]*a,c[1]*(1-a)+f[1]*a,c[2]*(1-a)+f[2]*a];
/* the open land's kinds: our grass or fields, our woods where the game has trees, and the rest from its masks */
function composeMixed(kind,w,h,o){const out=new Uint8Array(w*h*4),B=o.base,K=o.masks,P=o.part||[0,0,1,1],winter=o.season==="winter",ring=K.W?box(K.W,w,h,2*(o.scale||1),1):null;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,u=(x+.5)/w,v=(y+.5)/h;let c=samp(B,P[0]+P[2]*u,P[1]+P[3]*v);
    if(kind==='aero')c=c.map(t=>t*(1+K.rel[i]*1.6));   /* the game's mown field, lighter or darker as it has it */
    else{if(o.woods&&K.F[i]>0)c=mixc(c,samp(o.woods,u,v),K.F[i]);
      if(kind==='scarred'&&o.front&&K.C[i]>0)c=mixc(c,samp(o.front,P[0]+P[2]*u,P[1]+P[3]*v),Math.min(1,K.C[i]*1.15));
      if(kind==='hills'){const d=(c[0]+c[1]+c[2])/3/(o.baseL||110),l=K.L[i]*(.55+.45*d),g=[l*1.04,l,l*.92],r=winter?g.map(t=>t*.4+150):g;c=mixc(c,r,K.K[i]*.9);}   /* the rock in its own light with our grass's grain; snow over it in winter */
      if(kind==='lake'&&o.water){const a=K.W[i],e=Math.max(0,ring[i]-a),l=(c[0]+c[1]+c[2])/3/128,f=o.water.map(t=>t*(.88+.24*Math.min(1.4,l)));c=mixc(c,f,a).map(t=>t*(1-e*.28));}}
    out[i*4]=Math.max(0,Math.min(255,c[0]));out[i*4+1]=Math.max(0,Math.min(255,c[1]));out[i*4+2]=Math.max(0,Math.min(255,c[2]));out[i*4+3]=255;}
  return out;}
/* the railway's bed: the game's summer pictures give the line a band a fifth of a cell across (60 m and more), which in
   our pictures read as a broad brown road; ours keeps the middle of it, a bed of some 20 m with soft edges, and the rest
   of the band goes back to the field (a yard, wide in the game's picture, stays wide) */
function bed(M,w,h){const r=Math.max(2,Math.round(w/11)),b=box(M,w,h,r),c=box(M,w,h,Math.max(1,Math.round(w/64))),o=new Float32Array(w*h);
  for(let i=0;i<w*h;i++){const t=Math.max(0,Math.min(1,(b[i]-.66)/.26));o[i]=Math.max(t*t*(3-2*t),Math.min(1,c[i]*1.6));}return o;}   /* the broad bed, and the line itself however thin (the curves' pieces draw it a third as wide) */
/* which way a road or a railway runs at each place of its picture, from its own outline: the structure tensor of the
   outline's slope, gathered over a stretch of the course. n: across the course (unit, per pixel), and how far across the
   middle of the course each place lies (the outline's weighted centre along n), so the rails sit on their bed */
function courseField(M,w,h){const N=w*h,r1=Math.max(1,Math.round(w/48)),r2=Math.max(2,Math.round(w/10)),S=box(M,w,h,r1),xx=new Float32Array(N),xy=new Float32Array(N),yy=new Float32Array(N),
    mx=new Float32Array(N),my=new Float32Array(N);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,gx=S[y*w+Math.min(w-1,x+1)]-S[y*w+Math.max(0,x-1)],gy=S[Math.min(h-1,y+1)*w+x]-S[Math.max(0,y-1)*w+x];
    xx[i]=gx*gx;xy[i]=gx*gy;yy[i]=gy*gy;mx[i]=M[i]*x;my[i]=M[i]*y;}
  const Jxx=box(xx,w,h,r2,1),Jxy=box(xy,w,h,r2,1),Jyy=box(yy,w,h,r2,1),r3=Math.max(r2,Math.round(w/4)),Bm=box(M,w,h,r3,1),Bx=box(mx,w,h,r3,1),By=box(my,w,h,r3,1),nx=new Float32Array(N),ny=new Float32Array(N),across=new Float32Array(N);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,t=.5*Math.atan2(2*Jxy[i],Jxx[i]-Jyy[i]);let cx=Math.cos(t),cy=Math.sin(t);if(cx<0||(cx===0&&cy<0)){cx=-cx;cy=-cy;}
    nx[i]=cx;ny[i]=cy;const m=Bm[i]>1e-4?Bm[i]:1e-4;across[i]=(x-Bx[i]/m)*cx+(y-By[i]/m)*cy;}
  return {nx,ny,across};}
function compose(kind,w,h,o){if(MIXED.has(kind))return composeMixed(kind,w,h,o);const out=new Uint8Array(w*h*4),B=o.base,M=o.mask&&kind==='rail'?bed(o.mask,w,h):o.mask,ring=M?box(M,w,h,2*(o.scale||1)):null,P=o.part||[0,0,1,1];
  const CF=M&&(kind==='rail'||kind==='road')?courseField(o.mask,w,h):null;   /* the ruts and the sleepers follow the course, not the picture's edge */
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;let c=samp(B,P[0]+P[2]*(x+.5)/w,P[1]+P[3]*(y+.5)/h);
    if(M){const a=M[i],e=Math.max(0,ring[i]-a);   /* a: on the feature; e: just beside it (banks, verges, a trench's lip) */
      if(kind==='trench'){const k=1-.55*a;c=c.map(v=>v*k*(1+.12*e));}
      else{let f;if(kind==='river'){const l=(c[0]+c[1]+c[2])/3/128;f=o.water.map(v=>v*(.88+.24*Math.min(1.4,l)));}
        else{const W=o.way,tx=-CF.ny[i],ty=CF.nx[i],along=x*tx+y*ty,u=kind==='rail'?along/w:along/w*4,v=kind==='rail'?.5+CF.across[i]/(h/3):(x*CF.nx[i]+y*CF.ny[i])/h*4;f=samp(W,u,v).map(t=>t*(kind==='road'?.86:1));}   /* a road a shade darker than the dirt it is sampled from */
        const d=kind==='river'?.72:.86;c=c.map((v,j)=>(v*(1-a)+f[j]*a)*(1-e*(1-d)));}}
    out[i*4]=Math.max(0,Math.min(255,c[0]));out[i*4+1]=Math.max(0,Math.min(255,c[1]));out[i*4+2]=Math.max(0,Math.min(255,c[2]));out[i*4+3]=255;}
  return out;}
/* summer is the game's own pictures, all but the railway: its broad brown verge goes back to the game's own grass, and
   the line keeps the bed bed() leaves it */
function verge(px,grass,w,h,gw,gh){const M=bed(mask('rail',px,w,h),w,h),out=new Uint8Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,j=((y%gh)*gw+(x%gw))*4;for(let c=0;c<3;c++)out[i*4+c]=grass[j+c]*(1-M[i])+px[i*4+c]*M[i];out[i*4+3]=255;}return out;}
function summerRails(files,pal){const R=root.RabRB,read=n=>{const sb=files.get(n);if(!sb)return null;const bm=R.bitmap(sb),P=bm.pal||pal,px=new Uint8Array(bm.w*bm.h*4);for(let i=0;i<bm.w*bm.h;i++){const c=bm.px[i]*4;px[i*4]=P[c];px[i*4+1]=P[c+1];px[i*4+2]=P[c+2];px[i*4+3]=255;}return {w:bm.w,h:bm.h,px};};
  const made=new Map(),G=read('generic2.bmp')||read('generic1.bmp');if(!G)return null;
  for(const map of ['baron','rails','coast']){const d=files.get('s'+map+'.dml');if(!d)continue;for(const m of R.materials(d)){const f=m&&m.file&&m.file.toLowerCase();if(!f||made.has(f)||kindOf(f)!=='rail')continue;const s=read(f);if(s)made.set(f,bmp(verge(s.px,G.px,s.w,s.h,G.w,G.h),s.w,s.h));}}
  return made.size?{names:()=>[...made.keys()],has:n=>made.has(String(n).toLowerCase()),get:n=>made.get(String(n).toLowerCase())||null,ours:true,season:'summer'}:null;}
/* winter's rails are our spring ones under frost: the line has to run the whole way along */
function frost(P){const px=new Uint8ClampedArray(P.px.length);for(let i=0;i<px.length;i+=4){const l=.3*P.px[i]+.59*P.px[i+1]+.11*P.px[i+2],v=l*.9+42;px[i]=v-3;px[i+1]=v;px[i+2]=v+6;px[i+3]=255;}return {w:P.w,h:P.h,px};}
/* a true-colour BMP, bottom row first, as rbfiles.js reads a mod's */
function bmp(rgba,w,h){const st=(w*3+3)&~3,b=new Uint8Array(54+st*h),v=new DataView(b.buffer);b[0]=66;b[1]=77;v.setUint32(2,b.length,true);v.setUint32(10,54,true);v.setUint32(14,40,true);
  v.setInt32(18,w,true);v.setInt32(22,h,true);v.setUint16(26,1,true);v.setUint16(28,24,true);v.setUint32(34,st*h,true);
  for(let y=0;y<h;y++){const o=54+(h-1-y)*st;for(let x=0;x<w;x++){const i=(y*w+x)*4;b[o+x*3]=rgba[i+2];b[o+x*3+1]=rgba[i+1];b[o+x*3+2]=rgba[i];}}return b;}

/* ---- on the page ---- */
async function picture(name){const r=await fetch(BASE+name);if(!r.ok)throw new Error(name+' could not be fetched');const bm=await createImageBitmap(await r.blob());
  const c=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(bm.width,bm.height):Object.assign(document.createElement('canvas'),{width:bm.width,height:bm.height});
  const g=c.getContext('2d');g.drawImage(bm,0,0);return {w:bm.width,h:bm.height,px:g.getImageData(0,0,bm.width,bm.height).data};}
const cache=new Map();
function load(season,files,pal){if(season==='summer'&&files){try{return Promise.resolve(summerRails(files,pal));}catch(e){console.warn('The summer railway could not be made: '+e.message);return Promise.resolve(null);}}
  if(!LIST[season]||!files)return Promise.resolve(null);const k=season;if(cache.has(k)&&cache.get(k).files===files)return cache.get(k).p;
  const p=(async()=>{if(typeof fetch==='undefined'||typeof createImageBitmap==='undefined')return null;const R=root.RabRB;
    const kinds=new Map();
    for(const map of ['baron','rails','coast']){const sum=files.get('s'+map+'.dml'),own=files.get(LIST[season].slice(0,1)+map+'.dml');if(!sum||!own)continue;   /* the map's blocks name any of the three */
    const S=R.materials(sum),O=R.materials(own);
    for(let i=0;i<Math.min(S.length,O.length);i++){const s=S[i],o=O[i];if(!s||!o||!s.file||!o.file)continue;const k=kindOf(s.file);if(k&&SETS[k].includes(season)&&!kinds.has(o.file.toLowerCase()))kinds.set(o.file.toLowerCase(),{kind:k,summer:s.file});}}
    if(!kinds.size)return null;
    let meta={};try{const r=await fetch(BASE+'ground.json');if(r.ok)meta=await r.json();}catch(e){}
    const pics={},pic=async f=>pics[f]||(pics[f]=await picture(f+'.jpg'));const need=new Set([...kinds.values()].map(v=>v.kind));
    for(const k of need){await pic(FILE[k==='rail'?'open':k]+'-'+season);   /* the line runs through the same grass as its neighbours */
      if(k==='road'||k==='rail')await pic(FILE[k]+'-'+season+'-way');
      if(MIXED.has(k)&&k!=='aero')await pic('woods-'+season);if(k==='scarred'){await pic('front-'+season);await pic('fields-'+season);}}
    if(season==='winter'&&need.has('rail'))pics['rail-winter-way']=frost(await pic('rail-spring-way'));
    const water=meta['river-'+season]||[60,70,72];
    const made=new Map(),count={};
    for(const [name,{kind,summer}] of kinds){const nth=count[kind]=(count[kind]||0)+1;const sb=files.get(summer);let w=64,h=64,px=null;
      if(sb){try{const bm=R.bitmap(sb);w=bm.w;h=bm.h;const P=bm.pal||pal;px=new Uint8Array(w*h*4);for(let i=0;i<w*h;i++){const c=bm.px[i]*4;px[i*4]=P[c];px[i*4+1]=P[c+1];px[i*4+2]=P[c+2];}}catch(e){px=null;}}
      if(kind!=='village'&&kind!=='wrecked'&&!px)continue;   /* no summer picture to follow: the game's own stays */
      const sc=Math.max(1,Math.min(4,Math.floor(256/Math.max(w,h)))),W=w*sc,H=h*sc,o={part:part(kind,nth),scale:sc,season};   /* ours four times the game's size */
      if(MIXED.has(kind)){const K=masks(px,w,h);for(const f of ['F','W','K','C','rel','L'])K[f]=up(K[f],w,h,W,H,1);
        Object.assign(o,{masks:K,base:pics[(kind==='scarred'&&/sdevas0/i.test(summer)?'fields':FILE[kind])+'-'+season],woods:pics['woods-'+season],front:pics['front-'+season],water});}
      else{Object.assign(o,{base:pics[FILE[kind==='rail'?'open':kind]+'-'+season],way:pics[FILE[kind]+'-'+season+'-way'],water,mask:kind!=='village'&&kind!=='wrecked'?up(mask(kind,px,w,h),w,h,W,H):null});}
      made.set(name,bmp(compose(kind,W,H,o),W,H));}
    return {names:()=>[...made.keys()],has:n=>made.has(String(n).toLowerCase()),get:n=>made.get(String(n).toLowerCase())||null,ours:true,season};})().catch(e=>{console.warn('Our ground for the season could not be made: '+e.message);return null;});
  cache.clear();cache.set(k,{files,p});return p;}   /* the last season asked for, no more */
const api={load,SETS,kindOf,mask,masks,compose,bmp,part,up};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBGround=api;
})(typeof window!=='undefined'?window:globalThis);
