/* Rabblings Ascension's pace and rules (ascension/feel.js): no screen, no map files. Run: node tests/ascension.js */
const A=require('../ascension/feel.js');
let n=0;const ok=(c,m)=>{if(!c){console.error('FAILED: '+m);process.exit(1);}n++;};const near=(a,b,e)=>Math.abs(a-b)<=e;
const run=(secs,dt,fwd,side,walk,v={x:0,y:0})=>{for(let t=0;t<secs-1e-9;t+=dt)A.push(v,fwd,side,0,dt,walk);return v;};
const sp=v=>Math.hypot(v.x,v.y);

// ---- the player's pace ----
ok(near(sp(run(3,1/60,1,0,false)),583.3,1),'held forward, the player reaches full running speed, 583 units a second');
ok(near(sp(run(3,1/60,1,0,true)),291.7,1),'walking is half of that');
ok(near(sp(run(3,1/60,0,1,false)),466.7,1),'sideways is a little slower than forward');
ok(near(sp(run(3,1/60,1,1,false)),Math.hypot(583.3,466.7),1.5),'forward and sideways together is the fastest of all');
{const v=run(.5,1/60,1,0,false);ok(sp(v)>400&&sp(v)<540,'it takes a moment to get up to speed: '+sp(v).toFixed(0)+' after half a second');}
{const v=run(3,1/60,1,0,false);run(.3,1/60,0,0,false,v);ok(sp(v)>120&&sp(v)<300,'letting go is a slide, not a dead stop: still '+sp(v).toFixed(0)+' after a third of a second');run(2,1/60,0,0,false,v);ok(sp(v)===0,'and the slide ends at a standstill');}
{const a=run(1,1/20,1,1,false),b=run(1,1/200,1,1,false);ok(near(a.x,b.x,.5)&&near(a.y,b.y,.5),'a slow phone and a fast desktop move the same');}
{const v={x:0,y:0};A.push(v,1,0,Math.PI/2,5,false);ok(near(v.x,0,1e-6)&&near(v.y,583.3,1),'forward follows the way the player faces');A.push(v,0,1,0,5,false);ok(near(v.y,-466.7,1),'and stepping right is to the right of it');}
{const one=tic=>{const v={x:0,y:0};A.push(v,1,0,0,1/35,false);return v.x;};ok(near(one(),583.3*(1-A.GLIDE),.01),'one tick of pushing gives the same first step as the old games');}

// ---- knocked back ----
ok(A.shove(70,100)>A.shove(70,500)*4.9&&A.shove(10,100)<A.shove(70,100),'a hard blow shoves a light body far and a heavy one hardly at all');
{const v={x:A.shove(70,100),y:0};let d=0;for(let i=0;i<120;i++){d+=v.x/60;A.glide(v,1/60);}ok(d>40&&d<120&&v.x===0,'a full spray of shards knocks a man-sized monster back '+d.toFixed(0)+' units');}

// ---- spells ----
ok(A.SPELLS[0].cost===0&&!A.SPELLS[0].melee&&A.SPELLS[0].speed>=1200,'the first spell is free, fast and never runs out');
ok(A.SPELLS[1].instant&&A.SPELLS[1].n>=5&&A.SPELLS[1].cost>0,'the second strikes the instant it is cast, as a spray');
ok(A.SPELLS[2].blast>0&&A.SPELLS[2].cost>A.SPELLS[1].cost*3,'the third bursts and costs far more');
ok(A.SPELLS[3].melee&&A.SPELLS[3].cost===0,'the fourth is close combat');
ok(A.SPELLS.every(s=>s.lo<=s.hi&&s.cool>0&&s.sound),'every spell has a damage range, a pace and a sound');
{const per=s=>(s.lo+s.hi)/2*s.n/s.cool;ok(per(A.SPELLS[1])>per(A.SPELLS[0])*1.5&&per(A.SPELLS[0])>25&&per(A.SPELLS[0])<60,'the free spell does steady work ('+per(A.SPELLS[0]).toFixed(0)+' a second) and the spray clearly more ('+per(A.SPELLS[1]).toFixed(0)+')');}
ok(Math.floor(A.MANA.max/A.SPELLS[1].cost)>=40&&A.MANA.start>=A.SPELLS[2].cost*2,'a full store of mana is plenty of casts, and the player starts with some');
{let s=1;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;const r=Array.from({length:500},()=>A.roll(5,15,rnd));ok(Math.min(...r)===5&&Math.max(...r)===15&&r.every(Number.isInteger),'damage is rolled across the whole range, in whole numbers');
 const a=A.spray(7,.1,rnd);ok(a.length===7&&a[0]===0&&a.every(v=>Math.abs(v)<=.1)&&new Set(a).size>4,'a spray sends one shard straight and scatters the rest');ok(A.spray(1,0)[0]===0,'a single bolt goes straight');}

