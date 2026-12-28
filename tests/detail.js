/* The shared detail levels (render/detail.js): the size on the screen grows with zoom, the switch sizes and their hold,
   the missing copies' stand-ins, the hero slots by quality setting, the scene budget easing in and out, and the games'
   crowds (scenery, traffic) and models (a plane's far copies, posed with it) going by it. No browser:  node tests/detail.js */
global.window=global;global.THREE=require('../lib/three/three.min.js');
const T=THREE,RD=global.RabDetail=require('../render/detail.js');
let n=0;const ok=(c,m)=>{if(!c){console.error('FAILED: '+m);process.exit(1);}n++;if(process.argv.includes('-v'))console.log('ok  '+m);};
const cam=fov=>{const c=new T.PerspectiveCamera(fov,16/9,.5,1e5);c.position.set(0,0,0);c.updateMatrixWorld();return c;};
const at=new T.Vector3(0,0,-1500);

/* ----- the size on the screen ----- */
{const wide=RD.pixels(cam(60),at,65,1080),scope=RD.pixels(cam(44/6),at,65,1080);
  ok(wide>70&&wide<90,'a 130 m freighter 1.5 km off, at 60 degrees: '+wide.toFixed(0)+' px tall');
  ok(scope>wide*7,'through a x6 periscope (7.3 degrees) she is '+scope.toFixed(0)+' px, '+(scope/wide).toFixed(1)+' times as big');
  ok(RD.choose(wide)===1&&RD.choose(scope)===0,'so the full model through the glass, her _lod1 without it, at the same distance');
  const c=cam(60);c.zoom=4;ok(Math.abs(RD.pixels(c,at,65,1080)-wide*4)<1,'a camera\'s own zoom counts too');
  ok(Math.abs(RD.pixels(cam(60),at,65,540)-wide/2)<.01,'and half the screen\'s height, half the pixels');
  ok(Math.abs(RD.pixelsAt(cam(60),1500,65,1080)-wide)<.01,'pixelsAt, the distance known, is the same');
  ok(RD.pixels(cam(60),new T.Vector3(0,0,-1),5,1080)===Infinity,'the camera inside it: as big as can be');}

/* ----- the switch sizes, and the hold at each ----- */
{const C=RD.choose;ok(C(200)===0&&C(100)===1&&C(20)===2&&C(3)===3,'150, 40 and 8 px: LOD0, _lod1, _lod2, the dot');
  ok(C(145,0)===0&&C(125,0)===1,'from LOD0 it holds on down to 15% under 150 px (145 px still LOD0, 125 px _lod1)');
  ok(C(160,1)===1&&C(175,1)===0,'from _lod1 it goes back up only past 15% over (160 px stays, 175 px LOD0)');
  ok(C(36,1)===1&&C(30,1)===2&&C(44,2)===2&&C(47,2)===1,'the same at 40 px');
  ok(C(7,2)===2&&C(6,2)===3&&C(9,3)===3&&C(10,3)===2,'and at 8 px');
  let lv=null,flips=0;for(let i=0;i<400;i++){const px=150+Math.sin(i*.7)*12,was=lv;lv=C(px,lv);if(was!=null&&lv!==was)flips++;}
  ok(flips===0,'a size wobbling 12 px about the switch does not flicker ('+flips+' changes)');
  ok(C(1000,null,{min:1})===1,'a model that may not be above _lod1 stays there, however big');
  ok(C(200,null,{scale:2})===1&&C(310,null,{scale:2})===0,'the budget\'s multiplier of 2: LOD0 only above 300 px');
  ok(C(40,null,{bias:.25})===0&&C(30,null,{bias:.25})===1,'a kind\'s own bias of a quarter: LOD0 above 37.5 px');}

/* ----- the stand-ins for missing copies ----- */
{const F=RD.fallback,a={},b={},c={};
  ok(F([a,b,c],2)===2&&F([a,b,null],2)===1&&F([a,null,null],2)===0,'no _lod2, the _lod1; no _lod1 either, the full model');
  ok(F([a,null,c],1)===0,'no _lod1 at the middle distance: the full model');
  ok(F([a,b,c],3)===2&&F([a,b,null],3)===1,'the dot falls to the lowest copy there is');}

/* ----- the hero slots ----- */
const plane=r=>{const g=new T.Group(),L=[new T.Group(),new T.Group(),new T.Group()];for(const x of L)g.add(x);g.userData.L=L;g.userData.r=r;return g;};
function scene(q,o={}){const D=RD.create({quality:()=>q}),c=cam(60),hs=[];
  const me=plane(5);me.position.set(0,0,-8);const hm=D.track(me,{levels:me.userData.L,radius:5,player:true});
  /* twelve others, all near enough for LOD0 by size: 4 m planes 10 .. 21 m off */
  for(let i=0;i<12;i++){const g=plane(4);g.position.set(i%2?6:-6,0,-10-i);hs.push(D.track(g,{levels:g.userData.L,radius:4,important:o.imp&&o.imp[i]||0}));}
  D.begin(c,1080);D.update();return {D,hm,hs,me};}
