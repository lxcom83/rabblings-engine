/* The Great War by the month: the dated roster (flight/roster.js), the moving front (levels/front.js) and the mission
   generator (levels/missiongen.js), headless:  node tests/missiongen.js [-v]
   Date gating, formations growing with the date, heights in their bands, offensive patrols over both sides' lines,
   early scarcity of scouts, the same mission from the same seed, and every mission a valid rabblings-mission/1 that
   flight/sortie.js can start on the Vale. */
global.window=global;global.THREE=require('../lib/three/three.min.js');
const T=THREE,fs=require('fs'),path=require('path');
const LV=global.RabLevel=require('../levels/level.js'),MI=global.RabMission=require('../levels/mission.js');
const RO=global.RabRoster=require('../flight/roster.js'),FR=global.RabFront=require('../levels/front.js'),G=require('../levels/missiongen.js');
const PL=require('../flight/plane.js'),PS=require('../flight/planes.js'),Fi=require('../flight/fight.js'),SO=require('../flight/sortie.js'),BA=require('../flight/balloon.js');
let n=0;const v=process.argv.includes('-v'),ok=(c,m)=>{if(!c){console.error('FAILED: '+m);process.exit(1);}n++;if(v)console.log('ok  '+m);};
const L=LV.parse(fs.readFileSync(path.join(__dirname,'..','skies','levels','vale.json'),'utf8'));
const MODELS=PS.list.map(p=>p.id),gen=o=>G.generate(Object.assign({level:L,levelPath:'../levels/vale.json'},o));
const avg=a=>a.reduce((s,x)=>s+x,0)/(a.length||1);

/* ---------- the roster ---------- */
const types=RO.data.types;
ok(types.length>=40&&types.length<=60,'the roster has '+types.length+' types (about 40 to 60)');
ok(types.every(t=>t.id&&t.name&&t.role&&Array.isArray(t.alt)&&t.alt[0]<t.alt[1]&&t.service&&Object.keys(t.service).length),'every type has a name, a role, a height band and its service');
ok(types.every(t=>Object.values(t.service).every(r=>RO.month(r[0])<=RO.month(r[1]))),'every service range runs forwards');
ok(types.every(t=>t.model===null||PS.get(t.model)),'a model is either null or one of our planes ('+types.filter(t=>t.model).map(t=>t.model).join(', ')+')');
for(const role of ['scout','recon','spotting','attack','day-bomber','night-bomber'])ok(types.some(t=>RO.rolesOf(t).includes(role)),'the roster has '+role+' types');
for(const nat of ['GB','FR','DE','US','BE'])ok(types.some(t=>t.service[nat]),'the roster has '+RO.nation(nat).name);
const names=(nat,d)=>RO.at(nat,d).map(t=>t.id);
ok(names('DE','1915-09').includes('fokker-e')&&!names('DE','1915-09').includes('albatros-d3')&&!names('DE','1915-09').includes('fokker-d7'),'September 1915: the Eindecker flies, no Albatros or D.VII yet');
ok(names('DE','1917-04').includes('albatros-d3')&&!names('DE','1917-04').includes('fokker-e'),'April 1917: Albatros D.III, the Eindecker gone');
ok(names('DE','1918-06').includes('fokker-d7')&&names('DE','1918-06').includes('fokker-dr1')&&!names('DE','1918-10').includes('fokker-dr1'),'June 1918: the D.VII and the last Dr.Is; by October the Dr.I is gone');
ok(names('GB','1916-06').includes('dh2')&&!names('GB','1916-06').includes('sopwith-camel'),'June 1916: the DH.2, no Camel');
ok(names('GB','1917-08').includes('sopwith-camel')&&names('GB','1917-08').includes('se5a')&&names('GB','1918-08').includes('dolphin'),'1917-18: Camel and S.E.5a, then the Dolphin');
ok(names('FR','1916-03').includes('nieuport-11')&&names('FR','1917-09').includes('spad-xiii')&&!names('FR','1916-03').includes('spad-xiii'),'France: the Nieuport 11 at Verdun, the SPAD XIII from 1917');
ok(!names('US','1917-10').length&&names('US','1918-04').includes('nieuport-28')&&names('US','1918-08').includes('spad-xiii'),'the Americans from spring 1918: Nieuport 28, then the SPAD XIII');
ok(RO.flying('1918-06',{flyable:true}).map(t=>t.id).sort().join()==='albatros-d5,bristol-f2b,dfw-c5,fokker-d7,fokker-dr1,re8,se5a,sopwith-camel,spad-xiii','in June 1918 nine of our ten models were at the front (the Albatros D.III gone by then)');
ok(RO.flying('1917-05',{flyable:true}).map(t=>t.id).sort().join()==='albatros-d3,bristol-f2b,dfw-c5,re8,se5a','in May 1917 the D.III, the Bristol, the DFW, the R.E.8 and the S.E.5a');
ok(RO.flying('1915-09',{flyable:true}).length===0,'and in 1915 none of them');
ok(RO.squadron('de-jasta11','1917-04').type==='albatros-d3'&&RO.squadron('de-jasta11','1918-06').type==='fokker-d7'&&RO.squadron('rfc-70','1918-01').type==='sopwith-camel','squadrons change type with the date');

