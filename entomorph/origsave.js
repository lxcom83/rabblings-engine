/* Entomorph: the original's own saved games (SAVE1.DAT to SAVE30.DAT beside PLAGUE.EXE, SAVE0.DAT its running copy), read and written. FORMATS.md, "Saved games
   of the original", has the layout. Our own code; no browser needed.
     EntoOrigSave.is(bytes)                 -> true where it looks like one
     EntoOrigSave.read(bytes)               -> {name, thumb: {pal, px}, data}     data: what S.saveGame gives, for S.loadGame
     EntoOrigSave.write({name, thumb, data}) -> bytes */
(function(root){
'use strict';
const node=typeof module!=='undefined'&&module.exports,F=node?require('./formats.js'):root.EntoFormats,{u16,s16,u32,s32}=F;
const HEAD=12888,VARS=12994,WORLDS=18855,REC=260,SIZE=[0,260,168,26,80],TASKS=32000,ROUTES=6700,MOST=64,FIRST=16070;/* where the things themselves begin: behind the table and the room the original keeps after it */
const bad=()=>{throw new Error('This saved game of the original is damaged.');};
const b64={to(u){let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return typeof btoa==='function'?btoa(s):Buffer.from(u).toString('base64');},from(t){if(typeof atob==='function'){const s=atob(t),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u;}return new Uint8Array(Buffer.from(t,'base64'));}};
const packed=u=>b64.to(F.packBits(u)),unpacked=(t,n)=>F.unpackBits(b64.from(t),n);
const words=(b,o,n)=>{let s='';for(let i=0;i<n&&b[o+i];i++)s+=String.fromCharCode(b[o+i]);return s;};
const put16=(b,o,v)=>{b[o]=v;b[o+1]=v>>8;},put32=(b,o,v)=>{b[o]=v;b[o+1]=v>>8;b[o+2]=v>>16;b[o+3]=v>>24;},putWords=(b,o,n,s)=>{for(let i=0;i<n-1&&i<s.length;i++)b[o+i]=s.charCodeAt(i)&255;};

/* ---- what a thing is doing, 32 bytes: 0 state, 1 a, 3 b, 5 c, 7 d, 9 and 10 the script when it is done, 12 and 18 the scripts of meeting and leaving, 24 its route
   (-1 none; 0x4000 more: a new one is to be looked for), 26 where the route goes or when it began, 30 how it goes round things ---- */
const near=(b,o)=>{const f=b[o],r=u16(b,o+2);return f?{file:f,entry:b[o+1],r:r&0x3fff,blind:r&0x4000,who:s16(b,o+4)}:null;};
function task(b,o){const st=b[o],r=s16(b,o+24),t={state:st,a:s16(b,o+1),b:s16(b,o+3),c:s16(b,o+5),d:s16(b,o+7),doneFile:b[o+9],doneEntry:u16(b,o+10),in:near(b,o+12),out:near(b,o+18),route:r===-1?-1:r&0x3f,fresh:r!==-1&&!!(r&0x4000),gx:s16(b,o+26),gy:s16(b,o+28),avoid:u16(b,o+30),start:s32(b,o+26),hold:s32(b,o+5),keep:null};
  if(st===18){t.d=b[o+7];t.d2=b[o+8];}
  else if(st===26){t.in=t.out=null;t.route=-1;t.fresh=false;t.gx=t.gy=t.avoid=0;t.c=u16(b,o+5);if(!(t.c&0xf0)&&!(t.c&0x8000))t.keep={set:t.a,state:t.b,seq:b[o+13],y:s16(b,o+28),x:s16(b,o+26),z:s16(b,o+30)};}
  else if(st===30){t.keep=u16(b,o+26);t.c=u16(b,o+5);}
  return t;}
function putTask(b,o,t){b[o]=t.state;put16(b,o+1,t.a);put16(b,o+3,t.b);if([11,15,31,34].includes(t.state))put32(b,o+5,t.hold);else{put16(b,o+5,t.c);put16(b,o+7,t.d);}if(t.state===18){b[o+7]=t.d;b[o+8]=t.d2||0;}b[o+9]=t.doneFile;put16(b,o+10,t.doneEntry);
  for(const [q,p] of [[t.in,12],[t.out,18]])if(q){b[o+p]=q.file;b[o+p+1]=q.entry;put16(b,o+p+2,q.r|(q.blind?0x4000:0));put16(b,o+p+4,q.who);}
  put16(b,o+24,t.route<0?-1:t.route|(t.fresh?0x4000:0));if(t.state===24)put32(b,o+26,t.start);else{put16(b,o+26,t.gx);put16(b,o+28,t.gy);}put16(b,o+30,t.avoid);
  if(t.state===26&&t.keep){const k=t.keep;put16(b,o+1,k.set);put16(b,o+3,k.state);b[o+13]=k.seq;put16(b,o+26,k.x);put16(b,o+28,k.y);put16(b,o+30,k.z);}else if(t.state===30)put16(b,o+26,t.keep||0);}

/* ---- a world: blocks of 12 bytes (the next one's place, 0 none; room; how much is used) and what they hold ---- */
function blocks(b,at){const parts=[];let n=0,guard=0;for(let o=at;;){if(WORLDS+o+12>b.length||++guard>4096)bad();const next=u32(b,WORLDS+o),used=u32(b,WORLDS+o+8);if(used<12||WORLDS+o+used>b.length)bad();const p=b.subarray(WORLDS+o+12,WORLDS+o+used);parts.push(p);n+=p.length;if(!next)break;o=next;}const out=new Uint8Array(n);let q=0;for(const p of parts){out.set(p,q);q+=p.length;}return out;}
function readWorld(b,at){const d=blocks(b,at);if(d.length<16)bad();const size=u32(d,0),lens=[u32(d,8),u32(d,12),u32(d,4)];if(size<8006||size>1<<20||16+lens[0]+lens[1]+lens[2]>d.length)bad();let q=16;const next=(k,n)=>{const r=F.unpackBits(d.subarray(q,q+lens[k]),n);q+=lens[k];return r;};
  const T=next(0,TASKS),R=next(1,ROUTES),O=next(2,size),things=new Uint8Array(1000*REC),kind=new Uint8Array(1000),tasks=[],routes=[];
  for(let i=0;i<1000;i++){const o=6+8*i,a=u32(O,o),k=u16(O,o+6);if(!k||k>4)continue;if(a+SIZE[k]>size)bad();kind[i]=k;things.set(O.subarray(a,a+SIZE[k]),i*REC);const t=task(T,32*i);if(t.state||t.in||t.out)tasks.push([i,t]);}
  for(let k=0;k<50;k++){const o=134*k,n=s16(R,o);if(n<=0||n>30)continue;const pts=[];for(let j=0;j<n;j++)pts.push([s16(R,o+14+4*j),s16(R,o+16+4*j)]);routes.push([k,{n,at:s16(R,o+2),dir:s16(R,o+6),seen:s16(R,o+8),retry:s32(R,o+10),pts}]);}
  return {things:packed(things),kind:packed(kind),tasks,routes};}
function worldBytes(W){const things=unpacked(W.things,1000*REC),kind=unpacked(W.kind,1000),T=new Uint8Array(TASKS),R=new Uint8Array(ROUTES);let size=FIRST,n=0;for(let i=0;i<1000;i++){put16(T,32*i+24,-1);if(kind[i]){size+=SIZE[kind[i]];n++;}}
  for(const [i,t] of W.tasks)putTask(T,32*i,t);for(const [k,r] of W.routes){const o=134*k;put16(R,o,r.n);put16(R,o+2,r.at);put16(R,o+6,r.dir);put16(R,o+8,r.seen);put32(R,o+10,r.retry);r.pts.slice(0,30).forEach((p,j)=>{put16(R,o+14+4*j,p[0]);put16(R,o+16+4*j,p[1]);});}
  const O=new Uint8Array(size);put16(O,0,0x8001);put16(O,2,n);put16(O,4,8006);let at=FIRST;for(let i=0;i<1000;i++){const k=kind[i];if(!k)continue;put32(O,6+8*i,at);put16(O,10+8*i,SIZE[k]);put16(O,12+8*i,k);O.set(things.subarray(i*REC,i*REC+SIZE[k]),at);at+=SIZE[k];}
  const p=[T,R,O].map(F.packBits),len=p[0].length+p[1].length+p[2].length,out=new Uint8Array(28+len);put32(out,4,28+len);put32(out,8,28+len);put32(out,12,size);put32(out,16,p[2].length);put32(out,20,p[0].length);put32(out,24,p[1].length);let q=28;for(const x of p){out.set(x,q);q+=x.length;}return out;}

const is=b=>!!b&&b.length>WORLDS+28&&u16(b,0)===4&&u16(b,12502)>0&&u16(b,12502)<=MOST;
function read(b){if(!is(b))throw new Error('This is not a saved game of Entomorph.');const n=u16(b,12502),h=o=>s16(b,HEAD+o),worlds={};for(let i=0;i<n;i++)worlds[u16(b,12504+2*i)]=readWorld(b,u32(b,12632+4*i));
  const area=h(16);if(!worlds[area])bad();const GS=Array.from({length:80},(_,i)=>words(b,VARS+101+1600+800+42*i,42)),GN=b.slice(VARS+101,VARS+101+1600);
  const data={game:'entomorph',version:1,worlds,cam:{x:0,y:0},area,heroName:GS[1],difficulty:s16(GN,26),clock:s32(b,HEAD+6),seed:null,track:h(82)&255,countA:s32(b,HEAD+2),countB:h(0),quiet:h(58),pushing:h(54),strafe:!!h(80),held:h(40),
    hook:{file:h(20),entry:h(22),every:h(24),last:0},follow:h(70),later:h(72)?{file:h(72),entry:h(74)&0x7f,dark:!!(h(74)&0x80)}:null,pan:{obj:h(26),step:h(28),every:h(30),file:h(36),entry:h(38),next:s32(b,HEAD+32),there:false},faded:{amount:h(68),mode:h(66)},calm:0,fight:h(42),spare:1,
    vars:{GF:packed(b.subarray(VARS,VARS+101)),GN:packed(GN),GL:packed(b.subarray(VARS+1701,VARS+2501)),GS,arr:Array(40).fill(0)}};
  return {name:words(b,2,32)||'Saved game',thumb:{pal:b.slice(34,802),px:b.slice(802,12502)},data};}
function write(q){const D=q.data,ids=Object.keys(D.worlds).map(Number).sort((a,b)=>(b===D.area)-(a===D.area)||a-b);if(ids.length>MOST)throw new Error('This game has been to more places than the original can keep.');const parts=ids.map(n=>worldBytes(D.worlds[n])),out=new Uint8Array(WORLDS+parts.reduce((a,p)=>a+p.length,0)),h=(o,v)=>put16(out,HEAD+o,v);
  put16(out,0,4);putWords(out,2,32,q.name||'');if(q.thumb){out.set(q.thumb.pal.subarray(0,768),34);out.set(q.thumb.px.subarray(0,11700),802);}put16(out,12502,ids.length);let at=0;ids.forEach((n,i)=>{put16(out,12504+2*i,n);put32(out,12632+4*i,at);out.set(parts[i],WORLDS+at);at+=parts[i].length;});
  const P=D.pan,L=D.later,H=D.hook,set=q.settings||{};h(0,D.countB);put32(out,HEAD+2,D.countA);put32(out,HEAD+6,D.clock);h(10,2);h(12,2);h(14,1);h(16,D.area);h(20,H.file);h(22,H.entry);h(24,H.every);h(26,P.obj);h(28,P.step);h(30,P.every);put32(out,HEAD+32,P.next);h(36,P.file);h(38,P.entry);h(40,D.held);h(42,D.fight);h(54,D.pushing);h(58,D.quiet);
  h(60,(set.sound===0?0:1)|(set.music===0?0:2));h(62,set.soundVol==null?127:set.soundVol);h(64,set.musicVol==null?127:set.musicVol);h(66,D.faded.mode);h(68,D.faded.amount);h(70,D.follow);h(72,L?L.file:0);h(74,L?L.entry&0x7f|(L.dark?0x80:0):0);h(78,set.control==null?1:set.control);h(80,D.strafe?1:0);h(82,D.track);
  out.set(unpacked(D.vars.GF,101),VARS);const GN=unpacked(D.vars.GN,1600);put16(GN,26,D.difficulty);out.set(GN,VARS+101);out.set(unpacked(D.vars.GL,800),VARS+1701);D.vars.GS.forEach((s,i)=>{if(i<80)putWords(out,VARS+2501+42*i,42,s||'');});return out;}
const api={is,read,write};
if(node)module.exports=api;else root.EntoOrigSave=api;
})(typeof window!=='undefined'?window:globalThis);
