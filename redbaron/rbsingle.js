/* Rabblings Engine: Red Baron 3D, the game's single missions (the Single folder: NAME.DSC, NAME.MIS, NAME.DAT), read and
   written as the program reads and writes them (Baron.exe 2.1.0.24; redbaron/FORMATS.md, "Single missions"). Our own code.

     RabRBSingle.dat(bytes)    the pilot file: {flag, day (Julian), ms (time of day), map, pilot, squadrons, divisions, extras}
     RabRBSingle.mis(bytes)    the flights: {player: {flight, position}, flights: [{id, squadron, role, type, start (ms), count,
                               planes, pilots, paint, waypoints, target, escort}]}
     RabRBSingle.dsc(bytes)    the description: {text, kind, squadron, name} (RabRBCampaign.single)
     RabRBSingle.read({dat, mis, dsc})  all three, with a few checks: {dat, mis, dsc, problems}
     RabRBSingle.playerFlight(mis)      the player's flight
     RabRBSingle.write(m)      -> {dat, mis, dsc} bytes, from what read gives (or our builder's own, made by RabRBSingle.make)
     RabRBSingle.make(o)       a mission of the game's form from plain parts
     RabRBSingle.fromAir(o)    a mission flown here (our builder's) as the game would keep it: its flights and their routes
     RabRBSingle.place(id, divisions)  what a waypoint's place number names: {division: i} or {landmark: i}
     RabRBSingle.pilot(id, {pilots, extras, side, nation})  who flies a seat: {kind: 'player' | 'ace' | 'generic' | 'squadron', ...}
     RabRBSingle.at(flight, ms) where a flight is at a time of day along its route: {x, y, alt (map units), leg, wait, ahead}
     RabRBSingle.ACTIONS, FORMATIONS  the numbers the program shows with briefstr.dat 600 + action and 500 + formation
     RabRBSingle.UNIT                  map units to the foot (the program shows a height as units x 0.125 feet)

   Every position is in the map's own units (8 to the foot, the same as the maps and the shapes), x east and y north from
   the map's south west corner; heights are above the sea. Nothing of the game is kept in the repository. */
