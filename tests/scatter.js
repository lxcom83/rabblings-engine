/* The shared scenery scatter (flight/scatter.js) and the land generator's woods, hedges and villages (levels/landgen.js),
   with no game's files and no browser: node tests/scatter.js
   The same placements for the same seed, pieces built and dropped, the draw and triangle budgets, knocking things down
   by id, by area and by gunfire, wrecks shown, and the damage kept and put back. The models are stand-ins with the real
   models' triangle counts (flight/models/scenery/index.json). */
global.window=global;global.THREE=require('../lib/three/three.min.js');
const T=THREE,fs=require('fs'),path=require('path'),LV=global.RabLevel=require('../levels/level.js'),G=global.RabLandGen=require('../levels/landgen.js'),RS=require('../flight/scatter.js');
let n=0;const ok=(c,m)=>{if(!c){console.error('FAILED: '+m);process.exit(1);}n++;if(process.argv.includes('-v'))console.log('ok  '+m);};
const idx=JSON.parse(fs.readFileSync(path.join(__dirname,'..','flight','models','scenery','index.json'),'utf8'));
const L=LV.parse(fs.readFileSync(path.join(__dirname,'..','skies','levels','vale.json'),'utf8')),hAt=(x,z)=>LV.heightAt(L,x,-z);

/* the models: every kind there, each with its far copy, the buildings with their wrecks */
ok(Object.keys(idx.models).length>=22,'22 or more scenery models ('+Object.keys(idx.models).length+')');
for(const [k,m] of Object.entries(idx.models)){ok(fs.existsSync(path.join(__dirname,'..','flight','models','scenery',m.file)),k+': its file is there');
  ok(m.far<m.tris&&m.far<=60,k+': a far copy of '+m.far+' triangles (near '+m.tris+')');
  if(m.group==='tree')ok(m.tris<=300,k+': a tree of '+m.tris+' triangles, cheap enough for thousands');else ok(m.tris<=600&&m.wreck>0,k+': '+m.tris+' triangles, with a wreck of '+m.wreck);}
/* stand-in geometry: as many triangles as the real thing */
const geo=t=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(t*9),3));return g;};
const pack={texture:null,kinds:{}};for(const [k,m] of Object.entries(idx.models))pack.kinds[k]={info:m,near:geo(m.tris),far:geo(m.far),wreck:m.wreck?geo(m.wreck):null};

/* ----- the same seed, the same trees and hedges, however the land is asked for ----- */
const entryW={kind:'woods',on:'forest',seed:4418,edge:1/60,inside:1/250},entryH={kind:'hedges',seed:4419};
const big={x0:5000,y0:7000,x1:5500,y1:7500},quarters=[[5000,7000,5250,7250],[5250,7000,5500,7250],[5000,7250,5250,7500],[5250,7250,5500,7500]].map(([x0,y0,x1,y1])=>({x0,y0,x1,y1}));
for(const [what,f] of [['woods',r=>G.woods(L.land,r,entryW)],['hedges',r=>G.hedges(L.land,{x0:r.x0+5000,y0:r.y0+2500,x1:r.x1+5000,y1:r.y1+2500},entryH)]]){
  const A=f(big),B=f(big),Q=quarters.flatMap(f),key=p=>p.id+'@'+p.x+','+p.y+':'+p.kind;
  ok(A.length>20,what+': '+A.length+' in a 500 m square');
  ok(JSON.stringify(A)===JSON.stringify(B),what+': the same seed gives the same, to the last place');
  ok(JSON.stringify(A.map(key).sort())===JSON.stringify(Q.map(key).sort()),what+': asked for in four pieces, the same ones (each belongs to one piece)');
  const other=what==='woods'?G.woods(L.land,big,Object.assign({},entryW,{seed:9})):G.hedges(L.land,{x0:10000,y0:9500,x1:10500,y1:10000},Object.assign({},entryH,{seed:9}));
  ok(JSON.stringify(other.map(p=>[p.x,p.y]))!==JSON.stringify(A.map(p=>[p.x,p.y])),what+': another seed, other places');}
{const W=G.woods(L.land,big,entryW),Lo=G.woods(L.land,big,Object.assign({},entryW,{q:.35})),ids=new Set(W.map(p=>p.id));
  ok(Lo.length<W.length*.5&&Lo.every(p=>ids.has(p.id)),'thinned for Low: '+Lo.length+' of '+W.length+', all of them among the full set');
  /* thicker at a wood's edge than inside it */
  const f=p=>G.share(L.land,LV.TYPES.indexOf('forest'),p.x,p.y);const edge=W.filter(p=>f(p)<.8).length,inner=W.filter(p=>f(p)>=.99).length;
  let ea=0,ia=0;for(let y=7000;y<7500;y+=5)for(let x=5000;x<5500;x+=5){const s=G.share(L.land,LV.TYPES.indexOf('forest'),x,y);if(s>.5&&s<.8)ea+=25;else if(s>=.99)ia+=25;}
  ok(edge/ea>inner/ia*2,'the woods are thicker at the edge ('+(edge/ea*1e4).toFixed(0)+' a hectare) than inside ('+(inner/ia*1e4).toFixed(0)+')');}
