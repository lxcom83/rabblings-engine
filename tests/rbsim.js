/* The flight games' shared take-off and landing (flight/airfield.js), flight plans (flight/flightplan.js: holds, formations)
   and daylight (flight/daylight.js), and Red Baron 3D's use of them (redbaron/rbsim.js, rulesets/redbaron/sky.yaml).
     node tests/rbsim.js                  the shared parts on our own flat ground, and the ruleset
     node tests/rbsim.js <game folder>    also the game's formations and rating tables from the player's copy, and its own
                                          missions: flights taking off, holding their patrols, changing formation, landing */
if(!global.THREE){global.window=global;global.THREE=require('../lib/three/three.min.js');}
const fs=require('fs'),path=require('path'),T=global.THREE,P=require('../flight/plane.js'),A=require('../flight/airfield.js'),FP=require('../flight/flightplan.js'),Fi=require('../flight/fight.js'),DY=require('../flight/daylight.js');
const RS=require('../redbaron/rbsim.js'),C=require('../redbaron/rbcampaign.js'),Y=require('../mod/yaml.js');
let n=0,bad=0;const check=(ok,what)=>{n++;if(!ok){bad++;console.log('FAIL  '+what);}else if(process.env.VERBOSE)console.log('ok    '+what);};
const done=()=>{console.log(bad?'rbsim: '+bad+' of '+n+' checks FAILED':'rbsim: all '+n+' checks passed');process.exit(bad?1:0);};
const flat=()=>50;
/* ---------- a take-off and a landing, headless, through the fight ---------- */
for(const spec of [{top:115,cruise:95,climb:1000},{top:121,cruise:100,climb:1400,weight:1450,wingArea:231,stall:48},{top:96,climb:600,weight:2900,wingArea:400}]){
  const fight=Fi.create(T,{add(){},remove(){}},{heightAt:flat}),p=P.plane(spec);p.pos=new T.Vector3();p.quat=new T.Quaternion();A.park(p,{x:0,z:0,heading:.7,heightAt:flat});
  const e=fight.addPlane(p,{side:'a',ai:true,route:[new T.Vector3(-5000,600,-5000)],passive:true});A.takeoff(e,{heading:.7,climb:150});
  check(p.onGround&&p.speed===0,'a plane parked on its field: on its wheels, still ('+spec.top+' mph)');
  let t=0,crash=false,liftAt=null;for(;t<120&&!e.tookOff;t+=1/60){fight.step(1/60,false,{});if(p.crashed){crash=true;break;}if(liftAt==null&&!p.onGround)liftAt=t;}
  check(!crash&&e.tookOff&&p.pos.y-flat()>=140&&liftAt>3,'it rolls, lifts off after '+(liftAt||0).toFixed(0)+' s and climbs out to 150 m ('+t.toFixed(0)+' s)');
  for(let i=0;i<60*60;i++)fight.step(1/60,false,{});   /* a minute on its route */
  let landed=false;A.land(e,{x:0,z:0,heightAt:flat,done:()=>{landed=true;A.leave(fight,e);}});crash=false;const stages=new Set();
  for(t=0;t<600&&!landed;t+=1/60){fight.step(1/60,false,{});if(e.phase)stages.add(e.phase.stage);if(p.crashed){crash=true;break;}}
  check(!crash&&landed&&['gate','final','flare','roll'].filter(s=>stages.has(s)).length>=3&&Math.hypot(p.pos.x,p.pos.z)<900&&p.speed<1.5,'it comes home, approaches, flares, rolls out and stops on the field ('+[...stages].join(', ')+'; '+Math.round(Math.hypot(p.pos.x,p.pos.z))+' m from its middle)');
  check(!fight.planes.includes(e)&&e.gone,'and having landed, it leaves the mission');}
