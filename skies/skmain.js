/* Rabblings Engine: Rabblings Skies, the page. Our own game: our own level (levels/level.js), missions (levels/mission.js),
   planes (flight/planes.js, published figures) and models (flight/models/), drawn with our own art. It reads no other
   game's files, and runs with nothing but this repository.
   The parts are the shared flight ones: the plane (flight/plane.js), the fight and its AI (fight.js), the controls
   (controls.js), effects (fx.js), ground targets (mission.js), the brief and debrief (missionui.js), a Rabblings
   mission flown on its level (sortie.js), the world drawn from the level (world.js), the Rabblings sky and haze
   (art.js, look.js and render/sky.js), and the scenery on it (scatter.js, flight/models/scenery/) which rounds, bombs and
   crashing planes knock down: wrecks, craters, broken bridges. A mission whose "damage" is "carry" flies over what
   earlier flights left (kept on this device for each level); any other starts from the level as made.
   A level or a mission can be opened from a file (Open file) or given in the address: ?mission=url or ?level=url. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const PAGE=location.href.replace(/[?#].*$/,'').replace(/[^/]*$/,''),MODELS=new URL('../flight/models/',PAGE).href;
const msg=t=>{$('msg').textContent=t||'';},URLQ=new URLSearchParams(location.search);
let mode='menu',level=null,levelUrl='',missions=[],world=null,me=null,mine=null,fight=null,mission=null,view='chase',paused=false,gear=1,flaps=0,lastInput={pitch:0,roll:0,yaw:0,throttle:0};
const planes=[];   /* every plane in the air, with its model: {e, g} */

/* ---------- the renderer, the scene, the light ---------- */
const cv=$('view'),renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true});if('outputEncoding' in renderer&&THREE.sRGBEncoding)renderer.outputEncoding=THREE.sRGBEncoding;
const scene=new THREE.Scene(),SKYC=new THREE.Color(0x9fb6cc);scene.background=SKYC;scene.fog=new THREE.FogExp2(0x9fb6cc,.00002);
const camera=new THREE.PerspectiveCamera(60,1,.4,300000);
scene.add(new THREE.HemisphereLight(0xdde8ff,0x4a5038,.75));const sun=new THREE.DirectionalLight(0xfff2dc,1);sun.position.set(300,600,400);scene.add(sun);
function fit(){renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}addEventListener('resize',fit);fit();
const GFX0=!!window.RabFlyGfx;   /* with the haze that thins with height, the haze at the ground is a little thicker */
const FL=RabFlyLook,QQ=FL.quality('skies');QQ.pixels(renderer);
const ATM=FL.atmosphere({hour:11,clouds:.3,haze:GFX0?.000028:.000017,seed:7,wind:[.003,.0018],sun:1.05,ground:0x4a5038,ambient:.72,name:'skies-beyond'});
const SKY=RabFlyArt.skyLook('skies',{on:()=>true,lights:FL.lights});
/* Quality, the weather, the low clouds and the stick are set in the Rabblings menu (below): there is no Classic look to choose
   between, as this game is only ever ours. The shared sky (flight/art.js) still keeps its Sky and Clouds buttons in #flybar, never shown */
/* the modern look, always ours here: the film grade, sun shadows on High, haze that thins with height */
const GFX=window.RabFlyGfx||null;if(GFX){GFX.use({grade:true,shadows:true});GFX.heightHaze(THREE,{base:450,scale:1400});}
/* the countryside's rules (world/country.yaml): read at the start, the shipped ones until then or if it cannot be */
let countryRules=null;fetch(new URL('../world/country.yaml',PAGE).href).then(r=>r.ok?r.text():null).then(t=>{if(t&&window.RabYaml)countryRules=RabYaml.parse(t);}).catch(()=>{});
/* the season: as chosen on the menu (kept), or by the campaign's date, or from the address (?season=winter) */
const SEASONS=['spring','summer','autumn','winter'];
const seasonPick=(()=>{const KEEP2=window.RabOptions&&RabOptions.store?RabOptions.store('skies'):null;const sel=$('season');let q=null;try{q=URLQ.get('season');}catch(e){}
  let v=SEASONS.includes(q)?q:KEEP2?KEEP2.get('season',''):'';if(!SEASONS.includes(v))v='';if(sel){sel.value=v;sel.onchange=()=>{v=sel.value;if(KEEP2)KEEP2.set('season',v);if(world&&world.country)world.season(seasonFor(lastFlown));};}
  return ()=>v;})();
let lastFlown=null;
const dateFor=m=>m&&m.data&&(m.data.campaign&&m.data.campaign.date||m.data.date)||null;
const seasonFor=m=>seasonPick()||(window.RabCountry?RabCountry.seasonOf(dateFor(m)):'summer');
const C=RabFlyControls.create({stick:$('stick'),throttle:$('thr'),fire:$('firebtn')});
if(window.RabSticks)RabSticks.keys({view:'KeyC',pause:'KeyP',gear:'KeyG',flaps:'KeyF',menu:'Escape',rabmenu:'F10'});   /* the controller's other buttons press these keys (ui/sticks.js, docs/CONTROLLERS.md) */
const UI=RabFlyMissionUI.create({flybar:$('flybar'),prefix:'sk',again:()=>fly(),back:()=>menu()});
const FX=RabFlyFx.create(THREE,scene,{max:2400});

