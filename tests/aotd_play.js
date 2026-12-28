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
let n=0,bad=0;const check=(ok,what)=>{n++;if(!ok){bad++;console.log('FAIL  '+what);}};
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
 check(r.medal===1&&c2.medal===1&&c2.tons===45000,'more than 40,000 tons in a patrol and a score over 5,000: the Iron Cross');
 check(c2.score===Math.trunc(45000*95/100),'the patrol\'s score taken by the part of the war\'s share (95% in Crescendo)');
 check(r.port>=14&&r.port<28&&c2.day===c2.startDay+30+r.port,'two to four weeks in port');
 const c3=C.create(RU.career,{name:'T',period:4,seed:9});c3.medal=1;c3.patrols=11;const r3=C.endPatrol(RU.career,c3,{sinkings:[],days:20,factor:100});
 check(r3.medal===-1&&r3.rank===2&&c3.rank===2,'a Knight\'s... no: an Iron Cross holder home with nothing sunk, after enough patrols, is promoted to Kapitanleutnant');
 const c4=C.create(RU.career,{name:'T',period:4,seed:9}),r4=C.endPatrol(RU.career,c4,{sinkings:[{kind:'merchant',tons:5000}],days:20,lost:true,factor:100});check(c4.over&&r4.over,'a boat lost ends the career');
 check(C.singleMedal(RU.career,60001,false)===4&&C.singleMedal(RU.career,60001,true)===1&&C.singleMedal(RU.career,9000,false)===-1,'a single mission\'s medal by its score, halved for a lost boat');}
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
   check(e.range>=0&&e.range<=g.range*g.scale+1e-9&&e.course>=0&&e.course<=g.course*g.scale+1e-9&&e2.range===e.range&&n.range===0&&n.course===0,'the program\'s TDC: errors thrown once on locking, up to 11% of the range and 23 degrees at 5 km, kept while watched, none within 250 m');T.unlock();}
  const P0=mk(0,2);check(P0.world.damageScale<W3.damageScale&&P0.world.tdc.skill.err<W3.tdc.skill.err&&P0.world.mods.sight<W3.mods.sight&&P0.chartDetail==='all'&&P3.chartDetail==='contacts','Easy and an elite crew: less damage, a better TDC, the boat harder to see, the whole convoy on the chart');}
 const S=ST.create(SH.assets(()=>null),{words:{}});for(const s of ST.STATIONS){const D=S.draw(s,P,{status:true,menu:-1});check(D.px.length===64000,'the '+s+' station is drawn, with no files');}}
