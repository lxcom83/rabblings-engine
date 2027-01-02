/* Rabblings engine: Entomorph: Plague of the Darkfall, the page: loading, showing, hearing, pressing and saving. The game itself is in sim.js and
   what goes with it. Our own code. The game's files are read on the player's own device, and nothing from them is kept or sent. */
(function(){
'use strict';
const $=id=>document.getElementById(id),STEP=14/1000,FILMS=['OPENING','CYBLOGO','SSILOGO','NYMPH','ZOOM','ZOOMOUCH','TRANS1','TRANS2','TRANS3','TRANS4'];
let S=null,V=null,FIELD=null,world=null,glass=null,DISC=null,STORE=null,SND=null,RULES=null,MODS=[],REPORT=[],paused=false,left=0,LOADER=null,seen=-1,shown='',LOOKS=null;
const KEPT=RabOptions.store('entomorph'),SET=Object.assign({sound:1,music:1,soundVol:127,musicVol:90,control:1},KEPT.get('set',{}));
const MIX=window.RabMixer?RabMixer.create({}):null;if(MIX)MIX.setVolume(KEPT.get('loud',.8));
const wrong=(e,where)=>{console.error(e);return (where?where+' ':'')+(e&&e.message||e);},say=t=>{$('note').textContent=t||'';clearTimeout(say.t);if(t)say.t=setTimeout(()=>say(''),9000);};
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;},button=(t,f)=>{const b=el('button',t);b.type='button';b.onclick=f;return b;};

/* ---- the rules and any mods ---- */
async function rules(mods){const text=async f=>{const r=await fetch('../rulesets/entomorph/'+f+'.yaml');if(!r.ok)throw new Error('The ruleset file entomorph/'+f+'.yaml could not be fetched: the server answered '+r.status+'.');return r.text();};
  const D={};for(const f of EntoRules.FILES)D[f+'.yaml']=RabYaml.parse(await text(f));let out=D;REPORT=[];if(mods.length){const A=RabMods.apply(D,mods);REPORT.push(...A.report);out=Object.assign({},D,A.rules);}
  const q={};for(const f of EntoRules.FILES)q[f]=out[f+'.yaml'];RULES=EntoRules.build(q);RULES.version=D['play.yaml'].version;}

/* ---- saved games: thirty places, as the original has ---- */
const b64=u=>{let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s);},un64=t=>{const s=atob(t),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u;};
const saves={why:'',names(){const a=Array(30).fill('');if(STORE)for(const s of STORE.list()){const n=+(/^game(\d+)$/.exec(s.slot)||[])[1];if(n>=1&&n<=30)a[n-1]=s.label||'Saved game';}return a;},
  read(n){const r=STORE.load('game'+(n+1));if(!r.ok){say(r.error);return null;}if(r.notes&&r.notes.length)say(r.notes.join(' '));return r.data.state;},
  thumb(n){try{const r=STORE.load('game'+(n+1));if(!r.ok||!r.data.thumb)return null;return {pal:un64(r.data.thumb.pal),px:EntoFormats.unpackBits(un64(r.data.thumb.px),11700)};}catch(e){return null;}},
  write(n,o){const t=o.thumb,r=STORE.save('game'+(n+1),{state:o.data,thumb:t?{pal:b64(t.pal),px:b64(EntoFormats.packBits(t.px))}:null},o.name);saves.why=r.ok?'':r.error;return r.ok;}};

/* ---- films ---- */
function film(n){const h={failed:false,at:0,film:null,snd:null,frame(){if(!h.film)return null;const f=h.film;h.at+=STEP;const i=Math.min(f.frames-1,Math.floor(h.at*f.fps)),q=f.frame(i);return {n:i,w:f.w,h:f.h,px:q.px,pal:q.pal,last:i>=f.frames-1&&h.at>f.frames/f.fps};},stop(){if(h.snd)h.snd.stop();if(n===0)SND.music(0);}};
  DISC.read('CINE/'+FILMS[n]+'.SMK').then(b=>{if(!b){h.failed=true;return;}h.film=RabSmk.openSmk(b);if(n===0){if(DISC.tracks&&SET.music)SND.music(2);else{const a=h.film.audio&&h.film.audio();if(a&&a.length)h.snd=SND.track(a,h.film.rate);}}}).catch(e=>{h.failed=true;wrong(e,'Film '+FILMS[n]+':');});return h;}

