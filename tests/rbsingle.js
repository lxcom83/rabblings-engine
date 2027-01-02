/* Red Baron 3D: the game's single missions (redbaron/rbsingle.js), read, written and flown.
     node tests/rbsingle.js                  the reader and writer on a mission made here (no game files needed)
     node tests/rbsingle.js <game folder>    and every mission of the player's own Single folder: each one decodes, its
                                             flights, places and counts make sense against the game's own tables and maps,
                                             it writes back byte for byte, and it starts in the air as the file sets it out
   Nothing of the game is kept here: the missions are read from the player's install. */
if(!global.THREE){global.window=global;global.THREE=require('../lib/three/three.min.js');}
const fs=require('fs'),path=require('path'),S=require('../redbaron/rbsingle.js'),C=require('../redbaron/rbcampaign.js');
let n=0,bad=0;const check=(ok,what)=>{n++;if(!ok){bad++;console.log('FAIL  '+what);}else if(process.env.VERBOSE)console.log('ok    '+what);};
const done=()=>{console.log(bad?'rbsingle: '+bad+' of '+n+' checks FAILED':'rbsingle: all '+n+' checks passed');process.exit(bad?1:0);};

/* ---------- a mission made here, written and read back ---------- */
{const m=S.make({map:1,day:2421745,ms:10*36e5,name:'Ours',text:'A test of our own.',type:4,squadron:176,pilot:{surname:'Doe',first:'Jane',nation:3},player:{flight:0,position:1},
   extras:[{no:80,nation:0,level:2,skills:[1,2,3,4,5]}],
   flights:[{id:0,squadron:176,role:1,type:4,start:10*36e5,planes:[27,28],pilots:[205,191],waypoints:[{place:54,x:1e6,y:2e6,ground:512,alt:12000,ms:10*36e5,action:11},{place:275,x:1.1e6,y:2.1e6,ground:0,alt:16000,ms:10.1*36e5,action:4,hold:6e4},{place:54,x:1e6,y:2e6,ground:512,alt:16000,ms:10.2*36e5,action:12}]},
            {id:1,squadron:53,role:1,type:13,start:10.05*36e5,planes:[8],pilots:[271],escort:null,waypoints:[{place:227,x:1.2e6,y:2.2e6,alt:16000,ms:10.05*36e5},{place:275,x:1.1e6,y:2.1e6,alt:16000,ms:10.1*36e5,action:4}]}]});
 const w=S.write(m),r=S.read(w);
 check(!r.problems.length,'a mission made here reads back without a problem ('+r.problems.join('; ')+')');
 check(w.dsc.length===152&&r.dsc.text==='A test of our own.'&&r.dsc.kind===4&&r.dsc.squadron===176&&r.dsc.name==='Ours','its description: 152 bytes, the words, type, squadron and name');
 check(r.dat.map===1&&r.dat.day===2421745&&r.dat.ms===36e6&&r.dat.pilot.first==='Jane'&&r.dat.pilot.nation===3&&r.dat.extras.length===1&&r.dat.extras[0].surname==='Veteran'&&r.dat.extras[0].generic&&r.dat.extras[0].skills[4]===5,'its pilot file: the map, the day and hour, the pilot, and a generic pilot of a chosen level with his skills');
 const f=r.mis.flights;check(r.mis.player.flight===0&&r.mis.player.position===1&&f.length===2&&f[0].count===2&&f[0].planes.join()==='27,28'&&f[0].seats.join()==='205,191'&&f[1].seats[0]===271,'its flights: the player\'s seat, the planes and who flies them');
 check(f[0].waypoints.length===3&&f[0].waypoints[0].action===11&&f[0].waypoints[1].hold===6e4&&f[0].waypoints[2].action===12&&f[0].waypoints[1].x===1.1e6&&f[0].target===275,'its waypoints: take off, patrol for a minute, land; the target is the patrol\'s place');
 const w2=S.write(r);check(Buffer.from(w2.mis).equals(Buffer.from(w.mis))&&Buffer.from(w2.dat).equals(Buffer.from(w.dat)),'what is read writes back the same, byte for byte');
 /* where a flight is: before it sets out at its first waypoint, on a patrol held there, between two waypoints part way */
 const a0=S.at(f[0],9*36e5),a1=S.at(f[0],10.1*36e5+3e4),a2=S.at(f[0],10.15*36e5),a3=S.at(f[0],11*36e5);
 check(a0.before>0&&a0.x===1e6&&a1.wait&&a1.x===1.1e6&&!a2.wait&&a2.x<1.1e6&&a2.x>1e6&&a2.leg===2&&a3.after,'a flight\'s place by the time of day: waiting, holding a patrol, on its way, gone home');
 check(S.pilot(191,{}).kind==='player'&&S.pilot(-2,{}).kind==='squadron'&&S.pilot(271,{extras:r.dat.extras}).kind==='generic'&&S.pilot(205,{pilots:[{no:14,name:'An ace',skills:[1,1,1,1,1]}]}).kind==='ace'&&S.pilot(999,{}).kind==='squadron','who flies a seat: the player, the squadron\'s own, a generic pilot of the file, an ace of PILOTS.DAT, a number nothing answers to');
 check(S.place(5,30).division===5&&S.place(30,30).landmark===0&&S.place(54,33).landmark===21,'a place number: a division below the map\'s count of them, else a landmark');
 /* broken files are said plainly */
 const cut=S.read({dat:w.dat.slice(0,50),mis:w.mis.slice(0,40),dsc:w.dsc});check(cut.problems.length>=2&&cut.problems.every(p=>/could not be read/.test(p)),'a mission cut short says which files could not be read');
 check(S.read({dat:w.dat,mis:null,dsc:w.dsc}).problems.some(p=>/missing/.test(p)),'a mission with a file missing says so');}

