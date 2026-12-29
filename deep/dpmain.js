/* Rabblings Deep: the page. The menu, the boat's controls, the views (bridge, periscope, UZO, outside, chart), the sea,
   sky, ships and effects drawn from the world (deep/sim.js), the pause and the debrief. Our own code.
   Shared parts: the sea (sea/ocean.js), the sky, clouds and light (render/sky.js, flight/art.js skyLook, flight/look.js
   Quality), fire and smoke (flight/fx.js), the settings store (ui/options.js). */
(function(){
'use strict';
const $=id=>document.getElementById(id),TAU=Math.PI*2,KN=RabDeepBoat.KN,clamp=(v,a,b)=>v<a?a:v>b?b:v;
const Q=new URLSearchParams(location.search),KEEP=RabOptions.store('deep'),QUAL=RabFlyLook.quality('deep'),SND=RabDeepSound;
const deg=a=>String(Math.round(((a*180/Math.PI)%360+360)%360)%360).padStart(3,'0')+'°';
/* ---------------------------------------------------------------- the renderer, scene and lights */
const cv=$('view'),renderer=new THREE.WebGLRenderer({canvas:cv,antialias:Q.get('aa')==='1',powerPreference:'high-performance'});
if('outputEncoding' in renderer&&THREE.sRGBEncoding)renderer.outputEncoding=THREE.sRGBEncoding;
renderer.setPixelRatio(1);QUAL.pixels(renderer);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(55,1,.3,60000);
const sun=new THREE.DirectionalLight(0xffffff,1),hemi=new THREE.HemisphereLight(0xbfd4e6,0x0a1a22,.6);scene.add(sun,hemi);
const haze=new THREE.FogExp2(0xa8b8c4,.00006);scene.fog=haze;
const skyGroup=new THREE.Group();scene.add(skyGroup);
const S={land:{group:skyGroup}};S.sky=RabSky.create({scene:skyGroup,THREE},{hour:10,clouds:.3,seed:7});
const SL=RabFlyArt.skyLook('deep',{on:()=>true,lights:()=>({sun,hemi}),quality:()=>QUAL.get()});
let sea=RabOcean.create(THREE,scene,{quality:QUAL.get()});
const fx=RabFlyFx.create(THREE,scene,{max:QUAL.get()==='low'?900:2000,order:8});   /* smoke and fire after the clouds, which are further off */
const chart=RabDeepChart.create($('chart'));
function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();glassSize();panelH();}
addEventListener('resize',resize);
/* ---------------------------------------------------------------- hover popups (and a long press on a touch screen) */
const pop=$('pop');let popT=0;
function tipFor(el){while(el&&el!==document.body){if(el.dataset&&el.dataset.tip)return el;el=el.parentElement;}return null;}
document.addEventListener('pointerover',e=>{if(e.pointerType!=='mouse')return;const el=tipFor(e.target);if(!el){pop.style.display='none';return;}showTip(el);});
document.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')return;const el=tipFor(e.target);clearTimeout(popT);pop.style.display='none';if(el)popT=setTimeout(()=>showTip(el),550);});
document.addEventListener('pointerup',()=>{clearTimeout(popT);setTimeout(()=>{if(pop.dataset.touch)pop.style.display='none';},1600);});
function showTip(el){pop.textContent=el.dataset.tip;pop.style.display='block';const r=el.getBoundingClientRect(),pw=pop.offsetWidth,ph=pop.offsetHeight;
  let x=r.left+r.width/2-pw/2,y=r.top-ph-8;if(y<4)y=r.bottom+8;x=clamp(x,4,innerWidth-pw-4);pop.style.left=x+'px';pop.style.top=y+'px';pop.dataset.touch='1';}
/* ---------------------------------------------------------------- the menu */
const OPT={time:KEEP.get('time','day'),sea:KEEP.get('sea','moderate'),target:KEEP.get('target','freighter'),escort:KEEP.get('escort','none'),qual:QUAL.get(),voice:KEEP.get('voice','off')};
/* a setting comes from what was kept on this device or from the address (?target=...): only the values the menu itself
   offers are taken, anything else falls back to the first choice (an unknown target had no model: a null error) */
const CHOICES={time:['day','dusk','night'],sea:['moderate','calm','rough'],target:['freighter','tanker'],escort:['none','corvette']};
for(const k of ['time','sea','target','escort']){if(Q.get(k))OPT[k]=Q.get(k);if(!CHOICES[k].includes(OPT[k]))OPT[k]=CHOICES[k][0];}
function optRow(id,k){const box=$(id);const mark=()=>{for(const b of box.querySelectorAll('button'))b.classList.toggle('on',b.dataset.v===OPT[k]);};
  for(const b of box.querySelectorAll('button'))b.onclick=()=>{OPT[k]=b.dataset.v;if(k==='qual'){QUAL.set(OPT.qual);remakeSea();}else KEEP.set(k,OPT[k]);mark();if(k==='sea'||k==='time')menuWorld();if(k==='voice')voiceShow();};mark();}
optRow('optTime','time');optRow('optSea','sea');optRow('optTarget','target');optRow('optEscort','escort');
function remakeSea(){const W0=sea.W;sea.dispose();sea=RabOcean.create(THREE,scene,{quality:QUAL.get()});sea.waves(W0);QUAL.pixels(renderer);}
const HOURS={day:10,dusk:17.6,night:23.2},SEAS={calm:.06,moderate:.4,rough:.85};
$('goPatrol').onclick=()=>start('patrol');$('goFree').onclick=()=>start('free');
/* ---------------------------------------------------------------- the game's state on the page */
let W=null,playing=false,paused=false,tc=1,view='outside',over=0,overShown=false,last=performance.now(),shakeAmp=0,fireAcc=0,selTube=1,setDepth=60;
const look={yaw:0,pitch:-.03},scope={brg:0,zoom:1.5},ext={yaw:2.4,pitch:.16,dist:150};
const models=new Map(),torpMeshes=[],chargeMeshes=[];let boatG=null;
const KNOWN={};   /* per ship: where its last wake mark was laid */
function clearModels(){for(const g of models.values()){scene.remove(g);DT.untrack(g);}models.clear();if(boatG){scene.remove(boatG);DT.untrack(boatG);boatG=null;}for(const m of torpMeshes)m.visible=false;for(const m of chargeMeshes)m.visible=false;for(const k in KNOWN)delete KNOWN[k];fx.clear();}
function build(){clearModels();boatG=RabDeepModels.uboat(THREE);scene.add(boatG);for(const s of W.ships){const g=RabDeepModels.ship(THREE,s.type);g.rotation.order='YXZ';scene.add(g);models.set(s.id,g);}boatG.rotation.order='YXZ';
  for(const g of [boatG,...models.values()])dress(g,false);}
/* ---------------------------------------------------------------- the ships from tools/rabblings_ship.py (deep/models/*.glb): the full model, its _lod1 and
   _lod2 (if there is one), chosen by how big she looks on the screen (render/detail.js: through the periscope at x6 the full
   model much further off), the damaged copy once she is hit. The boat is the player's, always the full model; the target and
   an escort hunting the boat are the hero slots' first claim. Until they are in, or if they cannot be fetched, the models
   made in code (dpmodels.js) stay. */
const GLB={freighter:'ship-freighter',tanker:'ship-tanker',corvette:'ship-corvette-flower',destroyer:'ship-destroyer',trawler:'ship-trawler-armed',uboat:'uboat-type-viic'};
const GL={};
/* a model's collision boxes and the decks people walk on (docs/MODEL-QUALITY.md) are never drawn; the files' own version,
   so a rebuilt model is fetched afresh. The pictures (base colour, normal, ORM) are the files' own, kept as GLTFLoader makes them */
/* the eyes: a model's eye_bridge, eye_uzo and eye_periscope empties (docs/MODEL-QUALITY.md) place the views on the bridge, at the
   UZO and the periscope's head (its place along the boat; its height is the periscope's own); without them, the old figures */
const HIDDEN=/^(collision|walk)$/,MODELS_V='20261229e';
function loadGlb(type,lods){if(GL[type]||!GLB[type]||!THREE.GLTFLoader||Q.get('glb')==='0')return;const G=GL[type]={};const L=new THREE.GLTFLoader();
  let left=3;const done=()=>{if(--left===0&&G.full&&G.lod1)for(const m of [boatG,...models.values()])if(m)dress(m,!!m.userData.hurt);};
  if(!lods.has(GLB[type],'lod2')){RabDetail.note('Rabblings Deep: ships without a _lod2 (one or more): the _lod1 stands in');left--;}
  for(const k of ['full','lod1','lod2'])if(k!=='lod2'||lods.has(GLB[type],'lod2'))L.load('models/'+GLB[type]+(k==='full'?'':'_'+k)+'.glb?v='+MODELS_V,g=>{G[k]=g.scene;g.scene.traverse(o=>{if(o.isMesh){o.material.side=THREE.FrontSide;}if(HIDDEN.test(o.name))o.visible=false;if(k==='full'&&/^eye_/.test(o.name)){o.updateWorldMatrix(true,false);(G.eyes||(G.eyes={}))[o.name]=new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);}});done();},undefined,()=>{
    if(k==='lod2'){RabDetail.note('Rabblings Deep: '+GLB[type]+'_lod2.glb could not be loaded; the _lod1 stands in');done();return;}
    G.failed=true;console.warn('Rabblings Deep: '+GLB[type]+' could not be loaded; the model made in code stays');});}
