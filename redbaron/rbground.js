/* Rabblings Engine: Red Baron 3D, our own ground for the seasons (the Rabblings side of the look's Ground option). Our own
   code and our own pictures (redbaron/art/ground/, made with Gemini for us: redbaron/art/README.md).

     RabRBGround.load(season, files, pal) -> Promise of a layer {names(), has(name), get(name)} for RabRB.layers, laid over
                                     the Promised Land fill-in (rbpl.js) for 'fall', 'winter' or 'spring', or null
     RabRBGround.SETS                which of our pictures there are, by kind and season
     RabRBGround.kindOf(name)        the kind of ground a picture of the game's summer list is: village, road, river, rail,
                                     trench, wrecked (the front's churned land), or null for one we have nothing for
     RabRBGround.mask(kind, rgba, w, h)   where a summer picture's road, river, rails or trench lines are: 0 to 1 a pixel
     RabRBGround.compose(kind, w, h, {base, way, water, mask, part})   a picture of ours for one of the game's: RGBA
     RabRBGround.part(kind, n)       which part of our picture the kind's nth picture takes
     RabRBGround.bmp(rgba, w, h)     the same as a true-colour BMP, as the ground's reader (rbfiles.js) takes it

   The game's ground is a set of square pictures, one a cell of the map, and the map says which goes where: its roads,
   rivers and rails run from one cell's picture into the next. Our pictures cannot know those courses, so:
     village, wrecked   our picture, whole, in the game's picture's place
     road, river, rail  a field of ours, with the road, the water or the rails laid where the game's summer picture of the
                        same place has them (found from its colours in the player's own copy), in our surface or colour
     trench             our wrecked ground, the game's trench lines from its summer picture cut into it
   The season's list and the summer list name their pictures in the same order (sbaron.dml, fbaron.dml, wbaron.dml), so the
   summer picture of a season's picture is the one at the same place. What we have no picture for stays the fill-in. */
(function(root){
'use strict';
/* our pictures, by kind and season (tools/redbaron_art.py cuts them; G1 to G3, the open land, fields and woods, and the
   aerodromes and the winter and autumn villages are not made yet) */
const SETS={village:['spring'],road:['fall','winter','spring'],river:['fall','winter','spring'],rail:['winter'],trench:['fall','winter','spring'],wrecked:['fall','winter','spring']};
const FILE={village:'village',road:'road',river:'river',rail:'rail',trench:'front',wrecked:'front'};
const LIST={fall:'fbaron',winter:'wbaron',spring:'sbaron'};
/* the game's summer pictures by kind (sbaron.dml): river5 is woods with streams through them, and stays the fill-in */
function kindOf(n){n=String(n).toLowerCase().replace(/\.bmp$/,'');
  if(/^villag/.test(n))return 'village';if(/^road\d/.test(n))return 'road';if(/^(rivera\d|river[346])$/.test(n))return 'river';if(/^srail/.test(n))return 'rail';
  if(/^trench\d/.test(n))return 'trench';if(n==='nomansla'||n==='sdevas4')return 'wrecked';return null;}
const BASE=(()=>{try{const s=root.document&&[...document.scripts].find(x=>/rbground\.js/.test(x.src));if(s)return s.src.replace(/[^/]*$/,'')+'art/ground/';}catch(e){}return 'art/ground/';})();

/* ---- where the features are on a summer picture ---- */
const box=(m,w,h,r)=>{const o=new Float32Array(w*h),t=new Float32Array(w*h);   /* a box blur of radius r, wrapping round the picture's edges as the ground's cells do */
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let s=0;for(let k=-r;k<=r;k++)s+=m[y*w+((x+k+w)%w)];t[y*w+x]=s/(2*r+1);}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let s=0;for(let k=-r;k<=r;k++)s+=t[((y+k+h)%h)*w+x];o[y*w+x]=s/(2*r+1);}return o;};
function mask(kind,px,w,h){const m=new Float32Array(w*h),L=new Float32Array(w*h);
  for(let i=0;i<w*h;i++){const r=px[i*4],g=px[i*4+1],b=px[i*4+2];L[i]=.3*r+.59*g+.11*b;
    m[i]=kind==='river'?(b>r+6&&b>g-12?1:0):kind==='road'?(r>g+3&&L[i]>60?1:0):kind==='rail'?(r>=g-4?1:0):0;}
  if(kind==='trench'){const bl=box(L,w,h,4);for(let i=0;i<w*h;i++)m[i]=L[i]<bl[i]*.72?1:0;}
  /* the odd stray pixel of a picture's speckle is not a road: a pixel counts where most of its neighbours agree */
  const n=box(m,w,h,1),keep=kind==='rail'?.5:kind==='trench'?.34:.4;for(let i=0;i<w*h;i++)m[i]=n[i]>=keep?1:0;
  return box(m,w,h,1);}
/* ---- our picture for one of the game's ---- */
/* the part of our picture a game picture takes: [left, top, width, height] as shares of it. A village or the wrecked ground
   is a whole stretch of land in our picture, so each of the game's pictures of it takes its own part, at about the size of
   land that picture covers (313 m a village's or a trench's cell, 626 m the open wrecked ground's) */
const PART={village:.32,trench:.34,wrecked:.5};
function part(kind,i){const s=PART[kind];if(!s)return [0,0,1,1];const k=i*0.6180339887%1,j=i*0.7548776662%1;   /* spread over the picture, a different part each */
  return kind==='village'?[.18+k*(.64-s),.18+j*(.64-s),s,s]:[k,j,s,s];}   /* the village's houses are in the middle of its picture */
