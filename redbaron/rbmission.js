/* Rabblings Engine: Red Baron 3D, missions. Our own code; the squadrons, dates, aces, front line, object strengths and the
   debrief's words are the game's own, read from the player's files (redbaron/rbcampaign.js, FORMATS.md).

     RabRBMission.KINDS                      the missions offered: patrol, intercept, escort, balloons, ground attack
     RabRBMission.install(ui)                 adds them to the hangar's mission list, with the target list, Bomb and End
                                              buttons, and the brief and debrief panels (ui: {bar, flybar, mission})
     RabRBMission.wants(value)                is this one of ours
     RabRBMission.load(get, files)            the campaign data from the player's files (get(name) -> bytes or null)
     RabRBMission.start(ctx) -> mission       sets the mission up in the air; mission.step(dt), line(), over, finish(),
                                              result (the debrief), end()
   ctx: {THREE, scene, world, fight, me (the player's entry in the fight), myId, side, map (0 to 4), kind, target, data,
         foes, foePlane, wingmen (optional: how many enemy fighters, their plane, how many fly with him: a single mission's),
         career (optional: {day, squadron}, the career's own date and squadron, redbaron/rbcareer.js),
         spawn(planeId, opts) -> fight entry, names, specs, has(planeId), rnd (optional, for tests), ui (optional),
         skillRules (optional: skill.yaml as read, redbaron/rbskill.js) and slider (the Enemy AI setting, 0 to 1): with them
         every computer pilot is made by the game's own rules (a generic one at his squadron's quality, an ace from his
         file) and fights by them; without, by the one skill figure ctx.skill}
   Nothing of the page is needed to run a mission: tests/redbaron.js flies each one headless. */
