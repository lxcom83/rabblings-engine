/* Red Baron 3D: the pilot's career (redbaron/rbcareer.js) and its ruleset (rulesets/redbaron/career.yaml, redbaron/rbrules.js).
   1. The rules, on a small world of our own and a STAND-IN ruleset whose figures are all made up: the test proves the rules
      are played as written and by the ruleset's figures, not what the game's figures are.
   2. The real ruleset: read with the engine's reader, fit to play by, its ids in order.
   3. A mod laid over it the engine's standard way (mod/mods.js), entry by id.
   4. With the game's Data folder: every figure of the ruleset this test knows a place for is the one the player's own
      Baron.exe and tables hold (the places are addresses and layouts: no figure of the game's is written here), and a
      career of several missions flown by a script over the game's own maps, saved and loaded between them.
     node tests/rbcareer.js [the game's Data folder]
   Nothing of the game is kept in the repository. */
global.window=global;global.THREE=require('../lib/three/three.min.js');
const fs=require('fs'),path=require('path'),C=require('../redbaron/rbcampaign.js'),K=require('../redbaron/rbcareer.js'),RR=require('../redbaron/rbrules.js'),Y=require('../mod/yaml.js'),Mods=require('../mod/mods.js'),Sv=require('../lib/saves.js'),MF=require('./rbmission_fly.js');
let n=0,bad=0;const check=(ok,what)=>{n++;if(!ok){bad++;console.log('FAIL  '+what);}else if(process.env.VERBOSE)console.log('ok    '+what);};
const seeded=s=>{s=1+Math.abs((s*2654435761+12345)%2147483646);return ()=>{s=(s*16807)%2147483647;return s/2147483647;};};
const fixed=(...v)=>{let i=0;return ()=>v[Math.min(i++,v.length-1)];};          /* throws that come out as told, the last one for ever */
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),near=(a,b)=>Math.abs(a-b)<1e-6,clone=x=>JSON.parse(JSON.stringify(x));
const store=()=>Sv.open({game:'redbaron3d-career',id:'test',version:1,storage:Sv.memoryStore()});
const REAL=fs.readFileSync(path.join(__dirname,'../rulesets/redbaron/career.yaml'),'utf8');

/* ---------- a stand-in ruleset: the real one's shape, every figure made up ---------- */
const STAND=`
format: "rabblings-ruleset"
version: 7
game: "redbaron"
services:
  - {id: "german", promotion: [1100, 2300, 4700, 9500], medals: ["german"], ranks: ["G0", "G1", "G2", "G3", "G4"], short: ["g0", "g1", "g2", "g3", "g4"]}
  - {id: "french", promotion: [700, 1500, 3100, 6300], medals: ["french", "british"], ranks: ["F0", "F1", "F2", "F3", "F4"], short: ["f0", "f1", "f2", "f3", "f4"]}
  - {id: "british", promotion: [900, 1900, 3900], medals: ["british", "french"], ranks: ["B0", "B1", "B2", "B3", "B4"], short: ["b0", "b1", "b2", "b3", "b4"]}
  - {id: "american", promotion: [1300, 2700, 5500], medals: ["american", "british", "french"], ranks: ["A0", "A1", "A2", "A3", "A4"], short: ["a0", "a1", "a2", "a3", "a4"]}
promotion: {low_points: -250, low_conduct: -130, low_back: 90, letters: [20, 70]}
enlist: {first: [1916, 3, 1], last: [1918, 9, 1], start: [1917, 2, 1], lafayette: 5, lafayette_until: [1918, 1, 10]}
war_end:
  date: [1918, 11, 11]
  outcomes:
    - {id: "veteran", below: 3, text: 67}
    - {id: "ace", below: 7, text: 68}
    - {id: "hero", text: 69}
score: {result_step: 70, leader: 3, ace_bonus: 45, own_quality: 1, ace_quality: 4, whole_kill: 1, quality_from: [0.2, 0.4, 0.6, 0.8]}
modifier:
  invulnerable: 0.2
  no_glare: 0.6
  fuel_unlimited: 0.9
  fuel_times: 2
  model: {authentic: 1, intermediate: 1, easy: 0.3}
  enemy_skill: [0.5, 1]
  legacy:
    feel: {easy: "easy", real: "authentic"}
    foe: {novice: 0.1, veteran: 0.5, ace: 1}
losses: {half_from: 0.4, badly: 0.3, small_flight: 4, small_under: 1.5, reach_miles: 3}
fate:
  capture: {enemy_within: 12, friends_beyond: 9, hurt: 3, ratio: 4}
  away_miles: 2
  grace_seconds: 20
  captive: {throw: 8, free_at: 5, month_days: 20}
  wounds: {maimed: 2, power: 2, hospital_days: 100, spread: [0.5, 1]}
injury:
  levels: [{under: 0.5, hurt: 0.1}, {under: 0.75, hurt: 0.25}, {under: 0.9, hurt: 0.5}, {under: 1, hurt: 1}]
  grave: 0.375
  throws: {shot: 3, crashed: 1}
  shot: {killed: 0.3, wounded: 0.4, range: [0.2, 0.6]}
  crashed: {killed: 0.1, wounded: 0.5, range: [0.1, 0.5]}
  hit: {over: 0.6, slope: 1, less: 0.2, range: [0.1, 0.3]}
days:
  missions: 100
  most: 3
  mission_hours: 5
  medal_days: [2, 1]
  seasons:
    - {id: "winter", to: [3, 20], sunrise: 9, sunset: 15, after: "a1", least: 3, spread: 2}
    - {id: "summer", to: [9, 20], sunrise: 5, sunset: 19, after: "a0", least: 1, spread: 1}
    - {id: "rest", to: [13, 1], sunrise: 8, sunset: 16, after: "a1", least: 2, spread: 2}
  weather:
    - {id: "w0", from: 0, next: [[60, 0], [101, 1]]}
    - {id: "w1", from: 1, next: [[30, 0], [80, 1], [101, 2]]}
  after:
    - {id: "a0", next: [[50, 0], [101, 1]]}
    - {id: "a1", next: [[101, 1]]}
  start_weather: 0
  log: 30
missions:
  kinds:
    - {id: "patrol", weight: 5, table: "patrol", ours: 1, theirs: 1}
    - {id: "ground", weight: 1, table: "attack", ours: 9, theirs: 1}
  targets: [3, 4]
  grades: [[7, 2], [5, 1], [3, 0], [0, -1]]
conduct:
  razed: {buildings: 9, chance: 0.25, other: 0.5, grave: [0], always: [6]}
  friend_hit_chance: 0.5
  hits_over: 9
  excuse_units: 50
  excuse_seconds: 6
  friend_kills: {prison: 2, death: 4}
  findings:
    - {id: "cleared", level: 1, conduct: -40, letter: "disclear.txt"}
    - {id: "reprimand", level: 2, conduct: -90, letter: "disrpmd", letters: 2}
    - {id: "demoted", level: 3, conduct: -170, letter: "disdemot.txt"}
    - {id: "prison", level: 4, letter: "dispris", letters: 2}
    - {id: "death", level: 5, letter: "disexc", shot_at: 4, of: 10}
  letter_two: [5, 11]
  poor: -300
  good: 800
  record_chance: 0.5
transfer:
  ordered: {good: {}, poor: {floor: 0}, gone: {floor: 0}}
  asked: {throw: 500}
medals:
  - {id: 1, name: "Tin Star"}
  - {id: 2, name: "Brass Star"}
  - {id: 3, name: "Gold Star"}
  - {id: 4, name: "Wings"}
  - {id: 5, name: "Ribbon"}
medal_rules:
  - {id: "g-gold", family: "german", service: "german", medal: 3, most: 1, from: [1917, 6, 1], when: [{cross: 9}]}
  - {id: "g-brass", family: "german", service: "german", medal: 2, most: 1, when: [{cross: 4, from: [1916, 6, 1], until: [1916, 12, 31]}, {cross: 6, from: [1917, 1, 1]}]}
  - {id: "g-tin", family: "german", service: "german", medal: 1, most: 1, when: [{first: 4}, {hours: 2}]}
  - {id: "b-wings", family: "british", service: "british", medal: 4, most: 2, throw: 0.5, rank_most: 1, when: [{pass: 3}, {gain: 4}]}
  - {id: "f-ribbon-british", family: "french", service: "british", medal: 5, most: 3, when: [{step: 3, over: 0.7}, {least: 20}]}
  - {id: "f-ribbon", family: "french", service: "french", medal: 5, most: 1, when: [{least: 2}]}
kill_points:
  - {id: "down1", diff: -1, points: [3, 6, 9, 12, 15]}
  - {id: "level0", diff: 0, points: [5, 10, 15, 20, 25]}
  - {id: "up1", diff: 1, points: [8, 16, 24, 32, 40]}
planes:
  - {id: 4, name: "old scout", class: 1}
  - {id: 6, name: "scout", class: 2}
  - {id: 10, name: "triplane", class: 2}
  - {id: 29, name: "two-seater", class: 1}
  - {id: 30, name: "pusher", class: 1}
  - {id: 37, name: "new scout", class: 3}
  - {id: 24, name: "french scout", class: 2}
  - {id: 27, name: "american scout", class: 3}
targets:
  - {id: "6.1", name: "truck", points: 2}
  - {id: "9.6", name: "church", points: -30}
ratings:
  - id: "patrol"
    types: [12]
    lost: [0, 0.5, 1]
    achieved: [0, 1, 3]
    rows:
      - [0, -1, -1]
      - [1, 0, -1]
      - [2, 1, 0]
  - id: "attack"
    types: [2]
    lost: [0, 0.5, 1]
    achieved: [0, 0.5, 1]
    rows:
      - [-1, -1, -1]
      - [1, 0, -1]
      - [2, 1, 1]
`;
const R=Y.parse(STAND);
check(K.check(R).length===0,'the stand-in ruleset is one the career can be played by '+JSON.stringify(K.check(R)));
{const b=clone(R);delete b.fate;const c=clone(R);c.services[0].promotion=[500,400];const d=clone(R);d.days.seasons[0].after='nowhere';
 check(K.check(b).some(x=>/fate/.test(x))&&K.check(c).some(x=>/german/.test(x))&&K.check(d).some(x=>/season/.test(x))&&K.check(null).length===1,'a ruleset with a part missing or wrong is said to be so, in words');
 let said='';try{K.world({squadrons:[],rules:b});}catch(e){said=e.message;}check(/rules/.test(said)&&/fate/.test(said),'and the career will not start on it: "'+said.slice(0,70)+'..."');}

