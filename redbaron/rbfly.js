/* Rabblings Engine: Red Baron 3D in the air. Our own code.

     RabRBFly.terrain(THREE, files, map, {pal, season}) -> {group, heightAt(x, z), size: [w, d], centre: [x, z], land}
     RabRBFly.ground(files, map, {pal, season})          -> the map as flight/land.js wants it (heights, pictures, the finer levels)
     RabRBFly.specs(bytes)                   -> [{top, cruise, climb} per plane]   Acspecs.dat: top and cruise speed in mph,
                                                climb in feet a minute (fields 5, 6 and 7 of each 156-byte record)
     RabRBFly.flight(bytes)                  -> [per plane, the flight model's record: wing, tail, fin, body, engine, prop, weight...]
     RabRBFly.airfoil(bytes)                 -> a wing section's lift and moment tables (wingj001.dat and the rest, in rb.vol)
     RabRBFly.flightSpecs(acspecs, fmparams, files) -> [per plane, the spec the shared plane flies by]
     RabRBFly.plane(spec)                     -> the shared flying plane (flight/plane.js)

   The world here is in metres: x east, y up, z south; the map's rows run from the south, so its row r is at z = -r cells. The game's shapes are 26.2 units to the metre; its maps are the
   same units, a block 2^18 of them, a level 4 cell 8192 (313 m); the map's own table says what each stored height stands for.
   The ground is the shared one (flight/land.js), and so is the flight (flight/plane.js). The flight is our own
   model, not a copy of the game's: it is fitted to each plane's top speed and climb from Acspecs, and takes from the
   game's flight model file (FMPARAM3.DAT, the Authentic model's, or FMPARAMS.DAT) the weight, wing area, span, power,
   stall, the rotary engines' gyroscope and twist, and how fast each plane rolls, pitches and yaws. */