/* ---------- the front ---------- */
for(const d of ['1915-06','1916-11','1917-04','1917-11','1918-06','1918-11'])ok(FR.lineAt(d)&&FR.lineAt(d).points.length>=20,d+': the real line is '+FR.lineAt(d).name);
ok(new Set(['1915-06','1916-07','1916-12','1917-04','1917-07','1917-12','1918-04','1918-07','1918-09','1918-11'].map(d=>FR.lineAt(d).id)).size===10,'ten different lines through the war');
ok(FR.aerodromes('1918-05','red').some(a=>a.id==='cappy')&&!FR.aerodromes('1916-05').some(a=>a.id==='cappy'),'aerodromes by period: Cappy in spring 1918, not before');
const vf=d=>FR.level(L,d),ash=LV.find(L,'ashby'),kes=LV.find(L,'kestrel'),mil=LV.find(L,'millbrook'),wen=LV.find(L,'wendham');
for(const d of ['1915-06','1917-04','1918-06','1918-11'])ok(FR.sideAt(vf(d),ash.x,ash.y)==='blue'&&FR.sideAt(vf(d),kes.x,kes.y)==='red','the Vale\'s airfields stay on their own sides in '+d);
ok(FR.sideAt(vf('1916-06'),mil.x,mil.y)==='red'&&FR.sideAt(vf('1917-06'),mil.x,mil.y)==='blue','Millbrook is theirs until their withdrawal of 1917, then ours');
ok(FR.sideAt(vf('1917-06'),wen.x,wen.y)==='blue'&&FR.sideAt(vf('1918-06'),wen.x,wen.y)==='red'&&FR.sideAt(vf('1918-11'),wen.x,wen.y)==='blue','Wendham is lost in their spring offensive of 1918 and retaken by the Armistice');

/* ---------- the generator ---------- */
const kindsS=G.KINDS.scout,kindsT=G.KINDS['two-seater'];
/* a valid mission, with every place on the right side of the line */
let all=0;
for(const d of ['1915-08','1916-05','1916-10','1917-04','1917-10','1918-04','1918-09'])for(const nat of ['GB','DE','FR'])for(const kind of kindsS){if(G.kinds({date:d,nation:nat,level:L})[kind]==null&&kind!=='patrol')continue;
  const M=gen({date:d,nation:nat,kind,seed:11+all}),bad=MI.validate(M,L);all++;
  if(bad.length)ok(false,d+' '+nat+' '+kind+': '+bad.join('; '));
  const F={sides:M.campaign.front.sides,points:M.campaign.front.points};
  const b=M.units.filter(u=>u.kind==='balloon');for(const u of b)if(FR.sideAt(F,u.start.x,u.start.y)!==u.side)ok(false,d+' '+kind+': a balloon on the wrong side');
  const me=M.units.find(u=>u.id==='me');if(FR.sideAt(F,me.start.x,me.start.y)!==M.campaign.side)ok(false,d+' '+nat+' '+kind+': the player starts over the wrong side');}
ok(all>80,all+' scout missions generated across the war for three nations, every one valid, balloons and starts on the right side');
for(const kind of kindsT)for(const [d,nat,role] of [['1916-06','GB','spotting'],['1917-06','DE','recon'],['1918-05','GB','day-bomber'],['1918-08','DE','attack'],['1918-03','FR','night-bomber']]){const M=gen({date:d,nation:nat,role,kind,seed:5});
  ok(!MI.validate(M,L).length&&M.campaign.kind===kind&&RO.rolesOf(RO.type(M.campaign.playerType)).includes(role),kind+' in a '+RO.type(M.campaign.playerType).short+' ('+role+', '+d+') is valid');}
