// Finds the Instant Battle points of Star Trail's creatures and heroes by trial fights (roa2/roa2instant.js).
//   node tools/roa2_points.js "<game folder>" [fights per round, 12000] [rounds, 4] [rules: original | upgraded]
// Random parties (1 to 6 heroes, levels 1 to 15, plain to fine gear; three in ten are the ready-made six) meet random creatures, the computer playing both
// sides with the real battle rules. The points are then solved so that a side's chance of winning depends on the two
// totals alone: chance = 1 / (1 + (foes / heroes) ^ steep). Each round's points choose closer matches for the next one;
// the last tenth of the fights is kept out of the solving, to check it. Only our own measured numbers are written:
// roa2/roa2points.js. Reads the player's own files; nothing of theirs is stored.
const fs=require('fs'),path=require('path'),os=require('os'),W=require('worker_threads'),R=path.join(__dirname,'../roa2/');
const A=require(R+'roa2.js'),B=require(R+'roa2battle.js'),K=require(R+'roa2combat.js'),C=require(R+'roa2chars.js'),SP=require(R+'roa2spells.js'),L=require(R+'roa2levels.js'),CAMP=require(R+'roa2camp.js'),I=require(R+'roa2instant.js'),CR=require(R+'roa2create.js');
function load(G,ruleName){const star=A.openDat(new Uint8Array(fs.readFileSync(path.join(G,'DATA/STAR.DAT')))),exe=new Uint8Array(fs.readFileSync(path.join(G,'STAR.EXE')));
  const rules=C.readRules(star);rules.kit=C.readKit(exe);const arms=K.readArms(exe,rules.items),nm=[];rules.monsters.forEach(m=>nm[m.id]=m.name);
  const book=SP.readSpells(exe,star),H=C.readHeroes(new Uint8Array(fs.readFileSync(path.join(G,'GAMES/CHARS1.DAT'))));H.forEach(h=>C.giveKit(h,rules));
  const fields=B.readScenarios(star),fights=B.readFights(star),P=K.RULE_PRESETS[ruleName],spellRules=SP.SPELL_PRESETS[ruleName]||SP.DEFAULT_SPELL_RULES;
  return {rules,arms,book,H,fields,M:K.readMonsters(star,nm),P,spellRules,tests:CAMP.readSkillTests(exe,rules.skills.map(x=>x.name)),grounds:I.grounds(fights,fields),
    ctx:{items:rules.items,weapons:arms.weapons,armour:arms.armour,ranged:arms.ranged,rules:P,standInWeapon:true}};}
// a hero of a level, with better gear the higher they are (or not)
// half of them the ready-made six, half freshly made heroes of any of the twelve classes
function hero(D,rng,who,at){let h;if(who!=null)h=JSON.parse(JSON.stringify(D.H[who]));else if(rng()<.5)h=JSON.parse(JSON.stringify(D.H[Math.floor(rng()*D.H.length)]));else{h=CR.makeHero(D.rules,1+Math.floor(rng()*12),{},{name:'Trial',female:rng()<.5,god:1,rng});if(!h.items||!h.items.length)C.giveKit(h,D.rules);h.level=1;}
  const level=at||1+Math.floor(Math.pow(rng(),1.3)*15);
  while(h.level<level){h.experience=L.forLevel(h.level+1);L.levelUp(h,L.defaultChoice(h),{rng,tests:D.tests});}
  const f=K.heroFighter(h,D.ctx),fine=who!=null&&rng()<.6?0:rng()*Math.min(1,.3+level/12);f.armour+=Math.floor(rng()*7*fine);f.damage={...f.damage,plus:f.damage.plus+Math.floor(rng()*5*fine)};
  if(f.missile)f.missile={...f.missile,damage:{...f.missile.damage,plus:f.missile.damage.plus+Math.floor(rng()*3*fine)}};
  f.magic=I.magicOf(f,D.book.spells,(u,s,hard)=>SP.chance(u,s,hard,D.spellRules.cast_bonus||0));f.items=[];return f;}