// ---- the cast ----
ok(Object.values(A.KINDS).every(k=>k.who&&k.hp>0&&k.h>0&&k.r>0&&k.mass>0&&k.pain>=0&&k.pain<=1&&(k.melee||k.shoot||k.burst)),'every monster has health, a size, a weight, a flinch chance and an attack');
{const b=A.KINDS[21009].burst;ok(b&&A.burstHurt(b,0,16,()=>0)===b.lo&&A.burstHurt(b,0,16,()=>.999)===b.hi&&A.burstHurt(b,b.blast+16,16)===0&&A.burstHurt(b,100,16,()=>.5)<A.burstHurt(b,20,16,()=>.5),'a bloatmaw bursts for its full roll up close, less farther off, and nothing past its blast');}
ok(Object.values(A.ROLE).every(t=>A.KINDS[t]),'every kind a Doom-engine map can place has one of ours to stand in');
{const K=Object.values(A.KINDS),fast=K.filter(k=>k.speed>A.MOVE.walk).length;ok(fast===0,'no monster outruns a walking player, so running always gets you clear');}
ok(A.KINDS[21001].pain>A.KINDS[21004].pain&&A.KINDS[21004].pain>A.KINDS[21007].pain,'small things flinch often, the big seldom, the boss almost never');

// ---- finding the way ----
{const Q=Math.PI/4,l=A.chase(0,null);ok(l.length===8&&near(l[0],0,1e-9)&&near(l[1],Q,1e-9)&&near(l[2],7*Q,1e-9),'a monster tries straight at its target first, then a little to each side');
 ok(new Set(l.map(a=>Math.round(a/Q))).size===8,'and in the end every one of the eight headings');
 const m=A.chase(0,Math.PI);ok(near(m[m.length-1],0,1e-9),'turning straight back the way it came is the last thing it tries');
 ok(near(A.chase(.3,null)[0],0,1e-9)&&near(A.chase(.5,null)[0],Q,1e-9),'headings are the nearest of the eight');}
ok(A.inFront(0,0,0,10,5)&&!A.inFront(0,0,0,-10,5)&&A.inFront(Math.PI,0,0,-10,0),'a monster sees what is in front of it, not behind');

// ---- hearing ----
{// rooms 0-1-2-3 in a row; 4 behind a shut door off room 1; 5 beyond two muffling sides
 const W={0:[{to:1,open:true}],1:[{to:0,open:true},{to:2,open:true,muffles:true},{to:4,open:false}],2:[{to:1,open:true,muffles:true},{to:3,open:true,muffles:true}],3:[{to:2,open:true,muffles:true}],4:[{to:1,open:false}]};
 const h=A.heard(0,s=>W[s]||[]);ok(h.has(0)&&h.has(1),'a noise is heard in its own room and the open rooms beside it');
 ok(h.has(2)&&!h.has(3),'it passes one muffling side and stops at the second');ok(!h.has(4),'and a shut door keeps it out');
 ok(A.heard(3,s=>W[s]||[]).has(2)&&!A.heard(3,s=>W[s]||[]).has(1),'the same going the other way');
 const ring={0:[{to:1,open:true},{to:2,open:true}],1:[{to:0,open:true},{to:2,open:true}],2:[{to:0,open:true},{to:1,open:true}]};ok(A.heard(0,s=>ring[s]).size===3,'rooms in a ring do not send it round for ever');}
ok(A.clock(0)==='0:00'&&A.clock(222.9)==='3:42'&&A.clock(-5)==='0:00','time is told in minutes and seconds');
console.log('ascension: all '+n+' checks passed');
