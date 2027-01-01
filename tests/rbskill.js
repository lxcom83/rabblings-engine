/* Red Baron 3D: how good the computer's pilots are (redbaron/rbskill.js) and its ruleset (rulesets/redbaron/skill.yaml).
     node tests/rbskill.js [the game's Data folder]
   1. The rules on a stand-in ruleset of made-up figures: the sums are the program's, whatever the figures.
   2. The real ruleset: its shape, and that it plays (a mod laid over it the standard way, entry by id).
   3. The fight: the skills reach flight/fight.js (pull, panic, giving up a far enemy).
   4. With the Data folder: the ruleset's figures compared with the player's own Baron.exe beside it. This file holds
      the places (addresses and the instruction bytes there), never the figures. */
global.window=global;global.THREE=require('../lib/three/three.min.js');
const fs=require('fs'),path=require('path'),K=require('../redbaron/rbskill.js'),Y=require('../mod/yaml.js'),RR=require('../redbaron/rbrules.js'),Mods=require('../mod/mods.js'),Mi=require('../redbaron/rbmission.js');
let n=0,bad=0;const check=(ok,what)=>{n++;if(!ok){bad++;console.log('FAIL  '+what);}else if(process.argv.includes('-v'))console.log('ok    '+what);};
const seq=list=>{let i=0;return ()=>list[i++%list.length];};
const near=(a,b,e)=>Math.abs(a-b)<=(e||1e-9);
/* ----- 1. made-up figures ----- */
const FAKE={levels:[{id:'a',level:0},{id:'b',level:1},{id:'c',level:2}],
  generic:{floor_base:.1,floor_step:.2,floor_most:.45,ceiling_base:.3,ceiling_step:.25},
  enemy_ai:{bonus_easy:.05,bonus_hard:.25,settings:{low:0,high:1}},aces:{file_scale:.001},
  skills:[{id:'sight',file:0},{id:'strength',file:1},{id:'handling',file:2},{id:'courage',file:4},{id:'tactics',file:3},{id:'nerve'}],
  fight:{pull:['strength','handling','nerve'],panic:{chance:.5,under_fire:3,base:1,spread:2,fear_base:4,fear_slider:8,time:16},persist:{after_seconds:7,range_base:100,range_tactics:50},ours_mean:['sight','tactics']}};
check(K.check(FAKE).length===0,'the stand-in ruleset passes its own check '+K.check(FAKE));
check(K.check({levels:[]}).length>3&&K.check(null).length===1,'a ruleset missing its parts is said so, part by part');
check(K.level(FAKE,'b')===1&&K.level(FAKE,7)===2&&K.level(FAKE,'none')===null,'a level by id, a number held to the levels, an unknown one null');
check(K.level(FAKE,'random',()=>0)===0&&K.level(FAKE,'random',()=>.99)===2&&K.level(FAKE,'random',()=>.5)===1,'Random: one of the levels at even odds');
check(near(K.bonus(FAKE,0),.05)&&near(K.bonus(FAKE,1),.25)&&near(K.bonus(FAKE,.5),.15),'the Enemy AI bonus runs from its easy figure to its hard one with the slider');
check(K.slider(FAKE,'high')===1&&K.slider(FAKE,.3)===.3&&K.slider(FAKE,9)===1,'the slider from a setting\'s name, or a number held to 0..1');
{const g=K.generic(FAKE,1,0,()=>0),h=K.generic(FAKE,1,0,()=>1);   /* floor .1+.2+.05=.35, ceiling .3+.25+.05=.6 */
 check(Object.keys(g).length===6&&Object.values(g).every(v=>near(v,.35))&&Object.values(h).every(v=>near(v,.6)),'a generic pilot: every skill between his level\'s floor and ceiling, the bonus in both');
 const top=K.generic(FAKE,2,1,()=>0);check(Object.values(top).every(v=>near(v,.45)),'the floor is held to its most');
 const c=K.generic(FAKE,2,1,()=>1);check(Object.values(c).every(v=>near(v,1)),'the ceiling is held to 1');}
{const a=K.ace(FAKE,[100,200,300,400,900],0);check(near(a.sight,.15)&&near(a.strength,.25)&&near(a.handling,.35)&&near(a.tactics,.45)&&near(a.courage,.95)&&near(a.nerve,.95),'an ace: his file\'s figures scaled, in the program\'s order, the bonus added; his nerve is his courage');
 check(near(K.ace(FAKE,[2000,0,0,0,0],1).sight,1),'an ace\'s skill is held to 1');}
{const sk={sight:.2,strength:.5,handling:.8,courage:.4,tactics:.6,nerve:.5},F=K.fight(FAKE,sk,.25,()=>.5);
 check(near(F.skill,.4)&&near(F.skills.pull,.2)&&near(F.skills.lead,.4),'the fight: the pull is strength x handling x nerve, the rest our mean');
 check(near(F.panic.chance(false),.125*.5)&&near(F.panic.chance(true),.125*.5*3),'panic: (1 - nerve) cubed times its chance, more under fire');
 check(near(F.panic.time(false),1+.5*2+16*.75)&&near(F.panic.time(true),1+.5*(2+4+8*.75)+16*.75),'how long a panic lasts, by the slider and whether he is under fire');
 check(F.persist.after===7&&near(F.persist.range,130),'he gives up a far enemy after a while, the farther the more tactics he has');}