ok(gen({date:'1918-05',nation:'GB',role:'day-bomber',kind:'bombing',seed:5}).units.find(u=>u.id==='me').bombs>=4,'a day bomber carries bombs');
/* the same seed, the same mission; another seed, another */
ok(JSON.stringify(gen({date:'1917-06',nation:'GB',seed:42}))===JSON.stringify(gen({date:'1917-06',nation:'GB',seed:42})),'the same seed gives the same mission');
ok(JSON.stringify(gen({date:'1917-06',nation:'GB',seed:42}))!==JSON.stringify(gen({date:'1917-06',nation:'GB',seed:43})),'another seed another');
/* date gating: only what flew that month, on both sides */
for(const d of ['1915-08','1916-06','1917-05','1918-07'])for(const nat of ['GB','DE']){let fine=true;for(let s=0;s<30;s++){const M=gen({date:d,nation:nat,seed:s});
    for(const g of M.campaign.groups.concat(M.campaign.reported)){const t=RO.type(g.type);if(!t||!t.service[g.nation]||RO.month(t.service[g.nation][0])>RO.month(d)||RO.month(t.service[g.nation][1])<RO.month(d))fine=false;}}
  ok(fine,d+', '+nat+': every type met or flown was at the front that month');}
/* sizes grow with the date: the foe's scout groups and the player's own formation */
const sizes=d=>{const a=[],own=[];for(let s=0;s<60;s++){const M=gen({date:d,nation:s%2?'GB':'DE',kind:'offensive-patrol',seed:s});for(const g of M.campaign.groups)if(g.side!==M.campaign.side&&g.role==='scout')a.push(g.count);own.push(M.campaign.groups[0].count);}return {foe:avg(a),max:Math.max(0,...a),own:avg(own)};};
const s15=sizes('1915-10'),s16=sizes('1916-10'),s17=sizes('1917-10'),s18=sizes('1918-07');
ok(s15.foe<=2&&s15.own<=1.01,'1915: lone hunters and pairs (their groups '+s15.foe.toFixed(1)+', ours '+s15.own.toFixed(1)+')');
ok(s15.foe<s16.foe&&s16.foe<s17.foe&&s17.foe<s18.foe,'their formations grow: '+[s15,s16,s17,s18].map(s=>s.foe.toFixed(1)).join(', '));
ok(s15.own<s16.own&&s16.own<s17.own&&s17.own<s18.own,'and ours: '+[s15,s16,s17,s18].map(s=>s.own.toFixed(1)).join(', '));
ok(s18.max>=15,'1918: whole squadrons and wings, up to '+s18.max+' in one group');
{const M=gen({date:'1918-07',nation:'GB',kind:'offensive-patrol',seed:2});const big=M.campaign.groups.find(g=>g.side==='red'&&g.count>5);
  ok(!big||big.units.length>1&&M.units.filter(u=>big.units.includes(u.id)).every((u,i)=>u.count<=5&&(i===0||u.orders.some(o=>o.do==='escort'&&o.unit===big.units[0]&&o.slot))),'a big formation is flights of five or fewer, keeping station on the first');}
/* early scarcity */
const met=d=>{let k=0;for(let s=0;s<120;s++){const M=gen({date:d,nation:'GB',kind:'patrol',seed:s});if(M.campaign.groups.concat(M.campaign.reported).some(g=>g.side==='red'&&g.role==='scout'))k++;}return k/120;};
const m15=met('1915-08'),m18=met('1918-06');ok(m15<.45&&m18>.7&&m15<m18,'scouts are scarce in 1915 ('+Math.round(m15*100)+'% of patrols meet one) and common by 1918 ('+Math.round(m18*100)+'%)');
/* heights: within the type's band, and rising through the war */
let inBand=true;const hs={};for(const d of ['1915-08','1916-08','1917-08','1918-08']){hs[d]=[];for(let s=0;s<60;s++){const M=gen({date:d,nation:s%2?'GB':'DE',kind:s%3?'offensive-patrol':'patrol',seed:s});
    for(const g of M.campaign.groups){const t=RO.type(g.type);if(g.id==='me'&&(g.altFt<t.alt[0]-1||g.altFt>t.alt[1]+1))inBand=false;}hs[d].push(M.campaign.groups[0].altFt);}}
