/* Rabblings Engine: Aces Over Europe, the page. Our own code.
   The player's own copy is read in the page (aoefiles.js); nothing of the game is stored or sent anywhere.
   A hangar to look at each aircraft, then over the game's own map: a dogfight against one or two of the other side
   (flight/fight.js), free flight, or Free move. The plane is the shared one (flight/plane.js) with the game's own top
   speed and climb for each aircraft and, from its flight model, how fast it rolls and turns (our reading of the file).
   Views: outside, or from the seat with the game's own cockpit and working dials (aoepit.js; the five bombers without a cockpit of their own get a twin's panel from the game's pictures). Controls are the shared ones (flight/controls.js):
   keys, a gamepad, or touch with buttons. Missions (aoemission.js): the game's 28 historical missions and sweeps, scrambles, intercepts, escorts and ground strikes
   made from the game's own places, briefed and debriefed in its own sentences. Sound (aoesound.js): the game's own engines,
   guns, hits, blasts and songs on an AdLib chip of our own, after the first click or tap. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
let SND=null,gestured=false,FILES=null,PAL=null,SHADES=null,AC=[],TARGETS=[],mode='none',MD=null,MIS=null,mission=null,extras=[];
const GERMAN=new Set(['ME_109G','ME_109K','FW_190A','FW_190F','FW_190D','JU_88','ME_262','ARADO']),SIDE=a=>GERMAN.has(a.id)?'german':'allied';
const SIGHT=a=>GERMAN.has(a.id)?'sightg.bmp':/^(P51|P38_J|P47|B2|B17)/.test(a.id)?'sightus.bmp':'sighte.bmp';
async function take(o){try{$('loadmsg').textContent='Reading the game...';
  const vols=[];for(const n of ['INTRO1.DYN','SHELL1.DYN','COMMON1.DYN','SIM2.DYN','SIM1.DYN']){const f=o.files.get(n);if(f)vols.push(RabAces.dyn(new Uint8Array(await f.arrayBuffer())));}
  FILES=RabAces.layers(vols);for(const n of ['aces.pal','shades.dat','pltext0.dat','aw1.tbl','aw1.wd3','aw1.mbl'])if(!FILES.get(n))throw new Error(n.toUpperCase()+' was not found in the game\'s archives.');
  PAL=RabAces.palette(FILES.get('aces.pal'));SHADES=RabAces.shades(FILES.get('shades.dat'));AC=RabAces.aircraft(FILES.get('pltext0.dat')).filter(a=>a.id&&FILES.has(a.id.toLowerCase()+'.tbl'));
  for(const a of AC){const f=FILES.get(a.id.toLowerCase()+'.fmd');if(f)try{a.fm=RabAces.flightModel(f);}catch(e){}}
  try{TARGETS=RabAces.targets(FILES.get('target.1'));}catch(e){TARGETS=[];}
  /* sound: aces/aoesound.js; it starts on the click that opened the hangar, or the next one */
  try{if(window.RabAcesSound){SND=RabAcesSound.create(FILES);soundUi();if(gestured)SND.unlock();}}catch(e){console.warn(e);SND=null;}
  /* missions: aces/aoemission.js */
  if(window.RabAcesMission){MD=RabAcesMission.load(FILES);if(!MIS)MIS=RabAcesMission.install({flybar:$('flybar'),mission:$('mission'),again:()=>fly(),back:()=>hangar(),onChange:()=>{if(mode!=='hangar')return;/* a historical mission shows the aircraft it is flown in */if($('mission').value==='hist'&&MD&&MIS){const m=MD.missions[MIS.hist],i=AC.findIndex(b=>m&&m.player&&b.id===m.player.id);if(i>=0)$('plane').value=String(i);}show();}});}
  hangar();if(MIS)MIS.list(MD);$('load').style.display='none';}
 catch(e){console.error(e);$('loadmsg').textContent=e.message;}}