/* ---------- the models ---------- */
const tpl=new Map();
async function template(id){const p=RabFlyPlanes.get(id)||RabFlyPlanes.list[0];if(tpl.has(p.model))return tpl.get(p.model);
  let t,stand=false;try{t=await RabFlyModel.load(THREE,MODELS+p.model+'.glb');}
  catch(e){/* no model of its own yet: the Spitfire, its paint tinted so the sides can be told apart */t=await RabFlyModel.load(THREE,MODELS+'supermarine-spitfire-ix.glb');stand=true;}
  const far=await RabFlyModel.lods(THREE,MODELS+(stand?'supermarine-spitfire-ix':p.model)+'.glb');
  const r={t,stand,lod1:far.lod1,lod2:far.lod2};tpl.set(p.model,r);return r;}
async function modelFor(id,side){const r=await template(id);return RabFlyModel.make(THREE,r.t,{tint:r.stand&&side!=='blue'?0xd8c49a:null,lod1:r.lod1,lod2:r.lod2});}
/* which copy of each plane is drawn, by its size on the screen (render/detail.js): yours always the full model, then the
   hero slots (Low none more, Medium 3, High 7): the one ahead of your guns first, then your own side's, then the biggest */
const DETAIL=RabDetail.page().set({quality:()=>QQ.get()});
function detailMark(){if(!mine||!me)return;const fw=tmp.set(0,0,-1).applyQuaternion(me.quat),fx=fw.x,fy=fw.y,fz=fw.z;let best=null,bc=Math.cos(12*Math.PI/180);
  for(const P of planes){const h=P.g&&P.g.userData.det;if(!h||P.e===mine)continue;h.important=P.e.side===mine.side?1:0;if(P.e.side===mine.side||P.e.dead)continue;
    const d=P.e.p.pos,dx=d.x-me.pos.x,dy=d.y-me.pos.y,dz=d.z-me.pos.z,l=Math.hypot(dx,dy,dz)||1,c=(dx*fx+dy*fy+dz*fz)/l;if(c>bc&&l<2500){bc=c;best=h;}}
  if(best)best.important=2;}

/* ---------- the menu ---------- */
/* the era: the mission's own, or the player's choice where the mission lets him choose (two buttons); the planes offered
   are that era's, and a mission that lets him pick flies whichever he picks */
const PS=RabFlyPlanes;let era='ww2';const picked={};
/* the Great War by the month (skies/skcampaign.js): the Date and Side rows, Generate, balloons, the briefing's maps; a stand-in if it is not loaded */
const CAMP=window.RabSkiesCampaign||{init(){},allowPlane:()=>true,about(){},brief(){},balloon:()=>null,step(){},clear(){}};
for(const e of PS.ERAS){const b=document.createElement('button');b.id='era-'+e.id;b.textContent=e.name;b.title=e.about;b.onclick=()=>{era=e.id;about(true);};$('eras').append(b);}
const eraFor=m=>{const d=m.data,pu=d.units.find(u=>u.id===d.player),t=pu&&pu.type,own=d.era||(m.own&&m.own.era)||(typeof t==='string'&&PS.eraOf(t))||'ww2';return d.chooseEra?era:own;};
function listPlanes(e,keep,m){const s=$('plane');s.innerHTML='';for(const p of PS.ofEra(e).filter(p=>CAMP.allowPlane(p,e)&&(!m||PS.fits(p,m.data)))){   /* a heavy bomber only where the mission has no one to fight */const o=document.createElement('option');o.value=p.id;o.textContent=p.short;o.title=p.name+': '+p.figures.guns;s.append(o);}if(keep&&PS.get(keep)&&PS.get(keep).era===e)s.value=keep;}
function listMissions(){const s=$('mission');s.innerHTML='';missions.forEach((m,i)=>{const o=document.createElement('option');o.value=i;o.textContent=m.data.name;o.title=m.data.about||'';s.append(o);});about();}
function about(keepEra){const m=missions[+$('mission').value];if(!m)return;
  const e=eraFor(m),C=PS.cast(m.data,e,m.free?picked[e]:null),pu=C.units.find(u=>u.id===C.player),p=PS.get(pu&&pu.type);
  $('erarow').hidden=!m.data.chooseEra;$('foorow').hidden=e!=='ww2';for(const x of PS.ERAS)$('era-'+x.id).classList.toggle('on',x.id===e);
  listPlanes(e,p&&p.id,m);$('plane').disabled=!m.free;
  $('about').textContent=(C.about||'')+(p?' You fly the '+p.short+'.':'');CAMP.about(m);}   /* C.about: the mission's words as cast for this plane (a bomber that starts in the air is not told to take off) */
/* foo fighters: Off, On (as the mission has them: now and then) or Often; kept in the game's settings; shown for WW2 only */
const KEEP=RabOptions.store('skies'),FOOS=[['off','Off','No foo fighters, ever.'],['on','On','Now and then, most likely in the evening or under cloud; rare and dim in clear daylight.'],['often','Often','Far more often.']];
let fooPick=(v=>FOOS.some(f=>f[0]===v)?v:'on')(KEEP.get('foo','on'));
const fooLabel=()=>{for(const [k] of FOOS)$('foo-'+k).classList.toggle('on',k===fooPick);};
for(const [k,name,why] of FOOS){const b=document.createElement('button');b.id='foo-'+k;b.textContent=name;b.title='Foo fighters: '+why;b.onclick=()=>{fooPick=k;KEEP.set('foo',k);fooLabel();};$('foos').append(b);}fooLabel();
/* Markings: every plane flies in our own plain paint. The code that can put period national markings on a model as a
   decal (flight/markings.js) is kept in the repository but is NOT loaded by this page, and there is no Markings row on
   the menu: the user's call (26 Dec) is that no such symbols appear anywhere for now, screenshots included. MARKS_OFF
   stays true. Every use below allows for the code not being there, so the page is whole without it; to bring the choice
   back (only when the user says so) load the script, put the row back on the menu and set MARKS_OFF false. */
