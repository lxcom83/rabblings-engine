// ent.js : every entry of every script, hung on something the hero can use in a world that uses that script -> /tmp/sw/ent.json, and the input files
const {make,run,O}=require('/root/t/head.js'),fs=require('fs');const N=JSON.parse(fs.readFileSync('/tmp/sw/near.json'));
const use={},put=(f,w,n=1)=>{if(!f||f===999)return;(use[f]=use[f]||{})[w]=(use[f][w]||0)+n;},carry={};
for(const w in N){const S=make({seed:1});S.start(S.newGame({quiet:true,world:+w}));run(S,2);put(S.world.start.file,w,5);
 for(let i=9;i<1000;i++){const k=S.kind[i];if(k===3)put(S.uw(i,4)&0xfff,w);else if(k===1||k===2){put(S.uw(i,108)&0xfff,w);if(S.w(i,42)&16)put(S.uw(i,94)&0xfff,w);}}
 for(const p of S.world.paths)for(const q of p.points)put(q.file&0xfff,w);
 const c=N[w].filter(q=>S.uw(q[0],108)&0xfff&&(S.uw(q[0],108)&0xfff)!==999&&!q[3]&&S.kind[q[0]]===1)[0]||N[w].filter(q=>S.uw(q[0],108)&0xfff&&(S.uw(q[0],108)&0xfff)!==999&&!q[3])[0];if(c)carry[w]=c;const good='/tmp/sw/carr/'+w+'.json';if(fs.existsSync(good)){const l=JSON.parse(fs.readFileSync(good)).filter(q=>S.kind[q[0]]===1||S.kind[q[0]]===2);if(l.length)carry[w]=l.find(q=>S.kind[q[0]]===1)||l[0];}}
const G='/root/ento/spec/gpl/',calls={},ents={};for(const f of fs.readdirSync(G)){const n=+f.match(/\d+/)[0],t=fs.readFileSync(G+f,'utf8');ents[n]=[...t.matchAll(/^; entry (\d+) ->/gm)].map(m=>+m[1]);calls[n]=[...new Set([...t.matchAll(/CALL (\d+),/g)].map(m=>+m[1]))];}
for(let r=0;r<3;r++)for(const f in calls)for(const c of calls[f])if(use[f]&&(!use[c]||r))for(const w in use[f])if(!use[c]||!use[c][w])put(c,w,.01);
const KEY=[0x40,0x200,0x80,0x100],L=[];let no=[];const V=+(process.env.V||1);let s=V>1?V*977:7;const rnd=n=>{s=Math.imul(s,1103515245)+12345>>>0;return (s>>>8)%n;};
for(const f in ents){const ws=Object.entries(use[f]||{}).filter(q=>carry[q[0]]).sort((a,b)=>b[1]-a[1]).map(q=>+q[0]);if(!ws.length){no.push(f);continue;}
 for(const e of ents[f]){const w=ws[(e+V-1)%Math.min(3,ws.length)],c=carry[w],id=`${V>1?'v'+V+'q':'e'}${f}x${e}`,d=KEY[c[6]];L.push([w,id]);
  const rows=()=>{const q=[];for(let i=0;i<230;i++){const low=rnd(5)===0,x=low?100+rnd(420):130+rnd(330),y=low?410+rnd(60):180+rnd(195);q.push([x,y,0,0,0],[x,y,1,0,0]);}return q;};
  const P=V>2?[[6,0],[4,0],[20,0],[30,0],[40,0],[60,0],[60,d],[60,0]]:[[6,0],[8,d],[4,0],[4,0x8000],[20,0],[30,0],[40,0],[60,0],[60,d],[60,0]];
  fs.writeFileSync(`/tmp/pl/i${w}_${id}.json`,JSON.stringify(P.map(([n,k])=>[n,k,0,320,210,0,rows()])));fs.writeFileSync(`/tmp/pl/w${w}_${id}.json`,JSON.stringify([c[4],c[5]]));
  const g=[];for(let i=0;i<101;i++)g.push(((e+V-1)%2?rnd(256):0).toString(16).padStart(2,'0'));fs.writeFileSync(`/tmp/pl/g${w}_${id}.json`,JSON.stringify({flags:g.join(''),thing:c[0],file:+f,entry:e,...(V>2?{act:1}:{})}));}}
console.log(L.length,'no world for',no.join(),'carriers',JSON.stringify(Object.fromEntries(Object.entries(carry).map(q=>[q[0],q[1][0]]))));fs.writeFileSync(`/tmp/sw/ent${V>1?V:''}.json`,JSON.stringify(L.sort((a,b)=>a[0]-b[0])));
