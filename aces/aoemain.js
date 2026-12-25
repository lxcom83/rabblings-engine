/* Rabblings Engine: Aces Over Europe, the page. Our own code.
   The player's own copy is read in the page (aoefiles.js); nothing of the game is stored or sent anywhere.
   A first page: a hangar to look at each aircraft, and free flight over the game's own map with the shared plane
   (flight/plane.js) given the game's own top speed and climb. No fight, cockpit, sounds or missions yet.
   Flying: arrows or W A S D the stick, Q E the rudder, + and - the throttle, C the view, Escape the hangar;
   or drag on the picture to steer and use the throttle slider. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
let FILES=null,PAL=null,SHADES=null,AC=[],mode='none';
async function take(o){try{$('loadmsg').textContent='Reading the game...';
  const vols=[];for(const n of ['INTRO1.DYN','SHELL1.DYN','COMMON1.DYN','SIM2.DYN','SIM1.DYN']){const f=o.files.get(n);if(f)vols.push(RabAces.dyn(new Uint8Array(await f.arrayBuffer())));}
  FILES=RabAces.layers(vols);for(const n of ['aces.pal','shades.dat','pltext0.dat','aw1.tbl','aw1.wd3','aw1.mbl'])if(!FILES.get(n))throw new Error(n.toUpperCase()+' was not found in the game\'s archives.');
  PAL=RabAces.palette(FILES.get('aces.pal'));SHADES=RabAces.shades(FILES.get('shades.dat'));AC=RabAces.aircraft(FILES.get('pltext0.dat')).filter(a=>a.id&&FILES.has(a.id.toLowerCase()+'.tbl'));
  hangar();$('load').style.display='none';}
 catch(e){console.error(e);$('loadmsg').textContent=e.message;}}
RabLoad.create({box:$('loadbox'),game:'acesovereurope',start:'Open the hangar',accept:'.dyn,.zip',mods:false,modsNote:'This game does not read mods yet.',
 about:{status:'Early: every aircraft as the game shaped and coloured it, and free flight over the game\'s own map. The flying is ours, not the game\'s yet.',bring:'Your installed Aces Over Europe: the game\'s folder, or a zip of it.'},
 titles:[{id:'aoe',name:'Aces Over Europe',needs:['SIM1.DYN','SIM2.DYN','COMMON1.DYN','SHELL1.DYN'],note:'Choose the game\'s folder, the one holding SIM1.DYN.'}],onStart:take});

const cv=$('view'),renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true});renderer.setPixelRatio(Math.min(2,devicePixelRatio||1));
if('outputEncoding' in renderer&&THREE.sRGBEncoding)renderer.outputEncoding=THREE.sRGBEncoding;
const scene=new THREE.Scene(),SKY=new THREE.Color(0x8fb0d4);scene.background=SKY;
const camera=new THREE.PerspectiveCamera(55,1,.5,400000);
scene.add(new THREE.HemisphereLight(0xdde8ff,0x55503c,.8));const sun=new THREE.DirectionalLight(0xfff2dc,.75);sun.position.set(300,600,400);scene.add(sun);
function fit(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}addEventListener('resize',fit);fit();
const model=(id,level)=>{const sh=RabAces.table(FILES.get(id.toLowerCase()+'.tbl')).shape(0);return RabAcesModel.build(THREE,sh,{pal:PAL,shades:SHADES,level});};

/* ---------- the hangar ---------- */
const stage=new THREE.Group();scene.add(stage);let shown=null,turn=0;
function show(){if(shown)stage.remove(shown);const a=AC[+$('plane').value];shown=model(a.id,+$('detail').value);stage.add(shown);
  $('info').textContent=a.role+' · '+a.maker+' · '+a.date+'\n'+a.top+' mph · '+(a.climb?a.climb+' ft a minute':a.climbText)+' · span '+a.span+' ft';$('info').style.whiteSpace='pre';}
function hangar(){mode='hangar';$('bar').hidden=false;$('flybar').hidden=true;$('thr').hidden=true;$('hud').textContent='';stage.visible=true;if(world)world.group.visible=false;if(me&&me.model)me.model.visible=false;scene.fog=null;
  if(!$('plane').options.length){AC.forEach((a,i)=>{const op=document.createElement('option');op.value=i;op.textContent=a.id.replace(/_/g,' ');$('plane').appendChild(op);});$('plane').value=String(Math.max(0,AC.findIndex(a=>a.id==='SPIT_IX')));}
  show();}
$('plane').onchange=show;$('detail').onchange=show;