/* a village: the church by the main road, houses facing the roads, the same for the same seed */
{const roads=L.lines.filter(l=>l.kind==='road').map(l=>l.points),V=G.village(L.land,{x:18800,y:25200,r:650,seed:11,roads,n:60}),V2=G.village(L.land,{x:18800,y:25200,r:650,seed:11,roads,n:60});
  const c={};for(const o of V)c[o.kind]=(c[o.kind]||0)+1;
  ok(c.church===1&&(c.cottage||0)+(c['cottage-b']||0)>15&&c.terrace>0&&c.shop>0,'a village of '+V.length+': '+JSON.stringify(c));
  ok(JSON.stringify(V)===JSON.stringify(V2)&&JSON.stringify(V.lanes)===JSON.stringify(V2.lanes),'the same seed, the same village and lanes');
  const ch=V.find(o=>o.kind==='church');ok(Math.hypot(ch.x-18800,ch.y-25200)<60,'the church is in the middle ('+Math.round(Math.hypot(ch.x-18800,ch.y-25200))+' m off)');
  const sm=roads.map(p=>G.smooth(p,120)),near=V.filter(o=>o.kind!=='tree-orchard'&&o.kind!=='barn'&&sm.concat(V.lanes).some(l=>G.distToLine(l,o.x,o.y)<20)).length;
  ok(near>V.filter(o=>o.kind!=='tree-orchard'&&o.kind!=='barn').length*.8,'houses line the roads ('+near+' within 20 m of a road)');}

/* ----- the scatter itself ----- */
function scatter(q){const S=RS.create(T,{heightAt:hAt,pack,quality:()=>q||'high'});
  S.rule(RS.fromLand(L.land,entryW));S.rule(RS.fromLand(L.land,entryH));
  /* the level's buildings and copse trees as placements */
  S.add(L.objects.map((o,i)=>({id:'obj:'+i,kind:{house:'cottage',tree:'tree-oak',hangar:'hangar-steel',tower:'control-tower',tank:'fuel-tank',hut:'nissen',tent:'hangar-canvas',shed:'barn'}[o.kind]||o.kind,x:o.x,z:-o.y,heading:o.heading||0,scale:o.scale||1,target:o.kind!=='tree'})));
  return S;}
const cam=(x,y,alt,hd,pt)=>{const c=new T.PerspectiveCamera(60,16/9,.4,300000);c.position.set(x,hAt(x,-y)+alt,-y);c.quaternion.setFromEuler(new T.Euler(pt*Math.PI/180,-hd*Math.PI/180,0,'YXZ'));c.updateMatrixWorld();return c;};
const S=scatter(),c1=cam(5230,7600,300,75,-20);
S.ready(c1.position.x,c1.position.z);for(let i=0;i<3;i++)S.update(c1,1/30);
let st=S.stats();
ok(st.built>100,'the pieces about the camera are built ('+st.built+')');
ok(st.instances>3000,'thousands of trees, hedges and houses in view ('+st.instances+': '+st.near+' near, '+st.far+' far)');
ok(st.draws<=60,'in '+st.draws+' draws (one a model and detail)');
ok(st.tris<4e6,'and '+(st.tris/1e6).toFixed(2)+' million triangles, a mid-range laptop\'s share');
const typical=st;
/* the forest edge low down, and the village from 300 m */
for(const [name,cc] of [['the forest edge, low',cam(5230,7600,35,75,-4)],['over Millbrook at 300 m',cam(18300,24000,300,25,-28)]]){S.ready(cc.position.x,cc.position.z);for(let i=0;i<3;i++)S.update(cc,1/30);const s=S.stats();
  ok(s.draws<=60&&s.tris<4e6,name+': '+s.instances+' things ('+s.near+' near), '+s.draws+' draws, '+(s.tris/1e6).toFixed(2)+' M triangles');}