/* ---------- a small world of our own: squadrons on two fronts, one re-equipping, one leaving the front ---------- */
const d=C.day,sq=(id,name,nation,quality,bases,planes)=>({name,id,role:'fighter',roleNo:1,nation,side:nation==='german'?'german':'allied',quality:'?',qualityNo:quality,bases,planes});
const SQ=[sq(1,'Jasta 1','german',2,[{aero:10,day:d(1915,8,1)},{aero:11,day:d(1917,6,1)}],[{plane:4,from:d(1916,9,1),to:d(1917,4,30)},{plane:6,from:d(1917,2,1),to:d(1917,11,25)},{plane:10,from:d(1917,8,22),to:d(1918,8,1)}]),
  sq(2,'Jasta 2','german',4,[{aero:12,day:d(1915,8,1)}],[{plane:6,from:d(1916,9,1),to:d(1918,12,1)}]),
  sq(3,'Jasta 3','german',1,[{aero:12,day:d(1915,8,1)},{aero:99,day:d(1917,5,1)}],[{plane:6,from:d(1916,9,1),to:d(1918,12,1)}]),
  sq(7,'Jasta 7','german',3,[{aero:10,day:d(1915,8,1)}],[{plane:6,from:d(1916,9,1),to:d(1918,12,1)}]),
  sq(8,'Jasta 8','german',0,[{aero:10,day:d(1915,8,1)}],[{plane:6,from:d(1916,9,1),to:d(1918,12,1)}]),
  sq(9,'Jasta 9','german',3,[{aero:30,day:d(1915,8,1)}],[{plane:6,from:d(1916,9,1),to:d(1918,12,1)}]),
  sq(4,'56','british',4,[{aero:20,day:d(1915,8,1)}],[{plane:37,from:d(1917,4,1),to:d(1918,12,1)}]),
  sq(5,'Esc Lafayette','french',3,[{aero:21,day:d(1915,8,1)}],[{plane:24,from:d(1916,1,1),to:d(1918,12,1)}]),
  sq(6,'94th Aero','american',2,[{aero:22,day:d(1918,1,1)}],[{plane:27,from:d(1918,1,1),to:d(1918,12,1)}]),
  sq(12,'95th Aero','american',4,[{aero:22,day:d(1918,1,1)}],[{plane:27,from:d(1918,1,1),to:d(1918,12,1)}])];
const marks=[[10,'german'],[11,'german'],[12,'german'],[20,'allied'],[21,'allied'],[22,'allied']].map(([id,side])=>({id,kindNo:0,kind:'aerodrome',side,name:'Field '+id,lat:0,lon:0}));
const marks2=[{id:30,kindNo:0,kind:'aerodrome',side:'german',name:'Field 30',lat:0,lon:0}];
const W=K.world({squadrons:SQ,marks:[marks,marks2],offensives:[{map:0,from:d(1917,4,9),to:d(1917,5,16),nation:'british'}],rules:R});
const TH=K.thresholds(W),pilot=(o)=>K.create(W,Object.assign({surname:'Test',nation:'german',day:d(1917,3,1),squadron:2},o));
const quiet={grade:3,kills:[],plane:6,where:{home:true}};                       /* a flight that does nothing and comes home */

/* ----- names, dates, a new pilot ----- */
{const E=K.enlistDates(W);check(E[0]===d(...R.enlist.first)&&E[E.length-1]===d(...R.enlist.last)&&E.length===31&&E.every(x=>C.dateOf(x).d===1),'enlistment on the first of each month between the ruleset\'s two dates');
 check(K.ranks(W,'german')[2]==='G2'&&K.abbr(W,'british',3)==='b3'&&K.medalName(W,2)==='Brass Star','ranks and medals take the ruleset\'s names where the game\'s files are not given');
 const p=pilot({first:'Hans',squadron:1});check(p.squadron===1&&p.rank===0&&p.side==='german'&&p.v===2&&p.conduct===0&&p.weather===R.days.start_weather&&Sv.notPlain(p).length===0,'a new pilot is posted to the squadron chosen, at the lowest rank, and is plain data for the save');
 check(pilot({rank:9}).rank===TH.german.length&&K.create(W,{surname:'B',nation:'british',day:d(1917,5,1),squadron:4,rank:9}).rank===TH.british.length,'he may start no higher than his service\'s promotion steps reach');}

/* ----- promotion (0x4e6490) ----- */
{const q=pilot();q.points=TH.german[0]-1;let r=K.promote(W,q,true);check(!r.promoted&&q.rank===0,'one point short of his rank\'s figure: no promotion');
 q.points=TH.german[0]+100;r=K.promote(W,q,true);check(r.promoted&&q.rank===1&&q.points===100,'at the figure he goes up, and the figure is taken off his points');
 q.points=99999;K.promote(W,q,true);check(q.rank===2,'only one rank at a time');
 const b=K.create(W,{surname:'Brit',nation:'british',day:d(1917,5,1),squadron:4,rank:3});b.points=1e6;check(!K.promote(W,b,true).promoted&&b.rank===3,'a service with three steps does not promote past its fourth rank');
 const w=pilot();w.points=R.promotion.low_points-1;r=K.promote(W,w,true);check(r.warned&&w.conduct===R.promotion.low_conduct&&w.points===R.promotion.low_points-1+R.promotion.low_back,'points under the low figure: a warning, conduct down and some points back');
 const w2=pilot();w2.points=R.promotion.low_points;check(!K.promote(W,w2,true).warned&&!K.promote(W,Object.assign(pilot(),{points:-9999}),false).warned,'at the figure itself, or for another man than the player, none');}

/* ----- a kill's points, the result and the score (0x539df0, 0x46c280, 0x46ab60) ----- */
{const kp=diff=>R.kill_points.find(r=>r.diff===diff).points;
 check(K.killValue(W,37,6,2)===kp(1)[2]&&K.killValue(W,29,6,0)===kp(-1)[0]&&K.killValue(W,10,6,4)===kp(0)[4]&&K.killValue(W,99,6,1)===kp(0)[1],'a kill: the row by the victim\'s class less his own plane\'s, the column by the victim\'s standing; a plane the ruleset does not know counts as his equal');
 const L=R.losses;check(near(K.lossShare(W,{flight:[0,0,0,0]}),0)&&near(K.lossShare(W,{flight:[1,L.half_from,0.1,0]}),(1+L.badly)/4)&&near(K.lossShare(W,{flight:[0,1]}),1/L.small_flight)&&near(K.lossShare(W,{flight:[0,1,1]}),2/3)&&near(K.lossShare(W,{flight:[0.1,0,0,0]},true),1/4),'losses: a plane gone counts whole, one badly hit in part, his own whole when he is taken; a small flight with little lost is counted as a larger one');
 const T=R.ratings[0];check(K.result(W,{rate:{table:'patrol',achieved:0},flight:[0,0,0,0]})===T.rows[0][0]&&K.result(W,{rate:{table:'patrol',achieved:1},flight:[0,0,0,0]})===T.rows[1][0]&&K.result(W,{rate:{table:'patrol',achieved:2},flight:[1,1,0,0]})===T.rows[2][1]&&K.result(W,{rate:{table:'patrol',achieved:50},flight:[1,1,1,1]})===T.rows[2][2],'the result: the first row at or over what the flight did, the first column at or over what it lost');
 const A=R.ratings[1];check(K.result(W,{rate:{table:'attack',achieved:1,reached:false},flight:[0]})===-1&&K.result(W,{rate:{table:'attack',achieved:1,nearest:L.reach_miles+.1},flight:[0,0,0,0]})===-1&&K.result(W,{rate:{table:'attack',achieved:1,nearest:L.reach_miles},flight:[0,0,0,0]})===A.rows[2][0],'an attack that never came near its target has failed, whatever else');
 check(K.result(W,{grade:7})===2&&K.result(W,{grade:6})===1&&K.result(W,{grade:4})===0&&K.result(W,{grade:2})===-1&&K.result(W,{grade:7,rate:{table:'no such'}})===2,'a flight there is nothing to rate goes by our own verdict (ours)');
 const S=R.score,p=pilot(),o={plane:6,kills:[37,29],aceKills:1,quality:1,hurt:.5,leader:true,ground:[{id:'6.1',share:.5,n:2},{id:'9.6'},{id:'7.7'}],realism:{feel:'real'}};
 const v1=kp(1)[S.ace_quality],v2=kp(-1)[1],own=kp(0)[S.own_quality],sc=K.score(W,p,o,2);
 check(near(sc.air,v1+v2-own*.5)&&near(sc.kills,v1+S.ace_bonus+v2)&&near(sc.ground,2*2*.5-30)&&near(sc.result,2*S.result_step*S.leader)&&near(sc.total,sc.air+sc.kills+sc.ground+sc.result),'the score: each kill\'s points for the damage and again for the kill (more for an ace), less his own plane\'s by the share of it lost, ground targets by their points, and the result doubled or more for the leader');
 check(near(K.score(W,p,Object.assign({},o,{leader:false}),2).result,2*S.result_step)&&near(K.score(W,p,o,-1).result,-S.result_step*S.leader),'a wingman\'s result counts once; a failure takes points away');
 const fr=K.score(W,p,{plane:6,kills:[],friendly:{kills:[6]}},0);check(near(fr.air,-kp(0)[2])&&near(fr.kills,-kp(0)[2]),'a friendly plane brought down takes its points away twice over');
 const M=R.modifier,RL=require('../flight/realism.js'),hi=Object.assign({},RL.PLACES[4],{skill:.5});
 check(near(K.modifier(W,Object.assign({},hi,{glare:'off',fuel:'unlimited',skill:0})),M.no_glare*M.fuel_unlimited*M.fuel_unlimited*M.enemy_skill[0])&&near(K.modifier(W,Object.assign({},hi,{model:'easy',vulnerable:'off'})),M.model.easy*M.invulnerable*(M.enemy_skill[0]+M.enemy_skill[1]*.5))&&K.modifier(W,null)===1,'the score modifier: each realism setting made easier multiplies the score, by the ruleset\'s figures (fuel twice over, as it says)');
 check(near(K.modifier(W,{feel:'easy',foe:'veteran'}),M.model.easy*(M.enemy_skill[0]+M.enemy_skill[1]*M.legacy.foe.veteran))&&near(K.modifier(W,{feel:'real',foe:'ace'}),M.enemy_skill[0]+M.enemy_skill[1]*M.legacy.foe.ace),'and a record kept before the options worked is read by its legacy table');
 check(near(K.score(W,p,Object.assign({},o,{realism:{feel:'easy',foe:'novice'}}),2).total,(sc.air+sc.kills+sc.ground+sc.result)*K.modifier(W,{feel:'easy',foe:'novice'})),'and the whole score is taken times it');}