const app=process.argv[2]||process.env.RB3D_APP||(process.env.RB3D_DATA?path.join(process.env.RB3D_DATA,'..'):null);
const SD=app&&path.join(app,'Single'),DD=app&&path.join(app,'Data');
if(!SD||!fs.existsSync(SD)||!fs.existsSync(path.join(DD,'rb.vol'))){console.log('(no game folder given: the player\'s own missions were not checked)');done();}
else (async()=>{const R=require('../redbaron/rbfiles.js'),T=require('../redbaron/rbted.js'),F=require('../redbaron/rbfly.js'),Fi=require('../flight/fight.js'),Mi=require('../redbaron/rbmission.js');
 const D=f=>fs.readFileSync(path.join(DD,f)),rb=R.vol(D('rb.vol')),ci=n=>{const l=fs.readdirSync(DD);const f=l.find(x=>x.toLowerCase()===n.toLowerCase());return f?D(f):null;};
 const SQ=C.squadrons(ci('squadron.dat')),PI=C.pilots(ci('pilots.dat')),names=R.planeNames(rb.get('pnames.dat'));
 const list=fs.readdirSync(SD),base=[...new Set(list.map(x=>x.replace(/\.[^.]+$/,'')))].sort();
 const get=(b,e)=>{const f=list.find(x=>x.toLowerCase()===(b+'.'+e).toLowerCase());return f?new Uint8Array(fs.readFileSync(path.join(SD,f))):null;};
 check(base.length>=28,'the Single folder holds the game\'s missions and the player\'s own ('+base.length+')');
 const maps={},mapOf=k=>{if(maps[k])return maps[k];const m=T.read(D('BARON'+k+'.TED')),L=R.landmarks(rb.get('lndmrks'+k+'.dat')),geo=F.fitGeo(m,rb,L),G=F.ground(rb,m,{}),divs=rb.has('brigade'+k+'.dat')?C.divisions(rb.get('brigade'+k+'.dat')):[];
   const g4=m.grid(4),units=[g4.n*G.cell*26.2,g4.nd*G.cell*26.2];return maps[k]={m,L,geo,G,divs,units,place:(lat,lon)=>[(geo.kx*lon+geo.bx)*G.cell,-(geo.ky*lat+geo.by)*G.cell]};};
 const all=[];
 for(const b of base){const files={dat:get(b,'dat'),mis:get(b,'mis'),dsc:get(b,'dsc')},m=S.read(files);
   check(m.dat&&m.mis&&m.dsc&&!m.problems.length,b+': decodes ('+(m.problems.join('; ')||'its pilot, '+(m.mis?m.mis.flights.length:0)+' flights and its words')+')');if(!m.dat||!m.mis||!m.dsc)continue;all.push([b,m,files]);
   const M=m.mis,me=S.playerFlight(M),K=mapOf(m.dat.map);
   check(m.dat.map>=0&&m.dat.map<=3,b+': its map is one of the four fronts ('+m.dat.map+')');
   check(me&&me.type===m.dsc.kind&&me.squadron===m.dsc.squadron,b+': the player\'s flight has the description\'s type and squadron ('+(me?me.type+', '+me.squadron:'none')+')');
   check(me&&me.seats[M.player.position]===S.PLAYER,b+': the player\'s seat holds the pilot of the .DAT');
   check(m.dat.pilot.surname&&m.dat.pilot.nation<=3&&SQ.some(s=>s.id===m.dat.pilot.squadron),b+': the pilot of the .DAT: '+m.dat.pilot.name+', of a squadron of SQUADRON.DAT');
   const day=C.fromJulian(m.dat.day);check(day>=C.day(1915,1,1)&&day<=C.day(1918,11,11)&&m.dat.ms>=0&&m.dat.ms<864e5,b+': its day is in the war ('+C.dateText(day)+')');
   for(const f of M.flights){const sq=SQ.find(s=>s.id===f.squadron);
     check(sq&&f.count>=1&&f.count<=12&&f.planes.every(p=>p>=0&&p<names.length&&names[p]),b+', flight '+f.id+': '+f.count+' '+(names[f.planes[0]]||'?')+' of '+(sq?sq.name:'no squadron'));
     check(sq&&f.role===sq.roleNo,b+', flight '+f.id+': its role is its squadron\'s ('+(sq?sq.role:'?')+')');
     check(f.planes.every(p=>(p<19?'german':'allied')===(sq&&sq.side)),b+', flight '+f.id+': its planes are its side\'s ('+(sq&&sq.side)+')');
     check(f.waypoints.every(w=>w.x>=0&&w.y>=0&&w.x<=K.units[0]&&w.y<=K.units[1]&&w.alt>0&&w.ms<864e5)&&f.waypoints.every((w,i)=>!i||w.ms>=f.waypoints[i-1].ms),b+', flight '+f.id+': its '+f.waypoints.length+' waypoints are on the map, in the air, in the order of their times');
     /* the ground's height the file keeps where it takes off or lands is the map's own there (to 25 feet) */
     {const tl=f.waypoints.filter(w=>w.action===11||w.action===12),hOK=tl.filter(w=>{const x=w.x/26.2/K.G.cell,y=w.y/26.2/K.G.cell;return Math.abs(K.G.height(Math.round(x),Math.round(y))*26.2-w.ground)<200;}).length;
      if(tl.length)check(hOK===tl.length,b+', flight '+f.id+': the ground height it keeps at its aerodrome is the map\'s own ('+hOK+' of '+tl.length+')');}
     /* a take-off or landing is at an aerodrome of the flight's own side (within 1.5 km, by our fit of the map) */
     for(const w of f.waypoints.filter(w=>w.action===11||w.action===12)){const P=[w.x/26.2,-w.y/26.2];let bd=1e18,bm=null;for(const l of K.L)if(l.kindNo===0){const q=K.place(l.lat,l.lon),d=Math.hypot(q[0]-P[0],q[1]-P[1]);if(d<bd){bd=d;bm=l;}}
       const pl=S.place(w.place,K.divs.length),named=pl.landmark!=null?K.L[pl.landmark]:null;
       check(bd<1500&&bm.side===(sq&&sq.side)&&named&&named.kindNo===0,b+', flight '+f.id+': '+S.ACTIONS[w.action]+' at '+(named?named.name:'?')+', its own side\'s aerodrome ('+Math.round(bd)+' m)');}
     const ok=f.seats.every(id=>{const p=S.pilot(id,{pilots:PI,extras:m.dat.extras});return p.kind!=='ace'||p.name;});check(ok,b+', flight '+f.id+': every seat\'s pilot is known (the player, an ace, a generic pilot or the squadron\'s own)');
     if(f.escort!=null)check(M.flights.some(g=>g.id===f.escort&&g.squadron!==f.squadron),b+', flight '+f.id+': escorts flight '+f.escort);}
   /* an ace the words name flies in it (the program's numbering of PILOTS.DAT: 191 + his number) */
   const aces=[...new Set(M.flights.flatMap(f=>f.seats.map(id=>S.pilot(id,{pilots:PI,extras:m.dat.extras})).filter(p=>p.kind==='ace').map(p=>p.name)))].concat(m.dat.pilot.surname!=='Doe'?[m.dat.pilot.name]:[]);
   const said=PI.filter(p=>p.surname.length>3&&new RegExp('\\b'+p.surname.toLowerCase().replace(/^von /,'')+'\\b').test(m.dsc.text.toLowerCase())).map(p=>p.name);
   if(said.length)check(said.some(nm=>aces.includes(nm)),b+': the ace its words name flies in it ('+said.join(', ')+'; in the air: '+aces.join(', ')+')');
   /* written back, it is the same file, byte for byte, as far as the program reads it */
   const w=S.write(m);check(Buffer.from(w.mis).equals(Buffer.from(files.mis.subarray(0,m.mis.end)))&&Buffer.from(w.dat).equals(Buffer.from(files.dat.subarray(0,m.dat.end))),b+': writes back byte for byte');}
 /* the program's own numbering of the aces: the words of the ace missions name the aces the files put in the air */
 {const by=new Map(all.map(([b,m])=>[b,m]));const ace=(b,id)=>{const m=by.get(b);return m&&S.pilot(id,{pilots:PI,extras:m.dat.extras}).name;};
  check(ace('ACE1',231)==='Manfred von Richthofen'&&ace('ACE2',237)==='Oswald Boelcke'&&ace('ACE3',215)==='Georges Guynemer'&&ace('ACE4',209)==='Ernst Udet','the ace missions\' aces: Richthofen, Boelcke, Guynemer, Udet (seat numbers 191 + their PILOTS.DAT numbers)');}
 /* ---------- a mission flown here written in the game's form, read back and flown from its files ---------- */
 {const K=mapOf(0),pl=K.L.map(l=>K.place(l.lat,l.lon)),fr=K.L.findIndex(l=>l.kindNo===0&&l.side==='german'),en=K.L.findIndex(l=>l.kindNo===0&&l.side==='allied');
  const p0=pl[fr],p1=pl[en],V=(x,y,z)=>({x,y,z});
  const sqd=(side,plane,fighter)=>{const s=SQ.find(x=>x.side===side&&C.planesOn(x,C.day(1918,5,31)).includes(plane)&&(x.role==='fighter')===fighter);return s?{id:s.id,role:s.roleNo}:null;};
  const m=S.fromAir({map:0,day:C.day(1918,5,31),ms:10*36e5,type:12,name:'OURS1',text:'Made here.',divisions:K.divs.length,places:pl,heightAt:()=>50,squadron:sqd,
    flights:[{side:'german',planes:[15,15],aces:[null,39],seat:0,route:[V(p0[0],1200,p0[1]),V((p0[0]+p1[0])/2,1300,(p0[1]+p1[1])/2),V(p0[0],1200,p0[1])],target:1},
             {side:'allied',planes:[27,27,27],aces:[null,null,null],seat:null,route:[V(p1[0],1500,p1[1]),V((p0[0]+p1[0])/2,1500,(p0[1]+p1[1])/2)],target:1}]});
  const w=S.write(m),r=S.read(w),f=r.mis.flights;
  check(!r.problems.length&&f.length===2&&f[0].seats.join()==='191,'+(191+39)+''&&f[1].seats.every(x=>x===-2)&&f[0].waypoints[1].action===9&&f[0].waypoints[0].place===fr+K.divs.length,'one of ours written in the game\'s form: two flights, the player and an ace, the patrol\'s loiter, places named by the nearest landmark ('+r.problems.join('; ')+')');
  check(SQ.find(x=>x.id===f[0].squadron).side==='german'&&SQ.find(x=>x.id===f[1].squadron).side==='allied'&&r.dsc.squadron===f[0].squadron&&r.dsc.kind===12,'each flight from a squadron of its side that flew its plane that day');
  all.push(['OURS1',r,w]);}
 /* ---------- each mission started: the flights in the air are the file's ---------- */
 let homeN=0,homeOf=0,homeDown=0;const data=await Mi.load(async nm=>{const f=ci(nm);return f?new Uint8Array(f):null;},rb);const specs=F.specs(ci('Acspecs.dat'));
 for(const [b,m] of all){const K=mapOf(m.dat.map);if(!K.t)K.t=F.terrain(THREE,rb,K.m,{pal:R.palette(rb.get('summer.pal')),geo:K.geo});
   const M=m.mis,FT=S.playerFlight(M),T0=FT.start,myId=FT.planes[M.player.position];
   const scene={add(){},remove(){}},fight=Fi.create(THREE,scene,{heightAt:K.t.heightAt}),me=F.plane(specs[myId]||{top:110,cruise:90,climb:900});me.pos=new THREE.Vector3();me.quat=new THREE.Quaternion();
   const mine=fight.addPlane(me,{side:myId<19?'german':'allied',name:'player',hp:1e6});mine.ownStep=true;mine.planeId=myId;
   const spawn=(id,op)=>{const p=F.plane(specs[id]||{top:110,cruise:90,climb:900});p.pos=op.pos.clone();p.quat=op.quat.clone();return fight.addPlane(p,Object.assign({},op,{ai:true}));};
   let Mi1=null,err=null;try{Mi1=Mi.start({THREE,scene,world:{t:K.t,marks:K.L,files:rb},fight,me:mine,myId,side:myId<19?'german':'allied',map:m.dat.map,kind:'patrol',file:m,data,spawn,names,specs,has:()=>true,rnd:Math.random,
     objectsOf:i=>Mi.layoutObjects(rb,K.L[i],K.t.place(K.L[i].lat,K.L[i].lon,K.L[i].kindNo===0),K.t.heightAt)});}catch(e){err=e;}
   check(Mi1&&!err,b+': starts'+(err?' ('+err.message+')':''));if(!Mi1)continue;
   /* every flight under way when the player's sets out is in the air, with the file's planes, count and side; later ones wait */
   const up=M.flights.filter(f=>{if(f.waypoints[0].ms>T0)return false;const a=S.at(f,T0);return a&&!a.after;}),later=M.flights.filter(f=>f.waypoints[0].ms>T0);
   for(const f of up){const sq=SQ.find(s=>s.id===f.squadron),got=fight.planes.filter(e=>e.flightNo===M.flights.indexOf(f)||(f===FT&&e===mine));
     const same=got.length===f.count&&got.every(e=>e===mine||(e.planeId===f.planes[e.seat]&&e.side===sq.side));
     check(same,b+', flight '+f.id+': '+got.length+' of '+f.count+' '+names[f.planes[0]]+' in the air, the file\'s planes on the '+sq.side+' side');
     const a=S.at(f,T0),lead=got.find(e=>e!==mine&&!e.lead)||(f===FT?mine:null);if(lead){const d=Math.hypot(lead.p.pos.x-a.x/26.2,lead.p.pos.z+a.y/26.2),gr=!!(lead.p.onGround&&lead.phase&&lead.phase.kind==='takeoff');check(gr?d<1600:d<300,b+', flight '+f.id+': its leader starts where the file has the flight then'+(gr?', on its aerodrome waiting to take off':'')+' ('+Math.round(d)+' m)');}}
   check(Mi1.pending.length===later.length,b+': '+later.length+' flight(s) that set out later wait for their time');
   const myAt=S.at(FT,T0),field=FT.waypoints[0].action===11&&T0<=FT.waypoints[0].ms+1000,dm=Math.hypot(me.pos.x-myAt.x/26.2,me.pos.z+myAt.y/26.2),agl=me.pos.y-K.t.heightAt(me.pos.x,me.pos.z);
   if(field)check(dm<1600&&agl<3&&me.onGround&&me.speed===0&&Mi1.onField,b+': the player starts on his aerodrome, on the ground, as the file has him take off ('+Math.round(dm)+' m, '+agl.toFixed(1)+' m up)');
   else check(dm<300&&agl>50,b+': the player starts with his flight, in the air');
   /* a minute on: everything still flying, and any flight due by then come */
   for(let i=0;i<60*20;i++){fight.step(1/20,false,{pitch:0,roll:0,yaw:0,throttle:.8});me.step(1/20,{pitch:0,roll:0,yaw:0,throttle:.8},K.t.heightAt);Mi1.step(1/20);if(Mi1.over)break;}
   check(Math.abs(Mi1.clock-(T0+Mi1.time*1000))<1&&Mi1.pending.every(f=>f.waypoints[0].ms>Mi1.clock),b+': the mission\'s clock runs from the player\'s setting out ('+C.dateText(C.fromJulian(m.dat.day))+', '+(T0/36e5).toFixed(2)+' h)');
   /* and home: every flight that lands brought within four miles of its field, its route flown. Sent down one at a time, ten
      seconds apart, the last seat first and the leader last; the player told when it is his turn */
   const homes=Mi1.flights.filter(r=>r.landW&&(r.planes.length>1||r.mine));
   if(homes.length&&!Mi1.over&&homeN<12){homeN++;for(const q of fight.planes){q.passive=true;q.hp=1e9;}
     for(const r of homes){r.onField=false;r.landing=false;const f=Mi1.fieldOf(r.landW),live=r.planes.filter(e=>!e.dead&&!e.gone);live.forEach((e,i)=>{e.phase=null;const x=f[0]+2600+i*60,z=f[1]+1500+i*60;e.p.pos.set(x,K.t.heightAt(x,z)+450,z);e.p.onGround=false;e.p.crashed=false;e.p.quat.identity();if(e.p.vel)e.p.vel.set(0,0,-42);e.p.speed=42;e.routeDone=true;if(e.route)e.route=e.route.slice(-1);e.wp=9;e.holding=false;});
       if(r.mine){Mi1.myLeg=Mi1.wps.length-1;r.atLast=true;Mi1.time=Math.max(Mi1.time,61);}}
     let told=null,T=0;Mi1.onLand=()=>{told=T;};const sent=new Map(homes.map(r=>[r,[]])),at=me.pos.clone();
     const foe=fight.planes.filter(q=>q.side!==mine.side&&!q.still);const DT=1/30,end=900;
     for(;T<end&&!Mi1.over;T+=DT){me.pos.copy(at);me.onGround=false;me.crashed=false;if(Mi1.flights.some(r=>r.mine&&!r.landing))for(const q of foe)if(q.p.pos.distanceTo(me.pos)<3200)q.p.pos.y+=3300;
       fight.step(DT,false,{pitch:0,roll:0,yaw:0,throttle:0});Mi1.step(DT);
       for(const r of homes)for(const e of r.sent||[])if(!sent.get(r).some(x=>x[0]===e))sent.get(r).push([e,T]);
       if(homes.every(r=>r.planes.every(e=>e===mine||e.dead||e.gone))&&T>30)break;}
     for(const r of homes){const S1=sent.get(r),seat=e=>e===mine?M.player.position:e.seat|0,lead=r.planes[0],order=S1.map(x=>seat(x[0])),want=r.planes.filter(e=>S1.some(x=>x[0]===e)).sort((x,y)=>x===lead?1:y===lead?-1:seat(y)-seat(x)).map(seat);
       const gaps=S1.slice(1).map((x,i)=>x[1]-S1[i][1]),down=r.planes.filter(e=>e!==mine&&e.landedAt).length,of=r.planes.filter(e=>e!==mine).length;if(!Mi1.over){homeOf+=of;homeDown+=down;}
       check(order.length>0&&order.join()===want.join()&&gaps.every(g=>g>9.9&&g<12),b+', flight '+r.f.id+': sent down in turn, '+order.map(x=>x+1).join(', ')+' ('+gaps.map(g=>g.toFixed(0)).join(', ')+' s apart; '+down+' of '+of+' down)');
       if(r.mine)check(told!=null,b+': the player is told when to land');}}
   Mi1.end();}
 console.log('home: '+homeDown+' of '+homeOf+' computer pilots landed safely');check(homeDown>=homeOf*.9,'nine in ten computer pilots land safely');
 done();})();
