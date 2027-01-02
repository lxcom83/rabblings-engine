/* Rabblings engine: World of Aden: Thunderscape, the game itself: start-up screens, Create Party, the world, scripts,
   fights, spells, shops, saves and music. Our own code. The page (index.html) only lays out the screen and loads the
   modules; everything here uses the engine's shared pieces: the loading screen (ui/loadscreen.js), the 3D view
   (render/view3d.js), sound (audio/mixer.js), CD images (import/iso.js), saves (lib/saves.js), mods (mod/mods.js),
   settings (ui/options.js) and controllers (input/pad.js). All pictures, sounds and words come from the player's copy. */
'use strict';
/* a classic script on purpose: its top-level names are the page's, so the test pages can reach them */
const $=id=>document.getElementById(id),T=THUNDER;
/* settings: one key for the game (ui/options.js); the older thunder-options, thunder-sound and thunder-light are folded in once */
const SET=RabOptions.store('thunder',{options:'thunder-options',sound:'thunder-sound',light:'thunder-light'});
let RULESET_VERSION=2;   /* replaced by the version written in the ruleset files once they are read */
let baseMons=[],OT={byId:new Map(),byName:new Map()},monPics=new Map(),monTypes=new Map(),monGroup=null,spawned=0,src=null,sndSrc=null,dat=null,pal=null,glb=[],M=null,mapNo=1,world=null,trig=[],texts=new Map(),vars={},busy=false,worldDirty=false,gen=0,cubes=[],cubeGroup=null,usedCube=null,doors={};   /* door state by square (y*256+x): 0 shut, 3 open; locks separate */
/* gen counts map loads: a script started on one map stops if the map changes while it waits */
/* ---------- files: a CD image or loose files ---------- */
let MODS=[],MODREPORT=[],SAVES=null;
async function take(got){$('loadmsg').textContent='Reading your files...';const list=got.all.map(x=>x.file);MODS=got.mods||[];MODREPORT=got.report||[];
 const mels=new Map(list.filter(f=>/^\d+\.MEL$/i.test(f.name)).map(f=>[f.name.toUpperCase(),f]));
 sndSrc=async id=>{const f=mels.get(id+'.MEL');return f?new Uint8Array(await f.arrayBuffer()):null;};
 try{const img=list.find(f=>/\.(gog|iso|bin|img)$/i.test(f.name)&&f.size>50e6);
  if(img){const im=await RabIso.open(img);src=n=>im.get('THUNDER/'+n);}
  else{const by=new Map(list.map(f=>[f.name.toUpperCase(),f]));if(!by.has('THUNDER.DAT'))throw new Error('Could not find game.gog or THUNDER.DAT.');
   const path=n=>{const k=n.toUpperCase();for(const [p,f] of got.byPath)if(p===k||p.endsWith('/'+k))return f;return null;};
   src=async n=>{const f=by.get(n)||path(n);return f?new Uint8Array(await f.arrayBuffer()):null;};}
  const d=await src('THUNDER.DAT');if(!d)throw new Error('THUNDER.DAT is missing from the CD image.');dat=T.readDat(d);
  await rules();   /* read first, so saves record the ruleset version really in use */
  SAVES=RabSaves.open({game:'thunderscape',id:RabSaves.fingerprint(d.subarray(0,65536)),version:1,ruleset:{version:RULESET_VERSION},mods:MODS});
  for(let k=0;k<4;k++)SAVES.legacy('thunder-save-'+k,String(k),null,v=>v);
  for(const t of texCache.values())if(t)t.dispose();texCache.clear();vars={};
  pal=T.readPalette(dat.get('genpal'));const gb=await src('THUNDER.GLB')||new Uint8Array(0);glb=T.readGlobals(gb);OT=T.readObjectTypes(gb);monPics=T.readMonsterPictures(gb);monTypes=new Map();baseMons=T.readBaseMonsters(gb);
  tracks=new Map(list.filter(f=>/^Track\d+\.ogg$/i.test(f.name)).map(f=>[+f.name.match(/\d+/)[0],f]));
  shapes=new Map(list.filter(f=>/\.SHP$/i.test(f.name)).map(f=>[f.name.toUpperCase().replace(/\.SHP$/,''),f]));
  $('load').style.display='none';await rules();
  if(LAB||!shapes.size){await loadMap(1,8.5,52.5,-Math.PI/2);learnMonsters();if(!shapes.size&&!LAB)toast('Add the game folder\'s SHAPE folder for the start-up screens.');}
  else frontMain();}
 catch(e){$('loadmsg').textContent='Could not read the files: '+e.message;}}
RabLoad.create({box:$('loadbox'),game:'thunderscape',rules:['thunderscape'],how:{mode:()=>HOW.mode(),set:v=>HOW.all(v)},
 about:{"status": "Plays from the start-up films and Create Party through the maps, fights, spells, shops, saves and the ending, by the original's own rules read from its program. A few numbers are still ours and are listed with the game.", "bring": "your GOG copy's game.gog, plus the installed folder's SHAPE, SOUND and MUSIC folders for the start-up screens, sound and music (dropping the whole folder works).", "buy": {"label": "World of Aden: Thunderscape on GOG", "href": "https://www.gog.com/en/game/thunderscape"}},
 start:'Start Thunderscape',accept:'.gog,.iso,.bin,.img,.dat,.glb,.map,.fnt,.smk,.mel,.raw,.ogg,.shp',
 titles:[{id:'thunderscape',name:'World of Aden: Thunderscape',needs:[['*.GOG','*.ISO','*.BIN','THUNDER.DAT']],
  note:'Your own copy: the GOG copy\'s game.gog is enough to play. Add the installed game folder too for the start-up screens (its SHAPE folder), the sound effects (SOUND) and the music (MUSIC).'}],
 ruleset:{version:RULESET_VERSION,files:['characters.yaml','spells.yaml','items.yaml','combat.yaml','party.yaml','levels.yaml','music.yaml','stores.yaml']},onStart:take});
/* ---------- the original's screens around the adventure: films, the main menu, Create Party (front.js, gen.js) ---------- */
const LAB=/[?&]lab=1/.test(location.search);let shapes=new Map(),tracks=new Map(),RULES=null;
async function rules(){if(RULES)return RULES;const R={},files={};for(const f of ['characters','spells','items','combat','party','levels','music','stores']){let t;try{t=await (await fetch('../rulesets/thunderscape/'+f+'.yaml?v=20270101h')).text();files[f+'.yaml']=RabYaml.parse(t);}catch(e){throw new Error('The game\'s rules ('+f+'.yaml) could not be read: '+e.message);}}
 {const v=Math.max(...Object.values(files).map(d=>d&&+d.version||0));if(v)RULESET_VERSION=v;}   /* the game's own version, before any mod is laid over it */
 if(MODS.length){const A=RabMods.apply(files,MODS);Object.assign(files,A.rules);MODREPORT.push(...A.report);if(MODREPORT.length)toast(MODREPORT[0]);}
 for(const f of Object.keys(files)){const d=files[f],k=f.replace(/\.yaml$/,'');if(k==='characters')R.characters=d;else if(k==='combat')R.combat=d;else Object.assign(R,d);}CB=new TSCombat.Combat(R);Object.defineProperty(CB,'difficulty',{get:()=>Math.max(0,Math.min(100,OPT.difficulty==null?50:OPT.difficulty|0))});return RULES=R;}
let CB=null;   /* the Combat Menu's rules (combat.js) */
const FRQ={q:[],w:null,hit:false};
function frPush(e){if(e.type!=='move'&&e.type!=='up')FRQ.hit=true;if(FRQ.w){const w=FRQ.w;FRQ.w=null;w(e);}else{if(e.type==='move'&&FRQ.q.length&&FRQ.q[FRQ.q.length-1].type==='move')FRQ.q.pop();FRQ.q.push(e);if(FRQ.q.length>60)FRQ.q.shift();}}
{const fc=$('front').firstElementChild,at=e=>{const r=fc.getBoundingClientRect();return {x:Math.floor((e.clientX-r.left)/r.width*320),y:Math.floor((e.clientY-r.top)/r.height*200)};};
 fc.addEventListener('pointermove',e=>frPush({type:'move',...at(e)}));fc.addEventListener('pointerdown',e=>{e.preventDefault();frPush({type:'down',button:e.button,...at(e)});});fc.addEventListener('pointerup',e=>frPush({type:'up',button:e.button,...at(e)}));
 fc.addEventListener('contextmenu',e=>e.preventDefault());fc.addEventListener('wheel',e=>{e.preventDefault();frPush({type:'wheel',dy:e.deltaY,...at(e)});},{passive:false});
 addEventListener('keydown',e=>{if($('front').hidden)return;e.preventDefault();frPush({type:'key',key:e.key});});}
function frontIO(){const fc=$('front').firstElementChild,g=fc.getContext('2d'),img=g.createImageData(320,200);
 return {show(S){S.rgba(img.data);g.putImageData(img,0,0);},smooth:on=>{fc.style.imageRendering=on?'auto':'';},wait:ms=>new Promise(r=>setTimeout(r,ms)),now:()=>performance.now(),
  input(){return new Promise(r=>{if(FRQ.q.length)return r(FRQ.q.shift());FRQ.w=r;});},
  /* the next input, or null after ms (a held button repeats on that) */
  poll(ms){return new Promise(r=>{if(FRQ.q.length)return r(FRQ.q.shift());const w=e=>{clearTimeout(t);r(e);};FRQ.w=w;const t=setTimeout(()=>{if(FRQ.w===w)FRQ.w=null;r(null);},ms);});},skip(){if(!FRQ.hit)return false;FRQ.hit=false;FRQ.q.length=0;return true;},
  sound(samples,rate){audio();MIX.remove('film');MIX.add('film',samples,rate);const h=MIX.play('film',{});return h?{stop(){h.stop();}}:null;}};}
async function frontArt(){const pal0=T.readPalette(dat.get('genpal')),cache=new Map(),fonts=new Map(),films=new Map();
 for(const [k,f] of shapes)cache.set(k,TSFront.readShp(new Uint8Array(await f.arrayBuffer())));
 for(const n of ['SMALL','STONE']){const b=await src(n+'.FNT');if(b)fonts.set(n,TSFront.readFont(b));}
 for(const n of [1,2]){const b=await src('CINE/'+n+'.SMK');if(b)films.set(n,b);}
 return {pal:pal0,shp:n=>cache.get(n)||[],font:n=>fonts.get(n),film:n=>films.has(n)?RabSmk.openSmk(films.get(n)):null};}
let made=[];   /* the party made with Create Party; empty means the game's own four */
async function frontMain(again){busy=true;fight=null;hudState.combat=null;const R=await rules(),art=await frontArt(),F=new TSFront.Front(art,frontIO()),G=new TSGen.Gen(F,R);
 $('front').hidden=false;$('bar').style.visibility='hidden';FRQ.q.length=0;FRQ.hit=false;
 try{if(!again)await F.boot();
  for(;;){FRQ.hit=false;const c=await F.menu();
   if(c==='intro'){await F.film(1);continue;}
   if(c==='create'){made=(await G.createParty(made.slice())).filter(Boolean);continue;}
   if(c==='exit'||c===null){$('front').hidden=true;$('load').style.display='flex';return;}
   if(c==='load'){pendingLoad=await frontLoad(F,art);if(!pendingLoad)continue;}
   break;}}
 catch(e){console.error(e);}
 $('front').hidden=true;$('bar').style.visibility='';hudOn(art);busy=false;if(pendingLoad){const d=pendingLoad;pendingLoad=null;await startGame(made,true);await loadState(d);}else await startGame(made);}
let pendingLoad=null;
/* Load Game on the main menu: the load / save screen on the start-up screen; resolves to the chosen save or null */
async function frontLoad(F,art){let done=false,got=null;const sc=new TSScreens.LoadSave(art,saveSlots(),async(kind,k)=>{
  if(kind==='save')return {msg:'Start a game first to save it.'};if(kind==='dos'){done=true;return {};}
  if(kind==='load'){const r=loadSlot(k);if(!r.ok)return {msg:r.error};got=r.data;done=true;return {};}},()=>{done=true;});
 while(!done){F.S.clear(0);sc.draw(F.S);F.show();const e=await F.io.input();if(!e)continue;if(e.type==='move')sc.move(e.x,e.y);else if(e.type==='down')await sc.down(e.x,e.y,e.button);else if(e.type==='key')sc.key(e.key);}
 return got;}
/* Start Game: the made party, or the game's own four (Gonchar, Delias, Fylo, Turoc) */
/* ---------- the classic frame (hud.js) ---------- */
let WIDE=null,HUD=null,hudS=null,hudImg=null,hudState={active:0,hot:null,down:null,on:{}},hudArt=null;
function hudOff(){$('mapsel').style.display=$('files').style.display='';HUD=null;$('hud').hidden=true;document.body.classList.remove('classic');fit();}
function hudOn(art){$('mapsel').style.display=$('files').style.display='none';HUD=new TSHud.Hud(art);hudArt=art;hudS=new TSFront.Screen();hudS.pal.set(art.pal);const c=$('hud');hudImg=c.getContext('2d').createImageData(320,200);c.hidden=false;document.body.classList.add('classic');fit();}
/* (ours) the painted bar and frame under the game's own words (painted.js); while its pictures load, or if one is missing, the game's own are drawn */
let PAINT=false,PT=null;
function paintDraw(a){const want=!!(WIDE&&!WIDE.phone&&WIDE.style!=='original'&&HUD&&window.TSPainted),c=$('hudhd');if(!want||hudState.screen){PAINT=false;if(c&&!c.hidden)c.hidden=true;return;}if(!PT){PT=new TSPainted(c);if(window.TSSpells)TSSpells.load();}
 const one=m=>({key:m.portrait,face:m.portrait!=null&&HUD.small[m.portrait]?PT.face(HUD.small[m.portrait],hudS.pal,m.portrait):null,f:m.max?Math.max(0,m.hp)/m.max:0,hurt:m.hp<=0||m.hp<m.max*.3,dead:m.hp<=0}),K=hudState.combat&&!hudState.combat.resolving?hudState.combat:null;
 PAINT=PT.draw({frame:WIDE.frame,facing:a,active:hudState.active,hot:hudState.hot,down:hudState.down,on:hudState.on,party:party.map(one),buttons:sideButtons(!!hudState.combat),mapZ:mapOn()?mapSize():0,combat:K?{key:K.portrait,face:K.portrait!=null&&HUD.small[K.portrait]?PT.face(HUD.small[K.portrait],hudS.pal,K.portrait):null,f:K.maxhp?K.hp/K.maxhp:0,icons:(K.icons||[]).map(i=>i?{n:i.icon,ok:!!i.ok,pic:HUD.CB[i.icon]?PT.face(HUD.CB[i.icon],hudS.pal,'c'+i.icon):null}:null),hot:K.hot,down:K.down}:null},{W:innerWidth,H:innerHeight,k:innerWidth/WIDE.w,ky:innerHeight/200,dx:WIDE.dx});c.hidden=!PAINT;WIDE.buttons=PAINT?sideButtons(!!hudState.combat):null;WIDE.panel=PAINT?PT.panel:null;}
/* (ours) the full screen's buttons: the game's own three on the left of the faces; where the window leaves room at the side, six more that stay in a fight
   too, and three for walking about in place of the right-hand ones. {id, pic, tip, x, y, w, h, off}, in the original's pixels */
let RUN=false,worldN=0;   /* worldN: how often the map itself has changed */
const canPause=()=>!busy&&(!fight||fight.classic&&!fight.busy&&!fight.panel&&!!hudState.combat&&!hudState.combat.resolving);
function sideButtons(inFight){const out=[],dx=WIDE.dx,add=(id,pic,tip,x,y,w,h,off)=>out.push({id,pic,tip,x,y,w:w||18,h:h||15,off:!!off}),side=dx>=28;
 if(!inFight){add('missile','missile','Shoot',18,170);add('spell','spell','Cast a spell (C)',36,170);add('crouch','crouch','Crouch',27,185);}
 if(side){const L=[['map','map','Map (M)'],['disk','save','Load or save',inFight],['options','options','Options (O)'],['bag','bag','Bag (I)',inFight],['journal','journal','Journal'],['sound','sound',sndOn?'Sound off':'Sound on',!sndOn]],n=dx>=52?3:2,w=n===3?18:13,h=n===3?15:10,x0=(inFight?17:15)-n*w;L.forEach((b,i)=>add(b[0],b[1],b[2],x0+(i%n)*w,170+Math.floor(i/n)*h,w,h,b[3]));
  if(!inFight){add('use','use','Use (E)',268,170);add('run','run','Run (Shift)',286,170);add('look','look','Look up and down',277,185);}}
 else if(!inFight){add('map','map','Map (M)',268,170);add('disk','save','Load or save',286,170);add('options','options','Options (O)',277,185);}
 return out;}
/* (ours) a small map in the bottom corner: what has been seen round the party. A click opens the whole map, the wheel shows more or less */
let mapSpan=Math.max(9,Math.min(41,+SET.get('mapSpan',17)||17)),mapSig='';
function mapWalls(){return {w:W,door:i=>!!doorAt(i),wallN:i=>!!(M.L.nA[i]||M.L.nB[i]||plainEdge(i,'n')),wallW:i=>!!(M.L.wA[i]||M.L.wB[i]||plainEdge(i,'w'))};}
const mapOn=()=>!!(WIDE&&!WIDE.phone&&WIDE.dx>=28&&M&&window.TSPainted&&SET.get('cornermap','on')!=='off'&&!hudState.screen&&$('front').hidden),mapSize=()=>Math.round(Math.min(WIDE.dx+10,72)*innerWidth/WIDE.w);
function cornerMap(){const c=$('hudmap'),on=mapOn();if(!on){if(!c.hidden){c.hidden=true;mapSig='';}return;}
 const u=innerHeight/200,z=mapSize(),dpr=Math.min(2,devicePixelRatio||1),S=seen[mapNo]||new Set(),sig=[z,dpr,mapNo,S.size,Math.round(P.x*16),Math.round(P.y*16),Math.round(P.yaw*40),mapSpan,PAINT,doorObjs.length,worldN].join();if(sig===mapSig)return;mapSig=sig;
 if(c.hidden)c.hidden=false;Object.assign(c.style,{width:z+'px',height:z+'px',right:Math.round(1.5*u)+'px',bottom:Math.round(1.5*u)+'px'});c.width=c.height=Math.round(z*dpr);const g=c.getContext('2d'),p=hudS.pal,col=v=>'rgb('+p[v*3]+','+p[v*3+1]+','+p[v*3+2]+')';g.setTransform(dpr,0,0,dpr,0,0);
 TSPainted.map(g,z,PAINT?3.6*u:3,{...mapWalls(),seen:S,x:P.x,y:P.y,yaw:P.yaw,span:mapSpan,col:{floor:'#5b4b40',wall:'#d8c29a',door:'#9c3a22',party:'#ffd257'}});
 if(PAINT)PT.rim(g,z,u);else{g.strokeStyle='#4b363c';g.lineWidth=3;g.strokeRect(1.5,1.5,z-3,z-3);g.strokeStyle='#8a6d72';g.lineWidth=1;g.strokeRect(3.5,3.5,z-7,z-7);}}
{const c=$('hudmap');c.addEventListener('pointerdown',e=>{e.preventDefault();if(canPause())openMap();});c.addEventListener('contextmenu',e=>e.preventDefault());c.addEventListener('wheel',e=>{e.preventDefault();mapSpan=Math.max(9,Math.min(41,mapSpan+(e.deltaY>0?4:-4)));SET.set('mapSpan',mapSpan);},{passive:false});}
function hudDraw(){if(!HUD)return;const a=(((P.yaw+Math.PI/2)/(Math.PI*2)*256)%256+256)%256;paintDraw(a);cornerMap();if(window.TSPhone)TSPhone.sync(a);const ours=PAINT||!!(WIDE&&WIDE.phone);
 HUD.draw(hudS,{text:hudState.combat?null:hudState.text,textY:hudState.textY,entry:hudState.entry,wide:!!WIDE,painted:ours,party:party.map(m=>({portrait:m.portrait,hp:m.hp,maxhp:m.max,splat:m.splatUntil>performance.now()?m.splat:null})),active:hudState.active,facing:a,hot:hudState.hot,down:hudState.down,on:hudState.on});
 if(hudState.combat&&RULES){if(hudState.combat.resolving){/* while the round is fought the party's portraits show, and what happens is written in the 3D window */const F=HUD.font,[ox,oy]=RULES.combat.bar.order_text_at||[20,147];if(F&&hudState.combat.order){hudS.text(F,hudState.combat.order,ox+1,oy+1,{9:36,11:36});hudS.text(F,hudState.combat.order,ox,oy);}}else HUD.combat(hudS,hudState.combat,RULES.combat.bar||{},ours);}
 if(hudState.spell&&RULES&&!(WIDE&&WIDE.phone))HUD.spell(hudS,hudState.spell,RULES.combat.spell_panel);
 if(hudState.info&&hudState.info.until>performance.now()&&HUD.font){let y=VIEW0[1]+10;for(const row of hudState.info.lines){for(const [x,t] of row){const X=VIEW0[0]+(x===0?20:x===8?28:x);hudS.text(HUD.font,t,X+1,y+1,{9:36,11:36});hudS.text(HUD.font,t,X,y);}y+=9;}}
 if(!hudState.combat&&!hudState.text&&hudState.note&&hudState.note.until>performance.now()&&HUD.font){const [ox,oy]=hudState.note.x!=null?[Math.max(2,Math.min(318-(HUD.font.width?HUD.font.width(hudState.note.t):0),hudState.note.x)),Math.max(2,hudState.note.y)]:[20,147];hudS.text(HUD.font,hudState.note.t,ox+1,oy+1,{9:36,11:36});hudS.text(HUD.font,hudState.note.t,ox,oy);}
 if(hudState.overlay&&hudState.overlayClip){const f=hudState.overlay,[cx,cy,cw,ch]=hudState.overlayClip;for(let y=cy;y<Math.min(cy+ch,f.h);y++)for(let x=cx;x<Math.min(cx+cw,f.w);x++){const v=f.px[y*f.w+x];if(v)hudS.px[y*320+x]=v;}}   /* a weapon swing stays inside the view */
 else if(hudState.overlay&&!(WIDE&&hudState.overlay.w===320&&!hudState.overlayAt))hudS.draw(hudState.overlay,...(hudState.overlayAt||[0,0]));
 if(hudState.screen)hudState.screen.draw(hudS);
 if(WIDE)return hudWide();
 const d=hudImg.data,P2=hudS.pal;for(let i=0;i<64000;i++){const v=hudS.px[i];if(!v){d[i*4+3]=0;continue;}d[i*4]=P2[v*3];d[i*4+1]=P2[v*3+1];d[i*4+2]=P2[v*3+2];d[i*4+3]=255;}$('hud').getContext('2d').putImageData(hudImg,0,0);}
/* (ours) the full screen: the same bar, compass and words in the middle, and the game's own frame (if the player wants one) out at the window's edges */
/* a spell's picture reaches the window's own edges: its middle keeps its shape (an orb stays round) and the stretch between is drawn out, more the nearer the edge */
let spreadOf=null;
function spread(W){if(spreadOf&&spreadOf.length===W)return spreadOf;const t=new Uint16Array(W),h=W/2,KEEP=56,a=h-KEEP,b=160-KEEP,f=d=>{if(d<=KEEP)return d;let lo=0,hi=1;for(let i=0;i<22;i++){const m=(lo+hi)/2;(b*m+(a-b)*m*m<d-KEEP)?lo=m:hi=m;}return KEEP+b*lo;};
 for(let x=0;x<W;x++){const d=x+.5-h;t[x]=Math.max(0,Math.min(319,Math.floor(160+Math.sign(d)*f(Math.abs(d)))));}return spreadOf=t;}
function hudWide(){const c=$('hud'),W=WIDE.w,dx=WIDE.dx,g=c.getContext('2d');if(c.width!==W||hudImg.width!==W){c.width=W;hudImg=g.createImageData(W,200);}
 const d=hudImg.data,P=hudS.pal,F=WIDE.frame&&!PAINT?HUD.frame(W):null,dim=!!hudState.screen,O=hudState.overlay&&!hudState.overlayClip&&!hudState.overlayAt&&hudState.overlay.w===320?hudState.overlay:null,R=O?spread(W):null;
 for(let y=0,q=0;y<200;y++)for(let x=0;x<W;x++,q+=4){const X=x-dx;let v=O&&y<O.h?O.px[y*320+R[x]]:0;if(!v&&X>=0&&X<320)v=hudS.px[y*320+X];if(!v&&F)v=F[y*W+x];if(!v){d[q]=d[q+1]=d[q+2]=0;d[q+3]=dim?200:0;continue;}d[q]=P[v*3];d[q+1]=P[v*3+1];d[q+2]=P[v*3+2];d[q+3]=255;}
 g.putImageData(hudImg,0,0);}
/* where the 320 by 200 screen lies in the page: its left and top edge and the size of one of its pixels */
function hudGeo(){const r=$('hud').getBoundingClientRect(),k=r.width/(WIDE?WIDE.w:320);return {left:r.left+(WIDE?WIDE.dx*k:0),top:r.top,k,ky:r.height/200};}
{const c=$('hud'),at=e=>{const o=hudGeo();return [Math.floor((e.clientX-o.left)/o.k),Math.floor((e.clientY-o.top)/o.ky)];};
 c.addEventListener('contextmenu',e=>e.preventDefault());
 c.addEventListener('pointermove',e=>{if(!HUD)return;if(hudState.screen){hudState.screen.move(...at(e));c.style.cursor='default';return;}const h=HUD.hit(...at(e));if(hudState.onSpellMove)hudState.onSpellMove(...at(e));const wb=!!(WIDE&&WIDE.buttons);if(wb){const t=h.tip||'';if(c.title!==t)c.title=t;}else if(c.title)c.title='';if(hudState.combat&&fight&&fight.classic){if(wb)hudState.hot=h.button||null;cHover(HUD.combatIcon(...at(e),RULES.combat.bar));c.style.cursor='default';return;}const hot=h.button||null;if(hot!==hudState.hot)hudState.hot=hot;c.style.cursor=hudState.onText?(HUD.word(...at(e))?'pointer':'default'):h.view?viewCursor(...at(e)):'default';});
 /* (ours) a finger: a tap acts when it is lifted, sliding over the view turns the party, and holding still is a right click */
 let fg=null;const act=(f,button)=>down({clientX:f.x,clientY:f.y,button,preventDefault(){}});
 c.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'||!HUD){down(e);return;}e.preventDefault();audio();if(fg)return;try{c.setPointerCapture(e.pointerId);}catch(x){}const f=fg={id:e.pointerId,x:e.clientX,y:e.clientY,lx:e.clientX,ly:e.clientY,go:false};if(hudState.screen)hudState.screen.move(...at(e));f.t=setTimeout(()=>{if(fg===f&&!f.go){fg=null;act(f,2);}},550);});
 c.addEventListener('pointermove',e=>{const f=fg;if(!f||f.id!==e.pointerId)return;if(!f.go&&Math.hypot(e.clientX-f.x,e.clientY-f.y)>10){f.go=true;clearTimeout(f.t);}if(f.go&&!busy&&!fight&&!hudState.screen){P.yaw-=(e.clientX-f.lx)*.006;if(FREELOOK)P.pitch=Math.max(-1.2,Math.min(1.2,P.pitch-(e.clientY-f.ly)*.005));}f.lx=e.clientX;f.ly=e.clientY;});
 const lift=e=>{const f=fg;if(!f||f.id!==e.pointerId)return;fg=null;clearTimeout(f.t);if(e.type==='pointerup'&&(!f.go||hudState.screen))act(f.go?{x:e.clientX,y:e.clientY}:f,0);};c.addEventListener('pointerup',lift);c.addEventListener('pointercancel',lift);
 function down(e){if(!HUD)return;if(hudState.screen){e.preventDefault();hudState.screen.down(...at(e),e.button);return;}const h=HUD.hit(...at(e));
  if(hudState.onText&&(h.view||h.frame)){e.preventDefault();hudState.onText(...at(e));return;}
  if(hudState.onSpell){e.preventDefault();if(!(WIDE&&WIDE.phone))hudState.onSpell(...at(e));return;}
  if(h.button&&h.tip!==undefined&&hudState.combat&&fight){e.preventDefault();hudState.down=h.button;setTimeout(()=>{hudState.down=null;},150);hudButton(h.button);return;}
  if(hudState.combat&&fight&&fight.classic){e.preventDefault();const i=WIDE&&WIDE.phone?-1:HUD.combatIcon(...at(e),RULES.combat.bar);if(i>=0){cPick(i);return;}
   if(h.view&&e.button===2){const fo=foeAt(...at(e));if(fo)foeInfo(fo);return;}
   if(h.view){/* the rule book: left-click a creature to make it the one all attacks go to */const [cx,cy]=at(e),V=VIEW;let best=null,bd=40;const v=new THREE.Vector3();
    for(const f of foesNear()){if(!f.sp)continue;v.copy(f.sp.position).project(camera);const sx=V[0]+(v.x+1)/2*V[2],sy=V[1]+(1-v.y)/2*V[3],d=Math.hypot(sx-cx,sy-cy);if(d<bd){bd=d;best=f;}}
    if(best){fight.target=best;toast('Target: '+best.name);}}return;}
  if(h.view){if(e.button===2&&held){e.preventDefault();putBack();toast('Put back.');return;}if(AIM){if(e.button===0)shootAt(...at(e));else AIM=false;c.style.cursor=viewCursor(...at(e));return;}if(!busy&&!held&&e.button===2){const fo=foeAt(...at(e));if(fo){foeInfo(fo);return;}}if(!busy&&!fight&&!held&&e.button===2){const sp=spriteAt(...at(e));if(sp&&sp.userData.thing.name){const [mx,my]=at(e);hudState.note={t:sp.userData.thing.name,until:performance.now()+2000,x:mx,y:my-10};log('  '+sp.userData.thing.name);}return;}if(!busy&&!fight&&!held&&e.button===0){const sp=spriteAt(...at(e));if(sp&&isChest(sp.userData.thing)){openChest(sp);return;}if(sp){const it=pickUp(sp);if(it)clickOn(Math.floor(it.x),Math.floor(it.y),'item',{thing:it});return;}if(FREELOOK&&renderer.domElement.requestPointerLock){if(!useAtPointer(...at(e)))renderer.domElement.requestPointerLock();return;}if(!useAtPointer(...at(e)))useHere();}return;}   /* a click on a thing always uses it; a right click on an item names it at the pointer, as the program (MAIN.EXE 0x3b183: the item's name, font 1, 10 above the pointer). Free look is its own toggle (Testing tab): with it on, a click on nothing locks the pointer; Esc lets go */
  e.preventDefault();if(h.slot!=null){const m=party[h.slot];if(!m)return;if(e.button===2){hudState.active=h.slot;return;}openSheet(h.slot);return;}
  if(h.button){hudState.down=h.button;setTimeout(()=>{hudState.down=null;},150);hudButton(h.button);}}}
function hudButton(b){if(b==='crouch'){hudState.on.crouch=!hudState.on.crouch;crouch=hudState.on.crouch;return;}
 if(b==='spell'){/* Cast Spell on the Adventure Screen: the active character (right-click a portrait to choose) */const m=party[hudState.active|0];if(!m||m.hp<=0||busy||fight)return;
  if(!(m.spells&&m.spells.length)){toast(m.name.split(' ')[0]+' knows no spells.');return;}busy=true;hudState.on.spell=true;spellPanel(m).then(async c=>{if(c)await castSpell(m,c);hudState.on.spell=false;busy=false;});return;}
 if(b==='missile'){fireMissile();return;}
 if(b==='sound'){audio();setSound(!sndOn);return;}if(b==='run'){RUN=!RUN;hudState.on.run=RUN;return;}
 if(b==='look'){FREELOOK=!FREELOOK;hudState.on.look=FREELOOK;if(!FREELOOK)P.pitch=0;else toast('Click the view and move the mouse to look. Esc lets go.');return;}
 if(b==='use'){if(!fight)useHere();return;}if(b==='bag'){if(!fight)openSheet(hudState.active|0);return;}
 if((b==='map'||b==='options'||b==='journal')&&fight&&canPause()){b==='options'?openOptions():openMap(b==='journal');return;}
 if(b==='journal'){if(!busy&&!fight)openMap(true);return;}
 if(busy||fight)return;if(b==='map'){openMap();return;}if(b==='options'){openOptions();return;}if(b==='disk'){openSaves();return;}}
let crouch=false;
/* ---------- the automap, options and load / save screens (screens.js) ---------- */
const seen={},journal=[];   /* squares the party has seen, by map; the screen texts so far */
function noteSeen(){if(!M)return;const k=mapNo,S=seen[k]||(seen[k]=new Set());const X=Math.floor(P.x),Y=Math.floor(P.y);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const x=X+dx,y=Y+dy;if(x>=0&&y>=0&&x<W&&y<W&&(M.L.fZ[id(x,y)]||M.L.cZ[id(x,y)]))S.add(id(x,y));}}
function openScreen(sc){if(hudState.screen)closeScreen();busy=true;for(const k in keys)keys[k]=false;if(document.exitPointerLock)document.exitPointerLock();hudState.screen=sc;
 const kh=e=>{e.preventDefault();e.stopPropagation();sc.key(e.key);};addEventListener('keydown',kh,true);sc._off=()=>{removeEventListener('keydown',kh,true);};}
function closeScreen(){const sc=hudState.screen;if(sc&&sc._off)sc._off();hudState.screen=null;busy=false;}
function openMap(book){const ctx={map:{...mapWalls(),water:i=>false},seen:seen[mapNo]||new Set(),x:P.x,y:P.y,facing:P.yaw,name:T.MAPS[mapNo-1],journal};
 const sc=new TSScreens.AutoMap(hudArt,ctx,closeScreen);if(book===true){sc.journal=true;sc.page=1e9;}openScreen(sc);}
function doorAt(i){const x=i%W,y=Math.floor(i/W);return doors&&(doors[y*256+x]!==undefined);}
/* shops (stores.yaml): open on script event 59 */
const watch={};   /* each shop's watchfulness against thieves (game) */
function openStore(n){return new Promise(res=>{const R=RULES,st=(R.stores||[]).find(x=>x.number===n)||{number:n,keeper:0,stock:'creation'},P2=R.prices||{};
 const items=R.items||[];const stock=items.filter(i=>(i.shops||[]).includes(n)||(n===0&&i.creation_shop));
 /* (game) prices from the best Merchant skill among those able to trade; stealing as stores.yaml says */
 const M=Math.max(0,...party.filter(p=>p.hp>0).map(p=>CB.skill(p,'merchant')));const tr=Math.trunc;
 const gold=()=>party.reduce((a,p)=>a+(p.gold|0),0);
 if(watch[n]==null)watch[n]=tr(((P2.steal_watch||[25,30,25])[1])*(CB.difficulty||50)/50);
 const ctx={keeper:st.keeper|0,stock,party,active:hudState.active|0,item:id=>items.find(i=>i.id===id),gold,
  price:it=>{const c=it.cost|0;let p=c+tr((((P2.buy||100)-M)*c)/100);if(tr(c/(P2.buy_floor||4))>p)p=Math.max(1,tr(c/(P2.buy_floor||4)));return p;},
  worth:it=>{const c=it.cost|0,p=c-tr((100-M)*c/(P2.sell||200));return p<1?0:p;},
  pay:n=>{for(const p of party){const t=Math.min(p.gold|0,n);p.gold=(p.gold|0)-t;n-=t;if(n<=0)break;}},earn:n=>{party[0].gold=(party[0].gold|0)+n;},
  room:m=>{const k=(m.pack||[]).indexOf(null);return k>=0||(m.pack||[]).length<32;},   /* four pouches of eight */
  give:(m,id)=>{m.pack=m.pack||[];const k=m.pack.indexOf(null);if(k>=0)m.pack[k]=id;else m.pack.push(id);},take:(m,k)=>{m.pack[k]=null;},
  canSteal:m=>CB.skill(m,P2.steal_skill||'pick_pockets')>0,
  steal:(m,it)=>{const W=P2.steal_watch||[25,30,25];const v=Math.max(tr((it.cost|0)/W[0])+1,watch[n]);const c=TSCombat.contest(v,CB.skill(m,P2.steal_skill||'pick_pockets'),P2.steal_critical||2);
   if(c.r<0){ctx.give(m,it.id);watch[n]+=W[2];return true;}
   if(c.crit)return 'out';   /* caught: the program puts the party out of the shop (0x71c66); nothing keeps them out later */
   watch[n]+=W[2];return false;},
  describe:it=>itemText(it),
  };
 openScreen(new TSScreens.Store(hudArt,ctx,()=>{hudState.active=ctx.active;closeScreen();res();}));});}
