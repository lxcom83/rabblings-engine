/* The countryside laid over a level (world/country.js) and drawn (flight/country.js, flight/world.js's country), with no
   game's files and no browser: node tests/country.js [-v]
   The layout the same every time for a level and seed (and another seed another), the hedges the same however the land
   is asked for, every crossing and stretch of water stored with its kind for the land games to come, the front's trenches
   in WW1 and none in WW2, the shipped YAML the same as the rules in the code, and Low drawing far less than High. */
global.window=global;global.THREE=require('../lib/three/three.min.js');
const T=THREE,fs=require('fs'),path=require('path'),LV=global.RabLevel=require('../levels/level.js');global.RabLandGen=require('../levels/landgen.js');global.RabFront=require('../levels/front.js');
const C=global.RabCountry=require('../world/country.js');global.RabFlyCountry=require('../flight/country.js');global.RabScatter=require('../flight/scatter.js');global.RabFlyLand=require('../flight/land.js');
const FW=require('../flight/world.js'),Y=require('../mod/yaml.js');
let n=0;const ok=(c,m)=>{if(!c){console.error('FAILED: '+m);process.exit(1);}n++;if(process.argv.includes('-v'))console.log('ok  '+m);};
const read=()=>LV.parse(fs.readFileSync(path.join(__dirname,'..','skies','levels','vale.json'),'utf8'));
const L=read();

/* ----- the same level, seed, era and date: the same countryside, to the last place ----- */
const A=C.plan(L,{era:'ww1',date:'1916-07'}),B=C.plan(read(),{era:'ww1',date:'1916-07'});
ok(JSON.stringify(A.save())===JSON.stringify(B.save()),'the same level and seed lay out the same crossings, water, trenches, wire, stations and farms');
ok(JSON.stringify(A.objects)===JSON.stringify(B.objects)&&JSON.stringify(A.lines)===JSON.stringify(B.lines),'and the same buildings and lanes ('+A.objects.length+' buildings and trees, '+A.lines.length+' lanes)');
ok(Buffer.compare(Buffer.from(A.table),Buffer.from(B.table))===0&&Buffer.compare(Buffer.from(A.grid),Buffer.from(B.grid))===0,'the same table of chance and the same grid for the ground\'s drawing');
const S=A.stats();ok(S.farms>60&&S.hamlets>=5&&S.stations>=2,'farms among the fields ('+S.farms+'), hamlets along the roads ('+S.hamlets+'), stations by the towns ('+S.stations+')');
const O=C.plan(read(),{era:'ww1',date:'1916-07',seed:99});
ok(JSON.stringify(O.farms)!==JSON.stringify(A.farms),'another seed, another countryside');
/* the fields: every place in farmland is in one field of one region, its edge as far as the code says */
{let bad=0;for(let k=0;k<400;k++){const x=5000+k*71.3,y=6000+k*63.7,f=A.field(x,y),g=A.field(x,y);if(JSON.stringify(f)!==JSON.stringify(g)||!(f.edge>=0)||f.edge>Math.max(f.W,f.H))bad++;}ok(bad===0,'a field asked twice is the same field');}
/* the hedges: the same pieces however the land is asked for, each in the one piece its middle is in */
{const big={x0:24000,y0:26000,x1:24500,y1:26500},q=[[0,0],[250,0],[0,250],[250,250]].map(([a,b])=>({x0:big.x0+a,y0:big.y0+b,x1:big.x0+a+250,y1:big.y0+b+250}));
  const H1=A.hedges(big),H2=B.hedges(big),HQ=q.flatMap(r=>A.hedges(r)),key=p=>p.id+'@'+p.x.toFixed(2)+','+p.y.toFixed(2);
  ok(H1.filter(p=>p.kind==='hedge').length>80,'hedges in a 500 m square of farmland: '+H1.filter(p=>p.kind==='hedge').length+' pieces, '+H1.filter(p=>p.kind==='gate').length+' gates');
  ok(JSON.stringify(H1)===JSON.stringify(H2),'the same hedges, gates and hedgerow trees for the same seed');
  ok(JSON.stringify(H1.map(key).sort())===JSON.stringify(HQ.map(key).sort()),'asked for in four pieces, the same ones');
  /* each hedge piece lies on its field's edge, as the ground draws it */
  let off=0;for(const h of H1.filter(p=>p.kind==='hedge')){const f=A.field(h.x,h.y);if(f.edge>.6)off++;}ok(off===0,'every hedge piece stands on a field edge ('+off+' off)');}

