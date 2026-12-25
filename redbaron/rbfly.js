/* Rabblings Engine: Red Baron 3D in the air. Our own code.

     RabRBFly.terrain(THREE, files, map, {pal, season}) -> {group, heightAt(x, z), size: [w, d], centre: [x, z]}
     RabRBFly.specs(bytes)                   -> [{top, cruise, climb} per plane]   Acspecs.dat: top and cruise speed in mph,
                                                climb in feet a minute (fields 5, 6 and 7 of each 156-byte record)
     RabRBFly.plane(spec)                     -> the shared flying plane (flight/plane.js)

   The world here is in metres: x east, y up, z south; the map's rows run from the south, so its row r is at z = -r cells. The game's shapes are 26.2 units to the metre; its maps are the
   same units, a block 2^18 of them, a level 4 cell 8192 (313 m), and a height step 32 (1.22 m): the last is our reading
   and may be wrong.
   The ground mesh is the shared one (flight/ground.js), and so is the flight (flight/plane.js). The flight is ours, not the game's yet: speed along the nose follows thrust, drag and the climb or dive; the nose
   turns by the stick, the rudder and, when banked, the lift; below the stall the nose drops. Each plane's top speed,
   cruise and climb are its own from Acspecs.dat. The game's own flight model (FMPARAMS.DAT) is still to be read. */