function trial(D,party,ids,rng){const q=D.grounds[Math.floor(rng()*D.grounds.length)].fight,f=I.setUp(q,D.fields[q.scenario],ids);
  const b=B.startBattle(f,D.fields[f.scenario],party.map(p=>({...p,items:[],damage:{...p.damage}})),D.M,{fight:K,rules:D.P,spellRules:D.spellRules,spellsModule:SP,spells:D.book.spells,
    monsterSpells:D.book.monster_spells&&D.book.monster_spells.length?{spells:D.book.monster_spells,lists:D.book.spell_lists}:null,items:D.rules.items,rng});
  while(!b.over)B.endTurn(b,true);return b.over==='party'?1:b.over==='monsters'?0:.5;}
const typical=I.typical;
if(!W.isMainThread){const {G,ruleName,n,points,w,seed}=W.workerData,D=load(G,ruleName),rng=K.seeded(seed),out=[],ids=Object.keys(points).map(Number);
  // every creature gets its turn as the first kind; numbers are chosen so that the sides look about even, give or take
  for(let i=0;i<n;i++){const size=1+Math.floor(rng()*6),at=1+Math.floor(rng()*16),party=rng()<.3?D.H.map((h,k)=>hero(D,rng,k,at)):Array.from({length:size},()=>hero(D,rng)),mine=I.partyPoints(party,w).all,lead=ids[(i*7+seed)%ids.length];
    const want=mine*Math.exp((rng()-.5)*1.1),out2=[lead];let sum=points[lead];const mix=rng()<.4?ids[Math.floor(rng()*ids.length)]:lead;
    while(out2.length<I.MOST){const id=rng()<.5?lead:mix;if(sum+points[id]>want*1.08)break;out2.push(id);sum+=points[id];}
    if(sum>mine*3)continue;out.push({p:party.map(f=>I.parts(f)),m:out2,y:trial(D,party,out2,rng)});}
  W.parentPort.postMessage(out);}
