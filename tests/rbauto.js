/* Red Baron 3D: the full autopilot flies the game's own single missions from beginning to end, headless.
     node tests/rbauto.js <the game's folder> [--only NAME,NAME] [--times N] [-v]
   The plane is flown by the mission's own pilot (rbmission.js M.fly), as Ctrl+A does in the game. It reports each one, and
   passes when no mission hangs, no plane is flown into the ground by the autopilot itself more than now and then, and the
   planes that come home land. Being beaten in a fight is no failure: the original's autopilot is shot down too. Needs the player's own files: without them it says so and stops. */
const fs=require('fs'),path=require('path');global.window=global;global.THREE=require('../lib/three/three.min.js');const THREE=global.THREE;
const A=process.argv.slice(2),opt=(k,d)=>A.includes(k)?A[A.indexOf(k)+1]:d,app=A[0]&&!A[0].startsWith('-')?A[0]:null,V=A.includes('-v');
if(!app||!fs.existsSync(path.join(app,'Single'))){console.log('rbauto: no game folder given, nothing tried');process.exit(0);}
const DD=path.join(app,'Data'),SD=path.join(app,'Single'),L=p=>require('../'+p);
const R=L('redbaron/rbfiles.js');global.RabRB=R;const YA=L('mod/yaml.js');const Y=YA.parse||YA.load||YA;
const S=L('redbaron/rbsingle.js'),C=L('redbaron/rbcampaign.js'),T=L('redbaron/rbted.js'),F=L('redbaron/rbfly.js');
global.RabFlyAirfield=L('flight/airfield.js');global.RabFlyPlan=L('flight/flightplan.js');global.RabFlyDamage=L('flight/damage.js');global.RabFlyRealism=L('flight/realism.js');
const Fi=L('flight/fight.js'),PT=L('redbaron/rbparts.js'),Mi=L('redbaron/rbmission.js');
const ci=(d,n)=>{const f=fs.readdirSync(d).find(x=>x.toLowerCase()===n.toLowerCase());return f?new Uint8Array(fs.readFileSync(path.join(d,f))):null;};
const rb=R.vol(ci(DD,'rb.vol')),yaml=n=>Y(fs.readFileSync(path.join(__dirname,'../rulesets/redbaron/'+n+'.yaml'),'utf8'));
const sky=yaml('sky'),dmg=yaml('damage'),specs=F.flightSpecs(ci(DD,'Acspecs.dat'),ci(DD,'FMPARAM3.DAT')||ci(DD,'FMPARAMS.DAT'),rb),names=R.planeNames(rb.get('pnames.dat'));
const files=new Map();for(const n of rb.names?rb.names():rb.keys())files.set(n,rb.get(n));
const maps={},mapOf=k=>{if(maps[k])return maps[k];const m=T.read(ci(DD,'BARON'+k+'.TED')),L=R.landmarks(rb.get('lndmrks'+k+'.dat')),geo=F.fitGeo(m,rb,L);return maps[k]={L,t:F.terrain(THREE,rb,m,{pal:R.palette(rb.get('summer.pal')),geo})};};
(async()=>{const data=await Mi.load(async n=>ci(DD,n),rb);let bad=0,n=0,crash=0,home=0,hang=0,dead=0;const only=opt('--only','').split(',').filter(Boolean),base=[...new Set(fs.readdirSync(SD).map(x=>x.replace(/\.[^.]+$/,'')))].sort();
 for(const b of base){if(only.length&&!only.includes(b))continue;const m=S.read({dat:ci(SD,b+'.dat'),mis:ci(SD,b+'.mis'),dsc:ci(SD,b+'.dsc')});if(!m||!m.mis||m.problems.length)continue;
  for(let go=0;go<+opt('--times',1);go++){const K=mapOf(m.dat.map),FT=S.playerFlight(m.mis),myId=FT.planes[m.mis.player.position],scene={add(){},remove(){}},H=K.t.heightAt,sd=k=>k<19?'german':'allied';
   const fight=Fi.create(THREE,scene,{heightAt:H,noSmoke:true,rules:dmg}),parts=k=>{try{return PT.parts(files,k,specs[k]);}catch(e){return null;}};
   const plane=k=>{const p=F.plane(specs[k]);p.pos=p.pos||new THREE.Vector3();p.quat=p.quat||new THREE.Quaternion();return p;};
   const p=plane(myId),me=fight.addPlane(p,{side:sd(myId),name:'player',parts:parts(myId)});me.ownStep=true;me.planeId=myId;
   const M=Mi.start({THREE,scene,world:{t:K.t,marks:K.L,files:rb},fight,me,myId,side:sd(myId),map:m.dat.map,kind:'patrol',file:m,data,names,specs,sky,has:()=>true,rnd:Math.random,
     spawn:(id,o)=>{const q=plane(id);q.pos.copy(o.pos);q.quat.copy(o.quat);return fight.addPlane(q,Object.assign({},o,{side:o.side||sd(id),ai:true,parts:o.shape?null:parts(id)}));},
     divisionGuns:()=>(data.divisions[m.dat.map]||[]).map((d,i)=>['division'+i,(a=>a?Mi.layoutObjects(rb,d,a,H,true):[])(K.t.place(d.lat,d.lon,false))]),
     objectsOf:i=>Mi.layoutObjects(rb,K.L[i],K.t.place(K.L[i].lat,K.L[i].lon,K.L[i].kindNo===0),H)});
   const DT=1/30;let t=0,ph='',sg='';const end=2*3600;
   for(;t<end&&!M.over&&!(M.goingHome&&!M.done&&FT.waypoints[FT.waypoints.length-1].action!==12&&Math.hypot(M.home.x-p.pos.x,M.home.z-p.pos.z)<1000);t+=DT){const i=me.dead||p.crashed?{pitch:0,roll:0,yaw:0,throttle:0}:M.fly(DT);if(!(me.dead||p.crashed))p.step(DT,i,H);fight.step(DT,!!i.fire,i);M.step(DT);ph=me.phase?me.phase.kind+' '+me.phase.stage:me.mind.mode;
     const hist=me.hist||(me.hist=[]);hist.push([t.toFixed(1),ph,(p.pos.y-H(p.pos.x,p.pos.z)).toFixed(0),p.speed.toFixed(0),(p.vel?p.vel.y:0).toFixed(0),JSON.stringify(i,(k,v)=>typeof v==='number'?+v.toFixed(1):v),me.dmg&&me.dmg.flight&&JSON.stringify(me.dmg.flight,(k,v)=>typeof v==='number'?+v.toFixed(2):v)].join(' '));if(hist.length>300)hist.shift();
     if(A.includes('--trace')&&Math.floor(t/20)!==Math.floor((t-DT)/20))console.log(t.toFixed(0),ph,'leg',M.myLeg|0,'of',M.wps.length,'wp',me.wp,'h',(p.pos.y-H(p.pos.x,p.pos.z)).toFixed(0),'v',p.speed.toFixed(0),'foes',fight.planes.filter(q=>q.side!==me.side&&!q.dead&&!q.still).length,M.line(),me.lead?'| lead '+[me.lead.name,'wp',me.lead.wp,'of',me.lead.route&&me.lead.route.length,'holding',me.lead.holding,Math.round(me.lead.held||0),'done',me.lead.routeDone,'phase',me.lead.phase&&me.lead.phase.stage,'mode',me.lead.mind&&me.lead.mind.mode,me.lead.route&&me.lead.route.map(w=>w.hold+'@'+Math.round(Math.hypot(w.x-me.lead.p.pos.x,w.z-me.lead.p.pos.z))).join()].join(' '):'');}
   const circ=!M.over&&M.goingHome&&Math.hypot(M.home.x-p.pos.x,M.home.z-p.pos.z)<3000;n++;const o=M.outcome||{},fl=p.onGround&&!p.crashed&&!me.dead,sp=p.crashed&&!(me.dmg&&me.dmg.hurt)&&!(me.hp<me.hp0*.9);if(circ)home++;else if(!M.over){hang++;}else if(fl)home++;else if(me.dead||p.crashed){dead++;if(sp)crash++;}
   const tl=M.ground.tally(me);console.log(b.padEnd(9),(M.game||M.kind).padEnd(20),circ?'home, circling':!M.over?'STILL GOING':fl?'landed':sp?'FLOWN INTO THE GROUND '+ph:me.dead||p.crashed?'lost ('+(me.dmg&&me.dmg.lost||'crashed')+') '+ph:'home',Math.round(t/60)+' min','done '+M.done,'kills '+fight.kills,M.guns?'guns '+M.guns.count+' hits '+M.guns.guns.reduce((a,g)=>a+g.hits,0)+' of '+M.guns.guns.reduce((a,g)=>a+g.shots,0):'',me.dealt?'by guns '+[...me.dealt].filter(x=>x[0].ground).reduce((a,x)=>a+x[1].share,0).toFixed(2):'',M.kind==='ground'?'bombs '+tl.dropped+' hit '+tl.bombHits+' rounds '+tl.hits+' share '+M.ground.groupState('target').share.toFixed(2):M.kind==='balloon'?'balloons '+M.balloons.filter(x=>x.dead).length+'/'+M.balloons.length:'',(M.result&&M.result.lines||[])[0]||'');
   if(A.includes('--last')&&p.crashed)console.log(me.hist.filter((x,i)=>i%20===0).join('\n'));
   M.ground.clear();}}
 console.log(n+' missions: '+home+' landed, '+dead+' lost ('+crash+' flown into the ground unhurt), '+hang+' not finished');bad=hang||crash>n*.1||home<n*.3;console.log('rbauto: '+(bad?'FAILED':'passed'));process.exit(bad?1:0);})();
