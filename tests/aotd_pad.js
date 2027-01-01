/* Aces of the Deep's controller bindings (aotd/aotdpad.js on the shared input/pad.js and ui/sticks.js), with a pretend
   standard pad and flight stick and a small pretend page. No game files, no network.   node tests/aotd_pad.js */
'use strict';
const path=require('path'),ROOT=path.join(__dirname,'..');
let fails=0,n=0;const check=(ok,what)=>{n++;if(!ok){fails++;console.log('FAIL  '+what);}};
/* ---- the page */
const L={c:{},b:{}};
global.addEventListener=(t,f,cap)=>{const m=cap?L.c:L.b;(m[t]=m[t]||[]).push(f);};
function emit(e){let stop=false;e.preventDefault=()=>{};e.stopImmediatePropagation=()=>{stop=true;};e.stopPropagation=()=>{stop=true;};for(const m of [L.c,L.b])for(const f of m[e.type]||[]){if(stop)return true;f(e);}return true;}
global.KeyboardEvent=class{constructor(type,o){Object.assign(this,o,{type});}};
class El{constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.style={};this.hidden=false;this.id='';this.className='';const s=new Set();this.classList={add:(...a)=>a.forEach(x=>s.add(x)),remove:(...a)=>a.forEach(x=>s.delete(x)),contains:x=>s.has(x),toggle:()=>{}};}
  appendChild(c){c.parent=this;this.children.push(c);return c;}append(...a){a.forEach(c=>this.appendChild(c));}set innerHTML(v){this.children=[];}get innerHTML(){return '';}
  setAttribute(k,v){this[k]=v;}addEventListener(){}focus(){}scrollIntoView(){}click(){if(this.onclick)this.onclick();}closest(){return null;}
  all(){return this.children.reduce((a,c)=>a.concat(c,c.all()),[]);}
  get isShown(){for(let e=this;e;e=e.parent)if(e.hidden)return false;return true;}
  getClientRects(){return this.isShown?[1]:[];}
  getBoundingClientRect(){const i=this.parent?this.parent.children.indexOf(this):0;return {left:(i%5)*100,top:Math.floor(i/5)*50,width:90,height:40};}
  contains(x){return this.all().includes(x);}
  querySelector(s){return this.querySelectorAll(s)[0]||null;}
  querySelectorAll(s){return this.all().filter(e=>s[0]==='#'?e.id===s.slice(1):s[0]==='.'?(e.classList.contains(s.slice(1))||e.className===s.slice(1)):s.startsWith('button')?e.tagName==='BUTTON':false);}}
const body=new El('body'),head=new El('head');body.dispatchEvent=emit;
global.document={body,head,createElement:t=>new El(t),querySelector:s=>body.querySelector(s),querySelectorAll:s=>body.querySelectorAll(s),addEventListener(){},getElementById:id=>body.querySelector('#'+id)};
const mem={};global.localStorage={getItem:k=>k in mem?mem[k]:null,setItem:(k,v)=>{mem[k]=String(v);},removeItem:k=>{delete mem[k];}};
global.getComputedStyle=()=>({visibility:'visible',display:'block'});
const rafs=[];global.requestAnimationFrame=f=>{rafs.push(f);return rafs.length;};
const mkpad=(id,mapping,axes)=>({id,index:0,connected:true,mapping,axes,buttons:Array.from({length:17},()=>({pressed:false,value:0}))});
let pad=mkpad('Test pad (STANDARD GAMEPAD)','standard',[0,0,0,0]);
Object.defineProperty(global,'navigator',{value:{getGamepads:()=>[pad],language:'en'},configurable:true});
global.window=global;
let now=0;const step=(k=1)=>{for(let i=0;i<k;i++){now+=50;const q=rafs.splice(0);for(const f of q)f(now);}};
global.RabSticks=require(path.join(ROOT,'ui/sticks.js'));
require(path.join(ROOT,'input/pad.js'));
const AP=require(path.join(ROOT,'aotd/aotdpad.js'));
/* ---- a pretend game behind it */
const log=[];const say=(...a)=>log.push(a.join(':'));
const boat={orders:{telegraph:'stop',rudder:0},depth:0,surfaced:true,spec:{periscopeDepth:12}};
const P={world:{boat,tubes:[{n:1,load:'T I',reload:0},{n:2,load:'T II',reload:0}],stock:{bow:{'T I':1},stern:{'T II':1}},set:{type:'T I'}},log:[{kind:'radio'},{kind:'radio'}],over:null,
  order:(w,v)=>{say('order',w,v);if(w==='telegraph'||w==='rudder')boat.orders[w]=v;}};
