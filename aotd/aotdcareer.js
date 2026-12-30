/* Rabblings Engine: Aces of the Deep, the commander's career by the game's own rules (rulesets/aotd/career.yaml, followed
   in the menus' program SHELL/PS.EXE: docs/AOTD-FORMATS.md, "The career"). Our own code; no DOM, node tests it.

     RabAotdCareer.create(rules, {name, period, seed, emblem}) -> career   a new commander (NEWCARE.TEM's choices)
     RabAotdCareer.factor(realismRules, settings) -> percent                the realism factor (REALISM.TEM's own figure)
     RabAotdCareer.score(rules, sinkings) -> {score, tons, notable, merchants, escorts, warships}   a patrol's sinkings:
                     [{kind: 'merchant' | 'escort' | 'warship', tons, cls (a warship's class number)}]
     RabAotdCareer.endPatrol(rules, career, {sinkings, days, lost, early, factor, damage}) -> report
                     the end of a war patrol: score, medal, promotion, a new boat, the crew, the flotilla and its base,
                     the days in port; report {lines: [[key, ...values]], medal, rank, boat, flotilla, base, over}
     RabAotdCareer.singleMedal(rules, score, lost) -> medal step or -1      a single mission's
     RabAotdCareer.dayOf(y, m, d) / RabAotdCareer.date(day) -> {y, m, d}   the program's day numbers (days from 1 January 1900)
     RabAotdCareer.periodOf(rules, day) -> 0..8                             8 past the war's end
   career: {name, rank, medal, patrols, boatPatrols, boatTons, tons, score, crew, type, number, flotilla, base, port, period,
            day (the next patrol's first day), log: [...], over: null | why}  plain data, kept in the save as it is */
