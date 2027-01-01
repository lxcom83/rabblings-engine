/* The surfaces of a map: every floor, ceiling and wall as flat faces, with storeys, stairs, slopes, openings and wall heights
   worked out. The editor's 3D view and the test play both draw from it. No Three.js and no screen here.
     RabShape.faces(m, {shown(s,i), sky, gap(x,y,d)}) -> [{k, s, i, d, p:[4 points x,y,z], uv, n:[own]}]
       k: floor, ceil, wall, step (the side of a higher floor), door, gate, half, secret, diag, tread, riser
   Points are in metres, x east, y up, z south. */
(function(root){
'use strict';
const E=root.RabMap||(typeof require!=='undefined'?require('./model.js'):null);
const KIND={'#':'wall',D:'door',G:'gate',h:'half',S:'secret'};
// the corner of a square that a cut corner leaves solid, and the sides that go with it
const SOLID={nw:[0,3],ne:[0,1],se:[2,1],sw:[2,3]},LINE={'/':[[0,1],[1,0]],'\\':[[0,0],[1,1]]};
const lineOf=g=>LINE[g==='nw'||g==='se'?'/':g==='ne'||g==='sw'?'\\':g];
const CORNER=[[0,0],[1,0],[1,1],[0,1]],DROP={nw:0,ne:1,se:2,sw:3};
function faces(m,o={}){const out=[],[w,h]=m.size,G=m.grid,shown=o.shown||(()=>true),put=(k,s,i,d,p,uv)=>out.push({k,s,i,d,p,uv:uv||[[0,0],[1,0],[1,1],[0,1]]});
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)m.storeys.forEach((S,s)=>{if(E.solid(m,s,x,y))return;const i=E.at(m,x,y);if(!shown(s,i))return;
    const F=(a,b)=>E.floorAt(m,s,x,y,a,b),C=E.ceilAt(m,s,x,y),g=S.diag&&S.diag[i],P=(a,b,Y)=>[(x+a)*G,Y,(y+b)*G],cut=g&&DROP[g]!==undefined?DROP[g]:-1;
    // floor and ceiling
    const flat=(k,H,up)=>{let c=CORNER.filter((_,q)=>q!==cut);if(c.length===3)c=[...c,c[2]];if(up)c=c.slice().reverse();put(k,s,i,-1,c.map(([a,b])=>P(a,b,H(a,b))),c);};
    const st=S.stair&&S.stair[i],cs=S.corners&&S.corners[i];
    if(st&&cs){const d=st-1,lo=F(...E.MID[(d+2)%4]),hi=F(...E.MID[d]),n=Math.max(2,Math.min(12,Math.round((hi-lo)/.22)));
      const at=(u,v)=>d===0?[v,1-u]:d===2?[1-v,u]:d===1?[u,v]:[1-u,1-v];          // u along the way up, v across it
      for(let k=0;k<n;k++){const Y=lo+(hi-lo)*(k+1)/n,Y0=lo+(hi-lo)*k/n,q=[[k/n,0],[k/n,1],[(k+1)/n,1],[(k+1)/n,0]].map(([u,v])=>at(u,v));put('tread',s,i,d,q.map(([a,b])=>P(a,b,Y)),q);
        const [A,B]=[at(k/n,0),at(k/n,1)];put('riser',s,i,d,[P(...A,Y0),P(...B,Y0),P(...B,Y),P(...A,Y)],[[0,Y0/G],[1,Y0/G],[1,Y/G],[0,Y/G]]);
        for(const v of [0,1]){const q0=at(k/n,v),q1=at((k+1)/n,v);put('riser',s,i,d,[P(...q0,Y0),P(...q1,Y),P(...q1,Y),P(...q0,Y)],[[0,0],[1/n,.1],[1/n,.1],[0,.1]]);}}}   // the ends of each step
    else flat('floor',F,true);
    flat('ceil',()=>C,false);
    if(g){const [a,b]=lineOf(g);put('diag',s,i,-1,[P(...a,F(...a)),P(...b,F(...b)),P(...b,C),P(...a,C)],[[0,F(...a)/G],[1,F(...b)/G],[1,C/G],[0,C/G]]);}
    // sides: whatever of this square's air has no air beside it, or a wall in the way
    for(let d=0;d<4;d++){if(cut>=0&&SOLID[g].includes(d))continue;if(o.gap&&o.gap(x,y,d))continue;const X=x+E.DIRS[d][0],Y=y+E.DIRS[d][1],into=E.inside(m,X,Y),[e0,e1]=E.SIDE[d],f=[F(...e0),F(...e1)],top=[C,C],air=[],shut=[];let any=false;
      if(!into&&m.links&&m.links[E.SIDES[d]]&&E.getEdge(m,s,x,y,d)==='.')continue;
      for(let q=0;q<m.storeys.length;q++){if(into&&!E.solid(m,q,X,Y)){any=true;const o2=([a,b])=>E.floorAt(m,q,X,Y,a-E.DIRS[d][0],b-E.DIRS[d][1]),c=E.ceilAt(m,q,X,Y);air.push([[o2(e0),o2(e1)],[c,c]]);}
        const e=E.getEdge(m,q,x,y,d);if(e!=='.'&&!(o.gate&&o.gate(q,x,y,d))){let v=E.wallSpan(m,q,x,y,d);if(v){const own=E.wallOf(m,q,x,y,d),lv=own&&own.high!=null;let lows=[v[0],v[0]];if(!lv&&q===s&&e!=='h')lows=[Math.min(f[0],v[0]),Math.min(f[1],v[0])];shut.push([lows,[v[1],v[1]],KIND[e]]);}}}
      const mean=v=>(v[0]+v[1])/2,cl=v=>[Math.max(f[0],Math.min(C,v[0])),Math.max(f[1],Math.min(C,v[1]))],pts=[f,top];for(const [a,b] of [...air,...shut])for(const v of [a,b])if(Math.max(...cl(v).map((q,k)=>q-f[k]))>.005&&Math.min(...cl(v))<C-.005)pts.push(cl(v));pts.sort((a,b)=>mean(a)-mean(b));
      for(let k=0;k+1<pts.length;k++){const a=pts[k],b=pts[k+1];if(Math.max(b[0]-a[0],b[1]-a[1])<.005)continue;const z=(mean(a)+mean(b))/2,wall=shut.find(q=>mean(q[0])<z&&mean(q[1])>z),open=air.some(q=>mean(q[0])<z&&mean(q[1])>z);if(!wall&&open)continue;
        const n=wall&&!o.exact?.015:0,q=([u,v])=>[u-E.DIRS[d][0]*n,v-E.DIRS[d][1]*n];   // a wall seen from both sides is two faces a hair apart
        put(wall?wall[2]:any?'step':'wall',s,i,d,[P(...q(e0),a[0]),P(...q(e1),a[1]),P(...q(e1),b[1]),P(...q(e0),b[0])],[[0,a[0]/G],[1,a[1]/G],[1,b[1]/G],[0,b[0]/G]]);}}});
  return out;}
const api={faces,lineOf,SOLID,DROP};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabShape=api;
})(typeof window!=='undefined'?window:globalThis);