/* ----- 2. the real ruleset ----- */
const REAL=fs.readFileSync(path.join(__dirname,'../rulesets/redbaron/skill.yaml'),'utf8'),real=Y.parse(REAL);
check(real.format==='rabblings-ruleset'&&real.game==='redbaron'&&Number.isInteger(real.version)&&real.version>=1&&K.check(real).length===0,'rulesets/redbaron/skill.yaml says what it is, carries a version and passes the check '+K.check(real));
check(real.levels.length===5&&real.levels.map(l=>l.level).join()==='0,1,2,3,4','five levels, the lowest 0');
check(RR.FILES.includes('skill.yaml'),'the page reads skill.yaml with the career');
{const CAREER=fs.readFileSync(path.join(__dirname,'../rulesets/redbaron/career.yaml'),'utf8');
 const out=RR.read({'career.yaml':CAREER,'skill.yaml':REAL},[]);check(out.rules['skill.yaml']&&out.rules['skill.yaml'].generic.floor_step===real.generic.floor_step,'the ruleset reader reads it');
 const out2=RR.read({'career.yaml':CAREER},[]);check(out2.rules['skill.yaml']==null&&out2.rules['career.yaml'],'without skill.yaml the career still reads (the fight keeps its own figure)');
 const src=(p,t)=>{const b=Buffer.from(t);return {path:p,size:b.length,read:async()=>new Uint8Array(b)};};
 (async()=>{const L=await Mods.load([src('MODS/tough~1/metadata.yaml','id: "tough"\nname: "Tough"\nversion: 1\n'),src('MODS/tough~1/skill.yaml','enemy_ai:\n  bonus_easy: 0.3\nlevels:\n  - id: "novice"\n    delete: true\n')],{files:RR.FILES,yaml:Y});
   const o=RR.read({'career.yaml':CAREER,'skill.yaml':REAL},L.mods),r=o.rules['skill.yaml'];
   check(r.enemy_ai.bonus_easy===.3&&r.enemy_ai.bonus_hard===real.enemy_ai.bonus_hard&&r.levels.length===4&&!r.levels.some(l=>l.id==='novice'),'a mod lays over skill.yaml entry by id: one figure changed, one level taken out, the rest the game\'s');
   const B=await Mods.load([src('MODS/bad~1/skill.yaml','generic: 3\n')],{files:RR.FILES,yaml:Y});const o2=RR.read({'career.yaml':CAREER,'skill.yaml':REAL},B.mods);
   check(o2.rules['skill.yaml'].generic.floor_step===real.generic.floor_step&&o2.report.some(x=>/skill\.yaml unplayable/.test(x)),'a mod that leaves it unplayable is left off, and said');
   fightTests();})();}