(function(root){
'use strict';
/* the menus' own throw (PS.EXE 0x1660e): s = s * 0x41c64e6d + 0x3039, its high half's low fifteen bits */
function throws(seed){let s=(seed>>>0)||1;const f=()=>{s=(Math.imul(s,0x41c64e6d)+0x3039)>>>0;return (s>>>16)&0x7fff;};f.state=()=>s;f.set=v=>{s=v>>>0;};return f;}
const MD=[31,28,31,30,31,30,31,31,30,31,30,31];
function dayOf(y,m,d){if(y<100)y+=1900;let n=0;for(let k=1900;k<y;k++)n+=k%4===0?366:365;for(let k=1;k<m;k++)n+=MD[k-1]+(k===2&&y%4===0?1:0);return n+d-1;}
function date(day){let y=1900;for(;;){const L=y%4===0?366:365;if(day<L)break;day-=L;y++;}let m=1;for(;m<=12;m++){const L=MD[m-1]+(m===2&&y%4===0?1:0);if(day<L)break;day-=L;}return {y,m,d:day+1};}
function periodOf(rules,day){const P=rules.periods||[];let k=0;for(let i=0;i<P.length;i++)if(day>=dayOf(...P[i].start))k=i;if(rules.war_end&&day>dayOf(...rules.war_end))return P.length;return k;}
/* the realism factor: the shared naval realism's (sea/realism.js), by the game's own shares */
const RZ=root.RabSeaRealism||require('../sea/realism.js');
function factor(R,s){return RZ.factor(R,s);}
function score(rules,list){const S=rules.score||{},out={score:0,tons:0,notable:false,merchants:0,escorts:0,warships:0};
  for(const s of list||[]){if(s.kind==='escort'){out.escorts++;out.score+=s.tons*(S.escort_times||4);}
    else if(s.kind==='warship'){out.warships++;out.score+=s.tons;if((S.notable_warships||[]).includes(s.cls))out.notable=true;}
    else{out.merchants++;out.tons+=s.tons;out.score+=s.tons;}}
  return out;}
function create(rules,o){o=o||{};const R=throws(o.seed||Date.now()&0x7fffffff),st=rules.start||{},period=o.period|0,P=rules.periods||[];
  const day=dayOf(...(P[period]||P[0]).start)+R()%(st.late_days||28);
  const type=(st.first_boat||[])[period]||0;
  const C={name:o.name||'Kaleun',emblem:o.emblem|0,portDays:0,rank:st.rank===undefined?1:st.rank,medal:0,patrols:0,boatPatrols:0,boatTons:0,tons:0,score:0,crew:0,
    type,number:0,flotilla:-1,base:-1,period,day,startDay:day,first:true,log:[],over:null,rnd:0,sunk:[]};
  C.number=boatNumber(rules,type,period,R);C.flotilla=flotilla(rules,-1,type,period,R);C.base=baseOf(rules,period,C.flotilla);C.port=C.base;C.rnd=R.state();return C;}   /* port: where the boat lies (SIMOUT +0xE, SUB_PORT order): her flotilla's base only when a career begins (PS.EXE 0x7D74) */
function boatNumber(rules,type,period,R){const L=[];for(const n of (rules.new_boat||{}).numbers||[])if(n.type===type&&n.from<=period)L.push(...n.list);return L.length?L[R()%L.length]:100+type;}
function flotilla(rules,old,type,period,R){const F=rules.flotillas||{},takes=(F.takes||[])[period]||[],cls=(rules.boat_class||[])[type];
  if(old>=0&&takes[old]===cls)return old;const L=[];takes.forEach((c,i)=>{if(c===cls)L.push(i);});return L.length?L[R()%L.length]:Math.max(0,old);}
function baseOf(rules,period,fl){const b=((rules.flotillas||{}).base||[])[period]||[];return b[fl]===undefined||b[fl]<0?0:b[fl];}
/* a newer boat: from the types after his own given out in this part of the war, by their weights (PS.EXE 0x7d81, which
   adds each weight onto the next as it goes: kept here) */
function newBoat(rules,type,period,R){const W=((rules.new_boat||{}).weights||[])[period]||[],c=[];let sum=0;
  for(let t=type+1;t<7;t++)if(W[t]>0){c.push([t,W[t]]);sum+=W[t];}if(!c.length)return -1;
  if(sum<100)for(const x of c)x[1]=Math.trunc(x[1]*100/sum)+1;const r=R()%100;
  for(let i=0;i<c.length;i++){if(r<c[i][1])return c[i][0];if(i+1<c.length)c[i+1][1]+=c[i][1];}return -1;}
function test(cond,v,R){if(cond.notable!==undefined)return v.notable===cond.notable;const r=cond.plus_rand?R():0;
  for(const [k,f] of [['career_tons_over','careerTons'],['career_score_over','careerScore'],['patrol_tons_over','patrolTons'],['patrol_score_over','patrolScore']])
    if(cond[k]!==undefined){const ok=v[f]>cond[k]+r;if(!ok)return false;if(cond.and_any)return cond.and_any.some(c=>test(c,v,R));return true;}
  return false;}
function endPatrol(rules,C,o){const R=throws(C.rnd||1),lines=[],S=rules.score||{},rep={lines,medal:-1,rank:-1,boat:-1};o=o||{};
  const sc=score(rules,o.sinkings),f=o.factor===undefined?100:o.factor;let ps=Math.trunc(sc.score*f/100);
  lines.push(['tonnage',C.tons,sc.merchants+sc.escorts+sc.warships,sc.tons]);C.tons+=sc.tons;C.boatTons+=sc.tons;
  ps=Math.trunc(ps*((S.period_percent||[])[C.period]||100)/100);if(o.lost)ps-=ps>>2;else if(o.early)ps-=ps>>3;   /* PS.EXE: sar 2, sar 3 */
  lines.push(['score',C.score,ps]);C.score+=ps;for(const s of o.sinkings||[])C.sunk.push(s);
  lines.push(['returned',!o.lost]);
  const days=o.days|0,F=rules.refit||{};const port=(F.days||14)+R()%(F.more||14)+(F.damage_half?Math.trunc((o.damage|0)/2):0);
  const end=C.day+days;lines.push(['ended',end,days]);C.day=end+port;rep.port=port;C.portDays=port;C.lastDamage=o.damage|0;   /* PS.EXE 0x6E37: the days in port (+0x37), read by the next orders (0x6271) */lines.push(['next',C.day]);
  const oldP=C.period;C.period=periodOf(rules,C.day);lines.push(['period',oldP,C.period]);
  if(C.period>=(rules.periods||[]).length){C.over='the war is over';rep.over=C.over;}
  const counts=ps>0||days>(F.counts_after_days||5)?1:0;
  /* a medal, one step from the one he holds */
  if(ps>0&&!C.over){const M=(rules.medals||[]).find(m=>m.from===C.medal);if(M&&!M.never){const v={careerTons:C.tons,careerScore:C.score,patrolTons:sc.tons,patrolScore:ps,notable:sc.notable};
      const any=M.any?M.any.some(c=>test(c,v,R)):true,all=M.all?M.all.every(c=>test(c,v,R)):true;if(any&&all)rep.medal=C.medal+1;}}
  lines.push(['medal',rep.medal]);
  C.patrols+=counts;lines.push(['patrols',C.patrols]);
  /* promotion: only home, with no medal this patrol */
  if(!o.lost&&!C.over&&rep.medal<0){for(const P of rules.promotions||[])if(C.rank===P.from&&C.medal>=P.least_medal){if(R()%P.patrols_rand+P.patrols<=C.patrols)rep.rank=P.to;break;}}
  lines.push(['rank',rep.rank]);if(rep.medal>=0)C.medal=rep.medal;if(rep.rank>=0)C.rank=rep.rank;
  if(o.lost){C.over='lost with the boat';rep.over=C.over;return rep;}
  if(!C.over){const NB=rules.new_boat||{};C.boatPatrols+=counts;let nb=-1;
    if(R()%(NB.patrols_rand||3)+(NB.patrols||2)<C.boatPatrols&&C.boatTons!==0)nb=newBoat(rules,C.type,C.period,R);
    const W=(NB.weights||[])[C.period]||[];if(nb<0&&W[C.type]<0)nb=newBoat(rules,C.type,C.period,R);
    if(nb<0&&W[C.type]<0)nb=((rules.start||{}).first_boat||[])[C.period]||C.type;
    if(nb>=0&&nb!==C.type){C.type=nb;C.number=boatNumber(rules,nb,C.period,R);C.boatPatrols=0;C.boatTons=0;C.crew=0;rep.boat=nb;}
    const K=rules.crew||{};if(C.crew===0&&C.boatPatrols>=(K.veteran||2))C.crew=1;else if(C.crew===1&&(C.boatPatrols>=(K.elite||4)||C.patrols>(K.elite_total||7)))C.crew=2;
    const of=C.flotilla,ob=C.base;C.flotilla=flotilla(rules,C.flotilla,C.type,C.period,R);C.base=baseOf(rules,C.period,C.flotilla);
    rep.flotilla=C.flotilla;rep.base=C.base;lines.push(['flotilla',of,C.flotilla],['base',ob,C.base]);}
  C.first=false;C.rnd=R.state();C.log.push({day:C.day,score:ps,tons:sc.tons,medal:rep.medal,rank:rep.rank,boat:rep.boat});
  return rep;}
function singleMedal(rules,s,lost){if(lost)s>>=1;for(const m of rules.single_medal||[])if(s>m.over)return m.medal;return -1;}
const api={create,factor,score,endPatrol,singleMedal,dayOf,date,periodOf,throws,newBoat,boatNumber,flotilla,baseOf};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAotdCareer=api;
})(typeof window!=='undefined'?window:globalThis);
