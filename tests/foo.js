/* Foo fighters (flight/foo.js), headless: node tests/foo.js [-v]
   The era gate; the seeded rolls and the four rarity settings; how many come (mostly one or two, up to ten); that they
   pace the plane at its speed; that they rise from the ground; that they are shy; that they are not in the fight, so
   nothing can target or hit them; that they go out and are freed cleanly; and a sortie's debrief line. */
global.window=global;global.THREE=global.THREE||require('../lib/three/three.min.js');
const T=THREE,FOO=require('../flight/foo.js'),Fi=require('../flight/fight.js'),PL=require('../flight/plane.js');
let n=0;const ok=(c,m)=>{if(!c){console.error('FAILED: '+m);process.exit(1);}n++;if(process.argv.includes('-v'))console.log('ok  '+m);};
const pct=x=>Math.round(x*100)+'%';

/* ---------- the era gate ---------- */
for(const s of FOO.SETTINGS){const P=FOO.plan({era:'ww1',setting:s,weather:'evening',seed:1});ok(P.encounters.length===0,'never in WW1, even when '+s);}
ok(FOO.plan({era:'ww2',setting:'always',seed:1}).encounters.length>=1,'WW2 with "always": an encounter');
ok(FOO.plan({setting:'always',seed:1}).encounters.length>=1,'no era given is the default, WW2');
ok(FOO.plan({era:'ww2',setting:'never',weather:'evening',seed:1}).encounters.length===0,'"never": none');

/* ---------- the settings: mission, player, test ---------- */
ok(FOO.setting(undefined,'on')==='rare','left out, a mission is "rare"');
ok(FOO.setting('often','off')==='never'&&FOO.setting('always','off','always')==='never','the player\'s Off wins over everything');
ok(FOO.setting('rare','often')==='often'&&FOO.setting('never','often')==='never'&&FOO.setting('always','often')==='always','Often raises "rare", leaves "never" and "always"');
ok(FOO.setting('never','on','always')==='always','?foo=always, the test mode, wins over the mission');
ok(FOO.sky({weather:'clear',hour:11})==='clear'&&FOO.sky({weather:'clear',hour:19})==='evening'&&FOO.sky({weather:'overcast'})==='overcast'&&FOO.sky({night:true})==='night'&&FOO.sky({weather:'night'})==='night','the sky: clear by day, evening by the clock, overcast, and the night hook');

/* ---------- seeded rolls ---------- */
const a=JSON.stringify(FOO.plan({setting:'often',weather:'evening',seed:42})),b=JSON.stringify(FOO.plan({setting:'often',weather:'evening',seed:42}));
ok(a===b,'the same seed rolls the same plan');
let differ=0;for(let s=0;s<40;s++)if(JSON.stringify(FOO.plan({setting:'often',weather:'evening',seed:s}))!==a)differ++;ok(differ>30,'other seeds roll other plans ('+differ+' of 40)');
ok(JSON.stringify(FOO.plan({setting:'rare',seed:'intercept-7'}))===JSON.stringify(FOO.plan({setting:'rare',seed:'intercept-7'})),'a word seeds it too');

/* how often: by setting and by sky, over many sorties */
const rate=(setting,weather,hour)=>{let k=0,two=0;const N=4000;for(let s=0;s<N;s++){const P=FOO.plan({setting,weather,hour,seed:s});if(P.encounters.length)k++;if(P.encounters.length>1)two++;}return {k:k/N,two:two/N};};
const rc=rate('rare','clear',11),ro=rate('rare','overcast',11),re=rate('rare','evening',18),oc=rate('often','clear',11),oe=rate('often','evening',18),al=rate('always','clear',11);
if(process.argv.includes('-v'))console.log('   rare: clear '+pct(rc.k)+', overcast '+pct(ro.k)+', evening '+pct(re.k)+';  often: clear '+pct(oc.k)+', evening '+pct(oe.k)+';  always '+pct(al.k)+' (twice '+pct(al.two)+')');
ok(rc.k>.03&&rc.k<.1,'"rare" in clear daylight: seldom ('+pct(rc.k)+')');
ok(ro.k>rc.k*2&&re.k>ro.k,'likelier under overcast ('+pct(ro.k)+') and likelier still in the evening ('+pct(re.k)+')');
ok(oc.k>rc.k*3&&oe.k>.6&&oe.k<.9,'"often": far more ('+pct(oc.k)+' clear, '+pct(oe.k)+' evening)');
ok(al.k===1,'"always": every sortie');
ok(rate('rare','night',23).k>re.k,'and likelier at night, once a night sky is passed in');
ok(re.two>0&&re.two<re.k*.3,'now and then a second encounter in a long sortie ('+pct(re.two)+' of sorties)');