(function(root){
'use strict';
const UNIT=26.2,STEP=32/UNIT;
/* the map's heights are not even steps: the ground stands at h*h/13.96 feet for a stored height h. Found from the
   landmarks, each of which carries its own ground height in feet (lndmrks*.dat, the float at 16): over the Marne,
   Verdun and Alsace maps h*h/feet is 13.96 for half of them and 13 to 17 for most. So low ground is near what an even
   step gave, and the hills rise as they should: the Vosges to about 1,300 m. */
const HK=.3048/13.96,heightOf=h=>h*h*HK;
function terrain(THREE,files,map,o){const R=root.RabRB||require('./rbfiles.js');const L=4,g=map.grid(L),g3=map.grid(3),cell=g.cell/UNIT;
  const season=o.season||'s',ok=map.lists.filter(n=>files.has(n+'.dml')&&!/rails/.test(n)),base=ok.find(n=>n[0]===season)||ok[0]||'sbaron';   /* the island names a list the game does not have (multi2) */
  const list=files.has(base+'.dml')?R.materials(files.get(base+'.dml')):[];
  const W=g.n+1,H=(x,y)=>heightOf(g.h[y*W+x]);
  const tex=new Map();function texture(name){if(tex.has(name))return tex.get(name);let t=null;const b=files.get(name);
    if(b){const bm=R.bitmap(b),P=bm.pal||o.pal,img=new Uint8Array(bm.w*bm.h*4);for(let i=0;i<bm.w*bm.h;i++){const c=bm.px[i];img[i*4]=P[c*4];img[i*4+1]=P[c*4+1];img[i*4+2]=P[c*4+2];img[i*4+3]=255;}
      t=new THREE.DataTexture(img,bm.w,bm.h,THREE.RGBAFormat);t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;if('encoding' in t&&THREE.sRGBEncoding)t.encoding=THREE.sRGBEncoding;}
    tex.set(name,t);return t;}
  const ROT=[[0,0,1,0,1,1,0,1],[1,0,1,1,0,1,0,0],[1,1,0,1,0,0,1,0],[0,1,0,0,1,0,1,1]];   /* tl tr br bl, turned */
  function square(x,y){let mi=g.m[y*g.n+x],part=null;
      if(mi===255){mi=g3.m[(y>>1)*g3.n+(x>>1)];part=[x&1,y&1];}
      const md=list[mi];const file=md&&md.kind==='bitmap'?md.file:'generic1.bmp';const q=ROT[mi&3];
      let uv=[[q[0],1-q[1]],[q[2],1-q[3]],[q[4],1-q[5]],[q[6],1-q[7]]];   /* the picture's rows run the other way to the map's: measured by how well neighbours meet at their edges */
      if(part){/* a quarter of the coarser cell's picture: map our corner to the place in the turned picture */
        const s=(u,v)=>{const U=(part[0]+u)/2,V=(part[1]+v)/2;
          return [uv[0][0]*(1-U)*(1-V)+uv[1][0]*U*(1-V)+uv[2][0]*U*V+uv[3][0]*(1-U)*V,uv[0][1]*(1-U)*(1-V)+uv[1][1]*U*(1-V)+uv[2][1]*U*V+uv[3][1]*(1-U)*V];};
        uv=[s(0,0),s(1,0),s(1,1),s(0,1)];}
      return {key:file,uv};}
  const GR=root.RabFlyGround||require('../flight/ground.js'),built=GR.build(THREE,{n:g.n,nd:g.nd,cell,height:H,square,texture}),{group,heightAt,size}=built;
  return {group,heightAt,size,centre:[size[0]/2,-size[1]/2],cell,season:base,
    /* where a place of the given latitude and longitude lies, from the map's own landmarks (lndmrks*.dat) and its aerodromes */
    place(lat,lon,field){if(!o.geo)return null;const g=o.geo;let x=g.kx*lon+g.bx,y=g.ky*lat+g.by;
      if(field&&g.fields){let bd=9,b=null;for(const f of g.fields){const d=(f[0]-x)**2+(f[1]-y)**2;if(d<bd){bd=d;b=f;}}if(b){x=b[0];y=b[1];}}   /* within 3 cells: onto the field itself */
      return [x*cell,-y*cell];}};}

/* Where the map lies on the globe. The landmarks give latitude and longitude; a map cell is 8192 units (313 m), so the scale
   is the globe's own at the map's middle latitude, and only the corner is unknown. It is found by putting the most
   aerodromes on the map's own aerodrome ground (pictures whose names hold 'aero'), to within 2.5 cells. */
function fitGeo(map,files,marks){const R=root.RabRB||require('./rbfiles.js');const g=map.grid(4),g3=map.grid(3),cellM=g.cell/UNIT;
  const list=map.lists.filter(n=>!/rails/.test(n)&&files.has(n+'.dml')).map(n=>R.materials(files.get(n+'.dml')))[0]||[];
  const aero=new Uint8Array(g.n*g.nd);let count=0;for(let y=0;y<g.nd;y++)for(let x=0;x<g.n;x++){let mi=g.m[y*g.n+x];if(mi===255)mi=g3.m[(y>>1)*g3.n+(x>>1)];const md=list[mi];if(md&&md.file&&/aero/.test(md.file)){aero[y*g.n+x]=1;count++;}}
  const ads=marks.filter(m=>m.kind==='aerodrome');if(!ads.length||!count)return null;const lat=marks.reduce((a,m)=>a+m.lat,0)/marks.length;
  const kx=111320*Math.cos(lat*Math.PI/180)/cellM,ky=111132/cellM;
  const near=(x,y)=>{const ix=Math.floor(x),iy=Math.floor(y);for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const X=ix+dx,Y=iy+dy;if(X>=0&&Y>=0&&X<g.n&&Y<g.nd&&aero[Y*g.n+X])return 1;}return 0;};
  let best=null;const tried=new Set();
  for(let y=0;y<g.nd;y+=2)for(let x=0;x<g.n;x+=2){if(!aero[y*g.n+x])continue;for(const a of ads){const bx=Math.round(x+.5-kx*a.lon),by=Math.round(y+.5-ky*a.lat),key=bx+','+by;if(tried.has(key))continue;tried.add(key);
      let sc=0;for(const b of ads)sc+=near(kx*b.lon+bx,ky*b.lat+by);if(!best||sc>best.score)best={score:sc,bx,by};}}
  /* then the landmarks' own ground heights pull the fit the last cell or two: the offset, in quarter cells near the
     aerodromes' answer, under which the most landmarks find the ground at the height they say (within 4 steps) */
  if(best){const W=g.n+1,hAt=(x,y)=>{const ix=Math.floor(x),iy=Math.floor(y);if(ix<0||iy<0||ix>=g.n||iy>=g.nd)return -1;const u=x-ix,v=y-iy,h=(X,Y)=>g.h[Y*W+X];
      return h(ix,iy)*(1-u)*(1-v)+h(ix+1,iy)*u*(1-v)+h(ix+1,iy+1)*u*v+h(ix,iy+1)*(1-u)*v;};
    /* a landmark's height in feet as a stored step, by the map's own table of heights */
    const HT=map.heights,stepOf=ft=>{const u=ft*.3048*UNIT;if(!HT)return Math.sqrt(ft*13.96);let i=1;while(i<255&&HT[i]<u)i++;const a=HT[i-1],b=HT[i];return b>a?i-1+(u-a)/(b-a):i;};
    const tall=marks.filter(m=>m.a>0),agree=(bx,by)=>{let n=0;for(const m of tall){const h=hAt(kx*m.lon+bx,ky*m.lat+by);if(h>=0&&Math.abs(h-stepOf(m.a))<4)n++;}return n;};
    const aeroAt=(bx,by)=>{let sc=0;for(const b of ads)sc+=near(kx*b.lon+bx,ky*b.lat+by);return sc;},worth=(bx,by)=>{const h=agree(bx,by);return {h,v:h+aeroAt(bx,by)*8};};   /* an aerodrome on its field counts as eight landmarks at their heights */
    let bb={...worth(best.bx,best.by),bx:best.bx,by:best.by};
    for(let dy=-3;dy<=3;dy+=.25)for(let dx=-3;dx<=3;dx+=.25){const w=worth(best.bx+dx,best.by+dy);if(w.v>bb.v)bb={...w,bx:best.bx+dx,by:best.by+dy};}
    best.bx=bb.bx;best.by=bb.by;best.heights=bb.h;best.tall=tall.length;
    let sc=0;for(const b of ads)sc+=near(kx*b.lon+best.bx,ky*b.lat+best.by);best.score=sc;}
  /* the middles of the aerodrome fields, so each aerodrome can sit on its own field and not a cell off it */
  const seen=new Uint8Array(g.n*g.nd),fields=[];
  for(let i=0;i<aero.length;i++){if(!aero[i]||seen[i])continue;const st=[i];seen[i]=1;let sx=0,sy=0,c=0;
    while(st.length){const j=st.pop(),x=j%g.n,y=(j/g.n)|0;sx+=x+.5;sy+=y+.5;c++;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const X=x+dx,Y=y+dy,k=Y*g.n+X;if(X>=0&&Y>=0&&X<g.n&&Y<g.nd&&aero[k]&&!seen[k]){seen[k]=1;st.push(k);}}}
    fields.push([sx/c,sy/c,c]);}
  return best&&{kx,ky,bx:best.bx,by:best.by,matched:best.score,of:ads.length,heights:best.heights,tall:best.tall,fields};}

