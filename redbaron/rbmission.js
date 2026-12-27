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
/* our own words where the game's strings are not to hand */
const OWN={1:'The mission was',2:'a failure.',3:'not much use.',4:'inconclusive.',5:'a success.',6:'a good success.',7:'an outstanding success.',
  16:'Losses in your flight were',19:'light.',21:'moderate.',23:'heavy.',25:'Your flight came through without loss.',18:'Losses among the two-seaters were',27:'Every two-seater came home.',
  28:'The target',29:'The balloon',33:'was destroyed.',34:'was badly damaged.',35:'was slightly damaged.',36:'was not damaged.',38:'You dealt',39:'the enemy heavy losses.',42:'the enemy some losses.',40:'the enemy light losses.',41:'the enemy no real losses.',
  200:'aerodrome',203:'rail yard',204:'bridge',205:'factory',202:'supply dump',210:'balloon'};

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
  /* a career's mission (redbaron/rbcareer.js): its own squadron, date and aerodrome */
  if(ctx.career){const sq=data.squadrons.find(x=>x.id===ctx.career.squadron),b=sq&&C.baseOn(sq,ctx.career.day),a=b!=null&&aeros.get(b);if(sq&&a&&inMap(a.p,200))mine={sq,day:ctx.career.day,aero:a};}
  if(!mine){const c=[];for(const sq of data.squadrons){if(sq.side!==mySide)continue;for(const sp of sq.planes){if(sp.plane!==ctx.myId)continue;for(let d=sp.from;d<=Math.min(sp.to,C.day(1918,11,11));d+=10){const b=C.baseOn(sq,d),a=b!=null&&aeros.get(b);if(a&&inMap(a.p,500))c.push({sq,day:d,aero:a});}}}
    if(c.length)mine=pick(c);}
  let day=mine?mine.day:ctx.career?ctx.career.day:null;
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
  const kind=ctx.kind,K=KINDS.find(x=>x.id===kind)||KINDS[0];const M={kind,label:K.label,game:ctx.data&&data.briefs.get(K.game)||K.label.toLowerCase(),day,date:C.dateText(day),squadron:mine?mine.sq.name:'',base:mine?mine.aero.m.name:'',
    over:false,done:false,result:null,time:0,wps:[],wp:0,ours:[],theirs:[],escorts:[],balloons:[],recon:[],target:null,aa:[],
    lostOurs:0,lostEscort:0,lostTheirs:0};
  const ground=FM.create(T,scene,{heightAt:hAt,fight});M.ground=ground;if(fight.setGround)fight.setGround(ground.hitGround);
  const spawn=(id,o)=>{const e=ctx.spawn(id,o);if(e){e.planeId=id;if(o.ace){e.name=(ctx.names[id]||'')+' ('+o.ace.name+')';e.isAce=true;}}return e;};
  const flight=(ids,n,pos,q,side,opt)=>{const out=[];for(let i=0;i<n;i++){const id=pick(ids);const off=V(T,(i%2?1:-1)*(25+18*i),(i?-8*i:0),20*i).applyQuaternion(q);
      const e=spawn(id,Object.assign({pos:pos.clone().add(off),quat:q.clone(),side},opt&&opt(i,out)));if(e)out.push(e);}return out;};
  const place=(e,pos,q)=>{e.p.pos.copy(pos);e.p.quat.copy(q);};
  /* where we start: on our side of the front, near the front point chosen, a few km back */
  const nearMid=front.slice().sort((a,b)=>Math.hypot(a[0]-t.centre[0],a[1]-t.centre[1])-Math.hypot(b[0]-t.centre[0],b[1]-t.centre[1]));
  const F0=nearMid[Math.min(nearMid.length-1,Math.floor(rnd()*Math.min(4,nearMid.length)))];
  const along=(f,dist)=>{/* the front point about dist away from f, along the line */let b=null,bd=1e18;for(const g of front){const q=Math.abs(Math.hypot(g[0]-f[0],g[1]-f[1])-dist);if(q<bd&&g!==f){bd=q;b=g;}}return b||into(f,foeSide,dist*.3);};
  const nat=Math.max(0,C.NATION.indexOf(mine?mine.sq.nation:(mySide==='german'?'german':'british'))),nm=data.names&&data.names[nat];
  const wing=(n,lead,slots)=>{for(let i=0;i<n;i++){const ace=i===0&&ourAces.length?pick(ourAces):null,sl=slots[i];
    const e=spawn(ctx.myId,Object.assign({pos:lead.p.pos.clone().add(V(T,sl.x,sl.y,sl.z).applyQuaternion(lead.p.quat)),quat:lead.p.quat.clone(),side:mySide,lead,slot:sl,skill:ace?Math.min(1,ace.skills.reduce((a,b)=>a+b,0)/5e5):.55,ace},crew(ctx,{ace,level:mine?mine.sq.qualityNo:null},rnd)||{}));
    if(e){e.pilot=ace?ace.name:nm?pick(nm.first)+' '+pick(nm.last):'';if(e.pilot&&!ace)e.name=(ctx.names[ctx.myId]||'')+' ('+e.pilot+')';M.ours.push(e);}}};
  const enemy=(ids,n,pos,q,o)=>{const ace=aces.length&&ids===foeFighters&&rnd()<.6?pick(aces):null,fsq=foeSq.length?pick(foeSq).sq:null;   /* a generic pilot is his squadron's quality (the game's rule) */
    if(ids===foeFighters){if(ctx.foePlane!=null&&flyable(ctx.foePlane))ids=[ctx.foePlane];if(ctx.foes>0)n=Math.min(4,ctx.foes|0);}   /* a single mission made in the rooms (rbrooms.js): its enemy plane and how many */const out=flight(ids,n,pos,q,foeSide,(i,prev)=>Object.assign({skill:i===0&&ace?Math.min(1,ace.skills.reduce((a,b)=>a+b,0)/5e5):Math.max(0,Math.min(1,(ctx.skill==null?.45:ctx.skill)+(rnd()-.5)*.2)),ace:i===0?ace:null,lead:i?prev[0]:null,slot:{x:(i%2?1:-1)*35,y:5,z:35}},crew(ctx,{ace:i===0?ace:null,level:fsq?fsq.qualityNo:null},rnd)||{},o||{}));M.theirs.push(...out);if(ace)M.ace=ace.name;return out;};
  let startAt,startTo;
  if(kind==='patrol'){const F1=along(F0,4000),F2=along(F1,4000);M.wps=[F0,F1,F2].map(f=>air(f,1200));startAt=into(F0,mySide,3000);startTo=F0;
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
  const squashed=[];function squash(ob){for(const r of ob.ranges||[]){const a=r.mesh.geometry.attributes.position;if(!r.orig){r.orig=new Float32Array(r.count);for(let i=0;i<r.count;i++)r.orig[i]=a.getY(r.start+i);squashed.push(r);}for(let i=r.start;i<r.start+r.count;i++)a.setY(i,ob.y+(r.orig[i-r.start]-ob.y)*.12);a.needsUpdate=true;}}
  /* the player and the wingmen */
  if(!inMap(startAt,800))startAt=[Math.max(800,Math.min(size[0]-800,startAt[0])),Math.min(-800,Math.max(-size[1]+800,startAt[1]))];
  /* home: well back over our side, behind the front point nearest the start */
  {const f=toFront(startAt[0],startAt[1]).p,h=sideAt(startAt[0],startAt[1])===mySide&&toFront(startAt[0],startAt[1]).d>2000?startAt:into(f,mySide,3000);M.home=air(h,1100);}
  me.p.pos.copy(air(startAt,1100));me.p.quat.copy(facing(startAt,startTo));me.p.speed=Math.max(me.p.speed,me.p.vstall*1.6);
  if(kind==='escort'){const a=M.escorts[0];if(a){me.p.pos.copy(a.p.pos).add(V(T,-60,250,180).applyQuaternion(a.p.quat));me.p.quat.copy(a.p.quat);}}
  const nw=ctx.wingmen!=null?Math.max(0,Math.min(3,ctx.wingmen|0)):kind==='balloon'||kind==='intercept'?1:2;wing(nw,me,[{x:-45,y:-10,z:35},{x:45,y:-15,z:40},{x:0,y:-20,z:75}]);
  if(kind==='ground'){ground.setBombs(me,isFighter(ctx.myId)?4:8);for(const a of M.aa)ground.flak(me,a,()=>!a.dead);}
  else if(kind==='balloon'||kind==='patrol'){/* their guns along the front near the balloons */}
  M.bombsFull=ground.bombs(me);M.targets=ground.targets.length;
  M.myKills=[];M.aceKills=0;M.killAt=[];M.myFriendly=[];M.friendlyAt=[];M.flightKills=0;   /* the last four: what the career's conduct and rating rules ask (rbcareer.js) */
  fight.onKill=(v,by)=>{if(v.side===mySide){if(M.escorts.includes(v))M.lostEscort++;else if(v!==me)M.lostOurs++;if(by===me&&v!==me&&v.planeId!=null){M.myFriendly.push(v.planeId);M.friendlyAt.push(M.time);}}else{M.lostTheirs++;if(by===me||M.ours.includes(by))M.flightKills++;if(by===me&&v.planeId!=null){M.myKills.push(v.planeId);M.killAt.push(M.time);if(v.isAce)M.aceKills++;}}};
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
    kind==='patrol'?'Fly the three waypoints along the front.':kind==='intercept'?'Two enemy two-seaters are heading for '+(M.target.name||'our lines')+'. Bring them down.':
    kind==='escort'?'Take the two-seaters to '+(M.target.name||'their target')+' and back over our lines.':kind==='balloon'?'Burn the enemy balloon'+(M.balloons.length>1?'s':'')+' behind his lines.':
    'Bomb and strafe '+tname()+'. B drops a bomb ('+ground.bombs(me)+').',(M.ours.length?'Wingmen: '+M.ours.map(e=>e.pilot||e.name).join(', ')+'. ':'')+(M.ace?'Look out for '+M.ace+'.':'')].filter(Boolean);
  /* ----- each frame ----- */
  let foesSpawned=kind!=='escort';
  M.step=dt=>{if(M.over)return;M.time+=dt;ground.step(dt);for(const c of cables)c.l.visible=!c.b.dead;
    const P=me.p.pos;if(M.target&&M.target.p){const d=Math.hypot(M.target.p[0]-P.x,M.target.p[1]-P.z);if(!(M.nearest<=d))M.nearest=d;}   /* how near he came to the target */
    if(kind==='patrol'||kind==='escort'){const w=M.wps[M.wp];if(kind==='patrol'&&w&&Math.hypot(w.x-P.x,w.z-P.z)<900)M.wp++;}
    if(kind==='escort'){const live=M.escorts.filter(e=>!e.dead);if(!foesSpawned&&live.some(e=>sideAt(e.p.pos.x,e.p.pos.z)===foeSide)){foesSpawned=true;M.spawnFoes();}
      for(const e of live){if(!e.reached&&e.wp>=1)e.reached=true;if(e.reached&&e.routeDone)e.home=true;}
      M.wp=live.some(e=>e.reached)?1:0;}
    /* done? */
    if(!M.done){if(kind==='patrol')M.done=M.wp>=M.wps.length;
      else if(kind==='intercept')M.done=M.recon.every(e=>e.dead);
      else if(kind==='escort')M.done=M.escorts.length>0&&M.escorts.every(e=>e.dead||e.home);
      else if(kind==='balloon')M.done=M.balloons.every(e=>e.dead);
      else M.done=ground.groupState('target').share>=.5;}
    if(kind==='intercept'&&M.recon.some(e=>!e.dead&&e.routeDone))M.escaped=true;
    if(kind==='intercept'&&M.recon.every(e=>e.dead||e.routeDone)&&!M.done)M.done=true;
    const dead=me.dead||me.p.crashed;
    /* home: done, over our side well back from the front, and no enemy near, for five seconds */
    const home=M.done&&sideAt(P.x,P.z)===mySide&&toFront(P.x,P.z).d>1500&&!fight.planes.some(q=>q.side===foeSide&&!q.dead&&!q.still&&q.p.pos.distanceTo(P)<1500);
    M.homeT=home?(M.homeT||0)+dt:0;
    if(dead||M.homeT>5||(M.done&&me.p.onGround))finish();};
  /* ----- the HUD's line ----- */
  M.line=()=>{if(M.over)return K.label+': '+(M.result?M.result.short:'over');const P=me.p.pos;let s=K.label+': ';
    if(M.done)s+='done. Fly home over our lines, or End.';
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
    const n=[['Kills',kills],['Hits',(fight.planes[0].hits||0)+tl.hits],['Wingmen lost',M.lostOurs+' of '+M.ours.length]];
    if(kind==='ground'){const g=ground.groupState('target');n.push(['Targets',g.dead+' of '+g.of+' destroyed'],['Bombs',tl.dropped+' dropped, '+tl.bombHits+' on target']);}
    if(kind==='escort')n.push(['Two-seaters home',M.escorts.filter(e=>e.home).length+' of '+M.escorts.length]);
    if(kind==='intercept')n.push(['Two-seaters down',M.recon.filter(e=>e.dead).length+' of '+M.recon.length]);
    if(kind==='balloon')n.push(['Balloons',M.balloons.filter(e=>e.dead).length+' of '+M.balloons.length+' burned']);
    if(dead)lines.push(me.p.crashed?'You crashed.':'You were shot down.');
    const P=me.p.pos;M.outcome={grade,kills:M.myKills.slice(),aceKills:M.aceKills,quality:M.quality,down:dead?(me.falling?'shot':'crashed'):null,overEnemy:sideAt(P.x,P.z)===foeSide,hurt:me.hp0?Math.max(0,Math.min(1,1-me.hp/me.hp0)):0};
    /* what the game's own career rules ask of a flight (rbcareer.js "outcome"; FORMATS.md "The career"): miles to the nearest
       place each side holds, the share of each plane of his flight lost, what there is to rate, ground targets hit, friends brought down */
    {const mile=1609.344,near=sd=>{let b=1e18;for(const d of held)if(d.side===sd)b=Math.min(b,Math.hypot(d.p[0]-P.x,d.p[1]-P.z));return b/mile;},lost=e=>e.dead?1:e.hp0?Math.max(0,Math.min(1,1-e.hp/e.hp0)):0,g=ground.groupState('target'),bl=M.balloons,es=M.escorts;
     Object.assign(M.outcome,{plane:ctx.myId,leader:true,time:M.time,flight:[me,...M.ours].map(lost),flightKills:M.flightKills,where:{home:M.homeT>5,friend:near(mySide),enemy:near(foeSide)},
      rate:kind==='escort'?{table:'escort',achieved:es.length?es.reduce((a,e)=>a+lost(e),0)/es.length:0,reached:es.some(e=>e.reached)}:kind==='ground'?{table:'attack',achieved:g.share,nearest:M.nearest/mile}:kind==='balloon'?{table:'attack',achieved:bl.length?bl.filter(e=>e.dead).length/bl.length:0,nearest:M.nearest/mile}:{table:'patrol',achieved:M.flightKills},
      ground:ground.targets.filter(x=>x.name&&x.hp<x.strength).map(x=>({id:x.name,share:x.dead?1:1-x.hp/x.strength})),friendly:{kills:M.myFriendly.slice(),at:M.friendlyAt.slice(),foeAt:M.killAt.slice()}});}
    M.result={grade,success:grade>=5,outcome:M.outcome,short:grade>=5?'success':grade>=4?'inconclusive':'failed',lines,numbers:n,time:M.time};
    if(ctx.ui&&ctx.ui.debrief)ctx.ui.debrief(M);}
  M.finish=finish;
  M.end=()=>{/* buildings knocked flat stand again for the next mission */for(const r of squashed){const a=r.mesh.geometry.attributes.position;for(let i=0;i<r.count;i++)a.setY(r.start+i,r.orig[i]);a.needsUpdate=true;r.orig=null;}squashed.length=0;for(const c of cables){scene.remove(c.l);c.l.geometry.dispose();c.l.material.dispose();}ground.clear();fight.onKill=null;if(fight.setGround)fight.setGround(null);};
  M.drop=()=>ground.drop(me);
  return M;}

