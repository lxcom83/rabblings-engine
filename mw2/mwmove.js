/* Rabblings engine: MechWarrior 2, the moving parts of a world: trains, traffic, cranes, lifts, landing dropships,
   practice targets, turning dishes and blinking lights. Our own code (see FORMATS.md, "Tasks and paths").
     MWMOVE.create(world) -> {step(ticks, x, z), stop(node, ticks), lay(size), nodes, lights}
   x and z are where the player is: a mission's ground litter and snow go with him.
   Where a thing is depends only on the time, so a save needs nothing but the clock and when each one was stopped. */
(function(root){
'use strict';
const W=root.MWWORLD||(typeof require==='function'?require('./mwworld.js'):null);
const RAD=Math.PI/180,SOFT=.27*182,wrap=a=>((a%360)+540)%360-180,num=v=>Number.isFinite(+v)?+v:0;
/* task 0: a steady turn, so many degrees in so many seconds */
function spin(n,args,at){const by=[0,1,2].map(i=>num(args[i])),T=(num(args[3])||1)*182,base=n.local;return t=>W.mul(at?at(t):base,W.turn(by.map(a=>a*t/T%360)));}
/* task 2: round and round a circle: its radius, and the seconds one round takes. A thing with several of them flies all
   of them at once, and turns by all of them together. One that would go faster than 327.68 m a second goes that fast
   backwards: the program's number overflows (game) */
function circles(n,all){const C=all.map(a=>[num(a[0]),num(a[1])*182,num(a[2])]).filter(c=>c[1]&&c[2]).map(([r,T])=>[Math.abs(r/T)*360*RAD*182<32768?r:-32768*T/182/360/RAD,T]);if(!C.length)return null;const s=W.size(n.scale);
  return t=>{let x=n.pos[0],z=n.pos[2],turn=n.rot[1];for(const [r,T] of C){const a=360*(t%T)/T;x+=r*Math.sin(a*RAD);z+=r*(Math.cos(a*RAD)-1);turn+=a;}return W.mul(W.mul(W.move(x,n.pos[1],z),W.turn([n.rot[0],turn,n.rot[2]])),s);};}
/* task 5: along a path. It aims at a point that moves evenly from place to place and has each place's angles at once, and
   follows that point the way a spring would: what it still lacks shrinks to a third in SOFT ticks (game). So it cuts the
   corners. "loop" goes from the last place back to the first, "repeat" starts again at the first, anything else stops
   where it is when the point reaches the end. "rotate" also faces the way it goes (game). */
function follow(n,args,path){const K=path&&path.keys;if(!K||K.length<2)return null;const mode=String(args[0]).toLowerCase(),face=String(args[1]).toLowerCase()==='rotate',s=W.size(n.scale),N=K.length,loop=mode==='loop',legs=loop?N:N-1,len=K.map(k=>Math.max(1,k.ticks)),ends=[];let all=0;for(let i=0;i<legs;i++)ends.push(all+=len[i]);
  const angles=i=>{const k=K[i],q=K[(i+1)%N];let x=k.rot[0],y=k.rot[1];if(face){x-=Math.asin(Math.max(-1,Math.min(1,(q.pos[1]-k.pos[1])/65536)))/RAD;y+=Math.atan2(q.pos[0]-k.pos[0],q.pos[2]-k.pos[2])/RAD;}return [x,y,k.rot[2]];};
  /* where it is, t ticks into leg i, when it came into that leg at `was` (three places, three angles) */
  const on=(i,t,was)=>{const k=K[i],q=K[(i+1)%N],e=Math.exp(-t/SOFT),now=angles(i),o=[];for(let c=0;c<3;c++){const v=(q.pos[c]-k.pos[c])/len[i],lag=v*SOFT;o[c]=k.pos[c]+v*t-lag+(was[c]-k.pos[c]+lag)*e;o[c+3]=now[c]+wrap(was[c+3]-now[c])*e;}return o;};
  const lap=was=>{const L=[];for(let i=0;i<legs;i++){L.push(was);was=on(i,len[i],was);}L.push(was);return L;},first=lap([...K[0].pos,0,0,0]),next=loop?lap(first[legs]):first;
  return t=>{let L=first;if(t>=all){if(loop||mode==='repeat'){L=next;t%=all;}else t=all;}let i=0;while(i<legs-1&&ends[i]<=t)i++;const p=on(i,t-(i?ends[i-1]:0),L[i]);return W.mul(W.mul(W.move(p[0],p[1],p[2]),W.turn([p[3],p[4],p[5]])),s);};}
function create(world){const nodes=[],lights=[],by=new Map();
  for(const t of world.tasks){const n=t.node;if(!n||n.rep>0)continue;
    if(t.type===1){const list=t.args.map(v=>num(v)&255);if(list.length)lights.push({node:n,list,ticks:t.rate>0?t.rate:18});continue;}   /* no rate given: ten a second (ours) */
    if(by.has(n)||t.type!==0&&t.type!==2&&t.type!==5)continue;const own=k=>n.tasks.filter(t=>t.type===k),way=own(5)[0];
    let at=way?follow(n,way.args,world.paths.get(String(way.args[2]).toLowerCase())):circles(n,own(2).map(t=>t.args));for(const t of own(0))at=spin(n,t.args,at);
    /* a path is told in the world's own places, not in those of the block its file was set down in (game) */if(at&&way&&(!n.parent||n.parent.still)){/* what stands on a fixed piece (parent -2) hangs on nothing */if(n.parent){n.parent.kids=n.parent.kids.filter(k=>k!==n);n.parent=null;}n.block=null;}if(at){const m={node:n,at,till:Infinity};by.set(n,m);nodes.push(m);}}
  /* the ground's litter, snow and wind: one square of it, mostly with copies round it, that goes with the player in whole
     squares, to height 0. It moves on once he is well past the edge of the square he was in (game). `size` is the larger
     side of the square's own model */
  let carpet=null;function lay(size){const n=world.carpet;if(!n||!(size>0))return;const alone=!n.kids.length,side=((Math.trunc(alone?size/3:size)>>14)+1)*16384;n.block=null;carpet={side,alone,edge:(side/8+size)/2,at:[0,0]};const m={node:n,at:()=>n.local,till:Infinity};if(!by.has(n)){by.set(n,m);nodes.push(m);}}
  function carry(x,z){const {side,alone,edge,at}=carpet,n=world.carpet;let to=at;if(alone)to=[Math.trunc(x/side),Math.trunc(z/side)];else if(Math.abs(x-at[0]*side)>edge||Math.abs(z-at[1]*side)>edge)to=[x,z].map(v=>Math.sign(v)*Math.floor(Math.abs(v)/side+.5));
    if(to[0]===at[0]&&to[1]===at[1])return;carpet.at=to;const m=n.local.slice();m[3]=to[0]*side;m[7]=0;m[11]=to[1]*side;n.local=m;}
  return {nodes,lights,lay,step(time,x,z){for(const m of nodes)m.node.local=m.at(Math.min(time,m.till));if(carpet&&x!=null)carry(x,z);},
    /* something destroyed stays where it was; what is left of it (its ruin) is put on the same spot */
    stop(n,time,ruin){const own=by.get(n);if(own){own.till=Math.min(own.till,time);n.local=own.at(own.till);}if(ruin&&ruin!==n&&ruin.parent===n.parent&&own&&!by.has(ruin)){const was=n.pos,o=ruin.pos;ruin.local=W.mul(n.local,W.mul(W.size(n.scale.map(v=>1/v)),W.mul(W.move(o[0]-was[0],o[1]-was[1],o[2]-was[2]),W.size(ruin.scale))));return ruin;}return null;}};}
const api={create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.MWMOVE=api;
})(typeof window!=='undefined'?window:globalThis);
