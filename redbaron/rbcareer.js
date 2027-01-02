/* Rabblings Engine: Red Baron 3D, the pilot's career. Our own code; the squadrons, aerodromes, dates, ranks, medals, aces
   and the letters' words are the game's own, read from the player's files (redbaron/rbcampaign.js, FORMATS.md "The career").
   The RULES are the game's own too, as its program keeps them, and every figure they go by is in the game's ruleset,
   rulesets/redbaron/career.yaml, which the page reads at every start and a mod may lay its own entries over. There is no
   figure of the game's in this file: where one is needed it is asked of the rules (W.rules). What is still our own
   stand-in is marked (ours) here and in the ruleset, and listed in redbaron/ORIGINAL-VS-OURS.md.
   No page in it: the page (rbmain.js) draws the screens, tests/rbcareer.js runs careers headless.

     RabRBCareer.world({squadrons, marks:[map 0..3 landmarks], offensives, pilots, shell(name) -> bytes or null, has(plane),
                        rules: career.yaml as read (RabRBRules.load in the page, mod/yaml.js in a test)})
                                    the game's world for careers: every squadron, where it is and what it flies, by date.
                                    Says in plain words what is wrong when the rules are missing or broken.
     RabRBCareer.check(rules) -> [what is wrong with a ruleset, in plain words]  (nothing: it can be played by)
     RabRBCareer.NATIONS, ranks(W, nation), medalName(W, n), enlistDates(W), dossier(W, nation, day), squadrons(W, nation, day)
     RabRBCareer.thresholds(W)      the promotion points, by service and rank
     RabRBCareer.create(W, {first, surname, nation, day, squadron, rank}) -> a new pilot (plain data, for RabSaves)
     RabRBCareer.next(W, pilot, rnd) -> the next mission: {day, map, squadron, aerodrome, plane, kind, target, offensive}
     RabRBCareer.debrief(W, pilot, outcome, rnd) -> events: applies one flown mission to the pilot, in the program's own
                                    order: his fate, the mission's result, conduct, victories, points, wounds and
                                    capture, the date, a medal or promotion, the war's end, transfers
        outcome (what a flight tells the career; redbaron/rbmission.js fills it): {
          kills:[plane ids], aceKills (how many of them were aces), quality 0..4 of the enemy, plane (his own),
          leader (he led the flight), time (seconds flown), hurt 0..1 (the share of his plane's strength lost),
          flight:[share lost of each plane of his flight, his own first], flightKills,
          rate:{table 'patrol'|'attack'|'escort', achieved, nearest (miles he came to the target) or reached}, grade 2..7 (our own verdict, used when nothing can be rated),
          ground:[{id 'class.number', share, n}], friendly:{kills:[plane ids], at:[seconds], foeAt:[seconds of his own kills]}, offences:[{level}],
          down: null|'shot'|'crashed', where:{home, friend, enemy (miles)}, overEnemy, injury 0..1 (when the flight knows it),
          realism: the shared realism settings in effect (flight/realism.js; an older record's {feel, foe} is read too)}
     RabRBCareer.score(W, pilot, outcome, result) -> {air, ground, kills, result, modifier, total}
     RabRBCareer.modifier(W, settings)      -> the score modifier for the shared realism settings (flight/realism.js)
     RabRBCareer.result(W, outcome, captured) -> -1 failed, 0 ineffective, 1 successful, 2 excellent
     RabRBCareer.requestTransfer(W, pilot, squadronId); accept(W, pilot), decline(pilot) for an offer kept from an older save
     RabRBCareer.letter(W, pilot, ev) -> the game's own letter for an event (disprom1.txt, medal03.txt ...) where the files have it
   A pilot is plain data: text, numbers, lists and records, nothing else, so RabSaves keeps it as it is. */