/* an item's details as the shop's Identify shows them (MAIN.EXE 0x3f8bd): its name and worth, then by kind: armour, its
   protection against each of the nine kinds; a weapon, the skill it needs, its maximum damage and minimum strength and,
   for each kind of damage it does, from (dice + bonus, at least 1) to (6 x dice + bonus); a shield, its defensive bonus
   and minimum strength. A potion or scroll adds what it casts. (The lines for other magic, such as a ring's skill
   bonus, are not read yet.) */
function itemText(it){const K=['impaling','crushing','cutting','fire','cold','death','electricity','acid','poison'],W=['impale','blunt','cutting','fire','cold','death','electricty','acid','poison'];
 const L=[it.name+' worth $'+(it.cost|0)+'.'];
 if(it.kind==='armour'){const p=it.protection||{};K.forEach((k,j)=>L.push((p[k]|0)+' protection vs. '+W[j]+'.'));}
 else if(it.kind==='weapon'){const sk=((RULES.characters&&RULES.characters.skills)||[]).find(s=>s.id===it.skill);L.push('Skill required to use: '+(sk?sk.name:it.skill)+'.');L.push('Maximum damage: '+(it.max_damage|0)+'.');L.push('Minimum strength: '+(it.strength|0)+'.');
  const d=it.damage||{};K.forEach((k,j)=>{const v=d[k];if(!v)return;const n=v[0]|0,b=v[1]|0;if(!n&&!b)return;L.push('Does '+Math.max(1,n+b)+' to '+(6*n+b)+' of '+W[j]+' damage.');});}
 else if(it.kind==='shield'){L.push(' Defensive bonus: '+(it.defence|0)+'.');L.push(' Minimum strength: '+(it.strength|0)+'.');}
 if(it.spell){const sp=(RULES.spells||[]).find(x=>x.id===it.spell);if(sp){const n=potionPower(it,sp);   /* 0x3f613: by the spell's number */
  L.push(sp.id==='heal'?'Heals user for '+n+' to '+n*6+' hitpoints.':sp.id==='strength'?'Temporarily raises strength by '+n+'.':sp.id==='aid'?'Cures user of disease, poison and heals.':
   sp.id==='haste'?"Temporarily increses user's number of attacks.":sp.id==='cure_poison'?'Cures user of poison.':'Casts the '+sp.name+' spell.');}}
 return L.join(' ');}
/* a film (CINE/n.SMK) over the screen, with its sound; any key or click skips it */
async function playFilm(n){if(!hudArt)return;const F=new TSFront.Front(hudArt,frontIO());$('front').hidden=false;FRQ.q.length=0;try{await F.film(n);}catch(e){console.error(e);}$('front').hidden=true;}
function backToMenu(){RUN=FREELOOK=crouch=false;hudState.on={};closeScreen();for(const k in mapMem)delete mapMem[k];if(M)M.L0=null;held=null;if(MUS.el){MUS.el.pause();MUS.el=null;MUS.track=0;}stopAllSound();fight=null;hudState.combat=null;hudOff();for(const q in vars)delete vars[q];drops.length=0;picked.clear();gone.clear();for(const q in seen)delete seen[q];journal.length=0;busy=true;frontMain(true);}
/* Fire Missile on the Adventure Screen (rule book page 9): the active character shoots the readied bow or gun at the
   nearest creature ahead, before it reaches the party */
/* the missile button arms the shot: the pointer turns into the target (MOUSE frame 11) and the next click in the view shoots
   at what is under it, a creature or just the wall (as the original, DOSBox 1 Jan); a right click or Esc puts the shot away */
let AIM=false;
function fireMissile(){const m=party[hudState.active|0];if(!m||m.hp<=0||busy||fight)return;const w=CB.hand(m,'right');
 if(!(w&&w.ranged)){toast(m.name.split(' ')[0]+' has no missile weapon ready.');return;}AIM=true;}
function shootAt(x,y){AIM=false;const m=party[hudState.active|0];if(!m||m.hp<=0||busy||fight)return;const w=CB.hand(m,'right');if(!(w&&w.ranged))return;
 let best=foeAt(x,y);if(best){const d=Math.hypot(best.x-P.x,best.y-P.y);if(d>10||!canSee(best,10))best=null;}   /* in range and the party's own line of fire */
 playSound(w.skill==='firearms'?1001:2);   /* the shot for a gun, the swish for a bow (ours) */
 if(!best){log('  '+m.name.split(' ')[0]+' shoots and misses.');return;}best.state='chase';
 {const r=CB.strike(fighter(m),foeFighter(best),0,'shoot');if(r.hit&&r.damage>0){best.hp-=r.damage;best.hurt=.25;}say2(r.text);
  if(best.hp<=0){best.state='dying';best.t=0;expTotal+=best.exp;giveExp(Math.trunc(best.exp/party.filter(q=>q.hp>0).length));say2(best.name+' dies');}}}
/* the game's own Options screen gets one more button (Master Rule 1.13): Rabblings, in the empty space under Difficulty, opening
   the shared Rabblings menu. Drawn as a page button over the screen's picture, placed in the screen's own 320x200 room */
const RABBTN=[33,162,76,18];let rabBtn=null;
function placeRabBtn(){if(!rabBtn)return;const r=hudGeo(),kx=r.k,ky=r.ky,[x,y,w,h]=RABBTN;
 Object.assign(rabBtn.style,{left:(r.left+x*kx)+'px',top:(r.top+y*ky)+'px',width:(w*kx)+'px',height:(h*ky)+'px',fontSize:Math.max(11,7*ky)+'px'});}
function openOptions(){const sc=new TSScreens.Options(hudArt,OPT,saveOpt,closeScreen);openScreen(sc);
 const off=sc._off;sc._off=()=>{if(off)off();if(rabBtn){rabBtn.remove();rabBtn=null;removeEventListener('resize',placeRabBtn);}};   /* every way the screen closes takes the button away */
 rabBtn=document.createElement('button');rabBtn.type='button';rabBtn.textContent='Rabblings';rabBtn.title='The Rabblings menu (F10)';
 rabBtn.style.cssText='position:fixed;z-index:40;display:flex;align-items:center;justify-content:center;gap:4px;padding:0 4px;cursor:pointer;font-family:Georgia,serif;font-weight:bold;color:#d8cbb0;background:linear-gradient(#6b5a45,#3e3226);border:2px solid #2a2018;border-radius:2px;box-shadow:inset 0 1px 0 #8f7a5e;text-shadow:1px 1px 0 #000';
 if(window.RabMenu&&RabMenu.mark)RabMenu.mark(rabBtn,18);
 rabBtn.onclick=e=>{e.stopPropagation();sc.done();RMENU.open();};rabBtn.onpointerdown=e=>e.stopPropagation();document.body.appendChild(rabBtn);placeRabBtn();addEventListener('resize',placeRabBtn);}
/* saves: kept in this browser, four places, as in the original */
/* the four places, kept by the engine's shared saves (lib/saves.js); games saved before under thunder-save-N are brought in once */
function loadSlot(k){if(!SAVES)return {ok:false,error:'Choose your game files first.'};
 if(!SAVES.list().some(x=>x.slot===String(k))){const o=SAVES.others().find(x=>x.slot===String(k));if(!o)return {ok:false,error:'Nothing saved there.'};const a=SAVES.adopt(o.id,o.slot,String(k));if(!a.ok)return a;}const r=SAVES.load(String(k));if(r.ok&&r.notes&&r.notes.length)toast(r.notes.join(' '));return r;}
function saveSlots(){const out=[],others=SAVES?SAVES.others():[];for(let k=0;k<4;k++){const r=SAVES&&SAVES.list().some(x=>x.slot===String(k))?SAVES.load(String(k)):null;
  if(!r){const o=others.find(x=>x.slot===String(k));out.push(o?{name:(o.label||'Saved game')+' (another copy)',when:Date.parse(o.saved)||0,pic:null}:null);continue;}
  if(!r.ok){out.push({name:'(cannot be read)',when:0,pic:null});continue;}const d=r.data;out.push({name:d.name,when:d.when,pic:d.pic?Uint8Array.from(atob(d.pic),c=>c.charCodeAt(0)):null});}return out;}
function gameState(){putBack();rememberMap();return {map:mapNo,x:P.x,y:P.y,z:P.z,yaw:P.yaw,party,vars,maps:JSON.parse(JSON.stringify(mapMem)),picked:[...picked],gone:[...gone],drops:drops.slice(),seen:Object.fromEntries(Object.entries(seen).map(([k,v])=>[k,[...v]])),journal,expTotal,clock:[Math.round(CLOCK.w),Math.round(CLOCK.t)]};}
async function openSaves(){const sz=V.renderer.getSize(new THREE.Vector2()),viewPx=V.windowPx,pr=V.renderer.getPixelRatio();drawView();const pic=viewPx?TSScreens.thumb(V.canvas,[viewPx[0]*pr,(sz.y-viewPx[1]-viewPx[3])*pr,viewPx[2]*pr,viewPx[3]*pr],hudS.pal):null;
 const slots=saveSlots();
 openScreen(new TSScreens.LoadSave(hudArt,slots,async(kind,k)=>{
  if(kind==='save'){const d=gameState();d.name=T.MAPS[mapNo-1]+' '+new Date().toLocaleDateString();d.when=Date.now();if(pic)d.pic=btoa(String.fromCharCode(...pic));
   if(!SAVES)return {msg:'Choose your game files first.'};const r=SAVES.save(String(k),d,d.name);if(!r.ok)return {msg:r.error};slots[k]={name:d.name,pic};return {msg:'Saved.'};}
  if(kind==='load'){const r=loadSlot(k);if(!r.ok)return {msg:r.error};await loadState(r.data);return {close:true};}
  if(kind==='dos'){backToMenu();return {};}},closeScreen));}
async function loadState(d){party=d.party;[CLOCK.w,CLOCK.t]=Array.isArray(d.clock)?d.clock:[30000,30000];CLOCK.look=0;   /* (ours) a save from before the clocks counts as ten minutes old */vars=Object.assign({},d.vars||{});for(const k in mapMem)delete mapMem[k];Object.assign(mapMem,d.maps||{});{if(!mapMem[d.map])mapMem[d.map]={};for(const n in mapMem){const q=mapMem[n];if(!q.flags){q.flags={};for(const k in vars)if(+k<LOCAL_FLAGS)q.flags[k]=vars[k];}}}   /* a save from before 2 Jan kept one list of flags: every map it holds sees those below 200 as it did then */if(M)M.L0=null;held=null;picked.clear();for(const k of d.picked||[])picked.add(k);drops.length=0;drops.push(...(d.drops||[]));gone.clear();for(const k of d.gone||[])gone.add(k);
 for(const k in seen)delete seen[k];for(const [k,v] of Object.entries(d.seen||{}))seen[k]=new Set(v);journal.length=0;journal.push(...(d.journal||[]));expTotal=d.expTotal|0;fight=null;hudState.combat=null;
 hudState.active=0;await loadMap(d.map,d.x,d.y,d.yaw,false,d.z);drawParty&&drawParty();toast('Game loaded.');}
/* a character's sheet and inventory: the same screen as Create Party (gen.js) */
async function openSheet(i){if(!hudArt||busy)return;busy=true;document.exitPointerLock&&document.exitPointerLock();const R=await rules(),F=new TSFront.Front(hudArt,frontIO()),G=new TSGen.Gen(F,R);
 putBack();G.keepHeld=true;$('front').hidden=false;FRQ.q.length=0;G.onUse=(c,id)=>{const m=party.find(p=>p.name===c.name),r=useItem(m,id);if(m){c.hp=m.hp;c.mp=m.mp;}return r;};try{await G.sheet(party.map(sheetOf),i);}catch(e){console.error(e);}for(const p of party)p.weapon=CB?CB.skill(p,CB.weaponSkill(p)):p.weapon;$('front').hidden=true;busy=false;
 if(G.out){const it=(RULES.items||[]).find(x=>x.id===G.out.id);held={id:G.out.id,num:itemNum(G.out.id),from:G.out.from};toast('Holding '+(it?it.name:G.out.id)+'. Use it on something, or right-click to put it back.');}}
/* the item on the pointer goes back into its owner's pouches (right-click, as in the original) */
function putBack(){if(!held)return;const m=party[held.from]||party[0];if(m){m.pack=m.pack||[];const k=m.pack.indexOf(null);if(k>=0)m.pack[k]=held.id;else m.pack.push(held.id);}held=null;}
/* Use on the Items page: a potion or scroll casts the spell its record names (items.yaml spell and power, read from the
   game) on the one who uses it, costing no mana; a scroll or book with no spell is read out if a script gave it text.
   Its strength follows potionPower. (ours) the value it resists and is resisted with: the item's number. Returns true to keep the item. */
/* a potion's or scroll's number is the mana put into its spell (MAIN.EXE 0x3f67e, the routine 0x4f04c): its strength
   is (number - cost) / cost for each step more, plus one */
function potionPower(it,sp){return Math.max(1,Math.trunc(((it.power|0)-(sp.cost|0))/Math.max(1,sp.cost_more|0))+1);}
function useItem(m,id){const it=(RULES.items||[]).find(i=>i.id===id);if(!m||!it)return true;
 if(it.kind==='potion'&&it.spell){const sp=(RULES.spells||[]).find(s=>s.id===it.spell);if(!sp){toast(it.name+' does nothing.');return false;}
  castSpell(m,{id:sp.id,cost:0,power:potionPower(it,sp),on:m,value:it.power|0,item:it.name}).catch(e=>console.error(e));return false;}
 if(it.kind==='potion'){toast(m.name+' uses the '+it.name+'.');log('  '+m.name+' uses the '+it.name+'.');return false;}
 toast("That can't be used here.");return true;}
/* the Status page's words, in the program's order of conditions (MAIN.EXE strings at 0xa7f..: Poisoned, Diseased, Asleep,
   Paralyzed, Slowed, Blind, Acid burning, Strengthened, Armored, Charmed, Hasted, Magical barrier) */
function statusWords(m){const st=m.status||[],c=m.cond||{},W=[];
 for(const [k,w] of [['poisoned','Poisoned'],['diseased','Diseased']])if(st.includes(k))W.push(w);
 for(const [k,w] of [['sleep','Asleep'],['paralyse','Paralyzed'],['blind','Blinded'],['charm','Charmed'],['slowed','Slowed'],['strengthened','Strengthened'],['armored','Armored'],['hasted','Hasted'],['barrier','Magical barrier']])if(c[k])W.push(w);
 for(const x of st)if(!['poisoned','diseased'].includes(x))W.push(x);return W;}
function sheetOf(m){const [str,dex,int,will,hlt]=m.st;return {name:m.name,race:m.race,gender:m.gender||'m',archetype:m.cls,str,dex,int,will,hlt,hp:m.hp,maxhp:m.max,mp:m.mp,maxmp:m.mmax,level:m.level||1,exp:m.exp|0,gold:m.gold|0,portrait:m.portrait,skills:m.skills||{},spells:m.spells||[],status:statusWords(m),items:[...Object.values(m.equip||{}),...(m.pack||[])].filter(Boolean),equip:m.equip,pack:m.pack,made:true};}
/* the party: characters made on Create Party, or the game's own four (party.yaml); each carries its skills, the items on
   its body (equip) and in its pack */
function member(c){const e=TSCombat.equipFrom(c.items||[],CB.byId);const st=[c.str,c.dex,c.int,c.will,c.hlt];
 return {name:c.name,race:c.race,cls:c.archetype||'adventurer',st,skills:Object.assign({},c.skills||{}),equip:e.equip,pack:e.pack,spells:(c.spells||[]).slice(),
  hp:c.hp||c.hlt,max:c.maxhp||c.hlt,mp:c.mp!=null?c.mp:c.int,mmax:c.maxmp!=null?c.maxmp:c.int,portrait:c.portrait,gender:c.gender,level:c.level||1,exp:c.exp|0,gold:c.gold|0,weapon:0,def:false,lastOrder:'none'};}
async function startGame(m,noMap){const R=await rules();CLOCK.w=CLOCK.t=CLOCK.look=0;party=(m&&m.length?m:R.party).map(member);for(const p of party)p.weapon=CB.skill(p,CB.weaponSkill(p));
 drawParty&&drawParty();hudState.active=0;if(noMap)return;await loadMap(1,8.5,52.5,angOf(0));learnMonsters();}
$('files').onclick=()=>{$('load').style.display='flex';};
T.MAPS.forEach((n,i)=>$('mapsel').add(new Option((i+1)+' '+n,i+1)));
/* where the game's own scripts bring you into each map (square x, y and facing in 256ths of a turn) */
const ENTRY={1:[9,52,0],2:[48,61,64],3:[32,62,64],4:[31,37,64],5:[30,7,192],6:[8,61,64],7:[62,34,0],8:[1,9,0],9:[31,40,0],10:[2,50,0],11:[61,10,0],
 13:[56,10,128],14:[45,10,0],15:[4,36,0],16:[60,2,0],17:[60,61,128],18:[31,32,64],19:[42,3,0],20:[6,4,0],21:[24,27,0],22:[5,10,64]};
const angOf=a=>a>=65535?P.yaw:-Math.PI/2+a/256*Math.PI*2; // game facing: 0 = east, rising anticlockwise
$('mapsel').onchange=e=>{const n=+e.target.value,s=ENTRY[n]||[32,32,0];loadMap(n,s[0]+.5,s[1]+.5,angOf(s[2]),true);};
/* ---------- the world ---------- */
const V=RabView3D.create({onError:e=>{console.error(e);try{toast('Something went wrong: '+(e.message||e)+'. The game carries on.');}catch(x){}},parent:$('view'),fixedCanvas:true,pixelRatio:'device',clipping:true,background:0x07060a,fog:[0x07060a,4,22],fov:70,near:0.02,far:200});
/* the Classic / Rabblings options (ui/options.js): all Classic until the player chooses; the panel that shows them is still to be agreed */
/* testing tools (Rabblings menu, Testing tab): God mode keeps the party at full health; Go to map starts on any map */
let GOD=false,DEBUG=false,FREELOOK=false;
/* Debug: a corner box with the map, square, height and facing (for screenshots) and the last few problems: scripts not done yet,
   page errors, missing files */
const dbgIssues=[];let dbgBox=null;
function debugNote(s){dbgIssues.push(new Date().toTimeString().slice(0,8)+' '+String(s).trim().slice(0,140));if(dbgIssues.length>6)dbgIssues.shift();}
addEventListener('error',e=>debugNote('error: '+(e.message||e)));addEventListener('unhandledrejection',e=>debugNote('error: '+((e.reason&&e.reason.message)||e.reason)));
function drawDebug(){if(!DEBUG){if(dbgBox)dbgBox.hidden=true;return;}if(!dbgBox){dbgBox=document.createElement('div');dbgBox.style.cssText='position:fixed;left:8px;top:8px;z-index:50;max-width:46vw;font:12px/1.35 monospace;color:#ffe9a8;background:rgba(0,0,0,.72);padding:6px 8px;border-radius:4px;pointer-events:none;white-space:pre-wrap';document.body.appendChild(dbgBox);}
 dbgBox.hidden=false;const deg=Math.round((360-(P.yaw||0)*180/Math.PI%360)%360)%360,dir=['N','NE','E','SE','S','SW','W','NW'][Math.round(deg/45)%8];   /* a compass bearing, clockwise as the game's own compass (yaw turns the other way: east and west were swapped here until 1 Jan) */
 const t=(String(T.MAPS[mapNo-1]||'')).replace(/\.MAP$/i,'')+' (map '+mapNo+')  square '+Math.floor(P.x)+','+Math.floor(P.y)+'  at '+P.x.toFixed(2)+','+P.y.toFixed(2)+'  height '+Math.round(P.z)+'  facing '+dir+' '+deg+'\u00b0'+(GOD?'  GOD':'');
 const txt=t+(dbgIssues.length?'\n'+dbgIssues.join('\n'):'');if(dbgBox.textContent!==txt)dbgBox.textContent=txt;}
const VIEW0=[10,6,300,160],VIEW=VIEW0.slice(),FOVH=2*Math.atan(150/142)*180/Math.PI;
let LOOK=null;const HOW=RabOptions.game('thunder',[{k:'view',name:'Screen',c:'Original',r:'Full screen',why:'Fill a wide screen, with the game\'s bar in the middle and more of the view at the sides.'},{k:'textures',name:'Pictures',c:'Original',r:'Sharper',why:'Smooth the stair-steps on walls and creatures while keeping hard edges.'},{k:'mapfix',name:'Map fixes',c:'Off',r:'On',start:'r',why:'Small slips in the original maps put right, such as the first lift switch, which hung off the side of its panel.'},{k:'subtitles',name:'Subtitles',c:'Off',r:'On',why:'Spoken lines also show their words; a click or a key moves on.'},{...RabWeather.OPTION},{...RabSpace.OPTION},{...RabGameLooks.OPTION}],(s,k)=>{if(k!==undefined&&window.RabGameLooks&&RabGameLooks.current&&(k==='looks'||k===null))RabGameLooks.current.choose(s.looks==='r');if((k==='view'||k==null)&&typeof VIEW!=='undefined')fit();if(k==='mapfix'&&M&&cubeGroup)for(const c of cubes)if(c.fix)redrawCube(c);if(LOOK)LOOK.show();});
LOOK=V.lookRows(HOW,{game:'thunder',layers:RabWeather.STONE});
const renderer=V.renderer,scene=V.scene,camera=V.camera;
/* the view: the whole window in the lab; in the classic frame, the original's 4:3 screen with the frame drawn over it */
/* classic screen: the 3D picture fills only the window inside the frame (320x200 screen pixels 18-302 across, 16-166 down),
   with a 90 degree view across, as the original draws it */
/* the 3D window: the frame's own see-through hole (x 10-309, y 6-165), not the smaller box measured before (18,16 284x150),
   which left black strips inside the frame; the view keeps the same scale (142 pixels to the unit at 45 degrees), so it
   is a little wider across */
/* (ours) Full screen: the same screen made as wide as the window. WIDE = {w: its width in the original's pixels, dx: where the 320 in the middle
   start, frame: whether the game's frame goes round it}. Near things keep their size and more shows at the sides, up to 110 degrees across */
function fit(){const cl=document.body.classList.contains('classic'),a=innerWidth/innerHeight,w=cl&&HOW.get('view')&&a>1.4?Math.round(240*a/2)*2:0;
 const R=window.TSPhone?TSPhone.room():null;if(V.setRoom)V.setRoom(R?[R.x,R.y,R.w,R.h]:null);
 WIDE=R&&!R.screen?{w:R.units,dx:(R.units-320)/2,frame:false,style:'painted',phone:true}:R?null:w?{w,dx:(w-320)/2,frame:SET.get('frame','painted')!=='off',style:SET.get('frame','painted')==='original'?'original':'painted'}:null;if(HUD)HUD.wide=WIDE;
 if(WIDE){VIEW[0]=-WIDE.dx;VIEW[1]=0;VIEW[2]=WIDE.w;VIEW[3]=WIDE.phone||WIDE.style==='original'&&WIDE.frame?168:200;}else VIEW0.forEach((v,i)=>VIEW[i]=v);
 if(!WIDE&&hudImg&&hudImg.width!==320){const c=$('hud');c.width=320;hudImg=c.getContext('2d').createImageData(320,200);}
 V.setBox(cl&&!WIDE?4/3:null);V.setWindow(cl?{screen:[WIDE?WIDE.w:320,200],rect:WIDE?[0,0,WIDE.w,VIEW[3]]:VIEW0,fovAcross:WIDE?Math.min(110,2*Math.atan(WIDE.w/2/142)*180/Math.PI):FOVH}:null);placeRabBtn();}
addEventListener('resize',()=>fit());
V.onFit(b=>{const H=document.getElementById('hud');if(H&&b){H.style.left=b.x+'px';H.style.top=b.y+'px';H.style.width=b.w+'px';H.style.height=b.h+'px';}});
function drawView(){V.render();}
const texCache=new Map();
function canvasOf(img,clear){const c=document.createElement('canvas');c.width=img.w;c.height=img.h;const g=c.getContext('2d'),id=g.createImageData(img.w,img.h);
 for(let i=0;i<img.w*img.h;i++){const v=img.px[i];if(clear&&!v)continue;id.data[i*4]=pal[v*3];id.data[i*4+1]=pal[v*3+1];id.data[i*4+2]=pal[v*3+2];id.data[i*4+3]=255;}g.putImageData(id,0,0);return c;}
function texOf(key,make,clear){if(!texCache.has(key)){let t=null;try{const img=make();if(img){t=V.texture(canvasOf(img,clear),{mips:true,repeat:true,material:/^[fw]/.test(key)?'auto':null,name:key});t.userData={w:img.w,h:img.h};}}catch(e){}texCache.set(key,t);}return texCache.get(key);}
const flatTex=n=>{const t=texOf('f'+n,()=>{const b=dat.get('flat'+n);return b&&b.length===4096?T.readFlat(b):null;});if(t&&t.userData)t.userData.pic=n;return t;};
const wallTex=n=>texOf('w'+n,()=>{const b=dat.get('wall'+n);return b&&b.length>130?T.readWall(b):null;},true);   /* colour 0 is see-through on walls: the wall drawer skips it (0x28c43), so bars and grilles show what is behind */
const cutTex=n=>texOf('c'+n,()=>{const b=dat.get('wall'+n);return b&&b.length>130?T.readWall(b):null;},true);   /* blocks: colour 0 is see-through (plaques, grates) */
const spriteTex=n=>texOf('s'+n,()=>{const b=dat.get(n);return b?T.readSprite(b):null;},true);
const W=64,id=(x,y)=>y*W+x,Y=h=>h/64;   /* heights are in wall pixels; a square is 64 */
/* ---------- light: the game's own rules, read from how its renderer works (see FORMATS.md) ----------
   Each square has a light value (MAP layer 1, signed) and a light group (layer 3, 0-15) whose level scripts change (event 28).
   Darkness = 5 + 4 x (square light + group level) + distance in wall pixels (64 a square). 0 shows the picture as drawn,
   640 or more is black, below 0 fades toward white; the game steps it in 63 shades each way.
   Settings: "game" (stepped, square by square, like the original), "smooth" (no steps, blended between squares), "bright" (no darkness). */
const LIGHTS=['game','smooth','bright'],FOG=scene.fog;
let lightMode=(()=>{const v=SET.get('light','game');return LIGHTS.includes(v)?v:'game';})();
const LU={uLG:{value:new Float32Array(16)},uLMode:{value:0}},LG=LU.uLG.value;let lgs=[],ltick=0,lacc=0,CL=null;
function setLight(m){if(!LIGHTS.includes(m))return;lightMode=m;SET.set('light',m);
 LU.uLMode.value=LIGHTS.indexOf(m);scene.fog=m==='bright'?FOG:null;$('lightbtn').textContent='Light: '+m;}
const s8=v=>v>127?v-256:v,sqL=i=>s8(M.L.m1[i]),sqG=i=>M.L.m3[i]&15;
function cornerLights(){/* for "smooth": each grid corner takes the average light of the open squares touching it */
 CL=new Float32Array((W+1)*(W+1));for(let y=0;y<=W;y++)for(let x=0;x<=W;x++){let s=0,n=0;
  for(const [dx,dy] of [[0,0],[-1,0],[0,-1],[-1,-1]]){const X=x+dx,Z=y+dy;if(X<0||Z<0||X>=W||Z>=W)continue;const i=id(X,Z);if(!M.L.fZ[i]&&!M.L.cZ[i])continue;s+=sqL(i);n++;}
  CL[y*(W+1)+x]=n?s/n:0;}}
const cornerL=(x,z)=>{const X=Math.max(0,Math.min(W,Math.round(x))),Z=Math.max(0,Math.min(W,Math.round(z)));return CL[Z*(W+1)+X];};
/* shade a material by the game's light: per corner (attribute lt = square light, group, corner light) or, for a single thing, one square */
function litMat(mat,one){const u=one?{value:new THREE.Vector2(one[0],one[1])}:null;mat.userData.lt=u;
 mat.onBeforeCompile=s=>{Object.assign(s.uniforms,LU);if(u)s.uniforms.uLObj=u;
  s.vertexShader=(u?'uniform vec2 uLObj;\n':'attribute vec3 lt;\n')+'uniform float uLG[16];uniform float uLMode;varying float vDk;varying float vDepth;\n'+s.vertexShader.replace('#include <logdepthbuf_vertex>',
   (u?'vDk=5.0+4.0*(uLObj.x+uLG[int(uLObj.y+0.5)]);':'vDk=5.0+4.0*((uLMode>0.5?lt.z:lt.x)+uLG[int(lt.y+0.5)]);')+'vDepth=-mvPosition.z;\n#include <logdepthbuf_vertex>');
  s.fragmentShader='uniform float uLMode;varying float vDk;varying float vDepth;\n'+s.fragmentShader.replace('#include <fog_fragment>',
   'if(uLMode<1.5){float dk=clamp(vDk+64.0*vDepth,-640.0,639.0);if(uLMode<0.5)dk=floor(dk*63.0/640.0)*640.0/63.0;'+
   'gl_FragColor.rgb=dk>=0.0?gl_FragColor.rgb*(1.0-dk/640.0):mix(gl_FragColor.rgb,vec3(1.0),-dk/640.0);}\n#include <fog_fragment>');};
 mat.customProgramCacheKey=()=>u?'tl-one':'tl-corner';return mat;}
/* things (objects, items, doors, monsters, blocks): the game lights these from their own records, which we have not read yet,
   so for now a thing takes the brightest of its own square and the open squares beside it (door squares keep the map's
   filler light, which would leave doors black) */
/* (ours) how a thing standing in a square is lit: by the brightest open square beside it */
const thingLight=(x,y)=>{const cx=Math.max(0,Math.min(W-1,Math.floor(x))),cy=Math.max(0,Math.min(W-1,Math.floor(y)));let best=id(cx,cy);
 for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const X=cx+dx,Z=cy+dy;if(X<0||Z<0||X>=W||Z>=W)continue;const j=id(X,Z);if(M.L.fZ[j]&&sqL(j)<sqL(best))best=j;}
 return [sqL(best),sqG(best)];};
/* light groups: event 28 group type timeA timeB low high phase ramp. Types: 0 steady (low), 1 blink (low for timeA, high for timeB),
   2 pulse (hold low timeA, ramp up, hold high timeB, ramp down; ramp speed doubles per step of "ramp"), 3 random blink,
   4 flicker (a random level between low and high, every so often), 5 steady (low; also clears passing spell light).
   Times count game ticks (TPS a second, see below). */
/* The game counts "ticks" once per pass of its main loop, so their speed followed the computer it ran on; 18 a second is about
   what a fast 486 gave. Lights, currents and sliding walls all use it. */
const TPS=18;
const rnd=n=>n>0?Math.floor(Math.random()*n):0,b8=v=>(v<<24)>>24;
function setGroup(a){const b=[a[0]&255,a[0]>>8,a[1]&255,a[1]>>8,a[2]&255,a[2]>>8,a[3]&255,a[3]>>8],g=b[0]&15;
 const s=lgs[g]={type:b[1],A:b[2],B:b[3],lo:s8(b[4]),hi:s8(b[5]),ph:b[6],sh:s8(b[7]),ts:0};
 switch(s.type){case 0:case 5:s.ph=0;LG[g]=s.lo;break;
  case 1:if(s.ph===2)LG[g]=s.hi;else{s.ph=0;LG[g]=s.lo;}s.ts=ltick;break;
  case 2:if(s.ph===2||s.ph===3)LG[g]=s.hi;else{if(s.ph>3)s.ph=0;LG[g]=s.lo;}s.ts=ltick;break;
  case 3:if(s.ph===2){s.ts=ltick+rnd(s.A);LG[g]=s.hi;}else{s.ph=0;s.ts=ltick+rnd(s.B);LG[g]=s.lo;}break;
  case 4:s.ts=ltick;LG[g]=s.lo;break;}
 return g;}
function lightTick(){ltick++;for(let g=0;g<16;g++){const s=lgs[g];if(!s)continue;const t=ltick-s.ts,ramp=s.sh>0?t<<s.sh:t>>-s.sh;
 switch(s.type){
  case 1:if(s.ph===0){if(t>=s.A){s.ph=2;s.ts=ltick;LG[g]=s.hi;}}else if(s.ph===2){if(t>=s.B){s.ph=0;s.ts=ltick;LG[g]=s.lo;}}else s.ph=0;break;
  case 2:if(s.ph===0){if(t>=s.A){s.ph=1;s.ts=ltick;LG[g]=s.lo;}}
   else if(s.ph===1){const v=s.lo+ramp;if(s.hi<=v){s.ph=2;s.ts=ltick;LG[g]=s.hi;}else LG[g]=b8(v);}
   else if(s.ph===2){if(t>=s.B){s.ph=3;s.ts=ltick;LG[g]=s.hi;}}
   else if(s.ph===3){const v=s.hi-ramp;if(s.lo>=v){s.ph=0;s.ts=ltick;LG[g]=s.lo;}else LG[g]=b8(v);}else s.ph=0;break;
  case 3:if(ltick<s.ts)break;if(s.ph===0){s.ph=2;s.ts=ltick+rnd(s.B);LG[g]=s.hi;}else if(s.ph===2){s.ph=0;s.ts=ltick+rnd(s.A);LG[g]=s.lo;}else s.ph=0;break;
  case 4:if(ltick>=s.ts){s.ts=ltick+rnd(s.B);LG[g]=b8(s.lo+rnd(s.hi-s.lo));}break;}}}
const PICOF={fZ:'fPic',cZ:'cPic',uZ:'uPic',tZ:'tPic'};
/* a corner of a floor or ceiling slopes to the neighbouring square: to the same layer there if it is drawn, else to whichever
   of its layer heights is nearest this one's.
   Taking the same layer only made spikes where the ground meets the eaves round the dock houses (their floor layer holds the
   eave's height and the ground is their slab layer), while roofs still slope down to those eaves. (ours: the original's rule
   is not read yet) */
/* the original's flats (MAIN.EXE 0x17d86, 0x1fdb0, 0x1ac6c; GEOMETRY-FINDINGS 31 Dec): a surface is drawn when its picture
   (less the top two bits) is not 0, whatever its height. Its shape is the square's m0: floor m0&7, ceiling (m0>>3)&7, the two
   slabs always 0. Type 0 is level at the square's own height; 1 one quad and 2, 3 two triangles (split NW-SE, NE-SW) through
   the raw heights of the same layer at this square, east (i+1, which at x=63 runs into the next row), south-east (i+65) and
   south (i+64), with no stand-in of any kind; 4 and up is not drawn. */
function flatType(i,layer){const m=M.L.m0?M.L.m0[i]|0:0;return layer==='f'?m&7:layer==='c'?(m>>3)&7:0;}
function flatCorners(A,i,t){const own=A[i];if(!t)return [own,own,own,own];const g=k=>k<4096?A[k]:own;return [own,g(i+1),g(i+65),g(i+64)];}
function flatAt(A,i,t,fx,fy){const [a,b,c,d]=flatCorners(A,i,t);if(!t)return a;
 if(t===3)return fx+fy<=1?a+(b-a)*fx+(d-a)*fy:c+(d-c)*(1-fx)+(b-c)*(1-fy);
 return fx>=fy?a+(b-a)*fx+(c-b)*fy:a+(c-d)*fx+(d-a)*fy;}   /* types 1 and 2: the NW-SE split */
