/* Red Baron 3D: the original's own pilot files (campaign\campgnNN.dat, redbaron/rbcampgn.js), read and written back.
   1. A file made here (a header of nothing, his record, one other pilot's): read as it is laid out, written back byte for
      byte when nothing changed, and with a new victory, a new rank and more hours when they did.
   2. With the game's Data folder and a folder of the original's own pilot files (written by the original under Wine):
      each brought into our career and written back unchanged, byte for byte.
     node tests/rbcampgn.js [the game's Data folder] [a folder holding campgnNN.dat files]
   No pilot file is kept in the repository. */
global.window=global;const fs=require('fs'),path=require('path'),G=require('../redbaron/rbcampgn.js'),C=require('../redbaron/rbcampaign.js');
let n=0,bad=0;const check=(ok,what)=>{n++;if(!ok){bad++;console.log('FAIL  '+what);}else if(process.env.VERBOSE)console.log('ok    '+what);};
const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
/* ---------- a record of our own making ---------- */
function record(o){const a=[],u=x=>a.push(x&255,(x>>>8)&255,(x>>>16)&255,(x>>>24)&255),f=x=>{const d=new DataView(new ArrayBuffer(4));d.setFloat32(0,x,true);u(d.getUint32(0,true));},s=(t,l)=>{for(let i=0;i<l;i++)a.push(i<t.length?t.charCodeAt(i):42);};
  u(o.no);u(0);u(o.nation);for(let i=0;i<5;i++)u(7);s(o.surname,26);s(o.first,21);u(o.kind||0);u(o.enlisted);for(let i=0;i<39;i++)a.push(0);u(o.squadron);a.push(o.rank);f(o.hours);
  for(const l of [o.victories,o.medals]){u(l.length);for(const e of l)for(const x of e)u(x);}f(.5);u(0);f(0);f(o.points);u(o.last||0);f(o.conduct);u(0);a.push(0);return a;}
const jd=(y,m,d)=>C.day(y,m,d)+2440587;
const head=new Array(G.PILOT_AT).fill(0),dv=new DataView(new ArrayBuffer(4));dv.setUint32(0,jd(1917,5,3),true);for(let i=0;i<4;i++)head[G.DAY_AT+i]=dv.getUint8(i);
const me={no:0,nation:2,surname:'Tester',first:'Tom',enlisted:jd(1917,4,1),squadron:148,rank:1,hours:2.5,victories:[[4,20,1917,2]],medals:[],points:310,conduct:140};
const mate={no:70,nation:2,surname:'Mate',first:'Ned',enlisted:jd(1917,2,1),squadron:148,rank:0,hours:9,victories:[],medals:[],points:0,conduct:0};
const file=new Uint8Array([...head,...record(me),...record(mate),9,9,9,9]);
const r=G.read(file);
check(r&&r.pilot.surname==='Tester'&&r.pilot.first==='Tom'&&r.pilot.rank===1&&r.pilot.squadron===148&&Math.abs(r.pilot.hours-2.5)<1e-6&&r.pilot.points===310&&r.pilot.conduct===140,'his record is read where the original keeps it, hours, points and conduct as floats');
check(r.day===jd(1917,5,3)&&r.pilot.victories.length===1&&r.pilot.victories[0][3]===2,'the date and his victories');
check(r.others.length===1&&r.others[0].surname==='Mate','the other pilots after his record');
{const p={original:{file:Buffer.from(file).toString('base64')},day:C.day(1917,5,3),rank:1,squadron:148,hours:2.5,points:310,last:0,conduct:140,status:'active',victories:[{day:C.day(1917,4,20),plane:2}],medals:[]};
 check(same(G.write(p),file),'written back unchanged: byte for byte the same file');
 p.victories.push({day:C.day(1917,5,3),plane:19});p.rank=2;p.hours=3.75;p.day=C.day(1917,5,5);const w=G.write(p),r2=G.read(w);
 check(r2.pilot.victories.length===2&&r2.pilot.victories[1].join()==='5,3,1917,19'&&r2.pilot.rank===2&&Math.abs(r2.pilot.hours-3.75)<1e-6&&r2.day===jd(1917,5,5),'a new victory, rank, hours and date are written where the original reads them');
 check(r2.others.length===1&&r2.others[0].surname==='Mate'&&same(w.subarray(w.length-4),[9,9,9,9]),'and everything after his record follows unchanged');}
/* ---------- the original's own files ---------- */
const [dir,saves]=process.argv.slice(2);
if(dir&&saves&&fs.existsSync(saves)){global.THREE=require('../lib/three/three.min.js');const K=require('../redbaron/rbcareer.js'),Y=require('../mod/yaml.js'),Rb=require('../redbaron/rbfiles.js');
  const rules=Y.parse(fs.readFileSync(path.join(__dirname,'../rulesets/redbaron/career.yaml'),'utf8')),rb=Rb.vol(fs.readFileSync(path.join(dir,'rb.vol'))),sh=Rb.vol(fs.readFileSync(path.join(dir,'rbshell.vol')));
  const W=K.world({squadrons:C.squadrons(fs.readFileSync(path.join(dir,'squadron.dat'))),marks:[0,1,2,3].map(k=>Rb.landmarks(rb.get('lndmrks'+k+'.dat'))),pilots:C.pilots(fs.readFileSync(path.join(dir,'Pilots.dat'))),rules,shell:x=>sh.has(x)?sh.get(x):null});
  const files=fs.readdirSync(saves).filter(f=>/^campgn\d\d\.dat$/i.test(f));
  for(const f of files){const b=new Uint8Array(fs.readFileSync(path.join(saves,f))),rr=G.read(b),p=G.toCareer(W,rr,K);
    check(p&&p.surname===rr.pilot.surname&&p.squadron===rr.pilot.squadron&&p.victories.length===rr.pilot.victories.length&&p.day===rr.day-2440587,f+': brought into our career (name, squadron, date, victories)');
    check(p.roster&&p.roster.pilots.length>0,f+': his squadron\'s pilots with him');
    check(same(G.write(JSON.parse(JSON.stringify(p))),b),f+': written back unchanged, byte for byte');}
  if(!files.length)console.log('(no campgnNN.dat in '+saves+')');}
else console.log('(no game folder and pilot files given: only the file made here was read)');
console.log(bad?'campgn: '+bad+' of '+n+' FAILED':'campgn: all '+n+' checks passed');process.exit(bad?1:0);