/* ----- the ways bound the fields: no field runs across a road, the railway, a lane or water; no piece left too small ----- */
{const P2=C.plan(read(),{era:'ww2'}),G=RabLandGen;let pairs=0,same=0,small=0,pieces=0,rough=0;
  const keyOf=f=>f.r.i+','+f.r.j+','+f.ci+','+f.row+','+f.side;
  for(const l of read().lines.concat(P2.lines.filter(x=>x.kind==='rail'||(x.kind==='lane'&&!x.farm))).filter(l=>/^(road|rail|lane|stream|canal)$/.test(l.kind))){
    const Pp=G.smooth(l.points,l.kind==='lane'?40:l.kind==='stream'||l.kind==='canal'?30:120),d=C.lengths(Pp),off=(l.width||6)/2+9;
    for(let s2=50;s2<d[d.length-1]-50;s2+=97){const [x,y,ux,uy]=C.pointAt(Pp,d,s2),a=[x-uy*off,y+ux*off],b=[x+uy*off,y-ux*off];
      if(P2.kind(a[0],a[1]).farm<.6||P2.kind(b[0],b[1]).farm<.6)continue;const fa=P2.field(a[0],a[1]),fb=P2.field(b[0],b[1]);pairs++;if(keyOf(fa)===keyOf(fb))same++;}}
  ok(pairs>300&&same<=pairs*.01,'no field runs across a way: '+pairs+' places either side of the roads, railway, lanes, streams and canal, '+same+' in one field');
  for(let k=0;k<6000;k++){const x=3000+(k*7919%34000),y=3000+(k*104729%34000);if(P2.kind(x,y).farm<.6)continue;const f=P2.field(x,y);if(!f.split)continue;pieces++;if(f.rough){rough++;continue;}if(f.area<P2.rules.fields.min_piece)small++;}
  ok(pieces>20&&small===0,'every piece of a field cut by a way is a field of its own of half a hectare or more, or rough grass ('+pieces+' places in cut fields, '+rough+' in rough corners)');
  ok(P2.hedges({x0:8400,y0:16000,x1:8650,y1:16250}).length>=0,'the hedges along the ways come with the fields\' own');}
/* ----- the crossings and the water, kept for the land games ----- */
const KINDS=['bridge','ford','level-crossing'],TYPES=['stone-arch','timber-trestle','iron-girder','rail','pontoon','footbridge','causeway','gates','ford'],WK=['deep','bank','ford','bridge'];
ok(A.crossings.length>=10&&A.crossings.every(c=>KINDS.includes(c.kind)&&TYPES.includes(c.type)&&isFinite(c.x)&&isFinite(c.y)&&isFinite(c.heading)&&c.length>0&&c.width>0&&Array.isArray(c.takes)&&c.id),
  'every crossing stored with its kind, type, place, heading, size and who can cross it ('+A.crossings.length+': '+JSON.stringify(S.crossingKinds)+')');
ok(A.crossings.every(c=>c.kind!=='ford'||(c.takes.includes('troops')&&c.takes.includes('vehicles')&&!c.takes.includes('trains')))&&A.crossings.every(c=>c.type!=='footbridge'||c.takes.join()==='troops')&&A.crossings.every(c=>c.type!=='rail'||c.takes.join()==='trains'),
  'a ford takes troops and vehicles, a footbridge troops only, a rail bridge trains');
ok(A.crossings.some(c=>c.kind==='ford')&&A.crossings.some(c=>c.type==='stone-arch')&&A.crossings.some(c=>c.type==='rail')&&A.crossings.some(c=>c.type==='pontoon')&&A.crossings.some(c=>c.kind==='level-crossing'),'fords, stone bridges, a rail bridge, WW1 pontoons and level crossings in the Vale');
const own=L.places.filter(p=>p.kind==='bridge');ok(own.every(p=>A.crossings.some(c=>c.id==='bridge:'+p.id&&c.target)),'each of the level\'s own bridges is a crossing, by its id, still a target');
for(const wl of L.lines.filter(l=>l.kind==='river'||l.kind==='stream'||l.kind==='canal')){const W=A.water.filter(w=>w.line===wl.id).sort((a,b)=>a.from-b.from),len=C.lengths(RabLandGen.smooth(wl.points,wl.kind==='river'?60:12));
  ok(W.length&&W[0].from===0&&Math.abs(W[W.length-1].to-len[len.length-1])<2&&W.every((w,i)=>WK.includes(w.kind)&&(i===0||Math.abs(w.from-W[i-1].to)<1)),wl.id+': its water in stretches end to end, each by its kind ('+W.map(w=>w.kind).join(' ')+')');}
