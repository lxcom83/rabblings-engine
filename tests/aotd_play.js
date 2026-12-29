/* Aces of the Deep: the parts that play the game, over hand-made data, and (with AOTD_DIR) over the player's own copy.
     node tests/aotd_play.js                 fonts, layouts' items, the menus' drawing and rooms, the career's rules, the
                                             realism factor, the masks, damage by part, aircraft, a mission at sea
     AOTD_DIR=<the game's folder> node tests/aotd_play.js   also the tables read, the career figures against the menus'
                                             program, and a short career of war patrols played out headless
   Nothing of the game is kept in the repository. */
global.window=global;
const fs=require('fs'),path=require('path'),R=require('../aotd/aotdfiles.js'),SH=require('../aotd/aotdshell.js'),MK=require('../aotd/aotdmask.js'),C=require('../aotd/aotdcareer.js'),
  GM=require('../aotd/aotdgame.js'),Rooms=require('../aotd/aotdrooms.js'),Y=require('../mod/yaml.js'),DM=require('../sea/damage.js'),AIR=require('../sea/air.js'),RZ=require('../sea/realism.js');
global.RabOcean=require('../sea/ocean.js');const SEA=require('../aotd/aotdsea.js'),ST=require('../aotd/aotdstations.js');
let n=0,bad=0,AIRSTICK=null;const check=(ok,what)=>{n++;if(!ok){bad++;console.log('FAIL  '+what);}};
const u16=v=>[v&255,(v>>8)&255],u32=v=>[v&255,(v>>8)&255,(v>>16)&255,(v>>>24)&255],str=(s,len)=>{const o=new Array(len).fill(0);[...s].forEach((c,i)=>o[i]=c.charCodeAt(0));return o;};
const yl=f=>Y.parse(fs.readFileSync(path.join(__dirname,'../rulesets/aotd/'+f),'utf8'));const RU={career:yl('career.yaml'),realism:yl('realism.yaml'),sea:yl('sea.yaml'),damage:yl('damage.yaml')};
/* ---- a font: one-bit, two letters 'A' (3 wide) and 'B' (9 wide), 2 rows; packed as it is (kind 0) */
{const off=[0,2],wid=[3,9],data=[0b10100000,0b01000000,0xff,0x80,0x00,0x00],u=[...off.flatMap(u16),...wid,...data];
 const b=new Uint8Array([...str('FNT:',4),...u32(0),0xff,9,2,1,65,2,...u16(u.length),0,...u32(u.length),...u]);const F=R.font(b),A=F.glyph(65),B=F.glyph(66);
 check(F.kind==='mono'&&F.h===2&&A.w===3&&A.px[0]===1&&A.px[1]===0&&A.px[2]===1&&A.px[4]===1&&B.w===9&&B.px[8]===1&&B.px[9]===0&&F.glyph(67)===null,'a one-bit font: rows of whole bytes, its width from the list');
 const k=[...[0].flatMap(u16),2,1,3,0],c=new Uint8Array([...str('FNT:',4),...u32(0),0xfd,2,2,1,65,1,...u16(k.length),0,...u32(k.length),...k]);const G2=R.font(c).glyph(65);
 check(G2.w===2&&G2.px[0]===1&&G2.px[1]===3&&G2.px[2]===0,'a colour font: a byte a pixel');
 let threw=false;try{R.font(new Uint8Array(10));}catch(e){threw=true;}check(threw,'a file that is not a font is refused in words');}
/* ---- a layout's items: a button with its words, look, the screen it leads to and its key; a choice from a word list */
{const item=(type,name,rect,rest)=>[...u32(type),...str(name,20),...rect.flatMap(u16),...new Array(12).fill(0),...rest];
 const a=item(1,'Button',[53,171,59,14],[...str('Accept',7),...u32(2000),...u32(2600),...u32(13)]),b=item(17,'sub',[100,54,61,11],[...str('Type VIIC',10),...u32(3000),...u32(501),...u32(0),...str('subtype',20),...u16(3),...str('U-boat Type',24)]);
 const t=R.template(new Uint8Array([...u32(2200),...str('CONVOY',20),...u32(2),...u32(0),...u32(a.length),...a,...b])),B=t.items[0],S=t.items[1];
 check(B.text==='Accept'&&B.look===2000&&B.action===2600&&B.key===13,'a button: its words, its look, the screen it leads to, its key');
 check(S.list==='subtype'&&S.pick===3&&S.title==='U-boat Type'&&S.id===501,'a choice: its word list, its first choice, its title, its number');}
/* ---- the menus drawn and walked, over a hand-made screen: a box, a button that leads on, a label */
{const item=(type,name,rect,rest)=>[...u32(type),...str(name,20),...rect.flatMap(u16),...new Array(12).fill(0),...rest];
 const lay=(id,nm,items)=>new Uint8Array([...u32(id),...str(nm,20),...u32(items.length),...items.reduce((o,x,i)=>{o.push(...u32(items.slice(0,i).reduce((s,y)=>s+y.length,0)));return o;},[]),...items.flat()]);
 const main=lay(1000,'MAIN',[item(8,'Box',[10,10,60,20],[...u32(2020)]),item(1,'Button',[12,12,56,16],[...str('GO',3),...u32(2020),...u32(2000),...u32(0)])]);
 const single=lay(2000,'SINGLE',[item(1,'Button',[12,12,56,16],[...str('RETURN TO MAIN',15),...u32(2020),...u32(1000),...u32(27)])]);
 const pal=new Uint8Array(1024);for(let i=0;i<256;i++)pal[i*4]=pal[i*4+1]=pal[i*4+2]=i;
 const files={'main.tem':main,'single.tem':single,'main.pal':new Uint8Array([...str('PAL:',4),...u32(776),...str('VGA:',4),...u32(768),...new Array(768).fill(20)])};
 const A=SH.assets(nm=>files[nm]||null),L=SH.layout(A,'MAIN'),D=SH.draw(A,L,{});
 check(D.px[10*320+30]===193&&D.px[11*320+10]===180&&D.px[15*320+30]===199,'a box\'s edge and a button\'s face in their looks\' colours');
 check(SH.hit(L,20,20)===1&&SH.hit(L,200,100)===-1,'a press finds the button under it');
 const Rm=Rooms.create({A,words:[],game:null,rules:RU,keep:{get:()=>null,set:()=>{}},start:()=>{}});Rm.click(20,20,1);check(Rm.screen==='SINGLE','a button leads to the screen whose number it carries');
 Rm.key('Escape','');check(Rm.screen==='MAIN','Escape presses the button whose key it is, or goes back');}
/* ---- the career by the menus' program's rules */
{const c=C.create(RU.career,{name:'Test',period:2,seed:12345});
 check(c.rank===1&&c.medal===0&&c.type===1&&c.period===2&&c.day>=C.dayOf(1941,4,1)&&c.day<C.dayOf(1941,4,29),'a new commander: an Oberleutnant, a Type IID in the third part of the war, sailing within four weeks of its start');
 check(RU.career.flotillas.takes[2][c.flotilla]===0&&c.base===RU.career.flotillas.base[2][c.flotilla],'his flotilla takes Type IIs then, and his base is the flotilla\'s');
 const D=C.date(C.dayOf(1942,2,28)+1);check(D.y===1942&&D.m===3&&D.d===1&&C.dayOf(1900,1,1)===0,'the program\'s day numbers');
 const sc=C.score(RU.career,[{kind:'merchant',tons:6000},{kind:'escort',tons:1000},{kind:'warship',tons:30000,cls:2}]);check(sc.tons===6000&&sc.score===6000+4000+30000&&sc.notable,'a patrol\'s score: merchants count tons, escorts four times, a battleship is notable');
 const c2=C.create(RU.career,{name:'T',period:4,seed:9}),r=C.endPatrol(RU.career,c2,{sinkings:[{kind:'merchant',tons:45000}],days:30,factor:100});
 check(r.medal===1&&c2.medal===1&&c2.tons===45000,'more than 40,000 tons in a patrol and a score over 5,000: the Knight\'s Cross (step 1)');
 check(c2.score===Math.trunc(45000*95/100),'the patrol\'s score taken by the part of the war\'s share (95% in Crescendo)');
 check(r.port>=14&&r.port<28&&c2.day===c2.startDay+30+r.port,'two to four weeks in port');
 const c3=C.create(RU.career,{name:'T',period:4,seed:9});c3.medal=1;c3.patrols=11;const r3=C.endPatrol(RU.career,c3,{sinkings:[],days:20,factor:100});
 check(r3.medal===-1&&r3.rank===2&&c3.rank===2,'a Knight\'s Cross holder home with nothing sunk, after enough patrols, is promoted to Kapitanleutnant');
 const c4=C.create(RU.career,{name:'T',period:4,seed:9}),r4=C.endPatrol(RU.career,c4,{sinkings:[{kind:'merchant',tons:5000}],days:20,lost:true,factor:100});check(c4.over&&r4.over,'a boat lost ends the career');
 check(C.singleMedal(RU.career,60001,false)===4&&C.singleMedal(RU.career,60001,true)===1&&C.singleMedal(RU.career,9000,false)===-1,'a single mission\'s medal by its score, halved for a lost boat');}
/* ---- a film (DDA, round 13): the long codes 0x80 u16 (top bit clear a skip, 10 a copy, 11 a run), as RANK.DDA's first frame fills the screen */
{const f0=[0x80,...u16(0xC000|16000),1,0x80,...u16(0xC000|16000),1,0x80,...u16(0xC000|16000),1,0x80,...u16(0xC000|16000),1,0x80,0,0],
   f1=[0x80,...u16(321),0x80,...u16(0x8000|3),7,8,9,0x82,0,2,5,0x80,0,0],b=new Uint8Array([...u16(2),...u16(8),...u32(0),...u32(0),...u32(f0.length),...u16(0x0101),...u32(f0.length),...f0,...u32(f1.length),...f1]);
 const D=R.dda(b),fr=D.frames[1];check(D.bg===1&&D.x0===1&&D.y0===1&&D.w===7&&D.h===1&&[...fr].join()==='7,8,9,1,1,5,5','a film\'s long codes: a run fills the screen, a skip, a copy of colours, a short skip and a run ('+JSON.stringify({bg:D.bg,x0:D.x0,y0:D.y0,w:D.w,fr:[...fr]})+')');}
/* ---- the port a boat lies at (round 13): her base when a career begins; after, where the patrol ended (SIMOUT +0xE), not a new base */
{const c=C.create(RU.career,{name:'P',period:3,seed:5});check(c.port===c.base&&c.base>=0,'a new career\'s boat lies at her flotilla\'s base ('+c.port+')');}
/* ---- the voice tubes' Radio Room: the F8 page at once (round 13, as the original) */
{const S=ST.create({pics:()=>null,pal:()=>null,font:()=>null,file:()=>null,cache:new Map()},{words:{menu:[],misc:[]},G:{}}),M=S.MENUS.crew,rr=M.find(it=>it[1]==='radio');
 check(rr&&M.every(it=>!(it[1]&&it[1].sub==='radio')),'the crew menu\'s Radio Room opens no menu of its own');}
