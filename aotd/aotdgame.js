/* Rabblings Engine: Aces of the Deep, the game's own figures from the player's tables, made into what the shared sea
   parts take (sea/sub.js, sea/ships.js, sea/torpedo.js, sea/world.js). Our own code. Nothing of the game is kept here:
   every figure is read from the player's SIM/AOD.DYN as the game starts; the rules for using them are in
   rulesets/aotd/ (sea.yaml), each marked (game), (reading) or (ours).

     RabAotdGame.read(get, rules) -> G      get(name) -> bytes of AOD.DYN (or the loose files); rules: rulesets/aotd/sea.yaml
       G.boats     [{id, name, length, beam, draft, crush, test, fuel, surfKn, subKn, tele, endurance, tubes: {bow, bowReload,
                     stern, sternReload, outFore, outAft}, shape, torpedoes}]   (SUB.DAT, DSPEEDS, ESPEEDS, SUBTYPE.ST#)
       G.torpedoes [{id, name, settings: [{kn, range}], wake, warhead, arm}]  (TORPEDO.DAT)
       G.merchants, G.escorts, G.warships  [{id, cls, name, kind, length, beam, draft, tons, top, cruise, turn, tough, burns,
                     freeboard, shape, charges, hedgehog, ...}]   (MERCHANT.DAT, ESCORT.DAT, WARSHIP.DAT, VEHICLE.LST's titles)
       G.planes    [{id, name, kmh, ceiling, range, shape}]          (PLANE.DAT)
       G.ports, G.airbases, G.grid, G.patrols, G.routes, G.convoyRules, G.weights {vii, ix}   the strategic map
       G.shapes    SHAPE.LST's names, in the tables' order
     RabAotdGame.boat(G, type, crew) -> figures for sea/sub.js
     RabAotdGame.mission(G, kind, choices, rules, seed) -> options for sea/world.js create()   a single mission: 'convoy',
                     'warship', 'training' (choices from the menus: sub, crew, pack, convoy, escort, air, time, weather, period)
     RabAotdGame.patrolArea(G, type, period, R) -> {id, corners, centre, grid}   a war patrol's orders (VIIPATRL / IXPATROL)
     RabAotdGame.convoyOnRoute(G, period, R) -> {route, from, to, points}        a convoy for the war patrol (CONGEN, ROUTE)
     RabAotdGame.metres(lat0, lon0, lat, lon) -> [x east, z south]               a place near another, in metres */
