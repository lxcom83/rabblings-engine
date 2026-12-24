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
let ownTrig=new Map(),objSwaps={},placedObjs={},missiles=[],lastBlock=0,held=null,heldCur=null,lastSq=null,doorClk=0;   /* held: the item on the pointer {id, num, name}; lastSq: the square whose triggers last ran on entering */
const TS_={};   /* trigger state by map and number: f8 (game flags: 4 done, 0x10 waiting, 0x40/0x80 marks), f9 (click marks) */   /* by map: object pictures a script swapped (event 89), objects it placed (event 93) */
let OT={byId:new Map(),byName:new Map()},monPics=new Map(),monTypes=new Map(),monGroup=null,spawned=0,src=null,sndSrc=null,dat=null,pal=null,glb=[],M=null,mapNo=1,world=null,trig=[],texts=new Map(),vars={},busy=false,worldDirty=false,gen=0,cubes=[],cubeGroup=null,usedCube=null,doors={};   /* door state by square (y*256+x): 0 shut, 3 open; locks separate */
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
  pal=T.readPalette(dat.get('genpal'));const gb=await src('THUNDER.GLB')||new Uint8Array(0);glb=T.readGlobals(gb);OT=T.readObjectTypes(gb);monPics=T.readMonsterPictures(gb);monTypes=new Map();
  tracks=new Map(list.filter(f=>/^Track\d+\.ogg$/i.test(f.name)).map(f=>[+f.name.match(/\d+/)[0],f]));
  shapes=new Map(list.filter(f=>/\.SHP$/i.test(f.name)).map(f=>[f.name.toUpperCase().replace(/\.SHP$/,''),f]));
  $('load').style.display='none';await rules();
  if(LAB||!shapes.size){await loadMap(1,8.5,52.5,-Math.PI/2);learnMonsters();if(!shapes.size&&!LAB)toast('Add the game folder\'s SHAPE folder for the start-up screens.');}
  else frontMain();}
 catch(e){$('loadmsg').textContent='Could not read the files: '+e.message;}}
RabLoad.create({box:$('loadbox'),game:'thunderscape',start:'Start Thunderscape',accept:'.gog,.iso,.bin,.img,.dat,.glb,.map,.fnt,.smk,.mel,.raw,.ogg,.shp',
 titles:[{id:'thunderscape',name:'World of Aden: Thunderscape',needs:[['*.GOG','*.ISO','*.BIN','THUNDER.DAT']],
  note:'Your own copy: the GOG copy\'s game.gog is enough to play. Add the installed game folder too for the start-up screens (its SHAPE folder), the sound effects (SOUND) and the music (MUSIC).'}],
 ruleset:{version:RULESET_VERSION,files:['characters.yaml','spells.yaml','items.yaml','combat.yaml','party.yaml','levels.yaml','music.yaml','stores.yaml']},onStart:take});
/* ---------- the original's screens around the adventure: films, the main menu, Create Party (front.js, gen.js) ---------- */
/* the Rabblings menu (tmenu.js) holds the game still: the world, its clock, timers and sound stop until Resume */
var menuHold=false;
function menuWait(ms){return new Promise(r=>{let left=ms,last=performance.now();const t=()=>{const n=performance.now();if(!menuHold)left-=n-last;last=n;if(left<=0)r();else setTimeout(t,Math.min(left,50));};setTimeout(t,Math.min(ms,50));});}
const LAB=/[?&]lab=1/.test(location.search);let shapes=new Map(),tracks=new Map(),RULES=null;
async function rules(){if(RULES)return RULES;const R={},files={};for(const f of ['characters','spells','items','combat','party','levels','music','stores']){let t;try{t=await (await fetch('../rulesets/thunderscape/'+f+'.yaml')).text();files[f+'.yaml']=RabYaml.parse(t);}catch(e){throw new Error('The game\'s rules ('+f+'.yaml) could not be read: '+e.message);}}
 {const v=Math.max(...Object.values(files).map(d=>d&&+d.version||0));if(v)RULESET_VERSION=v;}   /* the game's own version, before any mod is laid over it */
 if(MODS.length){const A=RabMods.apply(files,MODS);Object.assign(files,A.rules);MODREPORT.push(...A.report);if(MODREPORT.length)toast(MODREPORT[0]);}
 for(const f of Object.keys(files)){const d=files[f],k=f.replace(/\.yaml$/,'');if(k==='characters')R.characters=d;else if(k==='combat')R.combat=d;else Object.assign(R,d);}CB=new TSCombat.Combat(R);Object.defineProperty(CB,'difficulty',{get:()=>OPT.difficulty|0});return RULES=R;}
let CB=null;   /* the Combat Menu's rules (combat.js) */
const FRQ={q:[],w:null,hit:false};
function frPush(e){if(e.type!=='move')FRQ.hit=true;if(FRQ.w){const w=FRQ.w;FRQ.w=null;w(e);}else{if(e.type==='move'&&FRQ.q.length&&FRQ.q[FRQ.q.length-1].type==='move')FRQ.q.pop();FRQ.q.push(e);if(FRQ.q.length>60)FRQ.q.shift();}}
{const fc=$('front').firstElementChild,at=e=>{const r=fc.getBoundingClientRect();return {x:Math.floor((e.clientX-r.left)/r.width*320),y:Math.floor((e.clientY-r.top)/r.height*200)};};
 fc.addEventListener('pointermove',e=>frPush({type:'move',...at(e)}));fc.addEventListener('pointerdown',e=>{e.preventDefault();frPush({type:'down',button:e.button,...at(e)});});
 fc.addEventListener('contextmenu',e=>e.preventDefault());fc.addEventListener('wheel',e=>{e.preventDefault();frPush({type:'wheel',dy:e.deltaY,...at(e)});},{passive:false});
 addEventListener('keydown',e=>{if($('front').hidden)return;e.preventDefault();frPush({type:'key',key:e.key});});}
