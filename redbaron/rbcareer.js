/* Rabblings Engine: Red Baron 3D, the pilot's career. Our own code; the squadrons, aerodromes, dates, ranks, medals, aces
   and the letters' words are the game's own, read from the player's files (redbaron/rbcampaign.js, FORMATS.md "The career").
   No page in it: the page (rbmain.js) draws the screens, tests/rbcareer.js runs careers headless.

     RabRBCareer.world({squadrons, marks:[map 0..3 landmarks], offensives, pilots, shell(name) -> bytes or null, has(plane),
                        program: the bytes of the player's own Baron.exe, or null})
                                    the game's world for careers: every squadron, where it is and what it flies, by date
     RabRBCareer.figures(program, acpoints) -> {thresholds, kill, good, poor, from:{ranks, kills}} the figures a career goes
                                    by: the player's own program's and files' where they are to hand ('game'), OUR OWN
                                    where they are not ('ours'). None of the game's are kept in this file.
     RabRBCareer.thresholds(W)      the promotion points in use, by nation and rank
     RabRBCareer.NATIONS, ranks(W, nation), medalName(W, n), enlistDates(nation), squadrons(W, nation, day)
     RabRBCareer.create(W, {first, surname, nation, day, squadron, rank}) -> a new pilot (plain data, for RabSaves)
     RabRBCareer.next(W, pilot, rnd) -> the next mission: {day, map, squadron, aerodrome, plane, kind, target, offensive}
     RabRBCareer.debrief(W, pilot, outcome, rnd) -> events: applies one flown mission to the pilot (victories, points,
                                    promotion, medals, wounds, capture, death, the date, moves, new planes, transfers)
        outcome: {grade 1..7 (the mission's), kills:[plane ids], quality 0..4 of the enemy, aceKills (how many of the kills were aces), down: null | 'shot' |
                  'crashed', overEnemy (bool), hurt 0..1 (the share of the plane's strength lost)}
     RabRBCareer.requestTransfer(W, pilot, squadronId), accept(W, pilot), decline(pilot)
     RabRBCareer.letter(W, pilot, ev) -> the game's own letter for an event (disprom1.txt, medal03.txt ...) where the files have it
   A pilot is plain data: text, numbers, lists and records, nothing else, so RabSaves keeps it as it is. */