/* the damaged copy is fetched the first time a ship of the kind is hit; it shares the full model's own normal, ORM and deck
   pictures (the same in both files), so they are held once */
function loadDamaged(type){const G=GL[type];if(!G||G.dmg||!G.full)return;G.dmg=1;
  new THREE.GLTFLoader().load('models/'+GLB[type]+'_damaged.glb?v='+MODELS_V,g=>{const by={};G.full.traverse(o=>{if(o.isMesh)by[o.material.name]=o.material;});
    g.scene.traverse(o=>{if(!o.isMesh)return;if(HIDDEN.test(o.name))o.visible=false;const m=o.material,f=by[m.name];m.side=THREE.FrontSide;
      if(f){o.material=f;return;}const f2=by[m.name.replace(/_damaged$/,'')];if(!f2)return;
      for(const k of ['normalMap','aoMap','roughnessMap','metalnessMap'])if(f2[k]&&m[k]&&m[k]!==f2[k]){m[k].dispose();m[k]=f2[k];}m.needsUpdate=true;});
    G.damaged=g.scene;for(const m of [boatG,...models.values()])if(m&&m.userData.hurt&&(m===boatG?'uboat':m.name)===type)dress(m,true);},undefined,()=>{});}
RabDetail.lods('models/').then(lods=>{for(const t in GLB)loadGlb(t,lods);});
const DT=RabDetail.page().set({quality:()=>QUAL.get()});
function dress(g,damaged){const type=g===boatG?'uboat':g.name,G=GL[type];if(damaged)g.userData.hurt=true;if(!G||G.failed||!G.full||!G.lod1)return;if(g.userData.glb===(damaged?'d':'f'))return;
  if(damaged&&!G.damaged){loadDamaged(type);return;}
  if(g.userData.lod){g.remove(g.userData.lod);DT.untrack(g);}
  /* the copies under one group, one shown at a time (render/detail.js); the damaged copy at every size */
  const lod=new THREE.Group(),levels=damaged?[G.damaged.clone()]:[G.full.clone(),G.lod1.clone(),G.lod2?G.lod2.clone():null];lod.name='detail';
  for(const L of levels)if(L){L.visible=false;lod.add(L);}g.add(lod);
  for(const c of g.children)if(c!==lod)c.visible=false;g.userData.lod=lod;g.userData.glb=damaged?'d':'f';
  const box=new THREE.Box3().setFromObject(levels[0]),sz=box.getSize(new THREE.Vector3());
  g.userData.det=DT.track(g,{levels,radius:Math.max(sz.x,sz.y,sz.z)/2,player:g===boatG});
  /* the moving parts, by name, each turning about its own X */
  const P=g.userData.parts={};for(const L of levels.filter(Boolean))L.traverse(o=>{if(/^(prop(_[lr])?|rudder2?|radar|rangefinder|planes_bow|planes_stern|gun_\d)$/.test(o.name)){(P[o.name]||(P[o.name]=[])).push({o,q:o.quaternion.clone()});}});}
const AX=new THREE.Vector3(1,0,0),qa=new THREE.Quaternion();
function turn(g,name,a){const P=g.userData.parts&&g.userData.parts[name];if(!P)return;for(const p of P){qa.setFromAxisAngle(AX,a);p.o.quaternion.copy(p.q).multiply(qa);}}
function animate(g,speed,rudder,t,planes){if(!g.userData.parts)return;const spin=t*speed*1.6;for(const n of ['prop','prop_l','prop_r'])turn(g,n,n==='prop_l'?-spin:spin);turn(g,'rudder',-rudder*.6);turn(g,'rudder2',-rudder*.6);turn(g,'radar',t*1.2);
  if(planes!==undefined){turn(g,'planes_bow',planes*.4);turn(g,'planes_stern',-planes*.4);}}
function menuWorld(){W=RabDeepSim.create({mode:'free',seed:3,hour:HOURS[OPT.time],sea:SEAS[OPT.sea],range:900,bearing:-.9,tcourse:.4,tkn:7});W.boat.order('telegraph','1/3');sea.waves(W.W);build();view='outside';ext.yaw=2.3;ext.pitch=.12;ext.dist=130;}
function start(mode){const seed=(Date.now()%100000)+1;
  W=RabDeepSim.create({mode,seed:Q.get('seed')?+Q.get('seed'):seed,hour:HOURS[OPT.time]||10,sea:SEAS[OPT.sea]===undefined?.4:SEAS[OPT.sea],target:OPT.target,escort:OPT.escort==='none'?null:OPT.escort});
  sea.waves(W.W);build();playing=true;paused=false;tc=1;over=0;overShown=false;view='bridge';setTimeout(voiceShow,0);look.yaw=0;look.pitch=-.03;scope.brg=0;scope.zoom=1.5;selTube=1;
  $('menu').hidden=true;$('pause').hidden=true;$('debrief').hidden=true;$('hud').hidden=false;
  $('log').innerHTML='';for(const l of W.log)say(l);setView('bridge');refreshHud(true);SND.play('click');}
window.deepGame={get world(){return W;},get paused(){return paused;},start,setView:v=>setView(v),get view(){return view;},scope,look,ext,set tc(v){tc=v;},get tc(){return tc;},pause:p=>setPause(p),frame:(n,dt)=>{for(let i=0;i<(n||1);i++)frame(dt||1/30,true);},stats:()=>Object.assign({fps:FPS.fps,ms:FPS.ms},sea.stats(),fx.stats()),lock:()=>lockAim(),fire:n=>fireTube(n),shake:a=>{shakeAmp=a;},
  /* the time a frame takes with the drawing finished (a pixel read back waits for it) */
  bench(n){const gl=renderer.getContext(),px=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);const t0=performance.now();for(let i=0;i<(n||10);i++)frame(1/30,true);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return (performance.now()-t0)/(n||10);},
  hide(name,on){scene.traverse(o=>{if(o.name===name)o.visible=!on;});},get renderer(){return renderer;},get scene(){return scene;},get sea(){return sea;},sky:SL,info:()=>renderer.info.render};
