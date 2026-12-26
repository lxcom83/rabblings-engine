/* Rabblings Engine: a mission generator for the Great War. Our own code and our own tuning (data/ww1-missiongen.json).
   Pure functions: the same inputs and seed give the same mission, everywhere. It writes a mission in our own format
   (rabblings-mission/1, docs/MISSION-FORMAT.md) on a level with a front (docs/LEVEL-FORMAT.md, levels/front.js), with the
   types each side flew that month (flight/roster.js).

     RabMissionGen.generate(o) -> a mission
       o: {date ('1918-06'), nation ('GB' | 'FR' | 'DE' | 'US' | 'BE'), role ('scout', 'fighter2', 'recon', 'spotting',
           'attack', 'day-bomber', 'night-bomber'), squadron (an id in the roster, optional), type (a roster or planes.js
           id, optional), kind (optional, below), seed, level (the level object), levelPath (the level's file, relative to
           the mission: '../levels/vale.json'), models (optional: the planes.js ids a game can fly and draw; types without one
           are only reported in the brief. Left out, every type is used), tune (optional: our tuning table)}
     RabMissionGen.kinds(o)      the kinds that can be generated for o, with their weights: {kind: weight}
                                 (balloon-defence and intercept only when the foe has, that month, a type the game can
                                 draw to be shot down: with models given, never a mission with no enemy and nothing to win;
                                 asked for all the same, generate makes another kind in its place)
     RabMissionGen.KINDS         every kind: scouts patrol, offensive-patrol, escort, balloon, balloon-defence, intercept;
                                 two-seaters recon, spotting, ground-attack, bombing. With the models of 1917-18 two-seaters
                                 (DFW C.V, R.E.8, Bristol F.2b, flight/planes.js) escorts take drawn two-seaters over, intercepts
                                 meet drawn ones with their rear gunners, and the two-seater kinds are flown in them, from 1917
     RabMissionGen.use(tune)     the tuning table to use (in node data/ww1-missiongen.json is read by itself)
   What it adds to the mission format (all documented in docs/MISSION-FORMAT.md):
     campaign: {date, nation, role, kind, squadron, seed, playerType, front: {sides, points, name}, groups, reported}
       groups: each group of aircraft and where it flies: {id, side, role, type, count, altFt, over ('ours' | 'theirs' | 'line')}
       reported: types in the air that month that a game cannot draw yet (no model): told in the brief, not flown
     units of kind "balloon" (a kite balloon on its winch cable: still, burns when hit with enough rounds, "rounds")
     unit "roster": the roster type's id;  order {do: "bust", units: [...]}: go for those balloons;
     order {do: "escort", unit, slot: {x, y, z}}: the place to keep on the leader (metres right, up and back) */
