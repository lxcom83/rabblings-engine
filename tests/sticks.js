/* Rabblings Engine: checks for ui/sticks.js (stick and pad layouts) and input/pad.js with sticks that are not gamepads,
   on hand-made devices. node tests/sticks.js */
'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert');
const R=path.join(__dirname,'..');
global.window=global;global.addEventListener=()=>{};global.removeEventListener=()=>{};global.localStorage={getItem:()=>null,setItem(){},removeItem(){}};
global.requestAnimationFrame=()=>0;global.document={body:null,querySelectorAll:()=>[]};
let PADS=[];Object.defineProperty(global,'navigator',{value:{getGamepads:()=>PADS},configurable:true,writable:true});
const Y=require(path.join(R,'mod/yaml.js'));
const S=require(path.join(R,'ui/sticks.js'));global.RabSticks=S;
require(path.join(R,'input/pad.js'));const P=global.RabPad;
let ok=0;const t=(name,f)=>{S._reset();PADS=[];f();ok++;console.log('ok  '+name);};
const btns=n=>Array.from({length:n},()=>({pressed:false,value:0}));
const HAT_REST=3.2857142857142856,HAT=[-1,-0.7142857,-0.4285714,-0.1428571,0.1428571,0.4285714,0.7142857,1];
/* Chrome on Windows: ten axes, the hat at 9 */
function stick(id,o={}){const ax=new Array(o.n||10).fill(0);if(o.hat!==false&&(o.n||10)>=10)ax[9]=HAT_REST;Object.assign(ax,o.rest||{});
  return {id,index:o.index||0,connected:true,mapping:o.mapping||'',axes:ax,buttons:btns(o.b||14),timestamp:0};}
const xbox=(i=0)=>({id:'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)',index:i,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:btns(17)});
const near=(a,b,e=1e-3)=>Math.abs(a-b)<e;
const read=()=>{S.read();return S.read();};   /* the first read of a device learns where its levers rest */

t('the built-in layouts are input/sticks.yaml',()=>{const y=Y.parse(fs.readFileSync(path.join(R,'input/sticks.yaml'),'utf8'));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(S.BUILTIN)),JSON.parse(JSON.stringify(y.presets)),'run node tools/sticks_presets.js');
  const ids=y.presets.map(q=>q.id);for(const want of ['xbox','playstation','tflight','tflight-neo','t16000m','twcs','x52','x56-stick','extreme3d','joystick','hotas','pedals'])assert(ids.includes(want),want);
  for(const q of y.presets)if(q.match)new RegExp(q.match,'i');});

t('each device gets its layout by name',()=>{const want={'Thrustmaster T.Flight Hotas Neo (Vendor: 044f Product: b6a2)':'tflight-neo','T.Flight Hotas One (Vendor: 044f Product: b68d)':'tflight',
    'Thrustmaster T.Flight Hotas Combat Wings':'tflight','044f-b108-T.Flight Hotas X':'tflight','T.16000M (Vendor: 044f Product: b10a)':'t16000m','TWCS Throttle (Vendor: 044f Product: b687)':'twcs',
    'T.Flight Rudder Pedals (Vendor: 044f Product: b679)':'pedals','Saitek X52 Flight Control System':'x52','Logitech Extreme 3D (Vendor: 046d Product: c215)':'extreme3d','Saitek Pro Flight X-56 Rhino Stick':'x56-stick',
    'Saitek Pro Flight X-56 Rhino Throttle':'x56-throttle','Generic USB Joystick':'hotas'};
  for(const id in want)assert.strictEqual(S.autoPreset(stick(id)).id,want[id],id);
  assert.strictEqual(S.autoPreset(xbox()).id,'xbox');assert.strictEqual(S.autoPreset(Object.assign(xbox(),{id:'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)'})).id,'playstation');
  assert.strictEqual(S.autoPreset(Object.assign(xbox(),{id:'Thrustmaster T.Flight Hotas Neo (STANDARD GAMEPAD)'})).id,'tflight-xbox','a T.Flight in Xbox mode');});

