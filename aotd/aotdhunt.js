/* Rabblings Engine: Aces of the Deep, the escorts' and aircraft's hunt as the simulator plays it (SIM/SUBSIM.EXE, read from
   the player's own copy; addresses are the floppy's, every figure found again in the CD's). Our own code on the shared sea
   parts (sea/escort.js for the sensors' reach, sea/air.js's aircraft); the figures are rulesets/aotd/sea.yaml tactics and
   aircraft_attack. Where the program was not followed the code says "ours". Plain JS, no DOM.

     RabAotdHunt.create(T, A, o) -> H     T sea.yaml tactics, A aircraft_attack; o {R, period, level (Combat Level 0..3)}
       H.escort(e, boat, env, dt, W)      one escort's step (world.js calls it in place of RabSeaEscort.hunt)
       H.plane(spec, pos, plane)          an aircraft of sea/air.js flying the program's attack runs
       H.STATES, H.BEHAVIOURS             the program's own names; e.ai.g.st / .beh hold the escort's
   The escort's state moves only by the program's table (0x72C50) on the program's events: 2 sighted, 7 ASDIC or
   hydrophone contact, 8 sent to a point, 10 contact gone under, 11 attack run, 12 back to station, 13 box search, 14 sent
   to join another, 15 radar contact. */