/* ---------- a patrol held for its time ---------- */
{const fight=Fi.create(T,{add(){},remove(){}},{heightAt:flat}),p=P.plane({top:115,cruise:95,climb:1000});p.pos=new T.Vector3(0,700,0);p.quat=new T.Quaternion();p.speed=45;
  const A1=new T.Vector3(0,700,-3000),B=new T.Vector3(6000,700,-3000);A1.hold=120;const e=fight.addPlane(p,{side:'a',ai:true,route:[A1,B]});
  let arrive=null,leave=null,far=0;for(let t=0;t<400;t+=1/30){fight.step(1/30,false,{});if(e.holding&&arrive==null)arrive=t;if(arrive!=null&&leave==null&&e.wp===1)leave=t;if(e.holding)far=Math.max(far,Math.hypot(p.pos.x-A1.x,p.pos.z-A1.z));}
  check(arrive!=null&&leave!=null&&Math.abs(leave-arrive-120)<1.5,'a patrol waypoint held for its 120 s ('+(leave-arrive).toFixed(1)+' s), then on to the next');
  check(far<1400,'while holding it stays round the point ('+Math.round(far)+' m at most)');}
/* ---------- formations ---------- */
{const s=FP.slots(FP.FORMATIONS.vic,3);check(s[0]===null&&s[1].x>0&&s[2].x<0&&s[1].z>0&&s[2].z>0,'our vic: one each side, behind the leader');
  const t=FP.slots({slots:[{ref:0,bearing:180,elev:0,dist:100},{ref:1,bearing:180,elev:0,dist:100}]},3,{unit:.3048});check(Math.abs(t[2].z-60.96)<.01&&Math.abs(t[1].z-30.48)<.01,'a slot kept on another plane adds on to his (feet to metres)');}
/* ---------- the ruleset, the seasons, the light ---------- */
const sky=Y.parse(fs.readFileSync(path.join(__dirname,'../rulesets/redbaron/sky.yaml'),'utf8'));
check(sky.format==='rabblings-ruleset'&&sky.game==='redbaron'&&RS.check(sky).length===0,'sky.yaml says what it is and passes its check ('+RS.check(sky).join(' ')+')');
check(RS.check({}).length>0,'a broken sky.yaml is said to be broken');
for(const [y,m,d,want] of [[1917,3,19,'winter'],[1917,3,20,'summer'],[1918,5,31,'summer'],[1917,9,19,'summer'],[1917,9,20,'autumn'],[1917,12,20,'autumn'],[1917,12,21,'midwinter'],[1918,1,31,'winter']])
  check(RS.season(sky,C.day(y,m,d)).id===want,'the season of '+d+'/'+m+'/'+y+' is '+want+' (the program\'s days)');
{const c=RS.conditions({sky,day:C.day(1918,5,31),hour:2.4,weather:0,sun:[{to:[13,1],sunrise:6,sunset:18}]}),L=DY.light(c);check(L.night>.9&&L.phase==='night','02:24 is night ('+L.night.toFixed(2)+')');
  const c2=Object.assign({},c,{hour:12}),L2=DY.light(c2);check(L2.night<.05&&L2.phase==='day','noon is day');
  check(DY.light(Object.assign({},c,{hour:6.4})).phase==='dawn'&&DY.light(Object.assign({},c,{hour:17.6})).phase==='dusk','dawn and dusk round sunrise and sunset');
  check(RS.weather(sky,3).layers.length===3&&RS.weather(sky,0).layers.length===0&&RS.weather(sky,4).haze[0]<1,'the weather: clear has no cloud, cloudy three layers, a storm thickens the haze');}
/* the cloud sheets, laid the same way twice for the same cells */
{const scene=new T.Scene(),cam=new T.PerspectiveCamera();cam.position.set(1000,500,1000);const D=DY.create(T),tex=new T.DataTexture(new Uint8Array(4),1,1,T.RGBAFormat);
  const c=RS.conditions({sky,day:C.day(1918,5,31),hour:12,weather:3});D.apply(scene,cam,c,{classic:true,sheet:()=>tex});const k=D.clouds.children.length;D.clouds.children.splice(0);D.apply(scene,cam,RS.conditions({sky,day:C.day(1918,5,31),hour:12,weather:2}),{classic:true,sheet:()=>tex});
  const k2=D.clouds.children.length;D.apply(scene,cam,RS.conditions({sky,day:C.day(1918,5,31),hour:12,weather:0}),{classic:true,sheet:()=>tex});
  check(k>=16*3&&k2>0&&D.clouds.parent===null,'cloudy weather lays sheets in every cell of all three layers ('+k+'), partly cloudy some ('+k2+'), clear none');}