/* ---- the realism factor, as the realism screen shows it */
{const all={boxes:Object.fromEntries(RU.realism.boxes.map(b=>[b.id,true])),combat:3,sailing:2};check(C.factor(RU.realism,all)===100&&RZ.factor(RU.realism,all)===100,'every box ticked, Expert and Expert: 100%');
 const nov=RZ.start(RU.realism);check(C.factor(RU.realism,nov)===11,'the Novice defaults: 11% ('+C.factor(RU.realism,nov)+')');
 check(C.factor(RU.realism,Object.assign({},all,{boxes:Object.assign({},all.boxes,{'vulnerable-boat':false})}))===20,'Vulnerable Boat off: a fifth');}
/* ---- the masks: a screen's place filled from round it; a flag not drawn */
{const px=new Uint8Array(64000).fill(7);for(let y=0;y<10;y++)for(let x=0;x<20;x++)px[(5+y)*320+64+x]=200;MK.screen('career.scr',px);let left=0;for(let y=4;y<17;y++)for(let x=264;x<288;x++)if(px[y*320+x]===200)left++;
 check(left===0,'the cap\'s badge on the career screen is filled from the colours round it');
 check(MK.picture('germflag.bmp',0,{w:4,h:4,px:new Uint8Array(16)})===false,'the flag is not drawn at all');
 const P={w:10,h:10,px:new Uint8Array(100).fill(5),kind:'bin'};P.px[1]=0;MK.picture('pins.bmp',0,P);check(P.px[4]===0&&P.px[99]===5,'the war badge\'s eagle is cut away, the rest kept');}
/* ---- damage by part, at sea */
{const D=DM.create({parts:RU.damage.parts.map(p=>({id:p.id,zone:p.zone,box:[[p.box[0][0]*6,p.box[0][1]*8-4,p.box[0][2]*67],[p.box[1][0]*6,p.box[1][1]*8-4,p.box[1][2]*67]],links:p.links}))},{rng:()=>.5});
 const ev=D.burst([0,0,-30],60,7),hit=D.parts.filter(p=>p.damage>0).map(p=>p.zone);check(ev.length>0&&hit.every(z=>z>=4)&&D.sys['tubes-bow']>0,'a blast at the bow hurts the bow\'s parts (the tubes), not the stern\'s');
 const before=D.parts.reduce((a,p)=>a+p.damage,0);D.step(600,{surfaced:true});check(D.parts.reduce((a,p)=>a+p.damage,0)<before,'the crew mends what it can');}
/* ---- an aircraft finds a surfaced boat and drops its stick */
{const W={charges:[],events:[],alert:false},b={x:0,z:0,depth:4,surfaced:true,spec:{draft:4},wake:()=>0},P=AIR.plane({name:'Test',kmh:300,charges:4,stick:2},{x:5000,z:0,heading:-Math.PI/2});
 for(let i=0;i<400;i++)P.step(1,b,{light:1,vis:1},W);check(W.charges.length>=2&&W.events.some(e=>e.type==='air attack'),'an aircraft sees a surfaced boat by day and drops its stick on her');}
