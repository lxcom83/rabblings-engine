/* A tiny made-up MechWarrior 2 archive for the tests: every byte is written here, nothing comes from the game. */
'use strict';
const cat=(...a)=>{const n=a.reduce((s,x)=>s+x.length,0),o=new Uint8Array(n);let p=0;for(const x of a){o.set(x,p);p+=x.length;}return o;};
const w=n=>{const b=new Uint8Array(n),d=new DataView(b.buffer);return {b,u16:(o,v)=>d.setUint16(o,v&65535,true),i32:(o,v)=>d.setInt32(o,v,true),s:(o,t)=>{for(let i=0;i<t.length;i++)b[o+i]=t.charCodeAt(i);}};};
/* a model: points [x,y,z], faces as lists of corners */
function model(points,faces,colour,name){const x=w(32+points.length*16+faces.length*12);let sum=0;const M=0x100000;x.s(0,'WTBO');x.s(8,name||'THING');x.u16(24,points.length);x.u16(26,faces.length);let o=32;
  for(const p of points){for(let k=0;k<3;k++)x.i32(o+4*k,p[k]);sum=(((sum+p[0]|0)+p[1]|0)+p[2]|0)%M;o+=16;}
  for(const f of faces){x.u16(o,colour);x.u16(o+2,f.length);let s=0;for(let k=0;k<4;k++){const v=k<f.length?f[k]:0;x.u16(o+4+2*k,v);s+=v;}sum=(sum+s+colour+f.length)%M;o+=12;}
  x.i32(4,sum);return x.b;}