function build(){if(world){scene.remove(world);world.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});}
 world=new THREE.Group();scene.add(world);const L=M.L,groups=new Map();
 cornerLights();
 const flatGroups=new Map();   /* floors and ceilings are seen from whichever side the eye is on, as in the original's renderer: a slab's underside can be the ground under an overhang */
 const quad=(tex,pts,uvs,sh,sq,flat)=>{if(!tex)return;const G=flat?flatGroups:groups;let g=G.get(tex);if(!g){g={p:[],u:[],c:[],l:[]};G.set(tex,g);}const [a,b,c,d]=pts,[ua,ub,uc,ud]=uvs,ls=sqL(sq),lg=sqG(sq);
  for(const [p,u] of [[a,ua],[b,ub],[c,uc],[a,ua],[c,uc],[d,ud]]){g.p.push(...p);g.u.push(...u);g.c.push(sh,sh,sh);g.l.push(ls,lg,cornerL(p[0],p[2]));}};
 const flatQ=(pic,x,y,down,sh,A,t)=>{pic&=0x3fff;if(!pic||t>=4)return;const i=id(x,y),k=flatCorners(A,i,t);
  let p=[[x,Y(k[0]),y],[x+1,Y(k[1]),y],[x+1,Y(k[2]),y+1],[x,Y(k[3]),y+1]],u=[[0,1],[1,1],[1,0],[0,0]];   /* the picture lies the same way on floors and ceilings */
  if(t===3){p=[p[1],p[2],p[3],p[0]];u=[u[1],u[2],u[3],u[0]];}   /* the quad's triangles are (a,b,c),(a,c,d): NW-SE as given, NE-SW turned one corner */
  if(!down){p=[p[0],p[3],p[2],p[1]];u=[u[0],u[3],u[2],u[1]];}quad(flatTex(pic),p,u,sh,i,true);};
 for(let y=0;y<W;y++)for(let x=0;x<W;x++){const i=id(x,y);
  flatQ(L.fPic[i],x,y,false,.8,L.fZ,flatType(i,'f'));
  flatQ(L.cPic[i],x,y,true,.65,L.cZ,flatType(i,'c'));
  flatQ(L.uPic[i],x,y,true,.65,L.uZ,0);
  flatQ(L.tPic[i],x,y,false,.8,L.tZ,0);
  for(const [p,ax,az,bx,bz,sh] of [['n',x,y,x+1,y,1],['w',x,y+1,x,y,.82]]){const h=edgeH(p,i);if(!h)continue;const z=L[p+'Z'][i]-1,A=L[p+'A'][i]&0x3fff;
   /* the original's walls (0x173c6-0x17a71, 0x1b1fd): from Z-1 up T = H+1, or the picture's own height when H is 0 (then from
      row 0, once); otherwise from row Off, repeating rows Off..end. Side B is the file's B or, when that is 0, A again */
   for(const [side,flip] of [['A',false],['B',true]]){const t=wallTex(side==='A'?A:(L[p+'B'][i]&0x3fff)||A);if(!t)continue;
    const th=t.userData.h,off=L[p+'H'][i]?Math.min(L[p+'Off'][i]||0,th-1):0,wrap=L[p+'H'][i]?th-off:h;
    const sq=flip?(p==='n'?id(x,Math.max(0,y-1)):id(Math.max(0,x-1),y)):i;
    for(let z0=0;z0<h;z0+=wrap){const z1=Math.min(h,z0+wrap),v0=off/th,v1=(off+z1-z0)/th;   /* texture from the top edge down */
     let pts=[[ax,Y(z+h-z1),az],[bx,Y(z+h-z1),bz],[bx,Y(z+h-z0),bz],[ax,Y(z+h-z0),az]];if(flip)pts=[pts[1],pts[0],pts[3],pts[2]];
     quad(t,pts,[[0,1-v1],[1,1-v1],[1,1-v0],[0,1-v0]],sh*.9,sq);}}}}
 for(const [G,side] of [[groups,THREE.FrontSide],[flatGroups,THREE.DoubleSide]])for(const [t,g] of G){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(g.p,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(g.u,2));geo.setAttribute('color',new THREE.Float32BufferAttribute(g.c,3));geo.setAttribute('lt',new THREE.Float32BufferAttribute(g.l,3));
  {const me=new THREE.Mesh(geo,litMat(new THREE.MeshBasicMaterial({map:t,vertexColors:true,side,alphaTest:side===THREE.FrontSide?.5:0})));const pk=G===flatGroups&&t.userData&&t.userData.pic;if(pk>=145&&pk<=184)me.userData.animPic=pk;world.add(me);}}
 /* objects, items and monsters stand where the map puts them; the game draws them at half size, so a picture pixel is half a
    height unit (checked against the original: Theros at the dock is 95 screen pixels tall from 1.8 squares) */
 itemSprites=[];
 for(const t of mapThings()){if(t.door&&t.front>0)continue;if(t.marker!==undefined){/* a marker named after a person (Theros) is where that person stands */const id=OT.byName.get(t.marker.toLowerCase()),ty=id&&OT.byId.get(id);if(!ty||!ty.pic||gone.has(mapNo+':'+Math.floor(t.x)+','+Math.floor(t.y)))continue;t.pic=ty.pic;t.person=t.marker;}let pic=t.pic;if(t.tag==='ITEM'&&picked.has(itemKey(t)))continue;if(t.tag==='OBJ'&&gone.has(mapNo+':'+Math.floor(t.x)+','+Math.floor(t.y)))continue;   /* someone who has left (event 92) */if(t.tag==='ITEM'&&/^trunkclo$/i.test(pic||'')&&picked.has('open:'+itemKey(t)))pic='trunk';   /* an opened chest */if(t.tag==='MON'){if(t.name)monTypes.set(t.kind,{name:t.name,gfx:t.gfx,snd:t.snd,sight:t.sight,hp:t.hp,exp:t.exp,fight:t.fight,magic:t.magic,reach:t.reach});continue;}if(!pic)continue;
  const tx=spriteTex(pic);if(!tx)continue;const sp=V.sprite(tx,{material:litMat(new THREE.SpriteMaterial({map:tx,alphaTest:.5,fog:true}),thingLight(t.x,t.y))});
  const w=tx.userData.w/128,h=tx.userData.h/128;sp.scale.set(w,h,1);sp.position.set(t.x,Y(t.z)+h/2,t.y);sp.userData.thing=t;wallClip(sp,t,w,h);world.add(sp);if(t.tag==='ITEM')itemSprites.push(sp);}
 for(const d of drops)if(d.map===mapNo){const t=Object.assign({},d);delete t.map;if(!picked.has(itemKey(t)))dropSprite(t);}}   /* what creatures dropped here */
/* (ours) slips in the original's maps, put right by the 'Map fixes' option: map number -> block id -> where its picture stands at first, in squares.
   GRAYMT_1's lift switch hangs off the side of its panel (32.31-32.69 on a panel 32.5-33; the same in DOSBox). The map's own script "Bank
   Swarm" moves it later to 2084/64 = 32.5625, the middle of the panel: it is drawn there from the start, and wherever a script
   puts it after that is where it stands (moving it a quarter square for good put it in the wall once that script had run, 1 Jan) */
const MAPFIX={1:{19:[43.578125,32.5625]}};
/* blocks (CUBE): lifts, steps, levers, plaques. Each is its own group so scripts can move it. */
function buildCubes(){if(cubeGroup){scene.remove(cubeGroup);cubeGroup.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});}
 cubeGroup=new THREE.Group();scene.add(cubeGroup);cubes=T.readCubes(M.chunks.CUBE&&M.chunks.CUBE.data);
 for(const c of cubes){let h=c.h;
  if(h<=0){const t=c.sides.map(n=>n&&wallTex(n)).find(Boolean);h=t?t.userData.h:16;}c.h=h;c.zNow=c.z;c.zTo=c.z;c.x0=c.x;c.y0=c.y;c.xTo=c.x;c.yTo=c.y;c.fix=(MAPFIX[mapNo]||{})[c.id]||null;
  cubeGroup.add(cubeMesh(c));}}
function cubeMesh(c){const g=new THREE.Group(),h=c.h,[mx,my]=c.fix&&HOW.get('mapfix')&&c.yTo===c.y0&&c.xTo===c.x0?[c.fix[0]-c.x0,c.fix[1]-c.y0]:[0,0];
  const x0=c.x0+mx,x1=x0+c.sx,y0=c.y0+my,y1=y0+c.sy,H=Y(h),cl=thingLight(c.x0+c.sx/2,c.y0+c.sy/2);
  const face=(tex,pts,uv,sh,out)=>{if(!tex)return;const geo=new THREE.BufferGeometry();const p=[],u=[];for(const i of [0,1,2,0,2,3]){p.push(...pts[i]);u.push(...uv[i]);}
   geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));
   const m=litMat(new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide,color:new THREE.Color(sh,sh,sh),alphaTest:.5}),cl);if(out)m.side=THREE.BackSide;g.add(new THREE.Mesh(geo,m));};
  const fl=(n,y,sh)=>face(n&&flatTex(n),[[x0,y,y0],[x1,y,y0],[x1,y,y1],[x0,y,y1]],[[0,0],[c.sx,0],[c.sx,c.sy],[0,c.sy]],sh);
  /* the program puts the picture at +0xe on both flats: the top is drawn when +0xc is set, the bottom when +0xe is (0x22b3b, 0x22c3c) */
  if(c.bot)fl(c.top,H,.85);fl(c.top,0,.6);
  const sides=[[[x0,y0],[x1,y0]],[[x1,y0],[x1,y1]],[[x1,y1],[x0,y1]],[[x0,y1],[x0,y0]]];
  /* a side's picture runs by the world position along it, mod 64, to the right as seen from outside (0x222a0): north -x, east -y,
     south +x, west +y; not from the block's corner (the lift's lever was off its plate, 1 Jan). Sides show from outside only (0x22f5a) */
  sides.forEach(([a,b],k)=>{const n=c.sides[k];if(!n)return;const t=cutTex(n);if(!t)return;const q=64/t.userData.w,vv=h/t.userData.h,uOf=p=>q*[mx-p[0],my-p[1],p[0]-mx,p[1]-my][k],ua=uOf(a),ub=uOf(b);
   face(t,[[a[0],0,a[1]],[b[0],0,b[1]],[b[0],H,b[1]],[a[0],H,a[1]]],[[ua,1-vv],[ub,1-vv],[ub,1],[ua,1]],k%2?.8:.95,true);});
  g.position.set(c.x-c.x0,Y(c.zNow),c.y-c.y0);c.mesh=g;return g;}
function redrawCube(c){if(c.mesh){cubeGroup.remove(c.mesh);c.mesh.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});}cubeGroup.add(cubeMesh(c));}
/* ---------- creatures ----------
   Pictures come from THUNDER.GLB: a map's monster record names its entry there (+0x2f), and the entry names the first frame.
   Script event 15 makes one creature: 15 type square height ... (type numbers are the same on every map, so the names and
   pictures are learnt from all maps' monster lists). At most 50 at once, as in the game. They stand still until fights come. */
function monPic(t){const p=monPics.get(t.gfx);if(p&&dat.get(p))return p;const g=T.MONPIC[t.name];return g&&dat.get(g+'wlk00')?g+'wlk00':null;}
async function learnMonsters(){const g=gen;for(const n of T.MAPS){if(gen!==g&&!M)return;try{const b=await src(n+'.MAP');if(!b)continue;const C=T.readChunks(b);
  for(const t of T.readThings(C,glb))if(t.tag==='MON'&&t.name&&!monTypes.has(t.kind))monTypes.set(t.kind,{name:t.name,gfx:t.gfx,snd:t.snd,sight:t.sight,hp:t.hp,exp:t.exp,fight:t.fight,magic:t.magic,reach:t.reach});}catch(e){}await new Promise(r=>setTimeout(r,0));}}
/* ---------- creatures that live ----------
   Frames: xxxwlk00.. hold 5 views (front, front-quarter, side, back-quarter, back) of N/5 steps each, view by view; the other three
   views are mirrored. xxxatk.. and xxxdth.. are seen from the front. A creature wakes when it sees the party within 8 squares,
   walks to it (walls, doors and steps stop it as they stop the party) and fights when it reaches it. Health and experience come
   from its map record. */
const FRAMES=new Map();
function framesOf(base){if(!FRAMES.has(base)){const c=k=>{let n=0;while(dat.get(base+k+String(n).padStart(2,'0')))n++;return n;};FRAMES.set(base,{wlk:c('wlk'),atk:c('atk'),dth:c('dth')});}return FRAMES.get(base);}
let foes=[];
function makeFoe(info,x,y,z){if(!monGroup||foes.filter(f=>f.state!=='dead').length>=50)return null;const pic=monPic(info);if(!pic)return null;const base=pic.replace(/(wlk|dth|atk)\d+$/,''),fr=framesOf(base);
 const tx=spriteTex(pic);if(!tx)return null;const sp=V.sprite(tx,{material:litMat(new THREE.SpriteMaterial({map:tx,alphaTest:.5,fog:true}),thingLight(x,y))});
 const zz=floorAt(x,y,(z||P.z)+40)??z??0;const f={sp,snd:info.snd|0,sight:info.sight,reach:info.reach|0,trigs:info.trigs,carry:info.carry,magic:info.magic||(monTypes.get(info.kind)||{}).magic||null,name:info.name,kind:info.kind,x,y,z:zz,hp:info.hp||20,max:info.hp||20,exp:info.exp||0,fight:info.fight||(monTypes.get(info.kind)||{}).fight||null,base,fr,state:'idle',t:Math.random()*2,heading:Math.random()*6.28,frame:pic,flip:false,hurt:0,fly:(monPics.fly&&monPics.fly.get(info.gfx))|0,lift:(monPics.fly&&monPics.fly.get(info.gfx))|0,speed:(monPics.speed&&monPics.speed.get(info.gfx))||70,tall:(monPics.tall&&monPics.tall.get(info.gfx))||40};
 monGroup.add(sp);foes.push(f);f.frame=null;setFoeFrame(f,pic,false);placeFoe(f);return f;}   /* frame cleared first, or the first frame kept the sprite's default size (bees huge far off) */
function setFoeFrame(f,name,flip){if(f.frame===name&&f.flip===flip)return;const tx=spriteTex(name);if(!tx)return;f.frame=name;f.flip=flip;f.sp.material.map=tx;f.sp.material.needsUpdate=true;
 const w=tx.userData.w/128,h=tx.userData.h/128;f.sp.scale.set(flip?-w:w,h,1);f.h=h;}
/* fliers: the picture set's byte +0x10 in THUNDER.GLB lifts the picture above the floor (0x119db, 0x4523d, drawn at 0x1ff4b): bees and dragonets 45, gargoyles 20 */
/* a flier comes down to the ground when its body, as high as it flies, meets something: the program tries each step at full height, and
   where the body's box (its width +0x14, height +0x15) touches the box round a floor or slab it stands it on that surface instead
   (0x45663-0x45861; a sloping square's box runs from its lowest corner to its highest, 0x24024). So bees over the water or level ground are high and
   those along a bank are low (the owner saw them at different heights, 1 Jan). Tried only as it moves */
function liftOf(f){if(!f.fly)return 0;const L=M.L,r=20/64,z0=f.z+2+f.fly,z1=z0+(f.tall||40),meets=(A,i,t)=>{if(t>=4)return false;const k=flatCorners(A,i,t);return Math.max(...k)+1>=z0&&Math.min(...k)<=z1;};
 for(let y=Math.floor(f.y-r);y<=Math.floor(f.y+r);y++)for(let x=Math.floor(f.x-r);x<=Math.floor(f.x+r);x++){if(x<0||y<0||x>=W||y>=W)continue;const i=id(x,y);
  if(L.fPic[i]&0x3fff&&meets(L.fZ,i,flatType(i,'f')))return 0;if(L.uPic[i]&0x3fff&&meets(L.uZ,i,0))return 0;if(L.tPic[i]&0x3fff&&meets(L.tZ,i,0))return 0;}
 return f.fly;}
function placeFoe(f){f.sp.position.set(f.x,Y(f.z+(f.lift||0))+(f.h||1)/2,f.y);const l=f.sp.material.userData.lt;if(l){const v=thingLight(f.x,f.y);l.value.set(v[0],v[1]);}}
function foeView(f){/* which of the 8 views the camera sees */const a=Math.atan2(P.x-f.x,P.y-f.y),rel=((a-f.heading)%(Math.PI*2)+Math.PI*3)%(Math.PI*2)-Math.PI;
 const s=((Math.round(rel/(Math.PI/4))%8)+8)%8;return s<=4?{v:s,flip:false}:{v:8-s,flip:true};}
function spawnMonster(type,x,y,z){const bm=baseMons[type],ty=bm?{name:bm.name,gfx:bm.gfx,snd:bm.snd,sight:bm.sight,hp:bm.hp,exp:bm.exp,fight:bm.fight,magic:bm.magic,reach:bm.reach}:monTypes.get(type);   /* the GLB's base creature n (0x45e0d); the maps' own as a fall-back */if(!ty)return null;const f=makeFoe(Object.assign({kind:type},ty),x+.5+(Math.random()-.5)*.4,y+.5+(Math.random()-.5)*.4,z);return f?ty.name:null;}
function buildFoes(){foes=[];for(const t of mapThings())if(t.tag==='MON'&&t.name){const ty=monTypes.get(t.kind)||t;makeFoe(Object.assign({},t,{hp:t.hp||ty.hp,exp:t.exp||ty.exp}),t.x,t.y,t.z);}}
/* the program measures how far off a creature is by the larger of the two square distances (its place less the party's, in
   whole squares) and checks it against the creature's own range, +0x46 of its map record (0x44a82, 0x2ebc6): 10 squares for most,
   5 and 6 for two steam golems, 100 for the mantises */
/* waking: the program only measures the square distance against the creature's range (0x2ebc6), not a line of sight, so a
   creature round a corner or behind the party comes for it (cave cats, 31 Dec); a floor between storeys still keeps it apart (ours) */
function wakes(f){if(Math.max(Math.abs(Math.floor(P.x)-Math.floor(f.x)),Math.abs(Math.floor(P.y)-Math.floor(f.y)))>(f.sight==null?10:f.sight))return false;
 return Math.abs(f.z-P.z)<200||canSee(f);}
function canSee(f,range){const d=Math.hypot(P.x-f.x,P.y-f.y);if(Math.max(Math.abs(Math.floor(P.x)-Math.floor(f.x)),Math.abs(Math.floor(P.y)-Math.floor(f.y)))>(range!=null?range:f.sight==null?10:f.sight))return false;const n=Math.ceil(d*4);let px=Math.floor(f.x),py=Math.floor(f.y);
 let lx=f.x,ly=f.y;for(let i=1;i<=n;i++){const x=f.x+(P.x-f.x)*i/n,y=f.y+(P.y-f.y)*i/n,qx=Math.floor(x),qy=Math.floor(y);
  const ez=f.z+(P.z-f.z)*i/n+40;if(doorCrossed(lx,ly,x,y,ez-40))return false;lx=x;ly=y;   /* a shut door standing inside a square hides too (a fight began through one, 1 Jan) */   /* (ours) sight runs at eye height along the line, so a low step or kerb does not hide the party */
  if(qx!==px&&wallBetween(px,py,qx,py,ez))return false;if(qy!==py&&wallBetween(qx,py,qx,qy,ez))return false;px=qx;py=qy;
  if((qx!==Math.floor(P.x)||qy!==Math.floor(P.y))&&(qx!==Math.floor(f.x)||qy!==Math.floor(f.y))&&slabBetween(qx,qy,f.z,P.z))return false;}return true;}   /* not the slab the party or the creature stands on (the dock's planks hid a bee beside the party, 31 Dec) */
/* (doors are drawn with a small depth offset so one standing on a wall's own line is seen over it steadily, not flickering) */
/* the original draws a picture at the depth of its middle, column by column (0x1adf8, 0x1b1a9), so seen from the far side of a wall
   or shut door it stays behind it. A picture standing close to one would still poke out where it crosses it: while the eye is on
   the other side, it is cut at that wall or door (ours: done with planes). On the same side as the eye it is drawn whole */
function straddles(x,y,z,w,h,withDoors){const L=M.L,x0=Math.floor(x),y0=Math.floor(y),r=Math.abs(w)/2,zb=z,zt=z+h*64,zm=(zb+zt)/2,out=[];
 const add=(axis,line,v)=>{const s=v>=line?1:-1;out.push({axis,line,s,plane:new THREE.Plane(axis==='x'?new THREE.Vector3(s,0,0):new THREE.Vector3(0,0,s),-s*line)});};   /* keeps (coord-line)*s >= 0 */
 const wall=(p,ex,ey)=>{if(ex<0||ey<0||ex>=W||ey>=W)return false;const i=id(ex,ey),hh=edgeH(p,i),wz=L[p+'Z'][i]-1;return hh>0&&wz<=zm&&wz+hh>=zm;};   /* only a wall reaching its middle: a low kerb at its feet does not cut it */
 for(const [p,ex,ey,line,v,axis] of [['w',x0,y0,x0,x,'x'],['w',x0+1,y0,x0+1,x,'x'],['n',x0,y0,y0,y,'z'],['n',x0,y0+1,y0+1,y,'z']])if(Math.abs(v-line)<r&&wall(p,ex,ey))add(axis,line,v);
 if(withDoors)for(const d of doorObjs){if(d.p>=.7||d.z>zm||d.z+d.h<zm)continue;const across=d.edge==='w',v=across?x:y,u=across?y:x,u0=across?d.sy:d.sx;
  if(Math.abs(v-d.line)<r&&u>u0-r&&u<u0+1+r)add(across?'x':'z',d.line,v);}
 return out;}
function wallClip(sp,t,w,h){sp.userData.cuts=straddles(t.x,t.y,t.z,w,h);}
function setCuts(sp,cuts){const e=camera.position,on=cuts.filter(c=>((c.axis==='x'?e.x:e.z)-c.line)*c.s<0).map(c=>c.plane),m=sp.material,was=m.clippingPlanes?m.clippingPlanes.length:0;
 if(!on.length&&!was)return;m.clippingPlanes=on.length?on:null;if(on.length!==was)m.needsUpdate=true;}
function cutSprites(){if(!M||!world)return;for(const f of foes)if(f.sp&&f.sp.visible&&f.state!=='dead'&&Math.hypot(f.x-P.x,f.y-P.y)<16)setCuts(f.sp,straddles(f.x,f.y,f.z,f.sp.scale.x,f.h||1,true));
 for(const o of world.children)if(o.isSprite&&o.userData.cuts&&o.userData.cuts.length)setCuts(o,o.userData.cuts);}
/* a drawn slab lying wholly between two heights on a square: a floor between storeys, which nothing sees through (the hellcats on
   KEEP2's upper floor saw the party below, 31 Dec) */
function slabBetween(x,y,a,b){if(x<0||y<0||x>=W||y>=W)return false;const L=M.L,i=id(x,y),lo=Math.min(a,b),hi=Math.max(a,b);
 const u=L.uPic[i]&0x3fff,t=L.tPic[i]&0x3fff;if(!u&&!t)return false;const s0=u?L.uZ[i]:L.tZ[i],s1=t?L.tZ[i]:L.uZ[i];   /* only the drawn sides count: an eave's top height is often 0 */
 return Math.min(s0,s1)>lo+8&&Math.max(s0,s1)<=hi+8;}
/* (ours) a creature that cannot come straight at the party looks for a way round, square by square (walls, steps, shut squares),
   up to 12 squares; it walks to the middle of the next square on the way. Kept half a second. */
function foePath(f){const now=performance.now();if(f.pathAt&&now-f.pathAt<500&&!(f.path&&Math.floor(f.x)===f.path[0]&&Math.floor(f.y)===f.path[1]))return f.path;f.pathAt=now;f.path=null;
 const sx=Math.floor(f.x),sy=Math.floor(f.y),tx=Math.floor(P.x),ty=Math.floor(P.y);if(sx===tx&&sy===ty)return null;
 const R=12,prev=new Map(),q=[[sx,sy,f.z]],key=(x,y)=>x+','+y;prev.set(key(sx,sy),null);
 while(q.length){const [x,y,z]=q.shift();if(x===tx&&y===ty)break;
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,k=key(nx,ny);if(prev.has(k)||Math.abs(nx-sx)>R||Math.abs(ny-sy)>R||squareShut(nx,ny))continue;
   if(wallBetween(x,y,nx,ny,z)||doorCrossed(x+.5,y+.5,nx+.5,ny+.5,z))continue;const fl=floorAt(nx+.5,ny+.5,z);if(fl===null||fl>z+STEP||fl<z-200)continue;prev.set(k,[x,y]);q.push([nx,ny,fl]);}}
 let c=prev.has(key(tx,ty))?[tx,ty]:null;if(!c)return null;while(prev.get(key(c[0],c[1]))&&!(prev.get(key(c[0],c[1]))[0]===sx&&prev.get(key(c[0],c[1]))[1]===sy))c=prev.get(key(c[0],c[1]));
 f.path=c;return c;}
function foeToward(f,n,sp){if(!n)return false;const gx=n[0]+.5-f.x,gy=n[1]+.5-f.y,gd=Math.hypot(gx,gy)||1;return foeStep(f,gx/gd*sp,gy/gd*sp)||foeStep(f,gx/gd*sp,0)||foeStep(f,0,gy/gd*sp);}
function foeStep(f,dx,dy){/* move like the party moves: walls, doors, steps */const nx=f.x+dx,ny=f.y+dy,ax=Math.floor(f.x),ay=Math.floor(f.y),bx=Math.floor(nx),by=Math.floor(ny);
 if(bx!==ax&&wallBetween(ax,ay,bx,ay,f.z))return false;if(by!==ay&&wallBetween(bx,ay,bx,by,f.z))return false;const fl=floorAt(nx,ny,f.z);if(fl===null||fl>f.z+STEP||fl<f.z-200)return false;
 if((bx!==ax||by!==ay)&&squareShut(bx,by))return false;if(doorCrossed(f.x,f.y,nx,ny,f.z))return false;   /* (review 31 Dec) shut squares and doors standing in a square stop creatures too, now they route round */
 for(const k of cubes)if(k.zNow<fl+EYE&&k.zNow+k.h>fl+STEP&&cubeAt(nx,ny,k)&&!cubeAt(f.x,f.y,k))return false;   /* nor walk into a block */
 for(const o of foes)if(o!==f&&o.state!=='dead'&&Math.hypot(o.x-nx,o.y-ny)<.45&&Math.hypot(o.x-nx,o.y-ny)<Math.hypot(o.x-f.x,o.y-f.y))return false;
 f.x=nx;f.y=ny;f.z=fl;if(f.fly)f.lift=liftOf(f);return true;}
/* each creature's own sounds (MAIN.EXE: SOUND/10000+n as it moves and notices the party, louder when near, 0x2ecf8; 20000+n when it
   attacks, 0x6733f and 0x68458; 30000+n as it dies, 0x68b7e and 0x68c40), n from its map record. (ours) how often the moving
   sound repeats */
function foeSound(f,base){if(f&&f.snd)playSound(base+f.snd,f);}
/* a creature dies (MAIN.EXE 0x45a0d): the items it carried fall where it stood (0x45b0b), and its own script, if it has one, is
   marked as died and run (0x45b77). (ours) dropped items are not yet remembered when the map is left */
function dropSprite(t){const tx=spriteTex(t.pic);if(!tx||!world)return;const sp=V.sprite(tx,{material:litMat(new THREE.SpriteMaterial({map:tx,alphaTest:.5,fog:true}),thingLight(t.x,t.y))});
 const w=tx.userData.w/128,h=tx.userData.h/128;sp.scale.set(w,h,1);sp.position.set(t.x,Y(t.z)+h/2,t.y);sp.userData.thing=t;wallClip(sp,t,w,h);world.add(sp);itemSprites.push(sp);}
function foeDied(f){if(f.diedDone)return;f.diedDone=true;
 for(const c of f.carry||[]){const t={tag:'ITEM',kind:c.kind,x:+(f.x+(Math.random()-.5)*.3).toFixed(2),y:+(f.y+(Math.random()-.5)*.3).toFixed(2),z:Math.round(f.z),pic:c.pic,name:c.name,dropped:true};drops.push(Object.assign({map:mapNo},t));dropSprite(t);}
 const own=(f.trigs||[]).filter(t=>!t.s.done);if(own.length){const g=gen;(async()=>{while(sweeping||busy||fight){if(gen!==g)return;await wait(100);}if(gen!==g)return;sweeping=true;try{for(const t of own){if(gen!==g)break;t.s.click|=TSTriggers.CLICK.died;await fire(t);}}finally{sweeping=false;}})();}}   /* once any fight is over, on the same map */
function stepFoes(dt){for(const f of foes){if(f.state==='dead')continue;f.t+=dt;const d=Math.hypot(P.x-f.x,P.y-f.y);
  if(f.state!==f.was){if(f.state==='chase'&&f.was==='idle'){foeSound(f,10000);f.hum=2+Math.random()*2;}if(f.state==='dying'){if(d<10)foeSound(f,30000);foeDied(f);}f.was=f.state;}
  if(f.state==='chase'&&!fight&&!busy&&(f.hum=(f.hum||0)-dt)<=0){f.hum=2.5+Math.random()*2.5;if(d<6)foeSound(f,10000);}
  if(f.state==='dying'){const n=f.fr.dth;const k=Math.min(n-1,Math.floor(f.t*8));if(n)setFoeFrame(f,f.base+'dth'+String(k).padStart(2,'0'),false);if(k>=n-1&&f.t*8>=n+2){f.state='dead';if(f.sp)f.sp.visible=false;}placeFoe(f);continue;}   /* the body goes once its death frames have played (the owner's memory of the original; to confirm in DOSBox) */
  if(f.state==='idle'&&!busy&&fight===null&&wakes(f))f.state='chase';
  /* it walks at its own speed until it is within one square of the party (0x4513c), and goes on doing so on every tick of a fight
     too, orders being picked or not, but then only along a clear line (0x44b54): so the ones still coming join at the next round */
  const level=Math.abs(P.z-f.z-2)<60,near=squaresOff(f)<=1&&level,inFight=!!(fight&&fight.classic&&!fight.panel&&!busy);let walking=false;
  if(f.state==='chase'&&((fight===null&&!busy)||inFight)&&f.hp>0&&!asleep(f)){f.heading=Math.atan2(P.x-f.x,P.y-f.y);const clear=d<14&&clearLine(f);
   if(inFight?(!near&&clear):(!near||!clear)&&d>.55){walking=true;const sp=f.speed*50/24/64*dt,ux=(P.x-f.x)/d,uy=(P.y-f.y)/d;   /* (ours) out of a fight, one beside the party but behind a corner keeps coming */
    /* (review 31 Dec) with a wall in the straight line it takes the way round first: sliding along the wall towards the party left it pressed there, never reaching the gap */
    if(!(!canSee(f,14)&&foeToward(f,foePath(f),sp))&&!foeStep(f,ux*sp,uy*sp)&&!foeStep(f,ux*sp,0)&&!foeStep(f,0,uy*sp))foeToward(f,foePath(f),sp);}
   if((near||(level&&squaresOff(f)<=f.reach))&&clear&&!fight)startFight();}   /* a fight starts when one is within a square and the line to the party is clear (0x2ee07, 0x304e2) */
  if(f.state==='chase'&&d>14&&!fight)f.state='idle';
  /* while the party picks its orders, creatures in the fight swing at the air now and then (attack frames only, no blow): seen
     in DOSBox, 31 Dec; the gap between swings is ours (a few seconds) */
  if(fight&&fight.classic&&!fight.busy&&fight.who>=0&&fight.who<party.length&&f.state==='chase'&&near&&!(f.attack>0)){f.idleT=(f.idleT==null?1+Math.random()*2:f.idleT)-dt;if(f.idleT<=0){f.attack=.6;f.idleT=2.5+Math.random()*2.5;}}
  /* frame */
  if(f.attack>0){f.attack-=dt;const n=f.fr.atk;if(n){const k=Math.min(n-1,Math.floor((.6-f.attack)/.6*n));setFoeFrame(f,f.base+'atk'+String(Math.max(0,k)).padStart(2,'0'),false);}}
  else if(f.fr.wlk>=5){const per=Math.floor(f.fr.wlk/5),{v,flip}=foeView(f),moving=walking;const step=moving?Math.floor(f.t*8)%per:0;
   setFoeFrame(f,f.base+'wlk'+String(v*per+step).padStart(2,'0'),flip);}
  if(f.hurt>0){f.hurt-=dt;f.sp.material.color.setRGB(1,f.hurt>0?.4:1,f.hurt>0?.4:1);}
  placeFoe(f);}}
/* ---------- the party and fights ----------
   Fights work as the game's do (rule book pages 7-10): when a creature reaches the party the Combat Menu opens and each character
   in turn picks an action; then the creatures beside the party strike. Creature health is the game's own. The classic Combat Menu below
   uses the program's own rules for blows, damage and initiative (combat.js, read from MAIN.EXE); this older simple fight is the lab's. */
/* the default party, as the game sets it up (MAIN.EXE): statistics Strength, Dexterity, Intelligence, Willpower, Health; health points
   start at the Health score and mana at Intelligence (rule book page 22-23). weapon: the character's best weapon skill (raw skill
   values, which skill is which is still being matched to the rule book). */
const PARTY0=[
 {name:'Gonchar',race:'jurak',cls:'fighter',st:[21,15,11,10,17],weapon:50,portrait:11},
 {name:'Delias',race:'human',cls:'healer',st:[15,14,15,17,13],weapon:20,portrait:2},
 {name:'Fylo',race:'goreaux',cls:'wizard',st:[10,19,20,13,12],weapon:12,portrait:15},
 {name:'Turoc Luckrider',race:'faerkin',cls:'thief',st:[10,19,13,15,17],weapon:25,portrait:36}];
const STATN=['Strength','Dexterity','Intelligence','Willpower','Health'];
let party=PARTY0.map(m=>Object.assign({hp:m.st[4],max:m.st[4],mp:m.st[2],mmax:m.st[2],def:false},m)),fight=null,expTotal=0,fleeUntil=0;
/* the rule book's rules: a combat skill works at its points, or at the character's Dexterity if that is higher; another attack for
   every 150 points; Strength adds damage. How a hit is weighed against the opponent is a stand-in until read from the game. */
const skillOf=m=>Math.max(m.weapon,m.st[1]),attacksOf=m=>1+Math.floor(m.weapon/150),dmgOf=m=>roll(1,6)+Math.max(0,Math.floor((m.st[0]-12)/3));
const roll=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
function drawParty(){const el=$('party');el.innerHTML='';for(const [i,m] of party.entries()){const d=document.createElement('div');d.className='pm'+(fight&&fight.who===i?' on':'')+(m.hp<=0?' down':'');
  d.innerHTML='<b></b><div class="hp"><i></i></div><div class="mp"><i></i></div><span></span>';d.querySelector('b').textContent=m.name.split(' ')[0];d.querySelector('i').style.width=Math.max(0,100*m.hp/m.max)+'%';d.querySelectorAll('i')[1].style.width=Math.max(0,100*m.mp/m.mmax)+'%';d.querySelector('span').textContent='HP '+m.hp+'/'+m.max+' · MP '+m.mp+'/'+m.mmax;d.onclick=()=>showChar(i);el.appendChild(d);}}
function showChar(i){const m=party[i],c=$('char');c.querySelector('h3').textContent=m.name;c.querySelector('.sub').textContent=m.race+' '+m.cls;
 c.querySelector('.st').innerHTML=m.st.map((v,k)=>'<div><span>'+STATN[k]+'</span><b>'+v+'</b></div>').join('')+'<div><span>Health points</span><b>'+m.hp+' / '+m.max+'</b></div><div><span>Mana points</span><b>'+m.mp+' / '+m.mmax+'</b></div><div><span>Weapon skill</span><b>'+skillOf(m)+'%</b></div><div><span>Party experience</span><b>'+expTotal+'</b></div><div style="grid-column:1/-1;display:block"><span>The party carries: </span><b>'+(pack.length?pack.map(n=>n.replace(/[<>&]/g,'')).join(', '):'nothing yet')+'</b></div>';
 c.style.display='block';}