/* a landmark's ground objects where the page sets them out (rbmain.js places()): its layout lo02 KK NN, groups of class 13
   and 14 being layouts themselves, turned with their place; positions in metres, as the map's. For tests and for any page
   that has not set them out itself. */
function layoutObjects(files,m,at,heightAt){const hex=x=>x.toString(16).padStart(2,'0'),FT=.3048,out=[];
  const lay=(name,ox,oz,yaw,depth)=>{if(!files.has(name)||depth>3)return;for(const o of R.layout(files.get(name))){const c=Math.cos(yaw),sn=Math.sin(yaw),lx=o.x*FT,lz=-o.y*FT,x=ox+lx*c+lz*sn,z=oz-lx*sn+lz*c,h=yaw-o.heading*Math.PI/180;
    if(o.cls===0x13||o.cls===0x14){lay('lo'+hex(o.cls)+hex(o.no)+'00.dat',x,z,h,depth+1);continue;}out.push({cls:o.cls,no:o.no,x,y:heightAt(x,z)+o.z*FT,z,heading:h});}};
  lay('lo02'+hex(m.kindNo)+hex(m.layout)+'.dat',at[0],at[1],0,0);return out;}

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

const api={crew:(ctx,o,rnd)=>crew(ctx,o,rnd),KINDS,TARGETS,wants,load,start,install,layoutObjects,get cached(){return cache?cache.data:null;}};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBMission=api;
})(typeof window!=='undefined'?window:globalThis);
