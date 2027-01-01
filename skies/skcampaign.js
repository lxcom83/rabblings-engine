/* Rabblings Skies: the Great War by the month, in free play. Our own code. In the WW1 era the menu gains a Date (month
   and year) and a Side, the plane list shows only what that side flew that month and we have a model for, and Generate
   makes a quick mission for that date (levels/missiongen.js) on the Vale, whose front moves with the date
   (levels/front.js). The briefing shows the real Western Front that month and the line across the Vale.
   Kite balloons (flight/balloon.js) are spawned here for the missions that have them.
     RabSkiesCampaign.init(RabSkies, {listMissions, about, PAGE, $})   once, from skmain.js
     allowPlane(plane, era)       for the plane list;  about(m)  the menu's preview;  brief(panel, missionData)  the map
     balloon(unit, at, ctx)       a balloon for flight/sortie.js's spawn;  step(dt)  each frame;  clear(scene)
   Nothing here is a career: a generated mission is one flight, added to the mission list. */
(function(root){
'use strict';
const RO=root.RabRoster,FR=root.RabFront,GEN=root.RabMissionGen,PS=root.RabFlyPlanes;
let S=null,H=null,ready=false,level=null,levelUrl='',date='1918-06',nation='',task='',balloons=[],scene=null;
const NAT=[['','Any','Any side: the plane decides'],['GB','Britain','The RFC and RNAS, from April 1918 the RAF'],['FR','France','The Aviation Militaire'],['DE','Germany','The Luftstreitkräfte'],['US','USA','The US Air Service, from spring 1918'],['BE','Belgium','The Aviation Militaire Belge']];
const TASKS=[['','Any','Any task that suits the plane and the date'],['patrol','Patrol','A line patrol on our side of the front'],['offensive-patrol','Offensive','An offensive patrol over their side'],['escort','Escort','Take two-seaters over and back'],
  ['balloon','Balloon','Burn their observation balloons'],['balloon-defence','Defence','Guard our balloons from their scouts'],['intercept','Intercept','Bring down raiders over our lines']];
const opt=(s,v,t,h)=>{const o=document.createElement('option');o.value=v;o.textContent=t;if(h)o.title=h;s.append(o);};
function init(skies,hooks){S=skies;H=hooks;const $=H.$;
  if(!RO||!FR||!GEN)return;
  /* the menu's rows: Date (month, year), then Side, Task and Generate; each a word or two, the help in the hover */
  const ms=$('campmonth'),ys=$('campyear'),ns=$('campside'),ts=$('camptask');
  RO.MONTHS.forEach((m,i)=>opt(ms,String(i+1).padStart(2,'0'),m.slice(0,3),m));for(const y of [1915,1916,1917,1918])opt(ys,String(y),String(y));
  for(const [v,t,h] of NAT)opt(ns,v,t,h);for(const [v,t,h] of TASKS)opt(ts,v,t,h);
  /* the Date and Side rows are for free play: changing them while a generated mission is shown goes back to the free flight */
  const back=()=>{const ms=S.missions,cur=ms[+$('mission').value];if(isGen(cur)){const k=ms.findIndex(m=>m.free&&m.data.chooseEra);if(k>=0)$('mission').value=String(k);}};
  const set=()=>{back();let y=+ys.value,m=+ms.value;let n=RO.month(y+'-'+m);n=Math.max(RO.month('1915-06'),Math.min(RO.month('1918-11'),n));date=RO.ym(n);ms.value=date.slice(5);ys.value=date.slice(0,4);H.about(true);};
  ms.value=date.slice(5);ys.value=date.slice(0,4);ms.onchange=ys.onchange=set;ns.onchange=()=>{back();nation=ns.value;H.about(true);};ts.onchange=()=>{task=ts.value;};
  $('gen').onclick=()=>generate();
  Promise.all([fetch(new URL('../data/ww1-roster.json',H.PAGE)).then(r=>r.json()),fetch(new URL('../data/ww1-front.json',H.PAGE)).then(r=>r.json()),fetch(new URL('../data/ww1-missiongen.json',H.PAGE)).then(r=>r.json())])
    .then(([a,b,c])=>{RO.use(a);FR.use(b);GEN.use(c);ready=true;H.about(true);}).catch(e=>{console.error(e);});}
/* the types of that month with a model of ours, of the side chosen */
function flyingNow(){if(!ready)return null;return RO.at(nation||null,date).filter(t=>t.model);}
function allowPlane(p,era){if(era!=='ww1'||!ready)return true;const L=flyingNow();return L.some(t=>t.model===p.id);}
const isGen=m=>!!(m&&m.data&&m.data.campaign);
function about(m){if(!H)return;const $=H.$,e=m&&(m.data.era||'ww2'),ww1=!!m&&((m.data.chooseEra&&S.era==='ww1')||e==='ww1'&&!m.data.chooseEra);
  $('camprow').hidden=$('camprow2').hidden=!(ww1&&ready);
  const fly=$('fly');const c=isGen(m)?m.data.campaign:null;fly.disabled=!!(c&&!c.flyable);fly.title=c&&!c.flyable?'No model of the '+(RO.type(c.playerType)||{}).name+' yet: it can be briefed, not flown':'Fly the mission (Enter)';
  if(c){const ty=RO.type(c.playerType);$('about').textContent=m.data.about+' You fly the '+(ty?ty.name:c.playerType)+(c.flyable?'.':' (we have no model of it yet: it can be briefed, not flown).');}
  const box=$('campmap');box.innerHTML='';box.hidden=!c;if(c)drawMaps(box,m.data,false);
  /* a side with nothing at all at the front that month (the USA before spring 1918) cannot even be briefed: said shortly, and neither Fly nor Generate is offered */
  const none=ww1&&ready&&!c?absent():'',gen=$('gen');gen.disabled=!!none;gen.title=none||GEN_TITLE;
  if(ww1&&ready&&!c){const L=flyingNow();if(!L.length){if(none)$('about').textContent=none;else $('about').textContent+=' Nothing we have a model of was at the front that month: Generate still briefs a mission.';if(m.free){fly.disabled=true;fly.title=none||'None of our planes flew that month: pick a later date';}}}}
const GEN_TITLE='Make a quick mission for that month, added to the mission list';
/* '' or, in plain words, that the side chosen had nothing at the front in the month chosen */
function absent(nat){const k=nat||nation;if(!k||RO.at(k,date).length)return '';const N=RO.nation(k),name=N&&N.name||k;return (/^(USA|US)$/.test(name)?'The ':'')+name+' had nothing at the front in '+RO.label(date)+'. Pick a later date or another side.';}
async function levelFor(){const u=new URL('levels/vale.json',H.PAGE).href;if(level&&levelUrl===u)return level;level=RabLevel.parse(await (await fetch(u)).text());levelUrl=u;return level;}
async function generate(over){const $=H.$;if(!ready)return;try{const L=await levelFor(),pl=$('plane').value,plane=PS.get(pl);
    /* the player's nation: the one chosen, or the first that flew this plane that month */
    const ty=RO.at(nation||null,date).find(t=>t.model===pl)||null,nat=nation||(ty&&ty.nation)||(plane&&plane.side==='red'?'DE':'GB');
    {const none=absent(nat);if(none){if(H.say)H.say(none);return;}}
    const sq=RO.squadrons(nat,date).find(s=>{const t=RO.type(s.type);return t&&ty&&t.id===ty.id;});
    const models=PS.list.map(p=>p.id),seed=(Date.now()%100000)|0;
    const o={date,nation:nat,type:ty?ty.id:undefined,role:ty?ty.role:'scout',squadron:sq?sq.id:undefined,seed,level:L,levelPath:'../levels/vale.json',models};
    const K=GEN.kinds(o);if(task&&K[task]!=null)o.kind=task;else if(task)H.say&&H.say('That task cannot be flown with what was at the front that month: another was chosen.');
    if(over)Object.assign(o,over);const d=GEN.generate(o);return addMission(d);}
  catch(e){console.error(e);if(H.say)H.say('That mission could not be made'+(/flew nothing at the front/.test(e.message)?': nothing of that side was at the front that month.':'. Try another date, side or task.'));}}   /* never the generator's own words for a programmer */
function addMission(d){const ms=S.missions;ms.push({data:d,base:new URL('missions/generated.json',H.PAGE).href,free:false,generated:true});H.listMissions();H.$('mission').value=String(ms.length-1);H.about();return ms.length-1;}

/* ---------- the maps: the real front that month, and the Vale ---------- */
const CITIES=[['Paris',48.86,2.35],['Amiens',49.89,2.30],['Arras',50.29,2.78],['Ypres',50.85,2.88],['Lille',50.63,3.06],['Mons',50.45,3.95],['Reims',49.26,4.03],['Verdun',49.16,5.38],['Sedan',49.70,4.94],['Nancy',48.69,6.18],['Metz',49.12,6.18]];
function realMap(cv,date){const g=cv.getContext('2d'),W=cv.width,Hh=cv.height,lat0=47.3,lat1=51.4,lon0=1.9,lon1=7.7,k=Math.cos(49.5*Math.PI/180);
  const sx=W/((lon1-lon0)*k),sy=Hh/(lat1-lat0),s=Math.min(sx,sy),P=(la,lo)=>[(lo-lon0)*k*s,(lat1-la)*s];
  g.fillStyle='#1b2026';g.fillRect(0,0,W,Hh);g.fillStyle='#22303c';g.beginPath();g.moveTo(0,0);g.lineTo(P(51.1,2.55)[0],0);g.lineTo(...P(51.1,2.55));g.lineTo(...P(51.4,3.5));g.lineTo(P(51.4,3.5)[0],0);g.closePath();g.fill();   /* the sea, roughly */
  g.font='10px system-ui';g.fillStyle='#6f8aa0';g.fillText('North Sea',4,12);
  const draw=(pts,st,w,dash)=>{g.strokeStyle=st;g.lineWidth=w;g.setLineDash(dash||[]);g.beginPath();pts.forEach((p,i)=>{const q=P(p[0],p[1]);i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]);});g.stroke();g.setLineDash([]);};
  draw(FR.data.lines[0].points,'#6b5a48',1,[3,3]);const L=FR.lineAt(date);draw(L.points,'#e0b050',2.5);
  for(const [n,la,lo] of CITIES){const q=P(la,lo);g.fillStyle='#9aa4ad';g.fillRect(q[0]-1.5,q[1]-1.5,3,3);g.fillText(n,q[0]+3,q[1]+3);}
  for(const a of FR.aerodromes(date)){const q=P(a.at[0],a.at[1]);g.fillStyle=a.side==='red'?'#e26a5a':'#6aa0e2';g.beginPath();g.arc(q[0],q[1],2.6,0,6.3);g.fill();}
  g.fillStyle='#e0b050';g.font='bold 11px system-ui';g.fillText(L.name,4,Hh-6);}