function specs(bytes){const b=bytes,out=[],F=(o)=>new DataView(b.buffer,b.byteOffset+o,4).getFloat32(0,true),I=o=>new DataView(b.buffer,b.byteOffset+o,4).getInt32(0,true);
  const n=I(20)&0xffff,size=(I(20)>>>16)&0xffff||156;for(let r=0;r<n&&100+(r+1)*size<=b.length;r++){const o=100+r*size;out.push({top:F(o+20),cruise:F(o+24),climb:F(o+28),raw4:F(o+16)});}return out;}

const PLANE=root.RabFlyPlane||require('../flight/plane.js'),plane=PLANE.plane;
/* FMPARAMS.DAT (48 records of 244 bytes from byte 100): per plane, our reading of some of its floats: the roll rate at 36 and
   the pitch rate at 40 (about 10 for an ordinary scout: the Fokker D.VII 13, the Spad VII 6), the rudder at 116 (the Camel 28,
   most 15 to 17), the engine's horsepower at 168 and the loaded weight in pounds at 208. Planes the game does not fly are 0. */
function handling(bytes){const b=bytes,F=o=>new DataView(b.buffer,b.byteOffset+o,4).getFloat32(0,true),out=[];
  for(let r=0;100+(r+1)*244<=b.length&&r<64;r++){const o=100+r*244,roll=F(o+36),pitch=F(o+40),yaw=F(o+116);
    out.push(roll>0&&pitch>0?{roll:roll/10,pitch:pitch/10,yaw:yaw>0?yaw/16:1,hp:F(o+168),weight:F(o+208)}:null);}
  return out;}
const api={terrain,fitGeo,specs,handling,plane,UNIT,STEP,heightOf};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBFly=api;
})(typeof window!=='undefined'?window:globalThis);
