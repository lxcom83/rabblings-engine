/* Rabblings Engine, shared by the flight games: the parts of a mission that are no one game's own. Our own code.

     RabFlyMission.create(THREE, scene, {heightAt, fight, onBlast(pos, from)}) -> {   (onBlast: told where each bomb goes off)
       addTarget({x, y, z, heading, box, strength, name, group, onDie})   a ground object that takes damage
                    box: [x0, y0, z0, x1, y1, z1] in metres about its place (x across, y along its heading, z up)
       hitGround(a, b, shooter)        give to the fight (its hitGround): a round from a to b hits the first target in its way
       drop(entry)                     a bomb falls from that plane; bombs(entry) how many it has left (setBombs(entry, n))
       flak(entry, from, on)           puffs of flak about a plane, from a gun's place, while on() says the gun is there
       step(dt)                        bombs falling, fires and smoke
       targets, groupState(group)      how much of a group is destroyed: {strength, lost, share, dead, of}
       tally(entry)                    one plane's hits on ground targets, bombs dropped and bomb hits; dealt: a Map from each
                                       target he hit to the share of it he took; razed: [{target, how}] what he destroyed
       clear()
     }
     RabFlyMission.bearing(entry, x, z), turnWords(degrees), km(metres)   where a point lies from a plane, in a HUD's words
   A round does 100 of a target's strength and a bomb up to 4,000 (less the farther it falls, none beyond 25 m): so a balloon
   or a truck of the game's own strength 2,000 or 1,000 takes 20 or 10 hits, a factory of 15,000 four bombs. */