function frontIO(){const fc=$('front').firstElementChild,g=fc.getContext('2d'),img=g.createImageData(320,200);
 return {show(S){S.rgba(img.data);g.putImageData(img,0,0);},wait:ms=>menuWait(ms),now:()=>performance.now(),
  input(){return new Promise(r=>{if(FRQ.q.length)return r(FRQ.q.shift());FRQ.w=r;});},skip(){if(!FRQ.hit)return false;FRQ.hit=false;FRQ.q.length=0;return true;},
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
let HUD=null,hudS=null,hudImg=null,hudState={active:0,hot:null,down:null,on:{}},hudArt=null;
function hudOff(){$('mapsel').style.display=$('files').style.display='';HUD=null;$('hud').hidden=true;document.body.classList.remove('classic');fit();}
function hudOn(art){$('mapsel').style.display=$('files').style.display='none';HUD=new TSHud.Hud(art);hudArt=art;hudS=new TSFront.Screen();hudS.pal.set(art.pal);const c=$('hud');hudImg=c.getContext('2d').createImageData(320,200);c.hidden=false;document.body.classList.add('classic');fit();}
function hudDraw(){if(!HUD)return;const a=(((P.yaw+Math.PI/2)/(Math.PI*2)*256)%256+256)%256;
 HUD.draw(hudS,{text:hudState.combat?null:hudState.text,textY:hudState.textY,party:party.map(m=>({portrait:m.portrait,hp:m.hp,maxhp:m.max,splat:m.splatUntil>performance.now()?m.splat:null})),active:hudState.active,facing:a,hot:hudState.hot,down:hudState.down,on:hudState.on});
 if(hudState.combat&&RULES){if(hudState.combat.resolving){/* while the round is fought the party's portraits show, and what happens is written in the 3D window */const F=HUD.font,[ox,oy]=RULES.combat.bar.order_text_at||[20,147];if(F&&hudState.combat.order){hudS.text(F,hudState.combat.order,ox+1,oy+1,{9:36,11:36});hudS.text(F,hudState.combat.order,ox,oy);}}else HUD.combat(hudS,hudState.combat,RULES.combat.bar||{});}
 if(hudState.spell&&RULES)HUD.spell(hudS,hudState.spell,RULES.combat.spell_panel);
 if(!hudState.combat&&!hudState.text&&hudState.note&&hudState.note.until>performance.now()&&HUD.font){const [ox,oy]=[20,147];hudS.text(HUD.font,hudState.note.t,ox+1,oy+1,{9:36,11:36});hudS.text(HUD.font,hudState.note.t,ox,oy);}
 if(hudState.overlay){if(hudState.overlayAt)for(const [x,y] of hudState.overlayAt)hudS.draw(hudState.overlay,x,y);else hudS.draw(hudState.overlay,0,0);}
 if(hudState.screen)hudState.screen.draw(hudS);
 const d=hudImg.data,P2=hudS.pal;for(let i=0;i<64000;i++){const v=hudS.px[i];if(!v){d[i*4+3]=0;continue;}d[i*4]=P2[v*3];d[i*4+1]=P2[v*3+1];d[i*4+2]=P2[v*3+2];d[i*4+3]=255;}$('hud').getContext('2d').putImageData(hudImg,0,0);}
{const c=$('hud'),at=e=>{const r=c.getBoundingClientRect();return [Math.floor((e.clientX-r.left)/r.width*320),Math.floor((e.clientY-r.top)/r.height*200)];};
 c.addEventListener('contextmenu',e=>e.preventDefault());
 c.addEventListener('pointerup',e=>{if(hudState.screen&&hudState.screen.up)hudState.screen.up(...at(e));});
 c.addEventListener('pointermove',e=>{if(!HUD)return;if(hudState.screen){hudState.screen.move(...at(e));c.style.cursor='default';return;}const h=HUD.hit(...at(e));if(hudState.onSpellMove)hudState.onSpellMove(...at(e));if(hudState.combat&&fight&&fight.classic){cHover(HUD.combatIcon(...at(e),RULES.combat.bar));c.style.cursor='default';return;}const hot=h.button||null;if(hot!==hudState.hot)hudState.hot=hot;c.style.cursor=hudState.onText?(HUD.word(...at(e))?'pointer':'default'):h.view?(held&&heldCur?heldCur:''):'default';});
 c.addEventListener('pointerdown',e=>{if(!HUD)return;if(hudState.screen){e.preventDefault();hudState.screen.down(...at(e),e.button);return;}const h=HUD.hit(...at(e));
  if(hudState.onText&&(h.view||h.frame)){e.preventDefault();hudState.onText(...at(e));return;}
  if(held&&h.view&&e.button===2){e.preventDefault();putBackHeld();return;}
  if(hudState.onSpell){e.preventDefault();hudState.onSpell(...at(e));return;}
  if(hudState.combat&&fight&&fight.classic){e.preventDefault();const i=HUD.combatIcon(...at(e),RULES.combat.bar);if(i>=0){cPick(i);return;}
   if(h.view){/* the rule book: left-click a creature to make it the one all attacks go to */const [cx,cy]=at(e),V=VIEW;let best=null,bd=40;const v=new THREE.Vector3();
    for(const f of foesNear(MELEE+3)){if(!f.sp)continue;v.copy(f.sp.position);v.y+=(f.h||1)/2;v.project(camera);const sx=V[0]+(v.x+1)/2*V[2],sy=V[1]+(1-v.y)/2*V[3],d=Math.hypot(sx-cx,sy-cy);if(d<bd){bd=d;best=f;}}
    if(best){fight.target=best;toast('Target: '+best.name);}}return;}
  if(h.view){if(!busy&&renderer.domElement.requestPointerLock)renderer.domElement.requestPointerLock();return;}
  e.preventDefault();if(h.slot!=null){const m=party[h.slot];if(!m)return;if(e.button===2){hudState.active=h.slot;return;}openSheet(h.slot);return;}
  if(h.button){hudState.down=h.button;setTimeout(()=>{hudState.down=null;},150);hudButton(h.button);}});}
function hudButton(b){if(b==='crouch'){hudState.on.crouch=!hudState.on.crouch;crouch=hudState.on.crouch;return;}
 if(b==='spell'){/* Cast Spell on the Adventure Screen: the active character (right-click a portrait to choose) */const m=party[hudState.active|0];if(!m||m.hp<=0||busy||fight)return;
  if(!(m.spells&&m.spells.length)){toast(m.name.split(' ')[0]+' knows no spells.');return;}busy=true;hudState.on.spell=true;spellPanel(m).then(async c=>{if(c)await castSpell(m,c);hudState.on.spell=false;busy=false;});return;}
 if(b==='missile'){fireMissile();return;}
 if(busy||fight)return;if(b==='map'){openMap();return;}if(b==='options'){openOptions();return;}if(b==='disk'){openSaves();return;}}
let crouch=false;
/* ---------- the automap, options and load / save screens (screens.js) ---------- */
const seen={},journal=[];   /* squares the party has seen, by map; the screen texts so far */
function noteSeen(){if(!M)return;const k=mapNo,S=seen[k]||(seen[k]=new Set());const X=Math.floor(P.x),Y=Math.floor(P.y);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const x=X+dx,y=Y+dy;if(x>=0&&y>=0&&x<W&&y<W&&(M.L.fZ[id(x,y)]||M.L.cZ[id(x,y)]))S.add(id(x,y));}}
function openScreen(sc){busy=true;for(const k in keys)keys[k]=false;if(document.exitPointerLock)document.exitPointerLock();hudState.screen=sc;
 const kh=e=>{e.preventDefault();e.stopPropagation();sc.key(e.key);};addEventListener('keydown',kh,true);sc._off=()=>{removeEventListener('keydown',kh,true);};}
function closeScreen(){const sc=hudState.screen;if(sc&&sc._off)sc._off();hudState.screen=null;busy=false;}
function openMap(){const ctx={map:{w:W,door:i=>!!doorAt(i),water:i=>false,wallN:i=>!!(M.L.nA[i]||M.L.nB[i]),wallW:i=>!!(M.L.wA[i]||M.L.wB[i])},seen:seen[mapNo]||new Set(),x:P.x,y:P.y,facing:P.yaw,name:T.MAPS[mapNo-1],journal};
 openScreen(new TSScreens.AutoMap(hudArt,ctx,closeScreen));}
function doorAt(i){const x=i%W,y=Math.floor(i/W);return doors&&(doors[y*256+x]!==undefined);}
/* shops (stores.yaml): open on script event 59 */
/* (game) event 59 opens a shop: 59 shop, voice on coming in, voice on leaving (-1 none; MAIN.EXE 0x1e648e). The shop's
   watchfulness starts afresh each time it opens. A thief who is caught is thrown out to the shop's own voice line, and
   may come back (the program sets nothing that keeps the party out). */
function openStore(n,hi,bye){return new Promise(res=>{const R=RULES,st=(R.stores||[]).find(x=>x.number===n)||{number:n,keeper:0,stock:'creation'},P2=R.prices||{};const watch={};
 if(OPT.voice&&hi!=null&&hi>=0&&hi<65535)sayVoice(hi);let caught=false;
 const items=R.items||[];const stock=items.filter(i=>(i.shops||[]).includes(n)||(n===0&&i.creation_shop));
 /* (game) prices from the best Merchant skill among those able to trade; stealing as stores.yaml says */
 const M=Math.max(0,...party.filter(p=>p.hp>0).map(p=>CB.skill(p,'merchant')));const tr=Math.trunc;
 const gold=()=>party.reduce((a,p)=>a+(p.gold|0),0);
 watch[n]=tr(((P2.steal_watch||[25,30,25])[1])*(CB.difficulty||50)/50);
 const ctx={keeper:st.keeper|0,stock,party,active:hudState.active|0,item:id=>items.find(i=>i.id===id),gold,
  price:it=>{const c=it.cost|0;let p=c+tr((((P2.buy||100)-M)*c)/100);if(tr(c/(P2.buy_floor||4))>p)p=Math.max(1,tr(c/(P2.buy_floor||4)));return p;},
  worth:it=>{const c=it.cost|0,p=c-tr((100-M)*c/(P2.sell||200));return p<1?0:p;},
  pay:n=>{for(const p of party){const t=Math.min(p.gold|0,n);p.gold=(p.gold|0)-t;n-=t;if(n<=0)break;}},earn:n=>{party[0].gold=(party[0].gold|0)+n;},
  give:(m,id)=>{m.pack=m.pack||[];const k=m.pack.indexOf(null);if(k>=0)m.pack[k]=id;else m.pack.push(id);},take:(m,k)=>{m.pack[k]=null;},
  canSteal:m=>CB.skill(m,P2.steal_skill||'pick_pockets')>0,
  steal:(m,it)=>{const W=P2.steal_watch||[25,30,25];const v=Math.max(tr((it.cost|0)/W[0])+1,watch[n]);const c=TSCombat.contest(v,CB.skill(m,P2.steal_skill||'pick_pockets'),P2.steal_critical||2);
   if(c.r<0){ctx.give(m,it.id);watch[n]+=W[2];toast(m.name+' has successfully stolen a '+it.name);return true;}
   if(c.crit){caught=true;if(OPT.voice&&st.caught_voice!=null)sayVoice(st.caught_voice);return 'out';}
   watch[n]+=W[2];toast(m.name+' has failed to steal but was not caught');return false;},
  hello:''};
 openScreen(new TSScreens.Store(hudArt,ctx,()=>{hudState.active=ctx.active;closeScreen();if(!caught&&OPT.voice&&bye!=null&&bye>=0&&bye<65535)sayVoice(bye);res();}));});}
/* a film (CINE/n.SMK) over the screen, with its sound; any key or click skips it */
async function playFilm(n){if(!hudArt)return;const F=new TSFront.Front(hudArt,frontIO());$('front').hidden=false;FRQ.q.length=0;try{await F.film(n);}catch(e){console.error(e);}$('front').hidden=true;}
function backToMenu(){closeScreen();if(MUS.el){MUS.el.pause();MUS.el=null;MUS.track=0;}stopAllSound();fight=null;hudState.combat=null;hudOff();for(const q in vars)delete vars[q];picked.clear();gone.clear();for(const q in seen)delete seen[q];journal.length=0;busy=true;frontMain(true);}
/* Fire Missile on the Adventure Screen (rule book page 9): the active character shoots the readied bow or gun at the
   nearest creature ahead, before it reaches the party */
function fireMissile(){const m=party[hudState.active|0];if(!m||m.hp<=0||busy||fight)return;const w=CB.hand(m,'right');
 if(!(w&&w.ranged)){toast(m.name.split(' ')[0]+' has no missile weapon ready.');return;}
 const dx=-Math.sin(P.yaw),dy=-Math.cos(P.yaw);let best=null,bd=1e9;for(const f of foes){if(f.hp<=0||f.state==='dying'||f.state==='dead')continue;const ox=f.x-P.x,oy=f.y-P.y,d=Math.hypot(ox,oy);
  if(d>10||d<.3||(ox*dx+oy*dy)/d<.85)continue;if(typeof canSee==='function'&&!canSee(f))continue;if(d<bd){bd=d;best=f;}}
 playSound(1001);if(!best){toast(m.name.split(' ')[0]+' shoots at nothing.');return;}best.state='chase';
 {const r=CB.strike(fighter(m),foeFighter(best),0,'shoot');if(r.hit)learnSkill(m,r.skill,r.hard);if(r.hit&&r.damage>0){best.hp-=r.damage;best.hurt=.25;}say2(r.text);
  if(best.hp<=0){best.state='dying';best.t=0;expTotal+=best.exp;giveExp(Math.trunc(best.exp/party.filter(q=>q.hp>0).length));say2(best.name+' dies');}}}
function openOptions(){openScreen(new TSScreens.Options(hudArt,OPT,saveOpt,closeScreen));}
/* saves: kept in this browser, four places, as in the original */
/* the four places, kept by the engine's shared saves (lib/saves.js); games saved before under thunder-save-N are brought in once */
function loadSlot(k){if(!SAVES)return {ok:false,error:'Choose your game files first.'};
 if(!SAVES.list().some(x=>x.slot===String(k))){const o=SAVES.others().find(x=>x.slot===String(k));if(!o)return {ok:false,error:'Nothing saved there.'};const a=SAVES.adopt(o.id,o.slot,String(k));if(!a.ok)return a;}const r=SAVES.load(String(k));if(r.ok&&r.notes&&r.notes.length)toast(r.notes.join(' '));return r;}
function saveSlots(){const out=[],others=SAVES?SAVES.others():[];for(let k=0;k<4;k++){const r=SAVES&&SAVES.list().some(x=>x.slot===String(k))?SAVES.load(String(k)):null;
  if(!r){const o=others.find(x=>x.slot===String(k));out.push(o?{name:(o.label||'Saved game')+' (another copy)',when:Date.parse(o.saved)||0,pic:null}:null);continue;}
  if(!r.ok){out.push({name:'(cannot be read)',when:0,pic:null});continue;}const d=r.data;out.push({name:d.name,when:d.when,pic:d.pic?Uint8Array.from(atob(d.pic),c=>c.charCodeAt(0)):null});}return out;}
function gameState(){return {map:mapNo,x:P.x,y:P.y,z:P.z,yaw:P.yaw,party,vars,picked:[...picked],gone:[...gone],seen:Object.fromEntries(Object.entries(seen).map(([k,v])=>[k,[...v]])),journal,expTotal,clk:{all:CLK.all,ex:CLK.ex},trigs:TS_,objSwaps,placedObjs,doors:Object.assign({},doorsByMap,{[mapNo]:doors})};}
async function openSaves(){const sz=V.renderer.getSize(new THREE.Vector2()),viewPx=V.windowPx,pr=V.renderer.getPixelRatio();drawView();const pic=viewPx?TSScreens.thumb(V.canvas,[viewPx[0]*pr,(sz.y-viewPx[1]-viewPx[3])*pr,viewPx[2]*pr,viewPx[3]*pr],hudS.pal):null;
 const slots=saveSlots();
 openScreen(new TSScreens.LoadSave(hudArt,slots,async(kind,k)=>{
  if(kind==='save'){const d=gameState();d.name=T.MAPS[mapNo-1]+' '+new Date().toLocaleDateString();d.when=Date.now();if(pic)d.pic=btoa(String.fromCharCode(...pic));
   if(!SAVES)return {msg:'Choose your game files first.'};const r=SAVES.save(String(k),d,d.name);if(!r.ok)return {msg:r.error};slots[k]={name:d.name,pic};return {msg:'Saved.'};}
  if(kind==='load'){const r=loadSlot(k);if(!r.ok)return {msg:r.error};await loadState(r.data);return {close:true};}
  if(kind==='dos'){backToMenu();return {};}},closeScreen));}
async function loadState(d){party=d.party;CLK.all=(d.clk&&+d.clk.all)||0;CLK.ex=(d.clk&&+d.clk.ex)||0;for(const m of party)condFx(m);vars=Object.assign({},d.vars||{});picked.clear();for(const k of d.picked||[])picked.add(k);gone.clear();for(const k of d.gone||[])gone.add(k);
 for(const k in seen)delete seen[k];for(const [k,v] of Object.entries(d.seen||{}))seen[k]=new Set(v);journal.length=0;journal.push(...(d.journal||[]));expTotal=d.expTotal|0;for(const k in TS_)delete TS_[k];Object.assign(TS_,d.trigs||{});objSwaps=d.objSwaps||{};placedObjs=d.placedObjs||{};doorsByMap=Object.assign({},d.doors||{});doors=null;fight=null;hudState.combat=null;
 hudState.active=0;await loadMap(d.map,d.x,d.y,d.yaw,false,d.z);drawParty&&drawParty();toast('Game loaded.');}
/* a character's sheet and inventory: the same screen as Create Party (gen.js) */
async function openSheet(i){if(!hudArt||busy)return;busy=true;document.exitPointerLock&&document.exitPointerLock();const R=await rules(),F=new TSFront.Front(hudArt,frontIO()),G=new TSGen.Gen(F,R);
 $('front').hidden=false;FRQ.q.length=0;G.onUse=(c,id)=>{const m=party.find(p=>p.name===c.name),r=useItem(m,id);if(m){c.hp=m.hp;c.mp=m.mp;}return r;};G.keepHeld=true;if(held){G.held=held.id;held=null;heldCursor();}try{await G.sheet(party.map(sheetOf),i);}catch(e){console.error(e);}
 if(G.kept){const it=(RULES.items||[]).find(x=>x.id===G.kept);held={id:G.kept,num:it?it.num:-1,name:it?it.name:G.kept};heldCursor();log('  holding '+held.name);}for(const p of party)p.weapon=CB?CB.skill(p,CB.weaponSkill(p)):p.weapon;$('front').hidden=true;busy=false;}
/* Use on the Items page: a potion or scroll casts the spell its record names (items.yaml spell and power, read from the
   game) on the one who uses it, costing no mana; a scroll or book with no spell is read out if a script gave it text.
   (game, MAIN.EXE 0x1ed9fb and 0x1fc135) The item's power is spent as if it were mana: the power level is
   (power - cost) / cost_more + 1, as for a caster (a record with no power rolls 20d5); the spell's strength is four times
   its bonus_every, not the user's skill. Returns true to keep the item. */
function useItem(m,id){const it=(RULES.items||[]).find(i=>i.id===id);if(!m||!it)return true;
 if(it.kind==='potion'&&it.spell){const sp=(RULES.spells||[]).find(s=>s.id===it.spell);if(!sp){toast(it.name+' does nothing.');return false;}
  let pw=it.power|0;if(pw<=0){pw=0;for(let k=0;k<20;k++)pw+=roll(1,5);}
  const L=Math.max(1,Math.trunc((pw-(sp.cost|0))/Math.max(1,sp.cost_more|0))+1);
  castSpell(m,{id:sp.id,cost:0,power:L,on:m,value:4*(sp.bonus_every|0),item:it.name}).catch(e=>console.error(e));return false;}
 if(it.kind==='potion'){toast(m.name+' uses the '+it.name+'.');log('  '+m.name+' uses the '+it.name+'.');return false;}
 toast("That can't be used here.");return true;}
function sheetOf(m){const [str,dex,int,will,hlt]=m.st;return {name:m.name,race:m.race,gender:m.gender||'m',archetype:m.cls,str,dex,int,will,hlt,hp:m.hp,maxhp:m.max,mp:m.mp,maxmp:m.mmax,level:m.level||1,exp:m.exp|0,gold:m.gold|0,portrait:m.portrait,skills:m.skills||{},spells:m.spells||[],status:m.status||[],items:[...Object.values(m.equip||{}),...(m.pack||[])].filter(Boolean),equip:m.equip,pack:m.pack,made:true};}
/* the party: characters made on Create Party, or the game's own four (party.yaml); each carries its skills, the items on
   its body (equip) and in its pack */
function member(c){const e=TSCombat.equipFrom(c.items||[],CB.byId);/* cid: the companion's number, for the scripts (party.yaml) */const st=[c.str,c.dex,c.int,c.will,c.hlt];
 return {name:c.name,race:c.race,cls:c.archetype||'adventurer',st,skills:Object.assign({},c.skills||{}),equip:e.equip,pack:e.pack,spells:(c.spells||[]).slice(),
  hp:c.hp||c.hlt,max:c.maxhp||c.hlt,mp:c.mp!=null?c.mp:c.int,mmax:c.maxmp!=null?c.maxmp:c.int,portrait:c.portrait,gender:c.gender,cid:c.number|0,level:c.level||1,exp:c.exp|0,gold:c.gold|0,weapon:0,def:false,lastOrder:'none'};}
async function startGame(m,noMap){const R=await rules();party=(m&&m.length?m:R.party).map(member);for(const p of party)p.weapon=CB.skill(p,CB.weaponSkill(p));
 drawParty&&drawParty();hudState.active=0;if(noMap)return;await loadMap(1,8.5,52.5,angOf(0));learnMonsters();}
$('files').onclick=()=>{$('load').style.display='flex';};
T.MAPS.forEach((n,i)=>$('mapsel').add(new Option((i+1)+' '+n,i+1)));
/* where the game's own scripts bring you into each map (square x, y and facing in 256ths of a turn) */
const ENTRY={1:[9,52,0],2:[48,61,64],3:[32,62,64],4:[31,37,64],5:[30,7,192],6:[8,61,64],7:[62,34,0],8:[1,9,0],9:[31,40,0],10:[2,50,0],11:[61,10,0],
 13:[56,10,128],14:[45,10,0],15:[4,36,0],16:[60,2,0],17:[60,61,128],18:[31,32,64],19:[42,3,0],20:[6,4,0],21:[24,27,0],22:[5,10,64]};
const angOf=a=>a>=65535?P.yaw:-Math.PI/2+a/256*Math.PI*2; // game facing: 0 = east, rising anticlockwise
$('mapsel').onchange=e=>{const n=+e.target.value,s=ENTRY[n]||[32,32,0];loadMap(n,s[0]+.5,s[1]+.5,angOf(s[2]),true);};
/* ---------- the world ---------- */
const V=RabView3D.create({onError:e=>{console.error(e);try{toast('Something went wrong: '+(e.message||e)+'. The game carries on.');}catch(x){}},parent:$('view'),fixedCanvas:true,pixelRatio:'device',clipping:true,background:0x000000,fog:[0x000000,4,22],fov:70,near:0.02,far:200});
/* the Classic / Rabblings options (ui/options.js): all Classic until the player chooses; the panel that shows them is still to be agreed */
const HOW=RabOptions.game('thunder',[{k:'textures',name:'Pictures',c:'the original pixels',r:'sharper (Scale2x)',why:'Smooth the stair-steps on walls and creatures while keeping hard edges.'}],(s)=>{V.setUpscale(s.textures==='r'?'scale2x':'orig');});
const renderer=V.renderer,scene=V.scene,camera=V.camera;
/* the view: the whole window in the lab; in the classic frame, the original's 4:3 screen with the frame drawn over it */
/* classic screen: the game draws its 3D picture 306 x 161 at 7,5 (MAIN.EXE 0x1e01b9) with the frame over it; its projection
   divides by distance with a scale of 153 (0x2a71e4), half the width, so 90 degrees across; the horizon is 80 rows down (0x2a71e8) */
const VIEW=[7,5,306,161],FOVH=90;
function fit(){const cl=document.body.classList.contains('classic');V.setBox(cl?4/3:null);V.setWindow(cl?{screen:[320,200],rect:VIEW,fovAcross:FOVH}:null);}
V.onFit(b=>{const H=document.getElementById('hud');if(H&&b){H.style.left=b.x+'px';H.style.top=b.y+'px';H.style.width=b.w+'px';H.style.height=b.h+'px';}});
function drawView(){V.render();}
const texCache=new Map();
function canvasOf(img,clear){const c=document.createElement('canvas');c.width=img.w;c.height=img.h;const g=c.getContext('2d'),id=g.createImageData(img.w,img.h);
 for(let i=0;i<img.w*img.h;i++){const v=img.px[i];if(clear&&!v)continue;id.data[i*4]=pal[v*3];id.data[i*4+1]=pal[v*3+1];id.data[i*4+2]=pal[v*3+2];id.data[i*4+3]=255;}g.putImageData(id,0,0);return c;}
function texOf(key,make,clear,once){if(!texCache.has(key)){let t=null;try{const img=make();if(img){t=V.texture(canvasOf(img,clear),{mips:true,repeat:!once});t.userData={w:img.w,h:img.h,cx:img.cx==null?img.w/2:img.cx};}}catch(e){}texCache.set(key,t);}return texCache.get(key);}
const flatTex=n=>texOf('f'+n,()=>{const b=dat.get('flat'+n);return b&&b.length===4096?T.readFlat(b):null;});
const wallTex=n=>texOf('w'+n,()=>{const b=dat.get('wall'+n);return b&&b.length>130?T.readWall(b):null;});
const cutTex=n=>texOf('c'+n,()=>{const b=dat.get('wall'+n);return b&&b.length>130?T.readWall(b):null;},true);   /* blocks: colour 0 is see-through (plaques, grates) */
/* a sprite is drawn once, not tiled, so its edges do not pick up the far side of the picture; and it stands on its own
   centre column (the picture's first word), not the middle of the picture: creatures' frames move round it as they walk */
const spriteTex=n=>texOf('s'+n,()=>{const b=dat.get(n);return b?T.readSprite(b):null;},true,true);
const stand=(sp,tx,x,z,y)=>{const u=tx.userData;sp.center.set(Math.max(0,Math.min(1,u.cx/u.w)),0);sp.position.set(x,Y(z),y);};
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
/* (game, MAIN.EXE 0x1d2376, 0x1cef29) the game draws the things in a square while it draws that square, with that square's
   light: 5 + 4 x (light + its group's level), the same as its floor. So objects, items, creatures and blocks take the light
   of the square they stand in. A door is met from the square in front of it, so each face of a door takes the light of
   the square on its side. In a fight the creature picked as the target is drawn 4 x 64 brighter (0x21c420). */
const sqAt=(x,y)=>id(Math.max(0,Math.min(W-1,Math.floor(x))),Math.max(0,Math.min(W-1,Math.floor(y))));
const thingLight=(x,y)=>{const i=sqAt(x,y);return [sqL(i),sqG(i)];};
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
/* A square's height is its north-west corner, so its other corners take the next squares' heights. Which layer of the next
   square: a square with a MAP1 surface has two levels, the lower one MAP1 (and MAP2 over it) and the upper one MAPC/MAPF
   (an eave, a roof); a square without has one, MAPF and MAPC. Ground meets ground and a roof meets a roof, so the sand by
   the shop does not climb up to the eave's top, while the roof still slopes down to the eave. */
/* and no join across a wall that stands between the two heights: a block of rock rises from flat ground, its sides walls
   on the edges between; the walls inside the shop, far below its roof, do not part the roof's squares */
const edgeWall=(L,i,e,lo,hi)=>{const h=L[e+'H'][i];if(!h||!(L[e+'A'][i]||L[e+'B'][i]))return false;const z=L[e+'Z'][i];return z<=lo+2&&z+h>=hi-2;};
function cornerZ(A,x,y,own,si){if(x>=W||y>=W)return own;const L=M.L,i=id(x,y);let B=A;
 if(si!==undefined){const two=!!L.uZ[si],nTwo=!!L.uZ[i];
  if(!two&&nTwo)B=A===L.fZ?L.uZ:A===L.cZ?(L.tZ[i]?L.tZ:L.cZ):A;          /* our one level meets their lower level */
  else if(two&&!nTwo)B=A===L.uZ?L.fZ:A===L.tZ?L.cZ:A;                  /* our lower level meets their only level */
  const v=B[i];if(!v||v>=4000)return own;const lo=Math.min(v,own),hi=Math.max(v,own),sx=si&63,sy=si>>6;
  if(hi-lo>2){if(x>sx&&edgeWall(L,id(sx+1,sy),'w',lo,hi))return own;
   if(y>sy&&edgeWall(L,id(sx,sy+1),'n',lo,hi))return own;
   if(x>sx&&y>sy&&(edgeWall(L,i,"w",lo,hi)||edgeWall(L,i,"n",lo,hi)))return own;}}
 const v=B[i];return v&&v<4000&&Math.abs(v-own)<400?v:own;}
function build(){if(world){scene.remove(world);world.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});}
 world=new THREE.Group();scene.add(world);const L=M.L,groups=new Map();
 cornerLights();
 const quad=(tex,pts,uvs,sh,sq)=>{if(!tex)return;let g=groups.get(tex);if(!g){g={p:[],u:[],c:[],l:[]};groups.set(tex,g);}const [a,b,c,d]=pts,[ua,ub,uc,ud]=uvs,ls=sqL(sq),lg=sqG(sq);
  for(const [p,u] of [[a,ua],[b,ub],[c,uc],[a,ua],[c,uc],[d,ud]]){g.p.push(...p);g.u.push(...u);g.c.push(sh,sh,sh);g.l.push(ls,lg,cornerL(p[0],p[2]));}};
 const flatQ=(pic,z,x,y,down,sh,A)=>{if(!pic)return;const ft=flatTex(pic);if(ft)ft.userData.flat=true;const k=[z,cornerZ(A,x+1,y,z,id(x,y)),cornerZ(A,x+1,y+1,z,id(x,y)),cornerZ(A,x,y+1,z,id(x,y))];
  let p=[[x,Y(k[0]),y],[x+1,Y(k[1]),y],[x+1,Y(k[2]),y+1],[x,Y(k[3]),y+1]];if(!down)p.reverse();quad(flatTex(pic),p,down?[[0,1],[1,1],[1,0],[0,0]]:[[0,0],[1,0],[1,1],[0,1]],sh,id(x,y));};
 for(let y=0;y<W;y++)for(let x=0;x<W;x++){const i=id(x,y);
  /* no shading of our own by which way a surface faces: the game lights everything by its square's light and distance only */
  if(L.fZ[i])flatQ(L.fPic[i],L.fZ[i],x,y,false,1,L.fZ);
  if(L.cZ[i]&&L.cZ[i]<4000)flatQ(L.cPic[i],L.cZ[i],x,y,true,1,L.cZ);
  if(L.uZ[i])flatQ(L.uPic[i],L.uZ[i],x,y,true,1,L.uZ);
  if(L.tZ[i])flatQ(L.tPic[i],L.tZ[i],x,y,false,1,L.tZ);
  for(const [p,ax,az,bx,bz,sh] of [['n',x,y,x+1,y,1],['w',x,y+1,x,y,1]]){const h=L[p+'H'][i],z=L[p+'Z'][i];if(!h)continue;
   for(const [side,flip] of [['A',false],['B',true]]){const t=wallTex(L[p+side][i]&0x3fff);if(!t)continue;
    const th=t.userData.h,off=L[p+'Off'][i]||0,v0=off/th,v1=(off+h)/th;let pts=[[ax,Y(z),az],[bx,Y(z),bz],[bx,Y(z+h),bz],[ax,Y(z+h),az]];if(flip)pts=[pts[1],pts[0],pts[3],pts[2]];
    /* each side takes the light of the square it faces: side A this square, side B the one beyond the edge */
    const sq=flip?(p==='n'?id(x,Math.max(0,y-1)):id(Math.max(0,x-1),y)):i;
    quad(t,pts,[[0,1-v0],[1,1-v0],[1,1-v1],[0,1-v1]],sh,sq);}}}
 for(const [t,g] of groups){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(g.p,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(g.u,2));geo.setAttribute('color',new THREE.Float32BufferAttribute(g.c,3));geo.setAttribute('lt',new THREE.Float32BufferAttribute(g.l,3));
  world.add(new THREE.Mesh(geo,litMat(new THREE.MeshBasicMaterial({map:t,vertexColors:true,side:t&&t.userData&&t.userData.flat?THREE.DoubleSide:THREE.FrontSide}))));}   /* flats show from either side, as in the game */
 /* objects, items and monsters stand where the map puts them; the game draws them at half size, so a picture pixel is half a
    height unit (checked against the original: Theros at the dock is 95 screen pixels tall from 1.8 squares) */
 itemSprites=[];objSprites=[];
 for(const t of T.readThings(M.chunks,glb)){if(t.door)continue;if(t.marker!==undefined){/* a marker named after a person (Theros) is where that person stands */const id=OT.byName.get(t.marker.toLowerCase()),ty=id&&OT.byId.get(id);if(!ty||!ty.pic||gone.has(mapNo+':'+Math.floor(t.x)+','+Math.floor(t.y)))continue;t.pic=ty.pic;t.person=t.marker;}let pic=t.pic;if(t.tag==='OBJ'&&pic){const sw=(objSwaps[mapNo]||{})[pic.toLowerCase()];if(sw)pic=sw;}if(t.tag==='ITEM'&&picked.has(itemKey(t)))continue;if(t.tag==='MON'){if(t.name)monTypes.set(t.kind,{name:t.name,gfx:t.gfx,hp:t.hp,exp:t.exp,fight:t.fight});continue;}if(!pic)continue;
  const tx=spriteTex(pic);if(!tx)continue;const sp=V.sprite(tx,{material:litMat(new THREE.SpriteMaterial({map:tx,alphaTest:.5,fog:true}),thingLight(t.x,t.y))});
  const w=tx.userData.w/128,h=tx.userData.h/128;sp.scale.set(w,h,1);stand(sp,tx,t.x,t.z,t.y);sp.userData.thing=t;world.add(sp);if(t.tag==='ITEM')itemSprites.push(sp);else objSprites.push(sp);}}
 /* objects a script has placed (event 93): copies of an object type at a new place */
 for(const o of placedObjs[mapNo]||[]){const tx=spriteTex(o.pic);if(!tx)continue;const sp=V.sprite(tx,{material:litMat(new THREE.SpriteMaterial({map:tx,alphaTest:.5,fog:true}),thingLight(o.x,o.y))});
  const w=tx.userData.w/128,h=tx.userData.h/128;sp.scale.set(w,h,1);stand(sp,tx,o.x,o.z,o.y);sp.userData.thing={tag:'OBJ',x:o.x,y:o.y,z:o.z,pic:o.pic,gi:o.gi};world.add(sp);objSprites.push(sp);}
