/* Rabblings Engine: Aces Over Europe, missions. Our own code; the historical missions, the places, the briefs' and the
   debriefs' sentences are the game's own, read from the player's files (aoefiles.js, FORMATS.md).

     RabAcesMission.KINDS                    the missions offered: historical, sweep, scramble, intercept, escort, strike
     RabAcesMission.wants(value)             is this one of ours
     RabAcesMission.load(files)              the mission data from the player's files (files.get(name) -> bytes)
     RabAcesMission.plan(data, o) -> plan    where and when: {kind, type, day, side, myId, base, focus: [{x, y}] the places the
                                             map must cover}; o: {kind, side, myId, hist (0 to 27), target (TARGETS), day, rnd}
     RabAcesMission.start(ctx) -> mission    sets the mission up in the air; mission.step(dt), line(), over, finish(),
                                             result (the debrief), drop(), skip(), end()
     RabAcesMission.install(ui)              adds them to the hangar's list, with the historical missions' list, the target
                                             list, Bomb, Skip and End, the brief and the debrief (ui: {flybar, mission, again, back})
   ctx: {THREE, scene, fight, me (the player's entry in the fight), plan, data, heightAt,
         spawn(aircraftId, opts) -> fight entry, objectsNear(x, y, r) -> [{x, y, z, r, h, name, hide()}] the map's own objects
         there (optional), addModel(name, x, y, heading) -> {r, h, hide()} a ship or vehicle set on the map (optional),
         rnd, skill (the enemy's, 0 to 1), ui}
   Positions are the game's: x east, y north, metres; in the scene a point is (x, height, -y).
   Nothing of the page is needed to run a mission: tests/aces.js flies each one headless.

   What is the game's and what is ours: who flies what from where and to where in a historical mission, every place's name,
   kind and holder on the day, and the sentences are the game's. The flying, the fighting, how strong a target is and how a
   mission is judged are ours; ships and vehicles stand still here. Long legs can be skipped (the game's autopilot did the same). */