ok(inBand,'the player\'s flight is always within its type\'s working height');
const hv=Object.values(hs).map(avg);ok(hv[0]<hv[1]&&hv[1]<hv[2]&&hv[2]<hv[3],'heights rise through the war: '+hv.map(h=>Math.round(h).toLocaleString('en-GB')+' ft').join(', '));
ok(hv[0]<9000&&hv[3]>12000,'from under 9,000 ft in 1915 to over 12,000 ft by 1918');
{const M=gen({date:'1918-08',nation:'DE',role:'attack',kind:'ground-attack',seed:3});ok(M.campaign.groups[0].altFt<=4000,'ground attack goes in low: '+M.campaign.groups[0].altFt+' ft');}
{const M=gen({date:'1917-10',nation:'DE',type:'rumpler-c7',kind:'recon',seed:3});ok(M.campaign.groups[0].altFt>=15000,'the high-flying Rumpler photographs from '+M.campaign.groups[0].altFt+' ft');}
/* both sides patrol over the other's lines */
const overOurs=nat=>{let k=0;for(let s=0;s<80;s++){const M=gen({date:'1917-09',nation:nat,kind:'offensive-patrol',seed:s});if(M.campaign.groups.some(g=>g.side!==M.campaign.side&&g.over==='ours'))k++;}return k;};
const opG=overOurs('GB'),opD=overOurs('DE');ok(opG>20&&opD>20,'their offensive patrols come over our lines in German and in British missions alike ('+opD+' and '+opG+' of 80)');
{const M=gen({date:'1917-09',nation:'DE',kind:'offensive-patrol',seed:1});const F={sides:M.campaign.front.sides,points:M.campaign.front.points};
  let found=false;for(let s=0;s<40&&!found;s++){const X=gen({date:'1917-09',nation:'DE',kind:'patrol',seed:s}),g=X.campaign.groups.find(g=>g.over==='ours'&&g.side==='blue');if(g){const u=X.units.find(u=>u.id===g.units[0]);found=u.route.some(p=>FR.sideAt(F,p.x,p.y)==='red');}}
  ok(found,'an Allied offensive patrol\'s route really lies over the German side');}
/* the brief names the date, the type and the front */
{const M=gen({date:'1916-08',nation:'GB',kind:'patrol',seed:4});ok(/August 1916/.test(M.name)&&/DH\.2|Nieuport/.test(M.brief.join(' '))&&/Verdun|Somme|1915/.test(M.brief.join(' ')),'the brief: '+M.brief[1]);}
/* models: types without one are only reported, never flown */
{let rep=0,bad=false;for(let s=0;s<40;s++){const M=gen({date:'1916-12',nation:'GB',type:'re8',seed:s,models:MODELS});rep+=M.campaign.reported.length;for(const u of M.units)if(u.kind==='plane'&&!PS.get(u.type))bad=true;}
  ok(!bad&&rep>0,'with our models only: December 1916 R.E.8s meet no drawn Albatros D.I or Halberstadt, which are reported in the brief ('+rep+' groups)');}
/* ---------- two-seaters flown: escort, the two-seater kinds and intercepts of two-seaters, now that there are models ---------- */
{const K=G.kinds({date:'1918-06',nation:'GB',type:'sopwith-camel',level:L,models:MODELS});ok(K.escort>0&&K['offensive-patrol']>0&&K.balloon>0,'with our models, a Camel in June 1918 can fly escorts: '+Object.keys(K).join(', '));}
{const K=G.kinds({date:'1916-06',nation:'GB',type:'dh2',level:L,models:MODELS});ok(K.escort==null,'but in June 1916, before any two-seater we draw, escort is not offered');}
for(const [d,nat] of [['1917-06','GB'],['1918-06','GB'],['1917-10','DE'],['1918-08','DE']]){let ok2=true,ch=0,escorts=new Set();for(let s=0;s<12;s++){const M=gen({date:d,nation:nat,kind:'escort',seed:s,models:MODELS});
    const c=M.units.filter(u=>u.id==='charges'||/^charges-/.test(u.id));if(!c.length)ok2=false;for(const u of c){if(!PS.get(u.type)||!PS.get(u.type).gunner)ok2=false;escorts.add(u.type);}ch+=c.length;if(MI.validate(M,L).length)ok2=false;}
  ok(ok2&&ch>0,d+' '+nat+': escorts take two-seaters we draw, with gunners ('+[...escorts].join(', ')+')');}