(function(root){
'use strict';
const A=root.RabAotd||require('./aotdfiles.js');
const D=root.RabDyn||require('../dynamix/files.js');
const {U16,I16,U32,text}=D;
const deg=(r,o)=>I16(r,o)+I16(r,o+2)/60;
function rows(get,n){const b=get(n);if(!b)return null;try{return A.table(b).rows;}catch(e){return null;}}
function read(get,rules){rules=rules||{};const G={warnings:[]};
  const need=n=>{const r=rows(get,n);if(!r)G.warnings.push(n+' was not found or could not be read.');return r||[];};
  const lst=get('shape.lst');G.shapes=lst?String.fromCharCode(...lst).replace(/\r/g,'').split('\n').map(s=>s.trim()).filter(Boolean):[];
  /* the vehicle preview's titles, by shape name (VEHICLE.LST, the menus' own) */
  const vl=get('vehicle.lst');G.titles={};if(vl)for(const a of A.articles(vl)){const L=(a.text||'').split('\n');G.titles[a.title.toLowerCase()]=(L[0]||a.title).trim();}
  const subNames=get('subtype.st#')?A.strings(get('subtype.st#')):['Type IIC','Type IID','Type VIIB','Type VIIC','Type VIIC/41','Type IXB','Type IXC/40'];
  /* ---- the torpedoes: TORPEDO.DAT, 40 bytes a type: u16 number ... u16 at 16 1 for an electric one (no trail), then three
     settings of (u16 knots, u16 metres, u16 0) at 18, u16 warhead (kg) at 36, u16 at 38 (reading: the arming run, m) */
  const TN=rules.torpedo_names||['T I','T II','T III','T IV','T V'];
  G.torpedoes=need('torpedo.dat').map((r,i)=>({id:'t'+(i+1),name:TN[i]||('T '+(i+1)),settings:[0,1,2].map(k=>({kn:U16(r,18+k*6),range:U16(r,20+k*6)})).filter((s,k,a)=>s.kn>0&&a.findIndex(q=>q.kn===s.kn&&q.range===s.range)===k).sort((a,b)=>a.kn-b.kn),
    wake:U16(r,16)===0,warhead:U16(r,36),arm:U16(r,38)||300,electric:U16(r,16)!==0,from:U16(r,10)}));   /* byte 10: the first part of the war it is issued in (game: SUBSIM.EXE 0x1D4B7) */
  /* ---- speeds: DSPEEDS (diesels), ESPEEDS (motors), SSPEEDS (the snorkel), 66 bytes a type: eleven orders of (i16 speed in
     hundredths of a knot, i16 fuel, i16 battery: the battery's change for that order (reading)) */
  const sp=n=>need(n).map(r=>{const o=[];for(let k=0;k<11;k++)o.push({kn:I16(r,k*6)/100,fuel:I16(r,k*6+2),battery:I16(r,k*6+4)});return o;});
  const DS=sp('dspeeds.dat'),ES=sp('espeeds.dat'),SS=sp('sspeeds.dat');
  /* ---- the boats: SUB.DAT, 76 bytes a type (docs/AOTD-FORMATS.md) */
  G.boats=need('sub.dat').map((r,i)=>{const t=b=>r[44+b],len=U16(r,6)/100,beam=U16(r,8)/100,ds=DS[i]||[],es=ES[i]||[];
    const surf=Math.max(0,...ds.map(s=>s.kn)),sub=Math.max(0,...es.map(s=>s.kn)),flank=Math.max(1,...es.map(s=>-s.battery));
    const shareOf=(L,top,k)=>L[k]&&top?L[k].kn/top:0;
    return {id:'b'+i,index:i,name:subNames[i]||('Type '+i),length:len,beam,draft:+(len*.0706).toFixed(2),   /* the draught: (ours) the Type VIIC's 4.74 m to her length */
      crush:U16(r,28)/100,test:Math.round(U16(r,28)/100*.85),fuel:U16(r,50),surfKn:surf,subKn:sub,
      /* the telegraph's orders as the tables have them (reading): 0 stop, 1 slow, 2 1/3, 3 2/3, 4 standard, 5 full, 6 the
         seventh (half again of 1/3), 7 to 10 astern */
      orders:{diesel:ds,electric:es,snorkel:SS[i]||[]},
      tele:{back:-(ds[8]?Math.abs(ds[8].kn)/surf:.28),stop:0,'1/3':shareOf(ds,surf,2),'2/3':shareOf(ds,surf,3),full:shareOf(ds,surf,4),flank:1},
      teleSub:{back:-(es[8]?Math.abs(es[8].kn)/sub:.28),stop:0,'1/3':shareOf(es,sub,2),'2/3':shareOf(es,sub,3),full:shareOf(es,sub,4),flank:1},
      /* hours the battery lasts at each speed (reading: the motors' battery figure taken against the flank speed's, which
         runs the battery flat in the published hour and a quarter of a Type VIIC) */
      endurance:es.slice(0,6).filter(s=>s.kn>=0).map(s=>[s.kn,s.battery<0?1.25*flank/-s.battery:120]).sort((a,b)=>a[0]-b[0]).filter((s,k,a)=>!k||s[0]>a[k-1][0]),
      tubes:{bow:t(0),bowReload:t(1),stern:t(2),sternReload:t(3),outFore:t(4),outAft:t(5)},shape:U16(r,58),snorkel:i===4||i===6,
      mastCm:U16(r,0x42),hullCm:U16(r,0x46)};});   /* (game: SUBSIM.EXE 0x37270 reads these two as the heights the escorts' radar sees: a raised mast, the boat surfaced) */
  for(const b of G.boats){if(!b.endurance.length||b.endurance[0][0]>0)b.endurance.unshift([0,110]);if(b.endurance.length<2)b.endurance.push([b.subKn||7,1.25]);}
  /* ---- the ships: MERCHANT.DAT (34 bytes), ESCORT.DAT (48), WARSHIP.DAT (39) */
  const title=n=>{const s=G.shapes[n]||'';return (G.titles[s]||s||'').replace(/\b\w+/g,w=>w[0]+w.slice(1).toLowerCase());};
  const MK=rules.merchant_classes||['freighter','tanker','troopship'];
  G.merchants=need('merchant.dat').map((r,i)=>({id:'m'+i,row:i,cls:MK[U16(r,0)]||'freighter',name:title(U16(r,4)),kind:'merchant',shape:U16(r,4),tons:U32(r,6),spread:U16(r,10),
    length:U16(r,12)/100,beam:U16(r,14)/100,draft:U16(r,16)/100,top:U16(r,18)/100,cruise:U16(r,18)/100*.75,turn:U16(r,12)/100*3,strength:U32(r,24),
    tough:Math.max(.4,U32(r,24)/50000),burns:U16(r,0)===1?1:.6,freeboard:Math.max(2,U16(r,16)/100*.7)}));
  const EK=rules.escort_classes||[null,'destroyer','frigate','corvette','sloop'];
  G.escorts=need('escort.dat').map((r,i)=>({id:'e'+i,row:i,cls:EK[U16(r,0)]||'destroyer',name:title(U16(r,6)),kind:'escort',shape:U16(r,6),tons:U16(r,10),
    length:U16(r,14)/100,beam:U16(r,16)/100,draft:U16(r,18)/100,top:U16(r,20)/100,cruise:Math.min(16,U16(r,20)/100*.5),turn:U16(r,14)/100*2.6,
    from:U16(r,8),launchers:U16(r,36),charges:U16(r,40),hedgehog:U16(r,42),asdicRange:U16(r,44),hearRange:U16(r,46),asdic:1,pattern:Math.max(3,Math.min(10,U16(r,36))),tough:.6,burns:.4,freeboard:4})).filter(e=>e.tons>0);
  const WK=rules.warship_classes||['light cruiser','heavy cruiser','battleship','aircraft carrier','patrol boat','escort carrier'];
  G.warships=need('warship.dat').map((r,i)=>({id:'w'+i,row:i,cls:WK[U16(r,0)]||'cruiser',clsN:U16(r,0),from:U16(r,8),until:U16(r,10),name:title(U16(r,6)),kind:'warship',shape:U16(r,6),
    length:U16(r,12)/100,beam:U16(r,14)/100,tons:U16(r,16),top:U16(r,20)/100,cruise:U16(r,20)/100*.6,draft:Math.max(2,U16(r,14)/100*.33),turn:U16(r,12)/100*3,tough:2+U16(r,16)/12000,burns:.5,freeboard:8}));
  /* ---- the aircraft: PLANE.DAT, 48 bytes */
  G.planes=need('plane.dat').map((r,i)=>({id:U16(r,0),name:title(U16(r,12)),shape:U16(r,12),kmh:U16(r,14),ceiling:U16(r,18),range:U16(r,22),charges:U16(r,40),rockets:U16(r,38),cannon:U16(r,36),homing:U16(r,42)}));   /* +0x2A the air-dropped homing torpedoes (0x8EE0 to +0x198, dropped at 0x40B03) */
  /* ---- the strategic map */
  const tb=n=>{const b=get(n);return b?b:null;};
  try{G.ports=A.ports(tb('sub_port.dat'));}catch(e){G.ports=[];G.warnings.push('SUB_PORT.DAT could not be read.');}
  try{G.airbases=A.airbases(tb('airbase.dat'));}catch(e){G.airbases=[];}
  try{G.grid=A.gridSquares(tb('grid.dat'));}catch(e){G.grid=[];}
  /* MERIPAR.DAT (the simulator's own projection, aotdfiles project) and DEPTHMAP.DAT (the sea's depth round the boat, seaDepth) */
  try{const m=tb('meripar.dat');G.meripar=m?A.meripar(m):null;if(G.meripar)A.useMeripar(G.meripar);}catch(e){G.meripar=null;}
  try{const d=tb('depthmap.dat');G.depthMap=d?A.depthMap(d):null;}catch(e){G.depthMap=null;G.warnings.push('DEPTHMAP.DAT could not be read.');}
  /* PATROLS.DAT: sixteen areas of four corners (degrees and minutes); VIIPATRL / IXPATROL: for each area eight weights,
     one for each part of the war (reading: shares of 1024) */
  G.patrols=need('patrols.dat').map((r,i)=>({id:i,corners:[0,1,2,3].map(k=>[deg(r,k*8),deg(r,k*8+4)])}));
  const wt=n=>need(n).map(r=>{const o=[];for(let k=0;k<8;k++)o.push(U16(r,k*2));return o;});
  G.weights={vii:wt('viipatrl.dat'),ix:wt('ixpatrol.dat')};
  /* ROUTE.DAT: u16 number, u16, u16 points, then points of degrees and minutes; CONGEN.DAT: from port, to port, the first and
     last part of the war it sails in, its route, at 16 1 for a slow convoy (game: 0x2CB46) */
  G.routes=new Map(need('route.dat').map(r=>{const n=U16(r,4),pts=[];for(let k=0;k<n&&10+k*8<=r.length;k++)pts.push([deg(r,6+k*8),deg(r,10+k*8)]);return [U16(r,0),pts];}));
  /* LOADOUT.DAT: 24 rows of 24 bytes (above) */
  G.loadout=need('loadout.dat').map(r=>Uint8Array.from(r));
  /* PORTLIST.DAT (36 bytes): u16 the port's number, then four places (degrees and minutes), the harbour first and the way out
     after it; PORTPAIR.DAT (8): u32 from, u32 to, the pairs that send convoys (the simulator's 0x2AAB8, 0x2C8FC) */
  G.portList=(()=>{try{return need('portlist.dat').map(r=>({id:U16(r,0),pts:[0,1,2,3].map(k=>[deg(r,4+k*8),deg(r,8+k*8)])}));}catch(e){return [];}})();
  G.portPairs=(()=>{try{return need('portpair.dat').map(r=>({from:I16(r,0),to:I16(r,4)}));}catch(e){return [];}})();
  G.convoyRules=need('congen.dat').map(r=>({from:I16(r,0),to:I16(r,4),first:I16(r,8),last:I16(r,10),route:I16(r,12),kind:I16(r,16)}));
  return G;}
/* the boat for sea/sub.js: the game's figures, and (ours) what the tables do not hold */
function boat(G,type,crew,rules){const B=G.boats[type]||G.boats[3]||G.boats[0];if(!B)return null;const c=[1.15,1,.88][crew|0]||1;   /* (ours) a green crew is slower to dive */
  return {name:B.name,length:B.length,beam:B.beam,draft:B.draft,surfKn:B.surfKn||17,subKn:B.subKn||7.5,fuel:B.fuel||100,range:{kn:10,nmi:8500*(B.fuel||113)/113.5},
    endurance:B.endurance,testDepth:B.test,crushDepth:B.crush,crashTime:30*c,tele:B.tele,teleSub:B.teleSub,turnDiameter:B.length*4.2,turnDiameterSub:B.length*4.5,
    crashDepth:(rules&&rules.crash_depth)||150,tubes:{bow:B.tubes.bow,stern:B.tubes.stern},torpedoes:B.tubes.bow+B.tubes.bowReload+B.tubes.stern+B.tubes.sternReload+B.tubes.outFore+B.tubes.outAft,gameType:type};}
function rng(seed){let s=(seed>>>0)||1;return ()=>{s=(Math.imul(s,0x41c64e6d)+0x3039)>>>0;return ((s>>>16)&0x7fff)/32768;};}   /* the menus' own throw (PS.EXE) */
/* the torpedoes a boat sails with: LOADOUT.DAT (game, followed in SIM/SUBSIM.EXE 0x1B71C): its row is the boat's class
   (SUBSIM 0x78030: 0 the IIs, 1 the VIIs, 2 the IXs) times eight, plus the part of the war; its 24 bytes are slots, in
   the order the ruleset's loadout_slots gives (bow tubes, stern tubes, bow reloads, stern reloads, outside fore and aft);
   0 an empty slot, else the torpedo's row in TORPEDO.DAT plus one. Without the table: steam T I and electric ones (ours) */
function loadout(G,type,period,rules){const B=G.boats[type],R=(rules&&rules.loadout)||{},cls=(R.boat_class||[0,0,1,1,1,2,2])[type]|0,row=G.loadout&&G.loadout[cls*8+Math.min(7,period|0)];
  const SL=R.slots||[['bow',4],['stern',2],['bowReload',6],['sternReload',2],['outFore',6],['outAft',4]],tn=k=>(G.torpedoes[k]||G.torpedoes[0]||{name:'T I'}).name;
  const tubes=[],stock={bow:{},stern:{}};let n=1;
  if(row){let at=0;const take=(kind,len)=>{const out=[];for(let k=0;k<len;k++){const v=row[at+k];if(v)out.push(tn(v-1));}at+=len;return out;};const got={};for(const [k,len] of SL)got[k]=take(k,len);
    for(const t of got.bow)tubes.push({n:n++,bow:true,load:t,reload:0});for(const t of got.stern)tubes.push({n:n++,bow:false,load:t,reload:0});
    for(const t of got.bowReload.concat(got.outFore))stock.bow[t]=(stock.bow[t]||0)+1;for(const t of got.sternReload.concat(got.outAft))stock.stern[t]=(stock.stern[t]||0)+1;
    if(tubes.length)return {tubes,stock};}
  const steam=tn(0),el=tn(period>=1?2:1);for(let k=0;k<B.tubes.bow;k++)tubes.push({n:n++,bow:true,load:k%2?el:steam,reload:0});for(let k=0;k<B.tubes.stern;k++)tubes.push({n:n++,bow:false,load:el,reload:0});
  const half=x=>[Math.ceil(x/2),Math.floor(x/2)];const [bs,be]=half(B.tubes.bowReload+B.tubes.outFore),[ss,se]=half(B.tubes.sternReload+B.tubes.outAft);
  stock.bow={[steam]:bs,[el]:be};stock.stern={[steam]:ss,[el]:se};if(steam===el){stock.bow={[steam]:bs+be};stock.stern={[steam]:ss+se};}
  return {tubes,stock};}
function torpTypes(G){const o={};for(const t of G.torpedoes)o[t.name]={id:t.id,name:t.name,settings:t.settings.length?t.settings:[{kn:30,range:5000}],wake:t.wake,warhead:t.warhead||280,arm:t.arm||300};return o;}
/* which escorts sail in each part of the war: ESCORT.DAT's byte 8, the first part of the war it is sent out in (game:
   SUBSIM.EXE 0x197A2 throws a row until one is in service and fast enough); warships by WARSHIP.DAT's bytes 8 and 10
   (game: 0x19A1C) */
function escortsFor(G,period){const L=G.escorts.filter(e=>(e.from|0)<=period);return L.length?L:G.escorts;}
function warshipsFor(G,period){const L=G.warships.filter(w=>(w.from|0)<=period&&period<=(w.until===undefined?7:w.until));return L.length?L:G.warships;}
/* a merchant's own tonnage (game: SUBSIM.EXE 0x2FC00): its row's tons, and up to its spread more; never under 2,000;
   three times in four put to a round thousand, a thousand under to two thousand over */
function merchantTons(m,R,Y){Y=Y||{};const r=()=>Math.floor(R()*32768),k=Y.round_to||1000;let t=(m.tons|0)+(m.spread?r()%m.spread:0);if(t<(Y.least||2000))t=Y.least||2000;if(r()%(Y.round_in||4))t=(Math.trunc(t/k)+(r()&3))*k-k;return t;}
/* a crew's quality (game: SUBSIM.EXE 0x19944, for the escorts' and the warships' crews): a throw of 0 to 1023 under 24 times
   the part of the war expert (2), under 48 times trained (1), else green (0); before the third part, or when asked (3), thrown */
function crewQuality(period,R,Y){Y=Y||{};const r=Math.floor(R()*32768)&1023;return period*(Y.expert_per_period||24)>r?2:period*(Y.trained_per_period||48)>r?1:0;}
/* air cover over a single mission's convoy (game: SUBSIM.EXE 0x2E004, 0x1A24E, 0x1A2B0, 0x1A3BC): AIR.ST#'s "yes" (the
   mission's byte at SIMIN +0x4F, 0) gives the convoy a carrier group (+0x2B): an escort carrier in service, one to four
   cruisers, and one to four escorts and one more, twice as many one time in two, 4.1 to 8.2 km off; it launches its
   aircraft when the convoy reports a contact (0x6AC4, 0x36538). "no": no carrier and no aircraft of its own */
function carrierGroup(G,period,R,Y){Y=Y||{};const cv=G.warships.filter(w=>w.cls==='escort carrier'&&(w.from|0)<=period&&period<=(w.until===undefined?7:w.until));if(!cv.length)return null;
  const pick=a=>a[Math.floor(R()*a.length)],cr=G.warships.filter(w=>(w.clsN===0||w.clsN===1)&&(w.from|0)<=period&&period<=(w.until===undefined?7:w.until));
  const big=Math.floor(R()*2)===0?2:1,nc=1+Math.floor(R()*4),ne=(1+Math.floor(R()*4)+1)*(big>1?2:1);
  const d=(Y.near_cm||409600)/100+Math.floor(R()*2048)*(Y.step_cm||200)/100,a=R()*Math.PI*2;
  return {carrier:pick(cv),cruisers:cr.length?Array.from({length:nc},()=>pick(cr)):[],escorts:Array.from({length:ne},()=>pick(escortsFor(G,period))),d,a};}
function mission(G,kind,ch,rules,seed){rules=rules||{};const R=rng(seed||1),pick=a=>a[Math.floor(R()*a.length)];ch=ch||{};
  const period=ch.period|0,type=ch.sub===undefined?3:ch.sub,crew=ch.crew|0,M=rules.mission||{};
  const hours=M.hours||[5.5,10,18.5,23],seas=M.weather_sea||[.2,.35,.5,.8];
  const o={mode:'patrol',seed:seed||1,hour:hours[ch.time|0],sea:seas[ch.weather|0],vis:[1,.8,.7,.45][ch.weather|0],boat:boat(G,type,crew,rules),torpedoes:torpTypes(G),
    reload:(M.reload_minutes||[12,9,7])[crew]*60,skill:[.35,.55,.75][Math.min(2,(ch.escort|0))]||.5,heading:Math.PI/2,dud:M.dud===undefined?.08:M.dud};
  Object.assign(o,loadout(G,type,period,rules));
  if(kind==='warship'){const W=warshipsFor(G,period).filter(w=>w.clsN===[0,2,3][ch.target|0]||(ch.target===0&&w.clsN===1));const t=W.length?pick(W):G.warships[0];
    const es=escortsFor(G,period),n=[2,3,4][ch.escort|0]||3,ships=[[t,{x:-9000,z:-6000,heading:Math.PI/2,kn:Math.min(t.top,18)*.8,name:t.name}]];
    for(let k=0;k<n;k++){const e=pick(es),a=k*TAU/n;ships.push([e,{x:-9000+Math.cos(a)*1800,z:-6000+Math.sin(a)*1800,heading:Math.PI/2,kn:Math.min(t.top,18)*.8,name:e.name}]);}
    o.ships=ships;o.screen=true;return o;}
  /* a training mission (ours: rulesets/aotd/training.yaml; the original ships the screen and the words, no set-up) */
  if(kind==='training'){const L=((rules.training||{}).lessons||[])[ch.lesson|0]||{};o.sea=L.sea===undefined?.15:L.sea;o.hour=L.hour===undefined?10:L.hour;o.heading=0;
    const m=G.merchants.slice().sort((a,b)=>a.tons-b.tons);o.ships=(L.ships||[]).map(q=>{const t=m[(q.merchant|0)%Math.max(1,m.length)];return [t,{x:q.x|0,z:q.z|0,heading:(q.course||0)*Math.PI/180,kn:q.kn||0,name:t.name}];}).filter(q=>q[0]);
    if(L.convoy){const es=escortsFor(G,period),mer=G.merchants.filter(q=>q.cls!=='troopship');o.convoy={cols:L.convoy.cols||2,rows:L.convoy.rows||3,mix:Array.from({length:(L.convoy.cols||2)*(L.convoy.rows||3)},()=>pick(mer)),kn:L.convoy.kn,
      escorts:Array.from({length:L.escorts|0},(x,k)=>{const t=pick(es);return {type:t,name:t.name,station:['ahead','astern','port','starboard'][k%4]};})};if(L.convoy.course!==undefined)o.convoy.course=L.convoy.course*Math.PI/180;
}
    if(!o.ships.length)delete o.ships;if(!o.ships&&!o.convoy){o.mode='free';o.ships=[];}o.lesson=L;return o;}
  /* a convoy encounter: sizes (ours: the program's numbers are not read yet) */
  const cols=[2,3,4][ch.convoy|0]||3,rowsN=[3,4,5][ch.convoy|0]||3,nEsc=[0,2,4,6][ch.escort===undefined?1:ch.escort|0];
  const es=escortsFor(G,period),mer=G.merchants.filter(m=>m.cls!=='troopship'||period>=3);
  const st=['ahead','port','starboard','astern','portbow','starboardbow'];
  o.convoy={cols,rows:rowsN,mix:Array.from({length:cols*rowsN},()=>pick(mer)),escorts:Array.from({length:nEsc},(x,k)=>({type:pick(es),station:st[k%st.length]}))};
  o.convoy.escorts.forEach(e=>{e.name=e.type.name;});
  o.carrierGroup=ch.air===0?carrierGroup(G,period,R,rules.air_cover):null;   /* AIR.ST#: yes, no */
  return o;}
const TAU=Math.PI*2;
/* a war patrol's area: weighted by the boat's kind and the part of the war (VIIPATRL.DAT for the Type VIIs and IIs,
   IXPATROL.DAT for the IXs: reading), then a grid square inside it */
function patrolArea(G,type,period,R){R=R||Math.random;const W=(type>=5?G.weights.ix:G.weights.vii)||[],ws=W.map(r=>r[period]||0),sum=ws.reduce((a,b)=>a+b,0);
  let k=0;if(sum>0){let t=R()*sum;for(k=0;k<ws.length;k++){t-=ws[k];if(t<0)break;}k=Math.min(k,ws.length-1);}else k=Math.floor(R()*G.patrols.length);
  const P=G.patrols[k]||{corners:[[50,-20],[50,-10],[45,-10],[45,-20]]},lat=P.corners.reduce((a,c)=>a+c[0],0)/4,lon=P.corners.reduce((a,c)=>a+c[1],0)/4;
  const inside=G.grid.filter(g=>{const la=(g.lat+g.lat2)/2,lo=(g.lon+g.lon2)/2;const las=P.corners.map(c=>c[0]),los=P.corners.map(c=>c[1]);return la<=Math.max(...las)&&la>=Math.min(...las)&&lo<=Math.max(...los)&&lo>=Math.min(...los);});
  const g=inside.length?inside[Math.floor(R()*inside.length)]:null;
  return {id:k,corners:P.corners,centre:g?[(g.lat+g.lat2)/2,(g.lon+g.lon2)/2]:[lat,lon],grid:g?g.name:null};}
function convoyOnRoute(G,period,R){R=R||Math.random;const L=G.convoyRules.filter(c=>period>=c.first&&period<=Math.max(c.first,c.last)&&G.routes.has(c.route));
  const c=L.length?L[Math.floor(R()*L.length)]:null;if(!c)return null;const pts=G.routes.get(c.route).slice();return {route:c.route,from:c.from,to:c.to,points:pts,slow:c.kind===1};}   /* CONGEN +0x10 is the slow convoy's mark (5 to 8 knots, 0x2CB46), not a reversal: the simulator sails a route backwards only when a PORTPAIR names its ports the other way round (0x2CC5B) */
function metres(lat0,lon0,lat,lon){const k=111320;return [(lon-lon0)*k*Math.cos(lat0*Math.PI/180),-(lat-lat0)*k];}
/* a historic mission's set-up from its own article (HISTORIC.LST's words: reading): the boat's type, the date where it
   gives one, where the convoy lies from the boat and its heading. -> {sub, date: [y, m, d] | null, bearing, course} (radians, or null) */
const MONTHS=['january','february','march','april','may','june','july','august','september','october','november','december'];
const DIRS={north:0,'north-east':45,northeast:45,east:90,'south-east':135,southeast:135,south:180,'south-west':225,southwest:225,west:270,'north-west':315,northwest:315};
function historic(text){const t=String(text||'').replace(/\s+/g,' '),lo=t.toLowerCase(),out={sub:null,date:null,bearing:null,course:null};
  const ty=/type ?(ii|vii|ix) ?([a-d])?(?: ?\/ ?(\d\d))?/i.exec(t);
  if(ty){const c=ty[1].toUpperCase(),l=(ty[2]||'').toUpperCase(),v=ty[3];out.sub=c==='II'?(l==='D'?1:0):c==='VII'?(l==='B'?2:v==='41'?4:3):(l==='B'?5:6);}
  const d=new RegExp('('+MONTHS.join('|')+') (\\d{1,2}), (19\\d\\d)','i').exec(t);if(d)out.date=[+d[3],MONTHS.indexOf(d[1].toLowerCase())+1,+d[2]];
  const D='(north-east|north-west|south-east|south-west|northeast|northwest|southeast|southwest|north|south|east|west)';
  const b=new RegExp('(?:due |nearly due |just )?'+D+' of (?:you|your)','i').exec(t)||new RegExp('to your '+D,'i').exec(t)||new RegExp('convoy.{0,40}?\\bis '+D+'\\b','i').exec(t);
  if(b)out.bearing=DIRS[b[1].toLowerCase()]*Math.PI/180;
  else{const s2=/set your course to (\d{1,3}) degrees/i.exec(t);if(s2)out.bearing=(+s2[1])*Math.PI/180;}   /* the course to steer to meet her */
  const c=/(?:heading|course of|headed)(?: of)?(?: about)? (\d{1,3}) degrees/i.exec(t);if(c)out.course=(+c[1])*Math.PI/180;
  else{const w=/heading (north|south|east|west)\b/i.exec(t);if(w)out.course=DIRS[w[1].toLowerCase()]*Math.PI/180;}
  return out;}
/* the bearing from one place to another, radians clockwise from north (great circle, as aotdbdu.js's) */
function bearing(la1,lo1,la2,lo2){const r=Math.PI/180,p1=la1*r,p2=la2*r,dl=(lo2-lo1)*r;return (Math.atan2(Math.sin(dl)*Math.cos(p2),Math.cos(p1)*Math.sin(p2)-Math.sin(p1)*Math.cos(p2)*Math.cos(dl))+2*Math.PI)%(2*Math.PI);}
const api={historic,bearing,read,boat,mission,merchantTons,crewQuality,carrierGroup,escortsFor,warshipsFor,loadout,torpTypes,patrolArea,convoyOnRoute,metres,rng};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAotdGame=api;
})(typeof window!=='undefined'?window:globalThis);