(function(root){
'use strict';
const A=root.RabAces||(typeof require!=='undefined'?require('./aoefiles.js'):null);
const FM=root.RabFlyMission||(typeof require!=='undefined'?require('../flight/mission.js'):null);
const KINDS=[
  {id:'hist',label:'Historical',title:'One of the game\'s 28 historical missions, flown as its own files set it out'},
  {id:'sweep',label:'Sweep',type:2,title:'Fighter sweep: fly the route over the enemy\'s side and clear out his fighters'},
  {id:'scramble',label:'Scramble',type:3,title:'Scramble: enemy aircraft are over your airfield; fend them off'},
  {id:'intercept',label:'Intercept',type:6,title:'Intercept: enemy bombers are heading for one of our places; bring them down before they reach it'},
  {id:'escort',label:'Escort',type:5,title:'Escort: take our bombers to their target and back'},
  {id:'strike',label:'Strike',type:8,title:'Ground strike: bomb and strafe a place the enemy holds (B or the Bomb button drops a bomb)'}];
/* what to strike: the game's own kinds of place (TARGET.1) */
const TARGETS=[{kind:[0,1],label:'Airfield'},{kind:[6],label:'Rail yard'},{kind:[7,8,9],label:'Bridge'},{kind:[12],label:'Factory'},{kind:[13],label:'Refinery'},{kind:[4],label:'Harbour'},{kind:[2],label:'Supply depot'},{kind:[11],label:'Radar'},{kind:[10],label:'V-1 site'},{kind:[3,5],label:'Defences'}];
const wants=v=>KINDS.some(k=>k.id===v);
/* a mission's kind in the game's own numbering (FORMATS.md) to what has to be done */
const AIM={0:'sweep',1:'sweep',2:'sweep',3:'scramble',5:'escort',6:'intercept',7:'strike',8:'strike',9:'strike',10:'strike'};
const GERMAN=id=>A.AIRCRAFT.indexOf(id)>=0&&A.AIRCRAFT.indexOf(id)<8,sideOf=id=>GERMAN(id)?'german':'allied';
/* our own words where the game's sentences are not to hand */
const OWN={brief:{2:['Fly the route over the %t and clear out any %e fighters you find.'],3:['%e aircraft are attacking this airfield. Get airborne and fend them off.'],5:['Our bombers are going for the %t. Take them there and back.'],
    6:['%e bombers are heading for the %t. Shoot them down before they reach it.'],7:['Attack the %e %t.'],8:['Destroy the %t.'],9:['Strike the %t.'],10:['Destroy the %t.']},
  debrief:{sweep:['Your flight failed to reach the sweep area.','Every enemy fighter was shot down and your flight came home whole. A great success.','Every enemy fighter was shot down. A success.','No enemy fighter was shot down. A failure.','The enemy lost heavily. A success.','The enemy lost a little. A partial success.'],
    scramble:['The attackers were destroyed and your flight came through whole. A brilliant success.','Your flight came through the attack. A success.','Some of your flight came through. A partial success.','Your flight was wiped out. A disaster.'],
    escort:['The bombers came through and your flight lost nobody. A complete success.','Your flight had losses, but the bombers came to no harm.','The bombers were shot from the sky. A failure.','Most of the bombers came home. A partial success.','Many of the bombers did not come home. A partial failure.'],
    intercept:['Every bomber was shot down and your flight came home whole. A great success.','The bombers were shot down. A success.','The bombers did no damage. A success.','The bombers did a little damage. A partial success.','The bombers did some damage. A partial failure.','The bombers hit their target. A failure.','The bombers wrecked their target. A disaster.'],
    strike:['Your flight never found the target.','The target was not damaged. A failure.','The target was laid waste. A stunning success.','The target was heavily damaged. A success.','The target was moderately damaged. A partial success.','The target was slightly damaged.']}};

/* ---------- the data, read once per set of files ---------- */
let cache=null;
function load(files){if(cache&&cache.files===files)return cache.data;const get=n=>{try{return files.get(n);}catch(e){return null;}},safe=(f,d)=>{try{return f();}catch(e){return d;}};
  const d={targets:[],briefs:[],debriefs:[],plans:[],misc:[],histories:[],missions:[],pilots:[],vehicles:[],ships:[],aircraft:[]};
  if(get('target.1'))d.targets=safe(()=>A.targets(get('target.1')),[]);
  for(const [k,n] of [['briefs','brief.dat'],['debriefs','debrief.dat'],['plans','fltplan.dat'],['misc','misc.dat']])if(get(n))d[k]=safe(()=>A.sentences(get(n)),[]);
  if(get('histtxt0.dat'))d.histories=safe(()=>A.histories(get('histtxt0.dat')),[]);
  for(let i=0;i<28;i++){const b=get('miss'+i+'.dat');d.missions.push(b?safe(()=>A.mission(b),null):null);}
  for(const [k,n] of [['pilots','pilot0.txt'],['vehicles','vfname0.txt'],['ships','sfname0.txt']])if(get(n))d[k]=A.nameList(get(n));
  if(get('pltext0.dat'))d.aircraft=safe(()=>A.aircraft(get('pltext0.dat')),[]);
  cache={files,data:d};return d;}
const isBomber=(data,id)=>{const a=data.aircraft.find(x=>x.id===id);return a?/BOMBER/.test(a.role||'')&&!/FIGHTER/.test(a.role||''):/^(JU_88|ARADO|B26|B25_D|B17_G|B24_J)$/.test(id);};
const fighters=(data,side)=>{const l=data.aircraft.filter(a=>a.id&&sideOf(a.id)===side&&/FIGHTER/.test(a.role||'')&&a.crew===1).map(a=>a.id);return l.length?l:(side==='german'?['ME_109G','FW_190A']:['SPIT_IX','P51']);};
const bombers=(data,side)=>{const l=data.aircraft.filter(a=>a.id&&sideOf(a.id)===side&&isBomber(data,a.id)&&a.id!=='ARADO').map(a=>a.id);return l.length?l:(side==='german'?['JU_88']:['B17_G']);};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const nearest=(list,p,ok)=>{let b=null,bd=1e18;for(const t of list){if(ok&&!ok(t))continue;const d=dist(t,p);if(d<bd){bd=d;b=t;}}return b;};
/* a place's name as a sentence wants it: "the %t" reads well with "Caen Railyards" as it stands */
const placeName=t=>t?t.name:'target';

/* ---------- where and when ---------- */
function plan(data,o){o=o||{};const rnd=o.rnd||Math.random,pick=a=>a[Math.floor(rnd()*a.length)];
  if(o.kind==='hist'){const i=Math.max(0,Math.min(27,o.hist|0)),m=data.missions[i];if(!m||!m.player||!m.route.length)return null;
    const focus=[];for(const g of m.groups)for(const k of [g.at,...g.wps]){const q=m.points[k];if(q)focus.push({x:q.x+(k===g.at?g.off[0]:0),y:q.y+(k===g.at?g.off[1]:0)});}
    const home=m.route[0],f=nearest(data.targets,home,t=>t.kind<=1&&t.kind>=0);
    return {kind:'hist',hist:i,mission:m,type:m.type,day:m.day,side:m.player.side,myId:m.player.id,base:{x:home.x,y:home.y,name:f&&dist(f,home)<3000?f.name:''},focus,text:data.histories[i]||null};}
  const K=KINDS.find(k=>k.id===o.kind)||KINDS[1],side=o.side||'allied',day=o.day||A.dayOf(1944,4,1)+Math.floor(rnd()*390);
  const T=data.targets.filter(t=>t.kind>=0&&!(t.from>day)&&!/^WAS /.test(t.name)),ours=T.filter(t=>t.side(day)===side),theirs=T.filter(t=>t.side(day)!==side&&t.kind!==20),fields=ours.filter(t=>t.kind<=1);
  if(!fields.length||!theirs.length)return null;
  const want=K.id==='strike'?(TARGETS[o.target|0]||TARGETS[0]).kind:K.id==='sweep'?[0,1]:K.id==='escort'?[6,12,13,4,2,7,8,9]:null;
  const pairs=(w,lo,hi)=>{const out=[];for(const f of fields)for(const t of theirs){if(w&&!w.includes(t.kind))continue;const k=dist(f,t);if(k>lo&&k<hi)out.push({f,t,k});}return out;};
  let P=pairs(want,12000,50000);if(!P.length)P=pairs(want,12000,120000);if(!P.length)P=pairs(null,12000,60000);
  if(!P.length){/* the nearest of anything */let b=null;for(const f of fields){const t=nearest(theirs,f);if(t&&(!b||dist(f,t)<b.k))b={f,t,k:dist(f,t)};}P=[b];}
  P.sort((a,b)=>a.k-b.k);const pr=pick(P.slice(0,Math.max(1,Math.min(P.length,30)))),base=pr.f,target=pr.t;
  const pl={kind:K.id,type:K.type,day,side,myId:o.myId,base,target,focus:[base,target]};
  if(K.id==='sweep'){const u=theirs.filter(t=>t!==target&&dist(t,target)>5000&&dist(t,target)<25000&&dist(t,base)<70000);if(u.length){pl.second=pick(u);pl.focus.push(pl.second);}}
  if(K.id==='intercept'||K.id==='scramble'){/* the enemy comes from his nearest airfield, for one of our places near the base */
    const from=nearest(theirs,base,t=>t.kind<=1)||target;pl.from=from;const own=ours.filter(t=>dist(t,base)<25000&&t!==base);pl.own=K.id==='intercept'&&own.length?pick(own):base;pl.focus=[base,pl.own];pl.target=pl.own;}
  return pl;}

/* ---------- a mission ---------- */
function start(ctx){const T=ctx.THREE,scene=ctx.scene,fight=ctx.fight,me=ctx.me,rnd=ctx.rnd||Math.random,data=ctx.data,pl=ctx.plan,hAt=ctx.heightAt||(()=>0);
  const mySide=pl.side,foeSide=mySide==='german'?'allied':'german',myId=pl.myId,pick=a=>a[Math.floor(rnd()*a.length)];
  const V=(x,y,z)=>new T.Vector3(x,y,z),P=(x,y,alt)=>V(x,alt,-y);
  const facing=(a,b)=>new T.Quaternion().setFromAxisAngle(V(0,1,0),Math.atan2(-(b.x-a.x),b.y-a.y));
  const toward=(a,b,d)=>{const L=dist(a,b)||1;return {x:a.x+(b.x-a.x)/L*d,y:a.y+(b.y-a.y)/L*d};};
  const K=KINDS.find(k=>k.id===pl.kind)||KINDS[0],aim=AIM[pl.type]||'sweep';
  const M={kind:pl.kind,aim,type:pl.type,label:K.label,day:pl.day,date:A.date(pl.day).text,over:false,done:false,result:null,time:0,wps:[],wp:0,ours:[],theirs:[],bombers:[],raid:[],target:null,
    lostOurs:0,lostBombers:0,lostTheirs:0,reached:false,said:'',saidT:0,through:0};
  const ground=FM.create(T,scene,{heightAt:hAt,fight});M.ground=ground;if(fight.setGround)fight.setGround(ground.hitGround);
  /* pilots are known by how good they are, in the game's own words (MISC.DAT: NOVICE, REGULAR, VETERAN, EXPERT), or by an ace's name */
  const cap=s=>s?s[0].toUpperCase()+s.slice(1).toLowerCase():'',mg=(data.misc&&data.misc[4])||[],ci=mg.indexOf('NOVICE');
  const CLASS=[0,1,2,3].map(k=>cap(ci>=0&&mg[ci+k]||['Novice','Regular','Veteran','Expert'][k])),skillOf=p=>p==null?.5:p<16?[.25,.45,.65,.85][p%4]:.92;
  const pilotName=p=>p==null?'':p<16?CLASS[p%4]:cap(data.pilots[p]||'');
  const nice=id=>(id||'').replace(/_/g,' ');
  const spawn=(id,o)=>{const e=ctx.spawn(id,o);if(e){e.acId=id;if(o.pilot)e.name=nice(id)+' ('+o.pilot+')';}return e;};
  const SLOTS=[{x:-45,y:-8,z:35},{x:45,y:-12,z:40},{x:-90,y:-16,z:75},{x:90,y:-20,z:80},{x:-135,y:-24,z:115},{x:135,y:-28,z:120}];
  /* a flight: the first leads along the route, the rest keep station on him */
  const flight=(id,n,pos,q,side,o,pilots)=>{const out=[];for(let i=0;i<n;i++){const sl=SLOTS[(i-1)%SLOTS.length],big=o&&o.passive?2.2:1,p=pilots&&pilots[i];
      const e=spawn(id,Object.assign({pos:i?pos.clone().add(V(sl.x*big,sl.y,sl.z*big).applyQuaternion(q)):pos.clone(),quat:q.clone(),side,skill:skillOf(p),pilot:pilotName(p)},o,i?{lead:out[0],slot:{x:sl.x*big,y:sl.y,z:sl.z*big}}:{}));
      if(e){if(i&&o&&o.passive&&o.route){e.lead=null;e.route=o.route.map(v=>v.clone().add(V(sl.x*big,sl.y,sl.z*big).applyQuaternion(q)));}out.push(e);}}return out;};
  const wing=(n,pilots)=>{for(let i=0;i<n;i++){const sl=SLOTS[i%SLOTS.length],p=pilots?pilots[i]:null,cl=pilots?null:pick([1,1,2,2,3]);
      const e=spawn(myId,{pos:me.p.pos.clone().add(V(sl.x,sl.y,sl.z).applyQuaternion(me.p.quat)),quat:me.p.quat.clone(),side:mySide,lead:me,slot:sl,skill:pilots?skillOf(p):[.25,.45,.65,.85][cl],pilot:pilots?pilotName(p):CLASS[cl]});
      if(e){e.pilot=pilots?pilotName(p):CLASS[cl];M.ours.push(e);}}};
  const es=()=>Math.max(0,Math.min(1,(ctx.skill==null?.45:ctx.skill)+(rnd()-.5)*.2));
  const circle=(c,r,alt)=>[[-1,0],[0,1],[1,0],[0,-1]].map(d=>P(c.x+d[0]*r,c.y+d[1]*r,alt));
  const setMe=(at,to,alt)=>{me.p.pos.copy(P(at.x,at.y,alt));me.p.quat.copy(facing(at,to));me.p.speed=Math.max(me.p.speed||0,(me.p.vstall||40)*1.8);if(me.p.vel&&me.p.vel.set){const f=V(0,0,-1).applyQuaternion(me.p.quat);me.p.vel.copy(f.multiplyScalar(me.p.speed));}};
  /* the map's own objects about a place become targets: strength by size, trees and flags left out */
  const strike=(c,r,group)=>{let n=0;const obs=ctx.objectsNear?ctx.objectsNear(c.x,c.y,r):[];
    for(const ob of obs){if(/^(tree|bs_flag|mount|null)/.test(ob.name||'')||!(ob.r>1.5))continue;const str=Math.round(Math.max(800,Math.min(8000,600+ob.r*ob.r*6+ob.h*60))/100)*100;
      ground.addTarget({x:ob.x,y:hAt(ob.x,-ob.y)+(ob.z||0),z:-ob.y,box:[-ob.r,-ob.r,0,ob.r,ob.r,Math.max(2,ob.h)],strength:str,group,name:ob.name,onDie:()=>{if(ob.hide)ob.hide();}});n++;}
    if(!n){/* nothing of the map's to hand (a test, or a bare place): a few sheds of our own */for(let i=0;i<6;i++)ground.addTarget({x:c.x+(i%3)*50-50,y:hAt(c.x,-c.y),z:-c.y+Math.floor(i/3)*60,box:[-9,-12,0,9,12,6],strength:3000,group,name:'shed'});}
    return ground.targets.length;};
  let brief=[],startAt,startTo,foesLater=null,flakAt=null;
  const E=pl.type!=null&&data.briefs[pl.type]&&data.briefs[pl.type].length?data.briefs[pl.type]:(OWN.brief[pl.type]||['']);
  const sentence=(t,u)=>pick(E).replace(/%e/g,foeSide==='german'?'German':'Allied').replace(/%t/g,placeName(t).replace(/^the /i,'')).replace(/%u/g,u?placeName(u):'the country about it').replace(/%s/g,'the bomber group').replace(/the the /g,'the ');

  if(pl.kind==='hist'){/* ----- a historical mission, as the game's file sets it out ----- */
    const m=pl.mission,h=pl.text,R=m.route,pg=m.groups[m.player.group];M.label=h&&h.title||'Historical';M.title=M.label;
    M.wps=R.slice(1).map(r=>({pos:P(r.x,r.y,Math.max(r.z,250)),reached:r.reached,order:r.order,going:r.going}));
    const first=R[1]||{x:R[0].x,y:R[0].y+1000};setMe(R[0],first,Math.max(R[0].z,300));startAt=R[0];
    {const pilots=[];for(let k=pg.first;k<pg.first+pg.count;k++)if(k!==m.player.plane)pilots.push(m.planes[k].pilot);wing(pilots.length,pilots);}
    let bombsMine=0;for(const l of m.planes[m.player.plane].loads)bombsMine+=l.count;
    for(const g of m.groups){if(g===pg)continue;const q0=m.points[g.at];if(!q0)continue;const at={x:q0.x+g.off[0],y:q0.y+g.off[1]},side=g.what==='air'?null:0;
      if(g.what==='air'){const pln=m.planes[g.first];if(!pln||!pln.id)continue;const sd=sideOf(pln.id),bomber=isBomber(data,pln.id),alt=Math.max(q0.z+g.off[2],q0.z<60?350:150);
        const route=g.wps.map(k=>m.points[k]).filter(Boolean).map(w=>P(w.x,w.y,Math.max(w.z,250)));
        const hd=g.heading*Math.PI/180,to=route.length?{x:route[0].x,y:-route[0].z}:{x:at.x-Math.sin(hd)*1000,y:at.y+Math.cos(hd)*1000},q=facing(at,to),pilots=[];for(let k=g.first;k<g.first+g.count;k++)pilots.push(m.planes[k]?m.planes[k].pilot:null);
        const opt=bomber?{route:route.length?route:[P(to.x,to.y,alt)],passive:true,gunner:true}:{route:route.length?route.concat(circle({x:route[route.length-1].x,y:-route[route.length-1].z},1500,route[route.length-1].y)):circle(at,1500,alt),loop:!route.length,sight:3500};
        const fl=flight(pln.id,g.count,P(at.x,at.y,alt),q,sd,opt,pilots);
        if(sd===mySide){if(bomber)M.bombers.push(...fl);else M.ours.push(...fl);for(const e of fl)e.pilot=e.pilot||nice(e.acId);}else{M.theirs.push(...fl);if(bomber)M.raid.push(...fl);}}
      else{/* ships and vehicles: in a row along their heading, standing still */const list=g.what==='ship'?m.ships:m.vehicles,names=g.what==='ship'?data.ships:data.vehicles,hd=g.heading*Math.PI/180,dx=-Math.sin(hd),dy=Math.cos(hd);
        for(let k=0;k<g.count;k++){const it=list[g.first+k];if(!it)continue;const name=(names[it.type]||'').toLowerCase(),gap=g.what==='ship'?260:40,x=at.x-dx*gap*k,y=at.y-dy*gap*k;
          const mo=ctx.addModel&&name?ctx.addModel(name,x,y,g.heading):null,r=mo?mo.r:(g.what==='ship'?40:4),hh=mo?mo.h:(g.what==='ship'?12:3);
          ground.addTarget({x,y:hAt(x,-y),z:-y,box:[-r,-r,0,r,r,hh],strength:g.what==='ship'?Math.round(Math.min(16000,3000+r*90)/100)*100:/train/.test(name)?3000:/tiger|panther|panzer|sherman|churchil|tank/.test(name)?2500:1200,group:it.side===mySide?'friend':'target',name:name||g.what,onDie:()=>{if(mo&&mo.hide)mo.hide();}});}}}
    if(aim==='intercept'&&!M.raid.length)M.raid=M.theirs.slice();
    if(aim==='escort'&&!M.bombers.length)M.bombers=M.ours.filter(e=>e.lead!==me);
    /* where the strike falls: the waypoint before the last (the last is home) */
    const tw=R[Math.max(1,R.length-2)];M.target={name:'',x:tw.x,y:tw.y};
    if(aim==='strike'){if(!ground.groupState('target').of||pl.type===8)strike(tw,700,'target');ground.setBombs(me,Math.max(2,Math.min(8,bombsMine||4)));flakAt=tw;}
    M.home={x:R[0].x,y:R[0].y,name:pl.base.name};
    brief=[(h?h.title+' · ':'')+M.date+' · '+nice(myId)+(pl.base.name?' from '+pl.base.name:''),h?h.orders:'',h?h.what:''].concat(M.wps.map((w,i)=>(i+1)+'. '+(w.order||'Fly to the waypoint.')));M.after=h?h.after:'';}
  else{/* ----- one of the game's kinds of mission, made here ----- */
    const base=pl.base,tg=pl.target,ff=fighters(data,foeSide);M.home={x:base.x,y:base.y,name:base.name};M.target={name:tg.name,x:tg.x,y:tg.y};
    if(aim==='sweep'){const u=pl.second,pts=[tg].concat(u?[u]:[]),alt=2400;M.wps=pts.map(t=>({pos:P(t.x,t.y,alt),reached:'You have reached '+t.name+'.',order:'Sweep the sky over '+t.name+'.',going:''}));
      startAt=toward(base,tg,2000);startTo=tg;setMe(startAt,startTo,1800);wing(2+(rnd()<.5?1:0));
      const a=toward(tg,base,1500);M.theirs.push(...flight(pick(ff),2+(rnd()<.5?1:0),P(a.x,a.y,alt+200),facing(tg,base),foeSide,{route:circle(tg,2500,alt+200),loop:true,sight:4500,skill:es()}));
      if(u)M.theirs.push(...flight(pick(ff),2,P(u.x,u.y,alt-200),facing(u,tg),foeSide,{route:circle(u,2000,alt-200),loop:true,sight:4500,skill:es()}));}
    else if(aim==='scramble'){const from=pl.from||tg,a=toward(base,from,5500);startAt={x:base.x,y:base.y};startTo=a;setMe(startAt,startTo,350);wing(1+(rnd()<.5?1:0));
      M.theirs.push(...flight(pick(ff),3+(rnd()<.5?1:0),P(a.x,a.y,1100),facing(a,base),foeSide,{route:circle(base,1200,700),loop:true,sight:6000,skill:es()}));}
    else if(aim==='intercept'){const from=pl.from||tg,own=pl.own||base,bb=bombers(data,foeSide),alt=2600,a=toward(own,from,16000),mid=toward(own,from,9000);
      const route=[P(own.x,own.y,alt)];M.raid=flight(pick(bb),3,P(a.x,a.y,alt),facing(a,own),foeSide,{route,passive:true,gunner:true,sight:1,skill:es()});M.theirs.push(...M.raid);
      M.theirs.push(...flight(pick(ff),1+(rnd()<.5?1:0),P(a.x,a.y,alt+300).add(V(0,0,300)),facing(a,own),foeSide,{lead:M.raid[0],slot:{x:0,y:300,z:300},sight:2500,skill:es()}));
      M.wps=[{pos:P(mid.x,mid.y,alt),reached:'You have reached the intercept point.',order:'Intercept the bombers heading for '+own.name+'.',going:''}];
      startAt=toward(own,from,1500);startTo=mid;setMe(startAt,startTo,alt+200);wing(1+(rnd()<.5?1:0));}
    else if(aim==='escort'){const bb=bombers(data,mySide),alt=2600,h=toward(base,tg,1500),route=[P(tg.x,tg.y,alt),P(base.x,base.y,alt)];
      M.bombers=flight(pick(bb),3,P(h.x,h.y,alt),facing(base,tg),mySide,{route,passive:true,gunner:true,skill:.5});
      M.wps=[{pos:P(tg.x,tg.y,alt),reached:'The bombers are over '+tg.name+'.',order:'Escort the bombers to '+tg.name+'.',going:''}];
      startAt=h;startTo=tg;setMe(h,tg,alt+250);me.p.pos.add(V(-60,0,180).applyQuaternion(me.p.quat));wing(2);
      foesLater=()=>{const a=M.bombers.find(e=>!e.dead)||me,B=a.p.pos,ahead=V(0,0,-1).applyQuaternion(a.p.quat),at=B.clone().addScaledVector(ahead,3200).add(V((rnd()-.5)*1500,350,0));
        M.theirs.push(...flight(pick(ff),3,at,facing({x:at.x,y:-at.z},{x:B.x,y:-B.z}),foeSide,{sight:6000,skill:es()}));};}
    else{const alt=1500;strike(tg,900,'target');ground.setBombs(me,isBomber(data,myId)?8:4);flakAt=tg;
      M.wps=[{pos:P(tg.x,tg.y,alt),reached:'You have reached '+tg.name+'.',order:'Destroy '+tg.name+'.',going:''}];
      startAt=toward(base,tg,2000);startTo=tg;setMe(startAt,startTo,alt);wing(2);
      M.theirs.push(...flight(pick(ff),1+(rnd()<.6?1:0),P(tg.x-1500,tg.y,alt+300),facing(tg,base),foeSide,{route:circle(tg,1500,alt+300),loop:true,sight:3000,skill:es()}));}
    M.wps.push({pos:P(base.x,base.y,600),reached:'You have returned to '+base.name+'.',order:'Return to '+base.name+'.',going:''});
    brief=[K.label+' · '+M.date+' · '+nice(myId)+(base.name?' from '+base.name:''),sentence(tg,pl.second)].concat(M.wps.map((w,i)=>(i+1)+'. '+w.order));}
  if(flakAt){const f={x:flakAt.x,z:-flakAt.y};ground.flak(me,f,()=>ground.groupState('target').share<.5);}
  M.bombsFull=ground.bombs(me);M.targets=ground.groupState('target').of;
  if(M.bombsFull)brief.push('B or Bomb drops a bomb ('+M.bombsFull+').');
  if(M.ours.length)brief.push('With you: '+M.ours.filter(e=>e.lead===me).map(e=>e.pilot||e.name).join(', ')+'.');
  M.brief=brief.filter(Boolean);
  fight.onKill=(v,by)=>{if(v.side===mySide){if(M.bombers.includes(v))M.lostBombers++;else if(v!==me)M.lostOurs++;}else M.lostTheirs++;};
  const foeNear=d=>fight.planes.some(q=>q.side!==mySide&&!q.dead&&!q.still&&q.p.pos.distanceTo(me.p.pos)<d);
  const where=(x,z)=>FM.km(Math.hypot(x-me.p.pos.x,z-me.p.pos.z))+' '+FM.turnWords(FM.bearing(me,x,z));
  const homeI=()=>M.wps.length-1,say=s=>{if(s){M.said=s;M.saidT=6;}};
  /* ----- each frame ----- */
  M.step=dt=>{if(M.over)return;M.time+=dt;ground.step(dt);if(M.saidT>0)M.saidT-=dt;const p=me.p.pos;
    /* waypoints: a sweep goes on from each; the others hold at the one before home until the job is done */
    const w=M.wps[M.wp];if(w&&Math.hypot(w.pos.x-p.x,w.pos.z-p.z)<1500){if(M.wp<homeI()){if(M.wp===homeI()-1)M.reached=true;if(aim==='sweep'||M.wp<homeI()-1){say(w.reached);M.wp++;}else if(!w.told){w.told=true;say(w.reached);}}else if(M.done&&!w.told){w.told=true;say(w.reached);}}
    if(aim==='strike'&&!M.reached&&Math.hypot(M.target.x-p.x,-M.target.y-p.z)<2500)M.reached=true;
    if(foesLater&&M.bombers.some(e=>!e.dead&&Math.hypot(e.p.pos.x-M.target.x,e.p.pos.z+M.target.y)<12000)){foesLater();foesLater=null;}
    /* a bomber is there when it is on its last leg and within a mile of its end (a big aircraft may circle the point itself) */
    const there=e=>e.routeDone||(e.route&&e.route.length&&e.wp>=e.route.length-1&&Math.hypot(e.p.pos.x-e.route[e.route.length-1].x,e.p.pos.z-e.route[e.route.length-1].z)<1600);
    for(const e of M.bombers)if(!e.dead&&there(e))e.home=true;
    if(aim==='escort'&&pl.kind!=='hist'&&M.wp<homeI()&&M.bombers.some(e=>!e.dead)&&M.bombers.every(e=>e.dead||e.wp>=1)){M.reached=true;M.wp=homeI();say('The bombers have turned for home. Stay with them.');}
    for(const e of M.raid)if(!e.dead&&!e.through&&there(e)){e.through=true;M.through++;}
    if(!M.done){if(aim==='sweep')M.done=homeI()>0?M.wp>=homeI():(M.reached=true,M.theirs.every(e=>e.dead)||(M.time>60&&!foeNear(8000)));
      else if(aim==='scramble')M.done=M.theirs.length>0&&M.theirs.every(e=>e.dead);
      else if(aim==='intercept')M.done=M.raid.length>0&&M.raid.every(e=>e.dead||e.through);
      else if(aim==='escort')M.done=M.bombers.length>0&&M.bombers.every(e=>e.dead||e.home);
      else M.done=ground.groupState('target').share>=.5;
      if(M.done){M.reached=M.reached||aim!=='sweep';if(M.wp<homeI())M.wp=homeI();say(aim==='strike'?'The target is done for. Home.':aim==='escort'?'The bombers are through. Home.':aim==='sweep'?'':'Home.');}}
    const dead=me.dead||me.p.crashed,home=M.done&&Math.hypot(M.home.x-p.x,-M.home.y-p.z)<3000&&!foeNear(2000);
    M.homeT=home?(M.homeT||0)+dt:0;
    if(dead||M.homeT>4||(M.done&&me.p.onGround))finish();};
  /* skipping a long leg, as the game's autopilot did: on to 5 km short of the next waypoint, the flight with you; not with the enemy near */
  /* what a skip moves and where to: the flight to its next waypoint; on an escort, with the bombers near, the bombers to
     theirs and the flight along with them */
  const leg=()=>{const lead=aim==='escort'?M.bombers.find(e=>!e.dead&&!e.home&&e.route&&e.route.length&&e.p.pos.distanceTo(me.p.pos)<6000):null;
    if(lead)return {anchor:lead,to:lead.route[Math.min(lead.wp,lead.route.length-1)]};const w=M.wps[M.wp];return w?{anchor:me,to:w.pos}:null;};
  M.canSkip=()=>{if(M.over||foeNear(6000))return false;const l=leg();return !!l&&Math.hypot(l.to.x-l.anchor.p.pos.x,l.to.z-l.anchor.p.pos.z)>7000;};
  M.skip=()=>{if(!M.canSkip())return false;const l=leg(),a=l.anchor,p=a.p.pos,from={x:p.x,y:-p.z},to={x:l.to.x,y:-l.to.z},at=toward(to,from,5000),old=p.clone(),q=facing(from,to);
    const fa=V(0,0,-1).applyQuaternion(a.p.quat),oq=new T.Quaternion().setFromAxisAngle(V(0,1,0),Math.atan2(-fa.x,-fa.z)).invert(),np=P(at.x,at.y,Math.max(l.to.y,400)),w=M.wps[M.wp];
    const move=e=>{const rel=e.p.pos.clone().sub(old).applyQuaternion(oq).applyQuaternion(q);e.p.pos.copy(np).add(rel);e.p.quat.copy(q);if(e.p.vel&&e.p.vel.set)e.p.vel.copy(V(0,0,-1).applyQuaternion(q).multiplyScalar(e.p.speed));};
    const who=[me].concat(M.ours.filter(e=>!e.dead&&e.lead===me));if(aim==='escort')for(const e of M.bombers)if(!e.dead&&e.p.pos.distanceTo(old)<6000)who.push(e);
    for(const e of who)move(e);say(w&&w.going||'On the way.');return true;};
  /* ----- the HUD's line ----- */
  M.line=()=>{if(M.over)return M.label+': '+(M.result?M.result.short:'over');let s=M.label+': ';const w=M.wps[M.wp];
    if(aim==='intercept'){const r=M.raid.filter(e=>!e.dead&&!e.through);let n=null,nd=1e18;for(const e of r){const d=e.p.pos.distanceTo(me.p.pos);if(d<nd){nd=d;n=e;}}if(r.length)s+=r.length+' bomber'+(r.length>1?'s':'')+' left'+(n?', nearest '+where(n.p.pos.x,n.p.pos.z):'')+'   ';}
    else if(aim==='escort'){const a=M.bombers.filter(e=>!e.dead);s+=a.length+' of '+M.bombers.length+' bombers'+(a[0]&&!M.done?', lead '+where(a[0].p.pos.x,a[0].p.pos.z):'')+'   ';}
    else if(aim==='strike'){const g=ground.groupState('target');s+='target '+Math.round(g.share*100)+'% destroyed   Bombs '+ground.bombs(me)+'   ';}
    else if(aim==='scramble'){const r=M.theirs.filter(e=>!e.dead);s+=r.length+' enem'+(r.length===1?'y':'ies')+' up   ';}
    if(M.done)s+='Done. Home '+where(M.home.x,-M.home.y)+', or End.';
    else if(w&&aim!=='scramble')s+=(w.order||'Next waypoint')+' '+where(w.pos.x,w.pos.z);
    if(M.canSkip())s+='   (N or Skip: on to the waypoint)';
    if(M.saidT>0&&M.said)s+='\n'+M.said;return s;};
  /* ----- the end, and the debrief in the game's own sentences ----- */
  const DG=data.debriefs||[],dgi=pl.type<=3?pl.type:pl.type-1,gs=(DG[dgi]&&DG[dgi].length>=OWN.debrief[aim].length?DG[dgi]:OWN.debrief[aim]),S=i=>gs[i]||OWN.debrief[aim][i]||'';
  function finish(){if(M.over)return;M.over=true;const dead=me.dead||me.p.crashed,kills=fight.kills,tl=ground.tally(me),lines=[],n=[];let i=0,ok=false;
    const foes=M.theirs.length,down=M.theirs.filter(e=>e.dead).length;
    if(aim==='sweep'){i=!M.reached?0:foes&&down===foes?(M.lostOurs||dead?2:1):!down?3:down*2>=foes?4:5;ok=M.reached&&down>0;}
    else if(aim==='scramble'){i=dead&&M.ours.every(e=>e.dead)?3:down===foes&&foes?(M.lostOurs||dead?1:0):2;ok=down===foes&&foes>0&&!dead;}
    else if(aim==='escort'){const all=M.bombers.length,lost=M.bombers.filter(e=>e.dead).length;i=!lost?(M.lostOurs||dead?1:0):lost===all?2:lost*2<all?3:4;ok=M.done&&lost*2<all;n.push(['Bombers home',(all-lost)+' of '+all]);}
    else if(aim==='intercept'){const all=M.raid.length,dn=M.raid.filter(e=>e.dead).length,th=all-dn;i=!th?(M.lostOurs||dead?1:0):M.done&&M.through===0?2:th*3<=all?3:th*3<=all*2?4:th<all?5:6;ok=all>0&&th*3<=all;n.push(['Bombers down',dn+' of '+all]);}
    else{const g=ground.groupState('target');i=!M.reached&&!g.lost?0:g.share>=.75?2:g.share>=.5?3:g.share>=.25?4:g.share>0?5:1;if(pl.type===7&&gs!==OWN.debrief.strike)i=i===3?5:i===5?3:i;   /* the convoy's sentences run light, moderate, heavy */ok=g.share>=.5;n.push(['Targets',g.dead+' of '+g.of+' destroyed'],['Bombs',tl.dropped+' dropped, '+tl.bombHits+' on target']);}
    /* left before the bombers were dealt with or home: the game's own word for a mission given up */
    const quit=!M.done&&!dead&&(aim==='escort'||aim==='intercept')?((DG[15]&&DG[15][0])||'The mission was given up.'):'';if(quit)ok=false;
    if(dead)ok=false;lines.push(quit||S(i));
    if(dead)lines.push(me.p.crashed?'You crashed.':'You were shot down.');
    if(M.after)lines.push('On the day: '+M.after);
    n.unshift(['Kills',kills],['Hits',(me.hits||0)+tl.hits],['Enemy down',down+' of '+foes],['Flight lost',M.lostOurs+' of '+M.ours.length]);
    M.result={grade:i,success:ok,short:ok?'success':dead?'lost':'not a success',lines,numbers:n,time:M.time};
    if(ctx.ui&&ctx.ui.debrief)ctx.ui.debrief(M);}
  M.finish=finish;
  M.end=()=>{ground.clear();fight.onKill=null;if(fight.setGround)fight.setGround(null);};
  M.drop=()=>ground.drop(me);
  return M;}

/* ---------- the page: the hangar's lists, Bomb, Skip and End, the brief and the debrief ---------- */
function install(ui){if(typeof document==='undefined'||!ui||!ui.mission||!root.RabFlyMissionUI)return null;const sel=ui.mission,before=[...sel.options].find(o=>o.value==='free')||null;
  for(const k of KINDS){if([...sel.options].some(o=>o.value===k.id))continue;const o=document.createElement('option');o.value=k.id;o.textContent=k.label;o.title=k.title;sel.insertBefore(o,before);}
  sel.title='What to fly. Hover over a mission for what it asks. Dogfight, free flight, or Free move (no flying and no crashing, to look about and take pictures)';
  const mk=(id,title)=>{const s=document.createElement('select');s.id=id;s.title=title;s.hidden=true;return s;};
  const hist=mk('aoehist','Which historical mission: it sets the aircraft, the day and the place'),tg=mk('aoetarget','What to strike: one the enemy holds, near one of our airfields');
  TARGETS.forEach((x,i)=>{const o=document.createElement('option');o.value=i;o.textContent=x.label;tg.append(o);});sel.after(hist,tg);
  const sync=()=>{hist.hidden=sel.value!=='hist';tg.hidden=sel.value!=='strike';if(ui.onChange)ui.onChange();};sel.addEventListener('change',sync);hist.addEventListener('change',()=>{if(ui.onChange)ui.onChange();});
  const P=root.RabFlyMissionUI.create({flybar:ui.flybar,again:ui.again,back:ui.back,prefix:'aoe',buttons:[{id:'skip',label:'Skip',title:'On to the next waypoint, as the game\'s autopilot did (N); not with the enemy near',key:'KeyN',show:()=>true,act:M=>M.skip()}]});
  return {show:P.show,debrief:P.debrief,hide:P.hide,get briefing(){return P.briefing;},get target(){return +tg.value;},get hist(){return +hist.value;},
    /* the historical missions' own titles, with what each is as the hover text */
    list(data){if(hist.options.length)return;data.histories.forEach((h,i)=>{const m=data.missions[i];if(!m||!m.player)return;const o=document.createElement('option');o.value=i;o.textContent=h.title;o.title=h.what+' ('+m.date+')';hist.append(o);});sync();},
    info(data){const h=data.histories[+hist.value],m=data.missions[+hist.value];return sel.value==='hist'&&h&&m?h.title+' · '+m.date+'\n'+h.what:'';}};}

const api={KINDS,TARGETS,AIM,wants,load,plan,start,install,isBomber,sideOf};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAcesMission=api;
})(typeof window!=='undefined'?window:globalThis);