(function(root){
'use strict';
const C=root.RabRBCampaign||(typeof require!=='undefined'?require('./rbcampaign.js'):null);
const NATIONS=['german','french','british','american'];
const SIDE=n=>n==='german'?'german':'allied';
/* the game's rank names (planrstr.dat 400 + 100 x nation + rank) and short forms (abrevstr.dat, the same numbers); ours
   where the files are not to hand */
const OWN_RANKS={german:['Unteroffizier','Feldwebel','Leutnant','Oberleutnant','Hauptmann'],french:['Corporal','Sergeant','Sous Lieutenant','Lieutenant','Capitaine'],
  british:['2nd Lieutenant','Lieutenant','Captain','Major','Lieutenant Colonel'],american:['2nd Lieutenant','1st Lieutenant','Captain','Major','Lieutenant Colonel']};
const OWN_ABBR={german:['UOf','FW','Lt','OLt','HpM'],french:['Cpl','Sgt','SLt','Lt','Cap'],british:['2Lt','Lt','Cap','Maj','LtC'],american:['2Lt','1Lt','Cap','Maj','LtC']};
/* medals: planrstr.dat 1100 + n, the numbers PILOTS.DAT gives its aces' medals (medal00.txt ... medal14.txt their citations) */
const OWN_MEDALS=['Victoria Cross','Distinguished Service Order','Distinguished Flying Cross','Military Cross','Congressional Medal of Honor','Distinguished Service Cross',
  "Legion d'Honneur",'Medaille Militaire','Croix de Guerre','Orden Pour le Merite mit Eichenlaub','Roter Adler-Orden','Orden Pour le Merite','Hausorden von Hohenzollern','Eisernes Kreuz I. Klasse','Eisernes Kreuz II. Klasse'];
/* ---------- the figures a career goes by ----------
   Promotion, as Baron.exe does it (0x4e6490): when the pilot's points reach his rank's figure he goes up one rank and the
   figure is taken off his points; one rank a mission at most. The game's own figures are NOT kept here. They are in the
   player's own program, as the numbers its code compares his points with, and are read from it in the page each time:
   PLACES says where (the address of each comparing instruction in the 2.1.0.24 release, the bytes that instruction
   begins with, and which figure it is). The same for the two records that move a pilot to a better or a poorer squadron
   (0x46a4e0). The points for a kill are in the player's acpoints.dat (rbshell.vol): a dated table of an i32 (the
   difference in skill, -5 to 5) and five floats (the enemy's quality, novice to elite); the career uses the row for
   equals. Where the program or the table is not to hand (only the Data folder was chosen, another release, a changed
   program), OUR OWN figures stand in: each rank asks 1,500 points more than the last, in every service, to its highest
   rank; a kill is worth 40 points and 20 more for each step of the enemy's quality; a record of 1,200 brings an offer
   from a better squadron and one of -500 a posting to a poorer one. */
const OWN={thresholds:Object.fromEntries(NATIONS.map(n=>[n,[1500,3000,4500,6000]])),kill:[40,60,80,100,120],good:1200,poor:-500};
const PLACES=[[0x4e653b,[0x3d],'german',0],[0x4e6559,[0x3d],'german',1],[0x4e6577,[0x3d],'german',2],[0x4e6595,[0x3d],'german',3],
  [0x4e65c0,[0x3d],'french',0],[0x4e65de,[0x3d],'french',1],[0x4e65fc,[0x3d],'french',2],[0x4e661a,[0x3d],'french',3],
  [0x4e6650,[0x3d],'british',0],[0x4e666e,[0x3d],'british',1],[0x4e6685,[0x3d],'british',2],
  [0x4e66b1,[0x3d],'american',0],[0x4e66c8,[0x3d],'american',1],[0x4e66df,[0x3d],'american',2],
  [0x46a614,[0x81,0xf9],'good'],[0x46a5c7,[0x81,0xf9],'poor']];
/* the figures in the player's own program, or null when it is not the release PLACES was read from: every place must
   hold its instruction, every figure must be a sensible one, and a service's must rise rank by rank */
function fromProgram(b){try{if(!b||b.length<0x400||b[0]!==0x4d||b[1]!==0x5a)return null;
    const dv=new DataView(b.buffer,b.byteOffset,b.byteLength),pe=dv.getUint32(0x3c,true);if(pe+24>b.length||dv.getUint32(pe,true)!==0x4550)return null;
    const count=dv.getUint16(pe+6,true),first=pe+24+dv.getUint16(pe+20,true),base=dv.getUint32(pe+52,true),secs=[];
    for(let i=0;i<count&&first+40*i+40<=b.length;i++){const o=first+40*i;secs.push([dv.getUint32(o+12,true),dv.getUint32(o+16,true),dv.getUint32(o+20,true)]);}
    const at=va=>{const r=va-base;for(const [rva,size,raw] of secs)if(r>=rva&&r<rva+size)return raw+r-rva;return -1;};
    const out={thresholds:{german:[],french:[],british:[],american:[]},good:0,poor:0};
    for(const [va,op,what,rank] of PLACES){const o=at(va);if(o<0||o+op.length+4>b.length)return null;for(let i=0;i<op.length;i++)if(b[o+i]!==op[i])return null;
      const v=dv.getFloat32(o+op.length,true);if(!isFinite(v)||Math.abs(v)<1||Math.abs(v)>1e6)return null;
      if(what==='good'||what==='poor')out[what]=v;else out.thresholds[what][rank]=v;}
    if(!(out.good>0&&out.poor<0))return null;
    for(const n of NATIONS){const t=out.thresholds[n];for(let i=0;i<t.length;i++)if(!(t[i]>0)||(i&&t[i]<=t[i-1]))return null;}
    return out;}catch(e){return null;}}
/* the kill points in the player's own acpoints.dat: the row for pilots of equal skill, or null */
function fromAcpoints(b){try{if(!b||b.length<124)return null;const dv=new DataView(b.buffer,b.byteOffset,b.byteLength),count=dv.getUint16(20,true),size=dv.getUint16(22,true);
    if(size!==24||b.length<100+count*size)return null;
    for(let r=0;r<count;r++){const o=100+r*size;if(dv.getInt32(o,true)!==0)continue;const row=[0,1,2,3,4].map(c=>dv.getFloat32(o+4+4*c,true));
      return row.every((v,i)=>isFinite(v)&&v>0&&v<1e5&&(!i||v>=row[i-1]))?row:null;}
    return null;}catch(e){return null;}}
function figures(program,acpoints){const g=fromProgram(program),k=fromAcpoints(acpoints);
  return {thresholds:g?g.thresholds:OWN.thresholds,good:g?g.good:OWN.good,poor:g?g.poor:OWN.poor,kill:k||OWN.kill,from:{ranks:g?'game':'ours',kills:k?'game':'ours'}};}
const FIG=W=>W&&W.figures||figures(null,null),thresholds=W=>FIG(W).thresholds;
/* medals by victories: ours, fitted to the aces' own awards in PILOTS.DAT and the help file's account of the German
   orders (FORMATS.md). [medal, victories, from (day) or 0, to (day) or 0] in the order they are looked at */
const D=(y,m,d)=>C.day(y,m,d);
const MEDAL_RULES={
  german:[[14,1],[13,4],[12,6,0,D(1917,1,1)],[12,10,D(1917,1,1)],[11,8,0,D(1916,11,1)],[11,16,D(1916,11,1),D(1917,1,1)],[11,20,D(1917,1,1)],[9,40],[10,60]],
  french:[[8,2],[7,5],[6,10]],
  british:[[3,5],[2,15,D(1918,6,3)],[1,20],[0,40]],
  american:[[5,5],[8,5],[4,25]]};
const WAR_END=()=>C.day(1918,11,11);
const text=b=>{let s='';for(let i=0;i<b.length;i++)s+=String.fromCharCode(b[i]);return s.replace(/\r/g,'');};

/* ---------- the world ---------- */
function world(o){const W={squadrons:o.squadrons||[],offensives:o.offensives||[],pilots:o.pilots||[],aero:new Map(),has:o.has||(()=>true),shell:o.shell||(()=>null),strings:new Map(),abbr:new Map()};
  (o.marks||[]).forEach((list,k)=>{for(const m of list||[])if(m.kindNo===0)W.aero.set(m.id,{map:k,name:m.name,side:m.side,id:m.id});});
  const get=n=>{try{return W.shell(n);}catch(e){return null;}};
  const pr=get('planrstr.dat');if(pr)W.strings=C.strings(pr);const ab=get('abrevstr.dat');if(ab)W.abbr=C.strings(ab);
  W.figures=figures(o.program||null,get('acpoints.dat'));
  W.text=n=>{const b=get(n);return b?text(b):null;};
  W.sq=new Map(W.squadrons.map(s=>[s.id,s]));
  return W;}
const ranks=(W,nation)=>{if(!OWN_RANKS[nation])nation='british';const i=NATIONS.indexOf(nation);return OWN_RANKS[nation].map((x,r)=>W&&W.strings.get(400+100*i+r)||x);};
const abbr=(W,nation,r)=>{if(!OWN_ABBR[nation])nation='british';const i=NATIONS.indexOf(nation);return W&&W.abbr.get(400+100*i+r)||OWN_ABBR[nation][r];};
const medalName=(W,n)=>W&&W.strings.get(1100+n)||OWN_MEDALS[n]||'medal';
/* a squadron's name as a player says it: SQUADRON.DAT keeps the British by number alone */
const sqName=sq=>!sq?'':/^\d+( RNAS)?$/.test(sq.name)?'No. '+sq.name+' Squadron':sq.name.replace(/\s+/g,' ');
/* where a squadron is on a day: its aerodrome (its last move by then) when that is on one of the four front maps */
function baseOf(W,sq,day){const b=C.baseOn(sq,day),a=b!=null&&W.aero.get(b);return a&&a.map<=3?a:null;}
function planesOf(W,sq,day){return sq.planes.filter(p=>p.from<=day&&day<=p.to&&W.has(p.plane)).sort((a,b)=>a.from-b.from).map(p=>p.plane);}
/* the fighter squadrons of a nation at the front on a day, as the new pilot's dossier offers them */
function squadrons(W,nation,day){const out=[];for(const sq of W.squadrons){if(sq.nation!==nation||sq.role!=='fighter')continue;const a=baseOf(W,sq,day);if(!a)continue;const pl=planesOf(W,sq,day);if(pl.length)out.push({id:sq.id,name:sqName(sq),quality:sq.qualityNo,aerodrome:a.name,map:a.map,planes:pl});}
  return out.sort((a,b)=>a.map-b.map||a.name.localeCompare(b.name,undefined,{numeric:true}));}
/* the dates a pilot may enlist: the first of every month from January 1916 to November 1918 (the game's help, Tutorial 4).
   An American who enlists before 16 February 1918 flies for the French, in the Lafayette Escadrille (planrstr.dat 179). */
function enlistDates(){const out=[];for(let y=1916;y<=1918;y++)for(let m=1;m<=12;m++){if(y===1918&&m>11)break;out.push(C.day(y,m,1));}return out;}
const LAFAYETTE_UNTIL=()=>C.day(1918,2,16);
function service(nation,day){return nation==='american'&&day<LAFAYETTE_UNTIL()?'french':nation;}

/* ---------- a new pilot ---------- */
function create(W,o){const born=NATIONS.includes(o.nation)?o.nation:'british',day=o.day||C.day(1917,4,1),nation=service(born,day);
  let sq=o.squadron!=null?W.sq.get(o.squadron):null;
  if(born==='american'&&nation==='french')sq=W.squadrons.find(s=>/lafayette/i.test(s.name))||sq;
  const list=squadrons(W,nation,day);if(!sq||!list.some(x=>x.id===sq.id))sq=list.length?W.sq.get(list[0].id):null;
  const top=thresholds(W)[nation].length;
  const p={v:1,first:String(o.first||'').trim().slice(0,21),surname:String(o.surname||'').trim().slice(0,26)||'Smith',born,nation,side:SIDE(nation),
    rank:Math.max(0,Math.min(top,o.rank|0)),squadron:sq?sq.id:null,enlisted:day,day,missions:0,points:0,rep:0,
    victories:[],medals:[],status:'active',until:0,wounds:0,log:[],pending:null,offer:null,next:null,seed:(o.seed|0)||1+Math.floor(day%9973)};
  p.name=(p.first?p.first+' ':'')+p.surname;
  log(p,'Enlisted in the '+cap(nation)+' service'+(born!==nation?' (Americans before 16 February 1918 fly with the French)':'')+'; posted to '+sqName(sq)+'.');
  return p;}
const cap=s=>s?s[0].toUpperCase()+s.slice(1):s;
function log(p,s){p.log.push({day:p.day,text:s});if(p.log.length>80)p.log.splice(0,p.log.length-80);}

/* ---------- the next mission ---------- */
/* what a fighter squadron flies (briefstr.dat 300 to 313 the game's kinds): ours, weighted by the offensives in offense.dat */
function next(W,p,rnd){rnd=rnd||Math.random;if(p.status!=='active')return null;const sq=W.sq.get(p.squadron);if(!sq)return null;
  const a=baseOf(W,sq,p.day);const planes=planesOf(W,sq,p.day);if(!a||!planes.length)return null;
  /* the lowest ranks fly the squadron's older machines, the highest its newest (the game's help, Tutorial 4) */
  const TH=thresholds(W),top=(TH[p.nation]||TH.british).length,plane=planes.length===1?planes[0]:p.rank===0?planes[0]:p.rank>=top-1?planes[planes.length-1]:planes[Math.floor(rnd()*planes.length)];
  const off=W.offensives.find(o=>o.map===a.map&&o.from<=p.day&&p.day<=o.to)||null,ours=off&&SIDE(off.nation)===p.side;
  const w={patrol:35,intercept:20,escort:15,balloon:15,ground:12};if(off){if(ours){w.ground*=2.5;w.escort*=1.5;w.balloon*=1.5;}else{w.intercept*=2;w.patrol*=1.3;}}
  let r=rnd()*Object.values(w).reduce((s,x)=>s+x,0),kind='patrol';for(const [k,x] of Object.entries(w)){if(r<x){kind=k;break;}r-=x;}
  const target=[3,4,5,0,2][Math.floor(rnd()*5)];
  return {day:p.day,map:a.map,squadron:sq.id,squadronName:sqName(sq),aerodrome:a.id,aerodromeName:a.name,plane,kind,target,offensive:off?{nation:off.nation,ours:!!ours}:null};}

/* ---------- after a mission ---------- */
/* points for one mission, our own simple rule in place of the program's sum over the mission's events (0x46ab60): 100 (our
   figure) for each step of the result (failed -1, ineffective 0, successful 1, excellent 2: debrfstr.dat 400 to 403)
   and each kill by the enemy's quality (the figures in use: the player's acpoints.dat, or ours) */
function result(grade){return grade>=7?2:grade>=5?1:grade>=3?0:-1;}
function points(W,outcome){const K=FIG(W).kill,q=Math.max(0,Math.min(4,outcome.quality==null?2:outcome.quality|0));let s=100*result(outcome.grade|0);
  (outcome.kills||[]).forEach((k,i)=>{s+=K[i<(outcome.aceKills|0)?4:q];});return s;}
function promote(W,p){const TH=thresholds(W),t=TH[p.nation]||TH.british;if(p.rank>=t.length)return false;if(p.points<t[p.rank])return false;p.points-=t[p.rank];p.rank++;return true;}
function medalsDue(p){const out=[],n=p.victories.length,have=new Set(p.medals.map(m=>m.medal));
  for(const [m,v,from,to] of MEDAL_RULES[p.nation]||[]){if(have.has(m)||n<v||(from&&p.day<from)||(to&&p.day>=to))continue;out.push(m);have.add(m);}
  if(p.born==='american'&&p.nation==='french'&&n>=5&&!have.has(5))out.push(5);   /* Americans with the French came home with the D.S.C. too (Lufbery, Thaw) */
  return out;}
function debrief(W,p,o,rnd){rnd=rnd||Math.random;const ev=[],say=(kind,t,x)=>{const e=Object.assign({kind,text:t,day:p.day},x||{});ev.push(e);log(p,t);return e;};
  if(p.status!=='active')return ev;const sq0=W.sq.get(p.squadron);
  p.missions++;const got=points(W,o);p.points+=got;p.rep+=got;
  for(const k of o.kills||[]){p.victories.push({day:p.day,plane:k});}
  if((o.kills||[]).length)say('victory',(o.kills.length===1?'One victory':o.kills.length+' victories')+' confirmed: '+p.victories.length+' in all.');
  say('points','Mission '+p.missions+': '+(got>=0?'+':'')+Math.round(got)+' points.',{points:got});
  /* shot down or crashed: our rules, in the game's words for what can happen (debrfstr.dat 46 to 59, 700 to 704) */
  let hosp=0;
  if(o.down){const x=rnd(),hard=o.down==='shot';
    if(o.overEnemy){if(x<(hard?.3:.15)){p.status='killed';say('killed','Lost over the far side of the lines; he did not come home.');}
      else{const y=rnd();if(y<.2){hosp=30+Math.floor(rnd()*60);say('escaped','Forced down behind the enemy\'s lines and taken prisoner. He slipped away and found his way back to our side.');}
        else{p.status='pow';say('pow','Forced down behind the enemy\'s lines and taken prisoner. He will sit out the war in a camp.');}}}
    else{if(x<(hard?.2:.1)){p.status='killed';say('killed',hard?'Shot down; he did not survive.':'Crashed; he did not survive his wounds.');}
      else if(x<(hard?.25:.13)){p.status='maimed';say('maimed','Too badly hurt to fly again. Invalided out of the service.');}
      else if(x<(hard?.75:.55)){hosp=14+Math.floor(rnd()*70);p.wounds++;say('wounded','Wounded, and sent to a field hospital to mend.');}
      else say('unhurt',hard?'Shot down over our lines, and walked away.':'Crashed, and walked away.');}}
  else if((o.hurt||0)>.5&&rnd()<o.hurt-.3){hosp=7+Math.floor(rnd()*30);p.wounds++;say('wounded','Hit in the fight; sent to a field hospital to mend.');}
  if(p.status!=='active'){p.next=null;return ev;}
  /* promotion (the figures in use) and medals */
  if(promote(W,p))say('promotion','Promoted to '+ranks(W,p.nation)[p.rank]+'.',{rank:p.rank,letter:'disprom'+(1+Math.floor(rnd()*3))+'.txt'});
  for(const m of medalsDue(p)){p.medals.push({day:p.day,medal:m});say('medal','Awarded the '+medalName(W,m)+'.',{medal:m,letter:'medal'+String(m).padStart(2,'0')+'.txt'});}
  /* the date: the next day the squadron flies, one to three days on (ours), or back from hospital */
  const before=p.day;p.day+=hosp?hosp:1+Math.floor(rnd()*3);if(hosp)say('back','Back with the squadron on '+C.dateText(p.day)+'.');
  if(p.day>=WAR_END()){p.day=WAR_END();p.status='retired';const n=p.victories.length;say('armistice','The guns fall silent. He goes home '+(n>=20?'one of the great aces of the war':n>=5?'an ace':'with his war behind him')+'.');p.next=null;return ev;}
  /* a transfer asked for: decided after the mission (the game's help, Tutorial 4): easier into poorer squadrons than elite ones */
  if(p.pending){const to=W.sq.get(p.pending.to),open=to&&baseOf(W,to,p.day)&&planesOf(W,to,p.day).length;const d=to?to.qualityNo-(sq0?sq0.qualityNo:2):0;
    if(open&&rnd()<Math.max(.15,.85-.25*Math.max(0,d))){p.offer={to:to.id,why:'asked'};say('transfer-ok','Transfer to '+sqName(to)+' approved.',{to:to.id});}
    else say('transfer-no','Transfer to '+sqName(to)+' denied.');p.pending=null;}
  /* the squadron's record (sqdisp.dat 50 and 60: HQ moves a pilot for an exemplary or a poor record): by the figures in use, with our own throw of one in two */
  if(!p.offer&&p.rep>FIG(W).good&&rnd()<.5){const b=better(W,p,1);if(b){p.offer={to:b.id,why:'record'};p.rep=0;say('transfer-offer','Your record has been noticed: HQ offers you a place in '+sqName(b)+'.',{to:b.id});}}
  if(p.rep<FIG(W).poor&&rnd()<.5){const b=better(W,p,-1);if(b){moveTo(p,b.id);p.rep=0;say('transfer-poor','Your results have disappointed HQ. You are posted to '+sqName(b)+'.',{to:b.id,letter:'distran'+(1+Math.floor(rnd()*2))+'.txt'});}}
  /* the squadron itself: a move, new planes, or gone from the front (sqdisp.dat 10, 11, 21, 70, 80) */
  const sq=W.sq.get(p.squadron);if(sq){const a0=baseOf(W,sq,before),a1=baseOf(W,sq,p.day),pl0=planesOf(W,sq,before),pl1=planesOf(W,sq,p.day);
    if(!a1||!pl1.length){const b=better(W,p,0);if(b){moveTo(p,b.id);say('transfer-gone',sqName(sq)+' is no longer on the front. HQ transfers you to '+sqName(b)+', a squadron of the same standing.',{to:b.id});}}
    else{if(a0&&a1.id!==a0.id)say('move',sqName(sq)+' has moved to '+a1.name+'.');
      for(const x of pl1)if(!pl0.includes(x))say('new-plane','New planes for the squadron.',{plane:x});
      for(const x of pl0)if(!pl1.includes(x))say('old-plane','Planes retired from the squadron.',{plane:x});}}
  p.next=next(W,p,rnd);return ev;}
function moveTo(p,id){p.squadron=id;p.offer=null;p.pending=null;}
/* a squadron of the pilot's nation at the front: better (dir 1), poorer (-1) or the same quality (0), nearest in quality */
function better(W,p,dir){const cur=W.sq.get(p.squadron),q=cur?cur.qualityNo:2;const l=squadrons(W,p.nation,p.day).filter(s=>s.id!==p.squadron&&(dir>0?s.quality>q:dir<0?s.quality<q:true));
  l.sort((a,b)=>Math.abs(a.quality-q-dir)-Math.abs(b.quality-q-dir)||(cur?Math.abs(a.map-(baseOf(W,cur,p.day)||{map:a.map}).map):0));return l.length?W.sq.get(l[0].id):null;}
function requestTransfer(W,p,id){if(p.status!=='active'||!W.sq.get(id)||id===p.squadron)return false;p.pending={to:id,day:p.day};log(p,'Asked for a transfer to '+sqName(W.sq.get(id))+'.');return true;}
function accept(W,p,rnd){if(!p.offer)return false;const to=W.sq.get(p.offer.to);moveTo(p,p.offer.to);log(p,'Transferred to '+sqName(to)+'.');p.next=next(W,p,rnd);return true;}
function decline(p){if(!p.offer)return false;p.offer=null;log(p,'Declined the transfer.');return true;}
/* the game's own letter for an event, filled in: Date, To (rank. name, squadron), and the rank or the medal's words */
function letter(W,p,e){if(!e||!e.letter)return null;const t=W.text(e.letter);if(!t)return null;const date=C.dateText(e.day),sq=sqName(W.sq.get(p.squadron));
  if(/^medal/.test(e.letter)){return t.replace('%s %s',ranks(W,p.nation)[p.rank]+' '+p.name).replace(/%s/g,date).trim();}
  const vals=[date,abbr(W,p.nation,p.rank),p.name,sq,ranks(W,p.nation)[p.rank]];let i=0;return t.replace(/%s/g,()=>vals[i++]||'').trim();}
const api={NATIONS,OWN,figures,thresholds,MEDAL_RULES,world,ranks,abbr,medalName,sqName,squadrons,enlistDates,service,create,next,debrief,points,promote,medalsDue,requestTransfer,accept,decline,letter,baseOf,planesOf,LAFAYETTE_UNTIL,WAR_END};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBCareer=api;
})(typeof window!=='undefined'?window:globalThis);