/* ---- loading ---- */
async function take(got){const msg=t=>{$('loadmsg').textContent=t;},step=(t,f)=>{if(LOADER)LOADER.progress(t,f==null?null:f);};msg('');step('Reading your game');if(MIX)MIX.unlock();
  try{DISC=await RabGameDisc.open((got.all||[]).map(x=>{const f=x.file||x;return x.path&&!f.webkitRelativePath?Object.assign(f,{path:x.path}):f;}),{});
    if(!DISC.has('ENGINE/SYSFILE.LIB')||!DISC.has('WORLDS/HOME.LIB'))throw new Error('ENGINE/SYSFILE.LIB and the WORLDS folder were not found among your files. They are on the game\'s CD: choose its image (.bin with its .cue), or the whole folder.'+(DISC.said.length?' '+DISC.said.join(' '):''));
    MODS=got.mods||[];await rules(MODS);REPORT.unshift(...(got.report||[]));
    const id=await DISC.read('ENGINE/SYSFILE.LIB');STORE=RabSaves.open({game:'entomorph',id:RabSaves.fingerprint(id.subarray(0,65536)),version:1,ruleset:{version:RULES.version},mods:MODS});
    const scripts=[];for(let n=0;n<256;n++)if(DISC.has('GPLS/GPL'+n+'.COD'))scripts.push(n);
    try{const exe=await DISC.read('PLAGUE.EXE');LOOKS=exe?EntoPointers.read(exe):null;}catch(e){LOOKS=null;wrong(e,'The game\'s own pointers:');}
    if(!V)screen();begin(scripts);$('load').style.display='none';msg('');if(!DISC.tracks)say('The music is on the CD: choose its image (.bin) together with its .cue to hear it.');}
  catch(e){msg(wrong(e));}if(LOADER)LOADER.done();}
function begin(scripts){if(SND)SND.hush();SND=EntoSound.create({mixer:MIX,disc:DISC,settings:SET,warn:t=>console.warn(t)});
  const host={settings:SET,apply:()=>SND.apply(),keep:v=>KEPT.set('set',Object.assign({},v)),play:SND.play,playing:SND.playing,stop:SND.stop,music:n=>SND.music(n),voice:n=>SND.voice(n),film,saves,tell:say};
  S=EntoSim.create({files:p=>DISC.read(p),rules:RULES,scripts,host,seed:Date.now()&0x3fffffff});EntoScene.add(S,RabPaint8);EntoPanels.add(S,RabPaint8);EntoFront.add(S);S.sinceStart=Date.now()&1;S.control=SET.control;S.start(S.program({intro:!KEPT.get('seen',false)}));KEPT.set('seen',true);left=0;}

/* ---- the picture: the world on the flat field, the frame and the panels on the glass before it ---- */
function screen(){V=RabView3D.create({parent:$('wrap'),fov:50,background:0,preserve:/[?&]keep\b/.test(location.search),onError:e=>say(wrong(e,'Something went wrong:'))});V.setBox(4/3);FIELD=RabField2D.create(V,{w:640,h:480});V.start(frame);
  world=FIELD.layer({name:'world',rect:[60,30,520,360],order:0});glass=FIELD.layer({name:'glass',rect:[0,0,640,480],order:10,screen:true});}
function draw(){const P=S.show(),v=S.view,open=!S.busyScreen&&v.w===520;glass.hole(open?[v.x,v.y,v.w,v.h]:null);world.visible=open;if(open)world.write(P.px,640,v.x,v.y);glass.write(P.px);FIELD.palette(S.screenPal);pointer();}
function frame(dt){rabButton();if(!S||paused)return;left=Math.min(left+dt,.25);let n=0;while(left>=STEP){left-=STEP;n++;SND.step();try{if(!S.step()){finished();return;}}catch(e){left=0;S.start(function*(){S.hold=true;for(;;)yield;}());say(wrong(e,'The game stopped:'));return;}}
  if(n){fresh=tapped=0;if(S){S.input.buttons=real;S.input.keys=mask();}draw();if(S.log.length!==seen){for(const t of S.log.slice(Math.max(0,seen)))console.warn(t);seen=S.log.length;}}}
function finished(){SND.hush();S=null;$('load').style.display='';}
/* the game's own pointers where PLAGUE.EXE is among the files, the browser's where it is not */
function pointer(){const n=S.pointer|0,p=EntoPointers.which(n),c=LOOKS&&LOOKS[p.name];const k=c?c.css:p.css;if(k!==shown){shown=k;$('wrap').style.cursor=k;}}