RabLoad.create({box:$('loadbox'),game:'acesovereurope',discs:true,discSkip:/^INSTALL\/(FRENCH|GERMAN|ITALIAN|SPANISH)\//i,how:window.RabAcesLook&&RabAcesLook.how?{mode:()=>RabAcesLook.how.mode(),set:v=>RabAcesLook.how.all(v)}:null,start:'Open the hangar',accept:'.dyn,.zip',mods:false,modsNote:'This game does not read mods yet.',
 about:{status:'Early: every aircraft as the game shaped and coloured it, over the game\'s own map. The game\'s historical missions, sweeps, scrambles, intercepts, escorts and ground strikes, dogfights, free flight and Free move; the game\'s own sounds and music, as its AdLib card played them; the flying is ours, not the game\'s yet.',bring:'Your installed Aces Over Europe: the game\'s folder, or a zip of it.'},
 titles:[{id:'aoe',name:'Aces Over Europe',needs:['SIM1.DYN','SIM2.DYN','COMMON1.DYN','SHELL1.DYN'],note:'Choose the game\'s folder, the one holding SIM1.DYN.'}],onStart:take});

const cv=$('view'),renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true});renderer.setPixelRatio(Math.min(2,devicePixelRatio||1));
if('outputEncoding' in renderer&&THREE.sRGBEncoding)renderer.outputEncoding=THREE.sRGBEncoding;
const scene=new THREE.Scene(),SKY=new THREE.Color(0x8fb0d4);scene.background=SKY;
const camera=new THREE.PerspectiveCamera(55,1,.5,400000);
scene.add(new THREE.HemisphereLight(0xdde8ff,0x55503c,.8));const sun=new THREE.DirectionalLight(0xfff2dc,.75);sun.position.set(300,600,400);scene.add(sun);
function fit(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}addEventListener('resize',fit);fit();
const model=(a,level)=>{const g=RabAcesModel.build(THREE,RabAces.table(FILES.get(a.id.toLowerCase()+'.tbl')).shape(0),{pal:PAL,shades:SHADES,level});g.userData.acesPlane=true;return g;};   /* acesPlane: aoelook.js gives it the Rabblings look */
const spec=a=>({top:a.top||300,cruise:(a.top||300)*.75,climb:a.climb||900,roll:a.fm?a.fm.roll/85:1,pitch:a.fm?a.fm.turn/23:1});   /* 1 is an ordinary fighter: 85 degrees a second of roll, 23 of turn */
const C=RabFlyControls.create({stick:$('stick'),throttle:$('thr'),fire:$('firebtn'),up:$('upb'),down:$('downb')});
if(window.RabSticks)RabSticks.keys({view:'KeyC',pause:'KeyP',menu:'Escape',rabmenu:'F10'});   /* the controller's other buttons press these keys (ui/sticks.js, docs/CONTROLLERS.md) */

/* ---------- the hangar ---------- */
const stage=new THREE.Group();scene.add(stage);let shown=null,turn=0;
function show(){if(shown)stage.remove(shown);const a=AC[+$('plane').value];shown=model(a,+$('detail').value);stage.add(shown);
  $('info').textContent=a.role+' · '+a.maker+' · '+a.date+'\n'+a.top+' mph · '+(a.climb?a.climb+' ft a minute':a.climbText)+' · span '+a.span+' ft'+(MIS&&MD&&MIS.info(MD)?'\n\n'+MIS.info(MD):'');$('info').style.whiteSpace='pre-wrap';}
function hangar(){mode='hangar';if(SND){SND.engine(null);SND.music('AOEMENUS');}document.body.classList.remove('bare');$('bar').hidden=false;$('flybar').hidden=true;$('thr').hidden=true;$('touch').hidden=true;$('sight').hidden=true;$('pit').hidden=true;$('hud').textContent='';stage.visible=true;scene.fog=null;
  if(world)world.group.visible=false;if(me&&me.model)me.model.visible=false;endFight();if(MIS)MIS.hide();paused=false;
  if(!$('plane').options.length){AC.forEach((a,i)=>{const op=document.createElement('option');op.value=i;op.textContent=a.id.replace(/_/g,' ');$('plane').appendChild(op);});$('plane').value=String(Math.max(0,AC.findIndex(a=>a.id==='SPIT_IX')));}
  show();}
$('plane').onchange=show;$('detail').onchange=show;

