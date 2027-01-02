/* Rabblings Engine: Red Baron 3D, the page. Our own code.
   The player's own install is read in the page (rbfiles.js, rbted.js); nothing of the game is stored or sent anywhere.
   The hangar shows every aircraft with its own paint; Fly takes the chosen plane over one of the game's maps. */
(function(){
'use strict';
const $=id=>document.getElementById(id),Q=new URLSearchParams(location.search);
let ENDW=null,SKRULES=null,FILES=null,PAL=null,NAMES=[],MODEL=null,BY=null,SPECS=[],SETS={},MODDED=[],ALL=[],SHELL=null,SINGLE=null;let MODS=[];   /* the YAML mods of Step 2 (mod/mods.js): laid over the game's ruleset by redbaron/rbrules.js */
/* the hangar's choices, kept for next time where the browser lets us */
const keep={get(k,d){try{return localStorage.getItem('rb3d.'+k)||d;}catch(e){return d;}},set(k,v){try{localStorage.setItem('rb3d.'+k,v);}catch(e){}}};
const SKILL={novice:.15,veteran:.5,ace:.9};
/* ---------- realism: the shared standard (flight/realism.js) by the game's own places (rulesets/redbaron/realism.yaml) ----------
   kept on this device for this game; the Realism room's slider and options set it (rbrooms.js), the hangar's Flying and
   Enemy choices follow it both ways, a flight flies by it, the career's score modifier counts it */
const RLZ=window.RabFlyRealism||null,RGAME='redbaron3d';let RLY=null,REAL=null;
async function realismRules(){if(!RLY&&window.RabRBRules)RLY=await RabRBRules.realism(MODS);return RLY;}
function realismNow(){if(!RLZ)return null;if(!REAL){const K=window.RabOptions&&RabOptions.store?RabOptions.store(RGAME):null,had=K&&K.get('realism',null);
   REAL=RLZ.load(RGAME,RLY?{places:RLY.places,start:RLY.start}:{places:RLZ.PLACES,start:4});
   if(!had){const f=keep.get('feel',''),e=keep.get('foe','');if(f)REAL.model=f==='real'?'authentic':f==='mid'?'intermediate':'easy';if(SKILL[e]!==undefined)REAL.skill=SKILL[e];}}   /* a player of the older page keeps his Flying and Enemy */
  return REAL;}
function setRealism(s){if(!RLZ)return;REAL=RLZ.normal(s);RLZ.save(RGAME,REAL);realSync();if(fight&&mode==='fly')fight.realism=realismFlown(REAL);}   /* a flight under way flies by it from now (fight.js reads it every step) */
/* the Realism tab of the Rabblings menu (ui/menu.js by flight/realism.js menu): the game's own places, every setting on its own. Where a mission starts is its own affair (rbmission.js), not a setting */
function realismMenu(){if(!RLZ||!RLZ.menu)return null;const Y=()=>RLY||{};
  const M=RLZ.menu({game:RGAME,places:()=>RLY?RLY.places:RLZ.PLACES,keep:()=>RLY?RLY.keep:null,start:()=>RLY&&RLY.start!=null?RLY.start:4,
    set(s){const was=realismNow()?Object.assign({},realismNow()):{};setRealism(s);const now=realismNow()||{},later=[];
      if(mode==='fly'){if((was.model==='easy')!==(now.model==='easy'))later.push('the flight model\'s own figures');if(was.skill!==now.skill)later.push('Enemy skill');}
      return later.length?'Applied. From the next flight: '+later.join(', ')+'.':undefined;},
    off:(id,s)=>id==='torque'&&Y().torque_needs_authentic!==false&&s.model!=='authentic'?'Only with the Authentic flight model, as in the original.':
      id==='collisions'&&Y().invulnerable_no_collisions!==false&&s.vulnerable==='off'?'With Damage off nothing collides, as in the original.':null});
  M.score=s=>{const m=window.rb&&rb.realism&&rb.realism.modifier?rb.realism.modifier(s):null;return typeof m==='number'&&isFinite(m)?'Score '+Math.round(m*100)+'%.':'';};
  return M;}
/* the hangar's two quick choices, from the settings */
function realSync(){const S=realismNow();if(!S)return;const f=$('feel'),e=$('foe');if(f)f.value=S.model==='easy'?'easy':S.model==='intermediate'?'mid':'real';
  if(e){let b='veteran',bd=9;for(const [k,v] of Object.entries(SKILL))if(Math.abs(v-S.skill)<bd){bd=Math.abs(v-S.skill);b=k;}e.value=b;}}
/* what the flight flies by: the game ties Torque to the Authentic flight, and a plane that cannot be hurt does not collide (rulesets/redbaron/realism.yaml) */
function realismFlown(S){if(!S)return null;const o=Object.assign({},S),Y=RLY||{};if(Y.torque_needs_authentic!==false&&o.model!=='authentic')o.torque='off';if(Y.invulnerable_no_collisions!==false&&o.vulnerable==='off')o.collisions='off';return o;}
let RVIEW=null;const sunDir=new THREE.Vector3();   /* the view's blackouts, glare and readout: made once the canvas is (below) */
/* named from their own landmarks: map 0 holds Chalons, Epernay and Chateau Thierry; map 2 Toul and Bar le Duc */
const MAPS=[['BARON0.TED','The Marne'],['BARON1.TED','Flanders'],['BARON2.TED','Verdun'],['BARON3.TED','Alsace'],['BARON4.TED','The island']];
/* the loose files that replace archived ones: the program looks for a file loose (in Data, Data/Simpatch, Data/Shellpat,
   Data/3dpatch) before it opens the archives, so a patch or mod drops its own copies there. The same here: every file
   chosen in either step whose name is in one of the archives is read in that archive's file's place (RabRB.loose). The
   multiplayer server's own copies (Server/, Multi/) are not the game's search path and are left out. */
const STOCK_LOOSE=['OBJDAT.DAT'];   /* the one archived file the game's own install also keeps loose (the patch's copy): not a mod's */
async function looseOver(got,fromMods){RabRB.loose(null);const names=new Set(FILES.names());
  const sh=BY.get('RBSHELL.VOL');if(sh)try{const h=RabRB.volHead(new Uint8Array(await sh.slice(0,16).arrayBuffer()));for(const n of RabRB.volNames(new Uint8Array(await sh.slice(0,h).arrayBuffer())))names.add(n);}catch(e){}
  const cand=new Map(),skip=/(^|\/)(server|multi)\//i;
  for(const it of got.all||[]){const p=it.path.replace(/\\/g,'/'),n=p.split('/').pop().toLowerCase();if(!skip.test(p)&&!/\.vol$/.test(n)&&names.has(n))cand.set(n,it.file);}
  for(const [n,f] of fromMods){const k=n.toLowerCase();if(names.has(k)&&!/\.vol$/.test(k))cand.set(k,f);}
  const map=new Map();for(const [n,f] of cand)map.set(n,new Uint8Array(await f.arrayBuffer()));RabRB.loose(map);
  for(const n of map.keys()){const N=n.toUpperCase();if(!MODDED.includes(N)&&!STOCK_LOOSE.includes(N))MODDED.push(N);}
  return map.size;}
async function take(got){SND.reset();$('loadmsg').textContent='Reading your Red Baron 3D files...';
 try{BY=got.files;if(!BY.get('RB.VOL'))throw new Error('RB.VOL was not found. Choose the game\'s folder, or its Data folder.');
  /* a mod for Red Baron 3D is files that replace the game's (its own instructions say to unzip it over the game). Add the
     mod's zip or folder after the game's and its copies win: the last file of a name chosen is the one read. */
  const base=p=>p.replace(/\\/g,'/').split('/').pop().toUpperCase(),last=new Map();for(const it of got.all||[])last.set(base(it.path),it.file);
  MODS=got.mods||[];const fromMods=window.RabRBRules?RabRBRules.replacements(MODS):[];for(const [n,f] of fromMods)last.set(n,f);   /* a mod of the game's own kind loaded in Step 2: its files replace the game's just the same */
  const G=got.files,pick=n=>last.get(n)||G.get(n),modded=fromMods.map(x=>x[0]).filter((n,i,a)=>a.indexOf(n)===i);for(const it of got.all||[]){const n=base(it.path);if(G.get(n)&&G.get(n)!==last.get(n)&&!modded.includes(n))modded.push(n);}
  BY={get:n=>pick(n),has:n=>!!pick(n)};MODDED=modded;ALL=[...new Set([...last.keys()])];
  /* the program's own words for why a flight may end (its End Flight boxes, Baron.exe's dialogs 148 to 150), when the game's folder was chosen */
  ENDW=null;{const tp=BY.get('TPREF.DAT');   /* (game) the End Flight box's words: tpref.dat 2000 to 2006; without that file, the program's own boxes */
   if(tp&&window.RabRBCampaign)tp.arrayBuffer().then(a=>{const m=RabRBCampaign.strings(new Uint8Array(a)),w={};['landed','damaged','died','complete','incomplete','hostile','bailed'].forEach((k,i)=>{const t=m.get(2000+i);if(t)w[k]=[t.replace(/\s+/g,' ').trim()];});if(Object.keys(w).length)ENDW=Object.assign({},ENDW,w);}).catch(()=>{});
   const ex=BY.get('BARON.EXE');if(ex)ex.arrayBuffer().then(a=>{const b=new Uint8Array(a);ENDW=Object.assign({landed:RabRB.dialogWords(b,148),died:RabRB.dialogWords(b,149),damaged:RabRB.dialogWords(b,150)},ENDW);}).catch(()=>{});}
  const read=async n=>{const f=pick(n);return f?new Uint8Array(await f.arrayBuffer()):null;};
  /* the archives in the game's order: the main one, then lowres.vol (where patches put new planes, paint and sounds), then the 3D patch */
  const vols=[RabRB.vol(await read('RB.VOL'))];LOWRES=null;for(const n of ['LOWRES.VOL','3DPATCH.VOL'])if(pick(n)){const v=RabRB.vol(await read(n));vols.push(v);if(n==='LOWRES.VOL')LOWRES=v;}
  if(pick('LOWRES.VOL')&&!MODDED.includes('LOWRES.VOL'))MODDED.push('LOWRES.VOL');
  FILES=RabRB.layers(vols);VOLS=vols;SEASONED.clear();await looseOver(got,fromMods);
  for(const n of ['summer.pal','pnames.dat'])if(!FILES.get(n))throw new Error(n+' was not found in RB.VOL.');PAL=RabRB.palette(FILES.get('summer.pal'));NAMES=RabRB.planeNames(FILES.get('pnames.dat'));
  /* the game's two flight models, as its own Easy and Authentic settings pair them: FMPARAMS with ACSPECS, and FMPARAM3 with
     ACSPECS3. Either stands in for the other if the copy has only one. */
  const ac=await read('ACSPECS.DAT'),ac3=await read('ACSPECS3.DAT'),fm=await read('FMPARAMS.DAT'),fm3=await read('FMPARAM3.DAT');
  const easy=(ac||ac3)?RabRBFly.flightSpecs(ac||ac3,fm||fm3,FILES):[],real=(ac3||ac)?RabRBFly.flightSpecs(fm3?(ac3||ac):(ac||ac3),fm3||fm,FILES):[];SETS={easy,real};SPECS=real;
  if(window.RabRBShell&&RabRBShell.cover)RabRBShell.cover(BY);   /* black until the game's own start is up: our hangar is not seen first */
  hangar();$('load').style.display='none';if(window.RabRBShell)SHELL=await RabRBShell.start({by:BY,rb:window.rb,names:()=>ALL});}   /* the films and the main menu, when RBSHELL.VOL is there: rbshell.js */
 catch(e){console.error(e);const c=$('rbcover');if(c)c.remove();$('loadmsg').textContent=e.message;}}
if(window.RabRBRules)RabRBRules.load().catch(()=>{});   /* the ruleset's version, for the mod step's checks; a failure is said when the career opens */
RabLoad.create({box:$('loadbox'),game:'redbaron3d',discs:true,discSkip:/^INSTALL\/(FRENCH|GERMAN|ITALIAN|SPANISH)\//i,rules:['redbaron'],how:{mode:()=>RabRBLook.how.mode(),set:v=>RabRBLook.how.all(v)},start:'Open the hangar',accept:'.vol,.ted,.dat,.zip,.flc,.avi,.wav,.bmp,.pal,.dts,.dml,.pba,.pab,.dib,.pft,.afl,.txt,.mis,.dsc,.spl,.yaml',ruleset:window.RabRBRules?RabRBRules.ruleset:null,
 about:{status:'Early: every aircraft in its own paint, over the game\'s own maps. Free flight, dogfights, and missions from the game\'s own squadrons, aces and front line; the flying is ours, not the game\'s yet.',buy:{label:'GOG',href:'https://www.gog.com/en/game/red_baron_pack'},bring:'Your installed Red Baron 3D (the GOG release works): the game\'s folder, or its Data folder.'},
 titles:[{id:'rb3d',name:'Red Baron 3D',needs:['RB.VOL','ACSPECS.DAT','BARON0.TED',['3DPATCH.VOL']],note:'Install the game, then choose its folder or its Data folder. A mod made for the game itself is added after it, here or in Step 2: its files replace the game\'s.'}],onStart:take});

/* ---------- one renderer for the hangar and the sky ---------- */
const cv=$('view'),renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true});renderer.setPixelRatio(Math.min(2,devicePixelRatio||1));
RVIEW=RLZ?RLZ.overlay(document,{after:renderer.domElement}):null;
if('outputEncoding' in renderer&&THREE.sRGBEncoding)renderer.outputEncoding=THREE.sRGBEncoding;
const scene=new THREE.Scene(),SKY=new THREE.Color(0x8fb0d4);scene.background=SKY;
const camera=new THREE.PerspectiveCamera(55,1,.3,60000);
scene.add(new THREE.HemisphereLight(0xdde8ff,0x55503c,.8));const sun=new THREE.DirectionalLight(0xfff2dc,.75);sun.position.set(300,600,400);scene.add(sun);
function fit(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}addEventListener('resize',fit);fit();
let mode='none';

