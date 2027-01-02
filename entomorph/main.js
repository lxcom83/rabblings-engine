/* Rabblings engine: Entomorph: Plague of the Darkfall, the page: loading, showing, hearing, pressing and saving. The game itself is in sim.js and
   what goes with it. Our own code. The game's files are read on the player's own device, and nothing from them is kept or sent. */
(function(){
'use strict';
const $=id=>document.getElementById(id),STEP=14/1000,FILMS=['OPENING','CYBLOGO','SSILOGO','NYMPH','ZOOM','ZOOMOUCH','TRANS1','TRANS2','TRANS3','TRANS4'];
let S=null,V=null,FIELD=null,world=null,glass=null,DISC=null,STORE=null,SND=null,RULES=null,MODS=[],REPORT=[],paused=false,left=0,LOADER=null,seen=-1,shown='',LOOKS=null,OLD=[];
const KEPT=RabOptions.store('entomorph'),SET=Object.assign({sound:1,music:1,soundVol:127,musicVol:90,control:1},KEPT.get('set',{}));
const MIX=window.RabMixer?RabMixer.create({}):null;if(MIX)MIX.setVolume(KEPT.get('loud',.8));
const wrong=(e,where)=>{console.error(e);return (where?where+' ':'')+(e&&e.message||e);},say=t=>{$('note').textContent=t||'';clearTimeout(say.t);if(t)say.t=setTimeout(()=>say(''),9000);};
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;},button=(t,f)=>{const b=el('button',t);b.type='button';b.onclick=f;return b;};

/* ---- how it plays: Classic changes nothing ---- */
const styleNow=()=>HOW.get('textures')?KEPT.get('style','scale4x'):'orig',HOW=RabOptions.game('entomorph',[{k:'view',name:'Screen',c:'Original',r:'Full screen',why:'The world fills a wide screen, with the tubes at its edges and the buttons below.'},{k:'frame',name:'Frame',c:'Original',r:'Painted',why:'The stone and moss round a full screen: the game\'s own pieces, or our painted ones.'},{k:'map',name:'Minimap',c:'Off',r:'On',why:'A small map of what you have seen, at the top right of the full screen. Click it to see more of the land.'},{k:'textures',name:'Pictures',c:'Original',r:'Sharper',why:'Smooth the stair-steps while keeping hard edges. The style is under Sound and screen.'},
  {k:'reach',name:'Levers',c:'Original',r:'Easier',why:'The original only lets you take hold of a lever or a door when you stand almost level with it. Easier lets you stand a little further up or down.'},
  {k:'keys',name:'Lists',c:'Mouse only',r:'Keys as well',why:'Esc, Enter, Y and N answer lists and questions, where the original only knew the mouse.'}],()=>setTimeout(()=>{looks();if(S&&FIELD&&paused)draw();}));/* at once, behind the open menu too */
function looks(){if(FIELD)FIELD.style(styleNow());if(RULES){RULES.play.menuKeys=MENUKEYS||HOW.get('keys');RULES.play.hero.ease=Math.max(EASE,HOW.get('reach')?24:0);}}let MENUKEYS=false,EASE=0;

/* ---- the rules and any mods ---- */
async function rules(mods){const text=async f=>{const r=await fetch('../rulesets/entomorph/'+f+'.yaml');if(!r.ok)throw new Error('The ruleset file entomorph/'+f+'.yaml could not be fetched: the server answered '+r.status+'.');return r.text();};
  const D={};for(const f of EntoRules.FILES)D[f+'.yaml']=RabYaml.parse(await text(f));let out=D;REPORT=[];if(mods.length){const A=RabMods.apply(D,mods);REPORT.push(...A.report);out=Object.assign({},D,A.rules);}
  const q={};for(const f of EntoRules.FILES)q[f]=out[f+'.yaml'];RULES=EntoRules.build(q);RULES.version=D['play.yaml'].version;MENUKEYS=!!RULES.play.menuKeys;EASE=RULES.play.hero.ease|0;looks();}

/* ---- saved games: thirty places, as the original has ---- */
const b64=u=>{let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s);},un64=t=>{const s=atob(t),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u;};
const thumbOut=t=>t?{pal:b64(t.pal),px:b64(EntoFormats.packBits(t.px))}:null,thumbIn=t=>t?{pal:un64(t.pal),px:EntoFormats.unpackBits(un64(t.px),11700)}:null;
const saves={why:'',names(){const a=Array(30).fill('');if(STORE)for(const s of STORE.list()){const n=+(/^game(\d+)$/.exec(s.slot)||[])[1];if(n>=1&&n<=30)a[n-1]=s.label||'Saved game';}return a;},
  read(n){const r=STORE.load('game'+(n+1));if(!r.ok){say(r.error);return null;}if(r.notes&&r.notes.length)say(r.notes.join(' '));return r.data.state;},
  thumb(n){try{const r=STORE.load('game'+(n+1));return r.ok?thumbIn(r.data.thumb):null;}catch(e){return null;}},
  write(n,o){const t=o.thumb,r=STORE.save('game'+(n+1),{state:o.data,thumb:thumbOut(t)},TEST.name(o.name));saves.why=r.ok?'':r.error;return r.ok;}};