/* ---------- the map ---------- */
let world=null,me=null,view='chase',paused=false,fight=null,foes=[],free=false;
function buildWorld(side,plan){const tab=RabAces.table(FILES.get('aw1.tbl')),tpl=RabAces.templates(FILES.get('aw1.mbl')),W=RabAces.world(FILES.get('aw1.wd3'));
  /* over one of our side's own airfields: the game's own list of places names them (Airbase in Britain, Airdrome on the Continent) */
  const fields=TARGETS.filter(t=>side==='german'?/Airdrome/.test(t.name)&&t.x>-120000:/Airbase/.test(t.name)),base=plan?plan.base:fields.length?fields[Math.floor(Math.random()*fields.length)]:(W.places.find(p=>p.type<2)||{x:0,y:0,name:''});
  /* a mission's map covers every place it goes to, with 60 km about them; its objects stand within 20 km of each */
  const R=plan?60000:120000,F=plan?plan.focus.concat([base]):[base],bb=[Math.min(...F.map(p=>p.x))-R,Math.min(...F.map(p=>p.y))-R,Math.max(...F.map(p=>p.x))+R,Math.max(...F.map(p=>p.y))+R];
  const G=RabAces.ground(W,tab,tpl,{pal:PAL,THREE,cell:2000,chunk:8,size:128,bounds:bb}),near=it=>plan?F.some(p=>Math.hypot(it.x-p.x,it.y-p.y)<20000):Math.hypot(it.x-base.x,it.y-base.y)<=60000;
  /* the shared ground in pieces (flight/land.js): pieces near enough are drawn, a few draws in all; unlit, the ground's colours as the game's palette has them */
  const land=RabFlyLand.build(THREE,Object.assign({},G,{chunk:G.chunkLand,unlit:true,skirt:0,alpha:true})),group=new THREE.Group();land.group.position.set(G.origin[0],0,-G.origin[1]);group.add(land.group);land.runways=RabAces.runways?RabAces.runways(G):[];
  const made=new Map(),stand=[];let count=0;
  for(const it of G.hills){if(!near(it))continue;let g=made.get(it.shape);if(g===undefined){let sh=null;try{sh=tab.shape(it.shape);}catch(e){}g=sh&&sh.levels.length?RabAcesModel.build(THREE,sh,{pal:PAL,shades:SHADES}):null;made.set(it.shape,g);}
    if(!g)continue;const c=g.clone();c.position.set(it.x,it.z,-it.y);c.rotation.y=it.heading*Math.PI/180;group.add(c);count++;
    const sh=tab.shape(it.shape);if(sh&&sh.max)stand.push({x:it.x,y:it.y,z:it.z,name:sh.name,r:Math.max(sh.max[0]-sh.min[0],sh.max[1]-sh.min[1])*sh.unit*.5,h:(sh.max[2]-sh.min[2])*sh.unit,hide(){c.scale.y=.12;}});}
  scene.add(group);return {group,land,base,count,side,plan:plan||null,stand};}
function dispose(g){g.traverse(o=>{if(o.geometry)o.geometry.dispose();const all=new Set([].concat(o.material||[])),L=o.userData&&o.userData.look;if(L)for(const k of ['classic','phong'])if(L[k])all.add(L[k]);   /* every look a mesh keeps, not just the one in use */
  for(const m of all){if(m.map)m.map.dispose();m.dispose();}});}
function endFight(){if(mission){mission.end();mission=null;}for(const x of extras){scene.remove(x);dispose(x);}extras=[];if(fight){fight.clear();fight=null;}for(const f of foes){scene.remove(f.model);dispose(f.model);}foes=[];}
function sight(a){const el=$('sight');try{const p=RabAces.pictures(FILES.get(SIGHT(a)))[0],ctx=el.getContext('2d');el.width=p.w;el.height=p.h;const im=ctx.createImageData(p.w,p.h);
   for(let i=0;i<p.w*p.h;i++){const c=p.px[i];im.data[i*4]=PAL[c*4];im.data[i*4+1]=PAL[c*4+1];im.data[i*4+2]=PAL[c*4+2];im.data[i*4+3]=c?255:0;}ctx.putImageData(im,0,0);
   const k=Math.max(1,Math.round(innerHeight/200));el.style.width=p.w*k+'px';el.style.height=p.h*k+'px';return true;}catch(e){return false;}}