function valeMap(cv,d,L){const g=cv.getContext('2d'),W=cv.width,c=d.campaign,size=L?L.land.size[0]*L.land.cell:40000,s=W/size,P=(x,y)=>[x*s,W-y*s];
  const F={sides:c.front.sides,points:c.front.points};
  /* each side's ground, tinted */
  for(let j=0;j<W;j+=4)for(let i=0;i<W;i+=4){const x=(i+2)/s,y=(W-j-2)/s,side=FR.sideAt(F,x,y);g.fillStyle=side==='red'?'#3a2626':'#22303c';g.fillRect(i,j,4,4);}
  if(L){g.strokeStyle='#4d6a86';g.lineWidth=2;for(const l of L.lines.filter(l=>l.kind==='river')){g.beginPath();l.points.forEach((p,i)=>{const q=P(p[0],p[1]);i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]);});g.stroke();}
    g.font='10px system-ui';for(const p of L.places){if(p.kind!=='airfield'&&p.kind!=='town')continue;const q=P(p.x,p.y);g.fillStyle=p.kind==='airfield'?(p.side==='red'?'#e26a5a':'#6aa0e2'):'#b8b0a0';
      if(p.kind==='airfield')g.fillRect(q[0]-4,q[1]-4,8,8);else g.fillRect(q[0]-2,q[1]-2,4,4);g.fillText(p.name||p.id,q[0]+5,q[1]+4);}}
  /* the line: as dug in at first, faint, and where it stands this month */
  if(L&&L.front){const F0=FR.level(L,'1915-01');g.strokeStyle='#6b5a48';g.setLineDash([3,3]);g.lineWidth=1;g.beginPath();F0.points.forEach((p,i)=>{const q=P(p[0],p[1]);i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]);});g.stroke();g.setLineDash([]);}
  g.strokeStyle='#e0b050';g.lineWidth=3;g.beginPath();F.points.forEach((p,i)=>{const q=P(p[0],p[1]);i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]);});g.stroke();
  /* the route, the units */
  const me=d.units.find(u=>u.id===d.player),st=me.start;g.strokeStyle='#e8e8e8';g.lineWidth=1.5;g.setLineDash([5,4]);g.beginPath();let q=P(st.x,st.y);g.moveTo(q[0],q[1]);for(const p of c.route){q=P(p[0],p[1]);g.lineTo(q[0],q[1]);}g.stroke();g.setLineDash([]);
  for(const u of d.units){if(u.orders&&u.orders.some(o=>o.do==='escort'))continue;q=P(u.start.x,u.start.y);
    if(u.kind==='balloon'){g.fillStyle=u.side==='red'?'#e26a5a':'#6aa0e2';g.beginPath();g.ellipse(q[0],q[1],5,3,0,0,6.3);g.fill();continue;}
    const grp=c.groups.find(x=>x.units&&x.units.includes(u.id));const a=(u.start.heading||0)*Math.PI/180;g.fillStyle=u.id==='me'?'#ffffff':u.side===c.side?'#9cc4ff':'#ff8a7a';
    g.beginPath();g.moveTo(q[0]+Math.sin(a)*7,q[1]-Math.cos(a)*7);g.lineTo(q[0]+Math.sin(a+2.5)*5,q[1]-Math.cos(a+2.5)*5);g.lineTo(q[0]+Math.sin(a-2.5)*5,q[1]-Math.cos(a-2.5)*5);g.fill();
    if(grp&&grp.count>1){g.font='bold 10px system-ui';g.fillText(String(grp.count),q[0]+7,q[1]-4);}}
  if(c.target){q=P(c.target.x,c.target.y);g.strokeStyle='#ffd866';g.lineWidth=2;g.beginPath();g.moveTo(q[0]-5,q[1]-5);g.lineTo(q[0]+5,q[1]+5);g.moveTo(q[0]+5,q[1]-5);g.lineTo(q[0]-5,q[1]+5);g.stroke();}
  g.fillStyle='#e0b050';g.font='bold 11px system-ui';g.fillText(c.front.name||'The line',4,W-6);}
