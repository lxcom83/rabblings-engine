/* Rabblings Engine: Aces of the Deep, BdU's radio traffic on a war patrol, as the simulator makes it (SIM/SUBSIM.EXE, read
   from the player's own copy; addresses are the floppy's). Our own code; the words are the player's LANGUAGE.TXT's, passed in
   (MISC 18 and 19, the inbound and outbound words, MISC 141 the square's word, ODD_TEXT 25 the course and speed line); none
   of the game's text is here, and the fallbacks are ours.
   Figures: rulesets/aotd/sea.yaml bdu. Plain JS, no DOM; node runs it.

     RabAotdBdu.grid(G, lat, lon) -> "AL6446" | "XXXXXX"   the navy's four-figure square (0x3B648), from GRID.DAT
     RabAotdBdu.create({G, period, level, number, words:{misc, odd, dlg}, rules, R, boat:()=>({lat,lon}), light:()=>0..1, vis:()=>0..1,
                        depth:()=>m, status:()=>({fuel, fuelCap}), square:()=>sq, patrolSquare:()=>sq}) -> B
       B.step(t)           t: seconds since the patrol began; returns the messages due [{text, kind:'bdu'|'uboat'|'shadow'|'order'|'reply'}]
       B.convoys           the convoys at sea (each {lat, lon, kn100, pts, leg, gone, made, mk: its make-up})
       B.request(kind, s)  the boat's own radio (0 status, 1 orders, 2 contact, 3 results, 4 SOS, 5 escort) -> {text} sent | {crew}
       B.smokeReach(cv, visibility m, ships) -> m      how far its smoke is seen
       B.state             BdU's record of her: 2 patrolling, 3 intercepting, 4 shadowing, 5 attacking, 1 to meet a supply boat, 0 home

   What the simulator does (read):
   - Convoys (0x2C8FC, 0x2C9BC): each PORTPAIR sends a convoy every 6 to 8 days (0x2C9A4); at the patrol's start each pair's
     has sailed up to a week already (and a second, if the week is longer than the wait). Its CONGEN rule: a row naming the
     pair either way round and sailing in this part of the war, one of them at random; a row's +0x10 = 1 is a slow convoy
     (5.00 to 7.99 knots, else 8.00 to 11.99). Its way: the first port's four places (harbour first), the route (backwards
     when the pair names the rule's ports the other way round), the second port's four places last to first.
   - Its report (0x2CC76, 0x6F20): by the part of the war none, BdU's, a U-boat's, or both (the U-boat's an hour and up to a
     day after BdU's). Its time: t1 = 1740000 / speed (290 nm), t2 = the straight distance between the ports x 6000 /
     speed, then t1 << ((15 + (t2 - t1) x a throw) & 31), less the time it has already sailed, on a clock of unsigned ticks
     from the patrol's start: so (as the program has it) many reports fall after the patrol or never.
   - BdU's (event 0x1E, 0x6EDC, 0x1AF5C): MISC 141 + the square, MISC 18 or 19, and the sender BdU. Inbound when the course to
     its next place is within 45 degrees west of north to 135 east (the program's 0x2000 to 0xA000 against the rest).
   - A U-boat's (event 0x1D, 0x6E58): a number by the part of the war (0x10494), none if 0; on an odd throw
     the square, in- or outbound and the boat's number (0x1AE3C), else the square and ODD_TEXT 25's course and speed
     (0x1B04C: its number is written past the line's end and never shows, as seen).
   - A report within 360 nm, in the parts of the war and the patrol areas that keep it (0x1B274), is on the boat's chart
     (two at most); a U-boat's report of one there sends a boat to shadow it (0x1B420, 0x18DF4, 0x18AC4): placed 1.5
     visibilities ahead of it on its way, she reports each hour while she sees it (under 2 visibilities, 0x188D0) its
     square from her own place and its course and speed as she reckons them (0x32DF8 +-11.25 degrees, 0x32D74 +-25 %),
     in the "Course" form (0x18554); in daylight (over 0x50), with the convoy's ships made (+0x22: the boat is near it, 0x193A8)
     and torpedoes in her tubes (0x1BA68), she goes in to attack and reports no more (0x1858A), and BdU tells a boat it set to
     shadow that convoy to attack it (0x1B540, event 0x38). */