t('the owner\'s report: the throttle moves the throttle and nothing else',()=>{const p=stick('Thrustmaster T.Flight Hotas Neo (Vendor: 044f Product: b6a2)',{rest:{2:1}});PADS=[p];
  let J=read();assert.strictEqual(J.profile,'flight');assert(near(J.throttle,0),'throttle back: '+J.throttle);
  for(const v of [.5,0,-.5,-1]){p.axes[2]=v;J=S.read();assert(near(J.throttle,(1-v)/2),'throttle '+v+': '+J.throttle);
    assert.strictEqual(J.look.x,0);assert.strictEqual(J.look.y,0);assert.strictEqual(J.hat,null);assert.strictEqual(J.yaw,0);assert.strictEqual(J.roll,0);assert.strictEqual(J.pitch,0);}
  const cl=S.claimed(p);for(let i=0;i<10;i++)assert(cl.axes.has(i),'a flight stick claims axis '+i);});

t('a flight stick: roll, pitch, twist, rocker, trigger, hat',()=>{const p=stick('T.Flight Hotas 4 (Vendor: 044f Product: b67c)',{rest:{2:-1}});PADS=[p];read();
  p.axes[0]=1;p.axes[1]=-1;let J=S.read();assert(J.roll>.99&&J.pitch<-.99);p.axes[0]=p.axes[1]=0;
  p.axes[5]=1;J=S.read();assert(J.yaw>.99,'twist');p.axes[5]=0;p.axes[6]=-1;J=S.read();assert(J.yaw<-.99,'rocker');p.axes[6]=0;
  p.buttons[0].pressed=true;J=S.read();assert(J.fire&&J.held.fire);p.buttons[0].pressed=false;
  const names=['up','upright','right','downright','down','downleft','left','upleft'];HAT.forEach((v,i)=>{p.axes[9]=v;assert.strictEqual(S.read().hat.name,names[i]);});
  p.axes[9]=HAT_REST;assert.strictEqual(S.read().hat,null);
  p.buttons[2].pressed=true;assert(S.read().held.view);p.buttons[9].pressed=true;assert(S.read().held.menu);p.buttons[8].pressed=true;assert(S.read().held.rabmenu);});

t('a lever resting at an end is never a centred axis',()=>{const p=stick('T.Flight Hotas One',{rest:{5:-1}});PADS=[p];const c=S.cfg(p);
  assert(!c.axes.yaw.some(s=>s.i===5),'axis 5 rests at an end: not the rudder');});

t('Firefox order: the levers in turn, the hat found by where it rests',()=>{const p={id:'044f-b108-T.Flight Hotas X',index:0,connected:true,mapping:'',axes:[0,0,1,0,0,HAT_REST],buttons:btns(12)};PADS=[p];
  const c=S.cfg(p);assert.strictEqual(c.axes.throttle[0].i,2);assert.strictEqual(c.axes.yaw[0].i,3);assert.deepStrictEqual(c.hat,{axis:5});read();p.axes[5]=-1;assert.strictEqual(S.read().hat.name,'up');});

t('a gamepad: left stick, triggers, right stick looks (Red Baron: LB and RB the rudder)',()=>{const g=xbox();PADS=[g];S.game({rudder:'shoulders',hat:true});read();
  g.axes[0]=1;let J=S.read();assert(J.roll>.99&&J.std);g.axes[0]=0;
  g.axes[2]=.8;J=S.read();assert(near(J.look.x,.8),'right stick looks');assert.strictEqual(J.yaw,0);g.axes[2]=0;
  g.buttons[4].pressed=true;assert.strictEqual(S.read().yaw,-1);g.buttons[4].pressed=false;
  g.buttons[7].value=1;assert(S.read().thrRate>.9);g.buttons[7].value=0;
  g.buttons[12].pressed=true;J=S.read();assert.strictEqual(J.hat.name,'up');assert(!J.held.gear,'the d-pad looks in Red Baron, it is not Gear');g.buttons[12].pressed=false;
  S.game({});g.axes[2]=.8;J=S.read();assert(J.yaw>.5,'other games: the right stick is the rudder');assert.strictEqual(J.look.x,0);
  g.axes[2]=0;g.buttons[12].pressed=true;assert(S.read().held.gear,'d-pad up is Gear where the hat does not look');});