/* ----- 3. the fight ----- */
function fightTests(){const Fi=require('../flight/fight.js'),FL=require('./flight.js'),PL=FL.PL;
 /* the mission's crew: a generic pilot at a level, an ace from his file */
 {const c=Mi.crew({skillRules:real,slider:.5},{level:4},()=>.5),d=Mi.crew({skillRules:real,slider:.5},{level:0},()=>.5);
  check(c&&d&&c.skill>d.skill&&c.skills.pull>d.skills.pull&&c.panic.chance(false)<d.panic.chance(false)&&c.persist.range>d.persist.range,'an elite pilot leads, pulls and holds his nerve better than a novice, and follows farther');
  check(Mi.crew({},{level:2})===null,'without the rules the mission keeps its one figure');
  const a=Mi.crew({skillRules:real,slider:0},{ace:{skills:[90000,90000,90000,90000,90000]}},()=>.5),b=Mi.crew({skillRules:real,slider:1},{ace:{skills:[90000,90000,90000,90000,90000]}},()=>.5);
  check(a.skill<b.skill&&b.pilotSkills.sight===1,'the Enemy AI setting raises an ace too, held to 1');}
 /* panic reaches the shared fight: a pilot of no nerve breaks away even with nobody behind him */
 {const scene={add(){},remove(){}};const run=(panic,persist)=>{const f=Fi.create(THREE,scene,{heightAt:()=>0});const a=PL.plane(null),b=PL.plane(null);
    a.pos=new THREE.Vector3(0,900,0);b.pos=new THREE.Vector3(0,900,-900);a.quat=new THREE.Quaternion();b.quat=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI);
    const A=f.addPlane(a,{side:'x'});A.ownStep=true;const B=f.addPlane(b,{side:'y',ai:true,skill:.5,panic,persist});
    let broke=0;for(let i=0;i<60*20;i++){a.step(1/60,{pitch:0,roll:0,yaw:0,throttle:.6},()=>0);f.step(1/60,false,{pitch:0,roll:0,yaw:0,throttle:.6});if(B.mind.mode==='break')broke++;}return {B,broke};};
  const calm=run(null,null),scared=run({chance:()=>1,time:()=>3},null);
  check(calm.broke===0&&scared.broke>60*5&&scared.B.mind.panicked>0,'a panic of the game\'s rules makes the fight\'s pilot break away ('+scared.B.mind.panicked+' times), a calm one does not');
  const gave=run(null,{after:2,range:100});check(gave.B.mind.quit,'a pilot who has chased a far enemy too long gives him up');}
 exeTests();}
