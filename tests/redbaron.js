/* Red Baron 3D: the readers against the player's own files, and the flight and the fight without them.
     node tests/redbaron.js <the game's Data folder>
   Without the folder only the parts that need no game files are tried. Nothing of the game is kept in the repository. */
global.window=global;global.THREE=require('../lib/three/three.min.js');
const fs=require('fs'),path=require('path'),R=require('../redbaron/rbfiles.js'),T=require('../redbaron/rbted.js'),F=require('../redbaron/rbfly.js'),Fi=require('../flight/fight.js'),LAND=require('../flight/land.js'),Pit=require('../redbaron/rbpit.js'),FL=require('./flight.js'),PL=FL.PL;   /* flight.js: the shared plane's own trials (node tests/flight.js) */
let n=0,bad=0;const check=(ok,what)=>{n++;if(!ok){bad++;console.log('FAIL  '+what);}};
/* LZHUF on a stream we make ourselves: a run that the matches must copy, decoded by the same rules */
{const out=R.lzh(new Uint8Array(64),40);check(out.length===40,'LZHUF gives the length asked for');}
/* loose files over an archive (RabRB.loose): a made-up archive of two files, one of them replaced by a loose copy, as the
   program reads a loose file before the archive's; the index read from the archive's first bytes alone (volHead, volNames) */
{const mk=files=>{const names=Buffer.concat(files.map(([n])=>Buffer.from(n+'\0'))),vols=Buffer.alloc(12+names.length),idx=Buffer.alloc(8+14*files.length);
   vols.write('vols',0);vols.writeUInt32LE(((4+names.length)|0x80000000)>>>0,4);vols.writeUInt32LE(names.length,8);names.copy(vols,12);
   idx.write('voli',0);idx.writeUInt32LE(((14*files.length)|0x80000000)>>>0,4);const head=Buffer.alloc(16);head.write('VOL ',0);head.write('volh',8);
   let at=16+vols.length+idx.length,no=0;const blocks=[];files.forEach(([n,d],i)=>{const q=8+14*i;idx.writeUInt32LE(no,q);idx.writeUInt32LE(at,q+4);idx.writeUInt32LE(d.length,q+8);idx[q+12]=0;idx[q+13]=1;no+=n.length+1;
     const b=Buffer.alloc(8+d.length);b.write('VBLK',0);b.writeUInt32LE((d.length|0x80000000)>>>0,4);Buffer.from(d).copy(b,8);blocks.push(b);at+=b.length;});
   head.writeUInt32LE(((8+vols.length+idx.length)|0x80000000)>>>0,4);return new Uint8Array(Buffer.concat([head,vols,idx,...blocks]));};
 const v=R.vol(mk([['one.dat','AAAA'],['two.dts','BBBB']])),L=R.layers([v]);
 check(String.fromCharCode(...L.get('two.dts'))==='BBBB','a made-up archive reads');
 R.loose(new Map([['two.dts',new Uint8Array([67,67])],['three.dml',new Uint8Array([68])]]));
 check(String.fromCharCode(...L.get('TWO.DTS'))==='CC'&&String.fromCharCode(...v.get('one.dat'))==='AAAA','a loose file of an archived file\'s name is read in its place; the rest come from the archive');
 check(!L.has('three.dml')&&L.get('three.dml')===null,'a loose file the archive does not hold is not taken into it');
 R.loose(null);check(String.fromCharCode(...L.get('two.dts'))==='BBBB','with the loose files taken away the archive\'s own is read again');
 const b=mk([['one.dat','AAAA'],['two.dts','BBBB']]),h=R.volHead(b.subarray(0,16));check(h<b.length&&R.volNames(b.subarray(0,h)).join()==='one.dat,two.dts','an archive\'s names from its first bytes alone');}
/* the pieces a plane breaks into (rbwreck.js): thrown once for a plane newly down, painted as it (its plane number given), down to the ground and gone */
{const W=require('../redbaron/rbwreck.js'),made=[],scene={n:0,add(){this.n++;},remove(){this.n--;}},dropped=[];
 const Wk=W.create(THREE,scene,{make:(nm,pid)=>{made.push([nm,pid]);return new THREE.Object3D();},drop:g=>dropped.push(g),heightAt:()=>0,rnd:(()=>{let s=3;return ()=>(s=(s*16807)%2147483647)/2147483647;})()});
 const e={p:{pos:new THREE.Vector3(0,300,0),quat:new THREE.Quaternion(),speed:40},dead:false,planeId:10},fight={planes:[e]};
 Wk.step(fight,.1);check(Wk.pieces===0,'no pieces while the plane flies');e.dead=true;Wk.step(fight,.1);const n=Wk.pieces;Wk.step(fight,.1);
 check(n>=3&&Wk.pieces===n&&made.every(([nm,pid])=>/^0b0b80[0-9a-f]{2}$/.test(nm)&&pid===10),'a plane shot down throws '+n+' of the game\'s pieces of wreckage, once, painted as it');
 for(let i=0;i<60*120;i++)Wk.step(fight,1/60);check(Wk.pieces===0&&dropped.length===n&&scene.n===0,'they fall, lie a while and are taken away and given back');}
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
{const fight=Fi.create(THREE,{add(){},remove(){}},{heightAt:()=>0}),p=F.plane(null);p.pos=new THREE.Vector3(0,800,0);p.quat=new THREE.Quaternion();fight.addPlane(p,{side:'a'}).ownStep=true;fight.step(1/60,false,{pitch:0,roll:0,yaw:0,throttle:.8});check(fight.over==='','a fight with no enemy in it (free flight) is neither won nor lost');}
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
/* the cockpit's dials: where the needles point, read from the dials' own numbers */
check(Pit.angle(3,100)===180&&Pit.angle(3,160)===358&&Pit.angle(4,1600,'a')===0&&Pit.angle(4,1000,'g')===185&&Pit.angle(6,0)===270&&Pit.angle(1,3000)===90,'the dials: 100 mph at six, 1600 rpm at twelve, level flight at nine, 3000 feet at three');
check(Math.abs(Pit.angle(1,3280.84,'f')-90)<.1&&Math.abs(Pit.angle(3,62.137,'g')-90)<.1&&Pit.angle(6,0,'f')===270&&Pit.pictures('f',1)[0]==='flm-altm'&&Pit.pictures('a',1)[0]==='alf-altm','the French and German dials are metric: 1 km at three, 100 km/h at three; the British and American stay in feet');
check(Pit.which(13).nation==='g'&&Pit.which(40).nation==='a'&&Pit.which(13).name===Pit.which(40).name&&Pit.which(12).nation==='f'&&Pit.which(105).name==='clamp','instrument numbers: French 2k, German 2k+1, Allied 34+k');
/* missions without the game's files: a flat world of our own with a front, and each mission flown by a script */
const Sh=require('../redbaron/rbshell.js'),FLI=require('../lib/fli.js'),A=require('../lib/avi.js'),FT=require('./films.js');check(FT.bad===0,'the shared film readers on films made here (tests/films.js, '+FT.n+' checks)');
const Mi=require('../redbaron/rbmission.js'),FM=require('../flight/mission.js'),MF=require('./rbmission_fly.js'),C=require('../redbaron/rbcampaign.js');
{const scene={add(){},remove(){}},fight=Fi.create(THREE,scene,{heightAt:()=>0}),G=FM.create(THREE,scene,{heightAt:()=>0,fight});
 const shed=G.addTarget({x:0,y:0,z:0,heading:.5,box:[-5,-10,0,5,10,6],strength:1000});const a=new THREE.Vector3(0,3,60),b=new THREE.Vector3(0,3,-60);
 const p=F.plane(null);p.pos=new THREE.Vector3(0,50,0);p.quat=new THREE.Quaternion();p.speed=0;const E=fight.addPlane(p,{side:'a'});
 let n=0;for(let i=0;i<9;i++)if(G.hitGround(a,b,E))n++;check(n===9&&!shed.dead&&shed.hp===100,'rounds through a shed hit it, 100 of its strength each');
 check(!G.hitGround(new THREE.Vector3(20,3,60),new THREE.Vector3(20,3,-60),E),'a round past the shed misses it');
 G.setBombs(E,1);G.drop(E);for(let i=0;i<600&&G.falling;i++)G.step(1/60);check(shed.dead&&G.tally(E).bombHits===1&&G.bombs(E)===0,'a bomb from above destroys what is left of it');}