(function(root){
'use strict';
const C=root.RabRBCampaign||(typeof require!=='undefined'?require('./rbcampaign.js'):null);
const UNIT=8;   /* units to the foot: the program writes heights as units x 0.125 feet (0x452cc0); 26.2 to the metre */
/* waypoint actions (briefstr.dat 600 + action) and formations (500 + formation): the program's own numbers */
const ACTIONS={0:'ingress',1:'egress',2:'escort',3:'attack',4:'patrol',5:'defend balloons',6:'patrol front',7:'defend infantry',8:'support attack',9:'loiter',10:'rendezvous',11:'takeoff',12:'land',13:'reconnaissance',14:'navigate'};
const FORMATIONS=['echelon right','echelon left','vee','diamond','wedge','delta','vic','javelin','javelin 2','in trail','wall','strafe','stinger','fluid 4','escort','escort 2','vic stack up'];
const PLAYER=191;   /* a seat's pilot number: 191 the pilot of the .DAT (the player), 191 + n an ace of PILOTS.DAT or a pilot of the .DAT's list */
const SEATS=12,FLIGHT=0xd8,WAYPOINT=0x2e;
const asB=b=>b instanceof Uint8Array?new Uint8Array(b.buffer,b.byteOffset,b.byteLength):new Uint8Array(b);   /* a plain array (a node Buffer's slice would share its pool) */
function reader(bytes){const b=asB(bytes),v=new DataView(b.buffer,b.byteOffset,b.byteLength);let o=0;
  const need=n=>{if(o+n>b.length)throw new Error('The file ends too soon (at byte '+o+').');};
  return {b,get o(){return o;},set o(x){o=x;},left:()=>b.length-o,
    u8(){need(1);return b[o++];},u32(){need(4);const x=v.getUint32(o,true);o+=4;return x;},i32(){need(4);const x=v.getInt32(o,true);o+=4;return x;},f32(){need(4);const x=v.getFloat32(o,true);o+=4;return x;},
    raw(n){need(n);const x=b.slice(o,o+n);o+=n;return x;}};}
function writer(){let a=new Uint8Array(1024),n=0;const room=k=>{if(n+k<=a.length)return;const c=new Uint8Array(Math.max(a.length*2,n+k));c.set(a);a=c;};
  const v=()=>new DataView(a.buffer);
  return {u8(x){room(1);a[n++]=x&255;},u32(x){room(4);v().setUint32(n,x>>>0,true);n+=4;},i32(x){room(4);v().setInt32(n,x|0,true);n+=4;},f32(x){room(4);v().setFloat32(n,x,true);n+=4;},
    raw(x){room(x.length);a.set(x,n);n+=x.length;},done:()=>a.slice(0,n)};}
const name=(b,o,len)=>{let s='';for(let i=o;i<o+len&&b[i]&&b[i]!==42;i++)s+=String.fromCharCode(b[i]);return s.trim();};
const padded=(s,len)=>{const out=new Uint8Array(len).fill(42);for(let i=0;i<Math.min(s.length,len-1);i++)out[i]=s.charCodeAt(i)&255;return out;};

/* ---------- a pilot's record (0x4e69b0 reads it, 0x4e6b40 writes it) ----------
   79 bytes as PILOTS.DAT keeps an ace: u32 his number (the seat number less 191), u32 (0x4e6d70 keeps whether it is 0), u32
   nation, five u32 skills (100,000 is the most), surname 26 and first names 21 bytes padded with '*'. Then u32 kind (+0xe8),
   u32 the day he enlisted, three 13-byte strings (not used by us), u32 squadron, u8 rank, u32 hours, the victories (u32 count,
   each u32 month, day, year and the plane), the medals (the same, with the medal), float, u32, float (fame), i32 points,
   u32 victories when medals were last looked at, i32 conduct, u32, u8 status. A generic pilot made in the mission planner
   has the level's word for a surname (Novice to Elite), 'Generic' for first names and rank 6 (0x4537e0). */
function pilotRec(r){const p={};p.no=r.u32();p.flag=r.u32();p.nation=r.u32();p.skills=[r.u32(),r.u32(),r.u32(),r.u32(),r.u32()];
  const nm=r.raw(47);p.surname=name(nm,0,26);p.first=name(nm,26,21);p.name=(p.first+' '+p.surname).trim();
  p.kind=r.u32();p.enlisted=r.u32();p.strings=r.raw(39);p.squadron=r.u32();p.rank=r.u8();p.hours=r.u32();
  const list=()=>{const n=r.u32();if(n>500)throw new Error('A pilot\'s list is too long ('+n+').');const l=[];for(let i=0;i<n;i++)l.push([r.u32(),r.u32(),r.u32(),r.u32()]);return l;};
  p.victories=list();p.medals=list();p.f0=r.f32();p.u1=r.u32();p.fame=r.f32();p.points=r.i32();p.last=r.u32();p.conduct=r.i32();p.u2=r.u32();p.status=r.u8();
  p.generic=p.first==='Generic';return p;}
function putPilot(w,p){w.u32(p.no|0);w.u32(p.flag|0);w.u32(p.nation|0);for(let i=0;i<5;i++)w.u32((p.skills&&p.skills[i])|0);
  w.raw(padded(p.surname||'',26));w.raw(padded(p.first||'',21));w.u32(p.kind|0);w.u32(p.enlisted|0);w.raw(p.strings&&p.strings.length===39?p.strings:new Uint8Array(39));
  w.u32(p.squadron|0);w.u8(p.rank|0);w.u32(p.hours|0);for(const l of [p.victories||[],p.medals||[]]){w.u32(l.length);for(const e of l)for(let i=0;i<4;i++)w.u32(e[i]|0);}
  w.f32(p.f0||0);w.u32(p.u1|0);w.f32(p.fame||0);w.i32(p.points|0);w.u32(p.last|0);w.i32(p.conduct|0);w.u32(p.u2|0);w.u8(p.status==null?1:p.status);}
/* does a pilot's record begin here? (for finding the .DAT's list of pilots after the divisions' unit records, below) */
function looksPilot(b,o){if(o+4+79>b.length)return false;const v=new DataView(b.buffer,b.byteOffset,b.byteLength),U=k=>v.getUint32(o+k,true);
  if(U(0)>4000||U(4)>1||U(8)>3)return false;for(let i=0;i<5;i++)if(U(12+i*4)>100000)return false;
  const ok=(s,len)=>{let i=0;while(i<len&&b[s+i]>=32&&b[s+i]<127&&b[s+i]!==42)i++;if(i===0)return false;while(i<len&&b[s+i]===42)i++;return i>=len-1;};
  return ok(o+32,26)&&ok(o+58,21);}

/* ---------- the .DAT (0x4efa70 writes it, 0x4efaf0 reads it) ----------
   u8 whether the rest follows (1), the day (u32 Julian day, u32 milliseconds of the day), the player's pilot record, u32 the
   map (0 the Marne .. 3 Alsace; the program then reads LNDMRKSn.DAT and BRIGADEn.DAT), u8 (0x52a6d0: whether squadrons with
   no aerodrome on this map are kept), the divisions that differ from BRIGADEn.DAT (u32 count; each u32 its number, u8, u8,
   u8, u32 a time of day; when the first u8 is set, a u8 and, when that is set, a record for each of the division's units, two
   u32 and a u8 each and more after it when that is set: 0x4c2170, 0x4ef710, not followed further), then u32 count and the
   pilots the mission names who are not aces of PILOTS.DAT (generic pilots of a chosen level, with their skills). The program
   opens the file to write without cutting it short, so an older, longer save can leave bytes after the end: they are not read. */
function dat(bytes){const r=reader(bytes),d={flag:r.u8(),day:r.u32(),ms:r.u32()};d.pilot=pilotRec(r);d.divisions=[];d.extras=[];
  if(!d.flag)return d;d.map=r.u32();d.keep=r.u8();const nd=r.u32();if(nd>400)throw new Error('Too many divisions ('+nd+').');d.divisionCount=nd;
  let units=false;for(let i=0;i<nd;i++){const v={id:r.u32(),a:r.u8(),b:r.u8(),c:r.u8(),ms:r.u32()};d.divisions.push(v);if(v.a){v.units=r.u8();if(v.units){units=true;break;}}}
  /* a division's unit records hang on its layout, which is not to hand here: the pilots' list is found where it begins */
  if(units){const from=r.o;let at=-1;for(let o=from;o+4<=r.b.length;o++){const n=new DataView(r.b.buffer,r.b.byteOffset).getUint32(o,true);if(n>=1&&n<=64&&looksPilot(r.b,o+4)){at=o;break;}}
    d.unitBytes=r.b.slice(from,at<0?r.b.length:at);if(at<0){d.listInUnits=true;d.end=r.b.length;return d;}r.o=at;}
  const np=r.u32();if(np>64)throw new Error('Too many pilots ('+np+').');for(let i=0;i<np;i++)d.extras.push(pilotRec(r));d.end=r.o;return d;}

/* ---------- the .MIS (0x43d890 writes it, 0x43db50 reads it) ----------
   8 bytes (a day and time, 0 in single missions), u32 the player's flight (its number), u8 his seat in it (0 the leader),
   u32 how many flights; each flight 216 bytes as the program keeps it in memory (its own pointers left in), then u32 the
   escorted flight's number when its pointer at 0xcc is set, its waypoints (as many as the count at 0xc0, at most 30, 46
   bytes each), i32 the target waypoint's place, twelve i32 planes (-1 none), twelve i32 pilots (-1 none, -2 one of the
   squadron's own, else a pilot number) and twelve paint records (i32 -1, or i32 then three bytes). The flight's bytes:
   0 its number, 4 the squadron (SQUADRON.DAT), 8 the squadron's role (0 bomber, 1 fighter, 3 bomber and recon: as each
   squadron's), 0x14 the mission type (briefstr.dat 300 + type), 0x18 the time it sets out (ms of the day), 0x1c how many
   planes; 0xb4 the target's kind for the boards, 0xbc (float) how far they say it is, in map units: a
   quarter over the straight line from the first waypoint in every one of the game's missions; 0xc, 0x10, 0xb0, 0xb8 the mission generator's own (0x43b2ab sets them from its templates; not used here).
   A waypoint's bytes: 0 its place (a division of BRIGADEn.DAT below their count, else a landmark: that count + its index
   in LNDMRKSn.DAT), 0xc x and 0x10 y (map units), 0x14 the ground's height there, 0x18 the time it is reached (ms of the day),
   0x1c the height to fly at (above the sea), 0x20 to 0x23 four bytes (0x20 'at' or 'to' the height, 0x21 whether to show the
   height above the ground too, 0x22 the formation on the way, 0x23 the leg: 0 out, 1 back, 0xe the start), 0x28 the
   formation at the waypoint, 0x29 the action, 0x2a how long the action lasts (ms; patrols and loitering). */
function mis(bytes){const r=reader(bytes),m={stamp:r.raw(8)};m.player={flight:r.u32(),position:r.u8()};const n=r.u32();if(n>32)throw new Error('Too many flights ('+n+').');m.flights=[];
  for(let k=0;k<n;k++){const raw=r.raw(FLIGHT),v=new DataView(raw.buffer),U=o=>v.getUint32(o,true);
    const f={raw,id:U(0),squadron:U(4),role:U(8),type:U(0x14),start:U(0x18),count:U(0x1c),waypoints:[],planes:[],pilots:[],paint:[]};
    f.targetKind=U(0xb4);f.reach=v.getFloat32(0xbc,true);   /* (certain) what the boards call the target (briefstr.dat 400 + kind) and how far they say it is, in map units */
    const nw=U(0xc0);if(nw>30)throw new Error('A flight has too many waypoints ('+nw+').');
    f.escort=U(0xcc)?r.i32():null;
    for(let i=0;i<nw;i++){const w=r.raw(WAYPOINT),q=new DataView(w.buffer),I=o=>q.getInt32(o,true);
      f.waypoints.push({raw:w,place:q.getUint32(0,true),x:I(0xc),y:I(0x10),ground:I(0x14),ms:q.getUint32(0x18,true),alt:I(0x1c),at:w[0x20],agl:w[0x21],enroute:w[0x22],leg:w[0x23],formation:w[0x28],action:w[0x29],hold:q.getUint32(0x2a,true)});}
    f.target=r.i32();for(let i=0;i<SEATS;i++)f.planes.push(r.i32());for(let i=0;i<SEATS;i++)f.pilots.push(r.i32());
    for(let i=0;i<SEATS;i++){const x=r.i32();f.paint.push(x>-1?Array.from(r.raw(3)):null);}
    f.planes=f.planes.slice(0,f.count);f.seats=f.pilots.slice(0,f.count);m.flights.push(f);}
  m.end=r.o;return m;}
function dsc(bytes){return C.single(bytes);}
/* the player's flight: the last of that number (the reader keeps the last flight whose number matches, 0x43dee5; two flights
   can share a number) */
function playerFlight(m){let f=null;for(const g of m.flights)if(g.id===m.player.flight)f=g;return f;}

/* (game, 0x452430, 0x46216f, 0x4bb000) the distance the boards give: whole miles, cut, and kilometres cut again from those */
const OVER=1.25;
function shown(units,km){const m=Math.floor(units/42240);return km?Math.floor(m*1.609):m;}
function away(f,km){const W=f.waypoints,t=W.find(w=>w.place===f.target)||W[1]||W[0];return shown(f.reach>0?f.reach:OVER*Math.hypot(t.x-W[0].x,t.y-W[0].y),km);}

/* ---------- writing ---------- */
function writeDat(d){const w=writer();w.u8(1);w.u32(d.day|0);w.u32(d.ms|0);putPilot(w,d.pilot||{});w.u32(d.map|0);w.u8(d.keep==null?1:d.keep);
  const dv=d.divisions||[];w.u32(d.divisionCount!=null?d.divisionCount:dv.length);for(const v of dv){w.u32(v.id|0);w.u8(v.a|0);w.u8(v.b|0);w.u8(v.c|0);w.u32(v.ms|0);if(v.a){w.u8(v.units|0);}}
  if(d.unitBytes)w.raw(d.unitBytes);if(d.listInUnits)return w.done();const ex=d.extras||[];w.u32(ex.length);for(const p of ex)putPilot(w,p);return w.done();}
function writeMis(m){const w=writer();w.raw(m.stamp&&m.stamp.length===8?m.stamp:new Uint8Array(8));w.u32(m.player.flight|0);w.u8(m.player.position|0);w.u32(m.flights.length);
  for(const f of m.flights){const raw=new Uint8Array(FLIGHT);if(f.raw&&f.raw.length===FLIGHT)raw.set(f.raw);const v=new DataView(raw.buffer);
    v.setUint32(0,f.id|0,true);v.setUint32(4,f.squadron|0,true);v.setUint32(8,f.role|0,true);v.setUint32(0x14,f.type|0,true);v.setUint32(0x18,f.start>>>0,true);v.setUint32(0x1c,f.count|0,true);
    v.setUint32(0xc0,f.waypoints.length,true);v.setUint32(0xcc,f.escort!=null?(v.getUint32(0xcc,true)||1):0,true);   /* the reader only asks whether the pointer is set */
    w.raw(raw);if(f.escort!=null)w.i32(f.escort);
    for(const p of f.waypoints){const b=new Uint8Array(WAYPOINT);if(p.raw&&p.raw.length===WAYPOINT)b.set(p.raw);const q=new DataView(b.buffer);
      q.setUint32(0,p.place|0,true);q.setInt32(0xc,Math.round(p.x),true);q.setInt32(0x10,Math.round(p.y),true);q.setInt32(0x14,Math.round(p.ground||0),true);q.setUint32(0x18,p.ms>>>0,true);q.setInt32(0x1c,Math.round(p.alt),true);
      b[0x20]=p.at==null?1:p.at;b[0x21]=p.agl==null?1:p.agl;b[0x22]=p.enroute|0;b[0x23]=p.leg|0;b[0x28]=p.formation|0;b[0x29]=p.action|0;q.setUint32(0x2a,p.hold>>>0,true);w.raw(b);}
    w.i32(f.target);const seat=(l,i)=>i<l.length?l[i]:-1;
    for(let i=0;i<SEATS;i++)w.i32(i<f.count?seat(f.planes,i):-1);
    const pl=f.seats||f.pilots||[];for(let i=0;i<SEATS;i++)w.i32(i<f.count?(pl[i]==null?-2:pl[i]):-1);
    for(let i=0;i<SEATS;i++){const p=f.paint&&f.paint[i];if(i<f.count&&p){w.i32(1);w.raw(Uint8Array.from(p));}else w.i32(-1);}}
  return w.done();}
function writeDsc(s){const b=new Uint8Array(152),v=new DataView(b.buffer),t=String(s.text||'').slice(0,127);for(let i=0;i<t.length;i++)b[i]=t.charCodeAt(i)&255;
  v.setUint32(128,s.kind|0,true);v.setUint32(132,s.squadron|0,true);const n=String(s.name||'').slice(0,15);for(let i=0;i<n.length;i++)b[136+i]=n.charCodeAt(i)&255;return b;}
function write(m){return {dat:writeDat(m.dat),mis:writeMis(m.mis),dsc:writeDsc(m.dsc)};}

/* ---------- reading the three together, with the checks a mission must pass to fly ---------- */
function read(files){const out={problems:[]};const tryit=(k,f)=>{if(!files[k]){out.problems.push('The mission\'s .'+k.toUpperCase()+' file is missing.');return null;}try{return f(files[k]);}catch(e){out.problems.push('The .'+k.toUpperCase()+' file could not be read: '+e.message);return null;}};
  out.dat=tryit('dat',dat);out.mis=tryit('mis',mis);out.dsc=tryit('dsc',dsc);
  const M=out.mis;if(M){const me=playerFlight(M);if(!me)out.problems.push('The mission names no flight of the player\'s.');
    else{if(M.player.position>=me.count)out.problems.push('The player\'s seat is not in his flight.');if(!me.waypoints.length)out.problems.push('The player\'s flight has no waypoints.');}
    for(const f of M.flights){if(!f.count||!f.waypoints.length)out.problems.push('Flight '+f.id+' has no planes or no waypoints.');if(f.escort!=null&&!M.flights.some(g=>g.id===f.escort))out.problems.push('Flight '+f.id+' escorts a flight that is not there.');}}
  if(out.dat&&out.dat.map==null)out.problems.push('The .DAT does not say which map.');
  return out;}

/* what a place number names: the divisions of BRIGADEn.DAT come first, then the landmarks of LNDMRKSn.DAT */
function place(id,divisions){const n=divisions|0;return id<n?{division:id}:{landmark:id-n};}
/* who sits in a seat: the .DAT's own pilot, an ace of PILOTS.DAT (191 + his number), a pilot of the .DAT's list (the same),
   or one of the squadron's own (-2, or a number nothing answers to: the program leaves the seat empty, ours fills it so).
   A few of the game's missions number their aces by an older PILOTS.DAT: read by today's, a German leads Americans and a
   Frenchman the British. The original shows the right man (under Wine, MISSION3: 251 is Thaw, 211 Luke; MISSIONA's own
   words name Proctor, its 193). side (the squadron's) given: an ace of the other side, or of none, is looked up in OLD */
const OLD={2:62,9:60,20:21,54:55,60:0};
function pilot(id,o){o=o||{};if(id===PLAYER)return {kind:'player'};if(id<PLAYER)return {kind:'squadron'};let no=id-PLAYER;
  const own=q=>!o.side||!q.side||q.side===o.side&&!(o.nation==='british'&&q.nation==='french');
  if(OLD[no]!=null&&!(o.extras||[]).some(p=>p.no===no)){const a=(o.pilots||[]).find(p=>p.no===no);if(!a||!own(a))no=OLD[no];}
  const ex=(o.extras||[]).find(p=>p.no===no);if(ex)return ex.generic?{kind:'generic',pilot:ex,level:ex.surname,skills:ex.skills}:{kind:'ace',pilot:ex,skills:ex.skills,name:ex.name};
  const ace=(o.pilots||[]).find(p=>p.no===no);if(ace)return {kind:'ace',pilot:ace,skills:ace.skills,name:ace.name};return {kind:'squadron',missing:id};}
/* where a flight is at a time of day: along its route by the times the waypoints are reached (each action held for its
   time), before its start at its first waypoint, after its end at its last. leg: the waypoint it is heading for. */
function at(f,ms){const W=f.waypoints;if(!W.length)return null;const pt=(w,leg,wait)=>({x:w.x,y:w.y,alt:w.alt,leg,wait:!!wait});
  if(ms<=W[0].ms)return Object.assign(pt(W[0],1,true),{before:W[0].ms-ms});
  for(let i=0;i<W.length;i++){const a=W[i],hold=a.ms+(a.hold||0);if(ms<=hold)return pt(a,i+1,true);const b=W[i+1];if(!b)break;
    if(ms<b.ms){const k=(ms-hold)/Math.max(1,b.ms-hold);return {x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k,alt:a.alt+(b.alt-a.alt)*k,leg:i+1,wait:false};}}
  return Object.assign(pt(W[W.length-1],W.length,true),{after:true});}

/* ---------- a mission of the game's form from plain parts (our own builder's, when it is saved for the game too) ----------
   o: {map, day (Julian), ms, name, text, type, squadron, pilot {surname, first, nation}, player: {flight, position},
       flights: [{id, squadron, role, type, start, planes: [...], pilots: [...], waypoints: [{place, x, y, ground, alt, ms,
       action, hold, formation, leg}], target, escort}], extras: [{no, nation, level, skills}]} */
function make(o){const LEVEL=['Novice','Junior','Veteran','Ace','Elite'];
  const pilotOf=p=>({no:p.no|0,flag:0,nation:p.nation|0,skills:p.skills||[0,0,0,0,0],surname:p.surname||'Doe',first:p.first||'John',kind:0,enlisted:o.day|0,squadron:p.squadron|0,rank:p.rank|0,hours:0,victories:[],medals:[],f0:.5,u1:0,fame:0,points:0,last:0,conduct:0,u2:0,status:1});
  const extras=(o.extras||[]).map(p=>Object.assign(pilotOf(Object.assign({},p,{surname:LEVEL[p.level]||p.surname||'Veteran',first:'Generic'})),{rank:6,generic:true}));
  const flights=o.flights.map(f=>({id:f.id,squadron:f.squadron|0,role:f.role==null?1:f.role,type:f.type|0,start:f.start>>>0,count:f.planes.length,planes:f.planes.slice(),seats:f.pilots.slice(),pilots:f.pilots.slice(),paint:[],target:f.target==null?(f.waypoints[1]||f.waypoints[0]).place:f.target,escort:f.escort==null?null:f.escort,
    waypoints:f.waypoints.map((w,i)=>({place:w.place|0,x:w.x,y:w.y,ground:w.ground||0,ms:w.ms>>>0,alt:w.alt,at:1,agl:1,enroute:w.formation|0,leg:w.leg==null?(i===0?14:i===f.waypoints.length-1?1:0):w.leg,formation:w.formation|0,action:w.action==null?14:w.action,hold:w.hold|0}))}));
  return {dat:{flag:1,day:o.day|0,ms:o.ms|0,map:o.map|0,keep:1,pilot:pilotOf(Object.assign({squadron:o.squadron},o.pilot||{})),divisions:[],extras},
    mis:{stamp:new Uint8Array(8),player:{flight:o.player.flight|0,position:o.player.position|0},flights},
    dsc:{text:o.text||'',kind:o.type|0,squadron:o.squadron|0,name:o.name||'Mission'}};}

/* ---------- a mission flown here, written in the game's form (our builder's: "Game files") ----------
   o: {map, day (our day number, rbcampaign.js), ms (the time it sets out), type (briefstr.dat 300 + type), name, text,
       divisions (how many the map has), places: [[x, z] in metres, one per landmark of LNDMRKSn.DAT, in its order],
       heightAt(x, z) metres, squadron(side, plane, fighter) -> {id, role} or null (one of SQUADRON.DAT that flew it then),
       flights: [{side, planes, aces (PILOTS.DAT numbers or null), seat (the player's, or null), route: [{x, y, z}] metres,
       target (index into route), escort (index into flights) }], speed (m/s, ours: the times between waypoints)}
   Places are named by the nearest landmark; heights and times are worked out here (ours: the game's own planner works its
   times from each plane's speed). Whether the original accepts every such file was not tried: it reads them as its own. */
const TARGET_ACTION={0:3,1:13,2:3,3:13,4:4,5:6,6:3,7:2,8:5,9:7,10:8,11:8,12:9,13:4};   /* the action the game's own missions give the target waypoint of each type (as its missions have them; 3, 10 and 11, which none of them flies, by their names: ours) */
function fromAir(o){const sp=o.speed||45,U=26.2,nDiv=o.divisions|0,julian=(o.day|0)+2440588;let nextNo=0;
  const nearest=(x,z)=>{let b=0,bd=1e18;(o.places||[]).forEach((p,i)=>{if(!p)return;const d=(p[0]-x)**2+(p[1]-z)**2;if(d<bd){bd=d;b=i;}});return b+nDiv;};
  let player={flight:0,position:0};const flights=[];
  o.flights.forEach((f,fi)=>{const sq=o.squadron(f.side,f.planes[0],!f.two)||{id:0,role:f.two?0:1};let ms=o.ms|0;const W=[];
    f.route.forEach((p,i)=>{if(i){const q=f.route[i-1];ms+=Math.round(Math.hypot(p.x-q.x,p.z-q.z,p.y-q.y)/sp*1000);}
      const act=i===f.target?TARGET_ACTION[o.type]!=null?TARGET_ACTION[o.type]:14:14;
      W.push({place:nearest(p.x,p.z),x:p.x*U,y:-p.z*U,ground:Math.max(0,o.heightAt(p.x,p.z)*U),alt:p.y*U,ms:ms%864e5,action:act,hold:act===4||act===6||act===9?6e5:0,leg:i===0?14:i>f.target?1:0,formation:6});});
    const pilots=f.planes.map((x,i)=>i===f.seat?PLAYER:f.aces&&f.aces[i]!=null?PLAYER+f.aces[i]:-2);
    if(f.seat!=null)player={flight:fi,position:f.seat};
    flights.push({id:fi,squadron:sq.id,role:sq.role,type:f.type!=null?f.type:o.type,start:W[0].ms,planes:f.planes.slice(),pilots,waypoints:W,target:W[Math.min(f.target|0,W.length-1)].place,escort:f.escort==null?null:f.escort});});
  const me=flights[player.flight];
  return make({map:o.map,day:julian,ms:o.ms|0,name:o.name,text:o.text,type:o.type,squadron:me.squadron,pilot:o.pilot,player,flights});}

const api={fromAir,dat,mis,dsc,read,playerFlight,write,writeDat,writeMis,writeDsc,make,place,pilot,at,away,shown,OVER,ACTIONS,FORMATIONS,PLAYER,UNIT};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBSingle=api;
})(typeof window!=='undefined'?window:globalThis);