function drawMaps(box,d,big){const n=big?230:200;box.innerHTML='';box.style.cssText='display:flex;gap:8px;flex-wrap:wrap;margin:6px 0';
  const a=document.createElement('canvas');a.width=n;a.height=n;a.title='The Western Front in '+d.campaign.label+': gold is the line that month, the dashes the line of 1915; dots are aerodromes in use (blue Allied, red German)';
  const b=document.createElement('canvas');b.width=n;b.height=n;b.title='The Vale: our side blue, theirs red, the line gold (dashed: where it was dug in at first). White is you and your route, pale blue our machines, red theirs, ovals balloons, the cross a target';
  for(const c of [a,b]){c.style.cssText='width:'+n+'px;height:'+n+'px;border:1px solid #444;border-radius:4px;max-width:44vw;max-height:44vw';box.append(c);}
  try{realMap(a,d.campaign.date);}catch(e){console.warn(e);}
  levelFor().then(L=>valeMap(b,d,L)).catch(()=>valeMap(b,d,null));}
function brief(panel,d){if(!panel||!d||!d.campaign)return;const box=document.createElement('div');box.id='skbriefmap';const h=panel.querySelector('h3');if(h)h.after(box);else panel.prepend(box);drawMaps(box,d,true);}

/* ---------- balloons in the flight ---------- */
function balloon(u,at,ctx){scene=ctx.scene;const e=RabFlyBalloon.add(ctx.THREE,ctx.scene,ctx.fight,{pos:at.pos,quat:at.quat,side:u.side,rounds:u.rounds,name:'Kite balloon',heightAt:ctx.heightAt});balloons.push(e);return e;}
function step(dt){if(balloons.length)RabFlyBalloon.update(balloons,dt);}
function clear(sc){RabFlyBalloon.remove(sc||scene,balloons);balloons=[];}
const api={init,allowPlane,about,brief,balloon,step,clear,generate,addMission,drawMaps,get date(){return date;},set date(v){date=v;if(H){H.$('campmonth').value=v.slice(5);H.$('campyear').value=v.slice(0,4);H.about(true);}},
  get nation(){return nation;},set nation(v){nation=v||'';if(H){H.$('campside').value=nation;H.about(true);}},set task(v){task=v||'';if(H)H.$('camptask').value=task;},get ready(){return ready;},levelFor};
root.RabSkiesCampaign=api;
})(window);