/* ----- a mission flown: points, conduct, victories, the date ----- */
{const p=pilot({squadron:1}),day0=p.day,o={plane:6,kills:[29,30],quality:2,flight:[0,0,0],flightKills:2,rate:{table:'patrol',achieved:2},leader:true,time:5400,where:{home:true},realism:{feel:'real'}};
 const ev=K.debrief(W,p,o,fixed(.2));const pts=ev.find(e=>e.kind==='points'),kv=K.killValue(W,29,6,2)+K.killValue(W,30,6,2);
 const pace=Math.min(R.days.most,Math.floor((d(...R.war_end.date)-p.enlisted)/R.days.missions));
 check(p.missions===1&&p.victories.length===2&&pts.result===R.ratings[0].rows[2][0]&&near(pts.points,2*kv+pts.result*R.score.result_step*R.score.leader)&&near(p.conduct,kv)&&near(p.hours,1.5),'a mission: two victories, the score to his points, the kills\' points to his conduct as well, the hours to his log book');
 check(ev.some(e=>e.kind==='medal'&&e.medal===1&&e.letter==='medal01.txt')&&p.day===day0+pace+R.days.medal_days[0]+R.days.medal_days[1]&&p.medals[0].day===day0+pace+R.days.medal_days[0],'the first victories bring a medal, a day or two out for the ceremony; the next mission is the war\'s pace on');
 check(p.next&&p.next.squadron===1&&p.next.day===p.day&&p.last===2,'and the next mission is ready');
 /* the pace, the clock and the weather */
 const q=pilot({day:d(1917,6,1)}),h0=q.hour,q0=q.day,qp=Math.min(R.days.most,Math.floor((d(...R.war_end.date)-q.enlisted)/R.days.missions));K.debrief(W,q,quiet,fixed(.2));check(qp>0&&q.day===q0+qp&&q.hour===h0+R.days.mission_hours&&q.weather===0,'a quiet mission: the war\'s pace in days ((its last day - his first) / the ruleset\'s missions, no more than its most), the clock on by a mission\'s hours');
 K.debrief(W,q,quiet,fixed(.2));check(q.day===q0+2*qp&&q.hour===h0+2*R.days.mission_hours,'a second the same day\'s light');
 K.debrief(W,q,quiet,fixed(.2));check(q.day===q0+3*qp+1&&q.hour===K.season(W,q.day).sunrise&&h0+3*R.days.mission_hours>K.season(W,q0).sunset,'past sunset the next is at sunrise the day after');
 const late=pilot({day:d(1918,9,1)});K.debrief(W,late,quiet,fixed(.2));check(late.day===d(1918,9,1),'a pilot who enlists late flies again the same day: the pace is in whole days');
 check(K.season(W,d(1917,3,19)).id==='winter'&&K.season(W,d(1917,3,20)).id==='summer'&&K.season(W,d(1917,9,20)).id==='rest'&&K.season(W,d(1917,12,25)).id==='rest','the seasons turn on the ruleset\'s days');
 const w=pilot();w.weather=1;K.weatherStep(W,w,fixed(.9));check(w.weather===2,'the weather moves by its row: a high throw from 1 goes to 2');w.weather=1;K.weatherStep(W,w,fixed(.1));check(w.weather===0,'a low one clears it');
 const g=pilot({day:d(1917,6,1)});g.weather=1;const evg=K.debrief(W,g,quiet,fixed(.95,.5,.2));const s=K.season(W,d(1917,6,1));
 check(evg.some(e=>e.kind==='grounded')&&g.day===d(1917,6,1)+Math.floor(s.least+.5*s.spread)+Math.min(R.days.most,Math.floor((d(...R.war_end.date)-g.enlisted)/R.days.missions))&&g.weather===0,'weather that stops flying costs the season\'s days, and clears by the season\'s row');}

/* ----- medals (0x4e63a0): each kind of line ----- */
{const mk=(o,v,last)=>{const p=pilot(o);p.victories=new Array(v).fill({day:0,plane:29});p.last=last;return p;};
 let p=mk({},1,0);check(K.medalDue(W,p,fixed(.9))===1&&p.last===1,'first: nothing before, a victory or two now; and the count looked at is kept');
 p=mk({},4,0);check(K.medalDue(W,p,fixed(.9))===null,'first: not when he has as many as the line\'s figure');p.hours=2.5;check(K.medalDue(W,p,fixed(.9))===1,'hours: more than the line\'s hours flown');
 p=mk({day:d(1916,7,1)},4,3);p.medals=[{day:0,medal:1}];check(K.medalDue(W,p)===2,'cross, inside its dates: under the figure before, at it now');
 p=mk({day:d(1917,2,1)},4,3);p.medals=[{day:0,medal:1}];check(K.medalDue(W,p)===null,'outside them the line does not count');
 p=mk({day:d(1917,2,1)},6,5);p.medals=[{day:0,medal:1}];check(K.medalDue(W,p)===2,'the later line with its higher figure does');
 p=mk({day:d(1917,2,1)},7,6);p.medals=[{day:0,medal:1}];check(K.medalDue(W,p)===null,'a figure already passed when last looked at is never crossed again');
 p=mk({day:d(1917,6,1)},9,8);p.medals=[{day:0,medal:1},{day:0,medal:2}];check(K.medalDue(W,p)===3,'a rule with a first day holds from it');p=mk({day:d(1917,5,31)},9,8);p.medals=[{day:0,medal:1},{day:0,medal:2}];check(K.medalDue(W,p)===null,'and not the day before');
 p=mk({day:d(1917,6,1)},9,3);p.medals=[{day:0,medal:1}];check(K.medalDue(W,p)===3,'the first rule that holds is the one given: one medal a mission');
 const br=(v,last,o)=>{const q=K.create(W,Object.assign({surname:'B',nation:'british',day:d(1917,5,1),squadron:4},o));q.victories=new Array(v).fill({day:0,plane:6});q.last=last;return q;};
 check(K.medalDue(W,br(4,2),fixed(.6))===4&&K.medalDue(W,br(3,2),fixed(.6))===null,'pass: under the figure before and OVER it now');
 check(K.medalDue(W,br(4,2),fixed(.4,.1))===null,'a rule\'s own throw must come out over its figure first');
 check(K.medalDue(W,br(12,8),fixed(.6))===4&&K.medalDue(W,br(11,8),fixed(.6,.1))===null,'gain: so many victories since last looked at');
 check(K.medalDue(W,br(4,2,{rank:2}),fixed(.6,.1))===null,'a rule may ask for a rank no higher than its own');
 {const q=br(4,2);q.medals=[{day:0,medal:4},{day:0,medal:4}];check(K.medalDue(W,q,fixed(.6,.1))===null,'and is given no more often than its most');}
 check(K.medalDue(W,br(6,5,{rank:2}),fixed(.75))===5&&K.medalDue(W,br(6,5,{rank:2}),fixed(.7))===null&&K.medalDue(W,br(5,3,{rank:2}),fixed(.75))===null,'step: the next whole multiple above last reached, and a line\'s throw over its figure; the second family is looked at after the first');
 check(K.medalDue(W,br(20,20,{rank:2}),fixed(.1))===5,'least: so many victories, however long ago');
 const fr=K.create(W,{surname:'F',nation:'french',day:d(1917,5,1),squadron:5});fr.victories=new Array(3).fill({day:0,plane:6});check(K.medalDue(W,fr)===5,'another service has its own rule for the same medal');
 const am=K.create(W,{surname:'A',nation:'american',day:d(1918,3,1),squadron:6});am.victories=new Array(30).fill({day:0,plane:6});check(K.medalDue(W,am)===null,'and a service with no rule in any of its families gets none');}

/* ----- coming down (0x46afd0, 0x50d2d0) ----- */
{const F=R.fate,down=(where,rnd,more)=>{const p=pilot({day:d(1917,6,1)});const ev=K.debrief(W,p,Object.assign({grade:3,kills:[],plane:6,down:'shot',injury:0,where},more||{}),rnd);return {p,ev,kinds:ev.map(e=>e.kind)};};
 let x=down({home:false,friend:1,enemy:F.capture.enemy_within+1},fixed(.5));check(x.p.status==='active'&&x.kinds.includes('down')&&!x.kinds.includes('pow'),'down among friends with the enemy far off: he walks home');
 x=down({home:false,friend:F.capture.friends_beyond+1,enemy:1},fixed(.99));check(x.p.status==='pow'&&x.p.next===null,'down near the enemy with no friends near: taken; a high throw keeps him a prisoner to the end');
 x=down({home:false,friend:F.capture.friends_beyond+1,enemy:1},fixed(.5,.5,.5,.25));const away=Math.floor(.25*F.captive.throw*F.captive.month_days);
 check(x.p.status==='active'&&x.kinds.includes('escaped')&&x.kinds.includes('back')&&x.p.day>=d(1917,6,1)+away,'a throw at or under the ruleset\'s figure and he escapes, away that many months');
 const dF=4,dE=2,edge=1/(1+F.capture.ratio*dF/dE);
 x=down({home:false,friend:dF,enemy:dE},fixed(edge+.01,.99));check(x.p.status==='pow','nearer the enemy than friends: taken when the throw is over 1 / (1 + ratio x friends / enemy)');
 x=down({home:false,friend:dF,enemy:dE},fixed(edge-.01));check(x.p.status==='active','and not when it is under');
 x=down({home:false,friend:dE,enemy:dF},fixed(.999));check(x.p.status==='active','nearer friends than the enemy he is not taken at all');
 const inj=.5,hurtEdge=1/(1+F.capture.hurt-inj);
 x=down({home:false,friend:dF,enemy:dE},fixed(hurtEdge-.01,0,.99),{injury:inj});check(x.p.status==='pow'||x.p.status==='maimed','hurt as well, he is taken on a second throw at or under 1 / (1 + hurt - injury)');
 /* wounds */
 const Wd=F.wounds,mEdge=1/(1+Wd.maimed*Math.pow(inj,Wd.power));
 x=down({home:true},fixed(mEdge+.01),{down:null,injury:inj});check(x.p.status==='maimed'&&x.kinds.includes('maimed'),'a wound disables him for good when the throw is over 1 / (1 + maimed x injury to its power)');
 x=down({home:true},fixed(mEdge-.01,.5,.2),{down:null,injury:inj});const hosp=Math.floor(Wd.hospital_days*Math.pow(inj*(Wd.spread[0]+Wd.spread[1]*.5),2));
 check(x.p.status==='active'&&x.p.wounds===1&&x.kinds.includes('wounded')&&x.kinds.includes('back')&&x.p.day>=d(1917,6,1)+hosp&&x.p.day<=d(1917,6,1)+hosp+R.days.most+1,'otherwise hospital: the ruleset\'s days x (injury x its spread) squared ('+hosp+' days here)');
 x=down({home:true},fixed(.5),{down:null,injury:1});check(x.p.status==='killed'&&x.p.next===null&&K.debrief(W,x.p,quiet).length===0&&K.next(W,x.p)===null,'an injury of 1 kills him, and a dead pilot flies no more');
 /* (ours) how badly he is hurt when the flight does not say */
 {const away={grade:3,kills:[],plane:6,where:{home:false,friend:99,enemy:1}},taken=(o,n)=>{let c=0;for(let s=1;s<=n;s++){const p=pilot({day:d(1917,6,1)});K.debrief(W,p,o,seeded(s));if(p.status==='pow')c++;}return c;};
  check(taken(Object.assign({},away,{time:10}),60)===0&&taken(Object.assign({},away,{time:10,hurt:.3}),60)>0&&taken(Object.assign({},away,{time:300}),60)>0&&taken(Object.assign({},away,{time:10,kills:[29]}),60)>0,'(ours) a mission left in the air within the grace window, unhurt and with no victory, counts as turned back; later, hurt, or after a victory he is down where he is');}
 {const L=R.injury.levels,one=(o,x)=>{const p=pilot({day:d(1917,6,1)});const e=K.debrief(W,p,Object.assign({grade:3,kills:[],plane:6,down:null,where:{home:true}},o),x);return {p,e};};
  check(one({wound:'dead'},fixed(.5)).p.status==='killed'&&one({wound:'light'},fixed(.5,.5)).p.wounds===1&&one({wound:''},fixed(.5)).p.wounds===0,'a wound in the air is the flight\'s own: killed, wounded or whole');
  check(L.length===4&&L[3].hurt===1&&one({wound:'',down:'crashed',where:{home:false,friend:0,enemy:99}},fixed(.95)).p.status==='killed'&&one({wound:'',down:'crashed',where:{home:false,friend:0,enemy:99}},fixed(.1)).p.status!=='killed','a crash throws for him once more, by the same four levels');
  const pts=(o)=>K.score(W,pilot({day:d(1917,6,1)}),Object.assign({plane:6,kills:[],hurt:0},o),0).air;
  check(pts({dealt:[{plane:6,share:.5,friend:false}]})>0&&Math.abs(pts({dealt:[{plane:6,share:.5,friend:false}]})*2-pts({dealt:[{plane:6,share:1,friend:false}]}))<1e-6&&pts({dealt:[{plane:6,share:.5,friend:true}]})<0,'damage done counts by its share, and against him when it was a friend\'s');
  const off=(o,...x)=>K.debrief(W,pilot({day:d(1917,6,1),rank:2}),Object.assign({grade:3,kills:[],plane:6,down:null,where:{home:true},wound:''},o),fixed(...x)).map(e=>e.kind);
  const hit=n=>off({dealt:[{plane:6,friend:true,rounds:n,share:.2}]},.1);check(hit(R.conduct.hits_over+1).includes('reprimand')&&!hit(R.conduct.hits_over).includes('reprimand'),'more than the count of rounds on a friend brings a reprimand, no more than it none');
  check(off({razed:[{id:'9.6',how:'bomb',friend:false}]},.1).includes('demoted')&&!off({razed:[{id:'9.0',how:'bomb',friend:false}]},.1).includes('demoted'),'the church destroyed is an offence even when it is the enemy\'s; a hangar of his is not');}
 const I=R.injury;let fates={};for(let s=1;s<300;s++){const p=pilot({day:d(1917,6,1)});K.debrief(W,p,{grade:3,kills:[],plane:6,down:'shot',where:{home:false,friend:0,enemy:99}},seeded(s));fates[p.status]=(fates[p.status]||0)+1;}
 check(fates.killed>300*I.shot.killed*.6&&fates.killed<300*I.shot.killed*1.5&&fates.active>60&&!fates.pow,'shot down over his own side with nothing known of his hurt (ours): killed about as often as the ruleset says '+JSON.stringify(fates));
 /* an older flight's shape still works: over the enemy's side means near him and far from friends */
 x=down(undefined,fixed(.99),{overEnemy:true});check(x.p.status==='pow','a flight that only says "over the enemy\'s side" is read as down near him');}

