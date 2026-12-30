/* Rabblings Engine, shared by the flight games: realism, the player's own difficulty. Our own code.
   Every flight game offers the same settings (docs/MASTER-RULES.md, "Realism in the flight games"). They change how the
   planes fly and fight, never how the game looks: that is the Classic / Rabblings slider's, which stays apart from this.
   Nothing here knows a game's name; a game gives its own places on the slider, its own score figures and its own words.

     RabFlyRealism.SETTINGS              the settings, each {id, name, tip, values: [[value, word, tip]]} (skill: a number)
     RabFlyRealism.PLACES                the Low-to-High slider's five places (ours), each a whole set of settings
     RabFlyRealism.START                 which place a game starts on when the player has chosen nothing (1: as our planes
                                         flew before there was a setting)
     RabFlyRealism.OURS                  our score figures (ours): what each easier setting multiplies the score by
     RabFlyRealism.normal(s, start)      -> every setting present and allowed (a missing or bad one takes start's)
     RabFlyRealism.preset(i, places, cur, keep)  -> a copy of place i (keep: settings a game's places leave as cur has them)
     RabFlyRealism.placeOf(s, places, keep)      -> its place, or -1 (the player's own mix)
     RabFlyRealism.factor(s, table)      -> the score multiplier for these settings (table: a game's figures, OURS if none)
     RabFlyRealism.load(game, o)         -> the settings kept for this game on this device (ui/options.js store, "realism");
     RabFlyRealism.save(game, s)            o: {places, start}
     RabFlyRealism.plane(p, s)           puts the flight model and torque on a plane (flight/plane.js reads assist, soft, torque)
     RabFlyRealism.skill(base, s)        -> an enemy pilot's skill, moved by the Enemy skill setting (0.5 leaves it alone)
     RabFlyRealism.pilot()               -> the pilot's body under load: {black, red, hands, step(dt, g, s)} (g-force effects)
     RabFlyRealism.jamStep(gun, dt, firing, g, s, rnd)   -> true while that gun is jammed (gun jams)
     RabFlyRealism.glare(view, sun)      -> 0 to 1, how far the sun whites out a view looking that way (unit vectors)
     RabFlyRealism.inSun(eye, at, sun)   -> true when something at 'at' is lost in the sun's glare seen from 'eye'
     RabFlyRealism.overlay(doc, o)       -> {update({fight, camera, sun}), el}: the darkening, reddening and glare on screen,
                                         and the plain readout when Instruments is set to it. o.after: the game's 3D canvas;
                                         the overlay sits just above it, under the game's own buttons and panels
     RabFlyRealism.panel(host, o)        the Realism panel: the slider, every setting, the score factor; changes kept and
                                         put into effect at once (o: {game, places, keep, start, table, settings, onChange(s), close})
     RabFlyRealism.button(row, o)        a Realism button on a game's start screen that opens the panel
     RabFlyRealism.menu(o)               -> the Realism tab of the shared Rabblings menu (ui/menu.js cfg.realism): the slider
                                         and every setting on its own, applied together on Apply (mid-flight too). o: {game,
                                         places, keep, start (each a value or a function, for rules read later), table, extra:
                                         [settings of the game's own, e.g. Red Baron's Start], get(), set(s), apply(s), off(id, s)}.
                                         Without get / set it loads and saves this game's settings; apply(s) then puts them
                                         into effect (a flight under way: fight.realism = s)
     RabFlyRealism.SKILLS                the Enemy skill's five steps, Novice to Elite, as the panel and the menu show them

   flight/fight.js takes the settings (create(..., {realism})) and does the rest: limited rounds and jams on the player's
   guns, his fuel, his body under load, whether he can be hurt, whether planes collide, his plane's flight model and
   torque, and the enemy's skill. A game whose ground has buildings on it gives the bare ground for Collisions off. */