(function(root){
'use strict';
const C=root.RabRBCampaign||(typeof require!=='undefined'?require('./rbcampaign.js'):null);
const NATIONS=['german','french','british','american'];
const SIDE=n=>n==='german'?'german':'allied';
const D=a=>C.day(a[0],a[1],a[2]);
const text=b=>{let s='';for(let i=0;i<b.length;i++)s+=String.fromCharCode(b[i]);return s.replace(/\r/g,'');};
const cap=s=>s?s[0].toUpperCase()+s.slice(1):s;
const num=x=>typeof x==='number'&&isFinite(x),list=x=>Array.isArray(x),rec=x=>!!x&&typeof x==='object'&&!Array.isArray(x);

/* ---------- the rules: is a ruleset one the career can be played by? ---------- */
function check(R){const bad=[],need=(ok,what)=>{if(!ok)bad.push(what);return ok;};
  if(!need(rec(R),'The career\'s rules are not there (rulesets/redbaron/career.yaml).'))return bad;
  if(need(list(R.services),'services is missing.'))for(const n of NATIONS){const s=R.services.find(x=>x&&x.id===n);
    if(!need(s,'services has no entry for '+n+'.'))continue;
    need(list(s.promotion)&&s.promotion.length>0&&s.promotion.every((x,i)=>num(x)&&x>0&&(!i||x>s.promotion[i-1])),n+': promotion must be rising points, one for each step of rank.');
    need(list(s.medals)&&s.medals.every(x=>typeof x==='string'),n+': medals must list the families of medals looked through.');
    need(list(s.ranks)&&list(s.short)&&s.ranks.length>(list(s.promotion)?s.promotion.length:0),n+': ranks and short must name one rank more than promotion has steps.');}
  const P=R.promotion;need(rec(P)&&num(P.low_points)&&num(P.low_conduct)&&num(P.low_back)&&list(P.letters),'promotion needs low_points, low_conduct, low_back and letters.');
  const E=R.enlist,date=a=>list(a)&&a.length===3&&a.every(num);need(rec(E)&&date(E.first)&&date(E.last)&&date(E.start)&&date(E.lafayette_until)&&num(E.lafayette),'enlist needs first, last, start, lafayette and lafayette_until.');
  need(rec(R.war_end)&&date(R.war_end.date)&&list(R.war_end.outcomes)&&R.war_end.outcomes.length>0,'war_end needs a date and outcomes.');
  const S=R.score;need(rec(S)&&['result_step','leader','ace_bonus','own_quality','ace_quality','whole_kill'].every(k=>num(S[k]))&&list(S.quality_from),'score needs result_step, leader, ace_bonus, own_quality, ace_quality, whole_kill and quality_from.');
  need(rec(R.modifier)&&list(R.modifier.enemy_skill)&&R.modifier.enemy_skill.length===2&&R.modifier.enemy_skill.every(num),'modifier needs its factors and enemy_skill.');
  need(rec(R.losses)&&['half_from','badly','small_flight','small_under','reach_miles'].every(k=>num(R.losses[k])),'losses needs half_from, badly, small_flight, small_under and reach_miles.');
  const F=R.fate;need(rec(F)&&rec(F.capture)&&rec(F.captive)&&rec(F.wounds)&&num(F.away_miles)&&['enemy_within','friends_beyond','hurt','ratio'].every(k=>num(F.capture[k]))&&['throw','free_at','month_days'].every(k=>num(F.captive[k]))&&['maimed','power','hospital_days'].every(k=>num(F.wounds[k]))&&list(F.wounds.spread),'fate needs capture, away_miles, captive and wounds in full.');
  need(rec(R.injury)&&['shot','crashed','hit'].every(k=>rec(R.injury[k])&&list(R.injury[k].range)),'injury needs shot, crashed and hit.');
  const Dy=R.days;if(need(rec(Dy)&&['missions','most','mission_hours','start_weather','log'].every(k=>num(Dy[k]))&&Dy.missions>0&&list(Dy.medal_days)&&list(Dy.seasons)&&Dy.seasons.length>0&&list(Dy.weather)&&list(Dy.after),'days needs missions, most, mission_hours, medal_days, seasons, weather, after, start_weather and log.')){
    for(const s of Dy.seasons)need(rec(s)&&list(s.to)&&num(s.sunrise)&&num(s.sunset)&&num(s.least)&&num(s.spread)&&Dy.after.some(a=>a&&a.id===s.after),'days: a season needs to, sunrise, sunset, least, spread and an "after" row that exists.');
    for(const w of [...Dy.weather,...Dy.after])need(rec(w)&&list(w.next)&&w.next.length>0&&w.next.every(x=>list(x)&&num(x[0])&&num(x[1])),'days: a weather row needs next: [[figure, weather], ...].');}
  const M=R.missions;need(rec(M)&&list(M.kinds)&&M.kinds.length>0&&M.kinds.every(k=>k&&typeof k.id==='string'&&num(k.weight))&&list(M.targets)&&list(M.grades),'missions needs kinds (each an id and a weight), targets and grades.');
  const Cd=R.conduct;need(rec(Cd)&&['friend_hit_chance','excuse_seconds','poor','good','record_chance'].every(k=>num(Cd[k]))&&rec(Cd.friend_kills)&&list(Cd.findings)&&list(Cd.letter_two),'conduct needs friend_hit_chance, excuse_seconds, friend_kills, findings, letter_two, poor, good and record_chance.');
  if(rec(Cd)&&list(Cd.findings))for(const k of ['cleared','reprimand','demoted','prison','death'])need(Cd.findings.some(f=>f&&f.id===k&&num(f.level)),'conduct: findings has no "'+k+'".');
  need(rec(R.transfer)&&rec(R.transfer.ordered)&&rec(R.transfer.asked)&&num(R.transfer.asked.throw),'transfer needs ordered and asked.');
  need(list(R.medals),'medals is missing.');
  if(need(list(R.medal_rules),'medal_rules is missing.'))for(const m of R.medal_rules)need(rec(m)&&num(m.medal)&&typeof m.family==='string'&&typeof m.service==='string'&&list(m.when)&&m.when.length>0,'medal_rules: "'+(m&&m.id)+'" needs family, service, medal and when.');
  need(list(R.kill_points)&&R.kill_points.length>0&&R.kill_points.every(r=>r&&num(r.diff)&&list(r.points)&&r.points.length>=5&&r.points.every(num)),'kill_points needs rows of diff and five points.');
  need(list(R.planes)&&R.planes.every(x=>x&&num(x.id)&&num(x.class)),'planes needs every plane\'s id and class.');
  need(list(R.targets)&&R.targets.every(x=>x&&x.id!=null&&num(x.points)),'targets needs ids and points.');
  if(need(list(R.ratings),'ratings is missing.'))for(const t of R.ratings)need(rec(t)&&list(t.lost)&&list(t.achieved)&&list(t.rows)&&t.rows.length===t.achieved.length&&t.rows.every(r=>list(r)&&r.length===t.lost.length&&r.every(num)),'ratings: "'+(t&&t.id)+'" needs lost, achieved and a row of results for each achieved figure.');
  return bad;}

/* ---------- the world ---------- */
function world(o){const R=o.rules,bad=check(R);if(bad.length)throw new Error('The career cannot start: its rules are not right. '+bad.slice(0,4).join(' '));
  const W={rules:R,squadrons:o.squadrons||[],offensives:o.offensives||[],pilots:o.pilots||[],aero:new Map(),has:o.has||(()=>true),shell:o.shell||(()=>null),strings:new Map(),abbr:new Map(),words:new Map()};
  (o.marks||[]).forEach((list,k)=>{for(const m of list||[])if(m.kindNo===0)W.aero.set(m.id,{map:k,name:m.name,side:m.side,id:m.id});});
  const get=n=>{try{return W.shell(n);}catch(e){return null;}};
  const pr=get('planrstr.dat');if(pr)W.strings=C.strings(pr);const ab=get('abrevstr.dat');if(ab)W.abbr=C.strings(ab);const db=get('debrfstr.dat');if(db)W.words=C.strings(db);
  W.text=n=>{const b=get(n);return b?text(b):null;};
  W.sq=new Map(W.squadrons.map(s=>[s.id,s]));
  /* the rules, laid out for looking up */
  W.svc=new Map(R.services.map(s=>[s.id,s]));W.kill=new Map(R.kill_points.map(r=>[r.diff,r.points]));W.cls=new Map(R.planes.map(x=>[x.id,x.class]));
  W.target=new Map(R.targets.map(x=>[String(x.id),x.points]));W.rating=new Map(R.ratings.map(x=>[x.id,x]));W.medals=new Map(R.medals.map(m=>[m.id,m.name]));
  W.end=D(R.war_end.date);W.laf=D(R.enlist.lafayette_until);
  return W;}
const SV=(W,n)=>W.svc.get(n)||W.svc.get('british');
const thresholds=W=>Object.fromEntries(NATIONS.map(n=>[n,SV(W,n).promotion.slice()]));
/* the game's rank names (planrstr.dat 400 + 100 x nation + rank) and short forms (abrevstr.dat, the same numbers); the
   ruleset's where the files are not to hand */
const ranks=(W,nation)=>{const i=Math.max(0,NATIONS.indexOf(nation)),s=SV(W,nation);return s.ranks.map((x,r)=>W.strings.get(400+100*i+r)||x);};
const abbr=(W,nation,r)=>{const i=Math.max(0,NATIONS.indexOf(nation)),s=SV(W,nation);return W.abbr.get(400+100*i+r)||s.short[r]||'';};
/* medals: planrstr.dat 1100 + n, the numbers PILOTS.DAT gives its aces' medals (medal00.txt ... medal14.txt their citations) */
const medalName=(W,n)=>W.strings.get(1100+n)||W.medals.get(n)||'medal';
/* a squadron's name as a player says it: SQUADRON.DAT keeps the British by number alone */
const sqName=sq=>!sq?'':/^\d+( RNAS)?$/.test(sq.name)?'No. '+sq.name+' Squadron':sq.name.replace(/\s+/g,' ');
/* where a squadron is on a day: its aerodrome (its last move by then) when that is on one of the four front maps */
function baseOf(W,sq,day){const b=C.baseOn(sq,day),a=b!=null&&W.aero.get(b);return a&&a.map<=3?a:null;}
function planesOf(W,sq,day){return sq.planes.filter(p=>p.from<=day&&day<=p.to&&W.has(p.plane)).sort((a,b)=>a.from-b.from).map(p=>p.plane);}
const entry=(W,sq,day)=>{const a=baseOf(W,sq,day);if(!a)return null;const pl=planesOf(W,sq,day);return pl.length?{id:sq.id,name:sqName(sq),quality:sq.qualityNo,aerodrome:a.name,map:a.map,planes:pl}:null;};
/* the fighter squadrons of a nation at the front on a day, as the new pilot's dossier offers them */
function squadrons(W,nation,day){const out=[];for(const sq of W.squadrons){if(sq.nation!==nation||sq.role!=='fighter')continue;const e=entry(W,sq,day);if(e)out.push(e);}
  return out.sort((a,b)=>a.map-b.map||a.name.localeCompare(b.name,undefined,{numeric:true}));}
/* the dates a pilot may enlist: the first of every month between the ruleset's two (the game's help, Tutorial 4) */
function enlistDates(W){const E=W.rules.enlist,out=[],last=D(E.last);for(let y=E.first[0],m=E.first[1];;m++){if(m>12){m=1;y++;}const d=C.day(y,m,1);if(d>last)break;out.push(d);}return out;}
/* an American who enlists before his own service is at the front flies with the squadron the ruleset names (the Lafayette
   Escadrille, planrstr.dat 179): he stays an American, in rank and medals, as the program keeps him */
const lafayette=(W,nation,day)=>nation==='american'&&day<W.laf?W.sq.get(W.rules.enlist.lafayette)||null:null;
function dossier(W,nation,day){const laf=lafayette(W,nation,day),e=laf&&entry(W,laf,day);return {squadrons:laf?(e?[e]:[]):squadrons(W,nation,day),ranks:ranks(W,nation),lafayette:!!laf,until:W.laf};}
const service=(W,nation,day)=>lafayette(W,nation,day)?'french':nation;

/* ---------- a new pilot ---------- */
function create(W,o){const R=W.rules,nation=NATIONS.includes(o.nation)?o.nation:'british',day=o.day||D(R.enlist.start);
  const offered=dossier(W,nation,day).squadrons;let sq=o.squadron!=null&&offered.some(x=>x.id===o.squadron)?W.sq.get(o.squadron):null;
  if(!sq)sq=offered.length?W.sq.get(offered[0].id):null;
  const top=SV(W,nation).promotion.length;
  const p={v:2,first:String(o.first||'').trim().slice(0,21),surname:String(o.surname||'').trim().slice(0,26)||'Smith',born:nation,nation,side:SIDE(nation),
    rank:Math.max(0,Math.min(top,o.rank|0)),squadron:sq?sq.id:null,enlisted:day,day,hour:season(W,day).sunrise,missions:0,points:0,conduct:0,hours:0,last:0,weather:R.days.start_weather,
    victories:[],medals:[],status:'active',until:0,wounds:0,log:[],pending:null,offer:null,next:null,seed:(o.seed|0)||1+Math.floor(day%9973)};
  p.name=(p.first?p.first+' ':'')+p.surname;
  log(W,p,'Enlisted in the '+cap(nation)+' service'+(sq&&sq.nation!==nation?' (flying with the '+cap(sq.nation)+' until his own service reaches the front)':'')+'; posted to '+sqName(sq)+'.');
  return p;}
function log(W,p,s){p.log.push({day:p.day,text:s});const keep=W.rules.days.log;if(p.log.length>keep)p.log.splice(0,p.log.length-keep);}
/* a pilot kept by an older release carries on: his record becomes his conduct, and what was not kept starts from now */
function migrate(W,p){if(p.v>=2)return p;if(p.conduct==null)p.conduct=+p.rep||0;delete p.rep;if(p.hours==null)p.hours=0;if(p.last==null)p.last=p.victories?p.victories.length:0;
  if(p.weather==null)p.weather=W.rules.days.start_weather;if(p.hour==null)p.hour=season(W,p.day).sunrise;if(!p.born)p.born=p.nation;p.v=2;return p;}


/* ---------- the squadron's other pilots ---------- */
/* (game) the program keeps every pilot of his squadron in his file (campaign\campgnNN.dat, read under Wine): the aces of
   PILOTS.DAT posted there, and pilots of its own with the names of fnamesN.txt and lnamesN.txt, each with his rank,
   victories, medals and photograph; those lost are replaced. How many, their ranks and how their days go when he is not
   with them was not followed: the ruleset's roster figures are (ours). */
const lines=b=>b?text(b).split('\n').map(x=>x.trim()).filter(Boolean):[];
function postedOn(pl,d){let q=null;for(const x of pl.postings||[])if(x.day<=d&&(!q||x.day>=q.day))q=x;return q&&q.squadron;}
function aceRank(pl,d){let r=null;for(const x of pl.ranks||[])if(x.day<=d&&(!r||x.day>=r.day))r=x;return r?r.rank%100:2;}
function recruit(W,p,rnd,rank){const R=W.rules.roster,n=Math.max(0,NATIONS.indexOf(service(W,p.nation,p.day)));
  const F=lines(W.shell('fnames'+n+'.txt')),L=lines(W.shell('lnames'+n+'.txt')),pick=a=>a.length?a[Math.floor(rnd()*a.length)]:'';
  p.rosterNo=(p.rosterNo|0)+1;const r=rank!=null?rank:(()=>{let x=rnd()*R.ranks.reduce((a,b)=>a+b,0);for(let i=0;i<R.ranks.length;i++){x-=R.ranks[i];if(x<0)return i;}return 0;})();
  const nm=(pick(F)+' '+(pick(L)||'Smith')).trim();
  return {no:p.rosterNo,name:nm,rank:r,kills:0,victories:[],missions:0,status:'active',joined:p.day,photo:Math.floor(rnd()*R.photos)};}
function roster(W,p,rnd){rnd=rnd||Math.random;const R=W.rules.roster;if(!R)return [];if(p.roster&&p.roster.squadron===p.squadron)return p.roster.pilots;
  const sq=W.sq.get(p.squadron),out=[];
  for(const pl of W.pilots||[])if(sq&&postedOn(pl,p.day)===sq.id&&out.length<R.size)out.push({no:'a'+pl.no,ace:{no:pl.no},name:pl.name,rank:aceRank(pl,p.day),kills:(pl.kills||[]).filter(k=>k.day<=p.day).length,victories:[],missions:0,status:'active',joined:p.day});
  while(out.length<R.size)out.push(recruit(W,p,rnd));
  p.roster={squadron:p.squadron,pilots:out};return out;}
/* after a mission: what became of those who flew with him (the flight tells), the squadron's other days (ours), and new
   pilots for those lost; the losses are the Squadron Ops room's news */
function rosterAfter(W,p,o,rnd){const R=W.rules.roster;if(!R||!p.roster)return [];const L=p.roster.pilots,news=[];
  for(const c of o.crew||[]){const x=L.find(y=>String(y.no)===String(c.no));if(!x)continue;x.missions++;
    for(const k of c.kills||[]){x.kills++;x.victories.push({day:p.day,plane:k});}
    if(c.dead){x.status='killed';x.lost=p.day;news.push({kind:'death',name:x.name,rank:x.rank,day:p.day,ace:x.ace||null});}
    else if(c.down&&rnd()<R.down_lost){x.status='missing';x.lost=p.day;news.push({kind:'missing',name:x.name,rank:x.rank,day:p.day});}}
  const flew=new Set((o.crew||[]).map(c=>String(c.no)));
  for(const x of L){if(x.status!=='active'||flew.has(String(x.no)))continue;x.missions++;
    if(rnd()<R.kill_chance*(1+x.rank*R.kill_rank)){x.kills++;x.victories.push({day:p.day,plane:null});}
    if(rnd()<R.loss_chance){x.status='killed';x.lost=p.day;news.push({kind:'death',name:x.name,rank:x.rank,day:p.day,ace:x.ace||null});}}
  for(const x of L)if(x.status==='active'&&!x.ace&&x.rank<R.ranks.length-1&&x.kills>=R.promote_kills[x.rank])x.rank++;
  const live=L.filter(x=>x.status==='active').length;for(let i=live;i<R.size;i++){const n=recruit(W,p,rnd,0);L.push(n);news.push({kind:'new',name:n.name,rank:0,day:p.day});}
  if(L.length>R.keep){const gone=L.filter(x=>x.status!=='active');for(const g of gone.slice(0,L.length-R.keep))L.splice(L.indexOf(g),1);}
  return news;}

/* ---------- the days ---------- */
function season(W,day){const t=C.dateOf(day),S=W.rules.days.seasons;for(const s of S)if(t.m<s.to[0]||(t.m===s.to[0]&&t.d<s.to[1]))return s;return S[S.length-1];}
const pickNext=(row,r)=>{for(const [under,w] of row.next)if(r<=under)return w;return row.next[row.next.length-1][1];};
/* the weather moves one step (0x4a6460): by where it stands, or out of no-flying weather by the season */
function weatherStep(W,p,rnd){const Dy=W.rules.days,r=Math.floor(rnd()*101),row=Dy.weather.find(w=>w.from===p.weather)||Dy.after.find(a=>a.id===season(W,p.day).after)||Dy.after[0];p.weather=pickNext(row,r);}
const grounded=(W,p)=>!W.rules.days.weather.some(w=>w.from===p.weather);

/* ---------- the next mission ---------- */
/* what a fighter squadron flies (briefstr.dat 300 to 313 the game's kinds) and in which machine: (ours), weighted by the
   offensives in offense.dat. The game makes every squadron's missions for the day; that was not followed. */
function next(W,p,rnd){rnd=rnd||Math.random;if(p.status!=='active')return null;const sq=W.sq.get(p.squadron);if(!sq)return null;
  const a=baseOf(W,sq,p.day);const planes=planesOf(W,sq,p.day);if(!a||!planes.length)return null;
  /* the lowest ranks fly the squadron's older machines, the highest its newest (the game's help, Tutorial 4) */
  const top=SV(W,p.nation).promotion.length,plane=planes.length===1?planes[0]:p.rank===0?planes[0]:p.rank>=top-1?planes[planes.length-1]:planes[Math.floor(rnd()*planes.length)];
  const off=W.offensives.find(o=>o.map===a.map&&o.from<=p.day&&p.day<=o.to)||null,ours=off&&SIDE(off.nation)===p.side,M=W.rules.missions;
  const w=M.kinds.map(k=>[k.id,k.weight*(off?(ours?(num(k.ours)?k.ours:1):(num(k.theirs)?k.theirs:1)):1)]);
  let r=rnd()*w.reduce((s,x)=>s+x[1],0),kind=w[0][0];for(const [k,x] of w){if(r<x){kind=k;break;}r-=x;}
  const target=M.targets[Math.floor(rnd()*M.targets.length)];
  return {day:p.day,map:a.map,squadron:sq.id,squadronName:sqName(sq),aerodrome:a.id,aerodromeName:a.name,plane,kind,target,offensive:off?{nation:off.nation,ours:!!ours}:null};}

/* ---------- the mission's result and score ---------- */
const clampQ=q=>Math.max(0,Math.min(4,q==null?2:q|0));
/* a kill's points (0x539df0): the row is the victim's class less the class of the plane he flew, the column the victim's standing */
function killValue(W,victim,own,q){const cv=W.cls.get(victim),co=W.cls.get(own),d=cv==null||co==null?0:cv-co,row=W.kill.get(d)||W.kill.get(0);return row?row[clampQ(q)]||0:0;}
/* how much of his own flight was lost (0x46d030): a plane gone counts whole, one badly hit a half, his own whole when he is taken */
function lossShare(W,o,captured){const L=W.rules.losses,f=list(o.flight)&&o.flight.length?o.flight:[o.down?1:+o.hurt||0];let sum=0;
  f.forEach((s,i)=>{sum+=s>=1?1:s>=L.half_from?L.badly:i===0&&captured?1:0;});return f.length<L.small_flight&&sum<L.small_under?sum/L.small_flight:sum/f.length;}
const firstAtOrOver=(a,v)=>{let i=0;while(i<a.length-1&&a[i]<v)i++;return i;};
/* the result (0x46c280): from the game's own table for the kind of mission, by what the flight did and what it lost */
function result(W,o,captured){const M=W.rules.missions,r=o.rate,T=r&&W.rating.get(r.table);
  if(!T){const g=o.grade|0;for(const [at,res] of M.grades)if(g>=at)return res;return -1;}   /* (ours) nothing to rate: our own verdict */
  if((r.table==='attack'||r.table==='escort')&&(r.reached===false||(r.reached==null&&num(r.nearest)&&r.nearest>W.rules.losses.reach_miles)))return -1;   /* the target never come near */
  return T.rows[firstAtOrOver(T.achieved,+r.achieved||0)][firstAtOrOver(T.lost,lossShare(W,o,captured))];}
/* the score modifier (the realism options page's own sum, 0x4b68b0): each setting made easier multiplies it, by the
   shared realism standard's settings (flight/realism.js factor) and the game's figures (career.yaml modifier). A record
   kept before the options worked ({feel, foe}) is read by the ruleset's legacy table */
const RLZ=()=>root.RabFlyRealism||(typeof require!=='undefined'?(()=>{try{return require('../flight/realism.js');}catch(e){return null;}})():null);
function realismOf(W,set){set=set||{};const L=W.rules.modifier.legacy||{};if(set.feel==null&&set.foe==null)return set;
  const o=Object.assign({},set);delete o.feel;delete o.foe;if(L.feel&&L.feel[set.feel])o.model=L.feel[set.feel];if(L.foe&&num(L.foe[set.foe]))o.skill=L.foe[set.foe];
  for(const k of ['vulnerable','collisions','gforce','glare','jams','torque'])if(o[k]==null)o[k]='on';for(const k of ['ammo','fuel'])if(o[k]==null)o[k]='limited';if(o.instruments==null)o.instruments='readout';if(o.model==null)o.model='authentic';
  return o;}
function modifier(W,set){if(!set)return 1;const F=RLZ();if(!F)return 1;const Md=W.rules.modifier;return F.factor(realismOf(W,set),Md)*(num(Md.unset)?Md.unset:1);}
/* the score (0x46ab60): his kills and the damage he did and took, the ground targets, and the result, doubled for the leader */
function score(W,p,o,res){const S=W.rules.score,own=o.plane,q=clampQ(o.quality),kills=o.kills||[],fr=(o.friendly&&o.friendly.kills)||[];let air=0,credit=0,ground=0;
  /* (game, 0x5396d0) each hit's share of the plane it struck, brought down or not; without the flight's own count, each kill whole */
  const D=Array.isArray(o.dealt)?o.dealt:null;if(D)for(const x of D){const v=killValue(W,x.plane,own,x.ace?S.ace_quality:q)*S.whole_kill*x.share;air+=x.friend?-v:v;}
  kills.forEach((k,i)=>{const ace=i<(o.aceKills|0),v=killValue(W,k,own,ace?S.ace_quality:q);if(!D)air+=v*S.whole_kill;credit+=v+(ace?S.ace_bonus:0);});
  for(const k of fr){const v=killValue(W,k,own,q);if(!D)air-=v*S.whole_kill;credit-=v;}
  air-=killValue(W,own,own,S.own_quality)*Math.max(0,Math.min(1,+o.hurt||0));      /* his own plane hit: its points, by the share of it lost */
  for(const g of o.ground||[]){const pts=W.target.get(String(g.id));if(pts!=null)ground+=pts*(g.n||1)*Math.max(0,Math.min(1,g.share==null?1:+g.share));}
  const lead=o.leader===false?1:S.leader,mod=modifier(W,o.realism),part=res*S.result_step*lead;
  /* (game, 0x467da8) the debrief's Mission Score is the same sum times the realism page's own whole figure (the modifier
     as a percentage), not divided again: a hundred times the points for a mission flown at full realism */
  return {air,ground,kills:credit,result:part,modifier:mod,total:(air+ground+credit+part)*mod,shown:Math.round((air+ground+credit+part)*Math.round(mod*100))};}

/* ---------- promotion and medals ---------- */
/* promotion (0x4e6490): his points at or over his rank's figure take him up one rank and the figure is taken off; once a
   mission. First, for the player with no court martial held, points fallen under the low figure bring a warning */
function promote(W,p,warn){const P=W.rules.promotion,t=SV(W,p.nation).promotion,out={warned:false,promoted:false};
  if(warn&&p.points<P.low_points){p.conduct+=P.low_conduct;p.points+=P.low_back;out.warned=true;}
  if(p.rank<t.length&&p.points>=t[p.rank]){p.points-=t[p.rank];p.rank++;out.promoted=true;}
  return out;}
const within=(x,day)=>(!x.from||day>=D(x.from))&&(!x.until||day<=D(x.until));
/* the medal due after a mission, or null (0x4e63a0): the first rule that holds, through his service's families in order */
function medalDue(W,p,rnd){rnd=rnd||Math.random;const now=p.victories.length,last=Math.floor(p.last||0),count=m=>p.medals.filter(x=>x.medal===m).length;let due=null;
  const line=c=>{if(!within(c,p.day))return false;
    if(c.cross!=null&&!(last<c.cross&&now>=c.cross))return false;if(c.pass!=null&&!(last<c.pass&&now>c.pass))return false;
    if(c.gain!=null&&!(now-last>=c.gain))return false;if(c.step!=null&&!(c.step*Math.floor(last/c.step)+c.step<=now))return false;
    if(c.least!=null&&!(now>=c.least))return false;if(c.first!=null&&!(last===0&&now>0&&now<c.first))return false;
    if(c.hours!=null&&!(p.hours>c.hours))return false;if(c.over!=null&&!(rnd()>c.over))return false;return true;};
  for(const fam of SV(W,p.nation).medals){for(const m of W.rules.medal_rules){if(m.family!==fam||m.service!==p.nation||m.retired)continue;
      if(count(m.medal)>=(m.most||1)||!within(m,p.day)||(m.rank_most!=null&&p.rank>m.rank_most))continue;
      if(m.throw!=null&&!(rnd()>m.throw))continue;
      if(m.when.some(line)){due=m.medal;break;}}
    if(due!=null)break;}
  p.last=now;return due;}

/* ---------- transfers ---------- */
function moveTo(p,id){p.squadron=id;p.offer=null;p.pending=null;p.roster=null;}
/* the squadron HQ orders him to (0x50c410): of his service, fighters, on his own front, the first the game's list holds
   of: 'good' the least better than his own; 'poor' the best poorer one; 'gone' the best not better (stopping at an equal).
   The last two never take a squadron at or under the ruleset's floor. (reading: the list's order is SQUADRON.DAT's) */
function ordered(W,p,kind,rnd){const cur=W.sq.get(p.squadron),q=cur?cur.qualityNo:2,a=cur&&baseOf(W,cur,p.day),T=W.rules.transfer.ordered[kind]||{},floor=num(T.floor)?T.floor:-1;
  const all=W.squadrons.filter(s=>s.nation===p.nation&&s.role==='fighter'&&s.id!==p.squadron&&entry(W,s,p.day)),c=all.filter(s=>!a||baseOf(W,s,p.day).map===a.map);let best=null;
  for(const s of c){const x=s.qualityNo;
    if(kind==='good'){if(x>q&&(!best||x<best.qualityNo))best=s;}
    else if(kind==='poor'){if(x<q&&x>floor&&(!best||x>best.qualityNo))best=s;}
    else if(x<=q&&x>floor&&(!best||x>best.qualityNo)){best=s;if(x===q)break;}}
  if(!best&&kind==='gone')best=c[0]||all[0]||null;
  return best;}
function requestTransfer(W,p,id){if(p.status!=='active'||!W.sq.get(id)||id===p.squadron)return false;p.pending={to:id,day:p.day};log(W,p,'Asked for a transfer to '+sqName(W.sq.get(id))+'.');return true;}
/* an offer kept from an older save is still his to take or leave */
function accept(W,p,rnd){if(!p.offer)return false;const to=W.sq.get(p.offer.to);moveTo(p,p.offer.to);log(W,p,'Transferred to '+sqName(to)+'.');p.next=next(W,p,rnd);return true;}
function decline(p){if(!p.offer)return false;p.offer=null;p.log.push({day:p.day,text:'Declined the transfer.'});return true;}

/* ---------- after a mission ---------- */
/* how badly he is hurt, 0 to 1. (game, 0x4104b0) Every round that strikes him, and the ground striking his cockpit, is a
   throw that SETS his hurt to one of four levels. The flight gives his worst wound in the air; a crash throws again (how
   often: ours, as our crash is one blow and not part by part). A flight that gives no wound (an older one): the old throws */
function hurtBy(W,o,rnd){if(num(o.injury))return Math.max(0,Math.min(1,o.injury));const I=W.rules.injury;
  if(o.wound!=null&&I.levels){const die=()=>{const x=rnd();return (I.levels.find(l=>x<l.under)||I.levels[I.levels.length-1]).hurt;},by={light:I.levels[0].hurt,dead:1};
    let h=o.wound==='serious'?(rnd()<I.grave?I.levels[2].hurt:I.levels[1].hurt):by[o.wound]||0;
    for(let i=o.down?(o.down==='shot'?I.throws.shot:I.throws.crashed):0;i>0;i--)h=Math.max(h,die());return h;}
  const span=(r)=>r[0]+rnd()*(r[1]-r[0]);
  if(o.down){const k=I[o.down==='shot'?'shot':'crashed'],x=rnd();return x<k.killed?1:x<k.killed+k.wounded?span(k.range):0;}
  const h=+o.hurt||0;if(h>I.hit.over&&rnd()<I.hit.slope*h-I.hit.less)return span(I.hit.range);return 0;}
function debrief(W,p,o,rnd){rnd=rnd||Math.random;o=o||{};const R=W.rules,ev=[],say=(kind,t,x)=>{const e=Object.assign({kind,text:t,day:p.day},x||{});ev.push(e);log(W,p,t);return e;};
  if(p.status!=='active')return ev;migrate(W,p);const sq0=W.sq.get(p.squadron),day0=p.day,two=()=>Math.floor(rnd()*R.conduct.letter_two[1])>=R.conduct.letter_two[0]?2:1;
  p.missions++;p.hours+=(+o.time||0)/3600;
  /* ----- where he came down, and how (0x46afd0) ----- */
  const injury=hurtBy(W,o,rnd),killed=injury>=1,home=!o.down&&(o.where?!!o.where.home:true)||!o.down&&num(o.time)&&num(R.fate.grace_seconds)&&o.time<R.fate.grace_seconds&&!(o.hurt>0)&&!(o.kills||[]).length;   /* (ours) a grace window: turned back at once, unhurt, he is home */let captured=false,away=false;
  if(!home&&!killed){const F=R.fate,wh=o.where||{},dF=num(wh.friend)?wh.friend:o.overEnemy?1e6:0,dE=num(wh.enemy)?wh.enemy:o.overEnemy?0:1e6;
    if(dE<F.capture.enemy_within){if(dF>F.capture.friends_beyond)captured=true;
      if(dE<dF){if(injury>0&&rnd()<=1/(1+F.capture.hurt-injury))captured=true;if(rnd()>1/(1+F.capture.ratio*dF/dE))captured=true;}}
    away=captured||dF>F.away_miles||dE<dF;}
  /* ----- the mission's result (0x46c280) and what it scored ----- */
  const res=result(W,o,captured),S=score(W,p,o,res);
  p.conduct+=S.kills;                                                               /* every kill's points go to his conduct too */
  /* ----- conduct (0x46a380): friendly planes brought down ----- */
  let level=0;const Cd=R.conduct,fr=o.friendly||{},fk=fr.kills||[],find=id=>Cd.findings.find(f=>f.id===id);
  /* (ours) excused: an enemy brought down within the ruleset's seconds of it; the program asks for an attack on the enemy within a moment of its own clock */
  const excused=Math.min(fk.length,fr.excused!=null?fr.excused|0:(fr.at||[]).filter(t=>(fr.foeAt||[]).some(u=>Math.abs(u-t)<=Cd.excuse_seconds)).length);
  /* guns on a friend (type 27): more than so many rounds landed, and harm done. The flight counts them; without its count every
     friend brought down is taken to have had them */
  if(Array.isArray(o.dealt)){let i=0;for(const x of o.dealt){if(!x.friend||!(x.rounds>Cd.hits_over)||!(x.share>0))continue;let s=rnd()<Cd.friend_hit_chance?find('reprimand').level:0;if(s&&x.lost&&i++<excused)s=find('cleared').level;level=Math.max(level,s);}}
  else fk.forEach((k,i)=>{let s=rnd()<Cd.friend_hit_chance?find('reprimand').level:0;if(s&&i<excused)s=find('cleared').level;level=Math.max(level,s);});
  /* (game, 0x46a790) what he destroyed on the ground: some buildings are an offence when a friend's, the church even the
     enemy's; anything else of a friend's. A bomb's offence is never excused */
  if(Cd.razed)for(const x of o.razed||[]){const [cls,no]=String(x.id).split('.').map(Number),Z=Cd.razed;let s=0;
    if(cls===Z.buildings){if(rnd()<Z.chance)s=x.friend?(Z.grave.includes(no)||Z.always.includes(no)?find('prison').level:find('reprimand').level):Z.always.includes(no)?find('demoted').level:0;}
    else if(x.friend&&rnd()<Z.other)s=find('demoted').level;level=Math.max(level,s);}
  for(const x of o.offences||[])level=Math.max(level,x.level|0);                   /* findings a flight has judged for itself (none of ours does yet) */
  {const left=fk.length-excused;if(left>=Cd.friend_kills.death)level=find('death').level;else if(left>=Cd.friend_kills.prison)level=Math.max(level,find('prison').level);}
  const court=level>0;let poorMove=false,goodMove=false,end=null;
  if(court){let f=Cd.findings.find(x=>x.level===level)||find('cleared');
    if(f.id==='demoted'&&p.rank===0)f=find('prison');
    if(num(f.conduct))p.conduct+=f.conduct;
    if(f.id==='cleared')say('cleared','An inquiry into his conduct in the air is closed: no court martial.',{letter:f.letter});
    else if(f.id==='reprimand')say('reprimand','Reprimanded for his conduct in the air.',{letter:f.letter+two()+'.txt'});
    else if(f.id==='demoted'){p.points=0;p.rank--;say('demoted','Court martial: reduced to '+ranks(W,p.nation)[p.rank]+'.',{rank:p.rank,letter:f.letter});}
    else if(f.id==='prison'){end='prison';say('prison','Court martial: imprisoned.',{letter:f.letter+two()+'.txt'});}
    else{end='executed';const shot=rnd()*f.of<=f.shot_at;say('executed','Court martial: sentenced to death.',{letter:f.letter+(shot?'s':'h')+two()+'.txt'});}}
  else if(p.conduct<Cd.poor&&rnd()<Cd.record_chance)poorMove=true;
  else if(p.conduct>Cd.good&&rnd()<Cd.record_chance)goodMove=true;
  /* ----- victories and points (0x46be70, 0x46ab60) ----- */
  for(const k of o.kills||[])p.victories.push({day:p.day,plane:k});
  if((o.kills||[]).length)say('victory',(o.kills.length===1?'One victory':o.kills.length+' victories')+' confirmed: '+p.victories.length+' in all.');
  p.points+=S.total;
  {const nw=rosterAfter(W,p,o,rnd);if(nw.length){p.news=(p.news||[]).concat(nw).slice(-W.rules.roster.news);p.unread=Object.assign({},p.unread,{squadron:true});}}
  say('points','Mission '+p.missions+', '+['failed','ineffective','successful','excellent'][res+1]+': '+(S.total>=0?'+':'')+Math.round(S.total)+' points.',{points:S.total,result:res,score:S});
  /* ----- killed, taken, wounded (0x50d2d0) ----- */
  let hosp=0,gone=0;
  if(killed){p.status='killed';say('killed',o.down==='crashed'?'Crashed; he did not survive.':o.down?'Shot down; he did not survive.':'He died of his wounds.');
    const m=medalDue(W,p,rnd);if(m!=null){p.medals.push({day:p.day,medal:m});say('medal','Awarded the '+medalName(W,m)+'.',{medal:m,letter:'medal'+String(m).padStart(2,'0')+'.txt'});}
    p.next=null;return ev;}
  if(captured){const K=R.fate.captive,r=rnd()*K.throw;
    if(r>K.free_at){p.status='pow';say('pow','Came down near enemy positions and was captured. He remained a prisoner until the end of the war.');}
    else{gone=Math.floor(r*K.month_days);say('escaped','Came down near enemy positions and was captured. He escaped and made contact with friendly forces.');}}
  else if(o.down)say('down',away?'Came down away from home and made his way back.':'Came down among friends.');
  if(injury>0){const Wd=R.fate.wounds;
    if(rnd()>1/(1+Wd.maimed*Math.pow(injury,Wd.power))){p.status='maimed';say('maimed','He was permanently disabled, honorably discharged and sent home.');}
    else{const x=injury*(Wd.spread[0]+Wd.spread[1]*rnd());hosp=Math.floor(Wd.hospital_days*x*x);p.wounds++;say('wounded','Wounded, and hospitalized for his injuries.');}}
  if(end)p.status=end;
  p.day+=hosp+gone;
  if(p.status!=='active'){p.next=null;return ev;}
  if(hosp||gone)say('back','He rejoined his unit on '+C.dateText(p.day)+'.');
  /* ----- the days (0x50d2d0): the weather, then the war's pace ----- */
  {const Dy=R.days;weatherStep(W,p,rnd);
    if(grounded(W,p)){const s=season(W,p.day),n=Math.floor(s.least+rnd()*s.spread);p.day+=n;weatherStep(W,p,rnd);say('grounded','No flying for '+n+' day'+(n===1?'':'s')+': the weather.');}
    p.day+=Math.min(Dy.most,Math.floor((W.end-p.enlisted)/Dy.missions));p.hour=(num(p.hour)?p.hour:season(W,p.day).sunrise)+Dy.mission_hours;
    /* a medal, or failing that a promotion: neither after a court martial */
    if(!court){const m=medalDue(W,p,rnd);
      if(m!=null){p.day+=Dy.medal_days[0];p.medals.push({day:p.day,medal:m});say('medal','Awarded the '+medalName(W,m)+'.',{medal:m,letter:'medal'+String(m).padStart(2,'0')+'.txt'});p.day+=Dy.medal_days[1];}
      else if(res>=0&&!poorMove&&p.day+1<W.end){const pr=promote(W,p,true);
        if(pr.warned)say('warning','Warned: his results are not good enough.',{letter:find('reprimand').letter+two()+'.txt'});
        if(pr.promoted){const L=R.promotion.letters,r=Math.floor(rnd()*101);say('promotion','Promoted to '+ranks(W,p.nation)[p.rank]+'.',{rank:p.rank,letter:'disprom'+(r<L[0]?1:r<L[1]?2:3)+'.txt'});}}}
    const s=season(W,p.day);if(p.hour>s.sunset){p.day++;p.hour=season(W,p.day).sunrise;}}
  /* ----- the war's end ----- */
  if(p.day>W.end){p.day=W.end;p.status='retired';const n=p.victories.length,out=R.war_end.outcomes.find(x=>x.below==null||n<x.below)||R.war_end.outcomes[R.war_end.outcomes.length-1];
    say('armistice','The Armistice is signed. He '+(W.words.get(out.text)||'returned home')+'.',{outcome:out.id});p.next=null;return ev;}
  /* ----- HQ's orders (0x50c410): the Americans to their own service, a better squadron, a poorer one ----- */
  {const cur=W.sq.get(p.squadron);
    if(cur&&cur.id===R.enlist.lafayette&&p.born==='american'&&p.day>=W.laf){if(p.nation!=='american'){p.nation='american';p.rank=Math.min(p.rank,SV(W,'american').promotion.length);}
      const to=ordered(W,p,'gone',rnd);if(to){moveTo(p,to.id);say('transfer-own','The American air service is at the front: posted to '+sqName(to)+'.',{to:to.id});}}
    else if(goodMove){const to=ordered(W,p,'good',rnd);if(to){moveTo(p,to.id);p.conduct=0;say('transfer-good','Because of his exemplary record, HQ orders his immediate transfer to '+sqName(to)+'.',{to:to.id});}}
    else if(poorMove){const to=ordered(W,p,'poor',rnd);if(to){moveTo(p,to.id);p.conduct=0;say('transfer-poor','Because of his poor performance, HQ orders his immediate transfer to '+sqName(to)+'.',{to:to.id,letter:'distran'+two()+'.txt'});}}}
  /* ----- the squadron itself: a move, new planes, or gone from the front (sqdisp.dat 10, 11, 21, 70, 80) ----- */
  {const sq=W.sq.get(p.squadron);if(sq&&sq===sq0){const a0=baseOf(W,sq,day0),a1=baseOf(W,sq,p.day),pl0=planesOf(W,sq,day0),pl1=planesOf(W,sq,p.day);
    if(!a1||!pl1.length){const b=ordered(W,p,'gone',rnd);if(b){moveTo(p,b.id);say('transfer-gone',sqName(sq)+' is no longer on the front. HQ transfers him to '+sqName(b)+'.',{to:b.id});}}
    else{if(a0&&a1.id!==a0.id)say('move',sqName(sq)+' has moved to '+a1.name+'.');
      for(const x of pl1)if(!pl0.includes(x))say('new-plane','New planes for the squadron.',{plane:x});
      for(const x of pl0)if(!pl1.includes(x))say('old-plane','Planes retired from the squadron.',{plane:x});}}}
  /* ----- a transfer he asked for (0x50cb50): never upward, and only on his conduct ----- */
  if(p.pending){const to=W.sq.get(p.pending.to),cur=W.sq.get(p.squadron),open=to&&to.id!==p.squadron&&baseOf(W,to,p.day)&&planesOf(W,to,p.day).length;p.pending=null;
    const d=to&&cur?cur.qualityNo-to.qualityNo+1:0;
    if(open&&d>0&&p.conduct>0&&d*p.conduct>rnd()*R.transfer.asked.throw){moveTo(p,to.id);p.conduct=0;say('transfer-ok','His request is accepted: HQ orders him to '+sqName(to)+' at once.',{to:to.id});}
    else if(to)say('transfer-no','HQ has denied his request to transfer to '+sqName(to)+'.');}
  p.next=next(W,p,rnd);return ev;}
/* the game's own letter for an event, filled in: Date, To (rank. name, squadron), and the rank or the medal's words */
function letter(W,p,e){if(!e||!e.letter)return null;const t=W.text(e.letter);if(!t)return null;const date=C.longDate(e.day,W.strings),R=ranks(W,p.nation);
  if(/^medal/.test(e.letter)){return t.replace('%s %s',R[p.rank]+' '+p.name).replace(/%s/g,date).trim();}
  /* (game) the letters begin "Date: %s / To: %s. %s, %s": his rank as it was, shortened, his surname, his first name; the fifth is the rank he is given */
  const was=e.kind==='promotion'&&e.rank!=null?Math.max(0,e.rank-1):e.kind==='demoted'&&e.rank!=null?e.rank+1:p.rank,sur=p.surname||p.name.split(' ').pop(),first=p.first||p.name.slice(0,-sur.length).trim();
  const vals=[date,abbr(W,p.nation,was).replace(/\.$/,''),sur,first,R[e.rank!=null?e.rank:p.rank]];let i=0;return t.replace(/%s/g,()=>vals[i++]||'').trim();}
const api={roster,rosterAfter,NATIONS,check,realismOf,world,thresholds,ranks,abbr,medalName,sqName,squadrons,enlistDates,dossier,service,create,migrate,next,season,weatherStep,debrief,result,lossShare,modifier,score,killValue,promote,medalDue,ordered,requestTransfer,accept,decline,letter,baseOf,planesOf};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBCareer=api;
})(typeof window!=='undefined'?window:globalThis);
