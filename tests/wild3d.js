/* Standing woods (render/wild3d.js): the sum without a screen, and its data. Run: node tests/wild3d.js */
const W=require('../render/wild3d.js'),T=JSON.parse(require('fs').readFileSync(__dirname+'/../art/land/things.json'));let n=0;const ok=(c,m)=>{if(!c){console.error('FAILED: '+m);process.exit(1);}n++;};
const L=[[.5,.5,.1],[.05,.95,.05]],a=W.within(L,100,0,0,200,200);ok(a.length===8&&a[0][2]===10,'two things in each of four patches');
const b=W.within(L,100,-100,-100,100,100),c=W.within(L,100,0,0,100,100);ok(c.every(p=>b.some(q=>q[0]===p[0]&&q[1]===p[1])),'a tree stands in the same place from wherever it is seen');ok(W.within(L,100,0,0,1,1).length===0,'nothing where nothing is');
for(const k of ['forest','hills'])ok(T[k].length>8&&T[k].every(t=>t[0]>=0&&t[0]<1&&t[1]>=0&&t[1]<1&&t[2]>0&&t[2]<.3),'the '+k+' picture\'s things are in its patch');console.log('wild3d: '+n+' checks passed');