/* ---------- the hangar ---------- */
const hangarStage=new THREE.Group();scene.add(hangarStage);
const floor=new THREE.Mesh(new THREE.CircleGeometry(4000,48),new THREE.MeshLambertMaterial({color:0x5d6b3a}));floor.rotation.x=-Math.PI/2;hangarStage.add(floor);
let shown=null,yaw=.6,pitch=.25,dist=400,spin=true,drag=null;
function hangar(){MODEL=RabRBModel.create(THREE,FILES,{pal:PAL,untouched:(id,sc)=>!!window.RabRBModels&&RabRBModels.untouched(MODDED,LOWRES,id,sc)});const sel=$('plane');sel.innerHTML='';
 for(let id=0;id<NAMES.length;id++){if(!FILES.has('03'+id.toString(16).padStart(2,'0')+'8000.dts'))continue;const o=document.createElement('option');o.value=id;o.textContent=NAMES[id]||('Shape '+id);sel.append(o);}
 sel.value=String(Math.max(0,NAMES.indexOf('Fokker Dr.I')));sel.onchange=()=>{schemes();show();};$('scheme').onchange=show;$('detail').onchange=show;
 const ms=$('map');ms.innerHTML='';for(const [f,n] of MAPS)if(BY.get(f)){const o=document.createElement('option');o.value=f;o.textContent=n;ms.append(o);}
 for(const [id,d] of [['feel','easy'],['foe','veteran']]){const e=$(id);e.value=keep.get(id,d);if(!e.value)e.value=d;
  e.onchange=()=>{keep.set(id,e.value);const S=realismNow();if(!S)return;const n=Object.assign({},S);if(id==='feel')n.model=e.value==='real'?'authentic':e.value==='mid'?'intermediate':'easy';else if(SKILL[e.value]!==undefined)n.skill=SKILL[e.value];setRealism(n);};}
 realismRules().then(()=>{REAL=null;realSync();}).catch(()=>{});realSync();
 $('spin').onclick=()=>{spin=!spin;$('spin').classList.toggle('on',spin);};$('fly').onclick=()=>{SINGLE=null;fly();};
 if(window.RabRBMission&&!MIS)MIS=RabRBMission.install({bar:$('bar'),flybar:$('flybar'),mission:$('mission'),again:()=>fly(),back:()=>back()});
 if(window.RabRBCareerUI&&!CUI)careerUI();   /* the career: redbaron/rbcareer.js and rbcareerui.js */   /* missions: redbaron/rbmission.js */$('bar').hidden=false;schemes();show();mode='hangar';
 if(Q.get('fly'))fly();}
function schemes(){const id=+$('plane').value,s=$('scheme');s.innerHTML='';const l=MODEL.schemes(id);for(const k of l){const o=document.createElement('option');o.value=k;o.textContent='Paint '+(s.options.length+1);s.append(o);}if(!l.length){const o=document.createElement('option');o.value='00';o.textContent='Paint';s.append(o);}}
function dispose(g,maps){g.traverse(n=>{if(n.geometry)n.geometry.dispose();const L=n.userData&&n.userData.look,all=new Set([].concat(n.material||[]));if(L)for(const k of ['classic','phong','lambert','up'])if(L[k]&&L[k].isMaterial)all.add(L[k]);   /* every look the mesh keeps, not just the one in use */for(const m of all){if(maps&&m.map)m.map.dispose();m.dispose();}});}
function show(){try{show1();}catch(e){console.error(e);$('hud').textContent='This plane could not be drawn.';}}
function show1(){if(shown){hangarStage.remove(shown);dispose(shown);shown=null;}
 const id=+$('plane').value,r=MODEL.plane(id,{detail:+$('detail').value,scheme:$('scheme').value,picked:$('scheme').selectedIndex>0});
 if(!r){$('hud').textContent='This shape is in an older form that is not drawn yet.';return;}
 shown=r.group;const box=new THREE.Box3().setFromObject(shown),c=box.getCenter(new THREE.Vector3());shown.position.sub(c);shown.position.y+=box.getSize(new THREE.Vector3()).y/2;
 dist=Math.max(160,r.info.radius*2.8);hangarStage.add(shown);
 $('hud').textContent=(NAMES[id]||'')+(window.RabRBLook&&RabRBLook.on('planes')?'':'   '+r.info.faces+' triangles')+(MODDED.length?'   With mod files':'');}
cv.addEventListener('pointerdown',e=>{if(mode!=='hangar')return;drag={x:e.clientX,y:e.clientY};cv.setPointerCapture(e.pointerId);});
cv.addEventListener('pointermove',e=>{if(!drag)return;yaw-=(e.clientX-drag.x)*.008;pitch=Math.max(-.2,Math.min(1.3,pitch+(e.clientY-drag.y)*.006));drag={x:e.clientX,y:e.clientY};});
cv.addEventListener('pointerup',()=>{drag=null;});cv.addEventListener('wheel',e=>{if(mode!=='hangar')return;dist=Math.max(60,Math.min(4000,dist*(e.deltaY>0?1.1:.9)));e.preventDefault();},{passive:false});

/* ---------- sound: the game's own sounds, played as the game plays them (redbaron/rbsound.js; which file plays for what is
   the ruleset rulesets/redbaron/sounds.yaml). Without that module on the page there is no sound. ---------- */
const SND=window.RabRBSound||{reset(){},start(){},load(){},frame(){},engine(){}};

/* ---------- the ground objects: each landmark's layout, lo02 KK NN for a landmark of kind KK and layout NN (towns, cities,
   aerodromes, rail yards, bridges, factories, villages). A layout names shapes (cc nn 8000.dts) and groups: class 13 and
   14 are themselves layouts (lo13 nn 00, lo14 nn 00), set out about their own place and turned with it. Positions are in
   feet, headings in degrees. Every shape is baked into a few big meshes, one per picture and per stretch of map, so a map
   of ten thousand buildings is a few hundred draws. */
function places(t,marks,divs){const g=new THREE.Group();let n=0,missing=0;if(!t.place)return g;
 /* the map in stretches of TILE metres, each kept twice over: its shapes at full detail, and at the game's roughest detail
    (cc nn 83 00, a few faces each, in three colours). g.userData.update(camera) draws the three by three stretches about
    the plane at full detail and all the rest at the rough one, each merged into one mesh per picture; they are merged
    afresh when the plane crosses into another stretch, or when a mission flattens something (ob.ranges point into the
    stretches' own copies). So a map of fourteen thousand buildings is about a hundred draws of a few tens of thousands
    of triangles, where the whole map at full detail was 240 draws of 360 thousand. */
 const hex=x=>x.toString(16).padStart(2,'0'),cache=new Map(),FT=.3048,TILE=3000;
 const shape=(cls,no,d)=>{const k=cls*256+no+d*65536;if(cache.has(k))return cache.get(k);const nm=hex(cls)+hex(no),dd=d&&FILES.has(nm+'8'+d+'00.dts')?d:0,r=MODEL.shape(nm+'8'+dd+'00.dts',nm+'9'+dd+'00.dml',0,'00');
   let parts=null;if(r){r.group.scale.setScalar(1/RabRBFly.UNIT);r.group.updateMatrixWorld(true);parts=[];
     r.group.traverseVisible(m=>{if(m.isMesh&&m.geometry&&m.geometry.attributes.position){const geo=m.geometry.index?m.geometry.toNonIndexed():m.geometry;parts.push({geo,mat:m.material,mx:m.matrixWorld.clone()});}});}
   cache.set(k,parts);return parts;};
 const bins=new Map(),tmp=new THREE.Matrix4(),put=(parts,x,y,z,yaw,lod)=>{const tx=Math.floor(x/TILE),tz=Math.floor(z/TILE),tile=tx+'_'+tz;
   const w=new THREE.Matrix4().makeRotationY(yaw).setPosition(x,y,z);
   const at=[];for(const p of parts){/* each mesh of a shape has one material (rbmodel.js) */const mats=Array.isArray(p.mat)?p.mat:[p.mat];const M=mats[0],key=(M.map?M.map.uuid:'c'+M.color.getHexString())+(M.alphaTest?'a':'')+(M.side===THREE.DoubleSide?'d':'')+'@'+tile+'/'+lod;let B=bins.get(key);if(!B){B={mat:mats[0],geos:[],tile:[(tx+.5)*TILE,(tz+.5)*TILE],lod};bins.set(key,B);}
     at.push({B,gi:B.geos.length});B.geos.push(p.geo.clone().applyMatrix4(tmp.multiplyMatrices(w,p.mx)));}return at;};
 const byMark=new Map();let mark=-1;   /* each landmark's objects and where their triangles went (both details), for missions (redbaron/rbmission.js) */
 const lay=(name,ox,oz,yaw,depth)=>{if(!FILES.has(name)||depth>3)return;
   for(const o of RabRB.layout(FILES.get(name))){const c=Math.cos(yaw),sn=Math.sin(yaw),lx=o.x*FT,lz=-o.y*FT,x=ox+lx*c+lz*sn,z=oz-lx*sn+lz*c,h=yaw-o.heading*Math.PI/180;
     if(o.cls===0x13||o.cls===0x14){lay('lo'+hex(o.cls)+hex(o.no)+'00.dat',x,z,h,depth+1);continue;}
     const parts=shape(o.cls,o.no,0);if(!parts){missing++;continue;}const y=t.heightAt(x,z)+o.z*FT;const bits=put(parts,x,y,z,h,0).concat(put(shape(o.cls,o.no,3)||parts,x,y,z,h,1));n++;
     if(!byMark.has(mark))byMark.set(mark,[]);byMark.get(mark).push({cls:o.cls,no:o.no,x,y,z,heading:h,bits});}};
 marks.forEach((m,i)=>{const at=t.place(m.lat,m.lon,m.kind==='aerodrome'||m.kind==='supply dump');   /* both stand on aerodrome ground: each onto its own field */if(!at)return;mark=i;lay('lo02'+hex(m.kindNo)+hex(m.layout)+'.dat',at[0],at[1],-(m.heading||0)*Math.PI/180,0);});   /* (game, 0x4c8ebf, 0x4c2801) turned with its landmark, clockwise, as its ground is */
 /* the front line: each division of brigadeN.dat is set out by its own layout, lo01 NN 00 (NN its number): a group behind
    the line (a balloon, AA and artillery, tents and a truck) and one in it (trenches, bunkers, machine guns, tanks, an
    observation post), its own side's. (ours) Which way the program turns it was not followed: here the group in the line
    is turned to face the nearest division of the other side. */
 const dv=(divs||[]).map(d=>({d,at:t.place(d.lat,d.lon,false)})).filter(x=>x.at);
 dv.forEach((x,i)=>{const L=FILES.get('lo01'+hex(x.d.layout)+'00.dat');if(!L)return;const G=RabRB.layout(L),rear=G.find(o=>o.no===0||o.no===2),front=G.find(o=>o.no===1||o.no===3);
   let foe=null,fd=1e18;for(const y of dv)if(y.d.side!==x.d.side){const dd=(y.at[0]-x.at[0])**2+(y.at[1]-x.at[1])**2;if(dd<fd){fd=dd;foe=y;}}
   let yaw=0;if(foe&&rear&&front){const want=Math.atan2(-(foe.at[1]-x.at[1]),foe.at[0]-x.at[0]),has=Math.atan2(front.y-rear.y,front.x-rear.x);yaw=want-has;}   /* the layout's own x is east, y north (its z up) */
   mark='division'+i;lay('lo01'+hex(x.d.layout)+'00.dat',x.at[0],x.at[1],yaw,0);});
 const src=[];for(const B of bins.values()){const geo=mergeGeos(B.geos);if(!geo)continue;B.geo=geo;B.mesh={geometry:geo};B.starts=[];let v=0;for(const x of B.geos){B.starts.push(v);v+=x.attributes.position.count;x.dispose();}
   B.mkey=(B.mat.uuid)+'/'+B.lod;B.tx=Math.floor(B.tile[0]/TILE);B.tz=Math.floor(B.tile[1]/TILE);src.push(B);}
 for(const l of byMark.values())for(const ob of l)ob.ranges=ob.bits.filter(b=>b.B.mesh).map(b=>({mesh:b.B.mesh,start:b.B.starts[b.gi],count:b.B.geos[b.gi].attributes.position.count}));
 for(const B of bins.values())B.geos=null;
 let at=null,used=[];const shown=new Map();
 const remake=(cx,cz)=>{const want=new Map();used=[];
   for(const B of src){const near=Math.abs(B.tx-cx)<=1&&Math.abs(B.tz-cz)<=1;if(near!==(B.lod===0))continue;if(!want.has(B.mkey))want.set(B.mkey,{mat:B.mat,list:[]});want.get(B.mkey).list.push(B.geo);used.push([B.geo.attributes.position,B.geo.attributes.position.version]);}
   for(const [k,m] of shown)if(!want.has(k)){g.remove(m);m.geometry.dispose();shown.delete(k);}
   for(const [k,W] of want){const geo=W.list.length===1?W.list[0].clone():mergeGeos(W.list);let m=shown.get(k);if(m){m.geometry.dispose();m.geometry=geo;}else{m=new THREE.Mesh(geo,W.mat);shown.set(k,m);g.add(m);}}};
 g.userData={placed:n,missing,get draws(){return g.children.length;},sources:src.length,byMark,
   update(camera){const cx=Math.floor(camera.position.x/TILE),cz=Math.floor(camera.position.z/TILE),k=cx+'_'+cz;
     if(k!==at||used.some(([a,v])=>a.version!==v)){at=k;remake(cx,cz);}return g.children.length;}};
 return g;}