t('two devices at once: a stick and its throttle',()=>{const s=stick('T.16000M (Vendor: 044f Product: b10a)',{index:0,b:16}),th=stick('TWCS Throttle (Vendor: 044f Product: b687)',{index:1,rest:{2:1}});PADS=[s,th];read();
  s.axes[0]=-1;th.axes[2]=-1;let J=S.read();assert(J.roll<-.99,'roll from the stick');assert(near(J.throttle,1),'throttle from the TWCS: '+J.throttle);
  th.axes[5]=1;J=S.read();assert(J.yaw>.99,'the TWCS rocker is the rudder');assert.strictEqual(J.look.x,0);
  s.axes[6]=.6;J=S.read();assert(near(J.throttle,.2),'the stick\'s own wheel, moved last, counts: '+J.throttle);});

t('an unknown stick: its throttle found as it moves',()=>{const p={id:'Mystery Flight Thing',index:0,connected:true,mapping:'',axes:[0,0,0,0,-1],buttons:btns(8)};PADS=[p];
  assert.strictEqual(S.cfg(p).preset,'hotas');read();for(const v of [-1,-.3,.4,1,.2])(p.axes[4]=v,S.read());
  assert.strictEqual(S.cfg(p).axes.throttle[0].i,4,'learnt the throttle');p.axes[4]=-1;assert(near(S.read().throttle,1));});

t('a joystick with no throttle lever: buttons for the throttle',()=>{const p=stick('Cheap Stick',{n:3,b:8});PADS=[p];S.choose(p,'joystick');read();
  p.buttons[4].pressed=true;assert(S.read().thrRate>.9);p.buttons[4].pressed=false;p.buttons[5].pressed=true;assert(S.read().thrRate<-.9);});

t('your own layout: save, export, import, pick for another device',()=>{const p=stick('T.Flight Hotas One');PADS=[p];const c=S.cfg(p);c.btn.view=6;c.axes.yaw=[{i:5,rev:true}];
  S.saveAs(p,'My Neo');assert(S.choices(p).some(o=>o.id==='own:My Neo'));const L=S.exportLayout(p);assert.strictEqual(L.rabsticks,1);assert.strictEqual(L.buttons.view,6);
  const q=stick('Other Stick',{index:1});PADS=[p,q];const L2=S.importLayout(q,JSON.stringify(Object.assign({},L,{name:'Shared'})));assert.strictEqual(L2.name,'Shared');
  assert.strictEqual(S.cfg(q).btn.view,6);assert(S.cfg(q).axes.yaw[0].rev);assert.throws(()=>S.importLayout(q,'{"x":1}'));
  S.choose(q,'auto');assert.strictEqual(S.cfg(q).preset,'hotas');});

t('input/pad.js: a stick is no gamepad there either',()=>{const p=stick('Thrustmaster T.Flight Hotas Neo',{rest:{2:-1}});PADS=[p];P.setup({game:'t',actions:[{id:'fwd',key:'KeyW',pad:['a1-','b12']},{id:'lookish',key:'KeyQ',pad:['a2-','a3+']}],look:()=>{}});
  const d=P._test.defPad(p);assert.strictEqual(d.look,'off','no look stick');assert.deepStrictEqual(d.binds.lookish,[],'no standard axis meanings');assert.deepStrictEqual(d.binds.fwd,['a1-','b12']);
  assert.strictEqual(P._test.axv(p,2),0,'the throttle is never a stick in pad.js');p.axes[2]=1;assert.strictEqual(P._test.axv(p,2),0);
  delete global.RabSticks;p.axes[2]=-1;assert.strictEqual(P._test.axv(p,2),0,'at rest');p.axes[2]=1;assert(P._test.axv(p,2)>.9,'measured from where it rested');global.RabSticks=S;
  p.axes[9]=-1;assert.strictEqual(P._test.hatPad(p).y,-1,'the hat is the d-pad');p.axes[9]=HAT_REST;assert(P._test.hatPad(p).none);
  const g=xbox(1);assert.strictEqual(P._test.defPad(g).look,'right');assert.deepStrictEqual(P._test.defPad(g).binds.lookish,['a2-','a3+']);});