/* blocks (CUBE): lifts, steps, levers, plaques. Each is its own group so scripts can move it. */
function buildCubes(){if(cubeGroup){scene.remove(cubeGroup);cubeGroup.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});}
 cubeGroup=new THREE.Group();scene.add(cubeGroup);cubes=T.readCubes(M.chunks.CUBE&&M.chunks.CUBE.data);
 for(const c of cubes){let h=c.h;
  if(h<=0){const t=c.sides.map(n=>n&&wallTex(n)).find(Boolean);h=t?t.userData.h:16;}c.h=h;c.zNow=c.z;c.zTo=c.z;c.x0=c.x;c.y0=c.y;c.xTo=c.x;c.yTo=c.y;
  cubeGroup.add(cubeMesh(c));}}
function cubeMesh(c){const g=new THREE.Group(),h=c.h;
  const x0=c.x0,x1=c.x0+c.sx,y0=c.y0,y1=c.y0+c.sy,H=Y(h),cl=thingLight(c.x0+c.sx/2,c.y0+c.sy/2);
  const face=(tex,pts,uv,sh)=>{if(!tex)return;const geo=new THREE.BufferGeometry();const p=[],u=[];for(const i of [0,1,2,0,2,3]){p.push(...pts[i]);u.push(...uv[i]);}
   geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));
   const m=litMat(new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide,color:new THREE.Color(sh,sh,sh),alphaTest:.5}),cl);g.add(new THREE.Mesh(geo,m));};
  const fl=(n,y,sh)=>face(n&&flatTex(n),[[x0,y,y0],[x1,y,y0],[x1,y,y1],[x0,y,y1]],[[0,0],[c.sx,0],[c.sx,c.sy],[0,c.sy]],sh);
  fl(c.top,H,1);fl(c.bot,0,1);
  const sides=[[[x0,y0],[x1,y0]],[[x1,y0],[x1,y1]],[[x1,y1],[x0,y1]],[[x0,y1],[x0,y0]]];
  sides.forEach(([a,b],k)=>{const n=c.sides[k];if(!n)return;const t=cutTex(n);if(!t)return;const len=Math.hypot(b[0]-a[0],b[1]-a[1]),vv=h/t.userData.h;
   face(t,[[a[0],0,a[1]],[b[0],0,b[1]],[b[0],H,b[1]],[a[0],H,a[1]]],[[0,1-vv],[len,1-vv],[len,1],[0,1]],1);});
  g.position.set(c.x-c.x0,Y(c.zNow),c.y-c.y0);c.mesh=g;return g;}
function redrawCube(c){if(c.mesh){cubeGroup.remove(c.mesh);c.mesh.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});}cubeGroup.add(cubeMesh(c));}
/* ---------- creatures ----------
   Pictures come from THUNDER.GLB: a map's monster record names its entry there (+0x2f), and the entry names the first frame.
   Script event 15 makes one creature: 15 type square height ... (type numbers are the same on every map, so the names and
   pictures are learnt from all maps' monster lists). At most 50 at once, as in the game. They stand still until fights come. */
function monPic(t){const p=monPics.get(t.gfx);if(p&&dat.get(p))return p;const g=T.MONPIC[t.name];return g&&dat.get(g+'wlk00')?g+'wlk00':null;}
async function learnMonsters(){const g=gen;for(const n of T.MAPS){if(gen!==g&&!M)return;try{const b=await src(n+'.MAP');if(!b)continue;const C=T.readChunks(b);
  for(const t of T.readThings(C,glb))if(t.tag==='MON'&&t.name&&!monTypes.has(t.kind))monTypes.set(t.kind,{name:t.name,gfx:t.gfx,hp:t.hp,exp:t.exp,fight:t.fight});}catch(e){}await new Promise(r=>setTimeout(r,0));}}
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
 const zz=floorAt(x,y,(z||P.z)+40)??z??0;const f={sp,name:info.name,kind:info.kind,x,y,z:zz,hp:info.hp||20,max:info.hp||20,exp:info.exp||0,fight:info.fight||(monTypes.get(info.kind)||{}).fight||null,base,fr,state:'idle',t:Math.random()*2,heading:Math.random()*6.28,frame:pic,flip:false,hurt:0};
 monGroup.add(sp);foes.push(f);setFoeFrame(f,pic,false);placeFoe(f);return f;}
function setFoeFrame(f,name,flip){if(f.frame===name&&f.flip===flip)return;const tx=spriteTex(name);if(!tx)return;f.frame=name;f.flip=flip;f.sp.material.map=tx;f.sp.material.needsUpdate=true;
 const w=tx.userData.w/128,h=tx.userData.h/128;f.sp.scale.set(flip?-w:w,h,1);f.sp.center.set(Math.max(0,Math.min(1,tx.userData.cx/tx.userData.w)),0);f.h=h;}
function placeFoe(f){f.sp.position.set(f.x,Y(f.z),f.y);const l=f.sp.material.userData.lt;if(l){const v=thingLight(f.x,f.y);l.value.set(v[0]-(fight&&fight.target===f&&HUD&&!LAB?64:0),v[1]);}}
function foeView(f){/* which of the 8 views the camera sees */const a=Math.atan2(P.x-f.x,P.y-f.y),rel=((a-f.heading)%(Math.PI*2)+Math.PI*3)%(Math.PI*2)-Math.PI;
 const s=((Math.round(rel/(Math.PI/4))%8)+8)%8;return s<=4?{v:s,flip:false}:{v:8-s,flip:true};}
function spawnMonster(type,x,y,z){const ty=monTypes.get(type);if(!ty)return null;const f=makeFoe(Object.assign({kind:type},ty),x+.5+(Math.random()-.5)*.4,y+.5+(Math.random()-.5)*.4,z);return f?ty.name:null;}
function buildFoes(){foes=[];for(const t of T.readThings(M.chunks,glb))if(t.tag==='MON'&&t.name){const ty=monTypes.get(t.kind)||t;makeFoe(Object.assign({},t,{hp:t.hp||ty.hp,exp:t.exp||ty.exp}),t.x,t.y,t.z);}}
function canSee(f){const d=Math.hypot(P.x-f.x,P.y-f.y);if(d>8)return false;const n=Math.ceil(d*4);let px=Math.floor(f.x),py=Math.floor(f.y);
 for(let i=1;i<=n;i++){const x=f.x+(P.x-f.x)*i/n,y=f.y+(P.y-f.y)*i/n,qx=Math.floor(x),qy=Math.floor(y);
  if(qx!==px&&wallBetween(px,py,qx,py,f.z))return false;if(qy!==py&&wallBetween(qx,py,qx,qy,f.z))return false;px=qx;py=qy;}return true;}
function foeStep(f,dx,dy){/* move like the party moves: walls, doors, steps */const nx=f.x+dx,ny=f.y+dy,ax=Math.floor(f.x),ay=Math.floor(f.y),bx=Math.floor(nx),by=Math.floor(ny);
 if(bx!==ax&&wallBetween(ax,ay,bx,ay,f.z))return false;if(by!==ay&&wallBetween(bx,ay,bx,by,f.z))return false;const fl=floorAt(nx,ny,f.z);if(fl===null||fl>f.z+STEP||fl<f.z-200)return false;
 for(const o of foes)if(o!==f&&o.state!=='dead'&&Math.hypot(o.x-nx,o.y-ny)<.45&&Math.hypot(o.x-nx,o.y-ny)<Math.hypot(o.x-f.x,o.y-f.y))return false;
 f.x=nx;f.y=ny;f.z=fl;return true;}
function stepFoes(dt){for(const f of foes){if(f.state==='dead')continue;f.t+=dt;const d=Math.hypot(P.x-f.x,P.y-f.y);
  if(f.state==='dying'){const n=f.fr.dth;const k=Math.min(n-1,Math.floor(f.t*8));if(n)setFoeFrame(f,f.base+'dth'+String(k).padStart(2,'0'),false);if(k>=n-1&&f.t*8>=n){f.state='dead';f.sp.visible=false;}placeFoe(f);continue;}   /* the body goes when its last death frame has shown */
  if(f.state==='idle'&&!busy&&fight===null&&canSee(f))f.state='chase';
  if(f.state==='chase'&&fight===null&&!busy){f.heading=Math.atan2(P.x-f.x,P.y-f.y);if(d>MELEE){const sp=1.4*dt,ux=(P.x-f.x)/d,uy=(P.y-f.y)/d;if(!foeStep(f,ux*sp,uy*sp)){foeStep(f,ux*sp,0)||foeStep(f,0,uy*sp);}}
   else startFight();}
  if(f.state==='chase'&&d>14)f.state='idle';
  /* frame */
  if(f.attack>0){f.attack-=dt;const n=f.fr.atk;if(n){const k=Math.min(n-1,Math.floor((.6-f.attack)/.6*n));setFoeFrame(f,f.base+'atk'+String(Math.max(0,k)).padStart(2,'0'),false);}}
  else if(f.fr.wlk>=5){const per=Math.floor(f.fr.wlk/5),{v,flip}=foeView(f),moving=f.state==='chase'&&d>MELEE&&fight===null;const step=moving?Math.floor(f.t*8)%per:0;
   setFoeFrame(f,f.base+'wlk'+String(v*per+step).padStart(2,'0'),flip);}
  if(f.hurt>0){f.hurt-=dt;f.sp.material.color.setRGB(1,f.hurt>0?.4:1,f.hurt>0?.4:1);}
  placeFoe(f);}}
/* ---------- the party and fights ----------
   Fights work as the game's do (rule book pages 7-10): when a creature reaches the party the Combat Menu opens and each character
   in turn picks an action; then the creatures beside the party strike. Creature health is the game's own. The classic Combat Menu below
   uses the program's own rules for blows, damage and initiative (combat.js, read from MAIN.EXE); this older simple fight is the lab's. */
const MELEE=1.05;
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
function foesNear(r){return foes.filter(f=>f.state==='chase'&&Math.hypot(P.x-f.x,P.y-f.y)<=r);}
function startFight(){if(fight||busy||fallen||performance.now()<fleeUntil)return;const near=foesNear(MELEE+.3);if(!near.length)return;
 if(HUD&&!LAB&&CB){classicFight(near);return;}
 fight={who:-1,round:1};for(const m of party)m.def=false;log('⚔ combat with '+near.map(f=>f.name).join(', '));if(document.exitPointerLock)document.exitPointerLock();for(const k in keys)keys[k]=false;nextTurn();}
function target(){const near=foesNear(MELEE+.5).filter(f=>!condOn(f,'charm')).sort((a,b)=>Math.hypot(P.x-a.x,P.y-a.y)-Math.hypot(P.x-b.x,P.y-b.y));return near[0]||null;}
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
function foesStrike(){if(!fight)return;$('cbt').style.display='none';const near=foesNear(MELEE+.5);let i=0;
 const one=()=>{if(!fight)return;if(i>=near.length){fight.who=-1;fight.round++;if(party.every(m=>m.hp<=0)){partyFalls();return;}nextTurn();return;}
  const f=near[i++];if(f.state!=='chase'){one();return;}const live=party.filter(m=>m.hp>0);if(!live.length){partyFalls();return;}const m=live[Math.floor(Math.random()*live.length)];
  f.attack=.6;f.heading=Math.atan2(P.x-f.x,P.y-f.y);playSound(1001);
  if(Math.random()*100<(m.def?35:60)-Math.max(0,m.st[1]-12)*2){const n=roll(1,Math.max(2,Math.round(1+f.max/25)));m.hp=Math.max(0,m.hp-n);say2('The '+f.name+' strikes '+m.name.split(' ')[0]+' for '+n+'.'+(m.hp<=0?' '+m.name.split(' ')[0]+' falls!':''));}
  else say2('The '+f.name+' misses '+m.name.split(' ')[0]+'.');drawParty();menuWait(650).then(one);};
 one();}
function endFight(msg){fight=null;setTimeout(musicNow,0);hudState.combat=null;$('cbt').style.display='none';say2(msg);drawParty();}
/* ---------- the classic Combat Menu (combat.js has the rules, combat.yaml the menus and numbers) ----------
   Each standing character in turn is given an order from the bar along the bottom ("<name>'s last order was : ...");
   when all have one the round is fought: the orders in party order, then each creature beside the party strikes. */
function classicFight(near){setTimeout(musicNow,0);fight={classic:true,who:-1,round:1,menu:'main',back:[],target:null,busy:false};for(const m of party){m.order=null;m.def=false;m.hidden=false;m.aim=0;}
 log('⚔ combat with '+near.map(f=>f.name).join(', '));if(document.exitPointerLock)document.exitPointerLock();for(const k in keys)keys[k]=false;cNext();}