/* ---------------------------------------------------------------- the controls */
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>setView(b.dataset.view);
for(const b of document.querySelectorAll('[data-tc]'))b.onclick=()=>{tc=+b.dataset.tc;refreshHud(true);};
for(const b of document.querySelectorAll('[data-tele]'))b.onclick=()=>{if(W){W.boat.order('telegraph',b.dataset.tele);refreshHud(true);SND.play('click');}};
for(const b of document.querySelectorAll('[data-rud]'))b.onclick=()=>{if(W){W.boat.order('rudder',+b.dataset.rud);refreshHud(true);}};
for(const b of document.querySelectorAll('[data-depth]'))b.onclick=()=>depthOrder(b.dataset.depth);
$('dset').onclick=()=>depthOrder(setDepth);$('dminus').onclick=()=>{setDepth=Math.max(20,setDepth-(setDepth>100?20:10));refreshHud(true);};$('dplus').onclick=()=>{setDepth=Math.min(260,setDepth+(setDepth>=100?20:10));refreshHud(true);};
$('pauseb').onclick=()=>setPause(true);$('resume').onclick=()=>setPause(false);$('endb').onclick=()=>{if(W){W.end('Patrol ended by the captain');setPause(false);}};
$('tomenu').onclick=e=>{e.preventDefault();toMenu();};$('dmenu').onclick=()=>toMenu();$('again').onclick=()=>start(W?W.mode:'patrol');
$('sup').onclick=()=>{if(W){W.boat.order('scope',!W.boat.orders.scope);SND.play('scope');if(!W.boat.scope.can&&W.boat.orders.scope)say('Too deep for the periscope');refreshHud(true);}};
$('szoom').onclick=()=>{scope.zoom=scope.zoom>3?1.5:6;refreshHud(true);};$('sahead').onclick=()=>{scope.brg=0;};
const held={l:0,r:0};const hold=(id,k)=>{const b=$(id);b.addEventListener('pointerdown',e=>{held[k]=1;e.preventDefault();});for(const ev of ['pointerup','pointercancel','pointerleave'])b.addEventListener(ev,()=>{held[k]=0;});};hold('sleft','l');hold('sright','r');
$('lockb').onclick=()=>lockAim();$('fireb').onclick=()=>fireTube(selTube);
$('typeb').onclick=()=>{if(W){W.set.type=W.set.type==='G7e'?'G7a':'G7e';refreshHud(true);}};
$('spdb').onclick=()=>{if(W){W.set.speed=(W.set.speed+1)%3;refreshHud(true);}};
$('rminus').onclick=()=>{if(W){W.set.depth=Math.max(1,W.set.depth-1);refreshHud(true);}};$('rplus').onclick=()=>{if(W){W.set.depth=Math.min(12,W.set.depth+1);refreshHud(true);}};$('rset').onclick=()=>{};
$('tabhelm').onclick=()=>tab('helm');$('tabatk').onclick=()=>tab('attack');
/* the tabbed layout (a phone, upright or on its side): one panel at a time; tapping the tab that is on folds the panel away, for a clear view */
let tabOn='';
function tab(w){if(w===tabOn&&matchMedia(TABBED).matches)w='';tabOn=w;$('helm').classList.toggle('off',w!=='helm');$('attack').classList.toggle('off',w!=='attack');$('tabhelm').classList.toggle('on',w==='helm');$('tabatk').classList.toggle('on',w==='attack');panelH();}
const TABBED='(max-width:760px),(max-height:520px)';   /* the same words as the style sheet's */
tab('helm');
function panelH(){const a=$('helm').classList.contains('off')?$('attack'):$('helm'),none=$('helm').classList.contains('off')&&$('attack').classList.contains('off');document.documentElement.style.setProperty('--panelH',(none?0:a.offsetHeight||150)+'px');}
function depthOrder(d){if(!W)return;W.boat.order('depth',d);if(d==='crash'){SND.play('alarm');say('Crash dive!');}else if(d==='surface'){SND.play('blow');say('Surface!');}else if(d==='periscope')say('Periscope depth');else say('Dive to '+d+' m');refreshHud(true);}
function setPause(p){if(!playing)return;paused=p;$('pause').hidden=!p;}
/* the Rabblings menu (ui/menu.js): the corner badge, F10, and the Rabblings button on the menu and on the pause card. This game is
   only ever ours, so it has no Classic / Rabblings slider; Voice and Quality are set here. Its own menu is the pause card */
const RMENU=window.RabMenu?RabMenu.create({game:'deep',title:'Theatres of War: Sea',fade:true,
  pause(){RMENU.was=paused;paused=true;RabClock.pause();},resume(){RabClock.resume();paused=!!RMENU.was||!$('pause').hidden;},
  settings:[{id:'voice',tab:'controls',label:'Voice',type:'toggle',get:()=>OPT.voice==='on',set:v=>{OPT.voice=v?'on':'off';KEEP.set('voice',OPT.voice);voiceShow();},def:false,
     note:'Give spoken orders ("crash dive", "fire tube one", "all stop"): tap the Mic button to listen. It uses your browser\'s own speech recognition; in some browsers (Chrome among them) what you say is sent to the browser maker\'s servers to be understood. We store and send no sound.'},
    {id:'quality',tab:'sound',label:'Quality',type:'choice',options:[['high','High'],['low','Low']],get:()=>OPT.qual,set:v=>{OPT.qual=v;QUAL.set(v);remakeSea();},def:'high',note:'High: a finer sea and more clouds. Low: quicker on phones and slow computers.'}],
  ownMenu(){if(playing)setPause(true);},leave(){location.href='../theatres/index.html';}}):null;
for(const id of ['rabm','rabp'])if(RMENU&&$(id)){RabMenu.mark($(id),28);$(id).onclick=()=>RMENU.open();}
function toMenu(){playing=false;paused=false;if(VOICE)VOICE.enable(false);$('pause').hidden=true;$('debrief').hidden=true;$('hud').hidden=true;$('glass').hidden=true;$('chart').hidden=true;$('menu').hidden=false;SND.stop();menuWorld();}
function setView(v){if(v==='uzo'&&W&&!W.boat.surfaced){say('Surface for the UZO');v='scope';}
  view=v;for(const b of document.querySelectorAll('[data-view]'))b.classList.toggle('on',b.dataset.view===v);
  $('chart').hidden=v!=='chart';$('glass').hidden=!(v==='scope'||v==='uzo');$('scopectl').hidden=!(v==='scope'||v==='uzo');$('sup').hidden=v==='uzo';
  glassSize();refreshHud(true);}
/* aim: the ship nearest the middle of the glass, among those in sight */
function lockAim(){if(!W)return;if(view==='chart'){say('Tap a ship on the chart');return;}if(view!=='scope'&&view!=='uzo'){say('Look through the periscope or the UZO to aim');return;}
  const b=W.boat,abs=b.heading+scope.brg,fov=fovNow()*Math.PI/180*camera.aspect;let best=null,bd=fov*.6;
  for(const c of W.contacts.values()){if(c.via!=='sight'||!c.ship||c.ship.gone)continue;const d=Math.abs(RabDeepBoat.angDiff(c.bearing,abs));if(d<bd){bd=d;best=c.ship;}}
  if(best){W.lock(best.id);say('Target: '+best.name+', '+best.spec.name.toLowerCase());}else say('Nothing in the sight');refreshHud(true);}