for(const [d,nat,type] of [['1917-06','GB','re8'],['1918-05','GB','re8'],['1917-09','DE','dfw-c5'],['1918-08','DE','dfw-c5'],['1918-06','GB','bristol-f2b']])for(const kind of (type==='bristol-f2b'?['recon','escort','offensive-patrol']:kindsT)){
  const M=gen({date:d,nation:nat,type,kind,seed:7,models:MODELS}),me=M.units.find(u=>u.id==='me');
  ok(!MI.validate(M,L).length&&M.campaign.flyable&&me.type===type&&M.campaign.kind===kind,kind+' flown in the '+PS.get(type).short+' ('+d+', '+nat+')');}
{const K=G.kinds({date:'1917-09',nation:'DE',type:'dfw-c5',level:L,models:MODELS});ok(K.recon>0&&K.spotting>0,'a DFW in 1917 is offered recon and spotting: '+Object.keys(K).join(', '));}
/* intercepts of two-seaters: a German scout meets R.E.8s, a British one DFWs; the raiders are drawn and carry their gunners */
for(const [d,nat,type,want] of [['1918-05','DE','fokker-d7','re8'],['1917-10','DE','albatros-d5','re8'],['1917-10','GB','se5a','dfw-c5'],['1918-06','GB','sopwith-camel','dfw-c5']]){let got=0;
  for(let s=0;s<30;s++){const M=gen({date:d,nation:nat,type,kind:'intercept',seed:s,models:MODELS}),r=M.units.find(u=>u.id==='raiders');if(r&&PS.get(r.type)&&PS.get(r.type).gunner)got++;}
  ok(got>=10,d+': a '+PS.get(type).short+' intercepting meets two-seaters we draw, as often as not ('+got+' of 30 have '+PS.get(want).short+'-type raiders)');}

