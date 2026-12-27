/* Rabblings Engine: Red Baron 3D, the pieces a plane breaks into. Our own code.
   The game keeps fifteen pieces of wreckage as shapes of the older form, 0b0b8001 to 0b0b800f in rb.vol (a wheel, pieces of
   the lower and upper wings, the elevator and the rudder), each with a material list naming a plane's part pictures (lwt,
   lwb, uwt, elt, rud ...), so a piece is painted as the plane it came from (redbaron/rbmodel.js). Which pieces the program
   throws, how many and how they fly were not followed: here a plane shot down throws a few of them, with its own speed and a
   kick of our own, and they tumble down to the ground and lie there a while (ours).

     RabRBWreck.PIECES                        the pieces' shape names, by kind
     RabRBWreck.create(THREE, scene, {make(name, planeId) -> Object3D | null, drop(Object3D), heightAt(x, z), rnd})
       -> {step(fight, dt), burst(entry), clear(), pieces}   step throws pieces for every plane newly down */
(function(root){
'use strict';
const PIECES={wheel:['0b0b8001'],lower:['0b0b8002','0b0b8003','0b0b8004','0b0b8005','0b0b800c','0b0b800d','0b0b800e','0b0b800f'],
  elevator:['0b0b8006','0b0b8008'],rudder:['0b0b8007'],upper:['0b0b8009','0b0b800a','0b0b800b']};
function create(THREE,scene,o){const make=o.make,drop=o.drop||(()=>{}),hAt=o.heightAt||(()=>0),rnd=o.rnd||Math.random,list=[],seen=new WeakSet();
  const pick=a=>a[Math.floor(rnd()*a.length)];
  function burst(e){if(!e||!e.p||seen.has(e))return 0;seen.add(e);let n=0;
    const kinds=['lower','upper',rnd()<.5?'elevator':'rudder',rnd()<.4?'wheel':'lower'];   /* (ours) four pieces: wings, a tail surface, sometimes a wheel */
    const f=new THREE.Vector3(0,0,-1).applyQuaternion(e.p.quat).multiplyScalar(e.p.speed||0);
    for(const k of kinds){const g=make(pick(PIECES[k]),e.planeId==null?0:e.planeId);if(!g)continue;
      g.position.copy(e.p.pos).add(new THREE.Vector3((rnd()-.5)*4,(rnd()-.5)*2,(rnd()-.5)*4));g.quaternion.copy(e.p.quat);scene.add(g);
      list.push({g,v:f.clone().multiplyScalar(.6).add(new THREE.Vector3((rnd()-.5)*16,rnd()*8,(rnd()-.5)*16)),
        spin:new THREE.Vector3((rnd()-.5)*6,(rnd()-.5)*6,(rnd()-.5)*6),t:0,down:false});n++;}
    return n;}
  const q=new THREE.Quaternion(),ax=new THREE.Vector3();
  function step(fight,dt){if(fight)for(const e of fight.planes)if(e.dead&&!seen.has(e)&&!e.still)burst(e);
    for(let i=list.length-1;i>=0;i--){const P=list[i];P.t+=dt;
      if(!P.down){P.v.y-=9.81*dt;P.v.multiplyScalar(Math.pow(.6,dt));P.g.position.addScaledVector(P.v,dt);   /* (ours) a light piece: it slows in the air */
        const s=P.spin.length();if(s>0){ax.copy(P.spin).divideScalar(s);q.setFromAxisAngle(ax,s*dt);P.g.quaternion.premultiply(q);}
        const gy=hAt(P.g.position.x,P.g.position.z);if(P.g.position.y<=gy+.2){P.g.position.y=gy+.2;P.down=true;P.t=0;}}
      if(P.down&&P.t>30||!P.down&&P.t>60){scene.remove(P.g);drop(P.g);list.splice(i,1);}}}   /* (ours) lies on the ground half a minute */
  function clear(){for(const P of list){scene.remove(P.g);drop(P.g);}list.length=0;}
  return {step,burst,clear,get pieces(){return list.length;}};}
const api={PIECES,create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBWreck=api;
})(typeof window!=='undefined'?window:globalThis);