/* ---------- who is in a fight (MAIN.EXE 0x69fa6, 1 Jan) ----------
   When a fight starts, and again at the end of every round (0x6992f), the program goes through all the creatures and takes in each
   living one that is at most five squares off (the straight distance in whole squares, rounded, 0x69d45), stands on ground less
   than 60 units above or below the party's, and has a clear line from its top to the party's eyes (0x26bc1). One that has come up
   meanwhile so joins at the next round, and with nobody left on the list the fight is over. */
const SEEN=new THREE.Raycaster(),seenV=new THREE.Vector3(),seenO=new THREE.Vector3();
const squaresOff=f=>Math.max(Math.abs(Math.floor(P.x)-Math.floor(f.x)),Math.abs(Math.floor(P.y)-Math.floor(f.y)));   /* the larger of the two (0x2edbb) */
const asleep=f=>!!(f.cond&&(f.cond.sleep||f.cond.paralyse));
/* the line is tried against the walls, floors, ceilings, blocks and doors as drawn; kept for a quarter of a second */
function clearLine(f){if(!canSee(f,14))return false;if(!camera||!world||!f.sp)return true;const now=performance.now();if(f.seenAt&&now-f.seenAt<250)return f.seen;f.seenAt=now;f.seen=true;
 const solid=[...world.children.filter(o=>o.isMesh),...(doorGroup?doorGroup.children:[]),...cubes.filter(k=>k.mesh).map(k=>k.mesh)];seenO.set(P.x,Y(P.z+EYE),P.y);seenV.set(f.x,Y(f.z+2+(f.lift||0)+(f.tall||40)),f.y);
 const dir=seenV.sub(seenO),dist=dir.length();if(dist<.05)return true;SEEN.set(seenO,dir.normalize());SEEN.far=dist;if(SEEN.intersectObjects(solid,true).length)f.seen=false;
 return f.seen;}
const joins=f=>f.hp>0&&(f.state==='chase'||f.state==='idle')&&Math.round(Math.hypot(Math.floor(P.x)-Math.floor(f.x),Math.floor(P.y)-Math.floor(f.y)))<=5&&Math.abs(P.z-f.z-2)<60&&clearLine(f);
function gatherFoes(){const l=foes.filter(f=>{f.seenAt=0;return joins(f);});for(const f of l)f.state='chase';return l;}
/* the creatures in the fight now, or outside one those that would be */
function foesNear(){return fight?(fight.list||[]).filter(f=>f.state==='chase'&&f.hp>0):foes.filter(joins);}
function regroup(){if(!fight)return 0;const had=new Set(fight.list||[]),now=gatherFoes(),more=now.filter(f=>!had.has(f));fight.list=now;if(more.length)log('⚔ '+more.map(f=>f.name).join(', ')+' joined the fight');return now.length;}
function startFight(){if(fight||busy||fallen||performance.now()<fleeUntil)return;const near=gatherFoes();if(!near.length)return;
 if(HUD&&!LAB&&CB){classicFight(near);return;}
 fight={who:-1,round:1,list:near};setTimeout(musicNow,0);for(const m of party)m.def=false;log('⚔ combat with '+near.map(f=>f.name).join(', '));if(document.exitPointerLock)document.exitPointerLock();for(const k in keys)keys[k]=false;nextTurn();}
function target(){const near=foesNear().sort((a,b)=>Math.hypot(P.x-a.x,P.y-a.y)-Math.hypot(P.x-b.x,P.y-b.y));return near[0]||null;}
function nextTurn(){if(!fight)return;const t=target();if(!t){endFight('The way is clear.');return;}
 do{fight.who++;}while(fight.who<party.length&&party[fight.who].hp<=0);
 if(fight.who>=party.length){foesStrike();return;}
 const m=party[fight.who];$('cbt').style.display='block';$('cbtwho').textContent=m.name+"'s turn";$('cbtfoe').textContent=t.name+' · health '+Math.max(0,t.hp)+' / '+t.max;drawParty();}
function act(what){if(!fight||fight.who<0||fight.who>=party.length)return;const m=party[fight.who],t=target();if(!t){endFight('The way is clear.');return;}m.def=false;
 if(what==='attack'){t.heading=Math.atan2(P.x-t.x,P.y-t.y);const who=m.name.split(' ')[0];let hits=0,total=0;
  for(let k=0;k<attacksOf(m)&&t.hp>0;k++)if(Math.random()*100<Math.min(95,30+skillOf(m))){const n=dmgOf(m);t.hp-=n;total+=n;hits++;}
  if(hits){t.hurt=.25;say2(who+' hits the '+t.name+' for '+total+'.');if(t.hp<=0){t.state='dying';t.t=0;expTotal+=t.exp;say2('The '+t.name+' dies. +'+t.exp+' experience.');}}else say2(who+' misses.');}
 else if(what==='defend'){m.def=true;say2(m.name.split(' ')[0]+' takes a guard.');}
 else if(what==='flee'){if(Math.random()<.5){const t2=target();if(t2){const d=Math.hypot(P.x-t2.x,P.y-t2.y)||1;for(let i=0;i<6;i++)tryMove((P.x-t2.x)/d*.25,(P.y-t2.y)/d*.25);}fleeUntil=performance.now()+3500;endFight('The party flees!');return;}
  say2('The party fails to get away.');fight.who=party.length;foesStrike();return;}
 nextTurn();}
function foesStrike(){if(!fight)return;$('cbt').style.display='none';const near=foesNear();let i=0;
 const one=()=>{if(!fight)return;if(i>=near.length){fight.who=-1;fight.round++;regroup();if(party.every(m=>m.hp<=0)){partyFalls();return;}nextTurn();return;}
  const f=near[i++];if(f.state!=='chase'){one();return;}const live=party.filter(m=>m.hp>0);if(!live.length){partyFalls();return;}const m=live[Math.floor(Math.random()*live.length)];
  f.attack=.6;f.heading=Math.atan2(P.x-f.x,P.y-f.y);if(f.snd)foeSound(f,20000);else playSound(2,f);
  if(Math.random()*100<(m.def?35:60)-Math.max(0,m.st[1]-12)*2){const n=roll(1,Math.max(2,Math.round(1+f.max/25)));m.hp=Math.max(0,m.hp-n);playSound(4);say2('The '+f.name+' strikes '+m.name.split(' ')[0]+' for '+n+'.'+(m.hp<=0?' '+m.name.split(' ')[0]+' falls!':''));}
  else say2('The '+f.name+' misses '+m.name.split(' ')[0]+'.');drawParty();setTimeout(one,650);};
 one();}
function endFight(msg){fight=null;if(GOD)liftHarm();setTimeout(musicNow,0);hudState.combat=null;$('cbt').style.display='none';say2(msg);drawParty();}
/* ---------- the classic Combat Menu (combat.js has the rules, combat.yaml the menus and numbers) ----------
   Each standing character in turn is given an order from the bar along the bottom ("<name>'s last order was : ...");
   when all have one the round is fought: the orders in party order, then each creature beside the party strikes. */
function classicFight(near){setTimeout(musicNow,0);fight={classic:true,list:near,who:-1,round:1,menu:'main',back:[],target:null,busy:false};for(const m of party){m.order=null;m.def=false;m.hidden=false;m.aim=0;}
 log('⚔ combat with '+near.map(f=>f.name).join(', '));if(document.exitPointerLock)document.exitPointerLock();for(const k in keys)keys[k]=false;
 fight.seen=near.length;faceFoe(near).then(()=>{if(fight)cNext();});}
/* at the start of a fight the party turns to face its nearest foe, at its turning speed, until within 10 of the 256 steps of a
   turn (MAIN.EXE 0x6c831-0x6c8c9) */
function faceFoe(near){const f=near.slice().sort((a,b)=>Math.hypot(P.x-a.x,P.y-a.y)-Math.hypot(P.x-b.x,P.y-b.y))[0];if(!f)return Promise.resolve();
 const want=Math.atan2(-(f.x-P.x),-(f.y-P.y)),g=gen;return new Promise(res=>{let last=performance.now(),t0=last;
  const step=now=>{if(gen!==g||!fight){res();return;}const dt=Math.min(.05,(now-last)/1000);last=now;let d=want-P.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));
   if(Math.abs(d)<10/256*Math.PI*2||now-t0>2000){res();return;}const r=Math.min(Math.abs(d),2.2*dt);P.yaw+=Math.sign(d)*r;requestAnimationFrame(step);};requestAnimationFrame(step);});}
function cNext(){if(!fight)return;if(!target()){cWon();return;}
 if(GOD)liftHarm();
 /* (ours) nobody on either side able to move would go on for ever: the party comes to first */
 else if(!party.some(m=>m.hp>0&&!cantAct(m))&&!foesNear().some((f,i,l)=>!(f.cond&&(f.cond.sleep||f.cond.paralyse||f.cond.charm&&l.length<2)))){liftHarm();log('  the party comes to');}
 do{fight.who++;}while(fight.who<party.length&&(party[fight.who].hp<=0||cantAct(party[fight.who])));
 if(fight.who>=party.length){cRound();return;}fight.menu='main';fight.back=[];cShow();}
function cShow(tip){if(!fight)return;const m=party[fight.who];if(!m){hudState.combat=null;return;}
 const icons=CB.icons(m,fight.menu,{canGoBack:fight.menu!=='main'}),c=hudState.combat||{};
 hudState.combat={portrait:m.portrait,hp:m.hp,maxhp:m.max,icons,hot:c.hot,down:null,tip:tip!==undefined?tip:(c.hot!=null&&icons[c.hot]?icons[c.hot].tip:''),order:m.name+"'s last order was : "+CB.orderName(m.lastOrder)};}
function cHover(i){const c=hudState.combat;if(!c||!fight||fight.busy)return;c.hot=i<0?null:i;c.tip=OPT.help&&i>=0&&c.icons[i]?c.icons[i].tip:'';}
async function cPick(i){if(!fight||fight.busy||fight.panel||fight.who<0||fight.who>=party.length)return;const m=party[fight.who],ic=hudState.combat&&hudState.combat.icons[i];if(!ic||!ic.ok)return;
 hudState.combat.down=i;setTimeout(()=>{if(hudState.combat)hudState.combat.down=null;},150);
 if(ic.id==='back'){fight.menu=fight.back.pop()||'main';cShow('');return;}
 if(ic.menu){fight.back.push(fight.menu);fight.menu=ic.menu;cShow('');return;}
 /* ready and use weapons: an order like any other; the character's sheet opens when the round reaches them (as in the original) */
 if(ic.id==='spell'){const c=await spellPanel(m);if(c){m.cast=c;cGive(m,'spell');}else cShow('');return;}
 cGive(m,ic.id==='repeat'?(m.lastOrder||'none'):ic.id);}
function cGive(m,order){m.order=order;m.lastOrder=order;log('  '+m.name+': '+CB.orderName(order));cNext();}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function cSay(t){log('  '+t);if(hudState.combat){hudState.combat.order=t;hudState.combat.tip='';}else say2(t);await wait((OPT.delay|0)*20);}   /* the delay slider in fiftieths of a second, the program's timer (MAIN.EXE 0x56282: 50 a second; 0x31d65) */
async function cRound(){if(!fight)return;fight.busy=true;const F=fight,R=fight.round;if(!hudState.combat)hudState.combat={icons:[]};if(!party.some(m=>m.hp>0&&!cantAct(m)))await wait(600);if(fight!==F)return;hudState.combat.resolving=true;hudState.combat.icons=hudState.combat.icons.map(x=>x&&Object.assign({},x,{ok:false}));
 /* (game) everyone acts in order of initiative, highest first: a character Dexterity / 2 plus a roll under Dexterity, less
    the weight carried / (Strength x 10) (feinting or fleeing goes first); a creature its speed / 2 plus a roll under it */
 const rnd=n=>n>0?Math.floor(Math.random()*n):0,actors=[];
 for(const m of party)if(m.hp>0&&m.order&&m.order!=='none'){const dx=m.st[1]|0,w=[...Object.values(m.equip||{}),...(m.pack||[])].reduce((a,id)=>a+((CB.item(id)||{}).weight|0),0);
  actors.push({m,init:(m.order==='feint'||m.order==='flee')?20000:Math.max(0,CB.scale(Math.trunc(dx/2)+rnd(dx)-Math.trunc(w/Math.max(1,(m.st[0]|0)*10)),true)),tie:rnd(100)});}
 for(const f of foesNear())if(f.state==='chase'&&f.hp>0){const sp=(f.fight&&f.fight.speed)|0;actors.push({f,init:Math.max(0,CB.scale(Math.trunc(sp/2)+rnd(sp),false)),tie:rnd(100)});}
 actors.sort((a,b)=>b.init-a.init||b.tie-a.tie);
 for(const a of actors){if(fight!==F)return;
  if(a.f){if(a.f.hp<=0||a.f.state!=='chase')continue;await foeAct(a.f,R);if(fight!==F)return;if(party.every(m=>m.hp<=0)){hudState.combat=null;partyFalls();return;}continue;}
  const m=a.m;if(m.hp<=0||cantAct(m))continue;const who=m.name.split(' ')[0];
  hudState.combat.portrait=m.portrait;hudState.combat.hp=m.hp;hudState.combat.maxhp=m.max;const t=(fight.target&&fight.target.hp>0&&fight.target.state==='chase')?fight.target:target();
  const o=m.order;
  if(o==='flee'){if(Math.random()<(CB.N.flee_chance||.5)){const t2=target();if(t2){const d=Math.hypot(P.x-t2.x,P.y-t2.y)||1;for(let i=0;i<6;i++)tryMove((P.x-t2.x)/d*.25,(P.y-t2.y)/d*.25);}fleeUntil=performance.now()+3500;await cSay('The party flees!');endFight('The party flees!');return;}await cSay(who+' fails to get away.');continue;}
  if(o==='dodge')continue;   /* (game) nothing on its turn; its defence is doubled when struck */
  if(o==='stop_thrust'){m.braced=R;await cSay(m.name+' braces '+(m.gender==='f'?'her':'his')+' weapon for attack.');continue;}
  if(o==='hide'){const t0=target();m.hidden=!!t0&&TSCombat.contest(CB.skill(m,'stealth'),foeFighter(t0).v.hands[0].attack,5).r>0;await cSay(m.name+' attempts to hide in shadows '+(m.hidden?'and succeeds.':'and fails.'));continue;}
  if(o==='aim'){m.aim=(m.aim|0)+1;await cSay(who+' takes aim.');continue;}
  /* talking (game): fast talk against the foes; see combat.js for the program's quirks */
  if(o==='confuse'){if(t){const r=TSCombat.contest(CB.skill(m,'fast_talk'),Math.trunc((t.exp|0)/10),5).r;if(r<0){t.dazed=R;await cSay(m.name+' confuses '+t.name+' with unintelligible blather.');}else await cSay(m.name+' unintelligible blather has no effect on the '+t.name);}continue;}
  if(o==='parlay'||o==='bribe'){const fs=foesNear().filter(f=>f.hp>0);if(!fs.length)continue;
   if(o==='parlay'){const sum=fs.reduce((a,f)=>a+Math.trunc((f.exp|0)/2),0),r=TSCombat.contest(CB.skill(m,'fast_talk'),Math.trunc(sum/fs.length),5).r;
    if(r>=0){await cSay(m.name+' offers to parlay. You successfully persuade your foes to leave.');for(const f of fs){f.state='dead';f.hp=0;if(f.sp)f.sp.visible=false;}endFight('Your foes leave.');return;}
    await cSay(m.name+' offers to parlay. Your foes respond by laughing at you.');continue;}
   let price=fs.reduce((a,f)=>a+Math.trunc(f.hp/5),0);const c=TSCombat.contest(CB.skill(m,'fast_talk'),Math.trunc(price/fs.length),5);let pitiful=false;
   if(c.r<0){if(c.r<-20)pitiful=true;else price*=4;}else price=c.crit?Math.trunc(price/2):price*2;
   const have=party.reduce((a,p)=>a+(p.gold|0),0);
   if(have<price){await cSay(m.name+' offers a bribe. Your foes laugh at you, knowing you are far too poor to bribe them.');continue;}
   if(pitiful){await cSay(m.name+' offers a bribe. Your foes laugh at your pitiful offer.');continue;}
   const yes=await sayClassic(m.name+' offers a bribe. Your foes are willing to leave for '+price+' gold. Do you accept this offer? ~(1*:Yes) ~(2*:No)');
   if(yes===1){let n=price;for(const p of party){const k=Math.min(p.gold|0,n);p.gold=(p.gold|0)-k;n-=k;if(n<=0)break;}for(const f of fs){f.state='dead';f.hp=0;if(f.sp)f.sp.visible=false;}await cSay('Your foes leave the battle peacefully.');endFight('Your foes leave.');return;}
   continue;}
  if(o==='ready'){hudState.combat.order=who+' readies weapons.';await openSheet(party.indexOf(m));m.weapon=CB.skill(m,CB.weaponSkill(m));continue;}
  if(o==='spell'){await castSpell(m,m.cast);if(!target())break;continue;}
  if(!t)continue;
  if(o==='feint'){const ok=CB.feint(fighter(m),foeFighter(t));await cSay(m.name+' attempts a feint on the '+t.name+' '+(ok?'and succeeds.':'and fails.'));continue;}
  /* blows, as the program deals them: each hand's blows in turn; the shield hand only for a shield bash (the weapon hand
     strikes first, as a standard attack); when a foe falls, the blows left go to the next */
  const A=fighter(m);let tt=t;t.heading=Math.atan2(P.x-t.x,P.y-t.y);
  for(let hd=0;hd<2&&tt;hd++){const h=A.v.hands[hd];if(!h.type&&hd===1)continue;if(h.type==='shield'&&o!=='shield_bash')continue;
   const oo=o==='shield_bash'&&h.type!=='shield'?'standard':(o==='backstab'&&!m.hidden?'standard':o);
   const n=h.blows|0;
   for(let k=0;k<n&&tt;k++){playSound(h.type==='firearms'?1001:2);if(hd===0&&k===0)await swing(m);   /* the swing sound (0x6846e) and the weapon on screen (0x684ca) */
    const own=party.includes(tt),TF=own?fighter(tt):foeFighter(tt),r=CB.strike(A,TF,hd,oo);
    if(r.hit&&h.type&&TSTriggers.practise(m,h.type,(TF.v.defence[0]|0),Math.random))log('  '+m.name+' gets better at '+h.type);   /* learning by doing (0x688fa): a blow that lands trains its weapon skill against the foe's defence */
    if(own){if(r.hit&&r.damage>0){tt.hp=Math.max(0,tt.hp-r.damage);playSound(4);tt.splat=r.damage;tt.splatUntil=performance.now()+900;if(tt.cond&&tt.cond.sleep)delete tt.cond.sleep;}
     await cSay(r.text+(tt.hp<=0?'. '+tt.name.split(' ')[0]+' falls!':''));if(fight!==F)return;if(tt.hp<=0){tt.cond={};tt.condBy={};tt=nextFor(m);}continue;}
    if(r.hit&&r.damage>0){const d=r.damage;tt.hp-=d;tt.hurt=.25;if(tt.snd&&tt.hp>0)foeSound(tt,30000);   /* a creature hit cries out with its own sound (0x68c40); no more gunshot */if(tt.cond&&tt.cond.sleep)delete tt.cond.sleep;}
    await cSay(r.text);
    if(tt.hp<=0){tt.state='dying';tt.t=0;expTotal+=tt.exp;giveExp(Math.trunc(tt.exp/party.filter(q=>q.hp>0).length));await cSay(tt.name+' dies');tt=nextFor(m);}}}
  if(o==='backstab')m.hidden=false;if(o==='shoot'||o==='missile_vitals')m.aim=0;
  if(!target())break;}   /* all down: the list is made again below, and only if nobody has come up is it won */
 if(fight===F)await roundEnd();}
/* the two sides of a blow, for the fight rules (combat.js) */
function fighter(m){const v=CB.values(m),cd=m.cond||{};if(cd.blind)v.hands.forEach(h=>h.attack=Math.trunc(h.attack/10));if(cd.sleep||cd.paralyse)v.defence=[1,1];   /* as for creatures, below */
 return {name:m.name,m,v,order:m.order,pronoun:m.gender==='f'?'her':'his'};}
function foeFighter(f){if(!f.fv){f.fv=CB.monValues(f);TSCombat.speeds(f.fv.hands,f.cond);}const cd=f.cond||{},on=k=>!!cd[k];let v=f.fv;
 /* (game) blinded: attack a tenth; asleep or held: defence 1 */
 if(on('blind')||on('sleep')||on('paralyse')){v=JSON.parse(JSON.stringify(v));if(on('blind'))v.hands.forEach(h=>h.attack=Math.trunc(h.attack/10));if(on('sleep')||on('paralyse'))v.defence=[1,1];}
 return {name:f.name,f,v,order:'standard',pronoun:'its'};}
/* one creature's turn: it picks a standing character and deals each hand's blows (a braced character counters first) */
async function foeAct(f,R){const F=fight;if(f.dazed===R)return;const cd=f.cond||{};if(cd.sleep||cd.paralyse)return;if(cd.charm){await foeTurned(f);return;}const live=party.filter(m=>m.hp>0);if(!live.length)return;
  if(f.magic&&f.magic.cast.length&&roll(1,3)===3){await foeCast(f);return;}   /* one turn in three it casts instead, from wherever it stands (0x6727e) */
  const m=live[Math.floor(Math.random()*live.length)],who=m.name.split(' ')[0];f.attack=.6;f.heading=Math.atan2(P.x-f.x,P.y-f.y);if(f.snd)foeSound(f,20000);else playSound(2,f);
  if(m.braced===R){m.braced=null;const B=fighter(m),foe=foeFighter(f);for(let hd=0;hd<2&&f.hp>0;hd++){const h=B.v.hands[hd];if(!h.type&&hd)continue;if(h.type==='shield')continue;
    for(let k=0;k<(h.blows|0)&&f.hp>0;k++){const r=CB.strike(B,foe,hd,'stop_thrust');if(r.hit&&r.damage>0){f.hp-=r.damage;f.hurt=.25;}await cSay(r.text);if(fight!==F)return;}}
   if(f.hp<=0){f.state='dying';f.t=0;expTotal+=f.exp;giveExp(Math.trunc(f.exp/party.filter(q=>q.hp>0).length));await cSay(f.name+' dies');return;}}
  const A=foeFighter(f),D=fighter(m);
  for(let hd=0;hd<2&&m.hp>0;hd++)for(let k=0;k<(A.v.hands[hd].blows|0)&&m.hp>0;k++){const r=CB.strike(A,D,hd,'standard');
   if(!r.hit){const dt=D.v.defType&&D.v.defType[0];if(dt&&TSTriggers.practise(m,dt,(A.v.hands[hd].attack|0),Math.random))log('  '+m.name+' gets better at '+dt);}   /* a blow turned aside trains the defence used against the foe's attack (0x6893c) */
   if(r.hit&&r.damage>0){const n=r.damage;m.hp=Math.max(0,m.hp-n);playSound(4);   /* a hit on a party member (MAIN.EXE 0x68a3d, 0x68ca6) */if(m.hp<=0){m.cond={};m.condBy={};}   /* death takes every spell away (0x68c00) */
   if(n){m.splat=n;m.splatUntil=performance.now()+900;}}
   await cSay(r.text+(m.hp<=0?'. '+who+' falls!':''));if(fight!==F)return;if(r.hit&&r.damage>0&&m.hp>0){if(m.cond&&m.cond.sleep)delete m.cond.sleep;if(f.magic&&f.magic.touch.length)await foeTouch(f,m);}}}
/* ---------- creatures' magic (MAIN.EXE 0x6724e, 1 Jan) ----------
   The program sends a creature's spell through the same code as the party's own, aimed the other way. Its power is its skill plus one,
   scaled by the difficulty setting, its strength 25 for each of that; the spell is any one of its own; whatever it is, spell 15's picture
   and sound are shown, the picture backwards so that it comes at the party (0x4e7dc). A character resists with Willpower x level
   against the strength (0x5ea5e), and wounds are less armour, as a trap's are. */
const cantAct=m=>!!(m.cond&&(m.cond.sleep||m.cond.paralyse));   /* asleep or paralysed: no turn (0x6032a, bits 2 and 3) */
/* how long a spell on someone lasts (0x4f11c, 0x4fab5, 1 Jan). The program keeps two clocks in fiftieths of a second, both kept in its
   saves: W runs while the party walks about, T in fights as well. By adding its clocks in twice over it sets the end at 2 x W + T, and
   looks every five seconds of walking whether W has passed it (0x314e5, 0x4ff4f). So a spell cast early wears off soon and one cast
   late lasts for hours; the end of a fight, a new map or a rest changes nothing. Dispel, death, or for sleep a wound, end it sooner */
const CLOCK={w:0,t:0,look:0};
function putOn(m,k,v){(m.cond=m.cond||{})[k]=v;(m.condTill=m.condTill||{})[k]=2*CLOCK.w+CLOCK.t;}
function runClock(dt,walking,fighting){const n=dt*50;if(walking){CLOCK.w+=n;CLOCK.t+=n;CLOCK.look+=n;}else if(fighting)CLOCK.t+=n;
 if(CLOCK.look<250)return;CLOCK.look=0;let any=false;for(const m of party)for(const k of Object.keys(m.cond||{})){const till=(m.condTill=m.condTill||{});if(till[k]==null)till[k]=2*CLOCK.w+CLOCK.t;else if(till[k]<CLOCK.w){delete m.cond[k];delete till[k];if(m.condBy)delete m.condBy[k];any=true;}}
 if(any)drawParty();}
/* the next one a fighter turns to: a charmed one picks among its own side (0x69621). A charmed character still takes orders and goes for the
   foe it was sent at, but once that falls it turns on the party; a charmed creature strikes the other creatures */
const nextFor=m=>{if(!(m.cond&&m.cond.charm))return target();const l=party.filter(q=>q!==m&&q.hp>0);return l.length?l[Math.floor(Math.random()*l.length)]:null;};
async function foeTurned(f){const F=fight,mates=()=>foesNear().filter(g=>g!==f&&g.hp>0&&g.state==='chase'),pick=()=>{const l=mates();return l[Math.floor(Math.random()*l.length)]||null;};let g=pick();if(!g)return;
 f.attack=.6;f.heading=Math.atan2(g.x-f.x,g.y-f.y);if(f.snd)foeSound(f,20000);const A=foeFighter(f);
 for(let hd=0;hd<2&&g;hd++)for(let k=0;k<(A.v.hands[hd].blows|0)&&g;k++){const r=CB.strike(A,foeFighter(g),hd,'standard');if(r.hit&&r.damage>0){g.hp-=r.damage;g.hurt=.25;if(g.snd&&g.hp>0)foeSound(g,30000);if(g.cond&&g.cond.sleep)delete g.cond.sleep;}
  await cSay(r.text);if(fight!==F)return;if(g.hp<=0){g.state='dying';g.t=0;expTotal+=g.exp;giveExp(Math.trunc(g.exp/Math.max(1,party.filter(q=>q.hp>0).length)));await cSay(g.name+' dies');if(fight!==F)return;g=pick();}}}
async function foeCast(f){const F=fight,R=RULES,ix=f.magic.cast[Math.floor(Math.random()*f.magic.cast.length)],pw=Math.max(1,CB.scale((f.magic.skill|0)+1,false));
 f.attack=.6;f.heading=Math.atan2(P.x-f.x,P.y-f.y);if(f.snd)foeSound(f,20000);
 const show=(R.combat.spell_pictures||{})[((R.spells||[])[15]||{}).id];playSound(2015);if(show&&OPT.anim)await playOverlay(show,R.combat.picture_rate,null,true,R.spells[15].id);if(fight!==F)return;
 const live=party.filter(m=>m.hp>0);if(!live.length||!R.spells[ix])return;await cSay(f.name+' cast '+R.spells[ix].name);if(fight!==F)return;
 await spellOnParty(R.spells[ix],pw+1,pw*25,live[Math.floor(Math.random()*live.length)]);}
/* a blow that wounds passes on what it carries (0x503bf): its strength is experience / 100 + 1; a disease one time in ten, against Willpower x level too (ours) */
async function foeTouch(f,m){const F=fight;for(const k of f.magic.touch){if(m.hp<=0||fight!==F)return;const v=Math.trunc((f.exp|0)/100)+1;
  if(k==='disease'){if(roll(1,10)===1&&!(m.status||[]).includes('diseased')&&!resistsMagic(m,v)){m.status=[...(m.status||[]),'diseased'];await cSay(m.name+' is diseased.');}continue;}
  const sp=(RULES.spells||[])[k];if(sp)await spellOnParty(sp,Math.max(1,Math.trunc((Math.trunc((f.exp|0)/5)-sp.cost)/Math.max(1,sp.cost_more|0))+1),v,m,true);}}
function resistsMagic(m,value){return TSCombat.contest((m.st[3]|0)*(m.level||1),value,1).r>0;}
async function spellOnParty(sp,L,value,who,one){const F=fight,kind=sp.kind,on=one||sp.target==='one_foe'?[who]:party.filter(m=>m.hp>0);
 const fallen=async m=>{m.hp=0;m.cond={};m.condBy={};await cSay(m.name.split(' ')[0]+' falls!');};
 let mult=value<=(sp.min_skill|0)?1:Math.trunc((value-(sp.min_skill|0))/Math.max(1,sp.bonus_every||50))+1;mult=Math.min(10,mult+Math.trunc(L/5));
 for(const m of on){if(fight!==F)return;if(m.hp<=0)continue;
  if(kind==='damage'){const dice=sp.dice||[],bonus=sp.bonus||[];let tot=0;
   for(let j=0;j<9;j++){let n=0;for(let i=0;i<(dice[j]|0);i++)n+=roll(1,6);n*=L;if(n>0){n=Math.max(1,n+(bonus[j]|0));const a=CB.partArmour(m,0,j)|0;if(a)n-=roll(1,a);}if(n>0)tot+=n;}
   m.hp=Math.max(0,m.hp-tot);if(tot){playSound(4);m.splat=tot;m.splatUntil=performance.now()+900;if(m.cond&&m.cond.sleep)delete m.cond.sleep;}await cSay(m.name+' takes '+tot+' damage!');if(m.hp<=0)await fallen(m);continue;}
  if(kind==='dispel'){for(const k of Object.keys(m.cond||{}))if(TSCombat.contest(value,(m.condBy&&m.condBy[k])|0,1).r>0){delete m.cond[k];if(m.condBy)delete m.condBy[k];}continue;}
  const word={destroy:' is destroyed',sleep:' fails to resist and is put to sleep.',paralyse:' fails to resist and is paralyzed.',blind:' fails to resist and is blinded.',charm:' fails to resist and is charmed.',speed:' fails to resist and is slowed.'}[kind];if(!word)continue;
  if(kind==='speed'&&m.cond&&m.cond.hasted){delete m.cond.hasted;continue;}   /* slowness only takes haste away, with no contest (0x4ec06) */
  if(resistsMagic(m,value)){await cSay(m.name+(kind==='destroy'?' is unaffected':' resists and is unaffected.'));continue;}
  await cSay(m.name+word);if(kind==='destroy'){await fallen(m);continue;}
  putOn(m,kind==='speed'?'slowed':kind,kind==='speed'?mult:true);(m.condBy=m.condBy||{})[kind==='speed'?'slowed':kind]=value;}
 drawParty();}
/* takes off what holds the party back: for God mode, and (ours) when nobody on either side can move */
function liftHarm(){for(const m of party)if(m.cond)for(const k of ['sleep','paralyse','blind','charm','slowed'])delete m.cond[k];}
async function roundEnd(){if(!fight)return;if(party.every(m=>m.hp<=0)){hudState.combat=null;partyFalls();return;}
 fight.round++;regroup();fight.who=-1;fight.busy=false;if(hudState.combat)hudState.combat.resolving=false;for(const m of party)m.order=null;await lookAtFoes();if(fight)cNext();}
/* (ours, asked for 2 Jan) between rounds: when a creature has fallen, or none of those fighting is in front, the party turns to the nearest one left */
function lookAtFoes(){const l=foesNear(),fell=(fight.seen|0)>l.length;fight.seen=l.length;if(!l.length)return Promise.resolve();
 const ahead=l.some(f=>{const d=Math.atan2(-(f.x-P.x),-(f.y-P.y))-P.yaw;return Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))<.6;});return fell||!ahead?faceFoe(l):Promise.resolve();}
/* ---------- spells ----------
   The Cast Spell panel: pick a spell, raise or lower its power (each step costs the spell's "cost_more" in mana), Cast
   or Exit. Resolves to {id, power} or null. The cost is paid when the spell goes off. */
function spellPanel(m){return new Promise(res=>{const R=RULES,B=R.combat.spell_panel,byId=new Map((R.spells||[]).map(x=>[x.id,x]));
 const known=(m.spells||[]).map(id=>byId.get(id)).filter(Boolean).sort((a,b)=>a.name.localeCompare(b.name));
 const p={names:known.map(x=>x.name),sel:0,top:0,mana:m.mp,cost:0,power:1,steps:B.power_steps||10,hot:null};
 const cost=()=>{const sp=known[p.sel];p.cost=sp?sp.cost+(sp.cost_more|0)*(p.power-1):0;};cost();
 hudState.spell=p;fight&&(fight.panel=true);
 let done=v=>{hudState.spell=null;hudState.onSpell=null;hudState.onSpellMove=null;if(fight)fight.panel=false;res(v);};
 hudState.onSpellMove=(x,y)=>{const h=HUD.spellHit(x,y,B,p);p.hot=h==='cast'||h==='exit'?h:null;};
 const rows=B.list_rows||9,keep=()=>{if(p.sel<p.top)p.top=p.sel;if(p.sel>=p.top+rows)p.top=p.sel-rows+1;};
 const kh=e=>{if(!hudState.spell)return;if(e.key==='Escape'){e.preventDefault();e.stopPropagation();removeEventListener('keydown',kh,true);done(null);return;}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();e.stopPropagation();p.sel=Math.max(0,Math.min(p.names.length-1,p.sel+(e.key==='ArrowDown'?1:-1)));p.power=1;cost();keep();}};addEventListener('keydown',kh,true);
 const wh=e=>{if(!hudState.spell)return;e.preventDefault();p.top=Math.max(0,Math.min(Math.max(0,p.names.length-rows),p.top+(e.deltaY>0?1:-1)));};$('hud').addEventListener('wheel',wh,{passive:false});
 const done0=done;done=v=>{removeEventListener('keydown',kh,true);$('hud').removeEventListener('wheel',wh);done0(v);};
 hudState.onSpell=(x,y)=>{const h=HUD.spellHit(x,y,B,p);if(h==='exit'){done(null);return;}
  if(h==='cast'){const sp=known[p.sel];if(!sp)return;if(p.cost>m.mp){toast('Not enough mana.');return;}done({id:sp.id,power:p.power,cost:p.cost});return;}
  if(h==='raise'){if(p.power<p.steps){p.power++;cost();if(p.cost>m.mp){p.power--;cost();}}return;}if(h==='lower'){if(p.power>1){p.power--;cost();}return;}
  if(typeof h==='number'){p.sel=h;p.power=1;cost();return;}
  if(x>=68&&x<86&&y>=36&&y<130){/* the arrowheads on the list's left: view more spells */p.top=Math.max(0,Math.min(Math.max(0,p.names.length-rows),p.top+(y<83?-1:1)));}};});}
/* a full-screen picture sequence over the view (spell effects): each frame drawn over the frame and window in turn */
/* a spell's picture over the view; at = [x, y] to draw it elsewhere (the small twinkle over a portrait) */
/* a party member's weapon swing (MAIN.EXE 0x6c579, called as the blow starts at 0x684ca; only with Weapons Anim on): frames of
   SHAPE/ANIM over the view. The program keeps a weapon class for each item, its skill byte (GITM +0x69) put through the table at
   0x10010 (axes and maces 2, pole arms 6, all else another class). Class 2 with cutting dice (GITM +0x41) swings frames 10-17
   (the axe), otherwise 18-25 (the mace); class 6 with cutting or impaling dice (+0x41, +0x3f) 26-33, otherwise 34-41 (the staff);
   these wait four timer ticks a frame. Everything else, an empty hand too, swings frames 0-9 (the sword) at one tick a frame.
   (ours) a tick is taken as 1/70 s, with at least 40 ms a frame */
