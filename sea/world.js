/* Rabblings Engine, shared by the submarine games: the world of one patrol, with nothing drawn: the boat, the ships, the torpedoes and depth charges, the
   sea and sky's effect on sight and hearing, what the boat knows of the ships about it, the time of day, and the score.
   Our own code. Plain JS: node tests/deep.js runs whole attacks with it; deep/dpmain.js draws it.

     RabDeepSim.create({mode: 'patrol' | 'free', seed, hour, sea 0..1, target, escort}) -> world
       A game with its own figures also gives: boat (the submarine's figures, sea/sub.js's shape), tubes, stock, torpedoes
       ({name: TYPES-shaped figures}), convoy (sea/ships.js convoy's options: its ships may be figures), ships (a list of
       [figures, {x, z, heading, kn, name}]), dud (the share of torpedoes that fail), reload (seconds a torpedo), skill
       (the escorts' 0..1), air (aircraft: sea/air.js)
       world.step(dt)            seconds of game time (any length: it is cut into steps of at most a quarter second, or
                                 world.maxStep: a game's long passages with nothing near may take longer steps)
       world.boat                sea/sub.js; world.ships (every ship), world.convoy (patrol), world.torps, world.charges
       world.tubes               [{n, bow, load ('G7a' | 'G7e' | null), reload (s left)}], world.stock {bow: {G7a, G7e}, stern}
       world.set                 the torpedo settings: {type for the next reload, speed (G7a's setting 0..2), depth (m)}
       world.lock(id)            the target for the TDC; world.tdc (sea/torpedo.js); world.solution()
       world.fire(n)             fire tube n on the TDC's solution (straight ahead with none); -> the torpedo or {why}
       world.contacts            Map id -> {id, via ('sight' | 'sound' | 'report'), x, z, bearing, t (since last), ship}
       world.events              what happened since last read (for sounds, pictures and the log): take() empties it
       world.alert               set when something wants the time back to x1 (a new contact, a charge, a hit)
       world.light() 0..1        daylight now; world.hour; world.sea; world.W (the waves)
       world.score               {sunk: [{name, type, tons}], tons, fired, hits, duds}; world.over: null | {why, won}
       world.end(why)            end the patrol now */