for(const [q,N] of [['low',1],['medium',4],['high',8]]){const {D,hm,hs}=scene(q),full=hs.filter(h=>h.shown===0).length;
  ok(hm.shown===0,q+': your own craft is the full model');
  ok(D.heroes===N&&full===N-1,q+': '+N+' hero slots, counting yours ('+full+' others at LOD0)');
  ok(hs.filter(h=>!h.hero).every(h=>h.shown===1),q+': every other plane its _lod1, however close');}
{const {hs}=scene('medium',{imp:{11:2,10:1}});ok(hs[11].hero&&hs[10].hero&&hs[11].shown===0,'the target and a wingman, though furthest off, take the first slots');
  ok(hs[0].hero&&!hs[2].hero,'then the biggest on the screen');}
{const {D,hm,me}=scene('low');me.position.set(0,0,-90000);D.update();ok(hm.shown===0,'yours is the full model even as a speck');
  const D2=RD.create({quality:()=>'high'}),g=plane(4);g.position.set(0,0,-5000);const h=D2.track(g,{levels:[g.userData.L[0],g.userData.L[1],null],radius:4,dot:'hide'});
  D2.begin(cam(60),1080);D2.update();ok(h.level===3&&h.shown===-1&&!g.userData.L[0].visible&&!g.userData.L[1].visible,'a speck where the game draws its own dot: hidden');
  h.important=2;D2.update();ok(h.shown===1,'unless it matters (the target): then its lowest copy, never hidden');
  const g2=plane(4);g2.position.set(0,0,-900);const h2=D2.track(g2,{levels:[g2.userData.L[0],g2.userData.L[1],null],radius:4});D2.update();
  ok(h2.level===2&&h2.shown===1&&g2.userData.L[1].visible&&!g2.userData.L[0].visible,'a plane with no _lod2 at that size: its _lod1 shown, the others hidden');
  g2.visible=false;D2.update();ok(D2.heroes===1,'a model hidden by its game takes no hero slot');D2.untrack(g2);ok(D2.tracked===1,'untracked, it is gone from the list');}
{const D=RD.create({quality:()=>'nonsense'});ok(D.quality()==='high'&&RD.SETTINGS.low.tris===300000&&RD.SETTINGS.medium.tris===800000&&RD.SETTINGS.high.tris===2e6,'the budgets 300k, 800k and 2M triangles; an unknown setting is High');}

/* ----- the scene budget ----- */
{const D=RD.create({quality:()=>'medium'}),s=[];for(let i=0;i<60;i++){D.end(1.6e6);s.push(D.scale);}
  ok(s[0]>1&&s[0]<1.05,'over budget, the multiplier rises a little at a time ('+s[0].toFixed(3)+' after one frame)');
  ok(s.every((x,i)=>!i||x>=s[i-1])&&s[59]>2.5,'and on, frame by frame ('+s[59].toFixed(2)+' after 60)');
  for(let i=0;i<400;i++)D.end(1.6e6);ok(D.scale<=RD.MAXSCALE,'never past '+RD.MAXSCALE);
  const hi=D.scale;D.end(7e5);ok(D.scale===hi,'just under budget (700k of 800k): it holds');
  const e=[];for(let i=0;i<600;i++){D.end(2e5);e.push(D.scale);}
  ok(e[0]<hi&&e[0]>hi*.95,'well under, it eases back a little at a time ('+e[0].toFixed(2)+')');
  ok(e[599]===1&&D.step===1,'and back to 1 in the end');
  D.scale=1.3;D.end(7e5);ok(D.step===1.25,'the step for the crowds: the multiplier in quarters ('+D.step+')');
  /* it moves the switch: what was the full model falls to its _lod1, but the target does not */
  const D2=RD.create({quality:()=>'high'}),a=plane(4),b=plane(4);a.position.set(-5,0,-15);b.position.set(5,0,-15);const ha=D2.track(a,{levels:a.userData.L,radius:4}),hb=D2.track(b,{levels:b.userData.L,radius:4,important:2});
  D2.begin(cam(60),1080);D2.update();ok(ha.shown===0&&hb.shown===0,'two heroes at '+ha.px.toFixed(0)+' px: both the full model');
  for(let i=0;i<80;i++)D2.end(5e6);D2.update();ok(ha.shown===1&&hb.shown===0,'over budget: the one falls to its _lod1 (multiplier '+D2.scale.toFixed(2)+'), the target keeps its full model');
  ok(D2.level(200,null)>0&&D2.level(200,null,{important:true})===0,'D.level: the budget counts, but not for what matters');
  const st=D2.stats();ok(st.budget===2e6&&st.tris===5e6&&st.levels[0]===1&&st.levels[1]===1,'stats: '+JSON.stringify(st));}