/* grading on tables of our own making */
{const tb=[{id:'defence',lost:[0,.2,.4,.6,.8,1,1.5,2,3,4,5],achieved:[0,.5,1],rows:[[0,0,0,1,1,1,1,1,2,2,2],[-1,-1,-1,0,0,0,0,0,1,1,1],[-1,-1,-1,-1,-1,-1,-1,-1,-1,0,0]]}];
  check(RS.grade(tb,4,{flight:[0,0],kills:2,lostShare:0,reached:true,onTime:true})===2,'defence: two down, none lost: a kill ratio of 4: excellent');
  check(RS.grade(tb,4,{flight:[1,0],kills:1,lostShare:0,reached:true,onTime:true})===1,'defence: one down for one lost: a kill ratio of 1');
  check(RS.grade(tb,4,{flight:[0],kills:3,onTime:false})===-1,'defence not there in time: failed');
  check(RS.grade(tb,0,{flight:[0]})===null,'bombing: the game does not rate it');}
const app=process.argv[2]||(process.env.RB3D_DATA?path.join(process.env.RB3D_DATA,'..'):null),DD=app&&path.join(app,'Data');
if(!DD||!fs.existsSync(path.join(DD,'rb.vol'))){console.log('(no game folder given: the game\'s own files were not tried)');done();}
else (async()=>{const R=require('../redbaron/rbfiles.js'),Te=require('../redbaron/rbted.js'),F=require('../redbaron/rbfly.js'),Mi=require('../redbaron/rbmission.js'),S=require('../redbaron/rbsingle.js'),K=require('../redbaron/rbcareer.js');
  const ci=n=>{const l=fs.readdirSync(DD);const f=l.find(x=>x.toLowerCase()===n.toLowerCase());return f?fs.readFileSync(path.join(DD,f)):null;},rb=R.vol(ci('rb.vol')),sh=R.vol(ci('rbshell.vol'));
  /* the formations, as the program reads them */
  const FO=RS.formations(ci('FORMATNS.DAT'));
  check(FO.length===17&&FO[0].slots.length===11&&FO[0].slots[0].ref===0&&Math.abs(FO[0].slots[0].bearing-135)<.01&&FO[0].slots[1].ref===1&&FO[2].max===3&&FO[3].slots[2].ref===0,'FORMATNS.DAT: 17 formations; echelon right each plane on the one before at 135 degrees, the vee of three, the diamond\'s tail on the leader');
  const dia=RS.slots(FO,3,4,sky);check(dia[1].x>0&&dia[2].x<0&&Math.abs(dia[3].x)<.5&&dia[3].z>dia[1].z,'the diamond in metres: one each side and one behind');
  /* the rating tables, read from the player's rbshell.vol, are the ones career.yaml keeps */
  const TB=RS.ratings(nm=>sh.has(nm)?sh.get(nm):null),CY=Y.parse(fs.readFileSync(path.join(__dirname,'../rulesets/redbaron/career.yaml'),'utf8'));
  check(TB.length===5,'five rating tables in rbshell.vol');
  for(const t of TB){const y=CY.ratings.find(x=>x.id===t.id);check(y&&JSON.stringify(y.rows)===JSON.stringify(t.rows)&&y.achieved.every((v,i)=>Math.abs(v-t.achieved[i])<1e-6)&&y.lost.every((v,i)=>Math.abs(v-t.lost[i])<1e-6),t.id+': the table read from the player\'s file is the one the career plays by');}
  /* known cases: the grade is the table's own cell, and the career's own rule gives the same */
  const W={rules:CY,rating:new Map(CY.ratings.map(x=>[x.id,x]))};
  for(const [type,o,lab] of [[2,{flight:[0,0],achieved:.95,reached:true},'attack, target destroyed, none lost'],[2,{flight:[0,0],achieved:.3,reached:true},'attack, a third destroyed'],[2,{flight:[1,0],achieved:.6,reached:true},'attack, one of two lost'],[12,{flight:[0,0],kills:0},'offensive patrol, nothing met'],[12,{flight:[0,0,0],kills:5},'offensive patrol, five down'],[7,{flight:[0,0],achieved:.5,reached:true},'escort, half the escorted lost']]){
    const g=RS.grade(TB,type,o,CY.losses),r=K.result(W,{rate:{table:RS.TABLE[type],achieved:type===12?o.kills:o.achieved,reached:o.reached},flight:o.flight},false);check(g===r,lab+': '+g+' by the game\'s table, as the career rates it ('+r+')');}
  {const T4=TB.find(t=>t.id==='defence');check(RS.grade(TB,4,{flight:[0,0],kills:2,lostShare:0,reached:true,onTime:true})===T4.rows[0][T4.lost.findIndex(v=>v>=4)],'combat air patrol, two down and none lost: the defence table\'s cell for a kill ratio of four');}
  /* the game's own missions: take-offs, holds, formations, landings */
  const data=await Mi.load(async nm=>{const f=ci(nm);return f?new Uint8Array(f):null;},rb),specs=F.specs(ci('Acspecs.dat')),names=R.planeNames(rb.get('pnames.dat'));
  check(data.formations&&data.formations.length===17&&data.ratings&&data.ratings.length===5,'the mission data carries the formations and the rating tables');
  const SD=path.join(app,'Single'),list=fs.readdirSync(SD),get=(b,e)=>{const f=list.find(x=>x.toLowerCase()===(b+'.'+e).toLowerCase());return f?new Uint8Array(fs.readFileSync(path.join(SD,f))):null;};
  const maps={},run=(b,mins,opts)=>{const m=S.read({dat:get(b,'dat'),mis:get(b,'mis'),dsc:get(b,'dsc')}),k=m.dat.map;
    if(!maps[k]){const mm=Te.read(ci('BARON'+k+'.TED')),L=R.landmarks(rb.get('lndmrks'+k+'.dat')),geo=F.fitGeo(mm,rb,L);maps[k]={L,t:F.terrain(T,rb,mm,{pal:R.palette(rb.get('summer.pal')),geo})};}
    const Km=maps[k],FT=S.playerFlight(m.mis),myId=FT.planes[m.mis.player.position],scene={add(){},remove(){}},fight=Fi.create(T,scene,{heightAt:Km.t.heightAt}),me=F.plane(specs[myId]||{top:110,cruise:90,climb:900});me.pos=new T.Vector3();me.quat=new T.Quaternion();
    const mine=fight.addPlane(me,{side:myId<19?'german':'allied',name:'player',hp:1e6});mine.ownStep=true;mine.planeId=myId;
    const spawn=(id,op)=>{const p=F.plane(specs[id]||{top:110,cruise:90,climb:900});p.pos=op.pos.clone();p.quat=op.quat.clone();return fight.addPlane(p,Object.assign({},op,{ai:true}));};
    let seed=11;const M=Mi.start({THREE:T,scene,world:{t:Km.t,marks:Km.L,files:rb},fight,me:mine,myId,side:myId<19?'german':'allied',map:k,kind:'patrol',file:m,data,spawn,names,specs,has:()=>true,rnd:()=>{seed=(seed*16807)%2147483647;return seed/2147483647;},sky,weather:0,sun:CY.days.seasons,losses:CY.losses});
    const all=new Set(),log={up:0,landed:0,crashedOnField:0,forms:new Set(),holdT:new Map(),mine:mine};const dt=1/30;
    for(let t=0;t<mins*60&&!M.over;t+=dt){if(opts&&opts.fly){if(me.onGround&&!mine.phase&&!mine.tookOff)A.takeoff(mine,{heading:A.axes(me).yaw});if(mine.phase){const r=A.think(mine,dt,Km.t.heightAt);me.step(dt,r.inp,Km.t.heightAt);}else if(!me.onGround)me.step(dt,{pitch:0,roll:0,yaw:0,throttle:.7},Km.t.heightAt);}
      fight.step(dt,false,{pitch:0,roll:0,yaw:0,throttle:0});M.step(dt);
      for(const e of fight.planes)if(e!==mine)all.add(e);
      for(const r of M.flights)if(r.formName)log.forms.add(r.flightNo+':'+r.formName);
      for(const e of all){if(e.tookOff&&!e._u){e._u=1;log.up++;}if(e.landed&&!e._l){e._l=1;log.landed++;}if(e.p.crashed&&e.phase&&!e._c){e._c=1;log.crashedOnField++;}
        if(e.holding){const h=log.holdT.get(e)||{start:t,who:e.flightNo+'.'+e.seat,wp:e.wp,hold:e.route&&e.route[e.wp]&&e.route[e.wp].hold};h.end=t;h.held=e.held;log.holdT.set(e,h);}}}
    log.M=M;log.all=all;M.end();return log;};
  {const L=run('MISSION5',3,{fly:true}),M=L.M,r=M.flights.find(x=>x.mine);
    check(r.onField&&M.onField,'MISSION5: the player\'s flight of six starts on its aerodrome');
    check(L.up>=5&&L.crashedOnField===0,'MISSION5: his five wingmen take off after him ('+L.up+' up, '+L.crashedOnField+' crashed)');}
  {const L=run('MISSIONA',6,{fly:true});check(L.M.flights.filter(r=>r.onField).length===4&&L.up>=3,'MISSIONA: the three flights that set out later start on their own fields and take off ('+L.up+' up)');}
  {const L=run('MISSIONE',13,{fly:true}),h=[...L.holdT.values()][0];
    if(process.env.VERBOSE)console.log(JSON.stringify([...L.holdT.values()]));check(h&&Math.abs(h.end-h.start-180)<8,'MISSIONE: the German flight holds its loiter for the file\'s three minutes ('+(h?(h.end-h.start).toFixed(0):'none')+' s)');
    check(L.landed>=1,'MISSIONE: and then lands at its aerodrome and leaves the mission ('+L.landed+' landed)');
    check(L.M.conditions&&L.M.conditions.season==='summer'&&DY.light(L.M.conditions).phase==='night','MISSIONE: flown at 02:24 on 31 May 1918, at night, in summer');}
  {const L=run('MISSION3',5,{fly:true});check([...L.forms].some(f=>/diamond/.test(f))&&[...L.forms].length>=2,'MISSION3: formations by waypoint, read from the file ('+[...L.forms].join(', ')+')');}
  {const m=S.read({dat:get('MISSION8','dat'),mis:get('MISSION8','mis'),dsc:get('MISSION8','dsc')});check(RS.season(sky,C.fromJulian(m.dat.day)).ground==='w','MISSION8 (31 December 1917) is flown over winter ground');
   const a=S.read({dat:get('MISSIONA','dat'),mis:get('MISSIONA','mis'),dsc:get('MISSIONA','dsc')});check(RS.season(sky,C.fromJulian(a.dat.day)).ground==='f','MISSIONA (31 October 1918) over autumn ground');}
  /* our fill-in packs, if made */
  {const PL=require('../redbaron/rbpl.js'),zlib=require('zlib'),f=path.join(__dirname,'../redbaron/art/pl/pl-winter.pack.gz');if(fs.existsSync(f)){const p=PL.read(zlib.gunzipSync(fs.readFileSync(f)));const wl=[...new Set(R.materials(rb.get('wbaron.dml')).filter(x=>x.file).map(x=>x.file))];
    check(p.names().length>=50&&wl.filter(x=>p.has(x)).length>=50&&p.names().every(x=>/\.bmp$/.test(x)&&!/^03/.test(x)),'the winter fill-in pack holds ground pictures only, named as the game\'s winter list names them');
    check(fs.existsSync(path.join(__dirname,'../redbaron/art/pl/LICENSE.md'))&&fs.existsSync(path.join(__dirname,'../redbaron/art/pl/PromisedLandLicenseCC3BY.doc')),'the fill-ins carry their licence and its own document');}}
  done();})();