(function(root){
'use strict';
const need=(g,p)=>root[g]||require(p);
const OC=need('RabOcean','./ocean.js'),BT=need('RabSeaSub','./sub.js'),TP=need('RabSeaTorpedo','./torpedo.js'),SH=need('RabSeaShips','./ships.js'),ES=need('RabSeaEscort','./escort.js');
if(!root.RabOcean)root.RabOcean=OC;
const KN=BT.KN,TAU=Math.PI*2,clamp=(v,a,b)=>v<a?a:v>b?b:v;
function rng(seed){let s=(Math.imul((seed>>>0)^0x9e3779b9,0x85ebca6b)^((seed>>>0)>>>13))>>>0||5;for(let i=0;i<4;i++){s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;}return ()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};}
/* daylight by the hour, from the sun's height (a mid-latitude day in autumn): 0 is a dark night */
function daylight(h){const e=Math.sin(((h-6)/12)*Math.PI);return clamp((e+.1)/.35,0,1)*.97+.03;}   /* the sun's height as render/sky.js has it: up at 6, down at 18 */
function create(o={}){const R=rng(o.seed||20261226),mode=o.mode==='free'?'free':'patrol';
  const W={mode,R,time:0,hour:o.hour===undefined?10:o.hour,sea:o.sea===undefined?.3:o.sea,vis:o.vis===undefined?1-(o.sea||.3)*.35:o.vis,
    ships:[],torps:[],charges:[],homers:[],shells:[],convoys:[],planes:[],events:[],contacts:new Map(),alert:false,over:null,alarm:null,
    score:{sunk:[],tons:0,fired:0,hits:0,duds:0},
    set:{type:'G7e',speed:0,depth:3},log:[]};
  W.W=OC.spectrum(W.sea,{seed:(o.seed||1)*7+3,wind:o.wind===undefined?.5+R()*1.5:o.wind});
  W.light=()=>daylight(W.hour);
  /* W.mods: a game's own detection figures (sea/escort.js); masked: a merchant within W.mods.maskM of the boat, her noise hiding the boat's */
  W.blasts=[];   /* the last ten explosions under water: a game's ASDIC is stirred by them */
  W.env=()=>{const e={light:W.light(),sea:W.sea,vis:W.vis};if(W.mods){e.mods=W.mods;e.blasts=W.blasts;e.time=W.time;const b=W.boat,m=W.mods.maskM||0;e.masked=m>0&&W.ships.some(s=>!s.gone&&s.kind==='merchant'&&Math.hypot(s.x-b.x,s.z-b.z)<m);}return e;};
  W.boat=BT.boat(o.boat||null,{x:o.bx||0,z:o.bz||0,heading:o.heading||0,depth:o.depth});
  W.TYPES=Object.assign({},TP.TYPES,o.torpedoes||{});
  W.tubes=o.tubes||[{n:1,bow:true,load:'G7e',reload:0},{n:2,bow:true,load:'G7e',reload:0},{n:3,bow:true,load:'G7a',reload:0},{n:4,bow:true,load:'G7a',reload:0},{n:5,bow:false,load:'G7e',reload:0}];
  W.stock=o.stock||{bow:{G7a:3,G7e:5},stern:{G7a:0,G7e:1}};W.reloadTime=o.reload||540;W.skill=o.skill===undefined?.5:o.skill;
  W.tdc=TP.tdc({seed:(o.seed||1)*13+1});
  if(o.ships){for(const [spec,p] of o.ships){const s=SH.ship(spec,Object.assign({seed:Math.floor(R()*1e9)},p));s.steer(s.heading,p.kn||0);if(s.kind==='escort')s.ai={mode:'station',t:0};W.ships.push(s);}W.target=W.ships[0];}
  else if(mode==='patrol'){
    /* the convoy, reported: 9 merchants in three columns, a destroyer and three corvettes, sailing east across the boat's front */
    const C=SH.convoy(Object.assign({x:o.cx===undefined?-17000:o.cx,z:o.cz===undefined?-9000:o.cz,course:o.course===undefined?Math.PI/2:o.course,kn:o.kn||7.5,seed:(o.seed||1)*31,
      escorts:o.escorts},o.convoy||{}));W.convoy=C;W.convoys.push(C);for(const s of C.ships)s.convoy=C;W.ships.push(...C.ships);
    W.contacts.set('convoy',{id:'convoy',via:'report',x:C.x,z:C.z,course:C.base,t:0,bearing:Math.atan2(C.x,-C.z)});
    W.boat.heading=o.heading||0;if(!o.convoy)W.log.push('Convoy reported to the north-west, sailing east at about 7 knots.');}
  else{const tt=o.target||'freighter',d=o.range||3500,b=o.bearing===undefined?Math.PI/4:o.bearing;
    const s=SH.ship(tt,{x:Math.sin(b)*d,z:-Math.cos(b)*d,heading:o.tcourse===undefined?Math.PI*1.5:o.tcourse,kn:o.tkn||8,name:SH.NAMES[Math.floor(R()*SH.NAMES.length)],seed:(o.seed||1)*17});
    s.steer(s.heading,o.tkn||8);W.ships.push(s);W.target=s;
    if(o.escort){const e=SH.ship(o.escort,{x:s.x+Math.cos(s.heading)*1500,z:s.z+Math.sin(s.heading)*1500,heading:s.heading,kn:o.tkn||8,name:'Hedgewort',seed:(o.seed||1)*19});e.ai={mode:'station',t:0};e.guard=s;W.ships.push(e);}
    W.log.push('A '+s.spec.name.toLowerCase()+' to the north-east.');}
  for(const s of W.ships)if(s.kind==='escort')s.charges=s.spec.charges;
  const ev=(type,x)=>{const e=Object.assign({type,t:W.time},x||{});W.events.push(e);return e;};
  W.take=()=>W.events.splice(0);
  W.lock=id=>{const s=W.ships.find(q=>q.id===id);if(!s){W.tdc.unlock();return false;}W.tdc.lock(id,{x:s.x,z:s.z,course:s.heading,speed:s.speed,top:s.spec.top*KN},W.boat);ev('lock',{id});return true;};
  W.torpSpeed=type=>{const T=W.TYPES[type||'G7e']||TP.TYPES.G7e;return T.settings[clamp(W.set.speed,0,T.settings.length-1)];};
  W.solution=n=>{const tube=W.tubes.find(t=>t.n===(n||W.nextTube()))||W.tubes[0],type=tube.load||W.set.type,set=W.torpSpeed(type);
    return W.tdc.solution(W.boat,set.kn*KN,{stern:!tube.bow,reach:W.boat.spec.length/2,maxRange:set.range});};
  W.nextTube=bow=>{const t=W.tubes.find(t=>t.load&&(bow===undefined||t.bow===bow));return t?t.n:null;};
  /* fire a tube: on the TDC's solution when there is one, else straight out */
  W.fire=n=>{const b=W.boat,t=W.tubes.find(q=>q.n===n);if(!t||!t.load)return {why:'tube '+n+' is empty'};
    if(b.depth>22)return {why:'too deep to fire'};if(b.lost)return {why:'lost'};
    const type=t.load,set=W.torpSpeed(type),s=W.tdc.id?TP.solve(b,W.tdc.estimate(b),set.kn*KN,{stern:!t.bow,reach:b.spec.length/2}):null;
    const ax=t.bow?b.heading:b.heading+Math.PI,course=s&&s.ok?s.course:(s&&Math.abs(s.gyro||0)<=Math.PI/2?s.course:ax);
    const x=b.x+Math.sin(ax)*b.spec.length/2,z=b.z-Math.cos(ax)*b.spec.length/2;
    const TT=W.TYPES[type],tp=TP.fire({type,spec:TT,setting:clamp(W.set.speed,0,(TT?TT.settings.length:1)-1),x,z,heading:ax,course,depth:W.set.depth,seed:Math.floor(R()*1e9),dud:typeof o.dud==='function'?o.dud(type):o.dud,premature:typeof o.premature==='function'?o.premature(type):o.premature});tp.from=n;tp.target=W.tdc.id;
    W.torps.push(tp);t.load=null;t.reload=0;W.score.fired++;ev('torpedo',{n,x,z,torp:type,wake:tp.wake,tid:tp.id});
    if(tp.wake&&W.light()>.4)W.wakeSeen={x,z,t:W.time+40+R()*60};   /* a steam torpedo's trail may be seen and followed back */
    return tp;};
  /* the escorts' guns at a surfaced boat */
  W.shoot=(e,d)=>{ev('gun',{by:e.id,x:W.boat.x+(R()-.5)*d*.08,z:W.boat.z+(R()-.5)*d*.08});const p=.03+.2*Math.pow(1-clamp(d/4500,0,1),2);if(R()<p){W.boat.damage((.08+R()*.08)*(W.damageScale===undefined?1:W.damageScale),'sunk by gunfire');ev('shell hit',{x:W.boat.x,z:W.boat.z});W.alert=true;}};
  /* more convoys and aircraft as a patrol goes on (a game's strategic layer adds them, sea/air.js flies them) */
  W.addConvoy=co=>{const C=SH.convoy(Object.assign({seed:Math.floor(R()*1e9)},co));W.convoys.push(C);if(!W.convoy)W.convoy=C;for(const s of C.ships){s.convoy=C;if(s.kind==='escort')s.charges=s.spec.charges;W.ships.push(s);}return C;};
  W.addShip=(spec,p)=>{const s=SH.ship(spec,Object.assign({seed:Math.floor(R()*1e9)},p));s.steer(s.heading,p.kn||0);if(s.kind==='escort'){s.ai={mode:'station',t:0};s.charges=s.spec.charges;}W.ships.push(s);return s;};
  W.drop=s=>{W.ships=W.ships.filter(q=>q!==s);W.contacts.delete(s.id);for(const C of W.convoys){C.ships=C.ships.filter(q=>q!==s);C.merchants=C.merchants.filter(q=>q!==s);C.escorts=C.escorts.filter(q=>q!==s);}W.convoys=W.convoys.filter(C=>C.ships.length);W.convoy=W.convoys[0]||null;};
  W.addPlane=P=>{W.planes.push(P);return P;};
  W.end=why=>{if(!W.over)W.over={why:why||'Patrol ended',won:W.score.tons>0,time:W.time};};
  /* what the boat knows: ships seen from the bridge or the periscope, ships heard under water */
  function sense(dt){const b=W.boat,L=W.light(),vis=W.vis*(1-.35*W.sea);
    const eye=b.surfaced?1:(b.scope.up?.62:0);
    for(const s of W.ships){if(s.gone){W.contacts.delete(s.id);continue;}const dx=s.x-b.x,dz=s.z-b.z,d=Math.hypot(dx,dz),bearing=(Math.atan2(dx,-dz)+TAU)%TAU;
      const big=s.kind==='merchant'?1:.75,burning=s.fires.length?2.5:1,see=(1500+15000*L)*vis*eye*big*Math.min(burning,1+(1-L)*2)*(W.seeScale||1);   /* W.seeScale: a game's own (Aces of the Deep: the Combat Level) */
      const heard=b.surfaced?0:(s.kind==='merchant'?12000:9000)*(.4+.6*s.speed/(10*KN))*(1-.4*W.sea)*clamp(1-b.speed/(8*KN)*.5,.5,1);
      let c=W.contacts.get(s.id);const isNew=!c||c.via==='sound'&&d<see;
      if(d<see){if(!c){c={id:s.id};W.contacts.set(s.id,c);}Object.assign(c,{via:'sight',x:s.x,z:s.z,bearing,t:0,ship:s,course:s.heading,kn:s.speed/KN,range:d});if(isNew){ev('contact',{id:s.id,via:'sight'});if(!W.quietContacts)W.alert=true;}}
      else if(d<heard){if(!c){c={id:s.id};W.contacts.set(s.id,c);ev('contact',{id:s.id,via:'sound'});if(!W.quietContacts)W.alert=true;}if(c.via!=='sight'||c.t>60)Object.assign(c,{via:'sound',bearing,t:0,ship:s,range:null});}
      else if(c){c.t+=dt;if(c.t>900)W.contacts.delete(s.id);}}
    const cv=W.contacts.get('convoy');if(cv&&W.convoy){if([...W.contacts.values()].some(c=>c.via==='sight'&&c.ship&&c.ship.kind==='merchant'))W.contacts.delete('convoy');else{cv.t+=dt;}}
    /* the TDC watches its target while it is in sight */
    if(W.tdc.id){const s=W.ships.find(q=>q.id===W.tdc.id),c=s&&W.contacts.get(s.id);
      if(s&&!s.gone&&c&&c.via==='sight')W.tdc.observe(dt,{x:s.x,z:s.z,course:s.heading,speed:s.speed},b,W.zoom||1.5);else W.tdc.unseen(dt);
      if(!s||s.gone)W.tdc.unlock();}}
  function tick(dt){W.time+=dt;W.hour=(W.hour+dt/3600)%24;const b=W.boat,sea={W:W.W,t:W.time},env=W.env(),shipSea=W.noRide?{W:null,t:W.time}:sea;   /* W.noRide: the ships' wave riding (only seen) left off, e.g. under time compression */
    b.step(dt,sea);for(const e of b.events.splice(0)){ev(e);if(/damage|crash|air|battery/.test(e))W.alert=true;}
    for(const C of W.convoys)C.step(dt,shipSea);for(const s of W.ships){if(s.convoy)continue;if(s.kind==='escort'&&s.guard&&s.ai.mode==='station'&&!s.guard.gone){const g=s.guard,px=g.x+Math.cos(g.heading)*1400+Math.sin(g.heading)*600,pz=g.z+Math.sin(g.heading)*1400-Math.cos(g.heading)*600,d=Math.hypot(px-s.x,pz-s.z);s.steer(d>300?Math.atan2(px-s.x,-(pz-s.z)):g.heading,clamp(g.speed/KN+d/200,0,14));}s.step(dt,shipSea);}
    /* escorts hunt */
    if(W.wakeSeen&&W.time>=W.wakeSeen.t){W.alarm={x:W.wakeSeen.x+(R()-.5)*500,z:W.wakeSeen.z+(R()-.5)*500,reach:5000};W.wakeSeen=null;}
    const H={charges:W.charges,events:W.events,R,shoot:W.shoot,alarm:W.alarm,deepest:W.deepest};
    for(const s of W.ships)if(s.kind==='escort'){const was=s.ai.mode;if(W.hunt)W.hunt(s,b,env,dt,W);else ES.hunt(s,b,env,dt,H);if(was!==s.ai.mode&&s.ai.mode==='attack'){W.alert=true;}}
    if(W.everyTick)W.everyTick(dt,b,env);   /* a game's own doings each tick (Aces of the Deep: the warships' and merchants' guns) */
    for(const e of W.events)if(e.type==='detected'&&!e.seen){e.seen=1;W.alert=true;}
    /* rams */
    for(const s of W.ships){if(s.gone||b.lost)continue;const d=Math.hypot(s.x-b.x,s.z-b.z);if(d<s.length*.45&&b.depth<s.draft+b.spec.draft+4&&!s.rammed){s.rammed=true;if(W.ramRule)W.ramRule(s,b);else{b.damage(b.surfaced?.75:.5,'rammed');s.hit(0,60);}ev('ram',{by:s.id,x:b.x,z:b.z});W.alert=true;}   /* W.ramRule: a game's own */else if(d>s.length)s.rammed=false;}
    /* shells in flight (a game's guns put them in W.shells: {x, z, tx, tz, at, by}): at their fall each strikes what it
       meets, the boat or a ship within W.shellMeet m (5) of her hull's line; W.shellRule(shell, target) does the harm */
    if(W.shells.length){for(const sh of W.shells){if(W.time<sh.at)continue;sh.done=true;let hit=null;const meet=W.shellMeet||5;
        const near=(o,L)=>{const fx=Math.sin(o.heading||0),fz=-Math.cos(o.heading||0),rx=sh.tx-o.x,rz=sh.tz-o.z,al=clamp(rx*fx+rz*fz,-L/2,L/2);return Math.hypot(rx-fx*al,rz-fz*al);};
        if(!b.lost&&b.depth<(W.shellDepth||4.5)&&near(b,b.spec.length||67)<=meet)hit=b;
        else for(const s of W.ships){if(s.gone||s.id===sh.by)continue;if(near(s,s.length||100)<=meet+(s.spec&&s.spec.beam||10)/2){hit=s;break;}}
        if(hit){ev('shell hit',{x:sh.tx,z:sh.tz,id:hit===b?null:hit.id,by:sh.by,boat:hit===b});if(W.shellRule)W.shellRule(sh,hit);else if(hit===b)b.damage(.1*(W.damageScale===undefined?1:W.damageScale),'sunk by gunfire');else hit.hit(0,28);W.alert=true;}
        else ev('splash',{x:sh.tx,z:sh.tz,by:sh.by});}
      W.shells=W.shells.filter(sh=>!sh.done);}
    /* aircraft */
    for(const P of W.planes)P.step(dt,b,env,{charges:W.charges,homers:W.homers,events:W.events,R,get alert(){return W.alert;},set alert(v){W.alert=v;},get quietContacts(){return !!W.quietContacts;}});W.planes=W.planes.filter(P=>!P.gone);
    /* torpedoes */
    for(const t of W.torps){if(t.done)continue;t.step(dt,W.sea);
      for(const s of W.ships){if(s.gone||t.done)continue;const h=TP.strike(t,s,W.sea);if(!h)continue;
        if(h.under){if(!t.under){t.under=true;ev('under',{id:s.id,x:h.x,z:h.z});}continue;}
        if(h.dud){W.score.duds++;ev('dud',{id:s.id,x:h.x,z:h.z});W.alert=true;continue;}
        W.score.hits++;const r=s.hit(h.at,(W.TYPES[t.type]||{}).warhead||280,W.hitRule?W.hitRule(s,'torpedo',t):undefined);   /* W.hitRule: a game's own sinking rule */ev('hit',{id:s.id,x:h.x,z:h.z,at:h.at,fire:r.fire,name:s.name});W.alert=true;
        if(s.convoy){s.convoy.hitAlarm=900;W.alarm={x:b.x+(R()-.5)*1800,z:b.z+(R()-.5)*1800,reach:6000};}
        else W.alarm={x:b.x+(R()-.5)*1500,z:b.z+(R()-.5)*1500,reach:5000};}
      if(t.done==='ran out')ev('miss',{id:t.id});
      if(t.done==='premature'&&!t.told){t.told=1;ev('premature',{id:t.id,x:t.x,z:t.z});W.alert=true;W.alarm={x:t.x,z:t.z,reach:4000};}}
    W.torps=W.torps.filter(t=>!t.done||W.time-(t.doneAt||(t.doneAt=W.time))<5);
    /* depth charges sink to their depth and go off */
    /* c.sink: a game's own sinking speed (m/s); c.contact: a bomb that goes off only on striking the boat's hull (the ahead-thrown weapon) */
    /* W.chargeRule(c, b): a game's own effect of a charge on the boat (it does the harm itself and gives {damage, shake, r}); W.blastsStir: whether explosions stir the ASDIC (Sea: yes; a game may keep W.blasts for its decoys) */
    const boom=c=>{c.done=true;if(W.blastsStir!==false){W.blasts.push({t:W.time,x:c.x,z:c.z});if(W.blasts.length>10)W.blasts.shift();}const r=W.chargeRule?W.chargeRule(c,b):ES.blast(c,b);ev('depthcharge',{x:c.x,z:c.z,y:c.y,shake:r.shake,damage:r.damage,r:r.r,air:!!c.air,contact:!!c.contact});if(W.onBlast)W.onBlast(c,r);
        if(r.damage>0&&!W.chargeRule){b.damage(r.damage*(W.damageScale===undefined?1:W.damageScale),'sunk by depth charges');W.alert=true;}if(r.shake>.2)W.alert=true;};
    for(const c of W.charges){if(c.done)continue;c.t+=dt;c.y+=(c.sink||ES.SINK)*dt;
      if(c.contact){const lx=c.x-b.x,lz=c.z-b.z,along=lx*Math.sin(b.heading)-lz*Math.cos(b.heading),across=lx*Math.cos(b.heading)+lz*Math.sin(b.heading);
        if(!b.lost&&!b.surfaced&&Math.abs(along)<b.spec.length/2&&Math.abs(across)<b.spec.beam/2+1&&Math.abs(c.y-b.depth)<3)boom(c);else if(c.y>=c.set)c.done=true;continue;}
      if(c.y>=c.set)boom(c);}
    W.charges=W.charges.filter(c=>!c.done);
    /* sinking and the score */
    for(const s of W.ships){if(s.down&&!s.counted){s.counted=true;W.score.sunk.push({name:s.name,type:s.spec.name,tons:s.tons,kind:s.kind});W.score.tons+=s.kind==='merchant'?s.tons:0;W.score.warships=(W.score.warships||0)+(s.kind==='escort'?1:0);ev('sinking',{id:s.id,name:s.name,x:s.x,z:s.z});W.alert=true;}}
    /* reloading: one tube at a time in each room, about nine minutes a torpedo */
    for(const room of [true,false]){const t=W.tubes.find(q=>q.bow===room&&!q.load&&(q.reload>0||stockOf(room)>0));if(!t)continue;if(b.depth>200)continue;
      t.reload+=dt;if(t.reload>=W.reloadTime){const st=room?W.stock.bow:W.stock.stern,want=st[W.set.type]>0?W.set.type:Object.keys(st).find(k=>st[k]>0);if(st[want]>0){st[want]--;t.load=want;t.reload=0;ev('reloaded',{n:t.n,torp:want});}}}
    sense(dt);
    if(b.lost&&!W.over){W.over={why:'Boat lost: '+b.lost,won:false,lost:true,time:W.time};ev('lost');}
    if(!W.over){if(W.mode==='free'&&W.target&&W.target.gone&&W.ships.every(s=>s.kind!=='escort'||true))W.over={why:'Target sunk',won:true,time:W.time};
      if(W.convoy&&!W.open){const live=W.convoy.merchants.filter(s=>!s.down),far=live.every(s=>Math.hypot(s.x-b.x,s.z-b.z)>45000);
        if(!live.length)W.over={why:'The whole convoy sunk',won:true,time:W.time};else if(far&&W.time>600)W.over={why:'The convoy got away',won:W.score.tons>0,time:W.time};}}}
  const stockOf=bow=>{const s=bow?W.stock.bow:W.stock.stern;let n=0;for(const k in s)n+=s[k];return n;};
  W.stockOf=stockOf;
  W.step=dt=>{if(W.over&&W.over.lost)return W;let left=dt;while(left>1e-6){const h=Math.min(W.maxStep||.25,left);tick(h);left-=h;}return W;};
  return W;}
const api={create,daylight};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabSeaWorld=root.RabDeepSim=api;
})(typeof window!=='undefined'?window:globalThis);
