/* Rabblings Engine: the Rabblings mission format (rabblings-mission/1), read, checked, placed on its level and judged.
   Our own code, no game's. The layout and the reasons for it are in docs/MISSION-FORMAT.md.
   Nothing here flies: it says where each unit starts, where it goes and what it is told to do, and whether the mission is
   won or lost from the facts a game gives it. A flight game (flight/sortie.js), and later a game of walkers or of boats,
   does the rest in its own way.

     RabMission.parse(text) / read(object) / stringify(mission)
     RabMission.validate(mission, level?)   -> [] or problems in plain words; with the level, every place named is looked for
     RabMission.resolve(mission, level)     -> {units: [{...unit, at: {x, y, h, heading, onGround, speed}, route: [{x, y, h}]}],
                                                player, sides, hour, weather}: every place named turned into metres
     RabMission.place(level, spec, o)       -> {x, y, h, heading, onGround}: one start or waypoint, from its spec (below)
     RabMission.judge(mission, facts, prev) -> {state: {objective id: 'done' | 'failed' | ''}, won, lost, why}
       facts: {time (seconds), dead(id) -> how many of that unit are down, count(id) -> how many it had,
               near(id, {x, y, r}) -> any of it within r, landed(id, place) -> on the ground there and slowed,
               share(place) -> how much of the ground targets there are destroyed (0..1),
               sideDown(side) -> [down, of], level (for reach), custom(objective) -> 'done' | 'failed' | '' for a kind of a game's own}
       prev: the state from the last time, so what was done stays done
     RabMission.hourOf(time)                '10:30' or 10.5 -> 10.5
   A place spec (a start or a waypoint): {at: an id in the level (a place, point or area), x, y (metres, or offsets from at),
     alt (above the ground or the water), height (above sea level), depth (below the water's top), heading (degrees from north,
     clockwise), runway (which of a place's runways: on it, at its start, facing along it), air (true: in the air), speed} */