else (async()=>{const [G,n=12000,rounds=4,ruleName='original']=process.argv.slice(2),D=load(G,ruleName),M=D.M.filter(m=>m.life.count||m.life.plus);
  const SPELLS=[...I.CASTS,...I.HEALS].map(x=>x[0]);let w={base:-1.6,harm:.5,last:.5,far:0,team:.5,spells:Object.fromEntries(SPELLS.map(k=>[k,1]))},steep=3,points={},all=[];
  for(const m of M)points[m.id]=I.SCALE*I.worth(typical(m),w);
  // solving: gradient steps on the log likelihood; creatures lean a little on what their numbers suggest, spells hardly seen on a middling worth
  const BODY=['base','harm','last','far'];
  const solve=data=>{const ids=M.map(m=>m.id),lp={},pr={},ls={},adam={};for(const m of M){lp[m.id]=Math.log(points[m.id]/I.SCALE);pr[m.id]=I.parts(typical(m));}for(const k of SPELLS)ls[k]=Math.log(w.spells[k]);
    const th={...w,s:Math.log(steep)},of=q=>({base:1,harm:Math.log(q.harm),last:Math.log(q.last),far:q.far}),step=(k,g,get,set,lr)=>{const a=adam[k]||(adam[k]={m:0,v:0,t:0});a.t++;a.m=.9*a.m+.1*g;a.v=.999*a.v+.001*g*g;set(get()-lr*(a.m/(1-.9**a.t))/(Math.sqrt(a.v/(1-.999**a.t))+1e-8));};
    for(const d of data)d.x=d.x||d.p.map(of);
    for(let it=0;it<700;it++){const g={base:0,harm:0,last:0,far:0,team:0,s:0},gm={},gs={};for(const i of ids)gm[i]=0;for(const k of SPELLS)gs[k]=0;const sp=Math.exp(th.s);
      for(const d of data){let h=0,R=0,Q=0;const dh={base:0,harm:0,last:0,far:0},ds={},val=d.p.map((q,n)=>{const x=d.x[n],e=Math.exp(th.base+th.harm*x.harm+th.last*x.last+th.far*x.far);let v=e;for(const k in q.magic)v+=Math.exp(ls[k])*q.magic[k];if(I.behind(q))R+=v;else Q+=v;return e;}),all=R+Q,kR=1+th.team*Q*Q/(all*all),kQ=1+th.team*R*R/(all*all);h=all+th.team*R*Q/all;d.p.forEach((q,n)=>{const x=d.x[n],m=I.behind(q)?kR:kQ,e=m*val[n];for(const k of BODY)dh[k]+=e*x[k];for(const k in q.magic){const v=m*Math.exp(ls[k])*q.magic[k];ds[k]=(ds[k]||0)+v;}});
        let f=0;for(const i of d.m)f+=Math.exp(lp[i]);const x=Math.log(h/f),e=1/(1+Math.exp(-sp*x))-d.y;for(const k of BODY)g[k]+=e*sp*dh[k]/h;g.team+=e*sp*(R*Q/all)/h;for(const k in ds)gs[k]+=e*sp*ds[k]/h;g.s+=e*sp*x;for(const i of d.m)gm[i]-=e*sp*Math.exp(lp[i])/f;}
      const N=data.length,lr=it<400?.03:.008;for(const k of [...BODY,'team','s'])step(k,g[k]/N,()=>th[k],v=>th[k]=v,lr);for(const k of SPELLS)step('m'+k,(gs[k]+.5*(ls[k]+1.5))/N,()=>ls[k],v=>ls[k]=v,lr);
      for(const i of ids){const q=pr[i],guess=th.base+th.harm*Math.log(q.harm)+th.last*Math.log(q.last);step(i,(gm[i]+.6*(lp[i]-guess))/N,()=>lp[i],v=>lp[i]=v,lr);}}
    w={base:th.base,harm:th.harm,last:th.last,far:th.far,team:Math.max(0,th.team),spells:Object.fromEntries(SPELLS.map(k=>[k,Math.exp(ls[k])]))};steep=Math.exp(th.s);for(const i of ids)points[i]=I.SCALE*Math.exp(lp[i]);};
  const worthOf=d=>{const x=I.side(d.p,w);return x.sum+x.bonus;};
  const table=(data,name,key)=>{const o={};for(const d of data){const h=worthOf(d),f=I.total(d.m.map(i=>points[i]/I.SCALE)),k=key(d,I.chance(h,f,steep));if(k==null)continue;const x=o[k]||(o[k]=[0,0,0]);x[0]++;x[1]+=I.chance(h,f,steep);x[2]+=d.y;}
    console.log('  '+name+': '+Object.entries(o).filter(([k,x])=>x[0]>15).map(([k,x])=>k+' '+Math.round(100*x[1]/x[0])+'/'+Math.round(100*x[2]/x[0])).join('  '));};
  const say=(data,name)=>{let ll=0;for(const d of data){const c=I.chance(worthOf(d),I.total(d.m.map(i=>points[i]/I.SCALE)),steep);ll-=Math.log(Math.max(1e-6,d.y>.5?c:1-c));}
    console.log(name,data.length,'fights, loss',(ll/data.length).toFixed(3),'steep',steep.toFixed(2),JSON.stringify(w,(k,v)=>typeof v==='number'?+v.toFixed(3):v));
    console.log('  every pair is said / won, in percent');table(data,'chance',(d,c)=>'#'+Math.min(8,Math.floor(c*9)));table(data,'heroes',d=>'n'+d.p.length);table(data,'creatures',d=>'n'+(d.m.length>8?'9+':d.m.length));table(data,'behind the front',d=>'n'+d.p.filter(I.behind).length+' of '+d.p.length);};
  for(let r=0;r<rounds;r++){const cores=os.cpus().length,parts=await Promise.all(Array.from({length:cores},(_,k)=>new Promise((ok,no)=>{const x=new W.Worker(__filename,{workerData:{G,ruleName,n:Math.ceil(n/cores),points,w,seed:1000*r+k+1}});x.on('message',ok);x.on('error',no);})));
    const got=[].concat(...parts);all=(r<2?[]:all).concat(got);const cut=Math.floor(all.length*.9),mixed=all.map((d,i)=>[(i*7919)%all.length,d]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);solve(mixed.slice(0,cut));say(mixed.slice(cut),'round '+(r+1)+', kept out:');
    const orc=points[2];w.base-=Math.log(orc/I.SCALE);for(const k in w.spells)w.spells[k]*=I.SCALE/orc;for(const i in points)points[i]*=I.SCALE/orc;}
  if(process.env.DATA)fs.writeFileSync(process.env.DATA,JSON.stringify(all));
  console.log(JSON.stringify({steep:+steep.toFixed(3),hero:JSON.parse(JSON.stringify(w,(k,v)=>typeof v==='number'?+v.toFixed(4):v)),points:Object.fromEntries(Object.entries(points).map(([i,v])=>[i,Math.max(1,Math.round(v))]))}));})();