(function(root){
'use strict';
const MI=()=>root.RabMission||require('./mission.js'),RO=()=>root.RabRoster||require('../flight/roster.js'),FR=()=>root.RabFront||require('./front.js'),LV=()=>root.RabLevel||require('./level.js');
let TUNE=null;
const use=t=>{TUNE=t;return api;};
function tune(o){if(o&&o.tune)return o.tune;if(TUNE)return TUNE;if(typeof require!=='undefined'){try{TUNE=JSON.parse(require('fs').readFileSync(require('path').join(__dirname,'..','data','ww1-missiongen.json'),'utf8'));return TUNE;}catch(e){}}
  throw new Error('RabMissionGen: no tuning table (RabMissionGen.use(data) with data/ww1-missiongen.json).');}
const KINDS={scout:['patrol','offensive-patrol','escort','balloon','balloon-defence','intercept'],'two-seater':['recon','spotting','ground-attack','bombing']};
const NAMES={'patrol':'Line patrol','offensive-patrol':'Offensive patrol','escort':'Escort','balloon':'Balloon attack','balloon-defence':'Balloon defence','intercept':'Intercept',
  'recon':'Reconnaissance','spotting':'Artillery spotting','ground-attack':'Ground attack','bombing':'Bombing raid'};
const FT=.3048;
/* our own seeded random numbers (mulberry32) */
function rng(seed){let a=(seed>>>0)||0x9e3779b9;return ()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
const month=d=>RO().month(d);
const per=(list,n)=>{let b=list[0];for(const x of list)if(month(x.from)<=n)b=x;return b;};
function setup(o){const T=tune(o),R=RO(),n=month(o.date);if(isNaN(n))throw new Error('RabMissionGen: the date should be "yyyy-mm".');
  const sq=o.squadron?R.squadron(o.squadron,o.date):null,nat=(sq&&sq.nation)||o.nation||'GB',side=R.sideOf(nat),foe=side==='red'?'blue':'red';
  const can=t=>!!t&&(o.models?!!t.model&&o.models.includes(t.model):true);
  /* the player's type: the one asked for, the squadron's that month, or one of the nation's in that role */
  let me=null;if(o.type){me=R.at(nat,o.date).find(t=>t.id===o.type||t.model===o.type)||R.type(o.type)||R.data.types.find(t=>t.model===o.type)||null;}
  if(!me&&sq&&sq.type)me=R.type(sq.type);
  if(!me){const all=R.flying(o.date,{nation:nat,role:o.role||'scout'}),fly=all.filter(can);me=(fly.length?fly:all)[0]||R.flying(o.date,{nation:nat})[0];}
  if(!me)throw new Error('RabMissionGen: '+nat+' flew nothing at the front in '+o.date+'.');
  const role=o.role&&R.rolesOf(me).includes(o.role)?o.role:me.role;
  return {T,R,n,nat,side,foe,me,role,sq,can};}
/* the foe's nations that month, weighted: the Germans meet the British and French, and from mid-1918 the Americans */
function foeNations(S){if(S.side==='blue')return [['DE',1]];const w=[['GB',.45],['FR',.4],['BE',.05]];if(S.n>=month('1918-05'))w.push(['US',.15]);return w;}
/* a type of the side in that role: picked from what was really flying that month, the ones a game can draw first */
function pickType(S,r,side,roles,nations,not){const L=[];for(const [nat,w] of nations)for(const role of roles)for(const t of S.R.flying(S.date,{nation:nat,role}))if(!L.some(x=>x.t.id===t.id)&&!(not&&not.length&&t.id===not[0]&&S.R.flying(S.date,{side}).some(o=>o.id!==t.id&&roles.some(q=>S.R.rolesOf(o).includes(q))&&S.can(o))))L.push({t:Object.assign({},t,{nation:nat}),w});
  if(!L.length)return null;const fly=L.filter(x=>S.can(x.t)),pool=fly.length?fly:L,sum=pool.reduce((a,x)=>a+x.w,0);let k=r()*sum;for(const x of pool){k-=x.w;if(k<=0)return x.t;}return pool[pool.length-1].t;}
/* has the foe, that month, a type in one of these roles that the game can draw? (as pickType looks: by the foe's nations) */
function drawable(S,roles){for(const [nat] of foeNations(S))for(const role of roles)if(S.R.flying(S.date,{nation:nat,role}).some(t=>S.can(t)))return true;return false;}
function kinds(o){const S=setup(o);return kindsOf(S,o);}
function kindsOf(S,o){const K=Object.assign({},S.T.kinds[S.role]||S.T.kinds.scout),out={};S.date=o.date;
  for(const [k,w] of Object.entries(K)){const f=S.T.kindsFrom[k];if(f&&S.n<month(f))continue;
    if(k==='escort'){const c=S.R.flying(o.date,{side:S.side}).filter(t=>t.nation&&S.R.sideOf(t.nation)===S.side&&['recon','day-bomber','spotting'].some(x=>S.R.rolesOf(t).includes(x))&&S.can(t));if(!c.length)continue;}
    /* a mission to shoot something down needs something a game can draw to shoot down: the balloon busters are scouts;
       the raiders are two-seaters, or scouts when no two-seater can be drawn */
    if(k==='balloon-defence'&&!drawable(S,['scout']))continue;
    if(k==='intercept'&&!drawable(S,['recon','spotting','day-bomber','scout']))continue;
    out[k]=w;}
  return out;}

/* A mission always has something to win. The kind asked for (or drawn by weight) is made; should it come out with
   nothing to win (the enemy it is about could not be put in the air), another kind is made in its place: the others
   that can be flown that month, the likeliest first, and a line patrol if all else fails. */
function generate(o){o=Object.assign({seed:1},o);const d=make(o);if(d.win.length)return d;
  const K=kindsOf(setup(o),o),rest=Object.keys(K).filter(k=>k!==d.campaign.kind).sort((a,b)=>K[b]-K[a]||(a<b?-1:1));
  for(const k of rest.concat(rest.includes('patrol')||d.campaign.kind==='patrol'?[]:['patrol'])){const e=make(Object.assign({},o,{kind:k}));if(e.win.length)return e;}
  return d;}
function make(o){o=Object.assign({seed:1},o);const S=setup(o),T=S.T,r=rng((o.seed|0)^0x51ed27),L=o.level;S.date=o.date;
  const R=S.R,FRo=FR(),rr=(a,b)=>a+(b-a)*r(),ri=(a,b)=>Math.floor(a+(b-a+1)*r()),chance=p=>r()<p;
  const size=L&&L.land?[L.land.size[0]*L.land.cell,L.land.size[1]*L.land.cell]:[40000,40000],M=1500;
  /* the front that month: the level's own, or a line half-way between the two sides' airfields */
  let F=FRo.level(L,o.date);
  if(!F){const a=(L.places||[]).find(p=>p.runways&&p.side==='blue')||{x:size[0]*.25,y:size[1]*.25},b=(L.places||[]).find(p=>p.runways&&p.side==='red')||{x:size[0]*.75,y:size[1]*.75};
    const mx=(a.x+b.x)/2,my=(a.y+b.y)/2,dx=b.x-a.x,dy=b.y-a.y,k=Math.hypot(dx,dy)||1,ux=-dy/k*30000,uy=dx/k*30000;F={sides:['blue','red'],points:[[mx-ux,my-uy],[mx+ux,my+uy]],name:'The line'};
    if(FRo.sideAt(F,a.x,a.y)!=='blue')F.points.reverse();}
  const clamp=p=>[Math.round(Math.max(M,Math.min(size[0]-M,p[0]))),Math.round(Math.max(M,Math.min(size[1]-M,p[1])))];
  const u0=rr(.3,.7),P=(side,d,du)=>clamp(FRo.across(F,u0+(du||0),side,d));
  const hd=(a,b)=>Math.round((Math.atan2(b[0]-a[0],b[1]-a[1])*180/Math.PI+360)%360);
  /* heights: the type's working band, within what was usual that month */
  const band=per(T.heights,S.n);
  const altOf=(t,lowish)=>{let lo=Math.max(t.alt[0],lowish?t.alt[0]:band.lo),hi=Math.min(t.alt[1],band.hi);if(hi<lo){lo=Math.min(t.alt[0],band.hi);hi=Math.max(lo,Math.min(t.alt[1],band.hi));}return Math.round(rr(lo,hi)/100)*100;};
  const skill=()=>{const s=per(T.skill,S.n).range;return +rr(s[0],s[1]).toFixed(2);};
  const sizeOf=(list)=>{const s=per(list,S.n).size;return ri(s[0],s[1]);};
  const units=[],groups=[],reported=[],objectives=[];
  const typeId=t=>t.model||t.id;
  /* a group of aircraft: one unit for each flight of up to flightMax, the later flights keeping station on the first,
     stacked above and behind it as they flew */
  function group(g){const t=g.type;if(!t)return null;g.altFt=Math.round(g.altFt/100)*100;const info={id:g.id,side:g.side,role:g.role,type:t.id,name:t.short||t.name,nation:t.nation,count:g.count,altFt:g.altFt,over:g.over||'line'};
    if(!S.can(t)){reported.push(info);return null;}
    /* no more in the air than a game can fly at once (tune.maxInAir): the later groups are thinned */
    if(g.side!==S.side||g.id==='charges'){const left=(T.maxInAir||30)-budget.used;if(left<1)return null;if(g.count>left){info.wanted=g.count;g.count=info.count=left;}budget.used+=g.count;}
    groups.push(info);
    const max=T.flightMax||5,n=Math.max(1,g.count),k=Math.ceil(n/max),ids=[],h=g.heading;const a=h*Math.PI/180,fx=Math.sin(a),fy=Math.cos(a),rx=Math.cos(a),ry=-Math.sin(a);
    for(let f=0;f<k;f++){const c=f<k-1?max:n-max*(k-1),id=f?g.id+'-'+String.fromCharCode(97+f):g.id,side=f%2?1:-1,lat=f?side*140*Math.ceil(f/2):0,back=f*150,up=f*90;
      const u={id,side:g.side,kind:'plane',type:typeId(t),roster:t.id,count:c,skill:g.skill==null?skill():g.skill,
        start:{x:Math.round(g.at[0]+rx*lat-fx*back),y:Math.round(g.at[1]+ry*lat-fy*back),alt:Math.round((g.altFt*FT)+up),heading:h,air:true},orders:[]};
      if(f){u.orders.push({do:'escort',unit:g.id,slot:{x:lat,y:up,z:back}});}
      else{if(g.route)u.route=g.route.map(p=>({x:p[0],y:p[1],alt:Math.round((p[2]==null?g.altFt:p[2])*FT)}));for(const x of g.orders||[])u.orders.push(x);}
      if(f&&g.orders)for(const x of g.orders)if(x.do==='intercept'||x.do==='bust')u.orders.push(x);
      units.push(u);ids.push(id);}
    info.units=ids;return ids;}
  const foeN=foeNations(S),ownN=[[S.nat,1]];
  /* the player, and his flight */
  const kindW=kindsOf(S,o),kind=o.kind&&KINDS.scout.concat(KINDS['two-seater']).includes(o.kind)?o.kind:(()=>{const e=Object.entries(kindW);if(!e.length)return 'patrol';let s=e.reduce((a,x)=>a+x[1],0)*r();for(const [k,w] of e){s-=w;if(s<=0)return k;}return e[0][0];})();
  const two=KINDS['two-seater'].includes(kind),lowKind=kind==='ground-attack'||kind==='spotting';
  let myAlt=altOf(S.me,lowKind);if(kind==='balloon'||kind==='balloon-defence')myAlt=Math.max(T.balloons.height[1]+1500,Math.min(myAlt,band.lo+2500));
  const start=P(S.side,kind==='ground-attack'?3000:4500,rr(-.05,.05));
  const myN=two?Math.max(1,sizeOf((T.twoSeaterGroup[S.role]||T.twoSeaterGroup.recon))):sizeOf(T.ownFlight);
  const flights=!two&&(kind==='offensive-patrol'||kind==='escort')?(()=>{const f=per(T.ownFlights,S.n).flights;return ri(f[0],f[1]);})():1;
  const budget={used:myN*flights};
  /* the ways the mission goes, by kind */
  const nightBomb=S.role==='night-bomber';
  let route=[],brief=[],first=null;
  const reach=(id,p,text,after,r0)=>{objectives.push(Object.assign({id,kind:'reach',x:p[0],y:p[1],r:r0||1800,text},after?{after:[after]}:{}));return id;};
  const placesOn=(side,dmin,dmax)=>(L.places||[]).filter(p=>{const d=FRo.depth(F,p.x,p.y)*(side===F.sides[0]?1:-1);return d>=dmin&&d<=dmax;});
  const scoutChance=per(T.scouts,S.n).chance,opChance=Math.min(.95,per(T.enemyPatrols,S.n).chance*((T.patrolLean||{})[foeN[0][0]]||1));
  const foeScouts=(id,at,route,altFt,orders,over,mult)=>{const t=pickType(S,r,S.foe,['scout'],foeN);if(!t)return null;const c=Math.max(1,Math.round(sizeOf(T.scoutGroup)*(mult||1)));
    return group({id,side:S.foe,role:'scout',type:t,count:c,at,altFt,heading:hd(at,route&&route[0]||start),route,orders:orders||[{do:'intercept',sight:T.sight}],over});};
  const above=()=>{const a=per(T.aboveYou,S.n);return chance(a.chance)?ri(a.feet[0],a.feet[1]):-ri(0,800);};
  let charges=null,balloons=[],targetPlace=null;
  switch(kind){
    case 'patrol':{const A=P(S.side,1500,-.16),B=P(S.side,1500,.16);route=[A,B,A];first=A;
      reach('p1',A,'Patrol the line: the first end',null,2000);reach('p2',B,'Patrol the line: the far end','p1',2000);reach('p3',A,'Back along the line','p2',2000);
      brief.push('Patrol our side of the line between the two marked ends, and turn back anything that comes over.');
      if(chance(scoutChance*.8)){const at=P(S.foe,2500,.1);foeScouts('their-patrol',at,[P(S.foe,1200,-.1),P(S.foe,1200,.15)],myAlt+above(),[{do:'patrol',loop:true},{do:'intercept',sight:T.sight}],'line');}
      break;}
    case 'offensive-patrol':{const X=P(S.foe,3000,-.1),Y=P(S.foe,5500,.1),Z=P(S.side,2000,.12);route=[X,Y,Z];first=X;
      reach('x',X,'Cross the lines',null,2000);reach('y',Y,'Sweep deep over their side','x',2000);reach('z',Z,'Come home over our lines','y',2500);
      brief.push('Cross the lines and sweep their side of the front: find their machines and fight them over their own ground.');
      if(chance(Math.min(.98,scoutChance*1.15))){const at=P(S.foe,6500,.15);foeScouts('their-scouts',at,[Y,X,P(S.foe,4000,.2)],myAlt+above(),[{do:'patrol',loop:true},{do:'intercept',sight:T.sight}],'theirs',S.n>=month('1918-03')?1.25:1);}
      break;}
    case 'escort':{/* the two-seaters taken over: what flew that month, drawn ones first, not the player's own type while another will do (a Bristol escorts R.E.8s) */
      const ct=pickType(S,r,S.side,['recon','day-bomber','spotting'],ownN.concat(S.side==='blue'?[['GB',.5],['FR',.5]]:[]),[S.me.id]);
      /* the two-seaters at their own working height, the escort a little above them (tune.escortAbove, feet), as it was flown */
      const Tg=P(S.foe,5500,.05),H=P(S.side,3000,.05),cs=start;const cAlt=altOf(ct||S.me),ab=T.escortAbove||[800,2200];
      myAlt=Math.round(Math.min(S.me.alt[1],cAlt+ri(ab[0],ab[1]))/100)*100;   /* down to them, below its own best height if need be */
      charges=group({id:'charges',side:S.side,role:ct?ct.role:'recon',type:ct,count:sizeOf(T.escorted||T.twoSeaterGroup[ct&&ct.role]||T.twoSeaterGroup.recon),at:[cs[0]+300,cs[1]+300],altFt:cAlt,heading:hd(cs,Tg),route:[Tg,H],orders:[{do:'fly',passive:true}],over:'theirs'});
      route=[Tg,H];first=Tg;
      if(charges){objectives.push({id:'keep',kind:'defend',units:charges.slice(),text:'Keep the '+(ct.short||ct.name)+'s safe'});
        objectives.push({id:'there',kind:'reach',unit:'charges',x:Tg[0],y:Tg[1],r:2000,text:'See them to their target'});
        objectives.push({id:'back',kind:'reach',unit:'charges',x:H[0],y:H[1],r:2500,after:['there'],text:'And back over our lines'});}
      else reach('there',Tg,'Fly the escort\'s route over their side');
      brief.push('Escort our two-seaters over the lines to their target and back. Stay with them: they are the mission, not your score.');
      if(chance(Math.min(.98,scoutChance*1.1))){const at=P(S.foe,7000,.12);foeScouts('their-scouts',at,[Tg,P(S.foe,3000,0)],myAlt+above(),[{do:'intercept',sight:T.sight}],'theirs');}
      break;}
    case 'balloon':{const k=ri(T.balloons.count[0],T.balloons.count[1]);for(let i=0;i<k;i++){const d=rr(T.balloons.behind[0],T.balloons.behind[1]),p=P(S.foe,d,(i-(k-1)/2)*.07);
        const id='balloon-'+(i+1);units.push({id,side:S.foe,kind:'balloon',type:'kite-balloon',count:1,rounds:T.balloons.rounds,start:{x:p[0],y:p[1],alt:Math.round(rr(T.balloons.height[0],T.balloons.height[1])*FT),heading:hd(p,start),air:true}});balloons.push(id);}
      const b0=units.find(u=>u.id===balloons[0]).start,H=P(S.side,2500,0);route=[[b0.x,b0.y,myAlt],H];first=[b0.x,b0.y];
      objectives.push({id:'burn',kind:'destroy',units:balloons.slice(),text:'Burn the '+(k>1?k+' balloons':'balloon')});
      reach('home',H,'Get back over our lines','burn',2500);
      brief.push('Their observation balloon'+(k>1?'s are':' is')+' up behind the lines, watching our trenches for their guns. Go down and burn '+(k>1?'them':'it')+': close in, and keep firing until '+(k>1?'each one burns':'it burns')+'.');
      brief.push('A balloon is a fat, slow target, but its winch can haul it down fast, and the guns round it are waiting.');
      if(chance(scoutChance*.6)){const at=P(S.foe,4500,.1);foeScouts('balloon-guard',at,[[b0.x+1500,b0.y],[b0.x,b0.y+1500],[b0.x-1500,b0.y]],T.balloons.height[1]+ri(500,2500),[{do:'patrol',loop:true},{do:'intercept',sight:T.sight}],'theirs',.6);}
      break;}
    case 'balloon-defence':{const k=ri(1,2);for(let i=0;i<k;i++){const p=P(S.side,rr(T.balloons.behind[0],T.balloons.behind[1]),(i-(k-1)/2)*.08),id='our-balloon-'+(i+1);
        units.push({id,side:S.side,kind:'balloon',type:'kite-balloon',count:1,rounds:T.balloons.rounds,start:{x:p[0],y:p[1],alt:Math.round(rr(T.balloons.height[0],T.balloons.height[1])*FT),heading:0,air:true}});balloons.push(id);}
      const b0=units.find(u=>u.id===balloons[0]).start;route=[[b0.x+800,b0.y+800]];first=route[0];
      const at=P(S.foe,4000,0),ids=foeScouts('busters',at,[[b0.x,b0.y,T.balloons.height[1]+600],P(S.foe,3000,.1)],T.balloons.height[1]+ri(800,2500),[{do:'bust',units:balloons.slice()},{do:'intercept',sight:2500}],'ours',.5);
      if(ids)objectives.push({id:'down',kind:'destroy',units:ids.slice(),text:'Drive off the balloon busters'});
      objectives.push({id:'keep',kind:'defend',units:balloons.slice(),optional:true,text:'Keep our balloon'+(k>1?'s':'')+' up'});
      brief.push('Their scouts are coming over for our observation balloon'+(k>1?'s':'')+'. Stay over '+(k>1?'them':'it')+' and drive them off.');
      break;}
    case 'intercept':{const tw=pickType(S,r,S.foe,['recon','spotting','day-bomber'],foeN);const useTwo=tw&&S.can(tw)&&(!o.models||S.can(tw));
      const A=P(S.foe,3500,.08),Tg=P(S.side,6500,-.05),back=P(S.foe,4000,-.1);let ids=null;
      if(useTwo){ids=group({id:'raiders',side:S.foe,role:tw.role,type:tw,count:sizeOf(T.twoSeaterGroup[tw.role]||T.twoSeaterGroup.recon),at:A,altFt:altOf(tw),heading:hd(A,Tg),route:[Tg,back],orders:[{do:'fly',passive:true}],over:'ours'});
        if(ids&&S.n>=month('1917-03')&&chance(.5))foeScouts('raider-escort',[A[0]+400,A[1]+400],[Tg,back],altOf(tw)+1500,[{do:'escort',unit:'raiders'},{do:'intercept',sight:3000}],'ours',.5);}
      else{if(tw)reported.push({id:'raiders-reported',side:S.foe,role:tw.role,type:tw.id,name:tw.short,nation:tw.nation,count:1,altFt:altOf(tw),over:'ours'});
        ids=foeScouts('raiders',A,[Tg,back],myAlt+above(),[{do:'intercept',sight:T.sight}],'ours');}
      if(ids)objectives.push({id:'down',kind:'destroy',units:ids.slice(),text:'Bring them down over our lines'});
      route=[Tg];first=P(S.side,3000,.0);
      brief.push('Enemy machines are crossing the lines towards our rear. Meet them on our side and bring them down.');
      break;}
    case 'recon':{const X=P(S.foe,4000,-.08),Y=P(S.foe,6500,.08),Z=P(S.side,3000,0);route=[X,Y,Z];first=X;
      reach('x',X,'Photograph the first point',null,1000);reach('y',Y,'Photograph the second point','x',1000);reach('z',Z,'Bring the plates home','y',2500);
      brief.push('Photograph their back areas: fly straight and level over each marked point, then bring the plates home.');
      if(chance(scoutChance)){const at=P(S.foe,7000,.12);foeScouts('their-scouts',at,[Y,X],myAlt+above(),[{do:'intercept',sight:T.sight}],'theirs');}
      break;}
    case 'spotting':{const Sp=P(S.side,1500,0),Tg=P(S.foe,2500,0);route=[Sp];first=Sp;
      reach('station',Sp,'Reach the spotting station',null,1500);objectives.push({id:'shoot',kind:'survive',seconds:480,after:['station'],text:'Range our guns on their battery (eight minutes)'});
      brief.push('Circle over our side near the line and range our batteries on theirs. You are low, slow and busy: watch for their scouts.');
      targetPlace={x:Tg[0],y:Tg[1],what:'their battery'};
      if(chance(Math.min(.95,opChance*1.3))){const at=P(S.foe,3500,-.1);foeScouts('hunters',at,[Sp,P(S.side,2500,.1)],myAlt+ri(1000,3000),[{do:'intercept',sight:T.sight}],'ours',.6);}
      break;}
    case 'ground-attack':{const pl=placesOn(S.foe,800,7000).filter(p=>p.kind!=='airfield')[0];const Tg=pl?[pl.x,pl.y]:P(S.foe,2500,0),H=P(S.side,2500,0);route=[Tg,H];first=Tg;
      if(pl){objectives.push({id:'hit',kind:'destroy-ground',place:pl.id,share:.3,text:'Strafe and bomb '+(pl.name||pl.id)});targetPlace={x:pl.x,y:pl.y,what:pl.name||pl.id};}
      else reach('hit',Tg,'Strafe their trenches at the marked point',null,900);
      reach('home',H,'Get back over our lines','hit',2500);
      brief.push('Go in low over their lines'+(pl?' at '+(pl.name||pl.id):'')+' and strafe and bomb what you find. Stay low: their scouts are above, and the ground fire is everywhere.');
      if(chance(scoutChance*.6)){const at=P(S.foe,5000,.1);foeScouts('their-scouts',at,[Tg],Math.max(band.lo,3000),[{do:'intercept',sight:T.sight}],'theirs',.6);}
      break;}
    case 'bombing':{const pl=placesOn(S.foe,3500,30000).sort((a,b)=>(b.kind==='airfield')-(a.kind==='airfield'))[0];const Tg=pl?[pl.x,pl.y]:P(S.foe,7000,0),H=P(S.side,3000,0);route=[Tg,H];first=Tg;
      if(pl){objectives.push({id:'hit',kind:'destroy-ground',place:pl.id,share:.3,text:'Bomb '+(pl.name||pl.id)});targetPlace={x:pl.x,y:pl.y,what:pl.name||pl.id};}
      else reach('hit',Tg,'Bomb the marked point',null,900);
      reach('home',H,'Get home','hit',2500);
      brief.push((nightBomb?'By night: f':'F')+'ly to '+(pl?(pl.name||pl.id):'the target')+', bomb it, and get home.'+(nightBomb?' Their scouts will hardly find you in the dark; their searchlights and guns will.':''));
      if(chance(scoutChance*(nightBomb?.2:.9))){const at=P(S.foe,8000,.1);foeScouts('their-scouts',at,[Tg],myAlt+above(),[{do:'intercept',sight:T.sight}],'theirs');}
      break;}}
  /* their own offensive patrols over our lines, on any mission: no one is safe behind his own lines */
  if(kind!=='balloon-defence'&&kind!=='intercept'&&chance(opChance)){const at=P(S.foe,3000,-.25),w1=P(S.side,4000,-.12),w2=P(S.side,6000,.08);
    foeScouts('their-op',at,[w1,w2,P(S.foe,2000,.2)],altOf(pickType(S,r,S.foe,['scout'],foeN)||S.me),[{do:'intercept',sight:T.sight}],'ours');}
  /* the player and his flight */
  const st={x:start[0],y:start[1],alt:Math.round(myAlt*FT),heading:hd(start,first||route[0]||[size[0]/2,size[1]/2]),air:true};
  const meU={id:'me',side:S.side,kind:'plane',type:typeId(S.me),roster:S.me.id,start:st};
  const bombs=kind==='bombing'||kind==='ground-attack'?(T.bombs[S.role]||2):0;if(bombs)meU.bombs=bombs;
  units.unshift(meU);
  const myGroup={id:'me',side:S.side,role:S.role,type:S.me.id,name:S.me.short,nation:S.nat,count:myN*flights,altFt:myAlt,over:kind==='patrol'||kind==='balloon-defence'||kind==='spotting'||kind==='intercept'?'ours':'theirs',units:['me']};groups.unshift(myGroup);
  if(myN>1){const w={id:'flight',side:S.side,kind:'plane',type:typeId(S.me),roster:S.me.id,count:Math.min(T.flightMax||5,myN-1),skill:skill(),
      start:{x:st.x-40,y:st.y-60,alt:st.alt-8,heading:st.heading,air:true},orders:[{do:'escort',unit:'me',slot:{x:-45,y:-8,z:38}}]};if(charges)w.orders.push({do:'intercept',sight:3500});units.splice(1,0,w);myGroup.units.push('flight');}
  for(let f=1;f<flights;f++){const id='flight-'+String.fromCharCode(97+f),lat=(f%2?1:-1)*160*Math.ceil(f/2),c=Math.min(T.flightMax||5,myN);
    units.splice(1+f,0,{id,side:S.side,kind:'plane',type:typeId(S.me),roster:S.me.id,count:c,skill:skill(),start:{x:Math.round(st.x+lat),y:st.y-150*f,alt:st.alt+90*f,heading:st.heading,air:true},orders:[{do:'escort',unit:'me',slot:{x:lat,y:90*f,z:150*f}}]});myGroup.units.push(id);}
  if(charges&&!S.can(S.me)){/* nothing: a player in a type with no model is still written, for lists */}
  /* the brief, in our own words */
  const R0=R,dateL=R0.label(o.date),natN=(R0.nation(S.nat)||{}).name||S.nat,foeL=S.side==='red'?'the Allies':'the Germans';
  const tn=(g)=>g.count+' '+g.name+(g.count>1&&!/s$/.test(g.name)?'s':'');
  const sizeWord=(g)=>{const de=g.nation==='DE';return g.count>=12?(de?'a Jagdgeschwader of ':'a wing of '):g.count>=6?(de?'a Jasta of ':'a squadron of '):g.count>=2?'a flight of ':'a lone ';};
  const lines=[dateL+'. '+(S.sq?S.sq.name+', ':'')+natN+(S.sq?'':' ('+((R0.nation(S.nat)||{}).service||'')+')')+'.'];
  if(brief.length>1)lines.push(brief.slice(1).join(' '));
  lines.push('You fly the '+S.me.name+(myN*flights>1?', leading '+(myN*flights-1)+' more':', alone')+', at about '+myAlt.toLocaleString('en-GB')+' ft.'+(bombs?' You carry '+bombs+' bombs.':''));
  const seen=groups.filter(g=>g.side!==S.side);
  if(seen.length)lines.push('Expect '+seen.map(g=>sizeWord(g)+tn(g).replace(/^1 /,'')+' at '+g.altFt.toLocaleString('en-GB')+' ft'+(g.over==='ours'?', over our lines':g.over==='theirs'?' over theirs':'')).join('; ')+'.');
  else if(!reported.length&&kind!=='balloon')lines.push(S.n<month('1916-01')?'Scouts are still few: you may well meet no one. Keep a look-out all the same.':'Nothing reported. Keep a look-out all the same.');
  if(balloons.length&&kind==='balloon')lines.push(balloons.length+' kite balloon'+(balloons.length>1?'s':'')+' at about '+Math.round(units.find(u=>u.id===balloons[0]).start.alt/FT/100)*100+' ft.');
  if(reported.length)lines.push('Also reported (not yet drawn in this game): '+reported.map(g=>tn(g)+' at '+g.altFt.toLocaleString('en-GB')+' ft').join('; ')+'.');
  if(groups.some(g=>g.side!==S.side&&g.over==='ours'))lines.push('Their patrols are coming over our side as well: you are not safe behind your own lines.');
  const real=FRo.lineAt?(()=>{try{return FRo.lineAt(o.date);}catch(e){return null;}})():null;
  if(real)lines.push('At the front: '+real.name+'. '+real.about);
  /* the time and the sky */
  const hour=nightBomb?['20:30','21:00'][ri(0,1)]:['07:30','09:30','11:00','13:30','15:30','17:30'][ri(0,5)],weather=nightBomb||hour==='17:30'?'evening':chance(.3)?'overcast':'clear';
  const win=objectives.filter(x=>!x.optional&&x.kind!=='defend').map(x=>x.id);
  const Mi={format:'rabblings-mission/1',id:'gen-'+o.date+'-'+kind+'-'+(o.seed|0),name:NAMES[kind]+', '+dateL,about:dateL+(S.sq?', '+S.sq.name:'')+', '+natN+'. '+NAMES[kind]+': '+brief[0],level:o.levelPath||'../levels/vale.json',
    era:'ww1',time:hour,weather,sides:[{id:'blue',name:'The Allies'},{id:'red',name:'Germany'}],player:'me',units,objectives,win,
    lose:[{kind:'lost',unit:'me',text:'You were shot down.'}].concat(charges?[{kind:'failed',objective:'keep',text:'The two-seaters were lost.'}]:[]),
    brief:lines.slice(1),
    debrief:{won:[NAMES[kind]+' done. A good show.'],lost:['A bad day over the lines.'],ended:['You came home early.']},
    campaign:{date:o.date,label:dateL,nation:S.nat,side:S.side,role:S.role,kind,squadron:S.sq?S.sq.id:null,squadronName:S.sq?S.sq.name:null,seed:o.seed|0,playerType:S.me.id,flyable:S.can(S.me),
      front:{sides:F.sides,points:F.points.map(p=>[Math.round(p[0]),Math.round(p[1])]),name:F.name||'',from:F.from||null},real:real?{id:real.id,name:real.name}:null,
      groups,reported,target:targetPlace,route:route.map(p=>[Math.round(p[0]),Math.round(p[1])]),heading:lines[0]}};
  return MI().read(Mi);}
const api={generate,kinds,KINDS,NAMES,use,rng};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabMissionGen=api;
})(typeof window!=='undefined'?window:globalThis);