let hasSight=false,pit={ok:false},lastY=0,climb=0;
function fly(){let a=AC[+$('plane').value];const kind=$('mission').value;let side=SIDE(a),plan=null;$('hud').textContent='Building the map...';
  if(MIS)MIS.hide();
  if(window.RabAcesMission&&MD&&RabAcesMission.wants(kind)){plan=RabAcesMission.plan(MD,{kind,side,myId:a.id,hist:MIS?MIS.hist:0,target:MIS?MIS.target:0});
    /* a historical mission sets the aircraft and the side */
    if(plan&&plan.kind==='hist'){const i=AC.findIndex(b=>b.id===plan.myId);if(i>=0){a=AC[i];$('plane').value=String(i);side=plan.side;}else plan=null;}
    if(!plan){$('hud').textContent='';$('info').textContent='This mission could not be set up from these files.';return;}}
  if(plan||!world||world.plan||world.side!==side){if(world){scene.remove(world.group);if(world.land){if(world.land.group.parent)world.land.group.parent.remove(world.land.group);for(const P of world.land.pages||[])if(P.texture)P.texture.dispose();}dispose(world.group);}world=buildWorld(side,plan);}
  if(SND)SND.music(null);heard=null;
  mode='fly';paused=false;$('pauseb').classList.remove('on');document.body.classList.remove('bare');$('bar').hidden=true;$('flybar').hidden=false;$('thr').hidden=false;$('info').textContent='';stage.visible=false;world.group.visible=true;
  scene.fog=new THREE.Fog(SKY.getHex(),20000,110000);endFight();
  if(me&&me.model){scene.remove(me.model);dispose(me.model);}me=RabFlyPlane.plane(spec(a));me.model=model(a,3);scene.add(me.model);
  me.pos=new THREE.Vector3(world.base.x,900,-world.base.y);me.quat=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),side==='german'?Math.PI/2:-Math.PI/2);me.name=a.id.replace(/_/g,' ');me.where=world.base.name||'';
  free=kind==='move';if(free){C.aim(me);me.speed=0;}$('upb').hidden=$('downb').hidden=!free;$('touch').hidden=!matchMedia('(pointer:coarse)').matches;pit=RabAcesPit.create($('pit'),FILES,a.id);hasSight=!pit.ok&&sight(a);lastY=me.pos.y;climb=0;
  fight=RabFlyFight.create(THREE,scene,{heightAt:()=>0,realism:REAL?REAL.load('acesovereurope'):null});const mine=fight.addPlane(me,{side,name:me.name});mine.ownStep=true;
  if(kind.startsWith('dog')){/* fighters of the other side, a mile ahead and coming the other way */
    const pool=AC.filter(b=>SIDE(b)!==side&&b.climb&&/FIGHTER/.test(b.role||'')&&b.crew===1),nfoe=kind==='dog2'?2:1;
    for(let i=0;i<nfoe&&pool.length;i++){const b=pool[Math.floor(Math.random()*pool.length)],pl=RabFlyPlane.plane(spec(b)),fw=new THREE.Vector3(0,0,-1).applyQuaternion(me.quat),rt=new THREE.Vector3(1,0,0).applyQuaternion(me.quat);
      pl.pos=me.pos.clone().addScaledVector(fw,1600).addScaledVector(rt,(i?1:-1)*120);pl.pos.y+=i?40:-30;pl.quat=me.quat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI));
      const g=model(b,2);scene.add(g);foes.push({model:g});fight.addPlane(pl,{side:SIDE(b),model:g,ai:true,name:b.id.replace(/_/g,' ')});}}
  if(plan){/* a plane flown by the shared AI, a ship or a vehicle set on the map, and the map's own objects about a place */
    const spawn=(id,o)=>{const b=AC.find(x=>x.id===id);if(!b)return null;const pl=RabFlyPlane.plane(spec(b));pl.pos=o.pos.clone();pl.quat=o.quat.clone();const g=model(b,2);scene.add(g);foes.push({model:g});return fight.addPlane(pl,Object.assign({},o,{model:g,ai:true,name:b.id.replace(/_/g,' ')}));};
    const addModel=(name,x,y,heading)=>{const t=FILES.get(name+'.tbl');if(!t)return null;let sh=null;try{sh=RabAces.table(t).shape(0);}catch(e){}if(!sh||!sh.levels.length)return null;const g=RabAcesModel.build(THREE,sh,{pal:PAL,shades:SHADES});g.position.set(x,0,-y);g.rotation.y=heading*Math.PI/180;scene.add(g);extras.push(g);
      return {r:sh.max?Math.max(sh.max[0]-sh.min[0],sh.max[1]-sh.min[1])*sh.unit*.5:5,h:sh.max?(sh.max[2]-sh.min[2])*sh.unit:3,hide(){g.scale.y=.2;}};};
    const objectsNear=(x,y,r)=>world.stand.filter(o=>Math.hypot(o.x-x,o.y-y)<r);
    mission=RabAcesMission.start({THREE,scene,fight,me:mine,plan,data:MD,heightAt:()=>0,spawn,addModel,objectsNear,ui:MIS});me.where=plan.base.name||'';lastY=me.pos.y;
    if(MIS)MIS.show(mission,v=>{paused=v;});}
  camera.position.set(me.pos.x,me.pos.y+3,me.pos.z+15);}
