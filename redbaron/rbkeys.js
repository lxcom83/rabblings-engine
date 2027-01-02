/* Rabblings Engine: Red Baron 3D in the air, the game's own keys and in-flight menus. Our own code, written from the game's
   own help file (Data/RB3D.HLP: "Flight and Weapon Controls", "Cockpit View Controls", "External View Controls",
   "Targeting and Camera Focus", "Autopilot, Time Compression, and Other Controls", the tutorials) and from the original
   run beside ours (ORIGINAL-VS-OURS.md, "In the air: keys and menus"). The in-flight words are the game's own where it
   keeps them: rmsim.dat (rb.vol) for the messages, rmpref.dat (rbshell.vol) for the in-flight preferences.

     RabRBKeys.KEYS                the game's keys, each {id, key (as the help file names it), label (a word or two), tip, group}
     RabRBKeys.attach(env)         once, from rbmain.js (env: see "env" below)
     RabRBKeys.begin({onField})    a flight has begun: views, autopilot, time, target and the engine set as the game starts them
     RabRBKeys.end()               the flight is over: every panel put away
     RabRBKeys.act(id)             do what a key does (the tappable Keys pad and the checks call this)
     RabRBKeys.input(inp, dt)      the stick as flown: the rudder kept where the keys left it, an autopilot's hands, the engine
     RabRBKeys.scale()             time compression: 1, 2, 4, 8 or 16
     RabRBKeys.camera(view, o)     the external views (F3 to F8) and the camera keys (F9 to F12, Z, X): true when it set the camera
     RabRBKeys.frame(dt)           once a frame in the air: messages, the time and wing indicators, the map, a crash's menu
     the screen in the air: no buttons of ours, as the game's. Escape is the game's End Flight menu, with one more button
                                   in its own style, Rabblings (the letter badge on it), in Classic and Rabblings alike: env.rabMenu() opens
                                   the Rabblings menu (redbaron/rbmenu.js); env.rabOpen() says it is open, when the keys are its. Touch: #rbmenub (End Flight; held, the
                                   in-flight preferences) and #rbkeysb (the Keys pad)
     RabRBKeys.state               for checks: {tc, ap, rudder, engine, target, view, menu, map, fps, wing, see}
   env: {THREE, camera, me(), fight(), mission(), world(), files(), view() / setView(v), paused() / setPaused(v), thr() / setThr(v),
         endMission(), abort(), restart(), hide(), flying(), free(), career(), pit(), look() -> 'c' | 'r', sound} */
