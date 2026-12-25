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
 const W=K.world({squadrons:S,marks:[marks],offensives:[{map:0,from:d(1917,4,9),to:d(1917,5,16),nation:'british'}]});
 check(K.enlistDates().length===35&&K.enlistDates()[0]===d(1916,1,1)&&K.enlistDates()[34]===d(1918,11,1),'enlistment on the first of each month, January 1916 to November 1918 (the game\'s help)');
 check(K.ranks(W,'german')[2]==='Leutnant'&&K.ranks(W,'british')[3]==='Major'&&K.medalName(W,11)==='Orden Pour le Merite','the ranks and medals have names, ours where the files are not given');
 const p=K.create(W,{first:'Hans',surname:'Test',nation:'german',day:d(1917,3,1),squadron:1});
 check(p.squadron===1&&p.rank===0&&p.side==='german'&&Sv.notPlain(p).length===0,'a new pilot is posted to the squadron chosen, at the lowest rank, and is plain data for the save');
 /* promotion by the game's own points (Baron.exe 0x4e6490) */
 const q=JSON.parse(JSON.stringify(p));q.points=999;check(!K.promote(q)&&q.rank===0,'999 points do not make an Unteroffizier a Feldwebel');
 q.points=1100;check(K.promote(q)&&q.rank===1&&q.points===100,'1,000 do, and are taken off his points');q.points=99999;K.promote(q);check(q.rank===2,'only one rank at a time');
 const b=K.create(W,{surname:'Brit',nation:'british',day:d(1917,5,1),squadron:4,rank:3});b.points=1e6;check(!K.promote(b)&&b.rank===3,'a British Major is not promoted again');
 check(K.points({grade:7,kills:[6,6],quality:2})===340&&K.points({grade:2,kills:[]})===-100&&K.points({grade:5,kills:[6],quality:4,aceKills:1})===205,'mission points: 100 a step of the result, each kill by the enemy\'s quality (acpoints.dat)');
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
 const W=K.world({squadrons:data.squadrons,marks,offensives:data.offensives,pilots:data.pilots,shell:n=>sh.has(n)?sh.get(n):null,has:id=>rb.has('03'+id.toString(16).padStart(2,'0')+'8000.dts')});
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
