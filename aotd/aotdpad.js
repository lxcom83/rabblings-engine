/* Rabblings Engine: Aces of the Deep on a controller. Our own code. The buttons are read by the shared input/pad.js (and a
   flight stick's levers by ui/sticks.js); this file says what they do. Plain keys are pressed for the game's own key handler
   (aotd/aotdmain.js), so keyboard and controller give the same orders; the rest call the page's orders directly.
     The menus (the original's screens on the canvas): d-pad or left stick moves a frame, A presses, B goes back.
     At sea: the table SEA below. View opens Orders, a panel with every order there is (also a button on touch screens).
   RabAotdPad.create(H) -> {holding, tick(dt), frame(dt), ringShell(D), ringSea(D), pointer(), touchName(), orders(), close()}
     H: mode(), sea(), ui, rooms(), act(r), toast(t), pause(), paused(), menu(), menuOpen(), askAbort(), answerAbort(y), click()
   docs/CONTROLLERS.md has the table. */
(function(root){
'use strict';
const TAU=Math.PI*2,TELE=['back','stop','1/3','2/3','full','flank'],ROUND=['control','scope','uzo','bridge','chart','torpedo','damage','log','notes'];
const RADIO=['Status report','Ask for orders','Contact report','Battle results','Distress call','Ask for escort'];
const CSS='.aotdpanel{position:fixed;inset:0;z-index:7;background:#000b;display:flex;align-items:center;justify-content:center;padding:8px;font:14px system-ui,sans-serif;color:#eadfc4;touch-action:auto}'+
 '.aotdpanel[hidden]{display:none}.aotdpanel .in{background:#1b1b24;border:1px solid #6a6a86;border-radius:10px;padding:10px 12px;width:min(680px,100%);max-height:100%;overflow:auto;box-sizing:border-box}'+
 '.aotdpanel h3{margin:8px 0 4px;font-size:13px;color:#e8c878}.aotdpanel .g{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:5px}'+
 '.aotdpanel button{min-height:40px;background:#33333f;color:#f1ecdc;border:1px solid #6a6a86;border-radius:6px;font:inherit;cursor:pointer}';
function create(H){
  const ui=H.ui,P=()=>H.sea(),R=()=>H.rooms();
  let block=false,padNav=false,focus=null,askNo=true,holding=false,wasPaused=false;const rep=new Map();
  const atSea=()=>H.mode()==='sea'&&!!P();
  const modal=()=>atSea()&&(!!ui.ask||!!P().over);   /* a crew's popup stops nothing: A or B only puts it away */
  const ready=()=>!block&&atSea()&&!modal();
  /* a key pressed for the game's own handler (marked as ours, so a key the player moved is not taken twice) */
  function key(code,mod){const send=type=>{const e=new KeyboardEvent(type,Object.assign({code,key:/^Key/.test(code)?code.slice(3).toLowerCase():/^Digit/.test(code)?code.slice(5):code,bubbles:true,cancelable:true},mod||{}));e.rabpad=true;document.body.dispatchEvent(e);};send('keydown');send('keyup');}
  const pick=(p,v)=>()=>H.act({pick:p,value:v});
  const order=(w,v)=>()=>P().order(w,typeof v==='function'?v():v);
  const station=n=>()=>{ui.station=n;ui.menu=-1;ui.nav=false;};
  const turnStation=d=>()=>{const i=ROUND.indexOf(ui.station);ui.station=ROUND[((i<0?0:i)+d+ROUND.length)%ROUND.length];ui.menu=-1;ui.nav=false;H.toast(ui.station);};
  const telegraph=d=>()=>{const i=Math.max(0,TELE.indexOf(P().world.boat.orders.telegraph)),v=TELE[Math.max(0,Math.min(TELE.length-1,i+d))];P().order('telegraph',v);H.toast('Engines: '+v);};
  const rudder=d=>{const v=Math.max(-1,Math.min(1,(P().world.boat.orders.rudder||0)+d*.25));P().order('rudder',v);H.toast(v?'Rudder '+(v<0?'left ':'right ')+Math.abs(v*100)+'%':'Rudder amidships');};
  const depth=d=>{const B=P().world.boat,pd=B.spec.periscopeDepth;
    if(d<0){if(B.surfaced)return;if(Math.round(B.depth)<=pd+1){P().order('depth','surface');H.toast('Surface');return;}P().order('depth',Math.max(pd,Math.round(B.depth)-10));H.toast('Up 10 m');}
    else{P().order('depth',Math.round(Math.max(B.depth,pd))+10);H.toast('Down 10 m');}};
  const tubeName=t=>'Tube '+t.n+': '+(t.load||'empty');
  function nextTube(){const L=P().world.tubes;if(!L.length)return;const i=L.findIndex(t=>t.n===ui.padTube),t=L[(i+1)%L.length];ui.padTube=t.n;H.toast(tubeName(t));}
  function fire(){const t=P().world.tubes.find(q=>q.n===ui.padTube);P().order('fire',t&&t.load&&!(t.reload>0)?t.n:'next');}
  function nextType(){const W=P().world,L=Object.keys(Object.assign({},W.stock.bow,W.stock.stern));if(!L.length)return;W.set.type=L[(L.indexOf(W.set.type)+1)%L.length];H.toast(W.set.type);}
  function logPage(d){const n=P().log.filter(l=>l.kind!=='crew').length;ui.station='log';if(!n)return;const k=ui.logN!==n||ui.logPage===undefined||ui.logPage===null?n-1:ui.logPage;ui.logN=n;ui.logPage=Math.max(0,Math.min(n-1,k+d));}
  const zoomChart=d=>()=>{ui.chartZoom=Math.max(0,Math.min(6,(ui.chartZoom===undefined?4:ui.chartZoom)+d));ui.station='chart';ui.nav=false;};
  /* ---- every order at sea: [id, words, {key|run, pad, hide}]; a group heading is a string. key: a plain key of the game's */
  const SEA=['Orders',
    ['pause','Pause',{run:()=>H.pause()}],
    'Views',
    ['st_control','Control room',{key:'F1'}],['st_scope','Periscope',{key:'F2'}],['st_uzo','UZO',{key:'F3'}],['st_bridge','Bridge',{key:'F4'}],['st_chart','Chart',{key:'F5'}],
    ['st_torpedo','Torpedo room',{key:'F6'}],['st_damage','Damage',{key:'F7'}],['st_log','Radio log',{key:'F8'}],['st_notes','Notes',{key:'F9'}],['st_radio','Older log',{key:'Digit0'}],
    ['st_camera','Torpedo camera',{key:'Digit9'}],['st_nav','Navigation map',{run:()=>{ui.station='chart';ui.nav=!ui.nav;ui.navC=null;}}],
    ['cursor','Point on screen',{run:()=>{if(ui.cursor){ui.cursor=null;return;}if(ui.station!=='chart'){ui.station='chart';ui.nav=false;}ui.cursor={x:H.centre?H.centre[0]:120,y:H.centre?H.centre[1]:90};padNav=true;H.toast('Stick or d-pad moves the cross, A presses, B puts it away');}}],
    ['prev','Station before',{run:turnStation(-1),pad:['b4']}],['next','Next station',{run:turnStation(1),pad:['b5']}],
    'Attack',
    ['lock','Lock target',{key:'Space'}],['fire','Fire torpedo',{run:fire,pad:['b2']}],['firestern','Fire stern',{run:pick('attack','stern')}],['tube','Select tube',{run:nextTube}],
    ['type','Torpedo type',{run:nextType}],['gun','Deck gun',{key:'KeyD'}],['gunfire','Gun: fire',{run:pick('attack','gun')}],['info','Target facts',{key:'KeyI'}],['aa','AA gun',{key:'KeyA'}],
    ['tube1','Fire tube 1',{run:order('fire',1)}],['tube2','Fire tube 2',{run:order('fire',2)}],['tube3','Fire tube 3',{run:order('fire',3)}],['tube4','Fire tube 4',{run:order('fire',4)}],['tube5','Fire tube 5',{run:order('fire',5)}],['tube6','Fire tube 6',{run:order('fire',6)}],
    'Dive',
    ['periscope','Periscope depth',{key:'KeyP',pad:['b3']}],['surface','Surface',{key:'KeyS'}],['crash','Crash dive',{key:'KeyC',pad:['b10']}],['blow','Blow tanks',{run:order('blow')}],
    ['level','Level off',{key:'Numpad5'}],['scopeup','Raise scope',{run:order('scope',true),pad:['a3-']}],['scopedown','Lower scope',{run:order('scope',false),pad:['a3+']}],
    ['silent','Silent running',{run:pick('attack','silent')}],['bold','Decoy (Bold)',{run:order('bold')}],
    'Look',
    ['viewL','View left',{key:'Comma',pad:['a2-']}],['viewR','View right',{key:'Period',pad:['a2+']}],['zoom','Zoom',{key:'KeyZ',pad:['b11']}],['ahead','View ahead',{key:'KeyV'}],
    'Helm and engines',
    ['course','Steer to view',{key:'KeyH'}],['midships','Amidships',{run:order('rudder',0)}],['port','Hard port',{run:order('rudder',-1)}],['stbd','Hard starboard',{run:order('rudder',1)}],
    ['slowdown','Telegraph down',{run:telegraph(-1),pad:['b6']}],['speedup','Telegraph up',{run:telegraph(1),pad:['b7']}],
    ['astern','Back',{key:'Digit1'}],['stop','Stop',{key:'Digit2'}],['third','1/3',{key:'Digit3'}],['twothirds','2/3',{key:'Digit4'}],['full','Full',{key:'Digit5'}],['flank','Flank',{key:'Digit6'}],['home','Head home',{key:'KeyG'}],
    'Time and chart',
    ['time1','Time x1',{key:'Enter'}],['timeup','Time faster',{key:'Equal'}],['timedown','Time slower',{key:'Minus'}],['watchstart','Stopwatch start',{run:pick('watch','start')}],['watchstop','Stopwatch stop',{run:pick('watch','stop')}],
    ['chartin','Chart in',{run:zoomChart(-1)}],['chartout','Chart out',{run:zoomChart(1)}],['logback','Log: older',{run:()=>logPage(-1)}],['logon','Log: newer',{run:()=>logPage(1)}],
    'Reports',
    ['status','Status',{run:pick('report','status')}],['battery','Battery',{key:'KeyB'}],['fuel','Fuel',{key:'KeyF'}],['air','Air',{key:'KeyO'}],['damage','Hull',{run:pick('report','damage')}],
    ['contacts','Contacts',{run:pick('report','contacts')}],['listen','Sound bearings',{run:pick('sound','listen')}],['last','Last report',{key:'Backspace'}],['statusline','Status line',{run:()=>{ui.status=!ui.status;}}],
    'Radio'].concat(RADIO.map((w,i)=>['radio'+i,w,{run:pick('radio',{radio:i})}]),['Mission',
    ['voice','Mic',{run:()=>{const m=document.querySelector('.rab-mic');if(m&&m.getClientRects().length)m.click();else H.toast('Voice is off (Rabblings menu, Controls).');}}],
    ['abort','End mission',{run:()=>H.askAbort()}]]);
  const CMD=SEA.filter(x=>typeof x!=='string');
  function run(c){const o=c[2];if(o.key)key(o.key);else o.run();}
  /* ---- the panels: Orders, and the letters for a commander's name (no keyboard needed) */
  const style=document.createElement('style');style.textContent=CSS;document.head.appendChild(style);
  function panel(id){const box=document.createElement('div');box.id=id;box.className='aotdpanel';box.hidden=true;box.setAttribute('role','dialog');const inn=document.createElement('div');inn.className='in';box.appendChild(inn);document.body.appendChild(box);
    box.addEventListener('pointerdown',e=>{if(e.target===box)close();});return {box,inn};}
  const OP=panel('aotdorders'),NP=panel('aotdname');
  const button=(to,words,id,fn,tip)=>{const b=document.createElement('button');b.textContent=words;b.dataset.k=id;b.title=tip||words;b.onclick=fn;to.appendChild(b);return b;};
  const grid=(inn,head)=>{if(head){const h=document.createElement('h3');h.textContent=head;inn.appendChild(h);}const g=document.createElement('div');g.className='g';inn.appendChild(g);return g;};
  {let g=null;for(const x of SEA){if(typeof x==='string'){g=grid(OP.inn,x);if(x==='Orders'){button(g,'Resume','resume',()=>close());button(g,'Rabblings','rabblings',()=>{close();H.menu();});}continue;}
    button(g,x[1],x[0],()=>{close();if(!atSea())return;if(x[0]==='pause'){H.pause();return;}run(x);},x[1]+(x[2]&&typeof x[2].key==='string'?' (key '+x[2].key+')':''));}}
  const open=()=>!OP.box.hidden||!NP.box.hidden;
  function orders(){if(!atSea()||modal()||open())return;OP.box.hidden=false;holding=true;OP.inn.scrollTop=0;}
  function close(){if(!open())return;OP.box.hidden=true;NP.box.hidden=true;holding=false;block=true;}
  function nameKeys(){const Rm=R();if(!Rm)return;NP.inn.innerHTML='';const get=()=>Rm.state.texts['Player Name']||'',shown=document.createElement('h3');
    const show=()=>{shown.textContent='Name: '+get()+'_';};const set=v=>{Rm.state.texts['Player Name']=v.slice(0,20);show();};show();NP.inn.appendChild(shown);const g=grid(NP.inn);
    for(const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-.')button(g,ch,'ch'+ch,()=>{const v=get();set(v+(v&&!/[ -]$/.test(v)?ch.toLowerCase():ch));});
    button(g,'Space','space',()=>set(get()+' '));button(g,'Delete','del',()=>set(get().slice(0,-1)));button(g,'Done','done',close);NP.box.hidden=false;}
  /* while a panel is up the keys are its own (Escape, which B sends, closes it); F10 is the Rabblings menu's */
  addEventListener('keydown',e=>{if(!open()||e.code==='F10'||(H.menuOpen&&H.menuOpen()))return;e.stopImmediatePropagation();if(e.code==='Escape'){e.preventDefault();close();}},true);
  /* a held key of ours repeats, as a held key on a keyboard does */
  const REPEAT={Comma:1,Period:1};
  addEventListener('keydown',e=>{if(e.rabpad&&REPEAT[e.code]&&!rep.has(e.code))rep.set(e.code,{fn:()=>{const s=ui.zoom>3?.01:.05;ui.look+=e.code==='Comma'?-s:s;},every:.07,t:-.3});},true);
  addEventListener('keyup',e=>{rep.delete(e.code);},true);
  const hold=(id,fn,every)=>{fn();rep.set(id,{fn,every,t:0});};
  /* ---- the menus: the frame moves between the screen's own buttons, boxes and list rows */
  function targets(){const Rm=R();if(!Rm)return [];const out=[],st=Rm.state||{},D=Rm.dialog;
    for(const it of Rm.items()){if(it.type===9){const L=D?D.list:st.lists&&st.lists[it.name];if(!L||!L.rows)continue;const rh=it.look===1010?9:10,n=Math.min(L.rows.length-(L.top||0),Math.floor(it.h/rh));
        for(let k=0;k<n;k++)out.push({x:it.x,y:it.y+1+k*rh,w:it.w,h:rh,row:(L.top||0)+k,sel:(L.top||0)+k===L.sel});}
      else if(it.type===1||it.type===14||it.type===17||it.type===15)out.push({x:it.x,y:it.y,w:it.w,h:it.h,key:it.key,field:it.type===15?it.name:null});}
    return out;}
  const mid=t=>[t.x+t.w/2,t.y+t.h/2];
  function current(L){const Rm=R(),id=Rm.screen+(Rm.dialog?'+'+Rm.dialog.tem:'');if(!L.length)return null;
    if(focus&&focus.id===id){let best=null,bd=1e9;for(const t of L){const [x,y]=mid(t),d=Math.hypot(x-focus.x,y-focus.y);if(d<bd){bd=d;best=t;}}return best;}
    return L.find(t=>t.sel)||L.find(t=>t.key===13)||L[0];}
  function setFocus(t){const Rm=R(),[x,y]=mid(t);focus={id:Rm.screen+(Rm.dialog?'+'+Rm.dialog.tem:''),x,y};Rm.move(Math.floor(x),Math.floor(y));}
  const film=()=>{const F=R()&&R().films;return !!(F&&F.active);};
  function move(dir){if(film())return;const L=targets(),cur=current(L);if(!cur)return;if(!padNav||!focus){padNav=true;setFocus(cur);return;}
    const [cx,cy]=mid(cur);let best=null,bs=1e9;for(const t of L){if(t===cur)continue;const [x,y]=mid(t),dx=x-cx,dy=y-cy,along=dir==='up'?-dy:dir==='down'?dy:dir==='left'?-dx:dx,side=dir==='up'||dir==='down'?Math.abs(dx):Math.abs(dy);
      if(along<3)continue;const s=along+side*2;if(s<bs){bs=s;best=t;}}
    if(best)setFocus(best);}
  function choose(){const Rm=R();if(!Rm)return;if(film()){Rm.click(0,0,1);return;}const t=current(targets());if(!t)return;
    if(!padNav){padNav=true;setFocus(t);}else{const [x,y]=mid(t);setFocus(t);Rm.click(Math.floor(x),Math.floor(y),1);if(H.click)H.click();if(t.field)nameKeys();}}
  function goBack(){const Rm=R();if(!Rm)return;if(film()){Rm.click(0,0,1);return;}if(!Rm.dialog&&/^MAIN(_CD)?$/.test(Rm.screen))return;   /* B never leaves the game */Rm.key('Escape','');}
  /* ---- the controls that mean one thing in the menus and another at sea: up, down, left, right, choose, back */
  const cursorOn=()=>!!ui.cursor&&atSea()&&!modal();
  const nudge=dir=>{const c=ui.cursor;if(!c)return;if(dir==='left')c.x-=5;else if(dir==='right')c.x+=5;else if(dir==='up')c.y-=5;else c.y+=5;c.x=Math.max(2,Math.min(317,c.x));c.y=Math.max(2,Math.min(197,c.y));if(H.point)H.point(c.x,c.y);};
  function ctx(dir,sea){if(block)return;if(cursorOn()){if(dir&&!rep.has('cursor:'+dir))hold('cursor:'+dir,()=>nudge(dir),.08);return;}if(H.mode()==='shell'){if(dir)move(dir);return;}if(!atSea())return;
    if(ui.ask){if(dir){askNo=dir==='down'||dir==='right';padNav=true;}return;}if(modal())return;if(sea)sea();}
  function use(){if(block)return;if(H.mode()==='shell'){choose();return;}if(!atSea())return;
    if(P().over){P().endWait=0;return;}if(ui.ask){const yes=padNav&&!askNo;askNo=true;H.answerAbort(yes);return;}if(ui.report){ui.report=null;return;}if(ui.cursor){if(H.press)H.press(ui.cursor.x,ui.cursor.y);return;}key('Space');}
  function back(){if(block)return;if(H.mode()==='shell'){goBack();return;}if(!atSea())return;
    if(P().over){P().endWait=0;return;}if(ui.ask){askNo=true;H.answerAbort(false);return;}if(ui.report){ui.report=null;return;}
    if(ui.cursor){ui.cursor=null;return;}if(ui.menu>=0){ui.menu=-1;ui.sub=null;return;}ui.station='control';ui.nav=false;}
  const rel=(id,dir)=>()=>{rep.delete(id);if(dir)rep.delete('cursor:'+dir);};
  const act=(id,label,pad,press,release)=>({id,label,pad,press,release:release||(()=>{}),keys:[]});
  const actions=[
    act('use','Choose · lock target',['b0'],use),act('back','Back',['b1'],back),
    act('orders','Orders panel',['b8'],()=>{if(!block)orders();}),
    {id:'rabmenu',label:'Rabblings menu',pad:['b9'],key:'F10',always:true,press:()=>{close();H.menu();},release:()=>{}},
    act('up','Up · shallower',['b12'],()=>ctx('up',()=>hold('up',()=>depth(-1),.6)),rel('up','up')),
    act('down','Down · deeper',['b13'],()=>ctx('down',()=>hold('down',()=>depth(1),.6)),rel('down','down')),
    act('left','Left · select tube',['b14'],()=>ctx('left',nextTube),rel('left','left')),
    act('right','Right · deck gun',['b15'],()=>ctx('right',()=>key('KeyD')),rel('right','right')),
    act('rudL','Rudder left (menus: left)',['a0-'],()=>ctx('left',()=>hold('rudL',()=>rudder(-1),.4)),rel('rudL','left')),
    act('rudR','Rudder right (menus: right)',['a0+'],()=>ctx('right',()=>hold('rudR',()=>rudder(1),.4)),rel('rudR','right')),
    act('stickU','Time faster (menus: up)',['a1-'],()=>ctx('up',()=>key('Equal')),rel('stickU','up')),
    act('stickD','Time slower (menus: down)',['a1+'],()=>ctx('down',()=>key('Minus')),rel('stickD','down'))];
  for(const c of CMD){const o=c[2],a={id:'cmd_'+c[0],label:c[1],pad:o.pad||[]};
    if(o.key){a.key=o.key;}else{a.keys=[];a.press=()=>{if(ready()||(c[0]==='pause'&&!block&&atSea()))o.run();};a.release=()=>{};}
    actions.push(a);}
  RabPad.setup({game:'aotd',title:'Aces of the Deep',actions,menus:['#load','#lib','#aotdname','#aotdorders','.rab-menu'],touch:{sel:'#keys'}});
  /* ---- a flight stick (ui/sticks.js): the helm on roll, the telegraph on the throttle lever, its own trigger and buttons */
  let sRud=null,sTele=null,sHeld={};
  const band=t=>t<.08?0:t<.2?1:t<.4?2:t<.6?3:t<.85?4:5;
  function stick(){const S=root.RabSticks;if(!S||!navigator.getGamepads||![...navigator.getGamepads()].some(p=>p&&p.mapping!=='standard')){sRud=sTele=null;sHeld={};return;}
    if(root.RabPad.mode==='menu')return;const J=S.read();if(!J.pad||J.std){sHeld={};return;}const was=sHeld;sHeld=Object.assign({},J.held);const hit=k=>sHeld[k]&&!was[k];
    if(hit('rabmenu')){H.menu();return;}
    if(hit('fire')){if(H.mode()==='shell'){padNav=true;choose();}else if(atSea()&&(modal()||ui.report))use();else if(ready())fire();}
    if(hit('slew'))back();
    if(!ready()){return;}
    if(hit('menu'))orders();if(hit('view'))turnStation(1)();if(hit('target'))key('Space');if(hit('zoom'))key('KeyZ');if(hit('pause'))H.pause();if(hit('fire2'))key('KeyD');if(hit('arms'))nextTube();
    const r=Math.round(J.roll*4)/4;if(sRud===null)sRud=r;else if(r!==sRud){sRud=r;P().order('rudder',r);}
    if(J.throttle!==null){const b=band(J.throttle);if(sTele===null)sTele=b;else if(b!==sTele){sTele=b;P().order('telegraph',TELE[b]);H.toast('Engines: '+TELE[b]);}}}
  const held=()=>{const L=navigator.getGamepads?[...navigator.getGamepads()].filter(Boolean):[];return L.some(p=>p.buttons.some(b=>b&&(b.pressed||b.value>.5))||(p.mapping==='standard'&&p.axes.some(v=>Math.abs(v)>.5)));};
  /* a button that picked something in a panel or menu does nothing more until let go */
  function watch(){if(root.RabPad.mode==='menu'){block=true;rep.clear();}else if(block&&!held())block=false;stick();}
  const RAF=f=>root.RabClock?root.RabClock.real.raf(f):requestAnimationFrame(f);(function loop(){RAF(loop);watch();})();
  function tick(dt){if(!atSea()||holding)return;for(const r of rep.values()){r.t+=dt;if(r.t>=r.every){r.t=0;r.fn();}}}
  /* ---- the frame on the screen: only while a controller is being used */
  function ink(pal,c){let k=0,bd=1e9;for(let i=1;i<256;i++){const d=(pal[i*4]-c[0])**2+(pal[i*4+1]-c[1])**2+(pal[i*4+2]-c[2])**2;if(d<bd){bd=d;k=i;}}return k;}
  function ring(px,x,y,w,h,c){for(let i=Math.max(0,x);i<Math.min(320,x+w);i++){if(y>=0&&y<200)px[y*320+i]=c;if(y+h-1>=0&&y+h-1<200)px[(y+h-1)*320+i]=c;}for(let j=Math.max(0,y);j<Math.min(200,y+h);j++){if(x>=0&&x<320)px[j*320+x]=c;if(x+w-1>=0&&x+w-1<320)px[j*320+x+w-1]=c;}}
  const box=(D,x,y,w,h)=>{const c=ink(D.pal,[255,230,90]),d=ink(D.pal,[20,20,20]);ring(D.px,x,y,w,h,c);ring(D.px,x-1,y-1,w+2,h+2,d);};
  function ringShell(D){if(!padNav||film())return;const t=current(targets());if(t)box(D,t.x,t.y,t.w,t.h);}
  function cross(D){const c=ui.cursor;if(!c)return;const y=ink(D.pal,[255,230,90]),d=ink(D.pal,[20,20,20]);for(let k=-6;k<=6;k++){if(!k)continue;for(const [i,j,q] of [[c.x+k,c.y,y],[c.x,c.y+k,y],[c.x+k,c.y+1,d],[c.x+1,c.y+k,d]])if(i>=0&&i<320&&j>=0&&j<200){D.px[j*320+i]=q;if(D.clear)D.clear[j*320+i]=0;}}}
  function ringSea(D){cross(D);if(!ui.ask){askNo=true;return;}if(!padNav)return;box(D,116,askNo?109:96,89,askNo?13:12);if(D.clear)for(let y=95;y<123;y++)for(let x=115;x<206;x++)D.clear[y*320+x]=0;}
  return {get holding(){return holding;},get focus(){const t=R()&&current(targets());return padNav&&t?t:null;},tick,watch,ringShell,ringSea,pointer(){padNav=false;},touchName:nameKeys,orders,close,actions,commands:CMD,command(id){const c=CMD.find(x=>x[0]===id);if(c&&ready())run(c);}};}
const api={create,TELE,ROUND};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAotdPad=api;
})(typeof window!=='undefined'?window:globalThis);