function fireTube(n){if(!W||!playing)return;const r=W.fire(n);if(r&&r.why){say('Tube '+n+': '+r.why);return;}selTube=W.nextTube(W.tubes.find(t=>t.n===n).bow)||W.nextTube()||selTube;refreshHud(true);}
/* keys */
addEventListener('keydown',e=>{if(!W||!playing||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;const b=W.boat,k=e.code;
  if(k==='Escape'){setPause(!paused);return;}if(paused)return;
  const tl=RabDeepBoat.TELE_ORDER,i=tl.indexOf(b.orders.telegraph);
  if(k==='KeyW')b.order('telegraph',tl[Math.min(tl.length-1,i+1)]);else if(k==='KeyS')b.order('telegraph',tl[Math.max(0,i-1)]);
  else if(k==='KeyA')b.order('rudder',Math.max(-1,(b.orders.course===null?b.orders.rudder:0)-.35));else if(k==='KeyD')b.order('rudder',Math.min(1,(b.orders.course===null?b.orders.rudder:0)+.35));
  else if(k==='KeyX')b.order('rudder',0);
  else if(k==='KeyC')depthOrder('crash');else if(k==='PageUp'){if(b.orders.depth==='periscope'||b.depth<16)depthOrder('surface');else depthOrder(setDepth=Math.max(20,setDepth-20));}
  else if(k==='PageDown'){if(b.surfaced)depthOrder('periscope');else depthOrder(setDepth=Math.min(260,(typeof b.orders.depth==='number'?b.orders.depth:20)+20));}
  else if(k==='KeyB')setView('bridge');else if(k==='KeyP')setView('scope');else if(k==='KeyU')setView('uzo');else if(k==='KeyO')setView('outside');else if(k==='KeyM')setView('chart');
  else if(k==='KeyR')$('sup').onclick();else if(k==='KeyZ')$('szoom').onclick();else if(k==='KeyT')lockAim();
  else if(k==='Space'){fireTube(selTube);e.preventDefault();}else if(/^Digit[1-5]$/.test(k))selTube=+k.slice(5);
  else if(k==='Equal'||k==='NumpadAdd'){tc=[1,8,32,128][Math.min(3,[1,8,32,128].indexOf(tc)+1)];}else if(k==='Minus'||k==='NumpadSubtract'){tc=[1,8,32,128][Math.max(0,[1,8,32,128].indexOf(tc)-1)];}
  else return;refreshHud(true);});
const keys={};addEventListener('keydown',e=>{keys[e.code]=1;});addEventListener('keyup',e=>{keys[e.code]=0;});addEventListener('blur',()=>{for(const k in keys)keys[k]=0;});
/* dragging the view: look round, turn the periscope, orbit outside, pan the chart; a tap on the chart aims */
let drag=null;
for(const el of [cv,$('chart')]){el.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,id:e.pointerId};el.setPointerCapture(e.pointerId);});
  el.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
    if(view==='bridge'){look.yaw-=dx*.005;look.pitch=clamp(look.pitch-dy*.004,-.7,.6);}
    else if(view==='scope'||view==='uzo'){scope.brg-=dx*.0045/scope.zoom*(view==='uzo'?.4:1);}
    else if(view==='outside'){ext.yaw-=dx*.006;ext.pitch=clamp(ext.pitch+dy*.004,-1.2,1.3);}
    else if(view==='chart')chart.pan(dx,dy);});
  el.addEventListener('pointerup',e=>{if(drag&&view==='chart'&&Math.hypot(e.clientX-drag.x0,e.clientY-drag.y0)<6&&W){const r=$('chart').getBoundingClientRect(),id=chart.pick(e.clientX-r.left,e.clientY-r.top);if(id){W.lock(id);const s=W.ships.find(q=>q.id===id);say('Target: '+s.name);refreshHud(true);}}drag=null;});
  el.addEventListener('wheel',e=>{if(view==='outside')ext.dist=clamp(ext.dist*(e.deltaY>0?1.12:.89),25,900);else if(view==='chart')chart.zoom(e.deltaY>0?.85:1.18);else if(view==='scope')scope.zoom=e.deltaY>0?1.5:6;e.preventDefault();},{passive:false});}
/* the chart's own buttons */
{const box=document.createElement('div');box.className='panel';box.id='chartctl';box.hidden=true;
  box.innerHTML='<button data-tip="Closer in">+</button><button data-tip="Further out">−</button><button data-tip="Back to the boat">Boat</button>';$('hud').append(box);
  const [a,b,c]=box.querySelectorAll('button');a.onclick=()=>chart.zoom(1.5);b.onclick=()=>chart.zoom(1/1.5);c.onclick=()=>chart.centre();}
/* ---------------------------------------------------------------- the log */
function say(t){const box=$('log'),d=document.createElement('div');d.textContent=t;box.append(d);while(box.children.length>4)box.firstChild.remove();setTimeout(()=>{d.style.opacity=0;setTimeout(()=>d.remove(),1000);},7000);}
/* ---------------------------------------------------------------- the glass of the periscope and the UZO */
function fovNow(){return view==='scope'?44/scope.zoom:view==='uzo'?44/7:view==='bridge'?60:55;}
function glassSize(){const g=$('glass'),w=innerWidth,hh=innerHeight,m=Math.min(w,hh),uzo=view==='uzo',r1=Math.round(m*.47),r2=Math.round(Math.min(w*.26,m*.44));
  const holes=uzo?`<circle cx="${w/2-r2*.72}" cy="${hh/2}" r="${r2}"/><circle cx="${w/2+r2*.72}" cy="${hh/2}" r="${r2}"/>`:`<circle cx="${w/2}" cy="${hh/2}" r="${r1}"/>`;
  g.querySelector('.mask').innerHTML=`<svg width="${w}" height="${hh}" style="position:absolute;left:0;top:0;transform:none"><defs><mask id="gm"><rect width="${w}" height="${hh}" fill="#fff"/><g fill="#000">${holes}</g></mask><radialGradient id="gv"><stop offset=".82" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient></defs>`+
    (uzo?'':`<circle cx="${w/2}" cy="${hh/2}" r="${r1}" fill="url(#gv)"/>`)+`<rect width="${w}" height="${hh}" fill="#000" mask="url(#gm)"/></svg>`;
  const s=$('reticle'),R=uzo?r2:r1;s.setAttribute('width',2*R);s.setAttribute('height',2*R);s.setAttribute('viewBox',`${-R} ${-R} ${2*R} ${2*R}`);
  let h=`<g stroke="#101010" stroke-width="1.6" fill="none" opacity=".85"><line x1="${-R}" y1="0" x2="${R}" y2="0"/><line x1="0" y1="${-R*.35}" x2="0" y2="${R}"/>`;
  for(let i=-5;i<=5;i++){if(!i)continue;const x=i*R/6;h+=`<line x1="${x}" y1="-6" x2="${x}" y2="6"/>`;}
  for(let i=1;i<=4;i++){const y=i*R/10;h+=`<line x1="-10" y1="${y}" x2="10" y2="${y}"/>`;}
  h+=`<line x1="-30" y1="${-R*.12}" x2="30" y2="${-R*.12}"/></g>`;s.innerHTML=h;}