const MK=window.RabFlyMarkings||null,MARKS_OFF=true;let marks=MARKS_OFF||!MK?'plain':MK.mode(KEEP);
const markAll=()=>{if(MARKS_OFF||!MK)return;for(const P of planes)if(P.g&&P.e)MK.set(THREE,P.g,P.e.p.info,marks==='historical');};
const markLabel=()=>{if(!MK)return;for(const k of MK.MODES){const b=$('mark-'+k);if(b)b.classList.toggle('on',k===marks);}};
if(!MARKS_OFF&&MK&&$('marks')){const HOVER='Historical shows the period national markings.';
  for(const [k,name] of [['plain','Plain'],['historical','Historical']]){const b=document.createElement('button');b.id='mark-'+k;b.textContent=name;b.title=k==='plain'?'Plain: our own paint, with no national markings on the tail. '+HOVER:HOVER;
    b.onclick=()=>{marks=MK.mode(KEEP,k);markLabel();markAll();};$('marks').append(b);}markLabel();}
$('mission').onchange=()=>about();$('plane').onchange=()=>{const m=missions[+$('mission').value];if(m){picked[eraFor(m)]=$('plane').value;about(true);}};
const fetchText=u=>fetch(u).then(r=>{if(!r.ok)throw new Error('Could not fetch '+u+' ('+r.status+').');return r.text();});
async function levelFor(m){const url=new URL(m.data.level,m.base).href;if(level&&levelUrl===url)return level;msg('Reading the level...');level=RabLevel.parse(await fetchText(url));levelUrl=url;
  const bad=RabLevel.validate(level);if(bad.length)throw new Error('The level has problems: '+bad.slice(0,3).join('; '));return level;}
/* a level on its own is flown as a free flight from its first airfield */
function freeFlight(L){const af=(L.places||[]).find(p=>p.runways&&p.runways.length),side=af&&af.side||'blue';
  return RabMission.read({format:RabMission.FORMAT,id:'free',name:'Free flight',about:'Fly where you like over '+(L.name||'this level')+'.',level:'',sides:[{id:side,name:'Our side'}],player:'me',
    era:L.era||'ww2',chooseEra:true,choosePlane:true,units:[{id:'me',side,kind:'plane',type:{ww1:'sopwith-camel',ww2:'spitfire-ix'},bombs:2,start:af?{at:af.id,runway:0}:{x:L.land.size[0]*L.land.cell/2,y:L.land.size[1]*L.land.cell/2,alt:800,air:true}}],brief:['Take off and fly where you like. End finishes the flight.'],
    airStart:{about:'You start in the air over '+(af&&af.name||'the field')+': its runway is too short for a heavy bomber. Fly where you like over '+(L.name||'this level')+'.',brief:['You are in the air over '+(af&&af.name||'the field')+', wheels up: its runway is too short for a heavy bomber. Fly where you like. End finishes the flight.']}});}
async function boot(){const q=new URLSearchParams(location.search);try{
  if(q.get('level')){const u=new URL(q.get('level'),PAGE).href;level=RabLevel.parse(await fetchText(u));levelUrl=u;missions=[{data:freeFlight(level),base:u,own:level,free:true}];}
  const list=q.get('mission')?[new URL(q.get('mission'),PAGE).href]:JSON.parse(await fetchText(PAGE+'missions/index.json')).missions.map(f=>PAGE+'missions/'+f);
  for(const u of list){const d=RabMission.parse(await fetchText(u)),bad=RabMission.validate(d);if(bad.length){console.warn(u,bad);continue;}missions.push({data:d,base:u,free:!!d.choosePlane});}
  listMissions();msg('');}catch(e){console.error(e);msg(e.message);}}
$('file').onchange=async()=>{try{let lv=null,ms=[];for(const f of $('file').files){const t=await f.text(),o=t.trim()[0]==='{'?JSON.parse(t):RabYaml.parse(t);if(!o||typeof o!=='object')throw new Error(f.name+' is neither a Rabblings level nor a mission.');
    if(o.format===RabLevel.FORMAT)lv={L:RabLevel.read(o),name:f.name};else if(o.format===RabMission.FORMAT)ms.push(RabMission.read(o));else throw new Error(f.name+' is neither a Rabblings level nor a mission.');}
  if(lv){const bad=RabLevel.validate(lv.L);if(bad.length)throw new Error(lv.name+': '+bad.slice(0,3).join('; '));}
  if(lv&&!ms.length){level=lv.L;levelUrl='file:'+lv.name;missions.unshift({data:freeFlight(level),base:PAGE,own:level,free:true});}
  for(const d of ms){const own=lv?lv.L:null;missions.unshift({data:d,base:PAGE,own,free:false});}
  listMissions();$('mission').value='0';about();msg(ms.length&&!lv?'A mission opened on its own is flown on the level it names, fetched beside this page; open its level with it if that fails.':'Opened.');}
 catch(e){console.error(e);msg(e.message);}$('file').value='';};

/* ---------- flying ---------- */
/* damage by part, for the player: a short line when something on his plane is hit (a few seconds), and a small panel
   behind the Damage button (X) listing what is hurt, worst first (flight/damage.js report) */
