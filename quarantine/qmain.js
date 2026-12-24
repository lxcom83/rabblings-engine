/* Rabblings engine: Quarantine, the game itself: start-up, the city, the cab, fares, fights, shops and the ending.
   Our own code. The page (index.html) only lays out the screen and loads the modules; everything here uses the
   engine's shared pieces: the loading screen (ui/loadscreen.js), the 3D view (render/view3d.js), sound
   (audio/mixer.js, audio/voc.js), CD images (import/iso.js), saves (lib/saves.js), mods (mod/mods.js) and
   controllers (input/pad.js). All pictures, sounds and words come from the player's own CD. */
(function(){
'use strict';
/* sound: the CD's VOC effects and its audio tracks, through the shared mixer */
function QSOUND(){const M=RabMixer.create({});let engine=null;
  return {unlock(){M.unlock();},
    add(name,bytes){if(!bytes)return;try{const v=RabVOC.readVoc(bytes);M.add(name,v.samples,v.rate);}catch(e){}},
    has:n=>M.has(n),play:(n,o)=>M.play(n,o),
    /* the engine hum: one looping sound whose pitch follows the speed */
    engine(name,speed){if(!engine&&M.has(name))engine=M.play(name,{loop:true,vol:0.25});if(engine)engine.rate=0.6+Math.min(1.6,speed*0.12);},
    stopEngine(){if(engine){engine.stop();engine=null;}},
    async track(blob){M.stopCd();if(!blob)return;M.cd(new Int16Array(await blob.arrayBuffer()),{loop:true,vol:0.6});},
    stopMusic(){M.stopCd();},mixer:M};}
const $=id=>document.getElementById(id),Q=new URLSearchParams(location.search);
let src=null,audio=null;   /* src(name) -> bytes of a CD file; audio(n) -> a CD audio track */
let MODS=[],MODREPORT=[],NOTE='';   /* NOTE: a message for the player, shown on the strip once the city is up */
/* Step 1 and Step 2 of the loading screen (ui/loadscreen.js): the player's own CD, then any mods */
async function take(got){$('loadmsg').textContent='Reading your CD...';
 try{const img=got.all.map(x=>x.file).find(f=>/\.(nrg|iso|gog|bin)$/i.test(f.name));
  if(img){const cd=await RabIso.open(img);src=n=>cd.get(n);if(cd.audio)audio=n=>cd.audio(n);}
  else{const by=got.files;if(!by.has('SKIPIT.EXE'))throw new Error('SKIPIT.EXE was not found among your files, and no CD image was chosen.');src=async n=>{const f=by.get(n.toUpperCase());return f?new Uint8Array(await f.arrayBuffer()):null;};}
  MODS=got.mods||[];MODREPORT=got.report||[];
  const id=await src('SKIPIT.EXE');if(!id)throw new Error('SKIPIT.EXE could not be read from your CD.');
  await rules();   /* read first, so saves record the ruleset version really in use */
  QSAVE.use(RabSaves.open({game:'quarantine',id:RabSaves.fingerprint(id.subarray(0,65536)),version:1,ruleset:{version:RULESET_VERSION()},mods:MODS}));
  if(QSAVE.notes.length)NOTE=QSAVE.notes.join(' ');
  await boot();$('load').style.display='none';}
 catch(e){console.error(e);$('loadmsg').textContent=e.message;}}
RabLoad.create({box:$('loadbox'),game:'quarantine',how:{mode:()=>HOW.mode(),set:v=>HOW.all(v)},
 about:{"status": "Drive the hovercab through all six districts of Kemo City: fares, jobs, fights, the side windows, Weapon King and Repair Master, the CD music, saves and the ending. People, traffic and enemies now ride the Underground's raised roads as in the original; where its way out lies and how people and enemies move are still ours.", "bring": "your own Quarantine CD: the Nero image (.nrg) with its music, an .iso of the data track, or the CD's files."},
 start:'Start Quarantine',accept:'.nrg,.iso,.gog,.bin,.cue,.exe,.enc,.spr,.img',
 titles:[{id:'quarantine',name:'Quarantine',needs:[['*.NRG','*.ISO','*.GOG','*.BIN','SKIPIT.EXE']],note:'Your own Quarantine CD: the Nero image (.nrg), an .iso of its data track, or the files from the CD. The music plays only from a whole CD image.'}],
 ruleset:{version:2,files:['rules.yaml']},onStart:take});
const img=async n=>{const b=await src(n+'.IMG');return b?QR.readImg(b):null;};
const spr=async n=>{const b=await src(n+'.SPR');return b?QR.readSpr(b,n):null;};
const fli=async n=>{const b=await src(n+'.FLI');return b?QFLI.open(b):null;};

/* ---------- the screen and the 3D view under it ---------- */
const S=QSCREEN.Screen($('screen'));
/* the game's lens: 316 pixels of focal length across its 320, and 1.2 times that down its 200 (VGA's tall pixels) */
const FX=316,FY=379,FOG=[3,26];
const V=RabView3D.create({onError:e=>{console.error(e);$('hud').textContent='Something went wrong: '+(e.message||e)+'. The game carries on; Escape opens the menu.';},parent:$('wrap'),before:$('screen'),lens:{fx:FX,fy:FY,w:320,h:200},preserve:true,minSize:[320,200],near:0.05,far:400});
/* the Classic / Rabblings options (ui/options.js): all Classic until the player chooses; the panel that shows them is still to be agreed */
QWORLD.picture=c=>V.picture(c);
const STYLE_KEY='quarantine-pictures',styleNow=()=>{let v='';try{v=localStorage.getItem(STYLE_KEY);}catch(e){}return RabUpscale.styleOf(v);};
function pictureStyle(s){const m=V.setUpscale(s.textures==='r'?styleNow():'orig');QWORLD.smooth=m==='smooth';}
const HOW=RabOptions.game('quarantine',[{k:'view',name:'View',c:'Cockpit',r:'Full screen',why:'Draw the city behind the whole cockpit, not only through its window.'},{k:'textures',name:'Pictures',c:'Original',r:'Sharper',why:'Smooth the stair-steps on walls and signs while keeping hard edges.'},{...RabGameLooks.OPTION}],(s,k)=>{if((k==='looks'||k===null)&&RabGameLooks.current)RabGameLooks.current.choose(s.looks==='r');V.setView({full:s.view==='r'});pictureStyle(s);});
V.canvas.style.zIndex=0;$('screen').style.zIndex=1;const scene=V.scene,camera=V.camera,THREE=V.THREE;
/* the sky turns with the cab: the picture scrolls about one pixel per pixel of view */
const skyCan=document.createElement('canvas');skyCan.width=320;skyCan.height=200;const skyTex=V.texture(skyCan,{upscale:false});   /* redrawn every frame, so never copied */
let skyRGB=null;function drawSky(yaw){if(!skyRGB)return;const g=skyCan.getContext('2d'),px=FX*yaw,off=((Math.round(-px)%320)+320)%320;
 g.fillStyle='#000';g.fillRect(0,0,320,200);g.putImageData(skyRGB,-off,10);g.putImageData(skyRGB,320-off,10);skyTex.needsUpdate=true;}

/* ---------- scenes ---------- */
const SND=QSOUND();let files0exe=null;let musicOn=0;
let scene2d=null,files={},D=null,cab=null,CB=null,BAYS=[],TH=null,TK=null,GM=null,FACE=null,DGOODS=null;const keys={};
function go(s){scene2d=s;if(s&&s.enter)s.enter();}
/* CD music: track 2 with the cab's arrival at start-up, then each district's own (district + 2) while driving */
function music(n){if(musicOn===n)return;musicOn=n;if(!n){SND.stopMusic();return;}if(audio)SND.track(audio(n));}
async function boot(){
 const exe=await src('SKIPIT.EXE');files0exe=exe;
 files={gametek:await img('GAMETEK'),ieglow:await img('IEGLOW'),title:await fli('TITLE'),drake:[],intro:await fli('INTRO'),cab:await img('CABINTRO'),
  story:exe&&QEXE.story(exe),font:await spr('FONT'),savescr:await img('SAVESCR'),loadscr:await img('LOADSCR'),savefont:await spr('SAVEFONT'),option:await img('OPTION'),lit:await spr('OPTIONC'),wait:await img('WAIT')};
 for(const n of ['DRAKESS2','DRAKESS3','DRAKESS4','DRAKESS6']){const p=await img(n);if(p)files.drake.push(p);}
 SND.unlock();for(const n of ['HORN','ENG7','HOODGUN','AARGH1','AARGH2','AARGH3','TAXI1','TAXI2','TAXI3','TAXI4','TAXI8','CARDOOR','EJECT3','TING','IMPACT','EXPLO1','EXPLO2','RICOCHET','CLICKER','STAMP','QTITLE','BAYARM','NITRO'])SND.add(n,await src(n+'.VOC'));
 await rules();V.fit();if(Q.get('skip'))newGame();else go(introScene());}
/* the ruleset (rulesets/quarantine/rules.yaml): anything a mod changes there changes the game */
let RULESET=null;
async function rules(){if(RULESET)return RULESET;try{RULESET=RabYaml.parse(await (await fetch('../rulesets/quarantine/rules.yaml')).text());}catch(e){throw new Error('The game\'s rules (rulesets/quarantine/rules.yaml) could not be read: '+e.message);}
 if(MODS.length){const A=RabMods.apply({'rules.yaml':RULESET},MODS);RULESET=A.rules['rules.yaml'];MODREPORT.push(...A.report);if(MODREPORT.length)console.info(MODREPORT.join('\n'));}
 const R=RULESET,map=(dst,src,names)=>{if(!src)return;for(const [a,b] of names)if(src[a]!==undefined)dst[b]=src[a];};
 map(QGAME.RULES,R.fares,[['hail_range','hailRange'],['pick_range','pickRange'],['stop_speed','stopSpeed'],['fare_min','fareMin'],['fare_per_square','farePerSquare'],['late_per_second','latePerSecond'],['time_factor','timeFactor'],['arrive_range','arriveRange'],['run_over_speed','runOverSpeed'],['run_over_range','runOverRange'],['job_every','jobEvery'],['job_time','jobTime'],['bomb_time','bombTime'],['bomb_range','bombRange'],['job_pay','jobPay'],['job_pay_step','jobPayStep']]);
 if(R.fares&&R.fares.trip_squares){QGAME.RULES.minTrip=R.fares.trip_squares[0];QGAME.RULES.maxTrip=R.fares.trip_squares[1];}
 map(QCOMBAT.RULES,R.combat,[['fire_every','fireEvery'],['bullet_speed','bulletSpeed'],['bullet_life','bulletLife'],['bullet_damage','bulletDamage'],['enemy_bullet_damage','enemyBulletDamage'],['enemy_fire_every','enemyFireEvery'],['enemy_sight','enemySight'],['enemy_shoot_range','enemyShootRange'],['ram_damage','ramDamage'],['max_enemies','maxEnemies'],['spawn_every','spawnEvery']]);
 if(R.labels)Object.assign(LABELS,R.labels);if(R.shop_text){if(Array.isArray(R.shop_text.words))QSHOP.TEXTKEYS.words=R.shop_text.words;if(R.shop_text.first)QSHOP.TEXTKEYS.first=R.shop_text.first;}
 if(R.cab&&R.cab.jump_speed)JUMP=R.cab.jump_speed;if(R.cab&&R.cab.hover!=null)HOVER=R.cab.hover;if(R.cab&&R.cab.radius!=null)CR=R.cab.radius;
 if(R.start){const s=R.start;if(s.district!=null)START.district=s.district;if(Array.isArray(s.at))START.at=s.at;if(s.facing)START.yaw={east:-Math.PI/2,north:0,west:Math.PI/2,south:Math.PI}[s.facing]??START.yaw;
   for(const k of ['money','armour','ammo'])if(s[k]!=null)START[k]=s[k];}
 if(Array.isArray(R.districts)){const o=R.districts.filter(d=>d&&d.no!=null).map(d=>d.no);if(o.length)ORDER=o;for(const d of R.districts){if(d.name)NAMES[d.no]=d.name;if(d.music!=null)MUSIC[d.no]=d.music;}}if(R.views){if(R.views.uzi_every)UZI.every=R.views.uzi_every;if(R.views.uzi_damage)UZI.damage=R.views.uzi_damage;}
 if(R.cab){if(R.cab.top_speed)CAB.top=R.cab.top_speed;if(R.cab.reverse_speed)CAB.back=R.cab.reverse_speed;if(R.cab.accelerate)CAB.acc=R.cab.accelerate;if(R.cab.brake)CAB.brake=R.cab.brake;if(R.cab.glide)CAB.glide=R.cab.glide;}
 if(R.shops)Object.assign(QSHOP.PRICES,R.shops);
 return R;}
const CAB={top:9,back:3,acc:6,brake:14,glide:3};
function introScene(){const s=QSTART.intro(files);s.key=()=>{SND.unlock();go(menuScene());};const t=s.tick;s.tick=dt=>{t(dt);if(s.music)music(2);};music(0);return s;}
function menuScene(){music(0);SND.stopEngine();return QSTART.menu(files.option,files.lit,{playing:!!D,onPick:async k=>{
  if(k==='new')newGame();else if(k==='resume'&&D)go(cityScene());else if(k==='quit'){D=null;go(introScene());}
  else if(k==='save'&&D)go(QSAVE.scene('save',{img:files.savescr,font:files.savefont,onDone:()=>{if(QSAVE.notes.length)NOTE=QSAVE.notes.splice(0).join(' ');go(menuScene());},
    make:()=>({district:D.no,x:P.x,z:P.z,yaw:P.yaw,time:G.time,st:Object.fromEntries(['money','armour','ammo','owned','armourKind','nitro','battery','kills','jobsDone','exitOpen','ammoOf','gun','ammoMax','armourMax','batteryKind'].map(k=>[k,GM.st[k]]))})}));
  else if(k==='load')go(QSAVE.scene('load',{img:files.loadscr,font:files.savefont,onDone:()=>go(menuScene()),
    load:async v=>{await enterDistrict(v.district,v.st);Object.assign(P,{x:v.x,z:v.z,yaw:v.yaw,vel:0});G.time=v.time||0;const g=D.groundAt(P.x,P.z,D.no===5?99:0.5);P.y=(g==null?0:g)+HOVER;}}));}});}
/* the order of play (the program's list): Old Kemo, Downtown Core, The Parklands, The Projects, The Wharf, The Underground */
let ORDER=[1,0,2,3,4,5];const NAMES={},MUSIC={};
/* where a new game starts (game, from its memory: Old Kemo, square 135.5, 19.5, facing east); the ruleset can change it */
const LABELS={welcome:'',press_key:'',pickup:''};   /* the game's short words, from the ruleset */
const START={district:1,at:[69376,9984],yaw:-Math.PI/2,money:10,armour:100,ammo:250};
/* the Underground has no garages: the cab comes in at the westmost square of its longest joined stretch of road, and
   the way out is the square farthest along the road from there (ours: how the original lays out the Underground is
   not read yet). Its roads are raised: the top floor of each square is the road (seen in the original, run with the
   Underground's files in Old Kemo's place); below them is nothing to drive on. */
function walkable(D){const M=D.M,SQ=8,hs=new Map(),G=new Map();const top=(x,z)=>D.groundAt(x,z,99);
  /* a spot on the road in a square, as near its middle as there is one */
  const spot=(tx,ty,road)=>{const cx=(tx+.5)*SQ,cz=(ty+.5)*SQ;for(let r=0;r<=4;r+=.5)for(let a=0;a<16;a++){const x=cx+Math.cos(a*Math.PI/8)*r,z=cz+Math.sin(a*Math.PI/8)*r;
      if(road==null?top(x,z)!=null:[[0,0],[.5,0],[-.5,0],[0,.5],[0,-.5]].every(([u,v])=>{const g=top(x+u,z+v);return g!=null&&Math.abs(g-road)<.05;}))return {x,z};if(!r)break;}return null;};
  for(let ty=0;ty<M.h;ty++)for(let tx=0;tx<M.w;tx++){const s=spot(tx,ty,null);if(!s)continue;const g=top(s.x,s.z);G.set(tx+','+ty,g);const k=g.toFixed(2);hs.set(k,(hs.get(k)||0)+1);}
  /* the road is the height most squares share */
  let road=null,most=0;for(const [k,n] of hs)if(n>most){most=n;road=+k;}if(road==null)return null;
  const on=(x,z)=>{const g=top(x,z);return g!=null&&Math.abs(g-road)<0.05;};
  /* two squares join where the road runs across the edge between them, wide enough for the cab */
  const DIRS=[[1,0,-Math.PI/2],[-1,0,Math.PI/2],[0,1,Math.PI],[0,-1,0]];
  const links=(tx,ty)=>DIRS.filter(([dx,dy])=>{if(!G.has((tx+dx)+','+(ty+dy)))return false;const ex=(tx+.5+dx*.5)*SQ,ez=(ty+.5+dy*.5)*SQ;
    for(let s=-3.5;s<=3.5;s+=.25){const x=ex+(dy?s:0),z=ez+(dx?s:0);if([-.6,-.3,.3,.6].every(d=>on(x+dx*d,z+dy*d))&&on(x+(dy?.4:0),z+(dx?.4:0))&&on(x-(dy?.4:0),z-(dx?.4:0)))return true;}return false;});
  /* every joined stretch of road, found by walking from square to square; the biggest is the one to drive */
  const seen=new Set();let best=null;
  for(const k of G.keys()){if(seen.has(k)||Math.abs(G.get(k)-road)>0.05)continue;const comp=[],q=[k];seen.add(k);
    while(q.length){const s=q.shift();comp.push(s);const [tx,ty]=s.split(',').map(Number);for(const [dx,dy] of links(tx,ty)){const n=(tx+dx)+','+(ty+dy);if(!seen.has(n)){seen.add(n);q.push(n);}}}
    if(!best||comp.length>best.length)best=comp;}
  if(!best)return null;
  /* come in at the stretch's westmost square, and the way out is the square farthest along the road from there */
  let from=best[0];for(const s of best){const [a,b]=s.split(',').map(Number),[c2,d2]=from.split(',').map(Number);if(a<c2)from=s;}
  const dist=new Map([[from,0]]),back=new Map(),q=[from];let to=from;
  while(q.length){const s=q.shift();const [tx,ty]=s.split(',').map(Number);for(const [dx,dy] of links(tx,ty)){const n=(tx+dx)+','+(ty+dy);if(!dist.has(n)){dist.set(n,dist.get(s)+1);back.set(n,s);q.push(n);if(dist.get(n)>dist.get(to))to=n;}}}
  const path=[];for(let s=to;s;s=back.get(s)){const [tx,ty]=s.split(',').map(Number);path.unshift(spot(tx,ty,road)||spot(tx,ty,null)||{x:(tx+.5)*SQ,z:(ty+.5)*SQ});}
  const [fx,fy]=from.split(',').map(Number),dir=links(fx,fy)[0];
  return {from:path[0],to:path[path.length-1],road,yaw:dir?dir[2]:0,squares:best.length,steps:dist.get(to),path};}
/* modern looks (render/gamelooks.js; off unless the player chooses them): the cab's headlights and a night sky */
const LOOKS=window.RabGameLooks?RabGameLooks.start({V,rules:'../rulesets/quarantine/looks.yaml',store:RabGameLooks.kept(()=>HOW),unit:1,ownLight:on=>{if(D)V.setFog(on?D.shade:null,FOG[0],FOG[1]);},place:()=>'city'}):null;
async function newGame(){await enterDistrict(+(Q.get('city')||START.district),null);GM.st.money=START.money;GM.st.armour=START.armour;GM.st.ammo=START.ammo;}
async function enterDistrict(no,keep){go({draw(S){S.setPal(files.wait.pal);S.clear(0);S.pic(files.wait,0,0);S.bright=1;}});
 await new Promise(r=>setTimeout(r,30));SND.stopEngine();
 D=await QWORLD.build(THREE,src,no);D.no=no;
 scene.children.slice().forEach(c=>scene.remove(c));scene.add(D.group);
 if(LOOKS&&LOOKS.on)V.setFog(null);else V.setFog(D.shade,FOG[0],FOG[1]);
 {const id=new ImageData(320,200);for(let i=0;i<64000;i++){const v=D.sky.px[i];id.data[i*4]=D.sky.pal[v*3];id.data[i*4+1]=D.sky.pal[v*3+1];id.data[i*4+2]=D.sky.pal[v*3+2];id.data[i*4+3]=255;}skyRGB=id;}
 scene.background=skyTex;
 if(!files.ldoor){files.ldoor=await img('LDOOR35');files.uzi=await spr('UZISPR2');}
 if(!cab){cab=QCAB.Cab({cab:await img('CAB'),wheel:await spr('WHEELSPR'),font:await spr('CABFONT'),wayp:await spr('WAYP2'),radar:await spr('RADAR2'),text:(S,t,x,y)=>S.text(files.font2||files.font,t,x,y,{first:32,gap:0,space:4})});}
 if(!files.peds){files.peds=[];for(const n of ['PEDH1','PEDH2','PEDH3','PEDK1','PEDK2','PEDK3','PEDL1','PEDL2','PEDL3']){const s=await spr(n);if(s)files.peds.push(s);}
  files.cars=[];for(const n of ['JITNSPR','COMPSPR','CUBVSPR1','NOMTSPR','RMBKSPR','YZBKSPR','FALCSPR']){const s=await spr(n);if(s)files.cars.push(s);}
  const fb=await src('FARE.ENC');files.talk=fb?QFARES.parse([...fb]):[{name:'?',lines:['TAKE ME SOMEWHERE','FINE','THANKS','HURRY UP','THANKS','LATE']}];
  files.faces=[];for(let i=1;i<=62;i++){const s=await spr('BODA'+i);if(s)files.faces.push(s);}
  files.font2=await spr('FONT2');
  /* the program's vehicle list (first picture of each kind), matched to ENEMY.ENC's records */
  files.vehicles=[];for(const n of ['PUMTFR1','BOSSGUY1','CYCTSPR','4X4SPR1','CYCTWIN','MAKOCAM','BTANKER1','CUBVSPR1','CAB1SPR','COMPSPR','OFF2','SPINSPR1','BLIMSPR1','FALCSPR','CHOPSPR1','RMBKSPR','NOMTSPR','TARGSPR1','YZBKSPR','MONSTSPR','JITNSPR'])files.vehicles.push(await spr(n));
  const eb=await src('ENEMY.ENC');files.enemies=eb?QCOMBAT.readEnemies(eb):{lists:[[]],kinds:[]};
  files.fx={tracer:await spr('ETRACERS'),explo:await spr('EXPLO'),damage:await spr('DAMAGE'),missile:await spr('MISSILE1'),fire:await spr('FIRE'),plasma:await spr('PLASMA1'),mine:await spr('MINE1')};
  files.weapking=await img('WEAPKING');files.repairma=await img('REPAIRMA');files.bays=await img('BAYS0001');files.bayl=await img('BAYL0001');
  {const gb=await src('GAME.ENC'),sb=await src('BSTOCK.ENC');files.game=gb?QSHOP.readGame(gb):null;files.stock=sb?QSHOP.readStock(sb):null;}
  files.texts=files0exe?QEXE.hashTexts(files0exe):[];files.goods=QSHOP.goods(files.texts,files.game,files.stock,1);}
 BAYS=QSHOP.find(D.M,no,Math.random,QSHOP.readBays(await src('BAY'+no+'.DAT')));   /* each garage's kind from the game's BAY?.DAT */
 const WALK=no===5?walkable(D):null;D.road=WALK?WALK.road:0;   /* the height people and traffic keep to */
 TH=QTHINGS.Things(THREE,D,{peds:files.peds,cars:files.cars});scene.add(TH.group);
 TK=QFARES.Ticker();if(NOTE){TK.say(NOTE.toUpperCase());NOTE='';}
 DGOODS=QSHOP.goods(files.texts,files.game,files.stock,no);
 CB=QCOMBAT.Combat(THREE,D,TH,{sheets:files.vehicles,enemies:files.enemies,fx:files.fx,sound:n=>SND.play(n),say:t=>TK.say(t)});scene.add(CB.group);
 if(!files.missions){files.missions=[];for(let c=0;c<5;c++){const b=await src('FARE'+c+'.ENC');files.missions.push(b?QFARES.parse([...b]):[]);}}
 /* a job's targets: which vehicle, its hit points and speed (ours: the program's choice is not read yet) */
 const spawnTargets=(at,n)=>{const out=[];for(let i=0;i<n;i++){const s=TH.spot(at.x,at.z,0,1.5);if(!s)continue;const t=TH.add('enemy',s[0],s[1]);const kind=n>=5?6:1;t.sheet=files.vehicles[kind];t.kindNo=kind;t.rec=files.enemies.kinds[kind]||{hp:10,speed:16,gun:0,worth:20};t.hp=Math.max(6,t.rec.hp);t.speed=n>=5?0:Math.max(1.5,t.rec.speed/10);t.fireT=2;out.push(t);}return out;};
 if(files.game&&files.game.allow)QGAME.RULES.allowPercent=files.game.allow;
 GM=QGAME.Game(D,TH,files.talk,{labels:LABELS,district:no,missions:files.missions[no]||[],seed:no+1,spawnTargets,say:t=>TK.say(t),sound:n=>SND.play(n),face:w=>{FACE=w?files.faces[Math.floor(Math.random()*files.faces.length)]:null;}});
 if(keep){for(const k of ['money','armour','ammo','owned','armourKind','nitro','battery','kills','jobsDone','exitOpen','ammoOf','gun','ammoMax','armourMax','batteryKind'])if(keep[k]!==undefined)GM.st[k]=keep[k];}
 if(no===5)GM.st.exitOpen=false;
 /* where the DOS game starts a new game: Old Kemo, square (135.5, 19.5), facing east (read from its memory).
    In a new district the cab comes out of one of its exit garages (ours: the first). */
 let at={x:START.at[0]/D.U,z:START.at[1]/D.U,yaw:START.yaw};
 if(keep||no!==START.district){const e=BAYS.find(b=>b.kind==='exit')||BAYS[0];if(e)at={x:e.x,z:e.z+1.5*8,yaw:Math.PI};else{const w=WALK||walkable(D);if(w)at={x:w.from.x,z:w.from.z,yaw:w.yaw,road:w.road};}}
 Object.assign(P,{x:at.x,z:at.z,yaw:at.yaw,vel:0,vy:0,steer:0});const g=at.road!=null?at.road:D.groundAt(P.x,P.z,0.5);P.y=(g==null?0:g)+HOVER;
 if(!keep)G={time:0,special:0,started:!!Q.get('go')};else{G.started=true;}
 if(no===5){const w=WALK;GM.st.target=w?{x:w.to.x,z:w.to.z}:{x:P.x,z:P.z};GM.st.label='EXIT';TK.say('THE UNDERGROUND: FIND THE WAY OUT OF KEMO');}
 TK.say((NAMES[no]||QR.CITIES[no].name).toUpperCase());music(MUSIC[no]!=null?MUSIC[no]:no+2);TH.fill(P.x,P.z,26,6);go(cityScene());}
/* the next district, through an open exit garage */
function nextDistrict(){const i=ORDER.indexOf(D.no),next=ORDER[i+1];if(next===undefined){ending();return;}enterDistrict(next,Object.assign({},GM.st));}
/* the end: END.FLI, then the ending pictures */
async function ending(){music(0);SND.stopEngine();const f=await fli('END'),pics=[];for(const n of ['ENDSS2','ENDSS3','ENDSS4']){const p=await img(n);if(p)pics.push(p);}
 const parts=[];if(f)parts.push(QSTART.film(f,60,{}));for(const p of pics)parts.push(QSTART.still(p,3));let i=0,t=0;
 go({name:'end',tick(dt){t+=dt;if(parts[i]&&t>=parts[i].len){t=0;i++;}if(i>=parts.length){D=null;go(introScene());}},draw(S){S.hole=-1;if(parts[i])parts[i].draw(S,t);},key(e){if(e.code==='Escape'){D=null;go(introScene());}}});}

/* ---------- driving the hovercab ---------- */
let HOVER=0.19,CR=0.35;const P={x:0,y:1,z:0,yaw:0,pitch:0,vel:0,vy:0,steer:0,free:false,look:0,uzi:0};let G={};
function cityScene(){return {name:'city',
 key(e){if(e.code==='Escape'){go(menuScene());return;}if(!G.started){G.started=true;return;}if(e.code==='KeyH')SND.play('HORN');
  /* F1, F2, F3: look out of the left window, ahead, out of the right window (game) */
  if(e.code==='F1'){P.look=-1;e.preventDefault();return;}if(e.code==='F2'){P.look=0;e.preventDefault();return;}if(e.code==='F3'){P.look=1;e.preventDefault();return;}
  /* Z jumps the cab (ours: the height) */
  if(e.code==='KeyZ'&&P.onGround){P.vy=JUMP;SND.play('NITRO',{vol:.5});return;}if(e.code==='KeyM'){SND.stopEngine();go(QMAP.mapScene(D,{P,bays:BAYS,way:()=>GM.way(P),setTarget:b=>GM.setTarget(b),font:files.font,onLeave:()=>go(cityScene())}));return;}if(GM.key(e,P))return;if(e.code==='KeyF'&&Q.get('debug'))P.free=!P.free;},
 tick(dt){const f=(keys.ArrowUp||keys.KeyW?1:0)-(keys.ArrowDown||keys.KeyS?1:0),turn=(keys.ArrowLeft||keys.KeyA?1:0)-(keys.ArrowRight||keys.KeyD?1:0);
  P.steer+=(turn-P.steer)*Math.min(1,dt*8);
  if(!G.started){render();return;}G.time+=dt;
  if(P.free){const sp=(keys.ShiftLeft?20:6)*dt;P.yaw+=turn*1.8*dt;P.x+=-Math.sin(P.yaw)*f*sp;P.z+=-Math.cos(P.yaw)*f*sp;if(keys.KeyQ)P.y+=sp;if(keys.KeyE)P.y-=sp;}
  else{P.vel+=f*(f*P.vel<0?CAB.brake:CAB.acc)*dt;if(!f)P.vel-=Math.sign(P.vel)*Math.min(Math.abs(P.vel),CAB.glide*dt);P.vel=Math.max(-CAB.back,Math.min(CAB.top,P.vel));
   P.yaw+=turn*(1.2+Math.min(1,Math.abs(P.vel)/6))*dt;const ox=P.x,oz=P.z;P.x+=-Math.sin(P.yaw)*P.vel*dt;P.z+=-Math.cos(P.yaw)*P.vel*dt;
   /* in the Underground the cab cannot drive off the raised road: where there is no road ahead it slides along the edge (ours) */
   if(D.no===5){const t=P.y-HOVER+.4,ok=(x,z)=>D.groundAt(x,z,t)!=null;if(!ok(P.x,P.z)){if(ok(P.x,oz))P.z=oz;else if(ok(ox,P.z))P.x=ox;else{P.x=ox;P.z=oz;}P.vel*=.85;}}
   if(D.pushOut(P,CR,P.y-HOVER,P.y+.2))P.vel*=.6;
   const g=D.groundAt(P.x,P.z,P.y-HOVER+.4);P.onGround=g!=null&&P.y<=g+HOVER+.02;if(g!=null){const want=g+HOVER;if(P.y<want&&P.vy<=0){P.y+=Math.min(want-P.y,6*dt+(want-P.y)*.3);P.vy=0;}else{P.vy-=9*dt;P.y=Math.max(want,P.y+P.vy*dt);if(P.y===want)P.vy=0;}}
   else{P.vy-=9*dt;P.y+=P.vy*dt;if(P.y<-20){P.y=4;P.vy=0;}}}
  TH.tick(dt,P);TH.fill(P.x,P.z,26,6);GM.tick(dt,P);
  if(P.look){const fwd=keys.Space;keys.Space=false;CB.tick(dt,P,GM.st,keys,DGOODS&&DGOODS.weapons);keys.Space=fwd;uzi(dt);}else CB.tick(dt,P,GM.st,keys,DGOODS&&DGOODS.weapons);TH.sweep();
  if(GM.st.armour<=0&&!G.over){G.over=3;TK.clear();TK.say('YOUR CAB HAS BEEN DESTROYED');SND.play('EXPLO1');}
  if(G.over){G.over-=dt;P.vel=0;if(G.over<=0){D=null;go(introScene());return;}}
  enterBay(dt);
  if(D.no===5&&GM.st.target&&Math.hypot(GM.st.target.x-P.x,GM.st.target.z-P.z)<1.5*8){ending();return;}
  if(GM.st.hurt)GM.st.hurt=Math.max(0,GM.st.hurt-dt);TK.tick(dt);SND.engine('ENG7',Math.abs(P.vel));
  render();},
 draw(S){S.hole=0;S.setPal(D.pal);S.clear(0);
  if(P.look){side(S);S.bright=1;return;}   /* the side windows show no message strip (game) */
  const st=GM.st;cab.draw(S,{money:st.money,time:G.time,armour:st.armour,ammo:st.ammo,special:(GM.st.special!=null?((GM.st.ammoOf||{})[GM.st.special]|0):0),way:GM.way(P),face:FACE&&FACE[0],heading:((-P.yaw)%(2*Math.PI)+2*Math.PI)%(2*Math.PI),steer:-P.steer,speed:Math.abs(P.vel)*12});
  if(!G.started&&files.font){const a=LABELS.welcome,b=LABELS.press_key;S.text(files.font,a,(320-S.measure(files.font,a))>>1,88);S.text(files.font,b,(320-S.measure(files.font,b))>>1,96);}
  TK.draw(S,files.font2||files.font,193,{first:32,gap:0,space:4});
  if(GM.st.hurt&&files.fx.damage){const d=files.fx.damage[28+Math.floor(Math.random()*8)];if(d)S.spr(d,120+Math.random()*80|0,60+Math.random()*40|0);}
  S.bright=1;}};}
/* a garage: drive in slowly and the Vendomatic links up */
let bayCool=0;
function enterBay(dt){bayCool=Math.max(0,bayCool-dt);if(bayCool>0||Math.abs(P.vel)>2.5)return;
 const b=BAYS.find(b=>Math.hypot(b.x-P.x,b.z-P.z)<0.35*8);if(!b)return;
 const out=()=>{P.x-=-Math.sin(P.yaw)*1.4*8;P.z-=-Math.cos(P.yaw)*1.4*8;P.vel=0;bayCool=3;go(cityScene());};
 SND.stopEngine();SND.play('BAYARM');const pic=b.kind==='exit'?files.bayl:files.bays;let t=0;
 go({name:'bay',tick(dt){t+=dt;if(t>1.6){if(b.kind==='exit'){if(GM.st.exitOpen||Q.get('debug')){nextDistrict();return;}TK.say('RESTRICTED ACCESS');out();return;}
   go(QSHOP.shopScene(b.kind,S,{img:b.kind==='weapon'?files.weapking:files.repairma,font:files.font,small:files.font2,goods:DGOODS,G:GM.st,say:t=>TK.say(t),sound:n=>SND.play(n),onLeave:out}));}},
  draw(S){S.hole=-1;S.setPal(pic.pal);S.clear(0);S.pic(pic,0,0);S.bright=Math.min(1,t/0.4);},key(e){if(e.code==='Escape')out();}});}
function render(){if(TH)TH.draw(P);if(CB)CB.draw(P);const yaw=P.yaw-P.look*Math.PI/2;camera.position.set(P.x,P.y,P.z);camera.rotation.set(P.pitch,yaw,0,'YXZ');drawSky(yaw);V.render();}
/* the side windows: LDOOR35.IMG is the cab's left door from inside; the right one is the same picture turned over (game).
   Colour 0 is the window, where the 3D view shows. */
let JUMP=4.2;   /* (ours) the cab's jump: its speed upwards, in squares of 8 a second */
function flip(p){const out=new Uint8Array(p.px.length);for(let y=0;y<p.h;y++)for(let x=0;x<p.w;x++)out[y*p.w+x]=p.px[y*p.w+p.w-1-x];return Object.assign({},p,{px:out});}
function side(S){const L=files.ldoor;if(!L)return;S.hole=0;S.setPal(L.pal);S.clear(0);S.pic(P.look<0?L:(files.rdoor||(files.rdoor=flip(L))),0,0,{key:0});
  /* the Uzi held out of the window while Space is down (ours: where it is drawn, how fast it fires and what it does) */
  if(P.uziShow>0&&files.uzi&&files.uzi.length){const f=files.uzi[Math.min(files.uzi.length-1,(P.uziFrame|0)%Math.min(5,files.uzi.length))];if(f){const x=P.look<0?96:224-f.w,y=150-f.h;S.spr(P.look<0?f:(f.flip||(f.flip=flip(f))),x,y);}}}
function uzi(dt){P.uziShow=Math.max(0,(P.uziShow||0)-dt);if(!keys.Space||GM.st.ammo<=0)return;P.uziShow=.25;P.uziFrame=(P.uziFrame||0)+dt*20;
  P.uzi-=dt;if(P.uzi>0)return;P.uzi=UZI.every;GM.st.ammo=Math.max(0,GM.st.ammo-1);SND.play('HOODGUN',{vol:.6,rate:1.3});
  if(CB.shootFrom)CB.shootFrom(P,P.yaw-P.look*Math.PI/2,UZI.damage);}
const UZI={every:0.12,damage:2};   /* (ours) */
function RULESET_VERSION(){return RULESET&&RULESET.version||1;}

addEventListener('keydown',e=>{if(menuPaused||$('load').style.display!=='none')return;keys[e.code]=true;SND.unlock();if(scene2d&&scene2d.key)scene2d.key(e);if(/^Arrow|Space|^Alt|^Control|^F[1-3]$/.test(e.code))e.preventDefault();});
addEventListener('keyup',e=>{keys[e.code]=false;});
let last=0;function frame(t){const dt=Math.min(.1,(t-last)/1000||0);last=t;
 if(!scene2d)return;S.hole=-1;if(scene2d.tick&&!menuPaused)scene2d.tick(dt);scene2d.draw(S);S.present();   /* the Rabblings menu holds everything still */
 if(Q.get('debug'))$('hud').textContent=`x ${(P.x*64)|0} y ${(P.z*64)|0} sq ${(P.x/8).toFixed(1)},${(P.z/8).toFixed(1)}`;}
/* the Rabblings badge and menu (ui/menu.js): pauses the game, and changes how it plays and the controls mid-game */
let menuPaused=false;
const MENU=window.RabMenu?RabMenu.create({game:'quarantine',title:'Quarantine',how:HOW,
 settings:[RabUpscale.setting({under:'textures',label:'Style',get:()=>HOW.set.textures==='r'?styleNow():'orig',set(v){if(v==='orig'){HOW.choose('textures','c');return;}try{localStorage.setItem(STYLE_KEY,v);}catch(e){}HOW.choose('textures','r');},
  note:'How pictures are made larger. Crisp rounds the corners and keeps hard edges, Finer does it twice, Smooth blends the pixels. Seen from the next district you enter.'})],
 pause(){menuPaused=true;for(const k in keys)keys[k]=false;},resume(){menuPaused=false;for(const k in keys)keys[k]=false;}}):null;
V.start((dt,t)=>frame(t),{selfDraw:true});   /* the shared redraw loop; the scenes draw the view themselves */
window.qlab={P,walk:()=>walkable(D),get D(){return D;},get scene(){return scene2d;},go,keys,get files(){return files;},get G(){return G;},newGame,get TH(){return TH;},get GM(){return GM;},get TK(){return TK;},get CB(){return CB;},get BAYS(){return BAYS;},enterDistrict,nextDistrict,ending};

/* controllers and keys, through the shared set-up (input/pad.js) */
if(window.RabPad)RabPad.setup({game:'quarantine',active:()=>!!(scene2d&&scene2d.name==='city'),menus:[],actions:[
 {id:'go',label:'Accelerate',key:'ArrowUp',pad:['b7','a1-']},{id:'back',label:'Brake and reverse',key:'ArrowDown',pad:['b6','a1+']},
 {id:'left',label:'Steer left',key:'ArrowLeft',pad:['a0-','b14']},{id:'right',label:'Steer right',key:'ArrowRight',pad:['a0+','b15']},
 {id:'fire',label:'Hood guns (Uzi out of a side window)',key:'Space',pad:['b0']},{id:'special',label:'Fire the special weapon',key:'ControlLeft',pad:['b1']},
 {id:'pick',label:'Next special weapon',key:'AltLeft',pad:['b3']},{id:'jump',label:'Jump',key:'KeyZ',pad:['b2']},
 {id:'lookL',label:'Look out of the left window',key:'F1',pad:['b4']},{id:'lookA',label:'Look ahead',key:'F2',pad:['b10']},{id:'lookR',label:'Look out of the right window',key:'F3',pad:['b5']},
 {id:'yes',label:'Yes (to a passenger)',key:'KeyY',pad:['b12']},{id:'no',label:'No (to a passenger)',key:'KeyN',pad:['b13']},{id:'eject',label:'Eject the passenger',key:'KeyE',pad:['b11']},
 {id:'map',label:'Map',key:'KeyM',pad:['b8']},{id:'horn',label:'Horn',key:'KeyH',pad:[]},{id:'menu',label:'Menu',key:'Escape',pad:['b9']}]});
/* any failure reaches the player in words */
addEventListener('error',e=>{const m=$('loadmsg');if(m&&$('load').style.display!=='none')m.textContent='Something went wrong: '+(e.message||e);else{$('hud').textContent='Something went wrong: '+(e.message||e)+'. Press Escape for the menu.';}});
})();