/* ----- 4. the player's own program ----- */
function exeTests(){const dir=process.argv.slice(2).find(a=>!a.startsWith('-'))||process.env.RB3D_DATA,exe=dir&&[path.join(dir,'..','Baron.exe'),path.join(dir,'Baron.exe')].find(p=>fs.existsSync(p));
 if(!dir)console.log('(no game folder given: the ruleset was not compared with the program)');
 else if(!exe)console.log('(no Baron.exe beside the Data folder: the ruleset was not compared with the program)');
 else{const b=new Uint8Array(fs.readFileSync(exe)),v=new DataView(b.buffer,b.byteOffset,b.byteLength),pe=v.getUint32(0x3c,true),cnt=v.getUint16(pe+6,true),first=pe+24+v.getUint16(pe+20,true),base=v.getUint32(pe+52,true),secs=[];
  for(let i=0;i<cnt;i++){const o=first+40*i;secs.push([v.getUint32(o+12,true),v.getUint32(o+16,true),v.getUint32(o+20,true)]);}
  const at=va=>{const r=va-base;for(const [rva,size,raw] of secs)if(r>=rva&&r<rva+size)return raw+r-rva;return -1;};
  const f32=va=>v.getFloat32(at(va),true),G=real.generic,E=real.enemy_ai,P=real.fight.panic,Q=real.fight.persist,FT=0.3048;   /* feet to metres (plain physics) */
  const cent=0x56ae98,mil=0x56ae9c,p8=[0x6a],p32=[0x68],cmpEax=[0x3d],pushEbx=[0x53];
  /* [address, the instruction's bytes, how to read what follows, our figure, what it is]; 'scaled' reads the push's figure times a scale held elsewhere */
  const PLACES=[[0x56a9f0,[],'f32',()=>G.floor_base,'generic.floor_base'],[0x56a9ec,[],'f32',()=>G.floor_step,'generic.floor_step'],[0x56a9f4,[],'f32',()=>G.floor_most,'generic.floor_most'],
   [0x56a9fc,[],'f32',()=>G.ceiling_base,'generic.ceiling_base'],[0x56a9f8,[],'f32',()=>G.ceiling_step,'generic.ceiling_step'],[0x56aa80,[],'f32',()=>real.aces.file_scale,'aces.file_scale'],
   [0x4fb2ba,pushEbx,'zero',()=>E.bonus_easy,'enemy_ai.bonus_easy'],[0x4fb2e1,p8,'i8',()=>E.bonus_hard,'enemy_ai.bonus_hard',cent],[0x4fb273,p32,'i32',()=>E.g_easy,'enemy_ai.g_easy',cent],[0x4fb293,p8,'i8',()=>E.g_hard,'enemy_ai.g_hard',cent],
   [0x4fb331,p32,'i32',()=>P.chance/f32(0x567e74),'fight.panic.chance',mil],[0x567e78,[],'f32',()=>P.under_fire,'fight.panic.under_fire'],[0x567e94,[],'f32',()=>P.base,'fight.panic.base'],
   [0x567e90,[],'f32',()=>P.spread+P.base,'fight.panic.spread'],[0x567e8c,[],'f32',()=>P.fear_base,'fight.panic.fear_base'],[0x567e88,[],'f32',()=>P.fear_slider,'fight.panic.fear_slider'],[0x4fb356,p8,'i8',()=>P.time,'fight.panic.time',cent],
   [0x48431f,cmpEax,'f32',()=>Q.after_seconds,'fight.persist.after_seconds'],[0x567eac,[],'f32',()=>Q.range_base/FT,'fight.persist.range_base',null,1],[0x567ea8,[],'f32',()=>Q.range_tactics/FT,'fight.persist.range_tactics',null,1]];
  let other=0;const wrong=[];
  for(const [va,op,how,want,what,scale,tol] of PLACES){const o=at(va);if(o<0||op.some((x,i)=>b[o+i]!==x)){other++;continue;}const q=o+op.length;
   let got=how==='f32'?v.getFloat32(q,true):how==='i8'?v.getInt8(q):how==='zero'?0:v.getInt32(q,true);if(scale)got*=f32(scale);
   if(Math.abs(got-want())>(tol||1e-5*Math.max(1,Math.abs(got))))wrong.push(what+' '+got+' '+want());}
  if(other>PLACES.length/4)console.log('(this Baron.exe is another release than the one the places were read from: the ruleset was not compared with it)');
  else{check(other===0,'every place this test knows holds its instruction in the player\'s Baron.exe ('+other+' do not)');
   check(wrong.length===0,PLACES.length+' figures of skill.yaml are the player\'s own program\'s '+JSON.stringify(wrong.map(w=>w.split(' ')[0])));}
  const src=fs.readFileSync(__filename,'utf8'),mine=src.slice(src.indexOf('const PLACES=[['),src.indexOf('let other=0;'));check(!/[^x\w.]\d{2,}\b/.test(mine.replace(/0x[0-9a-f]+/g,'')),'the places are addresses and bytes: this test holds none of the figures');}
 console.log(bad?'red baron skill: '+bad+' of '+n+' FAILED':'red baron skill: all '+n+' checks passed');process.exit(bad?1:0);}