function cNext(){if(!fight)return;if(!target()){cWon();return;}
 do{fight.who++;}while(fight.who<party.length&&party[fight.who].hp<=0);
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
const wait=ms=>menuWait(ms);
async function cSay(t){log('  '+t);if(hudState.combat){hudState.combat.order=t;hudState.combat.tip='';}else say2(t);await wait((OPT.delay|0)*20);}   /* (game) the message delay: that many ticks of 50 a second */
async function cRound(){if(!fight)return;fight.busy=true;const R=fight.round;hudState.combat.resolving=true;hudState.combat.icons=hudState.combat.icons.map(x=>x&&Object.assign({},x,{ok:false}));
 /* (game) everyone acts in order of initiative, highest first: a character Dexterity / 2 plus a roll under Dexterity, less
    the weight carried / (Strength x 10) (feinting or fleeing goes first); a creature its speed / 2 plus a roll under it */
 const rnd=n=>n>0?Math.floor(Math.random()*n):0,actors=[];
 for(const m of party)if(m.hp>0&&m.order&&m.order!=='none'){const dx=m.st[1]|0,w=[...Object.values(m.equip||{}),...(m.pack||[])].reduce((a,id)=>a+((CB.item(id)||{}).weight|0),0);
  actors.push({m,init:(m.order==='feint'||m.order==='flee')?20000:Math.max(0,CB.scale(Math.trunc(dx/2)+rnd(dx)-Math.trunc(w/Math.max(1,(m.st[0]|0)*10)),true)),tie:rnd(100)});}
 for(const f of foesNear(MELEE+.5))if(f.state==='chase'&&f.hp>0){const sp=(f.fight&&f.fight.speed)|0;actors.push({f,init:Math.max(0,CB.scale(Math.trunc(sp/2)+rnd(sp),false)),tie:rnd(100)});}
 actors.sort((a,b)=>b.init-a.init||b.tie-a.tie);
 for(const a of actors){if(!fight)return;
  if(a.f){if(a.f.hp<=0||a.f.state!=='chase')continue;await foeAct(a.f,R);if(!fight)return;if(party.every(m=>m.hp<=0)){hudState.combat=null;partyFalls();return;}continue;}
  const m=a.m;if(m.hp<=0)continue;const who=m.name.split(' ')[0];
  hudState.combat.portrait=m.portrait;hudState.combat.hp=m.hp;hudState.combat.maxhp=m.max;const t=(fight.target&&fight.target.hp>0&&fight.target.state==='chase')?fight.target:target();
  const o=m.order;
  if(o==='flee'){if(Math.random()<(CB.N.flee_chance||.5)){const t2=target();if(t2){const d=Math.hypot(P.x-t2.x,P.y-t2.y)||1;for(let i=0;i<6;i++)tryMove((P.x-t2.x)/d*.25,(P.y-t2.y)/d*.25);}fleeUntil=performance.now()+3500;await cSay('The party flees!');endFight('The party flees!');return;}await cSay(who+' fails to get away.');continue;}
  if(o==='dodge')continue;   /* (game) nothing on its turn; its defence is doubled when struck */
  if(o==='stop_thrust'){m.braced=R;await cSay(m.name+' braces '+(m.gender==='f'?'her':'his')+' weapon for attack.');continue;}
  if(o==='hide'){const t0=target();m.hidden=!!t0&&TSCombat.contest(CB.skill(m,'stealth'),foeFighter(t0).v.hands[0].attack,5).r>0;await cSay(m.name+' attempts to hide in shadows '+(m.hidden?'and succeeds.':'and fails.'));continue;}
  if(o==='aim'){m.aim=(m.aim|0)+1;await cSay(who+' takes aim.');continue;}
  /* talking (game): fast talk against the foes; see combat.js for the program's quirks */
  if(o==='confuse'){if(t){const r=TSCombat.contest(CB.skill(m,'fast_talk'),Math.trunc((t.exp|0)/10),5).r;if(r<0){t.dazed=R;await cSay(m.name+' confuses '+t.name+' with unintelligible blather.');}else await cSay(m.name+' unintelligible blather has no effect on the '+t.name);}continue;}
  if(o==='parlay'||o==='bribe'){const fs=foesNear(MELEE+.5).filter(f=>f.hp>0);if(!fs.length)continue;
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
  if(o==='spell'){await castSpell(m,m.cast);if(!target()){cWon();return;}continue;}
  if(!t)continue;
  if(o==='feint'){const ok=CB.feint(fighter(m),foeFighter(t));await cSay(m.name+' attempts a feint on the '+t.name+' '+(ok?'and succeeds.':'and fails.'));continue;}
  /* blows, as the program deals them: each hand's blows in turn; the shield hand only for a shield bash (the weapon hand
     strikes first, as a standard attack); when a foe falls, the blows left go to the next */
  const A=fighter(m);let tt=t;t.heading=Math.atan2(P.x-t.x,P.y-t.y);
  for(let hd=0;hd<2&&tt;hd++){const h=A.v.hands[hd];if(!h.type&&hd===1)continue;if(h.type==='shield'&&o!=='shield_bash')continue;
   const oo=o==='shield_bash'&&h.type!=='shield'?'standard':(o==='backstab'&&!m.hidden?'standard':o);
   const n=h.blows|0;   /* Haste and Slow are in the hand's blows already (combat.js) */
   for(let k=0;k<n&&tt;k++){const r=CB.strike(A,foeFighter(tt),hd,oo);
    if(r.hit)learnSkill(m,r.skill,r.hard);if(r.hit&&r.damage>0){const d=r.damage;tt.hp-=d;tt.hurt=.25;playSound(1001);if(tt.cond)delete tt.cond.sleep;}
    await cSay(r.text);
    if(tt.hp<=0){tt.state='dying';tt.t=0;expTotal+=tt.exp;giveExp(Math.trunc(tt.exp/party.filter(q=>q.hp>0).length));await cSay(tt.name+' dies');tt=target();}}}
  if(o==='backstab')m.hidden=false;if(o==='shoot'||o==='missile_vitals')m.aim=0;
  if(!target()){cWon();return;}}
 await roundEnd();}
/* the two sides of a blow, for the fight rules (combat.js) */
function fighter(m){return {name:m.name,m,v:CB.values(m),order:m.order,pronoun:m.gender==='f'?'her':'his'};}
function foeFighter(f){if(!f.fv)f.fv=CB.monValues(f);const on=k=>condOn(f,k);let v=f.fv;
 /* (game) blinded: attack a tenth; asleep or held: defence 1 */
 if(on('blind')||on('sleep')||on('paralyse')){v=JSON.parse(JSON.stringify(v));if(on('blind'))v.hands.forEach(h=>h.attack=Math.trunc(h.attack/10));if(on('sleep')||on('paralyse'))v.defence=[1,1];}
 return {name:f.name,f,v,order:'standard',pronoun:'its'};}
/* one creature's turn: it picks a standing character and deals each hand's blows (a braced character counters first) */
async function foeAct(f,R){if(f.dazed===R)return;if(condOn(f,'sleep')||condOn(f,'paralyse'))return;
  /* (game) a charmed creature changes sides: it fights its own kind (MAIN.EXE 0x218624); with none left it does nothing */
  if(condOn(f,'charm')){const o=foesNear(MELEE+.5).filter(g=>g!==f&&g.hp>0&&g.state==='chase'&&!condOn(g,'charm'))[0];if(!o)return;
   const A=foeFighter(f),D=foeFighter(o);f.attack=.6;f.heading=Math.atan2(o.x-f.x,o.y-f.y);
   for(let hd=0;hd<2&&o.hp>0;hd++)for(let k=0;k<(A.v.hands[hd].blows|0)&&o.hp>0;k++){const r=CB.strike(A,D,hd,'standard');if(r.hit&&r.damage>0){o.hp-=r.damage;o.hurt=.25;if(o.cond)delete o.cond.sleep;}await cSay(r.text);}
   if(o.hp<=0){o.state='dying';o.t=0;await cSay(o.name+' dies');}return;}
  const live=party.filter(m=>m.hp>0);if(!live.length)return;
  const m=live[Math.floor(Math.random()*live.length)],who=m.name.split(' ')[0];f.attack=.6;f.heading=Math.atan2(P.x-f.x,P.y-f.y);playSound(1001);
  if(m.braced===R){m.braced=null;const B=fighter(m),F=foeFighter(f);for(let hd=0;hd<2&&f.hp>0;hd++){const h=B.v.hands[hd];if(!h.type&&hd)continue;if(h.type==='shield')continue;
    for(let k=0;k<(h.blows|0)&&f.hp>0;k++){const r=CB.strike(B,F,hd,'stop_thrust');if(r.hit)learnSkill(m,r.skill,r.hard);if(r.hit&&r.damage>0){f.hp-=r.damage;f.hurt=.25;}await cSay(r.text);}}
   if(f.hp<=0){f.state='dying';f.t=0;expTotal+=f.exp;giveExp(Math.trunc(f.exp/party.filter(q=>q.hp>0).length));await cSay(f.name+' dies');return;}}
  const A=foeFighter(f),D=fighter(m);
  for(let hd=0;hd<2&&m.hp>0;hd++)for(let k=0;k<(A.v.hands[hd].blows|0)&&m.hp>0;k++){const r=CB.strike(A,D,hd,'standard');
   if(r.hit&&r.damage>0){const n=Math.max(0,r.damage);m.hp=Math.max(0,m.hp-n);if(n){m.splat=n;m.splatUntil=performance.now()+900;}}
   await cSay(r.text+(m.hp<=0?'. '+who+' falls!':''));}}
async function roundEnd(){if(!fight)return;if(party.every(m=>m.hp<=0)){hudState.combat=null;partyFalls();return;}
 fight.round++;fight.who=-1;fight.busy=false;if(hudState.combat)hudState.combat.resolving=false;for(const m of party)m.order=null;cNext();}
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
/* (game) a spell's picture, frame by frame, each for its spell's time in 50ths of a second (0: one frame's drawing,
   about a 50th). SMLTWINK sparkles over the portrait of the one it reaches (Aid and Magical Barrier: every standing
   member), 8 left and 8 above the portrait (MAIN.EXE 0x1fba84); the others fill the view. */
async function playOverlay(name,ticks,at){const fr=hudArt&&hudArt.shp(name);if(!fr||!fr.length)return;const ms=Math.max(1,ticks|0)*20;
 for(const f of fr){hudState.overlay=f;hudState.overlayAt=at||null;await wait(ms);}hudState.overlay=null;hudState.overlayAt=null;}
/* casting, as the program does it (spells.yaml; read from MAIN.EXE's code): the power level L is the steps bought on the
   panel (from 1); the caster's strength is Cast spells / 10 x (L + 1); a creature resists a spell with its experience / 5
   (a character with Will x level) in a contest against that strength. Damage always lands: each kind's dice x L plus its
   bonus, less armour. Healing: (d + (L + 1) x d) d6. How long sleep, nets, blindness and charms last, and what Strength,
   Armor, Barrier and Haste add, follow the program's numbers where read, else ours (marked) */
/* how long a spell's condition is set for, beyond the clocks: lasts[0] x lasts[1] x the power level (spells.yaml, from MAIN.EXE) */
function lastsOf(sp,L){const l=sp.lasts||[0,0];return (l[0]|0)*(l[1]|0)*L;}
async function castSpell(m,c){const who=m.name,R=RULES,sp=(R.spells||[]).find(x=>x.id===c.id);if(!sp)return;
 if(m.mp<c.cost){await cSay(m.name+' has insufficient mana to cast spells');return;}m.mp-=c.cost;
 {const k=(RULES.spells||[]).indexOf(sp);if(k>=0)playSound(2000+k);}   /* (game) each spell's own sound, SOUND/2000+n.MEL */
 if(sp.picture&&OPT.anim){let at=null;if(sp.picture==='SMLTWINK'){const PT=[[56,171],[91,171],[126,171],[161,171],[196,171],[231,171]],who=(c.id==='aid'||c.id==='magical_barrier')?party.filter(p=>p.hp>0):[c.on&&party.includes(c.on)?c.on:m];
   at=who.map(p=>PT[party.indexOf(p)]).filter(Boolean).map(([x,y])=>[x-8,y-8]);}
  await playOverlay(sp.picture,sp.picture_ticks,at);}
 const L=Math.max(1,c.power|0),dice=sp.dice||Array(9).fill(0),bonus=sp.bonus||Array(9).fill(0),d6=n=>{let t=0;for(let i=0;i<n;i++)t+=roll(1,6);return t;};
 const value=c.value!=null?c.value:Math.trunc(CB.skill(m,'cast_spells')/10)*(L+1);
 let mult=value<=(sp.min_skill|0)?1:Math.trunc((value-(sp.min_skill|0))/Math.max(1,sp.bonus_every||50))+1;mult+=Math.trunc(L/(c.id==='haste'?10:5));mult=Math.min(10,mult);
 const resists=f=>{const F=f.fight||{};if(F.flags&2)return true;let r=Math.trunc((f.exp|0)/5);if(F.flags&1)r*=5;return TSCombat.contest(r,value,1).r>0;};
 const foesHere=foesNear(MELEE+.5).filter(f=>f.state==='chase'&&f.hp>0);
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
 if(['sleep','paralyse','blind','charm'].includes(sp.kind)||c.id==='slow'){const word={sleep:'and is put to sleep.',paralyse:'is paralyzed.',blind:'is blinded.',charm:'is charmed.'}[sp.kind]||'is slowed.';
  for(const f of foeList){if(resists(f)){await cSay(f.name+' resists and is unaffected.');continue;}
   /* (game) the condition lasts as condUntil says; Slowed does nothing to a creature (the program only works it into characters' blows) */
   setCond(f,sp.kind==='speed'?'slow':sp.kind,lastsOf(sp,L));
   await cSay(f.name+' fails to resist and '+word);}return;}
 if(sp.kind==='enhance'||sp.kind==='speed'||sp.kind==='dispel'){
  /* (game) Strength, Armor, Magical Barrier and Haste set a condition on each ally they reach, with the strength worked out
     above (at most 10); Haste cancels Slow and Slow cancels Haste (MAIN.EXE 0x1fdb3b, 0x1fdbd0) */
  const key={strength:'strength',armor:'armored',magical_barrier:'barrier',haste:'haste'}[c.id];
  if(key){for(const t of allyList){if(!t)continue;if(key==='haste'&&condOn(t,'slow')){delete t.cond.slow;condFx(t);continue;}setCond(t,key,lastsOf(sp,L),key==='haste'?Math.min(8,mult):mult);}}
  if(sp.kind==='dispel'){for(const f of foeList)f.cond={};}
  return;}
 await cSay(who+' casts '+sp.name+'.');}
/* ---------- CD music (music.yaml: three tracks per map; the GOG version has them as MUSIC/TrackNN.ogg) ---------- */
const MUS={el:null,track:0,want:0,map:0,fightOn:false,turn:0};
function musicRow(){const R=RULES&&RULES.music;return R&&R.find(r=>r.map===T.MAPS[mapNo-1]);}
function playTrack(n){if(MUS.track===n&&MUS.el&&!MUS.el.paused)return;const f=tracks.get(n);if(MUS.el){MUS.el.pause();MUS.el=null;}MUS.track=n;if(!f||!sndOn||!OPT.music)return;
 /* the CD track, decoded and played by the shared mixer */
 const a=MIX.file(f,{vol:.9*VOL(),onend:()=>{if(MUS.el!==a)return;MUS.turn^=1;MUS.track=0;musicNow();}});a.pause=()=>a.stop();MUS.el=a;}
function musicNow(){const r=musicRow();if(!r)return;playTrack(fight?r.fight:(MUS.turn?r.explore_next:r.explore));}
/* ---------- experience and levels (levels.yaml) ---------- */
function expFor(n){const L=RULES&&RULES.levels;if(!L)return Infinity;const t=L.experience;return n<t.length?t[n]:t[t.length-1]+(n-t.length+1)*(L.after_table||160000);}
function giveExp(n,list){const who=list||party.filter(q=>q.hp>0);for(const p of who)p.exp=(p.exp|0)+n;}
/* (game, MAIN.EXE 0x20f2d4, 0x214477, 0x210e77) A character rises a level only when a fight has been won, and only one
   level a fight: if their experience is past what the next level needs. The game then shows their sheet (Gen.levelUp):
   health grows by a roll of 1 to Health, at least Health / 4; mana by a roll of 1 to Intelligence, at least Intelligence / 4;
   then points for combat skills, the best of three rolls of 1 to Dexterity, and for the others, the best of three rolls of
   1 to Intelligence; each at least Dexterity / 4. (It also asks for sound 1139, which is not on the disc, so nothing plays.) */
function canLevel(p){return p.hp>0&&(p.exp|0)>expFor(p.level||1);}
function levelGains(p){const L=RULES.levels,S={str:0,dex:1,int:2,will:3,hlt:4},q=v=>Math.trunc(v/4);
 const gain=([st,fl])=>{const v=p.st[S[st]]|0;return Math.max(roll(1,Math.max(1,v)),Math.trunc(v/(fl||4)));};
 const [cs,os,n,fl]=Array.isArray(L.skill_points)?L.skill_points:['dex','int',3,4],best=st=>()=>{let b=0;for(let i=0;i<n;i++)b=Math.max(b,roll(1,Math.max(1,p.st[S[st]]|0)));return Math.max(b,Math.trunc((p.st[1]|0)/(fl||4)));};
 return {gain(){p.level=(p.level||1)+1;const hp=gain(L.health);p.max+=hp;p.hp+=hp;const mp=gain(L.mana);p.mmax=(p.mmax|0)+mp;p.mp=(p.mp|0)+mp;log('  '+p.name+' reaches level '+p.level+' (+'+hp+' health, +'+mp+' mana)');},combat:best(cs),other:best(os)};}
async function levelScreens(){if(!RULES||!party.some(canLevel)||!hudArt)return;const due=party.filter(canLevel);busy=true;document.exitPointerLock&&document.exitPointerLock();
 const F=new TSFront.Front(hudArt,frontIO()),G=new TSGen.Gen(F,RULES);$('front').hidden=false;FRQ.q.length=0;
 try{const sheets=party.map(sheetOf);for(const p of due){const c=sheets[party.indexOf(p)],g=levelGains(p),o={level:(p.level||1)+1,combat:g.combat,other:g.other,
   gain(){g.gain();Object.assign(c,{level:p.level,hp:p.hp,maxhp:p.max,mp:p.mp,maxmp:p.mmax});}};c.skills=p.skills=p.skills||{};await G.levelUp(c,sheets,o);p.weapon=CB.skill(p,CB.weaponSkill(p));}}
 catch(e){console.error(e);}$('front').hidden=true;busy=false;}
function cWon(){if(!fight)return;const msg='The way is clear.';fight=null;setTimeout(musicNow,0);hudState.combat=null;say2(msg);toast(msg);menuWait(1200).then(()=>levelScreens().catch(e=>console.error(e)));}

let fallen=false;
/* the whole party dead, as in the original: the nocturnal army (DEAD 0), then the words of the end (DEAD 1), then back to
   the start, where a saved game can be loaded */
async function partyDies(){fallen=true;fight=null;hudState.combat=null;busy=true;if(MUS.el){MUS.el.pause();MUS.el=null;MUS.track=0;}stopAllSound();
 const D=hudArt.shp('DEAD');for(const k of [0,1]){hudState.screen={draw:S=>{if(D[k])S.draw(D[k],0,0);for(let i=0;i<64000;i++)if(!S.px[i])S.px[i]=36;},move(){},down(){this.go&&this.go();},key(){this.go&&this.go();}};
  await new Promise(r=>{let over=false;const kh=e=>{e.preventDefault();e.stopPropagation();end();};const end=()=>{if(over)return;over=true;removeEventListener('keydown',kh,true);r();};hudState.screen.go=end;addEventListener('keydown',kh,true);setTimeout(end,20000);});}
 /* back to the main menu: the party as the game starts it, everything else as a new game */
 hudState.screen=null;busy=true;fallen=false;hudOff();for(const k in vars)delete vars[k];for(const k in TS_)delete TS_[k];doorsByMap={};doors=null;objSwaps={};placedObjs={};picked.clear();gone.clear();for(const k in seen)delete seen[k];journal.length=0;expTotal=0;frontMain(true);}
function partyFalls(){if(HUD&&!LAB){partyDies();return;}if(fallen)return;fallen=true;fight=null;$('cbt').style.display='none';say2('The party has fallen. They wake where they came in, restored.');
 setTimeout(()=>{for(const m of party)m.hp=m.max;drawParty();const s=ENTRY[mapNo]||[32,32,0];loadMap(mapNo,s[0]+.5,s[1]+.5,angOf(s[2]),true);fallen=false;fleeUntil=performance.now()+3000;},1800);}
function say2(t){if(HUD&&!LAB){log('  '+t);hudState.note={t,until:performance.now()+2600};return;}log('  '+t);const e=$('cbtlog');e.textContent=t;e.style.display='block';clearTimeout(say2.t);say2.t=setTimeout(()=>e.style.display='none',2600);}
function hurtParty(n,why){for(const m of party)if(m.hp>0)m.hp=Math.max(0,m.hp-roll(1,n));drawParty();say2(why);if(party.every(m=>m.hp<=0))partyFalls();}
/* ---------- doors (game, MAIN.EXE 0x1bf9e9 loading, 0x1c3b96 the door loop, 0x1c40ab working one, 0x1d3217 drawing) ----------
   A door is a panel across its square, east-west or north-south, standing "off" 64ths of the way in (most stand in the middle
   of a doorway square). It lifts into the ceiling, or (flag 0x80) slides sideways; a negative speed sinks it or slides it
   the other way. States: 0 shut, 3 opening, 1 open, 2 shutting. Opening it moves "speed" (a lift: pixels; a slide: 64ths of
   the square) every 50th of a second, up to the picture's height less 1 (a lift) or 63 (a slide). An open door shuts again
   after 200 ticks, while the party is not fighting, unless it stays open. Each face of the panel is lit by the square on its
   side. Locked doors open with their key (held or carried) or a picked lock. */
let doorObjs=[],doorGroup=null,doorsByMap={};   /* door states are kept for every map visited, as the game keeps each map's state */
const dkey=(x,y)=>y*256+x;
function buildDoors(){if(doorGroup){scene.remove(doorGroup);doorGroup.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});}
 doorGroup=new THREE.Group();scene.add(doorGroup);doorObjs=[];const L=M.L;
 for(const t of T.readThings(M.chunks,glb)){if(!t.door)continue;const X=Math.floor(t.x),Yq=Math.floor(t.y),tex=wallTex(t.front);if(!tex||X<0||Yq<0||X>=W||Yq>=W)continue;
  const edge=(t.flags&0x10)?'n':'w',off=(t.off|0)/64,h=tex.userData.h,g=new THREE.Group(),back=t.back>0&&wallTex(t.back)||tex,slide=!!(t.flags&0x80),rev=(t.speed|0)<0;
  /* the line the panel stands on, and the squares on its two sides */
  const a=edge==='n'?[X,Yq+off]:[X+off,Yq+1],b=edge==='n'?[X+1,Yq+off]:[X+off,Yq],z0=Y(t.z),z1=Y(t.z+h);
  const cl=edge==='n'?thingLight(X+.5,Yq+off+.01):thingLight(X+off+.01,Yq+.5),cb=edge==='n'?thingLight(X+.5,Yq+off-.01):thingLight(X+off-.01,Yq+.5);
  /* a lifting door: nothing above the lower of the ceilings beside it shows; a sliding one: nothing past its doorway */
  const cz=[id(X,Yq),edge==='n'?id(X,Math.max(0,Yq-1)):id(Math.max(0,X-1),Yq)].map(i=>L.cZ[i]).filter(v=>v&&v<4000);
  {const wi=id(X,Yq),wz=L[edge+'Z'][wi];if(L[edge+'H'][wi]>0&&wz>=t.z+h/2)cz.push(wz);}
  const clip=[];if(!slide&&!rev&&cz.length)clip.push(new THREE.Plane(new THREE.Vector3(0,-1,0),Y(Math.min(...cz))));
  if(!slide&&rev)clip.push(new THREE.Plane(new THREE.Vector3(0,1,0),-z0));
  if(slide){if(edge==='n'){clip.push(new THREE.Plane(new THREE.Vector3(1,0,0),-X),new THREE.Plane(new THREE.Vector3(-1,0,0),X+1));}else{clip.push(new THREE.Plane(new THREE.Vector3(0,0,1),-Yq),new THREE.Plane(new THREE.Vector3(0,0,-1),Yq+1));}}
  for(const [tx,flip] of [[tex,false],[back,true]]){let pts=[[a[0],z0,a[1]],[b[0],z0,b[1]],[b[0],z1,b[1]],[a[0],z1,a[1]]];if(flip)pts=[pts[1],pts[0],pts[3],pts[2]];
   const geo=new THREE.BufferGeometry(),pp=[],uu=[],uv=[[0,0],[1,0],[1,1],[0,1]];for(const i of [0,1,2,0,2,3]){pp.push(...pts[i]);uu.push(...uv[i]);}
   geo.setAttribute('position',new THREE.Float32BufferAttribute(pp,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uu,2));
   g.add(new THREE.Mesh(geo,litMat(new THREE.MeshBasicMaterial({map:tx,alphaTest:.5,clippingPlanes:clip.length?clip:null}),flip?cb:cl)));}   /* front faces the square past the line, back the one before it */
  /* the square edges it closes, for walking and for working it: its line, or both edges of its square when it stands inside */
  const edges=off<.05?[[edge,X,Yq]]:off>.95?[[edge,edge==='n'?X:X+1,edge==='n'?Yq+1:Yq]]:[[edge,X,Yq],[edge,edge==='n'?X:X+1,edge==='n'?Yq+1:Yq]];
  const d={x:X,y:Yq,edge,off,edges,z:t.z,h,mesh:g,p:0,slide,rev,speed:Math.abs(t.speed|0),key:dkey(X,Yq),item:t.key|0,usedUp:!!(t.flags2&4),lockDiff:(t.flags&4)?-1:t.lockDiff|0,
   trig:ownTrig.get('DOOR:'+t.x+','+t.y)||null,stay:!!((t.flags&2)||(t.flags2&1)),sOpen:t.sOpen||116,sShut:t.sShut||117};doorGroup.add(g);doorObjs.push(d);
  if(!doors[d.key]){const st={s:0,locked:!!(t.flags&1)};if(t.flags&0x22)st.s=3;else if(t.flags&0x40)st.s=2;doors[d.key]=st;}
  const st=doors[d.key];if(st.s===1){d.p=1;placeDoor(d);}}}
