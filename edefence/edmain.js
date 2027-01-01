/* Theatres of War: Earth Defence, the page. Our own game: our ruleset (edefence/rules/default.yaml), our own
   craft and UFOs (edefence/models/, made by tools/rabblings_craft.py), our own globe and ground. It reads no other game's
   files and fetches nothing but what is in this repository; a mod is only ever what the player opens from their own
   computer.
   Two screens on one renderer: the globe (globe.js over sim.js), and the interception in the air (air.js on the shared
   flight parts: plane.js, fight.js, controls.js, fx.js, world.js, the Rabblings sky of art.js and look.js).
   For the page's tests: window.RabED (step by hand with the clock stopped). */
(function(){
'use strict';
const $=id=>document.getElementById(id),PAGE=location.href.replace(/[?#].*$/,'').replace(/[^/]*$/,'');
const R=RabEDRules,E=RabEarth,Sim=RabEDSim,Air=RabEDAir,FL=RabFlyLook;
const KEEP=RabOptions.store('edefence');
const MUS=window.RabEDMusic;if(MUS)MUS.keep(KEEP);
function musicLabel(){for(const b of document.querySelectorAll('.musicb'))b.classList.toggle('on',!!(MUS&&MUS.on));}
for(const b of document.querySelectorAll('.musicb'))b.onclick=()=>{if(MUS){MUS.on=!MUS.on;musicLabel();}};musicLabel();
const msg=t=>{$('msg').textContent=t||'';};
/* Every word that comes from a ruleset, a mod or a kept game goes through esc before it is written into the page as
   markup (innerHTML), in a tag's text or in an attribute: a mod's text is only ever shown, never run. */
const esc=s=>String(s==null?'':s).replace(/[&<>"'`]/g,c=>'&#'+c.charCodeAt(0)+';');
/* a word looked up in one of our own tables, only if the table itself holds it */
const pickOf=(table,k)=>Object.prototype.hasOwnProperty.call(table,k)?table[k]:null;
let base=null,rules=null,mod=null,modReport=null,S=null,mode='menu',sel=null,speed=0,paused=false,toastT=0,saveT=0;

/* ---------- the renderer, shared by the globe and the air ---------- */
const cv=$('view'),renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true});if('outputEncoding' in renderer&&THREE.sRGBEncoding)renderer.outputEncoding=THREE.sRGBEncoding;
const QQ=FL.quality('edefence');if(window.RabDetail)RabDetail.page().set({quality:()=>QQ.get()});QQ.pixels(renderer);const low=()=>QQ.get()==='low';
const G=RabEDGlobe.create(THREE,{low:low()});
function fit(){renderer.setSize(innerWidth,innerHeight,false);G.resize(innerWidth,innerHeight);air.camera.aspect=innerWidth/innerHeight;air.camera.updateProjectionMatrix();}
/* the air's scene, made once: lights, haze, the sky */
const air={scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(62,1,.5,300000)};
air.scene.background=new THREE.Color(0x9fb6cc);air.scene.fog=new THREE.FogExp2(0x9fb6cc,.00002);
air.scene.add(new THREE.HemisphereLight(0xdde8ff,0x4a5038,.75));const sun=new THREE.DirectionalLight(0xfff2dc,1);sun.position.set(300,600,400);air.scene.add(sun);
const ATM=FL.atmosphere({hour:11,clouds:.3,haze:.000016,seed:11,wind:[.003,.0018],sun:1.05,ground:0x4a5038,ambient:.72,name:'ed-beyond'});
const SKY=RabFlyArt.skyLook('edefence',{on:()=>true,lights:FL.lights,quality:()=>QQ.get()});
const FX=RabFlyFx.create(THREE,air.scene,{max:1600});
const C=RabFlyControls.create({stick:$('stick'),throttle:$('thr'),fire:$('firebtn')});
if(window.RabSticks)RabSticks.keys({view:'KeyC',pause:'KeyP',fire2:'KeyM',arms:'KeyN',rabmenu:'F10'});   /* the controller's other buttons press these keys (ui/sticks.js, docs/CONTROLLERS.md) */
addEventListener('resize',fit);fit();
/* the Rabblings menu (ui/menu.js): the corner badge, F10, and the Rabblings button on the menu and the globe's bar. This game is
   only ever ours, so it has no Classic / Rabblings slider; Music, Quality, the weather and the low clouds are set here. Its own menu is the menu screen */
let RMENU=null;
function rabMenu(){if(RMENU||!window.RabMenu)return;RMENU=RabMenu.create({game:'edefence',title:'Theatres of War: Earth Defence',fade:true,
  realism:REAL&&REAL.menu?REAL.menu({game:'edefence',apply:s=>{if(A&&A.fight)A.fight.realism=s;}}):null,   /* the player's difficulty, its own tab (flight/realism.js) */
  pause(){RMENU.was=paused;paused=true;RabClock.pause();if(MUS)MUS.hold(true);},resume(){RabClock.resume();if(MUS)MUS.hold(false);paused=!!RMENU.was;if(typeof speedLabel==='function'&&mode==='globe')speedLabel();if($('pauseb'))$('pauseb').classList.toggle('on',paused&&mode==='air');},
  settings:[{id:'weather',tab:'how',label:'Weather',type:'choice',options:[['clear','Clear'],['overcast','Overcast'],['evening','Evening']],get:()=>SKY.get(),set:v=>SKY.set(v),def:'clear',note:'The weather in the sky, in the air.'},
    {id:'cumulus',tab:'how',label:'Low clouds',type:'toggle',get:()=>SKY.cumulus(),set:v=>SKY.cumulus(!!v),def:true,note:'Heaped clouds below the cloud deck, which you can fly through. Off is quicker on slow phones.'},
    {id:'stick',tab:'controls',label:'Stick',type:'action',button:'Set up',act:()=>{if(window.RabSticks)RabSticks.open();},note:'Set up a joystick, a stick and throttle, or a gamepad.'},
    {id:'music',tab:'sound',label:'Music',type:'toggle',get:()=>!!(MUS&&MUS.on),set:v=>{if(MUS){MUS.on=!!v;musicLabel();}},def:true,note:'Music by TheFnotte.'},
    {id:'quality',tab:'sound',label:'Quality',type:'choice',options:[['low','Low'],['high','High']],get:()=>QQ.get()==='low'?'low':'high',set:v=>{QQ.set(v);QQ.pixels(renderer);},def:'high',note:'High: the sharpest picture. Low: quicker on phones and older computers.'}],
  ownMenu(){if(mode!=='menu'){if(S)save();menu();}},leave(){if(S)save();location.href='../theatres/index.html';}});
  for(const id of ['rabm','rabg'])if($(id)){RabMenu.mark($(id),28);$(id).onclick=()=>RMENU.open();}}

/* ---------- the pictures: ours (edefence/art/, art.js), or the mod's of the same name ---------- */
const ART=RabEDArt,picUrls=new Map();
function setPictures(){for(const u of picUrls.values())URL.revokeObjectURL(u);picUrls.clear();if(mod&&mod.pictures)for(const [k,f] of mod.pictures)picUrls.set(k,URL.createObjectURL(f));menuLook();}
const pic=k=>ART.url(k,picUrls,PAGE);
const cssUrl=u=>'url("'+String(u).replace(/["\\\n\r]/g,c=>'\\'+c.charCodeAt(0).toString(16)+' ')+'")';
/* a picture as a block: shown whole in its box (cover: cut to fit, never stretched), or nothing when there is none */
const picHtml=(k,cls,id)=>{const u=pic(k);return u?'<div class="pic'+(cls?' '+cls:'')+'"'+(id?' id="'+id+'"':'')+' data-pic="'+esc(k)+'" style="background-image:'+esc(cssUrl(u))+'"></div>':'';};
const pilotKey=()=>S&&ART.PILOTS.includes(S.pilot)?S.pilot:ART.PILOTS[0];
const pilotHtml=()=>{const u=pic(pilotKey());return u?'<img class="pilot" alt="Pilot" title="Your pilot" data-pic="'+esc(pilotKey())+'" src="'+esc(u)+'">':'';};
function menuLook(){const u=pic('title');$('menu').style.backgroundImage=(u?'radial-gradient(ellipse 62% 75% at 50% 50%,#04070ce6 0%,#04070cb0 48%,#04070c40 85%),'+cssUrl(u):'');$('menu').dataset.pic=u?'title':'';}
/* a picture over the whole screen for a moment (Scramble), while the air is built, or at the campaign's end (with buttons) */
let cardT=0;
function card(k,word,sub,secs,buttons){const C=$('card'),u=pic(k);C.style.backgroundImage=u?cssUrl(u):'';C.dataset.pic=k;C.innerHTML='<div class="w"><b>'+esc(word)+'</b>'+(sub?'<span>'+esc(sub)+'</span>':'')+'</div>';
  if(buttons){const r=document.createElement('div');r.className='row';for(const [id,t,title,f,go] of buttons){const b=document.createElement('button');b.id=id;b.textContent=t;b.title=title;b.onclick=f;if(go)b.className='go';r.append(b);}C.firstChild.append(r);}
  C.classList.toggle('still',!!buttons);C.hidden=false;cardT=secs||0;}
function uncard(){$('card').hidden=true;cardT=0;}
/* a card for a moment lets every tap through to what is under it, and goes by itself */

/* ---------- the rules: ours, and the player's mod over them ---------- */
function setRules(){const r=mod?RabEDMods.apply(base,mod):R.build([{name:'Earth Defence',rules:base}]);rules=r.rules;modReport=mod?r:null;
  if(r.problems.length)console.warn('Ruleset:',r.problems);showMod();listBases();}
const MOD_LINES=300;   /* a mod of many thousand entries is not all written into the menu */
function showMod(){const box=$('modbox');$('clearmod').hidden=!mod;if(!mod){box.hidden=true;return;}box.hidden=false;
  const miss=(mod.missing||[]).filter(k=>!mod.models.has(k)).concat((mod.missingPictures||[]).filter(k=>!(mod.pictures&&mod.pictures.has(k)))),L=modReport.lines,more=L.length-MOD_LINES;
  box.innerHTML='<b>Mod: '+esc(mod.name)+'</b>'+(modReport.refused?'<div class="bad" id="modrefused">'+esc(modReport.refused)+'</div>':
      '<ul>'+(L.length?L.slice(0,MOD_LINES).map(l=>'<li>'+esc(l)+'</li>').join('')+(more>0?'<li>and '+more+' more.</li>':''):'<li>Changes nothing.</li>')+'</ul>')+
    (modReport.problems.length&&!modReport.refused?'<div class="bad" title="'+esc(modReport.problems.slice(0,40).join('\n'))+'">'+modReport.problems.length+' problem'+(modReport.problems.length>1?'s':'')+' (hover)</div>':'')+
    (miss.length?'<div class="bad" title="Models and pictures are not kept between visits: open the mod again to use them. Until then ours stand in.">To open again: '+esc(miss.join(', '))+'</div>':'');}
function listBases(){const s=$('base'),was=s.value;s.innerHTML='';for(const b of rules.bases){const o=document.createElement('option');o.value=b.id;o.textContent=b.name;o.title=b.lat.toFixed(1)+', '+b.lon.toFixed(1);s.append(o);}
  s.value=rules.bases.some(b=>b.id===was)?was:(rules.bases.find(b=>b.start)||rules.bases[0]||{}).id;}
async function openMod(files){try{const m=await RabEDMods.collect(files);if(!m.yaml.length&&!m.models.size&&!m.pictures.size&&!m.refused.length){msg('No .yaml rulesets, .glb models or pictures in what was chosen.');return;}   /* a mod of nothing but a refused model is still shown, so its list can say why */
    mod=m;models.clear();setRules();setPictures();RabEDMods.keep(KEEP,m);msg(m.skipped.length?m.skipped.length+' file(s) not read: '+m.skipped.slice(0,2).join('; '):'');}
  catch(e){console.error(e);msg(e.message);}}
$('modfolder').onchange=e=>{openMod(e.target.files);e.target.value='';};$('modfiles').onchange=e=>{openMod(e.target.files);e.target.value='';};
$('clearmod').onclick=()=>{mod=null;KEEP.set('mod',null);models.clear();setRules();setPictures();msg('');};

/* ---------- models: ours, or the mod's of the same name ---------- */
const models=new Map(),urls=[];
function modelUrl(key){if(mod&&mod.models.has(key)){const u=URL.createObjectURL(mod.models.get(key));urls.push(u);return u;}return PAGE+'models/'+key+'.glb';}
/* a mod's model was read before it was taken in (mods.js glbOutside: nothing in it may name a file outside itself), and
   it is loaded through a manager that opens nothing but the picked file itself (blob:) and data: */
let modManager=null;
function template(key,fallback){if(models.has(key))return models.get(key);const own=!!(mod&&mod.models.has(key));
  const p=RabFlyModel.load(THREE,modelUrl(key),own?{manager:modManager||(modManager=RabEDMods.manager(THREE))}:null).catch(e=>{console.warn(e.message);if(fallback&&fallback!==key)return template(fallback);throw e;});models.set(key,p);return p;}

/* ---------- the menu ---------- */
function menu(){mode='menu';MUS&&MUS.scene('menu');endAir();menuLook();$('menu').hidden=false;for(const id of ['gbar','side','flybar','touch','thr','sight','tbox','tarrow','panel','toast','card'])$(id).hidden=true;$('hud').textContent='';
  $('contb').disabled=!KEEP.get('save',null);}
function newGame(){S=Sim.create(rules,{base:$('base').value,seed:(Date.now()%100000),localHour:8});S.pilot=ART.PILOTS[Math.floor(Math.random()*ART.PILOTS.length)];sel={kind:'base',uid:'base'};save();globe();G.focus(S.base.lat,S.base.lon);}
let saveBad=false;
function save(){if(!S)return;let ok=false;try{ok=KEEP.set('save',S)!==false;}catch(e){console.warn('could not keep the game',e);}
  if(!ok&&!saveBad)toast('This game could not be kept on this device: the browser\'s storage is full or switched off. It will be gone when the page is closed.',9);saveBad=!ok;}
$('newb').onclick=newGame;/* Continue: the kept game may have been made under other rules (a mod switched on or off since). What these rules do
   not have is taken out, and said. */
function carryOn(){const s=KEEP.get('save',null);if(!s)return;let f;try{f=Sim.fit(s,rules);}catch(e){console.error(e);f={ok:false,why:'The kept game cannot be read. Start a new one.'};}
  if(!f.ok){msg(f.why);return;}S=s;if(!ART.PILOTS.includes(S.pilot))S.pilot=ART.PILOTS[Math.floor(Math.random()*ART.PILOTS.length)];   /* a game kept before pilots had faces: one is chosen now, and kept */
  sel={kind:'base',uid:'base'};globe();G.focus(S.base.lat,S.base.lon);if(f.text)toast(f.text,9);if(S.over)campaignEnd();}
$('contb').onclick=carryOn;$('menub').onclick=()=>{save();menu();};

/* ---------- the globe ---------- */
const SPEEDS=[['5 s',5/60,'Five seconds pass each second'],['1 min',1,'A minute passes each second'],['5 min',5,'Five minutes pass each second'],['30 min',30,'Half an hour passes each second'],['1 h',60,'An hour passes each second'],['1 day',1440,'A day passes each second']];
SPEEDS.forEach(([t,,why],i)=>{const b=document.createElement('button');b.id='spd-'+i;b.textContent=t;b.title=why+' (key '+(i+1)+')';b.onclick=()=>setSpeed(i);$('speeds').append(b);});
{const b=document.createElement('button');b.id='spd-p';b.textContent='Stop';b.title='Stop the clock (Space)';b.onclick=()=>{paused=!paused;speedLabel();};$('speeds').prepend(b);}
function setSpeed(i){speed=i;paused=false;speedLabel();}
function speedLabel(){SPEEDS.forEach((s,i)=>$('spd-'+i).classList.toggle('on',!paused&&i===speed));$('spd-p').classList.toggle('on',paused);}
function globe(){mode='globe';MUS&&MUS.scene('globe');$('menu').hidden=true;$('gbar').hidden=false;$('side').hidden=false;if(cardT===Infinity)uncard();for(const id of ['flybar','touch','thr','sight','tbox','tarrow'])$(id).hidden=true;$('hud').textContent='';speedLabel();panel();}
function toast(t,secs){$('toast').textContent=t;$('toast').hidden=false;toastT=secs||4;}
const fmtDate=d=>d.toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})+' '+String(d.getUTCHours()).padStart(2,'0')+':'+String(d.getUTCMinutes()).padStart(2,'0')+' UTC';
const ufoType=u=>rules.ufos.find(x=>x.id===u.type)||{name:u.type,size:'?'},craftType=c=>rules.crafts.find(x=>x.id===c.type)||{short:c.type};
const STATUS={ready:'Ready',out:'Flying out',waiting:'Circling',engaged:'Engaged',returning:'Returning',repair:'Repairing',rearm:'Rearming',lost:'Lost'};
let pick=null;   /* the craft chosen to send */
function panel(){if(!S)return;const I=$('info'),B=$('acts');B.innerHTML='';let h='';
  /* row: the value is text and is escaped here; rowHtml takes markup whose every part was escaped where it was made */
  const rowHtml=(k,v)=>'<tr><td class="k">'+esc(k)+'</td><td>'+v+'</td></tr>',row=(k,v)=>rowHtml(k,esc(v));
  const btn=(id,t,title,f,dis)=>{const b=document.createElement('button');b.id=id;b.textContent=t;b.title=title;b.onclick=f;b.disabled=!!dis;B.append(b);return b;};
  const s=sel||{kind:'base'},status=c=>pickOf(STATUS,c.status)||String(c.status);
  if(s.kind==='ufo'){const u=S.ufos.find(x=>x.uid===s.uid);if(!u||!u.detected){sel={kind:'base'};return panel();}const T=ufoType(u),d=E.distance(S.base,u);
    h=picHtml('command-room')+'<h3>UFO: '+esc(T.name)+'</h3><table>'+row('Size',T.size)+row('Doing',u.state==='landed'?'Landed':u.state==='hovering'?'Hovering':'Flying')+row('Speed',u.state==='flying'?Math.round(T.speed)+' km/h':'0')+row('From base',Math.round(d)+' km')+'</table>';
    const ready=S.crafts.filter(c=>c.status==='ready'&&craftType(c).role==='interceptor');if(!ready.some(c=>c.uid===pick))pick=ready.length?ready[0].uid:null;
    if(ready.length>1){const sl=document.createElement('select');sl.id='pickc';sl.title='Which craft to send';for(const c of ready){const o=document.createElement('option');o.value=c.uid;o.textContent=c.name;sl.append(o);}sl.value=pick;sl.onchange=()=>{pick=+sl.value;};B.append(sl);}
    const ct=pick&&craftType(S.crafts.find(c=>c.uid===pick)),far=ct&&d>ct.range;
    btn('intercept','Intercept',far?'Out of range: '+Math.round(d)+' km, it reaches '+ct.range+' km':'Send '+(pick?S.crafts.find(c=>c.uid===pick).name:'a craft')+' after it (I)',intercept,!pick||far);}
  else if(s.kind==='craft'){const c=S.crafts.find(x=>x.uid===s.uid);if(!c){sel={kind:'base'};return panel();}const T=craftType(c);
    h=picHtml('hangar')+'<h3>'+esc(c.name)+'</h3><table>'+row('Craft',T.name||c.type)+row('Status',status(c))+row('Damage',T.hp?Math.round((1-c.hp/T.hp)*100)+'%':'?')+row('Fuel',Math.round(c.fuel)+' min')+(c.busy>0&&(c.status==='repair'||c.status==='rearm')?row('Ready in',Math.ceil(c.busy/60)+' h'):'')+'</table>';
    /* Recall: a craft on its way or circling, and one left 'engaged' that is not the craft being flown now */
    if(c.status==='out'||c.status==='waiting'||(c.status==='engaged'&&!(A&&A.c===c)))btn('recall','Recall','Bring it home (R)',()=>{Sim.recall(S,c.uid);panel();save();});}
  else if(s.kind==='site'){const x=S.sites.find(y=>y.uid===s.uid);if(!x){sel={kind:'base'};return panel();}const T=rules.ufos.find(u=>u.id===x.ufo)||{name:x.ufo};
    h=picHtml('command-room')+'<h3>'+(x.kind==='landed'?'Landed UFO':x.kind==='sunk'?'Down at sea':'Crash site')+'</h3><table>'+row('UFO',T.name)+row('Status',x.status)+row('Since',fmtDate(new Date(S.start+x.t*60000)))+row('Where',(+x.lat).toFixed(2)+', '+(+x.lon).toFixed(2))+'</table><div class="k" title="Ground missions come later">Recovery teams are not yet in the game.</div>';}
  else{h=picHtml('base-'+S.base.id,'',"basepic")+'<div class="who">'+pilotHtml()+'<h3>Base '+esc(S.base.name)+'</h3></div><table>'+rowHtml('Radar',S.base.radars.map(id=>{const r=rules.radars.find(x=>x.id===id);return esc(r?r.name+' '+r.range+' km':id);}).join('<br>'))+row('This month',S.month.score+' points')+'</table>';
    btn('pilotb','Pilot','Choose your pilot\'s face',pilots);}
  I.innerHTML=h;
  $('crafts').innerHTML='<div class="k">Craft</div>'+S.crafts.map(c=>'<div class="c'+(s.kind==='craft'&&s.uid===c.uid?' sel':'')+'" data-u="'+esc(c.uid)+'" title="'+esc(craftType(c).name||c.type)+'"><span>'+esc(c.name)+'</span><span class="k">'+esc(status(c))+'</span></div>').join('');
  for(const d of $('crafts').querySelectorAll('.c'))d.onclick=()=>{sel={kind:'craft',uid:+d.dataset.u};const c=S.crafts.find(x=>x.uid===sel.uid);if(c&&c.status!=='ready')G.focus(c.lat,c.lon);panel();};}
function intercept(){const u=sel&&sel.kind==='ufo'&&S.ufos.find(x=>x.uid===sel.uid);if(!u||!pick)return;const r=Sim.launch(S,rules,pick,u.uid);
  if(!r.ok){toast(r.why);return;}const c=S.crafts.find(x=>x.uid===pick);$('toast').hidden=true;toastT=0;card('scramble','Scramble',c.name+' is away',1.8);if(speed>2)setSpeed(2);panel();save();}
G.attach(cv,{onPick:h=>{if(mode!=='globe')return;sel=h||{kind:'base'};if(h&&h.kind==='base')sel={kind:'base'};panel();}});
function globeStep(dt){if(!S)return;if(!paused&&$("panel").hidden){const ev=Sim.step(S,rules,dt*SPEEDS[speed][1]);if(ev.length)events(ev);}
  G.update(S,rules,sel,dt);$('clock').textContent=fmtDate(Sim.date(S));$('score').textContent='Score '+S.month.score+' this month';
  if(toastT>0&&(toastT-=dt)<=0)$('toast').hidden=true;if(cardT>0&&cardT!==Infinity&&(cardT-=dt)<=0)uncard();if((saveT+=dt)>5){saveT=0;save();}}
let panelT=0;
function events(ev){let redraw=false;
  for(const e of ev){if(e.kind==='detected'){const u=S.ufos.find(x=>x.uid===e.ufo);toast('Radar contact: '+ufoType(u).name+', '+Math.round(E.distance(S.base,u))+' km from base.',6);setSpeed(0);sel={kind:'ufo',uid:e.ufo};G.focus(u.lat,u.lon);redraw=true;}
    else if(e.kind==='lost'){toast('Radar contact lost.');redraw=true;}
    else if(e.kind==='contact'){setSpeed(0);startAir(e.craft,e.ufo);return;}   /* one fight at a time: any other craft that made contact in the same moment is taken up by the sim when the clock next runs (sim.js settle) */
    else if(e.kind==='bingo'){toast(S.crafts.find(c=>c.uid===e.craft).name+': fuel low, coming home.');redraw=true;}
    else if(e.kind==='waiting'){toast(S.crafts.find(c=>c.uid===e.craft).name+': the UFO has landed. Circling until it lifts off.');redraw=true;}
    else if(e.kind==='left'){if(e.detected||e.cost)toast(ufoType({type:e.type}).name+' left'+(e.cost?': -'+e.cost:'')+'.');redraw=true;}
    else if(e.kind==='month'){monthReport(e.report);}
    else if(e.kind==='campaign'){if(!ev.some(x=>x.kind==='month'))campaignEnd();}   /* after a month's report, its Carry on leads here */
    else redraw=true;}
  if(redraw)panel();}
function monthReport(r){paused=true;speedLabel();const P=$('panel');P.className='panel';P.innerHTML=picHtml('month-report','','monthpic')+'<div class="who">'+pilotHtml()+'<h3>'+esc(r.label)+': '+esc(r.rating)+'</h3></div><div>Score '+esc(r.score)+' · UFOs down '+esc(r.kills)+' · got away '+esc(r.escaped)+' · craft lost '+esc(r.losses)+'</div><ul>'+r.lines.slice(-12).map(l=>'<li>'+esc(l)+'</li>').join('')+'</ul>';
  const b=document.createElement('button');b.className='go';b.id='monthok';b.textContent='Carry on';b.title='Back to the globe (Enter)';b.onclick=()=>{P.hidden=true;paused=false;speedLabel();save();if(S.over)campaignEnd();};P.append(b);P.hidden=false;}
/* the campaign's end: won or lost, over the whole screen, with the way on */
function campaignEnd(){const o=S&&S.over;if(!o)return;paused=true;speedLabel();$('panel').hidden=true;
  const months=S.history.length;
  card(o.won?'won':'lost',o.won?'Won':'Lost',o.why+' Score '+Math.round(S.total)+' over '+months+' month'+(months===1?'':'s')+'.',0,
    [['endmenu','Menu','Back to the menu',()=>{save();menu();},true],['endnew','New','A new campaign from the base chosen on the menu',()=>{uncard();menu();}]]);}
/* the pilot's face: chosen once at the start and kept with the game; the player may choose another */
function pilots(){const P=$('panel');P.className='panel';P.innerHTML='<h3>Pilot</h3><div class="faces">'+ART.PILOTS.map(k=>{const u=pic(k);return '<button class="face'+(k===pilotKey()?' on':'')+'" data-k="'+esc(k)+'" title="This face">'+(u?'<img alt="" src="'+esc(u)+'">':esc(k))+'</button>';}).join('')+'</div>';
  for(const b of P.querySelectorAll('.face'))b.onclick=()=>{S.pilot=b.dataset.k;save();P.hidden=true;panel();};
  const b=document.createElement('button');b.className='go';b.id='pilotok';b.textContent='Keep';b.title='Keep this pilot (Enter)';b.onclick=()=>{P.hidden=true;panel();};P.append(b);P.hidden=false;}
/* the files: each craft's sheet, and each UFO's once radar has met one, with our figures from the rules in use */
let fileSel=null;
function files(){if(!S)return;const P=$('panel'),met=Array.isArray(S.met)?S.met:[];
  const list=rules.crafts.map(c=>({kind:'craft',id:c.id,name:c.name,t:c})).concat(rules.ufos.filter(u=>met.includes(u.id)).map(u=>({kind:'ufo',id:u.id,name:u.name,t:u})));
  const cur=list.find(x=>fileSel&&x.kind===fileSel.kind&&x.id===fileSel.id)||list[0];fileSel=cur&&{kind:cur.kind,id:cur.id};
  const row=(k,v)=>'<tr><td class="k">'+esc(k)+'</td><td>'+esc(v)+'</td></tr>';let body='';
  if(cur){const t=cur.t;
    if(cur.kind==='craft'){const L=R.loadout(t,rules),arms=[L.cannon&&L.cannon.name].concat(L.missiles.map(m=>m.left+' x '+m.weapon.name)).filter(Boolean);
      body=row('Role',t.role==='transport'?'Transport':'Interceptor')+row('Top speed',Math.round(t.topSpeed)+' km/h')+row('Cruise',Math.round(t.transitSpeed)+' km/h')+row('Range',Math.round(t.range)+' km')+row('Fuel',Math.round(t.fuel)+' min')+
        row('Hull',t.hp)+row('Armour',t.armour)+row('Radar',t.radar+' km')+(t.role==='transport'?row('Seats',t.seats||0):row('Arms',arms.join(', ')||'none'))+row('Cost',t.cost);}
    else{const arms=(t.weapons||[]).map(id=>{const w=rules.ufoWeapons.find(x=>x.id===id);return w?w.name:id;});
      body=row('Size',t.size)+row('Top speed',Math.round(t.speed)+' km/h')+row('In a fight',Math.round(t.combatSpeed)+' km/h')+row('Hull',t.hp)+row('Armour',t.armour)+row('Arms',arms.join(', ')||'none')+row('Crew',t.crew)+row('Score',t.score);}}
  P.className='panel wide';
  P.innerHTML='<h3>Files</h3><div class="tabs">'+list.map(x=>'<button class="tab'+(x===cur?' on':'')+'" data-kind="'+x.kind+'" data-id="'+esc(x.id)+'" title="'+(x.kind==='ufo'?'UFO':'Our craft')+': '+esc(x.name)+'">'+esc(x.kind==='craft'?(x.t.short||x.name):x.name)+'</button>').join('')+'</div>'+
    (cur?(picHtml('concept-'+cur.id,'sheet','sheetpic')||'<div class="pic sheet none" id="sheetpic">No picture yet</div>')+'<h3 id="sheetname">'+esc(cur.name)+'</h3>'+(cur.t.about?'<div class="k">'+esc(cur.t.about)+'</div>':'')+'<table>'+body+'</table>':'')+
    (rules.ufos.some(u=>!met.includes(u.id))?'<div class="k" title="A UFO\'s file opens once radar has seen one">More once met</div>':'');
  for(const b of P.querySelectorAll('.tab'))b.onclick=()=>{fileSel={kind:b.dataset.kind,id:b.dataset.id};files();};
  const b=document.createElement('button');b.className='go';b.id='filesok';b.textContent='Close';b.title='Back to the globe (Enter)';b.onclick=()=>{P.hidden=true;P.className='panel';};P.append(b);P.hidden=false;}
$('filesb').onclick=files;

/* ---------- the interception ---------- */
let A=null;   /* everything of one interception */
const H=(x,z)=>A&&A.world?Math.max(A.world.heightAt(x,z),A.water):0,GH=(x,z)=>A&&A.world?Math.max(A.world.groundAt(x,z),A.water):0;
async function startAir(craftUid,ufoUid){const c=S.crafts.find(x=>x.uid===craftUid),u=S.ufos.find(x=>x.uid===ufoUid);if(!c||!u){Sim.settle(S);return;}
  const ct=craftType(c),ut=ufoType(u);if(!ct.id||!ut.id){Sim.recall(S,craftUid);toast('The rules in use do not have '+(ct.id?'that UFO':'that craft')+'.',6);panel();return;}mode='loading';$('side').hidden=true;$('gbar').hidden=true;card('command-room','Contact',ut.name,Infinity);toast('Contact: '+ut.name+'. Building the ground...',30);await new Promise(r=>setTimeout(r,30));
  try{const date=Sim.date(S),lv=Air.levelFor(u.lat,u.lon,{low:low()}),sky=Air.skyFor(date,u.lat,u.lon,Sim.rng(S));
    endAir();const world=RabFlyWorld.build(THREE,lv.level,{models:'../flight/models/scenery/',quality:()=>QQ.get(),era:'ww2'});air.scene.add(world.group);
    const half=lv.level.land.size[0]*lv.level.land.cell/2;world.S={land:{group:world.group,size:world.size,atlas:{mean:world.mean}}};
    A={c,u,ct,ut,world,half,water:lv.level.land.water,sea:lv.sea,edgeSea:lv.edgeSea,sky,date,t:0,end:null,endT:0,view:'chase',stats:{rounds:0,missiles:0,hits:0,taken:0},lock:0,sel:0,lat:u.lat,lon:u.lon};
    const [tc,tu]=await Promise.all([template(ct.model,'ed-kestrel'),template(ut.model,R.SIZES[ut.size].model)]);template(ut.wreck,R.SIZES[ut.size].model+'-wreck').catch(()=>null);
    await Promise.race([world.loaded,new Promise(r=>setTimeout(r,4000))]);
    /* where they meet: the UFO in the middle of the map, our craft coming in from the way it flew */
    const brg=E.bearing(c,u)*Math.PI/180,g0=H(0,0),alt=g0+Math.max(500,(ut.altitude[0]+ut.altitude[1])/2),dir=new THREE.Vector3(Math.sin(brg),0,-Math.cos(brg));
    /* the player's realism (flight/realism.js), as set on the menu: the craft's cannon rounds and minutes of fuel are the campaign's own, so they follow it here */
    const fight=RabFlyFight.create(THREE,air.scene,{heightAt:H,realism:REAL?REAL.load('edefence'):null,ownAmmo:true,ownFuel:true});A.fight=fight;
    const me=RabFlyPlane.plane(R.planeSpec(ct));me.pos=new THREE.Vector3().copy(dir).multiplyScalar(-5500);me.pos.y=Math.max(alt+150,H(me.pos.x,me.pos.z)+400);
    me.quat=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,-brg,0,'YXZ'));me.speed=ct.topSpeed/3.6*.7;me.throttle=.9;C.throttle=.9;me.ground=fight.ground(GH,H);A.me=me;
    const gm=RabFlyModel.make(THREE,tc,{});air.scene.add(gm);A.gm=gm;for(const k of ['gear_l','gear_r','gear_n']){const n=gm.getObjectByName(k);if(n)n.visible=false;}
    A.burner=[];gm.traverse(n=>{if(n.isMesh&&/burner/.test(n.material.name))A.burner.push(n.material);});
    const mine=fight.addPlane(me,{side:'ed',name:c.name,hp:ct.hp,guns:R.gunsOf(ct,rules,ut.armour),radius:Math.max(4,ct.span*.35)});mine.hp=Math.max(1,c.hp);mine.ownStep=true;A.mine=mine;
    const uo=Air.ufo(THREE,ut,rules,{pos:new THREE.Vector3(0,alt,0),heading:Math.random()*360,escapeAt:Math.min(ct.radar*1000,16000)});
    const ue=fight.addPlane(uo,{side:'ufo',ai:true,passive:true,name:ut.name,hp:ut.hp,radius:ut.radius*.85});ue.hp=Math.max(1,u.hp);uo.link(ue,mine);A.uo=uo;A.ue=ue;
    const um=RabFlyModel.make(THREE,tu,{});air.scene.add(um);A.um=um;A.spin=um.getObjectByName('spin');A.spinRest=A.spin?A.spin.quaternion.clone():null;
    A.glow=[];um.traverse(n=>{if(n.isMesh&&/glow/.test(n.material.name)){n.material.emissiveIntensity=1.4;A.glow.push(n.material);}});
    fight.onKill=(v)=>{if(v===ue){uo.down();A.stats.kill=true;FX.explode(uo.pos.clone(),true,null,ut.radius>12);}};
    A.arms=Air.arms(THREE,air.scene,{fight,heightAt:H,onHit:(e,at,dmg,kind)=>{if(e===mine){A.stats.taken+=dmg;$('hit').style.opacity=1;setTimeout(()=>{$('hit').style.opacity=0;},140);}else A.stats.hits++;FX.sparks(at,[0,0,0],kind==='missile'?16:5,true);if(kind==='missile')FX.explode(at,false);},
      onBlast:(p,small)=>{if(!small)FX.explode(p,false);}});
    const L=R.loadout(ct,rules);A.cannon=L.cannon;A.cannonLeft=c.cannonLeft!=null?c.cannonLeft:L.cannonLeft;A.missiles=L.missiles.map(m=>({weapon:m.weapon,left:R.own(c.missiles,m.weapon.id)&&isFinite(c.missiles[m.weapon.id])?c.missiles[m.weapon.id]:m.left,start:m.left}));
    A.sel=Math.max(0,A.missiles.findIndex(m=>m.left>0));A.fuel=c.fuel;hideFired();
    SKY.set(sky.sky);world.ready(me.pos.x,me.pos.z);
    air.camera.position.copy(me.pos).add(new THREE.Vector3(0,4,24).applyQuaternion(me.quat));air.camera.lookAt(me.pos);
    mode='air';MUS&&MUS.scene('air');$('toast').hidden=true;uncard();$('flybar').hidden=false;$('thr').hidden=false;$('touch').hidden=!matchMedia('(pointer:coarse)').matches;$('thr').value=90;paused=false;$('pauseb').classList.remove('on');armsLabel();
    window.RabED.lastAir=A;}
  catch(e){console.error(e);toast('Could not start the interception: '+e.message,8);Sim.recall(S,craftUid);globe();}}
/* the missiles already fired from this craft are not on its pylons */
function hideFired(){if(!A)return;let gone=A.missiles.reduce((a,m)=>a+(m.start-m.left),0);for(let k=1;k<=8;k++){const n=A.gm.getObjectByName('hp_'+k);if(!n)continue;n.visible=true;}
  for(let k=8;k>=1&&gone>0;k--){const n=A.gm.getObjectByName('hp_'+k);if(n&&n.visible){n.visible=false;gone--;}}}
function armsLabel(){const m=A&&A.missiles[A.sel];$('armsb').textContent=m?m.weapon.name:'Arms';$('armsb').disabled=!A||A.missiles.length<2;$('mslb').disabled=!m||m.left<=0;}
function nextArms(){if(!A||!A.missiles.length)return;A.sel=(A.sel+1)%A.missiles.length;A.lock=0;armsLabel();}
function fireMissile(){if(!A||A.end)return;const m=A.missiles[A.sel];if(!m||m.left<=0)return;const w=m.weapon;if(w.guided&&A.lock<w.lock){toast('No lock yet.',1.2);return;}
  m.left--;A.stats.missiles++;A.arms.launch(w,A.mine,A.ue);FX.flash(A.me.pos.clone(),3);hideFired();armsLabel();}
function finish(outcome,why){if(!A||A.end)return;A.end={outcome,why};A.endT=outcome==='down'?5:outcome==='escaped'?2.5:outcome==='lost'?3:0;}
function debrief(){const o=A.end,P=$('panel'),ut=A.ut,ct=A.ct;const lines=[];
  const title=o.outcome==='down'?ut.name+' brought down':o.outcome==='escaped'?ut.name+' got away':o.outcome==='lost'?A.c.name+' lost':'Broke off';
  if(o.outcome==='down'){const site=A.sea>.5&&!E.landAt(A.lat,A.lon)?'Down at sea: nothing to recover.':(ut.downed==='land'?'Forced down intact':'Crash site')+' recorded: recovery pending.';lines.push(site,'+'+ut.score+' points');}
  if(o.outcome==='escaped')lines.push('It climbed away faster than we can follow. -'+Math.round(ut.score*rules.game.escapePenalty)+' points');
  if(o.outcome==='lost'||A.mine.dead||A.me.crashed)lines.push('The craft is gone. -'+Math.round(ct.cost*rules.game.lossPenalty)+' points');
  if(o.why)lines.push(o.why);
  lines.push('Damage taken '+Math.round(A.stats.taken)+' ('+Math.round((1-Math.max(0,A.mine.hp)/ct.hp)*100)+'% now)','Cannon rounds left '+Math.max(0,Math.round(A.cannonLeft))+', missiles fired '+A.stats.missiles);
  P.className='panel';P.innerHTML=picHtml(ART.outcome(o.outcome),'','endpic')+'<div class="who">'+pilotHtml()+'<h3>'+esc(title)+'</h3></div><ul>'+lines.map(l=>'<li>'+esc(l)+'</li>').join('')+'</ul>';
  const b=document.createElement('button');b.className='go';b.id='toglobe';b.textContent='Globe';b.title='Back to the globe (Enter)';b.onclick=back;P.append(b);P.hidden=false;A.debriefed=true;}
function back(){if(!A)return;const o=A.end||{outcome:'broke'},ms={};for(const m of A.missiles)ms[m.weapon.id]=m.left;
  const ev=Sim.resolve(S,rules,A.c.uid,{outcome:o.outcome,hp:Math.max(0,A.mine.hp),cannonLeft:Math.max(0,Math.round(A.cannonLeft)),missiles:ms,ufoHp:Math.max(0,A.ue.hp),
    at:o.at||E.move({lat:A.lat,lon:A.lon},Math.atan2(A.uo.pos.x,-A.uo.pos.z)*180/Math.PI,Math.hypot(A.uo.pos.x,A.uo.pos.z)/1000),sea:o.sea});
  /* the UFO down and our craft down too: both count */
  if(o.outcome!=='lost'&&(A.mine.dead||A.me.crashed))ev.push(...Sim.resolve(S,rules,A.c.uid,{outcome:'lost',hp:0}));
  A.c.fuel=Math.max(5,A.fuel);$('panel').hidden=true;endAir();save();globe();
  const d=ev.find(e=>e.kind==='down');if(d){const s=S.sites.find(x=>x.uid===d.site);sel={kind:'site',uid:d.site};G.focus(s.lat,s.lon);}else sel={kind:'base'};panel();
  if(S.over)campaignEnd();}
function endAir(){if(!A)return;A.arms&&A.arms.clear();A.fight&&A.fight.clear();for(const g of [A.gm,A.um,A.wm])if(g){air.scene.remove(g);RabFlyModel.dispose(g);}FX.clear();
  if(A.world){air.scene.remove(A.world.group);A.world.dispose();ATM.restore(air.scene);}A=null;$('veil').style.opacity=0;
  for(const id of ['flybar','touch','thr','sight','tbox','tarrow'])$(id).hidden=true;}
const V=new THREE.Vector3(),Q=new THREE.Quaternion();let lastInput={pitch:0,roll:0,yaw:0,throttle:.9};
function airStep(dt){if(!A||!A.me)return;const me=A.me,mine=A.mine,uo=A.uo,ue=A.ue,ct=A.ct;
  if(!paused&&!A.debriefed){A.t+=dt;
    if(!me.crashed&&!mine.dead){const n=Math.ceil(dt/(1/120));for(let i=0;i<n;i++){const inp=C.input(dt/n);lastInput=inp;me.step(dt/n,inp,me.ground);
        const RS=A.fight.realism,endless=!!(RS&&RS.ammo==='unlimited');let fire=C.firing()&&(A.cannonLeft>0||endless)&&!A.end;if(fire&&!endless)A.cannonLeft-=A.cannon.rate/60*dt/n;A.fight.step(dt/n,fire,inp);}if(window.RabSticks)RabSticks.feel({firing:C.firing(),hp:mine.hp});   /* Rumble, if the player turned it on (ui/sticks.js) */}
    else A.fight.step(dt,false,lastInput);
    if(!(A.fight.realism&&A.fight.realism.fuel==='unlimited'))A.fuel-=dt/60*(.4+.6*me.throttle)*3;   /* a fight burns fuel three times as fast as the cruise out */
    for(const s of uo.shots){A.arms.bolt(s.from,s.dir,s.weapon,ue);FX.flash(s.from.clone().addScaledVector(s.dir,A.ut.radius+2),s.weapon.look.size*.6);}uo.shots.length=0;
    A.arms.step(dt,[{e:mine,armour:ct.armour},{e:ue,armour:A.ut.armour}]);
    if(ue.dead&&!uo.crashed){const r=uo.fall(dt,H);
      if(r==='impact'){const p=uo.pos.clone(),wet=p.y<=A.water+.5&&A.world.heightAt(p.x,p.z)<A.water;FX.explode(p.clone().add(V.set(0,3,0)),true,null,true);
        if(!wet){A.world.blast(p,{radius:A.ut.radius*1.6,crater:A.ut.radius*.7,all:true});template(A.ut.wreck,null).then(t=>{if(!A)return;const w=RabFlyModel.make(THREE,t,{});w.position.set(p.x,A.world.heightAt(p.x,p.z),p.z);w.rotation.y=-uo.yaw;air.scene.add(w);A.wm=w;A.um.visible=false;}).catch(()=>{});}
        else A.um.visible=false;
        finish('down');A.end.sea=wet;A.end.at=placeOf(p);}
      if(r==='landed'){for(const m of A.glow)m.emissiveIntensity=.25;finish('down','It came down under control and sits intact.');A.end.at=placeOf(uo.pos);A.end.sea=false;}}
    if(uo.escaped&&!ue.dead)finish('escaped');
    if((mine.dead||me.crashed)&&!A.end)finish('lost',me.crashed&&!mine.dead?'It hit the ground.':'');
    if(!A.end&&A.fuel<=Math.max(3,E.distance(A.c,S.base)/ct.transitSpeed*60+2))finish('broke','Fuel low: heading home.');
    if(!A.end&&!ue.dead&&me.pos.distanceTo(uo.pos)>45000)finish('broke','Lost touch with it.');
    if(A.end&&(A.endT-=dt)<=0&&!A.debriefed)debrief();}
  /* the models follow */
  A.gm.position.copy(me.pos);A.gm.quaternion.copy(me.quat);RabFlyModel.pose(A.gm,{roll:lastInput.roll,pitch:lastInput.pitch,yaw:lastInput.yaw,gear:0,flaps:0,dt:paused?0:dt,running:!mine.dead});
  A.gm.visible=!(mine.dead&&!mine.falling)&&A.view!=='cockpit';for(const m of A.burner)m.emissiveIntensity=.3+me.throttle*.9;
  if(A.um.visible){A.um.position.copy(uo.pos);A.um.quaternion.copy(uo.quat);if(A.spin){Q.setFromAxisAngle(V.set(1,0,0),uo.spin);A.spin.quaternion.copy(A.spinRest).multiply(Q);}
    if(!ue.dead){const k=1.2+.4*Math.sin(A.t*(uo.mode==='attack'?9:3));for(const m of A.glow)m.emissiveIntensity=k;}}
  /* the camera: behind, in the seat, or behind and looking at the target */
  if(A.view==='cockpit'){A.gm.visible=false;air.camera.position.copy(V.fromArray(ct.eye).applyQuaternion(me.quat).add(me.pos));air.camera.quaternion.copy(me.quat);}
  else{const back=V.set(0,4.2,22).applyQuaternion(me.quat).add(me.pos);if(A.view==='target'){const d=uo.pos.clone().sub(me.pos).normalize(),up=new THREE.Vector3(0,1,0).addScaledVector(d,-d.y).normalize();back.copy(me.pos).addScaledVector(d,-38).addScaledVector(up,11);}   /* behind our craft on the line to the target, raised, so neither hides the other */
    if(air.camera.position.distanceTo(back)>600||A.snap){air.camera.position.copy(back);A.snap=false;}else air.camera.position.lerp(back,1-Math.pow(.01,dt));const gh=GH(air.camera.position.x,air.camera.position.z)+2;if(air.camera.position.y<gh)air.camera.position.y=gh;
    air.camera.up.set(0,1,0);air.camera.lookAt(A.view==='target'?uo.pos:me.pos);}
  /* a camera set from outside, for the page's tests and pictures: {at: 'ufo' | 'me' | 'wreck', off: [x, y, z], or behind: 'me', dist, up, or side: true, dist, up (beside the line between them), look: 'ufo' | 'me' | 'mid'} */
  if(A.cam){const at=k=>k==='me'?me.pos:k==='wreck'&&A.wm?A.wm.position:uo.pos,c=A.cam;
    if(c.side){const m=me.pos.clone().lerp(uo.pos,.5),d=uo.pos.clone().sub(me.pos);d.y=0;d.normalize();air.camera.position.copy(m).add(V.set(-d.z,0,d.x).multiplyScalar(Math.max(c.dist||300,me.pos.distanceTo(uo.pos)*.75)));air.camera.position.y+=c.up||20;}
    else if(c.behind){const d=at(c.at).clone().sub(at(c.behind)).normalize();air.camera.position.copy(at(c.at)).addScaledVector(d,c.dist||70);air.camera.position.y+=c.up||15;}else air.camera.position.copy(at(c.at)).add(V.fromArray(c.off));air.camera.up.set(0,1,0);
    air.camera.lookAt(c.look==='mid'?me.pos.clone().lerp(uo.pos,.5):at(c.look||c.at));A.gm.visible=!(mine.dead&&!mine.falling);}
  $('sight').hidden=A.view!=='cockpit';hud(dt);}
const placeOf=p=>E.move({lat:A.lat,lon:A.lon},(Math.atan2(p.x,-p.z)*180/Math.PI+360)%360,Math.hypot(p.x,p.z)/1000);
const MODE={cruise:'cruising',evade:'evading',attack:'attacking',flee:'running',down:'going down'};
function hud(dt){const me=A.me,uo=A.uo,ut=A.ut,m=A.missiles[A.sel],dist=me.pos.distanceTo(uo.pos);
  /* the lock: the target held in the missile's sight long enough */
  if(m&&!A.ue.dead&&m.weapon.guided&&Air.seeker(me,uo,m.weapon).ok)A.lock+=dt;else A.lock=0;const locked=m&&m.weapon.guided&&A.lock>=m.weapon.lock;
  const alt=me.pos.y-GH(me.pos.x,me.pos.z);
  $('hud').textContent=A.c.name+'   '+Math.round(me.speed*3.6)+' km/h   Height '+Math.round(me.pos.y)+' m ('+Math.round(alt)+' above)   Throttle '+Math.round(me.throttle*100)+'%'+(me.stalled?'   STALL':'')+(paused?'   Paused':'')+
    '\nDamage '+Math.round((1-Math.max(0,A.mine.hp)/A.ct.hp)*100)+'%   Fuel '+Math.max(0,Math.round(A.fuel))+' min   Cannon '+(A.cannon?Math.max(0,Math.round(A.cannonLeft)):'none')+
    (m?'   '+m.weapon.name+' '+m.left+(m.weapon.guided?(locked?'   LOCK':A.lock>0?'   locking':''):''):'')+
    '\n'+ut.name+': '+(dist/1000).toFixed(1)+' km, '+(uo.crashed?(uo.onGround?'landed':'wrecked'):(pickOf(MODE,uo.mode)||''))+'   Hull '+Math.round(Math.max(0,A.ue.hp)/A.ue.hp0*100)+'%'+(A.end?'\n'+(A.end.outcome==='down'?'Target down.':A.end.outcome==='escaped'?'It got away.':A.end.outcome==='lost'?'You are going down.':'Heading home.'):'');
  /* the target's box, or an arrow at the edge pointing to it */
  air.camera.updateMatrixWorld();const p=uo.pos.clone().project(air.camera),inFront=p.z<1,W=innerWidth,Hh=innerHeight;
  if(!A.um.visible&&!A.wm||A.end&&A.end.outcome==='escaped'){$('tbox').hidden=true;$('tarrow').hidden=true;return;}
  if(inFront&&Math.abs(p.x)<1&&Math.abs(p.y)<1){const sx=(p.x+1)/2*W,sy=(1-p.y)/2*Hh,px=Math.max(18,Math.min(160,ut.radius*2/Math.max(1,dist)*Hh/(2*Math.tan(air.camera.fov*Math.PI/360))));
    const b=$('tbox');b.hidden=false;b.style.left=sx+'px';b.style.top=sy+'px';b.style.width=b.style.height=px+'px';b.classList.toggle('lock',!!locked);b.firstChild.textContent=(dist/1000).toFixed(1)+' km';$('tarrow').hidden=true;}
  else{$('tbox').hidden=true;let x=p.x,y=p.y;if(!inFront){x=-x;y=-y;}const a=Math.atan2(x,y),r=Math.min(W,Hh)*.42,ar=$('tarrow');ar.hidden=false;ar.style.left=(W/2+Math.sin(a)*r-10)+'px';ar.style.top=(Hh/2-Math.cos(a)*r-10)+'px';ar.style.transform='rotate('+a+'rad)';}}
function look(dt){const W=A.world,S2=W.S;ATM.keepFog(air.scene);ATM.ensure(S2,THREE,S2.land);
  if(S2.far&&!S2.placed){S2.placed=true;S2.far.position.set(-A.half,A.edgeSea>.5?A.water-.3:A.water+5,A.half);if(A.edgeSea>.5)S2.far.material.color.setRGB(.06,.1,.13);else S2.far.material.color.setRGB(.2,.24,.12);}
  ATM.show(S2,true);const L=ATM.light(S2,THREE,air.scene,dt),K=SKY.apply(S2,THREE,air.scene,air.camera,dt);
  /* at night the sun is put out and the whole picture dimmed: the lit panels and the bolts still show */
  const n=A.sky.night;if(n>0){sun.intensity*=1-.85*n;const h=air.scene.children.find(c=>c.isHemisphereLight);if(h)h.intensity*=1-.7*n;}$('veil').style.opacity=(n*.62).toFixed(2);
  W.tint(new THREE.Color(L.ambientColour).lerp(new THREE.Color(1,1,1),.6).multiplyScalar(K?.8+.25*Math.min(1,K.power):1).multiplyScalar(1-.6*n));
  const art=RabFlyArt.textures(THREE);W.uniforms.uArtOn.value=art.ready&&!low()?1:0;W.update(air.camera,paused?0:dt,120000);}
const toggleView=()=>{if(A)A.view=A.view==='chase'?'cockpit':A.view==='cockpit'?'target':'chase';},pause=()=>{paused=!paused;$('pauseb').classList.toggle('on',paused);},hide=()=>document.body.classList.toggle('bare');
$('viewb').onclick=toggleView;$('pauseb').onclick=pause;$('hideb').onclick=hide;$('unhide').onclick=hide;$('breakb').onclick=()=>{if(A&&!A.end)finish('broke','You broke off.');};
$('mslb').onclick=fireMissile;$('mslbtn').addEventListener('pointerdown',e=>{e.preventDefault();fireMissile();});$('armsb').onclick=nextArms;
addEventListener('keydown',e=>{const tag=document.activeElement&&document.activeElement.tagName||'';
  if(mode==='menu'){if(e.code==='Enter'&&!/SELECT|INPUT/.test(tag))newGame();return;}
  if(!$('card').hidden&&e.code==='Enter'){const b=$('card').querySelector('button.go');if(b){b.click();return;}}
  if(!$('panel').hidden&&e.code==='Enter'){const b=$('panel').querySelector('button.go');if(b)b.click();return;}
  if(mode==='globe'){if(/^Digit[1-6]$/.test(e.code))setSpeed(+e.code.slice(5)-1);if(e.code==='Space'){e.preventDefault();paused=!paused;speedLabel();}if(e.code==='KeyI'&&$('intercept')&&!$('intercept').disabled)intercept();
    if(e.code==='KeyR'&&$('recall'))$('recall').click();if(e.code==='KeyF'&&$('panel').hidden)files();if(e.code==='Escape'){save();menu();}return;}
  if(mode==='air'){if(e.code==='Space'||/^Arrow/.test(e.code)){e.preventDefault();if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();}if(e.repeat)return;
    if(e.code==='KeyC')toggleView();if(e.code==='KeyP')pause();if(e.code==='KeyH')hide();if(e.code==='KeyM')fireMissile();if(e.code==='KeyN')nextArms();if(e.code==='KeyB')$('breakb').click();}});

/* ---------- each frame ---------- */
let last=0,running=true;
/* Realism: the player's own difficulty, on the menu (flight/realism.js); the view's blackouts, glare and readout in the air */
const REAL=window.RabFlyRealism||null,RVIEW=REAL?REAL.overlay(document,{after:renderer.domElement}):null,sunDir=new THREE.Vector3();if(REAL)REAL.button($('newb').parentNode,{game:'edefence'});
function frame(now){if(running)requestAnimationFrame(frame);const dt=Math.min(.05,(now-last)/1000||0);last=now;tick(dt,true);}
function tick(dt,draw){if(RVIEW&&draw!==false)RVIEW.update(mode==='air'&&A?{fight:A.fight,camera:air.camera,sun:sunDir.copy(sun.position).normalize()}:{});
  if(mode==='globe'){globeStep(dt);if(draw)renderer.render(G.scene,G.camera);}
  else if(mode==='air'&&A){airStep(dt);look(dt);FX.update(paused?0:dt,air.camera,{fight:A.fight,heightAt:H,rich:true,paused});if(A.gm.visible&&!low())FX.shadow(A.gm,A.gm,A.gm.userData.radius*.8,H,[sun.position.x/1000,sun.position.y/1000,sun.position.z/1000]);FX.endShadows();
    if(draw){renderer.render(air.scene,air.camera);if(window.RabDetail)RabDetail.page().end(renderer);}}
  if(toastT>0&&mode!=='globe'&&(toastT-=dt)<=0)$('toast').hidden=true;}
requestAnimationFrame(frame);
/* ---------- start ---------- */
(async()=>{try{const t=await fetch(PAGE+'rules/default.yaml').then(r=>{if(!r.ok)throw new Error('Could not fetch our ruleset ('+r.status+').');return r.text();});base=R.parse(t,'default.yaml');
  mod=RabEDMods.kept(KEEP);setRules();setPictures();menu();if(mod)msg('Your mod '+mod.name+' is on. Open it again to use its models.');window.RabED.ready=true;}
  catch(e){console.error(e);msg(e.message);}})();
rabMenu();
window.RabED={renderer,globe:G,air,controls:C,newGame,menu,startAir,intercept,back,fireMissile,nextArms,openMod,carryOn,save,files,pilots,campaignEnd,card,pic,
  get state(){return S;},set state(v){S=v;},get rules(){return rules;},get mode(){return mode;},get A(){return A;},get sel(){return sel;},set sel(v){sel=v;panel();},get mod(){return mod;},get modReport(){return modReport;},
  set paused(v){paused=!!v;},get paused(){return paused;},set view(v){if(A){A.view=v;A.snap=true;}},snap(){if(A)A.snap=true;},set cam(v){if(A)A.cam=v;},mend(){if(!A)return;const m=A.mine;m.dead=false;m.falling=false;m.hp=m.hp0;A.me.crashed=false;A.me.onGround=false;if(A.end&&A.end.outcome==='lost')A.end=null;},setSpeed,panel,
  stop(){running=false;},step(dt,n,draw){for(let i=0;i<(n||1);i++)tick(dt,false);if(draw!==false){if(mode==='air')renderer.render(air.scene,air.camera);else renderer.render(G.scene,G.camera);if(RVIEW)RVIEW.update(mode==='air'&&A?{fight:A.fight,camera:air.camera,sun:sunDir.copy(sun.position).normalize()}:{});}},get realismView(){return RVIEW;}};
})();
