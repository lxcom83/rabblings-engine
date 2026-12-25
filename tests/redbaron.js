/* Red Baron 3D: the readers against the player's own files, and the flight and the fight without them.
     node tests/redbaron.js <the game's Data folder>
   Without the folder only the parts that need no game files are tried. Nothing of the game is kept in the repository. */
global.window=global;global.THREE=require('../lib/three/three.min.js');
const fs=require('fs'),path=require('path'),R=require('../redbaron/rbfiles.js'),T=require('../redbaron/rbted.js'),F=require('../redbaron/rbfly.js'),Fi=require('../flight/fight.js');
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
/* missions without the game's files: a flat world of our own with a front, and each mission flown by a script */
const Mi=require('../redbaron/rbmission.js'),FM=require('../flight/mission.js'),FL=require('./rbmission_fly.js'),C=require('../redbaron/rbcampaign.js');
{const scene={add(){},remove(){}},fight=Fi.create(THREE,scene,{heightAt:()=>0}),G=FM.create(THREE,scene,{heightAt:()=>0,fight});
 const shed=G.addTarget({x:0,y:0,z:0,heading:.5,box:[-5,-10,0,5,10,6],strength:1000});const a=new THREE.Vector3(0,3,60),b=new THREE.Vector3(0,3,-60);
 const p=F.plane(null);p.pos=new THREE.Vector3(0,50,0);p.quat=new THREE.Quaternion();p.speed=0;const E=fight.addPlane(p,{side:'a'});
 let n=0;for(let i=0;i<9;i++)if(G.hitGround(a,b,E))n++;check(n===9&&!shed.dead&&shed.hp===100,'rounds through a shed hit it, 100 of its strength each');
 check(!G.hitGround(new THREE.Vector3(20,3,60),new THREE.Vector3(20,3,-60),E),'a round past the shed misses it');
 G.setBombs(E,1);G.drop(E);for(let i=0;i<600&&G.falling;i++)G.step(1/60);check(shed.dead&&G.tally(E).bombHits===1&&G.bombs(E)===0,'a bomb from above destroys what is left of it');}
const flat=(()=>{const marks=[],div=[];for(let lon=8;lon<=52;lon+=4){div.push({side:'german',nation:'german',lat:33,lon,name:'g'});div.push({side:'allied',nation:'british',lat:27,lon:lon+1,name:'a'});}
  for(const [kindNo,side,lat,lon,name] of [[3,'german',36,30,'Nordhof'],[3,'allied',23,28,'Southam'],[1,'allied',22,32,'Southam'],[1,'german',37,26,'Nordstadt'],[0,'allied',24,20,'Field A'],[0,'german',36,40,'Feld G'],[5,'german',35.5,22,'Werk'],[5,'allied',24,40,'Works']])
    marks.push({kindNo,kind:'?',side,lat,lon,name,layout:0});
  const t={heightAt:()=>0,place:(lat,lon)=>[lon*1000,-lat*1000],size:[60000,60000],centre:[30000,-30000]};
  return {world:{t,marks},data:{squadrons:[],pilots:[],strings:new Map(),briefs:new Map(),divisions:[div],ids:[[]],service:[]}};})();
for(const kind of Mi.KINDS.map(k=>k.id))for(const [plane,side] of [[10,'german'],[36,'allied']]){
  const M=FL.fly(kind,flat.world,flat.data,{plane,side,map:0,limit:900,target:3,home:M=>M.home.clone()});
  check(M&&M.result&&M.result.success,'a '+kind+' mission ('+side+', our own flat world) starts and a script wins it: '+(M&&M.result?M.result.lines[0]+' '+JSON.stringify(M.result.numbers):'no mission'));}
