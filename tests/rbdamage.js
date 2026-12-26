/* Red Baron 3D: the planes' damage tables (redbaron/rbdamage.js).
     node tests/rbdamage.js                              a table of our own making, and the rules that need no game files
     RB3D_DATA=<the game's Data folder> node tests/rbdamage.js   the same, then every table of the player's own game
   Nothing of the game is kept in the repository; without RB3D_DATA the game's part is skipped. */
const fs=require('fs'),path=require('path'),DM=require('../redbaron/rbdamage.js');
let n=0,bad=0;const loud=process.argv.includes('-v'),check=(ok,what)=>{n++;if(!ok){bad++;console.log('FAIL  '+what);}else if(loud)console.log('ok    '+what);};
const near=(a,b,e)=>Math.abs(a-b)<=(e||1e-4);

/* ---------- a table of our own: made-up numbers, written out in the files' layout and read back ---------- */
function make(parts){const b=new Uint8Array(100+30*67),dv=new DataView(b.buffer);'1/2/03'.split('').forEach((c,i)=>b[i]=c.charCodeAt(0));'04:05:06'.split('').forEach((c,i)=>b[11+i]=c.charCodeAt(0));
  dv.setUint16(20,30,true);dv.setUint16(22,67,true);
  for(let r=0;r<30;r++){const o=100+r*67,p=parts[r];b[o+1]=255;for(let i=0;i<4;i++)b[o+47+i*5]=255;if(!p)continue;
    b[o]=1;b[o+1]=p.shape===undefined?255:p.shape;b[o+2]=p.sides||0;[...p.min,...p.max,...(p.reach||[0,0,0]),p.strength,p.hit].forEach((v,i)=>dv.setFloat32(o+3+i*4,v,true));
    (p.links||[]).forEach((l,i)=>{b[o+47+i*5]=l[0];dv.setFloat32(o+48+i*5,l[1],true);});}
  return b;}
{const mine={0:{shape:2,sides:39,min:[-4,-1,-1],max:[-2,1,0],reach:[-4,0,-.5],strength:120,hit:.25,links:[[1,.5],[5,.25]]},
    19:{sides:16,min:[-.5,-2,0],max:[.5,-1,1],strength:80,hit:.9},22:{sides:61,min:[-1,1,-1],max:[1,3,1],strength:200,hit:.5,links:[[10,1]]},23:{shape:0,min:[-2,3,-2],max:[2,3.2,2],strength:0,hit:0}};
  const t=DM.read(make(mine));
  check(t.date==='1/2/03'&&t.time==='04:05:06','the table\'s date and time are read ('+t.date+' '+t.time+')');
  check(t.parts.length===30&&t.present.length===4&&t.parts[1]===null,'30 places, and only the parts that are there');
  const w=t.parts[0];
  check(w.name==='lower wing, left outer'&&w.group==='wing'&&w.shapePart===2,'the first place is the lower wing\'s left outer panel, with the shape part that shows its damage');
  check(w.open.join()==='front,rear,left,bottom'&&w.sides===39,'its open sides are read from the bits ('+w.open.join(', ')+')');
  check(near(w.centre[0],-3)&&near(w.centre[2],-.5)&&near(w.reach[0],-4),'its box, the box\'s middle and its outermost point');
  check(near(w.strength,120)&&near(w.hit,.25),'its strength and what a hit does');
  check(w.links.length===2&&w.links[0].system===1&&w.links[0].name==='left outer wing panel'&&near(w.links[0].share,.5)&&w.links[1].name==='left aileron','its damage goes on to the flight systems by share');
  const e=t.parts[22];check(near(e.strength,200*DM.RULES.engineStrength)&&near(e.strengthRaw,200)&&e.links[0].name==='engine','the engine\'s strength is the file\'s times 2.75, as the game holds it');
  const p=t.parts[19];check(p.crew&&near(p.hit,DM.RULES.crewHit)&&near(p.hitRaw,.9),'the pilot is hit by the game\'s own rule, whatever the file says');
  check(near(t.parts[23].strength,50),'a part with no strength is given 50, as the game gives it');
  const s=DM.summary(t,100);check(near(s.wings,120)&&near(s.engine,550+50)&&near(s.hitsToKill.wing,120/(.25*100)),'sums and hits to break, for setting tables side by side');
  let threw=false;try{DM.read(new Uint8Array(40));}catch(x){threw=true;}check(threw,'a file too short to be a table is refused');
  threw=false;try{const b=make(mine);b[20]=0;DM.read(b);}catch(x){threw=true;}check(threw,'and so is one that does not say 30 parts of 67 bytes');}