/* ---- music: an AdLib .BNK of one instrument, and a song of one note */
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
  const vii=G.boats[3];check(vii.name==='Type VIIC'&&Math.abs(vii.length-67.1)<.1&&vii.surfKn===17.7&&vii.subKn===7.6&&vii.fuel===113&&vii.tubes.bow===4&&vii.tubes.stern===1,'the Type VIIC from its table: 67.1 m, 17.7 and 7.6 knots, 113 t of fuel, four bow tubes and one stern');
  check(G.torpedoes.length===5&&G.torpedoes[0].wake&&!G.torpedoes[2].wake&&G.torpedoes[0].settings.length===3,'five torpedoes: the steam one with a trail and three settings, the electric ones without');
  {const exe=fs.readFileSync(path.join(dir,'SIM/SUBSIM.EXE')),at=a=>a+0x486a,u32=a=>exe.readUInt32LE(at(a)),u16=a=>exe.readUInt16LE(at(a));
   check(u32(0x36d52)===0x377c9&&u32(0x36d62)===0x58c7&&u32(0x36d67)===0x3d090&&u16(0x167bd)===0x11c7&&u16(0x16811)===0x2d8&&u16(0xba01)===0x7555&&u16(0xba07)===0x8aaa,
     'the ASDIC\'s figures in sea.yaml are the program\'s own (0x36D2C: 22727, 227273, 250000; 0x16774: 25 degrees, the beam\'s 4; 0xB9F8: astern)');
   {const T=[];for(let i=0;i<32;i++)T.push(exe.readInt32LE(at(0x73134)+i*4));check(JSON.stringify(T)===JSON.stringify(RU.sea.hydrophones.reach_cm)&&u16(0x16f2c)===0xfd12,'the hydrophones\' table in sea.yaml is the program\'s (0x73134), and its 7.5 m');}
   {const st=(a,e)=>exe.readInt32LE(at(0x72c50)+a*64+e*4);check(st(0,7)===2&&st(0,11)===4&&st(2,2)===3&&st(4,13)===6&&st(7,12)===0,'the escorts\' states as the docs give them (0x72C50: a contact puts a quiet escort into SONAR_SEARCH, event 11 into DEPTH_CHARGE_ATTACK)');}
   check(u16(0x41622)===RU.sea.tdc.range&&u16(0x4162b)===RU.sea.tdc.course&&u16(0x41634)===RU.sea.tdc.speed&&u32(0x3aedd)===25000&&u32(0x3aee4)===500000,'the TDC\'s errors in sea.yaml are the program\'s (0x41616: 117, 4186, 290; 0x3AD7C: 250 m, 5 km)');
   const AS=RU.sea.asdic;check(AS.least_cm===0x58c7&&AS.steep_cm===0x377c9&&AS.most_cm===0x3d090,'and sea.yaml holds them');}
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
   check(has(0x1996f,[0x6b,0xc9,0x18])&&has(0x19988,[0x6b,0xc9,0x30])&&has(0x19965,[0x80,0xe7,0x03]),'air cover: the simulator\'s 24 and 48 times the part of the war against a throw of 0 to 1023');
   check(has(0x2fca0,[0xba,0xd0,0x07,0,0])&&has(0x2fcbe,[0xb9,0xe8,0x03,0,0]),'a merchant\'s tonnage: never under 2,000, put to thousands');
   const s16=a=>{const v=ex[a+D]|ex[a+D+1]<<8;return v>32767?v-65536:v;};
   check(RU.sea.duds.per_period.every((v,i)=>s16(0x793b0+i*2)===v),'dud torpedoes: the parts of the war\'s figures are the simulator\'s');
   check(has(0x237c2,[0xc1,0xfa,0x02])&&has(0x2af90,[0xc1,0xf9,0x02])&&has(0x23803,[0x80,0xe4,0x03]),'dud torpedoes: a quarter taken off (or kept) against a throw of 0 to 1023');
   const L=GM.loadout(G,3,2,RU.sea),n=L.tubes.length+Object.values(L.stock.bow).reduce((a,b)=>a+b,0)+Object.values(L.stock.stern).reduce((a,b)=>a+b,0);
   check(L.tubes.length===5&&n===14,'a Type VIIC sails with LOADOUT.DAT\'s 14 torpedoes, five in the tubes');
   check(GM.escortsFor(G,0).every(e=>e.from===0)&&GM.escortsFor(G,0).length<G.escorts.length,'in the opening moves only the escorts then in service sail');}
  /* a short career of war patrols, played out headless */
  {const c=C.create(RU.career,{name:'Kretz',period:4,seed:77});let patrols=0,ok=true;
   for(let k=0;k<3&&!c.over;k++){const orders=(()=>{const a=GM.patrolArea(G,c.type,Math.min(7,c.period),Math.random);return {grid:a.grid,centre:a.centre};})();
     const P=SEA.create({G,mission:{kind:'patrol',career:c,orders},rules:RU,realism:{boxes:{}},seed:100+k});let steps=0;
     /* a plain captain: full ahead to the patrol area and back; when anything comes near, down to 80 m until it has gone */
     const W=P.world,B=W.boat;let hide=0;
     for(;steps<12000&&!P.over;steps++){const near=W.planes.length||W.ships.some(q=>!q.gone&&Math.hypot(q.x-B.x,q.z-B.z)<15000);
       if(near&&!hide){P.order('depth',80);P.order('telegraph','1/3');hide=1;}if(hide){P.speed=16;if(!near&&B.depth>60){P.order('depth','surface');P.order('telegraph','2/3');hide=0;}}else P.speed=1024;
       P.step(1);if(steps===2500)P.order('home');}
     const rep=P.report();console.log('     patrol '+(k+1)+': '+rep.why+', '+rep.days+' days, '+rep.sinkings.length+' sunk');const r=C.endPatrol(RU.career,c,Object.assign({factor:100},rep));patrols++;if(!r||!(c.day>0))ok=false;}
   console.log('     career: '+patrols+' patrols, day '+c.day+', '+c.tons+' tons, rank '+c.rank+', medal '+c.medal+', '+(c.over||'serving'));check(ok&&patrols>=1,'a short career of '+patrols+' war patrols played out (day '+c.day+', '+c.tons+' tons, '+(c.over||'still serving')+')');}
}
console.log('aotd play: '+(n-bad)+' of '+n+' checks passed');process.exit(bad?1:0);