(function(root){
'use strict';
const FORMAT='rabblings-mission/1';
const LV=()=>root.RabLevel||(typeof require!=='undefined'?require('./level.js'):null);
const WEATHER=['clear','overcast','evening'];   /* flight/art.js SKIES; a game may know more */
function hourOf(t){if(typeof t==='number')return t;const m=/^(\d{1,2}):(\d{2})$/.exec(String(t||''));return m?+m[1]+(+m[2])/60:12;}
function read(o){if(!o||typeof o!=='object')throw new Error('A mission is an object.');const M=JSON.parse(JSON.stringify(o));
  for(const k of ['sides','units','objectives','lose'])if(!Array.isArray(M[k]))M[k]=M[k]?[].concat(M[k]):[];
  if(!Array.isArray(M.brief))M.brief=M.brief?[String(M.brief)]:[];
  if(!M.debrief||typeof M.debrief!=='object')M.debrief={};for(const k of ['won','lost','ended'])if(M.debrief[k]&&!Array.isArray(M.debrief[k]))M.debrief[k]=[String(M.debrief[k])];
  if(!M.player)M.player=(M.units.find(u=>u.player)||{}).id||null;
  M.weather=M.weather||'clear';M.time=M.time==null?'12:00':M.time;
  for(const u of M.units){u.count=u.count>0?u.count|0:1;if(!Array.isArray(u.orders))u.orders=u.orders?[].concat(u.orders):[];if(u.route&&!Array.isArray(u.route))u.route=[u.route];}
  return M;}
function parse(text){const t=String(text).trim();if(t[0]==='{')return read(JSON.parse(t));const Y=root.RabYaml||(typeof require!=='undefined'?(()=>{try{return require('../mod/yaml.js');}catch(e){return null;}})():null);
  if(!Y||!Y.parseYaml)throw new Error('This mission is not JSON, and the YAML reader (mod/yaml.js) is not loaded.');return read(Y.parseYaml(text));}
const stringify=(M,o)=>JSON.stringify(M,null,(o&&o.space)==null?1:o.space)+'\n';

/* ---------- checking ---------- */
function validate(M,L){const bad=[],say=(w,m)=>bad.push(w+': '+m),ids=new Set();
  if(!M||typeof M!=='object')return ['mission: not an object'];
  if(M.format!==FORMAT)say('format','should be "'+FORMAT+'"');
  if(!M.id)say('id','a mission needs an id');if(!M.level||typeof M.level!=='string')say('level','should name the level file the mission is flown on');
  const sides=new Set((M.sides||[]).map(s=>s.id));if(!sides.size)say('sides','a mission needs at least one side');
  (M.units||[]).forEach((u,i)=>{const w='units['+i+']'+(u.id?' ('+u.id+')':'');if(!u.id)say(w,'needs an id');else if(ids.has(u.id))say(w,'the id is used twice');ids.add(u.id);
    if(!sides.has(u.side))say(w,'its side "'+u.side+'" is not one of the sides');if(!u.kind)say(w,'needs a kind (plane, ship, walker, ...)');if(!u.start)say(w,'needs a start');
    if(u.skill!=null&&!(u.skill>=0&&u.skill<=1))say(w,'skill runs from 0 to 1');if(u.bombs!=null&&!(u.bombs>=0&&u.bombs%1===0))say(w,'bombs is how many: a whole number');
    if(L)for(const p of [u.start].concat(u.route||[]))if(p&&p.at&&!LV().find(L,p.at))say(w,'"'+p.at+'" is not in the level');});
  if(!M.player)say('player','name the unit the player flies or drives');else if(!ids.has(M.player))say('player','"'+M.player+'" is not one of the units');
  const oids=new Set();(M.objectives||[]).forEach((o,i)=>{const w='objectives['+i+']'+(o.id?' ('+o.id+')':'');if(!o.id)say(w,'needs an id');oids.add(o.id);if(!o.kind)say(w,'needs a kind');
    for(const u of [].concat(o.units||[]))if(!ids.has(u))say(w,'the unit "'+u+'" is not in the mission');
    for(const k of ['place','point'])if(o[k]&&L&&!LV().find(L,o[k]))say(w,'"'+o[k]+'" is not in the level');});
  for(const id of [].concat(M.win||[]))if(!oids.has(id))say('win','"'+id+'" is not one of the objectives');
  if(M.weather&&typeof M.weather!=='string')say('weather','should be a word: '+WEATHER.join(', '));
  if(M.era!=null&&typeof M.era!=='string')say('era','should be a word for the years the mission is flown in, such as "ww1" or "ww2"');
  (M.units||[]).forEach((u,i)=>{if(u.type!=null&&typeof u.type!=='string'&&(typeof u.type!=='object'||Array.isArray(u.type)||!Object.values(u.type).every(t=>typeof t==='string')))say('units['+i+']'+(u.id?' ('+u.id+')':''),'its type should be a name, or a table of names by era ({"ww1": ..., "ww2": ...})');});
  if(M.damage!=null&&M.damage!=='fresh'&&M.damage!=='carry')say('damage','should be "fresh" (the level as made) or "carry" (what earlier flights knocked down stays down)');
  if(M.foo!=null&&!['never','rare','often','always'].includes(M.foo))say('foo','should be "never", "rare" (the default), "often" or "always": how likely foo fighters are in a WW2 sortie');
  return bad;}

/* ---------- places from the level ---------- */
function place(L,s,o){o=o||{};const lv=LV();s=s||{};let x=+s.x||0,y=+s.y||0,heading=s.heading,ref=s.at?lv.find(L,s.at):null,onGround=false;
  if(s.at&&!ref)throw new Error('"'+s.at+'" is not in the level');
  if(ref){if(ref.runways&&ref.runways.length&&(s.runway!=null||!s.air)){/* on a runway: its start, facing along it, a little in from its end */
      const r=ref.runways[s.runway|0],a=r.heading*Math.PI/180,back=r.length/2-(s.air?0:60);x=r.x-Math.sin(a)*back+x;y=r.y-Math.cos(a)*back+y;if(heading==null)heading=r.heading;onGround=!s.air;}
    else{x+=ref.x;y+=ref.y;}}
  const ground=L&&L.land?lv.heightAt(L,x,y):0,wl=L&&L.land?L.land.water:0;
  let h;if(s.height!=null)h=+s.height;else if(s.depth!=null)h=wl-s.depth;else if(s.alt!=null)h=Math.max(ground,wl)+(+s.alt);else h=onGround?ground:Math.max(ground,wl)+(o.alt==null?0:o.alt);
  return {x,y,h,heading:heading==null?(o.heading||0):+heading,onGround,speed:s.speed};}
function resolve(M,L){const units=M.units.map(u=>{const at=place(L,u.start,{alt:u.kind==='plane'?1000:0});
    const route=(u.route||[]).map(p=>place(L,p,{alt:at.onGround?600:at.h-Math.max(LV().heightAt(L,at.x,at.y),L&&L.land?L.land.water:0)}));
    return Object.assign({},u,{at,route});});
  return {units,player:M.player,sides:M.sides,hour:hourOf(M.time),weather:M.weather};}

/* ---------- judging ---------- */
const all=(o,M)=>o.units?[].concat(o.units):o.side?M.units.filter(u=>u.side===o.side).map(u=>u.id):[];
function judge(M,F,prev){const state={},by=new Map(M.objectives.map(o=>[o.id,o]));let why='';
  const one=o=>{if(state[o.id]!==undefined)return state[o.id];state[o.id]='';
    if(prev&&prev[o.id]&&o.kind!=='defend')return state[o.id]=prev[o.id];   /* once done (or failed), it stays so: a place flown over is not undone by flying on */   /* (a loop of afters is left undone) */
    if(o.after&&[].concat(o.after).some(a=>by.has(a)&&one(by.get(a))!=='done'))return state[o.id]=o.kind==='defend'&&lostAny(o)?'failed':'';
    let s='';const who=o.unit||M.player;
    switch(o.kind){
      case 'destroy':{const us=all(o,M);let d=0,n=0;for(const u of us){d+=F.dead(u)||0;n+=F.count(u)||0;}const need=o.count||n;s=n&&d>=need?'done':'';break;}
      case 'defend':s=lostAny(o)||(o.place&&F.share&&!o.units&&F.share(o.place)>=(o.share==null?.5:o.share))?'failed':'';break;   /* units kept alive, or a place kept from harm */
      case 'reach':{const p=o.point||o.place?LV().find(F.level||{},o.point||o.place):null,at=p?{x:p.x,y:p.y,r:o.r||p.r||1500}:{x:o.x,y:o.y,r:o.r||1500};s=F.near&&F.near(who,at)?'done':'';break;}
      case 'land':s=F.landed&&F.landed(who,o.place)?'done':'';break;
      case 'survive':s=F.time>=(o.seconds||0)?'done':'';break;
      case 'destroy-ground':s=F.share&&F.share(o.place)>=(o.share==null?.5:o.share)?'done':'';break;
      default:s=F.custom?F.custom(o)||'':'';}
    return state[o.id]=s;};
  const lostAny=o=>all(o,M).some(u=>(F.dead(u)||0)>=Math.max(1,o.count||F.count(u)||1));
  for(const o of M.objectives)one(o);
  const win=M.win?[].concat(M.win):M.objectives.filter(o=>!o.optional&&o.kind!=='defend').map(o=>o.id);
  /* a defend objective is kept while the others are won; it is won with them, unless it has failed */
  let won=win.length>0&&win.every(id=>state[id]==='done')&&M.objectives.filter(o=>o.kind==='defend'&&!o.optional).every(o=>state[o.id]!=='failed');
  let lost=false;const L=M.lose.length?M.lose:[{kind:'lost',unit:M.player}];
  for(const c of L){let hit=false;if(c.kind==='lost'){const u=c.unit||M.player;hit=(F.dead(u)||0)>=Math.max(1,c.count||F.count(u)||1);}
    else if(c.kind==='failed')hit=state[c.objective]==='failed';else if(c.kind==='time')hit=F.time>=c.seconds;else if(F.custom)hit=F.custom(c)==='done';
    if(hit){lost=true;why=c.text||c.kind;break;}}
  if(!lost)for(const o of M.objectives)if(o.kind==='defend'&&!o.optional&&state[o.id]==='failed'){lost=true;why=o.text||'defend';}
  if(lost)won=false;return {state,won,lost,why};}

const api={FORMAT,WEATHER,parse,read,stringify,validate,place,resolve,judge,hourOf};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabMission=api;
})(typeof window!=='undefined'?window:globalThis);