let hitT=0,dmgOpen=false,dmgSeen='';
function hitShow(t){$('hitline').textContent=t;$('hitline').classList.toggle('on',!!t);hitT=t?3:0;}
const SAY=new Set(['hit','gone','control','leak','fire','fireout','engine','radiator','wound','dead','gun','creak','break','flutter','dry','lost']);
function said(ev){const e=ev.filter(x=>SAY.has(x.kind)&&x.text);if(!e.length)return;hitShow(e[e.length-1].text);}
function dmgShow(v){dmgOpen=v===undefined?!dmgOpen:!!v;$('dmgpanel').hidden=!dmgOpen||mode!=='fly';$('dmgb').classList.toggle('on',dmgOpen);dmgSeen='';}
function dmgFill(){if(!dmgOpen||!mine||!mine.dmg)return;const r=mine.dmg.report(),k=JSON.stringify(r);if(k===dmgSeen)return;dmgSeen=k;const P=$('dmgpanel');P.innerHTML='';
  const h=document.createElement('b');h.textContent='Damage';P.append(h);
  if(!r.length){const d=document.createElement('div');d.textContent='Sound';P.append(d);return;}
  for(const x of r.slice(0,12)){const d=document.createElement('div');d.className='r'+(x.gone||x.share>=.5?' bad':'');const a=document.createElement('span'),b=document.createElement('span');a.textContent=x.name;b.textContent=x.note;d.title=x.name+': '+x.note;d.append(a,b);P.append(d);}}
function clearFlight(){CAMP.clear(scene);if(mission){mission.end();mission=null;}if(fight){fight.clear();fight=null;}for(const p of planes){scene.remove(p.g);DETAIL.untrack(p.g);RabFlyModel.dispose(p.g);}planes.length=0;FX.clear();me=null;mine=null;}   /* each plane's copy of its model is done with: its own paints and blur discs are given back */
function menu(){mode='menu';clearFlight();UI.hide();$('menu').hidden=false;$('flybar').hidden=true;$('thr').hidden=true;$('touch').hidden=true;$('sight').hidden=true;$('hud').textContent='';document.body.classList.remove('bare');hitShow('');dmgShow(false);}
/* a plane that remembers what its pilot last asked of it, so its model's surfaces can follow */
function flier(id){const P=RabFlyPlane.plane(RabFlyPlanes.spec(id)||RabFlyPlanes.list[0].spec),step=P.step;P.lastInput={pitch:0,roll:0,yaw:0,throttle:.8};P.step=(dt,inp,g)=>{P.lastInput=inp;step(dt,inp,g);};P.type=id;P.info=RabFlyPlanes.get(id)||{};return P;}
let flying=0,crashedSeen=new WeakSet();
/* what earlier flights knocked down, kept on this device for each level, for missions that carry it on */
function carried(L,d){const k='skies-damage-'+(L.id||'level');try{if(d){localStorage.setItem(k,JSON.stringify(d));return d;}return JSON.parse(localStorage.getItem(k)||'null');}catch(e){return null;}}
/* a plane down on the ground: a crater, and what it came down on flattened */
function crashed(q){if(!world||!mission)return;const p=q.p.pos;world.blast(p,{radius:14,crater:5,all:true});
  for(const e of mission.ground.targets)if(!e.dead&&Math.hypot(e.x-p.x,e.z-p.z)<14+e.r*.5)mission.ground.damage(e,e.hp+1,null,'crash');}
