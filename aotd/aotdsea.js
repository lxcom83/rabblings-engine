/* Rabblings Engine: Aces of the Deep, the boat at sea: one mission or one war patrol, run on the shared sea parts
   (sea/world.js with sea/sub.js, sea/ships.js, sea/torpedo.js, sea/escort.js, sea/air.js, sea/damage.js) with the
   game's own figures (aotd/aotdgame.js) and rules (rulesets/aotd/). Our own code; no DOM, node runs whole patrols.

     RabAotdSea.create({G, mission, rules: {sea, damage, realism}, words: LANGUAGE.TXT's lines, seed}) -> P
       P.world             the sea/world.js world (boat, ships, torps, charges, contacts, planes)
       P.step(dt)          real seconds; the game's time runs P.speed times faster (time compression, the game's own
                           steps up to 4096), and drops back to 1 when something needs the captain (world.alert)
       P.order(what, v)    the captain's orders: 'telegraph' (stop, 1/3, 2/3, full, flank, back), 'rudder', 'course',
                           'depth' (surface, periscope, crash, metres), 'blow', 'scope', 'silent', 'lock' (target id or
                           'nearest' to a bearing), 'fire' (tube number, or 'next'), 'load' (tube, torpedo name), 'gun'
                           ('man', 'unman', 'fire'), 'speed' (time compression up or down), 'home' (end the patrol), 'end'
       P.log               [{t, text}] the captain's log (F8), the crew's reports and the radio's messages
       P.over              null | {why, lost, won}   P.report() -> what the menus take (aotd/aotdrooms.js result)
       P.lat, P.lon        where the boat is on the game's chart (a war patrol)
       P.damage            sea/damage.js, the boat's 36 parts                       P.realism  the boxes in force */
