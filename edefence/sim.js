/* Rabblings Theatres of War: Earth Defence, the world on the globe: the clock, the UFOs' missions, radar, our craft
   flying out and home, crash sites and the month's score. Our own code. No drawing here: it runs the same in node.

     RabEDSim.create(rules, {base, seed}) -> state (plain data, kept as a save)
     RabEDSim.step(state, rules, minutes) -> events [{kind, ...}]   kinds: spawn, detected, lost, left, contact, bingo,
                                             home, ready, month, waiting
     RabEDSim.launch(state, rules, craftUid, ufoUid) -> {ok, why}
     RabEDSim.recall(state, craftUid)
     RabEDSim.resolve(state, rules, craftUid, result) -> events   the end of an interception flown in the air:
        result {outcome: 'down' | 'escaped' | 'lost' | 'broke', hp (the craft's left), cannonLeft, missiles: {id: left},
                at: {lat, lon} (where the UFO came down), sea (it came down in the water)}
     RabEDSim.date(state) -> Date (UTC);  RabEDSim.rating(rules, score)
     RabEDSim.detect(state, rules, ufo, roll) -> bool   one radar sweep over one UFO (roll 0..1, or our own random)
     RabEDSim.rng(state) -> 0..1, our own random numbers, kept in the state so a save goes on the same way */