async function fly(){const m=missions[+$('mission').value];if(!m)return;const n=++flying;msg('');
  try{const L=m.own||await levelFor(m);if(n!==flying)return;const E=eraFor(m);
    /* the world is built for the years flown in: grass fields and canvas hangars in 1917-18, concrete and steel later */
    /* and its countryside: the front where it stood that month (WW1), the season's crops and leaves */
    const DT=dateFor(m),FK=E==='ww1'&&window.RabFront&&L.front?JSON.stringify((RabFront.level(L,DT||'1916-07')||{}).by):'';lastFlown=m;
    if(!world||world.level!==L||world.era!==E||world.frontKey!==FK){if(world){scene.remove(world.group);world.dispose();ATM.restore(scene);}msg('Building the world...');await new Promise(r=>setTimeout(r,20));
      world=RabFlyWorld.build(THREE,L,{models:MODELS+'scenery/',quality:()=>QQ.get(),era:E,country:window.RabCountry?{date:DT,season:seasonFor(m),rules:countryRules}:null});world.level=L;world.frontKey=FK;world.renderer=renderer;scene.add(world.group);world.S={land:{group:world.group,size:world.size,atlas:{mean:world.mean}}};
      world.onWreck=w=>FX.explode(new THREE.Vector3(w.x,w.y+2,w.z),true,null,(w.size||0)>14);}
    if(world.country)world.season(seasonFor(m));
    /* the traffic on the countryside's ways (world/routes.js), drawn (flight/traffic.js): lorries, carts, staff cars, columns of
       men, trains, barges; in WW1 the guns behind the lines firing into no man's land */
    if(world.plan&&!world.traffic&&window.RabRoutes&&window.RabFlyTraffic&&URLQ.get('traffic')!=='off'){const N=RabRoutes.network(L,world.plan),S=RabRoutes.traffic(N,{seed:world.plan.seed,front:world.plan.front,frontDepth:world.plan.front?world.plan.frontDepth:null,stations:world.plan.stations,crossings:world.plan.crossings});
      const D=RabFlyTraffic.create(THREE,{traffic:S,groundAt:world.groundAt,heightAt:world.heightAt,quality:()=>QQ.get(),fx:FX,crater:world.crater,models:MODELS+'traffic/',
        night:()=>{const y=sun.position.y/(sun.position.length()||1);return Math.max(0,Math.min(1,(.22-y)/.22))+(SKY.get&&SKY.get()==='evening'?.45:0);},dusty:()=>({summer:1,spring:.5,autumn:.35,winter:0})[world.season()]||0});world.group.add(D.group);world.traffic={N,S,D};
      const d0=world.dispose;world.dispose=()=>{D.dispose();d0();};
      for(const t of world.targets)if(/^bridge:/.test(t.id)){const h0=t.hide,cid=world.plan.crossings.some(c=>c.id===t.id)?t.id:'crossing:'+t.id.slice(7);t.hide=()=>{h0();N.broken(cid);};}}   /* a crossing knocked out: the traffic goes round */
    msg('Loading the scenery...');await world.loaded;if(n!==flying)return;
    /* the damage: as the level was made, or what earlier flights left when the mission carries it on */
    world.repair();if(L.damage)world.applyDamage(L.damage);if(m.data.damage==='carry')world.applyDamage(carried(L));
    /* the planes settled for this flight: the era's, the player's pick, and for "foe" the other side's of the same years */
    const M=PS.cast(m.data,E,m.free?$('plane').value:null);const pu=M.units.find(u=>u.id===M.player);
    /* load every model the mission needs before it starts */
    msg('Loading the planes...');const models={};for(const u of M.units.filter(u=>u.kind==='plane'))for(const t of (u.types||[u.type]))if(!models[t+'|'+u.side])models[t+'|'+u.side]=await modelFor(t,u.side);
    if(n!==flying){for(const k in models)RabFlyModel.dispose(models[k]);return;}
    for(const k in models)if(k!==pu.type+'|'+pu.side){RabFlyModel.dispose(models[k]);delete models[k];}   /* made only to have each template loaded: the planes in the air get copies of their own (spawn) */
    clearFlight();msg('');mode='fly';paused=false;gear=1;flaps=0;view='chase';
    {const I=PS.get(pu.type)||{};$('gearb').hidden=!!I.fixedGear;$('flapb').hidden=!!I.noFlaps;}   /* no button for what the plane has not got */
    $('menu').hidden=true;$('flybar').hidden=false;$('thr').hidden=false;$('touch').hidden=!matchMedia('(pointer:coarse)').matches;$('pauseb').classList.remove('on');
    const groundAt=(x,z)=>world.groundAt(x,z);
    fight=RabFlyFight.create(THREE,scene,{heightAt:world.heightAt,realism:REAL?REAL.load('skies'):null});   /* the player's realism (flight/realism.js), as set on the menu */
    me=flier(pu.type);me.pos=new THREE.Vector3();me.quat=new THREE.Quaternion();const g0=models[pu.type+'|'+pu.side];
    mine=fight.addPlane(me,{side:pu.side,name:me.info.short||'you',model:g0,guns:me.info.guns,hp:me.info.hp,gunner:me.info.gunner||me.info.gunners,radius:me.info.radius,skill:.55,parts:PS.parts(pu.type)});mine.ownStep=true;
    fight.onDamage=(e,ev)=>{if(e===mine)said(ev);};hitShow('');dmgShow(false);
    if(me.info.eye)eye.fromArray(me.info.eye);else eye.set(0,.95,.25);planes.push({e:mine,g:g0});scene.add(g0);g0.userData.det=DETAIL.track(g0,{levels:g0.userData.levels,radius:g0.userData.radius,player:true});
    me.model.gear=Math.max(1,g0.userData.gear);if(g0.userData.tail>4&&g0.userData.tail<20)me.model.ga=g0.userData.tail*Math.PI/180;
    const spawn=(u,i,at)=>{if(u.kind==='balloon')return CAMP.balloon(u,at,{THREE,scene,fight,heightAt:world.heightAt});   /* a kite balloon: skcampaign.js */
      const ty=(u.types||[u.type])[i%(u.types||[u.type]).length],p=flier(ty);p.pos=at.pos.clone();p.quat=at.quat.clone();p.speed=Math.min(at.speed||Math.max(110,p.vstall*2.2),p.vmax*.85);p.throttle=.85;   /* none starts faster than it can fly */
      const T0=tpl.get((RabFlyPlanes.get(ty)||RabFlyPlanes.list[0]).model),g=RabFlyModel.make(THREE,T0.t,{tint:T0.stand&&u.side!=='blue'?0xd8c49a:null,lod1:T0.lod1,lod2:T0.lod2});g.userData.det=DETAIL.track(g,{levels:g.userData.levels,radius:g.userData.radius});
      scene.add(g);const e=fight.addPlane(p,{side:u.side,model:g,ai:true,name:p.info.short||ty,skill:u.skill,guns:p.info.guns,hp:p.info.hp,gunner:p.info.gunner||p.info.gunners,radius:p.info.radius,parts:PS.parts(ty)});planes.push({e,g});return e;};   /* every plane is hit part by part (flight/damage.js) */
    mission=RabFlySortie.start({THREE,scene,fight,me:mine,mission:M,level:L,spawn,heightAt:world.heightAt,ui:UI,targets:world.targets,
      foo:{player:fooPick,test:URLQ.get('foo'),seed:URLQ.get('fooseed')==null?undefined:URLQ.get('fooseed'),sky:()=>SKY.get()},
      onBlast:p=>world.blast(p,{radius:20,crater:6.5}),damage:()=>{const d=world.damage();if(M.damage==='carry')carried(L,d);return d;}});
    /* rounds that miss the mission's targets may still hit a tree, a hedge or a windsock */
    {const gh=mission.ground.hitGround;fight.setGround((a,b,s)=>{if(gh(a,b,s))return true;const h=world.hitScenery(a,b,100);if(!h)return false;
      if(h.destroyed)FX.explode(h.at,false);else if(Math.random()<.4)FX.sparks(h.at,[0,0,0],3,true);return true;});}
    crashedSeen=new WeakSet();
    window.RabSkies.lastMission=mission;
    /* the player's plane carries the world's ground with the buildings on it */
    me.ground=fight.ground(groundAt,world.heightAt);C.throttle=me.onGround?0:.85;lastY=me.pos.y;
    if(M.airStarted&&!me.onGround&&!me.info.fixedGear){gear=0;me.gearShown=0;}   /* a bomber put in the air over a strip too short for it has its wheels up */
    SKY.set(M.weather);world.ready(me.pos.x,me.pos.z);
    camera.position.copy(me.pos).add(new THREE.Vector3(0,4,18).applyQuaternion(me.quat));camera.lookAt(me.pos);
    markAll();
    UI.show(mission,v=>{paused=v;});CAMP.brief($('skbrief'),m.data);}
  catch(e){console.error(e);msg(e.message);menu();}}