/* ----- conduct (0x46a380) ----- */
{const Cd=R.conduct,f=id=>Cd.findings.find(z=>z.id===id),fly=(o,rnd,more)=>{const p=pilot(Object.assign({day:d(1917,6,1),rank:2},more||{}));const ev=K.debrief(W,p,Object.assign({grade:3,kills:[],plane:6,where:{home:true}},o),rnd);return {p,ev,kinds:ev.map(e=>e.kind)};};
 let x=fly({friendly:{kills:[6],at:[100],foeAt:[300]}},fixed(.4,.2,.99));
 check(x.kinds.includes('reprimand')&&near(x.p.conduct,-K.killValue(W,6,6,2)+f('reprimand').conduct)&&/^disrpmd[12]\.txt$/.test(x.ev.find(e=>e.kind==='reprimand').letter),'a friend shot down, under the ruleset\'s count for prison: looked into (one time in two), a reprimand, conduct down');
 x=fly({friendly:{kills:[6],at:[100],foeAt:[100+Cd.excuse_seconds]}},fixed(.4,.2,.99));check(x.kinds.includes('cleared')&&x.ev.find(e=>e.kind==='cleared').letter==='disclear.txt'&&near(x.p.conduct,-K.killValue(W,6,6,2)+f('cleared').conduct),'fighting the enemy at the time clears him (ours: an enemy down within the ruleset\'s seconds)');
 x=fly({friendly:{kills:[6],at:[100],foeAt:[]}},fixed(.6,.2,.99));check(!x.kinds.includes('reprimand')&&!x.kinds.includes('cleared'),'the other time in two nothing comes of it');
 x=fly({friendly:{kills:[6,6],at:[10,20],foeAt:[]}},fixed(.6,.2,.99));check(x.p.status==='prison'&&x.p.next===null&&/^dispris[12]\.txt$/.test(x.ev.find(e=>e.kind==='prison').letter),'friends brought down to the ruleset\'s count: prison, and the career is over');
 x=fly({friendly:{kills:[6,6,6,6],at:[1,2,3,4],foeAt:[]}},fixed(.6,.6,.6,.6,.3,.2));check(x.p.status==='executed'&&/^disexcs[12]\.txt$/.test(x.ev.find(e=>e.kind==='executed').letter),'to its higher count: death; a low throw, shot');
 x=fly({friendly:{kills:[6,6,6,6],at:[1,2,3,4],foeAt:[]}},fixed(.6,.6,.6,.6,.9,.2));check(/^disexch[12]\.txt$/.test(x.ev.find(e=>e.kind==='executed').letter),'a high one, hanged');
 x=fly({friendly:{kills:[6,6],at:[10,20],foeAt:[10,20]}},fixed(.6,.6,.2,.99));check(x.p.status==='active'&&!x.kinds.includes('prison'),'every one of them excused: no prison');
 /* demotion, and the lowest rank: a finding only a flight that judges more than ours could bring */
 let p=pilot({day:d(1917,6,1),rank:2});p.points=500;let ev=K.debrief(W,p,Object.assign({},quiet,{offences:[{level:f('demoted').level}]}),fixed(.2));
 check(ev.some(e=>e.kind==='demoted'&&e.letter==='disdemot.txt')&&p.rank===1&&p.points<=0&&p.status==='active'&&near(p.conduct,f('demoted').conduct),'a finding of the demotion\'s level: down a rank, his points gone, conduct down');
 p=pilot({day:d(1917,6,1),rank:0});ev=K.debrief(W,p,Object.assign({},quiet,{offences:[{level:f('demoted').level}]}),fixed(.2));check(p.status==='prison','the lowest rank cannot be demoted: prison instead');
 /* no medal and no promotion on a mission that brings a court martial */
 x=fly({kills:[29],friendly:{kills:[6],at:[100],foeAt:[]}},fixed(.4,.2,.99),{rank:0});x.p;check(x.kinds.includes('reprimand')&&!x.kinds.includes('medal')&&!x.kinds.includes('promotion'),'a court martial\'s mission brings no medal and no promotion');
 /* the record: a better squadron, a poorer one (0x50c410) */
 const rec=(conduct,rnd,sqn,day)=>{const q=pilot({day:day||d(1917,6,1),squadron:sqn||1});q.conduct=conduct;const e=K.debrief(W,q,quiet,rnd);return {q,e,kinds:e.map(z=>z.kind)};};
 let y=rec(Cd.good+1,fixed(.4,.2,.99));check(y.kinds.includes('transfer-good')&&y.q.squadron===7&&y.q.conduct===0,'conduct over the good figure, one time in two: ordered to the least better squadron on his front (not the better one on another front), and conduct starts again');
 y=rec(Cd.good+1,fixed(.6,.2,.99));check(!y.kinds.includes('transfer-good')&&y.q.squadron===1,'the other time he stays');y=rec(Cd.good,fixed(.4,.2,.99));check(y.q.squadron===1,'at the figure itself he stays');
 y=rec(Cd.poor-1,fixed(.4,.2,.99),7);check(y.kinds.includes('transfer-poor')&&y.q.squadron===1&&y.q.conduct===0&&/^distran[12]\.txt$/.test(y.e.find(z=>z.kind==='transfer-poor').letter),'conduct under the poor figure: ordered to the best poorer squadron, with the letter');
 y=rec(Cd.poor-1,fixed(.4,.2,.99),3,d(1917,3,5));check(y.q.squadron===3&&!y.kinds.includes('transfer-poor'),'never to one at the ruleset\'s floor (novices): with none between, he stays');
 y=rec(Cd.poor-1,fixed(.4,.2,.99));check(!y.kinds.includes('promotion'),'and a man posted for poor conduct is not promoted that day');}

/* ----- a transfer asked for (0x50cb50) ----- */
{const T=R.transfer.asked,ask=(from,to,conduct,r)=>{const p=pilot({day:d(1917,6,1),squadron:from});p.conduct=conduct;check(K.requestTransfer(W,p,to)&&p.pending.to===to,'a transfer can be asked for');const ev=K.debrief(W,p,quiet,fixed(.2,r));return {p,kinds:ev.map(e=>e.kind)};};
 let x=ask(2,7,100,(2*100-1)/T.throw);check(x.kinds.includes('transfer-ok')&&x.p.squadron===7&&x.p.conduct===0&&x.p.pending===null&&x.p.next.squadron===7,'to a poorer squadron: approved when (steps down + 1) x conduct beats the throw; he goes at once, conduct starts again');
 x=ask(2,7,100,(2*100+1)/T.throw);check(x.kinds.includes('transfer-no')&&x.p.squadron===2&&x.p.conduct===100,'and denied when it does not');
 x=ask(1,7,400,0);check(x.kinds.includes('transfer-no')&&x.p.squadron===1,'never into a better squadron, however good his conduct');
 x=ask(2,7,0,0);check(x.kinds.includes('transfer-no'),'never with no conduct to his name');
 x=ask(7,9,T.throw+1,.999);check(x.p.squadron===9,'to an equal one: on his conduct alone');
 const p=pilot();check(!K.requestTransfer(W,p,2)&&!K.requestTransfer(W,p,999),'not to his own squadron, nor one that is not there');}