function mergeGeos(list){let count=0;for(const x of list)count+=x.attributes.position.count;if(!count)return null;const geo=new THREE.BufferGeometry();
 for(const name of ['position','normal','uv']){const size=name==='uv'?2:3;if(!list.every(x=>x.attributes[name]))continue;const arr=new Float32Array(count*size);let o=0;for(const x of list){arr.set(x.attributes[name].array,o);o+=x.attributes[name].array.length;}geo.setAttribute(name,new THREE.BufferAttribute(arr,size));}
 if(!geo.attributes.normal)geo.computeVertexNormals();geo.computeBoundingSphere();return geo;}

/* ---------- flying ---------- */
let PIT_Y=-.05;   /* the cockpit's height: its gun sights line up with where the rounds go */const PLANES_GERMAN=19,SIDE=id=>id<PLANES_GERMAN?'german':'allied';   /* shapes 03 00 to 03 12 are German, 03 13 onward Allied (pnames.dat) */
let LOGGED=false,MAPNO=0;let FNSPAWN=null,WRECK=null,world=null,me=null,meModel=null,pit=null,view='chase',paused=false,fight=null,foes=[],free=false,yawF=0,pitchF=0,upHeld=0,mission=null,MIS=null;const keys={};
const sky=new THREE.Group();scene.add(sky);
/* ---------- the season's ground, the hour and the weather (rbsim.js, flight/daylight.js) ---------- */
let LOWRES=null,VOLS=[],SKYR=null,CARR=null,DOGC=null;const SEASONED=new Map(),SHEETS=new Map();
/* the ground's pictures for a season: Classic lays the game's own season archive over the rest, as the patch's season folders
   are laid over the 3D patch (3dfall.vol, 3dwinter.vol); Rabblings lays our own season's ground (rbground.js) over that
   for autumn, winter and spring */
async function groundFiles(g,pl){const k=g+(pl?'+pl':'');if(SEASONED.has(k))return SEASONED.get(k);let out=FILES;
  const sv={f:'3DFALL.VOL',w:'3DWINTER.VOL'}[g];const L=VOLS.slice();
  if(sv&&BY.get(sv))try{L.push(RabRB.vol(new Uint8Array(await BY.get(sv).arrayBuffer())));}catch(e){console.warn('The season\'s archive could not be read: '+e.message);}
  if(pl&&window.RabRBGround)try{const O=await RabRBGround.load(pl,FILES,PAL);if(O)L.push(O);}catch(e){console.warn('Our ground for the season could not be made: '+e.message);}   /* ours over the game's own (rbground.js) */
  if(L.length>VOLS.length)out=RabRB.layers(L);SEASONED.clear();SEASONED.set(k,out);return out;}   /* only the season being flown is kept: each is some seventy megabytes, and a long war sees them all */
/* the weather's cloud sheet in the game's own pictures (csheetN.bmp with its alpha, csheetN.aph), for the Classic sky */
function sheetTex(n){const F=world&&world.gfiles||FILES;const k=n+':'+(world&&world.gkey||'');if(SHEETS.has(k))return SHEETS.get(k);let t=null;for(const [o,x] of SHEETS)if(!o.endsWith(':'+(world&&world.gkey||''))){if(x)x.dispose();SHEETS.delete(o);}
  try{const b=F.get('csheet'+n+'.bmp'),a=F.get('csheet'+n+'.aph');if(b){const bm=RabRB.bitmap(b),al=a?RabRB.bitmap(a):null,P=bm.pal||PAL,px=new Uint8Array(bm.w*bm.h*4);let mx=1;if(al)for(const v of al.px)mx=Math.max(mx,v);
    for(let i=0;i<bm.w*bm.h;i++){const c=bm.px[i];px[i*4]=P[c*4];px[i*4+1]=P[c*4+1];px[i*4+2]=P[c*4+2];px[i*4+3]=al?Math.round(al.px[i]/mx*255):255;}
    t=new THREE.DataTexture(px,bm.w,bm.h,THREE.RGBAFormat);t.needsUpdate=true;t.magFilter=THREE.LinearFilter;}}catch(e){t=null;}
  SHEETS.set(k,t);return t;}
let flying=false;async function fly(){if(flying)return;if(SHELL&&SHELL.shown)SHELL.leaveFor(SHELL.room);flying=true;try{await fly1();}finally{flying=false;}}   /* begun from a room (the career's Fly): back to it afterwards */
/* a single mission or Fly Now from the rooms (rbrooms.js): {kind ('dog' or one of RabRBMission.KINDS), plane, foePlane, foes,
   wingmen, skill, map (0 to 4), target, squadron and day} or, for a mission of the game's own, {file: its name in the Single
   folder}: then everything comes from its files */
async function single(s){s=s||{};const has=k=>k!=null&&FILES.has('03'+(+k).toString(16).padStart(2,'0')+'8000.dts');CAR=null;
 /* a mission of the game's own (the Single folder): its three files read as the program reads them (rbsingle.js), and flown
    as they set it out (rbmission.js) */
 let file=null;if(s.file&&window.RabRBSingle){const got={};for(const e of ['dat','mis','dsc']){const f=BY.get((s.file+'.'+e).toUpperCase());got[e]=f?new Uint8Array(await f.arrayBuffer()):null;}
   file=RabRBSingle.read(got);if(file.problems.length){$('hud').textContent='This mission could not be read: '+file.problems.join(' ');return;}
   const FT=RabRBSingle.playerFlight(file.mis);s=Object.assign({},s,{plane:FT.planes[file.mis.player.position],map:file.dat.map,kind:'patrol'});}
 if(s.plane==='random'){/* Fly Now's Random (game): any plane with a cockpit of its own, thrown each flight */let L=[];try{const C=FILES.get('cockpit.dat');if(C&&window.RabRBPit)L=[...RabRBPit.cockpits(C).keys()].filter(k=>has(k));}catch(e){}if(!L.length)for(let k=0;k<43;k++)if(has(k))L.push(k);if(s.foePlane!=null){const o=L.filter(k=>SIDE(k)!==SIDE(+s.foePlane));if(o.length)L=o;}   /* (ours) against a chosen enemy, a plane of the other side */s=Object.assign({},s,{plane:L[Math.floor(Math.random()*L.length)]});}
 if(has(s.plane)){$('plane').value=String(s.plane);schemes();}
 if(s.map!=null&&MAPS[s.map]&&BY.get(MAPS[s.map][0]))$('map').value=MAPS[s.map][0];
 if(s.skill&&SKILL[s.skill]!==undefined)$('foe').value=s.skill;
 if(!file&&s.planner){file=await builderPlan(s);if(file)s=Object.assign({},s,{kind:'patrol'});}   /* one from the builder starts on its aerodrome, as the game's */
 const m=$('mission'),k=s.kind==='dog'||!s.kind?((s.foes|0)>=2?'dog2':'dog1'):s.kind;if([...m.options].some(o=>o.value===k)){m.value=k;m.dispatchEvent(new Event('change'));}
 if(s.target!=null&&$('rbtarget'))$('rbtarget').value=String(s.target);
 SINGLE={file,id:s.id||null,name:s.name||'',text:s.text||'',kind:s.kind,foePlane:has(s.foePlane)?+s.foePlane:null,foes:s.foes|0,wingmen:s.wingmen==null?null:s.wingmen|0,career:!file&&s.squadron!=null&&s.day!=null?{day:s.day,squadron:s.squadron}:null,skill:s.skill&&SKILL[s.skill]!==undefined?SKILL[s.skill]:null,flynow:!!s.flynow,ai:s.ai||null,minutes:s.minutes==null?null:+s.minutes};return fly();}
