/* The Rabblings menu (ui/menu.js): the part with no page in it. Run: node tests/menu.js */
const M=require('../ui/menu.js');let n=0;const ok=(c,m)=>{if(!c){console.error('FAILED: '+m);process.exit(1);}n++;};
const P=M.pending();
ok(P.size===0,'starts with nothing waiting');
P.put('a',1,2);ok(P.size===1&&P.get('a',1)===2&&P.has('a'),'a change waits');
P.put('b',5,5);ok(P.size===1&&P.get('b',5)===5&&!P.has('b'),'choosing what is already set is not a change');
P.put('a',1,1);ok(P.size===0,'putting a setting back clears it');
P.put('x',0,1);P.put('y',0,2);const seen=[];P.each((k,v)=>seen.push(k+v));ok(seen.join()==='x1,y2','every waiting change is handed over once');
P.clear();ok(P.size===0,'clear leaves nothing waiting');
const s={a:'r',b:'r',c:'c'};
ok(M.levelOf(['a','b','c'],k=>s[k])===2,'the slider reads the first two on Rabblings');
ok(M.levelOf(['c','a'],k=>s[k])===null,'a mix of the two is not a slider level');
ok(M.levelOf([],k=>s[k])===0,'no options is Classic');
ok(M.KEY==='F10'&&M.TABS.length===8&&M.TABS[7][0]==='test'&&M.TABS[0][0]==='how'&&M.TABS[1][0]==='realism','the key and the eight tabs (Testing last, shown only when a game gives it rows), How it plays first, Realism a tab of its own beside it');
/* realism (cfg.realism) kept apart from the look: its slider's places and settings, by the shared flight realism (flight/realism.js menu) */
const FR=require('../flight/realism.js'),R=FR.menu({game:'t',get:()=>FR.normal(null),set:()=>{}});
ok(R.settings.length===11&&R.settings.every(x=>x.name&&x.tip&&x.values.length>=2&&x.values.every(v=>v[1]&&v[1].split(' ').length<=2&&v[2])),'every realism setting on its own, a word or two for each choice, each with its hover tip');
ok(M.realPlace(R,FR.PLACES[0])===0&&M.realPlace(R,FR.PLACES[4])===4,'the Realism slider reads Low and High');
const mixd=Object.assign({},FR.PLACES[1],{torque:FR.PLACES[1].torque==='on'?'off':'on'});ok(M.realPlace(R,mixd)===-1,'one setting changed alone is the player\'s own mix');
for(let i=0;i<5;i++){const p=M.realPreset(R,i,Object.assign({look:'r'},FR.PLACES[0]));ok(p.look==='r'&&M.realPlace(R,p)===i,'the Realism slider\'s place '+i+' sets every setting and leaves anything else (the look) as it is');}
/* a setting a game adds (here a Start one) is kept by the slider and changed only on its own */
const R2=FR.menu({game:'t',extra:[{id:'start',name:'Start',tip:'t',def:'field',values:[['field','On the field','a'],['air','In the air','b']]}],get:()=>Object.assign(FR.normal(null),{start:'air'}),set:()=>{}});
ok(R2.settings.length===12&&R2.preset(0,R2.get()).start==='air'&&M.realPlace(R2,Object.assign({},FR.PLACES[3],{start:'field'}))===3,'a game\'s own realism setting is kept by the slider and does not make a mix');
ok(M.nearest(R.settings.find(x=>x.id==='skill').values,.6)===.5&&M.same(.5,.5000001)&&!M.same('on','off'),'an enemy skill between steps shows on the nearest');
/* the look's options in the flight games hold nothing of realism or difficulty */
const RIDS=FR.SETTINGS.map(x=>x.id).concat(['start','difficulty','skill','torque','realism']);
for(const f of ['../redbaron/rblook.js','../aces/aoelook.js']){let L;try{L=require(f);}catch(e){L=null;}
  if(L&&L.OPTS)ok(L.OPTS.every(o=>!RIDS.includes(o.k)&&!/stall|torque|difficult|skill|in the air|ammo|rounds|fuel|damage/i.test(o.name+' '+o.c+' '+o.r)),f+': no look option changes realism or difficulty ('+L.OPTS.map(o=>o.k)+')');}
console.log('menu: all '+n+' checks passed');
