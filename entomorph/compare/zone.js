// zone.js : every region the hero can step into, with a place just outside and the way in -> /tmp/sw/zone.json
const {make,run,O}=require('/root/t/head.js'),fs=require('fs');const W=JSON.parse(fs.readFileSync('/tmp/sw/where.json')),out={};let tot=0,no=0;
for(const w in W){if(!W[w]||w==24)continue;const S=make({seed:1});try{S.start(S.newGame({quiet:true,world:+w}));run(S,2);}catch(e){continue;}
const L=[];for(const i of S.zones){const r=S.kind[i]===3,F=S.uw(i,r?4:94);if(!(F&0x8000))continue;const m=S.b(i,r?2:49);if(!(m&0xe0))continue;const B=r?[S.w(i,18),S.w(i,20),S.w(i,22),S.w(i,24)]:S.box(i,0);if(B[2]-B[0]<4||B[3]-B[1]<4)continue;
 const h=S.boxState(8,0,0),cy=(h[0]+(h[2]-h[0]>>1))-S.w(8,8),cx=(h[1]+(h[3]-h[1]>>1))-S.w(8,10);let got=null;
 for(const t of [.5,.25,.75]){for(let f=0;f<4&&!got;f++){let X=B[1]+(B[3]-B[1])*t|0,Y=B[0]+(B[2]-B[0])*t|0;/* the middle of the hero there */if(f===0)Y=B[2]+12;else if(f===2)Y=B[0]-12;else if(f===1)X=B[1]-12;else X=B[3]+12;const x=X-cx,y=Y-cy,q=[h[0]-S.w(8,8)+y,h[1]-S.w(8,10)+x,h[2]-S.w(8,8)+y,h[3]-S.w(8,10)+x];
  if(q[0]<8||q[1]<8||S.blocked(q,8,0,1))continue;const d=16,p=[q[0]+(f===0?-d:f===2?d:0),q[1]+(f===1?d:f===3?-d:0),q[2]+(f===0?-d:f===2?d:0),q[3]+(f===1?d:f===3?-d:0)];if(S.blocked(p,8,0,1))continue;got=[x,y,f];}if(got)break;}
 if(got)L.push([i,F&0xfff,r?S.w(i,6):S.w(i,96),m,...got]);else no++;}
out[w]=L;tot+=L.length;process.stdout.write(w+':'+L.length+' ');}
console.log(tot,'no place',no);fs.writeFileSync('/tmp/sw/zone.json',JSON.stringify(out));