const doorState=d=>doors[d.key]||(doors[d.key]={s:0});
const doorOn=(p,x,y)=>doorObjs.find(d=>d.edges.some(e=>e[0]===p&&e[1]===x&&e[2]===y));
function partyInDoorway(d){const R=RAD+.05;if(d.edge==='n'){const ly=d.y+d.off;return Math.abs(P.y-ly)<R+(d.edges.length>1?.5:0)&&P.x>d.x-R&&P.x<d.x+1+R;}const lx=d.x+d.off;return Math.abs(P.x-lx)<R+(d.edges.length>1?.5:0)&&P.y>d.y-R&&P.y<d.y+1+R;}
function placeDoor(d){const m=d.mesh;m.position.set(0,0,0);const k=d.p;if(!d.slide){m.position.y=Y(d.h*k)*(d.rev?-1:1);return;}const s=k*63/64*(d.rev?-1:1);if(d.edge==='n')m.position.x=s;else m.position.z=s;}
/* the door loop: every 50th of a second, as the game counts its clock */
function stepDoors(){const now=CLK.all;let n=now-doorClk;doorClk=now;if(n<=0||n>50)n=n>50?50:0;if(!n)return;
 for(const d of doorObjs){const st=doorState(d),full=d.slide?63:Math.max(1,d.h-1),step=n*d.speed/(d.slide?64:Math.max(1,d.h));
  if(st.s===3){d.p=Math.min(full/(d.slide?64:Math.max(1,d.h)),d.p+step);if(d.p>=full/(d.slide?64:Math.max(1,d.h))-1e-6){st.s=1;st.at=now;}placeDoor(d);}
  else if(st.s===1){if(!d.stay&&now-(st.at||0)>=200){st.s=2;st.at=now;playSound(1000+d.sShut);}}
  else if(st.s===2){if(fight){continue;}if(partyInDoorway(d))continue;d.p=Math.max(0,d.p-step);if(d.p<=0){st.s=0;}placeDoor(d);}}}
/* (game, MAIN.EXE 0x215d4c) learning by doing: when a skill succeeds against something harder than half the skill, the
   character banks a roll of 1 to (2 x how hard - the skill); once more than three times the skill is banked, the skill
   rises by one and the bank empties. The game does this for weapon blows that land, picked locks and the scripts' skill tests. */
function learnSkill(m,id,hard){if(!m||!id||!m.skills)return;const v=m.skills[id]|0;if(v<=0||v>=10000)return;const gap=2*(hard|0)-v;if(gap<=0)return;
 m.practice=m.practice||{};m.practice[id]=(m.practice[id]|0)+roll(1,gap);if(m.practice[id]>3*v){m.skills[id]=v+1;m.practice[id]=0;log('  '+m.name+"'s "+id.replace(/_/g,' ')+' rises to '+(v+1));if(CB)m.weapon=CB.skill(m,CB.weaponSkill(m));}}
/* (game, 0x1fe6d9, 0x1fe619) missiles launched by scripts: firebl1, ice1, light1, acidarr0, mgcmiss0, psndart. Each flies
   straight along its direction (0-255, 0 east, as the party faces) until it meets a wall or the party; then a random standing
   character takes dice d6 + bonus, less armour against its kind of damage. (ours) how fast they fly: the game's speed field is
   0x2000 and we take it as 8 units (an eighth of a square) every 50th of a second. */
const MISSILES=['firebl1','ice1','light1','acidarr0','mgcmiss0','psndart'];
function launchMissile(x,y,z,kind,dir,dice,bonus,dkind){const tx=spriteTex(MISSILES[kind]||MISSILES[0]);if(!tx)return;
 const sp=V.sprite(tx,{material:new THREE.SpriteMaterial({map:tx,alphaTest:.5,fog:true})});const w=tx.userData.w/128,h=tx.userData.h/128;sp.scale.set(w,h,1);sp.position.set(x,Y(z)+h/2,y);scene.add(sp);
 const ang=dir/256*Math.PI*2;missiles.push({sp,x,y,z,dx:Math.cos(ang),dy:-Math.sin(ang),dice,bonus,dkind,life:400});log('  a missile flies from '+x.toFixed(1)+','+y.toFixed(1));}
function stepMissiles(){for(const m of missiles){if(m.gone)continue;const v=8/64*50/TPS;   /* 8 units every 50th of a second, in our 18 game ticks a second */
  const nx=m.x+m.dx*v,ny=m.y+m.dy*v;if(--m.life<=0||(Math.floor(nx)!==Math.floor(m.x)||Math.floor(ny)!==Math.floor(m.y))&&wallBetween(Math.floor(m.x),Math.floor(m.y),Math.floor(nx),Math.floor(m.y),m.z)&&wallBetween(Math.floor(m.x),Math.floor(m.y),Math.floor(m.x),Math.floor(ny),m.z)){m.gone=true;continue;}
  m.x=nx;m.y=ny;m.sp.position.x=nx;m.sp.position.z=ny;
  if(Math.hypot(P.x-nx,P.y-ny)<.4&&Math.abs(P.z+EYE/2-m.z)<80){m.gone=true;const live=party.filter(q=>q.hp>0);if(live.length){const t=live[Math.floor(Math.random()*live.length)];let d=m.bonus|0;for(let k=0;k<m.dice;k++)d+=roll(1,6);
    const ar=CB?CB.partArmour(t,0,m.dkind):0;if(ar)d-=roll(1,ar);if(d>0){t.hp=Math.max(0,t.hp-d);t.splat=d;t.splatUntil=performance.now()+900;}drawParty();say2(t.name+' is hit for '+Math.max(0,d));if(party.every(q=>q.hp<=0))partyFalls();}}}
 for(const m of missiles)if(m.gone&&m.sp){scene.remove(m.sp);m.sp.material.dispose();m.sp=null;}missiles=missiles.filter(m=>!m.gone);}
/* an item held on the pointer (taken out of the sheet): its pouch picture becomes the pointer; right click puts it back */
function heldCursor(){heldCur=null;const it=held&&(RULES.items||[]).find(x=>x.id===held.id),fr=it&&hudArt&&hudArt.shp('ICON')[it.doll];
 if(fr){const cv=document.createElement('canvas');cv.width=fr.w;cv.height=fr.h;const g=cv.getContext('2d'),im=g.createImageData(fr.w,fr.h),P=hudArt.pal;for(let i=0;i<fr.w*fr.h;i++){const v=fr.px[i];if(!v)continue;im.data[i*4]=P[v*3];im.data[i*4+1]=P[v*3+1];im.data[i*4+2]=P[v*3+2];im.data[i*4+3]=255;}g.putImageData(im,0,0);
  heldCur='url('+cv.toDataURL()+') 0 0, auto';}}
function putBackHeld(){if(!held)return;const m=party[hudState.active|0]||party[0];m.pack=m.pack||[];const k=m.pack.indexOf(null);if(k>=0)m.pack[k]=held.id;else m.pack.push(held.id);log('  '+held.name+' put back');held=null;heldCur=null;}
/* the party works a door (0x1e9de6): its key opens the lock (a held key first, then any pouch), else the active member tries
   to pick it (0x215fab: Lock picking against how hard it is, if it can be picked); then the door opens, or shuts if it is open */
function useDoor(d){const st=doorState(d);
 if(st.locked&&d.item){const it=(RULES.items||[]).find(i=>i.num===d.item);if(it){const has=party.find(m=>(m.pack||[]).includes(it.id)||Object.values(m.equip||{}).includes(it.id));
   if(held&&held.num===d.item){st.locked=false;if(d.usedUp){held=null;heldCur=null;}log('  the held '+it.name+' opens the lock');}
   else if(has){st.locked=false;if(d.usedUp){const k=(has.pack||[]).indexOf(it.id);if(k>=0)has.pack.splice(k,1);}log('  the '+it.name+' opens the lock');}}}
 if(st.locked&&d.lockDiff>=0){const m=party[hudState.active|0];if(m&&m.hp>0){const ok=TSCombat.contest(CB.skill(m,'lock_picking'),d.lockDiff,1).r>0;
   if(ok){st.locked=false;learnSkill(m,'lock_picking',d.lockDiff);}toast(m.name+(ok?' successfully picks the lock on the door.':' fails to pick the lock on the door.'));log('  '+m.name+(ok?' picks':' fails to pick')+' the lock at '+d.x+','+d.y);}}
 workDoor(d,false);}
/* 0x1c40ab: a locked door does nothing unless forced (script event 2); an open or opening one shuts, else it opens */
function workDoor(d,force){const st=doorState(d);if(st.locked&&!force){log('  door '+d.x+','+d.y+' is locked');return;}
 if(st.s===1||st.s===3){st.s=2;st.at=CLK.all;playSound(1000+d.sShut);log('  door '+d.x+','+d.y+' shuts');}else{st.s=3;st.at=CLK.all;playSound(1000+d.sOpen);log('  door '+d.x+','+d.y+' opens');}}
function cubeAt(x,y,c,pad){pad=pad||0;return x>=c.x-pad&&x<=c.x+c.sx+pad&&y>=c.y-pad&&y<=c.y+c.sy+pad;}
/* ---------- walking ---------- */
/* the party's eyes are 56 above the floor: read from the running game (party z 556 standing on floor 500, and its eye
   height word 0x25503e is 50, which conditions take off: 506) */
const P={x:32.5,y:32.5,z:0,yaw:0,pitch:0,sq:''};const EYE=56,STEP=40,RAD=.22;
/* The ground under the party. A square has four flat surfaces (MAPF, MAPC, MAP1, MAP2), each a height and a picture, and the
   game draws each one from whichever side the eye is on: a "ceiling" at 500 seen from above is the ground (in front of
   the shop, the sand is MAP1 at 500 under an eave at 595-596). So the party stands on the highest surface it can reach,
   whichever layer it is in; with none in reach, the lowest one is returned, so the step up stops the party. */
function floorAt(x,y,top0){const cx=Math.floor(x),cy=Math.floor(y);if(cx<0||cy<0||cx>=W||cy>=W)return null;const L=M.L,i=id(cx,cy),reach=(top0===undefined?P.z:top0)+STEP;
 let best=null,low=null;for(const A of [L.fZ,L.cZ,L.uZ,L.tZ]){const z=A[i];if(!z||z>=4000)continue;if(z<=reach&&(!best||z>best[1]))best=[A,z];if(!low||z<low[1])low=[A,z];}
 const pick=best||low;let f=null;
 if(pick){const [A,z]=pick,fx=x-cx,fy=y-cy,b=cornerZ(A,cx+1,cy,z,i),c=cornerZ(A,cx+1,cy+1,z,i),d=cornerZ(A,cx,cy+1,z,i);f=z*(1-fx)*(1-fy)+b*fx*(1-fy)+c*fx*fy+d*(1-fx)*fy;}
 for(const k of cubes){const t=k.zNow+k.h;if(t<=reach&&cubeAt(x,y,k)&&(f===null||t>f||!best))f=t;}return f;}
/* the body: the centre and four points round it, from the knees to the top of the head */
const BODY=[[0,0],[RAD,0],[-RAD,0],[0,RAD],[0,-RAD]];
function overlap(k,x,y){if(!(k.zNow<P.z+EYE+8&&k.zNow+k.h>P.z+STEP))return 0;const ox=Math.min(x+RAD,k.x+k.sx)-Math.max(x-RAD,k.x),oy=Math.min(y+RAD,k.y+k.sy)-Math.max(y-RAD,k.y);return ox>0&&oy>0?ox*oy:0;}
/* blocks: never walk into one; if you already overlap one (it moved onto you), you may only move away from the middle of its pieces */
function blockOk(nx,ny){let now=0,next=0;const ids=new Set();for(const k of cubes){const a=overlap(k,nx,ny);if(a){next+=a;ids.add(k.id);}const o=overlap(k,P.x,P.y);if(o){now+=o;ids.add(k.id);}}
 if(next===0)return true;if(now===0)return false;if(next<now-1e-6)return true;
 let cx=0,cy=0,n=0;for(const k of cubes)if(ids.has(k.id)){cx+=k.x+k.sx/2;cy+=k.y+k.sy/2;n++;}cx/=n;cy/=n;return Math.hypot(nx-cx,ny-cy)>Math.hypot(P.x-cx,P.y-cy)+1e-6;}
function inBlock(k,x,y){return k.zNow<P.z+EYE+8&&k.zNow+k.h>P.z+STEP&&BODY.some(([ox,oy])=>cubeAt(x+ox,y+oy,k));}
function wallBetween(x0,y0,x1,y1,pz){/* a wall on the edge crossed blocks if it reaches from below the knees to above the feet */const L=M.L;let e=null;const Pz=pz===undefined?P.z:pz;
 if(x1>x0)e=['w',x1,y0];else if(x1<x0)e=['w',x0,y0];else if(y1>y0)e=['n',x0,y1];else if(y1<y0)e=['n',x0,y0];if(!e)return false;
 const [p,ex,ey]=e;if(ex<0||ey<0||ex>=W||ey>=W)return true;const dr=doorOn(p,ex,ey);if(dr&&dr.p<.7&&dr.z<Pz+STEP&&dr.z+dr.h>Pz+8)return true;
 const i=id(ex,ey),h=L[p+'H'][i],z=L[p+'Z'][i];return h>0&&z<Pz+STEP&&z+h>Pz+8;}
function tryMove(dx,dy){for(const [mx,my] of [[dx,dy],[dx,0],[0,dy]]){if(!mx&&!my)continue;const nx=P.x+mx,ny=P.y+my;
  const ok=BODY.every(([ox,oy])=>{const ax=Math.floor(P.x+ox),ay=Math.floor(P.y+oy),bx=Math.floor(nx+ox),by=Math.floor(ny+oy);
   if(ax!==bx&&wallBetween(ax,ay,bx,ay))return false;if(ay!==by&&wallBetween(bx,ay,bx,by))return false;const f=floorAt(nx+ox,ny+oy);if(f===null||f>P.z+STEP)return false;
   return true;})&&blockOk(nx,ny);   /* blocks: no walking in; if already overlapping one, only moves that get you further out */
  if(ok){P.x=nx;P.y=ny;return true;}}return false;}
/* the rule book's hot keys on the Adventure Screen: i inventory, c cast spell, m automap, o options. (Its s save, l load and d duck
   would clash with walking on W A S D, so those are on the screen's buttons.) */
addEventListener('keydown',e=>{if(!HUD||LAB||busy||fight||e.repeat)return;const k=e.key.toLowerCase();const go={i:()=>openSheet(hudState.active|0),c:()=>hudButton('spell'),m:openMap,o:openOptions}[k];if(go){e.preventDefault();go();}});
const keys={};addEventListener('keydown',e=>{if(busy)return;keys[e.code]=true;if((e.code==='KeyE'||e.code==='Space')&&!fight){e.preventDefault();useHere();}if(e.code==='KeyL')toggleLog();if(e.code==='KeyB')cycleLight();if(e.code==='KeyN')setSound(!sndOn);});
addEventListener('keyup',e=>keys[e.code]=false);
renderer.domElement.addEventListener('click',()=>{if(!busy&&renderer.domElement.requestPointerLock)renderer.domElement.requestPointerLock();});
addEventListener('mousemove',e=>{if(document.pointerLockElement!==renderer.domElement)return;P.yaw-=e.movementX*.0025;P.pitch=Math.max(-1.2,Math.min(1.2,P.pitch-e.movementY*.0025));});
for(const b of document.querySelectorAll('#touch button[data-k]')){const k=b.dataset.k;b.addEventListener('touchstart',e=>{e.preventDefault();keys[k]=true;});b.addEventListener('touchend',()=>keys[k]=false);b.addEventListener('touchcancel',()=>keys[k]=false);}
$('use').onclick=()=>useHere();
$('char').querySelector('.x').onclick=()=>{$('char').style.display='none';};
addEventListener('keydown',e=>{if(e.code==='Escape'&&$('char').style.display==='block'){e.preventDefault();$('char').style.display='none';}});
for(const b of document.querySelectorAll('#cbt button'))b.onclick=()=>{act(b.dataset.a);b.blur();};
addEventListener('keydown',e=>{if(fight&&fight.classic){const k=/^Digit([1-9])$/.exec(e.code)||/^F([1-9])$/.exec(e.code);if(k){e.preventDefault();cPick(+k[1]-1);}return;}if(!fight||$('cbt').style.display!=='block')return;const a={Digit1:'attack',Digit2:'defend',Digit3:'flee'}[e.code];if(a){e.preventDefault();act(a);}});
function cycleLight(){setLight(LIGHTS[(LIGHTS.indexOf(lightMode)+1)%LIGHTS.length]);toast('Light: '+{game:'the game\'s own, shade by shade',smooth:'the game\'s own, smoothed',bright:'bright, no darkness'}[lightMode]);}
/* game controllers (Bluetooth or USB) and key changes: see input/pad.js */
RabPad.setup({game:'thunderscape',title:'Thunderscape',menus:['#cbt','#msg','#char'],touch:{sel:'#touch',display:'flex'},active:()=>!!M,
 actions:[{id:'fwd',label:'Move forward',key:'KeyW',pad:['a1-','b12']},{id:'back2',label:'Move back',key:'KeyS',pad:['a1+','b13']},
 {id:'left',label:'Step left',key:'KeyA',pad:['a0-']},{id:'right',label:'Step right',key:'KeyD',pad:['a0+']},
 {id:'turnL',label:'Turn left',key:'ArrowLeft',pad:['b14']},{id:'turnR',label:'Turn right',key:'ArrowRight',pad:['b15']},
 {id:'run',label:'Run',key:'ShiftLeft',pad:['b10','b4']},{id:'use',label:'Use',key:'KeyE',pad:['b0']},
 {id:'light',label:'Change the light',key:'KeyB',pad:['b3']},{id:'log',label:'Trigger log',key:'KeyL',pad:['b11']},{id:'sound',label:'Sound on or off',key:'KeyN'}],
 look:(dx,dy)=>{if(busy)return true;P.yaw-=dx;P.pitch=Math.max(-1.2,Math.min(1.2,P.pitch-dy));return true;}});