$('fly').onclick=fly;$('back').onclick=menu;$('again').onclick=fly;
/* Realism: the player's own difficulty, on the menu beside Fly (flight/realism.js); the view's blackouts, glare and readout */
const REAL=window.RabFlyRealism||null,RVIEW=REAL?REAL.overlay(document,{after:renderer.domElement}):null;if(REAL)REAL.button($('fly').parentNode,{game:'skies'});
const toggleView=()=>{view=view==='chase'?'cockpit':'chase';},pause=()=>{paused=!paused;$('pauseb').classList.toggle('on',paused);},hide=()=>document.body.classList.toggle('bare');
const toggleGear=()=>{if(!me||me.info.fixedGear||(me.onGround&&gear>.5))return;gear=gear>.5?0:1;},toggleFlaps=()=>{if(me&&me.info.noFlaps)return;flaps=flaps>.5?0:1;};
$('dmgb').onclick=()=>dmgShow();$('dmgpanel').onclick=()=>dmgShow(false);$('viewb').onclick=toggleView;$('pauseb').onclick=pause;$('hideb').onclick=hide;$('unhide').onclick=hide;$('gearb').onclick=toggleGear;$('flapb').onclick=toggleFlaps;
/* the Rabblings menu (ui/menu.js): the corner badge, F10, and the Rabblings button on the menu. This game is only ever ours, so it
   has no Classic / Rabblings slider; its settings are here, and its own menu (Escape) is the menu screen */
const QN={low:'Low',medium:'Medium',high:'High'};
const RMENU=window.RabMenu?RabMenu.create({game:'skies',title:'Theatres of War: Air',fade:true,
  realism:REAL&&REAL.menu?REAL.menu({game:'skies',apply:s=>{if(fight)fight.realism=s;}}):null,   /* the player's difficulty, its own tab (flight/realism.js) */
  pause(){RMENU.was=paused;paused=true;RabClock.pause();},resume(){RabClock.resume();paused=!!RMENU.was;$('pauseb').classList.toggle('on',paused);},
  settings:[{id:'weather',tab:'how',label:'Weather',type:'choice',options:[['clear','Clear'],['overcast','Overcast'],['evening','Evening']],get:()=>SKY.get(),set:v=>SKY.set(v),def:'clear',note:'The weather in the sky.'},
    {id:'cumulus',tab:'how',label:'Low clouds',type:'toggle',get:()=>SKY.cumulus(),set:v=>SKY.cumulus(!!v),def:true,note:'Heaped clouds below the cloud deck, which you can fly through. Off is quicker on slow phones.'},
    {id:'season',tab:'how',label:'Season',type:'choice',options:[['','By date'],['spring','Spring'],['summer','Summer'],['autumn','Autumn'],['winter','Winter']],get:()=>$('season').value,set:v=>{$('season').value=v;$('season').onchange();},def:'',
     note:'The time of year over the Vale: the crops, the leaves, snow in winter. By date: the campaign\'s month (summer for a free flight).'},
    {id:'foo',tab:'how',label:'Foo fighters',type:'choice',options:FOOS.map(f=>[f[0],f[1]]),get:()=>fooPick,set:v=>{fooPick=v;KEEP.set('foo',v);fooLabel();},def:'on',note:'The glowing balls of light that aircrews reported at night in 1944-45. Harmless. WW2 flights only.'},
    {id:'stick',tab:'controls',label:'Stick',type:'action',button:'Set up',act:()=>{if(window.RabSticks)RabSticks.open();},note:'Set up a joystick, a stick and throttle, or a gamepad.'},
    {id:'quality',tab:'sound',label:'Quality',type:'choice',options:[['low','Low'],['medium','Medium'],['high','High']],get:()=>QQ.get(),set:v=>{QQ.set(v);QQ.pixels(renderer);},def:'high',
     note:'High: the sharpest picture, the most trees and hedges, sun shadows. Medium: between. Low: quicker on phones and older computers.'}],
  ownMenu(){if(mode!=='menu')menu();},leave(){location.href='../theatres/index.html';}}):null;
if(RMENU&&$('rabb')){RabMenu.mark($('rabb'),28);$('rabb').onclick=()=>RMENU.open();}
addEventListener('keydown',e=>{if(mode==='menu'){if(e.code==='Enter'&&!/SELECT|INPUT|BUTTON|A/.test(document.activeElement&&document.activeElement.tagName||''))$('fly').click();return;}   /* Enter is the Fly button: nothing when it is disabled (and a button or link that has the focus takes its own Enter) */
  if(e.code==='Space'||/^Arrow/.test(e.code)){e.preventDefault();if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();}
  if(e.repeat)return;if(e.code==='KeyC')toggleView();if(e.code==='KeyP')pause();if(e.code==='KeyH')hide();if(e.code==='KeyG')toggleGear();if(e.code==='KeyF')toggleFlaps();if(e.code==='KeyX')dmgShow();if(e.code==='KeyR')fly();if(e.code==='Escape')menu();});

/* the wheels and flaps change the drag, and the flaps the stall: the plane's own fitted numbers, eased */
const base=new WeakMap();
function trim(p,dt){const M=p.model;let b=base.get(p);if(!b){b={k0:M.k0,vs:M.vs};base.set(p,b);}const G=p.info&&p.info.fixedGear?0:p.gearShown==null?1:p.gearShown;   /* wheels that stay down are in the plane's own figures already */
  M.k0=b.k0*(1+.12*G+.45*(p.flapsShown||0));M.vs=b.vs*(1-.1*(p.flapsShown||0));p.vstall=M.vs;}