$('fly').onclick=fly;$('back').onclick=hangar;$('again').onclick=fly;$('viewb').onclick=()=>{view=view==='chase'?'cockpit':'chase';};
const pause=()=>{paused=!paused;$('pauseb').classList.toggle('on',paused);},hide=()=>document.body.classList.toggle('bare');$('pauseb').onclick=pause;$('hideb').onclick=hide;$('unhide').onclick=hide;
addEventListener('keydown',e=>{if(mode!=='fly')return;if(e.code==='Space'||/^Arrow/.test(e.code)){e.preventDefault();if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();}
  if(e.code==='KeyC')view=view==='chase'?'cockpit':'chase';if(e.code==='KeyP')pause();if(e.code==='KeyH')hide();if(e.code==='KeyR'&&!free)fly();if(e.code==='Escape')hangar();});
{let drag=null;cv.addEventListener('pointerdown',e=>{if(free&&mode==='fly'&&e.pointerType==='mouse')drag=[e.clientX,e.clientY];});addEventListener('pointerup',()=>{drag=null;});
 addEventListener('pointermove',e=>{if(!drag)return;C.look(e.clientX-drag[0],e.clientY-drag[1]);drag=[e.clientX,e.clientY];});}
const tmp=new THREE.Vector3();
function flyStep(dt){if(!me)return;
  if(free){if(!paused)C.free(dt,me,()=>0);}
  else if(!paused&&!me.crashed&&!(fight&&fight.planes[0].dead)){const n=Math.ceil(dt/(1/120));for(let i=0;i<n;i++){const inp=C.input(dt/n);me.step(dt/n,inp,()=>0);if(fight)fight.step(dt/n,C.firing(),inp);}if(mission)mission.step(dt);if(window.RabSticks)RabSticks.feel({firing:C.firing(),hp:fight&&fight.planes[0].hp});   /* Rumble, if the player turned it on (ui/sticks.js) */}
  me.model.position.copy(me.pos);me.model.quaternion.copy(me.quat);const spin=dt*(8+30*me.throttle);for(const p of me.model.userData.props)p.group.rotateOnAxis(p.axis,spin);for(const f of foes)for(const p of f.model.userData.props)p.group.rotateOnAxis(p.axis,dt*30);
  if(view==='cockpit'){me.model.visible=false;camera.position.copy(me.pos).add(tmp.set(0,.9,-1.5).applyQuaternion(me.quat));camera.quaternion.copy(me.quat);}
  else{me.model.visible=true;tmp.set(0,3.2,17).applyQuaternion(me.quat).add(me.pos);camera.position.lerp(tmp,1-Math.pow(.02,dt));if(camera.position.y<2)camera.position.y=2;camera.lookAt(me.pos);}
  const inPit=view==='cockpit'&&!document.body.classList.contains('bare');$('sight').hidden=!(inPit&&hasSight);$('pit').hidden=!(inPit&&pit.ok);
  if(dt>0&&!paused){climb+=((me.pos.y-lastY)/dt/RabAces.FOOT*60-climb)*Math.min(1,dt*3);lastY=me.pos.y;}
  if(inPit&&pit.ok)pit.draw({mph:me.speed/RabFlyPlane.MPH,feet:me.pos.y/RabAces.FOOT,climb,throttle:me.throttle,fuel:1});
  const fwd=tmp.set(0,0,-1).applyQuaternion(me.quat),hd=(Math.atan2(fwd.x,-fwd.z)*180/Math.PI+360)%360;
  $('hud').textContent=me.name+(me.where?'   from '+me.where:'')+'\nSpeed '+Math.round(me.speed/RabFlyPlane.MPH)+' mph   Height '+Math.round(me.pos.y/RabAces.FOOT)+' ft\nThrottle '+Math.round(me.throttle*100)+'%   Heading '+Math.round(hd)+'°'+(free?'   Free move':me.speed<me.vstall?'   STALL':'')+(paused?'   Paused':'')+(me.crashed?'\nCrashed. Again to fly again.':'')+(mission?'\nDamage '+Math.round((24-fight.planes[0].hp)/24*100)+'%   Kills '+fight.kills+'\n'+mission.line():fight&&fight.planes.length>1?'\n'+fightLine():'');
  $('again').hidden=!(me.crashed||(mission?mission.over:fight&&fight.over));listen(dt);}
