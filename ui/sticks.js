/* Rabblings Engine: joysticks, HOTAS sets and gamepads, set up once for every game. Our own code.
   A browser only says "a pad with these axes and buttons", and a stick and throttle set reports its levers in whatever
   order its maker chose. So each device gets a layout: a ready-made one (input/sticks.yaml: gamepads, the Thrustmaster
   T.Flight family and the Neo, T.16000M, TCA, TWCS, X52, X56, Extreme 3D Pro, pedals, any joystick, any stick and
   throttle), picked by itself from the device's name and always changeable; then anything changed by moving or pressing
   the control wanted; saved under a name of the player's own; exported and imported as a small file to share. Each device
   keeps its own, in the engine's settings, by its name, the same in every game. Several devices at once (a stick, a
   throttle, pedals): each does what its own layout says, all together.

   Two kinds of layout:
     gamepad  the browser's standard layout (Xbox, PlayStation): left stick pitch and roll, the right stick the game's
              (rudder or looking about), the triggers the throttle, the d-pad looking about or the game's buttons, A fire.
     flight   a joystick, a throttle, pedals: the stick roll and pitch, the twist or rocker the rudder, the throttle lever
              (where it stands, 0..1), the trigger fire, the hat looking about, other buttons as the layout says. Nothing
              else in the engine reads a flight device's levers: no "right stick" look, no d-pad of buttons 12 to 15.

     RabSticks.read() -> {pitch, roll, yaw, throttle (0..1 or null: no lever), thrRate (-1..1: triggers or throttle
                          buttons), fire, held: {slew, view, ...}, hat: {x, y, name} or null, look: {x, y} (a gamepad's free
                          right stick, else 0), buttons, pad (the device last used), std (it is a gamepad), profile}
     RabSticks.game({rudder:'shoulders'|'stick', hat})  this game's gamepad rudder: LB/RB, or the right stick's x (default);
                          hat true: the hat (a gamepad's d-pad) looks about, so its buttons do nothing else
     RabSticks.keys({view:'KeyC', menu:'Escape', ...})  the game's keys for the buttons: pressing one presses its key
     RabSticks.claimed(pad) -> {axes:Set, buttons:Set}   what this device's layout uses: never read by anything else
     RabSticks.feel({firing, hp})   each frame in the air: Rumble (off unless the player turns it on) for guns and hits
     RabSticks.open(step)  the Stick panel (step true: start the step-by-step assigning)
     RabSticks.button(bar, title)   a Stick button in a page's button bar that opens the panel */
