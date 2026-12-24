/* How Rabblings Ascension moves and fights: the numbers and the small rules, with no screen in them, so they can be
   tested in node (tests/ascension.js). The page (ascension/demo/index.html) does the drawing and calls these.

   Speeds are in map units a second; 64 units is about 2 metres. The player's pace and glide are set to those of the
   classic shooters this game follows: fast by default, with weight, so a stop is a short slide and not a dead halt.
   (ours) marks a figure that is our own choice and not taken from anything. */
(function(root){
'use strict';
const TIC=35;                       // the old games think 35 times a second; the figures below are worked from that
const GLIDE=0.90625;                // the share of speed kept each of those ticks when nothing pushes
const K=-Math.log(GLIDE)*TIC;       // the same thing as a steady pull, per second
const MOVE={run:583.3,walk:291.7,sideRun:466.7,sideWalk:233.3};      // top speeds: forward and sideways, running and walking

/* push(v, fwd, side, yaw, dt, walk): the player's speed v={x,y} after dt seconds of holding the keys.
   fwd and side are -1, 0 or 1. Forward and sideways add up, so running at a slant is the fastest way to go, as it was.
   Worked out exactly for any dt, so a slow phone and a fast desktop move the same. */
function push(v,fwd,side,yaw,dt,walk){const af=(walk?MOVE.walk:MOVE.run)*fwd,as=(walk?MOVE.sideWalk:MOVE.sideRun)*side,c=Math.cos(yaw),s=Math.sin(yaw);
  const tx=c*af+s*as,ty=s*af-c*as,e=Math.exp(-K*dt);v.x=tx+(v.x-tx)*e;v.y=ty+(v.y-ty)*e;
  if(!fwd&&!side&&Math.hypot(v.x,v.y)<4){v.x=0;v.y=0;}return v;}
/* glide(v, dt): something shoved and then left alone (a monster knocked back) slows the same way */
function glide(v,dt){const e=Math.exp(-K*dt);v.x*=e;v.y*=e;if(Math.hypot(v.x,v.y)<4){v.x=0;v.y=0;}return v;}
/* shove(damage, mass): how fast a blow sends a body backwards. Heavy things barely move. */
const shove=(damage,mass)=>damage*12.5*TIC/Math.max(1,mass);

/* The player's spells. Slot 1 is free and never runs out, so there is always something to fire. Slot 2 strikes the
   instant it is cast, a spray of shards for close work. Slot 3 is slow, costly and bursts. Slot 4 is close combat.
   Damage is rolled between lo and hi for each bolt or shard. */
const SPELLS=[
 {name:'Ember',cost:0,cool:.24,lo:7,hi:13,speed:1500,col:'#ff9a2a',n:1,spread:0,r:10,art:'ember',hit:'emberhit',hands:'ember',sound:'ember',kick:.004},
 {name:'Shards',cost:4,cool:.85,lo:5,hi:15,n:7,spread:.098,instant:true,reach:2048,col:'#9fe0ff',art:'shard',hit:'shardhit',hands:'shards',sound:'shards',kick:.03},
 {name:'Rift blast',cost:20,cool:.9,lo:60,hi:120,speed:700,col:'#b070ff',n:1,spread:0,r:22,blast:128,art:'rift',hit:'rifthit',hands:'rift',sound:'rift',kick:.02},
 {name:'Fists',cost:0,cool:.35,lo:14,hi:26,melee:true,reach:72,col:'#ffcf7a',hit:null,hands:'idle',sound:'fist',kick:.01}];
const MANA={max:200,start:60,surge:60,drop:6};          // (ours) a full store is 50 casts of Shards or 10 Rift blasts

/* The cast. speed: how fast it walks. pain: the chance a blow makes it flinch. mass: how hard it is to shove.
   melee/shoot: what it does to the player, rolled between lo and hi. drops: leaves a little mana when it falls.
   burst: it blows up when it dies or gets within reach, hurting everything inside blast, less the farther off. */
const KINDS={
 21001:{who:'gnawling',hp:20,speed:190,h:30,r:12,melee:{lo:3,hi:12},rate:.7,reach:44,pain:.7,mass:60,voice:1.9},
 21002:{who:'kilnborn',hp:60,speed:105,h:66,r:16,melee:{lo:4,hi:18},rate:1,reach:52,pain:.5,mass:100,voice:1,drops:1},
 21003:{who:'cinderling',hp:40,speed:85,h:56,r:16,shoot:{lo:3,hi:20,speed:420,col:'#ff7a1a',every:2},float:18,pain:.5,mass:80,voice:1.5,drops:1},
 21004:{who:'warden',hp:300,speed:85,h:118,r:28,melee:{lo:10,hi:40},rate:1.5,reach:76,pain:.15,mass:500,voice:.5,drops:1},
 21005:{who:'weaveleech',hp:50,speed:170,h:46,r:14,melee:{lo:3,hi:14},rate:.7,reach:40,float:26,pain:.6,mass:50,voice:2.4},
 21006:{who:'tallyman',hp:130,speed:0,h:76,r:16,shoot:{lo:6,hi:22,speed:500,col:'#a46bff',every:1.7},blink:6,pain:.25,mass:400,voice:1.2,drops:1},
 21007:{who:'kilnking',hp:900,speed:70,h:170,r:40,melee:{lo:20,hi:50},rate:1.8,reach:96,shoot:{lo:8,hi:24,speed:450,img:'fireball',every:2.4,n:3},boss:1,pain:.05,mass:1000,voice:.3},
 21008:{who:'hollowed',hp:30,speed:95,h:60,r:16,shoot:{lo:3,hi:12,speed:600,col:'#d8e070',every:1.6},pain:.75,mass:100,voice:1.1,drops:1},
 /* (ours) the bloatmaw: it waddles up and bursts, and it bursts when anything else kills it, hurting all that stand near, its own kind included */
 21009:{who:'bloatmaw',hp:45,speed:130,h:58,r:20,burst:{reach:54,blast:150,lo:18,hi:42},pain:.4,mass:140,voice:.7,drops:1},
};
/* which of ours stands in for each kind of monster a Doom-engine map places */
const ROLE={swarm:21001,grunt:21008,soldier:21002,thrower:21003,heavy:21004,floater:21005,raiser:21006,boss:21007,'boss-heart':21007,brute:21001,oddity:21002};

const roll=(lo,hi,rnd=Math.random)=>lo+Math.floor(rnd()*(hi-lo+1));
/* spray(n, spread, rnd): the sideways angles of a spell's bolts. One goes straight; the rest scatter either side. */
function spray(n,spread,rnd=Math.random){const out=[];for(let i=0;i<n;i++)out.push(n===1||!spread?0:i===0?0:(rnd()-rnd())*spread);return out;}

/* chase(want, last): which ways a monster tries to step, best first, as angles. It heads for its target on one of
   eight headings; if that is blocked it tries the headings either side, and turning straight back the way it came is
   the last thing it tries. That is what lets it find its way round a corner instead of pressing its face to a wall. */
function chase(want,last){const Q=Math.PI/4,q=Math.round(want/Q),norm=a=>((a%8)+8)%8,list=[0,1,-1,2,-2,3,-3,4].map(d=>norm(q+d));
  if(last!=null){const back=norm(Math.round(last/Q)+4),i=list.indexOf(back);if(i>=0&&i<list.length-1){list.splice(i,1);list.push(back);}}
  return list.map(d=>d*Q);}

/* heard(start, ways): the rooms a noise made in room `start` reaches. ways(room) lists the rooms beside it as
   {to, open, muffles}: open is false where a shut door or a solid step stands between; a side that muffles lets a
   noise through once, and a second such side stops it. Returns a Set of room numbers. */
function heard(start,ways){const best=new Map([[start,0]]),todo=[[start,0]];
  while(todo.length){const [s,m]=todo.pop();if(best.get(s)<m)continue;for(const w of ways(s)){if(!w.open)continue;const n=m+(w.muffles?1:0);if(n>1)continue;if(best.has(w.to)&&best.get(w.to)<=n)continue;best.set(w.to,n);todo.push([w.to,n]);}}
  return new Set(best.keys());}

/* inFront(face, fromX, fromY, toX, toY): is the target in the half of the world a monster is facing? */
const inFront=(face,fx,fy,tx,ty)=>Math.cos(Math.atan2(ty-fy,tx-fx)-face)>=0;
/* burstHurt(b, d, r): what a burst of kind b does to something d units away that is r wide */
const burstHurt=(b,d,r,rnd=Math.random)=>d>=b.blast+r?0:Math.max(1,Math.round(roll(b.lo,b.hi,rnd)*Math.max(.25,1-d/(b.blast+r))));
const clock=s=>{s=Math.max(0,Math.floor(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};

const api={TIC,GLIDE,K,MOVE,MANA,SPELLS,KINDS,ROLE,push,glide,shove,roll,spray,chase,heard,inFront,clock,burstHurt};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAscension=api;
})(typeof window!=='undefined'?window:globalThis);