/* when, and for how long */
let early=1e9,late=0,dmin=1e9,dmax=0,gapOk=true;
for(let s=0;s<3000;s++){const P=FOO.plan({setting:'often',weather:'evening',seed:s});for(const e of P.encounters){dmin=Math.min(dmin,e.dur);dmax=Math.max(dmax,e.dur);}
  if(P.encounters[0]){early=Math.min(early,P.encounters[0].at);late=Math.max(late,P.encounters[0].at);}
  if(P.encounters[1]&&P.encounters[1].at<P.encounters[0].at+P.encounters[0].dur+170)gapOk=false;}
ok(early>=120&&late<=480,'the first comes some minutes in ('+early+' to '+late+' s)');
ok(dmin>=60&&dmax<=180,'and lasts one to three minutes ('+dmin+' to '+dmax+' s)');
ok(gapOk,'a second comes well after the first has gone');
ok(FOO.plan({setting:'always',seed:9}).encounters[0].at===20,'the test mode, "always", begins about 20 s in');

/* ---------- how many ---------- */
const hist={};let total=0,shapes={};
for(let s=0;s<20000;s++){const P=FOO.plan({setting:'always',seed:s});for(const e of P.encounters){hist[e.count]=(hist[e.count]||0)+1;shapes[e.shape]=(shapes[e.shape]||0)+1;total++;}}
const share=c=>(hist[c]||0)/total,most=share(1)+share(2),maxN=Math.max(...Object.keys(hist).map(Number)),ts=(shapes.T||0)/total;
if(process.argv.includes('-v'))console.log('   counts: '+Object.keys(hist).sort((x,y)=>x-y).map(k=>k+': '+pct(hist[k]/total)).join(', ')+';  T: '+pct(ts));
ok(most>.75&&most<.9,'mostly one or two ('+pct(most)+')');
ok(share(1)>share(2),'singly more often than in pairs');
ok(maxN===10&&share(8)+share(9)+share(10)>.003,'sometimes a group, up to ten');
ok(ts>.01&&ts<.07&&Object.keys(hist).every(k=>+k>=1&&+k<=10),'rarely a T ('+pct(ts)+'); never more than ten');
let tOk=true;for(let s=0;s<20000;s++)for(const e of FOO.plan({setting:'always',seed:s}).encounters)if(e.shape==='T'&&(e.count<5||e.count>6))tOk=false;ok(tOk,'a T is five or six');