/* ---------- the rules that are the game's program's, not the tables' ---------- */
check(DM.fileName(15)==='0fdamage.dat'&&DM.fileName(42)==='2adamage.dat'&&DM.fileName(0)==='00damage.dat','a plane\'s table is named by its number in hex');
check(DM.layout(0)==='monoplane'&&DM.layout(19)==='monoplane'&&DM.layout(10)==='triplane'&&DM.layout(34)==='triplane'&&DM.layout(9)==='twin'&&DM.layout(39)==='twin'&&DM.layout(36)==='biplane','which way a plane falls apart goes by its number');
check(DM.falls('biplane',1).join()==='0'&&DM.falls('biplane',9).join()==='8,10,11'&&DM.falls('biplane',0).length===0,'a biplane: the inner panel takes the outer, half the centre section takes the upper wing, a tip takes nothing');
check(DM.falls('triplane',5).join()==='8,4'&&DM.falls('triplane',4).join()==='8'&&DM.falls('monoplane',2).join()==='3'&&DM.falls('monoplane',9).length===0,'a triplane\'s middle panel takes the upper outer one; a monoplane has only its one wing');
check(DM.falls('twin',1).includes(22)&&DM.falls('twin',1).includes(16)&&!DM.falls('twin',1).includes(24)&&DM.falls('twin',1,s=>s===2).includes(24),'a bomber\'s lower inner panel takes that side\'s engine and wheel, and with both gone everything');
check(DM.paired(9)===10&&DM.paired(17)===16&&DM.paired(0)===-1,'the centre section\'s halves and the two wheels share their damage');
check(DM.SLOTS.length===30&&DM.SLOTS[19].name==='pilot'&&DM.SLOTS[22].group==='engine'&&DM.SYSTEMS[10]==='engine'&&DM.SIDES.length===6,'the names of the 30 places, the flight systems and the six sides');
{const w=DM.RULES.crewWounds;check(w[0][0]===.5&&w[w.length-1][0]===1&&w[w.length-1][1]===1&&w.every((x,i)=>!i||x[0]>w[i-1][0]&&x[1]>w[i-1][1]),'a crewman\'s wound is thrown for: light most often, death last');}