const ui={station:'control',look:0,zoom:1.5,menu:-1,status:false};
let mode='sea',paused=false;
const rooms={screen:'SINGLE',dialog:null,state:{texts:{},lists:{}},films:null,items:()=>[{type:1,x:10,y:10,w:100,h:12,key:13},{type:1,x:10,y:40,w:100,h:12},{type:1,x:10,y:70,w:100,h:12}],
  move(){},click:(x,y)=>say('click',x,y),key:c=>say('roomkey',c)};
const PAD=AP.create({mode:()=>mode,sea:()=>P,ui,rooms:()=>rooms,act:r=>say('act',r.pick,typeof r.value==='object'?JSON.stringify(r.value):r.value),toast(){},pause(){paused=!paused;say('pause');},
  menu:()=>say('menu'),menuOpen:()=>false,askAbort:()=>say('askAbort'),answerAbort:y=>{say('abort',y);ui.ask=null;},click(){}});
addEventListener('keydown',e=>say('key',e.code));addEventListener('keyup',e=>say('up',e.code));
const press=(b,v=true)=>{pad.buttons[b]={pressed:v,value:v?1:0};};
const tap=b=>{log.length=0;press(b);step(2);press(b,false);step(2);return log.filter(l=>!l.startsWith('up:'));};
const push=(a,v)=>{log.length=0;pad.axes[a]=v;step(2);pad.axes[a]=0;step(2);return log.filter(l=>!l.startsWith('up:'));};
const has=(l,x)=>l.includes(x);
step(3);
/* ---- every default binding at sea */
const sea=[[0,'key:Space','A locks'],[2,'order:fire:next','X fires'],[3,'key:KeyP','Y periscope depth'],[10,'key:KeyC','L3 crash dive'],[11,'key:KeyZ','R3 zoom'],[7,'order:telegraph:1/3','RT telegraph up'],[6,'order:telegraph:stop','LT telegraph down'],[9,'menu','Menu: Rabblings menu']];
for(const [b,w,what] of sea){const l=tap(b);check(has(l,w),what+' ('+l+')');}
tap(5);check(ui.station==='scope','RB next station');tap(4);check(ui.station==='control','LB station before');
check(has(push(0,-1),'order:rudder:-0.25'),'left stick: rudder left');check(has(push(0,1),'order:rudder:0'),'left stick: rudder right');
check(has(push(1,-1),'key:Equal'),'left stick up: time faster');check(has(push(1,1),'key:Minus'),'left stick down: time slower');
check(has(push(2,-1),'key:Comma'),'right stick: view left');check(has(push(2,1),'key:Period'),'right stick: view right');
check(has(push(3,-1),'order:scope:true'),'right stick up: periscope up');check(has(push(3,1),'order:scope:false'),'right stick down: periscope down');
ui.look=0;pad.axes[2]=1;step(2);for(let i=0;i<10;i++)PAD.tick(.1);pad.axes[2]=0;step(2);check(ui.look>.1,'a held right stick keeps turning ('+ui.look.toFixed(2)+')');
const at=ui.look;PAD.tick(1);check(ui.look===at,'and stops when let go');
check(has(tap(13),'order:depth:22'),'d-pad down: deeper');boat.surfaced=false;boat.depth=50;check(has(tap(12),'order:depth:40'),'d-pad up: shallower');
boat.depth=12;check(has(tap(12),'order:depth:surface'),'d-pad up at periscope depth: surface');
tap(14);check(ui.padTube===1,'d-pad left selects tube 1');tap(14);check(ui.padTube===2,'and tube 2');check(has(tap(2),'order:fire:2'),'X fires the selected tube');
check(has(tap(15),'key:KeyD'),'d-pad right: deck gun');
ui.station='chart';tap(1);check(ui.station==='control','B goes back to the control room');ui.menu=1;tap(1);check(ui.menu===-1,'B closes a popup first');
ui.report={};check(has(tap(2),'order:fire:next')||ui.padTube>0,'orders go on under a crew report');ui.report={};check(!has(tap(0),'key:Space')&&!ui.report,'A puts a crew report away without locking');
ui.ask={};check(has(tap(0),'abort:false'),'the abort question: A picks NO as it stands');ui.ask={};tap(12);check(has(tap(0),'abort:true'),'d-pad up then A: YES');ui.ask={};check(has(tap(1),'abort:false'),'B: NO');
P.over={};P.endWait=Infinity;tap(0);check(P.endWait===0,'A ends on the last words');P.over=null;
/* ---- the Orders panel: View opens it, it holds the sea, its buttons give the orders */
tap(8);const OP=body.querySelector('#aotdorders');check(OP&&!OP.hidden&&PAD.holding,'View opens Orders and holds the sea');
step(2);check(global.RabPad.mode==='menu','the controller moves through it as a menu');
log.length=0;tap(13);tap(15);check(!log.some(l=>/^(order|key:Keyboard)/.test(l)),'no orders leak to the sea from inside the panel');
tap(1);check(OP.hidden&&!PAD.holding,'B closes it');step(2);ui.station='chart';
const all=OP.all().filter(e=>e.tagName==='BUTTON');for(const c of PAD.commands)check(all.some(b=>b.dataset.k===c[0]),'Orders has '+c[0]);
const click=id=>{log.length=0;PAD.orders();all.find(b=>b.dataset.k===id).click();return log.slice();};
for(const c of PAD.commands){if(c[0]==='voice')continue;const before=JSON.stringify([ui,P.world.set,paused]);const l=click(c[0]);check(l.length>0||JSON.stringify([ui,P.world.set,paused])!==before||['logback','logon','st_nav'].includes(c[0]),'Orders "'+c[1]+'" does something');}
for(const [id,w] of [['abort','askAbort'],['blow','order:blow:'],['radio5','act:radio:{"radio":5}'],['silent','act:attack:silent'],['tube4','order:fire:4'],['surface','key:KeyS'],['home','key:KeyG'],['st_log','key:F8']])check(has(click(id),w),'Orders '+id+' -> '+w);
/* a button held as a panel closes does nothing more until let go */
PAD.orders();step(2);press(0);step(1);PAD.close();log.length=0;step(3);check(!has(log,'key:Space'),'A held over from a panel does not lock');press(0,false);step(2);
/* every action is a row in the shared Controls tab: each command can be given a button there */
check(PAD.actions.every(a=>a.id&&a.label&&Array.isArray(a.pad)),'every action can be remapped');
const binds={};for(const a of global.RabPad.prefs?PAD.actions:[])for(const b of a.pad)(binds[b]=binds[b]||[]).push(a.id);
check(Object.values(binds).every(v=>v.length===1),'no control has two jobs ('+JSON.stringify(Object.entries(binds).filter(e=>e[1].length>1))+')');
/* a remapped button works */
global.RabPad.prefs.binds['cmd_blow']=['b16'];check(has(tap(16),'order:blow:'),'a button given in Controls runs its order');
/* ---- the menus (the original's screens): the frame moves and presses; sea orders stay quiet */
mode='shell';log.length=0;tap(13);check(PAD.focus&&PAD.focus.y===10,'menus: the first press shows the frame on the default button');
tap(13);check(PAD.focus.y===40,'d-pad moves it down');push(1,1);check(PAD.focus.y===70,'so does the left stick');tap(12);
check(has(tap(0),'click:60:46'),'A presses the framed button');check(has(tap(1),'roomkey:Escape'),'B goes back');
rooms.screen='MAIN';check(!has(tap(1),'roomkey:Escape'),'B never leaves the game from the main menu');rooms.screen='SINGLE';
log.length=0;tap(2);tap(7);tap(4);check(!log.some(l=>l.startsWith('order')),'sea orders do nothing in the menus');
/* ---- a flight stick: helm on roll, telegraph on the throttle, the trigger fires */
mode='sea';ui.padTube=0;boat.orders={telegraph:'stop',rudder:0};pad=mkpad('Thrustmaster T.16000M','',[0,0,0,0,0,0,1,0,0,3.29]);global.RabSticks._reset();step(5);
log.length=0;pad.axes[0]=.9;step(3);check(log.some(l=>/^order:rudder:0\.(5|75)|^order:rudder:1/.test(l)),'stick right: rudder right ('+log+')');pad.axes[0]=0;step(3);check(boat.orders.rudder===0,'stick centred: amidships');
log.length=0;pad.axes[6]=-1;step(3);check(has(log,'order:telegraph:flank'),'throttle forward: flank ('+log+')');
log.length=0;press(0);step(2);press(0,false);step(2);check(log.some(l=>l.startsWith('order:fire')),'the trigger fires ('+log+')');
console.log('aotd pad: '+(n-fails)+' of '+n+' checks passed');process.exit(fails?1:0);
