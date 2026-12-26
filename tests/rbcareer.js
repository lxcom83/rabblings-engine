/* Red Baron 3D: the pilot's career (redbaron/rbcareer.js). The rules on a small world of our own, then, with the game's
   Data folder, a career of several missions flown by a script over the game's own maps, saved and loaded between them.
     node tests/rbcareer.js [the game's Data folder]
   Nothing of the game is kept in the repository. */
global.window=global;global.THREE=require('../lib/three/three.min.js');
const fs=require('fs'),path=require('path'),C=require('../redbaron/rbcampaign.js'),K=require('../redbaron/rbcareer.js'),Sv=require('../lib/saves.js'),MF=require('./rbmission_fly.js');
let n=0,bad=0;const check=(ok,what)=>{n++;if(!ok){bad++;console.log('FAIL  '+what);}else if(process.env.VERBOSE)console.log('ok    '+what);};
const seeded=s=>{s=1+Math.abs((s*2654435761+12345)%2147483646);return ()=>{s=(s*16807)%2147483647;return s/2147483647;};};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const store=()=>Sv.open({game:'redbaron3d-career',id:'test',version:1,storage:Sv.memoryStore()});

/* ---------- a small world of our own: three squadrons on map 0, one re-equipping, one leaving the front ---------- */
{const sq=(id,name,nation,quality,bases,planes)=>({name,id,role:'fighter',roleNo:1,nation,side:nation==='german'?'german':'allied',quality:'?',qualityNo:quality,bases,planes});
 const d=C.day;const S=[sq(1,'Jasta 1','german',2,[{aero:10,day:d(1915,8,1)},{aero:11,day:d(1917,6,1)}],[{plane:4,from:d(1916,9,1),to:d(1917,4,30)},{plane:6,from:d(1917,2,1),to:d(1917,11,25)},{plane:10,from:d(1917,8,22),to:d(1918,8,1)}]),
   sq(2,'Jasta 2','german',4,[{aero:12,day:d(1915,8,1)}],[{plane:6,from:d(1916,9,1),to:d(1918,12,1)}]),
   sq(3,'Jasta 3','german',0,[{aero:12,day:d(1915,8,1)},{aero:99,day:d(1917,5,1)}],[{plane:6,from:d(1916,9,1),to:d(1918,12,1)}]),
   sq(4,'56','british',4,[{aero:20,day:d(1915,8,1)}],[{plane:37,from:d(1917,4,1),to:d(1918,12,1)}]),
   sq(5,'Esc Lafayette','french',3,[{aero:21,day:d(1915,8,1)}],[{plane:24,from:d(1916,1,1),to:d(1918,12,1)}]),
   sq(6,'94th Aero','american',4,[{aero:22,day:d(1918,3,1)}],[{plane:27,from:d(1918,3,1),to:d(1918,12,1)}])];
 const marks=[[10,'german'],[11,'german'],[12,'german'],[20,'allied'],[21,'allied'],[22,'allied']].map(([id,side])=>({id,kindNo:0,kind:'aerodrome',side,name:'Field '+id,lat:0,lon:0}));
 /* the figures a career goes by are read from the player's own program and acpoints.dat, never kept in the repository. Here a
    stand-in program and table with MADE-UP figures: the instructions where the career looks, and nothing else of any game */
 const MADE={german:[1100,2300,4700,9500],french:[700,1500,3100,6300],british:[900,1900,3900],american:[1300,2700,5500],good:1400,poor:-700,kill:[30,50,70,90,110]};
 const PLACES=[[0x4e653b,1,'german',0],[0x4e6559,1,'german',1],[0x4e6577,1,'german',2],[0x4e6595,1,'german',3],[0x4e65c0,1,'french',0],[0x4e65de,1,'french',1],[0x4e65fc,1,'french',2],[0x4e661a,1,'french',3],
   [0x4e6650,1,'british',0],[0x4e666e,1,'british',1],[0x4e6685,1,'british',2],[0x4e66b1,1,'american',0],[0x4e66c8,1,'american',1],[0x4e66df,1,'american',2],[0x46a614,2,'good'],[0x46a5c7,2,'poor']];
 const program=(()=>{const b=new Uint8Array(0x400+0xe6000),v=new DataView(b.buffer),pe=0x80,sec=pe+24+224;b[0]=0x4d;b[1]=0x5a;v.setUint32(0x3c,pe,true);v.setUint32(pe,0x4550,true);
   v.setUint16(pe+6,1,true);v.setUint16(pe+20,224,true);v.setUint32(pe+52,0x400000,true);v.setUint32(sec+12,0x1000,true);v.setUint32(sec+16,0xe6000,true);v.setUint32(sec+20,0x400,true);
   for(const [va,n,what,rank] of PLACES){const o=va-0x400000-0x1000+0x400;if(n===1)b[o]=0x3d;else{b[o]=0x81;b[o+1]=0xf9;}v.setFloat32(o+n,rank==null?MADE[what]:MADE[what][rank],true);}return b;})();
 const acpoints=(()=>{const b=new Uint8Array(100+11*24),v=new DataView(b.buffer);v.setUint16(20,11,true);v.setUint16(22,24,true);
   for(let r=0;r<11;r++){v.setInt32(100+r*24,r-5,true);MADE.kill.forEach((x,c)=>v.setFloat32(104+r*24+4*c,x+(r-5)*(c+1),true));}return b;})();
 const FG=K.figures(program,acpoints),FO=K.figures(null,null),at=va=>va-0x400000-0x1000+0x400;
 check(FG.from.ranks==='game'&&FG.from.kills==='game'&&same(FG.thresholds,{german:MADE.german,french:MADE.french,british:MADE.british,american:MADE.american})&&FG.good===MADE.good&&FG.poor===MADE.poor&&same(FG.kill,MADE.kill),'the career\'s figures are read from the player\'s program and acpoints.dat (the row for equal skill)');
 check(FO.from.ranks==='ours'&&FO.from.kills==='ours'&&same(FO.thresholds,K.OWN.thresholds)&&['german','french','british','american'].every(n=>FO.thresholds[n].length===4&&FO.thresholds[n].every((x,i)=>x===1500*(i+1)))&&FO.good===K.OWN.good&&FO.poor===K.OWN.poor&&same(FO.kill,K.OWN.kill),'with neither to hand the figures are our own: 1,500 more for each rank, in every service');
 {const other=program.slice();other[at(0x4e6577)]=0x90;const wrong=program.slice();new DataView(wrong.buffer).setFloat32(at(0x4e65de)+1,5,true);const neg=program.slice();new DataView(neg.buffer).setFloat32(at(0x46a5c7)+2,300,true);
  check([other,wrong,neg,program.slice(0,5000),new Uint8Array(40),acpoints].every(b=>K.figures(b,null).from.ranks==='ours')&&K.figures(null,acpoints.slice(0,150)).from.kills==='ours'&&K.figures(null,program).from.kills==='ours','another release, a changed program or a cut-off table is not read: our own figures stand in');
  const src=fs.readFileSync(path.join(__dirname,'../redbaron/rbcareer.js'),'utf8').replace(/\/\*[\s\S]*?\*\//g,''),own=new Set([1500,3000,4500,6000,40,60,80,100,120,1200,500]),layout=new Set([124,400,1100]);   /* a table's least size, and the numbers of the rank and medal strings */
  const big=(src.match(/\b\d{3,6}(\.\d+)?\b/g)||[]).map(Number).filter(x=>x>=100&&x<100000&&!own.has(x)&&!layout.has(x)&&!(x>=1914&&x<=1918)&&x!==9973);
  check(big.length===0,'the career\'s code holds no figure in the hundreds or thousands but our own, the files\' layout and the war\'s years '+JSON.stringify(big));}
 const W=K.world({squadrons:S,marks:[marks],offensives:[{map:0,from:d(1917,4,9),to:d(1917,5,16),nation:'british'}],program,shell:n=>n==='acpoints.dat'?acpoints:null});
 const W0=K.world({squadrons:S,marks:[marks],offensives:[]});
 check(K.enlistDates().length===35&&K.enlistDates()[0]===d(1916,1,1)&&K.enlistDates()[34]===d(1918,11,1),'enlistment on the first of each month, January 1916 to November 1918 (the game\'s help)');
 check(K.ranks(W,'german')[2]==='Leutnant'&&K.ranks(W,'british')[3]==='Major'&&K.medalName(W,11)==='Orden Pour le Merite','the ranks and medals have names, ours where the files are not given');
 const p=K.create(W,{first:'Hans',surname:'Test',nation:'german',day:d(1917,3,1),squadron:1});
 check(p.squadron===1&&p.rank===0&&p.side==='german'&&Sv.notPlain(p).length===0,'a new pilot is posted to the squadron chosen, at the lowest rank, and is plain data for the save');
 /* promotion by the points in use (here the stand-in program's made-up ones) */
 const q=JSON.parse(JSON.stringify(p));q.points=MADE.german[0]-1;check(!K.promote(W,q)&&q.rank===0,'one point short does not make an Unteroffizier a Feldwebel');
 q.points=MADE.german[0]+100;check(K.promote(W,q)&&q.rank===1&&q.points===100,'the rank\'s points do, and are taken off his points');q.points=99999;K.promote(W,q);check(q.rank===2,'only one rank at a time');
 const b=K.create(W,{surname:'Brit',nation:'british',day:d(1917,5,1),squadron:4,rank:3});b.points=1e6;check(!K.promote(W,b)&&b.rank===3,'a service whose program has three figures does not promote past its fourth rank');
 const b0=K.create(W0,{surname:'Brit',nation:'british',day:d(1917,5,1),squadron:4,rank:3});b0.points=5999;const no=K.promote(W0,b0);b0.points=6000;check(!no&&K.promote(W0,b0)&&b0.rank===4&&b0.points===0,'by our own figures every service reaches its highest rank, the last step at 6,000');
 check(K.points(W,{grade:7,kills:[6,6],quality:2})===340&&K.points(W,{grade:2,kills:[]})===-100&&K.points(W,{grade:5,kills:[6],quality:4,aceKills:1})===210&&K.points(W0,{grade:7,kills:[6,6],quality:2})===360,'mission points: our 100 a step of the result, each kill by the enemy\'s quality (the table in use, or ours)');
 /* a record that moves a pilot: by the figures in use */
 {const offered=(Wd,rep)=>{for(let s=1;s<30;s++){const x=K.create(Wd,{surname:'Rec',nation:'german',day:d(1917,6,10),squadron:1});x.rep=rep;K.debrief(Wd,x,{grade:3,kills:[]},seeded(s));if(x.offer&&x.offer.why==='record')return true;}return false;};
  const posted=(Wd,rep)=>{for(let s=1;s<30;s++){const x=K.create(Wd,{surname:'Rec',nation:'german',day:d(1917,3,20),squadron:1});x.rep=rep;if(K.debrief(Wd,x,{grade:3,kills:[]},seeded(s)).some(e=>e.kind==='transfer-poor'))return true;}return false;};
  check(offered(W,MADE.good+50)&&!offered(W,MADE.good-50)&&offered(W0,K.OWN.good+50)&&!offered(W0,K.OWN.good-50),'a record over the figure in use brings an offer from a better squadron, one under it does not');
  check(posted(W,MADE.poor-50)&&!posted(W,MADE.poor+50)&&posted(W0,K.OWN.poor-50)&&!posted(W0,K.OWN.poor+50),'and one under the low figure a posting to a poorer squadron');}
 /* medals by victories (ours, fitted to PILOTS.DAT and the help's account) */
 const m=JSON.parse(JSON.stringify(p));m.victories=[{day:0,plane:29}];check(same(K.medalsDue(m),[14]),'one victory: the Iron Cross, Second Class');
 m.victories.length=8;m.victories.fill({day:0,plane:29});m.day=d(1916,6,1);check(K.medalsDue(m).includes(11),'eight victories in mid-1916 earn the Pour le Merite');m.day=d(1917,6,1);check(!K.medalsDue(m).includes(11)&&!K.medalsDue(m).includes(12),'in 1917 eight earn neither it nor the Hohenzollern');m.victories.length=10;m.victories.fill({day:0,plane:29});check(K.medalsDue(m).includes(12)&&!K.medalsDue(m).includes(11),'ten earn the Hohenzollern, not yet the Pour le Merite');
 /* the Lafayette Escadrille */
 const am=K.create(W,{surname:'Yank',nation:'american',day:d(1917,1,1)});check(am.nation==='french'&&am.born==='american'&&am.squadron===5,'an American enlisting before 16 February 1918 flies for the French, in the Lafayette Escadrille');
 const am2=K.create(W,{surname:'Yank',nation:'american',day:d(1918,3,1),squadron:6});check(am2.nation==='american'&&am2.squadron===6,'after it, for his own country');
 /* the next mission: by date, squadron and aerodrome; older machines for the lowest rank, the newest for the highest */
 const r=seeded(3);p.next=K.next(W,p,r);check(p.next&&p.next.map===0&&p.next.aerodrome===10&&[4,6].includes(p.next.plane),'the next mission is from the squadron\'s aerodrome with a plane it flies that day');
 const lo=K.next(W,Object.assign({},p,{rank:0}),r),hi=K.next(W,Object.assign({},p,{rank:4}),r);check(lo.plane===4&&hi.plane===6,'the lowest rank flies the older Albatros D.II, the highest the D.III');
 /* a mission flown: victories, points, the date on */
 const ev=K.debrief(W,p,{grade:7,kills:[29,30],quality:2},seeded(5));check(p.missions===1&&p.victories.length===2&&p.day>d(1917,3,1)&&p.points===340&&ev.some(e=>e.kind==='victory')&&ev.some(e=>e.kind==='medal'&&e.medal===14),'a won mission: two victories, 340 points, the Iron Cross, and the date moves on');
 /* the squadron re-equips and moves: Jasta 1 to Field 11 in June 1917, the Dr.I from August */
 const t=K.create(W,{surname:'Later',nation:'german',day:d(1917,8,20),squadron:1,rank:4});const before=t.day;let evs=[];for(let i=0;i<4;i++)evs=evs.concat(K.debrief(W,t,{grade:5,kills:[]},seeded(11+i)));
 check(t.day>before&&evs.some(e=>e.kind==='new-plane'&&e.plane===10)&&t.next&&t.next.plane===10,'when the squadron gets the Dr.I it is reported, and the highest rank flies it');
 const mv=K.create(W,{surname:'Mover',nation:'german',day:d(1917,5,30),squadron:1});let e2=[];for(let i=0;i<4;i++)e2=e2.concat(K.debrief(W,mv,{grade:5,kills:[]},seeded(2+i)));check(e2.some(e=>e.kind==='move'),'the squadron\'s move to another aerodrome is reported');
 /* a squadron that leaves the front: the pilot is moved to another */
 const g=K.create(W,{surname:'Gone',nation:'german',day:d(1917,4,29),squadron:3});let e3=[];for(let i=0;i<4;i++)e3=e3.concat(K.debrief(W,g,{grade:5,kills:[]},seeded(4+i)));check(g.squadron!==3&&e3.some(e=>e.kind==='transfer-gone'),'when his squadron leaves the front HQ transfers him');
 /* shot down: over the enemy's lines captured or killed, over ours wounded too; the career ends with death or prison */
 let fates={};for(let s=1;s<200;s++){const x=K.create(W,{surname:'Down',nation:'german',day:d(1917,6,1),squadron:2});K.debrief(W,x,{grade:3,kills:[],down:'shot',overEnemy:true},seeded(s));fates[x.status]=(fates[x.status]||0)+1;}
 check(fates.pow>100&&fates.killed>20&&fates.active>5&&!fates.maimed,'shot down over the enemy\'s lines: mostly captured, some killed, a few escape '+JSON.stringify(fates));
 fates={};for(let s=1;s<200;s++){const x=K.create(W,{surname:'Down',nation:'german',day:d(1917,6,1),squadron:2});const d0=x.day;K.debrief(W,x,{grade:3,kills:[],down:'shot',overEnemy:false},seeded(s));fates[x.status+(x.day-d0>3?'+hospital':'')]=(fates[x.status+(x.day-d0>3?'+hospital':'')]||0)+1;}
 check(fates.killed>20&&fates.maimed>2&&fates['active+hospital']>60&&!fates.pow,'over our own: killed, disabled, or wounded and back from hospital weeks later '+JSON.stringify(fates));
 const dead=K.create(W,{surname:'Dead',nation:'german',day:d(1917,6,1),squadron:2});dead.status='killed';check(K.next(W,dead)===null&&K.debrief(W,dead,{grade:7,kills:[1]}).length===0,'a dead pilot flies no more');
 /* transfers */
 const tr=K.create(W,{surname:'Mover',nation:'german',day:d(1917,6,1),squadron:2});check(K.requestTransfer(W,tr,1)&&tr.pending.to===1,'a transfer can be asked for');let tries=0;
 for(let s=1;s<20&&!tr.offer;s++){tr.pending=tr.pending||{to:1};K.debrief(W,tr,{grade:5,kills:[]},seeded(s));tries++;}check(tr.offer&&K.accept(W,tr)&&tr.squadron===1&&tr.next&&tr.next.squadron===1,'and, approved after a mission, accepted ('+tries+' missions)');
 /* the armistice */
 const ar=K.create(W,{surname:'Last',nation:'british',day:d(1918,11,1),squadron:4});for(let i=0;i<12&&ar.status==='active';i++)K.debrief(W,ar,{grade:5,kills:[]},seeded(i+1));check(ar.status==='retired'&&ar.day===K.WAR_END(),'on 11 November 1918 the war is over and the pilot goes home');
 /* kept and read again */
 const S1=store(),saved=S1.save('pilot-1',p,p.name);const L=S1.load('pilot-1');check(saved.ok&&!saved.notPlain&&L.ok&&same(L.data,p),'a pilot is saved and loads back exactly');}

/* ---------- the game's own files: a scripted career over the game's own maps ---------- */
const dir=process.argv[2];
if(!dir||!fs.existsSync(path.join(dir,'rb.vol'))){console.log('(no game folder given: the career was not flown over the game\'s maps)');done();}
else (async()=>{const R=require('../redbaron/rbfiles.js'),T=require('../redbaron/rbted.js'),F=require('../redbaron/rbfly.js'),Mi=require('../redbaron/rbmission.js');
 const Df=f=>fs.readFileSync(path.join(dir,f)),rb=R.vol(Df('rb.vol')),sh=R.vol(Df('rbshell.vol'));
 const data=await Mi.load(async n=>{const f={'SQUADRON.DAT':'squadron.dat','PILOTS.DAT':'Pilots.dat','OBJDAT.DAT':'OBJDAT.DAT','RBSHELL.VOL':'rbshell.vol'}[n];return f&&fs.existsSync(path.join(dir,f))?new Uint8Array(Df(f)):null;},rb);
 const marks=[0,1,2,3].map(k=>R.landmarks(rb.get('lndmrks'+k+'.dat')));
 const exe=['Baron.exe','BARON.EXE','baron.exe'].map(n=>path.join(dir,'..',n)).find(f=>fs.existsSync(f)),program=exe?new Uint8Array(fs.readFileSync(exe)):null;
 const W=K.world({squadrons:data.squadrons,marks,offensives:data.offensives,pilots:data.pilots,program,shell:n=>sh.has(n)?sh.get(n):null,has:id=>rb.has('03'+id.toString(16).padStart(2,'0')+'8000.dts')});
 {const f=W.figures,t=f.thresholds,up=a=>a.every((x,i)=>x>0&&(!i||x>a[i-1]));
  check(f.from.kills==='game'&&f.kill.length===5&&up(f.kill.map((x,i)=>x+i)),'the kill points are the player\'s own acpoints.dat\'s');
  if(program)check(f.from.ranks==='game'&&t.german.length===4&&t.french.length===4&&t.british.length===3&&t.american.length===3&&Object.values(t).every(up)&&f.good>0&&f.poor<0,'the promotion points and the two records are the player\'s own program\'s (four steps German and French, three British and American)');
  else console.log('(no Baron.exe beside the Data folder: the career goes by our own promotion points)');}
 check(K.ranks(W,'german')[4]==='Hauptmann'&&K.ranks(W,'french')[2]==='Sous Lieutenant'&&K.abbr(W,'british',0)==='2Lt'&&K.medalName(W,13)==='Eisernes Kreuz I Klasse','the ranks and medals by the game\'s own names (planrstr.dat, abrevstr.dat)');
 const j11=data.squadrons.find(s=>s.name==='Jasta 11'),laf=data.squadrons.find(s=>/lafayette/i.test(s.name));
 const list=K.squadrons(W,'german',C.day(1917,4,1));check(list.length>15&&list.some(s=>s.id===j11.id&&s.planes.includes(6)),'on 1 April 1917 '+list.length+' German fighter squadrons are at the front, Jasta 11 with the Albatros D.III');
 check(K.create(W,{surname:'Yank',nation:'american',day:C.day(1917,6,1)}).squadron===laf.id,'an American of June 1917 is posted to the Esc Lafayette');
 /* the planes by date, as SQUADRON.DAT re-equips Jasta 11: the D.III in April 1917, the Dr.I and the D.VII in 1918 */
 const hi=d=>K.next(W,Object.assign(K.create(W,{surname:'x',nation:'german',day:d,squadron:j11.id,rank:4})),seeded(1)).plane;
 check(hi(C.day(1917,4,23))===6&&[10,15].includes(hi(C.day(1918,6,1))),'Jasta 11\'s newest machine: the Albatros D.III in April 1917, the Dr.I or D.VII in June 1918');
 /* a career: Jasta 11 from April 1917, five missions won by the script, saved and loaded after each, then shot down */
 const maps=new Map(),mapOf=k=>{if(!maps.has(k)){const m=T.read(Df('BARON'+k+'.TED'));maps.set(k,{t:F.terrain(THREE,rb,m,{pal:R.palette(rb.get('summer.pal')),geo:F.fitGeo(m,rb,marks[k])}),marks:marks[k],files:rb});}return maps.get(k);};
 const specs=F.specs(Df('Acspecs.dat')),S2=store();
 let p=K.create(W,{first:'Kurt',surname:'Probe',nation:'german',day:C.day(1917,4,1),squadron:j11.id,rank:1});p.next=K.next(W,p,seeded(9));S2.save('p1',p,p.name);
 const flown=[];let wins=0;
 for(let i=0;i<5;i++){p=S2.load('p1').data;const nx=p.next;if(!nx)break;const w=mapOf(nx.map);
   const M=MF.fly(nx.kind,w,data,{plane:nx.plane,side:p.side,map:nx.map,specs,limit:900,target:nx.target,seed:11+i,career:{day:nx.day,squadron:nx.squadron},home:M=>M.home.clone()});
   if(!M||!M.result)break;if(M.result.success)wins++;
   flown.push(nx.kind+' '+C.dateText(nx.day)+' from '+nx.aerodromeName+' in '+nx.plane+': '+M.result.lines[0]+' kills '+M.outcome.kills.length);
   check(M.squadron===j11.name&&M.day===nx.day,'mission '+(i+1)+' flies with the career\'s own squadron on its own date ('+M.squadron+', '+M.date+')');
   K.debrief(W,p,M.outcome,seeded(20+i));const r=S2.save('p1',p,p.name);check(r.ok&&!r.notPlain,'and the pilot is saved after it');}
 if(process.env.VERBOSE)console.log(flown.join('\n'));
 p=S2.load('p1').data;
 check(p.missions===5&&wins>=4&&p.victories.length>=3&&p.day>C.day(1917,4,6)&&p.medals.length>=1,'five missions flown and '+wins+' won: '+p.victories.length+' victories, '+p.medals.length+' medals, '+K.ranks(W,p.nation)[p.rank]+', '+C.dateText(p.day));
 const pr=p.log.find(l=>/Promoted|Awarded/.test(l.text));const ev={kind:'medal',day:p.medals[0].day,letter:'medal'+String(p.medals[0].medal).padStart(2,'0')+'.txt'};const L=K.letter(W,p,ev);
 check(!!pr&&L&&L.includes(p.name)&&!L.includes('%s'),'the game\'s own citation, filled in with his name and the date');
 /* shot down over the lines */
 {const nx=p.next,w=mapOf(nx.map),M=MF.fly(nx.kind,w,data,{plane:nx.plane,side:p.side,map:nx.map,specs,limit:200,target:nx.target,seed:3,die:4,career:{day:nx.day,squadron:nx.squadron},home:M=>M.home.clone()});
  check(M&&M.outcome&&M.outcome.down==='shot'&&!M.result.success,'a mission where the pilot is shot down ends with him down');
  let x=null;for(let s=1;s<60;s++){const q=JSON.parse(JSON.stringify(p));K.debrief(W,q,Object.assign({},M.outcome,{overEnemy:true}),seeded(s));if(q.status==='pow'){x=q;break;}}
  check(x&&x.status==='pow'&&x.next===null,'shot down over the enemy\'s lines and taken prisoner, his war is over');S2.save('p1',x,x.name);check(S2.load('p1').data.status==='pow'&&K.next(W,S2.load('p1').data)===null,'and he stays a prisoner when loaded again');}
 /* several pilots, each in a place of his own */
 const q=K.create(W,{first:'Jim',surname:'Second',nation:'british',day:C.day(1918,1,1)});S2.save('p2',q,q.name);check(S2.list().length===2&&S2.load('p2').data.nation==='british'&&S2.load('p1').data.surname==='Probe','two pilots kept side by side');
 done();})();
function done(){console.log(bad?'career: '+bad+' of '+n+' FAILED':'career: all '+n+' checks passed');process.exit(bad?1:0);}