/* ---- films ---- */
function film(n){const h={failed:false,at:0,film:null,snd:null,frame(){if(!h.film)return null;const f=h.film;h.at+=STEP;const i=Math.min(f.frames-1,Math.floor(h.at*f.fps)),q=f.frame(i);return {n:i,w:f.w,h:f.h,px:q.px,pal:q.pal,last:i>=f.frames-1&&h.at>f.frames/f.fps};},stop(){if(h.snd)h.snd.stop();if(n===0)SND.music(0);}};
  DISC.read('CINE/'+FILMS[n]+'.SMK').then(b=>{if(!b){h.failed=true;return;}h.film=RabSmk.openSmk(b);if(n===0){if(DISC.tracks&&SET.music)SND.music(2);else{const a=h.film.audio&&h.film.audio();if(a&&a.length)h.snd=SND.track(a,h.film.rate);}}}).catch(e=>{h.failed=true;wrong(e,'Film '+FILMS[n]+':');});return h;}

/* ---- loading ---- */
async function take(got){const msg=t=>{$('loadmsg').textContent=t;},step=(t,f)=>{if(LOADER)LOADER.progress(t,f==null?null:f);};msg('');step('Reading your game');if(MIX)MIX.unlock();
  try{DISC=await RabGameDisc.open((got.all||[]).map(x=>{const f=x.file||x;return x.path&&!f.webkitRelativePath?Object.assign(f,{path:x.path}):f;}),{});
    if(DISC.has('HOME.OJT')&&!DISC.has('WORLDS/HOME.LIB'))throw new Error('This is the demo of Entomorph that comes with Thunderscape. It is an earlier version, packed in another way, so it cannot be played here: the full game\'s CD is needed.');
    if(!DISC.has('ENGINE/SYSFILE.LIB')||!DISC.has('WORLDS/HOME.LIB'))throw new Error('ENGINE/SYSFILE.LIB and the WORLDS folder were not found among your files. They are on the game\'s CD: choose its image (.bin with its .cue), or the whole folder.'+(DISC.said.length?' '+DISC.said.join(' '):''));
    MODS=got.mods||[];await rules(MODS);REPORT.unshift(...(got.report||[]));
    const id=await DISC.read('ENGINE/SYSFILE.LIB');STORE=RabSaves.open({game:'entomorph',id:RabSaves.fingerprint(id.subarray(0,65536)),version:1,pack:true,parts:d=>d.state&&d.state.worlds,ruleset:{version:RULES.version},mods:MODS});
    const scripts=[];for(let n=0;n<256;n++)if(DISC.has('GPLS/GPL'+n+'.COD'))scripts.push(n);
    try{const exe=await DISC.read('PLAGUE.EXE');LOOKS=exe?EntoPointers.read(exe):null;}catch(e){LOOKS=null;wrong(e,'The game\'s own pointers:');}
    OLD=[];for(let n=1;n<=30;n++){const b=await DISC.read('SAVE'+n+'.DAT');if(EntoOrigSave.is(b))OLD.push({name:'SAVE'+n+'.DAT',bytes:b});}
    if(!V)screen();begin(scripts);$('load').style.display='none';msg('');if(!DISC.tracks)say('The music is on the CD: choose its image (.bin) together with its .cue to hear it, or the whole folder of an installed copy.');}
  catch(e){msg(wrong(e));}if(LOADER)LOADER.done();}
function begin(scripts){if(SND)SND.hush();SND=EntoSound.create({mixer:MIX,disc:DISC,settings:SET,warn:t=>console.warn(t)});
  const host={settings:SET,apply:()=>SND.apply(),keep:v=>KEPT.set('set',Object.assign({},v)),play:SND.play,playing:SND.playing,stop:SND.stop,music:n=>SND.music(n),voice:n=>SND.voice(n),film,saves,tell:say};
  S=EntoSim.create({files:p=>DISC.read(p),rules:RULES,scripts,host,seed:Date.now()&0x3fffffff});EntoScene.add(S,RabPaint8);EntoPanels.add(S,RabPaint8);EntoFront.add(S);S.extras.map={out:()=>MEM.toJSON(),in(o){MEM=RabAutomap.fromJSON(o).map;landOf=null;},clear(){MEM=RabAutomap.create();landOf=null;}};S.sinceStart=Date.now()&1;S.control=SET.control;S.start(S.program({intro:true}));left=0;}