async function fly1(){SND.start();SND.load(FILES);LOGGED=false;if(window.RabRBBoard)RabRBBoard.LOG.cur=null;lastLever=null;MAPNO=+(($('map').value||'BARON0.TED').match(/(\d)/)||[0,0])[1];const id=+$('plane').value,mapFile=$('map').value||'BARON0.TED',dog=!CAR&&$('mission').value.startsWith('dog'),freeNow=!CAR&&$('mission').value==='move',nfoe=SINGLE&&SINGLE.flynow?Math.min(4,SINGLE.foes|0):SINGLE&&SINGLE.foes?Math.min(4,SINGLE.foes):$('mission').value==='dog2'?2:1;$('hud').textContent='Building the map...';await new Promise(r=>setTimeout(r,30));
 try{/* the season of the day flown (rbsim.js): the game's own season archive (Classic), our own ground for it (Rabblings) */
  if(window.RabRBRules&&!SKYR)SKYR=await RabRBRules.sky(MODS);if(window.RabRBRules&&!CARR)try{CARR=await RabRBRules.career(MODS);}catch(e){CARR=null;}
  const FN=(()=>{try{return JSON.parse(keep.get('flynow','{}'))||{};}catch(e){return {};}})(),gday=SINGLE&&SINGLE.file?RabRBCampaign.fromJulian(SINGLE.file.dat.day):CAR?CAR.next.day:null;
  let g='s',spring=false;if(SKYR&&window.RabRBSim){if(gday!=null){g=RabRBSim.season(SKYR,gday).ground;const d=RabRBCampaign.dateOf(gday);spring=g==='s'&&(d.m<6);}else if(dog&&SINGLE){const n=FN.season|0;g=['s','f','w','s'][n]||'s';spring=n===3;}}
  const plKey=RabRBLook.on('ground')&&window.RabRBGround?({f:'fall',w:'winter'}[g]||(spring?'spring':'summer')):null,gkey=mapFile+':'+g+':'+(plKey||'');
  if(!world||world.key!==gkey){if(world){scene.remove(world.t.group);dispose(world.t.group,true);if(world.objects){scene.remove(world.objects);dispose(world.objects);}}
   const map=RabRBTed.read(new Uint8Array(await BY.get(mapFile).arrayBuffer())),k=mapFile.match(/(\d)/)[1],lm=FILES.get('lndmrks'+k+'.dat'),marks=lm?RabRB.landmarks(lm):[],geo=marks.length?RabRBFly.fitGeo(map,FILES,marks):null;
   const GF=await groundFiles(g,plKey),t=RabRBFly.terrain(THREE,GF,map,{pal:PAL,geo,season:g});scene.add(t.group);const t0=performance.now();world={file:mapFile,key:gkey,gfiles:GF,gkey,t,marks,geo,objects:places(t,marks,FILES.has('brigade'+k+'.dat')&&window.RabRBCampaign?RabRBCampaign.divisions(FILES.get('brigade'+k+'.dat')):[])};rb.lastBuildMs=Math.round(performance.now()-t0);scene.add(world.objects);}
  if(meModel){scene.remove(meModel);dispose(meModel);}
  world.t.group.visible=true;if(world.objects)world.objects.visible=true;lastShots=myShots=0;
  /* his own plane: in a career or a mission in his squadron's paint (or the ace's he flies as); else the paint chosen */
  const SQDS=window.RabRBMission?(await RabRBMission.load(async n=>{const f=BY.get(n);return f?new Uint8Array(await f.arrayBuffer()):null;},FILES)).squadrons:[];
  const shopPaint=(k,who)=>CAR&&window.RabRBPaint?RabRBPaint.assigned(CAR.pilot,k,who):null;   /* (game) the Paint Shop's: his own plane's, and his squadron's */
  const MYSC=(()=>{let who=null;{const s=shopPaint(id,'self');if(s)return s;}if(CAR)who={squadron:CAR.next.squadron};else if(SINGLE&&SINGLE.file&&window.RabRBSingle){const F=SINGLE.file,ft=RabRBSingle.playerFlight(F.mis),p=F.dat&&F.dat.pilot;who={squadron:ft&&ft.squadron,ace:p&&p.no!=null&&p.surname!=='Doe'?p.no:null};}else if(SINGLE&&SINGLE.squadron!=null)who={squadron:SINGLE.squadron};
   return who&&MODEL.schemeFor(id,Object.assign({squadrons:SQDS},who))||$('scheme').value;})();
  const r=MODEL.plane(id,{detail:0,scheme:MYSC,live:true,picked:!CAR&&!(SINGLE&&(SINGLE.file||SINGLE.squadron!=null))&&$('scheme').selectedIndex>0});if(!r)throw new Error('this plane is in an older form that is not drawn yet');meModel=new THREE.Group();const inner=r.group;inner.scale.setScalar(1/RabRBFly.UNIT);meModel.add(inner);scene.add(meModel);
  if(pit){camera.remove(pit);dispose(pit);pit=null;}
  const pid=window.RabRBPit?RabRBPit.pitFor(id,SIDE(id),FILES):id;   /* a plane without a 3D cockpit of its own sits in its side's (rbpit.js) */
  const c=MODEL.shape('03'+pid.toString(16).padStart(2,'0')+'8f00.dts','03'+pid.toString(16).padStart(2,'0')+'9f00.dml',pid,pid===id?MYSC:'00');
  if(c){pit=c.group;pit.scale.setScalar(1/RabRBFly.UNIT);}
  /* Easy: the game's older, gentler figures, and a pilot's hand that will not pull the wing past its stall. Real: the Authentic ones, and it will */
  /* (Intermediate flies the Authentic figures with the stall softened: flight/plane.js soft) */
  await realismRules();const RS=realismNow(),real=RS?RS.model!=='easy':$('feel').value==='real',ownSk=SINGLE&&SINGLE.skill!=null?SINGLE.skill:null,   /* a single mission made with its own enemy skill flies with it */
   skill=ownSk!=null?ownSk:RS?RS.skill:SKILL[$('foe').value]===undefined?.5:SKILL[$('foe').value];SPECS=real?SETS.real:SETS.easy;
  me=RabRBFly.plane(SPECS[id]||null);me.assist=!real;me.quat=new THREE.Quaternion();
  /* over one of our side's aerodromes, heading for the nearest of theirs */
  const inMap=p=>p&&p[0]>0&&p[1]<0&&(!world.t.size||(p[0]<world.t.size[0]&&-p[1]<world.t.size[1])),field=m=>m.kind==='aerodrome'&&inMap(world.t.place(m.lat,m.lon,true));
  const mySide=SIDE(id),own=world.marks.filter(m=>field(m)&&m.side===mySide),theirs=world.marks.filter(m=>field(m)&&m.side!==mySide);
  let at=world.t.centre,to=null;if(own.length){const a=own[Math.floor(Math.random()*own.length)];at=world.t.place(a.lat,a.lon,true);let bd=1e18;for(const b of theirs){const p=world.t.place(b.lat,b.lon,true),d=(p[0]-at[0])**2+(p[1]-at[1])**2;if(d<bd){bd=d;to=p;}}}
  me.pos=new THREE.Vector3(at[0],0,at[1]);me.pos.y=world.t.heightAt(me.pos.x,me.pos.z)+900;if(to)me.quat.setFromAxisAngle(new THREE.Vector3(0,1,0),Math.atan2(-(to[0]-at[0]),-(to[1]-at[1])));
  me.anim=r.animations;camera.position.set(me.pos.x,me.pos.y+3,me.pos.z+15);camera.lookAt(me.pos);
  if(fight){fight.clear();for(const f of foes){scene.remove(f.model);dispose(f.model);}foes=[];fight=null;}if(WRECK){WRECK.clear();WRECK=null;}
  fight=RabFlyFight.create(THREE,scene,{heightAt:world.t.heightAt,realism:realismFlown(RS),realismSkill:false});const RBP=k=>window.RabRBParts?RabRBParts.parts(FILES,k,SPECS[k]):null;const mine=fight.addPlane(me,{side:SIDE(id),name:NAMES[id],parts:RBP(id)});mine.ownStep=true;mine.planeId=id;r.group.userData.entry=mine;
  /* a plane shot down breaks into the game's own pieces of wreckage, painted as it was (rbwreck.js) */
  if(window.RabRBWreck)WRECK=RabRBWreck.create(THREE,scene,{heightAt:world.t.heightAt,drop:g=>dispose(g),make:(nm,pid)=>{const r=MODEL.shape(nm+'.dts',nm.replace(/8(0[0-9a-f])$/,'9$1')+'.dml',pid,'00');if(!r)return null;const g=new THREE.Group();r.group.scale.setScalar(1/RabRBFly.UNIT);g.add(r.group);return g;}});
  /* a plane flown by the shared AI, for missions: its model, its propeller, its place in the fight */
  const spawn=(k,o)=>{const pl=RabRBFly.plane(SPECS[k]||null);pl.pos=o.pos.clone();pl.quat=o.quat.clone();const r2=o.shape?MODEL.shape(o.shape+'8000.dts',o.shape+'9000.dml',0,'00'):MODEL.plane(k,{detail:1,scheme:(o.paint&&o.paint.ace==null&&CAR&&o.paint.squadron===CAR.next.squadron&&shopPaint(k,'squad'))||MODEL.schemeFor(k,o.paint)});let g=null;
   if(r2){g=new THREE.Group();r2.group.scale.setScalar(1/RabRBFly.UNIT);g.add(r2.group);scene.add(g);foes.push({model:g,anim:r2.animations});}const fe=fight.addPlane(pl,Object.assign({},o,{side:o.side||SIDE(k),model:g,ai:true,name:o.name||NAMES[k],parts:o.shape?null:RBP(k)}));if(r2)r2.group.userData.entry=fe;return fe;};
  if(mission){mission.end();mission=null;}if(MIS)MIS.hide();const kindV=CAR?CAR.next.kind:$('mission').value;
  /* a career's mission is flown as the game's mission generator made it (rbplan.js): its flights in the game's own form */
  CARFILE=null;if(CAR&&window.RabRBPlan){const pl=await careerPlan(CAR.next,CAR.pilot);if(pl)CARFILE=RabRBPlan.file(pl,CAR.pilot);}
  /* the computer's pilots by the game's own rules (rulesets/redbaron/skill.yaml, redbaron/rbskill.js): the Enemy AI setting is the foe choice */
  const SKR=window.RabRBRules&&window.RabRBSkill?await RabRBRules.skill(MODS):null,SLD=SKR?RabRBSkill.slider(SKR,skill):null;SKRULES=SKR;
  if(window.RabRBMission&&RabRBMission.wants(kindV)){const data=await RabRBMission.load(async n=>{const f=BY.get(n);return f?new Uint8Array(await f.arrayBuffer()):null;},FILES);
   mission=RabRBMission.start({THREE,scene,world,fight,me:mine,myId:id,side:SIDE(id),map:+mapFile.match(/(\d)/)[1],kind:kindV,target:CAR?CAR.next.target:MIS?MIS.target:3,career:CAR?{day:CAR.next.day,squadron:CAR.next.squadron}:SINGLE&&SINGLE.career,file:CAR?CARFILE:!CAR&&SINGLE?SINGLE.file:null,foes:!CAR&&SINGLE?SINGLE.foes||null:null,foePlane:!CAR&&SINGLE?SINGLE.foePlane:null,wreckOf:ob=>{const h=v=>v.toString(16).padStart(2,'0'),nm=h(ob.cls)+h(ob.no),r=MODEL.shape(nm+'8000.dts',nm+'9000.dml',0,'00',1);if(!r||!r.info.states)return null;r.group.scale.setScalar(1/RabRBFly.UNIT);const g=new THREE.Group();g.add(r.group);g.position.set(ob.x,ob.y,ob.z);g.rotation.y=ob.heading;return g;},wingmen:!CAR&&SINGLE?SINGLE.wingmen:null,skill,skillRules:SKR,slider:SLD,data,spawn,sky:SKYR,sun:CARR&&CARR.days&&CARR.days.seasons,losses:CARR&&CARR.losses,weather:CAR?(CAR.pilot.weather|0):(FN.weather|0),names:NAMES,specs:SPECS,has:k=>FILES.has('03'+k.toString(16).padStart(2,'0')+'8000.dts'),ui:CAR?{debrief:M=>{endLog(M);CUI.debrief(M);if(SHELL&&window.RabRBBoard&&CUI.box)CUI.box.hidden=true;}}:MIS&&{show:(...a)=>MIS.show(...a),hide:(...a)=>MIS.hide(...a),debrief:M=>{endLog(M);if(SHELL&&window.RabRBBoard){MIS.hide();return;}MIS.debrief(M);},get target(){return MIS.target;},get briefing(){return MIS.briefing;}}});
   if(mission.onField){thr=0;me.throttle=0;lastLever=window.RabSticks?RabSticks.read().throttle:null;}   /* on the field the engine is at idle until he opens the throttle */
   camera.position.set(me.pos.x,me.pos.y+3,me.pos.z+15);if(MIS&&!(SHELL&&window.RabRBBoard&&mission.file))MIS.show(mission,v=>{paused=v;});else paused=false;}   /* (game) a mission briefed in the rooms starts at once; its words are on the chalk board */
  /* Fly Now: its own hour, weather and season (the program's Fly Now settings) */
  if(dog&&SKYR&&window.RabRBSim&&SINGLE){const d0=gday!=null?gday:RabRBCampaign.day(1917,[6,10,1,4][FN.season|0]||6,15);DOGC=RabRBSim.conditions({sky:SKYR,day:d0,hour:FN.hour==null?11:+FN.hour,weather:FN.weather|0,sun:CARR&&CARR.days&&CARR.days.seasons});}else DOGC=null;
  FNSPAWN=null;
  if(dog){/* two of the other side, a mile ahead and coming the other way */const ids=[];for(let k=0;k<NAMES.length&&k<43;k++)if(SIDE(k)!==SIDE(id)&&FILES.has('03'+k.toString(16).padStart(2,'0')+'8000.dts')&&SPECS[k]&&SPECS[k].top>80)ids.push(k);
   if(SINGLE&&SINGLE.foePlane!=null&&SPECS[SINGLE.foePlane])ids.splice(0,ids.length,SINGLE.foePlane);
   const lvl=SINGLE&&SINGLE.ai&&SINGLE.ai!=='random'&&SKR&&window.RabRBSkill?RabRBSkill.level(SKR,SINGLE.ai):null;   /* Fly Now's Enemy AI Level (game); Random: a level thrown for each */
   const one=(k,i,ahead)=>{const pl=RabRBFly.plane(SPECS[k]);const fw=new THREE.Vector3(0,0,-1).applyQuaternion(me.quat),rt=new THREE.Vector3(1,0,0).applyQuaternion(me.quat);pl.pos=me.pos.clone().addScaledVector(fw,ahead).addScaledVector(rt,(i?1:-1)*120);pl.pos.y+=i?40:-30;pl.quat=me.quat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI));
    const r2=MODEL.plane(k,{detail:1});if(!r2)return;const g=new THREE.Group();r2.group.scale.setScalar(1/RabRBFly.UNIT);g.add(r2.group);scene.add(g);foes.push({model:g,anim:r2.animations});const fe=fight.addPlane(pl,Object.assign({side:SIDE(k)===SIDE(id)?(SIDE(id)==='german'?'allied':'german'):SIDE(k),model:g,ai:true,name:NAMES[k],skill,parts:RBP(k),planeId:k},window.RabRBMission&&RabRBMission.crew?RabRBMission.crew({skillRules:SKR,slider:SLD},{level:lvl}):{}));fe.planeId=k;r2.group.userData.entry=fe;};
   const pick=[];for(let i=0;i<nfoe&&ids.length;i++)pick.push(ids[Math.floor(Math.random()*ids.length)]);
   pick.forEach((k,i)=>one(k,i,1600));
   /* Fly Now: a new enemy every so many minutes, in sight ahead (game) */
   if(SINGLE&&SINGLE.flynow&&SINGLE.minutes>0&&ids.length)FNSPAWN={every:SINGLE.minutes*60,t:0,add:()=>one(ids[Math.floor(Math.random()*ids.length)],(foes.length)&1,2200)};}
  document.body.classList.remove('bare');free=freeNow;if(free){const e=new THREE.Euler().setFromQuaternion(me.quat,'YXZ');yawF=e.y;pitchF=0;me.speed=0;}$('upb').hidden=$('downb').hidden=!free;
  if(window.RabRBPit)RabRBPit.fly({THREE,id:pid,side:SIDE(id),scheme:pid===id?MYSC:'00',files:FILES,by:BY,pal:PAL,camera,setThr:v=>{thr=v;}});   /* the instruments and looking about: rbpit.js */
  if(!CAR&&SINGLE&&SINGLE.id&&(!SINGLE.file||SINGLE.file.plan&&SINGLE.file.dsc))try{const F0=SINGLE.file,g=F0?RabRBSingle.write(F0):gameFiles();if(g)keep.set('single.files.'+SINGLE.id,JSON.stringify({dat:[...g.dat],mis:[...g.mis],dsc:[...g.dsc]}));}catch(e){console.warn('The mission could not be put in the game\'s form: '+e.message);}   /* our builder's mission in the game's own form, for its Game files button (rbrooms.js) */
  me.name=NAMES[id];hangarStage.visible=false;scene.fog=new THREE.Fog(SKY,4000,26000);mode='fly';$('bar').hidden=true;$('flybar').hidden=true;$('touch').hidden=!matchMedia('(pointer:coarse)').matches;
  document.body.classList.add('rbfly');view=pid!=null&&window.RabRBPit?'cockpit':'chase';if(free)view='chase';if(window.RabRBKeys)RabRBKeys.begin({onField:!!(mission&&mission.onField),rockets:rocketsFor(id)});if(mission&&window.RabRBKeys){mission.onCleared=()=>RabRBKeys.cleared();mission.onLand=()=>RabRBKeys.landNow();mission.onLanded=()=>RabRBKeys.landed();}}   /* the game starts every flight in the cockpit (F1) */
 catch(e){console.error(e);CAR=null;$('hud').textContent='The map could not be built: '+e.message;}}