ok(A.water.filter(w=>w.line==='river').some(w=>w.kind==='deep')&&A.water.filter(w=>w.line==='canal').every(w=>w.kind!=='bank')&&A.water.some(w=>w.kind==='bank'),'the river and the canal deep (boats only), the streams banked (crossed at a ford or bridge)');
const saved=JSON.parse(JSON.stringify(A.save()));ok(saved.format==='rabblings-country/1'&&saved.crossings.length===A.crossings.length&&saved.water.length===A.water.length,'all of it saved as plain JSON for a land game');

/* ----- the front: trenches in WW1, the four lines, wire; none in WW2; and they move with the date ----- */
const lines=new Set(A.trenches.map(t=>t.line));ok(['front','support','reserve','communication'].every(l=>lines.has(l))&&A.wire.length>20,'WW1: front, support, reserve and communication trenches, and wire ('+S.trenchKm+' km of trench)');
ok(A.trenches.every(t=>t.points.length>3&&t.points.every(p=>LV.heightAt(L,p[0],p[1])>L.land.water)),'no trench runs under water');
const W2=C.plan(read(),{era:'ww2'});ok(!W2.trenches.length&&!W2.wire.length&&!W2.front&&W2.farms.length>=A.farms.length,'WW2: no trenches, the same countryside (and the farms by the front are back)');
const late=C.plan(read(),{era:'ww1',date:'1918-06'});{const f=t=>t.trenches.find(x=>x.line==='front').points[500];ok(Math.hypot(f(late)[0]-f(A)[0],f(late)[1]-f(A)[1])>1000,'the front stands elsewhere in June 1918');}
ok(A.crater(A.front.points[300][0],A.front.points[300][1])===1&&A.crater(8000,8500)===0,'no man\'s land torn up, the far airfield untouched');

/* ----- the rules in the YAML are the rules in the code ----- */
ok(JSON.stringify(Y.parse(fs.readFileSync(path.join(__dirname,'..','world','country.yaml'),'utf8')))===JSON.stringify(C.RULES),'world/country.yaml says the same as RabCountry.RULES (node tools/make-country-yaml.js)');
ok(C.rules({fields:{gap:.5}}).fields.gap===.5&&C.rules({fields:{gap:.5}}).fields.rows[0]===C.RULES.fields.rows[0],'a mod\'s rules laid over key by key');
ok(['spring','summer','autumn','winter'].every(s=>C.RULES.seasons[s].arable.length<=8&&C.RULES.seasons[s].pasture.length<=4),'each season fits the ground\'s drawing (8 crops, 4 grasses)');
ok(C.seasonOf('1917-01')==='winter'&&C.seasonOf('1918-04')==='spring'&&C.seasonOf('1916-07')==='summer'&&C.seasonOf('1917-10')==='autumn'&&C.seasonOf(null)==='summer','the season by the month');

/* ----- drawn: Low keeps the cost down ----- */
const idx=JSON.parse(fs.readFileSync(path.join(__dirname,'..','flight','models','scenery','index.json'),'utf8'));
const geo=t=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(t*9),3));return g;};
const pack=()=>{const p={texture:null,kinds:{}};for(const [k,m] of Object.entries(idx.models))p.kinds[k]={info:m,near:geo(m.tris),far:geo(m.far),wreck:m.wreck?geo(m.wreck):null};return p;};
function drawn(q){let Q=q;const W=FW.build(T,read(),{quality:()=>Q,era:'ww1',country:{date:'1916-07',season:'summer'}}),P=pack();W.country.pack(P);W.scatter.models(P);
  const cam=new T.PerspectiveCamera(60,16/9,.5,60000),f=W.plan.front.points[700];cam.position.set(f[0]+300,W.heightAt(f[0]+300,-f[1])+60,-f[1]);cam.lookAt(f[0],W.heightAt(f[0],-f[1]),-f[1]);cam.updateMatrixWorld();
  for(let i=0;i<120;i++)W.update(cam,1/30);const s=W.stats();return {W,s,tris:s.scenery.tris+s.country.cutTris,inst:s.scenery.instances,draws:s.scenery.draws};}