(function(root){
'use strict';
const TPS=32768/60,U32=v=>v>>>0,D2R=Math.PI/180,NM=1852;
const DEF={first_back:10080,every:[283115520,2880],slow_kn100:[500,800],fast_kn100:[800,1200],first_report_nm:290,
  report_by_period:[133,266,205,102,307,512,205,205],report_kind_by_period:[-1,-1,1,-2,-2,-2,2,2],report_kind_pairs:[[424,124],[400,600]],
  second_report:[1966080,1440],boat_numbers:[60,200,400,800,1600,2400,3200,4096],track_nm:360,track_periods:[0,0,2,0,4,4,0,0],track_zones:[3,6],
  shadow_every:1966080,shadow_light:80,
  /* the convoy's make-up (0x2CA88 to 0x2CC45, 0x67F4) */
  size_by_period:[[500,524],[400,524],[350,474],[300,424],[250,374],[200,374],[150,374],[100,324]],
  escort_by_period:[[20,350,674],[0,350,574],[0,250,574],[0,200,600],[0,100,500],[0,50,450],[0,0,450],[0,0,300]],
  merchants:[[5,15],[20,35],[40,60]],escorts:[[0,0],[2,3],[4,6],[7,10]],
  carrier_by_period:[0,0,100,0,0,400,250,250],battleship_by_period:[100,100,100,0,0,0,0,0],group_by_period:[100,100,100,100,100,100,100,100],other_by_period:[300,200,100,100,100,100,100,100],
  level_share:[717,819,921,1024],
  /* the smoke's reach (0x60CC, 0x36CA0 with the table at 0x76F80), the ships made (0xBC6C, 0x193A8) and given up (0x193F8) */
  smoke_size:[102,34,151,105,224,176,331,246,491,317,727,388,1077,458,1596,529,2365,600,3503,670,5190,741,7689,812,11391,883,16875,953,25000,1024],
  smoke_height:[25000,12500,6250,50],made_within:0.75,given_up_cm:6000000,
  intercept_nm:400,order_every:1966080,
  reply_soon:[32768,30],reply_later:[983040,120],reply_deep:[327680,0.5],shadow_order:[655360,0.25],escort_arrives:983040,escort_nm:60,low_fuel:16};

/* ---- the grid square (0x3B648 with 0x3B9AC, 0x3BAB8): checked against the program run under emulation at 454,560 places */
const LAY=[[3,3,3,3],[3,3,2,3],[3,3,1,3],[3,3,2,1],[4,1,-1,-1],[3,1,-1,-1],[2,1,-1,-1],[3,3,-1,-1],[2,3,-1,-1],[3,3,3,1],[3,3,3,2],[2,5,3,1],[3,3,1,2],[2,5,-1,-1],[5,2,-1,-1],[2,4,-1,-1],[4,2,-1,-1]];
const s8=v=>((v&255)<<24)>>24,s16=v=>(v<<16)>>16,tdiv=(a,b)=>Math.trunc(a/b);
function digit(cols,rows,q,la,lo){let sp=q[3]-q[1],w=tdiv(sp,cols),r=s16(sp-w*cols),k=0;
  for(;k<cols;k++){const e=r>0?1:0;if(q[1]+w+e>=lo){q[3]=s16(q[1]+w+e);break;}q[1]=s16(q[1]+w+e);if(r)r--;}
  sp=q[0]-q[2];w=tdiv(sp,rows);r=s16(sp-w*rows);let j=0;
  for(;j<rows;j++){const e=r>0?1:0;if(q[0]-w-e<=la){q[2]=s16(q[0]-w-e);break;}q[0]=s16(q[0]-w-e);if(r)r--;}
  return (j*cols+k+0x31)&255;}
function gridMin(squares,la,lo){const g=(squares||[]).find(g=>la<=g.top&&la>=g.bottom&&lo>=g.west&&lo<=g.east);if(!g||!(g.layout>=0&&g.layout<=16))return 'XXXXXX';
  const B=[0,0,0,0,0,0,0];for(let i=0;i<g.code.length&&i<5;i++)B[i]=g.code.charCodeAt(i)&255;const q=[g.top,g.west,g.bottom,g.east],[a,b,c,d]=LAY[g.layout];
  if(d!==-1){const c0=B[2];B[2]=digit(c,d,q,la,lo);if(c0){if(d>c)B[2]=(B[2]+tdiv(s8(B[2]-0x31)*(3-c),c))&255;B[2]=(c0+B[2]-0x31)&255;}}
  const c1=B[3];B[3]=digit(a,b,q,la,lo);
  if(B[3]===0x3a){B[3]=B[2];B[2]=0x30;}else if(c1)B[3]=(B[3]+c1-0x31)&255;else if(b===3&&a===2)B[3]=(B[3]+(B[3]<0x33?0:B[3]>0x34?2:1))&255;
  B[4]=digit(3,3,q,la,lo);B[5]=digit(3,3,q,la,lo);let s='';for(const ch of B){if(!ch)break;s+=String.fromCharCode(ch);}return s;}
/* a place in degrees to the program's whole minutes (0x30FE4: the world's 1/2048 minutes shifted down) */
const grid=(G,lat,lon)=>gridMin(G&&G.grid,Math.floor(lat*60),Math.floor(lon*60));

/* ---- the sphere: distance in nautical miles (0x30A5C, ours: the great circle) and the compass course (0x30B0C) */
function nm(a,b){const p1=a[0]*D2R,p2=b[0]*D2R,dl=(b[1]-a[1])*D2R,h=Math.sin((p2-p1)/2)**2+Math.cos(p1)*Math.cos(p2)*Math.sin(dl/2)**2;return 2*Math.asin(Math.min(1,Math.sqrt(h)))*3440.065;}
function course(a,b){const p1=a[0]*D2R,p2=b[0]*D2R,dl=(b[1]-a[1])*D2R;return (Math.atan2(Math.sin(dl)*Math.cos(p2),Math.cos(p1)*Math.sin(p2)-Math.sin(p1)*Math.cos(p2)*Math.cos(dl))+2*Math.PI)%(2*Math.PI);}
function travel(p,c,d){const k=d/3440.065,p1=p[0]*D2R,l1=p[1]*D2R,p2=Math.asin(Math.sin(p1)*Math.cos(k)+Math.cos(p1)*Math.sin(k)*Math.cos(c));
  return [p2/D2R,(l1+Math.atan2(Math.sin(c)*Math.sin(k)*Math.cos(p1),Math.cos(k)-Math.sin(p1)*Math.sin(p2)))/D2R];}
const u16=c=>Math.floor(c/(2*Math.PI)*65536)&0xffff;   /* a compass course as the program's word, turned the program's way (its +0x32/+0x34 is minus this) */

function create(o){const G=o.G||{},C=Object.assign({},DEF,(o.rules&&o.rules.bdu)||{}),period=Math.max(0,Math.min(7,o.period|0)),W8=o.words||{},misc=W8.misc||[],odd=W8.odd||[];
  const R=o.R||Math.random,thr=()=>Math.floor(R()*32768),boat=o.boat||(()=>null),light=o.light||(()=>1),vis=o.vis||(()=>1);
  const B={convoys:[],queue:[],now:0,slots:[null,null],shadows:[],log:[],state:2,started:0,orderDue:0};   /* state (BdU's record +0xF0, 0x1B614): 2 patrolling at the start, 3 sent to intercept, 4 shadowing, 5 attacking, 1 to meet a supply boat, 0 going home */
  const num=()=>o.number===undefined?0:o.number|0,TO=()=>(odd[16]||'For U-')+num(),depth=o.depth||(()=>0);
  const port=id=>(G.portList||[]).find(p=>p.id===id);
  const grd=p=>grid(G,p[0],p[1]);
  const GRID=()=>misc[141]||'Square ',IN=()=>misc[18]||'Heading in.',OUT=()=>misc[19]||'Heading out.',CRS=(c,s)=>(odd[25]||'Steering %d°, making %d kn').replace('%d',c).replace('%d',s);   /* the player's words; the fallbacks ours. The sender's names (BdU, U- and a number) are the program's own constants, plain naval usage */
  const inbound=cv=>{const h=(65536-cv.h34)&0xffff;return h<0x2000||h>0xa000;};   /* 0x6E7F: the word is the program's, minus the compass */
  const zone=p=>{const L=G.patrols||[];for(let i=0;i<L.length&&i<16;i++){const c=L[i].corners,la=Math.trunc(p[0]),lo=Math.trunc(p[1]);if(la<=Math.trunc(c[1][0])&&lo>=Math.trunc(c[1][1])&&la>=Math.trunc(c[3][0])&&lo<=Math.trunc(c[3][1]))return i;}return 16;};
  function at(t,type,cv,extra){B.queue.push(Object.assign({at:U32(t),type,cv},extra||{}));}
  /* ---- the convoy's way and its moving (0x2C794; its steps along the way: ours, on the great circle) */
  function legCourse(cv){const nx=cv.pts[cv.leg];if(!nx){cv.gone=true;return;}const c=course([cv.lat,cv.lon],nx);cv.h34=(65536-u16(c))&0xffff;cv.h32=cv.h34;}
  function move(cv,hours){if(cv.made)return;let d=cv.kn100/100*hours;while(d>0&&!cv.gone){const nx=cv.pts[cv.leg];if(!nx){cv.gone=true;break;}const left=nm([cv.lat,cv.lon],nx);
      if(left<=d){d-=left;cv.lat=nx[0];cv.lon=nx[1];cv.leg++;legCourse(cv);}else{const p=travel([cv.lat,cv.lon],course([cv.lat,cv.lon],nx),d);cv.lat=p[0];cv.lon=p[1];d=0;}}}
  function makeConvoy(pair,offset){const rules=(G.convoyRules||[]).filter(c=>((pair.from===c.from&&pair.to===c.to)||(pair.from!==c.from&&pair.from===c.to&&pair.to===c.from))&&period>=c.first&&period<=c.last&&G.routes&&G.routes.has(c.route));
    if(!rules.length)return null;const c=rules[thr()%rules.length],rev=pair.from===c.to,A=port(pair.from),Z=port(pair.to);if(!A||!Z)return null;
    /* its make-up (0x2CA88): the size and the escort's strength by throws & 1023 against the part of the war's figures, then
       (0x67F4) the merchants and escorts thrown in their ranges, and (0x2CB85 to 0x2CC45) an escort carrier (+0x26, its figure
       times the Combat Level's share), a battleship (+0x27), a carrier group (+0x2B, likewise) and +0x2A (not read), each
       one when a throw & 1023 falls under its figure; the carrier brings two escorts more, the battleship four */
    const cum=(L,r)=>{let k=0;for(;k<L.length;k++){if(r<L[k])return k;r-=L[k];}return k;};
    const size=cum(C.size_by_period[period],thr()&1023),eKind=cum(C.escort_by_period[period],thr()&1023);
    const sp=c.kind===1?C.slow_kn100:C.fast_kn100,kn100=sp[0]+thr()%(sp[1]-sp[0]);
    const inR=a=>a[1]>a[0]?a[0]+thr()%(a[1]-a[0]):a[0],lvl=C.level_share[Math.max(0,Math.min(3,o.level===undefined?3:o.level|0))];
    const mk={merchants:inR(C.merchants[size]),escorts:inR(C.escorts[eKind]),size,eKind};
    mk.carrier=((C.carrier_by_period[period]*lvl)>>10)>=(thr()&1023)?1:0;mk.battleship=(thr()&1023)<=C.battleship_by_period[period]?1:0;
    mk.group=((C.group_by_period[period]*lvl)>>10)>=(thr()&1023)?1:0;mk.other=(thr()&1023)<=C.other_by_period[period]?1:0;
    mk.escorts+=mk.battleship*4+mk.carrier*2;
    const route=G.routes.get(c.route).slice();if(rev)route.reverse();
    const pts=A.pts.slice(1).concat(route,Z.pts.slice().reverse());
    const cv={id:B.convoys.length,pair,rule:c,kn100,lat:A.pts[0][0],lon:A.pts[0][1],pts,leg:0,gone:false,made:false,mk};
    /* 0x6261 to 0x62B8: a new convoy's course words are a throw (x2) until its first event 0x1B, a throw under 240 minutes on
       (0x61E0); each 0x1B moves it on by the time since the last (0x5EF4) and comes again a throw under 240 minutes later
       (0x2B1EB): a convoy is moved in steps, and a report between them gives the place of the last */
    cv.h32=cv.h34=(thr()*2)&0xffff;cv.last=B.now;at(B.now+(thr()%240)*32768,'step',cv);
    const r22=Math.floor(nm(A.pts[0],Z.pts[0]))&0xffff;B.convoys.push(cv);
    if(offset){move(cv,offset/TPS/3600);legCourse(cv);}
    /* the report (0x2CC76 to 0x2CD22) */
    const kind=reportKind();if(!kind)return cv;
    const t1=s16(Math.trunc(C.first_report_nm*6000/kn100)),t2=s16(Math.trunc(s16(r22)*6000/kn100)),sh=((Math.imul(t2-t1,thr())+15)&255)&31;
    const delay=U32((t1<<sh)-offset);if(delay===0)return cv;
    if(kind===2)at(B.now+delay,'uboat',cv);else{at(B.now+delay,'bdu',cv);if(kind===3)at(B.now+delay+C.second_report[0]+thr()*C.second_report[1],'uboat',cv);}
    return cv;}
  /* 0x6F20: 0 none, 1 BdU's, 2 a U-boat's, 3 both */
  function reportKind(){if((thr()&1023)>C.report_by_period[period])return 0;const b=C.report_kind_by_period[period];if(b>=0)return 2;
    const [lo,span]=C.report_kind_pairs[-(b+1)],r=(thr()&1023)-lo;if(r<0)return 2;return r<span?1:3;}
  const boatNumber=()=>{const m=C.boat_numbers[period],r=thr()&0xfff;return m>=4096?r:r%m;};
  /* 0x1B274 / 0x1B218: kept on the boat's chart (two at most; ours: a new one takes the older's place) */
  function track(cv,p){if(!(C.track_periods[period]))return null;const z=zone(p);if(z<C.track_zones[0]||z>C.track_zones[1])return null;const b=boat();if(!b||nm([b.lat,b.lon],p)>C.track_nm)return null;
    let k=B.slots.findIndex(s=>s&&s.cv===cv);if(k<0){k=B.slots.findIndex(s=>!s);if(k<0){k=B.slots[0].t<=B.slots[1].t?0:1;}B.slots[k]={cv,shadow:null,t:B.now};}return B.slots[k];}
  function shadowFor(cv){const s=B.slots.find(q=>q&&q.cv===cv);if(!s||s.shadow)return;const n=boatNumber(),visNm=vis()*0x588040/185200;   /* the visibility's cm (0x79578, ours: 0x588040 times the sea's) as miles */
    const sh={cv,n,off:1.5*visNm,next:B.now+C.shadow_every,attack:false};s.shadow=sh;B.shadows.push(sh);}
  const shadowPos=sh=>{const c=(65536-sh.cv.h34)&0xffff;return travel([sh.cv.lat,sh.cv.lon],c/65536*2*Math.PI,sh.off);};
  function fire(e){const cv=e.cv,out=[];if(cv&&cv.gone)return out;const p=cv?[cv.lat,cv.lon]:null;
    if(e.type==='bdu'){track(cv,p);out.push({kind:'bdu',text:GRID()+grd(p)+'\n'+(inbound(cv)?IN():OUT())+'\nBdU'});intercept(cv,p,out);}
    else if(e.type==='uboat'){const n=boatNumber();
      if(thr()&1){track(cv,p);if(n){out.push({kind:'uboat',text:GRID()+grd(p)+'\n'+(inbound(cv)?IN():OUT())+'\nU-'+n});shadowFor(cv);intercept(cv,p,out);}}
      else{track(cv,p);if(n){out.push({kind:'uboat',text:GRID()+grd(p)+'\n'+CRS(((u16AsCompass(cv.h32))*360)>>>16,Math.trunc(cv.kn100/100))});shadowFor(cv);}}}
    else if(e.type==='reply'){reply(e,out);}
    else if(e.type==='escort'){out.push({kind:'escort-here'});}
    else if(e.type==='step'){move(cv,U32(B.now-cv.last)/TPS/3600);cv.last=B.now;legCourse(cv);if(!cv.gone)at(B.now+(thr()%240)*32768,'step',cv);}
    else if(e.type==='pair'){at(B.now+C.every[0]+thr()*C.every[1],'pair',null,{pair:e.pair});makeConvoy(e.pair,0);}
    return out;}
  const u16AsCompass=h=>(65536-h)&0xffff;
  /* ---- BdU's orders for a reported convoy (0x1AEE6, 0x1AFD6): the report's place within 400 nm of the boat, the convoy the
     nearest of all to her (0x38968) and BdU's record patrolling (2): ODD 16 with her number, MISC 23 and the square (0x1282C, at
     most once an hour, 0x36A), and BdU's record becomes 3 */
  const nearest=()=>{const b=boat();if(!b)return null;let best=null,bd=Infinity;for(const c of B.convoys){if(c.gone)continue;const d=nm([b.lat,b.lon],[c.lat,c.lon]);if(d<bd){bd=d;best=c;}}return best;};
  function intercept(cv,p,out){const b=boat();if(!b||nm([b.lat,b.lon],p)>=C.intercept_nm||nearest()!==cv||B.state!==2)return;
    if(B.now>=B.orderDue){B.orderDue=B.now+C.order_every;out.push({kind:'order',text:TO()+'\n'+(misc[23]||'Close the convoy')+'\n'+GRID()+grd(p)+'.\nBdU'});}B.state=3;}
  /* ---- the boat's own radio (the Radio Room's menu, 0x35ABC; sent only within 10 m of the surface and her radio under half
     damaged, 0x24D3F): 0 Status Report, 1 Request Orders, 2 Contact Report, 3 Battle Results, 4 S O S, 5 Request Escort.
     Each is logged as sent (0x35258) and BdU answers by its record (0x1A9EC) some minutes later (events 0x20 to 0x39, 0x1AD28,
     each one delivered only within 8 m of the surface, else tried again ten minutes on: 0x2B05B) */
  const due=(code,a,extra)=>at(B.now+a[0]+Math.floor(thr()*a[1]),'reply',null,Object.assign({code},extra||{}));
  const fuelLine=s=>s.fuel<s.fuelCap/C.low_fuel?(misc[17]||'Fuel low. '):s.fuel>0?(misc[16]||'Fuel is fine. '):(odd[24]||'No fuel left. ');
  const torpLine=n=>n===0?(misc[13]||'No torpedoes left. '):n===1?(misc[14]||'A single torpedo. '):(misc[15]||'%d torpedoes. ').replace('%d',n);
  const lowFuel=s=>s.fuel<s.fuelCap/C.low_fuel;
  B.request=(kind,s)=>{s=s||{};const b=boat(),sq=GRID()+(b?grd([b.lat,b.lon]):'XXXXXX'),me='U-'+num();   /* 0x3B624 gives MISC 141 and the square (seen: "Grid AN9527") */let text='';
    if(kind===0||kind===1){text=kind===0?fuelLine(s)+'\n'+torpLine(s.torps|0)+'\n\n'+sq+'\n'+me:(misc[21]||'Orders, please. ')+'\n'+fuelLine(s)+'\n'+torpLine(s.torps|0)+'\n\n'+sq;   /* the program's own order of the lines (Request Orders' boat number falls past its five lines) */
      if(lowFuel(s))due(0x2a,C.reply_later);
      else if(!(s.torps|0)){if(kind===1)B.state=0;due(0x36,C.reply_soon);}
      else if(B.state===0)due(0x36,C.reply_soon);
      else if(kind===1)due({3:0x37,5:0x38,4:0x24,1:0x39,2:0x20}[B.state],B.state===2?C.reply_later:C.reply_soon);}
    else if(kind===2){const cv=s.seen;if(!cv)return {crew:(o.words&&o.words.dlg&&o.words.dlg[53])||'No convoy in view, Herr Kaleun.'};
      const n=cv.ships===undefined?cv.mk.merchants+cv.mk.carrier+cv.mk.battleship:cv.ships,ne=cv.escortsNow===undefined?cv.mk.escorts:cv.escortsNow;
      const big=n>39?(odd[33]||'A big convoy'):n>15?(odd[34]||'A convoy'):(odd[32]||'A small convoy');
      text=big+' '+(misc[11]||'sighted. ')+'\n'+GRID()+grd([cv.lat,cv.lon])+'\n'+CRS((u16AsCompass(cv.h32)*360)>>>16,Math.trunc(cv.kn100/100))+'\n'+(ne>6?(odd[30]||'Strongly escorted'):ne>3?(odd[31]||'Escorted'):(odd[29]||'Weakly escorted'))+'\n\n'+me;
      const h=(cv.h32-0x800+((thr()+thr())>>6))&0xffff,v=cv.kn100,v2=v-(v>>2)+Math.round(((v>>1)*((thr()+thr())>>1))/32768);   /* 0x1B04C: the course report of it (ODD 25), from her own reckoning */
      B.pending=[{kind:'uboat',text:GRID()+grd([cv.lat,cv.lon])+'\n'+CRS((u16AsCompass(h)*360)>>>16,Math.trunc(v2/100))}];
      const sl=track(cv,[cv.lat,cv.lon])||(B.slots.find(q=>q&&q.cv===cv));at(B.now+C.shadow_order[0]+Math.floor(thr()*C.shadow_order[1]),'reply',null,{code:0x24});}   /* 0x1B3D4 -> the boat's 0x133E0: event 0x24 (ODD 17) twenty minutes on */
    else if(kind===3){const r=s.results||{merchants:0,tons:0,warships:0};let t=odd[20]||'Results: ';
      if(r.merchants)t+=(odd[21]||'%d merchants, %ld tons.  ').replace('%d',r.merchants).replace('%ld',r.tons);
      if(r.warships)t+=(odd[22]||'%d warships.').replace('%d',r.warships);else if(!r.merchants)t+=(odd[23]||'nothing sunk yet.');
      text=t+'\n'+me;const g=Math.min(3,(r.tons>5000?1:0)+(r.tons>>14)+r.warships*2);due([0x2c,0x2d,0x2e,0x2f][g],C.reply_later);}   /* 0xDBC0: the grade */
    else if(kind===4){text=(misc[12]||'Under attack, going down. ')+'\n'+me;B.sos=true;}
    else if(kind===5){text=(misc[87]||'Asking for an escort home.')+'\n'+me;
      if(s.portNm!==undefined&&s.portNm<C.escort_nm){due(0x31,C.reply_soon);at(B.now+C.escort_arrives,'escort',null);}else due(0x32,C.reply_soon);}
    return {text};};
  /* BdU's answers (0x1AD28: ODD 16 and her number, the words, the sender; 0x39 and the supply boat's with a full stop after the
     words, 0x1AC4C, 0x1ACA4; new orders by 0x1B118: MISC 22's one line with the square) */
  function reply(e,out){if(depth()>8){at(B.now+C.reply_deep[0]+Math.floor(thr()*C.reply_deep[1]),'reply',null,{code:e.code});return;}
    const say=w=>out.push({kind:'reply',code:e.code,text:TO()+'\n'+w+'\nBdU'});
    switch(e.code){
      case 0x38:if(B.state!==0){B.state=5;say(odd[27]||'Attack the convoy.');}break;   /* with the record at 0 the program prints no words: ours sends nothing */
      case 0x2c:say(B.state===4?(odd[12]||'Carry on.'):(odd[11]||'Be bolder!'));break;
      case 0x2e:say(odd[13]||'Well done!');break;case 0x2f:say(odd[14]||'Very well done!');break;
      case 0x31:B.state=0;say(misc[89]||'An escort is coming.');break;case 0x32:say(misc[88]||'Too far for an escort.');break;
      case 0x2d:say(odd[12]||'Carry on.');break;case 0x36:B.state=0;say(odd[28]||'Come home.');break;
      case 0x24:B.state=4;say(odd[17]||'Follow the convoy');break;
      case 0x39:B.state=1;out.push({kind:'reply',code:e.code,text:TO()+'\n'+(odd[18]||'Meet a U-boat.')+'.\nBdU'});break;
      case 0x2a:{const s=o.status?o.status():{};if(!(s.fuel<s.fuelCap/C.low_fuel))break;const b=boat();if(!b)break;B.state=1;   /* 0x118F4: a supply boat sent to a place 4 km off her */
        const q=travel([b.lat,b.lon],thr()/32768*2*Math.PI,4/1.852);B.supply={lat:q[0],lon:q[1]};
        out.push({kind:'reply',code:e.code,text:TO()+'\n'+(odd[19]||'A U-boat will meet you at ')+grd(q)+'.\nBdU',supply:B.supply});break;}
      case 0x20:{if(B.state===4||B.state===0)break;const late=U32(B.now-B.started)/32768>59;let sq=late&&o.patrolSquare?o.patrolSquare():null;   /* 0x1B118: a new square after the patrol's first hour (0x2A598), else the one she has */
        if(!sq)sq=o.square?o.square():'';out.push({kind:'reply',code:e.code,square:sq,text:(misc[22]||'For U-%d: patrol %s  -- BdU').replace('%d',num()).replace('%s',GRID()+sq)});B.state=2;break;}
      default:say(odd[15]||'Message not understood.');}}
  /* ---- the smoke a convoy makes (0x60CC): its ships (while made, those afloat, +0x237; else its make-up's merchants, carrier and
     battleship) give a height, 25000 with merchants (else 12500) less 6250, times the ships over 50, plus 6250; the reach is
     the table at 0x76F80's share of 1024 for that height (0x36C0C) of the visibility (0x36CA0). Seen within it (0xBC6C:
     the distance from its middle less its spread, +0x16, ours none); its ships are made (0x193A8, +0x22) once the boat is
     within four thirds of it, and given up when every one is 60 km from her (0x193F8) */
  B.smokeReach=(cv,visM,n)=>{const m=cv.mk||{merchants:9,carrier:0,battleship:0},H=C.smoke_height;n=n===undefined?m.merchants+m.carrier+m.battleship:n;
    const h=Math.min(25000,Math.trunc(((m.merchants?H[0]:H[1])-H[2])*n/H[3])+H[2]),Z=C.smoke_size;let k=0;while(k+2<Z.length&&h>Z[k])k+=2;return Math.round(Z[k+1]*visM*100/1024)/100;};
  B.boatInfo=()=>boat();
  /* a convoy whose ships are made sails on along its way: at each of its route's places (within a mile of it) it turns for the
     next (ours carries the strategic convoy by its ships; the program's convoy keeps its route and legs, 0x2C794) -> the new
     course (radians from north) or null */
  B.followLeg=cv=>{const nx=cv.pts[cv.leg];if(!nx)return null;if(nm([cv.lat,cv.lon],nx)>1)return null;cv.leg++;if(!cv.pts[cv.leg])return null;legCourse(cv);return ((65536-cv.h34)&0xffff)/65536*2*Math.PI;};
  B.legHeading=cv=>((65536-cv.h34)&0xffff)/65536*2*Math.PI;
  /* the patrol's start (0x2C8FC) */
  for(const pair of G.portPairs||[]){let esi=-thr()*C.first_back;makeConvoy(pair,-esi);esi+=C.every[0]+thr()*C.every[1];if(esi<0){makeConvoy(pair,-esi);esi+=C.every[0]+thr()*C.every[1];}at(B.now+esi,'pair',null,{pair});}
  B.step=t=>{const now=U32(Math.floor(t*TPS));const out=B.pending||[];B.pending=null;
    for(;;){let k=-1;for(let i=0;i<B.queue.length;i++)if(B.queue[i].at<now&&(k<0||B.queue[i].at<B.queue[k].at))k=i;if(k<0)break;const e=B.queue.splice(k,1)[0];B.now=Math.max(B.now,e.at);for(const m of fire(e))out.push(m);}
    B.now=now;
    /* the shadowing boats (0x184F5, 0x1858A) */
    for(const sh of B.shadows){if(sh.attack||sh.cv.gone)continue;
      if(now-sh.next>=0&&now>=sh.next){sh.next=now+C.shadow_every;const p=shadowPos(sh);
        if(nm(p,[sh.cv.lat,sh.cv.lon])<2*vis()*0x588040/185200&&sh.n){const h=(sh.cv.h32-0x800+((thr()+thr())>>6))&0xffff,v=sh.cv.kn100,v2=v-(v>>2)+Math.round(((v>>1)*((thr()+thr())>>1))/32768);
          out.push({kind:'shadow',text:GRID()+grd(p)+'\n'+CRS((u16AsCompass(h)*360)>>>16,Math.trunc(v2/100))});}}
      if(light()*127>C.shadow_light&&sh.cv.made){sh.attack=true;if(B.state===4)due(0x38,C.reply_soon);}}   /* 0x1858A: daylight, the convoy's ships made (+0x22) and torpedoes in her tubes (ours: always); then 0x1B540: a boat told to shadow it is told to attack */
    B.convoys=B.convoys.filter(c=>!c.gone||B.queue.some(e=>e.cv===c));
    for(const m of out)B.log.push(Object.assign({t},m));return out;};
  return B;}
const api={create,grid,gridMin,DEF};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAotdBdu=api;
})(typeof window!=='undefined'?window:globalThis);