/* one more button on the game's own menu (Esc), under its five, in stone and moss as they are: it opens the shared Rabblings menu */
const RAB=[331,312,104,26];let rab=null;
function rabButton(){const on=!!(S&&S.menuOpen&&!paused&&MENU);if(!on){if(rab)rab.style.display='none';return;}
  if(!rab){rab=el('button','Rabblings');rab.type='button';rab.id='rabm';rab.style.cssText='position:fixed;z-index:2;display:flex;align-items:center;justify-content:center;padding:0 6px;box-sizing:border-box;cursor:pointer;font-family:Georgia,serif;font-weight:bold;color:#b8b4b4;background:radial-gradient(#6a6262,#3a3434);border:3px solid #7c7474;border-color:#8c8484 #4a4444 #3a3434 #7c7474;border-radius:14px;text-shadow:1px 1px 0 #181414';
    RabMenu.mark(rab,28);rab.onclick=e=>{e.stopPropagation();MENU.open();};document.body.appendChild(rab);}
  const r=V.canvas.getBoundingClientRect(),k=r.width/640,h=Math.max(30,RAB[3]*k),w=Math.max(112,RAB[2]*k);Object.assign(rab.style,{display:'flex',left:r.left+(RAB[0]+RAB[2]/2)*k-w/2+'px',top:r.top+(RAB[1]+RAB[3]/2)*k-h/2+'px',width:w+'px',height:h+'px',fontSize:Math.max(12,Math.min(18,10*k))+'px'});}

/* ---- pressing ---- */
const BIT={ControlLeft:1,ControlRight:2,ShiftLeft:4,ShiftRight:8,AltLeft:0x10,AltRight:0x20,ArrowUp:0x40,Numpad8:0x40,ArrowDown:0x80,Numpad2:0x80,ArrowLeft:0x100,Numpad4:0x100,ArrowRight:0x200,Numpad6:0x200,Numpad7:0x140,Numpad9:0x240,Numpad1:0x180,Numpad3:0x280,Enter:0x400,NumpadEnter:0x400,Space:0x8000,KeyZ:0x800,KeyX:0x1000,KeyC:0x2000},down=new Set();
let real=0,fresh=0,tapped=0;const mask=()=>{let m=tapped;for(const k of down)m|=BIT[k];return m;},playing=()=>S&&!paused&&$('load').style.display==='none';
const drop=()=>{down.clear();real=fresh=tapped=0;if(S){S.input.keys=0;S.input.buttons=0;}};
addEventListener('keydown',e=>{if(!playing()||e.metaKey)return;if(MIX)MIX.unlock();if(BIT[e.code]){down.add(e.code);tapped|=BIT[e.code];S.input.keys=mask();e.preventDefault();}
  let c=0;if(e.key==='Escape')c=27;else if(e.key==='Backspace')c=8;else if(e.key==='Enter')c=13;else if(e.key&&e.key.length===1&&!e.ctrlKey&&!e.altKey)c=e.key.charCodeAt(0);if(c&&c<256&&S.input.typed.length<16&&(!e.repeat||c===8)){S.input.typed.push(c);if(c===8||c===32||c===39||c===47)e.preventDefault();}});
addEventListener('keyup',e=>{down.delete(e.code);if(S)S.input.keys=mask();});addEventListener('blur',drop);
const wrap=$('wrap'),spot=e=>{if(!S||!FIELD)return;const q=FIELD.at(e.clientX,e.clientY);S.input.x=q.x;S.input.y=q.y;},held=e=>{real=(e.buttons&1)|(e.buttons&2);fresh|=real;S.input.buttons=real|fresh;};/* a quick tap still lasts until the game has looked once */
wrap.addEventListener('pointermove',e=>{if(playing()){spot(e);held(e);}});wrap.addEventListener('pointerdown',e=>{if(!playing())return;if(MIX)MIX.unlock();spot(e);held(e);try{wrap.setPointerCapture(e.pointerId);}catch(x){}});wrap.addEventListener('pointerup',e=>{if(S){spot(e);held(e);}});wrap.addEventListener('pointercancel',drop);wrap.addEventListener('contextmenu',e=>e.preventDefault());

