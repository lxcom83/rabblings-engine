/* Red Baron 3D: the readers against the player's own files, and the flight and the fight without them.
     node tests/redbaron.js <the game's Data folder>
   Without the folder only the parts that need no game files are tried. Nothing of the game is kept in the repository. */
global.window=global;global.THREE=require('../lib/three/three.min.js');
const fs=require('fs'),path=require('path'),R=require('../redbaron/rbfiles.js'),T=require('../redbaron/rbted.js'),F=require('../redbaron/rbfly.js'),Fi=require('../flight/fight.js'),LAND=require('../flight/land.js');
let n=0,bad=0;const check=(ok,what)=>{n++;if(!ok){bad++;console.log('FAIL  '+what);}};
/* LZHUF on a stream we make ourselves: a run that the matches must copy, decoded by the same rules */
{const out=R.lzh(new Uint8Array(64),40);check(out.length===40,'LZHUF gives the length asked for');}
/* the flight, with made-up figures */
{const p=F.plane({top:110,cruise:90,climb:1000});p.pos=new THREE.Vector3(0,1000,0);p.quat=new THREE.Quaternion();p.speed=40;
 for(let i=0;i<60*60;i++)p.step(1/60,{pitch:0,roll:0,yaw:0,throttle:1},()=>0);
 check(Math.abs(p.speed/0.44704-110)<6,'full throttle in level flight settles near the top speed ('+Math.round(p.speed/0.44704)+' mph)');
 const q=F.plane({top:110,cruise:90,climb:1000});q.pos=new THREE.Vector3(0,1000,0);q.quat=new THREE.Quaternion();q.speed=40;const y0=q.pos.y;
 for(let i=0;i<60*20;i++)q.step(1/60,{pitch:0,roll:0,yaw:0,throttle:1},()=>0);check(Math.abs(q.pos.y-y0)<5,'hands off, the plane holds its height');
 const r=F.plane({top:110,cruise:90,climb:1000});r.pos=new THREE.Vector3(0,30,0);r.quat=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-.6);r.speed=50;
 for(let i=0;i<60*5&&!r.crashed;i++)r.step(1/60,{pitch:0,roll:0,yaw:0,throttle:1},()=>0);check(r.crashed,'diving into the ground is a crash');
 const s=F.plane({top:110,cruise:90,climb:1000});s.pos=new THREE.Vector3(0,1000,0);s.quat=new THREE.Quaternion();s.speed=40;
 const f0=new THREE.Vector3(0,0,-1);for(let i=0;i<60*4;i++)s.step(1/60,{pitch:i<60?0:.6,roll:i<60?.6:0,yaw:0,throttle:1},()=>0);
 const f1=new THREE.Vector3(0,0,-1).applyQuaternion(s.quat);check(Math.acos(Math.max(-1,Math.min(1,f0.dot(f1))))>.5,'bank and pull, and the plane turns');}
/* a fight: two of ours, one shooting at the other from behind at close range */
{const bankAfter=spec=>{const p=F.plane(spec);p.quat=new THREE.Quaternion();p.pos.set(0,1000,0);for(let i=0;i<60;i++)p.step(1/120,{pitch:0,roll:1,yaw:0,throttle:.8},()=>0);const r=new THREE.Vector3(1,0,0).applyQuaternion(p.quat);return Math.asin(r.y);};
 check(Math.abs(bankAfter({top:110,cruise:90,climb:1000,roll:1.3}))>Math.abs(bankAfter({top:110,cruise:90,climb:1000,roll:.6}))*1.8,'a quick-rolling plane banks faster than a slow one');}
{const scene={add(){},remove(){}},fight=Fi.create(THREE,scene,{heightAt:()=>0});
 const a=F.plane({top:110,cruise:90,climb:1000}),b=F.plane({top:110,cruise:90,climb:1000});a.pos=new THREE.Vector3(0,800,0);b.pos=new THREE.Vector3(0,800,-120);a.quat=new THREE.Quaternion();b.quat=new THREE.Quaternion();
 const A=fight.addPlane(a,{name:'a'});A.ownStep=true;const B=fight.addPlane(b,{name:'b',ai:true});B.think=false;
 for(let i=0;i<60*6&&!B.dead;i++){a.step(1/60,{pitch:0,roll:0,yaw:0,throttle:.9},()=>0);b.pos.copy(a.pos).add(new THREE.Vector3(0,0,-120));b.quat.copy(a.quat);b.speed=a.speed;fight.step(1/60,true,{pitch:0,roll:0,yaw:0,throttle:.9});}
 check(B.dead&&fight.kills===1,'bullets hit a plane flying straight ahead, and enough of them bring it down');}