/* ---------------------------------------------------------------- the HUD */
let hudT=0;
function bar(v){return Math.round(v*100)+'%';}
function refreshHud(force){if(!W||!playing)return;const now=performance.now();if(!force&&now-hudT<150)return;hudT=now;const b=W.boat,O=b.orders;
  const hh=Math.floor(W.hour),mm=Math.floor((W.hour-hh)*60),dTxt=O.depth==='surface'?'Surface':O.depth==='periscope'?'Scope':O.depth==='crash'?'Crash':O.depth+' m';
  const g=[['Depth',Math.max(0,b.depth).toFixed(0)+' m',b.depth>b.spec.testDepth?'bad':''],['Order',dTxt],['Speed',b.kn.toFixed(1)+' kn'],['Course',deg(b.heading)],
    ['Battery',bar(b.battery),b.battery<.2?'bad':''],['Air',bar(b.air),b.air<.25?'bad':''],['Fuel',b.fuel.toFixed(0)+' t',b.fuel<10?'bad':''],['Hull',bar(b.hull),b.hull<.6?'bad':b.hull>.99?'good':''],
    ['Time',String(hh).padStart(2,'0')+':'+String(mm).padStart(2,'0')],['Sunk',(W.score.tons||0).toLocaleString()+' t']];
  $('gauges').innerHTML=g.map(([k,v,c])=>`<span>${k}</span><b class="${c||''}">${v}</b>`).join('');
  for(const x of document.querySelectorAll('[data-tele]'))x.classList.toggle('on',x.dataset.tele===O.telegraph);
  for(const x of document.querySelectorAll('[data-rud]'))x.classList.toggle('on',O.course===null&&Math.abs(+x.dataset.rud-O.rudder)<.01);
  for(const x of document.querySelectorAll('[data-depth]'))x.classList.toggle('on',x.dataset.depth===O.depth);
  for(const x of document.querySelectorAll('[data-tc]'))x.classList.toggle('on',+x.dataset.tc===tc);
  $('dset').textContent=setDepth+' m';$('dset').classList.toggle('on',O.depth===setDepth);
  $('sup').textContent=b.orders.scope?'Lower':'Raise';$('sup').classList.toggle('on',b.scope.up);$('szoom').textContent=view==='uzo'?'×7':'×'+scope.zoom;
  $('typeb').textContent=W.set.type;$('spdb').textContent=[44,40,30][W.set.speed]+' kn';$('spdb').disabled=W.set.type!=='G7a'&&!W.tubes.some(t=>t.load==='G7a');$('rset').textContent=W.set.depth+' m';
  /* the tubes */
  const T=$('tubes');if(T.children.length!==W.tubes.length+1){T.innerHTML='';for(const t of W.tubes){const x=document.createElement('button');x.dataset.n=t.n;x.onclick=()=>{selTube=t.n;refreshHud(true);};T.append(x);}const s=document.createElement('span');s.className='lab';s.id='stock';T.append(s);}
  for(const x of T.querySelectorAll('button')){const t=W.tubes.find(q=>q.n===+x.dataset.n),st=W.stockOf(t.bow);x.textContent=t.n+(t.bow?'':' aft')+' '+(t.load?t.load:t.reload>0?Math.round(t.reload/540*100)+'%':'—');
    x.classList.toggle('on',t.n===selTube);x.dataset.tip=(t.bow?'Bow':'Stern')+' tube '+t.n+': '+(t.load?t.load+' loaded':t.reload>0?'reloading':st?'empty, waiting to reload':'empty, none left')+'. Tap to choose it (or press '+t.n+').';}
  $('stock').textContent='Spare '+W.stockOf(true)+'+'+W.stockOf(false);$('stock').dataset.tip='Spare torpedoes in the bow and the stern rooms';
  /* the TDC */
  const tg=W.tdc.id&&W.ships.find(s=>s.id===W.tdc.id);let t='No target: Lock one in the periscope, UZO or chart';
  if(tg){const s=W.solution(selTube),e=s.est;t=tg.name;
    if(e)t=tg.name+' · '+(e.range/1000).toFixed(1)+' km · '+(e.speed/KN).toFixed(1)+' kn · '+deg(e.course);
    t+=s.ok?' · Gyro '+(s.gyro>=0?'+':'−')+Math.abs(s.gyro*180/Math.PI).toFixed(0)+'° · '+Math.floor(s.time/60)+':'+String(Math.floor(s.time%60)).padStart(2,'0'):' · '+(s.why||'no solution');}
  $('tdc').textContent=t;$('fireb').disabled=!W.tubes.find(q=>q.n===selTube&&q.load);
  $('chartctl').hidden=view!=='chart';}