(function(root){
'use strict';
const UNIT=26.2,STEP=32/UNIT;
/* for a map with no table of heights of its own: the ground at h*h/13.96 feet for a stored height h, as first found from
   the landmarks' own heights; the maps' tables (rbted.js) say the same to within a step */
const HK=.3048/13.96,heightOf=h=>h*h*HK;
/* The ground. Each map has its own table of heights (rbted.js), so a stored height is looked up, not worked out. Level 4
   is the full grid (cells of 313 m); where the map keeps levels 5 and 6 (156 m and 78 m) they are drawn near the plane.
   A material's picture covers the whole cell of the level that names it (level 3 for most ground, 626 m; level 4 for
   roads, rails, trenches and aerodromes; level 5 here and there), and finer cells under it show their part of it. */
function ground(files,map,o){const R=root.RabRB||require('./rbfiles.js');const L=4,g=map.grid(L),g3=map.grid(3),cell=g.cell/UNIT,HT=map.heights;
  /* each block names its own list (rbted.js listAt): the season's is the same name with its own letter (fbaron, wrails) */
  const season=o.season||'s',lists=new Map();
  const listNamed=n=>{let v=lists.get(n);if(v)return v;const s=season+n.slice(1),base=files.has(s+'.dml')?s:files.has(n+'.dml')?n:'sbaron';   /* the island names a list the game does not have (multi2) */
    v={base,list:files.has(base+'.dml')?R.materials(files.get(base+'.dml')):[]};lists.set(n,v);return v;};
  const names=[...new Set([map.mapList||map.lists[0]||'sbaron',...map.lists])],base=listNamed(names[0]).base,all=names.filter(n=>files.has(n+'.dml')||files.has(season+n.slice(1)+'.dml')).map(n=>listNamed(n).list);
  const listOf=map.listAt?(x,y)=>listNamed(map.listAt(x,y)).list:()=>listNamed(names[0]).list;   /* (x, y): a level 4 cell */
  const W=g.n+1,H=HT?(x,y)=>HT[g.h[y*W+x]]/UNIT:(x,y)=>heightOf(g.h[y*W+x]);
  /* a cell's material is picture * 4 + quarter turns. How a turn lays the picture was measured over all five maps by how
     well the game's own pictures meet their neighbours at every edge (the shores, roads, rails and rivers; 30 Dec 2026):
     the picture turned a quarter per step, three steps on from its first place, never mirrored. uv: tl, tr, br, bl */
  const Q4=[(s,t)=>[s,t],(s,t)=>[1-t,s],(s,t)=>[1-s,1-t],(s,t)=>[t,1-s]];
  /* the eight ways to lay a unit square: (s, t) on the map -> (a, b) in the picture, b down from its top row. Each family of
     pictures has its own, measured the same way, family by family (tests/rbturns.js): */
  const D8=[...Q4,(s,t)=>[1-s,t],(s,t)=>[t,s],(s,t)=>[s,1-t],(s,t)=>[1-t,1-s]];
  const lay=f=>[0,1,2,3].map(k=>[[0,0],[1,0],[1,1],[0,1]].map(([s,t])=>{const [a,b]=f(k,s,t);return [a,1-b];}));   /* the picture's rows run up the texture */
  const UVS=lay((k,s,t)=>D8[3](...D8[k](s,t))),                 /* most of the game's ground: the roads, the trenches, the fields */
        UVR=lay((k,s,t)=>D8[4](...D8[k](s,t))),                 /* the railway's own list (srails) */
        UVW=[[0,0,1,0,1,1,0,1],[1,0,1,1,0,1,0,0],[1,1,0,1,0,0,1,0],[0,1,0,0,1,0,1,1]].map(q=>[[q[0],1-q[1]],[q[2],1-q[3]],[q[4],1-q[5]],[q[6],1-q[7]]]);   /* the rivers: the table they were first laid by, which they join by (checked by eye from above, 31 Dec) */
  const uvsOf=key=>/^srail/i.test(key)?UVR:/^river/i.test(key)?UVW:UVS;
  const fileOf=(mi,x,y)=>{const md=listOf(x,y)[mi];return md&&md.kind==='bitmap'?md.file:'generic1.bmp';},whole=(mi,x,y)=>{const key=fileOf(mi,x,y);return {key,uv:uvsOf(key)[mi&3]};};
  const SUB=root.RabFlyLand||require('../flight/land.js');
  function square(x,y){const mi=g.m[y*g.n+x];if(mi!==255)return whole(mi,x,y);
    const s=whole(g3.m[(y>>1)*g3.n+(x>>1)],x,y);return {key:s.key,uv:SUB.sub(s.uv,(x&1)/2,(y&1)/2,.5)};}   /* a quarter of the coarser cell's picture */
  const square2=(X,Y)=>whole(g3.m[Y*g3.n+X],X*2,Y*2);
  const fc=new Map();
  function fine(x,y){const F=map.fine(x,y);if(!F)return null;const k=y*g.n+x;let r=fc.get(k);if(r)return r;const h=new Float32Array(25);for(let i=0;i<25;i++)h[i]=F.h[i]/UNIT;
    r={h,split:F.split,pic:F.m.some(m=>m!==255)?F.m.map(m=>m===255?null:whole(m,x,y)):null};if(fc.size>60000)fc.clear();fc.set(k,r);return r;}
  const keys=[...new Set(['generic1.bmp',...all.flat().filter(m=>m&&m.kind==='bitmap'&&files.has(m.file)).map(m=>m.file)])];
  function picture(name){const b=files.get(name);if(!b)return null;const bm=R.bitmap(b);if(bm.rgba)return {w:bm.w,h:bm.h,rgba:new Uint8Array(bm.rgba)};const P=bm.pal||o.pal,img=new Uint8Array(bm.w*bm.h*4);for(let i=0;i<bm.w*bm.h;i++){const c=bm.px[i];img[i*4]=P[c*4];img[i*4+1]=P[c*4+1];img[i*4+2]=P[c*4+2];img[i*4+3]=255;}return {w:bm.w,h:bm.h,rgba:img};}
  return {n:g.n,nd:g.nd,cell,height:H,square,square2,fine:map.fine?fine:null,keys,picture,season:base};}
function terrain(THREE,files,map,o){const G=ground(files,map,o),LAND=root.RabFlyLand||require('../flight/land.js'),built=LAND.build(THREE,G),{group,heightAt,size}=built,_g=(built.ground=G),cell=G.cell,base=G.season;
  return {group,heightAt,size,centre:[size[0]/2,-size[1]/2],cell,season:base,land:built,
    /* where a place of the given latitude and longitude lies, from the map's own landmarks (lndmrks*.dat) and its aerodromes */
    place(lat,lon,field){if(!o.geo)return null;const g=o.geo;let x=g.kx*lon+g.bx,y=g.ky*lat+g.by;
      if(field&&g.fields){let bd=9,b=null;for(const f of g.fields){const d=(f[0]-x)**2+(f[1]-y)**2;if(d<bd){bd=d;b=f;}}if(b){x=b[0];y=b[1];}}   /* within 3 cells: onto the field itself */
      return [x*cell,-y*cell];}};}

/* Where the map lies on the globe. The landmarks give latitude and longitude; a map cell is 8192 units (313 m), so the scale
   is the globe's own at the map's middle latitude, and only the corner is unknown. It is found by putting the most
   aerodromes on the map's own aerodrome ground (pictures whose names hold 'aero'), to within 2.5 cells. */
function fitGeo(map,files,marks){const R=root.RabRB||require('./rbfiles.js');const g=map.grid(4),g3=map.grid(3),cellM=g.cell/UNIT;
  const first=[map.mapList,...map.lists].find(n=>n&&files.has(n+'.dml')),list=first?R.materials(files.get(first+'.dml')):[];   /* the aerodromes' numbers are the same in every list */
  const aero=new Uint8Array(g.n*g.nd);let count=0;for(let y=0;y<g.nd;y++)for(let x=0;x<g.n;x++){let mi=g.m[y*g.n+x];if(mi===255)mi=g3.m[(y>>1)*g3.n+(x>>1)];const md=list[mi];if(md&&md.file&&/aero/.test(md.file)){aero[y*g.n+x]=1;count++;}}
  /* what stands on aerodrome ground: the aerodromes (kind 0) and the supply dumps (kind 2), which the game also sets on
     its aerodrome pictures (14 of 14 on the Marne) */
  const onField=[0,2],ads=marks.filter(m=>onField.includes(m.kindNo));if(!ads.length||!count)return null;const lat=marks.reduce((a,m)=>a+m.lat,0)/marks.length;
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

/* Acspecs.dat (and Acspecs2, ACSPECS3: the same layout, retuned): a 100-byte dated header, then 48 records of 156 bytes.
   Floats at 20 top speed (mph), 24 cruise (mph), 28 climb (feet a minute); the side at 8 (0 German, 1 French, 2 British);
   at 0 and 4 the most g the airframe stands, up and down (airframeG: read by damage by part, rbparts.js, not by the flight). */
function specs(bytes){const b=bytes,out=[],F=(o)=>new DataView(b.buffer,b.byteOffset+o,4).getFloat32(0,true),I=o=>new DataView(b.buffer,b.byteOffset+o,4).getInt32(0,true);
  const n=I(20)&0xffff,size=(I(20)>>>16)&0xffff||156;for(let r=0;r<n&&100+(r+1)*size<=b.length;r++){const o=100+r*size;out.push({top:F(o+20),cruise:F(o+24),climb:F(o+28),raw4:F(o+16),airframeG:[F(o),F(o+4)],rockets:I(o+148),bombs:I(o+152)});}return out;}

const PLANE=root.RabFlyPlane||require('../flight/plane.js'),plane=PLANE.plane;
/* The game's wing sections, in the order its flight model numbers them (the list is in Baron.exe); the files are in rb.vol.
   Each: a 100-byte header, seven floats (the stalling angle up and down, the angle of no lift, three used past the stall,
   and the section's own drag), then two tables of (angle in degrees, value, slope): lift and turning moment. */
const FOILS=['wingj001','ctrlj001','foilj001','wingj002','wingj003','wingj004','wingj005','wingj006','wingj007','wingj008','wingj009','wingj010','ctrlj002','ctrlj003','ctrlj004','ctrlj005','foilj002','foilj003','foilj004','foilj005'].map(n=>n+'.dat');
function airfoil(bytes){const b=bytes,dv=new DataView(b.buffer,b.byteOffset,b.length),F=o=>dv.getFloat32(o,true),tabs=[];let o=128;
  while(o+4<=b.length){const n=dv.getInt32(o,true);if(n<=0||n>200||o+4+n*12>b.length)break;const t=[];for(let i=0;i<n;i++)t.push([F(o+4+i*12),F(o+8+i*12),F(o+12+i*12)]);tabs.push(t);o+=4+n*12;}
  const lift=tabs[0]||[];let clmax=0,at=0;for(const [a,c] of lift)if(c>clmax){clmax=c;at=a;}
  return {stall:F(100),stallDown:F(104),zero:F(108),drag:F(124),lift,moment:tabs[1]||[],clmax,clmaxAt:at};}
/* FMPARAMS.DAT, FMPARAM2.DAT and FMPARAM3.DAT: 48 records of 244 bytes from byte 100, one a plane (feet, pounds, degrees).
   FMPARAM3 is the Authentic flight model's, FMPARAMS the older, easier model's; FMPARAM2 an earlier tuning in the newer form.
   See FORMATS.md for how each field was found. Planes the game does not fly (balloons, the Zeppelin) give null. */
function flight(bytes){const b=bytes,dv=new DataView(b.buffer,b.byteOffset,b.length),out=[];
  for(let r=0;100+(r+1)*244<=b.length&&r<64;r++){const o=100+r*244,F=k=>dv.getFloat32(o+k,true),I=k=>dv.getInt32(o+k,true);
    if(!(F(208)>0&&F(16)+F(20)>0)){out.push(null);continue;}
    const surf=k=>({foil:I(k),tilt:F(k+4),span:F(k+8),area:F(k+12),arm:F(k+16),out:F(k+20),up:F(k+24),down:F(k+28)}),authentic=F(52)>0;
    out.push({authentic,
      wing:{foil:I(0),span:F(4),incidence:F(8),dihedral:F(12),areaOuter:F(16),areaInner:F(20),armOuter:F(24),armInner:F(28),ahead:F(32),aileron:[F(36),F(40)],lift:authentic?F(48):1},
      tail:surf(64),fin:{foil:I(96),span:F(100),area:F(104),above:F(108),arm:F(112),left:F(116),right:F(120)},
      body:[{foil:I(124),span:F(128),area:F(132),arm:F(136)},{foil:I(140),span:F(144),area:F(148),arm:F(152)}],
      engine:authentic?{hp:F(172),rpm:F(52),inertia:F(176),gyro:F(44),torque:F(188),slipstream:F(56)}:{pull:F(168),pitchSpeed:F(184),torque:F(188)},
      prop:{blades:authentic?F(156):2,chord:F(160),disc:F(224),pitch:authentic?F(240):0},
      power:F(180)/550,drag:F(164),weight:F(208),inertia:[F(212),F(216),F(220)]});}
  return out;}
/* What the shared plane needs of each aircraft: Acspecs' top speed, cruise and climb, and from the flight model's file
   the weight, wing, span, power, the stall (the wing section's most lift, less the model's own factor), the rotary
   engine's gyroscope and twist, and how fast it rolls, pitches and yaws. foils: name -> the section's bytes (rb.vol). */
/* (game) the plane's twist at full power, hands off, follows FMPARAM3's field 56 (negative: a roll to the left; the D.H.2
   pusher's is positive and it rolls right), not field 188: measured beside the original under Wine (29 December 2026,
   Fly Now, Authentic, Torque on, full throttle, stick and rudder centred, 10 s; redbaron/ORIGINAL-VS-OURS.md "Torque"):
   the bank the original reaches is close to 8.7 degrees a second for each unit of field 56. TWIST turns field 56 into
   the shared plane's torque figure (flight/plane.js), which rolls about 1.72 degrees a second for each unit */
const TWIST=5.06;
/* the planes measured in the original: the bank each reaches in those 10 s, in degrees (+ left); ours rolls about 17.2 degrees
   in 10 s for each unit of the torque figure (a little more in a steep bank). The others follow field 56 by TWIST */
const SEEN={5:16.4,10:41.7,23:5,30:-32.8,36:47.3};   /* the original's bank after 10 s (Halberstadt D.II, Dr.I, Spad VII, D.H.2, Camel) */
const TWIST_SET={5:.94,10:2.27,23:.29,30:-1.79,36:2.51},twistOf=(i,m)=>i in TWIST_SET?TWIST_SET[i]:-m.engine.slipstream*TWIST;   /* set so that ours reaches SEEN (a steep bank rolls on a little faster: fitted, not divided) */
function flightSpecs(acBytes,fmBytes,foils){const S=specs(acBytes),FM=fmBytes?flight(fmBytes):[],cache=new Map();
  const foil=i=>{const n=FOILS[i];if(!n||!foils)return null;if(!cache.has(n)){const y=foils.get?foils.get(n):foils[n];cache.set(n,y?airfoil(y):null);}return cache.get(n);};
  const med=a=>{const s=a.filter(x=>x>0).sort((x,y)=>x-y);return s.length?s[s.length>>1]:1;};
  const scouts=FM.map((m,i)=>m&&S[i]&&S[i].top>60?m:null),el=m=>(m.tail.up+m.tail.down)/2*m.tail.area*m.tail.arm/(m.wing.areaOuter+m.wing.areaInner),ru=m=>(m.fin.left+m.fin.right)/2;
  const mel=med(scouts.map(m=>m?el(m):0)),mru=med(scouts.map(m=>m?ru(m):0));
  return S.map((x,i)=>{const m=FM[i];if(!m||!(x.top>0))return x;const w=m.wing,area=w.areaOuter+w.areaInner,f=foil(w.foil);
    /* rolling: the ailerons' turning of the outer wing against the whole wing's resistance to rolling, at cruising speed */
    const helix=(w.aileron[0]+w.aileron[1])/2*Math.PI/180*w.areaOuter*w.armOuter/(w.areaOuter*w.armOuter*w.armOuter+w.areaInner*w.armInner*w.armInner);
    return Object.assign(x,{weight:m.weight,wingArea:area,span:w.span,power:m.power,clmax:(f?f.clmax:1.5)*(w.lift>0?w.lift:1),stallAngle:f?Math.min(22,f.clmaxAt-f.zero):16,
      dihedral:w.dihedral,gyro:m.authentic?m.engine.gyro*.3:0,torque:m.authentic?twistOf(i,m):0,   /* the twist at full power: field 56, signed (see TWIST) */
      roll:Math.max(.4,Math.min(1.6,helix*x.cruise*1.4667/1.6)),pitch:Math.max(.6,Math.min(1.5,Math.sqrt(el(m)/mel))),yaw:Math.max(.5,Math.min(2,ru(m)/mru)),authentic:m.authentic});});}
const api={terrain,ground,fitGeo,specs,flight,flightSpecs,airfoil,FOILS,plane,UNIT,STEP,heightOf};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBFly=api;
})(typeof window!=='undefined'?window:globalThis);
