/* Rabblings engine: the city map (M). Our own code.
   The DOS game shows a drawn map (KEMOMAP?.ZZZ, packed in a way not read yet); ours draws the district from above
   from its own floors, with the cab, the garages and the wayfinder's target. As in the game, the arrow keys move
   the wayfinder to the nearest garage that way; Esc goes back to driving. */
(function(root){
'use strict';
const SQ=8;
function mapScene(D,{P,bays,way,setTarget,font,onLeave}){
  /* one colour per square: the average of its floors' textures, darker for walls */
  const M=D.M,pal=D.pal,col=new Uint8Array(M.w*M.h);
  const avg=new Map();const texAvg=k=>{if(avg.has(k))return avg.get(k);let r=0,g=0,b=0;const t=D.floorTex(k).image;const c=t.getContext?t.getContext('2d'):null;
    if(c){const d=c.getImageData(0,0,64,64).data;for(let i=0;i<d.length;i+=4){r+=d[i];g+=d[i+1];b+=d[i+2];}r/=4096;g/=4096;b/=4096;}
    let best=0,bd=1e9;for(let i=1;i<256;i++){const dd=(pal[i*3]-r)**2+(pal[i*3+1]-g)**2+(pal[i*3+2]-b)**2;if(dd<bd){bd=dd;best=i;}}avg.set(k,best);return best;};
  for(let ty=0;ty<M.h;ty++)for(let tx=0;tx<M.w;tx++){const bk=D.B[M.t[ty*M.w+tx]&127];if(!bk||!bk.P.length){col[ty*M.w+tx]=0;continue;}
    const p=bk.P.reduce((a,b)=>b.z<a.z?b:a);col[ty*M.w+tx]=texAvg(p.tex%15);}
  let t=0,sel=-1;const scale=3;
  const pick=(dx,dz)=>{const ang=Math.atan2(dx,dz);let best=null,bd=1e9;for(const b of bays){const vx=b.x-P.x,vz=b.z-P.z,a=Math.atan2(vx,vz);let da=Math.abs(((a-ang)+3*Math.PI)%(2*Math.PI)-Math.PI);
      if(da>Math.PI/4)continue;const d=Math.hypot(vx,vz);if(d<bd){bd=d;best=b;}}if(best){setTarget(best);sel=bays.indexOf(best);}};
  return {name:'map',
    tick(dt){t+=dt;},
    draw(S){S.setPal(pal);S.clear(0);const cx=P.x/SQ,cz=P.z/SQ;
      for(let y=0;y<200;y++)for(let x=0;x<320;x++){const tx=Math.floor(cx+(x-160)/scale),ty=Math.floor(cz+(y-100)/scale);if(tx<0||ty<0||tx>=M.w||ty>=M.h)continue;S.px[y*320+x]=col[ty*M.w+tx];}
      const dot=(x,z,c,r=1)=>{const sx=Math.round(160+(x/SQ-cx)*scale),sy=Math.round(100+(z/SQ-cz)*scale);S.rect(sx-r,sy-r,2*r+1,2*r+1,c);};
      const bright=(r,g,b)=>{let best=0,bd=1e9;for(let i=1;i<256;i++){const dd=(pal[i*3]-r)**2+(pal[i*3+1]-g)**2+(pal[i*3+2]-b)**2;if(dd<bd){bd=dd;best=i;}}return best;};
      const W=bright(255,255,255),R=bright(255,40,40),Y=bright(255,220,0),G=bright(60,255,60),B=bright(80,140,255);
      for(const b of bays)dot(b.x,b.z,b.kind==='weapon'?R:b.kind==='repair'?B:Y,1);
      const w=way();if(w.target)dot(w.target.x,w.target.z,G,2);
      if(Math.floor(t*3)%2===0)dot(P.x,P.z,W,2);
      if(font){S.text(font,'MAP',4,4);S.text(font,'ARROWS: WAYFINDER   ESC: BACK',4,190);}
      S.bright=Math.min(1,t/0.3);},
    key(e){if(e.code==='ArrowUp')pick(0,-1);else if(e.code==='ArrowDown')pick(0,1);else if(e.code==='ArrowLeft')pick(-1,0);else if(e.code==='ArrowRight')pick(1,0);
      else if(e.code==='Escape'||e.code==='KeyM')onLeave();}};}
const api={mapScene};
if(typeof module!=='undefined')module.exports=api;else root.QMAP=api;
})(typeof window!=='undefined'?window:globalThis);