$('padbtn').onclick=()=>{RabPad.openSetup();$('padbtn').blur();};
$('lightbtn').onclick=()=>{cycleLight();$('lightbtn').blur();};setLight(lightMode);
let drag=null;renderer.domElement.addEventListener('touchstart',e=>{const t=e.changedTouches[0];drag=[t.clientX,t.clientY,t.identifier];},{passive:true});
renderer.domElement.addEventListener('touchmove',e=>{if(!drag)return;const t=[...e.touches].find(t=>t.identifier===drag[2]);if(!t)return;P.yaw-=(t.clientX-drag[0])*.005;P.pitch=Math.max(-1.2,Math.min(1.2,P.pitch-(t.clientY-drag[1])*.005));drag=[t.clientX,t.clientY,t.identifier];},{passive:true});
/* ---------- maps ---------- */
async function loadMap(no,x,y,yaw,pickSpot,z){const name=T.MAPS[no-1];$('status').textContent='Loading '+name+'...';
 const b=await src(name+'.MAP');if(!b){toast('Map '+name+' is not on this CD.');$('status').textContent=T.MAPS[mapNo-1]+' · '+trig.length+' scripts';$('mapsel').value=mapNo;return;}
 hudState.combat=null;hudState.spell=null;hudState.onSpell=null;hudState.onSpellMove=null;if(fight)fight=null;
 M=T.readMap(b);const newMap=mapNo!==no||!MUS.track;if(doors)doorsByMap[mapNo]=doors;mapNo=no;if(newMap){MUS.turn=0;setTimeout(musicNow,0);}trig=T.readTriggers(M.chunks.TRIG.data);ownTrig=new Map();for(const th of T.readThings(M.chunks,glb))if(th.trig){const t=Object.assign(th.trig,{x:Math.floor(th.x),y:Math.floor(th.y),own:true});trig.push(t);ownTrig.set(th.tag+':'+th.x+','+th.y,t);}texts=M.chunks.TTXT?T.readTexts(M.chunks.TTXT.data):new Map();gen++;stopAllSound();if(monGroup){scene.remove(monGroup);monGroup.traverse(o=>{if(o.material)o.material.dispose();});}monGroup=new THREE.Group();scene.add(monGroup);spawned=0;fight=null;if($('cbt'))$('cbt').style.display='none';doors=doorsByMap[no]||{};lastSq=null;for(const m of missiles)m.gone=true;stepMissiles();LG.fill(0);lgs=[];currents=new Map();slides=[];wade=0;build();buildCubes();buildDoors();buildFoes();P.fallFrom=undefined;$('mapsel').value=no;
 if(pickSpot&&!roomy(Math.floor(y)*64+Math.floor(x))){/* no floor here: start on the nearest square with one */let best=null,bd=1e9;for(let i=0;i<4096;i++)if(M.L.fZ[i]&&roomy(i)){const d=Math.hypot((i&63)+.5-x,(i>>6)+.5-y);if(d<bd){bd=d;best=i;}}if(best!==null){x=(best&63)+.5;y=(best>>6)+.5;}}
 P.x=x;P.y=y;P.yaw=yaw;P.z=z===undefined?(M.L.fZ[id(Math.floor(x)&63,Math.floor(y)&63)]||0):z;P.z=floorAt(x,y)??P.z;P.sq='';$('status').textContent=name+' · '+trig.length+' scripts';log('— '+name+' —');}
function roomy(i){const x=i&63,y=i>>6,z=M.L.fZ[i];if(x<1||y<1||x>62||y>62)return false;
 for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const j=(y+dy)*64+x+dx;if(!M.L.fZ[j]||Math.abs(M.L.fZ[j]-z)>40)return false;}
 return !M.L.nH[i]&&!M.L.wH[i]&&!M.L.nH[i+64]&&!M.L.wH[i+1];}
/* ---------- scripts ---------- */
function log(s){const l=$('log');l.textContent+=s+'\n';if(l.textContent.length>20000)l.textContent=l.textContent.slice(-15000);l.scrollTop=l.scrollHeight;}
function toggleLog(){const l=$('log');l.style.display=l.style.display==='block'?'none':'block';}$('logbtn').onclick=toggleLog;
let toastT=0;function toast(t){const e=$('toast');e.textContent=t;e.style.display='block';clearTimeout(toastT);toastT=setTimeout(()=>e.style.display='none',3200);}
/* a message, with answer buttons from the game's ~(n*Word) marks */
/* classic screen: the text goes in the 3D window as the original draws it; answers are the gold words, chosen by
   clicking them or pressing their number; with no answers a click or Space carries on */
function textLines(text){const F=hudArt&&hudArt.font('SMALL'),pieces=[];let n=0;
 String(text).replace(/[\x00-\x09\x0b\x0c\x0e-\x1f]/g,'').split(/(~\(\d*\*\d*:?[^)]*\))/).forEach(part=>{const m=part.match(/^~\((\d*)\*(\d*):?([^)]*)\)$/);
  if(m){n++;pieces.push({s:m[3].trim(),n:+(m[1]||m[2])||n});}else for(const w of part.split(/(\s+)/))if(w)pieces.push({s:w.replace(/\s+/g,' ')});});
 const lines=[];let line=[],w=0;const W=282,wd=s=>F?F.width(s):s.length*5;
 for(const p of pieces){if(p.s===' '){if(line.length){line.push(p);w+=wd(' ');}continue;}if(w+wd(p.s)>W&&line.length){while(line.length&&line[line.length-1].s===' ')line.pop();lines.push(line);line=[];w=0;}line.push(p);w+=wd(p.s);}
 if(line.length)lines.push(line);
 return {lines,answers:pieces.filter(p=>p.n).map(p=>p.n)};}
function sayClassic(text){journal.push(String(text).replace(/~\((\d*)\*(\d*):?([^)]*)\)/g,'$3').replace(/[\x00-\x1f]/g,''));return new Promise(res=>{const {lines,answers}=textLines(text);
 busy=true;for(const k in keys)keys[k]=false;if(document.exitPointerLock)document.exitPointerLock();
 hudState.text=lines;hudState.textY=Math.min(118,164-lines.length*9);
 const done=v=>{hudState.text=null;hudState.onText=null;busy=false;removeEventListener('keydown',kh,true);res(v);};
 hudState.onText=(x,y)=>{if(answers.length){const k=HUD.word(x,y);if(k)done(k);}else done(0);};
 const kh=e=>{const k=+e.key;if(answers.length){if(answers.includes(k)){e.preventDefault();e.stopPropagation();done(k);}}
  else if(e.code==='Space'||e.code==='Enter'||e.code==='Escape'){e.preventDefault();e.stopPropagation();done(0);}};
 addEventListener('keydown',kh,true);});}
function say(text){if(HUD&&!LAB)return sayClassic(text);return new Promise(res=>{const ans=[];const clean=text.replace(/~\((\d*)\*(\d*):?([^)]*)\)/g,(m,a,b,w)=>{ans.push({n:+(a||b)||ans.length+1,w:w.trim()});return w.trim();}).replace(/[\x00-\x09\x0b\x0c\x0e-\x1f]/g,'');
 busy=true;$('mapsel').disabled=$('files').disabled=true;for(const k in keys)keys[k]=false;if(document.exitPointerLock)document.exitPointerLock();
 const m=$('msg');m.querySelector('.t').textContent=clean;const bb=m.querySelector('.b');bb.innerHTML='';const opts=ans.length?ans:[{n:0,w:'Carry on'}];
 const cols=opts.length===4?2:Math.min(3,opts.length);bb.style.gridTemplateColumns='repeat('+cols+',1fr)';
 opts.forEach((o,i)=>{const b=document.createElement('button');b.textContent=o.w||('Answer '+o.n);if(opts.length%2===1&&opts.length>1&&i===opts.length-1&&cols===2)b.style.gridColumn='span 2';b.onclick=()=>{m.style.display='none';busy=false;$('mapsel').disabled=$('files').disabled=false;removeEventListener('keydown',kh,true);res(o.n);};bb.appendChild(b);});
 const kh=e=>{const n=+e.key;const o=opts.find(o=>o.n===n)||(n>=1&&n<=opts.length?opts[n-1]:null);if(o){e.preventDefault();e.stopPropagation();bb.children[opts.indexOf(o)].click();}else if(!ans.length&&(e.code==='Space'||e.code==='Enter'||e.code==='Escape')){e.preventDefault();e.stopPropagation();bb.children[0].click();}};
 addEventListener('keydown',kh,true);m.style.display='block';});}
const cell=v=>[v&255,v>>8];   /* squares in scripts: y * 256 + x */
/* ---------- script conditions, as the game tests them (MAIN.EXE 0x1e4e46; 41 kinds) ----------
   A trigger's conditions must all hold. What the party clicks marks the triggers of that square (0x1ea2f1): a wall on the
   square's north edge (8) or west edge (0x10), a step (4), a door (2), an object (0x20), an item (1), a creature (0x80 in
   the other flags byte), a block (0x40, with its number); the square clicked and the item held go with it. Conditions 4-17
   and 37/40 ask about those marks; the marks are cleared once the trigger has been tested. Numbers in scripts: under 251 a
   flag (negative: also a flag); 251 the party's x, 252 y, 253 eye height, 254 facing (0-255), 255 the last block used,
   256 the held item, 257 the active character, 300 + n a roll of 1 to n (0x1e70dc). */
function sv(v){let n=v>=32768?65536-v:v;if(n<251)return vars[n]||0;switch(n){case 251:return Math.floor(P.x);case 252:return Math.floor(P.y);case 253:return Math.round(P.z+EYE);case 254:return facing256();
 case 255:return lastBlock|0;case 256:return held?held.num:-1;case 257:return hudState.active|0;case 258:return 0;}if(n>=300)return roll(1,n-300);return -1;}
const facing256=()=>(((Math.round((P.yaw+Math.PI/2)/(Math.PI*2)*256))%256)+256)%256;
const who=w=>w===0x80?party.map((m,i)=>i).filter(i=>party[i].hp>0):w===0x81?[hudState.active|0]:[w];   /* 0x80 anyone standing, 0x81 the active character */
const SCRIPT_SKILL=[0,1,2,3,3,4,5,6,7,8,9,10,11,12,13,15,16,17,14];   /* the scripts' skill numbers to ours (0x25505e) */
function facingIn(lo,hi,mode){const L=lo+16,H=hi-16,f=facing256();if(mode){if(L>H)return f<=L&&f>=H;return f<=L||f>=H;}if(L<H)return f<=L||f>=H;return f>=H&&f<=L;}
function condOk(c,t,st){const a=c.a,sx=Math.floor(P.x),sy=Math.floor(P.y),[cx,cy]=cell(a[0]),at=(st.cx===cx&&st.cy===cy),it=st.item;
 switch(c.type){
  case 1:return cx===sx&&cy===sy;
  case 2:{const ok=party.some(m=>m.cid===a[0]);if(!ok)st.orElse=a[1];return ok;}   /* this companion is in the party (else go to mark a1) */
  case 3:return party.some(m=>m.cid===a[0]&&m.hp<=0);   /* this companion is in the party and fallen */
  case 4:return !!(st.f9&8);case 5:return !!(st.f9&0x10);case 6:return !!(st.f9&4);case 7:return !!(st.f9&2);case 8:return !!(st.f9&0x20);case 9:return !!(st.f9&1);
  case 10:return !!(st.f8&0x80)&&st.foe===t.foe;
  case 11:return at&&it===a[1]&&!!(st.f9&8);case 12:return at&&it===a[1]&&!!(st.f9&0x10);case 13:return at&&it===a[1]&&!!(st.f9&4);case 14:return at&&it===a[1]&&!!(st.f9&2);
  case 15:return at&&it===a[1]&&!!(st.f9&0x20);case 16:return st.cx===cx&&!!(st.f9&1);case 17:return at&&it===a[1]&&!!(st.f8&0x80);
  case 19:{let ok=false;for(const i of who(a[0])){const m=party[i];if(!m||m.hp<=0)continue;const k=(RULES.characters.skills||[])[SCRIPT_SKILL[a[1]]];const id=k&&k.id;
    if(id&&TSCombat.contest(m.skills[id]|0,a[2],1).r>0){ok=true;learnSkill(m,id,a[2]);break;}}if(!ok)st.orElse=a[3];return ok;}   /* a skill test (0x215e38) */
  case 20:{let ok=false;if(a[1]<5)for(const i of who(a[0])){const m=party[i];if(m&&m.hp>0&&TSCombat.contest(m.st[a[1]]|0,a[2],1).r>0){ok=true;break;}}if(!ok)st.orElse=a[3];return ok;}   /* a statistic test */
  case 21:return a[1]>=1&&a[1]<12&&who(a[0]).some(i=>party[i]&&party[i].hp>0&&raceNo(party[i])===a[1]);   /* race */
  case 22:return a[1]>=1&&a[1]<3&&who(a[0]).some(i=>party[i]&&party[i].hp>0&&(party[i].gender==='f'?2:1)===a[1]);   /* 1 male, 2 female */
  case 23:return !!(st.f8&0x40);
  case 28:return sv(a[0])===a[1];case 29:return sv(a[0])<a[1];case 30:return sv(a[0])>a[1];
  case 33:return facingIn(a[0],a[0],1);case 34:return facingIn(a[0],a[1],a[2]&255);
  case 36:{const z=Math.round(P.z+EYE-50);return z>=a[0]&&z<=a[1];}   /* the party's height in the range */
  case 37:return !!(st.f9&0x40)&&lastBlock===a[0];   /* block a0 used */
  case 38:{const s=doors[a[0]];return (s?s.s|0:-1)===a[1];}   /* door state: 0 shut, 1 open, 2 shutting, 3 opening */
  case 39:{const ok=carries(a[0],a[1]);if(!ok)st.orElse=a[2];return ok;}   /* carries an item of this number */
  case 40:return st.cx===a[0]&&!!(st.f9&0x40)&&lastBlock===a[1];   /* item a0 used on block a1 */
  case 41:{const k=sv(a[0]);return !foes.some(f=>f.hp>0&&f.state!=='dead'&&f.state!=='dying'&&(f.kind===k));}   /* no creature of this kind left */
  default:return false;}}
function raceNo(m){const R=(RULES.characters.races||[]);const i=R.findIndex(r=>r.id===m.race);return i+1;}
function carries(w,num){if(held&&held.num===num)return true;const it=(RULES.items||[]).find(i=>i.num===num);if(!it)return false;
 return who(w).some(i=>{const m=party[i];return m&&((m.pack||[]).includes(it.id)||Object.values(m.equip||{}).includes(it.id));});}
/* how a script flows (worked out from the maps): 33 n shows map text n and 78 n has a character speak line n (the slug texts);
   a text with answer marks waits as a question until 94 or the next "13 n" mark, then play goes on from the mark for the chosen answer.
   14 n jumps to mark n; 80 n names a shared script that 81 n runs. */
