/* Theatres of War: Earth Defence, the world on the globe: the clock, the UFOs' missions, radar, our craft
   flying out and home, crash sites and the month's score. Our own code. No drawing here: it runs the same in node.

     RabEDSim.create(rules, {base, seed}) -> state (plain data, kept as a save)
     RabEDSim.step(state, rules, minutes) -> events [{kind, ...}]   kinds: spawn, detected, lost, left, contact, bingo,
                                             home, ready, month, waiting
     RabEDSim.launch(state, rules, craftUid, ufoUid) -> {ok, why}
     RabEDSim.recall(state, craftUid)
     RabEDSim.settle(state) -> how many   no fight is being flown now: every craft left 'engaged' goes back to following
                                             its UFO, or heads home if the UFO is gone (step does the same as it starts)
     RabEDSim.fit(state, rules) -> {ok, why, ufos, crafts, text}   a kept game made ready to carry on under these rules:
                                             UFOs and craft whose type the rules lack are taken out (text says so in a
                                             short line, '' when nothing was), craft left in a fight are settled; ok false
                                             (and why) when the kept game cannot be read at all
     RabEDSim.resolve(state, rules, craftUid, result) -> events   the end of an interception flown in the air:
        result {outcome: 'down' | 'escaped' | 'lost' | 'broke', hp (the craft's left), cannonLeft, missiles: {id: left},
                at: {lat, lon} (where the UFO came down), sea (it came down in the water)}
     RabEDSim.date(state) -> Date (UTC);  RabEDSim.rating(rules, score)
     RabEDSim.detect(state, rules, ufo, roll) -> bool   one radar sweep over one UFO (roll 0..1, or our own random)
     RabEDSim.rng(state) -> 0..1, our own random numbers, kept in the state so a save goes on the same way
     RabEDSim.over(state, rules) -> null, or {won, why}: the campaign's end (state.over, kept). It is lost when every
        interceptor is gone or a month ends with the whole score under game.loseAt; after game.months months it ends, won
        when the whole score reaches game.winAt (months 0: it never ends by the calendar). A campaign 'event' says so,
        and step does nothing more once it is over.
   state.met: the UFO types radar has seen, so the page shows a UFO's file only once it has been met.
   A fight is flown by the page between a 'contact' and resolve (or recall), and the clock does not run meanwhile. So a
   craft still 'engaged' when the clock next runs was never taken up, or its fight was left: it is not left there for
   good, it follows its UFO again (and raises 'contact' again when it is still on it).
   The state may be a save made under other rules (a mod switched on or off): every look-up of a type allows for the
   rules not having it, so nothing here can throw each frame; fit() clears such things out when a save is carried on. */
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
    month:{n:0,score:0,kills:0,losses:0,escaped:0,lines:[]},history:[],total:0,sweep:0,met:[],over:null};
  const count=new Map();for(const id of base.crafts){const c=byId(rules.crafts,id);if(!c)continue;count.set(id,(count.get(id)||0)+1);
    S.crafts.push({uid:S.next++,type:id,name:c.short+(base.crafts.filter(x=>x===id).length>1?' '+count.get(id):''),status:'ready',lat:base.lat,lon:base.lon,hp:c.hp,fuel:c.fuel,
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
  return S.crafts.some(c=>{if((c.status!=='out'&&c.status!=='waiting')||c.target!==u.uid)return false;const ct=byId(rules.crafts,c.type);return !!ct&&E.distance(c,u)<=Math.max(ct.radar,rules.game.engageRange*3);});}
function pointIn(S,rules,reg){const box=reg?reg.box:null;for(let k=0;k<30;k++){let lat,lon;
    if(box){lat=box[0]+(box[1]-box[0])*rng(S);const w=((box[3]-box[2])%360+360)%360||360;lon=E.wrap(box[2]+w*rng(S));}
    else{lat=Math.asin(rng(S)*1.7-.85)*180/Math.PI;lon=rng(S)*360-180;}
    if(!reg||!reg.land||E.landAt(lat,lon)||k===29)return {lat,lon};}
  return {lat:0,lon:0};}
const boxDist=(b,p)=>E.distance({lat:Math.max(b[0],Math.min(b[1],p.lat)),lon:p.lon>=b[2]&&p.lon<=b[3]?p.lon:(b[2]+b[3])/2},p);
function spawn(S,rules,m){const ty=byId(rules.ufos,m.ufo);if(!ty)return null;if(S.ufos.length>=RL.MAX_UFOS)return null;   /* the sky is full: see rules.js */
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
  if(u.seen)line(S,(ty?ty.name:u.type)+' '+(why==='escaped'?'escaped':'finished its mission')+': -'+cost);
  release(S,u.uid,null,true,events);
  events.push({kind:'left',ufo:u.uid,type:u.type,detected:u.detected,why,cost});}
/* the month's lines for the report: the last 200 are kept (a kept game must stay small enough to keep) */
function line(S,text){const l=S.month.lines;l.push(text);if(l.length>200)l.splice(0,l.length-200);}
/* the craft after one UFO, all but one (the craft whose fight is being settled): the UFO gone, they head home; still
   there, those left 'engaged' follow it again */
function release(S,ufoUid,but,gone,events){for(const c of S.crafts){if(c===but||c.target!==ufoUid||c.status==='lost')continue;
    if(gone){if(c.status==='out'||c.status==='waiting'||c.status==='engaged'){c.status='returning';if(events)events.push({kind:'home',craft:c.uid,why:'target gone'});}c.target=null;}
    else if(c.status==='engaged')c.status='out';}}
function settle(S){let n=0;for(const c of S.crafts||[]){if(c.status!=='engaged')continue;n++;
    if(S.ufos.some(u=>u.uid===c.target))c.status='out';else{c.status='returning';c.target=null;}}return n;}
/* a UFO of a type the rules do not have (a save from other rules): it is taken off the globe and costs nothing */
function drop(S,u,events){const i=S.ufos.indexOf(u);if(i>=0)S.ufos.splice(i,1);release(S,u.uid,null,true,events);if(events)events.push({kind:'left',ufo:u.uid,type:u.type,detected:false,why:'unknown',cost:0});}
function stepUfo(S,rules,u,dt,events){const ty=byId(rules.ufos,u.type);if(!ty){drop(S,u,events);return;}if(S.t>=u.ends){leave(S,rules,u,'done',events);return;}
  if(u.wait>0){u.wait-=dt;if(u.wait<=0){u.state='flying';u.wp++;if(u.wp>=u.path.length){leave(S,rules,u,'done',events);}}return;}
  if(!Array.isArray(u.path)||u.wp+1>=u.path.length){leave(S,rules,u,'done',events);return;}const w=u.path[u.wp+1];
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
  if(c.missiles)for(const m of L.missiles)if((RL.own(c.missiles,m.weapon.id)?c.missiles[m.weapon.id]:m.left)<m.left)h=Math.max(h,m.weapon.reload);return h*60;}
function monthEnd(S,rules,events){const m=S.month,r={n:m.n,score:m.score,kills:m.kills,losses:m.losses,escaped:m.escaped,rating:rating(rules,m.score),lines:m.lines.slice(-40),
    label:new Date(S.start+(S.t-1)*60000).toLocaleString('en-GB',{month:'long',year:'numeric',timeZone:'UTC'})};
  S.history.push(r);if(S.history.length>240)S.history.splice(0,S.history.length-240);S.month={n:m.n+1,score:0,kills:0,losses:0,escaped:0,lines:[]};events.push({kind:'month',report:r});
  const g=rules.game;if(!S.over&&S.total<g.loseAt)end(S,false,'The whole score fell under '+g.loseAt+'. The council has stood us down.',events);
  else if(!S.over&&g.months>0&&S.history.length>=g.months)end(S,S.total>=g.winAt,S.total>=g.winAt?g.months+' months held: the skies are ours.':g.months+' months, and the score is too low: the council has stood us down.',events);}
function end(S,won,why,events){S.over={won,why,t:S.t,total:S.total};events.push({kind:'campaign',won,why});}
function over(S,rules){if(S.over)return S.over;if(!S.crafts.some(c=>c.status!=='lost'&&(byId(rules.crafts,c.type)||{}).role==='interceptor'))return {won:false,why:'Every interceptor is lost.'};return null;}
const meet=(S,type)=>{if(!Array.isArray(S.met))S.met=[];if(!S.met.includes(type))S.met.push(type);};
function step(S,rules,minutes){const events=[];if(S.over)return events;let left=minutes;settle(S);
  while(left>1e-9){const dt=Math.min(left,5),was=monthOf(S);left-=dt;S.t+=dt;
    if(monthOf(S)!==was)monthEnd(S,rules,events);
    const mi=monthsIn(S),mo=monthOf(S);
    for(const m of rules.missions){if(!m.months.includes(mo)||mi<m.from)continue;if(rng(S)<m.perMonth*dt/(30*24*60)){const u=spawn(S,rules,m);if(u)events.push({kind:'spawn',ufo:u.uid,type:u.type});}}
    for(const u of S.ufos.slice())stepUfo(S,rules,u,dt,events);
    S.sweep+=dt;if(S.sweep>=rules.game.detectEvery){S.sweep=0;
      for(const u of S.ufos){if(u.detected){if(!inRange(S,rules,u)){u.detected=false;events.push({kind:'lost',ufo:u.uid});}}
        else if(detect(S,rules,u)){u.detected=true;u.seen=true;meet(S,u.type);events.push({kind:'detected',ufo:u.uid,type:u.type});}}}
    for(const c of S.crafts)if(c.status!=='ready'&&c.status!=='engaged'&&c.status!=='lost')stepCraft(S,rules,c,dt,events);
    for(const x of [...S.ufos,...S.crafts.filter(c=>c.status!=='ready'&&c.status!=='lost')]){x.trail=x.trail||[];const l=x.trail[x.trail.length-1];if(!l||E.distance(l,x)>60){x.trail.push({lat:x.lat,lon:x.lon});if(x.trail.length>40)x.trail.shift();}}
    if(S.over||events.some(e=>e.kind==='contact'||e.kind==='detected'||e.kind==='month'))break;}   /* the page stops the clock on these */
  return events;}
function launch(S,rules,cu,uu){const c=S.crafts.find(x=>x.uid===cu),u=S.ufos.find(x=>x.uid===uu);if(!c||!u)return {ok:false,why:'Nothing to launch at.'};
  const ty=byId(rules.crafts,c.type);if(!ty)return {ok:false,why:c.name+' is not in the rules in use, so it cannot fly.'};
  if(c.status!=='ready')return {ok:false,why:c.name+' is not ready ('+c.status+').'};
  if(ty.role!=='interceptor')return {ok:false,why:c.name+' is a transport: it carries no weapons.'};
  if(!u.detected)return {ok:false,why:'That UFO is not on radar.'};const d=E.distance(S.base,u);
  if(d>ty.range)return {ok:false,why:'Out of range: '+Math.round(d)+' km, '+c.name+' reaches '+ty.range+' km.'};
  const L=RL.loadout(ty,rules);if(c.cannonLeft==null)c.cannonLeft=L.cannonLeft;if(!c.missiles){c.missiles={};for(const m of L.missiles)c.missiles[m.weapon.id]=m.left;}
  c.status='out';c.target=u.uid;c.trail=[{lat:c.lat,lon:c.lon}];return {ok:true};}
function recall(S,cu){const c=S.crafts.find(x=>x.uid===cu);if(c&&(c.status==='out'||c.status==='waiting'||c.status==='engaged')){c.status='returning';c.target=null;}}
function resolve(S,rules,cu,r){const events=[],c=S.crafts.find(x=>x.uid===cu);if(!c)return events;const u=S.ufos.find(x=>x.uid===c.target),ty=byId(rules.crafts,c.type),ut=u?byId(rules.ufos,u.type):null;
  if(r.cannonLeft!=null)c.cannonLeft=r.cannonLeft;if(r.missiles)c.missiles=Object.assign({},c.missiles,r.missiles);if(r.hp!=null)c.hp=Math.max(0,ty?Math.min(ty.hp,r.hp):r.hp);
  if(r.outcome==='lost'){c.status='lost';c.target=null;const cost=Math.round((ty?ty.cost:0)*rules.game.lossPenalty);S.month.score-=cost;S.total-=cost;S.month.losses++;
    line(S,c.name+' lost: -'+cost);events.push({kind:'craftLost',craft:c.uid,cost});
    if(!S.over){const o=over(S,rules);if(o)end(S,false,o.why,events);}}
  else{c.status='returning';c.target=null;}
  if(!u)return events;
  if(ut)meet(S,u.type);
  if(!ut){drop(S,u,events);return events;}
  if(r.outcome==='down'||r.outcome==='landed'){const at=r.at||{lat:u.lat,lon:u.lon},sea=r.sea!=null?!!r.sea:!E.landAt(at.lat,at.lon);
    const site={uid:S.next++,kind:sea?'sunk':ut.downed==='land'||r.outcome==='landed'?'landed':'crash',ufo:u.type,lat:at.lat,lon:at.lon,t:S.t,
      status:sea?'lost at sea':'recovery pending',crew:ut.crew};
    S.sites.push(site);if(S.sites.length>400)S.sites.splice(0,S.sites.length-400);S.ufos.splice(S.ufos.indexOf(u),1);S.month.score+=ut.score;S.total+=ut.score;S.month.kills++;
    line(S,ut.name+' brought down'+(sea?' at sea':'')+': +'+ut.score);events.push({kind:'down',ufo:u.uid,site:site.uid,score:ut.score});
    release(S,u.uid,c,true,events);}
  else if(r.outcome==='escaped'){u.hp=r.ufoHp!=null?r.ufoHp:u.hp;leave(S,rules,u,'escaped',events);}
  else{if(r.ufoHp!=null)u.hp=r.ufoHp;release(S,u.uid,c,false,events);}   /* the UFO is still there: another craft sent at it goes on after it */
  return events;}
/* a kept game carried on: is it a game at all, and does everything in it still exist in the rules in use? */
function fit(S,rules){const bad=why=>({ok:false,why,ufos:0,crafts:0,text:''});
  if(!S||typeof S!=='object'||!Array.isArray(S.crafts)||!Array.isArray(S.ufos)||!S.base||typeof S.base!=='object'||!isFinite(S.t)||!isFinite(S.start)||!isFinite(S.base.lat)||!isFinite(S.base.lon))return bad('The kept game cannot be read. Start a new one.');
  if(!Array.isArray(S.sites))S.sites=[];if(!Array.isArray(S.history))S.history=[];if(!Array.isArray(S.base.radars))S.base.radars=[];
  if(!S.month||typeof S.month!=='object'||!Array.isArray(S.month.lines))S.month=Object.assign({n:0,score:0,kills:0,losses:0,escaped:0},S.month&&typeof S.month==='object'?S.month:{},{lines:[]});
  if(!Array.isArray(S.met))S.met=[...new Set(S.ufos.filter(u=>u&&u.seen).map(u=>u.type).concat(S.sites.map(x=>x&&x.ufo)).filter(t=>typeof t==='string'))];else S.met=S.met.filter(t=>typeof t==='string');
  if(S.over!=null&&(typeof S.over!=='object'||typeof S.over.won!=='boolean'))S.over=null;if(S.over)S.over.why=String(S.over.why==null?'':S.over.why);
  for(const k of ['score','kills','losses','escaped','n'])if(!isFinite(S.month[k]))S.month[k]=0;if(!isFinite(S.total))S.total=0;if(!isFinite(S.sweep))S.sweep=0;if(!isFinite(S.next))S.next=1+Math.max(0,...S.crafts.concat(S.ufos,S.sites).map(x=>+(x&&x.uid)||0));
  const thing=x=>x&&typeof x==='object'&&isFinite(x.lat)&&isFinite(x.lon);
  const u0=S.ufos.length,c0=S.crafts.length;
  S.ufos=S.ufos.filter(u=>thing(u)&&byId(rules.ufos,u.type));S.crafts=S.crafts.filter(c=>thing(c)&&byId(rules.crafts,c.type));S.sites=S.sites.filter(thing);
  for(const c of S.crafts){if(c.target!=null&&!S.ufos.some(u=>u.uid===c.target)){c.target=null;if(c.status==='out'||c.status==='waiting'||c.status==='engaged')c.status='returning';}
    const ty=byId(rules.crafts,c.type);if(!(c.hp<=ty.hp))c.hp=ty.hp;if(!isFinite(c.fuel))c.fuel=ty.fuel;if(!isFinite(c.busy))c.busy=0;c.name=String(c.name==null?ty.short:c.name);}
  settle(S);
  const nu=u0-S.ufos.length,nc=c0-S.crafts.length,parts=[];if(nu)parts.push(nu+' UFO'+(nu>1?'s':''));if(nc)parts.push(nc+' craft');
  return {ok:true,why:'',ufos:nu,crafts:nc,text:parts.length?'The rules in use do not have '+parts.join(' and ')+' from the kept game: left out.'+(S.crafts.length?'':' No craft are left: start a new game.'):''};}
const api={create,step,launch,recall,resolve,settle,fit,date,rating,detect,rng,spawn,monthsIn,over};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabEDSim=api;
})(typeof window!=='undefined'?window:globalThis);
