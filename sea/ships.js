/* Rabblings Engine, shared by the submarine games: the surface ships, their way through the water, how they take a hit and how they sink, and the convoy
   that zig-zags with its escorts. Our own designs, with sizes, speeds and tonnages of the period's published kinds. Plain JS.

     RabDeepShips.TYPES        freighter, tanker, corvette (Flower class), destroyer: length, beam, draught (m), tons
                               (gross register tons for a merchant, displacement for a warship), top and cruising speed (kn),
                               turning radius (m), how many hits it takes (tough), and whether it burns readily
     RabDeepShips.ship(type, o) -> ship   o: {x, z, heading, kn, name, id}
       ship.steer(course, kn)  the course and speed it is ordered to make
       ship.step(dt, sea)      sea {W, t} as for the boat: it rides the waves (sea/ocean.js) and, hit, floods, lists, trims
                               by the bow or stern and goes down
       ship.hit(at, warhead, rule)   a torpedo's hit: at -1 (stern) .. 1 (bow); -> {fire, sinking}; rule (a game's own):
                               {sink: true} she goes down, {sink: false} she is hurt but stays afloat
       ship.state: x, z, heading, speed (m/s), flood 0..1, list, trim (radians, bow down positive), sunk 0..1 (how far
                   gone under), down (sinking past saving), gone (under), fires [{at, t}], oil (leaking), heave, pitch, roll
     RabDeepShips.convoy(o) -> convoy   o: {x, z, course, kn, cols, rows, mix: [type...], escorts: [{type, station}], seed}
       convoy.ships, convoy.merchants, convoy.escorts, convoy.leg (the zig-zag), convoy.step(dt, sea)
       The merchants sail in columns 900 m apart, 550 m between ships, and turn together on the zig-zag plan (legs of
       eight to fourteen minutes, up to 35 degrees off the base course); the escorts keep stations ahead, on the bows,
       on the beams and astern, unless sea/escort.js has them hunting. */