(function(root){
'use strict';
const need=(g,p)=>root[g]||require(p);
const AF=root.RabAotd||(typeof require==='function'?require('./aotdfiles.js'):null);
const HU=need('RabAotdHunt','./aotdhunt.js'),ES=need('RabSeaEscort','../sea/escort.js'),WD=need('RabSeaWorld','../sea/world.js'),SH=need('RabSeaShips','../sea/ships.js'),TP=need('RabSeaTorpedo','../sea/torpedo.js'),AIR=need('RabSeaAir','../sea/air.js'),DM=need('RabSeaDamage','../sea/damage.js'),GM=need('RabAotdGame','./aotdgame.js');
const CRR=need('RabAotdCareer','./aotdcareer.js'),BDU=need('RabAotdBdu','./aotdbdu.js'),RabDay=(y,m,d)=>CRR.dayOf(y,m,d);
const KN=1852/3600,TAU=Math.PI*2,clamp=(v,a,b)=>v<a?a:v>b?b:v;
const deg=a=>((Math.round(a*180/Math.PI)%360)+360)%360;
function create(o){const G=o.G,M=o.mission||{kind:'convoy',choices:{}},RU=o.rules||{},SEA=RU.sea||{},MI=SEA.mission||{},PA=SEA.patrol||{},W8=o.words||[];
  const seed=o.seed||((Date.now()&0x7fffffff)|1),R=GM.rng(seed);
  /* a war patrol puts to sea at noon by the sun (seen in DOSBox: 15 Nov 39 11:45, 23 Jul 42 12:06, 13 Aug 42 12:04): the
     simulator's day is the sun's local time, and noon is 12:00 less the equation of time (0x10AA8: days from 21 March, B
     their share of 365 as a turn, 2 x (161546 sin 2B - 125174 sin (B + 0x3777)) / 32768 minutes; 0x108B4, 0x2E482) */
  function patrolHour(day){if(!(day>0))return 12;const t=new Date(Date.UTC(1900,0,1)+day*86400000),y=t.getUTCFullYear();let d=Math.round((t-Date.UTC(y,2,21))/86400000);if(d<0)d+=365;
    const B=d*65536/365/65536*TAU,eot=2*(161546*Math.sin(2*B)-125174*Math.sin(B+0x3777/65536*TAU))/32768;return Math.floor(720-eot)/60;}
  const real=Object.assign({boxes:{}},o.realism||M.realism||{}),box=k=>!!(real.boxes&&real.boxes[k]);
  const ch=M.choices||{},career=M.career||null,period=career?Math.min(7,career.period):ch.period|0;
  /* ---- the world, by the kind of mission */
  let wo;const P_SAVED={};
  if(M.kind==='patrol'){const type=career.type;wo=GM.mission(G,'convoy',{sub:type,crew:career.crew,period,convoy:0,escort:0,time:1,weather:0},SEA,seed);delete wo.convoy;wo.mode='free';wo.ships=[];
    wo.hour=patrolHour(career.day);}
  else if(M.kind==='historic'){/* the boat, the part of the war, where the convoy lies and its heading: read from the mission's own
     article (aotdgame.js historic: reading); what an article does not say is ours */
    const n=ch.mission|0,has=v=>v!==undefined&&v!==null;
    const SV=M.save||null;   /* the CD's own saved set-up for it (SIM/SAVE/HISTnn.SAV, aotdfiles.js histSave): its boat, part of the war, time of day, convoy and escorts */
    wo=GM.mission(G,'convoy',{sub:SV&&SV.boat&&G.boats[SV.boat.type]?SV.boat.type:has(ch.sub)?ch.sub:3,crew:1,period:SV?Math.min(7,SV.period):has(ch.period)?ch.period:[0,1,2,3,4,5,6,7][n%8],convoy:1,escort:n%4,time:n%4,weather:0},SEA,seed);if(has(ch.course))wo.course=ch.course;
    if(SV&&!SV.merchants.length&&SV.warships.length&&SV.boat){/* no convoy in the save: a warship and her escorts (Block Island), each where the save has her from the boat */
      const ww=GM.mission(G,'warship',{sub:wo.boat?SV.boat.type:3,crew:1,period:Math.min(7,SV.period),escort:1,time:0,weather:0},SEA,seed);
      const at=(q,spec,kn)=>[spec,{x:q.x-SV.boat.x,z:-(q.z-SV.boat.z),heading:has(ch.course)?ch.course:0,kn:Math.min(spec.top||15,kn),name:spec.name}];
      const byRow=(L,r)=>L.find(q=>q.row===r);ww.ships=[];for(const w of SV.warships){const t=byRow(G.warships,w.row);if(t)ww.ships.push(at(w,t,12));}
      for(const e of SV.escorts){const t=byRow(G.escorts,e.row);if(t)ww.ships.push(at(e,t,12));}
      if(ww.ships.length){Object.assign(wo,{ships:ww.ships,screen:true});delete wo.convoy;wo.mode='free';P_SAVED.ships=true;}}
    if(SV){if(SV.minute>=0&&SV.minute<1440)wo.hour=SV.minute/60;
      if(SV.merchants.length&&wo.convoy){const cx=SV.merchants.reduce((a,m)=>a+m.x,0)/SV.merchants.length,cz=SV.merchants.reduce((a,m)=>a+m.z,0)/SV.merchants.length,rt=SV.convoy&&SV.convoy.route,routed=!!(rt&&rt.length&&isFinite(SV.convoy.lat)),
          base=routed?(SV.convoy.leg<rt.length?GM.bearing(SV.convoy.lat,SV.convoy.lon,rt[SV.convoy.leg|0][0],rt[SV.convoy.leg|0][1]):SV.convoy.base):has(ch.course)?ch.course:(wo.convoy.course!==undefined?wo.convoy.course:Math.PI/2);
        const fx=Math.sin(base),fz=-Math.cos(base),rx=Math.cos(base),rz=Math.sin(base),rel=(x,z)=>{const dx=x-cx,dz=-(z-cz);return {across:dx*rx+dz*rz,along:dx*fx+dz*fz};};   /* the program's z is to the north, ours to the south */
        const byRow=(L,r)=>L.find(q=>q.row===r);
        wo.convoy.layout=SV.merchants.map(m=>Object.assign({type:byRow(G.merchants,m.row)||G.merchants[0]},rel(m.x,m.z)));
        wo.convoy.escorts=SV.escorts.filter(e=>byRow(G.escorts,e.row)).map(e=>{const t=byRow(G.escorts,e.row);return Object.assign({type:t,name:t.name,station:'ahead'},rel(e.x,e.z));})
          .concat(SV.warships.filter(w=>byRow(G.warships,w.row)).map(w=>{const t=byRow(G.warships,w.row);return Object.assign({type:t,name:t.name,station:'astern'},rel(w.x,w.z));}));   /* a warship sailing with the convoy (HG.76's escort carrier) */
        if(SV.convoy)wo.convoy.kn=SV.convoy.kn;
        /* its course: the save's own route (round 18: SUBSIM.EXE 0x5E50 steers a convoy at its route's next place, +0x2A7 of +0x30D,
           by 0x31258's bearing, turns on within 10 minutes of arc of it (0x30A5C), and takes its base course +0x34 past the last) */
        if(routed)P_SAVED.route={lat:SV.convoy.lat,lon:SV.convoy.lon,pts:rt,leg:SV.convoy.leg|0,base:SV.convoy.base};
        wo.convoy.course=base;
        /* where the convoy lies from the boat: the save's own when both are placed in it within 150 km, else the article's bearing */
        if(SV.boat&&(SV.boat.x||SV.boat.z)){const dx=cx-SV.boat.x,dz=-(cz-SV.boat.z),d=Math.hypot(dx,dz);if(d>2000&&d<150000){P_SAVED.d=d;P_SAVED.brg=Math.atan2(dx,-dz);}}}}}
  else if(M.kind==='training'){const TR=RU.training||{},L=(TR.lessons||[])[ch.lesson|0]||{};   /* ours (rulesets/aotd/training.yaml): the original has no set-up */
    wo=GM.mission(G,'training',Object.assign({sub:L.sub===undefined?3:L.sub,crew:1,period:L.period|0,lesson:ch.lesson|0},ch),Object.assign({},SEA,{training:TR}),seed);
    if(L.convoy){P_SAVED.brg=(L.convoy.bearing||0)*Math.PI/180;P_SAVED.d=L.convoy.distance||9000;}}
  else wo=GM.mission(G,M.kind==='warship'?'warship':'convoy',ch,SEA,seed);
  /* dud torpedoes (game: SUBSIM.EXE 0x23754 and 0x2AF70): the part of the war's figure out of 1024 (0x793B0); three quarters
     of it is the share that strike and do not go off, a quarter the share that go off on the way; the Combat Level takes
     off a half on Easy, a quarter on Medium, an eighth on Hard, nothing on Expert. Dud Torpedoes off: none */
  {const DT=SEA.duds||{},x=(DT.per_period||[700,200,100,48,32,32,32,32])[Math.min(7,period)],cut=[1/2,1/4,1/8,0][real.combat===undefined?3:real.combat|0];
   const lvl=v=>v-Math.trunc(v*cut);wo.dud=box('dud-torpedoes')?lvl(x-(x>>2))/1024:0;wo.premature=box('dud-torpedoes')?lvl(x>>2)/1024:0;}
  if(M.kind==='training'&&wo.lesson&&wo.lesson.dummy){wo.dud=1;wo.premature=0;}   /* the exercise's dummy torpedoes: each one that strikes is a dud (ours) */
  if(!box('slow-reload'))wo.reload=(wo.reload||540)/2;
  wo.vis=box('limited-visibility')?wo.vis:1;
  const LES=M.kind==='training'?(wo.lesson||{}):null;   /* a training lesson (ours, training.yaml) */
  const W=WD.create(wo);W.open=true;W.quietContacts=M.kind==="patrol";   /* a war patrol: a new contact does not put the clock back to 1x by itself; the lookouts' calls do (lookouts()) */   /* the world's own ends (the convoy got away, all sunk) are Sea's; this game ends a mission by its own rule (contactStep, 0x105F4) */
  /* each merchant's own tonnage, as the simulator throws it (aotdgame.js merchantTons) */
  /* a ship's strength (game: SUBSIM.EXE 0x2FD3F, a merchant's): tons / 8 = s, then s - s/3 + a throw under s/2; ours: the
     same for escorts and warships (their own rule not found yet) */
  const SK=SEA.sinking||{},strengthOf=s=>{const q=Math.trunc((s.tons||1000)/(SK.tons_per_point||8)),h=q>>1;s.strength=q-Math.trunc(q/3)+(h>0?Math.floor(R()*h):0);s.strength0=s.strength;};
  const tonsOf=s=>{if(s.kind==='merchant'&&s.spec&&s.spec.spread!==undefined)s.tons=GM.merchantTons(s.spec,R,SEA.merchant_tons);strengthOf(s);};for(const s of W.ships)tonsOf(s);
  /* the escorts sweep wider across their stations than the shared convoy's: ours, the original's wider sweep seen on its chart, its size guessed */
  const WV=SEA.escort_weave||{},weave={m:WV.metres===undefined?1400:WV.metres,s:WV.seconds||540};for(const C of W.convoys)C.weave=weave;
  {const add=W.addConvoy;W.addConvoy=co=>{const C=add(co);C.weave=weave;for(const s of C.ships)tonsOf(s);return C;};}
  const B=W.boat,type=career?career.type:ch.sub===undefined?3:ch.sub;
  /* the escorts' and aircraft's hunt by the simulator's own rules (aotd/aotdhunt.js, sea.yaml tactics and aircraft_attack):
     the program's states and events, attack choices, patterns, box search, give-up times, radar and the aircraft's runs */
  {const bt=G.boats[type];if(bt){if(bt.hullCm)B.spec.hullCm=bt.hullCm;if(bt.mastCm)B.spec.mastCm=bt.mastCm;}}
  const HT=SEA.tactics?HU.create(SEA.tactics,SEA.aircraft_attack,{R,period,level:real.combat===undefined?3:real.combat|0,guns:SEA.guns}):null;if(HT)HT.T.weather=ch.weather|0;
  if(HT){W.hunt=HT.escort;for(const C of W.convoys)C.support=(C.escorts.length>6&&period>2);   /* (game: 0x19E3C) a support group with a convoy of more than six escorts from the fourth part of the war */
    const add2=W.addConvoy;W.addConvoy=co=>{const C=add2(co);C.support=C.escorts.length>6&&period>2;return C;};}
  const mkPlane=(spec,pos)=>{const p=AIR.plane({name:spec.name,kmh:spec.kmh,charges:spec.charges||(spec.homing?0:4),stick:2},pos);return HT?HT.plane(spec,pos,p):p;};   /* a plane with homing torpedoes only carries no charges (PLANE.DAT +0x28 0, +0x2A 1 or 2) */
  if(!box('limited-battery'))B.spec.endurance=B.spec.endurance.map(([k,h])=>[k,h*1e4]);
  if(!box('limited-fuel'))B.spec.fuel=B.fuel=B.spec.fuel*1e3;
  const dmgT=(RU.damage&&RU.damage.parts||[]).map(p=>{const L=B.spec.length,BM=B.spec.beam,H=BM*1.4;const [a,b]=p.box;return {id:p.id,name:W8.damage?W8.damage[p.text]:p.id,zone:p.zone,
    box:[[a[0]*BM,a[1]*H-B.spec.draft,a[2]*L],[b[0]*BM,b[1]*H-B.spec.draft,b[2]*L]],links:p.links};});
  /* what damage does (game: SUBSIM.EXE 0x2C14, damage.yaml effects): each effect a share of 1024 from the parts' damage,
     then the program's use of them: the diesels' and motors' top speeds (0xC32C), the turn (0xC23C kind 7), the change
     of depth (kind 5), the battery's capacity (0xC09C kind 2, 0x24F8), the noise; and the water (0xC09C kind 4, 0xBB30,
     0x120CB): it comes in by the square of the leak and by the depth (the table at 0x72328, 32768 over 49152 at the
     surface to 2048 at 300 m), the pumps put out a tenth of the bilge a minute less their damage, nothing at 200 m and
     below (from 150 m less), nothing in silent running or with the battery flat (0xBF98); the net is halved for a veteran
     crew, quartered for an elite one (0xBB5F). The water's weight past that 9/8 (B.water, m/s down) is ours; the bilge's draining
     into the tanks at 175 m (0x121A6, now played as read, below) is the program's. The fuel leak and the diesels' fuel use read an unused part (compartment 8's sixth,
     0x2D87, 0x2E87): the program never sets them */
  const EF=RU.damage&&RU.damage.effects||null,WA=RU.damage&&RU.damage.water||{},PRESS=WA.pressure||[49152,40960,32768,24576,16384,8192,2048];
  const effects=()=>{const o={};if(!EF)return o;for(const k in EF){const e=EF[k];let v=e.base*10||0;for(const id in e.by){const p=D.parts.find(q=>q.id===id);if(p)v+=e.by[id]*Math.round(p.damage);}o[k]=Math.min(1024,Math.trunc(v/10));}return o;};
  const press=d=>{if(d<=0)return PRESS[0];const i=Math.floor(d/50);if(i>5)return PRESS[6];return PRESS[i]+(PRESS[i+1]-PRESS[i])*(d-i*50)/50;};
  let floodSaid=-1e9;
  function waterStep(h){if(!EF)return;if(P.bilge===undefined)P.bilge=0;const E=effects();P.effects=E;
    B.fx={diesel:E.diesel_speed/1024,motors:E.motor_speed/1024,turn:E.turning/1024,depth:E.depth_change/1024,noise:E.noise/1024,batteryCap:1-E.battery/1024};
    if(B.invulnerable){B.water=0;P.bilge=0;return;}
    const d=Math.max(0,B.depth-B.spec.draft),pumpsOn=!P.silent&&B.battery>0,inflow=32768/press(B.surfaced?0:d)*Math.pow(E.water_leak/1024,2);
    const pump=pumpsOn?(WA.pump||.1)*(1024-E.pumps)/1024*clamp(((WA.pump_to_m||200)-d)/((WA.pump_to_m||200)-(WA.pump_full_m||150)),0,1):0;
    const net=(inflow-pump)/[1,2,4][crew];P.bilge=Math.max(0,P.bilge+net*h/60);P.waterRate=net;
    B.water=Math.min(1.2,Math.max(0,P.bilge+(B.surfaced?0:B.ballast)-(WA.warn||1.125))*(WA.sink_ms||2.5));   /* she holds her depth until the water passes the program's 9/8 (its warning); past it its weight sinks her (ours: how fast) */
    /* 0x12144: leaking, not rising, the tanks and the bilge past 9/8 of the tanks: the chief engineer's warning, and why */
    if(net>0&&B.vz>=0&&!B.surfaced&&P.bilge+B.ballast>(WA.warn||1.125)&&W.time-floodSaid>120){floodSaid=W.time;const L=W8.dlg||[];
      const why=E.pumps>400?(L[16]||'the pumps are damaged.'):B.battery<=0?(L[18]||'with the battery flat the pumps are stopped.'):d>200?(L[15]||'the pumps cannot work this deep.'):P.silent?(L[82]||'secure from silent running and the pumps may hold it.'):(L[17]||'the pumps are losing to the leaks.');
      say((L[13]||'Too much water aboard to hold this depth. Come up so the pumps can work.')+' '+why,'damage');}
    /* 0x121A6: past that 9/8, leaking and not rising, the pumps running and deeper than 175 m, the bilge is pumped into the tanks
       up to their full (0x800000) at once; the next such transfer waits 17 minutes for a whole tank's worth moved (0x88888 ticks) */
    if(net>0&&B.vz>=0&&!B.surfaced&&pumpsOn&&P.bilge>0&&P.bilge+B.ballast>(WA.warn||1.125)&&d>(WA.to_tanks_m||175)&&W.time>=(P.tanksAt||0)){
      const mv=Math.min(P.bilge,Math.max(0,1-B.ballast));P.bilge-=mv;B.ballast=1;P.tanksAt=W.time+mv*(WA.to_tanks_min||17.07)*60;}}
  const D=DM.create({parts:dmgT},{rng:R,repairs:box('realistic-repairs')?'slow':'quick'});
  const P={type,world:W,G,mission:M,speed:1,speeds:MI.time_compression||[1,2,4,8,16,32,64,128,256,512,1024,2048,4096],log:[],over:null,damage:D,realism:real,time:0,day:0,
    gun:{manned:false,rounds:box('limited-ammo')?(MI.deck_gun_rounds||220):Infinity,reload:0},silent:false,sinkings:[],lat:0,lon:0,type,period};
  /* the radio log (SIM RADIOLOG.DAT): each message comes in when the mission's date and hour pass its own, into the radio room's log;
     an important one ("!") is announced by the crew (DLG 41) */
  const RL=(M.radio||[]).map(q=>Object.assign({at:(RabDay(q.y,q.m,q.d))*1440+q.h*60+q.mi},q)).sort((a,b)=>a.at-b.at);
  const start=((career?career.day:M.day)||14805)*1440+Math.round((W.hour-(W.time/3600))*60);let rk=0;while(rk<RL.length&&RL[rk].at<=start)rk++;
  P.radioState=()=>({start,rk,n:RL.length,next:RL[rk]&&RL[rk].at,now:start+W.time/60});
  /* (game, SUBSIM.EXE 0x35E68, 0x2B362) a message due while the boat is deeper than 8 m waits, and is tried again each hour (0x1E0000
     ticks) until she is shallower; the first one after it is timed from it */
  let radioHold=-1;
  function radio(){const now=start+W.time/60;if(radioHold>now)return;while(rk<RL.length&&RL[rk].at<=now){if(B.depth>8){radioHold=now+60;return;}radioHold=-1;const q=RL[rk++];if(q.important)say((W8.dlg&&W8.dlg[41])||'Captain, an urgent signal is arriving!','radio');say(q.text,'radio');}}
  const say=(text,kind)=>{P.log.push({t:W.time,day:P.day,hour:W.hour,at:start+W.time/60,text,kind:kind||'crew'});   /* a radio message leaves the time compression as it is (seen in DOSBox, round 16: BdU's reports popped up at 4096x and an answer at 64x, and the clock kept them); BdU's order to close a convoy (0x1AD1C) and the patrol area reached (0x2B1C0) put it to 8x */if(P.log.length>400)P.log.shift();};
  P.say=say;
  /* ---- the war patrol: the boat sails from her base to her patrol quadrant on the game's chart; convoys come into the
     world from the routes they sail (CONGEN, ROUTE) and aircraft from the air bases in range */
  let origin=null,orders=null,base=null;
  if(M.kind==='patrol'){const pk=career.port===undefined||career.port<0?career.base:career.port;base=G.ports[pk]||G.ports[0];P.fromPort=G.ports[pk]?pk:0;   /* she sails from the port she lies at (SIMOUT +0xE; the simulator 0x2DF54) */orders=M.orders||{};origin={lat:base.outLat,lon:base.outLon};P.lat=origin.lat;P.lon=origin.lon;
    const tgt=orders.centre||[50,-20],[tx,tz]=GM.metres(origin.lat,origin.lon,tgt[0],tgt[1]);B.heading=(0x8000-Math.floor(R()*0x8000))/65536*TAU;B.order('course',B.heading);B.order('telegraph','stop');   /* she lies stopped outside the port (seen in DOSBox, round 16: Speed 00 on three patrols), on a course thrown between 000 and 180 (round 18: the boat's own constructor 0x427A4 sets her heading word +0x10 to rand() + 0x8000, the status line printing minus it over 182, 0x39970: the original's 017, 176, 052 all lie in that half); her course to the patrol area is the captain's to set */
    P.target={x:tx,z:tz};P.orders=orders;}   /* the orders are the briefing's and the status page's; the F8 page starts empty (MISC 143, seen in DOSBox, round 14) */
  else{/* as the original starts a single mission: the boat surfaced and stopped, the convoy some 30 km off, sailing on (reading:
     matched on its chart at the start of a convoy encounter) */
    B.order('telegraph','stop');
    /* a historic mission with its saved set-up: the boat's own course and speed. Without one, say so (an installed floppy copy
       may lack SIM/SAVE; the original then opens an empty sea) */
    if(M.kind==='historic'){const bt=M.save&&M.save.boat;
      if(bt&&isFinite(bt.heading)){B.heading=bt.heading;B.order('course',bt.heading);
        if(bt.kn>0&&bt.kn<=20){const T=B.spec.tele||{'1/3':.34,'2/3':.62,full:.85,flank:1},share=bt.kn/B.spec.surfKn;B.order('telegraph',['1/3','2/3','full','flank'].reduce((a,k)=>Math.abs(T[k]-share)<Math.abs(T[a]-share)?k:a,'1/3'));B.speed=bt.kn*.514444;}}
      else if(!M.save)say('No saved set-up for this mission in your copy (SIM/SAVE/HIST??.SAV). A full install or the CD has it. Positions here are ours, from the mission\'s article.','crew');}
    if(W.convoy){const C=W.convoy,a=P_SAVED.brg!==undefined?P_SAVED.brg:M.kind==='historic'&&ch.bearing!==undefined&&ch.bearing!==null?ch.bearing:R()*TAU,d=P_SAVED.d||30000,dx=Math.sin(a)*d-C.x,dz=-Math.cos(a)*d-C.z;C.x+=dx;C.z+=dz;for(const s of C.ships){s.x+=dx;s.z+=dz;}}
    else if(W.ships.length&&M.kind==='warship'&&!P_SAVED.ships){const a=R()*TAU,d=30000,t=W.ships[0],dx=Math.sin(a)*d-t.x,dz=-Math.cos(a)*d-t.z;for(const s of W.ships){s.x+=dx;s.z+=dz;}}}
  /* BdU's radio traffic on a war patrol (aotd/aotdbdu.js: the convoys sailing the game's routes and their reports, as the simulator
     makes them); a report is lost while the boat is deeper than 10 m or her radio is more than half damaged (game: 0x35DE0) */
  let bdu=null;
  const torpsLeft=()=>W.tubes.filter(t=>t.load).length+W.stockOf(true)+W.stockOf(false);
  const radioHurt=()=>(D.parts.find(q=>q.id==='radio')||{damage:0}).damage>50;
  if(M.kind==='patrol'&&!o.noBdu&&G.portPairs&&G.portPairs.length){bdu=BDU.create({G,period,level:real.combat===undefined?3:real.combat|0,number:career.number|0,
      words:{misc:W8.misc,odd:W8.odd,dlg:W8.dlg},rules:SEA,R,boat:()=>({lat:P.lat,lon:P.lon}),light:()=>W.light(),vis:()=>W.vis,depth:()=>Math.max(0,B.depth-B.spec.draft),
      status:()=>({fuel:B.fuel,fuelCap:B.spec.fuel}),square:()=>(P.orders&&P.orders.grid)||'',
      patrolSquare:()=>{const a=GM.patrolArea(G,type,period,R);if(!a||!a.grid)return null;const g=a.centre?BDU.grid(G,a.centre[0],a.centre[1]).slice(0,4):'',sq=/^[A-Z]{2}\d\d$/.test(g)?g:a.grid.slice(0,2)+String(10+Math.floor(R()*90));P.newArea=a;return sq;}});P.bdu=bdu;}
  function bduStep(){if(!bdu)return;for(const m of bdu.step(W.time)){
      if(m.kind==='escort-here'){const t=(W8.odd&&W8.odd[6])||'Back in port.';P.portIn=P.escortPort!==undefined?P.escortPort:nearestPort().k;say(t,'crew');P.end(t,false);continue;}   /* event 0x27: the escort has come; she is taken in to the nearest port (0x105C4) */
      if(m.kind==='uboat'||m.kind==='bdu'||m.kind==='shadow'){if(B.depth-B.spec.draft>10||radioHurt())continue;}   /* 0x35DE0 */
      if(m.code===0x20&&m.square){P.orders=Object.assign({},P.orders,{grid:m.square},P.newArea?{area:P.newArea.id,centre:P.newArea.centre}:{});if(P.newArea&&P.newArea.centre){const [tx,tz]=GM.metres(origin.lat,origin.lon,P.newArea.centre[0],P.newArea.centre[1]);P.target={x:tx,z:tz};}P.newArea=null;}
      if(m.supply)P.supply=m.supply;
      say(m.text,'radio');if(m.kind==='order')P.speed=Math.min(P.speed,8);}}
  /* the nearest of SUB_PORT's ports open in this part of the war (0x10528: its bytes +2 to +3 hold the parts), by the program's
     own measure (0x30A5C, 0x309D0, 0x4AAC4): the port's own place (+4, not the place outside it), the differences in whole
     minutes of latitude and of longitude (longitude's minutes not shortened by the latitude), the larger plus half the
     smaller, rounded; "within 60" (0x105C4) is under 60 of these. Off Lorient that is about 40 nm due west but 60 due south. */
  /* event 0x35 (0x2DBF5, then every 15 minutes, 0x2B17C): when the boat's square (0x10614: the first four of its six letters and
     figures) is her orders' square, the Navigator's "we have reached our patrol area" (DLG 55) and the clock to 8x, once */
  let areaAt=M.kind==='patrol'?900:null;
  function areaStep(){if(areaAt===null||W.time<areaAt||!bdu)return;areaAt=W.time+900;const sq=(P.orders&&P.orders.grid)||'';if(sq.length<4)return;
    const b=P.where();if(!b)return;if(BDU.grid(G,b.lat,b.lon).slice(0,4)!==sq.slice(0,4))return;areaAt=null;say((W8.dlg&&W8.dlg[55])||'We are in our patrol square, sir.','crew');P.speed=Math.min(P.speed,8);}
  function nearestPort(){let k=-1,bd=0x7fff;(G.ports||[]).forEach((q,i)=>{if(q.lat===undefined)return;const lo=q.flags&255,hi=q.flags>>8;if(q.flags!==undefined&&(period<lo||period>hi))return;
      const a=Math.abs(P.lat-q.lat)*60,b=Math.abs(P.lon-q.lon)*60,d=Math.round(Math.max(a,b)+Math.min(a,b)/2);if(d<bd){bd=d;k=i;}});return {k,nm:bd};}
  /* the boat's own radio (the Radio Room's menu): 0 Status Report, 1 Request Orders, 2 Contact Report, 3 Battle Results, 4 S O S,
     5 Request Escort; only within 10 m of the surface (DLG 33) and with her radio under half damaged (DLG 34), as the program (0x24D3F) */
  P.radio=kind=>{const L=W8.dlg||[];if(!bdu)return false;
    if(B.depth-B.spec.draft>10){say(L[33]||'We must come up to periscope depth for the radio, sir.');return false;}if(radioHurt()){say(L[34]||'The radio is too badly damaged to send.');return false;}
    const sunk=P.sinkings,r={merchants:sunk.filter(q=>q.kind==='merchant').length,tons:sunk.filter(q=>q.kind==='merchant').reduce((a,q)=>a+(q.tons|0),0),warships:sunk.filter(q=>q.kind!=='merchant').length};
    const seen=kind===2?smokeSeen():null;
    const out=bdu.request(kind,{fuel:B.fuel,fuelCap:B.spec.fuel,torps:torpsLeft(),results:r,portNm:(kind===5?(np=>{P.escortPort=np.k;return np.nm;})(nearestPort()):nearestPort().nm),seen});
    if(out.crew){say(out.crew);return false;}say(out.text,'sent');return true;};
  P.where=()=>{if(!origin)return null;const k=111320;return {lat:origin.lat-B.z/k,lon:origin.lon+B.x/(k*Math.cos(origin.lat*Math.PI/180))};};
  let nextPlane=86400*(.4+R());
  /* contact broken (game: SUBSIM.EXE 0x2DBC3 sets event 0x28 half an hour in for a convoy or warship mission, 0x2B155 runs
     it every quarter of an hour, 0x105F4/0x13418): no ship within 30 km (0x2DC6C0) nor within 1.25 times the horizon
     between her and the boat (+0x48): the game's own line (ODD_TEXT 7, 0x1F550) */
  const BC=SEA.broken_contact||{first_s:1800,every_s:900,within_m:30000,horizon:1.25};let contactAt=(M.kind==='convoy'||M.kind==='warship')&&!o.noBreak?-1:null;
  function contactStep(){if(contactAt===null)return;if(contactAt<0)contactAt=W.time+BC.first_s;if(W.time<contactAt)return;contactAt=W.time+BC.every_s;
    const hz=s=>HT?HT.horizon(((s.spec&&s.spec.mast)||12)*100,Math.max(100,(B.spec.height||5)*100-Math.max(0,B.depth-B.spec.draft)*100)):0;
    const kept=W.ships.some(s=>{if(s.gone||s.down)return false;const d=Math.hypot(s.x-B.x,s.z-B.z);return d<BC.within_m||d<BC.horizon*hz(s);});
    if(!kept){const t=(W8.odd&&W8.odd[7])||'Contact lost. The mission is over.';say(t,'radio');P.end(t,false);P.over.broken=true;}}
  /* the warships' and the merchants' guns (game: 0x36374 warships, 2 s and 10000 rounds; 0x2F859 merchants, 12 to 15.75 s and
     0 to 32 rounds; both by 0x1BCD4 as the escorts'), at a boat on the surface that they see (aotdhunt sees, the sighting
     rule). the game's line (DLG 58) on a merchant's first shot (DLG 58; when the program says it: ours) */
  let gallSaid=false;
  if(HT)W.everyTick=(dt,b,env)=>{if(b.lost||b.depth-b.spec.draft>=4.5)return;
    for(const s of W.ships){if(s.kind==='escort'||s.gone||s.down||s.flood>.5)continue;const kind=s.spec&&s.spec.kind==='warship'?'warship':'merchant',d=Math.hypot(s.x-b.x,s.z-b.z);
      if(d>8000||!HT.sees(b,d,env,kind==='merchant'?1.5:1))continue;const sh=HT.gunAt(s,b,W,kind);
      if(sh&&kind==='merchant'&&!gallSaid){gallSaid=true;say((W8.dlg&&W8.dlg[58])||'The merchant is shooting back!');}}};
  function strategic(dt){if(M.kind!=='patrol')return;const w=P.where();P.lat=w.lat;P.lon=w.lon;
    /* the sea's depth round her from DEPTHMAP.DAT (0x113B4, aotdfiles seaDepth): the bottom she lies on and the status line's DUK */
    if(G.depthMap&&AF&&AF.seaDepth){const c=AF.chartCell(P.lat,P.lon),k=c[0]+','+c[1];if(k!==P.cellKey){P.cellKey=k;P.seaCm=AF.seaDepth(G.depthMap,P.lat,P.lon);W.seaFloor=Math.max(1,P.seaCm/100);}}
    /* convoys: the strategic ones BdU's traffic is about (aotdbdu.js), their ships made when the boat comes within four thirds of
       their smoke's reach and given up when all are 60 km off (0xBC6C, 0x193A8, 0x193F8) */
    convoyStep();
    /* aircraft: from the game's air bases whose range reaches the boat, more as the war goes on (ours) */
    nextPlane-=dt;if(nextPlane<=0){const rate=(PA.aircraft_per_day||[])[period]||0;nextPlane=rate>0?86400/rate*(.5+R()):1e9;
      const bases=G.airbases.filter(a=>{const [x,z]=GM.metres(P.lat,P.lon,a.lat,a.lon);return Math.hypot(x,z)<a.range*1000;});
      if(bases.length&&W.planes.length<1){const a=bases[Math.floor(R()*bases.length)],pid=a.planes[Math.min(3,Math.floor(period/2))],spec=G.planes.find(p=>p.id===pid)||G.planes[0];
        if(spec){const ang=R()*TAU;W.addPlane(mkPlane(spec,{x:B.x+Math.sin(ang)*9000,z:B.z-Math.cos(ang)*9000,heading:ang+Math.PI,alt:600,time:2400}));}}}
    if(P.supply){const [sx,sz]=GM.metres(origin.lat,origin.lon,P.supply.lat,P.supply.lon);if(B.surfaced&&Math.hypot(sx-B.x,sz-B.z)<(PA.supply_m||1000)){B.fuel=B.spec.fuel;P.supply=null;say((W8.dlg&&W8.dlg[10])||'Fuel taken on.','crew');}}}   /* the supply boat's meeting (0x11824: her fuel; how near and how much: ours, all of it) */
  /* ---- the strategic convoys met at sea */
  const SLOT=SEA.convoy_slots||[[0,0],[1,0],[1,-1],[0,-1],[-1,-1],[-1,0],[-1,1],[0,1],[1,1],[2,1],[2,0],[2,-1],[2,-2],[1,-2],[0,-2],[-1,-2],[-2,-1],[-2,0],[-2,1],[-1,2],[0,2],[1,2],[2,2],[3,1],[3,0],[3,-1],[3,2],[-2,2],[2,-3],[1,-3],[0,-3],[-1,-3],[3,-2],[-2,-2],[-3,-1],[-3,0],[-3,1],[-3,2],[4,1],[4,0],[4,-1],[4,2],[4,-2],[-3,-2],[3,-3],[-2,-3],[4,-3],[-3,-3],[-4,2],[-4,1],[-4,0],[-4,-1],[-4,-2],[5,2],[5,1],[5,0],[5,-1],[5,-2],[5,-3],[-4,-3],[-5,2],[-5,1],[-5,0],[-5,-1],[-5,-2],[-5,-3]];
  const CVS=SEA.convoy_spacing||{across:900,along:550};
  const visM=()=>HT?HT.visibility(W.env()):20000;
  const cvXZ=cv=>GM.metres(origin.lat,origin.lon,cv.lat,cv.lon);
  const cvDist=cv=>{const [x,z]=cvXZ(cv);return Math.hypot(x-B.x,z-B.z);};
  const cvShips=cv=>cv.tac?cv.tac.ships.filter(q=>!q.gone&&!q.down&&q.kind!=='escort').length:undefined;
  function smokeSeen(){if(!bdu)return null;const v=visM();let best=null,bd=Infinity;for(const cv of bdu.convoys){if(cv.gone)continue;const d=cvDist(cv);if(d<=bdu.smokeReach(cv,v,cvShips(cv))&&d<bd){bd=d;best=cv;}}
    if(best&&best.tac){best.ships=cvShips(best);best.escortsNow=best.tac.ships.filter(q=>!q.gone&&q.kind==='escort').length;}return best;}
  function makeShips(cv){const mk=cv.mk,pick=a=>a[Math.floor(R()*a.length)],[x,z]=cvXZ(cv),course=((65536-cv.h34)&0xffff)/65536*TAU;
    let types=cv.keep;if(!types){types=[];const mer=G.merchants;for(let k=0;k<mk.merchants;k++){let t=Math.floor(R()*32768)%11;if((t===9||t===10)&&(Math.floor(R()*32768)&7))t=Math.floor(R()*32768)%11;types.push(mer[t%mer.length]);}   /* 0x19F8A: eleven kinds, the last two rarer */
      const ws=GM.warshipsFor(G,period);if(mk.carrier){const c=ws.filter(w=>w.cls==='escort carrier');if(c.length)types.push(pick(c));}if(mk.battleship){const b=ws.filter(w=>w.clsN===2);if(b.length)types.push(pick(b));}}
    const layout=types.map((t,k)=>{const sl=SLOT[k%SLOT.length];return {type:t,across:sl[0]*CVS.across,along:-sl[1]*CVS.along,name:t.name&&t.kind==='warship'?t.name:undefined};});
    const es=GM.escortsFor(G,period),st=['ahead','port','starboard','astern','portbow','starboardbow'],nE=cv.keepEsc?cv.keepEsc.length:mk.escorts;
    const escorts=Array.from({length:nE},(q,k)=>{const t=cv.keepEsc?cv.keepEsc[k]:pick(es);return {type:t,name:t.name,station:st[k%st.length]};});
    const C=W.addConvoy({x,z,course,kn:cv.kn100/100,layout,escorts});C.strategic=cv;cv.tac=C;cv.made=true;C.weave=weave;if(HT)C.support=(C.escorts.length>6&&period>2);
    /* its support group (0x1A24E, 0x1A2B0, 0x1A3BC): made with its ships when the convoy has a carrier group (+0x2B) or +0x2A:
       an escort carrier for +0x2B, one or two battleships for +0x2A, one to four cruisers, and as many escorts as those
       together, twice as many one time in two; 4.1 to 8.2 km off in a thrown direction. Kept for a second meeting */
    if(mk.group||mk.other){const CG=cv.keepGrp||patrolGroup(mk);if(CG){const g=makeGroup(C,CG);if(g){g.cv=cv;cv.grp=g;}}}}
  function patrolGroup(mk){const pick=a=>a[Math.floor(R()*a.length)],r=()=>Math.floor(R()*32768),ws=GM.warshipsFor(G,period),es=GM.escortsFor(G,period);
    const cvs=ws.filter(w=>w.cls==='escort carrier'),bbs=ws.filter(w=>w.clsN===2),crs=ws.filter(w=>w.clsN===0||w.clsN===1);
    const nCap=mk.other?(r()&1)+1:0,nCr=(r()&3)+1,car=mk.group&&cvs.length?1:0,two=(r()&1)?1:2;
    const CG={carrier:car?pick(cvs):null,capital:bbs.length?Array.from({length:nCap},()=>pick(bbs)):[],cruisers:crs.length?Array.from({length:nCr},()=>pick(crs)):[],
      escorts:Array.from({length:(nCr+nCap+car)*two},()=>pick(es)),d:409600/100+(r()%2048)*2,a:r()*2/65536*TAU};
    return CG.carrier||CG.capital.length||CG.cruisers.length?CG:null;}
  function giveUp(cv){const C=cv.tac;
    if(cv.grp){const g=cv.grp,alive=q=>q&&!q.gone&&!q.down,of=L=>g.ships.filter(q=>alive(q)&&L.includes(q.spec)).map(q=>q.spec);const CG0=cv.keepGrp||{};
      cv.keepGrp={carrier:g.carrier&&alive(g.carrier)?g.carrier.spec:null,capital:g.ships.filter(q=>alive(q)&&q!==g.carrier&&q.spec.clsN===2).map(q=>q.spec),
        cruisers:g.ships.filter(q=>alive(q)&&q!==g.carrier&&(q.spec.clsN===0||q.spec.clsN===1)).map(q=>q.spec),escorts:g.ships.filter(q=>alive(q)&&q.kind==='escort').map(q=>q.spec),d:CG0.d||(409600/100+Math.floor(R()*2048)*2),a:CG0.a===undefined?R()*TAU:CG0.a};
      for(const q of g.ships){if(!q.gone)W.drop(q);const i=grp.indexOf(q);if(i>=0)grp.splice(i,1);}groups.splice(groups.indexOf(g),1);cv.grp=null;}cv.keep=C.ships.filter(q=>!q.gone&&!q.down&&q.kind!=='escort').map(q=>q.spec);cv.keepEsc=C.ships.filter(q=>!q.gone&&!q.down&&q.kind==='escort').map(q=>q.spec);
    const k=111320;cv.lat=origin.lat-C.z/k;cv.lon=origin.lon+C.x/(k*Math.cos(origin.lat*Math.PI/180));for(const q of C.ships.slice())W.drop(q);cv.tac=null;cv.made=false;}
  /* ---- a training mission's goals, in turn (ours, training.yaml): each said when done; all done ends the mission */
  const TG=LES?(LES.goals||[]).map(g=>Object.assign({},g)):[];let tgK=0,tgT=0,crashOrdered=false,airT=600;const sunkBy=new Map();
  if(LES){say('Exercise: '+((LES.goals||[]).length)+' parts. '+(ch.title||''),'crew');}
  function trainStep(h){if(!LES||P.over)return;
    if(LES.air&&!B.lost){airT-=h;if(airT<=0){airT=1200;const spec=G.planes.find(q=>q.charges>0);if(spec){const ang=R()*TAU;W.addPlane(mkPlane(spec,{x:B.x+Math.sin(ang)*9000,z:B.z-Math.cos(ang)*9000,heading:ang+Math.PI,alt:600,time:1800}));}}}
    for(const e of W.events){if(e._t)continue;e._t=1;
      if(e.type==='crash dive')crashOrdered=true;
      if(e.type==='hit'||e.type==='dud'){if(!sunkBy.has(e.id)||e.type==='hit')sunkBy.set(e.id,{by:'torpedo',depth:B.surfaced?'surface':'periscope'});if(e.type==='dud'&&LES.dummy){P.dummyHits=(P.dummyHits|0)+1;say('Dummy hit! ('+P.dummyHits+')','crew');}}
      if(e.type==='shell hit')sunkBy.set(e.id,{by:'gun'});
      if(e.type==='sinking'){const g=TG[tgK],how=sunkBy.get(e.id)||{};if(g&&g.do==='sink'){if(how.by===g.by&&(!g.depth||how.depth===g.depth))next();else say('Not as the exercise asks: '+g.by+(g.depth?' at '+g.depth:'')+'.','crew');}}}
    const g=TG[tgK];if(!g)return;const d=Math.max(0,B.depth-B.spec.draft);
    if(g.do==='crash_dive'&&crashOrdered&&d>20)next();
    else if(g.do==='periscope_depth'){if(d>=11&&d<=16){tgT+=h;if(tgT>=(g.hold_s||120))next();}else tgT=0;}
    else if(g.do==='surface'&&B.surfaced&&tgK>0)next();
    else if(g.do==='dummy_hits'&&(P.dummyHits|0)>=(g.count||3))next();}
  function next(){tgK++;tgT=0;if(tgK>=TG.length){say('Exercise complete.','crew');P.end('Training complete');}else say('Done. Next: '+TG[tgK].do.replace(/_/g,' ')+'.','crew');}
  P.training=()=>LES?{part:tgK,of:TG.length,goal:TG[tgK]?TG[tgK].do:null}:null;
  /* a historic mission's convoy on its saved route (above): where it is, from where it started and how far it has sailed */
  let routeAt=null;
  function routeStep(){const RT=P_SAVED.route,C=W.convoy;if(!routeAt)routeAt={x:C.x,z:C.z};if(RT.leg>=RT.pts.length)return;
    const k=111320,lat=RT.lat-(C.z-routeAt.z)/k,lon=RT.lon+(C.x-routeAt.x)/(k*Math.cos(RT.lat*Math.PI/180)),nx=RT.pts[RT.leg];
    const a=Math.abs(nx[0]-lat)*60,b=Math.abs(nx[1]-lon)*60;if(Math.max(a,b)+Math.min(a,b)/2>=10)return;   /* 0x30A5C's measure, whole minutes */
    RT.leg++;C.base=RT.leg<RT.pts.length?GM.bearing(lat,lon,RT.pts[RT.leg][0],RT.pts[RT.leg][1]):RT.base;}
  function convoyStep(){if(!bdu)return;const v=visM();
    for(const cv of bdu.convoys){if(cv.gone&&!cv.tac)continue;
      if(cv.tac){const C=cv.tac,k=111320;if(!W.convoys.includes(C)||!C.ships.length){cv.tac=null;cv.made=false;cv.gone=true;continue;}cv.lat=origin.lat-C.z/k;cv.lon=origin.lon+C.x/(k*Math.cos(origin.lat*Math.PI/180));
        {const h=bdu.followLeg(cv);if(h!==null)C.base=h;}   /* she turns at her route's places, as the strategic convoy does */
        if(C.ships.every(q=>q.gone||Math.hypot(q.x-B.x,q.z-B.z)>(SEA.bdu&&SEA.bdu.given_up_cm||6000000)/100))giveUp(cv);continue;}
      if(!cv.gone&&cvDist(cv)*((SEA.bdu&&SEA.bdu.made_within)||.75)<bdu.smokeReach(cv,v))makeShips(cv);}}
  /* ---- the lookouts (0xCE3C, the boat on the surface; under water her hydrophones, 0xD390, are not these): an aircraft seen, DLG 21
     (four minutes quiet first); else the nearest ship seen, an escort DLG 3, any other DLG 24, ten minutes quiet first; else a
     convoy's smoke in reach, DLG 2, twenty minutes quiet first (0x135EC: each sighting puts its quiet time off again, so a lookout calls a thing once when it comes into sight). The
     bearing is from the bow (the bearing less her heading, 0x13616) */
  const QUIET={plane:131072,ship:327680,escort:327680,smoke:655360},quiet={plane:0,ship:0,escort:0,smoke:0};let lookAt=0;
  const rel=a=>Math.floor((((a-B.heading)/TAU*65536)%65536+65536)%65536/182);
  function lookouts(){if(W.time<lookAt)return;lookAt=W.time+(PA.lookout_s||20);if(!B.surfaced||B.lost)return;const now=W.time*546.133,L=W8.dlg||[];
    const call=(k,text)=>{if(now>=quiet[k]){say(text,'event');if(k==='plane')P.speed=1;else if(k!=='smoke')P.speed=Math.min(P.speed,8);}quiet[k]=now+QUIET[k];};   /* 0x13665: an aircraft's call puts the clock to 1x, a ship's or an escort's to 8x (0x1398D, 0x137D5; seen), smoke leaves it */
    const pl=W.planes.filter(q=>!q.gone&&!q.down&&Math.hypot(q.x-B.x,q.z-B.z)<visM()*.5);   /* (ours) an aircraft is seen within half the visibility */
    for(const q of pl)call('plane',(L[21]||'Aircraft, bearing %d!').replace('%d',rel(Math.atan2(q.x-B.x,-(q.z-B.z)))));
    let best=null,bd=Infinity;for(const c of W.contacts.values()){if(c.via!=='sight'||!c.ship||c.ship.gone)continue;const d=Math.hypot(c.ship.x-B.x,c.ship.z-B.z);if(d<bd){bd=d;best=c.ship;}}
    if(best){const b=rel(Math.atan2(best.x-B.x,-(best.z-B.z)));if(best.kind==='escort')call('escort',(L[3]||'Escort, bearing %d!').replace('%d',b));else call('ship',(L[24]||'A ship, bearing %d.').replace('%d',b));return;}
    const cv=smokeSeen();if(cv){const [x,z]=cvXZ(cv);call('smoke',(L[2]||'Smoke, bearing %d.').replace('%d',rel(Math.atan2(x-B.x,-(z-B.z)))));}}
  /* ---- air cover over a single mission's convoy (game: aotdgame.js carrierGroup): a carrier group keeping its place 4 to 8 km
     off the convoy (how it keeps it: ours), launching its aircraft when the convoy reports a contact. The convoy's reports
     (game: 0x77D0, once in 5 minutes): one of the three escorts nearest the point, the first quiet one, is sent to it (in
     aotdhunt.js report), and the carrier launches PLANE.DAT 62, and 63 from the fifth part of the war, at the contact, once
     for each of its last four contacts (0x3648C). A report comes when a ship is hit, when a merchant or a warship of the
     convoy sights the boat, when an aircraft spots her (0x12729, 0x2F7B5, 0x363CE, 0x3FC26) */
  const AC=SEA.air_cover||{},groups=[],grp=[];let carrier=null;
  /* a group kept 4.1 to 8.2 km off its convoy in a thrown direction: its carrier (if any) first, the rest in rings round it */
  function makeGroup(C,CG){const ox=Math.sin(CG.a)*CG.d,oz=-Math.cos(CG.a)*CG.d,g={C,ships:[],carrier:null};
    const put=(spec,k,n)=>{const ring=k?250+k*120:0,b=k*TAU/Math.max(1,n),sx=ox+Math.sin(b)*ring,sz=oz-Math.cos(b)*ring;const sh=W.addShip(spec,{x:C.x+sx,z:C.z+sz,heading:C.course,kn:C.kn,name:spec.name});sh.slotOff={x:sx,z:sz};g.ships.push(sh);grp.push(sh);strengthOf(sh);return sh;};
    const lead=CG.carrier||(CG.capital&&CG.capital[0])||(CG.cruisers&&CG.cruisers[0])||null;if(!lead)return null;
    const first=put(lead,0,1);if(CG.carrier){g.carrier=first;first.struck=[];}
    const rest=(CG.capital||[]).slice(CG.carrier?0:1).concat(CG.cruisers.slice(CG.carrier||(CG.capital&&CG.capital.length)?0:1),CG.escorts);rest.forEach((sp,k)=>put(sp,k+1,rest.length));
    groups.push(g);return g;}
  if(wo.carrierGroup&&W.convoy){const g=makeGroup(W.convoy,wo.carrierGroup);if(g)carrier=g.carrier;}
  P.carrierGroup=grp;P.groups=groups;
  function groupStep(){for(const g of groups){const C=g.C;if(!C||!W.convoys.includes(C))continue;for(const sh of g.ships){if(sh.gone||sh.flood>.25)continue;if(sh.kind==='escort'&&sh.ai&&sh.ai.mode!=='station')continue;
    const px=C.x+sh.slotOff.x,pz=C.z+sh.slotOff.z,dx=px-sh.x,dz=pz-sh.z,d=Math.hypot(dx,dz);sh.steer(d>300?Math.atan2(dx,-dz):C.course,clamp(C.kn+d/150,0,Math.min(sh.spec.top||C.kn,20)));}}}
  const lastReport=new Map();
  const nearestConvoy=pt=>{let best=null,bd=Infinity;for(const C of W.convoys){const d=Math.hypot(C.x-pt.x,C.z-pt.z);if(d<bd){bd=d;best=C;}}return best;};
  function convoyReport(pt){const C=nearestConvoy(pt);if(!C||W.time-(lastReport.get(C)===undefined?-1e9:lastReport.get(C))<(AC.report_s||300))return;lastReport.set(C,W.time);
    if(P.hunt)P.hunt.report(C,pt,W);
    const g=groups.find(q=>q.C===C),cr=g&&g.carrier;   /* 0x6AC4: the convoy's own escort carrier (+0x26) launches, else its group's carrier (+0x2B, +0x293) */
    if(cr&&!cr.gone&&!cr.struck.includes(pt.id||'boat')){cr.struck.push(pt.id||'boat');if(cr.struck.length>4)cr.struck.shift();
      const ids=AC.planes||[62,63],from=AC.planes_from||[0,4];ids.forEach((id,k)=>{if(period<from[k])return;const spec=G.planes.find(q=>q.id===id);if(!spec)return;
        const h=Math.atan2(pt.x-cr.x,-(pt.z-cr.z));W.addPlane(mkPlane(spec,{x:cr.x,z:cr.z,heading:h,alt:300,time:3600}));});
      W.events.push({type:'launch',by:cr.id});}}
  let lastAlarm=null,lookT=0;
  function coverStep(dt){groupStep();
    if(W.alarm&&W.alarm!==lastAlarm){lastAlarm=W.alarm;convoyReport({x:W.alarm.x,z:W.alarm.z});}
    lookT+=dt;if(lookT<5)return;lookT=0;if(!W.convoys.length||B.lost)return;const env=W.env();
    for(const C of W.convoys){const g=groups.find(q=>q.C===C);let seen=false;
      for(const s of C.merchants.concat(g?g.ships.filter(q=>q.kind!=='escort'):[])){if(s.gone)continue;const d=Math.hypot(s.x-B.x,s.z-B.z);
        if(P.hunt&&P.hunt.sees(B,d,env,s.kind==='merchant'?1.5:1)){convoyReport({x:B.x,z:B.z,id:'boat'});seen=true;break;}}if(seen)break;}}   /* a merchant's lookouts at 1.5 times the distance (0x2F791, 0x200), a warship's as an escort's (0x363A9) */
  P.cover=carrier?1:0;
  /* ---- the blast of a depth charge or a bomb on the boat's parts (sea/damage.js), Vulnerable Boat off: no damage */
  B.invulnerable=!box('vulnerable-boat');
  /* a training mission's own rules (ours): dummy torpedoes strike and do not explode; practice charges and bombs harm no one */
  if(LES&&LES.safe)B.invulnerable=true;
  /* the decoys (game: 0x42BC0): 12 when a throw of 0 to 1023 is under the part of the war's figure, released one at a time under water (Ctrl+R) */
  {const BO=SEA.bold||{};P.bold=Math.floor(R()*1024)<((BO.by_period||[])[period]||0)?(BO.count||12):0;}
  P.hunt=HT;W.hydroBroken=()=>(D.sys.hydrophone||0)>=.5;   /* the warning of charges in the water needs the hydrophones under half damaged (game: 0x1520D)*/
  /* the deepest the escorts' charges are set: 150 m early in the war, deeper later (documented in the manual; the part of the
     war when it changes is ours) */
  {const DC=SEA.depth_charges||{};W.deepest=period>=(DC.deeper_from===undefined?5:DC.deeper_from)?(DC.deepest_late||250):(DC.deepest_early||150);}   /* Vulnerable Boat off: nothing hurts the boat (the sea's depth still does) */
  /* ---- detection, damage and the TDC by the manual (documented, not yet found in the program; where the manual gives no
     figure the ruleset's is ours): ASDIC hears an end-on boat less well, a third speed is quieter, merchants' noise masks
     the boat, hydrophones are poor below 200 m, silent running is about 2 knots; the Combat Level changes how far the boat is
     seen, radar's reach, the damage done, the TDC's accuracy and the chart's detail; the TDC gets better with the crew */
  const DE=SEA.detection||{},CL=SEA.combat_level||{},CT=SEA.crew_tdc||{},lv=real.combat===undefined?3:clamp(real.combat|0,0,3),crew=clamp((career?career.crew:ch.crew)|0,0,2);
  const at=(a,i,d)=>Array.isArray(a)&&a[i]!==undefined?a[i]:d;
  W.mods={sight:at(CL.sight,lv,1),radar:at(DE.radar_escort_m,period,0)*at(CL.radar,lv,1),radarScope:DE.radar_scope===undefined?.15:DE.radar_scope,
    airRadar:at(DE.radar_air_m,period,0)*at(CL.radar,lv,1),aspect:DE.asdic_end_on===undefined?.4:DE.asdic_end_on,third:DE.third_speed===undefined?.6:DE.third_speed,
    silent:(DE.silent_running||{}).noise===undefined?.5:DE.silent_running.noise,maskM:(DE.merchant_mask||{}).within_m||1500,
    mask:{hear:at([(DE.merchant_mask||{}).hear],0,.35),asdic:at([(DE.merchant_mask||{}).asdic],0,.7)},
    deep:{below:(DE.deep_hydrophones||{}).below_m||200,hear:at([(DE.deep_hydrophones||{}).hear],0,.5)}};
  /* the escorts' ASDIC by the program (SUBSIM.EXE 0x16774, 0x36D2C, 0x38D98, 0xB9F8, 0x16E50: sea.yaml asdic) */
  if(SEA.asdic)W.mods.asdic=Object.assign({},SEA.asdic,{deaf_kn:SEA.tactics&&SEA.tactics.deaf_kn,least_m:(SEA.asdic.least_cm||22727)/100,most_m:(SEA.asdic.most_cm||250000)/100,steep_m:(SEA.asdic.steep_cm||227273)/100});
  if(SEA.hydrophones&&SEA.hydrophones.reach_cm)W.mods.hydro=SEA.hydrophones;   /* the escorts' hydrophones by the program (0x16F20) */
  W.damageScale=at(CL.damage,lv,1);
  /* the boat's own lookouts (game: SUBSIM.EXE 0xD1E0, the reach of a sighting by the Combat Level: Easy 2.4, Medium 2.2,
     Hard 2.0, Expert 1.8 million of the program's units; used here as shares of Expert's) */
  {const SR=SEA.sight_reach||[2400000,2200000,2000000,1800000];W.seeScale=SR[lv]/SR[3];}
  W.tdc.skill={err:at(CL.tdc_error,lv,1)*at(CT.error,crew,1),learn:at(CT.learn,crew,1)};
  /* the TDC's errors by the program (SUBSIM.EXE 0x3AD7C, sea.yaml tdc): thrown once when a target is locked, none on Easy */
  if(SEA.tdc&&SEA.tdc.range){const TD=SEA.tdc;W.tdc.skill.game={range:TD.range/1024,speed:TD.speed/1024,course:TD.course/65536*TAU,near:TD.near_m,far:TD.far_m,
    scale:at(TD.by_level,lv,1)*at(TD.by_crew,crew,1),cap:TD.speed_cap||0};}   /* the guessed speed no more than 9/8 of her top (game: 0x3AF65) */
  P.chartDetail=at(CL.chart,lv,'contacts');P.silentKn=(DE.silent_running||{}).kn||2;
  /* a charge going off near the boat (game: SUBSIM.EXE 0x2410, sea.yaml depth_charge_damage): measured from her bow, middle or
     stern; within 20 m she is destroyed; within 60 m she is thrown up or down away from it by 60 m less the distance, and takes
     600,000 / the distance (cm) points in the compartment it lies off, less that compartment's armour, in one of its parts
     chosen by their shares. Decoys only, not explosions, stir the water (0x38D98: the BOLD table) */
  const DCD=SEA.depth_charge_damage;W.blastsStir=false;
  const zones=[];for(let z=1;z<=8;z++)zones.push(D.parts.filter(p=>p.zone===z));
  if(DCD)W.chargeRule=(c,b)=>{if(c.air)P.lastAir=W.time;const L=b.spec.length/2*15/16,fx=Math.sin(b.heading),fz=-Math.cos(b.heading);let d=Infinity;
      for(const k of [0,1,-1]){const px=b.x+fx*L*k,pz=b.z+fz*L*k;d=Math.min(d,Math.hypot(c.x-px,c.z-pz,c.y-b.depth));}
      const out={damage:0,shake:clamp(1-d/300,0,1),r:d},reach=(DCD.reach_cm||6000)/100;if(B.invulnerable||b.lost||d>=reach)return out;
      const floor=(W.seaFloor||(DCD.sea_floor_m||500))-5;if(b.onBottom&&b.depth<floor-1.5)b.onBottom=false;
      if(DCD.push!==false&&!b.onBottom){const dz=reach-d;b.depth=c.y<b.depth?b.depth+dz:Math.max(0,b.depth-dz);
        if(b.depth>floor){b.depth=floor-.5;b.onBottom=true;}}   /* pushed past the bottom (0x12D9C): she lies on it, 0.5 m above the bottom less 5 m (the sea's depth, 500 m where the program has none), and no charge pushes her while she lies there; past the crush depth the hull fails as at any depth */
      if(d<(DCD.lethal_cm||2000)/100){b.damage(1,'Lost to a depth charge');out.damage=1;return out;}
      const rel=((Math.atan2(c.x-b.x,-(c.z-b.z))-b.heading)*65536/TAU)|0,v=Math.abs((((rel+0xc000)%65536+65536)%65536<<16>>16)),i0=v>>12,comp=i0<=3?i0:i0===4?7:i0-1;   /* 0x23B0 */
      const pts=Math.floor((DCD.points||600000)/(d*100)),C=(DCD.compartments||[])[comp];if(!C)return out;const excess=pts-C[0];out.damage=excess>0?excess/1000:0;
      if(excess>0){const t=Math.floor(R()*100),k=C[1].findIndex(x=>t<x),part=zones[comp][k<0?C[1].length-1:k];if(part)for(const e of D.hit(part.id,excess))say((e.name||e.part)+' damaged!','damage');}
      W.alert=true;return out;};
  /* rammed (game: 0x23C38): points by the Combat Level (Easy 20 and a throw under 40, Medium 20 and under 50, Hard 40 and
     under 60, Expert 60 and under 40) to one of four parts thrown (0x2A2C: compartment 2's third, 3's second, 4's third, 6's
     fourth), and she is pushed 20 m and a fifth of a metre a point deeper. The escort's own harm: ours (none if the boat is
     under water) */
  const HULL4=[[1,2],[2,1],[3,2],[5,3]];
  W.ramRule=(s,b)=>{if(b.surfaced)s.hit(0,30);if(B.invulnerable)return;const lv=real.combat===undefined?3:clamp(real.combat|0,0,3),base=[20,20,40,60][lv],thr=[40,50,60,40][lv],pts=base+Math.floor(R()*thr);
    const [c,k]=HULL4[Math.floor(R()*4)],part=zones[c]&&zones[c][k];if(part)for(const e of D.hit(part.id,pts))say((e.name||e.part)+' damaged!','damage');say('Rammed! Water coming in!','damage');
    b.depth+=20+pts*.2;if(b.depth>=(b.spec.crushDepth||275))b.damage(1,'Lost to ramming');};
  /* a shell striking (game: 0x23AC0): the boat (kind 1) takes 10 and a throw under 20 (Easy 10 less, Medium 5 less,
     Expert 5 more) in one of four parts thrown (0x2A2C, as a ram), with Vulnerable Boat on; a ship loses strength as from
     the deck gun (W.hitRule 'shell') */
  const SHH=SEA.shell_harm||{base:10,throw:20,by_level:[-10,-5,0,5]};
  W.shellRule=(sh,t)=>{if(t!==B){const r=t.hit((R()-.5)*1.6,28,W.hitRule(t,'shell'));return r;}say((W8.dlg&&W8.dlg[50])||'Hit! Water coming in!','damage');if(B.invulnerable)return;
    const lv=real.combat===undefined?3:clamp(real.combat|0,0,3),pts=Math.max(0,SHH.base+Math.floor(R()*SHH.throw)+(SHH.by_level[lv]||0));
    const [c,k]=HULL4[Math.floor(R()*4)],part=zones[c]&&zones[c][k];if(part&&pts>0)for(const e of D.hit(part.id,pts))say((e.name||e.part)+' damaged!','damage');};
  W.onBlast=(c,r)=>{if(B.invulnerable||W.chargeRule)return;if(!(r.r<60))return;
    const lx=c.x-B.x,lz=c.z-B.z,cs=Math.cos(B.heading),sn=Math.sin(B.heading),along=-(lx*sn-lz*cs),across=lx*cs+lz*sn;
    for(const e of D.burst([across,B.depth-c.y,along],Math.min(100,900/Math.max(5,r.r))*W.damageScale,7))if(e.level>0)say((e.name||e.part)+' '+['','','',''][e.level]+'damaged!','damage');};
  /* a torpedo's hit on a ship (game: 0x238F1): 800 and a throw under 400 off her strength, Easy 200 more, Medium 100, Expert
     100 less; at nothing she sinks, else a throw under 100 sinks her anyway below 15 (Easy 25, Medium 20, Expert 10). A
     shell (game: 0x23AC0): 20 and a throw under 20, Easy 10 more, Medium 5, Expert 5 less */
  const lvS=real.combat===undefined?3:clamp(real.combat|0,0,3),at2=(a,i,d)=>Array.isArray(a)&&a[i]!==undefined?a[i]:d;
  W.hitRule=(s,what)=>{if(s.strength===undefined)strengthOf(s);
    if(what==='shell'){s.strength-=(SK.shell_base||20)+Math.floor(R()*(SK.shell_throw||20))+at2(SK.shell_by_level,lvS,[10,5,0,-5][lvS]);return s.strength<=0?{sink:true}:{sink:false};}
    s.strength-=(SK.torpedo_base||800)+Math.floor(R()*(SK.torpedo_throw||400))+at2(SK.torpedo_by_level,lvS,[200,100,0,-100][lvS]);
    if(s.strength<=0)return {sink:true};return Math.floor(R()*100)<at2(SK.sink_chance,lvS,[25,20,15,10][lvS])?{sink:true}:{sink:false};};
  /* ---- the deck gun. The aim is the program's (SUBSIM.EXE 0x1311C, a shot every 0x88 of its clock while the gun fires, from
     0x12D1F): no shot when the gun's damage is over 90; the Combat Level adds a throw of error to the gun's elevation (Expert
     +-1000, Hard +-500, Medium +-200, Easy none) and to its bearing (Expert +-455, Hard +-273 of 65536 a turn); the gun's own
     damage adds +-10 of each per point. Ours: the elevation's error turned into metres of range (the program's 0x3D4/128 per
     unit of range, reading: per metre), the crew's spread with the sea and time compression (poorer under time compression,
     as the release notes say: documented), and a hit where the shell falls within the target's side or short of it by
     what its freeboard hides at that fall; what a shell does: W.hitRule (game) */
  const GA=SEA.deck_gun||{},GE=GA.elevation_error||[0,200,500,1000],GB=GA.bearing_error||[0,0,273,455],GPER=GA.per_metre||(0x3d4/128);
  function gunStep(dt){const g=P.gun;if(!g.manned)return;if(!B.surfaced){g.manned=false;return;}g.reload=Math.max(0,g.reload-dt);
    if(g.firing&&g.reload===0&&g.rounds>0){const t=W.ships.find(s=>s.id===W.tdc.id)||null;if(!t||t.gone){g.firing=false;return;}const d=Math.hypot(t.x-B.x,t.z-B.z);
      const dmg=Math.round(D.sys['deck-gun']*100);
      if(d>(GA.range_m||6000)||dmg>90){g.firing=false;say(W8.sim&&W8.sim.noArc||'The deck gun cannot bear on that target.');return;}
      g.reload=(GA.seconds||6)*(1+D.sys['deck-gun']);g.rounds--;const lv=real.combat===undefined?3:clamp(real.combat|0,0,3),u=()=>R()*2-1,gs=()=>(R()+R()+R()-1.5)/.5;
      const rough=(1+W.sea*2)*Math.sqrt(Math.max(1,P.speed)),rErr=(u()*GE[lv]+u()*dmg*10)/GPER+gs()*(15+d*.012)*rough,bErr=(u()*GB[lv]+u()*dmg*10)/65536*TAU+gs()*.003*rough;
      const los=Math.atan2(t.x-B.x,-(t.z-B.z)),a=TP.angDiff(t.heading,los),side=t.length*Math.abs(Math.sin(a))+t.spec.beam*Math.abs(Math.cos(a)),deep=t.length*Math.abs(Math.cos(a))+t.spec.beam*Math.abs(Math.sin(a));
      const fall=clamp(d*2e-5,.01,.5),hide=Math.min(d*.5,(t.spec.freeboard||5)/Math.tan(fall));
      const fx=B.x+Math.sin(los+bErr)*(d+rErr),fz=B.z-Math.cos(los+bErr)*(d+rErr);
      W.events.push({type:'gun',x:fx,z:fz,own:true});if(Math.abs(bErr*d)<side/2&&rErr>-hide&&rErr<deep){t.hit((R()-.5)*1.6,28,W.hitRule(t,'shell'));W.events.push({type:'shell hit',x:t.x,z:t.z,id:t.id});W.alert=true;}}}
  /* ---- the crew's reports from the world's events */
  const SAYS={contact:e=>{if(M.kind==='patrol')return null;const s=W.ships.find(q=>q.id===e.id);if(!s||e.via!=='sight'||!B.surfaced)return null;const L=W8.dlg||[],b=rel(Math.atan2(s.x-B.x,-(s.z-B.z)));
      return s.kind==='escort'?(L[3]||'Escort, bearing %d!').replace('%d',b):(L[24]||'A ship, bearing %d.').replace('%d',b);},   /* a single mission: the lookouts' lines (0x135EC) on a first sighting (a patrol's are called by lookouts()) */
    hit:e=>'Torpedo hit! '+(e.name||''),dud:()=>'Dud!',premature:()=>'Torpedo detonated early!',sinking:e=>'Ship sinking! '+(e.name||''),miss:()=>'Torpedo missed.',detected:()=>'They have found us!',
    'crash dive':()=>'Alarm!',surfaced:()=>'Surfaced.',dived:()=>'Dived.',aircraft:()=>M.kind==='patrol'?null:'Aircraft!','air attack':()=>'Bombs!',warn:e=>e.text,'battery low':()=>'Batteries low.',reloaded:e=>'Tube '+e.n+' loaded.'};
  function events(){for(const e of W.events){if(e._s)continue;e._s=1;const f=SAYS[e.type];if(f){const t=f(e);if(t)say(t,'event');}
      if(e.type==='sinking'){const s=W.ships.find(q=>q.id===e.id);if(s)P.sinkings.push({name:s.name,kind:s.kind==='escort'?'escort':s.spec.kind==='warship'?'warship':'merchant',tons:s.tons,cls:s.spec.clsN,day:P.day});}
      if(e.type==='depthcharge'&&e.shake>.3&&W.events.length<400){}}
    if(W.events.length>600)W.events.splice(0,300);}
  /* ---- orders */
  P.order=(what,v)=>{const ok=x=>{if(x)say('Aye, Captain!');return x;};
    switch(what){
      case 'telegraph':if(v==='back'&&!B.surfaced&&D.sys.motors>.9)return false;B.order('telegraph',v);return ok(true);
      case 'rudder':B.order('rudder',v);return true;case 'course':B.order('course',v);return ok(true);
      case 'depth':if(v==='crash'){B.order('depth','crash');P.gun.manned=false;}else B.order('depth',v);P.speed=Math.min(P.speed,v==='crash'?1:P.speed);return ok(true);
      case 'blow':B.order('depth','surface');B.ballast=Math.max(0,B.ballast-.5);return ok(true);
      case 'scope':if(D.sys.periscope>=.5&&v){say('The periscope is jammed.');return false;}B.order('scope',v);return true;
      case 'silent':P.silent=!!v;B.silent=P.silent;B.maxKn=P.silent?P.silentKn:0;say(v?'Silent running':'Silent running secured');return true;
      case 'lock':{let id=v;if(typeof v==='object'||v==='nearest'){const brg=typeof v==='object'?v.bearing:B.heading;let best=null,bd=.35;
          for(const c of W.contacts.values()){if(c.via!=='sight'||!c.ship||c.ship.gone)continue;const d=Math.abs(TP.angDiff(c.bearing,brg));if(d<bd){bd=d;best=c.ship;}}id=best?best.id:null;}
        const r=id?W.lock(id):false;if(r){const s=W.ships.find(q=>q.id===id);say('Target: '+s.name+', '+s.tons+' tons.');}return r;}
      case 'fire':{const n=v==='next'||v===undefined?W.nextTube(true)||W.nextTube():v;if(!n){say('No torpedoes.');return false;}if(D.sys[n<=B.spec.tubes.bow?'tubes-bow':'tubes-stern']>=.5){say('That tube\'s outer door is damaged: it will not open.');return false;}
        const t=W.fire(n);if(t&&t.why){say(t.why);return false;}say('Torpedo los!');return true;}
      case 'load':{const t=W.tubes.find(q=>q.n===v.tube);if(t&&!t.load){W.set.type=v.type;return true;}return false;}
      case 'gun':if(v==='man'){if(!B.surfaced){say('Not while we are submerged, Herr Kaleun.');return false;}P.gun.manned=true;return ok(true);}if(v==='unman'){P.gun.manned=false;P.gun.firing=false;return true;}
        if(v==='fire'){if(!P.gun.manned)P.order('gun','man');if(!W.tdc.id)P.order('lock','nearest');P.gun.firing=!!W.tdc.id;return P.gun.firing;}return false;
      case 'speed':{const step=v==='up'||v===2?1:v==='down'||v===-2?-1:0;let i=P.speeds.indexOf(P.speed);if(i<0)i=P.speeds.findIndex(q=>q>=P.speed);   /* a step up or down the clock's speeds (+2/-2 or 'up'/'down'), else the speed given */
        if(step){const was=P.speed;P.speed=P.speeds[clamp(i+step,0,P.speeds.length-1)];if(step>0&&P.speed>P.cap()){const ok=P.speeds.filter(q=>q<=P.cap());P.speed=Math.max(was,ok.length?ok[ok.length-1]:1);}return true;}if(typeof v==='number'&&v>=1){P.speed=Math.min(v,Math.max(1,P.cap()));return true;}return false;}
      case 'home':if(M.kind!=='patrol'){P.end('Mission ended');return true;}
        {const [hx,hz]=GM.metres(origin.lat,origin.lon,base.outLat,base.outLon);P.target={x:hx,z:hz};P.homeward=true;B.order('course',(Math.atan2(hx-B.x,-(hz-B.z))+TAU)%TAU);say('Inbound.');return true;}
      case 'bold':if(!(P.bold>0)){say('There is no BOLD left aboard.');return false;}if(B.surfaced||B.depth<((SEA.bold||{}).below_m||4.5))return false;P.bold--;W.blasts.push({t:W.time,x:B.x,z:B.z});if(W.blasts.length>10)W.blasts.shift();say('BOLD released.');return true;
      case 'end':P.end(v||'Mission ended');return true;}
    return false;};
  P.end=(why,lost)=>{if(P.over)return;P.over={why,lost:!!lost,won:P.sinkings.length>0};};
  /* the port the boat came to (SIMOUT +0xE): the simulator changes it only when she asks by radio to put in and is within 60 of one of
     SUB_PORT's ports (0x35D01, 0x105C4: the nearest, by the ports' own places); else she comes home to the port she sailed from. Ours has
     no such request, so she always comes home to that port */
  const portReached=()=>P.fromPort===undefined?-1:P.fromPort;
  P.report=()=>({byAir:!!(P.over&&P.over.lost&&P.lastAir!==undefined&&W.time-P.lastAir<120),sinkings:P.sinkings.map(s=>({kind:s.kind,tons:s.tons,cls:s.cls,name:s.name})),days:Math.max(1,Math.ceil(W.time/86400)),ended:Math.floor((start+W.time/60)/1440)-Math.floor(start/1440),lost:!!(P.over&&P.over.lost),
    early:!!(P.over&&P.over.early),port:portReached(),damage:Math.round(D.parts.reduce((a,p)=>a+p.damage,0)/Math.max(1,D.parts.length)),why:P.over&&P.over.why});
  /* ---- the clock */
  /* ---- the time compression's caps (SUBSIM.EXE 0x2ECD0 adds one, 0x2ED74 changes it, 0x2ED48 takes it off, 0x2EDA8 the least
     of them holds 0x996A8, the clock's ticks a frame; 0x3B09B prints the compression made and the one asked for). A cap is in
     ticks a frame and the compression made is a sixteenth of it (seen: 0x1000 shows 0256x, 0x200 0032x). Each thing in the
     water holds its own: an aircraft 0x2004 (512x) from when it is made (0x91DB), 0x404 (64x) on its run at the boat (0x869E)
     and 512x again after (0x881F); a convoy whose ships are made 0x2002 (512x, 0x193E0), 0x1000 (256x) once it is within the
     visibility of the boat and 0x2001 again past twice that (0x2C627, the visibility at 0x79578 from 0x990E3); a depth
     charge in the water 0x400 (64x, 0x1D001). With none, the clock goes to 4096x. The request stays as asked when a cap
     comes; raising it past the cap leaves it at the cap (the original's frame governor 0x2EB74 holds it there: seen
     "0256x, 0256x") */
  const CAPS=SEA.compression_caps||{aircraft:512,aircraft_run:64,convoy:512,convoy_near:256,charge:64};
  P.cap=()=>{if(M.kind!=='patrol')return Infinity;let c=Infinity;
    for(const q of W.planes)if(!q.gone&&!q.down)c=Math.min(c,q.mode==='run'?CAPS.aircraft_run:CAPS.aircraft);
    if(bdu){const v=visM();for(const cv of bdu.convoys){if(!cv.tac)continue;const C=cv.tac;let d=Infinity;for(const q of C.ships)if(!q.gone)d=Math.min(d,Math.hypot(q.x-B.x,q.z-B.z));
      if(d<v)cv.near=true;else if(d>2*v)cv.near=false;c=Math.min(c,cv.near?CAPS.convoy_near:CAPS.convoy);}}
    if(W.charges.some(q=>!q.done))c=Math.min(c,CAPS.charge);
    if(W.homers&&W.homers.some(q=>!q.done))c=Math.min(c,CAPS.homing||512);   /* an air-dropped homing torpedo running: 0x200 (32x), 0x1CC2C */
    return c;};
  P.made=()=>Math.min(P.speed,P.cap());
  P.step=real=>{if(P.over)return P;let left=real*P.made();
    /* with nothing within 20 km and the clock well up, the world may take long steps (the long passages of a patrol) */
    const calm=!W.planes.length&&!W.torps.some(t=>!t.done)&&!W.charges.length;let nearM=Infinity;for(const q of W.ships)if(!q.gone){const d=Math.hypot(q.x-B.x,q.z-B.z);if(d<nearM)nearM=d;}
    const quiet=P.made()>64&&calm&&nearM>20000;W.maxStep=quiet?10:calm&&P.made()>8&&nearM>8000?2:.25;W.noRide=P.made()>4;   /* a convoy met 8 to 60 km off takes 2 s steps under compression (ours, for speed) */
    const SP=P.made();while(left>1e-6&&!P.over){const h=Math.min(left,SP>64?(quiet?120:30):SP>8?4:1);left-=h;const was=[B.x,B.z];W.step(h);P.time+=h;P.day=Math.floor(W.time/86400);radio();bduStep();
      if(P.seaCm!==undefined&&P.seaCm!==null&&G.depthMap){const w=P.where(),c=AF.chartCell(w.lat,w.lon),k=c[0]+','+c[1];if(k!==P.cellKey){const sc=AF.seaDepth(G.depthMap,w.lat,w.lon);
          if(sc<P.seaCm&&(sc-500)/100<B.depth-B.spec.draft){B.x=was[0];B.z=was[1];B.speed=0;}else{P.cellKey=k;P.seaCm=sc;W.seaFloor=Math.max(1,sc/100);P.lat=w.lat;P.lon=w.lon;}}}   /* she cannot sail on into shallower water than she draws: held where she was, stopped (0x12D9C every tick) */
      if(P.seaCm!==undefined&&P.seaCm!==null){const fl=(P.seaCm-500)/100;   /* deeper than the sea's depth less 5 m (0x2482, 0x12D9C): she lies on the bottom, 0.5 m off it, stopped; over land or the shallows, aground */
        if(B.depth-B.spec.draft>fl){B.depth=B.spec.draft+Math.max(0,fl-.5);B.vz=0;B.speed=0;if(!B.onBottom){B.onBottom=true;say(fl>4.5?((W8.dlg&&W8.dlg[60])||'On the bottom.'):((W8.dlg&&W8.dlg[47])||'Aground: back her off.'),'crew');   /* DLG 60 below 4.5 m, else 47 (0x12DDB) */}}
        else if(B.onBottom&&B.depth-B.spec.draft<fl-1.5)B.onBottom=false;}
      D.step(h,{surfaced:B.surfaced,silent:P.silent});waterStep(h);
      if(!EF){if(D.leak>0&&!B.surfaced)B.damage(D.leak*h*.00002,'flooded');}
      if(W.homers&&W.homers.length&&HT&&HT.homerStep){for(const q of W.homers)HT.homerStep(q,B,W,h);W.homers=W.homers.filter(q=>!q.done);}
      gunStep(h);strategic(h);if(P_SAVED.route&&W.convoy)routeStep();if(LES)trainStep(h);if(M.kind==='patrol'){lookouts();areaStep();}coverStep(h);contactStep();events();
      if(B.lost){P.end('Boat lost: '+B.lost,true);break;}
      if(W.over&&!W.open){P.end(W.over.why);break;}
      if(M.kind==='patrol'&&P.homeward){const d=Math.hypot(P.target.x-B.x,P.target.z-B.z);if(d<(PA.home_km||12)*1000){P.end('Home',false);break;}}
      if(W.alert){W.alert=false;if(P.speed>1){P.speed=1;}break;}}
    return P;};
  P.status=()=>({course:deg(B.heading),kn:Math.round(B.kn*10)/10,depth:Math.max(0,Math.round(B.depth-B.spec.draft)),duk:AF&&AF.underKeel?AF.underKeel(P.seaCm,Math.max(0,B.depth-B.spec.draft)):null,speed:Math.min(P.speed,P.cap()),want:P.speed,battery:Math.round(B.battery*100),fuel:Math.round(B.fuel),air:Math.round(B.air*100),hull:Math.round(B.hull*100)});
  if(M.kind!=='patrol')say('Contact reported.','crew');   /* a war patrol starts with no crew line (the original's none: seen in DOSBox, round 15) */
  return P;}
const api={create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAotdSea=api;
})(typeof window!=='undefined'?window:globalThis);
