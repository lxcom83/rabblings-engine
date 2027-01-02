/* Rabblings engine: MechWarrior 2, a pilot's career: who flies what, what a mission is worth, how a warrior rises.
   Our own code; the numbers are in rulesets/mechwarrior2/shell.yaml. No drawing here, so the tests can use it.
     const C = MWCAREER.create(SHELL, MISSIONS)
     C.pilot(name, clan, rnd) -> a new pilot;  C.next(pilot) -> the mission before him, or null when he has won them all
     C.files({star, foes, ...}) -> name => the world file holding that star, for MWWORLD.load
     C.score(facts) -> {lines, mission, honor, clean};  C.settle(pilot, mission, facts) -> what changed */
(function(root){
'use strict';
const RANK={0:'Default',1:'Primary',2:'Secondary',4:'Tertiary',8:'Return'};
function create(SHELL,MISSIONS){
  const H=SHELL.honor,lists=clan=>{const c=SHELL.clans.find(q=>q.id===clan);return c&&c.lists||[clan];},own=clan=>MISSIONS.filter(m=>lists(clan).includes(m.list));
  const pilot=(name,clan,rnd)=>({name:String(name).replace(/[^ -~]/g,'').trim().slice(0,14),clan,mission:0,rank:0,honor:H.start[0]+Math.floor((rnd||Math.random)()*(H.start[1]-H.start[0]+1)),kills:0,hits:0,shots:0,...(SHELL.line?{lost:0}:{})});
  /* a pilot out of a save: nothing in it is trusted */
  const mend=p=>{if(!p||typeof p!=='object'||typeof p.name!=='string'||!SHELL.clans.some(c=>c.id===p.clan))return null;const q=pilot(p.name,p.clan,()=>0);if(!q.name)return null;for(const k of ['mission','rank','kills','hits','shots','honor',...(SHELL.line?['lost']:[])])q[k]=Number.isFinite(p[k])?Math.max(0,Math.floor(p[k])):q[k];q.rank=Math.min(SHELL.khan,q.rank);q.mission=Math.min(own(q.clan).length,q.mission);
    /* the room he stands in, and the mechs he takes with him (the expansion) */if((SHELL.rooms||[]).some(r=>r.id===p.room))q.room=p.room;if(SHELL.rooms&&Array.isArray(p.star)){const s=p.star.filter(x=>x&&/^[A-Z]{3}\d\d(STD|USR)$/.test(x.design)&&typeof x.file==='string').slice(0,3).map(x=>({design:x.design,file:x.file.slice(0,12)}));if(s.length)q.star=s;}return q;};
  /* a pilot out of a line of them carries his number behind the name (game: Ghost Bear's Legacy) */
  const called=p=>p.lost>0?p.name+' '+String(p.lost).padStart(2,'0'):p.name;
  const next=p=>own(p.clan)[p.mission]||null,old=p=>own(p.clan).slice(0,p.mission);
  /* one star as a world file: the first of it leads; the player leads his own */
  function star(no,list,ai){return list.map((m,i)=>({tag:'GPS',v:{mek:-1,chassis:String(m.file).toUpperCase(),star:no,leader:i===0?1:0,control:no===0&&i===0?0:2,ai:[...(ai||[]),0,0,0,0,0,0,0,0].slice(0,8),chassisName:m.file,mekName:m.design,pilot:m.pilot||'',name:'',own:m.bytes||null}}));}
  const wave=(skill,level,no)=>{const S=SHELL.skill,i=skill-S.below+(level===0?S.easy:level===2?-S.hard:0)-(no-1);return S.pilots[Math.max(0,Math.min(S.pilots.length-1,i))];};
  /* o: star and foes, lists of {design, file, pilot, bytes}; skill, level; mine and theirs, clans for the emblems; emblem(name) -> its picture's number */
  function files(o){const E=SHELL.emblems;return n=>{n=String(n).toUpperCase();if(n==='USERSTAR'&&o.star)return star(0,o.star);
      const w=/^EN0([1-9])STAR$/.exec(n);if(w&&o.foes)return +w[1]<=SHELL.star.waves?star(+w[1],o.waves?o.waves[+w[1]-1]||[]:o.foes,wave(o.skill||0,o.level,+w[1])):[];
      if(n==='INSTMAP1'&&o.emblem&&o.mine){const out=[];for(const [clan,tex] of [[o.mine,E.mine],[o.theirs,E.theirs]]){const id=o.emblem(E.names[clan]||'');if(id!=null)out.push({tag:'BMPJ',v:{id,name:''}},{tag:'BMID',v:{tex}});}for(const [tex,n] of E.paint||[]){const id=o.emblem(n);if(id!=null)out.push({tag:'BMPJ',v:{id,name:''}},{tag:'BMID',v:{tex:+tex}});}return out.length?out:null;}
      return null;};}
  /* the mechs a mission hands out, from its briefing file: {star, bench, foes, skill, tons, most}. `star` flies unless he says otherwise,
     `most` is how many he may take, and `bench` the mechs his mates would bring (game) */
  function muster(brief,LAB,name){const file=d=>(LAB.chassis.find(c=>c.code===String(d).slice(0,3).toUpperCase())||{file:''}).file,line=(d,names)=>d.map((x,i)=>({design:String(x).toUpperCase(),file:file(x),pilot:names[i]||''})).filter(x=>x.file);
    const a=brief.stars[0],b=brief.stars[1],S=SHELL.star;if(!a)return null;const open=!line(a.designs.slice(0,1),['']).length&&!!S.own;   /* `open`: it names no mech, he brings his own (game: Ghost Bear's Legacy) */
    return {open,star:line(open?[S.own]:a.designs.slice(0,a.most),[name||'',...S.friends]),foes:b?line(b.designs.slice(0,b.most),S.foes):[],skill:b?b.skill:0,bench:line(a.designs,[name||'',...S.friends]),tons:a.tons,most:Math.max(a.most,a.given),about:brief.about,planet:brief.planet};}
  /* facts: won, level, altered, cool (no heat tracking), orders [{rank, state: 'done' | 'failed' | ''}], mates, mechs, vehicles (all the star's),
     mass, most (tons), hits, shots, kills */
  function score(f){const n=(r,s)=>f.orders.filter(o=>o.rank===r&&(!s||o.state===s)).length,lines=[],add=(name,count,points)=>{lines.push({name,count,points});return points;};
    const failed=!f.won||n(1,'failed')>0;let t=0;t+=add('Mission Completion','',failed?0:H.done);const s=n(2,'done'),r=n(4,'done');t+=add('Secondary Objective Completed',s,s*H.secondary);t+=add('Tertiary Objective Completed',r,r*H.tertiary);
    t+=add('Friendly deaths',f.mates,f.won?f.mates*H.mate:0);t+=add('Enemy Mechs Destroyed',f.mechs,f.mechs*H.mech);t+=add('Enemy Vehicles Destroyed',f.vehicles,f.vehicles*H.vehicle);
    const spare=Math.max(0,Math.floor(f.most-f.mass));t+=add('Star Underweight Bonus',spare,spare*H.underweight);const aim=f.shots?f.hits/f.shots:0;t+=add('Hit Percentage',(aim*100).toFixed(1),aim>=H.aim_share?H.aim:0);
    const k=H.difficulty[f.level]||1,clean=!f.altered;let honor=Math.trunc(t*k);const why=!f.won?'Mission failed: no honor acquired':f.altered?'No career advancement with altered reality enabled':f.cool?'The Keshik deems it dishonorable to alter heat tracking':'';if(why)honor=0;
    return {lines,sum:t,times:k,honor,clean,why,won:f.won,done:!failed};}
  /* the table of results as the original sets it: rows of [place, words, 1 = that is its right edge, 2 = its middle]. `tabs` are the places of
     the three columns after the first; places count from the left edge of the table (game) */
  const DIRECT=216,TOTAL=252,EDGE=350,LEVELS=['EASY','MEDIUM','HARD'],clock=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(Math.floor(s%60)).padStart(2,'0');
  function sheet(f,q,o){const T=SHELL.results,[type,goal,status]=T.columns,out=[[[0,'Time'],[type,'Type'],[goal,'Objective'],[status,'Status']]],gap=()=>{if(T.airy)out.push([]);},H=SHELL.honor;gap();
    /* what was settled comes first, by the clock; what was not stands behind it, last one first (game) */
    const L=f.orders.filter(x=>x.shown),ended=L.filter(x=>x.at>=0).sort((a,b)=>a.at-b.at),open=L.filter(x=>!(x.at>=0)).reverse();
    for(const x of [...ended,...open])out.push([[0,x.at>=0?clock(x.at):'DNF'],[type,RANK[x.rank]?RANK[x.rank]+(T.kind||''):'Unknown'],[goal,String(x.text).replace(/ +/g,' ')]/* a run of blanks counts as one (game) */,[status,x.state==='done'?'Successful':'Failed']]);
    const n=r=>f.orders.filter(x=>x.rank===r&&x.state==='done').length,row=(name,a,b,points)=>out.push([[0,name+':'],...(a===''?[]:[[DIRECT,a]]),...(b===''?[]:[[TOTAL,b]]),[EDGE,String(points),1]]);
    gap();row('Mission Completion','','',q.done?H.done:0);if(n(2))row('Secondary Objective Completed',n(2),'(x'+H.secondary+')',n(2)*H.secondary);if(n(4))row('Tertiary Objective Completed',n(4),'(x'+H.tertiary+')',n(4)*H.tertiary);
    if(f.mates&&q.won)row(T.friends,f.mates,'(x'+H.mate+')',f.mates*H.mate);out.push([[DIRECT,'direct'],[TOTAL,'total']]);row('Enemy Mechs Destroyed',f.ownMechs||0,f.mechs,f.mechs*H.mech);row('Enemy Vehicles Destroyed',f.ownVehicles||0,f.vehicles,f.vehicles*H.vehicle);
    const spare=Math.max(0,Math.floor(f.most-f.mass)),aim=f.shots?f.hits/f.shots:0;if(spare)row('Star Underweight Bonus',H.underweight,'(x'+spare+' tons)',spare*H.underweight);if(aim<=1)row('Hit Percentage',(aim*100).toFixed(1),'',aim>=H.aim_share?H.aim:0);
    const mid=t=>out.push([[T.width/2,t,2]]);
    if(f.cool){gap();mid('The Keshik deems it Dishonorable to Alter Heat Tracking');}else if(q.won){gap();row('Mission Honor','','',q.sum);out.push([[0,'Difficulty Multiplier:'],[T.level||108,'('+LEVELS[f.level]+' = '+q.times.toFixed(1)+')'],[EDGE,String(Math.trunc(q.sum*q.times)-q.sum),1]]);}
    if(f.altered){gap();mid('No Career Advancement with Altered Reality Enabled');}if(!q.won&&!f.left){/* not when he broke it off himself (game) */out.push([]);mid('Mission Failed:  NO HONOR ACQUIRED');}
    if(o!=null){gap();out.push([[0,'Career Honor:'],[EDGE,String(o),1]]);}return out;}
  /* what the debriefing does to a pilot's record. Only the mission he stands before moves him on; an old one flown again earns nothing (game) */
  /* some trials are passed by one kill, or simply by flying them (game: Ghost Bear's Legacy) */
  const passed=(m,f)=>f.won||m.win==='always'||(m.win==='kill'&&f.mechs+f.vehicles>0);
  function settle(p,m,f0){const f=passed(m,f0)===f0.won?f0:{...f0,won:true},q=score(f),here=next(p),mine=!!here&&here.id===m.id;q.rankWas=p.rank;q.khan=false;if(!mine)return q;p.kills+=f.kills;p.hits+=f.hits;p.shots+=f.shots;q.won=f.won;if(!f.won&&SHELL.line){p.lost++;q.fell=true;}if(!f.won||f.altered)return q;
    p.honor=Math.max(0,p.honor+q.honor);p.mission++;q.moved=true;/* who ever lost one is not asked to the last trials (game) */if(SHELL.line&&p.lost>0&&(next(p)||{}).list===SHELL.line.blood)p.mission=own(p.clan).length;if(m.trial&&!f.cool){p.rank=Math.min(SHELL.khan,p.rank+f.orders.filter(o=>o.rank&&o.state==='done').length);q.khan=!SHELL.line&&p.rank===SHELL.khan&&q.rankWas<SHELL.khan;}return q;}
  /* the hall of honor: best first */
  const hall=list=>[...list].sort((a,b)=>b.honor-a.honor);
  return {pilot,mend,called,passed,next,old,own,star,wave,files,muster,score,sheet,settle,hall,RANK};}
const api={create,RANK};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.MWCAREER=api;
})(typeof window!=='undefined'?window:globalThis);
