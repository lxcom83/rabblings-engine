/* Rabblings Engine: Red Baron 3D in the air. Our own code.

     RabRBFly.terrain(THREE, files, map, {pal, season}) -> {group, heightAt(x, z), size: [w, d], centre: [x, z]}
     RabRBFly.specs(bytes)                   -> [{top, cruise, climb} per plane]   Acspecs.dat: top and cruise speed in mph,
                                                climb in feet a minute (fields 5, 6 and 7 of each 156-byte record)
     RabRBFly.plane(spec)                     -> a flying plane: {pos, quat, speed, throttle, step(dt, input, groundAt), ...}

   The world here is in metres: x east, y up, z south; the map's rows run from the south, so its row r is at z = -r cells. The game's shapes are 26.2 units to the metre; its maps are the
   same units, a block 2^18 of them, a level 4 cell 8192 (313 m), and a height step 32 (1.22 m): the last is our reading
   and may be wrong.
   The flight is ours, not the game's yet: speed along the nose follows thrust, drag and the climb or dive; the nose
   turns by the stick, the rudder and, when banked, the lift; below the stall the nose drops. Each plane's top speed,
   cruise and climb are its own from Acspecs.dat. The game's own flight model (FMPARAMS.DAT) is still to be read. */
(function(root){
'use strict';
const UNIT=26.2,STEP=32/UNIT;
function terrain(THREE,files,map,o){const R=root.RabRB||require('./rbfiles.js');const L=4,g=map.grid(L),g3=map.grid(3),cell=g.cell/UNIT;
  const season=o.season||'s',ok=map.lists.filter(n=>files.has(n+'.dml')&&!/rails/.test(n)),base=ok.find(n=>n[0]===season)||ok[0]||'sbaron';   /* the island names a list the game does not have (multi2) */
  const list=files.has(base+'.dml')?R.materials(files.get(base+'.dml')):[];
  const W=g.n+1,H=(x,y)=>g.h[y*W+x]*STEP;
  const tex=new Map();function texture(name){if(tex.has(name))return tex.get(name);let t=null;const b=files.get(name);
    if(b){const bm=R.bitmap(b),P=bm.pal||o.pal,img=new Uint8Array(bm.w*bm.h*4);for(let i=0;i<bm.w*bm.h;i++){const c=bm.px[i];img[i*4]=P[c*4];img[i*4+1]=P[c*4+1];img[i*4+2]=P[c*4+2];img[i*4+3]=255;}
      t=new THREE.DataTexture(img,bm.w,bm.h,THREE.RGBAFormat);t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;if('encoding' in t&&THREE.sRGBEncoding)t.encoding=THREE.sRGBEncoding;}
    tex.set(name,t);return t;}
  /* cells grouped by picture; each cell two triangles, its picture turned a quarter at a time as the material says */
  const by=new Map();const put=(file)=>{if(!by.has(file))by.set(file,{p:[],uv:[],n:[]});return by.get(file);};
  const ROT=[[0,0,1,0,1,1,0,1],[1,0,1,1,0,1,0,0],[1,1,0,1,0,0,1,0],[0,1,0,0,1,0,1,1]];   /* tl tr br bl, turned */
  for(let y=0;y<g.nd;y++)for(let x=0;x<g.n;x++){let mi=g.m[y*g.n+x],part=null;
      if(mi===255){mi=g3.m[(y>>1)*g3.n+(x>>1)];part=[x&1,y&1];}
      const md=list[mi];const file=md&&md.kind==='bitmap'?md.file:'generic1.bmp';const r=mi&3,q=ROT[r],G=put(file);
      const c=[[x,y],[x+1,y],[x+1,y+1],[x,y+1]].map(([cx,cy])=>[cx*cell,H(cx,cy),-cy*cell]);   /* rows run south to north: north is -z, as the game's y is */
      let uv=[[q[0],1-q[1]],[q[2],1-q[3]],[q[4],1-q[5]],[q[6],1-q[7]]];   /* the picture's rows run the other way to the map's: measured by how well neighbours meet at their edges */
      if(part){/* a quarter of the coarser cell's picture: map our corner to the place in the turned picture */
        const s=(u,v)=>{const U=(part[0]+u)/2,V=(part[1]+v)/2;/* bilinear over the four turned corners */
          return [uv[0][0]*(1-U)*(1-V)+uv[1][0]*U*(1-V)+uv[2][0]*U*V+uv[3][0]*(1-U)*V,uv[0][1]*(1-U)*(1-V)+uv[1][1]*U*(1-V)+uv[2][1]*U*V+uv[3][1]*(1-U)*V];};
        uv=[s(0,0),s(1,0),s(1,1),s(0,1)];}
      for(const k of [0,1,2,0,2,3]){G.p.push(...c[k]);G.uv.push(...uv[k]);}}
  const group=new THREE.Group();
  for(const [file,G] of by){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(G.p,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(G.uv,2));geo.computeVertexNormals();
    const t=texture(file);const mesh=new THREE.Mesh(geo,new THREE.MeshLambertMaterial(t?{map:t}:{color:0x667744}));mesh.userData.file=file;group.add(mesh);}
  const size=[g.n*cell,g.nd*cell];
  function heightAt(x,z){const fx=x/cell,fz=-z/cell;if(fx<0||fz<0||fx>=g.n||fz>=g.nd)return 0;const ix=fx|0,iz=fz|0,u=fx-ix,v=fz-iz;
    const a=H(ix,iz),b=H(ix+1,iz),c=H(ix+1,iz+1),d=H(ix,iz+1);return u+v<1?a+(b-a)*u+(d-a)*v:c+(d-c)*(1-u)+(b-c)*(1-v);}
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
  /* the middles of the aerodrome fields, so each aerodrome can sit on its own field and not a cell off it */
  const seen=new Uint8Array(g.n*g.nd),fields=[];
  for(let i=0;i<aero.length;i++){if(!aero[i]||seen[i])continue;const st=[i];seen[i]=1;let sx=0,sy=0,c=0;
    while(st.length){const j=st.pop(),x=j%g.n,y=(j/g.n)|0;sx+=x+.5;sy+=y+.5;c++;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const X=x+dx,Y=y+dy,k=Y*g.n+X;if(X>=0&&Y>=0&&X<g.n&&Y<g.nd&&aero[k]&&!seen[k]){seen[k]=1;st.push(k);}}}
    fields.push([sx/c,sy/c,c]);}
  return best&&{kx,ky,bx:best.bx,by:best.by,matched:best.score,of:ads.length,fields};}

function specs(bytes){const b=bytes,out=[],F=(o)=>new DataView(b.buffer,b.byteOffset+o,4).getFloat32(0,true),I=o=>new DataView(b.buffer,b.byteOffset+o,4).getInt32(0,true);
  const n=I(20)&0xffff,size=(I(20)>>>16)&0xffff||156;for(let r=0;r<n&&100+(r+1)*size<=b.length;r++){const o=100+r*size;out.push({top:F(o+20),cruise:F(o+24),climb:F(o+28),raw4:F(o+16)});}return out;}

const MPH=0.44704,FPM=0.00508,G=9.81;
function plane(spec){spec=spec||{top:110,cruise:90,climb:1000};
  const vmax=Math.max(30,spec.top*MPH),vc=Math.max(vmax*.5,Math.min(vmax*.95,spec.cruise*MPH)),rc=Math.max(1,spec.climb*FPM);
  const C=rc*G/(vc*(vmax*vmax-vc*vc)),A=C*vmax*vmax,vstall=vmax*.42;
  const P={pos:new (root.THREE?root.THREE.Vector3:Object)(),speed:vc,throttle:.8,vmax,vstall,crashed:false,onGround:false,
    quat:null,vel:null,
    /* input: {pitch -1..1 (pull back is up), roll -1..1 (right), yaw -1..1, throttle 0..1} */
    step(dt,inp,groundAt){const T=root.THREE;if(P.crashed)return;const q=P.quat,fwd=new T.Vector3(0,0,-1).applyQuaternion(q),up=new T.Vector3(0,1,0).applyQuaternion(q),right=new T.Vector3(1,0,0).applyQuaternion(q);
      P.throttle=Math.max(0,Math.min(1,inp.throttle));const v=P.speed,ctrl=Math.min(1,v/vc),sin=fwd.y;
      /* speed: thrust less drag less the slope's share of gravity */
      P.speed=Math.max(0,v+(P.throttle*A-C*v*v-G*sin)*dt);
      /* turning: stick and rudder, weaker when slow; the lift turns a banked plane and holds the nose up if fast enough */
      const bank=Math.asin(Math.max(-1,Math.min(1,right.y))),lift=Math.min(1.25,(v/vstall)*(v/vstall)*.55);
      const pr=(inp.pitch*1.25*ctrl)+(lift*Math.cos(bank)-up.y)*G/Math.max(15,v)*0;   /* level flight is held by the lift */
      const sag=v<vstall?(1-v/vstall)*1.2:0;   /* the stall: the nose falls */
      const rr=inp.roll*2.2*ctrl,yr=inp.yaw*.45*ctrl;
      const turnRate=G*Math.tan(Math.max(-1.2,Math.min(1.2,bank)))/Math.max(15,v)*Math.min(1,lift);   /* a banked plane turns */
      const dq=new T.Quaternion();
      dq.setFromAxisAngle(right,(pr-sag*Math.max(0,fwd.y+.6))*dt);q.premultiply(dq);
      dq.setFromAxisAngle(fwd,rr*dt);q.premultiply(dq);
      dq.setFromAxisAngle(up,yr*dt);q.premultiply(dq);
      dq.setFromAxisAngle(new T.Vector3(0,1,0),turnRate*dt);q.premultiply(dq);
      q.normalize();
      const f2=new T.Vector3(0,0,-1).applyQuaternion(q);let vy=0;if(v<vstall)vy=-(1-v/vstall)*8;   /* sinking when stalled */
      P.pos.addScaledVector(f2,P.speed*dt);P.pos.y+=vy*dt;
      const gh=groundAt?groundAt(P.pos.x,P.pos.z):0;if(P.pos.y<gh+1.5){P.pos.y=gh+1.5;if(P.speed>vstall*.7||f2.y<-.15)P.crashed=true;else{P.onGround=true;P.speed*=Math.pow(.6,dt);}}else P.onGround=false;}};
  return P;}
const api={terrain,fitGeo,specs,plane,UNIT,STEP};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBFly=api;
})(typeof window!=='undefined'?window:globalThis);