/* ---------------------------------------------------------------- the frame */
const FPS={fps:0,ms:0,n:0,t:0,acc:0};
const v3=new THREE.Vector3(),q1=new THREE.Quaternion(),e1=new THREE.Euler(0,0,0,'YXZ'),hzC=new THREE.Color(),zenC=new THREE.Color();
let pingT=0,lightK=1;const dim=c=>c.map(v=>v*lightK);
function frame(dtReal,forced){const b=W&&W.boat;if(!W)return;
  /* the world moves on */
  let dt=0;if(!paused&&(playing||!forced)){dt=Math.min(.1,dtReal)*(playing?tc:1);
    W.zoom=view==='scope'?scope.zoom:view==='uzo'?7:1.5;W.step(dt);
    if(!playing){/* the menu's sea: the boat sails on */if(Math.hypot(b.x,b.z)>3000){b.x=0;b.z=0;}}
    for(const e of W.take())onEvent(e);
    if(W.alert){if(tc>1){tc=1;refreshHud(true);}W.alert=false;}
    if(playing&&W.over&&!overShown){over+=dtReal;if(over>(W.over.lost?2.5:4))debrief();}}
  if(held.l)scope.brg+=dtReal*.5/scope.zoom;if(held.r)scope.brg-=dtReal*.5/scope.zoom;
  if(keys.ArrowLeft&&(view==='scope'||view==='uzo'))scope.brg+=dtReal*.5/scope.zoom;if(keys.ArrowRight&&(view==='scope'||view==='uzo'))scope.brg-=dtReal*.5/scope.zoom;
  /* the boat and ships in place */
  boatG.position.set(b.x,-(b.depth-b.spec.draft)+b.heave,b.z);boatG.rotation.set(b.pitch,-b.heading,-b.roll);dress(boatG,false);animate(boatG,b.speed,b.rudder,W.time,b.planes);
  for(const s of W.ships){const g=models.get(s.id);if(!g)continue;g.visible=!s.gone;if(s.gone)continue;g.position.set(s.x,s.heave-s.extraDraft,s.z);g.rotation.set(s.pitch-s.trim,-s.heading,-(s.roll+s.list));
    dress(g,s.hits>0);animate(g,s.speed,s.rudder,W.time);
    if(s.kind==='escort'&&s.ai&&s.ai.mode!=='station')for(const n of ['gun_1','gun_2'])turn(g,n,-RabDeepBoat.angDiff(Math.atan2(b.x-s.x,-(b.z-s.z)),s.heading));}
  /* torpedoes and charges under the water */
  let ti=0;for(const t of W.torps){if(t.done)continue;let m=torpMeshes[ti];if(!m){m=RabDeepModels.torpedo(THREE);m.rotation.order='YXZ';scene.add(m);torpMeshes.push(m);}m.visible=true;m.position.set(t.x,-t.depth,t.z);m.rotation.set(0,-t.heading,0);ti++;}
  for(;ti<torpMeshes.length;ti++)torpMeshes[ti].visible=false;
  let ci=0;for(const c of W.charges){let m=chargeMeshes[ci];if(!m){m=RabDeepModels.charge(THREE);scene.add(m);chargeMeshes.push(m);}m.visible=true;m.position.set(c.x,-c.y,c.z);m.rotation.set(c.t*1.3,0,c.t*.7);ci++;}
  for(;ci<chargeMeshes.length;ci++)chargeMeshes[ci].visible=false;
  if(dt>0)marks(dt,dtReal);
  /* the light of the hour and the weather */
  const L=RabSky.light(W.hour,W.sea>.6?.8:.3);lightK=clamp(1-L.night*.85,.12,1)*(sea.under?.5:1);const night=L.night>.55,dusk=!night&&((W.hour>16.8&&W.hour<20.5)||(W.hour>4.5&&W.hour<7.6));
  sun.color.set(L.sun.colour);sun.intensity=L.sun.power*.95;sun.position.set(L.sun.dir[0],L.sun.dir[1],L.sun.dir[2]).multiplyScalar(1000);
  hemi.color.set(L.ambientColour);hemi.groundColor.set(0x0c2430);hemi.intensity=L.ambient*.95;
  if(scene.fog===haze){haze.color.set(L.fog);haze.density=(night?.00012:W.sea>.6?.00011:.00006)/Math.max(.4,W.vis);}
  S.sky.hour=W.hour;S.sky.clouds=W.sea>.6?.75:.3;S.sky.update(dtReal);
  if(night){SL.hide(S);S.sky.mesh.visible=!sea.under;}
  else{const want=dusk?'evening':W.sea>.6?'overcast':'clear';if(SL.get()!==want)SL.set(want);SL.apply(S,THREE,scene,camera,dtReal);if(S.dome)S.dome.visible=S.dome.visible&&!sea.under;}
  /* the camera, and the detail of each ship by her size in its view: the target, and an escort hunting the boat, count most */
  place(dtReal);
  for(const s of W.ships){const g=models.get(s.id),h=g&&g.userData.det;if(h)h.important=s.id===W.tdc.id?2:s.kind==='escort'&&s.ai&&s.ai.mode!=='station'?1:0;}
  DT.begin(camera,renderer);DT.update();
  const fogC=haze.color;hzC.copy(fogC);zenC.copy(hemi.color).multiplyScalar(.75).lerp(fogC,.35);
  const st=sea.update(camera,W.time,dt,{sun:[sun.position.x,sun.position.y,sun.position.z],sunColour:sun.color,sky:hzC,zenith:zenC,fog:haze,light:clamp(1-L.night,.04,1)*(W.sea>.6?.7:1)});
  if(st.under){sun.intensity*=st.light*.5;hemi.color.setRGB(.35,.7,.75);hemi.groundColor.setRGB(.02,.08,.1);hemi.intensity=1.1*st.light+.05;}
  SND.under(st.under);$('wet').style.opacity=(view==='scope'&&st.under&&b.scope.up)?.9:0;
  fx.update(Math.min(dt,.25),camera,{});
  /* the glass */
  if(view==='scope'||view==='uzo'){const abs=b.heading+scope.brg;$('brg').textContent=deg(abs)+' · Rel '+deg(scope.brg)+' · ×'+(view==='uzo'?7:scope.zoom);
    $('gstate').textContent=view==='scope'&&!b.scope.up?(b.scope.can?'Periscope down':'Too deep for the periscope'):view==='uzo'&&!b.surfaced?'Surface for the UZO':b.scope.shake>.4&&view==='scope'?'Too fast: the periscope shakes':'';}
  sounds(dtReal);
  if(playing)refreshHud(false);
  /* draw */
  if(view==='chart'&&playing)chart.draw(W);
  else if(!(view==='scope'&&!b.scope.up&&playing)&&!(view==='uzo'&&!b.surfaced&&playing)){renderer.render(scene,camera);DT.end(renderer);}
  else{renderer.setClearColor(0x000000);renderer.clear();}}
function place(dtReal){const b=W.boat;shakeAmp*=Math.exp(-dtReal*2.2);const sh=shakeAmp>.01?shakeAmp:0,j=()=>(Math.random()-.5)*sh;
  if(view==='bridge'||view==='uzo'||view==='chart'){const E=boatG.userData.glb&&GL.uboat&&GL.uboat.eyes||{},e=view==='uzo'&&E.eye_uzo||E.eye_bridge;if(e)v3.copy(e);else if(boatG.userData.glb)v3.set(.55,7.2,-2.4);else v3.set(0,5.95,-3.2);boatG.updateMatrixWorld();boatG.localToWorld(v3);camera.position.copy(v3);
    q1.copy(boatG.quaternion);e1.set(view==='uzo'?0:look.pitch+j()*.05,view==='uzo'?scope.brg:look.yaw,j()*.04);camera.quaternion.copy(q1).multiply(new THREE.Quaternion().setFromEuler(e1));
    if(view==='uzo'){/* the UZO is steadied: only the heave, not the roll */e1.set(j()*.01,-(b.heading+scope.brg),0);camera.quaternion.setFromEuler(e1);}}
  else if(view==='scope'){const Es=boatG.userData.glb&&GL.uboat&&GL.uboat.eyes||{},f=Es.eye_periscope?Es.eye_periscope.z:-.5,x=b.x+Math.sin(b.heading)*-f,z=b.z-Math.cos(b.heading)*-f;let hy=b.surfaced?b.heave+b.scope.height:b.scope.height;const wv=sea.height(x,z);if(b.scope.up&&hy<wv+.4&&hy>wv-.9)hy=wv+.4;   /* the head rides over the smaller waves; a big one still washes over it */camera.position.set(x,hy,z);
    const shk=b.scope.shake*.004+sh*.02;e1.set((Math.random()-.5)*shk,-(b.heading+scope.brg)+(Math.random()-.5)*shk,0);camera.quaternion.setFromEuler(e1);}
  else{const on=ext.on==='torp'?W.torps.filter(q=>!q.done).slice(-1).map(q=>({x:q.x,z:q.z,heave:0,extraDraft:6}))[0]:ext.on&&W.ships.find(q=>q.id===ext.on);const t=on?v3.set(on.x,on.heave-on.extraDraft+6,on.z):v3.set(b.x,-(b.depth-b.spec.draft)+b.heave+3,b.z),cp=Math.cos(ext.pitch);camera.position.set(t.x+Math.sin(ext.yaw)*cp*ext.dist,t.y+Math.sin(ext.pitch)*ext.dist,t.z+Math.cos(ext.yaw)*cp*ext.dist);
    camera.position.x+=j()*2;camera.position.y+=j()*2;camera.lookAt(t);}
  const fov=fovNow();if(Math.abs(camera.fov-fov)>.01){camera.fov=fov;camera.updateProjectionMatrix();}}
