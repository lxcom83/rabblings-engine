// way.js MISSIONFILE : the mission's fixed facts on the first line, then a way for every line {from,to,avoid}
const X=require('./world.js'),R=require('./pilot.js').route;
const s=X.go(process.argv[2],{design:'STM01STD'});
const T=t=>t.type==='mech'?{mech:s.units.findIndex(u=>u.g===t.m)}:t.type==='thing'?{thing:t.i,pos:s.spot(t.i)}:{nav:1,pos:t.n.pos,name:t.n.name,r:t.n.radius};
const l=s.orders.stars[0].list||s.orders.stars[0];
console.log(JSON.stringify({units:s.units.map(u=>({star:u.star,side:u.side,name:u.name,hip:u.B.hipY,enemy:(s.world.stars[u.star]||{}).enemy,still:!!u.still})),orders:l.map(e=>({i:e.i,kind:e.kind,must:!!e.mandatory,text:e.text||'',needs:(e.needs||[]).filter(n=>n.star===0&&n.when!=='F').map(n=>n.no),targets:(e.targets||[]).map(T)})),speed:Object.fromEntries(X.R.weapons.map(w=>[w.type,w.speed]))}));
require('readline').createInterface({input:process.stdin}).on('line',q=>{q=JSON.parse(q);const p=R(s,q.from,q.to,q.near||1500,q.avoid||null);console.log(JSON.stringify({left:p.left,path:p.map(a=>[a[0],a[1],a[2]])}));});
