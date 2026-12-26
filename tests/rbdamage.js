/* Red Baron 3D: the planes' damage tables (redbaron/rbdamage.js).
     node tests/rbdamage.js                              a table of our own making, and the rules that need no game files
     RB3D_DATA=<the game's Data folder> node tests/rbdamage.js   the same, then every table of the player's own game
   Nothing of the game is kept in the repository; without RB3D_DATA the game's part is skipped. The figures the game's
   program applies to every table are not in the repository either: where the reader can use one it takes it from its
   caller, and the numbers given here are made up for the test. */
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
  /* read as it stands: the file's own figures and nothing else */
  const e=t.parts[22],p=t.parts[19];
  check(near(e.strength,200)&&near(e.strengthRaw,200)&&e.links[0].name==='engine'&&p.crew&&near(p.hit,.9)&&near(p.hitRaw,.9)&&t.parts[23].strength===0,'read with no options, every figure is the file\'s own: the engine\'s strength, the pilot\'s hit figure, a part with no strength');
  /* the program's rules, given by the caller (made-up figures: 3 times, 0.4, 7) */
  const g=DM.read(make(mine),{engineScale:3,crewHit:.4,emptyStrength:7}),ge=g.parts[22],gp=g.parts[19];
  check(near(ge.strength,600)&&near(ge.strengthRaw,200),'the caller\'s engineScale multiplies the engine\'s strength (the file\'s figure is kept beside it)');
  check(near(gp.hit,.4)&&near(gp.hitRaw,.9)&&near(g.parts[0].hit,.25),'the caller\'s crewHit stands in for the pilot\'s hit figure, and for nothing else');
  check(near(g.parts[23].strength,7)&&g.parts[23].strengthRaw===0&&near(g.parts[0].strength,120),'the caller\'s emptyStrength is given to a part with none, and to no other');
  check(near(DM.read(make(mine),{engineScale:-2,crewHit:'x',emptyStrength:NaN}).parts[22].strength,200),'an option that is not a number is left aside');
  const s=DM.summary(g,100);check(near(s.wings,120)&&near(s.engine,600+7)&&near(s.hitsToKill.wing,120/(.25*100)),'sums and hits to break, for setting tables side by side');
  let threw=false;try{DM.read(new Uint8Array(40));}catch(x){threw=true;}check(threw,'a file too short to be a table is refused');
  threw=false;try{const b=make(mine);b[20]=0;DM.read(b);}catch(x){threw=true;}check(threw,'and so is one that does not say 30 parts of 67 bytes');}

/* ---------- the rules that are the game's program's, not the tables' ---------- */
check(DM.fileName(15)==='0fdamage.dat'&&DM.fileName(42)==='2adamage.dat'&&DM.fileName(0)==='00damage.dat','a plane\'s table is named by its number in hex');
{const box={min:[0,0,0],max:[1,1,1],strength:10,hit:.1},tab=slots=>{const o={};for(const s of slots)o[s]=box;return DM.read(make(o));};
  check(DM.layout(tab([0,1,2,3,8,9,10,11,19,22]))==='biplane'&&DM.layout(tab([0,1,2,3,19,22]))==='monoplane'&&DM.layout(tab([0,1,2,3,4,5,6,7,8,9,10,11,19,22]))==='triplane'&&DM.layout(tab([0,1,2,3,8,9,10,11,19,22,24,25]))==='twin',
    'which way a plane falls apart is told from its own table: two wings a biplane, one a monoplane, a middle wing a triplane, a second engine a twin');
  check(DM.layout(null)==='monoplane'&&DM.layout({parts:[]})==='monoplane','(a table with no wings at all is no biplane)');}
