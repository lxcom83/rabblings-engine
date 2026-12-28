/* The ways as one network and the traffic on it (world/routes.js), with no game's files and no browser: node tests/routes.js
   The network joined up from the Vale's roads, lanes, railway and canal; each crossing taking only what it was built for;
   a broken bridge gone round; the same traffic for the same seed; far movers stepped seldom; WW1 shells landing in no man's
   land; and the traffic models there to MODEL-FORMAT.md's rules. */
const fs=require('fs'),path=require('path'),LV=global.RabLevel=require('../levels/level.js');global.RabLandGen=require('../levels/landgen.js');global.RabFront=require('../levels/front.js');
const C=require('../world/country.js'),R=require('../world/routes.js');
let n=0;const ok=(c,m)=>{if(!c){console.error('FAILED: '+m);process.exit(1);}n++;if(process.argv.includes('-v'))console.log('ok  '+m);};
const read=()=>LV.parse(fs.readFileSync(path.join(__dirname,'..','skies','levels','vale.json'),'utf8'));
const L=read(),P=C.plan(L,{era:'ww2'}),N=R.network(L,P),st=N.stats();
ok(st.km.road>150&&st.km.rail>30&&st.km.water>5&&st.crossings>=10,'one network: '+JSON.stringify(st));
/* the towns joined by road */
const town=id=>{const p=L.places.find(q=>q.id===id);return N.nearest(p.x,p.y,'road');};
const r1=N.route(town('millbrook'),town('wendham'),'lorry'),r2=N.route(town('hollin'),town('millbrook'),'lorry');
ok(r1&&r2&&r1.len>8000&&r2.len>8000,'a lorry finds its way between the towns ('+Math.round(r1.len)+' m, '+Math.round(r2.len)+' m)');
/* each crossing takes what it was built for */
const edgesOf=r=>{const out=[];for(let k=1;k<r.nodes.length;k++){const a=r.nodes[k-1],b=r.nodes[k];out.push(N.edges.find(e=>(e.a===a&&e.b===b)||(e.a===b&&e.b===a)));}return out;};
ok(edgesOf(r1).every(e=>e.mode==='road'&&(!e.takes||e.takes.includes('vehicles'))),'the lorry keeps to the roads and over crossings that take vehicles');
const rail=N.edges.filter(e=>e.mode==='rail'),tr=N.route(rail[0].a,rail[rail.length-1].b,'train');ok(tr&&edgesOf(tr).every(e=>e.mode==='rail'),'a train keeps to the railway ('+Math.round(tr.len)+' m)');
ok(N.next(rail[3].a,'lorry').length===0,'no lorry on the railway');
const foot=N.edges.find(e=>e.takes&&e.takes.join()==='troops');if(foot){ok(!N.next(foot.a,'lorry').some(x=>x[2]===N.edges.indexOf(foot))&&N.next(foot.a,'column').some(x=>x[2]===N.edges.indexOf(foot)),'a footbridge takes men, not lorries');}
const ford=N.edges.find(e=>e.slow<1);ok(ford&&ford.takes.includes('vehicles'),'a ford: vehicles cross it, slowly');
/* a bridge knocked out: the way goes round, or there is none */
{const used=edgesOf(r1).find(e=>e.crossing&&/^bridge:/.test(e.crossing));if(used){N.broken(used.crossing);const r3=N.route(town('millbrook'),town('wendham'),'lorry');ok(!r3||(r3.len>r1.len&&!edgesOf(r3).some(e=>e.crossing===used.crossing)),'with '+used.crossing+' down the lorry goes round it ('+(r3?Math.round(r3.len)+' m':'no way')+')');N.broken(used.crossing,false);}}
/* the traffic: the same for the same seed */
const run=(seed,secs,at)=>{const S=R.traffic(R.network(read(),C.plan(read(),{era:'ww2'})),{seed});for(let t=0;t<secs*10;t++)S.step(.1,at);return S;};
const A=run(3,60,{x:20000,y:20000}),B=run(3,60,{x:20000,y:20000}),Cc=run(4,60,{x:20000,y:20000});
const sig=S=>S.movers.map(m=>m.kind+Math.round(m.x)+','+Math.round(m.y)).join();
ok(sig(A)===sig(B),'the same seed, the same traffic a minute on');ok(sig(A)!==sig(Cc),'another seed, other traffic');
const kinds={};for(const m of A.movers)kinds[m.kind]=(kinds[m.kind]||0)+1;ok(['lorry','staff-car','cart','column','train','barge'].every(k=>kinds[k]>0),'lorries, staff cars, carts, columns, trains and barges: '+JSON.stringify(kinds));
ok(A.movers.filter(m=>m.path).length>A.movers.length*.7,'most of them on their way ('+A.movers.filter(m=>m.path).length+' of '+A.movers.length+')');
/* the trains on the rails, the barges on the canal */
const near=(m,mode)=>{let d=1e9;for(const e of N.edges){if(e.mode!==mode)continue;const a=N.nodes[e.a],b=N.nodes[e.b],dx=b.x-a.x,dy=b.y-a.y,l=dx*dx+dy*dy||1,t=Math.max(0,Math.min(1,((m.x-a.x)*dx+(m.y-a.y)*dy)/l));d=Math.min(d,Math.hypot(m.x-a.x-dx*t,m.y-a.y-dy*t));}return d;};
ok(A.movers.filter(m=>m.kind==='train').every(m=>near(m,'rail')<2)&&A.movers.filter(m=>m.kind==='barge').every(m=>near(m,'water')<2),'trains on the rails, barges on the canal');
{const col=A.movers.find(m=>m.kind==='column'),men=A.column(col);ok(men.length===col.men&&men.every(p=>Math.hypot(p.x-col.x,p.y-col.y)<col.men*.7+10),'a column of '+col.men+' men in fours behind its head');
  const t=A.movers.find(m=>m.kind==='train'),parts=A.train(t);ok(parts[0].kind==='locomotive'&&parts.length===t.wagons+1,'a train: its engine and '+t.wagons+' wagons');}