/* ---- the Rabblings badge and menu ---- */
const MENU=window.RabMenu?RabMenu.create({game:'entomorph',title:'Entomorph',fade:true,pause(){paused=true;drop();if(MIX)MIX.hold(true);},resume(){paused=false;left=0;if(MIX)MIX.hold(false);},
  settings:[{id:'control',tab:'controls',label:'Walking',type:'choice',options:[[0,'Keyboard'],[1,'Keyboard and mouse'],[2,'Keyboard and mouse II']],get:()=>SET.control,set:v=>{SET.control=+v;if(S)S.control=+v;KEPT.set('set',Object.assign({},SET));},def:1,note:'As on the game\'s own Controls screen. With the mouse, the right button walks towards the pointer. In II one press starts walking and another stops.'},
    {id:'loud',tab:'sound',label:'Loudness',type:'range',min:0,max:1,step:.05,get:()=>KEPT.get('loud',.8),set:v=>{KEPT.set('loud',+v);if(MIX)MIX.setVolume(+v);},def:.8},
    {id:'sound',tab:'sound',label:'Sounds',type:'toggle',get:()=>!!SET.sound,set:v=>{SET.sound=v?1:0;KEPT.set('set',Object.assign({},SET));},def:true},{id:'music',tab:'sound',label:'Music',type:'toggle',get:()=>!!SET.music,set:v=>{SET.music=v?1:0;if(SND)SND.apply();KEPT.set('set',Object.assign({},SET));},def:true}],
  saves(box){if(!STORE){box.append(el('p','Load your game first.'));return;}const note=el('p');const show=()=>{box.replaceChildren(el('p','Your games are kept in this browser, in the thirty places of the game\'s own list. Save and load them from the game\'s menu (the round button, or Esc).'));for(const s of STORE.list()){const r=el('div',null,'row');r.append(el('span',(s.label||s.slot)+' '),button('Export',()=>STORE.download(s.slot)),button('Delete',()=>{STORE.remove(s.slot);show();}));box.append(r);}
      const f=el('input');f.type='file';f.accept='.rabsave';f.setAttribute('aria-label','Bring in a saved game');f.onchange=async()=>{const n=saves.names().findIndex(t=>!t);if(n<0){note.textContent='All thirty places are taken. Delete one first.';return;}const r=await STORE.importFile(f.files[0],'game'+(n+1));show();note.textContent=r.ok?'Brought in, at place '+(n+1)+' of the game\'s list.':r.error;};box.append(f,note);};show();},
  mods:{list:()=>MODS.map(m=>m.name),report:()=>REPORT},ownMenu(){if(S)S.input.typed.push(27);}}):null;
if(window.RabPad)RabPad.setup({game:'entomorph',active:()=>playing()&&!paused,menus:[],actions:[{id:'up',label:'Walk up',key:'ArrowUp',pad:['a1-','b12']},{id:'down',label:'Walk down',key:'ArrowDown',pad:['a1+','b13']},{id:'left',label:'Walk left',key:'ArrowLeft',pad:['a0-','b14']},{id:'right',label:'Walk right',key:'ArrowRight',pad:['a0+','b15']},
  {id:'act',label:'Strike or use',key:'Space',pad:['b0']},{id:'spell1',label:'First spell',key:'KeyZ',pad:['b2']},{id:'spell2',label:'Second spell',key:'KeyX',pad:['b3']},{id:'spell3',label:'Third spell',key:'KeyC',pad:['b1']},{id:'pack',label:'Backpack',key:'KeyA',pad:['b4']},{id:'book',label:'Spell book',key:'KeyS',pad:['b5']},{id:'menu',label:'Game menu',key:'Escape',pad:['b9']}]});

LOADER=RabLoad.create({box:$('loadbox'),game:'entomorph',rules:['entomorph'],start:'Start Entomorph',accept:'.zip,.bin,.cue,.iso,.img,.lib,.exe',together:true,
  about:{status:'The whole game by the original\'s rules, compared with it step by step.',bring:'your own copy of Entomorph: Plague of the Darkfall for Windows (1995): the image of its CD (.bin with its .cue), the disc\'s folder, or a zip of either.'},
  titles:[{id:'entomorph',name:'Entomorph: Plague of the Darkfall',needs:[['SYSFILE.LIB','*.ZIP','*.BIN','*.ISO']],note:'The music is in the CD\'s own tracks: choose the .bin and the .cue together to hear it.'}],onStart:take});
addEventListener('error',e=>{const t='Something went wrong: '+(e.message||e);if($('load').style.display!=='none')$('loadmsg').textContent=t;else say(t);});
window.ENTO={get S(){return S;},get V(){return V;},get field(){return FIELD;},get sound(){return SND;},get disc(){return DISC;},get menu(){return MENU;},take};
})();