check(DM.falls('biplane',1).join()==='0'&&DM.falls('biplane',9).join()==='8,10,11'&&DM.falls('biplane',0).length===0,'a biplane: the inner panel takes the outer, half the centre section takes the upper wing, a tip takes nothing');
check(DM.falls('triplane',5).join()==='8,4'&&DM.falls('triplane',4).join()==='8'&&DM.falls('monoplane',2).join()==='3'&&DM.falls('monoplane',9).length===0,'a triplane\'s middle panel takes the upper outer one; a monoplane has only its one wing');
check(DM.falls('twin',1).includes(22)&&DM.falls('twin',1).includes(16)&&!DM.falls('twin',1).includes(24)&&DM.falls('twin',1,s=>s===2).includes(24),'a bomber\'s lower inner panel takes that side\'s engine and wheel, and with both gone everything');
check(DM.paired(9)===10&&DM.paired(17)===16&&DM.paired(0)===-1,'the centre section\'s halves and the two wheels share their damage');
check(DM.SLOTS.length===30&&DM.SLOTS[19].name==='pilot'&&DM.SLOTS[22].group==='engine'&&DM.SYSTEMS[10]==='engine'&&DM.SIDES.length===6,'the names of the 30 places, the flight systems and the six sides');
/* the program's own rules are told in words, and no figure of the program's is kept in the reader */
{const R=DM.RULES,names=['engineScale','crewHit','emptyStrength','crewWounds','pilotSpared','fuelLeak','fire','noise','engineLoss','overload'];
  check(names.every(k=>typeof R[k]==='string'&&R[k].length>30)&&Object.keys(R).length===names.length,'each of the program\'s ten rules is told in a sentence of our own');
  check(Object.values(R).every(v=>!/\d/.test(v)),'and none of them holds a figure');
  check(/small chance/.test(R.fire)&&/larger/.test(R.fire)&&/leak/.test(R.fire)&&/dice/.test(R.crewWounds),'(a fire: a small chance for each engine hit, larger when fuel is leaking)');
  const src=fs.readFileSync(path.join(__dirname,'..','redbaron','rbdamage.js'),'utf8'),code=src.replace(/\/\*[\s\S]*?\*\//g,'').replace(/'(?:[^'\\]|\\.)*'/g,"''");
  /* in the code itself (comments and words left out) the only numbers are places in the file: offsets, sizes, slots, bits, and our own 2400 */
  const nums=[...new Set((code.match(/(?<![\w.])\d*\.\d+|(?<![\w.])\d+(?![\w.])/g)||[]).map(Number))].sort((a,b)=>a-b);
  check(nums.every(v=>Number.isInteger(v))&&nums.filter(v=>v>100).join()==='255,2400','the reader\'s own numbers are whole ones (places in the file) and our 2,400: no factor, chance or threshold ('+nums.join(' ')+')');}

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
    if(![0,1,2,3].every(s=>t.parts[s])&&DM.layout(t)!=='monoplane')wings=false;if(!t.parts[19]||!t.parts[19].crew)crew=false;
    if(!t.parts[22]||!t.parts[22].links.some(l=>l.system===10))engines=false;}
  check(whole,'every table holds 30 places');check(strong,'every part there has a strength in the file itself (no option needed to give it one)');check(boxes,'every part\'s box is a few feet of aeroplane');check(sides,'the open sides are six bits');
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
   const kinds={};for(const [,t] of tables){const k=DM.layout(t);kinds[k]=(kinds[k]||0)+1;}
   if(![...tables.keys()].some(p=>loose.has(DM.fileName(p)))){check(mid.length>0&&mid.length<=4&&mid.every(p=>DM.layout(tables.get(p))==='triplane'),'the stock game fills the middle wing only for a few planes, its triplanes ('+mid.length+')');
     check(two.length>0&&two.length<=4&&two.every(p=>DM.layout(tables.get(p))==='twin'),'and a second engine only for a few, its bombers ('+two.length+')');
     check(kinds.biplane>tables.size*.7&&kinds.monoplane>0&&kinds.triplane===mid.length&&kinds.twin===two.length,'told from the tables: mostly biplanes, a few monoplanes, the triplanes and the twins ('+JSON.stringify(kinds)+')');}
   else console.log('(loose damage tables in the Data folder: a patch is in, so the stock game\'s own counts were not checked)');}
  {const t=tables.get(15),s=t&&DM.summary(t);check(!!t&&s.wings>0&&s.engine>0&&s.tail>0&&s.hitsToKill.wing>0,'the Fokker D.VII\'s table sums up: wings, tail and engine each have their strength, and its wings take a few square hits ('+(s?s.hitsToKill.wing.toFixed(1):'?')+' on the weakest panel)');
   const twice=DM.summary(DM.read(get(DM.fileName(15)),{engineScale:2}));check(near(twice.engine-s.engine,t.parts[22].strengthRaw,.01)&&near(twice.wings,s.wings),'a caller\'s engineScale of 2 (a made-up figure) doubles its engine\'s strength and nothing else');}
  done();}
function done(){console.log(bad?'damage tables: '+bad+' of '+n+' FAILED':'damage tables: all '+n+' checks passed');process.exit(bad?1:0);}
