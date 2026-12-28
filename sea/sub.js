/* Rabblings Engine, shared by the submarine games (Sea, Aces of the Deep): the submarine. Sea's own boat is, a Type VIIC, from its published figures. Our own code; nothing of any game's.
   Plain JS, no THREE: node tests/deep.js runs it on its own.

     RabDeepBoat.VIIC                  the published figures (see below)
     RabDeepBoat.boat(spec, o) -> boat  o: {x, z, heading, depth, battery, fuel, air}
       boat.order('telegraph', 'back' | 'stop' | '1/3' | '2/3' | 'full' | 'flank')
       boat.order('rudder', -1..1)      port is negative; boat.order('course', radians) steers to a course instead
       boat.order('depth', 'surface' | 'periscope' | 'crash' | metres)
       boat.order('scope', true | false) raise or lower the periscope
       boat.step(dt, sea)               sea: {W, t} (sea/ocean.js waves and time) or null for a flat sea
       boat.damage(amount, why)         the hull takes it (0..1 of the hull)
     The boat's state: x (east, m), z (south, m), heading (radians, 0 north, clockwise), speed (m/s, ahead), kn,
       depth (the keel's depth, m: its draught when surfaced), vz (m/s, down is positive), planes, trim, ballast (0
       blown .. 1 flooded), surfaced, engine ('diesel' | 'electric' | 'none'), battery, air (0..1), fuel (tonnes),
       hull (0..1), lost (why, or null), pitch, roll, heave (from the waves at the surface, radians and m),
       scope {up, height (the head above the water, m), shake 0..1, can}, noise() 0..1, wake() 0..1, events [names]

   Speeds and endurance from the published figures: about 17.7 kn surfaced on the two diesels, 7.6 kn submerged on the
   electric motors; 8,500 nautical miles at 10 kn surfaced on 113.5 t of fuel, 80 miles at 4 kn submerged. The battery
   runs down much faster at speed (about an hour and a quarter at 7.6 kn) and is charged by the diesels on the surface
   (about eight hours from flat, less when running fast). A crash dive takes it under to periscope depth in about 30 s.
   Test depth 220 m; beyond it the hull starts to give, and it is crushed at about 275 m. */