/* ---------- the career (redbaron/rbcareer.js, the screens rbcareerui.js): pilots kept with RabSaves ---------- */
let CUI=null,CAR=null,CSAVES=null,CWORLD=null,CARFILE=null;
/* the career's next mission as the game's mission generator makes it (redbaron/rbplan.js; the ruleset's planner): the
   map's places in the files' units, the squadrons there that day, his squadron's pilots. Kept with the mission once made */
async function careerPlan(next,p){try{if(!next||!p||!window.RabRBPlan)return null;if(next.plan)return next.plan;if(!CWORLD&&CUI)await CUI.world();if(!CWORLD)return null;
  const W=CWORLD.W,P=W.rules.planner;if(!P)return null;const k=next.map,PS=await planSites(k,W,next.day);if(!PS)return null;
  const ros=RabRBCareer.roster(W,p),plan=RabRBPlan.make({rules:P,squadrons:PS.here,sites:PS.sites,me:{squadron:next.squadron,side:p.side,plane:next.plane,roster:ros,seat:{rank:p.rank,player:true}},day:next.day,map:k,hour:p.hour,offensive:next.offensive});
  if(plan){plan.julian=next.day+2440587;next.plan=plan;if(CUI&&CUI.save)CUI.save();}return plan;}catch(e){console.warn('The mission orders could not be made: '+e.message);return null;}}
window.RabRBCareerPlan=careerPlan;
/* a mission made in the builder (rbboard.js planner), as the game keeps its own: the flight stands on the START aerodrome,
   takes off at its time, flies to the TARGET by the program's own route and lands again (rbplan.js, fixed). Null when its
   places cannot be found on this map (a mission kept before the builder wrote them down finds them by name) */
async function builderPlan(s){try{const B=s.planner;if(!B||s.squadron==null||s.day==null||s.type==null||!window.RabRBPlan)return null;if(!CWORLD&&CUI)await CUI.world();if(!CWORLD)return null;
  const W=CWORLD.W,P=W.rules.planner,k=s.map;if(!P)return null;const PS=await planSites(k,W,s.day);if(!PS)return null;
  const q=W.squadrons.find(x=>x.id===s.squadron);if(!q)return null;
  const find=(at,name,ok)=>{const l=PS.sites.filter(ok);if(at){const i=PS.marks.findIndex(m=>m.lat===at[0]&&m.lon===at[1]),d=PS.divisions.findIndex(m=>m.lat===at[0]&&m.lon===at[1]);const f=l.find(x=>i>=0&&x.landmark===i||d>=0&&x.division===d);if(f)return f;}return name?l.find(x=>x.name===name)||null:null;};
  /* a village is no place of the program's own planner's, but the builder may pick one: put among the places for this mission */
  const village=b=>{const v=RabRBPlan.sites(Object.assign({villages:true},PS.of)).filter(x=>x.kind===8).find(x=>{const m=PS.marks[x.landmark];return b.targetAt?m.lat===b.targetAt[0]&&m.lon===b.targetAt[1]:x.name===b.target;});if(v)PS.sites.push(v);return v||null;};
  const home=find(B.startAt,B.start,x=>x.kind===0&&x.side===q.side),target=find(B.targetAt,B.target,x=>x!==home)||village(B);if(!home||!target||home===target)return null;
  const hm=String(s.hour||'6:00').split(':'),here=PS.here.some(x=>x.sq===q)?PS.here:PS.here.concat([{sq:q,aero:home.id,planes:[s.plane]}]);
  const plan=RabRBPlan.make({rules:P,squadrons:here,sites:PS.sites,me:{squadron:q.id,side:q.side,plane:s.plane,roster:[],seat:{}},day:s.day,map:k,hour:(+hm[0]||0)+(+hm[1]||0)/60,offensive:null,
    fixed:{home,target,type:s.type,count:B.count||(s.wingmen|0)+1}});
  if(!plan)return null;plan.julian=s.day+2440587;
  /* (game) the builder's other flights, each by its own squadron, start and target; the counterpart the program's planner would
     send is left out when he has set an enemy flight of his own. Generate flights: the three nearest squadrons of each side
     send out theirs, by the program's own planner (ours: how many) */
  {const others=(B.others||[]).slice(0,5),add=(pl,n)=>{if(!pl)return null;const own=pl.flights.find(f=>f.id===pl.player.flight);if(!own)return null;const ch=own.escort!=null?pl.flights.find(f=>f.id===own.escort):null;
     for(const f of [own,ch])if(f){f.id+=1000*n;plan.flights.push(f);}if(ch)own.escort=ch.id;return own;};
   const sideOf=id=>{const x=W.squadrons.find(y=>y.id===id);return x&&x.side;};if(others.some(x=>sideOf(x.squadron)!==q.side)){const mine=plan.flights.find(f=>f.id===plan.player.flight);plan.flights=plan.flights.filter(f=>f===mine||f.id===mine.escort||sideOf(f.squadron)===q.side);}
   const base={rules:P,sites:PS.sites,day:s.day,map:k,offensive:null},hours=h=>{const t=String(h||s.hour||'6:00').split(':');return (+t[0]||0)+(+t[1]||0)/60;};let n=0;
   for(const x of others){n++;const oq=W.squadrons.find(y=>y.id===x.squadron);if(!oq)continue;const hm2=find(x.startAt,x.start,y=>y.kind===0&&y.side===oq.side),tg=find(x.targetAt,x.target,y=>y!==hm2);if(!hm2||!tg||hm2===tg)continue;
    add(RabRBPlan.make(Object.assign({},base,{squadrons:PS.here.some(y=>y.sq===oq)?PS.here:PS.here.concat([{sq:oq,aero:hm2.id,planes:[x.plane]}]),me:{squadron:oq.id,side:oq.side,plane:x.plane,roster:[],seat:{}},hour:hours(x.hour),fixed:{home:hm2,target:tg,type:x.type,count:x.count}})),n);}
   if(B.generate){const used=new Set([q.id,...others.map(x=>x.squadron)]),mx=(home.x+target.x)/2,my=(home.y+target.y)/2,far=e=>{const h=PS.sites.find(y=>y.kind===0&&y.id===e.aero);return h?Math.hypot(h.x-mx,h.y-my):1e18;};
    for(const sd of ['german','allied'])for(const e of PS.here.filter(e=>e.sq.side===sd&&e.sq.role==='fighter'&&!used.has(e.sq.id)).sort((a,b)=>far(a)-far(b)).slice(0,3)){n++;
     add(RabRBPlan.make(Object.assign({},base,{squadrons:PS.here,me:{squadron:e.sq.id,side:sd,plane:e.planes[0],roster:[],seat:{}},hour:hours()})),n);}}}
  const F=RabRBPlan.file(plan,null);Object.assign(F.dat.pilot,{nation:Math.max(0,RabRBCampaign.NATION.indexOf(q.nation)),squadron:q.id});
  F.dsc={kind:s.type,name:(s.name||'MISSION').slice(0,8),text:s.text||'',squadron:q.id};F.base=home.name;return F;}catch(e){console.warn('The mission could not be set out from its aerodrome: '+e.message);return null;}}
/* a map's places for the mission maker, and the squadrons based on it that day */
async function planSites(k,W,day){const mf=MAPS[k]&&BY.get(MAPS[k][0]);if(!mf)return null;
  const m=RabRBTed.read(new Uint8Array(await mf.arrayBuffer())),L=RabRB.landmarks(FILES.get('lndmrks'+k+'.dat')),geo=RabRBFly.fitGeo(m,FILES,L);if(!geo)return null;
  const dv=FILES.has('brigade'+k+'.dat')?RabRBCampaign.divisions(FILES.get('brigade'+k+'.dat')):[],here=[];
  for(const sq of W.squadrons){const a=RabRBCampaign.baseOn(sq,day);if(a==null||!L.some(l=>l.id===a&&l.kindNo===0))continue;const pl=RabRBCareer.planesOf(W,sq,day);if(pl.length)here.push({sq,aero:a,planes:pl});}
  const of={marks:L,divisions:dv,geo,cell:m.grid(4).cell};return {marks:L,divisions:dv,here,of,sites:RabRBPlan.sites(of)};}
function careerUI(){if(!window.RabSaves)return;const b=document.createElement('button');b.id='career';b.textContent='Career';b.title='A pilot\'s career: enlist, fly your squadron\'s missions, win promotion and medals';$('fly').after(b);
 CUI=RabRBCareerUI.create({names:()=>NAMES,flying:()=>mode==='fly',back:()=>back(),
  store(){if(CSAVES)return CSAVES;try{CSAVES=RabSaves.open({game:'redbaron3d',id:'career',version:1,ruleset:{version:RabRBRules.ruleset.version||1},mods:MODS});}catch(e){return null;}return CSAVES;},
  settings:()=>realismNow()||{feel:$('feel').value,foe:$('foe').value},   /* what the score modifier goes by (rbcareer.js): every realism setting */
  async world(){if(CWORLD&&CWORLD.files===FILES)return CWORLD.W;const get=async n=>{const f=BY.get(n);return f?new Uint8Array(await f.arrayBuffer()):null;};
   const data=await RabRBMission.load(get,FILES),shb=await get('RBSHELL.VOL');let sh=null;try{sh=shb&&RabRB.vol(shb);}catch(e){}
   const marks=[0,1,2,3].map(k=>{const f=FILES.get('lndmrks'+k+'.dat');return f&&BY.get(MAPS[k][0])?RabRB.landmarks(f):[];});
   const rules=await RabRBRules.career(MODS);   /* the game's ruleset, rulesets/redbaron/career.yaml, with the mods of Step 2 laid over it */
   const W=RabRBCareer.world({squadrons:data.squadrons,marks,offensives:data.offensives,pilots:data.pilots,rules,shell:n=>sh&&sh.has(n)?sh.get(n):null,has:k=>k<43&&FILES.has('03'+k.toString(16).padStart(2,'0')+'8000.dts')&&!!SPECS[k]});
   W.mods=MODS.filter(m=>m.yaml&&m.yaml['career.yaml']).map(m=>m.name||m.id);CWORLD={files:FILES,W};return W;},
  fly(next,p){CAR={next,pilot:p};$('plane').value=String(next.plane);schemes();$('map').value=MAPS[next.map][0];fly();}});
 b.onclick=()=>CUI.open();}
/* ---------- the flight in the air written as a single mission of the game's own (rbsingle.js fromAir): each leader and
   those who fly on him a flight, his route its waypoints, a squadron of SQUADRON.DAT that flew the plane then ---------- */