const flat=MF.flat();
for(const kind of Mi.KINDS.map(k=>k.id))for(const [plane,side] of [[10,'german'],[36,'allied']]){
  const M=MF.fly(kind,flat.world,flat.data,{plane,side,map:0,limit:900,target:3,home:M=>M.home.clone()});
  check(M&&M.result&&M.result.success,'a '+kind+' mission ('+side+', our own flat world) starts and a script wins it: '+(M&&M.result?M.result.lines[0]+' '+JSON.stringify(M.result.numbers):'no mission'));}
/* the menu rooms (redbaron/rbrooms.js): their layout, and the files they read, on data made here */
/* our seasons' ground (rbground.js), without the game: which kinds it has, where a made-up summer picture's river is, our
   picture laid with the water there and nowhere else, and the true-colour picture the ground's reader takes */
{const Gd=require('../redbaron/rbground.js');
 check(Gd.kindOf('rivera2.bmp')==='river'&&Gd.kindOf('road5.bmp')==='road'&&Gd.kindOf('village9.bmp')==='village'&&Gd.kindOf('villag11.bmp')==='village'&&Gd.kindOf('srail3.bmp')==='rail'&&Gd.kindOf('trench8.bmp')==='trench'&&Gd.kindOf('nomansla.bmp')==='wrecked'
   &&Gd.kindOf('generic1.bmp')==='open'&&Gd.kindOf('farm1.bmp')==='fields'&&Gd.kindOf('forest9.bmp')==='woods'&&Gd.kindOf('river5.bmp')==='lake'&&Gd.kindOf('lake2.bmp')==='lake'&&Gd.kindOf('mtn03.bmp')==='hills'&&Gd.kindOf('saero.bmp')==='aero'&&Gd.kindOf('saero4.bmp')==='aero'&&Gd.kindOf('sdevas1.bmp')==='scarred'&&Gd.kindOf('sdevas4.bmp')==='wrecked'&&Gd.kindOf('cloud1.bmp')===null&&Gd.kindOf('snow3.bmp')==='open'&&Gd.kindOf('strench2.bmp')==='trench'&&Gd.kindOf('arail1.bmp')==='rail'&&Gd.kindOf('snomansl.bmp')==='wrecked'&&Gd.kindOf('svillg01.bmp')==='village'&&Gd.kindOf('snriver2.bmp')==='river',
   'our ground: the kind of every one of the game\'s summer pictures, the open land, fields, woods, lakes, hills, aerodromes and the partly wrecked land too');
 check(Object.keys(Gd.SETS).length===13&&Object.values(Gd.SETS).every(s=>s.join()==='fall,winter,spring'),'our ground: every kind in autumn, winter and spring');
 {const w=16,h=16,px=new Uint8Array(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,c=x<6?[46,68,31]:x<11?[105,135,69]:[40,70,150];px[i]=c[0];px[i+1]=c[1];px[i+2]=c[2];px[i+3]=255;}
  const K=Gd.masks(px,w,h);check(K.F[8*w+2]>.9&&K.F[8*w+8]<.1&&K.W[8*w+14]>.9&&K.W[8*w+8]<.1,'our ground: a summer picture\'s woods and water found by their colours');
  const U=Gd.up(K.W,w,h,64,64,1);check(U.length===64*64&&U[32*64+60]>.9&&U[32*64+32]<.1&&U[32*64+0]<.1,'our ground: a mask drawn four times larger, held at its edges (the water on the right does not wrap round to the left)');
  const base={w:4,h:4,px:new Uint8Array(64).fill(200)},woods={w:4,h:4,px:new Uint8Array(64).fill(30)};for(const f of ['F','W','K','C','rel','L'])K[f]=Gd.up(K[f],w,h,64,64,1);
  const o=Gd.compose('lake',64,64,{masks:K,base,woods,water:[20,40,90],scale:4,season:'fall'});check(o[(32*64+4)*4]<60&&o[(32*64+32)*4]>=190&&o[(32*64+62)*4+2]<120&&o[(32*64+62)*4]<40,'our ground: a lake of ours, our woods where the game has trees, our grass and our water where it has them');}
 const w=32,h=32,px=new Uint8Array(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,water=x>=12&&x<20;px[i]=water?40:70;px[i+1]=water?70:140;px[i+2]=water?150:50;px[i+3]=255;}
 const M=Gd.mask('river',px,w,h);check(M[16*w+15]>.9&&M[16*w+2]<.05&&M[16*w+28]<.05,'our ground: a summer picture\'s water found by its colour');
 const base={w:4,h:4,px:new Uint8Array(64).fill(200)},out=Gd.compose('river',w,h,{base,water:[20,40,60],mask:M});
 check(out[(16*w+15)*4+2]<80&&out[(16*w+2)*4]>=190,'our ground: our water laid where the game has its river, our field elsewhere');
 const bm=R.bitmap(Gd.bmp(out,w,h));check(bm.w===32&&bm.h===32&&bm.rgba&&bm.rgba[(16*w+15)*4+2]===out[(16*w+15)*4+2]&&bm.rgba[0]===out[0],'our ground: made as a true-colour picture the ground\'s reader takes, the right way up');
 const P=[1,2,3,4,5].map(i=>Gd.part('village',i));check(P.every(p=>p[0]>=.18&&p[0]+p[2]<=.82+1e-9&&p[2]===.32)&&new Set(P.map(p=>p.join())).size===5,'our ground: each village picture takes a different part of our village, around its middle');}
{const Ro=require('../redbaron/rbrooms.js');
 check(Ro.slot(0)[0]===0&&Ro.slot(0)[1]===78&&Ro.slot(7)[1]===386,'the rooms\' column of plates: x 0, from y 78, 44 a slot');
 check(Object.values(Ro.ROOMS).every(r=>r.buttons.every(b=>typeof b[0]==='string'&&b[b.length-1].length>3)),'every plate of every room has a hover title');
 const dsc=new Uint8Array(152);const t='Patrol the area.';for(let i=0;i<t.length;i++)dsc[i]=t.charCodeAt(i);const dv=new DataView(dsc.buffer);dv.setUint32(128,12,true);dv.setUint32(132,109,true);'MINE1'.split('').forEach((c,i)=>dsc[136+i]=c.charCodeAt(0));
 const sd=Ro.singles('MINE1',dsc);check(sd&&sd.text==='Patrol the area.'&&sd.type===12&&sd.squadron===109&&sd.name==='MINE1'&&Ro.KIND_OF(12)==='patrol'&&Ro.KIND_OF(13)==='dog','a single mission\'s description (.DSC): its words, its type, its squadron and its name');
 const pi=new Uint8Array(100+3*8),pv=new DataView(pi.buffer);pv.setUint16(20,3,true);pv.setUint16(22,8,true);[[0,1,3,10],[1,1,3,36],[3,2,9,27]].forEach(([pg,k,c,no],i)=>{pv.setUint32(100+i*8,pg,true);pi[104+i*8]=k;pi[105+i*8]=c;pi[106+i*8]=no;});
 const items=Ro.previewItems(pi);check(items.length===3&&items[0].page===0&&items[0].no===10&&items[2].page===3&&items[2].cls===9&&items[2].no===27,'previtem.dat: what the object preview shows, page by page');
 check(Ro.art('backdrop.single')===null&&Object.keys(Ro.ART.medal).length===16,'the Rabblings side\'s art slots: empty until filled, one for each room and medal');}
{const M=MF.fly('patrol',flat.world,flat.data,{plane:10,side:'german',map:0,limit:5,target:3,foes:4,wingmen:3,foePlane:36,home:M=>M.home.clone()});
 check(M&&M.theirs.length===4&&M.theirs.every(e=>e.planeId===36)&&M.ours.length===3,'a single mission made in the rooms: four enemies of the plane chosen, three wingmen');}