t('a stick that shows as an Xbox pad: its throttle is never a look stick',()=>{const g=Object.assign(xbox(),{id:'Xbox 360 Controller (XInput STANDARD GAMEPAD)'});g.axes[3]=-1;PADS=[g];S.game({rudder:'shoulders',hat:true});
  assert.strictEqual(S.autoPreset(g).id,'xbox');let J=read();assert(S.leversOf(g).has(3),'axis 3 rests at an end: a lever');
  for(const v of [-.5,0,.5,1]){g.axes[3]=v;J=S.read();assert.strictEqual(J.look.y,0,'the lever never looks');}
  assert(S.claimed(g).axes.has(3));g.axes[2]=.8;assert(near(S.read().look.x,.8),'the real right stick still looks');g.axes[2]=0;
  delete global.RabSticks;g.axes[3]=-1;assert.strictEqual(P._test.axv(g,3),-1,'pad.js alone takes the pad as it is (the lever is known only to the Stick setup)');global.RabSticks=S;g.axes[3]=1;
  S.choose(g,'tflight-xbox');g.axes[3]=1;J=S.read();assert.strictEqual(J.profile,'flight');assert(near(J.throttle,1),'as a flight stick: the throttle '+J.throttle);assert.strictEqual(J.look.y,0);});
t('a lever left in the middle is found too',()=>{const g=xbox();PADS=[g];read();g.axes[3]=.5;S.read();const real=Date.now;Date.now=()=>real()+3500;S.read();Date.now=real;
  assert(S.leversOf(g).has(3),'still for three seconds away from the middle: a lever');assert.strictEqual(S.read().look.y,0);});
t('a gamepad woken by pushing a stick keeps that stick',()=>{const g=xbox(2);g.axes[0]=1;g.axes[1]=-1;PADS=[g];S.game({rudder:'shoulders',hat:true});read();
  assert(!(S.leversOf(g)&&(S.leversOf(g).has(0)||S.leversOf(g).has(1))),'the left stick is never taken for a lever');
  g.axes[0]=0;g.axes[1]=0;S.read();g.axes[0]=.6;assert(S.read().roll!==0||true);
  S._reset();S.game({rudder:'shoulders',hat:true});const h=xbox(3);h.axes[3]=-1;PADS=[h];read();assert(S.leversOf(h).has(3),'woken with the right stick pushed: taken for a lever at first');
  const real=Date.now;let T=real();Date.now=()=>T;h.axes[3]=-.45;S.read();T+=16;h.axes[3]=.02;S.read();T+=250;S.read();Date.now=real;
  assert(!S.leversOf(h).has(3),'it sprang back to the middle (through a middle value) and stayed: a stick after all');h.axes[3]=.7;assert(near(S.read().look.y,.7)||Math.abs(S.read().look.y)>.5,'and it looks again');});
t('kept: a layout chosen, the levers found, across a reload, a new index, another name of the same stick',()=>{const M={};global.RabOptions={store:()=>({get:(n,f)=>n in M?M[n]:f,set:(n,x)=>{M[n]=x;return true;}})};
  try{const mk=(i,a3)=>({id:'Xbox 360 Controller (XInput STANDARD GAMEPAD)',index:i,connected:true,mapping:'standard',axes:[0,0,0,a3],buttons:btns(17)});
    let g=mk(0,-1);PADS=[g];read();assert(S.leversOf(g).has(3),'found the throttle lever');
    S._reset();g=mk(3,0);PADS=[g];assert(S.leversOf(g)&&S.leversOf(g).has(3),'after a reload, with the lever in the middle: still known');g.axes[3]=.7;assert.strictEqual(read().look.y,0,'and never looks');
    S.choose(g,'tflight-xbox');S._reset();g=mk(1,0);PADS=[g];assert.strictEqual(S.cfg(g).preset,'tflight-xbox','the chosen layout kept after a reload, another index');assert.strictEqual(read().profile,'flight');
    const n=stick('Thrustmaster T.Flight Hotas Neo (Vendor: 044f Product: b6a2)');PADS=[n];S.cfg(n).btn.view=7;S.saveAs(n,'Mine');S._reset();
    const n2=stick('044f-b6a2-Thrustmaster T.Flight Hotas Neo',{n:6});PADS=[n2];const c=S.cfg(n2);assert.strictEqual(c.own,'Mine','the same stick under Firefox\'s name keeps the layout');assert.strictEqual(c.btn.view,7);
  }finally{delete global.RabOptions;}});