const TYPE_OF={patrol:12,intercept:5,escort:7,balloon:6,ground:2,dog:13};   /* (ours) the game's mission type for each of ours */
function gameFiles(){if(!window.RabRBSingle||!fight||!world)return null;const C=RabRBCampaign,data=RabRBMission.cached||{squadrons:[],divisions:[]},k=+world.file.match(/(\d)/)[1];
 const day=mission&&mission.day!=null?mission.day:C.day(1917,6,1),here=new Set(world.marks.filter(m=>m.kindNo===0).map(m=>m.id));
 const squadron=(side,plane,fighter)=>{const ok=s=>s.side===side&&C.planesOn(s,day).includes(plane),onMap=s=>{const b=C.baseOn(s,day);return b!=null&&here.has(b);};
   const l=data.squadrons.filter(ok);const s=l.find(x=>onMap(x)&&(x.role==='fighter')===fighter)||l.find(onMap)||l[0]||data.squadrons.find(x=>x.side===side);return s?{id:s.id,role:s.roleNo}:null;};
 const planes=fight.planes.filter(e=>!e.still&&!e.dead),top=e=>{let x=e;while(x.lead&&x.lead!==x)x=x.lead;return x;},groups=new Map();
 for(const e of planes){const t=top(e);if(!groups.has(t))groups.set(t,[t]);if(e!==t)groups.get(t).push(e);}
 const V=THREE.Vector3,P=e=>new V(e.p.pos.x,e.p.pos.y,e.p.pos.z),kindV=SINGLE&&SINGLE.kind||'dog',type=TYPE_OF[kindV]||13,list=[...groups.values()];
 const flights=list.map(g=>{const L=g[0],isMine=g.includes(fight.planes[0]),ahead=L.p.pos.clone().add(new V(0,0,-3000).applyQuaternion(L.p.quat));
   let route=isMine&&mission&&mission.wps&&mission.wps.length?[P(L),...mission.wps.map(w=>w.clone())]:L.route&&L.route.length?[P(L),...L.route.map(w=>w.clone())]:[P(L),ahead];
   const two=!!L.passive,tgt=isMine&&mission&&mission.target&&mission.target.p?(()=>{route.push(new V(mission.target.p[0],L.p.pos.y,mission.target.p[1]));return route.length-1;})():Math.min(1,route.length-1);
   return {side:L.side,planes:g.map(e=>e.planeId!=null?e.planeId:+$('plane').value),aces:g.map(e=>e.isAce&&e.aceNo!=null?e.aceNo:null),seat:isMine?g.indexOf(fight.planes[0]):null,route,target:tgt,two,type:isMine?type:two?0:13};});
 const mi=flights.findIndex(f=>f.seat!=null);if(mi<0)return null;
 if(mission&&mission.escorts&&mission.escorts.length){const ei=list.findIndex(g=>g.includes(mission.escorts[0]));if(ei>=0)flights[mi].escort=ei;}
 const marks=world.marks.map(m=>world.t.place(m.lat,m.lon,m.kindNo===0));
 const nm=(SINGLE&&SINGLE.name||'Mission').replace(/[^A-Za-z0-9]/g,'').slice(0,8)||'MISSION';
 const mySq=squadron(SIDE(+$('plane').value),+$('plane').value,true),sqRec=mySq&&data.squadrons.find(x=>x.id===mySq.id),nation=Math.max(0,C.NATION.indexOf(sqRec?sqRec.nation:SIDE(+$('plane').value)==='german'?'german':'british'));
 const m=RabRBSingle.fromAir({map:k,day,ms:10*36e5,type,name:nm,text:SINGLE&&SINGLE.text||'Made in the Rabblings builder.',divisions:(data.divisions[k]||[]).length,places:marks,heightAt:world.t.heightAt,squadron,flights,pilot:{surname:'Doe',first:'John',nation}});   /* (ours) our missions have no hour: ten in the morning */
 return RabRBSingle.write(m);}
/* who is who for the debrief's map (rbboard.js LOG.step): his flight's members by rank and surname, any other plane by its
   short name, its squadron and its place there: "a Fok D.VII from Jasta 49 (A1)" (game) */
function teller(){const M=mission,mine=M.flights.find(r=>r.mine),sh=CWORLD&&CWORLD.W.abbr,n=mine&&mine.sq?mine.sq.nation:'british',LG=RabRBBoard.LOG,letters=new Map();
 const ab=k=>{const a=CWORLD&&RabRBCareer.abbr(CWORLD.W,n,k|0)||'';return a&&!/\.$/.test(a)?a+'.':a;},sur=t=>{const w=String(t||'').split(' '),v=w.findIndex(x=>/^(von|van)$/.test(x));return v>0?w.slice(v).join(' '):w[w.length-1];};
 const g=CARFILE&&CAR?CARFILE.plan.flights.find(x=>x.id===CARFILE.plan.player.flight):null,dp=M.file&&M.file.dat&&M.file.dat.pilot||{};
 return e=>{const r=M.flights.find(x=>x.planes.includes(e)||x.onLine&&x.onLine.includes(e)),me0=fight&&e===fight.planes[0];
  if(me0)return {mine:true,text:(CAR?ab(CAR.pilot.rank)+' '+CAR.pilot.surname:ab(dp.rank)+' '+(dp.surname||LG.word(200,'Player'))).trim()};
  if(e.ground)return {mine:false,text:e.name};
  if(r&&r.mine){const c=g&&g.crew&&g.crew[e.seat|0];return {mine:true,text:(c?ab(c.rank)+' '+sur(c.name):ab(e.rankNo)+' '+sur(e.pilot||e.name)).trim()};}
  const nm=sh&&sh.get(e.planeId)||NAMES[e.planeId]||'plane',art=/^[AEIOU]/.test(nm)?LG.word(15,'an'):LG.word(12,'a');let tail='';
  if(r){if(!letters.has(r)){const k=r.sq?r.sq.id:-1;letters.set(r,String.fromCharCode(65+M.flights.filter(x=>x!==r&&x.sq&&x.sq.id===k&&letters.has(x)).length));}tail=(r.sq?' '+LG.word(13,'from')+' '+r.sq.name.replace(/\s+/g,' ').trim():'')+' ('+letters.get(r)+((e.seat|0)+1)+')';}
  return {mine:false,text:art+' '+nm+tail};};}
/* the debrief's last words (rbboard.js): the score and result as the mission gave them, the flight's members */
/* the rockets his plane carries (Acspecs.dat 148, rbfly.js specs): unless a mission of the builder left them off (its Rockets boxes) */
function rocketsFor(k){const s=SPECS[k];if(!s||!(s.rockets>0))return 0;if(!CAR&&SINGLE&&SINGLE.rockets===false)return 0;return s.rockets;}
function endLog(M){if(!window.RabRBBoard||!RabRBBoard.LOG.cur)return;const r=M&&M.result||{},fp=fight&&fight.planes||[];
 /* a career's mission as the game's generator made it: its flight in seat order, each by rank and surname (game: the board's Flight Members) */
 if(CAR&&CARFILE&&M&&M.flights&&CWORLD){const LG=RabRBBoard.LOG,mine=M.flights.find(x=>x.mine),pl=CARFILE.plan,g=pl.flights.find(x=>x.id===pl.player.flight),W=CWORLD.W,n=CAR.pilot.nation;
   const ab=k=>{const a=RabRBCareer.abbr(W,n,k|0)||'';return a&&!/\.$/.test(a)?a+'.':a;},   /* (game) Cap. Ritter, 2Lt. Marsh */me0=fp[0],st=e=>e===me0?(me.crashed||fp[0]&&fp[0].dead?4:0):e.dead?4:e.down?3:e.hp0&&e.hp<e.hp0*.5?1:0,ac=e=>e===me0?(fp[0]&&fp[0].dead?2:fp[0]&&fp[0].hp<fp[0].hp0?1:0):e.dead?2:e.hp<e.hp0?1:0;
   const crew=(mine?mine.planes:[me]).map((e,i)=>{const c=g&&g.crew&&g.crew[i]||{},who=c.player?ab(CAR.pilot.rank)+' '+CAR.pilot.surname:ab(c.rank)+' '+String(c.name||'').split(' ').pop();const k=e===me0?(fight?fight.kills:0):(M.killsBy&&M.killsBy.get(e)||[]).length;return {who:who.trim(),kills:k,status:st(e),plane:ac(e),me:e===me0};});
   const tg=pl.target,ck=window.RabRBPit&&FILES.has('cockpit.dat')?RabRBPit.cockpits(FILES.get('cockpit.dat')).get(CAR.next.plane):null,km=!!ck&&/^panel[fg]/i.test(ck.panel||'');RabRBBoard.LOG.end({me,fight,km,score:r.score!=null?r.score:M.outcome&&M.outcome.score||0,result:(r.lines||[]).join(' '),crew,lines:[],target:(LG.brief(400+(tg.kind==null?6:tg.kind))||'')+' '+(LG.brief(114)||'at')+' '+RabRBSingle.away(RabRBSingle.playerFlight(CARFILE.mis),km)+' '+(LG.brief(km?1011:1010)||(km?'kilometers':'miles'))});return;}
 /* (game) a single mission of the game's files is debriefed as a career's: his whole flight in seat order by rank and surname,
    the target with its distance, the verdict's sentences and the program's own score */
 if(!CAR&&M&&M.file&&M.flights&&CWORLD){const LG=RabRBBoard.LOG,mine=M.flights.find(x=>x.mine),W=CWORLD.W,FT=mine.f,sq=W.sq.get(FT.squadron),n=sq?sq.nation:'british',dp=M.file.dat.pilot||{},me0=fp[0]||M.file&&mine.planes.find(e=>e.p===me);
   const ab=k=>{const a=RabRBCareer.abbr(W,n,k|0)||'';return a&&!/\.$/.test(a)?a+'.':a;},o=Object.assign({},M.outcome,{realism:realismFlown(realismNow())});
   const wd=w=>w==='dead'?4:w==='serious'?2:w&&w!=='none'?1:0,st=e=>e===me0?(me.crashed||e.dead?4:wd(o.wound)):e.dead?4:e.down?3:e.dmg?wd(e.dmg.pilot.wound):0,ac=e=>e.dead||e===me0&&me.crashed?2:e.hp<e.hp0?1:0;
   const crew=mine.planes.map(e=>({who:(e===me0?ab(dp.rank)+' '+(dp.surname||'Doe'):ab(e.rankNo)+' '+String(e.pilot||'').replace(/^.* (von|van) /,'$1 ').split(' ').slice(/ (von|van) /.test(e.pilot||'')?0:-1).join(' ')).trim(),kills:e===me0?(fight?fight.kills:0):(M.killsBy&&M.killsBy.get(e)||[]).length,status:st(e),plane:ac(e),me:e===me0}));
   let score=0;try{score=RabRBCareer.score(W,{},o,RabRBCareer.result(W,o,false)).shown;}catch(e){console.warn('the score',e);}
   const ck=window.RabRBPit&&FILES.has('cockpit.dat')?RabRBPit.cockpits(FILES.get('cockpit.dat')).get(FT.planes[M.file.mis.player.position]):null,km=!!ck&&/^panel[fg]/i.test(ck.panel||'');
   const tk=FT.reach>0?FT.targetKind:M.target&&M.target.kind!=null?M.target.kind:6,dist=RabRBSingle.away(FT,km),
     tgt=(LG.brief(400+tk)||'')+' '+(LG.brief(114)||'at')+' '+dist+' '+(LG.brief(km?1011:1010)||(km?'kilometers':'miles'));
   LG.end({me,fight,km,score,result:(r.lines||[]).join(' '),crew,lines:[],target:tgt});return;}
 const crew=[{who:(CAR&&CAR.pilot?CAR.pilot.name:'Player'),kills:fight?fight.kills:0,status:me&&me.crashed||fp[0]&&fp[0].dead?4:0,plane:fp[0]&&fp[0].dead?2:fp[0]&&fp[0].hp<fp[0].hp0?1:0}];
 /* a career's debrief lists his wingmen too, as the game's board does: their kills and how they and their planes came back */
 if(CAR&&M&&M.ours)for(const w of M.ours.filter(w=>!w.passive).slice(0,3)){const d=w.dead||w.down;crew.push({who:w.pilot||w.name||'',kills:fp.filter(e=>e.by===w&&(e.dead||e.down)).length,status:w.dead?4:0,plane:d?2:w.hp<w.hp0?1:0});}
 RabRBBoard.LOG.end({me,fight,score:r.score!=null?r.score:M&&M.outcome&&M.outcome.score||0,result:(r.lines&&r.lines[0])||'',crew,lines:(r.lines||[]).slice(1)});}
function back(abort){if(window.RabRBBoard&&RabRBBoard.LOG.cur){if(abort===true)RabRBBoard.LOG.cur=null;else if(!mission)RabRBBoard.LOG.end({me,fight,score:0,lines:fight&&fight.kills?[fight.kills+' '+(fight.kills>1?'kills':'kill')]:[]});}
 if(CAR&&mission&&!mission.over&&abort!==true)mission.finish();   /* leaving a career's mission ends it: it counts as flown; Abort Mission (rbkeys.js) does not */
 CAR=null;if(window.RabRBKeys)RabRBKeys.end();document.body.classList.remove('rbfly','rbclassic','rbreadout');SND.engine(0,false);document.body.classList.remove('hudpit');if(window.RabRBPit)RabRBPit.hide();mode='hangar';if(mission){mission.end();mission=null;}if(MIS)MIS.hide();paused=false;document.body.classList.remove('bare');if(world){world.t.group.visible=false;if(world.objects)world.objects.visible=false;}for(const f of foes)f.model.visible=false;if(fight){fight.clear();fight=null;}for(const f of foes){scene.remove(f.model);dispose(f.model);}foes=[];hangarStage.visible=true;scene.fog=null;if(meModel)meModel.visible=false;if(pit&&pit.parent)pit.parent.remove(pit);$('bar').hidden=false;$('flybar').hidden=true;$('touch').hidden=true;show();
 if(SHELL&&SHELL.afterFlight)SHELL.afterFlight();}   /* a flight begun in a room goes back to that room */
$('again').onclick=()=>{if(!CAR)fly();};const togglePause=()=>{paused=!paused;for(const b of ['pauseb'])if($(b))$(b).classList.toggle('on',paused);};$('pauseb').onclick=togglePause;$('unhide').onclick=hideBars;
for(const [id,v] of [['upb',1],['downb',-1]]){const b=$(id);b.addEventListener('pointerdown',e=>{upHeld=v;e.preventDefault();});for(const ev of ['pointerup','pointercancel','pointerleave'])b.addEventListener(ev,()=>{upHeld=0;});}
/* the keys in the air are the game's own (redbaron/rbkeys.js, from RB3D.HLP): only the stick (the arrows), the guns (Space),
   the throttle's 1 to 0 and our own H (hide the buttons) and C (cockpit or outside) are here. Free move keeps its own keys */