(function(root){
'use strict';
const E=root.RabEarth||(typeof require!=='undefined'?require('./earth.js'):null);
const RL=root.RabEDRules||(typeof require!=='undefined'?require('./rules.js'):null);
function rng(S){let a=S.rnd>>>0||1;a=(a+0x6D2B79F5)>>>0;S.rnd=a;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;}
const byId=(list,id)=>list.find(x=>x.id===id);
function date(S){return new Date(S.start+S.t*60000);}
function rating(rules,score){let r=rules.game.ratings[0]?rules.game.ratings[0].name:'';for(const x of rules.game.ratings)if(score>=x.at)r=x.name;return r;}
function create(rules,o){o=o||{};const g=rules.game,base=byId(rules.bases,o.base)||rules.bases.find(b=>b.start)||rules.bases[0];
  if(!base)throw new Error('The ruleset has no bases.');
  /* the start: the ruleset's hour in UTC, or (localHour) that hour of the sun's day at the base */
  const h=o.localHour!=null?((o.localHour-base.lon/15)%24+24)%24:g.startHour;
  const S={v:1,start:Date.UTC(g.startYear,g.startMonth-1,g.startDay,0,0)+Math.round(h*60)*60000,t:0,rnd:(o.seed!=null?o.seed:g.seed)>>>0||1,next:1,
    base:{id:base.id,name:base.name,lat:base.lat,lon:base.lon,radars:base.radars.slice()},crafts:[],ufos:[],sites:[],
    month:{n:0,score:0,kills:0,losses:0,escaped:0,lines:[]},history:[],total:0,sweep:0};
  const count={};for(const id of base.crafts){const c=byId(rules.crafts,id);if(!c)continue;count[id]=(count[id]||0)+1;
    S.crafts.push({uid:S.next++,type:id,name:c.short+(base.crafts.filter(x=>x===id).length>1?' '+count[id]:''),status:'ready',lat:base.lat,lon:base.lon,hp:c.hp,fuel:c.fuel,
      cannonLeft:null,missiles:null,target:null,busy:0,trail:[]});}
  return S;}
const monthOf=S=>date(S).getUTCMonth()+1;
const monthsIn=S=>{const a=new Date(S.start),b=date(S);return (b.getUTCFullYear()-a.getUTCFullYear())*12+b.getUTCMonth()-a.getUTCMonth();};
function radarsOf(S,rules){return S.base.radars.map(id=>byId(rules.radars,id)).filter(Boolean);}
/* one sweep over one UFO: the best radar that reaches it has its chance, less the UFO's stealth */
function detect(S,rules,u,roll){const ty=byId(rules.ufos,u.type);if(!ty)return false;const d=E.distance(S.base,u);let best=0;
  for(const r of radarsOf(S,rules))if(d<=r.range)best=Math.max(best,r.detect);
  for(const c of S.crafts){if(c.status!=='out'&&c.status!=='returning'&&c.status!=='waiting')continue;const ct=byId(rules.crafts,c.type);if(ct&&E.distance(c,u)<=ct.radar)return true;}
  if(!best)return false;return (roll==null?rng(S):roll)<best*(1-ty.stealth);}
function inRange(S,rules,u){const d=E.distance(S.base,u);if(radarsOf(S,rules).some(r=>d<=r.range))return true;
  return S.crafts.some(c=>(c.status==='out'||c.status==='waiting')&&c.target===u.uid&&E.distance(c,u)<=Math.max(byId(rules.crafts,c.type).radar,rules.game.engageRange*3));}
function pointIn(S,rules,reg){const box=reg?reg.box:null;for(let k=0;k<30;k++){let lat,lon;
    if(box){lat=box[0]+(box[1]-box[0])*rng(S);const w=((box[3]-box[2])%360+360)%360||360;lon=E.wrap(box[2]+w*rng(S));}
    else{lat=Math.asin(rng(S)*1.7-.85)*180/Math.PI;lon=rng(S)*360-180;}
    if(!reg||!reg.land||E.landAt(lat,lon)||k===29)return {lat,lon};}
  return {lat:0,lon:0};}
const boxDist=(b,p)=>E.distance({lat:Math.max(b[0],Math.min(b[1],p.lat)),lon:p.lon>=b[2]&&p.lon<=b[3]?p.lon:(b[2]+b[3])/2},p);
function spawn(S,rules,m){const ty=byId(rules.ufos,m.ufo);if(!ty)return null;
  const regs=m.regions.includes('all')?rules.regions:m.regions.map(id=>byId(rules.regions,id)).filter(Boolean);
  /* now and then the mission is sent where the player's base can see it (game.nearBase of the time) */
  const near=regs.length?regs.slice().sort((a,b)=>boxDist(a.box,S.base)-boxDist(b.box,S.base))[0]:null;
  const reg=regs.length?(rng(S)<rules.game.nearBase?near:regs[Math.floor(rng(S)*regs.length)]):null,beh=m.behaviour||ty.behaviour.kind,path=[];
  for(let i=0;i<m.waypoints;i++){const p=pointIn(S,rules,reg);const stay=beh==='scout'?10+rng(S)*30:beh==='harvester'?30+rng(S)*60:beh==='supply'?40+rng(S)*80:5;
    path.push({lat:p.lat,lon:p.lon,stay,land:(beh==='harvester'||beh==='supply')&&i>0&&rng(S)<.5&&E.landAt(p.lat,p.lon)});}
  const u={uid:S.next++,type:ty.id,mission:m.id,behaviour:beh,lat:path[0].lat,lon:path[0].lon,path,wp:0,wait:0,state:'flying',detected:false,
    born:S.t,ends:S.t+m.duration*60,hp:ty.hp,hits:0,region:reg?reg.id:null,trail:[]};
  S.ufos.push(u);return u;}
/* a UFO that goes about its business unseen costs nothing: the score counts what radar saw and let go */
function leave(S,rules,u,why,events){const ty=byId(rules.ufos,u.type),cost=u.seen?Math.round((ty?ty.score:0)*rules.game.escapePenalty):0;
  S.ufos.splice(S.ufos.indexOf(u),1);S.month.score-=cost;S.total-=cost;S.month.escaped++;
  if(u.seen)S.month.lines.push((ty?ty.name:u.type)+' '+(why==='escaped'?'escaped':'finished its mission')+': -'+cost);
  for(const c of S.crafts)if(c.target===u.uid&&(c.status==='out'||c.status==='waiting')){c.status='returning';c.target=null;events.push({kind:'home',craft:c.uid,why:'target gone'});}
  events.push({kind:'left',ufo:u.uid,type:u.type,detected:u.detected,why,cost});}
function stepUfo(S,rules,u,dt,events){const ty=byId(rules.ufos,u.type);if(S.t>=u.ends){leave(S,rules,u,'done',events);return;}
  if(u.wait>0){u.wait-=dt;if(u.wait<=0){u.state='flying';u.wp++;if(u.wp>=u.path.length){leave(S,rules,u,'done',events);}}return;}
  const w=u.path[Math.min(u.wp+1,u.path.length-1)];if(u.wp+1>=u.path.length){leave(S,rules,u,'done',events);return;}
  const km=ty.speed*dt/60,d=E.distance(u,w);
  if(km>=d){u.lat=w.lat;u.lon=w.lon;u.wait=w.stay;u.state=w.land?'landed':'hovering';}else{const p=E.toward(u,w,km);u.lat=p.lat;u.lon=p.lon;}}
function stepCraft(S,rules,c,dt,events){const ty=byId(rules.crafts,c.type);if(!ty)return;const home=S.base;
  if(c.status==='out'||c.status==='waiting'){const u=S.ufos.find(x=>x.uid===c.target);
    if(!u||!u.detected){c.status='returning';c.target=null;events.push({kind:'home',craft:c.uid,why:'contact lost'});return;}
    const back=E.distance(c,home)/ty.transitSpeed*60;c.fuel-=dt;
    if(c.fuel<=back+5){c.status='returning';c.target=null;events.push({kind:'bingo',craft:c.uid});return;}
    const d=E.distance(c,u);if(d<=rules.game.engageRange){if(u.state==='landed'){if(c.status!=='waiting'){c.status='waiting';events.push({kind:'waiting',craft:c.uid,ufo:u.uid});}return;}
      c.status='engaged';events.push({kind:'contact',craft:c.uid,ufo:u.uid});return;}
    c.status='out';const p=E.toward(c,u,ty.transitSpeed*dt/60);c.lat=p.lat;c.lon=p.lon;return;}
  if(c.status==='returning'){c.fuel-=dt;const p=E.toward(c,home,ty.transitSpeed*dt/60);c.lat=p.lat;c.lon=p.lon;
    if(E.distance(c,home)<1){c.lat=home.lat;c.lon=home.lon;const harm=1-c.hp/ty.hp;c.busy=Math.max(60,harm>0?harm*100/ty.repair*60:0,rearmTime(rules,c,ty));c.status=harm>0?'repair':'rearm';events.push({kind:'landed',craft:c.uid});}
    return;}
  if(c.status==='repair'||c.status==='rearm'){c.busy-=dt;c.hp=Math.min(ty.hp,c.hp+ty.hp*ty.repair/100*dt/60);
    if(c.busy<=0){c.status='ready';c.hp=ty.hp;c.fuel=ty.fuel;c.cannonLeft=null;c.missiles=null;events.push({kind:'ready',craft:c.uid});}}}
function rearmTime(rules,c,ty){const L=RL.loadout(ty,rules);let h=0;if(c.cannonLeft!=null&&L.cannon&&c.cannonLeft<L.cannon.ammo)h=Math.max(h,L.cannon.reload);
  if(c.missiles)for(const m of L.missiles)if((c.missiles[m.weapon.id]??m.left)<m.left)h=Math.max(h,m.weapon.reload);return h*60;}
function monthEnd(S,rules,events){const m=S.month,r={n:m.n,score:m.score,kills:m.kills,losses:m.losses,escaped:m.escaped,rating:rating(rules,m.score),lines:m.lines.slice(),
    label:new Date(S.start+(S.t-1)*60000).toLocaleString('en-GB',{month:'long',year:'numeric',timeZone:'UTC'})};
  S.history.push(r);S.month={n:m.n+1,score:0,kills:0,losses:0,escaped:0,lines:[]};events.push({kind:'month',report:r});}
function step(S,rules,minutes){const events=[];let left=minutes;
  while(left>1e-9){const dt=Math.min(left,5),was=monthOf(S);left-=dt;S.t+=dt;
    if(monthOf(S)!==was)monthEnd(S,rules,events);
    const mi=monthsIn(S),mo=monthOf(S);
    for(const m of rules.missions){if(!m.months.includes(mo)||mi<m.from)continue;if(rng(S)<m.perMonth*dt/(30*24*60)){const u=spawn(S,rules,m);if(u)events.push({kind:'spawn',ufo:u.uid,type:u.type});}}
    for(const u of S.ufos.slice())stepUfo(S,rules,u,dt,events);
    S.sweep+=dt;if(S.sweep>=rules.game.detectEvery){S.sweep=0;
      for(const u of S.ufos){if(u.detected){if(!inRange(S,rules,u)){u.detected=false;events.push({kind:'lost',ufo:u.uid});}}
        else if(detect(S,rules,u)){u.detected=true;u.seen=true;events.push({kind:'detected',ufo:u.uid,type:u.type});}}}
    for(const c of S.crafts)if(c.status!=='ready'&&c.status!=='engaged'&&c.status!=='lost')stepCraft(S,rules,c,dt,events);
    for(const x of [...S.ufos,...S.crafts.filter(c=>c.status!=='ready'&&c.status!=='lost')]){x.trail=x.trail||[];const l=x.trail[x.trail.length-1];if(!l||E.distance(l,x)>60){x.trail.push({lat:x.lat,lon:x.lon});if(x.trail.length>40)x.trail.shift();}}
    if(events.some(e=>e.kind==='contact'||e.kind==='detected'||e.kind==='month'))break;}   /* the page stops the clock on these */
  return events;}
function launch(S,rules,cu,uu){const c=S.crafts.find(x=>x.uid===cu),u=S.ufos.find(x=>x.uid===uu);if(!c||!u)return {ok:false,why:'Nothing to launch at.'};
  const ty=byId(rules.crafts,c.type);if(c.status!=='ready')return {ok:false,why:c.name+' is not ready ('+c.status+').'};
  if(ty.role!=='interceptor')return {ok:false,why:c.name+' is a transport: it carries no weapons.'};
  if(!u.detected)return {ok:false,why:'That UFO is not on radar.'};const d=E.distance(S.base,u);
  if(d>ty.range)return {ok:false,why:'Out of range: '+Math.round(d)+' km, '+c.name+' reaches '+ty.range+' km.'};
  const L=RL.loadout(ty,rules);if(c.cannonLeft==null)c.cannonLeft=L.cannonLeft;if(!c.missiles){c.missiles={};for(const m of L.missiles)c.missiles[m.weapon.id]=m.left;}
  c.status='out';c.target=u.uid;c.trail=[{lat:c.lat,lon:c.lon}];return {ok:true};}
function recall(S,cu){const c=S.crafts.find(x=>x.uid===cu);if(c&&(c.status==='out'||c.status==='waiting'||c.status==='engaged')){c.status='returning';c.target=null;}}
function resolve(S,rules,cu,r){const events=[],c=S.crafts.find(x=>x.uid===cu);if(!c)return events;const u=S.ufos.find(x=>x.uid===c.target),ty=byId(rules.crafts,c.type),ut=u?byId(rules.ufos,u.type):null;
  if(r.cannonLeft!=null)c.cannonLeft=r.cannonLeft;if(r.missiles)c.missiles=Object.assign({},c.missiles,r.missiles);if(r.hp!=null)c.hp=Math.max(0,Math.min(ty.hp,r.hp));
  if(r.outcome==='lost'){c.status='lost';c.target=null;const cost=Math.round(ty.cost*rules.game.lossPenalty);S.month.score-=cost;S.total-=cost;S.month.losses++;
    S.month.lines.push(c.name+' lost: -'+cost);events.push({kind:'craftLost',craft:c.uid,cost});}
  else{c.status='returning';c.target=null;}
  if(!u)return events;
  if(r.outcome==='down'||r.outcome==='landed'){const at=r.at||{lat:u.lat,lon:u.lon},sea=r.sea!=null?!!r.sea:!E.landAt(at.lat,at.lon);
    const site={uid:S.next++,kind:sea?'sunk':ut.downed==='land'||r.outcome==='landed'?'landed':'crash',ufo:u.type,lat:at.lat,lon:at.lon,t:S.t,
      status:sea?'lost at sea':'recovery pending',crew:ut.crew};
    S.sites.push(site);S.ufos.splice(S.ufos.indexOf(u),1);S.month.score+=ut.score;S.total+=ut.score;S.month.kills++;
    S.month.lines.push(ut.name+' brought down'+(sea?' at sea':'')+': +'+ut.score);events.push({kind:'down',ufo:u.uid,site:site.uid,score:ut.score});
    for(const o of S.crafts)if(o!==c&&o.target===u.uid){o.status='returning';o.target=null;}}
  else if(r.outcome==='escaped'){u.hp=r.ufoHp!=null?r.ufoHp:u.hp;leave(S,rules,u,'escaped',events);}
  else if(r.ufoHp!=null)u.hp=r.ufoHp;
  return events;}
const api={create,step,launch,recall,resolve,date,rating,detect,rng,spawn,monthsIn};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabEDSim=api;
})(typeof window!=='undefined'?window:globalThis);
