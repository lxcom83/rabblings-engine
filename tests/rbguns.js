/* Red Baron 3D: the machine guns on the ground (redbaron/rbguns.js). node tests/rbguns.js */
global.window=global;global.THREE=require('../lib/three/three.min.js');const T=global.THREE,G=require('../redbaron/rbguns.js');let n=0,bad=0;const ok=(c,t)=>{n++;if(!c){bad++;console.log('FAILED',t);}};
const fly=(h,x,secs,side='allied',aim=1)=>{const F={planes:[],bullets:[]},q={p:{pos:new T.Vector3(x,h,0),vel:new T.Vector3(),speed:0,quat:new T.Quaternion()},side,hits:0};F.planes.push(q);const g=G.create({THREE:T,fight:F,aim});g.add({x:0,y:0,z:0,side:'german'});let first=null,on=0,miss=[];
  for(let t=0;t<secs;t+=1/60){g.step(1/60,q.p.pos);if(g.firing().length)on+=1/60;for(const b of F.bullets){if(first==null)first=t;const k=b.pos.clone().sub(q.p.pos).length()/b.vel.length(),at=b.pos.clone().addScaledVector(b.vel,k);at.y-=4.905*k*k;miss.push([t,at.distanceTo(q.p.pos)]);}F.bullets.length=0;}
  return {first,on,rounds:miss.length,miss};};
const a=fly(500,300,120);ok(a.first>=7&&a.first<7.5,'it lays for seven seconds first ('+a.first+')');ok(a.rounds>60&&Math.abs(a.rounds/a.on-500/60)<1,'500 rounds a minute while it fires ('+(a.rounds/a.on).toFixed(2)+' a second)');
ok(a.on/120>.1&&a.on/120<.5,'bursts with longer pauses ('+Math.round(a.on/1.2)+'% of the time)');
ok(!fly(500,300,60,'german').rounds,'not at its own side');ok(!fly(1700,300,60).rounds,'not beyond a mile');ok(!fly(100,1200,60).rounds,'not under ten degrees');ok(!fly(600,5,60).rounds,'not straight overhead');
{const m=a.miss.map(x=>x[1]).sort((x,y)=>x-y);ok(m[0]<15&&m[m.length>>1]<60&&m[m.length>>1]>1,'the rounds begin wide and close on him (nearest '+m[0].toFixed(1)+' m, half within '+m[m.length>>1].toFixed(1)+' m)');}
{const GM=require('../flight/mission.js').create(T,null,{heightAt:()=>0}),t=GM.addTarget({x:0,y:0,z:0,heading:0,box:[-1,-1,0,1,1,1.52],strength:2000,group:'target'}),a=new T.Vector3(0,1.5,0),b=new T.Vector3(3,6,0);
 ok(GM.hitGround(a,b,{ground:true})===false&&!t.lost,'a ground gun does not shoot its own emplacement');ok(GM.hitGround(a,b,{p:{}})===true,'a plane\'s round does hit it');}
console.log(bad?bad+' of '+n+' failed':'rbguns: all '+n+' passed');process.exit(bad?1:0);