/* ---- a mission at sea with hand-made figures: dive, lock, fire, and the stations drawn */
{const G={warnings:[],shapes:['a'],titles:{},torpedoes:[{name:'T I',settings:[{kn:30,range:12500},{kn:40,range:8000},{kn:44,range:6000}],wake:true,warhead:280,arm:300},{name:'T II',settings:[{kn:30,range:5000}],wake:false,warhead:280,arm:300},{name:'T III',settings:[{kn:30,range:5000}],wake:false,warhead:280,arm:300}],
   boats:[0,1,2,3].map(i=>({name:'Type '+i,length:67,beam:6.2,draft:4.7,crush:250,test:210,fuel:113,surfKn:17.7,subKn:7.6,tele:null,teleSub:null,endurance:[[0,110],[7.6,1.25]],tubes:{bow:4,bowReload:6,stern:1,sternReload:1,outFore:1,outAft:1},shape:0})),
   merchants:[{id:'m',cls:'freighter',name:'Freighter',kind:'merchant',tons:5000,length:120,beam:16,draft:7,top:10,cruise:8,turn:380,tough:1,burns:.5,freeboard:5}],
   escorts:[{id:'e',cls:'corvette',name:'Corvette',kind:'escort',tons:950,length:62,beam:10,draft:3.5,top:16,cruise:12,turn:170,charges:72,pattern:5,asdic:1,tough:.6,burns:.4,freeboard:4}],
   warships:[],planes:[],ports:[],airbases:[],grid:[],patrols:[],routes:new Map(),convoyRules:[],weights:{vii:[],ix:[]}};
 const P=SEA.create({G,mission:{kind:'convoy',choices:{sub:3,crew:1,convoy:0,escort:1,time:1,weather:0,period:2}},rules:RU,realism:{boxes:{}},seed:3}),W=P.world,B=W.boat;
 check(W.convoy&&W.convoy.merchants.length===6&&W.convoy.escorts.length===2&&W.tubes.length===5,'a small convoy with a light escort, and the boat\'s five tubes');
 P.order('telegraph','1/3');P.order('depth','periscope');for(let i=0;i<120;i++)P.step(1);check(B.depth>12&&B.depth<15,'at periscope depth ('+B.depth.toFixed(1)+' m)');
 const t=W.convoy.merchants[0];B.x=t.x+Math.cos(t.heading)*1200;B.z=t.z+Math.sin(t.heading)*1200;B.heading=(t.heading+Math.PI*1.5)%(Math.PI*2);P.order('scope',true);P.step(2);
 check(P.order('lock',t.id)&&W.tdc.id===t.id,'the target locked');for(let i=0;i<120;i++)P.step(1);const so=W.solution();check(so.ok,'the TDC has a solution ('+(so.why||'ok')+')');
 check(P.order('fire','next')&&W.score.fired===1&&W.torps.length===1,'a torpedo fired');let hit=false;for(let i=0;i<200&&!hit;i++){P.step(1);hit=W.score.hits>0;}check(hit,'and it hits');
 {const P2=SEA.create({G,mission:{kind:'convoy',choices:{sub:3,crew:1,convoy:0,escort:1,time:1,period:2}},rules:RU,realism:{boxes:{}},seed:4}),B2=P2.world.boat;
  P2.world.charges.push({x:B2.x+3,z:B2.z,y:0,set:B2.depth+1,t:0});for(let i=0;i<20;i++)P2.step(1);check(B2.hull===1&&B2.leak===0&&!B2.lost,'Vulnerable Boat off: a depth charge beside her does no harm at all (no hull lost, no leak)');}
 /* the radio log (RADIOLOG.DAT's messages, given here by hand): each comes in when the mission's date and hour pass it, an important one announced */
 {const mk3=radio=>SEA.create({G,mission:{kind:'convoy',day:15000,choices:{sub:3,crew:1,convoy:0,escort:1,time:1,period:2},radio},rules:RU,realism:{boxes:{}},seed:4});
  const C9=require('../aotd/aotdcareer.js'),st=mk3([]).radioState().start,at=m=>{const d=Math.floor(m/1440),D=C9.date(d),r=m-d*1440;return {y:D.y,m:D.m,d:D.d,h:Math.floor(r/60),mi:r%60};};
  const P3=mk3([Object.assign(at(st-30),{important:false,text:'Before.'}),Object.assign(at(st+20),{important:true,text:'BdU.  Ours.'})]);for(let i=0;i<30*60&&!P3.over;i++)P3.step(1);const R9=P3.log.filter(l=>l.kind==='radio').map(l=>l.text);
  check(R9.includes('BdU.  Ours.')&&!R9.includes('Before.')&&R9.some(t=>/Important radio|urgent signal/.test(t)),'a radio message comes in at its own date and hour, not one from before the mission: '+JSON.stringify(R9.slice(-2)));}
 /* what damage does (0x2C14, damage.yaml effects) and the water (0xC09C kind 4) */
 {const mk=crew=>SEA.create({G,mission:{kind:'convoy',choices:{sub:3,crew,convoy:0,escort:1,time:1,period:2}},rules:RU,realism:{boxes:{'vulnerable-boat':true}},seed:5});
  const P3=mk(0),B3=P3.world.boat,D3=P3.damage,part=id=>D3.parts.find(p=>p.id===id);P3.step(1);const E0=Object.assign({},P3.effects);
  part('propellers').damage=100;part('rudders').damage=50;part('battery-aft').damage=100;P3.step(1);P3.step(1);const E1=P3.effects;
  check(E0.water_leak===150&&E0.diesel_speed===0&&E1.diesel_speed===700&&E1.motor_speed===700&&E1.turning===250&&E1.battery===500&&E1.noise===500&&B3.fx.batteryCap===1-500/1024&&B3.battery<=B3.fx.batteryCap+1e-9,
    'damage\'s effects by 0x2C14: the propellers take 70% of both speeds and add noise, the rudders half the turn at 50%, a battery half the charge ('+JSON.stringify(E1)+')');
  part('propellers').damage=0;part('rudders').damage=0;part('battery-aft').damage=0;
  /* an unhurt boat: the pumps keep the water out above 150 m; below 200 m it gathers (32768/16384 x (150/1024)^2 a minute) */
  B3.order('telegraph','1/3');B3.depth=100;B3.ballast=1;B3.surfaced=false;B3.orders.depth=100;for(let i=0;i<60;i++)P3.step(1);const dry=P3.bilge;
  B3.depth=230;B3.orders.depth=230;P3.bilge=0;for(let i=0;i<60;i++){B3.depth=230;P3.step(1);}const wet=P3.bilge;
  const dd=230-B3.spec.draft,fz=16384+(8192-16384)*(dd-200)/50;check(dry===0&&Math.abs(wet-32768/fz*Math.pow(150/1024,2))<.004,'the water: none gathers at 100 m, about '+(wet*100).toFixed(1)+'% of the bilge a minute at 230 m (the pumps do nothing below 200 m)');
  const P4=mk(2),B4=P4.world.boat;P4.step(1);B4.depth=230;B4.ballast=1;B4.surfaced=false;B4.orders.depth=230;for(let i=0;i<60;i++){B4.depth=230;P4.step(1);}
  check(Math.abs(P4.bilge-wet/4)<.002,'an elite crew lets in a quarter of it (0xBB5F)');
  for(const id of ['hull-aft','hull-engines'])part(id).damage=100;P3.bilge=0;B3.depth=60;B3.orders.depth=60;for(let i=0;i<120;i++){P3.step(1);}
  check(P3.effects.water_leak===1024&&P3.bilge>.5&&P3.log.some(l=>/too much water/i.test(l.text)),'two wrecked hull parts flood her even at 60 m, and the chief engineer says so ('+(P3.bilge*100).toFixed(0)+'% bilge)');}
 /* the merchants' guns (0x2F859, 0x1BCD4): at a surfaced boat they see, the first shot 8 reloads on (12 to 15.75 s each) */
 {const P7=SEA.create({G,mission:{kind:'convoy',choices:{sub:3,crew:1,convoy:0,escort:0,time:1,weather:0,period:2}},rules:RU,realism:{boxes:{}},seed:7}),W7=P7.world,B7=W7.boat,m=W7.convoy.merchants[0];
  B7.x=m.x+1500;B7.z=m.z;B7.depth=B7.spec.draft;B7.surfaced=true;B7.ballast=0;let t=0;while(t<300&&!W7.events.some(e=>e.type==='gun'&&W7.ships.some(q=>q.id===e.by&&q.kind!=='escort'))){B7.x=m.x+1500;B7.z=m.z;P7.step(1);t++;}
  const shot=W7.events.find(e=>e.type==='gun'&&W7.ships.some(q=>q.id===e.by&&q.kind!=='escort'));
  check(shot&&t>=96&&P7.log.some(l=>/merchant is (firing at us|shooting back)/i.test(l.text)),'an armed merchant fires at a surfaced boat 1.5 km off, the first shot 8 reloads on ('+t+' s), and the crew say so');}
 /* contact broken (0x105F4): every ship more than 30 km off at a quarter-hour's look ends the mission; not while one is near */
 {const mk=()=>SEA.create({G,mission:{kind:'convoy',choices:{sub:3,crew:1,convoy:0,escort:1,time:1,period:2}},rules:RU,realism:{boxes:{}},seed:6});
  const P5=mk(),W5=P5.world,B5=W5.boat;B5.x+=200000;P5.speed=64;let t=0;while(!P5.over&&t<4000){P5.step(10);t+=10;}
  const P6=mk(),W6=P6.world,B6=W6.boat,c=W6.convoy.merchants[0];P6.speed=64;let t6=0;while(!P6.over&&t6<4000){B6.x=c.x+2000;B6.z=c.z;P6.step(10);t6+=10;}
  check(P5.over&&P5.over.broken&&/broken contact|contact lost/i.test(P5.over.why)&&W5.time>=1800&&W5.time<1900&&!P6.over,'contact broken: the mission over at the half hour\'s look with every ship beyond 30 km ('+Math.round(W5.time)+' s), not with one 2 km off');}
 /* the manual's detection rules (documented, not yet found in the program), figures from sea.yaml */
 {const ES=require('../sea/escort.js'),mk=(lv,crew)=>SEA.create({G,mission:{kind:'convoy',choices:{sub:3,crew,convoy:0,escort:1,time:1,period:5}},rules:RU,realism:{boxes:{},combat:lv},seed:9});
  const P3=mk(3,1),W3=P3.world,B3=W3.boat,e=W3.convoy.escorts[0];B3.surfaced=false;B3.depth=60;e.speed=8*1852/3600;
  const put=(dist,hd)=>{B3.x=e.x+Math.sin(e.heading)*dist;B3.z=e.z-Math.cos(e.heading)*dist;B3.heading=hd;};
  put(1200,e.heading+Math.PI/2);for(const s of W3.ships)if(s.kind==='merchant')s.x+=1e6;const side=ES.asdic(e,B3,W3.env());put(1200,e.heading);const end=ES.asdic(e,B3,W3.env());
  check(end<side*.7&&end>0,'ASDIC hears a boat end-on less well ('+Math.round(end)+' m against '+Math.round(side)+' m beam-on)');
  /* (the hydrophones are now the program's: speed and depth by its table; the masking is still the manual's) */
  B3.engine='electric';B3.speed=6*1852/3600;const h0=ES.hear(e,B3,W3.env());B3.speed=2.5*1852/3600;const h1=ES.hear(e,B3,W3.env());
  check(h1<h0,'a slower boat is quieter ('+Math.round(h1)+' m against '+Math.round(h0)+' m)');B3.speed=7.6*1852/3600;const h1b=ES.hear(e,B3,W3.env());B3.depth=230;const h2=ES.hear(e,B3,W3.env());check(h2<h1b,'hydrophones poor below 200 m');B3.depth=60;
  const m=W3.convoy.merchants[0];m.x=B3.x+300;m.z=B3.z;const h3=ES.hear(e,B3,W3.env());check(W3.env().masked&&h3<h1b,'a merchant\'s noise masks the boat');
  P3.order('silent',true);B3.orders.telegraph='flank';B3.orders.depth=60;B3.ballast=1;for(let i=0;i<300;i++){B3.step(1,{W:W3.W,t:i});}check(B3.kn<=2.05,'silent running holds her to about 2 knots ('+B3.kn.toFixed(1)+')');P3.order('silent',false);
  check(W3.mods.radar>0&&ES.sight(e,Object.assign(Object.create(B3),{surfaced:true,lost:null,wake:()=>0,scope:{}}),{light:0,sea:0,vis:1,mods:W3.mods})>=W3.mods.radar*.99,'late in the war an escort\'s radar finds a surfaced boat at night');
  {const m2=W3.convoy.merchants[1],q=Math.trunc(m2.tons/8);check(m2.strength>=q-Math.trunc(q/3)&&m2.strength<q-Math.trunc(q/3)+(q>>1),'a merchant\'s strength by the simulator\'s rule ('+m2.strength+' for '+m2.tons+' tons)');
   const r=W3.hitRule(m2,'torpedo');check(r.sink===true,'one torpedo sinks a '+m2.tons+'-ton merchant (800 and up off her strength)');
   const m3=W3.convoy.merchants[2],s0=m3.strength;W3.hitRule(m3,'shell');check(s0-m3.strength>=15&&s0-m3.strength<35,'a shell takes 15 to 34 off on Expert ('+(s0-m3.strength)+')');}
  {const G=W3.mods.asdic,e2={x:0,z:0,heading:0,speed:3},b2={x:0,z:-1500,depth:60,heading:Math.PI/2,surfaced:false,lost:null},env={sea:0,mods:W3.mods,blasts:[],time:0};
   const beam=ES.asdicGame(e2,b2,env,G);b2.heading=0;const end=ES.asdicGame(e2,b2,env,G);env.blasts=[{t:0,x:0,z:-1400}];const st=ES.asdicGame(e2,b2,env,G);b2.depth=1500;const steep=ES.asdicGame(e2,b2,{sea:0},G);
   check(Math.abs(beam-2500)<1&&end>227&&end<400&&st<end*.6&&steep===0,'the program\'s ASDIC: 2,500 m beam-on, about '+Math.round(end)+' m end-on near the surface, less in water stirred by a charge, none steeper than 25 degrees');}
  {const G=W3.mods.hydro,e2={x:0,z:0,heading:0,speed:3},b2={x:0,z:-500,depth:40,heading:0,surfaced:false,lost:null,speed:7.6*.5144},env={sea:0,mods:W3.mods,blasts:[],time:0};
   const fast=ES.hearGame(e2,b2,env,G);b2.speed=2*.5144;const slow=ES.hearGame(e2,b2,env,G);b2.speed=7.6*.5144;b2.depth=220;const deep=ES.hearGame(e2,b2,env,G);
   check(fast>500&&slow===0&&deep===0,'the program\'s hydrophones: a boat at 7.6 knots heard '+Math.round(fast)+' m off, at 2 knots not at all, nor below 200 m');}
  {const T=W3.tdc,own={x:0,z:0},far={x:0,z:-5000,course:1,speed:5},near={x:0,z:-200,course:1,speed:5};T.lock('a',far,own);const e=T.estimate(own).error;T.observe(60,far,own,6);const e2=T.estimate(own).error;
   T.lock('b',near,own);const n=T.estimate(own).error;const g=T.skill.game;
   check(e.range>=0&&e.range<=g.range*g.scale+1e-9&&e.course>=0&&e.course<=g.course*g.scale+1e-9&&e2.range===e.range&&n.range===0&&n.course===0,'the program\'s TDC: errors thrown once on locking, up to 11% of the range and 23 degrees at 5 km, kept while watched, none within 250 m');T.unlock();
  {const T=W3.tdc,own={x:0,z:0};let worst=0;for(let i=0;i<60;i++){T.lock('c'+i,{x:0,z:-5000,course:1,speed:9,top:9.5},own);worst=Math.max(worst,T.estimate(own).speed);}T.unlock();
   check(worst<=9.5*1.125+1e-9&&worst>9.5,'the guessed speed never more than 9/8 of her top speed ('+worst.toFixed(2)+' m/s for a top of 9.5)');}}
  const P0=mk(0,2);check(P0.world.damageScale<W3.damageScale&&P0.world.tdc.skill.err<W3.tdc.skill.err&&P0.world.mods.sight<W3.mods.sight&&P0.chartDetail==='all'&&P3.chartDetail==='contacts','Easy and an elite crew: less damage, a better TDC, the boat harder to see, the whole convoy on the chart');}
 const S=ST.create(SH.assets(()=>null),{words:{}});for(const s of ST.STATIONS){const D=S.draw(s,P,{status:true,menu:-1});check(D.px.length===64000,'the '+s+' station is drawn, with no files');}
 {const t1=S.hit('chart',13+42*1+20,195,P,{menu:-1}),t0=S.hit('chart',13+20,195,P,{menu:-1}),sub=S.hit('chart',160,200-16-7*10-4+4,P,{menu:1}),c=S.hit('control',((320-126)>>1)+42+20,195,P,{menu:-1});
  check(S.TABS.map(t=>t.id).join()==='control,crew,speed,course,time,depth,map'&&t1.menu===1&&t0.pick==='stations'&&t0.value==='control'&&sub&&sub.ui&&sub.ui.sub==='depth'&&c.menu===1&&S.TABS_CONTROL.length===3,
    'the bar as the original\'s: the control room, the voice tubes (the Chief Engineer opens the depth orders), telegraph, compass, clock, depth, the globe; the control room\'s own three');}}
/* ---- music: an AdLib .BNK of one instrument, and a song of one note */
/* ---- air cover (aotdgame.js carrierGroup): an escort carrier in service, cruisers and escorts 4.1 to 8.2 km off */
{const G={warships:[{cls:'escort carrier',clsN:5,from:2,until:2,name:'A'},{cls:'light cruiser',clsN:0,from:0,until:7,name:'C'}],escorts:[{name:'E',from:0}]};let q=1;const R=()=>{q=(q*16807)%2147483647;return q/2147483647;};
 const g=GM.carrierGroup(G,2,R,RU.sea.air_cover),none=GM.carrierGroup(G,4,R,RU.sea.air_cover);
 check(g&&g.carrier.name==='A'&&g.cruisers.length>=1&&g.cruisers.length<=4&&g.escorts.length>=2&&g.escorts.length<=10&&g.d>=4096&&g.d<=8190&&none===null,'air cover: a carrier group ('+(g&&g.cruisers.length)+' cruisers, '+(g&&g.escorts.length)+' escorts, '+(g&&Math.round(g.d))+' m off), none when no escort carrier serves');}