(function(root){
'use strict';
const KN=1852/3600,TAU=Math.PI*2;
const VIIC={name:'Type VIIC',length:67.1,beam:6.2,draft:4.74,dispSurf:769,dispSub:871,crew:44,
  surfKn:17.7,subKn:7.6,fuel:113.5,range:{kn:10,nmi:8500},subRange:{kn:4,nmi:80},
  /* hours the battery lasts at a steady speed (knots): 80 miles at 4 kn; an hour and a quarter flat out */
  endurance:[[0,110],[2,46],[4,20],[6,5.5],[7.6,1.25]],chargeHours:8,airHours:40,
  testDepth:220,crushDepth:275,periscopeDepth:13.5,scopeDepth:18,scopeFast:5.5,crashTime:30,
  turnDiameter:280,turnDiameterSub:300,tubes:{bow:4,stern:1},torpedoes:14};
/* the telegraph: what share of the speed each order asks (surfaced and submerged alike) */
const TELE={back:-.28,stop:0,'1/3':.34,'2/3':.62,full:.85,flank:1};
const TELE_ORDER=['back','stop','1/3','2/3','full','flank'];
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const lerpTable=(T,x)=>{if(x<=T[0][0])return T[0][1];for(let i=1;i<T.length;i++)if(x<=T[i][0]){const a=T[i-1],b=T[i],k=(x-a[0])/(b[0]-a[0]);return a[1]*Math.pow(b[1]/a[1],k);}return T[T.length-1][1]*Math.pow(T[T.length-1][0]/Math.max(x,.01),3);};
const angDiff=(a,b)=>{let d=(a-b)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;return d;};
function boat(spec,o={}){const S=Object.assign({},VIIC,spec||{});
  const B={spec:S,x:o.x||0,z:o.z||0,heading:o.heading||0,speed:0,depth:o.depth===undefined?S.draft:o.depth,vz:0,planes:0,trim:0,ballast:o.depth>S.draft+1?1:0,
    surfaced:!(o.depth>S.draft+1),engine:'none',battery:o.battery===undefined?1:o.battery,fuel:o.fuel===undefined?S.fuel:o.fuel,air:o.air===undefined?1:o.air,hull:1,lost:null,
    pitch:0,roll:0,heave:0,rudder:0,crash:0,leak:0,time:0,events:[],
    orders:{telegraph:'stop',rudder:0,course:null,depth:o.depth>S.draft+1?o.depth:'surface',scope:false},
    scope:{up:false,height:0,shake:0,can:false},
    get kn(){return B.speed/KN;},
    order(k,v){const O=B.orders;
      if(k==='telegraph'&&v in TELE)O.telegraph=v;
      else if(k==='rudder'){O.rudder=clamp(+v||0,-1,1);O.course=null;}
      else if(k==='course'){O.course=((+v%TAU)+TAU)%TAU;}
      else if(k==='depth'){if(v==='crash'){O.depth='crash';B.crash=1;B.events.push('crash dive');}else if(v==='surface'||v==='periscope')O.depth=v;else if(isFinite(+v))O.depth=clamp(+v,S.periscopeDepth,S.crushDepth+20);}
      else if(k==='scope')O.scope=!!v;
      return B;},
    target(){const d=B.orders.depth;return d==='surface'?S.draft:d==='periscope'?S.periscopeDepth:d==='crash'?Math.max(S.periscopeDepth,S.crashDepth||40):d;}   /* S.crashDepth: a game's own (Aces of the Deep: 150 m) */,
    noise(){if(B.lost)return 0;const f=B.speed/(S.subKn*KN),n=B.engine==='diesel'?1:B.engine==='electric'?clamp(.05+.95*Math.pow(Math.abs(f),2.2),0,1):0;return B.fx&&B.fx.noise?clamp(n+B.fx.noise,0,1):n;},
    wake(){const near=clamp(1-(B.depth-S.draft)/9,0,1);return near*clamp(Math.abs(B.speed)/(S.surfKn*KN),0,1);},
    damage(a,why){if(B.lost||!(a>0)||B.invulnerable)return;   /* invulnerable: a game's realism setting (Aces of the Deep's Vulnerable Boat off) */B.hull=Math.max(0,B.hull-a);B.leak=Math.max(B.leak,clamp((.75-B.hull)*.5,0,.4));B.events.push(a>.15?'heavy damage':'damage');if(B.hull<=0)B.lost=why||'the hull gave way';},
    step(dt,sea){if(!(dt>0))return B;B.time+=dt;if(B.lost){B.speed*=Math.exp(-dt/20);B.vz=Math.min(1.5,B.vz+dt*.05);B.depth+=B.vz*dt;return B;}
      const O=B.orders,tgt=B.target(),under=B.depth>S.draft+2.5||B.ballast>.5;
      /* ---- engines: the diesels on the surface, the motors under it (and on the surface if the fuel is gone) */
      /* a game's own telegraph (S.tele on the diesels, S.teleSub on the motors: each order's share of the top speed) or ours */
      const T0=(under||B.fuel<=0)&&S.teleSub?S.teleSub:S.tele||TELE,share=T0[O.telegraph]!==undefined?T0[O.telegraph]:TELE[O.telegraph];let engine=share===0?'none':(!under&&B.fuel>0?'diesel':'electric');
      if(engine==='electric'&&B.battery<=0)engine='none';
      B.engine=engine;
      const fx=B.fx||{},top=(engine==='diesel'?S.surfKn*(1-(fx.diesel||0)):S.subKn*(1-(fx.motors||0)))*KN,hurt=B.fx?1:.55+.45*B.hull;   /* B.fx: a game's own effects of damage (shares lost: diesel, motors, turn, depth, noise; batteryCap) */let want=engine==='none'?0:share*top*hurt;
      if(B.maxKn>0&&under&&Math.abs(want)>B.maxKn*KN)want=Math.sign(want)*B.maxKn*KN;   /* B.maxKn: a cap a game sets (silent running) */
      const tau=engine==='diesel'||!under?50:32;B.speed+=(want-B.speed)*(1-Math.exp(-dt/tau));
      if(Math.abs(B.speed)<.01&&want===0)B.speed=0;
      /* ---- the rudder and the turn: a full rudder turns in the boat's turning circle */
      let rud=O.rudder;if(O.course!==null){const e=angDiff(O.course,B.heading);rud=clamp(e*2.2,-1,1);if(Math.abs(e)<.002&&Math.abs(B.rudder)<.05)rud=0;}
      B.rudder+=clamp(rud-B.rudder,-dt*.25,dt*.25);   /* hard over from amidships in about four seconds */
      const R=(under?S.turnDiameterSub:S.turnDiameter)/2;B.heading=((B.heading+B.speed/R*B.rudder*(1-(fx.turn||0))*dt)%TAU+TAU)%TAU;
      B.x+=Math.sin(B.heading)*B.speed*dt;B.z-=Math.cos(B.heading)*B.speed*dt;
      /* ---- diving: ballast, the crash tank, the planes and the trim */
      const wantDown=O.depth!=='surface';
      if(wantDown)B.ballast=Math.min(1,B.ballast+dt/(B.crash>0?17:28));
      else B.ballast=Math.max(0,B.ballast-dt/(B.depth>S.periscopeDepth+4?40:25));   /* blown: slowly at depth, where the air is squeezed */
      if(B.crash>0&&(B.depth>tgt-6||!wantDown))B.crash=0;   /* the crash tank is blown again as she nears the depth ordered */
      const v=Math.abs(B.speed),floatDepth=S.draft;
      /* lift: what is left of the ballast's air pushes her up while she is below her waterline; flooded, she is in trim */
      const lift=(1-B.ballast)*clamp((B.depth-floatDepth)/3,0,1)*1.1,heavy=B.crash*.25*B.ballast+B.leak;
      /* the planesman: a rate of climb or dive for the depth ordered, the planes for it at this speed, the trim for the rest */
      const e=tgt-B.depth,wantVz=clamp(e*.07,-(B.crash>0?1.6:1),B.crash>0?1.6:.9);
      const kp=.055*v*(1-(fx.depth||0)),trimV=B.trim*.12;
      if(under||wantDown){B.planes=clamp(kp>.02?(wantVz+lift-heavy-trimV)/kp:0,-1,1);if(B.crash>0)B.planes=1;
        if(under&&O.depth!=='surface'&&B.crash===0)B.trim=clamp(B.trim+(wantVz-B.vz)*dt*.015*(v<1?6:1),-1,1);}
      else B.planes=0;
      const vzWant=clamp(B.planes*kp*Math.min(1,B.ballast*1.4)+trimV+heavy-lift,-1.5,1.2);
      B.vz+=(vzWant-B.vz)*(1-Math.exp(-dt/5));
      B.depth+=B.vz*dt;if(B.depth<floatDepth&&B.ballast<.5){B.depth=floatDepth+(B.depth-floatDepth)*.5;if(B.vz<0)B.vz*=.5;}
      if(B.depth<floatDepth-.5)B.depth=floatDepth-.5;
      const was=B.surfaced;B.surfaced=B.depth<floatDepth+1&&B.ballast<.3;
      if(was&&!B.surfaced)B.events.push('dived');if(!was&&B.surfaced){B.events.push('surfaced');B.trim=0;}
      /* ---- the battery, fuel and air */
      const h=dt/3600,kn=v/KN;
      if(engine==='electric')B.battery=Math.max(0,B.battery-h/lerpTable(S.endurance,kn));
      else if(under)B.battery=Math.max(0,B.battery-h/S.endurance[0][1]);
      if(engine==='diesel'||(B.surfaced&&B.fuel>0)){const f=v/(S.surfKn*KN),charge=B.battery<1?(1-.8*f*f)/S.chargeHours:0;B.battery=Math.min(1,B.battery+h*charge);
        const burn=S.fuel/(S.range.nmi/S.range.kn)*Math.pow(Math.max(kn,0)/S.range.kn,2.4)+(charge>0?.045:0)+(engine==='diesel'?.02:0);B.fuel=Math.max(0,B.fuel-h*burn);}
      if(B.fx&&B.fx.batteryCap!==undefined)B.battery=Math.min(B.battery,B.fx.batteryCap);
      if(B.battery<.15&&B.battery+h*2>.15&&engine==='electric')B.events.push('battery low');
      if(under)B.air=Math.max(0,B.air-h/S.airHours);else if(B.surfaced)B.air=Math.min(1,B.air+h*4);
      if(B.air<=0&&O.depth!=='surface'){O.depth='surface';B.events.push('air foul');}
      /* ---- the hull: beyond test depth it gives, more and more, until it is crushed */
      if(B.depth>S.testDepth){const q=(B.depth-S.testDepth)/(S.crushDepth-S.testDepth);B.hull=Math.max(0,B.hull-dt*.0006*q*q*(1+q*4));if(Math.random()<dt*.3)B.events.push('creak');}
      if(B.depth>=S.crushDepth){B.hull=0;}
      if(B.hull<=0&&!B.lost)B.lost=B.depth>=S.testDepth?'crushed below '+Math.round(S.crushDepth)+' m':'the hull gave way';
      if(B.water===undefined)B.leak=B.hull<.75?Math.max(B.leak,(.75-B.hull)*.5):B.leak*Math.exp(-dt/600);else B.leak=B.water;   /* B.water: a game's own water in the boat (m/s of sinking it gives) */
      /* ---- the periscope: up only near periscope depth; it shakes at speed */
      const sc=B.scope;sc.can=B.depth<=S.scopeDepth+.01;sc.up=O.scope&&sc.can;sc.height=sc.up?Math.max(0,S.periscopeDepth+2.2-B.depth):0;
      sc.shake=sc.up?clamp((B.kn-S.scopeFast)/2,0,1):0;if(O.scope&&!sc.can&&B.depth>S.scopeDepth+.5)O.scope=false;
      /* ---- the waves: she pitches, rolls and heaves at the surface, less as she goes down */
      const nearTop=clamp(1-(B.depth-S.draft)/12,0,1),diveAngle=Math.atan2(-B.vz,Math.max(v,1.5))*.6;
      if(sea&&sea.W&&sea.W.length&&root.RabOcean){if(!B._r)B._r=root.RabOcean.rider({length:S.length,beam:S.beam});const r=B._r.step(sea.W,sea.t,dt,B.x,B.z,B.heading);
        B.heave=r.heave*nearTop;B.pitch=r.pitch*nearTop+diveAngle;B.roll=r.roll*nearTop+B.rudder*B.speed*.006;}
      else{B.heave=0;B.pitch=diveAngle;B.roll=B.rudder*B.speed*.006;}
      return B;}};
  return B;}
const api={VIIC,TELE,TELE_ORDER,KN,boat,lerpTable,angDiff};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabSeaSub=root.RabDeepBoat=api;
})(typeof window!=='undefined'?window:globalThis);