async function swing(m){if(!OPT.anim)return;const fr=hudArt&&hudArt.shp('ANIM');if(!fr||fr.length<42)return;const w=CB.hand(m,'right'),D=w&&w.damage||{};
 const set=!w?null:w.skill==='axe_mace'?(D.cutting?[10,18,4]:[18,26,4]):w.skill==='pole_arm'?(D.cutting||D.impaling?[26,34,4]:[34,42,4]):null;
 const [a,b,t]=set||[0,10,1];hudState.overlayClip=VIEW0;for(let i=a;i<b;i++){hudState.overlay=fr[i];hudState.overlayAt=null;await wait(Math.max(40,t*1000/70));}hudState.overlay=null;hudState.overlayClip=null;}
/* (ours) with the painted bar or the phone layout the spells are painted too (spellfx.js): over the whole view, or round the face of the one a small one is for */
const fxBox=()=>WIDE&&WIDE.phone?TSPhone.view:[0,0,innerWidth,innerHeight];
function fxSpot(at){const i=Math.round((at[0]-48)/35);if(WIDE.phone)return TSPhone.face(i);const o=hudGeo();return [o.left+(69+35*i)*o.k,o.top+184*o.ky,27*o.k];}
async function playOverlay(name,rate,at,back,spell){let fr=hudArt&&hudArt.shp(name);if(!fr||!fr.length)return;
 if((PAINT||WIDE&&WIDE.phone)&&window.TSSpells){const m=gen;if(await TSSpells.play(name,{spell,seconds:fr.length/(rate||15),back,box:fxBox,spot:at?()=>fxSpot(at):null,stop:()=>gen!==m||!HUD}))return;}
if(back)fr=[...fr].reverse();for(const f of fr){hudState.overlay=f;hudState.overlayAt=at||null;await wait(1000/(rate||15));}hudState.overlay=null;hudState.overlayAt=null;}
/* casting, as the program does it (spells.yaml; read from MAIN.EXE's code): the power level L is the steps bought on the
   panel (from 1); the caster's strength is Cast spells / 10 x (L + 1); a creature resists a spell with its experience / 5
   (a character with Will x level) in a contest against that strength. Damage always lands: each kind's dice x L plus its
   bonus, less armour. Healing: (d + (L + 1) x d) d6. How long sleep, nets, blindness and charms last, and what Strength,
   Armor, Barrier and Haste add, follow the program's numbers where read, else ours (marked) */
async function castSpell(m,c){const who=m.name,R=RULES,sp=(R.spells||[]).find(x=>x.id===c.id),fx=(R.combat.magic||{})[c.id]||{};if(!sp)return;
 if(m.mp<c.cost){await cSay(m.name+' has insufficient mana to cast spells');return;}m.mp-=c.cost;
 /* the spell's picture (MAIN.EXE: the record's byte 0x37 picks a name from the table at 0xa6e32; picture 12, the small
    twinkle, is drawn over the portrait of the one it is cast on, 8 up and 8 left, 0x4cb27) */
 {const pic=(R.combat.spell_pictures||{})[c.id];const tg=pic==='SMLTWINK'&&sp.target==='one_ally'&&c.on?party.indexOf(c.on):-1;
  {const si=(R.spells||[]).indexOf(sp);if(si>=0)playSound(2000+si);}   /* the spell's own sound, SOUND/2000+n by its place in the program's spell table (MAIN.EXE 0x4caba) */
  if(pic&&OPT.anim)await playOverlay(pic,R.combat.picture_rate,pic==='SMLTWINK'?[48+35*Math.max(0,tg<0?party.indexOf(m):tg),163]:null,false,c.id);}
 const L=Math.max(1,c.power|0),dice=sp.dice||Array(9).fill(0),bonus=sp.bonus||Array(9).fill(0),d6=n=>{let t=0;for(let i=0;i<n;i++)t+=roll(1,6);return t;};
 const value=c.value!=null?c.value:Math.trunc(CB.skill(m,'cast_spells')/10)*(L+1);
 let mult=value<=(sp.min_skill|0)?1:Math.trunc((value-(sp.min_skill|0))/Math.max(1,sp.bonus_every||50))+1;mult+=Math.trunc(L/(c.id==='haste'?10:5));mult=Math.min(10,mult);
 const resists=f=>{const F=f.fight||{};if(F.flags&2)return true;let r=Math.trunc((f.exp|0)/5);if(F.flags&1)r*=5;return TSCombat.contest(r,value,1).r>0;};
 const foesHere=foesNear().filter(f=>f.state==='chase'&&f.hp>0);
 const t0=(fight&&fight.target&&fight.target.hp>0&&fight.target.state==='chase')?fight.target:target();
 const foeList=sp.target==='one_foe'?(t0?[t0]:[]):foesHere;   /* close_foes and all_foes: every foe in the fight */
 const allyList=c.on&&sp.target!=='party'?[c.on]:sp.target==='party'?party.filter(p=>p.hp>0||c.id==='raise_dead'):[(c.id==='raise_dead'?party.find(p=>p.hp<=0):party.filter(p=>p.hp>0).sort((a,b)=>a.hp/a.max-b.hp/b.max)[0])||m];
 await cSay(c.item?m.name+' uses the '+c.item:m.name+' cast '+sp.name);
 const killed=async f=>{f.state='dying';f.t=0;expTotal+=f.exp;giveExp(Math.trunc(f.exp/party.filter(q=>q.hp>0).length));await cSay(f.name+' dies');};
 if(sp.kind==='heal'){for(const t of allyList){if(!t)continue;
   if(c.id==='raise_dead'){if(t.hp<=0){t.hp=1;t.status=[];await cSay(t.name+' rises.');}continue;}
   if(dice[8]&&(t.status||[]).includes('poisoned')){t.status=t.status.filter(x=>x!=='poisoned');await cSay(t.name+' is no longer poisoned!');}
   if(c.id==='cure_disease'&&(t.status||[]).includes('diseased')){t.status=t.status.filter(x=>x!=='diseased');await cSay(t.name+' is no longer diseased!');}
   if(c.id==='aid')t.status=[];
   const n=d6(dice[0]+(L+1)*dice[0]);if(n>0){const k=Math.min(t.max-t.hp,n);t.hp+=k;await cSay(t.name+' is healed for '+k+' damage!');}}return;}
 if(sp.kind==='damage'){if(!foeList.length){await cSay(who+' casts '+sp.name+' at nothing.');return;}
  for(const f of foeList){const A=foeFighter(f).v.armour||[];let tot=0;
   for(let j=0;j<9;j++){if((A[j]|0)>=100)continue;let n=d6(dice[j])*L;if(n>0){n+=bonus[j];if(n<1)n=1;}if(n>0&&A[j])n-=roll(1,A[j]);if(n>0)tot+=n;}
   const F=f.fight||{};if(F.flags&2)tot=0;else if(F.flags&1)tot=Math.trunc(tot/2);
   f.hp-=tot;f.hurt=.25;await cSay(f.name+' takes '+tot+' damage!');if(f.hp<=0)await killed(f);}return;}
 if(sp.kind==='destroy'||sp.kind==='banish'){for(const f of foeList){if(resists(f)){await cSay(f.name+' is unaffected.');continue;}await cSay(f.name+(sp.kind==='banish'?' is banished.':' is destroyed'));f.hp=0;await killed(f);}return;}
 /* conditions on foes (MAIN.EXE 0x4fffa, read 29 Dec): none of them runs out, because the end time the program sets is always
    later than its clock (0x4f11c adds the clock, 0x4fab5 adds it again); sleep ends when struck, the rest last while the foe
    does. Haste and Slow undo each other: Slow on one who is hasted only takes the haste away (0x4ebd0). */
 if(['sleep','paralyse','blind','charm'].includes(sp.kind)||c.id==='slow'){const word={sleep:'and is put to sleep.',paralyse:'is paralyzed.',blind:'is blinded.',charm:'is charmed.'}[sp.kind]||'is slowed.';
  for(const f of foeList){if(c.id==='slow'&&f.cond&&f.cond.hasted){delete f.cond.hasted;f.fv=null;continue;}if(resists(f)){await cSay(f.name+' resists and is unaffected.');continue;}
   f.cond=f.cond||{};if(c.id==='slow'){if(f.cond.hasted)delete f.cond.hasted;else f.cond.slowed=mult;f.fv=null;}else f.cond[sp.kind]=true;
   await cSay(f.name+' fails to resist and '+word);}return;}
 /* Strength, Armor, Magical Barrier and Haste go on the one chosen (0x4eb3b): the amount is kept on them, a second casting
    takes the place of the first, and it stays until dispelled or death, in a fight or out of one (combat.js speeds) */
 if(sp.kind==='enhance'||sp.kind==='speed'){const t=allyList[0];if(!t)return;t.cond=t.cond||{};const K={strength:'strengthened',armor:'armored',magical_barrier:'barrier',haste:'hasted'}[c.id];
  if(c.id==='haste'){if(t.cond.slowed)delete t.cond.slowed;else putOn(t,'hasted',mult);}else if(K)putOn(t,K,mult);
  (t.condBy=t.condBy||{})[K]=value;return;}
 /* Dispel (0x4ec71): each spell on the one chosen is a contest of the dispeller's value against the value it was cast with */
 if(sp.kind==='dispel'){const t=allyList[0];if(!t||!t.cond)return;for(const k of Object.keys(t.cond)){if(TSCombat.contest(value,(t.condBy&&t.condBy[k])|0,1).r>0){delete t.cond[k];if(t.condBy)delete t.condBy[k];}}return;}
 await cSay(who+' casts '+sp.name+'.');}
/* ---------- CD music (music.yaml: three tracks per map; the GOG version has them as MUSIC/TrackNN.ogg) ---------- */
const MUS={el:null,track:0,want:0,map:0,fightOn:false,turn:0};
function musicRow(){const R=RULES&&RULES.music;return R&&R.find(r=>r.map===T.MAPS[mapNo-1]);}
function playTrack(n){if(MUS.track===n&&MUS.el&&!MUS.el.paused)return;const f=tracks.get(n);if(MUS.el){MUS.el.stop(2.5);MUS.el=null;}MUS.track=n;if(!f||!sndOn||!OPT.music)return;
 /* the CD track, decoded and played by the shared mixer. (ours) one tune dies away as the next comes in, without its nearly silent start, and the quiet ones are made as loud as the rest:
    the fight tune of the first maps (track 16) is not to be heard for its first twelve seconds, so the music seemed to stop with every fight */
 const a=MIX.file(f,{vol:vol01(),even:true,fade:.8,onend:()=>{if(MUS.el!==a)return;MUS.turn^=1;MUS.track=0;musicNow();}});a.pause=()=>a.stop();MUS.el=a;}
function musicNow(){const r=musicRow();if(!r)return;playTrack(fight?r.fight:(MUS.turn?r.explore_next:r.explore));}
/* ---------- experience and levels (levels.yaml) ---------- */
function expFor(n){const L=RULES&&RULES.levels;if(!L)return Infinity;const t=L.experience;return n<t.length?t[n]:t[t.length-1]+(n-t.length+1)*(L.after_table||160000);}
function giveExp(n,list){const who=list||party.filter(q=>q.hp>0);for(const p of who)p.exp=(p.exp|0)+n;}
/* rising a level, as the program does it (levels.yaml): experience above the table's number for the present level. The
   original looks for this only at the end of a won fight (MAIN.EXE 0x6d547, its one caller): then the level sound (1139)
   and the character screen's level steps, one member after another (gen.js levelUp). Health and mana rise by the rolls of
   levels.yaml; the skill points are the best of three rolls of 1 to Dex (combat skills) and of 1 to Int (the others), at
   least Dex/4 for both, as the program has it. A member short of two levels goes through the steps twice (ours: unchecked). */
/* testing (God mode): raise everyone to a level by the game's own rises (riseLevel: health, mana), with the skill points put
   into the skill of the weapon in hand (or Sword) and, for casters, Cast spells; no screens */
function godLevels(to){if(!RULES||!RULES.levels)return;for(const p of party){let n=0;while((p.level||1)<to&&n++<40){p.exp=Math.max(p.exp|0,expFor(p.level||1)+1);const up=riseLevel(p);p.skills=p.skills||{};
  const w=CB.hand(p,'right'),k=w&&w.kind==='weapon'&&w.skill||'sword';p.skills[k]=(p.skills[k]|0)+up.combat;if(up.cast>0)p.skills.cast_spells=(p.skills.cast_spells|0)+up.other;else p.skills.lock_picking=(p.skills.lock_picking|0)+up.other;}}
 /* and every statistic and skill near the top, so fights end in a blow or two (ours, testing only; turning God mode off keeps them) */
 const SK=(RULES.characters&&RULES.characters.skills||[]).map(k=>k.id);for(const p of party){p.st=p.st.map(v=>Math.max(v|0,40));p.skills=p.skills||{};for(const k of SK)p.skills[k]=Math.max(p.skills[k]|0,100);p.max=Math.max(p.max|0,300);p.hp=p.max;p.mmax=Math.max(p.mmax|0,200);p.mp=p.mmax;}
 toast('God mode: the party is level '+to+' or more, with top statistics and skills.');}
function needsLevel(p){return (p.exp|0)>expFor(p.level||1);}
function riseLevel(p){const L=RULES.levels,S={str:0,dex:1,int:2,will:3,hlt:4};p.level=(p.level||1)+1;
 const gain=([st,fl])=>{const v=p.st[S[st]]|0;return Math.max(roll(1,Math.max(1,v)),Math.trunc(v/(fl||4)));};
 const hp=gain(L.health);p.max+=hp;p.hp+=hp;const mp=gain(L.mana);p.mmax=(p.mmax|0)+mp;p.mp=(p.mp|0)+mp;
 const [cs,os,n,fl]=Array.isArray(L.skill_points)?L.skill_points:['dex','int',3,4],best=v=>{let b=0;for(let i=0;i<n;i++)b=Math.max(b,roll(1,Math.max(1,v)));return Math.max(b,Math.trunc(p.st[1]/(fl||4)));};
 log('  '+p.name+' reaches level '+p.level+' (+'+hp+' health, +'+mp+' mana)');
 return {level:p.level,combat:best(p.st[S[cs]]|0),other:best(p.st[S[os]]|0),cast:CB?CB.skill(p,'cast_spells'):(p.skills&&p.skills.cast_spells|0)};}
async function levelUps(){if(!RULES||!RULES.levels||!party.some(needsLevel)||!hudArt)return;playSound(1139);
 const R=await rules();busy=true;document.exitPointerLock&&document.exitPointerLock();const F=new TSFront.Front(hudArt,frontIO()),G=new TSGen.Gen(F,R);$('front').hidden=false;FRQ.q.length=0;
 try{for(let i=0;i<party.length;i++)while(needsLevel(party[i])){const up=riseLevel(party[i]),sh=party.map(sheetOf);await G.levelUp(sh,i,up);}}catch(e){console.error(e);}
 for(const p of party)p.weapon=CB?CB.skill(p,CB.weaponSkill(p)):p.weapon;$('front').hidden=true;busy=false;drawParty&&drawParty();}
function cWon(){if(!fight)return;const msg='The way is clear.';fight=null;if(GOD)liftHarm();setTimeout(musicNow,0);hudState.combat=null;say2(msg);toast(msg);levelUps();}

let fallen=false;
/* the whole party dead, as in the original: the nocturnal army (DEAD 0), then the words of the end (DEAD 1), then back to
   the start, where a saved game can be loaded */
async function partyDies(){fallen=true;fight=null;hudState.combat=null;busy=true;if(MUS.el){MUS.el.pause();MUS.el=null;MUS.track=0;}stopAllSound();
 if(hudState.screen)closeScreen();const D=hudArt.shp('DEAD');for(const k of [0,1]){hudState.screen={draw:S=>{if(D[k])S.draw(D[k],0,0);for(let i=0;i<64000;i++)if(!S.px[i])S.px[i]=36;},move(){},down(){this.go&&this.go();},key(){this.go&&this.go();}};
  await new Promise(r=>{let over=false;const kh=e=>{e.preventDefault();e.stopPropagation();end();};const end=()=>{if(over)return;over=true;removeEventListener('keydown',kh,true);r();};hudState.screen.go=end;addEventListener('keydown',kh,true);setTimeout(end,20000);});}
 /* back to the main menu: the party as the game starts it, everything else as a new game */
 hudState.screen=null;busy=true;fallen=false;hudOff();for(const k in mapMem)delete mapMem[k];if(M)M.L0=null;held=null;for(const k in vars)delete vars[k];drops.length=0;picked.clear();gone.clear();for(const k in seen)delete seen[k];journal.length=0;expTotal=0;frontMain(true);}
function partyFalls(){if(GOD){for(const m of party){m.hp=m.max;m.cond={};}fight=null;$('cbt').style.display='none';if(hudState.combat)hudState.combat=null;drawParty();return;}   /* testing: God mode */
 if(HUD&&!LAB){partyDies();return;}if(fallen)return;fallen=true;fight=null;$('cbt').style.display='none';say2('The party has fallen. They wake where they came in, restored.');
 setTimeout(()=>{for(const m of party)m.hp=m.max;drawParty();const s=ENTRY[mapNo]||[32,32,0];loadMap(mapNo,s[0]+.5,s[1]+.5,angOf(s[2]),true);fallen=false;fleeUntil=performance.now()+3000;},1800);}
function say2(t){if(HUD&&!LAB){log('  '+t);hudState.note={t,until:performance.now()+2600};return;}log('  '+t);const e=$('cbtlog');e.textContent=t;e.style.display='block';clearTimeout(say2.t);say2.t=setTimeout(()=>e.style.display='none',2600);}
/* trap missiles (event 71): a picture that flies straight on until a wall or the party stops it */
const traps=[];
function launchTrap(o){const tx=spriteTex(o.name);if(!tx||!world)return;const sp=V.sprite(tx,{material:new THREE.SpriteMaterial({map:tx,alphaTest:.5,fog:true})});
 const w=tx.userData.w/128,h=tx.userData.h/128;sp.scale.set(w,h,1);world.add(sp);traps.push(Object.assign(o,{sp,age:0,g:gen}));}   /* (ours) no sound until the original's is found */
function stepTraps(dt){for(let i=traps.length-1;i>=0;i--){const t=traps[i];if(t.g!==gen){traps.splice(i,1);continue;}const sp=6*dt,dx=-Math.sin(t.yaw)*sp,dy=-Math.cos(t.yaw)*sp;
  const nx=t.x+dx,ny=t.y+dy,hitWall=wallBetween(t.x,t.y,nx,ny,t.z)||nx<0||ny<0||nx>=W||ny>=W;t.x=nx;t.y=ny;t.age+=dt;t.sp.position.set(t.x,Y(t.z),t.y);
  const atParty=Math.hypot(t.x-P.x,t.y-P.y)<.5&&Math.abs(t.z-(P.z+EYE/2))<70;
  if(atParty){const live=party.filter(m=>m.hp>0);if(live.length){const m=live[Math.floor(Math.random()*live.length)];let d=t.bonus;for(let k=0;k<t.dice;k++)d+=1+Math.floor(Math.random()*6);
    const arm=CB?CB.partArmour(m,Math.floor(Math.random()*4),t.kind)|0:0;d=Math.max(0,d-arm);m.hp=Math.max(0,m.hp-d);if(m.hp<=0){m.cond={};m.condBy={};}m.splat=d;m.splatUntil=performance.now()+900;drawParty();
    say2(m.name.split(' ')[0]+' is hit for '+d+'.');if(party.every(q=>q.hp<=0))partyFalls();}}
  if(atParty||hitWall||t.age>12){world.remove(t.sp);t.sp.material.dispose();traps.splice(i,1);}}}
function hurtParty(n,why){for(const m of party)if(m.hp>0){m.hp=Math.max(0,m.hp-roll(1,n));if(m.hp<=0){m.cond={};m.condBy={};}}drawParty();say2(why);if(party.every(m=>m.hp<=0))partyFalls();}
/* ---------- doors: panels on a square's north or west edge that slide up into the ceiling ----------
   The game's rules (from its door loop): shut, opening, open, closing; a locked door stays shut; a door the party opens shuts
   itself again after 200 ticks. (ours) Which edge a door stands on is in its flags in a way not read yet, so it is worked out from the map:
   the edge with floor on both sides and walls lined up beside it. (ours) Doors opened by scripts stay open (the game's "stay open" flag
   is not read yet either). */
let doorObjs=[],doorGroup=null;
/* the map's things, read once per map (so the scripts kept with them stay the same objects as those in the trigger list) */
function mapThings(){if(!M._things)M._things=T.readThings(M.chunks,glb);return M._things;}
/* (31 Dec) the stand-in for doors without pictures is gone: those were script names inside door records, misread; every door
   has its picture (readDoors in thunder.js). plainDoor stays empty. */
const plainDoor=new Map(),plainEdge=(i,e)=>{const d=plainDoor.get(dkey(i%W,Math.floor(i/W)));return !!d&&d.edge===e;};   /* the automap still shows a door wall that became a door */
function plainDoors(){plainDoor.clear();}
const dkey=(x,y)=>y*256+x;
function buildDoors(){if(doorGroup){scene.remove(doorGroup);doorGroup.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});}
 doorGroup=new THREE.Group();scene.add(doorGroup);doorObjs=[];const L=M.L,F=(x,y)=>x>=0&&y>=0&&x<W&&y<W&&L.fZ[id(x,y)]>0,H=(p,x,y)=>x>=0&&y>=0&&x<W&&y<W&&edgeH(p,id(x,y))>0;
 const things=mapThings();
 for(const t of things){if(!t.door)continue;const X=Math.floor(t.x),Yq=Math.floor(t.y),tex=wallTex(t.front);if(!tex||X<0||Yq<0||X>=W||Yq>=W)continue;
  /* where it stands (MAIN.EXE 0x10a35): flags bit 0x10 puts it across the square at y + off/64 (a north-edge door), otherwise
     at x + off/64 (a west-edge door); for blocking it counts as the nearer square edge */
  const edge=t.alongY?'n':'w',o=(t.off|0)/64,h=tex.userData.h,g=new THREE.Group(),back=t.back>0&&wallTex(t.back)||tex,cl=thingLight(X+.5,Yq+.5);
  const ex=Math.min(W-1,edge==='w'?X+(o>=.5?1:0):X),ey=Math.min(W-1,edge==='n'?Yq+(o>=.5?1:0):Yq);
  const a=edge==='n'?[X,Yq+o]:[X+o,Yq+1],b=edge==='n'?[X+1,Yq+o]:[X+o,Yq],z0=Y(t.z),z1=Y(t.z+h);
  /* a door slides up into the ceiling: nothing above the lower of the two ceilings beside it shows */
  const mid=o>.05&&o<.95,cz=(mid?[id(X,Yq)]:[id(ex,ey),edge==='n'?id(ex,Math.max(0,ey-1)):id(Math.max(0,ex-1),ey)]).map(i=>L.cZ[i]).filter(v=>v&&v<4000);
  {const wi=id(ex,ey),wz=L[edge+'Z'][wi];if(edgeH(edge,wi)>0&&wz>=t.z+h/2)cz.push(wz);}   /* or the wall above the doorway, in the same place as the door */
  const slide=!!(t.flags&0x80),V3=THREE.Vector3,clip=[];if(cz.length)clip.push(new THREE.Plane(new V3(0,-1,0),Y(Math.min(...cz))));
  if(slide){if(edge==='w')clip.push(new THREE.Plane(new V3(0,0,1),-Yq),new THREE.Plane(new V3(0,0,-1),Yq+1));else clip.push(new THREE.Plane(new V3(1,0,0),-X),new THREE.Plane(new V3(-1,0,0),X+1));}   /* the part slid into the wall is not drawn */
  else if(t.neg)clip.push(new THREE.Plane(new V3(0,1,0),-Y(t.z)));   /* a sinking door goes below the floor */
  for(const [tx,flip] of [[tex,false],[back,true]]){let pts=[[a[0],z0,a[1]],[b[0],z0,b[1]],[b[0],z1,b[1]],[a[0],z1,a[1]]];if(flip)pts=[pts[1],pts[0],pts[3],pts[2]];
   const geo=new THREE.BufferGeometry(),pp=[],uu=[],uv=[[0,0],[1,0],[1,1],[0,1]];for(const i of [0,1,2,0,2,3]){pp.push(...pts[i]);uu.push(...uv[i]);}
   geo.setAttribute('position',new THREE.Float32BufferAttribute(pp,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uu,2));
   g.add(new THREE.Mesh(geo,litMat(new THREE.MeshBasicMaterial({map:tx,alphaTest:.5,clippingPlanes:clip.length?clip:null,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4}),cl)));}
  /* how it opens (MAIN.EXE 0x10a62, 0x24217/0x243da): a door with flags bit 0x80 slides along its own line, away from its partner. The picture's columns
     run with y on a west-edge door and against x on a north-edge one (0x1beaf-0x1bf20), so on a north-edge door the plain way is toward the lower x and
     the other way (+0x2d below 0) the higher; on a west-edge door plain is the higher y. (The original turns this round when seen from behind; ours does not.) one without rises, or sinks when +0x2d is below 0. The part that has gone into the wall is not drawn */
  const d={x:ex,y:ey,edge,z:t.z,h,mesh:g,p:0,flags:t.flags,key:dkey(X,Yq),slide,dir:(t.neg?-1:1)*(slide&&edge==='n'?-1:1),t,sx:X,sy:Yq,mid,line:edge==='n'?Yq+o:X+o};   /* sx,sy: its own square (its scripts sit there); line: where it stands */
  /* how it starts (0x10a06-0x10a31, 0x10a7f): flags bit 2 or 0x20 open, bit 1 locked */
  const st=doors[d.key]||(doors[d.key]={s:t.flags&0x22?3:0,locked:!!(t.flags&1)});if(st.s===3){d.p=1;d.openAt=ltick;placeDoor(d);}doorGroup.add(g);doorObjs.push(d);}}
/* where its picture stands for how far it is open (64 steps of its own length or height, 0x14d6b) */
function placeDoor(d){if(d.slide){const off=d.p>0?.003:0;if(d.edge==='n'){d.mesh.position.x=d.dir*d.p;d.mesh.position.z=off;}else{d.mesh.position.z=d.dir*d.p;d.mesh.position.x=off;}}else d.mesh.position.y=d.dir*Y(d.h*d.p);}
const doorState=d=>doors[d.key]||(doors[d.key]={s:0});
const doorOn=(p,x,y,any)=>doorObjs.find(d=>d.edge===p&&d.x===x&&d.y===y&&(any||!d.mid));
/* a shut door standing inside a square (most stand half way, off 32) blocks where it really is: across the move from (x0,y0) to (x1,y1) */
function doorCrossed(x0,y0,x1,y1,pz){for(const d of doorObjs){if(!d.mid||d.p>=.7||!(d.z<pz+STEP&&d.z+d.h>pz+8))continue;
  if(d.edge==='w'){if((x0-d.line)*(x1-d.line)<=0&&x0!==x1&&y1>d.sy-.01&&y1<d.sy+1.01)return true;}else if((y0-d.line)*(y1-d.line)<=0&&y0!==y1&&x1>d.sx-.01&&x1<d.sx+1.01)return true;}return false;}
function partyInDoorway(d){const R=RAD+.05,lx=d.mid?d.line:d.x,ly=d.mid?d.line:d.y,ax=d.mid?d.sx:d.x,ay=d.mid?d.sy:d.y;return d.edge==='n'?Math.abs(P.y-ly)<R&&P.x>ax-R&&P.x<ax+1+R:Math.abs(P.x-lx)<R&&P.y>ay-R&&P.y<ay+1+R;}
/* animated flats (MAIN.EXE 0x26c37, ticked by 0x27023 each game tick): ten built-in loops of four floor pictures, 145-148, 149-152
   ... 181-184 (the water), each picture stepping on one every 4 ticks and back to the first after the fourth; switched on only
   on maps 1, 11, 13, 14, 15, 17, 18 and 22 */
const FLAT_ANIM_MAPS=new Set([1,11,13,14,15,17,18,22]);let flatAnim={t:0,k:0};
function stepFlatAnim(dt){if(!world||!FLAT_ANIM_MAPS.has(mapNo))return;flatAnim.t+=dt*TPS;if(flatAnim.t<4)return;flatAnim.t%=4;flatAnim.k=(flatAnim.k+1)&3;
 for(const o of world.children){const b=o.userData&&o.userData.animPic;if(!b)continue;const f=145+((b-145)&~3),tx=flatTex(f+((b-f+flatAnim.k)&3));if(tx&&o.material.map!==tx){o.material.map=tx;o.material.needsUpdate=true;}}}
function stepDoors(dt){for(const d of doorObjs){const st=doorState(d),to=st.s===3?1:0;if(to===0&&d.p>0&&partyInDoorway(d))continue;   /* a closing door waits for the party to step through */
 if(d.p!==to){const v=dt*TPS*(d.t.speed||2)/(d.slide?64:Math.max(1,d.h));d.p=to>d.p?Math.min(1,d.p+v):Math.max(0,d.p-v);d.openAt=ltick;placeDoor(d);}}}
/* a locked door (MAIN.EXE 0x3adeb-0x3ae2b): its key, on the pointer or in anybody's pouches, unlocks it (and is used up when flags has bit 0x400); without it
   the active character tries to pick the lock: their skill against the lock's number, one contest a click (0x66fab); some locks cannot be picked */
function unlockDoor(d,st){const k=d.t.key;if(k){let got=null;if(held&&held.num===k)got={held:true};else for(const m of party){if(!m||m.hp<=0)continue;const i=(m.pack||[]).findIndex(id=>id&&itemNum(id)===k);if(i>=0){got={m,i};break;}}
  if(got){st.locked=false;if(d.t.flags&0x400){if(got.held)held=null;else got.m.pack[got.i]=null;}log('  the key opens the lock');return true;}}
 const m=party[hudState.active|0];if(m&&m.hp>0&&d.t.lock>=0){const sk=(m.skills&&m.skills.lock_picking)|0,c=TSCombat.contest(sk,d.t.lock,1);if(c.r>0){st.locked=false;TSTriggers.practise(m,'lock_picking',d.t.lock,Math.random);say2(m.name+' successfully picks the lock on the door.');log('  '+m.name+' picks the lock');return true;}
  say2(m.name+' fails to pick the lock on the door.');log('  '+m.name+' fails to pick the lock');return false;}
 toast('The door is locked.');log('  door '+d.x+','+d.y+' is locked');return false;}
function useDoor(d){const st=doorState(d);if(st.s===3){if(st.locked||partyInDoorway(d))return;   /* a click does nothing to a locked door, open or shut (0x150ca) */playSound(d.t.sndShut,atDoor(d));st.s=0;log('  you shut the door at '+d.x+','+d.y);return;}
 if(st.locked&&!unlockDoor(d,st))return;playSound(d.t.sndOpen,atDoor(d));st.s=3;log('  you open the door at '+d.x+','+d.y);}
function cubeAt(x,y,c,pad){pad=pad||0;return x>=c.x-pad&&x<=c.x+c.sx+pad&&y>=c.y-pad&&y<=c.y+c.sy+pad;}
/* ---------- walking ---------- */
const P={x:32.5,y:32.5,z:0,yaw:0,pitch:0,sq:''};const EYE=48,STEP=40,RAD=.22;
function floorAt(x,y,top0){const cx=Math.floor(x),cy=Math.floor(y);if(cx<0||cy<0||cx>=W||cy>=W)return null;const L=M.L,i=id(cx,cy),z=L.fZ[i],reach=(top0===undefined?P.z:top0)+STEP;
 /* what can be stood on: the drawn layers (a picture of 0 is no surface) at or below the party's reach, the highest of them;
    the floor slopes to its neighbours' corners */
 let f=null;const lay=(zz,pic)=>{if(zz&&pic&&zz<4000&&zz<=reach&&(f===null||zz>f))f=zz;};
 let s=null;const ft=flatType(i,'f');if(L.fPic[i]&0x3fff&&ft<4){s=flatAt(L.fZ,i,ft,x-cx,y-cy);if(s<=reach+24)f=s;}
 lay(L.uZ[i],L.uPic[i]);lay(L.tZ[i],L.tPic[i]);
 if(f===null&&s!==null)f=s;   /* nothing within reach: the floor itself (the step up is then refused by the move) */
 if(f===null){for(const k of cubes){const t=k.zNow+k.h;if(t<=reach&&cubeAt(x,y,k)&&(f===null||t>f))f=t;}return f;}
 for(const k of cubes){const t=k.zNow+k.h;if(t>f&&t<=reach&&cubeAt(x,y,k))f=t;}return f;}
/* the body: the centre and four points round it, from the knees to the top of the head */
const BODY=[[0,0],[RAD,0],[-RAD,0],[0,RAD],[0,-RAD]];
function overlap(k,x,y){if(!(k.zNow<P.z+EYE+8&&k.zNow+k.h>P.z+STEP))return 0;const ox=Math.min(x+RAD,k.x+k.sx)-Math.max(x-RAD,k.x),oy=Math.min(y+RAD,k.y+k.sy)-Math.max(y-RAD,k.y);return ox>0&&oy>0?ox*oy:0;}
/* blocks: never walk into one; if you already overlap one (it moved onto you), you may only move away from the middle of its pieces */
function blockOk(nx,ny){let now=0,next=0;const ids=new Set();for(const k of cubes){const a=overlap(k,nx,ny);if(a){next+=a;ids.add(k.id);}const o=overlap(k,P.x,P.y);if(o){now+=o;ids.add(k.id);}}
 if(next===0)return true;if(now===0)return false;if(next<now-1e-6)return true;
 let cx=0,cy=0,n=0;for(const k of cubes)if(ids.has(k.id)){cx+=k.x+k.sx/2;cy+=k.y+k.sy/2;n++;}cx/=n;cy/=n;return Math.hypot(nx-cx,ny-cy)>Math.hypot(P.x-cx,P.y-cy)+1e-6;}
function inBlock(k,x,y){return k.zNow<P.z+EYE+8&&k.zNow+k.h>P.z+STEP&&BODY.some(([ox,oy])=>cubeAt(x+ox,y+oy,k));}
/* a wall's height. Height 0 with a picture is a wall all the same (about 12,000 in the maps, mostly cave sides): it reaches
   from its bottom up to the higher of the two ceilings it stands between, or is its picture's height under open sky. Before,
   they were left out, which left holes into the rock. (ours: the program builds its walls differently; this follows the data) */
function edgeH(p,i){/* the drawn height T (0x177a8): H+1, or the picture's height when H is 0; no wall without picture A */const L=M.L,A=L[p+'A'][i]&0x3fff;if(!A)return 0;const h=L[p+'H'][i];if(h>0)return h+1;const t=wallTex(A);return t?t.userData.h:0;}
function edgeBlocks(p,i){return !(M.L[p+'F1'][i]&8)&&edgeH(p,i)>0;}   /* (review 31 Dec) F1 bit 0x08: an illusion, walked through - read from the data, not yet from the program: only 18 walls have it, both sides level, and KEEP1's 25,57 one is the "mirage" wall (texts 51/52) that is the only way out of the keep's entry rooms */
   /* every drawn wall stops the party by its height (the move test 0x4a41c..0x1463a works on the wall's own span). F1 bit 0x01 only leaves out the square's blocking mark (0x1788b), which nearly every cliff wall has: it is not walk-through (stuck in the rock by the GRAYMT_1 lift, 31 Dec) */