/* ---- the picture: the world on the flat field, the frame and the panels on the glass before it ---- */
function screen(){V=RabView3D.create({parent:$('wrap'),fov:50,background:0,preserve:/[?&]keep\b/.test(location.search),onError:e=>say(wrong(e,'Something went wrong:'))});V.setBox(4/3);field(640);V.start(frame);}
/* the sheets: the original's screen is 640 dots across; full screen as many as the window has room for at the same height */
let WIDE=null,parts={},HIVE=null,mouse=[-1,-1];const touching=()=>document.body.classList.contains('touching');const across=()=>{const r=$('wrap').getBoundingClientRect(),a=r.width/Math.max(1,r.height);return HOW.get('view')&&a>1.4&&S?Math.min(1720,Math.round(240*a)*2):640;};
/* the painted frame, where the player wants it: it lies over the picture, and presses go through it to the game's own buttons */
function painted(w){if(HIVE){HIVE.remove();HIVE=null;}if(WIDE&&HOW.get('frame')){HIVE=EntoPainted.create({parent:$('wrap'),skin:'../ui/skins/hive/',icons:'../ui/skins/bronze/icons/',W:w,big:touching()});WIDE.hit=HIVE.press;}document.body.classList.toggle('hive',!!HIVE);}
const part=(v,m)=>m>0?v/m:0;
function gauges(frame){const g=S,O=EntoThings.O,N=g.vars.GN,held=g.slotAt?g.slotHeld:-1;let now=0,full=0;const W=g.world&&g.world.palette;if(W)for(let i=0;i<768;i++){now+=g.screenPal[i];full+=W[i];}
  const at=HIVE.places().find(q=>(mouse[0]-q.x)**2+(mouse[1]-q.y)**2<=q.r*q.r);
  const slots=[[222,418],[279,418],[336,419]].map(([X,Y],k)=>{const s=g.slots[k];if(!s)return null;return {key:s.look.join()+':'+now,state:k===held?'charge':'',w:52,h:52,get rgba(){const d=new Uint8ClampedArray(52*52*4),P=g.screenPal;for(let y=0;y<52;y++)for(let x=0;x<52;x++){const c=frame[(Y+y)*640+X+x]*3,j=(y*52+x)*4;d[j]=P[c];d[j+1]=P[c+1];d[j+2]=P[c+2];d[j+3]=255;}return d;}};});
  HIVE.show({life:part(g.w(8,O.HP),g.w(8,O.HPMAX)),mana:part(g.w(8,O.MANA),g.w(8,O.MANAMAX)),claws:g.mostSwing?N[20]*0xf2aaa/65536/91:1,shell:(N[21]+g.w(8,176))*0x50e38/65536/91,charge:g.pips?g.castLevel()/g.R.play.charge.most:null,slots,over:at&&at.name,down:!!(real||FINGER.busy),open:g.menuOpen?'menu':'',light:full?Math.min(1,now/full):1});}
/* the small map: what has been on the screen is remembered with the game and kept in its saves, whether the map shows or not */
let MAP=null,MEM=RabAutomap.create(),landOf=null,looked='';
function remember(x,y,w,h,pic,px,py,wide){/* pic: the picture shown, wide dots to a row, with the world's (x, y) at its (px, py) */if(!S.atRest||!S.world||S.hold)return;const key='world'+S.area,M=S.world.map;try{MEM.level(key,M.w,M.h);}catch(e){/* a damaged save: this map begins again */const o=MEM.toJSON();delete o.levels[key];MEM=RabAutomap.fromJSON(o).map;MEM.level(key,M.w,M.h);landOf=null;}const pal=S.world.palette,dark=(X,Y)=>{X+=px-x;Y+=py-y;const c=pic[Y*wide+X]*3;return pal[c]+pal[c+1]+pal[c+2]<12;};const at=[key,x>>4,y>>4,w,S.now>>6].join();if(at===looked&&landOf===S.world)return;looked=at;
  if(MAP&&landOf!==S.world){MAP.land(EntoMap.land(S,EntoFormats,4));for(let r=0;r<M.h;r++)for(let c=0;c<M.w;c++)if(MEM.seen(key,c,r))MAP.open(c,r);}landOf=S.world;
  EntoMap.look(S,x,y,w,h,(c,r)=>{if(MEM.seen(key,c,r))return;MEM.mark(key,c,r);if(MAP)MAP.open(c,r);},dark);}
function smallMap(box){const on=!!(WIDE&&HOW.get('map'));if(on!==!!MAP){if(MAP){MAP.remove();MAP=null;}else MAP=RabMinimap.create({parent:$('wrap'),rim:'../ui/skins/hive/slot.webp',hole:.7});landOf=null;}if(!MAP)return;
  const open=world.visible&&!(S.layers.length&&WIDE.W<850);MAP.hide(!open);if(!open||landOf!==S.world||!S.w)return;const r=$('wrap').getBoundingClientRect(),k=box.height/480,O=EntoThings.O,[x,y]=WIDE.corner();
  const left=box.left-r.left+(WIDE.W-176-WIDE.inset)*k;MAP.place(Math.min(left,r.width-62-112*k),box.top-r.top+20*k,112*k);MAP.show({x:S.w(8,O.X)/16,y:S.w(8,O.Y)/16,face:S.facing(8)*90,others:EntoMap.people(S,x,y,WIDE.W,480)});}