/* ---------- what is heard in flight: the engine, and the guns, hits, blasts and bombs as the fight has them ---------- */
let heard=null;
function listen(dt){if(!SND||!SND.started||!fight)return;const mine=fight.planes[0],a=AC[+$('plane').value];
  if(!heard)heard={seen:new WeakSet(),hp:mine.hp,hits:mine.hits||0,dead:new Set(),dropped:0,falls:[],over:'',crashed:false,gunT:0,egunT:0};const H=heard;
  const down=me.crashed||mine.dead;SND.engine(paused||down||free?null:a,{throttle:me.throttle,speed:me.speed/((a.top||300)*RabFlyPlane.MPH),inside:view==='cockpit'});
  if(paused)return;H.gunT-=dt;H.egunT-=dt;let mineShot=false,theirs=Infinity;
  for(const b of fight.bullets){if(H.seen.has(b))continue;H.seen.add(b);if(b.from===mine)mineShot=true;else theirs=Math.min(theirs,b.pos.distanceTo(me.pos));}
  if(mineShot&&H.gunT<=0){SND.effect('MACHGUN',.9);H.gunT=.09;}
  if(theirs<900&&H.egunT<=0){SND.effect('ENEMY GUN',Math.max(.25,1-theirs/900));H.egunT=.12;}
  if(mine.hp<H.hp&&!mine.dead)SND.effect('RICOCHET1',1);H.hp=mine.hp;
  if((mine.hits||0)>H.hits)SND.effect('RICOCH3-CS',.45);H.hits=mine.hits||0;
  for(const q of fight.planes){if(!q.dead||H.dead.has(q))continue;H.dead.add(q);const d=q.p.pos.distanceTo(me.pos);
    if(q===mine)SND.effect('BIGEXP-CS',1);else if(d<4000)SND.effect(d<1200?'BIGEXP-CS':'ENEMEXP-CS',Math.max(.3,1-d/4000));}
  /* bombs: away as one leaves, and its blast when it would reach the ground */
  if(mission&&mission.ground&&mission.ground.tally){const t=mission.ground.tally(mine);if(t.dropped>H.dropped){SND.effect('BOMBREL2',1);H.falls.push(Math.sqrt(2*Math.max(5,me.pos.y)/9.81));}H.dropped=t.dropped;}
  for(let i=H.falls.length-1;i>=0;i--){H.falls[i]-=dt;if(H.falls[i]<=0){H.falls.splice(i,1);SND.effect('ENEMEXP-CS',.8);}}
  /* the game's own tunes for the end: shot down, crashed, or the fight won */
  const over=mission?(mission.over?(down?'lost':'won'):''):fight.over;
  if(me.crashed&&!H.crashed){H.crashed=true;if(!mine.dead||!H.over)SND.music('SIMCRSH');}
  if(over&&over!==H.over){H.over=over;if(over==='won')SND.music('MEDALS');else if(!me.crashed)SND.music('SIMKILL');}}