/* ---- the escorts' hunt by the simulator's rules (aotd/aotdhunt.js, sea.yaml tactics), over hand-made ships */
{const HU=require('../aotd/aotdhunt.js'),T=RU.sea.tactics;let seq=0;const rnd=()=>{seq=(seq*1103515245+12345)&0x7fffffff;return seq/0x80000000;};
 const H=HU.create(T,RU.sea.aircraft_attack,{R:rnd,period:4,level:3});
 const set=[];for(let i=0;i<200;i++)set.push(H.setting(45));check(H.setting(10)===25&&Math.min(...set)>=25&&Math.max(...set)<=65&&Math.max(...set)>60,'a charge\'s setting by 0x1C1A4: 25 m for a shallow boat, 25 to 65 m for one at 45 m');
 const deep=[];for(let i=0;i<200;i++)deep.push(H.setting(120));check(Math.min(...deep)>=80&&Math.max(...deep)<=160,'and within 40 m either way of a boat at 120 m');
 check(T.states.length===11&&T.states.every(r=>r.length===16)&&T.states[0][7]===2&&T.states[2][11]===4&&T.states[4][13]===6&&T.states[0][15]===10&&T.states[7][12]===0,'the states\' table: a contact into SONAR_SEARCH, the run into DEPTH_CHARGE_ATTACK, a box search, a radar contact, a partner home');
 /* the radar: a surfaced Type VIIC (5 m) beam-on and end-on; a raised periscope (2 m); beyond the horizon nothing */
 const beam=H.radarReach(3704000,500,5000,Math.PI/2),end=H.radarReach(3704000,500,5000,0),mast=H.radarReach(3704000,200,5000,Math.PI/2),far=H.radarReach(3704000,500,30000,Math.PI/2);
 check(Math.abs(beam-37040*385/1024)<1&&Math.abs(end-beam)<1&&Math.abs(mast-37040*172/1024)<1&&far===0,'the escorts\' radar by 0x37270: 13.9 km on a surfaced boat (5 m: 385/1024 of the 37 km set) whatever her aspect, 6.2 km on a raised mast (2 m), nothing past the horizon ('+Math.round(beam)+', '+Math.round(end)+', '+Math.round(mast)+' m)');
 /* one escort, a boat at 80 m ahead of her: contact, the run in at top speed with a charge rolled, the pattern on arriving */
 const mk=(x,z,h)=>({id:'e'+x,kind:'escort',x,z,heading:h,speed:12*0.5144,length:90,spec:{top:30,turn:230,draft:3},ai:{mode:'station',t:0},flood:0,gone:false,steer(c,k){this.course=c;this.want=k;}});
 const e=mk(0,0,0),b={x:0,z:-700,depth:80,heading:Math.PI/2,speed:1,surfaced:false,lost:null,spec:{draft:4.7,length:67,beam:6.2},scope:{up:false},noise:()=>.3,orders:{telegraph:'1/3'},wake:()=>0};
 const W={time:0,charges:[],events:[],alarm:null,alert:false};const env={light:1,sea:0,vis:1,mods:{asdic:Object.assign({},RU.sea.asdic,{least_m:227.27,most_m:2500,steep_m:2272.73,deaf_kn:16,held:1,cone_deg:80}),hydro:RU.sea.hydrophones}};
 H.init(e,W);const g=e.ai.g;g.L.ready=0;let ran=false,dropped=0,pattern=false;
 for(let t=0;t<200;t++){W.time=t;H.escort(e,b,env,1,W);if(g.st===4)ran=true;const v=(e.want||0)*0.5144;e.speed+=(v-e.speed)*.2;e.heading=e.course===undefined?e.heading:e.course;e.x+=Math.sin(e.heading)*e.speed;e.z-=Math.cos(e.heading)*e.speed;
   if(W.charges.length>dropped){if(W.charges.length-dropped>=5)pattern=true;dropped=W.charges.length;}if(pattern)break;}
 const P5=W.charges.slice(-5);
 check(ran&&pattern&&g.L.n===100-1-6&&g.L.ready>W.time+590,'one escort: the contact, the run in, a charge rolled on starting it, then the pattern of five (six counted), the throwers 10 minutes reloading');
 check(P5.slice(0,4).every(c=>Math.abs(Math.hypot(c.x-e.x,c.z-e.z)-50)<25)&&P5.every(c=>c.set>=25),'the four throwers\' charges about 50 m out, every setting 25 m or deeper');
 check(g.st===2||g.st===6,'after her pattern: a box search ('+H.STATES[g.st]+')');
 /* the aircraft's attack: lined up, down to 50 m, the stick of four at 25 m */
 const Wa={charges:[],events:[],alert:false},bs={x:0,z:0,depth:4,surfaced:true,lost:null,heading:0,spec:{draft:4,length:67,beam:6},wake:()=>0,damage(){}};
 const p=H.plane({name:'T',kmh:300,charges:4},{x:6000,z:0},AIR.plane({name:'T',kmh:300,charges:4,stick:4},{x:6000,z:0,heading:-Math.PI/2,alt:400,time:3000}));let low=1e9;
 let rel=null,t3=null;for(let t=0;t<1200&&Wa.charges.length<4;t+=.25){p.step(.25,bs,{light:1,vis:1,sea:0},Wa);if(p.mode==='attack')low=Math.min(low,p.alt);if(p.phase===3&&t3===null){t3=p.t;rel=p.relAt-p.t;}}
 check(Wa.charges.length===4&&Wa.charges.every(c=>c.set===25&&c.sink===3)&&low<=55,'an aircraft\'s run by 0x3FFBC: down to 50 m, a stick of four set at 25 m sinking at 3 m/s ('+Wa.charges.length+')');
 check(Wa.charges.length===4&&Math.abs(Math.hypot(Wa.charges[3].x-Wa.charges[0].x,Wa.charges[3].z-Wa.charges[0].z)-150)<5,'the stick\'s charges 50 m apart along the track');
 const near=Wa.charges.length?Math.min(...Wa.charges.map(c=>Math.hypot(c.x-bs.x,c.z-bs.z))):1e9;AIRSTICK=near;
 check(near<80,'as seen in DOSBox (both runs seen damaged the surfaced boat), the stick falls across her ('+Math.round(near)+' m from her)');
 /* 0x40460 as read (aim: read): the release set within 1 km for the intercept less 10 s plus 0..5 s (at 222 km/h, 1 km is 16.2 s: 6.2 to 11.2 s) */
 {const Hr=HU.create(T,Object.assign({},RU.sea.aircraft_attack,{aim:'read'}),{R:rnd,period:4,level:3}),Wr={charges:[],events:[],alert:false},br=Object.assign({},bs);
  const pr=Hr.plane({name:'T',kmh:300,charges:4},{x:6000,z:0},AIR.plane({name:'T',kmh:300,charges:4,stick:4},{x:6000,z:0,heading:-Math.PI/2,alt:400,time:3000}));let rr=null;
  for(let t=0;t<1200&&Wr.charges.length<4;t+=.25){pr.step(.25,br,{light:1,vis:1,sea:0},Wr);if(pr.phase===3&&rr===null)rr=pr.relAt-pr.t;}
  const nr=Wr.charges.length?Math.min(...Wr.charges.map(c=>Math.hypot(c.x-br.x,c.z-br.z))):1e9;
  check(rr!==null&&rr>=6&&rr<=11.4&&nr<450,'the release by 0x40460 as read (kept as aim: read): the intercept\'s time less 10 s plus up to 5 s ('+(rr&&rr.toFixed(1))+' s), short of her by up to about 420 m ('+Math.round(nr)+' m)');}}
 /* the aircraft's guns (0x40684): rounds that strike but do no harm */
{let sq=7;const H=require('../aotd/aotdhunt.js').create(RU.sea.tactics,RU.sea.aircraft_attack,{R:()=>{sq=(sq*16807)%2147483647;return sq/2147483647;},period:4,level:3,guns:RU.sea.guns});
 {const Wg={charges:[],events:[],alert:false};let hurt=0;const bg={x:0,z:0,depth:4,surfaced:true,lost:null,heading:0,spec:{draft:4,length:67,beam:6},wake:()=>0,damage(){hurt++;}};const pg=H.plane({name:'G',kmh:300,charges:0},{x:3000,z:0},AIR.plane({name:'G',kmh:300,charges:0},{x:3000,z:0,heading:-Math.PI/2,alt:50,time:3000}));
  pg.mode='attack';pg.phase=2;pg.left=0;for(let t=0;t<60;t+=.25)pg.step(.25,bg,{light:1,vis:1,sea:0},Wg);const shots=Wg.events.filter(e=>(e.type==='gun'||e.type==='spark')&&e.air);
  check(shots.length>=3&&hurt===0&&!Wg.events.some(e=>e.type==='shell hit'),'an aircraft\'s guns: a round every 4.17 s and no harm ('+shots.length+' rounds)');}
 /* the escorts' guns (0x1BCD4): laid shots grow as the aim closes, fewer far off; misses 40 m and more off, mostly short */
 {const G=H.GN,o1={},b1={id:'B',x:0,z:-1000},s1={x:0,z:0,heading:0};const first=H.gunShot({},s1,b1);let laid=0,far=0;for(let k=0;k<200;k++){const o={};for(let i=0;i<40;i++)H.gunShot(o,s1,b1);if(H.gunShot(o,s1,b1).laid)laid++;}
  for(let k=0;k<200;k++){const o={};for(let i=0;i<40;i++)H.gunShot(o,s1,{id:'B',x:0,z:-4000});if(H.gunShot(o,s1,{id:'B',x:0,z:-4000}).laid)far++;}
  const miss=[];for(let k=0;k<300;k++){const sh=H.gunShot({},s1,b1);if(!sh.laid)miss.push(Math.hypot(sh.x,sh.z+1000)*(Math.hypot(sh.x,sh.z)<1000?-1:1));}
  check(first&&laid>80&&laid<140&&far>10&&far<45,'escorts\' guns by 0x1BCD4: after 40 shots half laid at 1 km ('+laid+'/200), an eighth at 4 km ('+far+'/200)');
  check(miss.every(m=>Math.abs(m)>=40&&Math.abs(m)<=123)&&miss.filter(m=>m<0).length>miss.length*.65&&!H.gunShot({},s1,{id:'B',x:0,z:-9000})&&!H.gunShot({},{x:0,z:0,heading:Math.PI},b1),'misses 40 to 122 m off, three in four short; none beyond 8 km or astern');
  const Wq={time:0,events:[],shells:[]},e1={id:'e1',x:0,z:0,heading:0,ai:{}};let fired=[];for(let t=0;t<80;t+=.5){Wq.time=t;if(H.gunAt(e1,b1,Wq,'escort'))fired.push(t);}
  check(fired.length>=4&&Math.abs(fired[0]-48)<1&&Math.abs(fired[1]-fired[0]-6)<.6,'the gun\'s first shot 8 reloads after it has her, then one each 6 s ('+fired.slice(0,3).join(', ')+')');}}
{global.RabAotd=R;const SN=require('../aotd/aotdsound.js'),rec=new Array(30).fill(0);rec[2+1]=7;rec[2+3]=10;rec[2+8]=5;rec[15+1]=1;rec[15+3]=15;rec[4]=3;rec[29]=2;
 const bnk=new Uint8Array([0,0,...str('ADLIB-',6),...u16(1),...u16(1),...u32(20),...u32(32),...new Array(12).fill(0),...rec]);const B=SN.bankBNK(bnk,null),p=B.get(0);
 check(B.size===1&&p.mod[0]===7&&p.mod[1]===5&&p.mod[2]===0xa0&&p.car[2]===0xf0&&p.car[4]===2&&p.fb===7,'an AdLib .BNK instrument read into the shared player\'s registers');
 const sg=SN.song({tracks:[{events:[{t:0,status:0x90,d1:60,d2:100},{t:120,status:0x80,d1:60,d2:0}]}]});check(sg[0].type==='on'&&sg[0].dur===120&&sg[sg.length-1].type==='end','an HMP note on and off made one note with its length');}