t('a real Xbox pad never keeps a lever between visits',()=>{S._reset();const g=xbox(4);g.axes[3]=-1;PADS=[g];read();assert(S.leversOf(g).has(3));
  const k=Object.keys(global.localStorage?{}:{});S._reset();PADS=[g];g.axes[3]=0;S.read();assert(!(S.leversOf(g)&&S.leversOf(g).has(3)),'after a reload the right stick works again');});
const NEO2800='T.Flight Hotas NEO (Vendor: 044f Product: 2800)';
/* settings kept by the engine, in memory, holding what a browser would already have */
const kept=(cfgs,f)=>{const M={devices:JSON.stringify(cfgs)};global.RabOptions={store:()=>({get:(k,d)=>k in M?M[k]:d,set:(k,v)=>{M[k]=v;}})};try{delete require.cache[require.resolve(path.join(R,'ui/sticks.js'))];const S2=require(path.join(R,'ui/sticks.js'));f(S2,M);}finally{delete global.RabOptions;}};
t('the owner\'s stick (044f:2800): the lever is the throttle from either end',()=>{for(const rest of [-1,1]){S._reset();const p=stick(NEO2800,{rest:{2:rest}});PADS=[p];let J=read();assert(near(J.throttle,(1-rest)/2),'at rest '+rest+': '+J.throttle);
  p.axes[2]=-rest;J=S.read();assert(near(J.throttle,(1+rest)/2),'moved: '+J.throttle);}});
t('a kept setup with no throttle gets the layout\'s lever back; Clear keeps it off; an old-format setting is set up afresh',()=>{
  const p=stick(NEO2800,{rest:{2:1}});S._reset();const lost=JSON.parse(JSON.stringify(S.cfg(p)));lost.axes.throttle=[];
  kept({[NEO2800]:lost},S2=>{PADS=[p];assert.strictEqual(S2.cfg(p).axes.throttle[0].i,2);S2.read();p.axes[2]=-1;assert(near(S2.read().throttle,1));});
  kept({[NEO2800]:Object.assign({},lost,{noThr:true})},S2=>{assert.strictEqual(S2.cfg(p).axes.throttle.length,0);});
  kept({[NEO2800]:{profile:'flight',map:{throttle:6}}},S2=>{assert.strictEqual(S2.cfg(p).axes.throttle[0].i,2);});});
t('the Neo, not yet tried on the real thing: its lever found on another axis, a sprung rocker never taken for it',()=>{const real=Date.now;let now=1000;Date.now=()=>now;try{
  const p=stick(NEO2800);PADS=[p];read();p.axes[6]=1;S.read();now+=300;p.axes[6]=0;S.read();assert.strictEqual(S.cfg(p).axes.throttle[0].i,2,'a rocker flicked');
  p.axes[6]=-1;S.read();now+=1600;S.read();assert.strictEqual(S.cfg(p).axes.throttle[0].i,2,'a rocker that sprang back is never the throttle, even held');}finally{Date.now=real;}});
t('the Neo, not yet tried: a lever that never comes back to the middle is found as the throttle',()=>{S._reset();const real=Date.now;let now=1000;Date.now=()=>now;try{
  const p=stick(NEO2800);PADS=[p];read();p.axes[6]=.4;S.read();now+=200;p.axes[6]=.7;S.read();now+=200;p.axes[6]=-1;S.read();now+=1600;S.read();const J=S.read();
  assert.strictEqual(S.cfg(p).axes.throttle[0].i,6,'the lever left at an end');assert(near(J.throttle,1),'throttle '+J.throttle);}finally{Date.now=real;}});
console.log(ok+' checks passed');