/* Low: fewer, and not so far */
{const SL=scatter('low');SL.ready(c1.position.x,c1.position.z);for(let i=0;i<3;i++)SL.update(c1,1/30);const s=SL.stats();
  ok(s.instances<typical.instances*.5&&s.tris<typical.tris*.5,'on Low: '+s.instances+' things and '+(s.tris/1e6).toFixed(2)+' M triangles (High: '+typical.instances+', '+(typical.tris/1e6).toFixed(2)+' M)');
  ok(SL.far<S.far,'and drawn out to '+SL.far+' m, not '+S.far);}
/* pieces dropped when the camera has gone far away */
{const b0=S.stats().built,c2=cam(30000,30000,400,0,-10);for(let i=0;i<64;i++)S.update(c2,1/30);const s=S.stats();
  const old=[...S.cells.values()].filter(c=>c.built&&Math.hypot((c.i+.5)*250-c1.position.x,(c.j+.5)*250-c1.position.z)<1500).length;
  ok(old===0,'flown 30 km away, the old pieces are dropped ('+b0+' built before, '+s.built+' now, none near the old place)');}

/* ----- knocking down ----- */
{const S2=scatter(),mb=LV.find(L,'millbrook'),cc=cam(mb.x-300,mb.y-400,250,30,-25);S2.ready(cc.position.x,cc.position.z);for(let i=0;i<3;i++)S2.update(cc,1/30);
  const ch=L.objects.findIndex(o=>o.kind==='church'&&o.place==='millbrook'),id='obj:'+ch,r=S2.live.get(id);ok(r,'Millbrook\'s church is built: '+id);
  const hits=S2.destroy(id);ok(hits.length===1&&hits[0].id===id&&hits[0].how==='wreck'&&hits[0].target,'destroyed by id, it says what was hit: '+JSON.stringify(hits[0]));
  const K=r.k,off=r.c.off.get(K),m=S2.group.children.find(x=>x.name==='rab-'+K+'-'+['near','far','wreck','lod2'][r.c.slot(K)]);
  ok(m&&m.instanceMatrix.array.slice((off+r.n)*16,(off+r.n)*16+16).every(v=>v===0),'its one instance is hidden in the draw, nothing else rebuilt');
  S2.update(cc,1/30);let w=S2.stats();ok(w.wrecks===1,'and its wreck is drawn ('+w.wrecks+')');
  ok(S2.destroy(id).length===0,'destroyed twice, it is hit once');
  /* by area: a bomb in the woods */
  const tr=[...S2.live.values()].find(x=>/^tree-/.test(x.k)&&x.p.id[0]==='w'),A=S2.destroy({x:tr.x,z:tr.z,radius:25});
  ok(A.length>=1&&A.every(h=>Math.hypot(h.x-tr.x,h.z-tr.z)<40),'a 25 m blast in the woods knocks down '+A.length+' trees and hedges');
  S2.update(cc,1/30);w=S2.stats();ok(w.wrecks>=1+A.filter(h=>h.how==='wreck').length,'each tree left as a burnt stump ('+w.wrecks+' wrecks drawn)');
  const vi=S2.destroy({x:mb.x,z:-mb.y,radius:120,filter:p=>!p.target});ok(vi.every(h=>!h.target),'an area can pass the game\'s own targets by ('+vi.length+' others down)');
  /* gunfire: rounds into a tree until it falls */
  const t2=[...S2.live.values()].find(x=>/^tree-(oak|beech)/.test(x.k));const a=new T.Vector3(t2.x-40,t2.y+t2.h*.6,t2.z),b=new T.Vector3(t2.x+40,t2.y+t2.h*.6,t2.z);let h,shots=0;
  do{h=S2.hit(a,b,100);shots++;}while(h&&!h.destroyed&&shots<50);
  ok(h&&h.destroyed&&h.id===t2.p.id&&shots===S2.hpOf(t2.k)/100,'a tree takes '+shots+' rounds and falls ('+t2.k+')');
  ok(!S2.hit(new T.Vector3(t2.x-40,t2.y+300,t2.z),new T.Vector3(t2.x+40,t2.y+300,t2.z)),'a round high overhead hits nothing');
  const hs=S2.hpOf('cottage'),hc=S2.hpOf('church');ok(hc>hs*2,'a stone church ('+hc+') stands far more than a cottage ('+hs+')');
  /* kept and put back */
  const saved=JSON.parse(JSON.stringify(S2.state()));ok(saved.length===S2.gone.size&&saved.some(g=>g.id===id),'what is down is kept: '+saved.length+' things, '+JSON.stringify(saved).length+' bytes');
  const S3=scatter();S3.restore(saved);S3.ready(cc.position.x,cc.position.z);for(let i=0;i<3;i++)S3.update(cc,1/30);
  ok(!S3.live.has(id)&&S3.gone.get(id).how==='wreck','put back on a fresh scatter, the church is down');
  S2.update(cc,1/30);ok(S3.stats().wrecks===S2.stats().wrecks,'with the same wrecks drawn ('+S3.stats().wrecks+')');
  ok(JSON.stringify(S3.state())===JSON.stringify(saved),'and the same list kept');
  S3.clearDamage();S3.ready(cc.position.x,cc.position.z);S3.update(cc,1/30);ok(S3.live.has(id)&&S3.stats().wrecks===0,'cleared, it stands again');}