/* ---- the player's own copy */
const dir=process.env.AOTD_DIR;
if(!dir)console.log('AOTD_DIR is not set: the parts that need the game\'s files are skipped.');
else{const rd=f=>new Uint8Array(fs.readFileSync(path.join(dir,f)));const sim=R.dyn(rd('SIM/AOD.DYN')),sh=R.dyn(rd('SHELL/SW/SHELLVOL.DYN'));
  const get=nm=>{nm=nm.toLowerCase();if(sim.has(nm))return sim.get(nm);if(sh.has(nm))return sh.get(nm);for(const p of ['SIM','SHELL/SW']){const f=path.join(dir,p,nm.toUpperCase());if(fs.existsSync(f))return rd(path.join(p,nm.toUpperCase()));}return null;};
  const G=GM.read(get,RU.sea);check(!G.warnings.length,'every table read ('+G.warnings.join(' ')+')');
  {const BD=require('../aotd/aotdbdu.js'),LT=Buffer.from(get('language.txt')||rd('SIM/LANGUAGE.TXT')).toString('latin1').replace(/\r/g,'').split('\n'),sect=k=>{const i=LT.indexOf(k),o=[];if(i>=0)for(let j=i+2;j<LT.length&&LT[j]!=='';j++)o.push(LT[j]);return o;};
   const misc=sect('MISC:'),odd=sect('ODD_TEXT:');
   check(G.portList.length>=10&&G.portPairs.length>=10&&G.grid.every(g=>g.code.startsWith(g.name.slice(0,2))&&g.layout>=0&&g.layout<=16),'PORTLIST, PORTPAIR and GRID.DAT\'s cuts read');
   check(G.grid.every(g=>{const la=(g.lat+g.lat2)/2,lo=(g.lon+g.lon2)/2,m=[Math.floor(la*60),Math.floor(lo*60)],f=G.grid.find(q=>m[0]<=q.top&&m[0]>=q.bottom&&m[1]>=q.west&&m[1]<=q.east),s=BD.grid(G,la,lo);return s.length===6&&s.startsWith(f.code.slice(0,2));})&&BD.grid(G,-60,0)==='XXXXXX','every grid square\'s middle has a four-figure square of the first square holding it (as the program looks them up); off the chart "XXXXXX" (0x3B648)');
   let sd=11;const Rn=()=>{sd=(sd*16807)%2147483647;return sd/2147483647;};const B=BD.create({G,period:4,words:{misc,odd},rules:RU.sea,R:Rn,boat:()=>({lat:47,lon:-20}),light:()=>.2,vis:()=>.9});
   const got=[];for(let t=0;t<30*86400;t+=900)got.push(...B.step(t));
   const io=new RegExp('^'+misc[141].trim()+' [A-Z]{2}\\d{4}\\n('+misc[18].trim()+'|'+misc[19].trim()+')'),crs=new RegExp('^'+misc[141].trim()+' [A-Z]{2}\\d{4}\\n'+odd[25].split('%d')[0]);
   check(B.convoys.length>5&&got.length>=3&&got.every(m=>m.kind==='bdu'?io.test(m.text)&&/\nBdU$/.test(m.text):m.kind==='uboat'?(io.test(m.text)&&/\nU-\d+$/.test(m.text))||(crs.test(m.text)&&!/U-/.test(m.text)):crs.test(m.text)),
     'BdU\'s traffic over a month of a war patrol in the Crescendo: '+got.length+' reports in the program\'s three forms, in the player\'s words');
   /* round 15: the convoys' make-up, smoke, BdU's orders and answers */
   check(B.convoys.every(c=>c.mk&&c.mk.merchants>=5&&c.mk.merchants<60&&c.mk.escorts>=0)&&B.smokeReach(B.convoys[0],20000)>5000,'each convoy has the program\'s make-up (merchants 5 to 59, escorts) and a smoke reach ('+Math.round(B.smokeReach(B.convoys[0],20000))+' m at 20 km)');
   let dp=0;const B2=BD.create({G,period:4,number:99,words:{misc,odd,dlg:sect('DLG:')},rules:RU.sea,R:Rn,boat:()=>({lat:47,lon:-20}),light:()=>.2,vis:()=>.9,depth:()=>dp,square:()=>'AM12',patrolSquare:()=>'BE34'});
   const s1=B2.request(0,{fuel:100,fuelCap:100,torps:12}),s2=B2.request(1,{fuel:100,fuelCap:100,torps:12});const rep=[];for(let t=0;t<7200;t+=60)rep.push(...B2.step(t));
   check(s1.text.endsWith('U-99')&&s1.text.startsWith(misc[16])&&s2.text.startsWith(misc[21])&&rep.some(m=>m.kind==='reply'&&m.code===0x20&&m.square==='BE34')&&B2.state===2,'the Status Report and Request Orders in the program\'s lines; BdU answers with a new patrol square within the half hour to an hour and a half ('+JSON.stringify(rep.map(m=>m.text))+')');
   dp=50;B2.request(1,{fuel:100,fuelCap:100,torps:0});const r2=[];for(let t=7200;t<9000;t+=60)r2.push(...B2.step(t));dp=0;for(let t=9000;t<11000;t+=60)r2.push(...B2.step(t));
   check(r2.length===1&&r2[0].code===0x36&&B2.state===0&&r2[0].text.includes(odd[28]),'no torpedoes left: BdU sends her home, the answer waiting while she is deep (0x2B05B)');
   const B3=BD.create({G,period:4,number:7,words:{misc,odd},rules:RU.sea,R:Rn,boat:()=>({lat:47,lon:-20}),light:()=>1,vis:()=>.9});const r3=B3.request(3,{results:{merchants:2,tons:20000,warships:0}});const r4=[];for(let t=0;t<9000;t+=60)r4.push(...B3.step(t));
   check(r3.text.startsWith(odd[20])&&r4.some(m=>m.code===0x2e&&m.text.includes(odd[13])),'Battle Results graded (0xDBC0): 20,000 tons is a "good job" (0x2E)');}
  /* RANK.DDA (round 13): the uniform, not a one-colour mask; frames 0 to 5 shown, the seventh (the loop's way back) not */
  {const D=R.dda(get('rank.dda')),cols=f=>new Set(f).size;check(D.frames.length===7&&D.bg===1&&cols(D.frames[5])>200&&cols(D.frames[6])===1&&R.dda(get('medal.dda')).frames.every(f=>cols(f)>40),
     'RANK.DDA read as the uniform (frame 6: '+cols(D.frames[5])+' colours; its last puts the screen back), the medal films too');}
  /* the instruments' popups, the crew's report and the chart's rings drawn as the original's (aotd/aotdstations.js) */
  {const AS=SH.assets(get),S=ST.create(AS,{words:{menu:[],misc:[]},G}),Pq=SEA.create({G,mission:{kind:'convoy',choices:{sub:3,crew:1,convoy:0,escort:1,time:1,weather:0,period:2}},rules:RU,realism:{boxes:{}},seed:3});
   const sp=AS.pics('speedind.bmp')[0],D1=S.draw('chart',Pq,{menu:2,status:true}),same1=[...Array(40)].every((_,k)=>{const x=10+k*4,y=5+k%80;return sp.px[y*sp.w+x]===0||D1.px[(70+y)*320+40+x]===sp.px[y*sp.w+x];});
   const hs=[S.hit('chart',70,112,Pq,{menu:2}),S.hit('chart',92+30,113-12,Pq,{menu:2}),S.hit('chart',92,85,Pq,{menu:3}),S.hit('chart',88,105,Pq,{menu:4}),S.hit('chart',53+40-30,40+70,Pq,{menu:5}),S.hit('chart',300,10,Pq,{menu:2})];
   check(same1&&hs[0].pick==='speed'&&hs[0].value==='back'&&hs[1].value==='flank'&&hs[2].order==='course'&&Math.abs(hs[2].value)<.05&&hs[3].pick==='time'&&hs[3].value===2&&hs[4].order==='depth'&&hs[5].menu===-1,
     'the telegraph, compass and depth gauge and the clock open as the original\'s popups (SPEEDIND, HEADIND, DEPTHIND, CLOCK at 40,70 and 8,20), each dial pressed gives its order ('+JSON.stringify(hs.map(h=>h.value===undefined?h.menu:h.value))+')');
   const fc=AS.pics('faces.bmp'),D2=S.draw('chart',Pq,{menu:-1,report:{text:'Torpedo hit, sir!',face:8}});const f=fc[16];let fsame=0;for(let y=0;y<6;y++)for(let x=0;x<20;x++)if(D2.px[(121+y)*320+15+x]===f.px[y*f.w+x])fsame++;
   check(fsame>100&&S.faceFor('Torpedo hit, sir!')===8&&S.faceFor('Smoke, bearing 40.')===7&&S.faceFor('Plane spotted, bearing 89!')===7&&S.crewName(7)==='First Watch Officer'&&S.faceFor('Too deep, sir.')===1&&S.faceFor('x','radio')===3&&S.hit('chart',150,150,Pq,{report:{text:'x'}}).ui.report===null,'the crew\'s report as the original\'s popup: the speaker\'s face (FACES.BMP) at 15,121, his title (CREW:) and the words; the first watch officer reports a plane, the navigator too deep (as seen in it running); a press puts it away');
   const D3=S.draw('chart',Pq,{menu:-1,chartZoom:4}),rd=[];const pal=D3.pal;for(let y=6;y<169;y++)for(let x=6;x<247;x++){const c=D3.px[y*320+x]*4;if(pal[c]>180&&pal[c+1]<60&&pal[c+2]<60&&y>25)rd.push([x,y]);}
   const xs=rd.map(q=>q[0]),ys=rd.map(q=>q[1]),rw=Math.max(...xs)-Math.min(...xs),rh=Math.max(...ys)-Math.min(...ys);
   {global.RabAotd=R;let CP=null;const S2=ST.create(AS,{words:{menu:[],misc:[]},G,chartPx:()=>CP||(CP=R.chart(n=>AS.file(n)))});Pq.lat=56;Pq.lon=4;const Dn=S2.draw('chart',Pq,{nav:true});
    const cpal=Dn.pal,yel=[...Dn.px].some(v=>cpal[v*4]>240&&cpal[v*4+1]>240&&cpal[v*4+2]<20),tab=S2.hit('chart',13+6*42+10,190,Pq,{}),z=S2.hit('chart',270,15,Pq,{nav:true}),pl=S2.hit('chart',100,100,Pq,{nav:true,navPlot:true});
    check(yel&&tab.ui.nav===true&&tab.value==='chart'&&z.ui.navZ===2&&pl.nav==='plot'&&pl.value.lat>50&&pl.value.lat<60,'the globe opens the navigation map: the game\'s chart in the original\'s colours, the boat, its panel (zoom, arrows, SET COURSE: a plotted point is a place on the globe)');}
   check(rd.length&&Math.abs(rh/rw-122/138)<.03,'the chart\'s ring 7/8 as tall as it is wide, as the original\'s (138 by 122 pixels; ours '+rw+' by '+rh+')');}
  const vii=G.boats[3];check(vii.name==='Type VIIC'&&Math.abs(vii.length-67.1)<.1&&vii.surfKn===17.7&&vii.subKn===7.6&&vii.fuel===113&&vii.tubes.bow===4&&vii.tubes.stern===1,'the Type VIIC from its table: 67.1 m, 17.7 and 7.6 knots, 113 t of fuel, four bow tubes and one stern');
  check(G.torpedoes.length===5&&G.torpedoes[0].wake&&!G.torpedoes[2].wake&&G.torpedoes[0].settings.length===3,'five torpedoes: the steam one with a trail and three settings, the electric ones without');
  {const exe=fs.readFileSync(path.join(dir,'SIM/SUBSIM.EXE')),at=a=>a+0x486a,u32=a=>exe.readUInt32LE(at(a)),u16=a=>exe.readUInt16LE(at(a));
   check(u32(0x36d52)===0x377c9&&u32(0x36d62)===0x58c7&&u32(0x36d67)===0x3d090&&u16(0x167bd)===0x11c7&&u16(0x16811)===0x2d8&&u16(0xba01)===0x7555&&u16(0xba07)===0x8aaa,
     'the ASDIC\'s figures in sea.yaml are the program\'s own (0x36D2C: 22727, 227273, 250000; 0x16774: 25 degrees, the beam\'s 4; 0xB9F8: astern)');
   {const T=[];for(let i=0;i<32;i++)T.push(exe.readInt32LE(at(0x73134)+i*4));check(JSON.stringify(T)===JSON.stringify(RU.sea.hydrophones.reach_cm)&&u16(0x16f2c)===0xfd12,'the hydrophones\' table in sea.yaml is the program\'s (0x73134), and its 7.5 m');}
   {const st=(a,e)=>exe.readInt32LE(at(0x72c50)+a*64+e*4);check(st(0,7)===2&&st(0,11)===4&&st(2,2)===3&&st(4,13)===6&&st(7,12)===0,'the escorts\' states as the docs give them (0x72C50: a contact puts a quiet escort into SONAR_SEARCH, event 11 into DEPTH_CHARGE_ATTACK)');}
   check(exe.slice(at(0x3af65),at(0x3af65)+32).toString('hex')==='8b831c010000b9080000008945fc99f7f98b4dfc03c18b4df83bc17d03894712'&&RU.sea.tdc.speed_cap===1.125,'the guessed speed capped at her top speed and an eighth (0x3AF65)');
   check(u16(0x41622)===RU.sea.tdc.range&&u16(0x4162b)===RU.sea.tdc.course&&u16(0x41634)===RU.sea.tdc.speed&&u32(0x3aedd)===25000&&u32(0x3aee4)===500000,'the TDC\'s errors in sea.yaml are the program\'s (0x41616: 117, 4186, 290; 0x3AD7C: 250 m, 5 km)');
   const AS=RU.sea.asdic;check(AS.least_cm===0x58c7&&AS.steep_cm===0x377c9&&AS.most_cm===0x3d090,'and sea.yaml holds them');}
  {/* the escorts' tactics in sea.yaml against the program (SUBSIM.EXE): its tables and its figures in the code */
   const exe=fs.readFileSync(path.join(dir,'SIM/SUBSIM.EXE')),at=a=>a+0x486a,T=RU.sea.tactics,A=RU.sea.aircraft_attack,i16=(a,n)=>Array.from({length:n},(x,k)=>exe.readInt16LE(at(a)+k*2)),i32=(a,n)=>Array.from({length:n},(x,k)=>exe.readInt32LE(at(a)+k*4));
   const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),code=(a,hex)=>exe.slice(at(a),at(a)+hex.length/2).toString('hex')===hex;
   check(same(i32(0x72c50,176),T.states.flat()),'the escorts\' whole states\' table is the program\'s (0x72C50)');
   check(same(i16(0x7366c,8),T.throwers_deg)&&code(0x1c185,'c60604')&&code(0x1c188,'c6460102')&&code(0x1c18c,'66c746026400')&&code(0x1c2e3,'810600000500'),'the throwers\' bearings (0x7366C), four throwers, two rails, 100 charges and the 10-minute reload are the program\'s');
   check(same([i16(0x79280,8),i16(0x79290,8),i16(0x792a0,8)],T.give_up_min)&&same(i16(0x794b0,4),T.by_level),'the give-up times by crew and part of the war (0x79280) and the Combat Level\'s shares (0x794B0)');
   check(same(i16(0x79480,8),T.hedgehog_by_period)&&same(i16(0x79470,8),T.hfdf_by_period)&&same(i16(0x79460,8),T.foxer_by_period),'the ahead-thrown weapon\'s, HF/DF\'s and the noise-maker\'s chances by the part of the war');
   check(same(i32(0x793f0,8),T.radar_cm)&&same(i16(0x76fbc,30),T.radar_size)&&same(i32(0x76ffc,10),T.horizon_cm)&&exe.readUInt32LE(at(0x17808))===0x383,'the radar\'s reach by the part of the war (0x793F0), its size shares (0x76FBC), its horizon (0x76FFC) and the aerial\'s 899 + 300');
   check(code(0x150ae,'68e2040000')&&code(0x14b0a,'68f4010000')&&code(0x16a88,'6681f94006')&&code(0x14f22,'66817ddcaa2a')&&code(0x14f9b,'817de000800200')&&code(0x14fb4,'817de000800000'),'the speeds (12.5, 5 kn), the deaf 16 kn, the 60 degrees, the 5 minutes and the minute are the program\'s');
   check(code(0x1c1ad,'b83cf6ffff')&&code(0x1c1ba,'81fb9ce6ffff')&&code(0x1c1e5,'b9401f0000')&&code(0x14ab8,'81feb8880000')&&code(0x14ac0,'81fec8af0000')&&code(0x1658a,'810600001e00')&&code(0x15436,'8186c601000080380100'),'the settings\' 25, 65 and 40 m, the ahead-thrown weapon\'s 350 to 450 m and its hour, the box\'s 800 m legs');
   check(code(0x401c5,'6888130000')&&code(0x40197,'3de0930400')&&code(0x401f4,'3d400d0300')&&code(0x40249,'3da0860100')&&code(0x40868,'683cf6ffff')&&code(0x40234,'6844a70500')&&code(0x4001e,'817b44c0971a01')&&A.height_m===50&&A.set_m===25,'the aircraft\'s 50 m, 3 km, 2 km, 1 km, 25 m setting, 222 km/h and 185 km are the program\'s');
   check(code(0x4047a,'81c6abeaffff')&&code(0x40485,'b9aa0a0000')&&code(0x1e19a,'c78691000000b0b9ffff')&&code(0x1db6c,'68501affff')&&A.release_early_s===10&&A.release_throw_s===5&&A.sink_ms===3,'the release 10 s less a throw of 5 s before the intercept, the bomb\'s 3 m/s sinking and 9.8 m/s/s fall are the program\'s');
   {const Gs=RU.sea.guns,SH=RU.sea.shell_harm;check(code(0x1783c,'68cc0c0000')&&code(0x3685f,'6844040000')&&code(0x1bd96,'b800350c00')&&code(0x1be33,'81c1a00f0000')&&code(0x1bcbd,'c1e203')&&code(0x1bf70,'c1f804')&&code(0x406d2,'6850c30000')&&code(0x406d7,'6858f8ffff')&&code(0x23ad5,'b914000000')&&code(0x23ae5,'6683c2f6')&&code(0x4066a,'3d8c080000')&&Gs.reload_s.escort===6&&Gs.reload_s.warship===2&&Gs.reach_m===8000&&Gs.miss_m===40&&SH.base===10&&SH.throw===20,'the guns\' reloads (6 s, 2 s), 8 km, 40 m misses, the aim closing by a sixteenth, the first shot 8 reloads on, the shell\'s harm 10 and a throw of 20, the aircraft\'s round and 4.17 s are the program\'s');}
   {const WA=RU.damage.water,EF=RU.damage.effects;check(code(0xc212,'68cccc0c00')&&code(0xc179,'81c1204e0000')&&code(0xc1a0,'b988130000')&&code(0x12139,'3d00009000')&&code(0x2f86,'6681c1dc05')&&code(0x2c31,'6bc046')&&code(0xbb5f,'66833d235d0a000275')&&code(0x2d87,'6a07b805000000')&&same(i32(0x72328,7),WA.pressure)&&WA.pump===.1&&WA.pump_to_m===200&&WA.pump_full_m===150&&WA.warn===1.125&&EF.water_leak.base===150&&EF.diesel_speed.by.propellers===70&&Object.keys(EF.fuel_leak.by).length===0,'the water (0xC09C): the pressure table, the pumps\' tenth a minute to 150 m and none from 200 m, the warning past 9/8, the leak\'s base 150 and the effects\' weights; the fuel leak reads an unused part (0x2D87) are the program\'s');}
   check(code(0x13469,'81ffc0c62d00')&&code(0x2dbd0,'0500000f00')&&code(0x2b15d,'0500800700')&&code(0x10606,'6a07')&&code(0x13471,'c1f902')&&RU.sea.broken_contact.within_m===30000&&RU.sea.broken_contact.first_s===1800&&RU.sea.broken_contact.every_s===900,'contact broken: 30 km or 1.25 horizons, looked at after half an hour and every quarter hour (ODD_TEXT 7) are the program\'s');}
  check(G.merchants.length===11&&G.escorts.length===10&&G.warships.length===11&&G.planes.length===12,'11 merchants, 10 escorts, 11 warships, 12 aircraft');
  check(G.escorts.find(e=>e.cls==='corvette').charges===72,'the corvette carries 72 depth charges, as the vehicle preview says');
  check(G.patrols.length===16&&G.routes.size===43&&G.convoyRules.length===84,'16 patrol areas, 43 routes, 84 convoy rules');
  /* the career's figures against the menus' own program (SHELL/PS.EXE: its data lie 18490 bytes on from their addresses) */
  {const ps=rd('SHELL/PS.EXE'),K=18490,h=a=>ps[a+K]|ps[a+K+1]<<8,s16=a=>{const v=h(a);return v>32767?v-65536:v;};
   check([0,1,2,3,4,5,6,7].every(i=>s16(0x45700+i*2)===RU.career.score.period_percent[i]),'the parts of the war\'s shares are the program\'s');
   check(RU.realism.boxes.every((b,i)=>s16(0x45acc+i*2)===b.off_percent)&&[0,1,2,3].every(i=>s16(0x45adc+i*2)===RU.realism.combat_level[i]),'the realism shares are the program\'s');
   check(RU.career.new_boat.weights.every((row,p)=>row.every((w,t)=>{const v=ps[0x45de0+K+p*7+t];return (v>127?v-256:v)===w;})),'the new boats\' weights are the program\'s');
   check(RU.career.flotillas.base.every((row,p)=>row.every((w,f)=>{const v=ps[0x45e60+K+p*9+f];return (v>127?v-256:v)===w;})),'the flotillas\' bases are the program\'s');
   check(RU.career.periods.every((P,i)=>s16(0x46928+i*6)===P.start[0]-1900&&s16(0x46928+i*6+2)===P.start[1]&&s16(0x46928+i*6+4)===P.start[2]),'the parts of the war begin when the program says');}
  /* the simulator's figures against its own program (SIM/SUBSIM.EXE: addresses are the file's offsets less 0x486a) */
  {const ex=rd('SIM/SUBSIM.EXE'),D=0x486a,i32=a=>ex[a+D]|ex[a+D+1]<<8|ex[a+D+2]<<16|ex[a+D+3]<<24;
   check([0,1,2,3,4,5,6].every(t=>i32(0x78030+t*4)===RU.sea.loadout.boat_class[t]),'the boats\' classes for LOADOUT.DAT are the simulator\'s');
   const has=(a,bytes)=>bytes.every((v,k)=>ex[a+D+k]===v);
   {const hx=h=>h.match(/../g).map(x=>parseInt(x,16));
    check(has(0x2428,hx('817f4470170000'))&&has(0x2494,hx('817f44d0070000'))&&has(0x24b4,hx('b8c0270900'))&&RU.sea.depth_charge_damage.reach_cm===6000&&RU.sea.depth_charge_damage.lethal_cm===2000&&RU.sea.depth_charge_damage.points===600000,
      'a charge\'s harm to the boat (0x2410): within 60 m (0x1770), destroyed within 20 m (0x7d0), 600000 over the distance in points');
    check(has(0x1e30e,hx('c78691000000f862ffff'))&&has(0x1e2e3,hx('680c81ffff'))&&has(0x1e19a,hx('c78691000000b0b9ffff'))&&RU.sea.tactics.hedgehog_sink_ms===6.7&&RU.sea.tactics.hedgehog_set_m===325&&RU.sea.tactics.sink_ms===3,
      'the ahead-thrown bombs sink 6.7 m/s and are set to 325 m, a charge 3 m/s (0x1E2BC, 0x1E128)');
    check(i32(0x73fbc+0x20)===0x1e228&&has(0x1e228,hx('558bec31c05dc204'))&&i32(0x73fbc+0x3c)===0x1e094&&has(0x164a6,hx('ba85190000'))&&has(0x164a0,hx('b9b80b0000'))&&!/contact:true/.test(fs.readFileSync(path.join(__dirname,'../aotd/aotdhunt.js'),'utf8')),
      'the ahead-thrown bombs have no contact fuse: their kind gives nothing to strike with (0x1E228) and goes off at its setting (0x1E094); thrown 65.3 m/s up, 30 m/s out');
    check(has(0x15886,hx('660500c0'))&&has(0x1588b,hx('6800710200'))&&RU.sea.tactics.abreast_off_m===1600,'a partner keeps 1.6 km off her leader\'s port beam (0x15878)');
    check(has(0x153fb,hx('bb00400000'))&&has(0x15402,hx('bb00c00000'))&&has(0x153f2,[0xe8]),'a box search turns a quarter to starboard or to port by 0x16030 (0x15384)');
    check(has(0x12dc0,hx('b8320000002b8372030000'))&&has(0x22b2,hx('050cfeffff'))&&has(0x13fa4,hx('c7867203000050c30000')),
      'a boat pushed past the bottom lies on it (0x12D9C: 0.5 m above the sea\'s depth less 5 m, 500 m where none is known)');}
   check(has(0x1996f,[0x6b,0xc9,0x18])&&has(0x19988,[0x6b,0xc9,0x30])&&has(0x19965,[0x80,0xe7,0x03])&&has(0x19e02,[0xe8])&&RU.sea.crew_quality.expert_per_period===24,'a crew\'s quality (0x19944, the escorts\' and warships\'): the simulator\'s 24 and 48 times the part of the war against a throw of 0 to 1023');
   const hx=(a,h)=>has(a,[...Buffer.from(h,'hex')]);
   check(hx(0x2e08d,'66833d2b5d0a0000')&&hx(0x2e099,'c6432b01')&&hx(0x1a2cc,'69f2c800000081c600400600')&&hx(0x36561,'6a3e')&&hx(0x36585,'6a3f')&&hx(0x36578,'833dc290090003')&&hx(0x7804,'810300800200')&&RU.sea.air_cover.near_cm===0x64000&&RU.sea.air_cover.step_cm===200,
     'air cover by the simulator: the mission\'s air byte (SIMIN +0x4F) gives the convoy its carrier group 4 to 8 km off, launching PLANE.DAT 62 (and 63 from the fifth part of the war), reports once in 5 minutes');
   {const ps=rd('SHELL/PS.EXE'),K=18490,st=a=>String.fromCharCode(...ps.slice(a+K,a+K+3));check(st(0x457cf)==='air'&&[...ps.slice(0x4d5c,0x4d62)].map(v=>v.toString(16).padStart(2,'0')).join('')==='66a3294e0600','the menus\' program writes the air choice to the mission\'s +0x4F (PS.EXE 0x4D5C)');}
   check(has(0x2fca0,[0xba,0xd0,0x07,0,0])&&has(0x2fcbe,[0xb9,0xe8,0x03,0,0]),'a merchant\'s tonnage: never under 2,000, put to thousands');
   const s16=a=>{const v=ex[a+D]|ex[a+D+1]<<8;return v>32767?v-65536:v;};
   check(RU.sea.duds.per_period.every((v,i)=>s16(0x793b0+i*2)===v),'dud torpedoes: the parts of the war\'s figures are the simulator\'s');
   {const BQ=RU.sea.bdu;check(BQ.size_by_period.every((v,p)=>s16(0x7644c+8*p)===v[0]&&s16(0x76450+8*p)===v[1])&&BQ.escort_by_period.every((v,p)=>v.every((x,k)=>s16(0x7648c+12*p+4*k)===x))&&BQ.carrier_by_period.every((v,p)=>s16(0x764ec+4*p)===v)&&BQ.battleship_by_period.every((v,p)=>s16(0x7652c+4*p)===v)&&BQ.smoke_size.every((v,i)=>s16(0x76f80+2*i)===v),
     'a convoy\'s make-up and smoke by the simulator\'s tables (0x7644C, 0x7648C, 0x764EC, 0x7652C, 0x76F80)');
    check(hx(0x1af07,'81fb90010000')&&hx(0x0d0d4,'3d50c30000')&&hx(0x138ea,'8106'+'00000500'),'BdU\'s intercept order within 400 nm (0x1AF07), an escort within 500 m (0xD0D4), ten minutes\' quiet between ship sightings (0x138EA)');}
   {const BQ=RU.sea.bdu,s8=a=>(ex[a+D]<<24)>>24;
    check(BQ.report_by_period.every((v,i)=>s16(0x791fc+i*2)===v)&&BQ.report_kind_by_period.every((v,i)=>s8(0x79174+i*2)===v)&&s16(0x79228)===BQ.report_kind_pairs[0][0]&&s16(0x7922a)===BQ.report_kind_pairs[0][1]&&s16(0x7922c)===BQ.report_kind_pairs[1][0]&&s16(0x7922e)===BQ.report_kind_pairs[1][1],
      'BdU: whether and how a convoy is reported, by the part of the war, are the simulator\'s (0x791FC, 0x79174, 0x79228)');
    check(hx(0x2c9aa,'69d8400b0000')&&hx(0x2c9b2,'050000e010')&&hx(0x2c92d,'69f060270000')&&BQ.every[0]===0x10e00000&&BQ.every[1]===0xb40&&BQ.first_back===0x2760,'BdU: a port pair\'s convoy every 6 to 8 days, a week already sailed at the start (0x2C9A4, 0x2C92D)');
    check(hx(0x2cc86,'b8e08c1a00')&&hx(0x2ccba,'d3e6')&&BQ.first_report_nm*6000===0x1a8ce0,'BdU: a report\'s time from 290 nm at the convoy\'s speed, shifted by the throw (0x2CC86, 0x2CCBA shl esi, cl)');
    check(hx(0x2cb4d,'68f40100006820030000')&&hx(0x2cb62,'682003000068b0040000')&&BQ.slow_kn100.join()==='500,800'&&BQ.fast_kn100.join()==='800,1200','BdU: slow convoys 5 to 8 knots, others 8 to 12 (0x2CB4D)');
    check([[0x104ba,60],[0x104c9,200],[0x104d8,400],[0x104e7,800],[0x104f6,1600],[0x10505,2400],[0x10514,3200]].every(([a,m],i)=>ex[a+D]===0xb9&&i32(a+1)===m&&BQ.boat_numbers[i]===m),'BdU: the reporting boat\'s number by the part of the war (0x10494)');
    check(hx(0x1b2d0,'6681fe6801')&&hx(0x18508,'81f900001e00')&&hx(0x1858a,'66833d7495070050')&&hx(0x35def,'817b0818fcffff')&&BQ.track_nm===360&&BQ.shadow_light===0x50,'BdU: kept on the chart within 360 nm, a shadower each hour, in to attack in daylight, nothing taken deeper than 10 m (0x1B2D0, 0x18508, 0x1858A, 0x35DEF)');}
   check(has(0x237c2,[0xc1,0xfa,0x02])&&has(0x2af90,[0xc1,0xf9,0x02])&&has(0x23803,[0x80,0xe4,0x03]),'dud torpedoes: a quarter taken off (or kept) against a throw of 0 to 1023');
   const L=GM.loadout(G,3,2,RU.sea),n=L.tubes.length+Object.values(L.stock.bow).reduce((a,b)=>a+b,0)+Object.values(L.stock.stern).reduce((a,b)=>a+b,0);
   check(L.tubes.length===5&&n===14,'a Type VIIC sails with LOADOUT.DAT\'s 14 torpedoes, five in the tubes');
   check(GM.escortsFor(G,0).every(e=>e.from===0)&&GM.escortsFor(G,0).length<G.escorts.length,'in the opening moves only the escorts then in service sail');}
  /* the port she lies at (round 13): a boat whose flotilla is at St Nazaire but who lies at Kiel (SIMOUT +0xE) sails from Kiel and, still
     near it, reports Kiel as the port she came to */
  {const c=C.create(RU.career,{name:'P',period:4,seed:12});c.base=6;c.port=2;const P=SEA.create({G,mission:{kind:'patrol',career:c,orders:{grid:'AL',centre:[58,-20]}},rules:RU,realism:{boxes:{}},seed:5}),w=P.where(),k=G.ports[2];
   check(P.fromPort===2&&Math.abs(w.lat-k.outLat)<.01&&Math.abs(w.lon-k.outLon)<.01&&P.report().port===2,'a boat sails from the port she lies at, not her flotilla\'s base ('+(k&&k.name)+'), and reports it');}
  /* round 18: the training missions (ours: training.yaml; the original ships the screen and words, no set-ups) */
  {const RT=Object.assign({},RU,{training:yl('training.yaml')}),mk=l=>SEA.create({G,mission:{kind:'training',choices:{lesson:l}},rules:RT,realism:{boxes:{}},seed:9});
   const A0=mk(0),W0=A0.world,B0=W0.boat;A0.order('telegraph','2/3');A0.order('depth','crash');for(let i=0;i<4000&&A0.training().part===0;i++)A0.step(.5);
   A0.order('depth',14.5+B0.spec.draft);for(let i=0;i<4000&&A0.training().part===1;i++)A0.step(.5);A0.order('depth','surface');for(let i=0;i<4000&&!A0.over;i++)A0.step(.5);
   check(A0.over&&A0.over.why==='Training complete'&&W0.ships.length===0,'Shakedown Cruise (ours): a crash dive, two minutes at periscope depth, surfaced: complete ('+JSON.stringify(A0.training())+')');
   const A1=mk(1);check(A1.world.ships.length===3&&A1.world.ships.every(q=>q.speed===0),'Torpedo Run (ours): three ships at anchor');
   const A2=mk(2);check(A2.world.convoy&&A2.world.convoy.escorts.length===2&&A2.world.boat.invulnerable,'Escorts and Air Cover (ours): a fleet of six with two escorts, practice charges');
   const t=A2.world.ships[0];for(let k=0;k<3;k++)A2.world.events.push({type:'dud',id:t.id});A2.step(.2);check(A2.over&&A2.over.why==='Training complete'&&A2.dummyHits===3,'three dummy hits end the exercise');}
  /* round 18: the Single Mission menu's Training button on the Rabblings side only (the player's own SINGLE.TEM), and the Training screen */
  {const fileOf=n=>{n=n.toLowerCase();if(sh.has(n))return sh.get(n);const f=path.join(dir,'SHELL/SW',n.toUpperCase());return fs.existsSync(f)?rd('SHELL/SW/'+n.toUpperCase()):null;};
   const mkA=()=>({file:fileOf,words:n=>{const b=fileOf(String(n).toLowerCase()+'.st#');return b?R.strings(b):null;},font:()=>null,pics:()=>null,cache:new Map()});
   const mk=on=>{const Rr=Rooms.create({A:mkA(),words:[],game:G,rules:RU,keep:{get:()=>null,set:()=>{}},start:()=>{},training:()=>on});Rr.go('SINGLE');return Rr;};
   const r1=mk(true),r0=mk(false),tr=r1.items().find(q=>q.action===2010),ret1=r1.items().find(q=>q.action===1000);
   check(tr&&!r0.items().some(q=>q.action===2010)&&ret1.y>tr.y&&!r1.items().some(q=>q.type===4),'Single Mission: a TRAINING button with the Training option (Return under it), none without');
   r1.go('TRAINING');const st=r1.state;check(st.arts&&st.arts.length===3&&st.lists.list.rows.length===3&&st.lines.length>0,'the Training screen: the three lessons and the first one\'s words, from TRAIN.ST# and TRAINTXT.ST#');}
  /* round 18: a patrol starts on a course thrown between 000 and 180 (0x427A4: rand() + 0x8000), the depth under the keel off
     her port from the depth map (0x113B4: off Lorient 181 m, as the original read it), and an air-dropped homing torpedo
     holds the clock to 32x (0x1CC2C) */
  {const cs=[];let duk=null;for(let k=1;k<=12;k++){const c=C.create(RU.career,{name:'P',period:4,seed:k});c.base=5;c.port=5;const P=SEA.create({G,mission:{kind:'patrol',career:c,orders:{grid:'BF',centre:[47,-12]}},rules:RU,realism:{boxes:{}},seed:40+k});cs.push(P.status().course);P.step(.05);if(k===1)duk=P.status().duk;
     if(k===2){P.world.homers.push({x:0,z:0,heading:0,depth:0,wait:0,life:600,done:false});check(P.cap()===512,'an air-dropped homing torpedo in the water holds the clock to 32x ('+P.cap()+')');}}
   check(cs.every(v=>v>=0&&v<=180)&&new Set(cs).size>6,'a patrol starts on a thrown course from 000 to 180 ('+cs.join(' ')+')');
   check(duk===181,'off Lorient at the start the depth under the keel is 181 m ('+duk+')');
   const hp=G.planes.filter(p=>p.homing>0).map(p=>p.id+':'+p.homing+'/'+p.charges).join(' ');check(hp==='67:1/0 68:2/8 69:2/0','PLANE.DAT +0x2A: the planes with homing torpedoes ('+hp+')');}
  /* a short career of war patrols, played out headless */
  {const c=C.create(RU.career,{name:'Kretz',period:4,seed:77});let patrols=0,ok=true;
   for(let k=0;k<3&&!c.over;k++){const orders=(()=>{const a=GM.patrolArea(G,c.type,Math.min(7,c.period),Math.random);return {grid:a.grid,centre:a.centre};})();
     const P=SEA.create({G,mission:{kind:'patrol',career:c,orders},rules:RU,realism:{boxes:{}},seed:100+k});let steps=0;P.order('telegraph','2/3');   /* she starts stopped, as the original's, on a thrown course (round 18) */
     /* the captain steers for the patrol area (and home), round the land: of the courses nearest the one he wants, the first with
        open water 5, 10 and 20 km ahead by the depth map (round 18: the original runs a boat aground on its land and shallows) */
     const toT=()=>{const B=P.world.boat;return (Math.atan2(P.target.x-B.x,-(P.target.z-B.z))+2*Math.PI)%(2*Math.PI);};
     const open=h=>[5000,10000,20000].every(m=>{const la=P.lat+Math.cos(h)*m/111320,lo=P.lon+Math.sin(h)*m/(111320*Math.cos(P.lat*Math.PI/180)),d=R.seaDepth(G.depthMap,la,lo);return d===null||d>1500;});
     const steer=()=>{const t=toT();for(const o of [0,.5,-.5,1,-1,1.5,-1.5,2,-2,2.6,-2.6,Math.PI]){const h=(t+o+2*Math.PI)%(2*Math.PI);if(open(h))return P.order('course',h);}P.order('course',t);};
     steer();
     /* a plain captain: full ahead to the patrol area and back; when anything comes near, down to 80 m until it has gone */
     const W=P.world,B=W.boat;let hide=0,hid=0;   /* round 16: hunted for more than three hours (Vulnerable Boat off, the escorts keep her by ASDIC), she slips away at 2/3 */
     for(;steps<16000&&!P.over;steps++){const near=W.planes.length||W.ships.some(q=>!q.gone&&Math.hypot(q.x-B.x,q.z-B.z)<15000);
       if(near&&!hide){P.order('depth',80);P.order('telegraph','1/3');hide=1;hid=W.time;}if(hide){P.speed=16;if(W.time-hid>10800)P.order('telegraph','2/3');if(!near&&B.depth>60){P.order("depth","surface");P.order("telegraph","2/3");hide=0;}}else P.speed=4096;
       if(steps%20===0)steer();
       P.step(1);if(W.time>25*86400&&!P.homeward)P.order('home');}
     const rep=P.report();console.log('     patrol '+(k+1)+': '+rep.why+', '+rep.days+' days, '+rep.sinkings.length+' sunk');const r=C.endPatrol(RU.career,c,Object.assign({factor:100},rep));patrols++;if(!r||!(c.day>0))ok=false;}
   console.log('     career: '+patrols+' patrols, day '+c.day+', '+c.tons+' tons, rank '+c.rank+', medal '+c.medal+', '+(c.over||'serving'));check(ok&&patrols>=1,'a short career of '+patrols+' war patrols played out (day '+c.day+', '+c.tons+' tons, '+(c.over||'still serving')+')');}
}
/* ---- the shell's own sums and files, checked on the original's screens in DOSBox (round 10) */
{const Rd=Rooms.create({A:{file:()=>null,words:()=>[],font:()=>null,pics:()=>null,cache:new Map()},words:[],game:null,rules:RU,keep:{get:()=>null,set:()=>{}},start:()=>{}});
 const d1=Rd.difficulty({sub:5,crew:2,pack:1,convoy:0,escort:3,air:0,time:1,weather:0,period:4},true),d2=Rd.difficulty({sub:3,crew:0,pack:1,convoy:0,escort:3,air:0,time:1,weather:0,period:0},true),d3=Rd.difficulty({sub:3,crew:0,pack:1,convoy:0,escort:3,air:0,time:1,weather:0,period:6},true);
 check(d1===72&&d2===66&&d3===83,'the mission\'s difficulty by PS.EXE 0x5164, as the original shows it: IXB elite Crescendo 72% ('+d1+'), VIIC green Opening Moves 66% ('+d2+'), Defeat 83% ('+d3+')');}
{const R0=require('../aotd/aotdfiles.js');const rec=(name,tons,score,ships)=>{const b=new Uint8Array(0x6F+ships*10);for(let k=0;k<name.length;k++)b[10+k]=name.charCodeAt(k);const w32=(a,v)=>{b[a]=v&255;b[a+1]=v>>8&255;b[a+2]=v>>16&255;b[a+3]=v>>>24;};w32(0x2F,tons);w32(0x33,score);b[0x39]=ships;for(let k=0;k<ships;k++){b[0x6F+k*10+2]=6;w32(0x6F+k*10+6,1000*(k+1));}return b;};
 const r1=rec('Ours one',3000,50,2),r2=rec('Ours two',0,5,0),f=new Uint8Array(2+r1.length+r2.length);f[0]=2;f.set(r1,2);f.set(r2,2+r1.length);const H=R0.hallOfFame(f);
 check(H.length===2&&H[0].name==='Ours one'&&H[0].tons===3000&&H[0].score===50&&H[0].sunk===2&&H[0].list[1].tons===2000&&H[1].name==='Ours two','the hall of fame (TOP_MISS.DAT, TOP_CAR.DAT): records of 0x6F bytes and 10 for each ship sunk');
 const sv=new Uint8Array(0x28+0x6F);const c={name:'Prien',day:14600,rank:2,base:2,tons:12345,score:678,number:47,type:3,sunk:[{day:14590,kind:'merchant',tons:5000}]};const w=R0.careerSaveWrite(sv,c,'Prien in port 1/1/40'),back=R0.careerSave(w);
 check(w.length===0x28+0x6F+10&&back.title==='Prien in port 1/1/40'&&back.name==='Prien'&&back.day===14600&&back.rank===2&&back.number===47&&back.type===3&&back.tons===12345&&back.score===678&&back.sunk.length===1&&back.sunk[0].tons===5000,'a career saved (GAMEnn.SAV) read and written back in the shell\'s own format');}
