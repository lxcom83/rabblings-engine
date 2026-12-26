/* Rabblings Engine, shared by the flight games: a kite balloon on its winch cable, made in code (no model file). Our own
   shape, after the published drawings of the 1916-18 observation balloons in general: a long fat envelope, three
   lobed fins at the tail, the observers' basket hung under it, and the cable down to the winch on the ground.
   In the fight it is a still target (flight/fight.js "still"): it neither flies nor shoots, scouts leave it alone unless
   sent for it (an order "bust"), and it burns when hit with enough rounds.

     RabFlyBalloon.model(THREE, {side}) -> a THREE.Group, nose along -z, metres; userData: {radius, envelope, basket}
     RabFlyBalloon.add(THREE, scene, fight, {pos, quat, side, rounds, name, heightAt}) -> the fight's entry, with .balloon
     RabFlyBalloon.update(entries, dt)       the cables kept to the basket; a burning one browns, shrinks and falls upright
     RabFlyBalloon.remove(scene, entries)    the cables taken away (the models go with the fight's planes) */
(function(root){
'use strict';
const LEN=28,R=4.8;   /* about the size of the big kite balloons of 1917-18 */
function model(T,o){o=o||{};const g=new T.Group();g.name='kite-balloon';
  const col=o.side==='red'?0x6f6a5e:0x857452;   /* weathered grey and buff (the picture is drawn in sRGB, so these look lighter) */
  const skin=new T.MeshLambertMaterial({color:col}),dark=new T.MeshLambertMaterial({color:0x4a3c2c}),rope=new T.LineBasicMaterial({color:0x2b2620});
  /* the envelope: a round nose, fattest a third of the way back, tapering to the tail */
  const prof=[];for(let i=0;i<=24;i++){const t=i/24,y=LEN/2-t*LEN,r=R*Math.pow(Math.sin(Math.PI*Math.min(1,t*1.08)),.55)*(1-.35*t)+.02;prof.push(new T.Vector2(Math.max(.02,r),y));}
  const eg=new T.LatheGeometry(prof,24);eg.rotateX(-Math.PI/2);const env=new T.Mesh(eg,skin);env.name='envelope';g.add(env);
  /* three lobes at the tail: one on top, two below to either side */
  const lobe=new T.SphereGeometry(1,14,10);lobe.scale(1.35,1.35,4.2);
  for(const a of [0,2.1,-2.1]){const m=new T.Mesh(lobe,skin);m.position.set(Math.sin(a)*R*.78,Math.cos(a)*R*.78,LEN*.33);m.rotation.set(Math.cos(a)*-.12,0,0);g.add(m);}
  /* a seam round the nose, a band of rigging patches under the belly */
  const band=new T.Mesh(new T.TorusGeometry(R*.93,.09,6,32),dark);band.position.z=-LEN*.18;g.add(band);
  /* the basket under the front, hung on its lines */
  const bk=new T.Mesh(new T.BoxGeometry(1.3,1.2,1.3),dark);bk.position.set(0,-R-7.5,-3);bk.name='basket';g.add(bk);
  const ln=[];for(const [x,z] of [[-2.2,-8],[2.2,-8],[-2.2,2],[2.2,2],[0,-10],[0,4]])ln.push(x,-R*.8,z,bk.position.x+Math.sign(x)*.6,bk.position.y+.6,bk.position.z+(z<-3?-.6:.6));
  const lg=new T.BufferGeometry();lg.setAttribute('position',new T.Float32BufferAttribute(ln,3));g.add(new T.LineSegments(lg,rope));
  g.userData={radius:LEN/2,envelope:env,basket:bk,skin,parts:{}};return g;}
function add(T,scene,fight,o){const g=model(T,o);
  const p={pos:o.pos.clone(),quat:o.quat.clone(),speed:0,vstall:1,vmax:1,throttle:0,power:0,crashed:false,onGround:false,step(){},lastInput:{}};
  const e=fight.addPlane(p,{side:o.side,model:g,ai:true,still:true,hp:o.rounds||45,radius:9.5,name:o.name||'Kite balloon'});
  scene.add(g);g.position.copy(p.pos);g.quaternion.copy(p.quat);
  /* the winch cable: from the basket to the ground below, a little behind */
  const ground=o.heightAt?o.heightAt(p.pos.x,p.pos.z):0,cg=new T.BufferGeometry();cg.setAttribute('position',new T.Float32BufferAttribute(new Array(6).fill(0),3));
  const cable=new T.Line(cg,new T.LineBasicMaterial({color:0x1d1a16}));cable.frustumCulled=false;scene.add(cable);
  e.balloon={g,cable,anchor:new T.Vector3(p.pos.x,ground,p.pos.z),q0:p.quat.clone(),burn:0,T};update([e],0);return e;}
const tmp={};
function update(list,dt){for(const e of list){const B=e.balloon;if(!B)continue;const T=B.T;
  if(!e.dead){const w=B.g.userData.basket.getWorldPosition(tmp.v||(tmp.v=new T.Vector3())),a=B.cable.geometry.attributes.position;a.setXYZ(0,w.x,w.y,w.z);a.setXYZ(1,B.anchor.x,B.anchor.y,B.anchor.z);a.needsUpdate=true;continue;}
  /* burning: the cable parts, the envelope browns and shrinks as the gas goes, and it falls upright */
  B.cable.visible=false;B.burn+=dt;e.p.quat.copy(B.q0);if(B.g)B.g.quaternion.copy(B.q0);
  const k=Math.min(1,B.burn/2);
  if(B.g.userData.skin.emissive){const f=Math.max(0,1-k*1.6)*(.7+.3*Math.random());B.g.userData.skin.emissive.setRGB(.55*f,.18*f,0);}
  const s=1-.5*k;B.g.scale.set(s,s,1-.2*k);const c=Math.pow(1-k,2);B.g.userData.skin.color.setRGB(.42*c+.012,.36*c+.009,.25*c+.007);}}
/* the flight is over: each balloon and its cable taken out of the scene, their shapes and paints given back */
function remove(scene,list){for(const e of list){const B=e.balloon;if(!B)continue;scene.remove(B.cable);B.cable.geometry.dispose();B.cable.material.dispose();
    if(B.g){scene.remove(B.g);const seen=new Set();B.g.traverse(n=>{if(n.geometry&&!seen.has(n.geometry)){seen.add(n.geometry);n.geometry.dispose();}for(const m of [].concat(n.material||[]))if(!seen.has(m)){seen.add(m);m.dispose();}});}
    e.balloon=null;}}
const api={model,add,update,remove,LEN};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyBalloon=api;
})(typeof window!=='undefined'?window:globalThis);
