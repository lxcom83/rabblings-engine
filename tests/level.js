/* The Rabblings level and mission formats (levels/level.js, levels/mission.js) and the land generator (levels/landgen.js),
   with no game's files: node tests/level.js */
const LV=require('../levels/level.js'),MI=require('../levels/mission.js'),G=require('../levels/landgen.js'),fs=require('fs'),path=require('path');
let n=0;const ok=(c,m)=>{if(!c){console.error('FAILED: '+m);process.exit(1);}n++;};

/* the packings, each way */
const hs=Float32Array.from([0,.1,-.3,250.7,250.7,-4,1000,3.3]);
ok(LV.decode(LV.encode(hs,'delta'),hs.length).every((v,i)=>Math.abs(v-hs[i])<.051),'delta packing gives the heights back to a tenth of a metre');
ok(LV.decode(LV.encode(hs,'delta',{step:.25}),hs.length).every((v,i)=>Math.abs(v-hs[i])<.126),'and to its own step');
const ty=Uint8Array.from([0,0,0,1,2,2,4,4,4,4,0]),letters=['g','f','o','m','w'];
const r=LV.encode(ty,'rle',{letters});ok(r.data==='3gf2o4wg','run-length text is short and readable ('+r.data+')');
ok(LV.decode(r,ty.length,{letters,bytes:true}).every((v,i)=>v===ty[i]),'run-length text gives the types back');
let threw=false;try{LV.decode({encoding:'rle',data:'3g'},5,{letters});}catch(e){threw=/3 cells/.test(e.message);}ok(threw,'a short run-length text is an error that says so');
ok(LV.toB64(LV.fromB64('SGVsbG8=')).startsWith('SGVsbG8'),'base64 round trip');

/* the generator: the same seed, the same land */
const a=G.generate({seed:9,size:[48,40],cell:50,water:2}),b=G.generate({seed:9,size:[48,40],cell:50,water:2}),c=G.generate({seed:10,size:[48,40],cell:50,water:2});
ok(a.heights.length===49*41&&a.types.length===48*40,'the grids are the size asked');
ok(a.heights.every((v,i)=>v===b.heights[i])&&a.types.every((v,i)=>v===b.types[i]),'the same seed makes the same land, bit for bit');
ok(a.heights.some((v,i)=>v!==c.heights[i]),'another seed makes other land');
const rl=G.river(a,[[0,1000],[2400,1000]],{width:60,depth:3,valley:300});ok(LV.heightAt({land:a},1200,1000)<a.water&&LV.typeAt({land:a},1200,1000)==='water','a river is cut below the water and marked water');
const fh=G.flatten(a,{x:1200,y:400,length:600,width:100,heading:90},{margin:100});ok(Math.abs(LV.heightAt({land:a},1100,400)-fh)<.01&&Math.abs(LV.heightAt({land:a},1300,400)-fh)<.01,'an airfield is made flat');
/* a fixed fingerprint, so a change to the generator that changes its land is noticed (and the level made again) */
let sum=0;for(let i=0;i<b.heights.length;i++)sum=(sum*31+Math.round(b.heights[i]*10))%1000000007;for(const t of b.types)sum=(sum*7+t)%1000000007;
ok(sum===797736232,'the generator\'s land is the same as when the level was made (fingerprint '+sum+')');

/* a level written and read back */
const L={format:LV.FORMAT,id:'t',name:'Test',land:a,lines:[{kind:'river',points:rl.slice(0,3)}],places:[{kind:'airfield',id:'af',x:1200,y:400,runways:[{x:1200,y:400,length:500,width:30,heading:90}]}],
  objects:[{kind:'hangar',x:1100,y:500,heading:0,place:'af'}],points:[{kind:'nav',id:'p1',x:10,y:20}],areas:[{kind:'minefield',id:'mines',x:500,y:500,r:200}],scatter:[{kind:'tree',on:'forest',per_cell:2,seed:1}]};