(function(root){
'use strict';
const clamp=(v,lo,hi)=>v<lo?lo:v>hi?hi:v;
const OO=(w1,t1,w2,t2)=>[['on',w1||'On',t1],['off',w2||'Off',t2]];
const SETTINGS=[
  {id:'vulnerable',name:'Damage',tip:'Whether your plane can be hurt',values:OO('On','Rounds, flak and collisions hurt your plane','Off','Your plane cannot be hurt (the ground still stops you)')},
  {id:'ammo',name:'Rounds',tip:'How many rounds your guns carry',values:[['limited','Limited','Each gun carries its belt; when it is empty it stops'],['unlimited','Unlimited','Your guns never run out']]},
  {id:'fuel',name:'Fuel',tip:'Whether your engine burns fuel',values:[['limited','Limited','The engine burns fuel by the throttle, and a holed tank leaks'],['unlimited','Unlimited','The tanks never run dry']]},
  {id:'gforce',name:'G-force',tip:'Your body under a hard pull',values:OO('On','A hard pull greys and blacks out the view and your hands go; pushing hard reddens it. It comes back when the load eases','Off','No blackouts or redouts')},
  {id:'collisions',name:'Collisions',tip:'Whether planes and buildings are solid',values:OO('On','Planes that touch hurt each other; buildings and trees are solid','Off','You pass through other planes and buildings (the ground is still the ground)')},
  {id:'glare',name:'Sun glare',tip:'Looking towards the sun',values:OO('On','Looking near the sun whites out the view and hides planes in it','Off','The sun never dazzles')},
  {id:'jams',name:'Gun jams',tip:'Whether your guns jam',values:OO('On','Long bursts and firing under a hard pull can jam a gun; it clears after a while','Off','Your guns never jam')},
  {id:'model',name:'Flight model',tip:'How the planes fly',values:[['authentic','Authentic','A hard pull stalls the wing at any speed and a stalled plane spins'],['intermediate','Intermediate','The wing stalls if you pull too hard, but gently: spins are slow to start and quick to stop'],['easy','Easy','The wing cannot be pulled past its stall']]},
  {id:'torque',name:'Torque',tip:'The engine\'s twist and a rotary\'s gyroscope',values:OO('On','The engine twists the plane at full power and a rotary pulls the nose round in turns','Off','No twist and no gyroscope')},
  {id:'instruments',name:'Instruments',tip:'What you read your speed and height from',values:[['dials','Dials','The plane\'s own instruments only'],['readout','Readout','A plain readout of speed, height, heading, rounds and fuel as well']]},
  {id:'skill',name:'Enemy skill',tip:'How good the enemy\'s pilots are',range:[0,1]}];
/* (ours) the slider's five places. Place 1 is how our planes flew before there was a setting: every game starts there */
const P=(a)=>({vulnerable:'on',ammo:a[0],fuel:a[1],gforce:a[2],collisions:a[3],glare:a[4],jams:a[5],model:a[6],torque:a[7],instruments:a[8],skill:a[9]});
const PLACES=[
  P(['unlimited','unlimited','off','off','off','off','easy','off','readout',.25]),
  P(['unlimited','limited','off','on','off','off','easy','on','dials',.5]),
  P(['limited','limited','on','on','off','off','intermediate','on','dials',.6]),
  P(['limited','limited','on','on','on','on','authentic','on','dials',.75]),
  P(['limited','limited','on','on','on','on','authentic','on','dials',.9])];
const START=1;
/* (ours) our score figures: each easier setting multiplies the score; the enemy's skill from its least to its most */
const OURS={invulnerable:.1,ammo_unlimited:.8,fuel_unlimited:.9,fuel_times:1,no_g_effects:.8,no_collisions:.85,collisions_when_invulnerable:false,
  no_glare:.95,no_jams:.95,no_torque:.9,model:{authentic:1,intermediate:.85,easy:.7},instruments:{dials:1,readout:.95},enemy_skill:[.8,.4]};
const ids=SETTINGS.map(x=>x.id);
function normal(s,start){const base=start||PLACES[START],o={};s=s&&typeof s==='object'?s:{};
  for(const S of SETTINGS){const v=s[S.id];if(S.range)o[S.id]=typeof v==='number'&&isFinite(v)?clamp(v,S.range[0],S.range[1]):base[S.id];else o[S.id]=S.values.some(x=>x[0]===v)?v:base[S.id];}
  return o;}
function preset(i,places,cur,keep){places=places||PLACES;const p=normal(places[clamp(i|0,0,places.length-1)]);if(cur&&keep)for(const k of keep)if(k in p)p[k]=normal(cur)[k];return p;}
function placeOf(s,places,keep){places=places||PLACES;s=normal(s);for(let i=0;i<places.length;i++){const p=normal(places[i]);if(ids.every(k=>(keep&&keep.includes(k))||(k==='skill'?Math.abs(p.skill-s.skill)<.01:p[k]===s[k])))return i;}return -1;}
const num=v=>typeof v==='number'&&isFinite(v);
function factor(s,T){T=T||OURS;s=normal(s);let m=1;const f=k=>num(T[k])?T[k]:1;
  if(s.vulnerable==='off')m*=f('invulnerable');
  if(s.ammo==='unlimited')m*=f('ammo_unlimited');
  if(s.fuel==='unlimited')m*=Math.pow(f('fuel_unlimited'),num(T.fuel_times)?T.fuel_times:1);
  if(s.gforce==='off')m*=f('no_g_effects');
  if(s.collisions==='off'&&(s.vulnerable==='on'||T.collisions_when_invulnerable))m*=f('no_collisions');
  if(s.glare==='off')m*=f('no_glare');
  if(s.jams==='off')m*=f('no_jams');
  if(s.torque==='off')m*=f('no_torque');
  if(T.model&&num(T.model[s.model]))m*=T.model[s.model];
  if(T.instruments&&num(T.instruments[s.instruments]))m*=T.instruments[s.instruments];
  if(Array.isArray(T.enemy_skill))m*=T.enemy_skill[0]+T.enemy_skill[1]*s.skill;
  return m;}
const store=game=>root.RabOptions&&root.RabOptions.store?root.RabOptions.store(game):null;
function load(game,o){o=o||{};const start=normal((o.places||PLACES)[o.start==null?START:o.start]);const K=store(game);return normal(K?K.get('realism',null):null,start);}
function save(game,s){const K=store(game);return K?K.set('realism',normal(s)):false;}
/* the flight model and torque on one plane (plane.js): Authentic, no help and full stalls; Intermediate, no help but the
   stall softened; Easy, the pilot's hand kept off the stall */
function plane(p,s){if(!p)return p;s=normal(s);p.assist=s.model==='easy';p.soft=s.model==='intermediate'?1:0;p.torque=s.torque==='on'?1:0;return p;}
const skill=(base,s)=>{s=normal(s);const b=num(base)?base:.4;return clamp(b+(s.skill-.5)*.8,0,1);};
/* (ours) the pilot under load. Above about 4.5 g the blood drains from his head: the view greys, then goes black, and as
   it goes his hands go with it, so the stick falls back and the load eases; under about -1.5 g it reddens the same way.
   Both come back as soon as the load is off, a little slower after a full blackout */
const BODY={grey:4.5,build:.28,ease:.45,easeLow:.8,red:-1.5,redBuild:.6,redEase:.6,hands:.7,hold:1.2};
function pilot(){const B={black:0,red:0,hands:1,out:0,
  step(dt,g,s){if(!(dt>0))return B;if(s&&normal(s).gforce==='off'){B.black=B.red=B.out=0;B.hands=1;return B;}g=num(g)?g:1;
    if(g>BODY.grey)B.black=Math.min(1,B.black+BODY.build*(g-BODY.grey)*dt);
    else if(B.out>0)B.out-=dt;
    else B.black=Math.max(0,B.black-(g<2?BODY.easeLow:BODY.ease)*dt);
    if(B.black>=1&&B.out<=0&&g>BODY.grey)B.out=BODY.hold;
    if(g<BODY.red)B.red=Math.min(1,B.red+BODY.redBuild*(BODY.red-g)*dt);else B.red=Math.max(0,B.red-BODY.redEase*dt);
    const worst=Math.max(B.black,B.red);B.hands=1-clamp((worst-BODY.hands)/(1-BODY.hands),0,1);return B;}};return B;}
/* (ours) a gun's jams: it heats in a long burst and cools when it rests; the longer past a few seconds of firing, and the
   harder the pull, the likelier a jam; a jam clears after a few seconds */
const JAM={burst:3,heat:.06,g:.015,cool:.6,clear:[3,6]};
function jamStep(G,dt,firing,g,s,rnd){rnd=rnd||Math.random;if(!G||!(dt>0))return false;if(s&&normal(s).jams==='off'){G.jam=0;G.heat=0;return false;}
  if(G.jam>0){G.jam-=dt;if(G.jam<=0){G.jam=0;G.heat=0;}return G.jam>0;}
  if(firing){G.heat=(G.heat||0)+dt;const over=Math.max(0,G.heat-JAM.burst),hard=Math.max(0,Math.abs(g||1)-3),p=(JAM.heat*over+JAM.g*hard)*dt;
    if(rnd()<p){G.jam=JAM.clear[0]+(JAM.clear[1]-JAM.clear[0])*rnd();G.jams=(G.jams||0)+1;return true;}}
  else G.heat=Math.max(0,(G.heat||0)-JAM.cool*dt);
  return false;}
/* (ours) the sun's glare: nothing beyond 25 degrees of the sun, rising to a white-out at its centre; none with the sun down */
const GLARE={wide:25*Math.PI/180,lost:8*Math.PI/180};
function glare(v,sun){if(!v||!sun||sun.y<=-.02)return 0;const d=clamp(v.x*sun.x+v.y*sun.y+v.z*sun.z,-1,1),a=Math.acos(d);if(a>=GLARE.wide)return 0;const k=1-a/GLARE.wide;return k*k*clamp((sun.y+.02)/.1,0,1);}
function inSun(eye,at,sun){if(!sun||sun.y<=0)return false;const x=at.x-eye.x,y=at.y-eye.y,z=at.z-eye.z,l=Math.hypot(x,y,z)||1;const d=clamp((x*sun.x+y*sun.y+z*sun.z)/l,-1,1);return Math.acos(d)<GLARE.lost;}

/* ---------- on screen ---------- */
function overlay(doc,o){doc=doc||root.document;if(!doc)return null;o=o||{};const el=doc.createElement('div');el.className='rab-realism-view';
  const after=o.after&&o.after.parentNode?o.after:null,zc=after&&doc.defaultView?doc.defaultView.getComputedStyle(after).zIndex:'auto';
  el.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:'+(zc&&zc!=='auto'?zc:'0')+';opacity:1';
  const dark=doc.createElement('div'),red=doc.createElement('div'),sun=doc.createElement('div'),read=doc.createElement('div');
  dark.style.cssText='position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(0,0,0,.35) 0%,#000 70%);opacity:0';
  red.style.cssText='position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(140,0,0,.45) 0%,#5a0000 75%);opacity:0';
  sun.style.cssText='position:absolute;width:0;height:0;border-radius:50%;opacity:0;background:radial-gradient(circle,#fff 0%,#fff 22%,rgba(255,252,236,.85) 45%,rgba(255,250,230,0) 72%)';
  read.style.cssText='position:absolute;left:8px;bottom:70px;font:13px/1.35 system-ui,sans-serif;color:#f4efe0;background:rgba(20,18,12,.55);padding:3px 8px;border-radius:4px;display:none;white-space:pre';
  read.className='rab-readout';el.append(sun,dark,red,read);if(after)after.after(el);else (doc.body||doc.documentElement).append(el);
  const T=()=>root.THREE;let v=null,w=null;
  return {el,state:{black:0,red:0,glare:0},
    update(o){o=o||{};const F=o.fight,me=F&&F.planes?F.planes.find(q=>!q.ai):null,cam=o.camera,S=me&&F.realism?normal(F.realism):null;
      const b=me&&me.crew?me.crew.black:0,r=me&&me.crew?me.crew.red:0;dark.style.opacity=String(Math.min(1,b*1.05));red.style.opacity=String(Math.min(.95,r));
      let g=0;if(S&&S.glare==='on'&&cam&&o.sun&&T()){v=v||new (T().Vector3)();w=w||new (T().Vector3)();cam.getWorldDirection(v);g=glare(v,o.sun);
        if(g>0){w.copy(o.sun).multiplyScalar(1000).add(cam.getWorldPosition(new (T().Vector3)())).project(cam);const W=(doc.defaultView||root).innerWidth,H=(doc.defaultView||root).innerHeight,R=Math.max(W,H)*(.25+.5*g);
          sun.style.left=((w.x+1)/2*W-R)+'px';sun.style.top=((1-w.y)/2*H-R)+'px';sun.style.width=sun.style.height=(2*R)+'px';}}
      sun.style.opacity=String(Math.min(1,g*1.3));
      const show=!!(S&&S.instruments==='readout'&&me&&!me.dead);read.style.display=show?'block':'none';
      if(show){const p=me.p,f=T()?new (T().Vector3)(0,0,-1).applyQuaternion(p.quat):{x:0,z:-1},hd=(Math.atan2(f.x,-f.z)*180/Math.PI+360)%360;
        read.textContent=Math.round((p.speed||0)/.44704)+' mph   '+Math.round(p.pos.y*3.28084)+' ft   '+String(Math.round(hd)).padStart(3,'0')+'\u00b0'+
          (me.ammo?'   '+(S.ammo==='unlimited'?'\u221e':me.ammo.left())+' rounds':'')+(me.fuel!=null?'   Fuel '+(S.fuel==='unlimited'?'full':Math.round(me.fuel*100)+'%'):'')+(me.jammed?'   JAMMED':'');}
      this.state={black:b,red:r,glare:g};return this.state;},
    remove(){el.remove();}};}

/* the Realism panel: the slider from Low to High first, then each setting on its own, and the score factor. Words a word
   or two; the rest in the hover titles (and a tap on a name shows it). Every control is a button, so it is tappable */
let styled=false;
function style(doc){if(styled)return;styled=true;const s=doc.createElement('style');s.textContent=
  '.rab-real{position:fixed;inset:0;z-index:40;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.45);font:14px system-ui,sans-serif;color:#2b2112}'+
  '.rab-real .box{background:#efe3c4;border:2px solid #7a5a2a;border-radius:8px;padding:10px 14px;max-width:min(560px,96vw);max-height:92vh;overflow:auto;box-shadow:0 6px 24px rgba(0,0,0,.5)}'+
  '.rab-real h3{margin:2px 0 8px;font-size:17px}.rab-real .ends{display:flex;justify-content:space-between;font-weight:bold;font-size:12px}'+
  '.rab-real .places{display:flex;gap:4px;margin:2px 0 8px}.rab-real .places button{flex:1;min-height:34px}'+
  '.rab-real .row{display:flex;align-items:center;gap:4px;margin:3px 0;flex-wrap:wrap}.rab-real .row>span{min-width:96px;cursor:help}'+
  '.rab-real button{font:inherit;min-height:32px;min-width:44px;padding:2px 8px;border:1px solid #7a5a2a;border-radius:4px;background:#f8f0dc;color:#2b2112;cursor:pointer}'+
  '.rab-real button.on{background:#7a5a2a;color:#fff}.rab-real .score{margin:8px 0 4px;font-weight:bold}.rab-real .why{font-size:12px;min-height:16px;color:#5a4526}'+
  '.rab-real .foot{display:flex;gap:6px;justify-content:flex-end;margin-top:8px}';(doc.head||doc.documentElement).append(s);}
function panel(host,o){o=o||{};const doc=(host&&host.ownerDocument)||root.document;style(doc);const places=o.places||PLACES,T=o.table||OURS;
  let s=o.settings?normal(o.settings):load(o.game,o);
  const wrap=doc.createElement('div');wrap.className='rab-real';wrap.dataset.realism='panel';const box=doc.createElement('div');box.className='box';wrap.append(box);
  const mk=(t,txt,cls,tip)=>{const e=doc.createElement(t);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;if(tip)e.title=tip;return e;};
  const why=mk('div','','why');
  const put=()=>{s=normal(s);if(o.game)save(o.game,s);if(o.onChange)try{o.onChange(s);}catch(e){console.error(e);}draw();};
  function draw(){box.innerHTML='';box.append(mk('h3','Realism',null,'How the planes fly and fight: your own difficulty. Separate from Classic and Rabblings, which is how the game looks'));
    const ends=mk('div',null,'ends');ends.append(mk('span','Low'),mk('span','High'));box.append(ends);
    const row=mk('div',null,'places'),at=placeOf(s,places,o.keep);row.title='Low to High: sets every setting at once; then change any one below';
    places.forEach((p,i)=>{const b=mk('button',String(i+1),at===i?'on':'',(i===0?'Low':i===places.length-1?'High':'Place '+(i+1))+': score '+Math.round(factor(p,T)*100)+'%');b.dataset.place=i;b.onclick=()=>{s=preset(i,places,s,o.keep);put();};row.append(b);});
    box.append(row);
    for(const S of SETTINGS){const r=mk('div',null,'row'),n=mk('span',S.name,null,S.tip);n.onclick=()=>{why.textContent=S.tip;};r.append(n);r.dataset.setting=S.id;
      if(S.range){for(const [v,w] of [[0,'Novice'],[.25,'Junior'],[.5,'Veteran'],[.75,'Ace'],[1,'Elite']]){const b=mk('button',w,Math.abs(s.skill-v)<.13?'on':'',S.tip+': '+w);b.dataset.value=v;b.onclick=()=>{s.skill=v;put();};r.append(b);}}
      else for(const [v,w,t] of S.values){const b=mk('button',w,s[S.id]===v?'on':'',t);b.dataset.value=v;b.onclick=()=>{s[S.id]=v;put();};b.onfocus=b.onmouseenter=()=>{why.textContent=t;};r.append(b);}
      box.append(r);}
    const sc=mk('div','Score '+Math.round(factor(s,T)*100)+'%','score','What a mission\'s score is multiplied by with these settings');sc.dataset.realism='score';box.append(sc,why);
    const foot=mk('div',null,'foot'),done=mk('button','Done',null,'Close (Escape)');done.dataset.realism='done';done.onclick=close;foot.append(done);box.append(foot);}
  function close(){wrap.remove();doc.removeEventListener('keydown',key,true);if(o.close)o.close(s);}
  const key=e=>{if(e.code==='Escape'){e.preventDefault();e.stopPropagation();close();}};doc.addEventListener('keydown',key,true);
  wrap.addEventListener('click',e=>{if(e.target===wrap)close();});
  draw();(host||doc.body).append(wrap);return {el:wrap,get settings(){return s;},close};}
function button(row,o){if(!row)return null;const doc=row.ownerDocument||root.document,b=doc.createElement('button');b.type='button';b.textContent='Realism';b.title='Realism: how the planes fly and fight, from Low to High';b.className=o&&o.className||'';b.dataset.realism='open';
  b.onclick=e=>{e.preventDefault();panel(doc.body,o);};row.append(b);return b;}

/* the shared menu's Realism tab (ui/menu.js): every setting with its choices (Enemy skill on its five steps) */
const SKILLS=[[0,'Novice'],[.25,'Junior'],[.5,'Veteran'],[.75,'Ace'],[1,'Elite']];
const val=x=>typeof x==='function'?x():x;
function menu(o){o=o||{};const places=()=>val(o.places)||PLACES,keep=()=>val(o.keep)||null,startAt=()=>{const v=val(o.start);return v==null?START:v;},extra=o.extra||[];
  const list=SETTINGS.map(S=>({id:S.id,name:S.name,tip:S.tip,values:S.range?SKILLS.map(([v,w])=>[v,w,S.tip+': '+w]):S.values.map(v=>v.slice())})).concat(extra);
  const get=o.get||(()=>{const s=load(o.game,{places:places(),start:startAt()});for(const x of extra)s[x.id]=x.get?x.get():x.def;return s;});
  const set=o.set||(s=>{const n=normal(s);save(o.game,n);for(const x of extra)if(x.set&&x.id in s)x.set(s[x.id]);if(o.apply)return o.apply(n,s);});
  return {settings:list,get places(){return places();},get start(){return startAt();},get,set,off:o.off||null,
    tip:'Your own difficulty: how the planes fly and fight. Low to High sets every setting at once; then change any one below. It never changes the look.',
    placeOf:s=>placeOf(s,places(),keep()),
    preset:(i,cur)=>Object.assign({},cur,preset(i,places(),cur,keep())),   /* a setting the places do not hold (a game's own, Start) kept as it is */
    score:s=>'Score '+Math.round(factor(s,val(o.table)||OURS)*100)+'%.'};}

const api={SKILLS,menu,SETTINGS,PLACES,START,OURS,BODY,JAM,GLARE,normal,preset,placeOf,factor,load,save,plane,skill,pilot,jamStep,glare,inSun,overlay,panel,button};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyRealism=api;
})(typeof window!=='undefined'?window:globalThis);