(function(root){
'use strict';
const KN=1852/3600,TAU=Math.PI*2,clamp=(v,a,b)=>v<a?a:v>b?b:v;
const TYPES={
  freighter:{name:'Freighter',why:'A cargo steamer of about 5,500 tons, five holds, one funnel',kind:'merchant',length:128,beam:17.4,draft:7.6,tons:5500,top:11,cruise:8,turn:380,tough:.9,burns:.6,freeboard:5.5},
  tanker:{name:'Tanker',why:'An oil tanker of about 8,200 tons, engines aft and the bridge amidships',kind:'merchant',length:146,beam:19.5,draft:8.6,tons:8200,top:12,cruise:9,turn:430,tough:1.6,burns:1,freeboard:3.6},
  corvette:{name:'Corvette',why:'A Flower-class corvette: 62.5 m, 940 tons, 16 knots, ASDIC and depth charges',kind:'escort',length:62.5,beam:10.1,draft:3.5,tons:940,top:16,cruise:12,turn:170,tough:.6,burns:.5,freeboard:4,asdic:1,charges:40,pattern:5},
  trawler:{name:'Armed trawler',why:'A trawler taken up for war: 50 m, 750 tons, 12 knots, ASDIC, a gun and a few depth charges',kind:'escort',length:49.8,beam:8.4,draft:4,tons:750,top:12,cruise:10,turn:150,tough:.5,burns:.5,freeboard:2.6,asdic:1,charges:24,pattern:3},
  destroyer:{name:'Destroyer',why:'A fleet destroyer: 98 m, 1,350 tons, 35 knots, ASDIC and depth charges',kind:'escort',length:98.5,beam:9.8,draft:3.8,tons:1350,top:35,cruise:16,turn:290,tough:.6,burns:.4,freeboard:4.2,asdic:1,charges:30,pattern:5}};
const NAMES=['Ashcombe','Bellmoor','Corrin Bay','Dunmere','Elverly','Farrowdale','Glenhallow','Harbury','Isleworth Star','Kestrel Moor','Larkspur','Merrion','Northcape Lass','Oakhollow','Penwith','Queensferry Rose','Ravenglass','Saltcote','Thornaby','Wexcombe'];
const ESC_NAMES=['Hedgewort','Fernbell','Saltmarrow','Larkwort','Brackenrose','Mosswort','Thistlecomb'],DD_NAMES=['Stormcrow','Fellstrider','Ravenmoor','Galeborn'];   /* made up: no real ship's name */
function rng(seed){let s=(Math.imul((seed>>>0)^0x9e3779b9,0x85ebca6b)^((seed>>>0)>>>13))>>>0||3;for(let i=0;i<4;i++){s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;}return ()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};}
const angDiff=(a,b)=>{let d=(a-b)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;return d;};
let NEXT=1;
/* a type is one of TYPES by name, or a game's own figures in the same shape ({name, kind, length, beam, draft, tons, top,
   cruise, turn, tough, burns, freeboard, and for an escort asdic, charges, pattern}): Aces of the Deep's come from its tables */
function ship(type,o={}){const T=type&&typeof type==='object'?Object.assign({},TYPES[type.kind==='escort'?'corvette':'freighter'],type):TYPES[type]||TYPES.freighter,R=rng(o.seed||NEXT*977);if(type&&typeof type==='object')type=T.id||T.name;
  const s={id:o.id||('s'+(NEXT++)),type,spec:T,name:o.name||T.name,kind:T.kind,length:T.length,beam:T.beam,draft:T.draft,tons:T.tons,
    x:o.x||0,z:o.z||0,heading:o.heading||0,speed:(o.kn||0)*KN,course:o.heading||0,want:(o.kn||0)*KN,rudder:0,
    flood:0,floodRate:0,list:0,trim:0,listDir:R()<.5?-1:1,end:0,sunk:0,down:false,gone:false,fires:[],oil:0,hits:0,heave:0,pitch:0,roll:0,extraDraft:0,R,time:0,
    steer(course,kn){s.course=((course%TAU)+TAU)%TAU;if(kn!==undefined)s.want=clamp(kn,0,T.top)*KN;return s;},
    hit(at,warhead,rule){s.hits++;const k=(warhead||280)/280,big=Math.pow(s.tons/5000,.35);
      s.harm=(s.harm||0)+k*(.75+.65*R())/(T.tough*big);s.floodRate=1/(200*big);s.end=s.end===0?Math.sign(at||.01):s.end;if(Math.abs(at)>.15)s.end=Math.sign(at);
      const fire=R()<T.burns*(s.hits>1?1.3:1);if(fire)s.fires.push({at:clamp(at,-.8,.8),t:0});s.oil=Math.max(s.oil,T.burns>.9?1:.5);
      if(T.kind==='escort'&&R()<.5){s.floodRate*=2.5;s.harm=Math.max(s.harm,1);}   /* a small ship's back is broken */
      if(rule&&rule.sink===true){s.harm=Math.max(s.harm,1);s.floodRate=Math.max(s.floodRate,1/(160*big));}else if(rule&&rule.sink===false)s.harm=Math.min(s.harm,.9);
      return {fire,sinking:s.harm>=1};},
    step(dt,sea){if(s.gone)return s;s.time+=dt;
      /* flooding: she slows, settles, lists and trims to the end that was hit; past saving, she goes down */
      if(s.floodRate>0&&!s.down){const to=s.harm>=1?1:s.harm*.85;if(s.flood<to)s.flood=Math.min(to,s.flood+s.floodRate*dt*(s.harm>=1?1:.6));if(s.flood>=1)s.down=true;}   /* hurt less than her reserve of buoyancy, she settles and stays afloat */
      if(s.flood>.25)s.want=Math.min(s.want,Math.max(0,(1-s.flood*1.6))*T.cruise*KN);
      if(s.down){s.sunk=Math.min(1,s.sunk+dt/(70+s.length*.4));s.want=0;if(s.sunk>=1)s.gone=true;}
      const lst=s.listDir*(s.flood*.14+s.sunk*s.sunk*.5),trm=s.end*(s.flood*.05+Math.pow(s.sunk,1.6)*.42);
      s.list+=(lst-s.list)*(1-Math.exp(-dt/20));s.trim+=(trm-s.trim)*(1-Math.exp(-dt/15));
      s.extraDraft=s.flood*T.freeboard*.6+s.sunk*(s.length*.5*Math.sin(Math.abs(s.trim))+T.draft+T.freeboard+12);
      for(const f of s.fires)f.t+=dt;if(s.sunk>.7)s.fires.length=0;
      /* the helm and the engine */
      s.speed+=(s.want-s.speed)*(1-Math.exp(-dt/(s.kind==='escort'?25:70)));
      const e=angDiff(s.course,s.heading);s.rudder+=clamp(clamp(e*3,-1,1)-s.rudder,-dt*.2,dt*.2);
      s.heading=((s.heading+s.speed/T.turn*s.rudder*dt)%TAU+TAU)%TAU;
      s.x+=Math.sin(s.heading)*s.speed*dt;s.z-=Math.cos(s.heading)*s.speed*dt;
      if(sea&&sea.W&&sea.W.length&&root.RabOcean){if(!s._r)s._r=root.RabOcean.rider({length:s.length,beam:s.beam});const r=s._r.step(sea.W,sea.t,dt,s.x,s.z,s.heading);s.heave=r.heave;s.pitch=r.pitch;s.roll=r.roll;}
      return s;}};
  return s;}
/* the zig-zag: legs of 8 to 14 minutes, each so many degrees off the base course */
const ZIG=[0,-25,10,35,-15,20,-35,5,25,-10];
function convoy(o={}){const R=rng(o.seed||11),cols=o.cols||3,rows=o.rows||3,kn=o.kn||7.5,base=o.course||Math.PI/2,mix=o.mix||['freighter','freighter','tanker'];
  const C={x:o.x||0,z:o.z||0,base,kn,course:base,ships:[],merchants:[],escorts:[],leg:0,legT:0,legLen:(8+R()*6)*60,zig:o.zig!==false,hitAlarm:0,time:0};
  const fx=Math.sin(base),fz=-Math.cos(base),rx=Math.cos(base),rz=Math.sin(base);
  const slot=(across,along)=>[C.x+rx*across+fx*along,C.z+rz*across+fz*along];
  const names=o.names||NAMES;let ni=Math.floor(R()*names.length);
  /* o.layout: a game's own merchants, each {type, across, along} (metres off the convoy's centre, across to starboard, along ahead) */
  if(o.layout)for(const L of o.layout){const [x,z]=slot(L.across,L.along);const s=ship(L.type,{x,z,heading:base,kn,name:L.name||names[ni++%names.length],seed:R()*1e9});s.slot={across:L.across,along:L.along};C.ships.push(s);C.merchants.push(s);}
  else for(let c=0;c<cols;c++)for(let r=0;r<rows;r++){const type=mix[(c*rows+r+Math.floor(R()*2))%mix.length],across=(c-(cols-1)/2)*900,along=-r*550,[x,z]=slot(across,along);
    const s=ship(type,{x,z,heading:base,kn,name:names[ni++%names.length],seed:R()*1e9});s.slot={across,along};C.ships.push(s);C.merchants.push(s);}
  if(o.spacing){}   /* (the columns and rows are 900 m and 550 m apart whatever the game) */
  const width=(cols-1)*450,len=(rows-1)*550,ST={ahead:[0,2600],port:[-width-2200,-len*.3],starboard:[width+2200,-len*.3],portbow:[-width-1600,1500],starboardbow:[width+1600,1500],astern:[0,-len-2200]};
  let ei=0,di=0;for(const e of (o.escorts||[{type:'destroyer',station:'ahead'},{type:'corvette',station:'port'},{type:'corvette',station:'starboard'},{type:'trawler',station:'astern'}])){
    const st=e.across!==undefined?[e.across,e.along]:ST[e.station]||ST.ahead,[x,z]=slot(st[0],st[1]);   /* e.across, e.along: a game's own place for her */const s=ship(e.type,{x,z,heading:base,kn,name:e.name?e.name:e.type==='destroyer'?DD_NAMES[di++%DD_NAMES.length]:e.type==='trawler'?['Kittiwake Bay','Dunlin Ness','Greyskerry'][ei++%3]:ESC_NAMES[ei++%ESC_NAMES.length],seed:R()*1e9});
    s.slot={across:st[0],along:st[1]};s.station=e.station;s.ai={mode:'station',t:0};C.ships.push(s);C.escorts.push(s);}
  /* where a ship's place in the convoy is now: the formation keeps its shape as all turn together */
  C.place=s=>slot(s.slot.across,s.slot.along);
  C.step=(dt,sea)=>{C.time+=dt;C.legT+=dt;if(C.zig&&C.legT>=C.legLen){C.legT=0;C.leg=(C.leg+1)%ZIG.length;C.legLen=(8+R()*6)*60;}
    C.hitAlarm=Math.max(0,C.hitAlarm-dt);const speed=(C.kn+(C.hitAlarm>0?1.5:0))*KN;
    C.course=base+(C.zig?ZIG[C.leg]*Math.PI/180:0);C.x+=Math.sin(C.course)*speed*dt;C.z-=Math.cos(C.course)*speed*dt;
    for(const s of C.merchants){if(s.flood>.25||s.gone)continue;const [px,pz]=C.place(s),dx=px-s.x,dz=pz-s.z,along=dx*Math.sin(C.course)-dz*Math.cos(C.course),across=dx*Math.cos(C.course)+dz*Math.sin(C.course);
      s.steer(C.course+clamp(across/600,-.5,.5),clamp(C.kn+(C.hitAlarm>0?1.5:0)+along/250,0,s.spec.top));}
    /* C.weave {m, s}: a game's own sweep of the escorts across their stations, so many metres each way over so many seconds */
    for(const s of C.escorts){if(s.ai&&s.ai.mode!=='station'||s.flood>.25||s.gone)continue;let [px,pz]=C.place(s);
      if(C.weave&&C.weave.m>0){const w=C.weave.m*Math.sin(C.time/(C.weave.s||600)*Math.PI*2+s.length);px+=Math.cos(C.course)*w;pz+=Math.sin(C.course)*w;}
      const dx=px-s.x,dz=pz-s.z,d=Math.hypot(dx,dz);
      if(d>500)s.steer(Math.atan2(dx,-dz),clamp(C.kn+d/150,0,Math.min(s.spec.top,18)));
      else{const along=dx*Math.sin(C.course)-dz*Math.cos(C.course),across=dx*Math.cos(C.course)+dz*Math.sin(C.course);s.steer(C.course+clamp(across/300,-.6,.6)+Math.sin(C.time/90+s.length)*.25,clamp(C.kn+along/120+1,0,s.spec.top));}}
    for(const s of C.ships)s.step(dt,sea);};
  return C;}
const api={TYPES,KN,ship,convoy,ZIG,NAMES,angDiff};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabSeaShips=root.RabDeepShips=api;
})(typeof window!=='undefined'?window:globalThis);