/* round 18: the career summary's last line by the outcome (PS.EXE 0x8142: SHELL.TXT 104/135/136/137) */
{const W=[];W[103]='w104';W[104]='w105';W[134]='w135';W[135]='w136';W[136]='w137';   /* the words by their lines, not the game's own */
 const mk=()=>Rooms.create({A:{file:()=>null,words:()=>[],font:()=>null,pics:()=>null,cache:new Map()},words:W,game:null,rules:RU,keep:{get:()=>null,set:()=>{}},start:()=>{}});
 const last=(rep,war)=>{const Rr=mk();Rr.career=C.create(RU.career,{name:'K',period:war?7:2,seed:3});if(war)Rr.career.day=99999;Rr.mission={kind:'patrol'};try{Rr.result(rep);}catch(e){}const L=String(Rr.summary||'').split('\n');return L[L.length-1];};
 const home=last({sinkings:[],days:20}),lost=last({sinkings:[],days:9,lost:true}),cap=last({sinkings:[],days:9,lost:true,captured:true});
 check(home==='w104: w105'&&lost==='w137'&&cap==='w136','the patrol summary\'s last line: the crew\'s quality home (SHELL.TXT 104, 105), 137 lost, 136 captured (PS.EXE 0x8142) ('+[home,lost,cap].join(' / ')+')');}
console.log('aotd play: '+(n-bad)+' of '+n+' checks passed');process.exit(bad?1:0);