let lastY=0,climb=0,camHold=false;const tmp=new THREE.Vector3(),tq=new THREE.Quaternion(),eye=new THREE.Vector3(0,.95,.25);
function flyStep(dt){if(!me)return;
  me.gearShown=(me.gearShown==null?1:me.gearShown)+(gear-(me.gearShown==null?1:me.gearShown))*Math.min(1,dt/3);me.flapsShown=(me.flapsShown||0)+(flaps-(me.flapsShown||0))*Math.min(1,dt/2);trim(me,dt);
  if(!paused&&!UI.briefing&&!me.crashed&&!mine.dead){const n=Math.ceil(dt/(1/120));for(let i=0;i<n;i++){const inp=C.input(dt/n);lastInput=inp;const was=me.onGround;
      if(!$('touch').hidden&&inp.yaw===0&&!was)inp.yaw=-inp.roll*.5;   /* on a touch screen there is no rudder: the feet follow the stick, so a plane banked by its rudder (the Camel, the Dr.I) still rolls */
      /* under the wheels: concrete or grass; and with the throttle shut the wheel brakes are on, for a plane that has them (a 1917 one stops on its skid) */
      if(was){me.surface=world.surfaceAt(me.pos.x,me.pos.z);inp.brake=!me.info.fixedGear&&inp.throttle<.05?1:0;}
      me.step(dt/n,inp,me.ground);
      if(!was&&me.onGround&&me.gearShown<.6&&me.speed>4){me.crashed=true;mine.belly=true;}   /* down without wheels */
      fight.step(dt/n,C.firing(),inp);}if(mission)mission.step(dt);if(window.RabSticks)RabSticks.feel({firing:C.firing(),hp:fight.planes[0]&&fight.planes[0].hp});   /* Rumble, if the player turned it on (ui/sticks.js) */}
  else if(!paused&&!UI.briefing&&fight){fight.step(dt,false,lastInput);if(mission)mission.step(dt);}   /* the others fly on after you are down */
  if(fight)for(const q of fight.planes)if(q.p.crashed&&!crashedSeen.has(q)){crashedSeen.add(q);crashed(q);}
  for(const P of planes){const e=P.e,p=e.p,g=P.g;if(!g)continue;g.position.copy(p.pos);g.quaternion.copy(p.quat);const inp=e===mine?lastInput:p.lastInput||{};
    let gun=null;if(e.rear&&e.mind.track&&!e.dead){tmp.copy(e.mind.track).applyQuaternion(tq.copy(p.quat).invert());gun=[tmp.x,tmp.y,tmp.z];}   /* the gunner's aim, in the plane's own frame */
    let turrets=null;if(e.turrets&&!e.dead){turrets={};for(const T of e.turrets)if(T.track){tmp.copy(T.track).applyQuaternion(tq.copy(p.quat).invert());turrets[T.name]=[tmp.x,tmp.y,tmp.z];}}   /* a bomber's turrets, each to its own gunner's aim */
    RabFlyModel.pose(g,{roll:inp.roll,pitch:inp.pitch,yaw:inp.yaw,throttle:e===mine?me.power:p.power,gear:e===mine?gear:0,flaps:e===mine?flaps:0,dt:paused?0:dt,running:!e.dead&&!p.crashed,gun,turrets,dmg:e.dmg||null});}
  CAMP.step(paused?0:dt);
  /* from the seat a turning propeller is only its blur, as the eye sees it */
  const pp=mine.model&&mine.model.userData.parts.prop;if(pp)pp.node.visible=!(view==='cockpit'&&me.power>.25&&!me.crashed);
  if(camHold){}   /* a test (or a film) holds the camera where it put it */
  else if(view==='cockpit'){camera.position.copy(eye).applyQuaternion(me.quat).add(me.pos);camera.quaternion.copy(me.quat);}
  else{tmp.set(0,3.4,16).applyQuaternion(me.quat).add(me.pos);if(camera.position.distanceTo(tmp)>400)camera.position.copy(tmp);else camera.position.lerp(tmp,1-Math.pow(.015,dt));   /* a jump (a start, Again) is not chased across the map */const gh=world.groundAt(camera.position.x,camera.position.z)+1.5;if(camera.position.y<gh)camera.position.y=gh;camera.lookAt(me.pos);}
  $('sight').hidden=view!=='cockpit';
  if(dt>0&&!paused){climb+=((me.pos.y-lastY)/dt*196.85-climb)*Math.min(1,dt*3);lastY=me.pos.y;}
  const f=tmp.set(0,0,-1).applyQuaternion(me.quat),hd=(Math.atan2(f.x,-f.z)*180/Math.PI+360)%360,alt=me.pos.y-world.heightAt(me.pos.x,me.pos.z);
  $('gearb').classList.toggle('on',gear>.5);$('flapb').classList.toggle('on',flaps>.5);
  $('hud').textContent=mine.name+'   Speed '+Math.round(me.speed/RabFlyPlane.MPH)+' mph   Height '+Math.round(me.pos.y*3.28084)+' ft ('+Math.round(Math.max(0,alt-me.model.gear)*3.28084)+' above the ground)'+
    '\nThrottle '+Math.round(me.throttle*100)+'%   Heading '+Math.round(hd)+'°   Climb '+Math.round(climb)+' ft/min'+(me.info.fixedGear?'':'   Gear '+(gear>.5?'down':'up'))+(me.info.noFlaps?'':'   Flaps '+(flaps>.5?'down':'up'))+(mine.ammo&&fight.realism&&fight.realism.ammo==='limited'?'   Rounds '+mine.ammo.left():'')+(mine.jammed?'   JAMMED':'')+(mine.fuel<1&&!(mine.dmg&&mine.dmg.fuel<1)?'   Fuel '+Math.round(mine.fuel*100)+'%':'')+(me.stalled&&!me.onGround?'   STALL':'')+(paused?'   Paused':'')+
    (me.crashed?(mine.belly?'\nDown on your belly: the wheels were up.':'\nCrashed.')+' Again to fly again.':'')+'\nDamage '+Math.round((mine.hp0-mine.hp)/mine.hp0*100)+'%'+(mine.dmg&&mine.dmg.fuel<1?'   Fuel '+Math.round(mine.dmg.fuel*100)+'%'+(mine.dmg.leak?' (leaking)':''):'')+(mine.dmg&&mine.dmg.fire?'   FIRE':'')+'   Kills '+fight.kills+(mission?'\n'+mission.line():'');
  $('again').hidden=!(me.crashed||mine.dead||(mission&&mission.over));
  if(hitT>0&&!paused){hitT-=dt;if(hitT<=0)hitShow('');}dmgFill();}