addEventListener('keydown',e=>{keys[e.code]=true;if(mode!=='fly')return;if(e.code==='Space'){e.preventDefault();if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();}
 if(/^Arrow/.test(e.code))e.preventDefault();
 if(free&&e.code==='KeyP')togglePause();   /* Escape in Free move: the End Flight menu (rbkeys.js) */
 if(e.code==='KeyC'&&!e.ctrlKey&&!e.altKey){view=view==='cockpit'?'chase':'cockpit';e.preventDefault();}
 if(e.code==='KeyH'&&!e.ctrlKey&&!e.altKey)hideBars();
 if(/^Digit[0-9]$/.test(e.code)&&!e.ctrlKey&&!e.altKey&&!(window.RabRBKeys&&RabRBKeys.state.ap)){const n=+e.code.slice(5);thr=n===0?1:(n-1)/9;}});   /* (game) 1 is idle, 0 full throttle, the keys between in even steps */
addEventListener('keyup',e=>{keys[e.code]=false;});
let extDrag=null;   /* a mouse drag outside the cockpit swings the camera round (the game's Enter and the stick; ours) */
{let drag=null,odrag=null;const cv=renderer.domElement;cv.addEventListener('pointerdown',e=>{if(mode!=='fly'||e.pointerType!=='mouse'||e.button!==0)return;if(free)drag=[e.clientX,e.clientY];else if(view!=='cockpit')odrag=[e.clientX,e.clientY];});addEventListener('pointerup',()=>{drag=odrag=null;});
 addEventListener('pointermove',e=>{if(odrag){const d=[e.clientX-odrag[0],e.clientY-odrag[1]];extDrag=extDrag?[extDrag[0]+d[0],extDrag[1]+d[1]]:d;odrag=[e.clientX,e.clientY];return;}if(!drag)return;yawF-=(e.clientX-drag[0])*.004;pitchF=Math.max(-1.4,Math.min(1.4,pitchF-(e.clientY-drag[1])*.004));drag=[e.clientX,e.clientY];});}
function hideBars(){document.body.classList.toggle('bare');}
/* ---------- the game's keys and in-flight menus (redbaron/rbkeys.js): End Flight on Escape, the preferences on a right-click ---------- */
let GP={range:100,clouds:'full'};
if(window.RabRBKeys)RabRBKeys.attach({endWords:()=>ENDW,skill:()=>SKRULES,THREE,camera,scene:()=>scene,me:()=>me,fight:()=>fight,mission:()=>mission,world:()=>world,files:()=>FILES,view:()=>view,setView:v=>{view=v;},
  paused:()=>paused,setPaused:v=>{paused=!!v;for(const b of ['pauseb'])if($(b))$(b).classList.toggle('on',paused);},thr:()=>thr,setThr:v=>{thr=Math.max(0,Math.min(1,v));},
  flying:()=>mode==='fly'&&!!me,rooms:()=>!!(SHELL&&window.RabRBBoard),free:()=>free,rabMenu:()=>{if(RMENU)RMENU.open();},rabOpen:()=>!!(RMENU&&RMENU.isOpen()),back:()=>back(),career:()=>!!CAR,pit:()=>pit,model:()=>meModel,sound:()=>window.RabRBSound||null,hide:hideBars,
  applyPrefs:p=>{GP=p;},
  /* End Mission: the mission's own end (its debrief), or for Fly Now back to where it began; Abort: nothing kept; Restart: from the beginning */
  endMission:()=>{if(mission&&!mission.over){mission.finish();paused=false;if(SHELL&&window.RabRBBoard)setTimeout(()=>back(),0);}else back();},   /* (game) End Mission goes on to the debrief's map and board */
  abort:()=>back(true),
  restart:()=>{const c=CAR;if(mission){mission.end();mission=null;}if(MIS)MIS.hide();paused=false;CAR=c;fly();}});
/* the Rabblings menu (redbaron/rbmenu.js, ui/menu.js): the corner badge, F10, and the Rabblings button of the game's own End Flight
   menu (rbkeys.js). Everything of ours is in it; #flybar is only where the shared flight parts keep their buttons, never shown */
const pick=id=>({get:()=>{const e=$(id);return e&&e.value?e.value:keep.get(id,id==='feel'?'easy':'veteran');},set:v=>{const e=$(id);if(e&&e.onchange){e.value=v;e.onchange();}else keep.set(id,v);}});
const RMENU=window.RabRBMenu?RabRBMenu.install({flying:()=>mode==='fly'&&!!me,free:()=>free,paused:()=>paused,setPaused:v=>{paused=!!v;for(const b of ['pauseb'])if($(b))$(b).classList.toggle('on',paused);},
  view:()=>view,setView:v=>{view=v;},hide:hideBars,back:a=>back(a),shell:()=>SHELL,feel:pick('feel'),foe:pick('foe'),realism:realismMenu()}):null;
let finN=0,thr=.8,propT=0,touchFire=false,lastShots=0,myShots=0;const touch={x:0,y:0,on:false};
/* the touch stick: drag anywhere on the left half; the throttle slider on the right */
{const st=$('stick');st.addEventListener('pointerdown',e=>{touch.on=true;touch.id=e.pointerId;st.setPointerCapture(e.pointerId);touch.cx=e.clientX;touch.cy=e.clientY;});
 st.addEventListener('pointermove',e=>{if(!touch.on)return;touch.x=Math.max(-1,Math.min(1,(e.clientX-touch.cx)/70));touch.y=Math.max(-1,Math.min(1,(e.clientY-touch.cy)/70));});
 const end=()=>{touch.on=false;touch.x=touch.y=0;};st.addEventListener('pointerup',end);st.addEventListener('pointercancel',end);
 $('thr').addEventListener('input',()=>{thr=+$('thr').value/100;});
 const fb=$('firebtn');fb.addEventListener('pointerdown',e=>{touchFire=true;e.preventDefault();});for(const ev of ['pointerup','pointercancel','pointerleave'])fb.addEventListener(ev,()=>{touchFire=false;});}
let lastLever=null;
/* the controller's other buttons press the game's keys (ui/sticks.js, docs/CONTROLLERS.md): View the next of F1, F3 to F8, Target
   the nearest enemy (E), Zoom (Z, held), Weapon 2 the bombs (B), Pause (P), Menu the End Flight menu (Escape), Rabblings the Rabblings menu (F10).
   A gamepad's rudder is LB and RB here, its right stick looks about (rbpit.js) */
if(window.RabSticks){RabSticks.game({rudder:'shoulders',hat:true});
  const VIEWS=[['cockpit','F1'],['extslew','F3'],['extcam','F4'],['chase','F5'],['delayed','F6'],['flyby','F7'],['targetview','F8']];
  const tap=code=>{for(const t of ['keydown','keyup']){const e=new KeyboardEvent(t,{code,key:code,bubbles:true,cancelable:true});e.rabstick=true;document.body.dispatchEvent(e);}};
  RabSticks.keys({view:()=>{if(mode!=='fly'||free)return;const i=VIEWS.findIndex(v=>v[0]===view);tap(VIEWS[(i+1)%VIEWS.length][1]);},target:'KeyE',zoom:'KeyZ',fire2:'KeyB',pause:'KeyP',menu:'Escape',rabmenu:'F10'});}
function input(dt){const k=c=>keys[c]?1:0;let pitchIn=k('ArrowDown')-k('ArrowUp'),roll=k('ArrowRight')-k('ArrowLeft'),yawIn=0;   /* the rudder and the throttle's notches are the game's keys (rbkeys.js) */
 const J=window.RabSticks?RabSticks.read():null;   /* the stick or pad as the player set it up (ui/sticks.js): a flight stick's levers, or a gamepad's left stick, LB/RB rudder and triggers */
 if(J&&J.pad){roll+=J.roll;pitchIn+=J.pitch;yawIn-=J.yaw;if(J.throttle!==null&&J.throttle!==lastLever){thr=J.throttle;lastLever=J.throttle;}else if(J.thrRate)thr=Math.max(0,Math.min(1,thr+dt*.6*J.thrRate));}   /* the right stick and the hat look about (rbpit.js) */
 else if(!J)for(const p of navigator.getGamepads?navigator.getGamepads():[]){if(!p||p.mapping!=='standard')continue;const dz=v=>Math.abs(v)<.12?0:v;roll+=dz(p.axes[0]);pitchIn+=dz(p.axes[1]);yawIn+=(p.buttons[4]&&p.buttons[4].pressed?1:0)-(p.buttons[5]&&p.buttons[5].pressed?1:0);   /* without the Stick setup: a standard gamepad only */
  if(p.buttons[7]&&p.buttons[7].value>.05)thr=Math.min(1,thr+dt*.6*p.buttons[7].value);if(p.buttons[6]&&p.buttons[6].value>.05)thr=Math.max(0,thr-dt*.6*p.buttons[6].value);}
 const P=window.RabRBPit;if(touch.on&&!(P&&P.twoFinger)){roll+=touch.x;pitchIn+=touch.y;}if(P)yawIn+=P.rudder;
 if(!$('touch').hidden)$('thr').value=Math.round(thr*100);
 const o={pitch:Math.max(-1,Math.min(1,pitchIn)),roll:Math.max(-1,Math.min(1,roll)),yaw:Math.max(-1,Math.min(1,yawIn)),throttle:thr};
 const out=window.RabRBKeys&&!free?RabRBKeys.input(o,dt):o;
 if(window.RabInputDebug&&(RabInputDebug.isOn()||++finN%30===0)){const R=realismFlown(realismNow())||{},K=window.RabRBKeys&&RabRBKeys.state;   /* the Input test: what the plane gets, and what else turns it */
  RabInputDebug.final({roll:out.roll,pitch:out.pitch,yaw:out.yaw,throttle:out.throttle,fire:!!(keys.Space||touchFire||padFire()),torque:R.torque||'?',rudderKeys:K?K.rudder:0,autopilot:K&&K.ap||'off',
   note:R.torque==='on'?'Torque on: at full power the engine rolls the plane (most to the left, the D.H.2 to the right), as in the original; hold a little opposite stick or rudder, or turn Torque off':''},'Red Baron');}
 return out;}   /* an autopilot's hands, the rudder where the keys left it, the engine off */
const tmp=new THREE.Vector3(),camQ=new THREE.Quaternion();
/* free move: no flying and no crashing, for looking around and taking pictures. Keys move the plane like a camera, the mouse or the stick turns it */
function freeStep(dt){const k=c=>keys[c]?1:0,fast=(keys.ShiftLeft||keys.ShiftRight)?6:1;let fw=(k('KeyW')+k('ArrowUp'))-(k('KeyS')+k('ArrowDown')),turn=(k('KeyA')+k('ArrowLeft'))-(k('KeyD')+k('ArrowRight')),up=(k('KeyE')+k('Space'))-k('KeyQ')+upHeld;
 if(touch.on){fw-=touch.y;turn-=touch.x;}const sp=(40+thr*260)*fast;yawF+=turn*1.2*dt;
 const f=new THREE.Vector3(-Math.sin(yawF),0,-Math.cos(yawF));me.pos.addScaledVector(f,fw*sp*dt);me.pos.y+=up*sp*.6*dt;const g=world.t.heightAt(me.pos.x,me.pos.z)+3;if(me.pos.y<g)me.pos.y=g;
 me.quat.setFromEuler(new THREE.Euler(pitchF,yawF,0,'YXZ'));me.speed=Math.abs(fw)*sp;me.throttle=0;}