/* ---------- the player's own game ---------- */
const dir=process.env.RB3D_DATA;
if(!dir||!fs.existsSync(path.join(dir,'rb.vol'))){console.log('(RB3D_DATA is not set to a Red Baron 3D Data folder: the game\'s own tables were not read)');done();}
else{const R=require('../redbaron/rbfiles.js'),vol=R.vol(new Uint8Array(fs.readFileSync(path.join(dir,'rb.vol'))));
  /* a patch's loose table in the Data folder wins over rb.vol's, as it does in the game */
  const loose=new Map(fs.readdirSync(dir).map(f=>[f.toLowerCase(),f])),get=name=>loose.has(name)?new Uint8Array(fs.readFileSync(path.join(dir,loose.get(name)))):vol.get(name);
  const tables=new Map();for(let p=0;p<48;p++){const b=get(DM.fileName(p));if(b)tables.set(p,DM.read(b));}
  check(tables.size>=30,'the game has a damage table for each plane it flies ('+tables.size+')');
  let whole=true,boxes=true,links=true,wings=true,crew=true,engines=true,strong=true,sides=true;
  for(const [p,t] of tables){if(t.parts.length!==30)whole=false;
    for(const q of t.present){if(!(q.strength>0))strong=false;if(!q.min.every((v,i)=>isFinite(v)&&isFinite(q.max[i])&&Math.abs(v)<200))boxes=false;
      if(q.sides>63)sides=false;for(const l of q.links)if(!(l.share>=0&&l.share<=1.001&&l.system<32))links=false;}
    if(![0,1,2,3].every(s=>t.parts[s])&&DM.layout(p)!=='monoplane')wings=false;if(!t.parts[19]||!t.parts[19].crew)crew=false;
    if(!t.parts[22]||!t.parts[22].links.some(l=>l.system===10))engines=false;}
  check(whole,'every table holds 30 places');check(strong,'every part there has a strength');check(boxes,'every part\'s box is a few feet of aeroplane');check(sides,'the open sides are six bits');
  check(links,'every link is a share of 0 to 1 to a flight system');check(wings,'every plane with two wings or more has its four lower panels');check(crew,'every plane has its pilot');check(engines,'every plane\'s engine passes its damage to the engine in flight');
  /* left and right: the lower wing's left outer panel lies to the left (x below 0) and hands its damage to the left outer panel in flight */
  {let side=true,fed=0,all=0;for(const [,t] of tables){const a=t.parts[0],b=t.parts[3];if(!a||!b)continue;all++;if(!(a.centre[0]<0&&b.centre[0]>0))side=false;if(a.links.some(l=>l.system===1)&&b.links.some(l=>l.system===0))fed++;}
   check(side,'left panels lie to the left, right ones to the right');
   check(fed>=all-2,'and the outer panels feed their own side\'s outer wing in flight ('+fed+' of '+all+': the stock Spad XIII\'s feed the inner one)');}
  /* the tail: both halves of the tailplane feed a tailplane half and an elevator half, the fin its fin and rudder */
  {let ok=true;for(const [,t] of tables){const a=t.parts[12],f=t.parts[14];if(!a||!f)continue;if(!(a.links.some(l=>l.system===13)&&a.links.some(l=>l.system===15)&&f.links.some(l=>l.system===16)&&f.links.some(l=>l.system===18)))ok=false;}
   check(ok,'the tailplane feeds the tailplane and elevator in flight, the fin the fin and rudder');}
  /* only the triplanes fill the middle wing, only the bombers a second engine: that is how the places were named */
  {const mid=[...tables].filter(([,t])=>t.parts[4]&&t.parts[7]).map(([p])=>p),two=[...tables].filter(([,t])=>t.parts[24]&&t.parts[24].links.some(l=>l.system===11)).map(([p])=>p);
   if(!loose.has(DM.fileName(10))){check(mid.length===2&&mid.every(p=>DM.layout(p)==='triplane'),'the stock game fills the middle wing only for its two triplanes (planes '+mid.join(' and ')+')');
     check(two.length===2&&two.every(p=>DM.layout(p)==='twin'),'and a second engine only for its two bombers (planes '+two.join(' and ')+')');}
   else console.log('(loose damage tables in the Data folder: a patch is in, so the stock game\'s own counts were not checked)');}
  {const t=tables.get(15),s=t&&DM.summary(t);check(!!t&&s.wings>0&&s.engine>s.tail&&s.hitsToKill.wing>0,'the Fokker D.VII\'s table sums up: its engine is its strongest part and its wings take a few square hits ('+(s?s.hitsToKill.wing.toFixed(1):'?')+' on the weakest panel)');}
  done();}
function done(){console.log(bad?'damage tables: '+bad+' of '+n+' FAILED':'damage tables: all '+n+' checks passed');process.exit(bad?1:0);}