/* ---------------------------------------------------------------- wakes, bow waves, smoke, oil, bubbles */
function marks(dt,dtReal){const b=W.boat;
  const lay=(key,x,z,hd,speed,len,beam,sinking)=>{const K=KNOWN[key]||(KNOWN[key]={x,z,acc:0});const d=Math.hypot(x-K.x,z-K.z);K.acc+=d;K.x=x;K.z=z;if(speed<.6||sinking)return;
    const gap=Math.max(5,len/10);let n=0;while(K.acc>=gap&&n<6){K.acc-=gap;n++;const fx_=Math.sin(hd),fz=-Math.cos(hd),rx=Math.cos(hd),rz=Math.sin(hd),k=clamp(speed/(8*KN),.5,1.4);
      sea.mark(x-fx_*len*.48,z-fz*len*.48,{size:beam*.45,grow:.5+speed*.06,life:70+len*.3,alpha:.8*k});
      for(const s of [-1,1])sea.mark(x+fx_*len*.42+rx*s*beam*.45,z+fz*len*.42+rz*s*beam*.45,{size:beam*.25,grow:.3,life:22,alpha:.5*k,vx:rx*s*speed*.35,vz:rz*s*speed*.35});}
    if(K.acc>gap*4)K.acc=0;};
  for(const s of W.ships)if(!s.gone)lay(s.id,s.x,s.z,s.heading,s.speed,s.length,s.beam,s.down);
  if(b.surfaced||b.depth<b.spec.draft+3)lay('boat',b.x,b.z,b.heading,b.speed,b.spec.length,b.spec.beam,false);
  else{const K=KNOWN.boat;if(K){K.x=b.x;K.z=b.z;K.acc=0;}
    if(b.scope.up&&b.kn>1.5){const F=KNOWN.feather||(KNOWN.feather={acc:0});F.acc+=b.speed*dt;while(F.acc>4){F.acc-=4;sea.mark(b.x,b.z,{size:.8+b.kn*.15,grow:.25,life:18,alpha:.6});}}
    if(Math.abs(b.kn)>1&&Math.random()<dt*Math.abs(b.kn)*.6)sea.bubbles(b.x-Math.sin(b.heading)*33,-(b.depth-b.spec.draft)-2.4,b.z+Math.cos(b.heading)*33,3,{spread:2.5,rise:.4});}
  for(const t of W.torps){if(t.done)continue;let K=KNOWN['t'+t.id];
    if(!K){K=KNOWN['t'+t.id]={acc:0};if(t.wake)for(let d=3;d<Math.min(t.run,260);d+=3)sea.mark(t.x-Math.sin(t.heading)*d,t.z+Math.cos(t.heading)*d,{size:1.6+d*.004,grow:.2,life:Math.max(5,45-d/t.speed),alpha:.85});}   /* the trail it has laid already */
    K.acc+=t.speed*dt;let n=0;
    while(K.acc>3&&n<30){K.acc-=3;n++;if(t.wake||t.broached)sea.mark(t.x-Math.sin(t.heading)*K.acc,t.z+Math.cos(t.heading)*K.acc,{size:1.6,grow:.2,life:45,alpha:.85});}
    if(Math.random()<dt*4)sea.bubbles(t.x,-t.depth,t.z,t.wake?3:1,{spread:1,rise:.5});}
  /* fire, smoke and oil from ships hit */
  fireAcc+=dtReal;const puffs=fireAcc>.08;if(puffs)fireAcc=0;
  for(const s of W.ships){if(s.gone)continue;const g=models.get(s.id);if(!g)continue;
    if(puffs)for(const f of s.fires){v3.set((Math.random()-.5)*s.beam*.6,s.spec.freeboard+1,-f.at*s.length/2+(Math.random()-.5)*8);g.localToWorld(v3);if(v3.y<-1)continue;
      fx.puff(v3,{life:18,size:2.5+Math.random()*2,to:16+Math.random()*12,col:dim([.07,.065,.06]),alpha:.4,vel:[2+Math.random()*2,6+Math.random()*4,1],rise:1.8,drag:.3});
      if(!sea.under)fx.glow(v3,{life:.7,size:4+Math.random()*4,to:1.5,col:[1,.48,.14],vel:[0,4,0],drag:1});}
    /* a merchant's funnel smoke, near the eye */
    if(puffs&&s.kind==='merchant'&&!s.down&&s.speed>1&&Math.random()<.18&&Math.hypot(s.x-camera.position.x,s.z-camera.position.z)<7000){v3.set(0,s.spec.freeboard+(s.type==='tanker'?12:14.5),s.length*(s.type==='tanker'?.43:.02));g.localToWorld(v3);fx.puff(v3,{life:14,size:3,to:22,col:dim([.32,.31,.3]),alpha:.35,vel:[3,2.5,1.5],rise:.6,drag:.25});}
    if((s.flood>.1||s.down)&&s.oil&&Math.random()<Math.max(dt*.25,dtReal*.6))sea.mark(s.x+(Math.random()-.5)*s.length*.6,s.z+(Math.random()-.5)*s.length*.6,{kind:'oil',size:6+Math.random()*6,grow:.12,life:900,alpha:.7});
    if(s.down&&Math.random()<dt*.6)sea.bubbles(s.x+(Math.random()-.5)*s.length*.5,-s.extraDraft*.5,s.z+(Math.random()-.5)*s.length*.5,8,{spread:6,rise:1,size:.18});}}
function splash(x,z,big){const n=big?40:10,y=0;for(let i=0;i<n;i++){const a=Math.random()*TAU,r=Math.random()*(big?3.5:1.5);
    fx.puff({x:x+Math.cos(a)*r,y,z:z+Math.sin(a)*r},{life:big?3.6:2.2,size:big?2.6:1.4,to:big?8:4,col:dim([.9,.93,.95]),alpha:.9,vel:[Math.cos(a)*(big?2.5:1.2),(big?18:9)+Math.random()*(big?26:6),Math.sin(a)*(big?2.5:1.2)],grav:9.8,drag:.15});}
  if(big)for(let i=0;i<10;i++){const a=Math.random()*TAU;fx.puff({x,y:1,z},{life:5,size:4,to:16,col:dim([.85,.88,.9]),alpha:.45,vel:[Math.cos(a)*5,2+Math.random()*3,Math.sin(a)*5],drag:.8});}   /* the spray that drifts off its foot */
  sea.mark(x,z,{size:big?16:5,grow:big?1.2:.4,life:big?80:25,alpha:.9});}
