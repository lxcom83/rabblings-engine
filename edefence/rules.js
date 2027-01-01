/* Theatres of War: Earth Defence, the ruleset (rabblings-ruleset/1). Our own code; the format is ours, laid out
   in docs/RULESET-FORMAT.md. Nothing here belongs to any other game: our own craft, our own UFOs, our own numbers.

     RabEDRules.FORMAT                      'rabblings-ruleset/1'
     RabEDRules.SECTIONS                    the lists a ruleset holds, each a list of entries with an id
     RabEDRules.parse(text, name)           -> the ruleset object (YAML through mod/yaml.js, or JSON)
     RabEDRules.layer(base, over, name)     -> {rules, changes, problems}: over laid on base, as a mod is
                                               (an id already there changes only the fields written, a new id adds an
                                               entry, extends: <id> starts a new entry as a copy of another, delete: true
                                               takes one away; a top-level delete: {section: [ids]} does the same)
     RabEDRules.build(layers)               -> {rules (checked, defaults filled in), changes, problems}: every layer in order,
                                               ours first, each mod after (the last wins)
     RabEDRules.check(rules)                -> {rules, problems}: every entry's numbers read, defaults filled in, and
                                               anything that points at a missing entry named in plain words
     RabEDRules.modelKey(text)              'models/My Ship.glb' -> 'my ship': how a model is named, folder and ending left off
     RabEDRules.planeSpec(craft)            -> the spec flight/plane.js flies by, from a craft's metric figures
     RabEDRules.gunsOf(craft, rules, armour) -> the cannon as flight/fight.js reads guns, each round's damage less the armour
     RabEDRules.afterArmour(damage, armour) -> the damage that gets through (never less than a tenth)
     RabEDRules.loadout(craft, rules)       -> {cannon, missiles: [{weapon, left}]}
   Units: metres, kilograms, km/h for speeds, m/s for a climb, km for ranges on the globe, metres for weapons in the air,
   seconds in the air, hours on the globe, minutes of fuel. */