const dir=process.argv[2];
if(!dir||!fs.existsSync(path.join(dir,'rb.vol')))console.log('(no game folder given: the readers were not tried on the game\'s files)');
else (async()=>{const D=f=>fs.readFileSync(path.join(dir,f)),rb=R.vol(D('rb.vol'));const p3=fs.existsSync(path.join(dir,'3dpatch','3dpatch.vol'))?R.vol(D('3dpatch/3dpatch.vol')):null;
 check(rb.names().length===9391,'rb.vol lists its 9391 files');
 let full=0,len=0,packed=0;for(const name of rb.names()){const e=rb.info(name);if(e.comp!==3)continue;packed++;const b=rb.get(name);if(b.length===e.size)full++;if(e.packed-b.used>=0&&e.packed-b.used<=64)len++;}
 check(full===packed&&len===packed,'every packed file unpacks to its full length, using all but the end of its packing ('+packed+')');
 let shapes=0,good=0,old=0;for(const name of rb.names().filter(x=>x.endsWith('.dts'))){shapes++;try{const s=R.shape(rb.get(name));if(s.meshes.length||s.sprites.length){good++;if(s.old)old++;}}catch(e){}}
 check(good===shapes&&old===16,'every shape reads and has something to draw: '+good+', '+old+' of them in the older form (whole numbers where the newer has floats)');
 {const pit=R.shape(rb.get('03038f00.dts')),p2=R.shape(rb.get('03048f00.dts'));check(pit.old&&pit.meshes.length>30&&pit.meshes.every(m=>m.faces.every(f=>f.v.every(v=>v<m.pos.length/3)))&&Math.abs(pit.radius/p2.radius-1)<.5,'the Roland C.II\'s cockpit, in the older form, reads to meshes of the same size as its neighbours\' ('+pit.meshes.length+' meshes)');
  const d=[...Array(15)].map((_,i)=>R.shape(rb.get('0b0b80'+(i+1).toString(16).padStart(2,'0')+'.dts')));check(d.every(s=>s.old&&s.meshes.length&&s.radius>10&&s.radius<100),'the fifteen pieces of wreckage (0b0b8001 to 0b0b800f), in the older form, read');}
 let lists=0,ok=0;for(const name of rb.names().filter(x=>x.endsWith('.dml'))){lists++;const b=rb.get(name),m=R.materials(b);if(m.length===(b[8]|b[9]<<8))ok++;}
 check(ok===lists,'every material list gives as many materials as it says ('+lists+')');
 /* the colours: kind 1 a palette colour (the struts, booms, wires and fittings of every plane), kind 2 a colour of its own */
 {const dh=R.materials(rb.get('031e9000.dml')),far=R.materials(rb.get('03209300.dml')),M=require('../redbaron/rbmodel.js');
  check(dh.some(m=>m.kind==='colour'&&m.index===218)&&far.some(m=>m.kind==='colour'&&m.index==null&&m.rgb.join()!=='0,0,0'),'material lists: palette colours (kind 1) and colours of their own (kind 2) read');
  const L=R.layers([rb,p3]),pal=R.palette(rb.get('summer.pal')),Mo=M.create(THREE,L,{pal});
  for(const k of [0x1e,0x1f]){const r=Mo.plane(k,{detail:0});let col=0,ext=-1e9;r.group.traverse(m=>{if(m.isMesh&&!m.material.map){col++;}});
   const box=new THREE.Box3();r.group.traverse(m=>{if(m.isMesh&&!m.material.map){m.geometry.computeBoundingBox();box.union(m.geometry.boundingBox);}});
   check(col>=4&&box.max.z>r.info.radius*.7&&r.animations.length===1&&r.animations[0].frames.length===20,'the '+(k===0x1e?'D.H.2':'F.E.2b')+'\'s struts and tail booms are drawn (colour meshes reaching back to the tail), and its propeller alone turns');}
  const ab=Mo.plane(0x06,{detail:2});let bright=0;ab.group.traverse(m=>{if(m.isMesh&&!m.material.map){const c=m.material.color;if(c.g>.45&&c.r<.1&&c.b<.1)bright++;}});
  check(bright===0,'the far shapes\' paint colours (palette 1 to 9) are taken from the paint, not the palette\'s placeholders');}
 const names=R.planeNames(rb.get('pnames.dat'));check(names[0]==='Fokker E.III'&&names[10]==='Fokker Dr.I'&&names[36]==='Sopwith Camel','plane names come in the game\'s order');
 const pic=R.bitmap(rb.get('030a0010.bmp'));check(pic.w===253&&pic.h===85&&pic.px.length===253*85,'a picture with a padded width reads row by row');
 check(R.palette(rb.get('summer.pal')).length===1024,'the summer palette reads');
 const specs=F.specs(D('Acspecs.dat'));check(specs.length===48&&specs[10].top===115&&specs[36].climb===1181,'Acspecs.dat: the Dr.I\'s top speed and the Camel\'s climb');
 /* each block's own material list (rails in srails), and the front the map draws (rbfront.js), with its works */
 {const RF=require('../redbaron/rbfront.js'),Gd=require('../redbaron/rbground.js'),C=require('../world/country.js'),all=R.layers([rb,p3]),pal=R.palette(rb.get('summer.pal'));
  for(const k of [0,1,2,3]){if(!fs.existsSync(path.join(dir,'BARON'+k+'.TED')))continue;const m=T.read(D('BARON'+k+'.TED')),G=F.ground(all,m,{pal});let rail=0,trench=0,far=0;
    for(let y=0;y<G.nd;y++)for(let x=0;x<G.n;x++){const key=G.square(x,y).key;if(/^srail/.test(key))rail++;else if(/^trench/.test(key)){trench++;if(!/^(trench|nomans|sdevas)/.test(G.square(x,Math.min(G.nd-1,y+6)).key)&&!/^(trench|nomans|sdevas)/.test(G.square(x,Math.max(0,y-6)).key)&&!/^(trench|nomans|sdevas)/.test(G.square(Math.min(G.n-1,x+6),y).key))far++;}}
    check(m.mapList===(k===1?'scoast':'sbaron')&&rail>1900&&trench>1000&&far<trench*.03,'map '+k+': the railway blocks take srails (rails '+rail+', trench pictures '+trench+', '+far+' away from the front)');
    const W=RF.read(G,Gd.kindOf),w=W&&C.frontLine(W.lines[0].points,{rules:RF.RULES,ok:(x,y)=>!W.wet(x,y)}),one=w&&w.stretch(3),two=w&&w.stretch(3);
    check(!!W&&W.lines.reduce((a,l)=>a+l.points.length,0)>100&&one.trenches.some(t=>t.line==='front')&&one.trenches.some(t=>t.line==='communication')&&one.wire.length>0&&JSON.stringify(one)===JSON.stringify(two),'map '+k+': a front along the map\'s own band ('+(w?Math.round(W.lines.length):0)+' lines), its works the same every time');}}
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
   const least={0:100,1:160,2:75,3:52,4:27}[k],aeros=L.filter(x=>x.kind==='aerodrome').length,dumps=L.filter(x=>x.kind==='supply dump').length;
   check(g&&g.of===aeros+dumps&&g.matched>=least&&(!want[k]||L.some(x=>x.name===want[k])),'map '+k+': its aerodromes and supply dumps fall on its own aerodrome ground ('+(g&&g.matched)+' of '+(g&&g.of)+')');}
  {const L=R.landmarks(rb.get('lndmrks0.dat')),A=R.landmarks(rb.get('lndmrks1.dat'));check(L[0].name==='Le Fere'&&L[0].kind==='aerodrome'&&L[0].id===0&&L.filter(x=>x.kind==='aerodrome').length===86&&L.find(x=>x.name==='G1').kind==='supply dump'&&L.find(x=>x.name==='Chalons Sur-Marne').kind==='city'&&A.some(x=>x.kind==='aerodrome'&&x.id===240&&x.name==='Bailleul'),'landmarks read from byte 100: 86 aerodromes on the Marne (Le Fere first, id 0), G1 a supply dump, Bailleul aerodrome 240 in Flanders');}
  /* the flight model's files: read, and then every plane flown against its own figures */
  if(fs.existsSync(path.join(dir,'FMPARAM3.DAT'))&&fs.existsSync(path.join(dir,'ACSPECS3.DAT'))){const FM=F.flight(D('FMPARAM3.DAT')),old=F.flight(D('FMPARAMS.DAT')),S=F.flightSpecs(D('ACSPECS3.DAT'),D('FMPARAM3.DAT'),rb),N=i=>names[i];
   check(FM.length===48&&!FM[17]&&!FM[18]&&FM[36].authentic&&!old[36].authentic,'flight model: 48 records, none for the Zeppelin and the balloons; FMPARAM3 is in the newer form, FMPARAMS the older');
   check(Math.round(FM[36].weight)===1460&&Math.round(FM[36].power)===130&&FM[36].engine.hp===130&&FM[36].engine.rpm===1200&&FM[37].engine.rpm===1600&&Math.round(FM[37].power)===200&&Math.round(FM[10].power)===110,'the Camel weighs 1,460 lb with 130 hp at 1,200 turns; the S.E.5a has 200 hp at 1,600; the Dr.I 110 hp');
   const rot=[0,10,19,20,21,24,28,33,34,36,40],inl=[4,6,8,15,16,23,27,37];check(rot.every(i=>FM[i].engine.gyro>0)&&inl.every(i=>FM[i].engine.gyro===0)&&FM[30].engine.gyro<0,'only the rotary-engined planes have a gyroscope, and the D.H.2 pusher\'s turns the other way');
   check(Math.abs(Math.sqrt(FM[36].prop.disc/Math.PI)*2-8.93)<.01&&FM[37].prop.blades===4&&FM[36].prop.blades===2,'the Camel\'s propeller is 8.9 feet across with two blades, the S.E.5a\'s has four');
   const foil=F.airfoil(rb.get(F.FOILS[FM[36].wing.foil]));check(F.FOILS[FM[36].wing.foil]==='wingj006.dat'&&foil.lift.length===23&&Math.abs(foil.clmax-1.651)<.001&&Math.abs(foil.stall-13.3)<.001,'the Camel\'s wing section (wingj006) reads: most lift 1.65 at 13 degrees');
   check(F.FOILS.every(n=>rb.has(n)&&F.airfoil(rb.get(n)).lift.length>20),'all twenty wing sections read');
   const fly=S.map((s,i)=>s&&s.weight&&i<43?i:-1).filter(i=>i>=0);let worstTop=0,worstClimb=0,wt='',wc='',eta=0;
   for(const i of fly){const s=S[i],M=PL.model(s),top=FL.topSpeed(s),rc=FL.climbRate(s),a=Math.abs(top/s.top-1),b=Math.abs(rc/s.climb-1);if(a>worstTop){worstTop=a;wt=N(i)+' '+top.toFixed(1)+' of '+s.top;}if(b>worstClimb){worstClimb=b;wc=N(i)+' '+Math.round(rc)+' of '+s.climb;}if(M.eta>.4&&M.eta<1.1)eta++;}
   check(fly.length===38&&worstTop<.02,'all '+fly.length+' planes flown level reach their own top speed within 2% (worst: '+wt+' mph)');
   check(worstClimb<.05,'and climb at their own rate within 5% (worst: '+wc+' ft/min)');
   check(eta>=fly.length-1,'the thrust the fit needs is 40 to 110% of the engine\'s own power for '+eta+' of '+fly.length+' planes: weight, span and power are read right');
   const tt=i=>FL.turnTime(S[i],1).t,camR=tt(36),camL=FL.turnTime(S[36],-1).t,dr=tt(10),spad=tt(23),se=tt(37);
   check(camR<spad*.8&&dr<spad*.8&&camL<spad,'the Camel and the Dr.I turn inside the Spad VII (a full turn in '+camR.toFixed(1)+', '+dr.toFixed(1)+' and '+spad.toFixed(1)+' s)');
   check(camR<camL*.95,'the Camel turns quicker to the right ('+camR.toFixed(1)+' against '+camL.toFixed(1)+' s); the S.E.5a the same both ways: '+(Math.abs(se-FL.turnTime(S[37],-1).t)<.3));
   check(S[23].top>S[36].top&&S[37].top>S[10].top&&FL.diveSpeed(S[23])>FL.diveSpeed(S[36])+5&&FL.diveSpeed(S[37])>FL.diveSpeed(S[10])+5,'the Spad VII and the S.E.5a are faster than the Camel and the Dr.I, and out-dive them');
   const M=PL.model(S[36]),c=PL.ceiling(M),p=FL.mk(S[36],c+400,PL.perf(M,c+400).vy);for(let i=0;i<120*60;i++)p.step(1/120,FL.pilot(p,{speed:PL.perf(M,c+400).vy}),()=>0);
   check(c>5000&&c<7500&&p.pos.y<c+400,'the Camel\'s ceiling is '+Math.round(c/.3048)+' ft, and above it, it sinks');
   check(S[36].roll>S[23].roll&&S[0].roll<S[36].roll*.6&&S[10].yaw>S[36].yaw*1.5,'the Camel rolls faster than the Spad VII, the wing-warping Eindecker slowest, and the Dr.I has the most rudder');
   {const O=F.flightSpecs(D('Acspecs.dat'),D('FMPARAMS.DAT'),rb),f=PL.perf(PL.model(O[36]),0);check(!O[36].gyro&&Math.round(O[36].weight)===1219&&Math.abs(f.top/PL.MPH-112)<.5&&Math.abs(f.climb/PL.FPM-1181)<15,'the older files give the Camel too, fitted to their own figures (112 mph, 1,181 ft/min)');
    check(F.flightSpecs(D('Acspecs.dat'),null,rb)[36].top===112,'and with no flight model file the planes still have their speeds and climb');}
   {let seed=5;const R0=Math.random;Math.random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};let crashed=0,stalled=0,runs=0;
    for(const [me,foes] of [[36,[15,8]],[15,[36,27]],[23,[10,6]],[37,[0,16]]])for(const k of ['weave','circle','dive']){const r=FL.fight(S[me],foes.map(i=>S[i]),FL.scripts[k],120);crashed+=r.crashed;stalled+=r.stalled;runs++;}
    Math.random=R0;check(crashed===0&&stalled/runs<.08,'the game\'s planes with enemy pilots: '+runs+' fights, none flown into the ground, stalled '+(stalled/runs*100).toFixed(1)+'% of the time');}}
  {const m3=T.read(D('BARON3.TED')),L3=R.landmarks(rb.get('lndmrks3.dat')),g3=F.fitGeo(m3,rb,L3);let mx=0;for(const v of m3.grid(4).h)mx=Math.max(mx,v);
   const top=m3.heights[mx]/F.UNIT;check(g3.heights>g3.tall*.6&&top>1100&&top<1500,'Alsace: most landmarks find the ground at their own heights, and the Vosges rise to '+Math.round(top)+' m');}
  {const h=x=>x.toString(16).padStart(2,'0'),L=R.landmarks(rb.get('lndmrks0.dat'));check(L.every(m=>rb.has('lo02'+h(m.kindNo)+h(m.layout)+'.dat')),'every landmark on the Marne has its layout (lo02 kind layout)');
   const grp=R.layout(rb.get('lo130000.dat'));check(grp.length>0&&grp.every(o=>rb.has(h(o.cls)+h(o.no)+'8000.dts')),'a class 13 group is a layout of shapes the game has');}
  const lay=R.layout(rb.get('lo020003.dat'));check(lay.length===35&&lay.every(o=>rb.has(o.cls.toString(16).padStart(2,'0')+o.no.toString(16).padStart(2,'0')+'8000.dts')),'an aerodrome\'s layout names only shapes the game has');}
 {const L=R.layers([rb,p3]),C=Pit.cockpits(rb.get('cockpit.dat'));check(C.size===22&&C.get(10).panel==='PanelG'&&C.get(10).dd.name==='gdd'&&C.get(10).dd.y===283&&C.get(36).panel==='Panela'&&C.get(20).panel==='PanelF','cockpit.dat: 22 planes\' panels; the Dr.I\'s is German, its dashboard gdd at 283');
  check([...C.values()].every(c=>L.has(c.dd.name+'.bmp')&&(!c.gun||L.has(c.gun.name+'.bmp'))),'every cockpit\'s dashboard and gun pictures are in the archives');
  let panels=0,good=0,dials=0;for(const n of ['A','F','G'])for(const lv of ['A','B','E']){const f='PANEL'+n+lv+'.DAT';if(!fs.existsSync(path.join(dir,f)))continue;panels++;const P=Pit.panel(D(f)),nat=n==='G'?'g':n==='F'?'f':'a';
   if(P.length>=6&&P.every(it=>it.nation===nat&&it.x>=0&&it.x<640&&it.y>=0&&it.y<320&&Pit.pictures(it.nation,it.kind).every(x=>L.has(x+'.bmp'))))good++;dials+=P.length;}
  check(panels===9&&good===9,'the nine panels (three sides, three sets) read: '+dials+' instruments, each of its own side, on the dashboard, with the game\'s pictures for it');
  check(Pit.pitFor(10,'german',L)===10&&Pit.pitFor(3,'german',L)===4&&Pit.pitFor(36,'allied',L)===36,'the Roland C.II, whose cockpit is in the older form with no material list or cockpit.dat record, is flown from its side\'s (the Albatros D.II\'s); the Dr.I and the Camel from their own');
  check(Pit.panel(D('PANELGE.DAT')).length===19&&Pit.panel(D('PANELAA.DAT')).length===11&&Pit.panel(D('PANELGA.DAT')).filter(x=>x.name==='clamp').length===4,'the German full panel has 19 instruments, the Allied few 11, and four clamps hold the German few');}
 /* the campaign data (redbaron/rbcampaign.js, FORMATS.md) */
 if(fs.existsSync(path.join(dir,'squadron.dat'))&&fs.existsSync(path.join(dir,'rbshell.vol'))){const sh=R.vol(D('rbshell.vol')),S=C.squadrons(D('squadron.dat'));
  const no1=S.find(x=>x.name==='1'),j11=S.find(x=>x.name==='Jasta 11');
  check(S.length===189&&no1&&no1.nation==='british'&&no1.role==='fighter'&&no1.planes[0].plane===19&&no1.planes[no1.planes.length-1].plane===37&&no1.planes[no1.planes.length-1].from===C.day(1918,1,1),'SQUADRON.DAT: 189 squadrons; No. 1 flew the Morane first and the S.E.5a from 1 January 1918');
  check(j11&&j11.side==='german'&&j11.quality==='elite'&&j11.planes.some(p=>p.plane===10),'Jasta 11 is German, elite, and flew the Dr.I');
  const aer=new Map(),names=C.strings(sh.get('aerostr.dat'));
  for(let k=0;k<5;k++)R.landmarks(rb.get('lndmrks'+k+'.dat')).forEach(m=>{if(m.kind==='aerodrome')aer.set(m.id,m);});
  check(S.every(x=>x.bases.every(b=>aer.has(b.aero)))&&aer.get(240).name==='Bailleul'&&names.get(240)==='Bailleul','every squadron\'s aerodrome is a landmark of kind 0, by the id aerostr.dat names it with (240 Bailleul)');
  const P=C.pilots(D('Pilots.dat')),mvr=P.find(x=>x.surname==='Richthofen'&&x.first==='Manfred von'),rd=P.find(x=>x.surname==='Rhys Davids');
  check(P.length===60&&mvr&&mvr.kills.length===80&&P.find(x=>x.surname==='Fonck').kills.length===75&&rd.kills[0].day===C.day(1917,5,23),'PILOTS.DAT: 60 aces; Richthofen 80 victories, Fonck 75, Rhys Davids\' first on 23 May 1917');
  const at=C.at({squadrons:S,aerodromes:aer},C.day(1917,4,23));check(at.length>40&&at.some(x=>x.sq.name==='Jasta 11'&&x.planes.includes(6)),'on 23 April 1917 Jasta 11 is at the front with the Albatros D.III');
  const O=C.offensives(rb.get('offense.dat'));check(O.length===41&&O.some(o=>o.map===2&&o.nation==='german'&&o.from<=C.day(1916,3,10)&&o.to>=C.day(1916,3,10)),'offense.dat: 41 offensives, Verdun 1916 by the Germans among them');
  const dv=C.divisions(rb.get('brigade2.dat'));check(dv.length===37&&dv.some(d=>d.nation==='american')&&dv.some(d=>d.side==='german'),'brigade2.dat: the divisions on the Verdun front, American and German among them');
  {const Ro=require('../redbaron/rbrooms.js'),it=Ro.previewItems(sh.get('previtem.dat'));check(it.length===83&&[0,1,2,3].every(p=>it.some(x=>x.page===p))&&it.filter(x=>x.page<2).every(x=>x.cls===3),'previtem.dat: 83 things on four pages, the planes on the first two');
   const RM=Ro.ROOMS,pics=Object.values(RM).flatMap(r=>[].concat(typeof r.pic==='string'?r.pic:Object.values(r.pic),typeof r.pal==='string'?r.pal:Object.values(r.pal),r.pba||[],r.platePba||[],r.platePal||[]));   /* the books and boards have no plates of their own */
   check(pics.every(n=>sh.has(n)),'every room\'s picture, palette and plates are in rbshell.vol: '+pics.filter(n=>!sh.has(n)).join(', '));
   const sf=path.join(dir,'..','Single');if(fs.existsSync(sf)){const L=fs.readdirSync(sf).filter(f=>/\.dsc$/i.test(f)).map(f=>Ro.singles(f,fs.readFileSync(path.join(sf,f))));
     check(L.length>10&&L.every(d=>d&&d.text&&S.some(q=>q.id===d.squadron)&&d.type<14),'the game\'s single missions (Single/*.DSC): '+L.length+', each with words, a type and a squadron of SQUADRON.DAT');}}
  const sv=C.service(sh.get('germanac.dat'));check(sv.find(x=>x.plane===10).from===C.day(1917,8,14),'germanac.dat: the Dr.I at the front from 14 August 1917 (the game\'s day numbers, as its own builder writes them)');
  {const hx=n=>n.toString(16).padStart(2,'0');let all=0,laid=0,own=0;for(let k=0;k<4;k++)for(const d of C.divisions(rb.get('brigade'+k+'.dat'))){all++;const f='lo01'+hx(d.layout)+'00.dat';if(!rb.has(f))continue;laid++;const L=R.layout(rb.get(f));if(L.length&&L.every(o=>o.cls===0x13&&(d.side==='allied'?o.no<=1:o.no>=2)))own++;}
   check(all>100&&laid===all&&own>=all-3,'every division of the front has its own layout lo01 NN 00 ('+laid+' of '+all+'), groups of its own side in nearly all ('+own+')');}
  {const sg=path.join(dir,'..','Single');if(fs.existsSync(sg)){const S=C.squadrons(D('squadron.dat')),l=fs.readdirSync(sg).filter(f=>/\.dsc$/i.test(f));let good=0;
    for(const f of l){const x=C.single(fs.readFileSync(path.join(sg,f)));if(x.text.length>10&&x.kind>=0&&x.kind<=13&&x.name&&S.some(q=>q.id===x.squadron))good++;}
    check(l.length>10&&good===l.length,'every single mission the shell keeps (Single/*.DSC) gives its words, its mission type and a squadron of SQUADRON.DAT ('+good+' of '+l.length+')');}}
  const O2=C.objects(D('OBJDAT.DAT'));check(O2.list.length===194&&O2.get(8,8).strength===2000&&O2.get(9,27).strength===15000&&O2.get(9,27).parts===8,'OBJDAT.DAT: a balloon\'s strength 2,000, a factory\'s 15,000 in eight parts');
  check(C.strings(sh.get('mission.dat')).get(7).startsWith('a stunning success')&&C.strings(sh.get('briefstr.dat')).get(306)==='balloon attack','the debrief\'s and the brief\'s words read from mission.dat and briefstr.dat');
  /* each mission on the Marne, for both sides, in the game's own world: its squadrons, front, landmarks and layouts */
  const data=await Mi.load(async n=>{const f={'SQUADRON.DAT':'squadron.dat','PILOTS.DAT':'Pilots.dat','OBJDAT.DAT':'OBJDAT.DAT','RBSHELL.VOL':'rbshell.vol'}[n];return f&&fs.existsSync(path.join(dir,f))?new Uint8Array(D(f)):null;},rb);
  const m0=T.read(D('BARON0.TED')),L0=R.landmarks(rb.get('lndmrks0.dat')),t0=F.terrain(THREE,rb,m0,{pal:R.palette(rb.get('summer.pal')),geo:F.fitGeo(m0,rb,L0)}),specs=F.specs(D('Acspecs.dat'));
  const SKR=require('../mod/yaml.js').parse(fs.readFileSync(path.join(__dirname,'../rulesets/redbaron/skill.yaml'),'utf8'));
  for(const kind of Mi.KINDS.map(k=>k.id))for(const [plane,side] of [[10,'german'],[36,'allied']]){const M=MF.fly(kind,{t:t0,marks:L0,files:rb},data,{plane,side,map:0,specs,limit:900,target:3,home:M=>M.home.clone(),skillRules:SKR,slider:.5});
    check(M&&M.result&&M.result.success&&(kind!=='ground'||M.targets>5),'the Marne, '+side+': a '+kind+' mission starts and a script wins it ('+(M?M.brief[0]+'; '+M.result.lines[0]:'')+')');
    const crew=[...(M.theirs||[]),...(M.ours||[])];check(crew.length&&crew.every(e=>e.panic&&e.persist&&e.skills&&e.skills.pull>=0),'the Marne, '+side+', '+kind+': every computer pilot flies by the game\'s own skill rules (skill.yaml)');}}
 if(p3)check(p3.has('03008f00.dts')&&R.shape(p3.get('03008f00.dts')).meshes.length>0,'the 3Dfx archive\'s cockpit shapes read');
 /* the shell: its pictures, the films in Data/Video and the music in Shellsnd (redbaron/rbshell.js, lib/fli.js, lib/avi.js) */
 if(fs.existsSync(path.join(dir,'rbshell.vol'))){const sh=R.vol(D('rbshell.vol')),pl=Sh.pictures(sh.get('rmmain.pba'));
  {const b=D('rbshell.vol'),h=R.volHead(b.subarray(0,16));check(h<200000&&R.volNames(b.subarray(0,h)).length===sh.names().length,'the shell archive\'s names from its index alone ('+h+' bytes)');
   R.loose(new Map([['click.wav',new Uint8Array([1,2,3])]]));check(sh.get('click.wav').length===3,'a loose CLICK.WAV (as a mod drops in Data/Simpatch) is read in the shell archive\'s place');R.loose(null);check(sh.get('click.wav').length>3,'and the archive\'s own again without it');}
  check(pl.length===15&&pl[0].w===312&&pl.slice(1).every(q=>q.w===156&&q.h===38),'the main menu\'s plates (rmmain.pba): a heading and fourteen buttons');
  check(['title.bmp','rmmain.bmp'].every(n=>{const b=R.bitmap(sh.get(n));return b.w===640&&b.h===480;})&&R.palette(sh.get('title.pal'))&&R.palette(sh.get('rmmain.pal')),'the title and the main room, 640 by 480, with their palettes');}
 /* the books and boards (rbpage.js, rbbooks.js, rbboard.js): the game's fonts, a page drawn from its pictures, the planner's
    region maps against the landmarks, the plane specifications, the game's day numbers */
 if(fs.existsSync(path.join(dir,'rbshell.vol'))&&fs.existsSync(path.join(dir,'rb.vol'))){const sh=R.vol(D('rbshell.vol')),rb=R.vol(D('rb.vol'));global.RabRB=R;global.RabRBShell=Sh;const PG=require('../redbaron/rbpage.js'),Bk=require('../redbaron/rbbooks.js'),Bd=require('../redbaron/rbboard.js');
  const f8=PG.font(sh.get('cour8.pft')),ch=PG.font(sh.get('chalk10.pft'));check(f8.first===1&&f8.plain&&f8.width('Almenroeder, Karl')===119&&ch.first===32&&!ch.plain,'the books\' fonts: cour8.pft plain from character 1 (Almenroeder, Karl 119 dots wide, as on the original\'s page), chalk10.pft coloured from character 32');
  const pg=PG.page(640,480),bl=R.bitmap(sh.get('blotter.bmp'));pg.blit(bl,0,0,{solid:true});pg.blit(Sh.pictures(sh.get('dosace.pba'))[1],64,34);const n0=pg.px[100*640+100];pg.text(f8,'Almenroeder, Karl',355,90,7);
  check(bl.w===640&&n0!==bl.px[100*640+100]&&pg.px.some((v,i)=>v===7&&i%640>=355),'a book page: the blotter, the Historical Aces\' title page over it at 64, 34, words in its font');
  check(pg.wrap(f8,' Karl Almenroeder was born in the small Rhineland town of Wald in 1895.  The son',228)[0]===' Karl Almenroeder was born in','a page\'s lines keep the paragraph\'s indent, as the book shows it');
  const L0=R.landmarks(rb.get('lndmrks0.dat')),sois=L0.find(l=>l.name==='Soissons'),q=PG.mapXY(0,sois.lat,sois.lon);check(Math.abs(q.x/2+10-330)<3&&Math.abs(q.y/2+10-166)<3,'the planner\'s Marne map: Soissons where the original\'s planner draws it (half size, from 10, 10)');
  check(PG.REGIONS.length===5&&[1,2,3,4].every(i=>R.bitmap(sh.get(PG.REGIONS[i].pic)).w===1220),'five region maps (planreg0 to 4, 1220 by 900), the four fronts\' with their fits');
  const ps=sh.get('planespc.dat');check(ps&&ps.length===100+38*84,'planespc.dat: 38 planes\' specifications of 84 bytes');
  check(C.dateText(C.fromJulian(2421745))==='1 June 1918','the game\'s day 2421745 is 1 June 1918 (the original\'s own builder saves that day for 1 June)');
  check(typeof Bk.create==='function'&&typeof Bd.create==='function'&&Bd.LOG&&typeof Bd.LOG.start==='function','the books, the boards and the flight\'s log for the debrief load');}
 const vid=path.join(dir,'Video');if(fs.existsSync(vid)){const list=fs.readdirSync(vid);let films=0,good=0,frames=0;
  for(const f of list.filter(f=>/\.flc$/i.test(f))){films++;try{const v=FLI.open(new Uint8Array(fs.readFileSync(path.join(vid,f))));for(let i=0;i<v.frames;i++)v.next();frames+=v.frames;if(v.w>0&&v.speed>0)good++;}catch(e){console.log('  '+f+': '+e.message);}}
  check(films>100&&good===films,'every film in Data/Video plays through ('+good+' of '+films+', '+frames+' frames)');
  const named=[...Sh.FILMS.start,Sh.FILMS.room,...Object.values(Sh.FILMS.won),...Object.values(Sh.FILMS.dead)];check(named.every(n=>list.some(f=>f.toUpperCase()===n)),'the films the page plays are all there: '+named.join(', '));
  const avi=n=>{const f=list.find(x=>x.toUpperCase()===n);return f?A.open(new Uint8Array(fs.readFileSync(path.join(vid,f)))):null;};
  const si=avi('SIERRA.AVI');if(si){let k=0;while(si.next())k++;const s=si.sound();check(si.codec==='cvid'&&k===si.frames&&k>50&&s&&s.channels[0].length/s.rate>4,'SIERRA.AVI: '+k+' Cinepak pictures of '+si.w+' by '+si.h+' and '+(s?(s.channels[0].length/s.rate).toFixed(1):0)+' s of MS ADPCM sound');}
  const it=avi('INTRO.AVI');if(it){const s=it.sound();check(it.codec==='iv41'&&!it.canPlay&&s&&s.channels.length===2&&s.channels[0].length/s.rate>60,'INTRO.AVI: its pictures are Indeo 4 (not drawn yet), its sound reads ('+(s?(s.channels[0].length/s.rate).toFixed(1):0)+' s)');}}
 const snd=path.join(dir,'..','Shellsnd');if(fs.existsSync(snd)){const l=fs.readdirSync(snd).map(f=>f.toUpperCase());check([...Sh.FILMS.music,Sh.FILMS.debrief].every(n=>l.includes(n)),'the menu\'s music and the debriefing\'s are in Shellsnd');}
 done();})();
if(!dir||!fs.existsSync(path.join(dir,'rb.vol')))done();
function done(){console.log(bad?'red baron: '+bad+' of '+n+' FAILED':'red baron: all '+n+' checks passed');process.exit(bad?1:0);}
