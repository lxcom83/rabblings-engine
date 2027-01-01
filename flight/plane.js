/* Rabblings Engine, shared by the flight games: one plane in the air and on the ground. Our own code.

     RabFlyPlane.plane(spec) -> {pos, quat, vel, speed, throttle, vmax, vstall, crashed, onGround, step(dt, input, groundAt), ...}
       spec, as most flight games' aircraft tables give it (imperial figures in, metres inside):
         top, cruise   mph at sea level                     climb    feet a minute at sea level
         roll, pitch, yaw   optional: how quickly it answers the stick and rudder, 1 an ordinary scout (roll: from 0.1, a
                            heavy bomber or a 1917 scout on its ailerons alone, to 2)
         rudderRoll         optional: how hard the rudder alone rolls it, in the same measure as roll (0 none, to 1): the
                            short machines of 1917 that were banked with the feet as much as with the stick
       and, all optional, what a game's own flight model may know (anything left out takes an ordinary scout's figure):
         weight lb, wingArea sq ft, span ft (the span that counts for drag in turns), power hp (only to report the propeller's share)
         stall mph (or clmax and the weight and wing area give it), stallAngle degrees, efficiency (span efficiency, 0.75)
         ceiling ft (where the climb falls to 100 feet a minute; else the power falls off as an unsupercharged engine's does)
         supercharged (true: to reach that ceiling the power may hold up better than the air thins, as a blown engine's does;
           without it the power never falls slower than the air's density)
         rated ft, ratedTop mph (a supercharged engine's rated height and the published top speed there: the power is held
           up to that height by as much as gives that speed, then falls with the air; left out, it falls steadily from the ground)
         gyro (a rotary engine's gyroscope: 0 none, 0.2 a Camel), torque (the engine's twist to the left at full power, 0 none)
         dihedral degrees, gLimit (6), gear m (wheels below the plane's middle, 1.5), groundAngle degrees (tail down, 11)
         vne mph (optional: the speed it must not be dived past, as an airspeed indicator near the ground would show it.
                  The flight itself does nothing with it: it is kept on the model (vne, m/s) for whoever judges the
                  airframe, flight/damage.js)
         assist (true: the pilot does not pull past the stall while the wing still flies; false: a hard pull stalls it at any speed)
       input: {pitch -1..1 (pull back is up), roll -1..1 (right), yaw -1..1 (left), throttle 0..1,
               brake 0..1 (optional: wheel brakes, for planes that have them; they only hold on the ground)}
       groundAt(x, z): the ground's height in metres under a point
     Also on the plane: alpha and slip (radians), g (load), stalled, vs (the stall speed here and now, m/s), power 0..1,
       surface (how the ground under the wheels rolls, for the game to set: 1 a hard runway, about 1.6 grass; 1 if left alone),
       dmg (optional, for the game to set: what damage has done to the flying, read each step. flight/damage.js keeps one
         (its "flight"): {liftL, liftR (each side's wing, 1 whole), ailL, ailR, elev, rud (how much of each control is
         left), fin, power (the engines' output, 1 whole), drag (added, 0 none), yaw (more pull on one side: -1..1), gear,
         stick (how quick the pilot's hands are, 1), reach (how far he can move the controls, 1)}. Left out, or all 1 and
         0, the plane flies exactly as it does without it),
       realism (flight/realism.js sets these from the player's settings; left alone, the plane flies as it always has):
         soft 0..1 (0: the stall as it comes; 1: Intermediate, the stall softened: the nose falls by itself, a wing drops
           less and a spin is slow to start and quick to stop), torque 0..1 (1: the engine's twist and a rotary's gyroscope;
           0: neither), hands 0..1 (how much of the stick the pilot can still use: a blackout takes it), dry (true: no fuel,
           no power),
       model (the fitted numbers) and perf(height m) -> {top, climb, vy, stall} in m/s for level flight at that height.
     RabFlyPlane.model(spec), RabFlyPlane.perf(model, height), RabFlyPlane.ceiling(model), RabFlyPlane.sigma(height)

   Metres throughout: x east, y up, z south. The plane has a velocity of its own, apart from where its nose points.
   Each step: thrust from the engine's power through the propeller (less at speed, less in thin air), drag that grows
   with the square of the speed, the drag of making lift (which grows with the square of the load, so turns cost speed),
   lift up to what the wing can give at this speed and height (beyond that angle it stalls: lift falls, drag rises, the
   nose and a wing drop), the side force of a slip, and gravity. Forces across the path turn it without changing the
   speed, so energy is only gained from the engine and height, and only lost to drag.
   The thrust and drag are fitted so that the plane reaches its top speed and its best climb at sea level exactly.
   Hands off, the plane holds its path (and its height in a banked turn); the stick adds or takes away load.
   A game with its own flight model can give its own plane instead: anything with the same fields will fly. */
