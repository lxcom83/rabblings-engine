// near.js : every thing one can use, with a place to stand and a way to face it -> /tmp/sw/near.json
const {make,run,O}=require('/root/t/head.js'),fs=require('fs');const W=JSON.parse(fs.readFileSync('/tmp/sw/where.json')),out={};let tot=0,no=0;const DIR=[[0,1],[-1,0],[0,-1],[1,0]];// facing 0 north: stand south
for(const w in W){if(!W[w]||w==24)continue;const S=make({seed:1});try{S.start(S.newGame({quiet:true,world:+w}));run(S,2);}catch(e){continue;}
const L=[];for(let i=9;i<1000;i++){if(S.kind[i]!==1&&S.kind[i]!==2)continue;if(S.w(i,40)&0x2400||S.w(i,108)&0x1000&&!(S.w(i,42)&3))continue;const c=S.b(i,O.SORT),fl=S.w(i,42)&3;if(!fl&&![7,9,10,12,3].includes(c)&&S.kind[i]!==1)continue;
 const B=S.box(i,0);let got=null;for(let f=0;f<4&&!got;f++)for(const gap of [14,20,26]){const h=S.relState(8,0,1);const mx=B[1]+B[3]>>1,my=B[0]+B[2]>>1;let x,y;if(f===0){x=mx;y=B[2]+gap-h[0];}else if(f===2){x=mx;y=B[0]-gap-h[2];}else if(f===1){y=my-(h[0]+h[2]>>1);x=B[1]-gap-h[3];}else{y=my-(h[0]+h[2]>>1);x=B[3]+gap-h[1];}
  const q=[h[0]+y,h[1]+x,h[2]+y,h[3]+x];if(q[0]<8||q[1]<8||S.blocked(q,8,0,1))continue;/* facing: 0 up 1 right 2 down 3 left */got=[x,y,f];break;}
 if(got)L.push([i,S.w(i,136),c,fl,...got]);else no++;}
out[w]=L;tot+=L.length;console.log(w,L.length,L.filter(q=>q[3]).length);}
console.log(tot,'no place',no);fs.writeFileSync('/tmp/sw/near.json',JSON.stringify(out));
