// Plays trial fights for the Instant Battle's points (roa2/roa2instant.js): random armies of heroes (levels 1 to 20, all
// twelve classes, plain to fine gear) and creatures on both sides, about evenly matched by the points we have, the computer
// playing both with the real battle rules. tools/roa2_points.py then solves the points from them.
//   node tools/roa2_trials.js "<game folder>" <fights> <rules: original | upgraded> <out.json> [seed] [spread, .5]
// Reads the player's own files. Only our own measurements are written (each fighter's numbers in short, and who won).
const fs=require('fs'),path=require('path'),os=require('os'),W=require('worker_threads'),DIR=path.join(__dirname,'../roa2/');
const [A,B,K,C,SP,L,CAMP,I,CR,PT]=['','battle','combat','chars','spells','levels','camp','instant','create','points'].map(n=>require(DIR+'roa2'+n+'.js'));
function load(G,ruleName){const star=A.openDat(new Uint8Array(fs.readFileSync(path.join(G,'DATA/STAR.DAT')))),exe=new Uint8Array(fs.readFileSync(path.join(G,'STAR.EXE')));
  const rules=C.readRules(star);rules.kit=C.readKit(exe);const arms=K.readArms(exe,rules.items),nm=[];rules.monsters.forEach(m=>nm[m.id]=m.name);
  const book=SP.readSpells(exe,star),ready=C.readHeroes(new Uint8Array(fs.readFileSync(path.join(G,'GAMES/CHARS1.DAT'))));ready.forEach(h=>C.giveKit(h,rules));
  const fields=B.readScenarios(star),fights=B.readFights(star),preset=K.RULE_PRESETS[ruleName],spellRules=SP.SPELL_PRESETS[ruleName]||SP.DEFAULT_SPELL_RULES,monsters=K.readMonsters(star,nm);
  return {rules,book,ready,monsters,spellRules,tests:CAMP.readSkillTests(exe,rules.skills.map(x=>x.name)),grounds:I.grounds(fights,fields),
    ctx:{items:rules.items,weapons:arms.weapons,armour:arms.armour,ranged:arms.ranged,rules:preset,standInWeapon:true},
    kit:{fight:K,monsters,fields,rules:preset,options:{spellRules,spellsModule:SP,spells:book.spells,monsterSpells:{spells:book.monster_spells,lists:book.spell_lists},items:rules.items}}};}
const copy=x=>JSON.parse(JSON.stringify(x));
if(!W.isMainThread){const {G,seed,n,ruleName,spread}=W.workerData,D=load(G,ruleName),M=D.monsters,rng=K.seeded(seed),P=PT[ruleName==='original'?'original':'rabblings'],any=l=>l[Math.floor(rng()*l.length)];
  const ids=M.filter(m=>m.life.count||m.life.plus).map(m=>m.id),member=x=>typeof x==='number'?I.creatureMember(M[x-1],P.points[x]):I.heroMember(x,P.hero),worth=x=>{const m=member(x);return m.v+m.help;},score=l=>I.armyPoints(l.map(member),P.hero).all;
  // who: one of the ready-made six; otherwise one of those or a freshly made hero of any class
  const hero=(who,at,kind)=>{let h;if(who)h=copy(who);else if(!kind&&rng()<.35)h=copy(any(D.ready));else{h=CR.makeHero(D.rules,kind||1+Math.floor(rng()*12),{},{name:'Trial',female:rng()<.5,god:1,rng});if(!h.items||!h.items.length)C.giveKit(h,D.rules);h.level=1;}
    const level=at||1+Math.floor(rng()*20);while(h.level<level){h.experience=L.forLevel(h.level+1);L.levelUp(h,L.defaultChoice(h),{rng,tests:D.tests});}h.life=h.lifeMax;h.astral=h.astralMax;
    const f=K.heroFighter(h,D.ctx);if(rng()<(who?.3:.5)){const fine=rng();f.armour+=Math.floor(rng()*8*fine);f.damage={...f.damage,plus:f.damage.plus+Math.floor(rng()*6*fine)};}
    f.magic=I.magicOf(f,D.book.spells,(u,s,hard)=>SP.chance(u,s,hard,D.spellRules.cast_bonus||0));f.items=[];return f;};
  // heroes of one class and level only: this shows what a class can and cannot do by itself
  const alike=want=>{const c=1+Math.floor(rng()*12),at=1+Math.floor(rng()*20),out=[],most=want?12:1+Math.floor(rng()*6);while(out.length<most){out.push(hero(null,at,c));if(want&&score(out)>want*.93)break;}return out;};
  // a party of the six at one level, or heroes, or creatures of a few kinds, or both; worth about `want` when given
  const army=want=>{const t=rng();if(rng()<.3)return alike(want);if(t<.15){const at=1+Math.floor(rng()*20);return D.ready.map(h=>hero(h,at));}
    const out=[],creatures=t<.3?0:t<.85?1:.6,kinds=[];for(let k=1+Math.floor(rng()*3);k;k--){const id=any(ids);if(P.points[id]<4000||rng()<.4)kinds.push(id);}
    let sum=0;const most=want?I.MOST:1+Math.floor(rng()*9);while(out.length<most){const x=rng()<creatures&&kinds.length?any(kinds):hero(null),v=worth(x);if(want&&out.length&&sum+v>want*1.1)break;out.push(x);sum+=v;if(want&&sum>want*.93)break;}return out;};
  const short=x=>{if(typeof x==='number')return x;const p=I.parts(x);return [+p.harm.toFixed(3),+p.hard.toFixed(3),+p.last.toFixed(3),p.far,p.magic,p.level,p.attack,p.parry,p.armour,p.life,+p.damage.toFixed(1)];};
  const out=[];while(out.length<n){const one=army(0),two=army(one.reduce((s,x)=>s+worth(x),0)*Math.exp((rng()-.5)*spread)),[a,b]=rng()<.5?[one,two]:[two,one],q=score(a)/score(b);if(q>1+spread||q<1/(1+spread))continue;
    let y=null;for(let k=0;k<20&&y==null;k++)y=I.trial(D.kit,a,b,any(D.grounds).fight,rng);if(y!=null)out.push([y,a.map(short),b.map(short)]);}
  W.parentPort.postMessage({fights:out,behind:M.filter(m=>I.creatureBehind(m)).map(m=>m.id)});}
else{const [G,n=20000,ruleName='original',file='trials.json',seed=1,spread=.5]=process.argv.slice(2),cores=os.cpus().length;
  Promise.all(Array.from({length:cores},(_,k)=>new Promise((ok,no)=>{const w=new W.Worker(__filename,{workerData:{G,seed:+seed*100+k+1,n:Math.ceil(n/cores),ruleName,spread:+spread}});w.on('message',ok);w.on('error',no);}))).then(r=>{const fights=[].concat(...r.map(x=>x.fights));
    fs.writeFileSync(file,JSON.stringify({rules:ruleName,behind:r[0].behind,fights}));console.log(file+':',fights.length,'fights; the first side won',(100*fights.reduce((a,f)=>a+f[0],0)/fights.length).toFixed(1)+'% (50 is fair)');});}