(function(root){
'use strict';
const MPH=0.44704,FPM=0.00508,G=9.81,LB=0.45359237,FT=0.3048,RHO0=1.225,HP=745.7;
const clamp=(v,lo,hi)=>v<lo?lo:v>hi?hi:v;
/* the air's density against sea level's (the standard atmosphere, to 11 km) */
function sigma(h){const t=1-2.25577e-5*Math.max(-500,h);return Math.pow(Math.max(.2,t),4.2559);}
/* the lift a wing gives against its most, by its angle against the stalling angle: a rounded rise to 1, a fall to 0.62
   by one and a half times the stalling angle, then away to nothing flat-on. Upside down it gives 0.7 of that. */
function liftOf(x,xflat){const a=Math.abs(x);let c;
  if(a<=1)c=Math.sin(a*Math.PI/2);else if(a<=1.5){const k=Math.cos((a-1)*Math.PI);c=.62+.38*(k*.5+.5);}
  else c=.62*Math.max(0,Math.cos((a-1.5)/Math.max(.5,xflat-1.5)*Math.PI/2));
  return x<0?-.7*c:c;}
const angleFor=n=>2/Math.PI*Math.asin(clamp(n,0,1));   /* and back: the angle (against the stalling angle) for a share of the most lift */

/* the excess power a kilogram at speed v and height's density s: watts a kilogram, which over g is the climb in m/s */
/* the engine's power at full throttle where the air's density is s, as a share of its power at sea level. Without a rated
   height: (s - c) / (1 - c). With one (a blown engine's, M.sr the density there): from 1 at sea level in step to M.kb at the
   rated height, and above it falling as the air thins from there, (s/sr - c) / (1 - c) times kb */
function powerAt(M,s){if(!(M.sr<1))return Math.max(0,(s-M.c)/(1-M.c));if(s>=M.sr)return 1+(M.kb-1)*(1-s)/(1-M.sr);return M.kb*Math.max(0,(s/M.sr-M.c)/(1-M.c));}
function excess(M,v,s,thr){const pw=powerAt(M,s)*(thr===undefined?1:thr);return M.p*pw*v/Math.hypot(v,M.vt)-M.k0*s*v*v*v-M.k1/(s*v);}
function perf(M,h,thr){const s=sigma(h||0),lo=M.vs/Math.sqrt(s)*1.05,hi=M.vmax*1.6;let best=-1e9,vy=lo;
  for(let i=0;i<=120;i++){const v=lo+(hi-lo)*i/120,x=excess(M,v,s,thr);if(x>best){best=x;vy=v;}}
  let top=0;if(best>0){let a=vy,b=hi*1.5;for(let i=0;i<50;i++){const m=(a+b)/2;if(excess(M,m,s,thr)>0)a=m;else b=m;}top=a;}
  return {top,climb:best/G,vy,stall:M.vs/Math.sqrt(s)};}
function ceiling(M,rate){let a=0,b=20000;if(perf(M,0).climb<=(rate||0))return 0;for(let i=0;i<40;i++){const m=(a+b)/2;if(perf(M,m).climb>(rate||0))a=m;else b=m;}return a;}

/* the numbers the flight runs on, fitted to the plane's top speed and climb */
function model(s){s=s||{};
  const vmax=Math.max(30,(s.top||110)*MPH),vc=clamp((s.cruise||(s.top||110)*.8)*MPH,vmax*.5,vmax*.95),rc=Math.max(.4,(s.climb||1000)*FPM);
  const clmax=clamp(s.clmax||1.2,.4,2.6),as=clamp((s.stallAngle||15)*Math.PI/180,.16,.42);
  const mass=s.weight>0?s.weight*LB:650,area=s.wingArea>0?s.wingArea*FT*FT:0,span=s.span>0?s.span*FT:0;
  let vs=s.stall>0?s.stall*MPH:(s.weight>0&&area?Math.sqrt(2*mass*G/(RHO0*area*clmax)):vmax*.42);vs=clamp(vs,vmax*.25,vmax*.62);
  /* the drag of making lift, as an acceleration k1 n^2 / (density v^2): 2 m g^2 / (rho pi e b^2) */
  const e=clamp(s.efficiency||.75,.3,1),ar=span&&area?span*span/area:4.5,cle=area?2*mass*G/(RHO0*area*vs*vs):clmax;
  let k1=G*vs*vs*cle/(Math.PI*e*ar);
  /* the propeller: thrust is power over speed, levelling off towards a standstill (vt sets the pull at rest) */
  const vt=vmax*.5,phi=v=>v/Math.hypot(v,vt),pm=phi(vmax),v0=vs*1.08,N=80;
  const best=(p,k0,k1)=>{let b=-1e9;for(let i=0;i<=N;i++){const v=v0+(vmax-v0)*i/N,x=p*phi(v)-k0*v*v*v-k1/v;if(x>b)b=x;}return b/G;};
  const k0of=p=>(p*pm-k1/vmax)/(vmax*vmax*vmax);
  /* at top speed at least 45% of the drag is the plain kind; if the climb asked is too small for that, the plane is
     heavier on its span than was said, and the lift's drag is raised to suit */
  const SH=.45,pmin=k1/vmax/pm/(1-SH);let p,k0;
  if(best(pmin,k0of(pmin),k1)<=rc){let a=pmin,b=pmin*2;while(best(b,k0of(b),k1)<rc&&b<pmin*4096)b*=2;for(let i=0;i<60;i++){const m=(a+b)/2;if(best(m,k0of(m),k1)<rc)a=m;else b=m;}p=(a+b)/2;k0=k0of(p);}
  else{const u=best(1,SH*pm/(vmax*vmax*vmax),(1-SH)*pm*vmax);p=rc/u;k0=SH*p*pm/(vmax*vmax*vmax);k1=(1-SH)*p*pm*vmax;}
  const M={vmax,vc,vs,rc,as,mass,p,k0,k1,vt,c:.12,inc:0,eta:s.power>0?p*mass/(s.power*HP):0,
    kr:clamp(s.roll||1,.1,2),kp:clamp(s.pitch||1,.3,2),ky:clamp(s.yaw||1,.3,2.5),rr:clamp(s.rudderRoll||0,0,1),vne:s.vne>0?s.vne*MPH:0,
    gyro:clamp(s.gyro||0,-.5,.5),torque:clamp(s.torque||0,-3,3),dihedral:clamp(s.dihedral===undefined?2:s.dihedral,0,8),
    gl:clamp(s.gLimit||6,2,12),gear:s.gear>0?s.gear:1.5,ga:clamp((s.groundAngle||11)*Math.PI/180,.05,.3),assist:s.assist!==false};
  /* the wing is set on the body so that the nose lies along the path at cruising speed */
  M.inc=M.as*angleFor(vs*vs/(vc*vc));
  /* thin air: the engine's power falls as (density - c) / (1 - c); a ceiling given sets c */
  /* a rated height (a blown engine's): the power held up to it, by as much as makes the published top speed there; then the ceiling sets c above it */
  M.sr=1;M.kb=1;M.vtop=vmax;if(s.supercharged&&s.rated>0&&s.ratedTop>0){M.sr=sigma(s.rated*FT);M.c=0;const want=s.ratedTop*MPH,hr=s.rated*FT;let a=.3,b=4;for(let i=0;i<50;i++){M.kb=(a+b)/2;if(perf(M,hr).top<want)a=M.kb;else b=M.kb;}M.kb=(a+b)/2;M.vtop=Math.max(vmax,perf(M,hr).top);}   /* (its top speed up there, past which the propeller pulls less) */
  if(s.ceiling>0){const hc=s.ceiling*FT;let a=s.supercharged?-4:0,b=.7;for(let i=0;i<40;i++){M.c=(a+b)/2;if(perf(M,hc).climb>100*FPM)a=M.c;else b=M.c;}}
  return M;}

function plane(spec){spec=spec||{top:110,cruise:90,climb:1000};
  const T=root.THREE,M=model(spec),V3=()=>new T.Vector3();
  const fwd=V3(),up=V3(),right=V3(),d=V3(),l=V3(),rp=V3(),a=V3(),ax=V3(),t1=V3(),dq=new T.Quaternion(),eu=new T.Euler(),lq=new T.Quaternion();
  let synced=false,lastSpeed=-1,spin=0,trim=NaN,brake=0;const stick={p:0,r:0,y:0};
  const axes=q=>{fwd.set(0,0,-1).applyQuaternion(q);up.set(0,1,0).applyQuaternion(q);right.set(1,0,0).applyQuaternion(q);};
  const turn=(q,axis,ang)=>{if(ang){dq.setFromAxisAngle(axis,ang);q.premultiply(dq);}};
  const P={pos:new (T?T.Vector3:Object)(),vel:T?V3():null,speed:M.vc,throttle:.8,power:.8,vmax:M.vmax,vstall:M.vs,vs:M.vs,crashed:false,onGround:false,
    quat:null,alpha:0,slip:0,g:1,stalled:false,model:M,assist:M.assist,perf:h=>perf(M,h),
    step(dt,inp,groundAt){if(P.crashed||!(dt>0))return;const n=Math.ceil(dt/.0126);for(let i=0;i<n&&!P.crashed;i++)one(dt/n,inp,groundAt);}};
  function one(dt,inp,groundAt){const q=P.quat,vel=P.vel;axes(q);
    /* someone set the speed or turned the plane from outside (a start, a test): fly on along the nose, trimmed */
    if(!synced||P.speed!==lastSpeed||q.x!==lq.x||q.y!==lq.y||q.z!==lq.z||q.w!==lq.w){vel.copy(fwd).multiplyScalar(Math.max(0,P.speed));
      if(!P.onGround){const s0=sigma(P.pos.y),qn0=s0*P.speed*P.speed/(M.vs*M.vs);if(qn0>.5)turn(q,right,M.as*angleFor(Math.sqrt(Math.max(0,1-fwd.y*fwd.y))/qn0)-M.inc);axes(q);}
      synced=true;stick.p=stick.r=stick.y=0;spin=0;trim=NaN;}
    /* damage, if the game keeps any (dmg): each figure 1 (or 0) on a sound plane, so nothing below changes without it */
    const Dm=P.dmg||null,dPow=Dm?clamp(Dm.power,0,1):1,dLift=Dm?clamp((Dm.liftL+Dm.liftR)/2,.2,1):1,dTilt=Dm?Dm.liftR-Dm.liftL:0,dAil=Dm?clamp((Dm.ailL+Dm.ailR)/2,0,1):1,dEl=Dm?clamp(Dm.elev,0,1):1,dRud=Dm?clamp(Dm.rud,0,1):1,
      dFin=Dm?.3+.7*clamp(Dm.fin,0,1):1,dDrag=Dm?1+Math.max(0,Dm.drag||0):1,dYaw=Dm?Dm.yaw||0:0,dReach=Dm?clamp(Dm.reach||1,.2,1):1,dStick=Dm?clamp(Dm.stick||1,.2,1):1;
    P.throttle=clamp(+inp.throttle||0,0,1);brake=clamp(+inp.brake||0,0,1);P.power+=(P.throttle*dPow*(P.dry?0:1)-P.power)*(1-Math.exp(-dt/.5));
    const hands=P.hands==null?1:clamp(+P.hands,0,1),soft=P.soft?clamp(+P.soft,0,1):0,tq=P.torque==null?1:clamp(+P.torque,0,1);
    const ks=1-Math.exp(-dt*9*dStick);stick.p+=(clamp(+inp.pitch||0,-dReach,dReach)*hands-stick.p)*ks;stick.r+=(clamp(+inp.roll||0,-dReach,dReach)*hands-stick.r)*ks;stick.y+=(clamp(+inp.yaw||0,-dReach,dReach)*hands-stick.y)*ks;
    const sg=sigma(P.pos.y),V=vel.length(),Ve=V*Math.sqrt(sg),qn=sg*V*V/(M.vs*M.vs)*dLift;   /* qn: the most load the wing can carry here, in g (less with a wing shot about) */
    if(V>.5)d.copy(vel).multiplyScalar(1/V);else d.copy(fwd);
    const vf=vel.dot(fwd),vu=vel.dot(up),vr=vel.dot(right);
    const alpha=V>.5?Math.atan2(-vu,vf)+M.inc:M.inc,beta=V>.5?Math.asin(clamp(vr/V,-1,1)):0;
    /* (the wing never gives more than a fifth over what the frame is built for) */
    const x=alpha/M.as,cl0=liftOf(x,Math.PI/2/M.as),cl=Math.abs(qn*cl0)>M.gl*1.2?M.gl*1.2/qn*Math.sign(cl0):cl0,nl=qn*cl,deep=clamp((Math.abs(x)-1)/.5,0,1);   /* deep: how far past the stall */
    l.copy(up).addScaledVector(d,-up.dot(d));if(l.lengthSq()<1e-6)l.copy(up);l.normalize();
    rp.copy(right).addScaledVector(d,-right.dot(d));if(rp.lengthSq()<1e-6)rp.copy(right);rp.normalize();
    const ctrl=Math.min(1,Ve/M.vc),stab=clamp(Ve/M.vc,.08,1.3);
    /* the forces, as accelerations */
    /* past its top speed the propeller pulls less and less, and by half as fast again it is a brake (its top speed at the
       rated height, for a blown engine that is faster up there) */
    const thrust=M.p*powerAt(M,sg)*P.power/Math.hypot(V,M.vt)*(V>M.vtop?Math.max(-.8,1-(V/M.vtop-1)/.45):1)-(V>M.vtop&&P.power<.3?M.k0*sg*V*V*.25*(1-P.power/.3):0);
    const drag=M.k0*dDrag*sg*V*V*(1+6*beta*beta)+M.k1*sg*V*V*cl*cl/(M.vs*M.vs*M.vs*M.vs)+qn*G*.42*deep*(1-.3*soft);
    a.set(0,-G,0).addScaledVector(l,G*nl).addScaledVector(rp,-G*qn*.6*beta).addScaledVector(fwd,thrust).addScaledVector(d,-drag);
    P.alpha=alpha;P.slip=beta;P.g=nl;P.vs=M.vs/Math.sqrt(sg*dLift);P.stalled=Math.abs(x)>1||qn<.98*Math.sqrt(Math.max(0,1-d.y*d.y))&&!P.onGround;
    if(P.onGround)rolling(dt,groundAt,sg,V,Ve,qn,nl);
    else{
      /* what the pilot asks of the wing: hands off, enough to hold the path (more in a bank, so a banked plane turns level) */
      const cg=Math.sqrt(Math.max(0,1-d.y*d.y));t1.set(0,1,0).addScaledVector(d,-d.y);const cphi=cg>.05?l.dot(t1)/cg:1;
      const need=cg>.05?Math.max(0,cg-thrust*fwd.dot(t1)/(cg*G)):cg;   /* less the engine's own share of the holding up */
      /* well past its top speed the plane is out of trim and the nose rises by itself */
      const fast=.8*clamp(Ve*Ve/(M.vmax*M.vmax)-1.15,0,2),n0=(cphi>0?Math.min(2.8,need/Math.max(cphi,.05)):2.8*need*clamp(1+cphi/.3,0,1))+fast;
      /* as the speed changes, the angle that holds the path changes with it at once (the pilot's hand, not a lag) */
      const xt=n0<=qn*.985?angleFor(n0/Math.max(qn,.01)):NaN,ff=xt===xt&&trim===trim?clamp((xt-trim)*M.as,-.02,.02):0;trim=xt;
      const want=clamp(n0+V*stick.p*dEl*1.25*M.kp*ctrl/G,-.5*M.gl,M.gl);
      let xc;if(want<0)xc=-Math.min(.95,angleFor(-want/(.7*Math.max(qn,.01))));
      else if(want<=qn*.985)xc=angleFor(want/Math.max(qn,.01));
      else if(P.assist)xc=qn<1.02&&stick.p>.3?1+.45*(stick.p-.3)/.7:.97;   /* the wing cannot hold the plane up: hauling back now stalls it */
      else xc=1+Math.min(.5,(want-qn)/Math.max(qn,.05)*.5)*clamp(stick.p*1.5,0,1)-(stick.p<.05?.03:0);
      if(deep>0)xc-=.5*deep*(1-.8*(1-.5*soft)*Math.max(0,stick.p));   /* stalled, the nose falls unless it is held (softened: it falls even held) */
      /* a stalled wing drops to one side: the way of the rudder, the slip or the engine's twist; it spins while held */
      const bias=-stick.y-3*beta-(M.torque*tq>0?.3:M.torque*tq<0?-.3:.12);spin=clamp(spin+(deep*bias*3*(1-.5*soft)-(1-deep)*spin*2*(1+soft)-soft*spin*.8)*dt,-1,1);
      /* the path turns by the forces across it, and the nose goes with it */
      const at=a.dot(d);a.addScaledVector(d,-at);const ap=a.length();let wq=0,wy=0;
      if(V>2&&ap>1e-9){const th=ap*dt/V,f=clamp((Ve/M.vs-.2)/.5,0,1);ax.copy(d).cross(a).normalize();vel.applyAxisAngle(ax,th);turn(q,ax,th*f);wq=ax.dot(right)*th*f/dt;wy=ax.dot(up)*th*f/dt;
        d.copy(vel).normalize();vel.addScaledVector(d,Math.max(-V,at*dt));}
      else vel.addScaledVector(d,at*dt).addScaledVector(a,dt);
      /* then the nose goes to the angle asked (the elevator), the slip asked (the rudder; left alone it weathercocks), and rolls */
      axes(q);const da=(xc*M.as-alpha)*(1-Math.exp(-6*stab*dt))+ff,bc=stick.y*dRud*.2*Math.min(1.6,M.ky)+dYaw*.1-spin*deep*.3,db=(bc-beta)*(1-Math.exp(-4*stab*dFin*(1-.7*deep)*dt));
      const twist=tq*M.torque*.03*clamp((P.power-.7)/.3,0,1)*clamp(M.vc/Math.max(Ve,1),.6,1.6);
      /* the roll: the ailerons; the feet (a short machine swung by its rudder rolls with the swing, the outer wing running
         faster: left rudder, left wing down); the slip against the dihedral; the engine's twist; the spin */
      /* (and a wing that lifts less than the other drops, the harder the more load is on them. Its pull is measured against
         the plane's own ailerons: a side short of a fifth of its lift at 1 g rolls at 0.3 of what full aileron gives, so a
         pilot holds it level with a third of his stick, and at 3 g he can only just hold it. Ours: the rolling moment of
         an outer panel's lift (CL 0.3, an eighth of the wing at 0.37 of the span) against an aileron's of about 0.045) */
      const p=(stick.r*M.kr*dAil-stick.y*dRud*M.rr)*2.2*ctrl*(1-.5*deep)-(.5+.2*M.dihedral)*beta*stab*2-twist+spin*deep*2.2*(1-.3*soft)-dTilt*clamp(nl,-1,3)*1.5*M.kr*2.2*Math.max(ctrl,.25);
      turn(q,right,da);turn(q,up,db);turn(q,fwd,p*dt);
      /* a spinning engine is a gyroscope: pulling up swings the nose right, swinging right drops it (seen from the cockpit) */
      if(M.gyro&&tq&&V>2){const gy=tq*M.gyro*(.4+.6*P.power)*clamp(Ve/M.vs,0,1),qb=wq+da/dt,rr=-(wy+db/dt),ey=-gy*qb*dt,ep=-gy*rr*dt;
        axes(q);dq.setFromAxisAngle(up,ey);q.premultiply(dq);vel.applyQuaternion(dq);dq.setFromAxisAngle(right,ep);q.premultiply(dq);vel.applyQuaternion(dq);}
      q.normalize();P.pos.addScaledVector(vel,dt);
      const gh=groundAt?groundAt(P.pos.x,P.pos.z):-1e9;
      if(P.pos.y<gh+M.gear){axes(q);const sink=-vel.y,hs=Math.hypot(vel.x,vel.z),dig=gh+M.gear-P.pos.y;
        /* down on the wheels, gently and nearly level, is a landing; anything else is a crash */
        if(sink>4.5||(Dm&&Dm.gear<=.01&&hs>6)||fwd.y<-.2||Math.abs(right.y)>.36||dig>Math.max(.6,hs*dt*.6+sink*dt*1.5)||Math.abs(vel.dot(right))>7)P.crashed=true;
        P.pos.y=gh+M.gear;P.onGround=true;vel.y=Math.max(0,vel.y);}}
    P.speed=lastSpeed=vel.length();lq.copy(q);}
  /* on the wheels: friction, the tail skid, steering by the rudder, and the wing lifting it off */
  function rolling(dt,groundAt,sg,V,Ve,qn,nl){const q=P.quat,vel=P.vel;eu.setFromQuaternion(q,'YXZ');
    const tail=clamp((Ve/M.vs-.35)/.35,0,1),hold=Math.max(0,stick.p);
    let th=M.ga*(1-tail*(1-hold));if(qn>1.1&&stick.p>-.2)th=Math.max(th,Math.min(M.ga,M.as*angleFor(1.1/qn)-M.inc));   /* fast enough, it flies itself off */
    if(stick.p<0)th=Math.max(-.03,th+stick.p*.1*tail);
    eu.x+=(th-eu.x)*(1-Math.exp(-3*dt));eu.z*=Math.exp(-6*dt);eu.y+=stick.y*.45*M.ky*clamp(V/6,.15,1)*clamp(1.2-V/(M.vs*2),.3,1)*dt;q.setFromEuler(eu);axes(q);
    const press=Math.max(0,1-nl),mu=.05*(P.surface>0?P.surface:1)+.16*(1-tail)*(P.throttle<.3?1:.4)+.3*brake,hs=Math.hypot(vel.x,vel.z);
    vel.addScaledVector(a,dt);
    /* friction takes off at most the speed there is (worked on the speed after the push, so a weak engine still gets rolling) */
    {const h2=Math.hypot(vel.x,vel.z);if(hs>1e-3||h2>1e-3){const f=Math.min(1,mu*G*press*dt/Math.max(h2,1e-9));vel.x-=vel.x*f;vel.z-=vel.z*f;}}
    t1.set(right.x,0,right.z);if(t1.lengthSq()>1e-6){t1.normalize();vel.addScaledVector(t1,-vel.dot(t1)*(1-Math.exp(-8*dt)));}   /* wheels do not slide sideways */
    if(hs<.4&&P.throttle<.05){vel.x=vel.z=0;}
    const y0=P.pos.y;P.pos.addScaledVector(vel,dt);const gh=groundAt?groundAt(P.pos.x,P.pos.z):-1e9;
    if(P.pos.y<=gh+M.gear){if(gh+M.gear-y0>Math.max(.5,hs*dt*.7))P.crashed=true;   /* ran into a bank */
      P.pos.y=gh+M.gear;if(vel.y<0)vel.y=0;if(fwd.y<-.3)P.crashed=true;}
    else if(P.pos.y>gh+M.gear+.15)P.onGround=false;}
  return P;}
const api={plane,model,perf,ceiling,sigma,liftOf,MPH,FPM,G};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyPlane=api;
})(typeof window!=='undefined'?window:globalThis);