/* ---------- flying them ---------- */
const scene=new T.Scene();
function plane(speed,y){return {pos:new T.Vector3(0,y||1500,0),quat:new T.Quaternion(),speed,vel:new T.Vector3(0,0,-speed)};}
function fly(pl,dt,turn){if(turn){pl.quat.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),turn*dt));pl.vel.set(0,0,-pl.speed).applyQuaternion(pl.quat);}pl.pos.addScaledVector(pl.vel,dt);}
{const F=FOO.create(T,scene,{plan:{encounters:[],dim:1,sky:'evening'},seed:3});const pl=plane(120);
  ok(scene.children.includes(F.points)&&F.points.isPoints&&F.points.material.blending===T.AdditiveBlending&&!F.points.material.depthWrite,'one Points in the scene, additive, writing no depth');
  ok(F.points.material.uniforms.map.value.isDataTexture,'the glow is a texture made in code (no art file)');
  /* a pair off the wingtip, paced for a minute in level flight */
  F.begin({count:2,shape:'pair',mode:'pace',station:'wing',dur:600,side:1},pl);
  for(let i=0;i<60*30;i++){fly(pl,1/30);F.step(1/30,pl);}
  const d=F.orbs.map(b=>b.pos.distanceTo(pl.pos)),v=F.orbs.map(b=>b.vel.length()),side=F.orbs.map(b=>b.pos.x-pl.pos.x);
  ok(F.orbs.length===2&&F.orbs.every(b=>b.life===1),'a pair, fully lit');
  ok(d.every(x=>x>15&&x<160),'paced off the wingtip for a minute: '+d.map(Math.round).join(' and ')+' m off');
  ok(side.every(x=>x>10),'on the right, where they took station');
  /* a darting light may be off its pace for a moment: over ten seconds the average is the plane's speed */
  let vs=0,k=0;for(let i=0;i<300;i++){fly(pl,1/30);F.step(1/30,pl);for(const b of F.orbs){vs+=b.vel.length();k++;}}
  ok(Math.abs(vs/k-120)<12,'at the plane\'s speed: '+Math.round(vs/k)+' m/s against 120');
  /* the plane turns: they keep with it */
  for(let i=0;i<30*30;i++){fly(pl,1/30,.12);F.step(1/30,pl);}
  ok(F.orbs.every(b=>b.pos.distanceTo(pl.pos)<350),'through a 200 degree turn they keep with it ('+F.orbs.map(b=>Math.round(b.pos.distanceTo(pl.pos))).join(', ')+' m)');
  /* 8 o'clock, 300 m back */
  F.begin({count:1,shape:'single',mode:'pace',station:'eight',dur:600},pl);for(let i=0;i<40*30;i++){fly(pl,1/30);F.step(1/30,pl);}
  const b=F.orbs[0],rel=b.pos.clone().sub(pl.pos),fw=new T.Vector3(0,0,-1).applyQuaternion(pl.quat),rt=new T.Vector3(-fw.z,0,fw.x),back=-rel.dot(fw),right=rel.dot(rt);
  ok(back>60&&right<-150&&rel.length()>180&&rel.length()<450,'one at 8 o\'clock: '+Math.round(back)+' m back, '+Math.round(-right)+' m left');
  /* out-fly you: a sudden dart is far beyond a plane's pull */
  let maxA=0;const last=b.vel.clone();for(let i=0;i<20*30;i++){fly(pl,1/30);F.step(1/30,pl);maxA=Math.max(maxA,b.vel.distanceTo(last)*30);last.copy(b.vel);}
  ok(maxA>9.81*12,'they dart: up to '+Math.round(maxA/9.81)+' g, far beyond any plane');
  /* the group of ten, and the T */
  F.begin({count:10,shape:'loose',mode:'pace',station:'wing',dur:600},pl);for(let i=0;i<30*30;i++){fly(pl,1/30);F.step(1/30,pl);}
  ok(F.orbs.length===10&&F.orbs.every(q=>q.pos.distanceTo(pl.pos)<500),'a loose group of ten keeps with the plane');
  F.begin({count:6,shape:'T',mode:'pace',station:'eight',dur:600},pl);ok(F.orbs.length===6&&new Set(F.orbs.map(q=>Math.round(q.st.u))).size>=3,'a T of six: a bar and a stem');
  F.dispose();}

/* rise from the ground, tail for a while, peel off, go out */
{const F=FOO.create(T,scene,{plan:{encounters:[],dim:1},seed:5,heightAt:()=>40});const pl=plane(110,900);
  F.begin({count:2,shape:'pair',mode:'rise',station:'eight',dur:100},pl);
  ok(F.orbs.every(b=>b.pos.y<60),'two rise from the ground (at '+F.orbs.map(b=>Math.round(b.pos.y)).join(', ')+' m, the ground at 40)');
  let up=0,t=0;for(;t<60;t+=1/30){fly(pl,1/30);F.step(1/30,pl);if(!up&&F.orbs.every(b=>b.mode!=='rise'))up=t;}
  ok(up>10&&up<45&&F.orbs.every(b=>Math.abs(b.pos.y-pl.pos.y)<150),'to the plane\'s height in '+Math.round(up)+' s, and tail it');
  ok(F.orbs.every(b=>b.pos.distanceTo(pl.pos)<600),'tailing it, within '+Math.round(Math.max(...F.orbs.map(b=>b.pos.distanceTo(pl.pos))))+' m');
  for(;t<102;t+=1/30){fly(pl,1/30);F.step(1/30,pl);}ok(F.active&&F.orbs.every(b=>b.mode==='peel'),'after the encounter\'s time they peel off');
  const y0=F.orbs.map(b=>b.pos.y);for(let i=0;i<3*30;i++){fly(pl,1/30);F.step(1/30,pl);}ok(F.orbs.every((b,i)=>Math.abs(b.pos.y-y0[i])<40),'flying level');
  for(let i=0;i<30*30&&F.active;i++){fly(pl,1/30);F.step(1/30,pl);}
  ok(!F.active&&F.orbs.length===0&&!F.points.visible,'and go out');
  const R=F.report();ok(R.length===1&&R[0].count===2&&R[0].secs>100&&R[0].secs<130,'the report: 2 for '+(R[0]&&R[0].secs)+' s');
  ok(F.line()==='Foo fighters sighted: 2, 2 min','the debrief line: "'+F.line()+'"');
  F.dispose();}