/* ----- the Lafayette's Americans, the squadron's own moves, the war's end ----- */
{const am=K.create(W,{surname:'Yank',nation:'american',day:d(1917,6,1)});
 check(am.nation==='american'&&am.squadron===R.enlist.lafayette&&am.rank===0&&K.dossier(W,'american',d(1917,6,1)).lafayette&&K.dossier(W,'american',d(1917,6,1)).squadrons.length===1,'an American enlisting before his service is at the front flies with the ruleset\'s squadron, and stays an American in rank and medals');
 check(same(K.dossier(W,'american',d(1918,3,1)).squadrons.map(s=>s.id),[6,12])&&K.create(W,{surname:'Yank',nation:'american',day:d(1918,3,1),squadron:12}).squadron===12,'after it he chooses among his own');
 const a2=K.create(W,{surname:'Yank',nation:'american',day:d(1918,1,1)});let ev=[];for(let i=0;i<8&&a2.squadron===5;i++)ev=ev.concat(K.debrief(W,a2,quiet,fixed(.2)));
 check(a2.squadron===6&&a2.day>=d(...R.enlist.lafayette_until)&&ev.some(e=>e.kind==='transfer-own'),'on the ruleset\'s day he is ordered to an American squadron: the best not better than the one he leaves');
 /* a pilot kept by the release before (an American counted as French, a record instead of conduct, an offer waiting) */
 const old={v:1,first:'',surname:'Old',name:'Old',born:'american',nation:'french',side:'allied',rank:4,squadron:5,enlisted:d(1917,6,1),day:d(1918,1,8),missions:20,points:300,rep:250,victories:[{day:1,plane:6}],medals:[{day:1,medal:5}],status:'active',until:0,wounds:0,log:[],pending:null,offer:{to:4,why:'record'},next:null,seed:5};
 const S0=store();S0.save('pilot-1',old,'Old');const got=S0.load('pilot-1').data;let e2=[];for(let i=0;i<6&&got.squadron===5;i++)e2=e2.concat(K.debrief(W,got,quiet,fixed(.2)));
 check(got.v===2&&got.conduct>=250&&got.rep===undefined&&got.last===1&&got.nation==='american'&&got.squadron===6&&got.rank===TH.american.length&&Sv.notPlain(got).length===0,'a pilot kept by the release before loads and carries on: his record is his conduct, and the American goes to his own service at its highest rank');
 const off=clone(old);check(K.accept(W,K.migrate(W,off))&&off.squadron===4&&!off.offer&&K.decline(Object.assign(clone(old),{}))===true,'an offer he was holding is still his to take or leave');
 /* the squadron re-equips and moves; one that leaves the front */
 const t=pilot({surname:'Later',day:d(1917,8,20),squadron:1,rank:4});let evs=[];for(let i=0;i<4;i++)evs=evs.concat(K.debrief(W,t,quiet,fixed(.2)));
 check(evs.some(e=>e.kind==='new-plane'&&e.plane===10)&&t.next&&t.next.plane===10,'when the squadron gets a new machine it is reported, and the highest rank flies it');
 const lo=K.next(W,Object.assign(pilot({squadron:1}),{rank:0}),fixed(.5)),hi=K.next(W,Object.assign(pilot({squadron:1}),{rank:4}),fixed(.5));check(lo.plane===4&&hi.plane===6&&lo.map===0&&lo.aerodrome===10,'the lowest rank flies the squadron\'s oldest machine, the highest its newest, from its aerodrome that day');
 const mv=pilot({surname:'Mover',day:d(1917,5,30),squadron:1});let e3=[];for(let i=0;i<4;i++)e3=e3.concat(K.debrief(W,mv,quiet,fixed(.2)));check(e3.some(e=>e.kind==='move'),'the squadron\'s move to another aerodrome is reported');
 const g=pilot({surname:'Gone',day:d(1917,4,29),squadron:3});let e4=[];for(let i=0;i<4;i++)e4=e4.concat(K.debrief(W,g,quiet,fixed(.2)));check(g.squadron!==3&&e4.some(e=>e.kind==='transfer-gone'),'when his squadron leaves the front HQ transfers him');
 const kinds=new Set();for(let s=1;s<60;s++){const x=K.next(W,pilot({day:d(1917,4,20),squadron:1}),seeded(s));kinds.add(x.kind);if(x.kind==='ground')check(R.missions.targets.includes(x.target),'a ground attack names one of the ruleset\'s targets');}
 check(kinds.has('patrol')&&kinds.has('ground')&&kinds.size===2,'the next mission is one of the ruleset\'s kinds (ours)');
 /* the armistice */
 const end=d(...R.war_end.date),last=(v)=>{const p=K.create(W,{surname:'Last',nation:'british',day:d(1918,9,1),squadron:4});p.day=end;p.hour=99;p.victories=new Array(v).fill({day:0,plane:6});p.last=v;const ev=K.debrief(W,p,quiet,fixed(.2));return {p,out:(ev.find(e=>e.kind==='armistice')||{}).outcome};};
 const O=R.war_end.outcomes;check(last(O[0].below-1).out===O[0].id&&last(O[0].below).out===O[1].id&&last(O[1].below).out===O[2].id&&last(0).p.status==='retired'&&last(0).p.day===end&&last(0).p.next===null,'past the war\'s last day he goes home: by his victories a veteran, an ace or a hero');
 /* kept and read again */
 const p=pilot({first:'Hans',squadron:1});K.debrief(W,p,quiet,fixed(.2));const S1=store(),saved=S1.save('pilot-1',p,p.name),L=S1.load('pilot-1');check(saved.ok&&!saved.notPlain&&L.ok&&same(L.data,p),'a pilot is saved and loads back exactly');}

