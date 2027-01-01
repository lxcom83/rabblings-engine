/* Star Trail: leaving town and travelling, on the original's own travel screen. Seen and measured in DOSBox (FORMATS.md,
   "The travel screen"): the signpost's question, the menu (Commence Marching, Route Planning), the compass, the march
   with its clock, weather and horse, dusk, the camp beside the road, crossroads and towns. Texts are the game's own by
   number (FEATURE.LTX, MMASK.LTX, CAMP.LTX, POISON.LTX, GLOBLTXT.LTX). Loaded after roa2classic.js and roa2story.js; the
   roads' own rules are in roa2travel.js. Where the program's numbers are not known the line says OUR READING. */
(function(){
'use strict';
const T=ROA2TRAVEL,K=ROA2CAMP,{txt,fix,fillIn,yesNo,pickHero,visit,common,redraw}=CL.kit;
const HOUR_MS=650;                         // real time an hour on the road takes (a day passes in about eight seconds)
const DUSK=18.9,DARK=24,WAKE=7;             // dusk falls as the sun reaches the right edge of its box, as in the original
const F=n=>txt('FEATURE',n),C=n=>txt('CAMP',n);
// The journey is kept with the game (evState.road), so a camp can be saved and carried on:
// {at: a road point, or null; sec, rev, miles: how far along which road; plan:[{id,rev}]; done:[{id,rev}]; planned;
//  force, weather, month, from: the place left; dusk, told, day: what has been dealt with today}
let J=null,token=0,walking=null,win=null,rose=null,step=0,near=0,far=0,last=0,moving=false;
let show=null;                            // a route being planned: {plan, last}
let leaving=false;                         // the signpost's question is open: it needs the original's screen, whatever the play screen is set to
const on=()=>!!J||leaving,secs=()=>travelData.sections,sec=id=>secs().find(s=>s.id===id);
const learnt=()=>evState.roads=Array.isArray(evState.roads)?evState.roads:[],known=s=>T.isKnown(s,learnt()),learn=s=>{if(!known(s))learnt().push(s.id);};
const clock=()=>evState.clock==null?(evState.clock=485):evState.clock,hour=()=>(clock()%1440)/60,today=()=>Math.floor(clock()/1440);
const alive=()=>getParty().filter(h=>h.life>0);
const here=()=>J.sec!=null?T.alongAt(sec(J.sec),J.rev,J.miles):T.pointAt(secs(),J.at);
const placeAt=p=>travelData.places.find(q=>q.points.includes(p));
const townLevel=q=>q&&q.level?levels.findIndex(l=>l.sky&&l.map.toUpperCase().startsWith(q.level)):-1;
const ctx=()=>campCtx();
const say=(t,o)=>t?CL.say(t,o):Promise.resolve();
const gone=t=>t!==token||!J;

// ---------- the screen ----------
function look(p){const M=travelData.map;const [bx,by]=[T.MAP_OFFSET.x,T.MAP_OFFSET.y];win=[Math.max(bx,Math.min(M.w-bx-240,Math.round(p[0])-120)),Math.max(by,Math.min(M.h-by-200,Math.round(p[1])-100))];redraw();}
const shown=()=>{const m=CL.m;return !!J&&!CL.scene&&!(typeof battle!=='undefined'&&battle)&&!(m&&(m.type==='wares'||m.type==='icons'||m.type==='sheet'));};
const lineAt=(st,upto)=>{const L=T.lineOf(sec(st.id),st.rev),o=T.MAP_OFFSET;return (upto==null?L:L.slice(0,upto+1)).map(p=>[p[0]+o.x,p[1]+o.y]);};
let roadLines=null,roadKey='';
function draw(s){if(!J)return null;if(!win)look(here());const now=performance.now();
  const p=here(),S=J.sec!=null?sec(J.sec):J.plan.length?sec(J.plan[0].id):J.last!=null?sec(J.last):secs().find(q=>q.a===J.at||q.b===J.at),r=T.roadOf(S);
  if(moving&&(p[0]-win[0]<20||p[0]-win[0]>220||p[1]-win[1]<20||p[1]-win[1]>180))look(p);
  const key=learnt().join();if(!roadLines||key!==roadKey){roadKey=key;roadLines=secs().filter(known).map(q=>lineAt({id:q.id,rev:false}));}
  const route=J.done.map(q=>lineAt(q)).concat((show?show.plan:J.plan).map(q=>lineAt(q)));if(J.sec!=null)route.push(lineAt({id:J.sec,rev:J.rev},J.planned?null:p[2]));
  const dots=[];for(const q of travelData.places)for(const n of q.points)if(secs().some(x=>(x.a===n||x.b===n)&&known(x))){const d=T.pointAt(secs(),n);if(d)dots.push(d);}
  const pace=moving?T.speedOf(S,J.weather.weather,J.force).pace:0;
  return PS.drawRoad({...s,x:win[0],y:win[1],roads:roadLines,route,places:dots,party:moving||Math.floor(now/400)%2?null:p,weather:J.weather.weather,
    land:r.landPicture,street:r.roadPicture,pace,step:Math.floor(step),near,far,rose:rose&&{dirs:rose.ways.map(w=>w.dir),sel:rose.ways[rose.sel]&&rose.ways[rose.sel].dir},over:CL.draw});}

// ---------- the compass: pick one of the ways out of a point ----------
function compass(ways,at){moving=false;return new Promise(res=>{const l=show?show.last:J.last,onward=l!=null?ways.findIndex(w=>w.section.id!==l):0;rose={ways,sel:Math.max(0,onward),res};look(at);});}
function pick(i){const r=rose;if(!r)return;rose=null;redraw();r.res(i==null?null:r.ways[i]);}
async function pickByName(){const r=rose;rose=null;const i=await CL.list(F(82)||'Possible directions',r.ways.map(w=>F([52,56,53,58,55,59,54,57][w.dir])||T.DIRECTIONS[w.dir]),{sel:r.sel});if(!J)return;if(i<0){rose=r;redraw();}else r.res(r.ways[i]);}
// the ways from where the party stands: a point's roads, or on and back along the road it is on
function waysHere(){if(J.sec==null)return T.waysFrom(secs(),J.at);const s=sec(J.sec),p=here(),mk=rev=>{const miles=rev===J.rev?J.miles:s.miles-J.miles,L=T.lineOf(s,rev),i=T.alongAt(s,rev,miles)[2];return {section:s,reversed:rev,miles,to:rev?s.a:s.b,dir:T.heading(L.slice(i).length>1?L.slice(i):L.slice(-2))};};
  const a=mk(J.rev),b=mk(!J.rev);if(a.dir===b.dir)b.dir=(b.dir+4)%8;return [a,b];}
const asStep=w=>({id:w.section.id,rev:w.reversed,...(w.miles?{miles:w.miles}:{})});

// ---------- leaving a town ----------
async function leaveTown(i,gate){if(J)return;const q=travelData.places[i];keys.clear();leaving=true;psLayout(true);CL.place={};running=false;let ok=false;try{ok=await yesNo(txt('GLOBLTXT',448));}finally{leaving=false;}CL.place=null;if(!ok){running=true;return;}
  const gates=level.links.filter(l=>l.kind==='out'&&!l.to).map(l=>[l.column,l.row]),pts=q.points.map(p=>T.pointAt(secs(),p)||[0,0]),g=Math.max(0,gates.findIndex(l=>l[0]===gate.column&&l[1]===gate.row));
  start(q.points[T.matchGate(gates,pts,g)]);}
function start(point){evState.road={at:point,sec:null,rev:false,miles:0,plan:[],done:[],planned:false,last:null,force:false,weather:goodWeather(evState.weather),month:evState.month||1};begin();}
function begin(){again=false;J=evState.road;win=null;rose=null;walking=null;moving=false;CL.cancel0();J=evState.road;CL.place={};running=false;CL.title=null;psLayout(true);SND.travel();const t=++token;run(t).catch(e=>{console.error('journey',e);if(gone(t))return;const w=here();Object.assign(J,{camp:false,jobs:null,plan:[],done:[],halt:true});CL.m=null;CL.place={};running=false;if(!w)return stop();
    say('Something went wrong on the road: '+(e&&e.message||e)+'. The party stops where it is.').then(()=>{if(J&&!again){again=true;const u=++token;run(u).catch(x=>{console.error('journey',x);stop();});}});});}
let again=false;
function stop(){if(!J)return;token++;show=null;J=null;rose=null;walking=null;moving=false;delete evState.road;CL.place=null;roadLines=null;running=true;redraw();}
function drop(){token++;leaving=false;show=null;J=null;rose=null;walking=null;moving=false;roadLines=null;}

async function run(t){
  if(J.camp){await camp(true);if(gone(t))return;}
  for(;;){if(gone(t))return;if(!alive().length){await fallen(t);return;}
    if(J.sec==null&&!J.plan.length||J.halt){J.halt=false;if(!await choose(t)||gone(t))return;continue;}
    if(J.sec==null){const s=J.plan.shift();J.sec=s.id;J.rev=!!s.rev;J.miles=s.miles||0;}
    const why=await march();if(gone(t))return;
    if(why==='end'){const s=sec(J.sec);learn(s);J.done.push({id:s.id,rev:J.rev});J.last=s.id;J.at=J.rev?s.a:s.b;J.sec=null;J.miles=0;if(!await arrive(t)||gone(t))return;}
    else if(why==='dead'){if(!await fallen(t))return;}
    else if(why==='menu')await onTheWay(t);
    else if(!alive().length)continue;
    else if(why==='dusk'){J.dusk=today();const i=await CL.list(F(3),[F(4),F(5)]);if(gone(t))return;if(i!==1)await camp();}
    else if(why==='dark'){await say(F(6));if(gone(t))return;await camp();}
    else if(why==='day')await dayEvent(t);
    else if(why==='needs'){for(const m of J.say.splice(0)){await say(m);if(gone(t))return;}}}}

// standing still: march on in a chosen direction, plan a route, or go back into the town
async function choose(t){moving=false;J.halt=J.sec!=null;   // standing still on the way: a saved game keeps it so
  const place=J.sec==null&&placeAt(J.at),lv=townLevel(place);J.plan=[];J.done=[];J.planned=false;J.returning=false;look(here());
  if(!alive().length)return fallen(t);
  for(;;){const O=[[F(2),'go'],[F(1),'plan']];if(lv>=0)O.push([F(37),'town']);O.push([F(48),'hero']);
    const i=await CL.list(F(0),O.map(o=>o[0]));if(gone(t))return false;const v=i<0?'':O[i][1];
    if(v==='town'){enter(place,J.at);return false;}
    if(v==='hero'){await viewHero();if(gone(t))return false;continue;}
    if(v==='go'){const w=await compass(waysHere(),here());if(gone(t))return false;if(!w)continue;setOff(w);return true;}
    if(v==='plan'&&await planning(t))return true;if(gone(t))return false;}}
// nobody here can go on: another group of the party takes over where it stands, or the story ends
async function fallen(t){moving=false;const A=(evState.away||[]).findIndex(a=>a.party.some(h=>h.life>0));if(A<0){stop();ROA2STORY.lose('dead');return false;}
  await say('Nobody here can go on. The others of your party have to carry on without them. The fallen wait in the temples, with everything they carry.',{wide:7});if(gone(t))return false;
  const a=evState.away.splice(A,1)[0],down=getParty().slice();stop();(evState.benched=evState.benched||[]).push(...down);townParty=a.party;const k=levels.findIndex(l=>mapKey(l)===a.map);if(k>=0){load(k);const C=built.cell*S;player.x=a.c*C;player.z=a.r*C;player.yaw=-a.d*Math.PI/2;lastSquare=[a.c,a.r].join(',');}running=true;return false;}
function setOff(w){J.halt=false;const s=asStep(w);J.sec=null;J.plan=[s];}
// a route of known roads, one crossing after another; the map moves along with it
async function planning(t){let ways=waysHere().filter(w=>known(w.section)),at=here();const back={at:J.at,sec:J.sec,miles:J.miles,rev:J.rev,last:J.last},plan=[];J.planned=true;show={plan,last:J.last};try{return await planLegs(t,ways,at,back,plan);}finally{show=null;}}
// what is planned so far is only shown; the journey itself changes when the route is settled, so a game saved meanwhile is whole
async function planLegs(t,ways,at,back,plan){
  if(!ways.length){await say(F(26));J.planned=false;return false;}
  for(;;){const w=await compass(ways,at);if(gone(t))return false;
    if(!w){if(!plan.length||await yesNo(F(81))){if(gone(t))return false;Object.assign(J,back,{plan:[],planned:false});look(here());return false;}if(gone(t))return false;continue;}
    // a leg runs on through crossings where only one known road goes on, up to a place or a choice, as in the original
    let leg=w;for(let n=0;n<40;n++){plan.push(asStep(leg));show.last=leg.section.id;if(placeAt(leg.to))break;const on=T.waysFrom(secs(),leg.to).filter(x=>known(x.section)&&x.section.id!==leg.section.id);if(on.length!==1||plan.some(q=>q.id===on[0].section.id))break;leg=on[0];}
    at=T.pointAt(secs(),leg.to);look(at);
    const more=await yesNo(F(13));if(gone(t))return false;ways=T.waysFrom(secs(),leg.to).filter(x=>known(x.section));if(!more)break;}
  J.plan=plan.slice();J.sec=null;J.halt=false;look(here2(back));return true;}
const here2=b=>b.sec!=null?T.alongAt(sec(b.sec),b.rev,b.miles):T.pointAt(secs(),b.at);

// ---------- on the march ----------
function march(){return new Promise(res=>{moving=true;look(here());walking={res};last=performance.now();});}
function halt(why){const w=walking;if(!w)return;walking=null;redraw();w.res(why);}
const pronoun=(h,he,her)=>h.female?her:he;
function hungerWords(o){const h=o.who;if(o.kind==='hungry')return fillIn(txt('POISON',37),h.name);if(o.kind==='thirsty')return fillIn(txt('POISON',36),h.name);
  return fillIn(txt('POISON',o.kind==='eat'?39:38),h.name);}
// the game's own hunger clock says what it did; the travel screen shows it in a box, each kind once a day for a hero
function hunger(out){const d=today();if(!J.told||J.told.day!==d)J.told={day:d,list:[]};const L=[];for(const o of out||[]){const k=o.who.name+o.kind;if(J.told.list.includes(k))continue;J.told.list.push(k);L.push(hungerWords(o));}return L;}
function tick(){requestAnimationFrame(tick);if(!J||!walking)return;const now=performance.now(),dt=Math.min(100,now-last);last=now;
  if(psBusy()||CL.m||typeof battle!=='undefined'&&battle||typeof evRun!=='undefined'&&evRun)return;
  const s=sec(J.sec),v=T.speedOf(s,J.weather.weather,J.force),h=dt/HOUR_MS,before=clock(),day0=today();
  step+=dt/1000*(5+2*v.pace);near=(near+dt/1000*(6+7*v.pace))%43;far=(far+dt/1000*(2+3*v.pace))%43;
  evState.clock=before+h*60;J.miles+=v.miles*h;
  // a force march costs those who are worn out: one life point in four hours (OUR READING)
  if(J.force){J.worn=(J.worn||0)+h;if(J.worn>=4){J.worn-=4;for(const x of alive())if(x.life>1)x.life--;}}
  if(today()!==day0){J.weather=K.nextWeather(J.weather,J.month,Math.random);evState.weather=J.weather;}
  const out=hunger(passNeeds(false)),L=[...bodyNews(),...out];
  if(!alive().length){halt('dead');return;}
  if(J.miles>=s.miles){J.miles=s.miles;if(L.length)(J.say=J.say||[]).push(...L);halt('end');return;}
  if(L.length){(J.say=J.say||[]).push(...L);halt('needs');return;}
  const hh=hour();if(hh>=DARK-.2||hh<4){halt('dark');return;}
  if(hh>=DUSK&&J.dusk!==today()){halt('dusk');return;}
  if(J.day!==today()&&hh>=(J.at2=J.at2||10+Math.random()*7)){J.day=today();J.at2=0;halt('day');}}
requestAnimationFrame(tick);
// once a day on the road: a fight, a find, or water (roa2camp.js roadDay; the chances are OUR READING)
async function dayEvent(t){const r=skillTests?K.roadDay(getParty(),ctx()):{log:[]},land=sec(J.sec)&&T.roadOf(sec(J.sec)).land;
  for(const l of r.log){await say(l);if(gone(t))return;}
  if(r.fight){await fight(r.fight);return;}
  if(Math.random()<(land===2||land===5?.8:land===1?.4:.2)){ROA2NEEDS.fillSkins(getParty());for(const h of getParty())h.thirst=0;await say(F(83));}}
function fight(name){const i=fights.findIndex(f=>f.name===name);if(i<0)return Promise.resolve();return new Promise(res=>startBattle(i,getParty(),b=>{if(!J){running=true;res();return;}running=false;CL.place={};if(b.over==='monsters')getParty().forEach(h=>h.life=Math.min(h.life,0));SND.travel();redraw();res();}));}

// a right click, Esc or the walking icon while on the way
async function onTheWay(t){for(;;){const i=await CL.list(F(49),[F(49),F(48),F(60),F(51)]);if(gone(t))return;
    if(i===0){if(await change(t)!=='stay')return;if(gone(t))return;}else if(i===1){await viewHero();if(gone(t))return;}else if(i===2){await info(t);if(gone(t))return;}else return;}}
async function change(t){const O=[[F(11),'halt'],[F(10),'back'],[F(J.force?8:7),'force']];if(J.plan.length)O.push([F(12),'next']);O.push([F(51),'on']);
  const i=await CL.list(F(9),O.map(o=>o[0]));if(gone(t)||i<0)return 'stay';const v=O[i][1];
  if(v==='halt')J.halt=true;else if(v==='back')turnBack();else if(v==='next')J.plan=[];
  else if(v==='force'){if(J.force)J.force=false;else{const down=getParty().filter(h=>h.life<=0),weak=alive().filter(h=>h.life<h.lifeMax/3);
      if(down.length)await say(fillIn(F(40),down[0].name,pronoun(down[0],'him','her')));
      else{const ok=!weak.length||await yesNo(fillIn(F(44),weak[0].name)+fix(F(47)));if(gone(t))return 'stay';J.force=ok;}}}
  return v;}
function turnBack(){const s=sec(J.sec),back=J.done.slice().reverse().map(q=>({id:q.id,rev:!q.rev}));J.rev=!J.rev;J.miles=s.miles-J.miles;J.plan=back;J.done=[];J.planned=true;J.returning=true;}
async function viewHero(){const h=await pickHero(txt('GLOBLTXT',231),getParty());if(h)await CL.sheet(getParty().indexOf(h));CL.place=J?{}:null;}
const say3=n=>say(txt('MMASK',n+Math.floor(Math.random()*3)));
async function info(t,what){for(;;){const i=what!=null?what:await CL.list(F(74),[F(61),F(62),F(63),F(64),F(65)]);if(gone(t)||i<0||i>3)return;await tell(i);if(gone(t)||what!=null)return;}}
function tell(i){const S=J.sec!=null?sec(J.sec):secs().find(q=>q.id===J.last)||secs().find(q=>q.a===J.at||q.b===J.at),r=T.roadOf(S);
  return say3(i===0?15+3*J.weather.weather:i===1?30+3*r.land:i===2?54+3*r.quality:3*(J.sec!=null&&!J.halt?T.speedOf(S,J.weather.weather,J.force).pace:0));}

// ---------- the end of a road ----------
// the program's own event for the point, then the town, the crossroads or the end of the route
async function arrive(t){const p=J.at;look(here());for(const m of (J.say||[]).splice(0)){await say(m);if(gone(t))return false;}
  const sc=(window.ROA2EVENT_SCRIPTS||{}).ROADS,steps=sc&&sc.points&&sc.points[p];
  if(steps){const r=await new Promise(res=>runSteps(steps,(placeAt(p)||{}).name||'On the road',x=>res(x||{})));
    // the event took the party somewhere else: the journey is over (its move step has stopped it already) and the party walks on there
    if(r.moved){if(!gone(t))stop();if(!J){CL.place=null;running=true;redraw();}return false;}
    if(gone(t))return false;CL.place={};running=false;SND.travel();
    if(r.road!=null&&r.road!==p){Object.assign(J,{at:r.road,plan:[],done:[],last:null});return true;}
    if(r.sail){const q=travelData.places.find(x=>x.name.toLowerCase()===String(r.sail).toLowerCase());if(q){Object.assign(J,{at:q.points[0],plan:[],done:[],last:null});look(here());if(townLevel(q)>=0){enter(q,q.points[0]);return false;}return true;}}
    if(r.back){const q=J.done[J.done.length-1];J.plan=q?[{id:q.id,rev:!q.rev}]:[];J.done=[];return true;}}
  if(J.returning&&!J.plan.length){J.returning=false;await say(F(24));if(gone(t))return false;}
  const q=placeAt(p);
  if(townLevel(q)>=0){if(await yesNo(F(28))){if(!gone(t))enter(q,p);return false;}if(gone(t))return false;}
  if(J.plan.length){const W=T.waysFrom(secs(),p);if(W.length>2&&W.some(w=>!known(w.section))&&!J.returning){const i=await CL.list(F(31),[F(32),F(33)]);if(gone(t))return false;if(i===1){J.plan=[];return true;}}return true;}
  if(steps)return true;
  if(J.planned){await say(F(30));return !gone(t);}
  // marching without a route: the next crossroads, and straight on to the compass
  if(townLevel(q)<0){const w=await compass(waysHere(),here());if(gone(t))return false;if(w){J.done=[];setOff(w);}}
  return true;}
function enter(q,point){const k=townLevel(q),T2=q.points.map(p=>T.pointAt(secs(),p)||[0,0]);stop();const G=levels[k].links.filter(l=>l.kind==='out'&&!l.to);load(k,G.length?G[T.matchGate(G.map(l=>[l.column,l.row]),T2,q.points.indexOf(point),true)]:undefined);SND.back();running=true;}

// ---------- the camp beside the road ----------
const quiet=()=>({...ctx(),rules:{...K.CAMP_RULES,night_fight_chance:0,night_thief_chance:0,visitor_chance:0}});
async function camp(again){const t=token,P=getParty();moving=false;J.camp=true;
  if(!again){const ate=ROA2NEEDS.camp(P,rules.items);for(const h of P)h.fed=(h.hunger||0)<100&&(h.thirst||0)<100;if(ate.length){await say(C(ate.some(o=>o.kind==='eat')?110:111));if(gone(t))return;}}
  SND.camp();let S=J.jobs=J.jobs||{guards:[],hunted:[],herbs:[]},slept=false;const tries=()=>S.hunted.length<2;
  const hunt=async h=>{if(S.hunted.includes(h.name)){await say(fillIn(C(15),h.name));return;}if(!tries()){await say(C(20));return;}S.hunted.push(h.name);const s=J.sec!=null?sec(J.sec):null,land=s?T.roadOf(s).land:0,wet=Math.random()<[.35,.6,1,1,.5,.8,1,1][land];
    if(wet)ROA2NEEDS.fillSkins(getParty());CL.tick(60);await say([fillIn(C(wet?16:17),h.name),...K.night([h],{[h.name]:'hunt'},quiet()).log].join('@'),{wide:7});};
  const herbs=async h=>{if(S.herbs.includes(h.name)){await say(fillIn(C(22),h.name));return;}S.herbs.push(h.name);CL.tick(120);await say(K.night([h],{[h.name]:'herbs'},quiet()).log.join('@'));};
  const guards=async()=>{S.guards=[];for(let i=1;i<=3;i++){const h=await pickHero(fillIn(C(11),i),alive().filter(x=>!S.guards.includes(x.name)));if(!h)break;S.guards.push(h.name);}};
  const keep=()=>{evState.campJobs={guards:S.guards.slice(),hunt:S.hunted.slice(),herbs:S.herbs.slice()};};
  await visit('CAMP2.BOB',C(0),async()=>{const icons=ROA2SCREEN.PLACE_ICONS.roadCamp;CL.lastIcons=icons;
    for(;;){let id=await CL.icon(icons);
      if(id==='leave'){const O=['actions','talent','magic','disk','party','sleep','former'],i=await CL.list(C(1),[124,4,5,35,36,7,126].map(C));if(i<0)continue;id=O[i];}
      if(id==='actions'){const i=await CL.list(C(127),[2,3,6,125,40].map(C));if(i===0)await guards();else if(i===1){if(!tries())await say(C(20));else{const h=await pickHero(C(14));if(h)await hunt(h);}}
        else if(i===2){const h=await pickHero(C(21));if(h)await herbs(h);}else if(i===3)delete evState.campJobs;if(i>=0&&i<3)keep();}
      else if(id==='former'){const B=evState.campJobs=goodJobs(evState.campJobs,['guards','hunt','herbs']),by=n=>alive().find(h=>h.name===n),names=L=>(L||[]).filter(by);if(!B||!names([...B.guards,...B.hunt,...B.herbs]).length){await say(C(134));continue;}
        const G=names(B.guards),lines=[G.length?'Guards: '+G.join(', '):'',names(B.herbs).length?C(6)+': '+names(B.herbs).join(', '):'',names(B.hunt).length?C(3)+': '+names(B.hunt).join(', '):''].filter(Boolean);
        if(!await yesNo(fix(C(129)).replace(/@+$/,'')+'@'+lines.join('@'),{wide:7}))continue;S.guards=G;for(const n of names(B.hunt))await hunt(by(n));for(const n of names(B.herbs))await herbs(by(n));}
      else if(id==='party')await say(txt('GLOBLTXT',25));
      else if(id==='sleep'){if(!await yesNo(C(27)))continue;await night(S);slept=true;return;}
      else if(common[id])await common[id]({});}});
  if(gone(t))return;CL.place={};running=false;if(slept){J.camp=false;J.jobs=null;}SND.travel();look(here());}
async function night(S){const P=getParty(),c=ctx(),jobs={};for(const n of S.guards)jobs[n]='watch';const n=K.night(P,jobs,c);
  for(const l of n.log)await say(l,{wide:7});
  // a visitor at the fire tells of the roads round about (CAMP.LTX 75: they are easy to find afterwards)
  if(!n.fight&&n.log.includes(campTexts.visitor||'A traveller sat with us by the fire for a while and told us about the area.')){const p=here();let k=0;for(const s of secs())if(!known(s)&&s.line.some(q=>Math.hypot(q[0]+16-p[0],q[1]+20-p[1])<45)){learn(s);k++;}if(k)await say(C(75));}
  if(n.fight){await fight(n.fight);if(!alive().length)return;}
  const at=clock();let up=Math.floor(at/1440)*1440+WAKE*60;if(up<at+240)up+=1440;evState.clock=Math.min(up,at+720);J.weather=K.nextWeather(J.weather,J.month,Math.random);evState.weather=J.weather;
  passNeeds(true);for(const l of bodyNews())await say(l);
  // a sleeping potion or tarnele makes the night do more good
  for(const h of P)if(h.sound_sleep){if(h.life>0&&!K.isIll(h))h.life=Math.min(h.lifeMax,h.life+h.sound_sleep);delete h.sound_sleep;}
  for(const l of [...K.weatherIllness(P,J.weather,c).log,...K.sleep(P,c).log.filter(x=>/ill/i.test(x)),...ROA2DIFF.rest(P,diffK(),K.isIll)])await say(l);}

// ---------- pointer and keys on the map ----------
function press(){if(walking)halt('menu');}
function click(x,y,right){if(CL.m)return false;CL.mouse=[Math.round(x),Math.round(y)];const h=PS.hitRoad(x,y)||{};
  if(rose){if(right){pickByName();return true;}if(h.dir!=null){const i=rose.ways.findIndex(w=>w.dir===h.dir);if(i>=0)pick(i);}else if(h.icon)pick(null);else if(h.logo)CL.logo();return true;}
  if(!walking)return true;if(h.logo){CL.logo();return true;}
  const t=token;if(right||h.icon==='walk'){press();return true;}
  if(h.icon==='hero'){viewHero();return true;}
  if(h.part&&h.part!=='time')info(t,{weather:0,land:1,speed:3}[h.part]);return true;}
function key(e){if(CL.m)return false;const k=e.key;if(rose){const n=rose.ways.length;if(k==='Enter'||k===' ')pick(rose.sel);else if(k==='Escape')pick(null);else if(k==='ArrowRight'||k==='ArrowDown'){rose.sel=(rose.sel+1)%n;redraw();}else if(k==='ArrowLeft'||k==='ArrowUp'){rose.sel=(rose.sel+n-1)%n;redraw();}else if(k==='F9'){CL.logo();}return true;}
  if(walking&&(k==='Escape'||k==='Enter'||k===' '||/^m$/i.test(k)))press();return true;}
const move0=CL.move;CL.move=(x,y)=>{if(rose&&!CL.m){const h=PS.hitRoad(x,y),i=h&&h.dir!=null?rose.ways.findIndex(w=>w.dir===h.dir):-1;if(i>=0&&i!==rose.sel){rose.sel=i;redraw();}CL.mouse=[Math.round(x),Math.round(y)];return;}move0(x,y);};

// a loaded game carries its journey on; anything that clears the screen drops the running one
CL.cancel0=CL.cancel;CL.cancel=()=>{drop();CL.cancel0();};
const load0=loadGame;window.loadGame=loadGame=function(from){const g=load0(from);if(g){const r=travelData&&goodRoad(evState.road);if(r){evState.road=r;begin();}else delete evState.road;}return g;};
// what a saved game says of the road, rebuilt from values that make sense, or null. A save can come from a file.
const num=(v,a,b,d)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):d;
function goodWeather(w){w=w&&typeof w==='object'?w:{};return {trend:Math.round(num(w.trend,0,9,0)),season:Math.round(num(w.season,0,3,0)),weather:Math.round(num(w.weather,0,4,0))};}
const names=v=>Array.isArray(v)?v.filter(x=>typeof x==='string').slice(0,8):[];
const goodJobs=(j,ks)=>{if(!j||typeof j!=='object')return null;const o={};for(const k of ks)o[k]=names(j[k]);return o;};
function goodRoad(r){if(!r||typeof r!=='object')return null;const s=r.sec!=null?sec(r.sec):null,at=r.at!=null&&T.pointAt(secs(),r.at)?r.at:null;if(r.sec!=null&&!(s&&s.line.length)||!s&&at==null)return null;
  const steps=L=>(Array.isArray(L)?L:[]).slice(0,80).map(q=>q&&sec(q.id)&&{id:q.id,rev:!!q.rev,...(q.miles>0?{miles:num(q.miles,0,sec(q.id).miles,0)}:{})}).filter(Boolean);
  return {at,sec:s?s.id:null,rev:!!r.rev,miles:s?num(r.miles,0,s.miles,0):0,plan:steps(r.plan),done:steps(r.done),planned:!!r.planned,returning:!!r.returning,last:sec(r.last)?r.last:null,force:!!r.force,halt:!!r.halt&&!!s,worn:num(r.worn,0,4,0),
    weather:goodWeather(r.weather),month:Math.round(num(r.month,1,13,1)),camp:!!r.camp,jobs:goodJobs(r.jobs,['guards','hunted','herbs']),dusk:num(r.dusk,-1,1e6,-1),day:num(r.day,-1,1e6,-1)};}
const placeName=()=>{const q=J&&J.sec==null&&placeAt(J.at);return q?q.name:'On the road';};
// the gods of the villages' temples: Sibra's and the lone one by point 29 are Tsa's; the others are OUR READING (Travia, who looks after travellers)
const templeName=()=>J&&(J.at===26||J.at===29)?'Tsa':'Travia';
window.ROA2ROAD={on,placeName,templeName,shown,draw,click,key,leaveTown,from:start,stop,state:()=>J,rose:()=>rose&&rose.ways.map(w=>w.dir),walking:()=>!!walking};
})();