/* ---------- flown: a 1918 offensive patrol and a balloon attack, by sortie.js and the fight ---------- */
const hAt=(x,z)=>LV.heightAt(L,x,-z);
function fly(M0){const M=PS.cast(M0,'ww1'),scene={add(){},remove(){}},fight=Fi.create(T,scene,{heightAt:hAt}),pu=M.units.find(u=>u.id===M.player);
  const me=PL.plane(PS.spec(pu.type));me.pos=new T.Vector3();me.quat=new T.Quaternion();const mine=fight.addPlane(me,{side:pu.side,hp:PS.get(pu.type).hp,guns:PS.get(pu.type).guns,gunner:PS.get(pu.type).gunner});mine.ownStep=true;
  const bal=[];const spawn=(u,i,at)=>{if(u.kind==='balloon'){const e=BA.add(T,scene,fight,{pos:at.pos,quat:at.quat,side:u.side,rounds:u.rounds,heightAt:hAt});bal.push(e);return e;}
    const ty=u.types[i%u.types.length],p=PL.plane(PS.spec(ty));p.pos=at.pos.clone();p.quat=at.quat.clone();p.speed=Math.min(at.speed||110,p.vmax*.85);return fight.addPlane(p,{side:u.side,ai:true,skill:u.skill,guns:PS.get(ty).guns,hp:PS.get(ty).hp,gunner:PS.get(ty).gunner});};
  return {S:SO.start({THREE:T,scene,fight,me:mine,mission:M,level:L,spawn,heightAt:hAt}),fight,me,mine,bal,M};}
{let M=null;for(let s=0;s<50&&!M;s++){const X=gen({date:'1918-06',nation:'GB',type:'sopwith-camel',kind:'offensive-patrol',seed:s,models:MODELS});if(X.campaign.groups[0].count>=10&&X.campaign.groups.some(g=>g.side==='red'&&g.count>=8))M=X;}
  ok(M,'a June 1918 offensive patrol with a squadron of Camels against a big German formation');
  const g=fly(M),dt=1/60;ok(g.fight.planes.length>=18,g.fight.planes.length+' aircraft in the air at the start');
  const me=g.me;for(let t=0;t<20;t+=dt){me.step(dt,{pitch:0,roll:0,yaw:0,throttle:.8},hAt);g.fight.step(dt,false,{});g.S.step(dt);}
  const fl=g.fight.planes.filter(q=>q.ai&&q.side==='blue');const near=fl.filter(q=>q.p.pos.distanceTo(me.pos)<900).length;
  ok(near>=fl.length*.8,'after 20 s the flights keep together in formation round the leader ('+near+' of '+fl.length+' within 900 m)');
  ok(g.fight.planes.every(q=>!q.p.crashed),'and nobody has flown into the ground');}
{const M=gen({date:'1918-06',nation:'GB',type:'sopwith-camel',kind:'balloon',seed:3,models:MODELS}),g=fly(M),b=g.bal[0];
  ok(g.bal.length>=1&&b.still&&!b.dead,g.bal.length+' kite balloon(s) on their cables');
  const me=g.me;let t=0;const dt=1/60;
  while(t<60&&!b.dead){t+=dt;const back=new T.Vector3(0,0,1).applyQuaternion(b.p.quat).multiplyScalar(120);me.pos.copy(b.p.pos).add(back);me.quat.setFromRotationMatrix(new T.Matrix4().lookAt(me.pos,b.p.pos,new T.Vector3(0,1,0)));me.speed=50;
    g.fight.step(dt,true,{});BA.update(g.bal,dt);g.S.step(dt);}
  ok(b.dead&&b.hp<=0,'the balloon burns after '+t.toFixed(1)+' s of fire ('+(b.hp0)+' rounds)');
  for(let i=0;i<120;i++){g.fight.step(dt,false,{});BA.update(g.bal,dt);g.S.step(dt);}
  ok(b.balloon.burn>1&&b.p.pos.y<M.units.find(u=>u.kind==='balloon').start.alt+hAt(b.p.pos.x,b.p.pos.z),'and falls, burning');
  if(g.bal.length===1)ok(g.S.judged.state.burn==='done','the objective is done');}
{/* balloon busters go for our balloons */const M=gen({date:'1918-06',nation:'GB',type:'sopwith-camel',kind:'balloon-defence',seed:4,models:MODELS}),g=fly(M);
  const bus=g.fight.planes.filter(q=>q.bust);ok(bus.length>0&&g.bal.length>0,bus.length+' balloon busters sent for '+g.bal.length+' of our balloons');
  const me=g.me;me.pos.set(0,3000,0);for(let t=0;t<150&&g.bal.every(b=>!b.dead);t+=1/30){g.fight.step(1/30,false,{});BA.update(g.bal,1/30);g.S.step(1/30);}
  ok(g.bal.some(b=>b.dead||b.hp<b.hp0),'left alone, they shoot at our balloons');}
{let mixed=0;for(let s=0;s<12;s++){const M=gen({date:'1918-06',nation:'GB',type:'bristol-f2b',kind:'escort',seed:s,models:MODELS}),c=M.units.find(u=>u.id==='charges');if(c&&c.type!=='bristol-f2b')mixed++;}
  ok(mixed===12,'Bristol Fighters escort other two-seaters (R.E.8s), not more Bristols ('+mixed+' of 12)');}
{/* a German scout on an R.E.8's tail: its observer's Lewis tracks him and fires bursts */
  let M=null;for(let s=0;s<30&&!M;s++){const X=gen({date:'1918-05',nation:'DE',type:'fokker-d7',kind:'intercept',seed:s,models:MODELS});const r=X.units.find(u=>u.id==='raiders');if(r&&r.type==='re8')M=X;}
  ok(M,'a May 1918 intercept of R.E.8s');const g=fly(M),re=g.fight.planes.find(q=>q.unit==='raiders');ok(re&&re.gunner&&re.rear&&re.rear.range===400,'the R.E.8 carries its gunner (a Lewis, 400 m)');
  const me=g.me,dt=1/60;let shots0=re.shots,tracked=0,hits=0,far=0;
  for(let t=0;t<12;t+=dt){const back=new T.Vector3(0,1,0).applyQuaternion(re.p.quat).multiplyScalar(30).add(new T.Vector3(0,0,1).applyQuaternion(re.p.quat).multiplyScalar(t<8?220:600));
    me.pos.copy(re.p.pos).add(back);me.quat.copy(re.p.quat);me.speed=re.p.speed;const h0=g.mine.hp;g.fight.step(dt,false,{});g.S.step(dt);if(g.mine.hp<h0)hits++;if(re.mind.track&&t<8)tracked++;if(t>9&&re.mind.track)far++;}
  ok(re.shots>shots0+10&&tracked>200,'with a Fokker 220 m behind, the gunner tracks him and fires ('+(re.shots-shots0)+' rounds)');
  ok(hits>0,'and hits him ('+hits+' hits, skill '+re.skill+')');ok(far===0,'at 600 m he holds his fire');}