/* ---------- each frame ---------- */
let last=0,running=true;const sunDir=new THREE.Vector3();
function look(dt){if(!world)return;const S=world.S;ATM.keepFog(scene);ATM.ensure(S,THREE,S.land);if(S.far&&!S.placed){S.placed=true;S.far.position.y=69;S.far.material.color.setRGB(.2,.24,.12);}ATM.show(S,true);
  const L=ATM.light(S,THREE,scene,dt),K=SKY.apply(S,THREE,scene,camera,dt);
  world.tint(new THREE.Color(L.ambientColour).lerp(new THREE.Color(1,1,1),.6).multiplyScalar(K?.8+.25*Math.min(1,K.power):1));
  /* our ground pictures are left out on Low, for phones */
  const art=RabFlyArt.textures(THREE);world.uniforms.uArtOn.value=art.ready&&QQ.get()!=='low'?1:0;
  DETAIL.begin(camera,renderer);detailMark();DETAIL.update();
  world.sun(sun.position.clone().normalize());world.update(camera,paused?0:dt,120000,renderer);
  if(world.traffic){const tr=world.traffic;tr.S.step(paused?0:dt,{x:camera.position.x,y:-camera.position.z});tr.D.update(camera,paused?0:dt);}}
/* the frame drawn with the grade, and the sun's shadows near the camera on High (only the scenery's near copies cast them) */
const NEAR={traverse:f=>{if(world)for(const m of world.scatter.group.children)if(/-near$/.test(m.name))f(m);if(world&&world.country)for(const m of world.country.group.children)if(m.isMesh)f(m);}};
function draw(){const L=world&&world.land;let dusk=0;{const y=sun.position.y/(sun.position.length()||1);dusk=Math.max(0,Math.min(1,(.35-y)/.3));}
  if(GFX&&mode==='fly')GFX.before(renderer,scene,camera,L,{low:QQ.get()!=='high',dusk,planes:planes.map(p=>p.g).filter(Boolean),objects:world?NEAR:null});
  renderer.render(scene,camera);DETAIL.end(renderer);if(GFX&&mode==='fly')GFX.after(scene);}
function frame(now){if(running)requestAnimationFrame(frame);const dt=Math.min(.05,(now-last)/1000||0);last=now;
  if(RVIEW)RVIEW.update(mode==='fly'?{fight,camera,sun:sunDir.copy(sun.position).normalize()}:{});
  if(mode==='fly'){flyStep(dt);look(dt);FX.update(paused?0:dt,camera,{fight,heightAt:world.heightAt,rich:true,paused});
    for(const P of planes)if(P.g&&P.g.visible)FX.shadow(P.g,P.g,P.g.userData.radius*.8,world.heightAt,[sun.position.x/1000,sun.position.y/1000,sun.position.z/1000]);FX.endShadows();}
  if(mode==='fly')draw();}
requestAnimationFrame(frame);
/* for the page's tests: step the game by hand with the clock stopped */
window.RabSkies={fly,menu,controls:C,renderer,scene,camera,get world(){return world;},get me(){return me;},get mine(){return mine;},get fight(){return fight;},get mission(){return mission;},get foo(){return mission&&mission.foo;},get fooPick(){return fooPick;},get markings(){return marks;},set markings(v){if(MARKS_OFF||!MK)return;marks=MK.mode(KEEP,v);markLabel();markAll();},planes,get missions(){return missions;},get era(){return era;},set era(v){era=v;about(true);},
  set paused(v){paused=!!v;},get paused(){return paused;},set view(v){view=v;},get view(){return view;},get ui(){return UI;},set gear(v){gear=v;},set flaps(v){flaps=v;},
  set camHold(v){camHold=!!v;},draw(){look(0);draw();},stop(){running=false;},step(dt,n,drawIt){for(let i=0;i<(n||1);i++){flyStep(dt);look(dt);FX.update(dt,camera,{fight,heightAt:world.heightAt,rich:true,paused});FX.endShadows();}if(drawIt!==false){draw();if(RVIEW)RVIEW.update(mode==='fly'?{fight,camera,sun:sunDir.copy(sun.position).normalize()}:{});}},get realismView(){return RVIEW;},
  state:()=>({mode,pos:me?me.pos.toArray():null,speed:me?me.speed:0,onGround:me?me.onGround:null,crashed:me?me.crashed:null,planes:planes.length,over:mission?mission.over:null,result:mission&&mission.result?mission.result.short:null})};
CAMP.init(window.RabSkies,{listMissions,about,PAGE,$,say:msg});
boot();
})();