/* ---------- the map and the flight ---------- */
let world=null,me=null,nose=false;const keys={},drag={on:false,x:0,y:0};
function buildWorld(){const tab=RabAces.table(FILES.get('aw1.tbl')),tpl=RabAces.templates(FILES.get('aw1.mbl')),W=RabAces.world(FILES.get('aw1.wd3'));
  const lon=W.objects.find(o=>tab.names[o.shape]==='london')||{x:0,y:0};
  /* start over the airfield nearest London; the ground is drawn 240 km about it */
  let base=null,bd=1e12;for(const p of W.places)if(p.type<2){const d=Math.hypot(p.x-lon.x,p.y-lon.y);if(d<bd){bd=d;base=p;}}base=base||lon;
  const R=120000,G=RabAces.ground(W,tab,tpl,{pal:PAL,THREE,cell:2000,chunk:8,size:128,bounds:[base.x-R,base.y-R,base.x+R,base.y+R]});
  const built=RabFlyGround.build(THREE,G),group=new THREE.Group();built.group.position.set(G.origin[0],0,-G.origin[1]);group.add(built.group);
  for(const m of built.group.children)m.material=new THREE.MeshBasicMaterial({map:m.material.map});   /* the ground's colours as the game's palette has them */
  const made=new Map();let count=0;
  for(const it of G.hills){if(Math.hypot(it.x-base.x,it.y-base.y)>60000)continue;let g=made.get(it.shape);if(g===undefined){let sh=null;try{sh=tab.shape(it.shape);}catch(e){}g=sh&&sh.levels.length?RabAcesModel.build(THREE,sh,{pal:PAL,shades:SHADES}):null;made.set(it.shape,g);}
    if(!g)continue;const c=g.clone();c.position.set(it.x,it.z,-it.y);c.rotation.y=it.heading*Math.PI/180;group.add(c);count++;}
  scene.add(group);return {group,base,count};}
function fly(){if(!world)world=buildWorld();const a=AC[+$('plane').value];mode='fly';$('bar').hidden=true;$('flybar').hidden=false;$('thr').hidden=false;$('info').textContent='';stage.visible=false;world.group.visible=true;
  scene.fog=new THREE.Fog(SKY.getHex(),20000,110000);
  if(me&&me.model)scene.remove(me.model);me=RabFlyPlane.plane({top:a.top||300,cruise:(a.top||300)*.75,climb:a.climb||900});me.model=model(a.id,3);scene.add(me.model);
  me.pos=new THREE.Vector3(world.base.x,600,-world.base.y);me.quat=new THREE.Quaternion();me.name=a.id.replace(/_/g,' ');}
$('fly').onclick=fly;$('back').onclick=hangar;$('viewb').onclick=()=>{nose=!nose;};
addEventListener('keydown',e=>{keys[e.code]=true;if(mode==='fly'){if(e.code==='Escape')hangar();if(e.code==='KeyC')nose=!nose;if(e.code==='Equal'||e.code==='NumpadAdd')$('thr').value=Math.min(100,+$('thr').value+5);if(e.code==='Minus'||e.code==='NumpadSubtract')$('thr').value=Math.max(0,+$('thr').value-5);if(/^Arrow/.test(e.code))e.preventDefault();}});
addEventListener('keyup',e=>{keys[e.code]=false;});
cv.addEventListener('pointerdown',e=>{drag.on=true;drag.x=e.clientX;drag.y=e.clientY;drag.dx=drag.dy=0;cv.setPointerCapture(e.pointerId);});
cv.addEventListener('pointermove',e=>{if(drag.on){drag.dx=Math.max(-1,Math.min(1,(e.clientX-drag.x)/90));drag.dy=Math.max(-1,Math.min(1,(e.clientY-drag.y)/90));}});
const up=()=>{drag.on=false;drag.dx=drag.dy=0;};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
function input(){const k=keys;let pitch=(k.ArrowDown||k.KeyS?1:0)-(k.ArrowUp||k.KeyW?1:0),roll=(k.ArrowRight||k.KeyD?1:0)-(k.ArrowLeft||k.KeyA?1:0);if(drag.on){pitch+=drag.dy;roll+=drag.dx;}
  return {pitch:Math.max(-1,Math.min(1,pitch)),roll:Math.max(-1,Math.min(1,roll)),yaw:(k.KeyE?1:0)-(k.KeyQ?1:0),throttle:+$('thr').value/100};}
let last=performance.now();
function frame(now){requestAnimationFrame(frame);const dt=Math.min(.1,(now-last)/1000);last=now;
  if(mode==='hangar'&&shown){turn+=dt*.4;const sh=new THREE.Box3().setFromObject(shown),d=Math.max(9,sh.getSize(new THREE.Vector3()).length()*1.1);
    camera.position.set(Math.sin(turn)*d,d*.35,Math.cos(turn)*d);camera.lookAt(0,0,0);for(const p of shown.userData.props)p.group.rotateOnAxis(p.axis,dt*9);}
  if(mode==='fly'&&me){if(!me.crashed){const n=Math.ceil(dt/(1/120));for(let i=0;i<n;i++)me.step(dt/n,input(),()=>0);}
    me.model.position.copy(me.pos);me.model.quaternion.copy(me.quat);for(const p of me.model.userData.props)p.group.rotateOnAxis(p.axis,dt*(8+30*me.throttle));
    const back=new THREE.Vector3(0,nose?1.2:5,nose?-3:26).applyQuaternion(me.quat);camera.position.copy(me.pos).add(back);camera.quaternion.copy(me.quat);if(!nose)camera.lookAt(me.pos.clone().add(new THREE.Vector3(0,2,0)));me.model.visible=!nose;
    $('hud').textContent=me.name+'  '+Math.round(me.speed/RabFlyPlane.MPH)+' mph  '+Math.round(me.pos.y/RabAces.FOOT)+' ft  throttle '+Math.round(me.throttle*100)+(me.crashed?'\nDown. Hangar to fly again.':'');}
  if(mode!=='none')renderer.render(scene,camera);}
requestAnimationFrame(frame);
window.RabAcesPage={fly,hangar,state:()=>({mode,objects:world?world.count:0,pos:me?me.pos.toArray():null,speed:me?me.speed:0})};
})();