function field(w){if(FIELD)FIELD.dispose();FIELD=RabField2D.create(V,{w,h:480});V.setBox(w/480);WIDE=w>640?EntoWide.create(S,RabPaint8,{w}):null;parts={};if(S)S.more=WIDE?WIDE.near:null;painted(w);
  world=FIELD.layer({name:'world',rect:WIDE?[0,0,w,480]:[60,30,520,360],order:0});if(WIDE&&!HIVE)for(const n of ['left','right','foot'])parts[n]=FIELD.layer({name:n,rect:WIDE.strip(n),order:5,screen:true,clear:255});
  glass=FIELD.layer({name:'glass',rect:[0,0,640,480],order:10,screen:true});looks();if(ring)ring.hidden=true;}
function drawWide(){const box=V.canvas.getBoundingClientRect();WIDE.inset=touching()&&!HIVE?Math.ceil(124*480/box.height):0;const q=WIDE.paint();if(HIVE){HIVE.hide(!q.open);if(q.open){const r=$('wrap').getBoundingClientRect(),h=HIVE.host.style;h.left=box.left-r.left+'px';h.top=box.top-r.top+'px';HIVE.fit(box,0);gauges(q.frame);}}world.visible=q.open;glass.clear=q.open?255:-1;glass.move(q.at[0],q.at[1]);glass.write(q.over.px);
  for(const n in parts){const L=parts[n],r=WIDE.strip(n);L.visible=q.open;if(q.open){L.move(r[0],r[1]);L.write(WIDE.part(n,q.frame));}}if(q.open)world.write(q.world.px);FIELD.palette(S.screenPal);pointer();if(q.open){const [x,y]=WIDE.corner();smallMap(box);remember(x,y,WIDE.W,480,q.world.px,0,0,q.world.w);}else smallMap(box);still();}
/* a place on the page -> the game's own dot */
let lay=null;/* where on the page the pointer lay last, and the dot it meant: in full screen the land may slide under a still hand */
function still(){const i=S.input;if(!lay||!WIDE||i.x!==lay.x||i.y!==lay.y)return;const q=spotAt(lay.cx,lay.cy);i.x=q.x;i.y=q.y;i.field=q.field;}
function spotAt(cx,cy){const q=FIELD.at(cx,cy);mouse=[q.x,q.y];if(!WIDE)return Object.assign(q,{field:false});const g=WIDE.game(q.x,q.y);lay={cx,cy,x:g.x,y:g.y};return {x:g.x,y:g.y,inside:q.inside,field:g.field};}
function draw(){if(MAP&&across()===640){MAP.remove();MAP=null;landOf=null;}const w=across();if(w!==FIELD.w||WIDE&&(WIDE.game_!==S||!!HIVE!==!!HOW.get('frame')||HIVE&&HIVE.big!==touching())){field(w);if(WIDE)WIDE.game_=S;}if(WIDE){drawWide();return;}const P=S.show(),v=S.view,open=!S.busyScreen&&v.w===520;if(open)remember(S.cam.x,S.cam.y,v.w,v.h,P.px,v.x,v.y,640);glass.hole(open?[v.x,v.y,v.w,v.h]:null);world.visible=open;if(open)world.write(P.px,640,v.x,v.y);glass.write(P.px);FIELD.palette(S.screenPal);pointer();}
function frame(dt){TEST.frame();rabButton();letters();if(!S||paused)return;testing();left=Math.min(left+dt,.25);let n=0;while(left>=STEP){left-=STEP;n++;SND.step();try{if(!S.step()){finished();return;}}catch(e){left=0;S.start(function*(){S.hold=true;for(;;)yield;}());say(wrong(e,'The game stopped:'));return;}}
  if(n){fresh=tapped=0;if(S){S.input.buttons=real;S.input.keys=mask();}draw();if(S.log.length!==seen){for(const t of S.log.slice(Math.max(0,seen))){console.warn(t);TEST.say(t);}seen=S.log.length;}}}
/* ---- testing (ours; off at every start): Debug, God mode and Go to, from ui/testing.js ---- */
const TEST=RabTest.create({where(){if(!S||!S.playing||!S.world)return 'no game on';const O=EntoThings.O,w=S.w,D=['north','east','south','west','north-east','south-east','south-west','north-west'];return S.worldName+' (map '+S.area+')  at '+w(8,O.X)+','+w(8,O.Y)+'  height '+w(8,O.Z)+'  facing '+(D[S.facing(8)]||S.facing(8))+'\nhealth '+w(8,O.HP)+' of '+w(8,O.HPMAX)+'  mana '+w(8,O.MANA)+' of '+w(8,O.MANAMAX);},
  god:{note:'For testing: nothing harms you, and health and mana stay full.'},
  go:{label:'Go to map',note:'For testing: start on another map. Without a game on, a new one begins there.',options:()=>S&&S.worlds?S.worlds.map((n,i)=>[String(i),n]).filter(q=>DISC.has('WORLDS/'+q[1]+'.LIB')):[],
    to(v){if(!S)return;const a=+v;if(!S.playing){SND.hush();S.start(S.program({fresh:{name:'Tester',quiet:true}}));}S.going=a;}}});