/* ---------- the sound buttons: Sound (all on or off), Music, and the volume ---------- */
function soundUi(){if(!SND||!SND.ok||$('sndb'))return;
  const btn=(id,label,title)=>{const b=document.createElement('button');b.id=id;b.textContent=label;b.title=title;b.className='on';return b;};
  const s1=btn('sndb','Sound','Sound on or off (M)'),s2=btn('sndb2','Sound','Sound on or off (M)'),mu=btn('musb','Music','The game\'s music on or off'),vol=document.createElement('input');
  vol.id='vol';vol.type='range';vol.min=0;vol.max=100;vol.value=Math.round(SND.volume*100);vol.title='Volume';
  const sync=()=>{for(const b of [s1,s2])b.classList.toggle('on',SND.on);mu.classList.toggle('on',SND.musicOn);};
  const flip=()=>{SND.unlock();SND.on=!SND.on;sync();};s1.onclick=flip;s2.onclick=flip;mu.onclick=()=>{SND.unlock();SND.musicOn=!SND.musicOn;sync();};
  vol.oninput=()=>{SND.unlock();SND.volume=vol.value/100;};
  /* the buttons are not put up: Sound, Music and Volume are set in the Rabblings menu (below); M still turns the sound on or off */
  addEventListener('keydown',e=>{if(e.code==='KeyM'&&!(document.activeElement&&/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)&&document.activeElement.type!=='range'))flip();});
  /* the game's own click for the buttons of the bars */
  for(const bar of [$('bar'),$('flybar')])bar.addEventListener('click',e=>{if(e.target.tagName==='BUTTON'&&e.target!==s1&&e.target!==s2)SND.effect('SELECT/TAB',.8);});}
/* the browser lets sound start only after a click, a tap or a key */
for(const ev of ['pointerdown','keydown'])addEventListener(ev,()=>{gestured=true;if(SND)SND.unlock();},{capture:true});
function fightLine(){const up=fight.planes.filter(q=>q.ai&&!q.dead).length,mine=fight.planes[0];let near=null,nd=1e9;for(const q of fight.planes)if(q.ai&&!q.dead){const d=q.p.pos.distanceTo(me.pos);if(d<nd){nd=d;near=q;}}
  return 'Damage '+Math.round((24-mine.hp)/24*100)+'%   Kills '+fight.kills+'   Enemies up '+up+(near?'   Nearest: '+near.name+' '+Math.round(nd)+' m':'')+(fight.over==='won'?'\nAll down. Well flown. Again for another fight.':fight.over==='lost'?'\nShot down. Again to fly again.':'');}
let last=0;
/* Realism: the player's own difficulty, on the hangar bar (flight/realism.js; our own figures until the game's are read); the view's blackouts, glare and readout */
const REAL=window.RabFlyRealism||null,RVIEW=REAL?REAL.overlay(document,{after:renderer.domElement}):null,sunDir=new THREE.Vector3();if(REAL)REAL.button($('bar'),{game:'acesovereurope'});
function frame(now){requestAnimationFrame(frame);const dt=Math.min(.05,(now-last)/1000||0);last=now;
  if(mode==='hangar'&&shown){turn+=dt*.4;const d=Math.max(9,new THREE.Box3().setFromObject(shown).getSize(tmp).length()*1.1);
    camera.position.set(Math.sin(turn)*d,d*.35,Math.cos(turn)*d);camera.lookAt(0,0,0);for(const p of shown.userData.props)p.group.rotateOnAxis(p.axis,dt*9);}
  if(mode==='fly')flyStep(dt);
  /* the ground's pieces kept up with the camera, the sky, light, haze, the aircraft's look and the effects (aoelook.js), between frames */
  if(mode!=='none'&&window.RabAcesLook)RabAcesLook.frame(renderer,scene,camera,mode==='fly'&&world?world.land:null,{fight:mode==='fly'?fight:null,paused,pal:PAL});
  if(mode!=='none')renderer.render(scene,camera);
  if(RVIEW)RVIEW.update(mode==='fly'&&fight?{fight,camera,sun:sunDir.copy(sun.position).normalize()}:{});}