function squareShut(x,y){return x<0||y<0||x>=W||y>=W||(M.L.m4&&M.L.m4[id(x,y)]===255);}   /* m4 255: nobody walks here (0x4a41c) */
function wallBetween(x0,y0,x1,y1,pz){/* a wall on the edge crossed blocks if it reaches from below the knees to above the feet */const L=M.L;let e=null;const Pz=pz===undefined?P.z:pz;
 if(x1>x0)e=['w',x1,y0];else if(x1<x0)e=['w',x0,y0];else if(y1>y0)e=['n',x0,y1];else if(y1<y0)e=['n',x0,y0];if(!e)return false;
 const [p,ex,ey]=e;if(ex<0||ey<0||ex>=W||ey>=W)return true;const dr=doorOn(p,ex,ey);if(dr&&dr.p<.7&&dr.z<Pz+STEP&&dr.z+dr.h>Pz+8)return true;
 const i=id(ex,ey),h=edgeBlocks(p,i)?edgeH(p,i):0,z=L[p+'Z'][i]-1;if(!(h>0&&z<Pz+STEP&&z+h>Pz+8))return false;
 /* (review 31 Dec) a wall that only faces a step up, its top no higher than the knees on the floor beyond, is climbed like the step (CAVES2's rock steps: their risers carry F1 0x01, which used to let them be walked through) */
 const f=floorAt(x1+.5,y1+.5,Pz);return !(f!==null&&f>Pz&&f<=Pz+STEP&&z+h<=f+8);}
/* (ours) the body at x,y standing at height z: does a wall cut between its middle and any edge of it? Used to refuse a move that
   would leave the party straddling a wall once it lands (stepping off a slab beside a low wall, GRAYMT_1 28,45, 31 Dec) */
/* (ours) the eye may not come within a short way of a wall's end post, where the wall would be edge-on to it and the near edge of
   the view would cut into it (seeing past a corner, 1 Jan): a wall counts if it stands at eye height */
function nearWallEnd(x,y,z){const e=z+EYE,L=M.L;for(const gx of [Math.round(x)])for(const gy of [Math.round(y)]){const d=Math.hypot(x-gx,y-gy);if(d>=.14)continue;
 for(const [p,ex,ey] of [['w',gx,gy-1],['w',gx,gy],['n',gx-1,gy],['n',gx,gy]]){if(ex<0||ey<0||ex>=W||ey>=W)continue;const i=id(ex,ey),h=edgeH(p,i),zz=L[p+'Z'][i]-1;
  if(h>0&&zz<e+8&&zz+h>e-8)return true;}}return false;}
function bodyClear(x,y,z){const cx=Math.floor(x),cy=Math.floor(y);for(const [ox,oy] of BODY){const bx=Math.floor(x+ox),by=Math.floor(y+oy);
 if(bx!==cx&&wallBetween(cx,cy,bx,cy,z))return false;if(by!==cy&&wallBetween(bx,cy,bx,by,z))return false;}return !nearWallEnd(x,y,z);}
/* (ours) how far the body's edge points reach past walls they are cut off from the middle by (0: none). A party already caught
   across a wall may move only so this does not grow, so it can walk out but never further in */
function bodyCut(x,y,z){const cx=Math.floor(x),cy=Math.floor(y);let d=0;for(const [ox,oy] of BODY){const px=x+ox,py=y+oy,bx=Math.floor(px),by=Math.floor(py);
 if(bx!==cx&&wallBetween(cx,cy,bx,cy,z))d+=bx>cx?px-bx:bx+1-px;else if(by!==cy&&wallBetween(bx,cy,bx,by,z))d+=by>cy?py-by:by+1-py;}return d;}
/* one point of the body moving from x0,y0 to x1,y1: doors standing in squares, walls on the edges crossed, the floor, shut squares */
function pointMove(x0,y0,x1,y1){const ax=Math.floor(x0),ay=Math.floor(y0),bx=Math.floor(x1),by=Math.floor(y1);
 /* a trailing point may still be over the step the party has just come down from: it comes off at that step's height, else the step's
    own face held the party at its foot (GRAYMT_1 61,28, found 1 Jan; whether it did went by the walking speed) */
 let z=P.z;if(ax!==bx||ay!==by){const f0=floorAt(x0,y0);if(f0!==null&&f0>z&&f0<=z+STEP)z=f0;}
 if(doorCrossed(x0,y0,x1,y1,P.z))return false;if(ax!==bx&&wallBetween(ax,ay,bx,ay,z))return false;if(ay!==by&&wallBetween(bx,ay,bx,by,z))return false;
 const f=floorAt(x1,y1);if(f===null||f>P.z+STEP)return false;return !((ax!==bx||ay!==by)&&squareShut(bx,by));}
function tryMove(dx,dy){const cut0=bodyCut(P.x,P.y,P.z),stuck=cut0>0;   /* caught across a wall already: the points cut off are left out, and the cut may not grow */
 for(const [mx,my] of [[dx,dy],[dx,0],[0,dy]]){if(!mx&&!my)continue;const nx=P.x+mx,ny=P.y+my;
  if(stuck){const cx=Math.floor(P.x),cy=Math.floor(P.y);
   const ok=BODY.every(([ox,oy])=>{const bx=Math.floor(P.x+ox),by=Math.floor(P.y+oy);if(bx!==cx&&wallBetween(cx,cy,bx,cy)||by!==cy&&wallBetween(bx,cy,bx,by))return true;return pointMove(P.x+ox,P.y+oy,nx+ox,ny+oy);})&&blockOk(nx,ny);
   const f=floorAt(nx,ny);if(ok&&f!==null&&bodyCut(nx,ny,Math.min(P.z,f))<=cut0+1e-9){P.x=nx;P.y=ny;return true;}continue;}
  const ok=BODY.every(([ox,oy])=>pointMove(P.x+ox,P.y+oy,nx+ox,ny+oy))&&blockOk(nx,ny);   /* blocks: no walking in; if already overlapping one, only moves that get you further out */
  if(ok){const f=floorAt(nx,ny);if(f===null||bodyClear(nx,ny,f)){P.x=nx;P.y=ny;return true;}   /* checked at the height it lands at, up or down (a step up onto a slab was refused by its own riser: the lift entrance, 31 Dec) */
   /* the landing would leave the body across a wall (dropping off a slab beside a low wall): land a body's width further on, if that is clear */
   const m=Math.hypot(mx,my),ex=nx+mx/m*(RAD+.02),ey=ny+my/m*(RAD+.02),g=floorAt(ex,ey),cx=Math.floor(nx),cy=Math.floor(ny),gx=Math.floor(ex),gy=Math.floor(ey);
   if(g!==null&&g<=P.z+STEP&&!(gx!==cx&&wallBetween(cx,cy,gx,cy,Math.min(P.z,g)))&&!(gy!==cy&&wallBetween(gx,cy,gx,gy,Math.min(P.z,g)))&&bodyClear(ex,ey,Math.min(P.z,g))
    &&BODY.every(([ox,oy])=>pointMove(nx+ox,ny+oy,ex+ox,ey+oy))&&blockOk(ex,ey)){P.x=ex;P.y=ey;return true;}}}return false;}
/* the rule book's hot keys on the Adventure Screen: i inventory, c cast spell, m automap, o options. (Its s save, l load and d duck
   would clash with walking on W A S D, so those are on the screen's buttons.) */
addEventListener('keydown',e=>{if(!HUD||LAB||busy||fight||e.repeat)return;const k=e.key.toLowerCase();const go={i:()=>openSheet(hudState.active|0),c:()=>hudButton('spell'),m:openMap,o:openOptions}[k];if(go){e.preventDefault();go();}});
const keys={};addEventListener('keydown',e=>{if(busy)return;keys[e.code]=true;if((e.code==='KeyE'||e.code==='Space')&&!fight){e.preventDefault();useHere();}if(e.code==='KeyL')toggleLog();if(e.code==='KeyB')cycleLight();if(e.code==='KeyN')setSound(!sndOn);});
addEventListener('keyup',e=>keys[e.code]=false);
addEventListener('keydown',e=>{if(e.key==='Escape'&&AIM)AIM=false;
 if(e.code==='KeyJ'&&!busy&&!fight&&!e.repeat&&P.jump===undefined){const fl=floorAt(P.x,P.y);if(fl===null||P.z-fl<8){P.jump=JUMP.v;P.jumpBase=P.z;log('  (testing) jump');}}});
/* (ours, for testing; not in the original) J jumps: up at a speed that falling takes away, 56 high at the top and down again in 0.7 seconds,
   enough to get out of a spot the map holds you in. A ceiling or a slab overhead stops it */
const JUMP={v:317,g:897};
function headRoom(x,y,z){/* the lowest thing over the head of a party standing at z: the height its feet may reach */const cx=Math.floor(x),cy=Math.floor(y);if(cx<0||cy<0||cx>=W||cy>=W)return Infinity;const L=M.L,i=id(cx,cy),eye=z+EYE;let top=Infinity;
 const over=v=>{if(v>=eye&&v<top)top=v;};if(L.cPic[i]&0x3fff)over(Math.min(...flatCorners(L.cZ,i,flatType(i,'c'))));for(const p of ['u','t'])if(L[p+'Pic'][i]&0x3fff)over(L[p+'Z'][i]);
 for(const k of cubes)if(cubeAt(x,y,k))over(k.zNow);return top-EYE-4;}
/* one frame of a jump; false once it is over and the ordinary fall and step take it from there */
function stepJump(dt){if(P.jump===undefined)return false;const fl=floorAt(P.x,P.y),up=Math.max(P.jumpBase,headRoom(P.x,P.y,P.jumpBase));
 const was=P.z;P.z+=P.jump*dt-JUMP.g*dt*dt/2;P.jump-=JUMP.g*dt;if(P.z>up){P.z=up;if(P.jump>0)P.jump=0;}
 if(P.jump<=0&&fl!==null&&P.z<=fl){if(was>=fl)P.z=fl;P.jump=undefined;}else if(P.jump<=0&&fl!==null&&fl<P.jumpBase-80&&P.z<=P.jumpBase)P.jump=undefined;   /* over an edge: the usual fall, and its harm */
 if(P.jump<=0&&fl===null&&P.z<=P.jumpBase){P.z=P.jumpBase;P.jump=undefined;}   /* nothing under the party: back to where it was */
 return P.jump!==undefined;}
renderer.domElement.addEventListener('pointerdown',e=>{if(document.pointerLockElement!==renderer.domElement||e.button!==0||busy||fight||held||AIM)return;if(!useAtPointer(VIEW[0]+VIEW[2]/2,VIEW[1]+VIEW[3]/2))useHere();});   /* free look: while the pointer is held, a click uses what is in the middle of the view */
addEventListener('mousemove',e=>{if(document.pointerLockElement!==renderer.domElement)return;P.yaw-=e.movementX*.0025;if(FREELOOK)P.pitch=Math.max(-1.2,Math.min(1.2,P.pitch-e.movementY*.0025));});
for(const b of document.querySelectorAll('#touch button[data-k]')){const k=b.dataset.k;b.addEventListener('touchstart',e=>{e.preventDefault();keys[k]=true;});b.addEventListener('touchend',()=>keys[k]=false);b.addEventListener('touchcancel',()=>keys[k]=false);}
$('use').onclick=()=>useHere();
$('char').querySelector('.x').onclick=()=>{$('char').style.display='none';};
addEventListener('keydown',e=>{if(e.code==='Escape'&&$('char').style.display==='block'){e.preventDefault();$('char').style.display='none';}});
for(const b of document.querySelectorAll('#cbt button'))b.onclick=()=>{act(b.dataset.a);b.blur();};
addEventListener('keydown',e=>{if(fight&&fight.classic){const k=/^Digit([1-9])$/.exec(e.code)||/^F([1-9])$/.exec(e.code);if(k){e.preventDefault();cPick(+k[1]-1);}return;}if(!fight||$('cbt').style.display!=='block')return;const a={Digit1:'attack',Digit2:'defend',Digit3:'flee'}[e.code];if(a){e.preventDefault();act(a);}});
const LOOKS_OF={M:null,list:[]};
function cycleLight(){setLight(LIGHTS[(LIGHTS.indexOf(lightMode)+1)%LIGHTS.length]);toast('Light: '+{game:'the game\'s own, shade by shade',smooth:'the game\'s own, smoothed',bright:'bright, no darkness'}[lightMode]);}
/* game controllers (Bluetooth or USB) and key changes: see input/pad.js */
RabPad.setup({game:'thunderscape',title:'Thunderscape',menus:['#cbt','#msg','#char'],touch:{sel:'#touch',display:'flex'},active:()=>!!M,
 actions:[{id:'fwd',label:'Move forward',key:'KeyW',pad:['a1-','b12']},{id:'back2',label:'Move back',key:'KeyS',pad:['a1+','b13']},
 {id:'left',label:'Step left',key:'KeyA',pad:['a0-']},{id:'right',label:'Step right',key:'KeyD',pad:['a0+']},
 {id:'turnL',label:'Turn left',key:'ArrowLeft',pad:['b14']},{id:'turnR',label:'Turn right',key:'ArrowRight',pad:['b15']},
 {id:'run',label:'Run',key:'ShiftLeft',pad:['b10','b4']},{id:'use',label:'Use',key:'KeyE',pad:['b0']},
 {id:'light',label:'Change the light',key:'KeyB',pad:['b3']},{id:'log',label:'Trigger log',key:'KeyL',pad:['b11']},{id:'sound',label:'Sound on or off',key:'KeyN'}],
 look:(dx,dy)=>{if(busy)return true;P.yaw-=dx;if(FREELOOK)P.pitch=Math.max(-1.2,Math.min(1.2,P.pitch-dy));return true;}});
$('padbtn').onclick=()=>{RabPad.openSetup();$('padbtn').blur();};
const LOOKS=window.RabGameLooks?RabGameLooks.start({V,rules:'../rulesets/thunderscape/looks.yaml?v=20270102n',store:RabGameLooks.kept(()=>HOW),unit:.45,ownLight:on=>{const keep=SET.get('light','game');setLight(on?keep:'bright');SET.set('light',keep);},
  /* the game's own darkness is the base light here too (smooth, as its steps would show as bands under lamps); braziers and candles add to it */
  shade:draw=>{const u=LU.uLMode,m=u.value,f=scene.fog,none=SET.get('light','game')==='bright';u.value=none?2:1;scene.fog=none?null:FOG;draw();u.value=m;scene.fog=f;},place:()=>M&&/^GRAY/.test(T.MAPS[mapNo-1]||'')?'outdoor':'dungeon',
  lamps:()=>{const L=[];if(!M||!M.chunks)return L;if(LOOKS_OF.M!==M){LOOKS_OF.M=M;LOOKS_OF.list=mapThings().filter(t=>t.pic&&!t.door);}LOOKS_OF.list.forEach((t,i)=>{if(Math.hypot(t.x-P.x,t.y-P.y)<22)L.push({key:mapNo+'.'+i,kind:t.pic,x:t.x,y:Y(t.z),z:t.y});});return L;}}):null;
$('lightbtn').onclick=()=>{cycleLight();$('lightbtn').blur();};setLight(lightMode);
let drag=null;renderer.domElement.addEventListener('touchstart',e=>{const t=e.changedTouches[0];drag=[t.clientX,t.clientY,t.identifier];},{passive:true});
renderer.domElement.addEventListener('touchmove',e=>{if(!drag)return;const t=[...e.touches].find(t=>t.identifier===drag[2]);if(!t)return;P.yaw-=(t.clientX-drag[0])*.005;if(FREELOOK)P.pitch=Math.max(-1.2,Math.min(1.2,P.pitch-(t.clientY-drag[1])*.005));drag=[t.clientX,t.clientY,t.identifier];},{passive:true});
/* ---------- maps ---------- */
async function loadMap(no,x,y,yaw,pickSpot,z){const name=T.MAPS[no-1];$('status').textContent='Loading '+name+'...';
 const b=await src(name+'.MAP');if(!b){toast('Map '+name+' is not on this CD.');$('status').textContent=T.MAPS[mapNo-1]+' · '+trig.length+' scripts';$('mapsel').value=mapNo;return;}
 hudState.combat=null;hudState.spell=null;hudState.onSpell=null;hudState.onSpellMove=null;if(fight){fight=null;if(GOD)liftHarm();}
 rememberMap();mapFlags(no);M=T.readMap(b);trig=T.readTriggers(M.chunks.TRIG.data);plainDoors();restoreEditsFor(no);   /* door walls first, so they are not taken for changes to remember */
 const newMap=mapNo!==no||!MUS.track;mapNo=no;if(newMap){MUS.turn=0;setTimeout(musicNow,0);}trig=T.readTriggers(M.chunks.TRIG.data);for(const d of mapThings())for(const tr of d.trigs||[])trig.push(Object.assign(tr,{x:Math.floor(d.x),y:Math.floor(d.y),next:0,head:[0,0,0,0],what:[0,0,0,0],owner:d}));   /* scripts kept with a door, object, item or creature (0x3599b) sit at its square; a click on it marks and runs its own (0x3adca) */
 initTriggers();texts=M.chunks.TTXT?T.readTexts(M.chunks.TTXT.data):new Map();gen++;stopAllSound();if(monGroup){scene.remove(monGroup);monGroup.traverse(o=>{if(o.material)o.material.dispose();});}monGroup=new THREE.Group();scene.add(monGroup);spawned=0;fight=null;if($('cbt'))$('cbt').style.display='none';doors={};LG.fill(0);lgs=[];currents=new Map();slides=[];wade=0;build();buildCubes();buildDoors();buildFoes();foes.born=foes.length;restoreMap();P.fallFrom=undefined;$('mapsel').value=no;
 if(pickSpot&&!roomy(Math.floor(y)*64+Math.floor(x))){/* no floor here: start on the nearest square with one */let best=null,bd=1e9;for(let i=0;i<4096;i++)if(M.L.fZ[i]&&roomy(i)){const d=Math.hypot((i&63)+.5-x,(i>>6)+.5-y);if(d<bd){bd=d;best=i;}}if(best!==null){x=(best&63)+.5;y=(best>>6)+.5;}}
 P.jump=undefined;P.x=x;P.y=y;P.yaw=yaw;P.z=z===undefined?(M.L.fZ[id(Math.floor(x)&63,Math.floor(y)&63)]||0):z;P.z=floorAt(x,y)??P.z;P.sq='';$('status').textContent=name+' · '+trig.length+' scripts';log('— '+name+' —');}
function roomy(i){const x=i&63,y=i>>6,z=M.L.fZ[i];if(x<1||y<1||x>62||y>62)return false;
 for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const j=(y+dy)*64+x+dx;if(!M.L.fZ[j]||Math.abs(M.L.fZ[j]-z)>40)return false;}
 return !edgeH('n',i)&&!edgeH('w',i)&&!(i+64<4096&&edgeH('n',i+64))&&!edgeH('w',i+1);}
/* ---------- scripts ---------- */
function log(s){if(/not done yet|no object to copy|^\s*error|could not load/i.test(s))debugNote(s);const l=$('log');l.textContent+=s+'\n';if(l.textContent.length>20000)l.textContent=l.textContent.slice(-15000);l.scrollTop=l.scrollHeight;}
function toggleLog(){const l=$('log');l.style.display=l.style.display==='block'?'none':'block';}$('logbtn').onclick=toggleLog;
/* messages: the newest shows in a box at the bottom left of the view for a few seconds (it was under the compass, out of sight);
   a click on the box (or the Messages tab when it is hidden) opens the last 40. (ours) */
let toastT=0,msgBox=null,msgOpen=false;const msgs=[];
let msgAt='';function msgPlace(){if(!msgBox)return;const on=!!(HUD&&$('hud')&&!$('hud').hidden&&$('front').hidden&&!hudState.screen&&!hudState.onText&&!hudState.combat);if(msgBox.style.display!==(on?'':'none'))msgBox.style.display=on?'':'none';if(!on)return;const r=hudGeo(),ky=r.ky,kx=r.k;
 const at=[r.left,r.top,r.width,r.height,innerHeight].join();if(at===msgAt)return;msgAt=at;Object.assign(msgBox.style,{left:(r.left+12*kx)+'px',bottom:(innerHeight-(r.top+144*ky))+'px',maxWidth:(200*kx)+'px'});}   /* above the notes line at 147 */
function msgDraw(fresh){if(!msgBox){msgBox=document.createElement('div');msgBox.className='tsmsg';msgBox.style.cssText='position:fixed;z-index:30;font:13px/1.35 Georgia,serif;color:#e8dcc0;background:rgba(20,14,10,.78);border:1px solid #5a4632;border-radius:3px;padding:3px 8px;cursor:pointer;white-space:pre-wrap;max-height:40vh;overflow:auto;';
  msgBox.title='Messages: click to open or close';msgBox.onclick=e=>{e.stopPropagation();msgOpen=!msgOpen;msgDraw(false);};msgBox.onpointerdown=e=>e.stopPropagation();document.body.appendChild(msgBox);addEventListener('resize',msgPlace);}
 msgPlace();if(msgOpen){msgBox.textContent=msgs.length?msgs.join('\n'):'(no messages yet)';msgBox.style.opacity=1;msgBox.scrollTop=msgBox.scrollHeight;return;}
 msgBox.textContent=msgs.length?'\u25b8 '+msgs[msgs.length-1]:'\u25b8 Messages';msgBox.style.opacity=fresh?1:.55;}
function toast(t){msgs.push(String(t));if(msgs.length>40)msgs.shift();msgDraw(true);clearTimeout(toastT);toastT=setTimeout(()=>msgDraw(false),3600);}
/* a message, with answer buttons from the game's ~(n*Word) marks */
/* classic screen: the text goes in the 3D window as the original draws it; answers are the gold words, chosen by
   clicking them or pressing their number; with no answers a click or Space carries on */
/* A map text's marks (MAIN.EXE 0x6dad2): "^n:" starts part n, and the text shown first stops at the first of them. ~(n*Word) and ~(n:Word) are words to
   choose; ~"word"a*b: asks for a word to be typed. After a number, * goes to the script's mark of that number and : shows that part, after which the
   script simply goes on */
const ANSWER=/~"([^"]*)"(\d*)([*:])(\d*)([*:])/;
function textPart(text,n){const t=String(text),P=[...t.matchAll(/\^(\d+):?/g)];if(!n)return P.length?t.slice(0,P[0].index):t;const k=P.findIndex(m=>+m[1]===n);return k<0?'':t.slice(P[k].index+P[k][0].length,k+1<P.length?P[k+1].index:undefined);}
/* asks: resolves to the script mark to go to, or 0 to go on with the next command */
async function askText(text){const g=gen;let n=0;for(let k=0;k<20;k++){const part=textPart(text,n).replace(/\s+$/,'');if(!part)return 0;const typed=ANSWER.exec(part),kind={};
 for(const m of part.matchAll(/~\((\d*)([*:]?)([^)]*)\)/g))if(m[1])kind[+m[1]]=m[2];
 if(typed){const w=await typeAnswer(part.replace(ANSWER,'').replace(/\s+$/,''));if(gen!==g||!HUD&&!LAB)return 0;const right=w.toLowerCase()===typed[1].toLowerCase();   /* capitals do not matter (0x7a654) */log('  typed "'+w+'": '+(right?'right':'wrong'));const to=+(right?typed[2]:typed[4]);if((right?typed[3]:typed[5])==='*')return to;n=to;if(!n)return 0;continue;}
 const a=await say(part);if(!a||!(a in kind))return 0;if(kind[a]!==':')return a;n=a;}return 0;}
/* the typed answer: up to 19 letters and Enter (0x6ecf4, 0x6f318). A real text box lies over the drawn one, so a phone's keyboard, a controller's letters and
   a keyboard all work; OK does as Enter; Escape gives no answer, which is a wrong one (the original has no way out but Enter) */
function typeAnswer(text){const wait=say(text,true);return new Promise(res=>{
 const g0=gen;const box=document.createElement('form'),inp=document.createElement('input'),ok=document.createElement('button');box.id='riddle';inp.type='text';inp.maxLength=19;inp.title='Your answer';inp.setAttribute('aria-label','Your answer');for(const [k,v] of [['autocomplete','off'],['autocorrect','off'],['autocapitalize','off'],['spellcheck','false'],['enterkeyhint','done']])inp.setAttribute(k,v);ok.type='submit';ok.textContent='OK';
 const cl=!!(HUD&&!LAB),at=[100,Math.max(8,Math.min(85,(hudState.textY||118)-34)-(PAINT?5:0)),120,30],E={s:'',at,wink:true};
 box.style.cssText='position:fixed;z-index:31;display:flex;margin:0;gap:6px;align-items:stretch';inp.style.cssText='flex:1;min-width:0;font:16px Georgia,serif;padding:2px 8px;'+(cl?'opacity:0;border:0;background:transparent;':'background:#1a1410;color:#e8dcc0;border:1px solid #8a6a3a;');ok.style.cssText='font:700 14px Georgia,serif;color:#ffe2a0;background:#3a2a1a;border:1px solid #b08a4a;border-radius:3px;padding:0 12px;min-width:44px;cursor:pointer';
 box.append(inp,ok);document.body.append(box);if(cl)hudState.entry=E;busy=true;
 const place=()=>{const r=cl?hudGeo():null,k=r?r.k:0,ky=r?r.ky:0;if(r)Object.assign(box.style,{left:(r.left+at[0]*k)+'px',top:(r.top+at[1]*ky)+'px',height:(at[3]*ky)+'px',width:'auto'}),inp.style.flex='none',inp.style.width=(at[2]*k)+'px',inp.style.height='100%';else Object.assign(box.style,{left:'50%',top:'40%',transform:'translateX(-50%)',width:'min(320px,90vw)',height:'44px'});};
 place();addEventListener('resize',place);let t0=performance.now();const tick=setInterval(()=>{if(gen!==g0||!HUD&&cl){drop();return;}E.wink=Math.floor((performance.now()-t0)/200)%2===0;if(!document.hidden&&document.activeElement!==inp&&document.activeElement!==ok&&!(window.RabMenu&&document.querySelector('.rab-menu:not([hidden])')))inp.focus({preventScroll:true});},100);   /* the mark winks every ten fiftieths of a second */
 /* the map changed or the game was left while the question stood: the box goes, and nothing it was part of carries on */
 const drop=()=>{if(!box.isConnected)return;clearInterval(tick);removeEventListener('resize',place);removeEventListener('keydown',kd,true);box.remove();if(hudState.entry===E)hudState.entry=null;wait.drop&&wait.drop();for(const k in keys)keys[k]=false;if(HUD&&$('front').hidden&&!hudState.screen&&!hudState.text&&!hudState.combat&&!fight)busy=false;res('');};
 const end=v=>{if(!box.isConnected)return;clearInterval(tick);removeEventListener('resize',place);removeEventListener('keydown',kd,true);box.remove();hudState.entry=null;wait.close&&wait.close();busy=false;for(const k in keys)keys[k]=false;res(v);};
 box.onsubmit=e=>{e.preventDefault();end(inp.value.trim());};inp.oninput=()=>{inp.value=inp.value.replace(/[^\x20-\x7e]/g,'').slice(0,19);E.s=inp.value;};
 const kd=e=>{if(e.code==='F10')return;if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();end('');return;}if(document.activeElement!==inp&&document.activeElement!==ok)inp.focus({preventScroll:true});e.stopPropagation();if(e.key==='Enter'){e.preventDefault();if(!e.repeat)end(inp.value.trim());}
  else if(e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();const a=inp.selectionStart??inp.value.length,b=inp.selectionEnd??a;inp.setRangeText(e.key,a,b,'end');inp.oninput();}};
 addEventListener('keydown',kd,true);for(const ev of ['pointerdown','click','touchstart'])box.addEventListener(ev,e=>e.stopPropagation());inp.focus({preventScroll:true});});}
function sayClassic(text,hold){journal.push(String(text).replace(/~\((\d*)[*:]?(\d*):?([^)]*)\)/g,'$3').replace(/[\x00-\x09\x0b-\x1f]/g,''));let close=null;const pr0={};const pr=new Promise(res=>{const F=hudArt&&hudArt.font('SMALL'),pieces=[];let n=0;
 String(text).replace(/[\x00-\x09\x0b-\x1f]/g,'').split(/(~\(\d*[*:]?[^)]*\))/).forEach(part=>{const m=part.match(/^~\((\d*)[*:]?([^)]*)\)$/);
  if(m){n++;pieces.push({s:m[2].trim(),n:+m[1]||n});}else for(const w of part.split(/(\s+)/))if(w)pieces.push(/\n/.test(w)?{nl:true}:{s:w.replace(/\s+/g,' ')});});   /* a new line in the text is a new line on the screen (0x6e381) */
 const lines=[];let line=[],w=0;const W=282,wd=s=>F?F.width(s):s.length*5;
 for(const p of pieces){if(p.nl){while(line.length&&line[line.length-1].s===' ')line.pop();lines.push(line);line=[];w=0;continue;}if(p.s===' '){if(line.length){line.push(p);w+=wd(' ');}continue;}if(w+wd(p.s)>W&&line.length){while(line.length&&line[line.length-1].s===' ')line.pop();lines.push(line);line=[];w=0;}line.push(p);w+=wd(p.s);}
 if(line.length)lines.push(line);while(lines.length&&!lines[lines.length-1].length)lines.pop();
 const answers=pieces.filter(p=>p.n).map(p=>p.n);
 busy=true;for(const k in keys)keys[k]=false;if(document.exitPointerLock)document.exitPointerLock();
 hudState.text=lines;hudState.textY=Math.min(118,164-lines.length*9);
 const done=v=>{hudState.text=null;hudState.onText=null;busy=false;removeEventListener('keydown',kh,true);res(v);};close=()=>done(0);pr0.drop=()=>{if(hudState.text===lines){hudState.text=null;hudState.onText=null;}removeEventListener('keydown',kh,true);};
 hudState.onText=(x,y)=>{if(hold)return;if(answers.length){const k=HUD.word(x,y);if(k)done(k);}else done(0);};
 const kh=e=>{const k=+e.key;if(hold)return;if(answers.length){if(answers.includes(k)){e.preventDefault();e.stopPropagation();done(k);}}
  else if(e.code==='Space'||e.code==='Enter'||e.code==='Escape'){e.preventDefault();e.stopPropagation();done(0);}};
 addEventListener('keydown',kh,true);});pr.close=()=>close&&close();pr.drop=()=>pr0.drop&&pr0.drop();return pr;}
function say(text,hold){if(HUD&&!LAB)return sayClassic(text,hold);let close=null;const pr=new Promise(res=>{const ans=[];const clean=text.replace(/~\((\d*)[*:]?([^)]*)\)/g,(m,a,w)=>{ans.push({n:+a||ans.length+1,w:w.trim()});return w.trim();}).replace(/[\x00-\x09\x0b\x0c\x0e-\x1f]/g,'');
 busy=true;$('mapsel').disabled=$('files').disabled=true;for(const k in keys)keys[k]=false;if(document.exitPointerLock)document.exitPointerLock();
 const m=$('msg');m.querySelector('.t').textContent=clean;const bb=m.querySelector('.b');bb.innerHTML='';const opts=ans.length?ans:[{n:0,w:'Carry on'}];
 const cols=opts.length===4?2:Math.min(3,opts.length);bb.style.gridTemplateColumns='repeat('+cols+',1fr)';
 opts.forEach((o,i)=>{const b=document.createElement('button');b.textContent=o.w||('Answer '+o.n);if(opts.length%2===1&&opts.length>1&&i===opts.length-1&&cols===2)b.style.gridColumn='span 2';b.onclick=()=>{m.style.display='none';busy=false;$('mapsel').disabled=$('files').disabled=false;removeEventListener('keydown',kh,true);res(o.n);};bb.appendChild(b);});
 const kh=e=>{const n=+e.key;const o=opts.find(o=>o.n===n)||(n>=1&&n<=opts.length?opts[n-1]:null);if(o){e.preventDefault();e.stopPropagation();bb.children[opts.indexOf(o)].click();}else if(!ans.length&&(e.code==='Space'||e.code==='Enter'||e.code==='Escape')){e.preventDefault();e.stopPropagation();bb.children[0].click();}};
 if(hold){bb.innerHTML='';close=()=>{m.style.display='none';$('mapsel').disabled=$('files').disabled=false;res(0);};}else addEventListener('keydown',kh,true);m.style.display='block';});pr.close=()=>close&&close();return pr;}
const cell=v=>[v&255,v>>8];   /* squares in scripts: y * 256 + x */
/* the conditions and when triggers run: the program's rules, in triggers.js. This is the world they look at. */
let held=null;   /* the item on the pointer after leaving a character's sheet: {id, num, from}; right-click or Escape puts it back */
const facingByte=()=>((Math.round((P.yaw+Math.PI/2)/(Math.PI*2)*256)%256)+256)%256;
const itemNum=id=>{const it=(RULES&&RULES.items||[]).find(i=>i.id===id);return it?it.num:-1;};
const scriptSkill=n=>{const k=TSTriggers.SCRIPT_SKILL[n];const sk=(RULES.characters.skills||[])[k==null?n:k];return sk?sk.id:null;};
function worldView(){const w={sx:Math.floor(P.x),sy:Math.floor(P.y),z:Math.round(P.z)+50,facing:facingByte(),vars,party,active:hudState.active|0,
  held:held?held.num:null,block:clicked.block,thing:clicked.thing,rnd:Math.random,mode:fight?7:0,
  raceNo:m=>{const L=(RULES.characters.races||[]).map(r=>r.id);return L.indexOf(m.race)+1;},sexNo:m=>m.gender==='f'?2:1,   /* (ours) race and sex numbering */
  skillTest:(who,n,diff)=>{const id=scriptSkill(n);if(!id)return false;for(const m of TSTriggers.whoList(who,w)){const v=CB.skill(m,id);if(v<=0)continue;
    if(TSCombat.contest(v,diff,1).r>0){if(TSTriggers.practise(m,id,diff,Math.random))log('  '+m.name+' gets better at '+id);return true;}}return false;},
  statTest:(who,n,diff)=>{if(n<0||n>4)return false;for(const m of TSTriggers.whoList(who,w))if(m.st[n]>0&&TSCombat.contest(m.st[n],diff,1).r>0)return true;return false;},
  carries:(who,num)=>{if(held&&held.num===num)return true;return TSTriggers.whoList(who===128?128:who,w).concat(who===128?party.filter(m=>m&&m.hp<=0):[]).some(m=>[...Object.values(m.equip||{}),...(m.pack||[])].some(id=>id&&itemNum(id)===num));},
  doorState:(x,y)=>{const d=doors[dkey(x,y)];return d?(d.locked&&!d.s?1:d.s|0):0;},
  alive:ty=>foes.some(f=>f.kind===ty&&f.hp>0&&f.state!=='dead')};return w;}
const clicked={block:0,thing:0};
/* how a script flows (worked out from the maps): 33 n shows map text n and 78 n has a character speak line n (the slug texts);
   a text with answer marks waits as a question until 94 or the next "13 n" mark, then play goes on from the mark for the chosen answer.
   14 n jumps to mark n; 80 n names a shared script that 81 n runs. */