/* before each picture: the marks and the full bars */
function testing(){if(!S.playing){S.god=false;TEST.used=TEST.god;return;}S.god=TEST.god;if(TEST.god||S.going!=null)S.tested=true;TEST.used=S.tested;if(TEST.god&&S.atRest){const O=EntoThings.O;if(S.w(8,O.HP)<S.w(8,O.HPMAX))S.sw(8,O.HP,S.w(8,O.HPMAX));if(S.w(8,O.MANA)<S.w(8,O.MANAMAX))S.sw(8,O.MANA,S.w(8,O.MANAMAX));}}
/* letters for those without a keyboard: a box over the game while it waits for a name, its words kept the same as the game's */
let box=null,boxWas='',boxOff=false;function letters(){const t=S&&S.typing&&!paused?S.typing():null;if(t==null&&!paused)boxOff=false;const want=t!=null&&!boxOff&&(document.body.classList.contains('touching')||ring&&!ring.hidden);$('letters').hidden=!want;if(!want){box=null;return;}const f=$('lettersin');if(!box){box=f;f.value=boxWas=t;return;}
  /* what the player changed goes to the game as keys */
  if(f.value!==boxWas&&!S.input.typed.length){let n=0;while(n<t.length&&n<f.value.length&&t[n]===f.value[n])n++;for(let i=t.length;i>n;i--)S.input.typed.push(8);for(const c of f.value.slice(n)){const k=c.charCodeAt(0);if(k>=32&&k<=122)S.input.typed.push(k);}boxWas=f.value;box.sent=true;}
  else if(!S.input.typed.length&&f.value!==t){f.value=boxWas=t;}}
$('lettersok').onclick=()=>{$('lettersin').blur();if(S)S.input.typed.push(13);};$('lettersno').onclick=()=>{$('lettersin').blur();boxOff=true;};/* the game's own buttons are free again */
$('lettersin').addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter')$('lettersok').click();});$('lettersin').addEventListener('keyup',e=>e.stopPropagation());
function finished(){SND.hush();S=null;$('load').style.display='';}
/* the game's own pointers where PLAGUE.EXE is among the files, the browser's where it is not */
function pointer(){const n=S.pointer|0,p=EntoPointers.which(n),c=LOOKS&&LOOKS[p.name];const k=c?c.css:p.css;if(k!==shown){shown=k;$('wrap').style.cursor=k;}}

/* one more button on the game's own menu (Esc), under its five, in stone and moss as they are: it opens the shared Rabblings menu */
const RAB=[337,219,48,48];/* on the bare stone between its five, as the engine owner placed it */let rab=null;
function rabButton(){const on=!!(S&&S.menuOpen&&!paused&&MENU);if(!on){if(rab)rab.style.display='none';return;}
  if(!rab){rab=el('button');rab.type='button';rab.id='rabm';rab.title='Rabblings';rab.setAttribute('aria-label','Rabblings');rab.style.cssText='position:fixed;z-index:2;padding:0;border:0;background:none;cursor:pointer;filter:drop-shadow(0 2px 3px #000)';const badge=el('img');badge.alt='';badge.draggable=false;badge.src=RabMenu.badgeSrc('menu-badge');badge.style.cssText='width:100%;height:100%;object-fit:contain;display:block';rab.appendChild(badge);rab.onclick=e=>{e.stopPropagation();MENU.open();};document.body.appendChild(rab);}
  rab.style.display='block';const at=WIDE?WIDE.wide(RAB[0],RAB[1]):RAB;FIELD.place(rab,[at[0],at[1],RAB[2],RAB[3]],{least:[44,44]});}

