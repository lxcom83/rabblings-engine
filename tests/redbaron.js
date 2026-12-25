/* Red Baron 3D: the readers against the player's own files, and the flight and the fight without them.
     node tests/redbaron.js <the game's Data folder>
   Without the folder only the parts that need no game files are tried. Nothing of the game is kept in the repository. */
global.window=global;global.THREE=require('../lib/three/three.min.js');
const fs=require('fs'),path=require('path'),R=require('../redbaron/rbfiles.js'),T=require('../redbaron/rbted.js'),F=require('../redbaron/rbfly.js'),Fi=require('../flight/fight.js'),Pit=require('../redbaron/rbpit.js');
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
/* the cockpit's dials: where the needles point, read from the dials' own numbers */
check(Pit.angle(3,100)===180&&Pit.angle(3,160)===358&&Pit.angle(4,1600,'a')===0&&Pit.angle(4,1000,'g')===185&&Pit.angle(6,0)===270&&Pit.angle(1,3000)===90,'the dials: 100 mph at six, 1600 rpm at twelve, level flight at nine, 3000 feet at three');
check(Pit.which(13).nation==='g'&&Pit.which(13).name==='climb'&&Pit.which(40).name==='climb'&&Pit.which(12).nation==='f'&&Pit.which(105).name==='clamp','instrument numbers: French 2k, German 2k+1, Allied 34+k');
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
   check(none===0&&jump<g.n*g.nd*.002,f+': every coarse cell has ground, and the heights run on across the blocks ('+m.blocks+' by '+m.rows+')');}
 {const want={0:'Chalons Sur-Marne',1:'Coxyde',2:'Bar Le Duc',3:'Colmar'};for(const k of [0,1,2,3,4]){if(!fs.existsSync(path.join(dir,'BARON'+k+'.TED')))continue;const m=T.read(D('BARON'+k+'.TED')),L=R.landmarks(rb.get('lndmrks'+k+'.dat')),g=F.fitGeo(m,rb,L);
   check(g&&g.matched>=Math.ceil(g.of*.55)&&(!want[k]||L.some(x=>x.name===want[k])),'map '+k+': its landmarks fall on its own aerodrome ground ('+(g&&g.matched)+' of '+(g&&g.of)+')');}
  if(fs.existsSync(path.join(dir,'FMPARAMS.DAT'))){const H=F.handling(D('FMPARAMS.DAT'));check(H[23]&&Math.abs(H[23].roll-.6)<.01&&H[15].roll>H[23].roll&&H[36].yaw>H[23].yaw&&!H[17],'flight model: the Spad VII rolls slower than the Fokker D.VII, the Camel has the most rudder, the Zeppelin is not flown');}
  {const m3=T.read(D('BARON3.TED')),L3=R.landmarks(rb.get('lndmrks3.dat')),g3=F.fitGeo(m3,rb,L3);let mx=0;for(const v of m3.grid(4).h)mx=Math.max(mx,v);
   check(g3.heights>g3.tall*.6&&F.heightOf(mx)>1100&&F.heightOf(mx)<1500,'Alsace: most landmarks find the ground at their own heights, and the Vosges rise to '+Math.round(F.heightOf(mx))+' m');}
  {const h=x=>x.toString(16).padStart(2,'0'),L=R.landmarks(rb.get('lndmrks0.dat'));check(L.every(m=>rb.has('lo02'+h(m.kindNo)+h(m.layout)+'.dat')),'every landmark on the Marne has its layout (lo02 kind layout)');
   const grp=R.layout(rb.get('lo130000.dat'));check(grp.length>0&&grp.every(o=>rb.has(h(o.cls)+h(o.no)+'8000.dts')),'a class 13 group is a layout of shapes the game has');}
  const lay=R.layout(rb.get('lo020003.dat'));check(lay.length===35&&lay.every(o=>rb.has(o.cls.toString(16).padStart(2,'0')+o.no.toString(16).padStart(2,'0')+'8000.dts')),'an aerodrome\'s layout names only shapes the game has');}
 {const L=R.layers([rb,p3]),C=Pit.cockpits(rb.get('cockpit.dat'));check(C.size===22&&C.get(10).panel==='PanelG'&&C.get(10).dd.name==='gdd'&&C.get(10).dd.y===283&&C.get(36).panel==='Panela'&&C.get(20).panel==='PanelF','cockpit.dat: 22 planes\' panels; the Dr.I\'s is German, its dashboard gdd at 283');
  check([...C.values()].every(c=>L.has(c.dd.name+'.bmp')&&(!c.gun||L.has(c.gun.name+'.bmp'))),'every cockpit\'s dashboard and gun pictures are in the archives');
  let panels=0,good=0,dials=0;for(const n of ['A','F','G'])for(const lv of ['A','B','E']){const f='PANEL'+n+lv+'.DAT';if(!fs.existsSync(path.join(dir,f)))continue;panels++;const P=Pit.panel(D(f)),nat=n==='G'?'g':n==='F'?'f':'a';
   if(P.length>=6&&P.every(it=>it.nation===nat&&it.x>=0&&it.x<640&&it.y>=0&&it.y<320&&Pit.pictures(it.nation,it.kind).every(x=>L.has(x+'.bmp'))))good++;dials+=P.length;}
  check(panels===9&&good===9,'the nine panels (three sides, three sets) read: '+dials+' instruments, each of its own side, on the dashboard, with the game\'s pictures for it');
  check(Pit.pitFor(10,'german',L)===10&&Pit.pitFor(3,'german',L)===4&&Pit.pitFor(36,'allied',L)===36,'the Roland C.II, whose cockpit is in the older form, is flown from its side\'s (the Albatros D.II\'s); the Dr.I and the Camel from their own');
  check(Pit.panel(D('PANELGE.DAT')).length===19&&Pit.panel(D('PANELAA.DAT')).length===11&&Pit.panel(D('PANELGA.DAT')).filter(x=>x.name==='clamp').length===4,'the German full panel has 19 instruments, the Allied few 11, and four clamps hold the German few');}
 if(p3)check(p3.has('03008f00.dts')&&R.shape(p3.get('03008f00.dts')).meshes.length>0,'the 3Dfx archive\'s cockpit shapes read');}
console.log(bad?'red baron: '+bad+' of '+n+' FAILED':'red baron: all '+n+' checks passed');process.exit(bad?1:0);