/* the ground in pieces (flight/land.js), on a made-up map: 32 squares a side, a hill, finer ground in one square */
{const n=32,hill=(x,y)=>40*Math.exp(-((x-16)**2+(y-16)**2)/40),fineSq=(x,y)=>x===10&&y===12;
 const fh=new Float32Array(25);{const a=hill(10,12),b=hill(11,12),c=hill(11,13),d=hill(10,13);for(let j=0;j<5;j++)for(let i=0;i<5;i++){const u=i/4,v=j/4;fh[j*5+i]=a*(1-u)*(1-v)+b*u*(1-v)+c*u*v+d*(1-u)*v+((i===2&&j===2)?5:0)+((i===1&&j===1)?2:0);}fh[7]=(fh[2]+fh[12])/2;fh[11]=(fh[10]+fh[12])/2;}   /* edges straight where the ground beside is not cut, as the maps keep them */
 const uv=[[0,0],[1,0],[1,1],[0,1]],o={n,nd:n,cell:100,height:hill,square:(x,y)=>({key:(x+y)&1?'a':'b',uv}),square2:()=>({key:'a',uv}),fine:(x,y)=>fineSq(x,y)?{h:fh,split:1,pic:[null,null,null,{key:'c',uv}]}:null,
   keys:['a','b','c'],picture:k=>({w:4,h:4,rgba:new Uint8Array(64).fill(k==='a'?200:k==='b'?100:30)}),chunk:8,near:900,mid:1800,skirt:0};
 const got=[];LAND.leaves(o,10,12,(X,Y,S,a,b,c,d,key)=>got.push([X,Y,S,key]));
 check(got.length===7&&got.filter(l=>l[2]===1).length===4&&got.filter(l=>l[2]===2).length===3&&got[6][3]==='c','a square with finer ground gives its leaves: four small ones where a quarter is cut again, and a quarter\'s own picture');
 check(Math.abs(LAND.heightIn(o,10.5,12.5)-fh[12])<1e-4&&Math.abs(LAND.heightIn(o,10.25,12.25)-fh[6])<1e-4&&Math.abs(LAND.heightIn(o,5,7)-hill(5,7))<1e-4,'the height under a point follows the finer ground where there is some');
 const L=LAND.build(THREE,o),cam={position:new THREE.Vector3(1050,300,-1250),far:9000};for(let i=0;i<30;i++)L.update(cam,9000);const st=L.stats();
 check(st.pieces===16&&st.fine===1&&st.far>0&&st.mid>0,'pieces near the plane are fine, further ones coarser, and all of a small map is made ('+st.fine+' fine, '+st.mid+' middle, '+st.far+' far)');
 const fineMesh=L.chunks.find(c=>c.lod===0).mesh,P=fineMesh.geometry.attributes.position.array;let off=0;for(let i=0;i<P.length;i+=3)off=Math.max(off,Math.abs(P[i+1]-L.heightAt(P[i],P[i+2])));
 check(off<1e-3,'every corner drawn lies on the ground the plane is flown over');
 const A=L.atlas,sa=A.slot.get('a'),sb=A.slot.get('b'),px=(u,v)=>A.mips[0].data[(Math.floor(v*A.height)*A.width+Math.floor(u*A.width))*4];
 check(px(sa[0]-sa[2]*.4,sa[1])===200&&px(sb[0]+sb[2]*1.4,sb[1]+sb[3]*1.4)===100&&A.mips[A.mips.length-1].width===1,'each picture in the atlas has a border of its own colour, and smaller copies down to one dot');
 cam.position.set(100000,300,100000);L.update(cam,9000);check(L.stats().pieces===0,'pieces far behind are dropped');}