(function(root){
'use strict';
const C=root.RabRBCampaign||(typeof require!=='undefined'?require('./rbcampaign.js'):null);
const FM=root.RabFlyMission||(typeof require!=='undefined'?require('../flight/mission.js'):null);
const R=root.RabRB||(typeof require!=='undefined'?require('./rbfiles.js'):null);
const SKL=()=>root.RabRBSkill||(typeof require!=='undefined'?require('./rbskill.js'):null);
const SG=()=>root.RabRBSingle||(typeof require!=='undefined'?require('./rbsingle.js'):null);
const MU=26.2;   /* the maps' units to the metre (rbfly.js UNIT): a single mission's places are in them */
/* a computer pilot by the game's rules (skill.yaml): an ace from his file, else a generic one at a level; the fight's
   options for him (flight/fight.js addPlane: skill, skills, panic, persist). null without the rules. */
function crew(ctx,o,rnd){const SR=ctx.skillRules,K=SR&&SKL();if(!K)return null;const s=K.slider(SR,ctx.slider!=null?ctx.slider:ctx.foe);
  const sk=o.ace?K.ace(SR,o.ace.skills,s):K.generic(SR,o.level==null?K.level(SR,'random',rnd):o.level,s,rnd);return Object.assign(K.fight(SR,sk,s,rnd),{pilotSkills:sk});}
/* the game's own mission types (briefstr.dat 300 to 313) that we fly, with our short names */
const KINDS=[
  {id:'patrol',label:'Patrol',game:312,title:'Offensive patrol: fly along the front through the waypoints with your flight and take on any enemy you meet'},
  {id:'intercept',label:'Intercept',game:305,title:'Barrage patrol: enemy two-seaters are crossing the lines to look at our side; bring them down before they get home'},
  {id:'escort',label:'Escort',game:307,title:'Escort: take our two-seaters to their target over the lines and bring them back'},
  {id:'balloon',label:'Balloons',game:306,title:'Balloon attack: burn the enemy\'s observation balloon behind his lines'},
  {id:'ground',label:'Ground attack',game:302,title:'Attack: bomb and strafe a target behind the enemy\'s lines (B or the Bomb button drops a bomb)'}];
const TARGETS=[{kind:3,label:'Rail yard'},{kind:4,label:'Bridge'},{kind:5,label:'Factory'},{kind:0,label:'Aerodrome'},{kind:2,label:'Supply dump'}];
const wants=v=>KINDS.some(k=>k.id===v);
/* (ours) how many fly with him on a mission of ours or the career's: the flight and the briefing board both go by it */
const wingmenFor=kind=>kind==='balloon'||kind==='intercept'?1:2;
/* our own words where the game's strings are not to hand */
const OWN={1:'The mission was',2:'a failure.',3:'not much use.',4:'inconclusive.',5:'a success.',6:'a good success.',7:'an outstanding success.',
  16:'Losses in your flight were',19:'light.',21:'moderate.',23:'heavy.',25:'Your flight came through without loss.',18:'Losses among the two-seaters were',27:'Every two-seater came home.',
  28:'The target',29:'The balloon',33:'was destroyed.',34:'was badly damaged.',35:'was slightly damaged.',36:'was not damaged.',38:'You dealt',39:'the enemy heavy losses.',42:'the enemy some losses.',40:'the enemy light losses.',41:'the enemy no real losses.',
  200:'aerodrome',203:'rail yard',204:'bridge',205:'factory',202:'supply dump',210:'balloon'};

/* a mission of the game's own: which of ours plays its type (briefstr.dat 300 + type), for what is to be done and how it is
   judged here (ours: the program's own judging is by its rating tables, RATE below, which the career reads) */
function fileKind(F,FT,data,mySide){const t=FT.type;if(t===6)return 'balloon';if(t===7)return 'escort';if(t===0||t===2)return 'ground';
  if(t===4||t===8||t===9){const sq=id=>data.squadrons.find(s=>s.id===id);return F.mis.flights.some(f=>{const s=sq(f.squadron),side=s?s.side:(f.planes[0]<19?'german':'allied');return side!==mySide&&f.role!==1;})?'intercept':'patrol';}
  return 'patrol';}
/* the program's rating table for each mission type (0x46c280; FORMATS.md, "The career"): none for bombing, reconnaissance
   and artillery spotting */
const RATE={2:'attack',6:'attack',4:'defence',8:'defence',9:'defence',5:'patrol',12:'patrol',13:'patrol',7:'escort',10:'support',11:'support'};

/* ---------- the campaign data, read once per set of files ---------- */
let cache=null;
async function load(get,files){if(cache&&cache.files===files)return cache.data;const bytes=async n=>{try{return await get(n);}catch(e){return null;}};
  const d={squadrons:[],pilots:[],objects:null,strings:new Map(),briefs:new Map(),divisions:[],offensives:[],service:[]};
  const sq=await bytes('SQUADRON.DAT');if(sq)d.squadrons=C.squadrons(sq);const pi=await bytes('PILOTS.DAT');if(pi)d.pilots=C.pilots(pi);const ob=await bytes('OBJDAT.DAT');if(ob)d.objects=C.objects(ob);
  const sh=await bytes('RBSHELL.VOL');let shell=null;if(sh&&R)try{shell=R.vol(sh);}catch(e){}
  if(shell){if(shell.has('mission.dat'))d.strings=C.strings(shell.get('mission.dat'));if(shell.has('briefstr.dat'))d.briefs=C.strings(shell.get('briefstr.dat'));
    for(const n of ['alliedac.dat','germanac.dat'])if(shell.has(n))d.service.push(...C.service(shell.get(n)));
    /* fnames0..3.txt and lnames0..3.txt: the first and last names the game gives its own pilots, by nation */
    const lines=b=>String.fromCharCode(...b).split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
    d.names=[0,1,2,3].map(i=>shell.has('fnames'+i+'.txt')&&shell.has('lnames'+i+'.txt')?{first:lines(shell.get('fnames'+i+'.txt')),last:lines(shell.get('lnames'+i+'.txt'))}:null);}
  /* the game's formations (FORMATNS.DAT, in the Data folder) and its rating tables and debrief's words (rbshell.vol): rbsim.js */
  {const RS=root.RabRBSim||(typeof require!=='undefined'?require('./rbsim.js'):null),fo=await bytes('FORMATNS.DAT');if(RS&&fo)try{d.formations=RS.formations(fo);}catch(e){d.formations=null;}
   if(RS&&shell){d.ratings=RS.ratings(n=>shell.has(n)?shell.get(n):null);if(shell.has('debrfstr.dat'))d.debrief=C.strings(shell.get('debrfstr.dat'));}}
  if(R&&files.has('aerolane.dat'))try{d.lanes=R.lanes(files.get('aerolane.dat'));}catch(e){d.lanes=null;}   /* where planes stand and touch down on each field */
  for(let k=0;k<5;k++){d.divisions[k]=files.has('brigade'+k+'.dat')?C.divisions(files.get('brigade'+k+'.dat')):[];}
  if(files.has('offense.dat'))d.offensives=C.offensives(files.get('offense.dat'));
  cache={files,data:d};return d;}

/* ---------- small helpers ---------- */
const V=(T,x,y,z)=>new T.Vector3(x,y,z);
/* where a point lies from the plane, in a HUD's words: the flight games' shared ones (flight/mission.js) */
const bearing=FM.bearing,turnWords=FM.turnWords,km=FM.km;

function start(ctx){const T=ctx.THREE,scene=ctx.scene,world=ctx.world,fight=ctx.fight,me=ctx.me,rnd=ctx.rnd||Math.random,data=ctx.data||{squadrons:[],pilots:[],strings:new Map(),briefs:new Map(),divisions:[],ids:[],service:[]};
  const k=ctx.map|0,t=world.t,hAt=t.heightAt,marks=world.marks,mySide=ctx.side,foeSide=mySide==='german'?'allied':'german',size=t.size||[1e9,1e9];
  const S=(id)=>data.strings.get(id)||OWN[id]||'';
  const inMap=(p,m)=>p&&p[0]>(m||0)&&p[0]<size[0]-(m||0)&&p[1]<-(m||0)&&p[1]>-size[1]+(m||0);
  const pick=a=>a[Math.floor(rnd()*a.length)];
  const choose=(list,score)=>{const l=list.map(x=>({x,s:score(x)})).sort((a,b)=>a.s-b.s),b=l.length?l[0].s:0,near=l.filter(y=>y.s<=b+1500).slice(0,3);return near.length?pick(near).x:null;};
  /* ----- the front: the divisions holding it (brigadeN.dat), or the landmarks' sides on the island ----- */
  let held=(data.divisions[k]||[]).map(d=>({side:d.side,name:d.name,nation:d.nation,p:t.place(d.lat,d.lon)})).filter(d=>inMap(d.p));
  if(held.length<4)held=marks.map(m=>({side:m.side,p:t.place(m.lat,m.lon)})).filter(d=>inMap(d.p));
  const sideAt=(x,z)=>{let b=null,bd=1e18;for(const d of held){const q=(d.p[0]-x)**2+(d.p[1]-z)**2;if(q<bd){bd=q;b=d;}}return b?b.side:mySide;};
  const front=[];for(const a of held){if(a.side!=='german')continue;let b=null,bd=1e18;for(const c of held){if(c.side==='german')continue;const q=(a.p[0]-c.p[0])**2+(a.p[1]-c.p[1])**2;if(q<bd){bd=q;b=c;}}if(b&&bd<2.5e8)front.push([(a.p[0]+b.p[0])/2,(a.p[1]+b.p[1])/2]);}
  if(!front.length)front.push(t.centre);
  const toFront=(x,z)=>{let bd=1e18,b=front[0];for(const f of front){const q=(f[0]-x)**2+(f[1]-z)**2;if(q<bd){bd=q;b=f;}}return {d:Math.sqrt(bd),p:b};};
  /* a step from a front point into one side: towards that side's nearest division, so far */
  const into=(f,side,dist)=>{let b=null,bd=1e18;for(const d of held){if(d.side!==side)continue;const q=(d.p[0]-f[0])**2+(d.p[1]-f[1])**2;if(q<bd){bd=q;b=d;}}
    let dx=b?b.p[0]-f[0]:0,dz=b?b.p[1]-f[1]:1;const L=Math.hypot(dx,dz)||1;return [f[0]+dx/L*dist,f[1]+dz/L*dist];};
  /* where to start for an objective at p: back through its front point f and on, so far, into our side */
  const behind=(p,f,dist,side)=>{side=side||mySide;const dx=f[0]-p[0],dz=f[1]-p[1],L=Math.hypot(dx,dz);if(L<200)return into(f,side,dist);const q=[f[0]+dx/L*dist,f[1]+dz/L*dist];return sideAt(q[0],q[1])===side?q:into(f,side,dist);};
  const air=(p,agl)=>V(T,p[0],hAt(p[0],p[1])+agl,p[1]);
  const facing=(from,to)=>new T.Quaternion().setFromAxisAngle(V(T,0,1,0),Math.atan2(-(to[0]-from[0]),-(to[1]-from[1])));
  /* ----- the date, the squadron and the planes: from SQUADRON.DAT, where the game keeps who flew what, from where, when ----- */
  const aeros=new Map();marks.forEach((m,i)=>{if(m.kindNo===0)aeros.set(m.id,{m,i,p:t.place(m.lat,m.lon,true)});});   /* an aerodrome's id is the one SQUADRON.DAT names */
  const roleOf=new Map();for(const sq of data.squadrons)for(const p of sq.planes){const r=roleOf.get(p.plane)||{fighter:0,two:0};if(sq.role==='fighter')r.fighter++;else r.two++;roleOf.set(p.plane,r);}
  const isFighter=id=>{const r=roleOf.get(id);return r?r.fighter>=r.two:!!(ctx.specs[id]&&ctx.specs[id].top>105);};
  const flyable=id=>id!==17&&id!==18&&id!==41&&ctx.has(id)&&ctx.specs[id]&&ctx.specs[id].top>60;
  let mine=null;
  /* a mission of the game's own (ctx.file: RabRBSingle.read): its squadron and its day */
  const FILE=ctx.file&&ctx.file.mis&&ctx.file.dat?ctx.file:null,FT=FILE?SG().playerFlight(FILE.mis):null,MIS0=()=>FILE.mis;
  if(FILE&&!FT)throw new Error('This mission names no flight of the player\'s.');
  if(FILE){const sq=data.squadrons.find(x=>x.id===FT.squadron),d=C.fromJulian(FILE.dat.day),b=sq&&C.baseOn(sq,d),a=b!=null&&aeros.get(b);mine=sq?{sq,day:d,aero:a||null}:null;}
  /* a career's mission (redbaron/rbcareer.js): its own squadron, date and aerodrome */
  if(!mine&&ctx.career){const sq=data.squadrons.find(x=>x.id===ctx.career.squadron),b=sq&&C.baseOn(sq,ctx.career.day),a=b!=null&&aeros.get(b);if(sq&&a&&inMap(a.p,200))mine={sq,day:ctx.career.day,aero:a};}
  if(!mine&&!FILE){const c=[];for(const sq of data.squadrons){if(sq.side!==mySide)continue;for(const sp of sq.planes){if(sp.plane!==ctx.myId)continue;for(let d=sp.from;d<=Math.min(sp.to,C.day(1918,11,11));d+=10){const b=C.baseOn(sq,d),a=b!=null&&aeros.get(b);if(a&&inMap(a.p,500))c.push({sq,day:d,aero:a});}}}
    if(c.length)mine=pick(c);}
  let day=FILE?C.fromJulian(FILE.dat.day):mine?mine.day:ctx.career?ctx.career.day:null;
  if(day==null){const sv=data.service.filter(s=>s.plane===ctx.myId);day=sv.length?Math.round((sv[0].from+sv[0].to)/2):C.day(1917,6,1);}
  const here=data.squadrons.length?C.at({squadrons:data.squadrons,aerodromes:new Map([...aeros].map(([id,a])=>[id,a.m]))},day):[];
  const planesOf=(side,fighters)=>{const s=new Set();for(const x of here){if(x.sq.side!==side||(x.sq.role==='fighter')!==fighters)continue;for(const p of x.planes)if(flyable(p))s.add(p);}
    if(!s.size)for(const x of data.squadrons){if(x.side!==side||(x.role==='fighter')!==fighters)continue;for(const p of C.planesOn(x,day))if(flyable(p))s.add(p);}
    if(!s.size)for(let id=0;id<42;id++)if(flyable(id)&&(id<19?'german':'allied')===side&&isFighter(id)===fighters)s.add(id);
    return [...s];};
  const foeFighters=planesOf(foeSide,true),foeTwo=planesOf(foeSide,false),ourTwo=planesOf(mySide,false);
  const foeSq=here.filter(x=>x.sq.side===foeSide&&x.sq.role==='fighter');
  /* an ace of the other side flying from this map that day leads their flight (PILOTS.DAT) */
  const postedOn=(pl,d)=>{let p=null;for(const q of pl.postings)if(q.day<=d&&(!p||q.day>=p.day))p=q;return p&&p.squadron;};
  const aces=data.pilots.filter(pl=>pl.side===foeSide&&foeSq.some(x=>x.sq.id===postedOn(pl,day)));
  const ourAces=mine?data.pilots.filter(pl=>pl.side===mySide&&postedOn(pl,day)===mine.sq.id):[];
  /* ----- the mission ----- */
  const kind=FILE?fileKind(FILE,FT,data,mySide):ctx.kind,K=KINDS.find(x=>x.id===kind)||KINDS[0];const M={kind,mySide,sideAt,label:K.label,game:FILE?(data.briefs.get(300+FT.type)||K.label.toLowerCase()):ctx.data&&data.briefs.get(K.game)||K.label.toLowerCase(),day,date:C.dateText(day),squadron:mine?mine.sq.name:'',base:FILE&&FILE.base||(mine&&mine.aero?mine.aero.m.name:''),
    over:false,done:false,result:null,time:0,wps:[],wp:0,ours:[],theirs:[],escorts:[],balloons:[],recon:[],target:null,aa:[],
    lostOurs:0,lostEscort:0,lostTheirs:0};
  /* what the flight is flown in (rbsim.js, sky.yaml): the season by the day, the light by the hour, the weather. A game's
     mission sets out at its own hour; a career's at the career's; ours at ten (ours). The weather is the page's to give: a
     single mission's is the Fly Now setting's, as the program has it; a career's the career's */
  {const RS=root.RabRBSim||(typeof require!=='undefined'?require('./rbsim.js'):null);M.hour0=FILE?FT.start/36e5:ctx.career&&ctx.career.hour!=null?ctx.career.hour:ctx.hour!=null?ctx.hour:10;
   if(RS&&ctx.sky)M.conditions=RS.conditions({sky:ctx.sky,day,hour:M.hour0,weather:ctx.weather|0,sun:ctx.sun});}
  const ground=FM.create(T,scene,{heightAt:hAt,fight});M.ground=ground;if(fight.setGround)fight.setGround(ground.hitGround);
  /* each plane in its ace's or squadron's paint (the game's rule: rbmodel.js schemeFor); paint: {ace, squadron} */
  const spawn=(id,o)=>{const e=ctx.spawn(id,Object.assign({},o,{paint:Object.assign({ace:o.ace?o.ace.no:null,squadrons:data.squadrons},o.paint||{})}));if(e){e.planeId=id;if(o.ace){e.name=(ctx.names[id]||'')+' ('+o.ace.name+')';e.isAce=true;e.aceNo=o.ace.no;}}return e;};
  const flight=(ids,n,pos,q,side,opt)=>{const out=[];for(let i=0;i<n;i++){const id=pick(ids);const off=V(T,(i%2?1:-1)*(25+18*i),(i?-8*i:0),20*i).applyQuaternion(q);
      const e=spawn(id,Object.assign({pos:pos.clone().add(off),quat:q.clone(),side},opt&&opt(i,out)));if(e)out.push(e);}return out;};
  const place=(e,pos,q)=>{e.p.pos.copy(pos);e.p.quat.copy(q);};
  /* where we start: on our side of the front, near the front point chosen, a few km back */
  const nearMid=front.slice().sort((a,b)=>Math.hypot(a[0]-t.centre[0],a[1]-t.centre[1])-Math.hypot(b[0]-t.centre[0],b[1]-t.centre[1]));
  const F0=nearMid[Math.min(nearMid.length-1,Math.floor(rnd()*Math.min(4,nearMid.length)))];
  const along=(f,dist)=>{/* the front point about dist away from f, along the line */let b=null,bd=1e18;for(const g of front){const q=Math.abs(Math.hypot(g[0]-f[0],g[1]-f[1])-dist);if(q<bd&&g!==f){bd=q;b=g;}}return b||into(f,foeSide,dist*.3);};
  const nat=Math.max(0,C.NATION.indexOf(mine?mine.sq.nation:(mySide==='german'?'german':'british'))),nm=data.names&&data.names[nat];
  const wing=(n,lead,slots)=>{for(let i=0;i<n;i++){const ace=i===0&&ourAces.length?pick(ourAces):null,sl=slots[i];
    const e=spawn(ctx.myId,Object.assign({pos:lead.p.pos.clone().add(V(T,sl.x,sl.y,sl.z).applyQuaternion(lead.p.quat)),quat:lead.p.quat.clone(),side:mySide,lead,slot:sl,skill:ace?Math.min(1,ace.skills.reduce((a,b)=>a+b,0)/5e5):.55,ace},crew(ctx,{ace,level:mine?mine.sq.qualityNo:null},rnd)||{},{paint:{squadron:mine?mine.sq.id:null}}));
    if(e){e.pilot=ace?ace.name:nm?pick(nm.first)+' '+pick(nm.last):'';if(e.pilot&&!ace)e.name=(ctx.names[ctx.myId]||'')+' ('+e.pilot+')';M.ours.push(e);}}};
  const enemy=(ids,n,pos,q,o)=>{const ace=aces.length&&ids===foeFighters&&rnd()<.6?pick(aces):null,fsq=foeSq.length?pick(foeSq).sq:null;   /* a generic pilot is his squadron's quality (the game's rule) */
    if(ids===foeFighters){if(ctx.foePlane!=null&&flyable(ctx.foePlane))ids=[ctx.foePlane];if(ctx.foes>0)n=Math.min(4,ctx.foes|0);}   /* a single mission made in the rooms (rbrooms.js): its enemy plane and how many */const out=flight(ids,n,pos,q,foeSide,(i,prev)=>Object.assign({skill:i===0&&ace?Math.min(1,ace.skills.reduce((a,b)=>a+b,0)/5e5):Math.max(0,Math.min(1,(ctx.skill==null?.45:ctx.skill)+(rnd()-.5)*.2)),ace:i===0?ace:null,lead:i?prev[0]:null,slot:{x:(i%2?1:-1)*35,y:5,z:35}},crew(ctx,{ace:i===0?ace:null,level:fsq?fsq.qualityNo:null},rnd)||{},fsq?{paint:{squadron:fsq.id}}:{},o||{}));M.theirs.push(...out);if(ace)M.ace=ace.name;return out;};
  /* ----- a mission of the game's own (the Single folder, redbaron/rbsingle.js): its flights as the file sets them out ----- */
  function fileSetup(){const S=SG(),MIS=FILE.mis,flights=MIS.flights,nDiv=(data.divisions[k]||[]).length,T0=FT.start,mine2=mine;
    const W=(x,y)=>[x/MU,-y/MU],sqOf=id=>data.squadrons.find(s=>s.id===id)||null;
    const sideOf=f=>{const s=sqOf(f.squadron);return s?s.side:(f.planes[0]<19?'german':'allied');};
    const pt=w=>{const p=W(w.x,w.y);return V(T,p[0],Math.max(w.alt/MU,hAt(p[0],p[1])+60),p[1]);};   /* (ours) never lower than 60 m over the ground: our computer pilots fly by points */
    /* the target's place: a division of BRIGADEn.DAT or a landmark of LNDMRKSn.DAT */
    const targetOf=f=>{const W2=f.waypoints;let tw=null;for(const w of W2)if(w.place===f.target){tw=w;if(f.type!==7)break;}   /* the program's own pick: the first waypoint at that place, the last for an escort */
      return tw?{w:tw,at:S.place(f.target,nDiv)}:null;};
    const objectsAt=at=>{const by=world.objects&&world.objects.userData&&world.objects.userData.byMark;if(!at)return [];
      if(at.landmark!=null)return (by&&by.get(at.landmark))||(ctx.objectsOf?ctx.objectsOf(at.landmark):null)||[];return (by&&by.get('division'+at.division))||[];};
    M.flights=[];M.pending=[];M.clock=T0;M.file=FILE;
    const AF=root.RabFlyAirfield||(typeof require!=='undefined'?require('../flight/airfield.js'):null),RS=root.RabRBSim||(typeof require!=='undefined'?require('./rbsim.js'):null);
    const SKY=ctx.sky||null,AFR=Object.assign({stagger:2,roll_mph:5,up_ft:10,climb:150,near:21120,land_gap:10,park_side:28,park_back:30},SKY&&SKY.airfield||{});
    /* a waypoint's field: the aerodrome it names, at our own place for it on the map (the middle of its own field), else the point */
    const fieldOf=w=>{const at=S.place(w.place,nDiv);if(at.landmark!=null){const m=marks[at.landmark];if(m&&m.kindNo===0){const p=t.place(m.lat,m.lon,true);if(p&&inMap(p))return p;}}return W(w.x,w.y);};
    /* (game, 0x4191e0, 0x4190f0) a field's own places and headings (aerolane.dat), by its layout and turned with it: what 'stand' (to
       take off) or 'land' -> {heading (radians, as fight.js turns), at(seat) -> [x, z]}; null where the files have none */
    const laneOf=(w,what)=>{const at=S.place(w.place,nDiv),m=at.landmark!=null?marks[at.landmark]:null,L=m&&m.kindNo===0&&data.lanes&&data.lanes[m.layout];if(!L)return null;
      const c=fieldOf(w),t=(m.heading||0)*Math.PI/180,cs=Math.cos(t),sn=Math.sin(t),FTm=.3048;
      return {heading:-(L[what].heading*Math.PI/180+t),at:i=>{const s=L[what].spots[Math.min(11,Math.max(0,i|0))],x=s[0]*FTm,y=s[1]*FTm;return [c[0]+x*cs+y*sn,c[1]-(y*cs-x*sn)];}};};
    /* (game, 0x418c00) one flight has a field at a time until it is all away: the next waits */
    const held=(w,but)=>M.flights.some(r=>r!==but&&r.onField&&!r.away&&r.fieldAt===w.place);
    /* where each plane keeps station: the file's formation (FORMATNS.DAT, by the waypoint), else ours */
    const oldSlot=i=>({x:(i%2?1:-1)*(30+20*Math.floor((i+1)/2)),y:-6*i,z:28*i});
    const slotsFor=(n,no)=>{const s=data.formations&&RS?RS.slots(data.formations,no,n,SKY):null;return i=>s&&s[i]?s[i]:oldSlot(i);};
    const make=(f,when)=>{const side=sideOf(f),sq=sqOf(f.squadron),W2=f.waypoints,a=S.at(f,when);if(!a||a.after)return null;
      let i0=Math.max(0,a.leg|0);if(i0>=W2.length)i0=W2.length-1;   /* the waypoint it is heading for */
      /* a flight caught holding a waypoint (a patrol, a loiter) holds it for what is left of its time */
      let j0=i0,held0=0;if(a.wait&&i0>0&&(W2[i0-1].hold||0)>0&&W2[i0-1].action!==11&&when>W2[i0-1].ms){j0=i0-1;held0=(when-W2[i0-1].ms)/1000;}
      const RW=W2.slice(j0).filter(w=>w.action!==11&&w.action!==12),landW=W2.length>1&&W2[W2.length-1].action===12?W2[W2.length-1]:null;
      /* on its field: its first waypoint a take-off it has not yet made (the player's too); any other first waypoint: in the air */
      const onField=!!AF&&W2[0].action===11&&i0<=1&&when<=W2[0].ms+1000;
      const P=W(a.x,a.y);let pos=V(T,P[0],a.alt/MU,P[1]);const g=hAt(P[0],P[1]);
      if(a.wait&&i0>0&&W2[i0-1].action===11||(i0<=1&&W2[0].action===11&&pos.y<g+150))pos.y=Math.max(pos.y,g+120);   /* (ours) a flight begun in the air at its aerodrome: just above it */
      pos.y=Math.max(pos.y,g+60);
      const route=RW.map(w=>{const v=pt(w);v.hold=(w.hold||0)/1000;v.wpt=w;return v;});const nxt=route[0]||pos;let q=facing([pos.x,pos.z],[nxt.x,nxt.z]);
      let fld=null,hd=0;const lane=onField?laneOf(W2[0],'stand'):null;if(onField){fld=fieldOf(W2[0]);hd=lane?lane.heading:AF.headingTo(fld[0],fld[1],nxt.x,nxt.z);q=facing(fld,[nxt.x,nxt.z]);}
      const parkAt=i=>{if(lane)return lane.at(i);const fx=-Math.sin(hd),fz=-Math.cos(hd),k=Math.ceil(i/2),sd=(i%2?1:-1)*AFR.park_side*k,bk=120+AFR.park_back*i;return [fld[0]-fx*bk-fz*sd,fld[1]-fz*bk+fx*sd];};   /* (ours) a copy without the field's own places: the flight lined up behind its leader */
      const two=f.role!==1,mineF=f===FT,out=[],tgt=targetOf(f),slot=slotsFor(f.count,RW[0]?(held0?RW[0].formation:RW[0].enroute):0);
      for(let i=0;i<f.count;i++){const isMe=mineF&&i===MIS.player.position;let id=f.planes[i];if(!(id>=0&&flyable(id)))id=isMe?ctx.myId:(f.planes.find(flyable)!=null?f.planes.find(flyable):null);
        if(isMe){out.push(me);continue;}if(id==null)continue;
        const who=S.pilot(f.seats[i],{pilots:data.pilots,extras:FILE.dat.extras,side,nation:sq?sq.nation:null}),named=who.kind==='ace'&&!who.skills?who.name:null,ace=who.kind==='ace'&&who.skills?Object.assign({},who.pilot,{name:who.name,skills:who.skills}):who.kind==='generic'?{name:'',skills:who.skills,generic:true}:null;
        const lead=out[0]||null,sl=slot(i);
        const off=lead?V(T,sl.x,sl.y,sl.z).applyQuaternion(q):V(T,0,0,0);
        const e=spawn(id,Object.assign({pos:pos.clone().add(off),quat:q.clone(),side,lead,slot:lead?sl:null,route:lead?null:route.map(p=>{const v=p.clone();v.hold=p.hold;v.wpt=p.wpt;return v;}),passive:two,gunner:two,sight:two?1:3000,
          ace:ace&&!ace.generic?ace:null,skill:ace?Math.min(1,ace.skills.reduce((x,y)=>x+y,0)/5e5):Math.max(0,Math.min(1,(ctx.skill==null?.45:ctx.skill)))},
          crew(ctx,{ace:ace,level:sq?sq.qualityNo:null},rnd)||{},{paint:{squadron:f.squadron,nation:sq?sq.nation:null,ace:who.kind==='ace'&&who.pilot&&!who.pilot.roster&&who.skills?who.pilot.no:null}}));
        if(!e)continue;e.flightId=f.id;e.flightNo=flights.indexOf(f);e.seat=i;e.pilotKind=who.kind;if(ace&&ace.generic)e.pilot=ace.name;if(ace&&!ace.generic)e.pilot=ace.name;if(named){e.pilot=named;e.rosterNo=who.pilot&&who.pilot.roster;}
        {const a=who.kind==='ace'&&who.pilot,rk=a&&a.ranks&&a.ranks.filter(x=>x.day<=day).pop();e.rankNo=rk?rk.rank:0;if(!e.pilot&&mineF){const N=data.names&&data.names[Math.max(0,C.NATION.indexOf(sq?sq.nation:'british'))];if(N)e.pilot=pick(N.first)+' '+pick(N.last);}}   /* his rank that day; (ours) one of the squadron's own is named from the game's lists */
        if(!lead&&held0>0&&route[0]&&route[0].hold>0){e.holding=true;e.held=held0;}
        if(onField){const pp=parkAt(i);AF.park(e.p,{x:pp[0],z:pp[1],heading:hd,heightAt:hAt});AF.takeoff(e,{heading:hd,wait:Infinity,climb:AFR.climb});}   /* each waits to be cleared (clearing, below) */
        out.push(e);}
      /* the player's place: his seat, his flight leading off from it; his wingmen fly on whoever leads */
      if(mineF){const myAt=out.indexOf(me),lead=out[0]===me?null:out[0];
        if(onField){const pp=parkAt(Math.max(0,MIS.player.position));AF.park(me.p,{x:pp[0],z:pp[1],heading:hd,heightAt:hAt});M.onField=true;}
        else{if(lead){const sl={x:-40,y:-8,z:32};me.p.pos.copy(lead.p.pos.clone().add(V(T,sl.x,sl.y,sl.z).applyQuaternion(q)));}else me.p.pos.copy(pos);
          me.p.quat.copy(q);me.p.speed=Math.max(me.p.speed,me.p.vstall*1.6);}
        for(const e of out)if(e!==me){if(!lead&&e.lead==null){e.lead=me;e.slot=slot(e.seat);e.route=null;}if(e.lead===out[0]&&out[0]===me)e.lead=me;}
        M.wps=route.slice();if(!M.wps.length)M.wps=[pos.clone()];
        M.myIndex=myAt;}
      const rec={f,side,sq,planes:out,target:tgt,two,mine:mineF,route,RW,landW,onField,fieldAt:onField?W2[0].place:null,cleared:new Set(),form:-1,landing:false};M.flights.push(rec);
      for(const e of out){if(e===me)continue;if(side===mySide)M.ours.push(e);else M.theirs.push(e);}
      return rec;};
    /* each step, for each flight: its formation by the waypoint its leader is making for (the formation on the way) or
       holding (the formation there); a new leader when the leader is down; and home to land when its route is flown */
    /* (game, 0x4ac4f0) the flight is cleared to take off one at a time: looked at every two seconds, the leader first, then the
       first plane whose next ahead is rolling (over five miles an hour), gone or lost. His own turn is told him ("You can take
       off now"). The field is the flight's until every plane of it is up (ten feet) or lost */
    const up=e=>e.dead||e.down||e.gone||e.p.pos.y-hAt(e.p.pos.x,e.p.pos.z)-((e.p.model&&e.p.model.gear)||1.5)>AFR.up_ft*.3048;
    const clearing=(r,dt)=>{r.look=(r.look==null?0:r.look)-dt;if(r.look>0)return;r.look=AFR.stagger;
      const all=r.onLine||(r.onLine=r.planes.slice().sort((a,b)=>(a===me?MIS.player.position:a.seat|0)-(b===me?MIS.player.position:b.seat|0)));
      for(let i=0;i<all.length;i++){const e=all[i],a=all[i-1];if(e===me&&up(e))M.cleared=true;if(r.cleared.has(e)||up(e))continue;
        if(a&&!(up(a)||a.p.speed>AFR.roll_mph*.44704))continue;
        r.cleared.add(e);if(e===me){M.cleared=true;if(M.onCleared)M.onCleared();}else if(e.phase&&e.phase.kind==='takeoff')e.phase.wait=0;break;}
      if(all.every(up))r.away=true;};
    M.fieldOf=fieldOf;M.standing=()=>{const w=FT.waypoints[0],l=w.action===11?laneOf(w,'stand'):null;return l?l.heading:null;};
    const LANDR=landRules(AFR),landAt=(r,e,cleared)=>{const fl=fieldOf(r.landW),ln=laneOf(r.landW,'land'),sp=ln?ln.at(e.seat|0):fl;e.lead=null;e.route=null;
      AF.land(e,{x:sp[0],z:sp[1],heading:ln?ln.heading:undefined,heightAt:hAt,cleared,rules:LANDR,done:x=>{x.landedAt=M.time;if(AF.leave&&x!==me)AF.leave(fight,x);}});};
    M.fileStep=dt=>{for(const r of M.flights){if(r.onField&&!r.away)clearing(r,dt);const live=r.planes.filter(e=>!e.dead&&!e.down&&!e.gone);if(!live.length)continue;
        if(r.mine){const w=M.wps[M.myLeg|0];if(w&&Math.hypot(w.x-me.p.pos.x,w.z-me.p.pos.z)<900&&(M.myLeg|0)<M.wps.length-1)M.myLeg=(M.myLeg|0)+1;
        }
        let L=r.mine?(r.planes[0]===me?me:r.planes[0]):r.planes[0];
        if(!r.mine&&(L.dead||L.down||L.gone)&&!r.landing){const n=live.find(e=>!e.phase);if(n){n.route=L.route?L.route.slice(Math.min(L.wp|0,L.route.length)):r.route.slice();n.wp=0;n.lead=null;n.slot=null;for(const e of live)if(e!==n&&!e.phase)e.lead=n;r.planes.splice(r.planes.indexOf(n),1);r.planes.unshift(n);L=n;}}
        /* the formation */
        const k=r.mine?(M.myLeg|0):L.route?Math.min(L.wp|0,r.RW.length-1):0,w=r.RW[Math.max(0,Math.min(k,r.RW.length-1))];
        if(w){const wp=r.mine?M.wps[k]:L.route&&L.route[Math.min(L.wp|0,L.route.length-1)],near=wp&&Math.hypot(wp.x-L.p.pos.x,wp.z-L.p.pos.z)<1500,no=L.holding||near?w.formation:w.enroute;   /* (reading) the formation there from 1.5 km out (ours), the one on the way before */
          if(no!==r.form){r.form=no;const sl=slotsFor(r.planes.length,no);r.planes.forEach((e,i)=>{if(e!==L&&e!==me&&e.lead)e.slot=sl(i);});r.formName=data.formations&&data.formations[no]?data.formations[no].name:null;}}
        /* home to land: the route flown and the field within four miles. (game, 0x4ac380) They are sent down one at a time, ten
           seconds apart, the last seat first and the leader last; he circles the field till then, and the others keep their
           places on him. In the player's flight it is the same, and his own turn is told him ("You can land now") */
        if(r.landW&&AF&&!r.landing){const fl=fieldOf(r.landW),nearF=Math.hypot(L.p.pos.x-fl[0],L.p.pos.z-fl[1])<AFR.near*.3048,w=r.mine?M.wps[M.wps.length-1]:null;
          const led=r.mine&&L!==me&&!L.phase&&L.routeDone,home=led||(r.mine?(M.myLeg|0)>=M.wps.length-1&&M.time>60&&!me.p.onGround&&nearF&&(r.atLast||(r.atLast=!!M.goingHome)||(r.atLast=Math.hypot(w.x-me.p.pos.x,w.z-me.p.pos.z)<900))&&!fight.planes.some(q=>q.side!==mySide&&!q.dead&&!q.still&&q.p.pos.distanceTo(me.p.pos)<3000)
            :!L.phase&&(L.routeDone||!L.route||!L.route.length));   /* led: his flight's computer leader has flown the route: he takes them home, wherever the player is */
          if(home){r.landing=true;if(r.mine){M.landing=true;M.landMe=cleared=>{const was=me.lead;landAt(r,me,cleared);me.lead=was;};}r.sent=new Set();r.nextDown=0;if(L!==me)landAt(r,L,false);}}
        if(r.landing){const fl=fieldOf(r.landW);r.nextDown-=dt;
          if(L!==me&&live.includes(L)&&!L.phase&&!L.landedAt)landAt(r,L,r.sent.has(L));   /* a new leader: he circles till his turn */
          if(r.nextDown<=0&&(!live.includes(L)||live.some(e=>Math.hypot(e.p.pos.x-fl[0],e.p.pos.z-fl[1])<AFR.near*.3048))){const seat=e=>e===me?MIS.player.position:e.seat|0,next=live.filter(e=>!r.sent.has(e)).sort((a,b)=>a===L?1:b===L?-1:seat(b)-seat(a))[0];
            if(next){r.sent.add(next);r.nextDown=AFR.land_gap;if(next===me){M.landCleared=true;if(me.phase&&me.phase.kind==='land')me.phase.cleared=true;if(M.onLand)M.onLand();}else if(next.phase&&next.phase.kind==='land')next.phase.cleared=true;else landAt(r,next,true);}}}}};
    /* each flight where the file has it when the player's flight sets out; those that set out later come at their time */
    for(const f of flights){if(f===FT)continue;if(f.waypoints.length&&f.waypoints[0].ms>T0)M.pending.push(f);}
    make(FT,T0);for(const f of flights)if(f!==FT&&!M.pending.includes(f)){const w=f.waypoints[0];if(w&&w.action===11&&w.ms>=T0&&held(w)){M.pending.push(f);continue;}make(f,T0);}
    M.spawnAt=ms=>{for(const f of M.pending.slice()){const w=f.waypoints[0];if(w.ms>ms||w.action===11&&held(w))continue;M.pending.splice(M.pending.indexOf(f),1);const r=make(f,w.action===11?w.ms:ms);if(r)arm(r);}};
    /* what his flight is to do: the target of its mission type */
    const tg=targetOf(FT);
    function arm(r){if(r.f.escort!=null&&r.side===mySide&&FT.escort===r.f.id){for(const e of r.planes){e.passive=true;e.gunner=true;e.tgtIdx=r.target?Math.max(1,r.f.waypoints.filter(w=>w.action!==11).indexOf(r.target.w)+1):1;M.escorts.push(e);}}
      if(FT.escort===r.f.id&&!M.escorts.length)for(const e of r.planes){e.passive=true;e.gunner=true;e.tgtIdx=r.target?Math.max(1,r.f.waypoints.filter(w=>w.action!==11).indexOf(r.target.w)+1):1;M.escorts.push(e);}
      if(kind==='intercept'&&r.side===foeSide&&r.two)for(const e of r.planes)M.recon.push(e);
      if(r.side!==mySide&&r.planes.some(e=>e.isAce))M.ace=r.planes.find(e=>e.isAce).pilot;}
    for(const r of M.flights)arm(r);
    if(tg){const P=W(tg.w.x,tg.w.y),lm=tg.at.landmark!=null?marks[tg.at.landmark]:null,dv=tg.at.division!=null?(data.divisions[k]||[])[tg.at.division]:null;
      M.target={name:lm?lm.name:dv?dv.name:'',m:lm||null,kind:lm?lm.kindNo:null,p:P,place:tg.at,action:tg.w.action,w0:tg.w.ms};
      if(kind==='ground'){const FTm=.3048;for(const ob of objectsAt(tg.at)){const od=data.objects&&data.objects.get(ob.cls,ob.no),str=od?od.strength:(ob.cls===9?5000:1000);if(!(str>0))continue;if(Math.hypot(ob.x-P[0],ob.z-P[1])>2500)continue;
          const box=od?od.box.map(v=>v*FTm):[-4,-4,0,4,4,4];const t2=ground.addTarget({x:ob.x,y:ob.y,z:ob.z,heading:ob.heading,box,strength:str,group:'target',name:ob.cls+'.'+ob.no,onDie:()=>squash(ob)});
          if((ob.cls===7&&(ob.no>=1&&ob.no<=3||ob.no===6||ob.no===7))||(ob.cls===6&&ob.no===0))M.aa.push(t2);}
        if(!ground.targets.length)for(let i=0;i<6;i++)ground.addTarget({x:P[0]+(i%3)*40-40,y:hAt(P[0],P[1]),z:P[1]+Math.floor(i/3)*50,box:[-8,-12,0,8,12,6],strength:3000,group:'target'});}
      if(kind==='balloon'){/* the balloons the target's division flies (its layout's balloon shapes, 08 07 Allied and 08 08 German), else one over the place */
        const bid=foeSide==='german'?18:41,bs=objectsAt(tg.at).filter(o=>o.cls===8&&(o.no===7||o.no===8)&&Math.hypot(o.x-P[0],o.z-P[1])<4000),at2=bs.length?bs.map(o=>[o.x,o.z]):[P];
        for(const p of at2){const od=data.objects&&data.objects.get(8,foeSide==='german'?8:7),bx=od?od.box:[-21,-45,-20,21,30,13];
          const e=ctx.spawn(bid,{pos:air(p,420),quat:new T.Quaternion(),side:foeSide,still:true,hp:Math.round((od?od.strength:2000)/FM.ROUND),radius:Math.max(bx[3]-bx[0],Math.abs(bx[4]-bx[1]))*.3048*.42,shape:foeSide==='german'?'0808':'0807',name:ctx.names[bid]||'Balloon'});if(e){e.cable=true;e.planeId=bid;M.balloons.push(e);}}}}
    /* home: his own aerodrome (where his flight lands), else his first waypoint */
    {const land=FT.waypoints.slice().reverse().find(w=>w.action===12)||FT.waypoints[0],P=W(land.x,land.y);M.home=air(P,1100);M.landAt=P;}
    startAt=[me.p.pos.x,me.p.pos.z];startTo=M.wps[0]?[M.wps[0].x,M.wps[0].z]:startAt;}
  let startAt,startTo;
  if(FILE)fileSetup();
  else if(kind==='patrol'){const F1=along(F0,4000),F2=along(F1,4000);M.wps=[F0,F1,F2].map(f=>air(f,1200));startAt=into(F0,mySide,3000);startTo=F0;
    const E=into(F1,foeSide,5000),q=facing(E,F2);enemy(foeFighters,2+(rnd()<.5?1:0),air(E,1300),q,{route:[air(F2,1200),air(F0,1200)],loop:true,sight:3000});}
  else if(kind==='intercept'){/* a place of ours behind the lines for them to look at */const ours=marks.map((m,i)=>({m,i,p:t.place(m.lat,m.lon)})).filter(x=>inMap(x.p,2000)&&[1,3,5,7].includes(x.m.kindNo)&&sideAt(x.p[0],x.p[1])===mySide);
    const tg=choose(ours,x=>{const d=toFront(x.p[0],x.p[1]).d;return Math.abs(d-5500)+(d<3000?1e5:0);});
    const TP=tg?tg.p:into(F0,mySide,6000),f=toFront(TP[0],TP[1]).p,E=behind(TP,f,4500,foeSide);M.target={name:tg?tg.m.name:'',m:tg&&tg.m,p:TP};
    const q=facing(E,TP),route=[air(TP,1000),air(E,1100)];
    M.recon=enemy(foeTwo.length?foeTwo:foeFighters,2,air(E,1000),q,{route,passive:true,gunner:true,sight:1});
    for(const r of M.recon){r.lead=null;r.route=route.map(p=>p.clone());r.passive=true;r.gunner=true;}
    enemy(foeFighters,1,air(E,1300).add(V(T,0,200,0)),q,{lead:M.recon[0],slot:{x:0,y:200,z:120},sight:2000});
    startAt=[(f[0]*2+TP[0])/3,(f[1]*2+TP[1])/3];startTo=f;}
  else if(kind==='escort'){const theirs=marks.map((m,i)=>({m,i,p:t.place(m.lat,m.lon)})).filter(x=>inMap(x.p,2000)&&[0,1,3,4,5].includes(x.m.kindNo)&&sideAt(x.p[0],x.p[1])===foeSide);
    const tg=choose(theirs,x=>{const d=toFront(x.p[0],x.p[1]).d;return Math.abs(d-3500)+(d<2000?1e5:0);});
    const TP=tg?tg.p:into(F0,foeSide,5000),f=toFront(TP[0],TP[1]).p,H=behind(TP,f,2000);M.target={name:tg?tg.m.name:'',m:tg&&tg.m,p:TP};
    const q=facing(H,TP),route=[air(TP,1100),air(H,1100)];
    M.escorts=flight(ourTwo.length?ourTwo:[ctx.myId],2,air(H,1100),q,mySide,()=>Object.assign({route:route.map(p=>p.clone()),passive:true,gunner:true,skill:.5},crew(ctx,{level:mine?mine.sq.qualityNo:null},rnd)||{}));
    M.wps=[air(TP,1100),air(H,1100)];startAt=H;startTo=TP;
    M.spawnFoes=()=>{const a=M.escorts.find(e=>!e.dead)||me,P=a.p.pos,ahead=V(T,0,0,-1).applyQuaternion(a.p.quat),at=P.clone().addScaledVector(ahead,2600).add(V(T,(rnd()-.5)*1500,300,0));
      enemy(foeFighters,3,at,facing([at.x,at.z],[P.x,P.z]),{sight:5000});};}
  else if(kind==='balloon'){const f=along(F0,2000),B=into(f,foeSide,3000);M.target={name:'',p:B};
    const bid=foeSide==='german'?18:41,n=1+(rnd()<.4?1:0);for(let i=0;i<n;i++){const p=[B[0]+i*700,B[1]+i*300],q=new T.Quaternion();
      /* the balloon's own shape (08 07 an Allied one, 08 08 a German one), its strength and size from OBJDAT.DAT */const od=data.objects&&data.objects.get(8,foeSide==='german'?8:7),bx=od?od.box:[-21,-45,-20,21,30,13];
      const e=ctx.spawn(bid,{pos:air(p,420),quat:q,side:foeSide,still:true,hp:Math.round((od?od.strength:2000)/FM.ROUND),radius:Math.max(bx[3]-bx[0],Math.abs(bx[4]-bx[1]))*.3048*.42,shape:foeSide==='german'?'0808':'0807',name:ctx.names[bid]||'Balloon'});if(e){e.cable=true;e.planeId=bid;M.balloons.push(e);}}
    const g=[[B[0]-900,B[1]-900],[B[0]+900,B[1]-900],[B[0]+900,B[1]+900],[B[0]-900,B[1]+900]].map(p=>air(p,900));
    enemy(foeFighters,1+(rnd()<.5?1:0),g[0].clone(),facing(B,f),{route:g,loop:true,sight:2500});startAt=behind(B,f,2500);startTo=B;}
  else{/* ground attack: a landmark of the kind asked for, on their side, near the front */const want=ctx.target==null?3:ctx.target;
    let cands=marks.map((m,i)=>({m,i,p:t.place(m.lat,m.lon,m.kindNo===0)})).filter(x=>inMap(x.p,1500)&&x.m.kindNo===want&&sideAt(x.p[0],x.p[1])===foeSide);
    if(!cands.length)cands=marks.map((m,i)=>({m,i,p:t.place(m.lat,m.lon)})).filter(x=>inMap(x.p,1500)&&[0,2,3,4,5].includes(x.m.kindNo)&&sideAt(x.p[0],x.p[1])===foeSide);
    const tg=choose(cands,x=>{const d=toFront(x.p[0],x.p[1]).d;return Math.abs(d-3000)+(d<1200?1e5:0);});
    const TP=tg?tg.p:into(F0,foeSide,4000),f=toFront(TP[0],TP[1]).p;M.target={name:tg?tg.m.name:'',m:tg&&tg.m,kind:tg?tg.m.kindNo:want,p:TP};
    const objs=(tg&&world.objects&&world.objects.userData&&world.objects.userData.byMark&&world.objects.userData.byMark.get(tg.i))||(ctx.objectsOf&&tg?ctx.objectsOf(tg.i):null)||[];
    const FT=.3048;for(const ob of objs){const od=data.objects&&data.objects.get(ob.cls,ob.no),str=od?od.strength:(ob.cls===9?5000:1000);if(!(str>0))continue;
      const box=od?od.box.map(v=>v*FT):[-4,-4,0,4,4,4];
      const tgt=ground.addTarget({x:ob.x,y:ob.y,z:ob.z,heading:ob.heading,box,strength:str,group:'target',name:ob.cls+'.'+ob.no,onDie:()=>squash(ob)});
      if((ob.cls===7&&(ob.no>=1&&ob.no<=3||ob.no===6||ob.no===7))||(ob.cls===6&&ob.no===0))M.aa.push(tgt);}
    if(!ground.targets.length){/* no layout to hand (a test): a few sheds of our own */for(let i=0;i<6;i++)ground.addTarget({x:TP[0]+(i%3)*40-40,y:hAt(TP[0],TP[1]),z:TP[1]+Math.floor(i/3)*50,box:[-8,-12,0,8,12,6],strength:3000,group:'target'});}
    const g=[[TP[0]-1200,TP[1]],[TP[0],TP[1]-1200],[TP[0]+1200,TP[1]],[TP[0],TP[1]+1200]].map(p=>air(p,1000));
    enemy(foeFighters,1+(rnd()<.6?1:0),g[0].clone(),facing(TP,f),{route:g,loop:true,sight:2200});
    {/* in from our side, but never more than 7 km out: a target deep behind their lines is begun over them */const dx=f[0]-TP[0],dz=f[1]-TP[1],L=Math.hypot(dx,dz)||1,go=Math.min(L+2500,7000);startAt=L+2500<=7000?behind(TP,f,2500):[TP[0]+dx/L*go,TP[1]+dz/L*go];}startTo=TP;}
  /* (game) a thing destroyed is drawn in its shape's own wrecked state where it has one (most have: two states a part, whole and
     wrecked, rbmodel.js); else, ours, it is knocked flat */
  const squashed=[],wrecks=[];function squash(ob){const w=ctx.wreckOf&&ctx.wreckOf(ob),low=w?0:.12;if(w){wrecks.push(w);scene.add(w);}for(const r of ob.ranges||[]){const a=r.mesh.geometry.attributes.position;if(!r.orig){r.orig=new Float32Array(r.count);for(let i=0;i<r.count;i++)r.orig[i]=a.getY(r.start+i);squashed.push(r);}for(let i=r.start;i<r.start+r.count;i++)a.setY(i,ob.y-(w?60:0)+(r.orig[i-r.start]-ob.y)*low);a.needsUpdate=true;}}
  /* the player and the wingmen */
  if(!FILE){
  if(!inMap(startAt,800))startAt=[Math.max(800,Math.min(size[0]-800,startAt[0])),Math.min(-800,Math.max(-size[1]+800,startAt[1]))];
  /* home: well back over our side, behind the front point nearest the start */
  {const f=toFront(startAt[0],startAt[1]).p,h=sideAt(startAt[0],startAt[1])===mySide&&toFront(startAt[0],startAt[1]).d>2000?startAt:into(f,mySide,3000);M.home=air(h,1100);}
  me.p.pos.copy(air(startAt,1100));me.p.quat.copy(facing(startAt,startTo));me.p.speed=Math.max(me.p.speed,me.p.vstall*1.6);
  if(kind==='escort'){const a=M.escorts[0];if(a){me.p.pos.copy(a.p.pos).add(V(T,-60,250,180).applyQuaternion(a.p.quat));me.p.quat.copy(a.p.quat);}}
  const nw=ctx.wingmen!=null?Math.max(0,Math.min(3,ctx.wingmen|0)):wingmenFor(kind);wing(nw,me,[{x:-45,y:-10,z:35},{x:45,y:-15,z:40},{x:0,y:-20,z:75}]);
  }
  if(kind==='ground'){ground.setBombs(me,isFighter(ctx.myId)?4:8);for(const a of M.aa)ground.flak(me,a,()=>!a.dead);}
  else if(kind==='balloon'||kind==='patrol'){/* their guns along the front near the balloons */}
  M.bombsFull=ground.bombs(me);M.targets=ground.targets.length;
  M.myKills=[];M.aceKills=0;M.killAt=[];M.myFriendly=[];M.friendlyAt=[];M.flightKills=0;   /* the last four: what the career's conduct and rating rules ask (rbcareer.js) */
  fight.credit='largest';   /* (game, 0x46bc20) a kill is his whose hit was latest and largest together */
  M.killsBy=new Map();fight.onKill=(v,by)=>{if(by&&v.side!==mySide&&v.planeId!=null){if(!M.killsBy.has(by))M.killsBy.set(by,[]);M.killsBy.get(by).push(v.planeId);}if(v.side===mySide){if(M.escorts.includes(v))M.lostEscort++;else if(v!==me)M.lostOurs++;if(by===me&&v!==me&&v.planeId!=null){M.myFriendly.push(v.planeId);M.friendlyAt.push(M.time);}}else{M.lostTheirs++;if(by===me||M.ours.includes(by))M.flightKills++;if(by&&M.flights&&M.flights.some(r=>r.mine&&r.planes.includes(by)))M.myFlightKills=(M.myFlightKills|0)+1;if(by===me&&v.planeId!=null){M.myKills.push(v.planeId);M.killAt.push(M.time);if(v.isAce)M.aceKills++;}}};
  /* how good the enemy's squadrons here are (SQUADRON.DAT 0 novice to 4 elite), for a career's points */
  M.quality=foeSq.length?Math.round(foeSq.reduce((a,x)=>a+x.sq.qualityNo,0)/foeSq.length):2;
  /* balloon cables */
  const cables=[];if(scene&&scene.add)for(const b of M.balloons){const g=new T.BufferGeometry().setFromPoints([b.p.pos.clone(),V(T,b.p.pos.x,hAt(b.p.pos.x,b.p.pos.z),b.p.pos.z)]);const l=new T.Line(g,new T.LineBasicMaterial({color:0x222222}));scene.add(l);cables.push({l,b});}
  /* ----- the brief ----- */
  const where=p=>{const d=Math.hypot(p[0]-me.p.pos.x,p[1]-me.p.pos.z),r=bearing(me,p[0],p[1]);return km(d)+' '+turnWords(r);};
  /* a landmark's name as a player would say it: the game's working names (Factory 3, Bridge 7, supply2) become the kind and the
     nearest town or city */
  const KW={0:'aerodrome',1:'city',2:'supply dump',3:'rail yard',4:'bridge',5:'factory',7:'town',8:'village'};
  const nameOf=(m,p)=>{if(!m)return '';const plain=/\d|^(factory|bridge|supply|village|aero)/i.test(m.name)===false;if(plain&&[0,1,7].includes(m.kindNo))return m.name;if(plain&&m.kindNo===3)return m.name+' rail yard';
    let b=null,bd=1e18;for(const x of marks){if(x.kindNo!==1&&x.kindNo!==7)continue;const q=t.place(x.lat,x.lon);if(!q)continue;const d=(q[0]-p[0])**2+(q[1]-p[1])**2;if(d<bd){bd=d;b=x;}}return 'the '+(KW[m.kindNo]||'target')+(b?' near '+b.name:'');};
  for(const x of [M.target])if(x&&x.m)x.name=nameOf(x.m,x.p);
  const tname=()=>M.target&&M.target.name||'the target';
  const gname=data.briefs.get(K.game);M.brief=[(gname?gname[0].toUpperCase()+gname.slice(1):K.label)+(M.date?' · '+M.date:'')+(M.squadron?' · '+M.squadron+(M.base?' from '+M.base:''):''),
    kind==='patrol'?'Fly the three waypoints along the front.':kind==='intercept'?'Two enemy two-seaters are heading for '+(M.target&&M.target.name||'our lines')+'. Bring them down.':
    kind==='escort'?'Take the two-seaters to '+(M.target&&M.target.name||'their target')+' and back over our lines.':kind==='balloon'?'Burn the enemy balloon'+(M.balloons.length>1?'s':'')+' behind his lines.':
    'Bomb and strafe '+tname()+'. B drops a bomb ('+ground.bombs(me)+').',(M.ours.length?'Wingmen: '+M.ours.map(e=>e.pilot||e.name).join(', ')+'. ':'')+(M.ace?'Look out for '+M.ace+'.':'')].filter(Boolean);
  if(FILE){/* the game's own mission: its words, its day and hour, and the flights in the air */const clock=ms=>{const m=Math.floor(ms/6e4);return String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0');};
    const tw=data.briefs.get(300+FT.type)||K.label,fl=M.flights.filter(r=>r.planes.length);
    const say=r=>{const n=r.planes.length,nm=ctx.names[r.planes.find(e=>e!==me)?r.planes.find(e=>e!==me).planeId:ctx.myId]||'';return n+' '+nm+(r.sq?' ('+r.sq.name+')':'');};
    M.brief=[(tw[0].toUpperCase()+tw.slice(1))+' · '+M.date+' · '+clock(FT.start)+(M.squadron?' · '+M.squadron+(M.base?' from '+M.base:''):''),
      (FILE.dsc&&FILE.dsc.text||'').replace(/[\x00-\x1f\x7f]/g,'').trim(),
      'Your flight: '+say(M.flights.find(r=>r.mine))+(FILE.mis.player.position?', you fly number '+(FILE.mis.player.position+1):', you lead')+(M.target&&M.target.name?'. Target: '+M.target.name:'')+'.',
      (fl.filter(r=>!r.mine&&r.side===mySide).length?'With you: '+fl.filter(r=>!r.mine&&r.side===mySide).map(say).join(', ')+'. ':'')+(fl.filter(r=>r.side!==mySide).length?'Enemy in the air: '+fl.filter(r=>r.side!==mySide).map(say).join(', ')+'. ':'')+(M.pending.length?M.pending.length+' more flight'+(M.pending.length>1?'s':'')+' on the way. ':''),
      M.ace?'Look out for '+M.ace+'.':''].filter(Boolean);}
  /* ----- the machine guns along the front: every division's, as its layout stands them (rbguns.js) ----- */
  {const GN=root.RabRBGuns||(typeof require!=='undefined'?require('./rbguns.js'):null),by=world.objects&&world.objects.userData&&world.objects.userData.byMark,all=by||(ctx.divisionGuns?ctx.divisionGuns():null);
   if(GN&&all){const G=ctx.sky&&ctx.sky.ground_guns,rules=G?Object.assign({},G,{burst:[G.burst_least,G.burst_more]}):null;M.guns=GN.create({THREE:T,fight,rules,aim:ctx.slider==null?1:ctx.slider,rnd});
     for(const [k,l] of all){if(!/^division/.test(String(k)))continue;for(const ob of l)if(ob.cls===8&&(ob.no===1||ob.no===5)){const t2=ground.targets.find(t=>Math.abs(t.x-ob.x)<.5&&Math.abs(t.z-ob.z)<.5);M.guns.add({x:ob.x,y:ob.y,z:ob.z,side:ob.no===5?'german':'allied',gone:t2?()=>t2.dead:null});}}}}
  /* ----- each frame ----- */
  let foesSpawned=kind!=='escort'||!!FILE;
  const foesToCome=()=>!!(FILE&&M.pending.some(f=>{const s=data.squadrons.find(x=>x.id===f.squadron),sd=s?s.side:(f.planes[0]<19?'german':'allied');return sd===foeSide&&f.role!==1;}));
  M.step=dt=>{if(M.over)return;M.time+=dt;if(FILE){M.clock=FT.start+M.time*1000;if(M.pending.length)M.spawnAt(M.clock);if(M.fileStep)M.fileStep(dt);}if(M.conditions)M.conditions.hour=M.hour0+M.time/3600;ground.step(dt);if(M.guns)M.guns.step(dt,me.p.pos);for(const c of cables)c.l.visible=!c.b.dead;
    const P=me.p.pos;if(M.target&&M.target.p){const d=Math.hypot(M.target.p[0]-P.x,M.target.p[1]-P.z);if(!(M.nearest<=d))M.nearest=d;if(FILE&&M.target.w0!=null&&d<(ctx.losses&&ctx.losses.reach_miles||2)*1609.344&&Math.abs(M.clock-M.target.w0)<6e5)M.onTime=true;}   /* how near he came to the target */
    if(kind==='patrol'||kind==='escort'){const w=M.wps[M.wp];if(kind==='patrol'&&w&&Math.hypot(w.x-P.x,w.z-P.z)<900)M.wp++;}
    if(kind==='escort'){const live=M.escorts.filter(e=>!e.dead);if(!foesSpawned&&live.some(e=>sideAt(e.p.pos.x,e.p.pos.z)===foeSide)){foesSpawned=true;M.spawnFoes();}
      for(const e of live){if(!e.reached&&(e.wp>=(e.tgtIdx||1)||e.routeDone))e.reached=true;if(e.reached&&e.routeDone)e.home=true;}
      M.wp=live.some(e=>e.reached)?1:0;}
    /* done? */
    if(!M.done){if(kind==='patrol')M.done=M.wp>=M.wps.length;
      else if(kind==='intercept')M.done=M.recon.length>0&&M.recon.every(e=>e.dead)&&!foesToCome();
      else if(kind==='escort')M.done=M.escorts.length>0&&M.escorts.every(e=>e.dead||e.home);
      else if(kind==='balloon')M.done=M.balloons.every(e=>e.dead);
      else M.done=ground.groupState('target').share>=.5;}
    if(kind==='intercept'&&M.recon.some(e=>!e.dead&&e.routeDone))M.escaped=true;
    if(kind==='intercept'&&M.recon.length>0&&M.recon.every(e=>e.dead||e.routeDone)&&!foesToCome()&&!M.done)M.done=true;
    const dead=me.dead||me.p.crashed;
    /* home: done, over our side well back from the front, and no enemy near, for five seconds */
    const home=M.done&&(sideAt(P.x,P.z)===mySide&&toFront(P.x,P.z).d>1500||M.goingHome&&Math.hypot(P.x-M.home.x,P.z-M.home.z)<2000)&&!fight.planes.some(q=>q.side===foeSide&&!q.dead&&!q.still&&q.p.pos.distanceTo(P)<1500);
    M.homeT=home?(M.homeT||0)+dt:0;
    /* (game) a mission that ends in a landing goes on until he has landed and stopped, or ends it himself; ours without one ends when he is home */
    const lands=!!(FILE&&FT.waypoints[FT.waypoints.length-1].action===12);
    if(!me.p.onGround)M.hasUp=true;
    if(dead||(lands?M.hasUp&&me.p.onGround&&me.p.speed<3&&(M.done||M.landing):M.homeT>5||(M.done&&me.p.onGround))){if(!dead&&lands&&M.onLanded){if(!M.landed){M.landed=true;M.onLanded();}}else finish();}};   /* (game) landed: it asks whether to end the mission */
  /* ----- the HUD's line ----- */
  M.line=()=>{if(M.over)return K.label+': '+(M.result?M.result.short:'over');const P=me.p.pos;let s=K.label+': ';
    if(M.done)s+=FILE&&M.landAt&&FT.waypoints[FT.waypoints.length-1].action===12?'done. Land at your field, '+where(M.landAt)+', or End.':'done. Fly home over our lines, or End.';
    else if(kind==='patrol'){const w=M.wps[M.wp];s+='waypoint '+(M.wp+1)+' of '+M.wps.length+', '+where([w.x,w.z]);}
    else if(kind==='intercept'){const r=M.recon.filter(e=>!e.dead);let n=null,nd=1e18;for(const e of r){const d=e.p.pos.distanceTo(P);if(d<nd){nd=d;n=e;}}s+=r.length+' two-seater'+(r.length>1?'s':'')+' left'+(n?', nearest '+where([n.p.pos.x,n.p.pos.z]):'');}
    else if(kind==='escort'){const a=M.escorts.filter(e=>!e.dead);s+=a.length+' of '+M.escorts.length+' two-seaters'+(a[0]?', '+(a.some(e=>e.reached)?'heading home':'to the target')+', lead '+where([a[0].p.pos.x,a[0].p.pos.z]):'');}
    else if(kind==='balloon'){const b=M.balloons.filter(e=>!e.dead);s+=b.length+' balloon'+(b.length===1?'':'s')+(b[0]?', '+where([b[0].p.pos.x,b[0].p.pos.z]):'');}
    else{const g=ground.groupState('target');s+=tname()+' '+Math.round(g.share*100)+'% destroyed, '+where(M.target.p)+'   Bombs '+ground.bombs(me);}
    return s;};
  /* ----- the end, and the debrief in the game's own words ----- */
  function finish(){if(M.over)return;M.over=true;const dead=me.dead||me.p.crashed,kills=fight.kills,tl=ground.tally(me);let grade=4,lines=[];
    const loss=n=>n===0?null:n===1?19:n===2?21:23;
    if(kind==='patrol'){const all=M.theirs.every(e=>e.dead);grade=M.wp>=M.wps.length?(all?7:kills?6:5):(kills?4:3);}
    else if(kind==='intercept'){const down=M.recon.filter(e=>e.dead).length;grade=down===M.recon.length?(M.lostOurs?6:7):down?4:2;}
    else if(kind==='escort'){const back=M.escorts.filter(e=>e.home).length,reached=M.escorts.some(e=>e.reached);grade=!reached?3:back===M.escorts.length?(M.lostOurs?6:7):back?5:2;
      if(reached)lines.push(M.lostEscort?S(18)+' '+S(loss(M.lostEscort)):S(27));}
    else if(kind==='balloon'){const down=M.balloons.filter(e=>e.dead).length;grade=down===M.balloons.length?(M.lostOurs?6:7):down?4:2;lines.push(S(29)+' '+(down?S(33):S(36)));}
    else{const g=ground.groupState('target');grade=g.share>=.9?7:g.share>=.5?6:g.share>=.25?4:g.share>0?3:2;lines.push(S(28)+' '+S(g.share>=.9?33:g.share>=.5?34:g.share>0?35:36));}
    if(dead)grade=Math.min(grade,4);
    lines.unshift(S(1)+' '+S(grade));
    lines.push(M.lostOurs?S(16)+' '+S(loss(M.lostOurs)):S(25));
    lines.push(S(38)+' '+S(M.lostTheirs>=4?39:M.lostTheirs>=2?42:M.lostTheirs===1?40:41));
    /* a mission of the game's own is graded by the game's own table for its type (rbsim.js, 0x46c280), read from the
       player's rbshell.vol; bombing, reconnaissance and artillery spotting, which the game does not rate, keep ours */
    M.gameResult=null;{const RS=root.RabRBSim||(typeof require!=='undefined'?require('./rbsim.js'):null),mf=FILE&&M.flights&&M.flights.find(r=>r.mine);
     if(RS&&mf&&data.ratings&&data.ratings.length){const lostOf=e=>e.dead||(e===me&&dead)?1:e.hp0?Math.max(0,Math.min(1,1-e.hp/e.hp0)):0,g=ground.groupState('target'),bl=M.balloons,es=M.escorts,reach=(ctx.losses&&ctx.losses.reach_miles||2)*1609.344;
      const tbl=RS.TABLE[FT.type],achieved=tbl==='escort'?(es.length?es.reduce((a,e)=>a+lostOf(e),0)/es.length:0):bl.length?bl.filter(e=>e.dead).length/bl.length:g.share;
      const r=RS.grade(data.ratings,FT.type,{flight:mf.planes.map(lostOf),kills:M.myFlightKills|0,achieved,lostShare:0,reached:tbl==='escort'?es.some(e=>e.reached):M.nearest!=null&&M.nearest<=reach,onTime:!!M.onTime},ctx.losses);
      if(r!=null){M.gameResult=r;const w=(data.debrief&&data.debrief.get(401+r))||['mission failed','mission ineffective','mission successful','excellent'][r+1];lines[0]=(ctx.career||FILE)&&data.strings&&data.strings.get(1)?S(1)+' '+S([2,3,5,7][r+1]):w[0].toUpperCase()+w.slice(1)+'.';grade=[2,4,5,7][r+1];}   /* (game) a career's board says it in mission.dat's sentence: Your mission was a success. */}}
    const n=[['Kills',kills],['Hits',(fight.planes[0].hits||0)+tl.hits],['Wingmen lost',M.lostOurs+' of '+M.ours.length]];
    if(kind==='ground'){const g=ground.groupState('target');n.push(['Targets',g.dead+' of '+g.of+' destroyed'],['Bombs',tl.dropped+' dropped, '+tl.bombHits+' on target']);}
    if(kind==='escort')n.push(['Two-seaters home',M.escorts.filter(e=>e.home).length+' of '+M.escorts.length]);
    if(kind==='intercept')n.push(['Two-seaters down',M.recon.filter(e=>e.dead).length+' of '+M.recon.length]);
    if(kind==='balloon')n.push(['Balloons',M.balloons.filter(e=>e.dead).length+' of '+M.balloons.length+' burned']);
    /* (ours) what brought him down, from the damage by part, so a plane that seemed whole is explained */
    if(dead){const why=me.dmg&&me.dmg.lost,W={pilot:'You were killed in the air.',wing:'A wing gave way.',tail:'The tail gave way.',fire:'Your plane caught fire.',fuselage:'The fuselage broke.'};
      lines.push(me.p.crashed?'You crashed.':'You were shot down.'+(why&&W[why]?' '+W[why]:''));}
    const P=me.p.pos;M.outcome={grade,kills:M.myKills.slice(),aceKills:M.aceKills,quality:M.quality,down:dead?(me.falling?'shot':'crashed'):null,overEnemy:sideAt(P.x,P.z)===foeSide,hurt:me.hp0?Math.max(0,Math.min(1,1-me.hp/me.hp0)):0};
    /* what the game's own career rules ask of a flight (rbcareer.js "outcome"; FORMATS.md "The career"): miles to the nearest
       place each side holds, the share of each plane of his flight lost, what there is to rate, ground targets hit, friends brought down */
    {const mile=1609.344,near=sd=>{let b=1e18;for(const d of held)if(d.side===sd)b=Math.min(b,Math.hypot(d.p[0]-P.x,d.p[1]-P.z));return b/mile;},lost=e=>e.dead?1:e.hp0?Math.max(0,Math.min(1,1-e.hp/e.hp0)):0,g=ground.groupState('target'),bl=M.balloons,es=M.escorts;
     const mineR=M.flights&&M.flights.find(r=>r.mine),crewOut=(mineR?mineR.planes:M.ours).filter(e=>e!==me).map(e=>({no:e.rosterNo!=null?e.rosterNo:e.aceNo!=null?'a'+e.aceNo:null,name:e.pilot||'',dead:!!e.dead,down:!!(e.down||e.gone&&!e.landedAt),hurt:lost(e),kills:(M.killsBy.get(e)||[]).slice()}));
     Object.assign(M.outcome,{crew:crewOut,plane:ctx.myId,leader:FILE?MIS0().player.position===0:true,time:M.time,flight:[me,...(mineR?mineR.planes.filter(e=>e!==me):M.ours)].map(lost),flightKills:M.flightKills,where:{home:FILE&&M.landAt?!me.p.crashed&&Math.hypot(M.landAt[0]-P.x,M.landAt[1]-P.z)<mile:M.homeT>5,   /* (game, 0x46b330) home: within a mile of his own aerodrome, and not crashed */
       friend:near(mySide),enemy:near(foeSide)},
      rate:kind==='escort'?{table:'escort',achieved:es.length?es.reduce((a,e)=>a+lost(e),0)/es.length:0,reached:es.some(e=>e.reached)}:kind==='ground'?{table:'attack',achieved:g.share,nearest:M.nearest/mile}:kind==='balloon'?{table:'attack',achieved:bl.length?bl.filter(e=>e.dead).length/bl.length:0,nearest:M.nearest/mile}:{table:'patrol',achieved:M.flightKills},
      game:FILE?{type:FT.type,table:RATE[FT.type]||null,name:FILE.dsc&&FILE.dsc.name}:null,
      /* (game) what he did himself: the share he took of each target and each plane, hit or brought down; rounds on friends; and
         his own wounds, by the damage tables' throw (flight/damage.js), for the career's conduct, score and hospital */
      ground:[...tl.dealt].filter(([x])=>x.name).map(([x,share])=>({id:x.name,share:Math.min(1,share)})),
      dealt:fight.planes.filter(e=>e!==me&&e.planeId!=null&&e.dealt&&e.dealt.has(me)).map(e=>({plane:e.planeId,ace:e.aceNo!=null,friend:e.side===mySide,share:Math.min(1,e.dealt.get(me).share),rounds:e.dealt.get(me).rounds,lost:!!e.dead,mine:e.by===me})),
      razed:tl.razed.filter(r=>r.target.name).map(r=>({id:r.target.name,how:r.how,friend:r.target.side===mySide})),
      wound:me.dmg?me.dmg.pilot.wound:null,friendly:{kills:M.myFriendly.slice(),at:M.friendlyAt.slice(),foeAt:M.killAt.slice()}});}
    M.result={grade,success:grade>=5,outcome:M.outcome,short:grade>=5?'success':grade>=4?'inconclusive':'failed',lines,numbers:n,time:M.time};
    if(ctx.ui&&ctx.ui.debrief)ctx.ui.debrief(M);}
  M.finish=finish;
  M.end=()=>{for(const w of wrecks){scene.remove(w);w.traverse(n=>{if(n.geometry)n.geometry.dispose();if(n.material)n.material.dispose();});}wrecks.length=0;/* buildings knocked flat stand again for the next mission */for(const r of squashed){const a=r.mesh.geometry.attributes.position;for(let i=0;i<r.count;i++)a.setY(r.start+i,r.orig[i]);a.needsUpdate=true;r.orig=null;}squashed.length=0;for(const c of cables){scene.remove(c.l);c.l.geometry.dispose();c.l.material.dispose();}ground.clear();fight.onKill=null;if(fight.setGround)fight.setGround(null);};
  M.drop=()=>ground.drop(me);
  /* ----- the full autopilot: a computer pilot in his seat, flying the mission as the other flights' pilots do (the
     original's takes off, flies the route, fights and goes home by itself: seen under Wine, 2 January 2027). The fight,
     the route, the take-off and the landing are the ones every computer pilot has (flight/fight.js, flightplan.js,
     airfield.js); the run at a ground target is ours, as is how good a pilot he is ----- */
  const AP={on:false,skill:.8};
  M.autopilot=on=>{if(on===AP.on)return;AP.on=on;me.phase=null;me.route=null;me.lead=null;me.slot=null;me.holding=false;me.passive=false;AP.run=null;
    if(on){AP.was=me.skill;me.skill=AP.skill;me.bust={has:()=>true};me.wp=0;const mr=M.flights&&M.flights.find(r=>r.mine),L=mr&&mr.planes[0];
      if(L&&L!==me&&!L.dead&&!L.down&&!L.gone){me.lead=L;me.slot={x:-40,y:-8,z:32};}}
    else{me.skill=AP.was;me.bust=null;}};
  const AFP=root.RabFlyAirfield||(typeof require!=='undefined'?require('../flight/airfield.js'):null);
  /* a run at the target: in level, each bomb let go when it would fall on something still standing; out past it and round
     again; with no bombs left, down at it with the guns from 250 m, and up again before the ground */
  function strike(dt){const T0=M.ground.targets.filter(x=>!x.dead&&x.group==='target');if(!T0.length)return null;const p=me.p,P=p.pos,A=AFP.axes(p),bombs=ground.bombs(me)>0,V0=Math.max(20,p.speed);
    let c=AP.run&&AP.run.at;if(!c||c.dead){let b=1e18;for(const x of T0){const d=Math.hypot(x.x-P.x,x.z-P.z);if(d<b){b=d;c=x;}}if(!AP.run)AP.run={out:0};AP.run.at=c;}
    const R=AP.run,dx=c.x-P.x,dz=c.z-P.z,d=Math.hypot(dx,dz),to=AFP.headingTo(P.x,P.z,c.x,c.z),off=Math.atan2(Math.sin(to-A.yaw),Math.cos(to-A.yaw)),g=hAt(P.x,P.z);let gr=Math.max(g,c.y);for(const k of [200,500])gr=Math.max(gr,hAt(P.x+A.f.x*k,P.z+A.f.z*k));
    const over=bombs?170:250,vs=p.vs||p.vstall||22;
    if(!R.out&&(d<(bombs?30:140)||d<500&&Math.abs(off)>1)){R.out=1;R.h=A.yaw;}
    if(R.out&&d>(bombs?1100:1300))R.out=0;
    const lvl=(y,h)=>{const vy=p.vel?p.vel.y:0,want=clamp((y-P.y)*.12,-6,4),i=AFP.hold(p,A,h,0,{bank:.9});i.pitch=clamp((want-vy)/V0*3.2+Math.abs(A.bank)*.45,-.6,.85);i.throttle=1;return i;};
    let i;if(R.out)i=lvl(gr+over,R.h);
    else if(!bombs&&d<900&&Math.abs(off)<.35&&!R.pull){const pit=-Math.atan2(P.y-(c.y+c.top*.4),d);i=AFP.hold(p,A,to,pit,{bank:.6});i.throttle=V0>vs*2.2?.2:.7;
      const dir=V(T,dx,c.y+c.top*.4-P.y,dz).normalize();i.fire=d<480&&A.f.dot(dir)>.9985;if(P.y-g<55||d<170){R.out=1;R.h=A.yaw;}}
    else i=lvl(gr+over,to);
    if(bombs){R.wait=(R.wait||0)-dt;const vy=p.vel?p.vel.y:0,h=Math.max(1,P.y-c.y),tf=(vy+Math.sqrt(Math.max(0,vy*vy+19.62*h)))/9.81,run=V0*Math.cos(A.pitch)*tf*(1-.01*tf),fx=P.x+A.f.x/Math.max(.2,Math.hypot(A.f.x,A.f.z))*run,fz=P.z+A.f.z/Math.max(.2,Math.hypot(A.f.x,A.f.z))*run;
      if(!(R.wait>0)&&Math.abs(A.bank)<.5&&T0.some(x=>Math.hypot(x.x-fx,x.z-fz)<Math.max(9,x.r*.5))){M.drop();R.wait=.45;}}
    if(p.speed<vs*1.35)i.pitch=Math.min(i.pitch,(p.speed/vs-1.1)*2);return i;}
  const clamp=(v,a,b)=>v<a?a:v>b?b:v;
  M.fly=dt=>{/* the stick for this step */if(!AP.on)M.autopilot(true);const p=me.p;
    /* on his field: still until he is cleared, then off with the others' take-off */
    if(FILE&&p.onGround&&!M.hasUp&&AFP){if(!me.phase)AFP.takeoff(me,{heading:M.standing&&M.standing()!=null?M.standing():AFP.axes(p).yaw,wait:Infinity,climb:(ctx.sky&&ctx.sky.airfield&&ctx.sky.airfield.climb)||150});if(M.cleared)me.phase.wait=0;}
    if(M.hasUp&&p.onGround&&!me.phase)return {pitch:.6,roll:0,yaw:0,throttle:0,brake:1,fire:false};
    if(M.landing&&!me.phase&&M.landMe)M.landMe(!!M.landCleared);
    /* badly hurt he gives the job up and goes straight home */
    const hurt=!!(me.dmg&&me.dmg.hurt);if(hurt&&!me.phase){me.bust=null;me.lead=null;if(me.mind.foe&&me.mind.foe.still)me.mind.foe=null;if(me.route&&me.wp<M.wps.length){me.wp=M.wps.length;me.holding=false;}}
    if(!me.phase){const L=me.lead;if(L&&(L.dead||L.down||L.gone||L.phase&&L.phase.kind==='land'&&!M.landing||L.routeDone&&!M.escorts.includes(L)&&!M.landing))me.lead=null;
      /* those he was sent to guard, when they are in the air: he keeps over and behind them till they are home */
      if(kind==='escort'&&!hurt){const w=M.escorts.find(e=>!e.dead&&!e.down&&!e.gone&&!e.home&&!e.phase);if(w&&(!me.lead||M.escorts.includes(me.lead))){if(me.lead!==w){me.lead=w;me.slot={x:60,y:130,z:170};}}else if(!w&&M.escorts.includes(me.lead))me.lead=null;}
      /* his route, and home at the end of it: over the field he is to land on, or back over his own side */
      if(!me.lead&&M.wps.length){const k=Math.min(M.myLeg|0,M.wps.length-1);if(!me.route){const h=M.home,f=V(T,h.x,Math.max(hAt(h.x,h.z)+420,Math.min(h.y,900)),h.z);me.route=M.wps.concat([f]);me.wp=k;}if(me.wp<k&&!me.holding)me.wp=k;
        if(me.wp>=M.wps.length)M.goingHome=true;}
      /* his target, when it is on the ground: gone for from two miles and a half off, unless an enemy plane is near */
      if(kind==='ground'&&!hurt&&M.target&&M.target.p&&ground.groupState('target').share<.9&&(M.strikeT||0)<600&&Math.hypot(M.target.p[0]-p.pos.x,M.target.p[1]-p.pos.z)<4000
        &&!fight.planes.some(q=>q.side===foeSide&&!q.dead&&!q.down&&!q.still&&q.p.pos.distanceTo(p.pos)<1200)){const i=strike(dt);if(i){M.strikeT=(M.strikeT||0)+dt;return i;}}
      /* a balloon he was sent for, seen from as far */
      if(M.balloons.length){const b=M.balloons.find(x=>!x.dead&&x.p.pos.distanceTo(p.pos)<4500);me.sight=b?4500:3000;
        if(me.mind.foe&&me.mind.foe.still&&(AP.busting=(AP.busting||0)+dt)>600){me.bust=null;me.mind.foe=null;}}}   /* ten minutes at it without luck: he goes home */
    return fight.pilot(me,dt);};
  return M;}

/* a landmark's ground objects where the page sets them out (rbmain.js places()): its layout lo02 KK NN, groups of class 13
   and 14 being layouts themselves, turned with their place; positions in metres, as the map's. For tests and for any page
   that has not set them out itself. */
function layoutObjects(files,m,at,heightAt,division){const hex=x=>x.toString(16).padStart(2,'0'),FT=.3048,out=[];   /* division: m is one of brigadeN.dat, laid out as it stands (its turn is the page's, rbmain.js) */
  const lay=(name,ox,oz,yaw,depth)=>{if(!files.has(name)||depth>3)return;for(const o of R.layout(files.get(name))){const c=Math.cos(yaw),sn=Math.sin(yaw),lx=o.x*FT,lz=-o.y*FT,x=ox+lx*c+lz*sn,z=oz-lx*sn+lz*c,h=yaw-o.heading*Math.PI/180;
    if(o.cls===0x13||o.cls===0x14){lay('lo'+hex(o.cls)+hex(o.no)+'00.dat',x,z,h,depth+1);continue;}out.push({cls:o.cls,no:o.no,x,y:heightAt(x,z)+o.z*FT,z,heading:h});}};
  if(division){lay('lo01'+hex(m.layout)+'00.dat',at[0],at[1],0,0);return out;}
  lay('lo02'+hex(m.kindNo)+hex(m.layout)+'.dat',at[0],at[1],-(m.heading||0)*Math.PI/180,0);return out;}

/* the ruleset's landing (sky.yaml airfield, feet and miles an hour) as flight/airfield.js takes it; what it does not give is that file's own */
function landRules(a){const F=.3048,M=.44704,D=Math.PI/180,o={},put=(k,v)=>{if(v===v&&v!=null)o[k]=v;},C=k=>a[k+'_r']?{r:a[k+'_r']*F,h:a[k+'_h']*F,v:(k==='again'?a.again_mph:a.circle_mph)*M}:null;
  const c={wait:C('wait'),join:C('join'),short:C('short'),again:C('again')};if(c.wait&&c.join&&c.short&&c.again)o.circle=c;
  put('below',a.below*F);put('far',a.far*F);put('slide',a.slide);put('turnIn',a.turn_in);put('slope',a.slope);put('top',a.top*F);put('low',a.keep_h*F);put('speedAt',a.speed_at*M*Math.pow(1/F,.25));put('off',a.off*D);put('across',a.across*D);put('grace',a.grace);return o;}

/* ---------- the page: the hangar's list, the target list, Bomb and End, the brief and the debrief ---------- */
function install(ui){if(typeof document==='undefined'||!ui||!ui.mission)return null;const sel=ui.mission,before=[...sel.options].find(o=>o.value==='free')||null;
  for(const k of KINDS){if([...sel.options].some(o=>o.value===k.id))continue;const o=document.createElement('option');o.value=k.id;o.textContent=k.label;o.title=k.title;sel.insertBefore(o,before);}
  sel.title='What to fly. Hover over a mission for what it asks. Dogfight, free flight, or Free move (no flying and no crashing, to look about and take pictures)';
  const tg=document.createElement('select');tg.id='rbtarget';tg.title='What to attack: the nearest one behind the enemy\'s lines';for(const x of TARGETS){const o=document.createElement('option');o.value=x.kind;o.textContent=x.label;tg.append(o);}
  sel.after(tg);const sync=()=>{tg.hidden=sel.value!=='ground';};sel.addEventListener('change',sync);sync();
  const st=document.createElement('style');st.textContent='#rbtarget{background:#151a20;color:#ddd;border:1px solid #5b6470;border-radius:6px;padding:5px 8px;font:inherit}#rbtarget[hidden]{display:none}';document.head.append(st);
  /* the brief, the debrief, Bomb and End are the flight games' shared ones (flight/missionui.js) */
  const P=root.RabFlyMissionUI.create({flybar:ui.flybar,again:ui.again,back:ui.back,prefix:'rb'});
  return {show:P.show,debrief:P.debrief,hide:P.hide,get target(){return +tg.value;},get briefing(){return P.briefing;}};}

const api={crew:(ctx,o,rnd)=>crew(ctx,o,rnd),KINDS,wingmenFor,TARGETS,wants,load,start,install,layoutObjects,landRules,get cached(){return cache?cache.data:null;}};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBMission=api;
})(typeof window!=='undefined'?window:globalThis);