/* far off, a mover is stepped a few times a second, not every frame */
{const S=R.traffic(N,{seed:5}),at={x:0,y:0},far=S.movers.filter(m=>Math.hypot(m.x,m.y)>S.rules.near);const x0=far.map(m=>m.saved);S.step(.05,at);ok(far.every((m,i)=>m.saved>x0[i]),'far movers save their time up ('+far.length+' of '+S.movers.length+')');}
/* WW1: the guns behind the lines, the shells into no man's land; no traffic through it */
{const L1=read(),P1=C.plan(L1,{era:'ww1',date:'1916-07'}),N1=R.network(L1,P1),S=R.traffic(N1,{seed:2,front:P1.front,frontDepth:P1.frontDepth});let landed=[];for(let t=0;t<300;t++)landed=landed.concat(S.step(.1,null));
  ok(S.guns.length>100&&landed.length>50,'WW1: '+S.guns.length+' guns, '+landed.length+' shells down in 30 s');
  ok(landed.every(s=>Math.abs(P1.frontDepth(s.at.x,s.at.y))<P1.rules.trenches.no_mans_land[1]/2+60),'every shell lands in no man\'s land');
  ok(S.guns.every(g=>Math.abs(P1.frontDepth(g.x,g.y))>1000),'the guns stand well behind the lines');
  ok(S.movers.every(m=>Math.abs(P1.frontDepth(m.x,m.y))>300),'no traffic in no man\'s land');}
/* and for every date the front stood: no mover, barges on the canal too, ever comes into it */
{const dates=['1915-06','1916-11','1917-03','1917-06','1917-11','1918-04','1918-06','1918-08','1918-09','1918-11'],bad=[];
  for(const date of dates){const L1=read(),P1=C.plan(L1,{era:'ww1',date}),S=R.traffic(R.network(L1,P1),{seed:2,front:P1.front,frontDepth:P1.frontDepth});
    for(let t=0;t<=120;t++){if(t)S.step(.25,null);for(const m of S.movers)if(Math.abs(P1.frontDepth(m.x,m.y))<=300){bad.push(date+' '+m.id);break;}}}
  ok(!bad.length,'every front date, two minutes of traffic, nothing in no man\'s land'+(bad.length?': '+bad.slice(0,4).join(', '):''));}
/* trains stop at the stations; road traffic waits at a level crossing while a train is near; each kind keeps to its ways */
{const S=R.traffic(N,{seed:4,stations:P.stations,crossings:P.crossings});const stops=new Set(),on={};let held=0,shutBad=0;
  for(let t=0;t<2400;t++){S.step(.5,null);for(const m of S.movers){if(m.atStation)stops.add(m.atStation);if(m.held)held++;if(m.on)(on[m.kind]||(on[m.kind]=new Set())).add(m.on);}
    for(const g of S.gates)if(g.closed!==S.movers.some(q=>q.kind==='train'&&Math.hypot(q.x-g.x,q.y-g.y)<S.rules.level_crossing.train_near))shutBad++;}
  ok(stops.size>=2,'the trains stop at the stations ('+[...stops].join(', ')+')');
  ok(S.gates.length>=1&&held>0&&shutBad===0,'the gates shut while a train is near, and road traffic waits at them ('+held+' waits)');
  ok(!on.lorry.has('farmlane')&&!on.column.has('farmlane')&&on.cart.has('farmlane')&&[...on['staff-car']].every(k=>k==='road'),'lorries and columns keep off the farm tracks, the carts use them, staff cars keep to the roads');
  ok(on.column.has('lane'),'columns march the village lanes too');}
/* the models, to MODEL-FORMAT.md */
const idx=JSON.parse(fs.readFileSync(path.join(__dirname,'..','flight','models','traffic','index.json'),'utf8'));
for(const k of ['lorry','cart','staff-car','locomotive','wagon','barge','marcher']){const m=idx.models[k];ok(m&&fs.existsSync(path.join(__dirname,'..','flight','models','traffic',m.file))&&m.far<m.tris&&m.tris<=800,k+': its model and far copy ('+(m&&m.tris)+' / '+(m&&m.far)+' triangles)');}
console.log('routes: all '+n+' checks passed ('+st.nodes+' places, '+JSON.stringify(st.km)+' km; '+A.movers.length+' movers)');