function slug(n){const b=dat.get('slug'+n);return b?RabText.decode(b,'cp437').replace(/\0+$/,'').trim():'';}
function labelOf(n){for(const t of trig){const i=t.events.findIndex(e=>e.type===80&&e.a[0]===n);if(i>=0)return {t,i};}return null;}
async function runEvents(t,from,depth,bud){bud=bud||{n:0};const ev=t.events,g=gen;let pc=from,pending=null,answer=null;
 const jump=n=>{const k=ev.findIndex(e=>e.type===13&&e.a[0]===n);if(k>=0){bud.j=bud.j||{};const key=t.name+'#'+n;if((bud.j[key]=(bud.j[key]||0)+1)>40){if(!bud.stop)log('  script stopped: it keeps jumping back to mark '+n);bud.stop=true;return -1;}}return k;};
 const ask=async()=>{const t=pending;pending=null;answer=await askText(t);log('  answer '+answer);return answer?jump(answer):-1;};   /* -1: on with the next command */
 while(pc<ev.length){if(gen!==g)return;if(++bud.n>800||bud.stop){if(!bud.stop)log('  script stopped: it ran too long');bud.stop=true;return;}if(bud.n%40===0){await new Promise(r=>setTimeout(r,0));if(gen!==g)return;}const e=ev[pc],a=e.a;
  /* the program stops at the question; a line spoken with it (78) comes first here, so it is heard while the question stands */
  if(pending&&e.type!==78){const k=await ask();if(gen!==g||bud.stop)return;if(k>=0){pc=k+1;continue;}}pc++;
  switch(e.type){
   case 33:{const txt=texts.get(a[0]-1);   /* scripts number their texts from 1 (Meet Theros' 1 and 2 are the dock greeting and his question; every map checked, 31 Dec) */if(!txt){log('  text #'+a[0]+' missing');break;}if(/~[("]/.test(txt)){pending=txt;log('  question #'+a[0]);}else{await say(textPart(txt,0));log('  says #'+a[0]);}break;}
   case 34:{const ax=a[3]>2?2:a[3],v=a[1]<32768?a[1]:a[1]-65536;let n=0;   /* 34 id value speed axis: axis 0 slides along x, 1 along y, 2 moves up or down */
    const first=cubes.find(k=>k.id===a[0]),d=first?(ax===0?v/64-first.x0:ax===1?v/64-first.y0:v-first.z):0;
    for(const k of cubes)if(k.id===a[0]){if(ax===0)k.xTo=k.x0+d;else if(ax===1)k.yTo=k.y0+d;else k.zTo=k.z+d;k.speed=Math.min(600,Math.max(40,(a[2]||1)*10));if(k.fix&&ax!==2){k.x=k.xTo;k.y=k.yTo;redrawCube(k);}n++;}
    log('  block '+a[0]+' moves '+['along x','along y','up/down'][ax>2?2:ax]+' to '+v+(n?'':' (no such block)'));break;}
   case 19:case 20:{const d=doors[a[0]]||(doors[a[0]]={s:0});d.s=e.type===19?3:0;doorNoise(a[0]);log('  door '+cell(a[0])+(d.s?' opens':' shuts'));break;}
   case 21:case 22:{const d=doors[a[0]]||(doors[a[0]]={s:0});d.locked=e.type===21;log('  door '+cell(a[0])+(d.locked?' locked':' unlocked'));break;}
   case 10:{const [x,y,z]=a;if(x<64&&y<64){M.L.fZ[y*64+x]=z;worldDirty=true;log('  floor '+x+','+y+' to '+z);}break;}
   case 72:{const dir=a[0]&7,str=a[2]<32768?a[2]:a[2]-65536,x=varArg(a[3]),y=varArg(a[4]),[dx,dy]=DIRS[dir];   /* 72 dir repeat strength x y: a current or a shove */
    if(a[1]>0)currents.set(x+','+y,{dx,dy,n:str});else if(!busy)tryMove(dx*str/64,dy*str/64);
    log('  '+(a[1]>0?'current':'shove')+' '+['north','north-east','east','south-east','south','south-west','west','north-west'][dir]+' '+str+(a[1]>0?' on '+x+','+y:''));break;}
   case 67:{wade=Math.max(0,50-(a[1]&255));log('  in water: eye '+(a[1]&255)+' above the surface');break;}   /* 67 ? eye: how high the party's eyes stay (50 is normal, smaller is deeper); the first number is not known yet */
   case 66:wade=0;log('  out of the water');break;
   case 70:{const x=a[0]&255,y=a[0]>>8,n=a[1]&255,p=n===1?'u':n===2?'t':null;   /* 70 square layer: remove a slab face (1 underside, 2 top): weak floors and pit traps */
    if(p&&x<64&&y<64){const i=id(x,y);M.L[p+'Pic'][i]=0;M.L[p+'Z'][i]=0;worldDirty=true;log('  '+(n===1?'slab underside':'slab top')+' at '+x+','+y+' gone');}else log('  (not done yet) layer '+n+' at '+x+','+y);break;}
   case 11:{const x=varArg(a[0]),y=varArg(a[1]),p=(a[2]&255)===1?'n':'w';   /* 11 x y edge front back bottom: put a wall there (its height is the picture's) */
    if(x<64&&y<64){const i=id(x,y),t=wallTex(a[3]||a[4]);M.L[p+'A'][i]=a[3];M.L[p+'B'][i]=a[4];M.L[p+'Z'][i]=a[5];M.L[p+'H'][i]=t?t.userData.h:96;M.L[p+'Off'][i]=0;worldDirty=true;
     log('  wall '+x+','+y+' '+(p==='n'?'north':'west')+' becomes picture '+a[3]+(a[4]!==a[3]?'/'+a[4]:''));}break;}
   case 2:{const d=doors[a[0]]||(doors[a[0]]={s:0});d.s=d.s?0:3;doorNoise(a[0]);log('  door '+cell(a[0])+(d.s?' opens':' shuts'));break;}   /* 2 square: work the door */
   case 3:{const d=doors[a[0]]||(doors[a[0]]={s:0});d.locked=!d.locked;log('  door '+cell(a[0])+(d.locked?' locked':' unlocked'));break;}   /* 3 square: lock or unlock it */
   case 9:{const d=a[2]<32768?a[2]:a[2]-65536;if(slideWall(a[0],a[1],d,a[3],a[4]))log('  wall '+a[0]+','+a[1]+' '+(a[3]===1?'north':'west')+' slides '+(d>0?'up ':'down ')+Math.abs(d)+(a[4]?'':' at once'));break;}   /* 9 x y distance edge speed */
   case 12:{const x=a[0]&255,y=a[0]>>8,p=(a[1]&255)===1?'n':'w';if(x<64&&y<64){const k=id(x,y);M.L[p+'H'][k]=0;M.L[p+'A'][k]=0;M.L[p+'B'][k]=0;worldDirty=true;   /* the program clears the wall's pictures (0x15919) */log('  wall '+x+','+y+' '+(p==='n'?'north':'west')+' removed');}break;}   /* 12 square edge */
   case 82:{const n=varArg(a[0]),pic=a[1];let k=0;   /* 82 block picture: the block's sides showing this picture switch to the next one, and back */
    for(const c of cubes)if(c.id===n){let ch=false;c.sides=c.sides.map(v=>v===pic?(ch=true,pic+1):v===pic+1?(ch=true,pic):v);if(ch){redrawCube(c);k++;}}
    log('  block '+n+' picture '+pic+(k?' switched':' (no change)'));break;}
   case 28:{const g=setGroup(a);log('  light group '+g+': '+['steady','blink','pulse','random blink','flicker','steady'][lgs[g].type]+' '+lgs[g].lo+' to '+lgs[g].hi);break;}
   case 1:await new Promise(r=>setTimeout(r,Math.min(2000,a[0]*14)));break;   /* a short wait */
   case 78:{const txt=slug(a[0]);if(HUD&&!LAB){
    /* Rabblings (Subtitles on): the words show while the line is spoken, and moving on stops the voice. Classic: the CD version speaks with no words */
    if(txt&&HOW.get('subtitles')&&sndOn&&OPT.voice!==false){const v=sayVoice(a[0]);await say(txt);cancelVoice(v.q);await Promise.race([v,wait(50)]);log('  speaks line '+a[0]+': '+txt);break;}
    if(txt)journal.push(txt);const heard=await heardVoice(a[0]);if(!heard&&txt)await say(txt);log('  speaks line '+a[0]+(txt?': '+txt:''));break;}sayVoice(a[0]);if(txt){await say(txt);log('  speaks line '+a[0]);}break;}
   case 94:case 13:break;
   case 14:{if(a[0]>=32768){const v=vars[65536-a[0]]||0,k=jump(v);if(k>=0)pc=k+1;break;}const k=jump(a[0]);if(bud.stop)return;if(k>=0)pc=k+1;break;}   /* no such mark: on with the next command (0x37042). 14 -v: go to the mark numbered by flag v, or carry on */
   case 80:break;
   case 59:{await openStore(a[0]);log('  shop '+a[0]);break;}   /* 59 n: open shop n (stores.yaml) */
   case 55:{/* 55 n: play film n (2.SMK is the ending) */if(HUD&&!LAB){busy=true;await playFilm(a[0]);busy=false;}log('  film '+a[0]);break;}
   case 26:{/* 26: the game is won: after the ending film, back to the main menu */log('  the end');if(HUD&&!LAB)backToMenu();return;}
   case 84:{/* 84 n: companion n leaves the party */const c=(RULES.companions||[]).find(x=>x.number===a[0]);const k=c?party.findIndex(p=>p.name===c.name):-1;if(k>=0){party.splice(k,1);hudState.active=Math.min(hudState.active|0,party.length-1);toast(c.name+' leaves the party.');}log('  companion '+a[0]+' leaves');break;}
   case 4:{/* 4: healing water: 128 = health and mana; 129 with 65535 in the second place = mana, in the third = health */const all=a[0]===128,mp=all||a[1]===65535,hp=all||a[2]===65535;
    for(const m of party)if(m.hp>0){if(hp)m.hp=m.max;if(mp)m.mp=m.mmax;}toast(hp&&mp?'The party is restored.':hp?'The party is healed.':'The party feels its mana return.');log('  healing water');break;}
   case 90:{/* 90 129,skill,points: a book teaches a skill (the program's skill order) to whoever reads it */const sk=(RULES.characters.skills||[])[a[1]];const m=party[hudState.active|0]||party[0];
    if(sk&&m){m.skills[sk.id]=(m.skills[sk.id]|0)+a[2];m.weapon=CB.skill(m,CB.weaponSkill(m));toast(m.name.split(' ')[0]+' learns '+sk.name+' (+'+a[2]+').');}log('  book: '+(sk?sk.name:a[1])+' +'+a[2]);break;}
   case 92:{/* 92 x,y: the object standing on that square is taken away (MAIN.EXE 0x4749c; Theros after joining or being refused) */const k=mapNo+':'+a[0]+','+a[1];gone.add(k);
    if(world)for(const o of [...world.children])if(o.userData&&o.userData.thing&&(o.userData.thing.person||o.userData.thing.tag==='OBJ')&&Math.floor(o.userData.thing.x)===a[0]&&Math.floor(o.userData.thing.y)===a[1]){world.remove(o);log('  '+(o.userData.thing.pic||'object')+' leaves');break;}break;}   /* the program takes away the first object on that square (0x4749c) */
   case 81:{const n=varArg(a[0]),L=labelOf(n);   /* a negative number: the label held in that flag (BOWELS2's boiler 'description' walls jump to label = flag 207, the boiler's state) */if(L&&depth<6){log('  runs shared script "'+L.t.name+'"');await runEvents(L.t,L.i+1,depth+1,bud);}else log('  shared script '+n+' not found');return;}   /* 81 n is a jump, not a call: the script with label n runs from there and this one stops (MAIN.EXE 0x3705a clears its resume point; Bert's bridge talk ran on into the other answers, 31 Dec) */
   case 50:{const v=a[2]===1?(vars[a[1]]||0):a[1];if(a[0]>0&&a[0]<251){vars[a[0]]=v;log('  set '+a[0]+' = '+v);}break;}   /* 50 flag value [1 = take the value of flag "value"] */
   case 73:case 74:{const n=a[0];if(n>0&&n<251){vars[n]=((vars[n]||0)+(e.type===73?1:-1))<<16>>16;log('  flag '+n+(e.type===73?' + 1':' - 1')+' = '+vars[n]);}break;}
   case 25:{const x=a[0]+.5,y=a[1]+.5,map=a[3],ang=a[4];log('  move to '+a[0]+','+a[1]+(map?' on map '+map:''));
    if(map&&map!==mapNo){await loadMap(map,x,y,angOf(ang),false,a[2]);return;}if(ang<65535)P.yaw=angOf(ang);if(P.sq){const [ox,oy]=P.sq.split(',').map(Number);leftSquare(ox,oy);}P.jump=undefined;P.x=x;P.y=y;P.z=a[2];P.z=floorAt(x,y)??a[2];P.sq=Math.floor(x)+','+Math.floor(y);break;}
   case 53:{const m=party.find(q=>q&&q.hp>0)||party[0];if(m)m.gold=(m.gold|0)+a[0];toast('You find '+a[0]+' gold.');log('  gold +'+a[0]);break;}   /* into the party's purse (MAIN.EXE 0x37417 adds it to 0xa6bcc). Until 2 Jan it was only said, never given */
   case 52:{/* 52 n: item n goes into the active character's pouches */const it=(RULES&&RULES.items||[]).find(i=>i.num===a[0]);const m=party[hudState.active|0]&&party[hudState.active|0].hp>0?party[hudState.active|0]:party.find(q=>q.hp>0);
    if(it&&m){m.pack=m.pack||[];const k=m.pack.indexOf(null);if(k>=0)m.pack[k]=it.id;else m.pack.push(it.id);toast(m.name.split(' ')[0]+' receives '+it.name+'.');}else toast('You receive an item.');log('  item #'+a[0]+(it?' '+it.name:''));break;}
   case 62:{giveExp(a[0]);log('  experience +'+a[0]+' each');break;}
   case 83:{/* 83 n: companion number n (party.yaml) joins, if there is room (six at most) */const c=(RULES&&RULES.companions||[]).find(x=>x.number===a[0]);
    if(!c){log('  companion '+a[0]+' not known');break;}if(party.some(p=>p.name===c.name))break;if(party.length>=6){toast('Your party is full.');log('  party full: '+c.name+' stays');break;}
    const m=member(c);m.weapon=CB.skill(m,CB.weaponSkill(m));party.push(m);drawParty&&drawParty();toast(c.name+' joins the party.');log('  '+c.name+' joins the party');break;}
   case 15:{const type=varArg(a[0]),x=a[1]&255,y=a[1]>>8,nm=x<64&&y<64?spawnMonster(type,x,y,a[2]):null;log('  '+(nm?nm+' appears at '+x+','+y:'creature '+type+' could not appear'+(spawned>=50?' (50 already)':'')));break;}   /* 15 type square height ... */
   case 29:playSound(a[0]);log('  sound '+a[0]);break;   /* 29 n: play SOUND/n.MEL */
   case 86:stopSound(a[0]);log('  sound '+a[0]+' stops');break;   /* 86 n: stop a looping sound */
   case 68:break;   /* screen refresh: not needed */
   case 93:{/* 93 copy an object: the first object of kind a0 is copied to square a1,a2 at height a3, a4/a5 sixty-fourths into the
      square (a negative number is read from that flag); the original keeps at most 41 objects (MAIN.EXE 0x4763d). (ours) the copy
      is not kept when the map is left. */
    const v=k=>{const n=a[k]|0;return n<0||n>=32768?TSTriggers.flag(n,worldView()):n;},kind=v(0);const spr=world?world.children.filter(o=>o.isSprite&&o.userData.thing&&o.userData.thing.tag==='OBJ'):[],src=spr.find(o=>o.userData.thing.kind===kind)||spr.find(o=>o.userData.thing.marker!==undefined&&OT.byName.get(o.userData.thing.marker.toLowerCase())===kind);   /* the object whose record kind is a0 (GRAYMT_1's kind 52 is npctroll, parked at 21,0 for Bert's scene; the picture number is not it: Theros' picture is 52, 31 Dec) */
    if(src){const ud=src.userData;src.userData={};const sp=src.clone();src.userData=ud;   /* a thing now links to its scripts, which link back: not copied by clone */
    sp.material=litMat(new THREE.SpriteMaterial({map:src.material.map,alphaTest:.5,fog:true}),thingLight(v(1),v(2)));const t=Object.assign({},src.userData.thing,{x:v(1)+v(4)/64,y:v(2)+v(5)/64,z:v(3),trigs:undefined});sp.userData={thing:t};
     sp.position.set(t.x,Y(t.z)+src.scale.y/2,t.y);world.add(sp);log('  copies '+(t.pic||'object')+' to '+t.x.toFixed(2)+','+t.y.toFixed(2));}
    else{/* none of that kind on the map: THUNDER.GLB's GOBJ record of that kind (review 31 Dec: RADIANT2's 93 56 is Ashak, GOBJ kind 56
      'ashak01', whom text 12 has standing there after the mirror breaks; the map has no kind-56 object) */
     const ty=OT.byKind&&OT.byKind.get(kind),tx=ty&&spriteTex(ty.pic);
     if(tx&&world){const sp=V.sprite(tx,{material:litMat(new THREE.SpriteMaterial({map:tx,alphaTest:.5,fog:true}),thingLight(v(1),v(2)))});const w=tx.userData.w/128,h=tx.userData.h/128;sp.scale.set(w,h,1);
      const t={tag:'OBJ',kind,gi:ty.id,pic:ty.pic,x:v(1)+v(4)/64,y:v(2)+v(5)/64,z:v(3)};sp.userData={thing:t};sp.position.set(t.x,Y(t.z)+h/2,t.y);world.add(sp);log('  copies '+ty.pic+' (base object) to '+t.x.toFixed(2)+','+t.y.toFixed(2));}
     else log('  no object of kind '+v(0)+' to copy');}break;}
   case 6:{/* 6 hurt the party by nearness (MAIN.EXE 0x5e87c): a0 who (128 all six, 129 the active one, 0..6 that place), a2 reach,
      a3 added, a5,a6 the square; d = the larger of the party's square distances from it; when reach > d, (reach-d) six-sided dice
      plus a3 go to each one hurt (0x68a05, which plays sound 4). A negative a5/a6 is read from that flag. */
    const fl=n=>n<0||n>=32768?TSTriggers.flag(n,worldView()):n,sx=fl(a[5]|0),sy=fl(a[6]|0),d=Math.max(Math.abs(sx-Math.floor(P.x)),Math.abs(sy-Math.floor(P.y)));
    const reach=fl(a[2]|0);if(reach>d){const n=reach-d;let dmg=a[3]|0;for(let i=0;i<n;i++)dmg+=roll(1,6);const who=a[0]===128?party:a[0]===129?[party[hudState.active|0]]:[party[a[0]]];let any=false;
     for(const m of who)if(m&&m.hp>0&&!GOD){m.hp=Math.max(0,m.hp-dmg);if(m.hp<=0){m.cond={};m.condBy={};}any=true;}if(any)playSound(4);drawParty();log('  hurts for '+dmg);
     if(party.every(m=>m.hp<=0))partyFalls();}break;}
   case 38:{/* 38 change a wall's flats (0x27bdf): a0 its square (x low byte, y high), a1 low byte the edge (as event 12), high byte the
      new setting; the program takes the wall away (0x15919) and puts it back with that setting (0x1555a). (ours) what the setting
      changes is not read yet; the two uses are "open the wall" (RADIANT2), so a setting of 1 leaves the wall open */
    const x=a[0]&255,y=a[0]>>8,p=(a[1]&255)===1?'n':'w';if(x<64&&y<64&&(a[1]>>8)){const k=id(x,y);M.L[p+'H'][k]=0;M.L[p+'A'][k]=0;M.L[p+'B'][k]=0;worldDirty=true;log('  wall '+x+','+y+' opened');}break;}
   case 91:break;   /* 91 does nothing in the program (its switch entry goes straight on, MAIN.EXE 0x371b0) */
   case 7:{/* 7 kind amount: every creature of that kind gains (or, below 0, loses) health, up to its most; one brought to 0 dies
      (0x46110) */const ty=a[0],n=sw16(a[1]);let k=0;for(const f of foes){if(f.kind!==ty||f.state==='dead'||f.state==='dying')continue;
     f.hp=Math.min(f.max,f.hp+n);if(f.hp<=0){f.hp=0;f.state='dying';f.t=0;}k++;}log('  creatures of kind '+ty+(n<0?' lose ':' gain ')+Math.abs(n)+' health ('+k+')');break;}
   case 8:{/* 8 0 kind: the first creature of that kind (any kind for 0) dies; with anything but 0 first, nothing happens (0x4625a) */
    if(a[0]===0){const f=foes.find(f=>(a[1]===0||f.kind===a[1])&&f.state!=='dead'&&f.state!=='dying');if(f){f.hp=0;f.state='dying';f.t=0;log('  '+f.name+' dies');}}break;}
   case 17:{/* 17 state kind: every creature of that kind is put in that state (0x303c6); 4 is dying. (ours) the other states are
      not read yet, so only 4 is done */const st=a[0]&255,ty=a[1]&255;let k=0;
    for(const f of foes){if(f.kind!==ty||f.state==='dead')continue;if(st===4&&f.state!=='dying'){f.hp=0;f.state='dying';f.t=0;k++;}}log('  creatures of kind '+ty+' put in state '+st+' ('+k+')');break;}
   case 57:{/* 57 _ spell who power: a script casts a spell on the party (0x4f8eb): its picture over each one it is cast on (128
      everyone standing, 129 the active character, or a place in the party). (ours) the spell's effect on them is not done yet */
    const SPN=[0,1,2,3,4,5,6,7,8,8,8,9,9,10,11,11,11,12,13,14,15,16,17,18],sp=(RULES.spells||[])[SPN[a[1]&255]];const who=a[2];
    const list=who===128?party.map((m,i)=>i).filter(i=>party[i].hp>0):who===129?[hudState.active|0]:[who];
    const pic=sp&&(RULES.combat.spell_pictures||{})[sp.id];log('  a script casts '+(sp?sp.name:'spell '+a[1]));
    if(pic&&OPT.anim)for(const i of list)if(party[i])await playOverlay(pic,RULES.combat.picture_rate,pic==='SMLTWINK'?[48+35*i,163]:null,false,sp.id);break;}
   case 16:{/* 16 kind: every creature of that kind leaves the map, with no experience (0x45d65) */const ty=varArg(a[0]);let k=0;
    for(const f of foes)if(f.kind===ty&&f.state!=='dead'){f.hp=0;f.state='dead';if(f.sp)f.sp.visible=false;k++;}log('  creatures of kind '+ty+' leave ('+k+')');break;}
   case 76:{/* 76 item: the item is taken from the pointer, or else from the first pouch holding one (0x3e797) */const num=varArg(a[0]);
    if(held&&held.num===num){held=null;log('  item #'+num+' taken from the hand');break;}
    let done=false;for(const m of party){if(done||!m)break;const k=(m.pack||[]).findIndex(id=>id&&itemNum(id)===num);if(k>=0){m.pack[k]=null;done=true;}}
    log('  item #'+num+(done?' taken':' not carried'));break;}
   case 89:{/* 89 kind picture: things showing data picture n switch to the next one (n+1), and back (0x47830) */const n=a[1],L=dat.lumps;let k=0;
    if(world)for(const o of world.children){const t=o.userData&&o.userData.thing;if(!t||!t.pic||t.tag==='ITEM')continue;const i=L.findIndex(l=>l.name.toLowerCase()===t.pic.toLowerCase());
     const to=i===n?n+1:i===n+1?n:-1;if(to<0||!L[to])continue;const tx=spriteTex(L[to].name);if(!tx)continue;t.pic=L[to].name;o.material.map=tx;o.material.needsUpdate=true;k++;}
    log('  picture '+n+(k?' switched on '+k+' thing'+(k>1?'s':''):' (nothing shows it)'));break;}
   case 71:{/* 71 x y z missile-and-heading dice-and-bonus kind: a trap shoots (0x4f6d9). Positions are 64 to a square, the
      heading 0-255 as the party's; on reaching the party it hits one person standing for (dice)d6 + bonus of that kind, less
      armour (0x4f619). (ours) its speed: 6 squares a second, until we measure the original */
    const x=((a[0]&65535)+16)/64,y=((a[1]&65535)+16)/64,z=a[2],mi=a[3]&255,hd=(a[3]>>8)&255,dice=a[4]&255,bonus=(a[4]>>8)<<24>>24,kind=a[5]&255;
    const name=['firebl1','ice1','light1','acidarr0','mgcmiss0','psndart'][mi]||'firebl1';launchTrap({x,y,z,yaw:angOf(hd),name,dice,bonus,kind});log('  a trap fires '+name+' from '+x.toFixed(1)+','+y.toFixed(1));break;}
   default:log('  (not done yet) event '+e.type+' ['+a.filter((v,i)=>v||i<2).slice(0,6).join(',')+']');}}
 if(pending&&gen===g&&depth<20){const k=await ask();if(k>=0&&gen===g)await runEvents(t,k+1,depth+1,bud);}}
/* each map keeps what happened on it while the party is away, as the original keeps a TEMP\LEVEL*.DAT for every map it has
   visited and copies them into a saved game: finished triggers, doors, moved blocks, walls and floors changed by scripts, and the
   creatures killed there */
const mapMem={};
/* flags 1-199 belong to the map (the program saves these 400 bytes with each map and clears them for a new one, 0x31a3c, 0x42bcf, 0x43001); 200-250 go with the party */
const LOCAL_FLAGS=200;
function mapFlags(no){for(const k in vars)if(+k<LOCAL_FLAGS)delete vars[k];const m=mapMem[no];if(m&&m.flags)Object.assign(vars,m.flags);}
const doorNoise=k=>{const d=doorObjs.find(d=>d.key===k),st=doors[k];if(d&&st)playSound(st.s===3?d.t.sndOpen:d.t.sndShut,atDoor(d));};
function rememberMap(){if(!M||!mapNo||!M.L0)return;const L=M.L,E=[];for(const k in M.L0){const a=L[k],b=M.L0[k];for(let i=0;i<a.length;i++)if(a[i]!==b[i])E.push([k,i,a[i]]);}
 const V={};for(const k in vars)if(+k<LOCAL_FLAGS)V[k]=vars[k];const D={};for(const k in doors){const d=doors[k];D[k]={s:d.s|0,locked:!!d.locked};}
 mapMem[mapNo]={trig:trig.map(t=>t.s&&t.s.done?'d':''),doors:D,flags:V,edits:E,cubes:cubes.map(c=>[c.xTo,c.yTo,c.zTo]),dead:foes.slice(0,foes.born|0).map((f,i)=>f.hp<=0||f.state==='dead'?i:-1).filter(i=>i>=0)};}
/* before the map is built: the changed walls and floors */
function restoreEditsFor(no){M.L0={};for(const k in M.L)if(M.L[k]&&M.L[k].length)M.L0[k]=M.L[k].slice();const m=mapMem[no];if(!m)return;for(const [k,i,v] of m.edits||[])if(M.L[k])M.L[k][i]=v;}
/* after it is built: doors, blocks and the dead */
function restoreMap(){const m=mapMem[mapNo];if(!m)return;Object.assign(doors,JSON.parse(JSON.stringify(m.doors||{})));
 (m.cubes||[]).forEach((v,i)=>{const c=cubes[i];if(!c||!v)return;c.x=c.xTo=v[0];c.y=c.yTo=v[1];c.zNow=c.zTo=v[2];if(c.fix)redrawCube(c);else if(c.mesh)c.mesh.position.set(c.x-c.x0,Y(c.zNow),c.y-c.y0);});
 for(const i of m.dead||[]){const f=foes[i];if(!f)continue;f.hp=0;f.state='dead';if(f.sp)f.sp.visible=false;}}
/* each trigger's running state; the shared ones (named by event 80, kept on square 63,63) only run when another calls them */
function initTriggers(){const mem=mapMem[mapNo]&&mapMem[mapNo].trig;trig.forEach((t,i)=>{t.s={run:false,done:false,here:false,click:0,cx:-1,cy:-1,held:null,block:null};
  t.shared=!t.owner&&(t.events.some(e=>e.type===80)||(t.x===63&&t.y===63));   /* a thing's own script runs whole when it is clicked (0x3ade1) */if(mem&&mem[i]==='d')t.s.done=true;});}
/* one trigger (MAIN.EXE 0x368bf): its conditions in order; all met, its events from the start; one failing with an else mark,
   its events from that mark. Testing uses up the clicks it waited for. When its events end, a trigger that may fire again (file
   bit 8) rests until the party steps off its square; any other is finished for good (0x37758). */
async function fire(t){const s=t.s;if(s.run||s.done||t.shared)return false;let r={ok:true,mark:0};
 if(t.conds.length){r=TSTriggers.check(t,worldView());s.click=0;s.held=null;}
 let from=r.ok?0:-1;if(!r.ok&&r.mark){const k=t.events.findIndex(e=>e.type===13&&(e.a[0]&255)===r.mark);if(k>=0)from=k+1;}
 if(from<0)return false;s.run=true;const g=gen;log('▶ '+t.name+' ('+t.x+','+t.y+')'+(from?' from mark '+r.mark:''));
 try{await runEvents(t,from,0);}finally{s.run=false;}if(gen!==g)return true;
 /* resting only while the party still stands here: if the events moved it, the program clears the mark on its next pass (0x36a85) */
 if(t.flags&8){if(Math.floor(P.x)===t.x&&Math.floor(P.y)===t.y)s.here=true;}else s.done=true;return true;}
/* the triggers of one square, in order (0x36b16): those finished are skipped, and those that have run while the party stood here */
let sweeping=false;
async function sweep(x,y){if(sweeping||busy||(fight&&fight.classic))return;sweeping=true;const g=gen;
 const onIt=Math.floor(P.x)===x&&Math.floor(P.y)===y;
 try{for(const t of trig){if(t.x!==x||t.y!==y||t.s.done||t.s.here||t.owner)continue;if(!onIt&&!(t.s.click&&t.conds.some(c=>(c.type>=4&&c.type<=17)||c.type===23||c.type===25||c.type===37||c.type===40)))continue;   /* a square the party is not on: only the scripts that got the click and wait for one (the lift's 'Closing Doors' shut its gate the moment it was opened, 31 Dec) */   /* a thing's own script is not on the map grid: it runs only when the thing is clicked */if(busy||gen!==g)break;if(onIt&&(Math.floor(P.x)!==x||Math.floor(P.y)!==y))break;await fire(t);}}finally{sweeping=false;}}   /* the party moved away: the rest wait for its return */
/* stepping off a square lets its repeatable triggers run again next time (0x36a85) */
function leftSquare(x,y){for(const t of trig)if(t.x===x&&t.y===y)t.s.here=false;}
/* a click on the world (0x3acd0): the clicked thing's square gets the mark for what was clicked, with the item on the pointer,
   and its triggers are tried at once */
async function clickOn(x,y,what,o){o=o||{};const bit=TSTriggers.CLICK[what]|0;clicked.block=o.block!=null?o.block:clicked.block;const only=o.thing&&o.thing.trigs&&o.thing.trigs.length?o.thing.trigs:null;
 const sq=true;   /* (review 31 Dec) picking up an item marks the square's scripts too: 0x3b14f calls 0x3b2f1(3), which marks every script on the item's square with the item bit (type 0x0c, 0x3b5e3) before 0x3b154 runs the item's own; KEEP3's crystals (flag 201), TROLLCAV's katana ambush and five more wait on it */
 for(const t of trig)if((only&&only.includes(t)||sq&&t.x===x&&t.y===y&&!t.owner)&&!t.s.done){   /* the square's own scripts get the click too */t.s.here=false;t.s.click|=bit;t.s.cx=x;t.s.cy=y;t.s.held=held?held.num:null;if(o.block!=null)t.s.block=o.block;}
 log('  you click '+what+' at '+x+','+y+(held?' holding '+held.id:''));
 if(only&&!(sweeping||busy||(fight&&fight.classic))){sweeping=true;try{for(const t of only)if(!t.s.done)await fire(t);}finally{sweeping=false;}}   /* MAIN.EXE 0x3ade1 runs the clicked thing's script itself, then the square's */
 await sweep(x,y);}
/* items lying on the ground: Use picks up the nearest one in front of you; it goes into the party's pack.
   Picked items stay picked while you play (no saved games yet). */
let itemSprites=[];const picked=new Set(),pack=[],gone=new Set(),drops=[];   /* drops: what dying creatures let fall, {map,kind,x,y,z,pic,name}, kept in saves */   /* gone: people who have left their place (event 92), by map:x,y */
/* chests stay where they are (opening them comes later) and never take Use from doors, levers or scripts nearby;
   chest armour and chest keys are ordinary items */
const isChest=t=>/^trunk/i.test(t.pic||'')||/^((Cheap|Basic|Weapon|Medicine|Armor|Scroll|Potion|Shield|Treasure) Chest|Chest of Gold)$/i.test(t.name||'');
const itemKey=t=>mapNo+':'+t.x.toFixed(2)+','+t.y.toFixed(2)+':'+t.name;
function pickUp(only){const dx=-Math.sin(P.yaw),dy=-Math.cos(P.yaw);let best=null,bd=1e9;
 for(const sp of itemSprites){if(only&&sp!==only)continue;const t=sp.userData.thing;if(isChest(t))continue;const ox=t.x-P.x,oy=t.y-P.y,d=Math.hypot(ox,oy);if(d>(only?1.6:1.35)||Math.abs(t.z-P.z)>96)continue;
  if(!only&&d>.35&&(ox*dx+oy*dy)/d<.35)continue;if(d<bd){bd=d;best=sp;}}
 if(!best)return false;const t=best.userData.thing;picked.add(itemKey(t));pack.push(t.name||'something');{/* into the pouches of the active character, or the first one standing */const it=CB&&(RULES.items||[]).find(i=>i.num===t.kind);const m=party[hudState.active|0]&&party[hudState.active|0].hp>0?party[hudState.active|0]:party.find(q=>q.hp>0);if(it&&m){m.pack=m.pack||[];const k=m.pack.indexOf(null);if(k>=0)m.pack[k]=it.id;else m.pack.push(it.id);}}world.remove(best);best.material.dispose();
 itemSprites=itemSprites.filter(x=>x!==best);toast('Picked up: '+(t.name||'something')+'.');log('  picked up '+(t.name||'?'));return t;}
/* Use: the original clicks on what it shows; we use what is in front of the party (ours: the reach of one square). What it is decides
   the click's mark (MAIN.EXE 0x3acd0): an item on the floor (picked up), a block, a door, a thing or person, the wall in front (its
   square's north edge or its west edge give different marks), else the floor in front and under the party. */
function thingInFront(){const dx=-Math.sin(P.yaw),dy=-Math.cos(P.yaw);let best=null,bd=1e9;if(!world)return null;
 for(const o of world.children){const t=o.userData&&o.userData.thing;if(!t||t.tag==='ITEM'||(t.tag!=='OBJ'&&!t.person))continue;const ox=t.x-P.x,oy=t.y-P.y,d=Math.hypot(ox,oy);
  if(d>1.35||Math.abs(t.z-P.z)>96||(d>.35&&(ox*dx+oy*dy)/d<.5))continue;if(d<bd){bd=d;best=t;}}return best;}
/* chests (THUNDER.GLB item kind 14, read into items.yaml as chest:): up to eight things inside, each a set item or one of a kind
   at random, and gold. Opening one gives the gold and the things to the active character (or the first one standing) and shows it
   open. (ours) how the original shows a chest's contents is still to lay beside it (it may open a panel to take things from);
   a random thing is one of that kind sold in shops; a chest stays open and empty once opened */
/* the thing under the pointer in the view, if it is an item or chest within reach (MAIN.EXE: the cursor turns to the grabbing
   hand over such a thing, SHAPE/MOUSE picture 9; the sword, picture 0, elsewhere in the view) */
const RAY=new THREE.Raycaster();
/* the creature under the pointer (any distance it can be seen at) */
function foeAt(x,y){if(!camera)return null;const V=VIEW,nx=(x-V[0])/V[2]*2-1,ny=-((y-V[1])/V[3]*2-1);if(Math.abs(nx)>1||Math.abs(ny)>1)return null;
 const live=foes.filter(f=>f.sp&&f.state!=='dead'&&f.state!=='dying'&&f.sp.visible&&canSee(f,99));RAY.setFromCamera({x:nx,y:ny},camera);RAY.camera=camera;
 const hit=RAY.intersectObjects(live.map(f=>f.sp),false)[0];return hit?live.find(f=>f.sp===hit.object):null;}
/* right-click on a creature (MAIN.EXE 0x6be1d -> 0x46979): what the party knows of it goes by the best Xenology among the party
   (0x6718e, skill 16). Under 10 its name; 10 its hit points; 50 its armour against each kind of damage (100 or more: immune),
   two to a line; 75 its attacks, "Does n to m of <kind> damage" with n = dice+bonus (at least 1) and m = 6 x dice + bonus;
   100 its special abilities (not shown yet: ours). Lines start 20 in from the view's left edge; the program's ~w tabs are from the edge itself (checked against DOSBox). */
const DMGN=['impale','blunt','cutting','fire','cold','death','electricty','acid','poison'];
function foeInfo(f){const lv=Math.max(0,...party.filter(m=>m.hp>0).map(m=>CB?CB.skill(m,'xenology')|0:(m.skills&&m.skills.xenology|0)));
 const L=[],F=f.fight||{};L.push(lv>=10?[[0,f.name],[120,'hitpoints'],[175,': '+Math.max(0,f.hp|0)+'/'+(f.max|0)]]:[[0,f.name]]);
 if(lv>=50){const A=F.armour||Array(9).fill(0);for(let k=0;k<9;k+=2){const row=[];for(const [j,x0,x1] of [[k,0,120],[k+1,140,260]]){if(j>8)continue;
   row.push(A[j]>=100?[x0,'immune to '+DMGN[j]+' damage']:[x0,DMGN[j]+' armor'],...(A[j]>=100?[]:[[x1,': '+A[j]]]));}L.push(row);}}
 if(lv>=75)(F.hands||[]).forEach((h,a)=>{if(!(h.blows>0))return;L.push([[0,a?'Secondary Attack :':'Primary Attack :']]);
   for(let j=0;j<9;j++){const n=h.dice[j]|0,b=h.bonus[j]|0;if(!n&&!b)continue;L.push([[8,'Does '+Math.max(1,n+b)+' to '+(n*6+b)+' of '+DMGN[j]+' damage.']]);}});
 hudState.info={lines:L,until:performance.now()+6000};log('  '+L.map(r=>r.map(c=>c[1]).join(' ')).join(' / '));}
function spriteAt(x,y){if(!camera||!itemSprites.length)return null;const V=VIEW,nx=(x-V[0])/V[2]*2-1,ny=-((y-V[1])/V[3]*2-1);if(Math.abs(nx)>1||Math.abs(ny)>1)return null;
 RAY.setFromCamera({x:nx,y:ny},camera);RAY.camera=camera;const hit=RAY.intersectObjects(itemSprites,false)[0];if(!hit)return null;const t=hit.object.userData.thing;
 return Math.hypot(t.x-P.x,t.y-P.y)<=1.6&&Math.abs(t.z-P.z)<=96?hit.object:null;}
let CUR=null;
function viewCursor(x,y){if(!CUR&&hudArt){const M=hudArt.shp('MOUSE'),url=f=>{if(!f)return '';const cv=document.createElement('canvas');cv.width=f.w*2;cv.height=f.h*2;const g=cv.getContext('2d'),im=g.createImageData(f.w*2,f.h*2);
   for(let j=0;j<f.h*2;j++)for(let i=0;i<f.w*2;i++){const v=f.px[(j>>1)*f.w+(i>>1)];if(!v)continue;const o=(j*f.w*2+i)*4;im.data[o]=hudArt.pal[v*3];im.data[o+1]=hudArt.pal[v*3+1];im.data[o+2]=hudArt.pal[v*3+2];im.data[o+3]=255;}
   g.putImageData(im,0,0);return cv.toDataURL();};const s=url(M[0]),h=url(M[9]),tg=url(M[11]);CUR={sword:s?'url('+s+') 0 0, default':'',hand:h?'url('+h+') 8 8, pointer':'pointer',target:tg?'url('+tg+') 15 15, crosshair':'crosshair'};}
 if(!CUR||busy||fight)return '';if(AIM)return CUR.target;return spriteAt(x,y)||usableAt(x,y)?CUR.hand:CUR.sword;}
/* the hand also over a door, gate, block or person within reach, as the original (gates, levers, the club wall: DOSBox, 1 Jan);
   the nearest thing on the line from the eye through the pointer, walls in front hiding what is behind them; kept a tenth of a second */
/* the program's reach (0x3b65f): the place on the map of what was clicked lies less than 128 (two squares) from the party both ways; a wall's
   place is the corner of its square, a floor's too. Ours had been 1.7 along the line, and for walls only the one straight ahead, within .8
   (the gems in GRAYMT_1's wall, 1 Jan; 396 tests in the 22 maps wait for a click on a wall or floor) */
const USE=new THREE.Raycaster(),REACH=2,inReach=(x,y)=>Math.abs(x-P.x)<REACH&&Math.abs(y-P.y)<REACH;let useAt={t:0,x:-1,y:-1,v:null};
const SURF={wall:[4,11],wall2:[5,12],flat:[6,13]};
/* does a script on this square wait for a click on that wall or floor? */
const surfWaits=(what,x,y)=>trig.some(t=>!t.s.done&&!t.owner&&t.x===x&&t.y===y&&(t.conds||[]).some(c=>SURF[what].includes(c.type)));
/* the wall or floor a line has met: a north edge is 'wall', a west edge 'wall2', each of the square south or east of it */
function surfAt(hit){const n=hit.face&&hit.face.normal;if(!n)return null;const q=hit.point;let what,x=Math.floor(q.x),y=Math.floor(q.z);
 if(Math.abs(n.y)>.5)what='flat';else if(Math.abs(n.z)>Math.abs(n.x)){what='wall';y=Math.round(q.z);if(Math.abs(q.z-y)>.02)return null;}else{what='wall2';x=Math.round(q.x);if(Math.abs(q.x-x)>.02)return null;}
 return inReach(x,y)&&surfWaits(what,x,y)?{surf:what,x,y}:null;}
function targetAt(x,y){if(!camera||!world)return null;const V=VIEW,nx=(x-V[0])/V[2]*2-1,ny=-((y-V[1])/V[3]*2-1);if(Math.abs(nx)>1||Math.abs(ny)>1)return null;
 const folk=world.children.filter(o=>o.isSprite&&o.visible&&o.userData.thing&&o.userData.thing.tag==='OBJ'&&((o.userData.thing.trigs&&o.userData.thing.trigs.length)||o.userData.thing.marker!==undefined)),blocks=cubes.filter(k=>k.mesh);
 USE.setFromCamera({x:nx,y:ny},camera);USE.camera=camera;USE.far=4;
 for(const hit of USE.intersectObjects([...world.children.filter(o=>o.isMesh),...(doorGroup?doorGroup.children:[]),...blocks.map(k=>k.mesh),...folk],true)){
  const up=[];for(let o=hit.object;o;o=o.parent)up.push(o);
  const d=doorObjs.find(d=>up.includes(d.mesh));if(d)return inReach(d.x,d.y)?{door:d}:null;
  const k=blocks.find(k=>up.includes(k.mesh));if(k)return blockWaits(k)&&(inReach(k.x,k.y)||hit.distance<1.7)?{block:k,at:hit.point}:null;
  if(folk.includes(hit.object)){const t=hit.object.userData.thing;return inReach(t.x,t.y)?{folk:hit.object}:null;}return surfAt(hit);}
 return null;}
/* does a script close by wait for a click on this block? (many plain blocks share the id 0) */
const blockWaits=k=>trig.some(t=>!t.s.done&&Math.abs(t.x+.5-k.x0-k.sx/2)<2.5&&Math.abs(t.y+.5-k.y0-k.sy/2)<2.5&&(t.conds||[]).some(c=>c.type===37&&c.a[0]===k.id||c.type===40&&c.a[1]===k.id));
function usableAt(x,y){const now=performance.now();if(!(now-useAt.t<100&&Math.abs(x-useAt.x)<3&&Math.abs(y-useAt.y)<3))useAt={t:now,x,y,v:targetAt(x,y)};return !!useAt.v&&!useAt.v.surf;}   /* no hand over a wall, as the original (the gem wall, DOSBox) */
/* a click uses what is under the pointer, as the program does (0x3acd0), not only what is straight ahead (the lift's lever) */
function useAtPointer(x,y){const g=targetAt(x,y);if(!g||busy)return false;
 if(g.door){useDoor(g.door);clickOn(g.door.sx,g.door.sy,'door',{thing:g.door.t});return true;}
 if(g.block){const q=blockSquare(g.block,Math.floor(g.at.x),Math.floor(g.at.z));usedCube=g.block.id;clickOn(q[0],q[1],'block',{block:g.block.id});return true;}
 if(g.surf){clickOn(g.x,g.y,g.surf);return true;}
 return false;}
function chestAhead(click){const dx=-Math.sin(P.yaw),dy=-Math.cos(P.yaw);let best=null,bd=1e9;
 for(const sp of itemSprites){const t=sp.userData.thing;if(!isChest(t))continue;const ox=t.x-P.x,oy=t.y-P.y,d=Math.hypot(ox,oy);if(d>1.6||Math.abs(t.z-P.z)>96)continue;
  if(!click&&d>.35&&(ox*dx+oy*dy)/d<.35)continue;if(click&&click!==sp)continue;if(d<bd){bd=d;best=sp;}}return best;}
function openChest(sp){const t=sp.userData.thing,key='open:'+itemKey(t);if(picked.has(key)){toast('The chest is empty.');return true;}
 const def=(RULES.items||[]).find(i=>i.num===t.kind),c=def&&def.chest;picked.add(key);
 const m=party[hudState.active|0]&&party[hudState.active|0].hp>0?party[hudState.active|0]:party.find(q=>q.hp>0);const got=[];
 if(c&&m){if(c.gold){m.gold=(m.gold|0)+c.gold;got.push(c.gold+' gold');}
  for(const id of c.contents||[]){let it;if(/^random /.test(id)){const k=id.slice(7),all=(RULES.items||[]).filter(i=>k==='any'||i.kind===k),shop=all.filter(i=>i.shops&&i.shops.length),pool=shop.length?shop:all;it=pool[Math.floor(Math.random()*pool.length)];}else it=(RULES.items||[]).find(i=>i.id===id);
   if(!it)continue;m.pack=m.pack||[];const s=m.pack.indexOf(null);if(s>=0)m.pack[s]=it.id;else m.pack.push(it.id);got.push(it.name);}}
 /* the program takes the chest out of the world once it is opened (0x4019c..: the thing's state set to 0 and removed) */
 picked.add(itemKey(t));world.remove(sp);{const k=itemSprites.indexOf(sp);if(k>=0)itemSprites.splice(k,1);}
 toast(got.length?(m?m.name.split(' ')[0]+' finds ':'Found ')+got.join(', ')+'.':'The chest is empty.');log('  opens '+(t.name||'a chest')+': '+(got.join(', ')||'nothing'));drawParty();
 clickOn(Math.floor(t.x),Math.floor(t.y),'item',{thing:t});return true;}
/* (review 31 Dec) the square a block click goes to: the block's own square first; if no script waiting for this block (conditions
   37 / 40) sits there, a square the block covers, then the square the click point fell in (13 of 660 such scripts sit beside
   their block: KEEP2 50,2, RADIANT1 5,13 / 5,15 / 46,25) */
function blockSquare(k,hx,hy){const wants=(x,y)=>trig.some(t=>t.x===x&&t.y===y&&!t.owner&&(t.conds||[]).some(c=>c.type===37&&c.a[0]===k.id||c.type===40&&c.a[1]===k.id));
 const c=[[Math.floor(k.x0),Math.floor(k.y0)]];for(let x=Math.floor(k.x0);x<Math.ceil(k.x0+k.sx);x++)for(let y=Math.floor(k.y0);y<Math.ceil(k.y0+k.sy);y++)c.push([x,y]);c.push([hx,hy]);
 for(let x=Math.floor(k.x0)-1;x<=Math.ceil(k.x0+k.sx);x++)for(let y=Math.floor(k.y0)-1;y<=Math.ceil(k.y0+k.sy);y++)c.push([x,y]);   /* then the squares round it */
 return c.find(([x,y])=>wants(x,y))||c[0];}
function useHere(click){if(busy)return;{const ch=chestAhead(click);if(ch){openChest(ch);return;}}const it=pickUp();if(it){clickOn(Math.floor(it.x),Math.floor(it.y),'item',{thing:it});return;}
 const sx=Math.floor(P.x),sy=Math.floor(P.y);usedCube=null;let best=1e9;const dx=-Math.sin(P.yaw),dy=-Math.cos(P.yaw),eye=P.z+EYE;
 let hit=null;for(const k of cubes){if(k.zNow>eye+40||k.zNow+k.h<P.z+16)continue;   /* (ours) only a block that rises above the knees: the lift cage's low rail took Use from its gate (GRAYMT_1 41,32, 31 Dec) */if(cubeAt(P.x,P.y,k)&&k.zNow+k.h<=P.z+STEP)continue;   /* not what you stand on */
  for(let d=.1;d<=1.4;d+=.05)if(cubeAt(P.x+dx*d,P.y+dy*d,k,.08)){if(d<best){best=d;usedCube=k.id;hit=blockSquare(k,Math.floor(P.x+dx*d),Math.floor(P.y+dy*d));}break;}}   /* the block's own square, where its scripts sit (the hit point on its near face falls in the square before it: Bert's club wall, 31 Dec) */
 if(usedCube!==null){clickOn(hit[0],hit[1],'block',{block:usedCube});return;}
 const fx=Math.floor(P.x+dx*.8),fy=Math.floor(P.y+dy*.8);
 {let dr=null;   /* a door on the edge in front of you */
  if(fx!==sx)dr=doorOn('w',Math.max(sx,fx),sy,1);if(!dr&&fy!==sy)dr=doorOn('n',sx,Math.max(sy,fy),1);
  if(!dr)dr=doorObjs.find(d=>d.mid&&Math.hypot(P.x-(d.edge==='w'?d.line:d.sx+.5),P.y-(d.edge==='n'?d.line:d.sy+.5))<1.6&&(d.edge==='w'?Math.sign(d.line-P.x)===Math.sign(dx):Math.sign(d.line-P.y)===Math.sign(dy)));   /* a door standing inside a square, ahead */
  if(!dr){const ox=P.x-sx,oy=P.y-sy;if(dy<-.5&&oy<.5)dr=doorOn('n',sx,sy,1);else if(dy>.5&&oy>.5)dr=doorOn('n',sx,sy+1,1);else if(dx<-.5&&ox<.5)dr=doorOn('w',sx,sy,1);else if(dx>.5&&ox>.5)dr=doorOn('w',sx+1,sy,1);}
  if(!dr){/* a square further on: the original opens a door from a square back (the gem door from 26.5,53.5, 31 Dec) */const x2=Math.floor(P.x+dx*1.5),y2=Math.floor(P.y+dy*1.5);
   if(Math.abs(dx)>=Math.abs(dy)&&x2!==fx)dr=doorOn('w',Math.max(fx,x2),fy,1);else if(Math.abs(dy)>Math.abs(dx)&&y2!==fy)dr=doorOn('n',fx,Math.max(fy,y2),1);
   if(dr&&((fx!==sx&&wallBetween(sx,sy,fx,sy))||(fy!==sy&&wallBetween(fx,sy,fx,fy))))dr=null;}   /* both edges on a slant (review) */
  if(dr){useDoor(dr);clickOn(dr.sx,dr.sy,'door',{thing:dr.t});return;}}   /* the door's own square, where its scripts sit */
 const th=thingInFront();if(th){clickOn(Math.floor(th.x),Math.floor(th.y),th.person?'person':'scenery',{thing:th});return;}
 {const g=targetAt(VIEW[0]+VIEW[2]/2,VIEW[1]+VIEW[3]/2);if(g&&g.surf){clickOn(g.x,g.y,g.surf);return;}}   /* Use (E): the wall or floor in the middle of the view */
 {/* the wall on the edge in front: an edge belongs to the square south of it (north edge) or east of it (west edge) */
  const ox=P.x-sx,oy=P.y-sy;let e=null;
  if(Math.abs(dy)>=Math.abs(dx)){if(dy<0)e=['n',sx,sy];else e=['n',sx,sy+1];}else{if(dx<0)e=['w',sx,sy];else e=['w',sx+1,sy];}
  const near=e[0]==='n'?(dy<0?oy:1-oy):(dx<0?ox:1-ox);
  if(e&&near<.8&&e[1]<W&&e[2]<W&&edgeH(e[0],id(e[1],e[2]))>0){clickOn(e[1],e[2],e[0]==='n'?'wall':'wall2');return;}}
 const g=gen;(async()=>{if(fx!==sx||fy!==sy)await clickOn(fx,fy,'flat');if(gen===g)await clickOn(sx,sy,'flat');})();}
/* ---------- sound: SOUND/<n>.MEL effects (script event 29 plays, 86 stops) and VOICE/<n>.RAW spoken lines (event 78) ----------
   .MEL: 24-byte header, then 8-bit unsigned sound. Header words: 0, rate (or -1: a random rate between the 3rd and 2nd words, so a
   repeated sound varies), the two rates, 1 (play once) or -1 (loop until stopped), a volume change. .RAW: 8-bit unsigned at 22050 a second (line lengths fit natural speech at that rate).
   Spoken lines queue up and play one after another, as in the game. */
/* the Options screen's settings (kept in this browser) */
const OPT=Object.assign({music:true,voice:true,sfx:true,help:true,anim:true,volume:78,difficulty:50,delay:50},(()=>{const v=SET.get('options',{});return v&&typeof v==='object'?v:{};})());
/* the sliders were three steps before 29 Dec: an old setting of 0-2 becomes the middle of its range */
for(const k of ['volume','difficulty','delay'])if(OPT[k]!=null&&OPT[k]<=2&&OPT[k]===Math.trunc(OPT[k])&&!OPT.sliders100)OPT[k]=[16,50,83][OPT[k]];OPT.sliders100=true;
const vol01=()=>Math.max(0,Math.min(100,OPT.volume|0))/100;   /* (ours) the slider's 0-100 as a straight share of full volume */
function saveOpt(o){SET.set('options',o);MIX.setVolume(sndOn?vol01():0);if(MUS.el)MUS.el.volume=vol01();if(!o.music&&MUS.el){MUS.el.pause();MUS.el=null;MUS.track=0;}else if(o.music&&M)musicNow();}
/* sound: the game's .MEL effects and .RAW voices through the engine's shared mixer (audio/mixer.js) */
const MIX=RabMixer.create({});let sndOn=(()=>{const v=SET.get('sound','on');return v!=='off'&&v!==false;})();
const sndCache=new Map(),loops=new Map(),voiceQ=[];let voicePlaying=null;
function audio(){MIX.unlock();return MIX;}
addEventListener('pointerdown',()=>audio(),{once:true});addEventListener('keydown',()=>audio(),{once:true});
function pcm(b,off){if(b.length<=off)return null;const n=b.length-off,d=new Float32Array(n);for(let i=0;i<n;i++)d[i]=(b[off+i]-128)/128;return d;}
async function melOf(id){if(!sndCache.has(id))sndCache.set(id,(async()=>{const b=sndSrc&&await sndSrc(id);if(!b||b.length<25)return null;
  const h=k=>(b[k]|b[k+1]<<8|b[k+2]<<16|b[k+3]<<24);return {b,rate:h(4),hi:h(8),lo:h(12),loop:h(16)===-1,vol:h(20)};})());return sndCache.get(id);}
/* sounds from where they happen (audio/space.js), when the player chose that */
const EAR=RabSpace.create(MIX,{unit:.45,blocked:(a,b)=>clearBetween(a.x,a.z,b.x,b.z)?0:.8}),atDoor=d=>({x:d.x+(d.edge==='n'?.5:0),y:d.y+(d.edge==='n'?0:.5),z:d.z});let measured=0;
function clearBetween(x0,y0,x1,y1){if(!M)return true;const n=Math.ceil(Math.hypot(x1-x0,y1-y0)*4);let px=Math.floor(x0),py=Math.floor(y0);for(let i=1;i<=n;i++){const qx=Math.floor(x0+(x1-x0)*i/n),qy=Math.floor(y0+(y1-y0)*i/n);if(qx<0||qy<0||qx>=W||qy>=W)return false;if(qx!==px&&wallBetween(px,py,qx,py))return false;if(qy!==py&&wallBetween(qx,py,qx,qy))return false;px=qx;py=qy;}return true;}
function hear(){if(!M||!HOW.get('space'))return;EAR.listen({x:P.x,y:Y(P.z+EYE),z:P.y,yaw:P.yaw,pitch:P.pitch});if(performance.now()-measured>500){measured=performance.now();EAR.measure((dx,dy,dz)=>{if(dy)return Infinity;for(let d=.5;d<14;d+=.5)if(!clearBetween(P.x,P.y,P.x+dx*d,P.y+dz*d))return d/.45;return Infinity;});}EAR.update();}
async function playSound(id,at){if((!sndOn||!OPT.sfx)&&!loops.has(id))return;const m=await melOf(id);audio();if(!m)return;
 const name='mel'+id;if(!MIX.has(name)){const d=pcm(m.b,24);if(!d)return;MIX.add(name,d,22050);}
 const rate=Math.max(3000,Math.min(48000,m.rate>0?m.rate:m.lo+Math.random()*Math.max(0,m.hi-m.lo)));
 const how={loop:m.loop,vol:Math.max(.1,Math.min(1.2,1+m.vol/64)),rate:rate/22050},s=at&&HOW.get('space')?EAR.play(name,{...how,x:at.x,y:Y((at.z||0)+EYE*.7),z:at.y,range:18}):MIX.play(name,how);if(!s)return;
 if(m.loop){stopSound(id);loops.set(id,s);}}
function stopSound(id){const s=loops.get(id);if(s){try{s.stop();}catch(e){}loops.delete(id);}}
function stopAllSound(){for(const id of [...loops.keys()])stopSound(id);for(const q of voiceQ.splice(0))q.res(false);if(voicePlaying){try{voicePlaying.stop();}catch(e){}voicePlaying=null;}}
/* voice lines play one after another; each call's promise says whether its line was heard (true) or could not play (false) */
function sayVoice(n){const q={n};const p=new Promise(res=>{q.res=res;voiceQ.push(q);if(!voicePlaying)nextVoice();});p.q=q;return p;}
/* stop one line: dropped if still waiting, cut if speaking, skipped if its file is still loading */
function cancelVoice(q){if(!q)return;q.cancel=true;const i=voiceQ.indexOf(q);if(i>=0){voiceQ.splice(i,1);q.res(false);}if(voicePlaying&&voicePlaying.q===q)try{voicePlaying.stop();}catch(x){}}
async function nextVoice(){const q=voiceQ.shift();if(q===undefined){voicePlaying=null;return;}audio();
 const b=sndOn&&OPT.voice&&src&&await src('VOICE/'+q.n+'.RAW');const d=!q.cancel&&b&&pcm(b,0);if(!d){voicePlaying=null;q.res(false);if(voiceQ.length)nextVoice();return;}
 const s={q,stop(){MIX.stopSpeech();}};voicePlaying=s;MIX.sound(d,22050,'speech').then(()=>{q.res(true);if(voicePlaying===s){voicePlaying=null;nextVoice();}});}
/* classic screen: a spoken line has no text on screen, as in the original; a click or Space cuts it short */
function heardVoice(n){return new Promise(res=>{let over=false;const end=v=>{if(over)return;over=true;removeEventListener('keydown',kh,true);hudState.onText=null;busy=false;res(v);};
 const kh=e=>{if(e.code==='Space'||e.code==='Enter'||e.code==='Escape'){e.preventDefault();e.stopPropagation();cut();}};
 /* a click or key cuts the line short; with nothing playing (a voice that never started, sound blocked) it still lets go at once, so the game can never hang here */
 let pr=null;const cut=()=>{if(pr)cancelVoice(pr.q);else if(voicePlaying)try{voicePlaying.stop();}catch(x){}end(false);};   /* this line only: a line still waiting in the queue is taken out, so it does not play later */
 busy=true;for(const k in keys)keys[k]=false;addEventListener('keydown',kh,true);hudState.onText=cut;
 pr=sayVoice(n);pr.then(end);});}
function setSound(on){sndOn=on;SET.set('sound',on?'on':'off');MIX.soundOn=on;MIX.setVolume(on?vol01():0);$('sndbtn').textContent='Sound: '+(on?'on':'off');if(!on&&MUS.el){MUS.el.pause();MUS.el=null;MUS.track=0;}else if(on&&typeof musicNow==='function'&&M)musicNow();if(!on){for(const q of voiceQ.splice(0))q.res(false);}}
/* ---------- effects that run every game tick: currents and sliding walls ---------- */
let currents=new Map(),slides=[],wade=0,slideRedraw=0,slideAt=0;
const DIRS=[[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]];   /* event 72 directions: 0 north, then round clockwise */
const sw16=v=>{v&=65535;return v>=32768?v-65536:v;};
const varArg=v=>v>=32768?TSTriggers.flag(v,worldView()):v;   /* a negative number in a script means "the value of flag n" (or a world value: triggers.js flag) */
function gameTick(){if(!M)return;
 for(const d of doorObjs){const st=doors[d.key];if(st&&st.s===3&&!(d.t.flags&0x102)&&d.p>=1&&ltick-(d.openAt|0)>=200&&!partyInDoorway(d)){st.s=0;playSound(d.t.sndShut,atDoor(d));}}
 /* a current pushes the party for as long as they stay on its square (the game drops it the moment they step off) */
 const sq=Math.floor(P.x)+','+Math.floor(P.y);
 for(const [k,c] of currents){if(k!==sq){currents.delete(k);continue;}if(!busy)tryMove(c.dx*c.n/64,c.dy*c.n/64);}
 /* sliding walls: 4 height units per step, a step every "speed" ticks */
 for(let i=slides.length-1;i>=0;i--){const s=slides[i];if(++s.t<s.every)continue;s.t=0;const st=Math.sign(s.left)*Math.min(4,Math.abs(s.left));
  M.L[s.p+'Z'][s.i]+=st;s.left-=st;slideRedraw=1;if(!s.left)slides.splice(i,1);}}
function slideWall(x,y,d,edge,speed){if(x>63||y>63)return false;const p=edge===1?'n':'w',i=id(x,y);
 if(!speed){M.L[p+'Z'][i]+=d;worldDirty=true;}else slides.push({p,i,left:d,every:Math.max(1,speed-1),t:0});return true;}
/* ---------- loop ---------- */
/* (game) out of a fight the program counts passes of its main loop: every 500 each character able to act gets 1 health back
   (2 for trolls, companions 2 and 3, and with a regenerating item), every 250 mana 1 + a roll under Intelligence / 3.
   The loop ran 33 passes a second in DOSBox (fixed 60000 cycles); levels.yaml regen.passes_per_second sets it */
const REGEN={n:0,acc:0};
function regen(dt){if(fight||!party.length)return;const G=(RULES&&RULES.levels&&RULES.levels.regen)||{},pps=G.passes_per_second||33;REGEN.acc+=dt*pps;
 while(REGEN.acc>=1){REGEN.acc-=1;REGEN.n++;
  if(REGEN.n%(G.mana_every||250)===0)for(const m of party)if(m.hp>0&&m.mp<m.mmax)m.mp=Math.min(m.mmax,m.mp+1+Math.floor(Math.random()*Math.max(1,CB.scale(Math.trunc(m.st[2]/3),true))));
  if(REGEN.n%(G.health_every||500)===0)for(const m of party)if(m.hp>0&&m.hp<m.max)m.hp=Math.min(m.max,m.hp+((m.race==='troll')?2:1));}}
function frame(t){const dt=Math.min(.05,(t-frame.last)/1000||0);frame.last=t;if(!M){V.render();return;}if(!$('front').hidden&&!LAB)return;   /* the start-up screens are showing: the world waits */regen(dt);noteSeen();
 if(!busy&&!fight){const sp=(!!keys.ShiftLeft!==RUN?4:2.4)*dt;let f=0,s=0;if(keys.KeyW||keys.ArrowUp)f++;if(keys.KeyS||keys.ArrowDown)f--;if(keys.KeyA)s--;if(keys.KeyD)s++;
  if(keys.ArrowLeft||keys.KeyQ)P.yaw+=2.2*dt;if(keys.ArrowRight)P.yaw-=2.2*dt;
  if(f||s){const sn=Math.sin(P.yaw),cs=Math.cos(P.yaw);tryMove((-sn*f+cs*s)*sp,(-cs*f-sn*s)*sp);}
  const sq=Math.floor(P.x)+','+Math.floor(P.y);if(sq!==P.sq){if(P.sq){const [ox,oy]=P.sq.split(',').map(Number);leftSquare(ox,oy);}P.sq=sq;}}
 if(!busy&&!fight&&t-(frame.sweptAt||0)>1000/TPS){frame.sweptAt=t;sweep(Math.floor(P.x),Math.floor(P.y));}   /* the party's square is tried on every game tick (0x36a0e) */
 lacc+=dt*TPS;while(lacc>=1){lacc--;lightTick();gameTick();}
 if(slideRedraw&&t-slideAt>90){worldDirty=true;slideRedraw=0;slideAt=t;}   /* sliding walls redraw about 10 times a second; the last step always shows */
 runClock(dt,!busy&&!fight,!!fight);stepDoors(dt);stepFoes(dt);stepTraps(dt);stepFlatAnim(dt);if(GOD)for(const m of party)if(m.hp<m.max){m.hp=m.max;drawParty();}   /* God mode: the fallen get up too */
 drawDebug();msgPlace();
 if(worldDirty){worldDirty=false;worldN++;build();}
 for(const k of cubes){if(k.zNow===k.zTo&&k.x===k.xTo&&k.y===k.yTo)continue;
  const on=cubeAt(P.x,P.y,k)&&Math.abs(P.z-(k.zNow+k.h))<6,st=(k.speed||90)*dt,step=(v,to,s)=>Math.abs(to-v)<=s?to:v+Math.sign(to-v)*s;
  const z0=k.zNow,x0=k.x,y0=k.y;k.zNow=step(k.zNow,k.zTo,st);k.x=step(k.x,k.xTo,st/64);k.y=step(k.y,k.yTo,st/64);
  k.mesh.position.set(k.x-k.x0,Y(k.zNow),k.y-k.y0);
  if(on){P.z+=k.zNow-z0;const nx=P.x+k.x-x0,ny=P.y+k.y-y0;if(nx!==P.x||ny!==P.y){P.x=nx;P.y=ny;}}}   /* a lift or slide carries whoever stands on it */
 const inAir=stepJump(dt);
 if(!inAir){const fl=floorAt(P.x,P.y);if(fl!==null){if(fl<P.z-80&&P.fallFrom===undefined)P.fallFrom=P.z;P.z+=(fl-P.z)*Math.min(1,dt*12);
  if(P.fallFrom!==undefined&&Math.abs(fl-P.z)<4){const drop=P.fallFrom-P.z;P.fallFrom=undefined;if(drop>120)hurtParty(Math.round(drop/40),'The party falls '+(drop>300?'a long way':'and lands hard')+'!');}}}
 camera.position.set(P.x,Y(P.z+EYE-wade-(crouch?20:0)),P.y);camera.rotation.set(P.pitch,P.yaw,0,'YXZ');cutSprites();drawView();hear();hudDraw();}
/* the Rabblings badge and menu (ui/menu.js) */
const SAVEPLACE={store:()=>SAVES,slots:[0,1,2,3].map(k=>[String(k),'Place '+(k+1)]),menu:()=>RMENU,playing:()=>!!(M&&party.length&&$('front').hidden),can:()=>!!(M&&party.length&&$('front').hidden&&!fight&&!busy&&!fallen),
 save(k){if(!SAVES)return 'Choose your game files first.';const d=gameState();d.name=T.MAPS[mapNo-1]+' '+new Date().toLocaleDateString();d.when=Date.now();const r=SAVES.save(String(k),d,d.name);return r.ok?'':r.error;},
 load(k){const r=SAVES.load(String(k));if(!r.ok){toast(r.error);return;}closeScreen();$('front').hidden=true;busy=false;loadState(r.data);}},KEEP=RabMenu.savesFor(SAVEPLACE);
const RMENU=RabMenu.create({game:'thunderscape',title:'Thunderscape',how:HOW,fade:true,cancel(){if(hudState.screen||hudState.spell)dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',cancelable:true}));},saves:KEEP.tab,leave:KEEP.leave,
 settings:[{id:'frame',tab:'how',under:'view',label:'Frame',type:'choice',def:'painted',options:[['painted','Painted'],['original','Original'],['off','None']],get:()=>{const v=SET.get('frame','painted');return ['painted','original','off'].includes(v)?v:'painted';},set:v=>{SET.set('frame',v);fit();},note:'What goes round the full screen: painted stone, roots and gargoyles, the game\'s own carving, or only the bar.'},{id:'phone',tab:'how',under:'view',label:'Touch layout',type:'choice',def:'auto',options:[['auto','Auto'],['on','On'],['off','Off']],get:()=>SET.get('phone','auto'),set:v=>{SET.set('phone',v);fit();},note:'Large buttons, a walking pad and a map round the view. Auto: on phones and tablets.'},{id:'cornermap',tab:'how',under:'view',label:'Corner map',type:'toggle',def:true,get:()=>SET.get('cornermap','on')!=='off',set:v=>{SET.set('cornermap',v?'on':'off');mapSig='';},note:'A small map in the corner of the full screen. Click it for the whole map, turn the wheel to see more or less.'},...LOOK.rows,{id:'light',tab:'how',label:'Darkness',type:'choice',def:'game',options:[['game','Original'],['smooth','Smooth'],['bright','None']],get:()=>lightMode,set:v=>setLight(v),note:'How the dark falls off: in steps square by square as the original, without steps, or not at all.'},
  {id:'snd',tab:'sound',label:'Sound',type:'toggle',def:true,get:()=>sndOn,set:v=>setSound(v)},...[['music','Music'],['sfx','Effects'],['voice','Voices']].map(([k,label])=>({id:k,tab:'sound',label,type:'toggle',def:true,get:()=>!!OPT[k],set:v=>{OPT[k]=v;saveOpt(OPT);}})),
  {id:'freelook',tab:'test',label:'Free look',type:'toggle',def:false,get:()=>FREELOOK,set:v=>{FREELOOK=!!v;hudState.on.look=FREELOOK;if(!FREELOOK){P.pitch=0;if(document.exitPointerLock&&document.pointerLockElement)document.exitPointerLock();}},note:'(ours) Look around with the mouse: click empty view to start, Esc to stop. A click on a thing still uses it.'},
  {id:'debug',tab:'test',label:'Debug',type:'toggle',def:false,get:()=>DEBUG,set:v=>{DEBUG=!!v;drawDebug();},note:'Shows the map, square, height and facing in the corner, with the last few problems found.'},
  {id:'god',tab:'test',label:'God mode',type:'toggle',def:false,get:()=>GOD,set:v=>{GOD=!!v;if(GOD){godLevels(10);for(const m of party)m.hp=m.max;drawParty();}},note:'For testing: no lasting harm, level 10 or more, top statistics and skills.'},
  {id:'goto',tab:'test',label:'Go to map',type:'choice',def:'',options:[['','(stay)'],...T.MAPS.map((n,i)=>[String(i+1),String(n).replace(/\.MAP$/i,'')])],get:()=>'',set:v=>{if(!v)return;const s=ENTRY[+v]||[32,32,0];loadMap(+v,s[0]+.5,s[1]+.5,angOf(s[2]),true);},note:'For testing: start on another map, where the game enters it.'},
  {id:'vol',tab:'sound',label:'Volume',type:'choice',def:78,options:[[16,'Low'],[50,'Medium'],[78,'High']],get:()=>{const v=OPT.volume|0;return v<33?16:v<66?50:78;},set:v=>{OPT.volume=v;saveOpt(OPT);}}],
 mods:{list:()=>MODS.map(m=>m.name||m.id),report:()=>MODREPORT},
 pause(){for(const k in keys)keys[k]=false;RabClock.pause();MIX.hold(true);},resume(){for(const k in keys)keys[k]=false;RabClock.resume();MIX.hold(false);}});
V.start((dt,t)=>frame(t),{selfDraw:true});   /* the shared redraw loop; frame() draws the view itself (into the classic window) */
drawParty();
$('sndbtn').onclick=()=>{audio();setSound(!sndOn);$('sndbtn').blur();};setSound(sndOn);
window.tlab={get foes(){return foes;},get party(){return party;},get fight(){return fight;},act,get expTotal(){return expTotal;},get monTypes(){return monTypes;},get spawned(){return spawned;},get monGroup(){return monGroup;},playSound,stopSound,get loops(){return loops;},get voiceQ(){return voiceQ;},get voicePlaying(){return voicePlaying;},get sndOn(){return sndOn;},window_actx:()=>actx,get doorObjs(){return doorObjs;},rebuild:()=>build(),get doors(){return doors;},get currents(){return currents;},get slides(){return slides;},get wade(){return wade;},setLight,get LG(){return LG;},get lgs(){return lgs;},P,get M(){return M;},get trig(){return trig;},get texts(){return texts;},get vars(){return vars;},loadMap,take,sweep,clickOn,fire,get held(){return held;},set held(v){held=v;},useHere,floorAt,get busy(){return busy;},get cubes(){return cubes;},runEv:t=>runEvents(t,0,0)};

addEventListener('error',e=>{try{toast('Something went wrong: '+(e.message||e));}catch(x){}});