(function(root){
'use strict';
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
/* the game's keys, in the help file's order. group: where each sits on the Keys pad (ours) */
const KEYS=[
  ['cockpit','F1','Cockpit','Fixed cockpit views','view'],['slew','F2','Slew','The slewable cockpit view: drag to look about','view'],
  ['extslew','F3','Ext. slew','External slewable view: the camera on your plane, facing its focus','view'],['extcam','F4','Camera','External camera: move it with F9 to F12, Z and X, or drag','view'],
  ['chase','F5','Chase','Chase plane view: fixed behind your plane','view'],['delayed','F6','Delayed','Delayed chase plane view','view'],
  ['flyby','F7','Fly-by','Fly-by view: the camera in your path, your plane flies past','view'],['targetview','F8','Target','Target view: your target in the foreground, looking at your plane','view'],
  ['camleft','F9','Cam left','Turn the camera left (hold)','cam'],['camup','Ins','Cam up','Turn the camera up (hold). The game\'s own key is F10, which opens the Rabblings menu in every game','cam'],['camdown','F11','Cam down','Turn the camera down (hold)','cam'],['camright','F12','Cam right','Turn the camera right (hold)','cam'],
  ['zoomin','Z','Zoom in','Camera nearer (hold)','cam'],['zoomout','X','Zoom out','Camera further (hold)','cam'],
  ['map','KP0','Map','The kneeboard map on or off','view'],['pageb','Home','Map -','The kneeboard map\'s page before (nearer)','view'],['pagef','End','Map +','The kneeboard map\'s next page (further)','view'],
  ['tgtenemy','E','Enemy','Target the nearest enemy plane; again for the next','target'],['tgtfriend','F','Friend','Target the nearest friendly plane; again for the next','target'],
  ['tgtform','M','Formation','Target the nearest plane of your formation; again for the next','target'],['tgtany','N','Nearest','Target the nearest plane of any side, further off; again for the next','target'],
  ['tgtengage','D','Engage','The enemy plane you should engage','target'],['tgtthreat','T','Threat','The enemy most dangerous to you now','target'],
  ['tgtland','L','Landmark','Target the nearest landmark; again for the next','target'],['tgtground','O','Ground','Pick the ground target ahead of your guns','target'],
  ['engine','Tab','Engine','The engine on or off','plane'],['thrup','+','Throttle +','Throttle up a notch','plane'],['thrdown','-','Throttle -','Throttle down a notch','plane'],
  ['rudl',',','Rudder L','Left rudder: it stays where you leave it','plane'],['rudc','.','Rudder 0','Centre the rudder','plane'],['rudr','/','Rudder R','Right rudder: it stays where you leave it','plane'],
  ['bombs','B','Bombs','Drop bombs (if your plane carries them)','plane'],['rockets','R','Rockets','Fire rockets (if your plane carries them)','plane'],['unjam','U','Unjam','Clear a jammed gun','plane'],
  ['apfull','Ctrl+A','Full auto','Full autopilot: the game flies and fights for you','auto'],['aplevel','Shift+A','Level','Level autopilot: holds her level and straight, throttle near 70%','auto'],
  ['apnav','Alt+A','Navigate','Navigation autopilot: on to each waypoint of your flight plan','auto'],['apoff','A','Auto off','Any autopilot off','auto'],
  ['tcdown','[','Time /2','Time compression halved','auto'],['tcup',']','Time x2','Time compression doubled, to 16 times','auto'],['tcoff','\\','Time x1','Time compression off','auto'],
  ['transp','Alt+T','See-through','Your plane see-through, to see the field when landing','other'],['fps','Alt+F','Frame rate','The frame rate counter on or off','other'],
  ['wing','Alt+I','Wing angle','The wing angle indicator on or off','other'],['pause','P','Pause','Pause the game','other'],['bail','J J J','Bail out','Bail out (press J three times)','other'],
  ['menu','Esc','End flight','The end flight menu','other'],['prefs','Right-click','Options','The in-flight preferences','other']].map(([id,key,label,tip,group])=>({id,key,label,tip,group}));
const BY_CODE={F1:'cockpit',F2:'slew',F3:'extslew',F4:'extcam',F5:'chase',F6:'delayed',F7:'flyby',F8:'targetview',Numpad0:'map',Home:'pageb',End:'pagef',
  KeyE:'tgtenemy',KeyF:'tgtfriend',KeyM:'tgtform',KeyN:'tgtany',KeyD:'tgtengage',KeyT:'tgtthreat',KeyL:'tgtland',KeyO:'tgtground',Tab:'engine',
  Equal:'thrup',NumpadAdd:'thrup',Minus:'thrdown',NumpadSubtract:'thrdown',Comma:'rudl',Period:'rudc',Slash:'rudr',KeyB:'bombs',KeyR:'rockets',KeyU:'unjam',
  BracketLeft:'tcdown',BracketRight:'tcup',Backslash:'tcoff',KeyP:'pause',Pause:'pause',Escape:'menu'};
const HOLD={F9:'camleft',Insert:'camup',F11:'camdown',F12:'camright',KeyZ:'zoomin',KeyX:'zoomout'};   /* (ours) Cam up on Insert (Page Up is the cockpit's look up, rbpit.js): F10, the game's, opens the Rabblings menu in every game (Master Rules) */
/* the messages: rmsim.dat's numbers (rb.vol), with the same words where the file is not to hand */
const MSG={paused:0,jammed:6,unjammed:7,noammo:8,land:13,takeoff:14,apoff:22,aplevel:23,apnav:24,apfull:25};
const MSG_EN=['Paused','Oil Pressure Dropping','You have a fuel leak','Fuel is low','Engine is overheating','You\'ve been wounded','Gun has jammed','Gun is unjammed','Out of ammo','Reloading','You\'re too high, not enough oxygen','Waypoint reached','Objective completed','You are cleared to land','You can take off now','','','','','','','','Autopilot disabled','Fly level enabled','Waypoint navigation enabled','Full autopilot enabled'];
/* the in-flight preferences' words: rmpref.dat (rbshell.vol) where it has them */
const PREF_EN={10:'100%',11:'0%',12:'On',13:'Off',14:'OK',15:'Cancel',100:'Terrain Range',101:'Terrain Detail',103:'Terrain Shading',104:'Graphics',105:'Sim Resolution',106:'Haze Only',107:'Full Clouds',
  108:'Textured',109:'Smooth Textured',110:'Flat Shaded',111:'Windowed',112:'Full Screen',200:'Ground Range',201:'Aircraft Range',202:'Object Density',203:'Ground Shadows',204:'Prop Animations',206:'Max Detail',207:'Combat Detail',211:'Hi',212:'Low'};
const TC=[1,2,4,8,16];
let E=null;const S={tc:1,ap:null,rud:0,engine:true,target:null,tlist:null,tkind:null,cam:{yaw:0,pitch:.18,dist:16},flyby:null,delayed:0,map:false,page:1,fps:false,wing:false,see:false,menu:null,bails:[],msgs:[],crashSeen:false,crashAt:0,navAt:0,held:{},frames:[]};
let STR=null,PSTR=null;
const say=(k,extra)=>{const n=MSG[k];const t=(STR&&STR.get(n))||MSG_EN[n]||k;return extra?t+extra:t;};
const pw=n=>(PSTR&&PSTR.get(n))||PREF_EN[n]||'';
function strings(){if(STR||!E||!E.files)return;try{const F=E.files(),C=root.RabRBCampaign;if(F&&C&&C.strings){const b=F.get('rmsim.dat');if(b)STR=C.strings(b);}}catch(e){STR=new Map();}
  try{const sh=E.shell&&E.shell('rmpref.dat'),C=root.RabRBCampaign;if(sh&&C)PSTR=C.strings(sh);}catch(e){}}

/* ---------- on the page ---------- */
const doc=root.document;let ui=null;
function el(t,attrs,css){const e=doc.createElement(t);if(attrs)Object.assign(e,attrs);if(css)e.style.cssText=css;return e;}
function style(){if(doc.getElementById('rbkeys-style'))return;const s=el('style',{id:'rbkeys-style'});s.textContent=
  /* the game's own in-flight boxes: cream, a black line, Times bold, each button in a double frame */
  '.rbsim{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:30;background:#fffbef;border:1px solid #000;box-shadow:2px 2px 0 #000a;padding:6px 8px;font:bold 13px "Times New Roman",Times,serif;color:#000;max-width:96vw;max-height:94vh;overflow:auto;box-sizing:border-box}'+
  '.rbsim[hidden]{display:none}.rbsim h4{margin:2px 0 8px;text-align:center;font-size:17px;font-weight:normal}.rbsim .msg{text-align:center;margin:4px 6px 8px;font-weight:normal;font-size:15px;max-width:260px}'+
  '.rbsim button{display:block;width:100%;min-width:136px;min-height:34px;margin:6px 0;background:#fffbef;color:#000;border:1px solid #000;box-shadow:inset -1px -1px 0 #777,1px 1px 0 #fff;font:bold 13px "Times New Roman",Times,serif;cursor:pointer;padding:4px 10px}'+
  '.rbsim button.def{outline:1px solid #000;outline-offset:-4px}.rbsim button:focus-visible{outline:2px solid #6a4a1a;outline-offset:-4px}.rbsim .cols{display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap;justify-content:center}'+
  '.rbsim fieldset{border:1px solid #000;margin:6px 0;padding:4px 8px 6px;min-width:120px}.rbsim legend{padding:0 3px}.rbsim label{display:flex;align-items:center;gap:6px;font-weight:bold;margin:3px 0;cursor:pointer}'+
  '.rbsim input[type=range]{width:120px;accent-color:#333}.rbsim .side{display:flex;flex-direction:column;justify-content:flex-start;min-width:136px}'+
  '.rbsim.tight button{margin:2px 0;min-height:33px}.rbsim.tight{padding:4px 8px}'+
  '.rbsim button.rab-in{display:flex;align-items:center;justify-content:center}'+
  '#rbmsg{position:fixed;left:0;right:0;top:2px;text-align:center;z-index:8;pointer-events:none;font:14px system-ui,Arial,sans-serif;color:#7a1010;text-shadow:0 0 2px #fff8}#rbmsg div{margin:1px 0}'+
  '#rbtc{position:fixed;right:64px;top:8px;z-index:8;pointer-events:none;font:bold 16px system-ui,Arial,sans-serif;color:#7a1010;text-shadow:0 0 2px #fff8}#rbfps{position:fixed;left:8px;top:8px;z-index:8;pointer-events:none;font:13px monospace;color:#ff0;text-shadow:0 0 2px #000}'+
  '#rbwing{position:fixed;right:64px;top:34px;z-index:8;pointer-events:none}#rbmap{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:9;max-width:94vw;max-height:84vh;border:2px solid #5a3a1a;box-shadow:0 4px 18px #000a;touch-action:none}'+
  '#rbmsg[hidden],#rbtc[hidden],#rbfps[hidden],#rbwing[hidden],#rbmap[hidden],#rbkeypad[hidden]{display:none}'+
  /* our Keys pad (every key a button, for touch): Rabblings colours, a word or two a button */
  '#rbkeypad{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:31;background:#0b0d10ee;border:1px solid #d8b25a;border-radius:8px;padding:8px 10px;max-width:96vw;max-height:92vh;overflow:auto;font:13px system-ui,sans-serif;color:#ddd;box-sizing:border-box}'+
  '#rbkeypad h4{margin:0 0 4px;color:#d8b25a;font-size:14px}#rbkeypad .g{display:flex;flex-wrap:wrap;gap:5px;margin:0 0 8px}#rbkeypad button{background:#151a20;color:#ddd;border:1px solid #5b6470;border-radius:6px;padding:6px 8px;min-height:38px;min-width:58px;font:inherit;touch-action:manipulation}'+
  '#rbkeypad button.on{background:#d8b25a;color:#201a0c}#rbkeypad button small{display:block;font-size:10px;opacity:.7}'+
  '@media (max-height:520px){.rbsim{padding:4px 6px}.rbsim button{min-height:32px;margin:4px 0}#rbkeypad button{min-height:34px;padding:4px 6px}}';doc.head.append(s);}
function build(){if(ui||!doc)return;style();
  const msg=el('div',{id:'rbmsg'}),tc=el('div',{id:'rbtc',title:'Time compression (] faster, [ slower, \\ off)'}),fps=el('div',{id:'rbfps'}),wing=el('canvas',{id:'rbwing',width:96,height:44,title:'Wing angle: climb or dive, and bank (Alt+I)'}),map=el('canvas',{id:'rbmap',width:560,height:560,title:'The kneeboard map (0 on the keypad; Home and End turn its pages)'});
  tc.hidden=fps.hidden=wing.hidden=map.hidden=true;map.addEventListener('pointerdown',()=>act('map'));
  const pad=el('div',{id:'rbkeypad'});pad.hidden=true;
  doc.body.append(msg,tc,fps,wing,map,pad);ui={msg,tc,fps,wing,map,pad,box:null};}

/* ---------- messages along the top, as the game puts them ---------- */
function message(t,secs){if(!ui)return;S.msgs=S.msgs.filter(m=>m.t!==t);S.msgs.push({t,until:performance.now()+(secs||3)*1000});draw();}
function draw(){if(!ui)return;const now=performance.now();S.msgs=S.msgs.filter(m=>m.until>now);const lines=(E&&E.paused()?[say('paused')]:[]).concat(S.msgs.map(m=>m.t));
  const want=lines.join('\n');if(ui.msg.dataset.t!==want){ui.msg.dataset.t=want;ui.msg.innerHTML='';for(const l of lines)ui.msg.append(el('div',{textContent:l}));}}

/* ---------- the menus: End Flight (Escape), the in-flight preferences (a right-click), and their panels ---------- */
function closeBox(){if(ui&&ui.box){ui.box.remove();ui.box=null;}if(S.menu){const was=S.menu;S.menu=null;if(was.paused===false&&E)E.setPaused(false);}}
function box(kind,o={}){build();closeBox();ui.pad.hidden=true;   /* a menu over the Keys pad: the pad put away */const b=el('div',{className:'rbsim'});b.dataset.id=kind;if(o.title)b.append(el('h4',{textContent:o.title}));if(o.msg)b.append(el('div',{className:'msg',textContent:o.msg}));
  doc.body.append(b);ui.box=b;const wasPaused=E.paused();if(!o.keepRunning)E.setPaused(true);S.menu={kind,paused:o.keepRunning?null:wasPaused};return b;}
function button(into,id,text,tip,fn,def){const b=el('button',{type:'button',textContent:text,title:tip||''});b.dataset.id=id;if(def)b.classList.add('def');b.onclick=e=>{e.stopPropagation();fn();};into.append(b);return b;}
/* End Flight: End Mission, Abort Mission, Restart Mission, Return To Sim (the game's own four); after a crash the same less Return To Sim.
   Under them, in Classic and in Rabblings alike, one button of ours in the game's own style: Rabblings, with the letter badge,
   which opens the one Rabblings menu (redbaron/rbmenu.js, ui/menu.js; Master Rules, "The Rabblings badge and menu", 29 December 2026) */
/* (game) why the flight may end, in the program's own words (its End Flight boxes): landed, killed, or the plane too badly
   hurt to fly; ours where the program is not among the files */
function endWhy(k){const W=E&&E.endWords&&E.endWords();return W&&W[k]&&W[k].length?W[k].join(' '):null;}
function why0(){const me=E.me(),F=E.fight(),e0=F&&F.planes[0];if(!me||!e0)return '';
  if(me.onGround&&!me.crashed&&(me.speed||0)<3&&(E.mission()&&E.mission().time>30)){const M=E.mission();return M.sideAt&&M.mySide&&M.sideAt(me.pos.x,me.pos.z)!==M.mySide&&endWhy('hostile')||endWhy('landed')||'Down on the field. End the mission?';}
  if(e0.hp0&&e0.hp<e0.hp0*.5)return endWhy('damaged')||'Your machine is badly shot about. End the mission?';   /* (ours) from half its strength gone */
  const M=E.mission();if(M)return endWhy(M.done?'complete':'incomplete')||(M.done?'Your mission is complete. End it?':'Your mission is not complete. End it?');
  return '';}
function endMenu(why){const over=!!why;if(why==null)why=why0()||null;const b=box('endflight',{msg:why||''});
  button(b,'fm-end','End Mission','End the mission now: it counts as flown',()=>{closeBox();E.endMission();});
  button(b,'fm-abort','Abort Mission','Cancel the mission: nothing of it is kept',()=>{closeBox();E.abort();});
  button(b,'fm-restart','Restart Mission','Start the mission again from the beginning',()=>{closeBox();E.restart();});
  if(!over)button(b,'fm-return','Return To Sim','Back to the flight (Escape)',()=>{closeBox();},true);
  const rab=button(b,'fm-rabblings','Rabblings','The Rabblings menu: how it plays, controls, sound and screen (F10)',()=>{closeBox();if(E.rabMenu)E.rabMenu();});
  if(root.RabMenu&&root.RabMenu.mark)root.RabMenu.mark(rab,28);focusIn(b);}

/* the in-flight preferences (the game's right-click menu): Sounds, Terrain, Object, Screen, Cancel */
function prefsMenu(){const b=box('prefs');b.classList.add('tight');   /* the game's five sit closer than End Flight's four */
  button(b,'fp-sounds','Sounds...','Sound Preferences',soundPanel);button(b,'fp-terrain','Terrain...','Terrain Preferences',terrainPanel);
  button(b,'fp-object','Object...','Object Preferences',objectPanel);button(b,'fp-screen','Screen...','Screen Resolutions',screenPanel);
  button(b,'fp-cancel','Cancel','Back to the flight (Escape)',closeBox,true);focusIn(b);}
const GKEY='rb3d.simprefs';
function prefs(){let p={};try{p=JSON.parse(localStorage.getItem(GKEY)||'{}')||{};}catch(e){}return Object.assign({range:100,tdetail:100,ttex:'normal',clouds:'full',odetail:100,adetail:100,density:100,maxdetail:'on',props:'low',shadows:'on',combat:'detailed',pixel:'small',atex:'default',screen:'full',res:'1024'},p);}   /* (game) as a new install has them: rmgraph's boxes as first shown */
function savePrefs(p){try{localStorage.setItem(GKEY,JSON.stringify(p));}catch(e){}apply(p);}
/* what the in-flight preferences change here: the terrain range (how far the land and the haze reach), the clouds (the
   Classic cloud layers, Haze Only leaving them out), the resolution (how many pixels are drawn), Full Screen; the rest are
   kept and shown, as our renderer has no setting of the game's kind for them (ORIGINAL-VS-OURS.md) */
function apply(p){if(!E)return;try{if(E.applyPrefs)E.applyPrefs(p);}catch(e){console.warn(e);}}
function panelOf(title,kind){const b=box(kind,{title});const cols=el('div',{className:'cols'});b.append(cols);return {b,cols};}
function slider(into,name,get,set,tip){const f=el('fieldset');f.append(el('legend',{textContent:name}));const r=el('input',{type:'range',min:0,max:100,step:5,value:get(),title:tip||name});r.dataset.id='s-'+name.toLowerCase().replace(/\W+/g,'');
  const v=el('span',{textContent:get()+'%'});r.oninput=()=>{set(+r.value);v.textContent=r.value+'%';};const row=el('label');row.append(r,v);f.append(row);into.append(f);return r;}
function radios(into,name,opts,get,set){const f=el('fieldset');f.append(el('legend',{textContent:name}));const g='g'+Math.random().toString(36).slice(2);
  for(const [v,t] of opts){const l=el('label'),i=el('input',{type:'radio',name:g,value:v,checked:get()===v});i.dataset.id='r-'+v;i.onchange=()=>{if(i.checked)set(v);};l.append(i,doc.createTextNode(t));f.append(l);}into.append(f);}
function okCancel(into,ok){const side=el('div',{className:'side'});button(side,'p-ok',pw(14),'Keep these',()=>{ok();closeBox();},true);button(side,'p-cancel',pw(15),'Back without them (Escape)',closeBox);into.append(side);}
function soundPanel(){const {cols}=panelOf('Sound Preferences','sound');const SND=E.sound&&E.sound();let vol=Math.round(((SND&&SND.volume!=null)?SND.volume:.7)*100),mute=SND?!SND.on:false;
  slider(cols,'Sim Volume',()=>vol,v=>{vol=v;},'How loud the sounds in the air are');
  const f=el('fieldset',null,'border:0');const l=el('label'),i=el('input',{type:'checkbox',checked:mute});i.dataset.id='r-mute';i.onchange=()=>{mute=i.checked;};l.append(i,doc.createTextNode('Mute'));f.append(l);cols.append(f);
  okCancel(cols,()=>{if(SND){SND.setVolume(vol/100);SND.setOn(!mute);}});focusIn(ui.box);}
function terrainPanel(){const {cols}=panelOf('Terrain Preferences','terrain'),p=prefs(),c=el('div');cols.append(c);
  slider(c,pw(100),()=>p.range,v=>{p.range=v;},'How far off the land is drawn, the haze beyond');slider(c,pw(101),()=>p.tdetail,v=>{p.tdetail=v;},'How far off the land keeps its pictures (kept)');
  const d=el('div');cols.append(d);radios(d,'Ground Shading',[['normal',pw(108)],['smooth',pw(109)],['none',pw(110)]],()=>p.ttex,v=>{p.ttex=v;});   /* the same three as Graphic Options' Terrain Textures */
  radios(d,'Cloud Detail',[['haze',pw(106)],['full',pw(107)]],()=>p.clouds,v=>{p.clouds=v;});okCancel(cols,()=>savePrefs(p));focusIn(ui.box);}
function objectPanel(){const {cols}=panelOf('Object Preferences','object'),p=prefs(),a=el('div',null,'display:flex;gap:8px;flex-wrap:wrap');cols.append(a);
  slider(a,'Object Detail',()=>p.odetail,v=>{p.odetail=v;},'How near ground objects are drawn in full (kept)');slider(a,'Aircraft Detail',()=>p.adetail,v=>{p.adetail=v;},'How near planes are drawn in full (kept)');
  slider(a,pw(202),()=>p.density,v=>{p.density=v;},'How many ground objects (kept)');
  const c=el('div',null,'display:flex;gap:8px;flex-wrap:wrap');cols.append(c);const oo=[['on',pw(12)],['off',pw(13)]];
  radios(c,pw(206),oo,()=>p.maxdetail,v=>{p.maxdetail=v;});radios(c,'Prop Animation',[['hi',pw(211)],['low',pw(212)]],()=>p.props,v=>{p.props=v;});
  radios(c,pw(203),oo,()=>p.shadows,v=>{p.shadows=v;});radios(c,pw(207),[['faster',pw(12)],['detailed',pw(13)]],()=>p.combat,v=>{p.combat=v;});   /* On is Graphic Options' Faster */okCancel(cols,()=>savePrefs(p));focusIn(ui.box);}
function screenPanel(){const {cols}=panelOf('Screen Resolutions','screen'),p=prefs(),d=el('div');cols.append(d);
  radios(d,pw(104),[['window',pw(111)],['full',pw(112)]],()=>p.screen==='glide'?'full':p.screen,v=>{p.screen=v;});
  radios(d,pw(105),[['512','512x384'],['640','640x480'],['800','800x600'],['1024','1024x768']],()=>p.res,v=>{p.res=v;});
  okCancel(cols,()=>{savePrefs(p);const fs=!!doc.fullscreenElement;try{if(p.screen==='full'&&!fs&&doc.documentElement.requestFullscreen)doc.documentElement.requestFullscreen().catch(()=>{});else if(p.screen==='window'&&fs)doc.exitFullscreen().catch(()=>{});}catch(e){}});focusIn(ui.box);}
function focusIn(b){setTimeout(()=>{const d=b.querySelector('button.def')||b.querySelector('button');if(d)try{d.focus({preventScroll:true});}catch(e){}},0);}
/* our Keys pad: every key of the game's as a button (a phone has no keyboard), with the key it stands for */
function keypad(){build();if(!ui.pad.hidden){ui.pad.hidden=true;return;}ui.pad.innerHTML='';
  const G={view:'Views',cam:'Camera',target:'Targets',plane:'Engine and guns',auto:'Autopilot and time',other:'Other'};
  const head=el('div',null,'display:flex;justify-content:space-between;align-items:center');head.append(el('h4',{textContent:'Keys'}));const x=el('button',{type:'button',textContent:'Close',title:'Put the keys away'});x.dataset.id='kp-close';x.onclick=()=>{ui.pad.hidden=true;};head.append(x);ui.pad.append(head);
  for(const [g,name] of Object.entries(G)){ui.pad.append(el('h4',{textContent:name}));const row=el('div',{className:'g'});
    for(const k of KEYS.filter(k=>k.group===g)){const b=el('button',{type:'button',title:k.tip+' ('+k.key+')'});b.dataset.id='kp-'+k.id;b.append(doc.createTextNode(k.label),el('small',{textContent:k.key}));
      if(g==='cam'){const on=()=>{S.held[k.id]=true;},off=()=>{S.held[k.id]=false;};b.addEventListener('pointerdown',on);for(const ev of ['pointerup','pointercancel','pointerleave'])b.addEventListener(ev,off);}
      else b.onclick=()=>{if(k.id==='menu'||k.id==='prefs')ui.pad.hidden=true;act(k.id);};row.append(b);}ui.pad.append(row);}
  ui.pad.hidden=false;}

/* ---------- targets: the game's E F M N D T L O ---------- */
const SIGHT=3000,FAR=8000;
function planesBy(kind){const F=E.fight(),me=F&&F.planes[0];if(!F||!me)return [];const P=me.p.pos;
  const MB=E.mission()&&E.mission().balloons||[],live=F.planes.filter(q=>q!==me&&!q.dead&&(!q.still||(kind==='tgtengage'||kind==='tgtthreat')&&MB.includes(q)));const top=e=>{let x=e,n=0;while(x.lead&&x.lead!==x&&n++<9)x=x.lead;return x;},mine=top(me);
  let l=kind==='tgtenemy'||kind==='tgtengage'||kind==='tgtthreat'?live.filter(q=>q.side!==me.side):kind==='tgtfriend'?live.filter(q=>q.side===me.side):kind==='tgtform'?live.filter(q=>q.side===me.side&&top(q)===mine):live;
  /* (game, 0x4c57d0) the enemy to engage and the greatest threat, by the program's own sums (rulesets/redbaron/skill.yaml, targets): the
     square of his distance, weighed by two angles: how far off his tail I stand, and how far off my nose he is. To engage, the
     least of both is best (I am behind him, he is ahead); the threat is the other way about (he points at me from behind).
     Only those within so far, and not too high above or too far below; the mission's own target comes before all */
  const TG=(kind==='tgtengage'||kind==='tgtthreat')&&E.skill&&E.skill()&&E.skill().targets;if(TG){const M=E.mission(),V3=E.THREE.Vector3,FT=.3048,up=new V3(0,1,0),own=new Set(M&&(M.recon||[]).concat(M.balloons||[])||[]),inv=me.p.quat.clone().invert(),out=[];
    for(const q of l){const v=q.p.pos.clone().sub(P),d=v.length()/FT,hers=own.has(q);if(d>TG.miles*5280||d<TG.least_feet)continue;if(!hers&&(v.y/FT>=TG.above_feet||v.y/FT<-TG.below_feet))continue;
      const h=new V3(0,0,-1).applyQuaternion(q.p.quat),aspect=Math.atan2(v.x,-v.z)-Math.atan2(h.x,-h.z),b=v.clone().applyQuaternion(inv),bearing=Math.atan2(b.x,-b.z),W=kind==='tgtengage'?TG.engage:TG.threat,f=kind==='tgtengage'?x=>Math.abs(Math.sin(x/2)):x=>Math.abs(Math.cos(x/2));
      let s=d*d*(W*f(aspect)+1)*(W*f(bearing)+1);if(hers)s-=TG.mission*d*d;out.push([s,q]);}
    return out.sort((a,b)=>a[0]-b[0]).map(x=>x[1]);}
  const far=kind==='tgtany'?FAR:SIGHT;l=l.filter(q=>q.p.pos.distanceTo(P)<far);
  const fw=new E.THREE.Vector3(0,0,-1).applyQuaternion(me.p.quat);
  const score=q=>{const d=q.p.pos.distanceTo(P),to=q.p.pos.clone().sub(P).normalize();
    if(kind==='tgtengage')return d*(1.6-fw.dot(to));   /* (ours, without the ruleset) near and ahead */
    if(kind==='tgtthreat'){const his=new E.THREE.Vector3(0,0,-1).applyQuaternion(q.p.quat);return d*(1.6+his.dot(to));}   /* (ours, without the ruleset) near and pointing at me */
    return d;};
  return l.sort((a,b)=>score(a)-score(b));}
function marksNear(){const W=E.world(),me=E.me();if(!W||!me||!W.marks)return [];const out=[];
  for(const m of W.marks){const at=W.t.place(m.lat,m.lon,m.kindNo===0);if(!at)continue;const y=W.t.heightAt(at[0],at[1]);out.push({kind:'mark',name:m.name||'Landmark',pos:new E.THREE.Vector3(at[0],y,at[1])});}
  return out.sort((a,b)=>a.pos.distanceTo(me.pos)-b.pos.distanceTo(me.pos));}
function groundAhead(){const W=E.world(),me=E.me();if(!W||!me||!W.objects||!W.objects.userData.byMark)return null;const fw=new E.THREE.Vector3(0,0,-1).applyQuaternion(me.quat),P=me.pos;let best=null,bd=1e9;
  for(const l of W.objects.userData.byMark.values())for(const o of l){const v=new E.THREE.Vector3(o.x,o.y,o.z),d=v.distanceTo(P);if(d>3000||d<5)continue;const a=fw.dot(v.clone().sub(P).divideScalar(d));if(a<Math.cos(.12))continue;const s=d*(2-a);if(s<bd){bd=s;best={kind:'object',name:'Ground object',pos:v};}}
  return best;}
function target(kind){let list;if(kind==='tgtland')list=marksNear();else if(kind==='tgtground'){const g=groundAhead();list=g?[g]:[];}else list=planesBy(kind);
  if(!list.length){S.target=null;message('No target');return;}
  let i=0;if(S.tkind===kind&&S.target&&(kind==='tgtenemy'||kind==='tgtfriend'||kind==='tgtform'||kind==='tgtany'||kind==='tgtland')){const at=list.findIndex(x=>x===S.target||(x.name===S.target.name&&x.pos&&S.target.pos&&x.pos.distanceTo(S.target.pos)<1));i=at<0?0:(at+1)%list.length;}
  S.target=list[i];S.tkind=kind;const v=E.view();if(v==='cockpit')S.slew=true;
  const p=tpos(),me=E.me();message((S.target.name||'Target')+(p&&me?'  '+Math.round(p.distanceTo(me.pos))+' m':''),2.5);}
function tpos(){const t=S.target;if(!t)return null;if(t.p){if(t.dead)return null;return t.p.pos;}return t.pos||null;}

/* ---------- the autopilots (ours: how the game's own fly was not followed) ---------- */
function steer(me,dir,alt,thr){const T=E.THREE,q=me.quat,inv=q.clone().invert(),l=dir.clone().applyQuaternion(inv),r=new T.Vector3(1,0,0).applyQuaternion(q),u=new T.Vector3(0,1,0).applyQuaternion(q),f=new T.Vector3(0,0,-1).applyQuaternion(q);
  const yawErr=Math.atan2(l.x,-l.z),want=clamp(yawErr*1.4,-1.05,1.05),bank=-Math.atan2(r.y,u.y),vs=f.y*(me.speed||0),vsWant=clamp((alt-me.pos.y)*.06,-7,7);
  const roll=clamp((want-bank)*1.8,-1,1),pitch=clamp((vsWant-vs)*.07+Math.abs(want)*.22,-.8,.9);return {pitch,roll,yaw:0,throttle:thr};}
function autopilot(me,dt){const T=E.THREE,M=E.mission(),F=E.fight();if(!me)return null;
  /* full: a computer pilot has the plane (rbmission.js M.fly; with no mission, the fight's own pilot) */
  if(S.ap==='full'&&F&&F.pilot){if(M&&M.fly&&!M.over)return M.fly(dt);const e=F.planes[0];if(e&&planesBy('tgtengage').length&&!me.onGround){if(e.skill0!==undefined)e.skill=.8;return F.pilot(e,dt);}}
  if(M&&M.autopilot&&S.ap!=='full')M.autopilot(false);const f=new T.Vector3(0,0,-1).applyQuaternion(me.quat);
  /* on the field it waits for his turn, as the flight's other pilots do (rbmission.js) */
  if(me.onGround&&M&&M.onField&&!M.cleared)return {pitch:0,roll:0,yaw:0,throttle:0};
  /* (ours) a take-off: the tail kept down and the wings level at full throttle until the speed is safely over the stall, then away */
  {const gh=E.world().t.heightAt(me.pos.x,me.pos.z),above=me.pos.y-gh,vs=me.vstall||me.vs||25;if(above<60&&(me.speed||0)<vs*1.6){const bank=-Math.atan2(new T.Vector3(1,0,0).applyQuaternion(me.quat).y,new T.Vector3(0,1,0).applyQuaternion(me.quat).y);return {pitch:me.onGround?0:.15,roll:clamp(-bank*1.5,-1,1),yaw:0,throttle:1};}}
  if((S.ap==='nav'||S.ap==='full')&&M&&M.wps&&M.wps.length){if(S.navAt<(M.myLeg|0))S.navAt=M.myLeg|0;let w=M.wps[Math.min(S.navAt,M.wps.length-1)];
    if(w&&Math.hypot(w.x-me.pos.x,w.z-me.pos.z)<500&&S.navAt<M.wps.length-1){S.navAt++;w=M.wps[S.navAt];}
    if(w){const d=new T.Vector3(w.x-me.pos.x,0,w.z-me.pos.z).normalize();return steer(me,d,Math.max(w.y,E.world().t.heightAt(me.pos.x,me.pos.z)+150),.8);}}
  const flat=new T.Vector3(f.x,0,f.z);if(flat.lengthSq()<1e-6)flat.set(0,0,-1);flat.normalize();if(S.holdAlt==null)S.holdAlt=me.pos.y;return steer(me,flat,S.holdAlt,.7);}
function setAp(v){const was=S.ap;S.ap=v;if(v&&!S.engine)act('engine');   /* (game) the autopilot starts the engine */
  S.holdAlt=null;S.navAt=0;if(v)message(say(v==='full'?'apfull':v==='nav'?'apnav':'aplevel'));else{if(was)message(say('apoff'));const M=E.mission();if(M&&M.autopilot)M.autopilot(false);S.tc=1;}}
function enemyNear(){const F=E.fight(),me=F&&F.planes[0];return !!(F&&me&&F.planes.some(q=>q.side!==me.side&&!q.dead&&!q.still&&q.p.pos.distanceTo(me.p.pos)<SIGHT));}

/* ---------- what each key does ---------- */
function act(id){if(!E||!E.flying())return false;const T=E.THREE;
  switch(id){
    case 'cockpit':E.setView('cockpit');S.slew=false;S.target=S.target&&S.target.p?null:S.target;if(root.RabRBPit&&root.RabRBPit.ahead)root.RabRBPit.ahead();break;
    case 'slew':E.setView('cockpit');S.slew=true;break;
    case 'extslew':case 'extcam':case 'chase':case 'targetview':E.setView(id==='chase'?'chase':id);break;
    case 'delayed':E.setView('delayed');S.delayed=1;break;
    case 'flyby':E.setView('flyby');S.flyby=null;break;
    case 'map':S.map=!S.map;break;
    case 'pageb':S.page=Math.max(0,S.page-1);break;case 'pagef':S.page=Math.min(3,S.page+1);break;
    case 'tgtenemy':case 'tgtfriend':case 'tgtform':case 'tgtany':case 'tgtengage':case 'tgtthreat':case 'tgtland':case 'tgtground':target(id);break;
    case 'engine':S.engine=!S.engine;if(E.sound&&E.sound()&&E.sound().engineSwitch)E.sound().engineSwitch(S.engine);break;
    case 'thrup':if(!S.ap)E.setThr(clamp(Math.round((E.thr()+.1)*10)/10,0,1));break;case 'thrdown':if(!S.ap)E.setThr(clamp(Math.round((E.thr()-.1)*10)/10,0,1));break;
    case 'rudl':S.rud=clamp(S.rud+.25,-1,1);break;case 'rudr':S.rud=clamp(S.rud-.25,-1,1);break;case 'rudc':S.rud=0;break;
    case 'bombs':{const M=E.mission();if(M&&!M.over&&M.drop&&M.bombsFull>0){/* missionui.js drops on B itself; here for the Keys pad */if(!S.fromKey)M.drop();}else message('No bombs');break;}
    case 'rockets':fireRocket();break;   /* (game) Le Prieur rockets on the planes that carry them (Acspecs.dat 148: eight on the Nieuports and the Spad VII) */
    case 'unjam':{const F=E.fight(),me=F&&F.planes[0];let any=false;if(me)for(const G of me.guns||[me.belt])if(G&&G.jam>0){G.jam=Math.min(G.jam,.6);any=true;}if(any)message(say('unjammed'));break;}
    case 'apfull':setAp('full');break;case 'aplevel':setAp('level');break;case 'apnav':setAp('nav');break;case 'apoff':setAp(null);break;
    case 'tcup':{if(enemyNear()){message('Enemy planes nearby');S.tc=1;break;}const i=TC.indexOf(S.tc);S.tc=TC[Math.min(TC.length-1,i+1)];break;}
    case 'tcdown':{const i=TC.indexOf(S.tc);S.tc=TC[Math.max(0,i-1)];break;}case 'tcoff':S.tc=1;break;
    case 'transp':S.see=!S.see;seeThrough(S.see);break;case 'fps':S.fps=!S.fps;break;case 'wing':S.wing=!S.wing;break;
    case 'pause':if(S.menu)break;E.setPaused(!E.paused());break;
    case 'bail':{const now=performance.now(),win=S.fromKey?1500:10000;S.bails=S.bails.filter(t=>now-t<win);   /* (ours) the taps on the Keys pad given longer than the key */S.bails.push(now);if(S.bails.length>=3){S.bails=[];bail();}break;}
    case 'menu':{const M=E.mission();if(!S.menu&&M&&M.over&&E.back){E.back();break;}}   /* the debrief up: Escape goes on, as the game's */
      if(S.menu){if(S.menu.kind!=='endflight'||!S.crashSeen)closeBox();}else endMenu();break;
    case 'prefs':prefsMenu();break;
    default:return false;}
  return true;}
/* J three times: the pilot jumps; Red Baron 3D's pilots have no parachutes, so unless he is very lucky it is the end of him (game) */
function bail(){const F=E.fight(),me=E.me();if(!me||me.crashed)return;message('You bailed out',4);me.crashed=true;if(F&&F.planes[0]){F.planes[0].bailed=true;}}
function seeThrough(on){const g=E.pit&&E.pit();const m=E.model&&E.model();for(const G of [g,m])if(G)G.traverse(n=>{if(!n.material)return;for(const M of [].concat(n.material)){if(M.userData.rbSeeWas==null)M.userData.rbSeeWas={t:M.transparent,o:M.opacity};M.transparent=on||M.userData.rbSeeWas.t;M.opacity=on?.35:M.userData.rbSeeWas.o;M.needsUpdate=true;}});}

/* ---------- the keyboard ---------- */
function typing(e){return /INPUT|SELECT|TEXTAREA/.test((e.target&&e.target.tagName)||'');}
function onKey(e){if(!E||!E.flying()||typing(e)||(E.rabOpen&&E.rabOpen()))return;   /* the Rabblings menu open: the keys are its own */if(E.free()&&!S.menu&&e.code!=='Escape')return;   /* Free move (ours): its own keys, and Escape's menu */
  if(E.free()&&!S.menu){e.preventDefault();e.stopImmediatePropagation();endMenu();return;}
  if(ui&&!ui.pad.hidden&&e.code==='Escape'){ui.pad.hidden=true;e.preventDefault();return;}
  if(S.menu){if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(!(S.menu.kind==='endflight'&&S.crashSeen))closeBox();}return;}
  if(e.code==='KeyA'){e.preventDefault();act(e.ctrlKey?'apfull':e.shiftKey?'aplevel':e.altKey?'apnav':'apoff');return;}
  if(e.altKey&&(e.code==='KeyT'||e.code==='KeyF'||e.code==='KeyI')){e.preventDefault();act(e.code==='KeyT'?'transp':e.code==='KeyF'?'fps':'wing');return;}
  if(e.code==='KeyJ'){act('bail');return;}
  if(e.code==='Enter'||e.code==='NumpadEnter'){S.held.stickcam=true;e.preventDefault();return;}   /* (game) Enter held: the stick moves the camera or the slewable view, not the plane */
  if(HOLD[e.code]){S.held[HOLD[e.code]]=true;e.preventDefault();return;}
  const id=BY_CODE[e.code];if(!id||e.metaKey)return;if(e.ctrlKey&&id!=='menu')return;
  if(e.repeat&&!/^thr|^rud/.test(id))return;
  if(e.code==='Tab'||/^F\d+$/.test(e.code)||e.code==='Slash'||e.code==='Escape'||e.code==='Home'||e.code==='End')e.preventDefault();
  if(id==='menu'){e.stopImmediatePropagation();}
  S.fromKey=true;try{act(id);}finally{S.fromKey=false;}}
function offKey(e){if(HOLD[e.code])S.held[HOLD[e.code]]=false;if(e.code==='Enter'||e.code==='NumpadEnter')S.held.stickcam=false;}

/* ---------- each frame ---------- */
/* the rockets (ours, the program's own rule not followed: each R fires one, from the left and right struts in turn; it
   flies on at 110 m/s more than the plane, falling a little, for four seconds; within 7 m of a plane or a balloon it bursts
   as fourteen rounds' worth (the fight's own burst), and on the ground it bursts where it falls) */
function fireRocket(){const me=E&&E.me(),F=E&&E.fight(),T=E&&E.THREE,sc=E&&E.scene&&E.scene();if(!me||!T)return;if(!(S.rockets>0)){message(say('norockets')||'No rockets');return;}
  S.rockets--;S.side^=1;const q=me.quat,f=new T.Vector3(0,0,-1).applyQuaternion(q),r=new T.Vector3(1,0,0).applyQuaternion(q),pos=me.pos.clone().addScaledVector(r,S.side?2.2:-2.2).addScaledVector(f,1.5);
  const vel=f.clone().multiplyScalar((me.speed||40)+110);let mesh=null;if(sc){mesh=new T.Mesh(new T.BoxGeometry(.25,.25,1.6),new T.MeshBasicMaterial({color:0xffd27a}));mesh.position.copy(pos);mesh.quaternion.copy(q);sc.add(mesh);}
  S.rk.push({pos,vel,life:4,mesh});const Snd=E.sound&&E.sound();if(Snd&&Snd.event)Snd.event('rocket_fired',{at:pos});message((S.rockets)+' '+(S.rockets===1?'rocket':'rockets')+' left',1.5);}
function stepRockets(dt){if(!S.rk||!S.rk.length)return;const F=E.fight(),W=E.world(),me0=F&&F.planes[0];
  for(const r of S.rk){r.life-=dt;r.vel.y-=2*dt;r.pos.addScaledVector(r.vel,dt);if(r.mesh)r.mesh.position.copy(r.pos);let boom=false;
    if(F)for(const e of F.planes){if(e===me0||e.dead||!e.p)continue;if(e.p.pos.distanceTo(r.pos)<7+(e.radius||0)){boom=true;break;}}
    const g=W&&W.t&&W.t.heightAt?W.t.heightAt(r.pos.x,r.pos.z):-1e9;if(r.pos.y<=g)boom=true;
    if(boom||r.life<=0){r.life=0;if(boom&&F&&F.burst)F.burst(r.pos,14,7,me0);const Snd=E.sound&&E.sound();if(boom&&Snd&&Snd.event)Snd.event('air_burst',{at:r.pos});if(r.mesh&&r.mesh.parent)r.mesh.parent.remove(r.mesh);}}
  S.rk=S.rk.filter(r=>r.life>0);}
function frame(dt){if(!ui||!E)return;const flying=E.flying()&&!E.free();if(flying&&!(E.paused&&E.paused()))stepRockets(dt*(S.tc||1));
  ui.msg.hidden=!flying;ui.tc.hidden=!(flying&&S.tc>1);ui.tc.textContent=S.tc+'x';
  if(!flying){ui.fps.hidden=ui.wing.hidden=ui.map.hidden=true;return;}
  const now=performance.now();S.frames.push(now);while(S.frames.length&&now-S.frames[0]>1000)S.frames.shift();ui.fps.hidden=!S.fps;if(S.fps)ui.fps.textContent=S.frames.length+' fps';
  if(S.tc>1&&(enemyNear()||!S.ap))S.tc=1;   /* (game) enemies about, or no autopilot, and time runs at its own pace */
  const me=E.me(),F=E.fight();
  /* a crash, or shot down: the end flight menu without Return To Sim, as the game shows it */
  const down=me&&(me.crashed||(F&&F.planes[0]&&F.planes[0].dead));const M=E.mission();
  if(down&&!S.crashSeen){S.crashSeen=true;S.crashAt=now;S.ap=null;S.tc=1;}
  /* from the game's rooms the mission's end goes the game's way, by this menu to the debrief's map and board; elsewhere our debrief box has it */
  const ours=M&&M.over&&!(E.rooms&&E.rooms());
  if(M&&M.over&&!ours&&!S.crashSeen&&S.overSaid!==M){S.overSaid=M;message('Mission over: End Mission in the menu (Escape) for the debrief.',8);}
  if(S.crashSeen&&!S.menu&&now-S.crashAt>2200&&!ours&&!(E.rabOpen&&E.rabOpen())){endMenu(F&&F.planes[0]&&F.planes[0].bailed?'You bailed out.':me&&me.crashed&&!(F&&F.planes[0]&&F.planes[0].lastBy)?'You have crashed.':endWhy('died')||'Killed in action. End the mission?');}
  if(ours&&S.menu&&S.menu.kind==='endflight'&&S.crashSeen)closeBox();
  if(me&&F&&F.planes[0]){const e0=F.planes[0];const j=!!e0.jammed;if(j&&!S.wasJam)message(say('jammed'));S.wasJam=j;}
  ui.wing.hidden=!S.wing;if(S.wing&&me)drawWing(me);
  ui.map.hidden=!S.map;if(S.map)drawMap();
  draw();}
function drawWing(me){const T=E.THREE,c=ui.wing.getContext('2d'),f=new T.Vector3(0,0,-1).applyQuaternion(me.quat),r=new T.Vector3(1,0,0).applyQuaternion(me.quat),u=new T.Vector3(0,1,0).applyQuaternion(me.quat);
  const pitch=Math.asin(clamp(f.y,-1,1)),bank=Math.atan2(r.y,u.y);c.clearRect(0,0,96,44);c.strokeStyle='#fff';c.fillStyle='#fff';c.lineWidth=2;
  /* a line pivoted on its left: climb or dive; a triangle pivoted in its middle: the bank (game) */
  c.beginPath();c.moveTo(6,22);c.lineTo(6+36*Math.cos(pitch),22-36*Math.sin(pitch));c.stroke();c.beginPath();c.arc(6,22,2.5,0,7);c.fill();
  c.save();c.translate(72,24);c.rotate(-bank);c.beginPath();c.moveTo(-18,8);c.lineTo(18,8);c.lineTo(0,-10);c.closePath();c.stroke();c.restore();}
/* the kneeboard map: north up, the landmarks, the flight path in yellow and red, a small yellow plane where he is (ours:
   drawn by us, the game's own kneeboard pictures are not used yet); Home and End turn its pages, nearer and further */
function drawMap(){const W=E.world(),me=E.me(),c=ui.map.getContext('2d'),N=560;if(!W||!me)return;const R=[2500,5000,10000,20000][S.page]||5000,k=N/2/R,cx=me.pos.x,cz=me.pos.z,X=x=>N/2+(x-cx)*k,Y=z=>N/2+(z-cz)*k;
  c.fillStyle='#e8dcb8';c.fillRect(0,0,N,N);c.strokeStyle='#cbb98c';c.lineWidth=1;for(let i=-10;i<=10;i++){const g=Math.round(cx/1000)*1000+i*1000*Math.max(1,R/5000);c.beginPath();c.moveTo(X(g),0);c.lineTo(X(g),N);c.stroke();const h=Math.round(cz/1000)*1000+i*1000*Math.max(1,R/5000);c.beginPath();c.moveTo(0,Y(h));c.lineTo(N,Y(h));c.stroke();}
  c.font='12px "Times New Roman",serif';for(const m of (W.marks||[])){const at=W.t.place(m.lat,m.lon,m.kindNo===0);if(!at)continue;const x=X(at[0]),y=Y(at[1]);if(x<-20||y<-20||x>N+20||y>N+20)continue;c.fillStyle='#5a3a1a';c.fillRect(x-3,y-3,6,6);if(m.name){c.fillStyle='#3a2410';c.fillText(m.name,x+5,y-4);}}
  const M=E.mission();if(M&&M.wps&&M.wps.length){c.lineWidth=3;c.strokeStyle='#c8a010';c.beginPath();M.wps.forEach((w,i)=>{if(i)c.lineTo(X(w.x),Y(w.z));else c.moveTo(X(w.x),Y(w.z));});c.stroke();c.fillStyle='#a01010';for(const w of M.wps){c.beginPath();c.arc(X(w.x),Y(w.z),4,0,7);c.fill();}}
  const f=new E.THREE.Vector3(0,0,-1).applyQuaternion(me.quat),a=Math.atan2(f.x,-f.z);c.save();c.translate(N/2,N/2);c.rotate(a);c.fillStyle='#f0c000';c.strokeStyle='#000';c.beginPath();c.moveTo(0,-10);c.lineTo(7,8);c.lineTo(0,4);c.lineTo(-7,8);c.closePath();c.fill();c.stroke();c.restore();
  c.fillStyle='#3a2410';c.font='bold 14px "Times New Roman",serif';c.fillText('N',N/2-5,16);c.font='12px "Times New Roman",serif';c.fillText((R*2/1000)+' km across  (Home / End)',8,N-8);}

/* ---------- the stick as flown ---------- */
/* (game) with Enter held, or the joystick's button 2, the stick moves the camera outside (F3 to F8) or the slewable view in
   the cockpit instead of the plane's controls; the controls are left where they are. A gamepad's second button is ours */
const padButton2=()=>{if(root.RabSticks){const J=root.RabSticks.read();return !!(J.pad&&J.held&&J.held.slew);}   /* the Stick setup's Look button: a stick's button 2, a gamepad's B (ui/sticks.js) */
  const ps=typeof navigator!=='undefined'&&navigator.getGamepads?navigator.getGamepads():[];for(const p of ps)if(p&&p.mapping==='standard'&&p.buttons[1]&&p.buttons[1].pressed)return true;return false;};
function stickCam(inp,dt){const v=E.view(),x=inp.roll||0,y=inp.pitch||0;S.stickcam=true;
  if(v==='cockpit'){const L=root.RabRBPit&&root.RabRBPit.look;if(L){L.quick=null;L.ty=clamp(L.ty-x*2.2*dt,-Math.PI,Math.PI);L.tp=clamp(L.tp+y*1.4*dt,-.7,1.4);}S.slew=true;}
  else{S.cam.yaw-=x*1.4*dt;S.cam.pitch=clamp(S.cam.pitch+y*1.2*dt,-1.4,1.4);}
  return Object.assign({},inp,{pitch:S.lastIn?S.lastIn.pitch:0,roll:S.lastIn?S.lastIn.roll:0});}
function input(inp,dt){if(!E)return inp;const me=E.me();
  if(S.held.stickcam||padButton2()){inp=stickCam(inp,dt);}else{S.stickcam=false;S.lastIn={pitch:inp.pitch||0,roll:inp.roll||0};}
  if(S.ap&&me&&!me.crashed){const a=autopilot(me,dt);if(a){if(a.throttle!=null)E.setThr(a.throttle);return Object.assign({},inp,a,{throttle:S.engine?a.throttle:0});}}
  const o=Object.assign({},inp);o.yaw=clamp((o.yaw||0)+S.rud,-1,1);if(!S.engine)o.throttle=0;return o;}
const scale=()=>S.tc;

/* ---------- the external views and the camera keys ---------- */
function camera(view,o){const T=E.THREE,me=o.me,cam=o.camera,dt=o.dt,H=o.heightAt,C=S.cam;if(!me)return false;
  const sp=1.4*dt;if(S.held.camleft)C.yaw+=sp;if(S.held.camright)C.yaw-=sp;if(S.held.camup)C.pitch=clamp(C.pitch+sp,-1.4,1.4);if(S.held.camdown)C.pitch=clamp(C.pitch-sp,-1.4,1.4);
  if(S.held.zoomin)C.dist=Math.max(5,C.dist*(1-dt*1.2));if(S.held.zoomout)C.dist=Math.min(600,C.dist*(1+dt*1.2));
  if(o.drag){C.yaw-=o.drag[0]*.006;C.pitch=clamp(C.pitch+o.drag[1]*.005,-1.4,1.4);}
  const floor=()=>{const g=H(cam.position.x,cam.position.z)+2;if(cam.position.y<g)cam.position.y=g;};
  const fw=new T.Vector3(0,0,-1).applyQuaternion(me.quat),heading=Math.atan2(-fw.x,-fw.z);
  const orbit=(yaw,pitch,dist,at)=>new T.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(dist).add(at);
  const tp=tpos();
  if(view==='chase'){/* F5, the default outside: behind, the camera keys swing it about */const want=orbit(heading+C.yaw,C.pitch,C.dist,me.pos);cam.position.lerp(want,1-Math.pow(.02,dt));floor();cam.lookAt(me.pos);return true;}
  if(view==='delayed'){/* F6: from the plane, drawing back to the chase distance */S.delayed=Math.max(0,S.delayed-dt*.45);const want=orbit(heading+C.yaw,C.pitch,C.dist*(1-S.delayed*.95),me.pos);cam.position.lerp(want,1-Math.pow(.25,dt));floor();cam.lookAt(me.pos);return true;}
  if(view==='extcam'){/* F4: the camera keeps its own bearing round the plane, moved by the keys or a drag */cam.position.copy(orbit(C.yaw,C.pitch,C.dist,me.pos));floor();cam.lookAt(tp&&S.target?tp:me.pos);if(tp&&S.target)cam.position.copy(orbit(C.yaw,C.pitch,C.dist,me.pos));return true;}
  if(view==='extslew'){/* F3: on the plane, facing its focus (the target), the camera snapping back to it */const d=tp?tp.clone().sub(me.pos).normalize():fw.clone();const want=me.pos.clone().addScaledVector(d,-C.dist).add(new T.Vector3(0,C.dist*.25,0));cam.position.lerp(want,1-Math.pow(.01,dt));floor();cam.lookAt(tp?tp:me.pos.clone().addScaledVector(fw,50));return true;}
  if(view==='flyby'){/* F7: the camera set down in his path; he flies past; set again further on */if(!S.flyby||S.flyby.distanceTo(me.pos)>Math.max(500,(me.speed||40)*9)){S.flyby=me.pos.clone().addScaledVector(fw,Math.max(160,(me.speed||40)*4)).add(new T.Vector3(fw.z*25,8,-fw.x*25));}
    cam.position.copy(S.flyby);floor();cam.lookAt(me.pos);return true;}
  if(view==='targetview'){/* F8: the target in the foreground, the camera looking past it at his plane */if(!tp){cam.position.lerp(orbit(heading,C.pitch,C.dist,me.pos),1-Math.pow(.02,dt));floor();cam.lookAt(me.pos);return true;}
    const d=tp.clone().sub(me.pos).normalize();cam.position.copy(tp).addScaledVector(d,22).add(new T.Vector3(0,5,0));floor();cam.lookAt(me.pos);return true;}
  return false;}

/* ---------- set up ---------- */
function attach(env){E=env;if(!doc)return;build();
  addEventListener('keydown',onKey,true);addEventListener('keyup',offKey,true);addEventListener('blur',()=>{for(const k in S.held)S.held[k]=false;});
  /* the right mouse button: the in-flight preferences, as the game's */
  /* a touch screen has no Escape and no right mouse button: Menu is the End Flight menu, held it is the in-flight preferences; Keys the Keys pad */
  const mb=doc.getElementById('rbmenub');if(mb){let t=0,held=false;mb.addEventListener('pointerdown',e=>{e.preventDefault();held=false;clearTimeout(t);t=setTimeout(()=>{held=true;if(E.flying()&&!E.free()){if(S.menu)closeBox();ui.pad.hidden=true;prefsMenu();}},550);});
    for(const ev of ['pointerup','pointercancel','pointerleave'])mb.addEventListener(ev,()=>clearTimeout(t));mb.addEventListener('contextmenu',e=>e.preventDefault());
    mb.addEventListener('click',e=>{e.stopPropagation();if(held){held=false;return;}if(!E.flying())return;ui.pad.hidden=true;if(S.menu){if(!(S.menu.kind==='endflight'&&S.crashSeen))closeBox();}else endMenu();});}
  const kb=doc.getElementById('rbkeysb');if(kb)kb.addEventListener('click',e=>{e.stopPropagation();if(E.flying()&&!E.free()){if(S.menu)closeBox();keypad();}});
  const cv=doc.getElementById('view');if(cv)cv.addEventListener('contextmenu',e=>{if(!E.flying()||E.free())return;e.preventDefault();if(!S.menu)prefsMenu();});
  if(root.RabRBPit)root.RabRBPit.padlock=()=>S.slew&&E.view()==='cockpit'?tpos():null;}
function begin(o={}){strings();S.rockets=o.rockets|0;S.rk=S.rk||[];for(const r of S.rk)if(r.mesh&&r.mesh.parent)r.mesh.parent.remove(r.mesh);S.rk=[];S.side=0;S.tc=1;S.ap=null;S.rud=0;S.target=null;S.tkind=null;S.slew=false;S.map=false;S.flyby=null;S.delayed=0;S.crashSeen=false;S.bails=[];S.msgs=[];S.held={};S.wasJam=false;
  if(S.see){S.see=false;}closeBox();if(ui)ui.pad.hidden=true;S.engine=!o.onField;   /* (game) on the field he sits with the engine off: Tab starts it */
  apply(prefs());}
/* (game, 0x52fd41) his turn to take off: "You can take off now" */
function cleared(){message(say('takeoff'),6);}
/* (game) down on his field and stopped: "You have landed. Do you wish to end the mission?" */
function landed(){if(!S.menu)endMenu();}
/* (game, 0x4ac422) and his turn to land: "You are cleared to land" */
function landNow(){message(say('land'),6);}
function end(){closeBox();for(const r of S.rk||[])if(r.mesh&&r.mesh.parent)r.mesh.parent.remove(r.mesh);S.rk=[];if(ui){ui.pad.hidden=true;ui.map.hidden=ui.wing.hidden=ui.fps.hidden=ui.tc.hidden=true;ui.msg.hidden=true;}S.tc=1;S.ap=null;S.map=false;}
const api={KEYS,BY_CODE,attach,begin,end,act,input,scale,camera,frame,keypad,endMenu,prefsMenu,closeMenu:closeBox,prefs,message,cleared,landNow,landed,
  get state(){return {rockets:S.rockets|0,rocketsFlying:(S.rk||[]).length,stickcam:!!S.stickcam,tc:S.tc,ap:S.ap,rudder:S.rud,engine:S.engine,target:S.target?(S.target.name||'target'):null,targetKind:S.tkind,slew:!!S.slew,view:E?E.view():null,menu:S.menu?S.menu.kind:null,map:S.map,page:S.page,fps:S.fps,wing:S.wing,see:S.see,cam:Object.assign({},S.cam),thr:E?E.thr():null};},
  get flying(){return !!(E&&E.flying());}};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBKeys=api;
})(typeof window!=='undefined'?window:globalThis);