/* shy: the nose held on one, and they stand off or vanish */
{let vanished=0,stood=0,long=0;for(let s=0;s<20;s++){const F=FOO.create(T,scene,{plan:{encounters:[]},seed:s});const pl=plane(120);
    F.begin({count:1,shape:'single',mode:'pace',station:'wing',dur:600},pl);for(let i=0;i<20*30;i++){fly(pl,1/30);F.step(1/30,pl);}
    const d0=F.orbs[0].pos.distanceTo(pl.pos);
    /* the player turns his nose onto it until it shies once; then flies on as he was */
    const chase=s=>{for(let i=0;i<s*30&&F.active;i++){const b=F.orbs[0];const to=b.pos.clone().sub(pl.pos).normalize();pl.quat.setFromUnitVectors(new T.Vector3(0,0,-1),to);pl.vel.copy(to).multiplyScalar(pl.speed);fly(pl,1/30);F.step(1/30,pl);if(F.active&&F.active.chased&&s<10)break;}};
    chase(5);for(let i=0;i<8*30&&F.active;i++){fly(pl,1/30);F.step(1/30,pl);}
    if(!F.active)vanished++;else if(F.orbs[0].pos.distanceTo(pl.pos)>d0*1.4)stood++;
    /* and a long chase */
    if(F.active){chase(30);if(!F.active)long++;}else long++;F.dispose();}
  ok(vanished+stood===20&&vanished>0&&stood>0,'chased, a light keeps its distance or vanishes: of 20 chases, '+vanished+' vanished and '+stood+' stood off');
  ok(long===20,'and a long chase always ends with it gone');}

/* ---------- not in the fight: nothing can target or hit them ---------- */
{const sc=new T.Scene(),fight=Fi.create(T,sc,{heightAt:()=>0}),spec=require('../flight/planes.js').spec('spitfire-ix'),me=PL.plane(spec);me.pos=new T.Vector3(0,1500,0);me.quat=new T.Quaternion();me.speed=120;me.vel=new T.Vector3(0,0,-120);
  const mine=fight.addPlane(me,{side:'blue',name:'you'});mine.ownStep=true;
  const F=FOO.create(T,sc,{plan:{encounters:[]},seed:1});F.begin({count:3,shape:'loose',mode:'pace',station:'wing',dur:600},me);
  /* put one dead ahead, 150 m off, and fire straight through it for three seconds */
  const b=F.orbs[0];b.pos.set(0,1500,-150);b.vel.set(0,0,-120);b.st={r:0,u:0,b:-150};b.dart=1e9;for(const q of F.orbs){q.dart=1e9;q.aim=-1e9;}   /* held still and not shy, for the test */
  const before=F.orbs.map(q=>Object.keys(q).sort().join());let shots=0;
  for(let i=0;i<3*120;i++){me.pos.addScaledVector(me.vel,1/120);fight.step(1/120,true,{});if(i%4===0)F.step(4/120,me);shots=Math.max(shots,mine.shots||0);}
  ok(fight.planes.length===1&&!fight.planes.some(q=>F.orbs.includes(q)||q.p===b),'the fight has only the player: no light is a plane to it, so no AI and no target picker sees them');
  ok(F.active&&F.orbs.length===3&&F.orbs.every(q=>q.life>0&&!('hp' in q)&&!('side' in q)),'fired through, all three still lit: they have no hp and no side');
  ok(shots>20&&fight.kills===0&&(mine.hits||0)===0,'rounds fired ('+shots+'), no kills, no hits');
  ok(F.targetable===false&&!F.points.userData.target,'the module says it outright: not targetable');
  F.dispose();}