requestAnimationFrame(frame);
/* the Rabblings menu (ui/menu.js): the corner badge and F10. The hangar is ours (the game's own menus are not drawn yet), so the way
   in is the badge; every setting of ours is here: the look's slider and options, the sky's weather and low clouds, Quality,
   Sound, Music, Volume and the stick. The look, Quality, Sky and Clouds buttons of the shared flight parts are kept out of the bar */
const L=()=>window.RabAcesLook,RMENU=window.RabMenu?RabMenu.create({game:'acesovereurope',title:'Aces Over Europe',fade:true,how:L()?L().how:null,
  realism:REAL&&REAL.menu?REAL.menu({game:'acesovereurope',apply:s=>{if(fight)fight.realism=s;}}):null,   /* the player's difficulty, its own tab: never on the look's slider */
  pause(){RMENU.was=paused;paused=true;RabClock.pause();if(SND)SND.hold(true);},resume(){RabClock.resume();if(SND)SND.hold(false);paused=!!RMENU.was;$('pauseb').classList.toggle('on',paused);},
  settings:[{id:'weather',tab:'how',under:'sky',label:'Weather',type:'choice',options:[['clear','Clear'],['overcast','Overcast'],['evening','Evening']],get:()=>L().sky.get(),set:v=>L().sky.set(v),def:'clear',turns:()=>'r',note:'The weather in the Rabblings sky.'},
    {id:'cumulus',tab:'how',under:'sky',label:'Low clouds',type:'toggle',get:()=>L().sky.cumulus?L().sky.cumulus():true,set:v=>{if(L().sky.cumulus)L().sky.cumulus(!!v);},def:true,turns:v=>v?'r':null,note:'Heaped clouds below the cloud deck, which you can fly through. Off is quicker on slow phones.'},
    {id:'stick',tab:'controls',label:'Stick',type:'action',button:'Set up',act:()=>{if(window.RabSticks)RabSticks.open();},note:'Set up a joystick, a stick and throttle, or a gamepad.'},
    {id:'sound',tab:'sound',label:'Sound',type:'toggle',get:()=>!SND||SND.on!==false,set:v=>{if(SND){SND.unlock&&SND.unlock();SND.on=!!v;}},def:true,note:'The game\'s own sounds (M).'},
    {id:'music',tab:'sound',label:'Music',type:'toggle',get:()=>!SND||SND.musicOn!==false,set:v=>{if(SND){SND.unlock&&SND.unlock();SND.musicOn=!!v;}},def:true,note:'The game\'s own music.'},
    {id:'volume',tab:'sound',label:'Volume',type:'range',min:0,max:100,step:5,get:()=>Math.round((SND&&SND.volume!=null?SND.volume:.7)*100),set:v=>{if(SND)SND.volume=v/100;},def:70,note:'How loud the sounds are.'},
    {id:'quality',tab:'sound',label:'Quality',type:'choice',options:[['low','Low'],['high','High']],get:()=>L()&&L().quality==='low'?'low':'high',set:v=>{if(L())L().quality=v;},note:'High: the sharpest picture. Low: quicker on phones and older computers.'}],
  ownMenu:null,leave(){location.href='../skies/index.html';}}):null;
window.RabAcesPage={get rmenu(){return RMENU;},get realismView(){return RVIEW;},fly,hangar,controls:C,renderer,scene,camera,get fight(){return fight;},get me(){return me;},get mission(){return mission;},get data(){return MD;},get world(){return world;},set paused(v){paused=!!v;},set view(v){view=v;},get sound(){return SND;},state:()=>({mode,objects:world?world.count:0,pos:me?me.pos.toArray():null,speed:me?me.speed:0,foes:foes.length,from:me?me.where:''})};
})();