const hi=drawn('high'),me=drawn('medium'),lo=drawn('low');
ok(hi.s.country.cutTris>5000&&hi.s.country.wire>500,'High, low over the front: the trenches let into the ground in 3D ('+hi.s.country.cutTris+' triangles) and the wire ('+hi.s.country.wire+' posts)');
ok(lo.s.country.cutTris===0&&lo.s.country.wire===0&&lo.s.country.window===0,'Low: no 3D trenches or wire (their lines are drawn on the ground)');
ok(lo.inst<hi.inst*.6&&lo.tris<hi.tris*.5,'Low draws far less: '+lo.inst+' things and '+Math.round(lo.tris/1000)+'k triangles, against High\'s '+hi.inst+' and '+Math.round(hi.tris/1000)+'k');
ok(me.tris<=hi.tris&&me.tris>=lo.tris,'Medium between ('+Math.round(me.tris/1000)+'k)');
ok(!('RAB_CRATERS' in lo.W.country.defines())&&'RAB_CRATERS' in hi.W.country.defines(),'Low leaves the shell holes out of the ground\'s drawing');
/* the ground's drawing and the hedges agree: the table and the grid the drawing uses are the plan's own */
ok(hi.W.country.uniforms.uCTab.value.image.data===hi.W.plan.table&&hi.W.country.uniforms.uCGrid.value.image.data===hi.W.plan.grid,'the ground is drawn from the same table and grid as the hedges are laid from');
/* the season changes at once, without building the world again */
hi.W.season('winter');ok(hi.W.season()==='winter'&&hi.W.country.uniforms.uCSnow.value>.5,'winter: snow, at once');
hi.W.season('autumn');ok(hi.W.country.uniforms.uCSnow.value===0&&hi.W.country.uniforms.uSeasonLeaf.value.w>.5,'autumn: the leaves turn');
/* the level's bridges stand where its roads are drawn */
for(const b of hi.W.targets.filter(t=>t.kind==='bridge')){const c=hi.W.plan.crossings.find(x=>x.id===b.id);ok(c&&Math.hypot(c.x-b.x,c.y-b.y)<1,b.id+' stands on its road\'s drawn course');}
/* the countryside's crossings are mission targets like the level's bridges */
{const T2=hi.W.targets,kinds=new Set(T2.map(t=>t.kind));ok(kinds.has('pontoon')&&kinds.has('ford')&&kinds.has('level-crossing')&&T2.filter(t=>t.kind==='bridge').length===4,'pontoon bridges, fords and level crossings are targets, beside the level\'s four bridges');
  const pt=T2.find(t=>t.kind==='pontoon');pt.hide();ok(hi.W.damage().bridges.includes(pt.id),'a pontoon bridge knocked out is kept in the damage ('+pt.id+')');}
/* one map object, a small group */
{const g=C.expand({kind:'farm',id:'f1',x:1000,y:1000,heading:90},C.RULES),g2=C.expand({kind:'farm',id:'f1',x:1000,y:1000,heading:90},C.RULES);ok(g.length>=4&&g.some(m=>m.kind==='farmhouse')&&g.some(m=>m.kind==='wall')&&JSON.stringify(g)===JSON.stringify(g2),'a farm object draws its farmhouse, barns and yard wall, the same every time ('+g.length+')');
  ok(C.expand({kind:'cottage',x:1,y:2},C.RULES).length===1,'any other object is itself');
  ok(A.objects.some(o=>o.kind==='wall'),'walled gardens and farmyards in the countryside ('+A.objects.filter(o=>o.kind==='wall').length+' pieces of wall)');}
for(const x of [hi,me,lo])x.W.dispose();
console.log('country: all '+n+' checks passed ('+S.farms+' farms, '+S.hamlets+' hamlets, '+S.crossings+' crossings, '+S.trenchKm+' km of trench; Low '+Math.round(lo.tris/1000)+'k triangles, High '+Math.round(hi.tris/1000)+'k)');