const box=(a,b,c,d,e,f,colour,open)=>model([[a,b,c],[d,b,c],[d,b,f],[a,b,f],[a,e,c],[d,e,c],[d,e,f],[a,e,f]],[[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[4,5,6,7],[0,1,2,3]].filter((x,i)=>!(open||[]).includes(i)),colour||0x4ef0);
const quad=(x0,z0,x1,z1,y)=>model([[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]],[[0,1,2,3]],0x4ef0);
/* world-file parts */
const chunk=(tag,n,fill)=>{const x=w(8+n);x.s(0,tag);x.i32(4,8+n);fill&&fill(x);return x.b;};
const V=(x,o,v,k)=>{for(let i=0;i<3;i++)x.i32(o+4*i,Math.round(v[i]*(k||1)));};
const P={
  file:(...c)=>{const h=w(12);h.s(0,'BWD');return cat(h.b,...c);},
  incl:name=>chunk('INCL',12,x=>{x.u16(8,-1);x.s(10,name);}),
  obj:(id,poly,o)=>chunk('OBJ',52,x=>{o=o||{};x.u16(8,id);x.u16(10,o.parent==null?-1:o.parent);x.u16(12,o.kind==null?-1:o.kind);V(x,14,[1,1,1]);V(x,26,o.rot||[0,0,0],65536);V(x,38,o.pos||[0,0,0]);x.i32(52,o.draw||0);x.u16(56,poly);}),
  gt:(ids,hits,mask,name)=>chunk('GT',68,x=>{for(let i=0;i<8;i++)x.u16(8+2*i,ids[i]==null?-1:ids[i]);x.u16(24,hits);x.u16(26,mask);x.s(32,name);x.s(54,'crates');}),
  nav:(pos,name,o)=>chunk('NAVP',48,x=>{o=o||{};V(x,8,pos);x.i32(20,(o.heading||0)*65536);x.u16(24,1);x.u16(32,o.radius||0);x.u16(34,0x100);x.s(36,name);}),
  star:list=>chunk('STAR',list.length*24,x=>list.forEach((e,i)=>{x.b[8+i*24+4]=e;x.s(8+i*24+8,'line');})),
  form:()=>chunk('FTBL',76,x=>{x.s(8,'line');for(let i=0;i<5;i++)x.i32(24+i*12,i*2000);}),
  planet:air=>chunk('PLNT',air?56:32,x=>{x.i32(8,65536);if(air)x.i32(56,1);}),
  /* a path: [[x,y,z],[turn about x,y,z],ticks] for each place; a task: its kind, the object, its words */
  path:(name,keys)=>chunk('PTBL',64+28*keys.length,x=>{x.s(8,name);keys.forEach(([p,r,t],i)=>{V(x,72+28*i,p);V(x,84+28*i,r);x.i32(96+28*i,t);});}),
  task:(type,obj,words)=>chunk('TSK',8+words.length+6,x=>{x.u16(8,type);x.i32(10,0);x.s(14,obj+';'+words);}),
  mech:(star,name)=>chunk('GPS',92,x=>{x.u16(8,-1);x.u16(10,-1);x.b[12]=star;x.s(36,'TINY');x.s(45,'TINYMEK');x.s(54,name);}),
  part:(obj,section)=>chunk('OBJL',4,x=>{x.u16(8,obj);x.u16(10,section+1);}),gun:(obj,section)=>chunk('POFO',4,x=>{x.u16(8,obj);x.u16(10,section);}),
  legs:name=>chunk('ANIM',12,x=>{x.u16(8,-1);x.s(10,name);}),eye:obj=>chunk('EYEO',2,x=>x.u16(8,obj)),turner:obj=>chunk('THNG',2,x=>x.u16(8,obj)),
  /* orders: {kind, target, needs:[['S',no,star]], must, time, all, star, no, text} */
  orders:(star,time,list)=>chunk('MTBL',0x26-8+151*list.length,x=>{x.i32(8,star);x.i32(12,time);list.forEach((e,k)=>{const o=0x26+151*k;x.i32(o,e.kind);x.b[o+4]=e.hidden?0x48:0x56;x.b[o+6]=e.all?1:0;for(let i=0;i<8;i++){const p=o+10+4*i,n=(e.needs||[])[i];x.b[p]=n?n[0].charCodeAt(0):0x20;x.b[p+1]=n?n[1]:255;x.u16(p+2,n&&n[2]||0);}
    x.i32(o+0x2a,e.time==null?-1:e.time);x.b[o+0x2f]=e.must?0x4d:0x20;x.s(o+0x4a,e.target||'');x.u16(o+0x53,e.star||0);x.u16(o+0x55,e.no||0);const t=e.text||'';for(let i=0;i<t.length;i++)x.b[o+0x57+i]=256-t.charCodeAt(i);});})};
/* a design: weapons as [type, section] */
function mek(o){o=o||{};const ws=o.weapons||[[5,4]],x=w(0x158+8*ws.length);x.i32(0,50);x.i32(4,o.walk==null?5:o.walk);x.i32(8,o.jump||0);x.i32(12,o.sinks||12);x.i32(16,ws.length);
  for(let s=0;s<8;s++){const q=0x18+s*40;x.i32(q,20);x.i32(q+4,8);x.i32(q+8,15);let n=0;ws.forEach(([t,sec],i)=>{if(sec===s)x.u16(q+12+2*n++,t*100+i);});x.u16(q+36,n);x.u16(q+38,1);}
  ws.forEach(([t],i)=>x.i32(0x158+8*i,t*100+i));return x.b;}
/* the archive: {TYPE: {NAME: bytes}} */
function prj(types){const heads=[],body=[];let at=0x1a+24*(Object.keys(types).length+1);const put=b=>{const o=at;body.push(b);at+=b.length;return o;};
  for(const [t,list] of Object.entries(types)){const at2=[];Object.entries(list).forEach(([name,b],i)=>{const h=w(62);h.s(0,'DATA');h.u16(24,i+1);h.s(46,name);const r=cat(h.b,b);at2.push([put(r),r.length]);});
    const x=w(22+8*(at2.length+1));x.s(0,'INDX');x.u16(16,at2.length+1);at2.forEach(([o,n],i)=>{x.i32(22+8*(i+1),o);x.i32(26+8*(i+1),n);});heads.push([t,put(x.b),x.b.length]);}
  const h=w(0x1a+24*(heads.length+1));h.s(0,'PROJ');heads.forEach(([t,o,n],i)=>{h.s(0x1a+24*i,t);h.i32(0x1a+24*i+4,o);h.i32(0x1a+24*i+8,n);});return cat(h.b,...body);}
module.exports={cat,w,model,box,quad,P,mek,prj};