function flyStep(dt0){if(!me)return;const tc=window.RabRBKeys&&!free&&!paused?RabRBKeys.scale():1;let dt=dt0*tc;   /* time compression (rbkeys.js): the world runs on faster, the camera and the sound at their own pace */
 if(free){if(!paused)freeStep(dt);}else if(!paused&&!me.crashed&&!(fight&&fight.planes[0].dead)){const n=Math.ceil(dt/(1/120));for(let i=0;i<n;i++){const inp=input(dt/n);me.step(dt/n,inp,world.t.heightAt);if(fight)fight.step(dt/n,keys.Space||touchFire||padFire()||!!inp.fire,inp);}}
 else if(!paused&&fight&&fight.planes[0].dead&&!me.crashed){const n=Math.ceil(dt/(1/120));for(let i=0;i<n;i++)fight.step(dt/n,false,{pitch:0,roll:0,yaw:0,throttle:0});}   /* shot down (or the pilot killed): his plane goes down, and the fight goes on round it, not held in the air */
 if(mission&&!paused&&!free)mission.step(dt);
 if(window.RabSticks&&fight&&!paused&&!free)RabSticks.feel({firing:!!(keys.Space||touchFire||padFire()),hp:fight.planes[0].hp});   /* Rumble, if the player turned it on (ui/sticks.js) */
 if(window.RabRBBoard&&!free){const LG=RabRBBoard.LOG;if(!LG.cur&&!LOGGED&&fight){LOGGED=true;LG.start({map:MAPNO,t0:(mission&&mission.hour0!=null?mission.hour0:DOGC&&DOGC.hour!=null?DOGC.hour:12)*3.6e6,day:CAR?CAR.next.day:null,flyNow:!mission,kind:mission?(()=>{const KD=RabRBMission.KINDS.find(k=>k.label===mission.label||k.id===mission.kind),S=RabRBMission.cached&&RabRBMission.cached.brief;const t=SINGLE&&SINGLE.type!=null?300+SINGLE.type:KD&&KD.game;return (CARFILE?RabRBBoard.LOG.brief(300+RabRBSingle.playerFlight(CARFILE.mis).type):null)||(t&&window.RabRBBoard&&RabRBBoard.LOG.brief?RabRBBoard.LOG.brief(t):null)||mission.label||'';})():'',squadron:''});
   /* a career's mission (rbplan.js): its squadron's own name and role, and the route it was given, for the debrief's map and board */
   const MF=CAR?CARFILE:mission&&mission.file;if(MF&&!CAR&&LG.cur){LG.cur.day=RabRBCampaign.fromJulian(MF.dat.day);LG.cur.kind=LG.brief(300+RabRBSingle.playerFlight(MF.mis).type)||LG.cur.kind;}
   if(MF&&LG.cur){const PF=RabRBSingle.playerFlight(MF.mis),q=RabRBMission.cached&&RabRBMission.cached.squadrons.find(x=>x.id===PF.squadron);LG.cur.squadron=q?q.name.replace(/\s+/g,' ').trim()+' '+(LG.brief(200+q.roleNo)||''):'';LG.cur.plan={route:PF.waypoints.map(w=>[w.x,w.y]),target:MF.plan&&MF.plan.target};}
   if(LG.cur&&mission&&mission.flights)LG.cur.who=teller();}if(!paused)LG.step(fight,me,dt);else if(LG.cur&&!LG.cur.events.length&&me)LG.step(fight,me,0);}   /* the debrief's log (rbboard.js) */
 if(FNSPAWN&&!paused&&!free&&fight&&!fight.planes[0].dead){FNSPAWN.t+=dt;if(FNSPAWN.t>=FNSPAWN.every){FNSPAWN.t=0;FNSPAWN.add();}}
 if(WRECK&&!paused&&!free)WRECK.step(fight,dt);dt=dt0;
 for(const f of foes)for(const a of f.anim||[])a.show(Math.floor(propT*1.3));
 SND.frame({dt,me,id:+$('plane').value,fight,mission,camera,view,paused,free,names:NAMES,by:BY});   /* every plane's engine and guns, hits, fire, crashes, the ground, bombs: rbsound.js reads the fight as it stands */
 meModel.position.copy(me.pos);meModel.quaternion.copy(me.quat);propT+=dt*(4+me.throttle*30);for(const a of me.anim||[])a.show(Math.floor(propT));
 if(view==='top'){meModel.visible=true;if(pit)pit.visible=false;camera.position.set(me.pos.x,me.pos.y+(rb.topHeight||600),me.pos.z+1);camera.up.set(0,0,-1);camera.lookAt(me.pos);camera.up.set(0,1,0);}   /* looking straight down, for checks */
 else if(view==='cockpit'){meModel.visible=false;camera.position.copy(me.pos);camera.quaternion.copy(me.quat);if(pit&&pit.parent!==camera){camera.add(pit);}if(pit){pit.position.set(0,PIT_Y,0);pit.visible=true;}}
 else{meModel.visible=true;if(pit)pit.visible=false;const dr=extDrag;extDrag=null;
  if(!(window.RabRBKeys&&!free&&RabRBKeys.camera(view,{me,camera,dt,heightAt:world.t.heightAt,drag:dr}))){tmp.set(0,3.2,15).applyQuaternion(me.quat).add(me.pos);camera.position.lerp(tmp,1-Math.pow(.02,dt));const gh=world.t.heightAt(camera.position.x,camera.position.z)+2;if(camera.position.y<gh)camera.position.y=gh;camera.lookAt(me.pos);}}   /* the game's outside views, F3 to F8 (rbkeys.js); free move keeps the plain chase */
 if(window.RabRBPit)RabRBPit.frame(dt,{me,view,free,paused,camera,pit,pitY:PIT_Y});if(window.RabRBKeys)RabRBKeys.frame(dt);
 const alt=me.pos.y-world.t.heightAt(me.pos.x,me.pos.z),fwd=new THREE.Vector3(0,0,-1).applyQuaternion(me.quat),hd=(Math.atan2(fwd.x,-fwd.z)*180/Math.PI+360)%360;
 /* Classic shows what the game shows in the air: the cockpit and its dials, and the game's own messages along the top
    (rbkeys.js); no text of ours. The Rabblings side keeps one readout, at the bottom left, readable: the realism standard's
    plain readout (speed, height, heading, rounds, fuel) when the instruments are Balanced, and under it, in the same box,
    what the dials cannot say (the fight, the mission). In the cockpit the dials show speed and height. Free move says so */
 const inPit=view==='cockpit'&&!free,classic=RabRBLook.how.mode()==='c',readout=!!(fight&&fight.realism&&fight.realism.instruments==='readout'&&!fight.planes[0].dead);document.body.classList.toggle('hudpit',inPit);
 document.body.classList.toggle('rbclassic',classic&&!free);document.body.classList.toggle('rbreadout',readout);
 const fl=mission?'Damage '+Math.round(Math.min(1,Math.max(0,(24-fight.planes[0].hp)/24))*100)+'%   Kills '+fight.kills+'\n'+mission.line():fight&&fight.planes.length>1?fightLine():'';
 $('hud').textContent=free?(me.name||'')+'   Free move\nSpeed '+Math.round(me.speed/0.44704)+' mph   Height '+Math.round(me.pos.y*3.281)+' ft ('+Math.round(alt*3.281)+' above the ground)   Heading '+Math.round(hd)+'°':
   (me.name||'')+(inPit||readout?'':'   '+Math.round(me.speed/0.44704)+' mph   '+Math.round(me.pos.y*3.281)+' ft   '+String(Math.round(hd)).padStart(3,'0')+'°')+'   Throttle '+Math.round(me.throttle*100)+'%'+(me.stalled&&!me.onGround?'   STALL':'')+(fl?'\n'+fl:'');
 if(RVIEW&&RVIEW.el){const ro=RVIEW.el.querySelector('.rab-readout');if(ro)ro.style.bottom=classic?'8px':($('hud').offsetHeight+6)+'px';}
 $('again').hidden=!!CAR||!(me.crashed||(mission?mission.over:fight&&fight.over));}
function fightLine(){const foesUp=fight.planes.filter(q=>q.ai&&!q.dead).length,mine=fight.planes[0];let near=null,nd=1e9;for(const q of fight.planes)if(q.ai&&!q.dead){const d=q.p.pos.distanceTo(me.pos);if(d<nd){nd=d;near=q;}}
 return 'Damage '+Math.round(Math.min(1,Math.max(0,(24-mine.hp)/24))*100)+'%   Kills '+fight.kills+'   Enemies up '+foesUp+(near?'   Nearest: '+near.name+' '+Math.round(nd)+' m':'')+(fight.over==='won'?'\nAll down. Well flown.':fight.over==='lost'?'\nShot down.':'');}
/* for checks: fly the game on for some seconds in fixed steps of 1/120 s with nothing drawn. pilot(me, seconds so far) gives
   the stick ({pitch, roll, yaw, throttle, fire}); without one the player's own controls are read. */
function stepFor(secs,pilot){if(!me||free)return null;const DT=1/120;let t=0;for(;t<secs&&!me.crashed&&!(fight&&fight.planes[0].dead);t+=DT){const inp=pilot?pilot(me,t):input(DT);if(pilot&&inp.throttle!==undefined)thr=inp.throttle;me.step(DT,inp,world.t.heightAt);if(fight)fight.step(DT,!!inp.fire,inp);}
 return {t,crashed:me.crashed,onGround:me.onGround,speed:me.speed,height:me.pos.y,above:me.pos.y-world.t.heightAt(me.pos.x,me.pos.z)};}
const padFire=()=>{if(window.RabSticks)return RabSticks.read().fire;const pads=navigator.getGamepads?navigator.getGamepads():[];for(const p of pads)if(p&&p.mapping==='standard'&&p.buttons[0]&&p.buttons[0].pressed)return true;return false;};
let last=0;function loop(t=0){const dt=Math.min(.05,(t-last)/1000||0);last=t;
 if(mode==='hangar'){if(spin&&!drag)yaw+=dt*.35;camera.position.set(Math.sin(yaw)*Math.cos(pitch)*dist,40+Math.sin(pitch)*dist,Math.cos(yaw)*Math.cos(pitch)*dist);camera.lookAt(0,40,0);if(camera.parent!==scene)scene.add(camera);}
 else if(mode==='fly'){if(camera.parent!==scene)scene.add(camera);flyStep(dt);}
 RabRBLook.frame(renderer,scene,camera,mode==='fly'&&world?world.t.land:null,{objects:mode==='fly'&&world?world.objects:null,fight,paused,sim:mode==='fly'?(mission&&mission.conditions)||DOGC:null,sheet:GP.clouds==='haze'?()=>null:sheetTex});   /* Haze Only: no cloud layers */   /* the ground and its buildings kept up with the plane; the sky, light, haze, planes' look and effects (rblook.js) */
 if(mode==='fly'&&scene.fog){/* the in-flight Terrain Range (rbkeys.js): the haze nearer, over whatever the look set */const f=scene.fog,u=f.userData||(f.userData={}),k=.3+.7*Math.max(0,Math.min(100,GP.range==null?100:GP.range))/100;
   if(f.isFog){if(u.lf!==f.far){u.bn=f.near;u.bf=f.far;}f.near=u.bn*k;f.far=u.bf*k;u.lf=f.far;}else if(f.isFogExp2){if(u.ld!==f.density)u.bd=f.density;f.density=u.bd/k;u.ld=f.density;}}
 backdrop();const GX=window.RabFlyGfx,gl=mode==='fly'&&world?world.t.land:null;if(GX)GX.before(renderer,scene,camera,gl,{low:RabRBLook.quality==='low',objects:gl&&world.objects,planes:[...RabRBLook.planes.keys()]});renderer.render(scene,camera);if(GX)GX.after(scene);   /* the graphics trials (flight/gfx.js), off unless asked for */
 if(RVIEW)RVIEW.update(mode==='fly'&&fight?{fight,camera,sun:sunDir.copy(sun.position).normalize()}:{});requestAnimationFrame(loop);}
/* the look's Rooms option, Rabblings side: our painted hangar (redbaron/art/hangar.jpg) behind the aircraft, filling the screen
   as a picture does (cut, not stretched), and no green floor; Classic and the sky keep the plain colour */
let HB=null,HBready=false;
function backdrop(){const want=mode==='hangar'&&RabRBLook.on('rooms');
  if(want&&!HB){HB=new THREE.TextureLoader().load((RabRBLook.ART||'art/')+'hangar.jpg',()=>{HBready=true;});if('encoding' in HB&&THREE.sRGBEncoding)HB.encoding=THREE.sRGBEncoding;}
  if(want&&HBready){const a=innerWidth/innerHeight,i=HB.image.width/HB.image.height;if(a>i){HB.repeat.set(1,i/a);HB.offset.set(0,(1-i/a)*.42);}else{HB.repeat.set(a/i,1);HB.offset.set((1-a/i)/2,0);}
    scene.background=HB;floor.visible=false;}
  else{if(scene.background===HB&&HB)scene.background=SKY;floor.visible=true;}}
scene.add(camera);loop();
window.rb={single,gameFiles,realism:{view:()=>RVIEW,get:()=>realismNow(),set:setRealism,rules:realismRules,flown:()=>realismFlown(realismNow()),modifier:s=>{const W=CWORLD&&CWORLD.W;return W&&window.RabRBCareer?RabRBCareer.modifier(W,s):null;}},get names(){return NAMES;},has:k=>k<43&&!!FILES&&FILES.has('03'+k.toString(16).padStart(2,'0')+'8000.dts')&&!!SPECS[k],
 objects:(c,n)=>{const d=window.RabRBMission&&RabRBMission.cached;return d&&d.objects?d.objects.get(c,n):null;},get shell(){return SHELL;},get career(){return CUI;},get backdrop(){return scene.background===HB&&!!HB?'hangar':null;},get car(){return CAR;},get land(){return world&&world.t.land;},flyFor:(secs,d)=>{d=d||1/30;for(let t=0;t<secs&&me;t+=d)flyStep(d);return !!(mission&&mission.over);},   /* tests: the whole flight on, as the frames run it (the autopilot, the mission, the log) */stepFor,get paused(){return paused;},set paused(v){paused=!!v;},get specs(){return SPECS;},get sets(){return SETS;},set pitY(v){PIT_Y=v;},get fight(){return fight;},get mission(){return mission;},MAPS,get files(){return FILES;},get model(){return MODEL;},get pal(){return PAL;},get me(){return me;},get world(){return world;},fly,back,keys,set view(v){view=v;},scene,camera,renderer};
})();