(function(root){
'use strict';
const ACTIONS=[['roll','Roll','The stick left and right'],['pitch','Pitch','The stick forward and back'],['yaw','Rudder','The twist, the pedals or the rocker'],
               ['throttle','Throttle','The throttle lever']];
const BUTTONS=[['fire','Fire','The trigger'],['slew','Look','Held: the stick looks about (or moves the outside camera) instead of flying'],['view','View','Next view'],['target','Target','Next target'],
               ['zoom','Zoom','Held: the outside camera closer'],['fire2','Weapon 2','Bombs, rockets or missiles'],['arms','Next weapon','Change the weapon'],['gear','Gear','Wheels up or down'],['flaps','Flaps','Flaps up or down'],
               ['thrup','Throttle +','Held: more throttle (a stick with no throttle lever)'],['thrdown','Throttle -','Held: less throttle'],
               ['pause','Pause','Pause the game'],['menu','Menu','The game\'s own menu'],['rabmenu','Rabblings','The Rabblings menu']];
/* ---------- the ready-made layouts: input/sticks.yaml, with this copy for pages opened from disk (tests/sticks.js keeps them the same) ---------- */
const BUILTIN=/*PRESETS*/[{"id":"xbox","name":"Xbox gamepad","kind":"gamepad","match":"xbox|xinput|045e","standard":true,"axes":{"roll":0,"pitch":1,"yaw":2},"hat":"buttons","buttons":{"fire":0,"slew":1,"target":2,"view":3,"arms":4,"rabmenu":8,"menu":9,"zoom":10,"fire2":11,"gear":12,"flaps":13,"pause":14},"note":"Left stick flies, right stick the rudder or looking about (each game says), the triggers the throttle, A fires."},{"id":"playstation","name":"PlayStation gamepad","kind":"gamepad","match":"playstation|dualshock|dualsense|wireless controller|054c","standard":true,"axes":{"roll":0,"pitch":1,"yaw":2},"hat":"buttons","buttons":{"fire":0,"slew":1,"target":2,"view":3,"arms":4,"rabmenu":8,"menu":9,"zoom":10,"fire2":11,"gear":12,"flaps":13,"pause":14},"note":"Left stick flies, right stick the rudder or looking about (each game says), L2 and R2 the throttle, Cross fires."},{"id":"gamepad","name":"Gamepad (any)","kind":"gamepad","match":"","standard":true,"axes":{"roll":0,"pitch":1,"yaw":2},"hat":"buttons","buttons":{"fire":0,"slew":1,"target":2,"view":3,"arms":4,"rabmenu":8,"menu":9,"zoom":10,"fire2":11,"gear":12,"flaps":13,"pause":14}},{"id":"pedals","name":"Rudder pedals","kind":"flight","match":"pedal|rudder|tfrp|t-rudder","axes":{"wide":{"yaw":5},"tight":{"yaw":2}},"buttons":{}},{"id":"twcs","name":"Thrustmaster TWCS throttle","kind":"flight","match":"twcs|tca quadrant|throttle quadrant","axes":{"wide":{"throttle":2,"rocker":5},"tight":{"throttle":2,"rocker":3}},"reverse":["throttle"],"buttons":{"fire2":0,"arms":1,"gear":2,"flaps":3},"note":"A throttle on its own: pair it with a stick."},{"id":"tflight-neo","unsure":true,"name":"Thrustmaster T.Flight Hotas Neo","kind":"flight","match":"hotas ?neo|t\\.? ?flight.*neo|neo.*(hotas|t\\.? ?flight)|wings of theve","standard":false,"xbox":"tflight-xbox","axes":{"wide":{"roll":0,"pitch":1,"throttle":2,"yaw":5,"rocker":6,"hat":9},"tight":{"roll":0,"pitch":1,"throttle":2,"yaw":3,"rocker":4}},"reverse":["throttle"],"buttons":{"fire":0,"slew":1,"view":2,"target":3,"zoom":4,"pause":5,"fire2":6,"gear":7,"rabmenu":8,"menu":9,"flaps":10,"arms":11},"note":"As the T.Flight Hotas One (nothing published for the Neo yet): check with Step by step."},{"id":"tflight","name":"Thrustmaster T.Flight Hotas (X, 4, One, Combat Wings)","kind":"flight","match":"t\\.? ?flight|hotas ?(x|4|one)\\b|combat wings|thrustmaster hotas","standard":false,"xbox":"tflight-xbox","axes":{"wide":{"roll":0,"pitch":1,"throttle":2,"yaw":5,"rocker":6,"hat":9},"tight":{"roll":0,"pitch":1,"throttle":2,"yaw":3,"rocker":4}},"reverse":["throttle"],"buttons":{"fire":0,"slew":1,"view":2,"target":3,"zoom":4,"pause":5,"fire2":6,"gear":7,"rabmenu":8,"menu":9,"flaps":10,"arms":11}},{"id":"tflight-xbox","name":"Thrustmaster T.Flight, Xbox mode","kind":"flight","match":"","standard":true,"axes":{"roll":0,"pitch":1,"yaw":2,"throttle":3},"hat":"buttons","buttons":{"fire":0,"slew":1,"target":2,"view":3,"arms":4,"fire2":5,"rabmenu":8,"menu":9,"zoom":10,"gear":11},"note":"A guess: with no PC driver the stick shows as an Xbox pad. Check with Step by step."},{"id":"t16000m","name":"Thrustmaster T.16000M","kind":"flight","match":"t\\.? ?16000|044f.*b10a","axes":{"wide":{"roll":0,"pitch":1,"yaw":5,"throttle":6,"hat":9},"tight":{"roll":0,"pitch":1,"yaw":2,"throttle":3}},"reverse":["throttle"],"buttons":{"fire":0,"slew":1,"view":2,"target":3,"zoom":4,"pause":5,"fire2":6,"gear":7,"rabmenu":8,"menu":9,"flaps":10,"arms":11},"note":"The throttle is the wheel on the base; a TWCS throttle is its own device (its own layout) and takes over when moved."},{"id":"tca","name":"Thrustmaster TCA Sidestick","kind":"flight","match":"\\btca\\b|sidestick|airbus","axes":{"wide":{"roll":0,"pitch":1,"yaw":5,"throttle":6,"hat":9},"tight":{"roll":0,"pitch":1,"yaw":2,"throttle":3}},"reverse":["throttle"],"buttons":{"fire":0,"slew":1,"view":2,"target":3,"zoom":4,"pause":5,"fire2":6,"gear":7,"rabmenu":8,"menu":9,"flaps":10,"arms":11}},{"id":"x52","name":"Logitech / Saitek X52","kind":"flight","match":"x-?52","axes":{"wide":{"roll":0,"pitch":1,"throttle":2,"yaw":5,"hat":9},"tight":{"roll":0,"pitch":1,"throttle":2,"yaw":5}},"reverse":["throttle"],"buttons":{"fire":0,"fire2":1,"view":2,"target":3,"slew":4,"zoom":5,"arms":6,"gear":7,"flaps":8,"pause":9,"menu":10,"rabmenu":11}},{"id":"x56-stick","name":"Logitech / Saitek X56 stick","kind":"flight","match":"x-?56.*stick","axes":{"wide":{"roll":0,"pitch":1,"yaw":5,"hat":9},"tight":{"roll":0,"pitch":1,"yaw":2}},"buttons":{"fire":0,"fire2":1,"view":2,"target":3,"slew":4,"zoom":5}},{"id":"x56-throttle","name":"Logitech / Saitek X56 throttle","kind":"flight","match":"x-?56.*throttle","axes":{"wide":{"throttle":0},"tight":{"throttle":0}},"reverse":["throttle"],"buttons":{"arms":0,"gear":1,"flaps":2,"pause":3,"menu":4,"rabmenu":5},"note":"The left lever is the throttle."},{"id":"extreme3d","name":"Logitech Extreme 3D Pro","kind":"flight","match":"extreme 3d|046d.*c215","axes":{"wide":{"roll":0,"pitch":1,"yaw":5,"throttle":6,"hat":9},"tight":{"roll":0,"pitch":1,"yaw":2,"throttle":3}},"reverse":["throttle"],"buttons":{"fire":0,"slew":1,"view":2,"target":3,"zoom":4,"pause":5,"fire2":6,"gear":7,"rabmenu":8,"menu":9,"flaps":10,"arms":11}},{"id":"joystick","name":"Joystick (no throttle lever)","kind":"flight","match":"","axes":{"wide":{"roll":0,"pitch":1,"yaw":5,"hat":9},"tight":{"roll":0,"pitch":1,"yaw":2}},"buttons":{"fire":0,"slew":1,"view":2,"target":3,"thrup":4,"thrdown":5,"fire2":6,"gear":7,"rabmenu":8,"menu":9,"pause":10,"arms":11},"note":"Buttons 5 and 6 (held) are the throttle."},{"id":"hotas","name":"Stick and throttle (any)","kind":"flight","match":"","axes":{"wide":{"roll":0,"pitch":1,"throttle":2,"yaw":5,"rocker":6,"hat":9},"tight":{"roll":0,"pitch":1,"throttle":2,"yaw":3}},"reverse":["throttle"],"buttons":{"fire":0,"slew":1,"view":2,"target":3,"zoom":4,"pause":5,"fire2":6,"gear":7,"rabmenu":8,"menu":9,"flaps":10,"arms":11},"learn":true,"note":"Not a stick we know: move each lever when asked (Step by step)."}]/*END*/;
let PRESETS=BUILTIN;const YAML_V='20261230s3';   /* bumped with input/sticks.yaml */
const TM_RE=/thrustmaster|044f|t\.? ?flight|t\.? ?16000|twcs|\btca\b/i;   /* Thrustmaster: some levers want its PC driver */
let KEEP_=null;const KEEPf=()=>KEEP_||(KEEP_=root.RabOptions&&root.RabOptions.store?root.RabOptions.store('sticks'):null);   /* looked up late: options.js may load after this file */
const offIds=()=>root.__rabDevOff||[];   /* devices the player switched Off in the Input test (ui/inputdebug.js) */
const pads=()=>{try{return [...(root.navigator&&root.navigator.getGamepads?root.navigator.getGamepads():[])].filter(p=>p&&p.connected!==false&&!offIds().includes(p.id));}catch(e){return [];}};
const key=p=>(p.id||'pad').slice(0,80);
const isHatRest=v=>Math.abs(v)>1.05;   /* a hat read as an axis rests outside -1..1 (3.29 in Chrome) */
const presetById=id=>PRESETS.find(q=>q.id===id)||null;
const fits=(q,p)=>q.standard===undefined||q.standard===null||!!q.standard===(p.mapping==='standard');
/* the layout a device gets by itself: the first whose words are in its name; else any gamepad, or any stick and throttle */
function autoPreset(p){const id=p.id||'',std=p.mapping==='standard';
  for(const q of PRESETS){if(!q.match)continue;let re;try{re=new RegExp(q.match,'i');}catch(e){continue;}if(!re.test(id))continue;
    if(fits(q,p))return q;if(std&&q.xbox&&presetById(q.xbox))return presetById(q.xbox);}
  return presetById(std?'gamepad':p.axes.length<3?'joystick':'hotas')||PRESETS[0];}
const autoProfile=p=>autoPreset(p).kind;
const blankBtn=()=>{const b={};for(const [k] of BUTTONS)b[k]=-1;return b;};
/* a device set up from a layout (a ready-made one, or the player's own): its levers, hat, buttons, and its own calibration */
function build(p,q,own){const n=p.axes.length,nb=p.buttons.length,flat=!own&&q.axes&&!q.axes.wide&&!q.axes.tight;
  const lay=own?null:flat?q.axes:(n>=10&&q.axes.wide)?q.axes.wide:(q.axes.tight||q.axes.wide||{});
  const c={preset:own?(q.base||''):q.id,own:own?q.name:'',kind:q.kind==='gamepad'?'gamepad':'flight',chosen:false,axes:{roll:[],pitch:[],yaw:[],throttle:[]},hat:null,btn:blankBtn(),
    dead:q.dead!=null?q.dead:.08,curve:q.curve!=null?q.curve:.3,centre:new Array(n).fill(0),lo:new Array(n).fill(-1),hi:new Array(n).fill(1),learn:!own&&!!q.learn};
  const rest=p.axes.slice(),hatAx=(lay&&lay.hat!=null&&lay.hat<n)?lay.hat:(!own&&c.kind==='flight'&&!flat?rest.findIndex(isHatRest):-1);
  if(own){for(const a in c.axes)c.axes[a]=((q.axes||{})[a]||[]).filter(s=>s.i<n).map(s=>({i:s.i,rev:!!s.rev,u:true}));c.hat=q.hat?JSON.parse(JSON.stringify(q.hat)):null;}
  else{const rev=q.reverse||[];
    for(const a of ['roll','pitch','yaw','throttle','rocker']){let v=lay[a];if(v==null)continue;if(!Array.isArray(v))v=[v];
      for(const i of v){if(i<0||i>=n||i===hatAx)continue;const r=rest[i]||0;
        if(a!=='throttle'&&!flat&&Math.abs(r)>.5)continue;   /* a centred lever never rests at an end: that one is something else (a throttle), so not read */
        if(isHatRest(r))continue;c.axes[a==='rocker'?'yaw':a].push(a==='rocker'?{i,rev:rev.includes(a),g:true}:{i,rev:rev.includes(a)});}}
    c.hat=q.hat==='buttons'?{buttons:[12,13,14,15]}:Array.isArray(q.hat)?{buttons:q.hat.slice(0,4)}:hatAx>=0?{axis:hatAx}:null;}
  const B=q.buttons||{};for(const k in B)if(k in c.btn)c.btn[k]=B[k]>=0&&B[k]<nb?B[k]:-1;
  if(c.hat&&c.hat.axis!=null&&c.hat.axis>=n)c.hat=null;return c;}
const fresh=(p,id)=>build(p,id&&id!=='auto'&&presetById(id)?presetById(id):autoPreset(p));
/* ---------- kept: each device's setup, the player's own named layouts, and the options ---------- */
let SET=null;
function load(){if(SET)return SET;try{const K=KEEPf();SET=K?JSON.parse(K.get('devices','{}')):{};}catch(e){SET={};}if(!SET.__layouts)SET.__layouts={};if(!SET.__opts)SET.__opts={rumble:false};return SET;}
function save(){const K=KEEPf();if(K)try{K.set('devices',JSON.stringify(SET));}catch(e){}}
/* the same stick under another name (another browser, a driver put in or taken out): found by its maker's and model's numbers */
const vidpid=id=>{const m=/vendor:\s*([0-9a-f]{4})\s*product:\s*([0-9a-f]{4})/i.exec(id||'')||/^([0-9a-f]{1,4})-([0-9a-f]{1,4})-/i.exec(id||'');return m?m[1].toLowerCase().padStart(4,'0')+':'+m[2].toLowerCase().padStart(4,'0'):null;};
function cfg(p){const S=load(),k=key(p);
  if(!S[k]){const vp=vidpid(p.id);const twin=vp&&Object.keys(S).find(o=>!o.startsWith('__')&&vidpid(o)===vp&&S[o]&&S[o].chosen);
    if(twin){S[k]=JSON.parse(JSON.stringify(S[twin]));save();}}
  if(!S[k]||!S[k].axes||!Array.isArray(S[k].axes.roll))S[k]=fresh(p);const c=S[k];
  mend(p,c);
  if(c.levers&&!LEVERS[k]&&keepLevers(p))LEVERS[k]=new Set(c.levers);   /* the levers found before, kept: a page reload or a new mission does not forget them */   /* a setting kept by the older Stick panel is set up afresh */
  for(const a of ['centre','lo','hi'])while(c[a].length<p.axes.length)c[a].push(a==='centre'?0:a==='lo'?-1:1);if(!c.btn)c.btn=blankBtn();return c;}
/* a flight stick's setup with no throttle at all, though its ready-made layout has one and nobody pressed Clear: an earlier setup
   lost it (kept from before), so the layout's lever is put back where nothing else has taken that axis */
function mend(p,c){if(c.kind!=='flight'||c.noThr||c.noPresetThr||!c.axes||!c.axes.throttle||c.axes.throttle.length)return;const q=presetById(c.preset);if(!q||!q.axes)return;
  const f=build(p,q);if(!f.axes.throttle||!f.axes.throttle.length){c.noPresetThr=true;return;}   /* a layout with no throttle lever (a plain joystick, pedals): nothing to mend */for(const s of f.axes.throttle)if(!Object.keys(c.axes).some(n=>c.axes[n].some(x=>x.i===s.i))&&!(c.hat&&c.hat.axis===s.i))c.axes.throttle.push(s);}
const profile=p=>cfg(p).kind;
/* the player picks a layout: 'auto', a ready-made one's id, or 'own:<name>' */
function choose(p,id){const S=load(),k=key(p);let c;
  if(id&&id.startsWith('own:')){const L=S.__layouts[id.slice(4)];if(!L)return cfg(p);c=build(p,L,true);c.chosen=true;}
  else{c=fresh(p,id);c.chosen=!!id&&id!=='auto';}
  if(c.chosen&&c.kind==='gamepad')delete LEVERS[k];else if(S[k]&&S[k].levers&&!c.chosen)c.levers=S[k].levers;   /* a gamepad layout picked by hand: the player says it has no lever */
  S[k]=c;delete travel[k];save();return c;}
/* the plain three-way choice (the Rabblings menu): auto, a gamepad, a flight stick */
function setProfile(p,prof){const a=autoPreset(p);if(prof==='gamepad')return choose(p,a.kind==='gamepad'?a.id:'gamepad');if(prof==='flight')return choose(p,a.kind==='flight'?a.id:p.mapping==='standard'?'tflight-xbox':'hotas');return choose(p,'auto');}
function choices(p){const L=load().__layouts,a=autoPreset(p);
  return [{id:'auto',label:'Auto: '+a.name}].concat(PRESETS.map(q=>({id:q.id,label:q.name,kind:q.kind})),Object.keys(L).sort().map(n=>({id:'own:'+n,label:'Mine: '+n,kind:L[n].kind})));}
const choiceOf=c=>c.own?'own:'+c.own:c.chosen?c.preset:'auto';
/* a layout as a small file to share: no calibration (that is the device's own) */
function exportLayout(p,name){const c=cfg(p);const ax={};for(const a in c.axes)ax[a]=c.axes[a].map(s=>({i:s.i,rev:!!s.rev}));
  return {rabsticks:1,name:name||c.own||((presetById(c.preset)||{}).name||'Layout'),kind:c.kind,base:c.preset,device:key(p).replace(/\(.*?\)/g,'').trim(),axes:ax,hat:c.hat,buttons:Object.assign({},c.btn),dead:c.dead,curve:c.curve};}
function checkLayout(L){if(!L||L.rabsticks!==1||typeof L.name!=='string'||!L.name.trim())throw new Error('Not a Rabblings stick layout');
  const n=x=>Number.isInteger(x)&&x>=0&&x<64;const out={rabsticks:1,name:L.name.trim().slice(0,40),kind:L.kind==='gamepad'?'gamepad':'flight',base:String(L.base||'').slice(0,40),axes:{},hat:null,buttons:{},dead:+L.dead>=0&&+L.dead<=.5?+L.dead:.08,curve:+L.curve>=0&&+L.curve<=1?+L.curve:.3};
  for(const a of ['roll','pitch','yaw','throttle'])out.axes[a]=(Array.isArray((L.axes||{})[a])?L.axes[a]:[]).filter(s=>s&&n(s.i)).map(s=>({i:s.i,rev:!!s.rev}));
  if(L.hat&&n(L.hat.axis))out.hat={axis:L.hat.axis};else if(L.hat&&Array.isArray(L.hat.buttons)&&L.hat.buttons.length===4&&L.hat.buttons.every(n))out.hat={buttons:L.hat.buttons.slice()};
  for(const [k] of BUTTONS){const v=(L.buttons||{})[k];out.buttons[k]=n(v)?v:-1;}return out;}
function saveAs(p,name){name=String(name||'').trim().slice(0,40);if(!name)return null;const S=load(),L=exportLayout(p,name);S.__layouts[name]=L;const c=cfg(p);c.own=name;c.chosen=true;save();return L;}
function importLayout(p,obj){const L=checkLayout(typeof obj==='string'?JSON.parse(obj):obj);const S=load();S.__layouts[L.name]=L;save();if(p)choose(p,'own:'+L.name);return L;}
/* a "gamepad" that is really a stick: without Thrustmaster's PC driver a T.Flight shows as "Xbox 360 Controller (XInput
   STANDARD GAMEPAD)", its throttle one of the sticks. A thumbstick springs back to the middle; a lever stays where it is put.
   An axis that rests at an end when first seen, or stays still away from the middle for three seconds without the least
   tremble, is a lever: never read as a stick or for looking, and the player is offered the flight stick layout once */
const LEVERS={},still={},FIRST={},peak={},spring={};   /* FIRST: each device's axes when first seen */
function leversOf(p){if(!LEVERS[key(p)])cfg(p);return LEVERS[key(p)]||null;}
function watchLevers(p,c,r){if(c.kind!=='gamepad'||c.chosen)return;const k=key(p),L=LEVERS[k]||(LEVERS[k]=new Set()),n0=L.size,now=Date.now();
  /* only the right stick's two axes (2, 3): where a driverless stick's throttle shows up; the left stick is never taken */
  for(let i=2;i<Math.min(4,p.axes.length);i++){const v=p.axes[i]||0,sk=k+':'+i,S=still[sk];
    const pk=peak[sk]||(peak[sk]=[]);pk.push({v:Math.abs(v),t:now});while(pk.length&&now-pk[0].t>300)pk.shift();
    if(L.has(i)){const sb=spring[sk];   /* a thumbstick let go: from past half-way to the middle within a moment, and it stays there */
      if(Math.abs(v)>=.1)delete spring[sk];else if(!sb){if(pk.some(q=>q.v>.5&&now-q.t<150))spring[sk]=now;}
      else if(now-sb>200){delete spring[sk];L.delete(i);pk.length=0;if(keepLevers(p)){c.levers=[...L];save();}}
      if(!S||Math.abs(S.v-v)>.002)still[sk]={v,t:now};continue;}
    if(r&&Math.abs(r[i]||0)>.9&&Math.abs(v)>.9){L.add(i);still[sk]={v,t:now};continue;}
    if(!S||Math.abs(S.v-v)>.002){still[sk]={v,t:now};continue;}
    if(Math.abs(v)>.3&&Math.abs(v)<.97&&now-S.t>3000)L.add(i);}
  if(L.size>n0){if(keepLevers(p)){c.levers=[...L];save();}offerFlight(p,c);}}
/* levers are kept between visits only for a pad that can really be a stick without its driver: never a real Xbox or PlayStation pad */
function keepLevers(p){const id=p.id||'';if(/vendor:\s*(045e|054c)/i.test(id))return false;return TM_RE.test(id)||!/vendor:/i.test(id);}
function offerFlight(p,c){const k=key(p);if(asked['lever:'+k]||(c&&c.leverAsked))return;asked['lever:'+k]=true;if(c){c.leverAsked=true;save();}   /* offered once per device, ever: the Stick panel's Layout list has it after */
  note('This pad has a lever: a flight stick?',{text:'Flight stick',act:()=>{choose(p,'tflight-xbox');note('Set up as a flight stick. Check each lever in the Stick panel.',{text:'Stick panel',act:()=>open(true)});}},
    'A stick and throttle set without its maker\'s PC driver can show as an Xbox pad. Flight stick sets it up as one; the lever is not used for looking meanwhile.');}
/* what this device's layout uses; a flight device's every lever and the hat are its own: nothing else reads them */
function claimed(p){const c=cfg(p),axes=new Set(),buttons=new Set();
  for(const n in c.axes){if(n==='yaw'&&c.kind==='gamepad'&&GAME.rudder==='shoulders')continue;for(const s of c.axes[n])axes.add(s.i);}
  const lv=c.kind==='gamepad'&&leversOf(p);if(lv)for(const i of lv)axes.add(i);   /* a gamepad's lever: not for looking */
  if(c.kind==='flight')for(let i=0;i<p.axes.length;i++)axes.add(i);
  if(c.hat&&c.hat.axis!=null)axes.add(c.hat.axis);if(c.hat&&c.hat.buttons&&c.kind==='flight')for(const b of c.hat.buttons)buttons.add(b);
  for(const k in c.btn)if(c.btn[k]>=0)buttons.add(c.btn[k]);return {axes,buttons};}
/* the hat: eight ways and the middle. As an axis: -1 up, then each eighth of the way round clockwise to 1 up-left */
const HAT8=[[0,-1,'up'],[1,-1,'upright'],[1,0,'right'],[1,1,'downright'],[0,1,'down'],[-1,1,'downleft'],[-1,0,'left'],[-1,-1,'upleft']];
function hatAxis(v){if(!(v>=-1.05&&v<=1.05))return null;const d=Math.round((v+1)*7/2);const h=HAT8[Math.max(0,Math.min(7,d))];return {x:h[0],y:h[1],name:h[2]};}
function hatOf(p,c){c=c||cfg(p);const H=c.hat;if(!H)return null;
  if(H.axis!=null)return hatAxis(p.axes[H.axis]);
  if(H.buttons){const b=i=>!!(p.buttons[i]&&p.buttons[i].pressed),u=b(H.buttons[0]),d=b(H.buttons[1]),l=b(H.buttons[2]),r=b(H.buttons[3]);
    if(!(u||d||l||r))return null;const x=(r?1:0)-(l?1:0),y=(d?1:0)-(u?1:0);const h=HAT8.find(q=>q[0]===x&&q[1]===y);return h?{x,y,name:h[2]}:null;}
  return null;}
/* one lever, made true: the middle where it rests, the ends where it reaches, then the dead zone and the curve */
function one(p,c,s,name){const raw=p.axes[s.i];if(raw===undefined||isHatRest(raw))return null;
  if(name==='throttle'){const lo=c.lo[s.i],hi=c.hi[s.i];let t=(raw-lo)/((hi-lo)||2);t=Math.max(0,Math.min(1,t));return s.rev?1-t:t;}
  const m=c.centre[s.i],hi=c.hi[s.i],lo=c.lo[s.i];let v=raw>=m?(raw-m)/((hi-m)||1):(raw-m)/((m-lo)||1);v=Math.max(-1,Math.min(1,v));
  const d=c.dead;v=Math.abs(v)<d?0:Math.sign(v)*(Math.abs(v)-d)/(1-d);v=Math.sign(v)*(Math.abs(v)*(1-c.curve)+Math.abs(v)**3*c.curve);return s.rev?-v:v;}
const lastRaw={};let tick=0;
/* an action's levers: the rudder's twist and rocker add up; of two throttles the one last moved counts */
function value(p,c,name){const lv=c.kind==='gamepad'&&leversOf(p),L=(c.axes[name]||[]).filter(s=>!(lv&&lv.has(s.i)));if(!L.length)return name==='throttle'?null:(c.axes[name]||[]).length?0:null;
  if(name==='throttle'){let best=null,bt=-1;for(const s of L){const v=one(p,c,s,name);if(v===null)continue;const k=key(p)+':'+s.i,w=lastRaw[k];
      if(!w||Math.abs(w.v-v)>.01)lastRaw[k]={v,t:++tick};const t=lastRaw[k].t;if(t>bt){bt=t;best=v;}}return best;}
  let sum=0,any=false;for(const s of L){const v=one(p,c,s,name);if(v!==null){sum+=v;any=true;}}return any?Math.max(-1,Math.min(1,sum)):0;}
/* an unknown stick: a throttle or rudder lever that has never moved while another lever has gone far is that other lever */
const travel={};
function learn(p,c){const q=presetById(c.preset),guess_=!c.learn&&!c.chosen&&!c.own&&!c.noThr&&!!(q&&q.unsure);if(!(c.learn||guess_)||c.kind!=='flight')return;const k=key(p),T=travel[k]||(travel[k]={lo:p.axes.slice(),hi:p.axes.slice(),rest:p.axes.slice()});
  for(let i=0;i<p.axes.length;i++){const v=p.axes[i];if(isHatRest(v))continue;if(v<T.lo[i])T.lo[i]=v;if(v>T.hi[i])T.hi[i]=v;}
  const span=i=>T.hi[i]-T.lo[i],still=L=>!L.length||L.every(s=>span(s.i)<.05);
  const owner=i=>{for(const n in c.axes)if(c.axes[n].some(s=>s.i===i))return n;return null;};
  for(const name of guess_?['throttle']:['throttle','yaw']){if(!still(c.axes[name])||(guess_&&c.axes[name].some(s=>s.u)))continue;
    for(let i=0;i<p.axes.length;i++){if(span(i)<1||isHatRest(T.rest[i])||(c.hat&&c.hat.axis===i))continue;const o=owner(i),guess=o==='yaw'&&c.axes.yaw.find(s=>s.i===i&&s.g);
      if(o&&!(name==='throttle'&&guess))continue;   /* a lever with a job keeps it; only a guessed rocker can turn out to be the throttle */
      const lever=Math.abs(T.rest[i])>.5;if(name==='yaw'&&lever)continue;   /* one resting at an end is a throttle, not a rudder */
      /* a layout not yet tried on the real thing: only a lever that stays where it is put (a rocker springs back) */
      if(guess_){const v=p.axes[i],S=T.sit||(T.sit={}),Sp=T.sprung||(T.sprung={}),w=S[i];if(T.out&&T.out[i]&&Math.abs(v)<.08)Sp[i]=true;(T.out||(T.out={}))[i]=Math.abs(v)>.3;   /* gone out and come back to the middle: a sprung rocker, never the throttle */
        if(Sp[i])continue;if(!w||Math.abs(w.v-v)>.02){S[i]={v,t:Date.now()};continue;}if(Math.abs(v)<.3||Date.now()-w.t<1500)continue;}
      if(guess)c.axes.yaw=c.axes.yaw.filter(s=>s.i!==i);
      c.axes[name]=[{i,rev:name==='throttle'}];save();note('Found the '+(name==='throttle'?'throttle':'rudder')+': lever '+(i+1)+'. Change it in the Stick panel.');break;}}}
/* ---------- reading every device together ---------- */
let active=null,GAME={rudder:'stick',hat:false},KEYS={};const ref={},asked={};
function read(){const L=pads(),out={pitch:0,roll:0,yaw:0,throttle:null,thrRate:0,fire:false,held:{},hat:null,look:{x:0,y:0},buttons:[],pad:null,std:false,profile:null,src:{roll:[],pitch:[],yaw:[],throttle:[]}};
  if(!L.length)return out;
  for(const q of L){const k=key(q),r=ref[k];if(!FIRST[k])FIRST[k]=q.axes.slice();watchLevers(q,cfg(q),FIRST[k]);if(!r){ref[k]=q.axes.slice();continue;}   /* first seen: where its levers rest (a throttle may rest at an end) */
    if(q.axes.some((v,i)=>!isHatRest(v)&&Math.abs(v-(isHatRest(r[i])?v:r[i]))>.35)||q.buttons.some(b=>b&&b.pressed)||(cfg(q).hat&&hatOf(q))){
      ref[k]=q.axes.slice();if(active!==k){active=k;prompt(q);}}}   /* the one being used */
  let p=L.find(q=>key(q)===active);if(!p){p=L[0];active=key(p);}
  let thrBest=null,thrT=-1;
  for(const d of L){const c=cfg(d);learn(d,c);const gp=c.kind==='gamepad';
    const b=i=>i>=0&&!!(d.buttons[i]&&(d.buttons[i].pressed||d.buttons[i].value>.5)),hatB=GAME.hat&&c.hat&&c.hat.buttons||[];
    for(const [k] of BUTTONS)if(b(c.btn[k])&&!hatB.includes(c.btn[k]))out.held[k]=true;   /* a game that looks with the hat keeps its buttons (a gamepad's d-pad) for that */
    const tag='#'+d.index+' '+key(d).replace(/\s*\(.*$/,'').slice(0,24),from=(n,v)=>{if(Math.abs(v)>.005)out.src[n].push(tag+' '+(c.axes[n]||[]).map(s=>'axis '+s.i).join('+')+' '+v.toFixed(2));};   /* where each came from (the Input test) */
    const vr=value(d,c,'roll')||0,vp=value(d,c,'pitch')||0;out.roll+=vr;out.pitch+=vp;from('roll',vr);from('pitch',vp);
    if(gp&&GAME.rudder==='shoulders'){const v=(b(5)?1:0)-(b(4)?1:0);out.yaw+=v;if(v)out.src.yaw.push(tag+(v<0?' LB':' RB'));}else{const v=value(d,c,'yaw')||0;out.yaw+=v;from('yaw',v);}
    const t=value(d,c,'throttle');if(t!==null){let lt=-1;for(const s of c.axes.throttle){const w=lastRaw[key(d)+':'+s.i];if(w&&w.t>lt)lt=w.t;}if(lt>thrT){thrT=lt;thrBest=t;out.src.throttle=[tag+' '+c.axes.throttle.map(s=>'axis '+s.i).join('+')+' '+t.toFixed(2)];}}
    const bv=i=>{const q=d.buttons[i],v=q?q.value||(q.pressed?1:0):0;return v>.05?v:0;};
    if(gp&&!c.axes.throttle.length)out.thrRate+=bv(7)-bv(6);   /* a gamepad's triggers: RT more, LT less */
    if(gp){const cl=claimed(d),dz=v=>Math.abs(v)<.2?0:v;if(!cl.axes.has(2))out.look.x+=dz(d.axes[2]||0);if(!cl.axes.has(3))out.look.y+=dz(d.axes[3]||0);}
    if(!out.hat){const h=hatOf(d,c);if(h)out.hat=h;}
    if(d===p)out.buttons=d.buttons.map((q,i)=>q&&q.pressed?i:-1).filter(i=>i>=0);}
  if(out.held.thrup)out.thrRate+=1;if(out.held.thrdown)out.thrRate-=1;
  const cl=v=>Math.max(-1,Math.min(1,v));out.roll=cl(out.roll);out.pitch=cl(out.pitch);out.yaw=cl(out.yaw);out.thrRate=cl(out.thrRate);
  out.throttle=thrBest;out.fire=!!out.held.fire;out.pad=p;out.profile=cfg(p).kind;out.std=out.profile==='gamepad';return out;}
const game=o=>{GAME=Object.assign({rudder:'stick',hat:false},o||{});};
/* the game's keys for the buttons: pressed while the button is held. While a menu is up the menu has the controller */
let keyRaf=0;const keyWas={};
function keys(map){KEYS=Object.assign({},map||{});if(!keyRaf&&typeof requestAnimationFrame!=='undefined'){const raf=f=>root.RabClock?root.RabClock.real.raf(f):requestAnimationFrame(f);const loop=()=>{keyRaf=raf(loop);pressKeys();};keyRaf=raf(loop);}}
function sendKey(type,code){if(typeof document==='undefined')return;const k=/^Key/.test(code)?code.slice(3).toLowerCase():code;
  const e=new KeyboardEvent(type,{code,key:k,bubbles:true,cancelable:true});e.rabstick=true;(document.body||document).dispatchEvent(e);}
function pressKeys(){if(box)return;const L=pads();if(!L.length)return;const J=read();const menuUp=root.RabPad&&root.RabPad.mode==='menu';
  for(const [k] of BUTTONS){if(k==='fire'||k==='slew'||k==='thrup'||k==='thrdown')continue;const on=!!J.held[k]&&!menuUp,code=KEYS[k];if(on===!!keyWas[k])continue;keyWas[k]=on;if(!code)continue;
    if(on&&root.RabInputDebug)root.RabInputDebug.action(k+(typeof code==='string'?' ('+code+')':''));
    if(typeof code==='function'){if(on)code();}else sendKey(on?'keydown':'keyup',code);}}
/* ---------- rumble: off unless the player turns it on; silent where the browser gives the device none ---------- */
function rumble(strong,weak,ms){if(!load().__opts.rumble)return;for(const p of pads()){try{const a=p.vibrationActuator;
    if(a&&a.playEffect){a.playEffect('dual-rumble',{duration:ms,strongMagnitude:strong,weakMagnitude:weak}).catch(()=>{});continue;}
    const h=p.hapticActuators&&p.hapticActuators[0];if(h&&h.pulse)Promise.resolve(h.pulse(Math.max(strong,weak),ms)).catch(()=>{});}catch(e){}}}
const canRumble=()=>pads().some(p=>(p.vibrationActuator&&p.vibrationActuator.playEffect)||(p.hapticActuators&&p.hapticActuators.length));
let feelHp=null,feelT=0;
function feel(o){if(!load().__opts.rumble||!o)return;const now=Date.now();
  if(o.hp!=null){if(feelHp!=null&&o.hp<feelHp-.01)rumble(.9,.6,200);feelHp=o.hp;}
  if(o.firing&&now-feelT>90){feelT=now;rumble(.1,.35,60);}}
/* a device left to its own guess, moved in a flight game: once, a note with a button to set it up (not in the way of flying) */
function prompt(p){const c=cfg(p),q=presetById(c.preset);if(c.kind!=='flight'||c.chosen||c.asked||asked[key(p)]||!(q&&q.learn))return;asked[key(p)]=true;c.asked=true;save();
  note('New stick: '+key(p).replace(/\(.*?\)/g,'').trim().slice(0,40)+'.',{text:'Set up',act:()=>open(true)});}
let noteEl=null,noteT=0;
function note(t,btn,tip){if(typeof document==='undefined'||!document.body)return;if(!noteEl){noteEl=document.createElement('div');noteEl.id='rabsticks-note';
    noteEl.style.cssText='position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:89;background:rgba(29,26,22,.95);border:1px solid #7a6a4c;color:#f1e7cf;border-radius:8px;padding:6px 10px;font:14px system-ui,sans-serif;display:flex;gap:10px;align-items:center;max-width:92vw';document.body.append(noteEl);}
  noteEl.innerHTML='';noteEl.title=tip||'';const s=document.createElement('span');s.textContent=t;noteEl.append(s);
  if(btn){const b=document.createElement('button');b.textContent=btn.text;b.style.cssText='background:#3a3226;color:#f1e7cf;border:1px solid #7a6a4c;border-radius:6px;padding:6px 12px;font:inherit;cursor:pointer;min-height:36px';
    b.onclick=()=>{noteEl.style.display='none';btn.act();};noteEl.append(b);}
  const x=document.createElement('button');x.textContent='×';x.title='Not now';x.style.cssText='background:none;border:0;color:#f1e7cf;font:18px sans-serif;cursor:pointer;min-height:36px';x.onclick=()=>{noteEl.style.display='none';};noteEl.append(x);
  noteEl.style.display='flex';if(root.RabClock)root.RabClock.real.ct(noteT);else clearTimeout(noteT);noteT=later(()=>{if(noteEl)noteEl.style.display='none';},btn?12000:5000);}
const layoutName=c=>c.own||((presetById(c.preset)||{}).name)||'';
const describe=()=>{const L=pads();if(!L.length)return null;const p=L.find(q=>key(q)===active)||L[0],c=cfg(p);return {name:key(p).replace(/\(.*?\)/g,'').trim(),profile:c.kind,chosen:!!c.chosen,layout:layoutName(c),choice:choiceOf(c),pad:p};};

/* ---------- the panel ---------- */
let box=null,settle=null,timer=0,waiting=null,ranging=null,steps=null,base=null,adding=false;
const css='#rabsticks{position:fixed;inset:0;z-index:90;background:#0009;display:flex;align-items:center;justify-content:center;font:15px system-ui,sans-serif;color:#e8e4da}'+
 '#rabsticks .in{background:#1d1a16f2;border:1px solid #6a5a40;border-radius:10px;padding:14px 16px;max-width:min(580px,94vw);max-height:90vh;overflow:auto;box-sizing:border-box}'+
 '#rabsticks h2{margin:0 0 8px;font-size:18px}#rabsticks h3{margin:10px 0 2px;font-size:15px;color:#e8c878}#rabsticks .row{display:flex;gap:8px;align-items:center;margin:6px 0;flex-wrap:wrap}'+
 '#rabsticks button{background:#3a3226;color:#f1e7cf;border:1px solid #7a6a4c;border-radius:6px;padding:7px 12px;font:inherit;cursor:pointer;min-height:36px}#rabsticks button.on{background:#7a5a24}'+
 '#rabsticks .bar{position:relative;flex:1;min-width:120px;height:14px;background:#0006;border-radius:7px;overflow:hidden}#rabsticks .bar i{position:absolute;top:0;bottom:0;background:#d8b25a}'+
 '#rabsticks .bar b{position:absolute;top:0;bottom:0;width:2px;background:#fff8;left:50%}#rabsticks .nm{width:86px}#rabsticks select,#rabsticks input{font:inherit;min-height:36px;box-sizing:border-box}'+
 '#rabsticks select{background:#241f1a;color:#eee;border:1px solid #7a6a4c;border-radius:6px;max-width:100%;flex:1}#rabsticks input[type=text]{flex:1;min-width:120px;background:#241f1a;color:#eee;border:1px solid #7a6a4c;border-radius:6px;padding:4px 8px}'+
 '#rabsticks .wait{background:#6a5a28;border-radius:8px;padding:8px;margin:6px 0;text-align:center}#rabsticks .tip{opacity:.75;font-size:13px}';
const el=(t,a)=>Object.assign(document.createElement(t),a||{});
function open(step){if(typeof document==='undefined')return;shutPanel();if(!document.getElementById('rabsticks-css'))document.head.append(el('style',{id:'rabsticks-css',textContent:css}));
  box=el('div',{id:'rabsticks'});const inn=el('div',{className:'in'});box.append(inn);document.body.append(box);
  box.addEventListener('pointerdown',e=>{if(e.target===box)close();});
  if(root.RabMenu&&root.RabMenu.hold)root.RabMenu.hold('sticks',close);   /* the game held still, as under the Rabblings menu (ui/menu.js) */
  const L=pads();if(step===true&&L.length){const p=L.find(q=>key(q)===active)||L[0];startSteps(p);}
  /* the live readout keeps going while the game is held still for the menu (lib/clock.js): on the page's own timers */
  draw(inn);const RT=typeof window!=='undefined'&&window.RabClock?window.RabClock.real:null;if(RT){let on=true;const tick=()=>{if(!on)return;live(inn);if(on)timer.h=RT.st(tick,60);};timer={h:0,stop(){on=false;RT.ct(timer.h);}};timer.h=RT.st(tick,60);}else timer=setInterval(()=>live(inn),60);}
/* Escape closes the panel; other keys stay out of the game while it is up. Listening from the start, so it is heard before the game */
if(typeof addEventListener==='function'&&typeof document!=='undefined')addEventListener('keydown',e=>{if(!box||e.code==='F10'||(root.RabMenu&&root.RabMenu.isOpen&&root.RabMenu.isOpen()))return;e.stopImmediatePropagation();if(e.key==='Escape'){e.preventDefault();close();}},true);
function shutPanel(){if(box){box.remove();box=null;}if(timer&&timer.stop)timer.stop();else clearInterval(timer);timer=0;waiting=ranging=steps=null;settle=null;}
function close(){const was=!!box;shutPanel();if(was&&root.RabMenu&&root.RabMenu.release)root.RabMenu.release('sticks');}
let hatSeq=[],btnWas=null;
function startSteps(p){hatSeq=[];const c=cfg(p);steps=(c.kind==='gamepad'?['roll','pitch','yaw','fire']:['roll','pitch','yaw','throttle','fire','hat']).slice();waiting=steps.shift();adding=false;base=p.axes.slice();}
function nextStep(p){if(!steps){waiting=null;return;}waiting=steps.length?steps.shift():null;if(!waiting)steps=null;base=p.axes.slice();}
const isBtn=k=>BUTTONS.some(q=>q[0]===k);
function draw(inn){inn.innerHTML='';const L=pads();inn.append(el('h2',{textContent:'Stick'}));
  if(!L.length){inn.append(el('p',{textContent:'Press a button on your stick.',title:'Browsers only show a stick or pad to a page once one of its buttons has been pressed.'}));
    const b=el('button',{textContent:'Close'});b.onclick=close;inn.append(b);return;}
  const p=L.find(q=>key(q)===active)||L[0];active=key(p);const c=cfg(p);
  if(L.length>1){const s=el('select',{title:'Which device to set up. Each one does what its own layout says, all together.'});L.forEach(q=>s.append(el('option',{value:key(q),textContent:key(q).slice(0,48),selected:key(q)===active})));s.onchange=()=>{active=s.value;waiting=steps=null;draw(inn);};inn.append(s);}
  {const tm=TM_RE.test(p.id||'');const d=el('div',{className:'tip',textContent:key(p).slice(0,60)+(tm?'  (!)':''),style:'margin:4px 0'});
    if(tm)d.title='Thrustmaster says some of its levers and buttons only work properly on a PC with its PC driver installed (support.thrustmaster.com).';inn.append(d);}
  {const r=el('div',{className:'row'});r.append(el('span',{className:'nm',textContent:'Layout',title:'A ready-made layout for this device, or one of your own. Auto picks by the device\'s name.'}));
    const s=el('select',{title:(presetById(c.preset)||{}).note||'The layout this device uses'});const cur=choiceOf(c);
    for(const o of choices(p))s.append(el('option',{value:o.id,textContent:o.label,selected:o.id===cur}));
    s.onchange=()=>{choose(p,s.value);waiting=steps=null;draw(inn);};r.append(s);inn.append(r);
    inn.append(el('div',{className:'tip',textContent:(c.kind==='gamepad'?'Gamepad':'Flight stick')+(c.own?' · your own':'')+((presetById(c.preset)||{}).learn&&!c.own?' · not a stick we know: Step by step sets it up':''),title:(presetById(c.preset)||{}).note||''}));}
  if(waiting)inn.append(el('div',{className:'wait',textContent:waiting==='hat'?'Push the hat up (or press Skip)':isBtn(waiting)?'Press the button for '+BUTTONS.find(q=>q[0]===waiting)[1]:'Move the '+(ACTIONS.find(q=>q[0]===waiting)||[0,waiting])[1].toLowerCase()+' lever all the way one way'}));
  if(steps!==null||waiting){const r=el('div',{className:'row'});const sk=el('button',{textContent:'Skip',title:'Leave this one as it is'});sk.onclick=()=>{nextStep(p);draw(inn);};
    const st=el('button',{textContent:'Stop',title:'Stop assigning'});st.onclick=()=>{waiting=steps=null;draw(inn);};r.append(sk,st);inn.append(r);}
  else{const r=el('div',{className:'row'});const sb=el('button',{textContent:'Step by step',title:'Assign every lever and the trigger in turn: move each when asked'});sb.onclick=()=>{startSteps(p);draw(inn);};r.append(sb);
    if(root.RabInputDebug){const it=el('button',{textContent:'Input test',title:'See every device and what the game reads from it, live; Copy a snapshot to send us'});it.onclick=()=>{root.RabInputDebug.open();if(root.RabMenu&&root.RabMenu.swap)root.RabMenu.swap('sticks','input',root.RabInputDebug.close);shutPanel();};r.append(it);}
    inn.append(r);}
  for(const [k,label,tip] of ACTIONS){const r=el('div',{className:'row'});r.append(el('span',{className:'nm',textContent:label,title:tip+': '+(c.axes[k].length?c.axes[k].map(s=>'lever '+(s.i+1)+(s.rev?' reversed':'')).join(', '):'none')}));
    const bar=el('div',{className:'bar',title:'Where the lever is now, after the setup'});bar.append(el('i'));if(k!=='throttle')bar.append(el('b'));bar.dataset.k=k;r.append(bar);
    if(k==='throttle')r.append(el('span',{className:'thrnow',style:'width:4.2em;text-align:right'}));
    const as=el('button',{textContent:waiting===k&&!adding?'Move it…':'Assign',className:waiting===k&&!adding?'on':'',title:'Move the lever you want for this, all the way one way'});
    as.onclick=()=>{waiting=waiting===k?null:k;adding=false;steps=null;base=p.axes.slice();draw(inn);};
    const ad=el('button',{textContent:waiting===k&&adding?'Move it…':'Add',className:waiting===k&&adding?'on':'',title:'One more lever for this too (a rocker as well as the twist, or a second throttle)'});
    ad.onclick=()=>{waiting=waiting===k?null:k;adding=true;steps=null;base=p.axes.slice();draw(inn);};
    const rv=el('button',{textContent:'Reverse',className:c.axes[k].some(s=>s.rev)?'on':'',title:'Turn this lever the other way round'});rv.onclick=()=>{for(const s of c.axes[k])s.rev=!s.rev;save();draw(inn);};
    const cl=el('button',{textContent:'Clear',title:'No lever for this'});cl.onclick=()=>{c.axes[k]=[];if(k==='throttle'){c.noThr=true;c.learn=false;}save();draw(inn);};
    r.append(as,ad,rv,cl);inn.append(r);}
  {const r=el('div',{className:'row'});r.append(el('span',{className:'nm',textContent:'Hat',title:'The hat switch: looks about'}));
    r.append(el('span',{className:'hatnow',textContent:c.hat?(c.hat.axis!=null?'Lever '+(c.hat.axis+1):'Buttons '+c.hat.buttons.map(b=>b+1).join(' ')):'(none)',style:'flex:1'}));
    const as=el('button',{textContent:waiting==='hat'?'Push it…':'Assign',className:waiting==='hat'?'on':'',title:'Push the hat up'});as.onclick=()=>{waiting=waiting==='hat'?null:'hat';steps=null;hatSeq=[];base=p.axes.slice();draw(inn);};
    const cl=el('button',{textContent:'Clear',title:'No hat'});cl.onclick=()=>{c.hat=null;save();draw(inn);};r.append(as,cl);inn.append(r);}
  inn.append(el('h3',{textContent:'Buttons'}));
  for(const [k,label,tip] of BUTTONS){const r=el('div',{className:'row'});r.append(el('span',{className:'nm',textContent:label,title:tip}));const i=c.btn[k];
    r.append(el('span',{textContent:i>=0?'Button '+(i+1):'(none)',style:'flex:1'}));
    const as=el('button',{textContent:waiting===k?'Press it…':'Assign',className:waiting===k?'on':'',title:'Press the button you want for this'});as.onclick=()=>{waiting=waiting===k?null:k;steps=null;draw(inn);};
    const cl=el('button',{textContent:'Clear',title:'No button for this'});cl.onclick=()=>{c.btn[k]=-1;save();draw(inn);};r.append(as,cl);inn.append(r);}
  const r1=el('div',{className:'row'});
  const ce=el('button',{textContent:'Centre',title:'Let go of the stick and press: where it rests now becomes its middle. Use this if the plane drifts with your hands off.'});
  ce.onclick=()=>{c.centre=p.axes.map(v=>isHatRest(v)?0:v);save();toast(inn,'Middle set.');};
  const ra=el('button',{textContent:ranging?'Done':'Range',className:ranging?'on':'',title:'Press, move every lever to both ends, then press Done: the game learns how far each one reaches.'});
  ra.onclick=()=>{if(ranging){for(let i=0;i<p.axes.length;i++){if(ranging.hi[i]-ranging.lo[i]>.3&&ranging.hi[i]<=1.05&&ranging.lo[i]>=-1.05){c.lo[i]=ranging.lo[i];c.hi[i]=ranging.hi[i];}}ranging=null;save();}else ranging={lo:p.axes.slice(),hi:p.axes.slice()};draw(inn);};
  const rs=el('button',{textContent:'Reset',title:'Back to the ready-made layout'+(presetById(c.preset)?' ('+presetById(c.preset).name+')':'')});
  rs.onclick=()=>{choose(p,c.chosen&&c.preset?c.preset:'auto');draw(inn);};
  r1.append(ce,ra,rs);inn.append(r1);
  const slider=(label,tip,get,set,max)=>{const r=el('div',{className:'row',title:tip});r.append(el('span',{className:'nm',textContent:label}));
    const s=el('input',{type:'range',min:0,max:100,value:Math.round(get()/max*100),style:'flex:1'});s.oninput=()=>{set(+s.value/100*max);save();};r.append(s);inn.append(r);};
  slider('Dead zone','How far the stick moves before the plane answers: more if it drifts or twitches near the middle',()=>c.dead,v=>{c.dead=v;},.3);
  slider('Curve','Gentler near the middle for fine aiming, full at the ends',()=>c.curve,v=>{c.curve=v;},1);
  if(canRumble()){const r=el('div',{className:'row'});r.append(el('span',{className:'nm',textContent:'Rumble',title:'The stick or pad shakes when your guns fire and when you are hit (where the browser allows it)'}));
    const O=load().__opts;for(const v of [false,true]){const b=el('button',{textContent:v?'On':'Off',className:!!O.rumble===v?'on':''});b.onclick=()=>{O.rumble=v;save();if(v)rumble(.6,.6,150);draw(inn);};r.append(b);}inn.append(r);}
  inn.append(el('h3',{textContent:'Your layouts'}));
  {const r=el('div',{className:'row'});const nm=el('input',{type:'text',placeholder:'Name',value:c.own||'',maxLength:40,title:'A name for this layout: it is kept, and can be picked for any device'});
    const sv=el('button',{textContent:'Save',title:'Keep this layout under this name'});sv.onclick=()=>{if(saveAs(p,nm.value)){draw(inn);toast(inn,'Saved.');}else nm.focus();};
    r.append(nm,sv);inn.append(r);}
  {const r=el('div',{className:'row'});
    const ex=el('button',{textContent:'Export',title:'Save this layout as a small file to share'});ex.onclick=()=>{const L=exportLayout(p);const a=el('a',{href:URL.createObjectURL(new Blob([JSON.stringify(L,null,1)],{type:'application/json'})),download:L.name.replace(/[^\w.-]+/g,'_')+'.rabstick.json'});document.body.append(a);a.click();a.remove();};
    const fi=el('input',{type:'file',accept:'.json,application/json',style:'display:none'});fi.onchange=()=>{const f=fi.files[0];if(!f)return;f.text().then(t=>{try{const L=importLayout(p,t);draw(inn);toast(inn,'Loaded '+L.name+'.');}catch(e){toast(inn,e.message||'Not a layout file');}});};
    const im=el('button',{textContent:'Import',title:'Load a layout file someone shared'});im.onclick=()=>fi.click();
    const own=load().__layouts;let dl=null;if(c.own&&own[c.own]){dl=el('button',{textContent:'Delete',title:'Forget the layout "'+c.own+'" (this device keeps its setup)'});dl.onclick=()=>{delete own[c.own];c.own='';c.chosen=!!c.preset;save();draw(inn);};}
    r.append(ex,im,fi);if(dl)r.append(dl);inn.append(r);}
  const cl=el('button',{textContent:'Close'});cl.onclick=close;inn.append(el('div',{className:'row'},),cl);inn.append(el('div',{className:'msg',style:'min-height:18px;opacity:.8'}));}
function later(f,ms){const RT=root.RabClock&&root.RabClock.real;return RT?RT.st(f,ms):setTimeout(f,ms);}   /* these go on while the game is held */
function toast(inn,t){const m=inn&&inn.querySelector('.msg');if(m){m.textContent=t;later(()=>{if(m.textContent===t)m.textContent='';},2200);}}
function live(inn){const L=pads(),p=L.find(q=>key(q)===active);if(!p){if(L.length&&!inn.querySelector('.bar'))draw(inn);return;}const c=cfg(p);
  if(ranging)for(let i=0;i<p.axes.length;i++){ranging.lo[i]=Math.min(ranging.lo[i],p.axes[i]);ranging.hi[i]=Math.max(ranging.hi[i],p.axes[i]);}
  const nowB=p.buttons.map(q=>!!(q&&q.pressed)),newB=nowB.findIndex((v,i)=>v&&!(btnWas&&btnWas[i]));btnWas=nowB;
  if(waiting){const done=()=>{c.learn=false;if(c.axes.throttle.length)delete c.noThr;save();const more=!!steps;nextStep(p);if(more&&waiting)settle={at:p.axes.slice(),t:Date.now()};draw(inn);};
    if(settle&&!isBtn(waiting)){if(p.axes.some((v,i)=>Math.abs(v-settle.at[i])>.05))settle={at:p.axes.slice(),t:Date.now()};else if(Date.now()-settle.t>400){settle=null;base=p.axes.slice();}}
    else
    if(isBtn(waiting)){if(newB>=0){for(const k in c.btn)if(c.btn[k]===newB&&k!==waiting)c.btn[k]=-1;c.btn[waiting]=newB;done();return;}}   /* one button, one job */
    else if(waiting==='hat'){const i=p.axes.findIndex((v,j)=>base&&isHatRest(base[j])&&!isHatRest(v));
      if(i>=0){c.hat={axis:i};for(const n in c.axes)c.axes[n]=c.axes[n].filter(s=>s.i!==i);done();return;}
      if(newB>=0){hatSeq.push(newB);if(hatSeq.length>=4){c.hat={buttons:hatSeq.slice(0,4)};hatSeq=[];done();return;}
        const w=inn.querySelector('.wait');if(w)w.textContent='Now push the hat '+['up','down','left','right'][hatSeq.length];return;}}
    else{let best=-1,bd=.5;p.axes.forEach((v,i)=>{if(isHatRest(v)||(base&&isHatRest(base[i])))return;const d=Math.abs(v-(base?base[i]:0));if(d>bd){bd=d;best=i;}});
      if(best>=0){for(const n in c.axes)if(n!==waiting)c.axes[n]=c.axes[n].filter(s=>s.i!==best);   /* one lever, one job */
        const s={i:best,rev:waiting==='throttle'?p.axes[best]<(base?base[best]:0):false,u:true};
        if(adding)c.axes[waiting]=c.axes[waiting].filter(x=>x.i!==best).concat([s]);else c.axes[waiting]=[s];adding=false;done();return;}}}
  for(const bar of inn.querySelectorAll('.bar')){const v=value(p,c,bar.dataset.k),i=bar.firstChild;
    const num=bar.dataset.k==='throttle'&&inn.querySelector('.thrnow');if(num)num.textContent=v===null?'none':Math.round(v*100)+'%';
    if(v===null){i.style.left='0';i.style.width='0';continue;}
    if(bar.dataset.k==='throttle'){i.style.left='0';i.style.width='max(4px,'+(v*100).toFixed(1)+'%)';}   /* an idle lever still shows */else{i.style.left=(50+Math.min(0,v)*50)+'%';i.style.width=(Math.abs(v)*50)+'%';}}
  const hn=inn.querySelector('.hatnow');if(hn&&c.hat){const h=hatOf(p,c);hn.textContent=(c.hat.axis!=null?'Lever '+(c.hat.axis+1):'Buttons '+c.hat.buttons.map(b=>b+1).join(' '))+(h?' · '+h.name:'');}}
function button(bar,title){if(!bar||typeof document==='undefined'||bar.querySelector('.stickb'))return null;const b=el('button',{textContent:'Stick',className:'stickb',title:title||'Set up a joystick, a stick and throttle, or a gamepad'});b.onclick=()=>open();bar.append(b);return b;}
/* the file of layouts, where the page can fetch it: a modder's additions there are used; else the copy above */
function usePresets(list){if(Array.isArray(list)&&list.length&&list.every(q=>q&&q.id&&q.axes))PRESETS=list;}
if(typeof document!=='undefined'&&root.fetch){try{const me=document.currentScript&&document.currentScript.src;if(me&&!/^file:/.test(me)){const url=me.replace(/ui\/sticks\.js.*$/,'input/sticks.yaml?v='+YAML_V);
  root.fetch(url).then(r=>r.ok?r.text():null).then(t=>{if(t&&root.RabYaml){const y=root.RabYaml.parse(t);usePresets(y&&y.presets);}}).catch(()=>{});}}catch(e){}}
const api={read,open,close,button,ACTIONS,BUTTONS,get PRESETS(){return PRESETS;},BUILTIN,usePresets,value,fresh,build,cfg,claimed,profile,setProfile,choose,choices,autoPreset,autoProfile,hatOf,hatAxis,game,keys,describe,
  exportLayout,importLayout,saveAs,rumble,feel,canRumble,
  leversOf,_reset(){SET=null;active=null;for(const o of [ref,travel,asked,lastRaw,LEVERS,still,FIRST,peak,spring])for(const k in o)delete o[k];GAME={rudder:'stick',hat:false};PRESETS=BUILTIN;}};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabSticks=api;
})(typeof window!=='undefined'?window:globalThis);