(function(root){
'use strict';
const ROUND=100,BOMB=4000,BLAST=25;
function create(THREE,scene,o){const heightAt=o.heightAt,targets=[],bombs=[],fx=[],flaks=[],stock=new Map(),tallies=new Map();
  const tal=e=>{let t=tallies.get(e);if(!t){t={hits:0,dropped:0,bombHits:0,destroyed:0,dealt:new Map(),razed:[]};tallies.set(e,t);}return t;};
  const smokeTex=(()=>{if(typeof document==='undefined')return null;const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,2,32,32,31);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64);const t=new THREE.CanvasTexture(c);return t;})();
  function puff(pos,color,size,grow,life,rise){if(!scene||!scene.add)return;const m=new THREE.SpriteMaterial({color,map:smokeTex,transparent:true,opacity:.85,depthWrite:false}),s=new THREE.Sprite(m);s.position.copy(pos);s.scale.setScalar(size);scene.add(s);fx.push({s,t:0,size,grow,life,rise:rise||0});}
  function addTarget(t){const b=t.box||[-3,-3,0,3,3,4],box=[Math.min(b[0],b[3]),Math.min(b[1],b[4]),Math.min(b[2],b[5]),Math.max(b[0],b[3]),Math.max(b[1],b[4]),Math.max(b[2],b[5])];
    const e={x:t.x,y:t.y,z:t.z,heading:t.heading||0,box,strength:Math.max(1,t.strength||1000),hp:Math.max(1,t.strength||1000),name:t.name||'',group:t.group||'',dead:false,onDie:t.onDie||null,burn:0,
      r:Math.hypot(Math.max(-box[0],box[3]),Math.max(-box[1],box[4]))+2,top:box[5]};targets.push(e);return e;}
  /* into the target's own frame: x across, y along its heading, z up from its foot */
  const local=(e,p)=>{const dx=p.x-e.x,dz=p.z-e.z,c=Math.cos(e.heading),s=Math.sin(e.heading);const lx=dx*c-dz*s,lz=dx*s+dz*c;return [lx,-lz,p.y-e.y];};
  function segBox(e,a,b){const A=local(e,a),B=local(e,b),d=[B[0]-A[0],B[1]-A[1],B[2]-A[2]];let t0=0,t1=1;
    for(let i=0;i<3;i++){const lo=e.box[i]-.5,hi=e.box[i+3]+.5;if(Math.abs(d[i])<1e-9){if(A[i]<lo||A[i]>hi)return -1;continue;}let u=(lo-A[i])/d[i],v=(hi-A[i])/d[i];if(u>v){const w=u;u=v;v=w;}t0=Math.max(t0,u);t1=Math.min(t1,v);if(t0>t1)return -1;}
    return t0;}
  function damage(e,n,by,how){if(e.dead)return false;if(by){const t=tal(by);if(how==='bomb')t.bombHits++;else t.hits++;t.dealt.set(e,(t.dealt.get(e)||0)+Math.min(n,e.hp)/e.strength);}e.hp-=n;
    if(e.hp<=0){e.dead=true;e.hp=0;if(by){tal(by).destroyed++;tal(by).razed.push({target:e,how:how||'round'});}const p=new THREE.Vector3(e.x,e.y+Math.max(2,e.top*.5),e.z);puff(p,0xffb040,Math.max(8,e.r*.8),10,.8);e.burn=25+Math.random()*15;if(e.onDie)e.onDie(e,by);}
    return true;}
  /* a round's path from a to b: the first target it meets takes the hit */
  function hitGround(a,b,shooter){if(shooter&&shooter.ground)return false;   /* a gun on the ground fires up at planes: its rounds leave from inside its own emplacement */let best=null,bt=2;for(const e of targets){if(e.dead)continue;const mx=(a.x+b.x)/2,mz=(a.z+b.z)/2,half=Math.hypot(b.x-a.x,b.z-a.z)/2;
      if(Math.hypot(mx-e.x,mz-e.z)>e.r+half)continue;if(Math.min(a.y,b.y)>e.y+e.top+1)continue;const t=segBox(e,a,b);if(t>=0&&t<bt){bt=t;best=e;}}
    if(!best)return false;damage(best,ROUND,shooter,'round');
    if(Math.random()<.3)puff(new THREE.Vector3().lerpVectors(a,b,bt),0x8a7a60,1.5,3,.6);return true;}
  const bombsOf=e=>stock.has(e)?stock.get(e):0,setBombs=(e,n)=>stock.set(e,n);
  function drop(e){if(e.dead||bombsOf(e)<=0)return false;stock.set(e,bombsOf(e)-1);tal(e).dropped++;const p=e.p,f=new THREE.Vector3(0,0,-1).applyQuaternion(p.quat);
    const b={pos:p.pos.clone().add(new THREE.Vector3(0,-1.5,0)),vel:f.multiplyScalar(p.speed),from:e,mesh:null};
    if(scene&&scene.add){b.mesh=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,1,6),new THREE.MeshLambertMaterial({color:0x303030}));b.mesh.position.copy(b.pos);scene.add(b.mesh);}
    bombs.push(b);return true;}
  function blast(b){const p=b.pos;if(o.onBlast)o.onBlast(p,b.from);puff(p.clone().add(new THREE.Vector3(0,3,0)),0xffc060,14,20,.5);puff(p.clone().add(new THREE.Vector3(0,6,0)),0x2a2620,10,14,6,2);
    for(const e of targets){if(e.dead)continue;const d=Math.max(0,Math.hypot(e.x-p.x,e.z-p.z)-Math.max(e.r*.5,2));if(d<BLAST)damage(e,BOMB*(1-d/BLAST),b.from,'bomb');}
    if(o.fight)for(const q of o.fight.planes){if(q.dead)continue;if(q.p.pos.distanceTo(p)<BLAST*.6)o.fight.hit(q,b.from,8);}}
  /* flak: a burst every second or two near the plane, nearer for a slow, low plane; a near one costs a hit or two */
  function flak(e,from,on){flaks.push({e,from,on:on||(()=>true),t:1+Math.random()});}
  function step(dt){
    for(let i=bombs.length-1;i>=0;i--){const b=bombs[i];b.vel.y-=9.81*dt;b.vel.multiplyScalar(Math.pow(.98,dt));b.pos.addScaledVector(b.vel,dt);if(b.mesh){b.mesh.position.copy(b.pos);b.mesh.lookAt(b.pos.clone().add(b.vel));b.mesh.rotateX(Math.PI/2);}
      if(b.pos.y<=heightAt(b.pos.x,b.pos.z)){b.pos.y=heightAt(b.pos.x,b.pos.z);blast(b);if(b.mesh){scene.remove(b.mesh);b.mesh.geometry.dispose();b.mesh.material.dispose();}bombs.splice(i,1);}}
    for(const f of flaks){if(!f.on()||f.e.dead)continue;const p=f.e.p,d=Math.hypot(p.pos.x-f.from.x,p.pos.z-f.from.z),alt=p.pos.y-heightAt(p.pos.x,p.pos.z);if(d>2200||alt>3500)continue;
      f.t-=dt;if(f.t>0)continue;f.t=1+Math.random()*1.5;const spread=30+d*.03+alt*.02,at=p.pos.clone().add(new THREE.Vector3((Math.random()-.5)*spread,(Math.random()-.5)*spread*.6,(Math.random()-.5)*spread));
      puff(at,0x1c1c1c,9,6,5);if(o.fight&&at.distanceTo(p.pos)<14)o.fight.hit(f.e,null,1+(Math.random()<.4?1:0));}
    for(const e of targets)if(e.dead&&e.burn>0&&!e.cold){e.burn-=dt;if(Math.random()<dt*4)puff(new THREE.Vector3(e.x+(Math.random()-.5)*e.r*.6,e.y+e.top*.6+2,e.z+(Math.random()-.5)*e.r*.6),Math.random()<.3?0xff8a30:0x2b2724,5+e.r*.25,7,4,6);}
    for(let i=fx.length-1;i>=0;i--){const f=fx[i];f.t+=dt;f.s.scale.setScalar(f.size+f.grow*f.t);f.s.position.y+=f.rise*dt;f.s.material.opacity=Math.max(0,.85*(1-f.t/f.life));if(f.t>=f.life){scene.remove(f.s);f.s.material.dispose();fx.splice(i,1);}}}
  function groupState(g){let strength=0,lost=0,dead=0,of=0;for(const e of targets){if(g&&e.group!==g)continue;strength+=e.strength;lost+=e.strength-e.hp;of++;if(e.dead)dead++;}return {strength,lost,share:strength?lost/strength:0,dead,of};}
  function clear(){for(const f of fx){scene.remove(f.s);f.s.material.dispose();}fx.length=0;for(const b of bombs)if(b.mesh){scene.remove(b.mesh);b.mesh.geometry.dispose();b.mesh.material.dispose();}bombs.length=0;targets.length=0;flaks.length=0;if(smokeTex)smokeTex.dispose();}
  return {addTarget,hitGround,drop,bombs:bombsOf,setBombs,flak,step,targets,groupState,tally:tal,damage,clear,get falling(){return bombs.length;},get bombList(){return bombs;}};}
/* where a point lies from a plane (an entry of the fight: e.p.pos, e.p.quat): degrees right (+) or left (-) of its nose, and
   the words for a HUD: 'ahead', 'right 40°'; km(metres) -> '3.2 km' */
function bearing(e,x,z){const q=e.p.quat,fx=-2*(q.x*q.z+q.w*q.y),fz=-(1-2*(q.x*q.x+q.y*q.y)),hd=Math.atan2(fx,-fz),to=Math.atan2(x-e.p.pos.x,-(z-e.p.pos.z));let r=(to-hd)*180/Math.PI;r=((r+540)%360)-180;return r;}
const turnWords=r=>Math.abs(r)<12?'ahead':(r>0?'right ':'left ')+Math.round(Math.abs(r))+'°',km=m=>(m/1000).toFixed(1)+' km';
const api={create,ROUND,BOMB,BLAST,bearing,turnWords,km};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyMission=api;
})(typeof window!=='undefined'?window:globalThis);