const dir=process.argv[2];
if(!dir||!fs.existsSync(path.join(dir,'rb.vol')))console.log('(no game folder given: the readers were not tried on the game\'s files)');
else (async()=>{const D=f=>fs.readFileSync(path.join(dir,f)),rb=R.vol(D('rb.vol'));const p3=fs.existsSync(path.join(dir,'3dpatch','3dpatch.vol'))?R.vol(D('3dpatch/3dpatch.vol')):null;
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
 /* the campaign data (redbaron/rbcampaign.js, FORMATS.md) */
 if(fs.existsSync(path.join(dir,'squadron.dat'))&&fs.existsSync(path.join(dir,'rbshell.vol'))){const sh=R.vol(D('rbshell.vol')),S=C.squadrons(D('squadron.dat'));
  const no1=S.find(x=>x.name==='1'),j11=S.find(x=>x.name==='Jasta 11');
  check(S.length===189&&no1&&no1.nation==='british'&&no1.role==='fighter'&&no1.planes[0].plane===19&&no1.planes[no1.planes.length-1].plane===37&&no1.planes[no1.planes.length-1].from===C.day(1918,1,1),'SQUADRON.DAT: 189 squadrons; No. 1 flew the Morane first and the S.E.5a from 1 January 1918');
  check(j11&&j11.side==='german'&&j11.quality==='elite'&&j11.planes.some(p=>p.plane===10),'Jasta 11 is German, elite, and flew the Dr.I');
  const ids=[0,1,2,3,4].map(k=>C.landmarkIds(rb.get('lndmrks'+k+'.dat'))),aer=new Map(),names=C.strings(sh.get('aerostr.dat'));
  for(let k=0;k<5;k++)R.landmarks(rb.get('lndmrks'+k+'.dat')).forEach((m,i)=>{if(m.kindNo===0)aer.set(ids[k][i],m);});
  check(S.every(x=>x.bases.every(b=>aer.has(b.aero)))&&aer.get(240).name==='Bailleul'&&names.get(240)==='Bailleul','every squadron\'s aerodrome is a landmark of kind 0, by the id aerostr.dat names it with (240 Bailleul)');
  const P=C.pilots(D('Pilots.dat')),mvr=P.find(x=>x.surname==='Richthofen'&&x.first==='Manfred von'),rd=P.find(x=>x.surname==='Rhys Davids');
  check(P.length===60&&mvr&&mvr.kills.length===80&&P.find(x=>x.surname==='Fonck').kills.length===75&&rd.kills[0].day===C.day(1917,5,23),'PILOTS.DAT: 60 aces; Richthofen 80 victories, Fonck 75, Rhys Davids\' first on 23 May 1917');
  const at=C.at({squadrons:S,aerodromes:aer},C.day(1917,4,23));check(at.length>40&&at.some(x=>x.sq.name==='Jasta 11'&&x.planes.includes(6)),'on 23 April 1917 Jasta 11 is at the front with the Albatros D.III');
  const O=C.offensives(rb.get('offense.dat'));check(O.length===41&&O.some(o=>o.map===2&&o.nation==='german'&&o.from<=C.day(1916,3,10)&&o.to>=C.day(1916,3,10)),'offense.dat: 41 offensives, Verdun 1916 by the Germans among them');
  const dv=C.divisions(rb.get('brigade2.dat'));check(dv.length===37&&dv.some(d=>d.nation==='american')&&dv.some(d=>d.side==='german'),'brigade2.dat: the divisions on the Verdun front, American and German among them');
  const sv=C.service(sh.get('germanac.dat'));check(sv.find(x=>x.plane===10).from===C.day(1917,8,13),'germanac.dat: the Dr.I at the front from 13 August 1917');
  const O2=C.objects(D('OBJDAT.DAT'));check(O2.list.length===194&&O2.get(8,8).strength===2000&&O2.get(9,27).strength===15000&&O2.get(9,27).parts===8,'OBJDAT.DAT: a balloon\'s strength 2,000, a factory\'s 15,000 in eight parts');
  check(C.strings(sh.get('mission.dat')).get(7).startsWith('a stunning success')&&C.strings(sh.get('briefstr.dat')).get(306)==='balloon attack','the debrief\'s and the brief\'s words read from mission.dat and briefstr.dat');
  /* each mission on the Marne, for both sides, in the game's own world: its squadrons, front, landmarks and layouts */
  const data=await Mi.load(async n=>{const f={'SQUADRON.DAT':'squadron.dat','PILOTS.DAT':'Pilots.dat','OBJDAT.DAT':'OBJDAT.DAT','RBSHELL.VOL':'rbshell.vol'}[n];return f&&fs.existsSync(path.join(dir,f))?new Uint8Array(D(f)):null;},rb);
  const m0=T.read(D('BARON0.TED')),L0=R.landmarks(rb.get('lndmrks0.dat')),t0=F.terrain(THREE,rb,m0,{pal:R.palette(rb.get('summer.pal')),geo:F.fitGeo(m0,rb,L0)}),specs=F.specs(D('Acspecs.dat'));
  for(const kind of Mi.KINDS.map(k=>k.id))for(const [plane,side] of [[10,'german'],[36,'allied']]){const M=FL.fly(kind,{t:t0,marks:L0,files:rb},data,{plane,side,map:0,specs,limit:900,target:3,home:M=>M.home.clone()});
    check(M&&M.result&&M.result.success&&(kind!=='ground'||M.targets>5),'the Marne, '+side+': a '+kind+' mission starts and a script wins it ('+(M?M.brief[0]+'; '+M.result.lines[0]:'')+')');}}
 if(p3)check(p3.has('03008f00.dts')&&R.shape(p3.get('03008f00.dts')).meshes.length>0,'the 3Dfx archive\'s cockpit shapes read');
 done();})();
if(!dir||!fs.existsSync(path.join(dir,'rb.vol')))done();
function done(){console.log(bad?'red baron: '+bad+' of '+n+' FAILED':'red baron: all '+n+' checks passed');process.exit(bad?1:0);}