/* ---------- vanish and dispose ---------- */
{const sc=new T.Scene(),F=FOO.create(T,sc,{plan:{encounters:[{at:0,dur:90,count:4,shape:'loose',mode:'pace',station:'wing'}]},seed:2});const pl=plane(100);
  let freed=0;F.points.geometry.addEventListener('dispose',()=>freed++);F.points.material.addEventListener('dispose',()=>freed++);F.points.material.uniforms.map.value.addEventListener('dispose',()=>freed++);
  F.step(1/30,pl);ok(F.active&&F.orbs.length===4,'the plan begins on time');
  F.vanish();for(let i=0;i<30;i++)F.step(1/30,pl);ok(!F.active&&!F.points.visible,'vanish: all out within a second');
  ok(F.line()==='Foo fighters sighted: 4, 1 min','a short sighting still counts as a minute');
  F.dispose();ok(freed===3&&!sc.children.includes(F.points),'dispose frees the geometry, material and glow texture, and leaves the scene');
  F.dispose();F.step(1/30,pl);ok(true,'and is safe to call twice, or to step after');}

/* ---------- a whole sortie: the debrief line, and none in WW1 ---------- */
{const fs=require('fs'),path=require('path');global.RabLevel=require('../levels/level.js');const MI=global.RabMission=require('../levels/mission.js'),PS=require('../flight/planes.js'),SO=require('../flight/sortie.js');
  const dir=path.join(__dirname,'..','skies'),L=global.RabLevel.parse(fs.readFileSync(path.join(dir,'levels','vale.json'),'utf8')),hAt=(x,z)=>global.RabLevel.heightAt(L,x,-z);
  const fly1=(era,foo,o)=>{const M=PS.cast(Object.assign(MI.parse(fs.readFileSync(path.join(dir,'missions','free-flight.json'),'utf8')),foo?{foo}:{}),era);
    const sc=new T.Scene(),fight=Fi.create(T,sc,{heightAt:hAt}),pu=M.units.find(u=>u.id===M.player),me=PL.plane(PS.spec(pu.type));me.pos=new T.Vector3();me.quat=new T.Quaternion();
    const mine=fight.addPlane(me,{side:pu.side,name:'you'});mine.ownStep=true;
    const S=SO.start(Object.assign({THREE:T,scene:sc,fight,me:mine,mission:M,level:L,heightAt:hAt,spawn:()=>null},o||{}));
    me.onGround=false;me.pos.y+=800;me.speed=110;me.vel=new T.Vector3(0,0,-110);
    for(let i=0;i<70*10;i++){me.pos.addScaledVector(me.vel,.1);S.step(.1);}const seen=S.foo&&S.foo.report().length;const line0=S.line();S.finish();const r=S.result;S.end();return {S,r,seen,line0,sc};};
  const w2=fly1('ww2','always');ok(w2.seen===1&&w2.r.lines.some(l=>/^Foo fighters sighted: \d+, \d min$/.test(l)),'a WW2 sortie with "foo": "always": the debrief says "'+w2.r.lines.find(l=>/Foo/.test(l))+'"');
  ok(w2.r.foo&&w2.r.foo.length===1,'and the result keeps it (result.foo)');
  ok(!/foo/i.test(w2.line0),'the HUD\'s mission line never mentions them');
  ok(!w2.sc.children.some(c=>c.name==='foo-fighters'),'the sortie\'s end frees them');
  const w1=fly1('ww1','always');ok(!w1.seen&&!w1.r.lines.some(l=>/Foo/.test(l)),'the same in WW1: none, and nothing in the debrief');
  const off=fly1('ww2','always',{foo:{player:'off'}});ok(!off.seen,'the player\'s Off: none');
  const test=fly1('ww2','never',{foo:{test:'always'}});ok(test.seen===1,'?foo=always flies one even in a mission that says "never"');
  const no=fly1('ww2',null,{foo:{seed:3}});ok(!no.r.lines.some(l=>/Foo/.test(l))||no.seen,'with none seen, no line');
  ok(MI.validate(Object.assign(MI.read({format:MI.FORMAT,id:'x',level:'l',sides:[{id:'a'}],player:'p',units:[{id:'p',side:'a',kind:'plane',start:{}}]}),{foo:'sometimes'})).some(m=>/^foo/.test(m)),'the mission checker knows the "foo" field and its four words');}

console.log('foo: all '+n+' checks passed');