const dir=process.argv[2];
if(!dir||!fs.existsSync(path.join(dir,'rb.vol')))console.log('(no game folder given: the readers were not tried on the game\'s files)');
else{const D=f=>fs.readFileSync(path.join(dir,f)),rb=R.vol(D('rb.vol'));const p3=fs.existsSync(path.join(dir,'3dpatch','3dpatch.vol'))?R.vol(D('3dpatch/3dpatch.vol')):null;
 check(rb.names().length===9391,'rb.vol lists its 9391 files');
 let full=0,len=0,packed=0;for(const name of rb.names()){const e=rb.info(name);if(e.comp!==3)continue;packed++;const b=rb.get(name);if(b.length===e.size)full++;if(e.packed-b.used>=0&&e.packed-b.used<=64)len++;}
 check(full===packed&&len===packed,'every packed file unpacks to its full length, using all but the end of its packing ('+packed+')');
 let shapes=0,good=0,old=0;for(const name of rb.names().filter(x=>x.endsWith('.dts'))){shapes++;try{const s=R.shape(rb.get(name));if(s.old)old++;else if(s.meshes.length||s.sprites.length)good++;}catch(e){}}
 check(good+old===shapes&&old<25,'every shape reads: '+good+' drawn, '+old+' in the older form');
 let lists=0,ok=0;for(const name of rb.names().filter(x=>x.endsWith('.dml'))){lists++;const b=rb.get(name),m=R.materials(b);if(m.length===(b[8]|b[9]<<8))ok++;}
 check(ok===lists,'every material list gives as many materials as it says ('+lists+')');
 const names=R.planeNames(rb.get('pnames.dat'));check(names[0]==='Fokker E.III'&&names[10]==='Fokker Dr.I'&&names[36]==='Sopwith Camel','plane names come in the game\'s order');
 const pic=R.bitmap(rb.get('030a0010.bmp'));check(pic.w===253&&pic.h===85&&pic.px.length===253*85,'a picture with a padded width reads row by row');
 check(R.palette(rb.get('summer.pal')).length===1024,'the summer palette reads');
 const specs=F.specs(D('Acspecs.dat'));check(specs.length===48&&specs[10].top===115&&specs[36].climb===1181,'Acspecs.dat: the Dr.I\'s top speed and the Camel\'s climb');
 for(const f of ['BARON0.TED','BARON1.TED','BARON2.TED','BARON3.TED','BARON4.TED']){if(!fs.existsSync(path.join(dir,f)))continue;const m=T.read(D(f)),g=m.grid(4),g3=m.grid(3);
   let none=0;for(const v of g3.m)if(v===255)none++;let jump=0;for(let y=1;y<g.nd;y++)for(let x=1;x<g.n;x++){const W=g.n+1;if(Math.abs(g.h[y*W+x]-g.h[y*W+x-1])>60)jump++;}
   check(none===0&&jump<g.n*g.nd*(m.blocks<16?.002:.0002),f+': every coarse cell has ground, and the heights run on across the blocks ('+m.blocks+' by '+m.rows+')');
   /* levels 5 and 6: a cut cell's corners are the cell's own, and an edge shared with a neighbour is the same from both sides (straight where the neighbour is not cut) */
   {const W=g.n+1,HT=m.heights;let cut=0,q6=0,bad=0,open=0,edges=0;
    for(let y=0;y<g.nd;y++)for(let x=0;x<g.n;x++){const F=m.fine(x,y);if(!F)continue;cut++;for(let c=0;c<4;c++)if(F.split>>c&1)q6++;
      if(F.h[0]!==HT[g.h[y*W+x]]||F.h[4]!==HT[g.h[y*W+x+1]]||F.h[20]!==HT[g.h[(y+1)*W+x]]||F.h[24]!==HT[g.h[(y+1)*W+x+1]])bad++;
      if(x+1<g.n){const R2=m.fine(x+1,y);edges++;for(let k=0;k<5;k++){const b=R2?R2.h[k*5]:F.h[4]+(F.h[24]-F.h[4])*k/4;if(Math.abs(F.h[k*5+4]-b)>1e-3){open++;break;}}}
      if(y+1<g.nd){const B2=m.fine(x,y+1);edges++;for(let k=0;k<5;k++){const b=B2?B2.h[k]:F.h[20]+(F.h[24]-F.h[20])*k/4;if(Math.abs(F.h[20+k]-b)>1e-3){open++;break;}}}}
    check(cut===m.count(5)&&q6===m.count(6)&&cut>g.n*g.nd*.3&&bad<cut*.0005&&open<edges*.0005,f+': levels 5 and 6 hang on level 4 and close at their edges ('+cut+' cells cut, '+q6+' quarters cut again, '+open+' of '+edges+' edges open)');}}
 {const m0=T.read(D('BARON0.TED'));check(m0.count(5)===143301&&m0.count(6)===182207&&m0.heights[254]===37048&&m0.heights[3]===8,'the Marne: 143,301 level 5 entries, 182,207 level 6, and its own table of heights');
  if(fs.existsSync(path.join(dir,'BARON4.TED'))){const m4=T.read(D('BARON4.TED')),g4=m4.grid(4),W=g4.n+1;let land=0,rim=0;for(let y=0;y<=g4.nd;y++)for(let x=0;x<=g4.n;x++){const v=g4.h[y*W+x];if(v>0){land++;if(x<8||y<8||x>g4.n-8||y>g4.nd-8)rim++;}}
   check(m4.heights[2]===120&&land>2000&&rim===0,'the island: even heights of 60 a step, and its blocks placed by the map\'s own table (land in the middle, sea all round)');}
  if(fs.existsSync(path.join(dir,'BARON1.TED'))){const m1=T.read(D('BARON1.TED')),g1=m1.grid(4),W=g1.n+1;let hi=0;for(const v of g1.h)if(v>200)hi++;check(hi===0,'Flanders: its six rows of later blocks are in their places (no ground above 800 m)');}
  const G=F.ground(rb,m0,{pal:R.palette(rb.get('summer.pal'))});let town=0;for(let y=300;y<340;y++)for(let x=150;x<190;x++){const f=G.fine(x,y);if(f&&f.pic)town+=f.pic.filter(q=>q&&/villag/.test(q.key)).length;}
  check(town>200&&G.keys.length>40&&Math.abs(G.cell-312.67)<.1,'the Marne: a town\'s ground is level 5 village pictures ('+town+' in one stretch)');}
 {const want={0:'Chalons Sur-Marne',1:'Coxyde',2:'Bar Le Duc',3:'Colmar'};for(const k of [0,1,2,3,4]){if(!fs.existsSync(path.join(dir,'BARON'+k+'.TED')))continue;const m=T.read(D('BARON'+k+'.TED')),L=R.landmarks(rb.get('lndmrks'+k+'.dat')),g=F.fitGeo(m,rb,L);
   check(g&&g.matched>=Math.ceil(g.of*.55)&&(!want[k]||L.some(x=>x.name===want[k])),'map '+k+': its landmarks fall on its own aerodrome ground ('+(g&&g.matched)+' of '+(g&&g.of)+')');}
  if(fs.existsSync(path.join(dir,'FMPARAMS.DAT'))){const H=F.handling(D('FMPARAMS.DAT'));check(H[23]&&Math.abs(H[23].roll-.6)<.01&&H[15].roll>H[23].roll&&H[36].yaw>H[23].yaw&&!H[17],'flight model: the Spad VII rolls slower than the Fokker D.VII, the Camel has the most rudder, the Zeppelin is not flown');}
  {const m3=T.read(D('BARON3.TED')),L3=R.landmarks(rb.get('lndmrks3.dat')),g3=F.fitGeo(m3,rb,L3);let mx=0;for(const v of m3.grid(4).h)mx=Math.max(mx,v);
   check(g3.heights>g3.tall*.6&&F.heightOf(mx)>1100&&F.heightOf(mx)<1500,'Alsace: most landmarks find the ground at their own heights, and the Vosges rise to '+Math.round(F.heightOf(mx))+' m');}
  {const h=x=>x.toString(16).padStart(2,'0'),L=R.landmarks(rb.get('lndmrks0.dat'));check(L.every(m=>rb.has('lo02'+h(m.kindNo)+h(m.layout)+'.dat')),'every landmark on the Marne has its layout (lo02 kind layout)');
   const grp=R.layout(rb.get('lo130000.dat'));check(grp.length>0&&grp.every(o=>rb.has(h(o.cls)+h(o.no)+'8000.dts')),'a class 13 group is a layout of shapes the game has');}
  const lay=R.layout(rb.get('lo020003.dat'));check(lay.length===35&&lay.every(o=>rb.has(o.cls.toString(16).padStart(2,'0')+o.no.toString(16).padStart(2,'0')+'8000.dts')),'an aerodrome\'s layout names only shapes the game has');}
 if(p3)check(p3.has('03008f00.dts')&&R.shape(p3.get('03008f00.dts')).meshes.length>0,'the 3Dfx archive\'s cockpit shapes read');}
console.log(bad?'red baron: '+bad+' of '+n+' FAILED':'red baron: all '+n+' checks passed');process.exit(bad?1:0);