/* ----- a plane's far copies (flight/planemodel.js): one shown at a time, the moving parts posed with the full model ----- */
{const PM=require('../flight/planemodel.js'),mk=s=>{const g=new T.Group(),m=new T.MeshStandardMaterial();for(const nm of ['body','prop','rudder','elevator']){const x=new T.Mesh(new T.BoxGeometry(s,s,s),m);x.name=nm;g.add(x);}g.getObjectByName('prop').position.set(0,0,-3);return g;};
  const full=mk(1),lod1=mk(.5),copy=PM.make(T,full,{lod1,lod2:null}),L=copy.userData.levels;
  ok(L&&L[0]&&L[1]&&L[2]===null&&L[0].visible&&!L[1].visible,'made with its _lod1: levels [full, lod1, none], the full model shown at first');
  ok(copy.getObjectByName('body')===copy.userData.parts.body.node&&L[0].getObjectByName('rudder')===copy.userData.parts.rudder.node,'its moving parts are the full model\'s');
  PM.pose(copy,{yaw:1,throttle:1,dt:1});const r0=copy.userData.parts.rudder.node.quaternion,r1=L[1].getObjectByName('rudder').quaternion;
  ok(r0.angleTo(new T.Quaternion())>.1&&r0.angleTo(r1)<1e-6,'posed: the far copy\'s rudder follows the full model\'s');
  const discs=[];copy.traverse(x=>{if(x.name==='prop-disc')discs.push(x);});ok(discs.length===2&&discs.every(d=>d.visible),'each copy its own propeller blur, shown together at speed');
  const plain=PM.make(T,full,{});ok(!plain.userData.levels&&plain.getObjectByName('body').parent===plain,'made without far copies, as before: no levels, the same tree');
  const D=RD.create({quality:()=>'high'});copy.position.set(0,0,-400);const h=D.track(copy,{levels:L,radius:4.3});D.begin(cam(60),1080);D.update();
  ok(h.shown===1&&!L[0].visible&&L[1].visible,'tracked 400 m off: its _lod1 shown');
  D.begin(cam(5),1080);D.update();ok(h.shown===0&&L[0].visible&&!L[1].visible,'through a zoomed sight (5 degrees): its full model');}

/* ----- the crowds: scenery and traffic go by it, as before at the normal view ----- */
{const RS=require('../flight/scatter.js'),geo=t=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(t*9),3));return g;};
  const info={size:[12,12,14],tris:252,far:26,group:'tree'},pack={texture:null,kinds:{'tree-oak':{info,near:geo(252),far:geo(26),lod2:geo(6)}}};
  const D=RD.create({quality:()=>'high'}),S=RS.create(T,{pack,detail:D,near:700,far:3500});
  const list=[];for(let i=0;i<40;i++)list.push({id:'t'+i,kind:'tree-oak',x:i*100-2000,z:-1200});S.add(list);
  const c=new T.PerspectiveCamera(60,16/9,.5,1e5);c.position.set(0,20,0);c.lookAt(0,0,-1200);c.updateMatrixWorld();S.ready(0,0);S.update(c,0);const a=S.stats();
  ok(a.near===0&&a.far>0,'trees 1.2 km off at the normal view: the far copy ('+a.near+' near, '+a.far+' far, '+a.lod2+' _lod2)');
  c.fov=8;c.updateProjectionMatrix();S.update(c,0);const b=S.stats();ok(b.near>0,'through binoculars (8 degrees): the near copy ('+b.near+' near)');
  c.fov=60;c.updateProjectionMatrix();c.position.set(0,20,1900);c.lookAt(0,0,-1200);S.ready(0,1900);for(let i=0;i<3;i++)S.update(c,0);const f=S.stats();
  ok(f.lod2>0,'far off, the pack\'s _lod2 ('+f.lod2+')');
  const S2=RS.create(T,{pack:{texture:null,kinds:{'tree-oak':{info,near:geo(252),far:geo(26)}}},detail:D,near:700,far:3500});S2.add(list);S2.ready(0,1900);S2.update(c,0);const g=S2.stats();
  ok(g.lod2===0&&g.far>0,'a pack with no _lod2: its far copy stands in ('+g.far+')');}
{const TR=require('../flight/traffic.js');ok(TR.create&&TR.RANGE.high.near===700,'the traffic keeps its ranges, as its near copy\'s distance at the normal view');}
/* ----- each model folder's lods.json names just the far copies that are there, so none missing is ever fetched ----- */
{const fs=require('fs'),path=require('path');for(const d of ['flight/models','deep/models']){const dir=path.join(__dirname,'..',d),j=JSON.parse(fs.readFileSync(path.join(dir,'lods.json'),'utf8')),files=fs.readdirSync(dir);
  for(const k of ['lod1','lod2']){const there=files.filter(f=>f.endsWith('_'+k+'.glb')).map(f=>f.slice(0,-k.length-5)).sort();
    ok(JSON.stringify(there)===JSON.stringify((j[k]||[]).slice().sort()),d+'/lods.json lists its '+there.length+' _'+k+' copies, no more');}}}
console.log('detail: all '+n+' checks passed');