(function(root){
'use strict';
const FORMAT='rabblings-ruleset/1';
const SECTIONS=['crafts','craftWeapons','ufos','ufoWeapons','radars','bases','regions','missions'];
const NAMES={crafts:'craft',craftWeapons:'craft weapon',ufos:'UFO',ufoWeapons:'UFO weapon',radars:'radar',bases:'base',regions:'region',missions:'mission'};
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v);
/* a mod's own words are never used to look in one of our tables without asking whether the table itself holds them
   ("constructor" and the like are on every object), and never as an id or a setting's name */
const own=(o,k)=>o!=null&&(typeof k==='string'||typeof k==='number')&&Object.prototype.hasOwnProperty.call(o,k);
const builtIn=k=>k==='prototype'||Object.prototype.hasOwnProperty.call(Object.prototype,String(k));
const copy=v=>v==null||typeof v!=='object'?v:JSON.parse(JSON.stringify(v));
function Y(){return root.RabYaml||(typeof require!=='undefined'?require('../mod/yaml.js'):null);}
function parse(text,name){const t=String(text||'').replace(/^\uFEFF/,'');let o;
  try{o=t.trim()[0]==='{'?JSON.parse(t):Y().parse(t);}catch(e){throw new Error((name||'the ruleset')+': '+(e instanceof RangeError?'it is nested too deep to read':e.message));}
  if(!plain(o))throw new Error((name||'the ruleset')+' has nothing in it to read.');
  if(o.format!=null&&String(o.format)!==FORMAT)throw new Error((name||'the ruleset')+' says it is "'+o.format+'", not '+FORMAT+'.');
  return o;}

/* ---------- layering, as OpenXcom's rulesets layer: by id, field by field ---------- */
function mergeEntry(a,b){const out=copy(a);for(const k of Object.keys(b)){if(k==='extends'||k==='delete'||builtIn(k))continue;
    out[k]=plain(out[k])&&plain(b[k])?mergeEntry(out[k],b[k]):copy(b[k]);}return out;}
function layer(base,over,name){const rules=copy(base)||{},changes=[],problems=[],who=name||'the mod';
  if(!plain(over))return {rules,changes,problems:[who+' has nothing in it to read.']};
  for(const k of Object.keys(over)){if(k==='format'||k==='delete'||SECTIONS.includes(k))continue;
    if(k==='id'||k==='name'||k==='about'||k==='author'||k==='version')continue;   /* the mod's own name: not the game's */
    if(builtIn(k)){problems.push(who+': "'+k+'" cannot be used as a setting\'s name; it was left out.');continue;}
    rules[k]=plain(rules[k])&&plain(over[k])?mergeEntry(rules[k],over[k]):copy(over[k]);changes.push({kind:'setting',key:k,text:'Setting '+k+' changed'});}
  const kill=plain(over.delete)?over.delete:{};
  for(const sec of SECTIONS){const list=Array.isArray(rules[sec])?rules[sec]:[];
    /* where each id is in the list, looked up once: a mod of many thousand entries is not searched through for each one.
       An entry taken away leaves GONE in its place until the end, so the others keep their places. */
    const at=new Map();list.forEach((e,i)=>{if(e&&e.id!=null&&!at.has(String(e.id)))at.set(String(e.id),i);});
    const where=id=>at.has(id)?at.get(id):-1,remove=(id,i)=>{changes.push({kind:'removed',section:sec,id,label:list[i].name||id,text:'Removed '+NAMES[sec]+' '+(list[i].name||id)});list[i]=GONE;at.delete(id);};
    const gone=own(kill,sec)?[].concat(kill[sec]||[]).map(String):[];
    for(const id of gone){const i=where(id);if(i<0){problems.push(who+': cannot delete the '+NAMES[sec]+' "'+id+'": there is none.');continue;}remove(id,i);}
    const add=own(over,sec)?over[sec]:null;
    if(add!=null&&!Array.isArray(add))problems.push(who+': '+sec+' should be a list of entries, each starting "- id: ...".');
    else for(const e of add||[]){if(!plain(e)||e.id==null||e.id===''){problems.push(who+': an entry in '+sec+' has no id, so it was left out.');continue;}
      const id=String(e.id),i=where(id);
      if(builtIn(id)){problems.push(who+': "'+id+'" cannot be used as an id, so that '+NAMES[sec]+' was left out.');continue;}
      if(e.delete===true){if(i<0)problems.push(who+': cannot delete the '+NAMES[sec]+' "'+id+'": there is none.');else remove(id,i);continue;}
      if(i>=0){const was=list[i],now=mergeEntry(was,e);now.id=id;list[i]=now;
        const what=Object.keys(e).filter(k=>k!=='id'&&k!=='extends'&&!builtIn(k)&&JSON.stringify(was[k])!==JSON.stringify(now[k]));
        if(e.extends!=null)problems.push(who+': '+NAMES[sec]+' "'+id+'" is already there, so its extends was not used (change it field by field instead).');
        if(what.length)changes.push({kind:'changed',section:sec,id,fields:what,label:now.name||id,detail:what.map(k=>k+' '+short(was[k])+' \u2192 '+short(now[k])).join(', '),text:(now.name||id)+': '+what.map(k=>k+' '+short(was[k])+' \u2192 '+short(now[k])).join(', ')});continue;}
      let start={};if(e.extends!=null){const j=where(String(e.extends)),from=j>=0?list[j]:null;
        if(!from)problems.push(who+': '+NAMES[sec]+' "'+id+'" extends "'+e.extends+'", which is not there; it starts from nothing.');else start=copy(from);}
      const now=mergeEntry(start,e);now.id=id;if(start.id&&!e.name&&start.name)now.name=start.name+' ('+id+')';at.set(id,list.length);list.push(now);
      changes.push({kind:'added',section:sec,id,from:e.extends||null,label:now.name||id,text:'New '+NAMES[sec]+' '+(now.name||id)+(e.extends!=null?' (from '+e.extends+')':'')});}
    rules[sec]=list.filter(e=>e!==GONE);}
  return {rules,changes,problems};}
const GONE={};
const short=v=>v===undefined?'none':typeof v==='object'?JSON.stringify(v).slice(0,40):String(v);

/* ---------- checking: numbers read, defaults filled in ---------- */
const N=(v,d,lo,hi)=>{let x=typeof v==='number'?v:typeof v==='string'&&v.trim()!==''&&isFinite(+v)?+v:d;if(lo!=null&&x<lo)x=lo;if(hi!=null&&x>hi)x=hi;return x;};
const S=(v,d)=>v==null||v===''?d:String(v);
const L=v=>v==null?[]:Array.isArray(v)?v:[v];
const modelKey=t=>t==null?null:String(t).replace(/\\/g,'/').split('/').pop().replace(/\.(glb|gltf)$/i,'').trim().toLowerCase();
const SIZES={small:{radius:6,model:'ufo-mote'},medium:{radius:13,model:'ufo-warden'},large:{radius:30,model:'ufo-harrow'},huge:{radius:62,model:'ufo-bastion'}};
const BEHAVIOURS=['scout','harvester','attack','supply'];
/* the most one mission flies in a month (two a day), and the most UFOs in the sky at once (edefence/sim.js): more than
   that only slows the globe and swells the kept game until it no longer fits in the browser's storage */
const MAX_PER_MONTH=60,MAX_UFOS=120;
const colour=(v,d)=>{const s=S(v,d);return /^#[0-9a-f]{6}$/i.test(s)?s.toLowerCase():d;};
function check(input){const R=copy(input)||{},problems=[],out={format:FORMAT,game:{},id:S(R.id,'rules'),name:S(R.name,'Earth Defence')};
  const g=plain(R.game)?R.game:{};
  out.game={startYear:Math.round(N(g.startYear,1999,1900,3000)),startMonth:Math.round(N(g.startMonth,3,1,12)),startDay:Math.round(N(g.startDay,1,1,28)),
    startHour:N(g.startHour,9,0,23.99),seed:Math.round(N(g.seed,1999)),escapePenalty:N(g.escapePenalty,.5,0,10),lossPenalty:N(g.lossPenalty,1,0,100),
    engageRange:N(g.engageRange,30,5,300),nearBase:N(g.nearBase,.35,0,1),detectEvery:N(g.detectEvery,30,5,240),months:Math.round(N(g.months,12,0,1200)),winAt:N(g.winAt,0),loseAt:N(g.loseAt,-1000),ratings:L(g.ratings).length?L(g.ratings).map(r=>({at:N(r&&r.at,0),name:S(r&&r.name,'?')})):[{at:-1e9,name:'Poor'},{at:0,name:'Fair'},{at:150,name:'Good'},{at:400,name:'Excellent'}]};
  for(const sec of SECTIONS){out[sec]=[];const seen=new Set();for(const e of L(R[sec])){if(!plain(e)||e.id==null){problems.push(sec+': an entry has no id.');continue;}
      const id=String(e.id);if(builtIn(id)){problems.push(sec+': "'+id+'" cannot be used as an id; it was left out.');continue;}
      if(seen.has(id)){problems.push(sec+': "'+id+'" is there twice; the second was left out.');continue;}seen.add(id);out[sec].push(Object.assign({},e,{id,name:S(e.name,id)}));}}
  out.craftWeapons=out.craftWeapons.map(w=>{const kind=w.kind==='missile'||w.kind==='rocket'?w.kind:'cannon',lk=plain(w.look)?w.look:{};
    return {id:w.id,name:w.name,about:S(w.about,''),kind,guided:kind==='missile'?w.guided!==false:w.guided===true,
      rate:N(w.rate,kind==='cannon'?1200:30,1,20000),damage:N(w.damage,kind==='cannon'?3:40,0,100000),speed:N(w.speed,kind==='cannon'?1000:800,50,20000),
      range:N(w.range,kind==='cannon'?1600:6000,50,200000),minRange:N(w.minRange,kind==='cannon'?0:300,0,50000),ammo:Math.round(N(w.ammo,kind==='cannon'?200:1,1,100000)),
      reload:N(w.reload,1,0,1000),lock:N(w.lock,kind==='missile'?2:0,0,60),seeker:N(w.seeker,30,1,180),turn:N(w.turn,kind==='missile'?25:0,0,200),
      guns:L(w.guns).map(x=>N(x,0)).filter(x=>isFinite(x)),spread:N(w.spread,.004,0,.2),
      look:{colour:colour(lk.colour,kind==='cannon'?'#ffe39a':'#ffffff'),smoke:lk.smoke!==false,size:N(lk.size,1,.1,20)}};});
  const cw=new Map(out.craftWeapons.map(w=>[w.id,w]));
  out.ufoWeapons=out.ufoWeapons.map(w=>{const lk=plain(w.look)?w.look:{};return {id:w.id,name:w.name,about:S(w.about,''),damage:N(w.damage,5,0,100000),rate:N(w.rate,40,1,6000),
    range:N(w.range,1500,50,100000),speed:N(w.speed,1200,50,20000),accuracy:N(w.accuracy,.6,0,1),burst:Math.round(N(w.burst,1,1,50)),
    look:{colour:colour(lk.colour,'#7dffd8'),size:N(lk.size,3,.2,50)}};});
  const uw=new Map(out.ufoWeapons.map(w=>[w.id,w]));
  out.crafts=out.crafts.map(c=>{const role=c.role==='transport'?'transport':'interceptor',lo=plain(c.loadout)?c.loadout:{};
    const r={id:c.id,name:c.name,short:S(c.short,c.name),about:S(c.about,''),role,model:modelKey(c.model)||'ed-kestrel',
      span:N(c.span,12,1,500),length:N(c.length,16,1,500),mass:N(c.mass,18000,100,1e7),wingArea:N(c.wingArea,0,0,1e5),
      topSpeed:N(c.topSpeed,role==='transport'?520:1400,80,40000),transitSpeed:N(c.transitSpeed,0,0,100000),climb:N(c.climb,role==='transport'?14:220,1,5000),
      ceiling:N(c.ceiling,role==='transport'?7600:16000,500,100000),stall:N(c.stall,0,0,10000),turn:N(c.turn,1,.3,2),roll:N(c.roll,1,.3,2),yaw:N(c.yaw,1,.3,2.5),gLimit:N(c.gLimit,role==='transport'?3:9,1,40),
      fuel:N(c.fuel,role==='transport'?180:70,1,100000),range:N(c.range,role==='transport'?1800:2600,10,40075),hardpoints:Math.round(N(c.hardpoints,role==='transport'?0:2,0,64)),
      cannon:S(lo.cannon,null),hardpointsLoad:L(lo.hardpoints).map(String),seats:Math.round(N(c.seats,role==='transport'?14:0,0,500)),
      hp:N(c.hp,role==='transport'?50:60,1,1e7),armour:N(c.armour,0,0,10000),radar:N(c.radar,role==='transport'?15:40,0,2000),cost:N(c.cost,40,0,1e9),
      repair:N(c.repair,12,.1,100),eye:L(c.eye).length===3?L(c.eye).map(x=>N(x,0)):[0,1,-4],gear:N(c.gear,1.6,.1,50)};
    if(!r.transitSpeed)r.transitSpeed=Math.round(r.topSpeed*(role==='transport'?1:1.5));
    if(r.cannon&&!cw.has(r.cannon)){problems.push('The craft '+r.name+' carries the cannon "'+r.cannon+'", which is not in craftWeapons; it flies without one.');r.cannon=null;}
    else if(r.cannon&&cw.get(r.cannon).kind!=='cannon'){problems.push('The craft '+r.name+'\'s cannon "'+r.cannon+'" is not a cannon; it flies without one.');r.cannon=null;}
    r.hardpointsLoad=r.hardpointsLoad.filter(id=>{if(!cw.has(id)){problems.push('The craft '+r.name+' carries "'+id+'" on a hardpoint, which is not in craftWeapons; it was left off.');return false;}return true;});
    if(r.hardpointsLoad.length>r.hardpoints){problems.push('The craft '+r.name+' has '+r.hardpoints+' hardpoints but '+r.hardpointsLoad.length+' weapons for them; the last ones were left off.');r.hardpointsLoad.length=r.hardpoints;}
    return r;});
  out.ufos=out.ufos.map(u=>{const size=own(SIZES,u.size)?u.size:'small',b=plain(u.behaviour)?u.behaviour:{kind:u.behaviour};
    const kind=BEHAVIOURS.includes(b.kind)?b.kind:(b.kind!=null&&problems.push('The UFO '+u.name+' has the behaviour "'+b.kind+'", which is none of '+BEHAVIOURS.join(', ')+'; it is a scout.'),'scout');
    const r={id:u.id,name:u.name,about:S(u.about,''),size,model:modelKey(u.model)||SIZES[size].model,wreck:modelKey(u.wreck)||(modelKey(u.model)||SIZES[size].model)+'-wreck',
      radius:N(u.radius,SIZES[size].radius,.5,2000),hp:N(u.hp,60,1,1e7),armour:N(u.armour,0,0,10000),speed:N(u.speed,2000,10,1e6),
      combatSpeed:N(u.combatSpeed,900,20,40000),escapeSpeed:N(u.escapeSpeed,2600,20,1e6),agility:N(u.agility,1,.05,5),
      altitude:L(u.altitude).length===2?L(u.altitude).map(x=>N(x,1000,30,40000)).sort((a,b)=>a-b):[800,3500],
      weapons:L(u.weapons).map(String),behaviour:{kind,fleeAt:N(b.fleeAt,kind==='attack'?.25:kind==='scout'?.7:.5,0,1),aggression:N(b.aggression,kind==='attack'?.8:kind==='scout'?0:.4,0,1),
        evade:N(b.evade,kind==='scout'?.8:.4,0,1),fleeAfter:N(b.fleeAfter,kind==='scout'?60:kind==='attack'?0:120,0,100000)},
      downed:u.downed==='land'?'land':'crash',stealth:N(u.stealth,0,0,1),score:N(u.score,100,0,1e7),crew:Math.round(N(u.crew,0,0,10000))};
    r.weapons=r.weapons.filter(id=>{if(!uw.has(id)){problems.push('The UFO '+r.name+' carries "'+id+'", which is not in ufoWeapons; it was left off.');return false;}return true;});
    return r;});
  out.radars=out.radars.map(r=>({id:r.id,name:r.name,about:S(r.about,''),range:N(r.range,1500,1,20000),detect:N(r.detect,.5,0,1)}));
  const rd=new Map(out.radars.map(r=>[r.id,r])),cr=new Map(out.crafts.map(c=>[c.id,c]));
  out.bases=out.bases.map(b=>{const r={id:b.id,name:b.name,about:S(b.about,''),lat:N(b.lat,0,-90,90),lon:N(b.lon,0,-180,180),start:b.start===true,radars:L(b.radars).map(String),crafts:L(b.crafts).map(String)};
    r.radars=r.radars.filter(id=>{if(!rd.has(id)){problems.push('The base '+r.name+' has the radar "'+id+'", which is not in radars; it was left out.');return false;}return true;});
    r.crafts=r.crafts.filter(id=>{if(!cr.has(id)){problems.push('The base '+r.name+' has the craft "'+id+'", which is not in crafts; it was left out.');return false;}return true;});
    return r;});
  if(out.bases.length&&!out.bases.some(b=>b.start))out.bases[0].start=true;
  out.regions=out.regions.map(r=>{const bx=L(r.box).map(x=>N(x,0));if(bx.length!==4)problems.push('The region '+r.name+' needs a box: [south, north, west, east] in degrees.');
    return {id:r.id,name:r.name,box:bx.length===4?[Math.min(bx[0],bx[1]),Math.max(bx[0],bx[1]),bx[2],bx[3]]:[-60,70,-180,180],land:r.land!==false};});
  const rg=new Map(out.regions.map(r=>[r.id,r])),uf=new Map(out.ufos.map(u=>[u.id,u]));
  out.missions=out.missions.map(m=>{const r={id:m.id,name:m.name,about:S(m.about,''),ufo:S(m.ufo,null),behaviour:BEHAVIOURS.includes(m.behaviour)?m.behaviour:null,
      perMonth:N(m.perMonth,2,0,MAX_PER_MONTH),months:L(m.months).map(x=>Math.round(N(x,0))).filter(x=>x>=1&&x<=12),regions:L(m.regions).map(String),
      duration:N(m.duration,8,.1,10000),waypoints:Math.round(N(m.waypoints,4,1,50)),from:Math.round(N(m.from,0,0,1e6))};
    if(N(m.perMonth,0)>MAX_PER_MONTH)problems.push('The mission '+r.name+' asks for '+short(m.perMonth)+' flights a month; the most is '+MAX_PER_MONTH+', so it flies '+MAX_PER_MONTH+'.');
    if(!r.months.length)r.months=[1,2,3,4,5,6,7,8,9,10,11,12];
    r.regions=r.regions.filter(id=>{if(id==='all')return true;if(!rg.has(id)){problems.push('The mission '+r.name+' names the region "'+id+'", which is not in regions; it was left out.');return false;}return true;});
    if(!r.regions.length)r.regions=['all'];
    if(!uf.has(r.ufo)){problems.push('The mission '+r.name+' sends the UFO "'+r.ufo+'", which is not in ufos; the mission was left out.');return null;}
    return r;}).filter(Boolean);
  return {rules:out,problems};}
function build(layers){let rules={},changes=[],problems=[];
  (layers||[]).forEach((l,i)=>{if(i===0){rules=copy(l.rules)||{};return;}const r=layer(rules,l.rules,l.name);rules=r.rules;
    for(const c of r.changes)changes.push(Object.assign({mod:l.name},c));for(const x of r.problems)problems.push(x);});
  const c=check(rules);return {rules:c.rules,changes,problems:problems.concat(c.problems)};}

/* ---------- what the flight engine is given ---------- */
const KMH_MPH=1/1.609344,MS_FPM=196.85,KG_LB=2.20462,M_FT=3.28084;
function planeSpec(c){const top=c.topSpeed*KMH_MPH,stall=c.stall>0?c.stall*KMH_MPH:Math.max(95,top*(c.role==='transport'?.2:.16));
  const s={top:Math.round(top),cruise:Math.round(top*.8),climb:Math.round(c.climb*MS_FPM),weight:Math.round(c.mass*KG_LB),span:+(c.span*M_FT).toFixed(1),
    ceiling:Math.round(c.ceiling*M_FT),stall:Math.round(stall),roll:c.roll,pitch:c.turn,yaw:c.yaw,gLimit:c.gLimit,gear:c.gear,groundAngle:2,dihedral:c.role==='transport'?3:0};
  if(c.wingArea>0)s.wingArea=+(c.wingArea*M_FT*M_FT).toFixed(1);return s;}
const afterArmour=(d,a)=>Math.max(d*.1,d-(a||0));
function gunsOf(c,rules,armour){const w=c.cannon&&rules.craftWeapons.find(x=>x.id===c.cannon);if(!w)return [];
  return [{n:Math.max(1,w.guns.length||1),rpm:w.rate/Math.max(1,w.guns.length||1),speed:w.speed,damage:afterArmour(w.damage,armour),x:w.guns.length?w.guns:[0],name:w.name}];}
function loadout(c,rules){const W=id=>rules.craftWeapons.find(x=>x.id===id);const cannon=c.cannon?W(c.cannon):null,missiles=[];
  for(const id of c.hardpointsLoad){const w=W(id);if(!w)continue;const m=missiles.find(x=>x.weapon.id===id);if(m)m.left+=w.ammo;else missiles.push({weapon:w,left:w.ammo});}
  return {cannon,cannonLeft:cannon?cannon.ammo:0,missiles};}

const api={FORMAT,SECTIONS,SIZES,BEHAVIOURS,MAX_PER_MONTH,MAX_UFOS,own,parse,layer,build,check,modelKey,planeSpec,gunsOf,afterArmour,loadout,copy};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabEDRules=api;
})(typeof window!=='undefined'?window:globalThis);