/* ----- the world (flight/world.js): the level's buildings as targets on our models, bombs, crashes, damage kept ----- */
{global.RabScatter=RS;global.RabFlyLand=require('../flight/land.js');global.RabFlyLook=require('../flight/look.js');const FW=require('../flight/world.js');
  for(const [k,K] of Object.entries(FW.KINDS)){const m=idx.models[k];ok(m&&Math.abs(K.box[3]-K.box[0]-m.size[0])<.1&&Math.abs(K.box[4]-K.box[1]-m.size[1])<.1&&Math.abs(K.box[5]-m.size[2])<.1,'world.js knows '+k+' at the model\'s own size');}
  const W=FW.build(T,L,{});W.scatter.models(pack);const mb=LV.find(L,'millbrook'),cc=cam(mb.x-300,mb.y-400,250,30,-25);W.ready(cc.position.x,cc.position.z);W.update(cc,1/30);
  ok(W.targets.length>200&&W.targets.some(t=>t.kind==='church')&&W.targets.filter(t=>t.kind==='bridge').length===4,'every building a target, and the four bridges ('+W.targets.length+')');
  const ch=W.targets.find(t=>t.kind==='church'&&t.place==='millbrook'),top=W.groundAt(ch.x+ch.box[0]+4,-ch.y)-W.heightAt(ch.x+ch.box[0]+4,-ch.y);
  ok(top>5,'the church is solid to fly into ('+top.toFixed(1)+' m above the ground at its tower)');
  ch.hide();ok(!W.scatter.live.has(ch.id)&&W.scatter.gone.get(ch.id).how==='wreck','destroyed, it becomes its wreck');
  ok(W.groundAt(ch.x+ch.box[0]+4,-ch.y)-W.heightAt(ch.x+ch.box[0]+4,-ch.y)<1,'and is no longer in the way');
  const br=W.targets.find(t=>t.kind==='bridge'),deck=()=>W.groundAt(br.x,-br.y);const d0=deck();br.hide();ok(deck()<d0-2,'a bridge bombed loses its middle span ('+d0.toFixed(1)+' m to '+deck().toFixed(1)+' m)');
  const tr=[...W.scatter.live.values()].find(r=>/^tree-/.test(r.k)),hit=W.blast(new T.Vector3(tr.x,tr.y,tr.z),{radius:20,crater:6});
  ok(hit.length>=1&&W.stats().craters===1,'a bomb in a wood: a crater and '+hit.length+' things down');
  const D=JSON.parse(JSON.stringify(W.damage()));ok(D.scenery.length===W.scatter.gone.size&&D.craters.length===1&&D.bridges.length===1,'the damage kept: '+D.scenery.length+' things, '+D.craters.length+' crater, '+D.bridges.length+' bridge');
  /* a level saved with its damage layer comes back as it was left */
  const L2=LV.parse(LV.stringify(Object.assign({},L,{damage:D})));ok(LV.validate(L2).length===0&&L2.damage.scenery.length===D.scenery.length,'a level holds it as its damage layer');
  const W2=FW.build(T,L2,{});W2.scatter.models(pack);ok(W2.scatter.gone.has(ch.id)&&W2.stats().craters===1&&W2.groundAt(br.x,-br.y)<d0-2,'built again, the church is down, the crater there, the bridge broken');
  ok(W2.targets.find(t=>t.id===ch.id).down,'and its target counts as destroyed from the start');
  W2.repair();ok(!W2.scatter.gone.size&&!W2.stats().craters&&W2.groundAt(br.x,-br.y)>d0-.1,'repaired, the level is as made');
  /* the old kinds of a level are read as our models */
  ok(FW.kindOf('house')==='cottage'&&FW.kindOf('hangar')==='hangar-steel'&&/^tree-/.test(FW.kindOf('tree',3)),'older levels\' kinds are read as ours');
  /* the same level in 1917-18: grass fields, canvas and wooden hangars, no steel, no huts, no tower, no concrete */
  {const L3=LV.parse(fs.readFileSync(path.join(__dirname,'..','skies','levels','vale.json'),'utf8')),A=FW.build(T,L3,{era:'ww1'}),B=FW.build(T,L3,{era:'ww2'}),kinds=W=>{const c={};for(const t of W.targets)c[t.kind]=(c[t.kind]||0)+1;return c;},a=kinds(A),b=kinds(B),r=L3.places.find(p=>p.id==='ashby').runways[0];
    ok(!a['hangar-steel']&&!a['nissen']&&!a['control-tower']&&a['hangar-wood']===b['hangar-wood']&&a['hangar-canvas']===b['hangar-canvas']+b['hangar-steel'],'flown in 1917-18 the airfields have canvas and wooden hangars only ('+a['hangar-canvas']+' canvas, '+a['hangar-wood']+' wooden; later '+b['hangar-steel']+' steel, '+b['nissen']+' huts, '+b['control-tower']+' towers)');
    ok(a['cottage']===b['cottage']&&a['church']===b['church']&&a['gun-pit']===b['gun-pit'],'the villages are the same in both');
    ok(A.surfaceAt(r.x,-r.y)===1.6&&B.surfaceAt(r.x,-r.y)===1&&B.surfaceAt(r.x+3000,-r.y)===1.6&&A.era==='ww1','its fields are grass where the later ones have a concrete runway');
    ok(A.targets.find(t=>t.kind==='hangar-canvas'&&t.place==='ashby').id===B.targets.find(t=>t.kind==='hangar-steel'&&t.place==='ashby').id,'and a building keeps its id from one era to the other, so carried damage still finds it');}}