/* ---- pressing ---- */
const BIT={ControlLeft:1,ControlRight:2,ShiftLeft:4,ShiftRight:8,AltLeft:0x10,AltRight:0x20,ArrowUp:0x40,Numpad8:0x40,ArrowDown:0x80,Numpad2:0x80,ArrowLeft:0x100,Numpad4:0x100,ArrowRight:0x200,Numpad6:0x200,Numpad7:0x140,Numpad9:0x240,Numpad1:0x180,Numpad3:0x280,Enter:0x400,NumpadEnter:0x400,Space:0x8000,KeyZ:0x800,KeyX:0x1000,KeyC:0x2000},down=new Set();
let real=0,fresh=0,tapped=0;const mask=()=>{let m=tapped;for(const k of down)m|=BIT[k];return m;},playing=()=>S&&!paused&&$('load').style.display==='none';
const drop=()=>{if(FINGER.busy)FINGER.drop();down.clear();real=fresh=tapped=0;if(S){S.input.keys=0;S.input.buttons=0;}};
addEventListener('keydown',e=>{if(!playing()||e.metaKey)return;if(MIX)MIX.unlock();if(BIT[e.code]){down.add(e.code);tapped|=BIT[e.code];S.input.keys=mask();e.preventDefault();}
  let c=0;if(!e.isTrusted&&S.typing&&S.typing()!=null&&e.key.length===1)return;/* a controller's spell button writes no letter */if(e.key==='Escape')c=27;else if(e.key==='Backspace')c=8;else if(e.key==='Enter')c=13;else if(e.key&&e.key.length===1&&!e.ctrlKey&&!e.altKey)c=e.key.charCodeAt(0);if(c&&c<256&&S.input.typed.length<16&&(!e.repeat||c===8)){S.input.typed.push(c);if(c===8||c===32||c===39||c===47)e.preventDefault();}});
addEventListener('keyup',e=>{down.delete(e.code);if(S)S.input.keys=mask();});addEventListener('blur',drop);
const wrap=$('wrap'),spot=e=>{if(!S||!FIELD)return;const q=spotAt(e.clientX,e.clientY);S.input.x=q.x;S.input.y=q.y;S.input.field=q.field;},held=e=>{real=(e.buttons&1)|(e.buttons&2);fresh|=real;S.input.buttons=real|fresh;};/* a quick tap still lasts until the game has looked once */
const isMouse=e=>e.pointerType==='mouse';
wrap.addEventListener('pointermove',e=>{if(playing()&&isMouse(e)){padMouse(false);spot(e);held(e);}});wrap.addEventListener('pointerdown',e=>{if(!playing())return;if(MIX)MIX.unlock();if(!isMouse(e))return;spot(e);held(e);try{wrap.setPointerCapture(e.pointerId);}catch(x){}});wrap.addEventListener('pointerup',e=>{if(S&&isMouse(e)){spot(e);held(e);}});wrap.addEventListener('pointercancel',e=>{if(isMouse(e))drop();});wrap.addEventListener('contextmenu',e=>e.preventDefault());
/* a finger: held in the world it walks there, a tap uses or strikes, and in panels and talks it is the left button. In the world means on the window
   onto it: the buttons and slots in the frame answer to a press at once */