function slug(n){const b=dat.get('slug'+n);return b?RabText.decode(b,'cp437').replace(/\0+$/,'').trim():'';}
function labelOf(n){for(const t of trig){const i=t.events.findIndex(e=>e.type===80&&e.a[0]===n);if(i>=0)return {t,i};}return null;}
async function runEvents(t,from,depth,bud){bud=bud||{n:0};const ev=t.events,g=gen;let pc=from,pending=null,answer=null;
 const jump=n=>{const k=ev.findIndex(e=>e.type===13&&e.a[0]===n);if(k>=0){bud.j=bud.j||{};const key=t.name+'#'+n;if((bud.j[key]=(bud.j[key]||0)+1)>40){if(!bud.stop)log('  script stopped: it keeps jumping back to mark '+n);bud.stop=true;return -1;}}return k;};
 const ask=async()=>{answer=await say(pending);pending=null;log('  answer '+answer);const k=jump(answer);return k;};
 while(pc<ev.length){if(gen!==g)return;if(++bud.n>800||bud.stop){if(!bud.stop)log('  script stopped: it ran too long');bud.stop=true;return;}if(bud.n%40===0){await new Promise(r=>setTimeout(r,0));if(gen!==g)return;}const e=ev[pc],a=e.a;pc++;
  switch(e.type){
   case 33:{const txt=texts.get(a[0]);if(!txt){log('  text #'+a[0]+' missing');break;}if(/~\(/.test(txt)){pending=txt;log('  question #'+a[0]);}else{await say(txt);log('  says #'+a[0]);}break;}
   case 34:{const ax=a[3]>2?2:a[3],v=a[1]<32768?a[1]:a[1]-65536;let n=0;   /* 34 id value speed axis: axis 0 slides along x, 1 along y, 2 moves up or down */
    const first=cubes.find(k=>k.id===a[0]),d=first?(ax===0?v/64-first.x0:ax===1?v/64-first.y0:v-first.z):0;
    for(const k of cubes)if(k.id===a[0]){if(ax===0)k.xTo=k.x0+d;else if(ax===1)k.yTo=k.y0+d;else k.zTo=k.z+d;k.speed=Math.min(600,Math.max(40,(a[2]||1)*10));n++;}
    log('  block '+a[0]+' moves '+['along x','along y','up/down'][ax>2?2:ax]+' to '+v+(n?'':' (no such block)'));break;}
   case 19:case 20:{const st=doors[a[0]]||(doors[a[0]]={s:0}),d=doorObjs.find(o=>o.key===a[0]);st.s=e.type===19?3:2;st.at=CLK.all;if(d)playSound(1000+(e.type===19?d.sOpen:d.sShut));log('  door '+cell(a[0])+(e.type===19?' opens':' shuts'));break;}   /* (game 0x1e1bdb, 0x1e1c91) 19 opens a door, locked or not; 20 shuts it */
   case 21:case 22:{const d=doors[a[0]]||(doors[a[0]]={s:0});d.locked=e.type===21;log('  door '+cell(a[0])+(d.locked?' locked':' unlocked'));break;}
   case 10:{const [x,y,z]=a;if(x<64&&y<64){M.L.fZ[y*64+x]=z;worldDirty=true;log('  floor '+x+','+y+' to '+z);}break;}
   case 72:{const dir=a[0]&7,str=a[2]<32768?a[2]:a[2]-65536,x=varArg(a[3]),y=varArg(a[4]),[dx,dy]=DIRS[dir];   /* 72 dir repeat strength x y: a current or a shove */
    if(a[1]>0)currents.set(x+','+y,{dx,dy,n:str,every:Math.max(1,a[1]-1),last:tickNo});else if(!busy)tryMove(dx*str/64,dy*str/64);
    log('  '+(a[1]>0?'current':'shove')+' '+['north','north-east','east','south-east','south','south-west','west','north-west'][dir]+' '+str+(a[1]>0?' on '+x+','+y:''));break;}
   case 67:{wade=Math.max(0,50-(a[1]&255));log('  in water: eye '+(a[1]&255)+' above the surface');break;}   /* 67 ? eye: how high the party's eyes stay (50 is normal, smaller is deeper); the first number is not known yet */
   case 66:wade=0;log('  out of the water');break;
   case 70:{const x=a[0]&255,y=a[0]>>8,n=a[1]&255,p=n===1?'u':n===2?'t':null;   /* 70 square layer: remove a slab face (1 underside, 2 top): weak floors and pit traps */
    if(p&&x<64&&y<64){const i=id(x,y);M.L[p+'Pic'][i]=0;M.L[p+'Z'][i]=0;worldDirty=true;log('  '+(n===1?'slab underside':'slab top')+' at '+x+','+y+' gone');}else log('  (not done yet) layer '+n+' at '+x+','+y);break;}
   case 11:{const x=varArg(a[0]),y=varArg(a[1]),p=(a[2]&255)===1?'n':'w';   /* 11 x y edge front back bottom: put a wall there (its height is the picture's) */
    if(x<64&&y<64){const i=id(x,y),t=wallTex(a[3]||a[4]);M.L[p+'A'][i]=a[3];M.L[p+'B'][i]=a[4];M.L[p+'Z'][i]=a[5];M.L[p+'H'][i]=t?t.userData.h:96;M.L[p+'Off'][i]=0;worldDirty=true;
     log('  wall '+x+','+y+' '+(p==='n'?'north':'west')+' becomes picture '+a[3]+(a[4]!==a[3]?'/'+a[4]:''));}break;}
   case 2:{const d=doorObjs.find(o=>o.key===a[0]);if(d)workDoor(d,true);else log('  no door at '+cell(a[0]));break;}   /* 2 square: work the door, even if it is locked (game 0x1e1a0a) */
   case 3:{const d=doors[a[0]]||(doors[a[0]]={s:0});d.locked=!d.locked;log('  door '+cell(a[0])+(d.locked?' locked':' unlocked'));break;}   /* 3 square: lock or unlock it */
   case 9:{const d=a[2]<32768?a[2]:a[2]-65536;if(slideWall(a[0],a[1],d,a[3],a[4]))log('  wall '+a[0]+','+a[1]+' '+(a[3]===1?'north':'west')+' slides '+(d>0?'up ':'down ')+Math.abs(d)+(a[4]?'':' at once'));break;}   /* 9 x y distance edge speed */
   case 12:{const x=a[0]&255,y=a[0]>>8,p=(a[1]&255)===1?'n':'w';if(x<64&&y<64){M.L[p+'H'][id(x,y)]=0;worldDirty=true;log('  wall '+x+','+y+' '+(p==='n'?'north':'west')+' removed');}break;}   /* 12 square edge */
   case 82:{const n=varArg(a[0]),pic=a[1];let k=0;   /* 82 block picture: the block's sides showing this picture switch to the next one, and back */
    for(const c of cubes)if(c.id===n){let ch=false;c.sides=c.sides.map(v=>v===pic?(ch=true,pic+1):v===pic+1?(ch=true,pic):v);if(ch){redrawCube(c);k++;}}
    log('  block '+n+' picture '+pic+(k?' switched':' (no change)'));break;}
   case 28:{const g=setGroup(a);log('  light group '+g+': '+['steady','blink','pulse','random blink','flicker','steady'][lgs[g].type]+' '+lgs[g].lo+' to '+lgs[g].hi);break;}
   case 1:await menuWait(Math.min(10000,a[0]*100));break;   /* (game 0x1e5f1a) wait n x 5 ticks of 50 a second */
   case 78:{const txt=slug(a[0]);if(HUD&&!LAB){if(txt)journal.push(txt);const heard=await heardVoice(a[0],txt);if(!heard&&txt)await say(txt);log('  speaks line '+a[0]+(txt?': '+txt:''));break;}sayVoice(a[0]);if(txt){await say(txt);log('  speaks line '+a[0]);}break;}
   case 94:case 13:{if(pending){const k=await ask();if(k<0||gen!==g)return;pc=k+1;}break;}
   case 14:{if(a[0]>=32768){const v=vars[65536-a[0]]||0,k=jump(v);if(k>=0)pc=k+1;break;}const k=jump(a[0]);if(k<0)return;pc=k+1;break;}   /* 14 -v: go to the mark numbered by flag v, or carry on */
   case 80:break;
   case 59:{await openStore(a[0]&255,a[1],a[2]);log('  shop '+(a[0]&255));break;}   /* 59 shop, voice in, voice out (stores.yaml) */
   case 55:{/* 55 n: play film n (2.SMK is the ending) */if(HUD&&!LAB){busy=true;await playFilm(a[0]);busy=false;}log('  film '+a[0]);break;}
   case 26:{/* 26: the game is won: after the ending film, back to the main menu */log('  the end');if(HUD&&!LAB)backToMenu();return;}
   case 84:{/* 84 n: companion n leaves the party */const c=(RULES.companions||[]).find(x=>x.number===a[0]);const k=c?party.findIndex(p=>p.name===c.name):-1;if(k>=0){party.splice(k,1);hudState.active=Math.min(hudState.active|0,party.length-1);toast(c.name+' leaves the party.');}log('  companion '+a[0]+' leaves');break;}
   case 4:{/* 4: healing water: 128 = health and mana; 129 with 65535 in the second place = mana, in the third = health */const all=a[0]===128,mp=all||a[1]===65535,hp=all||a[2]===65535;
    for(const m of party)if(m.hp>0){if(hp)m.hp=m.max;if(mp)m.mp=m.mmax;}toast(hp&&mp?'The party is restored.':hp?'The party is healed.':'The party feels its mana return.');log('  healing water');break;}
   case 90:{/* 90 129,skill,points: a book teaches a skill (the program's skill order) to whoever reads it */const sk=(RULES.characters.skills||[])[a[1]];const m=party[hudState.active|0]||party[0];
    if(sk&&m){m.skills[sk.id]=(m.skills[sk.id]|0)+a[2];m.weapon=CB.skill(m,CB.weaponSkill(m));toast(m.name.split(' ')[0]+' learns '+sk.name+' (+'+a[2]+').');}log('  book: '+(sk?sk.name:a[1])+' +'+a[2]);break;}
   case 92:{/* 92 x,y: the person standing on that square leaves (Theros after joining or being refused) */const k=mapNo+':'+a[0]+','+a[1];gone.add(k);
    if(world)for(const o of [...world.children])if(o.userData&&o.userData.thing&&o.userData.thing.person&&Math.floor(o.userData.thing.x)===a[0]&&Math.floor(o.userData.thing.y)===a[1]){world.remove(o);log('  '+o.userData.thing.person+' leaves');}break;}
   case 81:{const L=labelOf(a[0]);if(L&&depth<6){log('  runs shared script "'+L.t.name+'"');await runEvents(L.t,L.i+1,depth+1,bud);}else log('  shared script '+a[0]+' not found');break;}
   case 50:{const v=(a[2]===1?sv(a[1]):a[1])<<16>>16;if(a[0]>0&&a[0]<251){vars[a[0]]=v;log('  set '+a[0]+' = '+v);}break;}   /* 50 flag value [1 = take the value of flag "value"] */
   case 73:case 74:{const n=a[0];if(n>0&&n<251){vars[n]=((vars[n]||0)+(e.type===73?1:-1))<<16>>16;log('  flag '+n+(e.type===73?' + 1':' - 1')+' = '+vars[n]);}break;}
   case 25:{const x=a[0]+.5,y=a[1]+.5,map=a[3],ang=a[4];log('  move to '+a[0]+','+a[1]+(map?' on map '+map:''));
    if(map&&map!==mapNo){await loadMap(map,x,y,angOf(ang),false,a[2]);return;}if(ang<65535)P.yaw=angOf(ang);P.x=x;P.y=y;P.z=a[2];P.z=floorAt(x,y)??a[2];P.sq=Math.floor(x)+','+Math.floor(y);break;}
   case 53:{if(party[0])party[0].gold=(party[0].gold|0)+a[0];toast('You find '+a[0]+' gold.');log('  gold +'+a[0]);break;}   /* (game 0x1e6417) the party's purse grows */
   case 52:{/* 52 n: item n goes into the active character's pouches */const it=(RULES&&RULES.items||[]).find(i=>i.num===a[0]);const m=party[hudState.active|0]&&party[hudState.active|0].hp>0?party[hudState.active|0]:party.find(q=>q.hp>0);
    if(it&&m){m.pack=m.pack||[];const k=m.pack.indexOf(null);if(k>=0)m.pack[k]=it.id;else m.pack.push(it.id);toast(m.name.split(' ')[0]+' receives '+it.name+'.');}else toast('You receive an item.');log('  item #'+a[0]+(it?' '+it.name:''));break;}
   /* (game, MAIN.EXE 0x20d87c) 6 who ? dice bonus ? x y: a blast around a square (x, y may be script numbers: 251/252 the
      party's own); each character hit takes (dice - squares away) d6 + bonus */
   case 6:{const x=sv(a[5]),y=sv(a[6]),dist=Math.max(Math.abs(Math.floor(P.x)-x),Math.abs(Math.floor(P.y)-y)),n=(a[2]|0)-dist;
    if(n>0){const hit=who(a[0]);for(const i of hit){const m=party[i];if(!m||m.hp<=0)continue;let d=a[3]|0;for(let k=0;k<n;k++)d+=roll(1,6);m.hp=Math.max(0,m.hp-d);if(d){m.splat=d;m.splatUntil=performance.now()+900;}}
     drawParty();log('  blast at '+x+','+y+': '+n+'d6');if(party.every(m=>m.hp<=0))partyFalls();}break;}
   /* 7 kind amount: every creature of that kind gains (or loses) health; at 0 it dies (0x1f5110) */
   case 7:{const k=sv(a[0]),v=(a[1]>=32768?-sv(a[1]):a[1]);for(const f of foes)if(f.kind===k&&f.hp>0){f.hp=Math.min(f.max,f.hp+v);if(f.hp<=0){f.hp=0;f.state='dying';f.t=0;}}log('  creatures of kind '+k+' health '+(v>=0?'+':'')+v);break;}
   /* (game 0x1f525a) 8 flag kind: with 0 first, the first standing creature of that kind (any kind for 0) wakes and hunts the party; otherwise nothing */
   case 8:{if(a[0]===0){const f=foes.find(f=>f.hp>0&&f.state!=='dead'&&f.state!=='dying'&&(!a[1]||f.kind===a[1]));if(f){f.state='chase';log('  '+f.name+' wakes');}}break;}
   /* 16 kind: every creature of that kind is taken out of the map (0x1f4d65) */
   case 16:{const k=sv(a[0]);for(const f of foes)if(f.kind===k){f.state='dead';f.hp=0;if(f.sp)f.sp.visible=false;}log('  creatures of kind '+k+' removed');break;}
   /* 17 kind state: creatures of that kind change state; 4 hunts the party (0x1df3c6) */
   case 17:{const k=a[0]&255;for(const f of foes)if(f.kind===k&&f.hp>0){if(a[1]===4)f.state='chase';else if(a[1]===0)f.state='idle';}log('  creatures of kind '+k+' state '+a[1]);break;}
   /* 38 square side: a wall panel on the square's west (0) or north (1) edge is taken away (0x1d6bdf) */
   case 38:{const [x,y]=cell(a[0]),p=(a[1]&255)===1?'n':'w';if(x<64&&y<64){const i=id(x,y);M.L[p+'A'][i]=0;M.L[p+'B'][i]=0;M.L[p+'H'][i]=0;worldDirty=true;log('  wall '+x+','+y+' '+(p==='n'?'north':'west')+' opens');}break;}
   /* 57 ? spell who power: a spell is cast on the party with no one casting it (0x1fe8eb; the scripts number spells through a table) */
   case 57:{const S=[0,1,2,3,4,5,6,7,8,8,8,9,9,10,11,11,11,12,13,14,15,16,17,18,19,20,21,22,23,24,22,25],sp=(RULES.spells||[])[S[a[1]]];
    if(sp)for(const i of who(a[2])){const m=party[i];if(m&&m.hp>0)await castSpell(m,{id:sp.id,cost:0,power:Math.max(1,a[3]|0),on:m,value:10});}break;}
   /* 71 x y z kind+dir dice/bonus damage-kind: a missile flies from a point (an urn, a trap) and strikes whoever it reaches (0x1fe6d9) */
   case 71:launchMissile((a[0]+16)/64,(a[1]+16)/64,a[2],a[3]&255,a[3]>>8,a[4]&255,a[4]>>8,a[5]&255);break;
   /* 76 item: one of that item is taken from the party (0x1ed797: the held one first, then the pouches) */
   case 76:{const num=sv(a[0]),it=(RULES.items||[]).find(i=>i.num===num);if(held&&held.num===num){held=null;log('  the held '+(it?it.name:num)+' is used up');break;}
    if(it)for(const m of party){const k=(m.pack||[]).indexOf(it.id);if(k>=0){m.pack.splice(k,1);log('  '+m.name+"'s "+it.name+' is used up');break;}}break;}
   /* (game 0x1f6830) 89 ? picture: objects showing lump n change to lump n + 1 (a skull lights up), and back */
   case 89:{const n=a[1],A=dat.lumps[n]&&dat.lumps[n].name.toLowerCase(),B=dat.lumps[n+1]&&dat.lumps[n+1].name.toLowerCase();if(A&&B){const S=objSwaps[mapNo]||(objSwaps[mapNo]={});
     if(S[A]){delete S[A];}else S[A]=B;worldDirty=true;log('  '+A+(S[A]?' becomes '+B:' is itself again'));}break;}
   /* (game 0x1f663d) 93 type x y z dx dy: a copy of an object of that type appears on square x, y (dx, dy 64ths into it) at height z */
   case 93:{const v=k=>varArg(a[k]),ty=v(0),src=T.readThings(M.chunks,glb).find(t=>t.tag==='OBJ'&&t.gi===ty&&t.pic)||(()=>{const o=OT.byId.get(ty);return o&&o.pic?{pic:o.pic,gi:ty}:null;})();
     if(src){(placedObjs[mapNo]=placedObjs[mapNo]||[]).push({pic:src.pic,gi:ty,x:v(1)+v(4)/64,y:v(2)+v(5)/64,z:v(3)});worldDirty=true;log('  '+src.pic+' appears at '+v(1)+','+v(2));}else log('  no object of type '+ty+' to copy');break;}
   case 62:{giveExp(a[0]);log('  experience +'+a[0]+' each');break;}
   case 83:{/* 83 n: companion number n (party.yaml) joins, if there is room (six at most) */const c=(RULES&&RULES.companions||[]).find(x=>x.number===a[0]);
    if(!c){log('  companion '+a[0]+' not known');break;}if(party.some(p=>p.name===c.name))break;if(party.length>=6){toast('Your party is full.');log('  party full: '+c.name+' stays');break;}
    const m=member(c);m.weapon=CB.skill(m,CB.weaponSkill(m));party.push(m);drawParty&&drawParty();toast(c.name+' joins the party.');log('  '+c.name+' joins the party');break;}
   case 15:{const type=varArg(a[0]),x=a[1]&255,y=a[1]>>8,nm=x<64&&y<64?spawnMonster(type,x,y,a[2]):null;log('  '+(nm?nm+' appears at '+x+','+y:'creature '+type+' could not appear'+(spawned>=50?' (50 already)':'')));break;}   /* 15 type square height ... */
   case 29:playSound(a[0]);log('  sound '+a[0]);break;   /* 29 n: play SOUND/n.MEL */
   case 86:stopSound(a[0]);log('  sound '+a[0]+' stops');break;   /* 86 n: stop a looping sound */
   case 68:break;   /* screen refresh: not needed */
   default:log('  (not done yet) event '+e.type+' ['+a.filter((v,i)=>v||i<2).slice(0,6).join(',')+']');}}
 if(pending&&gen===g&&depth<20){const k=await ask();if(k>=0&&gen===g)await runEvents(t,k+1,depth+1,bud);}}
/* ---------- triggers, as the game runs them (0x1e58bf, 0x1e5a0e) ----------
   A trigger runs if it is not waiting (once-only triggers stop for good when they have run; the others wait until the party
   comes back onto the square or clicks something there). If a test fails and named a mark to go to (2, 19, 20, 39), the
   script runs from that mark instead. */
function tstate(t){const k=mapNo+':'+trig.indexOf(t);return TS_[k]||(TS_[k]={f8:t.flags&8,f9:0});}
async function runScript(t){const st=tstate(t);if(st.f8&5)return false;st.orElse=null;let ok=true;for(const c of t.conds){if(!condOk(c,t,st)){ok=false;break;}}
 if(t.conds.length){st.f8&=0x3f;st.f9=0;}
 let from=0;if(!ok){if(st.orElse==null||!st.orElse)return false;const k=t.events.findIndex(e=>e.type===13&&e.a[0]===st.orElse);if(k<0)return false;from=k+1;}
 log('▶ '+t.name+' ('+t.x+','+t.y+')'+(from?' from mark '+st.orElse:''));st.f8|=1;try{await runEvents(t,from,0);}finally{st.f8&=~1;if(!(st.f8&0x40))st.f8|=(t.flags&8)?0x10:4;}return true;}
/* the party steps onto a square, or something there was clicked (click: {bit, hi (the other flags byte), x, y, item}) */
async function runAt(x,y,click){if(busy||(fight&&fight.classic))return;const here=trig.filter(t=>!t.own&&t.x===x&&t.y===y&&!t.events.some(e=>e.type===80)),g=gen;
 const key=x+','+y;if(click||key!==lastSq){for(const t of here)tstate(t).f8&=~0x10;}if(!click)lastSq=key;
 if(click)for(const t of here){const st=tstate(t);st.f9|=click.bit||0;st.f8|=click.hi||0;st.cx=click.x;st.cy=click.y;st.item=click.item;}
 if(click&&click.own){const st=tstate(click.own);st.f9|=click.bit||0;st.f8|=click.hi||0;st.cx=click.x;st.cy=click.y;st.item=click.item;st.f8&=~0x10;}
 if(click&&click.noSquare){if(click.own&&!busy)await runScript(click.own);return;}   /* a door or a thing: its own trigger runs; its square's are only marked (0x1e9d8b) */
 for(const t of here){if(busy||gen!==g)break;const st=tstate(t);if(st.f8&0x15)continue;await runScript(t);}}
/* items lying on the ground: Use picks up the nearest one in front of you; it goes into the party's pack.
   Picked items stay picked while you play (no saved games yet). */
let itemSprites=[],objSprites=[];const picked=new Set(),pack=[],gone=new Set();   /* gone: people who have left their place (event 92), by map:x,y */
/* chests stay where they are (opening them comes later) and never take Use from doors, levers or scripts nearby;
   chest armour and chest keys are ordinary items */
const isChest=t=>/^trunk/i.test(t.pic||'')||/^((Cheap|Basic|Weapon|Medicine|Armor|Scroll|Potion|Shield|Treasure) Chest|Chest of Gold)$/i.test(t.name||'');
const itemKey=t=>mapNo+':'+t.x.toFixed(2)+','+t.y.toFixed(2)+':'+t.name;
function pickUp(){const dx=-Math.sin(P.yaw),dy=-Math.cos(P.yaw);let best=null,bd=1e9;
 for(const sp of itemSprites){const t=sp.userData.thing;if(isChest(t))continue;const ox=t.x-P.x,oy=t.y-P.y,d=Math.hypot(ox,oy);if(d>1.35||Math.abs(t.z-P.z)>96)continue;
  if(d>.35&&(ox*dx+oy*dy)/d<.35)continue;if(d<bd){bd=d;best=sp;}}
 if(!best)return false;const t=best.userData.thing;picked.add(itemKey(t));pack.push(t.name||'something');{/* into the pouches of the active character, or the first one standing */const it=CB&&(RULES.items||[]).find(i=>i.num===t.kind);const m=party[hudState.active|0]&&party[hudState.active|0].hp>0?party[hudState.active|0]:party.find(q=>q.hp>0);if(it&&m){m.pack=m.pack||[];const k=m.pack.indexOf(null);if(k>=0)m.pack[k]=it.id;else m.pack.push(it.id);}}world.remove(best);best.material.dispose();
 itemSprites=itemSprites.filter(x=>x!==best);toast('Picked up: '+(t.name||'something')+'.');log('  picked up '+(t.name||'?'));return t;}
/* Use (the game's click, MAIN.EXE 0x1e9d28): what is in front is used, and the triggers of its square are told what it was
   (see the conditions): an item on the ground is picked up (1), a block (0x40, its number), a door is worked (2), a wall on
   the edge ahead (north 8, west 0x10, of the square it belongs to), a step ahead (4), an object or person (0x20). */
function useHere(){const sx=Math.floor(P.x),sy=Math.floor(P.y),dx=-Math.sin(P.yaw),dy=-Math.cos(P.yaw),eye=P.z+EYE,hn=held?held.num:-1;
 const mark=(x,y,bit,o)=>{runAt(x,y,Object.assign({bit,x,y,item:hn},o||{}));};
 {const t=pickUp();if(t){mark(Math.floor(t.x),Math.floor(t.y),1,{noSquare:true,own:ownTrig.get('ITEM:'+t.x+','+t.y)});return;}}
 usedCube=null;let best=1e9,hit=null;for(const k of cubes){if(k.zNow>eye+40||k.zNow+k.h<P.z-4)continue;if(cubeAt(P.x,P.y,k)&&k.zNow+k.h<=P.z+STEP)continue;   /* not what you stand on */
  for(let d=.1;d<=1.4;d+=.05)if(cubeAt(P.x+dx*d,P.y+dy*d,k,.08)){if(d<best){best=d;usedCube=k.id;hit=[Math.floor(P.x+dx*d),Math.floor(P.y+dy*d)];}break;}}
 /* the wall on the edge ahead, and how far it is: the nearer of it and a block is what gets used */
 const ax=Math.abs(dx)>Math.abs(dy),ex=ax?(dx>0?sx+1:sx):sx,ey=ax?sy:(dy>0?sy+1:sy),wp=ax?'w':'n';let wallD=1e9;
 if(ex>=0&&ey>=0&&ex<W&&ey<W){const i=id(ex,ey),L=M.L,z=L[wp+'Z'][i];if((L[wp+'A'][i]||L[wp+'B'][i])&&z<eye+24)wallD=ax?Math.abs(ex-P.x)/Math.abs(dx):Math.abs(ey-P.y)/Math.abs(dy);}
 if(usedCube!==null&&best<wallD){lastBlock=usedCube;log('  you use block '+usedCube);mark(hit[0],hit[1],0x40,{x:hn,y:0});return;}   /* a block: the held item goes where the square would */
 {const fx=Math.floor(P.x+dx*.8),fy=Math.floor(P.y+dy*.8);let dr=null;   /* a door ahead */
  if(fx!==sx)dr=doorOn('w',Math.max(sx,fx),sy);if(!dr&&fy!==sy)dr=doorOn('n',sx,Math.max(sy,fy));
  if(!dr){const ox=P.x-sx,oy=P.y-sy;if(dy<-.5&&oy<.5)dr=doorOn('n',sx,sy);else if(dy>.5&&oy>.5)dr=doorOn('n',sx,sy+1);else if(dx<-.5&&ox<.5)dr=doorOn('w',sx,sy);else if(dx>.5&&ox>.5)dr=doorOn('w',sx+1,sy);}
  if(dr){mark(dr.x,dr.y,2,{noSquare:true,own:dr.trig});useDoor(dr);return;}}
 /* an object or person in front */
 {let ob=null,bd=1e9;for(const sp of objSprites){const t=sp.userData.thing;const ox=t.x-P.x,oy=t.y-P.y,d=Math.hypot(ox,oy);if(d>1.35||Math.abs(t.z-P.z)>96)continue;if(d>.35&&(ox*dx+oy*dy)/d<.5)continue;if(d<bd){bd=d;ob=t;}}
  if(ob){mark(Math.floor(ob.x),Math.floor(ob.y),0x20,{noSquare:true,own:ownTrig.get('OBJ:'+ob.x+','+ob.y)});return;}}
 /* the edge ahead: a wall on it, or a step into the next square */
 {const ax=Math.abs(dx)>Math.abs(dy),ex=ax?(dx>0?sx+1:sx):sx,ey=ax?sy:(dy>0?sy+1:sy),p=ax?'w':'n';
  if(wallD<2){mark(ex,ey,p==='n'?8:0x10);return;}
  const nx=ax?sx+(dx>0?1:-1):sx,ny=ax?sy:sy+(dy>0?1:-1);
  if(nx>=0&&ny>=0&&nx<W&&ny<W){const j=id(nx,ny),L=M.L;if(L.uPic[j]||L.tPic[j]||Math.abs((L.fZ[j]|0)-(L.fZ[id(sx,sy)]|0))>=8){mark(nx,ny,4);return;}}}
 log('  nothing here to use');}
/* ---------- sound: SOUND/<n>.MEL effects (script event 29 plays, 86 stops) and VOICE/<n>.RAW spoken lines (event 78) ----------
   .MEL: 24-byte header, then 8-bit unsigned sound. Header words: 0, rate (or -1: a random rate between the 3rd and 2nd words, so a
   repeated sound varies), the two rates, 1 (play once) or -1 (loop until stopped), a volume change. .RAW: 8-bit unsigned at 22050 a second (line lengths fit natural speech at that rate).
   Spoken lines queue up and play one after another, as in the game. */
/* the Options screen's settings (kept in this browser) */
/* the options as the program keeps them: volume, message delay and difficulty 0-100 (defaults as the program starts, 78, 50 and 50) */
const OPT=Object.assign({music:true,voice:true,sfx:true,help:true,anim:true,volume:78,difficulty:50,delay:50},(()=>{const v=SET.get('options',{});return v&&typeof v==='object'?v:{};})());
if(!OPT.v100){for(const [k,m] of [['volume',[25,50,100]],['delay',[25,50,100]],['difficulty',[25,50,75]]])if(Number.isInteger(OPT[k])&&OPT[k]<=2)OPT[k]=m[OPT[k]];OPT.v100=true;}   /* settings kept before 24 Dec used three steps */
const VOL=()=>Math.max(0,Math.min(1,(OPT.volume|0)/100));
function saveOpt(o){SET.set('options',o);MIX.setVolume(sndOn?VOL():0);if(MUS.el)MUS.el.volume=.9*VOL();if(!o.music&&MUS.el){MUS.el.pause();MUS.el=null;MUS.track=0;}else if(o.music&&M)musicNow();}
/* sound: the game's .MEL effects and .RAW voices through the engine's shared mixer (audio/mixer.js) */
const MIX=RabMixer.create({});let sndOn=(()=>{const v=SET.get('sound','on');return v!=='off'&&v!==false;})();
const sndCache=new Map(),loops=new Map(),voiceQ=[];let voicePlaying=null;
function audio(){MIX.unlock();return MIX;}
addEventListener('pointerdown',()=>audio(),{once:true});addEventListener('keydown',()=>audio(),{once:true});
function pcm(b,off){if(b.length<=off)return null;const n=b.length-off,d=new Float32Array(n);for(let i=0;i<n;i++)d[i]=(b[off+i]-128)/128;return d;}
async function melOf(id){if(!sndCache.has(id))sndCache.set(id,(async()=>{const b=sndSrc&&await sndSrc(id);if(!b||b.length<25)return null;
  const h=k=>(b[k]|b[k+1]<<8|b[k+2]<<16|b[k+3]<<24);return {b,rate:h(4),hi:h(8),lo:h(12),loop:h(16)===-1,vol:h(20)};})());return sndCache.get(id);}
async function playSound(id){if((!sndOn||!OPT.sfx)&&!loops.has(id))return;const m=await melOf(id);audio();if(!m)return;
 const name='mel'+id;if(!MIX.has(name)){const d=pcm(m.b,24);if(!d)return;MIX.add(name,d,22050);}
 const rate=Math.max(3000,Math.min(48000,m.rate>0?m.rate:m.lo+Math.random()*Math.max(0,m.hi-m.lo)));
 const s=MIX.play(name,{loop:m.loop,vol:Math.max(.1,Math.min(1.2,1+m.vol/64)),rate:rate/22050});if(!s)return;
 if(m.loop){stopSound(id);loops.set(id,s);}}
function stopSound(id){const s=loops.get(id);if(s){try{s.stop();}catch(e){}loops.delete(id);}}
function stopAllSound(){for(const id of [...loops.keys()])stopSound(id);for(const q of voiceQ.splice(0))q.res(false);if(voicePlaying){try{voicePlaying.stop();}catch(e){}voicePlaying=null;}}
/* voice lines play one after another; each call's promise says whether its line was heard (true) or could not play (false) */
function sayVoice(n){return new Promise(res=>{voiceQ.push({n,res});if(!voicePlaying)nextVoice();});}
async function nextVoice(){const q=voiceQ.shift();if(q===undefined){voicePlaying=null;return;}audio();
 const b=sndOn&&OPT.voice&&src&&await src('VOICE/'+q.n+'.RAW');const d=b&&pcm(b,0);if(!d){voicePlaying=null;q.res(false);if(voiceQ.length)nextVoice();return;}
 const s={stop(){MIX.stopSpeech();}};voicePlaying=s;MIX.sound(d,22050,'speech').then(()=>{q.res(true);if(voicePlaying===s){voicePlaying=null;nextVoice();}});}
/* classic screen: a spoken line has no text on screen, as in the original; a click or Space cuts it short */
/* a spoken line (game 0x21ff16): the voice plays; with Help Text on, its words are shown in the view at the top while it plays
   (with Voice off they come up as ordinary story text, waiting for a click) */
function heardVoice(n,txt){return new Promise(res=>{let over=false;const end=v=>{if(over)return;over=true;removeEventListener('keydown',kh,true);hudState.onText=null;if(shown)hudState.text=null;busy=false;res(v);};
 const shown=!!(txt&&OPT.help&&OPT.voice);if(shown){hudState.text=textLines(txt).lines;hudState.textY=20;}
 const kh=e=>{if(e.code==='Space'||e.code==='Enter'||e.code==='Escape'){e.preventDefault();e.stopPropagation();if(voicePlaying)try{voicePlaying.stop();}catch(x){}}};
 busy=true;for(const k in keys)keys[k]=false;addEventListener('keydown',kh,true);hudState.onText=()=>{if(voicePlaying)try{voicePlaying.stop();}catch(x){}};
 sayVoice(n).then(end);});}
function setSound(on){sndOn=on;SET.set('sound',on?'on':'off');MIX.soundOn=on;MIX.setVolume(on?VOL():0);$('sndbtn').textContent='Sound: '+(on?'on':'off');if(!on&&MUS.el){MUS.el.pause();MUS.el=null;MUS.track=0;}else if(on&&typeof musicNow==='function'&&M)musicNow();if(!on){for(const q of voiceQ.splice(0))q.res(false);}}
/* ---------- effects that run every game tick: currents and sliding walls ---------- */
let tickNo=0,currents=new Map(),slides=[],wade=0,slideRedraw=0,slideAt=0;
const DIRS=[[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]];   /* event 72 directions: 0 north, then round clockwise */
const varArg=v=>v>=32768?sv(v):v;   /* a negative number in a script means "the value of script number n" (a flag, the party's square, a roll: sv) */   /* a negative number in a script means "the value of flag n" */
function gameTick(){if(!M)return;stepMissiles();
 /* a current (event 72 with a repeat, MAIN.EXE 0x1fa054/0x1fa169): every "repeat - 1" ticks it pushes the party, then ends if
    the party is no longer on its square x,y. The push comes first, so a current set from a neighbouring square still pushes once. */
 tickNo++;
 for(const [k,c] of currents){if(tickNo-c.last<c.every)continue;c.last=tickNo;if(!busy)tryMove(c.dx*c.n/64,c.dy*c.n/64);
  if(k!==Math.floor(P.x)+','+Math.floor(P.y))currents.delete(k);}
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
/* (game) the program's two clocks, 50 ticks a second (a Miles timer, MAIN.EXE 0x205258): one runs all the time the party
   is exploring or fighting, the other only while exploring, so it stops in a fight. Spell conditions run on them (below). */
const CLK={all:0,ex:0},TICKS=50;
/* (game) a condition (MAIN.EXE 0x1feab5, read 24 Dec and checked in the DOSBox debugger): it is set to end when the exploring
   clock passes  now + (exploring clock + all-time clock + the spell's lasts[0] x lasts[1] x power level). The program adds
   its clocks twice over, so the longer the game has been played, the longer a condition lasts. Because the exploring
   clock stops in a fight, nothing wears off during one; out of a fight they are checked every 250 passes of the main loop.
   A new condition of the same kind on the same person replaces the old one. Sleep also ends when the sleeper is struck. */
function condUntil(delta){return CLK.ex+(CLK.ex+(delta|0)+CLK.all);}
function condOn(t,k){const u=t&&t.cond&&t.cond[k];return u!=null&&u>=CLK.ex;}
function setCond(t,k,delta,amount){t.cond=t.cond||{};t.cond[k]=condUntil(delta);if(amount!=null){t.condAmt=t.condAmt||{};t.condAmt[k]=amount;}if(party.includes(t))condFx(t);}
/* what a character's conditions do to their values in a fight (combat.js reads m.fx) */
function condFx(m){const A=k=>condOn(m,k)?((m.condAmt&&m.condAmt[k])|0):0,arm=Array(9).fill(0);const a=A('armored'),b=A('barrier');
 for(let j=0;j<9;j++)arm[j]=(j<3?a:0)+b;m.fx={strength:A('strength'),haste:A('haste'),slow:A('slow'),diseased:(m.status||[]).includes('diseased'),armour:arm};}
function condExpire(){for(const m of party){if(!m.cond)continue;for(const k of Object.keys(m.cond))if(!(m.cond[k]>=CLK.ex)){delete m.cond[k];if(m.condAmt)delete m.condAmt[k];}condFx(m);}
 for(const f of foes)if(f&&f.cond)for(const k of Object.keys(f.cond))if(!(f.cond[k]>=CLK.ex))delete f.cond[k];}
function regen(dt){if(fight||!party.length)return;const G=(RULES&&RULES.levels&&RULES.levels.regen)||{},pps=G.passes_per_second||33;REGEN.acc+=dt*pps;
 while(REGEN.acc>=1){REGEN.acc-=1;REGEN.n++;
  if(REGEN.n%250===0)condExpire();
  if(REGEN.n%(G.mana_every||250)===0)for(const m of party)if(m.hp>0&&m.mp<m.mmax)m.mp=Math.min(m.mmax,m.mp+1+Math.floor(Math.random()*Math.max(1,CB.scale(Math.trunc(m.st[2]/3),true))));
  if(REGEN.n%(G.health_every||500)===0)for(const m of party)if(m.hp>0&&m.hp<m.max)m.hp=Math.min(m.max,m.hp+((m.race==='troll')?2:1));}}
function frame(t){const dt=Math.min(.05,(t-frame.last)/1000||0);frame.last=t;if(menuHold){if(M){drawView();hudDraw();}else V.render();return;}if(!M){V.render();return;}if(!$('front').hidden&&!LAB)return;   /* the start-up screens are showing: the world waits */regen(dt);
 if(fight)CLK.all+=dt*TICKS;else if(!hudState.screen){CLK.all+=dt*TICKS;CLK.ex+=dt*TICKS;}noteSeen();
 if(!busy&&!fight){const sp=(keys.ShiftLeft?4:2.4)*dt;let f=0,s=0;if(keys.KeyW||keys.ArrowUp)f++;if(keys.KeyS||keys.ArrowDown)f--;if(keys.KeyA)s--;if(keys.KeyD)s++;
  if(keys.ArrowLeft||keys.KeyQ)P.yaw+=2.2*dt;if(keys.ArrowRight)P.yaw-=2.2*dt;
  if(f||s){const sn=Math.sin(P.yaw),cs=Math.cos(P.yaw);tryMove((-sn*f+cs*s)*sp,(-cs*f-sn*s)*sp);}
  const sq=Math.floor(P.x)+','+Math.floor(P.y);if(sq!==P.sq){P.sq=sq;runAt(Math.floor(P.x),Math.floor(P.y),null);}}
 lacc+=dt*TPS;while(lacc>=1){lacc--;lightTick();gameTick();}
 if(slideRedraw&&t-slideAt>90){worldDirty=true;slideRedraw=0;slideAt=t;}   /* sliding walls redraw about 10 times a second; the last step always shows */
 stepDoors();stepFoes(dt);
 if(worldDirty){worldDirty=false;build();}
 for(const k of cubes){if(k.zNow===k.zTo&&k.x===k.xTo&&k.y===k.yTo)continue;
  const on=cubeAt(P.x,P.y,k)&&Math.abs(P.z-(k.zNow+k.h))<6,st=(k.speed||90)*dt,step=(v,to,s)=>Math.abs(to-v)<=s?to:v+Math.sign(to-v)*s;
  const z0=k.zNow,x0=k.x,y0=k.y;k.zNow=step(k.zNow,k.zTo,st);k.x=step(k.x,k.xTo,st/64);k.y=step(k.y,k.yTo,st/64);
  k.mesh.position.set(k.x-k.x0,Y(k.zNow),k.y-k.y0);
  if(on){P.z+=k.zNow-z0;const nx=P.x+k.x-x0,ny=P.y+k.y-y0;if(nx!==P.x||ny!==P.y){P.x=nx;P.y=ny;}}}   /* a lift or slide carries whoever stands on it */
 {const fl=floorAt(P.x,P.y);if(fl!==null){if(fl<P.z-80&&P.fallFrom===undefined)P.fallFrom=P.z;P.z+=(fl-P.z)*Math.min(1,dt*12);
  if(P.fallFrom!==undefined&&Math.abs(fl-P.z)<4){const drop=P.fallFrom-P.z;P.fallFrom=undefined;if(drop>120)hurtParty(Math.round(drop/40),'The party falls '+(drop>300?'a long way':'and lands hard')+'!');}}}
 camera.position.set(P.x,Y(P.z+EYE-wade-(crouch?20:0)),P.y);camera.rotation.set(P.pitch,P.yaw,0,'YXZ');drawView();hudDraw();}
V.start((dt,t)=>frame(t),{selfDraw:true});   /* the shared redraw loop; frame() draws the view itself (into the classic window) */
drawParty();
$('sndbtn').onclick=()=>{audio();setSound(!sndOn);$('sndbtn').blur();};setSound(sndOn);
window.tlab={get foes(){return foes;},get party(){return party;},get fight(){return fight;},act,get expTotal(){return expTotal;},get monTypes(){return monTypes;},get spawned(){return spawned;},get monGroup(){return monGroup;},playSound,stopSound,get loops(){return loops;},get voiceQ(){return voiceQ;},get voicePlaying(){return voicePlaying;},get sndOn(){return sndOn;},window_actx:()=>actx,get doorObjs(){return doorObjs;},rebuild:()=>build(),get doors(){return doors;},get currents(){return currents;},get slides(){return slides;},get wade(){return wade;},setLight,get LG(){return LG;},get lgs(){return lgs;},P,get M(){return M;},get trig(){return trig;},get texts(){return texts;},get vars(){return vars;},loadMap,take,runAt,useHere,floorAt,get busy(){return busy;},get cubes(){return cubes;},runEv:t=>runEvents(t,0,0)};

addEventListener('error',e=>{try{toast('Something went wrong: '+(e.message||e));}catch(x){}});