/* ----- a world built again gives back what the last one held: the scenery pack's shapes and its picture ----- */
{const gone=new Set(),own=()=>{const p={texture:{disposed:0,dispose(){this.disposed++;}},kinds:{}};
    for(const [k,m] of Object.entries(idx.models)){const K=p.kinds[k]={info:m,near:geo(m.tris),far:geo(m.far),wreck:m.wreck?geo(m.wreck):null};for(const part of ['near','far','wreck'])if(K[part])K[part].addEventListener('dispose',e=>gone.add(e.target));}return p;};
  const shapes=p=>Object.values(p.kinds).flatMap(K=>[K.near,K.far,K.wreck].filter(Boolean));
  const p1=own(),S=RS.create(T,{heightAt:hAt,pack:p1});S.rule(RS.fromLand(L.land,entryW));S.add([{id:'h1',kind:'cottage',x:17200,z:-23300,heading:0,scale:1,target:true}]);
  const c=cam(17000,23000,250,30,-25);S.ready(c.position.x,c.position.z);S.update(c,1/30);
  const drawn=S.group.children.length;ok(drawn>0&&S.stats().instances>0&&!gone.size,'a scenery with a pack of its own, drawn ('+drawn+' draws)');
  S.dispose();
  ok(shapes(p1).every(g=>gone.has(g))&&p1.texture.disposed===1,'disposed of, every shape of its pack ('+shapes(p1).length+') and the pack\'s picture are given back');
  ok(S.group.children.length===0,'and its draws are out of the scene');
  /* a pack that arrives after the scenery was disposed of (the world was rebuilt while its models were still loading) */
  const p2=own(),S2=RS.create(T,{heightAt:hAt});S2.dispose();S2.models(p2);ok(shapes(p2).every(g=>gone.has(g))&&p2.texture.disposed===1,'a pack arriving after the scenery is gone is given back at once');
  /* through the world: flight/world.js disposes of its scenery with itself */
  const FW=require('../flight/world.js'),p3=own(),Wd=FW.build(T,L,{});Wd.scatter.models(p3);const mb=LV.find(L,'millbrook'),cc=cam(mb.x-300,mb.y-400,250,30,-25);Wd.ready(cc.position.x,cc.position.z);Wd.update(cc,1/30);Wd.dispose();
  ok(shapes(p3).every(g=>gone.has(g))&&p3.texture.disposed===1,'a world disposed of gives back its scenery pack');}
console.log('scatter: all '+n+' checks passed (typical view: '+typical.instances+' things, '+typical.draws+' draws, '+(typical.tris/1e6).toFixed(2)+' M triangles)');