(function(root){
'use strict';
const need=(g,p)=>root[g]||require(p);
const ES=need('RabSeaEscort','../sea/escort.js');
const KN=1852/3600,TAU=Math.PI*2,D2R=Math.PI/180,G0=9.81,clamp=(v,a,b)=>v<a?a:v>b?b:v;
const angDiff=(a,b)=>{let d=(a-b)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;return d;};
const brg=(a,b)=>Math.atan2(b.x-a.x,-(b.z-a.z)),dist=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
const STATES=['QUIET','DIRECTED_SEARCH','SONAR_SEARCH','SURFACE_ATTACK','DEPTH_CHARGE_ATTACK','CHASE_HFDF','BOX_SEARCH','SLAVE','SINKING','INVALID_TRANSITION','CHASE_RADAR_CONTACT'];
const BEHAVIOURS=['SENTRY_WALK','RANDOM_WALK','RETURN_TO_STATION','TOKEN_DEPTH_CHARGE','THOROUGH_DEPTH_CHARGE','SERIOUS_DEPTH_CHARGE','PLASTER_ATTACK','CREEPING_ATTACK','RAM_SUBMARINE','CIRCLE_CONTACT','RENDEZVOUS','RENDEZVOUS_ABREAST','ON_STATION','NOTHING_SPECIAL'];
const S={QUIET:0,DIRECTED:1,SONAR:2,SURFACE:3,DCA:4,HFDF:5,BOX:6,SLAVE:7,SINKING:8,RADAR:10};
const BH={SENTRY:0,RANDOM:1,RETURN:2,SERIOUS:5,PLASTER:6,CREEPING:7,CIRCLE:9,RENDEZVOUS:10,ABREAST:11,ON_STATION:12};
const DEF={states:null,search_kn:12.5,search_with_partner_kn:10,surface_kn:20,creeping_kn:5,deaf_kn:16,fresh_s:60,attack_age_s:300,turn_s:30,bow_deg:60,
  arrive_window_s:120,above_m:50,throwers_deg:[60,-60,90,-90,30,-30,120,-120],throwers:4,rails:2,charges:100,throw_ms:[16.33,15],roll_ms:3,reload_s:600,
  set_shallow_m:25,set_mid_m:65,set_spread_m:40,hedgehog_m:[350,450],hedgehog_deg:22.5,hedgehog_reload_s:3600,hedgehog_bombs:16,hedgehog_ms:[65.33,30],
  hedgehog_by_period:[0,0,0,0,150,250,350,450],give_up_min:[[5,10,15,18,21,24,27,30],[15,30,45,60,75,90,105,120],[30,60,90,120,150,180,210,300]],
  by_level:[717,819,921,1024],crew_throw:[24,48],box_leg_m:800,box_first_s:10,standoff_m:500,rendezvous_m:3200,abreast_m:200,abreast_off_m:1600,hedgehog_sink_ms:6.7,hedgehog_set_m:325,chase_done_m:500,directed_m:2500,
  spread_kn:7,hunters_max:3,radar_cm:[0,280000,560000,3704000,3704000,5556000,5556000,5556000],radar_mast_cm:1199,
  radar_size:[102,30,151,101,224,172,331,243,491,314,727,385,1077,456,1596,527,2365,598,3503,669,5190,740,7689,811,11391,882,16875,953,25000,1024],
  horizon_cm:[570900,807400,1141800,1614800,2283700,3229600,4567400,6459200,9134800,12918600]};
const ADEF={height_m:50,line_deg:15,open_m:3000,run_m:2000,release_m:1000,stick:4,spacing_m:50,set_m:25,gun_s:4.17,leave_m:185200,surface_m:8,attack_kmh:222,release_early_s:10,release_throw_s:5,aim:'seen',aim_spread_s:1,sink_ms:3,round_ms:500,round_down_ms:19.6,homer_kn:12,homer_run_s:900,homer_arm_s:2,homer_hear_m:1500,homer_hit_m:10};
const GDEF={reach_m:8000,min_m:500,arc_deg:135,quality:1024,miss_m:40,miss_per:.08,short:.75,speed_ms:500,meet_m:5,surface_m:4.5,
  reload_s:{escort:6,warship:2,merchant:12,merchant_throw:3.75,boat:6},rounds:{escort:1000,warship:10000,boat:220}};
/* a ship's gun (0x1BC14, 0x1BCD4): its aim at a target starts at 1024 and closes by a sixteenth each shot (+0x14); the
   crew's quality (+0x16, 1024) times what is closed, times 500 m over the range (500 m at least), is the share of 1024 that
   a shot is laid on her (a throw of 0..1023 not over it); otherwise it falls 40 m and 8 cm a point of the throw's excess
   from her, beyond her or (three times in four) short, within 5.6 degrees of the line. None beyond 8 km or more than 135
   degrees off the bow. The shell then flies (500 m/s, ours: straight) and strikes what it meets (0x23DB8, 0xAF50) */
function gunShot(G,o,s,b,R){const d=dist(s,b);if(d>G.reach_m)return null;const off=Math.abs(angDiff(brg(s,b),s.heading||0));if(off>G.arc_deg*D2R&&o.arc!==false)return null;
  const a=o.aim||(o.aim={tgt:null,acc:1024});if(a.tgt!==(b.id||'boat')){a.tgt=b.id||'boat';a.acc=1024;}
  const skill=((1024-a.acc)*(o.quality||G.quality))>>10,k=Math.trunc(skill*G.min_m/Math.max(d,G.min_m)),r=Math.floor(R()*1024)-k;
  a.acc-=a.acc>>4;let x=b.x,z=b.z;
  if(r>0){const m=(G.miss_m+r*G.miss_per),h=brg(s,b)+(R()<G.short?Math.PI:0)+(Math.floor(R()*1024)*2-1024)/65536*TAU;x+=Math.sin(h)*m;z-=Math.cos(h)*m;}
  return {x,z,laid:r<=0,d,t:d/G.speed_ms};}
/* the escorts' radar (0x37270): the horizon by the heights' mean (0x36DD4), the target's size by her height, the angle
   down and her aspect (0x36E7C), and the share of the set's reach by that size (0x36C5C) */
function horizon(T,mastCm,hCm){const H=T.horizon_cm,m=(mastCm+hCm)/2-100;const i=Math.floor(Math.log2(Math.max(1,m)))-6;if(i<0)return H[0];if(i>=9)return H[9];const p=Math.pow(2,i+6);return H[i]+Math.trunc((m-p)*(H[i+1]-H[i])/p);}
function radarReach(T,cm,mastCm,hCm,d,aspect){if(!(cm>0)||!(hCm>0))return 0;const hz=horizon(T,mastCm,hCm);
  if(hz<d*100)return 0;const e=Math.atan2(mastCm/100,Math.max(1,d)),s7=Math.trunc(hCm/7),A=hCm-s7;let size=Math.max(hCm,s7+A*(Math.sin(e)+Math.abs(Math.sin(aspect))));
  size=Math.min(size,25000);const Z=T.radar_size;let k=0;while(k+2<Z.length&&size>Z[k])k+=2;return cm*Z[k+1]/1024/100;}
function create(T0,A0,o){const T=Object.assign({},DEF,T0||{}),AA=Object.assign({},ADEF,A0||{}),R=o.R||Math.random,period=clamp(o.period|0,0,7),level=clamp(o.level===undefined?3:o.level|0,0,3);
  const lvl=T.by_level[level]/1024;
  const GN=Object.assign({},GDEF,o.guns||T.guns||{});GN.reload_s=Object.assign({},GDEF.reload_s,GN.reload_s||{});GN.rounds=Object.assign({},GDEF.rounds,GN.rounds||{});
  /* the gun's times (0x1BCAC): the first shot 8 reloads after it has a target, then one each reload (escorts 6 s, 0x17837;
     warships 2 s, 0x3685A; merchants 12 s and a throw up to 3.75 s, 0x2FE5E) */
  function reloadOf(kind){const r=GN.reload_s;return kind==='merchant'?r.merchant+R()*r.merchant_throw:(r[kind]||r.escort);}
  function gunAt(e,b,W,kind){if(!e.ai)e.ai={};const o=e.ai.gunO||(e.ai.gunO={rounds:kind==='merchant'?(Math.floor(R()*32768)+50)>>10:GN.rounds[kind]||1000,reload:reloadOf(kind),next:null});   /* a merchant's rounds: (a throw of 0..32767 + 50) >> 10 (0x2FE4E) */
    if(o.next===null||W.time-(o.seen||0)>1.5)o.next=W.time+8*o.reload;o.seen=W.time;if(W.time<o.next||o.rounds<=0)return null;
    const sh=gunShot(GN,o,e,b,R);if(!sh)return null;o.rounds--;o.next=W.time+o.reload;if(!W.shells)W.shells=[];
    W.shells.push({x:e.x,z:e.z,tx:sh.x,tz:sh.z,at:W.time+sh.t,by:e.id,laid:sh.laid});W.events.push({type:'gun',by:e.id,x:sh.x,z:sh.z,at:W.time+sh.t});return sh;}
  const st=(g,n)=>T.states[g.st][n];
  /* an escort's own figures, thrown when she first acts (0x17244): her crew, her give-up time, her radar, her ahead-thrown weapon */
  function init(e,W){const C=e.convoy,n=C?C.escorts.length:1;const r=Math.floor(R()*1024);let skill=T.crew_throw[0]*period>r?2:T.crew_throw[1]*period>r?1:0;   /* 0x19944 */
    if(n<3)skill=0;else if(n<5&&skill===2)skill=1;   /* 0x17274: a small escort's crews no better than trained */
    const kind=R()<.5?2:period>1?1:0,cm=kind===2?T.radar_cm[period]:kind===1?T.radar_cm[period-1]:0;   /* 0x17418 */
    const g={st:S.QUIET,beh:BH.RETURN,pt:null,depth:0,fix:-1e9,boxT:-1e9,lead:null,follow:null,arrive:null,boxAt:null,leg:0,tgt:null,kn:null,course:null,
      skill,giveUp:T.give_up_min[skill][period]*60*lvl,radar:{kind,cm:cm*lvl},hh:{has:Math.floor(R()*1024)<T.hedgehog_by_period[period],ready:0},
      L:{n:T.charges,ready:0,empty:false},ping:R()*5,log:[],hand:!!([...String(e.id)].reduce((a,c)=>a*31+c.charCodeAt(0)|0,0)&1)};
    e.ai.g=g;e.charges=g.L.n;return g;}
  const G=e=>e.ai.g;
  const ready=(e,W)=>{const L=G(e).L;return W.time>=L.ready;};   /* 0x1C368: the throwers ready, or their reload done */
  const passed=(e,p)=>{if(!(e.speed>0))return false;const vx=Math.sin(e.heading),vz=-Math.cos(e.heading);return vx*(p.x-e.x)+vz*(p.z-e.z)<0;};   /* 0xB99C */
  function note(e,W,what){const g=G(e);g.log.push({t:W.time,st:STATES[g.st],beh:BEHAVIOURS[g.beh],what});if(g.log.length>60)g.log.shift();}
  /* the program's event: the state by its table, then the event's own work (0x14BD0) */
  function ev(e,n,W,b){const g=G(e),was=g.st;if(e.gone)return;g.st=st(g,n);const top=e.spec.top;
    switch(n){
      case 0:g.beh=R()<.5?BH.SENTRY:BH.RANDOM;break;
      case 2:fix(e,b,W);share(e,W,b);break;
      case 7:fix(e,b,W);g.kn=T.search_kn;share(e,W,b);break;
      case 10:g.kn=T.search_kn;g.boxT=W.time;break;
      case 11:if(g.st===S.DCA){g.kn=top;const d=dist(e,g.pt);g.arrive=W.time+d/(top*KN);dropOne(e,W);note(e,W,'run in');}break;   /* 0x14E44: flat out, one charge rolled now, arriving by her top speed */
      case 12:if(g.st===S.QUIET){unlink(e);g.beh=BH.RETURN;g.arrive=null;g.boxAt=null;g.kn=null;}break;
      case 15:if(g.st===S.RADAR)fix(e,b,W);break;}
    if(was===S.QUIET&&g.st!==S.QUIET&&g.st!==S.SLAVE&&(n===2||n===7||n===15))helpers(e,W);
    if(was!==g.st)note(e,W,'event '+n);}
  function fix(e,b,W){const g=G(e);g.pt={x:b.x,z:b.z};g.depth=b.depth;g.fix=W.time;g.tgt=b;}
  const copyFix=(f,t)=>{const a=G(f),c=G(t);c.pt=a.pt&&{x:a.pt.x,z:a.pt.z};c.depth=a.depth;c.fix=a.fix;c.tgt=a.tgt;};
  /* 0x1447C: a contact shared with the escort's leader (who is told, or gives the attack to the nearer) and her partner */
  function share(e,W,b){const g=G(e);if(g.lead&&!g.lead.gone){const Ld=g.lead;copyFix(e,Ld);
      if(dist(e,g.pt)<dist(Ld,g.pt)&&ready(e,W)&&!passed(e,g.pt))swapUp(e,W);else if(G(Ld).st!==S.SLAVE)ev(Ld,7,W,b);}
    if(g.follow&&!g.follow.gone)copyFix(e,g.follow);}
  function unlink(e){const g=G(e);if(g.lead){const l=G(g.lead);if(l.follow===e)l.follow=null;}if(g.follow){const f=G(g.follow);if(f.lead===e)f.lead=null;}g.lead=g.follow=null;}
  /* 0x15B98: a partner nearer the contact takes the attack; the leader becomes her partner, sent to join her */
  function swapUp(e,W){const g=G(e);let top=g.lead;if(G(top).lead)top=G(top).lead;const Ld=g.lead,t=G(top);
    G(Ld).follow=g.follow;if(g.follow)G(g.follow).lead=Ld;g.follow=top;g.lead=null;t.lead=e;
    g.st=t.st;g.beh=t.beh;g.kn=t.kn;if(g.st===S.BOX)boxStart(e,W,t.leg,5461*60/32768);t.st=S.SLAVE;t.beh=BH.RENDEZVOUS;t.kn=top.spec.top;t.arrive=null;note(e,W,'takes the attack');}
  /* 0x15AE4: after her pattern the attacker hands the attack to her partner and follows */
  function handOver(e,W){const g=G(e);if(!g.follow||g.st===S.SLAVE)return false;const F=g.follow,f=G(F);
    if(!f.follow){f.follow=e;f.lead=null;g.lead=F;g.follow=null;}else{const FF=f.follow;f.lead=null;G(FF).follow=e;g.lead=FF;g.follow=null;}
    f.st=g.st;f.beh=g.beh;g.st=S.SLAVE;note(e,W,'hands over');return true;}
  /* 0x6B0C, 0x157E8: the nearest quiet escorts of her convoy sent to join a hunting one, chained two deep, while fewer than
     three (and fewer than the part of the war) hunt; when it is called: ours (on her first contact) */
  function helpers(e,W){const C=e.convoy;if(!C)return;const hunting=C.escorts.filter(s=>s.ai&&s.ai.g&&s.ai.g.st!==S.QUIET&&!s.gone).length;let n=hunting;
    const lim=Math.min(T.hunters_max,period);if(n>=lim)return;const quiet=C.escorts.filter(s=>s!==e&&!s.gone&&s.ai&&(!s.ai.g||s.ai.g.st===S.QUIET)).sort((a,b)=>dist(a,e)-dist(b,e));
    for(const c of quiet){if(n>=lim)break;if(!c.ai.g)init(c,W);const g=G(e),cg=G(c);let to=null;if(!g.follow)to=e;else if(!G(g.follow).follow)to=g.follow;if(!to)break;
      G(to).follow=c;cg.lead=to;copyFix(e,c);cg.beh=BH.RENDEZVOUS;ev(c,14,W);cg.kn=c.spec.top;cg.boxT=g.boxT;n++;note(c,W,'sent to join');}}
  /* 0x1C1A4: a charge's setting about the depth aimed at */
  function setting(dm,W){let s;if(dm<=T.set_shallow_m)s=T.set_shallow_m;else if(dm<T.set_mid_m)s=T.set_shallow_m+R()*2*(dm-T.set_shallow_m);else s=dm-T.set_spread_m+R()*2*T.set_spread_m;
    return W.deepest?Math.min(s,W.deepest):s;}   /* W.deepest: the manual's 150 m early in the war (documented, not found in the program) */
  function charge(W,e,x,z,set){W.charges.push({x,z,y:0,set,t:0,done:false,by:e.id,sink:T.sink_ms});W.events.push({type:'drop',by:e.id});}
  /* 0x1C200: the full pattern, the first four throwers' charges thrown out at their bearings and one rolled; then the
     throwers reload (10 minutes); 0x1C300: one charge rolled */
  function pattern(e,W){const g=G(e),L=g.L;if(!ready(e,W))return false;const [vh,vv]=T.throw_ms,ft=2*vv/G0,rng=vh*ft,vx=Math.sin(e.heading)*e.speed,vz=-Math.cos(e.heading)*e.speed;
    for(let i=0;i<T.throwers;i++){const a=e.heading+T.throwers_deg[i]*D2R;charge(W,e,e.x+Math.sin(a)*rng+vx*ft,e.z-Math.cos(a)*rng+vz*ft,setting(g.depth,W));}
    charge(W,e,e.x,e.z,setting(g.depth,W));
    if(L.n>0){L.n-=T.throwers+T.rails;L.ready=W.time+T.reload_s;}else L.empty=true;e.charges=Math.max(0,L.n);note(e,W,'pattern');return true;}
  function dropOne(e,W){const g=G(e),L=g.L;if(L.empty&&W.time<L.ready)return;charge(W,e,e.x,e.z,setting(g.depth,W));if(L.n>0)L.n--;else L.empty=true;e.charges=Math.max(0,L.n);}
  /* 0x16330: the ahead-thrown weapon, sixteen bombs about 400 m ahead (0x1E2BC: made as a depth charge of 0x1E128's kind that
     sinks 40200 cm a minute, 6.7 m/s, against a charge's 18000, and is set to 325 m), thrown 30 m/s out and 65.3 m/s up
     (0x1DC44: about 13 s in the air). It goes off at its setting only, as any charge (0x1E094, 0x1E010): it is not among the
     things that strike what they meet (its kind's +0x20, 0x1E228, gives none to 0x23DB8), so there is no contact fuse */
  function hedgehog(e,W){const g=G(e),h=g.hh;if(!h.has||W.time<h.ready||!g.tgt)return false;if(Math.abs(angDiff(brg(e,g.tgt),e.heading))>T.hedgehog_deg*D2R)return false;
    const [vv,vh]=T.hedgehog_ms,ft=2*vv/G0,cx=e.x+Math.sin(e.heading)*(vh*ft+e.speed*ft),cz=e.z-Math.cos(e.heading)*(vh*ft+e.speed*ft),side=Math.sqrt(T.hedgehog_bombs)|0;
    for(let i=0;i<side;i++)for(let j=0;j<side;j++)W.charges.push({x:cx+(i-(side-1)/2)*5,z:cz+(j-(side-1)/2)*5,y:-ft*T.hedgehog_sink_ms,set:T.hedgehog_set_m,t:0,done:false,by:e.id,hedgehog:true,sink:T.hedgehog_sink_ms});
    h.ready=W.time+T.hedgehog_reload_s;W.events.push({type:'hedgehog',by:e.id});note(e,W,'hedgehog');return true;}
  /* 0x15154, at the moment of arriving over the point: the pattern, or the ahead-thrown weapon when the boat is well above
     the charges' setting; the boat warned when she is close and deep (0x1520D); then the attack handed over, or a box search */
  function arrive(e,b,W){const g=G(e),d=dist(e,g.pt),win=Math.max(T.arrive_window_s/60*e.speed*60,40),r=R()<.5;
    if(!r&&d>win){plan(e,b,W);return;}
    const above=g.tgt&&(g.depth-g.tgt.depth)>=T.above_m;
    if(r||g.beh===BH.PLASTER||!g.tgt||!above)pattern(e,W);else hedgehog(e,W);
    if(g.tgt===b&&!b.lost&&dist(e,b)<250&&b.depth>30&&!(W.hydroBroken&&W.hydroBroken()))W.events.push({type:'warn',text:(r||g.beh===BH.PLASTER||!above)?'Charges dropped!':'Charges falling, they whistle!'});
    if(g.tgt)g.depth=g.tgt.depth;
    if(handOver(e,W)){const l=g.lead;if(l)follow(e,l,W);}else{g.st=S.SONAR;g.boxT=W.time;boxStart(e,W,0,T.box_first_s);}}
  /* 0x152FC: a box search begun: legs growing by 800 m, a right angle at each */
  function boxStart(e,W,leg,delay){const g=G(e);g.leg=leg;g.boxAt=W.time+delay;ev(e,13,W);g.kn=g.follow&&g.st!==S.SLAVE?T.search_with_partner_kn:T.search_kn;}
  function boxStep(e,b,W){const g=G(e);g.boxAt=null;if(g.st!==S.BOX&&g.st!==S.SLAVE)return;
    if(W.time-g.fix>g.giveUp&&W.time-g.boxT>g.giveUp){ev(e,12,W);return;}
    if(g.leg>0){const right=(g.follow&&g.st!==S.SLAVE)||g.hand;g.course=e.heading+(right?1:-1)*Math.PI/2;}else if(g.pt&&!passed(e,g.pt))g.course=brg(e,g.pt);
    /* which way she turns (0x15384, 0x16030): to starboard when she has a partner and is not one, else by a bit of where the
       program keeps her in memory (bit 9 of her record's address), the same way all her life: here a bit of her name in the world, so no throw is used up */
    g.leg+=T.box_leg_m;const v=Math.max(e.speed,(g.kn||T.search_kn)*KN);g.boxAt=W.time+g.leg/v;}
  /* 0x14ED0: the sonar search's plan, run every step: the run in when the point is near the bow and close, the throwers
     ready and the fix fresh enough, led by the boat's own speed and course when the fix is under a minute old */
  function plan(e,b,W){const g=G(e);if(!g.pt)return;const d=dist(e,g.pt),off=Math.abs(angDiff(brg(e,g.pt),e.heading)),turnD=e.spec.top*KN*T.turn_s;
    if(off<T.bow_deg*D2R||!(e.speed>0)){const age=W.time-g.fix;
      if(ready(e,W)&&d<turnD&&age<T.attack_age_s){g.kn=e.spec.top;
        if(age<T.fresh_s&&g.tgt&&!g.tgt.lost){const t=g.tgt,v=t.speed||0;g.pt={x:g.pt.x+Math.sin(t.heading)*v*age,z:g.pt.z-Math.cos(t.heading)*v*age};g.depth=t.depth;g.fix=W.time;}
        g.course=brg(e,g.pt);ev(e,11,W,b);}
      else g.course=brg(e,g.pt);}
    else if((g.beh===BH.PLASTER||R()<.5)&&ready(e,W))ev(e,11,W,b);
    else{g.kn=T.search_kn;const tr=e.spec.turn||e.length*2.6;if(d>tr)g.course=brg(e,g.pt);else{dropOne(e,W);g.course=e.heading;boxStart(e,W,0,(tr-d)/Math.max(1,e.speed));}}
    if(W.time-g.fix>g.giveUp&&W.time-g.boxT>g.giveUp)ev(e,12,W);}
  /* 0x155F4: the attack chosen for a leader with partners: circling while her throwers reload on a fresh fix; creeping
     when her convoy has a support group (the program's depth test, 0x15649, passes for any boat under water); plaster on
     a fix 2 to 6 minutes old (as written, never reached past the creeping test); else the serious attack */
  function choose(L,W){const g=G(L),age=W.time-g.fix;
    if(!ready(L,W)&&age<120)g.beh=BH.CIRCLE;else if(L.convoy&&L.convoy.support&&g.depth*-100<15000)g.beh=BH.CREEPING;
    else if(L.convoy&&L.convoy.support&&age>=120&&age<360)g.beh=BH.PLASTER;else g.beh=BH.SERIOUS;}
  /* 0x14B20: a partner circling the point at 500 m, a step of 0x413 a call */
  function circle(e,p,W){const g=G(e);if(W.time-g.fix>g.giveUp&&W.time-g.boxT>g.giveUp){ev(e,12,W);return;}const d=dist(e,p);
    if(d<1000){const a=brg(p,e)+0x413/65536*TAU;g.course=brg(e,{x:p.x+Math.sin(a)*T.standoff_m,z:p.z-Math.cos(a)*T.standoff_m});}else g.course=brg(e,p);}
  /* 0x15878: where a partner keeps beside her leader: 1.6 km (0x27100 cm) off her port beam (her heading less a quarter turn) */
  const abreast=L=>{const a=L.heading-Math.PI/2,m=T.abreast_off_m;return {x:L.x+Math.sin(a)*m,z:L.z-Math.cos(a)*m};};
  /* 0x154C4: a partner follows her leader's state */
  function follow(e,L,W){const g=G(e);if(L.gone||L.flood>.25){ev(e,8,W);return;}const l=G(L);
    switch(l.st){case S.QUIET:ev(e,12,W);break;
      case S.SLAVE:if(l.lead)follow(e,l.lead,W);break;
      case S.SURFACE:if(l.pt)circle(e,l.pt,W);g.kn=T.surface_kn;break;
      case S.DIRECTED:case S.SONAR:case S.BOX:g.course=brg(e,abreast(L));break;
      case S.DCA:choose(L,W);if(l.beh===BH.PLASTER){g.course=brg(e,abreast(L));g.kn=T.search_kn;}
        else if(l.beh===BH.CREEPING){if(l.follow===e&&l.pt)circle(e,l.pt,W);else g.course=brg(e,abreast(L));g.kn=T.creeping_kn;}
        else if(l.beh===BH.SERIOUS||l.beh===BH.CIRCLE){if(l.pt)circle(e,l.pt,W);g.kn=T.search_kn;}else ev(e,12,W);break;
      case S.HFDF:break;default:ev(e,12,W);}}
  /* the sensors (0x16700 on): sighting, the radar, and below 16 kn the ASDIC's pings every 5 s and the hydrophones */
  function sense(e,b,env,dt,W){const g=G(e);if(b.lost)return;const d=dist(e,b),M=env.mods||{};
    if(sees(b,d,env,1))ev(e,2,W,b);   /* the program's sighting (0x36F90): every step, no throw */
    if(g.radar.cm>0){const up=b.surfaced||b.depth<b.spec.draft+2.5,h=up?(b.spec.hullCm||500):(b.scope&&b.scope.up||b.snorkel)?(b.spec.mastCm||200):0;
      if(h>0&&d<radarReach(T,g.radar.cm,T.radar_mast_cm,h,d,angDiff(brg(e,b),b.heading)))ev(e,15,W,b);}
    if(e.speed/KN>T.deaf_kn)return;g.ping-=dt;if(g.ping>0)return;g.ping+=(M.asdic&&M.asdic.ping_s)||5;
    const reach=ES.asdic(e,b,env);if(reach>0&&d<reach){const G2=M.asdic||{},rel=Math.abs(angDiff(brg(e,b),e.heading)),aimed=g.st!==S.QUIET&&g.pt;
      let p=aimed?(G2.held||.9):(2*(G2.beam_deg||4))/(2*(G2.cone_deg||80));if(rel>Math.PI-(G2.astern_deg||15)*D2R)p*=.5;if(R()<p){ev(e,7,W,b);return;}}
    const ear=ES.hear(e,b,env);if(ear>0&&d<ear)ev(e,7,W,b);}
  /* the sighting (0x36F90 with 0x36E7C, 0x36CC8): the boat's height (surfaced, else a raised mast) gives her size, its share
     of the visibility (0x36C5C, the radar's own table) is how far she is seen; a merchant's lookouts (0x200) see her at two
     thirds of it. The visibility (0xF0BC): 58 km (0x588040) less an eighth for each step of the weather, less the sea's share,
     times the daylight, plus 2 km (0x30D40); its season's share (0x792B0 by [0x79576]) not read: taken as all of it */
  function visibility(env){const w=clamp(T.weather|0,0,3),V0=T.visibility_cm||5800000;let v=V0-(V0>>3)*w;const sea=(w+1)*256*.5;v-=v*(sea/2)/1024;
    const L=env.light===undefined?1:env.light;return (v*L+(T.visibility_floor_cm||200000))/100;}
  function sees(b,d,env,share){if(b.lost)return false;const up=b.surfaced||b.depth<b.spec.draft+2.5,h=up?(b.spec.hullCm||500):(b.scope&&b.scope.up||b.snorkel)?(b.spec.mastCm||200):0;if(!h)return false;
    const Z=T.radar_size,size=Math.min(h,25000);let k=0;while(k+2<Z.length&&size>Z[k])k+=2;return d*(share>1?share:1)<=visibility(env)*Z[k+1]/1024;}
  function escort(e,b,env,dt,W){if(e.gone)return;if(!e.ai.g)init(e,W);const g=G(e);
    if(e.flood>.25){if(g.st!==S.SINKING){unlink(e);g.st=S.SINKING;note(e,W,'sinking');}return;}
    if(W.alarm&&g.st===S.QUIET&&!g.alarmSeen&&!e.convoy&&dist(e,W.alarm)<W.alarm.reach){g.alarmSeen=W.alarm;g.pt={x:W.alarm.x,z:W.alarm.z};g.fix=W.time;g.depth=60;ev(e,8,W,b);}   /* an escort with no convoy of her own hears of a hit near her (ours); a convoy's own are sent by its report */
    if(g.alarmSeen&&g.alarmSeen!==W.alarm)g.alarmSeen=null;
    sense(e,b,env,dt,W);
    const top=e.spec.top;
    switch(g.st){
      case S.QUIET:break;
      case S.SONAR:plan(e,b,W);if(g.st===S.SONAR)g.kn=g.follow?T.search_with_partner_kn:T.search_kn;break;
      case S.DIRECTED:if(g.pt){g.course=brg(e,g.pt);if(dist(e,g.pt)<T.directed_m+T.spread_kn*KN*(W.time-g.fix))ev(e,10,W,b);}break;
      case S.RADAR:case S.HFDF:if(g.pt){g.course=brg(e,g.pt);g.kn=top;if(dist(e,g.pt)<T.chase_done_m)ev(e,12,W,b);}break;
      case S.SURFACE:if(!g.tgt){ev(e,12,W);break;}g.course=brg(e,g.pt);g.kn=top;
        if(g.tgt.depth<4.5){if(W.time-g.fix>120)ev(e,10,W,b);}
        else if(dist(e,g.pt)<T.directed_m+T.spread_kn*KN*(W.time-g.fix))ev(e,10,W,b);break;
      case S.DCA:{const d=dist(e,g.pt);if(d>T.hedgehog_m[0]&&d<T.hedgehog_m[1])hedgehog(e,W);
        if(passed(e,g.pt)&&!g.arrive){boxStart(e,W,0,0);break;}if(g.beh===BH.CREEPING)g.kn=T.creeping_kn;g.course=brg(e,g.pt);
        if(g.arrive!==null&&W.time>=g.arrive){g.arrive=null;arrive(e,b,W);}break;}
      case S.BOX:break;
      case S.SLAVE:{const L=g.lead;if(!L){ev(e,12,W);break;}if(g.beh===BH.RENDEZVOUS){let t=L;if(G(L)&&G(L).lead)t=G(L).lead;if(dist(e,t)<T.rendezvous_m)g.beh=BH.ABREAST;g.course=brg(e,t);g.kn=top;}
        else if(g.beh===BH.ABREAST){const p=abreast(L);if(dist(e,p)<T.abreast_m)g.beh=BH.ON_STATION;else{g.course=brg(e,p);g.kn=top;}}
        else follow(e,L,W);break;}}
    if(g.boxAt!==null&&W.time>=g.boxAt)boxStep(e,b,W);
    /* the convoy keeps her on station while she is quiet */
    /* the gun (0x2F7FC): at her target whenever it is on the surface, by 0x1BCD4 */
    if(g.tgt&&g.st!==S.QUIET&&g.st!==S.SINKING&&!b.lost&&b.depth<GN.surface_m&&!(e.flood>.5))gunAt(e,b,W,'escort');
    e.ai.mode=g.st===S.QUIET?'station':'hunt';e.ai.contact=g.pt&&g.st!==S.QUIET?{x:g.pt.x,z:g.pt.z,depth:g.depth}:null;
    if(g.st!==S.QUIET&&g.st!==S.SINKING){if(g.course!==null&&g.course!==undefined)e.steer(g.course,g.kn===null?T.search_kn:g.kn);else if(g.kn!==null)e.steer(e.heading,g.kn);}}
  /* ---- aircraft (0x3FFBC): a boat near the surface sighted (sea/air.js, ours), then the program's runs: opened out to 3 km
     when not lined up, down to 50 m, lined up within 15 degrees, the run from 2 km, the stick released from 1 km (its timing:
     ours, so that the stick falls across her), up to four charges set at 25 m spaced 50 m along the track, the guns while
     lined up on a surfaced boat, pass after pass until the load is gone; home beyond 185 km */
  function plane(spec,pos,P){const base=P.step;P.phase=0;P.load=P.left;P.homing=spec.homing|0;
    P.step=(dt,b,env,W)=>{if(P.gone)return P;if(P.mode!=='attack'){const was=P.mode,left=P.left+P.homing;P.left=P.mode==='patrol'?left:0;base(dt,b,env,{charges:[],events:W.events,R,get alert(){return W.alert;},set alert(v){W.alert=v;}});P.left=left-P.homing;
        if(was==='patrol'&&P.mode!=='patrol'&&left>0){P.mode='attack';P.phase=0;}return P;}
      P.t+=dt;P.fuel-=dt;const d=dist(P,b),toB=brg(P,b),off=Math.abs(angDiff(toB,P.heading)),near=!b.lost&&b.depth<AA.surface_m,line=AA.line_deg*D2R;
      if(d>AA.leave_m){P.gone=true;return P;}
      const turn=to=>{P.heading+=clamp(angDiff(to,P.heading),-dt*.5,dt*.5);};
      if(P.phase!==0)P.alt+=clamp(AA.height_m-P.alt,-dt*12,dt*12);
      /* the guns (0x40684): a burst every 4.17 s (0x88C ticks, 0x40654) while she has rounds (+0x192), one round flown from
         her along her heading at 500 m/s and 19.6 m/s down (0x406D2), falling under 9.8 m/s/s; what it meets it strikes
         (0x23DB8), but a round's harm is 1, under the 10 that does any (0x23E7C): a spark (0x23508) and no damage */
      const guns=()=>{P.gunT=(P.gunT||0)+dt;if(P.ammo===undefined)P.ammo=P.spec.ammo||100;if(P.gunT>=AA.gun_s&&P.ammo>0){P.gunT=0;P.ammo--;
          const v=AA.round_ms,vz=AA.round_down_ms,h=Math.max(0,P.alt),tf=(-vz+Math.sqrt(vz*vz+2*G0*h))/G0,along=v*tf,fx=P.x+Math.sin(P.heading)*along,fz=P.z-Math.cos(P.heading)*along;
          const lx=fx-b.x,lz=fz-b.z,sx=Math.sin(b.heading||0),sz=-Math.cos(b.heading||0),al=clamp(lx*sx+lz*sz,-(b.spec.length||67)/2,(b.spec.length||67)/2),miss=Math.hypot(lx-sx*al,lz-sz*al);
          const met=!b.lost&&b.surfaced&&miss<=5;W.events.push({type:met?'spark':'gun',by:P.id,x:fx,z:fz,air:true});if(met)W.alert=true;}};
      if(P.phase===0){if(off>=line||d>AA.open_m)P.phase=1;else turn(toB+Math.PI);}
      else if(P.phase===1){turn(toB);if(off<line&&d<AA.run_m)P.phase=2;}
      else if(P.phase===2){const I=intercept(P,b);turn(I.hdg);if(P.left>0)P.speed=Math.min(AA.attack_kmh,P.spec.kmh||AA.attack_kmh)/3.6;
        /* 0x40249: within 1 km of the intercept point, 0x40460 turns her onto the intercept heading and sets the release for
           the intercept's time less 10 s plus a throw of 0 to 5 s (0x1555, 0xAAA in clock ticks, 546 a second) */
        if(I.d<AA.release_m){P.phase=3;P.runHdg=I.hdg;
          /* as seen in DOSBox (a late-war convoy, air cover, the boat surfaced at flank): both runs that were seen damaged the boat
             (the bridge hatch, then the pressure hull), so the stick is released to fall across her: its middle on the intercept
             point after the bombs' fall, give or take a second (sea.yaml aim: seen). The program's timing as read (the intercept
             less 10 s, plus a throw under 5 s) would drop it 100 to 400 m short, so that reading is kept in the rules but not flown */
          const fall=Math.sqrt(2*Math.max(0,AA.height_m)/G0),n=Math.min(AA.stick,Math.max(1,P.left)),gap=AA.spacing_m/Math.max(1,P.speed);
          P.relAt=AA.aim==='read'?P.t+Math.max(0,I.t-AA.release_early_s+R()*AA.release_throw_s):P.t+Math.max(0,I.t-fall-(n-1)/2*gap+(R()*2-1)*(AA.aim_spread_s===undefined?1:AA.aim_spread_s));P.drops=null;}else if(off<line&&near)guns();}
      else if(P.phase===3){P.heading=P.runHdg;if(off<line&&b.surfaced)guns();
        if(!P.drops&&P.t>=P.relAt){if(P.left<=0&&P.homing<=0){P.mode='home';P.cx=P.x;P.cz=P.z;}else{const n=Math.min(AA.stick,Math.max(0,P.left));P.left-=n;P.drops={n,next:P.t,gap:AA.spacing_m/Math.max(1,P.speed)};}}
        if(P.drops){while(P.drops.n>0&&P.t>=P.drops.next){drop(P,b,W,AA.set_m);P.drops.n--;P.drops.next+=P.drops.gap;}
          if(P.drops.n<=0){if(P.homing>0){P.homing--;homer(P,b,W);}P.drops=null;P.phase=0;}}}
      P.x+=Math.sin(P.heading)*P.speed*dt;P.z-=Math.cos(P.heading)*P.speed*dt;return P;};
    /* the intercept (0x32C4C, 0x32838): the boat's place carried on by her course and speed, the time and heading to meet her */
    function intercept(P,b){const v=(b.speed||0),bx=Math.sin(b.heading||0)*v,bz=-Math.cos(b.heading||0)*v,rx=b.x-P.x,rz=b.z-P.z,s=Math.max(1,P.speed);
      const a=bx*bx+bz*bz-s*s,bb=2*(rx*bx+rz*bz),c=rx*rx+rz*rz;let t;if(Math.abs(a)<1e-6)t=-c/(bb||-1);else{const q=bb*bb-4*a*c;t=q<0?Math.sqrt(c)/s:(-bb-Math.sqrt(q))/(2*a);if(t<0)t=(-bb+Math.sqrt(Math.max(0,q)))/(2*a);}
      t=Math.max(0,t||0);const px=b.x+bx*t,pz=b.z+bz*t;return {t,hdg:Math.atan2(px-P.x,-(pz-P.z)),d:Math.hypot(px-P.x,pz-P.z),x:px,z:pz};}
    /* one depth bomb (0x409F0, 0x4083C, 0x1E128): made at the plane with her heading and speed, falling under 9.8 m/s/s (0x1DBAC,
       -58800 cm a minute a second) until it strikes the water, where it stops (0x1E0B2) and sinks at 3 m/s (-18000 cm a minute)
       to its setting; c.y starts below 0 by the fall's time so that it reaches the water when it would */
    function drop(P,b,W,set){const fall=Math.sqrt(2*Math.max(0,P.alt)/G0),along=P.speed*fall;
      W.charges.push({x:P.x+Math.sin(P.heading)*along,z:P.z-Math.cos(P.heading)*along,y:-fall*AA.sink_ms,sink:AA.sink_ms,set,t:0,air:true,by:P.id});
      W.events.push({type:'air attack',id:P.id,x:P.x,z:P.z});W.alert=true;
      if(!b.lost&&dist(P,b)<250&&b.depth>0&&!(W.hydroBroken&&W.hydroBroken()))W.events.push({type:'warn',text:'Charges dropped!'});}
    /* the air-dropped homing torpedo (0x40B03: after the stick, while PLANE.DAT +0x2A has one left, 0x40880 drops it; 0x1CD40 makes
       it falling from the plane; in the water 0x1CDA0 makes it a running torpedo of kind 4, 0x1CC2C, which looks for a target to
       lock on, 0x1CB..; while one runs the clock is held to 32x, 0x200 to 0x2ECD0). Its run, speed and seeker are ours (12 kn, 15
       minutes, homing on a submerged boat within 1500 m; a hit or a pass within 10 m bursts as a charge at her) */
    function homer(P,b,W){const fall=Math.sqrt(2*Math.max(0,P.alt)/G0),along=P.speed*fall;
      (W.homers||(W.homers=[])).push({x:P.x+Math.sin(P.heading)*along,z:P.z-Math.cos(P.heading)*along,heading:P.heading,depth:0,wait:fall+AA.homer_arm_s,life:AA.homer_run_s,by:P.id,done:false});
      W.events.push({type:'air attack',id:P.id,x:P.x,z:P.z});W.alert=true;}
    return P;}
  /* a running air-dropped homing torpedo: steered at the boat while she is submerged and within its hearing, else straight on */
  function homerStep(h,b,W,dt){if(h.done)return;if(h.wait>0){h.wait-=dt;return;}h.life-=dt;if(h.life<=0){h.done=true;return;}
    const v=AA.homer_kn*0.514444,d=dist(h,b);
    if(!b.lost&&b.depth>AA.surface_m&&d<AA.homer_hear_m){h.heading+=clamp(angDiff(brg(h,b),h.heading),-dt*.1,dt*.1);h.depth+=clamp(b.depth-h.depth,-dt*2,dt*2);}
    h.x+=Math.sin(h.heading)*v*dt;h.z-=Math.cos(h.heading)*v*dt;
    if(!b.lost&&d<AA.homer_hit_m&&Math.abs(h.depth-b.depth)<AA.homer_hit_m){h.done=true;W.charges.push({x:b.x,z:b.z,y:b.depth,sink:0,set:b.depth,t:0,air:true,by:h.by});}}
  /* 0x77D0, the convoy's report of a contact at a point: of the three escorts nearest it (0x6FB8), the first that is quiet
     (or chasing an HF/DF bearing) is sent to it (0x170B4, event 8) */
  function report(C,pt,W){const L=C.escorts.filter(s=>!s.gone&&s.flood<=.25).sort((a,b)=>dist(a,pt)-dist(b,pt)).slice(0,3);
    for(const e of L){if(!e.ai.g)init(e,W);const g=G(e);if(g.st===S.QUIET||g.st===S.HFDF){g.pt={x:pt.x,z:pt.z};g.fix=W.time;g.depth=60;g.tgt=null;ev(e,8,W);note(e,W,'sent by the convoy');return e;}}
    return null;}
  return {escort,plane,homerStep,init,report,sees,gunAt,gunShot:(o,s,b)=>gunShot(GN,o,s,b,R),GN,visibility,radarReach:(cm,h,d,a)=>radarReach(T,cm,T.radar_mast_cm,h,d,a),horizon:(m,h)=>horizon(T,m,h)/100,setting:(dm,W)=>setting(dm,W||{}),T,AA,STATES,BEHAVIOURS};}
const api={create,STATES,BEHAVIOURS,radarReach:(T,cm,mast,h,d,a)=>radarReach(Object.assign({},DEF,T||{}),cm,mast,h,d,a)};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAotdHunt=api;
})(typeof window!=='undefined'?window:globalThis);