/* ---------- every mission has something to win, and the enemy its brief promises ---------- */
{/* every month of the war, every nation, every type of ours that nation flew that month, every task the menu offers for
    it (and the task left to chance), several seeds: with the game's models given, as the Air menu generates */
  const bad={},note=(k,tag)=>{(bad[k]=bad[k]||[]).push(tag);};let made=0,flyable=0;const kindsSeen={};
  for(let m=RO.month('1915-06');m<=RO.month('1918-11');m++){const date=RO.ym(m);for(const nat of ['GB','FR','DE','US','BE'])for(const ty of RO.at(nat,date).filter(t=>t.model)){
    const o={date,nation:nat,type:ty.id,role:ty.role,level:L,levelPath:'../levels/vale.json',models:MODELS},K=G.kinds(o);
    for(const kind of [''].concat(Object.keys(K)))for(let seed=1;seed<=4;seed++){const tag=date+' '+nat+' '+ty.id+' '+(kind||'any')+' seed '+seed,d=G.generate(Object.assign({},o,kind?{kind}:{},{seed}));made++;
      const c=d.campaign,foe=u=>u.side!==c.side;kindsSeen[c.kind]=(kindsSeen[c.kind]||0)+1;
      if(kind&&c.kind!==kind)note('a task the menu offered was not the one made',tag+' -> '+c.kind);
      if(!c.flyable)continue;flyable++;
      if(!d.objectives.some(x=>!x.optional))note('no objective that is not optional',tag);
      if(!d.win.length)note('nothing to win',tag);
      for(const id of d.win){const ob=d.objectives.find(x=>x.id===id);if(!ob)note('win names a missing objective',tag);else if(ob.kind==='destroy'&&!ob.units.every(u=>d.units.some(x=>x.id===u&&foe(x))))note('told to destroy what is not there',tag);}
      const planes=d.units.filter(u=>u.kind==='plane'&&foe(u)&&PS.get(u.type)),balloons=d.units.filter(u=>u.kind==='balloon'&&foe(u));
      /* what the words promise: "Expect ..." names enemy formations; these two tasks are about an enemy coming; a balloon attack is about their balloons */
      if(d.brief.some(l=>/^Expect /.test(l))&&!planes.length)note('the brief says to expect the enemy, and none is in the air',tag);
      if((c.kind==='balloon-defence'||c.kind==='intercept')&&!planes.length)note(c.kind+' with no enemy in the air',tag);
      if(c.kind==='balloon'&&!balloons.length)note('a balloon attack with no balloon',tag);
      if(MI.validate(d,L).length)note('not a valid mission',tag);}}}
  for(const [k,v] of Object.entries(bad))console.error('  '+v.length+' x '+k+', e.g. '+v.slice(0,3).join(' | '));
  ok(!Object.keys(bad).length,made+' missions generated for every month, nation, type of ours and task ('+flyable+' flyable): each has an objective that is not optional, something to win, and the enemy its brief promises');
  ok(G.KINDS.scout.every(k=>kindsSeen[k]>100)&&kindsSeen.recon>100&&kindsSeen.spotting>100,'every scout task and the two-seaters\' recon and spotting were among them, hundreds of each: '+JSON.stringify(kindsSeen));
  /* the case the review found: a German scout in early 1917, when the only Allied machine of ours at the front is a two-seater */
  const o={date:'1917-01',nation:'DE',type:'albatros-d3',role:'scout',level:L,levelPath:'../levels/vale.json',models:MODELS};
  ok(G.kinds(o)['balloon-defence']==null&&G.kinds(o).intercept!=null,'January 1917, Albatros D.III: no balloon defence is offered (no Allied scout of ours to come for the balloons), an intercept is');
  for(let seed=1;seed<=6;seed++){const d=G.generate(Object.assign({},o,{kind:'balloon-defence',seed}));if(!d.win.length||d.campaign.kind==='balloon-defence')ok(false,'asked for all the same (seed '+seed+'), another kind is made, with something to win: '+d.campaign.kind+' '+JSON.stringify(d.win));}
  ok(true,'asked for all the same, another kind is made in its place, with something to win');
  ok(G.kinds(Object.assign({},o,{models:undefined}))['balloon-defence']!=null,'with no list of models (every type counts as drawn) it is offered as before');}
console.log('missiongen: '+n+' checks passed');