/* ---------- the code holds no figure of the game's ---------- */
for(const SRC of ['rbcareer.js','rbplan.js']){const src=fs.readFileSync(path.join(__dirname,'../redbaron/'+SRC),'utf8').replace(/\/\*[\s\S]*?\*\//g,'').replace(/'[^'\n]*'/g,"''");
 const ok=new Set(SRC==='rbplan.js'?[5280,1000,60,3600000,60000,191]:[400,1100,100,3600,101,9973]);   /* rbplan.js: feet in a mile, the clock's thousandths, seconds and minutes, the files' number for the player's seat */   /* the numbers that name the rank and medal strings, seconds in an hour, a throw of 0 to 100, and our own seed */
 const big=(src.match(/\b\d+(\.\d+)?\b/g)||[]).map(Number).filter(x=>(x>=28||(x>4&&x%1!==0))&&!ok.has(x)&&x!==1e18&&x!==1e6);
 check(big.length===0,SRC+' holds no figure but small counts and the files\' own numbering '+JSON.stringify(big));
 const frac=(src.match(/(?<![\w.])\.\d+|\b0\.\d+/g)||[]).filter(x=>x!=='.5');check(frac.length===0,'and no chance or factor but a plain half (a plane half lost counts half) '+JSON.stringify(frac));}

/* ---------- the real ruleset ---------- */
const real=Y.parse(REAL);
{check(real.format==='rabblings-ruleset'&&real.game==='redbaron'&&Number.isInteger(real.version)&&real.version>=1,'rulesets/redbaron/career.yaml says what it is and carries a version');
 check(K.check(real).length===0,'and is one the career can be played by '+JSON.stringify(K.check(real)));
 const lists=Object.entries(real).filter(([k,v])=>Array.isArray(v)&&v.length&&v.every(e=>e&&typeof e==='object'&&!Array.isArray(e)));
 const nested=[['days.seasons',real.days.seasons],['days.weather',real.days.weather],['days.after',real.days.after],['missions.kinds',real.missions.kinds],['conduct.findings',real.conduct.findings],['war_end.outcomes',real.war_end.outcomes]];
 const dup=[...lists,...nested].filter(([k,v])=>!v.every(e=>'id' in e)||new Set(v.map(e=>String(e.id))).size!==v.length).map(x=>x[0]);
 check(lists.length>=7&&dup.length===0,'every list a mod can reach carries ids, each once ('+[...lists,...nested].map(x=>x[0]).join(', ')+') '+JSON.stringify(dup));
 check(real.services.length===4&&real.medal_rules.every(m=>real.services.some(s=>s.id===m.service)&&real.services.some(s=>s.medals.includes(m.family))&&real.medals.some(x=>x.id===m.medal)),'every medal rule names a service, a family some service looks through, and a medal that is listed');
 check(real.planes.every((x,i)=>x.id===i)&&real.kill_points.length===11&&real.kill_points.every((r,i)=>r.diff===i-5)&&real.ratings.every(t=>t.rows.every(r=>r.every(v=>v>=-1&&v<=2))),'the planes are numbered as pnames.dat numbers them, the kill table has a row for every difference of class, and every result is failed to excellent');
 check(real.missions.kinds.every(k=>real.ratings.some(t=>t.id===k.table))&&real.days.seasons.every(s=>real.days.after.some(a=>a.id===s.after)),'every kind of mission has its rating table, every season its way out of bad weather');
 const longest=Math.max(...REAL.split('\n').filter(l=>!/^\s*#/.test(l)).map(l=>(l.match(/"([^"]*)"/g)||[]).reduce((m,x)=>Math.max(m,x.length-2),0)));
 check(longest<=40&&!/base64|data:/.test(REAL),'it holds names and short labels only: no story text, no files ('+longest+' letters the longest)');
 const Wr=K.world({squadrons:SQ,marks:[marks,marks2],offensives:[],rules:real}),p=K.create(Wr,{surname:'Real',nation:'german',day:d(1917,3,1),squadron:1});
 let st='';for(let i=0;i<40&&p.status==='active';i++){K.debrief(Wr,p,{plane:6,kills:i%3?[]:[29],quality:2,flight:[0,0,0],flightKills:i%3?0:1,rate:{table:'patrol',achieved:i%3?0:1},leader:true,time:3000,where:{home:true},realism:{feel:'real',foe:'veteran'}},seeded(i+1));st+=p.rank;}
 check(p.missions>=10&&p.victories.length>=4&&p.medals.length>=1&&Sv.notPlain(p).length===0,'a career of quiet patrols on the real rules runs: '+p.missions+' missions, '+p.victories.length+' victories, '+p.medals.length+' medals, rank '+p.rank+', '+C.dateText(p.day));}

/* ---------- a mod laid over the ruleset, the engine's standard way ---------- */
const modTest=(async()=>{const enc=t=>new TextEncoder().encode(t),src=(p,t)=>({path:p,size:enc(t).length,read:async()=>enc(t)});
 const sources=[src('MODS/quick-ranks~2/metadata.yaml','id: "quick-ranks"\nname: "Quick ranks"\nversion: 1\nauthor: "test"\nruleset: '+real.version+'\n'),
  src('MODS/quick-ranks~2/career.yaml','services:\n  - id: "german"\n    promotion: [10, 20, 30, 40]\nmedal_rules:\n  - id: "g-iron-cross-2"\n    when: [{least: 3}]\n  - id: "g-red-eagle"\n    delete: true\n  - id: "g-mod-medal"\n    family: "german"\n    service: "german"\n    medal: 10\n    most: 1\n    when: [{least: 1}]\nscore:\n  leader: 5\n'),
  src('MODS/quick-ranks~2/lowres.vol','VOL not really'),
  src('MODS/first~1/metadata.yaml','id: "first"\nname: "First"\nversion: 1\nauthor: "test"\nruleset: '+real.version+'\n'),
  src('MODS/first~1/career.yaml','services:\n  - id: "german"\n    promotion: [1, 2, 3, 4]\n  - id: "french"\n    promotion: [5, 6, 7, 8]\n')];
 const L=await Mods.load(sources,{ruleset:{version:real.version},files:RR.FILES,yaml:Y});
 check(L.mods.length===2&&L.mods[0].id==='first'&&L.mods[1].id==='quick-ranks'&&!L.report.some(x=>/matches none|could not/.test(x)),'two mods in a MODS folder are read in their order, and career.yaml is a file the game knows');
 const out=RR.read({'career.yaml':REAL},L.mods),c=out.rules['career.yaml'],g=c.services.find(s=>s.id==='german'),base=real.services.find(s=>s.id==='german');
 check(same(g.promotion,[10,20,30,40])&&same(g.ranks,base.ranks)&&same(c.services.find(s=>s.id==='french').promotion,[5,6,7,8])&&same(c.services.find(s=>s.id==='british'),real.services.find(s=>s.id==='british')),'an entry is overridden by its id: only the values written change, the last mod wins, the rest is the game\'s own');
 check(same(c.medal_rules.find(m=>m.id==='g-iron-cross-2').when,[{least:3}])&&c.medal_rules.find(m=>m.id==='g-iron-cross-2').medal===14&&!c.medal_rules.some(m=>m.id==='g-red-eagle')&&c.medal_rules.some(m=>m.id==='g-mod-medal')&&c.medal_rules.length===real.medal_rules.length,'a rule changed, one deleted, one added');
 check(c.score.leader===5&&c.score.result_step===real.score.result_step&&out.version===real.version&&real.services.find(s=>s.id==='german').promotion[0]!==10,'a single value in a group changes alone; the game\'s own ruleset is left as it was');
 const Wm=K.world({squadrons:SQ,marks:[marks,marks2],offensives:[],rules:c}),p=K.create(Wm,{surname:'Mod',nation:'german',day:d(1917,3,1),squadron:2});p.points=15;
 check(K.promote(Wm,p,true).promoted&&p.rank===1&&p.points===5,'and the career plays by the mod: promoted at the mod\'s figure');
 const rep=RR.replacements(L.mods);check(rep.length===1&&rep[0][0]==='LOWRES.VOL'&&new TextDecoder().decode(await rep[0][1].arrayBuffer())==='VOL not really','a mod\'s other files are handed on as files that replace the game\'s (Red Baron\'s own kind of mod)');
 const brk=await Mods.load([src('MODS/broken~1/metadata.yaml','id: "broken"\nname: "Broken"\nversion: 1\n'),src('MODS/broken~1/career.yaml','fate: 3\n')],{ruleset:{version:real.version},files:RR.FILES,yaml:Y});
 const o2=RR.read({'career.yaml':REAL},brk.mods);check(same(o2.rules['career.yaml'].fate,real.fate)&&o2.report.some(x=>/unplayable/.test(x)),'a mod that leaves the rules unplayable is left off, and the report says so');
 let said='';try{RR.read({'career.yaml':'services: [\n'},[]);}catch(e){said=e.message;}check(/could not be read/.test(said),'a ruleset file that cannot be read is said so in words');})();

/* ---------- the game's own files ---------- */
const dir=process.argv[2];
modTest.then(()=>{if(!dir||!fs.existsSync(path.join(dir,'rb.vol'))){console.log('(no game folder given: the ruleset was not compared with the game, and no career was flown over its maps)');done();}else withGame().catch(e=>{console.log('FAIL  '+e.stack);bad++;done();});});
async function withGame(){const Rb=require('../redbaron/rbfiles.js'),T=require('../redbaron/rbted.js'),F=require('../redbaron/rbfly.js'),Mi=require('../redbaron/rbmission.js');
 const Df=f=>fs.readFileSync(path.join(dir,f)),rb=Rb.vol(Df('rb.vol')),sh=Rb.vol(Df('rbshell.vol'));
 const data=await Mi.load(async n=>{const f={'SQUADRON.DAT':'squadron.dat','PILOTS.DAT':'Pilots.dat','OBJDAT.DAT':'OBJDAT.DAT','RBSHELL.VOL':'rbshell.vol'}[n];return f&&fs.existsSync(path.join(dir,f))?new Uint8Array(Df(f)):null;},rb);
 const mk=[0,1,2,3].map(k=>Rb.landmarks(rb.get('lndmrks'+k+'.dat')));
 /* ----- the ruleset against the player's own tables (rbshell.vol): the layouts are in FORMATS.md ----- */
 {const recs=b=>C.records(b),dv=r=>new DataView(r.buffer,r.byteOffset,r.byteLength),r4=x=>Math.round(x*1e4)/1e4;
  const ac=recs(sh.get('acpoints.dat')).map(r=>({diff:dv(r).getInt32(0,true),points:[0,1,2,3,4].map(c=>r4(dv(r).getFloat32(4+4*c,true)))}));
  check(ac.length===real.kill_points.length&&ac.every((r,i)=>r.diff===real.kill_points[i].diff&&same(r.points,real.kill_points[i].points)),'kill_points is the player\'s own acpoints.dat, row for row');
  const cat=recs(sh.get('accat.dat')).map(r=>r[80]);check(cat.length===real.planes.length&&cat.every((c,i)=>c===real.planes[i].class),'planes\' classes are his accat.dat\'s');
  const gs=recs(sh.get('gspoints.dat')).map(r=>({id:dv(r).getUint32(80,true)+'.'+dv(r).getUint32(84,true),points:r4(dv(r).getFloat32(88,true))}));
  check(gs.length===real.targets.length&&gs.every((g,i)=>g.id===String(real.targets[i].id)&&g.points===real.targets[i].points),'targets is his gspoints.dat');
  for(const [file,id] of [['mrattack.dat','attack'],['mrpatrol.dat','patrol'],['mrdefens.dat','defence'],['mrescort.dat','escort'],['mrsuppor.dat','support']]){const rows=recs(sh.get(file)).map(r=>Array.from({length:12},(x,i)=>r4(dv(r).getFloat32(4*i,true)))),t=real.ratings.find(x=>x.id===id);
   check(same(rows[0].slice(1),t.lost)&&same(rows.slice(1).map(r=>r[0]),t.achieved)&&same(rows.slice(1).map(r=>r.slice(1)),t.rows),'ratings "'+id+'" is his '+file);}}
 /* ----- the ruleset against the player's own program. A place is an address in the 2.1.0.24 release, the bytes its
    instruction begins with (none for a figure kept among the program's own constants), how the figure is written there,
    and where the ruleset keeps it. Another release is not compared. ----- */
 const exe=['Baron.exe','BARON.EXE','baron.exe'].map(x=>path.join(dir,'..',x)).find(f=>fs.existsSync(f));
 if(!exe)console.log('(no Baron.exe beside the Data folder: the ruleset was not compared with the program)');
 else{const b=new Uint8Array(fs.readFileSync(exe)),v=new DataView(b.buffer,b.byteOffset,b.byteLength),pe=v.getUint32(0x3c,true),cnt=v.getUint16(pe+6,true),first=pe+24+v.getUint16(pe+20,true),base=v.getUint32(pe+52,true),secs=[];
  for(let i=0;i<cnt;i++){const o=first+40*i;secs.push([v.getUint32(o+12,true),v.getUint32(o+16,true),v.getUint32(o+20,true)]);}
  const at=va=>{const r=va-base;for(const [rva,size,raw] of secs)if(r>=rva&&r<rva+size)return raw+r-rva;return -1;};
  const S=id=>real.services.find(s=>s.id===id).promotion,MR=id=>real.medal_rules.find(m=>m.id===id),FD=id=>real.conduct.findings.find(f=>f.id===id),Md=real.modifier,Fa=real.fate,Cd=real.conduct;
  const cmpEax=[0x3d],cmpEcx=[0x81,0xf9],cmpEbx=[0x81,0xfb],push=[0x68],c8a=[0x83,0xf8],c8c=[0x83,0xf9],c8b=[0x83,0xfb],c8s=[0x83,0xfe],movm=[0xc7,0x44,0x24];
  const PLACES=[
   ...[['german',[0x4e653b,0x4e6559,0x4e6577,0x4e6595]],['french',[0x4e65c0,0x4e65de,0x4e65fc,0x4e661a]],['british',[0x4e6650,0x4e666e,0x4e6685]],['american',[0x4e66b1,0x4e66c8,0x4e66df]]].flatMap(([n,a])=>a.map((va,i)=>[va,cmpEax,'f32',()=>S(n)[i],n+' promotion '+i])),
   [0x4e64ca,cmpEax,'f32',()=>real.promotion.low_points,'promotion.low_points'],[0x56aa40,[],'f32',()=>-real.promotion.low_conduct,'promotion.low_conduct'],[0x56aa44,[],'f32',()=>real.promotion.low_back,'promotion.low_back'],
   [0x46a614,cmpEcx,'f32',()=>Cd.good,'conduct.good'],[0x46a5c7,cmpEcx,'f32',()=>Cd.poor,'conduct.poor'],[0x46a64a,push,'f32',()=>FD('cleared').conduct,'cleared'],[0x46a668,push,'f32',()=>FD('reprimand').conduct,'reprimand'],[0x46a6a2,push,'f32',()=>FD('demoted').conduct,'demoted'],
   [0x56770c,[],'f32',()=>Cd.friend_hit_chance,'conduct.friend_hit_chance'],[0x46a7b4,c8a,'i8',()=>Cd.hits_over,'conduct.hits_over'],[0x46a9be,cmpEax,'i32',()=>Cd.excuse_units,'conduct.excuse_units'],[0x567708,[],'f32',()=>FD('death').shot_at,'death.shot_at'],[0x567704,[],'f32',()=>FD('death').of,'death.of'],
   [0x567720,[],'f64',()=>real.score.result_step,'score.result_step'],[0x56cde4,[],'f32',()=>real.score.ace_bonus,'score.ace_bonus'],[0x56b6c0,[],'f32',()=>real.transfer.asked.throw,'transfer.asked.throw'],
   [0x46b204,cmpEax,'f32',()=>Fa.capture.friends_beyond,'fate.capture.friends_beyond'],[0x567794,[],'f32',()=>Fa.capture.enemy_within,'fate.capture.enemy_within'],[0x567798,[],'f32',()=>Fa.capture.hurt,'fate.capture.hurt'],[0x46b2ae,cmpEax,'f32',()=>Fa.away_miles,'fate.away_miles'],
   [0x56b760,[],'f32',()=>Fa.captive.throw,'fate.captive.throw'],[0x56b744,[],'f32',()=>Fa.captive.free_at,'fate.captive.free_at'],[0x56b748,[],'f32',()=>Fa.captive.month_days,'fate.captive.month_days'],
   [0x56b768,[],'f32',()=>Fa.wounds.maimed,'fate.wounds.maimed'],[0x56b75c,[],'f32',()=>Fa.wounds.hospital_days,'fate.wounds.hospital_days'],[0x56b758,[],'f32',()=>Fa.wounds.spread[0],'fate.wounds.spread'],[0x56b754,[],'f32',()=>Fa.wounds.spread[1],'fate.wounds.spread'],
   [0x50d9fe,push,'i32',()=>real.days.missions,'days.missions'],[0x50da2b,c8a,'i8',()=>real.days.most,'days.most'],[0x50da3f,push,'ms-hours',()=>real.days.mission_hours,'days.mission_hours'],
   [0x5690bc,[],'f32',()=>Md.invulnerable,'modifier.invulnerable'],[0x5690c0,[],'f32',()=>Md.ammo_unlimited,'modifier.ammo_unlimited'],[0x5690c8,[],'f32',()=>Md.fuel_unlimited,'modifier.fuel_unlimited'],[0x5690cc,[],'f32',()=>Md.no_g_effects,'modifier.no_g_effects'],
   [0x5690d8,[],'f32',()=>Md.no_collisions,'modifier.no_collisions'],[0x5690dc,[],'f32',()=>Md.no_jams,'modifier.no_jams'],[0x5690dc,[],'f32',()=>Md.no_torque,'modifier.no_torque'],[0x5690c8,[],'f32',()=>Md.no_glare,'modifier.no_glare'],[0x5690b0,[],'f64',()=>Md.enemy_skill[0],'modifier.enemy_skill'],[0x5690a8,[],'f64',()=>Md.enemy_skill[1],'modifier.enemy_skill'],
   [0x4b6958,[...movm,0x10],'f32',()=>Md.model.easy,'modifier.model.easy'],[0x4b6a60,[...movm,0x20],'f32',()=>Md.instruments.dials,'modifier.instruments'],
   [0x46d079,cmpEbx,'f32',()=>real.losses.half_from,'losses.half_from'],[0x46d0b5,cmpEcx,'f32',()=>real.losses.small_under,'losses.small_under'],[0x46d0ac,c8a,'i8',()=>real.losses.small_flight,'losses.small_flight'],[0x5677b0,[],'f32',()=>real.losses.reach_miles,'losses.reach_miles'],
   [0x4f20f2,c8a,'i8',()=>real.war_end.outcomes[0].below,'war_end veteran'],[0x4f210a,c8a,'i8',()=>real.war_end.outcomes[1].below,'war_end ace'],
   [0x4e5cf2,c8a,'i8',()=>MR('g-oakleaves').when[0].cross,'g-oakleaves'],[0x4e5d1e,c8a,'i8',()=>MR('g-red-eagle').when[0].cross,'g-red-eagle'],[0x4e5d8a,c8a,'i8',()=>MR('g-pour-le-merite').when[0].cross,'g-pour-le-merite'],[0x4e5dc7,c8a,'i8',()=>MR('g-pour-le-merite').when[1].cross,'g-pour-le-merite later'],
   [0x4e5e33,c8a,'i8',()=>MR('g-hohenzollern').when[0].cross,'g-hohenzollern'],[0x4e5e70,c8a,'i8',()=>MR('g-hohenzollern').when[1].cross,'g-hohenzollern later'],[0x4e5e9c,c8a,'i8',()=>MR('g-iron-cross-1').when[0].pass,'g-iron-cross-1'],[0x4e5ecc,c8a,'i8',()=>MR('g-iron-cross-2').when[0].first,'g-iron-cross-2'],
   [0x4e5f47,c8c,'i8',()=>MR('f-legion').when[0].gain,'f-legion gain'],[0x4e5f4c,c8a,'i8',()=>MR('f-legion').when[1].pass,'f-legion pass'],[0x4e5f6f,c8a,'i8',()=>MR('f-medaille').when[0].least,'f-medaille'],[0x56aa2c,[],'f32',()=>MR('f-croix').when[0].over,'f-croix throw'],
   [0x4e616c,c8b,'i8',()=>MR('b-victoria-cross').when[0].cross,'b-victoria-cross'],[0x4e61b1,c8a,'i8',()=>MR('b-dso').when[0].cross,'b-dso'],[0x4e61fc,c8b,'i8',()=>MR('b-dfc').when[0].cross,'b-dfc'],[0x4e627f,c8a,'i8',()=>MR('b-military-cross').when[0].cross,'b-military-cross'],
   [0x4e6310,c8a,'i8',()=>MR('a-medal-of-honor').when[0].cross,'a-medal-of-honor'],[0x4e631a,c8a,'i8',()=>MR('a-medal-of-honor').when[1].cross,'a-medal-of-honor again'],[0x4e635a,c8s,'i8',()=>MR('a-dsc').when[0].cross,'a-dsc']];
  let other=0,wrong=[];
  for(const [va,op,how,want,what] of PLACES){const o=at(va);if(o<0||op.some((x,i)=>b[o+i]!==x)){other++;continue;}const q=o+op.length;
    const got=how==='f32'?v.getFloat32(q,true):how==='f64'?v.getFloat64(q,true):how==='i8'?v.getInt8(q):how==='ms-hours'?v.getInt32(q,true)/3600000:v.getInt32(q,true);
    if(Math.abs(got-want())>1e-6*Math.max(1,Math.abs(got)))wrong.push(what);}
  if(other>PLACES.length/4)console.log('(this Baron.exe is another release than the one the places were read from: the ruleset was not compared with it)');
  else{check(other===0,'every place this test knows holds its instruction in the player\'s Baron.exe ('+other+' do not)');
   check(wrong.length===0,PLACES.length+' figures of the ruleset are the player\'s own program\'s: promotion, the record that moves a pilot, conduct, the score, capture and wounds, the days, the score modifier, losses, the war\'s end, medals '+JSON.stringify(wrong));}
  /* the mission generator's tables and figures (career.yaml planner, redbaron/rbplan.js) against the program's own: the
     weights of the kinds of mission (0x582a50), the templates (0x582648, records of 25 bytes up to a kind over 10), the
     holds (0x582598), the leg times (0x50faf0), the route's reach and thinning (0x50ea60, 0x50fd20) and the heights */
  {const Pn=real.planner,f=va=>v.getFloat32(at(va),true),u=va=>v.getUint32(at(va),true),near=(a,b2)=>Math.abs(a-b2)<=1e-4*Math.max(1,Math.abs(a)),bad2=[];
   for(let t=0;t<14;t++){const w=Pn.weights.find(x=>x.type===t);if(!w||!near(w.w[0],f(0x582a50+8*t))||!near(w.w[1],f(0x582a54+8*t)))bad2.push('weight '+t);}
   const T=[];for(let a=0x582648;b[at(a)]<=10;a+=25){const o=at(a);T.push({kind:b[o],mode:v.getUint32(o+1,true),type:v.getUint32(o+5,true),need:v.getUint32(o+9,true),weight:Math.round(v.getFloat32(o+13,true)*1e3)/1e3,min:v.getUint32(o+17,true),max:v.getUint32(o+21,true)});}
   if(!same(T,Pn.templates))bad2.push('templates');
   for(let i=0;i<8;i++){const o=0x582598+12*i;if(!Pn.holds.types.includes(u(o))||u(o+4)!==Pn.holds.min_min||u(o+8)!==Pn.holds.max_min)bad2.push('hold '+i);}
   const Tm=Pn.times;[[0x56b830,Tm.climb_s_per_ft],[0x56b834,Tm.climb_s_per_ft_along],[0x56b838,-Tm.climb_ft_per_s],[0x56b83c,Tm.cruise_s_per_ft],[0x56b840,-Tm.descend_s_per_ft],[0x56b844,Tm.descend_s_per_ft_along],[0x56b848,-Tm.descend_ft_per_s],
     [0x56b7dc,Pn.route.neighbour_miles*42240],[0x56b858,Pn.route.keep_miles*42240],[0x56b810,Pn.heights.climb_over],[0x56b894,Pn.heights.shown_over],[0x56b8a0,Pn.heights.round],[0x566890,Tm.start_window_min]].forEach(([a,w],i)=>{if(!near(f(a),w))bad2.push('figure '+i);});
   if(f(0x56b85c)!==Pn.route.keep_short_miles*42240)bad2.push('keep_short');
   if(v.getUint32(at(0x43a3f4),true)!==Pn.counterpart_max_s*1000||v.getUint32(at(0x43a3f9),true)!==Pn.counterpart_min_s*1000)bad2.push('counterpart times');
   check(bad2.length===0,'the mission generator\'s weights, templates, holds, leg times, reach and heights are the player\'s own program\'s '+JSON.stringify(bad2));}
  /* a career's mission orders made over the game's own map (rbplan.js): his squadron's aerodrome, a climb over it, the
     places on the way kept by the program's rule, the target, home the same way and a landing; every leg as long as the
     rule makes it; a flight as large as its template; the counterpart at the target a few minutes before or after */
  {const PL=require('../redbaron/rbplan.js'),Pn=real.planner,k=1,mm=T.read(Df('BARON'+k+'.TED')),L=Rb.landmarks(rb.get('lndmrks'+k+'.dat')),geo=F.fitGeo(mm,rb,L);
   const dvs=C.divisions(rb.has('brigade'+k+'.dat')?rb.get('brigade'+k+'.dat'):Df('brigade'+k+'.dat')),S=PL.sites({marks:L,divisions:dvs,geo,cell:mm.grid(4).cell});
   const day=C.day(1917,5,3),here=data.squadrons.map(sq=>({sq,aero:C.baseOn(sq,day),planes:C.planesOn(sq,day)})).filter(x=>x.aero!=null&&x.planes.length&&L.some(l=>l.id===x.aero&&l.kindNo===0));
   const mine=here.find(x=>x.sq.role==='fighter'&&x.sq.side==='allied');const errs=[];let n2=0,cp=0;
   for(let sd=1;sd<=30;sd++){const rnd=seeded(sd),ros=[...Array(11)].map((_,i)=>({no:i+1,name:'P '+i,rank:i%4,status:'active'}));
     const pl=PL.make({rules:Pn,squadrons:here,sites:S,me:{squadron:mine.sq.id,side:'allied',plane:mine.planes[0],roster:ros,seat:{rank:0,player:true}},day,map:k,hour:14,rnd});if(!pl){errs.push(sd+' none');continue;}n2++;
     const me=pl.flights[pl.player.flight],W2=me.waypoints;
     if(W2[0].action!==Pn.actions.takeoff||W2[W2.length-1].action!==Pn.actions.land&&me.escort==null)errs.push(sd+' ends');
     if(W2[1].place!==W2[0].place||W2[1].alt-W2[0].ground!==Pn.heights.climb_over)errs.push(sd+' climb');
     for(let i=1;i<W2.length;i++)if(W2[i].ms<W2[i-1].ms+(W2[i-1].hold||0))errs.push(sd+' time '+i);
     const tw=W2.find(w=>w.place===pl.target.place);if(!tw)errs.push(sd+' target');else if(tw.hold&&(tw.hold<Pn.holds.min_min*60000||tw.hold>Pn.holds.max_min*60000))errs.push(sd+' hold');
     const t=Pn.templates.filter(x=>x.type===pl.type);if(me.count<2||me.count>Math.max(...t.map(x=>x.max),2))errs.push(sd+' size');
     if(pl.player.position<0||pl.player.position>=me.count)errs.push(sd+' seat');
     if(Math.abs(W2[0].ms-14*36e5)>Pn.times.start_window_min*60000+1)errs.push(sd+' start');
     const c=pl.flights.find(f=>f.counterpart);if(c){cp++;const a=c.waypoints.find(w=>w.place===pl.target.place),d=Math.abs(a.ms-tw.ms)/1000;if(d<Pn.counterpart_min_s-1||d>Pn.counterpart_max_s+1)errs.push(sd+' counterpart '+d);}}
   check(n2>=25&&errs.length===0,'thirty mission orders for a British fighter squadron over Flanders on 3 May 1917 are made by the generator\'s rules ('+n2+' made, '+cp+' with a counterpart) '+JSON.stringify(errs.slice(0,6)));}
  /* the realism slider's five places (realism.yaml) against the program's own routine that sets them: read its settings
     instruction by instruction (a push of a figure, a setting chosen, a value, the call that writes it) */
  {const RY=Y.parse(fs.readFileSync(path.join(__dirname,'..','rulesets','redbaron','realism.yaml'),'utf8')),RLs=require('../flight/realism.js'),f32=x=>{const d=new DataView(new ArrayBuffer(4));d.setUint32(0,x>>>0,true);return d.getFloat32(0,true);};
   const SETI=0x411b20,SETF=0x411b60,starts=[0x5381ae,0x538240,0x5382d5,0x538370,0x538110],WHAT={0x1c:['vulnerable',x=>x?'off':'on'],0x1d:['ammo',x=>x?'unlimited':'limited'],0x1e:['fuel',x=>x?'unlimited':'limited'],0x1f:['gforce',x=>x?'on':'off'],
     0x20:['collisions',x=>x?'on':'off'],0x22:['glare',x=>x?'on':'off'],0x23:['jams',x=>x?'on':'off'],0x39:['model',x=>['authentic','intermediate','easy'][x]],0x14:['instruments',x=>x===1?'readout':'dials'],0x25:['skill',x=>x]};
   const read=va=>{let o=at(va),ecx=0,edx=0,push=0;const out={},odd=[];for(let k=0;k<0x60;k++){const c=b[o];
     if(c===0x68){push=v.getUint32(o+1,true);o+=5;}else if(c===0x6a){push=b[o+1];o+=2;}else if(c===0xb9){ecx=v.getUint32(o+1,true);o+=5;}else if(c===0xba){edx=v.getUint32(o+1,true);o+=5;}
     else if((c===0x33||c===0x31)&&b[o+1]===0xd2){edx=0;o+=2;}else if(c===0xe8){const t=va+(o-at(va))+5+v.getInt32(o+1,true);if(WHAT[ecx]){const [k2,f]=WHAT[ecx];out[k2]=t===SETF?Math.round(f32(push)*100)/100:t===SETI?f(edx):undefined;}else if(t===SETI)out['?'+ecx]=edx;o+=5;}
     else if(c===0x5e||c===0x5f){o++;}else if(c===0x83&&b[o+1]===0xc4){o+=3;}else if(c===0xc3)break;else{odd.push(c);break;}}return {out,odd};};
   check(RR.checkRealism(RY).length===0&&RR.checkRealism({places:[{}],start:3}).length>0,'realism.yaml is one the game can play by, and a broken one is told in words');
   const got=starts.map(read),keep=RY.keep||[];
   check(got.every(g=>!g.odd.length),'the slider\'s routine is read to its end at each of its five places');
   const diff=[];got.forEach((g,i)=>{const P=RY.places[i];for(const S of RLs.SETTINGS){if(keep.includes(S.id))continue;if(g.out[S.id]!==P[S.id])diff.push((i+1)+' '+S.id+': '+g.out[S.id]+' / '+P[S.id]);}});
   check(diff.length===0,'realism.yaml\'s five places tick what the program\'s slider ticks, place by place '+JSON.stringify(diff));
   check(got.every(g=>!('torque' in g.out)),'and none of them touches torque (realism.yaml keep)');}
  const src=fs.readFileSync(__filename,'utf8'),mine=src.slice(src.indexOf('const PLACES=['),src.indexOf('let other=0'));check(!/[^x\w.]\d{3,}\b/.test(mine.replace(/0x[0-9a-f]+/g,'')),'the places are addresses and bytes: this test holds none of the figures');}
 /* ----- a career over the game's own maps, by the real ruleset ----- */
 const W=K.world({squadrons:data.squadrons,marks:mk,offensives:data.offensives,pilots:data.pilots,rules:real,shell:x=>sh.has(x)?sh.get(x):null,has:id=>rb.has('03'+id.toString(16).padStart(2,'0')+'8000.dts')});
 check(K.ranks(W,'german')[4]==='Hauptmann'&&K.ranks(W,'french')[2]==='Sous Lieutenant'&&K.abbr(W,'british',0)==='2Lt'&&K.medalName(W,13)==='Eisernes Kreuz I Klasse','the ranks and medals by the game\'s own names (planrstr.dat, abrevstr.dat)');
 const j11=data.squadrons.find(s=>s.name==='Jasta 11'),laf=data.squadrons.find(s=>/lafayette/i.test(s.name));
 const list=K.squadrons(W,'german',C.day(1917,4,1));check(list.length>15&&list.some(s=>s.id===j11.id&&s.planes.includes(6)),'on 1 April 1917 '+list.length+' German fighter squadrons are at the front, Jasta 11 with the Albatros D.III');
 check(laf&&laf.id===real.enlist.lafayette&&K.create(W,{surname:'Yank',nation:'american',day:C.day(1917,6,1)}).squadron===laf.id,'the ruleset\'s Lafayette squadron is SQUADRON.DAT\'s Esc Lafayette, and an American of June 1917 is posted to it');
 {const a=K.create(W,{surname:'Yank',nation:'american',day:C.day(1918,2,1)});for(let i=0;i<30&&a.squadron===laf.id&&a.status==='active';i++)K.debrief(W,a,quiet,fixed(.2));const to=W.sq.get(a.squadron);check(to&&to.nation==='american'&&a.day>=C.day(...real.enlist.lafayette_until),'and in February 1918 he is ordered to an American squadron ('+(to&&to.name)+')');}
 const hi=dd=>K.next(W,K.create(W,{surname:'x',nation:'german',day:dd,squadron:j11.id,rank:4}),seeded(1)).plane;
 check(hi(C.day(1917,4,23))===6&&[10,15].includes(hi(C.day(1918,6,1))),'Jasta 11\'s newest machine: the Albatros D.III in April 1917, the Dr.I or D.VII in June 1918');
 const maps=new Map(),mapOf=k=>{if(!maps.has(k)){const m=T.read(Df('BARON'+k+'.TED'));maps.set(k,{t:F.terrain(THREE,rb,m,{pal:Rb.palette(rb.get('summer.pal')),geo:F.fitGeo(m,rb,mk[k])}),marks:mk[k],files:rb});}return maps.get(k);};
 const specs=F.specs(Df('Acspecs.dat')),S2=store();
 let p=K.create(W,{first:'Kurt',surname:'Probe',nation:'german',day:C.day(1917,4,1),squadron:j11.id,rank:1});p.next=K.next(W,p,seeded(9));S2.save('p1',p,p.name);
 const flown=[];let wins=0,rated=0;
 for(let i=0;i<5;i++){p=S2.load('p1').data;const nx=p.next;if(!nx)break;const w=mapOf(nx.map);
   const M=MF.fly(nx.kind,w,data,{plane:nx.plane,side:p.side,map:nx.map,specs,limit:900,target:nx.target,seed:11+i,career:{day:nx.day,squadron:nx.squadron},home:M=>M.home.clone()});
   if(!M||!M.result)break;if(M.result.success)wins++;const o=M.outcome;
   check(M.squadron===j11.name&&M.day===nx.day,'mission '+(i+1)+' flies with the career\'s own squadron on its own date ('+M.squadron+', '+M.date+')');
   check(o.plane===nx.plane&&o.leader===true&&o.time>0&&o.flight.length>=1&&o.flight.every(x=>x>=0&&x<=1)&&o.where.home===true&&o.where.friend>=0&&o.where.friend<o.where.enemy&&o.rate&&real.ratings.some(t=>t.id===o.rate.table)&&Array.isArray(o.ground)&&Array.isArray(o.friendly.kills),'and tells the career what its rules ask: his plane, the flight\'s losses, what to rate ('+o.rate.table+' '+(+o.rate.achieved).toFixed(2)+'), where he ended ('+o.where.friend.toFixed(1)+' miles from friends, '+o.where.enemy.toFixed(1)+' from the enemy)');
   const ev=K.debrief(W,p,o,seeded(20+i)),pts=ev.find(e=>e.kind==='points');if(pts&&pts.result>=0)rated++;
   flown.push(nx.kind+' '+C.dateText(nx.day)+' from '+nx.aerodromeName+' in '+nx.plane+': '+M.result.lines[0]+' kills '+o.kills.length+' result '+(pts&&pts.result)+' points '+(pts&&Math.round(pts.points)));
   const r=S2.save('p1',p,p.name);check(r.ok&&!r.notPlain,'and the pilot is saved after it');}
 if(process.env.VERBOSE)console.log(flown.join('\n'));
 p=S2.load('p1').data;
 check(p.missions===5&&wins>=4&&rated>=4&&p.victories.length>=3&&p.day>C.day(1917,4,6)&&p.medals.length>=1&&p.points>0,'five missions flown and '+wins+' won: '+p.victories.length+' victories, '+p.medals.length+' medals, '+Math.round(p.points)+' points, '+K.ranks(W,p.nation)[p.rank]+', '+C.dateText(p.day));
 const evm={kind:'medal',day:p.medals[0].day,letter:'medal'+String(p.medals[0].medal).padStart(2,'0')+'.txt'},Lt=K.letter(W,p,evm);
 check(Lt&&Lt.includes(p.name)&&!Lt.includes('%s'),'the game\'s own citation, filled in with his name and the date');
 {const q=clone(p);q.points=K.thresholds(W)[q.nation][q.rank]+1;const ev=K.debrief(W,q,quiet,fixed(.2)),pr=ev.find(e=>e.kind==='promotion'),Lp=pr&&K.letter(W,q,pr);check(pr&&/^disprom[123]\.txt$/.test(pr.letter)&&Lp&&Lp.includes(K.ranks(W,q.nation)[q.rank])&&!Lp.includes('%s'),'a promotion comes with one of the game\'s three letters, filled in');}
 /* shot down over the lines */
 {const nx=p.next,w=mapOf(nx.map),M=MF.fly(nx.kind,w,data,{plane:nx.plane,side:p.side,map:nx.map,specs,limit:200,target:nx.target,seed:3,die:4,career:{day:nx.day,squadron:nx.squadron},home:M=>M.home.clone()});
  check(M&&M.outcome&&M.outcome.down==='shot'&&!M.result.success&&M.outcome.where.home===false&&M.outcome.flight[0]===1,'a mission where the pilot is shot down ends with him down, away from home, his plane lost');
  let x=null;for(let s=1;s<60;s++){const q=clone(p);K.debrief(W,q,Object.assign({},M.outcome,{injury:0,where:{home:false,friend:real.fate.capture.friends_beyond+5,enemy:1}}),seeded(s));if(q.status==='pow'){x=q;break;}}
  check(x&&x.status==='pow'&&x.next===null,'down near the enemy and far from friends he is taken; kept a prisoner, his war is over');S2.save('p1',x,x.name);check(S2.load('p1').data.status==='pow'&&K.next(W,S2.load('p1').data)===null,'and he stays a prisoner when loaded again');}
 const q=K.create(W,{first:'Jim',surname:'Second',nation:'british',day:C.day(1918,1,1)});S2.save('p2',q,q.name);check(S2.list().length===2&&S2.load('p2').data.nation==='british'&&S2.load('p1').data.surname==='Probe','two pilots kept side by side');
 done();}
function done(){console.log(bad?'career: '+bad+' of '+n+' FAILED':'career: all '+n+' checks passed');process.exit(bad?1:0);}