/* ---------------------------------------------------------------- what happened */
let dropSaid=0;
function onEvent(e){if(!playing)return;const b=W.boat,ship=e.id&&W.ships.find(s=>s.id===e.id);
  switch(e.type){
  case 'contact':if(ship){const brg=deg(Math.atan2(ship.x-b.x,-(ship.z-b.z)));say(e.via==='sound'?'Propellers heard, bearing '+brg:(ship.kind==='escort'?'Warship':'Ship')+' sighted, bearing '+brg);}break;
  case 'detected':say(e.via==='sight'?'An escort has seen us!':'An escort is turning towards us');SND.play('ping',{x:e.x,z:e.z});break;
  case 'drop':if(W.time-dropSaid>30){say('Depth charges!');dropSaid=W.time;}break;
  case 'depthcharge':{splash(e.x,e.z,true);if(e.y>25)for(let i=0;i<3;i++)fx.glow({x:e.x,y:-e.y,z:e.z},{life:.35+i*.2,size:26+i*12,to:6,col:[1,.92,.75]});sea.bubbles(e.x,-e.y,e.z,70,{spread:14,rise:1.6,size:.4,life:14});
    const d=Math.hypot(e.x-b.x,e.z-b.z,e.y-b.depth);shakeAmp=Math.max(shakeAmp,e.shake*1.4);SND.play('depthcharge',{x:e.x,z:e.z,dist:d});
    if(e.damage>.01){say('Damage! Hull '+Math.round(b.hull*100)+'%');SND.play('damage');}break;}
  case 'torpedo':say('Tube '+e.n+' away ('+e.torp+')');SND.play('torpedo');break;
  case 'hit':{say('Hit! '+(ship?ship.name:''));SND.play('hit',{x:e.x,z:e.z});splash(e.x,e.z,true);splash(e.x,e.z,true);
    for(let i=0;i<18;i++)fx.glow({x:e.x+(Math.random()-.5)*8,y:2+Math.random()*10,z:e.z+(Math.random()-.5)*8},{life:.6+Math.random()*.8,size:6+Math.random()*10,to:2,col:[1,.5+Math.random()*.2,.18],vel:[(Math.random()-.5)*8,6+Math.random()*10,(Math.random()-.5)*8],drag:1.5});
    for(let i=0;i<22;i++){const a=Math.random()*TAU,v=2+Math.random()*7;fx.puff({x:e.x+(Math.random()-.5)*6,y:3+Math.random()*8,z:e.z+(Math.random()-.5)*6},{life:9+Math.random()*8,size:3+Math.random()*3,to:10+Math.random()*10,col:dim([.09,.085,.08]),alpha:.45,vel:[Math.cos(a)*v*.6,4+Math.random()*20,Math.sin(a)*v*.6],rise:1.2,drag:.5});}
    for(let i=0;i<12;i++)fx.puff({x:e.x,y:1,z:e.z},{life:1.6+Math.random(),size:.5,to:.4,col:[.15,.13,.12],alpha:.9,vel:[(Math.random()-.5)*30,14+Math.random()*22,(Math.random()-.5)*30],grav:9.8,drag:.2,spin:6});   /* bits */
    break;}
  case 'dud':say('Dud! It struck '+(ship?ship.name:'her')+' and did not go off');SND.play('dud');break;
  case 'miss':say('A torpedo missed');break;
  case 'sinking':say((e.name||'She')+' is going down');SND.play('sinking',{x:e.x,z:e.z});break;
  case 'reloaded':say('Tube '+e.n+' reloaded ('+e.torp+')');break;
  case 'dived':SND.play('flood');if(view==='bridge'||view==='uzo')setView('scope');break;
  case 'surfaced':say('Surfaced');if(view==='scope'&&!b.scope.up)setView('bridge');break;
  case 'battery low':say('Battery low');break;case 'air foul':say('The air is foul: surfacing');break;
  case 'creak':SND.play('creak');if(Math.random()<.2)say('The hull is groaning');break;
  case 'heavy damage':say('Heavy damage!');shakeAmp=Math.max(shakeAmp,1);break;
  case 'ram':say('Rammed!');shakeAmp=1.5;SND.play('damage');break;
  case 'gun':{const s=W.ships.find(q=>q.id===e.by);if(s){v3.set(0,s.spec.freeboard+3,-s.length*.3);const g=models.get(s.id);if(g){g.localToWorld(v3);fx.glow(v3,{life:.25,size:6,to:2,col:[1,.8,.4]});}}splash(e.x,e.z,false);SND.play('gun');SND.play('splash',{x:e.x,z:e.z});break;}
  case 'shell hit':say('A shell hit us!');shakeAmp=Math.max(shakeAmp,.7);break;
  case 'lost':say('The boat is lost');break;}}
function sounds(dt){if(!W||!playing){SND.loop('diesel',0);SND.loop('electric',0);return;}const b=W.boat;SND.loop('diesel',b.engine==='diesel'?.4+.6*Math.abs(b.speed)/(b.spec.surfKn*KN):0);
  SND.loop('electric',b.engine==='electric'?.2+.8*Math.abs(b.speed)/(b.spec.subKn*KN):0);SND.loop('sea',b.surfaced?.3+W.sea*.7:0);
  let near=0;for(const s of W.ships)if(!s.gone){const d=Math.hypot(s.x-b.x,s.z-b.z);near=Math.max(near,clamp(1-d/8000,0,1));}SND.loop('propeller',b.surfaced?0:near);
  pingT-=dt;if(pingT<=0){pingT=2.5;for(const s of W.ships)if(s.kind==='escort'&&s.ai&&s.ai.mode!=='station'&&!b.surfaced&&Math.hypot(s.x-b.x,s.z-b.z)<3500){SND.play('ping',{x:s.x,z:s.z});break;}}}
/* ---------------------------------------------------------------- the debrief */
function debrief(){overShown=true;const o=W.over,s=W.score;$('dtitle').textContent=o.lost?'Boat lost':o.won?'Patrol over: success':'Patrol over';
  const hrs=Math.floor(W.time/3600),mins=Math.floor(W.time%3600/60);$('dwhy').textContent=o.why+'. '+hrs+' h '+mins+' min at sea.';
  const esc=v=>String(v==null?'':v).replace(/[&<>"'`]/g,c=>'&#'+c.charCodeAt(0)+';');   /* names are our own lists' today; written as text whatever they come to hold */
  const rows=s.sunk.map(x=>`<tr><td>${esc(x.name)}</td><td>${esc(x.type)}</td><td>${esc((+x.tons||0).toLocaleString())} t</td></tr>`).join('')||'<tr><td colspan="3">Nothing sunk</td></tr>';
  $('dtable').innerHTML=rows+`<tr><td><b>Tonnage sunk</b></td><td></td><td><b>${s.tons.toLocaleString()} t</b></td></tr><tr><td>Torpedoes fired</td><td></td><td>${s.fired}</td></tr><tr><td>Hits</td><td></td><td>${s.hits}</td></tr><tr><td>Duds</td><td></td><td>${s.duds}</td></tr><tr><td>Hull</td><td></td><td>${Math.round(W.boat.hull*100)}%</td></tr>`;
  $('debrief').hidden=false;$('hud').hidden=true;$('glass').hidden=true;$('chart').hidden=true;SND.stop();}
/* ---------------------------------------------------------------- go */
function loop(now){const dt=Math.min(.25,(now-last)/1000);last=now;const t0=performance.now();try{frame(dt);}catch(e){console.error(e);}
  const ms=performance.now()-t0;FPS.n++;FPS.acc+=ms;FPS.t+=dt;if(FPS.t>=1){FPS.fps=FPS.n/FPS.t;FPS.ms=FPS.acc/FPS.n;FPS.n=0;FPS.t=0;FPS.acc=0;}
  if(!Q.has('still'))requestAnimationFrame(loop);}
menuWorld();resize();
/* spoken orders (input/voice.js, the shared word list input/voice.yaml): off until the player turns Voice on in the menu */
let VOICE=null;
function voiceShow(){if(VOICE)VOICE.enable(OPT.voice==='on'&&playing);}
function voiceAct(id,n){if(!W||!playing||paused)return false;const b=W.boat;
  switch(id){case 'crash':depthOrder('crash');return true;case 'dive':depthOrder(setDepth=Math.max(40,Math.round(b.depth)+30));return true;case 'periscope':depthOrder('periscope');return true;case 'surface':depthOrder('surface');return true;
    case 'fire':fireTube(n||selTube);return true;case 'telegraph':b.order('telegraph',n);break;case 'silent':if(n)b.order('telegraph','1/3');say(n?'Silent running':'Secure from silent running');break;
    case 'scope':b.order('scope',!!n);break;case 'rudder':b.order('rudder',+n||0);break;case 'lock':lockAim();break;
    case 'time':tc=n===1?1:[1,8,32,128][Math.max(0,Math.min(3,[1,8,32,128].indexOf(tc)+(n>0?1:-1)))];break;
    case 'station':setView({control:'bridge',chart:'chart',bridge:'bridge',torpedo:'bridge'}[n]||'bridge');break;default:return false;}
  refreshHud(true);return true;}
(async()=>{if(!window.RabVoice||!window.RabYaml)return;try{const r=await fetch('../input/voice.yaml');if(!r.ok)return;const Y=RabYaml.parse(await r.text()),Ls=Y.languages||{},L=Ls[(navigator.language||'en').slice(0,2).toLowerCase()]||Ls[Y.default||'en'];
  if(!L)return;VOICE=RabVoice.create({orders:L.orders,lang:L.lang,act:voiceAct,toast:say});voiceShow();window.deepGame.voice=VOICE;}catch(e){console.warn(e);}})();
if(Q.get('mode')==='patrol'||Q.get('mode')==='free')start(Q.get('mode'));
requestAnimationFrame(loop);
})();