ok(LV.validate(L).length===0,'a good level has no problems: '+LV.validate(L).join('; '));
const text=LV.stringify(L),back=LV.parse(text);
ok(back.land.heights.every((v,i)=>Math.abs(v-a.heights[i])<.051)&&back.land.types.every((v,i)=>v===a.types[i]),'the land comes back from the text');
ok(LV.stringify(back)===text,'written again it is the same text');
ok(text.split('\n').some(l=>/"kind":"hangar"/.test(l)&&l.trim().startsWith('{')),'an object sits on a line of its own');
ok(back.objects[0].place==='af'&&LV.find(back,'p1').x===10&&LV.find(back,'mines').r===200,'places, points and areas come back');
const bad=JSON.parse(JSON.stringify(L,(k,v)=>v instanceof Float32Array||v instanceof Uint8Array?Array.from(v):v));bad.land.heights=bad.land.heights.slice(1);bad.objects.push({kind:'tree',x:'here'},{kind:'hut',x:0,y:0,place:'nowhere'});bad.places.push({kind:'town',id:'af',x:0,y:0});
const probs=LV.validate(bad);
ok(probs.some(p=>/land.heights/.test(p))&&probs.some(p=>/x and y/.test(p))&&probs.some(p=>/nowhere/.test(p))&&probs.some(p=>/used twice/.test(p)),'a bad level\'s problems are named: '+probs.join('; '));
/* the sea: a level may be mostly under water, its sea bed negative heights */
const sea=G.generate({seed:3,size:[8,8],cell:500,water:0,height:0});for(let i=0;i<sea.heights.length;i++)sea.heights[i]=-40-i;
ok(LV.validate({format:LV.FORMAT,id:'sea',land:sea}).length===0&&LV.waterAt({land:sea},1000,1000)&&LV.parse(LV.stringify({format:LV.FORMAT,id:'sea',land:sea})).land.heights[5]===-45,'a sea bed below the water reads and writes');
/* rooms: the map editor's own maps carried through as they are */
const ED=require('../editor/model.js'),g=ED.newGame(8,8),RL={format:LV.FORMAT,id:'r',rooms:{maps:g.maps,start:g.start}};
ok(LV.validate(RL).length===0&&JSON.stringify(LV.parse(LV.stringify(RL)).rooms)===JSON.stringify(RL.rooms),'a level of rooms keeps the editor\'s maps exactly');

/* the shipped level and its missions */
const dir=path.join(__dirname,'..','skies'),vale=LV.parse(fs.readFileSync(path.join(dir,'levels','vale.json'),'utf8'));
ok(LV.validate(vale).length===0,'the Vale has no problems: '+LV.validate(vale).join('; '));
ok(vale.land.size[0]*vale.land.cell===40000,'the Vale is 40 km across');
ok(vale.places.filter(p=>p.kind==='airfield').length===2&&vale.places.filter(p=>p.kind==='town').length===3,'two airfields and three towns');
for(const f of JSON.parse(fs.readFileSync(path.join(dir,'missions','index.json'),'utf8')).missions){const M=MI.parse(fs.readFileSync(path.join(dir,'missions',f),'utf8'));
  ok(MI.validate(M,vale).length===0,f+' has no problems: '+MI.validate(M,vale).join('; '));
  const R=MI.resolve(M,vale);ok(R.units.every(u=>isFinite(u.at.x)&&isFinite(u.at.h)),f+': every unit is placed');ok(MI.parse(MI.stringify(M)).id===M.id,f+' round trip');}
/* on a runway: at its start, facing along it, on the ground */
const fr=MI.resolve(MI.parse(fs.readFileSync(path.join(dir,'missions','free-flight.json'),'utf8')),vale).units[0].at,ash=LV.find(vale,'ashby');
ok(fr.onGround&&fr.heading===70&&Math.abs(fr.h-LV.heightAt(vale,fr.x,fr.y))<.01&&Math.hypot(fr.x-ash.x,fr.y-ash.y)>500,'a runway start is on the ground at the runway\'s end, facing along it');
/* depth as well as height: a boat under the water */
const sub=MI.place({land:sea},{x:1000,y:1000,depth:30});ok(Math.abs(sub.h+30)<1e-9,'a place may be given as a depth below the water');

/* judging */
const JM=MI.read({format:MI.FORMAT,id:'j',level:'x',sides:[{id:'a'},{id:'b'}],player:'me',units:[{id:'me',side:'a',kind:'plane',start:{x:0,y:0}},{id:'foe',side:'b',kind:'plane',count:2,start:{x:0,y:0}},{id:'conv',side:'a',kind:'ship',count:3,start:{x:0,y:0}}],
  objectives:[{id:'k',kind:'destroy',units:['foe']},{id:'d',kind:'defend',units:['conv'],count:2},{id:'h',kind:'land',place:'af',after:['k'],optional:true},{id:'x',kind:'sink-tonnage',tons:5000,optional:true}]});
const dead={me:0,foe:0,conv:0},cnt={me:1,foe:2,conv:3},facts=o=>Object.assign({time:10,dead:id=>dead[id],count:id=>cnt[id],landed:()=>true,custom:ob=>ob.kind==='sink-tonnage'?'':''},o);
let J=MI.judge(JM,facts());ok(!J.won&&!J.lost&&J.state.h==='','nothing done yet; landing waits for its after');
dead.foe=2;J=MI.judge(JM,facts());ok(J.won&&J.state.k==='done'&&J.state.h==='done','both down is a win (the defended convoy kept)');
dead.conv=2;J=MI.judge(JM,facts());ok(J.lost&&!J.won,'losing two of the convoy loses');
dead.conv=0;dead.me=1;J=MI.judge(JM,facts());ok(J.lost,'the player lost is a loss');
dead.me=0;ok(MI.judge(MI.read(Object.assign({},JM,{lose:[{kind:'time',seconds:5}]})),facts()).lost,'a time limit');
ok(MI.validate(JM).some(p=>/level/.test(p))===false,'a mission of ships and planes checks out');
console.log('level: all '+n+' checks passed');