const samp=(P,x,y)=>{const X=((Math.floor(x*P.w)%P.w)+P.w)%P.w,Y=((Math.floor(y*P.h)%P.h)+P.h)%P.h,i=(Y*P.w+X)*4;return [P.px[i],P.px[i+1],P.px[i+2]];};
function compose(kind,w,h,o){const out=new Uint8Array(w*h*4),B=o.base,M=o.mask,ring=M?box(M,w,h,2):null,P=o.part||[0,0,1,1];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;let c=samp(B,P[0]+P[2]*(x+.5)/w,P[1]+P[3]*(y+.5)/h);
    if(M){const a=M[i],e=Math.max(0,ring[i]-a);   /* a: on the feature; e: just beside it (banks, verges, a trench's lip) */
      if(kind==='trench'){const k=1-.55*a;c=c.map(v=>v*k*(1+.12*e));}
      else{let f;if(kind==='river'){const l=(c[0]+c[1]+c[2])/3/128;f=o.water.map(v=>v*(.88+.24*Math.min(1.4,l)));}
        else{const W=o.way,u=kind==='rail'?x/w:x/w*4,v=kind==='rail'?y/h*3:y/h*4;f=samp(W,u,v).map(t=>t*(kind==='road'?.86:1));}   /* a road a shade darker than the dirt it is sampled from */
        const d=kind==='river'?.72:.86;c=c.map((v,j)=>(v*(1-a)+f[j]*a)*(1-e*(1-d)));}}
    out[i*4]=Math.max(0,Math.min(255,c[0]));out[i*4+1]=Math.max(0,Math.min(255,c[1]));out[i*4+2]=Math.max(0,Math.min(255,c[2]));out[i*4+3]=255;}
  return out;}
/* a true-colour BMP, bottom row first, as rbfiles.js reads a mod's */
function bmp(rgba,w,h){const st=(w*3+3)&~3,b=new Uint8Array(54+st*h),v=new DataView(b.buffer);b[0]=66;b[1]=77;v.setUint32(2,b.length,true);v.setUint32(10,54,true);v.setUint32(14,40,true);
  v.setInt32(18,w,true);v.setInt32(22,h,true);v.setUint16(26,1,true);v.setUint16(28,24,true);v.setUint32(34,st*h,true);
  for(let y=0;y<h;y++){const o=54+(h-1-y)*st;for(let x=0;x<w;x++){const i=(y*w+x)*4;b[o+x*3]=rgba[i+2];b[o+x*3+1]=rgba[i+1];b[o+x*3+2]=rgba[i];}}return b;}

/* ---- on the page ---- */
async function picture(name){const r=await fetch(BASE+name);if(!r.ok)throw new Error(name+' could not be fetched');const bm=await createImageBitmap(await r.blob());
  const c=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(bm.width,bm.height):Object.assign(document.createElement('canvas'),{width:bm.width,height:bm.height});
  const g=c.getContext('2d');g.drawImage(bm,0,0);return {w:bm.width,h:bm.height,px:g.getImageData(0,0,bm.width,bm.height).data};}
const cache=new Map();
function load(season,files,pal){if(!LIST[season]||!files)return Promise.resolve(null);const k=season;if(cache.has(k)&&cache.get(k).files===files)return cache.get(k).p;
  const p=(async()=>{if(typeof fetch==='undefined'||typeof createImageBitmap==='undefined')return null;const R=root.RabRB;
    const sum=files.get('sbaron.dml'),own=files.get(LIST[season]+'.dml');if(!sum||!own)return null;
    const S=R.materials(sum),O=R.materials(own),kinds=new Map();
    for(let i=0;i<Math.min(S.length,O.length);i++){const s=S[i],o=O[i];if(!s||!o||!s.file||!o.file)continue;const k=kindOf(s.file);if(k&&SETS[k].includes(season)&&!kinds.has(o.file.toLowerCase()))kinds.set(o.file.toLowerCase(),{kind:k,summer:s.file});}
    if(!kinds.size)return null;
    let meta={};try{const r=await fetch(BASE+'ground.json');if(r.ok)meta=await r.json();}catch(e){}
    const pics={};const need=new Set([...kinds.values()].map(v=>v.kind));
    for(const k of need){const f=FILE[k]+'-'+season;pics[k]={base:await picture(f+'.jpg')};if(k==='road'||k==='rail')pics[k].way=await picture(f+'-way.jpg');if(k==='river')pics[k].water=meta['river-'+season]||[60,70,72];}
    const made=new Map(),count={};
    for(const [name,{kind,summer}] of kinds){const nth=count[kind]=(count[kind]||0)+1;const sb=files.get(summer);let w=256,h=256,M=null;
      if(sb){try{const bm=R.bitmap(sb);w=bm.w;h=bm.h;if(kind!=='village'&&kind!=='wrecked'){const P=bm.pal||pal,px=new Uint8Array(w*h*4);for(let i=0;i<w*h;i++){const c=bm.px[i]*4;px[i*4]=P[c];px[i*4+1]=P[c+1];px[i*4+2]=P[c+2];}M=mask(kind,px,w,h);}}catch(e){M=null;}}
      if(kind!=='village'&&kind!=='wrecked'&&!M)continue;   /* no summer picture to follow: the fill-in stays */
      const P=pics[kind];made.set(name,bmp(compose(kind,w,h,{base:P.base,way:P.way,water:P.water,mask:M,part:part(kind,nth)}),w,h));}
    return {names:()=>[...made.keys()],has:n=>made.has(String(n).toLowerCase()),get:n=>made.get(String(n).toLowerCase())||null,ours:true,season};})().catch(e=>{console.warn('Our ground for the season could not be made: '+e.message);return null;});
  cache.set(k,{files,p});return p;}
const api={load,SETS,kindOf,mask,compose,bmp,part};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBGround=api;
})(typeof window!=='undefined'?window:globalThis);