const inWorld=()=>!!(S&&S.atRest&&S.playing&&!S.held),onView=()=>{const v=S.view,i=S.input;return !!i.field||!WIDE&&i.x>=v.x&&i.x<v.x+v.w&&i.y>=v.y&&i.y<v.y+v.h;};
const FINGER=RabFinger.create({el:wrap,at:e=>{const q=spotAt(e.clientX,e.clientY);if(S){S.input.x=q.x;S.input.y=q.y;S.input.field=q.field;}return q;},out:()=>playing()&&inWorld()&&onView(),put(q){if(!playing())return;padMouse(false);S.input.x=q.x;S.input.y=q.y;real=q.buttons;fresh|=real;S.input.buttons=real|fresh;}});
/* the controller's own pointer, for a game whose panels know only the mouse: the right stick moves it, and the strike button presses it while a panel or a talk is up */
let ring=null,padHeld=0,padAt=null;function padMouse(on){if(ring)ring.hidden=!on;}
function pointAt(dx,dy){if(!playing())return true;const i=S.input,k=230;let at=null;if(WIDE){if(!dx&&!dy||!padAt)padAt=WIDE.wide(i.x,i.y);padAt=at=[Math.max(0,Math.min(WIDE.W-1,padAt[0]+dx*k)),Math.max(0,Math.min(479,padAt[1]+dy*k))];const g=WIDE.game(at[0]|0,at[1]|0);i.x=g.x;i.y=g.y;i.field=g.field;}else{i.field=false;i.x=Math.max(0,Math.min(639,i.x+dx*k));i.y=Math.max(0,Math.min(479,i.y+dy*k));at=[i.x,i.y];}if(!ring){ring=el('div');ring.id='ring';document.body.appendChild(ring);}ring.hidden=false;FIELD.place(ring,[at[0]-9,at[1]-9,18,18]);return true;}
/* the d-pad or left stick: walks in the world; in a list it takes the pointer to the next button that way; in a talk it is the game's own arrow keys */
const inMenu=()=>!!(S&&S.menuNow&&S.menuAt===S.clock+1);
const DIR={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
function padWay(k,on){if(!on){down.delete(k);if(S)S.input.keys=mask();return;}const m=S&&S.menuNow,i=S&&S.input;if(inMenu()){let best=null,far=1e9;const [dx,dy]=DIR[k],first=S.menuHit(m)<0&&m.items.find(q=>!(q.flags&4));/* from nowhere: to the first */if(first)best=[m.x+first.x+first.w/2,m.y+first.y+first.h/2];else for(const q of m.items){if(q.flags&4)continue;const x=m.x+q.x+q.w/2,y=m.y+q.y+q.h/2,a=x-i.x,b=y-i.y,ahead=a*dx+b*dy,side=Math.abs(a*dy)+Math.abs(b*dx);if(ahead<6)continue;const d=ahead+2.5*side;if(d<far){far=d;best=[x,y];}}
    if(best){i.x=best[0]|0;i.y=best[1]|0;}pointAt(0,0);return;}down.add(k);tapped|=BIT[k];S.input.keys=mask();}
const padPress=(bit,on)=>{if(on){padHeld|=bit;if(bit===1&&!inMenu()&&!(inWorld()&&ring&&!ring.hidden&&!onView())){down.add('Space');tapped|=BIT.Space;S.input.keys=mask();}else{real|=bit;fresh|=bit;S.input.buttons=real|fresh;}}else{padHeld&=~bit;down.delete('Space');real&=~bit;if(S){S.input.keys=mask();S.input.buttons=real|fresh;}}};

/* ---- the Rabblings badge and menu ---- */
/* the shared Saves tab over the game's own thirty places; the original's saved games come in and go out there too */
const names=()=>{let n=1;while(n<30&&OLD.some(o=>o.name.toUpperCase()==='SAVE'+n+'.DAT'))n++;return 'SAVE'+n+'.DAT';},ORIGINAL={button:'For the original',why:'A saved game for the original, to put in the game\'s folder. If a file of that name is there already, give the old one another name first, or it is replaced.',found:()=>OLD,is:f=>!/\.(rabsave|json)$/i.test(f.name),label:d=>d.label||'From the original',
  read(b){const q=EntoOrigSave.read(b);if(String(q.name||'').endsWith(RabTest.MARK))q.data.tested=true;return {state:q.data,label:q.name,thumb:thumbOut(q.thumb)};},write:d=>({name:names(),blob:new Blob([EntoOrigSave.write({name:d.label||'From Rabblings',thumb:thumbIn(d.thumb),data:d.state,settings:SET})]),said:'Saved as '+names()+'.'})};
const resting=()=>!!(S&&S.playing&&S.atRest&&!S.menuOpen),KEEP=window.RabMenu?RabMenu.savesFor({original:ORIGINAL,store:()=>STORE,slots:Array.from({length:30},(_,i)=>['game'+(i+1),'Place '+(i+1)]),menu:()=>MENU,playing:()=>!!(S&&S.playing),can:resting,
  save(k){if(!resting())return 'The game cannot be saved just now.';const r=STORE.save(k,{state:S.saveGame(),thumb:thumbOut(S.thumb())},TEST.name(S.heroName||'Saved game'));return r.ok?'':r.error;},
  load(k){const r=STORE.load(k);if(!r.ok){say(r.error);return;}SND.hush();left=0;S.start(S.program({saved:r.data.state}));}}):null;
/* the player's own manual, where a PDF lies among the files of an installed copy, or chosen by hand */
const MAN=RabManual.create({title:'Entomorph: the manual',found:()=>DISC?RabManual.pick(DISC.names()).map(n=>({name:n,read:()=>DISC.read(n)})):[],subjects:async()=>{const r=await fetch('manual.yaml');if(!r.ok)throw new Error('no list');return RabYaml.parse(await r.text());}});
const MENU=window.RabMenu?RabMenu.create({game:'entomorph',title:'Entomorph',how:HOW,fade:true,pause(){paused=true;drop();if(MIX)MIX.hold(true);},resume(){paused=false;left=0;if(MIX)MIX.hold(false);},
  settings:[{id:'control',tab:'controls',label:'Walking',type:'choice',options:[[0,'Keyboard'],[1,'Keyboard and mouse'],[2,'Keyboard and mouse II']],get:()=>SET.control,set:v=>{SET.control=+v;if(S)S.control=+v;KEPT.set('set',Object.assign({},SET));},def:1,note:'As on the game\'s own Controls screen. With the mouse, the right button walks towards the pointer. In II one press starts walking and another stops.'},
    {id:'style',tab:'sound',label:'Picture style',type:'choice',options:[['scale2x','Crisp 2x'],['scale4x','Crisp 4x'],['smooth','Smooth']],get:()=>KEPT.get('style','scale4x'),set:v=>{KEPT.set('style',v);looks();},def:'scale4x',note:'For Pictures: Sharper, under How it plays.'},
    {id:'loud',tab:'sound',label:'Loudness',type:'range',min:0,max:1,step:.05,get:()=>KEPT.get('loud',.8),set:v=>{KEPT.set('loud',+v);if(MIX)MIX.setVolume(+v);},def:.8},
    {id:'sound',tab:'sound',label:'Sounds',type:'toggle',get:()=>!!SET.sound,set:v=>{SET.sound=v?1:0;KEPT.set('set',Object.assign({},SET));},def:true},{id:'music',tab:'sound',label:'Music',type:'toggle',get:()=>!!SET.music,set:v=>{SET.music=v?1:0;if(SND)SND.apply();KEPT.set('set',Object.assign({},SET));},def:true},...TEST.settings],
  saves:(box,said)=>KEEP.tab(box,said),leave:()=>KEEP.leave(),
  manual:b=>MAN.tab(b),
  mods:{list:()=>MODS.map(m=>m.name),report:()=>REPORT},ownMenu(){if(S)S.input.typed.push(27);}}):null;
if(window.RabPad)RabPad.setup({game:'entomorph',title:'Entomorph',active:()=>playing()&&!paused,type:true,shut:{'#letters':'#lettersno'},menus:['#load','#letters','.rab-menu'],touch:{sel:'#touch',display:'flex'},look:pointAt,actions:[{id:'up',label:'Walk up',key:'ArrowUp',press:()=>padWay('ArrowUp',true),release:()=>padWay('ArrowUp',false),pad:['a1-','b12']},{id:'down',label:'Walk down',key:'ArrowDown',press:()=>padWay('ArrowDown',true),release:()=>padWay('ArrowDown',false),pad:['a1+','b13']},{id:'left',label:'Walk left',key:'ArrowLeft',press:()=>padWay('ArrowLeft',true),release:()=>padWay('ArrowLeft',false),pad:['a0-','b14']},{id:'right',label:'Walk right',key:'ArrowRight',press:()=>padWay('ArrowRight',true),release:()=>padWay('ArrowRight',false),pad:['a0+','b15']},
  {id:'act',label:'Strike or use',key:'Space',press:()=>padPress(1,true),release:()=>padPress(1,false),pad:['b0']},{id:'walk',label:'Walk to the pointer',press:()=>padPress(2,true),release:()=>padPress(2,false),pad:['b7']},{id:'spell1',label:'First spell',key:'KeyZ',pad:['b2']},{id:'spell2',label:'Second spell',key:'KeyX',pad:['b3']},{id:'spell3',label:'Third spell',key:'KeyC',pad:['b1']},{id:'pack',label:'Backpack',key:'KeyA',pad:['b4']},{id:'book',label:'Spell book',key:'KeyS',pad:['b5']},{id:'menu',label:'Game menu',key:'Escape',pad:['b9']}]});

/* the buttons on a touch screen: held ones work as their keys do */
for(const b of document.querySelectorAll('#touch button')){const k=b.dataset.key,typed=b.dataset.typed;const go=on=>{if(!playing())return;if(MIX)MIX.unlock();if(typed){if(on&&S.input.typed.length<16)S.input.typed.push(+typed);return;}if(on){down.add(k);tapped|=BIT[k];}else down.delete(k);S.input.keys=mask();};
  b.addEventListener('pointerdown',e=>{e.preventDefault();try{b.setPointerCapture(e.pointerId);}catch(x){}go(true);});for(const n of ['pointerup','pointercancel'])b.addEventListener(n,()=>go(false));b.addEventListener('click',e=>{if(!e.detail){go(true);setTimeout(()=>go(false),120);}});b.addEventListener('contextmenu',e=>e.preventDefault());}
new ResizeObserver(()=>{const shown=getComputedStyle($('touch')).display!=='none';document.body.classList.toggle('touching',shown);if(V)V.fit();}).observe($('touch'));addEventListener('resize',()=>{document.body.classList.toggle('touching',getComputedStyle($('touch')).display!=='none');});

LOADER=RabLoad.create({box:$('loadbox'),game:'entomorph',how:{mode:()=>HOW.mode(),set:v=>HOW.all(v)},rules:['entomorph'],start:'Start Entomorph',accept:'.zip,.bin,.cue,.iso,.img,.gog,.lib,.exe,.pdf',manual:true,together:true,
  about:{status:'The whole game by the original\'s rules, compared with it step by step.',bring:'your own copy of Entomorph: Plague of the Darkfall for Windows (1995): the image of its CD (.bin with its .cue), the folder of the disc or of an installed copy, or a zip or .rar of either.',buy:{label:'Entomorph on GOG',href:'https://www.gog.com/en/game/entomorph_plague_of_the_darkfall'}},
  titles:[{id:'entomorph',name:'Entomorph: Plague of the Darkfall',needs:[['SYSFILE.LIB','*.ZIP','*.BIN','*.ISO','*.IMG','*.GOG']],note:'The music is in the CD\'s own tracks: choose the .bin and the .cue together to hear it. Songs beside an installed game (Track02.ogg and on) are found by themselves.'}],onStart:take});
addEventListener('error',e=>{const t='Something went wrong: '+(e.message||e);if($('load').style.display!=='none')$('loadmsg').textContent=t;else say(t);});
window.ENTO={get S(){return S;},get V(){return V;},get field(){return FIELD;},get sound(){return SND;},get disc(){return DISC;},get menu(){return MENU;},take};
})();
